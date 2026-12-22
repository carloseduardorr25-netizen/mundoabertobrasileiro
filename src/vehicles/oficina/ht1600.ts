import { type Kit, P, PLASTICO, PRATA, type Projeto, montaCarro } from './carro';
import { motorDagua } from './carro-aberto';
import { type V2, type V3, passos } from './conta';
import { giraEm, rodando } from './ficha';
import type { NomeFigura } from './figuras';
import type { Forja, Nivel, Tinta } from './forja';
import { NEUTRA, bloco, chassi, cola, eixo, estribo, lanternasDeTras, paraBarro, paraLama, refletivas, rodaDeCaminhao, tanque } from './grandes';
import { ACO, CROMO, PRETO } from './roda';

/** HT 1600: o caminhão bicudo de três eixos com carroceria de madeira. 8,70 m por 2,44 por 2,65. */
const MADEIRA: Tinta = { cor: '#8b5a2f', rug: 0.82 };
const TABUA: Tinta = { cor: '#9a6a3a', rug: 0.88 };
const VERDE: Tinta = { cor: '#1f6b3e', rug: 0.5 };
const AMARELO: Tinta = { cor: '#e8b820', rug: 0.5 };
const ARO: Tinta = { cor: '#e9e7de', rug: 0.35 };
const EIXOS: V2 = [-1.8, -3.02];
const R = 0.5;
/** Carroceria: meia largura, assoalho, alto da grade, frente e fundo. */
const C = { x: 1.22, y0: 1.26, y1: 1.86, z0: 1.22, z1: -4.3 };

/** Uma grade de madeira: tábuas pintadas entre travessas, no plano x = 0 (de `a` até `b` em z). */
function grade(f: Forja, nivel: Nivel, a: number, b: number, alto: number, montantes: number): void {
  const h = alto / 3;
  for (const i of [0, 1, 2]) {
    f.tinta(i === 1 ? AMARELO : VERDE);
    bloco(f, [-0.016, h * i + 0.012, a], [0.016, h * (i + 1) - 0.012, b]);
  }
  f.tinta(MADEIRA);
  for (const t of passos(nivel === 3 ? 2 : montantes)) {
    const z = a + (b - a) * (0.02 + 0.96 * t);
    bloco(f, [0.012, -0.12, z + 0.035], [0.055, alto + 0.02, z - 0.035]);
  }
  bloco(f, [-0.03, alto, a], [0.045, alto + 0.05, b]);
}

/** Frente, para-choque, degraus, buzinas e luzes do teto da cabine bicuda. */
export function cabineDoBicudo(k: Kit, placa: NomeFigura): void {
  const { f, perto, nivel } = k;
  const { frente: F } = k.c;
    k.dois(() => {
      k.grade(F, [[0, 0.88], [0.46, 0.88], [0.44, 1.3], [0, 1.32]], 6, { cor: '#17181a', rug: 0.6 }, 0.026, CROMO);
      k.lente(F, 'frente', [[0.54, 0.88], [0.82, 0.9], [0.79, 1.08], [0.54, 1.07]], { figura: 'farol', tinta: { cor: '#ffffff', metal: 0.5, rug: 0.16 }, moldura: PRETO, w: 0.018, vidro: true });
      k.lente(F, 'frente', [[0.56, 1.11], [0.78, 1.12], [0.765, 1.19], [0.555, 1.185]], { tinta: { cor: '#df8213', rug: 0.12 }, n: 2 });
    });
    const perfil: V2[] = [[0.13, -0.04], [0.125, 0.004], [0.07, 0.016], [-0.09, 0.016], [-0.14, 0], [-0.15, -0.05]];
    k.parachoque([[0, 4.28], [0.45, 4.265], [0.78, 4.19], [0.97, 4.06], [1.08, 3.9], [1.12, 3.84]], 0.66, perfil, { cor: '#e4e2da', rug: 0.35 });
    k.placa(0.62, 4.302, 1, placa);
    eixo(f, nivel, 3.22, R - 0.04, 0.85, 0.5);
    f.dosDois(() => {
      estribo(f, nivel, [1.12, 0.44, 2.1], 0.62);
      f.tinta(PRETO);
      bloco(f, [1.2, 0.44, 2.42], [1.16, 0.74, 2.38]);
      bloco(f, [1.2, 0.44, 1.82], [1.16, 0.74, 1.78]);
    });
    if (nivel < 3) k.limpadores([[[0.14, 1.0], [0.6, -0.7], [1.4, -3.2]], [[0.14, 4.3], [0.55, 2.6], [1.1, 0.3]]]);
    if (!perto) return;
    f.tinta(CROMO);
    for (const s of [1, -1]) {
      const p: V3 = [s * 0.3, 2.665, 1.86];
      f.em(p, [0, -Math.PI / 2, 0], () => f.torno([[0, -0.14], [0.02, -0.14], [0.022, 0.1], [0.05, 0.22], [0.046, 0.22], [0.01, 0.1]].reverse() as V2[], 12));
    }
    f.tinta({ cor: '#df8213', rug: 0.16 });
    for (const x of [-0.6, -0.3, 0, 0.3, 0.6]) f.em([x, 2.53 - Math.abs(x) * 0.07, 2.4 - Math.abs(x) * 0.04], [0.4, 0, 0], () => f.caixa(0.09, 0.035, 0.05, 0.01));
}

