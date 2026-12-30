import * as THREE from 'three';
import { cor, Malha, mistura, type Anel, type P3, type Pinta, type Presa } from './forma';

/** O caranguejo e a carroça (que entra no mesmo desenho dos bichos). */

export interface Boneco {
  ossos: THREE.Object3D[];
  raiz: P3[];
  gesto(que: string, f: number): void;
}
const TAU = Math.PI * 2;

function prende(raiz: P3[], pais: number[]): THREE.Object3D[] {
  const l: THREE.Object3D[] = [];
  raiz.forEach((v, i) => {
    const o = new THREE.Object3D();
    const b = pais[i] < 0 ? [0, 0, 0] : raiz[pais[i]];
    o.position.set(v[0] - b[0], v[1] - b[1], v[2] - b[2]);
    o.userData.casa = o.position.clone();
    if (pais[i] >= 0) l[pais[i]].add(o);
    l.push(o);
  });
  return l;
}

// ------------------------------------------------------------ caranguejo

const PERNAS: { s: number; z: number; a: number }[] = [];
for (const s of [1, -1]) for (let i = 0; i < 4; i++) PERNAS.push({ s, z: 0.02 - i * 0.017, a: 0.55 - i * 0.42 });

export function malhaDeCaranguejo(k: number, perto: boolean): Malha {
  const m = new Malha();
  const casca = cor(['#a8391f', '#7a5a48'][k % 2]);
  const claro = cor(['#d9824a', '#b8a288'][k % 2]);
  const pinta: Pinta = (_p, n) => mistura(casca, claro, n[1] < 0 ? 0.9 : 0.1);
  const w: Presa = [[0, 1]];
  m.tubo([[-0.042, 0.03, 0.008], [-0.026, 0.05, 0.018], [0, 0.06, 0.022], [0.026, 0.052, 0.018], [0.04, 0.034, 0.01]].map(([z, rx, ry]): Anel => ({ c: [0, 0.045, z], rx, ry, rb: ry * 0.6, w })), perto ? 10 : 7, pinta, { p0: 0.004, p1: 0.004, fase: 0.5 });
  PERNAS.forEach(({ s, z, a }, i) => {
    const b: Presa = [[1 + i, 1]];
    const em = (r: number, y: number): P3 => [(0.045 + Math.cos(a) * r) * s, y, z + Math.sin(a) * r];
    m.tubo([{ c: em(0, 0.042), rx: 0.007, ry: 0.009, w: b }, { c: em(0.05, 0.068), rx: 0.007, ry: 0.008, w: b }, { c: em(0.085, 0.03), rx: 0.005, ry: 0.006, w: b }, { c: em(0.1, 0), rx: 0.0015, ry: 0.002, w: b }], 4, pinta);
  });
  for (const s of [1, -1]) {
    // uma garra é maior que a outra
    const g = s > 0 ? 1.35 : 0.95;
    const b: Presa = [[s > 0 ? 9 : 10, 1]];
    m.tubo([{ c: [0.045 * s, 0.045, 0.028], rx: 0.009, ry: 0.009, w: b }, { c: [0.078 * s, 0.05, 0.05], rx: 0.01, ry: 0.01, w: b }, { c: [0.07 * s, 0.05, 0.072], rx: 0.013 * g, ry: 0.017 * g, w: b }, { c: [0.05 * s, 0.052, 0.094], rx: 0.013 * g, ry: 0.019 * g, w: b }], perto ? 6 : 4, pinta, { p1: 0.003 });
    for (const d of [1, -1]) m.tubo([{ c: [0.05 * s, 0.052 + d * 0.009 * g, 0.092], rx: 0.007 * g, ry: 0.008 * g, w: b }, { c: [0.034 * s, 0.052 + d * 0.013 * g, 0.115], rx: 0.004 * g, ry: 0.005 * g, w: b }, { c: [0.02 * s, 0.052 + d * 0.004 * g, 0.128], rx: 0.0015, ry: 0.0015, w: b }], 4, () => claro);
    m.tubo([{ c: [0.018 * s, 0.05, 0.036], rx: 0.003, ry: 0.003, w }, { c: [0.02 * s, 0.078, 0.042], rx: 0.003, ry: 0.003, w }], 4, pinta);
    m.bola([0.02 * s, 0.081, 0.043], [0.0055, 0.007, 0.0055], w, () => cor('#0d0b0a'), 5);
  }
  return m;
}

export class BonecoDeCaranguejo implements Boneco {
  readonly raiz: P3[] = [[0, 0.045, 0], ...PERNAS.map(({ s, z }): P3 => [0.045 * s, 0.045, z]), [0.045, 0.045, 0.028], [-0.045, 0.045, 0.028]];
  readonly ossos = prende(this.raiz, [-1, ...Array.from({ length: 10 }, () => 0)]);
  gesto(que: string, f: number): void {
    const o = this.ossos;
    for (const q of o) q.position.copy(q.userData.casa), q.rotation.set(0, 0, 0);
    const s = Math.sin(f * TAU);
    if (que === 'anda' || que === 'corre') {
      PERNAS.forEach(({ s: l }, i) => {
        const t = f * TAU + (i % 2 ? Math.PI : 0) + (l > 0 ? 0 : Math.PI / 2);
        o[1 + i].rotation.z = 0.22 * Math.sin(t) + Math.max(0, Math.cos(t)) * 0.2 * l;
      });
      o[0].position.y += 0.004 * Math.abs(s);
      o[9].rotation.x = o[10].rotation.x = -0.25;
    } else if (que === 'voz') {
      for (const i of [9, 10]) o[i].rotation.x = -0.9 - 0.25 * Math.sin(f * TAU * 2 + i);
      o[0].rotation.x = -0.15;
    } else {
      o[9].rotation.x = -0.12 + 0.1 * s;
      o[10].rotation.x = -0.12 - 0.1 * s;
      o[0].position.y += 0.002 * s;
    }
  }
}

