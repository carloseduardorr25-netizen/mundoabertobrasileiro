import { type V3, contorno, curva1, lerp, linha, passos } from './conta';
import type { NomeFigura } from './figuras';
import type { Forja, Nivel, Tinta } from './forja';
import { pino } from './pecas';

/**
 * Peças que os barcos dividem. A origem fica no nível da água (y = 0), no meio do barco; a popa é
 * o começo (t = 0) e a proa o fim (t = 1) das linhas do casco.
 */
export const FIBRA: Tinta = { cor: '#f1f1ec', rug: 0.2 };
export const TINTA: Tinta = { cor: '#ffffff', rug: 0.18, lataria: 1 };
export const INOX: Tinta = { cor: '#cfd4d7', metal: 1, rug: 0.2 };
export const NAPA: Tinta = { cor: '#ece8dd', rug: 0.55 };
export const CORDA: Tinta = { cor: '#c9b68c', rug: 0.95 };

export interface Linhas {
  z: (t: number) => number;
  /** Meia largura na beirada (ou onde é mais largo, conforme o corte). */
  meia: (t: number) => number;
  /** Altura da beirada e do fundo. */
  borda: (t: number) => number;
  quilha: (t: number) => number;
  /** Quanto o fundo fica para trás da beirada (a proa lançada para a frente). */
  recuo: (t: number) => number;
  /** O corte do casco: de v = 0 (beirada) a v = 1 (fundo), a parte da largura e da altura. */
  corte: (v: number, t: number) => [number, number];
}
/** Lugar de cada ponto do lado esquerdo do casco. */
export type Casca = (t: number, v: number) => V3;

export const casca =
  (l: Linhas): Casca =>
  (t, v) => {
    const [a, b] = l.corte(v, t);
    return [l.meia(t) * a, lerp(l.quilha(t), l.borda(t), b), l.z(t) - l.recuo(t) * (1 - b)];
  };

/** Potência que guarda o sinal (as curvas passam um pouquinho das pontas). */
export const pot = (q: number, n: number): number => Math.sign(q) * Math.abs(q) ** n;

/** Curva por pontos [t, valor]. */
export const curvaDe = (pts: [number, number][]): ((t: number) => number) => {
  const [t, y] = [pts.map((p) => p[0]), pts.map((p) => p[1])];
  return (v) => curva1(t, y, v);
};

/** Em que v o casco está na altura `y`. */
export function naAltura(c: Casca, t: number, y: number, de = 0): number {
  let [a, b] = [de, 1];
  for (let i = 0; i < 22; i++) {
    const m = (a + b) / 2;
    if (c(t, m)[1] > y) a = m;
    else b = m;
  }
  return (a + b) / 2;
}

/** O lado de dentro do casco, com a grossura dele. */
export const porDentro =
  (c: Casca, grosso: number): Casca =>
  (t, v) => {
    const p = c(t, v);
    return [Math.max(0.004, p[0] - grosso), p[1] + grosso * v, p[2]];
  };

/** Os dois lados do casco, de `v0` a `v1`. */
export function costado(f: Forja, c: Casca, ts: number[], vs: number[], o: { vira?: boolean; afasta?: number } = {}): void {
  f.dosDois(() => f.superficie(ts, vs, c, o));
}

/** Fecha a popa (ou outro corte) com uma chapa virada para trás (ou para a frente). */
export function espelhoDePopa(f: Forja, c: Casca, t: number, vs: number[], frente = false): void {
  f.superficie([-1, 0, 1], vs, (s, v) => {
    const p = c(t, v);
    return [p[0] * s, p[1], p[2]];
  }, { vira: frente });
}

/** Piso ou convés de um lado ao outro: na altura `y`, até encostar no casco; `alto` abaula o meio. */
export function conves(f: Forja, c: Casca, ts: number[], y: number | ((t: number) => number), alto = 0, n = 1): void {
  f.superficie(ts, passos(2 * n, -1, 1), (t, s) => {
    const h = typeof y === 'number' ? y : y(t);
    const p = c(t, naAltura(c, t, h));
    return [p[0] * s, h + alto * (1 - s * s), p[2]];
  });
}

