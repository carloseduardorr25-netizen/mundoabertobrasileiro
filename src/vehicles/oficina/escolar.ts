import { PLASTICO, TINTA } from './carro';
import { type V2, passos } from './conta';
import type { Tinta } from './forja';
import { cola } from './grandes';
import { espelhosDeOnibus, montaOnibus, nosDoisLados } from './onibus';
import { PRETO } from './roda';

/** Escolar: o micro-ônibus amarelo dos alunos. 7,35 m por 2,20 por 2,85. */
const FAIXA: Tinta = { cor: '#141414', rug: 0.4 };
const x = 1.1;
const vaos = (de: number, n: number, l: number, folga = 0.1): V2[] => passos(n).slice(0, -1).map((_, i) => [de - i * (l + folga), de - i * (l + folga) - l]);

export const ESCOLAR = montaOnibus({
  frente: 3.58,
  tras: -3.6,
  x,
  saia: 0.36,
  cinta: 1.36,
  beira: 2.5,
  alto: 2.84,
  bandas: [[0, 0.09, TINTA], [0.09, 0.42, FAIXA], [0.42, 1, TINTA]],
  rodas: { z: [1.72, -1.72], raio: 0.42, largura: 0.22, aro: 0.25, tinta: { cor: '#d5d7d6', rug: 0.35, metal: 0.3 }, arco: 0.51 },
  janelas: {
    y: [1.5, 2.26],
    motorista: [[3.08, 1.44, 0.06], [2.24, 1.44, 0.06], [2.24, 2.24, 0.08], [2.94, 2.24, 0.12]],
    e: vaos(2.08, 5, 0.94),
    d: vaos(2.0, 5, 0.93),
  },
  portas: { y: [0.44, 2.3], frente: [3.12, 2.26] },
  piso: 0.86,
  assento: [0.56, 1.44, 2.38],
  volante: { p: [0.56, 1.8, 2.84], giro: 0.7, raio: 0.21 },
  painel: { y: 1.7, z: 2.88, tinta: { cor: '#2f3235', rug: 0.75 } },
  bancos: { e: [1.2, 0.44, -0.32, -1.08, -1.84], d: [1.2, 0.44, -0.32, -1.08, -1.84], fundo: -3.1, larg: 0.74 },
  cores: { forro: { cor: '#cfcdc2', rug: 0.9 }, banco: { cor: '#3f5f86', rug: 0.7 }, piso: { cor: '#4a4c4d', rug: 0.9 } },
  motor: { y: [0.54, 1.16], meia: 0.78 },
  farois: [-0.68, 0.68].map((q) => ({ p: [q, 0.78, 3.68], r: [0.13, 0.12] })),
  lanternas: [-0.84, 0.84].map((q) => ({ p: [q, 0.98, -3.66], r: [0.07, 0.18] })),
  veste(k) {
    const { f, c, perto, nivel } = k;
    const { frente: F, tras: T, lado: L } = c;
    k.dois(() => {
      k.farolRedondo(0.66, 0.78, 3.725, 0.115, PRETO);
      k.lente(F, 'frente', [[0.52, 0.95], [0.8, 0.955], [0.8, 1.01], [0.52, 1.01]], { tinta: { cor: '#df8213', rug: 0.12 }, n: 2 });
      k.grade(F, [[0, 0.68], [0.46, 0.68], [0.46, 0.9], [0, 0.9]], 5, PLASTICO, 0.018, PRETO);
      for (const [a, b, cor] of [[0.76, 0.92, '#b0120e'], [0.94, 1.04, '#df8213'], [1.06, 1.15, '#dcd9d2']] as const) k.lente(T, 'frente', [[0.9, a], [0.78, a], [0.78, b], [0.9, b]], { tinta: { cor, rug: 0.14 }, moldura: nivel < 2 ? PRETO : undefined, w: 0.014, n: 2 });
      // luzes do teto: amarelas na frente, vermelhas atrás
      for (const [q, z, cor] of [[0.72, 3.4, '#df8213'], [0.72, -3.52, '#b0120e']] as const) {
        f.tinta({ cor, rug: 0.16 });
        if (nivel < 3) f.em([q, 2.62, z], [z > 0 ? 0.3 : -0.3, 0, 0], () => f.caixa(0.16, 0.08, 0.08, perto ? 0.02 : 0));
      }
    });
    const perfil: V2[] = [[0.12, -0.04], [0.115, 0.004], [0.06, 0.016], [-0.08, 0.016], [-0.12, 0], [-0.13, -0.05]];
    const volta = (z: number, s: number): V2[] => [[0, z + 0.12 * s], [0.44, z + 0.11 * s], [0.78, z + 0.04 * s], [0.97, z - 0.07 * s], [1.065, z - 0.26 * s], [1.095, z - 0.48 * s]];
    k.parachoque(volta(3.65, 1), 0.47, perfil, PLASTICO);
    k.parachoque(volta(-3.63, -1), 0.45, perfil, PLASTICO);
    k.placa(0.48, 3.79, 1, 'placaEscolar');
    k.placa(0.46, -3.77, -1, 'placaEscolar');
    // tabuleta ESCOLAR em cima do para-brisa
    f.tinta(FAIXA);
    f.em([0, 2.51, 3.58], [-0.06, 0, 0], () => f.caixa(1.16, 0.24, 0.05, perto ? 0.01 : 0));
    f.em([0, 2.5, -3.64], [0.04, 0, 0], () => f.caixa(1.0, 0.2, 0.04, perto ? 0.01 : 0));
    if (nivel === 3) return;
    const LETRA: Tinta = { cor: '#f2b81a', rug: 0.96 };
    cola(k, [0, 2.51, 3.607], 1.0, 0.1875, [0, 0.06, 1], 'escolar', LETRA, 0.008);
    cola(k, [0, 2.5, -3.662], 0.84, 0.1575, [0, 0.04, -1], 'escolar', LETRA, 0.008);
    nosDoisLados(k, L, [0.0, 1.105], 1.62, 0.304, 'escolar', LETRA);
    espelhosDeOnibus(k, [0.88, 2.42, 3.46]);
    k.escape(0.55, 0.34, -3.6, 0.035);
    if (!perto) return;
    k.letreiro(T, 'frente', [0, 1.27], 1.0, 0.09, 'aviso', { cor: '#141414', rug: 0.9 }, { afasta: 0.012 });
    k.na(7, () => {
      f.tinta(PRETO);
      for (const y of [0.7, 0.78, 0.86, 0.94, 1.02]) f.em([0, y, -3.692], [0.5, 0, 0], () => f.caixa(1.05, 0.045, 0.012, 0));
    });
    k.limpadores([[[0.2, -2.2], [0.5, -1.2], [1.9, -0.3]], [[0.2, 2.2], [0.5, 1.2], [1.9, 0.3]]]);
  },
});
