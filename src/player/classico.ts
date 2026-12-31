import * as THREE from 'three';
import { FAIXA, JUNTA as J, OSSO as O, PESCOCO_FINO, cabeleira, chapeu, montaCom, sobreA, Malha, type Forma, type Regiao } from './corpo';
import { X, dedos, eixos, junta, ossoDoDedo } from './esqueleto';
import { bone } from './bone';
import { encorpa } from './massa';
import { VOLTA, montaCabeca, peleVirada, remapa, uvDaCabeca, vDaAltura } from './rosto';
import { G, Modelo, V, clamp, entre, lerp, smoothstep, sup, type Pesos, type UV } from './quadros';

/**
 * O corpo de quem joga, no estilo dos jogos de PlayStation 2: uns quatro mil triângulos, quadrados
 * limpos que seguem o corpo (a manga nasce do furo da camisa, as pernas nascem do quadril), roupa larga e
 * sombra pintada na imagem. A pose de montar é em pé, braços para baixo, igual à das outras pessoas.
 */

const MEIA = VOLTA / 2;
/** Pedaços do quadro da pele: braço, mão, perna com o pé. */
export const PELE = { braco: [0, 1 / 3], mao: [1 / 3, 2 / 3], perna: [2 / 3, 1] } as const;
const naPele = (q: keyof typeof PELE, u: number, v: number): UV => [lerp(PELE[q][0] + 0.012, PELE[q][1] - 0.012, clamp(u, 0, 1)), v];
const faixa = (r: 'tronco' | 'baixo', y: number) => clamp((y - FAIXA[r][0]) / (FAIXA[r][1] - FAIXA[r][0]), 0, 1);
/** Ponto de um anel de pé: ângulo 0 na frente, crescendo para x positivo. */
const oval = (a: number, rx: number, zf: number, zb: number, y: number, e = 2.4) => V(rx * sup(Math.sin(a), e), y, (Math.cos(a) > 0 ? zf : zb) * sup(Math.cos(a), e));

// ------------------------------------------------------------------ tronco

/** Altura, meia largura, frente e fundo. */
const CAMISA = [[0.885, 0.183, 0.138, 0.137], [0.935, 0.178, 0.131, 0.128], [1.0, 0.171, 0.124, 0.117], [1.08, 0.169, 0.123, 0.113], [1.165, 0.176, 0.128, 0.118], [1.245, 0.184, 0.135, 0.124], [1.315, 0.181, 0.13, 0.123], [1.38, 0.17, 0.11, 0.114]];
const NU = [[0.9, 0.16, 0.11, 0.115], [0.93, 0.156, 0.107, 0.11], [1.0, 0.148, 0.103, 0.101], [1.08, 0.148, 0.102, 0.095], [1.165, 0.159, 0.108, 0.101], [1.245, 0.174, 0.12, 0.111], [1.315, 0.177, 0.12, 0.117], [1.38, 0.168, 0.1, 0.11]];
/** Colunas do furo do braço (a partir da frente). */
const FURO = [5, 7];

