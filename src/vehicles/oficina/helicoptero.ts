import { type V2, type V3, lerp, linha, passos, soma } from './conta';
import type { NomeFigura } from './figuras';
import { CAPRICHO, Forja, type Nivel, type Tinta } from './forja';
import { type Ficha, doAssento, giraEm } from './ficha';
import { FIBRA, INOX, TINTA, curvaDe, pot } from './barco';
import { casco } from './moldes';
import { pino } from './pecas';
import { ACO, ESCURO, PRETO } from './roda';

/**
 * Helicóptero Esquilinho: cabine redonda e envidraçada, cauda comprida, hélice de três pás com 9,6 m
 * de ponta a ponta e pouso em esquis. A origem fica no chão, embaixo do mastro da hélice. Quem pilota
 * senta na esquerda.
 */
const P = { rotor: 1, cauda: 2, portaE: 3, portaD: 4, ciclico: 5, coletivo: 6 };
const TROCA = { [P.portaE]: P.portaD };
/** Meia hélice (m) e a altura dela; o centro da hélice pequena de trás. */
export const ROTOR = { raio: 4.8, alto: 3.08 };
export const CAUDA: { p: V3; raio: number } = { p: [-0.3, 2.16, -6.2], raio: 0.86 };
const PISO = 0.64;
const PILOTO = 0.4;
const BICO = 2.5;
const VIDRO: Tinta = { cor: '#1d2b30', rug: 0.04 };
const FAIXA: Tinta = { cor: '#f0b51e', rug: 0.2 };

const larga = curvaDe([[-2.1, 0.3], [-1.6, 0.56], [-1.0, 0.86], [-0.4, 0.95], [0.9, 0.95], [1.5, 0.86], [2.0, 0.64], [2.3, 0.4], [2.44, 0.22], [BICO, 0.01]]);
const teto = curvaDe([[-2.1, 2.05], [-1.5, 2.2], [-0.6, 2.28], [0.6, 2.3], [1.1, 2.2], [1.5, 1.98], [1.9, 1.66], [2.2, 1.38], [2.4, 1.17], [BICO, 1.0]]);
const barriga = curvaDe([[-2.1, 1.48], [-1.5, 1.02], [-1.0, 0.7], [-0.4, 0.56], [1.4, 0.55], [1.9, 0.6], [2.25, 0.73], [2.42, 0.87], [BICO, 0.98]]);
const cintura = curvaDe([[-2.1, 1.76], [-1, 1.52], [0, 1.36], [1.2, 1.3], [2, 1.12], [2.35, 1.02], [BICO, 0.99]]);
/** Casca da cabine: `z` ao comprido e `v` na volta (0 = no alto, 1 = embaixo), do lado esquerdo. */
const pele = (z: number, v: number): V3 => {
  const a = v * Math.PI;
  const [s, c] = [Math.max(0, Math.sin(a)), Math.cos(a)];
  const y = cintura(z);
  return [larga(z) * pot(s, c > 0 ? 0.62 : 0.42), c > 0 ? y + (teto(z) - y) * pot(c, 0.74) : y - (y - barriga(z)) * pot(-c, 0.62), z];
};
/** A mesma casca, um dedo para dentro. */
const forro = (z: number, v: number): V3 => {
  const p = pele(z, v);
  const c: V3 = [0, cintura(z), z];
  return [p[0] - 0.035 * Math.min(1, p[0] * 4), lerp(p[1], c[1], 0.035), z];
};

// ---- as linhas que dividem a casca
/** Beirada da frente e a de trás da porta. */
const zFrente = curvaDe([[0.16, 0.92], [0.3, 1.2], [0.47, 1.46], [0.65, 1.5], [0.84, 1.3]]);
const zTras = curvaDe([[0.16, 0.24], [0.5, 0.2], [0.84, 0.24]]);
const PORTA = [0.16, 0.84] as const;
const JANELA = [0.2, 0.465] as const;
const FUNDO = -0.95;
const DOBRADICA: V3 = [0.84, 1.1, 1.44];
/** Quanto a porta abre (rad). */
const ABRE = 1.15;

type Linha = number | ((v: number) => number);
const em = (l: Linha, v: number) => (typeof l === 'number' ? l : l(v));

