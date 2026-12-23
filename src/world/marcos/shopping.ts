import type { Lampada } from '../city/luz';
import { COL, cor, rng, type HeightFn } from '../city/malha';
import { poePlaca } from '../city/placas';
import { SAI_DA_ENTRADA, SHOPPING } from './dados';
import { Obra, type Onde, type U3 } from './pecas';

/**
 * O Shopping Bairro Real, "em breve": a entrada de vidro com a cobertura em arco e a ala do sul
 * prontas; a ala do norte ainda no concreto, com andaime, tijolo e a grua que se vê da cidade toda.
 * Na frente, o estacionamento já pintado, atrás de um pedaço de tapume.
 */

const CREME = cor('#efe6d2');
const TERRACOTA = cor('#c4603a');
const VINHO = cor('#8f2f2a');
const BRANCO = cor('#f4f4f0');
const ACO = cor('#c9ced2');
const ASFALTO = cor('#56585c');
const GRUA = cor('#e9b417');
const TELA = cor('#4f9a63');
const MADEIRITE = cor('#d2574a');
const TIJOLO = cor('#fff6ee');
const VERDE = cor('#4c8a3b');

const FUNDO = -SHOPPING.d / 2;
export const FRENTE = SHOPPING.d / 2;
const MEIA = SHOPPING.w / 2;
/** O estacionamento vai da calçada da rua (u de fora) até a calçada do prédio. */
export const PATIO = { u0: FRENTE + 5.5, u1: FRENTE + 28.4, v: MEIA - 0.5 };
/** Onde a ala pronta, a entrada e a obra começam (v). */
const ENTRADA = 12;

/** Onde a grua fica, a altura dela e para onde aponta (Longe.ts desenha a silhueta dela quando a cidade está longe). */
export const GRUA_EM = { u: -6, v: MEIA - 9, alto: 34, giro: -2.2 };

/** Postes altos do estacionamento. */
const POSTES: [number, number][] = [[FRENTE + 16, -24], [FRENTE + 16, 0], [FRENTE + 16, 24]];

export function luzesDoShopping(y: number): Lampada[] {
  const [c, s] = [Math.cos(SHOPPING.ang), Math.sin(SHOPPING.ang)];
  const em = (u: number, v: number) => ({ x: SHOPPING.x + c * u - s * v, z: SHOPPING.z + s * u + c * v });
  return [...POSTES.map(([u, v]) => ({ ...em(u, v), y: y + 5, r: 24, k: 1.3 })), ...[-7, 0, 7].map((v) => ({ ...em(FRENTE + 4, v), y: y + 4.5, r: 10, k: 0.9 }))];
}

export function shopping(o: Onde, chao: HeightFn, Y: number): void {
  const m = new Obra(o, SHOPPING.x, SHOPPING.z, SHOPPING.ang);
  alaPronta(m, Y);
  entrada(m, Y, chao);
  alaEmObra(m, Y, chao);
  grua(m.em(GRUA_EM.u, GRUA_EM.v), Y);
  patio(m, Y, chao);
}

const altura = (m: Obra, chao: HeightFn, u: number, v: number) => {
  const p = m.P([u, v, 0]);
  return chao(p[0], p[2]);
};

