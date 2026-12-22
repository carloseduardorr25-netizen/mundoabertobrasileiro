"""Etapa 7: exporta a cidade para o jogo.

Saída em docs/mapa/ (na raiz do repositório):
  cidade.json  tudo o que o jogo precisa para montar o mapa (ruas, lotes com o prédio de cada um, serviços,
               ônibus, natureza, regiões, materiais, kits de rua e índice dos blocos de 250 m)
  relevo.bin   alturas do terreno, float32, grade de 10 m (301 × 201), linha por linha de norte para sul
"""
import json
import math
import os
import pickle
import random
import time
from collections import Counter, defaultdict

import numpy as np
import shapely
from shapely.geometry import Point, Polygon, box, mapping
from shapely.ops import unary_union

import gen
import base
import kits
import lagoa
import detalhes
import servicos

T0 = time.time()
BLOCO = 250.0
NBX, NBZ = int(base.W / BLOCO), int(base.H / BLOCO)
PASSO_RELEVO = 10.0
PASTA = '../../docs/mapa'

# usos que viram um modelo feito à mão (ou área aberta) em vez de prédio sorteado pelo kit
MODELO = {'escola', 'ubs', 'posto', 'igreja', 'evangelica', 'supermercado', 'hotel', 'terminal', 'shopping',
          'hospital', 'delegacia', 'bombeiros', 'fabrica', 'casa_farinha', 'deposito', 'material'}
ABERTO = {'praca', 'campo', 'quadra', 'cemiterio', 'shows', 'feira'}
PROTOTIPO = {'vizinho_prototipo', 'loja_prototipo', 'casa_jogador'}


def r1(v):
    return round(float(v), 1)


def anel(coords):
    pts = [[r1(x), r1(z)] for x, z in coords]
    if len(pts) > 1 and pts[0] == pts[-1]:
        pts = pts[:-1]
    return pts


def poligonos(g):
    """Todos os polígonos de uma geometria, mesmo dentro de coleções."""
    if g.geom_type == 'Polygon':
        return [g]
    return [p for parte in getattr(g, 'geoms', []) for p in poligonos(parte)]


def contorno(g, tol=0.0):
    """Polígono -> lista de anéis externos (cada um uma lista de [x, z]), do maior para o menor; furos vão junto
    como 'furos'. Os pontos ficam numa grade de 0,1 m sem que nenhum contorno se cruze, para o 3D triangular sem erro."""
    if g is None or g.is_empty:
        return []
    if tol:
        g = g.simplify(tol, preserve_topology=True)
    if not g.is_valid:
        g = g.buffer(0)
    g = shapely.set_precision(g, 0.1)
    out = []
    for p in sorted(poligonos(g), key=lambda p: -p.area):
        if p.area < 1:
            continue
        item = {'fora': anel(p.exterior.coords)}
        furos = [anel(i.coords) for i in p.interiors if abs(i.envelope.area) > 4]
        if furos:
            item['furos'] = furos
        out.append(item)
    return out


def fechar(g, folga=0.8):
    """Lotes vizinhos -> um contorno só: fecha as frestas entre eles e tapa os buracos."""
    g = g.buffer(folga, join_style='mitre').buffer(-folga, join_style='mitre')
    return unary_union([Polygon(p.exterior) for p in poligonos(g) if p.area > 1])


def linha(g, tol=0.0, com_y=False):
    if tol:
        g = g.simplify(tol)
    pts = list(g.coords)
    if com_y:
        ys = base.altura([p[0] for p in pts], [p[1] for p in pts])
        return [[r1(x), r1(z), r1(y)] for (x, z), y in zip(pts, ys)]
    return [[r1(x), r1(z)] for x, z in pts]