export interface Tronco {
  /** O furo de cada braço: dez pontos, do alto, pela frente, até a axila e de volta por trás. */
  furos: [number[], number[]];
  /** Volta por onde a corrente passa, da nuca à frente e de volta. */
  colar: number[];
}
export function tronco(m: Modelo, corpo: 'camisa' | 'regata' | 'nu', gola: number[], solta = 0): Tronco {
  const T = corpo === 'camisa' ? CAMISA : NU;
  const pano = corpo !== 'nu';
  const l: number[][] = [];
  const pesa = (p: THREE.Vector3): Pesos => {
    // o ombro acompanha um pouco o braço
    const b = 0.3 * smoothstep(Math.abs(p.x), 0.13, 0.19) * smoothstep(p.y, 1.2, 1.3);
    const q = 1 - smoothstep(p.y, 0.88, 1.06);
    return b > 0.01 ? [[O.tronco, 1 - b], [p.x < 0 ? O.bracoL : O.bracoR, b]] : [[O.tronco, 1 - q], [O.quadril, q]];
  };
  const volta = (f: (a: number, c: number) => THREE.Vector3, k: (c: number) => number = () => 1) => {
    const q: number[] = [];
    for (let j = 0; j < VOLTA; j++) {
      const c = Math.abs(j - MEIA);
      const p = f((c / MEIA) * Math.PI, c);
      if (j < MEIA) p.x = -p.x;
      q.push(m.ponto(p, pesa(p), k(c)));
    }
    q.push(q[0]);
    l.push(q);
  };
  const barra = corpo === 'camisa' ? 0 : corpo === 'regata' ? 0.006 : 0;
  if (pano) volta((a) => oval(a, T[0][1] * 0.93, T[0][2] * 0.91, T[0][3] * 0.91, T[0][0] + 0.03), () => 0.45);
  T.forEach(([y, rx, zf, zb], i) => volta((a) => {
    const g = corpo === 'regata' ? 0.006 + (i < 2 ? solta : 0) : 0;
    const p = oval(a, rx + g, zf + g, zb + g, y);
    // a barra da camisa cai um pouco na frente e atrás
    if (i === 0) p.y -= barra + (pano ? 0.006 * Math.abs(Math.cos(a)) : 0);
    // peito e costas
    if (corpo !== 'camisa') p.z += 0.006 * G(p.y - 1.27, 0.05) * G(Math.abs(p.x) - 0.07, 0.05) * Math.sign(Math.cos(a)) - 0.008 * G(p.x, 0.03) * smoothstep(p.y, 1.0, 1.1) * (Math.cos(a) < 0 ? -1 : 0.4);
    return p;
  }));
  // alto do ombro: a fileira sobe pela frente, passa em cima do braço e volta por trás
  const ombro = (c: number): THREE.Vector3 => {
    const P: [number, number, number][] = [[0, 1.408, 0.098], [0.036, 1.411, 0.096], [0.073, 1.417, 0.088], [0.107, 1.423, 0.073], [0.137, 1.429, 0.05], [0.157, 1.434, 0.024], [0.163, 1.4375, -0.006], [0.157, 1.4355, -0.036], [0.136, 1.434, -0.063], [0.106, 1.432, -0.085], [0.072, 1.43, -0.1], [0.036, 1.429, -0.106], [0, 1.4285, -0.107]];
    return V(...P[c]);
  };
  volta((_a, c) => ombro(c));
  const pescoco = (c: number): THREE.Vector3 => m.p[gola[MEIA + c]].clone();
  volta((_a, c) => {
    const [p, q] = [ombro(c), pescoco(c)];
    const r = p.lerp(q, 0.5);
    r.y -= 0.004 * Math.sin((c / MEIA) * Math.PI);
    return r;
  });
  const fim = l.length - 1;
  let colar = gola;
  if (corpo === 'nu' || corpo === 'regata') l.push(gola);
  else {
    // a pele do peito, por dentro da gola
    const fila = gola.slice(0, VOLTA).map((id) => {
      const p = m.p[id];
      return m.ponto(V(p.x * 1.12, p.y - 0.03 - 0.03 * smoothstep(p.z, 0, 0.05), p.z + (p.z > 0 ? 0.014 : -0.004)), [[O.tronco, 1]], 0.85);
    });
    fila.push(fila[0]);
    m.rede([fila, gola], (i, j) => [uvDaCabeca(m.p[(i ? gola : fila)[j]])[0], i ? vDaAltura(m.p[gola[j]].y) : 0], 'cabeca');
    // gola: uma tira em volta do pescoço, um pouco em V na frente
    const larga = (c: number, fora: number, sobe: number) => {
      const p = pescoco(c);
      const f = Math.max(0, 1 - c / 3.2);
      p.x *= 1.1 + fora;
      p.z = (p.z + 0.012) * (1.13 + fora) - 0.012;
      p.y += sobe - 0.004 - 0.018 * f;
      p.z += 0.012 * f;
      return p;
    };
    volta((_a, c) => larga(c, 0.07, 0));
    colar = l[l.length - 1];
    volta((_a, c) => larga(c, 0.015, 0.0125));
    volta((_a, c) => larga(c, -0.06, 0.004), () => 0.5);
    volta((_a, c) => larga(c, -0.07, -0.03), () => 0.4);
  }
  const furo = (i: number, j: number) => {
    const c = j < MEIA ? MEIA - 1 - j : j - MEIA;
    const y0 = l.length - (corpo === 'camisa' ? 7 : 4) - 2;
    return c >= FURO[0] && c < FURO[1] && i >= y0 && i < y0 + 3;
  };
  const uvT = (i: number, j: number): UV => [j / VOLTA, faixa('tronco', m.p[l[i][j]].y)];
  const ate = corpo === 'camisa' ? fim + 1 : l.length - 1;
  m.rede(l.slice(0, ate + 1), uvT, 'tronco', { pula: furo });
  if (corpo === 'camisa') m.rede(l.slice(fim + 1), (i, j) => [j / VOLTA, i === 0 ? 0.88 : 0.97], 'manga', { g: 1 });
  const y0 = l.length - (corpo === 'camisa' ? 7 : 4) - 2;
  const furos = [-1, 1].map((s) => {
    const e = (i: number, c: number) => l[y0 + i][MEIA + s * c];
    return [e(3, 6), e(3, 5), e(2, 5), e(1, 5), e(0, 5), e(0, 6), e(0, 7), e(1, 7), e(2, 7), e(3, 7)];
  }) as [number[], number[]];
  return { furos, colar };
}

// ------------------------------------------------------------------ braço

/** Anel do braço: meio (x, y, z), quanto já virou para baixo (graus), raio para fora e raio na profundidade. */
type Corte = [x: number, y: number, z: number, g: number, r: number, rz: number];
const MANGA: Corte[] = [[0.1955, 1.333, -0.003, 62, 0.065, 0.064], [0.2025, 1.277, -0.001, 84, 0.0605, 0.066], [0.2035, 1.215, 0.001, 90, 0.0615, 0.068], [0.204, 1.152, 0.002, 90, 0.0645, 0.071]];
const BRACO: Corte[] = [[0.1935, 1.337, -0.004, 62, 0.0535, 0.0555], [0.1985, 1.283, -0.002, 84, 0.0465, 0.0535], [0.2, 1.22, 0.001, 90, 0.0445, 0.052]];
const ABAIXO: Corte[] = [[0.2005, 1.165, 0.001, 90, 0.042, 0.048], [0.2, 1.128, -0.001, 90, 0.0395, 0.0445], [0.2, 1.1, -0.002, 90, 0.04, 0.0445], [0.2008, 1.068, 0, 90, 0.0425, 0.046], [0.2015, 1.02, 0.003, 90, 0.042, 0.0465], [0.2012, 0.96, 0.006, 90, 0.0355, 0.041], [0.201, 0.905, 0.01, 90, 0.0275, 0.0335], [0.201, 0.873, 0.012, 90, 0.0245, 0.0305]];
/** Volta do braço (a mesma ordem do furo): 0 é por cima e por fora, 90 é a frente. */
const EM_VOLTA = [0, 36, 72, 108, 144, 180, 216, 252, 288, 324].map((g) => (g * Math.PI) / 180);

