"""Gera a planta do Bairro Real (etapas 4 e 5) e grava SVGs de conferência em out/."""
import math
import random
import sys

from shapely.geometry import Point
from shapely.ops import unary_union, polygonize

import base
import ruas
from base import P, W, H, REGIOES, SEMENTES
from render import poly_d, line_d, COR_REGIAO

random.seed(2004)


def faces_das_principais(vias):
    linhas = [v.geom for v in vias] + [base.MAPA.exterior]
    rede = unary_union(linhas)
    sementes = [(r, Point(P(*px))) for r, px in SEMENTES]
    out = []
    for f in polygonize(rede):
        if f.area < 3000:      # frestas de cruzamento
            continue
        reg = next((r for r, s in sementes if f.contains(s)), 'mata')
        out.append((reg, f))
    return out


def montar():
    vias = base.construir_principais()
    faces = faces_das_principais(vias)
    mar, praia, costa = base.mar_e_praia(vias)
    lagoa = base.lagoa_poly().difference(base.ilha_poly())
    g = ruas.Gerador(vias, faces)
    locais = g.gerar(base.lagoa_poly())
    fechar_pontas(vias, locais)
    return dict(vias=vias, faces=faces, mar=mar, praia=praia, lagoa=lagoa, locais=locais, verdes=g.areas_verdes,
                gerador=g)


def fechar_pontas(vias, locais, raio=60.0):
    """Nenhuma rua sem saída: cada ponta solta ganha uma ligação até a via mais próxima.
    Só as trilhas que terminam numa cachoeira ou no mirante ficam como estão (são o destino)."""
    import rede
    from shapely.geometry import LineString
    from shapely.ops import nearest_points
    destinos = [Point(p) for p in base.CACHOEIRAS.values()]
    for rodada in range(2):
        todas = vias + locais
        coords, ar = rede.grafo(todas)
        ar = rede.limpar_tocos(coords, ar)
        pontas, comps, grau = rede.diagnostico(coords, ar)
        dono = {}
        for a, b, geom, v in ar:
            dono.setdefault(a, (v, geom))
            dono.setdefault(b, (v, geom))
        novas = 0
        for p in pontas:
            v, geom = dono[p]
            pt = Point(coords[p])
            if v.tipo == 'trilha' and min(pt.distance(d) for d in destinos) < 40:
                continue
            outras = unary_union([e[2] for e in ar if e[2] is not geom and e[2].distance(pt) < raio])
            if outras.is_empty:
                continue
            q = nearest_points(outras, pt)[0]
            if pt.distance(q) < 0.05:
                continue
            seg = ruas.estica(LineString([(pt.x, pt.y), (q.x, q.y)]), 1.5)
            tipo = v.tipo if v.tipo in ('beco', 'trilha', 'calcadao', 'ladeira') else v.tipo
            locais.append(base.Via(f'liga_{v.id}_{novas}', v.nome, tipo, seg, piso=v.piso, regiao=v.regiao))
            novas += 1
        if not novas:
            break


COR_VIA = {
    'anel': '#3a3a3a', 'beiramar': '#3a3a3a', 'av_comercial': '#3a3a3a', 'av_bairro': '#454545',
    'via_industrial': '#4d4d4d', 'av_lagoa': '#454545', 'rua_centro': '#555', 'rua_arborizada': '#5b5b5b',
    'rua_calcamento': '#7b6a58', 'rua_residencial': '#606060', 'rua_conjunto': '#666', 'estrada_terra': '#a8794d',
    'rua_popular': '#6e6e6e', 'estrada_serra': '#6e6255', 'ladeira': '#8a8a8a', 'calcadao': '#d9c9a8',
    'beco': '#9a9a9a', 'trilha': '#8b6b45',
}
COR_PISO = {'areia': '#d8c08a', 'escada': '#b0b0b0'}


def desenhar(c, nome, vb=(0, 0, W, H), w=1500, rotulos=True, grade=True):
    x0, z0, vw, vh = vb
    h = int(w * vh / vw)
    s = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0} {z0} {vw} {vh}" width="{w}" height="{h}">',
         f'<rect x="{x0}" y="{z0}" width="{vw}" height="{vh}" fill="#8fb57c"/>']
    for reg, f in c['faces']:
        cor = COR_REGIAO[REGIOES[reg]['classe']] if reg != 'mata' else '#8fb57c'
        s.append(f'<path d="{poly_d(f)}" fill="{cor}"/>')
    s.append(f'<path d="{poly_d(c["mar"])}" fill="#5aa9d6"/>')
    s.append(f'<path d="{poly_d(c["praia"])}" fill="#f2dc9b"/>')
    s.append(f'<path d="{poly_d(c["lagoa"])}" fill="#5aa9d6"/>')
    for _, _, tipo, g in c['verdes']:
        s.append(f'<path d="{poly_d(g)}" fill="{"#5aa9d6" if tipo == "agua" else "#9cc98a"}"/>')
    for nome_r, r in base.riachos().items():
        s.append(f'<path d="{line_d(r)}" fill="none" stroke="#5aa9d6" stroke-width="8"/>')
    todas = c['vias'] + c['locais']
    ordem = sorted(todas, key=lambda v: base.TIPOS[v.tipo]['w'])
    for v in ordem:
        if v.tipo == 'trilha':
            continue
        s.append(f'<path d="{line_d(v.geom)}" fill="none" stroke="#2a2a2a" stroke-width="{v.w + 1.2}" '
                 f'stroke-linecap="round" stroke-linejoin="round"/>')
    for v in ordem:
        cor = COR_PISO.get(v.piso, COR_VIA[v.tipo])
        extra = ' stroke-dasharray="6 4"' if v.tipo == 'trilha' else ''
        s.append(f'<path d="{line_d(v.geom)}" fill="none" stroke="{cor}" stroke-width="{v.w}" '
                 f'stroke-linecap="round" stroke-linejoin="round"{extra}/>')
    if grade:
        for x in range(0, 3001, 500):
            s.append(f'<line x1="{x}" y1="0" x2="{x}" y2="2000" stroke="#fff" stroke-width="2" opacity=".4"/>')
        for z in range(0, 2001, 500):
            s.append(f'<line x1="0" y1="{z}" x2="3000" y2="{z}" stroke="#fff" stroke-width="2" opacity=".4"/>')
    if rotulos:
        fs = max(10, vw / 75)
        for reg, f in c['faces']:
            if reg == 'mata':
                continue
            p = f.representative_point()
            s.append(f'<text x="{p.x:.0f}" y="{p.y:.0f}" font-size="{fs:.0f}" text-anchor="middle" '
                     f'font-family="sans-serif" fill="#222" stroke="#fff" stroke-width="{fs/8:.1f}" '
                     f'paint-order="stroke">{REGIOES[reg]["nome"]}</text>')
    s.append('</svg>')
    open(f'out/{nome}.svg', 'w').write('\n'.join(s))


if __name__ == '__main__':
    c = montar()
    desenhar(c, 'etapa4_ruas')
    from collections import Counter
    cnt = Counter(v.tipo for v in c['locais'])
    km = Counter()
    for v in c['vias'] + c['locais']:
        km[v.tipo] += v.geom.length / 1000
    print('vias locais', len(c['locais']))
    for t, n in sorted(km.items(), key=lambda t: -t[1]):
        print(f'  {t:16s} {n:6.2f} km  ({cnt.get(t, 0)} trechos locais)')
    print('total km', round(sum(km.values()), 1))
