import * as THREE from 'three';
import { FAIXA, JUNTA as J, Malha, OSSO as O, PESCOCO, barbada, cabeleira, chapeu, montaCom, sobreA, type Forma, type Regiao } from './corpo';

/**
 * O corpo esculpido, para quem fica perto da câmera: rosto com olhos e pálpebras, orelhas, mãos com
 * dedos, pés e roupa larga que cai. Usa os mesmos ossos, as mesmas regiões da imagem e os mesmos
 * cortes de cabelo do corpo simples (corpo.ts). Tudo em metros, frente para +z.
 */

const { clamp, lerp, smoothstep } = THREE.MathUtils;
type P3 = [number, number, number];
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const G = (d: number, s: number) => Math.exp(-((d / s) ** 2));
const sup = (q: number, e: number) => Math.sign(q) * Math.abs(q) ** (2 / e);

/** Valores entre as linhas de uma tabela (primeira coluna em ordem crescente), em curva macia. */
function curva(l: number[][], y: number): number[] {
  if (y <= l[0][0]) return l[0].slice(1);
  let i = 0;
  while (i < l.length - 2 && l[i + 1][0] < y) i++;
  const [a, b] = [l[i], l[i + 1]];
  const t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
  const [z, c] = [l[Math.max(0, i - 1)], l[Math.min(l.length - 1, i + 2)]];
  return a.slice(1).map((q, k) => {
    const h = b[0] - a[0];
    const m0 = ((b[k + 1] - z[k + 1]) / Math.max(1e-6, b[0] - z[0])) * h;
    const m1 = ((c[k + 1] - a[k + 1]) / Math.max(1e-6, c[0] - a[0])) * h;
    const [t2, t3] = [t * t, t * t * t];
    return (2 * t3 - 3 * t2 + 1) * q + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b[k + 1] + (t3 - t2) * m1;
  });
}

interface Ponto {
  p: THREE.Vector3;
  u: number;
  v: number;
  k?: number;
  o: number;
  o2?: number;
  p2?: number;
  /** Três ossos de uma vez (barra da camisa). */
  pesos?: [number, number, number, number][];
  /** O u do outro lado da emenda (sem isso, u + 1). */
  uf?: number;
  /** Para onde vai quando mexe: a pálpebra fecha, a mão fecha. */
  vai?: THREE.Vector3;
}

/** Malha com partes que mexem sem osso: `mexe` = quanto anda (xyz) e quem manda (1 pálpebra, 2 mão). */
class Escultura extends Malha {
  mx: number[] = [];

  /** Uma grade de pontos vira pano, com a normal tirada dos vizinhos. `centro`: o lado de dentro. */
  grade(L: number, N: number, f: (i: number, j: number) => Ponto, r: Regiao, centro: (p: THREE.Vector3) => THREE.Vector3, op: { fecha?: boolean; manda?: 1 | 2; solto?: boolean; dobra?: boolean; rumo?: (i: number, p: THREE.Vector3) => THREE.Vector3 | null } = {}): void {
    const g = Array.from({ length: L + 1 }, (_, i) => Array.from({ length: N + 1 }, (_, j) => f(i, op.fecha && j === N ? 0 : j)));
    const base = this.pos.length / 3;
    g.forEach((l, i) => l.forEach((q, j) => {
      const e = l[op.fecha && j === 0 ? N - 1 : Math.max(0, j - 1)].p;
      const d = l[op.fecha && j === N ? 1 : Math.min(N, j + 1)].p;
      const n = d.clone().sub(e).cross(g[Math.min(L, i + 1)][j].p.clone().sub(g[op.dobra && i === 1 ? 1 : Math.max(0, i - 1)][j].p));
      const fora = op.rumo?.(i, q.p) ?? q.p.clone().sub(centro(q.p));
      if (n.lengthSq() < 1e-14) n.copy(fora);
      if (n.dot(fora) < 0) n.negate();
      n.normalize();
      // (na costura o desenho vai até a outra beirada)
      // (na pele ele vai e volta, para não aparecer emenda)
      const u = !op.fecha || op.solto ? q.u : r === 'pele' ? 1 - Math.abs((2 * j) / N - 1) : j === N ? (q.uf ?? q.u + 1) : q.u;
      const v = this.vert(q.p, n, r, u, q.v, q.k ?? 1, q.o, q.o2, q.p2);
      if (q.pesos) q.pesos.forEach(([a, b], w) => ((this.si[v * 4 + w] = a), (this.sw[v * 4 + w] = b)));
      if (q.vai) this.anda(v, q.vai.clone().sub(q.p), op.manda ?? 1);
    }));
    for (let i = 0; i < L; i++) for (let j = 0; j < N; j++) {
      const q = base + i * (N + 1) + j;
      this.tri(q, q + 1, q + N + 1);
      this.tri(q + 1, q + N + 2, q + N + 1);
    }
  }
  private anda(v: number, d: THREE.Vector3, quem: number): void {
    while (this.mx.length < v * 4) this.mx.push(0);
    this.mx.push(d.x, d.y, d.z, quem);
  }

  /** Um cordão que passa pelos pontos. */
  cordao(ps: THREE.Vector3[], rx: number, ry: number, lados: number, r: Regiao, osso: (p: THREE.Vector3) => [number, number?, number?], cima: (p: THREE.Vector3) => THREE.Vector3, fecha = false): void {
    const c = new THREE.CatmullRomCurve3(ps, fecha);
    const L = ps.length * 3;
    this.grade(L, lados, (i, j) => {
      const m = c.getPoint(i / L);
      const t = c.getTangent(i / L);
      const n = cima(m).addScaledVector(t, -cima(m).dot(t)).normalize();
      const b = t.clone().cross(n);
      const a = (j / lados) * Math.PI * 2;
      const [o, o2, p2] = osso(m);
      return { p: m.clone().addScaledVector(b, Math.cos(a) * rx).addScaledVector(n, Math.sin(a) * ry), ...(r === 'metal' ? { u: 0.04, v: 0.96, k: i % 2 ? 0.6 : 1 } : { u: j / lados, v: i / L }), o, o2, p2 };
    }, r, (p) => c.getPoint(maisPerto(c, p)), { fecha: true, solto: r === 'metal' });
  }

  override geometria(): THREE.BufferGeometry {
    const g = super.geometria();
    while (this.mx.length < (this.pos.length / 3) * 4) this.mx.push(0);
    g.setAttribute('mexe', new THREE.Float32BufferAttribute(this.mx, 4));
    return g;
  }
}
const maisPerto = (c: THREE.CatmullRomCurve3, p: THREE.Vector3): number => {
  let [m, q] = [9, 0];
  for (let i = 0; i <= 40; i++) {
    const d = c.getPoint(i / 40).distanceTo(p);
    if (d < m) [m, q] = [d, i / 40];
  }
  return q;
};

// ------------------------------------------------------------------ cabeça

/** Medidas de um rosto: 0 é o do protagonista; os outros somam ou tiram disso. */
export interface Rosto {
  /** Queixo mais largo, maçã do rosto, nariz (largo e comprido), boca (larga e grossa), testa. */
  queixo?: number;
  maca?: number;
  narizLargo?: number;
  nariz?: number;
  boca?: number;
  labio?: number;
}

/** Altura, meia largura, frente e fundo. */
const CAVEIRA = [
  [1.515, 0.0545, 0.087, 0.066], [1.545, 0.0615, 0.0905, 0.075], [1.575, 0.0675, 0.0915, 0.082], [1.605, 0.0728, 0.0925, 0.092],
  [1.635, 0.077, 0.0935, 0.102], [1.665, 0.0797, 0.095, 0.106], [1.7, 0.0815, 0.097, 0.109],
];
/** A beira do queixo sobe da frente até a orelha: [ângulo, altura]. */
const QUEIXO = [[0, 1.5195], [0.3, 1.5205], [0.7, 1.529], [1.15, 1.546], [1.6, 1.562], [2.1, 1.588], [Math.PI, 1.6]];
/** O osso do nariz: altura, quanto sai e a largura. */
const NARIZ = [[1.592, 0, 0.012], [1.5985, 0.001, 0.0125], [1.6035, 0.0125, 0.0115], [1.609, 0.0195, 0.0098], [1.6145, 0.0205, 0.009], [1.622, 0.0172, 0.0078], [1.64, 0.0112, 0.0072], [1.656, 0.0068, 0.0078], [1.67, 0.002, 0.011], [1.682, 0, 0.012]];

