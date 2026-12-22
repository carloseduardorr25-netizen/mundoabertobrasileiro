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
from scipy import ndimage, sparse
from scipy.sparse.linalg import spsolve
from shapely.geometry import LineString, MultiPoint, MultiPolygon, Point, Polygon, box
from shapely.ops import substring, unary_union

import base
import casas
import lagoa as lagoa_ilha
import nucleo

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
PRAIA_AVANCO = 40.0  # a faixa de areia avança sobre o mar (m): mais espaço na praia
FOLGA = 5.0          # faixa plana além da largura total da via (m): uma casa da grade inteira
CONCORDA = 12.0      # largura da concordância entre a faixa plana e o terreno (m)
VIZINHA = 9.0        # até onde uma rua acompanha a altura da rua do lado (m, de borda a borda)
TORTA = 0.03         # quanto uma rua pode inclinar de lado por causa da vizinha (fração)

# pista (m) de cada tipo; o resto da largura total é calçada (ou acostamento de terra)
PISTA = {
    'anel': 19.0, 'beiramar': 22.0, 'av_comercial': 20.0, 'av_bairro': 12.0, 'via_industrial': 11.0,
    'av_lagoa': 9.5, 'rua_centro': 10.0, 'rua_arborizada': 8.0, 'rua_calcamento': 8.0, 'rua_residencial': 7.0,
    'rua_conjunto': 6.0, 'estrada_terra': 6.0, 'rua_popular': 5.5, 'estrada_serra': 6.0, 'ladeira': 5.3,
    'calcadao': 0.0, 'beco': 2.5, 'trilha': 1.8, 'caminho': 3.4,
}
PEDESTRE = {'calcadao', 'beco', 'trilha', 'caminho'}
SEM_CALCADA = {'estrada_terra', 'estrada_serra', 'ladeira', 'beco', 'trilha', 'caminho'}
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
RURAL = {'rural', 'mata', 'serra', 'lagoa'}      # aqui o relevo fica natural

# trecho do jogo atual, em X, Z da cidade: só o que o protótipo constrói (a cidade não põe nada ali)
PROTOTIPO = [(round(a + ORIGEM[0], 2), round(b + ORIGEM[1], 2), round(c + ORIGEM[0], 2), round(d + ORIGEM[1], 2))
             for a, b, c, d in nucleo.ZONA_JOGO]
# e a área nivelada na altura da avenida em volta dele (campinho, travessa, quintais)
PLANO_JOGO = [(690.0, 844.4, 910.0, 862.4), (748.0, 831.4, 844.0, 844.4), (705.0, 862.4, 872.0, 946.4)]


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


def faixa_das_vizinhas(e, pts, feitas):
    """Entre que alturas o perfil da rua `e` pode passar, ponto a ponto, por causa das ruas já prontas perto dela.

    Em cima da pista da outra (cruzamento) é a altura dela ali. Correndo do lado, ou chegando em ângulo
    fechado, acompanha a outra: senão o chão entre as duas entortava a pista de um lado para o outro.
    Quanto mais longe e mais atravessada a rua, mais livre ela fica."""
    n = len(pts)
    lo, hi = np.full(n, -1e9), np.full(n, 1e9)
    P = shapely.points(pts)
    t = np.gradient(pts, axis=0)
    t /= np.maximum(np.hypot(t[:, 0], t[:, 1]), 1e-9)[:, None]
    x0, z0, x1, z1 = e['line'].bounds
    alcance = VIZINHA + e['cw'] / 2
    perto = []
    for a in feitas:
        r = alcance + a['cw'] / 2
        b = a['line'].bounds
        if b[0] > x1 + r or b[2] < x0 - r or b[1] > z1 + r or b[3] < z0 - r:
            continue
        d = shapely.distance(a['line'], P)
        m = d < r
        if not m.any():
            continue
        L = a['line'].length
        sa = shapely.line_locate_point(a['line'], P)
        ha = np.interp(sa, a['s'], a['y'])
        ta = shapely.get_coordinates(shapely.line_interpolate_point(a['line'], np.minimum(sa + 0.5, L))) \
            - shapely.get_coordinates(shapely.line_interpolate_point(a['line'], np.maximum(sa - 0.5, 0.0)))
        ta /= np.maximum(np.hypot(ta[:, 0], ta[:, 1]), 1e-9)[:, None]
        cos = np.abs((t * ta).sum(1))
        sen = np.sqrt(np.maximum(0.0, 1 - cos * cos))
        # depois da ponta da outra rua só vale o encontro das duas
        fora = (sa < 0.05) | (sa > L - 0.05)
        r0 = np.where(fora, (a['cw'] / 2 + 2.5) * sen + 0.3, a['cw'] / 2 + 2.5 * sen + (e['cw'] / 2 + 1.0) * cos)
        solta = np.clip((d - r0) / VIZINHA, 0, 1)
        folga = np.where(d <= r0, 0.0, TORTA * (d - r0) / np.maximum(cos, 0.05)
                         / np.maximum(1 - solta * solta * (3 - 2 * solta), 1e-6))
        folga = np.where(fora & (d > r0), 1e9, folga)
        perto.append((np.where(m, d - r0, 1e9), ha, np.where(m, folga, 1e9)))
    # da mais perto para a mais longe: a mais perto manda
    for i in range(n):
        for _, h, f in sorted((q[0][i], q[1][i], q[2][i]) for q in perto if q[2][i] < 1e8):
            a, b = max(lo[i], h - f), min(hi[i], h + f)
            if a > b:
                a = b = min(max(h, lo[i]), hi[i])
            lo[i], hi[i] = a, b
    return lo, hi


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


# ------------------------------------------------------------------ cruzamentos, rotatórias e pontes

# raio do canto arredondado (meio-fio) de um cruzamento, pelo tipo da via mais estreita (m)
FILETE = {
    'anel': 9.0, 'beiramar': 9.0, 'av_comercial': 9.0,
    'av_bairro': 7.0, 'via_industrial': 7.0, 'av_lagoa': 7.0, 'rua_centro': 7.0,
    'rua_arborizada': 5.0, 'rua_calcamento': 5.0, 'rua_residencial': 5.0,
    'rua_conjunto': 4.0, 'rua_popular': 4.0, 'estrada_terra': 4.0,
    'ladeira': 3.0, 'estrada_serra': 3.0,
}
PONTE_VAO = 4.0        # o vão da ponte passa da beira do riacho (m, de cada lado)
PONTE_LIVRE = {True: 1.6, False: 1.3}   # pista da ponte acima da água: carro, pedestre (m)
PONTE_RAMPA = 0.06     # rampa máxima para subir até a ponte
RIACHO_FUNDO = 1.0     # água do riacho abaixo da beira (m); perto da lagoa ele fica raso (0,35 m)


def raio_rotatoria(hmax):
    """Raios da rotatória pela meia pista do braço mais largo: borda de fora, ilha e anel."""
    ro = 8.0 + 1.5 * hmax
    w = 7.0 + 0.3 * hmax
    return ro, ro - w