function anel(c: Corte, s: number, q: number): THREE.Vector3 {
  const t = (c[3] * Math.PI) / 180;
  const [a, b] = [Math.cos(EM_VOLTA[q]), Math.sin(EM_VOLTA[q])];
  return V(s * (c[0] + a * c[4] * Math.sin(t)), c[1] + a * c[4] * Math.cos(t), c[2] + b * c[5]);
}
const pesaBraco = (p: THREE.Vector3, s: number): Pesos => {
  const [b, a] = s < 0 ? [O.bracoL, O.antebracoL] : [O.bracoR, O.antebracoR];
  if (p.y > 1.2) {
    // perto do furo ainda é o tronco; o lado de fora vira braço antes da axila
    const d = clamp((Math.abs(p.x) - 0.158) / 0.055, 0, 1) * 0.55 + clamp((1.4 - p.y) / 0.12, 0, 1) * 0.6;
    const t = clamp(d, 0.3, 1);
    return t < 1 ? [[O.tronco, 1 - t], [b, t]] : [[b, 1]];
  }
  const t = 1 - smoothstep(p.y, 1.07, 1.14);
  return t > 0 && t < 1 ? [[b, 1 - t], [a, t]] : [[t ? a : b, 1]];
};
export function braco(m: Modelo, s: number, furo: number[], manga: boolean, simples = false): void {
  const N = EM_VOLTA.length;
  const fila = (f: (q: number) => THREE.Vector3, k = 1): number[] => {
    const l = EM_VOLTA.map((_, q) => {
      const p = f(q);
      return m.ponto(p, pesaBraco(p, s), k);
    });
    return [...l, l[0]];
  };
  const do_ = (C: Corte[]) => {
    // entre o furo e o braço, com o músculo do ombro arredondado por cima
    const l = [[...furo, furo[0]]];
    l.push(fila((q) => {
      const p = m.p[furo[q]].clone().lerp(anel(C[0], s, q), 0.5);
      const c = Math.max(0, Math.cos(EM_VOLTA[q]));
      p.x += s * 0.012 * c;
      p.y += 0.011 * c;
      p.z += Math.sin(EM_VOLTA[q]) * 0.006;
      return p;
    }));
    for (const c of C) l.push(fila((q) => anel(c, s, q)));
    return l;
  };
  const uvM = (l: number[][], y0: number, y1: number) => (i: number, j: number): UV => [j / N, i <= 1 ? 0.06 * i : clamp(lerp(0.12, 1, (y0 - (m.p[l[i][0]].y + m.p[l[i][5]].y) / 2) / (y0 - y1)), 0, 1)];
  // (do ombro para baixo a volta fica ao contrário: vira a face no lado direito)
  const vira = s < 0;
  if (manga) {
    const l = do_(MANGA);
    const c = MANGA[MANGA.length - 1];
    l.push(fila((q) => anel([c[0], c[1] + 0.035, c[2], 90, c[4] * 0.87, c[5] * 0.87], s, q), 0.4));
    l.push(fila((q) => anel([c[0], c[1] + 0.1, c[2], 90, c[4] * 0.8, c[5] * 0.8], s, q), 0.25));
    const uv = uvM(l, 1.335, 1.152);
    m.rede(l, (i, j) => (i > l.length - 3 ? [j / N, 0.6] : uv(i, j)), 'manga', { vira });
  }
  const pele = manga ? [fila((q) => anel([0.201, 1.205, 0.001, 90, 0.043, 0.049], s, q), 0.55)] : do_(BRACO);
  for (const c of ABAIXO) pele.push(fila((q) => {
    const p = anel(c, s, q);
    // a ponta do cotovelo e o volume do antebraço
    p.z -= 0.005 * G(c[1] - 1.1, 0.02) * Math.max(0, -Math.sin(EM_VOLTA[q]));
    return p;
  }));
  const uvB = (i: number, j: number): UV => {
    const y = pele[i].reduce((t, id, n) => (n < N ? t + m.p[id].y / N : t), 0);
    // vai e volta: a emenda não aparece (0 por dentro, 1 por fora)
    return naPele('braco', 1 - Math.abs((2 * j) / N - 1) === 0 ? 0 : Math.abs((2 * j) / N - 1), clamp((y - 0.87) / (1.43 - 0.87), 0, 1));
  };
  m.rede(pele, uvB, 'pele', { vira });
  mao(m, s, pele[pele.length - 1], simples);
}

/** Mão: palma em quatro cortes, quatro dedos de quatro lados e o polegar. `simples`: os quatro dedos juntos. */
function mao(m: Modelo, s: number, punho: number[], simples: boolean): void {
  const L = s < 0 ? 0 : 1;
  const mo = X.maoL + L;
  const an = X.torceL + L;
  const x0 = 0.201;
  const N = EM_VOLTA.length;
  const l = [punho];
  // altura, meia grossura, meia largura, meio em z
  for (const [y, g, w, z] of [[0.852, 0.0205, 0.0315, 0.0125], [0.83, 0.0185, 0.0385, 0.0145], [0.808, 0.0155, 0.0415, 0.0135], [0.79, 0.0118, 0.0405, 0.0125]]) {
    const q = EM_VOLTA.map((a) => {
      const p = V(s * (x0 + sup(Math.cos(a), 2.7) * g), y + (y < 0.8 ? 0.006 * Math.abs(Math.sin(a)) * -Math.sign(Math.sin(a)) : 0), z + sup(Math.sin(a), 2.7) * w);
      return m.ponto(p, y > 0.84 ? [[mo, 0.8], [an, 0.2]] : [[mo, 1]]);
    });
    l.push([...q, q[0]]);
  }
  const uv = (i: number, j: number): UV => naPele('mao', 0.08 + 0.84 * Math.abs((2 * j) / N - 1), lerp(1, 0.5, i / 4));
  m.rede(l, uv, 'pele', { vira: s < 0 });
  // embaixo da palma, entre os dedos (ou a ponta dos dedos juntos)
  if (simples) {
    const d = [l[l.length - 1]];
    for (const [y, g, w, z, dx] of [[0.763, 0.0118, 0.0375, 0.0115, 0.003], [0.734, 0.0102, 0.0335, 0.0095, 0.011], [0.71, 0.0072, 0.025, 0.0075, 0.02]]) {
      const q = EM_VOLTA.map((a) => m.ponto(V(s * (x0 - dx + sup(Math.cos(a), 2.7) * g), y, z + sup(Math.sin(a), 2.7) * w), [[mo, 1]]));
      d.push([...q, q[0]]);
    }
    m.rede(d, (i, j) => naPele('mao', 0.1225 + 0.32 * (1 - Math.sin(EM_VOLTA[j % N])), lerp(0.46, 0.05, i / 3)), 'pele', { vira: s < 0 });
    l.push(d[3]);
  }
  const f = l[l.length - 1];
  const tampa = [[f[2], f[3]], [f[1], f[4]], [f[0], f[5]], [f[9], f[6]], [f[8], f[7]]];
  m.rede(tampa, () => naPele('mao', 0.5, simples ? 0.05 : 0.5), 'pele', { vira: s > 0 });
  dedos(s).forEach((d, n) => {
    if (simples && n < 4) return;
    const { D, eixo, F } = eixos(d);
    const pol = n === 4;
    const R = pol ? [1.35, 1.12, 1, 0.82] : [1.02, 1.05, 0.98, 0.8];
    const cortes = [0, 1, 2].map((k) => junta(d, k));
    const g = cortes.map(([, a], k) => a + d.solta[k]);
    const ponta = cortes[2][0].clone().addScaledVector(D, Math.cos(g[2]) * 0.25 * d.comp).addScaledVector(F, Math.sin(g[2]) * 0.25 * d.comp);
    const meios = [cortes[0][0].clone().addScaledVector(D, pol ? -0.03 : -0.008), cortes[1][0], cortes[2][0], ponta];
    const giro = [g[0], (g[0] + g[1]) / 2, (g[1] + g[2]) / 2, g[2]];
    const fila = meios.map((c, i) => {
      const nn = F.clone().multiplyScalar(Math.cos(giro[i])).addScaledVector(D, -Math.sin(giro[i]));
      const w: Pesos = i === 0 ? [[mo, 0.6], [ossoDoDedo(L as 0 | 1, n, 0), 0.4]] : i === 3 ? [[ossoDoDedo(L as 0 | 1, n, 2), 1]] : [[ossoDoDedo(L as 0 | 1, n, i - 1), 0.5], [ossoDoDedo(L as 0 | 1, n, i), 0.5]];
      const q = [[1, 0.75], [-1, 0.75], [-1, -0.8], [1, -0.8]].map(([a, b]) => m.ponto(c.clone().addScaledVector(eixo, a * d.r * R[i] * 0.82).addScaledVector(nn, b * d.r * R[i]), w));
      return [...q, q[0]];
    });
    const uvD = (i: number, j: number): UV => naPele('mao', 0.1 + ((n + (j === 2 || j === 3 ? 0.75 : 0.25)) / 5) * 0.8, lerp(0.42, 0.04, i / 3));
    m.rede(fila, uvD, 'pele', { vira: true, g: 10 + n });
    const t = fila[3];
    m.face([t[0], t[1], t[2], t[3]], Array(4).fill(naPele('mao', 0.1 + ((n + 0.5) / 5) * 0.8, 0.03)) as UV[], 'pele', 10 + n);
  });
}

