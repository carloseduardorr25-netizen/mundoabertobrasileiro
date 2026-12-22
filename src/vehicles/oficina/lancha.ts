import { type V2, type V3, curva1, lerp, linha, passos, soma } from './conta';
import { CAPRICHO, Forja, type Nivel, type Tinta } from './forja';
import { type Ficha, giraEm } from './ficha';
import { type Casca, FIBRA, INOX, NAPA, TINTA, bocaDe, casca, conves, cunho, curvaDe, eixoDaHelice, espelhoDePopa, motorDePopa, nomeNoCasco, pot, rolo, verdugo } from './barco';
import { pino } from './pecas';
import { ESCURO, PRETO } from './roda';

/**
 * Lancha Foquinha 19: casco em V de fibra, 5,6 m, para-brisa em volta, dois bancos na frente, sofá
 * atrás e motor de popa de 90 cavalos. Quem pilota senta na esquerda.
 */
const P = { motor: 1, helice: 2, volante: 3 };
const PINO: V3 = [0, 0.66, -2.62];
const PERNA = 0.98;
const PISO = 0.1;
const PILOTO = 0.42;
/** De onde até onde vai o vão das pessoas (t). */
const BOCA = [0.075, 0.6] as const;
const VOLANTE: V3 = [PILOTO, 0.93, 0.2];
const INCLINA = 0.62;
const VIDRO_FUME: Tinta = { cor: '#16242b', rug: 0.04 };

const corpo = casca({
  z: (t) => lerp(-2.55, 2.85, t),
  meia: curvaDe([[0, 0.97], [0.3, 1.04], [0.55, 1.02], [0.74, 0.85], [0.88, 0.53], [0.96, 0.24], [1, 0.02]]),
  borda: curvaDe([[0, 0.6], [0.35, 0.66], [0.7, 0.78], [1, 0.9]]),
  quilha: curvaDe([[0, -0.3], [0.55, -0.29], [0.8, -0.14], [0.93, 0.14], [1, 0.5]]),
  recuo: curvaDe([[0, 0], [0.5, 0.02], [0.8, 0.22], [1, 0.62]]),
  // lado reto, a quina, e o fundo em V
  corte: (v, t) => {
    const qx = lerp(0.9, 0.52, Math.max(0, t - 0.5) * 2);
    const qy = lerp(0.27, 0.34, t);
    if (v < 0.5) return [lerp(1, qx, pot(v * 2, 1.6)), lerp(1, qy, v * 2)];
    return [qx * (1 - (v - 0.5) * 2), qy * (1 - pot((v - 0.5) * 2, 0.92))];
  },
});
/** O vão: paredes em pé, um palmo para dentro da beirada. */
const vao: Casca = (t, w) => {
  const p = corpo(t, 0);
  return [Math.max(0.05, p[0] - 0.17), lerp(p[1] + 0.012, PISO, w), p[2]];
};

/** Para-brisa: de um lado ao outro (q de −1 a 1), da base (h = 0) à ponta. */
const brisa = (q: number, h: number): V3 => {
  const a = Math.abs(q);
  const x = pot(Math.sin((a * Math.PI) / 2), 0.86) * lerp(0.93, 0.8, h);
  const z = 0.98 - 0.72 * pot(a, 2.6) - lerp(0, 0.34, h) * (1 - 0.35 * a);
  return [Math.sign(q) * x, lerp(0.79 - 0.03 * a, 1.2 - 0.05 * a, h), z];
};

