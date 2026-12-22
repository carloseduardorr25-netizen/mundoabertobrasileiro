"""Becos e vilas dos bairros populares (Vila Nova e Morro).

O miolo de um quarteirão popular é cheio de casas de fundo. Aqui cada miolo ganha becos de 2,5 m que
o atravessam de rua a rua, e as casas de fundo ficam nos dois lados, com a frente no beco:
  - um miolo largo ganha mais de um beco, lado a lado; um estreito, um beco com casas de um lado só;
  - o beco sai para a rua entre duas casas da frente (cada uma cede metade da largura);
  - miolo estreito demais (ou pedaço que ficou sem frente) vira quintal.

Contas feitas num referencial local: s ao longo do beco, n para o lado.
"""
import math

import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import nearest_points, polygonize, unary_union

BECO = 2.5            # largura do beco (m)
FUNDO_MIN = 6.0       # fundo mínimo de um lote de beco (m)
FUNDO_MAX = 12.5      # fundo máximo: dali para trás vira quintal (m)
TESTADA_MIN = 3.4     # frente mínima de um lote para o beco (m)
AREA_MIN = 90.0       # miolo menor que isto fica como quintal (m²)

NOMES = [
    'Beco da Luz', 'Beco do Cajueiro', 'Vila São José', 'Beco da Mangueira', 'Beco do Rosário', 'Vila Santa Rita',
    'Beco da Costureira', 'Beco do Pescador', 'Vila Esperança', 'Beco do Rádio', 'Beco das Comadres',
    'Vila São Francisco', 'Beco da Goiabeira', 'Beco do Ferreiro', 'Vila São Pedro', 'Beco da Rede',
    'Beco do Sanfoneiro', 'Vila Santo Antônio', 'Beco da Tapioca', 'Beco do Galo', 'Vila Boa Sorte',
    'Beco do Cordel', 'Beco da Jangada', 'Vila Santa Luzia', 'Beco do Carrossel', 'Beco da Rendeira',
    'Vila São Miguel', 'Beco do Violeiro', 'Beco da Cuia', 'Vila Bom Jesus', 'Beco do Alfaiate', 'Beco da Farinha',
    'Vila São João', 'Beco do Relógio', 'Beco da Benzedeira', 'Vila Santa Clara', 'Beco do Algodão', 'Beco da Peteca',
    'Beco da Bila', 'Vila Operária', 'Beco do Arraiá', 'Beco da Coruja', 'Beco do Baião', 'Vila das Flores',
    'Beco das Panelas', 'Beco do Pote', 'Beco do Juá', 'Vila Santa Teresa', 'Beco da Siriguela', 'Beco do Caju',
    'Beco da Cisterna', 'Vila São Raimundo', 'Beco do Vaqueiro', 'Beco do Seu Mané', 'Beco da Dona Zefa',
    'Vila São Sebastião', 'Beco do Seu Raimundo', 'Beco da Dona Nenê', 'Beco do Tamborete', 'Vila Padre Cícero',
    'Beco da Lamparina', 'Beco do Radinho', 'Beco da Cocada', 'Vila Nova Vida', 'Beco da Rapadura',
    'Beco do Papagaio', 'Beco da Carambola', 'Vila Sossego', 'Beco do Pião', 'Beco da Arraia', 'Beco do Jereré',
    'Vila Alegria', 'Beco do Mandacaru', 'Beco da Palma', 'Beco do Chinelo', 'Vila Bela Vista',
]


def partes(g, area=0.0):
    """Polígonos de uma geometria (mesmo dentro de coleções) com mais de `area` m²."""
    if g.is_empty:
        return []
    if g.geom_type == 'Polygon':
        return [g] if g.area > area else []
    return [p for h in getattr(g, 'geoms', []) for p in partes(h, area)]


def maior(g):
    return max(partes(g), key=lambda p: p.area)


