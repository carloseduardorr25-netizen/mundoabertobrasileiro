"""Versões leves dos modelos prontos dos veículos (public/models/leves.json).

Cada modelo ganha:
- `perto` e `medio`: listas menores de triângulos em cima dos mesmos pontos e da mesma imagem do
  modelo original (o jogo troca a lista conforme a distância da câmera);
- `longe`: um desenho bem simples, com a cor pintada nos pontos. Serve para carro distante, para a
  sombra e para aparecer na hora enquanto o modelo inteiro ainda carrega.

    pip install pillow numpy
    npm install --prefix /tmp/leves meshoptimizer
    python3 leves.py /tmp/leves
"""
import base64
import io
import json
import math
import os
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image, ImageFilter

AQUI = os.path.dirname(os.path.abspath(__file__))
PASTA = os.path.join(AQUI, '..', '..', 'public', 'models')
# nome: comprimento no jogo (m), giro, triângulos de perto, do meio e de longe
MODELOS = {
    # (o fusca, a bicicleta e a moto agora são feitos em código, em src/vehicles/oficina; os modelos
    # de antes ficaram guardados em ferramentas/modelos/antigos)
    'carro_popular': (3.75, 0.0, 9000, 4600, 1100),
}
DOBRA = math.cos(math.radians(55))


def ler(nome):
    """Pontos no referencial do jogo (+z para a frente, no chão), normais, uv, triângulos e imagem."""
    d = json.load(open(os.path.join(PASTA, f'{nome}.gltf.json')))
    bufs = [base64.b64decode(b['uri'].split(',', 1)[1]) for b in d['buffers']]

    def acc(i):
        a = d['accessors'][i]
        v = d['bufferViews'][a['bufferView']]
        n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
        t = {5123: np.uint16, 5125: np.uint32, 5126: np.float32}[a['componentType']]
        w = n * t().itemsize
        raw = np.frombuffer(bufs[v['buffer']], np.uint8)
        idx = v.get('byteOffset', 0) + a.get('byteOffset', 0) + np.arange(a['count'])[:, None] * (v.get('byteStride') or w) + np.arange(w)[None]
        return raw[idx].copy().view(t).reshape(a['count'], n)

    p = d['meshes'][0]['primitives'][0]
    P, N, U = (acc(p['attributes'][k]).astype(np.float64) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0'))
    I = acc(p['indices']).reshape(-1, 3).astype(np.uint32)
    L, yaw = MODELOS[nome][:2]
    c, s = math.cos(yaw), math.sin(yaw)
    R = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
    P, N = P @ R.T, N @ R.T
    P *= L / np.ptp(P[:, 2])
    P -= [(P[:, 0].min() + P[:, 0].max()) / 2, P[:, 1].min(), (P[:, 2].min() + P[:, 2].max()) / 2]
    tx = d['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']
    img = d['images'][d['textures'][tx]['extensions']['EXT_texture_webp']['source']]
    if 'uri' in img:
        b = base64.b64decode(img['uri'].split(',', 1)[1])
    else:
        v = d['bufferViews'][img['bufferView']]
        b = bufs[v['buffer']][v.get('byteOffset', 0):][:v['byteLength']]
    return P, N, U, I, Image.open(io.BytesIO(b)).convert('RGB')


def solda(P, C, I):
    """Junta os pontos que ficam no mesmo lugar (as costuras da imagem)."""
    _, prim, inv = np.unique(np.round(P, 4), axis=0, return_index=True, return_inverse=True)
    inv = inv.reshape(-1)
    n = len(prim)
    cor = np.zeros((n, 3))
    np.add.at(cor, inv, C)
    cor /= np.bincount(inv, minlength=n)[:, None]
    J = inv[I]
    J = J[(J[:, 0] != J[:, 1]) & (J[:, 1] != J[:, 2]) & (J[:, 0] != J[:, 2])]
    return P[prim], cor, J.astype(np.uint32)


def quina(P, C, I):
    """Normais suaves, mas com quina onde a dobra é forte (o ponto se divide)."""
    e = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
    f = e / np.maximum(np.linalg.norm(e, axis=1), 1e-12)[:, None]
    de = [[] for _ in range(len(P))]
    for t, tri in enumerate(I):
        for k in range(3):
            de[tri[k]].append((t, k))
    pos, nor, cor, idx = [], [], [], np.zeros_like(I)
    for v, faces in enumerate(de):
        grupos = []
        for t, k in faces:
            g = next((g for g in grupos if any(f[t] @ f[u] > DOBRA for u, _ in g)), None)
            if g is None:
                grupos.append([(t, k)])
            else:
                g.append((t, k))
        for g in grupos:
            n = sum(e[t] for t, _ in g)
            n = n / max(np.linalg.norm(n), 1e-12)
            for t, k in g:
                idx[t, k] = len(pos)
            pos.append(P[v]); nor.append(n); cor.append(C[v])
    return np.array(pos), np.array(nor), np.array(cor), idx


def b64(a):
    return base64.b64encode(a.tobytes()).decode()


def main():
    npm = os.path.abspath(sys.argv[1])
    saida = {}
    for nome, (_, _, perto, medio, longe) in MODELOS.items():
        P, N, U, I, T = ler(nome)
        # cor de cada ponto: a imagem borrada, para não pegar um risco fino por acaso
        px = np.asarray(T.filter(ImageFilter.BoxBlur(5)), np.float64) / 255
        h, w = px.shape[:2]
        C = px[(np.clip(U[:, 1] % 1, 0, 0.9999) * h).astype(int), (np.clip(U[:, 0] % 1, 0, 0.9999) * w).astype(int)]
        Pw, Cw, Iw = solda(P, C, I)
        with tempfile.TemporaryDirectory() as tmp:
            for n, a in [('p', P.astype(np.float32)), ('a', np.hstack([N, U]).astype(np.float32)), ('i', I), ('pw', Pw.astype(np.float32)), ('cw', Cw.astype(np.float32)), ('iw', Iw)]:
                a.tofile(f'{tmp}/{n}')
            subprocess.run(['node', os.path.join(AQUI, 'simplifica.mjs'), npm, tmp, str(perto), str(medio), str(longe)], check=True)
            r = {n: np.fromfile(f'{tmp}/{n}', np.uint32).reshape(-1, 3) for n in ('perto', 'medio', 'longe')}
        usados, inv = np.unique(r['longe'], return_inverse=True)
        p, n, c, idx = quina(Pw[usados], Cw[usados], inv.reshape(-1, 3))
        esc = float(np.abs(p).max()) / 32767
        assert len(P) < 65536 and len(p) < 65536
        saida[nome] = {
            'perto': b64(r['perto'].astype(np.uint16)),
            'medio': b64(r['medio'].astype(np.uint16)),
            'longe': {'escala': esc, 'p': b64(np.round(p / esc).astype(np.int16)), 'n': b64(np.round(n * 127).astype(np.int8)), 'c': b64(np.round(c * 255).astype(np.uint8)), 'i': b64(idx.astype(np.uint16))},
        }
        print(nome, 'inteiro', len(I), 'perto', len(r['perto']), 'medio', len(r['medio']), 'longe', len(idx), 'pontos', len(p))
    alvo = os.path.join(PASTA, 'leves.json')
    json.dump(saida, open(alvo, 'w'), separators=(',', ':'))
    print(alvo, os.path.getsize(alvo) // 1024, 'KB')


if __name__ == '__main__':
    main()
