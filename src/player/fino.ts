import * as THREE from 'three';
import { FAIXA, JUNTA as J, Malha, OSSO as O, PESCOCO_FINO, barbada, cabeleira, chapeu, montaCom, sobreA, type Forma, type Regiao } from './corpo';
import { montaCabeca, peleVirada, remapa } from './cabeca';
import { MAO_Z, FALANGE, X, dedos, eixos, junta, ossoDoDedo } from './esqueleto';
import { G, V, clamp, curva, grade, lerp, smin, smoothstep, sup, type Pesos } from './peca';

/**
 * O corpo esculpido, para quem fica perto da câmera: rosto com olhos e pálpebras, orelhas, mãos com
 * dedos, pés e roupa larga que cai. Usa os mesmos ossos, as mesmas regiões da imagem e os mesmos
 * cortes de cabelo do corpo simples (corpo.ts). Tudo em metros, frente para +z.
 */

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
  /** Onde duas partes se fundem, o lado de fora é o das duas juntas; `nk` é quanto. */
  n?: THREE.Vector3;
  nk?: number;
}

class Escultura extends Malha {
  /** Uma grade de pontos vira pano, com a normal tirada dos vizinhos. `centro`: o lado de dentro. */
  grade(L: number, N: number, f: (i: number, j: number) => Ponto, r: Regiao, centro: (p: THREE.Vector3) => THREE.Vector3, op: { fecha?: boolean; solto?: boolean; dobra?: boolean; forro?: number; rumo?: (i: number, p: THREE.Vector3) => THREE.Vector3 | null } = {}): void {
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
      if (q.n && q.nk) n.lerp(q.n, q.nk).normalize();
      // (na costura o desenho vai até a outra beirada)
      // (na pele ele vai e volta, para não aparecer emenda)
      const u = !op.fecha || op.solto ? q.u : r === 'pele' ? 1 - Math.abs((2 * j) / N - 1) : j === N ? (q.uf ?? q.u + 1) : q.u;
      const v = this.vert(q.p, n, r, u, q.v, q.k ?? 1, q.o, q.o2, q.p2);
      if (q.pesos) q.pesos.forEach(([a, b], w) => ((this.si[v * 4 + w] = a), (this.sw[v * 4 + w] = b)));
    }));
    // (a volta da barra, fileira 0, olha para dentro)
    for (let i = op.forro ? 1 : 0; i < L; i++) for (let j = 0; j < N; j++) {
      const q = base + i * (N + 1) + j;
      this.tri(q, q + 1, q + N + 1);
      this.tri(q + 1, q + N + 2, q + N + 1);
    }
    if (!op.forro) return;
    // forro: o avesso do pano, para não ver através da manga e da bermuda
    const f0 = this.pos.length / 3;
    const [p, n] = [V(0, 0, 0), V(0, 0, 0)];
    for (let i = 1; i <= op.forro + 1; i++) for (let j = 0; j <= N; j++) {
      const v = base + i * (N + 1) + j;
      p.fromArray(this.pos, v * 3);
      const dentro = centro(p).setY(p.y).sub(p).normalize();
      if (i > 1) p.addScaledVector(dentro, 0.004);
      n.copy(dentro);
      this.pos.push(p.x, p.y, p.z);
      this.nor.push(n.x, n.y, n.z);
      this.uv.push(this.uv[v * 2], this.uv[v * 2 + 1]);
      const k = i === 1 ? 0.6 : 0.34;
      this.cor.push(k, k, k);
      for (let q = 0; q < 4; q++) this.si.push(this.si[v * 4 + q]), this.sw.push(this.sw[v * 4 + q]);
    }
    for (let i = 0; i < op.forro; i++) for (let j = 0; j < N; j++) {
      const q = f0 + i * (N + 1) + j;
      this.tri(q, q + 1, q + N + 1);
      this.tri(q + 1, q + N + 2, q + N + 1);
    }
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
}
const maisPerto = (c: THREE.CatmullRomCurve3, p: THREE.Vector3): number => {
  let [m, q] = [9, 0];
  for (let i = 0; i <= 40; i++) {
    const d = c.getPoint(i / 40).distanceTo(p);
    if (d < m) [m, q] = [d, i / 40];
  }
  return q;
};

// ------------------------------------------------------------------ boné

