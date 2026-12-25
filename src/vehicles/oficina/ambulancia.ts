import { GIZ, PLASTICO, TINTA, type Projeto, montaCarro } from './carro';
import { motorDagua } from './carro-aberto';
import { type V2, linha, passos } from './conta';
import { riscaLado } from './carroceria';
import type { Forja, Tinta } from './forja';
import { NEUTRA, giroflex, pisca } from './grandes';
import { friso, meiaCana } from './lataria';
import { pino } from './pecas';
import { ACO, CROMO, PRETO } from './roda';

/** A peça da maca: some do salão quando a maca está na rua. */
export const MACA = 15;
/** Maca com o colchão, as grades e as rodinhas (a cabeceira na frente). */
export function macaDoSocorro(h: Forja, gomos: number): void {
  h.tinta(ACO);
  for (const s of [0.26, -0.26]) {
    h.tubo([[s, 0.52, 0.95], [s, 0.52, -0.95]], 0.016, 6, { tampas: true });
    h.tubo([[s, 0.16, 0.7], [s, 0.52, -0.6]], 0.013, 5);
    h.tubo([[s, 0.16, -0.7], [s, 0.52, 0.6]], 0.013, 5);
    h.tubo([[s, 0.12, 0.85], [s, 0.12, -0.85]], 0.013, 5);
    h.tubo(linha([[s * 1.02, 0.54, 0.3], [s * 1.02, 0.76, 0.24], [s * 1.02, 0.76, -0.24], [s * 1.02, 0.54, -0.3]], gomos), 0.01, 5);
  }
  for (const q of [0.85, -0.85]) h.tubo([[0.26, 0.12, q], [-0.26, 0.12, q]], 0.012, 5);
  h.tinta(PRETO);
  for (const s of [0.26, -0.26]) for (const q of [0.8, -0.8]) h.em([s, 0.055, q], [0, 0, 0], () => h.torno([[0, -0.018], [0.055, -0.018], [0.055, 0.018], [0, 0.018]].reverse() as V2[], 10));
  h.tinta({ cor: '#2a6f86', rug: 0.6 });
  h.em([0, 0.6, -0.12], [0, 0, 0], () => h.caixa(0.54, 0.1, 1.55, 0.03, 2));
  h.em([0, 0.7, 0.75], [-0.6, 0, 0], () => h.caixa(0.54, 0.09, 0.58, 0.03, 2));
  h.tinta({ cor: '#f0f0ec', rug: 0.9 });
  h.em([0, 0.86, 0.86], [-0.6, 0, 0], () => h.caixa(0.42, 0.08, 0.26, 0.035, 2));
  h.em([0, 0.655, -0.5], [0, 0, 0], () => h.caixa(0.5, 0.02, 0.66, 0.008));
  h.tinta({ cor: '#c4161c', rug: 0.7 });
  for (const q of [0.18, -0.55]) h.em([0, 0.658, q], [0, 0, 0], () => h.caixa(0.56, 0.02, 0.05, 0.004));
}

/** Ambulância: o furgão alto do socorro. 5,20 m por 1,98 por 2,45 (fora a sirene), com 3,10 entre os eixos. */
const VERMELHO: Tinta = { cor: '#c4161c', rug: 0.2 };
const LETRA: Tinta = { cor: '#c4161c', rug: 0.96 };

