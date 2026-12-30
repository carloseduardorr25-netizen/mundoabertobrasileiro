import { cor, mancha, mistura, vai, type Cor, type Mancha, type P3 } from './forma';
import type { Parte, Pelo, Quatro } from './quatro';

/** Medidas (em metros) e pelos dos bichos de quatro patas. */

const CACHORRO: Quatro = {
  corpo: [[-0.36, 0.475, 0.045, 0.05, 0.05], [-0.3, 0.475, 0.082, 0.065, 0.085], [-0.18, 0.475, 0.086, 0.066, 0.075], [-0.04, 0.462, 0.09, 0.07, 0.088], [0.1, 0.45, 0.1, 0.082, 0.122], [0.22, 0.455, 0.098, 0.085, 0.13], [0.3, 0.47, 0.076, 0.08, 0.1], [0.345, 0.48, 0.045, 0.055, 0.06]],
  pescoco: [[0.22, 0.49, 0.074, 0.085], [0.3, 0.565, 0.062, 0.07], [0.36, 0.63, 0.056, 0.06], [0.4, 0.675, 0.052, 0.052]],
  cabeca: [[0.37, 0.69, 0.042, 0.042, 0.045], [0.415, 0.705, 0.064, 0.054, 0.056], [0.465, 0.703, 0.064, 0.05, 0.056], [0.51, 0.688, 0.044, 0.036, 0.04], [0.545, 0.676, 0.033, 0.026, 0.026], [0.6, 0.668, 0.028, 0.023, 0.021], [0.632, 0.668, 0.019, 0.017, 0.014]],
  queixo: [[0.47, 0.652, 0.034, 0.02], [0.53, 0.645, 0.026, 0.014], [0.595, 0.642, 0.018, 0.009]],
  orelha: { p: [0.042, 0.745, 0.415], ponta: [0.028, 0.05, 0.0], larg: 0.032, cai: [0.058, 0.03, 0.04] },
  olho: [0.046, 0.714, 0.499, 0.0105],
  frente: { x: 0.066, alto: [0.44, 0.215], joelho: [0.295, 0.17], canela: [0.15, 0.2], pe: [0.03, 0.2], r: [0.062, 0.034, 0.021, 0.0205] },
  tras: { x: 0.064, alto: [0.46, -0.255], joelho: [0.3, -0.18], canela: [0.165, -0.33], pe: [0.03, -0.295], r: [0.078, 0.042, 0.02, 0.0195] },
  pata: { comp: 0.08, larg: 0.029, alto: 0.036 },
  rabo: [[-0.36, 0.5, 0.021], [-0.425, 0.55, 0.019], [-0.46, 0.62, 0.017], [-0.45, 0.69, 0.014], [-0.41, 0.735, 0.007]],
  deitado: 0.315,
  passo: { anda: 0.62, trota: 0.95, corre: 1.75, alto: 0.07 },
};

const GATO: Quatro = {
  corpo: [[-0.2, 0.225, 0.026, 0.03, 0.03], [-0.165, 0.23, 0.047, 0.04, 0.05], [-0.09, 0.23, 0.05, 0.04, 0.052], [0, 0.222, 0.052, 0.038, 0.055], [0.08, 0.22, 0.05, 0.042, 0.055], [0.14, 0.225, 0.042, 0.042, 0.05], [0.175, 0.232, 0.026, 0.03, 0.034]],
  pescoco: [[0.13, 0.24, 0.036, 0.042], [0.165, 0.268, 0.031, 0.034], [0.19, 0.29, 0.03, 0.03]],
  cabeca: [[0.175, 0.302, 0.026, 0.026, 0.026], [0.195, 0.312, 0.044, 0.037, 0.034], [0.222, 0.313, 0.049, 0.036, 0.037], [0.242, 0.306, 0.04, 0.03, 0.03], [0.253, 0.297, 0.025, 0.016, 0.015], [0.262, 0.297, 0.013, 0.009, 0.01]],
  queixo: [[0.225, 0.28, 0.024, 0.013], [0.247, 0.279, 0.016, 0.009], [0.255, 0.281, 0.01, 0.006]],
  nariz: 0,
  orelha: { p: [0.028, 0.335, 0.205], ponta: [0.012, 0.048, 0.004], larg: 0.021 },
  olho: [0.0235, 0.316, 0.2445, 0.0095],
  frente: { x: 0.032, alto: [0.215, 0.115], joelho: [0.14, 0.09], canela: [0.07, 0.108], pe: [0.016, 0.108], r: [0.03, 0.0175, 0.0125, 0.0125] },
  tras: { x: 0.034, alto: [0.225, -0.13], joelho: [0.145, -0.09], canela: [0.075, -0.17], pe: [0.016, -0.15], r: [0.04, 0.023, 0.0125, 0.012] },
  pata: { comp: 0.042, larg: 0.0165, alto: 0.02 },
  rabo: [[-0.195, 0.24, 0.0115], [-0.26, 0.25, 0.011], [-0.315, 0.28, 0.0105], [-0.345, 0.33, 0.01], [-0.345, 0.385, 0.006]],
  deitado: 0.145,
  passo: { anda: 0.32, trota: 0.52, corre: 1.15, alto: 0.035 },
};

