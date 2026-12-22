"""Base da planta do Bairro Real: coordenadas, natureza e vias principais.

Unidade: metros. X = leste, Z = sul (o mesmo do jogo). O mapa vai de
(0, 0) no canto noroeste a (3000, 2000) no canto sudeste.

As vias principais foram traçadas sobre a imagem de referência (em pixels)
e convertidas pela escala proposta na etapa 2 (1 px ≈ 1,73 m).
"""
import math
import random

import numpy as np
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union, nearest_points, substring

W, H = 3000.0, 2000.0
MAPA = box(0, 0, W, H)


def P(px, py):
    """Pixel da imagem de referência -> metros."""
    return (300 + (px - 25) * 1.727, 250 + (py - 40) * 1.754)


def chaikin(pts, it=3, closed=False):
    pts = [tuple(p) for p in pts]
    for _ in range(it):
        out = []
        n = len(pts)
        rng = range(n) if closed else range(n - 1)
        if not closed:
            out.append(pts[0])
        for i in rng:
            a = pts[i]
            b = pts[(i + 1) % n]
            out.append((0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]))
            out.append((0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]))
        if not closed:
            out.append(pts[-1])
        pts = out
    return pts


# ---------------------------------------------------------------- tipos de via
# largura total (m), velocidade (km/h), nome do corte da etapa 2
TIPOS = {
    'anel': dict(w=26.0, v=60, corte='Anel viário'),
    'beiramar': dict(w=30.6, v=50, corte='Av. Beira-Mar'),
    'av_comercial': dict(w=28.0, v=50, corte='Avenida comercial'),
    'av_bairro': dict(w=18.0, v=40, corte='Avenida de bairro'),
    'via_industrial': dict(w=16.4, v=40, corte='Via industrial'),
    'av_lagoa': dict(w=15.5, v=40, corte='Avenida da Lagoa'),
    'rua_centro': dict(w=16.0, v=30, corte='Rua do Centro'),
    'rua_arborizada': dict(w=15.0, v=30, corte='Rua arborizada de alto padrão'),
    'rua_calcamento': dict(w=13.0, v=30, corte='Rua de calçamento'),
    'rua_residencial': dict(w=12.0, v=30, corte='Rua residencial'),
    'rua_conjunto': dict(w=10.0, v=30, corte='Rua de conjunto'),
    'estrada_terra': dict(w=8.0, v=30, corte='Estrada de terra'),
    'rua_popular': dict(w=7.5, v=20, corte='Rua popular estreita'),
    'estrada_serra': dict(w=7.0, v=30, corte='Estrada da serra'),
    'ladeira': dict(w=5.3, v=20, corte='Ladeira do morro'),
    'calcadao': dict(w=8.0, v=0, corte='Calçadão (só pedestres)'),
    'beco': dict(w=2.5, v=0, corte='Beco ou escadaria'),
    'caminho': dict(w=3.4, v=0, corte='Caminho de pedestre calçado'),
    'trilha': dict(w=1.8, v=0, corte='Trilha'),
}


PISO_PADRAO = {
    'anel': 'asfalto', 'beiramar': 'asfalto', 'av_comercial': 'asfalto', 'av_bairro': 'asfalto',
    'via_industrial': 'asfalto', 'av_lagoa': 'asfalto', 'rua_centro': 'asfalto', 'rua_arborizada': 'asfalto',
    'rua_calcamento': 'paralelepipedo', 'rua_residencial': 'asfalto', 'rua_conjunto': 'asfalto',
    'estrada_terra': 'terra', 'rua_popular': 'asfalto_ruim', 'estrada_serra': 'asfalto_ruim',
    'ladeira': 'cimento', 'calcadao': 'pedra_portuguesa', 'beco': 'cimento', 'trilha': 'terra',
    'caminho': 'bloquete',
}


