import * as THREE from 'three';
import { FAIXA, OSSO as O, type Malha } from './corpo';
import { FACE, X } from './esqueleto';
import { G, G2, Peca, V, clamp, curva, grade, lerp, smax, smoothstep, sup, type Pesos } from './peca';

/**
 * A cabeça esculpida, com as medidas médias de um homem adulto: 23,2 cm do queixo ao alto, 15,2 cm de
 * largura, 14 cm entre as maçãs do rosto, 6,4 cm entre as pupilas. A malha é uma grade com três buracos
 * (olhos e boca) preenchidos por anéis, como numa máscara: é o que deixa a pálpebra e o lábio dobrarem.
 */

/** Altura, meia largura, frente, fundo e quanto o contorno é quadrado. */
const CRANIO = [
  [1.543, 0.0405, 0.0815, 0.058, 1.86], [1.556, 0.0478, 0.0835, 0.066, 1.92], [1.575, 0.0556, 0.0832, 0.076, 1.98], [1.595, 0.0617, 0.083, 0.085, 2.02],
  [1.615, 0.066, 0.0835, 0.0925, 2.05], [1.64, 0.0697, 0.0845, 0.099, 2.12], [1.662, 0.0716, 0.088, 0.103, 2.2], [1.683, 0.0738, 0.0915, 0.1045, 2.25], [1.707, 0.0757, 0.0925, 0.105, 2.25],
];
const ALTO = 1.707;
const TOPO = 1.7785;
/** A beira da mandíbula, da ponta do queixo até a orelha e a nuca: [ângulo, altura]. */
const MANDIBULA = [[0, 1.543], [0.35, 1.5435], [0.7, 1.55], [1.05, 1.562], [1.35, 1.576], [1.6, 1.594], [2.1, 1.606], [Math.PI, 1.608]];
/** Nariz: altura, quanto sai, meia largura. */
const NARIZ = [[1.609, 0, 0.0085], [1.6125, 0.0022, 0.0085], [1.616, 0.0115, 0.0085], [1.6195, 0.0178, 0.0092], [1.624, 0.0203, 0.0098], [1.6295, 0.0196, 0.0092], [1.638, 0.0158, 0.008], [1.65, 0.0113, 0.0072], [1.66, 0.0076, 0.007], [1.669, 0.0049, 0.0082], [1.679, 0.0028, 0.011], [1.692, 0, 0.013]];

export const OLHO = { x: FACE.olho[0], y: FACE.olho[1], z: FACE.olho[2], r: 0.0134 };
export const MEIA_BOCA = 0.0258;
/** Altura da linha da boca: um meio sorriso, mais alto de um lado. */
export const linhaDaBoca = (x: number): number => {
  const q = x / MEIA_BOCA;
  return 1.5915 + 0.0024 * Math.abs(q) ** 2.4 + 0.0008 * q - 0.0007 * G(q, 0.28);
};
/** Quanto o lábio de cima sobe e o de baixo desce da linha da boca. */
export const labioCima = (x: number) => 0.0083 * Math.max(0, 1 - (x / MEIA_BOCA) ** 2) ** 0.72 - 0.0017 * G(x, 0.0042) + 0.0006 * (G(x - 0.0062, 0.004) + G(x + 0.0062, 0.004));
export const labioBaixo = (x: number) => 0.0108 * Math.max(0, 1 - (x / MEIA_BOCA) ** 2) ** 0.62;
/** Abertura do olho no ângulo `t` (0 no canto de fora), a partir do meio, com x crescendo para fora. */
export function amendoa(t: number): [number, number] {
  const [c, s] = [Math.cos(t), Math.sin(t)];
  const x = 0.0133 * c;
  const h = s > 0 ? 0.0054 * s ** 0.8 * (1 - 0.12 * c) : -0.0042 * (-s) ** 0.9 * (1 + 0.14 * c);
  return [x, h + 0.075 * x - 0.0004];
}
/** A beirada de cima e a de baixo da abertura, em x (a partir do meio, para fora). */
const beirada = (dx: number, cima: boolean): number => amendoa(cima ? Math.acos(clamp(dx / 0.0133, -1, 1)) : -Math.acos(clamp(dx / 0.0133, -1, 1)))[1];