const VACA: Quatro = {
  corpo: [[-0.88, 1.12, 0.12, 0.13, 0.16], [-0.78, 1.13, 0.225, 0.17, 0.26], [-0.52, 1.1, 0.27, 0.2, 0.38], [-0.15, 1.05, 0.3, 0.22, 0.42], [0.2, 1.05, 0.28, 0.23, 0.4], [0.48, 1.08, 0.22, 0.22, 0.36], [0.64, 1.1, 0.16, 0.18, 0.27], [0.72, 1.11, 0.09, 0.1, 0.13]],
  pescoco: [[0.48, 1.14, 0.17, 0.22], [0.74, 1.24, 0.125, 0.18], [0.92, 1.31, 0.105, 0.14], [1.03, 1.36, 0.095, 0.11]],
  cabeca: [[0.98, 1.4, 0.075, 0.07, 0.08], [1.06, 1.41, 0.115, 0.085, 0.11], [1.16, 1.375, 0.112, 0.08, 0.115], [1.28, 1.3, 0.085, 0.065, 0.085], [1.4, 1.22, 0.074, 0.06, 0.068], [1.47, 1.18, 0.076, 0.055, 0.055], [1.5, 1.165, 0.055, 0.04, 0.04]],
  queixo: [[1.14, 1.275, 0.07, 0.045], [1.3, 1.205, 0.055, 0.03], [1.44, 1.13, 0.05, 0.022]],
  orelha: { p: [0.1, 1.42, 1.05], ponta: [0.19, -0.03, -0.03], larg: 0.055, cai: [0.24, -0.1, -0.02] },
  olho: [0.1, 1.375, 1.17, 0.021],
  frente: { x: 0.17, alto: [0.98, 0.5], joelho: [0.72, 0.42], canela: [0.42, 0.47], pe: [0.09, 0.47], r: [0.14, 0.085, 0.05, 0.044] },
  tras: { x: 0.18, alto: [1.02, -0.62], joelho: [0.72, -0.48], canela: [0.5, -0.76], pe: [0.09, -0.7], r: [0.19, 0.105, 0.052, 0.045] },
  pata: { comp: 0.13, larg: 0.058, alto: 0.09, casco: true },
  rabo: [[-0.88, 1.24, 0.034], [-0.95, 1.14, 0.028], [-0.97, 0.95, 0.021], [-0.965, 0.75, 0.017], [-0.96, 0.6, 0.014]],
  tufo: 0.2,
  chifre: { p: [0.075, 1.475, 1.05], pts: [[0.09, 0.03, 0.0], [0.15, 0.1, 0.02], [0.165, 0.19, 0.04]], r: 0.028 },
  barbela: 0.12,
  ubere: true,
  deitado: 0.62,
  passo: { anda: 1.35, trota: 1.9, corre: 3, alto: 0.1 },
};
/** Nelore: com cupim, barbela grande e orelha caída. */
const ZEBU: Quatro = { ...VACA, cupim: [0.44, 1.27, 0.12, 0.17, 0.24], barbela: 0.22, chifre: { p: [0.07, 1.475, 1.03], pts: [[0.05, 0.07, -0.02], [0.09, 0.16, -0.05], [0.09, 0.26, -0.08]], r: 0.03 } };