/** Onde o ponto do rosto (x, altura) fica na imagem, de 0 a 1. */
export function noRosto(x: number, y: number): number {
  const rx = curva(CAVEIRA, y)[0];
  return 0.5 + (Math.sign(x) * Math.asin(Math.min(1, (Math.abs(x) / rx) ** 1.1))) / (2 * Math.PI);
}

/** Altura da linha da boca: um meio sorriso, mais alto de um lado. */
export const MEIA_BOCA = 0.0235;
export const linhaDaBoca = (x: number): number => {
  const q = x / MEIA_BOCA;
  return 1.5785 + 0.0036 * Math.abs(q) ** 2.4 + 0.0011 * q - 0.0008 * G(q, 0.3);
};

export const OLHO = { x: 0.0315, y: 1.6505, z: 0.0699, r: 0.0142 };

function rosteia(R: Rosto): (a: number, y: number) => THREE.Vector3 {
  const { queixo = 0, maca = 0, narizLargo = 0, nariz = 0, boca = 0, labio = 0 } = R;
  return (a, y) => {
    let rx: number;
    let zf: number;
    let zb: number;
    if (y > 1.7) {
      const k = Math.sqrt(Math.max(0, 1 - ((y - 1.7) / 0.078) ** 2));
      [rx, zf, zb] = [0.0815 * k, -0.012 + 0.109 * k, 0.012 + 0.097 * k];
    } else [rx, zf, zb] = curva(CAVEIRA, y);
    rx += queixo * 0.006 * G(y - 1.54, 0.04);
    const [sn, cs] = [Math.sin(a), Math.cos(a)];
    const p = V(rx * sup(sn, 2.2), y, (zf - zb) / 2 + ((zf + zb) / 2) * sup(cs, 2.2));
    if (cs < -0.1) return p;
    const f = smoothstep(cs, -0.1, 0.35);
    const x = p.x;
    const X = Math.abs(x);
    let z = 0;
    // olhos fundos, sobrancelha saltada
    z -= 0.0125 * Math.exp(-(((X - 0.0315) / 0.0175) ** 2) - ((y - 1.6515) / 0.0115) ** 2);
    z += 0.0048 * Math.exp(-(((X - 0.027) / 0.021) ** 2) - ((y - 1.6715) / 0.0065) ** 2);
    z += 0.0015 * Math.exp(-((x / 0.011) ** 2) - ((y - 1.671) / 0.01) ** 2);
    // nariz: osso, ponta e asas
    const [h, w] = curva(NARIZ, y);
    z += h * (1 + 0.25 * nariz) * Math.exp(-(Math.abs(x / (w * (1 + 0.2 * narizLargo))) ** 2.2));
    z += 0.0105 * Math.exp(-(((X - 0.0132 - 0.003 * narizLargo) / 0.0062) ** 2) - ((y - 1.6085) / 0.0062) ** 2);
    z -= 0.0022 * Math.exp(-(((X - 0.0215) / 0.004) ** 2) - ((y - 1.608) / 0.009) ** 2);
    // maçã do rosto, bochecha e o sulco da boca
    z += (0.0042 + 0.003 * maca) * Math.exp(-(((X - 0.047) / 0.016) ** 2) - ((y - 1.629) / 0.013) ** 2);
    z -= 0.0035 * Math.exp(-(((X - 0.052) / 0.014) ** 2) - ((y - 1.588) / 0.017) ** 2);
    const sulco = X - (0.0205 + (1.606 - y) * 0.38);
    z -= 0.0016 * G(sulco, 0.0032) * smoothstep(y, 1.574, 1.584) * (1 - smoothstep(y, 1.602, 1.61));
    z += 0.0028 * Math.exp(-(((X - 0.036) / 0.011) ** 2) - ((y - 1.606) / 0.011) ** 2);
    // boca: o volume dos dentes, os dois lábios, a linha e a covinha
    const L = 0.0235 * (1 + 0.15 * boca);
    z += 0.0052 * Math.exp(-((x / 0.027) ** 2) - ((y - 1.58) / 0.021) ** 2);
    const canto = Math.max(0, 1 - (X / L) ** 2);
    const yb = linhaDaBoca(x);
    z += (0.0046 + 0.002 * labio) * Math.sqrt(canto) * G(y - (yb + 0.0052 - 0.0012 * G(x, 0.004)), 0.0042);
    z += (0.0062 + 0.002 * labio) * canto ** 0.7 * G(y - (yb - 0.0062), 0.0048);
    z -= 0.0052 * canto ** 0.35 * G(y - yb, 0.0017);
    z -= 0.003 * Math.exp(-(((X - L - 0.0015) / 0.0038) ** 2) - ((y - linhaDaBoca(x)) / 0.005) ** 2);
    z -= 0.0012 * Math.exp(-((x / 0.0032) ** 2) - ((y - 1.594) / 0.005) ** 2);
    z -= 0.0042 * Math.exp(-((x / 0.017) ** 2) - ((y - 1.5615) / 0.0052) ** 2);
    // queixo e têmpora
    z += (0.0066 + 0.003 * queixo) * Math.exp(-((x / 0.0185) ** 2) - ((y - 1.537) / 0.0125) ** 2);
    p.z += z * f;
    p.x -= Math.sign(x) * 0.0025 * Math.exp(-(((Math.abs(a) - 1.15) / 0.3) ** 2) - ((y - 1.678) / 0.02) ** 2);
    return p;
  };
}

function cabeca(m: Escultura, det: number, S: (a: number, y: number) => THREE.Vector3): void {
  const N = Math.round(64 * det / 2) * 2;
  const ang = (j: number) => {
    const u = (j / N) * 2 - 1;
    return Math.PI * (0.36 * u + 0.64 * u ** 3);
  };
  const passo = (de: number, ate: number, q: number) => Array.from({ length: Math.max(1, Math.round(((ate - de) / q) * det)) }, (_, i, l = Math.max(1, Math.round(((ate - de) / q) * det))) => de + ((ate - de) * i) / l);
  // (mais fileiras na boca e no nariz)
  const Y = [...passo(0, 0.04, 0.007), ...passo(0.04, 0.095, 0.0026), ...passo(0.095, 0.17, 0.0045), ...passo(0.17, 0.2, 0.01)];
  const topo = Math.max(5, Math.round(9 * det));
  const yj = (a: number) => curva(QUEIXO, Math.abs(a))[0];
  const pesc = (a: number, y: number): THREE.Vector3 => {
    const musculo = 0.0035 * G(Math.abs(a) - 0.25 - (y - 1.42) * 9, 0.22);
    const pomo = 0.0032 * G(a, 0.16) * G(y - 1.482, 0.011);
    const k = 1 + 0.16 * smoothstep(1.47 - y, 0, 0.06);
    const nuca = 0.0125 * smoothstep(y, 1.45, 1.57) * Math.max(0, -Math.cos(a));
    return V((0.0555 * k + musculo) * Math.sin(a), y, -0.015 + (0.0585 * k + musculo + pomo + nuca) * Math.cos(a));
  };
  /** Quanto a curva do queixo para o pescoço é comprida: curta na frente, longa na nuca. */
  const desce = (a: number) => lerp(0.013, 0.045, smoothstep(Math.abs(a), 1.7, 2.8));
  const nPesc = Math.max(3, Math.round(6 * det));
  const nCurva = Math.max(3, Math.round(5 * det));
  const linhas: ((a: number) => [THREE.Vector3, number, number])[] = [];
  for (let i = 0; i < nPesc; i++) linhas.push((a) => {
    const y = lerp(1.415, yj(a) - desce(a), i / nPesc);
    return [pesc(a, y), 0.86, smoothstep(y, 1.425, 1.485)];
  });
  for (let i = 0; i < nCurva; i++) linhas.push((a) => {
    const t = ((i + 0.0) / nCurva) * (Math.PI / 2);
    const y0 = yj(a) - desce(a);
    const n = pesc(a, y0);
    const h = S(a, yj(a) + 0.007);
    // (na nuca não tem quina: é uma descida só)
    const reta = smoothstep(Math.abs(a), 1.5, 2.5);
    const u = i / nCurva;
    const s = lerp(Math.sin(t), smoothstep(u, -0.3, 1.2), reta);
    const c = lerp(1 - Math.cos(t), u, reta);
    return [V(lerp(n.x, h.x, s), lerp(y0, h.y, c), lerp(n.z, h.z, s)), lerp(0.8 + 0.2 * c, 0.9 + 0.1 * c, reta), 1];
  });
  // da beira do queixo até 1,72, cada coluna começa na sua altura
  for (const d of Y) linhas.push((a) => {
    const y0 = yj(a) + 0.007;
    return [S(a, y0 + ((1.72 - y0) * d) / 0.2), 1, 1];
  });
  for (let i = 0; i <= topo; i++) linhas.push((a) => [S(a, 1.7 + 0.078 * Math.sin(lerp(Math.asin(0.02 / 0.078), Math.PI / 2, i / topo))), 1, 1]);
  m.grade(linhas.length - 1, N, (i, j) => {
    const a = ang(j);
    const [p, k, c] = linhas[i](a);
    return { p, u: a / (2 * Math.PI) + 0.5, v: (p.y - FAIXA.cabeca[0]) / (FAIXA.cabeca[1] - FAIXA.cabeca[0]), k: k * sombra(p), o: O.tronco, o2: O.cabeca, p2: c };
  }, 'cabeca', (p) => V(0, Math.min(p.y, 1.68), -0.012));

  for (const s of [-1, 1]) {
    olho(m, det, s);
    orelha(m, det, s);
  }
}
/** Sombra nos cantinhos: olho fundo, debaixo do nariz e do lábio. */
function sombra(p: THREE.Vector3): number {
  if (p.z < 0.05) return 1;
  const X = Math.abs(p.x);
  return 1 - 0.3 * Math.exp(-(((X - 0.026) / 0.016) ** 2) - ((p.y - 1.657) / 0.008) ** 2) - 0.42 * Math.exp(-(((X - 0.0072) / 0.0045) ** 2) - ((p.y - 1.6005) / 0.0035) ** 2) - 0.14 * Math.exp(-((X / 0.014) ** 2) - ((p.y - 1.562) / 0.005) ** 2);
}