/** Alturas do rosto antigo (barbas e cortes de cabelo) para as deste. */
const ALTURAS = [[1.4, 1.4235], [1.5195, 1.543], [1.58, 1.5925], [1.6035, 1.616], [1.6505, 1.664], [1.7, 1.707], [1.727, 1.7325], [1.778, 1.7785], [1.9, 1.9]];
export function remapa(y: number): number {
  let i = 0;
  while (i < ALTURAS.length - 2 && ALTURAS[i + 1][0] < y) i++;
  const [a, b] = [ALTURAS[i], ALTURAS[i + 1]];
  return a[1] + ((b[1] - a[1]) * (y - a[0])) / (b[0] - a[0]);
}

/** Onde o ponto do rosto (x, altura) fica em volta da cabeça (radianos). */
export function anguloDe(x: number, y: number): number {
  const [rx, , , e] = curva(CRANIO, y);
  return Math.sign(x) * Math.asin(Math.min(1, (Math.abs(x) / rx) ** (e / 2)));
}
/** O mesmo, na imagem (0 a 1). */
export const noRosto = (x: number, y: number): number => 0.5 + anguloDe(x, y) / (2 * Math.PI);

/** A pele no ângulo (0 na frente) e na altura. */
export function pele(a: number, y: number): THREE.Vector3 {
  let [rx, zf, zb, e] = curva(CRANIO, y);
  if (y > ALTO) {
    const t = clamp((y - ALTO) / (TOPO - ALTO), 0, 1);
    const k = (1 - t ** 2.15) ** (1 / 2.05);
    [rx, zf, zb, e] = [0.0757 * k, -0.013 + 0.1055 * k, 0.013 + 0.092 * k, 2.25];
  }
  const [sn, cs] = [Math.sin(a), Math.cos(a)];
  const p = V(rx * sup(sn, e), y, (zf - zb) / 2 + ((zf + zb) / 2) * sup(cs, e));
  const A = Math.abs(a);
  // lados: arco da maçã do rosto até a orelha, músculo da mandíbula, têmpora e a cova embaixo da maçã
  p.x += Math.sign(a) * (0.0034 * G(y - (1.645 + 0.004 * (A - 1)), 0.0085) * G(A - 1.12, 0.4) + 0.0046 * G2(A, y, 1.2, 1.585, 0.24, 0.015) - 0.0034 * G2(A, y, 1.08, 1.69, 0.27, 0.017) - 0.003 * G2(A, y, 1.0, 1.612, 0.24, 0.014));
  if (cs < -0.1) return p;
  const f = smoothstep(cs, -0.1, 0.35);
  const x = p.x;
  const M = Math.abs(x);
  let z = 0;
  // testa, osso da sobrancelha e o meio delas
  z += 0.0016 * G2(M, y, 0.024, 1.712, 0.018, 0.014);
  z += 0.0042 * G2(M, y, 0.025, 1.6815 + 0.06 * (M - 0.02), 0.019, 0.0062) + 0.0028 * G2(M, y, 0.045, 1.6785, 0.012, 0.007);
  z += 0.0014 * G2(x, y, 0, 1.682, 0.01, 0.008);
  // cova do olho, mais funda perto do nariz
  z -= 0.0088 * G2(M, y, 0.0318, 1.6635, 0.0165, 0.0105) + 0.0058 * G2(M, y, 0.0165, 1.668, 0.0058, 0.009);
  // nariz: osso, lados, ponta e asas
  const [h, w] = curva(NARIZ, y);
  z += h * (0.74 * Math.exp(-(Math.abs(x / w) ** 2.3)) + 0.26 * G(x, w * 1.9));
  z += 0.0014 * G2(M, y, 0.0042, 1.6235, 0.0042, 0.0045);
  z += 0.0112 * G2(M, y, 0.0156, 1.6195, 0.006, 0.006);
  z -= 0.003 * G2(M, y, 0.0232, 1.6205, 0.0032, 0.0085) + 0.0016 * G2(M, y, 0.0135, 1.6285, 0.004, 0.0035);
  z -= 0.0065 * G2(M, y, 0.0068, 1.6148, 0.0038, 0.0024);
  // maçã do rosto, bolsa do olho, sulco do nariz à boca, bochecha
  z += 0.0052 * G2(M, y, 0.045, 1.6395, 0.0155, 0.0105) + 0.0022 * G2(M, y, 0.03, 1.633, 0.013, 0.008);
  z -= 0.0013 * G2(M, y, 0.026, 1.645, 0.011, 0.0035);
  z -= 0.0038 * G2(M, y, 0.051, 1.606, 0.013, 0.015);
  const s = M - (0.0225 + (1.619 - y) * 0.42);
  z += (0.0016 * G(s - 0.0055, 0.006) - 0.0017 * G(s, 0.0032)) * smoothstep(y, 1.584, 1.596) * (1 - smoothstep(y, 1.614, 1.623));
  // boca: volume dos dentes, os lábios, a linha, os cantos, o risquinho debaixo do nariz
  z += 0.0044 * G2(x, y, 0, 1.592, 0.029, 0.0215);
  const canto = Math.max(0, 1 - (x / MEIA_BOCA) ** 2);
  const yb = linhaDaBoca(x);
  z += 0.0036 * canto ** 0.6 * G(y - yb - 0.0048, 0.0043) + 0.0011 * G(x, 0.0035) * G(y - yb - 0.0045, 0.0032);
  z += 0.0046 * canto ** 0.75 * G(y - yb + 0.0062, 0.0052);
  z -= 0.0046 * canto ** 0.35 * G(y - yb, 0.0018);
  z -= 0.0026 * G2(M, y, MEIA_BOCA + 0.0015, linhaDaBoca(MEIA_BOCA), 0.004, 0.0052);
  z += 0.0009 * G(Math.abs(y - yb - labioCima(x) - 0.0008), 0.0011) * canto ** 0.5;
  z -= 0.0014 * G2(x, y, 0, 1.606, 0.0031, 0.0058) - 0.0009 * G2(M, y, 0.0055, 1.606, 0.0022, 0.0058);
  z -= 0.0034 * G2(x, y, 0, 1.5735, 0.0175, 0.0052);
  z += 0.0082 * G2(x, y, 0, 1.5555, 0.0185, 0.0125) - 0.0007 * G2(x, y, 0, 1.553, 0.0028, 0.007);
  p.z += z * f;
  // o olho empurra a pálpebra
  const dx = M - OLHO.x;
  const dy = y - OLHO.y;
  const R = OLHO.r + 0.0017;
  const q = 1 - (dx / (R + 0.0016)) ** 2 - (dy / R) ** 2;
  if (q > 0) p.z = smax(p.z, OLHO.z + R * Math.sqrt(q), 0.0042);
  // a dobra da pálpebra de cima
  if (Math.abs(dx) < 0.017) {
    const d = dy - beirada(clamp(dx, -0.0133, 0.0133), true) - 0.0043 + 0.0014 * (dx / 0.0133) ** 2;
    p.z += (-0.0017 * G(d, 0.0011) + 0.0011 * G(d - 0.0026, 0.0022)) * (1 - smoothstep(Math.abs(dx), 0.012, 0.017));
  }
  return p;
}

