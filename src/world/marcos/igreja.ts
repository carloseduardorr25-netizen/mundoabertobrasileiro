import type { Lampada } from '../city/luz';
import { COL, cor, type HeightFn } from '../city/malha';
import { poePlaca } from '../city/placas';
import { IGREJA, NAVE } from './dados';
import { Obra, type Onde, type U3 } from './pecas';

/**
 * A Igreja do Cruzeiro, na volta do alto da Vila do Morro: o adro de pedra com guarda-corpo de
 * cobogó, a escadaria da frente, a nave caiada com barra azul, a torre do sino no meio da fachada e
 * o cruzeiro de madeira. A torre passa por cima do casario: se vê da cidade toda.
 */

const CAL = cor('#f6f3ea');
const AZUL = cor('#2f64a8');
const AZUL_CLARO = cor('#6f9ccb');
const PEDRA = cor('#a89f90');
const TELHA = cor('#b8593a');
const MADEIRA = cor('#5a3a22');
const PORTA = cor('#4a7f9c');
const BRONZE = cor('#b98a35');
const ESCURO = cor('#1c2024');
const VITRAL = [cor('#c23a34'), cor('#e0a92e'), cor('#2f7fb5'), cor('#3f9a5a')];
const PISO = [cor('#c9b79a'), cor('#b3806a')];
const DEGRAU = cor('#cfc8b8');
/** Metade da largura da torre. */
export const MEIA_TORRE = 1.6;

/** Beira do adro, de trás para a frente: [u, lado −v, lado +v]. */
const BEIRA: [number, number, number][] = [
  [-11.4, 1.7, 2.5], [-10, 2.8, 3.6], [-8, 4.2, 4.8], [-6, 5.0, 6.0], [-4, 5.8, 6.4], [-2, 6.4, 6.8], [0, 6.6, 6.8], [2, 6.6, 6.6], [4, 6.3, 6.0], [6.2, 5.7, 5.4],
];
/** A escadaria da frente: meia largura, degraus e o passo de cada um. */
const ESCADA = { meia: 2.5, degraus: 13, passo: 0.32 };
const U_FRENTE = BEIRA[BEIRA.length - 1][0];

export function igreja(o: Onde, chao: HeightFn, y0: number): void {
  const { x, z, ang } = IGREJA;
  const m = new Obra(o, x, z, ang);
  const { b, d } = o;
  const Y = y0;
  adro(m, Y);
  escadaria(m, Y, chao);
  nave(m, Y);
  torre(m, Y);
  cruzeiro(m.em(4.1, -4.3), Y);
  // bancos de alvenaria encostados no guarda-corpo e as quatro lanternas
  for (const s of [-1, 1]) {
    m.caixa(d, 'reboco', -2.6, 0.2, s * 5.95 - 0.22, s * 5.95 + 0.22, Y, Y + 0.44, CAL, { topo: ['liso', AZUL_CLARO], solida: true, sombra: false });
  }
  for (const [u, v] of LANTERNAS) {
    m.cano(b, [u, v, Y], [u, v, Y + 3.1], 0.05, COL.ferro, 5);
    m.torno(d, u, v, Y, [[0.16, 0], [0.14, 0.25], [0.06, 0.4]], COL.ferro, 6);
    m.torno(d, u, v, Y + 3.1, [[0.09, 0], [0.19, 0.12], [0.16, 0.42]], COL.lampada, 6, 'liso', 1);
    m.torno(d, u, v, Y + 3.52, [[0.22, 0], [0.05, 0.2], [0, 0.32]], COL.ferro, 6);
    const p = m.P([u, v, 0]);
    o.coll.cyl.push(p[0], Y + 1.5, p[2], 0.09, 1.5);
  }
  bandeirinhas(m, Y);
}

const LANTERNAS: [number, number][] = [[5.5, -4.9], [5.5, 4.6], [-3.6, -5.2], [-3.6, 5.7]];

/** As lâmpadas do adro e os refletores que acendem a fachada. */
export function luzesDaIgreja(y: number): Lampada[] {
  const [c, s] = [Math.cos(IGREJA.ang), Math.sin(IGREJA.ang)];
  const em = (u: number, v: number) => ({ x: IGREJA.x + c * u - s * v, z: IGREJA.z + s * u + c * v });
  return [...LANTERNAS.map(([u, v]) => ({ ...em(u, v), y: y + 3.3, r: 11, k: 0.9 })), { ...em(4.6, 0), y: y + 1.5, r: 12, k: 0.8 }];
}

