import { type V2, type V3, contorno, curva1, lerp, linha, macio, passos } from './conta';
import { CAPRICHO, Forja, type Nivel, type Tinta } from './forja';
import { CHAO, type Ficha, doAssento, giraEm, rodando } from './ficha';
import { cano, estofado, mola, paralamaArco, pino } from './pecas';
import { ACO, BORRACHA, CROMO, ESCURO, PRETO, rodaDeRaios } from './roda';

/**
 * Cinquentinha "Jangada 50": a motoneta de escudo na frente das pernas, desenhada do zero. 1,88 m de
 * comprimento, 1,22 entre os eixos, roda de aro 17.
 */
export const EIXO_F = 0.63;
export const EIXO_T = -0.59;
export const RAIO = 0.28;
/** Eixo do guidão: um ponto dele e a direção (para cima e para trás). */
export const COLUNA = { p: [0, 0.86, 0.3] as V3, d: [0, 0.891, -0.454] as V3 };
/** Peças que se mexem. */
export const P = { guidao: 1, rodaF: 2, rodaT: 3, descanso: 4 };
/** Onde o pezinho dobra. */
export const PEZINHO: V3 = [0.1, 0.235, -0.03];

const TINTA: Tinta = { cor: '#ffffff', rug: 0.18, lataria: 1 };
const CREME: Tinta = { cor: '#e4dcc4', rug: 0.34 };
const ALUM: Tinta = { cor: '#a6a9ab', metal: 0.85, rug: 0.44 };
const FERRO: Tinta = { cor: '#1d1d1f', rug: 0.42 };
const NAPA: Tinta = { cor: '#17181a', rug: 0.58 };
const AMBAR: Tinta = { cor: '#e07a10', rug: 0.12 };

const naColuna = (y: number, frente = 0): number => COLUNA.p[2] + (COLUNA.p[1] - y) * 0.5095 + frente;

