import * as THREE from 'three';
import type { Malha, Regiao } from './corpo';

/** Peças do corpo esculpido: pontos ligados por faces, com a luz tirada das faces de verdade e até quatro ossos por ponto. */

export const { clamp, lerp, smoothstep } = THREE.MathUtils;
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const G = (d: number, s: number) => Math.exp(-((d / s) ** 2));
export const G2 = (x: number, y: number, cx: number, cy: number, sx: number, sy: number) => Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);
/** Seno e cosseno "quadrados": 2 é elipse, maior fica mais quadrado. */
export const sup = (q: number, e: number) => Math.sign(q) * Math.abs(q) ** (2 / e);
/** O maior e o menor dos dois, com a passagem macia (`k` metros). */
export const smax = (a: number, b: number, k: number) => {
  const h = Math.max(0, k - Math.abs(a - b)) / k;
  return Math.max(a, b) + h * h * k * 0.25;
};
export const smin = (a: number, b: number, k: number) => -smax(-a, -b, k);

/** Valores entre as linhas de uma tabela (primeira coluna em ordem crescente), em curva macia. */
export function curva(l: number[][], y: number): number[] {
  if (y <= l[0][0]) return l[0].slice(1);
  let i = 0;
  while (i < l.length - 2 && l[i + 1][0] < y) i++;
  const [a, b] = [l[i], l[i + 1]];
  const t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
  const [z, c] = [l[Math.max(0, i - 1)], l[Math.min(l.length - 1, i + 2)]];
  const h = b[0] - a[0];
  const [t2, t3] = [t * t, t * t * t];
  return a.slice(1).map((q, k) => {
    const m0 = ((b[k + 1] - z[k + 1]) / Math.max(1e-6, b[0] - z[0])) * h;
    const m1 = ((c[k + 1] - a[k + 1]) / Math.max(1e-6, c[0] - a[0])) * h;
    return (2 * t3 - 3 * t2 + 1) * q + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b[k + 1] + (t3 - t2) * m1;
  });
}

export type Pesos = [osso: number, quanto: number][];
export interface Ponto {
  p: THREE.Vector3;
  u: number;
  v: number;
  /** O u do outro lado da emenda (sem isso, u + 1). */
  uf?: number;
  k?: number;
  w: Pesos;
}

export class Peca {
  P: Ponto[] = [];
  f: number[] = [];
  n: THREE.Vector3[] = [];

  constructor(
    readonly r: Regiao,
    /** Ponto de dentro, para saber qual é o lado de fora. */
    readonly centro: (p: THREE.Vector3) => THREE.Vector3,
  ) {}

  mais(q: Ponto): number {
    return this.P.push(q) - 1;
  }
  quad(a: number, b: number, c: number, d: number): void {
    // corta pela diagonal mais curta
    const [A, B, C, D] = [a, b, c, d].map((i) => this.P[i].p);
    if (A.distanceToSquared(C) <= B.distanceToSquared(D)) this.f.push(a, b, c, a, c, d);
    else this.f.push(a, b, d, b, c, d);
  }

  /** Luz de cada ponto: a média das faces em volta (pontos no mesmo lugar contam juntos). */
  normais(): void {
    const { P, f } = this;
    const junto = new Map<string, THREE.Vector3>();
    const chave = P.map(({ p }) => `${Math.round(p.x * 5e4)},${Math.round(p.y * 5e4)},${Math.round(p.z * 5e4)}`);
    let lado = 0;
    for (let i = 0; i < f.length; i += 3) {
      const [a, b, c] = [P[f[i]].p, P[f[i + 1]].p, P[f[i + 2]].p];
      const n = b.clone().sub(a).cross(c.clone().sub(a));
      const m = a.clone().add(b).add(c).divideScalar(3);
      const d = m.clone().sub(this.centro(m)).normalize();
      lado += n.dot(d);
      for (let k = 0; k < 3; k++) {
        const q = chave[f[i + k]];
        const s = junto.get(q);
        if (s) s.add(n);
        else junto.set(q, n.clone());
      }
    }
    if (lado < 0) {
      for (let i = 0; i < f.length; i += 3) [f[i + 1], f[i + 2]] = [f[i + 2], f[i + 1]];
      for (const s of junto.values()) s.negate();
    }
    this.n = chave.map((q, i) => (junto.get(q)?.clone() ?? P[i].p.clone().sub(this.centro(P[i].p))).normalize());
    for (const n of this.n) if (!(n.lengthSq() > 0.5)) n.set(0, 1, 0);
  }

  /** Põe a peça na malha. */
  entra(m: Malha): void {
    if (!this.n.length) this.normais();
    const base = m.pos.length / 3;
    this.P.forEach((q, i) => {
      const v = m.vert(q.p, this.n[i], this.r, q.u, q.v, q.k ?? 1, 0);
      const w = q.w.filter((x) => x[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4);
      const t = w.reduce((s, x) => s + x[1], 0) || 1;
      for (let k = 0; k < 4; k++) {
        m.si[v * 4 + k] = w[k]?.[0] ?? 0;
        m.sw[v * 4 + k] = (w[k]?.[1] ?? 0) / t;
      }
    });
    const [A, B, C] = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)];
    for (let i = 0; i < this.f.length; i += 3) {
      const [a, b, c] = [this.f[i], this.f[i + 1], this.f[i + 2]];
      A.copy(this.P[a].p);
      B.copy(this.P[b].p).sub(A);
      C.copy(this.P[c].p).sub(A);
      if (B.cross(C).lengthSq() > 1e-16) m.idx.push(base + a, base + b, base + c);
    }
  }
}

/** Uma grade de L x N quadrados. `fecha`: a última coluna é a primeira. `solto`: sem pular o desenho na emenda. */
export function grade(L: number, N: number, f: (i: number, j: number) => Ponto, r: Regiao, centro: (p: THREE.Vector3) => THREE.Vector3, op: { fecha?: boolean; solto?: boolean } = {}): Peca {
  const q = new Peca(r, centro);
  for (let i = 0; i <= L; i++) {
    const l = Array.from({ length: op.fecha ? N : N + 1 }, (_, j) => f(i, j));
    if (op.fecha) l.push({ ...l[0], p: l[0].p.clone(), u: op.solto ? l[0].u : (l[0].uf ?? l[0].u + 1) });
    // na pele o desenho vai e volta, para não aparecer emenda
    if (op.fecha && !op.solto && r === 'pele') l.forEach((x, j) => (x.u = 1 - Math.abs((2 * j) / N - 1)));
    for (const x of l) q.mais(x);
  }
  const w = N + 1;
  for (let i = 0; i < L; i++) for (let j = 0; j < N; j++) q.quad(i * w + j, i * w + j + 1, (i + 1) * w + j + 1, (i + 1) * w + j);
  return q;
}