class Via:
    __slots__ = ('id', 'nome', 'tipo', 'geom', 'mao', 'piso', 'regiao')

    def __init__(self, id, nome, tipo, geom, mao=2, piso=None, regiao=''):
        self.id, self.nome, self.tipo, self.geom, self.mao = id, nome, tipo, geom, mao
        self.piso = piso or PISO_PADRAO[tipo]
        self.regiao = regiao

    @property
    def w(self):
        return TIPOS[self.tipo]['w']


def _line(pxpts, smooth=3, closed=False):
    pts = [P(*p) for p in pxpts]
    if smooth:
        pts = chaikin(pts, smooth, closed)
    if closed:
        pts = pts + [pts[0]]
    return LineString(pts)


# ---------------------------------------------------------------- vias principais (px)
ANEL_PX = [
    (300, 245), (330, 205), (360, 160), (392, 110), (418, 72), (445, 52), (500, 44), (600, 44), (700, 46),
    (800, 44), (900, 44), (1000, 42), (1050, 33), (1100, 33), (1150, 47), (1185, 70), (1210, 100), (1228, 150),
    (1245, 210), (1262, 270), (1282, 330), (1302, 385), (1330, 432), (1365, 462), (1395, 490), (1408, 540),
    (1412, 600), (1412, 680), (1405, 760), (1388, 820), (1350, 856), (1290, 873), (1200, 881), (1100, 879),
    (1030, 864), (975, 836), (940, 808), (880, 822), (800, 831), (720, 836), (620, 842), (520, 852), (430, 866),
    (340, 876), (250, 871), (170, 853), (110, 826), (70, 786), (50, 730), (42, 660), (40, 590), (42, 520),
    (46, 460), (56, 400), (78, 345), (115, 300), (170, 272), (235, 258),
]

# (id, nome, [(tipo, px...)], suavizar)
#   um traçado pode mudar de tipo no caminho: cada trecho é uma lista de pontos
PRINCIPAIS = [
    ('av_encosta', 'Av. da Encosta', 'av_bairro',
     [(300, 245), (370, 236), (440, 228), (550, 212), (650, 200), (745, 198), (820, 222), (880, 245), (940, 263)], 3),
    ('av_alto', 'Av. do Alto', 'av_bairro',
     [(712, 46), (722, 100), (735, 150), (745, 198)], 3),
    ('av_ipes', 'Av. dos Ipês', 'rua_arborizada',
     [(940, 263), (1000, 235), (1060, 215), (1120, 208), (1170, 214), (1206, 235)], 3),
    ('av_sete', 'Av. Sete de Setembro', 'av_bairro',
     [(56, 400), (130, 392), (210, 386), (250, 384), (290, 384), (330, 384), (370, 384), (400, 383),
      (425, 374), (440, 362)], 2),
    ('av_sete_c', 'Av. Sete de Setembro', 'av_comercial',
     [(440, 362), (470, 346), (550, 343), (650, 342), (750, 342), (850, 342), (995, 342)], 2),
    ('av_quinze', 'Av. Quinze de Novembro', 'av_bairro',
     [(46, 455), (150, 446), (250, 441), (350, 443), (410, 452), (440, 470)], 2),
    ('av_quinze_c', 'Av. Quinze de Novembro', 'av_comercial',
     [(440, 470), (550, 470), (650, 470), (750, 470), (850, 470), (995, 470)], 0),
    ('av_quinze_l', 'Av. Quinze de Novembro', 'av_bairro',
     [(995, 470), (1080, 470), (1150, 465), (1220, 452), (1290, 424), (1330, 432)], 2),
    ('rua_jangadas', 'Rua das Jangadas', 'rua_arborizada',
     [(1185, 70), (1192, 120), (1197, 180), (1206, 235), (1222, 285), (1245, 335), (1268, 380), (1290, 424)], 3),
    ('av_trab', 'Av. dos Trabalhadores', 'av_bairro',
     [(440, 228), (438, 300), (440, 362), (441, 420), (440, 470), (438, 548), (455, 585), (480, 612)], 2),
    ('av_brasil_n', 'Av. Brasil', 'av_bairro', [(650, 200), (650, 270), (650, 342)], 0),
    ('av_brasil_c', 'Av. Brasil', 'av_comercial', [(650, 342), (650, 400), (650, 470)], 0),
    ('av_brasil_s', 'Av. Brasil', 'av_bairro', [(650, 470), (650, 540), (650, 612)], 0),
    ('av_sol', 'Av. do Sol', 'av_bairro',
     [(940, 263), (975, 290), (992, 342), (995, 400), (995, 470), (998, 540), (1000, 600), (988, 660),
      (965, 730), (948, 785), (940, 808)], 2),
    ('av_lagoa_n', 'Av. da Lagoa', 'av_lagoa',
     [(480, 612), (560, 613), (650, 612), (750, 612), (850, 610), (940, 604), (1000, 600)], 2),
    ('av_lagoa_o', 'Av. da Lagoa', 'av_lagoa',
     [(480, 612), (466, 660), (462, 720), (476, 780), (500, 822), (520, 852)], 2),
    ('av_industrias', 'Av. das Indústrias', 'via_industrial',
     [(1000, 600), (1060, 605), (1110, 603), (1200, 600), (1300, 600), (1412, 600)], 2),
    ('rua_ginasio', 'Rua do Ginásio', 'rua_residencial', [(1110, 470), (1110, 535), (1110, 603)], 0),
    ('av_palmeiras', 'Av. das Palmeiras', 'av_bairro',
     [(41, 575), (110, 566), (200, 560), (300, 553), (380, 550), (438, 548)], 2),
    ('rua_riacho', 'Rua do Riacho', 'rua_residencial',
     [(45, 700), (120, 690), (200, 700), (300, 708), (400, 705), (464, 700)], 3),
    ('ladeira_cruzeiro', 'Ladeira do Cruzeiro', 'rua_popular',
     [(650, 200), (632, 182), (660, 162), (628, 140), (656, 118), (632, 96), (650, 70), (646, 46)], 2),
]

