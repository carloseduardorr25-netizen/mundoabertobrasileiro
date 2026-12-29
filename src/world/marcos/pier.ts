import type { Lampada } from '../city/luz';
import { COL, cor, type HeightFn } from '../city/malha';
import { PIER } from './dados';
import { Obra, type Onde, type U3 } from './pecas';

/**
 * O píer da Praia do Sol: o tablado de madeira que sai da areia, passa por cima da arrebentação e
 * termina numa plataforma larga, com um quiosque de telha, bancos, varas armadas e a escada para o
 * mar. `u` corre do começo para o mar e `v` para o lado.
 */

const TABUA = ['#b39674', '#a88a68', '#bda384', '#9f8362'].map(cor);
const VIGA = cor('#6e5236');
const ESTACA = cor('#5e4a38');
const LIMO = cor('#3f4a34');
const BRANCO = cor('#efece2');
const AZUL = cor('#2f77ad');
const TELHA = cor('#b8593a');
const LARANJA = cor('#ee5f1e');

export const ANG = Math.atan2(PIER.dz, PIER.dx);
/** A plataforma da ponta: de onde começa e a meia largura. */
export const PONTA = { u: 63, meia: 6.8 };
const H = PIER.larg / 2;
/** Bancos do caminho: [u, lado]. */
export const BANCOS: [number, number][] = [[20, 1], [33, -1], [46, 1], [57, -1]];
/** Os bancos da plataforma, de frente para o mar: [u, v]. */
export const BANCOS_DA_PONTA: [number, number][] = [[75.4, -3.6], [75.4, 3.6]];
const LAMPADAS: [number, number][] = [[4, -1], [16, 1], [29, -1], [42, 1], [55, -1]];
const DEGRAUS = 9;
export const ESCADA = 0.31 * DEGRAUS;

export const emPier = (u: number, v: number): { x: number; z: number } => ({ x: PIER.x + PIER.dx * u - PIER.dz * v, z: PIER.z + PIER.dz * u + PIER.dx * v });

export function luzesDoPier(nivel: number): Lampada[] {
  const y = nivel + PIER.alto + 3.3;
  return [...LAMPADAS.map(([u, s]) => ({ ...emPier(u, s * (H - 0.1)), y, r: 12, k: 0.9 })), { ...emPier(70, 0), y, r: 15, k: 1 }];
}

