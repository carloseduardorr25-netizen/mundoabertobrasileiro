import * as THREE from 'three';
import { COL, LF, PB, cor, type PropColliders, type V3 } from './malha';

/** Árvores da cidade: tronco na malha das casas e copa de folhas recortadas. */

/** Copa de cada espécie: cores e forma. */
export interface Especie {
  copa: THREE.Color[];
  tipo: 'redonda' | 'camadas' | 'larga' | 'palma' | 'leque' | 'bananeira' | 'moita' | 'mata';
  /** Altura do tronco (fração da altura) e raios da copa (frações). */
  tronco: number;
  rx: number;
  ry: number;
  raioTronco: number;
}
export const ESPECIES: Record<string, Especie> = {
  oiti: { copa: [cor('#38592b'), cor('#436632')], tipo: 'redonda', tronco: 0.35, rx: 0.4, ry: 0.3, raioTronco: 0.2 },
  nim: { copa: [cor('#556f35'), cor('#617c3c')], tipo: 'redonda', tronco: 0.42, rx: 0.33, ry: 0.28, raioTronco: 0.17 },
  castanhola: { copa: [cor('#526f30'), cor('#617c36'), cor('#8a4a2a')], tipo: 'camadas', tronco: 0.45, rx: 0.46, ry: 0.11, raioTronco: 0.22 },
  cajueiro: { copa: [cor('#5a7034'), cor('#667c3a')], tipo: 'larga', tronco: 0.25, rx: 0.55, ry: 0.3, raioTronco: 0.2 },
  mangueira: { copa: [cor('#2c4a28'), cor('#36552d')], tipo: 'redonda', tronco: 0.3, rx: 0.46, ry: 0.38, raioTronco: 0.3 },
  ficus: { copa: [cor('#33532b'), cor('#3c5d31')], tipo: 'redonda', tronco: 0.32, rx: 0.36, ry: 0.38, raioTronco: 0.2 },
  ipe_amarelo: { copa: [cor('#e3bd22'), cor('#d4a91a')], tipo: 'redonda', tronco: 0.42, rx: 0.36, ry: 0.27, raioTronco: 0.17 },
  ipe_rosa: { copa: [cor('#d57ab0'), cor('#c76aa2')], tipo: 'redonda', tronco: 0.42, rx: 0.36, ry: 0.27, raioTronco: 0.17 },
  coqueiro: { copa: [cor('#577336'), cor('#657f3c')], tipo: 'palma', tronco: 1, rx: 0.3, ry: 0, raioTronco: 0.17 },
  palmeira: { copa: [cor('#56743a'), cor('#617f42')], tipo: 'palma', tronco: 1, rx: 0.32, ry: 0, raioTronco: 0.19 },
  palmeira_imperial: { copa: [cor('#4a6a34'), cor('#54743b')], tipo: 'palma', tronco: 1, rx: 0.22, ry: 0, raioTronco: 0.22 },
  carnauba: { copa: [cor('#71856a'), cor('#7c9072')], tipo: 'leque', tronco: 1, rx: 0.25, ry: 0, raioTronco: 0.16 },
  bananeira: { copa: [cor('#7f9c4a'), cor('#748f43')], tipo: 'bananeira', tronco: 0.4, rx: 0.4, ry: 0, raioTronco: 0.13 },
  mato: { copa: [cor('#6c7c3e'), cor('#788645')], tipo: 'moita', tronco: 0, rx: 0.6, ry: 0.4, raioTronco: 0 },
  // da mata (postas em volta da cidade por natureza/mata.ts)
  mata_alta: { copa: [cor('#2f4c26'), cor('#3a5a2c'), cor('#446330'), cor('#28432a')], tipo: 'mata', tronco: 0.5, rx: 0.32, ry: 0.27, raioTronco: 0.21 },
  mata_media: { copa: [cor('#4d6a30'), cor('#3f5f2d'), cor('#5c7434'), cor('#6b7c3a')], tipo: 'mata', tronco: 0.38, rx: 0.42, ry: 0.32, raioTronco: 0.15 },
  mata_rala: { copa: [cor('#76823f'), cor('#83884a'), cor('#6a7a42')], tipo: 'mata', tronco: 0.4, rx: 0.42, ry: 0.27, raioTronco: 0.11 },
  arbusto: { copa: [cor('#506b30'), cor('#637837'), cor('#44602c')], tipo: 'mata', tronco: 0, rx: 0.62, ry: 0.46, raioTronco: 0 },
};

/** Tronco de `n` lados, afinando de r0 a r1 e inclinado (lx, lz). */
function tronco(b: PB, x: number, y: number, z: number, r0: number, r1: number, h: number, lx: number, lz: number, col: THREE.Color, n = 5): void {
  b.eixo = [[x, y, z], [x + lx, y + h, z + lz]];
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
  b.eixo = null;
}

/** O tronco sólido, na grossura e no lugar em que se vê: tronco torto (`tx`, `tz`: metros por metro) fica no meio dele entre a cintura e o peito. */
function tora(coll: PropColliders, x: number, y: number, z: number, r: number, meia = 1.5, tx = 0, tz = 0): void {
  coll.cyl.push(x + tx * 1.4, y + meia, z + tz * 1.4, r, meia);
}