def encaixa_pontas(dirig, rots):
    """Rua que termina dentro (ou perto) da pista de outra passa a terminar no eixo dela, e a que
    chega numa rotatória vai até o centro: o cruzamento fica inteiro (antes a placa do cruzamento
    cobria só a metade de cá da pista e o chão aparecia na outra metade)."""
    arv = shapely.STRtree([e['line'] for e in dirig])
    centros = [Point(*cz['pos']) for cz in rots]
    n = 0
    for i, e in enumerate(dirig):
        coords = list(e['line'].coords)
        novo = list(coords)
        for fim in (0, -1):
            p = Point(coords[fim])
            viz = coords[1] if fim == 0 else coords[-2]
            tx, tz = coords[fim][0] - viz[0], coords[fim][1] - viz[1]
            tl = math.hypot(tx, tz) or 1.0
            tx, tz = tx / tl, tz / tl
            alvo = None
            for q in centros:
                d = p.distance(q)
                if 0.3 < d < 22.0 and ((q.x - p.x) * tx + (q.y - p.y) * tz) / d > 0.5:
                    alvo = (q.x, q.y)
            if alvo is None:
                melhor = None
                for j in arv.query(p.buffer(16.0)):
                    if j == i:
                        continue
                    o = dirig[j]
                    d = o['line'].distance(p)
                    if d < 0.05 or d > max(o['cw'] / 2 + 3.0, o['w'] / 2 + 5.0):
                        continue
                    s = o['line'].project(p)
                    if s < 1.0 or s > o['line'].length - 1.0:
                        continue
                    q = o['line'].interpolate(s)
                    if ((q.x - p.x) * tx + (q.y - p.y) * tz) / d < 0.3:
                        continue
                    if melhor is None or d < melhor[0]:
                        melhor = (d, (q.x, q.y))
                alvo = melhor[1] if melhor else None
            if alvo is not None:
                if fim == 0:
                    novo.insert(0, alvo)
                else:
                    novo.append(alvo)
                n += 1
        if len(novo) != len(coords):
            e['line'] = LineString(novo)
    return n


def acha_pontes(vias, rios):
    """Onde uma via (de carro ou calçadão) cruza um riacho: posição ao longo da via, ângulo e nível
    da água. A via passa por cima numa ponte, de margem a margem (ou, colada numa esquina, por cima
    de uma galeria)."""
    pontes = []
    for e in vias:
        if e['v']['tipo'] in ('beco', 'trilha', 'caminho'):
            continue
        L = e['line']
        for r in rios:
            inter = L.intersection(r['line'])
            for g in getattr(inter, 'geoms', [inter]):
                if g.is_empty or g.geom_type != 'Point':
                    continue
                s = L.project(g)
                sr = r['line'].project(g)
                a, b = L.interpolate(max(0.0, s - 4.0)), L.interpolate(min(L.length, s + 4.0))
                c0 = r['line'].interpolate(max(0.0, sr - 4.0))
                c1 = r['line'].interpolate(min(r['line'].length, sr + 4.0))
                ux, uz = b.x - a.x, b.y - a.y
                rx, rz = c1.x - c0.x, c1.y - c0.y
                sen = abs(ux * rz - uz * rx) / ((math.hypot(ux, uz) * math.hypot(rx, rz)) or 1.0)
                if sen < 0.35:
                    continue
                w = r['largura']
                vao = (w / 2 + PONTE_VAO) / sen
                p = dict(e=e, s=s, sen=sen, nivel=float(np.interp(sr, r['s'], r['nivel'])), vao=vao,
                         meia=(w / 2) / sen, leito=(w / 2 + 8.0) / sen + 3.0, x=g.x, z=g.y, rio=r, sr=sr,
                         galeria=False)
                e.setdefault('pontes', []).append(p)
                pontes.append(p)
    return pontes


def nos_cruzamento(dirig):
    """Pontos onde os eixos das vias de carro se cruzam ou se encostam (juntando os que estão a menos
    de 3 m um do outro)."""
    linhas = [e['line'] for e in dirig]
    arv = shapely.STRtree(linhas)
    pts = []
    for i, a in enumerate(linhas):
        for j in arv.query(a):
            if j <= i:
                continue
            inter = a.intersection(linhas[j])
            if inter.is_empty:
                continue
            for g in getattr(inter, 'geoms', [inter]):
                if g.geom_type == 'Point':
                    pts.append((g.x, g.y))
                elif g.geom_type == 'LineString':
                    pts += [g.coords[0], g.coords[-1]]
    grupos = []
    for p in pts:
        for gr in grupos:
            if math.dist(gr['c'], p) < 3.0:
                gr['ps'].append(p)
                k = len(gr['ps'])
                gr['c'] = (sum(q[0] for q in gr['ps']) / k, sum(q[1] for q in gr['ps']) / k)
                break
        else:
            grupos.append(dict(c=p, ps=[p]))
    return [g['c'] for g in grupos]


def bracos_no(c, dirig, arv, raio=2.5):
    """Braços de um nó: cada via que passa (ou termina) a menos de `raio` m, para cada lado."""
    P = Point(c)
    out = []
    for j in arv.query(P.buffer(raio + 0.5)):
        e = dirig[j]
        L = e['line']
        if L.distance(P) > raio:
            continue
        s = L.project(P)
        o = L.interpolate(s)
        for sinal in (-1, 1):
            disp = s if sinal < 0 else L.length - s
            if disp < 0.5:
                continue
            q = L.interpolate(s + sinal * min(6.0, disp))
            out.append(dict(e=e, s=s, sinal=sinal, disp=disp, h=e['cw'] / 2,
                            ang=math.atan2(q.y - o.y, q.x - o.x)))
    return out


def pedaco_braco(b, D):
    """A pista de um braço, do nó até D m adiante (ou até a ponta da via)."""
    L = b['e']['line']
    s0, s1 = (b['s'], min(L.length, b['s'] + D)) if b['sinal'] > 0 else (max(0.0, b['s'] - D), b['s'])
    return substring(L, s0, s1).buffer(max(b['h'], 0.25), cap_style='flat', join_style='round', quad_segs=8)


def corte_braco(b, D, cortes):
    """Onde a placa do cruzamento cobre o braço, a via não ganha faixa de asfalto própria (a faixa
    entra 0,4 m por baixo da placa, para não abrir fresta)."""
    L = b['e']['line']
    if D >= b['disp'] - 0.05:
        a, z = (b['s'], L.length) if b['sinal'] > 0 else (0.0, b['s'])
    else:
        k = max(0.0, D - 0.4)
        a, z = (b['s'], b['s'] + k) if b['sinal'] > 0 else (b['s'] - k, b['s'])
    if z - a > 0.05:
        cortes.setdefault(id(b['e']), []).append((a, z))


def fecha(g, r):
    """Fechamento (cresce r e encolhe r): arredonda com raio r os cantos de dentro."""
    return g.buffer(r, join_style='round', quad_segs=10).buffer(-r, join_style='round', quad_segs=10).union(g)


