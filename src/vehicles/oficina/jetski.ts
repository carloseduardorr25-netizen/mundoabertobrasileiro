import { type V3, curva1, lerp, linha, passos, soma } from './conta';
import { CAPRICHO, Forja, type Nivel, type Tinta } from './forja';
import { type Ficha, doAssento, giraEm } from './ficha';
import { type Casca, INOX, TINTA, casca, curvaDe, espelhoDePopa, pot } from './barco';
import { estofado, pino } from './pecas';
import { PRETO } from './roda';

/**
 * Jet ski Siri-Dú: 3 m, casco preto em V, capô inclinado, guidão com espelhos e banco comprido de duas
 * cores. A água entra por baixo e sai pelo bico de trás, que vira junto com o guidão.
 */
const P = { guidao: 1, bico: 2 };
const POCO = 0.15;
/** Eixo do guidão: um ponto dele e a direção (para cima e para trás). */
const COLUNA = { p: [0, 0.86, 0.52] as V3, d: [0, 0.906, -0.423] as V3 };
const BICO: V3 = [0, 0.02, -1.42];
const FUNDO: Tinta = { cor: '#191b1e', rug: 0.3 };
const BRANCA: Tinta = { cor: '#f2f2ee', rug: 0.18 };
const CINZA: Tinta = { cor: '#3a3f45', rug: 0.8 };

const corpo = casca({
  z: (t) => lerp(-1.42, 1.58, t),
  meia: curvaDe([[0, 0.47], [0.2, 0.56], [0.5, 0.58], [0.72, 0.48], [0.88, 0.28], [0.96, 0.12], [1, 0.01]]),
  borda: curvaDe([[0, 0.2], [0.45, 0.22], [0.75, 0.32], [1, 0.5]]),
  quilha: curvaDe([[0, -0.17], [0.55, -0.19], [0.8, -0.08], [0.93, 0.12], [1, 0.36]]),
  recuo: curvaDe([[0, 0], [0.6, 0.02], [0.85, 0.14], [1, 0.3]]),
  corte: (v, t) => {
    const qx = lerp(0.86, 0.6, Math.max(0, t - 0.55) * 2.2);
    if (v < 0.4) return [lerp(1, qx, pot(v / 0.4, 1.5)), lerp(1, 0.34, v / 0.4)];
    return [qx * (1 - (v - 0.4) / 0.6), 0.34 * (1 - (v - 0.4) / 0.6)];
  },
});
const T = (z: number) => (z + 1.42) / 3;
/** Até onde vai o capô (z), e dali para trás os dois poços dos pés. */
const CAPO = 0.36;

/** Capô: de lado a lado (q de −1 a 1) e da frente dos poços à proa. */
const capo = (z: number, q: number): V3 => {
  const b = corpo(T(z), 0);
  const alto = curva1([CAPO, 0.62, 0.95, 1.3, 1.52, 1.58], [0.79, 0.79, 0.7, 0.575, 0.505, 0.5], z);
  const a = Math.abs(q);
  // costas altas no meio, um vinco e o ombro
  const h = curva1([0, 0.3, 0.52, 0.8, 1], [1, 0.95, 0.66, 0.3, 0], a);
  return [b[0] * q, lerp(b[1], alto, h), b[2]];
};
/** Beira de fora do poço: sobe da borracha e desce para dentro. */
const beira: Casca = (z, w) => {
  const b = corpo(T(z), 0);
  const alto = curva1([-1.42, -1.2, -0.4, CAPO], [0.2, 0.22, 0.36, 0.44], z);
  const x = b[0];
  if (w < 0.5) return [lerp(x, x - 0.05, w * 2), lerp(b[1], alto, pot(w * 2, 0.8)), z];
  return [lerp(x - 0.05, x - 0.13, (w - 0.5) * 2), lerp(alto, POCO, pot((w - 0.5) * 2, 1.4)), z];
};
/** Lateral do corpo do meio, do piso do poço até embaixo do banco. */
const meio: Casca = (z, w) => {
  const topo = curva1([-1.3, -1.2, -0.9, 0, CAPO], [0.5, 0.64, 0.69, 0.68, 0.74], z);
  const x = curva1([-1.3, -1.2, -0.9, 0, CAPO], [0.13, 0.185, 0.225, 0.2, 0.25], z);
  return [lerp(x * 0.82, x, pot(w, 0.7)) + 0.025 * Math.sin(w * Math.PI), lerp(topo, POCO, w), z];
};