function adro(m: Obra, Y: number): void {
  const { b, d } = m.o;
  const pe = Y - IGREJA.alto - 0.6;
  // o arrimo em volta, de pedra, com a faixa caiada em cima
  const volta: [number, number][] = [...BEIRA.map(([u, a]): [number, number] => [u, -a]), ...[...BEIRA].reverse().map(([u, , a]): [number, number] => [u, a])];
  for (let i = 0; i < volta.length; i++) {
    const [p, q] = [volta[i], volta[(i + 1) % volta.length]];
    const n: U3 = [-(q[1] - p[1]) * -1, -(q[0] - p[0]), 0];
    // (para fora: o contorno roda sempre para o mesmo lado)
    const meio = [(p[0] + q[0]) / 2 + 2.5, (p[1] + q[1]) / 2];
    if (n[0] * meio[0] + n[1] * meio[1] < 0) [n[0], n[1]] = [-n[0], -n[1]];
    const l = Math.hypot(n[0], n[1]) || 1;
    const [ex, ey] = [n[0] / l, n[1] / l];
    b.wall = [pe + 0.5, Y + 0.3];
    m.placa(b, 'rocha', [[p[0], p[1], pe], [q[0], q[1], pe], [q[0], q[1], Y - 0.24], [p[0], p[1], Y - 0.24]], n, PEDRA);
    b.wall = null;
    const F = (c: [number, number], e: number, y: number): U3 => [c[0] + ex * e, c[1] + ey * e, y];
    m.placa(b, 'liso', [F(p, 0.06, Y - 0.24), F(q, 0.06, Y - 0.24), F(q, 0.06, Y + 0.06), F(p, 0.06, Y + 0.06)], n, CAL);
    // guarda-corpo de cobogó, menos no vão da escadaria
    const frente = Math.abs(p[0] - U_FRENTE) < 0.01 && Math.abs(q[0] - U_FRENTE) < 0.01;
    const trechos: [[number, number], [number, number]][] = frente ? [[p, [U_FRENTE, Math.sign(p[1]) * ESCADA.meia]], [[U_FRENTE, Math.sign(q[1]) * ESCADA.meia], q]] : [[p, q]];
    for (const [s, t] of trechos) {
      const L = Math.hypot(t[0] - s[0], t[1] - s[1]);
      if (L < 0.2) continue;
      for (const [e, k] of [[0.02, 1], [-0.14, -1]]) {
        m.placa(d, 'cobogo', [F(s, e, Y + 0.12), F(t, e, Y + 0.12), F(t, e, Y + 0.76), F(s, e, Y + 0.76)], [n[0] * k, n[1] * k, 0], CAL);
      }
      for (const [y, h] of [[Y, 0.12], [Y + 0.76, 0.1]]) {
        m.placa(b, 'liso', [F(s, 0.05, y), F(t, 0.05, y), F(t, 0.05, y + h), F(s, 0.05, y + h)], n, CAL);
        m.placa(b, 'liso', [F(s, -0.17, y), F(t, -0.17, y), F(t, -0.17, y + h), F(s, -0.17, y + h)], [-n[0], -n[1], 0], CAL);
        m.placa(b, 'liso', [F(s, 0.05, y + h), F(t, 0.05, y + h), F(t, -0.17, y + h), F(s, -0.17, y + h)], [0, 0, 1], CAL);
      }
      // pilarete em cada canto
      const g = m.em(s[0] - ex * 0.06, s[1] - ey * 0.06, Math.atan2(ey, ex));
      g.caixa(d, 'liso', -0.17, 0.17, -0.17, 0.17, Y, Y + 1.02, CAL, { topo: ['liso', AZUL_CLARO] });
      const c = m.em((s[0] + t[0]) / 2 - ex * 0.06, (s[1] + t[1]) / 2 - ey * 0.06, Math.atan2(ey, ex));
      c.solido(-0.12, 0.12, -L / 2, L / 2, Y - 0.2, Y + 0.95);
    }
  }
  // o piso, em ladrilhos de duas cores, e o chão firme (uma caixa por fatia)
  for (let i = 0; i + 1 < BEIRA.length; i++) {
    const [u0, a0, c0] = BEIRA[i];
    const [u1, a1, c1] = BEIRA[i + 1];
    const N = 7;
    for (let j = 0; j < N; j++) {
      const [t, s] = [j / N, (j + 1) / N];
      const V = (a: number, c: number, q: number) => -a + (a + c) * q;
      m.placa(b, 'laje', [[u0, V(a0, c0, t), Y], [u0, V(a0, c0, s), Y], [u1, V(a1, c1, s), Y], [u1, V(a1, c1, t), Y]], [0, 0, 1], PISO[(i + j) % 2]);
    }
    const meias = [Math.min(a0, a1) + Math.abs(a0 - a1) * 0.6, Math.min(c0, c1) + Math.abs(c0 - c1) * 0.6];
    m.solido(u0, u1, -meias[0], meias[1], pe, Y);
    m.escurece(u0, u1, -meias[0], meias[1], pe, Y);
  }
}

