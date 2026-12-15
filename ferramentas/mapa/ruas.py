"""Ruas de dentro de cada região (etapa 4). Cada bairro tem um traçado próprio:

  Centro          grade ortogonal de ruas largas, com um trecho de calçadão
  Residencial     grade regular (nomes de estados)
  Área Pública    poucas ruas, lotes grandes
  Esperança       grade rígida de conjunto habitacional (Rua 1, Rua A...)
  Vila Nova       grade torta: ruas que "não batem", becos, calçamento
  Vila do Morro   ruas nas curvas de nível + becos e escadarias morro abaixo
  Bairro Alto     ruas curvas em anéis, lago no meio
  Jardim          ruas curvas com lagoinha
  Palmeiras       anel oval com ruas retas por dentro
  Distrito/Zona   grade larga para caminhão
  Praia           acessos perpendiculares à orla
  Lagoa           calçadão em volta da água
  Rural           estradas de terra sinuosas
  Serra           estrada do mirante em espiral e trilhas
"""
import math
import random
from collections import defaultdict

import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union, nearest_points, polygonize, substring

import base
from base import P, Via, chaikin

NOMES = {
    'centro_ns': ['Rua da Matriz', 'Rua do Rosário', 'Rua da Estação', 'Rua do Mercado', 'Rua dos Ourives',
                  'Rua da Feira', 'Rua Formosa', 'Rua da Ponte', 'Rua do Ouvidor', 'Rua da Alfândega'],
    'residencial_ns': ['Rua Pernambuco', 'Rua Paraíba', 'Rua Bahia', 'Rua Alagoas', 'Rua Sergipe', 'Rua Piauí',
                       'Rua Maranhão', 'Rua Goiás', 'Rua Pará'],
    'residencial_eo': ['Rua Minas Gerais', 'Rua Paraná', 'Rua Santa Catarina', 'Rua Amazonas', 'Rua Acre'],
    'publica_ns': ['Rua da Escola', 'Rua do Hospital', 'Rua da Delegacia', 'Rua do Fórum', 'Rua da Biblioteca',
                   'Rua do Posto'],
    'esperanca_ns': ['Rua A', 'Rua B', 'Rua C', 'Rua D', 'Rua E'],
    'esperanca_eo': ['Rua 1', 'Rua 2', 'Rua 3', 'Rua 4', 'Rua 5', 'Rua 6'],
    'vilanova_ns': ['Rua São José', 'Rua Santa Luzia', 'Rua São Francisco', 'Rua Santo Antônio', 'Rua da Paz',
                    'Rua Nova', 'Rua São Pedro', 'Rua Santa Rita', 'Rua São Benedito', 'Rua Santa Clara'],
    'vilanova_eo': ['Rua das Flores do Campo', "Rua da Caixa d'Água", 'Rua Boa Esperança', 'Rua do Sossego',
                    'Rua São Jorge', 'Rua da Alegria'],
    'vilanova_sul': ['Rua Padre Cícero', 'Rua Frei Damião', 'Rua Dom Bosco', 'Rua São Cristóvão',
                     'Rua Santa Teresinha', 'Rua São Sebastião', 'Rua Santa Inês', 'Rua São Lucas',
                     'Rua São Mateus', 'Rua Santa Mônica'],
    'distrito_ns': ['Rua da Oficina', 'Rua do Ferro-Velho', 'Rua da Serralheria', 'Rua dos Depósitos'],
    'industrial_ns': ['Rua da Fábrica', 'Rua dos Galpões', 'Rua da Chaminé', 'Rua das Caldeiras'],
    'industrial_eo': ['Rua dos Silos', 'Rua da Balança', 'Rua dos Caminhoneiros'],
    'alto': ['Rua das Esmeraldas', 'Rua dos Rubis', 'Rua das Safiras', 'Rua dos Topázios', 'Rua das Turmalinas',
             'Rua dos Diamantes', 'Rua das Pérolas', 'Rua das Ametistas', 'Rua dos Cristais', 'Rua das Opalas'],
    'jardim': ['Rua das Orquídeas', 'Rua das Margaridas', 'Rua dos Girassóis', 'Rua das Hortênsias',
               'Rua das Violetas', 'Rua das Begônias', 'Rua dos Lírios', 'Rua das Camélias', 'Rua das Dálias',
               'Rua das Azaleias'],
    'palmeiras': ['Rua dos Coqueiros', 'Rua das Carnaúbas', 'Rua dos Babaçus', 'Rua das Macaúbas',
                  'Rua dos Buritis', 'Rua das Tamareiras', 'Rua dos Açaís', 'Rua dos Juazeiros',
                  'Rua das Oiticicas', 'Rua dos Cajueiros', 'Rua das Mangueiras', 'Rua dos Oitis'],
    'praia': ['Rua da Jangada', 'Rua do Pescador', 'Rua da Rede', 'Rua do Farol', 'Rua da Maré', 'Rua da Areia',
              'Rua das Gaivotas', 'Rua do Coral'],
    'morro': ['Rua Alto da Boa Vista', 'Rua da Encosta Velha', 'Rua da Pedreira', 'Rua do Mirante',
              'Rua Sobe e Desce', "Rua da Caixa d'Água Velha", 'Rua do Cajueiro', 'Rua do Cruzeiro de Cima',
              'Rua da Antena', 'Rua da Laje', 'Rua do Barro Vermelho', 'Rua da Pipa'],
    'becos': ['Beco do Sapo', 'Beco da Dona Mazé', 'Escadaria do Cruzeiro', 'Beco do Gato', 'Beco da Fofoca',
              'Escadaria da Igreja', 'Beco do Chico', 'Beco Estreito', 'Beco da Ladeira', 'Escadaria do Sol',
              'Beco das Lavadeiras', 'Beco do Futebol', 'Beco do Varal', 'Beco do Pipa', 'Beco da Bica',
              'Escadaria da Pedra', 'Beco do Bode', 'Beco da Cacimba'],
}


