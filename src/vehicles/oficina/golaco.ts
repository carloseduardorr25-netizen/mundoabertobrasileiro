import { PLASTICO, PRATA, TINTA, type Projeto, montaCarro } from './carro';
import { ferramentas, macaco, motorDagua, triangulo } from './carro-aberto';
import { riscaLado } from './carroceria';
import { passos } from './conta';
import { friso, meiaCana } from './lataria';
import { PRETO, calotao } from './roda';

/** Golaço Bolinha: o hatch arredondado dos anos 90. 3,81 m por 1,65 por 1,42, com 2,47 entre os eixos. */
const PROJETO: Projeto = {
  medidas: {
    planta: [[1.76, 0.68], [1.64, 0.745], [1.45, 0.788], [1.22, 0.806], [0.5, 0.82], [-0.5, 0.822], [-1.25, 0.812], [-1.58, 0.782], [-1.78, 0.722]],
    borda: [[1.76, 0.57, 0.71], [1.45, 0.668, 0.795], [1.22, 0.705, 0.85], [0.8, 0.735, 0.918], [0, 0.752, 0.94], [-1.0, 0.74, 0.952], [-1.78, 0.635, 0.95]],
    saia: [[1.76, 0.36], [1.55, 0.3], [1.22, 0.265], [0, 0.24], [-1.25, 0.265], [-1.6, 0.31], [-1.78, 0.38]],
    corte: [[0, 0], [0.05, -0.032], [0.13, -0.012], [0.3, 0.003], [0.55, 0.004], [0.8, -0.012], [0.94, -0.034], [1, -0.07]],
    deita: [0.28, 0.12],
    frente: [[0.36, 1.85], [0.48, 1.875], [0.6, 1.862], [0.715, 1.775]],
    capo: [[0.775, 1.6], [0.87, 1.22], [0.95, 0.9]],
    colunas: [0.8, -1.76],
    teto: [[1.358, 0.18], [1.408, -0.14], [1.422, -0.6], [1.405, -1.1], [1.352, -1.45]],
    beira: [[0.565, 1.322, 0.14], [0.598, 1.372, -0.2], [0.605, 1.386, -0.6], [0.596, 1.37, -1.1], [0.56, 1.312, -1.47]],
    mala: [],
    tras: [[0.962, -1.775], [0.8, -1.845], [0.58, -1.86], [0.37, -1.8]],
    redondo: { frente: 3, tras: 3, vidro: 2.1, teto: 2.3, capo: 2.3 },
  },
  rodas: { z: [1.22, -1.25], x: 0.71, raio: 0.292, largura: 0.17, aro: 0.176, tinta: { cor: '#8f9395', rug: 0.5, metal: 0.4 }, calota: 0.05, arco: 0.348, capa: (f, nivel) => calotao(f, nivel, 0.176, 0.17, 7) },
  porta: [[0.62, 0.925, 0.02], [0.62, 0.35, 0.09], [-0.56, 0.345, 0.07], [-0.56, 1.352, 0.05], [0.1, 1.322, 0.12]],
  vidros: [
    { cont: [[0.54, 0.968, 0.03], [-0.505, 0.975, 0.04], [-0.505, 1.318, 0.05], [0.1, 1.288, 0.12]], em: 'porta' },
    { cont: [[-0.635, 0.98, 0.04], [-1.5, 0.992, 0.08], [-1.27, 1.29, 0.13], [-0.635, 1.32, 0.05]] },
  ],
  quadros: { frente: [0.5, 0.2, 0.32], tras: [0.75, 0.6, 0.45] },
  tampa: { ate: 0.6, meia: 0.5, abre: 1.32, vidro: true },
  capo: 0.95,
  assento: [0.36, 0.4, -0.12],
  piso: 0.26,
  volante: { p: [0.36, 0.89, 0.35], giro: 0.42, raio: 0.185 },
  painel: { y: 0.93, z: 0.57, meia: 0.68, tinta: { cor: '#2e3033', rug: 0.78 }, estilo: 'redondo' },
  cores: { forro: { cor: '#aeb0b0', rug: 0.95 }, banco: { cor: '#2d3036', rug: 0.88 }, meio: { cor: '#5a6a80', rug: 0.95 }, estampa: 'tecido' },
  atrasBanco: [[-0.95, 0.41]],
  encosto: { alto: 0.55, cabeca: true },
  macaneta: { y: 0.835, tipo: 'preta' },
  retrovisor: { p: [0.47, 0.95], tipo: 'caixa', tinta: TINTA },
  farois: [-0.53, 0.53].map((x) => ({ p: [x, 0.63, 1.78], r: [0.13, 0.055] })),
  lanternas: [-0.6, 0.6].map((x) => ({ p: [x, 0.76, -1.79], r: [0.08, 0.1] })),
  veste(k) {
    const { f, c, perto, nivel } = k;
    const { frente: F, tras: T } = c;
    k.dois(() => {
      // sorriso da grade e faróis puxados para o lado
      k.grade(F, [[0, 0.585], [0.3, 0.592], [0.33, 0.655], [0, 0.668]], 2, PLASTICO, 0.016);
      k.lente(F, 'frente', [[0.345, 0.578], [0.625, 0.59], [0.585, 0.675], [0.36, 0.678]], { figura: 'farol', tinta: { cor: '#ffffff', metal: 0.5, rug: 0.14 }, moldura: PRETO, w: 0.01, h: 0.008, vidro: true, n: 6, m: 3 });
      k.lente(T, 'frente', [[0.685, 0.665], [0.525, 0.65], [0.515, 0.875], [0.65, 0.88]], { figura: 'lanternaEmPe', tinta: { cor: '#ffffff', rug: 0.12 }, moldura: PRETO, w: 0.01, h: 0.008, n: 5, m: 4 });
      // entrada de ar de baixo
      if (nivel < 3) k.lente(F, 'frente', [[0.0, 0.395], [0.33, 0.4], [0.33, 0.44], [0.0, 0.44]], { tinta: PRETO, afasta: 0.003, n: 2, m: 1 });
    });
    // para-choques na cor do carro, com o borrachão
    const faixa = { y: 0.025, h: 0.045, tinta: PLASTICO };
    k.parachoque([[0, 1.9], [0.28, 1.888], [0.52, 1.83], [0.68, 1.73], [0.79, 1.6], [0.808, 1.565]], 0.465, [[0.108, -0.045], [0.098, -0.008], [0.07, 0.006], [-0.05, 0.008], [-0.1, -0.004], [-0.13, -0.05]], TINTA, faixa);
    k.parachoque([[0, -1.9], [0.3, -1.888], [0.54, -1.838], [0.7, -1.74], [0.79, -1.63], [0.81, -1.592]], 0.49, [[0.115, -0.05], [0.105, -0.01], [0.075, 0.006], [-0.06, 0.008], [-0.11, -0.004], [-0.14, -0.05]], TINTA, faixa);
    k.placa(0.47, 1.916, 1, 'placaGolaco');
    k.placa(0.5, -1.917, -1, 'placaGolaco');
    if (nivel === 3) return;
    k.dois(() => {
      f.tinta(PLASTICO);
      for (const [a, b, peca] of [[0.84, 0.65, 0], [0.59, -0.53, 5], [-0.59, -0.88, 0]]) k.na(peca, () => friso(f, riscaLado(c, passos(perto ? 6 : 3, a, b).map((z) => [z, 0.55])), meiaCana(0.05, 0.012, 2), { tampas: true }));
    });
    k.limpadores([[[0.16, 1.2], [0.7, -0.6], [1.5, -3.2]], [[0.16, 4.2], [0.6, 2.4], [1.2, 0.2]]]);
    if (!perto) return;
    const alto = c.teto.em(0.9, 0);
    k.antena([0, alto[1], alto[2]], [0, alto[1] + 0.2, alto[2] - 0.36]);
    k.escape(0.45, 0.24, -1.86, 0.02);
    k.na(7, () => k.letreiro(c.capo!, 'cima', [0, 1.68], 0.075, 0.075, 'emblema', PRATA));
    k.na(8, () => {
      k.letreiro(T, 'frente', [0.32, 0.69], 0.19, 0.055, 'nomeGolaco', PRATA);
      k.letreiro(T, 'frente', [-0.38, 0.69], 0.085, 0.05, 'motor16', PRATA);
      k.letreiro(T, 'frente', [0, 0.84], 0.085, 0.085, 'emblema', PRATA);
      k.botao(T, 'frente', [0, 0.69], 0.05, 0.05, 0.02, PLASTICO);
      f.tinta(PRETO);
      const a = c.vigia.em(0.84, 0);
      f.tubo([[0, a[1], a[2] - 0.03], [0.12, a[1] + 0.05, a[2] - 0.015], [0.36, a[1] + 0.09, a[2] + 0.03]], 0.005, 4);
    });
  },
  recheio(k, h) {
    motorDagua(h, k.nivel, { p: [0.02, 0.45, 1.22], giro: 0, cilindros: 4, tampa: { cor: '#1f2124', rug: 0.4 }, filtro: 'caixa', radiador: [0.02, 0.5, 1.62], parede: 0.87, meia: 0.64 });
    if (k.nivel > 2) return;
    ferramentas(h, [0.25, 0.28, -1.55], -0.15, '#2c4f8a');
    macaco(h, [-0.25, 0.28, -1.5], 0.2);
    triangulo(h, [-0.25, 0.3, -1.4], [-0.35, 0.1, 0]);
  },
};

export const GOLACO = montaCarro(PROJETO);