# sementes das regiões (px) -> cada face recebe a região da semente que contém
REGIOES = {
    'serra': dict(nome='Serra do Mirante', classe='nat', n=1),
    'morro': dict(nome='Vila do Morro', classe='pop', n=2),
    'alto': dict(nome='Bairro Alto', classe='rica', n=3),
    'praia': dict(nome='Praia do Sol', classe='nat', n=4),
    'vilanova': dict(nome='Vila Nova', classe='pop', n=5),
    'residencial': dict(nome='Bairro Residencial', classe='med', n=6),
    'jardim': dict(nome='Jardim das Flores', classe='rica', n=7),
    'centro': dict(nome='Centro', classe='cen', n=8),
    'distrito': dict(nome='Distrito Industrial', classe='ind', n=9),
    'publica': dict(nome='Área Pública', classe='pub', n=10),
    'esperanca': dict(nome='Conjunto Esperança', classe='pop', n=11),
    'palmeiras': dict(nome='Bairro das Palmeiras', classe='med', n=12),
    'lagoa': dict(nome='Lagoa da Messejana', classe='nat', n=13),
    'rural': dict(nome='Zona Rural', classe='rur', n=14),
    'industrial': dict(nome='Zona Industrial', classe='ind', n=15),
    'mata': dict(nome='Mata', classe='nat', n=0),
}
SEMENTES = [
    ('vilanova', (250, 320)), ('vilanova', (250, 420)), ('distrito', (250, 500)), ('palmeiras', (300, 625)),
    ('rural', (300, 780)), ('morro', (520, 130)), ('morro', (690, 120)), ('residencial', (545, 280)),
    ('residencial', (800, 280)), ('centro', (545, 405)), ('centro', (820, 405)), ('publica', (545, 540)),
    ('publica', (820, 540)), ('publica', (1050, 535)), ('alto', (900, 130)), ('jardim', (1100, 330)),
    ('esperanca', (1250, 530)), ('industrial', (1200, 740)), ('lagoa', (750, 720)), ('praia', (1240, 250)),
]