/** Pedaço da textura do galho (metade de cima, à esquerda), direto e espelhado. */
const GALHO = [0.005, 0.503, 0.495, 0.503, 0.495, 0.998, 0.005, 0.998];
const GALHO_ESPELHO = [0.495, 0.503, 0.005, 0.503, 0.005, 0.998, 0.495, 0.998];
/** A palma de coqueiro em três pedaços, da base à ponta. */
const PALMA = [0, 1, 2].map((i) => {
  const [a, b] = [0.502 + i * 0.1653, 0.502 + (i + 1) * 0.1653];
  return [0.503, a, 0.747, a, 0.747, b, 0.503, b];
});
const LEQUE = [0.753, 0.752, 0.997, 0.752, 0.997, 0.998, 0.753, 0.998];
/** A folha de bananeira em dois pedaços. */
const BANANA = [
  [0.753, 0.503, 0.997, 0.503, 0.997, 0.63, 0.753, 0.63],
  [0.753, 0.63, 0.997, 0.63, 0.997, 0.747, 0.753, 0.747],
];

/**
 * Folha comprida em arco: sai de `p` para o lado `a`, começa inclinada `e0` e termina em `e1`
 * (radianos acima da horizontal). `giro` deita a folha para um lado, para não sumir vista de perfil.
 */
function fronda(lf: LF, p: V3, a: number, comp: number, e0: number, e1: number, W: number, giro: number, uvs: number[][], cen: V3, cc: THREE.Color): void {
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const n = uvs.length;
  let ant = p;
  let [antX, antY, antZ] = [0, 0, 0];
  for (let i = 0; i <= n; i++) {
    // lado da folha neste ponto: deitado, virado por `giro` em volta da nervura
    const e = e0 + ((e1 - e0) * i) / n;
    const lx = -sa * Math.cos(giro) - ca * Math.sin(e) * Math.sin(giro);
    const ly = Math.cos(e) * Math.sin(giro);
    const lz = ca * Math.cos(giro) - sa * Math.sin(e) * Math.sin(giro);
    if (i > 0) {
      const m = e0 + ((e1 - e0) * (i - 0.5)) / n;
      const d = comp / n;
      const q: V3 = [ant[0] + ca * Math.cos(m) * d, ant[1] + Math.sin(m) * d, ant[2] + sa * Math.cos(m) * d];
      const k0 = i === 1 ? 0.7 : 0.95;
      lf.card(
        [
          [ant[0] - antX * W, ant[1] - antY * W, ant[2] - antZ * W],
          [ant[0] + antX * W, ant[1] + antY * W, ant[2] + antZ * W],
          [q[0] + lx * W, q[1] + ly * W, q[2] + lz * W],
          [q[0] - lx * W, q[1] - ly * W, q[2] - lz * W],
        ],
        uvs[i - 1], cen, cc, [k0, k0, 1, 1],
      );
      ant = q;
    }
    [antX, antY, antZ] = [lx, ly, lz];
  }
}

/**
 * Copa: `n` galhos recortados em volta do centro, os de cima deitados e os de baixo caídos. Se tiver
 * `outra` cor, uma `parte` dos galhos sai com ela (folhas secas da castanhola).
 */