/** Boné com a copa armada, aba curva e grossa, usado um pouco de lado. */
function bone(m: Escultura, det: number, tras: boolean): void {
  const N = Math.round(36 * det);
  const L = Math.max(6, Math.round(12 * det));
  const giro = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tras ? 0.1 : -0.075, (tras ? Math.PI : 0) + 0.2, 0.06, 'YXZ'));
  const C = V(0, 1.7085, -0.0065);
  const poe = (p: THREE.Vector3) => p.applyMatrix4(giro).add(C);
  const copa = (a: number, t: number): THREE.Vector3 => {
    const f = Math.max(0, Math.cos(a));
    const e = t * (Math.PI / 2);
    // a frente é armada: sobe reta e só depois deita
    const r = Math.cos(e) ** lerp(0.86, 0.62, f);
    const y = -0.014 + 0.004 * f + (0.106 + 0.004 * f) * Math.sin(e);
    return V((0.0832 + 0.0015 * Math.sin(Math.PI * t)) * r * sup(Math.sin(a), 2.15), y, (0.107 + 0.004 * f * Math.sin(Math.PI * t)) * r * sup(Math.cos(a), 2.15) - 0.004 * t);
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
const CAMISA = [[0.812, 0.196, 0.139, 0.135], [0.86, 0.191, 0.135, 0.132], [0.96, 0.176, 0.122, 0.118], [1.06, 0.172, 0.119, 0.112], [1.16, 0.175, 0.122, 0.112], [1.25, 0.184, 0.127, 0.114], [1.32, 0.186, 0.118, 0.112], [1.365, 0.18, 0.1, 0.103], [1.4, 0.156, 0.081, 0.094], [1.434, 0.12, 0.067, 0.09], [1.46, 0.09, 0.056, 0.085], [1.481, 0.0705, 0.05, 0.079]];
const NU = [[0.88, 0.16, 0.108, 0.115], [0.96, 0.15, 0.1, 0.103], [1.06, 0.143, 0.098, 0.093], [1.16, 0.149, 0.103, 0.099], [1.25, 0.161, 0.113, 0.107], [1.32, 0.168, 0.107, 0.108], [1.365, 0.168, 0.09, 0.1], [1.4, 0.15, 0.073, 0.091], [1.434, 0.112, 0.059, 0.087], [1.46, 0.08, 0.048, 0.08], [1.481, 0.058, 0.042, 0.072]];

/** Distância (mais ou menos) até a superfície de uma parte do corpo; negativa por dentro. */
type Campo = (p: THREE.Vector3) => number;
/** Uma parte feita de fatias: para cada altura, meia largura, frente, fundo e onde fica o meio. */
const fatias = (y0: number, y1: number, e: number, f: (y: number) => [rx: number, zf: number, zb: number, cx: number, cz: number]): Campo => (p) => {
  const y = clamp(p.y, y0, y1);
  const [rx, zf, zb, cx, cz] = f(y);
  const rz = (zf + zb) / 2;
  const q = (Math.abs((p.x - cx) / rx) ** e + Math.abs((p.z - cz - (zf - zb) / 2) / rz) ** e) ** (1 / e);
  const d = (q - 1) * Math.min(rx, rz);
  const dy = Math.abs(p.y - y);
  return dy ? Math.hypot(Math.max(0, d), dy) + Math.min(0, d) : d;
};
const doTronco = (nu: boolean): Campo => {
  const T = nu ? NU : CAMISA;
  return fatias(T[0][0], T[T.length - 1][0], 2.45, (y) => [...(curva(T, y) as [number, number, number]), 0, 0]);
};
const rumoDe = (F: Campo, p: THREE.Vector3): THREE.Vector3 => {
  const e = 0.0015;
  const d = (x: number, y: number, z: number) => F(V(p.x + x, p.y + y, p.z + z)) - F(V(p.x - x, p.y - y, p.z - z));
  const n = V(d(e, 0, 0), d(0, e, 0), d(0, 0, e));
  return n.lengthSq() > 1e-12 ? n.normalize() : V(0, 1, 0);
};
/**
 * Funde duas partes numa pele só: o ponto anda até a superfície das duas juntas, com a passagem macia
 * de `k` metros; o pedaço que fica por dentro da outra se esconde. `h` é quanto vale (0 não funde).
 */
function funde(p: THREE.Vector3, meu: Campo, outro: Campo, k: number, h = 1): { n: THREE.Vector3; nk: number } {
  if (h <= 0 || outro(p) > k * 1.6) return { n: V(0, 1, 0), nk: 0 };
  const F: Campo = (q) => smin(meu(q), outro(q), k);
  const q = p.clone();
  let n = V(0, 1, 0);
  for (let i = 0; i < 6; i++) {
    n = rumoDe(F, q);
    q.addScaledVector(n, -clamp(F(q), -0.03, 0.03) * 0.9);
  }
  const s = meu(q) - outro(q);
  if (s > 0) q.addScaledVector(n, -Math.min(0.026, s * 0.9));
  p.lerp(q, h);
  return { n, nk: h * (1 - smoothstep(Math.abs(s), k * 0.6, k * 1.4)) };
}
/** Quanto a pele em volta do ombro é do braço: a mesma conta para o tronco e para o braço. */
const doBraco = (p: THREE.Vector3, T: Campo, B: Campo): number => smoothstep(T(p) - B(p), -0.055, 0.045);
/** No ombro a passagem é larga em cima e bem curta na axila: assim a pele dos dois lados anda junta e não rasga. */
const doOmbro = (p: THREE.Vector3, T: Campo, B: Campo): number => {
  const w = lerp(0.012, 0.05, smoothstep(p.y, 1.24, 1.37));
  return smoothstep(T(p) - B(p), -w, w);
};

/** A volta do pano para dentro, na barra, olha para baixo. */
const barra = (i: number) => (i === 0 ? V(0, -1, 0) : null);

/** Manga: altura, raio x, raio z, centro x (para fora), centro z, quanto é do braço. */
const MANGA = [[1.172, 0.058, 0.069, 0.008, 0.002, 1], [1.2, 0.059, 0.069, 0.007, 0.001, 1], [1.28, 0.0575, 0.066, 0.002, 0, 1], [1.33, 0.056, 0.063, -0.006, -0.003, 0.95], [1.372, 0.051, 0.058, -0.018, -0.007, 0.75], [1.4, 0.042, 0.05, -0.036, -0.011, 0.45], [1.418, 0.028, 0.038, -0.058, -0.014, 0.15], [1.426, 0.004, 0.006, -0.072, -0.015, 0.1]];
/** Braço, do punho ao ombro: altura, raio x, raio z, centro x (para fora), centro z. */
const BRACO = [
  [0.868, 0.0212, 0.0285, 0.006, 0.011], [0.9, 0.0225, 0.0285, 0.006, 0.01], [0.95, 0.0285, 0.0325, 0.007, 0.007], [1.01, 0.0365, 0.04, 0.0085, 0.004], [1.055, 0.0405, 0.0435, 0.008, 0.002], [1.1, 0.0375, 0.0405, 0.006, -0.001], [1.13, 0.038, 0.0425, 0.005, 0.001], [1.18, 0.041, 0.049, 0.008, 0.004], [1.235, 0.043, 0.0525, 0.008, 0.004],
  [1.28, 0.0455, 0.0545, 0.006, 0.001], [1.325, 0.051, 0.058, -0.002, -0.003], [1.365, 0.0485, 0.056, -0.013, -0.006], [1.395, 0.0395, 0.049, -0.031, -0.01], [1.414, 0.026, 0.038, -0.056, -0.013],
];
const campoDoBraco = (T: number[][], s: number): Campo => fatias(T[0][0], T[T.length - 1][0], 2, (y) => {
  const [rx, rz, cx, cz] = curva(T, y);
  return [rx, rz, rz, s * (J.ombroX + cx), cz];
});

function tronco(m: Escultura, det: number, nu: boolean): void {
  const T = nu ? NU : CAMISA;
  const N = Math.round(40 * det);
  const L = Math.round(30 * det);
  const [y0, y1] = [T[0][0], T[T.length - 1][0]];
  const F = FAIXA.tronco;
  const meu = doTronco(nu);
  const bracos = [-1, 1].map((s) => campoDoBraco(nu ? BRACO : MANGA, s));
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
      if (cs > 0) d += 0.0032 * G(y - (1.417 + 0.1 * X), 0.008) * smoothstep(X, 0.012, 0.03) * (1 - smoothstep(X, 0.12, 0.16)) - 0.0026 * G(y - (1.434 + 0.1 * X), 0.01) * smoothstep(X, 0.03, 0.05) + 0.009 * Math.exp(-(((X - 0.07) / 0.055) ** 2) - ((y - 1.268) / 0.045) ** 2) - 0.003 * G(X, 0.012) * smoothstep(y, 0.98, 1.05) - 0.003 * Math.exp(-(((X - 0.055) / 0.05) ** 2) - ((y - 1.205) / 0.012) ** 2) + 0.0022 * G(X - 0.034, 0.026) * Math.cos((y - 1.0) * 95) * smoothstep(y, 0.98, 1.0) * (1 - smoothstep(y, 1.14, 1.19));
      else d += 0.006 * Math.exp(-(((X - 0.085) / 0.045) ** 2) - ((y - 1.28) / 0.07) ** 2) - 0.004 * G(X, 0.014) * smoothstep(1.36 - y, 0, 0.05);
    } else {
      // o pano cai do ombro, junta na cintura e abre em pregas na barra
      const solto = 1 - smoothstep(y, 0.86, 1.22);
      d += 0.0062 * solto * (Math.sin(5 * a + 1.4 * Math.sin(2 * a + 0.6)) + 0.45 * Math.sin(11 * a + 3 * y * 9));
      d += 0.0032 * G(y - 1.05, 0.12) * Math.sin(y * 85 + 2.2 * Math.sin(2 * a + 0.4) + 1.6 * Math.cos(3 * a)) * (0.5 + 0.5 * Math.abs(sn));
      d += 0.0024 * G(y - 1.27, 0.08) * Math.sin(30 * (p.x * 0.8 + (y - 1.27)) * Math.sign(p.x || 1) + 1) * Math.abs(sn);
      if (I === 0) d -= 0.012;
    }
    // o ombro sai do tronco sem emenda
    const outro = bracos[p.x < 0 ? 0 : 1];
    const h = smoothstep(y, 1.25, 1.34);
    const { n, nk } = funde(p, meu, outro, 0.06, h);
    if (nk) fora.lerp(n, nk).normalize();
    const pb = smoothstep(y, 1.255, 1.31) * doOmbro(p, meu, outro);
    p.addScaledVector(fora, d * (1 - 0.6 * nk));
    if (!nu && I === 0) p.y += 0.018;
    if (!nu && i === 0) p.y += 0.004 * Math.sin(2 * a + 1);
    // (a parte mais comprida da camisa cabe na mesma imagem)
    const Y = y < 1 && !nu ? lerp(0.875, 1, (y - y0) / (1 - y0)) : y;
    const q: Ponto = { p, u: j / N, v: (Y - F[0]) / (F[1] - F[0]), k: (nu ? 1 : I === 0 ? 0.35 : 1) * (y > 1.45 ? 0.85 : 1), o: O.quadril, o2: O.tronco, p2: smoothstep(y, 0.92, 1.02), n, nk };
    if (pb > 0.01) q.pesos = [[O.tronco, 1 - pb, 0, 0], [p.x < 0 ? O.bracoL : O.bracoR, pb, 0, 0]];
    if (y < 0.93 && !nu) {
      const c = 0.88 * smoothstep(0.93 - y, 0, 0.1);
      const e = smoothstep(p.x, -0.07, 0.07);
      q.pesos = [[O.quadril, 1 - c, 0, 0], [O.coxaL, c * (1 - e), 0, 0], [O.coxaR, c * e, 0, 0]];
    }
    return q;
  }, 'tronco', (p) => V(0, p.y, 0), { fecha: true, dobra: !nu, forro: nu ? 0 : Math.round(L * 0.22), rumo: nu ? undefined : barra });
}

