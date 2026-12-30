import * as THREE from 'three';
import { Modelo, type UV } from './quadros';

/**
 * Versão leve de uma malha: junta um ponto no vizinho, sempre onde menos muda a forma, até sobrar o
 * número pedido de triângulos. A emenda do desenho e a beirada aberta só encolhem ao longo delas mesmas.
 */
interface Tri { i: [number, number, number]; uv: [UV, UV, UV]; r: Modelo['f'][number]['r']; g: number; vivo: boolean }
const A = new THREE.Vector3();
const B = new THREE.Vector3();
const C = new THREE.Vector3();

export function triangulos(m: Modelo): number {
  return m.f.reduce((t, f) => t + f.i.length - 2, 0);
}

export function enxuga(m: Modelo, alvo: number, peso: (v: number) => number = () => 1): Modelo {
  const { p } = m;
  const tris: Tri[] = [];
  for (const f of m.f) {
    const corta = f.i.length > 3 && p[f.i[0]].distanceToSquared(p[f.i[2]]) > p[f.i[1]].distanceToSquared(p[f.i[3]]);
    const l = f.i.length === 3 ? [[0, 1, 2]] : corta ? [[1, 2, 3], [1, 3, 0]] : [[0, 1, 2], [0, 2, 3]];
    for (const t of l) tris.push({ i: t.map((q) => f.i[q]) as Tri['i'], uv: t.map((q) => f.uv[q]) as Tri['uv'], r: f.r, g: f.g, vivo: true });
  }
  const de: number[][] = p.map(() => []);
  tris.forEach((t, k) => t.i.forEach((v) => de[v].push(k)));
  // o erro de cada ponto: distância aos planos das faces em volta
  const Q = new Float64Array(p.length * 10);
  const dobras = new Set<number>();
  const soma = (v: number, n: THREE.Vector3, d: number, w: number) => {
    const q = [n.x * n.x, n.x * n.y, n.x * n.z, n.x * d, n.y * n.y, n.y * n.z, n.y * d, n.z * n.z, n.z * d, d * d];
    for (let k = 0; k < 10; k++) Q[v * 10 + k] += q[k] * w;
  };
  const arestas = new Map<number, number>();
  const lado = new Map<number, THREE.Vector3>();
  const chave = (a: number, b: number) => (a < b ? a * 65536 + b : b * 65536 + a);
  for (const t of tris) {
    const [a, b, c] = t.i.map((v) => p[v]);
    const n = A.subVectors(b, a).cross(B.subVectors(c, a)).clone();
    const area = n.length();
    if (area < 1e-12) continue;
    n.divideScalar(area);
    for (const v of t.i) soma(v, n, -n.dot(a), area);
    for (let k = 0; k < 3; k++) {
      const e = chave(t.i[k], t.i[(k + 1) % 3]);
      arestas.set(e, (arestas.get(e) ?? 0) + 1);
      const o = lado.get(e);
      // pano dobrado para dentro (barra da saia, boca da manga): a dobra é um contorno
      if (o && o.dot(n) < 0.1) dobras.add(e);
      lado.set(e, n);
    }
  }
  const beira = new Set<number>();
  for (const [e, n] of arestas) if (n === 1) for (const v of [Math.floor(e / 65536), e % 65536]) beira.add(v);
  for (const t of tris) for (let k = 0; k < 3; k++) {
    const [a, b] = [t.i[k], t.i[(k + 1) % 3]];
    const e0 = chave(a, b);
    if (arestas.get(e0) !== 1 && !dobras.has(e0)) continue;
    // na beirada aberta, um plano em pé segura o contorno
    const e = A.subVectors(p[b], p[a]).clone();
    const n = B.subVectors(p[t.i[(k + 2) % 3]], p[a]).cross(e).cross(e).normalize().clone();
    for (const v of [a, b]) soma(v, n, -n.dot(p[a]), e.lengthSq() * 3);
  }
  const erro = (u: number, v: number): number => {
    const { x, y, z } = p[v];
    let s = 0;
    for (const o of [u, v]) {
      const k = o * 10;
      s += Q[k] * x * x + 2 * Q[k + 1] * x * y + 2 * Q[k + 2] * x * z + 2 * Q[k + 3] * x + Q[k + 4] * y * y + 2 * Q[k + 5] * y * z + 2 * Q[k + 6] * y + Q[k + 7] * z * z + 2 * Q[k + 8] * z + Q[k + 9];
    }
    return Math.max(0, s) * peso(u) + 1e-9 * p[u].distanceToSquared(p[v]);
  };
  const canto = (t: Tri, k: number) => `${t.r},${t.g},${t.uv[k][0].toFixed(3)},${t.uv[k][1].toFixed(3)}`;
  /** Pode ir de `u` para `v`? Devolve o desenho de cada canto depois da mudança. */
  const pode = (u: number, v: number): Map<string, UV> | null => {
    const uvs = new Map<string, UV>();
    let dois = 0;
    for (const k of de[u]) {
      const t = tris[k];
      if (!t.vivo) continue;
      const j = t.i.indexOf(v);
      if (j < 0) continue;
      dois++;
      uvs.set(canto(t, t.i.indexOf(u)), t.uv[j]);
    }
    if (!dois || (beira.has(u) && (dois !== 1 || !beira.has(v)))) return null;
    for (const k of de[u]) {
      const t = tris[k];
      if (!t.vivo || t.i.includes(v)) continue;
      const n = t.i.indexOf(u);
      if (!uvs.has(canto(t, n))) return null;
      // a face não pode virar nem ficar fina demais
      const [a, b] = [p[t.i[(n + 1) % 3]], p[t.i[(n + 2) % 3]]];
      A.subVectors(a, p[u]).cross(B.subVectors(b, p[u]));
      C.subVectors(a, p[v]).cross(B.subVectors(b, p[v]));
      if (C.lengthSq() < 1e-13 || A.dot(C) < 0.25 * A.length() * C.length()) return null;
    }
    return uvs;
  };
  let vivos = tris.length;
  const mexido = new Uint8Array(p.length);
  for (let volta = 0; volta < 60 && vivos > alvo; volta++) {
    const l: [number, number, number][] = [];
    const visto = new Set<number>();
    for (const t of tris) if (t.vivo) for (let k = 0; k < 3; k++) {
      const [a, b] = [t.i[k], t.i[(k + 1) % 3]];
      const e = chave(a, b);
      if (visto.has(e)) continue;
      visto.add(e);
      const [x, y] = [erro(a, b), erro(b, a)];
      l.push(x <= y ? [x, a, b] : [y, b, a]);
    }
    l.sort((a, b) => a[0] - b[0]);
    mexido.fill(0);
    let fez = 0;
    // (só a parte mais barata em cada volta: os vizinhos mudam de preço)
    for (const [, a, b] of l.slice(0, Math.max(40, l.length >> 2))) {
      if (vivos <= alvo) break;
      if (mexido[a] || mexido[b]) continue;
      let [u, v] = [a, b];
      let uvs = pode(u, v);
      if (!uvs) ([u, v] = [b, a]), (uvs = pode(u, v));
      if (!uvs) continue;
      for (const k of de[u]) {
        const t = tris[k];
        if (!t.vivo) continue;
        for (const q of t.i) mexido[q] = 1;
        if (t.i.includes(v)) {
          t.vivo = false;
          vivos--;
          continue;
        }
        const n = t.i.indexOf(u);
        t.uv[n] = uvs.get(canto(t, n))!;
        t.i[n] = v;
        de[v].push(k);
      }
      for (let k = 0; k < 10; k++) Q[v * 10 + k] += Q[u * 10 + k];
      mexido[u] = mexido[v] = 1;
      fez++;
    }
    if (!fez) break;
  }
  const s = new Modelo();
  Object.assign(s, { p: m.p, w: m.w, k: m.k });
  s.f = tris.filter((t) => t.vivo).map((t) => ({ i: t.i, uv: t.uv, r: t.r, g: t.g }));
  return s;
}