/** Beirada do casco: um cano que segue os dois lados e passa pela proa. */
export function verdugo(f: Forja, c: Casca, n: number, v: number, r: number, lados: number, ate = 1): void {
  const e = passos(n, 0, ate).map((t) => c(t, v));
  f.dosDois(() => f.tubo(e, r, lados));
}

/** A boca do barco (pares esquerda e direita, da popa à proa): a água do lago não aparece dentro dela. */
export const bocaDe = (c: Casca, de: number, ate: number, n = 8): [V3, V3][] =>
  passos(n, de, ate).map((t) => {
    const p = c(t, 0);
    return [p, [-p[0], p[1], p[2]]];
  });

/** Nome escrito nos dois lados do casco: de `t1` (mais à frente) a `t0`, entre `v0` (em cima) e `v1` (embaixo). */
export function nomeNoCasco(g: Forja, c: Casca, t0: number, t1: number, v0: number, v1: number, figura: NomeFigura, n = 6): void {
  g.superficie(passos(n, t1, t0), passos(2, v1, v0), c, { figura, afasta: 0.004 });
  g.superficie(passos(n, t0, t1), passos(2, v1, v0), (t, v) => {
    const p = c(t, v);
    return [-p[0], p[1], p[2]];
  }, { figura, afasta: 0.004 });
}

/** Hélice de três pás, no eixo z, virada para trás. */
export function helice(f: Forja, nivel: Nivel, p: V3, raio: number, tinta: Tinta): void {
  f.tinta(tinta);
  pino(f, [p[0], p[1], p[2] + 0.06], [p[0], p[1], p[2] - 0.05], [[0, raio * 0.26], [0.7, raio * 0.24], [1, 0.004]], nivel > 1 ? 6 : 10);
  if (nivel > 2) return;
  for (let k = 0; k < 3; k++) {
    f.em(p, [0, 0, (k * Math.PI * 2) / 3], () =>
      f.em([0, raio * 0.58, 0], [0.55, 0, 0], () => f.bola([0, 0, 0], [raio * 0.34, raio * 0.46, 0.008], nivel ? 8 : 12, nivel ? 4 : 6)),
    );
  }
}

/** Cabo enrolado em cima do convés. */
export function rolo(f: Forja, nivel: Nivel, p: V3, r: number): void {
  if (nivel > 1) return;
  f.tinta(CORDA);
  const n = nivel ? 34 : 70;
  f.tubo(
    passos(n).map((t): V3 => {
      const a = t * Math.PI * 2 * 4.5;
      const q = r * (0.6 + 0.4 * Math.sin(t * 9));
      return [p[0] + Math.cos(a) * q, p[1] + 0.012 + t * 0.05, p[2] + Math.sin(a) * q];
    }),
    0.011,
    nivel ? 3 : 5,
    { tampas: true },
  );
}

/** Cunho de amarrar cabo. */
export function cunho(f: Forja, nivel: Nivel, p: V3): void {
  if (nivel > 1) return;
  f.tinta(INOX);
  f.tubo(linha([[p[0], p[1] + 0.03, p[2] - 0.085], [p[0], p[1] + 0.04, p[2]], [p[0], p[1] + 0.03, p[2] + 0.085]], 4), 0.011, 5, { tampas: true });
  for (const s of [-0.03, 0.03]) f.tubo([[p[0], p[1], p[2] + s], [p[0], p[1] + 0.036, p[2] + s]], 0.01, 5);
}

