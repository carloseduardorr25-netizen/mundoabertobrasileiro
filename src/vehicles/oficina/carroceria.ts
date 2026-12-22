import { type V2, type V3, contorno, curva1, entre, lerp, macio, menos, mistura, passos, soma, tam } from './conta';
import type { Forja, Tinta } from './forja';
import type { NomeFigura } from './figuras';
import { Lataria, type Pt, type Vista, friso, meiaCana, picota } from './lataria';

/**
 * Fôrma dos carros de chapa reta: a lataria é montada com painéis (lateral, janelas, capô, vidros,
 * teto, porta-malas, frente e traseira) que dividem as beiradas, a partir de umas poucas medidas.
 */

/** Caminho no espaço, de 0 a 1. */
export type Curva = (t: number) => V3;

/** Caminho macio pelos pontos. */
export function curva(...pts: V3[]): Curva {
  const t = [0];
  for (let i = 1; i < pts.length; i++) t.push(t[i - 1] + Math.max(1e-5, tam(menos(pts[i], pts[i - 1]))));
  const l = t[t.length - 1];
  const e = [0, 1, 2].map((k) => pts.map((p) => p[k]));
  return (s) => e.map((y) => curva1(t, y, entre(s, 0, 1) * l)) as V3;
}
/** Do meio do carro (altura, frente) até a beirada `b`, abaulado; `e` maior = mais reto no meio e mais caído na beirada. */
export const arcoX = ([y, z]: V2, b: V3, e = 2.4): Curva => (t) => {
  const k = 1 - Math.pow(entre(t, 0, 1), e);
  return [b[0] * t, b[1] + (y - b[1]) * k, b[2] + (z - b[2]) * k];
};

/** Do meio do carro para o lado, com mais pontos perto da quina. Todos os painéis usam os mesmos, para a emenda fechar. */
const COLUNAS = 6;
const paraLado = (t: number): number => 1 - Math.pow(1 - t, 1.5);
/** Coluna (quebrada) que fica à fração `f` da meia largura, contada da quina. */
export const coluna = (f: number): number => COLUNAS * (1 - Math.pow(f, 1 / 1.5));
const LADOS = passos(COLUNAS).map(paraLado);

/** Chapa esticada entre quatro beiradas: `v` vai de `a` para `b`, `u` vai de `de` para `ate`. */
export function painel(a: Curva, b: Curva, de: Curva, ate: Curva, us: number[], vs = LADOS): Lataria {
  const [c00, c01, c10, c11] = [de(0), de(1), ate(0), ate(1)];
  return new Lataria(
    us.map((u) =>
      vs.map((v) => {
        const [A, B, D, E] = [a(u), b(u), de(v), ate(v)];
        return [0, 1, 2].map((k) => (1 - v) * A[k] + v * B[k] + (1 - u) * D[k] + u * E[k] - (1 - u) * (1 - v) * c00[k] - (1 - u) * v * c01[k] - u * (1 - v) * c10[k] - u * v * c11[k]) as V3;
      }),
    ),
  );
}

/** Medidas da lataria. Tudo em metros; z = frente, y = altura, x = meia largura. */
export interface Medidas {
  /** Meia largura vista de cima: [z, x], da frente para trás. */
  planta: V2[];
  /** Beirada de cima da lateral (folga do capô, base das janelas, folga do porta-malas): [z, x, y]. */
  borda: V3[];
  /** Beirada de baixo: [z, y]. */
  saia: V2[];
  /** Corte da lateral: [fração da altura, de cima (0) para baixo (1); quanto sai (+) ou entra (−) da planta]. */
  corte: V2[];
  /** Quanto a frente e a traseira deitam: metros para trás a cada metro de altura. */
  deita: V2;
  /** Meio da frente, de baixo até a boca do capô (ou a base do vidro): [y, z]. */
  frente: V2[];
  /** Meio do capô, da boca até a base do vidro (vazio = frente reta, sem capô). */
  capo: V2[];
  /** Onde a coluna da frente e a de trás nascem na lateral (z). */
  colunas: V2;
  /** Meio do teto, da frente para trás: [y, z]. */
  teto: V2[];
  /** Beirada do teto, da coluna da frente até a de trás. */
  beira: V3[];
  /** Meio do porta-malas, da base do vidro até a quina (vazio = traseira reta). */
  mala: V2[];
  /** Meio da traseira, da quina até embaixo: [y, z]. */
  tras: V2[];
  /** Quanto o teto e os vidros são abaulados de lado (expoente de `arcoX`). */
  /** Repuxo da lateral (para-lama saltado, vinco): muda o lugar de um ponto. */
  repuxa?: (p: V3) => V3;
  redondo?: { frente?: number; capo?: number; vidro?: number; teto?: number; tras?: number };
}

export interface Casca {
  lado: Lataria;
  janelas: Lataria;
  frente: Lataria;
  capo: Lataria | null;
  parabrisa: Lataria;
  teto: Lataria;
  vigia: Lataria;
  mala: Lataria | null;
  tras: Lataria;
  /** Trecho da lateral embaixo das janelas. */
  cabine: V2;
}

