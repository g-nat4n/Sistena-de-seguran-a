"""Catálogo oficial de comportamentos do Vision (fonte única para health/docs)."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class BehaviorDef:
    code: str
    label_pt: str
    priority: str
    status: str  # active | needs_zone | heuristic | external
    description: str


BEHAVIOR_CATALOG: list[BehaviorDef] = [
    BehaviorDef(
        "PERSON_PASSING",
        "Pessoa passando",
        "LOW",
        "active",
        "Pessoa se deslocando pela cena (passagem).",
    ),
    BehaviorDef(
        "POSSIBLE_CONCEALMENT",
        "Possível ocultação de mercadoria",
        "HIGH",
        "active",
        "Mão em direção ao tronco com trajetória compatível com ocultação.",
    ),
    BehaviorDef(
        "UNUSUAL_DWELL",
        "Permanência incomum",
        "MEDIUM",
        "active",
        "Muito tempo parado com pouco deslocamento.",
    ),
    BehaviorDef(
        "POSSIBLE_CARRYING",
        "Possível carregamento de objeto",
        "MEDIUM",
        "heuristic",
        "Punhos à frente do tronco de forma sustentada.",
    ),
    BehaviorDef(
        "LINE_CROSSING",
        "Passagem de limite",
        "HIGH",
        "needs_zone",
        "Cruza linha virtual configurada na câmera.",
    ),
    BehaviorDef(
        "POSSIBLE_PICKUP",
        "Possível retirada de item",
        "HIGH",
        "heuristic",
        "Alcance com a mão (e zona de prateleira, se houver).",
    ),
    BehaviorDef(
        "POSSIBLE_CROUCH",
        "Agachar / ajoelhar",
        "MEDIUM",
        "active",
        "Postura baixa (ombro/quadril) compatível com agachar.",
    ),
    BehaviorDef(
        "RAPID_MOVEMENT",
        "Movimento brusco / corrida",
        "MEDIUM",
        "active",
        "Deslocamento rápido na cena.",
    ),
    BehaviorDef(
        "RESTRICTED_AREA_ENTRY",
        "Entrada em área restrita",
        "CRITICAL",
        "needs_zone",
        "Entra em polígono restrito configurado.",
    ),
    BehaviorDef(
        "AFTER_HOURS_MOVEMENT",
        "Movimentação fora do horário",
        "HIGH",
        "external",
        "Movimento combinado com regra de horário (app/backend).",
    ),
    BehaviorDef(
        "SUSPICIOUS_MOVEMENT",
        "Movimentação suspeita",
        "LOW",
        "active",
        "Fallback genérico de presença/movimento.",
    ),
    BehaviorDef(
        "GROUP_LOITERING",
        "Grupo parado",
        "MEDIUM",
        "active",
        "Duas ou mais pessoas próximas e paradas.",
    ),
    BehaviorDef(
        "ABANDONED_OBJECT",
        "Objeto abandonado",
        "HIGH",
        "heuristic",
        "Mochila/bolsa/mala sem pessoa próxima por N segundos.",
    ),
    BehaviorDef(
        "CUSTOM_BEHAVIOR",
        "Comportamento personalizado",
        "MEDIUM",
        "external",
        "Regra criada pelo app (mapeia para um tipo base).",
    ),
]


def catalog_codes() -> list[str]:
    return [item.code for item in BEHAVIOR_CATALOG]


def catalog_as_dicts() -> list[dict]:
    return [
        {
            "code": item.code,
            "label": item.label_pt,
            "priority": item.priority,
            "status": item.status,
            "description": item.description,
        }
        for item in BEHAVIOR_CATALOG
    ]
