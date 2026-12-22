import { GIZ, PLASTICO, PRATA, TINTA } from './carro';
import { passos } from './conta';
import type { V2 } from './conta';
import type { Tinta } from './forja';
import { BRANCO, cola } from './grandes';
import { espelhosDeOnibus, montaOnibus, nosDoisLados } from './onibus';
import { PRETO } from './roda';

/** Circular: o ônibus da linha 051 da Viação Dunas. 11,10 m por 2,50 por 3,10. */
const FAIXA: Tinta = { cor: '#e8a417', rug: 0.25 };
const x = 1.25;
const vaos = (de: number, n: number, l: number, folga = 0.09): V2[] => passos(n).slice(0, -1).map((_, i) => [de - i * (l + folga), de - i * (l + folga) - l]);

export const CIRCULAR = montaOnibus({
  frente: 5.42,
  tras: -5.46,
  x,
  saia: 0.36,
  cinta: 1.42,
  beira: 2.72,
  alto: 3.08,
  tintas: { teto: BRANCO, janelas: BRANCO },
  bandas: [[0, 0.16, FAIXA], [0.16, 1, TINTA]],
  fume: { y: [1.58, 2.52], z: [3.72, -5.02], tinta: { cor: '#17191b', rug: 0.12 } },
  rodas: { z: [2.72, -2.42], raio: 0.5, largura: 0.27, aro: 0.29, tinta: { cor: '#d5d7d6', rug: 0.35, metal: 0.3 }, arco: 0.6 },
  janelas: {
    y: [1.62, 2.48],
    motorista: [[4.86, 1.5, 0.06], [3.92, 1.5, 0.06], [3.92, 2.44, 0.08], [4.7, 2.44, 0.12]],
    e: vaos(3.66, 7, 1.15),
    d: [...vaos(3.56, 5, 1.24), [-3.06, -3.62]],
  },
  portas: { y: [0.44, 2.5], frente: [4.78, 3.72], tras: [-3.78, -4.84] },
  piso: 0.98,
  assento: [0.68, 1.62, 4.1],
  volante: { p: [0.68, 1.96, 4.56], giro: 0.62, raio: 0.23 },
  painel: { y: 1.86, z: 4.62, tinta: { cor: '#2f3235', rug: 0.75 } },
  bancos: { e: [2.72, 1.9, 1.08, 0.26, -0.56, -1.38, -2.2, -3.02, -3.84], d: [1.08, 0.26, -0.56, -1.38, -2.2, -3.02], fundo: -4.98, larg: 0.84 },
  cores: { forro: { cor: '#c9cac4', rug: 0.9 }, banco: { cor: '#2b5aa0', rug: 0.5 }, piso: { cor: '#55585a', rug: 0.9 } },
  catraca: 2.36,
  motor: { y: [0.56, 1.24], meia: 0.92 },
  farois: [-0.76, 0.76].map((q) => ({ p: [q, 0.79, 5.52], r: [0.16, 0.09] })),
  lanternas: [-0.98, 0.98].map((q) => ({ p: [q * 0.97, 1.0, -5.52], r: [0.07, 0.2] })),
  letreiro: true,
  veste(k) {
    const { f, c, perto, nivel } = k;
    const { frente: F, tras: T, lado: L } = c;
    k.dois(() => {
      k.lente(F, 'frente', [[0.58, 0.68], [0.93, 0.69], [0.93, 0.9], [0.58, 0.9]], { figura: 'farol', tinta: { cor: '#ffffff', metal: 0.5, rug: 0.16 }, moldura: PRETO, w: 0.025, vidro: true });
      k.lente(F, 'frente', [[0.62, 0.96], [0.93, 0.965], [0.93, 1.03], [0.62, 1.03]], { tinta: { cor: '#df8213', rug: 0.12 }, n: 2 });
      k.grade(F, [[0, 0.7], [0.51, 0.7], [0.51, 0.9], [0, 0.9]], 4, PLASTICO, 0.02, PRETO);
      for (const [a, b, cor] of [[0.78, 0.95, '#b0120e'], [0.97, 1.08, '#df8213'], [1.1, 1.2, '#dcd9d2']] as const) k.lente(T, 'frente', [[1.02, a], [0.89, a], [0.89, b], [1.02, b]], { tinta: { cor, rug: 0.14 }, moldura: nivel < 2 ? PRETO : undefined, w: 0.014, n: 2 });
      // luzinhas do teto
      f.tinta({ cor: '#df8213', rug: 0.16 });
      if (nivel < 3) f.em([0.62, 3.0, 5.2], [0.5, 0, 0], () => f.caixa(0.1, 0.035, 0.05, 0));
    });
    const perfil: V2[] = [[0.13, -0.04], [0.125, 0.004], [0.06, 0.016], [-0.09, 0.016], [-0.14, 0], [-0.15, -0.05]];
    const volta = (z: number, s: number): V2[] => [[0, z + 0.12 * s], [0.5, z + 0.11 * s], [0.9, z + 0.04 * s], [1.1, z - 0.07 * s], [1.21, z - 0.26 * s], [1.245, z - 0.5 * s]];
    k.parachoque(volta(5.49, 1), 0.48, perfil, PLASTICO);
    k.parachoque(volta(-5.49, -1), 0.46, perfil, PLASTICO);
    k.placa(0.5, 5.63, 1, 'placaCircular');
    k.placa(0.48, -5.63, -1, 'placaCircular');
    // letreiro da linha: em cima do para-brisa, de lado e atrás
    f.tinta({ cor: '#0b0b0c', rug: 0.25 });
    f.em([0, 2.72, 5.415], [-0.05, 0, 0], () => f.caixa(1.5, 0.3, 0.06, perto ? 0.01 : 0));
    f.luz = 1;
    f.tinta({ cor: '#ffffff', rug: 0.5 });
    f.em([0, 2.72, 5.415], [-0.05, 0, 0], () => f.adesivo([0, 0, 0.034], 1.42, 0.266, [0, 0, 1], [0, 1, 0], 'linha'));
    f.luz = 0;
    if (nivel === 3) return;
    espelhosDeOnibus(k, [1.0, 2.62, 5.3]);
    // para-barros e escapamento
    k.escape(0.7, 0.34, -5.42, 0.045);
    nosDoisLados(k, L, [-0.2, 0.86], 2.1, 0.37, 'viacao', GIZ);
    nosDoisLados(k, L, [4.3 - 0.9, 1.08], 0.36, 0.157, 'numeroDoCarro', GIZ);
    k.letreiro(T, 'frente', [0, 1.34], 1.1, 0.193, 'viacao', GIZ, { afasta: 0.02 });
    k.letreiro(F, 'frente', [0, 1.14], 0.95, 0.167, 'viacao', GIZ, { afasta: 0.02 });
    if (!perto) return;
    cola(k, [0.8, 1.13, 5.52], 0.26, 0.114, [0.25, 0, 0.97], 'numeroDoCarro', PRATA, 0.03);
    cola(k, [-1.262, 2.63, 4.25], 0.5, 0.2, [-1, 0, 0], 'entrada', { cor: '#1c5c9e', rug: 0.9 }, 0.0);
    cola(k, [-1.262, 2.63, -4.31], 0.5, 0.2, [-1, 0, 0], 'saida', { cor: '#1c5c9e', rug: 0.9 }, 0.0);
    // respiros do motor
    k.na(7, () => {
      f.tinta(PRETO);
      for (const y of [0.72, 0.8, 0.88, 0.96, 1.04]) f.em([0, y, -5.548], [0.5, 0, 0], () => f.caixa(1.3, 0.05, 0.012, 0));
    });
    k.limpadores([[[0.2, -2.2], [0.5, -1.2], [1.9, -0.3]], [[0.2, 2.2], [0.5, 1.2], [1.9, 0.3]]]);
  },
});