class Nomeador:
    def __init__(self):
        self.usados = defaultdict(int)

    def __call__(self, chave):
        lista = NOMES[chave]
        i = self.usados[chave]
        self.usados[chave] += 1
        return lista[i] if i < len(lista) else f'{lista[i % len(lista)]} {i // len(lista) + 1}'


# ---------------------------------------------------------------- geometria
def partes(g):
    if g is None or g.is_empty:
        return []
    if g.geom_type == 'LineString':
        return [g]
    out = []
    for p in getattr(g, 'geoms', []):
        out += partes(p)
    return out


def estica(l, m=1.5):
    """Passa m metros das duas pontas, para o cruzamento com a via vizinha ficar exato."""
    pts = list(l.coords)
    if len(pts) < 2 or m <= 0:
        return l
    (x0, z0), (x1, z1) = pts[0], pts[1]
    n = math.hypot(x0 - x1, z0 - z1) or 1
    a = (x0 + (x0 - x1) / n * m, z0 + (z0 - z1) / n * m)
    (x0, z0), (x1, z1) = pts[-1], pts[-2]
    n = math.hypot(x0 - x1, z0 - z1) or 1
    b = (x0 + (x0 - x1) / n * m, z0 + (z0 - z1) / n * m)
    return LineString([a] + pts + [b])


def recorta(l, area, min_len=20.0, m=1.5):
    return [estica(p, m) for p in partes(l.intersection(area)) if p.length >= min_len]


def ondula(l, amp, rng, lam=None, passo=12.0):
    """Ondulação suave perpendicular à linha (ruas que não são réguas)."""
    if amp <= 0:
        return l
    L = l.length
    n = max(2, int(L / passo))
    lam = lam or rng.uniform(150, 260)
    fase = rng.uniform(0, 2 * math.pi)
    pts = []
    for i in range(n + 1):
        s = L * i / n
        p = l.interpolate(s)
        q = l.interpolate(min(L, s + 1.0))
        r = l.interpolate(max(0.0, s - 1.0))
        dx, dz = q.x - r.x, q.y - r.y
        nn = math.hypot(dx, dz) or 1
        nx, nz = -dz / nn, dx / nn
        d = amp * math.sin(2 * math.pi * s / lam + fase)
        pts.append((p.x + nx * d, p.y + nz * d))
    return LineString(chaikin(pts, 1))


def paralelas(ref, ang, passo, eixo, rng, jit=0.0, onda=0.0, margem=120.0):
    """Linhas paralelas espaçadas por igual entre as bordas de `ref` (girado de `ang` graus).
    eixo='ns': linhas verticais antes de girar; eixo='eo': horizontais. Devolve [(i, linha)]."""
    c = ref.centroid
    f = affinity.rotate(ref, -ang, origin=c)
    minx, minz, maxx, maxz = f.bounds
    a0, a1 = (minx, maxx) if eixo == 'ns' else (minz, maxz)
    ext = a1 - a0
    n = max(1, round(ext / passo))
    out = []
    for i in range(1, n):
        t = a0 + i * ext / n + (rng.uniform(-jit, jit) * ext / n if jit else 0.0)
        if eixo == 'ns':
            l = LineString([(t, minz - margem), (t, maxz + margem)])
        else:
            l = LineString([(minx - margem, t), (maxx + margem, t)])
        l = affinity.rotate(l, ang, origin=c)
        if onda:
            l = ondula(l, onda, rng)
        out.append((i, l))
    return out


def colunas(face, linhas):
    rede = unary_union([face.exterior] + linhas)
    return [p for p in polygonize(rede) if p.area > 50 and face.buffer(1).contains(p)]


def angulo_longo(poly):
    """Ângulo (graus) do lado maior do retângulo mínimo que envolve o polígono."""
    r = poly.minimum_rotated_rectangle
    pts = list(r.exterior.coords)
    best = None
    for i in range(4):
        (x0, z0), (x1, z1) = pts[i], pts[i + 1]
        L = math.hypot(x1 - x0, z1 - z0)
        if best is None or L > best[0]:
            best = (L, math.degrees(math.atan2(z1 - z0, x1 - x0)))
    return best[1]


def mancha(cx, cz, rx, rz, seed, n=64, irreg=0.12):
    """Forma orgânica (lago, praça) com contorno irregular."""
    rng = random.Random(seed)
    f = [rng.uniform(0, 6.28) for _ in range(3)]
    pts = []
    for i in range(n):
        a = i / n * 2 * math.pi
        r = 1 + irreg * (0.6 * math.sin(2 * a + f[0]) + 0.3 * math.sin(3 * a + f[1]) + 0.2 * math.sin(5 * a + f[2]))
        pts.append((cx + rx * r * math.cos(a), cz + rz * r * math.sin(a)))
    return Polygon(pts).buffer(0)


def _pontos(g):
    out = []
    for p in getattr(g, 'geoms', [g]):
        if p.geom_type == 'Point':
            out.append(p)
        elif hasattr(p, 'geoms'):
            out += _pontos(p)
        elif hasattr(p, 'coords'):
            out.append(Point(p.coords[0]))
    return out


