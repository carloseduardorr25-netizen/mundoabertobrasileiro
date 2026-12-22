import { BRANCA, PLASTICO, PRATA, type Projeto, montaCarro } from './carro';
import { caixote, galao } from './carro-aberto';
import { riscaLado } from './carroceria';
import { type V2, passos } from './conta';
import type { Forja } from './forja';
import { motor } from './fusca-aberto';
import { friso, meiaCana } from './lataria';
import { CROMO, ESCURO, PRETO } from './roda';

/** Kombosa: a perua de frente chata que leva carga e gente. 4,50 m por 1,72 por 1,97, com 2,40 entre os eixos. */
const PROJETO: Projeto = {
  medidas: {
    planta: [[2.08, 0.7], [1.97, 0.768], [1.76, 0.82], [1.12, 0.848], [0, 0.855], [-1.0, 0.855], [-1.7, 0.842], [-2.02, 0.795], [-2.18, 0.725]],
    borda: [[2.08, 0.66, 1.135], [1.97, 0.735, 1.138], [1.76, 0.792, 1.14], [1.12, 0.824, 1.142], [0, 0.832, 1.142], [-1.7, 0.818, 1.142], [-2.02, 0.765, 1.142], [-2.18, 0.68, 1.14]],
    saia: [[2.08, 0.42], [1.7, 0.37], [1.12, 0.35], [0, 0.33], [-1.28, 0.35], [-1.9, 0.4], [-2.18, 0.46]],
    corte: [[0, 0], [0.05, 0.002], [0.1, 0.007], [0.13, 0.012], [0.16, 0.002], [0.4, 0.004], [0.7, 0.002], [0.9, -0.018], [1, -0.055]],
    deita: [0.05, 0.05],
    frente: [[0.42, 2.18], [0.62, 2.225], [0.9, 2.228], [1.135, 2.185]],
    capo: [],
    colunas: [2.0, -2.1],
    teto: [[1.8, 1.9], [1.905, 1.62], [1.958, 0.95], [1.965, -0.6], [1.94, -1.55], [1.84, -1.98]],
    beira: [[0.575, 1.745, 1.81], [0.655, 1.822, 1.48], [0.682, 1.852, 0.85], [0.684, 1.857, -0.6], [0.672, 1.835, -1.5], [0.59, 1.755, -1.94]],
    mala: [],
    tras: [[1.14, -2.2], [0.95, -2.238], [0.7, -2.24], [0.46, -2.19]],
    redondo: { frente: 3, tras: 3.2, vidro: 2.4, teto: 2.6 },
  },
  tintas: { janelas: BRANCA, teto: BRANCA, moldura: BRANCA },
  bandas: [[0, 0.13, BRANCA], [0.13, 1, { cor: '#ffffff', rug: 0.16, lataria: 1 }]],
  rodas: { z: [1.12, -1.28], x: 0.715, raio: 0.33, largura: 0.17, aro: 0.19, tinta: { cor: '#e8e6df', rug: 0.3 }, calota: 0.115, arco: 0.38 },
  porta: [[1.63, 1.12, 0.02], [1.63, 0.79, 0.09], [0.72, 0.74, 0.05], [0.72, 1.8, 0.05], [1.5, 1.77, 0.09]],
  atras: { cont: [[0.64, 1.13, 0], [0.64, 0.42, 0.06], [-0.44, 0.42, 0.06], [-0.44, 1.81, 0.06], [0.64, 1.81, 0.06]], corre: 0.98 },
  vidros: [
    { cont: [[1.53, 1.205, 0.05], [0.79, 1.205, 0.05], [0.79, 1.74, 0.06], [1.45, 1.71, 0.09]], em: 'porta' },
    { cont: [[0.56, 1.205, 0.05], [-0.36, 1.205, 0.05], [-0.36, 1.745, 0.06], [0.56, 1.745, 0.06]], em: 'atras' },
    { cont: [[-0.57, 1.205, 0.05], [-1.62, 1.205, 0.07], [-1.52, 1.725, 0.1], [-0.57, 1.745, 0.06]] },
  ],
  quadros: { frente: [0.55, 0.28, 0.42], tras: [0.9, 0.6, 0.6] },
  tampa: { ate: 1.0, meia: 0.5, abre: 1.45, vidro: true },
  motorAtras: { de: 0.93, ate: 0.58, meia: 0.44, abre: 1.25 },
  assento: [0.42, 0.9, 0.98],
  piso: 0.62,
  volante: { p: [0.42, 1.33, 1.46], giro: 0.95, raio: 0.21 },
  painel: { y: 1.19, z: 1.68, meia: 0.72, tinta: { cor: '#232426', rug: 0.7 }, estilo: 'antigo' },
  cores: { forro: { cor: '#c9c4b6', rug: 0.95 }, banco: { cor: '#2c2a28', rug: 0.6 }, meio: { cor: '#47423c', rug: 0.65 } },
  atrasBanco: [[-0.22, 0.98], [-1.02, 0.98]],
  encosto: { alto: 0.5, cabeca: false },
  macaneta: { y: 1.02, tipo: 'cromada' },
  retrovisor: { p: [1.47, 1.17], tipo: 'caixa', tinta: PRETO },
  farois: [-0.56, 0.56].map((x) => ({ p: [x, 0.79, 2.2], r: [0.09, 0.09] })),
  lanternas: [-0.605, 0.605].map((x) => ({ p: [x, 0.78, -2.2], r: [0.05, 0.14] })),
  nomes: { capo: ['Motor', 'a tampa do motor'], tampa: ['Porta-malas', 'a porta de trás'], atras: ['Porta de correr', 'a porta de correr'] },
  veste(k) {
    const { f, c, perto, nivel } = k;
    const { frente: F, tras: T } = c;
    k.dois(() => {
      // grade de ar embaixo do vidro, faróis redondos e piscas
      k.grade(F, [[0, 1.02], [0.44, 1.02], [0.42, 1.09], [0, 1.09]], 3, PLASTICO, 0.012, PRETO);
      k.lente(F, 'frente', [[0.5, 1.005], [0.625, 1.01], [0.6, 1.08], [0.485, 1.08]], { tinta: { cor: '#df8213', rug: 0.12 }, moldura: PRETO, w: 0.01, h: 0.007, n: 2 });
      if (nivel === 3) {
        f.tinta({ cor: '#d9dcd8', rug: 0.2 });
        f.em([0.545, 0.79, 2.185], [0, 0.25, 0], () => f.disco(0.1, 8));
      } else k.farolRedondo(0.545, 0.79, 2.172, 0.092);
      k.lente(T, 'frente', [[0.66, 0.625], [0.55, 0.625], [0.55, 0.93], [0.66, 0.93]], { figura: 'lanternaEmPe', tinta: { cor: '#ffffff', rug: 0.14 }, moldura: PRETO, w: 0.012 });
    });
    const perfil: V2[] = [[0.085, -0.03], [0.08, 0], [0.04, 0.012], [-0.04, 0.012], [-0.08, 0], [-0.09, -0.03]];
    const claro = { cor: '#d8d6ce', rug: 0.35 };
    k.parachoque([[0, 2.285], [0.35, 2.27], [0.6, 2.22], [0.76, 2.12], [0.84, 1.95], [0.862, 1.72]], 0.5, perfil, claro, { y: 0, h: 0.04, tinta: PRETO });
    k.parachoque([[0, -2.3], [0.35, -2.29], [0.6, -2.25], [0.76, -2.15], [0.84, -2.0], [0.862, -1.8]], 0.5, perfil, claro, { y: 0, h: 0.04, tinta: PRETO });
    k.placa(0.5, 2.306, 1, 'placaKombosa');
    k.na(7, () => k.placa(0.68, -2.252, -1, 'placaKombosa', 0.03));
    if (nivel === 3) return;
    // friso cromado na virada das duas cores
    k.dois(() => {
      f.tinta(CROMO);
      const y = 1.142 - 0.13 * (1.142 - 0.36);
      for (const [a, b, peca] of [[1.95, 1.66, 0], [1.6, 0.75, 5], [0.69, 0.66, 0], [0.61, -0.41, 10], [-0.47, -1.95, 0]]) k.na(peca, () => friso(f, riscaLado(c, passos(perto ? 6 : 2, a, b).map((z): V2 => [z, y])), meiaCana(0.014, 0.007, 2)));
      // respiro do motor, no canto de trás
      f.tinta(ESCURO);
      for (let q = 0; q < (perto ? 6 : 3); q++) friso(f, riscaLado(c, [[-1.72 - q * (perto ? 0.035 : 0.07), 1.06], [-1.72 - q * (perto ? 0.035 : 0.07), 0.98], [-1.72 - q * (perto ? 0.035 : 0.07), 0.9]]), [[-0.007, 0.003], [0.007, 0.003]]);
    });
    k.limpadores([[[0.16, 1.2], [0.7, -0.6], [1.5, -3.0]], [[0.16, 4.2], [0.6, 2.4], [1.2, 0.4]]]);
    if (!perto) return;
    // emblema grande na frente
    f.tinta(CROMO);
    const e = F.em(F.acha('frente', [0, 0.82], [0, 1, 0, 1]).u, 0);
    f.em([0, e[1], e[2] + 0.004], [0, -Math.PI / 2, 0], () => f.torno([[0.135, -0.006], [0.135, 0.006], [0.12, 0.006]], 26));
    k.letreiro(F, 'frente', [0, 0.82], 0.225, 0.225, 'emblema', PRATA, { afasta: 0.012 });
    k.na(8, () => {
      k.letreiro(T, 'frente', [0.3, 1.06], 0.26, 0.065, 'nomeKombosa', PRATA);
      k.botao(T, 'frente', [0, 1.05], 0.08, 0.03, 0.03, CROMO);
    });
    k.na(7, () => k.botao(T, 'frente', [0, 0.6], 0.06, 0.03, 0.025, CROMO));
    k.antena([-0.72, 1.14, 1.9], [-0.7, 1.95, 1.7]);
    k.escape(0.35, 0.3, -2.26, 0.022);
    // assoalho alto em cima do motor
    f.tinta({ cor: '#2a2725', rug: 0.95 });
    f.em([0, 0.8, -1.8], [0, 0, 0], () => f.caixa(1.5, 0.36, 0.72, 0.01));
  },
  recheio(k, h) {
    nicho(h, 0.46, 0.42, 0.97, -2.16, -1.52);
    h.em([0, 0.0, -0.5], [0, 0, 0], () => motor(h, k.nivel));
    if (k.nivel > 2) return;
    caixote(h, [0.32, 0.985, -1.78], 0.1);
    caixote(h, [-0.28, 0.985, -1.8], -0.12);
    if (k.nivel < 2) {
      // laranjas e um galão de água
      h.tinta({ cor: '#d97f1c', rug: 0.6 });
      for (let q = 0; q < 14; q++) h.bola([0.16 + (q % 5) * 0.08, 1.05 + (q > 9 ? 0.05 : 0), -1.88 + Math.floor((q % 10) / 5) * 0.1 + (q % 3) * 0.01], 0.042, 8, 5);
      galao(h, [-0.3, 1.0, -1.8], 0.3);
    }
  },
};

/** Vão escuro de caixa, visto de dentro (5 lados; aberto para trás). */
function nicho(h: Forja, x: number, y0: number, y1: number, zA: number, zF: number): void {
  h.tinta({ cor: '#3a3835', rug: 0.9, lataria: 0.4 });
  h.superficie([-x, x], [y0, y1], (a, b) => [a, b, zF], { vira: true });
  for (const s of [1, -1]) h.superficie([zA, zF], [y0, y1], (z, b) => [x * s, b, z], { vira: s < 0 });
  h.tinta({ cor: '#201f1e', rug: 0.95 });
  h.superficie([-x, x], [zA, zF], (a, z) => [a, y0, z], { vira: true });
  h.superficie([-x, x], [zA, zF], (a, z) => [a, y1, z]);
}

export const KOMBOSA = montaCarro(PROJETO);
