import { type V3, lerp, linha, passos, soma } from './conta';
import { galao } from './carro-aberto';
import { CAPRICHO, Forja, type Nivel, type Tinta } from './forja';
import { type Ficha, doAssento, giraEm } from './ficha';
import { type Casca, CORDA, TINTA, bocaDe, casca, conves, cunho, curvaDe, eixoDaHelice, espelhoDePopa, helice, naAltura, nomeNoCasco, porDentro, pot, rolo, verdugo } from './barco';
import { pino } from './pecas';
import { ACO, PRETO } from './roda';

/**
 * Barquinho de pescador: casco de tábuas pintadas, 4,2 m, com um motorzinho de cabo comprido na popa.
 * Quem dirige senta no banco de trás, com a mão esquerda no braço do motor.
 */
const P = { motor: 1, helice: 2 };
const MADEIRA: Tinta = { cor: '#9a7449', rug: 0.72 };
const MADEIRA_CLARA: Tinta = { cor: '#b8935f', rug: 0.7 };
const PINO: V3 = [0, 0.5, -2.06];
const K = 0.62;
const PERNA = 0.78;
const PISO = 0.03;

const corpo = casca({
  z: (t) => lerp(-1.95, 2.2, t),
  meia: curvaDe([[0, 0.54], [0.22, 0.68], [0.48, 0.74], [0.7, 0.64], [0.86, 0.41], [0.95, 0.19], [1, 0.015]]),
  borda: curvaDe([[0, 0.44], [0.3, 0.38], [0.6, 0.42], [0.84, 0.56], [1, 0.76]]),
  quilha: curvaDe([[0, -0.13], [0.5, -0.19], [0.82, -0.14], [1, 0.02]]),
  recuo: curvaDe([[0, 0], [0.6, 0.02], [0.85, 0.14], [1, 0.36]]),
  corte: (v) => [pot(Math.cos((v * Math.PI) / 2), 0.72), 1 - pot(Math.sin((v * Math.PI) / 2), 1.25)],
});

