import type { Lampada } from '../city/luz';
import { COL, cor, rng, type HeightFn, type PB } from '../city/malha';
import { FERRO_VELHO, MURO_DA_AVENIDA } from './dados';
import { Obra, type Onde, type U3 } from './pecas';

/**
 * O Ferro-Velho do Biu, na esquina do Distrito Industrial: o portão de chapa, o escritório com a
 * balança de caminhão na frente, carcaças empilhadas nos muros, os montes de sucata, o guindaste de
 * garra com um carro pendurado, os pneus e a carcaça de um ônibus. Tudo a olho: aqui `u` corre para
 * leste e `v` para o sul, a partir do meio do pátio.
 */

const FERRUGEM = ['#8a4a2a', '#7a3f26', '#9a5a34', '#6b3a28'].map(cor);
const LATARIA = ['#8fa3ab', '#b9a988', '#9c4136', '#56705a', '#c9c5b9', '#56616b', '#b58a3a', '#6f8fae', '#a8a49c', '#7b4a3a'].map(cor);
const ESCURO = cor('#1d1c1b');
const ACO = cor('#8d9296');
const AMARELO = cor('#dba21d');
const PNEU = cor('#26262a');
const CHAPA = cor('#6b5040');
const OLEO = cor('#6e5538');
const BRANCO = cor('#d9d8d0');
const PAREDE = cor('#c9b27c');

const C = FERRO_VELHO;
/** De coordenadas do jogo para as do pátio. */
const U = (x: number) => x - C.x;
const V = (z: number) => z - C.z;

const REFLETORES: [number, number][] = [[-13, -8.5], [20, 13]];
export const luzesDoFerroVelho = (y: number): Lampada[] => REFLETORES.map(([u, v]) => ({ x: C.x + u, z: C.z + v, y: y + 7.6, r: 18, k: 0.95 }));

/** Onde ficam a balança, o monte que se separa e o dono (usado pelo Uso.ts). */
export const PATIO = { balanca: [-21.5, -4] as [number, number], monte: [6.5, 9] as [number, number], dono: [-22.6, -8.6] as [number, number] };

type Tipo = 'baixo' | 'alto' | 'perua';