function faz(nivel: Nivel): { chapa: Forja; vidro: Forja | null } {
  const f = new Forja();
  const g = new Forja();
  f.capricho = g.capricho = CAPRICHO[nivel];
  const s = (a: number, b: number, c: number, d: number) => [a, b, c, d][nivel];
  const nc = s(8, 5, 4, 3);
  /** Pedaço da casca entre duas linhas ao comprido e duas alturas da volta (os dois lados). */
  const pedaco = (de: Linha, ate: Linha, v0: number, v1: number, n: number, m: number, o: { dentro?: boolean; em?: Forja; afasta?: number } = {}) =>
    (o.em ?? f).dosDois(
      () => (o.em ?? f).superficie(passos(n), passos(m, v0, v1), (u, v) => (o.dentro ? forro : pele)(lerp(em(ate, v), em(de, v), u), v), { vira: !o.dentro, afasta: o.afasta }),
      TROCA,
    );
  const naPorta = (fn: () => void) => {
    f.peca = g.peca = P.portaE;
    fn();
    f.peca = g.peca = 0;
  };
  const N = s(9, 6, 4, 2);
  const M = s(3, 2, 1, 1);

  // ------------------------------------------------------------ lataria: frente, atrás, teto e barriga
  const cores: [number, number, Tinta][] = [[0.47, 0.6, TINTA], [0.6, 0.66, FAIXA], [0.66, 0.84, FIBRA]];
  for (const [v0, v1, tinta] of cores) {
    f.tinta(tinta);
    const m = v1 - v0 < 0.1 ? 1 : M;
    // da porta ao bico, com as fileiras mais juntas na ponta
    f.dosDois(() => f.superficie(passos(s(16, 10, 6, 4)), passos(m, v0, v1), (u, v) => pele(lerp(BICO, zFrente(v), pot(u, 1.8)), v), { vira: true }));
    pedaco(-2.1, zTras, v0, v1, N + 2, m);
  }
  f.tinta(TINTA);
  pedaco(-2.1, -0.72, JANELA[0], 0.47, N, M);
  pedaco(-0.72, zTras, JANELA[1], 0.47, 2, 1);
  pedaco(0.1, zTras, JANELA[0], JANELA[1], 1, M);
  pedaco(-2.1, zTras, PORTA[0], JANELA[0], N, 1);
  f.superficie(passos(s(12, 8, 5, 3), 0.94, -2.1), passos(s(12, 8, 4, 2), -PORTA[0], PORTA[0]), (z, v) => {
    const p = pele(z, Math.abs(v));
    return [Math.sign(v) * p[0], p[1], p[2]];
  }, { vira: true });
  f.tinta(FIBRA);
  f.superficie([...passos(s(6, 4, 3, 2)).map((t) => BICO - 1.2 * pot(t, 1.8)), ...passos(s(10, 6, 4, 3), 1.2, -2.1)], passos(s(6, 4, 2, 2), -1, 1), (z, q) => {
    const p = pele(z, 1 - (1 - PORTA[1]) * Math.abs(q));
    return [Math.sign(q) * p[0], p[1], p[2]];
  });

  // ------------------------------------------------------------ vidros da frente, de cima e da janela de trás
  const vidro = (de: Linha, ate: Linha, v0: number, v1: number, n: number, m: number) => {
    if (nivel > 2) {
      f.tinta(VIDRO);
      pedaco(de, ate, v0, v1, n, m);
      return;
    }
    g.tinta(VIDRO, 0.36);
    pedaco(de, ate, v0, v1, n, m, { em: g });
    if (nivel < 2) pedaco(de, ate, v0, v1, n, m, { em: g, dentro: true });
  };
  const brisa = (u: number, v: number) => lerp(BICO, em((q) => (q < 0.16 ? 0.94 : zFrente(q)), v), pot(u, 1.7));
  if (nivel > 2) f.tinta(VIDRO);
  else g.tinta(VIDRO, 0.36);
  const h = nivel > 2 ? f : g;
  h.dosDois(() => {
    h.superficie(passos(s(16, 10, 6, 4)), passos(s(8, 6, 4, 2), 0, 0.47), (u, v) => pele(brisa(u, v), v), { vira: true });
    if (nivel < 2) h.superficie(passos(s(16, 10, 6, 4)), passos(s(8, 6, 4, 2), 0, 0.47), (u, v) => forro(brisa(u, v), v));
  });
  vidro(-0.72, 0.1, ...JANELA, s(5, 3, 2, 1), s(4, 3, 2, 1));
  // janelinhas de baixo do bico, para ver o chão
  if (nivel < 3) {
    f.tinta(VIDRO);
    f.dosDois(() => f.superficie(passos(s(5, 3, 2, 1), 2.26, 1.72), passos(s(4, 3, 2, 1)), (z, w) => pele(z - 0.12 * w, lerp(0.7, 0.87, w)), { vira: true, afasta: 0.004 }));
  }
  // colunas: a do meio, as da porta e a borracha embaixo do vidro
  f.tinta(ESCURO);
  const cano = (pts: V3[], r: number, lados = nc) => f.tubo(pts, r, lados, { tampas: nivel < 2 });
  cano(passos(s(12, 8, 5, 3)).map((u) => soma(pele(brisa(u, 0), 0), [0, -0.006, 0])), 0.022);
  f.dosDois(() => {
    cano(passos(s(12, 8, 5, 3), PORTA[0], 0.47).map((v) => soma(pele(zFrente(v) + 0.025, v), [-0.012, 0, 0])), 0.026);
    cano(passos(s(12, 8, 5, 3)).map((u) => soma(pele(brisa(u, 0.47), 0.47), [-0.006, 0, 0])), 0.016);
    if (nivel < 3) cano([pele(0.94, 0), pele(0.94, 0.08), pele(0.94, 0.16)], 0.02);
    // borracha em volta da janela de trás
    if (nivel < 3) f.tubo([...passos(4, -0.72, 0.1).map((z) => pele(z, JANELA[0])), ...passos(3, 0.24, 0.44).map((v) => pele(0.1, v)), ...passos(4, 0.1, -0.72).map((z) => pele(z, JANELA[1])), ...passos(3, 0.44, 0.24).map((v) => pele(-0.72, v))], 0.012, s(5, 4, 3, 3), { fecha: true });
  });

  // ------------------------------------------------------------ portas da frente
  naPorta(() => {
    const [n, m] = [s(8, 5, 3, 2), M];
    for (const [v0, v1, tinta] of cores) {
      f.tinta(tinta);
      pedaco(zTras, zFrente, v0, v1, n, v1 - v0 < 0.1 ? 1 : m);
    }
    f.tinta(TINTA);
    const dentroF = (v: number) => zFrente(v) - 0.05;
    const dentroT = (v: number) => zTras(v) + 0.05;
    pedaco(zTras, zFrente, PORTA[0], JANELA[0], n, 1);
    pedaco(zTras, dentroT, ...JANELA, 1, m);
    pedaco(dentroF, zFrente, ...JANELA, 1, m);
    vidro(dentroT, dentroF, ...JANELA, n, s(5, 3, 2, 1));
    if (nivel > 2) return;
    // por dentro: forro, borracha em volta, maçaneta e puxador
    f.tinta({ cor: '#8d8f8c', rug: 0.8 });
    pedaco(zTras, zFrente, 0.47, PORTA[1], n, m + 1, { dentro: true });
    if (nivel < 2) {
      pedaco(zTras, dentroT, ...JANELA, 1, m, { dentro: true });
      pedaco(dentroF, zFrente, ...JANELA, 1, m, { dentro: true });
      pedaco(zTras, zFrente, PORTA[0], JANELA[0], n, 1, { dentro: true });
    }
    f.tinta(PRETO);
    const k = s(9, 6, 4, 2);
    const volta = [...passos(k, ...PORTA).map((v): V2 => [zFrente(v), v]), ...passos(3).slice(1, -1).map((t): V2 => [lerp(zFrente(PORTA[1]), zTras(PORTA[1]), t), PORTA[1]]), ...passos(k, PORTA[1], PORTA[0]).map((v): V2 => [zTras(v), v]), ...passos(3).slice(1, -1).map((t): V2 => [lerp(zTras(PORTA[0]), zFrente(PORTA[0]), t), PORTA[0]])];
    f.dosDois(() => f.tubo(volta.map(([z, v]) => soma(pele(z, v), [-0.02, 0, 0])), 0.018, s(5, 4, 3, 3), { fecha: true }), TROCA);
    f.dosDois(() => {
      f.tinta(INOX);
      const p = pele(0.34, 0.54);
      f.tubo([[p[0] - 0.005, p[1], 0.29], [p[0] + 0.035, p[1], 0.31], [p[0] + 0.035, p[1], 0.41], [p[0] - 0.005, p[1], 0.43]], 0.011, nc);
      f.tinta(PRETO);
      const q = forro(0.7, 0.53);
      f.tubo([[q[0], q[1], 0.6], [q[0] - 0.05, q[1], 0.62], [q[0] - 0.05, q[1], 0.82], [q[0], q[1], 0.84]], 0.013, nc);
    }, TROCA);
  });
  if (nivel < 3) {
    // batente da porta e dobradiças
    f.tinta({ cor: '#5b5f60', rug: 0.7 });
    const k = s(9, 6, 4, 2);
    f.dosDois(() => {
      cano(passos(k, ...PORTA).map((v) => soma(forro(zTras(v) - 0.02, v), [-0.01, 0, 0])), 0.024, s(6, 4, 3, 3));
      cano(passos(k, 0.47, PORTA[1]).map((v) => soma(forro(zFrente(v) + 0.02, v), [-0.01, 0, 0])), 0.024, s(6, 4, 3, 3));
      f.tinta(INOX);
      if (nivel < 2) for (const y of [0.86, 1.2]) f.em([0.875, y, 1.44], [0, 0, 0], () => f.caixa(0.03, 0.05, 0.12, 0.008));
      f.tinta({ cor: '#5b5f60', rug: 0.7 });
    });
  }

  // ------------------------------------------------------------ por dentro
  if (nivel < 3) {
    const antes = f.pontos;
    // forro: laterais, teto e o fundo
    f.tinta({ cor: '#9b9d99', rug: 0.85 });
    pedaco(FUNDO, zTras, 0.47, 0.8, s(6, 4, 2, 1), 2, { dentro: true });
    pedaco(FUNDO, -0.72, JANELA[0], 0.47, 2, 2, { dentro: true });
    pedaco(0.1, zTras, JANELA[0], 0.47, 1, 2, { dentro: true });
    pedaco(zFrente, (v) => lerp(2.2, 1.9, (v - 0.47) / 0.37), 0.47, PORTA[1], s(5, 3, 2, 1), 2, { dentro: true });
    f.tinta({ cor: '#c9cac4', rug: 0.9 });
    pedaco(FUNDO, 0.93, 0, JANELA[0], s(6, 4, 3, 1), s(4, 3, 2, 1), { dentro: true });
    const cais = (z: number, y: number): number => {
      // meia largura por dentro na altura y
      let [a, b] = [0.02, 0.98];
      for (let i = 0; i < 18; i++) {
        const m = (a + b) / 2;
        if (forro(z, m)[1] > y) a = m;
        else b = m;
      }
      return forro(z, a)[0];
    };
    f.tinta({ cor: '#6f7274', rug: 0.85 });
    f.superficie(passos(s(6, 4, 2, 1), FUNDO, 2.02), [-1, 1], (z, q) => [q * cais(z, PISO), PISO, z]);
    f.tinta({ cor: '#a7a8a2', rug: 0.9 });
    const alto = forro(FUNDO, 0)[1];
    f.superficie([-1, 0, 1], passos(s(6, 4, 3, 2)), (q, w) => {
      const y = lerp(alto - 0.01, PISO, w);
      return [q * cais(FUNDO, y), y, FUNDO];
    }, { vira: true });
    f.sombreia((p) => 0.55 + 0.45 * Math.min(1, Math.max(0, (p[1] - PISO) / 0.9)), antes);
    // bancos: dois na frente e o de trás, de três lugares
    const almofada = (c: V3, w: number, hh: number, d: number, tinta: Tinta, giro = 0) => {
      f.tinta(tinta);
      f.em(c, [giro, 0, 0], () => f.caixa(w, hh, d, nivel < 2 ? Math.min(hh, d) * 0.36 : 0.01, s(3, 1, 1, 1)));
    };
    const COURO: Tinta = { cor: '#2d3135', rug: 0.65 };
    for (const x of [PILOTO, -PILOTO]) {
      almofada([x, PISO + 0.12, 0.66], 0.4, 0.2, 0.36, { cor: '#777b7c', rug: 0.7 });
      almofada([x, PISO + 0.28, 0.68], 0.46, 0.12, 0.48, COURO);
      almofada([x, PISO + 0.66, 0.41], 0.45, 0.72, 0.1, COURO, -0.16);
      if (nivel < 2) {
        almofada([x, PISO + 0.62, 0.468], 0.3, 0.5, 0.03, { ...TINTA, rug: 0.7 }, -0.16);
        almofada([x, PISO + 1.09, 0.33], 0.27, 0.16, 0.08, COURO, -0.16);
        // cinto
        f.tinta({ cor: '#1b1d1f', rug: 0.9 });
        for (const q of [-0.1, 0.1]) f.em([x + q, PISO + 0.68, 0.468], [-0.16, 0, 0], () => f.caixa(0.045, 0.62, 0.045, 0.002));
      }
    }
    almofada([0, PISO + 0.26, -0.62], 1.5, 0.14, 0.5, COURO);
    almofada([0, PISO + 0.62, -0.84], 1.5, 0.66, 0.12, COURO, -0.08);
    // painel no pedestal do meio
    f.tinta({ cor: '#202326', rug: 0.7 });
    f.em([0, PISO + 0.2, 1.62], [0, 0, 0], () => f.caixa(0.3, 0.42, 0.34, 0.03));
    f.em([0, PISO + 0.52, 1.6], [0.42, 0, 0], () => f.caixa(0.76, 0.34, 0.16, 0.05, s(2, 1, 1, 1)));
    f.tinta({ cor: '#ffffff', rug: 0.35 });
    f.adesivo([0, PISO + 0.52 + 0.034, 1.6 - 0.0755], 0.66, 0.29, [0, 0.408, -0.913], [0, 0.913, 0.408], 'painelHeli');
    // pedais, manche entre as pernas e a alavanca do lado do banco
    f.tinta(INOX);
    for (const q of [-0.1, 0.1]) {
      f.tubo([[PILOTO + q, PISO + 0.02, 1.52], [PILOTO + q, PISO + 0.17, 1.5]], 0.01, 4);
      f.em([PILOTO + q, PISO + 0.15, 1.48], [-0.9, 0, 0], () => f.caixa(0.1, 0.014, 0.14, 0.004));
    }
    f.peca = P.ciclico;
    f.tinta(PRETO);
    cano(linha([[PILOTO, PISO + 0.02, 1.2], [PILOTO, PISO + 0.24, 1.19], [PILOTO, PISO + 0.46, 1.08]], s(8, 4, 2, 2)), 0.013);
    pino(f, [PILOTO, PISO + 0.45, 1.085], [PILOTO, PISO + 0.59, 1.055], [[0, 0.018], [0.15, 0.022], [0.85, 0.022], [1, 0.014]], s(10, 6, 5, 4));
    f.peca = P.coletivo;
    cano([[PILOTO + 0.29, PISO + 0.16, 0.54], [PILOTO + 0.29, PISO + 0.37, 0.9]], 0.013);
    pino(f, [PILOTO + 0.29, PISO + 0.355, 0.87], [PILOTO + 0.29, PISO + 0.435, 1.0], [[0, 0.018], [0.1, 0.022], [0.9, 0.022], [1, 0.012]], s(10, 6, 5, 4));
    f.peca = 0;
  }

  // ------------------------------------------------------------ capota do motor, escapamento e mastro
  f.tinta(TINTA);
  casco(f, [
    { a: [2.3, 0.72], b: [2.14, 0.68], m: 0.06 },
    { a: [2.52, 0.5], b: [2.1, 0.44], m: 0.32 },
    { a: [2.72, 0.02], b: [2.08, 0], m: 0.48 },
    { a: [2.74, -0.8], b: [2.05, -0.8], m: 0.5 },
    { a: [2.62, -1.5], b: [1.95, -1.5], m: 0.42 },
    { a: [2.42, -2.05], b: [1.84, -2.0], m: 0.28 },
    { a: [2.2, -2.5], b: [1.86, -2.45], m: 0.13 },
  ], { n: s(18, 11, 7, 5), m: s(20, 14, 8, 6), eL: 0.62, eA: 0.7 });
  f.tinta({ cor: '#4b4a48', rug: 0.4, metal: 0.8 });
  pino(f, [0, 2.6, -1.62], [0, 2.7, -2.12], [[0, 0.13], [0.5, 0.15], [1, 0.135]], s(16, 10, 7, 5));
  f.tinta({ cor: '#0c0c0c', rug: 0.95 });
  f.em([0, 2.702, -2.122], [0.2, Math.PI, 0], () => f.disco(0.118, s(16, 10, 7, 5)));
  if (nivel < 3) {
    // entrada de ar dos dois lados, com a tela
    f.dosDois(() => {
      f.tinta({ cor: '#14161a', rug: 0.9 });
      f.em([0.496, 2.42, -0.36], [0, Math.PI / 2, 0], () => f.caixa(0.6, 0.24, 0.05, 0.03, 1));
      if (nivel > 1) return;
      f.tinta(ACO);
      for (let i = 0; i < s(6, 4, 0, 0); i++) f.em([0.522, 2.33 + i * (nivel ? 0.06 : 0.036), -0.36], [0, 0, 0], () => f.caixa(0.006, 0.008, 0.56, 0.002));
    });
  }
  f.tinta({ cor: '#3a3e43', rug: 0.4, metal: 0.7 });
  pino(f, [0, 2.66, 0], [0, 2.86, 0], [[0, 0.17], [0.5, 0.12], [1, 0.1]], s(14, 9, 6, 4));
  pino(f, [0, 2.8, 0], [0, 3.02, 0], [[0, 0.055], [1, 0.055]], s(10, 7, 5, 4));

  // ------------------------------------------------------------ hélice grande
  f.peca = P.rotor;
  const alto = ROTOR.alto;
  f.tinta({ cor: '#3a3e43', rug: 0.4, metal: 0.7 });
  pino(f, [0, alto - 0.07, 0], [0, alto + 0.07, 0], [[0, 0.12], [0.6, 0.15], [1, 0.07]], s(14, 9, 6, 5));
  for (let k = 0; k < 3; k++) {
    f.em([0, alto, 0], [0, (k * Math.PI * 2) / 3, 0], () => {
      f.tinta({ cor: '#c7a24a', rug: 0.35, metal: 0.6 });
      if (nivel < 3) f.em([0, 0, 0.32], [0, 0, 0], () => f.caixa(0.15, 0.05, 0.5, 0.02));
      if (nivel < 2) {
        f.tinta(ACO);
        f.tubo([[0.13, -0.06, 0.3], [0.1, -0.26, 0.09]], 0.01, 5);
      }
      // pá: perfil de asa, com a ponta caída pelo peso
      const pa = (r0: number, r1: number, tinta: Tinta, n: number) => {
        f.tinta(tinta);
        const cai = (r: number) => -0.1 * (r / ROTOR.raio) ** 2;
        f.superficie(passos(n, r0, r1), nivel < 2 ? [0, 0.12, 0.32, 0.65, 1, 1.35, 1.68, 1.88, 2] : [0, 1, 2], (r, w) => {
          // por cima vai do bordo da frente ao de trás; por baixo volta
          const q = w <= 1 ? w : 2 - w;
          const grosso = 0.028 * Math.sqrt(Math.max(0, q * (1 - q))) * (w <= 1 ? 1.4 : -0.8);
          const corda = r < 0.75 ? lerp(0.13, 0.3, (r - 0.5) / 0.25) : 0.3;
          return [lerp(0.09, 0.09 - corda, q), cai(r) + grosso, r];
        });
      };
      pa(0.5, 0.75, { cor: '#2a2d31', rug: 0.5 }, 1);
      pa(0.75, ROTOR.raio - 0.42, { cor: '#2f3338', rug: 0.5 }, s(6, 4, 2, 1));
      pa(ROTOR.raio - 0.42, ROTOR.raio - 0.2, { cor: '#d9271c', rug: 0.4 }, 1);
      pa(ROTOR.raio - 0.2, ROTOR.raio, { cor: '#f1f0ea', rug: 0.4 }, 1);
      f.em([-0.06, -0.1, ROTOR.raio], [0, 0, 0], () => f.caixa(0.3, 0.012, 0.012, 0.002));
    });
  }
  f.peca = 0;

  // ------------------------------------------------------------ cauda
  const pontaZ = -6.35;
  const eixoCauda = passos(s(12, 7, 5, 3)).map((t): V3 => [0, lerp(1.78, 2.06, t), lerp(-1.95, pontaZ, t)]);
  const raioCauda = (t: number) => lerp(0.275, 0.115, pot(t, 0.85));
  f.tinta(FIBRA);
  f.tubo(eixoCauda, raioCauda, s(18, 12, 8, 6), { tampas: true });
  const naCauda = (t: number, a: number): V3 => {
    const r = raioCauda(t) + 0.003;
    return [Math.sin(a) * r, lerp(1.78, 2.06, t) + Math.cos(a) * r, lerp(-1.95, pontaZ, t)];
  };
  // faixa da cor do helicóptero e a listra amarela, ao longo da cauda
  if (nivel < 3) {
    const nt = s(12, 7, 4, 1);
    for (const [a0, a1, tinta] of [[-1.2, 1.2, TINTA], [1.2, 1.42, FAIXA], [-1.42, -1.2, FAIXA]] as [number, number, Tinta][]) {
      f.tinta(tinta);
      f.superficie(passos(nt, 0.06, 1), passos(a1 - a0 > 1 ? s(10, 6, 4, 2) : 1, a0, a1), naCauda);
    }
    // capa do eixo de trás, em cima da cauda
    f.tinta(TINTA);
    f.tubo(passos(s(6, 4, 2, 1), 0.04, 0.97).map((t): V3 => [0, naCauda(t, 0)[1] + 0.02, naCauda(t, 0)[2]]), 0.05, s(8, 5, 4, 3), { tampas: true });
  }
  // asinha de trás e as duas quilhas
  f.tinta(FIBRA);
  f.em([0, 1.98, -4.75], [0, 0, 0], () => f.caixa(2.3, 0.045, 0.46, 0.02));
  f.tinta(TINTA);
  const quilha = (pts: V2[], y: number, grosso: number) => f.em([0, y, -6.25], [0, Math.PI / 2, 0], () => f.chapa(pts, grosso, nivel < 2 ? 0.016 : 0));
  // (contorno em [para trás, altura])
  quilha([[-0.34, -0.02], [0.2, -0.02], [0.62, 0.98], [0.3, 1.0]], 2.08, 0.06);
  quilha([[-0.3, 0.02], [0.18, 0.02], [0.44, -0.82], [0.2, -0.84]], 2.02, 0.055);
  f.tinta(INOX);
  if (nivel < 3) f.tubo(linha([[0, 1.3, -6.3], [0, 1.12, -6.55], [0, 1.16, -6.85]], s(6, 4, 2, 1)), 0.016, nc);
  // hélice pequena
  f.tinta(ACO);
  f.tubo([[0, CAUDA.p[1], CAUDA.p[2]], [CAUDA.p[0] - 0.04, CAUDA.p[1], CAUDA.p[2]]], 0.045, s(9, 6, 5, 4), { tampas: true });
  f.peca = P.cauda;
  f.em(CAUDA.p, [0, 0, 0], () => {
    f.em([0, 0, 0], [0, 0, 0], () => f.caixa(0.1, 0.2, 0.12, 0.02));
    for (const q of [0, Math.PI]) f.em([0, 0, 0], [q, 0, 0], () => {
      f.tinta({ cor: '#2f3338', rug: 0.5 });
      f.em([0, 0.4, 0], [0, 0.16, 0], () => f.caixa(0.022, 0.62, 0.16, 0.008));
      f.tinta({ cor: '#d9271c', rug: 0.4 });
      f.em([0, CAUDA.raio - 0.08, 0], [0, 0.16, 0], () => f.caixa(0.022, 0.16, 0.16, 0.008));
    });
  });
  f.peca = 0;

  // ------------------------------------------------------------ esquis
  f.tinta({ cor: '#2b2f33', rug: 0.45, metal: 0.3 });
  const perna = (z: number) => f.tubo(linha([[1.06, 0.07, z], [0.98, 0.3, z], [0.7, 0.54, z], [0.3, 0.6, z], [-0.3, 0.6, z], [-0.7, 0.54, z], [-0.98, 0.3, z], [-1.06, 0.07, z]], s(20, 12, 7, 5)), 0.034, s(8, 6, 4, 3));
  perna(1.05);
  perna(-0.85);
  f.dosDois(() => {
    f.tubo(linha([[1.06, 0.045, -1.75], [1.06, 0.045, 0.2], [1.06, 0.045, 1.5], [1.06, 0.12, 1.85], [1.06, 0.32, 2.1]], s(16, 9, 6, 4)), 0.045, s(10, 7, 5, 4), { tampas: true });
    if (nivel > 2) return;
    // estribo para subir
    f.tinta({ cor: '#1d2023', rug: 0.9 });
    f.em([1.07, 0.33, 0.62], [0, 0, 0], () => f.caixa(0.2, 0.03, 0.62, 0.008));
    f.tinta({ cor: '#2b2f33', rug: 0.45, metal: 0.3 });
    for (const z of [0.36, 0.88]) f.tubo([[1.06, 0.06, z], [1.07, 0.32, z]], 0.016, nc);
  });

  // ------------------------------------------------------------ luzes, antena e letreiros
  if (nivel < 3) {
    const redonda = (p: V3, r: number, cor: string, luz: number) => {
      f.tinta({ cor, rug: 0.15 });
      f.luz = luz;
      f.bola(p, r, s(10, 7, 5, 4), s(6, 4, 3, 3));
      f.luz = 0;
    };
    redonda([1.16, 1.98, -4.72], 0.045, '#d3281c', 1);
    redonda([-1.16, 1.98, -4.72], 0.045, '#1f9a45', 1);
    redonda([0, 2.2, -2.62], 0.04, '#fff6df', 1);
    redonda([0, 3.12, -6.72], 0.05, '#e0281c', 2);
    f.tinta({ cor: '#dfe6ea', rug: 0.08, metal: 0.6 });
    f.em([0, 0.565, 1.35], [Math.PI / 2, 0, 0], () => f.disco(0.09, s(14, 9, 6, 5), undefined, 0.03));
    f.tinta(PRETO);
    f.tubo([[0, 2.3, 0.9], [0, 2.66, 0.72]], 0.006, 4);
    f.tubo([[0.12, 0.98, 2.42], [0.12, 1.02, 3.0]], 0.009, 5, { tampas: true });
    // nome na porta de trás e o prefixo na cauda
    g.tinta({ cor: '#ffffff', rug: 0.96 });
    const nome = (z0: number, z1: number, v0: number, v1: number, figura: NomeFigura) => {
      g.superficie(passos(s(7, 5, 3, 2), z0, z1), passos(2, v1, v0), pele, { figura, afasta: 0.004 });
      g.superficie(passos(s(7, 5, 3, 2), z1, z0), passos(2, v1, v0), (z, v) => {
        const p = pele(z, v);
        return [-p[0], p[1], p[2]];
      }, { figura, afasta: 0.004 });
    };
    nome(0.12, -1.0, 0.49, 0.575, 'nomeHeli');
    g.tinta({ cor: '#23272b', rug: 0.96 });
    const nt = s(6, 4, 3, 1);
    g.superficie(passos(nt, 0.2, 0.5), passos(s(4, 3, 2, 1), 2.2, 1.5), naCauda, { figura: 'prefixoHeli', afasta: 0.003 });
    g.superficie(passos(nt, 0.5, 0.2), passos(s(4, 3, 2, 1), -2.2, -1.5), naCauda, { figura: 'prefixoHeli', afasta: 0.003 });
  }
  return { chapa: f, vidro: nivel < 3 ? g : null };
}

