import * as THREE from 'three';
import { OSSO as O } from './corpo';
import { FACE, X } from './esqueleto';
import { G, Modelo, V, clamp, entre, lerp, smoothstep, sup, type Pesos, type UV } from './quadros';

/**
 * A cabeça de quem joga, ponto por ponto: 24 colunas em volta e fileiras que seguem o que importa (queixo,
 * lábios, base e ponta do nariz, pálpebras, sobrancelha). O resto do rosto é pintado (pintaRosto.ts).
 */

/** Volta da cabeça em 24; metade tem 13 colunas (0 na frente, 12 na nuca). */
export const VOLTA = 24;
const MEIA = VOLTA / 2;
const FRENTE = 8;
/** Onde ficam as colunas de trás da orelha (graus). */
const TRAS = [116, 138, 159, 180];

/** Alto da cabeça: altura, meia largura, frente e fundo (a partir do eixo, em z = -0.006), em mm. */
const CRANIO = [
  [1580, 57, 80, 76], [1600, 62.5, 82, 84], [1620, 67, 84, 91], [1645, 71, 88, 97], [1670, 73.5, 94, 100], [1690, 75, 99, 101], [1710, 75.8, 100.5, 100.5],
  [1732, 73.6, 93.5, 96], [1750, 66, 81, 86], [1764, 53.5, 63.5, 71], [1773, 36, 42, 50], [1779, 0, 0, 0],
];
const EIXO = -0.006;
/** A pele no ângulo (0 na frente) e na altura, sem o rosto. */
export function cranio(a: number, y: number): THREE.Vector3 {
  const [rx, zf, zb] = entre(CRANIO, y * 1000);
  const cs = Math.cos(a);
  // a nuca entra no pescoço
  const nuca = cs < 0 ? -0.016 * cs * (1 - smoothstep(y, 1.565, 1.62)) : 0;
  return V((rx * sup(Math.sin(a), 2.2)) / 1000, y, EIXO + ((cs > 0 ? zf : zb) * sup(cs, 2.2)) / 1000 + nuca);
}
/** O mesmo, com o lado de fora (para cabelo e chapéu). */
export function peleVirada(a: number, y: number): [THREE.Vector3, THREE.Vector3] {
  const p = cranio(a, clamp(y, 1.55, 1.7788));
  const n = cranio(a + 0.04, p.y).sub(cranio(a - 0.04, p.y)).cross(cranio(a, Math.min(1.7788, p.y + 0.004)).sub(cranio(a, p.y - 0.004)));
  if (n.lengthSq() < 1e-14) n.set(0, 1, 0);
  if (n.dot(V(p.x, Math.max(0, p.y - 1.66), p.z + 0.006)) < 0) n.negate();
  return [p, n.normalize()];
}

/** Alturas do rosto das outras pessoas (barbas e cortes de cabelo) para as deste. */
const ALTURAS = [[1.4, 1.4235], [1.5195, 1.543], [1.58, 1.5925], [1.6035, 1.616], [1.6505, 1.664], [1.7, 1.707], [1.727, 1.7325], [1.778, 1.7785], [1.9, 1.9]];
export const remapa = (y: number): number => entre(ALTURAS, y)[0] + Math.max(0, y - 1.9);