function escadaria(m: Obra, Y: number, chao: HeightFn): void {
  const { b, d } = m.o;
  const { meia, degraus: N, passo } = ESCADA;
  const fim = U_FRENTE + N * passo;
  const p = m.P([fim, 0, 0]);
  const g = chao(p[0], p[2]);
  const h = (Y - g) / N;
  for (let i = 0; i < N; i++) {
    // o de cima é o próprio adro: aqui vão os N − 1 de baixo e o espelho de cada um
    const u = U_FRENTE + i * passo;
    const y = Y - i * h;
    m.placa(b, 'concreto', [[u, meia, y - h], [u, -meia, y - h], [u, -meia, y], [u, meia, y]], [1, 0, 0], i % 2 ? CAL : AZUL_CLARO);
    if (i === N - 1) break;
    m.placa(b, 'concreto', [[u + passo, meia, y - h], [u + passo, -meia, y - h], [u, -meia, y - h], [u, meia, y - h]], [0, 0, 1], DEGRAU);
    m.solido(u - 0.4, u + passo, -meia, meia, g - 0.4, y - h);
  }
  // as laterais: muretas caiadas que descem com a escada, com um pilar e um vaso no pé
  for (const s of [-1, 1]) {
    const [v0, v1] = [s * meia, s * (meia + 0.34)];
    const [ya, yb] = [Y + 0.8, g + 0.8];
    const uf = fim - 0.1;
    m.placa(b, 'reboco', [[U_FRENTE, v1, g - 0.5], [uf, v1, g - 0.5], [uf, v1, yb], [U_FRENTE, v1, ya]], [0, s, 0], CAL, 0, 0.95);
    m.placa(b, 'reboco', [[U_FRENTE, v0, g - 0.5], [uf, v0, g - 0.5], [uf, v0, yb], [U_FRENTE, v0, ya]], [0, -s, 0], CAL, 0, 0.95);
    m.placa(b, 'liso', [[U_FRENTE, v0 - s * 0.04, ya + 0.02], [U_FRENTE, v1 + s * 0.04, ya + 0.02], [uf, v1 + s * 0.04, yb + 0.02], [uf, v0 - s * 0.04, yb + 0.02]], [0.45, 0, 1], AZUL_CLARO);
    const vm = (v0 + v1) / 2;
    m.caixa(b, 'reboco', uf - 0.12, uf + 0.42, vm - 0.27, vm + 0.27, g - 0.4, g + 1.15, CAL, { topo: ['liso', AZUL_CLARO], solida: true });
    m.torno(d, uf + 0.15, vm, g + 1.15, [[0.1, 0], [0.24, 0.24], [0.28, 0.42], [0.2, 0.4]], cor('#b0573a'), 10);
    m.torno(d, uf + 0.15, vm, g + 1.5, [[0.1, 0], [0.3, 0.1], [0.37, 0.26], [0.28, 0.48], [0.12, 0.6], [0, 0.63]], cor('#4d8a3a'), 10);
    const partes = 4;
    for (let i = 0; i < partes; i++) {
      const [a, e] = [U_FRENTE + ((uf - U_FRENTE) * i) / partes, U_FRENTE + ((uf - U_FRENTE) * (i + 1)) / partes];
      m.solido(a, e, Math.min(v0, v1), Math.max(v0, v1), g - 0.4, ya + ((yb - ya) * i) / partes);
    }
  }
}

