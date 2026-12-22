import * as THREE from 'three';
import { COL, LF, PB, cor, type PropColliders, type V3 } from './malha';

/** Árvores da cidade: tronco na malha das casas e copa de folhas recortadas. */

/** Copa de cada espécie: cores e forma. */
export interface Especie {
  copa: THREE.Color[];
  tipo: 'redonda' | 'camadas' | 'larga' | 'palma' | 'leque' | 'bananeira' | 'moita';
  /** Altura do tronco (fração da altura) e raios da copa (frações). */
  tronco: number;
  rx: number;
  ry: number;
  raioTronco: number;
}
export const ESPECIES: Record<string, Especie> = {
  oiti: { copa: [cor('#2f5d2a'), cor('#3a6b31')], tipo: 'redonda', tronco: 0.35, rx: 0.4, ry: 0.3, raioTronco: 0.2 },
  nim: { copa: [cor('#4f7d36'), cor('#5c8a3d')], tipo: 'redonda', tronco: 0.42, rx: 0.33, ry: 0.28, raioTronco: 0.17 },
  castanhola: { copa: [cor('#4e7a2e'), cor('#5f8a35'), cor('#9a5a2c')], tipo: 'camadas', tronco: 0.45, rx: 0.46, ry: 0.11, raioTronco: 0.22 },
  cajueiro: { copa: [cor('#5b7a32'), cor('#68873a')], tipo: 'larga', tronco: 0.25, rx: 0.55, ry: 0.3, raioTronco: 0.2 },
  mangueira: { copa: [cor('#24502a'), cor('#2e5c2f')], tipo: 'redonda', tronco: 0.3, rx: 0.46, ry: 0.38, raioTronco: 0.3 },
  ficus: { copa: [cor('#2d5a2c'), cor('#356432')], tipo: 'redonda', tronco: 0.32, rx: 0.36, ry: 0.38, raioTronco: 0.2 },
  ipe_amarelo: { copa: [cor('#e3bd22'), cor('#d4a91a')], tipo: 'redonda', tronco: 0.42, rx: 0.36, ry: 0.27, raioTronco: 0.17 },
  ipe_rosa: { copa: [cor('#d57ab0'), cor('#c76aa2')], tipo: 'redonda', tronco: 0.42, rx: 0.36, ry: 0.27, raioTronco: 0.17 },
  coqueiro: { copa: [cor('#3f8a3a'), cor('#4a9442')], tipo: 'palma', tronco: 1, rx: 0.3, ry: 0, raioTronco: 0.17 },
  palmeira: { copa: [cor('#4d8f3f'), cor('#57994a')], tipo: 'palma', tronco: 1, rx: 0.32, ry: 0, raioTronco: 0.19 },
  palmeira_imperial: { copa: [cor('#3d7f38'), cor('#478a40')], tipo: 'palma', tronco: 1, rx: 0.22, ry: 0, raioTronco: 0.22 },
  carnauba: { copa: [cor('#6f8f6a'), cor('#7a9a72')], tipo: 'leque', tronco: 1, rx: 0.25, ry: 0, raioTronco: 0.16 },
  bananeira: { copa: [cor('#83b54d'), cor('#78a845')], tipo: 'bananeira', tronco: 0.4, rx: 0.4, ry: 0, raioTronco: 0.13 },
  mato: { copa: [cor('#6f8a3c'), cor('#7b9445')], tipo: 'moita', tronco: 0, rx: 0.6, ry: 0.4, raioTronco: 0 },
};

/** Tronco de 5 lados, afinando de r0 a r1 e inclinado (lx, lz). */
function tronco(b: PB, x: number, y: number, z: number, r0: number, r1: number, h: number, lx: number, lz: number, col: THREE.Color): void {
  const n = 5;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);
    b.quad(
      [x + c0 * r0, y, z + s0 * r0],
      [x + c1 * r0, y, z + s1 * r0],
      [x + lx + c1 * r1, y + h, z + lz + s1 * r1],
      [x + lx + c0 * r1, y + h, z + lz + s0 * r1],
      col,
      0,
      [(c0 + c1) / 2, 0, (s0 + s1) / 2],
      i < 2 ? 0.85 : 1,
    );
  }
}