type P3 = [x: number, y: number, z: number];
/** Metade do rosto, da coluna do meio até a da frente da orelha: x, altura acima de 1,50 m e z, em mm. */
const LINHAS: Record<string, P3[]> = {
  papo: [[0, 34, 66], [9, 34, 65.5], [17, 35.5, 63], [26, 39.5, 57], [35, 45.5, 47.5], [44, 52, 36], [51.5, 60, 23], [56.5, 70, 10], [58.5, 87, -6]],
  mandibula: [[0, 42.5, 87], [10, 42.5, 86.5], [19.5, 44, 83], [31, 47.5, 75.5], [42, 52.5, 63.5], [51.5, 59, 48], [59, 67.5, 32], [64, 79, 15.5], [65, 100, -1.5]],
  queixo: [[0, 56, 95.5], [10.5, 56, 94.5], [21, 57, 89], [33.5, 60.5, 79.5], [45, 65, 66.5], [55.5, 72, 50.5], [63.2, 81.5, 33], [67.4, 94, 15.5], [68, 113, -1.8]],
  covaDoQueixo: [[0, 73.5, 90.3], [10, 73.5, 90], [20, 74, 87], [31.5, 75.5, 79.5], [45, 80, 67], [56, 86.5, 50.6], [64.4, 94.5, 33], [68.6, 107, 15.2], [69.6, 123, -2]],
  labioBaixo: [[0, 80.8, 95.5], [9, 81.2, 94.6], [18, 83.8, 90], [28.5, 87.5, 81.5], [44.5, 91, 67.5], [55.5, 96.5, 51], [64, 104.5, 33], [68.4, 116.5, 15], [70, 133, -2]],
  bojoBaixo: [[0, 86.2, 99.8], [8.8, 86.6, 98.6], [17, 88.3, 93], [26.6, 90.2, 82.8], [44.3, 95.5, 68.5], [56, 101, 51.6], [64.8, 108.7, 33], [69, 121, 14.8], [70.4, 137.5, -2]],
  boca: [[0, 91.3, 96.3], [8.5, 91.6, 95.6], [17, 91.8, 91], [25.6, 92.2, 83.4], [44, 100, 69.5], [56.4, 105.4, 52.1], [65.4, 113, 33], [69.5, 125.2, 14.5], [70.8, 142, -2]],
  bojoCima: [[0, 96, 99.8], [7.5, 96.5, 99], [16, 95.6, 93.6], [26.3, 95.2, 83.6], [43.8, 104.5, 70.4], [56.7, 109.8, 52.5], [66, 117.8, 33], [70, 129.8, 14], [71, 146, -2.4]],
  labioCima: [[0, 100.2, 98], [5.6, 101.6, 98], [15.5, 98.6, 93.2], [27, 98.6, 84.6], [43.6, 109.2, 71.4], [57, 114.5, 53], [66.6, 123, 33], [70.4, 134.6, 13.5], [71.2, 150, -2.8]],
  baseDoNariz: [[0, 111.5, 100], [7.5, 112, 97.5], [17, 112.6, 91], [28.5, 111, 85.2], [43.4, 117, 74], [57.4, 121.5, 54.3], [67.2, 129.8, 33.3], [70.8, 140.3, 13], [71.5, 154, -3.2]],
  asa: [[0, 115.8, 111], [7, 116.4, 107], [18.6, 117.6, 93.5], [27, 119.6, 84.6], [43.2, 126, 76.6], [57.6, 129.4, 56], [67.8, 137, 33.5], [71.2, 146, 12.5], [71.7, 158.5, -3.6]],
  ponta: [[0, 123.6, 113.6], [7, 124.4, 108], [15.8, 125.8, 94], [26, 130, 82.6], [43, 135.4, 78], [57.8, 137, 57.2], [68.2, 144, 33.4], [71.5, 151.8, 12], [71.9, 163.5, -4]],
  osso: [[0, 141, 105.4], [6.6, 141, 100.4], [14, 142, 87], [25, 145.4, 81], [38.4, 146.2, 79], [55.4, 146.8, 61.4], [67.8, 151, 34.5], [71.8, 157.4, 11.6], [72.2, 168.5, -4.4]],
  palpebraBaixo: [[0, 155, 99.6], [6.2, 155, 94.6], [15.8, 158.4, 79.4], [26.6, 159.4, 81.2], [37.2, 159.6, 80.2], [48.8, 160.8, 68.6], [64.8, 160.8, 40.6], [72, 165.6, 11.4], [72.5, 175.4, -4.8]],
  olho: [[0, 163, 96.4], [6.2, 163, 91], [18.2, 162.6, 77], [0, 0, 0], [0, 0, 0], [45.8, 164.6, 73.2], [64, 167.8, 43], [72.2, 172.2, 11.4], [73, 181.4, -5]],
  palpebraCima: [[0, 170.4, 95], [6.6, 171, 90], [16.4, 168.6, 79], [26.2, 166.2, 82.2], [37, 167.2, 81.2], [48.4, 169.4, 69.4], [63.4, 174.8, 45.4], [72.4, 179, 12], [73.6, 187, -5]],
  dobra: [[0, 176.6, 96.2], [7.2, 177.4, 93], [16.8, 175, 86], [27, 172.6, 87], [38.6, 173, 84.8], [50, 175.4, 72], [63, 181.4, 48.4], [72.6, 185.6, 13.2], [74.2, 192, -5]],
  sobrancelha: [[0, 185, 97.6], [8, 185.4, 97.4], [17, 185.4, 96.4], [28, 184.4, 94.6], [39.6, 185, 89.4], [51.2, 185.6, 75], [62.6, 190.4, 52], [73, 194, 14.4], [74.8, 198, -5.4]],
  testa: [[0, 207, 95.6], [9, 207, 95.2], [18, 207, 93.6], [28.6, 207, 90], [40, 207.4, 82.6], [51.6, 208, 70.2], [62.4, 208.6, 51], [73.4, 210, 15], [75.8, 211, -6]],
};
type Linha = keyof typeof LINHAS;
const NOMES = Object.keys(LINHAS);
/** Fileiras de cima, já sem rosto. */
const ALTO = [1.7325, 1.754, 1.7705];