function nave(m: Obra, Y: number): void {
  const { b, d } = m.o;
  const { fundo, frente, meia } = NAVE;
  const alto = 6.2;
  const cume = 8.4;
  const top = Y + alto;
  // capela-mor, mais estreita, no fundo
  const [cu, cm, ca] = [fundo - 2.1, 1.75, 4.1];
  b.wall = [Y, Y + ca];
  m.caixa(b, 'reboco', cu, fundo + 0.1, -cm, cm, Y - 0.2, Y + ca, CAL, { solida: true });
  b.wall = [Y, top];
  m.caixa(b, 'reboco', fundo, frente, -meia, meia, Y - 0.2, top, CAL, { solida: true });
  b.wall = null;
  m.escurece(fundo, frente, -meia * 0.5, meia * 0.5, top, Y + cume - 0.4);
  // telhados de barro: a cumeeira corre da frente para o fundo
  const agua = (u0: number, u1: number, hv: number, y: number, h: number) => {
    const s = h / hv;
    const e = 0.32;
    for (const l of [-1, 1]) {
      m.placa(b, 'telha', [[u0 - 0.2, l * (hv + e), y - e * s], [u1, l * (hv + e), y - e * s], [u1, 0, y + h], [u0 - 0.2, 0, y + h]], [0, l * h, hv], TELHA, 0, l > 0 ? 1 : 0.94);
      m.placa(b, 'liso', [[u0 - 0.2, l * (hv + e), y - e * s - 0.02], [u1, l * (hv + e), y - e * s - 0.02], [u1, l * hv, y - 0.26], [u0 - 0.2, l * hv, y - 0.26]], [0, l * 0.3, -1], CAL, 0, 0.8);
    }
    m.tri(b, 'reboco', [u0, -hv, y - 0.05], [u0, hv, y - 0.05], [u0, 0, y + h - 0.05], [-1, 0, 0], CAL);
    m.cano(d, [u0 - 0.2, 0, y + h + 0.02], [u1, 0, y + h + 0.02], 0.11, TELHA, 5, 'telha');
  };
  agua(fundo, frente - 0.1, meia, top, cume - alto);
  agua(cu, fundo, cm, Y + ca, 1.3);
  // barra azul, cunhais e a cimalha
  for (const l of [-1, 1]) {
    const v = l * (meia + 0.03);
    m.placa(b, 'reboco', [[fundo, v, Y], [frente, v, Y], [frente, v, Y + 0.9], [fundo, v, Y + 0.9]], [0, l, 0], AZUL);
    m.caixa(b, 'liso', fundo - 0.05, frente, l > 0 ? meia : -meia - 0.09, l > 0 ? meia + 0.09 : -meia, top - 0.34, top - 0.18, AZUL);
    for (const u of [fundo + 0.2, (fundo + frente) / 2, frente - 0.24]) m.caixa(d, 'reboco', u - 0.22, u + 0.22, l > 0 ? meia : -meia - 0.07, l > 0 ? meia + 0.07 : -meia, Y, top - 0.34, AZUL_CLARO);
    // janelas de arco com vitral
    for (const u of [fundo + 1.55, fundo + 3.55, fundo + 6.55, fundo + 8.55]) {
      const Q = (t: number, y: number): U3 => [t, v + l * 0.02, y];
      const F = (t: number, y: number): U3 => [t, v + l * 0.05, y];
      m.moldura(d, 'liso', F, [0, l, 0], u, 0.86, Y + 2.3, Y + 4.9, 0.14, AZUL);
      for (let i = 0; i < 4; i++) {
        const y = Y + 2.3 + i * 0.54;
        m.placa(d, 'liso', [Q(u - 0.43, y), Q(u + 0.43, y), Q(u + 0.43, y + 0.5), Q(u - 0.43, y + 0.5)], [0, l, 0], VITRAL[(i + (l > 0 ? 0 : 2)) % 4], 3, 0.6);
      }
      m.arco(d, 'liso', Q, [0, l, 0], u, 0.86, Y + 4.46, Y + 4.9, VITRAL[2], 3);
      m.caixa(d, 'liso', u - 0.6, u + 0.6, l > 0 ? meia : -meia - 0.16, l > 0 ? meia + 0.16 : -meia, Y + 2.16, Y + 2.3, CAL);
    }
    // porta do lado
    m.placa(d, 'porta', [[fundo + 5.55, v + l * 0.03, Y], [fundo + 4.65, v + l * 0.03, Y], [fundo + 4.65, v + l * 0.03, Y + 2.2], [fundo + 5.55, v + l * 0.03, Y + 2.2]], [0, l, 0], PORTA);
  }
  // fundo da capela-mor: um óculo
  const O = (t: number, y: number): U3 => [cu - 0.03, t, y];
  for (let i = 0; i < 10; i++) {
    const [a, e] = [(i / 10) * Math.PI * 2, ((i + 1) / 10) * Math.PI * 2];
    m.tri(d, 'liso', O(0, Y + 2.7), O(Math.cos(a) * 0.5, Y + 2.7 + Math.sin(a) * 0.5), O(Math.cos(e) * 0.5, Y + 2.7 + Math.sin(e) * 0.5), [-1, 0, 0], VITRAL[i % 4], 3, 0.6);
  }

  // o frontão: a fachada sobe em curva e tapa a ponta do telhado
  const f = frente;
  const e = 0.28;
  const perfil: [number, number][] = [[meia + 0.12, alto + 0.35], [meia + 0.12, alto + 0.7], [meia - 0.5, alto + 0.85], [meia - 0.95, alto + 1.25], [meia - 1.15, alto + 1.95], [meia - 1.55, alto + 2.3], [1.4, alto + 2.5]];
  for (const l of [-1, 1]) {
    for (let i = 0; i + 1 < perfil.length; i++) {
      const [p, q] = [perfil[i], perfil[i + 1]];
      if (p[0] - q[0] > 1e-3) {
        for (const [u, n] of [[f, 1], [f - e, -1]]) m.placa(b, 'reboco', [[u, l * p[0], Y + alto - 0.1], [u, l * q[0], Y + alto - 0.1], [u, l * q[0], Y + q[1]], [u, l * p[0], Y + p[1]]], [n, 0, 0], CAL);
      }
      m.placa(b, 'liso', [[f + 0.06, l * p[0], Y + p[1]], [f + 0.06, l * q[0], Y + q[1]], [f - e - 0.04, l * q[0], Y + q[1]], [f - e - 0.04, l * p[0], Y + p[1]]], [0, l * (q[1] - p[1]) * (p[0] - q[0] > 1e-3 ? 1 : 1) + (p[0] - q[0] < 1e-3 ? l : 0), p[0] - q[0] + 0.01], AZUL);
    }
    // voluta e pináculo na ponta
    m.torno(b, f - 0.12, l * (meia - 0.05), Y + alto + 0.7, [[0.2, 0], [0.16, 0.2], [0.24, 0.4], [0.1, 0.8], [0, 1.15]], CAL, 6);
    // cunhal da fachada, barra e cimalha
    m.caixa(b, 'reboco', f, f + 0.09, l > 0 ? meia - 0.5 : -meia, l > 0 ? meia : -meia + 0.5, Y, top + 0.3, AZUL_CLARO);
    m.placa(b, 'reboco', [[f + 0.02, l * 1.6, Y], [f + 0.02, l * meia, Y], [f + 0.02, l * meia, Y + 0.9], [f + 0.02, l * 1.6, Y + 0.9]], [1, 0, 0], AZUL);
    m.caixa(b, 'liso', f, f + 0.16, l > 0 ? 1.4 : -meia - 0.12, l > 0 ? meia + 0.12 : -1.4, top + 0.12, top + 0.32, AZUL);
    // janela do coro
    const Q = (t: number, y: number): U3 => [f + 0.04, t, y];
    const M = (t: number, y: number): U3 => [f + 0.07, t, y];
    m.moldura(d, 'liso', M, [1, 0, 0], l * 2.35, 0.8, Y + 3.6, Y + 5.3, 0.13, AZUL);
    m.arco(d, 'janela_grade', Q, [1, 0, 0], l * 2.35, 0.8, Y + 3.6, Y + 5.3, CAL, 2);
    m.caixa(d, 'liso', f, f + 0.18, l * 2.35 - 0.58, l * 2.35 + 0.58, Y + 3.46, Y + 3.6, CAL);
  }
}

