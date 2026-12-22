import { PRATA, type Projeto, montaCarro } from './carro';
import { estepe, ferramentas, galao, macaco, motorDagua } from './carro-aberto';
import { corre, riscaLado } from './carroceria';
import { type V2, passos, soma } from './conta';
import type { Tinta } from './forja';
import { friso, meiaCana } from './lataria';
import { CROMO, PRETO } from './roda';

/** Opalino 67: o cupê grande e cromado, com motor de seis cilindros. 4,60 m por 1,76 por 1,40, com 2,67 entre os eixos. */
const LENTE: Tinta = { cor: '#ffffff', rug: 0.12 };

const PROJETO: Projeto = {
  medidas: {
    planta: [[2.2, 0.8], [2.04, 0.846], [1.42, 0.866], [0.4, 0.874], [-0.4, 0.876], [-1.25, 0.872], [-1.95, 0.832], [-2.22, 0.79]],
    borda: [[2.2, 0.735, 0.79], [1.42, 0.762, 0.846], [0.86, 0.77, 0.878], [0, 0.772, 0.888], [-0.55, 0.77, 0.902], [-1.0, 0.768, 0.932], [-1.5, 0.752, 0.93], [-2.22, 0.7, 0.862]],
    saia: [[2.2, 0.45], [1.95, 0.36], [1.42, 0.3], [0, 0.265], [-1.25, 0.3], [-1.9, 0.38], [-2.22, 0.46]],
    corte: [[0, 0], [0.04, -0.018], [0.09, 0.001], [0.26, 0.006], [0.33, -0.003], [0.6, 0], [0.86, -0.022], [1, -0.075]],
    deita: [0.03, 0.12],
    frente: [[0.45, 2.225], [0.6, 2.24], [0.72, 2.238], [0.8, 2.215]],
    capo: [[0.85, 1.98], [0.895, 1.42], [0.925, 0.94]],
    colunas: [0.86, -1.46],
    teto: [[1.34, 0.2], [1.386, -0.1], [1.394, -0.45], [1.358, -0.9]],
    beira: [[0.605, 1.308, 0.165], [0.628, 1.352, -0.13], [0.63, 1.36, -0.45], [0.602, 1.318, -0.93]],
    mala: [[0.952, -1.53], [0.95, -1.85], [0.87, -2.23]],
    tras: [[0.872, -2.225], [0.8, -2.262], [0.62, -2.262], [0.46, -2.215]],
    redondo: { frente: 6, tras: 6, vidro: 2.3, teto: 2.4, capo: 2.8 },
  },
  rodas: { z: [1.42, -1.25], x: 0.748, raio: 0.32, largura: 0.18, aro: 0.184, tinta: { cor: '#2c2d2f', rug: 0.35, metal: 0.3 }, calota: 0.135, arco: 0.378, capa: (f, nivel) => {
    // faixa branca do pneu e sobrearo cromado
    if (nivel > 2) return;
    f.tinta({ cor: '#e9e7df', rug: 0.8 });
    f.torno([[0.262, 0.0925], [0.226, 0.0915]], nivel ? 22 : 30);
    f.tinta(CROMO);
    f.torno([[0.19, 0.078], [0.186, 0.088], [0.17, 0.08], [0.158, 0.06]], nivel ? 22 : 30);
  } },
  porta: [[0.66, 0.868, 0.02], [0.66, 0.37, 0.06], [-0.63, 0.365, 0.05], [-0.63, 1.322, 0.02], [0.115, 1.302, 0.06]],
  vidros: [
    { cont: [[0.57, 0.912, 0.02], [-0.595, 0.932, 0.02], [-0.595, 1.292, 0.02], [0.115, 1.272, 0.06]], em: 'porta' },
    { cont: [[-0.665, 0.935, 0.02], [-1.13, 0.965, 0.04], [-0.88, 1.268, 0.07], [-0.665, 1.29, 0.02]] },
  ],
  quadros: { frente: [0.42, 0.2, 0.32], tras: [0.7, 0.35, 0.35] },
  tampa: { ate: 0.6, meia: 0.4, abre: 1.05, vidro: false },
  capo: 0.9,
  assento: [0.37, 0.38, -0.15],
  piso: 0.26,
  volante: { p: [0.37, 0.87, 0.34], giro: 0.42, raio: 0.2, tinta: { cor: '#e8e0cc', rug: 0.35 } },
  painel: { y: 0.9, z: 0.6, meia: 0.72, tinta: { cor: '#1f1a17', rug: 0.6 }, estilo: 'antigo' },
  cores: { forro: { cor: '#c7bda8', rug: 0.95 }, banco: { cor: '#54251c', rug: 0.5 }, meio: { cor: '#7c3a2c', rug: 0.55 } },
  atrasBanco: [[-0.98, 0.39]],
  encosto: { alto: 0.52, cabeca: false },
  macaneta: { y: 0.79, tipo: 'cromada' },
  retrovisor: { p: [0.5, 0.9], tipo: 'redondo', tinta: CROMO },
  farois: [-0.64, 0.64].map((x) => ({ p: [x, 0.655, 2.235], r: [0.088, 0.088] })),
  lanternas: [-0.69, 0.69, -0.51, 0.51].map((x) => ({ p: [x, 0.725, -2.28], r: [0.06, 0.06] })),
  veste(k) {
    const { f, c, perto, nivel } = k;
    const { frente: F, tras: T, lado: L } = c;
    k.dois(() => {
      k.grade(F, [[0, 0.575], [0.525, 0.575], [0.525, 0.735], [0, 0.738]], 7, { cor: '#b9bdbf', metal: 1, rug: 0.24 }, 0.009, CROMO);
      if (nivel === 3) {
        f.tinta({ cor: '#d9dcd8', rug: 0.2 });
        f.em([0.64, 0.655, 2.235], [0, 0, 0], () => f.disco(0.09, 8));
        f.tinta({ cor: '#8e1712', rug: 0.25 });
        for (const x of [0.51, 0.69]) f.em([x, 0.725, -2.268], [0, Math.PI, 0], () => f.disco(0.065, 8));
        return;
      }
      k.farolRedondo(0.64, 0.655, 2.228, 0.088);
      for (const x of [0.51, 0.69]) {
        f.em([x, 0.725, -2.262], [0, Math.PI / 2, 0], () => {
          f.tinta(CROMO);
          f.torno([[0.07, -0.03], [0.068, 0.008], [0.06, 0.008]], k.s(18));
        });
        f.tinta(x < 0.6 ? { cor: '#b3140f', rug: 0.12 } : LENTE);
        f.em([x, 0.725, -2.266], [0, Math.PI, 0], () => f.disco(0.061, k.s(18), x < 0.6 ? undefined : 'lanterna', 0.016));
      }
      // pisca embaixo do farol
      k.lente(F, 'frente', [[0.56, 0.49], [0.72, 0.49], [0.72, 0.53], [0.56, 0.53]], { tinta: { cor: '#df8213', rug: 0.12 }, n: 2, m: 1 });
      // frisos cromados: lateral, soleira, cintura e arcos das rodas
      f.tinta(CROMO);
      const corrida = (de: number, ate: number, y: (z: number) => number, peca: number, w: number, h: number) => k.na(peca, () => friso(f, riscaLado(c, passos(perto ? 8 : 3, de, ate).map((z): V2 => [z, y(z)])), meiaCana(w, h, 2), { tampas: true }));
      const cinta = () => 0.6;
      for (const [a, b, p] of [[2.05, 1.8, 0], [1.03, 0.68, 0], [0.64, -0.61, 5], [-0.65, -0.86, 0], [-1.64, -2.1, 0]]) corrida(a, b, cinta, p, 0.014, 0.006);
      corrida(1.0, -0.84, (z) => 0.3 + 0.012 * Math.abs(z), 0, 0.04, 0.008);
      k.na(0, () => friso(f, corre(c.janelas, passos(perto ? 10 : 4, 0.04, 0.96).map((u) => [u, 0.02])), meiaCana(0.013, 0.006, 2), { tampas: true }));
    });
    const lamina: V2[] = [[0.062, -0.02], [0.056, 0], [0.03, 0.012], [-0.03, 0.012], [-0.056, 0], [-0.062, -0.02]];
    k.parachoque([[0, 2.335], [0.4, 2.33], [0.66, 2.305], [0.82, 2.22], [0.885, 2.08], [0.892, 1.98]], 0.5, lamina, CROMO);
    k.parachoque([[0, -2.355], [0.4, -2.35], [0.66, -2.325], [0.81, -2.24], [0.872, -2.1], [0.88, -1.98]], 0.53, lamina, CROMO);
    k.placa(0.39, 2.32, 1, 'placaOpalino');
    k.placa(0.395, -2.34, -1, 'placaOpalino');
    if (nivel === 3) return;
    k.dois(() => {
      f.tinta(PRETO);
      for (const z of [2.27, -2.29]) f.em([0.42, 0.5, z], [0, 0, 0], () => f.caixa(0.05, 0.05, 0.12, 0.008));
    });
    k.limpadores([[[0.12, 1.0], [0.6, -0.7], [1.3, -3.2]], [[0.12, 4.0], [0.55, 2.2], [1.1, 0.1]]]);
    if (!perto) return;
    k.antena([-0.72, 0.86, 1.05], [-0.735, 1.6, 0.92]);
    k.escape(0.5, 0.3, -2.3, 0.024);
    // enfeite no bico do capô e letreiros
    k.na(7, () => {
      const [a, b, d] = corre(c.capo!, [[0.03, 0], [0.12, 0], [0.2, 0]]);
      f.tinta(CROMO);
      f.tubo([soma(a.p, a.n, 0.012), soma(b.p, b.n, 0.03), soma(d.p, d.n, 0.008)], (t) => 0.011 - t * 0.006, 8, { tampas: true });
      friso(f, corre(c.capo!, passos(8, 0.2, 0.97).map((u) => [u, 0])), meiaCana(0.012, 0.005, 2), { tampas: true });
    });
    k.letreiro(F, 'frente', [0, 0.655], 0.095, 0.095, 'emblema', PRATA, { afasta: 0.022 });
    for (const s of [1, -1] as const) k.letreiro(L, 'lado', [0.86, 0.72], 0.2, 0.06, 'nomeOpalino', PRATA, { lado: s });
    k.na(8, () => {
      k.letreiro(T, 'frente', [0.2, 0.8], 0.24, 0.065, 'nomeOpalino', PRATA);
      k.letreiro(T, 'frente', [-0.28, 0.8], 0.11, 0.06, 'motor41', PRATA);
      k.botao(T, 'frente', [0, 0.66], 0.05, 0.05, 0.02, CROMO);
    });
  },
  recheio(k, h) {
    motorDagua(h, k.nivel, { p: [0, 0.44, 1.38], giro: 0, cilindros: 6, tampa: { cor: '#c2521a', rug: 0.35 }, filtro: 'redondo', radiador: [0, 0.55, 2.02], parede: 0.9, meia: 0.62 });
    if (k.nivel > 2) return;
    estepe(h, k.nivel, k, [-0.2, 0.52, -1.72], [0, 0, Math.PI / 2]);
    if (k.nivel > 1) return;
    ferramentas(h, [0.33, 0.42, -1.65], 1.3);
    galao(h, [0.38, 0.42, -1.95], 0.4, '#c9a227');
    macaco(h, [0.1, 0.42, -2.02], 0.1);
  },
};

export const OPALINO = montaCarro(PROJETO);