function olho(m: Escultura, det: number, s: number): void {
  const { r } = OLHO;
  const C = V(s * OLHO.x, OLHO.y, OLHO.z);
  const em = (az: number, el: number, q: number) => V(C.x + q * Math.sin(az) * Math.cos(el), C.y + q * Math.sin(el), C.z + q * Math.cos(az) * Math.cos(el));
  const n = Math.max(8, Math.round(14 * det));
  m.grade(n, n, (i, j) => {
    const p = em(((j / n) * 2 - 1) * 1.4, ((i / n) * 2 - 1) * 0.75, r);
    return { p, u: 0.5 + (p.x - C.x) / (2 * r), v: 0.5 + (p.y - C.y) / (2 * r), o: O.cabeca, k: 1 - 0.45 * smoothstep(p.y - C.y, 0.0015, 0.0065) };
  }, 'olho', () => C);
  // pálpebras: a abertura é amendoada, com o canto de fora um pouco mais alto
  const cima = (az: number) => 0.31 * Math.max(0, 1 - (az / 1.16) ** 2) ** 0.62 + 0.075 * s * az;
  const baixo = (az: number) => -0.235 * Math.max(0, 1 - (az / 1.16) ** 2) ** 0.75 + 0.075 * s * az;
  const N = Math.max(10, Math.round(18 * det));
  const L = Math.max(4, Math.round(6 * det));
  const uv = (p: THREE.Vector3) => ({ u: Math.atan2(p.x, p.z) / (2 * Math.PI) + 0.5, v: (p.y - FAIXA.cabeca[0]) / (FAIXA.cabeca[1] - FAIXA.cabeca[0]) });
  for (const alto of [1, -1]) {
    m.grade(L + 1, N, (i, j) => {
      const az = ((j / N) * 2 - 1) * 1.4;
      const e0 = alto > 0 ? cima(az) : baixo(az);
      const t = Math.max(0, i - 1) / L;
      const q = r + (i === 0 ? 0.0002 : 0.0013 - (alto > 0 ? 0.0004 : 0.0024) * t);
      const el = lerp(e0, alto * 1.25, t);
      const p = em(az, el, q);
      const vai = alto > 0 ? em(az, lerp(baixo(az) - 0.035, 1.25, t), q + 0.0006) : undefined;
      const cilio = alto > 0 ? (i === 0 ? 0.22 : i === 1 ? 0.34 : 0.9) : i === 0 ? 0.55 : i === 1 ? 0.8 : 0.96;
      return { p, ...uv(em(az, alto * lerp(0.55, 1, t), q)), o: O.cabeca, k: cilio, vai };
    }, 'cabeca', () => C, { manda: 1 });
  }
}

function orelha(m: Escultura, det: number, s: number): void {
  const N = Math.max(12, Math.round(22 * det));
  const L = Math.max(5, Math.round(9 * det));
  const C = V(s * 0.0795, 1.6395, -0.013);
  const cima = V(s * 0.06, 0.98, -0.16).normalize();
  const tras = V(s * 0.42, 0, -0.9).normalize();
  const fora = V(s, 0, 0.42).normalize();
  const contorno = (t: number): [number, number] => {
    // t = 0 atrás, sobe; o lóbulo é estreito embaixo
    const [c, w] = [Math.cos(t), Math.sin(t)];
    return [0.0185 * c * (1 + 0.24 * w) + 0.002 * w, 0.0315 * w - 0.0015];
  };
  const perfil = (q: number, t: number) => {
    const aberto = smoothstep(Math.cos(t), -0.95, -0.35);
    const lobo = 1 - smoothstep(-Math.sin(t), 0.55, 0.95);
    return 0.0035 + (0.0062 * G(q - 0.86, 0.13) * (0.35 + 0.65 * aberto) + 0.0045 * G(q - 0.47, 0.14) * aberto - 0.0055 * G(q, 0.33)) * lerp(0.4, 1, lobo) + 0.004 * q * Math.max(0, Math.cos(t));
  };
  for (const costas of [0, 1]) m.grade(costas ? 2 : L, N, (i, j) => {
    const t = (j / N) * Math.PI * 2;
    const q = costas ? [1, 0.93, 0.5][i] : i / L;
    const [a, b] = contorno(t);
    const h = costas ? [perfil(1, t), -0.001, -0.007][i] : perfil(q, t);
    return { p: C.clone().addScaledVector(tras, a * q).addScaledVector(cima, b * q).addScaledVector(fora, h), u: 0.5 + a * 12, v: 0.5 + b * 10, o: O.cabeca, k: costas ? 0.75 : 0.72 + 0.28 * smoothstep(h, -0.001, 0.006) };
  }, 'pele', () => C.clone().addScaledVector(fora, costas ? 0.02 : -0.05), { fecha: true, solto: true });
}

