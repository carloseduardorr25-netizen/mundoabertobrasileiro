"""Gera os dados da página de aprovação: plano-mapa/dados/mapa.json (camadas do mapa interativo, já em caminhos SVG)
e copia os desenhos de fachada para plano-mapa/fachadas/ (em docs/)."""
import json
import os
import shutil
from collections import defaultdict

import numpy as np
import contourpy
from shapely.geometry import Polygon, LineString, MultiPolygon
from shapely.ops import unary_union

import detalhes
import servicos
import etapa6

SAIDA = '../../docs/plano-mapa'


def num(v):
    s = f'{v:.1f}'
    if s.endswith('.0'):
        s = s[:-2]
    if s == '-0':
        s = '0'
    return s


def caminho(pts, fechar=False):
    """Lista de pontos -> 'M x z l dx dz ...' com deltas de 0,1 m."""
    if len(pts) < 2:
        return ''
    q = [(round(x, 1), round(z, 1)) for x, z in pts]
    out = [f'M{num(q[0][0])} {num(q[0][1])}']
    rel = []
    for (x0, z0), (x1, z1) in zip(q, q[1:]):
        dx, dz = round(x1 - x0, 1), round(z1 - z0, 1)
        if dx == 0 and dz == 0:
            continue
        rel.append(f'{num(dx)} {num(dz)}')
    out.append('l' + ' '.join(rel))
    if fechar:
        out.append('z')
    return ''.join(out)


def d_aneis(contornos):
    """contorno no formato do cidade.json (lista de {'fora': [...], 'furos': [...]}) -> caminho"""
    partes = []
    for c in contornos:
        partes.append(caminho(c['fora'], True))
        for f in c.get('furos', []):
            partes.append(caminho(f, True))
    return ''.join(partes)


def d_geom(g, tol=0.0):
    if tol:
        g = g.simplify(tol, preserve_topology=True)
    partes = []
    for p in getattr(g, 'geoms', [g]):
        if p.geom_type == 'Polygon':
            partes.append(caminho(list(p.exterior.coords)[:-1], True))
            for i in p.interiors:
                partes.append(caminho(list(i.coords)[:-1], True))
        elif p.geom_type == 'LineString':
            partes.append(caminho(list(p.coords)))
    return ''.join(partes)