function manga(m: Escultura, det: number, s: number): void {
  const br = s < 0 ? O.bracoL : O.bracoR;
  const ox = s * J.ombroX;
  const M = MANGA;
  const [T, B] = [doTronco(false), campoDoBraco(MANGA, s)];
  const N = Math.round(22 * det);
  const L = Math.round(16 * det);
  m.grade(L + 1, N, (I, j) => {
    const i = Math.max(0, I - 1);
    const y = lerp(1.172, 1.426, i / L);
    const [rx, rz, cx, cz, pb] = curva(M, y);
    const a = (j / N) * Math.PI * 2 - Math.PI;
    const solto = 1 - smoothstep(y, 1.17, 1.36);
    const d = 0.0042 * solto * Math.sin(4 * a + 1.1 * s) + 0.0026 * Math.sin(y * 105 + 2 * Math.sin(a * 2 + s)) * G(y - 1.29, 0.07) - (I === 0 ? 0.009 : 0);
    const p = V(ox + s * cx + (rx + d) * Math.sin(a), y + (I === 0 ? 0.02 : 0) + 0.006 * solto * Math.cos(a + 0.4), cz + (rz + d) * Math.cos(a));
    const h = smoothstep(y, 1.24, 1.33);
    const f = funde(p, B, T, 0.06, h);
    return { p, u: j / N, v: 1 - i / L, k: I === 0 ? 0.35 : 1, o: O.tronco, o2: br, p2: lerp(pb, doOmbro(p, T, B), smoothstep(y, 1.255, 1.31)), ...f };
  }, 'manga', (p) => V(ox + s * curva(M, p.y)[2], Math.min(p.y, 1.395), 0), { fecha: true, dobra: true, forro: Math.round(L * 0.45), rumo: barra });
}