/** Boné com a copa armada, aba curva e grossa, usado um pouco de lado. */
function bone(m: Escultura, det: number, tras: boolean): void {
  const N = Math.round(36 * det);
  const L = Math.max(6, Math.round(12 * det));
  const giro = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tras ? 0.1 : -0.075, (tras ? Math.PI : 0) + 0.2, 0.06, 'YXZ'));
  const C = V(0, 1.7, -0.006);
  const poe = (p: THREE.Vector3) => p.applyMatrix4(giro).add(C);
  const copa = (a: number, t: number): THREE.Vector3 => {
    const f = Math.max(0, Math.cos(a));
    const e = t * (Math.PI / 2);
    // a frente é armada: sobe reta e só depois deita
    const r = Math.cos(e) ** lerp(0.86, 0.62, f);
    const y = -0.014 + 0.004 * f + (0.106 + 0.004 * f) * Math.sin(e);
    return V((0.0875 + 0.0015 * Math.sin(Math.PI * t)) * r * sup(Math.sin(a), 2.15), y, (0.1115 + 0.004 * f * Math.sin(Math.PI * t)) * r * sup(Math.cos(a), 2.15) - 0.004 * t);
  };
  m.grade(L + 1, N, (i, j) => {
    const a = (j / N) * Math.PI * 2 - Math.PI;
    const t = Math.max(0, i - 1) / L;
    const p = copa(a, t);
    if (i === 0) p.multiply(V(0.955, 1, 0.965)).setY(p.y + 0.012);
    return { p: poe(p), u: j / N, v: i === 0 ? 0 : t, k: i === 0 ? 0.4 : 1, o: O.cabeca };
  }, 'bone', () => C.clone().setY(1.7), { fecha: true, dobra: true });
  // botão no alto
  m.grade(3, 8, (i, j) => {
    const a = (j / 8) * Math.PI * 2;
    const q = [0.0075, 0.0068, 0.004, 0][i];
    return { p: poe(V(Math.sin(a) * q, 0.0915 + [0, 0.003, 0.0045, 0.005][i], Math.cos(a) * q - 0.004)), u: 0.5, v: 0.96, o: O.cabeca };
  }, 'bone', () => poe(V(0, 0.08, 0)), { fecha: true });
  // a coroa bordada em dourado, na frente
  const borda = (x: number, y: number, h: number) => {
    const a = x / 0.112;
    const t = 0.3 + y / 0.135;
    const e = 0.02;
    const p = copa(a, t);
    const n = copa(a + e, t).sub(copa(a - e, t)).cross(copa(a, t + e).sub(copa(a, t - e))).normalize();
    if (n.z < 0) n.negate();
    return p.addScaledVector(n, h);
  };
  const cume = (x: number) => 0.006 + 0.021 * Math.abs(1 - Math.abs((((x / 0.05 + 0.5) * 3) % 1) * 2 - 1)) * (Math.abs(x) < 0.0084 ? 1.25 : 1);
  const nc = 24;
  if (!tras) {
    m.grade(3, nc, (i, j) => {
      const x = ((j / nc) * 2 - 1) * 0.0249;
      const topo = cume(x);
      return { p: poe(borda(x * (1 + (i > 1 ? 0.1 : 0)), [0, 0, topo, topo][i], [-0.001, 0.0022, 0.0022, -0.001][i])), u: 0.04, v: 0.96, k: j % 2 ? 0.92 : 1, o: O.cabeca };
    }, 'metal', () => poe(V(0, 0.05, 0)));
    m.grade(3, 6, (i, j) => ({ p: poe(borda(((j / 6) * 2 - 1) * 0.0249, [-0.0095, -0.0095, -0.0035, -0.0035][i], [-0.001, 0.0022, 0.0022, -0.001][i])), u: 0.04, v: 0.96, o: O.cabeca }), 'metal', () => poe(V(0, 0.05, 0)));
  }
  // aba: em cima, na ponta e embaixo
  const A = Math.max(10, Math.round(18 * det));
  const aba = (x: number, d: number, baixo: number): THREE.Vector3 => {
    const a = x * 1.12;
    const b = copa(a, 0);
    const f = Math.sqrt(Math.max(0, 1 - x * x));
    const q = V(b.x * (1 + 0.05 * d * f), 0, b.z * 0.985 + d * (0.004 + 0.07 * f ** 0.85));
    q.y = b.y + 0.004 - 0.017 * x * x - 0.02 * d * f * (0.35 + 0.65 * x * x) - 0.006 * d * d * f - baixo * 0.0032;
    return q;
  };
  const fila = [[0, 0], [0.35, 0], [0.7, 0], [0.97, 0], [1, 0.5], [0.97, 1], [0.5, 1], [0, 1]];
  m.grade(fila.length - 1, A, (i, j) => {
    const x = (j / A) * 2 - 1;
    const [d, b] = fila[i];
    return { p: poe(aba(x, d, b)), u: 0.3 + 0.4 * (j / A), v: b > 0.5 ? 0.02 : 0.02 + 0.1 * d, k: b > 0.5 ? 0.55 : 1, o: O.cabeca };
  }, 'bone', () => C, { rumo: (i) => V(0, i < 4 ? 1 : i === 4 ? 0 : -1, i === 4 ? 1 : 0.05) });
}

// ------------------------------------------------------------------ corpo

/** Camisa larga e tronco nu: altura, meia largura, frente e fundo. */
const CAMISA = [[0.812, 0.196, 0.139, 0.135], [0.86, 0.191, 0.135, 0.132], [0.96, 0.176, 0.122, 0.118], [1.06, 0.172, 0.119, 0.112], [1.16, 0.175, 0.122, 0.112], [1.25, 0.184, 0.127, 0.114], [1.32, 0.186, 0.118, 0.112], [1.365, 0.18, 0.1, 0.103], [1.4, 0.156, 0.081, 0.094], [1.428, 0.118, 0.067, 0.088], [1.45, 0.088, 0.058, 0.083], [1.469, 0.0715, 0.053, 0.079]];
const NU = [[0.88, 0.16, 0.108, 0.115], [0.96, 0.15, 0.1, 0.103], [1.06, 0.143, 0.098, 0.093], [1.16, 0.155, 0.103, 0.099], [1.25, 0.173, 0.113, 0.107], [1.32, 0.18, 0.107, 0.108], [1.365, 0.174, 0.09, 0.1], [1.4, 0.15, 0.073, 0.091], [1.428, 0.108, 0.06, 0.084], [1.45, 0.078, 0.052, 0.079], [1.47, 0.062, 0.047, 0.075]];

/** A volta do pano para dentro, na barra, olha para baixo. */
const barra = (i: number) => (i === 0 ? V(0, -1, 0) : null);

function tronco(m: Escultura, det: number, nu: boolean): void {
  const T = nu ? NU : CAMISA;
  const N = Math.round(40 * det);
  const L = Math.round(30 * det);
  const [y0, y1] = [T[0][0], T[T.length - 1][0]];
  const F = FAIXA.tronco;
  m.grade(L + (nu ? 0 : 1), N, (I, j) => {
    const i = nu ? I : Math.max(0, I - 1);
    const y = lerp(y0, y1, i / L);
    const a = (j / N) * Math.PI * 2 - Math.PI;
    const [rx, zf, zb] = curva(T, y);
    const [sn, cs] = [Math.sin(a), Math.cos(a)];
    const p = V(rx * sup(sn, 2.45), y, (zf - zb) / 2 + ((zf + zb) / 2) * sup(cs, 2.45));
    const fora = V(p.x, 0, p.z).normalize();
    let d = 0;
    if (nu) {
      const X = Math.abs(p.x);
      if (cs > 0) d += 0.009 * Math.exp(-(((X - 0.07) / 0.055) ** 2) - ((y - 1.268) / 0.045) ** 2) - 0.003 * G(X, 0.012) * smoothstep(y, 0.98, 1.05) - 0.003 * Math.exp(-(((X - 0.055) / 0.05) ** 2) - ((y - 1.205) / 0.012) ** 2) + 0.0022 * G(X - 0.034, 0.026) * Math.cos((y - 1.0) * 95) * smoothstep(y, 0.98, 1.0) * (1 - smoothstep(y, 1.14, 1.19));
      else d += 0.006 * Math.exp(-(((X - 0.085) / 0.045) ** 2) - ((y - 1.28) / 0.07) ** 2) - 0.004 * G(X, 0.014) * smoothstep(1.36 - y, 0, 0.05);
    } else {
      // o pano cai do ombro, junta na cintura e abre em pregas na barra
      const solto = 1 - smoothstep(y, 0.86, 1.22);
      d += 0.0062 * solto * (Math.sin(5 * a + 1.4 * Math.sin(2 * a + 0.6)) + 0.45 * Math.sin(11 * a + 3 * y * 9));
      d += 0.0032 * G(y - 1.05, 0.12) * Math.sin(y * 85 + 2.2 * Math.sin(2 * a + 0.4) + 1.6 * Math.cos(3 * a)) * (0.5 + 0.5 * Math.abs(sn));
      d += 0.0024 * G(y - 1.27, 0.08) * Math.sin(30 * (p.x * 0.8 + (y - 1.27)) * Math.sign(p.x || 1) + 1) * Math.abs(sn);
      if (I === 0) d -= 0.012;
    }
    p.addScaledVector(fora, d);
    if (!nu && I === 0) p.y += 0.018;
    if (!nu && i === 0) p.y += 0.004 * Math.sin(2 * a + 1);
    // (a parte mais comprida da camisa cabe na mesma imagem)
    const Y = y < 1 && !nu ? lerp(0.875, 1, (y - y0) / (1 - y0)) : y;
    const q: Ponto = { p, u: j / N, v: (Y - F[0]) / (F[1] - F[0]), k: (nu ? 1 : I === 0 ? 0.35 : 1) * (y > 1.45 ? 0.85 : 1), o: O.quadril, o2: O.tronco, p2: smoothstep(y, 0.92, 1.02) };
    if (y < 0.93 && !nu) {
      const c = 0.88 * smoothstep(0.93 - y, 0, 0.1);
      const e = smoothstep(p.x, -0.07, 0.07);
      q.pesos = [[O.quadril, 1 - c, 0, 0], [O.coxaL, c * (1 - e), 0, 0], [O.coxaR, c * e, 0, 0]];
    }
    return q;
  }, 'tronco', (p) => V(0, p.y, 0), { fecha: true, dobra: !nu, rumo: nu ? undefined : barra });
}