def main():
    c = json.load(open('../../docs/mapa/cidade.json'))
    est = json.load(open('../../docs/mapa/estatistica.json'))
    os.makedirs(f'{SAIDA}/dados', exist_ok=True)
    os.makedirs(f'{SAIDA}/fachadas', exist_ok=True)

    # regiões
    regioes = []
    for r in c['regioes']:
        polys = [Polygon(p['fora'], p.get('furos', [])) for p in r['contorno']]
        g = unary_union(polys)
        maior = max(getattr(g, 'geoms', [g]), key=lambda p: p.area)
        pt = maior.centroid if maior.contains(maior.centroid) else maior.representative_point()
        n_lotes = sum(1 for l in c['lotes'] if l['regiao'] == r['id'])
        regioes.append(dict(id=r['id'], nome=r['nome'], classe=r['classe'], d=d_aneis(r['contorno']),
                            x=round(pt.x), z=round(pt.y), area=round(g.area / 1e4, 1), lotes=n_lotes))
    # rótulos ajustados à mão onde o centro cai em cima de uma avenida ou de um lago
    AJUSTE = {'mata': None, 'praia': (2496, 626)}
    for r in regioes:
        if r['id'] in AJUSTE:
            a = AJUSTE[r['id']]
            if a is None:
                r['x'] = r['z'] = None
            else:
                r['x'], r['z'] = a

    # lotes por região e miolos por uso
    lotes = defaultdict(list)
    for l in c['lotes']:
        lotes[l['regiao']].append(caminho(l['contorno'], True))
    miolos = defaultdict(list)
    for m in c['miolos']:
        miolos[m['uso']].append(d_aneis(m['contorno']))
    # verdes
    verdes = defaultdict(list)
    for v in c['natureza']['verdes']:
        verdes[v['tipo']].append(d_aneis(v['contorno']))

    # ruas: junta trechos com o mesmo nome e tipo
    ruas = defaultdict(list)
    for v in c['vias']:
        ruas[(v['nome'], v['tipo'], v['piso'])].append(caminho([(p[0], p[1]) for p in v['pts']]))
    ordem_tipo = list(c['tipos_via'].keys())
    ruas_out = [dict(n=n, t=t, p=p, d=''.join(ds)) for (n, t, p), ds in ruas.items()]
    ruas_out.sort(key=lambda r: -ordem_tipo.index(r['t']))       # as largas por cima

    # natureza
    nat = c['natureza']
    agua = dict(mar=d_aneis(nat['mar']), praia=d_aneis(nat['praia']), lagoa=d_aneis(nat['lagoa']),
                ilha=d_aneis(nat['ilha']),
                riachos=[dict(w=r['largura'], d=caminho([(p[0], p[1]) for p in r['pts']])) for r in nat['riachos']])

    # curvas de nível a cada 10 m, a partir do relevo exportado
    rv = c['relevo']
    Y = np.fromfile('../../docs/mapa/relevo.bin', dtype='<f4').reshape(rv['nz'], rv['nx'])
    xs = np.arange(rv['nx']) * rv['passo']
    zs = np.arange(rv['nz']) * rv['passo']
    gen = contourpy.contour_generator(xs, zs, Y)
    curvas = []
    for nivel in range(10, int(Y.max()) + 1, 10):
        ds = []
        for ln in gen.lines(nivel):
            g = LineString(ln).simplify(2.0)
            if g.length > 40:
                ds.append(caminho(list(g.coords)))
        curvas.append(dict(y=nivel, d=''.join(ds)))

    # serviços
    serv = []
    for s in c['servicos']:
        info = servicos.CATALOGO.get(s['tipo'])
        rot = info[0] if info else s['tipo'].replace('_', ' ')
        grupo = 'marco' if s['tipo'] == 'casa_jogador' else (info[1] if info else 'marco')
        serv.append([s['pos'][0], s['pos'][1], s['tipo'], s['nome'], grupo, rot, s['regiao'], 1 if s.get('prototipo') else 0])

    onibus = [dict(c=l['codigo'], n=l['nome'], cor=l['cor'], km=round(l['comprimento'] / 1000, 1),
                   volta=l['volta_min'], paradas=len(l['paradas']), d=caminho(l['pts'])) for l in c['onibus']['linhas']]
    paradas = [[p['pos'][0], p['pos'][1], ' '.join(p['linhas'])] for p in c['onibus']['paradas']]
    cruz = [[j['tipo'], j['pos'][0], j['pos'][1], j['raio'] or 0] for j in c['cruzamentos']]

    mapa = dict(
        tamanho=c['tamanho'], blocos=c['blocos'], inicio=c['inicio'], prototipo=[735, 829, 842, 951],
        tipos={k: [v['largura'], v['velocidade'], v['nome']] for k, v in c['tipos_via'].items()},
        regioes=regioes, lotes={k: ''.join(v) for k, v in lotes.items()},
        miolos={k: ''.join(v) for k, v in miolos.items()}, verdes={k: ''.join(v) for k, v in verdes.items()},
        agua=agua, ruas=ruas_out, curvas=curvas, servicos=serv, onibus=onibus, paradas=paradas, cruzamentos=cruz,
        relevo=dict(min=rv['min'], max=rv['max']),
        extras=[['Serra do Mirante', 520, 545], ['Mar', 2840, 760], ['Mata', 150, 1900], ['Mata', 2880, 1900]],
    )
    txt = json.dumps(mapa, ensure_ascii=False, separators=(',', ':'))
    open(f'{SAIDA}/dados/mapa.json', 'w').write(txt)
    print('mapa.json %.0f KB' % (len(txt.encode()) / 1024))
    for k in ('lotes', 'ruas', 'curvas', 'miolos', 'regioes'):
        print('  ', k, round(len(json.dumps(mapa[k], ensure_ascii=False)) / 1024), 'KB')

    # fachadas
    etapa6.gerar_todas()
    for r in etapa6.REGS:
        shutil.copy(f'out/fachada_{r}.svg', f'{SAIDA}/fachadas/{r}.svg')
    print('fachadas copiadas', len(etapa6.REGS))


if __name__ == '__main__':
    main()
