"""Regras comportamentais anônimas com filtro de qualidade.

Não classifica criminosos. Gera alertas para revisão humana.
"""

from __future__ import annotations

import logging
import time
from dataclasses import dataclass

import cv2
import numpy as np
import requests

from app.config import (
    ALERT_COOLDOWN_SECONDS,
    BACKEND_BASE_URL,
    EVIDENCE_CLIP_FPS,
    MIN_ALERT_CONFIDENCE,
    PERSON_ALERT_ENABLED,
    SERVICE_TOKEN,
)
from app.detection.abandoned_object import AbandonedObjectMonitor
from app.detection.backend_config import fetch_camera_zones, fetch_vision_rules, is_type_enabled
from app.detection.behavior_analyzer import BehaviorAnalyzer
from app.detection.centroid_tracker import Track
from app.detection.evidence_store import EvidenceStore
from app.detection.pose_detector import PoseDetection, draw_pose

logger = logging.getLogger("smartguard.events")

_ALERT_COLORS = {
    "POSSIBLE_CONCEALMENT": (0, 90, 255),
    "POSSIBLE_PICKUP": (0, 140, 255),
    "RESTRICTED_AREA_ENTRY": (0, 0, 220),
    "LINE_CROSSING": (0, 60, 220),
    "UNUSUAL_DWELL": (0, 180, 255),
    "POSSIBLE_CARRYING": (40, 180, 200),
    "POSSIBLE_CROUCH": (80, 200, 180),
    "RAPID_MOVEMENT": (0, 220, 255),
    "PERSON_PASSING": (180, 200, 80),
    "GROUP_LOITERING": (200, 120, 40),
    "ABANDONED_OBJECT": (40, 40, 220),
}


@dataclass
class DetectionEvent:
    alert_type: str
    priority: str
    description: str
    confidence: float