export function casca(m: Medidas): Casca {
  const em = (l: number[][], k: number, z: number) => curva1(l.map((q) => -q[0]), l.map((q) => q[k]), -z);
  const zs = [...m.planta, ...m.borda].map((q) => q[0]).sort((a, b) => b - a).filter((z, i, l) => i === 0 || l[i - 1] - z > 0.045);
  const [zf, zt] = [zs[0], zs[zs.length - 1]];
  const lado = new Lataria(
    zs.map((z) => {
      const [xb, yb, W, ys] = [em(m.borda, 1, z), em(m.borda, 2, z), em(m.planta, 1, z), em(m.saia, 1, z)];
      const inclina = m.deita[0] * macio(zf - 0.5, zf, z) - m.deita[1] * macio(zt + 0.5, zt, z);
      return m.corte.map(([h, d], j): V3 => {
        const y = lerp(yb, ys, h);
        return [j === 0 ? xb : W + d, y, z - inclina * (y - ys)];
      });
    }),
    m.repuxa ?? null,
  );
  const r = { frente: 5, capo: 2.6, vidro: 2.3, teto: 2.6, tras: 5, ...m.redondo };
  const n = zs.length - 1;
  const uA = m.capo.length ? lado.u(lado.costela(m.colunas[0], 0, 0, n)) : 0;
  const uC = m.mala.length ? lado.u(lado.costela(m.colunas[1], 0, 0, n)) : 1;
  const ponta = (l: V2[], k: number): V2 => l[k < 0 ? l.length + k : k];
  const meio = (...l: V2[]): Curva => curva(...l.map(([y, z]): V3 => [0, y, z]));
  const topo = (a: number, b: number): Curva => (t) => lado.em(lerp(a, b, t), 0);

  const A0 = lado.em(uA, 0);
  const C0 = lado.em(uC, 0);
  const [A1, C1] = [m.beira[0], m.beira[m.beira.length - 1]];
  const beira = curva(...m.beira);
  const pilar = (a: V3, b: V3): Curva => curva(a, soma(mistura(a, b, 0.5), [0.012, 0.004, 0]), b);

  // boca do capô (ou a base do para-brisa) e a base do para-brisa
  const boca = arcoX(ponta(m.frente, -1), lado.em(0, 0), r.frente);
  const base = m.capo.length ? arcoX(ponta(m.capo, -1), A0, r.vidro) : boca;
  const testa = arcoX(m.teto[0], A1, r.teto);
  const nuca = arcoX(ponta(m.teto, -1), C1, r.teto);
  const quina = arcoX(m.tras[0], lado.em(1, 0), r.tras);
  const base2 = m.mala.length ? arcoX(m.mala[0], C0, r.vidro) : quina;
  const col = (de: Curva): Curva => (t) => de(1 - t);

  // os painéis vizinhos dividem os mesmos pontos na emenda
  const cabine = [...lado.tu.map((q) => (q - uA) / (uC - uA)).filter((q) => q > 0.03 && q < 0.97), ...passos(6)].sort((a, b) => a - b).filter((q, i, l) => i === 0 || i === l.length - 1 || q - l[i - 1] > 0.02);
  const altura = lado.tv;
  return {
    lado,
    cabine: [uA, uC],
    janelas: painel(beira, topo(uA, uC), pilar(A1, A0), pilar(C1, C0), cabine, passos(4)),
    frente: painel(meio(...m.frente), (t) => lado.em(0, 1 - t), arcoX(m.frente[0], lado.em(0, 1), r.frente), boca, [...altura].reverse().map((q) => 1 - q)),
    capo: m.capo.length ? painel(meio(ponta(m.frente, -1), ...m.capo), topo(0, uA), boca, base, passos(6)) : null,
    parabrisa: painel(meio(ponta(m.capo.length ? m.capo : m.frente, -1), m.teto[0]), col(pilar(A1, A0)), base, testa, passos(4)),
    teto: painel(meio(...m.teto), beira, testa, nuca, cabine),
    vigia: painel(meio(ponta(m.teto, -1), m.mala.length ? m.mala[0] : m.tras[0]), pilar(C1, C0), nuca, base2, passos(4)),
    mala: m.mala.length ? painel(meio(...m.mala.slice(0, -1), m.tras[0]), topo(uC, 1), base2, quina, passos(5)) : null,
    tras: painel(meio(...m.tras), (t) => lado.em(1, t), quina, arcoX(ponta(m.tras, -1), lado.em(1, 1), r.tras), altura),
  };
}

export type Risco = { p: V3; n: V3 }[];

/** Altura da cintura (a emenda da lateral com as janelas) em cada z. */
function cintura(c: Casca, z: number): number {
  let [a, b] = [0, 1];
  for (let k = 0; k < 14; k++) {
    const u = (a + b) / 2;
    if (c.lado.em(u, 0)[2] > z) a = u;
    else b = u;
  }
  return c.lado.em(a, 0)[1];
}

const TUDO: [number, number, number, number] = [0, 1, 0, 1];