/** A ala do sul, pronta: painéis lisos com as molduras dos cartazes, a faixa vinho e o telhado. */
function alaPronta(m: Obra, Y: number): void {
  const { b, d } = m.o;
  const [v0, v1] = [-MEIA, -ENTRADA];
  const alto = 11;
  const pe = Y - 1.2;
  b.wall = [Y, Y + alto];
  m.caixa(b, 'reboco', FUNDO, FRENTE, v0, v1, pe, Y + alto, CREME, { topo: ['laje', COL.concreto], solida: true });
  b.wall = null;
  // faixas e platibanda nos lados que se veem
  const lados: [(t: number, e: number) => [number, number], U3, number, number][] = [
    [(t, e) => [FRENTE + e, t], [1, 0, 0], v0, v1],
    [(t, e) => [t, v0 - e], [0, -1, 0], FUNDO, FRENTE],
    [(t, e) => [FUNDO - e, t], [-1, 0, 0], v0, MEIA - 25],
  ];
  for (const [G, n, a, e] of lados) {
    const faixa = (ya: number, yb: number, c: typeof CREME, sai: number) => {
      const [p, q] = [G(a, sai), G(e, sai)];
      m.placa(b, 'liso', [[p[0], p[1], ya], [q[0], q[1], ya], [q[0], q[1], yb], [p[0], p[1], yb]], n, c);
      if (sai > 0.1) {
        const [r, s] = [G(e, 0), G(a, 0)];
        for (const [y, k] of [[ya, -1], [yb, 1]]) m.placa(b, 'liso', [[p[0], p[1], y], [q[0], q[1], y], [r[0], r[1], y], [s[0], s[1], y]], [0, 0, k], c);
      }
    };
    faixa(Y - 0.6, Y + 1.1, TERRACOTA, 0.04);
    faixa(Y + 5.2, Y + 5.9, VINHO, 0.2);
    faixa(Y + alto - 0.7, Y + alto + 0.25, VINHO, 0.24);
    // painéis: um degrau de sombra a cada 6 m
    const N = Math.max(1, Math.round(Math.abs(e - a) / 6.2));
    for (let i = 1; i < N; i++) {
      const t = a + ((e - a) * i) / N;
      const [p, q] = [G(t - 0.22, 0.06), G(t + 0.22, 0.06)];
      m.placa(d, 'reboco', [[p[0], p[1], Y + 1.1], [q[0], q[1], Y + 1.1], [q[0], q[1], Y + alto - 0.7], [p[0], p[1], Y + alto - 0.7]], n, TERRACOTA);
    }
  }
  // em cima: domos de luz e as máquinas de ar
  for (let i = 0; i < 3; i++) m.caixa(b, 'liso', -14 + i * 11, -8 + i * 11, v0 + 8, v0 + 13, Y + alto, Y + alto + 0.9, cor('#9fc4d2'), { topo: ['vitrine', BRANCO] });
  for (let i = 0; i < 4; i++) m.caixa(b, 'liso', -17 + i * 8, -14 + i * 8, v0 + 18, v0 + 20.6, Y + alto, Y + alto + 1.7, ACO);
  // vitrines ainda cobertas de papel, com a marquise corrida
  for (let i = 0; i < 3; i++) {
    const v = v0 + 4.4 + i * 7.9;
    m.placa(d, 'vitrine', [[FRENTE + 0.07, v - 2.9, Y + 0.25], [FRENTE + 0.07, v + 2.9, Y + 0.25], [FRENTE + 0.07, v + 2.9, Y + 3.3], [FRENTE + 0.07, v - 2.9, Y + 3.3]], [1, 0, 0], BRANCO);
    m.placa(d, 'liso', [[FRENTE + 0.09, v - 2.7, Y + 0.4], [FRENTE + 0.09, v + 0.6 + i * 0.7, Y + 0.4], [FRENTE + 0.09, v + 0.6 + i * 0.7, Y + 2.9], [FRENTE + 0.09, v - 2.7, Y + 2.9]], [1, 0, 0], cor('#c8b48c'));
  }
  m.caixa(b, 'liso', FRENTE, FRENTE + 2.4, v0 + 0.6, v1 - 0.2, Y + 3.6, Y + 3.95, TERRACOTA, { baixo: true });
}

