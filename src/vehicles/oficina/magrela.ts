import { type V2, type V3, contorno, lerp, linha, macio } from './conta';
import { CAPRICHO, Forja, type Nivel, type Tinta } from './forja';
import { CHAO, type Ficha, doAssento, giraEm, rodando } from './ficha';
import { cano, estofado, mola, paralamaArco } from './pecas';
import { ACO, BORRACHA, CROMO, FITA, PRETO, rodaDeRaios } from './roda';

/**
 * Magrela: a bicicleta de trabalhador, com o cano curvo embaixo do quadro, paralama, bagageiro e
 * selim de mola, desenhada do zero. Aro 26, 1,08 m entre os eixos.
 */
export const EIXO_F = 0.565;
export const EIXO_T = -0.515;
export const RAIO = 0.335;
export const COLUNA = { p: [0, 0.72, 0.385] as V3, d: [0, 0.9418, -0.3363] as V3 };
/** Eixo do pedal (y, z), tamanho do braço e a distância do meio até o pedal. */
export const MOVIMENTO = { y: 0.29, z: -0.085, braco: 0.15, lado: 0.13 };
export const PEZINHO: V3 = [0.05, 0.3, -0.42];
export const P = { guidao: 1, rodaF: 2, rodaT: 3, pedivela: 4, pedalE: 5, pedalD: 6, descanso: 7 };

/** Regulagem do guidão, para a mão alcançar bem. */
const ALTO = 0.035;
const PERTO = -0.02;
/** Regulagem do selim (desce pelo cano), para o pé alcançar o pedal embaixo. */
const SELIM: V3 = [0, -0.065, 0.0191];

const TINTA: Tinta = { cor: '#ffffff', rug: 0.2, lataria: 1 };
const BRANCO: Tinta = { cor: '#e9e6dc', rug: 0.3 };
const COURO: Tinta = { cor: '#2a1a12', rug: 0.5 };

const naColuna = (y: number): number => COLUNA.p[2] + (COLUNA.p[1] - y) * 0.357;