const CABRA: Quatro = {
  corpo: [[-0.4, 0.585, 0.05, 0.06, 0.07], [-0.34, 0.59, 0.1, 0.08, 0.12], [-0.2, 0.575, 0.125, 0.085, 0.16], [-0.02, 0.56, 0.135, 0.085, 0.17], [0.15, 0.565, 0.12, 0.09, 0.155], [0.27, 0.58, 0.09, 0.09, 0.13], [0.34, 0.59, 0.05, 0.06, 0.08]],
  pescoco: [[0.23, 0.62, 0.068, 0.085], [0.34, 0.74, 0.05, 0.062], [0.4, 0.84, 0.045, 0.052], [0.43, 0.89, 0.043, 0.046]],
  cabeca: [[0.405, 0.9, 0.036, 0.034, 0.036], [0.44, 0.915, 0.052, 0.044, 0.046], [0.49, 0.9, 0.05, 0.04, 0.05], [0.55, 0.865, 0.036, 0.03, 0.036], [0.61, 0.83, 0.028, 0.024, 0.024], [0.64, 0.815, 0.018, 0.016, 0.015]],
  queixo: [[0.47, 0.855, 0.032, 0.02], [0.54, 0.825, 0.023, 0.014], [0.605, 0.798, 0.017, 0.009]],
  orelha: { p: [0.045, 0.92, 0.435], ponta: [0.055, 0.02, 0.0], larg: 0.026, cai: [0.085, -0.07, 0.02] },
  olho: [0.044, 0.902, 0.5, 0.0115],
  frente: { x: 0.075, alto: [0.55, 0.25], joelho: [0.4, 0.21], canela: [0.24, 0.235], pe: [0.045, 0.235], r: [0.065, 0.038, 0.023, 0.0195] },
  tras: { x: 0.08, alto: [0.57, -0.28], joelho: [0.4, -0.21], canela: [0.27, -0.37], pe: [0.045, -0.335], r: [0.085, 0.047, 0.023, 0.0195] },
  pata: { comp: 0.055, larg: 0.024, alto: 0.045, casco: true },
  rabo: [[-0.4, 0.62, 0.022], [-0.44, 0.65, 0.022], [-0.465, 0.69, 0.012]],
  chifre: { p: [0.026, 0.945, 0.44], pts: [[0.008, 0.05, -0.012], [0.025, 0.1, -0.05], [0.05, 0.12, -0.105]], r: 0.0145 },
  barbicha: true,
  deitado: 0.345,
  passo: { anda: 0.75, trota: 1.1, corre: 1.9, alto: 0.07 },
};

const CAVALO: Quatro = {
  corpo: [[-0.78, 1.13, 0.1, 0.13, 0.14], [-0.69, 1.14, 0.2, 0.18, 0.24], [-0.48, 1.13, 0.245, 0.2, 0.29], [-0.2, 1.1, 0.245, 0.185, 0.29], [0.08, 1.08, 0.255, 0.19, 0.31], [0.32, 1.09, 0.235, 0.23, 0.32], [0.5, 1.1, 0.19, 0.21, 0.28], [0.61, 1.11, 0.11, 0.13, 0.16]],
  pescoco: [[0.36, 1.16, 0.15, 0.24], [0.56, 1.33, 0.105, 0.19], [0.71, 1.5, 0.085, 0.15], [0.81, 1.62, 0.075, 0.115], [0.86, 1.67, 0.07, 0.095]],
  cabeca: [[0.8, 1.7, 0.055, 0.06, 0.07], [0.87, 1.71, 0.09, 0.075, 0.115], [0.95, 1.66, 0.09, 0.07, 0.125], [1.05, 1.56, 0.07, 0.058, 0.09], [1.16, 1.44, 0.054, 0.048, 0.062], [1.24, 1.355, 0.056, 0.046, 0.052], [1.275, 1.32, 0.042, 0.034, 0.036]],
  queixo: [[0.95, 1.55, 0.055, 0.045], [1.08, 1.43, 0.04, 0.03], [1.2, 1.31, 0.036, 0.022]],
  orelha: { p: [0.045, 1.765, 0.835], ponta: [0.022, 0.125, 0.02], larg: 0.034 },
  olho: [0.081, 1.665, 0.985, 0.02],
  frente: { x: 0.14, alto: [1.0, 0.4], joelho: [0.77, 0.33], canela: [0.45, 0.37], pe: [0.1, 0.37], r: [0.125, 0.082, 0.05, 0.04] },
  tras: { x: 0.145, alto: [1.04, -0.5], joelho: [0.79, -0.36], canela: [0.54, -0.64], pe: [0.1, -0.58], r: [0.18, 0.1, 0.05, 0.04] },
  pata: { comp: 0.14, larg: 0.062, alto: 0.1, casco: true },
  rabo: [[-0.78, 1.24, 0.035], [-0.87, 1.18, 0.055], [-0.91, 0.98, 0.075], [-0.91, 0.72, 0.075], [-0.9, 0.46, 0.035]],
  tufo: 1,
  crina: { alto: 0.075, larg: 0.024 },
  deitado: 0.68,
  passo: { anda: 1.7, trota: 2.6, corre: 4.4, alto: 0.13 },
};

