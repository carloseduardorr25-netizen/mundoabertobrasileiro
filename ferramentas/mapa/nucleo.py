"""Os quarteirões em volta da casa do jogador (Vila Nova).

O trecho do jogo (protótipo) guarda só o que ele constrói mesmo: a avenida, o comércio do lado norte, a
Rua do Calçamento com as calçadas, a casa do jogador, a praça e a casa da escada. O resto dos
quarteirões vira bairro de verdade, com as casas da cidade:
  - quarteirão do campinho: casas em volta, um beco entre elas e o campo, e o campo aberto para a
    Travessa do Campinho;
  - quarteirão da casa do jogador: casas nas quatro ruas e quintais murados no meio;
  - quarteirão da praça: um beco da praça até a Av. Quinze, com casas dos dois lados.

As medidas aqui estão nas coordenadas do jogo: x_jogo = X - 800, z_jogo = Z - 853,4.
"""
import math

from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import base
import vilas

OX, OZ = 800.0, 853.4

# o que o protótipo constrói (x0, z0, x1, z1): a cidade não põe nada aqui
ZONA_JOGO = [
    (-110.0, -9.0, 110.0, 9.0),      # avenida com as calçadas
    (-52.0, -22.0, 44.0, -9.0),      # comércio do lado norte
    (-6.5, 9.0, 6.5, 93.0),          # Rua do Calçamento com as calçadas
    (-17.2, 9.0, -6.5, 27.6),        # casa do jogador
    (19.6, 9.0, 44.4, 27.2),         # praça
    (17.0, 27.2, 27.4, 39.6),        # casa da escada
]
CAMPO = (-69.5, 54.5)                # centro do campinho

# Postes, fios, árvores e a casa da escada do trecho do jogo: saem no mapa, com o mesmo desenho do resto
# da cidade. Postes: (nome da fileira, para onde aponta o braço, [(x, z), ...]).
POSTES = [
    ('avenida sul', -math.pi / 2, [(x, 6.6) for x in (-100, -78, -57, -41, -25, -11, 9, 26, 48.5, 70, 92)]),
    ('avenida norte', math.pi / 2, [(x, -6.6) for x in (-94, -68, -40.8, -12.6, 16.6, 40, 66, 92)]),
    ('calcamento', math.pi, [(4.45, z) for z in (14, 33, 52, 71, 89)]),
]
# (x, z, espécie, altura): a praça, as calçadas da avenida e as da Rua do Calçamento
ARVORES = [
    (26.0, 13.0, 'coqueiro', 8.0), (38.0, 22.0, 'coqueiro', 7.0), (32.0, 18.0, 'castanhola', 6.6),
    (-60.0, 7.6, 'oiti', 5.6), (64.0, 7.6, 'oiti', 5.6), (-22.0, -7.2, 'coqueiro', 7.0), (62.0, -7.4, 'coqueiro', 7.6),
    (-85.0, 7.6, 'nim', 5.2), (86.5, -7.4, 'nim', 5.4),
    (5.0, 24.0, 'nim', 4.6), (5.0, 43.0, 'castanhola', 5.0), (5.0, 62.0, 'nim', 4.8),
    (-5.4, 45.0, 'nim', 4.7), (-5.4, 68.0, 'oiti', 4.6),
]
# muros marcados à mão: (x0, z0, x1, z1, altura, tipo, cor); o primeiro, na avenida, leva as propagandas
MUROS = [
    (-17.2, 9.2, -6.6, 9.2, 2.2, 'reboco', '#e8e1d1'),
    (-6.6, 9.2, -6.6, 10.5, 2.2, 'reboco', '#e8e1d1'),
    (-6.6, 10.5, -6.6, 11.8, 2.1, 'portao', '#7fbf8e'),
    (-6.6, 11.8, -6.6, 13.0, 2.2, 'reboco', '#e8e1d1'),
    (-17.2, 9.2, -17.2, 15.7, 2.2, 'tijolo', '#cfc8b8'),
    # fecha o quintalzinho entre a casa da esquina e a praça, para trás da passagem
    (18.85, 26.4, 19.6, 26.4, 2.1, 'reboco', '#cfc6b4'),
]
CASA_ESCADA = dict(x=22.0, z=34.0, ang=-math.pi / 2, w=10.0, d=10.0)
# passagens entre casas que ficam sem muro (x0, z0, x1, z1): da Rua do Calçamento até o pé da escada que
# sobe para a laje, e dali para a praça
PASSAGENS = [(5.8, 27.45, 17.2, 29.3), (17.2, 26.4, 19.8, 27.45)]
BECO_CAMPO = 'Beco do Campinho'
BECO_PRACA = 'Vila da Praça'


def caixa(x0, z0, x1, z1):
    return box(x0 + OX, z0 + OZ, x1 + OX, z1 + OZ)


def zona():
    return unary_union([caixa(*r) for r in ZONA_JOGO])


def passagens():
    return unary_union([caixa(*r) for r in PASSAGENS])


