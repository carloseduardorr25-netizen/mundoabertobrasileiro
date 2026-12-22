"""A lagoa e a ilha do restaurante.

Para a ilha só se vai de barco (pedalinho, barquinho ou lancha, que entram com os veículos) ou de
helicóptero. Aqui ficam prontos os lugares deles: o cais na margem norte, no fim do acesso do calçadão, e o
píer do lado leste da ilha. Também saem daqui o restaurante e os caminhos da ilha.

Tudo em coordenadas da cidade (m). O estrado dos dois fica ESTRADO metros acima da água e começa em terra,
onde o chão já está nessa altura.
"""
import math

import shapely
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import base

ESTRADO = 0.7          # altura do estrado acima da água (m)
RECUO = 5.6            # o estrado começa esses metros para dentro da terra

# prédio do restaurante (x, z = centro; w = lado leste-oeste; d = lado norte-sul) com varanda em volta
RESTAURANTE = dict(nome='Restaurante Ilha da Messejana', x=1382.0, z=1446.0, w=18.0, d=10.0, varanda=3.6)


def _ate_a_agua(origem, direcao, agua):
    """Distância do ponto até a beira da água, andando na direção dada."""
    raio = LineString([origem, (origem[0] + direcao[0] * 200, origem[1] + direcao[1] * 200)])
    return Point(origem).distance(raio.intersection(agua))


def pieres():
    """Cais e píer: começo em terra, direção, comprimento e largura do estrado, e a ponta em T."""
    agua = base.lagoa_poly().difference(base.ilha_poly())
    out = []
    for id_, nome, origem, direcao, sobre_agua, larg, te in (
            ('cais', 'Cais da Lagoa', (1549.3, 1314.1), (0.0, 1.0), 24.0, 3.2, (15.0, 4.0)),
            ('pier_ilha', 'Píer da Ilha', (1420.0, 1455.0), (1.0, 0.0), 19.0, 3.0, (13.0, 4.0))):
        t = _ate_a_agua(origem, direcao, agua)
        ini = (origem[0] + direcao[0] * (t - RECUO), origem[1] + direcao[1] * (t - RECUO))
        out.append(dict(id=id_, nome=nome, x=ini[0], z=ini[1], dx=direcao[0], dz=direcao[1],
                        comp=RECUO + sobre_agua, larg=larg, te_larg=te[0], te_comp=te[1]))
    return out


def caminhos():
    """Vias novas: o caminho do calçadão até o cais, o do píer até o restaurante e a trilha da ilha."""
    cais, pier = pieres()
    r = RESTAURANTE
    ilha = base.ilha_poly()
    volta = ilha.buffer(-17.0)
    pts = list(volta.simplify(0.6).exterior.coords)
    # a volta começa e termina no caminho do píer
    leste = max(range(len(pts) - 1), key=lambda i: pts[i][0] - abs(pts[i][1] - pier['z']) * 3)
    pts = pts[leste:-1] + pts[:leste + 1]
    porta = (r['x'] + r['w'] / 2 + r['varanda'], r['z'])
    ate_o_pier = LineString([(pier['x'] + 0.6, pier['z']), (1424.0, 1455.0), (porta[0] + 8.0, r['z'] + 2.0), porta])
    return [
        base.Via('lagoa_cais', 'Cais da Lagoa', 'caminho', LineString([(1549.3, 1314.1), (cais['x'], cais['z'] + 0.6)]),
                 piso='pedra_portuguesa', regiao='lagoa'),
        base.Via('ilha_caminho', 'Caminho da Ilha', 'caminho', ate_o_pier, piso='bloquete', regiao='lagoa'),
        base.Via('ilha_volta', 'Volta da Ilha', 'trilha', LineString(pts), piso='areia', regiao='lagoa'),
    ]


def area_restaurante(folga=1.0):
    r = RESTAURANTE
    a, b = r['w'] / 2 + r['varanda'] + folga, r['d'] / 2 + r['varanda'] + folga
    return box(r['x'] - a, r['z'] - b, r['x'] + a, r['z'] + b)


def estrados(folga=1.0):
    """Área dos dois estrados (para não nascer árvore em cima)."""
    out = []
    for p in pieres():
        fim = (p['x'] + p['dx'] * p['comp'], p['z'] + p['dz'] * p['comp'])
        out.append(LineString([(p['x'], p['z']), fim]).buffer(p['larg'] / 2 + folga, cap_style='square'))
        nx, nz = -p['dz'], p['dx']
        out.append(LineString([(fim[0] + nx * p['te_larg'] / 2, fim[1] + nz * p['te_larg'] / 2),
                               (fim[0] - nx * p['te_larg'] / 2, fim[1] - nz * p['te_larg'] / 2)])
                   .buffer(p['te_comp'] / 2 + folga, cap_style='square'))
    return unary_union(out)