function braco(m: Escultura, det: number, s: number, comManga: boolean): void {
  const br = s < 0 ? O.bracoL : O.bracoR;
  const an = s < 0 ? O.antebracoL : O.antebracoR;
  const ox = s * J.ombroX;
  const B = comManga ? BRACO.slice(0, 9) : BRACO;
  const [T, C] = [doTronco(true), campoDoBraco(BRACO, s)];
  const [y0, y1] = [B[0][0], B[B.length - 1][0]];
  const N = Math.round(18 * det);
  const L = Math.round((comManga ? 16 : 24) * det);
  m.grade(L, N, (i, j) => {
    const y = lerp(y0, y1, i / L);
    const [rx, rz, cx, cz] = curva(B, y);
    const a = (j / N) * Math.PI * 2 - Math.PI;
    // tendão do punho, osso do cotovelo atrás
    const [frente, atras, lado] = [Math.max(0, Math.cos(a)), Math.max(0, -Math.cos(a)), Math.sin(a) * s];
    const d = 0.0045 * G(y - 1.2, 0.042) * frente ** 2 + 0.0038 * G(y - 1.235, 0.05) * atras ** 2 - 0.0022 * G(y - 1.29, 0.02) * Math.max(0, lado) + 0.0025 * G(y - 1.045, 0.035) * Math.max(0, lado) + 0.003 * G(y - 1.105, 0.018) * atras + 0.0016 * G(y - 0.885, 0.012) * Math.max(0, -Math.cos(a - s * 0.7));
    const p = V(ox + s * cx + (rx + d) * Math.sin(a), y, cz + (rz + d) * Math.cos(a));
    const q: Ponto = { p, u: j / N, v: i / L, k: comManga ? 1 - 0.45 * smoothstep(y, 1.17, 1.23) : 1, o: br, o2: an, p2: 1 - smoothstep(y, 1.045, 1.16) };
    const h = comManga ? 0 : smoothstep(y, 1.24, 1.33);
    if (h) {
      Object.assign(q, funde(p, C, T, 0.06, h));
      const pb = lerp(1, doOmbro(p, T, C), smoothstep(y, 1.255, 1.31));
      q.pesos = [[br, pb, 0, 0], [O.tronco, 1 - pb, 0, 0]];
    }
    return q;
  }, 'pele', (p) => V(ox + s * curva(B, p.y)[2], p.y, 0), { fecha: true });
}