def construir_principais():
    anel = _line(ANEL_PX, 3, closed=True)
    vias = []
    # o anel vira Av. Beira-Mar no trecho junto ao mar
    coords = list(anel.coords)
    x0 = P(1180, 0)[0]
    z1 = P(0, 495)[1]
    seg, tipo_atual = [coords[0]], None

    def tipo_de(c):
        return 'beiramar' if (c[0] > x0 and c[1] < z1) else 'anel'

    tipo_atual = tipo_de(coords[0])
    pedacos = []
    for c in coords[1:]:
        t = tipo_de(c)
        seg.append(c)
        if t != tipo_atual:
            pedacos.append((tipo_atual, seg))
            seg, tipo_atual = [c], t
    pedacos.append((tipo_atual, seg))
    # junta o último pedaço ao primeiro se forem do mesmo tipo (anel fechado)
    if len(pedacos) > 1 and pedacos[0][0] == pedacos[-1][0]:
        t, s = pedacos.pop()
        pedacos[0] = (t, s[:-1] + pedacos[0][1])
    for i, (t, s) in enumerate(pedacos):
        nome = 'Av. Beira-Mar' if t == 'beiramar' else 'Anel Viário'
        vias.append(Via(f'{t}_{i}', nome, t, LineString(s)))

    n_anel = len(vias)
    for (vid, nome, tipo, pts, sm) in PRINCIPAIS:
        vias.append(Via(vid, nome, tipo, _line(pts, sm)))
    # encaixa as pontas de cada via nas outras (duas passadas)
    for _ in range(2):
        for i in range(n_anel, len(vias)):
            outras = unary_union([v.geom for j, v in enumerate(vias) if j != i])
            vias[i].geom = encaixar(vias[i].geom, outras)
    return vias


def encaixar(g, rede, tol=45.0, passa=1.5):
    """Leva as pontas de g até a rede e passa um pouco do ponto, para o cruzamento
    ficar exato (cruzamento em T sem frestas). O toquinho que sobra é limpo depois."""
    pts = list(g.coords)
    for idx in (0, -1):
        p = Point(pts[idx])
        d = rede.distance(p)
        if 1e-6 < d < tol:
            q = nearest_points(rede, p)[0]
            viz = pts[1] if idx == 0 else pts[-2]
            dx, dz = q.x - viz[0], q.y - viz[1]
            n = math.hypot(dx, dz) or 1.0
            alem = (q.x + dx / n * passa, q.y + dz / n * passa)
            if d > 0.01:
                novo = [(q.x, q.y), alem]
            else:
                novo = [alem]
            if idx == 0:
                pts = list(reversed(novo)) + pts[0:] if d > 0.01 else [alem] + pts
            else:
                pts = pts + novo
    return LineString(pts)


# ---------------------------------------------------------------- natureza
def lagoa_poly():
    cx, cz = 1515.0, P(752, 720)[1]
    rng = random.Random(7)
    fases = [rng.random() * 6.28 for _ in range(4)]
    pts = []
    for i in range(160):
        a = i / 160 * 2 * math.pi
        r = 1 + 0.07 * math.sin(3 * a + fases[0]) + 0.05 * math.sin(5 * a + fases[1]) + 0.03 * math.sin(9 * a + fases[2])
        # lóbulo oeste por onde entra o riacho
        lobo = 0.10 * math.exp(-((a - math.pi) ** 2) / 0.12)
        pts.append((cx + (320 + 300 * lobo) * math.cos(a) * r, cz + 112 * math.sin(a) * r * (1 + lobo)))
    return Polygon(pts).buffer(0)


def ilha_poly():
    """Ilha da lagoa: uns 139 x 112 m, com espaço para o restaurante, coqueiros e o píer do lado leste.
    Sobram de 40 a 55 m de água ao norte e ao sul."""
    cx, cz = 1390.0, 1450.4
    pts = []
    for i in range(144):
        a = i / 144 * 2 * math.pi
        r = 1 + 0.035 * math.sin(3 * a + 0.7) + 0.02 * math.sin(5 * a + 2.1)
        pts.append((cx + 68 * math.cos(a) * r, cz + 55 * math.sin(a) * r))
    return Polygon(pts)


