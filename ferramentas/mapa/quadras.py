"""Quarteirões e lotes (etapa 4).

Quarteirão = o que sobra entre as ruas, descontada a largura de cada via (calçada inclusa),
a água, a areia, as praças e a margem dos riachos.
Lote = faixa ao longo da frente do quarteirão, cortada em pedaços do tamanho típico do bairro.
"""
import math
import random

import shapely
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union, polygonize, nearest_points
from shapely.strtree import STRtree

import base

# frente (m), fundo (m), variação da frente (fração) — tabela da etapa 2
LOTE = {
    'vilanova': (6.5, 18, 0.28),
    'morro': (6.0, 14, 0.32),
    'esperanca': (9.0, 20, 0.0),
    'residencial': (11.0, 27, 0.12),
    'palmeiras': (11.5, 28, 0.12),
    'alto': (26.0, 40, 0.2),
    'jardim': (24.0, 38, 0.2),
    'centro': (11.0, 38, 0.3),
    'distrito': (55.0, 70, 0.3),
    'industrial': (85.0, 95, 0.3),
    'publica': (70.0, 75, 0.3),
    'praia': (12.0, 24, 0.25),
    'rural': (80.0, 120, 0.35),
}
SEM_LOTES = {'lagoa', 'mata', 'serra'}
# o que vira o miolo do quarteirão (o que sobra no meio, atrás dos lotes)
MIOLO = {'centro': 'estacionamento', 'alto': 'bosque', 'jardim': 'bosque', 'residencial': 'quintais',
         'palmeiras': 'quintais', 'esperanca': 'quintais', 'distrito': 'patio', 'industrial': 'patio',
         'publica': 'patio', 'rural': 'roca', 'praia': 'quintais'}
POPULAR = {'vilanova', 'morro'}


def area_das_ruas(vias):
    return unary_union([v.geom.buffer(v.w / 2, quad_segs=3) for v in vias if v.tipo != 'trilha'])


def quadras(c):
    todas = c['vias'] + c['locais']
    linhas = [v.geom for v in todas if v.tipo != 'trilha'] + [base.MAPA.exterior]
    faces = [f for f in polygonize(unary_union(linhas)) if f.area > 200]
    ruas_a = area_das_ruas(todas)
    tirar = [c['mar'], c['praia'], base.lagoa_poly()]
    tirar += [g for _, _, tipo, g in c['verdes']]
    for nome, r in base.riachos().items():
        tirar.append(r.buffer(15))     # margem do riacho (área de preservação)
    tirar_u = unary_union(tirar + [ruas_a])
    regioes = [(r, f) for r, f in c['faces']]
    arv = STRtree([f for _, f in regioes])
    out = []
    for f in faces:
        p = f.representative_point()
        idx = [i for i in arv.query(p) if regioes[i][1].contains(p)]
        reg = regioes[idx[0]][0] if idx else 'mata'
        if reg in SEM_LOTES:
            continue
        q = f.difference(tirar_u)
        for g in getattr(q, 'geoms', [q]):
            if g.geom_type == 'Polygon' and g.area > 150:
                out.append(dict(regiao=reg, geom=g.buffer(0)))
    return out


def _normal_dentro(B, R, s):
    L = R.length
    a = R.interpolate((s - 1.5) % L)
    b = R.interpolate((s + 1.5) % L)
    tx, tz = b.x - a.x, b.y - a.y
    n = math.hypot(tx, tz) or 1
    nx, nz = -tz / n, tx / n
    p = R.interpolate(s % L)
    if not B.contains(Point(p.x + nx * 0.6, p.y + nz * 0.6)):
        nx, nz = -nx, -nz
    return p, nx, nz


def _cantos(B, R, ang_min=32):
    simp = B.simplify(1.2).exterior
    pts = list(simp.coords)[:-1]
    n = len(pts)
    out = []
    for i in range(n):
        ax, az = pts[i - 1]
        bx, bz = pts[i]
        cx, cz = pts[(i + 1) % n]
        a1 = math.atan2(bz - az, bx - ax)
        a2 = math.atan2(cz - bz, cx - bx)
        d = math.degrees((a2 - a1 + math.pi) % (2 * math.pi) - math.pi)
        if abs(d) >= ang_min:
            out.append(R.project(Point(bx, bz)))
    return sorted(out)


def _juntar_lascas(pecas, minimo):
    pecas = sorted(pecas, key=lambda g: g.area)
    mudou = True
    while mudou and len(pecas) > 1:
        mudou = False
        for i, g in enumerate(pecas):
            if g.area >= minimo:
                continue
            melhor, comp = None, 0.0
            for j, h in enumerate(pecas):
                if j != i:
                    inter = g.boundary.intersection(h.boundary).length
                    if inter > comp:
                        melhor, comp = j, inter
            if melhor is None:
                continue
            u = pecas[melhor].union(g).buffer(0)
            if u.geom_type != 'Polygon':
                continue
            pecas[melhor] = u
            pecas.pop(i)
            mudou = True
            break
    return pecas