/** Sombra nos cantinhos, onde a luz do céu não entra. */
function sombra(p: THREE.Vector3): number {
  if (p.z < 0.04) return 1;
  const M = Math.abs(p.x);
  return 1 - 0.2 * G2(M, p.y, 0.021, 1.6705, 0.012, 0.0062) - 0.55 * G2(M, p.y, 0.0068, 1.6143, 0.0042, 0.0026) - 0.12 * G2(p.x, p.y, 0, 1.6115, 0.013, 0.003) - 0.15 * G2(p.x, p.y, 0, 1.5745, 0.014, 0.0045) - 0.18 * G2(M, p.y, 0.0205, 1.619, 0.0028, 0.007);
}

/** Os ossos que mexem cada ponto da cabeça e do pescoço. */
function pesa(p: THREE.Vector3, a: number, extra: Pesos = []): Pesos {
  const w: Pesos = [...extra];
  const lado = p.x < 0 ? 0 : 1;
  const M = Math.abs(p.x);
  const c1 = smoothstep(p.y, 1.42, 1.475);
  const c2 = smoothstep(p.y, 1.485, 1.548);
  if (p.z > 0.02 && p.y > 1.54) {
    w.push([X.sobrancelhaL + lado, 0.95 * G2(M, p.y, 0.03, 1.687, 0.021, 0.0095)]);
    w.push([X.cantoL + lado, 0.95 * Math.exp(-(((M - 0.029) / 0.013) ** 2) - ((p.y - 1.594) / 0.013) ** 2)]);
  }
  // mandíbula: do lábio de baixo para baixo, sumindo perto da orelha
  const solto = clamp((M - 0.014) / 0.016, 0, 1);
  const y0 = linhaDaBoca(clamp(p.x, -MEIA_BOCA, MEIA_BOCA));
  const j = (1 - smoothstep(p.y, y0 - 0.0008 - 0.012 * solto, y0 + 0.0004 + 0.014 * solto)) * (1 - smoothstep(Math.abs(a), 0.95, 1.55)) * c2;
  let falta = 1 - w.reduce((s, q) => s + q[1], 0);
  if (falta < 0) {
    for (const q of w) q[1] /= 1 - falta;
    falta = 0;
  }
  const resto = falta * (1 - j);
  w.push([X.queixo, falta * j], [O.cabeca, resto * c2], [X.pescoco, resto * (1 - c2) * c1], [O.tronco, resto * (1 - c2) * (1 - c1)]);
  return w;
}