export function pier(nivel: number, chao: HeightFn, dentro: (x: number, z: number) => boolean, onde: (x: number, z: number) => Onde): void {
  const Y = nivel + PIER.alto;
  /** Monta `faz` no bloco onde este ponto do píer cai (ele atravessa a divisa de dois). */
  const no = (u: number, v: number, faz: (m: Obra) => void) => {
    const p = emPier(u, v);
    if (dentro(p.x, p.z)) faz(new Obra(onde(p.x, p.z), PIER.x, PIER.z, ANG));
  };
  const fundo = (u: number, v: number) => {
    const p = emPier(u, v);
    return chao(p.x, p.z);
  };
  const estaca = (m: Obra, u: number, v: number, alto: number, r = 0.15) => {
    const { b } = m.o;
    const g = fundo(u, v) - 0.4;
    const mare = Math.min(Y - 0.5, nivel + 0.45);
    if (g < mare - 0.2) m.cano(b, [u, v, g], [u, v, mare], r + 0.015, LIMO, 6, 'tronco');
    m.cano(b, [u, v, Math.max(g, mare)], [u, v, Y + alto], r, ESTACA, 6, 'tronco');
    m.tri(b, 'liso', [u - r, v - r, Y + alto + 0.005], [u + r, v - r, Y + alto + 0.005], [u, v + r, Y + alto + 0.005], [0, 0, 1], VIGA);
  };

  // ------ a barraca de quem aluga os barcos: guarda-sol e a tábua de preços
  no(7, -7, (m) => {
    const [u, v] = [7.4, -7.6];
    const g = fundo(u, v);
    m.cano(m.o.b, [u, v, g - 0.2], [u, v, g + 2.55], 0.03, cor('#eceae2'), 5);
    m.torno(m.o.b, u, v, g + 2.1, [[1.5, 0], [0, 0.5]], cor('#d8352a'), 10);
    m.torno(m.o.b, u, v, g + 2.08, [[0, 0.49], [1.5, 0]], cor('#b5281f'), 10);
    m.torno(m.o.b, u, v, g + 1.96, [[1.5, 0], [1.5, 0.14]], cor('#f4efe2'), 10);
    for (const s of [-0.5, 0.5]) m.cano(m.o.d, [u + 0.03, -8.4 + s, g - 0.1], [u + 0.03, -8.4 + s, g + 1.86], 0.025, ESTACA, 4);
    m.caixa(m.o.d, 'tabua', u + 0.015, u + 0.05, -8.94, -7.86, g + 0.98, g + 1.86, VIGA);
  });

  // ------ a escada da areia
  no(1, 0, (m) => {
    const { b, d } = m.o;
    const g = fundo(-ESCADA, 0);
    const h = (Y - g) / DEGRAUS;
    for (let i = 0; i < DEGRAUS; i++) {
      const u = -i * 0.31;
      const y = Y - (i + 1) * h;
      m.caixa(b, 'tabua', u - 0.31, u + 0.03, -H, H, y - 0.06, y, TABUA[i % 4], { baixo: true });
      m.placa(d, 'liso', [[u - 0.312, -H, y - 0.06], [u - 0.312, H, y - 0.06], [u - 0.312, H, y - 0.01], [u - 0.312, -H, y - 0.01]], [-1, 0, 0], BRANCO);
      m.solido(u - 0.31, u + 0.35, -H, H, g - 0.3, y);
    }
    for (const s of [-1, 1]) {
      m.placa(b, 'tabua', [[0, s * H, Y - 0.3], [0, s * H, Y], [-ESCADA, s * H, g + 0.05], [-ESCADA, s * H, g - 0.25]], [0, s, 0], VIGA);
      m.placa(b, 'tabua', [[0, s * H, Y - 0.3], [0, s * H, Y], [-ESCADA, s * H, g + 0.05], [-ESCADA, s * H, g - 0.25]], [0, -s, 0], VIGA, 0, 0.7);
      m.cano(b, [-ESCADA, s * H, g - 0.3], [-ESCADA, s * H, g + 1.05], 0.07, BRANCO, 5);
      m.cano(b, [-ESCADA, s * H, g + 1.0], [0.1, s * H, Y + 1.0], 0.04, BRANCO, 4);
      m.solido(-ESCADA, 0, s * H - 0.05, s * H + 0.05, g, Y + 0.9);
    }
    // o portal da entrada: dois mastros e a viga onde vai a placa
    for (const s of [-1, 1]) {
      m.cano(b, [0.2, s * (H + 0.12), g - 0.3], [0.2, s * (H + 0.12), Y + 3.5], 0.13, ESTACA, 6, 'tronco');
      const p = m.P([0.2, s * (H + 0.12), 0]);
      m.o.coll.cyl.push(p[0], Y + 0.5, p[2], 0.15, 2.5);
    }
    m.caixa(b, 'tabua', 0.1, 0.3, -H - 0.5, H + 0.5, Y + 3.3, Y + 3.48, VIGA, { baixo: true });
    m.caixa(b, 'tabua', 0.14, 0.26, -H - 0.1, H + 0.1, Y + 2.62, Y + 2.72, VIGA, { baixo: true });
  });

  // ------ o tablado, de trecho em trecho
  const trecho = (u0: number, u1: number, meia: number) => {
    const passo = 6;
    for (let a = u0; a < u1 - 0.01; a += passo) {
      const e = Math.min(u1, a + passo);
      no((a + e) / 2, 0, (m) => {
        const { b } = m.o;
        const N = Math.max(1, Math.round((e - a) / 0.75));
        for (let i = 0; i < N; i++) {
          const [p, q] = [a + ((e - a) * i) / N, a + ((e - a) * (i + 1)) / N];
          b.mat('tabua');
          // as tábuas correm atravessadas
          b.origin(...m.P([p, 0, Y]), m.f.ux, m.f.uz);
          b.quad(m.P([p, -meia, Y]), m.P([p, meia, Y]), m.P([q, meia, Y]), m.P([q, -meia, Y]), TABUA[(i * 5 + Math.round(a)) % 4], 0, [0, 1, 0]);
        }
        m.placa(b, 'tabua', [[a, -meia, Y - 0.07], [a, meia, Y - 0.07], [e, meia, Y - 0.07], [e, -meia, Y - 0.07]], [0, 0, -1], VIGA, 0, 0.6);
        for (const s of [-1, 1]) m.placa(b, 'tabua', [[a, s * meia, Y - 0.34], [e, s * meia, Y - 0.34], [e, s * meia, Y], [a, s * meia, Y]], [0, s, 0], VIGA, 0, 0.95);
        m.solido(a, e, -meia, meia, Y - 0.34, Y);
        m.escurece(a, e, -meia, meia, Y - 0.3, Y);
      });
    }
  };
  trecho(0, PONTA.u, H);
  trecho(PONTA.u, PIER.comp, PONTA.meia);
  no(PIER.comp, 0, (m) => {
    m.placa(m.o.b, 'tabua', [[PIER.comp, -PONTA.meia, Y - 0.34], [PIER.comp, PONTA.meia, Y - 0.34], [PIER.comp, PONTA.meia, Y], [PIER.comp, -PONTA.meia, Y]], [1, 0, 0], VIGA);
    m.placa(m.o.b, 'tabua', [[PONTA.u, -PONTA.meia, Y - 0.34], [PONTA.u, PONTA.meia, Y - 0.34], [PONTA.u, PONTA.meia, Y], [PONTA.u, -PONTA.meia, Y]], [-1, 0, 0], VIGA);
  });

  // ------ estacas, travessas e os contraventos em X
  for (let u = 2.5; u < PONTA.u; u += 4.6) no(u, 0, (m) => {
    const { b, d } = m.o;
    for (const s of [-1, 1]) estaca(m, u, s * (H - 0.12), -0.3);
    m.caixa(b, 'tabua', u - 0.11, u + 0.11, -H - 0.25, H + 0.25, Y - 0.56, Y - 0.34, VIGA, { baixo: true });
    const g = Math.max(fundo(u, 0) + 0.3, nivel + 0.3);
    if (Y - g > 1.4) for (const s of [-1, 1]) m.cano(d, [u, -s * (H - 0.12), g], [u, s * (H - 0.12), Y - 0.5], 0.05, VIGA, 4);
  });
  for (const u of [PONTA.u + 0.4, PONTA.u + 5, PONTA.u + 10, PIER.comp - 0.4]) no(u, 0, (m) => {
    for (const v of [-PONTA.meia + 0.3, -2.3, 2.3, PONTA.meia - 0.3]) estaca(m, u, v, u > PIER.comp - 1 && Math.abs(v) > 3 ? 0.9 : -0.3, 0.17);
    m.caixa(m.o.b, 'tabua', u - 0.12, u + 0.12, -PONTA.meia - 0.2, PONTA.meia + 0.2, Y - 0.58, Y - 0.34, VIGA, { baixo: true });
  });

  // ------ guarda-corpo branco com o corrimão azul
  const guarda = (a: [number, number], e: [number, number]) => {
    const l = Math.hypot(e[0] - a[0], e[1] - a[1]);
    const n = Math.max(1, Math.round(l / 9));
    for (let i = 0; i < n; i++) {
      const at = (t: number): [number, number] => [a[0] + ((e[0] - a[0]) * (i + t)) / n, a[1] + ((e[1] - a[1]) * (i + t)) / n];
      const [p, q, c] = [at(0), at(1), at(0.5)];
      no(c[0], c[1], (m) => {
        const { b, d } = m.o;
        m.cano(b, [p[0], p[1], Y + 1.02], [q[0], q[1], Y + 1.02], 0.055, AZUL, 5);
        for (const h of [0.36, 0.69]) m.cano(d, [p[0], p[1], Y + h], [q[0], q[1], Y + h], 0.03, BRANCO, 4);
        const L = l / n;
        const k = Math.max(1, Math.round(L / 1.8));
        for (let j = 0; j <= k; j++) {
          const t = at(j / k);
          m.cano(b, [t[0], t[1], Y - 0.3], [t[0], t[1], Y + 1.0], 0.05, BRANCO, 4);
        }
        const g = m.em(c[0], c[1], Math.atan2(e[1] - a[1], e[0] - a[0]));
        g.solido(-L / 2, L / 2, -0.06, 0.06, Y - 0.1, Y + 1.05);
      });
    }
  };
  const [Q, W, F] = [PONTA.u, PONTA.meia - 0.08, PIER.comp - 0.08];
  for (const s of [-1, 1]) {
    guarda([0.2, s * (H - 0.06)], [Q, s * (H - 0.06)]);
    guarda([Q + 0.08, s * (H - 0.06)], [Q + 0.08, s * W]);
    // o vão da escada do mar fica do lado +v
    if (s > 0) guarda([Q + 0.08, W], [Q + 5.2, W]), guarda([Q + 6.6, W], [F, W]);
    else guarda([Q + 0.08, -W], [F, -W]);
  }
  guarda([F, -W], [F, W]);

  // ------ a escada para o mar
  no(Q + 5.9, PONTA.meia, (m) => {
    const { b } = m.o;
    for (const u of [Q + 5.35, Q + 6.45]) m.cano(b, [u, PONTA.meia + 0.12, nivel - 1.2], [u, PONTA.meia + 0.12, Y + 0.95], 0.045, COL.ferro, 5);
    for (let i = 0; i < 11; i++) m.cano(b, [Q + 5.35, PONTA.meia + 0.12, nivel - 1 + i * 0.32], [Q + 6.45, PONTA.meia + 0.12, nivel - 1 + i * 0.32], 0.03, COL.ferro, 4);
  });

  // ------ lampiões
  for (const [u, s] of LAMPADAS) no(u, s, (m) => {
    const { b, d } = m.o;
    const v = s * (H + 0.02);
    m.cano(b, [u, v, Y - 0.3], [u, v, Y + 3.2], 0.055, COL.ferro, 5);
    m.cano(d, [u, v, Y + 3.1], [u, v - s * 0.6, Y + 3.35], 0.03, COL.ferro, 4);
    m.torno(b, u, v - s * 0.6, Y + 3.0, [[0.1, 0], [0.19, 0.12], [0.17, 0.3]], COL.lampada, 7, 'liso', 1);
    m.torno(d, u, v - s * 0.6, Y + 3.3, [[0.27, 0], [0.06, 0.14], [0, 0.2]], AZUL, 7);
  });

  // ------ bancos: ripas com o encosto virado para o guarda-corpo
  const banco = (m: Obra, y: number) => {
    const { d } = m.o;
    for (let i = 0; i < 4; i++) m.caixa(d, 'tabua', -0.2 + i * 0.12, -0.1 + i * 0.12, -0.9, 0.9, y + 0.42, y + 0.46, TABUA[i], { baixo: true });
    for (let i = 0; i < 3; i++) m.caixa(d, 'tabua', -0.3 - i * 0.03, -0.26 - i * 0.03, -0.9, 0.9, y + 0.56 + i * 0.13, y + 0.66 + i * 0.13, TABUA[i + 1]);
    for (const v of [-0.75, 0.75]) m.caixa(d, 'liso', -0.28, 0.24, v - 0.03, v + 0.03, y, y + 0.42, AZUL);
    for (const v of [-0.75, 0.75]) m.cano(d, [-0.26, v, y + 0.4], [-0.36, v, y + 0.95], 0.025, AZUL, 4);
    m.solido(-0.32, 0.26, -0.92, 0.92, y, y + 0.44);
  };
  for (const [u, s] of BANCOS) no(u, s, (m) => banco(m.em(u, s * (H - 0.5), -s * (Math.PI / 2)), Y));
  for (const [u, v] of BANCOS_DA_PONTA) no(u, v, (m) => banco(m.em(u, v, 0), Y));

  // ------ boias salva-vidas
  for (const [u, s] of [[24.5, -1], [51, 1], [68, 1]]) no(u, s, (m) => {
    const v = u > PONTA.u ? s * (PONTA.meia - 0.08) : s * (H - 0.06);
    const N = 12;
    for (let i = 0; i < N; i++) {
      const [a, e] = [(i / N) * Math.PI * 2, ((i + 1) / N) * Math.PI * 2];
      for (const [k, o] of [[1, -0.09], [-1, 0.05]]) {
        const at = (r: number, t: number): U3 => [u + Math.cos(t) * r, v + s * o, Y + 0.62 + Math.sin(t) * r];
        m.placa(m.o.d, 'liso', [at(0.2, a), at(0.37, a), at(0.37, e), at(0.2, e)], [0, -s * k, 0], i % 3 ? LARANJA : BRANCO, 0, k > 0 ? 1 : 0.8);
      }
    }
  });

  // ------ o quiosque da ponta: quatro esteios, telhado de barro e o balcão
  no(70, 0, (m) => {
    const { b, d } = m.o;
    const [u0, R] = [69.4, 2.7];
    for (const su of [-1, 1]) for (const sv of [-1, 1]) {
      const [u, v] = [u0 + su * (R - 0.25), sv * (R - 0.25)];
      m.cano(b, [u, v, Y], [u, v, Y + 2.75], 0.11, ESTACA, 6, 'tronco');
      const p = m.P([u, v, 0]);
      m.o.coll.cyl.push(p[0], Y + 1.4, p[2], 0.12, 1.4);
      m.cano(d, [u, v, Y + 2.1], [u - su * 0.6, v, Y + 2.7], 0.05, VIGA, 4);
      m.cano(d, [u, v, Y + 2.1], [u, v - sv * 0.6, Y + 2.7], 0.05, VIGA, 4);
    }
    const B = R + 0.55;
    const [yb, yc] = [Y + 2.62, Y + 4.15];
    const q: U3[] = [[u0 + B, B, yb], [u0 + B, -B, yb], [u0 - B, -B, yb], [u0 - B, B, yb]];
    const n: U3[] = [[1, 0, 1.6], [0, -1, 1.6], [-1, 0, 1.6], [0, 1, 1.6]];
    for (let i = 0; i < 4; i++) {
      const [a, e] = [q[i], q[(i + 1) % 4]];
      m.tri(b, 'telha', a, e, [u0, 0, yc], n[i], TELHA);
      m.tri(b, 'tabua', [a[0], a[1], yb - 0.06], [e[0], e[1], yb - 0.06], [u0, 0, yc - 0.06], [-n[i][0], -n[i][1], -n[i][2]], VIGA, 0, 0.75);
      m.cano(b, [a[0], a[1], yb], [e[0], e[1], yb], 0.06, VIGA, 4);
      m.cano(d, [a[0], a[1], yb + 0.02], [u0, 0, yc + 0.04], 0.07, TELHA, 5, 'telha');
    }
    m.torno(d, u0, 0, yb + 0.35, [[0.14, 0], [0.2, 0.14], [0.1, 0.3]], COL.lampada, 7, 'liso', 1);
    m.escurece(u0 - B * 0.9, u0 + B * 0.9, -B * 0.9, B * 0.9, yb, yb + 0.4);
    // mesa de limpar peixe, com a balança e o balde
    m.caixa(b, 'tabua', u0 - 0.35, u0 + 0.35, -1.1, 1.1, Y + 0.84, Y + 0.9, TABUA[0], { baixo: true });
    for (const su of [-0.28, 0.28]) for (const sv of [-0.98, 0.98]) m.cano(d, [u0 + su, sv, Y], [u0 + su, sv, Y + 0.84], 0.035, VIGA, 4);
    m.solido(u0 - 0.35, u0 + 0.35, -1.1, 1.1, Y, Y + 0.9);
    peixe(m, u0 + 0.05, -0.35, Y + 0.9, 0.2);
    peixe(m, u0 - 0.1, 0.1, Y + 0.9, -0.3);
    m.caixa(d, 'liso', u0 - 0.2, u0 + 0.2, 0.5, 0.95, Y + 0.9, Y + 1.12, cor('#f2f2ee'));
    m.torno(d, u0 - 0.9, 1.4, Y, [[0.13, 0], [0.17, 0.3], [0.15, 0.29], [0, 0.22]], AZUL, 8);
  });

  // ------ varas armadas no guarda-corpo, o isopor e o balde de isca
  for (const [u, v, a] of VARAS) no(u, v, (m) => {
    const { d } = m.o;
    const g = m.em(u, v, a);
    const y = Y + 1.05;
    g.cano(d, [-0.75, 0, Y + 0.25], [0.1, 0, y], 0.018, cor('#3a2f26'), 4);
    g.cano(d, [0.1, 0, y], [2.3, 0, y + 1.75], 0.012, cor('#7a5a36'), 4, 'liso', 0.005);
    g.cano(d, [2.3, 0, y + 1.75], [4.6, 0, nivel - 0.2], 0.004, BRANCO, 3);
  });
  no(74, -5.6, (m) => {
    m.caixa(m.o.d, 'liso', 73.6, 74.2, -6.2, -5.7, Y, Y + 0.42, BRANCO, { solida: true, sombra: false });
    m.caixa(m.o.d, 'liso', 73.56, 74.24, -6.24, -5.66, Y + 0.42, Y + 0.48, cor('#dfe6ea'));
    m.torno(m.o.d, 75, -5.9, Y, [[0.12, 0], [0.16, 0.28], [0.14, 0.27], [0, 0.2]], cor('#d9b03a'), 8);
  });
}

/** Varas: [u, v, rumo em relação ao píer]. */
const VARAS: [number, number, number][] = [[PIER.comp - 0.1, -5.2, 0.1], [PIER.comp - 0.1, -1.6, -0.08], [PIER.comp - 0.1, 5.3, 0.05], [72.2, -PONTA.meia + 0.1, -Math.PI / 2 - 0.1], [38, H - 0.06, Math.PI / 2]];

function peixe(m: Obra, u: number, v: number, y: number, giro: number): void {
  const g = m.em(u, v, giro);
  const { d } = m.o;
  const c = cor('#b7a28c');
  const p: U3[] = [[0.2, 0, y + 0.03], [0.05, 0.07, y + 0.02], [0.05, -0.07, y + 0.02], [-0.14, 0, y + 0.03], [-0.24, 0.07, y + 0.02], [-0.24, -0.07, y + 0.02]];
  g.tri(d, 'liso', p[0], p[1], p[2], [0, 0, 1], cor('#d07a5a'));
  g.tri(d, 'liso', p[1], p[2], p[3], [0, 0, 1], c);
  g.tri(d, 'liso', p[3], p[4], p[5], [0, 0, 1], cor('#d07a5a'));
}