// ------------------------------------------------------------------ quadril e pernas

const LADOS = 16;
/** Altura, meia largura, meia profundidade, meio em x, meio em z. */
const LARGA = [[0.735, 0.0935, 0.113, 0.0955, 0], [0.655, 0.0945, 0.112, 0.098, 0], [0.57, 0.096, 0.111, 0.1, 0.002], [0.505, 0.0975, 0.112, 0.102, 0.003], [0.455, 0.1, 0.1135, 0.1035, 0.001], [0.4, 0.103, 0.116, 0.1055, -0.001]];
const COMPRIDA = [[0.735, 0.0925, 0.112, 0.0945, 0], [0.64, 0.0905, 0.107, 0.095, 0], [0.545, 0.0865, 0.1, 0.095, 0.003], [0.47, 0.084, 0.0965, 0.095, 0.004], [0.4, 0.083, 0.0945, 0.095, 0], [0.28, 0.081, 0.093, 0.095, -0.004], [0.16, 0.0805, 0.0945, 0.0955, -0.003], [0.085, 0.084, 0.1, 0.096, 0.001], [0.03, 0.082, 0.102, 0.096, 0.004]];
/** Bermuda curta e justa. */
const CURTA = [[0.735, 0.0915, 0.109, 0.0945, 0], [0.7, 0.0905, 0.1065, 0.0955, 0], [0.655, 0.0915, 0.107, 0.0965, 0]];
export function quadril(m: Modelo, calca: boolean, cos: boolean, curta = false): void {
  const l: number[][] = [];
  const volta = (y: number, rx: number, zf: number, zb: number, k = 1) => {
    const q: number[] = [];
    for (let j = 0; j < VOLTA; j++) {
      const c = Math.abs(j - MEIA);
      const p = oval((c / MEIA) * Math.PI, rx, zf, zb, y);
      if (j < MEIA) p.x = -p.x;
      const pc = c === 0 || c === MEIA ? 0 : 0.9 * (1 - smoothstep(y, 0.765, 0.925));
      q.push(m.ponto(p, pc > 0.01 ? [[O.quadril, 1 - pc], [p.x < 0 ? O.coxaL : O.coxaR, pc]] : [[O.quadril, 1]], k));
    }
    q.push(q[0]);
    l.push(q);
  };
  // (debaixo da camisa o cós aperta; sem camisa ele aparece, com a beirada para dentro)
  volta(0.805, 0.183, 0.117, 0.128);
  volta(0.86, 0.178, 0.12, 0.128);
  volta(0.915, cos ? 0.1685 : 0.163, 0.117, cos ? 0.121 : 0.12);
  volta(0.955, cos ? 0.1605 : 0.152, cos ? 0.113 : 0.108, cos ? 0.116 : 0.108);
  if (cos) volta(0.95, 0.142, 0.095, 0.098, 0.5);
  m.rede(l, (i, j) => [j / VOLTA, faixa('baixo', m.p[l[i][j]].y + (i === 4 ? 0.02 : 0))], 'baixo');
  // o gancho: três pontos que as duas pernas dividem
  const meio = [[0.767, 0.062], [0.75, 0], [0.765, -0.066]].map(([y, z]) => m.ponto(V(0, y, z), [[O.quadril, 1]], 0.7));
  const P = calca ? COMPRIDA : curta ? CURTA : LARGA;
  for (const s of [-1, 1]) {
    const [cx, ca] = s < 0 ? [O.coxaL, O.canelaL] : [O.coxaR, O.canelaR];
    const topo = [...Array.from({ length: MEIA + 1 }, (_, c) => l[0][MEIA + s * c]), meio[2], meio[1], meio[0]];
    topo.push(topo[0]);
    const f = [topo];
    const volta = (c: number[], k: number, aperta = 1, sobe = 0) => {
      const [y, rx, rz, x0, z0] = c;
      const q = Array.from({ length: LADOS }, (_, j) => {
        const a = ((j / LADOS) * 360 - 45) * (Math.PI / 180);
        const p = V(x0 + rx * aperta * sup(Math.sin(a), 2.5), y + sobe, z0 + rz * aperta * sup(Math.cos(a), 2.5));
        // a boca da calça quebra em cima do pé
        if (calca && y < 0.05) p.y += 0.03 * smoothstep(p.z, 0.0, 0.09);
        p.x *= s;
        const t = 1 - smoothstep(y, 0.425, 0.525);
        const h = y > 0.7 ? 0.12 : 0;
        return m.ponto(p, h ? [[O.quadril, h], [cx, 1 - h]] : t > 0.01 && t < 0.99 ? [[cx, 1 - t], [ca, t]] : [[t > 0.5 ? ca : cx, 1]], k);
      });
      f.push([...q, q[0]]);
    };
    for (const c of P) volta(c, 1);
    volta(P[P.length - 1], 0.4, 0.92, 0.04);
    volta(P[P.length - 1], 0.25, 0.86, 0.15);
    const ys = f.map((q) => m.p[q[6]].y);
    const uvP = (i: number, j: number): UV => {
      const y = i === 0 ? m.p[f[0][j]].y : ys[i];
      // por fora acompanha o quadril; por dentro vai até a costura e volta do outro lado
      const c = j <= 12 ? j / 24 : j === 16 ? 0 : 0;
      const u = 0.5 + s * c;
      const v = calca ? clamp(0.02 + 0.98 * ((y - 0.03) / (0.98 - 0.03)), 0, 1) : faixa('baixo', y);
      return [u, i > f.length - 3 ? 0.2 : v];
    };
    const face = (i: number, j: number) => {
      const c: [number, number][] = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]];
      const uv = c.map(([a, b]): UV => {
        const [, v] = uvP(a, b);
        if (b <= 12 && j < 12) return uvP(a, b);
        // dentro da perna: a costura fica no meio (coluna 14)
        return j < 14 ? [0.5 + s * (0.5 - 0.05 * (b - 12)), v] : [0.5 + s * 0.05 * (16 - b), v];
      });
      if (s > 0) c.reverse(), uv.reverse();
      m.face(c.map(([a, b]) => f[a][b]), uv, 'baixo');
    };
    for (let i = 0; i + 1 < f.length; i++) for (let j = 0; j < LADOS; j++) face(i, j);
  }
}