def linha(*pts):
    return LineString([(x + OX, z + OZ) for x, z in pts])


def fileira(area, x_beco, x_fundo, z0, z1, n, ang, via, jogo):
    """Lotes lado a lado com a frente no beco (x_beco) e o fundo em x_fundo, de z0 a z1."""
    out = []
    passo = (z1 - z0) / n
    for k in range(n):
        # pequenas diferenças de largura, sempre as mesmas
        a = z0 + passo * k + (0.0 if k == 0 else 0.35 * math.sin(k * 2.3))
        b = z0 + passo * (k + 1) + (0.0 if k == n - 1 else 0.35 * math.sin((k + 1) * 2.3))
        P = caixa(min(x_beco, x_fundo), a, max(x_beco, x_fundo), b).intersection(area)
        ps = vilas.partes(P, 25.0)
        if not ps:
            jogo.append(None)
            continue
        P = max(ps, key=lambda p: p.area)
        out.append((P, (x_beco + OX, (a + b) / 2 + OZ), ang, via))
    return out


def receita(B, frente_lotes, var):
    """Se B é um dos quarteirões do começo do jogo, devolve (becos, corredor, lotes de beco, quintais,
    campo, índices dos lotes da frente que saem). Senão, None."""
    def tem(x, z):
        return B.contains(Point(x + OX, z + OZ))

    zj = zona()
    frente_u = unary_union(frente_lotes)
    resto = B.difference(frente_u)
    if tem(-85, 50):
        # ---- campinho: sai a fileira da travessa entre z = 29 e z = 79
        tirar = {i for i, g in enumerate(frente_lotes)
                 if g.centroid.x > OX - 75 and 30 < g.centroid.y - OZ < 78 and g.area > 60}
        beco = linha((-87.1, 0.0), (-87.1, 27.4), (-86.0, 31.0), (-85.7, 72.0), (-85.6, 101.2))
        via = base.Via('vila_campinho', BECO_CAMPO, 'beco', beco, piso='cimento', regiao='vilanova')
        corredor = beco.buffer(vilas.BECO / 2, cap_style='flat', join_style='round')
        livre = resto.difference(corredor)
        lts = fileira(livre, -87.0, -100.5, 27.6, 73.8, 7, 0.0, via, [])
        lts = [(P, (P.bounds[2], fp[1]), ang, v) for P, fp, ang, v in lts]
        saem = unary_union([frente_lotes[i] for i in tirar])
        campo = unary_union([saem.buffer(0.02), resto.intersection(caixa(-87.0, 27.0, -52.0, 80.0)).buffer(0.02)])
        campo = campo.difference(corredor).difference(unary_union([g for i, g in enumerate(frente_lotes) if i not in tirar]))
        campo = max(vilas.partes(campo.buffer(-0.3).buffer(0.3)), key=lambda p: p.area)
        return [via], corredor, lts, [], [campo], tirar
    if tem(-30, 50):
        # ---- quarteirão da casa: o canto do jogador fica reservado e o vão ao lado dela vira uma casa de esquina
        casa = caixa(-24.6, 8.0, -6.0, 27.9)
        tirar = {i for i, g in enumerate(frente_lotes) if g.intersection(casa).area > 0.5 * g.area}
        lote = max(vilas.partes(B.intersection(caixa(-24.5, 9.0, -17.4, 17.6))), key=lambda p: p.area)
        quintal = B.intersection(caixa(-24.5, 17.6, -17.3, 27.9))
        lts = [(lote, (-20.9 + OX, 9.0 + OZ), -math.pi / 2, None)]
        return [], None, lts, vilas.partes(resto, 20.0) + vilas.partes(quintal), [], tirar
    if tem(48, 50):
        # ---- praça: saem os lotes que ela ocupa, e um beco vai dela até a Av. Quinze
        tirar = {i for i, g in enumerate(frente_lotes) if g.intersection(zj).area > 0.45 * g.area}
        beco = linha((39.3, 25.0), (39.3, 76.7), (39.5, 104.0))
        via = base.Via('vila_praca', BECO_PRACA, 'beco', beco, piso='cimento', regiao='vilanova')
        corredor = beco.buffer(vilas.BECO / 2, cap_style='flat', join_style='round')
        livre = resto.union(unary_union([frente_lotes[i] for i in tirar])).buffer(0.01) \
            .difference(corredor).difference(zj.buffer(0.3)) \
            .difference(unary_union([g for i, g in enumerate(frente_lotes) if i not in tirar]))
        oeste = fileira(livre, 38.05, 24.5, 27.5, 76.4, 7, 0.0, via, [])
        leste = fileira(livre, 40.55, 54.0, 27.3, 76.8, 7, math.pi, via, [])
        quintais = vilas.partes(livre.difference(unary_union([t[0].buffer(0.05) for t in oeste + leste])), 25.0)
        return [via], corredor, oeste + leste, quintais, [], tirar
    return None
