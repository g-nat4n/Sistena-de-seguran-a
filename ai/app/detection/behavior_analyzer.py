"""Análise comportamental anônima com gates de qualidade (menos falso positivo).

NÃO declara furto/crime — apenas sinais para revisão humana.
Catálogo: docs/BEHAVIOR_CATALOG.md
"""

from __future__ import annotations

import math
from dataclasses import dataclass

from app.config import (
    CARRYING_MIN_FRAMES,
    CARRYING_MIN_SCORE,
    CONCEALMENT_KEYPOINT_CONF,
    CONCEALMENT_MIN_FRAMES,
    CONCEALMENT_MIN_SCORE,
    CONCEALMENT_WRIST_TO_HIP_RATIO,
    CROUCH_MIN_FRAMES,
    LOITERING_MAX_DISPLACEMENT_PX,
    LOITERING_RECENT_PATH_PX,
    LOITERING_SECONDS,
    MIN_TRACK_HITS,
    PASSING_MIN_DISPLACEMENT_PX,
    PASSING_MIN_PATH_PX,
    PICKUP_MIN_FRAMES,
    RAPID_PATH_PX,
)
from app.detection.centroid_tracker import Track
from app.detection.pose_detector import (
    L_ELBOW,
    L_HIP,
    L_KNEE,
    L_SHOULDER,
    L_WRIST,
    R_ELBOW,
    R_HIP,
    R_KNEE,
    R_SHOULDER,
    R_WRIST,
)
from app.detection.zone_geometry import point_in_polygon, segment_crossed
from app.detection.zone_store import CameraZones


@dataclass
class BehaviorSignal:
    alert_type: str
    priority: str
    description: str
    confidence: float
    track: Track


PRIORITY_RANK = {
    "RESTRICTED_AREA_ENTRY": 10,
    "ABANDONED_OBJECT": 9,
    "POSSIBLE_CONCEALMENT": 8,
    "POSSIBLE_PICKUP": 7,
    "LINE_CROSSING": 6,
    "GROUP_LOITERING": 5,
    "POSSIBLE_CARRYING": 5,
    "POSSIBLE_CROUCH": 4,
    "RAPID_MOVEMENT": 3,
    "UNUSUAL_DWELL": 2,
    "PERSON_PASSING": 1,
    "SUSPICIOUS_MOVEMENT": 0,
    "CUSTOM_BEHAVIOR": 0,
}

# Tracks que já participaram de alerta de grupo (evita spam)
_GROUP_ALERTED_PAIRS: set[tuple[int, int]] = set()


def _dist(a: tuple[float, float], b: tuple[float, float]) -> float:
    return math.hypot(a[0] - b[0], a[1] - b[1])


def _angle(a: tuple[float, float], b: tuple[float, float], c: tuple[float, float]) -> float:
    ba = (a[0] - b[0], a[1] - b[1])
    bc = (c[0] - b[0], c[1] - b[1])
    denom = (math.hypot(*ba) * math.hypot(*bc)) or 1e-6
    cos = max(-1.0, min(1.0, (ba[0] * bc[0] + ba[1] * bc[1]) / denom))
    return math.degrees(math.acos(cos))


def _kp(track: Track, index: int, min_conf: float = CONCEALMENT_KEYPOINT_CONF) -> tuple[float, float] | None:
    if index >= len(track.keypoints):
        return None
    x, y, conf = track.keypoints[index]
    return (x, y) if conf >= min_conf else None


