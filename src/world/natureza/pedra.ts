import * as THREE from 'three';
import { PB, cor, type V3 } from '../city/malha';

/** Pedras feitas de conta: cada uma sai de um cubo inchado e lascado por planos sorteados. */

const PEDRA = [cor('#8d857a'), cor('#7c766c'), cor('#99907f'), cor('#6f6a62')];
const LIMO = cor('#5f6d38');

/** Número de 0 a 1 que só depende do lugar. */
function sorte(x: number, y: number, z: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Ruído suave em três dimensões (0 a 1). */
export function ruido3(x: number, y: number, z: number): number {
  const [X, Y, Z] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const s = (t: number) => t * t * (3 - 2 * t);
  const [u, v, w] = [s(x - X), s(y - Y), s(z - Z)];
  const m = (a: number, b: number, t: number) => a + (b - a) * t;
  const c = (i: number, j: number, k: number) => sorte(X + i, Y + j, Z + k);
  return m(m(m(c(0, 0, 0), c(1, 0, 0), u), m(c(0, 1, 0), c(1, 1, 0), u), v), m(m(c(0, 0, 1), c(1, 0, 1), u), m(c(0, 1, 1), c(1, 1, 1), u), v), w);
}

/** Faces do cubo (sem a de baixo): eixo da face, eixo u e eixo v. */
const FACES: [V3, V3, V3][] = [
  [[0, 1, 0], [1, 0, 0], [0, 0, -1]],
  [[1, 0, 0], [0, 0, -1], [0, 1, 0]],
  [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
  [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
];

export interface OpcoesPedra {
  /** 0 = seca, 1 = molhada (escura). */
  molhada?: number;
  /** Quanto limo por cima (0 a 1). */
  limo?: number;
  /** Altura em relação ao raio. */
  achata?: number;
  /** Divisões de cada face do cubo. */
  n?: number;
}

/** Pedra de raio `r` com o meio em (x, y, z). */
export function pedra(b: PB, x: number, y: number, z: number, r: number, rnd: () => number, o: OpcoesPedra = {}): void {
  const n = o.n ?? (r > 0.9 ? 4 : r > 0.4 ? 3 : 2);
  const ang = rnd() * 6.283;
  const [ca, sa] = [Math.cos(ang), Math.sin(ang)];
  const alt = (o.achata ?? 0.72) * (0.85 + rnd() * 0.3);
  const larg = 0.75 + rnd() * 0.5;
  // lascas: planos que cortam a bola
  const cortes = Array.from({ length: 9 }, () => {
    const a = rnd() * 6.283;
    const e = rnd() * 1.9 - 0.7;
    return [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e), 0.62 + rnd() * 0.33];
  });
  const s = rnd() * 90;
  const base = PEDRA[Math.floor(rnd() * PEDRA.length)].clone().multiplyScalar((0.85 + rnd() * 0.3) * (1 - 0.45 * (o.molhada ?? 0)));
  const at = (d: V3): V3 => {
    const l = Math.hypot(d[0], d[1], d[2]);
    const [dx, dy, dz] = [d[0] / l, d[1] / l, d[2] / l];
    let q = 1;
    for (const c of cortes) {
      const p = dx * c[0] + dy * c[1] + dz * c[2];
      if (p > 0.05) q = Math.min(q, c[3] / p);
    }
    q *= 0.9 + 0.22 * ruido3(dx * 2.3 + s, dy * 2.3, dz * 2.3);
    const [px, pz] = [dx * larg * q * r, (dz * q * r) / larg ** 0.4];
    return [x + px * ca - pz * sa, y + dy * q * r * alt, z + px * sa + pz * ca];
  };
  b.mat('rocha');
  const w = n + 1;
  const col = new THREE.Color();
  for (const [N, U, V] of FACES) {
    const pts: V3[] = [];
    for (let i = 0; i <= n; i++) {
      for (let j = 0; j <= n; j++) {
        // (os lados não descem até embaixo: ali a pedra está enterrada)
        const u = (j / n) * 2 - 1;
        const v = N[1] ? (i / n) * 2 - 1 : (i / n) * 1.55 - 0.55;
        pts.push(at([N[0] + U[0] * u + V[0] * v, N[1] + U[1] * u + V[1] * v, N[2] + U[2] * u + V[2] * v]));
      }
    }
    const nor = pts.map(() => [0, 0, 0] as V3);
    const tris: number[] = [];
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const a = i * w + j;
        for (const t of [[a, a + 1, a + w + 1], [a, a + w + 1, a + w]]) {
          const [A, B, C] = t.map((k) => pts[k]);
          const e = [B[0] - A[0], B[1] - A[1], B[2] - A[2]];
          const f = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
          const m = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
          for (const k of t) for (let c = 0; c < 3; c++) nor[k][c] += m[c];
          tris.push(...t);
        }
      }
    }
    const esc = Math.max(1, r) / 3.2;
    let i0 = 0;
    pts.forEach((p, k) => {
      const m = nor[k];
      const l = Math.hypot(m[0], m[1], m[2]) || 1;
      m[0] /= l;
      m[1] /= l;
      m[2] /= l;
      const h = (p[1] - y) / (r * alt);
      const verde = (o.limo ?? 0) * Math.max(0, m[1]) * Math.min(1, Math.max(0, ruido3(p[0] * 1.7, p[1] * 1.7, p[2] * 1.7) * 2.6 - 0.7));
      col.copy(base).lerp(LIMO, verde);
      const id = b.ponto(p, m, col, 0.55 + 0.45 * Math.min(1, Math.max(0, h * 0.9 + 0.75)), (k % w) * (2 / n) * esc + (s % 8), Math.floor(k / w) * (2 / n) * esc);
      if (k === 0) i0 = id;
    });
    for (const k of tris) b.i.push(i0 + k);
  }
}