/** Saia: um pano só em volta, da cintura à barra, com a beirada virada para dentro. */
export function saia(m: Modelo, comprida: boolean): void {
  const fim = comprida ? 0.42 : 0.53;
  const T = [[0.955, 0.152, 0.108, 0.108, 1], [0.915, 0.165, 0.117, 0.12, 1], [0.85, 0.18, 0.121, 0.13, 1], [0.76, 0.188, 0.127, 0.135, 1]];
  for (const t of [0.35, 0.7, 1]) T.push([lerp(0.76, fim, t), lerp(0.188, 0.215, t), lerp(0.127, 0.158, t), lerp(0.135, 0.162, t), 1]);
  T.push([fim + 0.03, 0.198, 0.143, 0.147, 0.35], [fim + 0.17, 0.182, 0.128, 0.134, 0.22]);
  const l = T.map(([y, rx, zf, zb, k], i) => {
    const q = Array.from({ length: VOLTA }, (_, j) => {
      const a = ((j - MEIA) / MEIA) * Math.PI;
      // (as pregas: o pano ondula mais perto da barra)
      const onda = i > 3 ? 0.007 * (j % 2 ? 1 : -1) * smoothstep(0.76 - y, 0, 0.25) : 0;
      const p = oval(a, rx + onda, zf + onda, zb + onda, y, 2.15);
      const c = 0.92 * (1 - smoothstep(y, 0.7, 0.92));
      const d = smoothstep(p.x, -0.11, 0.11);
      return m.ponto(p, [[O.quadril, 1 - c], [O.coxaL, c * (1 - d)], [O.coxaR, c * d]], k * (onda < 0 ? 0.86 : 1));
    });
    return [...q, q[0]];
  });
  m.rede(l.reverse(), (i, j) => [j / VOLTA, faixa('baixo', m.p[l[i][j]].y)], 'baixo');
}

/** Canela à mostra: altura, meia largura, meia profundidade, meio em z. */
const COXA = [[0.72, 0.0815, 0.094, 0.002], [0.61, 0.0665, 0.0765, 0.006]];
const CANELA = [[0.5, 0.051, 0.056, 0.007], [0.42, 0.0475, 0.0525, -0.002], [0.35, 0.052, 0.058, -0.014], [0.27, 0.046, 0.051, -0.015], [0.18, 0.0345, 0.0395, -0.011], [0.11, 0.0295, 0.035, -0.009]];
/** Pé: cada corte vai de um ponto em cima a um embaixo (z, y), com meia largura e desvio para fora. */
const PE = [[0.026, 0.078, -0.05, 0.06, 0.031, 0], [0.047, 0.071, -0.064, 0.024, 0.0335, 0], [0.066, 0.06, 0.0, 0.0185, 0.036, 0.001], [0.09, 0.05, 0.06, 0.0185, 0.0405, 0.003], [0.119, 0.0415, 0.112, 0.0185, 0.045, 0.006], [0.15, 0.0345, 0.147, 0.0185, 0.0415, 0.0065], [0.168, 0.0285, 0.168, 0.0195, 0.031, 0.005]];
const SAPATO = [[0.036, 0.108, -0.062, 0.1, 0.0405, 0], [0.058, 0.094, -0.078, 0.03, 0.0425, 0], [0.08, 0.08, 0.0, 0.02, 0.0435, 0.001], [0.106, 0.066, 0.065, 0.02, 0.047, 0.003], [0.138, 0.056, 0.125, 0.02, 0.0505, 0.007], [0.172, 0.0465, 0.166, 0.02, 0.0455, 0.0075], [0.188, 0.036, 0.188, 0.022, 0.0335, 0.006]];
const VOLTA_DA_PERNA = 10;
const volteio = (j: number) => (j / VOLTA_DA_PERNA) * Math.PI * 2;