function torre(m: Obra, Y: number): void {
  const { b, d, lt } = m.o;
  const { torre: f } = NAVE;
  const h = MEIA_TORRE;
  const c = f - h;
  // fachada, relógio e sineira, um em cima do outro
  const [r0, t0, t1, t2] = [Y + 7.4, Y + 11.2, Y + 15.6, Y + 16.1];
  // a corda do sino desce por fora, presa num gancho na fachada
  m.cano(d, [NAVE.frente + 0.12, 2.35, Y + 1.25], [NAVE.frente + 0.12, 2.2, Y + 7.2], 0.022, cor('#cdb88a'), 4);
  m.cano(d, [NAVE.frente, 2.35, Y + 1.25], [NAVE.frente + 0.22, 2.35, Y + 1.25], 0.03, ESCURO, 4);
  m.torno(d, NAVE.frente + 0.12, 2.35, Y + 0.8, [[0.02, 0], [0.07, 0.12], [0.06, 0.38], [0.02, 0.48]], cor('#cdb88a'), 6);
  b.wall = [Y, t0];
  m.caixa(b, 'reboco', c - h, f, -h, h, Y - 0.2, t1, CAL, { solida: true });
  b.wall = null;
  // cunhais e cimalhas
  for (const [y, e, a] of [[r0, 0.14, 0.24], [r0 + 0.24, 0.07, 0.1], [t0, 0.14, 0.24], [t0 + 0.24, 0.07, 0.1], [t1, 0.18, 0.28]]) m.caixa(b, 'liso', c - h - e, f + e, -h - e, h + e, y, y + a, AZUL, { baixo: true });
  for (const su of [-1, 1]) for (const sv of [-1, 1]) {
    const [u, v] = [c + su * (h - 0.14), sv * (h - 0.14)];
    m.caixa(b, 'reboco', u - 0.2, u + 0.2, v - 0.2, v + 0.2, su > 0 ? Y : Y + 6, t1, AZUL_CLARO);
    m.torno(b, c + su * h * 0.86, sv * h * 0.86, t2, [[0.2, 0], [0.15, 0.25], [0.2, 0.42], [0, 1.0]], CAL, 6);
  }
  m.placa(b, 'reboco', [[f + 0.02, -h, Y], [f + 0.02, h, Y], [f + 0.02, h, Y + 0.9], [f + 0.02, -h, Y + 0.9]], [1, 0, 0], AZUL);
  // a porta: duas folhas de madeira, a verga em arco e a cruzinha
  const Q = (t: number, y: number): U3 => [f + 0.04, t, y];
  const M = (t: number, y: number): U3 => [f + 0.1, t, y];
  for (const s of [-1, 1]) m.placa(d, 'porta', [Q(0, Y), Q(s * 0.8, Y), Q(s * 0.8, Y + 3), Q(0, Y + 3)], [1, 0, 0], PORTA);
  for (const s of [-1, 1]) m.caixa(d, 'liso', f, f + 0.12, s > 0 ? 0.82 : -1.08, s > 0 ? 1.08 : -0.82, Y, Y + 3.02, AZUL_CLARO);
  m.caixa(d, 'liso', f, f + 0.16, -1.16, 1.16, Y + 3.02, Y + 3.24, AZUL);
  // o óculo com vitral em cima do letreiro
  const Yo = Y + 5.5;
  const N = 12;
  for (let i = 0; i < N; i++) {
    const [a, e] = [(i / N) * Math.PI * 2, ((i + 1) / N) * Math.PI * 2];
    const at = (r: number, t: number, G = Q): U3 => G(Math.cos(t) * r, Yo + Math.sin(t) * r);
    m.tri(b, 'liso', Q(0, Yo), at(0.62, a), at(0.62, e), [1, 0, 0], VITRAL[i % 4], 3, 0.75);
    m.placa(b, 'liso', [at(0.6, a, M), at(0.82, a, M), at(0.82, e, M), at(0.6, e, M)], [1, 0, 0], AZUL);
  }
  poePlaca(lt, m.f, f + 0.06, -1.55, 1.55, Y + 3.42, Y + 4.0, 36, { alto: true });
  // a sineira: um arco de cada lado, escuro por dentro, com o sino na frente
  const lados: [(t: number, y: number, e: number) => U3, U3][] = [
    [(t, y, e) => [f + e, t, y], [1, 0, 0]],
    [(t, y, e) => [c - h - e, t, y], [-1, 0, 0]],
    [(t, y, e) => [c + t, h + e, y], [0, 1, 0]],
    [(t, y, e) => [c + t, -h - e, y], [0, -1, 0]],
  ];
  lados.forEach(([G, n], i) => {
    // o relógio, parado há anos em dez para as três
    if (i !== 1) {
      const yr = r0 + 2.1;
      const D = (t: number, r: number, e: number): U3 => G(Math.sin(t) * r * (i === 3 ? -1 : 1) * (i === 0 ? -1 : 1), yr + Math.cos(t) * r, e);
      for (let j = 0; j < 12; j++) {
        const [a, e] = [(j / 12) * Math.PI * 2, ((j + 1) / 12) * Math.PI * 2];
        m.tri(b, 'liso', D(0, 0, 0.04), D(a, 0.95, 0.04), D(e, 0.95, 0.04), n, CAL, 3);
        m.placa(b, 'liso', [D(a, 0.93, 0.08), D(a, 1.14, 0.08), D(e, 1.14, 0.08), D(e, 0.93, 0.08)], n, AZUL);
        m.placa(d, 'liso', [D(a - 0.04, 0.74, 0.05), D(a + 0.04, 0.74, 0.05), D(a + 0.035, 0.88, 0.05), D(a - 0.035, 0.88, 0.05)], n, ESCURO);
      }
      for (const [t, l, g] of [[(2.83 / 12) * Math.PI * 2, 0.5, 0.06], [(50 / 60) * Math.PI * 2, 0.75, 0.045]]) m.placa(b, 'liso', [D(t - g * 2.5, 0.1, 0.06), D(t + g * 2.5, 0.1, 0.06), D(t + g * 0.4, l, 0.06), D(t - g * 0.4, l, 0.06)], n, ESCURO);
    }
    const F = (t: number, y: number) => G(t, y, 0.03);
    const K = (t: number, y: number) => G(t, y, 0.08);
    m.arco(b, 'liso', F, n, 0, 1.25, t0 + 0.75, t1 - 0.45, ESCURO);
    m.moldura(b, 'liso', K, n, 0, 1.25, t0 + 0.75, t1 - 0.45, 0.2, AZUL);
    // o sino pendurado no vão
    const p = G(0, 0, -0.12);
    const s = m.em(p[0], p[1]);
    s.torno(i ? d : b, 0, 0, t0 + 1.55, [[0.42, 0], [0.36, 0.12], [0.26, 0.45], [0.2, 0.72], [0, 0.86]], BRONZE, 8);
    s.cano(d, [0, 0, t0 + 2.4], [0, 0, t0 + 2.85], 0.05, MADEIRA, 4);
    m.cano(d, G(-0.62, t0 + 2.85, -0.12), G(0.62, t0 + 2.85, -0.12), 0.08, MADEIRA, 4, 'tabua');
  });
  // a agulha azul e a cruz lá em cima (acesa à noite)
  m.caixa(b, 'reboco', c - h + 0.1, f - 0.1, -h + 0.1, h - 0.1, t1 + 0.28, t2 + 0.25, CAL);
  const [ya, yb] = [t2 + 0.25, t2 + 4.7];
  const L = h + 0.12;
  const topo: U3 = [c, 0, yb];
  const q: U3[] = [[c + L, L, ya], [c + L, -L, ya], [c - L, -L, ya], [c - L, L, ya]];
  const n: U3[] = [[1, 0, 0.4], [0, -1, 0.4], [-1, 0, 0.4], [0, 1, 0.4]];
  for (let i = 0; i < 4; i++) m.tri(b, 'telha', q[i], q[(i + 1) % 4], topo, n[i], AZUL, 0, 1.15);
  m.torno(b, c, 0, yb - 0.25, [[0.1, 0], [0.24, 0.16], [0.24, 0.34], [0, 0.52]], CAL, 8);
  m.caixa(b, 'liso', c - 0.07, c + 0.07, -0.08, 0.08, yb + 0.2, yb + 1.85, CAL, { glow: 3 });
  m.caixa(b, 'liso', c - 0.07, c + 0.07, -0.5, 0.5, yb + 1.15, yb + 1.31, CAL, { glow: 3, baixo: true });
  m.escurece(c - 0.8, c + 0.8, -0.8, 0.8, t2, yb - 1);
}