/** Põe um ponto a mais no meio de cada par. */
const dobra = (l: number[]): number[] => l.flatMap((v, i) => (i + 1 < l.length ? [v, (v + l[i + 1]) / 2] : [v]));

export function montaCabeca(m: Malha, det: number, orelhas = true): void {
  const fina = det > 0.8;
  const mult = fina ? 2 : 1;
  // colunas: em metros na frente, em ângulo daí para trás
  const frente = [0, 0.0028, 0.006, 0.0098, 0.0138, 0.018, 0.0225, 0.0275, 0.0325, 0.0385, 0.0445, 0.0505, 0.056];
  const meia = [...frente.map((x) => anguloDe(x, 1.64)), 1.08, 1.22, 1.38, 1.56, 1.78, 2.05, 2.35, 2.72, Math.PI];
  const col = fina ? dobra(meia) : meia;
  const A = [...col.slice(1).reverse().map((a) => -a), ...col];
  const C0 = col.length - 1;
  const N = A.length - 1;
  // linhas da beira do queixo para cima; os buracos da boca e dos olhos caem em linhas certas
  const base = [1.543, 1.547, 1.553, 1.561, 1.571, 1.577, 1.583, 1.588, 1.592, 1.596, 1.601, 1.606, 1.6105, 1.6135, 1.6165, 1.62, 1.6245, 1.63, 1.637, 1.644, 1.65, 1.656, 1.6625, 1.669, 1.6755, 1.6835, 1.691, 1.699, ALTO];
  const Y = fina ? dobra(base) : base;
  const linha = (y: number) => base.indexOf(y) * mult;
  const nP = fina ? 8 : 5;
  const nQ = fina ? 6 : 4;
  const nT = fina ? 16 : 9;
  const yj = (a: number) => curva(MANDIBULA, Math.abs(a))[0];
  const pescoco = (a: number, y: number): THREE.Vector3 => {
    const B = Math.abs(a);
    // os dois músculos que descem da orelha até o meio, o pomo e a cova entre eles
    const tendao = 0.0042 * G(B - lerp(0.3, 1.75, smoothstep(y, 1.42, 1.6)), 0.24);
    const pomo = 0.0042 * G(a, 0.17) * G(y - 1.492, 0.011);
    const k = 1 + 0.17 * smoothstep(1.475 - y, 0, 0.06);
    const nuca = 0.012 * smoothstep(y, 1.46, 1.59) * Math.max(0, -Math.cos(a));
    return V((0.0545 * k + tendao) * Math.sin(a), y, -0.018 + (0.0545 * k + tendao + pomo + nuca - 0.003 * G(a, 0.2) * smoothstep(1.46 - y, 0, 0.03)) * Math.cos(a));
  };
  const desce = (a: number) => lerp(0.009, 0.05, smoothstep(Math.abs(a), 1.3, 2.8));
  const alturaDa = (r: number, a: number) => (r >= 1.65 ? r : yj(a) + ((r - 1.543) / (1.65 - 1.543)) * (1.65 - yj(a)));
  const q = new Peca('cabeca', (p) => V(0, clamp(p.y, 1.42, 1.69), -0.012));
  const uv = (a: number, y: number) => ({ u: a / (2 * Math.PI) + 0.5, v: (y - FAIXA.cabeca[0]) / (FAIXA.cabeca[1] - FAIXA.cabeca[0]) });
  const linhas = nP + nQ + Y.length + nT;
  const id: number[][] = [];
  for (let i = 0; i < linhas; i++) {
    id.push(A.map((a) => {
      let p: THREE.Vector3;
      let k = 1;
      if (i < nP) {
        p = pescoco(a, lerp(1.412, yj(a) - desce(a), i / nP));
        k = 0.88;
      } else if (i < nP + nQ) {
        // debaixo do queixo: uma curva da garganta até a beira da mandíbula
        const t = (i - nP) / nQ;
        const y0 = yj(a) - desce(a);
        const n = pescoco(a, y0);
        const h = pele(a, yj(a));
        const reta = smoothstep(Math.abs(a), 1.35, 2.3);
        const s = lerp(Math.sin((t * Math.PI) / 2) ** 0.9, t, reta);
        const c = lerp(1 - Math.cos((t * Math.PI) / 2), t, reta);
        p = V(lerp(n.x, h.x, s), lerp(y0, h.y, c), lerp(n.z, h.z, s));
        k = lerp(0.84, 0.97, t);
      } else if (i < nP + nQ + Y.length) p = pele(a, alturaDa(Y[i - nP - nQ], a));
      else p = pele(a, ALTO + (TOPO - ALTO) * Math.sin(((i - nP - nQ - Y.length + 1) / nT) * (Math.PI / 2)));
      return q.mais({ p, ...uv(a, p.y), k: k * sombra(p), w: pesa(p, a) });
    }));
  }
  const L0 = nP + nQ;
  // buracos: [primeira e última coluna, primeira e última linha]
  const boca = [C0 - 8 * mult, C0 + 8 * mult, L0 + linha(1.571), L0 + linha(1.6105)];
  const olhoR = [C0 + 4 * mult, C0 + 11 * mult, L0 + linha(1.644), L0 + linha(1.6835)];
  const olhoL = [C0 - 11 * mult, C0 - 4 * mult, L0 + linha(1.644), L0 + linha(1.6835)];
  const furado = (i: number, j: number) => [boca, olhoL, olhoR].some(([a, b, c, d]) => j >= a && j < b && i >= c && i < d);
  for (let i = 0; i + 1 < linhas; i++) for (let j = 0; j < N; j++) if (!furado(i, j)) q.quad(id[i][j], id[i][j + 1], id[i + 1][j + 1], id[i + 1][j]);
  /** A volta do buraco, em sentido anti-horário visto de frente, começando embaixo à esquerda. */
  const volta = ([a, b, c, d]: number[]): number[] => {
    const r: number[] = [];
    for (let j = a; j < b; j++) r.push(id[c][j]);
    for (let i = c; i < d; i++) r.push(id[i][b]);
    for (let j = b; j > a; j--) r.push(id[d][j]);
    for (let i = d; i > c; i--) r.push(id[i][a]);
    return r;
  };
  const aneis = (fora: number[], n: number, faz: (k: number, i: number) => number) => {
    let antes = fora;
    for (let k = 0; k < n; k++) {
      const agora = fora.map((_, i) => faz(k, i));
      for (let i = 0; i < fora.length; i++) {
        const e = (i + 1) % fora.length;
        q.quad(antes[i], antes[e], agora[e], agora[i]);
      }
      antes = agora;
    }
  };

  // ---- olhos
  for (const s of [-1, 1] as const) {
    const fora = volta(s < 0 ? olhoL : olhoR);
    const em = fora.map((v) => [Math.abs(q.P[v].p.x) - OLHO.x, q.P[v].p.y - OLHO.y]);
    const t = em.map(([x, y]) => Math.atan2(y / 0.019, x / 0.0185));
    const F = fina ? [0.8, 0.62, 0.47, 0.34, 0.24, 0.16, 0.09, 0.03, 0, -1] : [0.66, 0.42, 0.24, 0.11, 0, -1];
    aneis(fora, F.length, (k, i) => {
      const f = F[k];
      const [ax, ay] = amendoa(t[i]);
      const g = Math.max(0, f);
      const [x, y] = [lerp(ax, em[i][0], g), lerp(ay, em[i][1], g)];
      const a = anguloDe(s * (OLHO.x + x), OLHO.y + y);
      const p = pele(a, OLHO.y + y);
      if (f < 0) p.z = OLHO.z + Math.sqrt(Math.max(1e-6, (OLHO.r - 0.0004) ** 2 - Math.min(x * x + y * y, OLHO.r ** 2 * 0.99)));
      const sn = Math.sin(t[i]);
      const c = 1 - Math.abs(Math.cos(t[i])) ** 5;
      const w = (1 - smoothstep(g, 0.05, 0.5)) * c;
      const lado = s < 0 ? 0 : 1;
      const cima = sn > 0 ? w * smoothstep(sn, 0, 0.3) : 0;
      const baixo = sn < 0 ? w * smoothstep(-sn, 0, 0.3) : 0;
      const borda = f <= 0.03 ? (sn > 0 ? 0.42 : 0.72) : f < 0.1 && sn > 0 ? 0.8 : 1;
      return q.mais({ p, ...uv(a, OLHO.y + y), k: borda * sombra(p), w: pesa(p, a, [[X.cimaL + lado, cima], [X.baixoL + lado, baixo]]) });
    });
    globo(m, fina, s);
    cilios(m, fina, s);
  }

  // ---- boca
  {
    const fora = volta(boca);
    const em = fora.map((v) => [q.P[v].p.x, q.P[v].p.y]);
    const t = em.map(([x, y]) => Math.atan2((y - 1.5915) / 0.02, x / 0.0325));
    // 1 é a volta, 0 a beira do lábio; abaixo de 0 entra no lábio até a linha, e -2 é para dentro da boca
    const F = fina ? [0.75, 0.5, 0.28, 0.1, 0, -0.2, -0.42, -0.64, -0.84, -1, -2] : [0.6, 0.25, 0, -0.35, -0.72, -1, -2];
    aneis(fora, F.length, (k, i) => {
      const f = F[k];
      const x = MEIA_BOCA * Math.cos(t[i]);
      const cima = Math.sin(t[i]) >= 0;
      const yl = linhaDaBoca(x);
      const beira = yl + (cima ? labioCima(x) : -labioBaixo(x));
      let px = x;
      let y = lerp(beira, yl + (cima ? 0.0001 : -0.0001), clamp(-f, 0, 1));
      if (f > 0) [px, y] = [lerp(x, em[i][0], f), lerp(beira, em[i][1], f)];
      const a = anguloDe(px, y);
      const p = pele(a, y);
      if (f === -1) p.z -= 0.0008;
      if (f === -2) p.set(px * 0.96, y + (cima ? 0.0015 : -0.0015), p.z - 0.011);
      const w = pesa(p, a);
      // (os dois lábios se separam bem na linha)
      if (f <= 0) {
        const j = w.reduce((s, r) => s + (r[0] === X.queixo || r[0] === O.cabeca ? r[1] : 0), 0);
        const canto = Math.abs(Math.cos(t[i])) ** 6;
        for (const r of w) {
          if (r[0] === X.queixo) r[1] = j * lerp(cima ? 0 : 1, 0.5, canto);
          if (r[0] === O.cabeca) r[1] = j * lerp(cima ? 1 : 0, 0.5, canto);
        }
      }
      return q.mais({ p, ...uv(a, y), k: f === -2 ? 0.12 : f === -1 ? 0.45 : sombra(p), w });
    });
  }
  q.entra(m);
  dentro(m, fina);
  if (orelhas) for (const s of [-1, 1]) orelha(m, fina, s);
}