export function perna(m: Modelo, s: number, f: Forma): void {
  const [cx, ca, pe] = s < 0 ? [O.coxaL, O.canelaL, O.peL] : [O.coxaR, O.canelaR, O.peR];
  const px = s * (J.pernaX - 0.001);
  const calca = !!f.calca;
  const fechado = (calca && !f.aberto) || !!f.tenis;
  const N = VOLTA_DA_PERNA;
  const vira = s > 0;
  const fila = (g: (a: number) => THREE.Vector3, w: (p: THREE.Vector3) => Pesos, k = 1) => {
    const l = Array.from({ length: N }, (_, j) => {
      const p = g(volteio(j));
      return m.ponto(p, w(p), k);
    });
    return [...l, l[0]];
  };
  const cortes = calca ? CANELA.slice(4) : f.saia || f.curta ? [...COXA, ...CANELA] : CANELA;
  const l = cortes.map(([y, rx, rz, z]) => fila(
    (a) => V(px + s * rx * sup(Math.sin(a), 2.1), y, z + rz * sup(Math.cos(a), 2.1) + 0.003 * G(y - 0.42, 0.05) * Math.max(0, Math.cos(a))),
    () => {
      const t = 1 - smoothstep(y, 0.42, 0.53);
      return t > 0.99 ? [[ca, 1]] : [[cx, 1 - t], [ca, t]];
    },
    calca || (y > 0.45 && !f.curta) ? 0.6 : 1,
  ));
  const anelDoPe = (P: number[][], e: number) => P.map(([z1, y1, z0, y0, rx, dx], i) => fila((a) => {
    const c = sup(Math.cos(a), e);
    const [z, y] = [lerp(z0, z1, (c + 1) / 2), lerp(y0, y1, (c + 1) / 2)];
    return V(px + s * (dx + rx * sup(Math.sin(a), e)), y, z);
  }, () => (i === 0 ? [[ca, 0.3], [pe, 0.7]] : [[pe, 1]])));
  const uvL = (i: number, j: number): UV => {
    const y = i < cortes.length ? cortes[i][0] : 0;
    return naPele('perna', Math.abs((2 * j) / N - 1), i < cortes.length ? lerp(0.42, 1, clamp((y - 0.1) / 0.4, 0, 1)) : lerp(0.36, 0.02, (i - cortes.length) / 6));
  };
  if (fechado) {
    m.rede(l, (i, j) => (f.tenis && !calca ? uvL(i, j) : [0.2, 0.5]), f.tenis && !calca ? 'pele' : 'sola', { vira });
    const q = anelDoPe(SAPATO, 2.3);
    m.rede(q, (i, j) => [j <= 5 ? j / 10 : 1 - j / 10, 1 - i / 6], 'tira', { vira });
    const t = q[6];
    m.rede([[t[0], t[0]], [t[1], t[9]], [t[2], t[8]], [t[3], t[7]], [t[4], t[6]], [t[5], t[5]]], () => [0.5, 0.02], 'tira', { vira: !vira });
    // a boca do sapato e a meia
    const [y0, y1] = f.tenis && !calca ? [0.09, 0.2] : [0.09, 0.14];
    const meia = [y0, (y0 + y1) / 2, y1, y1 - 0.008].map((y, i) => fila((a) => {
      const [rx, rz, z] = entre([...CANELA].reverse(), y);
      const g = i === 3 ? 0 : 0.0045;
      return V(px + s * (rx + g) * Math.sin(a), y, z + (rz + g) * Math.cos(a));
    }, () => [[ca, 1]]));
    m.rede(meia.reverse(), (i, j) => [(j / N) * 0.4, i / 3], f.meia ? 'sola' : 'tira', { vira });
    sola(m, s, px, pe, 0, 0.024, 1.13, 'sola');
    return;
  }
  l.push(...anelDoPe(PE, 2.4));
  m.rede(l, uvL, 'pele', { vira });
  const t = l[l.length - 1];
  m.rede([[t[0], t[0]], [t[1], t[9]], [t[2], t[8]], [t[3], t[7]], [t[4], t[6]], [t[5], t[5]]], (i) => naPele('perna', i === 0 ? 1 : 1 - i / 5, 0.02), 'pele', { vira: !vira });
  sola(m, s, px, pe, 0, 0.0195, 1, 'sola');
  // a tira em V
  const no = V(px - s * 0.008, 0.0405, 0.138);
  for (const d of [-1, 1]) {
    const e = d * s;
    fita(m, [no, V(px + (e < 0 ? -s * 0.024 : s * 0.014), 0.053, 0.1), V(px + s * 0.002 + d * 0.0385, 0.046, 0.066), V(px + s * 0.002 + d * 0.046, 0.017, 0.032)], 0.0068, 0.0028, 'tira', [[pe, 1]], (p) => p.clone().sub(V(px, 0.02, p.z)).normalize());
  }
}

/** Fita de três pontos de largura, mais alta no meio. */
function fita(m: Modelo, l: THREE.Vector3[], larg: number, alto: number, r: Regiao, w: Pesos, fora: (p: THREE.Vector3) => THREE.Vector3): void {
  const f = l.map((p, i) => {
    const t = l[Math.min(l.length - 1, i + 1)].clone().sub(l[Math.max(0, i - 1)]).normalize();
    const n = fora(p);
    const b = n.clone().cross(t).normalize();
    return [-1, 0, 1].map((q) => m.ponto(p.clone().addScaledVector(b, q * larg).addScaledVector(n, q ? -0.001 : alto), w, q ? 0.75 : 1));
  });
  m.rede(f, (_i, j) => [0.2 + j * 0.3, 0.5], r, { g: 20, vira: true });
}

