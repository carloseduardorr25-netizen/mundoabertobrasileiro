import * as THREE from 'three';
import type { Physics } from '../../core/Physics';
import { Geo, Mason, type P3 } from './geo';
import { LAYER, type LayerName } from './layers';
import { STREET_MOUTHS } from '../Terrain';

/**
 * O chão do começo do jogo, com os mesmos pisos e o mesmo material do resto da cidade, numa malha
 * só: a Av. Sete de Setembro, a Rua do Calçamento, as calçadas (cada morador fez a sua) e a praça.
 * O terreno aqui é plano na altura 0.
 */

/** Meia pista e fim da calçada da avenida; até onde ela vai para cada lado. */
const PISTA = 6;
const CALCADA = 9;
const LADO = 110;
/** Rua do Calçamento: meia pista, fim da calçada e onde acaba. */
const RUA = 4;
const RUA_CALC = 6.5;
const RUA_FIM = 93;

/** Alturas: pista, pintura e calçadas (a do lado oeste da Rua do Calçamento é alta, com degraus). */
const Y_PISTA = 0.03;
const Y_TINTA = 0.045;
const H_CALCADA = 0.15;
export const H_ALTA = 0.45;

export const PRACA = { x0: 20, z0: 9, x1: 44, z1: 27 };
const FAIXA_X = -7.5;
export const LOMBADAS = [-30, 30];

const cor = (k: number, r = 1, b = 1) => new THREE.Color(k * r, k, k * b);
const LISO = cor(1);
const AMARELO = new THREE.Color('#e6c229');
const BRANCO = new THREE.Color('#ecebe4');
/** Meio-fio caiado de branco, já gasto. */
const CAIADO = new THREE.Color(1.22, 1.21, 1.16);

