"""Trânsito e ônibus (entrega 5).

Lê a cidade pronta (docs/mapa/cidade.json e public/mapa/cidade.json, sem mudar nenhum dos dois) e
monta a rede por onde os carros andam: os trechos de rua entre um cruzamento e outro, o tipo de
cada cruzamento, os semáforos com o lugar de cada poste, as faixas pintadas e as linhas de ônibus
com os pontos dos dois lados da rua. Grava src/world/city/transito.json.

As posições ao longo de uma rua (s) são em metros no eixo dela, como no arquivo do mapa.
"""
import base64
import collections
import gzip
import heapq
import json
import math
import os

from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import substring

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.join(AQUI, '..', '..')
B = 250
PEDESTRE = {'calcadao', 'beco', 'trilha', 'caminho'}
# importância da rua: quem tem menos espera quem tem mais
CLASSE = {'anel': 6, 'av_comercial': 6, 'beiramar': 5, 'av_bairro': 5, 'via_industrial': 4, 'av_lagoa': 4, 'rua_centro': 4,
          'rua_arborizada': 3, 'rua_calcamento': 2, 'rua_residencial': 2, 'rua_conjunto': 2, 'rua_popular': 1,
          'estrada_terra': 1, 'estrada_serra': 1, 'ladeira': 0}
COLADO = 9
# maior cruzamento que pode nascer da junção de dois vizinhos (m, de ponta a ponta)
GRANDE = 82
LIVRE, SEMAFORO, ROTATORIA, PREFERENCIAL = range(4)
TIPO = {'semaforo': SEMAFORO, 'rotatoria': ROTATORIA, 'preferencial': PREFERENCIAL}


def le():
    c = json.load(open(os.path.join(RAIZ, 'docs', 'mapa', 'cidade.json')))
    g = json.load(open(os.path.join(RAIZ, 'public', 'mapa', 'cidade.json')))
    m = json.loads(gzip.decompress(base64.b64decode(g['mapa'])))
    ch = gzip.decompress(base64.b64decode(g['chao']))
    return c, m, ch


class Chao:
    """Altura do terreno (m) em qualquer ponto."""

    def __init__(self, m, bruto):
        import numpy as np
        nx, nz = m['chao']['nx'], m['chao']['nz']
        d = np.frombuffer(bruto[:nx * nz * 2], dtype='<i2').reshape(nz, nx).astype('int32')
        self.h = np.cumsum(d, axis=1) / 100
        self.p = m['chao']['passo']

    def __call__(self, x, z):
        i, j = min(self.h.shape[0] - 2, max(0, int(z / self.p))), min(self.h.shape[1] - 2, max(0, int(x / self.p)))
        a, b = x / self.p - j, z / self.p - i
        h = self.h
        return (h[i, j] * (1 - a) + h[i, j + 1] * a) * (1 - b) + (h[i + 1, j] * (1 - a) + h[i + 1, j + 1] * a) * b


def eixo(v):
    x = z = 0
    o = []
    for i in range(0, len(v['pts']), 2):
        x, z = x + v['pts'][i], z + v['pts'][i + 1]
        o.append((x / 10, z / 10))
    return LineString(o)


