import type { CityData } from '../city/CityData';
import type { Lampada } from '../city/luz';
import { COL, cor, rng, type HeightFn } from '../city/malha';
import { Obra, type Onde, type U3 } from '../marcos/pecas';
import { BOMBA, BOMBAS, ILHA, POSTOS, TETO, noPosto, type Posto } from './dados';

/**
 * O que não se mexe nos postos: piso, cobertura, ilhas com as bombas, lojinha, calibrador, totem. Vai
 * nas malhas do bloco, como as casas (nenhum desenho a mais). As mangueiras, as placas pintadas e o
 * frentista são do Postos.ts.
 */

const BRANCO = cor('#eceae2');
const PISO = cor('#a9a69d');
const PISO_CLARO = cor('#bdbab1');
const OLEO = cor('#6f6c66');
const AMARELO = cor('#e8b01c');
const ACO = cor('#a7adb0');
const PRETO = cor('#1e2022');
const CINZA = cor('#6c7175');
const VIDRO = cor('#31434e');
const LUZ_DO_TETO = cor('#fffbe8');
const VERMELHO = cor('#c8281e');
const AGUA = cor('#2f6db5');
const FORRO = cor('#dfe4ee');

/** Altura do chão embaixo do posto, nas medidas dele. */
type Chao = (u: number, v: number) => number;

export function postosDoBloco(data: CityData, key: string, onde: (x: number, z: number) => Onde): void {
  for (const p of POSTOS) {
    if (p.bloco !== key) continue;
    const m = new Obra(onde(p.x, p.z), p.x, p.z, p.ang);
    const alto: HeightFn = (x, z) => data.heightAt(x, z);
    const chao: Chao = (u, v) => alto(...noPosto(p, u, v));
    const cor1 = cor(p.cor);
    const cor2 = cor(p.faixa);
    piso(m, p, chao);
    cobertura(m, p, chao, cor1, cor2);
    for (const v of p.ilhas) ilha(m, p, v, chao, cor1, cor2);
    if (p.loja.grande) lojinha(m, p, chao, cor1, cor2);
    else escritorio(m, p, chao, cor1, cor2);
    calibrador(m, p, chao, cor1);
    totem(m, p, chao, cor1);
  }
}

/** Altura do piso de dentro da loja (ou do escritório). */
function pisoEm(p: Posto, chao: Chao): number {
  const { u, v, d, w } = p.loja;
  return Math.max(...[-0.5, 0, 0.5].map((k) => chao(u + d / 2, v + k * w))) + 0.07;
}
export const pisoDaLoja = (data: CityData, p: Posto): number => pisoEm(p, (u, v) => data.heightAt(...noPosto(p, u, v)));

/** Altura do lado de baixo da cobertura. */
export const baixoDoTeto = (data: CityData, p: Posto): number => data.heightAt(p.x, p.z) + TETO.alto;

export function luzesDosPostos(data: CityData): Lampada[] {
  return POSTOS.flatMap((p) => {
    const y = baixoDoTeto(data, p) - 0.1;
    const n = Math.max(1, Math.round(p.w / 8));
    const teto = Array.from({ length: n }, (_, i) => {
      const [x, z] = noPosto(p, 0, ((i + 0.5) / n - 0.5) * p.w);
      return { x, z, y, r: 11, k: 1.25, cor: [1, 0.97, 0.88] as [number, number, number] };
    });
    const [x, z] = noPosto(p, p.loja.u + p.loja.d / 2 + 0.6, p.loja.v);
    return [...teto, { x, z, y: data.heightAt(x, z) + 2.6, r: 6, k: 0.9 }];
  });
}