def bloco_de(x, z):
    return min(NBX - 1, max(0, int(x // BLOCO))), min(NBZ - 1, max(0, int(z // BLOCO)))


def medidas_lote(g, ang):
    """Largura da frente (ao longo da rua) e fundo (para dentro), usando a direção da rua do lote.
    Lote sem rua (casa de fundo): usa o lado mais curto do retângulo que envolve o lote como frente."""
    if ang is None:
        r = list(g.minimum_rotated_rectangle.exterior.coords)
        lados = sorted(((math.dist(r[i], r[i + 1]), i) for i in range(4)))
        (a, i), (b, _) = lados[0], lados[-1]
        return a, b
    ux, uz = math.cos(ang), math.sin(ang)        # direção do lote para a rua
    vx, vz = -uz, ux                              # ao longo da rua
    pts = list(g.exterior.coords) if g.geom_type == 'Polygon' else [c for p in g.geoms for c in p.exterior.coords]
    a = [x * vx + z * vz for x, z in pts]
    b = [x * ux + z * uz for x, z in pts]
    return max(a) - min(a), max(b) - min(b)


def main():
    os.makedirs(PASTA, exist_ok=True)
    c = gen.montar()
    d = pickle.load(open('out/etapa5.pkl', 'rb'))
    # os becos abertos no miolo dos quarteirões populares entram no fim da lista
    vias = c['vias'] + c['locais'] + d['becos'] + lagoa.caminhos()
    por_id = {v.id: v for v in vias}
    print('cidade montada %.1fs' % (time.time() - T0), len(vias), 'vias')

    # ------------------------------------------------------------ regiões
    faces = defaultdict(list)
    for reg, f in c['faces']:
        faces[reg].append(f)
    regioes = []
    for reg, fs in faces.items():
        info = base.REGIOES[reg]
        ficha = detalhes.FICHA.get(reg, {})
        regioes.append(dict(id=reg, nome=info['nome'], classe=info['classe'], numero=info['n'],
                            cor=ficha.get('cores', ['#cfe7d2'])[0], contorno=contorno(unary_union(fs), 1.0)))

    # ------------------------------------------------------------ vias
    vias_out = []
    for v in vias:
        if v.geom.length < 0.5:
            continue
        t = base.TIPOS[v.tipo]
        vias_out.append(dict(id=v.id, nome=v.nome, tipo=v.tipo, largura=t['w'], velocidade=t['v'], mao=v.mao,
                             piso=v.piso, regiao=v.regiao, pts=linha(v.geom, 0.3, com_y=True)))

    # ------------------------------------------------------------ lotes e prédio de cada lote
    ls = d['ls']
    for l in ls:
        l['largura'], l['fundo_m'] = medidas_lote(l['geom'], l['dir_rua'])
    # ordem ao longo de cada rua (de cada lado), para a regra dos vizinhos
    grupos = defaultdict(list)
    for l in ls:
        v = por_id.get(l['via'])
        if v is None or l['frente'] is None:
            grupos[('?', 0)].append((0.0, l))
            continue
        fx, fz = l['frente']
        s = v.geom.project(Point(fx, fz))
        p0 = v.geom.interpolate(max(0.0, s - 1))
        p1 = v.geom.interpolate(min(v.geom.length, s + 1))
        lado = 1 if (p1.x - p0.x) * (fz - p0.y) - (p1.y - p0.y) * (fx - p0.x) > 0 else -1
        grupos[(v.id, lado)].append((s, l))
    # prédios altos do Jardim só perto da praia (até 250 m da Beira-Mar)
    beira = unary_union([v.geom for v in vias if v.tipo == 'beiramar'])
    specs = {}
    pares = []
    for chave, itens in grupos.items():
        itens.sort(key=lambda t: t[0])
        viz = None
        s_ant = None
        w_ant = 0.0
        for s, l in itens:
            uso = l['uso']
            reg = l['regiao']
            rng = random.Random(1000 + l['sem'])
            if l['fundo']:
                # casa de fundo de quintal: térrea ou com 1 andar, sem comércio
                spec = kits.gerar(reg if reg in kits.KITS else 'vilanova', round(min(l['largura'], 8), 1), rng)
                spec['terreo'] = 'casa'
                spec['andares'] = min(spec.get('andares', 1), 2)
                specs[l['i']] = spec
                continue
            if uso in PROTOTIPO:
                specs[l['i']] = dict(modelo='prototipo')
                viz = None
                continue
            if uso in MODELO or uso in ABERTO:
                specs[l['i']] = dict(modelo=uso)
                viz = None
                continue
            if s_ant is not None and s - s_ant > (w_ant + l['largura']) / 2 + 15:
                viz = None
            k_reg = reg if reg in kits.KITS else 'vilanova'
            classe = kits.KITS[k_reg]['classe']
            if uso and classe in ('popular', 'conjunto'):
                # comércio pequeno: o térreo vira loja, com a placa do serviço
                forcar = {'terreo': 'comercio'} if classe == 'popular' else {'estado': 'puxadinho', 'terreo': 'comercio'}
                spec = kits.gerar(k_reg, round(l['largura'], 1), rng, viz, esquina=bool(l['esquina']), forcar=forcar)
            elif uso and classe in ('media', 'rica'):
                spec = kits.gerar('centro', round(l['largura'], 1), rng, viz,
                                  forcar={'tipo': 'loja_terrea', 'andares': 1, 'telhado': 'loja_terrea'})
            else:
                perto = beira.distance(Point(*l['frente'])) < 250
                spec = kits.gerar(k_reg, round(l['largura'], 1), rng, viz, esquina=bool(l['esquina']), torre_ok=perto)
            if uso:
                spec['comercio'] = uso
            specs[l['i']] = spec
            if viz is not None and viz.get('classe') == spec.get('classe'):
                pares.append((viz, spec))
            viz = spec
            s_ant = s
            w_ant = l['largura']
    # serviço de cada lote (nome da placa)
    servico_do_lote = {}
    for j, p in enumerate(d['pois']):
        for i in p['lotes']:
            servico_do_lote[i] = j

    BOOL = ['grade', 'grade_muro', 'escada', 'varanda', 'ferragem', 'antena', 'barrado', 'pichacao', 'cobogo', 'toldo', 'varal',
            'arvore', 'palmeira', 'torre']
    lotes_out = []
    for l in ls:
        sp = dict(specs.get(l['i'], {}))
        predio = {}
        if 'modelo' in sp:
            predio['modelo'] = sp['modelo']
        else:
            for chave in ('classe', 'tipo', 'andares', 'telhado', 'terreo', 'acabamento', 'estado', 'cor', 'cor2',
                          'cor_muro', 'portao_cor', 'muro', 'portao', 'pintura', 'idade', 'comercio'):
                if sp.get(chave) not in (None, '', False):
                    predio[chave] = sp[chave]
            if 'recuo' in sp:
                predio['recuo'] = round(sp['recuo'], 1)
            extras = [b for b in BOOL if sp.get(b)]
            if extras:
                predio['extras'] = extras
            predio['semente'] = 1000 + l['sem']
        if l['frente'] is None:
            p = l['geom'].representative_point()
            fx, fz = p.x, p.y
        else:
            fx, fz = l['frente']
        item = dict(id=l['i'], quadra=int(l['quadra']), regiao=l['regiao'], via=l['via'],
                    frente=[r1(fx), r1(fz)], dir=None if l['dir_rua'] is None else round(float(l['dir_rua']), 3),
                    largura=r1(l['largura']), fundo_m=r1(l['fundo_m']), y=r1(base.altura(fx, fz)),
                    contorno=contorno(l['geom'], 0.15)[0]['fora'], predio=predio)
        if l['fundo']:
            item['casa_de_fundo'] = True
        if l.get('degrau') is not None:
            item['degrau'] = l['degrau']
        if l['esquina']:
            item['esquina'] = True
        if l['uso']:
            item['uso'] = l['uso']
        if l['i'] in servico_do_lote:
            item['servico'] = servico_do_lote[l['i']]
        lotes_out.append(item)

    # ------------------------------------------------------------ quadras e miolos
    quadras_out = [dict(id=i, regiao=q['regiao'], contorno=contorno(q['geom'], 0.3)) for i, q in enumerate(d['qs'])]
    # quarteirão inteiro que virou serviço (praça, campo, terminal...): o miolo dele some
    quadra_serv = {int(p['quadra']) for p in d['pois'] if p.get('quadra') is not None}
    miolos_out = [dict(id=i, quadra=int(m['quadra']), regiao=m['regiao'], uso=m['uso'], contorno=contorno(m['geom'], 0.3))
                  for i, m in enumerate(m for m in d['miolos'] if int(m['quadra']) not in quadra_serv)]

    # ------------------------------------------------------------ serviços
    serv_out = []
    for j, p in enumerate(d['pois']):
        info = servicos.CATALOGO.get(p['tipo'])
        item = dict(id=j, tipo=p['tipo'], nome=p['nome'], grupo=info[1] if info else 'marco', regiao=p.get('regiao', ''),
                    via=p.get('via', ''), pos=[r1(p['x']), r1(p['z'])], lotes=list(p['lotes']))
        if p.get('prototipo'):
            item['prototipo'] = True
        if p.get('quadra') is not None:
            # ocupa o quarteirão inteiro: o contorno é o do quarteirão
            item['quadra'] = int(p['quadra'])
            item['contorno'] = contorno(d['qs'][int(p['quadra'])]['geom'], 0.3)
        elif p['lotes']:
            item['contorno'] = contorno(fechar(unary_union([ls[i]['geom'] for i in p['lotes']])), 0.3)
        if p.get('largura'):
            item['largura'] = p['largura']
        serv_out.append(item)

    # ------------------------------------------------------------ cruzamentos e ônibus
    cruz = [dict(tipo=j['tipo'], pos=[r1(j['x']), r1(j['z'])], raio=j.get('raio'), vias=list(j.get('vias', [])))
            for j in d['juncoes']]
    linhas = [dict(codigo=l['codigo'], nome=l['nome'], cor=l['cor'], comprimento=l['comprimento'],
                   volta_min=l['volta_min'], paradas=list(l['paradas']),
                   pts=[[r1(x), r1(z)] for x, z in l['geom']][::2]) for l in d['linhas']]
    paradas = [dict(id=p['id'], pos=[r1(p['xz'][0]), r1(p['xz'][1])], linhas=list(p['linhas'])) for p in d['paradas']]

    # ------------------------------------------------------------ natureza
    rios = base.riachos()
    natureza = dict(
        mar=contorno(c['mar'], 1.0), praia=contorno(c['praia'], 1.0), lagoa=contorno(c['lagoa'], 0.5),
        ilha=contorno(base.ilha_poly(), 0.5), nivel_lagoa=r1(np.min(base.altura(
            [x for x, z in base.lagoa_poly().exterior.coords], [z for x, z in base.lagoa_poly().exterior.coords])) - 1.5),
        riachos=[dict(id=k, largura=6.0 if k == 'riacho_palmeiras' else 9.0, pts=linha(g, 0.5, com_y=True))
                 for k, g in rios.items()],
        cachoeiras=[dict(id=k, pos=[r1(x), r1(z)], y=r1(base.altura(x, z))) for k, (x, z) in base.CACHOEIRAS.items()],
        verdes=[dict(id=i, nome=n, tipo=t, contorno=contorno(g, 0.5)) for i, n, t, g in c['verdes']],
    )

    # ------------------------------------------------------------ relevo (grade de 10 m)
    xs = np.arange(0, base.W + 0.1, PASSO_RELEVO)
    zs = np.arange(0, base.H + 0.1, PASSO_RELEVO)
    X, Z = np.meshgrid(xs, zs)
    Y = base.altura(X, Z).astype('<f4')
    Y.tofile(f'{PASTA}/relevo.bin')

    # ------------------------------------------------------------ índice dos blocos de 250 m
    idx = defaultdict(lambda: dict(lotes=[], vias=[], servicos=[], quadras=[]))
    for l in lotes_out:
        bx, bz = bloco_de(*l['frente'])
        idx[f'{bx},{bz}']['lotes'].append(l['id'])
    for q in quadras_out:
        if q['contorno']:
            xs_ = [p[0] for p in q['contorno'][0]['fora']]
            zs_ = [p[1] for p in q['contorno'][0]['fora']]
            bx, bz = bloco_de((min(xs_) + max(xs_)) / 2, (min(zs_) + max(zs_)) / 2)
            idx[f'{bx},{bz}']['quadras'].append(q['id'])
    for s in serv_out:
        bx, bz = bloco_de(*s['pos'])
        idx[f'{bx},{bz}']['servicos'].append(s['id'])
    for v in vias:
        if v.geom.length < 0.5:
            continue
        x0, z0, x1, z1 = v.geom.bounds
        for bx in range(bloco_de(x0, z0)[0], bloco_de(x1, z1)[0] + 1):
            for bz in range(bloco_de(x0, z0)[1], bloco_de(x1, z1)[1] + 1):
                if v.geom.intersects(box(bx * BLOCO, bz * BLOCO, (bx + 1) * BLOCO, (bz + 1) * BLOCO)):
                    idx[f'{bx},{bz}']['vias'].append(v.id)

    x0, z0 = servicos.ORIGEM_JOGO
    cidade = dict(
        versao=1, nome='Bairro Real', ano=2004, unidade='m', eixos='x = leste, z = sul, y = altura',
        tamanho=[base.W, base.H],
        origem_prototipo=dict(pos=[x0, z0], regra='x_jogo = X - 800; z_jogo = Z - 853,4'),
        inicio=[d['inicio']['x'], d['inicio']['z']],
        blocos=dict(tamanho=BLOCO, nx=NBX, nz=NBZ),
        relevo=dict(arquivo='relevo.bin', formato='float32 little-endian', passo=PASSO_RELEVO, nx=len(xs), nz=len(zs),
                    ordem='linhas de z = 0 (norte) a z = 2000; em cada linha, x de 0 a 3000',
                    min=r1(Y.min()), max=r1(Y.max())),
        tipos_via={k: dict(largura=v['w'], velocidade=v['v'], nome=v['corte']) for k, v in base.TIPOS.items()},
        regioes=regioes, vias=vias_out, cruzamentos=cruz, quadras=quadras_out, lotes=lotes_out, miolos=miolos_out,
        servicos=serv_out, onibus=dict(linhas=linhas, paradas=paradas), natureza=natureza,
        materiais=[dict(id=i, nome=n, cor=cor, grupo=g) for i, n, cor, g in detalhes.MATERIAIS],
        kits_rua=kits.RUA, kits_predio={k: {kk: vv for kk, vv in v.items()} for k, v in kits.KITS.items()},
        paletas=kits.PALETA,
        indice_blocos=dict(sorted(idx.items(), key=lambda kv: tuple(int(t) for t in kv[0].split(',')))),
    )
    # chaves numéricas dos kits (andares) viram texto no JSON
    txt = json.dumps(cidade, ensure_ascii=False, separators=(',', ':'))
    open(f'{PASTA}/cidade.json', 'w').write(txt)
    print('cidade.json %.0f KB' % (len(txt.encode()) / 1024), 'relevo.bin %.0f KB' % (Y.nbytes / 1024))
    print('lotes', len(lotes_out), 'vias', len(vias_out), 'quadras', len(quadras_out), 'serviços', len(serv_out))

    # todo contorno tem de ser um polígono válido, senão o 3D erra a triangulação
    def defeitos(cs):
        return sum(1 for p in cs if not Polygon(p['fora'], p.get('furos', [])).is_valid)
    contornos = ([[{'fora': l['contorno']}] for l in lotes_out] + [q['contorno'] for q in quadras_out]
                 + [m['contorno'] for m in miolos_out] + [r['contorno'] for r in regioes]
                 + [s['contorno'] for s in serv_out if 'contorno' in s] + [v['contorno'] for v in natureza['verdes']])
    ruins_geo = sum(defeitos(cs) for cs in contornos)
    print('contornos conferidos', len(contornos), 'com defeito', ruins_geo)
    cont = Counter()
    for l in lotes_out:
        p = l['predio']
        cont[p.get('modelo') or p.get('classe')] += 1
    print(cont.most_common())
    # vizinhos que quebram a regra (sobra só quando as 12 tentativas não bastam)
    tot = len(pares)
    motivos = Counter()
    for ant, sp in pares:
        if not kits.respeita(sp, ant):
            motivos[(sp.get('classe'), sp.get('tipo') or sp.get('estado') or sp.get('telhado'),
                     ant.get('tipo') or ant.get('estado') or ant.get('telhado'),
                     'cor' if sp.get('cor') == ant.get('cor') else 'campos', bool(sp.get('comercio') or ant.get('comercio')))] += 1
    ruins = sum(motivos.values())
    print('pares de vizinhos', tot, 'fora da regra', ruins)
    for m, n in motivos.most_common(12):
        print('   ', m, n)
    # estatística para a página
    est = dict(lotes=len(lotes_out), vias=len(vias_out), quadras=len(quadras_out), servicos=len(serv_out),
               km=round(sum(v.geom.length for v in vias) / 1000, 1), por_modelo=cont.most_common(),
               vizinhos=tot, fora_da_regra=ruins, kb_json=round(len(txt.encode()) / 1024),
               kb_relevo=round(Y.nbytes / 1024), relevo_min=r1(Y.min()), relevo_max=r1(Y.max()),
               blocos_com_algo=len(idx), contornos=len(contornos), contornos_com_defeito=ruins_geo)
    json.dump(est, open(f'{PASTA}/estatistica.json', 'w'), ensure_ascii=False, indent=1)
    print('tempo %.1fs' % (time.time() - T0))


if __name__ == '__main__':
    main()