/** Pedaço da textura do galho (metade de cima, à esquerda), direto e espelhado. */
const GALHO = [0.005, 0.503, 0.495, 0.503, 0.495, 0.998, 0.005, 0.998];
const GALHO_ESPELHO = [0.495, 0.503, 0.005, 0.503, 0.005, 0.998, 0.495, 0.998];
/** A palma: primeira e segunda metade (da base à ponta). */
const PALMA_1 = [0.505, 0.502, 0.995, 0.502, 0.995, 0.75, 0.505, 0.75];
const PALMA_2 = [0.505, 0.75, 0.995, 0.75, 0.995, 0.998, 0.505, 0.998];
const FOLHA_1 = [0.62, 0.55, 0.88, 0.55, 0.88, 0.75, 0.62, 0.75];
const FOLHA_2 = [0.62, 0.75, 0.88, 0.75, 0.88, 0.975, 0.62, 0.975];

/** Copa: `n` galhos recortados em volta do centro, os de cima deitados e os de baixo caídos. */
function copa(lf: LF, cx: number, cy: number, cz: number, rx: number, ry: number, col: THREE.Color, rnd: () => number, n: number): void {
  const cen: V3 = [cx, cy - ry * 0.4, cz];
  const cc = col.clone().multiplyScalar(1.9);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 * 1.618 + rnd() * 0.8;
    const e = i < n * 0.28 ? 0.75 : i < n * 0.7 ? 0.12 : -0.42;
    const d = i < n * 0.28 ? 0.18 : 0.5;
    const px = cx + Math.cos(a) * rx * d;
    const pz = cz + Math.sin(a) * rx * d;
    const py = cy + ry * e;
    const w = rx * (0.72 + rnd() * 0.25);
    const h = Math.max(ry * 0.95, rx * 0.62) * (0.85 + rnd() * 0.3);
    const tilt = (rnd() - 0.5) * 1.1 + (e > 0.5 ? 1.1 : 0);
    const ya = a + (rnd() - 0.5) * 1.6;
    // eixos do cartão: r (deitado) e q (para cima, inclinado)
    const rX = -Math.sin(ya);
    const rZ = Math.cos(ya);
    const qX = Math.cos(ya) * Math.sin(tilt);
    const qY = Math.cos(tilt);
    const qZ = Math.sin(ya) * Math.sin(tilt);
    const V = (s: number, t: number): V3 => [px + rX * w * s + qX * h * t, py + qY * h * t, pz + rZ * w * s + qZ * h * t];
    const kb = 0.62 + 0.2 * (e + 0.4);
    lf.card([V(-1, -1), V(1, -1), V(1, 1), V(-1, 1)], rnd() < 0.5 ? GALHO : GALHO_ESPELHO, cen, cc, [kb, kb, 1.05, 1.05]);
  }
}

/** Esfera achatada que faz a sombra da copa (a folha recortada não entra na sombra). */
export interface Copa {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
}

