import { type V2, type V3, curva1, lerp, menos, passos, tam, une, vezes } from './conta';
import type { NomeFigura } from './figuras';
import type { Forja } from './forja';

/** Um corte do casco: lugar do alto e do fundo (altura, frente), meia largura e onde é mais largo (0 = fundo, 1 = alto). */
export interface Corte {
  a: V2;
  b: V2;
  m: number;
  c?: number;
}
type Casco = (t: number, v: number) => V3;

/**
 * Peça oca de carenagem (tanque, rabeta, banco): passa macio por vários cortes, da frente para trás.
 * `eL` e `eA` dizem quanto o corte é redondo (1) ou quadrado (perto de 0.4). Devolve o lugar de cada
 * ponto (v = 0 é o alto, 0.25 o lado esquerdo).
 */
export function casco(f: Forja, cortes: Corte[], o: { n: number; m: number; eL?: number; eA?: number; tampas?: boolean }): Casco {
  const { eL = 0.7, eA = 0.75 } = o;
  const meio = cortes.map((q): V3 => [0, (q.a[0] + q.b[0]) / 2, (q.a[1] + q.b[1]) / 2]);
  const t = [0];
  for (let i = 1; i < cortes.length; i++) t.push(t[i - 1] + tam(menos(meio[i], meio[i - 1])));
  const tot = t[t.length - 1];
  const k = t.map((q) => q / tot);
  const lista = [cortes.map((q) => q.a[0]), cortes.map((q) => q.a[1]), cortes.map((q) => q.b[0]), cortes.map((q) => q.b[1]), cortes.map((q) => q.m), cortes.map((q) => q.c ?? 0.5)];
  const e = (q: number, n: number) => Math.sign(q) * Math.pow(Math.abs(q), n);
  const fn: Casco = (u, v) => {
    const [ay, az, by, bz, m, c] = lista.map((l) => curva1(k, l, u));
    const g = v * Math.PI * 2;
    const q = e(Math.cos(g), eA);
    const h = q > 0 ? c + (1 - c) * q : c + c * q;
    return [Math.max(0, m) * e(Math.sin(g), eL), lerp(by, ay, h), lerp(bz, az, h)];
  };
  f.superficie(passos(o.n), passos(o.m), fn, { vira: true });
  if (o.tampas !== false) {
    for (const [i, s] of [[0, 1], [1, -1]] as const) {
      const p = passos(o.m).slice(0, -1).map((v) => fn(i, v));
      if (Math.max(...p.map((q) => q[0])) < 0.004) continue;
      const N = vezes(une(menos(fn(0, 0.5 + 1e-4), fn(1, 0.5 + 1e-4))), s);
      const ids = p.map((q) => f.v(q, N));
      for (let j = 1; j + 1 < ids.length; j++) f.tri(ids[0], ids[s > 0 ? j + 1 : j], ids[s > 0 ? j : j + 1]);
    }
  }
  return fn;
}

/** Figura colada nos dois lados de um casco: de `t0` a `t1` no comprimento e de `v0` (em cima) a `v1` (embaixo) na volta. */
export function colante(g: Forja, fn: Casco, t0: number, t1: number, v0: number, v1: number, figura: NomeFigura, n = 8, m = 4, afasta = 0.0018): void {
  g.superficie(passos(n, t0, t1), passos(m, v1, v0), fn, { figura, afasta });
  g.superficie(passos(n, t1, t0), passos(m, 1 - v1, 1 - v0), fn, { figura, afasta });
}

/** Chapa de lado (plano frente × altura) nos dois lados da moto; o contorno vem em [frente, altura]. `abre` afasta a parte de baixo. */
export function lateral(f: Forja, x: number, cont: V2[], grossura: number, quina: number, abre = 0): void {
  const [zs, ys] = [cont.map((q) => q[0]), cont.map((q) => q[1])];
  const c: V2 = [(Math.min(...zs) + Math.max(...zs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  f.dosDois(() => f.em([x, c[1], c[0]], [0, Math.PI / 2, 0], () => f.em([0, 0, 0], [abre, 0, 0], () => f.chapa(cont.map(([z, y]): V2 => [-(z - c[0]), y - c[1]]), grossura, quina))));
}