def rede(c, m):
    """Cruzamentos (nós) e trechos de rua entre eles."""
    vias = []
    for i, v in enumerate(m['vias']):
        if v['tipo'] in PEDESTRE:
            continue
        L = eixo(v)
        ct = v.get('cortes', [])
        cortes = []
        for k in range(0, len(ct), 2):
            a, b = ct[k] / 10, min(L.length, ct[k + 1] / 10)
            # duas rotatórias vizinhas com as entradas emendadas: o meio do caminho separa uma da outra
            cs = sorted(s for r in m['rotatorias'] for P in [Point(r['c'][0] / 10, r['c'][1] / 10)]
                        if L.distance(P) < 3 for s in [L.project(P)] if a <= s <= b)
            for q, w in zip(cs, cs[1:]):
                cortes.append((a, (q + w) / 2 - 2))
                a = (q + w) / 2 + 2
            cortes.append((a, b))
        vias.append(dict(i=i, v=v, L=L, cortes=cortes))
    fundidos = set()
    # pedaços cobertos pela placa de um cruzamento: os que se tocam são o mesmo cruzamento
    ped = []
    for e in vias:
        for k, (a, b) in enumerate(e['cortes']):
            ped.append(dict(e=e, a=a, b=b, g=substring(e['L'], a, b).buffer(max(1.0, e['v']['pista'] / 2 - 0.5), cap_style='flat')))
    pai = list(range(len(ped)))
    rots = [Point(r['c'][0] / 10, r['c'][1] / 10) for r in m['rotatorias']]
    # (de qual rotatória é cada grupo: uma nunca se junta com outra)
    rot = [next((k for k, P in enumerate(rots) if p['g'].distance(P) < 1), None) for p in ped]

    def acha(q):
        while pai[q] != q:
            pai[q] = pai[pai[q]]
            q = pai[q]
        return q
    # dois cruzamentos quase encostados na mesma rua (não cabe um carro parado no meio) viram um só
    ordem = sorted(range(len(ped)), key=lambda i: (ped[i]['e']['i'], ped[i]['a']))
    juntos = []
    for i, j in zip(ordem, ordem[1:]):
        vao = ped[j]['a'] - ped[i]['b']
        if ped[i]['e'] is ped[j]['e'] and vao < COLADO and rot[i] is None and rot[j] is None:
            juntos.append((vao, i, j))
    arv = STRtree([p['g'] for p in ped])
    for i, p in enumerate(ped):
        for j in arv.query(p['g'], 'intersects'):
            if j == i or ped[j]['e'] is p['e']:
                continue
            u, w = acha(i), acha(int(j))
            if u == w or (rot[u] is not None and rot[w] is not None and rot[u] != rot[w]):
                continue
            pai[u] = w
            rot[w] = rot[w] if rot[w] is not None else rot[u]
    # (só depois: um pedaço de beco no meio não conta, e rotatória não se junta com nada)
    quem = collections.defaultdict(set)
    ate = {}
    for i, p in enumerate(ped):
        u = acha(i)
        quem[u].add(id(p['e']))
        x0, z0, x1, z1 = p['g'].bounds
        a, b, c_, d = ate.get(u, (x0, z0, x1, z1))
        ate[u] = (min(a, x0), min(b, z0), max(c_, x1), max(d, z1))
    for vao, i, j in sorted(juntos):
        u, w = acha(i), acha(j)
        # (e um encontro de muitas ruas não vira um cruzamento do tamanho de um quarteirão)
        a, b = ate[u], ate[w]
        soma = (min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3]))
        grande = vao > 2.5 and math.hypot(soma[2] - soma[0], soma[3] - soma[1]) > GRANDE
        if u != w and len(quem[u]) > 1 and len(quem[w]) > 1 and rot[u] is None and rot[w] is None and not grande:
            ate[w] = soma
            pai[u] = w
            quem[w] |= quem[u]
            fundidos.add((ped[i]['e']['i'], ped[i]['b']))
    grupos = collections.defaultdict(list)
    for i, p in enumerate(ped):
        grupos[acha(i)].append(p)
    nos = []
    for g in grupos.values():
        if len({id(p['e']) for p in g}) < 2:
            continue            # só um beco ou uma emenda: não interrompe a rua
        k = len(nos)
        for p in g:
            p['no'] = k
        nos.append(dict(ped=g, tipo=LIVRE, arm=[], rot=rot[acha(ped.index(g[0]))]))
    trechos = []
    for e in vias:
        meus = sorted((p for p in ped if p['e'] is e and 'no' in p), key=lambda p: p['a'])
        de, no = 0.0, -1
        for p in meus + [None]:
            ate = p['a'] if p else e['L'].length
            fim = p['no'] if p else -1
            solto = (no < 0 or fim < 0) and ate - de < 12
            if ate - de > 0.05 and not (no == fim and ate - de < 20) and not solto:
                t = len(trechos)
                trechos.append(dict(e=e, s0=de, s1=ate, a=no, b=fim))
                if no >= 0:
                    nos[no]['arm'].append((t, 0))
                if fim >= 0:
                    nos[fim]['arm'].append((t, 1))
            if p:
                de, no = p['b'], p['no']
    # lugar e tipo de cada cruzamento
    for n in nos:
        ps = [t for q in n['arm'] for t in [ponta(trechos, q)]]
        n['x'] = sum(p[0] for p in ps) / max(1, len(ps))
        n['z'] = sum(p[1] for p in ps) / max(1, len(ps))
    for z in c['cruzamentos']:
        if z['tipo'] == 'rotatoria':
            continue
        P = Point(z['pos'])
        n = min(nos, key=lambda n: (min(p['g'].distance(P) for p in n['ped']), math.hypot(n['x'] - z['pos'][0], n['z'] - z['pos'][1])))
        d = min(p['g'].distance(P) for p in n['ped'])
        if d > 8:
            print(f"  aviso: {z['tipo']} {z['vias']} longe de qualquer cruzamento ({d:.0f} m)")
            continue
        n['tipo'] = TIPO[z['tipo']]
        n['x'], n['z'] = z['pos']
        n['nome'] = z['vias']
    for n in nos:
        if n['rot'] is None:
            continue
        r = m['rotatorias'][n['rot']]
        n['tipo'] = ROTATORIA
        n['x'], n['z'] = r['c'][0] / 10, r['c'][1] / 10
        n['r'] = r
    return vias, nos, trechos