/** Carcaça de carro sem rodas, com o meio neste ponto e a frente para +u. */
function carcaca(m: Obra, pb: PB, y: number, tipo: Tipo, r: () => number): void {
  const c = LATARIA[Math.floor(r() * LATARIA.length)].clone().multiplyScalar(0.8 + r() * 0.3);
  const fer = FERRUGEM[Math.floor(r() * FERRUGEM.length)];
  const L = tipo === 'perua' ? 2.15 : 1.95;
  const w = 0.78;
  const amassa = r() * 0.22;
  const cinta = tipo === 'alto' ? 0.85 : 0.72;
  const teto = (tipo === 'alto' ? 1.5 : 1.27) - amassa;
  // janelas: de onde até onde vão embaixo e em cima
  const [a0, a1, b0, b1] = tipo === 'alto' ? [-1.75, 1.55, -1.7, 1.3] : tipo === 'perua' ? [-1.95, 0.75, -1.8, 0.2] : [-1.3, 0.8, -0.95, 0.25];
  const capo = r() > 0.4;
  for (const s of [-1, 1]) {
    const F = (u: number, h: number, e = 0): U3 => [u, s * (w + e - (h > cinta ? 0.14 * ((h - cinta) / 0.55) : 0)), y + h];
    const n: U3 = [0, s, 0.1];
    m.placa(pb, 'liso', [F(-L, 0.16), F(L, 0.16), F(L, cinta - 0.05), F(-L, cinta)], n, c);
    m.placa(pb, 'liso', [F(a0, cinta), F(a1, cinta), F(b1, teto), F(b0, teto)], n, c);
    // vidros que se foram
    const meio = (a0 + a1) / 2;
    m.placa(pb, 'liso', [F(a0 + 0.22, cinta + 0.05, 0.012), F(meio - 0.05, cinta + 0.05, 0.012), F(meio - 0.05, teto - 0.09, 0.012), F(b0 + 0.16, teto - 0.09, 0.012)], n, ESCURO);
    m.placa(pb, 'liso', [F(meio + 0.05, cinta + 0.05, 0.012), F(a1 - 0.24, cinta + 0.05, 0.012), F(b1 - 0.1, teto - 0.09, 0.012), F(meio + 0.05, teto - 0.09, 0.012)], n, ESCURO);
    // caixas de roda vazias
    for (const u of [-L + 0.72, L - 0.68]) {
      const at = (i: number): U3 => F(u + Math.cos((i / 4) * Math.PI) * 0.36, 0.16 + Math.sin((i / 4) * Math.PI) * 0.36, 0.012);
      for (let i = 0; i < 4; i++) m.tri(pb, 'liso', F(u, 0.16, 0.012), at(i), at(i + 1), n, ESCURO);
    }
    // a ferrugem come a porta
    const k = -0.9 + r() * 1.2;
    m.placa(pb, 'liso', [F(k - 0.35 - r() * 0.3, 0.17, 0.008), F(k + 0.4 + r() * 0.3, 0.17, 0.008), F(k + 0.3, 0.4 + r() * 0.2, 0.008), F(k - 0.2, 0.34 + r() * 0.2, 0.008)], n, fer);
  }
  const X = (u: number, h: number, l: number): U3 => [u, l * (w - (h > cinta ? 0.14 * ((h - cinta) / 0.55) : 0)), y + h];
  const faixa = (u0: number, h0: number, u1: number, h1: number, n: U3, q: typeof c, k = 1) => m.placa(pb, 'liso', [X(u0, h0, 1), X(u0, h0, -1), X(u1, h1, -1), X(u1, h1, 1)], n, q, 0, k);
  faixa(L, 0.16, L, cinta - 0.05, [1, 0, 0], c, 0.96);
  faixa(-L, 0.16, -L, cinta, [-1, 0, 0], c, 0.9);
  if (L - a1 > 0.5) faixa(L, cinta - 0.05, a1, cinta, [0, 0, 1], capo ? c : ESCURO);
  faixa(a1, cinta, b1, teto, [1, 0, 0.6], ESCURO);
  faixa(b1, teto, b0, teto, [0, 0, 1], r() < 0.45 ? fer : c, 1.05);
  faixa(b0, teto, a0, cinta, [-1, 0, 0.6], ESCURO);
  if (a0 + L > 0.3) faixa(a0, cinta, -L, cinta, [0, 0, 1], c);
  if (!capo && L - a1 > 0.5) m.caixa(pb, 'liso', a1 + 0.25, L - 0.2, -0.36, 0.36, y + cinta - 0.3, y + cinta + 0.06, FERRUGEM[2]);
}

const TIPOS: Tipo[] = ['baixo', 'baixo', 'perua', 'alto', 'baixo'];

function pilha(m: Obra, u: number, v: number, giro: number, n: number, y: number, r: () => number): void {
  let h = 0;
  for (let i = 0; i < n; i++) {
    const t = TIPOS[Math.floor(r() * TIPOS.length)];
    const q = m.em(u + (r() - 0.5) * 0.24, v + (r() - 0.5) * 0.24, giro + (r() - 0.5) * 0.14 + (r() < 0.5 ? Math.PI : 0));
    carcaca(q, m.o.b, y + h, t, r);
    h += t === 'alto' ? 1.22 : 1.02;
  }
  const g = m.em(u, v, giro);
  g.solido(-1.95, 1.95, -0.8, 0.8, y, y + h + 0.1);
  g.escurece(-1.8, 1.8, -0.74, 0.74, y, y + h);
}