def linhas(g):
    if g.is_empty:
        return []
    if g.geom_type == 'LineString':
        return [g]
    return [s for h in getattr(g, 'geoms', []) for s in linhas(h)]


def eixo(g):
    """Direção do lado comprido do miolo (unitária)."""
    r = list(g.minimum_rotated_rectangle.exterior.coords)
    lados = [((r[i + 1][0] - r[i][0]), (r[i + 1][1] - r[i][1])) for i in range(2)]
    ux, uz = max(lados, key=lambda d: math.hypot(*d))
    L = math.hypot(ux, uz) or 1.0
    return ux / L, uz / L


def divisas(B, frente_lotes, g):
    """Divisas entre dois lotes da frente que vão da rua até o miolo: [(ponto da rua, ponto do miolo)]."""
    out = []
    ext = B.exterior
    for i, a in enumerate(frente_lotes):
        for b in frente_lotes[i + 1:]:
            if a.distance(b) > 0.01:
                continue
            comum = [s for s in linhas(shapely.line_merge(a.boundary.intersection(b.boundary))) if s.length > 4]
            for s in comum:
                p, r = Point(s.coords[0]), Point(s.coords[-1])
                if ext.distance(p) > ext.distance(r):
                    p, r = r, p
                if ext.distance(p) < 0.4 and g.distance(r) < 0.6 and p.distance(r) > 4:
                    out.append((p, r, a, b))
    return out


