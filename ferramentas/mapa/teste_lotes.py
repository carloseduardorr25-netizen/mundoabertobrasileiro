import time, sys
import gen, quadras
from collections import Counter
t = time.time()
c = gen.montar()
qs = quadras.quadras(c)
print('quadras', len(qs), 'em %.1fs' % (time.time() - t))
cnt = Counter(q['regiao'] for q in qs)
print(dict(cnt))
t = time.time()
ls, miolos = quadras.lotes(qs, c['vias'] + c['locais'])
print('lotes', len(ls), 'em %.1fs' % (time.time() - t))
cl = Counter(l['regiao'] for l in ls)
import statistics
for r, n in cl.most_common():
    areas = [l['geom'].area for l in ls if l['regiao'] == r]
    print(f'  {r:12s} {n:5d} lotes  área mediana {statistics.median(areas):7.0f} m²')
import pickle
pickle.dump((qs, ls, miolos), open('out/lotes.pkl', 'wb'))
print('casas de fundo', sum(1 for l in ls if l['fundo']), 'miolos', len(miolos), Counter(m['uso'] for m in miolos))