function manga(m: Escultura, det: number, s: number): void {
  const br = s < 0 ? O.bracoL : O.bracoR;
  const ox = s * J.ombroX;
  // altura, raio x, raio z, centro x (para fora), centro z, quanto é do braço
  const M = [[1.172, 0.058, 0.069, 0.008, 0.002, 1], [1.2, 0.059, 0.069, 0.007, 0.001, 1], [1.28, 0.0575, 0.066, 0.003, 0, 1], [1.34, 0.0555, 0.0635, -0.003, -0.002, 0.95], [1.382, 0.05, 0.059, -0.015, -0.006, 0.75], [1.408, 0.037, 0.05, -0.038, -0.01, 0.45], [1.42, 0.022, 0.038, -0.063, -0.012, 0.15], [1.426, 0.001, 0.002, -0.072, -0.013, 0.1]];
  const N = Math.round(22 * det);
  const L = Math.round(16 * det);
  m.grade(L + 1, N, (I, j) => {
    const i = Math.max(0, I - 1);
    const y = lerp(1.172, 1.426, i / L);
    const [rx, rz, cx, cz, pb] = curva(M, y);
    const a = (j / N) * Math.PI * 2 - Math.PI;
    const solto = 1 - smoothstep(y, 1.17, 1.36);
    const d = 0.0042 * solto * Math.sin(4 * a + 1.1 * s) + 0.0026 * Math.sin(y * 105 + 2 * Math.sin(a * 2 + s)) * G(y - 1.29, 0.07) - (I === 0 ? 0.009 : 0);
    return { p: V(ox + s * cx + (rx + d) * Math.sin(a), y + (I === 0 ? 0.02 : 0) + 0.006 * solto * Math.cos(a + 0.4), cz + (rz + d) * Math.cos(a)), u: j / N, v: 1 - i / L, k: I === 0 ? 0.35 : 1, o: O.tronco, o2: br, p2: pb };
  }, 'manga', (p) => V(ox + s * curva(M, p.y)[2], Math.min(p.y, 1.395), 0), { fecha: true, dobra: true, rumo: barra });
}

function braco(m: Escultura, det: number, s: number, comManga: boolean): void {
  const br = s < 0 ? O.bracoL : O.bracoR;
  const an = s < 0 ? O.antebracoL : O.antebracoR;
  const ox = s * J.ombroX;
  const B = [
    [0.868, 0.0212, 0.0285, 0.006, 0.011], [0.9, 0.0225, 0.0285, 0.006, 0.01], [0.95, 0.029, 0.0335, 0.007, 0.007], [1.01, 0.0365, 0.0405, 0.0085, 0.004], [1.06, 0.04, 0.0435, 0.008, 0.002], [1.1, 0.0375, 0.041, 0.006, -0.001], [1.13, 0.0385, 0.043, 0.005, 0.001], [1.18, 0.043, 0.0495, 0.005, 0.004],
    ...(comManga ? [[1.24, 0.0445, 0.051, 0.005, 0.004]] : [[1.24, 0.046, 0.053, 0.005, 0.004], [1.29, 0.0495, 0.0565, 0.004, 0], [1.335, 0.0535, 0.06, -0.001, -0.003], [1.378, 0.0475, 0.056, -0.013, -0.006], [1.404, 0.035, 0.048, -0.035, -0.009], [1.418, 0.02, 0.038, -0.064, -0.011]]),
  ];
  const [y0, y1] = [B[0][0], B[B.length - 1][0]];
  const N = Math.round(18 * det);
  const L = Math.round((comManga ? 16 : 24) * det);
  m.grade(L, N, (i, j) => {
    const y = lerp(y0, y1, i / L);
    const [rx, rz, cx, cz] = curva(B, y);
    const a = (j / N) * Math.PI * 2 - Math.PI;
    // tendão do punho, osso do cotovelo atrás
    const d = 0.003 * G(y - 1.105, 0.018) * Math.max(0, -Math.cos(a)) + 0.0016 * G(y - 0.885, 0.012) * Math.max(0, -Math.cos(a - s * 0.7));
    return { p: V(ox + s * cx + (rx + d) * Math.sin(a), y, cz + (rz + d) * Math.cos(a)), u: j / N, v: i / L, k: comManga ? 1 - 0.45 * smoothstep(y, 1.17, 1.23) : 1, o: br, o2: an, p2: (1 - smoothstep(y, 1.055, 1.15)) * smoothstep(y, -1, 0), ...(y > 1.38 ? { pesos: [[br, 1 - smoothstep(y, 1.38, 1.43) * 0.7, 0, 0], [O.tronco, smoothstep(y, 1.38, 1.43) * 0.7, 0, 0]] as [number, number, number, number][] } : {}) };
  }, 'pele', (p) => V(ox + s * curva(B, p.y)[2], p.y, 0), { fecha: true });
  mao(m, det, s, an);
}

