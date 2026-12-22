import * as THREE from 'three';
import { type V2, type V3, linha, passos } from './conta';
import type { Forja, Tinta } from './forja';
import { ESCURO } from './roda';

/** Para-lama em arco em volta de uma roda. Ângulo 0 = para a frente, 90 = para cima, 180 = para trás. */
export function paralamaArco(
  f: Forja,
  o: { y: number; z: number; raio: number; de: number; ate: number; larg: (t: number) => number; saia: (t: number) => number; tinta: Tinta; n: number; m: number; dentro?: boolean },
): void {
  const A = 1.38;
  const fn = (t: number, v: number): V3 => {
    const g = ((o.de + (o.ate - o.de) * t) * Math.PI) / 180;
    const r = o.raio - (o.saia(t) * (1 - Math.cos(v * A))) / (1 - Math.cos(A));
    return [(o.larg(t) * Math.sin(v * A)) / Math.sin(A), o.y + r * Math.sin(g), o.z + r * Math.cos(g)];
  };
  const [us, vs] = [passos(o.n), passos(o.m, -1, 1)];
  f.tinta(o.tinta);
  f.superficie(us, vs, fn, { vira: true });
  if (o.dentro === false) return;
  f.tinta(ESCURO);
  f.superficie(us, vs, fn, { afasta: 0.0025 });
}

/** Mola enrolada de `a` até `b`. */
export function mola(f: Forja, a: V3, b: V3, r: number, voltas: number, fio: number): void {
  const e = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), e.clone().normalize());
  const p = new THREE.Vector3();
  const n = voltas * (f.capricho < 1 ? 6 : 9);
  f.tubo(
    passos(n).map((t) => {
      const g = t * voltas * Math.PI * 2;
      p.set(Math.cos(g) * r, t * e.length(), Math.sin(g) * r).applyQuaternion(q);
      return [a[0] + p.x, a[1] + p.y, a[2] + p.z] as V3;
    }),
    fio,
    f.capricho < 1 ? 3 : 4,
  );
}

/** Peça roliça entre dois pontos, com o raio dado em alguns lugares: [distância de 0 a 1, raio]. */
export function pino(f: Forja, a: V3, b: V3, perfil: V2[], seg: number): void {
  const e = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const l = e.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), e.normalize());
  const g = new THREE.Euler().setFromQuaternion(q, 'YXZ');
  f.em(a, [g.x, g.y, g.z], () => f.torno(perfil.map(([t, r]) => [r, t * l]), seg));
}

/** Banco: corte arredondado que muda de largura e altura no comprimento. Devolve o lugar de cada ponto (v = 0 é o alto). */
export function estofado(f: Forja, o: { z0: number; z1: number; topo: (t: number) => number; fundo: (t: number) => number; meia: (t: number) => number; n: number; m: number }): (t: number, v: number) => V3 {
  const fn = (t: number, v: number): V3 => {
    // nas pontas ele se fecha, redondo
    const k = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t * 2 - 1), 7)));
    const g = v * Math.PI * 2;
    const e = (q: number, n: number) => Math.sign(q) * Math.pow(Math.abs(q), n);
    const [a, b] = [o.topo(t), o.fundo(t)];
    return [o.meia(t) * k * e(Math.sin(g), 0.62), (a + b) / 2 + ((a - b) / 2) * (0.12 + 0.88 * k) * e(Math.cos(g), 0.72), o.z0 + (o.z1 - o.z0) * t];
  };
  const us = passos(o.n).map((t) => 0.5 - 0.5 * Math.cos(t * Math.PI)).map((t, i) => (t + i / o.n) / 2);
  f.superficie(us, passos(o.m), fn, { vira: o.z1 < o.z0, pontas: o.z1 < o.z0 ? [[0, 0, 1], [0, 0, -1]] : [[0, 0, -1], [0, 0, 1]] });
  return fn;
}

/** Cano que passa macio pelos pontos. */
export const cano = (f: Forja, pts: V3[], r: number, lados: number, n: number, tampas = false): void => f.tubo(linha(pts, n), r, lados, { tampas });