def monta_cruzamento(c, dirig, arv, cortes):
    """Placa de um cruzamento comum: as pistas dos braços até depois das curvas do meio-fio, com os
    cantos arredondados. Devolve (placa, piso, alcance) ou None se não for cruzamento; `alcance` diz até onde a placa vai
    em cada braço: (via, s do nó, sentido, comprimento)."""
    todos = bracos_no(c, dirig, arv)
    if len({id(b['e']) for b in todos}) < 2:
        return None

    def hmax_outros(b):
        return max((o['h'] for o in todos if o['e'] is not b['e']), default=0.0)

    # via que acaba dentro do cruzamento não faz braço: é só um toco de pista
    reais = [b for b in todos if b['disp'] >= hmax_outros(b) + 2.0]
    tocos = [b for b in todos if b['disp'] < hmax_outros(b) + 2.0]
    if len(reais) < 2 or len({id(b['e']) for b in reais}) < 2:
        return None
    reais.sort(key=lambda b: b['ang'])
    n = len(reais)
    R = min(FILETE.get(b['e']['v']['tipo'], 4.0) for b in reais)
    cunhas = []
    for k in range(n):
        a, b = reais[k], reais[(k + 1) % n]
        alfa = (b['ang'] - a['ang']) % (2 * math.pi)
        if alfa < 0.08 or alfa > math.radians(170):
            continue
        sa_, ca_ = math.sin(alfa), math.cos(alfa)
        tpa = (b['h'] + a['h'] * ca_) / sa_
        tpb = (a['h'] + b['h'] * ca_) / sa_
        cot = 1.0 / math.tan(alfa / 2)
        # cruzamento muito fechado: o canto arredondado não pode ir longe demais
        R = min(R, max(1.5, (30.0 - max(tpa, tpb, 0.0)) / cot))
        cunhas.append((k, (k + 1) % n, tpa, tpb, cot))
    ext = [max(4.0, max((o['h'] for o in reais if o['e'] is not b['e']), default=0.0) + 1.5) for b in reais]
    for ka, kb, tpa, tpb, cot in cunhas:
        ext[ka] = max(ext[ka], tpa + R * cot + 1.5)
        ext[kb] = max(ext[kb], tpb + R * cot + 1.5)
    pecas = [Point(c).buffer(min(b['h'] for b in reais), quad_segs=8)]
    if n == 2:
        # emenda de duas vias: completa a quina de fora da curva e afina a pista mais larga aos poucos
        h0, h1 = reais[0]['h'], reais[1]['h']
        tampas = []
        for k, b in enumerate(reais):
            estreita = b['h'] < max(h0, h1) - 0.2
            t = min(b['disp'], 3.0 * abs(h0 - h1) + 2.0 if estreita else 0.5)
            ext[k] = max(ext[k], t + 1.5)
            L = b['e']['line']
            q = L.interpolate(b['s'] + b['sinal'] * t)
            q2 = L.interpolate(b['s'] + b['sinal'] * min(b['disp'], t + 1.0))
            ux, uz = q2.x - q.x, q2.y - q.y
            ul = math.hypot(ux, uz) or 1.0
            nx, nz = -uz / ul, ux / ul
            tampas += [(q.x + nx * b['h'], q.y + nz * b['h']), (q.x - nx * b['h'], q.y - nz * b['h'])]
        pecas.append(MultiPoint(tampas).convex_hull)
    alcance = []
    for b, D in list(zip(reais, ext)) + [(b, b['disp']) for b in tocos]:
        D = min(D, 40.0, b['disp'])
        pecas.append(pedaco_braco(b, D))
        corte_braco(b, D, cortes)
        alcance.append((b['e'], b['s'], b['sinal'], D))
    local = unary_union(pecas)
    placa = fecha(local, R) if cunhas else local
    piso = max(reais, key=lambda b: b['h'])['e']['v']['piso']
    return placa, piso, alcance


def monta_rotatoria(cz, dirig, arv, cortes):
    """Rotatória: anel de asfalto em volta de uma ilha redonda, entradas com o meio-fio arredondado e
    ilhas em gota separando a entrada da saída nas avenidas."""
    c = (float(cz['pos'][0]), float(cz['pos'][1]))
    P = Point(c)
    bracos = [b for b in bracos_no(c, dirig, arv, raio=3.0) if b['disp'] > 8.0]
    if not bracos:
        return None
    hmax = max(b['h'] for b in bracos)
    ro, ri = raio_rotatoria(hmax)
    rf = 6.0 + 0.2 * hmax
    pecas = [P.buffer(ro, quad_segs=24)]
    ilhas = [(P.buffer(ri, quad_segs=16), 30)]
    sw = 0.0
    saida = []
    alcance = []
    for b in bracos:
        e = b['e']
        cw = 2 * b['h']
        gota = cw >= 9.0
        ws = min(4.5, max(2.4, 0.28 * cw)) if gota else 0.0
        ls = min(20.0, max(10.0, cw + 2.0)) if gota else 0.0
        D = min(b['disp'], ro + ls + 8.0)
        pecas.append(pedaco_braco(b, D))
        corte_braco(b, D, cortes)
        alcance.append((e, b['s'], b['sinal'], D))
        if e['calcada']:
            sw = max(sw, (e['w'] - e['cw']) / 2)
        L = e['line']
        q = L.interpolate(b['s'] + b['sinal'] * min(ro, b['disp']))
        ang = math.atan2(q.y - P.y, q.x - P.x)
        if gota and b['disp'] > ro + ls + 2.0:
            r0 = ro + 0.8
            c0 = L.interpolate(b['s'] + b['sinal'] * (r0 + ws / 2))
            c1 = L.interpolate(b['s'] + b['sinal'] * (r0 + ls))
            ilhas.append((unary_union([c0.buffer(ws / 2, quad_segs=8), c1.buffer(0.45, quad_segs=4)]).convex_hull, 20))
        else:
            ws = 0.0
        saida.append([int(round(ang * 1000)), dm(b['h']), dm(ws)])
    placa = fecha(unary_union(pecas), rf).difference(P.buffer(ri - 0.3, quad_segs=16))
    piso = max(bracos, key=lambda b: b['h'])['e']['v']['piso']
    return dict(c=c, ro=ro, ri=ri, sw=sw, placa=placa, piso=piso, ilhas=ilhas, bracos=saida, alcance=alcance)


def escava_riacho(G, H, rio, protege=None):
    """Escava em H o leito do riacho (fundo 0,8 m abaixo da água, margens com rampa de 45%), menos
    onde `protege` manda. Devolve a máscara da água."""
    line, largura = rio['line'], rio['largura']
    R = largura / 2 + 16
    sl, P = G.janela(line.bounds, R)
    d = shapely.distance(line, P)
    h = np.interp(shapely.line_locate_point(line, P), rio['s'], rio['nivel'])
    leito = h - 0.8 + np.maximum(0.0, d - largura / 2) * 0.45
    perto = d < R
    if protege is not None:
        perto &= ~protege[sl]
    sub = H[sl]
    sub[perto] = np.minimum(sub, leito)[perto]
    agua = np.zeros(H.shape, bool)
    agua[sl] = d < largura / 2
    return agua


def linha_saida(line):
    """Eixo como vai no arquivo (simplificado e na grade de 0,1 m), em metros."""
    pts = []
    for x, z in line.simplify(0.05).coords:
        q = (dm(x), dm(z))
        if not pts or pts[-1] != q:
            pts.append(q)
    return pts


def junta_intervalos(iv):
    out = []
    for a, z in sorted(iv):
        if out and a <= out[-1][1] + 0.05:
            out[-1][1] = max(out[-1][1], z)
        else:
            out.append([a, z])
    return out