const JUMENTO: Quatro = {
  corpo: [[-0.58, 0.84, 0.08, 0.1, 0.11], [-0.5, 0.845, 0.155, 0.13, 0.18], [-0.32, 0.83, 0.19, 0.14, 0.235], [-0.08, 0.81, 0.2, 0.135, 0.245], [0.14, 0.81, 0.19, 0.145, 0.24], [0.32, 0.82, 0.16, 0.155, 0.22], [0.44, 0.83, 0.1, 0.11, 0.14]],
  pescoco: [[0.28, 0.87, 0.115, 0.16], [0.43, 0.99, 0.08, 0.125], [0.54, 1.1, 0.068, 0.105], [0.6, 1.17, 0.06, 0.085]],
  cabeca: [[0.56, 1.2, 0.05, 0.05, 0.06], [0.62, 1.215, 0.08, 0.066, 0.1], [0.7, 1.175, 0.08, 0.06, 0.11], [0.79, 1.09, 0.062, 0.05, 0.08], [0.88, 0.995, 0.05, 0.044, 0.056], [0.95, 0.925, 0.053, 0.044, 0.046], [0.98, 0.9, 0.04, 0.032, 0.032]],
  queixo: [[0.7, 1.075, 0.05, 0.04], [0.81, 0.97, 0.038, 0.027], [0.92, 0.885, 0.034, 0.02]],
  orelha: { p: [0.042, 1.26, 0.595], ponta: [0.06, 0.255, -0.01], larg: 0.04 },
  olho: [0.071, 1.175, 0.73, 0.0175],
  frente: { x: 0.115, alto: [0.76, 0.3], joelho: [0.57, 0.25], canela: [0.33, 0.28], pe: [0.075, 0.28], r: [0.1, 0.062, 0.038, 0.031] },
  tras: { x: 0.12, alto: [0.78, -0.37], joelho: [0.58, -0.27], canela: [0.39, -0.47], pe: [0.075, -0.43], r: [0.14, 0.076, 0.038, 0.031] },
  pata: { comp: 0.095, larg: 0.043, alto: 0.075, casco: true },
  rabo: [[-0.58, 0.92, 0.026], [-0.64, 0.86, 0.022], [-0.66, 0.72, 0.018], [-0.655, 0.58, 0.016]],
  tufo: 0.2,
  crina: undefined,
  deitado: 0.5,
  passo: { anda: 1.15, trota: 1.75, corre: 2.7, alto: 0.09 },
};

