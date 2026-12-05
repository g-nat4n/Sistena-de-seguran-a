"""Heurística de objeto abandonado (mochila/bolsa/mala) via YOLO COCO."""

from __future__ import annotations

import logging
import math
import time
from dataclasses import dataclass, field

import numpy as np

from app.config import YOLO_CONFIDENCE, YOLO_MODEL
from app.detection.centroid_tracker import Track

logger = logging.getLogger("smartguard.abandoned")

ABANDONED_CLASSES = {"backpack", "handbag", "suitcase"}
PERSON_CLEARANCE_PX = 90.0
ABANDONED_SECONDS = 12.0


@dataclass
class ObjectTrack:
    track_id: int
    centroid: tuple[float, float]
    bbox: tuple[int, int, int, int]
    label: str
    confidence: float
    first_seen: float = field(default_factory=time.time)
    last_seen: float = field(default_factory=time.time)
    alerted: bool = False
    hits: int = 1
    misses: int = 0


@dataclass
class AbandonedSignal:
    alert_type: str
    priority: str
    description: str
    confidence: float
    bbox: tuple[int, int, int, int]


class AbandonedObjectMonitor:
    def __init__(self) -> None:
        self._yolo = None
        self._backend = "none"
        self._next_id = 1
        self.tracks: dict[int, ObjectTrack] = {}
        self._ensure_model()

    def _ensure_model(self) -> None:
        if self._yolo is not None or self._backend == "failed":
            return
        try:
            from ultralytics import YOLO  # type: ignore

            self._yolo = YOLO(YOLO_MODEL)
            self._backend = "yolo"
            logger.info("Detector de objetos abandonados: YOLO (%s)", YOLO_MODEL)
        except Exception as exc:  # noqa: BLE001
            self._backend = "failed"
            logger.warning("YOLO objetos indisponível: %s", exc)

    def evaluate(self, frame: np.ndarray, person_tracks: list[Track]) -> list[AbandonedSignal]:
        self._ensure_model()
        if self._backend != "yolo" or self._yolo is None:
            return []

        detections = self._detect(frame)
        self._update_tracks(detections)
        now = time.time()
        person_centroids = [t.centroid for t in person_tracks if t.hits >= 3]

        signals: list[AbandonedSignal] = []
        for track in list(self.tracks.values()):
            if track.alerted or track.hits < 5:
                continue
            if now - track.first_seen < ABANDONED_SECONDS:
                continue
            near_person = any(
                math.hypot(track.centroid[0] - px, track.centroid[1] - py) < PERSON_CLEARANCE_PX
                for px, py in person_centroids
            )
            if near_person:
                continue
            track.alerted = True
            signals.append(
                AbandonedSignal(
                    alert_type="ABANDONED_OBJECT",
                    priority="HIGH",
                    description=(
                        f"Possível objeto abandonado ({track.label}, track #{track.track_id}): "
                        f"sem pessoa próxima por {now - track.first_seen:.0f}s. Revisar filmagem."
                    ),
                    confidence=min(0.9, 0.55 + track.confidence * 0.3),
                    bbox=track.bbox,
                )
            )
        return signals

    def _detect(self, frame: np.ndarray) -> list[tuple[tuple[int, int, int, int], float, str]]:
        assert self._yolo is not None
        results = self._yolo.predict(frame, conf=max(0.4, YOLO_CONFIDENCE - 0.1), verbose=False)
        out: list[tuple[tuple[int, int, int, int], float, str]] = []
        if not results:
            return out
        result = results[0]
        names = result.names or {}
        if result.boxes is None:
            return out
        for box in result.boxes:
            cls_id = int(box.cls[0])
            label = str(names.get(cls_id, "")).lower()
            if label not in ABANDONED_CLASSES:
                continue
            x1, y1, x2, y2 = [int(v) for v in box.xyxy[0].tolist()]
            conf = float(box.conf[0])
            out.append(((x1, y1, x2, y2), conf, label))
        return out

    def _update_tracks(
        self, detections: list[tuple[tuple[int, int, int, int], float, str]]
    ) -> None:
        now = time.time()
        unused = set(self.tracks.keys())
        for bbox, conf, label in detections:
            cx = (bbox[0] + bbox[2]) / 2
            cy = (bbox[1] + bbox[3]) / 2
            best_id = None
            best_dist = 80.0
            for tid in unused:
                track = self.tracks[tid]
                dist = math.hypot(track.centroid[0] - cx, track.centroid[1] - cy)
                if dist < best_dist:
                    best_dist = dist
                    best_id = tid
            if best_id is None:
                tid = self._next_id
                self._next_id += 1
                self.tracks[tid] = ObjectTrack(
                    track_id=tid,
                    centroid=(cx, cy),
                    bbox=bbox,
                    label=label,
                    confidence=conf,
                )
            else:
                unused.discard(best_id)
                track = self.tracks[best_id]
                track.centroid = (cx, cy)
                track.bbox = bbox
                track.label = label
                track.confidence = conf
                track.hits += 1
                track.misses = 0
                track.last_seen = now

        for tid in list(unused):
            track = self.tracks[tid]
            track.misses += 1
            if track.misses > 20:
                del self.tracks[tid]