/** Triângulos para a física (malha parada). */
export interface Solido {
  v: number[];
  i: number[];
}

export interface Muralha {
  /** Colunas de pontos, de cima para baixo, todas com a mesma quantidade. */
  p: V3[][];
  /** Para onde a coluna olha (no chão): decide o lado de fora. */
  fora: (i: number) => [number, number];
  /** Pinta o ponto: muda a cor e devolve o claro/escuro. */
  pinta: (i: number, j: number, n: V3, p: V3, cor: THREE.Color) => number;
}

/** Costura as colunas numa parede de pedra só, com a luz macia entre as faces. */
export function muralha(b: PB, g: Muralha, sol?: Solido): void {
  b.mat('rocha');
  const n = g.p.length;
  const m = g.p[0].length;
  const at = (i: number, j: number): V3 => g.p[Math.min(n - 1, Math.max(0, i))][Math.min(m - 1, Math.max(0, j))];
  const col = new THREE.Color();
  const i0 = b.n;
  const s0 = sol ? sol.v.length / 3 : 0;
  let u = 0;
  for (let i = 0; i < n; i++) {
    if (i) {
      const [a, e] = [at(i - 1, m >> 1), at(i, m >> 1)];
      u += Math.min(2.5, Math.hypot(e[0] - a[0], e[2] - a[2]));
    }
    const [fx, fz] = g.fora(i);
    let v = 0;
    for (let j = 0; j < m; j++) {
      const p = at(i, j);
      if (j) {
        const q = at(i, j - 1);
        v += Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
      }
      const [a, e, c, d] = [at(i - 1, j), at(i + 1, j), at(i, j - 1), at(i, j + 1)];
      const [ux, uy, uz] = [e[0] - a[0], e[1] - a[1], e[2] - a[2]];
      const [vx, vy, vz] = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
      let N: V3 = [vy * uz - vz * uy, vz * ux - vx * uz, vx * uy - vy * ux];
      const l = (Math.hypot(...N) || 1) * (N[1] + N[0] * fx + N[2] * fz < 0 ? -1 : 1);
      N = [N[0] / l, N[1] / l, N[2] / l];
      const k = g.pinta(i, j, N, p, col);
      b.ponto(p, N, col, k, (u / 4) % 60, v / 4);
      sol?.v.push(...p);
      if (i === 0 || j === 0) continue;
      const [A, B, C, E] = [(i - 1) * m + j - 1, (i - 1) * m + j, i * m + j - 1, i * m + j];
      for (const tri of [[A, B, C], [C, B, E]]) {
        const [q0, q1, q2] = tri.map((k2) => at(Math.floor(k2 / m), k2 % m));
        const nx = (q1[1] - q0[1]) * (q2[2] - q0[2]) - (q1[2] - q0[2]) * (q2[1] - q0[1]);
        const ny = (q1[2] - q0[2]) * (q2[0] - q0[0]) - (q1[0] - q0[0]) * (q2[2] - q0[2]);
        const nz = (q1[0] - q0[0]) * (q2[1] - q0[1]) - (q1[1] - q0[1]) * (q2[0] - q0[0]);
        for (const k2 of nx * fx + nz * fz + ny > 0 ? tri : [tri[0], tri[2], tri[1]]) {
          b.i.push(i0 + k2);
          sol?.i.push(s0 + k2);
        }
      }
    }
  }
}

export const ROCHA = cor('#9c9385');
export const ROCHA_CLARA = cor('#b8ac98');
export const MUSGO = cor('#58682f');