export function chaoDoTrecho(physics: Physics, portas: { z: number }[]): THREE.BufferGeometry {
  const g = new Geo();
  const ms = new Mason(g, null);
  let semente = 5;
  const rnd = () => (semente = (semente * 16807) % 2147483647) / 2147483647;

  // ---------- pistas ----------
  ms.piso(-LADO, -PISTA, LADO, PISTA, Y_PISTA, 'asfalto', LISO);
  ms.piso(-RUA, PISTA, RUA, RUA_FIM, Y_PISTA, 'paralelepipedo', LISO);
  for (const [a, b, lado, piso] of STREET_MOUTHS) ms.piso(a, lado < 0 ? -CALCADA : PISTA, b, lado < 0 ? -PISTA : CALCADA, Y_PISTA, piso === 'areia' ? 'areia' : 'paralelepipedo', LISO);

  // ---------- pintura da avenida ----------
  const L = LAYER.tinta;
  const tinta = (x0: number, z0: number, x1: number, z1: number, c: THREE.Color) => {
    const i = g.v(x0, Y_TINTA, z0, 0, 1, 0, c.r, c.g, c.b, x0, z0, L);
    g.v(x0, Y_TINTA, z1, 0, 1, 0, c.r, c.g, c.b, x0, z1, L);
    g.v(x1, Y_TINTA, z1, 0, 1, 0, c.r, c.g, c.b, x1, z1, L);
    g.v(x1, Y_TINTA, z0, 0, 1, 0, c.r, c.g, c.b, x1, z0, L);
    g.t(i, i + 1, i + 2);
    g.t(i, i + 2, i + 3);
  };
  const naFaixa = (a: number, b: number) => b > FAIXA_X - 2.6 && a < FAIXA_X + 2.6;
  for (const [a, b] of [
    [-LADO, FAIXA_X - 2.4],
    [FAIXA_X + 2.4, LADO],
  ]) {
    tinta(a, -0.18, b, -0.07, AMARELO);
    tinta(a, 0.07, b, 0.18, AMARELO);
  }
  for (let x = -LADO; x < LADO; x += 6) {
    if (naFaixa(x, x + 3)) continue;
    tinta(x, -3.06, x + 3, -2.94, BRANCO);
    tinta(x, 2.94, x + 3, 3.06, BRANCO);
  }
  // faixa de pedestre em frente à Rua do Calçamento e a linha de parada de cada lado
  for (let z = -5.6; z < 5.4; z += 1) tinta(FAIXA_X - 1.5, z, FAIXA_X + 1.5, z + 0.5, BRANCO);
  tinta(FAIXA_X - 2.4, 0.2, FAIXA_X - 2.1, 5.8, BRANCO);
  tinta(FAIXA_X + 2.1, -5.8, FAIXA_X + 2.4, -0.2, BRANCO);
  // lombadas: dorso baixo e arredondado, com listras amarelas
  for (const x of LOMBADAS) {
    const perfil: [number, number][] = [
      [-0.75, Y_PISTA],
      [-0.4, 0.09],
      [0, 0.12],
      [0.4, 0.09],
      [0.75, Y_PISTA],
    ];
    for (let k = 0; k < 4; k++) {
      for (let q = 0; q < 12; q++) {
        const [xa, ya] = perfil[k];
        const [xb, yb] = perfil[k + 1];
        const z = -PISTA + q;
        ms.up([x + xa, ya, z], [x + xb, yb, z], [x + xb, yb, z + 1], [x + xa, ya, z + 1], q % 2 ? 'tinta' : 'asfalto', q % 2 ? AMARELO : LISO, false);
      }
    }
    // (a caixa cabe dentro do dorso desenhado; os pneus seguem o desenho)
    physics.addStaticBox([0.6, 0.095, 2 * PISTA], [x, 0.0475, 0]);
  }

  // ---------- calçadas ----------
  /** Faixa de calçada: o topo em pedaços de cada morador, o meio-fio nos lados pedidos e a física. */
  const calcada = (x0: number, z0: number, x1: number, z1: number, h: number, lados: string, passo: number, mistura: number, topo: LayerName = 'calcada') => {
    const aoLongoX = x1 - x0 > z1 - z0;
    const ini = aoLongoX ? x0 : z0;
    const fim = aoLongoX ? x1 : z1;
    const n = Math.max(1, Math.round((fim - ini) / passo));
    for (let k = 0; k < n; k++) {
      const a = ini + ((fim - ini) * k) / n;
      const b = ini + ((fim - ini) * (k + 1)) / n;
      const q = rnd();
      const c = cor(0.9 + rnd() * 0.18, 1, 0.97 + rnd() * 0.05);
      const ln: LayerName = rnd() < mistura ? (q < 0.4 ? 'cimento' : q < 0.7 ? 'ladrilho' : 'bloquete') : topo;
      if (aoLongoX) ms.piso(a, z0, b, z1, h, ln, c);
      else ms.piso(x0, a, x1, b, h, ln, c);
    }
    const lado = (p: P3, q: P3, ox: number, oz: number, c: THREE.Color) => ms.face(p, q, [q[0], h, q[2]], [p[0], h, p[2]], ox, oz, 'meio_fio', c, false);
    const y = -0.1;
    if (lados.includes('n')) lado([x0, y, z0], [x1, y, z0], 0, -1, CAIADO);
    if (lados.includes('s')) lado([x0, y, z1], [x1, y, z1], 0, 1, CAIADO);
    if (lados.includes('o')) lado([x0, y, z0], [x0, y, z1], -1, 0, CAIADO);
    if (lados.includes('l')) lado([x1, y, z0], [x1, y, z1], 1, 0, CAIADO);
    physics.addStaticBox([x1 - x0, h, z1 - z0], [(x0 + x1) / 2, h / 2, (z0 + z1) / 2]);
  };
  /** Pedaços de calçada da avenida entre as bocas das ruas. */
  const trechos = (vaos: [number, number][]): [number, number][] => {
    const out: [number, number][] = [];
    let a = -LADO;
    for (const [v0, v1] of [...vaos].sort((p, q) => p[0] - q[0])) {
      out.push([a, v0]);
      a = v1;
    }
    out.push([a, LADO]);
    return out;
  };
  const bocas = (lado: number) => STREET_MOUTHS.filter((m) => m[2] === lado).map((m) => [m[0], m[1]] as [number, number]);
  for (const [a, b] of trechos(bocas(-1))) calcada(a, -CALCADA, b, -PISTA, H_CALCADA, 'sol', 7.5, 0.35);
  for (const [a, b] of trechos([...bocas(1), [-RUA, RUA]])) calcada(a, PISTA, b, CALCADA, H_CALCADA, 'nol', 7, 0.35);
  // Rua do Calçamento: lado oeste alto, lado leste baixo
  calcada(-RUA_CALC, CALCADA, -RUA, RUA_FIM, H_ALTA, 'nsl', 7.2, 0.5);
  calcada(RUA, CALCADA, RUA_CALC, RUA_FIM, H_CALCADA, 'so', 7, 0.5);
  // degraus da calçada alta até a rua, na frente de cada porta
  for (const p of portas) {
    for (const [w, h] of [
      [0.9, 0.15],
      [0.45, 0.3],
    ]) {
      ms.box(-RUA + w / 2, p.z, -0.1, h, 1, 0, w / 2, 0.7, 'cimento', cor(1.02));
      physics.addStaticBox([w, h, 1.4], [-RUA + w / 2, h / 2, p.z]);
    }
  }

  // ---------- praça ----------
  const { x0, z0, x1, z1 } = PRACA;
  // borda de concreto, miolo de ladrilho em duas cores e canteiros nas árvores
  physics.addStaticBox([x1 - x0, H_CALCADA, z1 - z0], [(x0 + x1) / 2, H_CALCADA / 2, (z0 + z1) / 2]);
  const B = 1.2;
  ms.piso(x0, z0, x1, z0 + B, H_CALCADA, 'cimento', cor(1.02));
  ms.piso(x0, z1 - B, x1, z1, H_CALCADA, 'cimento', cor(1.02));
  ms.piso(x0, z0 + B, x0 + B, z1 - B, H_CALCADA, 'cimento', cor(1.02));
  ms.piso(x1 - B, z0 + B, x1, z1 - B, H_CALCADA, 'cimento', cor(1.02));
  const nx = 6;
  const nz = 4;
  const lx = (x1 - x0 - 2 * B) / nx;
  const lz = (z1 - z0 - 2 * B) / nz;
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      const c = (i + j) % 2 ? new THREE.Color(1.08, 1.0, 0.86) : new THREE.Color(1.12, 0.8, 0.68);
      ms.piso(x0 + B + i * lx, z0 + B + j * lz, x0 + B + (i + 1) * lx, z0 + B + (j + 1) * lz, H_CALCADA, 'ladrilho', c);
    }
  }
  const borda = (a: P3, b: P3, ox: number, oz: number) => ms.face([a[0], -0.1, a[2]], [b[0], -0.1, b[2]], [b[0], H_CALCADA, b[2]], [a[0], H_CALCADA, a[2]], ox, oz, 'meio_fio', LISO, false);
  borda([x0, 0, z1], [x1, 0, z1], 0, 1);
  borda([x0, 0, z0], [x0, 0, z1], -1, 0);
  borda([x1, 0, z0], [x1, 0, z1], 1, 0);
  for (const [cx, cz, hx, hz] of CANTEIROS) {
    const h = H_CALCADA + 0.3;
    // mureta em volta e grama dentro
    for (const [ax, az, mx, mz] of [
      [cx, cz - hz, hx, 0.12],
      [cx, cz + hz, hx, 0.12],
      [cx - hx, cz, 0.12, hz],
      [cx + hx, cz, 0.12, hz],
    ])
      ms.box(ax, az, 0, h, 1, 0, mx + 0.12 * +(mz === 0.12), mz, 'meio_fio', LISO);
    ms.piso(cx - hx, cz - hz, cx + hx, cz + hz, h - 0.08, 'grama', LISO);
    physics.addStaticBox([hx * 2 + 0.24, h, hz * 2 + 0.24], [cx, h / 2, cz]);
  }
  return g.geometry()!;
}

/** Canteiros da praça: centro e meias medidas (as árvores saem do mapa, nucleo.py). */
export const CANTEIROS: [number, number, number, number][] = [
  [26, 13, 1.3, 1.3],
  [38, 22, 1.3, 1.3],
  [32, 18, 2.2, 1.6],
];