/** Filhote: perna mais curta (ou comprida), cabeça maior, focinho curto. */
function filhote(q: Quatro, { cabeca: k = 1.25, focinho = 0.8, perna = 0.85, corpo = 0.92, semChifre = true } = {}): Quatro {
  const chao = q.frente.alto[0];
  const desce = chao * (1 - perna);
  const Y = (y: number) => (y > chao ? y - desce : y * perna);
  const n = q.pescoco.length - 1;
  const [bz, by] = [q.pescoco[n][0] * corpo, Y(q.pescoco[n][1])];
  const [az, ay] = [q.pescoco[n][0], q.pescoco[n][1]];
  // (a cabeça cresce a partir da nuca; o focinho encolhe da testa para a frente)
  const testa = q.cabeca[2][0];
  const Z = (z: number) => bz + ((z > testa ? testa + (z - testa) * focinho : z) - az) * k;
  const H = (y: number) => by + (y - ay) * k;
  const perna_ = (p: Quatro['frente']): Quatro['frente'] => ({ x: p.x * 0.95, alto: [Y(p.alto[0]), p.alto[1] * corpo], joelho: [Y(p.joelho[0]), p.joelho[1] * corpo], canela: [Y(p.canela[0]), p.canela[1] * corpo], pe: [p.pe[0], p.pe[1] * corpo], r: [p.r[0] * 0.95, p.r[1] * 1.08, p.r[2] * 1.2, p.r[3] * 1.2] });
  return {
    ...q,
    corpo: q.corpo.map(([z, y, a, b, c]) => [z * corpo, Y(y), a, b, c * 0.94]),
    pescoco: q.pescoco.map(([z, y, a, b], i) => [z * corpo, Y(y) - (i ? 0 : 0), a * 1.08, b * 1.05]),
    cabeca: q.cabeca.map(([z, y, a, b, c]) => [Z(z), H(y), a * k, b * k, c * k]),
    queixo: q.queixo.map(([z, y, a, b]) => [Z(z), H(y), a * k, b * k]),
    orelha: { ...q.orelha, p: [q.orelha.p[0] * k, H(q.orelha.p[1]), Z(q.orelha.p[2])], ponta: q.orelha.ponta.map((v) => v * k) as P3, larg: q.orelha.larg * k, cai: q.orelha.cai?.map((v) => v * k) as P3 | undefined },
    olho: [q.olho[0] * k, H(q.olho[1]), Z(q.olho[2]), q.olho[3] * k * 1.12],
    frente: perna_(q.frente),
    tras: perna_(q.tras),
    pata: { ...q.pata, larg: q.pata.larg * 1.15, comp: q.pata.comp * 1.05 },
    rabo: q.rabo.map(([z, y, r]) => [(z - q.rabo[0][0]) * 0.75 + q.rabo[0][0] * corpo, Y(q.rabo[0][1]) + (y - q.rabo[0][1]) * 0.75, r]),
    tufo: q.crina ? q.tufo : q.tufo && q.tufo * 0.5,
    crina: q.crina && { alto: q.crina.alto * 0.6, larg: q.crina.larg },
    chifre: semChifre ? undefined : q.chifre,
    cupim: undefined,
    barbela: q.barbela && q.barbela * 0.4,
    ubere: false,
    barbicha: false,
    deitado: q.deitado * perna,
    passo: { ...q.passo, anda: q.passo.anda * 0.9, trota: q.passo.trota * 0.9, corre: q.passo.corre * 0.88 },
    arreio: undefined,
  };
}

// ------------------------------------------------------------ pelos

const NARIZ = cor('#1a1412');
const ROSA = cor('#c98f86');
const CASCO = cor('#2b2420');
const CHIFRE = cor('#8d8171');
const BRANCO = cor('#ece6da');

interface Cores {
  base: Cor;
  /** Barriga, garganta, dentro das pernas. */
  claro: Cor;
  /** Lombo, orelha e focinho. */
  escuro: Cor;
  nariz?: Cor;
  pata?: Cor;
  crina?: Cor;
}
/** Pelo de uma cor só, com o lombo mais escuro e a barriga mais clara. */
function liso(c: Cores, alto: number, mais?: (parte: Parte, p: P3, n: P3, c: Cor) => Cor | Mancha): (parte: Parte, p: P3, n: P3) => Cor {
  return (parte, p, n) => {
    let r = c.base;
    if (parte === 'focinho') r = c.nariz ?? NARIZ;
    else if (parte === 'pata') r = c.pata ?? c.claro;
    else if (parte === 'chifre') r = mistura(CHIFRE, CASCO, vai(0, 0.12, Math.abs(p[0]) - 0.1));
    else if (parte === 'ubere') r = ROSA;
    else if (parte === 'crina' || parte === 'tufo') r = c.crina ?? c.escuro;
    else {
      r = mistura(r, c.escuro, parte === 'orelha' ? 0.75 : 0.45 * vai(0.3, 1, n[1]) + (parte === 'corpo' ? 0 : 0.1));
      r = mistura(r, c.claro, parte === 'queixo' ? 0.7 : parte === 'perna' ? 0.5 * vai(alto * 0.6, 0, p[1]) : 0.85 * vai(-0.2, -0.85, n[1]));
      const k = (mancha(p, 9 / alto, 3) - 0.5) * 0.16;
      r = [r[0] * (1 + k), r[1] * (1 + k), r[2] * (1 + k)];
    }
    return (mais ? mais(parte, p, n, r) : r) as Cor;
  };
}
/** Branco com manchas grandes. */
const malhado = (claro: Cor, manchas: Cor[], alto: number, semente: number, quanto = 0.5, resto?: Partial<Cores>): Pelo => {
  const base = liso({ base: claro, claro, escuro: mistura(claro, cor('#b9ab98'), 0.35), ...resto }, alto);
  return (parte, p, n) => {
    if (parte === 'focinho' || parte === 'pata' || parte === 'chifre' || parte === 'ubere') return base(parte, p, n);
    const q = mancha([p[0], p[1] * 0.8, p[2]], 3.4 / alto, semente);
    const outra = manchas[mancha(p, 1.3 / alto, semente + 9) > 0.5 && manchas[1] ? 1 : 0];
    const k = parte === 'orelha' || parte === 'tufo' ? 1 : 0.5 + (q - quanto) * 2.4 - (parte === 'perna' ? 0.6 * vai(alto * 0.7, alto * 0.35, p[1]) : 0);
    return { a: base(parte, p, n), b: outra, k };
  };
};

