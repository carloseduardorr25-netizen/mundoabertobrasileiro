import * as THREE from 'three';
import { P, TINTA, type Projeto, montaCarro } from './carro';
import { type V2, type V3, passos } from './conta';
import { rodando } from './ficha';
import type { Tinta } from './forja';
import { ALUMINIO, FERRO, NEUTRA, bloco, chassi, cola, eixo, lanternasDeTras, paraBarro, paraLama, rodaDeCaminhao, tanque } from './grandes';
import { PROJETO as BICUDO, cabineDoBicudo } from './ht1600';
import { CROMO, PRETO } from './roda';

/**
 * Carreta Vendaval 2000: cavalo bicudo e reboque aberto dos lados, com bancos, caixas de som e
 * luzinhas que piscam com a música. Uns 12,90 m por 2,50 por 3,75; dobra no pino do reboque.
 */
const R = 0.5;
const ARO: Tinta = { cor: '#f2c21a', rug: 0.35 };
const ROXO: Tinta = { cor: '#4b1f96', rug: 0.3 };
const ROSA: Tinta = { cor: '#e0287a', rug: 0.35 };
const AMARELO: Tinta = { cor: '#f5c81c', rug: 0.35 };
/** Pino do reboque: z e altura. */
const PINO: V2 = [-0.3, 1.16];
const EIXOS: V2 = [-6.95, -8.05];
/** Reboque: meia largura, assoalho, guarda, teto, frente e fundo. */
const C = { x: 1.22, y0: 1.36, y1: 2.0, y2: 3.62, z0: 0.72, z1: -8.7 };
const GIRO = new THREE.Euler();
const PO = new THREE.Vector3();
const CORES = ['#ff3b30', '#ffd21e', '#35d04f', '#2f9bff'];