class EventEngine:
    def __init__(self) -> None:
        self.evidence = EvidenceStore()
        self.behavior = BehaviorAnalyzer()
        self.abandoned = AbandonedObjectMonitor()
        self._last_alert_at: dict[tuple[int, str], float] = {}
        self._frame_counter = 0

    def evaluate(
        self,
        camera_id: int,
        camera_identifier: str,
        frame: np.ndarray,
        tracks: list[Track],
        recent_frames: list[np.ndarray] | None = None,
    ) -> list[str]:
        created: list[str] = []
        rules = fetch_vision_rules()
        height, width = frame.shape[:2]
        zones = fetch_camera_zones(camera_id)

        min_conf = MIN_ALERT_CONFIDENCE
        suggested = rules.get("suggestedMinConfidence")
        if suggested is not None:
            try:
                # Sobe um pouco com feedback negativo, mas não mata alertas da loja
                min_conf = max(min_conf, min(0.58, float(suggested)))
            except (TypeError, ValueError):
                pass

        signals = []
        if tracks:
            dwell_override = None
            params = (rules.get("paramsByType") or {}).get("UNUSUAL_DWELL") or {}
            if isinstance(params, dict) and params.get("loiteringSeconds"):
                try:
                    dwell_override = float(params["loiteringSeconds"])
                except (TypeError, ValueError):
                    dwell_override = None
            for rule in rules.get("customRules") or []:
                if not rule.get("enabled"):
                    continue
                if rule.get("baseType") != "UNUSUAL_DWELL":
                    continue
                if rule.get("cameraId") not in (None, camera_id):
                    continue
                rule_params = {}
                raw = rule.get("paramsJson")
                if raw:
                    try:
                        import json

                        rule_params = json.loads(raw)
                    except Exception:  # noqa: BLE001
                        rule_params = {}
                if rule_params.get("loiteringSeconds"):
                    try:
                        dwell_override = float(rule_params["loiteringSeconds"])
                    except (TypeError, ValueError):
                        pass
            signals = [
                signal
                for signal in self.behavior.analyze(
                    tracks,
                    frame_size=(width, height),
                    zones=zones,
                    loitering_seconds=dwell_override,
                )
                if signal.confidence >= min_conf
                and is_type_enabled(signal.alert_type, rules)
            ]
        signals.sort(key=lambda item: item.confidence, reverse=True)

        for signal in signals:
            if not self._can_emit(camera_id, signal.alert_type):
                continue
            event = DetectionEvent(
                alert_type=signal.alert_type,
                priority=signal.priority,
                description=signal.description[:500],
                confidence=signal.confidence,
            )
            public_id = self._ingest(
                camera_id, camera_identifier, frame, event, signal.track, recent_frames
            )
            if public_id:
                created.append(public_id)
                self._mark(camera_id, signal.alert_type)

        # Objeto abandonado (roda a cada ~8 ciclos de detecção)
        self._frame_counter += 1
        if (
            self._frame_counter % 8 == 0
            and is_type_enabled("ABANDONED_OBJECT", rules)
            and self._can_emit(camera_id, "ABANDONED_OBJECT")
        ):
            for abandoned in self.abandoned.evaluate(frame, tracks):
                if abandoned.confidence < min_conf:
                    continue
                # Usa um track “fantasma” só para anotação
                ghost = Track(
                    track_id=0,
                    centroid=(
                        (abandoned.bbox[0] + abandoned.bbox[2]) / 2,
                        (abandoned.bbox[1] + abandoned.bbox[3]) / 2,
                    ),
                    bbox=abandoned.bbox,
                    confidence=abandoned.confidence,
                )
                event = DetectionEvent(
                    alert_type=abandoned.alert_type,
                    priority=abandoned.priority,
                    description=abandoned.description[:500],
                    confidence=abandoned.confidence,
                )
                public_id = self._ingest(
                    camera_id, camera_identifier, frame, event, ghost, recent_frames
                )
                if public_id:
                    created.append(public_id)
                    self._mark(camera_id, "ABANDONED_OBJECT")
                    break

        # Fallback genérico só se nenhum comportamento específico saiu neste ciclo
        if (
            PERSON_ALERT_ENABLED
            and not created
            and is_type_enabled("SUSPICIOUS_MOVEMENT", rules)
            and self._can_emit(camera_id, "SUSPICIOUS_MOVEMENT")
        ):
            # hits>=3: com YOLO em fila (não a cada frame) 8 era difícil de atingir
            stable = [t for t in tracks if t.hits >= 3 and t.confidence >= 0.45]
            if stable:
                best = max(stable, key=lambda item: item.confidence)
                if not best.movement_alerted and best.confidence >= min_conf:
                    event = DetectionEvent(
                        alert_type="SUSPICIOUS_MOVEMENT",
                        priority="MEDIUM",
                        description=(
                            f"Presença detectada (track #{best.track_id}, "
                            f"conf={best.confidence:.2f}, hits={best.hits}). "
                            "Alerta auxiliar da IA — revisar no painel."
                        ),
                        confidence=best.confidence,
                    )
                    public_id = self._ingest(
                        camera_id, camera_identifier, frame, event, best, recent_frames
                    )
                    if public_id:
                        best.movement_alerted = True
                        created.append(public_id)
                        self._mark(camera_id, "SUSPICIOUS_MOVEMENT")

        return created

    def _can_emit(self, camera_id: int, alert_type: str) -> bool:
        key = (camera_id, alert_type)
        last = self._last_alert_at.get(key, 0.0)
        cooldown = ALERT_COOLDOWN_SECONDS
        if alert_type == "SUSPICIOUS_MOVEMENT":
            cooldown = max(cooldown, 90.0)
        if alert_type == "PERSON_PASSING":
            cooldown = max(cooldown, 180.0)
        if alert_type == "POSSIBLE_CONCEALMENT":
            cooldown = max(cooldown, 90.0)
        if alert_type in {"LINE_CROSSING", "RESTRICTED_AREA_ENTRY"}:
            cooldown = max(cooldown, 90.0)
        if alert_type in {"POSSIBLE_PICKUP", "POSSIBLE_CARRYING", "RAPID_MOVEMENT"}:
            cooldown = max(cooldown, 100.0)
        if alert_type in {"UNUSUAL_DWELL", "GROUP_LOITERING"}:
            cooldown = max(cooldown, 150.0)
        return time.time() - last >= cooldown

    def _mark(self, camera_id: int, alert_type: str) -> None:
        self._last_alert_at[(camera_id, alert_type)] = time.time()

    def _ingest(
        self,
        camera_id: int,
        camera_identifier: str,
        frame: np.ndarray,
        event: DetectionEvent,
        track: Track,
        recent_frames: list[np.ndarray] | None = None,
    ) -> str | None:
        annotated = frame.copy()
        pose = PoseDetection(
            x1=track.bbox[0],
            y1=track.bbox[1],
            x2=track.bbox[2],
            y2=track.bbox[3],
            confidence=track.confidence,
            keypoints=list(track.keypoints),
        )
        color = _ALERT_COLORS.get(event.alert_type, (0, 180, 255))
        draw_pose(annotated, pose, color=color)
        cv2.putText(
            annotated,
            f"anon #{track.track_id} {event.alert_type} {event.confidence:.2f}",
            (track.bbox[0], max(20, track.bbox[1] - 8)),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.5,
            color,
            2,
        )
        evidence_url = self.evidence.save_frame(camera_id, annotated, event.alert_type.lower())

        clip_url = None
        if recent_frames:
            clip_frames = list(recent_frames)
            # Anexa o frame anotado no final do clip
            clip_frames.append(annotated)
            clip_url = self.evidence.save_clip(
                camera_id,
                clip_frames,
                suffix=f"{event.alert_type.lower()}_clip",
                fps=EVIDENCE_CLIP_FPS,
            )

        payload = {
            "cameraIdentifier": camera_identifier,
            "alertType": event.alert_type,
            "priority": event.priority,
            "description": event.description[:500],
            "confidence": round(event.confidence, 2),
            "simulated": False,
            "evidenceUrl": evidence_url,
            "evidenceClipUrl": clip_url,
        }
        try:
            response = requests.post(
                f"{BACKEND_BASE_URL.rstrip('/')}/internal/detections/ingest",
                json=payload,
                headers={"X-Service-Token": SERVICE_TOKEN},
                timeout=10,
            )
            response.raise_for_status()
            public_id = response.json().get("publicId")
            logger.info(
                "Alerta ingerido camera_id=%s publicId=%s type=%s conf=%.2f clip=%s",
                camera_id,
                public_id,
                event.alert_type,
                event.confidence,
                bool(clip_url),
            )
            return public_id
        except requests.RequestException as exc:
            logger.warning("Falha ao ingerir detecção camera_id=%s: %s", camera_id, exc)
            return None