def ruido(x, z, seed=0, amp=1.0):
    """Ruído suave (soma de ondas) para desalinhar curvas de nível e contornos."""
    rng = random.Random(seed)
    v = 0.0
    for k in range(5):
        lam = rng.uniform(55, 160)
        a = rng.uniform(0, math.pi)
        f = rng.uniform(0, 2 * math.pi)
        v = v + np.sin(2 * np.pi * (np.asarray(x) * math.cos(a) + np.asarray(z) * math.sin(a)) / lam + f) / (k + 1.5)
    return amp * v


def secoes(face, passo=10.0):
    """Cortes verticais da face: [(x, z_cima, z_baixo)] do maior trecho em cada x."""
    minx, minz, maxx, maxz = face.bounds
    out = []
    for x in np.arange(minx + passo / 2, maxx, passo):
        segs = partes(LineString([(x, minz - 1), (x, maxz + 1)]).intersection(face))
        if not segs:
            continue
        sg = max(segs, key=lambda q: q.length)
        zs = [c[1] for c in sg.coords]
        out.append((float(x), min(zs), max(zs)))
    return out


def normal(l, d, lado):
    """Normal unitária de l na distância d, apontando para o lado (+1 sul / -1 norte em z)."""
    L = l.length
    a, b = l.interpolate(max(0.0, d - 1.0)), l.interpolate(min(L, d + 1.0))
    tx, tz = b.x - a.x, b.y - a.y
    n = math.hypot(tx, tz) or 1
    nx, nz = -tz / n, tx / n
    if nz * lado < 0:
        nx, nz = -nx, -nz
    return nx, nz


def ate_borda(face, p, nx, nz, maxd=600.0):
    ray = LineString([(p.x, p.y), (p.x + nx * maxd, p.y + nz * maxd)])
    pts = _pontos(ray.intersection(face.exterior))
    return min((p.distance(q) for q in pts), default=0.0)


def caminho_rampa(ini, fim, rampa_max, proibido, bbox, passo=4.0, pena=3.0, liberar=12.0, suave=1.6):
    """Caminho de menor custo de ini a fim sem passar de rampa_max (ex.: 0,10 = 10%).
    Faz as serpentinas sozinho quando o morro é íngreme."""
    import heapq
    from shapely import contains_xy
    x0, z0, x1, z1 = bbox
    nx = int((x1 - x0) / passo) + 1
    nz = int((z1 - z0) / passo) + 1
    xs = x0 + np.arange(nx) * passo
    zs = z0 + np.arange(nz) * passo
    X, Z = np.meshgrid(xs, zs)
    Hh = base.altura(X, Z)
    bloq = contains_xy(proibido, X.ravel(), Z.ravel()).reshape(X.shape)
    for (px, pz) in (ini, fim):
        bloq &= ~(((X - px) ** 2 + (Z - pz) ** 2) < liberar ** 2)
    movs = [(di, dj) for di in range(-2, 3) for dj in range(-2, 3)
            if (di, dj) != (0, 0) and math.gcd(abs(di), abs(dj)) == 1]
    ini_c = (int(round((ini[1] - z0) / passo)), int(round((ini[0] - x0) / passo)))
    fim_c = (int(round((fim[1] - z0) / passo)), int(round((fim[0] - x0) / passo)))
    g = {ini_c: 0.0}
    veio = {}
    fila = [(0.0, ini_c)]
    fx, fz = fim_c
    while fila:
        _, c = heapq.heappop(fila)
        if c == fim_c:
            break
        ci, cj = c
        gc = g[c]
        for di, dj in movs:
            ni, nj = ci + di, cj + dj
            if not (0 <= ni < nz and 0 <= nj < nx) or bloq[ni, nj]:
                continue
            dist = passo * math.hypot(di, dj)
            rampa = abs(Hh[ni, nj] - Hh[ci, cj]) / dist
            if rampa > rampa_max:
                continue
            ng = gc + dist * (1 + pena * rampa)
            if ng < g.get((ni, nj), 1e18):
                g[(ni, nj)] = ng
                veio[(ni, nj)] = c
                h = passo * math.hypot(ni - fx, nj - fz)
                heapq.heappush(fila, (ng + h, (ni, nj)))
    if fim_c not in veio:
        return None
    c = fim_c
    pts = []
    while c != ini_c:
        pts.append((float(xs[c[1]]), float(zs[c[0]])))
        c = veio[c]
    pts.append((float(xs[ini_c[1]]), float(zs[ini_c[0]])))
    pts.reverse()
    pts[0], pts[-1] = tuple(ini), tuple(fim)
    l = LineString(pts).simplify(passo * suave)
    return LineString(chaikin(list(l.coords), 4))