/** Onde cada ponto da cabeça cai na imagem: a frente e o rosto ficam com a maior parte. */
export function uDoAngulo(a: number): number {
  const t = Math.abs(a) / Math.PI;
  return 0.5 + Math.sign(a) * 0.5 * (t < 0.5 ? t * 1.36 : 0.68 + (t - 0.5) * 0.64);
}
const FAIXA_V = [[1.4, 0], [1.54, 0.13], [1.7, 0.76], [1.78, 1]];
export const vDaAltura = (y: number): number => entre(FAIXA_V, y)[0];
export const uvDaCabeca = (p: THREE.Vector3): UV => [uDoAngulo(Math.atan2(p.x, p.z + 0.004)), vDaAltura(p.y)];

export const OLHO = { x: FACE.olho[0], y: FACE.olho[1], z: FACE.olho[2], r: 0.0133 };

/** Ossos que mexem cada ponto do rosto e do pescoço. */
function pesa(p: THREE.Vector3, linha: string): Pesos {
  const lado = p.x < 0 ? 0 : 1;
  const M = Math.abs(p.x);
  const c1 = smoothstep(p.y, 1.42, 1.475);
  const c2 = smoothstep(p.y, 1.485, 1.548);
  const w: Pesos = [];
  const frente = p.z > 0.03;
  if (frente && (linha === 'sobrancelha' || linha === 'dobra')) w.push([X.sobrancelhaL + lado, (linha === 'dobra' ? 0.35 : 0.95) * G(M - 0.029, 0.021)]);
  if (frente) w.push([X.cantoL + lado, 0.95 * Math.exp(-(((M - 0.027) / 0.0125) ** 2) - ((p.y - 1.5935) / 0.013) ** 2)]);
  let q = 0;
  if (/papo|mandibula|queixo|covaDoQueixo|labioBaixo|bojoBaixo|bocaBaixo/i.test(linha) && linha !== 'bojoCima') q = (1 - smoothstep(M, 0.026, 0.062)) * (linha === 'papo' ? 0.6 : 1);
  const falta = Math.max(0, 1 - w.reduce((s, x) => s + x[1], 0));
  w.push([X.queixo, falta * q], [O.cabeca, falta * (1 - q) * c2], [X.pescoco, falta * (1 - q) * (c1 - c2)], [O.tronco, falta * (1 - q) * (1 - c1)]);
  return w;
}

/** Pescoço: altura da frente, do lado e de trás, meia largura, frente e fundo. */
const PESCOCO = [
  { y: [1.428, 1.462, 1.482], r: [0.0665, 0.05, 0.079], n: 'base' },
  { y: [1.478, 1.505, 1.53], r: [0.0585, 0.0415, 0.0735], n: 'meio' },
];

export interface Cabeca {
  /** A fileira de baixo do pescoço, para emendar no tronco. */
  base: number[];
}