const CARAMELO = liso({ base: cor('#b0733a'), claro: cor('#dcb489'), escuro: cor('#82502a'), pata: cor('#d2a878') }, 0.5, (parte, p, _n, c) => (parte === 'cabeca' && p[2] > 0.5 ? mistura(c, cor('#5c3a24'), vai(0.5, 0.6, p[2]) * 0.7) : c));
const CACHORRO_PRETO = liso({ base: cor('#221e1c'), claro: cor('#37302b'), escuro: cor('#131110'), pata: cor('#8a5a34') }, 0.5, (parte, p, n, c) => {
  if (parte === 'corpo') return { a: c, b: BRANCO, k: 0.5 + (p[2] - 0.29) * 9 - (Math.abs(p[0]) - 0.03) * 6 - Math.max(0, n[1]) * 0.6 };
  if (parte === 'queixo') return cor('#9a6638');
  if (parte === 'cabeca') return { a: c, b: cor('#9a6638'), k: 0.5 + Math.min((p[2] - 0.515) * 14, (0.35 - n[1]) * 1.2) };
  return parte === 'perna' ? { a: c, b: cor('#8a5a34'), k: 0.5 + (0.17 - p[1]) * 6 } : c;
});
const CACHORRO_MALHADO = malhado(BRANCO, [cor('#2a2320'), cor('#8f5a30')], 0.5, 4, 0.5);

/** Riscos no pelo (a conta deles é feita no desenho): `k` é a força, de 0 a 1, em bichos `riscado`. */
const riscos = (risco: Cor) => (parte: Parte, _p: P3, n: P3, c: Cor): Cor | Mancha =>
  parte === 'focinho' ? c : { a: c, b: risco, k: parte === 'queixo' || parte === 'pata' || parte === 'orelha' ? 0 : parte === 'cabeca' ? 0.75 * vai(0.2, 0.7, n[1]) : vai(-0.7, 0.1, n[1]) };
const TIGRADO = liso({ base: cor('#8c7a62'), claro: cor('#d8cbb4'), escuro: cor('#6b5c49'), nariz: cor('#a8665c') }, 0.23, riscos(cor('#2c241c')));
const LARANJA = liso({ base: cor('#c98240'), claro: cor('#f0d8b4'), escuro: cor('#b56c2d'), nariz: cor('#c67f72') }, 0.23, riscos(cor('#8f4517')));
const GATO_PRETO = liso({ base: cor('#1d1a1b'), claro: cor('#2b2728'), escuro: cor('#111011') }, 0.23);
/** Preto de peito, focinho e meias brancas. */
const FRAJOLA = liso({ base: cor('#1f1c1d'), claro: cor('#1f1c1d'), escuro: cor('#131112'), nariz: cor('#c98f86'), pata: BRANCO }, 0.23, (parte, p, n, c) => {
  if (parte === 'queixo') return BRANCO;
  if (parte === 'focinho' || parte === 'pata' || parte === 'orelha' || parte === 'rabo') return c;
  const k = parte === 'corpo' ? Math.max(0.5 - (n[1] + 0.35) * 1.2, (p[2] - 0.1) * 12 * (n[1] < 0.3 ? 1 : 0)) : parte === 'pescoco' ? 0.5 + (n[2] - 0.15) * 1.5 : parte === 'cabeca' ? (p[2] - 0.236) * 40 + 0.5 - Math.abs(p[0]) * 26 - (p[1] - 0.3) * 6 : parte === 'perna' ? 0.5 + (0.075 - p[1]) * 14 : 0;
  return { a: c, b: BRANCO, k };
});