/** O corpo da entrada: vidro de cima a baixo, colunas brancas e a cobertura em arco de aço. */
function entrada(m: Obra, Y: number, chao: HeightFn): void {
  const { b, d, lt } = m.o;
  const f = FRENTE + SAI_DA_ENTRADA;
  const alto = 13;
  const E = ENTRADA;
  m.caixa(b, 'reboco', FUNDO, f - 0.3, -E, E, Y - 1.2, Y + alto, CREME, { topo: ['laje', COL.concreto], solida: true });
  // pele de vidro em três andares de placas, com a grade branca por cima
  const G = f - 0.24;
  const N = 6;
  const L = (E - 2) * 2;
  for (let i = 0; i < N; i++) {
    const [va, vb] = [-L / 2 + (i * L) / N, -L / 2 + ((i + 1) * L) / N];
    for (const [ya, yb, g] of [[Y + 0.1, Y + 3.9, 2], [Y + 4.2, Y + 8, 2], [Y + 8.3, Y + 12.1, 0]] as const) m.placa(b, 'vitrine', [[G, va, ya], [G, vb, ya], [G, vb, yb], [G, va, yb]], [1, 0, 0], cor('#b9dbe6'), g);
  }
  for (let i = 0; i <= N; i++) {
    const v = -L / 2 + (i * L) / N;
    m.caixa(b, 'liso', G, G + 0.18, v - 0.07, v + 0.07, Y, Y + 12.2, BRANCO);
  }
  for (const y of [3.9, 8]) m.caixa(b, 'liso', G, G + 0.22, -L / 2, L / 2, Y + y, Y + y + 0.3, BRANCO, { baixo: true });
  // pilares gordos dos dois lados e o arco de aço por cima
  for (const s of [-1, 1]) {
    m.caixa(b, 'reboco', f - 0.4, f + 0.9, s > 0 ? E - 2 : -E, s > 0 ? E : 2 - E, Y - 1, Y + alto + 0.6, TERRACOTA, { solida: true });
    m.caixa(b, 'liso', f - 0.5, f + 1.0, s > 0 ? E - 2.1 : -E - 0.1, s > 0 ? E + 0.1 : 2.1 - E, Y + alto + 0.6, Y + alto + 1, VINHO, { baixo: true });
  }
  const A = 14;
  const arco = (i: number, r: number): [number, number] => {
    const t = (i / A) * Math.PI;
    return [Math.cos(t) * (E - 0.4) * r, Y + alto + 0.9 + Math.sin(t) * 4.4 * r];
  };
  for (let i = 0; i < A; i++) {
    const [p, q] = [arco(i, 1), arco(i + 1, 1)];
    const [p2, q2] = [arco(i, 0.93), arco(i + 1, 0.93)];
    const n: U3 = [0, (p[0] + q[0]) / 24, ((p[1] + q[1]) / 2 - Y - alto) / 4.4];
    m.placa(b, 'fibro', [[f + 2.6, p[0], p[1]], [f + 2.6, q[0], q[1]], [FUNDO + 20, q[0], q[1]], [FUNDO + 20, p[0], p[1]]], n, ACO);
    m.placa(b, 'liso', [[f + 2.6, p2[0], p2[1]], [f + 2.6, q2[0], q2[1]], [f - 0.5, q2[0], q2[1]], [f - 0.5, p2[0], p2[1]]], [0, -n[1], -n[2]], BRANCO, 0, 0.85);
    m.placa(b, 'liso', [[f + 2.62, p[0], p[1]], [f + 2.62, q[0], q[1]], [f + 2.62, q2[0], q2[1]], [f + 2.62, p2[0], p2[1]]], [1, 0, 0], VINHO);
    // o fundo do arco: vidro azulado, atrás do letreiro
    m.tri(b, 'liso', [f - 0.2, 0, Y + alto + 0.7], [f - 0.2, p2[0], p2[1]], [f - 0.2, q2[0], q2[1]], [1, 0, 0], cor('#7fb0c4'), 0, 0.9);
    m.tri(b, 'liso', [FUNDO + 20, 0, Y + alto + 0.7], [FUNDO + 20, p[0], p[1]], [FUNDO + 20, q[0], q[1]], [-1, 0, 0], ACO);
  }
  for (let i = 1; i < 6; i++) {
    const t = (i / 6) * Math.PI;
    m.cano(b, [f - 0.1, 0, Y + alto + 0.9], [f - 0.1, Math.cos(t) * (E - 1.2), Y + alto + 0.9 + Math.sin(t) * 4], 0.07, BRANCO, 4);
  }
  poePlaca(lt, m.f, f + 0.5, -8.6, 8.6, Y + alto - 0.6, Y + alto + 2.6, 2, { solta: true });
  for (const v of [-6, 6]) for (const y of [Y + alto, Y + alto + 1.8]) m.cano(d, [f - 0.3, v, y], [f + 0.4, v, y], 0.05, COL.ferro, 4);
  // porta fechada com o cadeado: as quatro folhas e o papel "em breve" (a placa vem de Uso.ts)
  for (let i = -2; i < 2; i++) m.caixa(d, 'liso', G + 0.1, G + 0.2, i * 1.3 + 0.03, i * 1.3 + 1.27, Y + 0.05, Y + 0.18, ACO);
  for (let i = -2; i <= 2; i++) m.cano(d, [G + 0.24, i * 1.3 + (i < 0 ? 0.12 : -0.12), Y + 0.8], [G + 0.24, i * 1.3 + (i < 0 ? 0.12 : -0.12), Y + 1.5], 0.025, ACO, 4);
  // a calçada do prédio, com dois degraus largos e as jardineiras
  const g = altura(m, chao, f + 3, 0);
  m.caixa(b, 'concreto', f - 0.4, f + 2.4, -E, E, g - 0.6, Y + 0.02, COL.concreto, { topo: ['laje', cor('#d8c2a4')], solida: true, sombra: false });
  if (Y - g > 0.2) m.caixa(b, 'concreto', f + 2.4, f + 2.9, -E, E, g - 0.6, g + (Y - g) / 2, COL.concreto, { solida: true, sombra: false });
  for (const s of [-1, 1]) {
    m.caixa(b, 'reboco', f + 0.9, f + 2.2, s > 0 ? 6.4 : -10.6, s > 0 ? 10.6 : -6.4, Y, Y + 0.55, BRANCO, { topo: ['liso', cor('#5b4630')], solida: true, sombra: false });
    for (let i = 0; i < 4; i++) m.torno(d, f + 1.5, s * (7.1 + i * 0.95), Y + 0.5, [[0.2, 0], [0.42, 0.14], [0.4, 0.34], [0.16, 0.56], [0, 0.6]], VERDE, 7);
  }
}

