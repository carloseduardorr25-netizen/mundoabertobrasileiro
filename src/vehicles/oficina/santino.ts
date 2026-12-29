import { BRANCA, PLASTICO, PRATA, TINTA, type Projeto, montaCarro } from './carro';
import { estepe, ferramentas, macaco, motorDagua, triangulo } from './carro-aberto';
import { riscaLado } from './carroceria';
import { passos } from './conta';
import { friso, meiaCana } from './lataria';
import { PRETO, calotao } from './roda';

/** Táxi Santino: o sedã quadrado, amarelo com a faixa branca. 4,53 m por 1,70 por 1,42, com 2,55 entre os eixos. */
const PROJETO: Projeto = {
  medidas: {
    planta: [[2.12, 0.77], [1.96, 0.815], [1.4, 0.84], [0.4, 0.85], [-0.5, 0.85], [-1.15, 0.844], [-1.95, 0.818], [-2.2, 0.79]],
    borda: [[2.12, 0.7, 0.772], [1.4, 0.748, 0.852], [0.88, 0.764, 0.9], [0, 0.774, 0.912], [-1.0, 0.77, 0.922], [-1.5, 0.762, 0.928], [-2.2, 0.722, 0.922]],
    saia: [[2.12, 0.42], [1.85, 0.33], [1.4, 0.28], [0, 0.25], [-1.15, 0.28], [-1.85, 0.36], [-2.2, 0.44]],
    corte: [[0, 0], [0.045, -0.02], [0.1, -0.005], [0.26, 0.002], [0.44, 0.005], [0.48, -0.002], [0.8, -0.01], [0.94, -0.028], [1, -0.06]],
    deita: [0.06, 0.04],
    frente: [[0.42, 2.145], [0.56, 2.16], [0.7, 2.155], [0.78, 2.13]],
    capo: [[0.82, 1.9], [0.872, 1.4], [0.918, 0.95]],
    colunas: [0.88, -1.44],
    teto: [[1.358, 0.25], [1.402, -0.08], [1.415, -0.5], [1.4, -0.95], [1.368, -1.14]],
    beira: [[0.592, 1.33, 0.21], [0.614, 1.37, -0.12], [0.618, 1.382, -0.5], [0.61, 1.366, -0.95], [0.592, 1.336, -1.17]],
    mala: [[0.945, -1.5], [0.95, -1.85], [0.93, -2.2]],
    tras: [[0.932, -2.205], [0.8, -2.228], [0.6, -2.232], [0.44, -2.2]],
    redondo: { frente: 7, tras: 7, vidro: 2.6, teto: 3, capo: 3 },
  },
  // (a faixa branca do táxi)
  bandas: [[0, 0.27, TINTA], [0.27, 0.56, BRANCA], [0.56, 1, TINTA]],
  rodas: { z: [1.4, -1.15], x: 0.735, raio: 0.3, largura: 0.175, aro: 0.178, tinta: { cor: '#8f9395', rug: 0.5, metal: 0.4 }, calota: 0.05, arco: 0.355, capa: (f, nivel) => calotao(f, nivel, 0.178, 0.175, 10, { cor: '#c3c6c8', rug: 0.3, metal: 0.4 }) },
  porta: [[0.66, 0.89, 0.02], [0.66, 0.345, 0.06], [-0.24, 0.34, 0.04], [-0.24, 1.342, 0.02], [0.155, 1.322, 0.05]],
  atras: { longe: 0.44, cont: [[-0.252, 0.9, 0], [-0.252, 0.34, 0.04], [-0.68, 0.34, 0.05], [-1.03, 0.69, 0.05], [-1.03, 0.93, 0], [-0.94, 1.33, 0.05], [-0.252, 1.342, 0.02]] },
  vidros: [
    { cont: [[0.575, 0.94, 0.02], [-0.195, 0.948, 0.03], [-0.195, 1.31, 0.03], [0.155, 1.29, 0.05]], em: 'porta' },
    { cont: [[-0.297, 0.95, 0.03], [-0.965, 0.96, 0.04], [-0.88, 1.298, 0.06], [-0.297, 1.31, 0.03]], em: 'atras' },
  ],
  quadros: { frente: [0.42, 0.2, 0.32], tras: [0.55, 0.35, 0.4] },
  tampa: { ate: 0.62, meia: 0.36, abre: 1.05, vidro: false },
  capo: 0.9,
  assento: [0.36, 0.4, -0.1],
  piso: 0.265,
  volante: { p: [0.36, 0.89, 0.37], giro: 0.42, raio: 0.19 },
  painel: { y: 0.92, z: 0.6, meia: 0.71, tinta: { cor: '#33302d', rug: 0.75 }, estilo: 'quadrado' },
  cores: { forro: { cor: '#b7ae9c', rug: 0.95 }, banco: { cor: '#4a4038', rug: 0.85 }, meio: { cor: '#85725d', rug: 0.95 }, estampa: 'tecido' },
  atrasBanco: [[-0.95, 0.41]],
  encosto: { alto: 0.55, cabeca: true },
  macaneta: { y: 0.82, tipo: 'preta' },
  retrovisor: { p: [0.5, 0.925], tipo: 'caixa', tinta: PLASTICO },
  farois: [-0.53, 0.53].map((x) => ({ p: [x, 0.64, 2.165], r: [0.12, 0.07] })),
  lanternas: [-0.57, 0.57].map((x) => ({ p: [x, 0.77, -2.245], r: [0.16, 0.08] })),
  letreiro: true,
  veste(k) {
    const { f, g, c, perto, nivel } = k;
    const { frente: F, tras: T, lado: L } = c;
    k.dois(() => {
      k.grade(F, [[0, 0.575], [0.37, 0.575], [0.37, 0.7], [0, 0.705]], 6, PLASTICO, 0.01, PRETO);
      k.lente(F, 'frente', [[0.385, 0.565], [0.655, 0.565], [0.65, 0.71], [0.385, 0.712]], { figura: 'farol', tinta: { cor: '#ffffff', metal: 0.5, rug: 0.16 }, moldura: PRETO, w: 0.014, vidro: true });
      k.lente(F, 'frente', [[0.668, 0.566], [0.735, 0.566], [0.72, 0.708], [0.664, 0.71]], { tinta: { cor: '#df8213', rug: 0.12 }, n: 2 });
      k.lente(T, 'frente', [[0.758, 0.665], [0.38, 0.665], [0.38, 0.872], [0.745, 0.872]], { figura: 'lanternaDeitada', tinta: { cor: '#ffffff', rug: 0.14 }, moldura: PRETO, w: 0.012 });
    });
    const perfil: [number, number][] = [[0.085, -0.04], [0.08, -0.002], [0.055, 0.01], [-0.055, 0.01], [-0.085, -0.004], [-0.095, -0.045]];
    k.parachoque([[0, 2.225], [0.4, 2.22], [0.66, 2.19], [0.8, 2.11], [0.855, 1.95], [0.862, 1.775]], 0.455, perfil, PLASTICO, { y: 0.02, h: 0.035, tinta: { cor: '#9a9c9d', metal: 0.6, rug: 0.4 } });
    k.parachoque([[0, -2.3], [0.4, -2.295], [0.66, -2.27], [0.8, -2.19], [0.85, -2.05], [0.862, -1.55]], 0.48, perfil, PLASTICO, { y: 0.02, h: 0.035, tinta: { cor: '#9a9c9d', metal: 0.6, rug: 0.4 } });
    k.placa(0.44, 2.242, 1, 'placaTaxi');
    k.na(8, () => k.placa(0.735, -2.243, -1, 'placaTaxi', 0.02));
    // caixa do letreiro no teto, presa por duas travas
    const y = 1.415;
    f.tinta({ cor: '#fbfaf2', rug: 0.35 });
    f.luz = 1;
    f.em([0, y + 0.1, -0.365], [0, 0, 0], () => f.caixa(0.58, 0.15, 0.13, nivel < 2 ? 0.02 : 0, 1));
    f.luz = 0;
    if (nivel < 3) {
      f.tinta(PRETO);
      f.em([0, y + 0.02, -0.365], [0, 0, 0], () => f.caixa(0.62, 0.025, 0.17, 0.006));
    }
    const h = perto ? g : f;
    h.tinta({ cor: '#ffffff', rug: 0.35 }, 1);
    h.luz = 1;
    h.adesivo([0, y + 0.1, -0.2985], 0.5, 0.125, [0, 0, 1], [0, 1, 0], 'taxi');
    h.adesivo([0, y + 0.1, -0.4315], 0.5, 0.125, [0, 0, -1], [0, 1, 0], 'taxi');
    h.luz = 0;
    if (nivel === 3) return;
    k.dois(() => {
      f.tinta(PLASTICO);
      for (const [a, b, peca] of [[1.02, 0.68, 0], [0.64, -0.22, 5], [-0.27, -0.86, 10]]) k.na(peca, () => friso(f, riscaLado(c, passos(perto ? 5 : 2, a, b).map((z) => [z, 0.535])), meiaCana(0.036, 0.012, 2), { tampas: true }));
    });
    k.limpadores([[[0.16, 1.2], [0.7, -0.6], [1.5, -3.2]], [[0.16, 4.2], [0.6, 2.4], [1.2, 0.2]]]);
    if (!perto) return;
    // letreiros nas portas
    for (const s of [1, -1] as const) {
      k.na(s > 0 ? 5 : 6, () => k.letreiro(L, 'lado', [0.24, 0.665], 0.36, 0.115, 'frota', { cor: '#17181a', rug: 0.96 }, { lado: s }));
      k.na(s > 0 ? 10 : 11, () => k.letreiro(L, 'lado', [-0.6, 0.665], 0.26, 0.095, 'taxi', { cor: '#ffffff', rug: 0.35 }, { lado: s }));
    }
    k.antena([-0.71, 0.88, 1.05], [-0.72, 1.55, 0.9]);
    k.escape(0.45, 0.27, -2.27, 0.021);
    k.letreiro(F, 'frente', [0, 0.64], 0.09, 0.09, 'emblema', PRATA, { afasta: 0.022 });
    k.na(8, () => {
      k.letreiro(T, 'frente', [0.22, 0.87], 0.17, 0.045, 'nomeSantino', { cor: '#17181a', rug: 0.96 });
      k.botao(T, 'frente', [0, 0.65], 0.09, 0.025, 0.025, PLASTICO);
    });
    // taxímetro em cima do painel
    f.tinta(PRETO);
    f.em([-0.04, 0.975, 0.66], [0, 0.1, 0], () => {
      f.caixa(0.17, 0.09, 0.07, 0.01);
      f.tinta({ cor: '#ffffff', rug: 0.3 });
      f.em([0, 0, -0.0356], [0, Math.PI, 0], () => f.adesivo([0, 0, 0], 0.155, 0.08, [0, 0, 1], [0, 1, 0], 'taximetro'));
    });
  },
  recheio(k, h) {
    motorDagua(h, k.nivel, { p: [0, 0.44, 1.35], giro: 0, cilindros: 4, tampa: { cor: '#3a3d40', rug: 0.35, metal: 0.4 }, filtro: 'caixa', radiador: [0, 0.54, 1.95], parede: 0.9, meia: 0.64 });
    if (k.nivel > 2) return;
    estepe(h, k.nivel, k, [-0.18, 0.5, -1.74], [0, 0, Math.PI / 2]);
    if (k.nivel > 1) return;
    ferramentas(h, [0.36, 0.4, -1.68], 1.35);
    macaco(h, [0.05, 0.4, -2.03], 0.1);
    triangulo(h, [0.42, 0.4, -1.98], [-0.3, -0.4, 0]);
  },
};

export const SANTINO = montaCarro(PROJETO);