def lotear(B, frente, fundo, var, rng):
    """Faixas de frente: cada lado do quarteirão (entre dois cantos) ganha a sua faixa,
    os lados compridos primeiro (eles ficam com as esquinas, como nas quadras de verdade)."""
    if B.area < frente * fundo * 0.6:
        return [B]
    raio = shapely.maximum_inscribed_circle(B, 0.5).length
    d = min(fundo, 0.97 * raio)
    if d < 4:
        return [B]
    R = LineString(B.exterior.coords)
    L = R.length
    cantos = _cantos(B, R)
    if len(cantos) < 2:
        lados = [(0.0, L)]
    else:
        lados = [(c0, (cantos[(i + 1) % len(cantos)] - c0) % L or L) for i, c0 in enumerate(cantos)]
    lados.sort(key=lambda t: -t[1])
    from shapely.ops import substring
    livre = B
    lotes_out = []
    for c0, Lr in lados:
        if Lr < frente * 0.5:
            continue
        if c0 + Lr <= L:
            lado = substring(R, c0, c0 + Lr)
        else:
            a = list(substring(R, c0, L).coords)
            b = list(substring(R, 0, c0 + Lr - L).coords)
            lado = LineString(a + b[1:])
        zona = lado.buffer(d, cap_style='flat', quad_segs=4).intersection(livre)
        zona = max(getattr(zona, 'geoms', [zona]), key=lambda g: g.area) if not zona.is_empty else zona
        if zona.is_empty or zona.geom_type != 'Polygon' or zona.area < frente * d * 0.4:
            continue
        livre = livre.difference(zona)
        n = max(1, round(Lr / frente))
        cortes = []
        for k in range(1, n):
            sk = Lr * (k + (rng.uniform(-var, var) * 0.5 if var else 0)) / n
            p = lado.interpolate(sk)
            a_ = lado.interpolate(max(0.0, sk - 1.5))
            b_ = lado.interpolate(min(Lr, sk + 1.5))
            tx, tz = b_.x - a_.x, b_.y - a_.y
            nn = math.hypot(tx, tz) or 1
            nx, nz = -tz / nn, tx / nn
            if not B.contains(Point(p.x + nx * 0.6, p.y + nz * 0.6)):
                nx, nz = -nx, -nz
            cortes.append(LineString([(p.x - nx * 0.5, p.y - nz * 0.5), (p.x + nx * (d + 1), p.y + nz * (d + 1))]))
        pecas = [g for g in polygonize(unary_union([zona.boundary] + cortes))
                 if zona.contains(g.representative_point())]
        lotes_out += _juntar_lascas(pecas, frente * d * 0.35)
    return [p for p in lotes_out if p.geom_type == 'Polygon' and p.area > 20]


def lotes(qs, todas, seed=2004):
    rng = random.Random(seed)
    vias = [v for v in todas if v.tipo not in ('trilha',)]
    arv = STRtree([v.geom for v in vias])
    out, miolos = [], []
    for qi, q in enumerate(qs):
        reg = q['regiao']
        frente, fundo, var = LOTE.get(reg, (12, 25, 0.2))
        B = q['geom']
        frente_lotes = lotear(B, frente, fundo, var, rng)
        resto = B.difference(unary_union(frente_lotes)) if frente_lotes else None
        de_fundo = []
        if resto is not None and reg in POPULAR:
            # bairro popular: o miolo vira casas de fundo, que saem por servidões e becos
            for g in getattr(resto, 'geoms', [resto]):
                if g.geom_type == 'Polygon' and g.area > 200:
                    enc = g.buffer(-1.2)
                    for h in getattr(enc, 'geoms', [enc]):
                        if h.geom_type == 'Polygon' and h.area > 60:
                            de_fundo += lotear(h, frente * 1.1, fundo * 0.75, var, rng)
            resto = resto.difference(unary_union(de_fundo)) if de_fundo else resto
        if resto is not None and not resto.is_empty:
            for g in getattr(resto, 'geoms', [resto]):
                if g.geom_type == 'Polygon' and g.area > 120:
                    miolos.append(dict(regiao=reg, quadra=qi, geom=g, uso=MIOLO.get(reg, 'quintais')))
        for g, fundo_flag in [(g, False) for g in frente_lotes] + [(g, True) for g in de_fundo]:
            idx = arv.query(g.buffer(14))
            if len(idx) == 0:
                v = None
            else:
                v = min((vias[i] for i in idx), key=lambda v: g.distance(v.geom) - v.w / 2)
            if v is None or fundo_flag:
                frente_pt, ang, vid, vnome, vtipo = g.representative_point(), None, None, None, None
                frente_pt = (frente_pt.x, frente_pt.y)
                if v is not None:
                    vid, vnome, vtipo = v.id, v.nome, v.tipo
            else:
                borda_rua = nearest_points(g.exterior, v.geom)[0]
                pr = nearest_points(v.geom, borda_rua)[0]
                ang = math.atan2(pr.y - borda_rua.y, pr.x - borda_rua.x)
                frente_pt, vid, vnome, vtipo = (borda_rua.x, borda_rua.y), v.id, v.nome, v.tipo
            out.append(dict(regiao=reg, geom=g, quadra=qi, via=vid, nome_via=vnome, tipo_via=vtipo,
                            frente=frente_pt, dir_rua=ang, fundo=fundo_flag))
    return out, miolos