/** Monte de ferro: um morrote irregular de chapas, com canos e tralha espetados. */
function monte(m: Obra, u: number, v: number, R: number, H: number, y: number, r: () => number, d: PB): void {
  const { b } = m.o;
  const N = 19;
  const K = 6;
  const p: U3[][] = [];
  for (let k = 0; k <= K; k++) {
    p.push(Array.from({ length: N }, (_, i) => {
      const t = (i / N) * Math.PI * 2;
      const q = k / K;
      const raio = R * (1 - q) ** 0.8 * (0.82 + r() * 0.36);
      return [u + Math.cos(t) * raio, v + Math.sin(t) * raio, k ? y + H * q * (0.8 + r() * 0.3) : y - 0.1] as U3;
    }));
  }
  const cores = [...FERRUGEM, ...FERRUGEM, ACO, cor('#5f6468'), LATARIA[2], LATARIA[5]];
  for (let k = 0; k < K; k++) for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    const t = ((i + 0.5) / N) * Math.PI * 2;
    const n: U3 = [Math.cos(t), Math.sin(t), 0.9];
    const c = () => cores[Math.floor(r() * cores.length)];
    m.tri(b, 'fibro', p[k][i], p[k][j], p[k + 1][i], n, c(), 0, 0.7 + r() * 0.45);
    m.tri(b, 'liso', p[k][j], p[k + 1][j], p[k + 1][i], n, c(), 0, 0.7 + r() * 0.45);
  }
  for (let i = 0; i < 44; i++) {
    const t = r() * Math.PI * 2;
    const q = r() * 0.85;
    const [eu, ev, ey] = [u + Math.cos(t) * R * (1 - q) * 0.9, v + Math.sin(t) * R * (1 - q) * 0.9, y + H * q * 0.85];
    const c = cores[Math.floor(r() * cores.length)];
    if (i % 3) m.cano(d, [eu, ev, ey - 0.3], [eu + (r() - 0.5) * 2, ev + (r() - 0.5) * 2, ey + 0.5 + r() * 0.9], 0.03 + r() * 0.05, c, 4);
    else m.em(eu, ev, r() * 3).caixa(d, 'liso', -0.5 - r() * 0.4, 0.4, -0.35, 0.35, ey, ey + 0.2 + r() * 0.5, c);
  }
  // a tralha miúda que escorreu para a beira
  for (let i = 0; i < 30; i++) {
    const t = r() * Math.PI * 2;
    const k = R * (0.86 + r() * 0.42);
    const l = 0.08 + r() * 0.2;
    m.em(u + Math.cos(t) * k, v + Math.sin(t) * k, r() * 3).caixa(d, 'liso', -l, l, -l * 0.6, l * 0.6, y, y + 0.05 + r() * 0.22, cores[Math.floor(r() * cores.length)]);
  }
  m.solido(u - R * 0.62, u + R * 0.62, v - R * 0.62, v + R * 0.62, y, y + H * 0.45);
  m.em(u, v, Math.PI / 4).solido(-R * 0.62, R * 0.62, -R * 0.62, R * 0.62, y, y + H * 0.45);
  m.solido(u - R * 0.3, u + R * 0.3, v - R * 0.3, v + R * 0.3, y, y + H * 0.85);
  m.escurece(u - R * 0.55, u + R * 0.55, v - R * 0.55, v + R * 0.55, y, y + H * 0.6);
}

function pneus(m: Obra, u: number, v: number, n: number, y: number, r: () => number): void {
  for (let i = 0; i < n; i++) m.torno(m.o.d, u + (r() - 0.5) * 0.12, v + (r() - 0.5) * 0.12, y + i * 0.2, [[0.31, 0], [0.33, 0.1], [0.31, 0.19], [0.17, 0.19], [0.16, 0.05]], PNEU, 8);
  const p = m.P([u, v, 0]);
  m.o.coll.cyl.push(p[0], y + n * 0.1, p[2], 0.34, n * 0.1);
}