def ponta(trechos, arm):
    """Ponto da rua onde o trecho encosta no cruzamento, e a direção de quem sai dele."""
    t, fim = trechos[arm[0]], arm[1]
    L = t['e']['L']
    s = t['s1'] if fim else t['s0']
    p = L.interpolate(s)
    q = L.interpolate(max(t['s0'], s - 3) if fim else min(t['s1'], s + 3))
    l = math.hypot(q.x - p.x, q.y - p.y) or 1
    return p.x, p.y, (q.x - p.x) / l, (q.y - p.y) / l


# ------------------------------------------------------------------ semáforos
LINHA = 4.4            # da ponta do cruzamento até a linha de parada


def obstaculos(m):
    """Troncos e postes: [ponto, raio]."""
    o = []
    for k, b in m['blocos'].items():
        bx, bz = (int(q) for q in k.split(','))
        for lista, r in (('arvores', 0.35), ('postes', 0.2)):
            a = b.get(lista, [])
            for i in range(0, len(a), 4):
                o.append(Point(bx * B + a[i] / 10, bz * B + a[i + 1] / 10).buffer(r, quad_segs=3))
    return o


def ang_dif(a, b):
    return abs((a - b + math.pi) % (2 * math.pi) - math.pi)


def semaforos(nos, trechos, arv, m):
    """Quem abre junto com quem, a linha de parada e o poste de cada braço."""
    proto = m['prototipo']
    out = []
    for k, n in enumerate(nos):
        if n['tipo'] != SEMAFORO:
            continue
        arms = n['arm']
        dirs = [ponta(trechos, a) for a in arms]
        cl = [CLASSE[trechos[a[0]]['e']['v']['tipo']] for a in arms]
        # a rua principal é o par de braços mais alinhado e de maior classe
        par = max(((cl[i] + cl[j] - 3 * ang_dif(math.atan2(dirs[i][3], dirs[i][2]), math.atan2(dirs[j][3], dirs[j][2]) + math.pi), i, j)
                   for i in range(len(arms)) for j in range(i + 1, len(arms))))
        lista = []
        for i, a in enumerate(arms):
            t = trechos[a[0]]
            v = t['e']['v']
            meia = v['pista'] / 2
            comp = t['s1'] - t['s0']
            px, pz, dx, dz = dirs[i]
            rec = min(LINHA, comp / 2 - 1)
            # à direita de quem chega (quem chega anda para -d)
            rx, rz = dz, -dx
            no_comeco = math.hypot(n['x'] - 800, n['z'] - 853.4) < 2
            if no_comeco:
                # (no cruzamento do começo a faixa de pedestre e as linhas já estão pintadas)
                rec = {(-1, 0): 5.6, (1, 0): 2.2, (0, 1): 1.0}[(round(dx), round(dz))]
            s = t['s1'] - rec if a[1] else t['s0'] + rec
            # poste: na beira da rua, perto da linha de parada, longe de árvore e de outro poste
            fora = meia + 0.55
            best = None
            L = t['e']['L']
            q = -0.4
            while q < min(9, comp - 1):
                sp = t['s1'] - q if a[1] else t['s0'] + q
                c = L.interpolate(max(0, min(L.length, sp)))
                P = Point(c.x + rx * fora, c.y + rz * fora)
                livre = min((g.distance(P) for g in (arv.geometries[int(j)] for j in arv.query(P.buffer(2.5)))), default=9)
                custo = abs(q - 0.8) + (0 if livre > 0.8 else 20 * (0.8 - livre) + 5)
                if best is None or custo < best[0]:
                    best = (custo, P, livre, q)
                q += 0.2
            _, P, livre, q = best
            if livre < 0.5:
                print(f"  aviso: poste do semáforo de {v['nome']} colado em outra coisa ({livre:.1f} m)")
            lista.append(dict(t=a[0], fim=a[1], g=0 if i in par[1:] else 1, s=s, rec=rec, x=P.x, z=P.y, ang=math.atan2(dz, dx), meia=meia, zebra=rec > 3.9 and not no_comeco, proto=no_comeco))
        n['sem'] = len(out)
        out.append(dict(no=k, bracos=lista))
    return out


