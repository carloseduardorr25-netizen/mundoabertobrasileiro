"""Rede viária como grafo: nós nos cruzamentos, arestas nos trechos. Acha pontas soltas e ilhas."""
import math
from collections import defaultdict

from shapely.geometry import LineString, Point, MultiLineString
from shapely.ops import unary_union, linemerge


def grafo(vias, tol=0.05):
    """Divide todas as vias nos cruzamentos. Devolve nós, arestas [(a, b, geom, via)]."""
    todas = unary_union([v.geom for v in vias])          # nodifica tudo
    segs = list(getattr(todas, 'geoms', [todas]))
    # qual via deu origem a cada pedaço: a de maior sobreposição
    from shapely.strtree import STRtree
    geoms = [v.geom for v in vias]
    arv = STRtree(geoms)
    nos = {}
    def no(c):
        k = (round(c[0] / tol), round(c[1] / tol))
        if k not in nos:
            nos[k] = (len(nos), c)
        return nos[k][0]
    arestas = []
    for s in segs:
        if s.length < 1e-6:
            continue
        cand = arv.query(s.buffer(0.01))
        meio = s.interpolate(0.5, normalized=True)
        dono = min(cand, key=lambda i: geoms[i].distance(meio)) if len(cand) else None
        a, b = no(s.coords[0]), no(s.coords[-1])
        arestas.append((a, b, s, vias[dono] if dono is not None else None))
    coords = {i: c for (i, c) in nos.values()}
    return coords, arestas


def limpar_tocos(coords, arestas, max_len=3.0):
    """Remove os toquinhos de 1,5 m que sobram além dos cruzamentos (pontas de encaixe)."""
    mudou = True
    while mudou:
        mudou = False
        grau = defaultdict(int)
        for a, b, g, v in arestas:
            grau[a] += 1
            grau[b] += 1
        novas = []
        for a, b, g, v in arestas:
            if (grau[a] == 1 or grau[b] == 1) and g.length <= max_len:
                mudou = True
                continue
            novas.append((a, b, g, v))
        arestas = novas
    return arestas


def diagnostico(coords, arestas):
    grau = defaultdict(int)
    adj = defaultdict(set)
    for a, b, g, v in arestas:
        grau[a] += 1
        grau[b] += 1
        adj[a].add(b)
        adj[b].add(a)
    pontas = [n for n, d in grau.items() if d == 1]
    # componentes
    vistos, comps = set(), []
    for n in adj:
        if n in vistos:
            continue
        pilha, comp = [n], []
        vistos.add(n)
        while pilha:
            x = pilha.pop()
            comp.append(x)
            for y in adj[x]:
                if y not in vistos:
                    vistos.add(y)
                    pilha.append(y)
        comps.append(comp)
    comps.sort(key=len, reverse=True)
    return pontas, comps, grau