/** Carcaça de ônibus velho, sem vidro e sem roda, do lado do muro. */
function onibus(m: Obra, y: number): void {
  const { b, d } = m.o;
  const [L, w, h] = [5.4, 1.24, 2.75];
  const c = cor('#c9b98e');
  m.caixa(b, 'liso', -L, L, -w, w, y + 0.35, y + 1.25, c, { sombra: false });
  m.caixa(b, 'liso', -L, L, -w, w, y + 2.15, y + h, c, { topo: ['liso', FERRUGEM[0]] });
  m.caixa(b, 'liso', -L + 0.05, L - 0.05, -w + 0.06, w - 0.06, y + 1.25, y + 2.15, ESCURO);
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 8; i++) m.caixa(d, 'liso', -L + (i * (2 * L - 0.1)) / 8, -L + (i * (2 * L - 0.1)) / 8 + 0.1, s > 0 ? w - 0.05 : -w, s > 0 ? w : 0.05 - w, y + 1.25, y + 2.15, c);
    m.placa(b, 'liso', [[-L, s * (w + 0.012), y + 0.85], [L, s * (w + 0.012), y + 0.85], [L, s * (w + 0.012), y + 1.1], [-L, s * (w + 0.012), y + 1.1]], [0, s, 0], LATARIA[2]);
    m.placa(b, 'liso', [[-1.6, s * (w + 0.02), y + 0.36], [0.9, s * (w + 0.02), y + 0.36], [0.4, s * (w + 0.02), y + 0.8], [-1.2, s * (w + 0.02), y + 0.7]], [0, s, 0], FERRUGEM[1]);
    for (const u of [-3.2, 3.1]) for (let i = 0; i < 5; i++) {
      const at = (j: number): U3 => [u + Math.cos((j / 5) * Math.PI) * 0.52, s * (w + 0.016), y + 0.36 + Math.sin((j / 5) * Math.PI) * 0.5];
      m.tri(b, 'liso', [u, s * (w + 0.016), y + 0.36], at(i), at(i + 1), [0, s, 0], ESCURO);
    }
  }
  for (const u of [-3.2, 3.1]) m.caixa(b, 'concreto', u - 0.4, u + 0.4, -1, 1, y - 0.1, y + 0.36, COL.concretoEscuro);
  m.solido(-L, L, -w, w, y, y + h);
  m.escurece(-L, L, -w, w, y + 0.35, y + h);
}