# ------------------------------------------------------------------ linhas de ônibus
def caminho(trechos, nos, de, para, largo=True):
    """O menor caminho de quem está saindo do trecho `de` = (trecho, sentido) até entrar em `para`."""
    fila = [(0.0, de, None)]
    veio = {}
    while fila:
        d, q, ant = heapq.heappop(fila)
        if q in veio and not (q == de and ant is not None):
            continue
        if q == para and ant is not None:
            o = [q]
            while ant is not None and ant != de:
                o.append(ant)
                ant = veio[ant]
            return o[::-1]
        if q not in veio:
            veio[q] = ant
        t = trechos[q[0]]
        n = t['b'] if q[1] else t['a']
        if n < 0:
            continue
        for r, fim in nos[n]['arm']:
            if r == q[0] and nos[n]['tipo'] != ROTATORIA:
                continue
            v = trechos[r]['e']['v']
            if largo and (v['pista'] < 6.9 or v['tipo'] in ('ladeira', 'estrada_terra', 'estrada_serra', 'rua_popular')):
                continue
            c = trechos[r]['s1'] - trechos[r]['s0']
            c *= {6: 1, 5: 1, 4: 1.1, 3: 1.4}.get(CLASSE[v['tipo']], 1.8)
            heapq.heappush(fila, (d + c + 12, (r, not fim), q))
    return None


