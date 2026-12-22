import { P, PLASTICO, type Projeto, montaCarro } from './carro';
import { ferramentas } from './carro-aberto';
import type { V2 } from './conta';
import { giraEm } from './ficha';
import type { Tinta } from './forja';
import { BRANCO, type Bau, bau, bloco, chassi, cola, dentroDoBau, eixo, lanternasDeTras, paraBarro, paraLama, refletivas, rodaDeCaminhao, tanque } from './grandes';
import { ACO, PRETO } from './roda';

/** HT 100: o caminhãozinho de cabine chata com baú, de frete e mudança. 5,25 m por 2,00 por 2,80, com 2,90 entre os eixos. */
const BAU: Bau = { x: 1.0, y: [0.84, 2.78], z: [0.84, -2.62], tinta: BRANCO, portas: [P.tampa, P.tampaD] };
const AZUL: Tinta = { cor: '#173f8a', rug: 0.96 };

const PROJETO: Projeto = {
  medidas: {
    planta: [[2.46, 0.735], [2.36, 0.795], [2.15, 0.84], [1.7, 0.862], [1.2, 0.868], [1.0, 0.862]],
    borda: [[2.46, 0.695, 1.235], [2.36, 0.76, 1.24], [2.15, 0.81, 1.245], [1.7, 0.832, 1.25], [1.2, 0.836, 1.25], [1.0, 0.83, 1.25]],
    saia: [[2.46, 0.42], [2.1, 0.4], [1.64, 0.4], [1.2, 0.42], [1.0, 0.44]],
    corte: [[0, 0], [0.05, -0.012], [0.12, 0], [0.35, 0.004], [0.42, -0.004], [0.7, -0.002], [0.92, -0.02], [1, -0.05]],
    deita: [0.05, 0],
    frente: [[0.42, 2.55], [0.65, 2.6], [0.95, 2.6], [1.23, 2.545]],
    capo: [],
    colunas: [2.38, 1.02],
    teto: [[1.86, 2.08], [1.975, 1.86], [2.03, 1.5], [2.035, 1.25], [1.99, 1.0]],
    beira: [[0.62, 1.79, 2.04], [0.69, 1.875, 1.82], [0.715, 1.92, 1.5], [0.715, 1.925, 1.25], [0.69, 1.885, 1.02]],
    mala: [],
    tras: [[1.25, 0.965], [1.0, 0.96], [0.7, 0.96], [0.46, 0.97]],
    redondo: { frente: 4, vidro: 2.8, teto: 3, tras: 7 },
  },
  rodas: { z: [1.66, -1.24], x: 0.735, raio: 0.32, largura: 0.18, aro: 0.195, tinta: { cor: '#c9cccd', rug: 0.35, metal: 0.4 }, calota: 0.07, arco: 0.385 },
  porta: [[2.24, 1.23, 0.02], [2.24, 0.82, 0.08], [1.14, 0.77, 0.05], [1.14, 1.85, 0.06], [1.93, 1.81, 0.1]],
  vidros: [{ cont: [[2.12, 1.31, 0.05], [1.22, 1.32, 0.04], [1.22, 1.785, 0.05], [1.86, 1.75, 0.08]], em: 'porta' }],
  quadros: { frente: [0.42, 0.24, 0.36], tras: [1.6, 1.0, 1.0] },
  assento: [0.41, 0.96, 1.45],
  piso: 0.68,
  volante: { p: [0.41, 1.4, 1.92], giro: 0.85, raio: 0.2 },
  painel: { y: 1.27, z: 2.1, meia: 0.72, tinta: { cor: '#3b3e42', rug: 0.75 }, estilo: 'quadrado' },
  cores: { forro: { cor: '#b9b8b2', rug: 0.95 }, banco: { cor: '#2e3136', rug: 0.88 }, meio: { cor: '#59626e', rug: 0.95 }, estampa: 'tecido' },
  atrasBanco: [],
  encosto: { alto: 0.5, cabeca: true },
  macaneta: { y: 1.07, tipo: 'preta' },
  retrovisor: { p: [2.0, 1.24], tipo: 'alto', tinta: PLASTICO },
  farois: [-0.56, 0.56].map((x) => ({ p: [x, 0.78, 2.58], r: [0.13, 0.08] })),
  lanternas: [-0.72, 0.72].map((x) => ({ p: [x, 0.7, -2.6], r: [0.16, 0.05] })),
  pontas: [2.6, -2.65],
  veste(k) {
    const { f, c, perto, nivel } = k;
    const { frente: F } = c;
    k.dois(() => {
      k.lente(F, 'frente', [[0.4, 0.7], [0.68, 0.71], [0.675, 0.86], [0.4, 0.86]], { figura: 'farol', tinta: { cor: '#ffffff', metal: 0.5, rug: 0.16 }, moldura: PRETO, w: 0.014, vidro: true });
      k.lente(F, 'frente', [[0.695, 0.712], [0.765, 0.72], [0.755, 0.86], [0.69, 0.86]], { tinta: { cor: '#df8213', rug: 0.12 }, n: 2 });
      k.grade(F, [[0, 0.72], [0.36, 0.72], [0.36, 0.84], [0, 0.84]], 3, PLASTICO, 0.016, PRETO);
      // risco da tampinha da frente
      if (nivel < 3) k.risco(F.risca('frente', [[0, 0.95], [0.3, 0.95], [0.6, 0.945], [0.66, 1.0], [0.655, 1.1], [0.63, 1.17], [0.3, 1.185], [0, 1.185]], [0, 1, 0, 1]), 0.007);
    });
    const perfil: V2[] = [[0.1, -0.03], [0.095, 0.004], [0.05, 0.016], [-0.07, 0.016], [-0.11, 0], [-0.12, -0.04]];
    k.parachoque([[0, 2.64], [0.4, 2.625], [0.66, 2.56], [0.8, 2.42], [0.862, 2.2], [0.875, 2.07]], 0.52, perfil, { cor: '#e4e2da', rug: 0.35 });
    k.placa(0.52, 2.665, 1, 'placaHt100');
    // chassi, eixo de trás com roda dupla, tanque e para-lamas
    chassi(f, nivel, { z0: 1.9, z1: -2.5, y: 0.6, meia: 0.36, alto: 0.16 });
    f.tinta(PRETO);
    for (const z of [0.4, -0.5, -1.4, -2.3]) if (nivel < 3 || z > 0) bloco(f, [-0.95, 0.72, z + 0.05], [0.95, 0.82, z - 0.05]);
    eixo(f, nivel, -1.24, 0.32, 0.7, 0.42);
    k.dois(() => {
      k.na(P.tras, () => f.em([0.84, 0.32, -1.24], [0, 0, 0], () => rodaDeCaminhao(f, nivel, { raio: 0.32, largura: 0.17, aro: 0.195, tinta: { cor: '#c9cccd', rug: 0.35, metal: 0.4 }, dupla: true })));
      paraLama(f, nivel, 0.76, 0.44, 0.34, -1.24, 0.42, 20, 160);
      if (nivel < 3) paraBarro(f, 0.76, 0.4, -1.72, 0.42, 0.42);
    });
    tanque(f, nivel, [0.62, 0.52, 0.1], 0.17, 0.72);
    f.tinta(PRETO);
    bloco(f, [-0.46, 0.34, 0.45], [-0.8, 0.66, -0.3], 0.01);
    lanternasDeTras(k, 0.72, 0.68, -2.58, 0.34);
    f.tinta(PRETO);
    bloco(f, [-0.95, 0.44, -2.5], [0.95, 0.55, -2.58], 0.01);
    k.placa(0.68, -2.56, -1, 'placaHt100');
    bau(k, BAU);
    // (parede entre a cabine e o baú)
    f.tinta(PRETO);
    if (perto) f.tubo([[0.5, 1.0, 0.92], [0.5, 1.95, 0.92]], 0.03, 7, { tampas: true });
    if (nivel === 3) return;
    for (const s of [1, -1]) {
      cola(k, [s * 1.013, 1.9, -0.9], 2.5, 0.625, [s, 0, 0], 'frete', AZUL, 0.004);
      refletivas(f, [s * 1.012, 0.88, 0.7], [s * 1.012, 0.88, -2.5], [s, 0, 0], 0.05, nivel < 2 ? 6 : 3);
    }
    for (const [s, peca] of [[1, P.tampa], [-1, P.tampaD]] as const) {
      f.peca = k.g.peca = peca;
      refletivas(f, [s * 0.1, 1.0, -2.658], [s * 0.92, 1.0, -2.658], [0, 0, -1], 0.05, 2);
      f.peca = k.g.peca = 0;
    }
    // faixas azuis na cabine
    k.limpadores([[[0.14, 1.0], [0.6, -0.7], [1.4, -3.2]], [[0.14, 4.3], [0.55, 2.6], [1.1, 0.3]]]);
    if (!perto) return;
    k.letreiro(F, 'frente', [0, 1.06], 0.34, 0.124, 'nomeHt100', { cor: '#d3d7d9', rug: 0.96 });
    k.antena([-0.66, 1.84, 1.9], [-0.66, 2.55, 1.75]);
    k.escape(-0.5, 0.36, -2.3, 0.03);
    // caixa de ferramenta e estepe embaixo
    f.tinta(ACO);
    bloco(f, [-0.8, 0.48, 0.1], [-0.812, 0.54, 0.04]);
  },
  recheio(k, h) {
    const o = BAU;
    dentroDoBau(h, o);
    if (k.nivel > 2) return;
    // mudança: geladeira, colchão, sofá, mesa e caixas de papelão
    const y = o.y[0] + 0.03;
    h.tinta({ cor: '#ecebe4', rug: 0.3 });
    bloco(h, [-0.92, y, 0.75], [-0.32, y + 1.5, 0.15], 0.03);
    h.tinta({ cor: '#a8abad', rug: 0.4, metal: 0.4 });
    bloco(h, [-0.92, y + 1.05, 0.146], [-0.32, y + 1.062, 0.142]);
    bloco(h, [-0.4, y + 1.1, 0.14], [-0.37, y + 1.35, 0.11], 0.008);
    bloco(h, [-0.4, y + 0.6, 0.14], [-0.37, y + 1.0, 0.11], 0.008);
    h.tinta({ cor: '#d9dfe8', rug: 0.95 });
    h.em([0.82, y + 0.86, -0.3], [0, 0, 0.06], () => h.caixa(0.2, 1.34, 1.9, 0.05, 2));
    h.tinta({ cor: '#7d8fb5', rug: 0.95 });
    for (const q of [-0.7, -0.35, 0, 0.35, 0.7]) h.em([0.72, y + 0.86, -0.3 + q], [0, 0, 0.06], () => h.caixa(0.012, 1.3, 0.05, 0));
    // sofá
    h.tinta({ cor: '#7a2b26', rug: 0.92 });
    bloco(h, [-0.92, y, -0.1], [-0.12, y + 0.38, -1.5], 0.06);
    bloco(h, [-0.92, y, -0.1], [-0.7, y + 0.78, -1.5], 0.06);
    for (const z of [-0.1, -1.36]) bloco(h, [-0.92, y, z], [-0.12, y + 0.56, z - 0.16], 0.05);
    // caixas
    const caixas: [number, number, number, number, number][] = [[0.36, 0, -0.2, 0.5, 0.42], [0.36, 0.42, -0.24, 0.44, 0.34], [0.4, 0, -1.3, 0.52, 0.46], [0.34, 0.46, -1.28, 0.42, 0.34], [-0.45, 0, -1.95, 0.56, 0.48], [-0.4, 0.48, -1.92, 0.46, 0.36], [0.45, 0, -2.1, 0.5, 0.4], [-0.45, 0.4, -0.85, 0.42, 0.34]];
    for (const [i, [x, dy, z, w, a]] of caixas.entries()) {
      h.em([x, y + dy + a / 2, z], [0, (i % 3) * 0.13 - 0.12, 0], () => {
        h.tinta({ cor: i % 2 ? '#b08a55' : '#bd9660', rug: 0.95 });
        h.caixa(w, a, w * 0.82, 0);
        h.tinta({ cor: '#d8c79a', rug: 0.5 });
        h.em([0, 0, 0], [0, 0, 0], () => h.caixa(0.05, a + 0.004, w * 0.82 + 0.004, 0));
      });
    }
    if (k.nivel < 2) {
      ferramentas(h, [0.1, y, -2.2], 0.3);
      // ventilador deitado e uma vassoura
      h.tinta({ cor: '#c79a3b', rug: 0.8 });
      h.tubo([[-0.86, y + 0.1, -1.6], [-0.9, y + 1.5, -1.75]], 0.012, 5);
    }
  },
  mais: {
    abre: [{ qual: 'tampa', nome: 'Baú', artigo: 'o baú', peca: P.tampa, folha: P.tampaD, ponta: [0.14, 1.48, -2.7], lugar: [0, -3.72], chega: 0.55, abaixa: 0, solta: 0.72 }],
    mexe(m, e) {
      const [x, z] = [BAU.x - 0.03, BAU.z[1] - 0.02];
      giraEm(m[P.tampa], [x, 0, z], [0, 1, 0], -1.9 * e.tampa);
      giraEm(m[P.tampaD], [-x, 0, z], [0, 1, 0], 1.9 * e.tampa);
    },
  },
};

export const HT100 = montaCarro(PROJETO);
