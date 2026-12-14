"""Sincroniza zonas e regras do backend Java para o Vision."""

from __future__ import annotations

import json
import logging
import time
from typing import Any

import requests

from app.config import BACKEND_BASE_URL, SERVICE_TOKEN
from app.detection.zone_store import CameraZones, ZONES_DIR, load_camera_zones, parse_zones_payload

logger = logging.getLogger("smartguard.backend_config")

_rules_cache: dict[str, Any] = {"at": 0.0, "data": None}
_zones_cache: dict[int, tuple[float, CameraZones]] = {}
CACHE_TTL_SECONDS = 20.0


def _headers() -> dict[str, str]:
    return {"X-Service-Token": SERVICE_TOKEN}


def fetch_camera_zones(camera_id: int, force: bool = False) -> CameraZones:
    now = time.time()
    cached = _zones_cache.get(camera_id)
    if not force and cached and now - cached[0] < CACHE_TTL_SECONDS:
        return cached[1]

    zones = load_camera_zones(camera_id)
    try:
        response = requests.get(
            f"{BACKEND_BASE_URL.rstrip('/')}/internal/vision/cameras/{camera_id}/zones",
            headers=_headers(),
            timeout=4,
        )
        if response.ok:
            payload = response.json()
            zones_json = payload.get("zonesJson") or "{}"
            data = json.loads(zones_json)
            zones = parse_zones_payload(camera_id, data)
            # Espelha em disco para fallback offline
            ZONES_DIR.mkdir(parents=True, exist_ok=True)
            path = ZONES_DIR / f"{camera_id}.json"
            path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    except Exception as exc:  # noqa: BLE001
        logger.debug("Zonas via backend indisponíveis camera_id=%s: %s", camera_id, exc)

    _zones_cache[camera_id] = (now, zones)
    return zones


def fetch_vision_rules(force: bool = False) -> dict[str, Any]:
    now = time.time()
    if not force and _rules_cache["data"] is not None and now - _rules_cache["at"] < CACHE_TTL_SECONDS:
        return _rules_cache["data"]

    data: dict[str, Any] = {"catalog": [], "customRules": [], "enabledTypes": set()}
    try:
        response = requests.get(
            f"{BACKEND_BASE_URL.rstrip('/')}/internal/vision/rules",
            headers=_headers(),
            timeout=4,
        )
        if response.ok:
            body = response.json()
            catalog = body.get("catalog") or []
            custom = body.get("customRules") or []
            enabled = {
                item.get("alertType")
                for item in catalog
                if item.get("enabled") and item.get("alertType")
            }
            # Custom rules ativas entram pelo baseType
            for rule in custom:
                if rule.get("enabled") and rule.get("baseType"):
                    enabled.add(rule["baseType"])
            accuracy = body.get("accuracy") or {}
            data = {
                "catalog": catalog,
                "customRules": custom,
                "enabledTypes": enabled,
                "paramsByType": {
                    item.get("alertType"): _safe_json(item.get("paramsJson"))
                    for item in catalog
                    if item.get("alertType")
                },
                "suggestedMinConfidence": accuracy.get("suggestedMinConfidence"),
            }
        else:
            # 401/404/500: não filtrar tipos (senão zera alertas)
            logger.warning("Regras vision HTTP %s — liberando tipos core", response.status_code)
            data["enabledTypes"] = None
    except Exception as exc:  # noqa: BLE001
        logger.debug("Regras via backend indisponíveis: %s", exc)
        data["enabledTypes"] = None  # None = não filtrar (backend offline)

    _rules_cache["at"] = now
    _rules_cache["data"] = data
    return data


# Se o catálogo vier vazio/quebrado, ainda assim liberamos os tipos principais da loja.
_CORE_ALERT_TYPES = {
    "UNUSUAL_DWELL",
    "POSSIBLE_CONCEALMENT",
    "POSSIBLE_PICKUP",
    "RESTRICTED_AREA_ENTRY",
    "LINE_CROSSING",
    "RAPID_MOVEMENT",
    "GROUP_LOITERING",
    "POSSIBLE_CARRYING",
    "POSSIBLE_CROUCH",
    "SUSPICIOUS_MOVEMENT",
    "ABANDONED_OBJECT",
}


def is_type_enabled(alert_type: str, rules: dict[str, Any] | None = None) -> bool:
    cfg = rules or fetch_vision_rules()
    enabled = cfg.get("enabledTypes")
    if enabled is None:
        return True
    if len(enabled) == 0:
        return alert_type in _CORE_ALERT_TYPES
    return alert_type in enabled


def _safe_json(raw: str | None) -> dict:
    if not raw:
        return {}
    try:
        value = json.loads(raw)
        return value if isinstance(value, dict) else {}
    except json.JSONDecodeError:
        return {}