/** Mão: palma e cinco dedos, com a posição solta e a fechada. */
function mao(m: Escultura, det: number, s: number, an: number): void {
  const x0 = s * (J.ombroX + 0.006);
  const Z = 0.012;
  const N = Math.round(16 * det);
  // [altura, grossura, largura, centro z]
  const P = [[0.782, 0.0055, 0.034, 0.001], [0.786, 0.0098, 0.0385, 0.001], [0.796, 0.0122, 0.041, 0.001], [0.815, 0.0138, 0.0412, 0.001], [0.84, 0.0158, 0.0365, 0.002], [0.858, 0.0185, 0.031, 0], [0.873, 0.0212, 0.0285, -0.001]];
  const L = Math.max(6, Math.round(12 * det));
  m.grade(L + 1, N, (I, j) => {
    const i = Math.max(0, I - 1);
    const y = lerp(0.782, 0.873, i / L);
    const [rx, rz, cz] = curva(P, y);
    const a = (j / N) * Math.PI * 2 - Math.PI;
    const q = I === 0 ? 0 : 1;
    const noz = 0.0022 * G(y - 0.792, 0.008) * Math.max(0, Math.sin(a) * s) * (0.5 + 0.5 * Math.cos((Math.cos(a) * rz) / 0.0095 * Math.PI));
    return { p: V(x0 + (rx + noz) * sup(Math.sin(a), 2.6) * q, y - (I ? 0 : 0.002), Z + cz + rz * sup(Math.cos(a), 2.6) * q), u: j / N, v: 1 - i / L, o: an };
  }, 'pele', (p) => V(x0, clamp(p.y, 0.79, 0.86), Z), { fecha: true });
  // dedos: de onde sai (z), comprimento, grossura, quanto abre
  const D = [[0.0296, 0.076, 0.0101, 0.05], [0.0098, 0.085, 0.0104, 0.012], [-0.0098, 0.079, 0.0099, -0.025], [-0.0285, 0.062, 0.0088, -0.075]];
  D.forEach(([z, comp, r, abre], n) => dedo(m, det, V(x0, 0.793, Z + z), V(0, -1, abre), V(-s, 0, 0), comp, r, an, [0.2 + n * 0.05, 0.3 + n * 0.05, 0.22], [1.35, 1.75, 1.05]));
  dedo(m, det, V(x0 - s * 0.004, 0.846, Z + 0.024), V(-s * 0.22, -0.72, 0.66), V(-s * 0.75, -0.2, -0.5), 0.066, 0.0112, an, [0.05, 0.16, 0.2], [0.55, 0.75, 0.7]);
}
function dedo(m: Escultura, det: number, base: THREE.Vector3, dir: THREE.Vector3, para: THREE.Vector3, comp: number, r: number, osso: number, solta: P3, fechada: P3): void {
  const N = Math.max(5, Math.round(8 * det));
  const D = dir.clone().normalize();
  const eixo = D.clone().cross(para).normalize();
  const F = eixo.clone().cross(D).normalize();
  const parte = [0.44, 0.31, 0.25];
  // fileiras: [quanto do comprimento, raio]
  const R = [[-0.12, 1.02], [0.1, 1], [0.3, 0.95], [0.42, 1.03], [0.5, 1], [0.64, 0.9], [0.74, 0.95], [0.85, 0.88], [0.94, 0.68], [0.99, 0.3], [1, 0]].filter((_, i) => det > 0.8 || i % 2 === 0 || i > 8);
  const pose = (g: P3) => (t: number, a: number, q: number): THREE.Vector3 => {
    const p = base.clone();
    let ang = 0;
    let falta = t;
    for (let k = 0; k < 3; k++) {
      // (dobra macia em volta da junta)
      const d = Math.min(falta, parte[k]);
      ang += g[k] * (k === 2 || falta > 0 ? smoothstep(falta, -0.07, 0.07) : 0);
      if (k === 0 && t < 0) {
        p.addScaledVector(D, t * comp);
        break;
      }
      p.addScaledVector(D, Math.cos(ang) * d * comp).addScaledVector(F, Math.sin(ang) * d * comp);
      falta -= parte[k];
      if (falta <= 0) break;
    }
    const n = F.clone().multiplyScalar(Math.cos(ang)).addScaledVector(D, -Math.sin(ang));
    return p.addScaledVector(eixo, Math.sin(a) * q * r).addScaledVector(n, Math.cos(a) * q * r * 0.94);
  };
  const [A, B] = [pose(solta), pose(fechada)];
  m.grade(R.length - 1, N, (i, j) => {
    const a = (j / N) * Math.PI * 2;
    const [t, q] = R[i];
    // unha: do lado de fora da ponta, um pouco mais clara
    const unha = t > 0.76 && t < 0.98 && Math.cos(a) < -0.6;
    return { p: A(t, a, q), vai: B(t, a, q), u: 0.5 + 0.4 * Math.sin(a), v: t, k: unha ? 1.16 : i < 1 ? 0.8 : 1, o: osso };
  }, 'pele', (p) => {
    let [m2, c] = [9, base];
    for (const [t] of R) if (t < 0.9) {
      const q = A(t, 0, 0);
      if (q.distanceTo(p) < m2) [m2, c] = [q.distanceTo(p), q];
    }
    return c;
  }, { fecha: true, manda: 2, solto: true });
}

function bermuda(m: Escultura, det: number, calca: boolean): void {
  const N = Math.round(30 * det);
  const Q = [[0.76, 0.05, 0.045], [0.785, 0.128, 0.088], [0.825, 0.167, 0.112], [0.87, 0.172, 0.119], [0.915, 0.162, 0.113], [0.98, 0.148, 0.1]];
  const F = FAIXA.baixo;
  const v = (y: number) => (y - F[0]) / (F[1] - F[0]);
  /** A listra é só do lado de fora: por dentro da perna o desenho pula o pedaço dela. */
  const perna = (a: number, s: number, u: number): number => {
    if (a * s >= 0) return u;
    return 0.5 - (s * 0.2 * Math.abs(a)) / Math.PI;
  };
  const L = Math.round(10 * det);
  m.grade(L, N, (i, j) => {
    const y = lerp(0.76, 0.98, i / L);
    const [rx, rz] = curva(Q, y);
    const a = (j / N) * Math.PI * 2 - Math.PI;
    return { p: V(rx * sup(Math.sin(a), 2.4), y, rz * sup(Math.cos(a), 2.4)), u: j / N, v: v(y), k: y < 0.8 ? 0.75 : 1, o: O.quadril };
  }, 'baixo', (p) => V(0, Math.max(p.y, 0.8), 0), { fecha: true });
  for (const s of [-1, 1]) {
    const [cx, ca] = s < 0 ? [O.coxaL, O.canelaL] : [O.coxaR, O.canelaR];
    // altura, raio x, raio z, centro x (para fora), centro z
    const P = calca
      ? [[0.052, 0.071, 0.088, 0.004, 0.004], [0.075, 0.075, 0.09, 0.004, 0.002], [0.13, 0.073, 0.082, 0.003, -0.004], [0.25, 0.07, 0.078, 0.002, -0.006], [0.36, 0.0705, 0.079, 0.002, -0.004], [0.46, 0.0725, 0.082, 0.002, 0.003], [0.56, 0.079, 0.091, 0.002, 0.003], [0.68, 0.087, 0.104, 0.001, 0], [0.78, 0.0885, 0.112, 0, 0], [0.85, 0.082, 0.112, -0.002, 0], [0.905, 0.066, 0.094, -0.008, 0]]
      : [[0.492, 0.0975, 0.108, 0.008, 0.002], [0.53, 0.0965, 0.1065, 0.007, 0.002], [0.62, 0.094, 0.106, 0.004, 0.001], [0.7, 0.0925, 0.109, 0.002, 0], [0.78, 0.0905, 0.114, 0, 0], [0.85, 0.083, 0.113, -0.002, 0], [0.905, 0.066, 0.094, -0.008, 0]];
    const [y0, y1] = [P[0][0], 0.905];
    const n = Math.round(24 * det);
    const l = Math.round((calca ? 34 : 20) * det);
    m.grade(l + 1, n, (I, j) => {
      const i = Math.max(0, I - 1);
      const y = lerp(y0, y1, i / l);
      const [rx, rz, dx, cz] = curva(P, y);
      const a = (j / n) * Math.PI * 2 - Math.PI;
      let d = I === 0 ? -0.01 : 0;
      if (calca) d += 0.0045 * Math.sin(y * 118 + 2.4 * Math.sin(a + s) + s) * (G(y - 0.1, 0.075) + 0.75 * G(y - 0.47, 0.07) * (0.6 - 0.4 * Math.cos(a))) + 0.0018 * Math.sin(3 * a + y * 14);
      else d += 0.0052 * (1 - smoothstep(y, 0.5, 0.72)) * Math.sin(4 * a + 0.8 * s + 1.5 * Math.sin(a * 2)) + 0.0032 * Math.sin(y * 70 + 2 * Math.sin(a * 2 + s)) * G(y - 0.74, 0.08);
      const x = s * (J.pernaX + dx) + (rx + d) * Math.sin(a);
      // (o desenho da calça repete: a imagem só vai até o joelho)
      return {
        p: V(x, y + (I === 0 ? 0.02 : 0), cz + (rz + d) * Math.cos(a)), u: perna(a, s, j / n), uf: s > 0 ? 1 : 0.7, v: calca ? v(clamp(y, 0, 1) * 0.42 + 0.44) : v(y), k: I === 0 ? 0.32 : 1,
        o: cx, o2: y > 0.7 ? O.quadril : ca, p2: y > 0.7 ? 0.45 * smoothstep(y, 0.8, 0.905) : calca ? 1 - smoothstep(y, 0.42, 0.53) : 0.12 * (1 - smoothstep(y, 0.49, 0.56)),
      };
    }, 'baixo', (p) => V(s * J.pernaX, p.y, 0), { fecha: true, dobra: true, rumo: barra });
  }
}