function faz(nivel: Nivel): { chapa: Forja; vidro: Forja | null } {
  const f = new Forja();
  const g = new Forja();
  f.capricho = g.capricho = CAPRICHO[nivel];
  const s = (a: number, b: number, c: number, d: number) => [a, b, c, d][nivel];
  const ts = passos(s(26, 16, 10, 6)).map((t) => 1 - pot(1 - t, 1.3));

  // ------------------------------------------------------------ casco
  f.tinta(BRANCA);
  f.dosDois(() => f.superficie(ts, passos(s(3, 2, 1, 1), 0, 0.22), corpo));
  f.tinta(FUNDO);
  f.dosDois(() => {
    f.superficie(ts, passos(s(3, 2, 1, 1), 0.22, 0.4), corpo);
    f.superficie(ts, passos(s(3, 2, 1, 1), 0.4, 1), corpo);
  });
  espelhoDePopa(f, corpo, 0, [0, 0.4, 1]);
  // borracha em volta
  f.tinta({ cor: '#101113', rug: 0.7 });
  f.dosDois(() => f.tubo(ts.map((t) => corpo(t, 0)), 0.026, s(8, 5, 4, 3)));

  // ------------------------------------------------------------ capô
  const zc = passos(s(16, 10, 6, 4), CAPO, 1.58);
  const faixa = (q0: number, q1: number, tinta: Tinta, n: number) => {
    f.tinta(tinta);
    f.dosDois(() => f.superficie(zc, passos(n, q0, q1), capo));
  };
  faixa(0, 0.52, TINTA, s(7, 5, 3, 2));
  faixa(0.52, 0.72, FUNDO, s(2, 1, 1, 1));
  faixa(0.72, 1, TINTA, s(4, 2, 1, 1));
  // parede do capô virada para os pés
  f.tinta(CINZA);
  f.dosDois(() => f.superficie(passos(s(8, 5, 3, 2), 0.3, 1), [0, 1], (q, w) => {
    const p = capo(CAPO, q);
    return [lerp(p[0], Math.min(p[0], beira(CAPO, 1)[0]), w), lerp(p[1], POCO, w), p[2]];
  }));

  // ------------------------------------------------------------ poços dos pés e o corpo do meio
  const zp = passos(s(14, 8, 5, 3), -1.42, CAPO);
  f.tinta(TINTA);
  f.dosDois(() => f.superficie(zp, passos(s(4, 2, 1, 1), 0, 0.5), beira, { vira: true }));
  const antes = f.pontos;
  f.tinta(CINZA);
  f.dosDois(() => {
    f.superficie(zp, passos(s(4, 2, 1, 1), 0.5, 1), beira, { vira: true });
    f.superficie(zp, [0, 1], (z, w) => [lerp(z < -1.3 ? 0 : meio(z, 1)[0], beira(z, 1)[0], w), POCO, z]);
  });
  const zm = passos(s(14, 8, 5, 3), -1.3, CAPO);
  f.tinta(BRANCA);
  f.dosDois(() => f.superficie(zm, passos(s(5, 3, 2, 1)), meio));
  f.superficie(passos(s(6, 4, 2, 1), -1.3, -0.9), [-1, 1], (z, q) => [meio(z, 0)[0] * q, meio(z, 0)[1], z], { vira: false });
  f.superficie([-1, 1], passos(s(5, 3, 2, 1)), (q, w) => [meio(-1.3, w)[0] * q, meio(-1.3, w)[1], -1.3]);
  f.sombreia((p) => 0.5 + 0.5 * Math.min(1, Math.max(0, (p[1] - POCO) / 0.3)), antes);
  if (nivel < 2) {
    // tapete com ranhuras
    f.tinta({ cor: '#22262a', rug: 0.95 });
    f.dosDois(() => {
      for (let i = 0; i < s(11, 6, 0, 0); i++) f.em([0.335, POCO + 0.006, -1.0 + i * (nivel ? 0.22 : 0.12)], [0, 0, 0], () => f.caixa(0.17, 0.012, 0.03, 0.003));
    });
  }

  // ------------------------------------------------------------ banco de duas cores, em degrau
  const zb0 = 0.3;
  const zb1 = -1.18;
  const topo = (t: number) => curva1([0, 0.1, 0.4, 0.52, 0.62, 0.9, 1], [0.8, 0.8, 0.775, 0.79, 0.835, 0.84, 0.78], t);
  f.tinta({ cor: '#1b1d20', rug: 0.6 });
  const banco = estofado(f, { z0: zb0, z1: zb1, topo, fundo: () => 0.6, meia: (t) => curva1([0, 0.2, 0.5, 0.8, 1], [0.11, 0.15, 0.185, 0.19, 0.16], t), n: s(20, 12, 7, 4), m: s(18, 12, 8, 6) });
  if (nivel < 3) {
    f.tinta({ ...TINTA, rug: 0.55 });
    f.dosDois(() => f.superficie(passos(s(12, 7, 4, 2), 0.08, 0.92), passos(s(4, 2, 1, 1), 0.16, 0.3), banco, { vira: true, afasta: nivel ? 0.012 : 0.004 }));
    if (nivel < 2) {
      f.tinta({ cor: '#e9e7de', rug: 0.7 });
      for (const v of [0.155, 0.305]) f.dosDois(() => f.tubo(passos(s(14, 8, 4, 2), 0.08, 0.92).map((t) => soma(banco(t, v), [0.004, 0.002, 0])), 0.004, 3));
    }
    // alça de trás
    f.tinta(PRETO);
    f.tubo(linha([[0.13, 0.62, -1.18], [0.12, 0.72, -1.3], [0, 0.74, -1.34], [-0.12, 0.72, -1.3], [-0.13, 0.62, -1.18]], s(12, 7, 4, 3)), 0.017, s(8, 5, 4, 3));
  }

  // ------------------------------------------------------------ guidão, painel e espelhos
  const nc = s(8, 5, 4, 3);
  f.tinta(PRETO);
  f.em([0, 0.79, 0.6], [-0.5, 0, 0], () => f.caixa(0.3, 0.14, 0.3, 0.05, s(3, 1, 1, 1)));
  if (nivel < 3) {
    f.tinta({ cor: '#ffffff', rug: 0.3 });
    f.adesivo([0, 0.868, 0.63], 0.17, 0.1, [0, 0.62, -0.78], [0, 0.78, 0.62], 'painelDigital');
  }
  f.peca = P.guidao;
  f.tinta(PRETO);
  const eixo = (k: number): V3 => soma(COLUNA.p, COLUNA.d, k);
  f.tubo([eixo(-0.05), eixo(0.13)], 0.045, nc);
  const alto = eixo(0.13);
  f.tubo(linha([[0.36, alto[1] + 0.035, alto[2] - 0.1], [0.2, alto[1] + 0.03, alto[2] - 0.045], [0.08, alto[1], alto[2]], [-0.08, alto[1], alto[2]], [-0.2, alto[1] + 0.03, alto[2] - 0.045], [-0.36, alto[1] + 0.035, alto[2] - 0.1]], s(18, 10, 6, 3)), 0.013, nc);
  f.em([0, alto[1] + 0.012, alto[2] + 0.005], [-0.45, 0, 0], () => f.caixa(0.21, 0.075, 0.1, 0.03, s(3, 1, 1, 1)));
  if (nivel < 3) {
    f.tinta({ cor: '#24272b', rug: 0.9 });
    f.dosDois(() => {
      pino(f, [0.235, alto[1] + 0.031, alto[2] - 0.057], [0.375, alto[1] + 0.036, alto[2] - 0.106], [[0, 0.024], [0.06, 0.02], [0.94, 0.02], [1, 0.026]], s(12, 8, 5, 4));
      f.tubo([[0.225, alto[1] + 0.02, alto[2] + 0.0], [0.33, alto[1] + 0.02, alto[2] - 0.03]], 0.006, 4, { tampas: true });
    });
    if (nivel < 2) {
      // chave de segurança, com o cordão enrolado
      f.tinta({ cor: '#c8281e', rug: 0.4 });
      f.tubo(passos(s(56, 24, 0, 0)).map((t): V3 => [0.2 - t * 0.12 + 0.007 * Math.cos(t * 60), alto[1] - 0.02 - 0.06 * Math.sin(t * Math.PI), alto[2] - 0.05 + 0.007 * Math.sin(t * 60)]), 0.003, 3);
    }
  }
  f.peca = 0;
  if (nivel < 3) {
    f.dosDois(() => {
      const p: V3 = [0.33, 0.78, 0.86];
      f.tinta(PRETO);
      f.tubo([[0.25, 0.62, 0.86], [p[0], p[1] - 0.03, p[2]]], 0.02, nc);
      f.em(p, [0, -0.12, 0], () => f.caixa(0.17, 0.1, 0.055, 0.025, s(3, 1, 1, 1)));
      f.tinta({ cor: '#cfd8dc', metal: 1, rug: 0.05 });
      f.em([p[0] + 0.003, p[1], p[2] - 0.029], [0, Math.PI - 0.12, 0], () => f.caixa(0.145, 0.078, 0.004, 0.001));
    });
    // argola da proa e a de trás
    f.tinta(INOX);
    f.em([0, 0.4, 1.36], [0, 0, 0], () => f.tubo(passos(s(12, 8, 5, 4)).slice(0, -1).map((q): V3 => [0, Math.cos(q * 6.283) * 0.035, 0.03 + Math.sin(q * 6.283) * 0.035]), 0.007, 4, { fecha: true }));
  }

  // ------------------------------------------------------------ bico do jato e a grade de baixo
  f.tinta({ cor: '#4a4f55', rug: 0.4, metal: 0.6 });
  pino(f, [0, 0.02, -1.2], [0, 0.02, -1.46], [[0, 0.12], [0.8, 0.105], [1, 0.09]], s(16, 10, 7, 5));
  f.peca = P.bico;
  f.em([0, 0, 0], [0, 0, 0], () => pino(f, BICO, [0, 0.02, -1.58], [[0, 0.088], [0.5, 0.08], [1, 0.062]], s(14, 9, 6, 5)));
  f.tinta(PRETO);
  f.em([0, 0.02, -1.582], [0, Math.PI, 0], () => f.disco(0.055, s(12, 8, 6, 5)));
  f.peca = 0;

  if (nivel < 3) {
    // o nome na lateral branca, embaixo do banco
    g.tinta({ cor: '#1d2126', rug: 0.96 });
    const n = passos(s(6, 4, 2, 1));
    g.superficie(n.map((t) => lerp(0.12, -0.92, t)), passos(3, 0.66, 0.24), meio, { figura: 'nomeJet', afasta: 0.006 });
    g.superficie(n.map((t) => lerp(-0.92, 0.12, t)), passos(3, 0.66, 0.24), (z, w) => [-meio(z, w)[0], meio(z, w)[1], z], { figura: 'nomeJet', afasta: 0.006 });
  }
  return { chapa: f, vidro: nivel < 3 ? g : null };
}

export const JETSKI: Ficha & { assento: V3 } = {
  faz,
  raio: 0.2,
  farois: [],
  lanternas: [],
  assento: [0, 0.79, -0.2],
  mexe(m, e) {
    giraEm(m[P.guidao], COLUNA.p, COLUNA.d, -e.vira * 0.75);
    giraEm(m[P.bico], BICO, [0, 1, 0], e.vira);
  },
  apoio(m, a) {
    const g = m[P.guidao].elements;
    const vira = Math.atan2(g[8], g[10]);
    const mao = (q: number): V3 => doAssento(m[P.guidao], [q * 0.305, 1.04, 0.385], a);
    return {
      pes: [[0.335, POCO + 0.02 - a.y, 0.16], [-0.335, POCO + 0.02 - a.y, 0.16]],
      maos: [mao(1), mao(-1)],
      // na curva ele se joga para a frente e para dentro
      tronco: 0.27 + 0.42 * Math.abs(vira),
      lado: -0.25 * vira,
    };
  },
};