/** Dentro da boca: o fundo escuro, os dentes de cima e de baixo e a língua. */
function dentro(m: Malha, fina: boolean): void {
  const y0 = 1.5915;
  const arco = (a: number, r: number) => V(0.0245 * r * Math.sin(a), 0, 0.044 + 0.036 * r * Math.cos(a));
  const osso = (cima: boolean): Pesos => [[cima ? O.cabeca : X.queixo, 1]];
  // fundo: metade vai com a cabeça, metade com o queixo
  const N = fina ? 14 : 8;
  grade(5, N, (i, j) => {
    const a = ((j / N) * 2 - 1) * 1.75;
    const t = (i / 5) * 2 - 1;
    const p = arco(a, 1.12 - 0.3 * t * t).setY(y0 + t * 0.021);
    // (nos cantos encosta por dentro da bochecha)
    p.x *= 1.12, (p.z -= 0.006);
    return { p, u: 0.5, v: 0.5, k: 0.035, w: [[O.cabeca, i / 5], [X.queixo, 1 - i / 5]] };
  }, 'metal', () => V(0, y0, -0.2)).entra(m);
  for (const cima of [true, false]) {
    const s = cima ? 1 : -1;
    const n = fina ? 40 : 20;
    const borda = cima ? -0.0032 : -0.0016;
    // cada dente é uma onda: cheio no meio, com o vão mais escuro
    grade(3, n, (i, j) => {
      const q = (j / n) * 2 - 1;
      const onda = Math.abs(Math.sin(((j / n) * 10 + (cima ? 0 : 0.5)) * Math.PI)) ** 0.4;
      const p = arco(q * 1.25, (cima ? 0.985 : 0.93) + 0.02 * onda - [0.07, 0, 0, 0.03][i]).setY(y0 + borda + s * [0.0004, 0, 0.0075, 0.013][i] - s * 0.0007 * (1 - onda));
      return { p, u: i === 3 ? 0.02 : 0.5, v: 0.93, k: (i === 3 ? 0.4 : 0.78) * (0.62 + 0.38 * onda) * (1 - 0.45 * q * q), w: osso(cima) };
    }, 'olho', () => V(0, y0, 0.02)).entra(m);
  }
  const l = fina ? 8 : 5;
  grade(l, 8, (i, j) => {
    const a = (j / 8) * Math.PI * 2;
    const t = i / l;
    const r = Math.sqrt(Math.max(0, 1 - t ** 4));
    return { p: V(0.0165 * r * Math.sin(a), y0 - 0.0085 + 0.004 * r * Math.cos(a), 0.04 + 0.03 * t), u: 0.02, v: 0.5, k: 0.62, w: osso(false) };
  }, 'olho', (p) => V(0, y0 - 0.0085, p.z - 0.01), { fecha: true, solto: true }).entra(m);
}

