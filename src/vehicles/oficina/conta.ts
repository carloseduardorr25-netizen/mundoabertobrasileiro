/** Contas com pontos e curvas usadas pela oficina (tudo em metros; x = lado, y = altura, z = frente). */
export type V3 = [number, number, number];
export type V2 = [number, number];

export const soma = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const menos = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const vezes = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const cruz = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const ponto = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const tam = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
export const une = (a: V3): V3 => {
  const l = tam(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const mistura = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const entre = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
/** Vai de 0 a 1, macio nas pontas, quando `v` anda de `a` até `b`. */
export const macio = (a: number, b: number, v: number): number => {
  const t = entre((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Lista de `n + 1` valores de 0 a 1. */
export const passos = (n: number, a = 0, b = 1): number[] => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

/** Pesos de uma curva que passa pelos pontos, com espaço diferente entre eles (nós `t`). */
function trecho(t: number[], v: number): [number, number, number] {
  let i = 0;
  const n = t.length;
  while (i < n - 2 && v > t[i + 1]) i++;
  const h = t[i + 1] - t[i] || 1e-9;
  return [i, (v - t[i]) / h, h];
}

/** Curva macia que passa por todos os valores `y` nos nós `t`. */
export function curva1(t: number[], y: number[], v: number): number {
  const [i, s, h] = trecho(t, v);
  const n = t.length;
  const incl = (k: number): number => {
    if (k <= 0) return (y[1] - y[0]) / (t[1] - t[0]);
    if (k >= n - 1) return (y[n - 1] - y[n - 2]) / (t[n - 1] - t[n - 2]);
    const a = t[k] - t[k - 1];
    const b = t[k + 1] - t[k];
    return ((y[k] - y[k - 1]) / a * b + (y[k + 1] - y[k]) / b * a) / (a + b);
  };
  const s2 = s * s;
  const s3 = s2 * s;
  return y[i] * (2 * s3 - 3 * s2 + 1) + incl(i) * h * (s3 - 2 * s2 + s) + y[i + 1] * (-2 * s3 + 3 * s2) + incl(i + 1) * h * (s3 - s2);
}

/** Curva no espaço passando pelos pontos; devolve `n + 1` pontos com espaço parecido entre eles. */
export function linha(pts: V3[], n: number, fecha = false): V3[] {
  const p = fecha ? [pts[pts.length - 1], ...pts, pts[0], pts[1]] : pts;
  const t = [0];
  for (let i = 1; i < p.length; i++) t.push(t[i - 1] + Math.max(1e-6, tam(menos(p[i], p[i - 1]))));
  const eixos = [0, 1, 2].map((e) => p.map((q) => q[e]));
  const a = fecha ? t[1] : 0;
  const b = fecha ? t[p.length - 2] : t[p.length - 1];
  const out = passos(n, a, b).map((v) => eixos.map((y) => curva1(t, y, v)) as V3);
  if (fecha) out.pop();
  return out;
}

/**
 * Contorno fechado com cantos arredondados: cada ponto é [a, b, raio]. Sai no sentido em que os
 * pontos foram dados.
 */
export function contorno(pts: [number, number, number][], seg = 5): V2[] {
  const out: V2[] = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const [px, py, r] = pts[i];
    const [ax, ay] = pts[(i + n - 1) % n];
    const [bx, by] = pts[(i + 1) % n];
    const la = Math.hypot(ax - px, ay - py);
    const lb = Math.hypot(bx - px, by - py);
    const ua: V2 = [(ax - px) / la, (ay - py) / la];
    const ub: V2 = [(bx - px) / lb, (by - py) / lb];
    const ang = Math.acos(entre(ua[0] * ub[0] + ua[1] * ub[1], -1, 1));
    const d = r / Math.tan(ang / 2);
    // (ponto no meio de uma reta não tem canto para arredondar)
    if (r <= 0 || !Number.isFinite(d) || ang > Math.PI - 1e-3) {
      out.push([px, py]);
      continue;
    }
    const A: V2 = [px + ua[0] * d, py + ua[1] * d];
    const B: V2 = [px + ub[0] * d, py + ub[1] * d];
    // arco de círculo de A até B
    const bis: V2 = [ua[0] + ub[0], ua[1] + ub[1]];
    const lb2 = Math.hypot(...bis);
    const dc = r / Math.sin(ang / 2);
    const c: V2 = [px + (bis[0] / lb2) * dc, py + (bis[1] / lb2) * dc];
    const a0 = Math.atan2(A[1] - c[1], A[0] - c[0]);
    let da = Math.atan2(B[1] - c[1], B[0] - c[0]) - a0;
    if (da > Math.PI) da -= 2 * Math.PI;
    if (da < -Math.PI) da += 2 * Math.PI;
    const k = Math.max(1, seg);
    for (let j = 0; j <= k; j++) out.push([c[0] + r * Math.cos(a0 + (da * j) / k), c[1] + r * Math.sin(a0 + (da * j) / k)]);
  }
  return out;
}