const NELORE = liso({ base: cor('#d9d4c8'), claro: cor('#efece3'), escuro: cor('#a9a398'), nariz: cor('#2a2524'), pata: CASCO, crina: cor('#3a3431') }, 1.1, (parte, p, _n, c) => (parte === 'corpo' && p[2] > 0.3 ? mistura(c, cor('#8d877e'), 0.45 * vai(0.3, 0.6, p[2]) * vai(0.8, 1.3, p[1])) : c));
const HOLANDESA_CLARA = malhado(cor('#ebe7de'), [cor('#1e1b1a')], 1.1, 47, 0.6, { nariz: cor('#b08078'), pata: CASCO });
const HOLANDESA = malhado(cor('#ebe7de'), [cor('#1e1b1a')], 1.1, 11, 0.49, { nariz: cor('#b08078'), pata: CASCO });
const PARDA = liso({ base: cor('#8a4f2c'), claro: cor('#a8714a'), escuro: cor('#5e331c'), nariz: cor('#c09a86'), pata: CASCO, crina: cor('#e0d3bd') }, 1.1, (parte, p, _n, c) => (parte === 'cabeca' ? { a: c, b: BRANCO, k: 0.5 + Math.min((0.05 - Math.abs(p[0])) * 8, (p[2] - 1.06) * 5) } : c));

const CABRA_PRETA = liso({ base: cor('#262120'), claro: cor('#3d332d'), escuro: cor('#171413'), pata: CASCO, nariz: cor('#4a3a34') }, 0.6, (parte, p, _n, c) => (parte === 'perna' ? { a: c, b: cor('#9a6a3e'), k: 0.5 + (0.2 - p[1]) * 6 } : parte === 'cabeca' ? { a: c, b: cor('#a8794a'), k: 0.5 + Math.min((Math.abs(p[0]) - 0.022) * 30, (p[2] - 0.47) * 8) } : c));
const CABRA_BRANCA = liso({ base: cor('#d8cdb8'), claro: cor('#efe8d8'), escuro: cor('#b7a88e'), pata: CASCO, nariz: cor('#b98a7e') }, 0.6);
const CABRA_MALHADA = malhado(cor('#e6dfd0'), [cor('#7a4526'), cor('#2a2321')], 0.6, 21, 0.47, { pata: CASCO, nariz: cor('#6a4a42') });

/** Frente aberta: a listra branca da testa ao focinho. */
const estrela = (p: P3, n: P3, c: Cor): Mancha => ({ a: c, b: BRANCO, k: 0.5 + Math.min((0.028 - Math.abs(p[0])) * 14, (p[2] - 0.94) * 6, (1.2 - p[2]) * 6, n[1] * 2) });
const CASTANHO = liso({ base: cor('#6f3c20'), claro: cor('#8a5533'), escuro: cor('#4c2814'), nariz: cor('#2a1c17'), pata: CASCO, crina: cor('#17110f') }, 1.1, (parte, p, n, c) => (parte === 'cabeca' ? estrela(p, n, c) : parte === 'perna' ? mistura(c, cor('#17110f'), vai(0.62, 0.4, p[1])) : c));
const ALAZAO = liso({ base: cor('#a05a2a'), claro: cor('#c08350'), escuro: cor('#7a3f1b'), nariz: cor('#6a4436'), pata: cor('#4a3a30'), crina: cor('#c79a62') }, 1.1, (parte, p, n, c) => (parte === 'cabeca' ? estrela(p, n, c) : parte === 'perna' && p[2] < 0 ? { a: c, b: BRANCO, k: 0.5 + (0.32 - p[1]) * 4 } : c));
const TORDILHO = liso({ base: cor('#aaa8a4'), claro: cor('#d2d0cb'), escuro: cor('#7f7d7b'), nariz: cor('#3d3a3a'), pata: CASCO, crina: cor('#55514f') }, 1.1, (parte, p, _n, c) => (parte === 'corpo' ? mistura(c, cor('#e4e2dd'), vai(0.55, 0.7, mancha(p, 9, 8)) * 0.5) : parte === 'perna' ? mistura(c, cor('#4a4746'), vai(0.7, 0.35, p[1])) : c));
const PAMPA = malhado(cor('#e8e1d2'), [cor('#7a4322')], 1.1, 33, 0.47, { pata: CASCO, crina: cor('#3a2015'), nariz: cor('#7a5a50') });