/** A ala do norte: pilares, lajes, parte do tijolo, o andaime e a tela verde. */
function alaEmObra(m: Obra, Y: number, chao: HeightFn): void {
  const { b, d } = m.o;
  const [v0, v1] = [ENTRADA, MEIA];
  const andar = 5;
  const r = rng(77);
  const conc = COL.concreto;
  const NU = 5;
  const NV = 4;
  const U = (i: number) => FUNDO + 1 + (i * (FRENTE - FUNDO - 2)) / NU;
  const V = (j: number) => v0 + 1 + (j * (v1 - v0 - 2)) / NV;
  m.caixa(b, 'concreto', FUNDO, FRENTE, v0, v1, Y - 1.2, Y, conc, { topo: ['laje', COL.concretoEscuro], solida: true, sombra: false });
  for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) {
    const alto = 2 * andar + (i > 1 ? 1.1 : -0.4);
    const [u, v] = [U(i), V(j)];
    m.caixa(b, 'concreto', u - 0.28, u + 0.28, v - 0.28, v + 0.28, Y, Y + alto, conc, { solida: i === 0 || i === NU || j === 0 || j === NV, sombra: false });
    // os ferros de espera, saindo do alto do pilar
    for (const [a, e] of [[-0.18, -0.18], [0.18, 0.18], [-0.18, 0.18], [0.18, -0.18]]) m.cano(d, [u + a, v + e, Y + alto], [u + a * 1.5 + (r() - 0.5) * 0.2, v + e * 1.5, Y + alto + 0.9 + r() * 0.4], 0.018, cor('#7a4a30'), 3);
  }
  // as duas lajes (a de cima só até a metade)
  m.caixa(b, 'concreto', FUNDO + 0.4, FRENTE - 0.2, v0 + 0.2, v1 - 0.4, Y + andar - 0.4, Y + andar, conc, { baixo: true, solida: true });
  m.caixa(b, 'concreto', U(2) - 0.5, FRENTE - 0.2, v0 + 0.2, v1 - 0.4, Y + 2 * andar - 0.4, Y + 2 * andar, conc, { baixo: true, solida: true });
  // escoras de madeira embaixo da laje nova
  for (let i = 0; i < 10; i++) m.cano(d, [U(2) + 1.5 + (i % 5) * 4.6, V(i < 5 ? 1 : 2) + 2, Y + andar], [U(2) + 1.5 + (i % 5) * 4.6, V(i < 5 ? 1 : 2) + 2, Y + 2 * andar - 0.4], 0.07, cor('#a87f4e'), 4);
  // paredes de tijolo já levantadas, cada vão numa altura
  const parede = (ua: number, ub: number, va: number, vb: number, y: number, h: number) => {
    if (h < 0.4) return;
    m.caixa(b, 'tijolo', ua, ub, va, vb, y, y + h, TIJOLO, { solida: true, sombra: false });
  };
  for (let j = 0; j < NV; j++) {
    parede(FRENTE - 1.1, FRENTE - 0.9, V(j) + 0.28, V(j + 1) - 0.28, Y, [4.6, 4.6, 2.7, 0.9][j]);
    parede(FRENTE - 1.1, FRENTE - 0.9, V(j) + 0.28, V(j + 1) - 0.28, Y + andar, [4.6, 1.8, 1.1, 0][j]);
    parede(FUNDO + 0.9, FUNDO + 1.1, V(j) + 0.28, V(j + 1) - 0.28, Y, 4.6);
  }
  for (let i = 0; i < NU; i++) {
    parede(U(i) + 0.28, U(i + 1) - 0.28, v1 - 1.1, v1 - 0.9, Y, [4.6, 4.6, 4.6, 3.1, 1.4][i]);
    if (i > 1) parede(U(i) + 0.28, U(i + 1) - 0.28, v1 - 1.1, v1 - 0.9, Y + andar, [0, 0, 2.2, 1.2, 0.6][i]);
  }
  // andaime de cano na frente, com as tábuas e a tela verde num pedaço
  const [ua, ub] = [FRENTE + 0.5, FRENTE + 1.7];
  const [a0, a1] = [v0 + 1.4, v1 - 5];
  const A = 6;
  for (let i = 0; i <= A; i++) {
    const v = a0 + ((a1 - a0) * i) / A;
    const g = altura(m, chao, ub, v);
    for (const u of [ua, ub]) m.cano(d, [u, v, g], [u, v, Y + 10.6], 0.035, GRUA, 4);
    if (i === A) break;
    const w = a0 + ((a1 - a0) * (i + 1)) / A;
    for (const y of [2, 4, 6, 8, 10]) {
      m.cano(d, [ub, v, Y + y], [ub, w, Y + y], 0.025, ACO, 3);
      if (y % 4 === 0 || y === 6) m.caixa(d, 'tabua', ua, ub, v, w, Y + y - 0.06, Y + y, cor('#b08a5a'), { baixo: true });
    }
    m.cano(d, [ub, v, Y + (i % 2 ? 0 : 5)], [ub, w, Y + (i % 2 ? 5 : 10)], 0.022, ACO, 3);
    if (i > 2) for (const s of [1, -1]) m.placa(b, 'liso', [[ub + 0.05, v, Y + 2], [ub + 0.05, w, Y + 2], [ub + 0.05, w, Y + 10.4], [ub + 0.05, v, Y + 10.4]], [s, 0, 0], TELA, 0, (s > 0 ? 1 : 0.7) * (i % 2 ? 1 : 0.92));
  }
  m.solido(ua - 0.1, ub + 0.1, a0, a1, Y - 1, Y + 3);
  // material empilhado: tijolo, areia, brita, cimento, vergalhão e a betoneira
  const Mu = FRENTE + 3.4;
  for (let i = 0; i < 3; i++) {
    const v = v0 + 4 + i * 1.7;
    const g = altura(m, chao, Mu, v);
    m.caixa(b, 'tijolo', Mu - 0.6, Mu + 0.6, v - 0.7, v + 0.7, g, g + [1.3, 1.3, 0.8][i], TIJOLO, { solida: true, sombra: false });
  }
  for (const [v, c, h] of [[v0 + 11, '#dcc391', 1.2], [v0 + 14.8, '#9a9a98', 1]] as [number, string, number][]) {
    const g = altura(m, chao, Mu, v);
    m.torno(b, Mu, v, g - 0.1, [[1.9, 0], [1.2, h * 0.55], [0.4, h * 0.95], [0, h]], cor(c), 9, 'concreto');
    m.solido(Mu - 1, Mu + 1, v - 1, v + 1, g, g + h * 0.6);
  }
  const g = altura(m, chao, Mu, v0 + 18.4);
  const bt = m.em(Mu, v0 + 18.4, 0.5);
  bt.torno(d, 0, 0, g + 0.6, [[0.12, 0], [0.42, 0.2], [0.46, 0.6], [0.26, 1.0], [0.2, 1.0]], GRUA, 9);
  for (const s of [-1, 1]) bt.cano(d, [s * 0.5, -0.4, g], [s * 0.36, 0, g + 1.1], 0.04, COL.ferro, 4), bt.cano(d, [s * 0.5, 0.4, g], [s * 0.36, 0, g + 1.1], 0.04, COL.ferro, 4);
  bt.solido(-0.5, 0.5, -0.5, 0.5, g, g + 1.5);
  for (let i = 0; i < 7; i++) m.cano(d, [Mu + 0.9 + (i % 4) * 0.07, v0 + 3, g + 0.06 + (i >> 2) * 0.06], [Mu + 0.9 + (i % 4) * 0.07, v0 + 10, g + 0.06 + (i >> 2) * 0.06], 0.03, cor('#7a4a30'), 3);
}