def _side_concealment(track: Track, shoulder_i: int, elbow_i: int, wrist_i: int, hip_i: int) -> float | None:
    """Score só se houver evidência multi-sinal (proximidade + flexão + trajetória)."""
    shoulder = _kp(track, shoulder_i)
    elbow = _kp(track, elbow_i)
    wrist = _kp(track, wrist_i)
    hip = _kp(track, hip_i)
    if not all([shoulder, elbow, wrist, hip]):
        return None

    assert shoulder and elbow and wrist and hip
    torso = max(50.0, _dist(shoulder, hip))
    wrist_hip = _dist(wrist, hip) / torso
    if wrist_hip > CONCEALMENT_WRIST_TO_HIP_RATIO:
        return None

    bend = _angle(shoulder, elbow, wrist)
    if bend < 40 or bend > 145:
        return None
    if wrist[1] < shoulder[1]:
        return None
    if wrist[1] > hip[1] + torso * 0.35:
        return None

    rising_to_body = 0
    vertical_drop = 0
    history = list(track.pose_history)[-12:]
    for past in history:
        if wrist_i >= len(past) or hip_i >= len(past) or shoulder_i >= len(past):
            continue
        wx, wy, wc = past[wrist_i]
        hx, hy, hc = past[hip_i]
        sx, sy, sc = past[shoulder_i]
        if min(wc, hc, sc) < CONCEALMENT_KEYPOINT_CONF:
            continue
        past_ratio = _dist((wx, wy), (hx, hy)) / torso
        if past_ratio > wrist_hip + 0.18:
            rising_to_body += 1
        if wy + 18 < wrist[1]:
            vertical_drop += 1

    if rising_to_body < 3 or vertical_drop < 2:
        return None

    score = 0.62
    score += min(0.18, rising_to_body * 0.04)
    score += min(0.10, vertical_drop * 0.03)
    if wrist_hip < CONCEALMENT_WRIST_TO_HIP_RATIO * 0.75:
        score += 0.08
    if 55 <= bend <= 120:
        score += 0.05
    return min(0.95, score)


def _reach_score(track: Track, shoulder_i: int, elbow_i: int, wrist_i: int) -> float | None:
    """Braço estendido para o lado / frente (possível pegar algo)."""
    shoulder = _kp(track, shoulder_i)
    elbow = _kp(track, elbow_i)
    wrist = _kp(track, wrist_i)
    if not all([shoulder, elbow, wrist]):
        return None
    assert shoulder and elbow and wrist
    arm = _dist(shoulder, wrist)
    torso_ref = max(40.0, abs((_kp(track, L_HIP) or shoulder)[1] - shoulder[1]))
    if arm < torso_ref * 0.55:
        return None
    bend = _angle(shoulder, elbow, wrist)
    # Braço relativamente aberto
    if bend < 120:
        return None
    # Trajetória: mão estava mais perto do corpo
    retracted = 0
    for past in list(track.pose_history)[-10:]:
        if wrist_i >= len(past) or shoulder_i >= len(past):
            continue
        wx, wy, wc = past[wrist_i]
        sx, sy, sc = past[shoulder_i]
        if min(wc, sc) < CONCEALMENT_KEYPOINT_CONF:
            continue
        if _dist((wx, wy), (sx, sy)) + 20 < arm:
            retracted += 1
    if retracted < 2:
        return None
    return min(0.88, 0.55 + retracted * 0.05 + min(0.15, (arm / torso_ref - 0.55) * 0.2))


