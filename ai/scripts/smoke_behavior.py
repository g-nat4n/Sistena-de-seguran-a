import time

from app.detection.behavior_analyzer import BehaviorAnalyzer
from app.detection.centroid_tracker import Track
from app.detection.zone_store import CameraZones, ZoneLine, ZonePolygon


def main() -> None:
    analyzer = BehaviorAnalyzer()

    t = Track(track_id=1, centroid=(100, 100), bbox=(80, 40, 140, 220), confidence=0.8)
    t.first_seen = time.time() - 40
    t.origin_centroid = (100, 100)
    t.max_displacement_px = 20
    t.hits = 12
    for i in range(12):
        t.recent_centroids.append((100 + i * 0.2, 100))
    signals = analyzer.analyze([t])
    print("loitering", [(s.alert_type, round(s.confidence, 2)) for s in signals])

    kps = [(0.0, 0.0, 0.0)] * 17
    kps[5] = (100.0, 80.0, 0.9)
    kps[7] = (130.0, 110.0, 0.9)
    kps[9] = (108.0, 155.0, 0.9)
    kps[11] = (100.0, 160.0, 0.9)
    t2 = Track(
        track_id=2,
        centroid=(100, 120),
        bbox=(70, 40, 140, 220),
        confidence=0.85,
        keypoints=kps,
    )
    t2.hits = 12
    for i in range(8):
        past = list(kps)
        past[9] = (105.0, 60.0 - i, 0.9)
        t2.pose_history.append(past)
    t2.concealment_streak = 5
    signals2 = analyzer.analyze([t2])
    print("concealment", [(s.alert_type, round(s.confidence, 2)) for s in signals2])

    t3 = Track(track_id=3, centroid=(300, 200), bbox=(260, 80, 340, 320), confidence=0.8)
    t3.hits = 10
    t3.first_seen = time.time() - 5
    t3.max_displacement_px = 180
    for i in range(12):
        t3.recent_centroids.append((120 + i * 15, 200))
    signals3 = analyzer.analyze([t3])
    print("passing", [(s.alert_type, round(s.confidence, 2)) for s in signals3])

    t3b = Track(track_id=31, centroid=(400, 200), bbox=(360, 80, 440, 320), confidence=0.8)
    t3b.hits = 10
    t3b.first_seen = time.time() - 3
    for i in range(12):
        t3b.recent_centroids.append((100 + i * 30, 200))
    signals3b = analyzer.analyze([t3b])
    print("rapid", [(s.alert_type, round(s.confidence, 2)) for s in signals3b])

    zones = CameraZones(
        camera_id=1,
        lines=[ZoneLine("entrada", "Limite", (0.2, 0.5), (0.8, 0.5))],
        polygons=[
            ZonePolygon(
                "estoque",
                "Estoque",
                [(0.0, 0.0), (0.4, 0.0), (0.4, 1.0), (0.0, 1.0)],
            )
        ],
    )
    t4 = Track(track_id=4, centroid=(100, 240), bbox=(60, 100, 140, 380), confidence=0.8)
    t4.hits = 10
    t4.prev_norm_centroid = (0.5, 0.2)
    signals4 = analyzer.analyze([t4], frame_size=(640, 480), zones=zones)
    print("zones", [(s.alert_type, round(s.confidence, 2)) for s in signals4])


if __name__ == "__main__":
    main()