function perna(m: Escultura, det: number, s: number, f: Forma): void {
  const [cx, ca, pe] = s < 0 ? [O.coxaL, O.canelaL, O.peL] : [O.coxaR, O.canelaR, O.peR];
  const px = s * (J.pernaX - 0.002);
  const calca = !!f.calca;
  const fechado = (calca && !f.aberto) || !!f.tenis;
  const P = [[0.05, 0.029, 0.037, -0.008], [0.075, 0.0285, 0.036, -0.01], [0.11, 0.0275, 0.0335, -0.011], [0.17, 0.0315, 0.0365, -0.011], [0.24, 0.0405, 0.0455, -0.013], [0.31, 0.0505, 0.0565, -0.016], [0.36, 0.0515, 0.0575, -0.013], [0.41, 0.047, 0.0515, -0.004], [0.455, 0.0485, 0.0535, 0.005], [0.49, 0.051, 0.0565, 0.009], [0.54, 0.0555, 0.0615, 0.007], [0.63, 0.064, 0.07, 0.004]];
  const topo = calca ? 0.16 : 0.63;
  const N = Math.round(18 * det);
  const L = Math.round((calca ? 5 : 26) * det);
  m.grade(L, N, (i, j) => {
    const y = lerp(0.05, topo, i / L);
    const [rx, rz, cz] = curva(P, y);
    const a = (j / N) * Math.PI * 2 - Math.PI;
    // patela, canela reta na frente, batata para dentro e tornozelo
    const d = 0.0035 * G(y - 0.485, 0.022) * G(a, 0.6) + 0.004 * G(y - 0.33, 0.06) * Math.max(0, -Math.cos(a + s * 0.7)) + 0.0045 * G(y - 0.078, 0.012) * Math.abs(Math.sin(a)) ** 6;
    const c = y < 0.1 ? 1 : 1 - smoothstep(y, 0.42, 0.53);
    return { p: V(px + (rx + d) * Math.sin(a), y, cz + (rz + d) * Math.cos(a)), u: j / N, v: i / L, k: calca ? 0.8 : 1 - 0.42 * smoothstep(y, 0.5, 0.58), o: y < 0.1 ? pe : cx, o2: ca, p2: y < 0.1 ? smoothstep(y, 0.045, 0.1) : c };
  }, fechado && calca ? 'sola' : 'pele', (p) => V(px, p.y, -0.006), { fecha: true });
  if (f.tenis && !calca) m.tubo([[0.05, 0.036, 0.042], [0.09, 0.033, 0.04], [0.15, 0.036, 0.0425], [0.2, 0.0415, 0.0475], [0.235, 0.0455, 0.0515], [0.236, 0.04, 0.045]].map(([y, rx, rz]) => ({ y, rx, rz, x: px, z: -0.011, k: 1, o: y < 0.08 ? pe : ca })), N, f.meia ? 'sola' : 'tira');
  if (fechado) sapato(m, det, s, px, pe);
  else descalco(m, det, s, px, pe);
}

/** Pé com cinco dedos, na sandália de dedo. */
function descalco(m: Escultura, det: number, s: number, px: number, pe: number): void {
  // comprimento (z): meia largura, altura de cima, desvio para fora
  const P = [[-0.068, 0.012, 0.042, 0], [-0.06, 0.024, 0.06, 0], [-0.04, 0.0305, 0.078, 0], [-0.01, 0.032, 0.083, 0], [0.03, 0.0335, 0.074, 0.001], [0.07, 0.038, 0.054, 0.003], [0.11, 0.0435, 0.039, 0.005], [0.135, 0.0435, 0.0315, 0.006], [0.15, 0.037, 0.0265, 0.006]];
  const N = Math.round(18 * det);
  const L = Math.round(16 * det);
  const y0 = 0.018;
  m.grade(L + 2, N, (I, j) => {
    const i = clamp(I - 1, 0, L);
    const z = lerp(-0.068, 0.15, i / L);
    const [rx, alto, dx] = curva(P, z);
    const a = (j / N) * Math.PI * 2 - Math.PI;
    const q = I === 0 || I === L + 2 ? 0 : 1;
    const [sn, cs] = [sup(Math.sin(a), 2.3) * q, sup(Math.cos(a), 2.3) * q];
    const h = (alto - y0) / 2;
    // o arco: mais fundo do lado de dentro
    const arco = 0.006 * G(z - 0.03, 0.04) * Math.max(0, -sn * s) * Math.max(0, -cs);
    return { p: V(px + s * dx + rx * sn, y0 + h + h * cs * (cs > 0 ? 1 - 0.18 * sn * sn : 1) + arco, z), u: j / N, v: i / L, k: 0.98, o: pe };
  }, 'pele', (p) => V(px, 0.035, clamp(p.z, -0.05, 0.13)), { fecha: true });
  const D = [[-0.021, 0.139, 0.038, 0.0128], [0.0015, 0.142, 0.033, 0.0088], [0.0165, 0.138, 0.029, 0.0083], [0.03, 0.131, 0.025, 0.0079], [0.0425, 0.121, 0.021, 0.0076]];
  const n = Math.max(6, Math.round(9 * det));
  for (const [x, z, c, r] of D) {
    const R = [[-0.3, 0.9], [0.1, 0.95], [0.45, 0.92], [0.7, 1.04], [0.9, 0.78], [1, 0]];
    const C = (t: number) => V(px + s * (x + 0.002 * t), y0 + r * 0.92 + 0.0045 * Math.sin(Math.PI * clamp(t, 0, 0.8)), z + c * t);
    m.grade(R.length - 1, n, (i, j) => {
      const [t, q] = R[i];
      const a = (j / n) * Math.PI * 2;
      return { p: C(t).add(V(Math.sin(a) * r * q, Math.cos(a) * r * q * 0.9, 0)), u: 0.5 + 0.4 * Math.sin(a), v: 0.5, k: t > 0.5 && t < 0.95 && Math.cos(a) > 0.7 ? 1.18 : i === 0 ? 0.75 : 1, o: pe };
    }, 'pele', (p) => C(clamp((p.z - z) / c, 0, 0.85)), { fecha: true });
  }
  // solado que segue o pé e a tira em V, redonda
  sola(m, det, s, px, pe, 0.0, 0.0185, 1, 'sola');
  const topo = (p: THREE.Vector3) => p.clone().sub(V(px, 0.02, p.z)).normalize();
  const no = V(px - s * 0.0085, 0.04, 0.139);
  for (const d of [-1, 1]) {
    const e = d * s;
    m.cordao([no, V(px + (e < 0 ? -s * 0.02 : s * 0.012), 0.047, 0.112), V(px + d * 0.034, 0.05, 0.075), V(px + d * 0.0425, 0.036, 0.045), V(px + d * 0.043, 0.014, 0.024)], 0.0062, 0.003, Math.max(5, Math.round(7 * det)), 'tira', () => [pe], topo);
  }
  m.cordao([no.clone().setY(0.018), no.clone().setY(0.028), no.clone().setY(0.0395)], 0.003, 0.003, 5, 'tira', () => [pe], () => V(1, 0, 0));
}

function sola(m: Escultura, det: number, s: number, px: number, pe: number, y0: number, y1: number, g: number, r: Regiao): void {
  const N = Math.round(26 * det);
  const beira = (a: number): [number, number] => {
    const c = Math.cos(a);
    const z = 0.0535 + 0.13 * c;
    const larg = c > 0 ? 0.0475 - 0.004 * c : 0.0405 + 0.007 * (1 + c);
    return [px + s * (0.004 + 0.006 * Math.max(0, c)) + sup(Math.sin(a), 2.5) * larg * g - s * 0.004 * G(z - 0.03, 0.03) * 0, z * (g > 1 ? 1.01 : 1)];
  };
  const F = [[0, y0 + 0.001], [0.94, y0], [1, y0 + 0.004], [1, y1 - 0.003], [0.97, y1], [0, y1]];
  m.grade(F.length - 1, N, (i, j) => {
    const a = (j / N) * Math.PI * 2 - Math.PI;
    const [q, y] = F[i];
    const [x, z] = beira(a);
    return { p: V(px + (x - px) * q, y, 0.0535 + (z - 0.0535) * q), u: j / N, v: i / 5, k: i < 2 ? 0.5 : i < 4 ? 0.85 : 1, o: pe };
  }, r, (p) => V(clamp(p.x, px - 0.03, px + 0.03), (y0 + y1) / 2, clamp(p.z, -0.05, 0.15)), { fecha: true });
}