function piso(m: Obra, p: Posto, chao: Chao): void {
  const { b, d } = m.o;
  const [u0, u1, v0, v1] = p.piso;
  const [nu, nv] = [Math.ceil((u1 - u0) / 3), Math.ceil((v1 - v0) / 3)];
  const U = (i: number) => u0 + ((u1 - u0) * i) / nu;
  const V = (j: number) => v0 + ((v1 - v0) * j) / nv;
  const em = (u: number, v: number, sobe = 0.045): U3 => [u, v, chao(u, v) + sobe];
  const r = rng(p.id * 31);
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    // placas de concreto, cada uma de um tom
    m.placa(b, 'concreto', [em(U(i), V(j)), em(U(i), V(j + 1)), em(U(i + 1), V(j + 1)), em(U(i + 1), V(j))], [0, 0, 1], r() < 0.5 ? PISO : PISO_CLARO, 0, 0.94 + r() * 0.08);
  }
  // juntas entre as placas
  for (let i = 1; i < nu; i++) for (let j = 0; j < nv; j++) m.placa(d, 'liso', [em(U(i) - 0.02, V(j), 0.052), em(U(i) - 0.02, V(j + 1), 0.052), em(U(i) + 0.02, V(j + 1), 0.052), em(U(i) + 0.02, V(j), 0.052)], [0, 0, 1], OLEO);
  for (let j = 1; j < nv; j++) for (let i = 0; i < nu; i++) m.placa(d, 'liso', [em(U(i), V(j) - 0.02, 0.052), em(U(i), V(j) + 0.02, 0.052), em(U(i + 1), V(j) + 0.02, 0.052), em(U(i + 1), V(j) - 0.02, 0.052)], [0, 0, 1], OLEO);
  // manchas de óleo onde os carros param
  for (const v of p.ilhas) for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const [cu, cv, R] = [s * (1.7 + r() * 0.8), v + (r() - 0.5) * 3.4, 0.16 + r() * 0.26];
    const at = (i: number): U3 => em(cu + Math.cos((i / 7) * Math.PI * 2) * R * (0.8 + ((i * 7 + k) % 3) * 0.14), cv + Math.sin((i / 7) * Math.PI * 2) * R, 0.056);
    for (let i = 0; i < 7; i++) m.tri(d, 'liso', em(cu, cv, 0.056), at(i), at(i + 1), [0, 0, 1], OLEO, 0, 0.92);
  }
  // vaga de abastecer: uma faixa amarela de cada lado da ilha
  for (const v of p.ilhas) for (const s of [-1, 1]) {
    const [a, e] = [v - 2.5, v + 2.5];
    const u = s * 2.95;
    m.placa(d, 'liso', [em(u - 0.06, a, 0.055), em(u - 0.06, e, 0.055), em(u + 0.06, e, 0.055), em(u + 0.06, a, 0.055)], [0, 0, 1], AMARELO);
  }
  // bocas dos tanques enterrados, de ferro, com a borda pintada
  for (let i = 0; i < 3; i++) {
    const [cu, cv] = [p.d / 2 + 0.9, -1.6 + i * 1.6];
    for (const [R, c, h] of [[0.36, [AMARELO, VERMELHO, COL.poste_madeira][i], 0.055], [0.27, CINZA, 0.06]] as const) {
      const at = (k: number): U3 => em(cu + Math.cos((k / 10) * Math.PI * 2) * R, cv + Math.sin((k / 10) * Math.PI * 2) * R, h);
      for (let k = 0; k < 10; k++) m.tri(d, 'liso', em(cu, cv, h), at(k), at(k + 1), [0, 0, 1], c);
    }
  }
}

/** Onde ficam os pilares: nas ilhas do posto pequeno, nos cantos do grande. */
export function pilares(p: Posto): [number, number][] {
  if (p.ilhas.length < 2) return p.ilhas.flatMap((v) => [-1, 1].map((s): [number, number] => [0, v + s * (ILHA.v + 1.1)]));
  return [-1, 1].flatMap((s) => [-1, 1].map((q): [number, number] => [s * (p.d / 2 - 1), q * (p.w / 2 - 0.9)]));
}