/** A grua: torre treliçada, lança, contrapeso, cabine e o gancho. */
function grua(m: Obra, Y: number): void {
  const { b } = m.o;
  const H = GRUA_EM.alto;
  const q = 0.75;
  const passo = 2;
  m.caixa(b, 'concreto', -2, 2, -2, 2, Y - 0.2, Y + 0.7, COL.concreto, { solida: true, sombra: false });
  for (const su of [-1, 1]) for (const sv of [-1, 1]) m.cano(b, [su * q, sv * q, Y + 0.6], [su * q, sv * q, Y + H], 0.075, GRUA, 4);
  for (let y = 0.6, i = 0; y < H - 0.5; y += passo, i++) {
    const s = i % 2 ? 1 : -1;
    const [a, e] = [Y + y, Y + Math.min(H, y + passo)];
    m.cano(b, [q, -q * s, a], [q, q * s, e], 0.04, GRUA, 3);
    m.cano(b, [-q, q * s, a], [-q, -q * s, e], 0.04, GRUA, 3);
    m.cano(b, [-q * s, q, a], [q * s, q, e], 0.04, GRUA, 3);
    m.cano(b, [q * s, -q, a], [-q * s, -q, e], 0.04, GRUA, 3);
  }
  m.solido(-q, q, -q, q, Y, Y + H);
  // a parte que gira, apontada para o meio da obra
  const g = m.em(0, 0, GRUA_EM.giro);
  const y = Y + H;
  g.torno(b, 0, 0, y, [[1.0, 0], [1.0, 0.5]], COL.ferro, 8);
  g.caixa(b, 'liso', 0.7, 2.1, 0.75, 2.0, y - 1.3, y + 0.8, BRANCO, { baixo: true });
  g.caixa(b, 'liso', 2.05, 2.14, 0.85, 1.9, y - 0.5, y + 0.6, COL.vidro);
  const topo: U3 = [0, 0, y + 5.4];
  for (const [u, v] of [[0.6, 0.6], [0.6, -0.6], [-0.6, 0.6], [-0.6, -0.6]]) g.cano(b, [u, v, y + 0.5], topo, 0.07, GRUA, 4);
  const L = 33;
  const h = 1.25;
  for (const v of [-0.55, 0.55]) g.cano(b, [0, v, y + 0.6], [L, v, y + 0.6], 0.06, GRUA, 4);
  g.cano(b, [0, 0, y + 0.6 + h], [L - 1, 0, y + 0.6 + h], 0.07, GRUA, 4);
  for (let u = 0; u < L - 1.5; u += 1.65) {
    for (const v of [-0.55, 0.55]) {
      g.cano(b, [u, v, y + 0.6], [u + 0.82, 0, y + 0.6 + h], 0.032, GRUA, 3);
      g.cano(b, [u + 0.82, 0, y + 0.6 + h], [u + 1.65, v, y + 0.6], 0.032, GRUA, 3);
    }
  }
  for (const v of [-0.5, 0.5]) g.cano(b, [0, v, y + 0.6], [-10.5, v, y + 0.6], 0.09, GRUA, 4);
  g.caixa(b, 'concreto', -10.8, -8.4, -0.8, 0.8, y - 0.9, y + 0.9, COL.concretoEscuro, { baixo: true });
  g.cano(b, topo, [L * 0.68, 0, y + 0.6 + h], 0.035, COL.ferro, 3);
  g.cano(b, topo, [-9.6, 0, y + 0.7], 0.035, COL.ferro, 3);
  // carrinho, cabo e o balde de concreto pendurado
  g.caixa(b, 'liso', 17.4, 18.8, -0.6, 0.6, y + 0.3, y + 0.55, COL.ferro, { baixo: true });
  g.cano(b, [18.1, 0, y + 0.3], [18.1, 0, y - 14], 0.035, COL.ferro, 3);
  g.torno(b, 18.1, 0, y - 16, [[0.3, 0], [0.75, 0.7], [0.75, 1.6], [0.1, 2.0]], cor('#c7452f'), 8);
  g.torno(b, 0, 0, y + 5.35, [[0.14, 0], [0.14, 0.28], [0, 0.34]], cor('#ff2a1a'), 6, 'liso', 3);
  g.torno(b, L, 0, y + 0.7, [[0.14, 0], [0.14, 0.28], [0, 0.34]], cor('#ff2a1a'), 6, 'liso', 3);
}