def tracar_rampa(ini, alvo, g, proib, perna_max=200.0, passo=3.0, saida=None, bbox=(20, 20, 2980, 1980),
                 raio=9.0):
    """Traça uma estrada de serra com rampa constante g: segue enviesada pela encosta e faz
    curva em cotovelo (grampo) quando a perna fica comprida demais ou bate na cidade."""
    def grad(x, z, e=2.0):
        gx = float(base.altura(x + e, z) - base.altura(x - e, z)) / (2 * e)
        gz = float(base.altura(x, z + e) - base.altura(x, z - e)) / (2 * e)
        return gx, gz

    x, z = ini
    pts = [(x, z)]
    if saida:   # primeiros metros para fora do anel, em linha reta
        for _ in range(int(saida[2] / passo)):
            x += saida[0] * passo
            z += saida[1] * passo
            pts.append((x, z))
    ax, az = alvo
    gx, gz = grad(x, z)
    G = math.hypot(gx, gz) or 1
    vx, vz = -gz / G, gx / G
    lado = 1 if (vx * (ax - x) + vz * (az - z)) > 0 else -1
    perna = 0.0
    for _ in range(3000):
        dist = math.hypot(ax - x, az - z)
        if dist < passo * 2:
            break
        gx, gz = grad(x, z)
        G = math.hypot(gx, gz)
        if G <= g * 1.05 or dist < 60:
            dx, dz = (ax - x) / dist, (az - z) / dist
        else:
            ux, uz = gx / G, gz / G
            vx, vz = -uz, ux
            a = g / G
            b = math.sqrt(max(0.0, 1 - a * a))
            dx, dz = a * ux + lado * b * vx, a * uz + lado * b * vz
        nx, nz = x + dx * passo, z + dz * passo
        fora = not (bbox[0] < nx < bbox[2] and bbox[1] < nz < bbox[3])
        if perna > perna_max or fora or proib.contains(Point(nx, nz)):
            # cotovelo: meia-volta de raio r para o lado de cima (o terreno é aplainado ali)
            gx, gz = grad(x, z)
            G = math.hypot(gx, gz) or 1
            ux, uz = gx / G, gz / G
            vx, vz = -uz * lado, ux * lado      # direção em que vinha andando (aprox.)
            r = raio
            cx, cz = x + ux * r, z + uz * r
            for k in range(1, 9):
                t = math.pi * k / 8
                # de -u (ponto atual) passando por +v até +u
                px = cx - ux * r * math.cos(t) + vx * r * math.sin(t)
                pz = cz - uz * r * math.cos(t) + vz * r * math.sin(t)
                pts.append((px, pz))
            x, z = pts[-1]
            lado = -lado
            perna = 0.0
            continue
        x, z = nx, nz
        perna += passo
        pts.append((x, z))
    pts.append(tuple(alvo))
    return LineString(chaikin(LineString(pts).simplify(0.6).coords, 2))


def rampa_max(l, passo=5.0):
    n = max(2, int(l.length / passo))
    hs = [float(base.altura(*l.interpolate(i / n, normalized=True).coords[0])) for i in range(n + 1)]
    return max(abs(hs[i + 1] - hs[i]) for i in range(n)) / (l.length / n)