function cobertura(m: Obra, p: Posto, chao: Chao, cor1: typeof BRANCO, cor2: typeof BRANCO): void {
  const { b, d } = m.o;
  const Y = chao(0, 0) + TETO.alto;
  const [hu, hv] = [p.d / 2, p.w / 2];
  for (const [u, v] of pilares(p)) {
    const g = chao(u, v);
    m.caixa(b, 'liso', u - 0.16, u + 0.16, v - 0.16, v + 0.16, g - 0.3, Y, BRANCO, { solida: true, sombra: false });
    m.caixa(b, 'liso', u - 0.2, u + 0.2, v - 0.2, v + 0.2, g - 0.3, g + 1.15, cor1);
    m.caixa(d, 'liso', u - 0.21, u + 0.21, v - 0.21, v + 0.21, g + 1.15, g + 1.24, cor2);
  }
  // testeira: a cor do posto, uma faixa e a pestana branca embaixo
  const T = TETO.testeira;
  m.caixa(b, 'liso', -hu, hu, -hv, hv, Y + 0.18, Y + T, cor1, { topo: ['laje', COL.concreto], sombra: true });
  m.caixa(b, 'liso', -hu - 0.03, hu + 0.03, -hv - 0.03, hv + 0.03, Y + 0.1, Y + 0.24, cor2, { glow: 3 });
  m.caixa(b, 'liso', -hu + 0.05, hu - 0.05, -hv + 0.05, hv - 0.05, Y, Y + 0.1, BRANCO);
  // (o forro só pega a luz que volta do chão: tinta mais clara)
  m.placa(b, 'liso', [[-hu + 0.05, -hv + 0.05, Y], [-hu + 0.05, hv - 0.05, Y], [hu - 0.05, hv - 0.05, Y], [hu - 0.05, -hv + 0.05, Y]], [0, 0, -1], FORRO, 0, 1.5);
  // forro: réguas e as luminárias embutidas
  const nv = Math.max(2, Math.round(p.w / 3.6));
  const nu = Math.max(2, Math.round(p.d / 3.6));
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const [u, v] = [((i + 0.5) / nu - 0.5) * p.d, ((j + 0.5) / nv - 0.5) * p.w];
    const q = (r: number, h: number): [U3, U3, U3, U3] => [[u - r, v - r, h], [u - r, v + r, h], [u + r, v + r, h], [u + r, v - r, h]];
    m.placa(d, 'liso', q(0.46, Y - 0.02), [0, 0, -1], ACO);
    m.placa(b, 'liso', q(0.38, Y - 0.05), [0, 0, -1], LUZ_DO_TETO, 1, 2.6);
  }
  for (let j = 1; j < p.w / 0.9; j++) {
    const v = -hv + j * 0.9;
    m.placa(d, 'liso', [[-hu + 0.08, v - 0.012, Y - 0.012], [-hu + 0.08, v + 0.012, Y - 0.012], [hu - 0.08, v + 0.012, Y - 0.012], [hu - 0.08, v - 0.012, Y - 0.012]], [0, 0, -1], ACO);
  }
}