/** O estacionamento: asfalto, vagas pintadas, canteiros com postes altos, guarita, totem e o tapume. */
function patio(m: Obra, Y: number, chao: HeightFn): void {
  const { b, d } = m.o;
  const { u0, u1, v: W } = PATIO;
  const G = (u: number, v: number, e = 0): U3 => [u, v, altura(m, chao, u, v) + e];
  // o asfalto acompanha o chão, em pedaços
  b.soPerto(() => {
    const [NU, NV] = [4, 12];
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
      const [ua, ub] = [u0 + ((u1 - u0) * i) / NU, u0 + ((u1 - u0) * (i + 1)) / NU];
      const [va, vb] = [-W + (2 * W * j) / NV, -W + (2 * W * (j + 1)) / NV];
      m.placa(b, 'concreto', [G(ua, va, 0.05), G(ua, vb, 0.05), G(ub, vb, 0.05), G(ub, va, 0.05)], [0, 0, 1], ASFALTO, 0, 0.96 + ((i * 7 + j * 3) % 5) * 0.02);
    }
  });
  // vagas de 2,6 m: uma fila junto do prédio, outra junto da rua (a obra come o canto de lá)
  const risca = (ua: number, ub: number, va: number, vb: number) => m.placa(d, 'liso', [G(ua, va, 0.075), G(ua, vb, 0.075), G(ub, vb, 0.075), G(ub, va, 0.075)], [0, 0, 1], BRANCO, 0, 0.9);
  for (let v = -W + 1.5; v < 13; v += 2.6) risca(u0 + 0.6, u0 + 5.4, v - 0.06, v + 0.06);
  for (let v = -W + 1.5; v < W - 1; v += 2.6) if (Math.abs(v - 22) > 4.5) risca(u1 - 5.4, u1 - 0.6, v - 0.06, v + 0.06);
  // setas de sentido no corredor
  for (const v of [-20, 4, 26]) {
    risca((u0 + u1) / 2 - 0.09, (u0 + u1) / 2 + 0.09, v - 1.4, v + 0.4);
    const u = (u0 + u1) / 2;
    m.tri(d, 'liso', G(u - 0.4, v + 0.4, 0.075), G(u + 0.4, v + 0.4, 0.075), G(u, v + 1.4, 0.075), [0, 0, 1], BRANCO, 0, 0.9);
  }
  for (const [u, v] of POSTES) {
    const g = altura(m, chao, u, v);
    m.caixa(b, 'concreto', u - 0.7, u + 0.7, v - 2.6, v + 2.6, g - 0.2, g + 0.2, BRANCO, { topo: ['liso', cor('#7a8f45')], solida: true, sombra: false });
    m.cano(b, [u, v, g], [u, v, g + 8.4], 0.1, ACO, 6, 'liso', 0.07);
    for (const s of [-1, 1]) {
      m.cano(b, [u, v, g + 8.3], [u, v + s * 1.3, g + 8.6], 0.045, ACO, 4);
      m.caixa(b, 'liso', u - 0.16, u + 0.16, v + s * 1.5 - 0.35, v + s * 1.5 + 0.35, g + 8.48, g + 8.64, COL.lampada, { baixo: true, glow: 1 });
    }
    for (const s of [-1, 1]) m.torno(d, u, v + s * 1.6, g + 0.15, [[0.22, 0], [0.46, 0.16], [0.42, 0.4], [0.16, 0.62], [0, 0.66]], VERDE, 7);
    const p = m.P([u, v, 0]);
    m.o.coll.cyl.push(p[0], g + 3, p[2], 0.14, 3);
  }
  // meio-fio pintado de amarelo e preto na divisa com a rua, menos na entrada dos carros (v = 22)
  for (let v = -W; v < W; v += 3) {
    if (v + 3 > 17.5 && v < 26.5) continue;
    const g = altura(m, chao, u1 + 0.2, v + 1.5);
    m.caixa(b, 'concreto', u1, u1 + 0.35, v, v + 3, g - 0.2, g + 0.24, Math.round((v + W) / 3) % 2 ? GRUA : cor('#2a2a2c'), { solida: true, sombra: false });
  }
  // a guarita e a cancela levantada
  const gu = altura(m, chao, u1 - 1, 15.6);
  m.caixa(b, 'reboco', u1 - 2.1, u1 - 0.1, 14.7, 16.7, gu - 0.2, gu + 1.1, CREME, { solida: true });
  m.caixa(b, 'vitrine', u1 - 2.05, u1 - 0.15, 14.75, 16.65, gu + 1.1, gu + 2.2, BRANCO);
  m.caixa(b, 'liso', u1 - 2.4, u1 + 0.2, 14.4, 17, gu + 2.2, gu + 2.42, VINHO, { baixo: true });
  m.caixa(d, 'liso', u1 - 0.9, u1 - 0.6, 17.5, 17.8, gu, gu + 1.1, GRUA, { solida: true, sombra: false });
  for (let i = 0; i < 6; i++) m.cano(d, [u1 - 0.75, 17.65 + i * 0.12, gu + 1.05 + i * 0.75], [u1 - 0.75, 17.65 + (i + 1) * 0.12, gu + 1.05 + (i + 1) * 0.75], 0.05, i % 2 ? BRANCO : cor('#d0281c'), 4);
  // o tapume em volta da obra, de madeirite, com o portão dos caminhões encostado
  const T = 2.3;
  const tapume = (a: [number, number], e: [number, number], c: typeof MADEIRITE) => {
    const l = Math.hypot(e[0] - a[0], e[1] - a[1]);
    const n = Math.max(1, Math.round(l / 2.4));
    const nn: U3 = [-(e[1] - a[1]) / l, (e[0] - a[0]) / l, 0];
    for (let i = 0; i < n; i++) {
      const [p, q] = [[a[0] + ((e[0] - a[0]) * i) / n, a[1] + ((e[1] - a[1]) * i) / n], [a[0] + ((e[0] - a[0]) * (i + 1)) / n, a[1] + ((e[1] - a[1]) * (i + 1)) / n]];
      const [gp, gq] = [altura(m, chao, p[0], p[1]), altura(m, chao, q[0], q[1])];
      for (const s of [1, -1]) {
        m.placa(b, 'liso', [[p[0], p[1], gp], [q[0], q[1], gq], [q[0], q[1], gq + T], [p[0], p[1], gp + T]], [nn[0] * s, nn[1] * s, 0], s > 0 ? c : cor('#a8835a'), 0, i % 2 ? 1 : 0.95);
        m.placa(d, 'liso', [[p[0] + nn[0] * 0.03 * s, p[1] + nn[1] * 0.03 * s, gp], [q[0] + nn[0] * 0.03 * s, q[1] + nn[1] * 0.03 * s, gq], [q[0] + nn[0] * 0.03 * s, q[1] + nn[1] * 0.03 * s, gq + 0.3], [p[0] + nn[0] * 0.03 * s, p[1] + nn[1] * 0.03 * s, gp + 0.3]], [nn[0] * s, nn[1] * s, 0], BRANCO, 0, 0.9);
      }
      m.cano(d, [p[0], p[1], gp], [p[0], p[1], gp + T + 0.08], 0.05, cor('#7a5a38'), 4);
    }
    const g = altura(m, chao, (a[0] + e[0]) / 2, (a[1] + e[1]) / 2);
    const t = m.em((a[0] + e[0]) / 2, (a[1] + e[1]) / 2, Math.atan2(nn[1], nn[0]));
    t.solido(-0.06, 0.06, -l / 2, l / 2, g - 0.3, g + T);
    t.escurece(-0.04, 0.04, -l / 2, l / 2, g, g + T);
  };
  const ut = FRENTE + 5.2;
  tapume([ut, W + 1], [ut, ENTRADA + 1.2], MADEIRITE);
  tapume([ut, ENTRADA + 1.2], [FRENTE + 1, ENTRADA + 1.2], MADEIRITE);
  void Y;
}