export function montaCabeca(m: Modelo, op: { brinco?: boolean } = {}): Cabeca {
  const fileiras: number[][] = [];
  const nomes: string[] = [];
  const volta = (nome: string, meia: (c: number) => THREE.Vector3, k = (_c: number) => 1): number[] => {
    const l: number[] = [];
    for (let j = 0; j < VOLTA; j++) {
      const c = Math.abs(j - MEIA);
      const p = meia(c);
      if (j < MEIA) p.x = -p.x;
      l.push(m.ponto(p, pesa(p, nome), k(c)));
    }
    l.push(l[0]);
    fileiras.push(l);
    nomes.push(nome);
    return l;
  };
  // (as colunas vão da nuca, por x negativo, até a frente e de volta à nuca)
  for (const q of PESCOCO) {
    volta(q.n, (c) => {
      const a = (c / MEIA) * Math.PI;
      const cs = Math.cos(a);
      const y = cs > 0 ? lerp(q.y[1], q.y[0], cs ** 1.3) : lerp(q.y[1], q.y[2], -cs);
      return V(q.r[0] * sup(Math.sin(a), 2.1), y, -0.012 + (cs > 0 ? q.r[1] + 0.012 : q.r[2] - 0.012) * sup(cs, 2.1));
    }, () => 0.94);
  }
  NOMES.forEach((n, i) => {
    const l = LINHAS[n as Linha];
    volta(n, (c) => {
      if (c <= FRENTE) return V(l[c][0] / 1000, 1.5 + l[c][1] / 1000, l[c][2] / 1000);
      const t = (i + 0.4) / NOMES.length;
      const atras = lerp(1.574, 1.712, t);
      const y = lerp(1.5 + l[FRENTE][1] / 1000, atras, [0.45, 0.85, 1, 1][c - FRENTE - 1]);
      return cranio(THREE.MathUtils.degToRad(TRAS[c - FRENTE - 1]), y);
    }, () => (n === 'papo' ? 0.86 : 1));
  });
  for (const y of ALTO) volta('alto', (c) => cranio((c <= 6 ? c * 12.6 : 75.6 + (c - 6) * 17.4) * (Math.PI / 180), y));
  const polo = m.ponto(V(0, 1.7788, -0.012), [[O.cabeca, 1]]);
  fileiras.push(Array(VOLTA + 1).fill(polo));
  nomes.push('polo');

  const em = (n: string) => nomes.indexOf(n);
  const [B, E0, E1, E2] = [em('boca'), em('palpebraBaixo'), em('olho'), em('palpebraCima')];
  // a boca abre: a linha dela tem um ponto do lábio de baixo e outro do de cima
  const debaixo = [...fileiras[B]];
  for (let j = MEIA - 2; j <= MEIA + 2; j++) debaixo[j] = m.ponto(m.p[fileiras[B][j]].clone(), pesa(m.p[fileiras[B][j]], 'bocaBaixo'));
  const uv = (id: number, j: number): UV => {
    const q = uvDaCabeca(m.p[id]);
    if (j === 0) q[0] = 0;
    else if (j === VOLTA) q[0] = 1;
    return q;
  };
  const noOlho = (j: number) => [2, 3, 4].includes(j < MEIA ? MEIA - 1 - j : j - MEIA);
  for (let i = 0; i + 1 < fileiras.length; i++) for (let j = 0; j < VOLTA; j++) {
    if ((i === E0 || i === E1) && noOlho(j)) continue;
    const a = i + 1 === B ? debaixo : fileiras[i + 1];
    const l = fileiras[i];
    if (i + 2 === fileiras.length) {
      m.face([l[j], l[j + 1], polo], [uv(l[j], j), uv(l[j + 1], j + 1), [(uv(l[j], j)[0] + uv(l[j + 1], j + 1)[0]) / 2, 1]], 'cabeca');
      continue;
    }
    m.face([l[j], l[j + 1], a[j + 1], a[j]], [uv(l[j], j), uv(l[j + 1], j + 1), uv(a[j + 1], j + 1), uv(a[j], j)], 'cabeca');
  }
  // dentro da boca
  {
    const cima = fileiras[B].slice(MEIA - 3, MEIA + 4);
    const baixo = debaixo.slice(MEIA - 3, MEIA + 4);
    const dentro = (id: number, dy: number) => {
      const p = m.p[id].clone();
      p.set(p.x * 0.86, p.y + dy, p.z - 0.017);
      return p;
    };
    const fc = cima.map((id) => m.ponto(dentro(id, 0.0015), [[O.cabeca, 1]], 0.55));
    const fb = baixo.map((id) => m.ponto(dentro(id, -0.0015), [[X.queixo, 1]], 0.55));
    // (dentes e escuro: cores do canto da imagem dos olhos)
    m.rede([fc, cima], () => [0.93, 0.05], 'olho', { g: 1 });
    const dentes = [-0.0055, -0.0004].map((dy) => cima.slice(1, 6).map((id) => m.ponto(m.p[id].clone().multiply(V(0.88, 1, 1)).add(V(0, dy, -0.0062)), [[O.cabeca, 1]])));
    m.rede(dentes, () => [0.93, 0.8], 'olho', { g: 5 });
    m.rede([baixo, fb], () => [0.93, 0.05], 'olho', { g: 1 });
    m.rede([fb, fc], () => [0.93, 0.05], 'olho', { g: 1 });
  }
  // olhos: seis pontos na abertura, uma beiradinha para dentro e o globo
  for (const s of [-1, 1]) {
    const c = (n: number) => MEIA + s * n;
    const lado = s < 0 ? 0 : 1;
    const [b, o, t] = [fileiras[E0], fileiras[E1], fileiras[E2]];
    const canto = [o[c(2)], o[c(5)]];
    for (const [q, fora] of [[2, 3], [5, 4]]) for (const l of [b, t]) {
      // (os quatro cantinhos em volta da abertura)
      const tri = [l[c(q)], l[c(fora)], o[c(q)]];
      const [A, D, C] = tri.map((id) => m.p[id]);
      const n = D.clone().sub(A).cross(C.clone().sub(A));
      if (n.z < 0) tri.reverse();
      m.face(tri, tri.map((id) => uvDaCabeca(m.p[id])), 'cabeca');
    }
    const cima = X.cimaL + lado;
    const baixo = X.baixoL + lado;
    for (const n of [3, 4]) (m.w[t[c(n)]] = [[cima, 1]]), (m.w[b[c(n)]] = [[baixo, 1]]);
    const anel = [canto[0], b[c(3)], b[c(4)], canto[1], t[c(4)], t[c(3)]];
    if (s < 0) anel.reverse();
    const meio = V(s * OLHO.x, OLHO.y, OLHO.z);
    const dentro = anel.map((id) => {
      const p = m.p[id].clone();
      const d = p.clone().sub(meio);
      return m.ponto(p.add(V(-d.x * 0.03, -d.y * 0.1, -0.0042)), m.w[id], 0.5);
    });
    anel.push(anel[0]), dentro.push(dentro[0]);
    m.rede([anel, dentro], (_i, j) => uvDaCabeca(m.p[anel[j]]), 'cabeca', { g: 2 });
    // o globo: só a calota da frente
    const [L, N] = [4, 6];
    const g: number[][] = [];
    for (let i = 0; i <= L; i++) g.push(Array.from({ length: N + 1 }, (_, j) => {
      const [h, q] = [((j / N) * 2 - 1) * 1.3, ((i / L) * 2 - 1) * 0.72];
      return m.ponto(V(Math.sin(h) * Math.cos(q), Math.sin(q), Math.cos(h) * Math.cos(q)).multiplyScalar(OLHO.r).add(meio), [[X.olhoL + lado, 1]]);
    }));
    m.rede(g, (i, j) => [0.42 + (m.p[g[i][j]].x - meio.x) * 31, 0.5 + (m.p[g[i][j]].y - meio.y) * 38], 'olho', { g: 3 });
  }
  for (const s of [-1, 1]) orelha(m, s);
  if (op.brinco) {
    // pedrinha quadrada na orelha
    const c = V(0.0812, 1.6395, -0.0085);
    const w: Pesos = [[O.cabeca, 1]];
    const l = [[0, 1], [1, 0], [0, -1], [-1, 0], [0, 1]].map(([a, b], i) => (i < 4 ? m.ponto(c.clone().add(V(0.0005, a * 0.0046, b * 0.0046)), w) : 0));
    l[4] = l[0];
    const t = m.ponto(c.clone().add(V(0.0042, 0, 0)), w, 1.3);
    for (let i = 0; i < 4; i++) m.face([l[i + 1], l[i], t], [[0.95, 0.95], [0.95, 0.95], [0.95, 0.95]], 'metal', 10 + i);
  }
  return { base: fileiras[0] };
}