const CINZA = liso({ base: cor('#8a7f73'), claro: cor('#d9d0c0'), escuro: cor('#675d53'), nariz: cor('#d9d0c0'), pata: CASCO, crina: cor('#2f2823') }, 0.8, (parte, p, n, c) => {
  // a cruz nas costas e o focinho claro
  if (parte === 'corpo' || parte === 'pescoco') return { a: c, b: cor('#2f2823'), k: n[1] > 0 ? 0.5 + (0.03 - Math.abs(p[0])) * 12 : 0 };
  return parte === 'cabeca' ? { a: c, b: cor('#d9d0c0'), k: 0.5 + (p[2] - 0.86) * 7 } : c;
});
const JUMENTO_PARDO = liso({ base: cor('#5a4334'), claro: cor('#cbbba4'), escuro: cor('#3f2e24'), nariz: cor('#cbbba4'), pata: CASCO, crina: cor('#1f1713') }, 0.8, (parte, p, _n, c) => (parte === 'cabeca' ? { a: c, b: cor('#cbbba4'), k: 0.5 + (p[2] - 0.86) * 7 } : c));

const FILHOTE_DE_CAO = filhote(CACHORRO, { cabeca: 1.42, focinho: 0.62, perna: 0.72, corpo: 0.86 });
const GATINHO = filhote(GATO, { cabeca: 1.45, focinho: 0.8, perna: 0.78, corpo: 0.82 });
const BEZERRO = filhote(VACA, { cabeca: 1.22, focinho: 0.78, perna: 1.12, corpo: 0.86 });
const CABRITO = filhote(CABRA, { cabeca: 1.28, focinho: 0.75, perna: 1.08, corpo: 0.84 });
const POTRO = filhote(CAVALO, { cabeca: 1.12, focinho: 0.82, perna: 1.14, corpo: 0.8 });
const JUMENTINHO = filhote(JUMENTO, { cabeca: 1.2, focinho: 0.8, perna: 1.1, corpo: 0.82 });

export interface DeQuatro {
  medidas: Quatro;
  pelos: Pelo[];
  /** Tamanho em relação às medidas. */
  tam: number;
  /** Quais pelos têm riscos (gato). */
  riscado?: number[];
}
export const DE_QUATRO = {
  cachorro: { medidas: CACHORRO, pelos: [CARAMELO, CACHORRO_PRETO, CACHORRO_MALHADO], tam: 1 },
  filhote: { medidas: FILHOTE_DE_CAO, pelos: [CARAMELO, CACHORRO_PRETO, CACHORRO_MALHADO], tam: 0.52 },
  gato: { medidas: GATO, pelos: [TIGRADO, LARANJA, GATO_PRETO, FRAJOLA], tam: 1.1, riscado: [0, 1] },
  gatinho: { medidas: GATINHO, pelos: [TIGRADO, LARANJA, FRAJOLA], tam: 0.6, riscado: [0, 1] },
  vaca: { medidas: VACA, pelos: [HOLANDESA, HOLANDESA_CLARA, PARDA], tam: 1 },
  zebu: { medidas: ZEBU, pelos: [NELORE], tam: 1.05 },
  bezerro: { medidas: BEZERRO, pelos: [NELORE, HOLANDESA, PARDA], tam: 0.58 },
  cabra: { medidas: CABRA, pelos: [CABRA_PRETA, CABRA_BRANCA, CABRA_MALHADA], tam: 1 },
  cabrito: { medidas: CABRITO, pelos: [CABRA_PRETA, CABRA_BRANCA, CABRA_MALHADA], tam: 0.55 },
  cavalo: { medidas: CAVALO, pelos: [CASTANHO, ALAZAO, TORDILHO, PAMPA], tam: 0.98 },
  // (a barriga fecha um pouco debaixo da sela: é onde vão as pernas de quem monta)
  selado: { medidas: { ...CAVALO, corpo: CAVALO.corpo.map(([z, y, rx, ...r]) => [z, y, z > -0.3 && z < 0.4 ? rx * 0.84 : rx, ...r]) as Quatro['corpo'], arreio: 'sela' }, pelos: [CASTANHO, ALAZAO, TORDILHO, PAMPA], tam: 0.98 },
  potro: { medidas: POTRO, pelos: [CASTANHO, ALAZAO, PAMPA], tam: 0.62 },
  jumento: { medidas: JUMENTO, pelos: [CINZA, JUMENTO_PARDO], tam: 1.08 },
  puxador: { medidas: { ...JUMENTO, arreio: 'carroca' }, pelos: [CINZA, JUMENTO_PARDO], tam: 1.08 },
  jumentinho: { medidas: JUMENTINHO, pelos: [CINZA, JUMENTO_PARDO], tam: 0.6 },
} satisfies Record<string, DeQuatro>;