def abre(B, frente_lotes, g, frente, var, rng, ate_a_rua):
    """Abre os becos de um miolo g do quarteirão B. `ate_a_rua(p)` devolve o ponto do eixo da rua em
    frente ao ponto p da beira do quarteirão. Devolve (becos, corredor, lotes, quintais) ou None se o
    miolo não comporta beco; cada lote é (polígono, ponto da frente, direção para o beco, nº do beco)."""
    if g.area < AREA_MIN:
        return None
    # sem as lascas finas das pontas (elas entortam o retângulo que dá o rumo do beco)
    limpo = partes(g.buffer(-1.4).buffer(1.35, join_style='mitre').intersection(g), AREA_MIN * 0.8)
    if not limpo:
        return None
    g = max(limpo, key=lambda p: p.area)
    ux, uz = eixo(g)
    ida = [ux, uz, -uz, ux, 0, 0]          # (x, z) -> (s, n)
    volta = [ux, -uz, uz, ux, 0, 0]
    gl = maior(shapely.set_precision(affinity.affine_transform(g, ida).buffer(0), 0.01))
    s0, n0, s1, n1 = gl.bounds
    # largura útil: a mediana das cordas atravessadas (o retângulo exagera nos miolos tortos)
    cordas = []
    for k in range(1, 12):
        s = s0 + (s1 - s0) * k / 12
        cordas.append(sum(x.length for x in linhas(gl.intersection(LineString([(s, n0 - 1), (s, n1 + 1)])))))
    larg = sorted(cordas)[len(cordas) // 2]
    if larg < BECO + FUNDO_MIN - 0.6:
        return None
    W = n1 - n0
    if larg < 2 * FUNDO_MIN + BECO - 0.8:
        # um lado só: o beco encosta nos quintais da frente e as casas ficam do outro lado
        lado = rng.choice((-1, 1))
        eixos = [(n0 if lado > 0 else n1) + lado * (BECO / 2 + 0.05)]
        fileiras = [(0, lado, BECO / 2, W)]
    else:
        nb = max(1, math.ceil((W - BECO - 0.5) / (2 * (FUNDO_MAX + 2.0))))
        passo = W / nb
        eixos = [n0 + (k + 0.5) * passo for k in range(nb)]
        fileiras = [(k, lado, BECO / 2, (passo / 2 if (0 <= k + lado < nb) else W)) for k in range(nb) for lado in (-1, 1)]

    divs = [(affinity.affine_transform(p, ida), affinity.affine_transform(r, ida)) for p, r, _, _ in
            divisas(B, frente_lotes, g)]
    usadas = []
    becos, tocos, eixos_ok = [], [], {}
    for k, n in enumerate(eixos):
        dentro = linhas(gl.intersection(LineString([(s0 - 1, n), (s1 + 1, n)])))
        if not dentro:
            continue
        c = max(dentro, key=lambda x: x.length)
        a, b = sorted((c.coords[0][0], c.coords[-1][0]))
        if b - a < 8:
            continue
        pontas = []
        for e, sinal in ((a, 1), (b, -1)):
            melhor = None
            for i, (p, r) in enumerate(divs):
                if any(r.distance(q) < 4.5 for q in usadas):
                    continue
                d = r.distance(Point(e, n))
                dx, dn = r.x - p.x, r.y - p.y
                L = math.hypot(dx, dn)
                cos = abs(dx) / L
                custo = d + 6.0 * (1 - cos) + 0.25 * max(0.0, L - 14)
                if melhor is None or custo < melhor[0]:
                    melhor = (custo, d, i, cos)
            if melhor is None or melhor[1] > 22:
                pontas.append(None)
                continue
            _, _, i, cos = melhor
            p, r = divs[i]
            usadas.append(r)
            L = p.distance(r)
            dx, dn = (r.x - p.x) / L, (r.y - p.y) / L
            # entra um pouco no miolo e vai para o eixo do beco (de viés se vem no mesmo rumo)
            ent = (r.x + dx * 1.5, r.y + dn * 1.5)
            lateral = abs(n - ent[1])
            junta = min(max(ent[0] + sinal * lateral * cos, a), b)
            pontas.append((p, r, ent, junta, cos))
        if pontas[0] is None and pontas[1] is None:
            continue
        ini = pontas[0][3] if pontas[0] else a + 0.8
        fim = pontas[1][3] if pontas[1] else b - 0.8
        if fim - ini < 2.0:
            meio = (ini + fim) / 2
            ini = fim = meio
        pts = []
        if pontas[0]:
            p, r, ent = pontas[0][:3]
            pts += [('rua', p), (r.x, r.y), ent]
        pts.append((ini, n))
        if fim > ini:
            pts.append((fim, n))
        if pontas[1]:
            p, r, ent = pontas[1][:3]
            pts += [ent, (r.x, r.y), ('rua', p)]
        # volta para o mapa; as pontas da rua vão até o eixo dela
        geo = []
        for q in pts:
            if q[0] == 'rua':
                P = affinity.affine_transform(q[1], volta)
                eixo_rua = ate_a_rua(P)
                if geo:
                    geo += [(P.x, P.y), eixo_rua]
                else:
                    geo += [eixo_rua, (P.x, P.y)]
            else:
                P = affinity.affine_transform(Point(q), volta)
                geo.append((P.x, P.y))
        traco = [geo[0]]
        for q in geo[1:]:
            if math.dist(q, traco[-1]) > 0.4:
                traco.append(q)
        becos.append(LineString(traco))
        eixos_ok[k] = n
        # o pedaço do eixo que passa da entrada lateral continua como beco sem saída
        for lim, junta, sinal in ((a, ini, 1), (b, fim, -1)):
            if (junta - lim) * sinal > 7.0:
                P0 = affinity.affine_transform(Point(lim + sinal * 1.0, n), volta)
                P1 = affinity.affine_transform(Point(junta, n), volta)
                tocos.append(LineString([(P0.x, P0.y), (P1.x, P1.y)]))
    if not becos:
        return None
    corredor = unary_union([b.buffer(BECO / 2, cap_style='flat', join_style='round') for b in becos] +
                           [t.buffer(BECO / 2, cap_style='flat') for t in tocos])
    corrl = shapely.set_precision(affinity.affine_transform(corredor, ida).buffer(0), 0.01)

    lotes, quintais = [], []
    usado = []
    for k, lado, na, nb_ in fileiras:
        if k not in eixos_ok:
            continue
        n = eixos_ok[k]
        ya, yb = sorted((n + lado * na, n + lado * nb_))
        faixa = gl.intersection(box(s0 - 1, ya, s1 + 1, yb)).difference(corrl.buffer(0.02))
        usado.append(box(s0 - 1, ya, s1 + 1, yb))
        for R in partes(faixa, 12.0):
            # o que passa do fundo máximo fica como quintal
            fundo = n + lado * (na + FUNDO_MAX + 2.0)
            lim = sorted((n, fundo))
            perto = R.intersection(box(s0 - 1, lim[0], s1 + 1, lim[1]))
            quintais += partes(R.difference(perto.buffer(0.01)), 25.0)
            for Q in partes(perto, 12.0):
                qs0, _, qs1, _ = Q.bounds
                nl = max(1, round((qs1 - qs0) / frente))
                cortes = [qs0 + (qs1 - qs0) * (i + rng.uniform(-var, var) * 0.5) / nl for i in range(1, nl)]
                redes = unary_union([Q.boundary] + [LineString([(c, ya - 1), (c, yb + 1)]) for c in cortes])
                celulas = [h for h in polygonize(redes) if Q.contains(h.representative_point())]
                lotes_q, soltas = [], []
                for h in celulas:
                    beira = [x for x in linhas(h.exterior.intersection(corrl.buffer(0.12)))]
                    test = sum(x.length for x in beira)
                    (lotes_q if test >= TESTADA_MIN and h.area >= 24 else soltas).append(h)
                # pedaço sem frente vai para o vizinho com a maior divisa em comum
                mudou = True
                while mudou and soltas:
                    mudou = False
                    for h in list(soltas):
                        cands = [(h.buffer(0.02).intersection(o).area, i) for i, o in enumerate(lotes_q)]
                        cands = [t for t in cands if t[0] > 0.02 * 2.5]
                        if not cands:
                            continue
                        i = max(cands)[1]
                        u = unary_union([lotes_q[i].buffer(0.01), h.buffer(0.01)]).buffer(-0.01)
                        if u.geom_type != 'Polygon' or u.area > 2.4 * frente * FUNDO_MAX:
                            continue
                        lotes_q[i] = u
                        soltas.remove(h)
                        mudou = True
                quintais += [h for h in soltas if h.area > 8]
                for h in lotes_q:
                    segs = []
                    for x in linhas(h.exterior.intersection(corrl.buffer(0.12))):
                        cs = list(x.coords)
                        segs += [(cs[i], cs[i + 1]) for i in range(len(cs) - 1)]
                    # a frente é o trecho reto mais comprido virado para o beco
                    (x0, y0), (x1, y1) = max(segs, key=lambda t: math.dist(*t))
                    m = ((x0 + x1) / 2, (y0 + y1) / 2)
                    q = nearest_points(affinity.affine_transform(unary_union(becos + tocos), ida), Point(m))[0]
                    nx, ny = -(y1 - y0), (x1 - x0)
                    if nx * (q.x - m[0]) + ny * (q.y - m[1]) < 0:
                        nx, ny = -nx, -ny
                    ang_l = math.atan2(ny, nx)
                    P = affinity.affine_transform(Point(m), volta)
                    ang = math.atan2(uz * math.cos(ang_l) + ux * math.sin(ang_l), ux * math.cos(ang_l) - uz * math.sin(ang_l))
                    lotes.append((affinity.affine_transform(h, volta).buffer(0), (P.x, P.y), ang, k))
    # o que sobrou do miolo fora das fileiras
    sobra = [gl]
    for u in usado + [corrl]:
        sobra = [p for q in sobra for p in partes(shapely.difference(q, u, grid_size=0.01), 1.0)]
    quintais += [p for p in sobra if p.area > 25.0]
    quintais = [affinity.affine_transform(q, volta).buffer(0) for q in quintais]
    return becos, tocos, corredor, lotes, quintais