export function copa(lf: LF, cx: number, cy: number, cz: number, rx: number, ry: number, col: THREE.Color, rnd: () => number, n: number, outra?: THREE.Color, parte = 0): void {
  const cen: V3 = [cx, cy - ry * 0.4, cz];
  const verde = col.clone().multiplyScalar(1.9);
  const seca = outra ? outra.clone().multiplyScalar(1.9) : verde;
  for (let i = 0; i < n; i++) {
    const cc = parte && rnd() < parte ? seca : verde;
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
      tora(coll, x, y, z, rt * 0.95, Math.min(1.5, (ht + 0.2) / 2), lx / (ht + 0.4), lz / (ht + 0.4));
      break;
    }
    case 'camadas': {
      const ht = h * sp.tronco;
      const rt = sp.raioTronco * (0.7 + h / 25);
      tronco(b, x, y - 0.2, z, rt, rt * 0.6, h * 0.9, 0, 0, COL.tronco);
      // uma em cada três está trocando de folha: galhos vermelhos espalhados
      const seca = rnd() < 0.33 ? 0.3 : 0;
      copa(lf, x, y + ht + h * 0.05, z, h * sp.rx, h * sp.ry * 1.1, sp.copa[0], rnd, 6, sp.copa[2], seca);
      copa(lf, x, y + ht + h * 0.3, z, h * sp.rx * 0.72, h * sp.ry, sp.copa[1], rnd, 5, sp.copa[2], seca);
      copa(lf, x, y + h * 0.9, z, h * sp.rx * 0.45, h * sp.ry, sp.copa[0], rnd, 4, sp.copa[2], seca);
      sombra.push({ x, y: y + ht + h * 0.12, z, rx: h * sp.rx * 0.92, ry: h * 0.16 });
      tora(coll, x, y, z, rt * 0.95);
      break;
    }
    case 'mata': {
      // são muitas: poucos galhos, e de longe menos ainda
      const cy = y + h * (sp.tronco ? sp.tronco + sp.ry * 0.8 : 0.34);
      const lx = (rnd() - 0.5) * h * 0.07;
      const lz = (rnd() - 0.5) * h * 0.07;
      if (sp.tronco) {
        const rt = sp.raioTronco * (0.6 + h / 20);
        tronco(b, x, y - 0.4, z, rt * 1.15, rt * 0.6, h * (sp.tronco + sp.ry * 0.5) + 0.4, lx, lz, COL.tronco, 3);
        sombra.push({ x: x + lx, y: cy, z: z + lz, rx: h * sp.rx * 0.9, ry: h * sp.ry * 0.85 });
        {
          const alto = h * (sp.tronco + sp.ry * 0.5);
          tora(coll, x, y - 0.4, z, rt, 1.6, lx / alto, lz / alto);
        }
      }
      copa(lf, x + lx, cy, z + lz, h * sp.rx, h * sp.ry, tinta, rnd, sp.tronco ? 5 : 4);
      lf.soPerto(() => copa(lf, x + lx, cy + h * 0.03, z + lz, h * sp.rx * 0.95, h * sp.ry * 0.95, tinta, rnd, sp.tronco ? 5 : 2));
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
      const cc = tinta.clone().multiplyScalar(1.75);
      if (sp.tipo === 'leque') {
        // carnaúba: bola de leques duros na ponta dos talos
        const cen: V3 = [tx, ty - 0.6, tz];
        for (let i = 0; i < 17; i++) {
          const el = 1.35 - (i / 16) * 2.0;
          const az = rot + i * 2.4;
          const d: V3 = [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)];
          const giro = (rnd() - 0.5) * 1.6;
          // lado do leque: deitado e virado um pouco em volta do talo
          const lx = -Math.sin(az) * Math.cos(giro) - Math.cos(az) * Math.sin(el) * Math.sin(giro);
          const ly = Math.cos(el) * Math.sin(giro);
          const lz = Math.cos(az) * Math.cos(giro) - Math.sin(az) * Math.sin(el) * Math.sin(giro);
          const R = 1.75 + rnd() * 0.3;
          const W = R * 0.5;
          const q = (s: number, t: number): V3 => [tx + d[0] * t + lx * s, ty + d[1] * t + ly * s, tz + d[2] * t + lz * s];
          lf.card([q(-W, 0.05), q(W, 0.05), q(W, R), q(-W, R)], LEQUE, cen, cc, [0.72, 0.72, 1, 1]);
        }
        sombra.push({ x: tx, y: ty + 0.2, z: tz, rx: 1.5, ry: 1.3 });
        tora(coll, x, y, z, rt, 1.5, lx / h, lz / h);
        break;
      }
      if (sp === ESPECIES.palmeira_imperial) {
        // o palmito verde e liso entre o tronco e as folhas
        tronco(b, tx, ty - 0.1, tz, rt * 0.9, rt * 0.5, 1.5, 0, 0, tinta);
      }
      const topo: V3 = [tx, ty + (sp === ESPECIES.palmeira_imperial ? 1.3 : 0), tz];
      const cen: V3 = [tx, topo[1] - L * 0.9, tz];
      // três voltas de folhas: as novas em pé, as do meio abertas e as velhas caídas
      for (const [n, e0, e1, k] of [[3, 1.2, -0.15, 0.85], [4, 0.6, -0.8, 1], [3, 0, -1.25, 0.9]]) {
        const a0 = rot + k * 7;
        for (let i = 0; i < n; i++) {
          const e = (rnd() - 0.5) * 0.25;
          fronda(lf, topo, a0 + ((i + rnd() * 0.35) / n) * Math.PI * 2, L * k * (0.92 + rnd() * 0.16), e0 + e, e1 + e, 0.86, (rnd() - 0.5) * 1.1, PALMA, cen, cc);
        }
      }
      sombra.push({ x: tx, y: ty, z: tz, rx: L * 0.62, ry: 0.35 });
      tora(coll, x, y, z, rt, 1.5, lx / h, lz / h);
      break;
    }
    case 'bananeira': {
      const ht = h * sp.tronco;
      tronco(b, x, y - 0.1, z, sp.raioTronco, sp.raioTronco * 0.8, ht + 0.1, 0, 0, sp.copa[1]);
      const cen: V3 = [x, y, z];
      const cc = tinta.clone().multiplyScalar(1.6);
      for (let i = 0; i < 7; i++) {
        const e = 1.25 - (i % 3) * 0.35;
        fronda(lf, [x, y + ht, z], rot + i * 2.4, h * (0.5 + rnd() * 0.12), e, e - 1.35, 0.42, (rnd() - 0.5) * 0.9, BANANA, cen, cc);
      }
      sombra.push({ x, y: y + ht + h * 0.2, z, rx: h * 0.4, ry: h * 0.12 });
      coll.cyl.push(x, y + 1, z, 0.18, 1);
      break;
    }
  }
}