class BehaviorAnalyzer:
    def analyze(
        self,
        tracks: list[Track],
        frame_size: tuple[int, int] | None = None,
        zones: CameraZones | None = None,
        loitering_seconds: float | None = None,
    ) -> list[BehaviorSignal]:
        signals: list[BehaviorSignal] = []
        width = max(1, (frame_size or (0, 0))[0])
        height = max(1, (frame_size or (0, 0))[1])
        dwell_seconds = float(loitering_seconds) if loitering_seconds else LOITERING_SECONDS

        for track in tracks:
            if track.hits < MIN_TRACK_HITS or track.confidence < 0.50:
                continue
            signals.extend(self._loitering(track, dwell_seconds))
            signals.extend(self._concealment(track))
            signals.extend(self._passing(track))
            signals.extend(self._rapid(track))
            signals.extend(self._crouch(track))
            signals.extend(self._carrying(track))
            signals.extend(self._pickup(track, width, height, zones))
            if zones and frame_size:
                signals.extend(self._zones(track, width, height, zones))

        signals.extend(self._group_loitering(tracks))

        by_track: dict[int, BehaviorSignal] = {}
        for signal in signals:
            current = by_track.get(signal.track.track_id)
            if current is None or PRIORITY_RANK.get(signal.alert_type, 0) > PRIORITY_RANK.get(
                current.alert_type, 0
            ):
                by_track[signal.track.track_id] = signal
        return list(by_track.values())

    def _group_loitering(self, tracks: list[Track]) -> list[BehaviorSignal]:
        candidates = [
            t
            for t in tracks
            if t.hits >= MIN_TRACK_HITS
            and t.age_seconds >= max(8.0, LOITERING_SECONDS * 0.6)
            and t.recent_path_px < LOITERING_RECENT_PATH_PX * 1.2
            and t.max_displacement_px < LOITERING_MAX_DISPLACEMENT_PX * 1.5
        ]
        if len(candidates) < 2:
            return []

        signals: list[BehaviorSignal] = []
        for i, a in enumerate(candidates):
            for b in candidates[i + 1 :]:
                pair = (min(a.track_id, b.track_id), max(a.track_id, b.track_id))
                if pair in _GROUP_ALERTED_PAIRS:
                    continue
                dist = _dist(a.centroid, b.centroid)
                if dist > 140:
                    continue
                _GROUP_ALERTED_PAIRS.add(pair)
                confidence = min(0.9, 0.55 + (140 - dist) / 280.0)
                signals.append(
                    BehaviorSignal(
                        alert_type="GROUP_LOITERING",
                        priority="MEDIUM",
                        description=(
                            f"Grupo parado (tracks #{a.track_id}+#{b.track_id}): "
                            f"distância {dist:.0f}px, ambos estáveis. Revisar filmagem."
                        ),
                        confidence=confidence,
                        track=a,
                    )
                )
                break
            if signals:
                break
        return signals

    def _loitering(self, track: Track, dwell_seconds: float = LOITERING_SECONDS) -> list[BehaviorSignal]:
        if track.loitering_alerted:
            return []
        if track.age_seconds < dwell_seconds:
            return []
        if track.max_displacement_px > LOITERING_MAX_DISPLACEMENT_PX:
            return []
        if track.recent_path_px > LOITERING_RECENT_PATH_PX:
            return []
        if len(track.recent_centroids) < 10:
            return []

        confidence = min(
            0.92,
            0.55
            + (track.age_seconds / 150.0)
            + max(0.0, (LOITERING_MAX_DISPLACEMENT_PX - track.max_displacement_px) / 200.0),
        )
        if confidence < 0.60:
            return []

        track.loitering_alerted = True
        return [
            BehaviorSignal(
                alert_type="UNUSUAL_DWELL",
                priority="MEDIUM",
                description=(
                    f"Permanência incomum (track #{track.track_id}): "
                    f"{track.age_seconds:.0f}s parado, deslocamento {track.max_displacement_px:.0f}px. "
                    "Sem identificação. Revisar filmagem."
                ),
                confidence=confidence,
                track=track,
            )
        ]

    def _concealment(self, track: Track) -> list[BehaviorSignal]:
        if track.concealment_alerted:
            return []
        if len(track.keypoints) < 13 or len(track.pose_history) < 6:
            return []

        left = _side_concealment(track, L_SHOULDER, L_ELBOW, L_WRIST, L_HIP)
        right = _side_concealment(track, R_SHOULDER, R_ELBOW, R_WRIST, R_HIP)
        candidates = [s for s in (left, right) if s is not None]
        if not candidates:
            track.concealment_streak = max(0, track.concealment_streak - 1)
            return []

        track.concealment_streak += 1
        if track.concealment_streak < CONCEALMENT_MIN_FRAMES:
            return []

        score = max(candidates)
        if score < CONCEALMENT_MIN_SCORE:
            return []

        track.concealment_alerted = True
        return [
            BehaviorSignal(
                alert_type="POSSIBLE_CONCEALMENT",
                priority="HIGH",
                description=(
                    f"Mão junto ao corpo (track #{track.track_id}, score={score:.2f}): "
                    "mão→tronco com trajetória. Evento para revisão humana; não identifica nem acusa ninguém."
                ),
                confidence=score,
                track=track,
            )
        ]

    def _passing(self, track: Track) -> list[BehaviorSignal]:
        if track.passing_alerted or track.loitering_alerted:
            return []
        if track.hits < 8 or track.age_seconds < 1.5:
            return []
        if track.max_displacement_px < PASSING_MIN_DISPLACEMENT_PX:
            return []
        if track.recent_path_px < PASSING_MIN_PATH_PX:
            return []
        # Evita confundir com corrida
        if track.recent_path_px >= RAPID_PATH_PX:
            return []

        confidence = min(0.85, 0.50 + track.max_displacement_px / 400.0)
        track.passing_alerted = True
        return [
            BehaviorSignal(
                alert_type="PERSON_PASSING",
                priority="LOW",
                description=(
                    f"Pessoa passando (track #{track.track_id}): "
                    f"deslocamento {track.max_displacement_px:.0f}px, path {track.recent_path_px:.0f}px. "
                    "Sem identificação."
                ),
                confidence=confidence,
                track=track,
            )
        ]

    def _rapid(self, track: Track) -> list[BehaviorSignal]:
        if track.rapid_alerted:
            return []
        if track.hits < 6 or len(track.recent_centroids) < 6:
            return []
        if track.recent_path_px < RAPID_PATH_PX:
            return []
        confidence = min(0.90, 0.55 + track.recent_path_px / 500.0)
        track.rapid_alerted = True
        return [
            BehaviorSignal(
                alert_type="RAPID_MOVEMENT",
                priority="MEDIUM",
                description=(
                    f"Movimento brusco/corrida (track #{track.track_id}): "
                    f"path recente {track.recent_path_px:.0f}px. Revisar filmagem."
                ),
                confidence=confidence,
                track=track,
            )
        ]

    def _crouch(self, track: Track) -> list[BehaviorSignal]:
        if track.crouch_alerted or len(track.keypoints) < 13:
            return []
        l_sh = _kp(track, L_SHOULDER)
        r_sh = _kp(track, R_SHOULDER)
        l_hip = _kp(track, L_HIP)
        r_hip = _kp(track, R_HIP)
        if not all([l_sh, r_sh, l_hip, r_hip]):
            track.crouch_streak = max(0, track.crouch_streak - 1)
            return []
        assert l_sh and r_sh and l_hip and r_hip
        shoulder_y = (l_sh[1] + r_sh[1]) / 2
        hip_y = (l_hip[1] + r_hip[1]) / 2
        x1, y1, x2, y2 = track.bbox
        bbox_h = max(1.0, y2 - y1)
        # Ombros baixos no bbox + torso comprimido
        shoulder_ratio = (shoulder_y - y1) / bbox_h
        torso = abs(hip_y - shoulder_y) / bbox_h
        knee_hint = False
        for knee_i in (L_KNEE, R_KNEE):
            knee = _kp(track, knee_i, 0.30)
            if knee and knee[1] > hip_y:
                knee_hint = True
                break
        if shoulder_ratio < 0.28 or torso > 0.42:
            track.crouch_streak = max(0, track.crouch_streak - 1)
            return []
        if not knee_hint and shoulder_ratio < 0.35:
            # ainda aceita se ombros bem baixos
            pass
        elif not knee_hint and shoulder_ratio >= 0.35:
            track.crouch_streak = max(0, track.crouch_streak - 1)
            return []

        track.crouch_streak += 1
        if track.crouch_streak < CROUCH_MIN_FRAMES:
            return []

        track.crouch_alerted = True
        confidence = min(0.88, 0.58 + (0.40 - torso) + max(0.0, shoulder_ratio - 0.25))
        return [
            BehaviorSignal(
                alert_type="POSSIBLE_CROUCH",
                priority="MEDIUM",
                description=(
                    f"Possível agachar (track #{track.track_id}): "
                    f"ombro/bbox={shoulder_ratio:.2f}, torso={torso:.2f}. Revisar filmagem."
                ),
                confidence=confidence,
                track=track,
            )
        ]

    def _carrying(self, track: Track) -> list[BehaviorSignal]:
        if track.carrying_alerted or len(track.keypoints) < 13:
            return []
        l_w = _kp(track, L_WRIST)
        r_w = _kp(track, R_WRIST)
        l_sh = _kp(track, L_SHOULDER)
        r_sh = _kp(track, R_SHOULDER)
        l_hip = _kp(track, L_HIP)
        r_hip = _kp(track, R_HIP)
        if not all([l_w, r_w, l_sh, r_sh, l_hip, r_hip]):
            track.carrying_streak = max(0, track.carrying_streak - 1)
            return []
        assert l_w and r_w and l_sh and r_sh and l_hip and r_hip
        mid_x = (l_sh[0] + r_sh[0]) / 2
        chest_y = (l_sh[1] + l_hip[1]) / 2
        torso_w = max(30.0, abs(r_sh[0] - l_sh[0]))

        def in_front(wrist: tuple[float, float]) -> bool:
            near_mid = abs(wrist[0] - mid_x) < torso_w * 0.85
            mid_height = chest_y - torso_w * 0.15 <= wrist[1] <= chest_y + torso_w * 0.55
            return near_mid and mid_height

        if not (in_front(l_w) and in_front(r_w)):
            track.carrying_streak = max(0, track.carrying_streak - 1)
            return []

        track.carrying_streak += 1
        if track.carrying_streak < CARRYING_MIN_FRAMES:
            return []

        score = min(0.86, 0.58 + track.carrying_streak * 0.03)
        if score < CARRYING_MIN_SCORE:
            return []

        track.carrying_alerted = True
        return [
            BehaviorSignal(
                alert_type="POSSIBLE_CARRYING",
                priority="MEDIUM",
                description=(
                    f"Possível carregamento (track #{track.track_id}): "
                    "ambas as mãos à frente do tronco. Heurística — revisão humana."
                ),
                confidence=score,
                track=track,
            )
        ]

    def _pickup(
        self,
        track: Track,
        width: int,
        height: int,
        zones: CameraZones | None,
    ) -> list[BehaviorSignal]:
        if track.pickup_alerted or len(track.keypoints) < 13:
            return []

        left = _reach_score(track, L_SHOULDER, L_ELBOW, L_WRIST)
        right = _reach_score(track, R_SHOULDER, R_ELBOW, R_WRIST)
        scores = [s for s in (left, right) if s is not None]
        if not scores:
            track.pickup_streak = max(0, track.pickup_streak - 1)
            return []

        wrist_in_shelf = False
        if zones and zones.shelves and width > 1 and height > 1:
            for wrist_i in (L_WRIST, R_WRIST):
                wrist = _kp(track, wrist_i)
                if not wrist:
                    continue
                nx, ny = wrist[0] / width, wrist[1] / height
                for shelf in zones.shelves:
                    if point_in_polygon(nx, ny, shelf.points):
                        wrist_in_shelf = True
                        break

        boost = 0.12 if wrist_in_shelf else 0.0
        # Sem zona de prateleira exige streak maior
        need = PICKUP_MIN_FRAMES if wrist_in_shelf else PICKUP_MIN_FRAMES + 2
        track.pickup_streak += 1
        if track.pickup_streak < need:
            return []

        score = min(0.92, max(scores) + boost)
        track.pickup_alerted = True
        where = "na zona de prateleira" if wrist_in_shelf else "por alcance de braço"
        return [
            BehaviorSignal(
                alert_type="POSSIBLE_PICKUP",
                priority="HIGH",
                description=(
                    f"Possível retirada de item (track #{track.track_id}): "
                    f"{where}. Evento para revisão humana; não identifica nem acusa ninguém."
                ),
                confidence=score,
                track=track,
            )
        ]

    def _zones(
        self,
        track: Track,
        width: int,
        height: int,
        zones: CameraZones,
    ) -> list[BehaviorSignal]:
        signals: list[BehaviorSignal] = []
        cx, cy = track.centroid
        norm = (cx / width, cy / height)
        prev = track.prev_norm_centroid

        if prev is not None:
            for line in zones.lines:
                if line.id in track.line_alerted:
                    continue
                if segment_crossed(line.a, line.b, prev, norm):
                    track.line_alerted.add(line.id)
                    signals.append(
                        BehaviorSignal(
                            alert_type=line.alert_type or "LINE_CROSSING",
                            priority="HIGH",
                            description=(
                                f"Passagem de limite '{line.name}' (track #{track.track_id}). "
                                "Sem identificação. Revisar filmagem."
                            ),
                            confidence=0.82,
                            track=track,
                        )
                    )

        for poly in zones.polygons:
            if poly.id in track.restricted_alerted:
                continue
            inside_now = point_in_polygon(norm[0], norm[1], poly.points)
            was_inside = point_in_polygon(prev[0], prev[1], poly.points) if prev else False
            if inside_now and not was_inside:
                track.restricted_alerted.add(poly.id)
                signals.append(
                    BehaviorSignal(
                        alert_type=poly.alert_type or "RESTRICTED_AREA_ENTRY",
                        priority="CRITICAL",
                        description=(
                            f"Entrada em área restrita '{poly.name}' (track #{track.track_id}). "
                            "Sem identificação. Revisar filmagem."
                        ),
                        confidence=0.88,
                        track=track,
                    )
                )

        track.prev_norm_centroid = norm
        return signals
