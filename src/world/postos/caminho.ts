import * as THREE from 'three';

/** Caixa no chão: meio, rumo (frente = sen, cos), meia largura e meio comprimento. */
export interface Caixa {
  x: number;
  z: number;
  rumo: number;
  hx: number;
  hz: number;
}
type P = [number, number];

const dentro = (c: Caixa, folga: number, [x, z]: P): boolean => {
  const [s, k] = [Math.sin(c.rumo), Math.cos(c.rumo)];
  const [dx, dz] = [x - c.x, z - c.z];
  return Math.abs(dx * k - dz * s) < c.hx + folga && Math.abs(dx * s + dz * k) < c.hz + folga;
};
/** O caminho reto passa por dentro da caixa? */
function corta(c: Caixa, folga: number, a: P, b: P): boolean {
  const [s, k] = [Math.sin(c.rumo), Math.cos(c.rumo)];
  const em = ([x, z]: P): P => [(x - c.x) * k - (z - c.z) * s, (x - c.x) * s + (z - c.z) * k];
  const [p, q] = [em(a), em(b)];
  let [t0, t1] = [0, 1];
  for (const [i, h] of [[0, c.hx + folga], [1, c.hz + folga]] as const) {
    const d = q[i] - p[i];
    if (Math.abs(d) < 1e-9) {
      if (Math.abs(p[i]) >= h) return false;
      continue;
    }
    const [u, v] = [(-h - p[i]) / d, (h - p[i]) / d];
    t0 = Math.max(t0, Math.min(u, v));
    t1 = Math.min(t1, Math.max(u, v));
  }
  return t1 - t0 > 1e-4;
}
/** O ponto livre mais perto (para fora de todas as caixas). */
function fora(p: P, caixas: Caixa[], folga: number): P {
  let q = p;
  for (let volta = 0; volta < 4; volta++) {
    const c = caixas.find((w) => dentro(w, folga, q));
    if (!c) return q;
    const [s, k] = [Math.sin(c.rumo), Math.cos(c.rumo)];
    const [dx, dz] = [q[0] - c.x, q[1] - c.z];
    let [u, v] = [dx * k - dz * s, dx * s + dz * k];
    const [fu, fv] = [c.hx + folga + 0.01, c.hz + folga + 0.01];
    if (fu - Math.abs(u) < fv - Math.abs(v)) u = fu * (u < 0 ? -1 : 1);
    else v = fv * (v < 0 ? -1 : 1);
    q = [c.x + u * k + v * s, c.z - u * s + v * k];
  }
  return q;
}

/** Caminho de quem anda entre os carros e as bombas: devolve as quinas por onde passar, até `b`. */
export function caminho(a: P, b: P, caixas: Caixa[]): P[] {
  for (const folga of [0.27, 0.18, 0.08]) {
    const [i, f] = [fora(a, caixas, folga), fora(b, caixas, folga)];
    const livre = (p: P, q: P) => !caixas.some((c) => corta(c, folga, p, q));
    if (livre(i, f)) return limpa([a, i, f, b]);
    const nos: P[] = [i, f];
    for (const c of caixas) {
      const [s, k] = [Math.sin(c.rumo), Math.cos(c.rumo)];
      for (const x of [-1, 1]) for (const z of [-1, 1]) {
        const [u, v] = [x * (c.hx + folga + 0.03), z * (c.hz + folga + 0.03)];
        const p: P = [c.x + u * k + v * s, c.z - u * s + v * k];
        if (!caixas.some((w) => dentro(w, folga, p))) nos.push(p);
      }
    }
    // o mais curto passando de quina em quina
    const custo = nos.map((_, n) => (n ? Infinity : 0));
    const veio = nos.map(() => -1);
    const feito = new Set<number>();
    for (;;) {
      let n = -1;
      for (let q = 0; q < nos.length; q++) if (!feito.has(q) && custo[q] < Infinity && (n < 0 || custo[q] < custo[n])) n = q;
      if (n < 0 || n === 1) break;
      feito.add(n);
      for (let q = 0; q < nos.length; q++) {
        if (feito.has(q)) continue;
        const d = custo[n] + Math.hypot(nos[q][0] - nos[n][0], nos[q][1] - nos[n][1]);
        if (d < custo[q] && livre(nos[n], nos[q])) {
          custo[q] = d;
          veio[q] = n;
        }
      }
    }
    if (custo[1] === Infinity) continue;
    const rota: P[] = [];
    for (let n = 1; n >= 0; n = veio[n]) rota.unshift(nos[n]);
    return limpa([a, ...rota, b]);
  }
  return [b];
}
/** Sem a saída e sem pontos repetidos. */
const limpa = (l: P[]): P[] => l.slice(1).filter((p, i) => i === l.length - 2 || Math.hypot(p[0] - l[i][0], p[1] - l[i][1]) > 0.02);

/** Altura de quem anda é a do chão; rumo de um ponto ao outro. */
export const rumoDe = (a: THREE.Vector3, b: THREE.Vector3): number => Math.atan2(b.x - a.x, b.z - a.z);
