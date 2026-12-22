import { type V3, curva1, lerp, linha, passos, soma } from './conta';
import { CAPRICHO, Forja, type Nivel, type Tinta } from './forja';
import { type Ficha, doAssento, giraEm } from './ficha';
import { FIBRA, INOX, TINTA, bocaDe, casca, conves, costado, curvaDe, naAltura, nomeNoCasco, porDentro, pot } from './barco';
import { pino } from './pecas';
import { ESCURO, PRETO } from './roda';

/**
 * Pedalinho Cisne: barquinho de fibra em forma de cisne, para dois, com um par de pedais para cada
 * um e a alavanca do leme no meio. 2,9 m de comprimento; quem dirige senta na esquerda.
 */
const P = { eixo: 1, pedalE: 2, pedalD: 3, alavanca: 4, leme: 5 };
const BRACO = 0.11;
const EIXO: V3 = [0, 0.33, 0.5];
const PIVO: V3 = [0, 0.2, 0.12];
const PASSA = 0.095;
const PILOTO = 0.31;
const PISO = 0.06;
const LARANJA: Tinta = { cor: '#e87316', rug: 0.3 };

const corpo = casca({
  z: (t) => lerp(-1.42, 1.3, t),
  meia: curvaDe([[0, 0.36], [0.07, 0.6], [0.2, 0.79], [0.42, 0.88], [0.62, 0.85], [0.8, 0.67], [0.92, 0.44], [0.975, 0.25], [1, 0.005]]),
  borda: curvaDe([[0, 0.74], [0.12, 0.66], [0.3, 0.57], [0.6, 0.55], [0.82, 0.6], [1, 0.62]]),
  quilha: curvaDe([[0, 0.05], [0.12, -0.14], [0.35, -0.22], [0.7, -0.2], [0.9, -0.08], [1, 0.2]]),
  recuo: () => 0,
  corte: (v) => {
    const a = lerp(0.78, -Math.PI / 2, v);
    return [pot(Math.cos(a), 0.8), (Math.sin(a) + 1) / (Math.sin(0.78) + 1)];
  },
});
const BOCA = [0.2, 0.8] as const;