function ilha(m: Obra, p: Posto, v0: number, chao: Chao, cor1: typeof BRANCO, cor2: typeof BRANCO): void {
  const { b, d } = m.o;
  const g = chao(0, v0);
  const Y = g + ILHA.alto;
  // meio-fio em volta, zebrado de amarelo e preto nas pontas
  m.caixa(b, 'concreto', -ILHA.u, ILHA.u, v0 - ILHA.v, v0 + ILHA.v, g - 0.3, Y, COL.concreto, { solida: true, sombra: false });
  for (const s of [-1, 1]) {
    for (let k = 0; k < 6; k++) {
      const [a, e] = [-ILHA.u + (k * ILHA.u) / 3, -ILHA.u + ((k + 1) * ILHA.u) / 3];
      const w = v0 + s * (ILHA.v + 0.004);
      m.placa(d, 'liso', [[a, w, g + 0.03], [e, w, g + 0.03], [e, w, Y], [a, w, Y]], [0, s, 0], k % 2 ? PRETO : AMARELO);
    }
    // batente de cano, para o carro não subir
    const w = v0 + s * (ILHA.v - 0.14);
    m.cano(d, [-0.32, w, Y], [-0.32, w, Y + 0.62], 0.04, AMARELO, 6);
    m.cano(d, [0.32, w, Y], [0.32, w, Y + 0.62], 0.04, AMARELO, 6);
    m.cano(d, [-0.32, w, Y + 0.62], [0.32, w, Y + 0.62], 0.04, AMARELO, 6);
  }
  for (const q of BOMBAS) bomba(m, v0 + q, Y, cor1, cor2);
  // entre as duas: óleo na prateleira, lixeira com papel e o extintor
  m.caixa(d, 'liso', -0.16, 0.16, v0 - 0.3, v0 + 0.3, Y, Y + 0.72, CINZA, { solida: true, sombra: false });
  const r = rng(p.id * 7 + Math.round(v0));
  for (const y of [0.2, 0.46]) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const [w, c] = [v0 - 0.23 + i * 0.15, [VERMELHO, AMARELO, cor('#2f5fa8'), cor('#2f8f3a')][Math.floor(r() * 4)]];
    m.caixa(d, 'liso', s * 0.2 - 0.035, s * 0.2 + 0.035, w - 0.045, w + 0.045, Y + y, Y + y + 0.17, c);
  }
  for (let i = 0; i < 4; i++) m.torno(d, -0.06 + (i % 2) * 0.12, v0 - 0.2 + i * 0.13, Y + 0.72, [[0.04, 0], [0.04, 0.14], [0.015, 0.18], [0, 0.18]], i % 2 ? AMARELO : PRETO, 6);
}

/** Uma bomba de dois lados: corpo de chapa, visor, coluna e a testeira acesa. */
function bomba(m: Obra, v: number, Y: number, cor1: typeof BRANCO, cor2: typeof BRANCO): void {
  const { b, d } = m.o;
  const { u: U, v: V, alto } = BOMBA;
  m.caixa(b, 'liso', -U, U, v - V, v + V, Y, Y + 0.95, BRANCO, { solida: true, sombra: true });
  m.solido(-U, U, v - V, v + V, Y + 0.9, Y + alto);
  m.caixa(d, 'liso', -U - 0.01, U + 0.01, v - V - 0.01, v + V + 0.01, Y, Y + 0.1, PRETO);
  m.caixa(d, 'liso', -U - 0.012, U + 0.012, v - V + 0.05, v + V - 0.05, Y + 0.16, Y + 0.6, cor1);
  m.caixa(d, 'liso', -U - 0.016, U + 0.016, v - V + 0.05, v + V - 0.05, Y + 0.6, Y + 0.66, cor2);
  m.caixa(b, 'liso', -U + 0.03, U - 0.03, v - V + 0.03, v + V - 0.03, Y + 0.95, Y + 1.46, CINZA);
  m.caixa(b, 'liso', -U - 0.03, U + 0.03, v - V - 0.03, v + V + 0.03, Y + 1.46, Y + alto, cor1, { glow: 3, baixo: true });
  m.caixa(d, 'liso', -U - 0.034, U + 0.034, v - V - 0.034, v + V + 0.034, Y + 1.46, Y + 1.5, cor2, { glow: 3 });
  for (const s of [-1, 1]) {
    // moldura do visor (os números são do Postos.ts), botão e a grade de baixo
    const F = (a: number, y: number, e = 0): U3 => [s * (U - 0.03 + e), v + a, Y + y];
    m.placa(d, 'liso', [F(-0.31, 1.0, 0.004), F(0.31, 1.0, 0.004), F(0.31, 1.42, 0.004), F(-0.31, 1.42, 0.004)], [s, 0, 0], PRETO);
    m.placa(d, 'liso', [F(-0.27, 1.05, 0.008), F(0.27, 1.05, 0.008), F(0.27, 1.39, 0.008), F(-0.27, 1.39, 0.008)], [s, 0, 0], cor('#c9d2b4'));
    for (const y of [1.16, 1.275]) m.placa(d, 'liso', [F(-0.27, y - 0.006, 0.011), F(0.27, y - 0.006, 0.011), F(0.27, y + 0.006, 0.011), F(-0.27, y + 0.006, 0.011)], [s, 0, 0], PRETO);
    for (let i = 0; i < 3; i++) m.placa(d, 'liso', [[s * (U + 0.014), v - 0.24, Y + 0.24 + i * 0.09], [s * (U + 0.014), v + 0.24, Y + 0.24 + i * 0.09], [s * (U + 0.014), v + 0.24, Y + 0.27 + i * 0.09], [s * (U + 0.014), v - 0.24, Y + 0.27 + i * 0.09]], [s, 0, 0], cor1, 0, 0.7);
  }
}