function faz(nivel: Nivel): { chapa: Forja; vidro: Forja | null } {
  const f = new Forja();
  const g = new Forja();
  f.capricho = g.capricho = CAPRICHO[nivel];
  const s = (a: number, b: number, c: number, d: number) => [a, b, c, d][nivel];
  const ts = passos(s(30, 18, 11, 7)).map((t) => 1 - pot(1 - t, 1.25));

  // ------------------------------------------------------------ casco
  for (const [v0, v1, tinta] of [[0, 0.13, FIBRA], [0.13, 0.3, TINTA], [0.3, 0.5, FIBRA], [0.5, 1, { ...FIBRA, cor: '#e4e6e4' }]] as [number, number, Tinta][]) {
    f.tinta(tinta);
    f.dosDois(() => f.superficie(ts, passos(s(v1 > 0.5 ? 5 : 3, 2, 1, 1), v0, v1), corpo));
  }
  f.tinta(FIBRA);
  espelhoDePopa(f, corpo, 0, [0, 0.5, 1]);
  if (nivel < 3) {
    // friso embaixo da faixa e o ressalto da quina
    f.tinta({ cor: '#1c2430', rug: 0.4 });
    f.dosDois(() => f.superficie(ts, [0.3, 0.325], corpo, { afasta: 0.003 }));
    f.tinta(FIBRA);
    f.dosDois(() => {
      f.tubo(ts.slice(0, -1).map((t) => soma(corpo(t, 0.5), [0.004, 0, 0])), 0.014, s(6, 4, 3, 3));
      if (nivel < 2) for (const v of [0.68, 0.84]) f.tubo(passos(s(14, 8, 4, 3), 0, 0.72).map((t) => soma(corpo(t, v), [0, -0.006, 0])), 0.014, 4);
    });
  }
  // borracha da beirada com o friso cromado
  f.tinta({ cor: '#23272c', rug: 0.6 });
  verdugo(f, corpo, s(26, 16, 9, 6), 0.015, 0.03, s(8, 5, 4, 3));
  if (nivel < 2) {
    f.tinta(INOX);
    f.dosDois(() => f.tubo(ts.map((t) => soma(corpo(t, 0.015), [0.026, 0, 0])), 0.009, 4));
  }

  // ------------------------------------------------------------ convés: proa, bordas e popa
  f.tinta(FIBRA);
  const altura = (t: number) => corpo(t, 0)[1] + 0.012;
  const barriga = (t: number) => 0.09 * Math.min(1, (t - BOCA[1]) / 0.14) * Math.min(1, (1 - t) / 0.12);
  f.superficie(passos(s(14, 9, 5, 3), BOCA[1], 1), passos(s(12, 8, 4, 2), -1, 1), (t, q) => [corpo(t, 0)[0] * q, altura(t) + barriga(t) * (1 - q * q), corpo(t, 0)[2]]);
  const tb = passos(s(14, 9, 5, 3), ...BOCA);
  f.dosDois(() => f.superficie(tb, [0, 1], (t, q) => [lerp(vao(t, 0)[0], corpo(t, 0)[0], q), altura(t), corpo(t, 0)[2]]));
  conves(f, corpo, [0, BOCA[0]], (t) => corpo(t, 0)[1] - 0.004);
  // paredes do vão, forradas
  const antes = f.pontos;
  f.tinta(NAPA);
  f.dosDois(() => f.superficie(tb, [0, 0.45], vao, { vira: true }));
  f.tinta({ ...FIBRA, cor: '#dfe1de' });
  f.dosDois(() => f.superficie(tb, [0.45, 1], vao, { vira: true }));
  for (const [t, frente] of [[BOCA[0], true], [BOCA[1], false]] as const) f.superficie([-1, 1], [0, 1], (q, w) => [vao(t, w)[0] * q, vao(t, w)[1], vao(t, w)[2]], { vira: frente });
  f.tinta({ cor: '#9b8a72', rug: 0.9 });
  f.superficie(tb, [-1, 1], (t, q) => [vao(t, 1)[0] * q, PISO, vao(t, 1)[2]]);
  f.sombreia((p) => 0.5 + 0.5 * Math.min(1, Math.max(0, (p[1] - PISO) / 0.4)), antes);
  if (nivel < 2) {
    // antiderrapante da proa e uma tira da cor da lancha na forração
    f.tinta({ cor: '#c9d2d6', rug: 0.95 });
    f.dosDois(() => f.superficie(passos(5, 0.7, 0.9), [0.12, 0.7], (t, q) => [corpo(t, 0)[0] * q, altura(t) + barriga(t) * (1 - q * q) + 0.004, corpo(t, 0)[2]]));
    f.tinta({ ...TINTA, rug: 0.5 });
    f.dosDois(() => f.superficie(tb, [0.2, 0.32], vao, { vira: true, afasta: 0.004 }));
  }

  // ------------------------------------------------------------ para-brisa
  const qs = passos(s(24, 16, 8, 6), -1, 1);
  const lados = s(8, 5, 4, 3);
  g.tinta(VIDRO_FUME, 0.42);
  if (nivel < 3) {
    g.superficie(qs, [0, 1], brisa, { vira: true });
    g.superficie(qs, [0, 1], brisa, { afasta: 0.004 });
  } else {
    f.tinta(VIDRO_FUME);
    f.superficie(qs, [0, 1], brisa, { vira: true });
    f.superficie(qs, [0, 1], brisa);
  }
  if (nivel < 3) {
    f.tinta(INOX);
    f.tubo(qs.map((q) => brisa(q, 1)), 0.014, lados, { tampas: true });
    f.tubo(qs.map((q) => brisa(q, 0)), 0.013, lados, { tampas: true });
    for (const q of [-1, -0.42, 0, 0.42, 1]) f.tubo(passos(3).map((h) => brisa(q, h)), 0.011, lados, { tampas: true });
  }

  // ------------------------------------------------------------ painéis, volante e manete
  const console = (x: number, larg: number) => {
    f.tinta(FIBRA);
    // caixa com o tampo inclinado
    const perfil: V2[] = [[0.62, PISO], [0.62, 0.78], [0.5, 0.86], [0.36, 0.84], [0.27, 0.66], [0.3, PISO]];
    f.em([x, 0, 0], [0, -Math.PI / 2, 0], () => f.chapa(perfil, larg, nivel < 2 ? 0.018 : 0));
  };
  console(PILOTO + 0.06, 0.72);
  console(-PILOTO - 0.06, 0.72);
  if (nivel < 3) {
    f.tinta(PRETO);
    const NP: V3 = [0, 0.447, -0.894];
    f.em([PILOTO, 0.762, 0.3], [Math.PI, 0, 0], () => f.em([0, 0, 0], [0.46, 0, Math.PI], () => f.caixa(0.5, 0.2, 0.02, 0.008)));
    f.tinta({ cor: '#ffffff', rug: 0.35 });
    f.adesivo([PILOTO, 0.768, 0.287], 0.44, 0.155, NP, [0, 0.894, 0.447], 'painelCarro');
    // coluna e volante de três raios
    f.tinta(PRETO);
    const e: V3 = [0, Math.sin(INCLINA), -Math.cos(INCLINA)];
    pino(f, soma(VOLANTE, e, -0.16), VOLANTE, [[0, 0.035], [1, 0.028]], s(10, 7, 5, 4));
    f.peca = P.volante;
    f.em(VOLANTE, [INCLINA, Math.PI, 0], () => {
      const r = 0.17;
      f.tubo(passos(s(28, 16, 9, 6)).slice(0, -1).map((q): V3 => [Math.cos(q * Math.PI * 2) * r, Math.sin(q * Math.PI * 2) * r, 0.03]), 0.0145, s(8, 5, 4, 3), { fecha: true });
      f.tinta(INOX);
      for (const a of [Math.PI / 2, Math.PI * 1.17, Math.PI * 1.83]) f.tubo([[0, 0, 0], [Math.cos(a) * r, Math.sin(a) * r, 0.03]], 0.011, 5);
      f.tinta(PRETO);
      f.em([0, 0, -0.005], [0, 0, 0], () => f.disco(0.04, s(12, 8, 6, 5), undefined, 0.02));
    });
    f.peca = 0;
    // manete do acelerador, na lateral
    f.tinta({ cor: '#2b2f34', rug: 0.5 });
    f.em([0.8, 0.56, -0.06], [0, 0, 0], () => f.caixa(0.06, 0.16, 0.2, 0.02));
    f.tinta(INOX);
    f.tubo([[0.76, 0.58, -0.06], [0.75, 0.76, 0.0]], 0.012, 6);
    f.tinta(PRETO);
    f.bola([0.75, 0.78, 0.005], 0.028, s(10, 7, 5, 4), s(6, 4, 3, 3));
  }

  // ------------------------------------------------------------ bancos e o sofá de trás
  const almofada = (c: V3, w: number, h: number, d: number, tinta: Tinta, giro = 0) => {
    f.tinta(tinta);
    f.em(c, [giro, 0, 0], () => f.caixa(w, h, d, nivel < 2 ? Math.min(h, d) * 0.42 : 0.012, s(3, 2, 1, 1)));
  };
  const AZUL: Tinta = { ...TINTA, rug: 0.55 };
  for (const x of [PILOTO, -PILOTO]) {
    f.tinta(INOX);
    pino(f, [x, PISO, -0.4], [x, 0.44, -0.4], [[0, 0.12], [0.06, 0.05], [1, 0.045]], s(12, 8, 6, 4));
    almofada([x, 0.485, -0.37], 0.46, 0.11, 0.46, NAPA);
    almofada([x, 0.74, -0.63], 0.46, 0.5, 0.11, NAPA, -0.16);
    if (nivel < 2) {
      almofada([x, 0.79, -0.585], 0.3, 0.26, 0.05, AZUL, -0.16);
      almofada([x, 0.515, -0.35], 0.3, 0.07, 0.34, AZUL);
    }
  }
  const zs = -1.82;
  const largo = vao(0.13, 0)[0] * 2 - 0.02;
  f.tinta(FIBRA);
  f.em([0, 0.22, zs], [0, 0, 0], () => f.caixa(largo, 0.26, 0.5, 0.02));
  almofada([0, 0.4, zs + 0.02], largo, 0.12, 0.5, NAPA);
  almofada([0, 0.6, zs - 0.27], largo, 0.34, 0.11, NAPA, -0.14);
  if (nivel < 2) for (const x of [-0.42, 0.42]) almofada([x, 0.615, zs - 0.225], largo * 0.34, 0.2, 0.05, AZUL, -0.14);

  // ------------------------------------------------------------ ferragens
  if (nivel < 3) {
    f.tinta(INOX);
    // guarda-mão da proa
    const guarda = passos(s(12, 8, 5, 2), 0.72, 0.97).map((t): V3 => [corpo(t, 0)[0] * 0.86, altura(t) + 0.22 * Math.min(1, (t - 0.72) / 0.05 + 0.05), corpo(t, 0)[2] - 0.03]);
    f.dosDois(() => {
      f.tubo(guarda, 0.0125, lados);
      for (const t of [0.8, 0.9]) f.tubo([[corpo(t, 0)[0] * 0.88, altura(t), corpo(t, 0)[2] - 0.03], [corpo(t, 0)[0] * 0.86, altura(t) + 0.22, corpo(t, 0)[2] - 0.03]], 0.01, lados);
      // alça de embarque na popa
      f.tubo(linha([[0.72, 0.62, -2.5], [0.72, 0.8, -2.47], [0.9, 0.8, -2.3], [0.9, 0.63, -2.27]], s(8, 5, 3, 1)), 0.0125, lados);
    });
    const ponta = guarda[guarda.length - 1];
    f.tubo([ponta, [-ponta[0], ponta[1], ponta[2]]], 0.0125, lados);
    for (const x of [0.86, -0.86]) for (const z of [-1.4, 1.2]) cunho(f, nivel, [x * (z > 0 ? 0.95 : 1.04), z > 0 ? 0.8 : 0.645, z]);
    rolo(f, nivel, [0, altura(0.86) + 0.055, corpo(0.86, 0)[2]], 0.13);
    // luzes de navegação: vermelha na esquerda, verde na direita, branca atrás
    f.luz = 1;
    for (const [x, cor] of [[0.13, '#d3281c'], [-0.13, '#1f9a45']] as const) {
      f.tinta({ cor, rug: 0.15 });
      f.bola([x, altura(0.95) + 0.035, corpo(0.95, 0)[2]], [0.05, 0.035, 0.06], s(10, 7, 5, 4), s(6, 4, 3, 3));
    }
    f.tinta({ cor: '#fff6df', rug: 0.15 });
    f.bola([0.82, 1.2, -2.38], 0.03, s(8, 6, 5, 4), s(6, 4, 3, 3));
    f.luz = 0;
    f.tinta(INOX);
    f.tubo([[0.82, 0.62, -2.38], [0.82, 1.18, -2.38]], 0.009, 5);
    // plataforma de banho dos dois lados do motor
    f.tinta(FIBRA);
    f.dosDois(() => f.em([0.62, 0.13, -2.7], [0, 0, 0], () => f.caixa(0.5, 0.05, 0.36, 0.02)));
  }
  // suporte e motor de popa
  f.tinta(ESCURO);
  f.em([0, 0.34, -2.58], [0, 0, 0], () => f.caixa(0.3, 0.5, 0.08, 0.02));
  motorDePopa(f, nivel, PINO, { k: 1, capa: { cor: '#23272d', rug: 0.24 }, perna: PERNA, peca: P.motor, helice: P.helice });

  if (nivel < 3) {
    g.tinta({ cor: '#f5f5f1', rug: 0.96 });
    nomeNoCasco(g, corpo, 0.14, 0.42, 0.14, 0.29, 'nomeLancha', s(8, 5, 3, 2));
    g.peca = P.motor;
    for (const q of [1, -1]) g.adesivo([q * 0.171, PINO[1] + 0.31, PINO[2] - 0.24], 0.36, 0.125, [q, 0.06, 0], [0, 1, 0], 'nomeMotor90');
    g.peca = 0;
  }
  return { chapa: f, vidro: nivel < 3 ? g : null };
}