/** Mão: palma com as almofadas do polegar e do mindinho, tendões, e cinco dedos com três juntas cada. */
function mao(m: Malha, det: number, s: number): void {
  const x0 = s * (J.ombroX + 0.006);
  const L = s < 0 ? 0 : 1;
  const mo = X.maoL + L;
  const an = X.torceL + L;
  const fina = det > 0.8;
  const D = dedos(s);
  // [altura, grossura, largura, centro z]
  const P = [[0.7875, 0.0075, 0.0365, 0.0005], [0.793, 0.0112, 0.0392, 0.0005], [0.803, 0.0128, 0.0402, 0.001], [0.818, 0.0138, 0.0395, 0.0015], [0.835, 0.0152, 0.037, 0.002], [0.85, 0.0168, 0.0325, 0.001], [0.862, 0.0185, 0.0295, 0], [0.876, 0.0205, 0.0283, -0.001]];
  const [y0, y1] = [0.7875, 0.876];
  const [l, N] = fina ? [14, 28] : [7, 16];
  grade(l + 2, N, (I, j) => {
    const i = Math.max(0, I - 2);
    const y = lerp(y0, y1, i / l);
    const [rx, rz, cz] = curva(P, y);
    const a = (j / N) * Math.PI * 2 - Math.PI;
    const q = [0, 0.72][I] ?? 1;
    const [sn, cs] = [Math.sin(a) * s, Math.cos(a)];
    const z = cz + rz * sup(cs, 2.5) * q;
    // costas: nós e tendões até o punho; palma: as duas almofadas e a cova do meio
    let d = 0;
    if (sn > 0) {
      for (const f of D.slice(0, 4)) {
        const zf = lerp(f.base[2] - MAO_Z, (f.base[2] - MAO_Z) * 0.45, smoothstep(y, 0.8, 0.866));
        d += sn * (0.0024 * G(z - zf, 0.0058) * G(y - f.base[1] - 0.001, 0.0085) + 0.0009 * G(z - zf, 0.0032) * smoothstep(y, 0.798, 0.812) * (1 - smoothstep(y, 0.848, 0.868)));
      }
    }
    const palma = Math.max(0, -sn);
    d += palma * (0.0062 * G(z - 0.021, 0.0135) * G(y - 0.834, 0.019) + 0.0036 * G(z + 0.0215, 0.012) * G(y - 0.838, 0.021) + 0.0022 * G(y - 0.799, 0.007) - 0.0028 * G(z + 0.001, 0.011) * G(y - 0.824, 0.013));
    const w = smoothstep(y, 0.858, 0.878);
    const pesos: Pesos = [[mo, 1 - w * 0.5], [an, w * 0.5]];
    // a dobra entre os dedos e a palma acompanha um pouco a primeira junta
    if (y < 0.803 && sn > -0.6) {
      const e = 0.35 * (1 - smoothstep(y, 0.79, 0.803)) * Math.max(0, sn);
      const f = D.slice(0, 4).map((x, n) => [n, Math.abs(x.base[2] - MAO_Z - z)]).sort((x, k) => x[1] - k[1])[0][0];
      pesos[0][1] -= e;
      pesos.push([ossoDoDedo(L as 0 | 1, f, 0), e]);
    }
    return { p: V(x0 + s * sup(sn, 2.5) * (rx + d) * q, y + (I < 2 ? -0.0025 + 0.0007 * I : 0), MAO_Z + z), u: j / N, v: 1 - i / l, w: pesos, k: 1 - 0.1 * palma * G(y - 0.822, 0.012) };
  }, 'pele', (p) => V(x0, clamp(p.y, 0.797, 0.86), MAO_Z), { fecha: true }).entra(m);

  D.forEach((d, n) => {
    const { D: dir, eixo, F } = eixos(d);
    const pol = n === 4;
    const n1 = fina ? 14 : 8;
    // [quanto do comprimento, raio]: os nós são mais grossos, a ponta é redonda
    const R = (fina
      ? [[-0.2, 0.98], [-0.08, 1.04], [0.05, 1.05], [0.17, 0.99], [0.3, 0.95], [0.39, 1], [0.45, 1.04], [0.51, 1], [0.6, 0.91], [0.68, 0.93], [0.75, 0.97], [0.81, 0.92], [0.87, 0.9], [0.92, 0.82], [0.96, 0.65], [0.985, 0.42], [1, 0]]
      : [[-0.16, 1], [0.08, 1.03], [0.28, 0.95], [0.45, 1.03], [0.6, 0.91], [0.75, 0.96], [0.88, 0.89], [0.96, 0.62], [1, 0]]).map(([t, q]) => [t, t < 0.1 && pol ? q * 1.18 : q]);
    // (o polegar nasce de dentro da palma)
    if (pol) R.unshift([-0.62, 0.2], [-0.44, 0.7]);
    const J3 = [0, 1, 2].map((k) => junta(d, k));
    const cortes = [0, FALANGE[0], FALANGE[0] + FALANGE[1]];
    /** O meio do dedo em `t` e o giro dele, com a dobra macia em volta de cada junta. */
    const meio = (t: number): [THREE.Vector3, number] => {
      const k = t < cortes[1] ? 0 : t < cortes[2] ? 1 : 2;
      const [p, a0] = J3[k];
      const a = a0 + d.solta[k];
      const c = p.clone().addScaledVector(dir, Math.cos(k || t > 0 ? a : 0) * (t - cortes[k]) * d.comp).addScaledVector(F, Math.sin(k || t > 0 ? a : 0) * (t - cortes[k]) * d.comp);
      let g = 0;
      for (let e = 0; e < 3; e++) g += d.solta[e] * smoothstep(t, cortes[e] - 0.09, cortes[e] + 0.09);
      return [c, g];
    };
    const ponto = (t: number, a: number, q: number): THREE.Vector3 => {
      const [c, g] = meio(t);
      const nn = F.clone().multiplyScalar(Math.cos(g)).addScaledVector(dir, -Math.sin(g));
      const cs = Math.cos(a);
      // polpa cheia do lado de dentro da ponta, nós do lado de fora
      const polpa = cs > 0 ? 1 + 0.12 * G(t - 0.86, 0.09) + 0.06 * G(t - 0.6, 0.07) + 0.06 * G(t - 0.24, 0.1) - 0.09 * (G(t - 0.45, 0.025) + G(t - 0.75, 0.025)) : 0.95 + 0.05 * (G(t - 0.45, 0.05) + G(t - 0.75, 0.04)) - 0.1 * G(t - 0.92, 0.07);
      return c.addScaledVector(eixo, Math.sin(a) * q * d.r).addScaledVector(nn, cs * q * d.r * 0.96 * polpa);
    };
    const pesos = (t: number): Pesos => {
      const b = cortes.map((c, k) => smoothstep(t, c - (k ? 0.07 : 0.2), c + (k ? 0.07 : 0.12)));
      return [[mo, 1 - b[0]], [ossoDoDedo(L as 0 | 1, n, 0), b[0] - b[1]], [ossoDoDedo(L as 0 | 1, n, 1), b[1] - b[2]], [ossoDoDedo(L as 0 | 1, n, 2), b[2]]];
    };
    grade(R.length - 1, n1, (i, j) => {
      const a = (j / n1) * Math.PI * 2;
      const [t, q] = R[i];
      // dobrinhas nas juntas, mais escuras
      const vinco = 0.16 * Math.max(0, Math.cos(a)) * (G(t - 0.45, 0.03) + G(t - 0.75, 0.03) + G(t - 0.02, 0.04));
      return { p: ponto(t, a, q), u: 0.5 + 0.4 * Math.sin(a), v: 0.1 + 0.8 * t, k: (i < 1 ? 0.8 : 1) - vinco, w: pesos(t) };
    }, 'pele', (p) => {
      let [m2, c] = [9, meio(0)[0]];
      for (const [t] of R) if (t < 0.9) {
        const q = meio(t)[0];
        if (q.distanceTo(p) < m2) [m2, c] = [q.distanceTo(p), q];
      }
      return c;
    }, { fecha: true, solto: true }).entra(m);
    // unha: uma chapinha curva por cima da ponta, com a beirada clara
    const [nl, nc] = fina ? [5, 6] : [2, 4];
    const larg = 0.92;
    grade(nl, nc, (i, j) => {
      const t = lerp(0.815, 1.0, i / nl);
      const q = (j / nc) * 2 - 1;
      const redondo = i === 0 || i === nl ? 0.8 : 1;
      const p = ponto(Math.min(t, 0.955), Math.PI + q * larg * redondo, (t > 0.9 ? lerp(0.9, 0.8, (t - 0.9) / 0.1) : 0.92) + (Math.abs(q) === 1 || i === 0 ? -0.03 : 0.055));
      if (t > 0.955) p.addScaledVector(meio(0.955)[0].sub(meio(0.9)[0]).normalize(), (t - 0.955) * d.comp);
      return { p, u: 0.62, v: 0.5, k: i === nl ? 1.32 : 1.14, w: pesos(t) };
    }, 'pele', () => meio(0.86)[0]).entra(m);
  });
}