def rotas(c, trechos, nos):
    linhas = []
    for l in c['onibus']['linhas']:
        L = LineString(l['pts'])
        seq = []
        d = 0.0
        while d <= L.length:
            p, q, w = L.interpolate(d), L.interpolate(min(L.length, d + 1)), L.interpolate(max(0, d - 1))
            best = None
            for k, t in enumerate(trechos):
                E = t['e']['L']
                dd = E.distance(p)
                if dd > 1.5 or t['s1'] - t['s0'] < 3:
                    continue
                s = E.project(p)
                if s < t['s0'] or s > t['s1']:
                    continue
                if best is None or dd < best[0]:
                    a, b = E.interpolate(max(0, s - 1)), E.interpolate(min(E.length, s + 1))
                    pe = (b.x - a.x) * (q.x - w.x) + (b.y - a.y) * (q.y - w.y)
                    if abs(pe) < 0.8 * math.hypot(b.x - a.x, b.y - a.y) * math.hypot(q.x - w.x, q.y - w.y):
                        continue            # (a linha só atravessa esta rua)
                    best = (dd, k, pe > 0)
            if best and (not seq or seq[-1][:2] != list(best[1:])):
                seq.append([best[1], best[2], 0])
            if best:
                seq[-1][2] += 1
            d += 1
        # (na rotatória a linha encosta na ponta de ruas em que não entra)
        seq = [(k, f) for k, f, q in seq if q > 6 or q > 0.4 * (trechos[k]['s1'] - trechos[k]['s0'])]
        # um vai e volta no meio da avenida não dá para fazer de ônibus: a linha segue direto
        i = 0
        while i + 1 < len(seq):
            (k0, f0), (k1, f1) = seq[i], seq[i + 1]
            if k0 == k1 and f0 != f1 and nos[trechos[k0]['b'] if f0 else trechos[k0]['a']]['tipo'] != ROTATORIA:
                print('  aviso: linha', l['codigo'], 'ia e voltava em', trechos[k0]['e']['v']['nome'], '- agora passa direto')
                del seq[i:i + 2]
                i = max(0, i - 1)
            else:
                i += 1
        # emenda os pedaços curtos que faltaram
        ida = [seq[0]]
        for q in seq[1:]:
            t0, t1 = trechos[ida[-1][0]], trechos[q[0]]
            if (t0['b'] if ida[-1][1] else t0['a']) != (t1['a'] if q[1] else t1['b']):
                ida += caminho(trechos, nos, ida[-1], q)[:-1]
            ida.append(q)
        volta = [(k, not s) for k, s in ida[::-1]]
        if l['codigo'] == '400':
            # a circular dá a volta inteira, uma em cada sentido
            for nome, r in (('400', ida), ('400', volta)):
                fecha = caminho(trechos, nos, r[-1], r[0])
                linhas.append(dict(cod=nome, l=l, rota=r + fecha[:-1], ida=len(r)))
        else:
            vira = caminho(trechos, nos, ida[-1], volta[0])
            torna = caminho(trechos, nos, volta[-1], ida[0])
            linhas.append(dict(cod=l['codigo'], l=l, rota=ida + vira[:-1] + volta + torna[:-1], ida=len(ida)))
    return linhas


def nomeia(c, x, z, usados, vias, via):
    """O ponto leva o nome do serviço mais conhecido por perto; sem nenhum, o da rua que cruza."""
    peso = {'terminal': 90, 'hospital': 60, 'supermercado': 40, 'shopping': 60, 'igreja': 40, 'escola': 30, 'delegacia': 50, 'prefeitura': 50, 'mercado': 50,
            'praca': 40, 'hotel': 30, 'fabrica': 20, 'posto': 20, 'bombeiros': 50, 'estadio': 60, 'campo': 30}
    cand = []
    for s in c['servicos']:
        d = math.hypot(s['pos'][0] - x, s['pos'][1] - z)
        if d < 95 + peso.get(s['tipo'], 0) / 2:
            cand.append((d - peso.get(s['tipo'], 0), s['nome']))
    for _, n in sorted(cand):
        if n not in usados:
            return n
    P = Point(x, z)
    for d, n in sorted((e['L'].distance(P), e['v']['nome']) for e in vias if e['v']['nome'] != via):
        n = f'{via} com {n}' if n else via
        if n not in usados:
            return n
    return via