function faz(nivel: Nivel): { chapa: Forja; vidro: Forja | null } {
  const f = new Forja();
  const g = new Forja();
  f.capricho = g.capricho = CAPRICHO[nivel];
  const s = (a: number, b: number, c: number, d: number) => [a, b, c, d][nivel];
  const dentro = porDentro(corpo, 0.028);
  const ts = passos(s(26, 16, 10, 6));

  // ------------------------------------------------------------ tábuas do casco, uma por cima da outra
  const TABUAS: [number, number, Tinta][] = [
    [0, 0.17, { cor: '#f0c02c', rug: 0.42 }],
    [0.17, 0.36, TINTA],
    [0.36, 0.55, TINTA],
    [0.55, 0.77, { cor: '#eee9da', rug: 0.5 }],
    [0.77, 1, { cor: '#7c2b20', rug: 0.7 }],
  ];
  for (const [v0, v1, tinta] of TABUAS) {
    f.tinta({ ...tinta, rug: Math.max(tinta.rug ?? 0.5, 0.36) });
    const tabua: Casca = (t, w) => {
      const p = corpo(t, lerp(v0, v1, w));
      // a ponta de baixo de cada tábua fica por cima da seguinte
      return [p[0] + 0.014 * w * Math.min(1, p[0] * 6), p[1] - 0.004 * w, p[2]];
    };
    f.dosDois(() => {
      f.superficie(ts, passos(s(4, 2, 1, 1)), nivel < 2 ? tabua : (t, w) => corpo(t, lerp(v0, v1, w)));
      if (nivel < 2) f.superficie(ts, [0, 1], (t, w) => (w < 0.5 ? tabua(t, 1) : corpo(t, v1)));
    });
  }
  f.tinta({ ...TINTA, rug: 0.4 });
  espelhoDePopa(f, corpo, 0, passos(s(8, 5, 4, 3)));

  // ------------------------------------------------------------ por dentro
  f.tinta(MADEIRA);
  const antes = f.pontos;
  f.dosDois(() => f.superficie(ts, passos(s(7, 4, 3, 2)), dentro, { vira: true }));
  espelhoDePopa(f, dentro, 0.012, passos(s(6, 4, 3, 2)), true);
  f.sombreia((p) => 0.42 + 0.58 * Math.min(1, Math.max(0, (p[1] + 0.05) / 0.4)), antes);
  if (nivel < 3) {
    // cavernas (as costelas) e o estrado
    f.tinta(MADEIRA_CLARA);
    const n = s(9, 7, 4, 0);
    for (let i = 0; i < n; i++) {
      const t = lerp(0.1, 0.86, i / (n - 1));
      const lado = passos(s(8, 4, 2, 1), 0.04, naAltura(dentro, t, PISO)).map((v) => dentro(t, v));
      f.varre([...lado, ...[...lado].reverse().map(([x, y, z]): V3 => [-x, y, z])], [0, 0, 1], [[-0.018, -0.02], [0.012, -0.02], [0.012, 0.02], [-0.018, 0.02]], { anel: true });
    }
    const meio = f.pontos;
    f.tinta(MADEIRA);
    for (let i = -2; i <= 2; i++) {
      const [z0, z1] = [-1.72, i % 2 ? 1.35 : Math.abs(i) === 2 ? 0.95 : 1.5];
      f.em([i * 0.135, PISO, (z0 + z1) / 2], [0, 0, 0], () => f.caixa(0.122, 0.022, z1 - z0, 0.006));
    }
    f.sombreia(() => 0.72, meio);
  }
  // bancos: de quem dirige, do meio e da frente
  f.tinta(MADEIRA_CLARA);
  for (const [z, fundo] of [[-1.3, 0.3], [-0.1, 0.24], [1.05, 0.22]]) {
    const t = (z + 1.95) / 4.15;
    const x = dentro(t, naAltura(dentro, t, 0.27))[0];
    f.em([0, 0.27, z], [0, 0, 0], () => f.caixa(x * 2, 0.032, fundo, 0.01));
    if (nivel < 2) for (const q of [-1, 1]) f.em([q * (x - 0.09), 0.2, z], [0, 0, q * 0.5], () => f.caixa(0.03, 0.16, fundo * 0.6, 0.006));
  }
  // conveszinho da proa e a borda em volta
  f.tinta(MADEIRA_CLARA);
  conves(f, corpo, passos(s(6, 4, 2, 1), 0.86, 0.995), (t) => corpo(t, 0)[1] + 0.004, 0.012, s(3, 2, 1, 1));
  if (nivel < 3) f.superficie([-1, 1], [0, 1], (q, w) => {
    const p = corpo(0.86, w * 0.3);
    return [p[0] * q, p[1], p[2]];
  });
  f.tinta({ ...MADEIRA, cor: '#7d5a36' });
  verdugo(f, corpo, s(24, 14, 8, 5), 0.01, 0.026, s(8, 5, 4, 3));
  const canto = corpo(0, 0);
  f.em([0, canto[1] + 0.005, canto[2] + 0.02], [0, 0, 0], () => f.caixa(canto[0] * 2 + 0.03, 0.05, 0.07, 0.015));
  f.em([0, canto[1] - 0.09, canto[2] + 0.04], [0, 0, 0], () => f.caixa(0.34, 0.2, 0.05, 0.012));
  // quilha e a roda de proa
  f.tinta({ cor: '#5f2119', rug: 0.7 });
  const fio = passos(s(12, 7, 4, 3)).map((t): V3 => [0, corpo(t, 1)[1] - 0.012, corpo(t, 1)[2]]);
  f.varre([...fio, [0, 0.4, 2.06], [0, 0.8, 2.22]], [0, 0.6, -0.8], [[-0.016, -0.026], [0.016, -0.026], [0.016, 0.026], [-0.016, 0.026]], { anel: true, tampas: true });

  // ------------------------------------------------------------ o que vai dentro dele
  if (nivel < 3) {
    const nr = s(8, 5, 4, 3);
    // remos deitados sobre os bancos
    f.tinta(MADEIRA_CLARA);
    for (const [x, z] of [[0.36, 0.05], [-0.4, -0.05]]) {
      f.tubo([[x, 0.312, z - 0.85], [x * 0.7, 0.315, z + 0.95]], 0.018, nr, { tampas: true });
      f.em([x * 0.62, 0.32, z + 1.16], [0, -x * 0.17, 0], () => f.caixa(0.13, 0.016, 0.46, 0.007));
    }
    // isopor com a tampa, galão da gasolina e o rolo de corda na proa
    f.tinta({ cor: '#f4f5f3', rug: 0.92 });
    f.em([0.06, 0.18, 0.5], [0, 0.12, 0], () => {
      f.caixa(0.46, 0.27, 0.32, 0.02, 1);
      f.em([0, 0.155, 0], [0, 0, 0], () => f.caixa(0.49, 0.05, 0.35, 0.015, 1));
    });
    galao(f, [0.26, PISO + 0.02, -1.66], 0.3, '#b3221c');
    rolo(f, nivel, [0, 0.62, 1.84], 0.1);
    cunho(f, nivel, [0, 0.67, 2.0]);
    if (nivel < 2) {
      f.tinta(CORDA);
      f.tubo(linha([[0.04, 0.7, 2.0], [0.3, 0.62, 1.96], [0.44, 0.32, 1.72], [0.43, 0.16, 1.5]], s(12, 7, 3, 1)), 0.01, s(5, 3, 3, 3));
      // boia laranja pendurada do lado
      f.tinta({ cor: '#e8641a', rug: 0.5 });
      f.em([-0.52, 0.24, 0.72], [0, 0, Math.PI / 2], () => f.em([0, 0, 0], [0, 0, 0], () => f.tubo(passos(s(20, 12, 8, 6)).slice(0, -1).map((q): V3 => [0, Math.cos(q * Math.PI * 2) * 0.15, Math.sin(q * Math.PI * 2) * 0.15]), 0.045, s(9, 6, 4, 3), { fecha: true })));
    }
  }

  // ------------------------------------------------------------ motorzinho e o braço
  f.peca = P.motor;
  const [, my, mz] = PINO;
  f.tinta({ cor: '#2a2e33', rug: 0.45 });
  f.em([0, my - 0.03, mz + 0.05], [0, 0, 0], () => f.caixa(0.15, 0.2, 0.06, 0.012));
  if (nivel < 3) for (const q of [-0.05, 0.05]) f.tubo([[q, my - 0.12, mz + 0.05], [q, my - 0.12, mz + 0.2]], 0.01, 5, { tampas: true });
  // bloco, aletas, tanque e a partida de puxar
  f.tinta({ cor: '#3b4147', rug: 0.5, metal: 0.3 });
  f.em([0, my + 0.12, mz - 0.13], [0, 0, 0], () => f.caixa(0.2, 0.16, 0.25, 0.025, s(2, 1, 1, 1)));
  if (nivel < 2) {
    f.tinta(ACO);
    for (let i = 0; i < s(6, 4, 0, 0); i++) f.em([-0.125, my + 0.06 + i * (nivel ? 0.036 : 0.024), mz - 0.15], [0, 0, 0], () => f.caixa(0.09, 0.008, 0.15, 0.002));
  }
  f.tinta({ cor: '#c4201a', rug: 0.24 });
  f.em([0.0, my + 0.29, mz - 0.14], [0, 0, 0], () => f.bola([0, 0, 0], [0.13, 0.095, 0.17], s(18, 12, 8, 6), s(10, 6, 4, 3)));
  if (nivel < 3) {
    f.tinta(PRETO);
    pino(f, [0, my + 0.375, mz - 0.14], [0, my + 0.41, mz - 0.14], [[0, 0.03], [0.8, 0.03], [1, 0.02]], s(10, 7, 5, 4));
    f.tinta({ cor: '#e9e7de', rug: 0.4 });
    pino(f, [0, my + 0.14, mz - 0.25], [0, my + 0.14, mz - 0.31], [[0, 0.085], [0.7, 0.08], [1, 0.05]], s(14, 9, 6, 4));
    f.tinta(ACO);
    pino(f, [0.1, my + 0.1, mz - 0.18], [0.21, my + 0.06, mz - 0.2], [[0, 0.034], [0.2, 0.045], [0.9, 0.045], [1, 0.02]], s(10, 7, 5, 4));
  }
  // coluna até a hélice
  f.tinta({ cor: '#30353a', rug: 0.4 });
  const fundo = my - PERNA;
  f.tubo([[0, my + 0.06, mz - 0.13], [0, fundo, mz - 0.13]], 0.035, s(9, 6, 5, 4));
  if (nivel < 3) f.em([0, fundo + 0.05, mz - 0.19], [0, 0, 0], () => f.caixa(0.1, 0.01, 0.26, 0.003));
  pino(f, [0, fundo - 0.037, mz - 0.02], [0, fundo - 0.037, mz - 0.27], [[0, 0.004], [0.25, 0.036], [0.8, 0.036], [1, 0.026]], s(10, 7, 5, 4));
  // braço de guiar, com o punho do acelerador
  f.tinta({ cor: '#3b4147', rug: 0.5, metal: 0.3 });
  f.tubo(linha([[0, my + 0.1, mz], [0.03, my + 0.11, mz + 0.3], [0.05, my + 0.13, mz + 0.42]], s(6, 4, 2, 1)), 0.014, s(7, 5, 4, 3));
  f.tinta(PRETO);
  pino(f, [0.05, my + 0.13, mz + 0.42], [0.062, my + 0.142, mz + 0.57], [[0, 0.02], [0.9, 0.02], [1, 0.012]], s(10, 7, 5, 4));
  f.peca = P.helice;
  helice(f, nivel, eixoDaHelice(PINO, K, PERNA), 0.1, { cor: '#8b8f92', rug: 0.35, metal: 0.8 });
  f.peca = 0;
  if (nivel < 3) {
    g.tinta({ cor: '#f6efd8', rug: 0.96 });
    nomeNoCasco(g, (t, v) => soma(corpo(t, v), [0.013, 0, 0]), 0.66, 0.92, 0.19, 0.42, 'nomeBarco', s(9, 6, 3, 2));
  }
  return { chapa: f, vidro: nivel < 3 ? g : null };
}

const EIXO = eixoDaHelice(PINO, K, PERNA);
export const BARQUINHO: Ficha & { assento: V3 } = {
  faz,
  raio: 0.12,
  farois: [],
  lanternas: [],
  assento: [-0.2, 0.3, -1.3],
  boca: bocaDe(corpo, 0.01, 0.86),
  mexe(m, e) {
    giraEm(m[P.motor], PINO, [0, 1, 0], e.vira);
    giraEm(m[P.helice], EIXO, [0, 0, 1], e.helice);
    m[P.helice].premultiply(m[P.motor]);
  },
  apoio(m, a) {
    return {
      pes: [[0.17, 0.045 - a.y, 0.5], [-0.05, 0.045 - a.y, 0.46]],
      maos: [doAssento(m[P.motor], [0.06, PINO[1] + 0.15, PINO[2] + 0.5], a), [-0.12, 0.17, 0.38]],
      tronco: 0.1,
    };
  },
};