export function arvore(b: PB, lf: LF, x: number, y: number, z: number, sp: Especie, h: number, rnd: () => number, coll: PropColliders, sombra: Copa[]): void {
  const tinta = sp.copa[Math.floor(rnd() * sp.copa.length)];
  const rot = rnd() * Math.PI * 2;
  switch (sp.tipo) {
    case 'redonda':
    case 'larga': {
      const ht = h * sp.tronco;
      const rt = sp.raioTronco * (0.7 + h / 25);
      const lx = (rnd() - 0.5) * 0.4;
      const lz = (rnd() - 0.5) * 0.4;
      tronco(b, x, y - 0.2, z, rt, rt * 0.7, ht + 0.4, lx, lz, COL.tronco);
      const cy = y + ht + h * sp.ry * 0.85;
      copa(lf, x + lx, cy, z + lz, h * sp.rx, h * sp.ry, tinta, rnd, 14);
      sombra.push({ x: x + lx, y: cy, z: z + lz, rx: h * sp.rx * 0.95, ry: h * sp.ry * 0.9 });
      coll.cyl.push(x, y + 1.5, z, rt + 0.05, 1.5);
      break;
    }
    case 'camadas': {
      const ht = h * sp.tronco;
      const rt = sp.raioTronco * (0.7 + h / 25);
      tronco(b, x, y - 0.2, z, rt, rt * 0.6, h * 0.9, 0, 0, COL.tronco);
      const verm = rnd() < 0.25;
      copa(lf, x, y + ht + h * 0.05, z, h * sp.rx, h * sp.ry * 1.1, verm ? sp.copa[2] : sp.copa[0], rnd, 6);
      copa(lf, x, y + ht + h * 0.3, z, h * sp.rx * 0.72, h * sp.ry, sp.copa[1], rnd, 5);
      copa(lf, x, y + h * 0.9, z, h * sp.rx * 0.45, h * sp.ry, verm ? sp.copa[2] : sp.copa[0], rnd, 4);
      sombra.push({ x, y: y + ht + h * 0.12, z, rx: h * sp.rx * 0.92, ry: h * 0.16 });
      coll.cyl.push(x, y + 1.5, z, rt + 0.05, 1.5);
      break;
    }
    case 'moita': {
      copa(lf, x, y + h * 0.3, z, h * sp.rx, h * sp.ry, tinta, rnd, 6);
      break;
    }
    case 'palma':
    case 'leque': {
      const curva = sp === ESPECIES.coqueiro ? 0.12 * h : 0.02 * h;
      const lx = Math.cos(rot) * curva;
      const lz = Math.sin(rot) * curva;
      const rt = sp.raioTronco;
      const tcol = sp === ESPECIES.palmeira_imperial ? COL.troncoImperial : COL.troncoPalma;
      if (curva > 0.5) {
        tronco(b, x, y - 0.2, z, rt * 1.15, rt * 0.95, h * 0.55 + 0.2, lx * 0.3, lz * 0.3, tcol);
        tronco(b, x + lx * 0.3, y + h * 0.55, z + lz * 0.3, rt * 0.95, rt * 0.8, h * 0.45, lx * 0.7, lz * 0.7, tcol);
      } else tronco(b, x, y - 0.2, z, rt * 1.1, rt * 0.85, h + 0.2, lx, lz, tcol);
      const tx = x + lx;
      const ty = y + h;
      const tz = z + lz;
      const L = h * sp.rx + 1.2;
      const leque = sp.tipo === 'leque';
      const n = leque ? 7 : 6;
      for (let i = 0; i < n; i++) {
        const a = rot + (i / n) * Math.PI * 2 + rnd() * 0.3;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const px = -sa;
        const pz = ca;
        const rise = leque ? 0.35 : 0.25;
        const droop = leque ? 0.15 : 0.55;
        const m: V3 = [tx + ca * L * 0.5, ty + L * rise, tz + sa * L * 0.5];
        const e: V3 = [tx + ca * L, ty - L * droop * (0.7 + rnd() * 0.5), tz + sa * L];
        const W = (leque ? 0.9 : 0.55) * 1.55;
        const cc = tinta.clone().multiplyScalar(1.75);
        const cen: V3 = [tx, ty - L * 0.9, tz];
        lf.card([[tx - px * W, ty, tz - pz * W], [tx + px * W, ty, tz + pz * W], [m[0] + px * W, m[1], m[2] + pz * W], [m[0] - px * W, m[1], m[2] - pz * W]], PALMA_1, cen, cc, [0.75, 0.75, 1, 1]);
        lf.card([[m[0] - px * W, m[1], m[2] - pz * W], [m[0] + px * W, m[1], m[2] + pz * W], [e[0] + px * W, e[1], e[2] + pz * W], [e[0] - px * W, e[1], e[2] - pz * W]], PALMA_2, cen, cc, [1, 1, 0.9, 0.9]);
      }
      sombra.push({ x: tx, y: ty, z: tz, rx: L * 0.62, ry: 0.35 });
      coll.cyl.push(x, y + 1.5, z, rt + 0.05, 1.5);
      break;
    }
    case 'bananeira': {
      const ht = h * sp.tronco;
      tronco(b, x, y - 0.1, z, sp.raioTronco, sp.raioTronco * 0.8, ht + 0.1, 0, 0, sp.copa[1]);
      const cen: V3 = [x, y, z];
      const cc = tinta.clone().multiplyScalar(1.6);
      for (let i = 0; i < 6; i++) {
        const a = rot + (i / 6) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const L = h * 0.55;
        const px = -sa * 0.28;
        const pz = ca * 0.28;
        const m: V3 = [x + ca * L * 0.45, y + ht + L * 0.55, z + sa * L * 0.45];
        const e: V3 = [x + ca * L, y + ht + L * 0.45, z + sa * L];
        lf.card([[x - px, y + ht, z - pz], [x + px, y + ht, z + pz], [m[0] + px, m[1], m[2] + pz], [m[0] - px, m[1], m[2] - pz]], FOLHA_1, cen, cc, [0.8, 0.8, 1, 1]);
        lf.card([[m[0] - px, m[1], m[2] - pz], [m[0] + px, m[1], m[2] + pz], [e[0] + px * 0.6, e[1], e[2] + pz * 0.6], [e[0] - px * 0.6, e[1], e[2] - pz * 0.6]], FOLHA_2, cen, cc, [1, 1, 0.9, 0.9]);
      }
      sombra.push({ x, y: y + ht + h * 0.2, z, rx: h * 0.4, ry: h * 0.12 });
      coll.cyl.push(x, y + 1, z, 0.18, 1);
      break;
    }
  }
}