/** O globo do olho, com a córnea saltada. */
function globo(m: Malha, fina: boolean, s: number): void {
  const { r } = OLHO;
  const C = V(s * OLHO.x, OLHO.y, OLHO.z);
  const [L, N] = fina ? [10, 24] : [6, 14];
  grade(L, N, (i, j) => {
    const e = (i / L) * 1.32;
    const a = (j / N) * Math.PI * 2;
    const R = r + 0.0008 * G(e, 0.36);
    const p = V(C.x + R * Math.sin(e) * Math.cos(a), C.y + R * Math.sin(e) * Math.sin(a), C.z + R * Math.cos(e));
    // a pálpebra de cima faz sombra no branco do olho
    const k = 1 - 0.5 * smoothstep(p.y - C.y, 0.0005, 0.0058) - 0.22 * smoothstep(Math.abs(p.x - C.x), 0.006, 0.0125) - 0.18 * smoothstep(C.y - p.y, 0.002, 0.005);
    const q = Math.min(0.5, (Math.sin(e) * r) / (2 * OLHO.r));
    return { p, u: 0.5 + Math.cos(a) * q, v: 0.5 + Math.sin(a) * q, k, w: [[s < 0 ? X.olhoL : X.olhoR, 1]] };
  }, 'olho', () => C, { fecha: true, solto: true }).entra(m);
}

