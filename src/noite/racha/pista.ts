import type { Caminho, P2 } from '../../trabalhos/entregas/Rota';

/** O quarteirão do racha na Zona Industrial: Rua dos Silos, da Chaminé, da Balança e da Fábrica. */
const Q = { x0: 1282, x1: 1691, z0: 542, z1: 706 };
/** O meio da Rua dos Silos e onde fica a linha de largada (a turma fica em volta dela). */
export const RUA = Q.z0;
export const LARGADA = 1318;
export const RETA = 360;
/** Meia distância entre as duas faixas da largada. */
export const FAIXA = 2.35;

/** Um trajeto em retas e curvas redondas, com um ponto a cada 2,5 m. */
function risca(cantos: P2[], raio: number): Caminho {
  const pts: P2[] = [];
  const reta = (a: P2, b: P2) => {
    const n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.z - a.z) / 2.5));
    for (let i = 0; i < n; i++) pts.push({ x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n });
  };
  const rumo = (a: P2, b: P2, d: number): P2 => {
    const c = Math.hypot(b.x - a.x, b.z - a.z);
    return { x: a.x + ((b.x - a.x) * d) / c, z: a.z + ((b.z - a.z) * d) / c };
  };
  let de = cantos[0];
  for (let i = 1; i < cantos.length - 1; i++) {
    const c = cantos[i];
    const [a, b] = [rumo(c, cantos[i - 1], raio), rumo(c, cantos[i + 1], raio)];
    reta(de, a);
    for (let k = 0; k < 7; k++) {
      const t = k / 7;
      const [p, q, r] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
      pts.push({ x: a.x * p + c.x * q + b.x * r, z: a.z * p + c.z * q + b.z * r });
    }
    de = b;
  }
  reta(de, cantos[cantos.length - 1]);
  pts.push(cantos[cantos.length - 1]);
  const l = [0];
  for (let i = 1; i < pts.length; i++) l.push(l[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  return { pts, l, comp: l[l.length - 1] };
}

export type Tipo = 'reta' | 'volta';
export interface Trajeto {
  c: Caminho;
  /** Metros do começo do trajeto até a largada e até a chegada. */
  de: number;
  ate: number;
}
const A = { x: LARGADA - 14, z: RUA };
export const TRAJETO: Record<Tipo, Trajeto> = {
  reta: { c: risca([A, { x: 1872, z: RUA }], 1), de: 14, ate: 14 + RETA },
  volta: (() => {
    const c = risca([A, { x: Q.x1, z: Q.z0 }, { x: Q.x1, z: Q.z1 }, { x: Q.x0, z: Q.z1 }, { x: Q.x0, z: Q.z0 }, { x: LARGADA + 130, z: RUA }], 10);
    return { c, de: 14, ate: c.comp - 130 };
  })(),
};

/** O lugar a `s` metros do começo, `lado` metros para a direita do meio. */
export function noTrajeto(c: Caminho, s: number, lado = 0): P2 & { rumo: number } {
  let [a, b] = [0, c.l.length - 1];
  while (b - a > 1) {
    const m = (a + b) >> 1;
    if (c.l[m] <= s) a = m;
    else b = m;
  }
  const [p, q] = [c.pts[a], c.pts[b]];
  const t = Math.min(1, Math.max(0, (s - c.l[a]) / (c.l[b] - c.l[a] || 1)));
  const rumo = Math.atan2(q.x - p.x, q.z - p.z);
  return { x: p.x + (q.x - p.x) * t - Math.cos(rumo) * lado, z: p.z + (q.z - p.z) * t + Math.sin(rumo) * lado, rumo };
}
/** Quem estava em `s` e agora está em `p`: quantos metros já fez, e a que distância do meio da pista está. */
export function progride(c: Caminho, s: number, p: P2): { s: number; lado: number; longe: number } {
  let [m, k] = [Infinity, 0];
  for (let i = 0; i < c.pts.length; i++) {
    if (c.l[i] < s - 12 || c.l[i] > s + 30) continue;
    const d = (c.pts[i].x - p.x) ** 2 + (c.pts[i].z - p.z) ** 2;
    if (d < m) [m, k] = [d, i];
  }
  const q = noTrajeto(c, c.l[k] + 0.01);
  const [dx, dz] = [p.x - c.pts[k].x, p.z - c.pts[k].z];
  const frente = dx * Math.sin(q.rumo) + dz * Math.cos(q.rumo);
  return { s: Math.max(s - 12, c.l[k] + Math.max(-3, Math.min(3, frente))), lado: -dx * Math.cos(q.rumo) + dz * Math.sin(q.rumo), longe: Math.sqrt(m) };
}
