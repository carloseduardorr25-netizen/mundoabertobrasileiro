"""Entrega 2: casas, árvores, postes e fios para o jogo (chamado pelo jogo.py).

Cada lote vira uma casa-caixa: um retângulo virado para a rua, com os andares, as cores e o telhado
da especificação sorteada nas etapas 6 e 7 (o campo `predio` de cada lote). Os serviços feitos à
mão (escola, posto, igreja...) viram um prédio simples no contorno do serviço até a entrega 8.
Árvores e postes vão nas calçadas pelo kit de rua de cada região, e os fios ligam os postes de cada
lado da rua. Nada entra na rotatória (anel e calçada), na cabeceira de uma ponte, na água, na rua
nem no trecho do protótipo (lá manda o jogo atual).

A casa fica num platô: o piso vai na altura da calçada em frente e a base desce até o ponto mais
baixo do terreno embaixo dela, como um muro de arrimo onde o chão cai.

Saída por bloco de 250 m (listas de inteiros; posições em dm a partir do canto do bloco):
  casas   x z ang w d piso base alt telhado alt_telhado cor cor2 cor_telhado cor_detalhe fachada
          andares bits semente            (ang em mrad: direção da casa para a rua; alturas em cm)
  arvores x z especie altura(dm)
  postes  x z ang tipo                    (ang: para onde o braço aponta)
  fios    x0 z0 x1 z1 tipo
  muros   x0 z0 x1 z1 altura(dm) cor tipo   (tipo: ver MUROS; portões entram na mesma lista)

Conferências no fim (a saída tem de dizer "nenhuma"): casa em cima de rua, calçada, ponte ou água; casa
em cima de casa; e casa sem saída, isto é, sem um caminho livre de 1,2 m da porta até a rua ou o beco.
"""
import math
import multiprocessing
import os
import random
import zlib

import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import substring, unary_union

import lagoa
import nucleo

TELHADOS = ['laje', 'duas_aguas', 'duas_aguas_lado', 'quatro_aguas', 'meia_agua', 'platibanda', 'arco', 'palha',
            'torre', 'cobertura']
FACHADAS = ['casa', 'garagem', 'comercio', 'portao', 'galpao', 'predio', 'cega', 'vitrine', 'igreja', 'posto']
ESPECIES = ['oiti', 'nim', 'castanhola', 'cajueiro', 'coqueiro', 'mangueira', 'ficus', 'ipe_amarelo', 'ipe_rosa',
            'carnauba', 'bananeira', 'palmeira', 'palmeira_imperial', 'mato']
POSTES = ['concreto', 'concreto_trafo', 'ornamental', 'madeira', 'refletor']
MUROS = ['reboco', 'tijolo', 'mureta_grade', 'portao', 'portao_garagem', 'cerca', 'concreto', 'grade']
CORES_MURO = ['#e6dfcf', '#d9d3c5', '#cfc8b8', '#e9dcc0', '#c9c3b5', '#dcd8cc', '#e3d3b0']
# Na ladeira a casa entra no morro do lado de cima: quanto o chão pode passar do piso ali (m), sem cobrir as
# janelas, que ficam 1 m acima do piso. As outras fachadas são largas e ficam acima do chão inteiro.
ENTERRA = {'casa': 0.6, 'garagem': 0.6, 'portao': 0.6, 'comercio': 0.9, 'cega': 0.9}
SOLEIRA = 0.12        # piso da casa colada na pista: só a soleira, sem degrau na rua (m)
PASSAGEM = 1.2        # largura mínima do caminho da porta até a rua (m)
# jeitos de encaixar a casa no lote, na ordem: (bem atrás do ponto da frente?, parte da largura, parte do recuo)
TENTATIVAS = ((False, 1.0, 1.0), (True, 1.0, 1.0), (False, 1.0, 0.5), (True, 0.65, 1.0), (False, 1.0, 0.0),
              (True, 1.0, 0.0), (True, 0.65, 0.0), (True, 0.42, 0.0))
FIOS = ['nenhum', 'normal', 'embolado', 'organizada', 'rural', 'nova', 'alta']

# bits da casa
CAIXA_DAGUA = 1
LOJA_TERREO = 2
BASE_PEDRA = 4
JANELAS_LADO = 8      # janelas nos quatro lados (prédio solto no lote)
EMPENA = 16           # laterais no tijolo sem reboco (só a frente pintada)
PORTA_DIREITA = 32    # de que lado da fachada fica a porta (ou o portão)
SEM_JANELA = 64       # a fachada só tem a porta

ALTURA_ESPECIE = {'oiti': (6, 9), 'nim': (6, 10), 'castanhola': (7, 11), 'cajueiro': (4, 7), 'coqueiro': (8, 13),
                  'mangueira': (8, 13), 'ficus': (5, 8), 'ipe_amarelo': (6, 10), 'ipe_rosa': (6, 10),
                  'carnauba': (8, 12), 'bananeira': (3, 4.5), 'palmeira': (6, 9), 'palmeira_imperial': (12, 18),
                  'mato': (1.2, 2.2)}

TERRACOTA = ['#b5573b', '#a94f35', '#c0653f', '#9c4a33', '#b86446']
FIBRO = ['#9ea3a3', '#8f9696', '#a7abab']
LAJE = ['#a7a297', '#b2ada2', '#9d988e']
METAL = ['#a3a9ac', '#b4b9bb']
PALHA = ['#c4a060', '#b8934f']
TIJOLO = '#a95c3c'
PORTAS = ['#5a3d2b', '#3f4b55', '#6b2f2f', '#2e4d3d', '#4a4a4a']
ESPACO_POSTE = {'concreto': (33, 38), 'concreto_trafo': (33, 38), 'ornamental': (24, 28), 'madeira': (42, 50),
                'refletor': (38, 44)}
AVENIDAS = {'anel', 'beiramar', 'av_comercial', 'av_bairro'}
ABERTOS = {'praca', 'campo', 'quadra', 'cemiterio'}

# serviços feitos à mão: um prédio simples até a entrega 8
MODELOS = {
    'escola': dict(h=7.0, andares=2, telhado='platibanda', fachada='predio', cores=('#efeadf', '#2f6db0')),
    'ubs': dict(h=3.8, andares=1, telhado='platibanda', fachada='predio', cores=('#f2f2ee', '#2e9e5b')),
    'shopping': dict(h=12.0, andares=2, telhado='platibanda', fachada='vitrine', cores=('#ddd6c8', '#b9472f')),
    'supermercado': dict(h=7.5, andares=1, telhado='platibanda', fachada='vitrine', cores=('#ece6d6', '#c0392b')),
    'posto': dict(h=5.6, andares=1, telhado='cobertura', fachada='posto', cores=('#f4f4f0', '#1f6fb2')),
    'terminal': dict(h=5.6, andares=1, telhado='cobertura', fachada='posto', cores=('#e8e4da', '#d68910')),
    'fabrica': dict(h=10.0, andares=1, telhado='arco', fachada='galpao', cores=('#cfcabd', '#8e9599')),
    'igreja': dict(h=9.0, andares=1, telhado='duas_aguas', fachada='igreja', cores=('#f3eee2', '#d9b44a')),
    'evangelica': dict(h=6.5, andares=1, telhado='platibanda', fachada='casa', cores=('#f2f2f0', '#1f3f7a')),
    'material': dict(h=7.0, andares=1, telhado='meia_agua', fachada='galpao', cores=('#e3dccb', '#c0392b')),
    'shows': dict(h=8.5, andares=1, telhado='platibanda', fachada='cega', cores=('#3a3a46', '#7d2e8e')),
    'hotel': dict(h=21.0, andares=7, telhado='torre', fachada='predio', cores=('#efe8da', '#1f6fb2')),
    'deposito': dict(h=7.0, andares=1, telhado='duas_aguas', fachada='galpao', cores=('#d7d2c5', '#8e9599')),
    'hospital': dict(h=14.0, andares=4, telhado='torre', fachada='predio', cores=('#f4f4f2', '#2e9e5b')),
    'casa_farinha': dict(h=3.2, andares=1, telhado='quatro_aguas', fachada='cega', cores=('#e8dcc0', '#b5573b')),
    'delegacia': dict(h=7.0, andares=2, telhado='platibanda', fachada='predio', cores=('#e9ecef', '#1f3f7a')),
    'bombeiros': dict(h=8.0, andares=2, telhado='platibanda', fachada='galpao', cores=('#c0392b', '#f4f4f0')),
}


def clamp(v, a, b):
    return max(a, min(b, v))


def poli(c):
    """Contorno do arquivo da cidade: lista de pontos ou {fora, furos}."""
    if isinstance(c, dict):
        P = Polygon(c['fora'], c.get('furos', []))
    else:
        P = Polygon(c)
    return P if P.is_valid else P.buffer(0)


def poligonos(g):
    if g.is_empty:
        return []
    if g.geom_type == 'Polygon':
        return [g]
    if hasattr(g, 'geoms'):
        out = []
        for h in g.geoms:
            out += poligonos(h)
        return out
    return []


def maior(g):
    ps = poligonos(g)
    return max(ps, key=lambda p: p.area) if ps else None


def altura_tri(H, passo, x, z):
    """Altura do chão como o jogo calcula (dois triângulos por casa da grade)."""
    nz, nx = H.shape
    fx = np.clip(np.asarray(x, float) / passo, 0, nx - 1.0001)
    fz = np.clip(np.asarray(z, float) / passo, 0, nz - 1.0001)
    j = fx.astype(int)
    i = fz.astype(int)
    tx = fx - j
    tz = fz - i
    h00 = H[i, j]
    h01 = H[i, j + 1]
    h10 = H[i + 1, j]
    h11 = H[i + 1, j + 1]
    a = h00 + tx * (h01 - h00) + tz * (h10 - h00)
    b = h11 + (1 - tx) * (h10 - h11) + (1 - tz) * (h01 - h11)
    return np.where(tx + tz <= 1, a, b)