/** Cílios: uma tirinha escura que sai da beirada da pálpebra, com a ponta desigual. */
function cilios(m: Malha, fina: boolean, s: number): void {
  const n = fina ? 26 : 10;
  const lado = s < 0 ? 0 : 1;
  const q = new Peca('cabelo', () => V(0, 1.66, 0));
  for (let i = 0; i <= n; i++) {
    const t = lerp(0.12, Math.PI - 0.35, i / n);
    const [x, y] = amendoa(t);
    const c = Math.cos(t);
    const base = pele(anguloDe(s * (OLHO.x + x), OLHO.y + y), OLHO.y + y);
    const comp = 0.0034 * Math.sin(Math.PI * clamp(i / n, 0.04, 0.96)) ** 0.5 * (0.8 + 0.3 * c) * (i % 2 ? 0.72 : 1);
    const w: Pesos = [[X.cimaL + lado, 1 - Math.abs(c) ** 5], [O.cabeca, Math.abs(c) ** 5]];
    for (const p of [base.clone().add(V(0, 0.0006, 0.0003)), base.clone().add(V(s * 0.4 * c * comp, 0.2 * comp - 0.0002, 0.0002 + 0.9 * comp))]) q.mais({ p, u: 0.1, v: 0.5, k: 0.45, w });
  }
  // (dos dois lados)
  for (let i = 0; i < n; i++) for (const [a, b, c] of [[0, 1, 2], [2, 1, 3]]) q.f.push(i * 2 + a, i * 2 + b, i * 2 + c, i * 2 + a, i * 2 + c, i * 2 + b);
  q.n = q.P.map(() => V(0, 0.3, 1).normalize());
  q.entra(m);
}

