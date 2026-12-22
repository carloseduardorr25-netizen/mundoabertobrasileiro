import { GIZ, P, PLASTICO, TINTA, type Projeto, montaCarro } from './carro';
import { type V2, type V3, linha, passos } from './conta';
import { giraEm } from './ficha';
import type { Forja, Tinta } from './forja';
import { ALUMINIO, BRANCO, bloco, chassi, cola, eixo, estribo, giroflex, lanternasDeTras, paraLama, pisca, refletivas, rodaDeCaminhao, tanque } from './grandes';
import { pino } from './pecas';
import { ACO, CROMO, ESCURO, PRETO } from './roda';

/** Bombeiros: o autobomba de cabine dupla, com escada e canhão d'água. 8,25 m por 2,40 por 3,20. */
const ARO: Tinta = { cor: '#d5d7d6', rug: 0.35, metal: 0.3 };
const LATAO: Tinta = { cor: '#c99a3a', metal: 0.9, rug: 0.28 };
const MANGUEIRA: Tinta = { cor: '#d8d2bd', rug: 0.95 };
const R = 0.5;
const EIXO = -2.02;
/** Corpo de trás: meia largura, embaixo, em cima, frente e fundo. */
const C = { x: 1.2, y0: 0.72, y1: 2.5, z0: 0.84, z1: -4.05 };

/** Porta de enrolar: lâminas de alumínio num quadro, na parede de lado (x) entre z0 e z1. */
function rolo(f: Forja, nivel: number, x: number, z0: number, z1: number, y0: number, y1: number): void {
  f.tinta(PRETO);
  bloco(f, [x - 0.02, y0, z0], [x + 0.004, y1, z1]);
  f.tinta(ALUMINIO);
  const n = nivel === 0 ? 16 : nivel === 1 ? 9 : nivel === 2 ? 4 : 1;
  const h = (y1 - y0 - 0.06) / n;
  for (let k = 0; k < n; k++) bloco(f, [x, y0 + 0.03 + h * k + (n > 1 ? 0.006 : 0), z0 - 0.03], [x + 0.016, y0 + 0.03 + h * (k + 1) - (n > 1 ? 0.006 : 0), z1 + 0.03]);
  if (nivel > 1) return;
  f.tinta(ACO);
  bloco(f, [x + 0.012, y0 + 0.1, (z0 + z1) / 2 + 0.2], [x + 0.036, y0 + 0.13, (z0 + z1) / 2 - 0.2]);
}

/** Rolo de mangueira deitado de pé, de frente para `lado`. */
function mangueira(f: Forja, p: V3, giro: V3, raio: number, larg: number, nivel: number): void {
  f.em(p, giro, () => {
    f.tinta(MANGUEIRA);
    const n = nivel < 2 ? 5 : 2;
    f.torno([[raio, -larg / 2], [raio, larg / 2], ...passos(n).slice(1).flatMap((t): V2[] => [[raio * (1 - t * 0.7), larg / 2 - 0.008], [raio * (1 - t * 0.7), larg / 2 + 0.004]])], nivel < 2 ? 18 : 9);
    f.tinta(LATAO);
    f.torno([[raio * 0.3, larg / 2], [raio * 0.24, larg / 2 + 0.03], [0, larg / 2 + 0.03]], 10);
  });
}