/**
 * Os ossos de ajuda entram onde dois ossos dividiam a pele: na dobra manda o do meio (metade do giro),
 * e o cotovelo, o ombro, o joelho e a virilha não murcham. Também leva o antebraço para a torção, a
 * pele do ombro para a clavícula e a frente do pé para a ponta.
 */
function ajuda(m: Malha, de: number): void {
  const pares: [number, number, number][] = [
    [O.bracoL, O.antebracoL, X.cotoveloL], [O.bracoR, O.antebracoR, X.cotoveloR], [O.tronco, O.bracoL, X.ombroL], [O.tronco, O.bracoR, X.ombroR],
    [O.coxaL, O.canelaL, X.joelhoL], [O.coxaR, O.canelaR, X.joelhoR], [O.quadril, O.coxaL, X.virilhaL], [O.quadril, O.coxaR, X.virilhaR],
  ];
  for (let v = de; v < m.pos.length / 3; v++) {
    const [x, y, z] = [m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2]];
    const w = new Map<number, number>();
    for (let k = 0; k < 4; k++) if (m.sw[v * 4 + k] > 0) w.set(m.si[v * 4 + k], (w.get(m.si[v * 4 + k]) ?? 0) + m.sw[v * 4 + k]);
    const soma = (b: number, q: number) => q > 0 && w.set(b, (w.get(b) ?? 0) + q);
    if (w.size === 2) for (const [a, b, h] of pares) {
      const [wa, wb] = [w.get(a) ?? 0, w.get(b) ?? 0];
      if (wa < 0.01 || wb < 0.01) continue;
      const t = wb / (wa + wb);
      const s = wa + wb;
      w.delete(a), w.delete(b);
      soma(a, s * Math.max(0, 1 - 2 * t));
      soma(b, s * Math.max(0, 2 * t - 1));
      soma(h, s * (1 - Math.abs(1 - 2 * t)));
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
    const l = [...w].filter((q) => q[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const t = l.reduce((s, q) => s + q[1], 0);
    for (let k = 0; k < 4; k++) (m.si[v * 4 + k] = l[k]?.[0] ?? 0), (m.sw[v * 4 + k] = (l[k]?.[1] ?? 0) / t);
  }
}

/** Perna da calça e da bermuda: altura, raio x, raio z, centro x (para fora), centro z. */
const CALCA = [[0.052, 0.071, 0.088, 0.004, 0.004], [0.075, 0.075, 0.09, 0.004, 0.002], [0.13, 0.073, 0.082, 0.003, -0.004], [0.25, 0.07, 0.078, 0.002, -0.006], [0.36, 0.0705, 0.079, 0.002, -0.004], [0.46, 0.0725, 0.082, 0.002, 0.003], [0.56, 0.079, 0.091, 0.002, 0.003], [0.68, 0.087, 0.104, 0.001, 0], [0.78, 0.0885, 0.112, 0, 0], [0.85, 0.082, 0.112, -0.002, 0], [0.905, 0.066, 0.094, -0.008, 0]];
const SHORT = [[0.492, 0.0975, 0.108, 0.008, 0.002], [0.53, 0.0965, 0.1065, 0.007, 0.002], [0.62, 0.094, 0.106, 0.004, 0.001], [0.7, 0.0925, 0.109, 0.002, 0], [0.78, 0.0905, 0.114, 0, 0], [0.85, 0.083, 0.113, -0.002, 0], [0.905, 0.066, 0.094, -0.008, 0]];
function bermuda(m: Escultura, det: number, calca: boolean, nu: boolean): void {
  /** Debaixo da camisa o cós aperta, para não furar o pano de cima. */
  const aperta = (p: THREE.Vector3) => {
    if (nu) return;
    const c = 0.022 * smoothstep(p.y, 0.785, 0.835);
    const r = Math.hypot(p.x, p.z) || 1;
    p.x -= (p.x / r) * c, (p.z -= (p.z / r) * c);
  };
  const N = Math.round(30 * det);
  const Q = [[0.76, 0.05, 0.045], [0.785, 0.128, 0.088], [0.825, 0.167, 0.112], [0.87, 0.172, 0.119], [0.915, 0.1665, 0.1175], [0.955, 0.159, 0.1105], [0.985, 0.1555, 0.108]];
  const F = FAIXA.baixo;
  const v = (y: number) => (y - F[0]) / (F[1] - F[0]);
  /** A listra é só do lado de fora: por dentro da perna o desenho pula o pedaço dela. */
  const perna = (a: number, s: number, u: number): number => {
    if (a * s >= 0) return u;
    return 0.5 - (s * 0.2 * Math.abs(a)) / Math.PI;
  };
  const bacia = fatias(0.76, 0.985, 2.4, (y) => {
    const [rx, rz] = curva(Q, y);
    return [rx, rz, rz, 0, 0];
  });
  const P = calca ? CALCA : SHORT;
  const pernas = [-1, 1].map((s) => fatias(P[0][0], 0.905, 2, (y) => {
    const [rx, rz, dx, cz] = curva(P, y);
    return [rx, rz, rz, s * (J.pernaX + dx), cz];
  }));
  const L = Math.round(10 * det);
  m.grade(L, N, (i, j) => {
    const y = lerp(0.76, 0.985, i / L);
    const [rx, rz] = curva(Q, y);
    const a = (j / N) * Math.PI * 2 - Math.PI;
    const p = V(rx * sup(Math.sin(a), 2.4), y, rz * sup(Math.cos(a), 2.4));
    const h = 1 - smoothstep(y, 0.9, 0.95);
    const outro = pernas[p.x < 0 ? 0 : 1];
    const f = funde(p, bacia, outro, 0.05, h);
    const pc = h * 0.5 * doBraco(p, bacia, outro);
    aperta(p);
    return { p, ...f, pesos: [[O.quadril, 1 - pc, 0, 0], [p.x < 0 ? O.coxaL : O.coxaR, pc, 0, 0]], u: j / N, v: v(y), k: y < 0.8 ? 0.75 : 1, o: O.quadril };
  }, 'baixo', (p) => V(0, Math.max(p.y, 0.8), 0), { fecha: true });
  for (const s of [-1, 1]) {
    const [cx, ca] = s < 0 ? [O.coxaL, O.canelaL] : [O.coxaR, O.canelaR];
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
      const p = V(x, y + (I === 0 ? 0.02 : 0), cz + (rz + d) * Math.cos(a));
      const h = smoothstep(y, 0.755, 0.8);
      const f = funde(p, pernas[s < 0 ? 0 : 1], bacia, 0.05, h);
      // (uma perna não passa para o lado da outra)
      if (p.x * s < 0.0015) p.x = s * 0.0015;
      aperta(p);
      // (o desenho da calça repete: a imagem só vai até o joelho)
      return {
        p, ...f, u: perna(a, s, j / n), uf: s > 0 ? 1 : 0.7, v: calca ? v(clamp(y, 0, 1) * 0.42 + 0.44) : v(y), k: I === 0 ? 0.32 : 1,
        o: cx, o2: y > 0.7 ? O.quadril : ca, p2: y > 0.7 ? 0.45 * smoothstep(y, 0.8, 0.905) : calca ? 1 - smoothstep(y, 0.42, 0.53) : 0.12 * (1 - smoothstep(y, 0.49, 0.56)),
      };
    }, 'baixo', (p) => V(s * J.pernaX, p.y, 0), { fecha: true, dobra: true, forro: Math.round(l * (calca ? 0.2 : 0.5)), rumo: barra });
  }
}

