import { GIZ, PLASTICO, TINTA, type Projeto, montaCarro } from './carro';
import { ferramentas, galao, motorDagua, triangulo } from './carro-aberto';
import { linha } from './conta';
import type { Tinta } from './forja';
import { PRETO } from './roda';

/** Viatura: a caminhonete fechada da polícia, com sirene no teto. 4,60 m por 1,76 por 1,70, com 2,72 entre os eixos. */
const AZUL: Tinta = { cor: '#14397c', rug: 0.2 };
const TEXTO: Tinta = { cor: '#14397c', rug: 0.96 };
const AMARELO: Tinta = { cor: '#eeb51d', rug: 0.22 };

const PROJETO: Projeto = {
  medidas: {
    planta: [[2.08, 0.77], [1.92, 0.825], [1.42, 0.856], [0.4, 0.86], [-0.5, 0.862], [-1.3, 0.858], [-1.95, 0.838], [-2.18, 0.805]],
    borda: [[2.08, 0.695, 0.93], [1.42, 0.745, 1.015], [0.92, 0.772, 1.06], [0, 0.787, 1.08], [-1.0, 0.787, 1.092], [-2.18, 0.742, 1.1]],
    saia: [[2.08, 0.5], [1.86, 0.44], [1.42, 0.4], [0, 0.37], [-1.3, 0.4], [-1.9, 0.46], [-2.18, 0.52]],
    corte: [[0, 0], [0.045, -0.022], [0.11, -0.005], [0.3, 0.003], [0.55, 0.004], [0.6, -0.004], [0.85, -0.014], [0.95, -0.03], [1, -0.06]],
    deita: [0.1, 0.05],
    frente: [[0.5, 2.12], [0.66, 2.15], [0.83, 2.135], [0.94, 2.065]],
    capo: [[0.985, 1.85], [1.045, 1.42], [1.09, 1.0]],
    colunas: [0.92, -2.17],
    teto: [[1.625, 0.29], [1.682, -0.05], [1.698, -0.9], [1.685, -1.6], [1.645, -1.98]],
    beira: [[0.6, 1.592, 0.245], [0.628, 1.648, -0.1], [0.634, 1.664, -0.9], [0.626, 1.65, -1.6], [0.6, 1.605, -2.0]],
    mala: [],
    tras: [[1.105, -2.175], [0.9, -2.21], [0.7, -2.215], [0.52, -2.18]],
    redondo: { frente: 5, tras: 6, vidro: 2.5, teto: 3, capo: 2.8 },
    // para-lamas saltados em volta das rodas
    repuxa: ([x, y, z]) => {
      const d = Math.min(Math.hypot(z - 1.42, y - 0.36), Math.hypot(z + 1.3, y - 0.36));
      return [x + 0.022 * Math.exp(-(((d - 0.43) / 0.07) ** 2)), y, z];
    },
  },
  bandas: [[0, 0.3, TINTA], [0.3, 0.37, AMARELO], [0.37, 0.72, AZUL], [0.72, 1, TINTA]],
  rodas: { z: [1.42, -1.3], x: 0.745, raio: 0.36, largura: 0.215, aro: 0.2, tinta: { cor: '#c3c6c8', rug: 0.32, metal: 0.5 }, calota: 0.06, arco: 0.43 },
  porta: [[0.7, 1.05, 0.02], [0.7, 0.45, 0.06], [-0.22, 0.445, 0.04], [-0.22, 1.622, 0.03], [0.185, 1.588, 0.06]],
  atras: { cont: [[-0.232, 1.06, 0], [-0.232, 0.445, 0.04], [-0.76, 0.445, 0.05], [-1.14, 0.825, 0.05], [-1.14, 1.09, 0], [-1.1, 1.625, 0.04], [-0.232, 1.624, 0.03]] },
  vidros: [
    { cont: [[0.6, 1.105, 0.02], [-0.172, 1.115, 0.03], [-0.172, 1.588, 0.035], [0.185, 1.555, 0.06]], em: 'porta' },
    { cont: [[-0.28, 1.117, 0.03], [-1.085, 1.127, 0.03], [-1.055, 1.59, 0.04], [-0.28, 1.59, 0.03]], em: 'atras' },
    { cont: [[-1.235, 1.13, 0.03], [-2.04, 1.142, 0.05], [-1.89, 1.562, 0.07], [-1.235, 1.585, 0.04]] },
  ],
  quadros: { frente: [0.42, 0.2, 0.32], tras: [0.6, 0.4, 0.4] },
  tampa: { ate: 0.62, meia: 0.55, abre: 1.4, vidro: true },
  capo: 0.9,
  assento: [0.38, 0.66, -0.08],
  piso: 0.45,
  volante: { p: [0.38, 1.12, 0.38], giro: 0.46, raio: 0.195 },
  painel: { y: 1.1, z: 0.6, meia: 0.72, tinta: { cor: '#34373a', rug: 0.75 }, estilo: 'redondo' },
  cores: { forro: { cor: '#a9abaa', rug: 0.95 }, banco: { cor: '#33373d', rug: 0.88 }, meio: { cor: '#525a66', rug: 0.95 }, estampa: 'tecido' },
  atrasBanco: [[-0.98, 0.66]],
  encosto: { alto: 0.58, cabeca: true },
  macaneta: { y: 0.96, tipo: 'preta' },
  retrovisor: { p: [0.53, 1.09], tipo: 'caixa', tinta: PLASTICO },
  farois: [-0.55, 0.55].map((x) => ({ p: [x, 0.77, 2.14], r: [0.12, 0.08] })),
  lanternas: [-0.7, 0.7].map((x) => ({ p: [x, 0.86, -2.2], r: [0.06, 0.15] })),
  sirene: true,
  nomes: { tampa: ['Porta-malas', 'a tampa de trás'] },
  veste(k) {
    const { f, g, c, perto, nivel } = k;
    const { frente: F, tras: T, lado: L } = c;
    k.dois(() => {
      k.grade(F, [[0, 0.7], [0.395, 0.7], [0.395, 0.845], [0, 0.85]], 4, { cor: '#8c9092', metal: 0.7, rug: 0.35 }, 0.016, PRETO);
      k.lente(F, 'frente', [[0.41, 0.69], [0.66, 0.692], [0.65, 0.852], [0.41, 0.855]], { figura: 'farol', tinta: { cor: '#ffffff', metal: 0.5, rug: 0.16 }, moldura: PRETO, w: 0.014, vidro: true });
      k.lente(F, 'frente', [[0.672, 0.694], [0.735, 0.7], [0.715, 0.848], [0.663, 0.85]], { tinta: { cor: '#df8213', rug: 0.12 }, n: 2 });
      k.lente(T, 'frente', [[0.785, 0.68], [0.6, 0.68], [0.6, 1.03], [0.765, 1.03]], { figura: 'lanternaEmPe', tinta: { cor: '#ffffff', rug: 0.14 }, moldura: PRETO, w: 0.012 });
    });
    const perfil: [number, number][] = [[0.09, -0.05], [0.085, -0.004], [0.06, 0.01], [-0.06, 0.01], [-0.095, -0.006], [-0.105, -0.05]];
    k.parachoque([[0, 2.215], [0.4, 2.21], [0.66, 2.18], [0.81, 2.09], [0.868, 1.94], [0.875, 1.87]], 0.565, perfil, PLASTICO);
    k.parachoque([[0, -2.29], [0.4, -2.285], [0.66, -2.26], [0.81, -2.18], [0.862, -2.04], [0.872, -1.75]], 0.575, perfil, PLASTICO);
    k.placa(0.555, 2.232, 1, 'placaViatura');
    k.na(8, () => k.placa(0.73, -2.226, -1, 'placaViatura', 0.02));
    // sirene: base preta, lentes vermelha e azul e o alto-falante no meio
    const y = 1.705;
    f.tinta(PRETO);
    f.em([0, y + 0.03, -0.1], [0, 0, 0], () => f.caixa(1.12, 0.035, 0.28, nivel < 2 ? 0.01 : 0));
    f.em([0, y + 0.075, -0.1], [0, 0, 0], () => f.caixa(0.24, 0.08, 0.25, nivel < 2 ? 0.02 : 0));
    for (const [x, cor] of [[0.34, '#b80606'], [-0.34, '#143fb5']] as const) {
      const h = perto ? g : f;
      if (perto) {
        f.tinta({ cor: '#d5d8da', metal: 1, rug: 0.12 });
        for (const q of [-0.11, 0.09]) f.em([x + q, y + 0.075, -0.1], [0, 0.6, 0], () => f.caixa(0.012, 0.06, 0.12, 0));
      }
      h.tinta({ cor, rug: 0.06 }, perto ? 0.78 : 1);
      h.luz = x > 0 ? 2 : 3;
      h.em([x, y + 0.08, -0.1], [0, 0, 0], () => h.caixa(0.43, 0.09, 0.24, nivel < 2 ? 0.03 : 0, 1));
      h.luz = 0;
    }
    if (nivel === 3) return;
    k.dois(() => {
      f.tinta(PRETO);
      f.em([0.5, y - 0.005, -0.1], [0, 0, 0], () => f.caixa(0.05, 0.05, 0.2, 0.006));
    });
    k.limpadores([[[0.16, 1.2], [0.7, -0.6], [1.5, -3.2]], [[0.16, 4.2], [0.6, 2.4], [1.2, 0.2]]]);
    // quebra-mato
    f.tinta({ cor: '#1b1c1e', rug: 0.4, metal: 0.3 });
    k.dois(() => {
      f.tubo(linha([[0.36, 0.47, 2.2], [0.36, 0.5, 2.27], [0.35, 0.72, 2.275], [0.31, 0.86, 2.25], [0.2, 0.895, 2.24], [0, 0.9, 2.235]], perto ? 14 : 7), 0.022, perto ? 8 : 4);
      f.tubo([[0.355, 0.66, 2.275], [0, 0.66, 2.285]], 0.016, perto ? 7 : 4);
    });
    if (!perto) return;
    for (const s of [1, -1] as const) {
      // o nome corre pelas duas portas, dentro da faixa azul
      k.na(s > 0 ? 5 : 6, () => k.letreiro(L, 'lado', [0.24, 0.74], 0.72, 0.18, 'policia', GIZ, { lado: s }));
      k.na(s > 0 ? 10 : 11, () => k.letreiro(L, 'lado', [-0.62, 0.74], 0.2, 0.2, 'brasao', { cor: '#ffffff', rug: 0.96 }, { lado: s }));
      k.letreiro(L, 'lado', [-1.93, 0.735], 0.2, 0.12, 'fone190', GIZ, { lado: s });
    }
    k.na(7, () => {
      const l = c.capo!;
      const q = l.acha('cima', [0, 1.72], [0, 1, 0, 1]);
      const [p, n] = [l.em(q.u, 0), l.normal(q.u, 0)];
      g.tinta(TEXTO, 1);
      g.adesivo([0, p[1] + 0.012, p[2]], 0.62, 0.17, n, [0, 0.2, -1], 'policia');
    });
    k.na(8, () => {
      k.letreiro(T, 'frente', [0, 0.955], 0.6, 0.14, 'policia', TEXTO);
      k.botao(T, 'frente', [0, 0.655], 0.1, 0.03, 0.03, PLASTICO);
      f.tinta(PRETO);
      const a = c.vigia.em(0.86, 0);
      f.tubo([[0, a[1], a[2] - 0.03], [0.12, a[1] + 0.05, a[2] - 0.02], [0.4, a[1] + 0.1, a[2] + 0.005]], 0.005, 4);
    });
    k.antena([-0.5, 1.66, -1.7], [-0.52, 2.5, -1.95]);
    k.escape(0.5, 0.38, -2.26, 0.024);
    // rádio da polícia no painel
    f.tinta(PRETO);
    f.em([0, 0.9, 0.57], [0, 0, 0], () => f.caixa(0.2, 0.06, 0.08, 0.008));
    f.tinta({ cor: '#e0451f', rug: 0.3 });
    f.adesivo([0.05, 0.905, 0.5295], 0.05, 0.02, [0, 0, -1], [0, 1, 0], 'liso');
    f.tinta(PRETO);
    f.tubo(linha([[-0.07, 0.89, 0.53], [-0.08, 0.78, 0.47], [-0.12, 0.74, 0.46], [-0.14, 0.82, 0.5]], 12), 0.005, 4);
    f.em([-0.14, 0.86, 0.505], [0.2, 0, 0], () => f.caixa(0.05, 0.08, 0.03, 0.01));
  },
  recheio(k, h) {
    motorDagua(h, k.nivel, { p: [0, 0.6, 1.4], giro: 0, cilindros: 6, tampa: { cor: '#26282b', rug: 0.35, metal: 0.4 }, filtro: 'redondo', radiador: [0, 0.7, 1.93], parede: 0.96, meia: 0.64 });
    if (k.nivel > 2) return;
    ferramentas(h, [0.3, 0.48, -1.95], 0.1, '#33373b');
    galao(h, [-0.38, 0.48, -1.9], 0.3);
    triangulo(h, [0, 0.48, -1.85], [-0.3, 0.1, 0]);
    // dois cones
    for (const [x, z] of [[-0.08, -2.0], [-0.14, -1.72]]) {
      h.em([x, 0.48, z], [0, 0, 0], () => {
        h.tinta({ cor: '#d9571a', rug: 0.6 });
        h.em([0, 0.015, 0], [0, 0, 0], () => h.caixa(0.24, 0.03, 0.24, 0.006));
        h.em([0, 0, 0], [0, 0, Math.PI / 2], () => h.torno([[0.09, 0.03], [0.055, 0.17]], 12));
        h.tinta({ cor: '#f1f0ea', rug: 0.5 });
        h.em([0, 0, 0], [0, 0, Math.PI / 2], () => h.torno([[0.055, 0.17], [0.036, 0.26]], 12));
        h.tinta({ cor: '#d9571a', rug: 0.6 });
        h.em([0, 0, 0], [0, 0, Math.PI / 2], () => h.torno([[0.036, 0.26], [0.014, 0.36], [0, 0.36]], 12));
      });
    }
  },
};

export const VIATURA = montaCarro(PROJETO);