/** Paredes com um vão na frente (de `va` a `vb`, de `ya` a `yb`), sobre um piso baixo. */
function paredes(m: Obra, p: Posto, Y: number, alto: number, va: number, vb: number, ya: number, yb: number, c: typeof BRANCO, baixo: typeof BRANCO): void {
  const { b, d } = m.o;
  const { u, v, d: D, w } = p.loja;
  const [u0, u1, v0, v1] = [u - D / 2, u + D / 2, v - w / 2, v + w / 2];
  const e = 0.14;
  const bloco = (a0: number, a1: number, b0: number, b1: number, y0: number, y1: number) => {
    if (a1 - a0 < 0.01 || b1 - b0 < 0.01 || y1 - y0 < 0.01) return;
    m.caixa(b, 'reboco', a0, a1, b0, b1, y0, y1, c, { solida: true, sombra: false });
  };
  bloco(u0, u0 + e, v0, v1, Y - 0.4, Y + alto);
  bloco(u0 + e, u1, v0, v0 + e, Y - 0.4, Y + alto);
  bloco(u0 + e, u1, v1 - e, v1, Y - 0.4, Y + alto);
  bloco(u1 - e, u1, v0 + e, va, Y - 0.4, Y + alto);
  bloco(u1 - e, u1, vb, v1 - e, Y - 0.4, Y + alto);
  bloco(u1 - e, u1, va, vb, Y + yb, Y + alto);
  bloco(u1 - e, u1, va, vb, Y - 0.4, Y + ya);
  // piso e teto de dentro
  m.placa(b, 'liso', [[u0, v0, Y + 0.02], [u0, v1, Y + 0.02], [u1, v1, Y + 0.02], [u1, v0, Y + 0.02]], [0, 0, 1], cor('#cfc8b6'));
  m.placa(b, 'liso', [[u0, v0, Y + alto - 0.1], [u0, v1, Y + alto - 0.1], [u1, v1, Y + alto - 0.1], [u1, v0, Y + alto - 0.1]], [0, 0, -1], BRANCO, 1);
  // laje com beiral e a barra pintada
  m.caixa(b, 'liso', u0 - 0.15, u1 + 0.35, v0 - 0.15, v1 + 0.15, Y + alto, Y + alto + 0.32, cor(p.cor), { topo: ['laje', COL.concreto], baixo: true, solida: true, sombra: true });
  m.escurece(u0, u1, v0, v1, Y, Y + alto);
  const faixa = (a: U3, q: U3, n: U3) => m.placa(d, 'liso', [a, q, [q[0], q[1], Y + 0.9], [a[0], a[1], Y + 0.9]], n, baixo);
  faixa([u1 + 0.008, v0, Y], [u1 + 0.008, va, Y], [1, 0, 0]);
  faixa([u1 + 0.008, vb, Y], [u1 + 0.008, v1, Y], [1, 0, 0]);
  faixa([u0, v0 - 0.008, Y], [u1, v0 - 0.008, Y], [0, -1, 0]);
  faixa([u0, v1 + 0.008, Y], [u1, v1 + 0.008, Y], [0, 1, 0]);
}