/** Tênis ou sapato: solado grosso, cabedal, língua e cadarço. */
function sapato(m: Escultura, det: number, s: number, px: number, pe: number): void {
  sola(m, det, s, px, pe, 0, 0.026, 1.1, 'sola');
  const P = [[-0.077, 0.02, 0.06, 0], [-0.068, 0.034, 0.088, 0], [-0.04, 0.04, 0.1, 0], [0.0, 0.041, 0.098, 0], [0.04, 0.0415, 0.084, 0.002], [0.08, 0.046, 0.064, 0.004], [0.12, 0.0495, 0.052, 0.007], [0.155, 0.045, 0.045, 0.008], [0.178, 0.028, 0.036, 0.007], [0.186, 0.01, 0.028, 0.006]];
  const N = Math.round(20 * det);
  const L = Math.round(20 * det);
  m.grade(L + 2, N, (I, j) => {
    const i = clamp(I - 1, 0, L);
    const z = lerp(-0.077, 0.186, i / L);
    const [rx, alto, dx] = curva(P, z);
    const a = (j / N) * Math.PI * 2 - Math.PI;
    const q = I === 0 || I === L + 2 ? 0 : 1;
    const [sn, cs] = [sup(Math.sin(a), 2.4) * q, sup(Math.cos(a), 2.4) * q];
    const h = (alto - 0.012) / 2;
    return { p: V(px + s * dx + rx * sn, 0.012 + h + h * cs, z), u: j / N, v: i / L, k: 1, o: pe };
  }, 'tira', (p) => V(px, 0.035, clamp(p.z, -0.05, 0.15)), { fecha: true });
  for (let i = 0; i < 4; i++) {
    const z = 0.045 + i * 0.02;
    const y = curva(P, z)[1];
    m.cordao([V(px - 0.022, y - 0.006, z - 0.003), V(px + s * 0.002, y + 0.002, z), V(px + 0.024, y - 0.006, z + 0.003)], 0.0032, 0.0022, 5, 'sola', () => [pe], () => V(0, 1, 0.3));
  }
}

/** O que só ele usa: a corrente com a medalha e a fita no pulso. */
function enfeites(m: Escultura, det: number, nu: boolean): void {
  const T = nu ? NU : CAMISA;
  const peito = (x: number, y: number, tras = false): THREE.Vector3 => {
    const [rx, zf, zb] = curva(T, y);
    const sn = clamp(Math.abs(x) / rx, 0, 1);
    const cs = (1 - sn ** 2.45) ** (1 / 2.45);
    return V(x, y, (zf - zb) / 2 + ((zf + zb) / 2) * cs * (tras ? -1 : 1) + (tras ? -0.003 : 0.0035));
  };
  /** Um pouco para fora do pano, na direção em que ele está virado. */
  const pouso = (x: number, y: number): THREE.Vector3 => {
    const p = peito(x, y);
    const e = 0.004;
    const n = V(-(peito(x + e, y).z - peito(x - e, y).z), -(peito(x, y + e).z - peito(x, y - e).z), 2 * e).normalize();
    return p.addScaledVector(n, 0.0035);
  };
  const g = nu ? -0.012 : 0;
  const lado = (s: number) => [pouso(s * 0.013, 1.3), pouso(s * 0.03, 1.338), pouso(s * 0.046, 1.376), pouso(s * 0.059, 1.41), pouso(s * 0.069, 1.436), V(s * (0.0805 + g), 1.457, 0.008), V(s * (0.077 + g), 1.4715, -0.03), V(s * (0.053 + g), 1.474, -0.071)];
  const volta = [pouso(0, 1.289), ...lado(1), V(0, 1.4735, -0.085 - g), ...lado(-1).reverse()];
  m.cordao(volta, 0.0021, 0.0021, Math.max(4, Math.round(6 * det)), 'metal', () => [O.tronco], (p) => V(p.x, 0.2, p.z + 0.02).normalize(), true);
  const c = peito(0, 1.274).add(V(0, 0, 0.0025));
  const n = Math.round(16 * det);
  m.grade(4, n, (i, j) => {
    const a = (j / n) * Math.PI * 2;
    const [q, z] = [[1, -0.0015], [1.02, 0.0005], [0.9, 0.0022], [0.8, 0.0013], [0, 0.0016]][i];
    return { p: c.clone().add(V(Math.sin(a) * 0.0135 * q, Math.cos(a) * 0.0155 * q, z)), u: 0.5 + Math.sin(a) * q * 0.45, v: 0.5 + Math.cos(a) * q * 0.45, k: i === 3 ? 0.75 : 1, o: O.tronco };
  }, 'metal', () => c.clone().add(V(0, 0, -0.01)), { fecha: true, solto: true });
  // fita no pulso esquerdo da pessoa (x positivo), com as duas pontas soltas
  const x = J.ombroX + 0.006;
  const an = O.antebracoR;
  const N = Math.round(18 * det);
  m.grade(3, N, (i, j) => {
    const a = (j / N) * Math.PI * 2;
    const g = [0, 0.0022, 0.0022, 0][i];
    return { p: V(x + (0.0218 + g) * Math.sin(a), 0.884 + [0, 0.0006, 0.0082, 0.009][i] + 0.002 * Math.sin(a), 0.0105 + (0.0288 + g) * Math.cos(a)), u: 0.86, v: 0.1, o: an };
  }, 'metal', (p) => V(x, p.y, 0.0105), { fecha: true });
  for (const d of [-1, 1]) m.folha([[x + 0.0235, 0.89, 0.018], [x + 0.0238, 0.89, 0.025], [x + 0.027, 0.852, 0.024 + d * 0.01], [x + 0.026, 0.852, 0.017 + d * 0.01]], [1, 0.1, d * 0.2], 'metal', an, 1, [[0.86, 0.1], [0.86, 0.1], [0.86, 0.1], [0.86, 0.1]], true);
}

function monta(f: Forma): THREE.BufferGeometry {
  const m = new Escultura();
  const det = f.fino ?? 1;
  const S = rosteia({});
  const naPele = (a: number, y: number): [THREE.Vector3, THREE.Vector3] => {
    const p = S(a, y);
    const e = 0.004;
    const n = S(a + 0.05, y).sub(S(a - 0.05, y)).cross(S(a, Math.min(1.7779, y + e)).sub(S(a, y - e)));
    if (n.lengthSq() < 1e-13) n.set(0, 1, 0);
    if (n.dot(V(p.x, p.y - 1.66, p.z + 0.012)) < 0) n.negate();
    return [p, n.normalize()];
  };
  cabeca(m, det, S);
  if (f.cabeca === 'bone' || f.cabeca === 'tras') bone(m, det, f.cabeca === 'tras');
  else chapeu(m, f.cabeca);
  sobreA(naPele, () => {
    if (f.cabeca === 'curto' && !f.rente) cabeleira(m, f.corte);
    if (f.barba) barbada(m, f.barba);
  });
  tronco(m, det, !!f.nu);
  if (f.gola) {
    m.tubo([[1.476, 0.069, 0.064, 0.7, 0.65], [1.48, 0.073, 0.068, 1, 0.6], [1.463, 0.089, 0.078, 1, 0.55], [1.436, 0.117, 0.088, 1, 0.5], [1.429, 0.114, 0.083, 0.6, 0.45]].map(([y, rx, rz, k, v]) => ({ y, rx, rz, z: -0.012, o: O.tronco, k, v })), Math.round(26 * det), 'manga', { e: 2.3 });
  }
  for (const s of [-1, 1]) {
    if (f.manga) manga(m, det, s);
    braco(m, det, s, f.manga);
    perna(m, det, s, f);
  }
  bermuda(m, det, !!f.calca);
  enfeites(m, det, !!f.nu);
  for (let v = 0; v < m.pos.length / 3; v++) {
    let c = 0;
    for (let k = 0; k < 4; k++) if (m.si[v * 4 + k] === O.cabeca) c += m.sw[v * 4 + k];
    m.pos[v * 3 + 1] -= PESCOCO * c;
  }
  return m.geometria();
}
montaCom(monta);