def emenda_beiradas(vias, ordem_via, pontes, cruz, calc, zona, cortes):
    """Rua que chega de lado numa mais larga, ou beco que entra nela: onde as duas pistas ficariam uma
    em cima da outra (fora das placas de cruzamento) a mais estreita perde a faixa própria e ganha uma
    emenda, que é a faixa dela recortada na beira da outra. Sem isso as duas ficam na mesma altura e
    aparecem picotadas. Devolve [(piso, polígono)] e acrescenta os trechos em `cortes`."""
    com_pista = [e for e in vias if e['cw'] >= 0.6]
    com_pista.sort(key=lambda e: (ordem_via.get(id(e), 1e9), -e['cw'], e['v']['id']))
    na_ponte = {}
    for pt in pontes:
        na_ponte.setdefault(id(pt['e']), []).append((pt['s0'] - 0.5, pt['s1'] + 0.5))

    def faixa(e, a, z):
        return substring(e['line'], a, z).buffer(e['cw'] / 2, cap_style='flat', join_style='round')

    livres = []
    for e in com_pista:
        t, partes = 0.0, []
        for a, z in junta_intervalos(cortes.get(id(e), [])):
            if a > t + 0.05:
                partes.append((t, a))
            t = max(t, z)
        if t < e['line'].length - 0.05:
            partes.append((t, e['line'].length))
        livres.append(partes)
    inteiras = [e['pista'] for e in com_pista]
    arv = shapely.STRtree(inteiras)
    placas, calcadas = poligonos(cruz), [p for p in poligonos(calc.buffer(-0.3))]
    arv_placas, arv_calc = shapely.STRtree(placas), shapely.STRtree(calcadas)
    emendas = []
    for k, e in enumerate(com_pista):
        maiores = [int(i) for i in arv.query(e['pista'], predicate='intersects') if i < k]
        placa = unary_union([placas[i] for i in arv_placas.query(e['pista'], predicate='intersects')])
        if not maiores and placa.is_empty:
            continue
        outras = unary_union([inteiras[i] for i in maiores])
        # a rua de carro já combina com as placas de cruzamento (`cortes`); o beco não
        cobre = outras if id(e) in ordem_via else unary_union([outras, placa])
        if cobre.is_empty:
            continue
        L = e['line'].length
        for a, z in livres[k]:
            # o que passa por cima da outra pista, ou de uma placa de cruzamento (sem contar os 0,4 m que
            # a faixa entra de propósito por baixo da placa dela)
            ia, iz = a + (0.5 if a > 0.05 else 0.0), z - (0.5 if z < L - 0.05 else 0.0)
            if iz - ia < 0.1:
                continue
            por_cima = faixa(e, ia, iz).intersection(cobre).difference(zona)
            por_cima = unary_union([g for g in poligonos(por_cima) if g.area >= 0.3])
            if por_cima.is_empty:
                continue
            # em que posições ao longo da rua isso acontece: atravessa a faixa a cada 25 cm (procurar o ponto
            # mais perto do eixo erraria numa volta fechada, em que o começo e o fim são o mesmo lugar)
            ss = np.append(np.arange(ia, iz, 0.25), iz)
            c0 = shapely.get_coordinates(shapely.line_interpolate_point(e['line'], np.maximum(ss - 0.5, 0.0)))
            c1 = shapely.get_coordinates(shapely.line_interpolate_point(e['line'], np.minimum(ss + 0.5, L)))
            c = shapely.get_coordinates(shapely.line_interpolate_point(e['line'], ss))
            t = c1 - c0
            t /= np.maximum(np.hypot(t[:, 0], t[:, 1]), 1e-9)[:, None]
            nrm = np.stack([-t[:, 1], t[:, 0]], 1) * e['cw'] / 2
            toca = shapely.length(shapely.intersection(shapely.linestrings(np.stack([c - nrm, c + nrm], 1)), por_cima)) > 0.02
            trechos = [(max(a, v - 0.9), min(z, v + 0.9)) for v in ss[toca]]
            for sa, sz in junta_intervalos(trechos):
                if any(sz > pa and sa < pz for pa, pz in na_ponte.get(id(e), [])):
                    continue
                # a faixa entra 0,4 m por baixo da emenda, para não abrir fresta
                ca = sa if sa <= a + 0.05 else sa + 0.4
                cz = sz if sz >= z - 0.05 else sz - 0.4
                if cz - ca < 0.1:
                    continue
                cortes.setdefault(id(e), []).append((ca, cz))
                resto = faixa(e, sa, sz).difference(outras.buffer(-0.1)).difference(placa).difference(zona)
                resto = resto.difference(unary_union([calcadas[i] for i in arv_calc.query(resto, predicate='intersects')]))
                piso = 'cimento' if e['v']['piso'] == 'escada' else e['v']['piso']
                emendas += [(piso, p) for p in poligonos(resto) if p.area >= 0.15]

    # conferência: nenhuma faixa por cima de outra (fora do começo do jogo, que tem o chão feito à mão)
    sobras, faixas = [], []
    for e in com_pista:
        t, partes = 0.0, []
        for a, z in junta_intervalos(cortes.get(id(e), [])) + [[e['line'].length, e['line'].length]]:
            if a > t + 0.05:
                partes.append(faixa(e, t, a))
            t = max(t, z)
        faixas.append(unary_union(partes).difference(zona))
    arv = shapely.STRtree(faixas)
    for i, f in enumerate(faixas):
        for k in arv.query(f, predicate='intersects'):
            if k > i:
                g = f.intersection(faixas[k])
                if g.area > 0.5:
                    q = g.representative_point()
                    sobras.append(f"{com_pista[i]['v']['nome']} e {com_pista[k]['v']['nome']} em x {q.x - 800:.0f}, z {q.y - 853.4:.0f} (jogo)")
    print('  pistas uma em cima da outra:', '; '.join(sobras[:12]) or 'nenhuma')
    return emendas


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

    def janela(self, bounds, R):
        """Pedaço da grade em volta de uma caixa (com margem R): fatias e os pontos."""
        x0, z0, x1, z1 = bounds
        j0, j1 = max(0, int((x0 - R) // PASSO)), min(NX - 1, int((x1 + R) // PASSO) + 1)
        i0, i1 = max(0, int((z0 - R) // PASSO)), min(NZ - 1, int((z1 + R) // PASSO) + 1)
        sl = (slice(i0, i1 + 1), slice(j0, j1 + 1))
        return sl, shapely.points(self.X[sl], self.Z[sl])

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


def membrana(H, livre):
    """Refaz as alturas dos pontos livres como uma membrana esticada nos vizinhos fixos (cada ponto é a
    média dos 4 vizinhos): resolve o sistema de uma vez."""
    idx = np.full(H.shape, -1)
    ii, jj = np.nonzero(livre)
    n = len(ii)
    if not n:
        return H
    idx[ii, jj] = np.arange(n)
    linhas, colunas, vals = [np.arange(n)], [np.arange(n)], [np.full(n, 4.0)]
    b = np.zeros(n)
    for di, dj in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        k = idx[ii + di, jj + dj]
        dentro = k >= 0
        linhas.append(np.nonzero(dentro)[0])
        colunas.append(k[dentro])
        vals.append(np.full(int(dentro.sum()), -1.0))
        b[~dentro] += H[ii + di, jj + dj][~dentro]
    A = sparse.csr_matrix((np.concatenate(vals), (np.concatenate(linhas), np.concatenate(colunas))), shape=(n, n))
    out = H.copy()
    out[ii, jj] = spsolve(A, b)
    return out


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
    m_plano = G.mascara(unary_union([box(*r) for r in PLANO_JOGO]))
    d_zona = G.dist(m_plano)
    w = 1 - np.clip(d_zona / 60.0, 0, 1)
    w = w * w * (3 - 2 * w)
    T1 = T + (y0 - T) * w
    print(f'relevo: {T.min():.1f} a {T.max():.1f} m; protótipo nivelado ({time.time() - T0:.1f} s)')

    # ------------------------------------------------------------ 2. água
    nat = c['natureza']
    mar0 = unary_union([poligono(p) for p in nat['mar']])
    # a costa recua PRAIA_AVANCO m para dentro do mar (só onde há terra: a borda do mapa fica igual)
    terra0 = box(0, 0, base.W, base.H).difference(mar0)
    mar = max(poligonos(mar0.difference(terra0.buffer(PRAIA_AVANCO, quad_segs=16))), key=lambda p: p.area)
    mar = mar.simplify(0.3)
    praia = unary_union([poligono(p) for p in nat['praia']] + [mar0.difference(mar)])
    # a areia vai até a calçada da avenida da praia: nada de faixa de mato entre as duas
    for v in c['vias']:
        if v['tipo'] == 'beiramar':
            av = LineString([(p[0], p[1]) for p in v['pts']])
            praia = praia.union(av.buffer(v['largura'] / 2 + 12).intersection(praia.buffer(12)))
    praia = praia.difference(mar)
    terra = box(0, 0, base.W, base.H).difference(mar)
    ilha = unary_union([poligono(p) for p in nat['ilha']])
    lagoa = unary_union([poligono(p) for p in nat['lagoa']]).difference(ilha)
    nivel_lagoa = float(nat['nivel_lagoa'])
    T2 = T1.copy()

    m_mar = G.mascara(mar)
    # distância com sinal até a costa (+ na terra, - no mar), exata perto dela: a altura cresce reto
    # com ela dos dois lados, então a beira da água sai lisa (com a distância da grade ela saía em
    # degraus de 5 m)
    sd = np.where(m_mar, -G.dist(~m_mar), G.dist(m_mar))
    perto = np.abs(sd) < 260
    pts_c = shapely.points(G.X[perto], G.Z[perto])
    shapely.prepare(mar)
    shapely.prepare(terra)
    sd[perto] = np.where(m_mar[perto], -shapely.distance(terra, pts_c), shapely.distance(mar, pts_c))
    fundo = np.where(sd > -10, -0.06 * sd, 0.6 + 0.04 * (-sd - 10))
    T2[m_mar] = (MAR - np.minimum(5.4, fundo))[m_mar]
    # praia: areia molhada a 7% nos primeiros 10 m, depois sobe 2,5% até encontrar o terreno
    m_praia = G.mascara(praia) | ((sd > 0) & (sd < 30))
    perfil = MAR + np.where(sd < 10, 0.07 * sd, 0.7 + 0.025 * (sd - 10))
    piso = MAR + np.minimum(0.04 * np.maximum(sd, 0), 0.6)
    praia_h = np.maximum(np.minimum(T2, perfil), piso)
    T2[m_praia & ~m_mar] = praia_h[m_praia & ~m_mar]

    aguas = [dict(nome='Mar', nivel=MAR, poly=mar)]

    def margem(poly, R=45.0):
        """Distância com sinal (m) até a beira de um polígono, exata: + fora, - dentro. Com ela a altura
        cresce reto dos dois lados e a beira da água sai lisa (com a distância da grade saía em degraus)."""
        sl, pts = G.janela(poly.bounds, R)
        shapely.prepare(poly)
        d = shapely.distance(poly.boundary, pts)
        return sl, np.where(shapely.contains(poly, pts), -d, d)

    def escava_lago(poly, nivel, nome, fundo=3.0):
        sl, sd_ = margem(poly)
        sub = T2[sl]
        dentro = sd_ < 0
        prof = np.where(sd_ > -5, -0.13 * sd_, 0.65 + 0.1 * (-sd_ - 5))
        sub[dentro] = (nivel - np.minimum(fundo + 0.3, prof))[dentro]
        # fora: a margem sobe devagar a partir da água, sem barranco e sem furar o nível dela
        beira = (~dentro) & (sd_ < 28)
        teto = nivel + 0.13 * sd_
        chao_min = nivel + np.minimum(0.06 * sd_, 0.5)
        sub[beira] = np.maximum(np.minimum(sub, teto), chao_min)[beira]
        m = np.zeros(T.shape, bool)
        m[sl] = dentro
        aguas.append(dict(nome=nome, nivel=round(nivel, 2), poly=poly.buffer(1.2)))
        return m

    m_lagoa = escava_lago(lagoa, nivel_lagoa, 'Lagoa da Messejana')
    # ilha: praia de areia em volta e o meio plano, 1,6 m acima da água (lugar do restaurante)
    sl_i, sd_i = margem(ilha)
    m_ilha = np.zeros(T.shape, bool)
    m_ilha[sl_i] = sd_i < 0
    d_ilha = np.zeros(T.shape)
    d_ilha[sl_i] = np.maximum(0.0, -sd_i)
    T2[m_ilha] = (nivel_lagoa + np.where(d_ilha < 10, 0.12 * d_ilha, 1.2 + np.minimum(0.4, 0.04 * (d_ilha - 10))))[m_ilha]
    m_lagos = []
    for v in nat['verdes']:
        if v['tipo'] != 'agua':
            continue
        poly = unary_union([poligono(p) for p in v['contorno']])
        borda = np.array(poly.exterior.coords)
        nivel = float(np.min(G.amostra(T1, borda[:, 0], borda[:, 1]))) - 0.3
        m_lagos.append(escava_lago(poly, nivel, v['nome'], fundo=2.0))

    riachos = []
    rios = []           # eixo, nível e largura de cada riacho (para as pontes)
    m_riacho = np.zeros(T.shape, bool)
    agua_ate_aqui = unary_union([a['poly'] for a in aguas])
    for r in nat['riachos']:
        line = LineString([(p[0], p[1]) for p in r['pts']])
        L = line.length
        n = max(2, int(L / 2.5) + 1)
        s = np.linspace(0, L, n)
        pts = shapely.get_coordinates(shapely.line_interpolate_point(line, s))
        y = G.amostra(T1, pts[:, 0], pts[:, 1])
        desce = y[0] > y[-1]
        # o riacho corre num leito ~1 m abaixo da beira (as pontes passam por cima com uma lombada
        # pequena); perto da lagoa (ou do mar) ele volta a ficar raso e chega no nível dela
        ponta = np.full(n, np.inf)
        if agua_ate_aqui.distance(Point(pts[0])) < 8.0:
            ponta = np.minimum(ponta, s)
        if agua_ate_aqui.distance(Point(pts[-1])) < 8.0:
            ponta = np.minimum(ponta, L - s)
        tp = np.clip(ponta / 120.0, 0, 1)
        fundo = 0.35 + (RIACHO_FUNDO - 0.35) * tp * tp * (3 - 2 * tp)
        yy = y if desce else y[::-1]
        ff = fundo if desce else fundo[::-1]
        yy = np.minimum.accumulate(suave(yy, 4) - ff)
        nivel = yy if desce else yy[::-1]
        # na foz o riacho desce até o nível da lagoa (ou do mar) numa rampa de até 150 m
        for k, dist in ((0, s), (n - 1, L - s)):
            q = Point(pts[k])
            foz = [a['nivel'] for a in aguas if a['poly'].distance(q) < 8.0]
            if not foz:
                continue
            alvo = min(foz) - 0.05
            Lr = min(150.0, 0.4 * L)
            ordem = np.argsort(dist)
            topo = float(np.interp(Lr, dist[ordem], nivel[ordem]))
            rampa = alvo + (topo - alvo) * np.clip(dist / Lr, 0.0, 1.0)
            nivel = np.where(dist < Lr, np.minimum(nivel, rampa), nivel)
        rio = dict(line=line, s=s, nivel=nivel, largura=float(r['largura']))
        m_riacho |= escava_riacho(G, T2, rio)
        rios.append(rio)
        riachos.append(dict(id=r['id'], largura=rio['largura'],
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

    dirig = [e for e in vias if e['v']['tipo'] not in PEDESTRE]
    rots = [cz for cz in c['cruzamentos'] if cz['tipo'] == 'rotatoria']
    n_enc = encaixa_pontas(dirig, rots)
    arv_d = shapely.STRtree([e['line'] for e in dirig])

    # Cruzamentos e rotatórias (só o desenho; as alturas vêm depois). Cada cruzamento ganha uma placa
    # que cobre a pista inteira de todos os braços até depois das curvas do meio-fio; ali a via não
    # tem faixa própria (`cortes`), então não sobra fresta.
    cortes = {}
    rot_geo = [r for r in (monta_rotatoria(cz, dirig, arv_d, cortes) for cz in rots) if r]
    perto_rot = [(Point(r['c']), r['ro'] + 10.0) for r in rot_geo]
    placas = [r['placa'] for r in rot_geo]
    alcance = [a for r in rot_geo for a in r['alcance']]
    n_cruz = 0
    for no in nos_cruzamento(dirig):
        if any(Point(no).distance(q) < lim for q, lim in perto_rot):
            continue
        r = monta_cruzamento(no, dirig, arv_d, cortes)
        if r:
            placas.append(r[0])
            alcance += r[2]
            n_cruz += 1

    # em cada encontro a rua mais estreita acompanha a mais larga (ver faixa_das_vizinhas): a ordem vale daqui
    ordem_via = {id(e): k for k, e in enumerate(sorted(dirig, key=lambda e: (-e['cw'], e['v']['id'])))}

    # Pontes: o tabuleiro vai além do vão (sa..sb) uma casa inteira da grade de 5 m, para o chão na
    # ponta dele já estar na altura da rua, e para antes da placa de um cruzamento (perto da esquina o
    # vão encurta). Se nem assim o vão passar da água, a rua fica no chão e o riacho passa por baixo
    # numa galeria.
    pontes, galerias = [], []
    for pt in acha_pontes(vias, rios):
        e = pt['e']
        L = e['line']
        a = L.interpolate(max(0.0, pt['s'] - 3.0))
        b = L.interpolate(min(L.length, pt['s'] + 3.0))
        ang = math.atan2(b.y - a.y, b.x - a.x)
        casa = PASSO * (abs(math.cos(ang)) + abs(math.sin(ang))) + 0.15
        lim0, lim1 = 0.0, L.length
        for ev, sn, sinal, D in alcance:
            if ev is e:
                lo, hi = (sn, sn + D) if sinal > 0 else (sn - D, sn)
                if lo >= pt['s']:
                    lim1 = min(lim1, lo)
                elif hi <= pt['s']:
                    lim0 = max(lim0, hi)
                else:
                    lim0, lim1 = pt['s'], pt['s']     # a placa cobre o riacho
        s0 = max(pt['s'] - pt['vao'] - casa, lim0 + 0.1)
        s1 = min(pt['s'] + pt['vao'] + casa, lim1 - 0.1)
        sa, sb = max(pt['s'] - pt['vao'], s0 + casa), min(pt['s'] + pt['vao'], s1 - casa)
        if sb < pt['s'] + pt['meia'] + 0.3 or sa > pt['s'] - pt['meia'] - 0.3:
            pt['galeria'] = True
            galerias.append(pt)
            continue
        pt.update(s0=s0, s1=s1, sa=sa, sb=sb)
        pontes.append(pt)
    print(f'{n_enc} pontas de rua levadas até o eixo da outra; {n_cruz} cruzamentos e {len(rot_geo)} '
          f'rotatórias; {len(pontes)} pontes e {len(galerias)} galerias ({time.time() - T0:.1f} s)')

    # cada via entra em pedaços de ~25 m: entre duas vias (ou entre as pernas de um zigue-zague da serra)
    # a altura passa de uma para a outra aos poucos, e no eixo de cada uma vale o perfil dela.
    # Primeiro as vias de carro sobre o terreno; depois becos, trilhas e calçadões se acomodam ao
    # resultado (sem mexer onde já há rua).
    def aplica(lista, base_h, travado, patamares=()):
        acum_w = np.zeros(T.shape)
        acum_h = np.zeros(T.shape)
        mist_s = np.zeros(T.shape)
        mist_s2 = np.zeros(T.shape)
        mist_s2h = np.zeros(T.shape)
        feitas = []
        for e in sorted(lista, key=lambda e: ordem_via.get(id(e), 1e9)):
            v, line = e['v'], e['line']
            L = line.length
            n = max(2, int(L / 2.5) + 1)
            s = np.linspace(0, L, n)
            ds = L / (n - 1)
            pts = shapely.get_coordinates(shapely.line_interpolate_point(line, s))
            y = G.amostra(base_h, pts[:, 0], pts[:, 1])
            pedestre = v['tipo'] in PEDESTRE
            pontes_v = e.get('pontes', [])
            for pt in pontes_v:
                # o perfil não desce no leito escavado do riacho: reta de uma margem à outra
                a, b = max(0.0, pt['s'] - pt['leito']), min(L, pt['s'] + pt['leito'])
                ya, yb = np.interp([a, b], s, y)
                m = (s > a) & (s < b)
                y[m] = ya + (yb - ya) * (s[m] - a) / max(b - a, 1e-6)
            y = suave(y, (1.0 if v['tipo'] in ('beco', 'trilha', 'caminho') else 6.0 / ds))
            g = RAMPA.get(v['tipo'])
            if g:
                media = abs(y[-1] - y[0]) / max(L, 1)
                y = suave(rampa_max(y, ds, max(g, media * 1.1)), 2.0)
                y = rampa_max(y, ds, max(g, media * 1.1) + 0.01)
            for cx, cz, r1, hc in patamares:
                # a via que entra numa rotatória chega no patamar dela: perto dele o perfil fica num
                # cone de rampa limitada (um pouco mais que a rampa natural da via) em volta da altura
                # do patamar, contado ao longo da via (uma rua vizinha que só passa perto não entra)
                dentro = np.hypot(pts[:, 0] - cx, pts[:, 1] - cz) <= r1
                if not dentro.any():
                    continue
                sd = s[dentro]
                de = np.min(np.abs(s[:, None] - sd[None, :]), axis=1)
                perto = (de > 0) & (de <= 60)
                g_nat = float(np.percentile(np.abs(np.gradient(y, ds)[perto]), 80)) if perto.any() else 0.0
                g = max(0.08, min(g_nat, 0.12) + 0.04)
                y = np.clip(y, hc - g * de, hc + g * de)
                y[dentro] = hc
            enc = False
            if not pedestre:
                lo, hi = faixa_das_vizinhas(e, pts, feitas)
                enc = bool((hi < 1e8).any())
            if enc:
                # rampa que a rua já tem, com folga, e o bastante para ir de um encontro ao outro
                g = max(0.08, float(np.percentile(np.abs(np.gradient(y, ds)), 80)) + 0.05)
                presos = np.flatnonzero(hi - lo < 0.02)
                for i, k in zip(presos[:-1], presos[1:]):
                    if k > i + 1:
                        g = max(g, abs(hi[k] - hi[i]) / ((k - i) * ds) * 1.05)
                de = np.abs(s[:, None] - s[None, :]) * g
                teto, piso_ = (hi[None, :] + de).min(1), (lo[None, :] - de).max(1)
                y = np.maximum(np.minimum(y, teto), np.minimum(piso_, teto))
            if patamares or enc:
                y = suave(y, 2.0 / ds)
            pontes_v = [pt for pt in pontes_v if not pt['galeria']]
            if pontes_v:
                # a ponte fica acima da água, com uma rampa suave dos dois lados
                for pt in pontes_v:
                    livre = pt['nivel'] + PONTE_LIVRE[not pedestre]
                    fora = np.maximum(0.0, np.maximum(pt['sa'] - s, s - pt['sb']))
                    y = np.maximum(y, livre - fora * PONTE_RAMPA)
                y = suave(y, 3.0 / ds)
                for pt in pontes_v:
                    livre = pt['nivel'] + PONTE_LIVRE[not pedestre]
                    m = (s >= pt['sa']) & (s <= pt['sb'])
                    y[m] = np.maximum(y[m], livre)
            e['s'], e['y'] = s, y
            if not pedestre:
                feitas.append(e)
            peso = 1.0 + e['cw'] / 6.0
            nucleo = e['w'] / 2 + (2.5 if pedestre else FOLGA)
            R = nucleo + (6.0 if pedestre else CONCORDA)
            npc = max(1, int(round(L / 25.0)))
            # os pedaços desta via, juntos: altura pelo pedaço mais perto (misturando aos poucos as pernas de
            # um zigue-zague) e a menor distância até o eixo
            slv, _ = G.janela(line.bounds, R)
            forma = (slv[0].stop - slv[0].start, slv[1].stop - slv[1].start)
            via_w, via_h, via_d = np.zeros(forma), np.zeros(forma), np.full(forma, 1e9)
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
                if pontes_v:
                    # debaixo da ponte o chão fica como está (o leito do riacho passa por baixo);
                    # a posição conta na via inteira, não só no pedaço
                    sf = np.full(d.shape, -1e9)
                    sf[perto] = shapely.line_locate_point(line, P[perto])
                    vao = np.zeros(d.shape, bool)
                    for pt in pontes_v:
                        vao |= (sf > pt['sa']) & (sf < pt['sb'])
                    nuc &= ~vao
                    perto = perto & ~vao
                lv = (slice(i0 - slv[0].start, i1 + 1 - slv[0].start), slice(j0 - slv[1].start, j1 + 1 - slv[1].start))
                wgt = 1.0 / (d + 0.5) ** 4
                via_w[lv][nuc] += wgt[nuc]
                via_h[lv][nuc] += (wgt * h)[nuc]
                via_d[lv][nuc] = np.minimum(via_d[lv], d)[nuc]
                bl = perto & ~nuc
                t = np.clip((d - nucleo) / (R - nucleo), 0, 1)
                st = 1 - t * t * (3 - 2 * t)
                mist_s[sl][bl] = np.maximum(mist_s[sl], st)[bl]
                mist_s2[sl][bl] += (st * st)[bl]
                mist_s2h[sl][bl] += (st * st * h)[bl]
            tem = via_w > 0
            wgt = peso / (np.maximum(0.0, via_d - e['cw'] / 2) + 0.5) ** 4
            acum_w[slv][tem] += wgt[tem]
            acum_h[slv][tem] += (wgt * via_h / np.maximum(via_w, 1e-30))[tem]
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
    # rotatória num patamar plano (a ilha e o anel não ficam tortos na ladeira); as vias que chegam
    # nela são refeitas para encontrar o patamar sem degrau
    patamares = []
    for r in rot_geo:
        x, z = r['c']
        r['hc'] = float(G.amostra(G1, x, z))
        patamares.append((x, z, r['ro'] + 4.0, r['hc']))
    if patamares:
        G1, nuc_carro = aplica(carro, T2, np.zeros(T.shape, bool), patamares)
    for r in rot_geo:
        x, z = r['c']
        dd = np.hypot(G.X - x, G.Z - z)
        hc = r['hc']
        r1 = r['ro'] + 4.0
        t = np.clip((dd - r1) / CONCORDA, 0, 1)
        st = 1 - t * t * (3 - 2 * t)
        bl = (dd > r1) & (dd < r1 + CONCORDA) & ~nuc_carro
        G1[bl] = (G1 + (hc - G1) * st)[bl]
        G1[dd <= r1] = hc
        nuc_carro |= dd <= r1
    # Quintais: dentro dos quarteirões o chão vira uma superfície lisa esticada entre as ruas em volta,
    # sem os morrinhos do relevo natural (que enterravam o fundo das casas).
    urbano = unary_union([poligono(p).buffer(0) for q in c['quadras'] if q['regiao'] not in RURAL for p in q['contorno']])
    miolo = G.mascara(urbano) & ~nuc_carro & ~m_lagoa & ~m_mar & ~m_praia & ~m_riacho & ~m_plano
    for m in m_lagos:
        miolo &= ~ndimage.binary_dilation(m, iterations=3)
    miolo &= ~ndimage.binary_dilation(m_riacho, iterations=3)
    miolo[[0, -1], :] = miolo[:, [0, -1]] = False
    G1 = membrana(G1, miolo)
    print(f'{int(miolo.sum())} pontos de quintal alisados ({time.time() - T0:.1f} s)')
    Gf, nuc_ape = aplica(ape, G1, nuc_carro | m_lagoa)      # o caminho do cais não entulha a lagoa
    # as ruas perto do riacho entulharam o leito: ele volta a ser escavado (menos debaixo das pistas
    # e calçadas, onde o riacho passa em galeria; debaixo das pontes o chão não é rua)
    for rio in rios:
        escava_riacho(G, Gf, rio, protege=nuc_carro | nuc_ape)
    Gf[m_plano | m_zona] = y0
    print(f'{len(carro)} vias de carro e {len(ape)} de pedestre com perfil ({time.time() - T0:.1f} s)')

    # ------------------------------------------------------------ 4. pistas, cruzamentos e calçadas
    for e in vias:
        e['pista'] = e['line'].buffer(max(e['cw'], 0.5) / 2, cap_style='flat', join_style='round')
    # o tabuleiro de cada ponte: ali o jogo monta a ponte (sem placa nem calçada do chão)
    area_pontes = []
    for pt in pontes:
        e = pt['e']
        L = e['line']
        com_calcada = e['calcada'] or e['v']['tipo'] == 'calcadao'
        pt['hw'] = e['w'] / 2 if com_calcada else e['cw'] / 2 + 0.85
        area_pontes.append(substring(L, pt['s0'], pt['s1']).buffer(pt['hw'] + 0.05, cap_style='flat', join_style='round'))
    area_pontes = unary_union(area_pontes) if area_pontes else Polygon()
    cruz = unary_union(placas).difference(zona).difference(area_pontes)
    ilhas_u = unary_union([p for r in rot_geo for p, _ in r['ilhas']])

    agua_total = unary_union([a['poly'] for a in aguas])
    faixas = [e['line'].buffer(e['w'] / 2, cap_style='flat', join_style='round') for e in vias
              if e['calcada'] and e['v']['tipo'] not in PEDESTRE]
    calcadoes = [e['line'].buffer(e['w'] / 2, cap_style='round', join_style='round') for e in vias
                 if e['v']['tipo'] == 'calcadao']
    # calçada em volta do anel da rotatória (e nada de calçada no meio dela)
    aneis = [Point(r['c']).buffer(r['ro'] + r['sw'], quad_segs=24).difference(Point(r['c']).buffer(r['ro'], quad_segs=24))
             for r in rot_geo if r['sw'] > 0]
    discos = unary_union([Point(r['c']).buffer(r['ro'], quad_segs=24) for r in rot_geo])
    pistas = unary_union([e['pista'] for e in dirig])
    calc = unary_union(faixas + calcadoes + aneis).difference(pistas).difference(cruz).difference(discos) \
        .difference(zona).difference(agua_total).difference(area_pontes)
    calc = calc.simplify(0.05)
    print(f'calçadas: {calc.area / 1e4:.1f} ha ({time.time() - T0:.1f} s)')
    emendas = emenda_beiradas(vias, ordem_via, pontes, cruz, calc, zona, cortes)
    print(f'{len(emendas)} emendas na beira de uma rua mais larga ({time.time() - T0:.1f} s)')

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
    if 'praia' in reg_idx:
        regcode[m_praia & ~m_mar] = reg_idx['praia']     # a areia toda é da Praia do Sol
    tipo[m_ilha] = TIPO_CHAO['grama']
    tipo[m_ilha & (d_ilha < 9.0)] = TIPO_CHAO['praia']
    agua_m = m_mar | m_lagoa | m_riacho
    for m in m_lagos:
        agua_m |= m
    tipo[agua_m] = TIPO_CHAO['agua']
    tipo[m_mar & (sd > -14)] = TIPO_CHAO['praia']
    tipo[m_zona] = TIPO_CHAO['areia']
    calcado = unary_union([pistas, cruz, calc, ilhas_u] + [e['pista'] for e in vias if e['v']['tipo'] in PEDESTRE])
    m_calcado = G.mascara(calcado.difference(zona).difference(area_pontes))
    # rua que passa numa sobra de mata entre dois bairros leva o nome do bairro mais perto (até 40 m)
    if 'mata' in reg_idx:
        ruim = (regcode == 0) | (regcode == reg_idx['mata'])
        d_bom, (ii, jj) = ndimage.distance_transform_edt(ruim, return_indices=True)
        troca = m_calcado & ruim & (d_bom * PASSO <= 40.0)
        regcode[troca] = regcode[ii[troca], jj[troca]]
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

    # piso de cada cruzamento: o da via mais larga que passa nele (empate: a que ocupa mais dele)
    def piso_cruz(p):
        melhor, nota = None, (0.0, 0.0)
        for e in dirig:
            if e['cw'] < nota[0] or not e['pista'].intersects(p):
                continue
            a = e['pista'].intersection(p).area
            n = (e['cw'], a)
            if a >= min(6.0, 0.08 * p.area) and n > nota:
                melhor, nota = e, n
        return melhor['v']['piso'] if melhor else 'asfalto'

    for k, item in blocos.items():
        if 'cruzamentos' in item:
            bx, bz = map(int, k.split(','))
            caixa = box(bx * BLOCO, bz * BLOCO, (bx + 1) * BLOCO, (bz + 1) * BLOCO)
            ps = [p for p in poligonos(cruz.intersection(caixa)) if p.area >= 0.5]
            item['cruzamentos'] = [dict(p=piso_cruz(p), a=poly_dm(p)) for p in ps]
    for piso, em in emendas:
        x0, z0, x1, z1 = em.bounds
        for bx in range(max(0, int(x0 // BLOCO)), min(NBX - 1, int(x1 // BLOCO)) + 1):
            for bz in range(max(0, int(z0 // BLOCO)), min(NBZ - 1, int(z1 // BLOCO)) + 1):
                caixa = box(bx * BLOCO, bz * BLOCO, (bx + 1) * BLOCO, (bz + 1) * BLOCO)
                for p in poligonos(em.intersection(caixa)):
                    if p.area >= 0.1:
                        blocos.setdefault(f'{bx},{bz}', {}).setdefault('cruzamentos', []).append(dict(p=piso, a=poly_dm(p)))

    # ------------------------------------------------------------ 6b. casas, árvores, postes e fios (entrega 2)
    ctx = dict(BLOCO=BLOCO, PASSO=PASSO, Gf=Gf, vias=vias, rot_geo=rot_geo, kits=kits, kit_de=kit_de,
               pontes=pontes, rios=rios, agua=agua_total, mar=mar, zona=zona, calcado=calcado, calc=calc,
               cruz=cruz, pistas=pistas, ilhas=ilhas_u, ilha=ilha, praia=praia, PEDESTRE=PEDESTRE,
               via_por_id={e['v']['id']: e['line'] for e in vias})
    casas_blocos, casas_tab = casas.monta(c, ctx)
    for k, item in casas_blocos.items():
        alvo = blocos.setdefault(k, {})
        for chave, lista in item.items():
            if lista:
                alvo[chave] = lista
    print(f'casas, árvores e postes ({time.time() - T0:.1f} s)')

    # ------------------------------------------------------------ 7. vias, pontes e rotatórias no arquivo
    # Posições ao longo de uma via (cortes, pontes) vão medidas no eixo como sai no arquivo.
    saida_vias = []
    for e in vias:
        lo = linha_saida(e['line'])
        dif = []
        px = pz = 0
        for ix, iz in lo:
            dif += [ix - px, iz - pz]
            px, pz = ix, iz
        lm = LineString([(ix / 10, iz / 10) for ix, iz in lo])
        # (numa volta fechada o fim é o mesmo ponto do começo: o fim vale o comprimento inteiro)
        e['s_out'] = (lambda lm, line: (lambda s: lm.length if s >= line.length - 1e-6 else lm.project(line.interpolate(s))))(lm, e['line'])
        item = dict(id=e['v']['id'], nome=e['v']['nome'], tipo=e['v']['tipo'], piso=e['v']['piso'],
                    regiao=e['rid'], pista=e['cw'], largura=e['w'], calcada=e['calcada'],
                    velocidade=e['v']['velocidade'], pts=dif)
        cs = cortes.get(id(e))
        if cs:
            iv = junta_intervalos([(e['s_out'](a), e['s_out'](z)) for a, z in cs])
            item['cortes'] = [dm(v) for a, z in iv for v in (a, z)]
        saida_vias.append(item)

    saida_pontes = []
    for pt in pontes:
        e = pt['e']
        so = e['s_out']
        L = e['line'].length
        K = max(2, int(math.ceil(pt['s1'] - pt['s0'])))
        ys = [int(round(float(np.interp(pt['s0'] + (pt['s1'] - pt['s0']) * k / K, e['s'], e['y'])) * 100))
              for k in range(K + 1)]
        cal = None
        if e['calcada'] or e['v']['tipo'] == 'calcadao':
            cal = [MATERIAL_CALCADA.get(e['kit']['calcada'], 'concreto'), 30 if e['kit']['calcada'] == 'alta' else 15]
        saida_pontes.append(dict(
            v=vias.index(e), nome=e['v']['nome'],
            s=[dm(so(pt['s0'])), dm(so(pt['sa'])), dm(so(pt['sb'])), dm(so(pt['s1']))],
            y=ys, hw=dm(pt['hw']), cw=dm(e['cw']), cal=cal, agua=int(round(pt['nivel'] * 100))))
        # a ponta do tabuleiro tem de encostar no chão da rua
        for sx in (pt['s0'], pt['s1']):
            q = e['line'].interpolate(sx)
            dif_y = float(G.amostra(Gf, q.x, q.y)) - float(np.interp(sx, e['s'], e['y']))
            if abs(dif_y) > 0.05:
                print(f'  aviso: ponte da {e["v"]["nome"]}: chão e tabuleiro diferem {dif_y:+.2f} m na ponta')
        sub = float(np.interp(pt['s'], e['s'], e['y'])) - float(G.amostra(T2, pt['x'], pt['z']))
        print(f'  ponte da {e["v"]["nome"]}: vão {pt["sb"] - pt["sa"]:.1f} m, '
              f'tabuleiro {pt["s1"] - pt["s0"]:.1f} m, {np.interp(pt["s"], e["s"], e["y"]) - pt["nivel"]:.1f} m '
              f'acima da água ({sub:+.1f} m sobre o leito)')

    # galeria: a boca de cada lado da rua fica onde o leito escavado do riacho começa
    saida_galerias = []
    for pt in galerias:
        rio = pt['rio']
        Lr = rio['line']
        bocas = []
        for sinal in (-1, 1):
            for k in range(1, 120):
                t = pt['sr'] + sinal * 0.25 * k
                if t <= 0.0 or t >= Lr.length:
                    break
                q = Lr.interpolate(t)
                nv = float(np.interp(t, rio['s'], rio['nivel']))
                if float(G.amostra(Gf, q.x, q.y)) < nv + 0.02:
                    q2 = Lr.interpolate(min(Lr.length, max(0.0, t + sinal * 1.0)))
                    bocas.append([dm(q.x), dm(q.y), int(round(math.atan2(q2.y - q.y, q2.x - q.x) * 1000)),
                                  int(round(nv * 100))])
                    break
        saida_galerias.append(dict(v=vias.index(pt['e']), nome=pt['e']['v']['nome'], l=dm(rio['largura']),
                                   bocas=bocas))
        print(f'  galeria na {pt["e"]["v"]["nome"]}: {len(bocas)} bocas')

    saida_ilhas = [dict(a=poly_dm(p), h=h) for r in rot_geo for p, h in r['ilhas']]
    saida_rot = [dict(c=[dm(r['c'][0]), dm(r['c'][1])], ro=dm(r['ro']), ri=dm(r['ri']), b=r['bracos'])
                 for r in rot_geo]

    # lagoa: o restaurante da ilha, o cais e o píer (estrado com a altura em centímetros)
    y_estrado = nivel_lagoa + lagoa_ilha.ESTRADO
    saida_lagoa = dict(nivel=round(nivel_lagoa, 2),
                       restaurante=dict(lagoa_ilha.RESTAURANTE, y=round(float(G.amostra(Gf, lagoa_ilha.RESTAURANTE['x'],
                                                                                        lagoa_ilha.RESTAURANTE['z'])), 2)),
                       pieres=[dict({k: (round(v, 2) if isinstance(v, float) else v) for k, v in p.items()},
                                    y=round(y_estrado, 2)) for p in lagoa_ilha.pieres()])
    for p in lagoa_ilha.pieres():
        dif_y = float(G.amostra(Gf, p['x'], p['z'])) - y_estrado
        print(f"  {p['nome']}: {p['comp']:.0f} m de estrado, {lagoa_ilha.ESTRADO} m acima da água; "
              f"chão no começo dele {dif_y:+.2f} m")

    # ------------------------------------------------------------ 8. gravar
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
        vias=saida_vias,
        ilhas=saida_ilhas,
        rotatorias=saida_rot,
        pontes=saida_pontes,
        galerias=saida_galerias,
        lagoa=saida_lagoa,
        aguas=[dict(nome=a['nome'], nivel=a['nivel'], a=[poly_dm(p) for p in poligonos(a['poly'].simplify(0.5))])
               for a in aguas],
        riachos=riachos,
        verdes=[dict(nome=v['nome'], tipo=v['tipo'],
                     a=[poly_dm(p) for p in poligonos(unary_union([poligono(q) for q in v['contorno']]))])
                for v in nat['verdes']],
        blocos=blocos,
        casas_tab=casas_tab,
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



if __name__ == '__main__':
    main()
