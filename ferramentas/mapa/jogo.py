"""Entrega 1: o mapa no formato que o jogo lê (public/mapa/).

Lê docs/mapa/cidade.json e o relevo (base.altura) e grava public/mapa/cidade.json, um JSON com duas
partes compactadas (gzip em base64, para o arquivo ser servido como texto em qualquer lugar):
  chao  chão final numa grade de 5 m (601 x 401, linhas de norte para sul): altura em cm (int16,
        guardada como diferença para o ponto a oeste) e depois um byte por ponto com o tipo de chão
        (bits 0-2), se é calçado (bit 3) e a região (bits 4-7, 0 = nenhuma)
  mapa  vias (eixo, pista, largura, piso), calçadas e cruzamentos de cada bloco de 250 m, ilhas das
        rotatórias, água (mar, lagoa, lagos e riachos), verdes e regiões

O chão final é o relevo com:
  - o trecho do jogo atual (protótipo) nivelado na altura Y0 da Av. Sete de Setembro;
  - mar, praia, lagoa, lagos e riachos escavados;
  - cada rua plana de um lado ao outro, com uma faixa plana além da calçada e a beira concordando
    com o terreno (a malha do chão tem pontos a cada 5 m, então a faixa plana evita que o terreno
    "fure" o asfalto).

Coordenadas da cidade em metros (X leste, Z sul, Y altura). O jogo usa x = X - 800, z = Z - 853,4
e y = Y - Y0. Nos arquivos, as coordenadas dos contornos vão em decímetros (inteiros).

Rodar de ferramentas/mapa:  python3 jogo.py
"""
import base64
import gzip
import json
import math
import os
import time

import numpy as np
import shapely
from scipy import ndimage
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box
from shapely.ops import substring, unary_union

import base

T0 = time.time()
CID = '../../docs/mapa/cidade.json'
SAIDA = '../../public/mapa'
PASSO = 5.0
NX = int(base.W / PASSO) + 1
NZ = int(base.H / PASSO) + 1
ORIGEM = (800.0, 853.4)
BLOCO = 250.0
NBX, NBZ = int(base.W / BLOCO), int(base.H / BLOCO)
MAR = 2.5            # nível do mar (m)
FOLGA = 4.0          # faixa plana além da largura total da via (m)
CONCORDA = 12.0      # largura da concordância entre a faixa plana e o terreno (m)

# pista (m) de cada tipo; o resto da largura total é calçada (ou acostamento de terra)
PISTA = {
    'anel': 19.0, 'beiramar': 22.0, 'av_comercial': 20.0, 'av_bairro': 12.0, 'via_industrial': 11.0,
    'av_lagoa': 9.5, 'rua_centro': 10.0, 'rua_arborizada': 8.0, 'rua_calcamento': 8.0, 'rua_residencial': 7.0,
    'rua_conjunto': 6.0, 'estrada_terra': 6.0, 'rua_popular': 5.5, 'estrada_serra': 6.0, 'ladeira': 5.3,
    'calcadao': 0.0, 'beco': 2.5, 'trilha': 1.8,
}
PEDESTRE = {'calcadao', 'beco', 'trilha'}
SEM_CALCADA = {'estrada_terra', 'estrada_serra', 'ladeira', 'beco', 'trilha'}
KIT_SEM_CALCADA = {'nenhuma', 'mato', 'mureta'}
MATERIAL_CALCADA = {'ladrilho': 'ladrilho', 'pedra_portuguesa': 'pedra_portuguesa', 'bloquete': 'bloquete'}
# rampa máxima do perfil (fração); as outras vias acompanham o terreno suavizado
RAMPA = {'estrada_serra': 0.13}

TIPO_CHAO = {'areia': 0, 'grama': 1, 'terra': 2, 'mato': 3, 'cimento': 4, 'praia': 5, 'pedra': 6, 'agua': 7}
CHAO_REGIAO = {
    'vilanova': 'areia', 'morro': 'terra', 'esperanca': 'areia', 'residencial': 'grama', 'palmeiras': 'grama',
    'alto': 'grama', 'jardim': 'grama', 'centro': 'cimento', 'praia': 'areia', 'rural': 'terra',
    'distrito': 'terra', 'industrial': 'cimento', 'publica': 'grama', 'lagoa': 'grama', 'mata': 'mato',
}
KIT_REGIAO = {'mata': 'serra'}