export function fazMagrela(nivel: Nivel): { chapa: Forja; vidro: Forja | null } {
  const f = new Forja();
  const g = new Forja();
  const perto = nivel < 2;
  f.capricho = g.capricho = CAPRICHO[nivel];
  const s = (a: number, b: number, c: number) => [a, nivel === 1 && a > 12 ? Math.round(a * 0.65) : a, b, c][nivel];
  const l = s(9, 6, 3);
  const { y: my, z: mz } = MOVIMENTO;

  // ------------------------------------------------------------ quadro
  const selim: V3 = [0, 0.8, -0.235];
  f.tinta(TINTA);
  f.tubo([[0, my, mz], selim], 0.0152, l);
  f.tubo([[0, 0.835, naColuna(0.835) - 0.012], [0, 0.785, -0.231]], 0.0142, l);
  f.tubo([[0, 0.738, naColuna(0.738) - 0.012], [0, my, mz]], 0.0152, l);
  // o cano curvo
  cano(f, [[0, 0.8, naColuna(0.8) - 0.01], [0, 0.668, 0.215], [0, 0.6, 0.065], [0, 0.632, -0.09], [0, 0.752, -0.22]], 0.0125, l, s(16, 8, 4));
  f.tubo([[0, 0.862, naColuna(0.862)], [0, 0.7, naColuna(0.7)]], 0.0185, s(12, 7, 4), { tampas: true });
  f.dosDois(() => {
    cano(f, [[0.02, my, mz - 0.01], [0.032, my + 0.008, mz - 0.1], [0.058, RAIO, EIXO_T]], 0.009, s(7, 4, 3), s(6, 3, 1));
    cano(f, [[0.012, 0.782, -0.24], [0.034, 0.7, -0.285], [0.058, RAIO, EIXO_T]], 0.0075, s(7, 4, 3), s(6, 3, 1));
  });
  if (nivel < 3) {
    f.em([0, my, mz], [0, 0, 0], () => f.torno([[0, -0.037], [0.021, -0.037], [0.021, 0.037], [0, 0.037]], s(14, 8, 5)));
    // faixas brancas e emendas
    f.tinta(BRANCO);
    const eixo = (t: number): V3 => [0, lerp(my, selim[1], t), lerp(mz, selim[2], t)];
    f.tubo([eixo(0.55), eixo(0.72)], 0.0157, l);
    const baixo = (t: number): V3 => [0, lerp(0.738, my, t), lerp(naColuna(0.738) - 0.012, mz, t)];
    f.tubo([baixo(0.2), baixo(0.62)], 0.0157, l);
    f.tinta(CROMO);
    f.tubo([[0, 0.79, -0.232], [0, 0.812, -0.2385]], 0.0185, s(10, 6, 4), { tampas: true });
    for (const y of [0.862, 0.7]) f.tubo([[0, y - 0.008, naColuna(y - 0.008)], [0, y + 0.008, naColuna(y + 0.008)]], 0.022, s(12, 7, 4), { tampas: true });
  }

  // ------------------------------------------------------------ selim de mola
  f.tinta(CROMO);
  f.tubo([[0, 0.79, -0.232], [0, 0.945 + SELIM[1], -0.2775 + SELIM[2]]], 0.0125, s(8, 5, 3));
  f.tinta(COURO);
  f.em(SELIM, [0, 0, 0], () => estofado(f, {
    z0: -0.115, z1: -0.405,
    topo: (t) => 1.0 + 0.012 * macio(0.45, 1, t) - 0.008 * macio(0.2, 0, t),
    fundo: (t) => lerp(0.968, 0.955, t),
    meia: (t) => lerp(0.021, 0.105, macio(0.15, 0.85, t)),
    n: s(16, 9, 5), m: s(16, 9, 5),
  }));
  if (nivel < 3) f.em(SELIM, [0, 0, 0], () => {
    f.tinta(CROMO);
    f.dosDois(() => {
      if (perto) mola(f, [0.062, 0.9, -0.36], [0.062, 0.962, -0.37], 0.0165, 4, 0.0027);
      else f.tubo([[0.062, 0.9, -0.36], [0.062, 0.962, -0.37]], 0.016, 6);
      cano(f, [[0.062, 0.902, -0.36], [0.03, 0.912, -0.31], [0.014, 0.945, -0.2], [0.008, 0.968, -0.135]], 0.0036, s(5, 3, 3), s(8, 4, 2));
    });
    f.em([0, 0.935, -0.274], [0.28, 0, 0], () => f.caixa(0.045, 0.026, 0.035, 0.006));
  });

  // ------------------------------------------------------------ para-lamas e bagageiro
  paralamaArco(f, { y: RAIO, z: EIXO_T, raio: 0.36, de: 22, ate: 186, larg: () => 0.029, saia: () => 0.013, tinta: TINTA, n: s(24, 13, 7), m: s(6, 3, 2) });
  if (nivel < 3) {
    // rabo branco com o olho de gato
    paralamaArco(f, { y: RAIO, z: EIXO_T, raio: 0.3612, de: 160, ate: 186, larg: () => 0.0295, saia: () => 0.013, tinta: BRANCO, n: s(6, 3, 2), m: s(6, 3, 2), dentro: false });
    f.tinta({ cor: '#b0140e', rug: 0.12 });
    f.em([0, RAIO + 0.215, EIXO_T - 0.295], [-0.63, Math.PI, 0], () => f.disco(0.021, s(14, 8, 6), undefined, 0.008));
  }
  f.tinta(CROMO);
  const bag: V3[] = [[0.02, 0.728, -0.245], [0.055, 0.728, -0.32], [0.062, 0.728, -0.45], [0.062, 0.728, -0.62], [0.05, 0.728, -0.7], [0, 0.728, -0.715]];
  f.tubo(linha([...bag, ...bag.slice(0, -1).reverse().map(([x, y, z]) => [-x, y, z] as V3)], s(24, 12, 8)), 0.0055, s(6, 4, 3));
  if (nivel < 3) {
    for (const z of [-0.36, -0.46, -0.56, -0.66]) f.tubo([[-0.06, 0.728, z], [0.06, 0.728, z]], 0.0042, s(5, 4, 3));
    f.dosDois(() => f.tubo([[0.062, 0.726, -0.6], [0.064, RAIO + 0.012, EIXO_T - 0.008]], 0.0045, s(6, 4, 3)));
    // prendedor de mola
    f.tinta(ACO);
    f.tubo(linha([[0.045, 0.736, -0.33], [0.045, 0.744, -0.52], [0, 0.746, -0.6], [-0.045, 0.744, -0.52], [-0.045, 0.736, -0.33]], s(12, 6, 3)), 0.0034, s(5, 3, 3));
  }

  // ------------------------------------------------------------ corrente (lado direito) e capa
  f.tinta({ cor: '#39342d', metal: 0.7, rug: 0.6 });
  const X = -0.05;
  if (nivel < 3) {
    for (const k of [1, -1]) f.em([X, (my + RAIO) / 2 + k * 0.062, (mz + EIXO_T) / 2], [0, 0, 0], () => f.tubo([[0, k * 0.028 + (my - RAIO) / 2, (mz - EIXO_T) / 2 + 0.02], [0, -k * 0.026 + (RAIO - my) / 2, (EIXO_T - mz) / 2]], 0.0042, 4));
  }
  f.tinta(TINTA);
  // (no plano do desenho, x é para trás)
  const capa: V2[] = contorno([[-0.045, my + 0.03, 0.02], [-0.02, my + 0.108, 0.05], [0.06, my + 0.122, 0.05], [0.41, RAIO + 0.052, 0.02], [0.435, RAIO + 0.02, 0.012], [0.4, RAIO + 0.014, 0.01], [0.1, my + 0.078, 0.06], [0.0, my + 0.03, 0.02]], s(4, 2, 1));
  f.em([X - 0.014, 0, mz], [0, Math.PI / 2, 0], () => f.chapa(capa, 0.006, perto ? 0.002 : 0));

  // ------------------------------------------------------------ rodas
  const roda = (z: number, peca: number) => {
    f.peca = peca;
    f.em([0, RAIO, z], [0, 0, 0], () => rodaDeRaios(f, nivel, { raio: RAIO, largura: 0.04, aro: 0.298, raios: 36, fio: 0.0013, cubo: 0.027, cuboL: 0.075 }));
    if (peca === P.rodaT && nivel < 3) {
      f.tinta(ACO);
      f.em([X, RAIO, z], [0, Math.PI, 0], () => f.torno([[0, 0.004], [0.036, 0.003], [0.036, -0.003], [0, -0.004]].reverse() as V2[], s(16, 9, 6)));
    }
    f.peca = 0;
  };
  roda(EIXO_F, P.rodaF);
  roda(EIXO_T, P.rodaT);
  if (nivel < 3) {
    f.tinta(ACO);
    f.tubo([[-0.072, RAIO, EIXO_T], [0.072, RAIO, EIXO_T]], 0.0055, 6, { tampas: true });
  }

  // ------------------------------------------------------------ pedivela e pedais
  f.peca = P.pedivela;
  f.tinta(CROMO);
  const { braco, lado } = MOVIMENTO;
  f.tubo([[-0.07, my, mz], [0.07, my, mz]], 0.009, s(8, 5, 3), { tampas: true });
  f.tubo([[0.068, my, mz], [0.082, my - braco, mz]], 0.0085, s(7, 4, 3), { tampas: true });
  f.tubo([[-0.068, my, mz], [-0.082, my + braco, mz]], 0.0085, s(7, 4, 3), { tampas: true });
  // coroa vazada
  f.em([X, my, mz], [0, 0, 0], () => {
    const n = s(28, 14, 8);
    f.torno([[0.093, -0.0025], [0.093, 0.0025], [0.078, 0.0025], [0.078, -0.0025]], n);
    f.torno([[0.078, -0.0025], [0.093, -0.0025]], n);
    if (nivel === 3) return;
    f.torno([[0, -0.003], [0.03, -0.003], [0.03, 0.003], [0, 0.003]], s(12, 8, 6));
    for (let k = 0; k < 5; k++) f.em([0, 0, 0], [(k * Math.PI * 2) / 5, 0, 0], () => f.em([0, 0.053, 0], [0, 0, 0], () => f.caixa(0.005, 0.056, 0.014, 0.001)));
  });
  for (const k of [1, -1]) {
    f.peca = k > 0 ? P.pedalE : P.pedalD;
    f.em([k * lado, my - k * braco, mz], [0, 0, 0], () => {
      f.tinta(PRETO);
      f.caixa(0.085, 0.022, 0.062, 0.005);
      if (nivel === 3) return;
      f.tinta({ cor: '#e8790f', rug: 0.15 });
      for (const q of [1, -1]) f.em([0, 0, q * 0.0315], [0, 0, 0], () => f.caixa(0.05, 0.013, 0.003, 0.001));
    });
  }
  f.peca = P.descanso;
  f.tinta(CROMO);
  if (nivel < 3) f.tubo([PEZINHO, [0.09, 0.16, -0.44], [0.135, 0.02, -0.46]], 0.0065, s(6, 4, 3), { tampas: true });

  // ------------------------------------------------------------ garfo e guidão (viram juntos)
  f.peca = g.peca = P.guidao;
  f.tinta(TINTA);
  const cr = 0.692;
  f.dosDois(() => {
    cano(f, [[0.0, cr, naColuna(cr) + 0.002], [0.034, cr - 0.004, naColuna(cr) + 0.003], [0.043, cr - 0.05, naColuna(cr - 0.05) + 0.004], [0.047, 0.48, naColuna(0.48) + 0.012], [0.05, RAIO, EIXO_F]], 0.0105, s(8, 5, 3), s(14, 7, 4));
    f.tinta(CROMO);
    if (nivel < 3) f.tubo([[0.032, 0.52, 0.86 - 0.175], [0.054, RAIO, EIXO_F]], 0.0028, 4);
  });
  if (nivel < 3) {
    f.tinta(ACO);
    f.tubo([[-0.062, RAIO, EIXO_F], [0.062, RAIO, EIXO_F]], 0.0055, 6, { tampas: true });
  }
  paralamaArco(f, { y: RAIO, z: EIXO_F, raio: 0.36, de: 48, ate: 172, larg: () => 0.029, saia: () => 0.013, tinta: TINTA, n: s(20, 11, 6), m: s(6, 3, 2) });
  f.tinta(CROMO);
  f.tubo([[0, 0.86, naColuna(0.86)], [0, 0.972 + ALTO, naColuna(0.972 + ALTO)]], 0.0115, s(8, 5, 3), { tampas: true });
  f.tubo([[0, 0.962 + ALTO, naColuna(0.962 + ALTO) - 0.004], [0, 0.98 + ALTO, 0.342 + PERTO]], 0.011, s(8, 5, 3), { tampas: true });
  const braço: V3[] = [[0, 0.982, 0.342], [0.05, 0.985, 0.343], [0.12, 1.022, 0.35], [0.2, 1.052, 0.325], [0.262, 1.055, 0.26], [0.285, 1.045, 0.18], [0.292, 1.035, 0.1]];
  f.em([0, ALTO, PERTO], [0, 0, 0], () => f.dosDois(() => {
    f.tinta(CROMO);
    f.tubo(linha(braço, s(18, 9, 5)), 0.0108, s(8, 5, 3));
    f.tinta(BORRACHA);
    f.tubo([[0.2845, 1.0475, 0.2], [0.289, 1.0402, 0.145], [0.292, 1.034, 0.09]], 0.0165, s(10, 6, 4), { tampas: true });
    if (nivel === 3) return;
    // manete, cabo e fita colorida na ponta do punho
    f.tinta(CROMO);
    cano(f, [[0.274, 1.046, 0.236], [0.275, 1.022, 0.235], [0.284, 1.006, 0.17], [0.29, 0.998, 0.1]], 0.0052, s(5, 4, 3), s(7, 3, 2));
    f.tinta(PRETO);
    cano(f, [[0.27, 1.03, 0.25], [0.2, 1.02, 0.36], [0.09, 0.96, 0.42], [0.015, 0.8, 0.4], [0.012, 0.705, 0.41]], 0.0028, s(4, 3, 3), s(12, 6, 3));
    if (perto) {
      f.tinta(FITA);
      for (let k = 0; k < 5; k++) cano(f, [[0.292, 1.034, 0.092], [0.294 + (k - 2) * 0.004, 1.02, 0.06], [0.295 + (k - 2) * 0.012, 0.95 + (k % 2) * 0.02, 0.045 - k * 0.004]], 0.0016, 3, 4);
    }
  }));
  if (nivel < 3) {
    // freio de sapata e campainha
    f.tinta(CROMO);
    f.dosDois(() => {
      cano(f, [[0.0, 0.708, 0.418], [0.03, 0.7, 0.425], [0.036, 0.66, 0.435]], 0.0055, s(5, 4, 3), s(6, 3, 2));
      f.tinta(BORRACHA);
      f.em([0.028, 0.652, 0.442], [0.3, 0, 0], () => f.caixa(0.01, 0.012, 0.045, 0.002));
      f.tinta(CROMO);
    });
    f.bola([0.13, 1.052 + ALTO, 0.345 + PERTO], [0.026, 0.019, 0.026], s(14, 8, 5), s(6, 4, 3), 0, Math.PI / 2);
    f.tinta(PRETO);
    f.em([0.13, 1.045 + ALTO, 0.346 + PERTO], [0, 0, 0], () => f.caixa(0.04, 0.012, 0.03, 0.004));
  }
  f.peca = g.peca = 0;

  f.sombreia((p, n) => 1 - 0.3 * macio(0.4, 0.05, p[1]) * macio(0.8, -0.2, n[1]), 0);
  if (nivel === 3) return { chapa: f, vidro: null };
  if (perto) {
    // nome no cano de baixo, dos dois lados
    const [a, b]: V3[] = [[0, 0.738, naColuna(0.738) - 0.012], [0, my, mz]];
    const c: V3 = [0, lerp(a[1], b[1], 0.41), lerp(a[2], b[2], 0.41)];
    const d: V3 = [0, a[1] - b[1], a[2] - b[2]];
    g.tinta({ cor: '#14408a', rug: 0.35 }, 1);
    for (const q of [1, -1]) g.adesivo([q * 0.0164, c[1], c[2]], 0.2, 0.024, [q, 0, 0], [0, -d[2], d[1]], 'letreiroBici');
  }
  g.tinta({ cor: '#000000', rug: 1 }, 0.45);
  g.peca = CHAO;
  g.adesivo([0, 0.018, 0.02], 0.5, 1.95, [0, 1, 0], [0, 0, 1], 'sombra');
  return { chapa: f, vidro: g };
}