const PROJETO: Projeto = {
  medidas: {
    planta: [[2.36, 0.77], [2.22, 0.85], [1.95, 0.925], [1.55, 0.965], [0.6, 0.985], [-0.8, 0.988], [-2.0, 0.982], [-2.42, 0.965], [-2.54, 0.935]],
    borda: [[2.36, 0.68, 0.99], [2.1, 0.79, 1.08], [1.68, 0.875, 1.215], [1.2, 0.915, 1.26], [0.4, 0.935, 1.27], [-1.0, 0.94, 1.27], [-2.42, 0.925, 1.27], [-2.54, 0.9, 1.27]],
    saia: [[2.36, 0.46], [2.0, 0.42], [1.55, 0.4], [0, 0.38], [-1.55, 0.4], [-2.2, 0.44], [-2.54, 0.47]],
    corte: [[0, 0], [0.05, -0.018], [0.12, -0.004], [0.3, 0.002], [0.55, 0.003], [0.62, -0.004], [0.86, -0.012], [0.95, -0.028], [1, -0.06]],
    deita: [0.1, 0.02],
    frente: [[0.46, 2.48], [0.68, 2.53], [0.88, 2.52], [1.03, 2.44]],
    capo: [[1.085, 2.26], [1.2, 1.98], [1.315, 1.7]],
    colunas: [1.55, -2.5],
    teto: [[1.985, 0.99], [2.2, 0.72], [2.38, 0.3], [2.44, -0.4], [2.445, -1.4], [2.42, -2.1], [2.35, -2.44]],
    beira: [[0.68, 1.93, 0.96], [0.755, 2.05, 0.6], [0.79, 2.17, 0.15], [0.8, 2.215, -0.5], [0.8, 2.22, -1.4], [0.795, 2.2, -2.1], [0.775, 2.16, -2.42]],
    mala: [],
    tras: [[1.275, -2.585], [1.0, -2.61], [0.7, -2.61], [0.48, -2.575]],
    redondo: { frente: 4.5, capo: 2.8, vidro: 2.6, teto: 3.6, tras: 8 },
  },
  bandas: [[0, 0.17, TINTA], [0.17, 0.42, VERMELHO], [0.42, 0.5, TINTA], [0.5, 0.56, VERMELHO], [0.56, 1, TINTA]],
  rodas: { z: [1.58, -1.52], x: 0.835, raio: 0.345, largura: 0.21, aro: 0.205, tinta: { cor: '#c9cccd', rug: 0.32, metal: 0.4 }, calota: 0.085, arco: 0.415 },
  porta: [[1.12, 1.24, 0.02], [1.12, 0.47, 0.06], [0.1, 0.465, 0.05], [0.1, 1.965, 0.06], [0.78, 1.93, 0.12]],
  atras: { cont: [[0, 1.26, 0], [0, 0.465, 0.05], [-1.02, 0.465, 0.05], [-1.02, 2.06, 0.06], [0, 2.06, 0.06]], corre: 1.02 },
  vidros: [
    { cont: [[1.02, 1.32, 0.03], [0.17, 1.33, 0.04], [0.17, 1.9, 0.05], [0.7, 1.87, 0.1]], em: 'porta' },
    { cont: [[-0.12, 1.4, 0.05], [-0.9, 1.4, 0.05], [-0.9, 1.92, 0.05], [-0.12, 1.92, 0.05]], em: 'atras' },
  ],
  quadros: { frente: [0.45, 0.22, 0.36], tras: [1.5, 0.5, 1.35] },
  tampa: { ate: 0.56, meia: 0.8, abre: 1.75, vidro: true, folhas: true },
  capo: 0.95,
  assento: [0.44, 0.9, 0.42],
  piso: 0.6,
  volante: { p: [0.44, 1.34, 0.9], giro: 0.72, raio: 0.205 },
  painel: { y: 1.3, z: 1.12, meia: 0.84, tinta: { cor: '#3a3d40', rug: 0.75 }, estilo: 'redondo' },
  cores: { forro: { cor: '#c4c6c4', rug: 0.95 }, banco: { cor: '#2f3338', rug: 0.88 }, meio: { cor: '#4b5563', rug: 0.95 }, estampa: 'tecido', lateral: { cor: '#d3d6d3', rug: 0.8 } },
  atrasBanco: [],
  encosto: { alto: 0.6, cabeca: true },
  macaneta: { y: 1.09, tipo: 'preta' },
  retrovisor: { p: [0.86, 1.3], tipo: 'alto', tinta: PLASTICO },
  farois: [-0.58, 0.58].map((x) => ({ p: [x, 0.84, 2.48], r: [0.13, 0.1] })),
  lanternas: [-0.87, 0.87].map((x) => ({ p: [x, 0.95, -2.6], r: [0.05, 0.16] })),
  sirene: true,
  nomes: { tampa: ['Portas de trás', 'as portas de trás'], atras: ['Porta do lado', 'a porta do lado'] },
  veste(k) {
    const { f, g, c, perto, nivel } = k;
    const { frente: F, tras: T, lado: L } = c;
    k.dois(() => {
      k.grade(F, [[0, 0.76], [0.33, 0.76], [0.36, 0.93], [0, 0.95]], 3, PLASTICO, 0.02, PRETO);
      k.lente(F, 'frente', [[0.42, 0.72], [0.7, 0.75], [0.655, 0.95], [0.4, 0.92]], { figura: 'farol', tinta: { cor: '#ffffff', metal: 0.5, rug: 0.16 }, moldura: PRETO, w: 0.014, vidro: true });
      k.lente(T, 'frente', [[0.915, 0.78], [0.825, 0.78], [0.825, 1.12], [0.905, 1.12]], { figura: 'lanternaEmPe', tinta: { cor: '#ffffff', rug: 0.14 }, moldura: PRETO, w: 0.012, n: 2 });
    });
    const perfil: V2[] = [[0.1, -0.05], [0.095, -0.004], [0.06, 0.012], [-0.08, 0.012], [-0.12, -0.006], [-0.13, -0.05]];
    k.parachoque([[0, 2.6], [0.4, 2.585], [0.66, 2.53], [0.83, 2.41], [0.93, 2.2], [0.965, 2.02]], 0.545, perfil, PLASTICO);
    // estribo de trás, para subir com a maca
    f.tinta(PRETO);
    f.em([0, 0.47, -2.7], [0, 0, 0], () => f.caixa(1.6, 0.05, 0.24, nivel < 2 ? 0.01 : 0));
    k.placa(0.53, 2.62, 1, 'placaAmbulancia');
    k.na(8, () => {
      f.tinta({ cor: '#ffffff', rug: 0.5 });
      f.adesivo([0.42, 0.72, -2.616], 0.4, 0.13, [0, 0, -1], [0, 1, 0], 'placaAmbulancia');
    });
    giroflex(k, 2.27, 0.42, 1.3, ['#b80606', '#b80606']);
    // luzes que piscam nas quinas do teto
    k.dois(() => {
      k.na(8, () => pisca(k, [0.6, 2.19, -2.47], [0, 0, -1], 0.2, 0.08, '#b80606', 2));
      pisca(k, [0.85, 2.09, -0.3], [1, 0, 0], 0.22, 0.08, '#b80606', 3);
      pisca(k, [0.845, 2.09, -1.75], [1, 0, 0], 0.22, 0.08, '#b80606', 2);
    });
    if (nivel === 3) return;
    k.limpadores([[[0.12, 1.0], [0.6, -0.7], [1.4, -3.4]], [[0.12, 4.3], [0.55, 2.6], [1.1, 0.3]]]);
    // friso de borracha na lateral
    k.dois(() => {
      f.tinta(PLASTICO);
      for (const [a, b, peca] of [[1.08, 0.13, 5], [-0.03, -0.99, 10], [-1.98, -2.45, 0]] as const) k.na(peca, () => friso(f, riscaLado(c, passos(perto ? 4 : 2, a, b).map((z): V2 => [z, 0.6])), meiaCana(0.05, 0.014, 2)));
    });
    for (const s of [1, -1] as const) {
      // o nome corre na lateral, por cima da faixa
      k.letreiro(L, 'lado', [-1.5, 1.08], 0.9, 0.17, 'ambulancia', GIZ, { lado: s, afasta: 0.008 });
      k.na(s > 0 ? 5 : 6, () => k.letreiro(L, 'lado', [0.62, 1.09], 0.24, 0.144, 'fone192', GIZ, { lado: s, afasta: 0.008 }));
      k.letreiro(c.janelas, 'lado', [-1.5, 1.68], 0.44, 0.44, 'cruz', NEUTRA, { lado: s, afasta: 0.01 });
      k.letreiro(c.janelas, 'lado', [-2.06, 1.68], 0.36, 0.216, 'fone192', LETRA, { lado: s, afasta: 0.01 });
      k.na(s > 0 ? 8 : 12, () => k.letreiro(T, 'frente', [s * 0.42, 1.12], 0.62, 0.12, 'ambulancia', LETRA, { afasta: 0.008 }));
    }
    // na frente o nome sai ao contrário, para quem lê pelo retrovisor
    k.na(7, () => {
      const l = c.capo!;
      const q = l.acha('cima', [0, 1.98], [0, 1, 0, 1]);
      const [p, n] = [l.em(q.u, 0), l.normal(q.u, 0)];
      g.tinta(LETRA, 1);
      g.adesivo([0, p[1] + n[1] * 0.012, p[2] + n[2] * 0.012], 0.92, 0.17, n, [0, 1, 0], 'ambulancia', true);
    });
    if (!perto) return;
    k.escape(0.55, 0.32, -2.5, 0.026);
    // painel do rádio
    f.tinta(PRETO);
    f.em([0.02, 1.33, 1.16], [0.2, 0, 0], () => f.caixa(0.2, 0.07, 0.12, 0.012));
    // parede entre a cabine e a maca, com uma janelinha
    f.tinta({ cor: '#d8dad7', rug: 0.7 });
    f.em([0, 1.15, 0.02], [0, 0, 0], () => f.caixa(1.76, 1.1, 0.03, 0));
    k.dois(() => f.em([0.6, 1.85, 0.02], [0, 0, 0], () => f.caixa(0.46, 0.32, 0.03, 0)));
  },
  recheio(k, h) {
    motorDagua(h, k.nivel, { p: [0, 0.74, 1.95], giro: Math.PI / 2, cilindros: 4, tampa: { cor: '#2b2e33', rug: 0.4, metal: 0.3 }, filtro: 'caixa', radiador: [0, 0.76, 2.32], parede: 1.5, meia: 0.72 });
    // salão do socorro: chão, paredes claras, maca, banco, armário e oxigênio
    const [z0, z1] = [-0.02, -2.5];
    const z = (z0 + z1) / 2;
    h.tinta({ cor: '#8d9698', rug: 0.7 });
    h.em([0, 0.6, z], [0, 0, 0], () => h.caixa(1.8, 0.03, z0 - z1, 0));
    if (k.nivel > 2) return;
    // maca com o colchão, as grades e as rodinhas
    h.peca = MACA;
    h.em([0.12, 0.615, -1.42], [0, 0, 0], () => macaDoSocorro(h, k.nivel < 2 ? 9 : 5));
    h.peca = 0;
    // banco do socorrista, com assento de courino
    h.tinta({ cor: '#dcdedb', rug: 0.6 });
    h.em([-0.6, 0.79, -1.7], [0, 0, 0], () => h.caixa(0.42, 0.36, 1.3, 0.01));
    h.tinta({ cor: '#2a6f86', rug: 0.6 });
    h.em([-0.6, 1.0, -1.7], [0, 0, 0], () => h.caixa(0.42, 0.08, 1.28, 0.025, 2));
    // armário de remédios
    h.tinta({ cor: '#e8e9e6', rug: 0.45 });
    h.em([0.66, 1.72, -1.2], [0, 0, 0], () => h.caixa(0.3, 0.42, 1.9, 0.01));
    h.tinta({ cor: '#9fb4bb', rug: 0.15 });
    for (const q of passos(3)) h.em([0.506, 1.72, -0.5 - q * 1.4], [0, 0, 0], () => h.caixa(0.012, 0.34, 0.4, 0));
    if (k.nivel > 1) return;
    // cilindros de oxigênio, soro e o extintor
    for (const q of [-0.16, -0.36]) {
      h.tinta({ cor: '#2f7a45', rug: 0.35 });
      pino(h, [0.72, 0.62, q], [0.72, 1.36, q], [[0, 0.08], [0.02, 0.09], [0.86, 0.09], [0.95, 0.05], [0.97, 0.025], [1, 0.025], [1, 0]], 14);
      h.tinta(CROMO);
      h.em([0.72, 1.39, q], [0, 0, 0], () => h.caixa(0.05, 0.05, 0.05, 0.01));
    }
    h.tinta(ACO);
    h.tubo([[-0.2, 2.16, -0.3], [-0.2, 2.16, -2.3]], 0.012, 6);
    h.tubo([[-0.2, 2.16, -1.0], [-0.2, 1.98, -1.0]], 0.005, 4);
    h.tinta({ cor: '#dfe9ec', rug: 0.15 });
    h.em([-0.2, 1.86, -1.0], [0, 0.4, 0], () => h.caixa(0.11, 0.22, 0.04, 0.015, 2));
    h.tinta({ cor: '#c4161c', rug: 0.3 });
    pino(h, [-0.78, 0.62, -0.25], [-0.78, 1.02, -0.25], [[0, 0.06], [0.88, 0.065], [0.97, 0.03], [1, 0]], 12);
    // maletas
    h.tinta({ cor: '#d9621a', rug: 0.5 });
    h.em([-0.6, 1.15, -2.15], [0, 0.2, 0], () => h.caixa(0.26, 0.2, 0.36, 0.02));
    h.em([0.66, 0.72, -2.1], [0, -0.1, 0], () => h.caixa(0.26, 0.22, 0.4, 0.02));
  },
};

export const AMBULANCIA = montaCarro(PROJETO);