# trecho do jogo atual: avenida, lojas e o lado sul (casas, campinho, praça), em X, Z da cidade
PROTOTIPO = [(690.0, 844.4, 910.0, 862.4), (748.0, 831.4, 844.0, 844.4), (705.0, 862.4, 872.0, 946.4)]


def anel_pts(coords):
    return [(float(x), float(z)) for x, z in coords]


def poligono(c):
    return Polygon(anel_pts(c['fora']), [anel_pts(f) for f in c.get('furos', [])])


def poligonos(g):
    if g.is_empty:
        return []
    if isinstance(g, Polygon):
        return [g]
    if isinstance(g, MultiPolygon):
        return list(g.geoms)
    return [p for p in getattr(g, 'geoms', []) if isinstance(p, Polygon)] + \
        [q for p in getattr(g, 'geoms', []) if isinstance(p, MultiPolygon) for q in p.geoms]


def dm(v):
    return int(round(v * 10))


def anel_dm(coords):
    """Contorno em decímetros: primeiro ponto inteiro, os outros como diferença do anterior."""
    pts = list(coords)
    if len(pts) > 1 and pts[0] == pts[-1]:
        pts = pts[:-1]
    out = []
    px = pz = 0
    for x, z in pts:
        ix, iz = dm(x), dm(z)
        if out and ix == px and iz == pz:
            continue
        out += [ix - px, iz - pz]
        px, pz = ix, iz
    return out


def poly_dm(p):
    return [anel_dm(p.exterior.coords)] + [anel_dm(r.coords) for r in p.interiors]


def suave(y, sigma_pts):
    if sigma_pts <= 0.5 or len(y) < 3:
        return y
    return ndimage.gaussian_filter1d(y, sigma_pts, mode='nearest')


def rampa_max(y, ds, g):
    """Limita a rampa do perfil a g (passadas para a frente e para trás até estabilizar)."""
    y = y.copy()
    for _ in range(200):
        y0 = y.copy()
        for i in range(1, len(y)):
            y[i] = min(max(y[i], y[i - 1] - g * ds), y[i - 1] + g * ds)
        for i in range(len(y) - 2, -1, -1):
            y[i] = min(max(y[i], y[i + 1] - g * ds), y[i + 1] + g * ds)
        if np.max(np.abs(y - y0)) < 1e-4:
            break
    return y


class Grade:
    def __init__(self):
        self.gx = np.arange(NX) * PASSO
        self.gz = np.arange(NZ) * PASSO
        self.X, self.Z = np.meshgrid(self.gx, self.gz)

    def mascara(self, g):
        if g is None or g.is_empty:
            return np.zeros(self.X.shape, bool)
        shapely.prepare(g)
        return shapely.contains_xy(g, self.X, self.Z) | shapely.intersects_xy(g.boundary, self.X, self.Z)

    def dist(self, mask):
        """Distância (m) de cada ponto até a máscara (0 dentro)."""
        if not mask.any():
            return np.full(mask.shape, 1e9)
        return ndimage.distance_transform_edt(~mask) * PASSO

    def amostra(self, H, x, z):
        """Interpolação bilinear numa grade (aceita arrays)."""
        fx = np.clip(np.asarray(x) / PASSO, 0, NX - 1.0001)
        fz = np.clip(np.asarray(z) / PASSO, 0, NZ - 1.0001)
        j = fx.astype(int)
        i = fz.astype(int)
        tx = fx - j
        tz = fz - i
        return (H[i, j] * (1 - tx) * (1 - tz) + H[i, j + 1] * tx * (1 - tz)
                + H[i + 1, j] * (1 - tx) * tz + H[i + 1, j + 1] * tx * tz)


