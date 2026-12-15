"""Números finais para a página (etapas 4 a 7)."""
import json, pickle, statistics
from collections import Counter, defaultdict
from shapely.geometry import Polygon, LineString
import gen, rede, base, servicos

c = json.load(open('../../docs/mapa/cidade.json'))
d = pickle.load(open('out/etapa5.pkl', 'rb'))
est = json.load(open('../../docs/mapa/estatistica.json'))
N = {}
# km por tipo de via
km = Counter()
for v in c['vias']:
    km[v['tipo']] += LineString([(p[0], p[1]) for p in v['pts']]).length
N['km_tipo'] = {k: round(v / 1000, 2) for k, v in sorted(km.items(), key=lambda kv: -kv[1])}
N['km_total'] = round(sum(km.values()) / 1000, 1)
# conectividade
cm = gen.montar()
todas = cm['vias'] + cm['locais']
coords, ar = rede.grafo(todas)
ar = rede.limpar_tocos(coords, ar)
pontas, comps, grau = rede.diagnostico(coords, ar)
N['componentes'] = len(comps) if hasattr(comps, '__len__') else comps
N['pontas'] = len(pontas)
N['nos'] = len(coords)
# lotes por região: quantidade, mediana de área, frente e fundo
por = defaultdict(list)
for l in c['lotes']:
    por[l['regiao']].append(l)
N['lotes_regiao'] = {}
for r, ls in por.items():
    areas = [Polygon(l['contorno']).area for l in ls if not l.get('casa_de_fundo')]
    N['lotes_regiao'][r] = dict(n=len(ls), fundo=sum(1 for l in ls if l.get('casa_de_fundo')),
                                area=round(statistics.median(areas)) if areas else 0,
                                frente=round(statistics.median([l['largura'] for l in ls if not l.get('casa_de_fundo')]), 1) if areas else 0,
                                fundo_m=round(statistics.median([l['fundo_m'] for l in ls if not l.get('casa_de_fundo')]), 1) if areas else 0)
N['casas_de_fundo'] = sum(1 for l in c['lotes'] if l.get('casa_de_fundo'))
N['miolos'] = dict(Counter(m['uso'] for m in c['miolos']))
N['quadras'] = len(c['quadras'])
N['cruzamentos'] = dict(Counter(j['tipo'] for j in c['cruzamentos']))
N['servicos_grupo'] = dict(Counter(s['grupo'] for s in c['servicos']))
N['servicos_tipo'] = dict(Counter(s['tipo'] for s in c['servicos']))
N['cobertura'] = {k: list(v) for k, v in d['cobertura'].items()}
N['onibus'] = [dict(codigo=l['codigo'], nome=l['nome'], cor=l['cor'], km=round(l['comprimento'] / 1000, 2),
                    paradas=len(l['paradas']), volta=l['volta_min']) for l in c['onibus']['linhas']]
N['paradas'] = len(c['onibus']['paradas'])
N['predios'] = est['por_modelo']
N['vizinhos'] = est['vizinhos']
N['fora_regra'] = est['fora_da_regra']
N['kb_json'] = est['kb_json']
N['kb_relevo'] = est['kb_relevo']
N['relevo'] = [c['relevo']['min'], c['relevo']['max']]
N['blocos_com_algo'] = est['blocos_com_algo']
N['contornos'] = est['contornos']
N['contornos_com_defeito'] = est['contornos_com_defeito']
# população estimada: casas x moradores por casa
mor = {'popular': 4.2, 'conjunto': 4.0, 'media': 3.4, 'rica': 3.2, 'rural': 4.0, 'praia': 2.5, 'centro': 1.0}
pop = 0
for l in c['lotes']:
    p = l['predio']
    cl = p.get('classe')
    if cl in mor:
        pop += mor[cl] * (1 if cl != 'centro' else max(0, p.get('andares', 1) - 1))
N['populacao'] = int(round(pop, -2))
# prédios por região e andares mais comuns (para a etapa 6)
N['andares'] = dict(Counter(l['predio'].get('andares') for l in c['lotes'] if 'andares' in l['predio']))
json.dump(N, open('../../docs/mapa/numeros.json', 'w'), ensure_ascii=False, indent=1)
print(json.dumps({k: v for k, v in N.items() if k not in ('servicos_tipo',)}, ensure_ascii=False)[:3000])
