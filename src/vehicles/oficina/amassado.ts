import * as THREE from 'three';
import type { Ficha, Luz } from './ficha';
import { FECHADO } from './ficha';

/**
 * Lataria que afunda onde bateu. Cada batida guarda o lugar dela no veículo (como ele saiu da fábrica, com
 * tudo fechado: a porta amassada abre amassada), para onde empurrou, o tamanho e a fundura; o desenho empurra
 * os pontos da chapa na hora de desenhar.
 */
export interface Batida {
  x: number;
  y: number;
  z: number;
  /** Fundura (m). */
  d: number;
  /** Para onde a chapa foi empurrada (no plano do chão). */
  ax: number;
  az: number;
  /** Raio da marca (m). */
  r: number;
}

/** Quantas marcas um veículo guarda. */
export const MARCAS = 6;
/** Fundura de uma batida média e da mais forte (m). */
export const MEDIA = 0.15;
export const FORTE = 0.42;

/** Fundura pela força da pancada (m/s perdidos) e pela largura do veículo: a moto quase não tem o que afundar. */
export function fundura(forca: number, meia: number): number {
  const d = THREE.MathUtils.clamp(0.05 + forca * forca * 0.0019, 0.04, FORTE);
  return meia < 0.6 ? d * 0.3 : meia > 1.1 ? d * 0.75 : d;
}

/** Junta mais uma batida: no mesmo lugar ela afunda mais; sem vaga, sai a mais rasa. */
export function junta(l: Batida[], b: Batida): Batida[] {
  const perto = l.find((q) => Math.hypot(q.x - b.x, (q.y - b.y) * 0.5, q.z - b.z) < 0.45 && q.ax * b.ax + q.az * b.az > 0.6);
  if (perto) {
    const d = Math.min(FORTE * 1.1, Math.hypot(perto.d, b.d));
    return l.map((q) => (q === perto ? { ...(b.d > q.d ? b : q), d, r: Math.max(q.r, b.r) } : q));
  }
  return [...l, b].sort((p, q) => q.d - p.d).slice(0, MARCAS);
}

/** Peças que rodam (rodas, pedal, hélice) e a sombra do chão não amassam: um bit para cada uma que amassa. */
export function amassaveis(ficha: Ficha, quantas: number): number {
  const [a, b] = [0, 1.3].map((roda) => {
    const m = Array.from({ length: quantas }, () => new THREE.Matrix4());
    ficha.mexe(m, { ...FECHADO, roda, pedal: roda, helice: roda, parado: 0 });
    return m;
  });
  return a.reduce((s, m, i) => (m.elements.every((v, k) => Math.abs(v - b[i].elements[k]) < 1e-6) ? s | (1 << i) : s), 0);
}

/** Faróis e lanternas que a batida pegou. */
export function quebradas(luzes: Luz[], l: Batida[]): Luz[] {
  return luzes.filter((q) => l.some((b) => {
    if (b.d < 0.1) return false;
    const [dx, dy, dz] = [q.p[0] - b.x, q.p[1] - b.y, q.p[2] - b.z];
    const s = dx * b.ax + dz * b.az;
    return Math.abs(s) < 0.7 && Math.hypot(dx - s * b.ax, dy, dz - s * b.az) < b.r * (0.35 + b.d * 1.2) + q.r[0];
  }));
}

/** Onde o vidro mais perto da batida trinca: [x, y, z, força] (null = não chegou nele). */
export function trinca(vidro: THREE.BufferGeometry | null, b: Batida): [number, number, number, number] | null {
  if (!vidro || b.d < MEDIA * 0.8) return null;
  const p = vidro.attributes.position;
  const [x, y, z] = [b.x + b.ax * 0.5, b.y + 0.55, b.z + b.az * 0.5];
  let [m, melhor] = [1.9, -1];
  const i = vidro.index!;
  const c = (t: number, e: number) => (p.getComponent(i.getX(t), e) + p.getComponent(i.getX(t + 1), e) + p.getComponent(i.getX(t + 2), e)) / 3;
  for (let t = 0; t < i.count; t += 3) {
    if (c(t, 1) < 0.85) continue;
    const q = Math.hypot(c(t, 0) - x, c(t, 1) - y, c(t, 2) - z);
    if (q < m) [m, melhor] = [q, t];
  }
  return melhor < 0 ? null : [c(melhor, 0), c(melhor, 1), c(melhor, 2), Math.min(1, (b.d - 0.06) / 0.3)];
}

/** Quanto um ponto `p` afunda com a batida `A` (lugar, fundura) e `B` (direção, raio); em `g`, a ladeira da chapa. */
export const AMASSA = `
float afunda(vec3 p, vec4 A, vec4 B, out vec3 g) {
  vec3 e = vec3(B.x, 0.0, B.y);
  vec3 q = p - A.xyz;
  float s = dot(q, e);
  vec3 t = q - e * s;
  t.y *= 1.2;
  float u = 1.0 - dot(t, t) / (B.z * B.z);
  g = vec3(0.0);
  if (u <= 0.0 || A.w <= 0.0) return 0.0;
  float w = 1.0 - smoothstep(0.0, 0.55 + A.w * 2.4, s);
  g = -4.0 * A.w * w * u * t / (B.z * B.z);
  return A.w * w * u * u;
}
/** A chapa vai para dentro com dobras, e o para-choque pende do lado que bateu. */
vec3 empurra(vec3 p, vec4 A, vec4 B) {
  vec3 g;
  float h = afunda(p, A, B, g);
  if (h <= 0.0) return vec3(0.0);
  // (dobras de chapa: subidas e descidas em linha reta, com quina)
  float v = p.x * abs(B.y) + p.z * abs(B.x);
  float dobra = 1.0 + 0.38 * (abs(fract(v * 2.3 + p.y * 1.1 + 0.2) - 0.5) + abs(fract(v * 1.3 - p.y * 2.9) - 0.5) - 0.5) * 2.0;
  float baixo = smoothstep(0.66, 0.5, p.y) * smoothstep(0.16, 0.26, p.y) * step(0.7, abs(B.y));
  return vec3(B.x * h * dobra, -h * 0.55 * baixo, B.y * h * dobra);
}
`;

/** Quem pode ser amassado por quem joga: pelo número do corpo dele na física. */
export const BATIVEIS = new Map<number, { bateu(x: number, z: number, nx: number, nz: number, forca: number, larga: number): void }>();

/** Batida no mundo → marca no veículo que está em (px, pz) com o rumo dado. (nx, nz) aponta para dentro dele. */
export function marcaEm(px: number, pz: number, rumo: number, half: readonly number[], centro: number, x: number, z: number, nx: number, nz: number, d: number, larga: number, alto = 0.5): Batida {
  const [s, c] = [Math.sin(rumo), Math.cos(rumo)];
  const [dx, dz] = [x - px, z - pz];
  const lx = THREE.MathUtils.clamp(dx * c - dz * s, -half[0], half[0]);
  const lz = THREE.MathUtils.clamp(dx * s + dz * c, centro - half[2], centro + half[2]);
  const [ax, az] = [nx * c - nz * s, nx * s + nz * c];
  const l = Math.hypot(ax, az) || 1;
  return { x: lx, y: alto, z: lz, d, ax: ax / l, az: az / l, r: Math.min(1.2, 0.42 + larga * 0.35 + d * 0.8) };
}
