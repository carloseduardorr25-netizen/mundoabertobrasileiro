import { GIZ, PLASTICO, PRATA, type Projeto, montaCarro } from './carro';
import { ferramentas, galao, macaco, motorDagua } from './carro-aberto';
import { riscaLado } from './carroceria';
import { passos } from './conta';
import { friso, meiaCana } from './lataria';
import { PRETO } from './roda';

/**
 * Unico 1.0: a caixinha econômica de duas portas. 3,69 m de comprimento, 1,55 de largura, 1,44 de
 * altura e 2,36 entre os eixos.
 */
const PROJETO: Projeto = {
  medidas: {
    planta: [[1.77, 0.69], [1.62, 0.74], [1.2, 0.768], [0.5, 0.776], [-0.5, 0.776], [-1.2, 0.768], [-1.6, 0.748], [-1.77, 0.722]],
    borda: [[1.77, 0.63, 0.755], [1.2, 0.69, 0.862], [0.82, 0.706, 0.925], [0, 0.718, 0.94], [-1.0, 0.712, 0.952], [-1.77, 0.672, 0.962]],
    saia: [[1.77, 0.37], [1.55, 0.3], [1.2, 0.27], [0, 0.245], [-1.2, 0.27], [-1.77, 0.34]],
    corte: [[0, 0], [0.05, -0.022], [0.12, -0.006], [0.3, 0.003], [0.52, 0.005], [0.56, -0.001], [0.8, -0.006], [0.94, -0.022], [1, -0.05]],
    deita: [0.13, 0.09],
    frente: [[0.37, 1.8], [0.5, 1.815], [0.66, 1.805], [0.76, 1.75]],
    capo: [[0.8, 1.56], [0.88, 1.2], [0.945, 0.9]],
    colunas: [0.82, -1.77],
    teto: [[1.392, 0.29], [1.428, 0.02], [1.436, -0.6], [1.425, -1.2], [1.395, -1.5]],
    beira: [[0.565, 1.366, 0.255], [0.585, 1.396, -0.05], [0.588, 1.402, -0.6], [0.58, 1.39, -1.2], [0.56, 1.36, -1.515]],
    mala: [],
    tras: [[0.968, -1.755], [0.8, -1.785], [0.56, -1.795], [0.34, -1.77]],
  },
  rodas: { z: [1.2, -1.16], x: 0.675, raio: 0.282, largura: 0.155, aro: 0.17, tinta: { cor: '#b4b7b9', rug: 0.42, metal: 0.4 }, calota: 0.058, arco: 0.336 },
  porta: [[0.63, 0.92, 0.02], [0.63, 0.34, 0.07], [-0.53, 0.335, 0.05], [-0.53, 1.362, 0.03], [0.205, 1.358, 0.05]],
  vidros: [
    { cont: [[0.555, 0.965, 0.02], [-0.475, 0.972, 0.03], [-0.475, 1.325, 0.035], [0.21, 1.32, 0.05]], em: 'porta' },
    { cont: [[-0.6, 0.975, 0.03], [-1.53, 0.99, 0.05], [-1.36, 1.322, 0.06], [-0.6, 1.33, 0.035]] },
  ],
  quadros: { frente: [0.42, 0.2, 0.32], tras: [0.62, 0.5, 0.45] },
  tampa: { ate: 0.545, meia: 0.52, abre: 1.32, vidro: true },
  capo: 0.95,
  assento: [0.35, 0.42, -0.1],
  piso: 0.27,
  volante: { p: [0.35, 0.895, 0.37], giro: 0.42, raio: 0.185 },
  painel: { y: 0.935, z: 0.58, meia: 0.66, tinta: { cor: '#3c3e41', rug: 0.75 }, estilo: 'quadrado' },
  cores: { forro: { cor: '#b9b6ad', rug: 0.95 }, banco: { cor: '#3d4045', rug: 0.85 }, meio: { cor: '#6d7682', rug: 0.95 }, estampa: 'tecido' },
  atrasBanco: [[-0.95, 0.42]],
  encosto: { alto: 0.55, cabeca: true },
  macaneta: { y: 0.83, tipo: 'preta' },
  retrovisor: { p: [0.5, 0.945], tipo: 'caixa', tinta: PLASTICO },
  farois: [-0.48, 0.48].map((x) => ({ p: [x, 0.625, 1.785], r: [0.12, 0.07] })),
  lanternas: [-0.61, 0.61].map((x) => ({ p: [x, 0.7, -1.785], r: [0.055, 0.13] })),
  veste(k) {
    const { f, c, perto, nivel } = k;
    const { frente: F, tras: T } = c;
    // frente: grade estreita entre os faróis retangulares, pisca na ponta
    k.dois(() => {
      k.grade(F, [[0, 0.575], [0.335, 0.572], [0.335, 0.675], [0, 0.685]], 4, PLASTICO, 0.014);
      k.lente(F, 'frente', [[0.345, 0.555], [0.592, 0.555], [0.585, 0.69], [0.345, 0.69]], { figura: 'farol', tinta: { cor: '#ffffff', metal: 0.5, rug: 0.16 }, moldura: PRETO, w: 0.014, vidro: true });
      k.lente(F, 'frente', [[0.605, 0.558], [0.652, 0.558], [0.64, 0.688], [0.6, 0.69]], { tinta: { cor: '#df8213', rug: 0.12 }, n: 2 });
      k.lente(T, 'frente', [[0.688, 0.57], [0.545, 0.57], [0.545, 0.885], [0.672, 0.885]], { figura: 'lanternaEmPe', tinta: { cor: '#ffffff', rug: 0.14 }, moldura: PRETO, w: 0.012 });
    });
    k.parachoque([[0, 1.85], [0.3, 1.845], [0.55, 1.815], [0.7, 1.74], [0.772, 1.62], [0.782, 1.545]], 0.425, [[0.105, -0.04], [0.1, -0.004], [0.075, 0.008], [-0.06, 0.008], [-0.105, -0.008], [-0.115, -0.05]], PLASTICO);
    k.parachoque([[0, -1.855], [0.35, -1.85], [0.6, -1.825], [0.72, -1.75], [0.775, -1.62], [0.782, -1.5]], 0.445, [[0.095, -0.05], [0.09, -0.004], [0.065, 0.008], [-0.065, 0.008], [-0.1, -0.008], [-0.11, -0.05]], PLASTICO);
    k.placa(0.425, 1.862, 1, 'placaUnico');
    k.na(8, () => k.placa(0.66, -1.803, -1, 'placaUnico', 0.03));
    if (nivel === 3) return;
    // borrachões nas laterais (o do meio vai com a porta)
    k.dois(() => {
      f.tinta(PLASTICO);
      for (const [a, b, peca] of [[0.84, 0.66, 0], [0.6, -0.5, 5], [-0.56, -0.82, 0]]) {
        k.na(peca, () => friso(f, riscaLado(c, passos(perto ? 5 : 2, a, b).map((z) => [z, 0.555])), meiaCana(0.042, 0.013, 2), { tampas: true }));
      }
    });
    k.limpadores([[[0.16, 1.2], [0.7, -0.6], [1.5, -3.2]], [[0.16, 4.2], [0.6, 2.4], [1.2, 0.2]]]);
    if (!perto) return;
    k.antena([-0.62, 0.93, 0.86], [-0.6, 1.62, 0.5]);
    k.escape(0.42, 0.25, -1.8, 0.019);
    k.na(7, () => k.letreiro(F, 'frente', [0, 0.722], 0.07, 0.07, 'emblema', PRATA));
    k.na(8, () => {
      k.letreiro(T, 'frente', [0.36, 0.86], 0.2, 0.05, 'nomeUnico', GIZ);
      k.letreiro(T, 'frente', [-0.4, 0.86], 0.09, 0.045, 'motor10', GIZ);
      k.botao(T, 'frente', [0, 0.585], 0.09, 0.03, 0.03, PLASTICO);
      // limpador do vidro de trás
      f.tinta(PRETO);
      const a = c.vigia.em(0.86, 0);
      f.tubo([[0, a[1], a[2] - 0.03], [0.12, a[1] + 0.05, a[2] - 0.01], [0.36, a[1] + 0.1, a[2] + 0.02]], 0.005, 4);
    });
  },
  recheio(k, h) {
    motorDagua(h, k.nivel, { p: [0.02, 0.46, 1.23], giro: Math.PI / 2, cilindros: 4, tampa: { cor: '#2c4a8c', rug: 0.4, metal: 0.3 }, filtro: 'redondo', radiador: [0.05, 0.5, 1.6], parede: 0.88, meia: 0.62 });
    if (k.nivel > 2) return;
    ferramentas(h, [0.28, 0.29, -1.52], 0.2);
    galao(h, [-0.3, 0.29, -1.55], -0.2);
    macaco(h, [0, 0.29, -1.42], 0.1);
  },
};

export const UNICO = montaCarro(PROJETO);