/** Prateleira com mercadoria: caixinhas e garrafas de cores sorteadas, viradas para `s` (lado do u ou do v). */
function prateleira(m: Obra, u0: number, u1: number, v0: number, v1: number, Y: number, semente: number, andares = 4): void {
  const { d } = m.o;
  const r = rng(semente);
  const cores = ['#d9402a', '#f0c62a', '#2f6db5', '#2f8f3a', '#e8702a', '#7a3a8a', '#f1efe6', '#8a5426'].map(cor);
  const [du, dv] = [u1 - u0, v1 - v0];
  m.solido(u0, u1, v0, v1, Y, Y + 0.35 + andares * 0.4);
  for (let a = 0; a < andares; a++) {
    const y = Y + 0.12 + a * 0.4;
    m.caixa(d, 'liso', u0, u1, v0, v1, y - 0.03, y, ACO);
    const L = Math.max(du, dv);
    for (let t = 0.05; t < L - 0.12; ) {
      const w = 0.09 + r() * 0.12;
      const h = 0.12 + r() * 0.2;
      const c = cores[Math.floor(r() * cores.length)];
      const n = 1 + Math.floor(r() * 2);
      for (let i = 0; i < n && t < L - 0.12; i++, t += w + 0.015) {
        if (dv > du) m.caixa(d, 'liso', u0 + 0.05, u1 - 0.05, v0 + t, v0 + t + w, y, y + h, c, { glow: 3 });
        else m.caixa(d, 'liso', u0 + t, u0 + t + w, v0 + 0.05, v1 - 0.05, y, y + h, c, { glow: 3 });
      }
    }
  }
}