def riachos():
    oeste = _line([(-148, 642), (-90, 648), (-60, 652), (-20, 664), (20, 676), (60, 690), (150, 683), (250, 691),
                   (350, 693), (440, 689), (480, 683), (520, 696), (545, 702), (562, 706)], 3)
    saida = _line([(607, 760), (605, 784), (598, 815), (585, 846), (570, 880), (558, 915), (552, 960), (548, 1040)], 3)
    return {'riacho_palmeiras': oeste, 'sangradouro': saida}


# A serra é uma crista de A a B (sudoeste -> nordeste), fora do anel, com o pico no meio.
SERRA_A = (250.0, 650.0)
SERRA_B = (760.0, 250.0)
SERRA_TOPO = ((SERRA_A[0] + SERRA_B[0]) / 2, (SERRA_A[1] + SERRA_B[1]) / 2)
CACHOEIRAS = {'cachoeira_oeste': P(-60, 652), 'cachoeira_sul': P(558, 915)}


def costa(vias):
    """Linha d'água: ~105 m a leste do eixo da Beira-Mar, e prolongada até as bordas."""
    bm = unary_union([v.geom for v in vias if v.tipo == 'beiramar'])
    from shapely.ops import linemerge
    bm = linemerge(bm) if bm.geom_type != 'LineString' else bm
    a = bm.offset_curve(105, join_style='round')
    b = bm.offset_curve(-105, join_style='round')
    lado = a if a.centroid.x > b.centroid.x else b
    pts = list(lado.coords)
    if pts[0][1] > pts[-1][1]:
        pts.reverse()
    norte = [(pts[0][0] - 25, 0.0)]
    sul = [(pts[-1][0] + 110, pts[-1][1] + 120), (pts[-1][0] + 230, pts[-1][1] + 190), (W, pts[-1][1] + 230)]
    linha = LineString(chaikin(norte + pts + sul, 2))
    return linha, bm


def mar_e_praia(vias):
    linha, bm = costa(vias)
    pts = list(linha.coords)
    mar = Polygon(pts + [(W, pts[-1][1]), (W, 0)]).buffer(0)
    # areia: da calçada da Beira-Mar (15,3 m de meia pista + 8 m de calçadão) até a água
    praia = linha.buffer(97).difference(mar).difference(bm.buffer(23.3))
    partes = [g for g in getattr(praia, 'geoms', [praia]) if g.area > 2000 and g.centroid.x > bm.centroid.x - 80]
    return mar, unary_union(partes), linha


# ---------------------------------------------------------------- relevo
def altura(x, z):
    """Altura do terreno (m). Vetorizada (aceita arrays)."""
    x = np.asarray(x, dtype=float)
    z = np.asarray(z, dtype=float)
    base = 4 + 14 * np.clip((2600 - x) / 2000, 0, 1)
    ax, az = SERRA_A
    bx, bz = SERRA_B
    ux, uz = bx - ax, bz - az
    L2 = ux * ux + uz * uz
    t = np.clip(((x - ax) * ux + (z - az) * uz) / L2, 0, 1)
    d2 = (x - (ax + t * ux)) ** 2 + (z - (az + t * uz)) ** 2
    perfil = 0.25 + 0.75 * np.sin(np.pi * t) ** 1.5
    serra = 95 * perfil * np.exp(-d2 / (2 * 90 ** 2))
    mx, mz = P(470, 110)
    morro = 40 * np.exp(-(((x - mx) ** 2) / (2 * 300 ** 2) + ((z - mz) ** 2) / (2 * 170 ** 2)))
    # colinas da mata nas bordas oeste e sul
    borda = np.minimum(np.minimum(x, z), H - z)
    colinas = 14 * np.clip((260 - borda) / 260, 0, 1) * (0.6 + 0.4 * np.sin(x / 140) * np.cos(z / 170))
    return base + serra + morro + colinas