function sola(m: Modelo, s: number, px: number, pe: number, y0: number, y1: number, g: number, r: Regiao): void {
  // metade do contorno, do bico (de dentro) até o calcanhar: x para fora, z
  const C: [number, number][] = [[0.004, 0.183], [0.034, 0.171], [0.0505, 0.135], [0.048, 0.085], [0.041, 0.03], [0.0385, -0.03], [0.026, -0.066], [0, -0.076], [-0.026, -0.066], [-0.0375, -0.03], [-0.0335, 0.03], [-0.0375, 0.085], [-0.0405, 0.135], [-0.027, 0.171]];
  const w = (z: number): Pesos => (z > 0.09 ? [[pe, 1]] : [[pe, 1]]);
  const fila = (y: number, q: number, k: number) => {
    const l = C.map(([x, z]) => m.ponto(V(px + s * x * g * q, y, 0.05 + (z - 0.05) * (1 + (g - 1) * 0.35) * q), w(z), k));
    return [...l, l[0]];
  };
  const f = [fila(y0, 0.985, 0.7), fila(y1, 1, 1)];
  m.rede(f, (i) => [0.2, 0.3 + 0.4 * i], r, { g: 21, vira: s < 0 });
  // em cima e embaixo, em tiras de lado a lado
  for (const [l, cima] of [[f[1], true], [f[0], false]] as const) {
    const t = [[l[0], l[0]], ...[1, 2, 3, 4, 5, 6].map((i) => [l[i], l[14 - i]]), [l[7], l[7]]];
    m.rede(t, () => [0.2, cima ? 0.9 : 0.1], r, { g: cima ? 22 : 23, vira: (s > 0) === cima });
  }
}

// ------------------------------------------------------------------ enfeites

/** A corrente com a medalha e a fita vermelha no pulso. */
function enfeites(m: Modelo, colar: number[], camisa: boolean): void {
  const peito = (x: number, y: number, longe = 0.004): THREE.Vector3 => {
    const q = m.olha(x, y, 'tronco') ?? m.olha(x, y, 'cabeca');
    return q ? q.p.addScaledVector(q.n, longe) : V(x, y, 0.09);
  };
  const metade = [[0.017, 1.292], [0.037, 1.327], [0.054, 1.361], [0.068, 1.392], [0.079, 1.418]].map(([x, y]) => peito(x, y));
  const naGola = (c: number) => {
    const p = m.p[colar[MEIA + c]].clone();
    return p.add(V(p.x, 0, p.z + 0.012).normalize().multiplyScalar(camisa ? 0.0045 : 0.002)).add(V(0, camisa ? 0.001 : -0.009, 0));
  };
  const alto = [5, 6, 8, 10].map(naGola);
  const lado = [...metade, ...alto];
  const linha = [peito(0, 1.276), ...lado, naGola(MEIA), ...lado.map((p) => V(-p.x, p.y, p.z)).reverse()];
  const w: Pesos = [[O.tronco, 1]];
  const n = linha.length;
  const f = linha.map((p, i) => {
    const t = linha[(i + 1) % n].clone().sub(linha[(i + n - 1) % n]).normalize();
    const fora = V(p.x, 0.02, p.z + 0.02).normalize();
    const b = fora.clone().cross(t).normalize();
    const c = fora.clone().addScaledVector(t, -fora.dot(t)).normalize();
    const q = [[0, 1], [1, -0.4], [-1, -0.4]].map(([x, y]) => m.ponto(p.clone().addScaledVector(b, x * 0.0032).addScaledVector(c, y * 0.0032), w));
    return [...q, q[0]];
  });
  f.push(f[0]);
  // (elo claro, elo escuro)
  m.rede(f, (i) => [0.05, i % 2 ? 0.95 : 0.05], 'metal', { g: 30, vira: true });
  const c = peito(0, 1.262, 0.0045);
  const N = 10;
  const disco = [[1, -0.003], [1, 0.0018], [0.8, 0.0024]].map(([q, z]) => {
    const l = Array.from({ length: N }, (_, j) => m.ponto(c.clone().add(V(Math.sin((j / N) * Math.PI * 2) * 0.0165 * q, Math.cos((j / N) * Math.PI * 2) * 0.0185 * q, z)), w, q < 1 ? 1 : 0.85));
    return [...l, l[0]];
  });
  const uvM = (id: number): UV => [0.5 + ((m.p[id].x - c.x) / 0.0165) * 0.45, 0.5 + ((m.p[id].y - c.y) / 0.0185) * 0.45];
  m.rede(disco, (i, j) => uvM(disco[i][j]), 'metal', { g: 31, vira: true });
  const miolo = m.ponto(c.clone().add(V(0, 0, 0.0026)), w);
  for (let j = 0; j < N; j++) m.face([disco[2][j + 1], disco[2][j], miolo], [uvM(disco[2][j + 1]), uvM(disco[2][j]), [0.5, 0.5]], 'metal', 31);
  // fita no pulso de x positivo, com as pontas soltas
  const an: Pesos = [[O.antebracoR, 1]];
  const p = (y: number, g: number) => {
    const l = EM_VOLTA.map((a) => m.ponto(V(0.201 + Math.cos(a) * (0.0258 + g), y, 0.011 + Math.sin(a) * (0.0322 + g)), an));
    return [...l, l[0]];
  };
  m.rede([p(0.8985, 0.0012), p(0.8965, 0.0032), p(0.887, 0.0032), p(0.885, 0.0008)], () => [0.95, 0.05], 'metal', { g: 32 });
  for (const d of [-1, 1]) {
    const q = [[0.0285, 0.893, 0.016], [0.0285, 0.893, 0.025], [0.033, 0.853, 0.02 + d * 0.012], [0.032, 0.853, 0.011 + d * 0.012]].map(([x, y, z]) => m.ponto(V(0.201 + x, y, z), an));
    for (const l of [q, [...q].reverse()]) m.face(l, Array(4).fill([0.95, 0.05]) as UV[], 'metal', l === q ? 33 : 34);
  }
}

// ------------------------------------------------------------------ ossos de ajuda

/**
 * Os ossos de ajuda entram onde dois ossos dividiam a pele: na dobra manda o do meio (metade do giro),
 * e o cotovelo, o ombro, o joelho e a virilha não murcham. Também leva o antebraço para a torção, a
 * pele do ombro para a clavícula e a frente do pé para a ponta.
 */