/** O cruzeiro que dá nome à rua: a cruz grande de madeira num pedestal de três degraus. */
function cruzeiro(m: Obra, Y: number): void {
  const { b, d } = m.o;
  [[0.75, 0], [0.52, 0.2], [0.32, 0.4]].forEach(([r, y], i) => m.caixa(b, 'reboco', -r, r, -r, r, Y + y, Y + y + (i === 2 ? 0.55 : 0.2), CAL, { topo: ['liso', i === 2 ? AZUL_CLARO : DEGRAU], solida: true, sombra: false }));
  const y = Y + 0.95;
  m.caixa(b, 'tabua', -0.11, 0.11, -0.13, 0.13, y, y + 4.1, MADEIRA, { solida: true });
  m.caixa(b, 'tabua', -0.1, 0.1, -1.05, 1.05, y + 2.75, y + 3.01, MADEIRA, { baixo: true });
  // o pano branco da Semana Santa e as flores no pé
  const pano: U3[] = [[0.13, -0.8, y + 3.03], [0.16, -0.32, y + 2.62], [0.16, 0.32, y + 2.62], [0.13, 0.8, y + 3.03]];
  for (let i = 0; i < 3; i++) {
    for (const s of [1, -1]) m.placa(d, 'liso', [pano[i], pano[i + 1], [pano[i + 1][0], pano[i + 1][1], pano[i + 1][2] - (i === 1 ? 0.24 : 0.55)], [pano[i][0], pano[i][1], pano[i][2] - (i === 1 ? 0.24 : 0.55)]], [s, 0, 0], CAL, 0, s > 0 ? 1 : 0.8);
  }
  const flor = ['#e2435a', '#f3c338', '#f4f1ea', '#d8609a', '#e2435a', '#f3c338'].map(cor);
  flor.forEach((c, i) => {
    const a = (i / flor.length) * Math.PI * 2;
    m.torno(d, Math.cos(a) * 0.42, Math.sin(a) * 0.42, Y + 0.4, [[0.03, 0], [0.12, 0.12], [0.08, 0.22], [0, 0.24]], c, 5);
  });
}

