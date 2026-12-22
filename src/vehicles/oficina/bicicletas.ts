import { type V2, type V3, contorno, lerp, linha, macio, passos } from './conta';
import { CAPRICHO, Forja, type Nivel, type Tinta } from './forja';
import { CHAO, type Ficha, doAssento, giraEm, rodando } from './ficha';
import { casco, type Corte } from './moldes';
import { cano, estofado, mola, paralamaArco, pino } from './pecas';
import { ACO, BORRACHA, CROMO, ESCURO, PRETO, rodaDeRaios } from './roda';

/**
 * Magrela 18 (de 18 marchas, com garfo de mola e guidão reto) e Magrela Motor (com motorzinho de
 * 25 cc no meio do quadro e tanque no cano). O mesmo quadro de losango, com as peças de cada uma.
 */
const EIXO_F = 0.575;
const EIXO_T = -0.505;
const RAIO = 0.335;
const COLUNA = { p: [0, 0.74, 0.37] as V3, d: [0, 0.9418, -0.3363] as V3 };
const MOVIMENTO = { y: 0.29, z: -0.085, braco: 0.155, lado: 0.135 };
const PEZINHO: V3 = [0.055, 0.3, -0.38];
const P = { guidao: 1, rodaF: 2, rodaT: 3, pedivela: 4, pedalE: 5, pedalD: 6, descanso: 7 };

const TINTA: Tinta = { cor: '#ffffff', rug: 0.18, lataria: 1 };
const NAPA: Tinta = { cor: '#17181a', rug: 0.55 };
const ALUM: Tinta = { cor: '#a9acae', metal: 0.85, rug: 0.4 };
const FERRO: Tinta = { cor: '#1b1b1d', rug: 0.42 };

const naColuna = (y: number): number => COLUNA.p[2] + (COLUNA.p[1] - y) * 0.357;
/** Punhos: Magrela 18 (reto) e Magrela Motor (curvo). */
const PUNHO = { dezoito: [0.27, 1.045, 0.262] as V3, motor: [0.285, 1.09, 0.15] as V3 };

