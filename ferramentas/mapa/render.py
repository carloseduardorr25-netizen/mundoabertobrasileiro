"""Desenha a planta em SVG (em metros: 1 unidade do SVG = 1 m)."""
from shapely.geometry import Polygon, MultiPolygon, LineString, MultiLineString

COR_REGIAO = {
    'pop': '#e7b7a0', 'med': '#e9d3a3', 'rica': '#cfe0b4', 'cen': '#d9c2dc', 'pub': '#c7d6ee',
    'ind': '#d3cbbf', 'nat': '#cfe7d2', 'rur': '#e3dcae',
}


def _ring(coords, nd=1):
    pts = list(coords)
    if len(pts) > 1 and pts[0] == pts[-1]:
        pts = pts[:-1]
    return 'M' + 'L'.join(f'{x:.{nd}f} {z:.{nd}f}' for x, z in pts) + 'Z'


def poly_d(g, nd=1):
    if g is None or g.is_empty:
        return ''
    out = []
    for p in getattr(g, 'geoms', [g]):
        if p.geom_type != 'Polygon':
            continue
        out.append(_ring(p.exterior.coords, nd))
        for r in p.interiors:
            out.append(_ring(r.coords, nd))
    return ''.join(out)


def line_d(g, nd=1):
    if g is None or g.is_empty:
        return ''
    out = []
    for l in getattr(g, 'geoms', [g]):
        if l.geom_type != 'LineString':
            continue
        pts = list(l.coords)
        out.append('M' + 'L'.join(f'{x:.{nd}f} {z:.{nd}f}' for x, z in pts))
    return ''.join(out)