/** Risco de lado (z, y) que passa da lateral para as janelas. */
export function riscaLado(c: Casca, pts: V2[]): Risco {
  const perto = new Map<Lataria, Pt>();
  return pts.map((q) => {
    const l = q[1] > cintura(c, q[0]) + 5e-4 ? c.janelas : c.lado;
    const erro = (k: Pt) => {
      const p = l.em(k.u, k.v);
      return Math.abs(p[2] - q[0]) + Math.abs(p[1] - q[1]);
    };
    let k = l.acha('lado', q, TUDO, perto.get(l));
    if (perto.has(l) && erro(k) > 1e-3) k = l.acha('lado', q, TUDO);
    perto.set(l, k);
    return { p: l.em(k.u, k.v), n: l.normal(k.u, k.v) };
  });
}

/** Risco em (costela, linha) de um painel do meio; linha negativa cai do outro lado do carro. */
export const segueInteiro = (l: Lataria, pts: V2[]): Risco => corre(l, pts.map(([i, j]) => [l.u(i), Math.sign(j) * l.v(Math.abs(j))]));

/** Linha dentro de um painel, em (u, v) de 0 a 1. `v` negativo cai do outro lado do carro. */
export const corre = (l: Lataria, pts: V2[]): Risco =>
  pts.map(([u, v]) => {
    const [p, n] = [l.em(u, Math.abs(v)), l.normal(u, Math.abs(v))];
    return v < 0 ? { p: [-p[0], p[1], p[2]], n: [-n[0], n[1], n[2]] } : { p, n };
  });

/** Contorno (em metros, de frente: x, y) riscado num painel do meio do carro. */
export const riscaFrente = (l: Lataria, pts: V2[], vista: Vista = 'frente'): Risco => l.risca(vista, pts, TUDO);

/**
 * Remendo: pedaço de um painel com outra tinta ou uma figura (farol, lanterna, faixa). Os quatro
 * cantos vêm como quem olha de fora vê: embaixo à esquerda, embaixo à direita, em cima à direita,
 * em cima à esquerda.
 */
export function remendo(
  f: Forja,
  l: Lataria,
  vista: Vista,
  cantos: [V2, V2, V2, V2],
  o: { figura?: NomeFigura; afasta?: number; n?: number; m?: number; moldura?: { tinta: Tinta; w: number; h: number } },
): (s: number, t: number) => { p: V3; n: V3 } {
  const [a, b, c, d] = cantos.map((q) => l.acha(vista, q, TUDO));
  const lugar = (s: number, t: number): Pt => ({
    u: (1 - t) * lerp(a.u, b.u, s) + t * lerp(d.u, c.u, s),
    v: (1 - t) * lerp(a.v, b.v, s) + t * lerp(d.v, c.v, s),
  });
  const afasta = o.afasta ?? 0.003;
  f.superficie(passos(o.n ?? 4), passos(o.m ?? 2), (s, t) => {
    const k = lugar(s, t);
    return l.em(k.u, k.v);
  }, { figura: o.figura, afasta });
  const em = (s: number, t: number) => {
    const k = lugar(s, t);
    const n = l.normal(k.u, k.v);
    return { p: soma(l.em(k.u, k.v), n, afasta), n };
  };
  if (o.moldura) {
    const { tinta, w, h } = o.moldura;
    f.tinta(tinta);
    const k = [...passos(o.n ?? 4).slice(0, -1).map((s): V2 => [s, 0]), ...passos(o.m ?? 2).slice(0, -1).map((t): V2 => [1, t]), ...passos(o.n ?? 4).slice(0, -1).map((s): V2 => [1 - s, 1]), ...passos(o.m ?? 2).slice(0, -1).map((t): V2 => [0, 1 - t])];
    friso(f, k.map(([s, t]) => em(s, t)), meiaCana(w, h, 2), { fecha: true });
  }
  return em;
}

/** Para-choque (ou frisos que dão a volta): perfil [altura, para fora], de cima para baixo, levado pela frente do carro. `meia` = metade do caminho visto de cima, do meio para o lado: [x, z]. */
export function barra(f: Forja, meia: V2[], y: number, perfil: V2[], n: number, tampas = true): void {
  const s = Math.sign(meia[0][1]);
  const todo = [...meia.slice(meia[0][0] < 1e-3 ? 1 : 0).reverse().map(([x, z]): V3 => [-x * s, y, z]), ...meia.map(([x, z]): V3 => [x * s, y, z])];
  const c = curva(...todo);
  const cam = passos(n).map((t) => c(0.5 - 0.5 * Math.cos(t * Math.PI) * (0.6 + 0.4 * Math.abs(t * 2 - 1))));
  const fora = cam.map((_, i) => {
    const t = menos(cam[Math.min(n, i + 1)], cam[Math.max(0, i - 1)]);
    return [-t[2], 0, t[0]] as V3;
  });
  f.varre(cam, fora, perfil.map(([a, b]) => [-a, b]), { tampas });
}

/** Contorno picotado para acompanhar a chapa. */
export const contornado = (pts: [number, number, number][], seg: number, passo: number): V2[] => picota(contorno(pts, seg), passo, true);