/** Cordas de bandeirinha da torre até as lanternas, da festa que nunca tiram. */
function bandeirinhas(m: Obra, Y: number): void {
  const { d } = m.o;
  const CORES = ['#e0392f', '#f2c230', '#2f7fc4', '#3da35a', '#f4f1ea', '#e07a2f'].map(cor);
  const corda = (a: U3, e: U3, barriga: number, n: number) => {
    const at = (t: number): U3 => [a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t, a[2] + (e[2] - a[2]) * t - Math.sin(t * Math.PI) * barriga];
    const l = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1;
    const nn: U3 = [-(e[1] - a[1]) / l, (e[0] - a[0]) / l, 0];
    for (let i = 0; i < n; i++) {
      const [p, q] = [at((i + 0.15) / n), at((i + 0.85) / n)];
      const meio: U3 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2 - 0.13];
      const c = CORES[(i * 5 + n) % CORES.length];
      for (const s of [1, -1]) {
        const k: U3 = [nn[0] * s, nn[1] * s, 0];
        // (bandeirinha de São João: retângulo com o corte em V embaixo)
        m.tri(d, 'liso', p, [p[0], p[1], p[2] - 0.3], meio, k, c, 0, s > 0 ? 1 : 0.85);
        m.tri(d, 'liso', p, meio, q, k, c, 0, s > 0 ? 1 : 0.85);
        m.tri(d, 'liso', q, meio, [q[0], q[1], q[2] - 0.3], k, c, 0, s > 0 ? 1 : 0.85);
      }
    }
    for (let i = 0; i < 6; i++) m.cano(d, at(i / 6), at((i + 1) / 6), 0.012, CAL, 3);
  };
  const alto = Y + 6.9;
  corda([NAVE.torre, -1.5, alto], [5.5, -4.9, Y + 3.5], 0.5, 12);
  corda([NAVE.torre, 1.5, alto], [5.5, 4.6, Y + 3.5], 0.5, 12);
  corda([5.5, -4.9, Y + 3.4], [5.5, 4.6, Y + 3.4], 0.6, 18);
}