def paradas(c, m, vias, nos, trechos, linhas, arv, casas, chao, becos):
    """Pontos dos dois lados da rua, nos lugares marcados no mapa."""
    P = c['onibus']['paradas']
    nome = {}
    usados = set()
    pontos = []
    achado = {}
    pista = [(e['L'].buffer(e['v']['pista'] / 2 + 0.1, cap_style='flat'), e) for e in vias]
    for ln in linhas:
        ln['pontos'] = []
        r = ln['rota']
        ini = [0]
        for k, s in r:
            ini.append(ini[-1] + trechos[k]['s1'] - trechos[k]['s0'])
        for pid in ln['l']['paradas']:
            x, z = P[pid]['pos']
            for lado in ((0, ln['ida']), (ln['ida'], len(r))) if ln['cod'] != '400' else ((0, len(r)),):
                best = None
                for i in range(*lado):
                    k, frente = r[i]
                    t = trechos[k]
                    L = t['e']['L']
                    if t['s1'] - t['s0'] < 24:
                        continue
                    s0 = L.project(Point(x, z))
                    c0 = L.interpolate(s0)
                    if math.hypot(c0.x - x, c0.y - z) > 70:
                        continue
                    v = t['e']['v']
                    # s = onde para a porta da frente; o ônibus fica 10 m para trás e 1,5 m para a frente
                    a, b = (t['s0'] + 12.5, t['s1'] - 9) if frente else (t['s0'] + 9, t['s1'] - 12.5)
                    if b < a:
                        a, b = (t['s0'] + 11, t['s1'] - 5) if frente else (t['s0'] + 5, t['s1'] - 11)
                    q = a
                    while q <= b:
                        cp = L.interpolate(q)
                        d = math.hypot(cp.x - x, cp.y - z)
                        if d < 110 and (best is None or d < best[0]):
                            g = lugar(L, q, frente, v, arv, casas, pista, chao, [(p['s'][0] / 10 - 8, p['s'][-1] / 10 + 8) for p in m['pontes'] if p['v'] == t['e']['i']], becos)
                            if g is not None and d + g[0] < (best[0] if best else 1e9):
                                best = (d + g[0], i, k, q, frente, v, g)
                        q += 1.0
                if best is None:
                    print('  aviso: sem lugar para o ponto', pid, 'da', ln['cod'], (x, z), lado)
                    continue
                _, i, k, q, frente, v, g = best
                # duas linhas que param no mesmo lado da mesma rua usam o mesmo ponto
                jj = next((j for j, o in enumerate(pontos) if o['k'] == k and o['f'] == frente and abs(o['s'] - q) < 60 and (o['pid'] == pid or abs(o['s'] - q) < 40)), None)
                if jj is None:
                    if pid not in nome:
                        nome[pid] = nomeia(c, x, z, usados, vias, v['nome'])
                        usados.add(nome[pid])
                    jj = len(pontos)
                    pontos.append(dict(pid=pid, k=k, s=q, f=frente, g=g, v=v, linhas=set(), nome=nome[pid]))
                o = pontos[jj]
                o['linhas'].add(ln['cod'])
                if not any(e[1] == jj for e in ln['pontos']):
                    ln['pontos'].append((i, jj, ini[i] + (o['s'] - trechos[k]['s0'] if frente else trechos[k]['s1'] - o['s'])))
        ln['pontos'].sort(key=lambda e: e[2])
        ln['comp'] = ini[-1]
    return pontos