function orelha(m: Malha, fina: boolean, s: number): void {
  const [L, N] = fina ? [10, 30] : [6, 16];
  const C = V(s * 0.0722, 1.649, -0.013);
  const cima = V(s * 0.09, 0.98, -0.2).normalize();
  const tras = V(s * 0.36, 0, -0.93).normalize();
  const fora = V(s, 0, 0.38).normalize();
  const contorno = (t: number): [number, number] => {
    const [c, w] = [Math.cos(t), Math.sin(t)];
    return [0.0178 * c * (1 + 0.27 * w) + 0.0016 * w, 0.0318 * w - 0.001];
  };
  const perfil = (q: number, t: number) => {
    const [c, w] = [Math.cos(t), Math.sin(t)];
    const aberto = smoothstep(c, -0.95, -0.3);
    const lobo = 1 - smoothstep(-w, 0.55, 0.95);
    // beirada enrolada, a segunda dobra, a concha funda e a abinha da frente
    return 0.003 + (0.0068 * G(q - 0.87, 0.11) * (0.3 + 0.7 * aberto) - 0.0022 * G(q - 0.68, 0.09) * aberto + 0.0052 * G(q - 0.5, 0.11) * aberto - 0.0085 * G(q, 0.33)) * lerp(0.45, 1, lobo) + 0.0045 * G(q - 0.62, 0.2) * G(Math.atan2(w + 0.15, -c), 0.5) + 0.0045 * q * Math.max(0, c);
  };
  for (const costas of [0, 1]) grade(costas ? 3 : L, N, (i, j) => {
    const t = (j / N) * Math.PI * 2;
    const q = costas ? [1, 0.98, 0.86, 0.45][i] : i / L;
    const [a, b] = contorno(t);
    const h = costas ? [perfil(1, t), perfil(1, t) - 0.0028, perfil(1, t) - 0.0045, -0.009][i] : perfil(q, t);
    return { p: C.clone().addScaledVector(tras, a * q).addScaledVector(cima, b * q).addScaledVector(fora, h), u: 0.5 + a * 12, v: 0.5 + b * 10, w: [[O.cabeca, 1]], k: costas ? 0.8 : 0.55 + 0.45 * smoothstep(h, -0.003, 0.006) };
  }, 'pele', () => C.clone().addScaledVector(fora, costas ? 0.03 : -0.05), { fecha: true, solto: true }).entra(m);
}

/** A pele e o lado de fora dela, para o cabelo e a barba com volume. */
export function peleVirada(a: number, y: number): [THREE.Vector3, THREE.Vector3] {
  const Q = Math.min(y, TOPO - 0.0002);
  const p = pele(a, Q);
  const e = 0.003;
  const n = pele(a + 0.05, Q).sub(pele(a - 0.05, Q)).cross(pele(a, Math.min(TOPO - 0.0001, Q + e)).sub(pele(a, Q - e)));
  if (n.lengthSq() < 1e-13) n.set(0, 1, 0);
  if (n.dot(V(p.x, p.y - 1.665, p.z + 0.012)) < 0) n.negate();
  return [p, n.normalize()];
}