/** Orelha: contorno (z, altura acima de 1,60 m) em mm, da frente de cima, por trás, até a frente de baixo. */
const CONTORNO: [number, number][] = [[3, 79], [-7, 90], [-19, 86], [-24, 71], [-20, 52], [-11, 35], [-2, 33], [2, 50]];
/** Onde (z, altura acima de 1,60 m), em mm, cai no quadro do solado. */
export const naOrelha = (z: number, y: number): UV => [0.55 + ((z + 26) / 32) * 0.4, (y - 30) / 64];
function orelha(m: Modelo, s: number): void {
  const w: Pesos = [[O.cabeca, 1]];
  const [cz, cy] = [-9, 62];
  const n = CONTORNO.length;
  const volta = (q: number, x: (tras: number, i: number) => number, k: number) => {
    const l = CONTORNO.map(([z, y], i) => {
      const tras = clamp((4 - z) / 26, 0, 1);
      return m.ponto(V((s * x(tras, i)) / 1000, 1.6 + (cy + (y - cy) * q) / 1000, (cz + (z - cz) * q) / 1000), w, k);
    });
    l.push(l[0]);
    return l;
  };
  const l = [volta(0.86, () => 68, 0.75), volta(1, (t) => 75 + 12 * t, 1), volta(0.8, (t) => 76.5 + 12.5 * t, 1), volta(0.6, (t) => 72.5 + 9 * t, 0.72)];
  const meio = m.ponto(V((s * 72) / 1000, 1.6 + (cy - 3) / 1000, (cz + 2) / 1000), w, 0.55);
  // (o desenho da orelha mora num canto do quadro do solado)
  const uv = (id: number): UV => naOrelha(m.p[id].z * 1000, m.p[id].y * 1000 - 1600);
  l.push(Array(n + 1).fill(meio));
  m.rede(l, (i, j) => uv(l[i][j]), 'sola', { g: 4, vira: s > 0 });
}
