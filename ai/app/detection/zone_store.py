"""Carrega zonas/linhas por câmera a partir de JSON em ai/data/zones."""

from __future__ import annotations

import json
import logging
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

logger = logging.getLogger("smartguard.zones")

ZONES_DIR = Path(__file__).resolve().parents[2] / "data" / "zones"


@dataclass
class ZoneLine:
    id: str
    name: str
    a: tuple[float, float]
    b: tuple[float, float]
    alert_type: str = "LINE_CROSSING"


@dataclass
class ZonePolygon:
    id: str
    name: str
    points: list[tuple[float, float]]
    alert_type: str = "RESTRICTED_AREA_ENTRY"


@dataclass
class CameraZones:
    camera_id: int
    lines: list[ZoneLine] = field(default_factory=list)
    polygons: list[ZonePolygon] = field(default_factory=list)
    shelves: list[ZonePolygon] = field(default_factory=list)


def _pair(raw: list | tuple) -> tuple[float, float]:
    return float(raw[0]), float(raw[1])


def _points(raw: list) -> list[tuple[float, float]]:
    return [_pair(p) for p in raw]


def parse_zones_payload(camera_id: int, data: dict[str, Any]) -> CameraZones:
    zones = CameraZones(camera_id=camera_id)
    for item in data.get("lines") or []:
        zones.lines.append(
            ZoneLine(
                id=str(item.get("id", "line")),
                name=str(item.get("name", "Limite")),
                a=_pair(item["a"]),
                b=_pair(item["b"]),
                alert_type=str(item.get("alertType", "LINE_CROSSING")),
            )
        )
    for item in data.get("polygons") or []:
        zones.polygons.append(
            ZonePolygon(
                id=str(item.get("id", "poly")),
                name=str(item.get("name", "Área")),
                points=_points(item.get("points") or []),
                alert_type=str(item.get("alertType", "RESTRICTED_AREA_ENTRY")),
            )
        )
    for item in data.get("shelves") or []:
        zones.shelves.append(
            ZonePolygon(
                id=str(item.get("id", "shelf")),
                name=str(item.get("name", "Prateleira")),
                points=_points(item.get("points") or []),
                alert_type=str(item.get("alertType", "POSSIBLE_PICKUP")),
            )
        )
    return zones


def load_camera_zones(camera_id: int) -> CameraZones:
    path = ZONES_DIR / f"{camera_id}.json"
    if not path.exists():
        return CameraZones(camera_id=camera_id)
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return parse_zones_payload(camera_id, data)
    except (OSError, json.JSONDecodeError, KeyError, TypeError, ValueError) as exc:
        logger.warning("Zona inválida camera_id=%s: %s", camera_id, exc)
        return CameraZones(camera_id=camera_id)