export const MAGRELA: Ficha = {
  faz: fazMagrela,
  raio: RAIO,
  farois: [],
  lanternas: [],
  mexe(m, e) {
    giraEm(m[P.guidao], COLUNA.p, COLUNA.d, -e.vira);
    rodando(m[P.rodaF], [0, RAIO, EIXO_F], e.roda, m[P.guidao]);
    rodando(m[P.rodaT], [0, RAIO, EIXO_T], e.roda);
    const { y, z, braco } = MOVIMENTO;
    rodando(m[P.pedivela], [0, y, z], e.pedal);
    // o pedal vai junto com o braço, mas fica sempre deitado
    const [dy, dz] = [braco * (1 - Math.cos(e.pedal)), -braco * Math.sin(e.pedal)];
    m[P.pedalE].makeTranslation(0, dy, dz);
    m[P.pedalD].makeTranslation(0, -dy, -dz);
    giraEm(m[P.descanso], PEZINHO, [1, 0, 0], 1.35 * (1 - e.parado));
    giraEm(m[CHAO], [0, 0, 0], [0, 0, 1], -e.tomba);
  },
  apoio(m, a) {
    const { y, z, braco, lado } = MOVIMENTO;
    const mao = (x: number) => doAssento(m[P.guidao], [x, 1.062 + ALTO, 0.145 + PERTO], a);
    return {
      pes: [doAssento(m[P.pedalE], [lado, y - braco + 0.012, z], a), doAssento(m[P.pedalD], [-lado, y + braco + 0.012, z], a)],
      maos: [mao(0.288), mao(-0.288)],
      tronco: 0.27,
    };
  },
};