def main():
    c = json.load(open(CID, encoding='utf-8'))
    # a Av. Sete de Setembro passa reta (z = 0 do jogo) pelo trecho do protótipo e um pouco além:
    # a pista da cidade emenda sem degrau na avenida do jogo atual (x = -110 e x = 110)
    for v in c['vias']:
        if v['id'] == 'av_sete':
            pts = [p for p in v['pts'] if not (670.0 <= p[0] <= 930.0)]
            k = next(i for i, p in enumerate(pts) if p[0] > 930.0)
            extra = list(pts[k][2:])
            pts[k:k] = [[685.0, ORIGEM[1]] + extra, [915.0, ORIGEM[1]] + extra]
            v['pts'] = pts
    G = Grade()
    y0 = round(float(base.altura(*ORIGEM)), 2)
    print(f'Y0 = {y0}')

    # ------------------------------------------------------------ regiões e kits
    regioes = c['regioes']
    reg_poly = {r['id']: unary_union([poligono(p) for p in r['contorno']]) for r in regioes}
    reg_idx = {r['id']: i + 1 for i, r in enumerate(regioes)}
    kits = c['kits_rua']

    def regiao_em(x, z):
        p = Point(x, z)
        for rid, g in reg_poly.items():
            if g.contains(p):
                return rid
        best = min(reg_poly.items(), key=lambda kv: kv[1].distance(p))
        return best[0]

    def kit_de(rid):
        return kits.get(KIT_REGIAO.get(rid, rid), kits['vilanova'])

    # ------------------------------------------------------------ 1. relevo e protótipo
    T = base.altura(G.X, G.Z).astype(float)
    zona = unary_union([box(*r) for r in PROTOTIPO])
    m_zona = G.mascara(zona)
    d_zona = G.dist(m_zona)
    w = 1 - np.clip(d_zona / 60.0, 0, 1)
    w = w * w * (3 - 2 * w)
    T1 = T + (y0 - T) * w
    print(f'relevo: {T.min():.1f} a {T.max():.1f} m; protótipo nivelado ({time.time() - T0:.1f} s)')

    # ------------------------------------------------------------ 2. água
    nat = c['natureza']
    mar = unary_union([poligono(p) for p in nat['mar']])
    praia = unary_union([poligono(p) for p in nat['praia']]).difference(mar)
    ilha = unary_union([poligono(p) for p in nat['ilha']])
    lagoa = unary_union([poligono(p) for p in nat['lagoa']]).difference(ilha)
    nivel_lagoa = float(nat['nivel_lagoa'])
    T2 = T1.copy()

    m_mar = G.mascara(mar)
    d_dentro_mar = G.dist(~m_mar)          # distância até a costa, de dentro do mar
    d_ate_mar = G.dist(m_mar)
    T2[m_mar] = MAR - (0.4 + np.minimum(5.0, d_dentro_mar[m_mar] * 0.08))
    m_praia = G.mascara(praia) | ((d_ate_mar > 0) & (d_ate_mar < 30))
    T2[m_praia & ~m_mar] = np.minimum(T2, MAR + 0.15 + 0.06 * d_ate_mar)[m_praia & ~m_mar]

    aguas = [dict(nome='Mar', nivel=MAR, poly=mar)]

    def escava_lago(poly, nivel, nome, fundo=3.0):
        m = G.mascara(poly)
        dentro = G.dist(~m)
        fora = G.dist(m)
        T2[m] = nivel - (0.3 + np.minimum(fundo, dentro[m] * 0.1))
        beira = (~m) & (fora < 25)
        T2[beira] = np.minimum(T2, nivel + 0.25 + 0.12 * fora)[beira]
        aguas.append(dict(nome=nome, nivel=round(nivel, 2), poly=poly))
        return m

    m_lagoa = escava_lago(lagoa, nivel_lagoa, 'Lagoa da Messejana')
    m_ilha = G.mascara(ilha)
    d_ilha = G.dist(~m_ilha)
    T2[m_ilha] = np.maximum(T1[m_ilha], nivel_lagoa + 0.6 + np.minimum(2.5, d_ilha[m_ilha] * 0.06))
    m_lagos = []
    for v in nat['verdes']:
        if v['tipo'] != 'agua':
            continue
        poly = unary_union([poligono(p) for p in v['contorno']])
        borda = np.array(poly.exterior.coords)
        nivel = float(np.min(G.amostra(T1, borda[:, 0], borda[:, 1]))) - 0.3
        m_lagos.append(escava_lago(poly, nivel, v['nome'], fundo=2.0))

    riachos = []
    m_riacho = np.zeros(T.shape, bool)
    for r in nat['riachos']:
        line = LineString([(p[0], p[1]) for p in r['pts']])
        L = line.length
        n = max(2, int(L / 2.5) + 1)
        s = np.linspace(0, L, n)
        pts = shapely.get_coordinates(shapely.line_interpolate_point(line, s))
        y = G.amostra(T1, pts[:, 0], pts[:, 1])
        desce = y[0] > y[-1]
        yy = y if desce else y[::-1]
        yy = np.minimum.accumulate(suave(yy, 4))
        nivel = (yy if desce else yy[::-1]) - 0.35
        largura = float(r['largura'])
        x0, z0, x1, z1 = line.bounds
        R = largura / 2 + 8
        j0, j1 = max(0, int((x0 - R) // PASSO)), min(NX - 1, int((x1 + R) // PASSO) + 1)
        i0, i1 = max(0, int((z0 - R) // PASSO)), min(NZ - 1, int((z1 + R) // PASSO) + 1)
        X = G.X[i0:i1 + 1, j0:j1 + 1]
        Z = G.Z[i0:i1 + 1, j0:j1 + 1]
        P = shapely.points(X, Z)
        d = shapely.distance(line, P)
        sp = shapely.line_locate_point(line, P)
        h = np.interp(sp, s, nivel)
        leito = h - 0.8 + np.maximum(0.0, d - largura / 2) * 0.45
        sub = T2[i0:i1 + 1, j0:j1 + 1]
        perto = d < R
        sub[perto] = np.minimum(sub, leito)[perto]
        m_riacho[i0:i1 + 1, j0:j1 + 1] |= d < largura / 2
        riachos.append(dict(id=r['id'], largura=largura,
                            pts=[[dm(px), dm(pz), int(round(py * 100))] for (px, pz), py in zip(pts[::2], nivel[::2])]))
    print(f'água escavada ({time.time() - T0:.1f} s)')

    # ------------------------------------------------------------ 3. vias: perfil e faixa plana
    vias = []
    for v in c['vias']:
        line = LineString([(p[0], p[1]) for p in v['pts']])
        if line.length < 1:
            continue
        rid = v['regiao'] or regiao_em(*line.interpolate(0.5, normalized=True).coords[0])
        kit = kit_de(rid)
        cw = PISTA[v['tipo']] or 0.0
        wt = float(v['largura'])
        calcada = (v['tipo'] not in SEM_CALCADA) and (kit['calcada'] not in KIT_SEM_CALCADA or v['tipo'] == 'calcadao')
        if not calcada and v['tipo'] not in PEDESTRE:
            # sem calçada: a pista ocupa quase tudo e sobra um acostamento de terra
            cw = min(wt, max(cw, wt - 2.0)) if v['tipo'] in ('estrada_terra', 'estrada_serra') else wt
        vias.append(dict(v=v, line=line, rid=rid, kit=kit, cw=cw, w=wt, calcada=calcada))

    # cada via entra em pedaços de ~25 m: entre duas vias (ou entre as pernas de um zigue-zague da serra)
    # a altura passa de uma para a outra aos poucos, e no eixo de cada uma vale o perfil dela.
    # Primeiro as vias de carro sobre o terreno; depois becos, trilhas e calçadões se acomodam ao
    # resultado (sem mexer onde já há rua).
    def aplica(lista, base_h, travado):
        acum_w = np.zeros(T.shape)
        acum_h = np.zeros(T.shape)
        mist_s = np.zeros(T.shape)
        mist_s2 = np.zeros(T.shape)
        mist_s2h = np.zeros(T.shape)
        for e in lista:
            v, line = e['v'], e['line']
            L = line.length
            n = max(2, int(L / 2.5) + 1)
            s = np.linspace(0, L, n)
            ds = L / (n - 1)
            pts = shapely.get_coordinates(shapely.line_interpolate_point(line, s))
            y = G.amostra(base_h, pts[:, 0], pts[:, 1])
            pedestre = v['tipo'] in PEDESTRE
            y = suave(y, (1.0 if v['tipo'] in ('beco', 'trilha') else 6.0 / ds))
            g = RAMPA.get(v['tipo'])
            if g:
                media = abs(y[-1] - y[0]) / max(L, 1)
                y = suave(rampa_max(y, ds, max(g, media * 1.1)), 2.0)
                y = rampa_max(y, ds, max(g, media * 1.1) + 0.01)
            e['s'], e['y'] = s, y
            peso = 1.0 + e['cw'] / 6.0
            nucleo = e['w'] / 2 + (1.5 if pedestre else FOLGA)
            R = nucleo + (6.0 if pedestre else CONCORDA)
            npc = max(1, int(round(L / 25.0)))
            for k in range(npc):
                a, b = L * k / npc, L * (k + 1) / npc
                pedaco = substring(line, a, b)
                x0, z0, x1, z1 = pedaco.bounds
                j0, j1 = max(0, int((x0 - R) // PASSO)), min(NX - 1, int((x1 + R) // PASSO) + 1)
                i0, i1 = max(0, int((z0 - R) // PASSO)), min(NZ - 1, int((z1 + R) // PASSO) + 1)
                X = G.X[i0:i1 + 1, j0:j1 + 1]
                Z = G.Z[i0:i1 + 1, j0:j1 + 1]
                P = shapely.points(X, Z)
                d = shapely.distance(pedaco, P)
                perto = d < R
                if not perto.any():
                    continue
                sp = np.zeros(d.shape)
                sp[perto] = a + shapely.line_locate_point(pedaco, P[perto])
                h = np.interp(sp, s, y)
                sl = (slice(i0, i1 + 1), slice(j0, j1 + 1))
                nuc = d <= nucleo
                wgt = peso / (d + 0.5) ** 4
                acum_w[sl][nuc] += wgt[nuc]
                acum_h[sl][nuc] += (wgt * h)[nuc]
                bl = perto & ~nuc
                t = np.clip((d - nucleo) / (R - nucleo), 0, 1)
                st = 1 - t * t * (3 - 2 * t)
                mist_s[sl][bl] = np.maximum(mist_s[sl], st)[bl]
                mist_s2[sl][bl] += (st * st)[bl]
                mist_s2h[sl][bl] += (st * st * h)[bl]
        out = base_h.copy()
        nucleo = (acum_w > 0) & ~travado
        out[nucleo] = acum_h[nucleo] / acum_w[nucleo]
        bl = (acum_w <= 0) & (mist_s > 0) & ~travado
        hb = np.where(mist_s2 > 0, mist_s2h / np.maximum(mist_s2, 1e-9), base_h)
        out[bl] = (base_h + (hb - base_h) * mist_s)[bl]
        return out, acum_w > 0

    carro = [e for e in vias if e['v']['tipo'] not in PEDESTRE]
    ape = [e for e in vias if e['v']['tipo'] in PEDESTRE]
    G1, nuc_carro = aplica(carro, T2, np.zeros(T.shape, bool))
    Gf, _ = aplica(ape, G1, nuc_carro)
    Gf[m_zona] = y0
    print(f'{len(carro)} vias de carro e {len(ape)} de pedestre com perfil ({time.time() - T0:.1f} s)')

    # ------------------------------------------------------------ 4. pistas, cruzamentos e calçadas
    dirig = [e for e in vias if e['v']['tipo'] not in PEDESTRE]
    for e in vias:
        e['pista'] = e['line'].buffer(max(e['cw'], 0.5) / 2, cap_style='flat', join_style='round')
    arvore = shapely.STRtree([e['pista'] for e in dirig])
    pedacos = []
    for i, a in enumerate(dirig):
        for j in arvore.query(a['pista']):
            if j <= i:
                continue
            b = dirig[j]
            nucleo_ab = a['pista'].intersection(b['pista'])
            for parte in poligonos(nucleo_ab):
                if parte.area < 4.0:
                    continue
                perto = parte.buffer(1.5)
                pedacos.append(unary_union([a['pista'].intersection(perto), b['pista'].intersection(perto)]))
    ilhas = []
    for cz in c['cruzamentos']:
        if cz['tipo'] == 'rotatoria':
            x, z = cz['pos']
            r = float(cz.get('raio', 11))
            pedacos.append(Point(x, z).buffer(r + 1.0, 32))
            ilhas.append([dm(x), dm(z), dm(max(2.5, r - 7.0))])
    cruz = unary_union(pedacos).buffer(3.0, join_style='round').buffer(-3.0, join_style='round')
    cruz = cruz.difference(zona)
    print(f'{len(poligonos(cruz))} cruzamentos, {len(ilhas)} rotatórias ({time.time() - T0:.1f} s)')

    agua_total = unary_union([a['poly'] for a in aguas])
    faixas = [e['line'].buffer(e['w'] / 2, cap_style='flat', join_style='round') for e in vias
              if e['calcada'] and e['v']['tipo'] not in PEDESTRE]
    calcadoes = [e['line'].buffer(e['w'] / 2, cap_style='round', join_style='round') for e in vias
                 if e['v']['tipo'] == 'calcadao']
    pistas = unary_union([e['pista'] for e in dirig])
    calc = unary_union(faixas + calcadoes).difference(pistas).difference(cruz).difference(zona).difference(agua_total)
    calc = calc.simplify(0.05)
    print(f'calçadas: {calc.area / 1e4:.1f} ha ({time.time() - T0:.1f} s)')

    # ------------------------------------------------------------ 5. tipo de chão e máscara de calçado
    tipo = np.full(T.shape, TIPO_CHAO['mato'], np.uint8)
    regcode = np.zeros(T.shape, np.uint8)
    for r in regioes:
        m = G.mascara(reg_poly[r['id']])
        tipo[m] = TIPO_CHAO[CHAO_REGIAO.get(r['id'], 'mato')]
        regcode[m] = reg_idx[r['id']]
    for v in nat['verdes']:
        if v['tipo'] == 'praca':
            tipo[G.mascara(unary_union([poligono(p) for p in v['contorno']]))] = TIPO_CHAO['grama']
    # encosta muito íngreme na mata vira pedra
    gzd, gxd = np.gradient(Gf, PASSO)
    ingreme = np.hypot(gxd, gzd) > 0.55
    tipo[ingreme & (tipo == TIPO_CHAO['mato'])] = TIPO_CHAO['pedra']
    tipo[m_praia & ~m_mar] = TIPO_CHAO['praia']
    tipo[m_ilha] = TIPO_CHAO['grama']
    agua_m = m_mar | m_lagoa | m_riacho
    for m in m_lagos:
        agua_m |= m
    tipo[agua_m] = TIPO_CHAO['agua']
    tipo[m_zona] = TIPO_CHAO['areia']
    calcado = unary_union([pistas, cruz, calc] + [e['pista'] for e in vias if e['v']['tipo'] in PEDESTRE])
    m_calcado = G.mascara(calcado.difference(zona))
    byte = (tipo & 7) | (m_calcado.astype(np.uint8) << 3) | (regcode << 4)

    # ------------------------------------------------------------ 6. por bloco
    blocos = {}
    for bx in range(NBX):
        for bz in range(NBZ):
            caixa = box(bx * BLOCO, bz * BLOCO, (bx + 1) * BLOCO, (bz + 1) * BLOCO)
            item = {}
            cs = []
            for p in poligonos(calc.intersection(caixa)):
                if p.area < 0.5:
                    continue
                rp = p.representative_point()
                rid = regiao_em(rp.x, rp.y)
                kit = kit_de(rid)
                mat = MATERIAL_CALCADA.get(kit['calcada'], 'concreto')
                alt = 0.3 if kit['calcada'] == 'alta' else 0.15
                cs.append(dict(m=mat, h=alt, a=poly_dm(p)))
            if cs:
                item['calcadas'] = cs
            cr = []
            for p in poligonos(cruz.intersection(caixa)):
                if p.area < 0.5:
                    continue
                cr.append(poly_dm(p))
            if cr:
                item['cruzamentos'] = cr
            if item:
                blocos[f'{bx},{bz}'] = item

    # piso de cada cruzamento: o da via mais larga que passa nele
    def piso_cruz(p):
        rp = p.representative_point()
        melhor = None
        for e in dirig:
            if e['pista'].distance(rp) < 0.5 and (melhor is None or e['cw'] > melhor['cw']):
                melhor = e
        return melhor['v']['piso'] if melhor else 'asfalto'

    for k, item in blocos.items():
        if 'cruzamentos' in item:
            bx, bz = map(int, k.split(','))
            caixa = box(bx * BLOCO, bz * BLOCO, (bx + 1) * BLOCO, (bz + 1) * BLOCO)
            ps = [p for p in poligonos(cruz.intersection(caixa)) if p.area >= 0.5]
            item['cruzamentos'] = [dict(p=piso_cruz(p), a=poly_dm(p)) for p in ps]

    # ------------------------------------------------------------ 7. gravar
    os.makedirs(SAIDA, exist_ok=True)
    alt_cm = np.round(Gf * 100).astype(np.int32)
    assert alt_cm.min() > -32000 and alt_cm.max() < 32000
    delta = alt_cm.copy()
    delta[:, 1:] = alt_cm[:, 1:] - alt_cm[:, :-1]
    bin_bytes = delta.astype('<i2').tobytes() + byte.astype(np.uint8).tobytes()
    chao_gz = gzip.compress(bin_bytes, 9, mtime=0)

    out = dict(
        versao=1, nome='Bairro Real', unidade='m',
        nota='Coordenadas da cidade; contornos em decímetros, cada ponto como diferença do anterior',
        origem=list(ORIGEM), y0=y0, tamanho=[base.W, base.H], bloco=BLOCO, nbx=NBX, nbz=NBZ,
        chao=dict(passo=PASSO, nx=NX, nz=NZ,
                  tipos=list(TIPO_CHAO.keys())),
        prototipo=[list(r) for r in PROTOTIPO],
        regioes=[dict(id=r['id'], nome=r['nome'], classe=r['classe'], cor=r['cor'],
                      a=[poly_dm(p) for p in poligonos(reg_poly[r['id']].simplify(3.0))]) for r in regioes],
        vias=[dict(id=e['v']['id'], nome=e['v']['nome'], tipo=e['v']['tipo'], piso=e['v']['piso'],
                   regiao=e['rid'], pista=e['cw'], largura=e['w'], calcada=e['calcada'],
                   velocidade=e['v']['velocidade'],
                   pts=anel_dm_aberto(e['line'].simplify(0.05).coords)) for e in vias],
        ilhas=ilhas,
        aguas=[dict(nome=a['nome'], nivel=a['nivel'], a=[poly_dm(p) for p in poligonos(a['poly'].simplify(0.5))])
               for a in aguas],
        riachos=riachos,
        verdes=[dict(nome=v['nome'], tipo=v['tipo'],
                     a=[poly_dm(p) for p in poligonos(unary_union([poligono(q) for q in v['contorno']]))])
                for v in nat['verdes']],
        blocos=blocos,
    )
    txt = json.dumps(out, ensure_ascii=False, separators=(',', ':'))
    mapa_gz = gzip.compress(txt.encode('utf-8'), 9, mtime=0)
    pacote = dict(formato='gzip+base64', versao=1, chao=base64.b64encode(chao_gz).decode('ascii'),
                  mapa=base64.b64encode(mapa_gz).decode('ascii'))
    with open(os.path.join(SAIDA, 'cidade.json'), 'w', encoding='ascii') as f:
        json.dump(pacote, f, separators=(',', ':'))

    n_calc = sum(len(b.get('calcadas', [])) for b in blocos.values())
    n_cruz = sum(len(b.get('cruzamentos', [])) for b in blocos.values())
    tam = os.path.getsize(os.path.join(SAIDA, 'cidade.json'))
    print(f'chão: {Gf.min():.1f} a {Gf.max():.1f} m; {m_calcado.mean() * 100:.1f}% calçado')
    print(f'{n_calc} pedaços de calçada e {n_cruz} de cruzamento em {len(blocos)} blocos')
    print(f'public/mapa/cidade.json: {tam / 1024:.0f} KB (chão {len(chao_gz) / 1024:.0f} KB e mapa '
          f'{len(mapa_gz) / 1024:.0f} KB compactados; {len(txt) / 1024:.0f} KB de mapa sem compactar) '
          f'em {time.time() - T0:.1f} s')


def anel_dm_aberto(coords):
    """Linha em decímetros (sem fechar), com diferenças como em anel_dm."""
    out = []
    px = pz = 0
    for x, z in coords:
        ix, iz = dm(x), dm(z)
        if out and ix == px and iz == pz:
            continue
        out += [ix - px, iz - pz]
        px, pz = ix, iz
    return out


if __name__ == '__main__':
    main()