/** O guindaste de garra em cima de esteiras, segurando uma carcaça. */
function guindaste(m: Obra, y: number, r: () => number): void {
  const { b, d } = m.o;
  for (const s of [-1, 1]) {
    m.caixa(b, 'liso', -2.1, 2.1, s > 0 ? 0.95 : -1.55, s > 0 ? 1.55 : -0.95, y, y + 0.85, ESCURO, { solida: true, sombra: false });
    for (let i = 0; i < 5; i++) m.caixa(d, 'liso', -1.8 + i * 0.8, -1.4 + i * 0.8, s > 0 ? 1.55 : -1.6, s > 0 ? 1.6 : -1.55, y + 0.2, y + 0.65, ACO);
  }
  m.caixa(b, 'liso', -1.4, 1.4, -0.95, 0.95, y + 0.5, y + 1.05, ACO);
  const g = m.em(0, 0, 0.5);
  g.caixa(b, 'liso', -2.5, 1.5, -1.25, 1.25, y + 1.05, y + 2.35, AMARELO, { solida: true, baixo: true });
  g.caixa(b, 'liso', -2.75, -1.6, -1.2, 1.2, y + 1.15, y + 2.1, ESCURO);
  g.caixa(b, 'liso', 0.2, 1.75, -1.3, -0.1, y + 2.35, y + 3.8, AMARELO, { baixo: true });
  g.placa(b, 'liso', [[1.77, -1.22, y + 2.75], [1.77, -0.18, y + 2.75], [1.77, -0.18, y + 3.65], [1.77, -1.22, y + 3.65]], [1, 0, 0], COL.vidro);
  g.placa(b, 'liso', [[0.35, -1.32, y + 2.75], [1.6, -1.32, y + 2.75], [1.6, -1.32, y + 3.65], [0.35, -1.32, y + 3.65]], [0, -1, 0], COL.vidro);
  // a lança treliçada e a garra
  const pe: U3 = [1.2, 0.5, y + 2.3];
  const pt: U3 = [10.6, 0.5, y + 12.2];
  const N = 8;
  const no = (i: number, a: number, e: number): U3 => {
    const t = i / N;
    const k = 0.42 * (1 - t * 0.55);
    return [pe[0] + (pt[0] - pe[0]) * t + a * k * 0.7, pe[1] + e * k, pe[2] + (pt[2] - pe[2]) * t - a * k * 0.7];
  };
  for (const a of [-1, 1]) for (const e of [-1, 1]) g.cano(b, no(0, a, e), no(N, a, e), 0.055, AMARELO, 4);
  for (let i = 0; i < N; i++) for (const e of [-1, 1]) {
    const s = i % 2 ? 1 : -1;
    g.cano(b, no(i, s, e), no(i + 1, -s, e), 0.032, AMARELO, 3);
    g.cano(b, no(i, e, s), no(i + 1, e, -s), 0.032, AMARELO, 3);
  }
  g.cano(b, [-2.2, 0.5, y + 2.3], [-1.6, 0.5, y + 5], 0.07, AMARELO, 4);
  g.cano(b, [-1.6, 0.5, y + 5], pt, 0.03, ESCURO, 3);
  g.cano(b, pt, [pt[0], pt[1], y + 6.9], 0.03, ESCURO, 3);
  g.torno(b, pt[0], pt[1], y + 6.2, [[0.45, 0], [0.62, 0.15], [0.62, 0.45], [0.2, 0.75]], ESCURO, 8);
  for (let i = 0; i < 5; i++) {
    const t = (i / 5) * Math.PI * 2;
    const at = (k: number, h: number): U3 => [pt[0] + Math.cos(t) * k, pt[1] + Math.sin(t) * k, y + h];
    g.cano(b, at(0.55, 6.35), at(0.98, 5.9), 0.06, ACO, 4);
    g.cano(b, at(0.98, 5.9), at(0.72, 5.25), 0.05, ACO, 4, 'liso', 0.02);
  }
  carcaca(g.em(pt[0], pt[1], 0.9), b, y + 4.5, 'baixo', r);
}

