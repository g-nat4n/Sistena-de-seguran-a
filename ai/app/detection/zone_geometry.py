"""Geometria normalizada (0..1) para linhas e polígonos de zona."""

from __future__ import annotations


def point_in_polygon(x: float, y: float, points: list[tuple[float, float]]) -> bool:
    """Ray casting — pontos em coordenadas normalizadas."""
    if len(points) < 3:
        return False
    inside = False
    j = len(points) - 1
    for i, (xi, yi) in enumerate(points):
        xj, yj = points[j]
        intersects = ((yi > y) != (yj > y)) and (
            x < (xj - xi) * (y - yi) / ((yj - yi) or 1e-9) + xi
        )
        if intersects:
            inside = not inside
        j = i
    return inside


def _side(ax: float, ay: float, bx: float, by: float, px: float, py: float) -> float:
    return (bx - ax) * (py - ay) - (by - ay) * (px - ax)


def segment_crossed(
    a: tuple[float, float],
    b: tuple[float, float],
    p0: tuple[float, float],
    p1: tuple[float, float],
) -> bool:
    """True se o segmento p0→p1 cruza a linha a→b (incluindo extremos próximos)."""
    s0 = _side(a[0], a[1], b[0], b[1], p0[0], p0[1])
    s1 = _side(a[0], a[1], b[0], b[1], p1[0], p1[1])
    if s0 == 0 or s1 == 0:
        # Ponto exatamente na linha: conta como cruzamento se veio de um lado
        return s0 != s1
    if (s0 > 0) == (s1 > 0):
        return False
    t0 = _side(p0[0], p0[1], p1[0], p1[1], a[0], a[1])
    t1 = _side(p0[0], p0[1], p1[0], p1[1], b[0], b[1])
    if t0 == 0 or t1 == 0:
        return True
    return (t0 > 0) != (t1 > 0)