/** Medidas e peças da cabine: servem também para o cavalo da Carreta Vendaval. */
export const PROJETO: Projeto = {
  medidas: {
    planta: [[4.02, 0.9], [3.88, 1.0], [3.6, 1.085], [3.2, 1.125], [2.6, 1.14], [2.0, 1.145], [1.5, 1.135]],
    borda: [[4.02, 0.76, 1.37], [3.7, 0.87, 1.47], [3.2, 0.96, 1.585], [2.75, 1.03, 1.65], [2.0, 1.065, 1.67], [1.5, 1.06, 1.67]],
    saia: [[4.02, 0.64], [3.6, 0.62], [3.2, 0.62], [2.6, 0.64], [2.0, 0.7], [1.5, 0.74]],
    corte: [[0, 0], [0.05, -0.02], [0.12, -0.004], [0.35, 0.004], [0.42, -0.006], [0.75, -0.004], [0.93, -0.02], [1, -0.05]],
    deita: [0.09, 0],
    frente: [[0.64, 4.12], [0.9, 4.18], [1.2, 4.17], [1.42, 4.08]],
    capo: [[1.5, 3.85], [1.62, 3.42], [1.72, 3.0]],
    colunas: [2.72, 1.52],
    teto: [[2.42, 2.52], [2.55, 2.28], [2.61, 1.98], [2.6, 1.7], [2.55, 1.5]],
    beira: [[0.8, 2.35, 2.48], [0.89, 2.44, 2.25], [0.915, 2.485, 1.98], [0.91, 2.475, 1.7], [0.885, 2.43, 1.52]],
    mala: [],
    tras: [[1.67, 1.475], [1.3, 1.465], [1.0, 1.465], [0.76, 1.48]],
    redondo: { frente: 4.5, capo: 2.6, vidro: 2.6, teto: 3, tras: 7 },
    // para-lama saltado em volta da roda da frente
    repuxa: ([x, y, z]) => {
      const d = Math.hypot(z - 3.22, y - 0.5);
      return [x + 0.05 * Math.exp(-(((d - 0.63) / 0.1) ** 2)), y, z];
    },
  },
  rodas: { z: [3.22, EIXOS[0]], x: 0.99, raio: R, largura: 0.27, aro: 0.29, tinta: ARO, calota: 0, arco: 0.6, faz: (f, nivel) => rodaDeCaminhao(f, nivel, { raio: R, largura: 0.27, aro: 0.29, tinta: ARO }) },
  porta: [[2.56, 1.64, 0.02], [2.56, 0.86, 0.08], [1.66, 0.84, 0.05], [1.66, 2.38, 0.06], [2.32, 2.34, 0.1]],
  vidros: [{ cont: [[2.44, 1.74, 0.03], [1.74, 1.75, 0.04], [1.74, 2.31, 0.05], [2.25, 2.27, 0.1]], em: 'porta' }],
  quadros: { frente: [0.42, 0.26, 0.34], tras: [1.6, 0.9, 0.9] },
  capo: 0.85,
  assento: [0.52, 1.47, 1.98],
  piso: 1.08,
  volante: { p: [0.52, 1.9, 2.4], giro: 0.85, raio: 0.23 },
  painel: { y: 1.78, z: 2.6, meia: 0.95, tinta: { cor: '#2b2d2f', rug: 0.75 }, estilo: 'quadrado' },
  cores: { forro: { cor: '#a8a69e', rug: 0.95 }, banco: { cor: '#3a2d26', rug: 0.7 }, meio: { cor: '#6b4a35', rug: 0.75 } },
  atrasBanco: [],
  encosto: { alto: 0.52, cabeca: false },
  macaneta: { y: 1.36, tipo: 'preta' },
  retrovisor: { p: [2.42, 1.62], tipo: 'alto', tinta: PLASTICO },
  farois: [-0.68, 0.68].map((x) => ({ p: [x, 0.98, 4.12], r: [0.14, 0.1] })),
  lanternas: [-0.82, 0.82].map((x) => ({ p: [x, 0.92, -4.32], r: [0.17, 0.05] })),
  nomes: { capo: ['Motor', 'o capô do motor'] },
  pontas: [4.25, -4.35],
  degraus: [[1.2, 0.44, 2.1], [1.12, 0.78, 2.1]],
  veste(k) {
    const { f, c, perto, nivel } = k;
    const { frente: F } = c;
    cabineDoBicudo(k, 'placaHt1600');
    // chassi, eixos, tanque e estribos
    chassi(f, nivel, { z0: 3.9, z1: -4.2, y: 0.86, meia: 0.42, alto: 0.24 });
    f.dosDois(() => {
      for (const [z, peca] of [[EIXOS[0], P.tras], [EIXOS[1], P.tras2]]) {
        f.peca = peca;
        f.em([1.02, R, z], [0, 0, 0], () => rodaDeCaminhao(f, nivel, { raio: R, largura: 0.25, aro: 0.29, tinta: ARO, dupla: true }));
        f.peca = 0;
      }
      if (nivel < 3) paraBarro(f, 0.96, 0.62, -3.72, 0.56, 0.72);
      paraLama(f, nivel, 0.92, 0.6, 0.52, EIXOS[0], 0.6, 60, 168);
    });
    for (const z of EIXOS) eixo(f, nivel, z, R, 0.85, 0.5);
    tanque(f, nivel, [0.84, 0.72, 0.35], 0.28, 1.15);
    f.tinta(PRETO);
    bloco(f, [-0.56, 0.5, 0.85], [-1.1, 0.95, 0.0], 0.012);
    lanternasDeTras(k, 0.82, 0.93, -4.26, 0.4);
    f.tinta(PRETO);
    bloco(f, [-1.1, 0.6, -4.18], [1.1, 0.72, -4.26], 0.01);
    k.placa(0.93, -4.24, -1, 'placaHt1600');

    // ------------------------------------------------ carroceria de madeira
    f.tinta(MADEIRA);
    f.dosDois(() => bloco(f, [0.36, 0.98, C.z0], [0.48, 1.1, C.z1 + 0.05]));
    const vigas = nivel < 2 ? 10 : nivel === 2 ? 6 : 2;
    for (const t of passos(vigas)) {
      const z = C.z0 - 0.06 + (C.z1 - C.z0 + 0.12) * t;
      bloco(f, [-C.x + 0.02, 1.1, z + 0.045], [C.x - 0.02, 1.2, z - 0.045]);
    }
    f.tinta(TABUA);
    bloco(f, [-C.x, 1.2, C.z0], [C.x, C.y0, C.z1]);
    if (perto) {
      // frestas entre as tábuas do assoalho
      f.tinta({ cor: '#4c3118', rug: 1 });
      for (const x of passos(12, -C.x + 0.18, C.x - 0.18)) bloco(f, [x - 0.005, C.y0 - 0.01, C.z0], [x + 0.005, C.y0 + 0.002, C.z1]);
    }
    const alto = C.y1 - C.y0;
    f.dosDois(() => f.em([C.x - 0.03, C.y0, 0], [0, 0, 0], () => grade(f, nivel, C.z0, C.z1 + 0.03, alto, 6)));
    // testeira alta na frente, com o suporte da escada
    f.em([0, C.y0, C.z0 + 0.02], [0, -Math.PI / 2, 0], () => grade(f, nivel, -C.x + 0.02, C.x - 0.02, alto, 2));
    f.tinta(VERDE);
    f.dosDois(() => bloco(f, [C.x - 0.06, C.y1, C.z0 + 0.06], [C.x - 0.13, 2.62, C.z0 - 0.02]));
    bloco(f, [-C.x + 0.06, 2.62, C.z0 + 0.06], [C.x - 0.06, 2.7, C.z0 - 0.02]);
    if (nivel < 3) for (const y of [2.1, 2.36]) bloco(f, [-C.x + 0.06, y, C.z0 + 0.04], [C.x - 0.06, y + 0.06, C.z0]);
    // tampa de trás, que desce
    k.na(P.tampa, () => f.em([0, C.y0, C.z1 - 0.012], [0, Math.PI / 2, 0], () => grade(f, nivel, -C.x + 0.02, C.x - 0.02, alto, 1)));
    f.tinta(ACO);
    f.dosDois(() => {
      bloco(f, [C.x + 0.03, C.y0 - 0.1, C.z1 + 0.05], [C.x - 0.05, C.y1 + 0.06, C.z1 - 0.01]);
      if (nivel < 3) bloco(f, [0.62, 1.1, C.z1 + 0.02], [0.54, 1.27, C.z1 - 0.03]);
    });
    if (nivel === 3) return;
    for (const s of [1, -1]) {
      refletivas(f, [s * (C.x + 0.026), C.y0 + 0.02 - 0.09, C.z0 - 0.1], [s * (C.x + 0.026), C.y0 - 0.07, C.z1 + 0.15], [s, 0, 0], 0.055, nivel < 2 ? 8 : 4);
      if (perto) for (const z of [0.42, -0.5, -1.42, -2.34, -3.26]) cola(k, [s * (C.x - 0.012), C.y0 + alto / 2, z - 0.09], 0.62, 0.2, [s, 0, 0], 'arabesco');
    }
    k.na(P.tampa, () => {
      cola(k, [0, C.y0 + alto * 0.5, C.z1 - 0.03], 1.45, 0.18, [0, 0, -1], 'frase', { cor: '#8e1b16', rug: 0.96 }, 0.006);
      if (perto) for (const s of [1, -1]) cola(k, [s * 0.95, C.y0 + alto * 0.5, C.z1 - 0.03], 0.42, 0.17, [0, 0, -1], 'arabesco', NEUTRA, 0.006);
    });
    if (!perto) return;
    k.letreiro(F, 'frente', [0, 1.36], 0.42, 0.153, 'nomeHt1600', PRATA, { afasta: 0.014 });
    k.na(P.portaE, () => k.letreiro(c.lado, 'lado', [2.1, 1.06], 0.42, 0.153, 'nomeHt1600', PRATA, { lado: 1 }));
    k.na(P.portaD, () => k.letreiro(c.lado, 'lado', [2.1, 1.06], 0.42, 0.153, 'nomeHt1600', PRATA, { lado: -1 }));
    // escapamento em pé atrás da cabine
    f.tinta({ cor: '#6f7275', metal: 0.8, rug: 0.45 });
    f.tubo([[-0.98, 0.9, 1.36], [-0.98, 2.95, 1.36]], 0.055, 10, { tampas: true });
  },
  recheio(k, h) {
    motorDagua(h, k.nivel, { p: [0, 1.0, 3.35], giro: 0, cilindros: 6, tampa: { cor: '#2f6b46', rug: 0.45, metal: 0.2 }, filtro: 'caixa', radiador: [0, 1.05, 3.92], parede: 2.98, meia: 0.8 });
  },
  mais: {
    abre: [{ qual: 'tampa', nome: 'Carroceria', artigo: 'a tampa da carroceria', peca: P.tampa, ponta: [0.3, 1.84, -4.34], lugar: [0, -5.35], chega: 0.5, abaixa: 0, solta: 0.7 }],
    mexe(m, e) {
      rodando(m[P.tras2], [0, R, EIXOS[1]], e.roda);
      giraEm(m[P.tampa], [0, C.y0 - 0.02, C.z1 - 0.03], [1, 0, 0], -2.75 * e.tampa);
    },
  },
};

export const HT1600 = montaCarro(PROJETO);