const PROJETO: Projeto = {
  ...BICUDO,
  bandas: [[0, 0.3, TINTA], [0.3, 0.38, AMARELO], [0.38, 0.58, ROSA], [0.58, 0.66, AMARELO], [0.66, 1, TINTA]],
  rodas: { ...BICUDO.rodas, z: [3.22, PINO[0]], tinta: ARO, faz: (f, nivel) => rodaDeCaminhao(f, nivel, { raio: R, largura: 0.27, aro: 0.29, tinta: ARO }) },
  cores: { forro: { cor: '#a8a69e', rug: 0.95 }, banco: { cor: '#5a1d2c', rug: 0.7 }, meio: { cor: '#b3283f', rug: 0.75 } },
  lanternas: [-0.86, 0.86].map((x) => ({ p: [x, 0.95, C.z1 - 0.06], r: [0.17, 0.05], peca: P.reboque })),
  letreiro: true,
  pontas: [4.25, C.z1],
  veste(k) {
    const { f, c, perto, nivel } = k;
    cabineDoBicudo(k, 'placaCarreta');
    // ------------------------------------------------ cavalo
    chassi(f, nivel, { z0: 3.9, z1: -0.98, y: 0.86, meia: 0.42, alto: 0.24 });
    eixo(f, nivel, PINO[0], R, 0.85, 0.5);
    f.dosDois(() => {
      f.peca = P.tras;
      f.em([1.02, R, PINO[0]], [0, 0, 0], () => rodaDeCaminhao(f, nivel, { raio: R, largura: 0.25, aro: 0.29, tinta: ARO, dupla: true }));
      f.peca = 0;
      paraLama(f, nivel, 0.92, 0.6, 0.52, PINO[0], 0.58, 15, 165, ROXO);
      if (nivel < 3) paraBarro(f, 0.96, 0.62, -0.98, 0.56, 0.6);
      tanque(f, nivel, [0.84, 0.74, 0.92], 0.28, 0.95, CROMO);
      // dois escapamentos em pé
      f.tinta(CROMO);
      f.tubo([[0.98, 0.95, 1.4], [0.98, 2.9, 1.4], [1.0, 3.05, 1.36]], 0.06, nivel < 2 ? 10 : 5, { tampas: true });
    });
    // quinta roda
    f.tinta(FERRO);
    f.em([0, 1.0, PINO[0]], [0, 0, 0], () => f.caixa(0.95, 0.1, 0.9, 0));
    f.tinta({ cor: '#b0120e', rug: 0.16 });
    f.dosDois(() => bloco(f, [0.5, 0.78, -1.0], [0.78, 0.88, -1.03]));
    if (nivel < 3) {
      for (const [peca, s] of [[P.portaE, 1], [P.portaD, -1]] as const) k.na(peca, () => k.letreiro(c.lado, 'lado', [2.1, 1.08], 0.72, 0.24, 'arabesco', NEUTRA, { lado: s }));
      k.letreiro(c.frente, 'frente', [0, 1.36], 0.8, 0.2, 'vendaval', NEUTRA, { afasta: 0.02 });
    }
    // luzinhas na beirada do teto da cabine e no para-choque
    const bolinha = (p: V3, i: number, t = 0.045) => {
      f.tinta({ cor: CORES[i % 4], rug: 0.2 });
      f.luz = i % 2 ? 2 : 3;
      f.em(p, [0, 0, 0], () => f.caixa(t, t, t, 0));
      f.luz = 0;
    };
    if (nivel < 3) for (const [i, x] of passos(perto ? 9 : 4, -0.95, 0.95).entries()) bolinha([x, 0.83, 4.29 - Math.abs(x) * Math.abs(x) * 0.18], i, 0.05);

    // ------------------------------------------------ reboque
    k.na(P.reboque, () => {
      const g = { cor: '#2b1a55', rug: 0.7 };
      f.tinta(FERRO);
      f.dosDois(() => bloco(f, [0.4, 1.06, -1.1], [0.48, 1.26, C.z1 + 0.1]));
      f.tinta(g);
      bloco(f, [-C.x, C.y0 - 0.12, C.z0], [C.x, C.y0, C.z1]);
      if (nivel < 3) {
        f.tinta(FERRO);
        for (const t of passos(perto ? 8 : 4)) bloco(f, [-1.1, 1.12, -1.2 + (C.z1 + 1.4) * t], [1.1, 1.24, -1.28 + (C.z1 + 1.4) * t]);
      }
      f.dosDois(() => {
        // saia pintada entre as rodas, guarda, colunas e a testeira do teto
        f.tinta(ROXO);
        bloco(f, [C.x - 0.05, 0.55, -1.95], [C.x, C.y0 - 0.12, -6.15]);
        bloco(f, [C.x - 0.05, C.y0, C.z0], [C.x, C.y1, C.z1]);
        f.tinta(AMARELO);
        bloco(f, [C.x - 0.07, C.y1, C.z0], [C.x + 0.02, C.y1 + 0.06, C.z1]);
        bloco(f, [C.x - 0.07, C.y0 - 0.14, C.z0], [C.x + 0.015, C.y0 - 0.06, C.z1]);
        const colunas = passos(5).map((t) => C.z0 - 0.06 + (C.z1 - C.z0 + 0.12) * t);
        for (const z of colunas) bloco(f, [C.x - 0.08, C.y1, z + 0.05], [C.x, C.y2 - 0.3, z - 0.05]);
        f.tinta(ROXO);
        bloco(f, [C.x - 0.03, C.y2 - 0.36, C.z0 + 0.04], [C.x + 0.03, C.y2, C.z1 - 0.04]);
        // arcos entre as colunas
        if (nivel < 2) {
          f.tinta(ROSA);
          for (let i = 0; i + 1 < colunas.length; i++) {
            const [a, b] = [colunas[i] - 0.05, colunas[i + 1] + 0.05];
            f.superficie(passos(10), [0, 1], (t, q) => [C.x - 0.03, C.y2 - 0.36 - q * (0.05 + 0.2 * Math.pow(Math.abs(t * 2 - 1), 2.4)), a + (b - a) * t], { vira: false });
            f.superficie(passos(10), [0, 1], (t, q) => [C.x - 0.034, C.y2 - 0.36 - q * (0.05 + 0.2 * Math.pow(Math.abs(t * 2 - 1), 2.4)), a + (b - a) * t], { vira: true });
          }
        }
        // rodas do reboque
        for (const [z, peca] of [[EIXOS[0], P.rodaReboque], [EIXOS[1], P.tras2]]) {
          const antes = f.peca;
          f.peca = peca;
          f.em([1.02, R, z], [0, 0, 0], () => rodaDeCaminhao(f, nivel, { raio: R, largura: 0.25, aro: 0.29, tinta: ARO, dupla: true }));
          f.peca = antes;
        }
        paraLama(f, nivel, 0.92, 0.6, 0.5, EIXOS[0], 0.6, 40, 172, ROXO);
        paraLama(f, nivel, 0.92, 0.6, 0.5, EIXOS[1], 0.6, 8, 140, ROXO);
        // pés de apoio
        if (nivel < 3) {
          f.tinta(FERRO);
          bloco(f, [0.62, 0.42, -1.55], [0.72, C.y0 - 0.12, -1.65]);
          bloco(f, [0.55, 0.4, -1.48], [0.79, 0.42, -1.72]);
        }
      });
      for (const z of EIXOS) eixo(f, nivel, z, R, 0.85, 0.5);
      // teto
      f.tinta(ROXO);
      bloco(f, [-C.x, C.y2 - 0.05, C.z0], [C.x, C.y2, C.z1]);
      bloco(f, [-C.x, C.y2 - 0.36, C.z1 + 0.02], [C.x, C.y2, C.z1 - 0.04]);
      // parede da frente
      bloco(f, [-C.x, C.y0, C.z0], [C.x, C.y2, C.z0 - 0.05]);
      // traseira: guarda dos lados, escada no meio e as lanternas
      f.dosDois(() => {
        f.tinta(ROXO);
        bloco(f, [0.48, C.y0, C.z1 + 0.05], [C.x, C.y1, C.z1]);
        f.tinta(CROMO);
        if (nivel < 3) f.tubo([[0.5, 0.75, C.z1 - 0.42], [0.5, 1.5, C.z1 - 0.38], [0.5, 2.15, C.z1 - 0.04], [0.5, 2.05, C.z1 + 0.03]], 0.02, perto ? 6 : 4);
      });
      f.tinta(ALUMINIO);
      for (const [i, y] of [0.46, 0.76, 1.06].entries()) bloco(f, [-0.46, y, C.z1 - 0.42 + i * 0.12], [0.46, y + 0.035, C.z1 - 0.14 + i * 0.12]);
      f.dosDois(() => bloco(f, [0.46, 0.44, C.z1 - 0.44], [0.49, 1.24, C.z1 + 0.02]));
      f.tinta(PRETO);
      f.dosDois(() => bloco(f, [0.5, 0.86, C.z1 + 0.04], [C.x, 1.06, C.z1 - 0.02]));
      lanternasDeTras(k, 0.86, 0.95, C.z1 - 0.03, 0.4);

      // bancos dos dois lados, caixas de som no fundo da frente e a bola de espelhos
      f.dosDois(() => {
        f.tinta(ROSA);
        bloco(f, [C.x - 0.06, C.y0 + 0.42, C.z0 - 1.9], [C.x - 0.5, C.y0 + 0.48, C.z1 + 0.5]);
        f.tinta({ cor: '#d9d4c4', rug: 0.6 });
        if (nivel < 3) bloco(f, [C.x - 0.14, C.y0, C.z0 - 2], [C.x - 0.42, C.y0 + 0.42, C.z1 + 0.6]);
        f.tinta({ cor: '#131314', rug: 0.8 });
        bloco(f, [0.42, C.y0, C.z0 - 0.08], [1.1, C.y0 + 1.7, C.z0 - 0.62], 0);
        if (nivel > 1) return;
        for (const [y, r] of [[0.42, 0.26], [1.02, 0.26], [1.48, 0.11]] as const) {
          f.em([0.76, C.y0 + y, C.z0 - 0.622], [0, Math.PI / 2, 0], () => {
            f.tinta({ cor: '#5c5f62', rug: 0.5, metal: 0.4 });
            f.torno([[r, 0], [r, 0.012], [r * 0.9, 0.014], [r * 0.4, -0.03 + 0.035], [r * 0.3, 0.03], [0, 0.036]], 18);
          });
        }
      });
      if (nivel < 3) {
        // mesa de som
        f.tinta(PRETO);
        bloco(f, [-0.4, C.y0, C.z0 - 0.3], [0.4, C.y0 + 0.95, C.z0 - 0.75]);
        f.tinta({ cor: '#dfe5ea', metal: 1, rug: 0.12 });
        f.bola([0, C.y2 - 0.4, -4], 0.2, perto ? 14 : 8, perto ? 9 : 5);
        f.tubo([[0, C.y2 - 0.05, -4], [0, C.y2 - 0.22, -4]], 0.01, 4);
      }
      // pinturas: raios de cor na guarda e na saia, o nome no meio
      for (const s of [1, -1]) {
        const lado = (z: number, y: number, w: number, h: number, q: 'festa' | 'vendaval') => cola(k, [s * C.x, y, z], w, h, [s, 0, 0], q, NEUTRA, q === 'festa' ? 0.004 : 0.012);
        const ym = (C.y0 + C.y1) / 2;
        for (const z of [-0.1, -1.24, -6.74, -7.88]) lado(z, ym, 1.12, 0.6, 'festa');
        cola(k, [s * C.x, ym, -4.0], 2.36, 0.59, [s, 0, 0], 'vendaval', NEUTRA, 0.008);
        for (const z of [-2.6, -3.75, -4.9]) lado(z - 0.3, 0.9, 1.14, 0.6, 'festa');
        k.g.luz = 1;
        cola(k, [s * (C.x + 0.03), C.y2 - 0.18, -3.99], 1.36, 0.34, [s, 0, 0], 'vendaval', NEUTRA, 0.006);
        k.g.luz = 0;
      }
      if (nivel === 3) return;
      // (os letreiros do alto acendem de noite)
      k.g.luz = 1;
      cola(k, [0, 3.1, C.z0], 2.3, 0.575, [0, 0, 1], 'vendaval', NEUTRA, 0.008);
      cola(k, [0, C.y2 - 0.18, C.z1 - 0.04], 1.36, 0.34, [0, 0, -1], 'vendaval', NEUTRA, 0.006);
      k.g.luz = 0;
      for (const s of [1, -1]) cola(k, [s * 0.85, (C.y0 + C.y1) / 2, C.z1], 0.7, 0.37, [0, 0, -1], 'festa', NEUTRA, 0.006);
      // luzinhas: duas turmas que se revezam
      const nb = perto ? (nivel ? 14 : 26) : 7;
      for (const [i, t] of passos(nb).entries()) {
        const z = C.z0 + (C.z1 - C.z0) * t;
        f.dosDois(() => {
          bolinha([C.x + 0.05, C.y2 - 0.33, z], i);
          if (perto) bolinha([C.x + 0.05, C.y2 - 0.03, z], i + 1);
          bolinha([C.x + 0.04, C.y1 + 0.03, z], i + 2);
        });
      }
      for (const [i, x] of passos(perto ? 10 : 4, -C.x + 0.06, C.x - 0.06).entries()) {
        bolinha([x, C.y2 - 0.03, C.z0 + 0.03], i, 0.055);
        bolinha([x, C.y2 - 0.03, C.z1 - 0.07], i, 0.055);
      }
      // colunas de luz na parede da frente e a do fundo do palco
      f.dosDois(() => {
        for (const [i, y] of passos(perto ? 6 : 3, 2.72, C.y2 - 0.14).entries()) bolinha([C.x - 0.05, y, C.z0 + 0.03], i, 0.055);
      });
      if (perto) for (const [i, x] of passos(8, -1.05, 1.05).entries()) bolinha([x, C.y2 - 0.2, C.z0 - 0.08], i, 0.06);
    });
  },
  mais: {
    mexe(m, e) {
      // o reboque gira no pino; as rodas dele rodam junto com as do cavalo
      m[P.reboque].makeRotationFromEuler(GIRO.set(-e.empina, e.dobra, 0, 'YXZ'));
      const p = PO.set(0, PINO[1], PINO[0]).applyMatrix4(m[P.reboque]);
      m[P.reboque].setPosition(-p.x, PINO[1] - p.y, PINO[0] - p.z);
      rodando(m[P.rodaReboque], [0, R, EIXOS[0]], e.roda, m[P.reboque]);
      rodando(m[P.tras2], [0, R, EIXOS[1]], e.roda, m[P.reboque]);
    },
  },
};

export const CARRETA = { ...montaCarro(PROJETO), festa: true, reboque: { pino: PINO[0], comp: PINO[0] - (EIXOS[0] + EIXOS[1]) / 2, caixa: { x: C.x, y: [0.6, 3.5] as [number, number], z: [C.z1, C.z0] as [number, number] } } };