def lugar(L, s, frente, v, arv, casas, pista, chao, pontes, becos):
    """Cabe um ponto aqui? Devolve (custo, x, z, ângulo para a rua, tipo de abrigo) do poste do ponto."""
    a, b = L.interpolate(max(0, s - 1)), L.interpolate(min(L.length, s + 1))
    c = L.interpolate(s)
    l = math.hypot(b.x - a.x, b.y - a.y)
    dx, dz = (b.x - a.x) / l, (b.y - a.y) / l
    if not frente:
        dx, dz = -dx, -dz
    rx, rz = -dz, dx                    # à direita de quem anda
    meia = v['pista'] / 2
    cal = (v['largura'] - v['pista']) / 2 if v['calcada'] else 0
    if any(a <= s <= b for a, b in pontes):
        return None
    # sem barranco do lado
    if cal == 0:
        h = [chao(c.x + dx * q + rx * (meia + o), c.y + dz * q + rz * (meia + o)) for q in (-5, 0) for o in (-0.5, 2)]
        if max(h) - min(h) > 0.55:
            return None
    # reta o bastante para o ônibus encostar
    t0, t1 = L.interpolate(max(0, s - 9)), L.interpolate(min(L.length, s + 5))
    lt = math.hypot(t1.x - t0.x, t1.y - t0.y)
    curva = abs((t1.x - t0.x) * dz - (t1.y - t0.y) * dx) / lt
    if curva > 0.12:
        return None

    def caixa(a0, a1, o0, o1):
        return Polygon([(c.x + dx * q + rx * (meia + o), c.y + dz * q + rz * (meia + o)) for q, o in ((a0, o0), (a1, o0), (a1, o1), (a0, o1))])
    # abrigo atrás da porta; onde a calçada é estreita fica só o poste
    largo = cal >= 2.4 or cal == 0
    abr = caixa(-4.9, -1.2, 0.3, 1.9)
    livre = caixa(-0.8, 1.0, 0.0, min(1.6, cal or 1.6))
    if any(arv.geometries[int(j)].distance(livre) < 0.25 for j in arv.query(livre.buffer(1))):
        return None
    if len(casas.query(livre, 'intersects')) or any(g.intersects(livre) and e['L'] is not L for g, e in pista):
        return None
    # nada na boca de beco, escadaria ou calçadão
    if len(becos.query(livre, 'intersects')):
        return None
    if len(becos.query(abr if cal else caixa(-5.3, 1.6, -0.2, 2.4), 'intersects')):
        largo = False
    if len(casas.query(abr, 'intersects')) or any(g.intersects(abr) and e['L'] is not L for g, e in pista):
        largo = False
    if any(arv.geometries[int(j)].distance(abr) < 0.1 for j in arv.query(abr.buffer(1))):
        largo = False
    p = (c.x + rx * (meia + 0.45), c.y + rz * (meia + 0.45))
    return (0 if largo else 25, p[0], p[1], math.atan2(-rz, -rx), (2 if cal == 0 else 1) if largo else 0)


REC = 18              # números por casa no arquivo do mapa


def casas_de(m):
    o = []
    for k, b in m['blocos'].items():
        bx, bz = (int(q) for q in k.split(','))
        a = b.get('casas', [])
        for i in range(0, len(a), REC):
            x, z, ang, w, d = bx * B + a[i] / 10, bz * B + a[i + 1] / 10, a[i + 2] / 1000, a[i + 3] / 10, a[i + 4] / 10
            ux, uz = math.cos(ang), math.sin(ang)
            o.append(Polygon([(x + ux * u * d / 2 - uz * v * w / 2, z + uz * u * d / 2 + ux * v * w / 2) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))]))
    for x0, z0, x1, z1 in m['prototipo']:
        pass
    return o


def becos_de(m):
    """Becos, escadarias e trilhas, com a boca: por aqui se passa a pé, nenhum ponto pode tapar."""
    o = []
    for v in m['vias']:
        if v['tipo'] in PEDESTRE and v['tipo'] != 'calcadao':
            q = list(eixo(v).coords)
            pontas = []
            for (x0, z0), (x1, z1) in ((q[0], q[1]), (q[-1], q[-2])):
                l = math.hypot(x0 - x1, z0 - z1) or 1
                pontas.append((x0 + (x0 - x1) / l * 4, z0 + (z0 - z1) / l * 4))
            o.append(LineString([pontas[0], *q, pontas[1]]).buffer(v['largura'] / 2 + 0.5, cap_style='flat'))
    return o