/** Motor de popa: capa, coluna que entra na água, a chapa de cima da hélice e a hélice (peça à parte). `p` = pino em que ele vira. */
export function motorDePopa(f: Forja, nivel: Nivel, p: V3, o: { k: number; capa: Tinta; perna: number; peca: number; helice: number }): void {
  const [x, y, z] = p;
  const { k } = o;
  const s = (a: number, b: number, c: number, d = c) => [a, b, c, d][nivel];
  f.peca = o.peca;
  // capa: redonda em cima, mais estreita embaixo
  f.tinta(o.capa);
  const capa = (t: number, v: number): V3 => {
    const a = v * Math.PI * 2;
    const alto = curva1([0, 0.12, 0.5, 0.85, 1], [0, 0.03, 0.22, 0.42, 0.46], t) * k;
    const larg = curva1([0, 0.12, 0.45, 0.8, 0.94, 1], [0.1, 0.135, 0.165, 0.15, 0.09, 0], t) * k;
    const comp = curva1([0, 0.12, 0.45, 0.8, 0.94, 1], [0.18, 0.235, 0.27, 0.24, 0.14, 0], t) * k;
    return [x + larg * pot(Math.sin(a), 0.7), y + 0.1 * k + alto, z - 0.24 * k + comp * pot(Math.cos(a), 0.7) - t * 0.03 * k];
  };
  f.superficie(passos(s(12, 8, 5, 3)), passos(s(22, 12, 8, 6)), capa);
  if (nivel < 2) {
    f.tinta({ cor: '#22252a', rug: 0.5 });
    f.tubo(passos(s(20, 12, 8)).slice(0, -1).map((v) => capa(0.24, v)), 0.006 * k, 4, { fecha: true });
  }
  // cabeça do suporte e a coluna
  f.tinta({ cor: '#2b2f34', rug: 0.42 });
  f.em([x, y + 0.05 * k, z - 0.22 * k], [0, 0, 0], () => f.caixa(0.2 * k, 0.14 * k, 0.32 * k, 0.03, s(2, 1, 1)));
  f.em([x, y - 0.12 * k, z - 0.02], [0, 0, 0], () => f.caixa(0.15 * k, 0.34 * k, 0.09, 0.015));
  const fundo = y - o.perna;
  f.tinta(o.capa);
  const corte = contorno([[0, 0.13 * k, 0.02], [0.045 * k, 0.03 * k, 0.03], [0, -0.13 * k, 0.02], [-0.045 * k, 0.03 * k, 0.03]], s(3, 2, 1));
  f.em([x, (y + fundo) / 2, z - 0.22 * k], [-Math.PI / 2, 0, 0], () => f.chapa(corte.map(([a, b]) => [a, -b]), y - fundo));
  // chapa de cima da hélice, o torpedo e a quilhazinha
  if (nivel < 3) f.em([x, fundo + 0.06 * k, z - 0.3 * k], [0, 0, 0], () => f.caixa(0.17 * k, 0.012, 0.4 * k, 0.004));
  pino(f, [x, fundo - 0.06 * k, z - 0.02], [x, fundo - 0.06 * k, z - 0.44 * k], [[0, 0.004], [0.2, 0.05 * k], [0.8, 0.052 * k], [1, 0.04 * k]], s(12, 8, 6));
  if (nivel < 3) f.em([x, fundo - 0.17 * k, z - 0.2 * k], [0, Math.PI / 2, 0], () => f.chapa([[-0.13 * k, 0.12 * k], [0.09 * k, 0.12 * k], [-0.02 * k, -0.1 * k], [-0.08 * k, -0.1 * k]], 0.012));
  f.peca = o.helice;
  helice(f, nivel, [x, fundo - 0.06 * k, z - 0.48 * k], 0.15 * k, { cor: '#3a3e44', rug: 0.35, metal: 0.5 });
  f.peca = 0;
}
/** Onde fica o eixo da hélice do motor de popa. */
export const eixoDaHelice = (p: V3, k: number, perna: number): V3 => [p[0], p[1] - perna - 0.06 * k, p[2] - 0.48 * k];