const mac = pele(0.36, 0.54);
const canto = pele(0.27, 0.4);
const puxa = forro(0.72, 0.53);
export const HELICOPTERO: Ficha & { assento: V3 } = {
  faz,
  raio: 0.3,
  farois: [{ p: [0, 0.6, 1.5], r: [0.08, 0.08] }],
  lanternas: [],
  letreiro: true,
  assento: [PILOTO, PISO + 0.33, 0.64],
  portas: {
    porta: [P.portaE, P.portaD],
    macaneta: [mac[0] + 0.03, mac[1], mac[2]],
    quina: [canto[0], canto[1], canto[2]],
    alca: [puxa[0] - 0.05, puxa[1], puxa[2]],
    tras: 0.22,
    soleira: 0.66,
    piso: PISO,
    meia: 0.82,
    painel: [PISO + 0.7, 1.5],
    degraus: [[1.07, 0.345, 0.7], [0.72, 0.66, 0.74]],
  },
  mexe(m, e) {
    giraEm(m[P.rotor], [0, ROTOR.alto, 0], [0, 1, 0], -e.helice);
    giraEm(m[P.cauda], CAUDA.p, [1, 0, 0], e.helice * 2.7);
    giraEm(m[P.portaE], DOBRADICA, [0, 1, 0], -ABRE * e.portaE);
    giraEm(m[P.portaD], [-DOBRADICA[0], DOBRADICA[1], DOBRADICA[2]], [0, 1, 0], ABRE * e.portaD);
    // manche: para os lados na curva e para a frente (empina guarda a inclinação dele)
    giraEm(m[P.ciclico], [PILOTO, PISO, 1.2], [0, 0, 1], e.vira * 0.16);
    giraEm(m[P.coletivo], [PILOTO + 0.29, PISO + 0.16, 0.54], [1, 0, 0], -e.empina * 0.25);
  },
  apoio(m, a) {
    return {
      pes: [[0.1, PISO + 0.1 - a.y, 1.44 - a.z], [-0.1, PISO + 0.1 - a.y, 1.44 - a.z]],
      maos: [doAssento(m[P.coletivo], [PILOTO + 0.29, PISO + 0.41, 0.93], a), doAssento(m[P.ciclico], [PILOTO, PISO + 0.52, 1.06], a)],
      tronco: 0.02,
    };
  },
};