class Tabela:
    """Lista de valores repetidos (cores) guardados uma vez; cada casa leva o índice."""

    def __init__(self):
        self.itens = []
        self.idx = {}

    def __call__(self, v):
        if v not in self.idx:
            self.idx[v] = len(self.itens)
            self.itens.append(v)
        return self.idx[v]


class Recorte:
    """Uma área enorme (todas as ruas, por exemplo) cortada em ladrilhos: a conta de um lote usa só o
    pedaço em volta dele."""

    def __init__(self, g, lado=50.0):
        self.g, self.lado = g, lado
        self.grandes, self.pequenos = {}, {}

    def toca(self, P):
        return self.perto(P).intersects(P)

    def perto(self, P, margem=3.0):
        L = self.lado
        x0, z0, x1, z1 = P.bounds
        k = (int((x0 - margem) // L), int((z0 - margem) // L), int((x1 + margem) // L), int((z1 + margem) // L))
        if k not in self.pequenos:
            G = L * 5
            kg = (k[0] // 5, k[1] // 5, k[2] // 5, k[3] // 5)
            if kg not in self.grandes:
                self.grandes[kg] = shapely.clip_by_rect(self.g, kg[0] * G, kg[1] * G, (kg[2] + 1) * G, (kg[3] + 1) * G).buffer(0)
            self.pequenos[k] = shapely.clip_by_rect(self.grandes[kg], k[0] * L, k[1] * L, (k[2] + 1) * L, (k[3] + 1) * L).buffer(0)
        return self.pequenos[k]


class Vizinhos:
    """Retângulos das casas numa grade, para achar depressa as que estão perto."""

    def __init__(self, lado=25.0):
        self.lado, self.g, self.todos = lado, {}, []

    def _k(self, b):
        L = self.lado
        return [(i, k) for i in range(int(b[0] // L), int(b[2] // L) + 1) for k in range(int(b[1] // L), int(b[3] // L) + 1)]

    def poe(self, P):
        n = len(self.todos)
        self.todos.append(P)
        for k in self._k(P.bounds):
            self.g.setdefault(k, []).append(n)
        return n

    def perto(self, P, margem=0.0):
        x0, z0, x1, z1 = P.bounds
        b = (x0 - margem, z0 - margem, x1 + margem, z1 + margem)
        out = set()
        for k in self._k(b):
            for n in self.g.get(k, ()):
                q = self.todos[n].bounds
                if q[0] <= b[2] and q[2] >= b[0] and q[1] <= b[3] and q[3] >= b[1]:
                    out.add(n)
        return sorted(out)


def entradas(fachada, w, bits):
    """Onde ficam a porta e a garagem na fachada (v = posição ao longo dela, a partir do meio), como o jogo
    desenha: (v da porta, (v, largura) da garagem ou None)."""
    lado = 1 if bits & PORTA_DIREITA else -1
    hv = w / 2
    if fachada == 'casa':
        return (lado * w * 0.25 if w >= 4.2 else 0.0), None
    if fachada == 'garagem':
        gw = min(2.8, w - 1.6)
        gar = (lado * (hv - 0.4 - gw / 2), gw) if gw > 1.5 else None
        if w >= 5.5:
            return -lado * (hv - 1.3), gar
        return (gar[0] if gar else 0.0), gar
    if fachada == 'portao':
        gw = min(2.6, w * 0.45)
        return lado * (hv - 0.3 - gw / 2), None
    if fachada == 'comercio':
        return (lado * w / 4 if w >= 8 else 0.0), None
    if fachada == 'predio' and bits & LOJA_TERREO:
        n = max(1, int(w // 4))
        return -hv + (n // 2 + 0.5) * (w / n), None
    return 0.0, None


def aberturas(fachada, w, bits):
    """Todas as portas, portões e vitrines do térreo: lista de (v do meio, largura), como o jogo desenha."""
    if fachada == 'comercio':
        if w >= 8:
            return [(s * w / 4, min(3.2, w / 2 - 0.6)) for s in (-1, 1)]
        return [(0.0, min(3.6, w - 1.0))]
    if fachada == 'predio' and bits & LOJA_TERREO:
        n = max(1, int(w // 4))
        return [(-w / 2 + (i + 0.5) * w / n, min(3.2, w / n - 0.6)) for i in range(n)]
    if fachada in ('casa', 'garagem', 'portao', 'cega'):
        pv, gar = entradas(fachada, w, bits)
        larg = min(2.6, w * 0.45) if fachada == 'portao' else 0.9
        return [(pv, larg)] + ([gar] if gar else [])
    return [(0.0, w)]


def estilo_muro(l, sp, rng):
    """Muro da frente e das divisas de um lote: (frente, divisa), cada um (tipo, altura) ou None."""
    cl, tipo = sp.get('classe'), sp.get('tipo')
    if cl == 'popular':
        mat = 'tijolo' if rng.random() < 0.5 else 'reboco'
        alt = rng.uniform(1.7, 2.3)
        return (mat, max(1.9, alt)), ((mat, alt) if rng.random() < 0.9 else None)
    if cl == 'conjunto':
        est = sp.get('estado', 'original')
        if est == 'original':
            return (('reboco', 0.9) if rng.random() < 0.5 else None), ('reboco', 1.5)
        extras = sp.get('extras', [])
        return (('mureta_grade', 1.9) if 'grade_muro' in extras else ('reboco', rng.uniform(1.6, 2.0))), ('reboco', 1.8)
    if cl == 'media':
        m = sp.get('muro')
        f = {'baixo_grade': ('mureta_grade', 1.9), 'grade': ('grade', 1.9)}.get(m, ('reboco', rng.uniform(2.1, 2.5)))
        return f, ('reboco', 2.0)
    if cl == 'rica':
        m = sp.get('muro')
        f = {'grade_alta': ('mureta_grade', 2.5), 'vidro': ('mureta_grade', 2.2)}.get(m, ('reboco', rng.uniform(2.6, 3.0)))
        return f, ('reboco', 2.6)
    if tipo in ('casa_alpendre', 'venda', 'casa_farinha'):
        return ('cerca', 1.2), None
    if tipo in ('galpao', 'ferro_velho', 'ginasio'):
        return ('concreto', 2.5), ('concreto', 2.5)
    if tipo in ('reparticao', 'creche', 'igreja', 'veraneio', 'pousada'):
        return ('mureta_grade', 1.8), ('reboco', 2.0)
    if tipo in ('loja_terrea', 'sobrado_antigo', 'predio', 'oficina'):
        return ('reboco', 2.2), ('reboco', 2.2)
    return None, None


def fatia(Pl, u, vmin, vmax, vc):
    """Trecho da reta u = cte dentro do polígono (no referencial local): o que contém vc ou o maior."""
    g = Pl.intersection(LineString([(vmin - 1, u), (vmax + 1, u)]))
    segs = []
    for s in ([g] if g.geom_type == 'LineString' else getattr(g, 'geoms', [])):
        if s.geom_type != 'LineString' or s.is_empty:
            continue
        xs = [p[0] for p in s.coords]
        segs.append((min(xs), max(xs)))
    if not segs:
        return None
    for a, b in segs:
        if a <= vc <= b:
            return a, b
    return max(segs, key=lambda ab: ab[1] - ab[0])


def encaixa(P, ang, frente, recuo, w_alvo, d_alvo, w_min=2.8, d_min=3.5, lado=0.0, na_frente=False):
    """Maior retângulo virado para a rua dentro do lote P (com `na_frente`, bem atrás do ponto da frente,
    para os lotes tortos em que o meio do lote não olha para a rua).

    ang: direção do lote para a rua; frente: ponto da frente (na divisa com a calçada); recuo: da
    divisa até a fachada; w_alvo/d_alvo: largura (ao longo da rua) e fundo desejados; lado: -1/+1
    encosta a casa num dos lados do lote (0 = no meio). Devolve (x, z, w, d) ou None."""
    ux, uz = math.cos(ang), math.sin(ang)
    # referencial local: v ao longo da rua (eixo x), u da casa para a rua (eixo y)
    Pl = affinity.affine_transform(P, [-uz, ux, ux, uz, 0, 0])
    fv = -frente[0] * uz + frente[1] * ux
    fu = frente[0] * ux + frente[1] * uz
    vmin, umin, vmax, umax = Pl.bounds
    # a frente pode ter sido cortada (calçada, rotatória): começa onde o lote começa de fato
    g = Pl.intersection(LineString([(fv, umin - 1), (fv, umax + 1)]))
    if not g.is_empty:
        fu = min(fu, g.bounds[3])
    fundo_lote = fu - umin
    melhor = None
    for extra in (0.0, 1.0, 2.0, 3.5):
        u1 = fu - recuo - extra
        d = min(d_alvo, u1 - umin - 0.3)
        while d >= d_min:
            us = np.linspace(u1 - d + 0.05, u1 - 0.05, 5)
            a, b = -1e9, 1e9
            ok = True
            for u in us:
                f = fatia(Pl, u, vmin, vmax, fv)
                if f is None:
                    ok = False
                    break
                a, b = max(a, f[0]), min(b, f[1])
            if ok and b - a >= w_min:
                w = min(w_alvo, b - a)
                if na_frente:
                    cv = clamp(fv, a + w / 2, b - w / 2)
                elif lado < 0:
                    cv = a + w / 2
                elif lado > 0:
                    cv = b - w / 2
                else:
                    cv = clamp(fv, a + w / 2, b - w / 2) if w_alvo >= b - a - 0.01 else (a + b) / 2
                cand = (w * d, cv, u1 - d / 2, w, d)
                if melhor is None or cand[0] > melhor[0] * 1.15:
                    melhor = cand
                break
            d = d * 0.8 if d > d_min * 1.25 else d - 0.5
        if melhor and melhor[3] >= 0.85 * w_alvo:
            break
    if melhor is None:
        return None
    _, cv, cu, w, d = melhor
    return cu * ux - cv * uz, cu * uz + cv * ux, w, d, fundo_lote


def forma_casa(l, sp, kp, rng, P):
    """Medidas-alvo e aparência da casa de um lote, pela especificação."""
    cl = sp.get('classe')
    tipo = sp.get('tipo')
    W, D = l['largura'], l['fundo_m']
    rec_k = kp.get('recuo') if kp else None
    recuo = sp.get('recuo')
    if recuo is None:
        recuo = rng.uniform(*rec_k) if rec_k else 0.0
    andares = int(sp.get('andares') or 1)
    cor = sp.get('cor', '#e8e2d4')
    cor2 = sp.get('cor2', cor)
    tel = sp.get('telhado', 'laje')
    ter = sp.get('terreo', 'casa')
    acab = sp.get('acabamento', 'pintado')
    extras = set(sp.get('extras', []))
    f = dict(recuo=recuo, w=W, d=D * 0.7, lado=0.0, h_and=2.75, andares=andares, telhado='laje', rh=0.0,
             c1=cor, c2=cor2 if andares > 1 else cor, cr=rng.choice(LAJE), cd=rng.choice(PORTAS), fachada='casa',
             bits=0, arvore=None)
    if sp.get('portao_cor'):
        f['cd'] = sp['portao_cor']

    def telhado_casa(t, w, d):
        if t == 'laje' or t == 'caixote':
            f['telhado'] = 'laje' if t == 'laje' else 'platibanda'
            f['cr'] = rng.choice(LAJE)
            f['rh'] = 0.0 if t == 'laje' else 0.7
            if t == 'laje' and rng.random() < 0.7:
                f['bits'] |= CAIXA_DAGUA
        elif t == 'colonial':
            f['telhado'] = 'duas_aguas' if (cl in ('popular', 'conjunto') or rng.random() < 0.5) else 'duas_aguas_lado'
            f['cr'] = rng.choice(TERRACOTA)
            larg = w if f['telhado'] == 'duas_aguas' else d
            f['rh'] = clamp(0.32 * larg / 2, 0.6, 2.6)
        elif t == 'meia_agua':
            f['telhado'] = 'meia_agua'
            f['cr'] = rng.choice(FIBRO if (cl == 'popular' and rng.random() < 0.6) else TERRACOTA)
            f['rh'] = clamp(0.12 * d, 0.5, 1.6)
        elif t in ('quatro_aguas', 'neocolonial'):
            f['telhado'] = 'quatro_aguas'
            f['cr'] = rng.choice(TERRACOTA)
            f['rh'] = clamp(0.3 * min(w, d) / 2, 0.8, 2.8)
        elif t == 'platibanda':
            f['telhado'] = 'platibanda'
            f['cr'] = rng.choice(FIBRO)
            f['rh'] = 0.8

    if cl == 'popular':
        f['w'] = W
        f['d'] = clamp((D - recuo) * rng.uniform(0.62, 0.88), 4.5, 18.0)
        f['fachada'] = {'casa': 'casa', 'casa_garagem': 'garagem', 'comercio': 'comercio', 'portao': 'portao'}.get(ter, 'casa')
        if acab == 'tijolo':
            f['c1'] = f['c2'] = TIJOLO
        elif acab == 'meio':
            f['c2'] = TIJOLO
        elif andares >= 2 and rng.random() < 0.45:
            f['bits'] |= EMPENA
        telhado_casa(tel, f['w'], f['d'])
    elif cl == 'conjunto':
        est = sp.get('estado', 'original')
        if est == 'puxadinho':
            f['recuo'] = 0.3
        f['w'] = 6.0 if est in ('original', 'muro') else W - 0.6
        f['d'] = 7.5 if est in ('original', 'muro') else clamp((D - f['recuo']) * 0.7, 7.0, 14.0)
        f['fachada'] = {'puxadinho': 'comercio', 'garagem': 'garagem'}.get(est, 'casa')
        telhado_casa(tel, f['w'], f['d'])
    elif cl == 'media':
        f['h_and'] = 2.9
        f['w'] = W - 2.0 if W >= 9 else W - 1.2
        f['d'] = clamp((D - recuo) * 0.62, 7.0, 15.0)
        f['fachada'] = 'garagem'
        if acab == 'pedra':
            f['bits'] |= BASE_PEDRA
        telhado_casa(tel, f['w'], f['d'])
        if 'arvore' in extras:
            f['arvore'] = 'frente'
    elif cl == 'rica':
        f['h_and'] = 3.05
        if 'torre' in extras or andares >= 6:
            f['h_and'] = 2.9
            f['w'] = clamp(W - 6, 10, 24)
            f['d'] = clamp(D - recuo - 4, 10, 24)
            f['telhado'] = 'torre'
            f['rh'] = 2.6
            f['cr'] = rng.choice(LAJE)
            f['fachada'] = 'predio'
            f['bits'] |= JANELAS_LADO
        else:
            f['w'] = max(W * 0.6, W - 5)
            f['d'] = clamp((D - recuo) * 0.55, 9.0, 20.0)
            f['fachada'] = 'garagem'
            telhado_casa(tel, f['w'], f['d'])
        if acab == 'pedra':
            f['bits'] |= BASE_PEDRA
        if 'palmeira' in extras:
            f['arvore'] = 'palmeira'
    else:
        f['recuo'] = 0.0
        f['h_and'] = 3.2
        if tipo == 'loja_terrea':
            f['w'] = W
            f['d'] = clamp(D * 0.85, 6.0, 25.0)
            f['telhado'], f['rh'], f['cr'] = 'platibanda', 0.9, rng.choice(FIBRO)
            f['fachada'] = 'comercio' if andares == 1 or rng.random() < 0.6 else 'vitrine'
            f['bits'] |= LOJA_TERREO
        elif tipo == 'sobrado_antigo':
            f['h_and'] = 3.5
            f['w'] = W
            f['d'] = clamp(D * 0.8, 6.0, 22.0)
            f['telhado'], f['cr'] = 'duas_aguas_lado', rng.choice(TERRACOTA)
            f['rh'] = clamp(0.3 * f['d'] / 2, 1.0, 2.6)
            f['fachada'] = 'comercio'
            f['bits'] |= LOJA_TERREO
        elif tipo == 'predio':
            f['h_and'] = 3.0
            f['w'] = W if W < 14 else W - 1.0
            f['d'] = clamp(D * 0.75, 8.0, 22.0)
            f['telhado'], f['rh'], f['cr'] = 'torre', 2.4, rng.choice(LAJE)
            f['fachada'] = 'predio'
            f['bits'] |= LOJA_TERREO | CAIXA_DAGUA
        elif tipo == 'veraneio':
            f['recuo'] = 4.0
            f['w'], f['d'] = W - 3.0, clamp((D - 4) * 0.6, 7.0, 14.0)
            telhado_casa('quatro_aguas', f['w'], f['d'])
            f['h_and'] = 3.1
            f['arvore'] = 'coqueiro'
        elif tipo == 'pousada':
            f['recuo'] = 3.0
            f['h_and'] = 3.0
            f['w'], f['d'] = W - 2.0, clamp((D - 3) * 0.65, 8.0, 16.0)
            telhado_casa('quatro_aguas', f['w'], f['d'])
            f['fachada'] = 'predio'
            f['arvore'] = 'coqueiro'
        elif tipo == 'barraca':
            f['recuo'] = 2.0
            f['h_and'] = 2.6
            f['w'], f['d'] = min(W - 2.0, 7.0), min(D - 3.0, 6.0)
            f['telhado'], f['rh'], f['cr'] = 'palha', 1.6, rng.choice(PALHA)
            f['fachada'] = 'comercio'
        elif tipo == 'reparticao':
            f['recuo'] = 4.0
            f['h_and'] = 3.4
            f['w'], f['d'] = W - 4.0, clamp((D - 4) * 0.7, 8.0, 25.0)
            f['telhado'], f['rh'], f['cr'] = 'platibanda', 0.9, rng.choice(FIBRO)
            f['fachada'] = 'predio'
            f['c2'] = sp.get('faixa', f['c1'])
        elif tipo == 'creche':
            f['recuo'] = 3.0
            f['h_and'] = 3.4
            f['w'], f['d'] = W - 4.0, clamp((D - 3) * 0.7, 8.0, 20.0)
            f['telhado'], f['rh'], f['cr'] = 'platibanda', 0.8, rng.choice(FIBRO)
            f['arvore'] = 'frente'
        elif tipo == 'ginasio':
            f['recuo'] = 3.0
            f['h_and'] = 8.0
            f['andares'] = 1
            f['w'], f['d'] = W - 3.0, clamp(D * 0.75, 15.0, 35.0)
            f['telhado'], f['rh'], f['cr'] = 'arco', 3.0, rng.choice(METAL)
            f['fachada'] = 'galpao'
        elif tipo == 'igreja':
            f['recuo'] = 4.0
            f['h_and'] = 8.0
            f['andares'] = 1
            f['w'], f['d'] = min(W - 4.0, 14.0), clamp((D - 4) * 0.75, 12.0, 30.0)
            f['telhado'], f['cr'] = 'duas_aguas', rng.choice(TERRACOTA)
            f['rh'] = clamp(0.45 * f['w'] / 2, 1.5, 3.5)
            f['fachada'] = 'igreja'
        elif tipo == 'galpao':
            f['recuo'] = 5.0
            f['h_and'] = 7.5
            f['andares'] = 1
            f['w'], f['d'] = W - 3.0, clamp((D - 5) * 0.8, 10.0, 50.0)
            if rng.random() < 0.5:
                f['telhado'], f['rh'], f['cr'] = 'arco', clamp(0.18 * f['w'], 1.5, 4.0), rng.choice(METAL)
            else:
                f['telhado'], f['rh'], f['cr'] = 'duas_aguas_lado', clamp(0.15 * f['d'], 1.2, 3.0), rng.choice(FIBRO)
            f['fachada'] = 'galpao'
        elif tipo == 'oficina':
            f['recuo'] = 1.0
            f['h_and'] = 4.5
            f['andares'] = 1
            f['w'], f['d'] = W - 1.0, clamp(D * 0.7, 6.0, 20.0)
            f['telhado'], f['rh'], f['cr'] = 'meia_agua', 0.9, rng.choice(FIBRO)
            f['fachada'] = 'galpao'
        elif tipo == 'ferro_velho':
            f['h_and'] = 2.8
            f['andares'] = 1
            f['w'], f['d'] = min(W - 2.0, 8.0), 5.0
            f['recuo'] = max(0.0, D - 7.0)
            f['telhado'], f['rh'], f['cr'] = 'meia_agua', 0.5, rng.choice(FIBRO)
            f['fachada'] = 'cega'
        elif tipo in ('casa_alpendre', 'venda'):
            f['recuo'] = 6.0 if tipo == 'casa_alpendre' else 1.0
            f['h_and'] = 3.0
            f['w'], f['d'] = min(W - 3.0, 11.0), clamp(D - f['recuo'] - 3.0, 5.0, 9.0)
            f['telhado'], f['cr'] = 'duas_aguas_lado', rng.choice(TERRACOTA)
            f['rh'] = clamp(0.35 * f['d'] / 2, 1.0, 2.0)
            f['fachada'] = 'comercio' if tipo == 'venda' else 'casa'
            f['arvore'] = 'quintal'
        elif tipo == 'casa_farinha':
            f['recuo'] = 6.0
            f['h_and'] = 3.2
            f['w'], f['d'] = min(W - 4.0, 9.0), clamp(D - 9.0, 5.0, 8.0)
            f['telhado'], f['cr'] = 'quatro_aguas', rng.choice(PALHA)
            f['rh'] = 1.6
            f['fachada'] = 'cega'
        else:
            f['w'], f['d'] = W - 1.0, D * 0.7
            telhado_casa(tel if tel in ('laje', 'colonial', 'meia_agua', 'quatro_aguas', 'platibanda') else 'laje',
                         f['w'], f['d'])
    if f['bits'] & LOJA_TERREO and f['andares'] == 1:
        f['bits'] &= ~LOJA_TERREO
    return f




# serviços com muro em volta: (tipo, altura)
MURO_SERVICO = {'escola': ('reboco', 2.2), 'fabrica': ('concreto', 2.6), 'deposito': ('concreto', 2.4),
                'hospital': ('mureta_grade', 1.9), 'ubs': ('mureta_grade', 1.7), 'material': ('concreto', 2.4)}


def tem_saida(i, porta, ang, casas_poly, chega, alcance=60.0):
    """Da porta sai um corredor reto de PASSAGEM metros que chega na rua sem bater em outra casa?"""
    ux, uz = math.cos(ang), math.sin(ang)
    raio = LineString([(porta[0] + ux * 0.05, porta[1] + uz * 0.05), (porta[0] + ux * alcance, porta[1] + uz * alcance)])
    g = raio.intersection(chega.perto(raio))
    if g.is_empty:
        return False
    dist = Point(raio.coords[0]).distance(g)
    if dist < 0.02:
        return True
    corredor = substring(raio, 0, dist).buffer(PASSAGEM / 2, cap_style='flat')
    return not any(j != i and casas_poly.todos[j].intersection(corredor).area > 0.02 for j in casas_poly.perto(corredor))


def levanta_muros(lotes, casas_poly, na_rua, bloco, dmr, cores, Gf, PASSO):
    """Muros na frente e nas divisas dos lotes, onde não há parede de casa: cada divisa sai uma vez só.
    Na frente entra um portão em frente à porta (e outro na garagem). Cada quarteirão é uma conta à parte:
    eles são divididos entre os processadores e gravados na ordem, então o resultado é sempre o mesmo."""
    por_quadra = {}
    for item in lotes:
        por_quadra.setdefault(item[0], []).append(item)
    grupos = [itens for _, itens in sorted(por_quadra.items())]
    n_proc = min(4, os.cpu_count() or 1)
    if n_proc > 1:
        # os processos filhos herdam a geometria já pronta, sem copiar nada pela fila
        _MUROS.update(grupos=grupos, casas=casas_poly, rua=na_rua, Gf=Gf, passo=PASSO)
        with multiprocessing.get_context('fork').Pool(n_proc) as pool:
            partes = pool.map(_muros_do_grupo, range(len(grupos)), chunksize=4)
        _MUROS.clear()
    else:
        partes = [muros_da_quadra(itens, casas_poly, na_rua, Gf, PASSO) for itens in grupos]
    n_muros = n_portoes = 0
    metros = 0.0
    for x0, z0, x1, z1, alt, cor, tipo in (m for p in partes for m in p):
        k, b, ox, oz = bloco((x0 + x1) / 2, (z0 + z1) / 2)
        b['muros'] += [dmr(x0, ox), dmr(z0, oz), dmr(x1, ox), dmr(z1, oz), int(round(alt * 10)), cores(cor), MUROS.index(tipo)]
        n_muros += 1
        n_portoes += tipo in ('portao', 'portao_garagem')
        metros += math.hypot(x1 - x0, z1 - z0)
    return n_muros, n_portoes, metros


_MUROS = {}


def _muros_do_grupo(i):
    m = _MUROS
    return muros_da_quadra(m['grupos'][i], m['casas'], m['rua'], m['Gf'], m['passo'])


def muros_da_quadra(itens, casas_poly, na_rua, Gf, PASSO):
    """Lista de (x0, z0, x1, z1, altura, cor, tipo) dos muros de um quarteirão."""
    saida = []

    def grava(*m):
        saida.append(m)

    def trechos(g):
        """Pedaços retos de uma linha, sem os toquinhos."""
        for s in linhas_de(shapely.line_merge(g) if g.geom_type == 'MultiLineString' else g):
            pts = list(s.simplify(0.22).coords)
            for (x0, z0), (x1, z1) in zip(pts[:-1], pts[1:]):
                if math.hypot(x1 - x0, z1 - z0) >= 0.6:
                    yield x0, z0, x1, z1

    def muro(g, tipo, alt, cor):
        for x0, z0, x1, z1 in trechos(g):
            L = math.hypot(x1 - x0, z1 - z0)
            h = altura_tri(Gf, PASSO, [x0, x1], [z0, z1])
            dh = abs(float(h[1] - h[0]))
            # na ladeira o muro desce em degraus
            n = max(1, min(int(L / 1.8), math.ceil(dh / 0.45))) if dh > 0.45 else 1
            if tipo == 'cerca':
                n = max(n, 1)
            for k in range(n):
                a, b = k / n, (k + 1) / n
                grava(x0 + (x1 - x0) * a, z0 + (z1 - z0) * a, x0 + (x1 - x0) * b, z0 + (z1 - z0) * b, alt, cor, tipo)

    feito = []
    aberto = nucleo.passagens()
    for _, P, n, l, sp, casa in itens:
        rng = random.Random(51000 + l['id'])
        if sp.get('classe') == 'servico':
            est_f = est_d = sp['muro']
        else:
            est_f, est_d = estilo_muro(l, sp, rng)
        if est_f is None and est_d is None:
            continue
        cor = rng.choice(CORES_MURO + ([sp['cor']] * 3 if sp.get('cor') else []))
        if sp.get('cor_muro') and sp['cor_muro'] != 'sem_muro':
            cor = sp['cor_muro']
        if (est_f or est_d)[0] == 'concreto':
            cor = '#bdb9ae'
        cor_p = sp.get('portao_cor') or rng.choice(PORTAS)
        contorno = P.exterior.difference(aberto) if P.intersects(aberto) else P.exterior
        perto = [casas_poly.todos[j] for j in casas_poly.perto(P, 1.0)]
        coberto = unary_union([q.buffer(0.42, join_style='mitre') for q in perto]) if perto else None
        rua = na_rua.perto(P)
        frente = contorno.intersection(rua)
        divisa = contorno.difference(rua)
        if coberto is not None:
            frente = frente.difference(coberto)
            divisa = divisa.difference(coberto)
        if est_f is not None and not frente.is_empty:
            tipo, alt = est_f
            vaos = []
            if casa is not None:
                ux, uz = math.cos(casa['ang']), math.sin(casa['ang'])
                vx, vz = -uz, ux
                bocas = [(casa['pv'], 1.3, 'portao')]
                if casa['gar']:
                    bocas.append((casa['gar'][0], casa['gar'][1] + 0.3, 'portao_garagem'))
                    if abs(casa['gar'][0] - casa['pv']) < casa['gar'][1] / 2 + 1.0:
                        bocas = bocas[1:]
                if sp.get('classe') == 'servico':
                    bocas = [(casa['pv'], 4.0, 'livre')]
                for v, larg, qual in bocas:
                    o = (casa['x'] + ux * casa['d'] / 2 + vx * v, casa['z'] + uz * casa['d'] / 2 + vz * v)
                    raio = LineString([o, (o[0] + ux * 40, o[1] + uz * 40)])
                    g = raio.intersection(contorno.intersection(rua))
                    if g.is_empty:
                        continue
                    q = min((Point(c) for h in ([g] if not hasattr(g, 'geoms') else g.geoms) for c in h.coords),
                            key=lambda c: c.distance(Point(o)))
                    if q.distance(Point(o)) < 0.6:
                        continue          # a fachada já está na calçada
                    vaos.append((q, larg, qual))
            for q, larg, qual in vaos:
                disco = q.buffer(larg / 2)
                corte = frente.intersection(disco)
                if corte.is_empty:
                    continue
                pts = [c for h in linhas_de(corte) for c in h.coords]
                a, b = max(((p, r) for p in pts for r in pts), key=lambda t: math.dist(*t))
                frente = frente.difference(disco)
                if qual != 'livre' and math.dist(a, b) > 0.7:
                    grava(*a, *b, min(alt, 2.2) if qual == 'portao' else min(max(alt, 1.9), 2.3), cor_p, qual)
            muro(frente, tipo, alt, cor)
            feito += [h.buffer(0.35, cap_style='flat') for h in linhas_de(frente)]
        if est_d is not None and not divisa.is_empty:
            viz = [h for h in feito if h.intersects(P)]
            if viz:
                divisa = divisa.difference(unary_union(viz))
            muro(divisa, est_d[0], est_d[1], cor)
            # uma divisa a menos de 1,3 m de outra não precisa de muro próprio
            feito += [h.buffer(1.3, cap_style='flat') for h in linhas_de(divisa)]
    return saida


def linhas_de(g):
    if g.is_empty:
        return []
    if g.geom_type in ('LineString', 'LinearRing'):
        return [LineString(g.coords)]
    return [s for h in getattr(g, 'geoms', []) for s in linhas_de(h)]


def monta(c, ctx):
    """Casas, árvores, postes, fios e muros de cada bloco. ctx traz a geometria já pronta do jogo.py."""
    BLOCO, PASSO, Gf = ctx['BLOCO'], ctx['PASSO'], ctx['Gf']
    vias, rot_geo = ctx['vias'], ctx['rot_geo']
    kits, kit_de = ctx['kits'], ctx['kit_de']
    kits_predio = c['kits_predio']
    cores = Tabela()
    blocos = {}

    def bloco(x, z):
        k = f'{int(x // BLOCO)},{int(z // BLOCO)}'
        if k not in blocos:
            blocos[k] = dict(casas=[], arvores=[], postes=[], fios=[], muros=[])
        return k, blocos[k], int(x // BLOCO) * BLOCO, int(z // BLOCO) * BLOCO

    def dmr(v, o):
        return int(round((v - o) * 10))

    # ------------------------------------------------------------ onde não pode ter nada
    discos = [Point(r['c']).buffer(r['ro'] + r['sw'] + 1.5, quad_segs=24) for r in rot_geo]
    cabeceiras = []
    for pt in ctx['pontes']:
        e = pt['e']
        L = e['line'].length
        cabeceiras.append(substring(e['line'], max(0.0, pt['s0'] - 8.0), min(L, pt['s1'] + 8.0))
                          .buffer(pt['hw'] + 3.0, cap_style='flat'))
    corredores = [r['line'].buffer(r['largura'] / 2 + 2.0) for r in ctx['rios']]
    agua = unary_union([ctx['agua'], ctx['mar']] + corredores)
    proibido = unary_union(discos + cabeceiras + [agua, ctx['zona'].buffer(1.0), lagoa.area_restaurante(), lagoa.estrados()])
    rua = ctx['calcado'].buffer(0.3)
    zona_livre = ctx['zona'].buffer(0.02, join_style='mitre')      # a casa encosta na calçada do protótipo
    tira = Recorte(unary_union(discos + cabeceiras + [agua, zona_livre, rua]))
    # a rua com a calçada e um pouco mais: o que está nela, no contorno de um lote, é a frente dele
    na_rua = Recorte(unary_union([e['line'].buffer(e['w'] / 2 + 0.75, cap_style='flat') for e in vias] +
                                 [d.buffer(0.3) for d in discos] + [ctx['calcado'].buffer(0.75), ctx['zona'].buffer(0.4)]))
    pista = Recorte(unary_union([ctx['pistas'], ctx['cruz']]))
    chega = Recorte(unary_union([ctx['calcado'].buffer(0.35), ctx['zona'].buffer(0.1)] +
                                [e['line'].buffer(e['w'] / 2 + 0.1, cap_style='flat') for e in vias]))

    # ------------------------------------------------------------ casas dos lotes
    servicos = c['servicos']
    lotes_serv = {}
    n_casas = n_pulados = n_cortados = 0
    casas_poly = Vizinhos()
    portas = []           # (nº da casa, porta (x, z), direção)
    lotes_muro = []       # (quadra, lote recortado, nº da casa ou None, estilo, ...) para levantar os muros
    n_ajustadas = 0
    arvores_lote = []     # (x, z, espécie, altura)

    def grava_casa(x, z, ang, w, d, f, rng, cx=None):
        nonlocal n_casas
        ux, uz = math.cos(ang), math.sin(ang)
        vx, vz = -uz, ux
        # cantos e meios: piso na altura da frente (calçada) e base no ponto mais baixo embaixo da casa
        fr = [(x + ux * d / 2 + vx * s * w / 2, z + uz * d / 2 + vz * s * w / 2) for s in (-1, 0, 1)]
        fr = [(px + ux * 0.4, pz + uz * 0.4) for px, pz in fr]
        tudo = [(x + ux * a * d / 2 + vx * b * w / 2, z + uz * a * d / 2 + vz * b * w / 2)
                for a in (-1, 0, 1) for b in (-1, 0, 1)]
        hf = altura_tri(Gf, PASSO, [p[0] for p in fr], [p[1] for p in fr])
        ht = altura_tri(Gf, PASSO, [p[0] for p in tudo], [p[1] for p in tudo])
        # as entradas dão no nível da rua: o piso é o do chão na frente delas, e não o do canto mais alto
        # da fachada (senão, na ladeira, a porta ficava no alto de uma escada que avançava na pista)
        vs = [v + s * larg / 2 for v, larg in aberturas(f['fachada'], w, f['bits']) for s in (-1, 0, 1)]
        pe = [(x + ux * (d / 2 + 0.4) + vx * v, z + uz * (d / 2 + 0.4) + vz * v) for v in vs]
        he = altura_tri(Gf, PASSO, [p[0] for p in pe], [p[1] for p in pe])
        degrau = f.get('degrau', 0.2)
        if any(pista.toca(Point(p)) for p in pe):
            degrau = min(degrau, SOLEIRA)
        piso = max(float(he.max()) + degrau, float(hf.max()) + degrau - ENTERRA.get(f['fachada'], 0.0))
        base = min(float(ht.min()), piso) - 0.35
        alt = f['andares'] * f['h_and'] + (0.8 if f['telhado'] == 'platibanda' else 0.0)
        k, b, ox, oz = bloco(x, z)
        sem = rng.randrange(1000)
        b['casas'] += [dmr(x, ox), dmr(z, oz), int(round(ang * 1000)), int(round(w * 10)), int(round(d * 10)),
                       int(round(piso * 100)), int(round(base * 100)), int(round(alt * 100)),
                       TELHADOS.index(f['telhado']), int(round(f['rh'] * 100)), cores(f['c1']), cores(f['c2']),
                       cores(f['cr']), cores(f['cd']), FACHADAS.index(f['fachada']), f['andares'], f['bits'], sem]
        n_casas += 1
        n = casas_poly.poe(planta_casa(x, z, ang, w, d))
        pv, gar = entradas(f['fachada'], w, f['bits'])
        portas.append((n, (x + ux * d / 2 + vx * pv, z + uz * d / 2 + vz * pv), ang))
        return n, pv, gar

    def planta_casa(x, z, ang, w, d):
        ux, uz = math.cos(ang), math.sin(ang)
        vx, vz = -uz, ux
        return Polygon([(x + ux * a * d / 2 + vx * bb * w / 2, z + uz * a * d / 2 + vz * bb * w / 2)
                        for a, bb in ((1, 1), (1, -1), (-1, -1), (-1, 1))])

    def sai_do_lote(P, x, z, w, d, ang, fachada, bits):
        """O caminho da porta até a rua passa só pelo próprio lote (e pela rua)?"""
        ux, uz = math.cos(ang), math.sin(ang)
        pv = entradas(fachada, w, bits)[0]
        px, pz = x + ux * (d / 2 + 0.05) - uz * pv, z + uz * (d / 2 + 0.05) + ux * pv
        raio = LineString([(px, pz), (px + ux * 60, pz + uz * 60)])
        g = raio.intersection(chega.perto(raio))
        if g.is_empty:
            return False
        dist = Point(px, pz).distance(g)
        if dist < 0.02:
            return True
        corredor = substring(raio, 0, dist).buffer(PASSAGEM / 2, cap_style='flat')
        return corredor.difference(P.buffer(0.4)).area < 0.25

    def sem_sobrepor(x, z, ang, w, d):
        """Encolhe a casa até ela não pisar em nenhuma outra: tira dos fundos ou de um dos lados, o que
        perder menos área. Devolve (x, z, w, d) ou None se ela não couber."""
        ux, uz = math.cos(ang), math.sin(ang)
        vx, vz = -uz, ux
        for _ in range(40):
            H = planta_casa(x, z, ang, w, d)
            pisa = [casas_poly.todos[n] for n in casas_poly.perto(H)]
            pisa = [q.intersection(H) for q in pisa if q.intersects(H)]
            pisa = [q for q in pisa if q.area > 0.02]
            if not pisa:
                return (x, z, w, d) if w >= 2.8 and d >= 3.5 else None
            q = max(pisa, key=lambda q: q.area)
            us = [(px - x) * ux + (pz - z) * uz for px, pz in maior(q).exterior.coords]
            vs = [(px - x) * vx + (pz - z) * vz for px, pz in maior(q).exterior.coords]
            ops = [(w * (max(us) + d / 2), 'fundo', max(us) + d / 2), (d * (max(vs) + w / 2), 'esq', max(vs) + w / 2),
                   (d * (w / 2 - min(vs)), 'dir', w / 2 - min(vs))]
            _, qual, t = min(ops)
            t = max(t, 0.0) + 0.05
            if qual == 'fundo':
                d -= t
                x, z = x + ux * t / 2, z + uz * t / 2
            else:
                w -= t
                k = 1 if qual == 'esq' else -1
                x, z = x + vx * t / 2 * k, z + vz * t / 2 * k
            if w < 2.8 or d < 3.5:
                return None
        return None

    for l in c['lotes']:
        sp = l['predio']
        if 'servico' in l:
            lotes_serv.setdefault(l['servico'], []).append(l)
            if 'modelo' in sp or servicos[l['servico']]['tipo'] in ABERTOS:
                continue
        if 'modelo' in sp:
            continue
        P0 = Polygon(l['contorno'])
        if not P0.is_valid:
            P0 = P0.buffer(0)
        P = maior(P0.difference(tira.perto(P0))) if tira.toca(P0) else P0
        if P is None or P.area < 0.4 * P0.area or P.area < 25:
            n_pulados += 1
            if P is not None and P.area > 6:
                lotes_muro.append((l['quadra'], P, None, l, sp, None))
            continue
        if P.area < 0.98 * P0.area:
            n_cortados += 1
        rng = random.Random(sp.get('semente', l['id']))
        ang = l['dir']
        frente = l['frente']
        if ang is None:
            # casa de fundo: frente para o lado da rua do lote
            via = ctx['via_por_id'].get(l['via'])
            cpt = P.centroid
            if via is not None:
                q = via.interpolate(via.project(cpt))
                ang = math.atan2(q.y - cpt.y, q.x - cpt.x)
            else:
                ang = 0.0
            ux, uz = math.cos(ang), math.sin(ang)
            us = [(px - cpt.x) * ux + (pz - cpt.y) * uz for px, pz in P.exterior.coords]
            frente = (cpt.x + ux * max(us), cpt.y + uz * max(us))
        kp = kits_predio.get(l['regiao'], {})
        f = forma_casa(l, sp, kp, rng, P)
        if l.get('casa_de_fundo'):
            # casa de beco: a porta dá no beco, às vezes com um quintalzinho na frente
            f['recuo'] = 0.0 if rng.random() < 0.6 else rng.uniform(1.0, 2.0)
        kr = kits.get(l['regiao'])
        if kr and kr.get('calcada') == 'alta':
            f['degrau'] = 0.35
        if 'degrau' in l:
            f['degrau'] = l['degrau']
        # o maior retângulo que cabe; se a porta dele não tiver por onde sair, outro mais para a frente do
        # lote, menor ou com menos recuo; se nenhum servir, o lote fica como terreno murado
        r = None
        recuo = f['recuo']
        for k, (na_frente, corta, rec) in enumerate(TENTATIVAS):
            if rec < 1 and recuo * rec > recuo - 0.4:
                continue
            f['recuo'] = recuo * rec
            q = encaixa(P, ang, frente, f['recuo'], f['w'] * corta, f['d'], lado=f['lado'], na_frente=na_frente)
            if q is None:
                continue
            certa = sem_sobrepor(*q[:2], ang, *q[2:4])
            if certa is None:
                continue
            lado_p = (int(certa[0] * 10) * 7919 + int(certa[1] * 10)) >> 3 & 1
            # na ladeira a porta fica do lado de cima
            ux, uz = math.cos(ang), math.sin(ang)
            hx = [(certa[0] + ux * (certa[3] / 2 + 0.4) - uz * s * certa[2] * 0.3,
                   certa[1] + uz * (certa[3] / 2 + 0.4) + ux * s * certa[2] * 0.3) for s in (-1, 1)]
            h_esq, h_dir = altura_tri(Gf, PASSO, [p[0] for p in hx], [p[1] for p in hx])
            if abs(h_dir - h_esq) > 0.12:
                lado_p = int(h_dir > h_esq)
            for bit in (lado_p, 1 - lado_p):
                bits = (f['bits'] & ~PORTA_DIREITA) | (PORTA_DIREITA if bit else 0)
                if sai_do_lote(P, *certa, ang, f['fachada'], bits):
                    r = certa + (q[4],)
                    f['bits'] = bits
                    break
            if r:
                n_ajustadas += k > 0 or certa != q[:4]
                break
        if r is None:
            n_pulados += 1
            lotes_muro.append((l['quadra'], P, None, l, sp, None))
            continue
        x, z, w, d, fundo = r
        n, pv, gar = grava_casa(x, z, ang, w, d, f, rng)
        lotes_muro.append((l['quadra'], P, n, l, sp, dict(x=x, z=z, ang=ang, w=w, d=d, pv=pv, gar=gar, f=f)))
        # árvore no quintal ou na frente
        ux, uz = math.cos(ang), math.sin(ang)
        vx, vz = -uz, ux
        if f['arvore'] in ('frente', 'palmeira', 'coqueiro') and f['recuo'] >= 2.5:
            s = rng.choice((-1, 1))
            px = x + ux * (d / 2 + f['recuo'] / 2) + vx * s * w * 0.3
            pz = z + uz * (d / 2 + f['recuo'] / 2) + vz * s * w * 0.3
            esp = {'palmeira': 'palmeira_imperial', 'coqueiro': 'coqueiro'}.get(f['arvore'],
                                                                               rng.choice(['oiti', 'ipe_amarelo', 'ipe_rosa', 'mangueira']))
            arvores_lote.append((px, pz, esp, rng.uniform(*ALTURA_ESPECIE[esp]) * 0.8))
        sobra = fundo - f['recuo'] - d
        if sobra >= 3.0 and (rng.random() < 0.3 or f['arvore'] == 'quintal'):
            px = x - ux * (d / 2 + sobra / 2) + vx * rng.uniform(-0.3, 0.3) * w
            pz = z - uz * (d / 2 + sobra / 2) + vz * rng.uniform(-0.3, 0.3) * w
            esp = rng.choice(['cajueiro', 'mangueira', 'bananeira', 'bananeira', 'coqueiro'])
            arvores_lote.append((px, pz, esp, rng.uniform(*ALTURA_ESPECIE[esp]) * 0.85))

    # ------------------------------------------------------------ serviços feitos à mão
    n_serv = 0
    for j, ls in lotes_serv.items():
        sv = servicos[j]
        modelo = next((l['predio']['modelo'] for l in ls if 'modelo' in l['predio']), None)
        if sv.get('prototipo') or modelo == 'prototipo':
            continue
        tipo = modelo or sv['tipo']
        if 'contorno' in sv and sv['contorno']:
            P0 = unary_union([poli(p) for p in sv['contorno']]) if isinstance(sv['contorno'][0], dict) else poli(sv['contorno'])
        else:
            P0 = unary_union([Polygon(l['contorno']) for l in ls])
        if not P0.is_valid:
            P0 = P0.buffer(0)
        P = maior(P0.difference(tira.perto(P0))) if tira.toca(P0) else maior(P0)
        if P is None or P.area < 30:
            continue
        rng = random.Random(7000 + j)
        if tipo == 'cemiterio':
            k, b, ox, oz = bloco(P.centroid.x, P.centroid.y)
            anel = list(P.buffer(-0.5).exterior.coords) if not P.buffer(-0.5).is_empty else list(P.exterior.coords)
            for (x0, z0), (x1, z1) in zip(anel[:-1], anel[1:]):
                b['muros'] += [dmr(x0, ox), dmr(z0, oz), dmr(x1, ox), dmr(z1, oz), 22, cores('#efeee8'), 0]
            continue
        if tipo in ABERTOS or tipo not in MODELOS:
            continue
        m = MODELOS[tipo]
        # frente: o lote do serviço mais perto do ponto dele
        l0 = min(ls, key=lambda l: math.dist(l['frente'], sv['pos']))
        ang = l0['dir'] if l0['dir'] is not None else 0.0
        ux, uz = math.cos(ang), math.sin(ang)
        Pl = affinity.affine_transform(P, [-uz, ux, ux, uz, 0, 0])
        vmin, umin, vmax, umax = Pl.bounds
        largura, fundo = vmax - vmin, umax - umin
        cvl = (vmin + vmax) / 2
        frente = (umax * ux - cvl * uz, umax * uz + cvl * ux)
        margem = clamp(0.12 * min(largura, fundo), 1.5, 6.0)
        f = dict(recuo=margem, andares=m['andares'], h_and=m['h'] / m['andares'], telhado=m['telhado'],
                 rh={'duas_aguas': clamp(0.4 * largura / 4, 1.5, 3.5), 'meia_agua': 1.2, 'arco': 3.0,
                     'torre': 2.6, 'cobertura': 0.5, 'quatro_aguas': 1.4}.get(m['telhado'], 0.9 if m['telhado'] == 'platibanda' else 0.0),
                 c1=m['cores'][0], c2=m['cores'][0], cr={'duas_aguas': TERRACOTA[0], 'quatro_aguas': TERRACOTA[2],
                                                         'arco': METAL[0], 'cobertura': m['cores'][1]}.get(m['telhado'], LAJE[0]),
                 cd=m['cores'][1], fachada=m['fachada'], bits=JANELAS_LADO if m['fachada'] == 'predio' else 0)
        if m['telhado'] == 'platibanda':
            f['h_and'] = (m['h'] - 0.8) / m['andares']
        r = encaixa(P, ang, frente, margem, largura - 2 * margem, fundo - 2 * margem, w_min=4.0, d_min=4.0)
        if r is None:
            continue
        certa = sem_sobrepor(*r[:2], ang, *r[2:4])
        if certa is None:
            print(f'  aviso: {sv["nome"]} ficou sem prédio (não coube)')
            continue
        x, z, w, d = certa
        n, pv, gar = grava_casa(x, z, ang, w, d, f, rng)
        if tipo in MURO_SERVICO:
            lotes_muro.append((l0['quadra'], P, n, l0, dict(classe='servico', muro=MURO_SERVICO[tipo]),
                               dict(x=x, z=z, ang=ang, w=w, d=d, pv=pv, gar=gar, f=f)))
        n_serv += 1

    casas_u = unary_union(casas_poly.todos)
    shapely.prepare(casas_u)

    # ------------------------------------------------------------ muros, grades e portões
    n_muros, n_portoes, m_muros = levanta_muros(lotes_muro, casas_poly, na_rua, bloco, dmr, cores, Gf, PASSO)
    # conferência: nenhuma casa em cima de rua, calçada, rotatória, cabeceira de ponte ou água
    invade = {}
    for nome, area in (('rua/calçada', ctx['calcado']), ('rotatória', unary_union(discos)),
                       ('ponte', unary_union(cabeceiras) if cabeceiras else None), ('água', agua)):
        if area is None:
            continue
        area = Recorte(area)
        n = sum(1 for q in casas_poly.todos if area.toca(q) and area.perto(q).intersection(q).area > 0.25)
        if n:
            invade[nome] = n
    # conferência: nenhuma casa em cima de outra
    pares = 0
    for i, q in enumerate(casas_poly.todos):
        pares += sum(1 for j in casas_poly.perto(q) if j > i and q.intersects(casas_poly.todos[j])
                     and q.intersection(casas_poly.todos[j]).area > 0.05)
    # conferência: nenhum muro dentro da pista dos carros
    na_pista = []
    for k, b in blocos.items():
        ox, oz = (int(q) * BLOCO for q in k.split(','))
        ms = b['muros']
        for i in range(0, len(ms), 7):
            m = LineString([(ox + ms[i] / 10, oz + ms[i + 1] / 10), (ox + ms[i + 2] / 10, oz + ms[i + 3] / 10)])
            if m.length and pista.toca(m):
                na_pista.append((m.intersection(pista.perto(m)).length, m, MUROS[ms[i + 6]]))
    print('  muros na pista:', len(na_pista) or 'nenhum')
    for L, m, t in sorted(na_pista, key=lambda q: -q[0])[:20]:
        q = m.centroid
        print(f'    {t} com {L:.1f} de {m.length:.1f} m na pista em x {q.x - 800:.1f}, z {q.y - 853.4:.1f} (jogo)')
    # conferência: da porta de cada casa sai um caminho livre até a rua, a calçada ou o beco
    sem_saida = [i for i, porta, ang in portas if not tem_saida(i, porta, ang, casas_poly, chega)]

    # ------------------------------------------------------------ árvores e postes nas ruas
    ocupado = {}

    def livre(x, z, r):
        cx, cz = int(x // 6), int(z // 6)
        for i in range(cx - 1, cx + 2):
            for k in range(cz - 1, cz + 2):
                for (px, pz, pr) in ocupado.get((i, k), ()):
                    if math.hypot(px - x, pz - z) < max(r, pr):
                        return False
        return True

    def ocupa(x, z, r):
        ocupado.setdefault((int(x // 6), int(z // 6)), []).append((x, z, r))

    calc = ctx['calc']
    shapely.prepare(calc)
    calc_folga = calc.buffer(0.6)
    shapely.prepare(calc_folga)
    cruz_b = ctx['cruz'].buffer(1.5)
    pistas_b = ctx['pistas'].buffer(0.35)
    bloqueio = unary_union([proibido, cruz_b, pistas_b, ctx['ilhas']])
    shapely.prepare(bloqueio)
    # nenhuma árvore no caminho de quem anda a pé: becos, trilhas e o calçadão da lagoa
    a_pe = unary_union([e['line'].buffer((e['w'] if e['v']['tipo'] == 'calcadao' else e['cw']) / 2 + 0.6) for e in vias
                        if e['v']['tipo'] in ctx['PEDESTRE'] and (e['v']['tipo'] != 'calcadao' or e['rid'] == 'lagoa')])
    shapely.prepare(a_pe)
    lotes_u = unary_union([Polygon(l['contorno']).buffer(0) for l in c['lotes']])
    shapely.prepare(lotes_u)

    def ponto(line, s, desloc, lado):
        """Ponto a `desloc` m do eixo na posição s (lado +1 = esquerda) e a direção da via ali."""
        L = line.length
        s = clamp(s, 0.0, L)
        p = line.interpolate(s)
        a = line.interpolate(max(0.0, s - 1.0))
        b = line.interpolate(min(L, s + 1.0))
        tx, tz = b.x - a.x, b.y - a.y
        n = math.hypot(tx, tz) or 1.0
        tx, tz = tx / n, tz / n
        return p.x - tz * desloc * lado, p.y + tx * desloc * lado, tx, tz

    def posicoes(line, passo, rng):
        L = line.length
        s = rng.uniform(0.3, 1.0) * passo()
        out = []
        while s < L - 2:
            out.append(s)
            s += passo()
        return out

    n_postes = n_arv = n_fios = n_sem_lugar = 0
    # postes primeiro (ficam no meio-fio, um de cada vez)
    for e in vias:
        tv = e['v']['tipo']
        if tv in ctx['PEDESTRE'] or e['line'].length < 25:
            continue
        kit = e['kit']
        tipo_p = kit.get('poste', 'concreto')
        if tipo_p not in POSTES:
            tipo_p = 'concreto'
        tipo_f = kit.get('fios', 'normal')
        rng = random.Random(zlib.crc32(e['v']['id'].encode()))
        lados = (1, -1) if tv in AVENIDAS else (rng.choice((1, -1)),)
        a, bb = ESPACO_POSTE[tipo_p]
        desloc = e['cw'] / 2 + (0.6 if e['calcada'] else 1.0)
        for lado in lados:
            corrente = []
            L = e['line'].length
            for s0 in posicoes(e['line'], lambda: rng.uniform(a, bb), rng):
                # se cair num cruzamento (ou outro lugar proibido), anda até 12 m para um lado ou outro
                achou = None
                for ds in (0, 4, -4, 8, -8, 12, -12):
                    if not 1.0 < s0 + ds < L - 1.0:
                        continue
                    x, z, tx, tz = ponto(e['line'], s0 + ds, desloc, lado)
                    if shapely.contains_xy(bloqueio, x, z) or shapely.contains_xy(casas_u, x, z):
                        continue
                    if e['calcada'] and not shapely.contains_xy(calc, x, z):
                        continue
                    if not livre(x, z, 4.0):
                        continue
                    achou = (x, z, tx, tz)
                    break
                if achou is None:
                    n_sem_lugar += 1
                    corrente.append(None)
                    continue
                x, z, tx, tz = achou
                ocupa(x, z, 4.0)
                # o braço aponta para a rua (para o eixo)
                ang = math.atan2(-tx * lado, tz * lado)
                k, b, ox, oz = bloco(x, z)
                b['postes'] += [dmr(x, ox), dmr(z, oz), int(round(ang * 1000)), POSTES.index(tipo_p)]
                n_postes += 1
                corrente.append((x, z))
            if tipo_f == 'nenhum':
                continue
            for p, q in zip(corrente[:-1], corrente[1:]):
                if p is None or q is None or math.dist(p, q) > 55:
                    continue
                k, b, ox, oz = bloco(p[0], p[1])
                b['fios'] += [dmr(p[0], ox), dmr(p[1], oz), dmr(q[0], ox), dmr(q[1], oz), FIOS.index(tipo_f)]
                n_fios += 1

    # o trecho do jogo (avenida, Rua do Calçamento, praça): lugares marcados à mão no nucleo.py
    jx, jz = nucleo.OX, nucleo.OZ
    for _nome, ang, lugares in nucleo.POSTES:
        for i, (px, pz) in enumerate(lugares):
            x, z = px + jx, pz + jz
            ocupa(x, z, 4.0)
            k, b, ox, oz = bloco(x, z)
            tipo_p = 'concreto_trafo' if i % 4 == 2 else 'concreto'
            b['postes'] += [dmr(x, ox), dmr(z, oz), int(round(ang * 1000)), POSTES.index(tipo_p)]
            n_postes += 1
            if i:
                p = (lugares[i - 1][0] + jx, lugares[i - 1][1] + jz)
                k, b, ox, oz = bloco(*p)
                b['fios'] += [dmr(p[0], ox), dmr(p[1], oz), dmr(x, ox), dmr(z, oz), FIOS.index('normal')]
                n_fios += 1
    for px, pz, n, h in nucleo.ARVORES:
        x, z = px + jx, pz + jz
        ocupa(x, z, 3.0)
        k, b, ox, oz = bloco(x, z)
        b['arvores'] += [dmr(x, ox), dmr(z, oz), ESPECIES.index(n), int(round(h * 10))]
        n_arv += 1
    ce = nucleo.CASA_ESCADA
    grava_casa(ce['x'] + jx, ce['z'] + jz, ce['ang'], ce['w'], ce['d'],
               dict(andares=1, h_and=3.0, telhado='laje', rh=0.0, c1='#d9c39a', c2='#d9c39a', cr='#a7a297', cd='#6b2f2f',
                    fachada='casa', bits=PORTA_DIREITA | SEM_JANELA, degrau=0.0), random.Random(47))

    for x0, z0, x1, z1, alt, tipo, cor in nucleo.MUROS:
        k, b, ox, oz = bloco((x0 + x1) / 2 + jx, (z0 + z1) / 2 + jz)
        b['muros'] += [dmr(x0 + jx, ox), dmr(z0 + jz, oz), dmr(x1 + jx, ox), dmr(z1 + jz, oz), int(round(alt * 10)),
                       cores(cor), MUROS.index(tipo)]

    # coqueiros na ilha do meio de cada rotatória (um no centro e, nas grandes, uma roda deles)
    for ri, r in enumerate(rot_geo):
        rng = random.Random(700 + ri)
        lugares = [(0.0, 0.0)]
        if r['ri'] >= 5:
            n, raio, a0 = int(clamp(round(r['ri'] / 2), 3, 8)), min(r['ri'] - 1.4, r['ri'] * 0.58), rng.uniform(0, 6.28)
            lugares += [(math.cos(a0 + i / n * 2 * math.pi) * raio, math.sin(a0 + i / n * 2 * math.pi) * raio) for i in range(n)]
        for dx, dz in lugares:
            x, z = r['c'][0] + dx, r['c'][1] + dz
            k, b, ox, oz = bloco(x, z)
            b['arvores'] += [dmr(x, ox), dmr(z, oz), ESPECIES.index('coqueiro'), int(round(rng.uniform(6.5, 8.5) * 10))]
            n_arv += 1

    # árvores das calçadas
    for e in vias:
        tv = e['v']['tipo']
        kit = e['kit']
        esp = [(n, p) for n, p in kit.get('arvores', []) if n in ESPECIES]
        if not esp or tv in ('beco', 'trilha') or e['line'].length < 15:
            continue
        a, bb = kit.get('arv_cada', [15, 25])
        if a >= 90:
            continue
        rng = random.Random(zlib.crc32(e['v']['id'].encode()) * 31 + 7)
        nomes, pesos = zip(*esp)
        beira = e['rid'] == 'lagoa'      # na lagoa a árvore não fica no caminho de quem passa
        no_gramado = tv == 'calcadao' and beira
        if no_gramado:
            desloc_l = [e['w'] / 2 + 1.1]
        elif tv == 'calcadao':
            sw = e['w'] / 2
            desloc_l = [sw * 0.55]
        elif e['calcada']:
            sw = (e['w'] - e['cw']) / 2
            if sw < 1.2:
                continue
            desloc_l = [e['cw'] / 2 + (0.6 if beira else clamp(sw * 0.4, 0.6, 1.4))]
        else:
            desloc_l = [e['cw'] / 2 + 1.8]
        for desloc in desloc_l:
            for lado in (1, -1):
                L = e['line'].length
                for s0 in posicoes(e['line'], lambda: rng.uniform(a, bb), rng):
                    achou = None
                    for ds in (0, 2.5, -2.5, 5, -5):
                        if not 1.0 < s0 + ds < L - 1.0:
                            continue
                        x, z, tx, tz = ponto(e['line'], s0 + ds, desloc, lado)
                        if shapely.contains_xy(bloqueio, x, z) or shapely.contains_xy(casas_u, x, z):
                            continue
                        if e['calcada'] and tv != 'calcadao' and not shapely.contains_xy(calc, x, z):
                            continue
                        if shapely.contains_xy(a_pe, x, z) or (no_gramado and shapely.contains_xy(calc_folga, x, z)):
                            continue
                        if not e['calcada'] and shapely.contains_xy(lotes_u, x, z):
                            continue
                        if not livre(x, z, 3.0):
                            continue
                        achou = (x, z)
                        break
                    if achou is None:
                        continue
                    x, z = achou
                    ocupa(x, z, 3.0)
                    n = rng.choices(nomes, pesos)[0]
                    k, b, ox, oz = bloco(x, z)
                    b['arvores'] += [dmr(x, ox), dmr(z, oz), ESPECIES.index(n),
                                     int(round(rng.uniform(*ALTURA_ESPECIE[n]) * 10))]
                    n_arv += 1

    # ------------------------------------------------------------ árvores dos quintais, miolos, praças e praia
    def planta(x, z, n, h, r=2.5):
        nonlocal n_arv
        if shapely.contains_xy(bloqueio, x, z) or shapely.contains_xy(casas_u, x, z) or shapely.contains_xy(a_pe, x, z) \
                or not livre(x, z, r):
            return False
        ocupa(x, z, r)
        k, b, ox, oz = bloco(x, z)
        b['arvores'] += [dmr(x, ox), dmr(z, oz), ESPECIES.index(n), int(round(h * 10))]
        n_arv += 1
        return True

    n_rua = n_arv
    for x, z, n, h in arvores_lote:
        planta(x, z, n, h, 2.0)
    n_quintal = n_arv - n_rua

    def espalha(P, passo, prob, especies, rng, escala=1.0, borda=1.5):
        Q = P.buffer(-borda)
        if Q.is_empty:
            return
        shapely.prepare(Q)
        x0, z0, x1, z1 = Q.bounds
        nomes, pesos = zip(*especies)
        z = z0 + rng.uniform(0, passo)
        while z < z1:
            x = x0 + rng.uniform(0, passo)
            while x < x1:
                px, pz = x + rng.uniform(-0.35, 0.35) * passo, z + rng.uniform(-0.35, 0.35) * passo
                if rng.random() < prob and shapely.contains_xy(Q, px, pz):
                    n = rng.choices(nomes, pesos)[0]
                    planta(px, pz, n, rng.uniform(*ALTURA_ESPECIE[n]) * escala)
                x += passo
            z += passo

    USO_MIOLO = {'bosque': (9.0, 0.85, [('mangueira', 0.3), ('oiti', 0.25), ('castanhola', 0.2), ('nim', 0.15), ('cajueiro', 0.1)]),
                 'quintais': (11.0, 0.55, [('mangueira', 0.3), ('cajueiro', 0.3), ('bananeira', 0.25), ('coqueiro', 0.15)]),
                 'roca': (6.0, 0.6, [('bananeira', 0.6), ('mato', 0.4)]),
                 'patio': (16.0, 0.25, [('oiti', 0.5), ('castanhola', 0.5)]),
                 'estacionamento': (18.0, 0.2, [('oiti', 1.0)])}
    for mi in c['miolos']:
        uso = USO_MIOLO.get(mi['uso'])
        if not uso:
            continue
        for parte in mi['contorno']:
            if len(parte['fora'] if isinstance(parte, dict) else parte) < 3:
                continue
            P = poli(parte)
            espalha(P, uso[0], uso[1], uso[2], random.Random(9000 + mi['id']))

    pracas = [unary_union([poli(p) for p in v['contorno']]) for v in c['natureza']['verdes'] if v['tipo'] == 'praca']
    for j, ls in lotes_serv.items():
        sv = servicos[j]
        if sv['tipo'] == 'praca' and not sv.get('prototipo'):
            if sv.get('contorno'):
                cont = sv['contorno']
                pracas.append(unary_union([poli(p) for p in cont]) if isinstance(cont[0], dict) else poli(cont))
            else:
                pracas.append(unary_union([Polygon(l['contorno']).buffer(0) for l in ls]))
    for i, P in enumerate(pracas):
        espalha(P, 11.0, 0.6, [('oiti', 0.35), ('ipe_amarelo', 0.2), ('ipe_rosa', 0.15), ('castanhola', 0.2),
                               ('palmeira', 0.1)], random.Random(9500 + i), borda=2.5)

    # ilha da lagoa: coqueiros em volta e umas árvores de sombra no meio
    ilha = ctx['ilha']
    espalha(ilha.buffer(-3.0).difference(ilha.buffer(-15.0)), 8.0, 0.75, [('coqueiro', 0.85), ('carnauba', 0.15)],
            random.Random(9800), borda=0.5)
    espalha(ilha.buffer(-19.0), 12.0, 0.6, [('castanhola', 0.4), ('cajueiro', 0.3), ('ipe_amarelo', 0.15), ('coqueiro', 0.15)],
            random.Random(9801), borda=1.0)

    # coqueiros na areia, longe da água
    praia_seca = ctx['praia'].difference(ctx['mar'].buffer(28.0)).difference(rua.buffer(2.0))
    espalha(praia_seca, 16.0, 0.4, [('coqueiro', 1.0)], random.Random(9900), borda=2.0)

    print(f'  casas: {n_casas} ({n_serv} serviços), {n_cortados} lotes cortados pela rua/rotatória/ponte, '
          f'{n_pulados} sem casa; {n_arv} árvores ({n_rua} nas ruas, {n_quintal} nos lotes), {n_postes} postes, '
          f'{n_fios} vãos de fio ({n_sem_lugar} postes sem lugar livre)')
    print(f'  {n_muros} trechos de muro ({m_muros / 1000:.1f} km) e {n_portoes} portões; {n_ajustadas} casas '
          f'ajustadas para ter saída ou não pisar na vizinha')
    no_caminho = 0
    for k, b in blocos.items():
        bx, bz = (int(v) for v in k.split(','))
        av = b['arvores']
        for i in range(0, len(av), 4):
            no_caminho += bool(shapely.contains_xy(a_pe, bx * ctx['BLOCO'] + av[i] / 10, bz * ctx['BLOCO'] + av[i + 1] / 10))
    print('  árvores no meio de um beco, trilha ou calçadão da lagoa:', no_caminho or 'nenhuma')
    print('  casas invadindo rua, calçada, rotatória, ponte ou água:', invade or 'nenhuma')
    print('  casas em cima de outra casa:', f'{pares} pares' if pares else 'nenhuma')
    print('  casas sem saída para a rua ou beco:', len(sem_saida) or 'nenhuma')
    for i in sem_saida[:12]:
        q = casas_poly.todos[i].centroid
        print(f'    sem saída em x {q.x - 800:.0f}, z {q.y - 853.4:.0f} (jogo)')
    if (invade or pares or sem_saida) and ctx.get('exigir', True):
        raise SystemExit('o mapa tem casa em lugar errado: nada foi gravado')
    tab = dict(telhados=TELHADOS, fachadas=FACHADAS, especies=ESPECIES, postes=POSTES, fios=FIOS, muros=MUROS, cores=cores.itens)
    return blocos, tab