function ajuda(m: Modelo): void {
  const pares: [number, number, number][] = [
    [O.bracoL, O.antebracoL, X.cotoveloL], [O.bracoR, O.antebracoR, X.cotoveloR], [O.tronco, O.bracoL, X.ombroL], [O.tronco, O.bracoR, X.ombroR],
    [O.coxaL, O.canelaL, X.joelhoL], [O.coxaR, O.canelaR, X.joelhoR], [O.quadril, O.coxaL, X.virilhaL], [O.quadril, O.coxaR, X.virilhaR],
  ];
  m.p.forEach(({ x, y, z }, v) => {
    const w = new Map<number, number>();
    for (const [b, q] of m.w[v]) if (q > 0) w.set(b, (w.get(b) ?? 0) + q);
    const soma = (b: number, q: number) => q > 0 && w.set(b, (w.get(b) ?? 0) + q);
    if (w.size === 2) for (const [a, b, h] of pares) {
      const [wa, wb] = [w.get(a) ?? 0, w.get(b) ?? 0];
      if (wa < 0.01 || wb < 0.01) continue;
      const t = wb / (wa + wb);
      w.delete(a), w.delete(b);
      soma(a, Math.max(0, 1 - 2 * t));
      soma(b, Math.max(0, 2 * t - 1));
      soma(h, 1 - Math.abs(1 - 2 * t));
      break;
    }
    const lado = x < 0 ? 0 : 1;
    const an = lado ? O.antebracoR : O.antebracoL;
    const wa = w.get(an) ?? 0;
    if (wa && y < 1.05) {
      const t = clamp((1.05 - y) / (1.05 - 0.875), 0, 1);
      w.delete(an);
      soma(an, wa * Math.max(0, 1 - 2 * t));
      soma(X.torceL + lado, wa * (1 - Math.abs(1 - 2 * t)));
      soma(X.maoL + lado, wa * Math.max(0, 2 * t - 1));
    }
    const wt = w.get(O.tronco) ?? 0;
    const c = 0.75 * smoothstep(Math.abs(x), 0.055, 0.15) * smoothstep(y, 1.27, 1.39);
    if (wt && c) w.set(O.tronco, wt * (1 - c)), soma(X.claviculaL + lado, wt * c);
    const pe = lado ? O.peR : O.peL;
    const wp = w.get(pe) ?? 0;
    if (wp && z > 0.095) {
      const t = smoothstep(z, 0.1, 0.13);
      w.set(pe, wp * (1 - t)), soma(X.pontaL + lado, wp * t);
    }
    m.w[v] = [...w];
  });
}

const DA_CABECA = new Set<number>([O.cabeca, X.queixo, X.olhoL, X.olhoR, X.cimaL, X.cimaR, X.baixoL, X.baixoR, X.sobrancelhaL, X.sobrancelhaR, X.cantoL, X.cantoR]);

function monta(f: Forma): THREE.BufferGeometry {
  const m = new Modelo();
  const { base } = montaCabeca(m, { brinco: true });
  const camisa = !!f.manga;
  const { furos, colar } = tronco(m, camisa ? 'camisa' : f.nu ? 'nu' : 'regata', base);
  for (const s of [-1, 1]) {
    braco(m, s, furos[s < 0 ? 0 : 1], camisa);
    perna(m, s, f);
  }
  quadril(m, !!f.calca, !!f.nu);
  if (f.gola) dobrada(m);
  enfeites(m, colar, camisa);
  if (f.massa) encorpa(m, f.massa);
  ajuda(m);
  if (f.cabeca === 'bone' || f.cabeca === 'tras') bone(m, f.cabeca === 'tras');
  const malha = new Malha();
  m.entra(malha);
  const quadrados = m.f.filter((q) => q.i.length === 4).length;
  if (f.cabeca !== 'bone' && f.cabeca !== 'tras' && f.cabeca !== 'curto') {
    const de = malha.pos.length;
    chapeu(malha, f.cabeca);
    for (let i = de; i < malha.pos.length; i += 3) (malha.pos[i] *= 0.95), (malha.pos[i + 1] = remapa(malha.pos[i + 1]) + 0.004), (malha.pos[i + 2] = (malha.pos[i + 2] + 0.006) * 0.96 - 0.0065);
  }
  sobreA(peleVirada, remapa, () => {
    if (f.cabeca === 'curto' && !f.rente) cabeleira(malha, f.corte);
  });
  // a cabeça desce um pouco para dentro dos ombros
  for (let v = 0; v < malha.pos.length / 3; v++) {
    let c = 0;
    for (let k = 0; k < 4; k++) if (DA_CABECA.has(malha.si[v * 4 + k])) c += malha.sw[v * 4 + k];
    else if (malha.si[v * 4 + k] === X.pescoco) c += malha.sw[v * 4 + k] * 0.5;
    malha.pos[v * 3 + 1] -= PESCOCO_FINO * c;
  }
  const g = malha.geometria();
  g.userData.quadrados = quadrados;
  return g;
}

/** Gola dobrada da polo e da camisa de botão: uma aba caída em volta do pescoço, aberta na frente. */
export function dobrada(m: Modelo): void {
  const N = 12;
  const abre = 0.3;
  const f = [[1.489, 0.067, 0.054, 0.08, 0.7], [1.494, 0.0745, 0.062, 0.088, 1], [1.462, 0.1, 0.088, 0.106, 1]].map(([y, rx, zf, zb, k], i) =>
    Array.from({ length: N + 1 }, (_, j) => {
      const a = abre + (j / N) * (Math.PI * 2 - abre * 2) - (i === 2 ? 0 : 0);
      const cs = Math.cos(a);
      const p = V(rx * Math.sin(a), y - 0.036 * Math.max(0, cs) ** 1.4 - (i === 2 && (j === 0 || j === N) ? 0.012 : 0), -0.012 + (cs > 0 ? zf + 0.012 : zb - 0.012) * cs);
      return m.ponto(p, [[O.tronco, 1]], k);
    }));
  m.rede(f, (i, j) => [j / N, i === 0 ? 0.6 : 0.45], 'manga', { g: 40, vira: true });
}
montaCom(monta);