function lojinha(m: Obra, p: Posto, chao: Chao, cor1: typeof BRANCO, cor2: typeof BRANCO): void {
  const { b, d } = m.o;
  const { u, v, d: D, w } = p.loja;
  const [u0, u1, v0, v1] = [u - D / 2, u + D / 2, v - w / 2, v + w / 2];
  const Y = pisoEm(p, chao);
  const [va, vb] = [v - 1.9, v + 1.9];
  paredes(m, p, Y, 3.1, va, vb, 0, 2.5, BRANCO, cor1);
  // porta de enrolar recolhida e o degrau da entrada
  m.caixa(d, 'liso', u1 - 0.02, u1 + 0.16, va - 0.05, vb + 0.05, Y + 2.48, Y + 2.74, ACO, { baixo: true });
  m.caixa(b, 'concreto', u1, u1 + 1.1, v0, v1, Y - 0.4, Y, COL.concreto, { solida: true, sombra: false });
  // vitrines dos dois lados da entrada
  for (const s of [-1, 1]) {
    const [a, e] = s < 0 ? [v0 + 0.45, va - 0.35] : [vb + 0.35, v1 - 0.45];
    m.caixa(d, 'liso', u1, u1 + 0.05, a - 0.07, e + 0.07, Y + 0.93, Y + 2.47, cor2);
    m.placa(d, 'vitrine', [[u1 + 0.058, a, Y + 1], [u1 + 0.058, e, Y + 1], [u1 + 0.058, e, Y + 2.4], [u1 + 0.058, a, Y + 2.4]], [1, 0, 0], VIDRO, 1, 1.7);
  }
  // o balcão com a caixa registradora, à esquerda de quem entra
  const bv = v + w / 2 - 1.7;
  m.caixa(d, 'liso', u0 + 1.15, u1 - 1.15, bv - 0.28, bv + 0.28, Y, Y + 0.98, cor1, { topo: ['liso', cor('#d9d3c2')], solida: true, sombra: false });
  m.caixa(d, 'liso', u - 0.1, u + 0.32, bv - 0.18, bv + 0.2, Y + 0.98, Y + 1.12, PRETO);
  m.caixa(d, 'liso', u - 0.02, u + 0.24, bv + 0.02, bv + 0.16, Y + 1.12, Y + 1.36, CINZA);
  for (let i = 0; i < 4; i++) m.torno(d, u - 0.3 - i * 0.16, bv, Y + 0.98, [[0.06, 0], [0.07, 0.16], [0.05, 0.2], [0, 0.2]], [VERMELHO, AMARELO, cor('#2f8f3a'), AGUA][i], 7);
  prateleira(m, u0 + 0.9, u1 - 0.9, v1 - 0.5, v1 - 0.18, Y, 5, 5);
  // geladeiras no fundo: portas acesas com as bebidas dentro
  for (let i = 0; i < 3; i++) {
    const a = v - 2.3 + i * 0.95;
    m.caixa(d, 'liso', u0 + 0.16, u0 + 0.78, a, a + 0.9, Y, Y + 2.1, i === 1 ? VERMELHO : cor1, { solida: true, sombra: false });
    m.placa(d, 'liso', [[u0 + 0.785, a + 0.08, Y + 0.3], [u0 + 0.785, a + 0.82, Y + 0.3], [u0 + 0.785, a + 0.82, Y + 1.75], [u0 + 0.785, a + 0.08, Y + 1.75]], [1, 0, 0], cor('#dfeef2'), 3);
    const r = rng(i + 3);
    for (let y = 0; y < 5; y++) for (let k = 0; k < 6; k++) m.torno(d, u0 + 0.79, a + 0.14 + k * 0.124, Y + 0.33 + y * 0.28, [[0.042, 0], [0.042, 0.15], [0.016, 0.21], [0, 0.21]], [cor('#7a3a1c'), cor('#e8702a'), cor('#2f8f3a'), AGUA, VERMELHO][Math.floor(r() * 5)], 4, 'liso', 3);
  }
  // gôndola no meio e a outra parede
  prateleira(m, u - 0.55, u + 1.0, v - 0.85, v - 0.45, Y, 11, 3);
  prateleira(m, u0 + 1.0, u1 - 0.7, v0 + 0.18, v0 + 0.5, Y, 23, 5);
  prateleira(m, u - 0.55, u + 1.0, v - 3.0, v - 2.6, Y, 31, 3);
  // do lado de fora: gelo, botijão e o banco
  m.caixa(b, 'liso', u1 + 0.12, u1 + 0.82, v0 + 0.5, v0 + 1.8, Y, Y + 1.05, BRANCO, { topo: ['liso', AGUA], solida: true, sombra: true });
  m.placa(d, 'liso', [[u1 + 0.826, v0 + 0.62, Y + 0.3], [u1 + 0.826, v0 + 1.68, Y + 0.3], [u1 + 0.826, v0 + 1.68, Y + 0.8], [u1 + 0.826, v0 + 0.62, Y + 0.8]], [1, 0, 0], AGUA);
}

function escritorio(m: Obra, p: Posto, chao: Chao, cor1: typeof BRANCO, cor2: typeof BRANCO): void {
  const { b, d } = m.o;
  const { u, v, d: D, w } = p.loja;
  const [u0, u1, v0, v1] = [u - D / 2, u + D / 2, v - w / 2, v + w / 2];
  const Y = pisoEm(p, chao);
  // guichê com a prateleira de óleo e biscoito atrás
  const [va, vb] = [v0 + 0.4, v0 + 2.0];
  paredes(m, p, Y, 2.75, va, vb, 1.02, 2.15, BRANCO, cor1);
  m.caixa(d, 'liso', u1 - 0.2, u1 + 0.28, va - 0.06, vb + 0.06, Y + 0.98, Y + 1.03, cor2, { baixo: true });
  prateleira(m, u0 + 0.18, u0 + 0.48, v0 + 0.3, v1 - 0.3, Y, p.id, 5);
  // porta fechada, mural e o tambor de óleo
  m.placa(d, 'porta', [[u1 + 0.02, v1 - 1.2, Y], [u1 + 0.02, v1 - 0.35, Y], [u1 + 0.02, v1 - 0.35, Y + 2.1], [u1 + 0.02, v1 - 1.2, Y + 2.1]], [1, 0, 0], cor1);
  const g = chao(u1 + 0.4, v1 + 0.5);
  m.torno(b, u1 - 0.2, v1 + 0.5, g, [[0.29, 0], [0.29, 0.86], [0.27, 0.88], [0, 0.88]], cor('#2f5fa8'), 10);
  m.torno(d, u1 - 0.2, v1 + 0.5, g + 0.28, [[0.3, 0], [0.31, 0.03], [0.3, 0.06]], ACO, 10);
  const c = m.P([u1 - 0.2, v1 + 0.5, 0]);
  m.o.coll.cyl.push(c[0], g + 0.44, c[2], 0.3, 0.44);
}