/** Pé: comprimento (z), meia largura, altura de cima, desvio para fora. */
const PE = [[-0.068, 0.012, 0.042, 0], [-0.06, 0.024, 0.06, 0], [-0.04, 0.0305, 0.078, 0], [-0.01, 0.032, 0.083, 0], [0.03, 0.0335, 0.074, 0.001], [0.07, 0.038, 0.054, 0.003], [0.11, 0.0435, 0.039, 0.005], [0.135, 0.0435, 0.0315, 0.006], [0.15, 0.037, 0.0265, 0.006]];
/** Perna: altura, raio x, raio z, centro z. */
const CANELA = [[0.05, 0.029, 0.037, -0.008], [0.075, 0.0285, 0.036, -0.01], [0.11, 0.0275, 0.0335, -0.011], [0.17, 0.0315, 0.0365, -0.011], [0.24, 0.0405, 0.0455, -0.013], [0.31, 0.0505, 0.0565, -0.016], [0.36, 0.0515, 0.0575, -0.013], [0.41, 0.047, 0.0515, -0.004], [0.455, 0.0485, 0.0535, 0.005], [0.49, 0.051, 0.0565, 0.009], [0.54, 0.0555, 0.0615, 0.007], [0.63, 0.064, 0.07, 0.004]];
const campoDoPe = (px: number, s: number): Campo => (p) => {
  const z = clamp(p.z, -0.066, 0.15);
  const [rx, alto, dx] = curva(PE, z);
  const h = (alto - 0.018) / 2;
  const q = (Math.abs((p.x - px - s * dx) / rx) ** 2.3 + Math.abs((p.y - 0.018 - h) / h) ** 2.3) ** (1 / 2.3);
  const d = (q - 1) * Math.min(rx, h);
  return z === p.z ? d : Math.hypot(Math.max(0, d), p.z - z) + Math.min(0, d);
};
const campoDaCanela = (px: number): Campo => fatias(0.05, 0.63, 2, (y) => {
  const [rx, rz, cz] = curva(CANELA, y);
  return [rx, rz, rz, px, cz];
});
function perna(m: Escultura, det: number, s: number, f: Forma): void {
  const [cx, ca, pe] = s < 0 ? [O.coxaL, O.canelaL, O.peL] : [O.coxaR, O.canelaR, O.peR];
  const px = s * (J.pernaX - 0.002);
  const calca = !!f.calca;
  const fechado = (calca && !f.aberto) || !!f.tenis;
  const P = CANELA;
  const [meu, pes] = [campoDaCanela(px), campoDoPe(px, s)];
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
    const p = V(px + (rx + d) * Math.sin(a), y, cz + (rz + d) * Math.cos(a));
    const f = fechado ? {} : funde(p, meu, pes, 0.034, 1 - smoothstep(y, 0.105, 0.15));
    return { p, ...f, u: j / N, v: i / L, k: calca ? 0.8 : 1 - 0.42 * smoothstep(y, 0.5, 0.58), o: y < 0.1 ? pe : cx, o2: ca, p2: y < 0.1 ? smoothstep(y, 0.045, 0.1) : c };
  }, fechado && calca ? 'sola' : 'pele', (p) => V(px, p.y, -0.006), { fecha: true });
  if (f.tenis && !calca) m.tubo([[0.05, 0.036, 0.042], [0.09, 0.033, 0.04], [0.15, 0.036, 0.0425], [0.2, 0.0415, 0.0475], [0.235, 0.0455, 0.0515], [0.236, 0.04, 0.045]].map(([y, rx, rz]) => ({ y, rx, rz, x: px, z: -0.011, k: 1, o: y < 0.08 ? pe : ca })), N, f.meia ? 'sola' : 'tira');
  if (fechado) sapato(m, det, s, px, pe);
  else descalco(m, det, s, px, pe);
}