export function fazCinquentinha(nivel: Nivel): { chapa: Forja; vidro: Forja | null } {
  const f = new Forja();
  const g = new Forja();
  const perto = nivel < 2;
  f.capricho = g.capricho = CAPRICHO[nivel];
  const s = (a: number, b: number, c: number) => [a, nivel === 1 && a > 12 ? Math.round(a * 0.65) : a, b, c][nivel];

  // ------------------------------------------------------------ quadro, escudo e traseira
  const pescoco = linha([[0, 0.905, 0.277], [0, 0.8, 0.322], [0, 0.68, 0.325], [0, 0.53, 0.262], [0, 0.41, 0.14], [0, 0.375, 0.0], [0, 0.42, -0.12], [0, 0.54, -0.22]], s(22, 12, 6));
  f.tinta(TINTA);
  const oval = passos(s(12, 8, 6)).slice(0, -1).map((t): V2 => [Math.cos(-t * Math.PI * 2) * 0.041, Math.sin(-t * Math.PI * 2) * 0.05]);
  f.varre(pescoco, [0, 0.05, 1], [...oval].reverse(), { anel: true });

  // escudo: duas asas que protegem as pernas
  const Y = [0.3, 0.34, 0.4, 0.5, 0.6, 0.7, 0.79, 0.85, 0.875];
  const larg = (y: number) => curva1(Y, [0.15, 0.222, 0.26, 0.276, 0.268, 0.235, 0.175, 0.105, 0.05], y);
  const fundo = (y: number) => curva1([0.3, 0.4, 0.53, 0.68, 0.8, 0.88], [0.115, 0.175, 0.272, 0.338, 0.336, 0.31], y);
  const asa = (y: number, v: number): V3 => {
    const x = 0.03 + (larg(y) - 0.03) * v;
    return [x, y, fundo(y) + 0.022 * Math.sin(Math.min(1, v * 1.6) * Math.PI) * (1 - v) - 0.085 * v * v - 0.03 * Math.pow(v, 6)];
  };
  f.dosDois(() => {
    const ys = nivel === 3 ? [0.3, 0.4, 0.6, 0.79, 0.875] : perto ? passos(16, 0.3, 0.875) : passos(9, 0.3, 0.875);
    const vs = nivel === 3 ? [0, 1] : perto ? [0, 0.15, 0.35, 0.55, 0.75, 0.9, 1] : [0, 0.35, 0.75, 1];
    const antes = f.pontos;
    f.tinta(CREME);
    f.superficie(ys, vs, asa, { vira: true });
    f.superficie(ys, vs, asa, { afasta: 0.004 });
    f.sombreia((_, n) => (n[2] < 0 ? 0.7 : 1), antes);
    if (nivel < 3) {
      f.tinta({ cor: '#2a2a2b', rug: 0.6 });
      f.tubo(ys.map((y) => asa(y, 1)), 0.0045, perto ? 5 : 3);
    }
  });

  // traseira de chapa, embaixo do banco
  const Z = [-0.79, -0.72, -0.6, -0.48, -0.36, -0.25, -0.16, -0.12, -0.1];
  const cima = (z: number) => curva1(Z, [0.672, 0.7, 0.712, 0.71, 0.705, 0.7, 0.676, 0.63, 0.585], z);
  const baixo = (z: number) => curva1(Z, [0.62, 0.588, 0.578, 0.582, 0.545, 0.455, 0.408, 0.405, 0.42], z);
  const meia = (z: number) => curva1(Z, [0.05, 0.085, 0.108, 0.118, 0.112, 0.098, 0.076, 0.052, 0.0], z);
  const rabo = (z: number, v: number): V3 => {
    const a = v * Math.PI;
    const e = (q: number, n: number) => Math.sign(q) * Math.pow(Math.abs(q), n);
    return [meia(z) * e(Math.sin(a), 0.7), lerp(baixo(z), cima(z), 0.5 + 0.5 * e(Math.cos(a), 0.75)), z];
  };
  f.tinta(TINTA);
  f.dosDois(() => {
    f.superficie(s(18, 10, 5) ? [...passos(s(16, 9, 5), -0.79, -0.13), -0.115, -0.104, -0.1] : [], passos(s(12, 7, 4)), rabo);
    if (nivel === 3) return;
    // tampa lateral, com a caixa de ferramentas
    f.tinta(CREME);
    f.bola([0.092, 0.565, -0.29], [0.032, 0.083, 0.105], s(18, 10, 6), s(8, 5, 4), 0, Math.PI);
    f.tinta(CROMO);
    f.bola([0.124, 0.565, -0.29], [0.004, 0.011, 0.011], 8, 3);
  });
  // ponta de trás fechada
  f.em([0, 0.646, -0.788], [0, Math.PI, 0], () => f.disco(0.045, s(12, 8, 5)));

  // ------------------------------------------------------------ banco e bagageiro
  f.tinta(NAPA);
  const bt = (t: number) => curva1([0, 0.12, 0.45, 0.62, 0.9, 1], [0.742, 0.768, 0.772, 0.788, 0.792, 0.77], t);
  const banco = estofado(f, { z0: 0.0, z1: -0.66, topo: bt, fundo: () => 0.7, meia: (t) => curva1([0, 0.2, 0.5, 1], [0.085, 0.112, 0.132, 0.12], t), n: s(18, 10, 5), m: s(18, 10, 6) });
  if (nivel < 3) {
    f.tinta(CROMO);
    f.dosDois(() => f.tubo(linha([[0.09, 0.712, -0.03], [0.127, 0.712, -0.2], [0.134, 0.712, -0.4], [0.122, 0.712, -0.62]], s(10, 5, 1)), 0.0045, perto ? 5 : 3, { tampas: true }));
    f.tinta({ cor: '#3b3c3f', rug: 0.7 });
    // costuras de um lado ao outro
    if (perto) for (const t of [0.26, 0.36, 0.46, 0.56, 0.7, 0.8]) f.tubo(passos(14, -0.21, 0.21).map((v) => banco(t, v)), 0.0022, 3);
  }
  f.tinta(CROMO);
  const lados = s(7, 5, 3);
  f.tubo(linha([[0.1, 0.72, -0.58], [0.105, 0.735, -0.72], [0.095, 0.742, -0.86], [0.04, 0.744, -0.9], [-0.04, 0.744, -0.9], [-0.095, 0.742, -0.86], [-0.105, 0.735, -0.72], [-0.1, 0.72, -0.58]], s(22, 12, 7)), 0.0085, lados);
  if (nivel < 3) for (const z of [-0.71, -0.78, -0.85]) f.tubo([[-0.1, 0.738, z], [0.1, 0.738, z]], 0.006, perto ? 6 : 4);
  if (nivel < 3) f.dosDois(() => f.tubo([[0.1, 0.735, -0.76], [0.105, 0.6, -0.55]], 0.006, perto ? 6 : 4));

  // ------------------------------------------------------------ para-lama e luzes de trás
  paralamaArco(f, { y: RAIO, z: EIXO_T, raio: 0.318, de: 70, ate: 176, larg: (t) => lerp(0.07, 0.056, t), saia: (t) => lerp(0.05, 0.03, t), tinta: TINTA, n: s(14, 8, 4), m: s(8, 4, 2) });
  f.tinta({ cor: '#a8130d', rug: 0.14 });
  f.em([0, 0.615, -0.832], [0.12, 0, 0], () => f.caixa(0.125, 0.068, 0.07, 0.022, s(3, 1, 1)));
  if (nivel < 3) {
    f.tinta(CROMO);
    f.em([0, 0.615, -0.806], [0.12, 0, 0], () => f.caixa(0.134, 0.077, 0.03, 0.01, 1));
    f.dosDois(() => {
      f.tinta(CROMO);
      f.tubo([[0.05, 0.605, -0.8], [0.125, 0.605, -0.8]], 0.007, 6);
      f.tinta(AMBAR);
      f.bola([0.138, 0.605, -0.8], [0.026, 0.026, 0.03], s(12, 8, 5), s(7, 5, 3));
    });
    f.tinta({ cor: '#ffffff', rug: 0.5 });
    f.adesivo([0, 0.485, -0.917], 0.17, 0.136, [0, 0.18, -0.98], [0, 1, 0], 'placaMoto');
    f.tinta(FERRO);
    f.em([0, 0.485, -0.913], [0.18, 0, 0], () => f.caixa(0.175, 0.141, 0.005, 0.002));
    f.tubo([[0, 0.53, -0.9], [0, 0.56, -0.84]], 0.012, 6);
  }

  // ------------------------------------------------------------ motor
  f.tinta(ALUM);
  f.em([0, 0.315, 0.0], [0, 0, 0], () => f.caixa(0.15, 0.17, 0.3, 0.045, s(3, 1, 1)));
  if (nivel < 3) {
    // tampas redondas dos dois lados
    f.em([0.074, 0.305, 0.06], [0, 0, 0], () => f.torno([[0.078, -0.02], [0.076, 0.012], [0.066, 0.022], [0.03, 0.025], [0, 0.025]], s(22, 12, 6)));
    f.em([0.074, 0.31, -0.085], [0, 0, 0], () => f.torno([[0.058, -0.02], [0.056, 0.006], [0.046, 0.014], [0, 0.016]], s(18, 10, 6)));
    f.em([-0.074, 0.305, 0.045], [0, Math.PI, 0], () => f.torno([[0.084, -0.02], [0.083, 0.014], [0.072, 0.026], [0.04, 0.03], [0, 0.03]], s(22, 12, 6)));
    f.em([-0.074, 0.315, -0.09], [0, Math.PI, 0], () => f.torno([[0.05, -0.02], [0.048, 0.008], [0.036, 0.014], [0, 0.015]], s(16, 8, 6)));
    f.tinta({ cor: '#6d7072', metal: 0.8, rug: 0.5 });
    if (perto) for (const [x, y0, z0, r] of [[0.0985, 0.305, 0.06, 0.071], [-0.1005, 0.305, 0.045, 0.077]]) for (let k = 0; k < 6; k++) f.bola([x * 0.93, y0 + Math.cos(k * 1.047) * r, z0 + Math.sin(k * 1.047) * r], [0.008, 0.005, 0.005], 6, 3);
    // cilindro deitado, com aletas
    f.tinta({ cor: '#8b8e90', metal: 0.8, rug: 0.5 });
    const al: V2[] = [];
    const n = perto ? 7 : 3;
    for (let k = 0; k < n; k++) {
      const x = 0.01 + (k / n) * 0.125;
      al.push([0.042, x], [0.06, x + 0.003], [0.06, x + 0.006], [0.042, x + 0.009]);
    }
    f.em([0, 0.325, 0.13], [-0.1, -Math.PI / 2, 0], () => {
      f.torno([...al, [0.052, 0.137], [0.052, 0.172], [0.04, 0.185], [0, 0.185]], s(16, 8, 6));
    });
    // carburador e filtro
    f.tinta(ALUM);
    f.em([0, 0.41, 0.17], [0, 0, 0], () => f.caixa(0.045, 0.06, 0.06, 0.012));
    f.tinta(FERRO);
    cano(f, [[0, 0.42, 0.14], [0.02, 0.45, 0.08], [0.03, 0.46, -0.04]], 0.018, s(8, 5, 4), s(6, 3, 2));
  }

  // escapamento cromado, do lado direito
  f.tinta(CROMO);
  if (nivel < 3) cano(f, [[-0.02, 0.28, 0.27], [-0.05, 0.225, 0.26], [-0.1, 0.19, 0.16], [-0.118, 0.19, 0.0], [-0.125, 0.205, -0.16]], 0.0145, s(8, 5, 3), s(14, 6, 3));
  pino(f, [-0.126, 0.202, -0.14], [-0.142, 0.285, -0.8], [[0, 0.0145], [0.08, 0.034], [0.14, 0.041], [0.9, 0.043], [0.97, 0.03], [1, 0.03], [1, 0]], s(16, 9, 5));
  if (perto) {
    f.tinta(ESCURO);
    f.em([-0.1422, 0.2855, -0.8015], [0.12, Math.PI, 0], () => f.disco(0.016, 10));
    f.tinta({ cor: '#c4c8ca', metal: 1, rug: 0.2 });
    // protetor de calor furado
    f.em([-0.178, 0.238, -0.42], [0.125, 0.025, 0], () => f.caixa(0.008, 0.05, 0.3, 0.004));
    f.tinta(ESCURO);
    for (let k = 0; k < 6; k++) f.em([-0.1823, 0.238 + (k - 2.5) * 0.0056, -0.42 - (k - 2.5) * 0.044], [0, -Math.PI / 2, 0], () => f.disco(0.01, 8), [1, 1.2, 1]);
  }

  // ------------------------------------------------------------ balança, corrente e amortecedores
  f.dosDois(() => {
    f.tinta(FERRO);
    if (nivel < 3) f.tubo([[0.072, 0.33, -0.12], [0.078, 0.285, -0.6]], 0.015, s(7, 4, 3), { tampas: true });
    f.tinta(CROMO);
    const [a, b]: V3[] = [[0.108, 0.615, -0.5], [0.1, 0.3, -0.585]];
    const m = (t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
    if (nivel === 3) f.tubo([a, b], 0.018, 4);
    else {
      pino(f, m(0), m(0.5), [[0, 0], [0, 0.021], [1, 0.024], [1, 0]], s(14, 8, 5));
      if (perto) {
        f.tinta({ cor: '#b9281d', rug: 0.35 });
        mola(f, m(0.5), m(0.86), 0.0175, 6, 0.0032);
        f.tinta(ACO);
        f.tubo([m(0.45), m(0.95)], 0.008, 6);
      } else f.tubo([m(0.5), m(0.9)], 0.018, 6);
      f.tinta(ALUM);
      pino(f, m(0.86), m(1), [[0, 0], [0, 0.02], [0.6, 0.016], [1, 0.012]], s(12, 6, 5));
    }
  });
  // caixa da corrente, do lado esquerdo
  f.tinta(TINTA);
  const caixa: [number, number, number][] = [[-0.02, 0.375, 0.05], [-0.02, 0.255, 0.05], [0.59, 0.195, 0.075], [0.675, 0.27, 0.07], [0.6, 0.365, 0.075]];
  f.em([0.098, 0, -0.02], [0, Math.PI / 2, 0], () => f.chapa(contorno(caixa, s(5, 2, 1)), 0.03, nivel === 3 ? 0 : 0.008));
  if (perto) f.em([0.099, 0, -0.02], [0, Math.PI / 2, 0], () => f.chapa(contorno([[0.03, 0.345, 0.025], [0.03, 0.283, 0.025], [0.585, 0.232, 0.045], [0.64, 0.275, 0.045], [0.59, 0.33, 0.045]], 4), 0.034, 0.004));

  // ------------------------------------------------------------ pedais, pezinho
  if (nivel < 3) {
    f.tinta(FERRO);
    f.tubo([[-0.24, 0.275, 0.05], [0.24, 0.275, 0.05]], 0.009, s(7, 4, 3), { tampas: true });
    f.dosDois(() => {
      f.tinta(BORRACHA);
      f.em([0.19, 0.281, 0.05], [0, 0, 0], () => f.caixa(0.105, 0.026, 0.044, 0.009, 1));
      // pedaleira do carona
      f.tinta(FERRO);
      f.tubo([[0.08, 0.3, -0.34], [0.13, 0.31, -0.35]], 0.009, 5);
      f.tinta(BORRACHA);
      f.tubo([[0.13, 0.31, -0.35], [0.215, 0.315, -0.355]], 0.014, s(8, 5, 3), { tampas: true });
    });
    f.tinta(CROMO);
    // câmbio de calcanhar, freio de pé e pedal de partida
    cano(f, [[0.118, 0.27, 0.17], [0.112, 0.262, 0.1], [0.108, 0.27, 0.0], [0.115, 0.285, -0.07]], 0.0065, 5, s(8, 4, 2));
    f.tinta(BORRACHA);
    for (const z of [0.17, -0.07]) f.tubo([[0.105, z > 0 ? 0.272 : 0.287, z], [0.16, z > 0 ? 0.272 : 0.287, z]], 0.011, 6, { tampas: true });
    f.tinta(CROMO);
    cano(f, [[-0.1, 0.235, -0.02], [-0.13, 0.24, 0.08], [-0.15, 0.27, 0.16]], 0.0065, 5, s(6, 3, 2));
    f.em([-0.155, 0.275, 0.165], [0.2, 0, 0], () => f.caixa(0.05, 0.008, 0.035, 0.003));
    cano(f, [[-0.09, 0.32, -0.09], [-0.118, 0.33, -0.09], [-0.128, 0.41, -0.15], [-0.128, 0.455, -0.19]], 0.0075, 6, s(8, 4, 2));
    f.tinta(BORRACHA);
    f.tubo([[-0.122, 0.458, -0.192], [-0.185, 0.462, -0.194]], 0.011, 6, { tampas: true });
  }
  f.peca = P.descanso;
  f.tinta(FERRO);
  if (nivel < 3) {
    f.tubo([PEZINHO, [0.165, 0.12, -0.06], [0.215, 0.022, -0.085]], 0.0085, s(7, 4, 3), { tampas: true });
    f.em([0.218, 0.02, -0.086], [0, 0, 0], () => f.caixa(0.045, 0.008, 0.035, 0.003));
  }
  f.peca = 0;

  // ------------------------------------------------------------ rodas
  const roda = (z: number, peca: number) => {
    f.peca = peca;
    f.em([0, RAIO, z], [0, 0, 0], () => rodaDeRaios(f, nivel, { raio: RAIO, largura: 0.062, aro: 0.222, raios: 36, fio: 0.0016, cubo: 0.062, cuboL: 0.12, tambor: true, piso: true }));
    f.peca = 0;
  };
  roda(EIXO_F, P.rodaF);
  roda(EIXO_T, P.rodaT);
  if (nivel < 3) {
    f.tinta(ACO);
    f.tubo([[-0.12, RAIO, EIXO_T], [0.125, RAIO, EIXO_T]], 0.009, 6, { tampas: true });
  }

  // ------------------------------------------------------------ garfo e guidão (viram juntos)
  f.peca = g.peca = P.guidao;
  f.dosDois(() => {
    const topo: V3 = [0.072, 0.7, naColuna(0.7, 0.04)];
    const meio: V3 = [0.072, 0.46, naColuna(0.46, 0.037)];
    const pe: V3 = [0.072, 0.262, 0.638];
    f.tinta(TINTA);
    pino(f, topo, meio, [[0, 0], [0, 0.024], [0.06, 0.028], [0.94, 0.028], [1, 0.024], [1, 0]], s(12, 7, 4));
    f.tinta(ALUM);
    pino(f, meio, pe, [[0, 0.02], [0.75, 0.0215], [0.82, 0.026], [1, 0.024], [1, 0]], s(12, 7, 4));
  });
  f.tinta(TINTA);
  f.em([0, 0.672, naColuna(0.672, 0.02)], [-0.47, 0, 0], () => f.caixa(0.175, 0.06, 0.085, 0.025, s(2, 1, 1)));
  f.tubo([[0, 0.9, naColuna(0.9)], [0, 0.67, naColuna(0.67)]], 0.036, s(12, 7, 4));
  if (nivel < 3) {
    f.tinta(ACO);
    f.tubo([[-0.095, RAIO, EIXO_F], [0.095, RAIO, EIXO_F]], 0.009, 6, { tampas: true });
  }
  paralamaArco(f, { y: RAIO, z: EIXO_F, raio: 0.309, de: 26, ate: 196, larg: (t) => lerp(0.05, 0.062, Math.min(1, t * 2)), saia: (t) => 0.03 + 0.055 * macio(0, 0.55, t), tinta: TINTA, n: s(20, 11, 6), m: s(8, 4, 2) });

  // carenagem do guidão com o farol redondo
  const zc = naColuna(0.965);
  f.tinta(TINTA);
  const farol: V3 = [0, 0.962, 0.335];
  f.em(farol, [0.06, -Math.PI / 2, 0], () => {
    f.torno(perto ? [[0, -0.205], [0.034, -0.2], [0.058, -0.17], [0.073, -0.11], [0.083, -0.05], [0.087, 0]] : [[0, -0.2], [0.073, -0.11], [0.087, 0]], s(24, 12, 7));
  });
  f.dosDois(() => {
    pino(f, [0.03, 0.965, zc + 0.005], [0.185, 0.99, zc - 0.055], [[0, 0.05], [0.45, 0.036], [0.92, 0.024], [1, 0.02], [1, 0]], s(12, 7, 4));
    f.tinta(BORRACHA);
    pino(f, [0.185, 0.99, zc - 0.055], [0.322, 0.985, zc - 0.095], [[0, 0], [0, 0.023], [0.05, 0.023], [0.07, 0.0165], [0.94, 0.0175], [0.96, 0.02], [1, 0.018], [1, 0]], s(10, 6, 4));
    if (nivel === 3) return;
    // retrovisores
    f.tinta(CROMO);
    cano(f, [[0.15, 1.0, zc - 0.03], [0.165, 1.08, zc - 0.02], [0.235, 1.17, zc - 0.03]], 0.0048, s(6, 4, 3), s(8, 4, 2));
    f.em([0.25, 1.195, zc - 0.032], [0.05, Math.PI + 0.12, 0], () => {
      f.disco(0.052, s(16, 10, 6));
      f.em([0, 0, 0], [0, 0, 0], () => {
        f.tinta({ cor: '#cfd9de', metal: 1, rug: 0.03 });
        f.em([0, 0, 0.0015], [0, 0, 0], () => f.disco(0.047, s(16, 10, 6)));
        f.tinta(PRETO);
        f.em([0, 0, -0.0005], [0, Math.PI, 0], () => f.disco(0.053, s(16, 10, 6), undefined, 0.022));
      });
    });
    // setas
    f.tinta(CROMO);
    f.tubo([[0.06, 0.915, 0.295], [0.105, 0.912, 0.295]], 0.007, 5);
    f.tinta(AMBAR);
    f.bola([0.118, 0.912, 0.297], [0.026, 0.026, 0.03], s(12, 8, 5), s(7, 5, 3));
  });
  f.tinta(CROMO);
  f.em(farol, [0.06, -Math.PI / 2, 0], () => f.torno([[0.0875, -0.012], [0.089, 0.004], [0.083, 0.012], [0.077, 0.004]], s(24, 12, 7)));
  f.tinta({ cor: '#ffffff', metal: 0.5, rug: 0.16 });
  f.em([0, 0.962, 0.338], [0.06, 0, 0], () => f.disco(0.078, s(22, 12, 7), 'farol'));
  if (nivel < 3) {
    // painel, tampa e chave
    f.tinta(FERRO);
    f.em([0, 1.028, 0.205], [-0.62, 0, 0], () => f.caixa(0.135, 0.02, 0.09, 0.009, 1));
    f.tinta({ cor: '#ffffff', rug: 0.3 });
    f.adesivo([0, 1.0372, 0.198], 0.12, 0.075, [0, 0.813, -0.581], [0, 0.581, 0.813], 'painelMoto');
    // manete do freio e cabos
    f.tinta(ALUM);
    cano(f, [[-0.175, 0.995, zc - 0.025], [-0.205, 0.99, zc + 0.012], [-0.27, 0.982, zc - 0.012], [-0.315, 0.975, zc - 0.04]], 0.006, s(6, 4, 3), s(8, 4, 2));
    f.tinta(FERRO);
    if (perto) {
      cano(f, [[-0.17, 0.985, zc], [-0.12, 0.9, 0.36], [-0.085, 0.72, 0.42], [-0.09, 0.45, 0.545], [-0.075, 0.33, 0.6]], 0.0038, 4, 12);
      cano(f, [[0.17, 0.985, zc], [0.11, 0.92, 0.33], [0.05, 0.8, 0.39], [0.03, 0.7, 0.42]], 0.0038, 4, 8);
    }
  }
  if (perto) {
    g.tinta({ cor: '#dfe8ea', rug: 0.03 }, 0.08);
    g.em([0, 0.962, 0.341], [0.06, 0, 0], () => g.disco(0.079, 20, undefined, 0.02));
  }
  f.peca = g.peca = 0;

  // ------------------------------------------------------------ letreiros, claridade e sombra
  f.sombreia((p, n, pc) => (pc === P.guidao && p[1] > 0.6 ? 1 : 1 - 0.4 * macio(0.45, 0.1, p[1]) * macio(0.8, -0.2, n[1])), 0);
  if (nivel === 3) return { chapa: f, vidro: null };
  // embaixo do banco e atrás do escudo chega menos luz
  f.sombreia((p) => 1 - 0.45 * macio(0.16, 0.05, Math.abs(p[0])) * macio(-0.45, -0.1, p[2]) * macio(0.35, 0.15, p[2]) * macio(0.66, 0.5, p[1]), 0);
  if (perto) {
    g.tinta({ cor: '#ffffff', rug: 0.4 }, 1);
    // letreiro nos dois lados da traseira
    for (const l of [1, -1]) g.adesivo([l * 0.1215, 0.655, -0.5], 0.17, 0.0425, [l, 0.12, 0], [0, 1, 0], 'letreiroMoto');
    g.tinta({ cor: '#7a1414', rug: 0.4 }, 1);
    for (const l of [1, -1]) g.adesivo([l * 0.1262, 0.578, -0.29], 0.05, 0.05, [l, 0, 0], [0, 1, 0], 'emblema');
  }
  g.tinta({ cor: '#000000', rug: 1 }, 0.62);
  g.peca = CHAO;
  g.adesivo([0, 0.018, 0.0], 0.75, 2.15, [0, 1, 0], [0, 0, 1], 'sombra');
  return { chapa: f, vidro: g };
}

export const CINQUENTINHA: Ficha = {
  faz: fazCinquentinha,
  raio: RAIO,
  farois: [{ p: [0, 0.962, 0.343], r: [0.077, 0.077], peca: P.guidao }],
  lanternas: [{ p: [0, 0.611, -0.869], r: [0.056, 0.027] }],
  mexe(m, e) {
    giraEm(m[P.guidao], COLUNA.p, COLUNA.d, -e.vira);
    rodando(m[P.rodaF], [0, RAIO, EIXO_F], e.roda, m[P.guidao]);
    rodando(m[P.rodaT], [0, RAIO, EIXO_T], e.roda);
    giraEm(m[P.descanso], PEZINHO, [1, 0, 0], 1.3 * (1 - e.parado));
    giraEm(m[CHAO], [0, 0, 0], [0, 0, 1], -e.tomba);
  },
  apoio(m, a) {
    const mao = (x: number) => doAssento(m[P.guidao], [x, 1.005, naColuna(0.965) - 0.075], a);
    const pe = (x: number): V3 => [x, 0.296 - a.y, 0.05 - a.z];
    return { pes: [pe(0.185), pe(-0.185)], maos: [mao(0.25), mao(-0.25)], tronco: 0.12 };
  },
};
