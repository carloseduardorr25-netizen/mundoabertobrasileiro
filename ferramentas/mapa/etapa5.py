import pickle, time, sys
from collections import Counter
import gen, quadras, servicos

t = time.time()
c = gen.montar()
qs = quadras.quadras(c)
ls, miolos, becos = quadras.lotes(qs, c['vias'] + c['locais'])
print('base pronta %.1fs' % (time.time() - t), len(ls), 'lotes,', len(becos), 'becos novos com',
      sum(1 for l in ls if l['fundo']), 'lotes')
S = servicos.Servicos(c, qs, ls, miolos)
j = S.cruzamentos()
print('cruzamentos', Counter(x['tipo'] for x in j))
S.nucleo_inicial()
S.distribuir()
print('serviços', len(S.pois))
print(Counter(p['tipo'] for p in S.pois))
S.onibus()
for l in S.linhas:
    print('linha', l['codigo'], l['nome'], l['comprimento'], 'm', len(l['paradas']), 'paradas, volta', l['volta_min'], 'min')
print('paradas', len(S.paradas))
print('cobertura', S.cobertura())
print('início', S.inicio['x'], S.inicio['z'])
print('tempo %.1fs' % (time.time() - t))
pickle.dump(dict(qs=qs, ls=ls, miolos=miolos, becos=becos, pois=S.pois, juncoes=S.juncoes,
                 linhas=[dict(l, geom=list(l['geom'].coords)) for l in S.linhas],
                 paradas=[dict(p, linhas=sorted(p['linhas'])) for p in S.paradas], inicio=S.inicio,
                 cobertura=S.cob), open('out/etapa5.pkl', 'wb'))