/** Pé com cinco dedos, na sandália de dedo. */
function descalco(m: Escultura, det: number, s: number, px: number, pe: number): void {
  // comprimento (z): meia largura, altura de cima, desvio para fora
  const P = PE;
  const [meu, canela] = [campoDoPe(px, s), campoDaCanela(px)];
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
    const p = V(px + s * dx + rx * sn, y0 + h + h * cs * (cs > 0 ? 1 - 0.18 * sn * sn : 1) + arco, z);
    const f = funde(p, meu, canela, 0.034, q * Math.max(0, cs) ** 0.5 * (1 - smoothstep(z, 0.03, 0.07)));
    return { p, ...f, u: j / N, v: i / L, k: 0.98, o: pe };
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
  const lado = (s: number) => [pouso(s * 0.013, 1.3), pouso(s * 0.03, 1.338), pouso(s * 0.046, 1.376), pouso(s * 0.059, 1.41), pouso(s * 0.069, 1.441), V(s * (0.081 + g), 1.467, 0.006), V(s * (0.0765 + g), 1.483, -0.03), V(s * (0.053 + g), 1.486, -0.071)];
  const volta = [pouso(0, 1.289), ...lado(1), V(0, 1.4855, -0.086 - g), ...lado(-1).reverse()];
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

const DA_CABECA = new Set<number>([O.cabeca, X.queixo, X.olhoL, X.olhoR, X.cimaL, X.cimaR, X.baixoL, X.baixoR, X.sobrancelhaL, X.sobrancelhaR, X.cantoL, X.cantoR]);

function monta(f: Forma): THREE.BufferGeometry {
  const m = new Escultura();
  const det = f.fino ?? 1;
  montaCabeca(m, det);
  if (f.cabeca === 'bone' || f.cabeca === 'tras') bone(m, det, f.cabeca === 'tras');
  else {
    const de = m.pos.length;
    chapeu(m, f.cabeca);
    // (estes foram feitos para a cabeça antiga, um pouco maior)
    for (let i = de; i < m.pos.length; i += 3) (m.pos[i] *= 0.95), (m.pos[i + 1] = remapa(m.pos[i + 1]) + 0.004), (m.pos[i + 2] = (m.pos[i + 2] + 0.006) * 0.96 - 0.0065);
  }
  sobreA(peleVirada, remapa, () => {
    if (f.cabeca === 'curto' && !f.rente) cabeleira(m, f.corte);
    if (f.barba) barbada(m, f.barba);
  });
  for (const s of [-1, 1]) mao(m, det, s);
  const de = m.pos.length / 3;
  tronco(m, det, !!f.nu);
  if (f.gola) {
    m.tubo([[1.486, 0.066, 0.061, 0.7, 0.65], [1.491, 0.07, 0.065, 1, 0.6], [1.473, 0.089, 0.077, 1, 0.55], [1.446, 0.119, 0.089, 1, 0.5], [1.439, 0.116, 0.084, 0.6, 0.45]].map(([y, rx, rz, k, v]) => ({ y, rx, rz, z: -0.012, o: O.tronco, k, v })), Math.round(26 * det), 'manga', { e: 2.3 });
  }
  for (const s of [-1, 1]) {
    if (f.manga) manga(m, det, s);
    braco(m, det, s, f.manga);
    perna(m, det, s, f);
  }
  bermuda(m, det, !!f.calca, !!f.nu);
  enfeites(m, det, !!f.nu);
  ajuda(m, de);
  // a cabeça desce um pouco para dentro dos ombros
  for (let v = 0; v < m.pos.length / 3; v++) {
    let c = 0;
    for (let k = 0; k < 4; k++) if (DA_CABECA.has(m.si[v * 4 + k])) c += m.sw[v * 4 + k];
    else if (m.si[v * 4 + k] === X.pescoco) c += m.sw[v * 4 + k] * 0.5;
    m.pos[v * 3 + 1] -= PESCOCO_FINO * c;
  }
  return m.geometria();
}
montaCom(monta);