/** O escritório: a casinha com janela de balcão, puxado de telha e a geladeira velha do lado. */
function escritorio(o: Onde, y: number, chao: number): void {
  const e = C.escritorio;
  const m = new Obra(o, e.x, e.z, e.ang);
  const { b, d } = o;
  const [hu, hv] = [e.d / 2, e.w / 2];
  b.wall = [y, y + 2.9];
  m.caixa(b, 'reboco_velho', -hu, hu, -hv, hv, chao - 0.4, y + 2.9, PAREDE, { solida: true });
  b.wall = null;
  m.placa(b, 'reboco', [[hu + 0.02, -hv, y], [hu + 0.02, hv, y], [hu + 0.02, hv, y + 0.9], [hu + 0.02, -hv, y + 0.9]], [1, 0, 0], cor('#2f5f92'));
  m.placa(b, 'fibro', [[hu + 2.2, hv + 0.3, y + 2.62], [hu + 2.2, -hv - 0.3, y + 2.62], [-hu - 0.4, -hv - 0.3, y + 3.5], [-hu - 0.4, hv + 0.3, y + 3.5]], [0.2, 0, 1], cor('#a8a49a'));
  m.placa(b, 'fibro', [[hu + 2.2, hv + 0.3, y + 2.58], [hu + 2.2, -hv - 0.3, y + 2.58], [-hu - 0.4, -hv - 0.3, y + 3.46], [-hu - 0.4, hv + 0.3, y + 3.46]], [-0.2, 0, -1], cor('#8a867c'), 0, 0.7);
  for (const s of [-1, 1]) {
    m.placa(b, 'reboco_velho', [[hu, s * hv, y + 2.9], [-hu, s * hv, y + 2.9], [-hu, s * hv, y + 3.36], [hu, s * hv, y + 2.92]], [0, s, 0], PAREDE);
    m.cano(b, [hu + 2, s * (hv - 0.2), chao], [hu + 2, s * (hv - 0.2), y + 2.6], 0.06, COL.poste_madeira, 5, 'tronco');
    const p = m.P([hu + 2, s * (hv - 0.2), 0]);
    o.coll.cyl.push(p[0], y + 1.3, p[2], 0.08, 1.3);
  }
  m.caixa(b, 'concreto', hu, hu + 2.3, -hv, hv, chao - 0.3, y, COL.concreto, { solida: true, sombra: false });
  // porta, janela de balcão com grade levantada e o banco de carro que virou sofá
  m.placa(d, 'porta', [[hu + 0.05, -2.9, y], [hu + 0.05, -2.0, y], [hu + 0.05, -2.0, y + 2.1], [hu + 0.05, -2.9, y + 2.1]], [1, 0, 0], cor('#4a6a7a'));
  m.placa(d, 'liso', [[hu + 0.05, -0.9, y + 1], [hu + 0.05, 1.3, y + 1], [hu + 0.05, 1.3, y + 2.1], [hu + 0.05, -0.9, y + 2.1]], [1, 0, 0], ESCURO, 2);
  m.caixa(d, 'tabua', hu, hu + 0.35, -1, 1.4, y + 0.95, y + 1.02, COL.madeira, { baixo: true });
  m.caixa(d, 'liso', hu + 0.3, hu + 0.95, 2.1, 3.6, y + 0.12, y + 0.42, cor('#7a2f2a'), { solida: true, sombra: false });
  m.caixa(d, 'liso', hu + 0.2, hu + 0.38, 2.1, 3.6, y + 0.36, y + 0.95, cor('#6a2824'));
  m.caixa(d, 'liso', -0.6, 0.1, hv + 0.15, hv + 0.8, chao, chao + 1.5, BRANCO, { solida: true, sombra: false });
}