function faz(nivel: Nivel): { chapa: Forja; vidro: Forja | null } {
  const f = new Forja();
  const g = new Forja();
  f.capricho = g.capricho = CAPRICHO[nivel];
  const s = (a: number, b: number, c: number, d: number) => [a, b, c, d][nivel];
  const dentro = porDentro(corpo, 0.035);

  // ------------------------------------------------------------ corpo do cisne
  f.tinta(FIBRA);
  // (mais fileiras no peito, que é redondo)
  costado(f, corpo, passos(s(34, 20, 12, 8)).map((t) => 1 - (1 - t) ** 1.5), passos(s(16, 9, 6, 4)));
  // costas e peito fechados, com a boca no meio
  const cobre = (a: number, b: number, n: number) => conves(f, corpo, passos(n, a, b), (t) => corpo(t, 0)[1], 0.07, s(6, 4, 2, 1));
  cobre(0, BOCA[0], s(8, 5, 3, 2));
  cobre(BOCA[1], 1, s(10, 6, 4, 3));
  f.superficie([-1, 0, 1], passos(s(10, 6, 4, 3)), (q, v) => {
    const p = corpo(0, v);
    return [p[0] * q, p[1] + (v === 0 ? 0.07 * (1 - q * q) : 0), p[2]];
  });

  // ------------------------------------------------------------ por dentro
  const ts = passos(s(16, 10, 6, 3), ...BOCA);
  f.tinta({ cor: '#dfe6e8', rug: 0.35 });
  const antes = f.pontos;
  f.dosDois(() => f.superficie(ts, passos(s(6, 4, 2, 1)), (t, w) => dentro(t, lerp(0, naAltura(dentro, t, PISO), w)), { vira: true }));
  conves(f, dentro, ts, PISO);
  // paredes da frente e de trás da boca
  for (const [t, frente] of [[BOCA[0], true], [BOCA[1], false]] as const) {
    f.superficie([-1, 0, 1], passos(s(5, 3, 2, 1)), (q, w) => {
      const p = dentro(t, lerp(0, naAltura(dentro, t, PISO), w));
      return [p[0] * q, p[1] + (w === 0 ? 0.07 * (1 - q * q) : 0), p[2]];
    }, { vira: frente });
  }
  f.sombreia((p) => 0.45 + 0.55 * Math.min(1, Math.max(0, (p[1] - PISO) / 0.42)), antes);
  // borracha em volta da boca
  if (nivel < 3) {
    f.tinta(TINTA);
    const beira = (t: number): V3 => soma(corpo(t, 0), [-0.012, 0.008, 0]);
    f.dosDois(() => f.tubo(passos(s(16, 10, 5, 3), ...BOCA).map(beira), 0.018, s(7, 5, 4, 3)));
    for (const t of BOCA) {
      const p = beira(t);
      f.tubo(passos(s(10, 6, 3, 1), -1, 1).map((q): V3 => [p[0] * q, p[1] + 0.07 * (1 - q * q), p[2]]), 0.018, s(7, 5, 4, 3));
    }
  }

  // ------------------------------------------------------------ asas, rabo, pescoço e cabeça
  const asa = (u: number, w: number, sai: number): V3 => {
    const t = lerp(0.74, 0.02, u);
    const cima = curva1([0, 0.2, 0.6, 1], [0.26, 0.17, 0.13, 0.04], u);
    const baixo = curva1([0, 0.12, 0.45, 0.8, 1], [0.26, 0.5, 0.6, 0.4, 0.08], u);
    const p = corpo(t, lerp(cima, baixo, w));
    const alto = sai * pot(Math.sin(Math.PI * Math.min(1, w * 0.92 + 0.08)), 0.5) * curva1([0, 0.1, 0.8, 1], [0.1, 0.8, 1, 0.5], u);
    return [p[0] + alto, p[1] + 0.1 * u * u * u + alto * 0.4, p[2] - 0.12 * u * u];
  };
  // três camadas de penas, cada uma com a beirada recortada, a de cima por fora
  const camadas = nivel < 2 ? [[1, 0.04], [0.7, 0.062], [0.4, 0.084]] : [[1, 0.055]];
  f.dosDois(() => {
    for (const [i, [ate, sai]] of camadas.entries()) {
      f.tinta({ cor: ['#b9c6cf', '#d8e0e5', '#f6f6f2'][i + 3 - camadas.length], rug: 0.24 });
      const n = s(42, 24, 7, 4);
      const renda = (u: number) => ate * (1 - (nivel < 2 ? 0.13 * (1 - Math.abs(Math.sin(u * Math.PI * (8 - i)))) : 0));
      f.superficie(passos(n, 0.04 * i, 1), passos(s(6, 3, 3, 2)), (u, w) => {
        const p = asa(u, w * renda(u), sai);
        // a beirada volta para o corpo, para a camada ter grossura
        return w > 0.98 ? soma(p, [-0.016, -0.004, 0]) : p;
      }, { vira: true });
    }
  });
  // rabo: penas viradas para cima
  for (const [x, giro, k] of nivel > 2 ? [[0, 0, 1.2]] : [[0, 0, 1], [0.13, 0.35, 0.86], [-0.13, -0.35, 0.86]]) {
    f.em([x, 0.74, -1.36], [0.75, giro, 0], () => f.bola([0, 0, -0.16 * k], [0.12, 0.045, 0.3 * k], s(12, 8, 6, 5), s(8, 5, 4, 3)));
  }
  const pescoco = linha([[0, 0.34, 0.86], [0, 0.66, 1.09], [0, 0.95, 1.25], [0, 1.22, 1.16], [0, 1.48, 1.02], [0, 1.72, 1.02], [0, 1.86, 1.16]], s(22, 14, 8, 5));
  f.tubo(pescoco, (q) => curva1([0, 0.2, 0.45, 0.75, 1], [0.25, 0.2, 0.128, 0.095, 0.1], q), s(16, 12, 8, 6));
  f.bola([0, 1.87, 1.2], [0.098, 0.105, 0.155], s(18, 12, 8, 6), s(12, 8, 5, 4));
  f.tinta(LARANJA);
  pino(f, [0, 1.865, 1.3], [0, 1.76, 1.6], [[0, 0.066], [0.3, 0.052], [0.8, 0.036], [1, 0.006]], s(12, 8, 6, 5));
  if (nivel < 3) {
    f.tinta(PRETO);
    f.bola([0, 1.915, 1.335], [0.044, 0.036, 0.05], s(10, 8, 6, 5), s(6, 4, 3, 3));
    f.dosDois(() => {
      f.tinta(PRETO);
      f.bola([0.07, 1.89, 1.27], [0.036, 0.026, 0.062], s(10, 6, 5, 4), s(6, 4, 3, 3));
      if (nivel > 1) return;
      f.tinta({ cor: '#ffffff', rug: 0.1 });
      f.bola([0.1, 1.9, 1.262], 0.007, 6, 4);
    });
  }

  // ------------------------------------------------------------ bancos de fibra
  const banco = (x: number) => {
    f.tinta(TINTA);
    const n = s(8, 5, 3, 2);
    const m = s(8, 6, 4, 2);
    // concha: assento e encosto numa curva só
    const lin: [number, number][] = [[0.13, 0.36], [0.05, 0.375], [-0.12, 0.34], [-0.26, 0.345], [-0.345, 0.42], [-0.4, 0.6], [-0.45, 0.82]];
    const at = (u: number): [number, number] => {
      const k = lin.map((_, i) => i / (lin.length - 1));
      return [curva1(k, lin.map((q) => q[0]), u), curva1(k, lin.map((q) => q[1]), u)];
    };
    const concha = (u: number, v: number): V3 => {
      const [z, y] = at(u);
      const c = v * v * (u < 0.55 ? 0.05 : 0.035);
      return [x + v * curva1([0, 0.5, 1], [0.2, 0.22, 0.17], u), y + c, z - 0.12 + (u > 0.55 ? v * v * 0.06 : 0)];
    };
    f.superficie(passos(n * 2), passos(m, -1, 1), concha, { vira: true });
    f.superficie(passos(n * 2), passos(m, -1, 1), (u, v) => soma(concha(u, v), [0, u < 0.5 ? -0.025 : 0, u < 0.5 ? 0 : -0.025]));
    if (nivel < 2) f.tubo([...passos(m, -1, 1).map((v) => concha(1, v)), ...passos(n, 1, 0).map((u) => concha(u, 1)), ...passos(m, 1, -1).map((v) => concha(0, v)), ...passos(n, 0, 1).map((u) => concha(u, -1))], 0.013, s(6, 4, 3, 3), { fecha: true });
    if (nivel < 3) {
      f.tinta({ cor: '#cdd5d8', rug: 0.4 });
      f.em([x, 0.19, -0.2], [0, 0, 0], () => f.caixa(0.34, 0.26, 0.36, 0.03, 1));
    }
  };
  banco(PILOTO);
  banco(-PILOTO);

  // ------------------------------------------------------------ pedais, eixo e alavanca
  if (nivel < 3) {
    f.tinta(INOX);
    f.peca = P.eixo;
    const lado = s(8, 6, 4, 3);
    f.tubo([[-0.56, EIXO[1], EIXO[2]], [0.56, EIXO[1], EIXO[2]]], 0.014, lado);
    for (const c of [PILOTO, -PILOTO]) {
      for (const [d, q] of [[1, 1], [-1, -1]] as const) f.tubo([[c + d * 0.045, EIXO[1], EIXO[2]], [c + d * 0.045, EIXO[1] - BRACO * q, EIXO[2]], [c + d * 0.13, EIXO[1] - BRACO * q, EIXO[2]]], 0.011, lado, { tampas: true });
    }
    for (const [d, peca] of [[1, P.pedalE], [-1, P.pedalD]] as const) {
      f.peca = peca;
      f.tinta(PRETO);
      for (const c of [PILOTO, -PILOTO]) f.em([c + d * PASSA, 0, 0], [-0.5, 0, 0], () => f.caixa(0.1, 0.026, 0.13, 0.008));
    }
    f.peca = 0;
    f.tinta({ cor: '#cdd5d8', rug: 0.4 });
    for (const x of [0, 0.62, -0.62]) f.em([x, 0.19, EIXO[2]], [0, 0, 0], () => f.caixa(0.05, 0.28, 0.12, 0.012));
    f.peca = P.alavanca;
    f.tinta(INOX);
    f.tubo(linha([[0, PIVO[1], PIVO[2]], [0, 0.42, 0.1], [0, 0.56, 0.05]], s(6, 4, 2, 1)), 0.012, lado);
    f.tinta(PRETO);
    pino(f, [0, 0.52, 0.065], [0, 0.63, 0.025], [[0, 0.018], [0.1, 0.021], [0.9, 0.021], [1, 0.008]], s(10, 8, 5, 4));
    f.peca = 0;
    f.tinta(ESCURO);
    f.em([0, PISO + 0.07, PIVO[2]], [0, 0, 0], () => f.caixa(0.1, 0.16, 0.22, 0.02));
    // tapetinho de borracha
    f.tinta({ cor: '#3b4146', rug: 0.95 });
    f.dosDois(() => f.em([PILOTO, PISO + 0.006, 0.36], [0, 0, 0], () => f.caixa(0.3, 0.01, 0.44, 0.004)));
  }
  // leme e as pás da roda, embaixo do rabo
  f.peca = P.leme;
  f.tinta(PRETO);
  f.em([0, -0.1, -1.4], [0, Math.PI / 2, 0], () => f.chapa([[-0.02, 0.16], [0.2, 0.12], [0.22, -0.16], [0, -0.18]], 0.02));
  f.peca = 0;
  if (nivel < 3) g.tinta({ cor: '#1f4f9a', rug: 0.96 });
  if (nivel < 3) nomeNoCasco(g, corpo, 0.26, 0.66, 0.025, 0.105, 'cisne', s(8, 5, 3, 2));
  return { chapa: f, vidro: nivel < 3 ? g : null };
}

export const PEDALINHO: Ficha & { assento: V3 } = {
  faz,
  raio: 0.3,
  farois: [],
  lanternas: [],
  assento: [PILOTO, 0.385, -0.25],
  boca: bocaDe(corpo, ...BOCA),
  mexe(m, e) {
    giraEm(m[P.eixo], EIXO, [1, 0, 0], e.pedal);
    for (const [k, q] of [[P.pedalE, 1], [P.pedalD, -1]] as const) m[k].makeTranslation(0, EIXO[1] - q * BRACO * Math.cos(e.pedal), EIXO[2] - q * BRACO * Math.sin(e.pedal));
    giraEm(m[P.alavanca], PIVO, [0, 0, 1], -e.vira * 0.8);
    giraEm(m[P.leme], [0, 0, -1.4], [0, 1, 0], e.vira);
  },
  apoio(m, a) {
    const pe = (k: number, d: number): V3 => doAssento(m[k], [PILOTO + d * PASSA, 0.03, -0.01], a);
    return {
      pes: [pe(P.pedalE, 1), pe(P.pedalD, -1)],
      maos: [[0.33, 0.21, 0.27], doAssento(m[P.alavanca], [-0.01, 0.6, 0.035], a)],
      tronco: -0.12,
    };
  },
};
