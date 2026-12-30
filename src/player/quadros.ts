import * as THREE from 'three';
import type { Malha, Regiao } from './corpo';

/**
 * Malha de poucos quadrados, como nos jogos da época: os pontos são divididos entre as faces (nada de
 * peça atravessando peça), a luz sai macia das faces em volta e o desenho pode ter emenda sem abrir a malha.
 */

export const { clamp, lerp, smoothstep } = THREE.MathUtils;
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const G = (d: number, s: number) => Math.exp(-((d / s) ** 2));
/** Seno e cosseno "quadrados": 2 é elipse, maior fica mais quadrado. */
export const sup = (q: number, e: number) => Math.sign(q) * Math.abs(q) ** (2 / e);

/** Valores entre as linhas de uma tabela (primeira coluna em ordem crescente). */
export function entre(l: number[][], y: number): number[] {
  let i = 0;
  while (i < l.length - 2 && l[i + 1][0] < y) i++;
  const [a, b] = [l[i], l[i + 1]];
  const t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
  return a.slice(1).map((q, k) => lerp(q, b[k + 1], t));
}

export type Pesos = [osso: number, quanto: number][];
export type UV = [number, number];
interface Face {
  i: number[];
  uv: UV[];
  r: Regiao;
  /** Grupo de luz: faces de grupos diferentes fazem quina. */
  g: number;
}

export class Modelo {
  p: THREE.Vector3[] = [];
  w: Pesos[] = [];
  /** Sombra pintada no ponto (1 normal). */
  k: number[] = [];
  f: Face[] = [];

  ponto(p: THREE.Vector3, w: Pesos, k = 1): number {
    this.w.push(w);
    this.k.push(k);
    return this.p.push(p) - 1;
  }

  /** Quadrado (ou triângulo) com a frente no sentido contrário ao do relógio. */
  face(i: number[], uv: UV[], r: Regiao, g = 0): void {
    const c = i.map((q, n) => [q, uv[n]] as const).filter(([q], n, l) => l.findIndex((x) => x[0] === q) === n);
    if (c.length > 2) this.f.push({ i: c.map((x) => x[0]), uv: c.map((x) => x[1]), r, g });
  }

  /** Liga fileiras de pontos em quadrados: `l[i][j]`, com i subindo e j para a esquerda de quem olha de fora. */
  rede(l: number[][], uv: (i: number, j: number) => UV, r: Regiao, op: { g?: number; pula?: (i: number, j: number) => boolean; vira?: boolean } = {}): void {
    for (let i = 0; i + 1 < l.length; i++) for (let j = 0; j + 1 < l[i].length; j++) {
      if (op.pula?.(i, j)) continue;
      const c: [number, number][] = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]];
      if (op.vira) c.reverse();
      this.face(c.map(([a, b]) => l[a][b]), c.map(([a, b]) => uv(a, b)), r, op.g);
    }
  }

  /** O ponto da frente em (x, y): lugar, luz e o desenho dali. `lado`: olha pelo lado (x é a profundidade). */
  olha(x: number, y: number, r: Regiao, lado = false): { p: THREE.Vector3; n: THREE.Vector3; uv: UV } | null {
    let melhor: { p: THREE.Vector3; n: THREE.Vector3; uv: UV } | null = null;
    const a = (p: THREE.Vector3): [number, number, number] => (lado ? [p.z, p.y, p.x] : [p.x, p.y, p.z]);
    for (const f of this.f) {
      if (f.r !== r) continue;
      for (let t = 1; t + 1 < f.i.length; t++) {
        const q = [0, t, t + 1];
        const [A, B, C] = q.map((n) => a(this.p[f.i[n]]));
        const d = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1]);
        if (Math.abs(d) < 1e-12) continue;
        const u = ((B[1] - C[1]) * (x - C[0]) + (C[0] - B[0]) * (y - C[1])) / d;
        const v = ((C[1] - A[1]) * (x - C[0]) + (A[0] - C[0]) * (y - C[1])) / d;
        const w = 1 - u - v;
        if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue;
        const z = u * A[2] + v * B[2] + w * C[2];
        const c = lado ? melhor?.p.x : melhor?.p.z;
        if (z < 0 || (c !== undefined && c >= z)) continue;
        const [P, Q, R] = q.map((n) => this.p[f.i[n]]);
        const k = (e: 0 | 1) => u * f.uv[0][e] + v * f.uv[t][e] + w * f.uv[t + 1][e];
        melhor = { p: lado ? V(z, y, x) : V(x, y, z), n: Q.clone().sub(P).cross(R.clone().sub(P)).normalize(), uv: [k(0), k(1)] };
      }
    }
    return melhor;
  }

  /** Põe tudo na malha do corpo: primeiro os quadrados (de dois em dois triângulos), depois os triângulos soltos. */
  entra(m: Malha, depois?: (v: number, ponto: number) => void): void {
    const { p, f } = this;
    const luz = new Map<string, THREE.Vector3>();
    for (const q of f) {
      const c = q.i.map((i) => p[i]);
      const n = c.length > 3 ? c[2].clone().sub(c[0]).cross(c[3].clone().sub(c[1])) : c[1].clone().sub(c[0]).cross(c[2].clone().sub(c[0]));
      for (const i of q.i) {
        const s = luz.get(`${i},${q.g}`);
        if (s) s.add(n);
        else luz.set(`${i},${q.g}`, n.clone());
      }
    }
    for (const n of luz.values()) n.normalize();
    const feito = new Map<string, number>();
    const no = (q: Face, n: number): number => {
      const i = q.i[n];
      const chave = `${i},${q.g},${q.r},${q.uv[n][0].toFixed(4)},${q.uv[n][1].toFixed(4)}`;
      let v = feito.get(chave);
      if (v === undefined) {
        v = m.vert(p[i], luz.get(`${i},${q.g}`)!, q.r, q.uv[n][0], q.uv[n][1], this.k[i], 0);
        const w = this.w[i].filter((x) => x[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4);
        const t = w.reduce((s, x) => s + x[1], 0) || 1;
        for (let e = 0; e < 4; e++) (m.si[v * 4 + e] = w[e]?.[0] ?? 0), (m.sw[v * 4 + e] = (w[e]?.[1] ?? 0) / t);
        depois?.(v, i);
        feito.set(chave, v);
      }
      return v;
    };
    for (const q of f) if (q.i.length === 4) {
      const v = q.i.map((_, n) => no(q, n));
      const c = q.i.map((i) => p[i]);
      // corta pela diagonal mais curta
      if (c[0].distanceToSquared(c[2]) <= c[1].distanceToSquared(c[3]) + 1e-9) m.idx.push(v[0], v[1], v[2], v[0], v[2], v[3]);
      else m.idx.push(v[1], v[2], v[3], v[1], v[3], v[0]);
    }
    for (const q of f) if (q.i.length === 3) m.idx.push(...q.i.map((_, n) => no(q, n)));
  }
}