def main():
    c, m, ch = le()
    vias, nos, trechos = rede(c, m)
    arv = STRtree(obstaculos(m))
    casas = STRtree(casas_de(m))
    sem = semaforos(nos, trechos, arv, m)
    linhas = rotas(c, trechos, nos)
    pontos = paradas(c, m, vias, nos, trechos, linhas, arv, casas, Chao(m, ch), STRtree(becos_de(m)))
    print(len(vias), 'ruas;', len(nos), 'cruzamentos;', len(trechos), 'trechos;', round(sum(t['s1'] - t['s0'] for t in trechos)), 'm')
    print(len(sem), 'semáforos com', sum(len(s['bracos']) for s in sem), 'postes')
    for l in linhas:
        ns = []
        for i, j, s in l['pontos']:
            ns.append(pontos[j]['nome'])
        r = l['rota']
        # confere: cada trecho começa onde o outro acabou
        for (k0, f0), (k1, f1) in zip(r, r[1:] + r[:1]):
            a, b = trechos[k0], trechos[k1]
            assert (a['b'] if f0 else a['a']) == (b['a'] if f1 else b['b']), (l['cod'], k0, k1)
            assert k0 != k1 or nos[a['b'] if f0 else a['a']]['tipo'] == ROTATORIA
        esp = [round(b[2] - a[2]) for a, b in zip(l['pontos'], l['pontos'][1:])]
        print(l['cod'], len(r), 'trechos', round(l['comp']), 'm', len(l['pontos']), 'pontos; entre eles', min(esp), 'a', max(esp), 'm')
        print('    ', ' > '.join(ns))
    print(len(pontos), 'pontos:', collections.Counter(p['g'][4] for p in pontos))
    grava(vias, nos, trechos, sem, linhas, pontos)


def grava(vias, nos, trechos, sem, linhas, pontos):
    d10 = lambda q: round(q * 10)
    m3 = lambda q: round(q * 1000)
    out = dict(
        # [x, z, tipo] de cada cruzamento (0 livre, 1 semáforo, 2 rotatória, 3 preferencial)
        nos=[q for n in nos for q in (d10(n['x']), d10(n['z']), n['tipo'])],
        # [rua, s0, s1, cruzamento em s0, cruzamento em s1]
        trechos=[q for t in trechos for q in (t['e']['i'], math.ceil(t['s0'] * 10), math.floor(t['s1'] * 10), t['a'], t['b'])],
        # cada semáforo: [cruzamento, [trecho, ponta, grupo, s da linha, x, z, ângulo de quem chega, meia pista, faixa de pedestre] por braço]
        semaforos=[[s['no'], [[b['t'], b['fim'], b['g'], d10(b['s']), d10(b['x']), d10(b['z']), m3(b['ang']), d10(b['meia']), int(b['zebra'])] for b in s['bracos']]] for s in sem],
        # pontos de ônibus: [x, z do poste, ângulo para a rua, abrigo (0 só poste, 1 na calçada, 2 em plataforma), trecho, s, sentido, nome, linhas]
        pontos=[[d10(p['g'][1]), d10(p['g'][2]), m3(p['g'][3]), p['g'][4], p['k'], d10(p['s']), int(p['f']), p['nome'], sorted(p['linhas'])] for p in pontos],
        # linhas: rota = trecho * 2 + sentido; pontos = [lugar na rota, ponto]
        linhas=[dict(codigo=l['cod'], nome=l['l']['nome'], cor=l['l']['cor'], rota=[k * 2 + int(f) for k, f in l['rota']], ida=l['ida'],
                     pontos=[q for i, j, _ in l['pontos'] for q in (i, j)]) for l in linhas],
    )
    cam = os.path.join(RAIZ, 'src', 'world', 'city', 'transito.json')
    json.dump(out, open(cam, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(os.path.getsize(cam) // 1024, 'KB')


if __name__ == '__main__':
    main()