const PROJETO: Projeto = {
  medidas: {
    planta: [[3.94, 1.04], [3.82, 1.115], [3.55, 1.165], [2.9, 1.18], [2.0, 1.185], [1.0, 1.18]],
    borda: [[3.94, 0.99, 1.62], [3.82, 1.07, 1.625], [3.55, 1.12, 1.63], [2.9, 1.14, 1.63], [2.0, 1.145, 1.63], [1.0, 1.14, 1.63]],
    saia: [[3.94, 0.6], [3.5, 0.58], [2.62, 0.58], [2.0, 0.6], [1.0, 0.62]],
    corte: [[0, 0], [0.05, -0.012], [0.11, 0], [0.35, 0.003], [0.4, -0.006], [0.75, -0.003], [0.94, -0.016], [1, -0.04]],
    deita: [0.03, 0],
    frente: [[0.6, 4.04], [0.9, 4.075], [1.25, 4.075], [1.61, 4.02]],
    capo: [],
    colunas: [3.86, 1.02],
    teto: [[2.5, 3.7], [2.66, 3.48], [2.745, 3.0], [2.755, 2.0], [2.72, 1.0]],
    beira: [[0.93, 2.43, 3.64], [1.0, 2.545, 3.42], [1.035, 2.62, 2.95], [1.04, 2.63, 2.0], [1.02, 2.59, 1.02]],
    mala: [],
    tras: [[1.63, 0.97], [1.3, 0.965], [0.9, 0.965], [0.64, 0.975]],
    redondo: { frente: 5, vidro: 3.4, teto: 3.4, tras: 8 },
  },
  tintas: { teto: BRANCO },
  bandas: [[0, 0.42, TINTA], [0.42, 0.58, BRANCO], [0.58, 1, TINTA]],
  rodas: { z: [2.62, EIXO], x: 1.0, raio: R, largura: 0.27, aro: 0.29, tinta: ARO, calota: 0, arco: 0.59, faz: (f, nivel) => rodaDeCaminhao(f, nivel, { raio: R, largura: 0.27, aro: 0.29, tinta: ARO }) },
  porta: [[3.74, 1.62, 0.02], [3.74, 0.8, 0.06], [3.24, 0.8, 0.06], [2.76, 1.18, 0.06], [2.76, 2.5, 0.06], [3.5, 2.46, 0.1]],
  atras: { cont: [[2.6, 1.63, 0.02], [2.6, 1.2, 0.06], [2.06, 0.8, 0.06], [1.26, 0.8, 0.05], [1.26, 2.52, 0.06], [2.6, 2.52, 0.06]] },
  vidros: [
    { cont: [[3.64, 1.71, 0.03], [2.84, 1.71, 0.04], [2.84, 2.43, 0.05], [3.43, 2.39, 0.1]], em: 'porta' },
    { cont: [[2.5, 1.71, 0.05], [1.37, 1.71, 0.05], [1.37, 2.43, 0.05], [2.5, 2.43, 0.05]], em: 'atras' },
  ],
  quadros: { frente: [0.36, 0.2, 0.3], tras: [2.2, 1.0, 1.0] },
  assento: [0.62, 1.56, 2.92],
  piso: 1.12,
  volante: { p: [0.62, 1.98, 3.36], giro: 0.8, raio: 0.23 },
  painel: { y: 1.78, z: 3.6, meia: 1.0, tinta: { cor: '#2b2d2f', rug: 0.75 }, estilo: 'quadrado' },
  cores: { forro: { cor: '#b3b2ac', rug: 0.95 }, banco: { cor: '#26282b', rug: 0.7 }, meio: { cor: '#3b3f45', rug: 0.75 } },
  atrasBanco: [[1.52, 1.56]],
  encosto: { alto: 0.55, cabeca: true },
  macaneta: { y: 1.45, tipo: 'preta' },
  retrovisor: { p: [3.6, 1.63], tipo: 'alto', tinta: PLASTICO },
  farois: [-0.78, 0.78].map((x) => ({ p: [x, 0.95, 4.06], r: [0.16, 0.1] })),
  lanternas: [-0.86, 0.86].map((x) => ({ p: [x, 0.62, -4.14], r: [0.17, 0.05] })),
  sirene: true,
  nomes: { atras: ['Porta de trás', 'a porta de trás'] },
  pontas: [4.15, -4.15],
  degraus: [[1.16, 0.44, 3.42], [1.1, 0.78, 3.42]],
  veste(k) {
    const { f, c, perto, nivel } = k;
    const { frente: F, lado: L } = c;
    k.dois(() => {
      k.lente(F, 'frente', [[0.56, 0.84], [0.94, 0.85], [0.93, 1.05], [0.56, 1.05]], { figura: 'farol', tinta: { cor: '#ffffff', metal: 0.5, rug: 0.16 }, moldura: CROMO, w: 0.022, vidro: true });
      k.grade(F, [[0, 0.86], [0.5, 0.86], [0.5, 1.3], [0, 1.3]], 6, { cor: '#c9cccd', metal: 0.8, rug: 0.3 }, 0.022, CROMO);
      pisca(k, [0.76, 1.24, 4.05], [0, 0, 1], 0.2, 0.09, '#b80606', 3);
    });
    const perfil: V2[] = [[0.14, -0.04], [0.135, 0.004], [0.08, 0.016], [-0.1, 0.016], [-0.15, 0], [-0.16, -0.05]];
    k.parachoque([[0, 4.17], [0.5, 4.16], [0.84, 4.1], [1.04, 3.97], [1.15, 3.8], [1.175, 3.74]], 0.64, perfil, BRANCO);
    k.placa(0.62, 4.192, 1, 'placaBombeiros');
    giroflex(k, 2.735, 3.02, 1.75, ['#b80606', '#b80606']);

    // chassi, eixos e rodas de trás
    chassi(f, nivel, { z0: 3.8, z1: -4.0, y: 0.8, meia: 0.42, alto: 0.22 });
    eixo(f, nivel, EIXO, R, 0.85, 0.5);
    eixo(f, nivel, 2.62, R - 0.04, 0.85, 0.5);
    f.dosDois(() => {
      f.peca = P.tras;
      f.em([1.02, R, EIXO], [0, 0, 0], () => rodaDeCaminhao(f, nivel, { raio: R, largura: 0.25, aro: 0.29, tinta: ARO, dupla: true }));
      f.peca = 0;
      estribo(f, nivel, [1.12, 0.44, 3.42], 0.44);
      f.tinta(PRETO);
      bloco(f, [1.2, 0.44, 3.66], [1.16, 0.62, 3.62]);
      estribo(f, nivel, [1.12, 0.44, 1.65], 0.7);
      bloco(f, [1.2, 0.44, 1.98], [1.16, 0.64, 1.94]);
      bloco(f, [1.2, 0.44, 1.36], [1.16, 0.64, 1.32]);
    });
    tanque(f, nivel, [0.75, 0.46, -3.35], 0.2, 0.8);

    // ------------------------------------------------ corpo com os armários
    const cor = TINTA;
    f.tinta(cor);
    bloco(f, [-C.x + 0.02, 1.16, C.z0], [C.x - 0.02, C.y1, C.z1 + 0.62]);
    f.dosDois(() => {
      f.tinta(cor);
      // saias na frente e atrás da roda
      bloco(f, [0.5, C.y0 - 0.12, C.z0], [C.x - 0.02, 1.16, EIXO + 0.62]);
      bloco(f, [0.5, C.y0 - 0.12, EIXO - 0.62], [C.x - 0.02, 1.16, C.z1]);
      // cantos de trás, em volta do armário da bomba
      bloco(f, [0.86, 1.16, C.z1 + 0.63], [C.x - 0.02, C.y1, C.z1]);
      f.tinta(BRANCO);
      bloco(f, [C.x - 0.03, 1.12, C.z0], [C.x + 0.004, 1.24, C.z1]);
      paraLama(f, nivel, 0.99, 0.42, R, EIXO, 0.6, 2, 178);
      const z = [C.z0 - 0.1, -0.45, -1.35, -2.72, -2.86, C.z1 + 0.1];
      rolo(f, nivel, C.x - 0.02, z[0], z[1] + 0.06, 1.3, C.y1 - 0.1);
      rolo(f, nivel, C.x - 0.02, z[1] - 0.06, z[3] + 0.06, 1.3, C.y1 - 0.1);
      rolo(f, nivel, C.x - 0.02, z[4], z[5], 1.3, C.y1 - 0.1);
      if (nivel < 3) rolo(f, nivel, C.x - 0.02, C.z0 - 0.1, EIXO + 0.72, C.y0 - 0.04, 1.08);
      // corrimão do teto
      f.tinta(CROMO);
      if (nivel < 3) f.tubo([[1.08, C.y1, C.z0 - 0.15], [1.08, C.y1 + 0.15, C.z0 - 0.18], [1.08, C.y1 + 0.2, C.z0 - 0.28], [1.08, C.y1 + 0.2, C.z1 + 0.33], [1.08, C.y1 + 0.15, C.z1 + 0.23], [1.08, C.y1, C.z1 + 0.2]], 0.018, perto ? 6 : 3);
      pisca(k, [0.98, 2.38, C.z1 + 0.0], [0, 0, -1], 0.2, 0.09, '#b80606', 2);
      pisca(k, [C.x - 0.01, 2.45, 0.3], [1, 0, 0], 0.2, 0.07, '#b80606', 3);
      pisca(k, [C.x - 0.01, 2.45, -3.4], [1, 0, 0], 0.2, 0.07, '#b80606', 2);
    });
    // teto do corpo, com o tanque d'água e o canhão
    f.tinta(ALUMINIO);
    bloco(f, [-1.0, C.y1, C.z0 - 0.06], [1.0, C.y1 + 0.03, C.z1 + 0.06]);
    f.tinta(cor);
    bloco(f, [-0.62, C.y1 + 0.02, 0.5], [0.62, C.y1 + 0.24, -1.1], 0.03);
    f.tinta(CROMO);
    const c0: V3 = [0, C.y1 + 0.24, 0.05];
    pino(f, c0, [0, c0[1] + 0.3, 0.05], [[0, 0.12], [0.2, 0.12], [0.25, 0.07], [1, 0.07], [1, 0]], k.s(14));
    f.tinta(TINTA);
    f.tubo(linha([[0, c0[1] + 0.28, 0.02], [0, c0[1] + 0.36, 0.2], [0, c0[1] + 0.46, 0.7], [0, c0[1] + 0.56, 1.2]], perto ? 8 : 4), (t) => 0.075 - t * 0.03, perto ? 10 : 5);
    f.tinta(LATAO);
    pino(f, [0, c0[1] + 0.55, 1.16], [0, c0[1] + 0.6, 1.42], [[0, 0.04], [0.3, 0.05], [0.9, 0.06], [1, 0.055], [1, 0]], k.s(12));
    // escada comprida, deitada do lado esquerdo do teto
    if (nivel < 3) {
      f.tinta(ALUMINIO);
      const [ye, xe] = [C.y1 + 0.27, 0.62];
      for (const x of [xe, xe + 0.36]) bloco(f, [x, ye, C.z0 + 0.35], [x + 0.03, ye + 0.075, C.z1 - 0.1]);
      const n = perto ? 15 : 7;
      for (const t of passos(n)) bloco(f, [xe, ye + 0.02, C.z0 + 0.2 + (C.z1 - C.z0 - 0.2) * t], [xe + 0.36, ye + 0.05, C.z0 + 0.16 + (C.z1 - C.z0 - 0.2) * t]);
      f.tinta(PRETO);
      for (const z of [0.3, -1.6, -3.4]) bloco(f, [xe - 0.04, C.y1 + 0.02, z], [xe + 0.43, ye, z - 0.06]);
      // mangotes do outro lado
      f.tinta({ cor: '#1d1e20', rug: 0.7 });
      for (const x of [-0.72, -0.9]) f.tubo([[x, C.y1 + 0.12, C.z0 - 0.35], [x, C.y1 + 0.12, C.z1 + 0.5]], 0.075, perto ? 10 : 5, { tampas: true });
      f.tinta(LATAO);
      for (const x of [-0.72, -0.9]) for (const z of [C.z0 - 0.35, C.z1 + 0.5]) f.em([x, C.y1 + 0.12, z], [0, 0, 0], () => f.caixa(0.13, 0.13, 0.1, 0.02));
    }

    // ------------------------------------------------ traseira: tampa que sobe e mostra a bomba
    k.na(P.tampa, () => {
      f.tinta(cor);
      bloco(f, [-0.85, 1.18, C.z1 + 0.02], [0.85, C.y1 - 0.06, C.z1 - 0.02], 0.01);
      if (nivel === 3) return;
      f.tinta(ACO);
      bloco(f, [-0.16, 1.28, C.z1 - 0.015], [0.16, 1.32, C.z1 - 0.05], 0.008);
    });
    f.tinta(cor);
    bloco(f, [-0.86, C.y1 - 0.055, C.z1 + 0.6], [0.86, C.y1, C.z1]);
    bloco(f, [-0.52, 0.62, C.z1 + 0.06], [0.52, 1.17, C.z1]);
    f.tinta(ALUMINIO);
    bloco(f, [-1.15, 0.5, C.z1], [1.15, 0.56, C.z1 - 0.28], 0.008);
    f.dosDois(() => bloco(f, [0.62, 0.56, C.z1], [0.56, 0.62, C.z1 - 0.26]));
    lanternasDeTras(k, 0.84, 0.86, C.z1 - 0.03, 0.4);
    k.placa(0.86, C.z1 - 0.012, -1, 'placaBombeiros');
    if (nivel === 3) return;
    k.limpadores([[[0.14, 1.0], [0.6, -0.7], [1.4, -3.4]], [[0.14, 4.3], [0.55, 2.6], [1.1, 0.3]]]);
    for (const s of [1, -1] as const) {
      refletivas(f, [s * (C.x + 0.003), 1.18, C.z0 - 0.1], [s * (C.x + 0.003), 1.18, C.z1 + 0.1], [s, 0, 0], 0.055, nivel < 2 ? 9 : 5);
      cola(k, [s * (C.x - 0.018), 0.86, -3.35], 0.92, 0.2, [s, 0, 0], 'bombeiros', GIZ, 0.006);
      k.na(s > 0 ? P.portaE : P.portaD, () => k.letreiro(L, 'lado', [3.25, 1.34], 0.32, 0.32, 'brasaoFogo', { cor: '#ffffff', rug: 0.96 }, { lado: s, afasta: 0.01 }));
      k.na(s > 0 ? P.atrasE : P.atrasD, () => k.letreiro(L, 'lado', [1.95, 1.4], 0.98, 0.184, 'bombeiros', GIZ, { lado: s, afasta: 0.01 }));
    }
    k.letreiro(F, 'frente', [0, 1.46], 1.3, 0.244, 'bombeiros', GIZ, { afasta: 0.012 });
    k.na(P.tampa, () => {
      cola(k, [0, 1.95, C.z1 - 0.02], 1.4, 0.262, [0, 0, -1], 'bombeiros', GIZ, 0.006);
      cola(k, [0, 1.6, C.z1 - 0.02], 0.5, 0.3, [0, 0, -1], 'fone193', GIZ, 0.006);
    });
    if (!perto) return;
    k.escape(-0.75, 0.5, -3.2, 0.05);
    // corneta de ar no teto da cabine
    f.tinta(CROMO);
    for (const x of [-0.62, 0.62]) f.em([x, 2.78, 2.45], [0, -Math.PI / 2, 0], () => f.torno([[0, -0.2], [0.025, -0.2], [0.028, 0.12], [0.06, 0.26], [0.055, 0.26], [0.012, 0.1]].reverse() as V2[], 12));
  },
  recheio(k, h) {
    // armário de trás: a bomba, os registros, os relógios e as mangueiras
    const [z0, z1] = [C.z1 + 0.6, C.z1];
    h.tinta({ cor: '#8f9396', rug: 0.6, metal: 0.4 });
    h.superficie([-0.86, 0.86], [1.16, C.y1 - 0.05], (x, y) => [x, y, z0 + 0.01], { vira: true });
    for (const s of [1, -1]) h.superficie([z0, z1], [1.16, C.y1 - 0.05], (z, y) => [s * 0.858, y, z], { vira: s < 0 });
    h.superficie([-0.86, 0.86], [z0, z1], (x, z) => [x, C.y1 - 0.056, z]);
    h.tinta(ACO);
    h.superficie([-0.86, 0.86], [z0, z1], (x, z) => [x, 1.165, z], { vira: true });
    if (k.nivel > 2) return;
    const n = k.nivel < 2 ? 14 : 8;
    // corpo da bomba
    h.tinta({ cor: '#a31a16', rug: 0.4, metal: 0.2 });
    pino(h, [-0.5, 1.45, z0 - 0.22], [0.5, 1.45, z0 - 0.22], [[0, 0], [0, 0.15], [0.12, 0.19], [0.5, 0.21], [0.88, 0.19], [1, 0.15], [1, 0]], n + 4);
    // saídas com registro
    for (const x of [-0.55, -0.18, 0.18, 0.55]) {
      h.tinta(LATAO);
      pino(h, [x, 1.36, z0 - 0.3], [x, 1.36, z1 + 0.06], [[0, 0.055], [0.6, 0.055], [0.7, 0.075], [1, 0.075], [1, 0]], n);
      h.tinta({ cor: '#16181a', rug: 0.5 });
      pino(h, [x, 1.44, z1 + 0.2], [x, 1.58, z1 + 0.2], [[0, 0.014], [0.7, 0.014], [0.72, 0.05], [1, 0.05], [1, 0]], 10);
    }
    // painel com os relógios
    h.tinta({ cor: '#c9cccd', metal: 0.7, rug: 0.35 });
    bloco(h, [-0.6, 1.78, z0 - 0.08], [0.6, 2.02, z0 - 0.02], 0.01);
    for (const x of [-0.44, -0.22, 0, 0.22, 0.44]) {
      h.tinta(CROMO);
      h.em([x, 1.9, z0 - 0.084], [0, Math.PI / 2, 0], () => h.torno([[0.075, -0.004], [0.075, 0.014], [0.064, 0.014]], n));
      h.tinta({ cor: '#ffffff', rug: 0.3 });
      h.em([x, 1.9, z0 - 0.09], [0, Math.PI, 0], () => h.disco(0.066, n, 'relogio'));
    }
    // mangueiras enroladas em cima
    for (const x of [-0.6, -0.2, 0.2, 0.6]) mangueira(h, [x, 2.24, z0 - 0.32], [0, Math.PI / 2, 0], 0.17, 0.1, k.nivel);
    // machado, extintor e cone
    h.tinta({ cor: '#c4161c', rug: 0.3 });
    pino(h, [0.76, 1.18, z1 + 0.16], [0.76, 1.66, z1 + 0.16], [[0, 0.07], [0.86, 0.075], [0.96, 0.03], [1, 0]], n);
    h.tinta(ESCURO);
    h.tubo(linha([[0.76, 1.64, z1 + 0.16], [0.7, 1.66, z1 + 0.12], [0.68, 1.4, z1 + 0.1]], 5), 0.011, 5);
  },
  mais: {
    abre: [{ qual: 'tampa', nome: 'Bomba', artigo: 'a tampa da bomba', peca: P.tampa, ponta: [0.13, 1.3, C.z1 - 0.05], lugar: [0, -5.45], chega: 0.9, abaixa: 0, solta: 0.73 }],
    mexe(m, e) {
      giraEm(m[P.tampa], [0, C.y1 - 0.06, C.z1 + 0.0], [1, 0, 0], 1.55 * e.tampa);
    },
  },
};

export const BOMBEIROS = montaCarro(PROJETO);