# ---------------------------------------------------------------- traçados
class Gerador:
    def __init__(self, vias, faces, seed=2004):
        self.rng = random.Random(seed)
        self.nome = Nomeador()
        self.vias = vias
        self.F = defaultdict(list)
        for reg, f in faces:
            if f.area > 3000:
                self.F[reg].append(f)
        for k in self.F:
            self.F[k].sort(key=lambda f: f.centroid.x)
        self.out = []
        self.areas_verdes = []  # lagos e praças que o traçado contorna (a etapa 5 usa)

    def add(self, vid, nome, tipo, geom, regiao, piso=None, mao=2):
        self.out.append(Via(vid, nome, tipo, geom, mao=mao, piso=piso, regiao=regiao))

    def grade(self, regiao, faces, ang, passo, eixo, tipo, chave, jit=0.0, onda=0.0, min_len=30, piso=None,
              nomes_fixos=None):
        """Linhas paralelas calculadas sobre a união das faces e recortadas em cada uma:
        a mesma rua tem o mesmo nome dos dois lados de uma avenida."""
        ref = unary_union(faces)
        feitas = []
        for i, l in paralelas(ref, ang, passo, eixo, self.rng, jit, onda):
            nm = nomes_fixos[i - 1] if nomes_fixos else self.nome(chave)
            k = 0
            for fi, face in enumerate(faces):
                for p in recorta(l, face, min_len):
                    self.add(f'{regiao}_{eixo}{i}_{fi}{k}', nm, tipo, p, regiao, piso)
                    feitas.append(p)
                    k += 1
        return feitas

    # ---------- Centro: grade ortogonal e calçadão
    def centro(self):
        fs = self.F['centro']
        z_meio = (P(0, 342)[1] + P(0, 470)[1]) / 2
        com = LineString([(800, z_meio), (2200, z_meio)])
        for fi, face in enumerate(fs):
            for k, p in enumerate(recorta(com, face)):
                self.add(f'centro_comercio_{fi}{k}', 'Rua do Comércio', 'rua_centro', p, 'centro')
        nomes = iter(NOMES['centro_ns'])
        for fi, face in enumerate(fs):
            for i, l in paralelas(face, 0, 95 if fi == 0 else 100, 'ns', self.rng):
                nm = next(nomes)
                for k, p in enumerate(recorta(l, face)):
                    if fi == 1 and i == 1:
                        # primeira transversal depois da Av. Brasil: calçadão no trecho norte
                        corte = p.project(Point(p.centroid.x, z_meio))
                        self.add(f'centro_calcadao_{k}', 'Calçadão da Matriz', 'calcadao',
                                 substring(p, 0, corte), 'centro')
                        self.add(f'centro_ns{fi}{i}{k}', nm, 'rua_centro', substring(p, corte, p.length), 'centro')
                    else:
                        self.add(f'centro_ns{fi}{i}{k}', nm, 'rua_centro', p, 'centro')

    def residencial(self):
        fs = self.F['residencial']
        self.grade('residencial', fs, 0, 72, 'eo', 'rua_residencial', 'residencial_eo')
        for face in fs:
            self.grade('residencial', [face], 0, 130, 'ns', 'rua_residencial', 'residencial_ns')

    def publica(self):
        fs = self.F['publica']
        self.grade('publica', fs, 0, 125, 'eo', 'rua_residencial', None, nomes_fixos=['Rua da Cidadania'])
        for face in fs[:2]:
            self.grade('publica', [face], 0, 185, 'ns', 'rua_residencial', 'publica_ns')

    def esperanca(self):
        fs = self.F['esperanca']
        self.grade('esperanca', fs, 0, 52, 'eo', 'rua_conjunto', 'esperanca_eo')
        self.grade('esperanca', fs, 0, 125, 'ns', 'rua_conjunto', 'esperanca_ns')

    def industrial(self):
        self.grade('distrito', self.F['distrito'], 0, 165, 'ns', 'via_industrial', 'distrito_ns')
        fs = self.F['industrial']
        self.grade('industrial', fs, 0, 200, 'ns', 'via_industrial', 'industrial_ns')
        self.grade('industrial', fs, 0, 165, 'eo', 'via_industrial', 'industrial_eo')

    # ---------- Vila Nova: grade torta, ruas que não batem
    def organica(self, regiao, face, ang, passo_ns, passo_eo, chave_ns, chave_eo, jog=7.0, falta=0.15,
                 beco=0.2, calc=0.4):
        rng = self.rng
        ns = []
        for i, l in paralelas(face, ang, passo_ns, 'ns', rng, jit=0.18, onda=3.5):
            nm = self.nome(chave_ns)
            tipo = 'rua_calcamento' if rng.random() < calc else 'rua_popular'
            for k, p in enumerate(recorta(l, face, 30)):
                self.add(f'{regiao}_ns{i}_{k}', nm, tipo, p, regiao)
                ns.append(p)
        linhas_eo = paralelas(face, ang, passo_eo, 'eo', rng, jit=0.12)
        nomes_eo = {i: self.nome(chave_eo) for i, _ in linhas_eo}
        for ci, col in enumerate(colunas(face, ns)):
            for i, l in linhas_eo:
                sorte = rng.random()
                if sorte < falta:
                    continue
                l2 = affinity.translate(l, 0, rng.uniform(-jog, jog))
                l2 = ondula(l2, 2.0, rng, lam=rng.uniform(60, 120))
                for k, p in enumerate(recorta(l2, col, 25)):
                    if sorte < falta + beco:
                        self.add(f'{regiao}_beco{ci}_{i}_{k}', self.nome('becos'), 'beco', p, regiao)
                    else:
                        self.add(f'{regiao}_eo{ci}_{i}_{k}', nomes_eo[i], 'rua_popular', p, regiao)
        return ns

    def vilanova(self):
        fs = sorted(self.F['vilanova'], key=lambda f: f.centroid.y)
        norte, sul = fs[0], fs[1]
        self.organica('vilanova', norte, -4, 92, 50, 'vilanova_ns', 'vilanova_eo')
        # faixa sul (entre a Av. Sete e a Av. Quinze): transversais a cada ~70 m.
        # A que fica mais perto de x = 800 é a Rua do Calçamento do protagonista.
        rng = self.rng
        linhas = paralelas(sul, 0, 70, 'ns', rng, jit=0.12, onda=2.0)
        alvo = min(linhas, key=lambda t: abs(t[1].centroid.x - 800))[0]
        for i, l in linhas:
            piso = None
            if i == alvo:
                l = LineString([(800, l.bounds[1]), (800, l.bounds[3])])
                nm, tipo = 'Rua do Calçamento', 'rua_calcamento'
            elif i == alvo - 1:
                nm, tipo, piso = 'Travessa do Campinho', 'rua_popular', 'areia'
            else:
                nm = self.nome('vilanova_sul')
                tipo = 'rua_calcamento' if rng.random() < 0.35 else 'rua_popular'
                if tipo == 'rua_popular' and rng.random() < 0.3:
                    piso = 'areia'
            for k, p in enumerate(recorta(l, sul, 30)):
                self.add(f'vilanova_sul{i}_{k}', nm, tipo, p, 'vilanova', piso=piso)

    # ---------- Vila do Morro: ruas tortas nas curvas de nível + becos e escadarias
    def morro(self):
        import contourpy
        rng = self.rng
        for fi, face in enumerate(self.F['morro']):
            minx, minz, maxx, maxz = face.bounds
            xs = np.arange(minx - 30, maxx + 30, 5.0)
            zs = np.arange(minz - 30, maxz + 30, 5.0)
            X, Z = np.meshgrid(xs, zs)
            Hh = base.altura(X, Z) + ruido(X, Z, seed=40 + fi, amp=2.2)
            gen = contourpy.contour_generator(X, Z, Hh)
            dentro = [h for x, z, h in zip(X.ravel(), Z.ravel(), Hh.ravel()) if face.contains(Point(x, z))]
            hmin, hmax = min(dentro), max(dentro)
            niveis = np.arange(hmin + 5.5, hmax - 2.5, 6.5)
            linhas, pontas = [], []
            for nv in niveis:
                for seg in gen.lines(nv):
                    if len(seg) < 4:
                        continue
                    l = LineString(chaikin([tuple(p) for p in seg], 1))
                    for p in recorta(l, face, 45):
                        # trechos longos ganham uma falha: a rua acaba num beco, não dá a volta inteira
                        if p.length > 260 and rng.random() < 0.55:
                            a = rng.uniform(0.3, 0.6) * p.length
                            gap = rng.uniform(22, 38)
                            p1, p2 = substring(p, 0, a), substring(p, a + gap, p.length)
                            linhas += [p1, p2]
                            pontas += [Point(p1.coords[-1]), Point(p2.coords[0])]
                        else:
                            linhas.append(p)
            for j, l in enumerate(linhas):
                tipo = 'rua_popular' if l.length > 220 and j % 2 == 0 else 'ladeira'
                self.add(f'morro_nivel{fi}_{j}', self.nome('morro'), tipo, l, 'morro')
            self._descidas(face, linhas, fi, pontas)

    def _descidas(self, face, linhas, fi, pontas=()):
        """Becos e escadarias que descem o morro de uma rua até a de baixo (e das pontas soltas)."""
        rng = self.rng
        borda = face.exterior
        k = 0
        inicios = []
        for l in linhas:
            n = max(1, int(l.length // 48))
            for i in range(n):
                inicios.append((l, l.interpolate((i + rng.uniform(0.25, 0.75)) / n, normalized=True), -1))
                if rng.random() < 0.25:   # alguns sobem
                    inicios.append((l, l.interpolate((i + rng.uniform(0.25, 0.75)) / n, normalized=True), 1))
        for p in pontas:
            dono = min(linhas, key=lambda l: l.distance(p))
            inicios.append((dono, p, -1))
        rede = unary_union(linhas + [borda])
        for l, p, sentido in inicios:
            outros = rede.difference(l.buffer(0.6))
            x, z = p.x, p.y
            pts = [(x, z)]
            ok = False
            deriva = rng.uniform(-0.9, 0.9)
            for _ in range(40):
                e = 1.5
                gx = float(base.altura(x + e, z) - base.altura(x - e, z)) / (2 * e)
                gz = float(base.altura(x, z + e) - base.altura(x, z - e)) / (2 * e)
                g = math.hypot(gx, gz) or 1
                ux, uz = sentido * gx / g, sentido * gz / g
                x += ux * 4 - uz * deriva * 2 + rng.uniform(-0.8, 0.8)
                z += uz * 4 + ux * deriva * 2 + rng.uniform(-0.8, 0.8)
                pts.append((x, z))
                if len(pts) > 3 and LineString(pts).intersects(outros):
                    ok = True
                    break
            if not ok:
                continue
            seg = LineString(pts)
            cand = _pontos(seg.intersection(outros))
            if not cand:
                continue
            d = min(seg.project(c) for c in cand)
            if d < 10 or d > 110:
                continue
            b = estica(substring(seg, 0, d), 1.5)
            if not face.buffer(3).contains(b):
                continue
            # não duplica um beco que já passa a menos de 14 m
            if any(o.distance(b.interpolate(0.5, normalized=True)) < 14 for o in self._becos_morro):
                continue
            self._becos_morro.append(b)
            tipo = 'ladeira' if (k % 6 == 0 and b.length > 25) else 'beco'
            nome = self.nome('morro') if tipo == 'ladeira' else self.nome('becos')
            piso = 'escada' if tipo == 'beco' and rampa_max(b) > 0.12 else None
            self.add(f'morro_desce{fi}_{k}', nome, tipo, b, 'morro', piso=piso)
            k += 1

    # ---------- Bairro Alto: rua-tronco sinuosa com alças em "U" e lago numa delas
    def alto(self):
        rng = self.rng
        face = self.F['alto'][0]
        # o tronco vai do meio da Av. do Alto (oeste) ao meio da Rua das Jangadas (leste)
        oeste = [v.geom for v in self.vias if v.id == 'av_alto'][0]
        leste = [v.geom for v in self.vias if v.id == 'rua_jangadas'][0]
        bw = partes(oeste.intersection(face.buffer(1)))
        be = partes(leste.intersection(face.buffer(1)))
        pw = max(bw, key=lambda q: q.length).interpolate(0.5, normalized=True)
        pe = max(be, key=lambda q: q.length).interpolate(0.5, normalized=True)
        sec = [(x, (a + b) / 2) for x, a, b in secoes(face, 10) if pw.x + 110 < x < pe.x - 110]
        tronco = LineString(chaikin([(pw.x, pw.y)] + sec + [(pe.x, pe.y)], 3))
        tronco = ondula(tronco, 9.0, rng, lam=320)
        tronco = LineString([(pw.x, pw.y)] + list(tronco.coords)[1:-1] + [(pe.x, pe.y)])
        tronco = estica(tronco)
        self.add('alto_tronco', 'Alameda das Mansões', 'rua_arborizada', tronco, 'alto')
        alcas = self._alcas('alto', face, tronco, recuo_borda=56, vao=(150, 215), folga=62)
        # lago dentro da alça norte mais perto de x = 1984: a alça inteira vira parque
        norte = [a for a in alcas if a['lado'] < 0]
        if norte:
            a = min(norte, key=lambda a: abs(a['meio'].x - 1984))
            dentro = a['dentro']
            if dentro is not None:
                lago = dentro.buffer(-24, join_style='round')
                lago = max(getattr(lago, 'geoms', [lago]), key=lambda p: p.area)
                pts = chaikin(list(lago.exterior.coords)[:-1], 2, closed=True)
                self.areas_verdes.append(('parque_alto', 'Parque do Lago', 'praca', dentro.buffer(-6)))
                self.areas_verdes.append(('lago_alto', 'Lago do Alto', 'agua', Polygon(pts)))
                a['parque'] = True
        self.alcas_alto = alcas

    def _alcas(self, regiao, face, tronco, recuo_borda, vao, folga):
        """Alças em U dos dois lados do tronco, cada uma voltando ao tronco (sem rua sem saída)."""
        rng = self.rng
        L = tronco.length
        out = []
        for lado in (-1, 1):
            d = 45.0 + rng.uniform(0, 40)
            while d + vao[0] < L - 45:
                b = min(L - 45, d + rng.uniform(*vao))
                pts, fundos = [], []
                for t in np.linspace(0, 1, 48):
                    s = d + t * (b - d)
                    p = tronco.interpolate(s)
                    nx, nz = normal(tronco, s, lado)
                    D = ate_borda(face, p, nx, nz)
                    f = max(0.0, D - recuo_borda) * math.sin(math.pi * t) ** 0.45
                    fundos.append(D - recuo_borda)
                    pts.append((p.x + nx * f, p.y + nz * f))
                if min(fundos[8:-8]) > 55:
                    l = estica(LineString(chaikin(pts, 2)))
                    nm = self.nome(regiao)
                    self.add(f'{regiao}_alca{lado}_{int(d)}', nm, 'rua_arborizada', l, regiao)
                    meio = tronco.interpolate((d + b) / 2)
                    topo = Point(pts[24])
                    alvo = Point((meio.x + topo.x) / 2, (meio.y + topo.y) / 2)
                    dentro = next((p for p in polygonize(unary_union([l, tronco])) if p.contains(alvo)), None)
                    out.append(dict(lado=lado, linha=l, meio=meio, topo=topo, largura=b - d,
                                    fundo=meio.distance(topo), parque=False, dentro=dentro))
                    # saída da alça direto para a avenida de fora (alças alternadas)
                    if len(out) % 2 == 1:
                        nx, nz = normal(tronco, (d + b) / 2, lado)
                        D = ate_borda(face, topo, nx, nz)
                        if 10 < D < 120:
                            seg = LineString([(topo.x, topo.y), (topo.x + nx * D, topo.y + nz * D)])
                            self.add(f'{regiao}_saida{lado}_{int(d)}', self.nome(regiao), 'rua_arborizada',
                                     estica(seg), regiao)
                d = b + folga + rng.uniform(-10, 15)
        return out

    # ---------- Jardim das Flores: praça redonda no meio, anel e ruas em raio
    def jardim(self):
        rng = self.rng
        face = self.F['jardim'][0]
        c = Point(2160, 780)
        praca = mancha(c.x, c.y, 62, 48, seed=11, irreg=0.06)
        lagoinha = mancha(c.x + 8, c.y + 4, 34, 22, seed=12)
        self.areas_verdes.append(('praca_flores', 'Praça das Flores', 'praca', praca.buffer(-6)))
        self.areas_verdes.append(('lagoinha_jardim', 'Lagoinha do Jardim', 'agua', lagoinha))
        anel1 = LineString(list(praca.exterior.coords))
        self.add('jardim_praca', 'Rua das Flores', 'rua_arborizada', anel1, 'jardim')
        # anel 2: a ~85 m da borda em cada direção, suavizado em coordenadas polares
        n = 72
        raios = []
        for i in range(n):
            a = 2 * math.pi * i / n
            D = ate_borda(face, c, math.cos(a), math.sin(a))
            raios.append(D - 88)
        lis = [sum(raios[(i + k) % n] for k in range(-4, 5)) / 9 for i in range(n)]
        pts = [(c.x + max(r, 95) * math.cos(2 * math.pi * i / n), c.y + max(r, 95) * math.sin(2 * math.pi * i / n))
               for i, r in enumerate(lis)]
        pts = chaikin(pts, 2, closed=True)
        anel2 = LineString(pts + [pts[0]])
        for k, p in enumerate(recorta(anel2, face, 40)):
            self.add(f'jardim_anel2_{k}', self.nome('jardim'), 'rua_arborizada', p, 'jardim')
        # raios: da praça até a avenida, passando pelo anel 2
        for i, ang in enumerate([-100, -20, 35, 95, 160, 215]):
            a = math.radians(ang + rng.uniform(-8, 8))
            p0 = nearest_points(anel1, Point(c.x + 200 * math.cos(a), c.y + 200 * math.sin(a)))[0]
            D = ate_borda(face, p0, math.cos(a), math.sin(a))
            if D < 30:
                continue
            l = LineString([(p0.x, p0.y), (p0.x + D * math.cos(a), p0.y + D * math.sin(a))])
            l = ondula(l, 5.0, rng, lam=rng.uniform(120, 200))
            l = LineString([(p0.x, p0.y)] + list(l.coords)[1:])
            for k, p in enumerate(recorta(l, face.difference(praca.buffer(0.5)), 20)):
                self.add(f'jardim_raio{i}_{k}', self.nome('jardim'), 'rua_arborizada', p, 'jardim')

    # ---------- Palmeiras: anel oval gordo, rua do meio e travessas
    def palmeiras(self):
        face = self.F['palmeiras'][0]
        inner = face.buffer(-55, join_style='round')
        poly = max(getattr(inner, 'geoms', [inner]), key=lambda p: p.area)
        pts = chaikin(list(poly.exterior.coords)[:-1], 5, closed=True)
        anel = LineString(pts + [pts[0]])
        self.add('palmeiras_anel', self.nome('palmeiras'), 'rua_residencial', anel, 'palmeiras')
        dentro = Polygon(pts)
        ang = angulo_longo(dentro)
        for i, l in paralelas(dentro, ang, 66, 'eo', self.rng):
            nm = self.nome('palmeiras')
            for k, p in enumerate(recorta(l, dentro, 40)):
                self.add(f'palmeiras_eo{i}_{k}', nm, 'rua_residencial', p, 'palmeiras')
        for i, l in paralelas(dentro, ang, 125, 'ns', self.rng):
            nm = self.nome('palmeiras')
            for k, p in enumerate(recorta(l, dentro, 30)):
                self.add(f'palmeiras_ns{i}_{k}', nm, 'rua_residencial', p, 'palmeiras')
        fora = face.difference(dentro)
        for i, l in paralelas(face, 0, 150, 'ns', self.rng):
            nm = self.nome('palmeiras')
            for k, p in enumerate(recorta(l, fora, 25)):
                self.add(f'palmeiras_lig{i}_{k}', nm, 'rua_residencial', p, 'palmeiras')

    # ---------- orla, lagoa, zona rural, serra
    def praia(self):
        face = self.F['praia'][0]
        ang = angulo_longo(face) - 90
        self.grade('praia', [face], ang, 105, 'eo', 'rua_calcamento', 'praia', min_len=20)

    def lagoa(self, lagoa_poly):
        face = self.F['lagoa'][0]
        cal = lagoa_poly.buffer(26, join_style='round')
        pts = chaikin(list(cal.exterior.coords)[:-1], 2, closed=True)
        anel = LineString(pts + [pts[0]])
        for k, p in enumerate(recorta(anel, face, 30)):
            self.add(f'lagoa_calcadao_{k}', 'Calçadão da Lagoa', 'calcadao', p, 'lagoa')
        borda = face.exterior
        for m, (px, pz) in enumerate([(1300, 1240), (1555, 1238), (1800, 1238), (1960, 1450), (1090, 1460)]):
            a = nearest_points(borda, Point(px, pz))[0]
            b = nearest_points(anel, a)[0]
            seg = LineString([(a.x, a.y), (b.x, b.y)])
            if seg.length > 5:
                self.add(f'lagoa_acesso_{m}', 'Calçadão da Lagoa', 'calcadao', estica(seg), 'lagoa')

    def rural(self):
        face = self.F['rural'][0]
        estradas = [
            ('Estrada do Sítio', [(185, 690), (178, 730), (196, 770), (186, 810), (205, 845), (200, 880)]),
            ('Estrada da Casa de Farinha', [(30, 752), (110, 760), (190, 768), (270, 760), (350, 776),
                                            (420, 770), (480, 765)]),
            ('Estrada do Açude', [(330, 700), (322, 735), (345, 772), (330, 820), (350, 880)]),
        ]
        for i, (nm, pts) in enumerate(estradas):
            l = LineString(chaikin([P(*p) for p in pts], 3))
            for k, p in enumerate(recorta(l, face, 30)):
                self.add(f'rural_{i}_{k}', nm, 'estrada_terra', p, 'rural')

    def serra(self, anel_geom, cidade):
        """Estrada do Mirante (rampa de até 10%) saindo da Vila Nova, mirante no pico, e trilhas."""
        sx, sz = base.SERRA_TOPO
        proib = cidade.buffer(14)
        # começa em frente a uma rua da Vila Nova que chega no anel
        vn = [v for v in self.out if v.regiao == 'vilanova' and v.tipo != 'beco']
        cands = []
        for v in vn:
            for q in (Point(v.geom.coords[0]), Point(v.geom.coords[-1])):
                if anel_geom.distance(q) < 3:
                    cands.append(nearest_points(anel_geom, q)[0])
        ini = min(cands, key=lambda q: q.distance(Point(600, 650))) if cands else nearest_points(
            anel_geom, Point(600, 650))[0]
        topo = Point(sx, sz).buffer(20, 24).exterior
        fim = nearest_points(topo, ini)[0]
        # sai do anel na direção oposta à cidade
        dentro = nearest_points(cidade.buffer(-30), ini)[0]
        ox, oz = ini.x - dentro.x, ini.y - dentro.y
        on = math.hypot(ox, oz) or 1
        l = tracar_rampa((ini.x, ini.y), (fim.x, fim.y), 0.085, proib, perna_max=210,
                         saida=(ox / on, oz / on, 24))
        self.rampa_mirante = rampa_max(l)
        self.add('serra_mirante', 'Estrada do Mirante', 'estrada_serra', estica(l), 'serra')
        self.add('serra_topo', 'Mirante', 'estrada_serra', LineString(topo.coords), 'serra')
        # Trilha do Pico: atalho a pé em zigue-zague, do anel no oeste da Vila Nova
        a = nearest_points(anel_geom, Point(390, 790))[0]
        dentro = nearest_points(cidade.buffer(-30), a)[0]
        ox, oz = a.x - dentro.x, a.y - dentro.y
        on = math.hypot(ox, oz) or 1
        t = tracar_rampa((a.x, a.y), (fim.x - 20, fim.y + 12), 0.22, proib, perna_max=70, saida=(ox / on, oz / on, 18),
                         raio=3.0)
        self.add('trilha_pico', 'Trilha do Pico', 'trilha', estica(t), 'serra')
        trilhas = [
            ('Trilha da Cachoeira', [(42, 660), (10, 657), (-25, 655), (-60, 652)]),
            ('Trilha do Sangradouro', [(540, 852), (552, 880), (558, 915)]),
        ]
        for i, (nm, pxs) in enumerate(trilhas):
            l2 = LineString(chaikin([P(*p) for p in pxs], 3))
            self.add(f'trilha_{i}', nm, 'trilha', l2, 'mata')

    def gerar(self, lagoa_poly):
        anel = unary_union([v.geom for v in self.vias if v.tipo in ('anel', 'beiramar')])
        cidade = unary_union([f for r, fs in self.F.items() if r != 'mata' for f in fs])
        self._becos_morro = []
        self.centro()
        self.residencial()
        self.publica()
        self.esperanca()
        self.industrial()
        self.vilanova()
        self.morro()
        self.alto()
        self.jardim()
        self.palmeiras()
        self.praia()
        self.lagoa(lagoa_poly)
        self.rural()
        self.serra(anel, cidade)
        return self.out