// ------------------------------------------------------------ carroça

/** Do meio do jumento até o eixo das rodas, e a altura do assento de quem guia. */
export const CARROCA = { eixo: -1.75, assento: 0.93, senta: -1.12, roda: 0.31 };

export function malhaDeCarroca(k: number, perto: boolean): Malha {
  const m = new Malha();
  const w: Presa = [[0, 1]];
  const tinta = cor(['#2f6a8a', '#8a3a26', '#3f7a4a'][k % 3]);
  const tabua: Pinta = (p) => mistura(cor('#7a5a3a'), cor('#5f452c'), Math.abs(Math.sin(p[2] * 31 + p[0] * 17)));
  const pintada: Pinta = () => tinta;
  const ferro: Pinta = () => cor('#3a3836');
  const E = CARROCA.eixo;
  m.caixa([-0.55, 0.62, E - 0.72], [0.55, 0.67, E + 0.72], w, tabua);
  for (const s of [1, -1]) {
    m.caixa([0.53 * s - 0.02, 0.67, E - 0.72], [0.53 * s + 0.02, 0.93, E + 0.5], w, pintada);
    m.caixa([0.42 * s - 0.03, 0.55, E - 0.7], [0.42 * s + 0.03, 0.62, E + 0.72], w, tabua);
    // varais até o jumento
    m.tubo([{ c: [0.42 * s, 0.6, E + 0.6], rx: 0.028, ry: 0.028, w }, { c: [0.36 * s, 0.72, -0.5], rx: 0.026, ry: 0.026, w }, { c: [0.3 * s, 0.8, 0.42], rx: 0.02, ry: 0.02, w }], perto ? 6 : 4, tabua, { p1: 0.02 });
    // roda com pneu de carro
    const r: Presa = [[1, 1]];
    const x = 0.68 * s;
    const n = perto ? 14 : 9;
    const R = CARROCA.roda;
    const aro = (a: number, b: number, l: number, c: Pinta) => m.tubo([{ c: [x - l, R, E], rx: a, ry: a, w: r }, { c: [x - l * 0.6, R, E], rx: b, ry: b, w: r }, { c: [x + l * 0.6, R, E], rx: b, ry: b, w: r }, { c: [x + l, R, E], rx: a, ry: a, w: r }], n, c, { lado: [0, 0, 1], p0: -0.03, p1: -0.03 });
    aro(R * 0.86, R, 0.075, () => cor('#1d1c1c'));
    aro(R * 0.5, R * 0.56, 0.08, (p) => (Math.atan2(p[1] - R, p[2] - E) % 1.2 < 0.3 ? cor('#8a8578') : tinta));
    m.caixa([0.42 * s, R - 0.03, E - 0.03], [0.68 * s, R + 0.03, E + 0.03], w, ferro);
    m.caixa([0.42 * s - 0.03, R, E - 0.06], [0.42 * s + 0.03, 0.6, E + 0.06], w, ferro);
  }
  m.caixa([-0.55, 0.67, E - 0.74], [0.55, 0.93, E - 0.7], w, pintada);
  // banco de quem guia
  m.caixa([-0.5, 0.88, CARROCA.senta - 0.16], [0.5, 0.92, CARROCA.senta + 0.14], w, tabua);
  if (k % 3 === 0) {
    // capim
    for (const [x, z, a] of [[0, -0.32, 0.34], [-0.2, 0.02, 0.26], [0.22, -0.05, 0.28]]) m.bola([x, 0.72 + a * 0.5, E + z], [0.34, a, 0.36], w, (p) => mistura(cor('#4a5f22'), cor('#7d7a38'), Math.abs(Math.sin(p[0] * 40 + p[2] * 23))), perto ? 8 : 5);
  } else if (k % 3 === 1) {
    // papelão e latas de quem junta material
    m.caixa([-0.46, 0.67, E - 0.62], [0.1, 1.12, E - 0.2], w, () => cor('#a37a4a'));
    m.caixa([0.12, 0.67, E - 0.6], [0.47, 0.98, E - 0.15], w, () => cor('#b58c58'));
    m.caixa([-0.4, 0.67, E - 0.15], [0.42, 0.86, E + 0.25], w, () => cor('#8f6a40'));
    m.caixa([-0.36, 1.12, E - 0.55], [0.0, 1.3, E - 0.28], w, () => cor('#9a7244'));
  } else {
    // sacos de milho e um tambor
    for (const [x, z] of [[-0.25, -0.4], [0.24, -0.42], [-0.02, -0.02]]) m.bola([x, 0.85, E + z], [0.23, 0.19, 0.3], w, () => cor('#cbbd9c'), perto ? 8 : 5);
  }
  return m;
}
export class BonecoDeCarroca implements Boneco {
  readonly raiz: P3[] = [[0, 0.6, CARROCA.eixo], [0, CARROCA.roda, CARROCA.eixo]];
  readonly ossos = prende(this.raiz, [-1, -1]);
  gesto(_que: string, f: number): void {
    // (duas voltas do desenho por volta da roda: o tranco da rua)
    this.ossos[1].rotation.x = f * TAU;
    this.ossos[0].rotation.x = 0.006 * Math.sin(f * TAU * 2);
    this.ossos[0].updateMatrixWorld();
    this.ossos[1].updateMatrixWorld();
  }
}