function fazBici(motor: boolean, nivel: Nivel): { chapa: Forja; vidro: Forja | null } {
  const f = new Forja();
  const g = new Forja();
  const perto = nivel < 2;
  const longe = nivel === 3;
  f.capricho = g.capricho = CAPRICHO[nivel];
  const s = (a: number, b: number, c: number) => [a, nivel === 1 && a > 12 ? Math.round(a * 0.65) : a, b, c][nivel];
  const { y: my, z: mz, braco, lado } = MOVIMENTO;
  const l = s(10, 6, 4);

  // ------------------------------------------------------------ quadro

  const frente: V3 = [0, motor ? 0.8 : 0.815, naColuna(0.81) - 0.012];
  const embaixo: V3 = [0, 0.728, naColuna(0.728) - 0.014];
  f.tinta(TINTA);
  f.tubo([[0, my, mz], [0, 0.8, -0.235]], 0.0165, l);
  f.tubo([frente, motor ? [0, 0.765, -0.222] : [0, 0.705, -0.206]], motor ? 0.0155 : 0.0175, l);
  f.tubo([embaixo, [0, my, mz]], motor ? 0.017 : 0.0205, l);
  f.tubo([[0, 0.862, naColuna(0.862)], [0, 0.69, naColuna(0.69)]], 0.0215, s(12, 7, 4), { tampas: true });
  f.dosDois(() => {
    f.tinta(TINTA);
    cano(f, [[0.022, my, mz - 0.01], [0.036, my + 0.006, mz - 0.1], [0.064, RAIO, EIXO_T]], 0.0105, s(8, 5, 3), s(6, 3, 1));
    cano(f, [[0.014, motor ? 0.75 : 0.71, motor ? -0.222 : -0.21], [0.038, 0.62, -0.29], [0.064, RAIO, EIXO_T]], 0.0085, s(8, 5, 3), s(6, 3, 1));
  });
  if (!longe) {
    f.em([0, my, mz], [0, 0, 0], () => f.torno([[0, -0.038], [0.024, -0.038], [0.024, 0.038], [0, 0.038]], s(14, 8, 5)));
    f.tinta(motor ? CROMO : PRETO);
    f.tubo([[0, 0.79, -0.232], [0, 0.812, -0.2385]], 0.0205, s(10, 6, 4), { tampas: true });
    for (const y of [0.866, 0.688]) f.tubo([[0, y - 0.008, naColuna(y - 0.008)], [0, y + 0.008, naColuna(y + 0.008)]], 0.025, s(12, 7, 4), { tampas: true });
  }

  // ------------------------------------------------------------ selim esportivo
  f.tinta(motor ? CROMO : ACO);
  f.tubo([[0, 0.79, -0.232], [0, 0.9, -0.2635]], 0.0135, s(8, 5, 3));
  f.tinta(NAPA);
  const selim = estofado(f, {
    z0: motor ? -0.1 : -0.085, z1: -0.385,
    topo: (t) => 0.946 - 0.01 * macio(0.0, 0.35, t) + 0.018 * macio(0.5, 1, t),
    fundo: (t) => lerp(0.918, 0.895, t),
    meia: (t) => lerp(0.02, motor ? 0.108 : 0.078, macio(0.25, 0.85, t)),
    n: s(16, 9, 5), m: s(16, 9, 5),
  });
  if (perto) {
    f.tinta(motor ? { cor: '#8b1a16', rug: 0.5 } : { cor: '#c9ccce', rug: 0.4 });
    for (const q of [0.12, -0.12]) f.tubo(passos(12, 0.2, 0.92).map((t) => selim(t, q)), 0.0024, 3);
    f.tinta(CROMO);
    f.dosDois(() => {
      cano(f, [[0.03, 0.912, -0.36], [0.022, 0.898, -0.28], [0.014, 0.912, -0.14]], 0.0036, 4, 8);
      if (motor) mola(f, [0.06, 0.86, -0.345], [0.06, 0.905, -0.35], 0.015, 3, 0.0028);
    });
    if (motor) f.dosDois(() => cano(f, [[0.06, 0.862, -0.345], [0.03, 0.872, -0.3], [0.0, 0.885, -0.262]], 0.0036, 4, 6));
  }

  // ------------------------------------------------------------ transmissão (lado direito)
  const X = -0.052;
  const elo: Tinta = { cor: '#4b463e', metal: 0.75, rug: 0.5 };
  if (!longe) {
    f.tinta(elo);
    f.tubo([[X, my + 0.088, mz + 0.005], [X, RAIO + 0.044, EIXO_T]], 0.0042, 4);
    if (motor) f.tubo([[X, my - 0.088, mz], [X, RAIO - 0.042, EIXO_T]], 0.0042, 4);
    else {
      // câmbio de trás: a corrente passa nas duas roldanas
      const [r1, r2]: V3[] = [[X, RAIO - 0.075, EIXO_T + 0.02], [X, RAIO - 0.145, EIXO_T + 0.045]];
      f.tubo([[X, my - 0.088, mz], r2], 0.0042, 4);
      f.tubo([r1, r2], 0.0042, 4);
      f.tinta(PRETO);
      for (const r of [r1, r2]) f.em(r, [0, 0, 0], () => f.torno([[0, -0.004], [0.017, -0.004], [0.017, 0.004], [0, 0.004]], 10));
      f.tubo([[X - 0.012, r1[1], r1[2]], [X - 0.012, r2[1], r2[2]]], 0.0075, 5, { tampas: true });
      f.tinta(ALUM);
      f.tubo([[X - 0.016, RAIO - 0.015, EIXO_T - 0.005], [X - 0.024, r1[1] + 0.012, r1[2] - 0.012], [X - 0.012, r1[1], r1[2]]], 0.0095, 5, { tampas: true });
      // câmbio da frente
      f.tubo([[-0.02, my + 0.135, mz - 0.022], [X, my + 0.115, mz - 0.01]], 0.008, 5, { tampas: true });
      f.em([X, my + 0.098, mz - 0.012], [0.1, 0, 0], () => f.caixa(0.014, 0.024, 0.055, 0.003));
    }
  }
  const roda = (z: number, peca: number) => {
    f.peca = peca;
    f.em([0, RAIO, z], [0, 0, 0], () => rodaDeRaios(f, nivel, { raio: RAIO, largura: motor ? 0.048 : 0.054, aro: motor ? 0.294 : 0.288, raios: 32, fio: 0.0014, cubo: 0.026, cuboL: 0.085, piso: true, aroTinta: motor ? CROMO : { cor: '#8f9396', metal: 0.9, rug: 0.35 } }));
    if (peca === P.rodaT && !longe) {
      f.em([X, RAIO, z], [0, Math.PI, 0], () => {
        const dentes: V2[] = motor ? [[0.042, 0]] : [[0.05, -0.012], [0.045, -0.007], [0.04, -0.002], [0.035, 0.003], [0.03, 0.008], [0.025, 0.013]];
        for (const [i, [r, x]] of dentes.entries()) {
          if (nivel === 2 && i % 2) continue;
          f.tinta(i % 2 ? elo : ACO);
          f.torno([[r * 0.5, x - 0.0015], [r, x - 0.0015], [r, x + 0.0015], [r * 0.5, x + 0.0015]], s(16, 9, 6));
        }
      });
      if (motor) {
        // coroa do motor, do lado esquerdo
        f.tinta(ACO);
        f.em([0.05, RAIO, z], [0, 0, 0], () => f.torno([[0.05, -0.0025], [0.092, -0.0025], [0.092, 0.0025], [0.05, 0.0025]], s(24, 12, 8)));
      }
    }
    f.peca = 0;
  };
  roda(EIXO_F, P.rodaF);
  roda(EIXO_T, P.rodaT);
  if (!longe) {
    f.tinta(ACO);
    f.tubo([[-0.076, RAIO, EIXO_T], [0.076, RAIO, EIXO_T]], 0.006, 6, { tampas: true });
  }

  // ------------------------------------------------------------ pedivela e pedais
  f.peca = P.pedivela;
  f.tinta(motor ? CROMO : ALUM);
  f.tubo([[-0.072, my, mz], [0.072, my, mz]], 0.009, s(8, 5, 3), { tampas: true });
  f.tubo([[0.07, my, mz], [0.086, my - braco, mz]], 0.0095, s(7, 4, 3), { tampas: true });
  f.tubo([[-0.07, my, mz], [-0.086, my + braco, mz]], 0.0095, s(7, 4, 3), { tampas: true });
  f.em([X, my, mz], [0, 0, 0], () => {
    const n = s(28, 14, 8);
    const coroas: V2[] = motor ? [[0.09, 0]] : nivel > 1 ? [[0.092, -0.006]] : [[0.092, -0.008], [0.076, 0], [0.058, 0.008]];
    for (const [i, [r, x]] of coroas.entries()) {
      f.tinta(i % 2 ? ACO : motor ? CROMO : elo);
      f.torno([[r - 0.016, x + 0.0022], [r, x + 0.0022], [r, x - 0.0022], [r - 0.016, x - 0.0022], [r - 0.016, x + 0.0022]].reverse() as V2[], n);
    }
    if (longe) return;
    f.tinta(motor ? CROMO : ALUM);
    for (let k = 0; k < 5; k++) f.em([-0.006, 0, 0], [(k * Math.PI * 2) / 5, 0, 0], () => f.em([0, 0.045, 0], [0, 0, 0], () => f.caixa(0.006, 0.07, 0.015, 0.001)));
  });
  for (const k of [1, -1]) {
    f.peca = k > 0 ? P.pedalE : P.pedalD;
    f.em([k * lado, my - k * braco, mz], [0, 0, 0], () => {
      f.tinta(PRETO);
      f.caixa(0.092, 0.022, 0.066, 0.005);
      if (longe) return;
      f.tinta({ cor: '#e8790f', rug: 0.15 });
      for (const q of [1, -1]) f.em([0, 0, q * 0.0335], [0, 0, 0], () => f.caixa(0.05, 0.013, 0.003, 0.001));
    });
  }
  f.peca = P.descanso;
  f.tinta(motor ? CROMO : FERRO);
  if (!longe) f.tubo([PEZINHO, [0.1, 0.16, -0.4], [0.145, 0.02, -0.42]], 0.0075, s(6, 4, 3), { tampas: true });
  f.peca = 0;

  if (motor) fazMotor(f, nivel, s);
  else if (!longe) {
    // garrafinha no cano de baixo
    const eixo = (t: number): V3 => [0, lerp(embaixo[1], my, t), lerp(embaixo[2], mz, t)];
    const fora = (p: V3, k: number): V3 => [0, p[1] + 0.68 * k, p[2] - 0.73 * k];
    f.tinta({ cor: '#d8dcdf', rug: 0.35 });
    pino(f, fora(eixo(0.78), 0.062), fora(eixo(0.36), 0.062), [[0, 0], [0, 0.034], [0.7, 0.036], [0.78, 0.03], [0.86, 0.0335], [1, 0.03], [1, 0]], s(14, 8, 5));
    f.tinta({ cor: '#c8231c', rug: 0.4 });
    pino(f, fora(eixo(0.36), 0.062), fora(eixo(0.28), 0.062), [[0, 0.031], [0.5, 0.026], [0.6, 0.011], [1, 0.011], [1, 0]], s(12, 7, 5));
    f.tinta(PRETO);
    if (perto) for (const t of [0.72, 0.5]) f.tubo(passos(10, -0.5, Math.PI + 0.5).slice(0, -1).map((a): V3 => {
      const p = fora(eixo(t), 0.062);
      return [Math.cos(a) * 0.038, p[1] + Math.sin(a) * 0.68 * 0.038, p[2] - Math.sin(a) * 0.73 * 0.038];
    }), 0.0035, 4);
  }

  // ------------------------------------------------------------ freios de trás, para-lamas e bagageiro
  if (motor) {
    paralamaArco(f, { y: RAIO, z: EIXO_T, raio: 0.366, de: 30, ate: 178, larg: () => 0.032, saia: () => 0.013, tinta: CROMO, n: s(24, 13, 7), m: s(6, 3, 2) });
    f.tinta(FERRO);
    const bag = contorno([[0.066, -0.27, 0.04], [0.066, -0.71, 0.05], [-0.066, -0.71, 0.05], [-0.066, -0.27, 0.04]], s(4, 2, 1));
    f.tubo(bag.map(([a, b]): V3 => [a, 0.735, b]), 0.006, s(6, 4, 3), { fecha: true });
    if (!longe) {
      for (const z of [-0.36, -0.46, -0.56, -0.65]) f.tubo([[-0.064, 0.735, z], [0.064, 0.735, z]], 0.0048, s(5, 4, 3));
      f.dosDois(() => f.tubo([[0.066, 0.733, -0.58], [0.07, RAIO + 0.012, EIXO_T - 0.008]], 0.005, s(6, 4, 3)));
      f.tinta({ cor: '#b0140e', rug: 0.12 });
      f.em([0, 0.71, -0.722], [0, 0, 0], () => f.caixa(0.07, 0.034, 0.024, 0.008, 1));
    }
  } else if (!longe) {
    // freio de hastes na roda de trás
    f.dosDois(() => {
      f.tinta(ALUM);
      f.tubo([[0.034, 0.605, -0.34], [0.044, 0.715, -0.345]], 0.0068, 5, { tampas: true });
      f.tinta(BORRACHA);
      f.em([0.031, RAIO + 0.277, EIXO_T + 0.158], [0.55, 0, 0], () => f.caixa(0.012, 0.014, 0.06, 0.003));
    });
    f.tinta({ cor: '#b0140e', rug: 0.12 });
    f.em([0, 0.862, -0.288], [0.2, Math.PI, 0], () => f.disco(0.02, s(12, 8, 6), undefined, 0.006));
  }

  // ------------------------------------------------------------ garfo e guidão (viram juntos)
  f.peca = g.peca = P.guidao;
  if (motor) {
    f.tinta(TINTA);
    f.dosDois(() => {
      f.tinta(TINTA);
      cano(f, [[0.0, 0.684, naColuna(0.684) + 0.002], [0.036, 0.68, naColuna(0.68) + 0.003], [0.046, 0.64, naColuna(0.64) + 0.004], [0.05, 0.48, naColuna(0.48) + 0.012], [0.053, RAIO, EIXO_F]], 0.0115, s(8, 5, 3), s(14, 7, 4));
    });
    paralamaArco(f, { y: RAIO, z: EIXO_F, raio: 0.366, de: 45, ate: 172, larg: () => 0.032, saia: () => 0.013, tinta: CROMO, n: s(20, 11, 6), m: s(6, 3, 2) });
  } else {
    // garfo de mola: canela brilhante em cima, bota embaixo
    const no = (y: number, x = 0.058): V3 => [x, y, naColuna(y) + 0.05];
    f.dosDois(() => {
      f.tinta(CROMO);
      f.tubo([no(0.71), no(0.52)], 0.0125, s(10, 6, 4));
      f.tinta(TINTA);
      pino(f, no(0.55), [0.058, RAIO - 0.012, EIXO_F], [[0, 0], [0, 0.0185], [0.08, 0.0195], [0.85, 0.017], [1, 0.013], [1, 0]], s(12, 7, 4));
      if (longe) return;
      f.tinta(BORRACHA);
      pino(f, no(0.6), no(0.55), [[0, 0.0135], [0.3, 0.019], [0.5, 0.0155], [0.75, 0.02], [1, 0.018]], s(10, 6, 4));
      f.tinta(ALUM);
      f.tubo([[0.036, 0.615, naColuna(0.615) + 0.09], [0.048, 0.735, naColuna(0.735) + 0.085]], 0.0068, 5, { tampas: true });
      f.tinta(BORRACHA);
      f.em([0.031, RAIO + 0.306, EIXO_F - 0.085], [-1.1, 0, 0], () => f.caixa(0.012, 0.014, 0.06, 0.003));
    });
    f.tinta(TINTA);
    f.em([0, 0.692, naColuna(0.692) + 0.032], [-0.34, 0, 0], () => f.caixa(0.155, 0.034, 0.062, 0.012, 1));
    if (!longe) f.dosDois(() => f.tubo([no(0.56, 0.055), [0.05, 0.585, naColuna(0.58) + 0.11], [0, 0.6, naColuna(0.6) + 0.13]], 0.009, 6));
  }
  if (!longe) {
    f.tinta(ACO);
    f.tubo([[-0.07, RAIO, EIXO_F], [0.07, RAIO, EIXO_F]], 0.006, 6, { tampas: true });
  }
  const [px, py, pz] = motor ? PUNHO.motor : PUNHO.dezoito;
  f.tinta(motor ? CROMO : PRETO);
  const alto = motor ? 0.99 : 0.985;
  f.tubo([[0, 0.86, naColuna(0.86)], [0, alto, naColuna(alto)]], 0.0135, s(8, 5, 3), { tampas: true });
  const meio: V3 = [0, alto + 0.015, naColuna(alto) + (motor ? 0.03 : 0.075)];
  f.tubo([[0, alto - 0.01, naColuna(alto)], meio], 0.0135, s(8, 5, 3), { tampas: true });
  const barra: V3[] = motor
    ? [meio, [0.05, meio[1] + 0.003, meio[2]], [0.12, 1.06, meio[2] + 0.02], [0.2, 1.1, meio[2] - 0.012], [px - 0.022, 1.103, lerp(meio[2], pz, 0.55)], [px, py - 0.004, pz], [px + 0.006, py - 0.016, pz - 0.06]]
    : [meio, [0.06, meio[1] + 0.002, meio[2]], [0.12, py - 0.008, meio[2] - 0.004], [0.2, py - 0.004, lerp(meio[2], pz, 0.5)], [px, py - 0.004, pz], [px + 0.06, py - 0.005, pz - 0.022]];
  f.dosDois(() => {
    f.tinta(motor ? CROMO : PRETO);
    f.tubo(linha(barra, s(16, 9, 5)), 0.0108, s(8, 5, 3));
    f.tinta(BORRACHA);
    const [a, b]: V3[] = motor ? [[px - 0.007, py, pz + 0.055], [px + 0.007, py - 0.016, pz - 0.064]] : [[px - 0.062, py - 0.003, pz + 0.022], [px + 0.064, py - 0.005, pz - 0.024]];
    pino(f, a, b, [[0, 0], [0, 0.021], [0.05, 0.021], [0.07, 0.0158], [0.95, 0.0165], [0.97, 0.019], [1, 0.017], [1, 0]], s(10, 6, 4));
    if (longe) return;
    // manetes, trocadores de marcha e cabos
    f.tinta(motor ? CROMO : ALUM);
    if (motor) cano(f, [[px - 0.02, py + 0.004, pz + 0.08], [px - 0.016, py - 0.022, pz + 0.085], [px - 0.006, py - 0.04, pz + 0.02], [px, py - 0.05, pz - 0.05]], 0.0055, s(5, 4, 3), s(7, 3, 2));
    else {
      cano(f, [[px - 0.09, py - 0.006, pz + 0.035], [px - 0.075, py - 0.014, pz + 0.066], [px - 0.01, py - 0.028, pz + 0.05], [px + 0.045, py - 0.036, pz + 0.02]], 0.0055, s(5, 4, 3), s(7, 3, 2));
      f.tinta(PRETO);
      f.em([px - 0.095, py - 0.018, pz + 0.03], [0, 0.3, 0], () => f.caixa(0.036, 0.026, 0.036, 0.008));
      // chifres na ponta do guidão
      f.tubo([[px + 0.055, py - 0.005, pz - 0.02], [px + 0.058, py + 0.012, pz + 0.03], [px + 0.052, py + 0.026, pz + 0.068]], 0.0105, s(7, 5, 3), { tampas: true });
    }
    if (perto) {
      f.tinta(PRETO);
      cano(f, [[px - 0.09, py - 0.01, pz + 0.05], [0.13, py - 0.02, pz + 0.16], [0.05, 0.88, naColuna(0.88) + 0.12], [0.02, 0.76, naColuna(0.76) + 0.07]], 0.0028, 3, 10);
    }
  });
  if (motor) {
    // farolete redondo
    f.tinta(CROMO);
    f.em([0, 0.905, 0.402], [0.08, -Math.PI / 2, 0], () => f.torno(perto ? [[0, -0.085], [0.03, -0.08], [0.045, -0.055], [0.053, -0.01], [0.055, 0.004], [0.048, 0.004]] : [[0, -0.08], [0.045, -0.05], [0.054, 0.004]], s(18, 11, 6)));
    f.tinta({ cor: '#ffffff', metal: 0.5, rug: 0.16 });
    f.em([0, 0.905, 0.403], [0.08, 0, 0], () => f.disco(0.05, s(18, 11, 6), 'farol'));
    if (!longe) f.tubo([[0, 0.875, naColuna(0.87)], [0, 0.88, 0.37]], 0.009, 5);
  }
  f.peca = g.peca = 0;

  f.sombreia((p, n) => 1 - 0.3 * macio(0.4, 0.05, p[1]) * macio(0.8, -0.2, n[1]), 0);
  if (longe) return { chapa: f, vidro: null };
  if (perto) {
    // nome no cano de baixo (na de motor, no de cima)
    const [a, b]: V3[] = motor ? [frente, [0, 0.765, -0.222]] : [embaixo, [0, my, mz]];
    const k = motor ? 0.8 : 0.3;
    const c: V3 = [0, lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
    const d: V3 = [0, a[1] - b[1], a[2] - b[2]];
    g.tinta({ cor: '#ffffff', rug: 0.35 }, 1);
    if (!motor) for (const q of [1, -1]) g.adesivo([q * 0.0222, c[1], c[2]], 0.17, 0.034, [q, 0, 0], [0, -d[2], d[1]], 'nomeMagrela18');
  }
  g.tinta({ cor: '#000000', rug: 1 }, 0.45);
  g.peca = CHAO;
  g.adesivo([0, 0.018, 0.02], 0.55, 1.95, [0, 1, 0], [0, 0, 1], 'sombra');
  if (perto && motor) {
    g.peca = 0;
    g.tinta({ cor: '#ffffff', rug: 0.4 }, 1);
    for (const q of [1, -1]) g.adesivo([q * 0.0635, 0.842, 0.075], 0.17, 0.04, [q, 0.12, 0], [0, 1, 0], 'nomeMagrelaMotor');
  }
  return { chapa: f, vidro: g };
}

/** O motorzinho de dois tempos, o tanque em cima do cano, o escapamento e a corrente do lado esquerdo. */
function fazMotor(f: Forja, nivel: Nivel, s: (a: number, b: number, c: number) => number): void {
  const perto = nivel < 2;
  const longe = nivel === 3;
  // tanque em gota
  f.tinta(TINTA);
  const t: Corte[] = [{ a: [0.838, 0.232], b: [0.81, 0.235], m: 0.022 }, { a: [0.882, 0.18], b: [0.806, 0.185], m: 0.054 }, { a: [0.894, 0.09], b: [0.8, 0.09], m: 0.064 }, { a: [0.878, -0.02], b: [0.794, -0.02], m: 0.056 }, { a: [0.832, -0.1], b: [0.79, -0.1], m: 0.028 }];
  casco(f, t, { n: s(16, 9, 4), m: s(16, 10, 6), eL: 0.8, eA: 0.8 });
  f.tinta(CROMO);
  if (!longe) f.em([0, 0.89, 0.11], [0, 0, Math.PI / 2], () => f.torno([[0.022, -0.004], [0.022, 0.012], [0.016, 0.017], [0, 0.018]], s(14, 8, 6)));

  // cárter e cilindro com aletas
  f.tinta(ALUM);
  f.em([0, 0.43, 0.005], [0.25, 0, 0], () => f.caixa(0.09, 0.115, 0.15, 0.03, s(3, 1, 1)));
  if (!longe) {
    f.em([0.045, 0.425, 0.02], [0, 0, 0], () => f.torno([[0.056, -0.012], [0.055, 0.012], [0.045, 0.02], [0, 0.021]], s(18, 10, 6)));
    f.em([-0.045, 0.425, 0.0], [0, Math.PI, 0], () => f.torno([[0.05, -0.012], [0.049, 0.014], [0.04, 0.02], [0, 0.021]], s(18, 10, 6)));
    f.tinta({ cor: '#85898b', metal: 0.8, rug: 0.5 });
    f.em([0, 0.49, 0.03], [0.32, 0, 0], () => {
      const n = perto ? 8 : 4;
      const al: V2[] = [];
      for (let k = 0; k < n; k++) al.push([0.034, (k / n) * 0.1], [0.05, 0.003 + (k / n) * 0.1], [0.05, 0.006 + (k / n) * 0.1], [0.034, 0.009 + (k / n) * 0.1]);
      f.em([0, 0, 0], [0, 0, Math.PI / 2], () => f.torno([...al, [0.045, 0.104], [0.043, 0.122], [0.02, 0.13], [0, 0.13]], s(16, 9, 6)));
      f.tinta({ cor: '#e8e6e0', rug: 0.3 });
      f.tubo([[0, 0.128, 0], [0, 0.158, 0]], 0.008, 6);
      f.tinta(PRETO);
      f.tubo([[0, 0.152, 0], [0, 0.178, 0]], 0.011, 6, { tampas: true });
    });
    // carburador e filtro redondo
    f.tinta(ALUM);
    f.em([0, 0.535, -0.045], [0.32, 0, 0], () => f.caixa(0.034, 0.045, 0.05, 0.008));
    f.tinta(FERRO);
    f.em([0, 0.545, -0.082], [0.32, Math.PI / 2, 0], () => f.torno([[0.036, -0.012], [0.036, 0.018], [0.028, 0.024], [0, 0.024]], s(16, 9, 6)));
    // escapamento curto
    f.tinta(CROMO);
    cano(f, [[0, 0.53, 0.085], [-0.012, 0.51, 0.125], [-0.03, 0.42, 0.125], [-0.036, 0.34, 0.09]], 0.0115, s(8, 5, 3), s(10, 5, 2));
    pino(f, [-0.036, 0.345, 0.092], [-0.05, 0.2, -0.02], [[0, 0.0115], [0.12, 0.025], [0.9, 0.026], [1, 0.012], [1, 0]], s(14, 8, 5));
    f.tinta(ESCURO);
    // corrente do motor até a roda de trás
    f.tinta({ cor: '#4b463e', metal: 0.75, rug: 0.5 });
    for (const [a, b] of [[0.446, RAIO + 0.09], [0.404, RAIO - 0.09]]) f.tubo([[0.058, a, -0.005], [0.054, b, EIXO_T]], 0.0042, 4);
    f.tinta(FERRO);
    cano(f, [[0, 0.79, -0.06], [0.012, 0.7, -0.06], [0.004, 0.56, -0.05]], 0.0035, 4, 6);
  }
}

function ficha(motor: boolean): Ficha {
  const punho = motor ? PUNHO.motor : PUNHO.dezoito;
  return {
    faz: (n) => fazBici(motor, n),
    raio: RAIO,
    farois: motor ? [{ p: [0, 0.905, 0.408], r: [0.045, 0.045], peca: P.guidao }] : [],
    lanternas: motor ? [{ p: [0, 0.71, -0.735], r: [0.032, 0.014] }] : [],
    mexe(m, e) {
      giraEm(m[P.guidao], COLUNA.p, COLUNA.d, -e.vira);
      rodando(m[P.rodaF], [0, RAIO, EIXO_F], e.roda, m[P.guidao]);
      rodando(m[P.rodaT], [0, RAIO, EIXO_T], e.roda);
      const { y, z, braco } = MOVIMENTO;
      rodando(m[P.pedivela], [0, y, z], e.pedal);
      const [dy, dz] = [braco * (1 - Math.cos(e.pedal)), -braco * Math.sin(e.pedal)];
      m[P.pedalE].makeTranslation(0, dy, dz);
      m[P.pedalD].makeTranslation(0, -dy, -dz);
      giraEm(m[P.descanso], PEZINHO, [1, 0, 0], 1.35 * (1 - e.parado));
      giraEm(m[CHAO], [0, 0, 0], [0, 0, 1], -e.tomba);
    },
    apoio(m, a) {
      const { y, z, braco, lado } = MOVIMENTO;
      const mao = (x: number) => doAssento(m[P.guidao], [x, punho[1] + 0.014, punho[2]], a);
      return {
        pes: [doAssento(m[P.pedalE], [lado, y - braco + 0.012, z], a), doAssento(m[P.pedalD], [-lado, y + braco + 0.012, z], a)],
        maos: [mao(punho[0]), mao(-punho[0])],
        tronco: motor ? 0.2 : 0.42,
      };
    },
  };
}

export const MAGRELA18 = ficha(false);
export const MAGRELA_MOTOR = ficha(true);