/** Calibrador de pneu, torneira com o balde e o rodinho de lavar vidro. */
function calibrador(m: Obra, p: Posto, chao: Chao, cor1: typeof BRANCO): void {
  const { b, d } = m.o;
  const [u, v] = p.ar;
  const Y = chao(u, v);
  m.caixa(b, 'concreto', u - 0.4, u + 0.4, v - 0.9, v + 0.9, Y - 0.3, Y + 0.12, COL.concreto, { solida: true, sombra: false });
  m.caixa(b, 'liso', u - 0.12, u + 0.12, v - 0.62, v - 0.34, Y + 0.12, Y + 1.3, cor1, { solida: true, sombra: true });
  m.torno(b, u, v - 0.48, Y + 1.26, [[0.1, 0], [0.19, 0.08], [0.19, 0.26], [0.1, 0.34], [0, 0.34]], VERMELHO, 9);
  m.placa(d, 'liso', [[u + 0.125, v - 0.58, Y + 0.95], [u + 0.125, v - 0.38, Y + 0.95], [u + 0.125, v - 0.38, Y + 1.15], [u + 0.125, v - 0.58, Y + 1.15]], [1, 0, 0], BRANCO);
  // mangueira de ar enrolada no gancho
  const at = (i: number): U3 => [u + 0.16, v - 0.48 + Math.cos((i / 10) * Math.PI * 2) * 0.17, Y + 0.6 + Math.sin((i / 10) * Math.PI * 2) * 0.2];
  for (let i = 0; i < 10; i++) m.cano(d, at(i), at(i + 1), 0.018, PRETO, 4);
  // torneira
  m.cano(b, [u, v + 0.4, Y + 0.1], [u, v + 0.4, Y + 0.85], 0.03, ACO, 5);
  m.cano(d, [u, v + 0.4, Y + 0.83], [u + 0.16, v + 0.4, Y + 0.8], 0.02, AMARELO, 4);
  m.torno(b, u + 0.2, v + 0.42, Y + 0.12, [[0.12, 0], [0.16, 0.26], [0.17, 0.27], [0.13, 0.24], [0, 0.22]], AGUA, 9);
  m.cano(d, [u + 0.2, v + 0.42, Y + 0.3], [u - 0.02, v + 0.72, Y + 1.15], 0.014, cor('#a87f4e'), 4);
}

/** O poste com os preços, na beira da rua (a pintura é do Postos.ts). */
function totem(m: Obra, p: Posto, chao: Chao, cor1: typeof BRANCO): void {
  const { b } = m.o;
  const [u, v] = p.totem;
  const Y = chao(u, v);
  m.caixa(b, 'concreto', u - 0.45, u + 0.45, v - 1.05, v + 1.05, Y - 0.3, Y + 0.22, COL.concreto, { solida: true, sombra: false });
  for (const s of [-0.7, 0.7]) m.caixa(b, 'liso', u - 0.07, u + 0.07, v + s - 0.07, v + s + 0.07, Y + 0.2, Y + 2, ACO, { solida: true, sombra: false });
  m.caixa(b, 'liso', u - 0.13, u + 0.13, v - 0.98, v + 0.98, Y + 1.9, Y + TOTEM_ALTO, cor1, { baixo: true, solida: true, sombra: true });
}
export const TOTEM_ALTO = 6;