const EIXO = eixoDaHelice(PINO, 1, PERNA);
export const LANCHA: Ficha & { assento: V3 } = {
  faz,
  raio: 0.2,
  farois: [],
  lanternas: [],
  letreiro: true,
  assento: [PILOTO, 0.535, -0.4],
  boca: bocaDe(corpo, 0.03, 0.62),
  mexe(m, e) {
    giraEm(m[P.motor], PINO, [0, 1, 0], e.vira);
    giraEm(m[P.helice], EIXO, [0, 0, 1], e.helice);
    m[P.helice].premultiply(m[P.motor]);
    giraEm(m[P.volante], VOLANTE, [0, Math.sin(INCLINA), -Math.cos(INCLINA)], e.vira * 3);
  },
  apoio(m, a) {
    // as mãos ficam no volante enquanto ele gira pouco; depois escorregam pelo aro
    const mao = (q: number): V3 => {
      const [x, y] = [Math.cos(q) * 0.17, Math.sin(q) * 0.17];
      return [VOLANTE[0] - x - a.x, VOLANTE[1] + y * Math.cos(INCLINA) + 0.02 - a.y, VOLANTE[2] + y * Math.sin(INCLINA) - 0.04 - a.z];
    };
    const k = curva1([-1.6, 0, 1.6], [-0.7, 0, 0.7], Math.max(-1.6, Math.min(1.6, Math.atan2(m[P.volante].elements[4], m[P.volante].elements[0]))));
    return {
      pes: [[0.12, PISO + 0.015 - a.y, 0.5], [-0.1, PISO + 0.015 - a.y, 0.52]],
      maos: [mao(Math.PI - 0.15 + k), mao(0.15 + k)],
      tronco: 0.09,
    };
  },
};