export function ferroVelho(o: Onde, chao: HeightFn, piso: number): void {
  const m = new Obra(o, C.x, C.z, 0);
  const { b, d } = o;
  const y = chao(C.x, C.z);
  const r = rng(2004);
  escritorio(o, piso, chao(C.escritorio.x, C.escritorio.z));

  // o portão: dois pilares, a viga com o nome (a placa vem de Uso.ts) e as folhas de chapa abertas
  const u0 = U(C.x0);
  const [p0, p1] = [V(C.portao[0]), V(C.portao[1])];
  for (const v of [p0 - 0.1, p1 + 0.1]) m.caixa(b, 'concreto', u0 - 0.28, u0 + 0.28, v - 0.28, v + 0.28, y - 0.3, y + 4.9, COL.concreto, { solida: true });
  for (const h of [3.75, 4.75]) m.cano(b, [u0, p0, y + h], [u0, p1, y + h], 0.06, CHAPA, 4);
  for (let i = 0; i <= 6; i++) m.cano(d, [u0, p0 + ((p1 - p0) * i) / 6, y + 3.75], [u0, p0 + ((p1 - p0) * i) / 6, y + 4.75], 0.03, CHAPA, 4);
  for (const [v, s] of [[p0, -1], [p1, 1]]) {
    const g = m.em(u0 + 0.35, v + s * 0.18, s * -0.12);
    g.caixa(b, 'portao', 0, 3.8, -0.04, 0.04, y + 0.1, y + 2.5, CHAPA, { solida: true });
    for (const h of [0.12, 1.3, 2.46]) g.cano(d, [0, -s * 0.06, y + h], [3.8, -s * 0.06, y + h], 0.03, ESCURO, 4);
  }
  // a balança de caminhão: a chapa no chão, as beiras amarelas e a casinha do ponteiro
  const [bu, bv] = PATIO.balanca;
  m.caixa(b, 'concreto', bu - 5.6, bu + 5.6, bv - 1.75, bv + 1.75, y - 0.2, y + 0.06, COL.concreto, { solida: true, sombra: false });
  m.caixa(b, 'liso', bu - 4.6, bu + 4.6, bv - 1.5, bv + 1.5, y, y + 0.12, ACO, { solida: true, sombra: false });
  for (const s of [-1, 1]) m.caixa(b, 'liso', bu - 4.6, bu + 4.6, s > 0 ? bv + 1.5 : bv - 1.62, s > 0 ? bv + 1.62 : bv - 1.5, y, y + 0.22, AMARELO);
  for (let i = 1; i < 6; i++) m.placa(d, 'liso', [[bu - 4.6 + i * 1.53 - 0.02, bv - 1.5, y + 0.125], [bu - 4.6 + i * 1.53 + 0.02, bv - 1.5, y + 0.125], [bu - 4.6 + i * 1.53 + 0.02, bv + 1.5, y + 0.125], [bu - 4.6 + i * 1.53 - 0.02, bv + 1.5, y + 0.125]], [0, 0, 1], ESCURO);
  m.caixa(b, 'liso', bu + 3.4, bu + 4.1, bv - 2.6, bv - 2.0, y, y + 1.3, cor('#3c6b8c'), { solida: true, sombra: false });
  m.em(bu + 3.75, bv - 1.98, Math.PI / 2).torno(d, 0, 0, y + 1.3, [[0.34, 0], [0.34, 0.12]], BRANCO, 10);

  // carcaças empilhadas: contra o muro do norte e o do leste, e uma ilha no meio
  for (let i = 0; i < 17; i++) {
    const u = -9.5 + i * 2.35;
    if (i === 6 || i === 12) continue;
    pilha(m, u, V(C.z0) + 2.9, Math.PI / 2, 2 + Math.floor(r() * 2.4), y, r);
  }
  for (let i = 0; i < 15; i++) {
    const v = -23 + i * 2.6;
    if (i === 5 || i === 10) continue;
    pilha(m, U(C.x1) - 3, v, 0, 1 + Math.floor(r() * 3), y, r);
  }
  for (const [u, v, g, n] of [[-6, -18.5, 0.2, 2], [-1.3, -18.2, 0.1, 3], [3.8, -18.8, -0.15, 1], [20.5, -14, 1.5, 1], [23.2, -13.6, 1.62, 2]]) pilha(m, u, v, g, n, y, r);
  // uns ainda no chão, esperando a vez
  for (const [u, v, g] of [[-9, 4.8, 0.5], [18.4, 3.6, -0.7], [-15.5, 15.5, 1.2], [-3.5, 1.2, 0.15], [24.4, 8.2, 1.4], [-20.8, 9.5, 0.35], [-1.6, 17.4, -0.4], [20.4, 21.6, 0.9]]) pilha(m, u, v, g, 1, y, r);
  // e uma fileira junto do muro da avenida
  for (let i = 0; i < 9; i++) pilha(m, -26.5 + i * 2.5, V(MURO_DA_AVENIDA.z(C.x - 26.5 + i * 2.5)) - 2.7, MURO_DA_AVENIDA.ang, 1 + Math.floor(r() * 2.2), y, r);

  monte(m, PATIO.monte[0], PATIO.monte[1], 5.2, 3.3, y, r, d);
  monte(m, 14.6, 16.5, 3.8, 2.3, y, r, d);
  monte(m, -8.5, 21, 3.6, 2.1, y, r, d);
  monte(m, 13.5, 3, 2.8, 1.6, y, r, d);
  monte(m, -16.8, 21.5, 2.4, 1.3, y, r, d);
  guindaste(m.em(6.5, -6.5, 0.55), y, r);
  onibus(m.em(9, 25, -0.07), y);

  // pneus, geladeiras, fogões e tambores
  for (let i = 0; i < 15; i++) pneus(m, -32.9 + (i % 3) * 0.78, 9.5 + Math.floor(i / 3) * 0.8, [6, 5, 4, 7, 6, 3, 5, 6, 5, 6, 4, 2, 5, 3, 1][i], y, r);
  for (let i = 0; i < 7; i++) {
    const [u, v] = [-32.9, 17.6 + i * 0.95];
    const g = m.em(u, v, (r() - 0.5) * 0.3);
    const alta = i % 3 !== 1;
    g.caixa(b, 'liso', -0.33, 0.33, -0.33, 0.33, y, y + (alta ? 1.5 : 0.86), i % 4 === 2 ? cor('#9fb8a8') : BRANCO.clone().multiplyScalar(0.8 + r() * 0.2), { solida: true, sombra: false });
    if (alta) g.caixa(d, 'liso', 0.33, 0.35, -0.31, 0.31, y + 0.95, y + 0.99, ESCURO);
    else for (const [a, e] of [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]]) g.torno(d, a, e, y + 0.86, [[0.09, 0], [0.09, 0.02], [0, 0.02]], ESCURO, 6);
  }
  for (let i = 0; i < 8; i++) {
    const [u, v] = [-12.4 + (i % 4) * 0.66, -13.4 + (i >> 2) * 0.68];
    m.torno(b, u, v, y, [[0.29, 0], [0.29, 0.87], [0.27, 0.88], [0, 0.86]], [cor('#2f5f92'), FERRUGEM[0], cor('#3a7a4a'), FERRUGEM[2]][i % 4], 9);
    const p = m.P([u, v, 0]);
    o.coll.cyl.push(p[0], y + 0.44, p[2], 0.3, 0.44);
  }
  // o chão manchado de óleo e os trilhos dos caminhões
  for (let i = 0; i < 16; i++) {
    const [u, v, R] = [-30 + r() * 54, -14 + r() * 38, 0.7 + r() * 1.6];
    const N = 12;
    const at = (k: number, q: number): U3 => {
      const t = (k / N) * Math.PI * 2;
      const e = R * (0.9 + 0.12 * Math.sin(k * 1.05 + i) + 0.1 * Math.sin(k * 2.1 + i * 2)) * q;
      return [u + Math.cos(t) * e, v + Math.sin(t) * e * 0.7, y + 0.03];
    };
    for (let k = 0; k < N; k++) m.tri(d, 'concreto', [u, v, y + 0.03], at(k, 1), at((k + 1) % N, 1), [0, 0, 1], OLEO);
  }
  for (const e of [-1.05, 1.05]) m.placa(d, 'concreto', [[u0 - 1, -2.6 + e - 0.22, y + 0.025], [u0 - 1, -2.6 + e + 0.22, y + 0.025], [8, 1.4 + e + 0.22, y + 0.025], [8, 1.4 + e - 0.22, y + 0.025]], [0, 0, 1], cor('#8a6b4a'));
  // dois refletores em postes de madeira
  for (const [u, v] of REFLETORES) {
    m.cano(b, [u, v, y - 0.2], [u, v, y + 8], 0.12, COL.poste_madeira, 5, 'tronco', 0.09);
    m.caixa(b, 'liso', u - 0.3, u + 0.3, v - 0.42, v + 0.42, y + 7.5, y + 7.8, COL.lampada, { glow: 1, baixo: true });
    const p = m.P([u, v, 0]);
    o.coll.cyl.push(p[0], y + 3, p[2], 0.14, 3);
  }
}
