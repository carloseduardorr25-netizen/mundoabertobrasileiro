import * as THREE from 'three';
import { cor, mancha, Malha, mistura, vai, type Anel, type Cor, type Mancha, type P3, type Presa } from './forma';

/** Aves: medidas, malha e movimentos (andar, ciscar, voar, planar, nadar). */

const O = { corpo: 0, pescoco: 1, pescoco2: 2, cabeca: 3, bico: 4, cauda: 5, asaD: 6, asaD2: 7, asaE: 8, asaE2: 9, pernaD: 10, peD: 11, pernaE: 12, peE: 13 };

export interface Ave {
  /** Do rabo ao peito: [z, y, meia largura, para cima, para baixo]. */
  corpo: [number, number, number, number, number][];
  pescoco: [number, number, number][];
  cabeca: [number, number, number, number][];
  /** Raiz, comprimento, meia largura, meia altura e quanto a ponta desce. */
  bico: { p: [number, number]; comp: number; larg: number; alto: number; desce: number; chato?: boolean };
  olho: [number, number, number, number];
  cauda: { p: [number, number]; comp: number; larg: number; sobe: number; arco?: number };
  /** Asa aberta: raiz, braço, mão, largura da asa e dedos na ponta. */
  asa: { p: P3; braco: number; mao: number; corda: number; dedos?: number; dobra: [number, number] };
  /** Perna: raiz, altura do calcanhar, meia grossura e tamanho do pé. */
  perna: { x: number; p: [number, number]; calcanhar: [number, number]; r: number; pe: number; coxa: number; nada?: boolean };
  crista?: number;
  barbela?: boolean;
  /** Quanto afunda na água. */
  calado?: number;
  passo: number;
  /** Batidas de asa: quanto sobe e desce (rad). */
  bate: number;
  salta?: boolean;
  /** Faixa preta nos olhos e boné preto (bem-te-vi). */
  mascara?: boolean;
}
export type ParteDaAve = 'corpo' | 'pescoco' | 'cabeca' | 'bico' | 'cauda' | 'asa' | 'mao' | 'coxa' | 'pe' | 'crista';
export type Pena = (parte: ParteDaAve, p: P3, n: P3) => Cor | Mancha;

const OLHO = cor('#0d0b0a');
const LUZ = cor('#f2f2ee');

export function malhaDeAve(a: Ave, pena: Pena, perto: boolean): Malha {
  const m = new Malha();
  const [N, K] = perto ? [10, 6] : [6, 4];
  const de = (parte: ParteDaAve) => (p: P3, n: P3) => pena(parte, p, n);
  const c = a.corpo;
  m.tubo(c.map(([z, y, rx, ry, rb]): Anel => ({ c: [0, y, z], rx, ry, rb, w: [[O.corpo, 1]] })), N, de('corpo'), { p0: c[0][2] * 0.5, p1: c[c.length - 1][2] * 0.6, fase: 0.5 });
  const np = a.pescoco.length - 1;
  const nuca: Presa = [[O.cabeca, 1]];
  m.tubo(a.pescoco.map(([z, y, r], i): Anel => ({ c: [0, y, z], rx: r, ry: r, w: i === 0 ? [[O.corpo, 1]] : i === np ? nuca : i / np < 0.45 ? [[O.pescoco, 1]] : i / np < 0.6 ? [[O.pescoco, 0.5], [O.pescoco2, 0.5]] : [[O.pescoco2, 1]] })), perto ? 8 : 5, de('pescoco'), { fase: 0.5 });
  m.tubo(a.cabeca.map(([z, y, rx, ry]): Anel => ({ c: [0, y, z], rx, ry, w: nuca })), perto ? 8 : 5, de('cabeca'), { p0: a.cabeca[0][2] * 0.6, p1: 0.002, fase: 0.5 });
  const b = a.bico;
  const [bz, by] = b.p;
  const chato = b.chato ? 0.45 : 1;
  m.tubo([[0, 1, 1, 0], [0.55, b.chato ? 1.05 : 0.7, 0.7 * chato, 0.25], [1, b.chato ? 0.85 : 0.18, 0.25 * chato, 1]].map(([t, l, h, d]): Anel => ({ c: [0, by - b.desce * d, bz + b.comp * t], rx: b.larg * l, ry: b.alto * h * 0.8, rb: b.alto * h * 0.15, w: nuca })), K, de('bico'), { p1: b.comp * 0.06 });
  m.tubo([[0, 0.85, 0.7], [0.55, 0.65, 0.5], [0.88, b.chato ? 0.8 : 0.2, 0.2]].map(([t, l, h]): Anel => ({ c: [0, by - b.alto * 0.18 - b.desce * t * 0.4, bz + b.comp * t], rx: b.larg * l, ry: b.alto * 0.05, rb: b.alto * h * 0.6 * chato, w: [[O.bico, 1]] })), K, de('bico'), { p1: b.comp * 0.04 });
  if (a.mascara) {
    const [ox, oy, oz] = a.olho;
    const preto = () => cor('#1d1814');
    for (const s of [1, -1]) m.bola([ox * 0.82 * s, oy - 0.001, oz - 0.004], [0.006, 0.0055, 0.024], nuca, preto, perto ? 6 : 4);
    m.bola([0, oy + 0.0125, oz - 0.012], [0.013, 0.006, 0.022], nuca, preto, perto ? 6 : 4);
  }
  for (const s of [1, -1]) {
    const [ox, oy, oz, r] = a.olho;
    m.bola([ox * s, oy, oz], [r * 0.6, r, r], nuca, () => OLHO, perto ? 5 : 4);
    if (perto) m.bola([(ox + r * 0.5) * s, oy + r * 0.4, oz + r * 0.35], [r * 0.25, r * 0.25, r * 0.25], nuca, () => LUZ, 4);
    // asa aberta para o lado; fechada, ela dobra por cima do corpo
    const { p, braco, mao, corda, dedos } = a.asa;
    const [w0, w1] = s > 0 ? [O.asaD, O.asaD2] : [O.asaE, O.asaE2];
    const e = corda * 0.035;
    const na = (x: number, dz: number, l: number, g: number, w: Presa): Anel => ({ c: [(p[0] + x) * s, p[1] + e, p[2] + dz], rx: corda * l, ry: e * g, w });
    m.tubo([na(0, -corda * 0.05, 0.42, 2.6, [[O.corpo, 0.5], [w0, 0.5]]), na(braco * 0.5, corda * 0.02, 0.5, 2, [[w0, 1]]), na(braco, corda * 0.05, 0.5, 1.4, [[w0, 0.5], [w1, 0.5]])], K, de('asa'), { lado: [0, 0, s] });
    m.tubo([na(braco, corda * 0.05, 0.5, 1.4, [[w0, 0.5], [w1, 0.5]]), na(braco + mao * 0.5, 0, 0.42, 1, [[w1, 1]]), na(braco + mao * (dedos ? 0.72 : 0.94), -corda * 0.12, dedos ? 0.34 : 0.17, 0.6, [[w1, 1]])], K, de('mao'), { lado: [0, 0, s], p1: dedos ? 0 : mao * 0.06 });
    if (dedos) for (let i = 0; i < dedos; i++) {
      const t = i / (dedos - 1);
      const z = corda * (0.18 - t * 0.55);
      const l = mao * (0.42 - 0.12 * t);
      const x = braco + mao * 0.68;
      m.tubo([[0, 1], [1, 0.45]].map(([u, g]): Anel => ({ c: [(p[0] + x + l * u) * s, p[1] + e + 0.02 * u * mao, p[2] + z + (z * 0.5 - corda * 0.06) * u], rx: corda * 0.052 * g, ry: e * 0.5, w: [[w1, 1]] })), 4, de('mao'), { lado: [0, 0, s], p1: 0.01 });
    }
    // perna e pé
    const q = a.perna;
    const [g0, g1] = s > 0 ? [O.pernaD, O.peD] : [O.pernaE, O.peE];
    const x = q.x * s;
    const [ky, kz] = q.calcanhar;
    if (q.coxa) m.tubo([{ c: [x, q.p[0] + q.coxa * 0.3, q.p[1]], rx: q.coxa * 0.8, ry: q.coxa * 1.2, w: [[g0, 1]] }, { c: [x, (q.p[0] + ky) / 2, (q.p[1] + kz) / 2], rx: q.coxa * 0.6, ry: q.coxa * 0.8, w: [[g0, 1]] }, { c: [x, ky + q.r, kz], rx: q.r * 1.2, ry: q.r * 1.2, w: [[g0, 1]] }], K, de('coxa'));
    m.tubo([{ c: [x, q.coxa ? ky + q.r * 2 : q.p[0], q.coxa ? kz : q.p[1]], rx: q.r, ry: q.r, w: [[g0, 1]] }, { c: [x, ky, kz], rx: q.r * 1.15, ry: q.r * 1.15, w: [[g0, 0.5], [g1, 0.5]] }, { c: [x, q.r, 0], rx: q.r, ry: q.r, w: [[g1, 1]] }], 4, de('pe'));
    const f: Presa = [[g1, 1]];
    if (q.nada) m.tubo([{ c: [x, q.r, -q.pe * 0.15], rx: q.r, ry: q.r * 0.6, w: f }, { c: [x, q.r * 0.5, q.pe], rx: q.pe * 0.5, ry: q.r * 0.35, w: f }], 4, de('pe'), { p1: q.pe * 0.08 });
    else for (const [an, l] of perto ? [[0, 1], [0.6, 0.85], [-0.6, 0.85], [Math.PI, 0.5]] : [[0, 1], [Math.PI, 0.5]]) m.tubo([{ c: [x, q.r * 0.8, 0], rx: q.r * 0.75, ry: q.r * 0.7, w: f }, { c: [x + Math.sin(an) * q.pe * l, q.r * 0.35, Math.cos(an) * q.pe * l], rx: q.r * 0.4, ry: q.r * 0.35, w: f }], 4, de('pe'), { p1: q.r * 0.5 });
  }
  const t = a.cauda;
  const cauda: Presa = [[O.cauda, 1]];
  if (t.arco) {
    // rabo de galo: penas compridas em arco
    for (const [dx, k] of perto ? [[0, 1], [0.35, 0.85], [-0.35, 0.85], [0.6, 0.62], [-0.6, 0.62]] : [[0, 1], [0.5, 0.75], [-0.5, 0.75]]) m.tubo([0, 0.3, 0.6, 0.85, 1].map((u): Anel => ({ c: [dx * t.larg * (0.3 + u), t.p[1] + Math.sin(u * 2.3) * t.arco! * k, t.p[0] - (u * 0.9 + 0.1 * Math.sin(u * 3)) * t.comp * k], rx: t.larg * 0.16 * (1 - u * 0.5), ry: t.larg * (0.34 - u * 0.2), w: cauda })), 4, de('cauda'), { p1: 0.015 });
  } else m.tubo([[0, 0.5, 1], [0.55, 0.85, 0.7], [1, 1, 0.4]].map(([u, l, g]): Anel => ({ c: [0, t.p[1] + t.sobe * u, t.p[0] - t.comp * u], rx: t.larg * l, ry: t.larg * 0.14 * g, w: cauda })), K, de('cauda'), { p1: t.comp * 0.05 });
  if (a.crista) {
    const [hz, hy, , hr] = a.cabeca[1];
    const an = [[-0.9, 0.25], [-0.5, 0.9], [-0.05, 0.75], [0.35, 1], [0.85, 0.4], [1.2, 0.15]].map(([u, h]): Anel => ({ c: [0, hy + hr * 0.75 + a.crista! * h * 0.5, hz + u * a.crista! * 0.9], rx: a.crista! * 0.11, ry: a.crista! * h * 0.55, w: nuca }));
    m.tubo(an, 4, de('crista'), { p0: 0.004, p1: 0.004 });
    if (a.barbela) for (const s of [1, -1]) m.bola([0.008 * s, by - a.crista * 0.55, bz + 0.004], [0.006, a.crista * 0.5, a.crista * 0.26], nuca, de('crista'), 5);
  }
  return m;
}

// ------------------------------------------------------------ movimentos

export const GESTOS_DE_AVE = ['parado', 'anda', 'corre', 'come', 'dorme', 'voz', 'voa', 'plana', 'nada', 'feliz'] as const;
export type GestoDeAve = (typeof GESTOS_DE_AVE)[number];
const TAU = Math.PI * 2;
const B = new THREE.Matrix4();
/** Asa fechada: a envergadura vai para trás, encostada no corpo. */
const FECHADA = [1, -1].map((s) => {
  const x = new THREE.Vector3(0.1 * s, -0.16, -1).normalize().multiplyScalar(s);
  const y = new THREE.Vector3(s, 0.35, 0.1).normalize();
  const z = new THREE.Vector3().crossVectors(x, y).normalize();
  y.crossVectors(z, x);
  return new THREE.Quaternion().setFromRotationMatrix(B.makeBasis(x, y, z));
});
const RETA = new THREE.Quaternion();

export class BonecoDeAve {
  readonly ossos: THREE.Object3D[] = [];
  readonly raiz: P3[] = [];

  constructor(private a: Ave) {
    const r = this.raiz;
    const c = a.corpo[Math.floor(a.corpo.length / 2)];
    const p = a.pescoco;
    const np = p.length - 1;
    const meio = p[Math.max(1, Math.round(np * 0.55))];
    r[O.corpo] = [0, c[1], c[0]];
    r[O.pescoco] = [0, p[0][1], p[0][0]];
    r[O.pescoco2] = [0, meio[1], meio[0]];
    r[O.cabeca] = [0, p[np][1], p[np][0]];
    r[O.bico] = [0, a.bico.p[1], a.bico.p[0]];
    r[O.cauda] = [0, a.cauda.p[1], a.cauda.p[0]];
    const { p: q, braco } = a.asa;
    for (const [s, i, j, k, l] of [[1, O.asaD, O.asaD2, O.pernaD, O.peD], [-1, O.asaE, O.asaE2, O.pernaE, O.peE]]) {
      r[i] = [q[0] * s, q[1], q[2]];
      r[j] = [(q[0] + braco) * s, q[1], q[2]];
      r[k] = [a.perna.x * s, a.perna.p[0], a.perna.p[1]];
      r[l] = [a.perna.x * s, a.perna.calcanhar[0], a.perna.calcanhar[1]];
    }
    const pais = [-1, 0, 1, 2, 3, 0, 0, 6, 0, 8, 0, 10, 0, 12];
    r.forEach((v, i) => {
      const o = new THREE.Object3D();
      this.ossos.push(o);
      const pai = pais[i];
      const b = pai < 0 ? [0, 0, 0] : r[pai];
      o.position.set(v[0] - b[0], v[1] - b[1], v[2] - b[2]);
      o.userData.casa = o.position.clone();
      if (pai >= 0) this.ossos[pai].add(o);
    });
  }

  /** Asas: 0 fechada, 1 aberta; `sobe` e `sobe2`: braço e mão para cima (rad). */
  private asas(abre: number, sobe: number, sobe2: number, tras = 0): void {
    const { dobra } = this.a.asa;
    [1, -1].forEach((s, i) => {
      const [b, m] = [this.ossos[O.asaD + i * 2], this.ossos[O.asaD2 + i * 2]];
      b.quaternion.setFromEuler(new THREE.Euler(0, tras * s, sobe * s)).slerp(FECHADA[i], 1 - abre);
      m.quaternion.setFromEuler(new THREE.Euler(0, tras * 0.7 * s, sobe2 * s)).slerp(RETA, 1 - abre);
      b.scale.set(dobra[0] + (1 - dobra[0]) * abre, 1, 0.8 + 0.2 * abre);
      m.scale.set(dobra[1] + (1 - dobra[1]) * abre, 1, 1);
    });
  }

  gesto(que: GestoDeAve, f: number): void {
    const o = this.ossos;
    const { a } = this;
    for (const q of o) {
      q.position.copy(q.userData.casa);
      q.rotation.set(0, 0, 0);
      q.scale.set(1, 1, 1);
    }
    const s = Math.sin(f * TAU);
    const s2 = Math.sin(f * TAU * 2);
    const [t, p, p2, c, b, r] = o;
    const longo = a.pescoco[a.pescoco.length - 1][1] - a.pescoco[0][1];
    const alto = a.perna.p[0];
    this.asas(0, 0, 0);
    const recolhe = (k: number) => {
      for (const i of [O.pernaD, O.pernaE]) (o[i].rotation.x = k), (o[i + 1].rotation.x = -k * 0.2);
    };
    if (que === 'parado') {
      // a cabeça vira aos pulinhos, como ave faz
      const olha = [0, 0.5, 0.5, -0.3, -0.6, -0.6, 0.2, 0][Math.floor(f * 8) % 8];
      c.rotation.y = olha;
      c.rotation.z = olha * 0.15;
      t.position.y += alto * 0.01 * s;
      r.rotation.x = 0.03 * s2;
    } else if (que === 'anda' || que === 'corre') {
      const k = que === 'corre' ? 0.75 : 0.5;
      if (a.salta) {
        const u = Math.abs(s);
        t.position.y += alto * 0.7 * u;
        for (const i of [O.pernaD, O.pernaE]) o[i].rotation.x = -0.4 * u + 0.3, (o[i + 1].rotation.x = 0.3 * u - 0.3);
        t.rotation.x = -0.12 * u;
      } else {
        o[O.pernaD].rotation.x = -k * s;
        o[O.pernaE].rotation.x = k * s;
        o[O.peD].rotation.x = Math.max(0, Math.cos(f * TAU)) * -k * 1.3;
        o[O.peE].rotation.x = Math.max(0, -Math.cos(f * TAU)) * -k * 1.3;
        o[O.peD].rotation.x += k * 0.8 * Math.max(0, Math.cos(f * TAU)) * 0.4;
        t.position.y -= alto * 0.045 * (1 - Math.abs(s2));
        t.rotation.z = 0.05 * s;
        // a cabeça vai aos trancos: para no ar e o corpo alcança
        const v = 0.16 * Math.sin(f * TAU * 2);
        p.rotation.x = v;
        c.rotation.x = -v;
      }
      if (que === 'corre') {
        t.rotation.x += 0.12;
        this.asas(0.35, 0.35 + 0.25 * s2, 0.1);
      }
    } else if (que === 'come') {
      // bica o chão: desce, belisca e levanta para olhar
      const u = f < 0.62 ? vai(0, 0.12, f) * (0.86 + 0.14 * Math.cos(f * TAU * 6)) : vai(0.78, 0.62, f);
      const [bz, by] = [a.bico.p[0] + a.bico.comp, a.bico.p[1]];
      let [x0, x1] = [0, 1.6];
      const poe = (x: number) => {
        t.rotation.x = x * 0.42;
        p.rotation.x = x * 0.75;
        p2.rotation.x = x * 0.35;
        c.rotation.x = x * 0.1;
        for (const i of [O.pernaD, O.pernaE]) o[i].rotation.x = -t.rotation.x;
        t.updateMatrixWorld(true);
      };
      for (let k = 0; k < 14; k++) {
        const x = (x0 + x1) / 2;
        poe(x);
        if (c.localToWorld(new THREE.Vector3(0, by - this.raiz[O.cabeca][1], bz - this.raiz[O.cabeca][2])).y > a.bico.comp * 0.15) x0 = x;
        else x1 = x;
      }
      poe(x0 * u);
      b.rotation.x = 0.15 * u * Math.max(0, Math.sin(f * TAU * 6));
    } else if (que === 'dorme') {
      t.position.y -= alto * (a.perna.nada ? 0.62 : 0.6) - alto * 0.012 * s;
      recolhe(-1.25);
      for (const i of [O.peD, O.peE]) o[i].rotation.x = 1.25;
      p.rotation.x = -0.35;
      p2.rotation.x = 0.15;
      c.rotation.x = 0.35;
      c.rotation.y = 0.5;
    } else if (que === 'voz') {
      const u = vai(0.08, 0.28, f) * vai(0.85, 0.65, f);
      t.rotation.x = -0.3 * u;
      for (const i of [O.pernaD, O.pernaE]) o[i].rotation.x = -t.rotation.x;
      p.rotation.x = -0.12 * u;
      c.rotation.x = -0.45 * u;
      b.rotation.x = 0.55 * u;
      this.asas(0.18 * u, 0.1, 0);
    } else if (que === 'voa') {
      const u = Math.sin(f * TAU);
      this.asas(1, a.bate * u + 0.12, a.bate * 0.75 * Math.sin(f * TAU - 0.9), 0.1);
      t.position.y -= a.asa.corda * 0.14 * u;
      recolhe(1.5);
      if (longo > 0.3) (p.rotation.x = 0.75), (p2.rotation.x = 0.45), (c.rotation.x = -1.1);
      t.rotation.x = -0.1;
    } else if (que === 'plana') {
      this.asas(1, 0.2 + 0.03 * s, 0.06 + 0.04 * s, 0.08);
      recolhe(1.5);
      t.rotation.z = 0.06 * s;
      c.rotation.x = 0.35;
      c.rotation.y = 0.3 * s;
    } else if (que === 'nada') {
      t.rotation.x = 0.02 * s2;
      t.rotation.z = 0.025 * s;
      o[O.pernaD].rotation.x = 0.7 + 0.5 * s;
      o[O.pernaE].rotation.x = 0.7 - 0.5 * s;
      p.rotation.x = 0.05 * s2;
      c.rotation.x = -0.05 * s2;
      c.rotation.y = 0.15 * s;
      r.rotation.y = 0.15 * s2;
    } else {
      // feliz: bate as asas parado
      const u = Math.sin(f * TAU * 4);
      this.asas(0.85, 0.35 + 0.5 * u, 0.3 * u);
      t.rotation.x = -0.3;
      for (const i of [O.pernaD, O.pernaE]) o[i].rotation.x = 0.3;
      r.rotation.y = 0.3 * Math.sin(f * TAU * 6);
    }
  }
}

// ------------------------------------------------------------ medidas

const GALINHA: Ave = {
  corpo: [[-0.16, 0.265, 0.03, 0.04, 0.03], [-0.11, 0.25, 0.068, 0.065, 0.07], [-0.03, 0.225, 0.088, 0.075, 0.095], [0.05, 0.215, 0.086, 0.075, 0.09], [0.11, 0.23, 0.06, 0.06, 0.065], [0.135, 0.245, 0.032, 0.035, 0.035]],
  pescoco: [[0.075, 0.255, 0.058], [0.115, 0.3, 0.042], [0.135, 0.345, 0.03], [0.145, 0.375, 0.026]],
  cabeca: [[0.13, 0.385, 0.022, 0.022], [0.155, 0.392, 0.025, 0.026], [0.178, 0.387, 0.016, 0.017]],
  bico: { p: [0.176, 0.385], comp: 0.03, larg: 0.009, alto: 0.012, desce: 0.006 },
  olho: [0.0225, 0.398, 0.162, 0.0052],
  cauda: { p: [-0.13, 0.285], comp: 0.12, larg: 0.05, sobe: 0.1 },
  asa: { p: [0.072, 0.262, 0.05], braco: 0.13, mao: 0.13, corda: 0.13, dobra: [1.0, 0.45] },
  perna: { x: 0.042, p: [0.17, 0.0], calcanhar: [0.085, -0.03], r: 0.0078, pe: 0.05, coxa: 0.034 },
  crista: 0.02,
  barbela: true,
  passo: 0.26,
  bate: 0.9,
};
const GALO: Ave = { ...GALINHA, pescoco: [[0.075, 0.26, 0.068], [0.12, 0.315, 0.055], [0.142, 0.375, 0.038], [0.15, 0.415, 0.028]], cabeca: [[0.135, 0.425, 0.023, 0.023], [0.16, 0.433, 0.026, 0.027], [0.184, 0.428, 0.017, 0.018]], bico: { ...GALINHA.bico, p: [0.182, 0.426] }, olho: [0.0235, 0.439, 0.167, 0.0054], cauda: { p: [-0.12, 0.28], comp: 0.24, larg: 0.07, sobe: 0, arco: 0.19 }, crista: 0.04 };
const PINTINHO: Ave = {
  corpo: [[-0.045, 0.06, 0.014, 0.015, 0.014], [-0.02, 0.055, 0.032, 0.031, 0.03], [0.012, 0.055, 0.032, 0.03, 0.031], [0.032, 0.062, 0.018, 0.018, 0.018]],
  pescoco: [[0.012, 0.07, 0.026], [0.022, 0.085, 0.022]],
  cabeca: [[0.004, 0.096, 0.016, 0.016], [0.024, 0.098, 0.023, 0.022], [0.042, 0.094, 0.013, 0.013]],
  bico: { p: [0.043, 0.093], comp: 0.014, larg: 0.005, alto: 0.007, desce: 0.002 },
  olho: [0.0205, 0.101, 0.032, 0.0042],
  cauda: { p: [-0.038, 0.066], comp: 0.016, larg: 0.012, sobe: 0.008 },
  asa: { p: [0.029, 0.066, 0.014], braco: 0.026, mao: 0.018, corda: 0.03, dobra: [1, 0.6] },
  perna: { x: 0.015, p: [0.04, 0], calcanhar: [0.018, -0.006], r: 0.0026, pe: 0.02, coxa: 0.01 },
  passo: 0.075,
  bate: 0.9,
};
const POMBO: Ave = {
  corpo: [[-0.13, 0.115, 0.018, 0.014, 0.014], [-0.08, 0.115, 0.042, 0.032, 0.036], [-0.01, 0.108, 0.056, 0.042, 0.052], [0.05, 0.115, 0.05, 0.044, 0.05], [0.085, 0.13, 0.03, 0.03, 0.032]],
  pescoco: [[0.045, 0.14, 0.04], [0.072, 0.17, 0.028], [0.082, 0.195, 0.021]],
  cabeca: [[0.07, 0.202, 0.017, 0.017], [0.09, 0.207, 0.02, 0.02], [0.108, 0.204, 0.011, 0.012]],
  bico: { p: [0.107, 0.203], comp: 0.021, larg: 0.0045, alto: 0.006, desce: 0.003 },
  olho: [0.0185, 0.21, 0.094, 0.0042],
  cauda: { p: [-0.12, 0.116], comp: 0.09, larg: 0.03, sobe: -0.012 },
  asa: { p: [0.045, 0.138, 0.045], braco: 0.12, mao: 0.17, corda: 0.105, dobra: [0.95, 0.5] },
  perna: { x: 0.022, p: [0.075, 0.0], calcanhar: [0.035, -0.012], r: 0.004, pe: 0.028, coxa: 0.017 },
  passo: 0.13,
  bate: 1.05,
};
const PASSARO: Ave = {
  corpo: [[-0.055, 0.045, 0.01, 0.009, 0.008], [-0.03, 0.047, 0.022, 0.018, 0.019], [0.005, 0.05, 0.03, 0.024, 0.028], [0.032, 0.058, 0.025, 0.021, 0.024], [0.045, 0.066, 0.015, 0.014, 0.015]],
  pescoco: [[0.026, 0.068, 0.024], [0.036, 0.08, 0.021]],
  cabeca: [[0.022, 0.088, 0.016, 0.015], [0.04, 0.091, 0.021, 0.019], [0.058, 0.087, 0.012, 0.012]],
  bico: { p: [0.058, 0.087], comp: 0.017, larg: 0.006, alto: 0.009, desce: 0.002 },
  olho: [0.0185, 0.094, 0.046, 0.0038],
  cauda: { p: [-0.05, 0.046], comp: 0.055, larg: 0.013, sobe: 0.004 },
  asa: { p: [0.024, 0.066, 0.026], braco: 0.05, mao: 0.075, corda: 0.05, dobra: [0.9, 0.42] },
  perna: { x: 0.012, p: [0.032, 0.004], calcanhar: [0.016, -0.004], r: 0.002, pe: 0.015, coxa: 0 },
  passo: 0.12,
  bate: 1.1,
  salta: true,
};
const BEMTEVI: Ave = { ...PASSARO, mascara: true, olho: [0.0215, 0.094, 0.047, 0.0036], bico: { p: [0.057, 0.087], comp: 0.026, larg: 0.0065, alto: 0.01, desce: 0.003 } };
const URUBU: Ave = {
  corpo: [[-0.26, 0.29, 0.04, 0.035, 0.03], [-0.17, 0.3, 0.085, 0.07, 0.075], [-0.04, 0.305, 0.115, 0.095, 0.11], [0.08, 0.32, 0.1, 0.09, 0.105], [0.15, 0.345, 0.06, 0.06, 0.065]],
  pescoco: [[0.1, 0.37, 0.065], [0.155, 0.42, 0.036], [0.175, 0.465, 0.026], [0.185, 0.495, 0.024]],
  cabeca: [[0.165, 0.505, 0.022, 0.022], [0.195, 0.512, 0.027, 0.027], [0.225, 0.505, 0.016, 0.018]],
  bico: { p: [0.222, 0.503], comp: 0.055, larg: 0.009, alto: 0.014, desce: 0.018 },
  olho: [0.0245, 0.518, 0.203, 0.0055],
  cauda: { p: [-0.24, 0.29], comp: 0.15, larg: 0.07, sobe: -0.03 },
  asa: { p: [0.1, 0.36, 0.08], braco: 0.34, mao: 0.36, corda: 0.3, dedos: 6, dobra: [0.86, 0.38] },
  perna: { x: 0.05, p: [0.22, 0.0], calcanhar: [0.1, -0.035], r: 0.0095, pe: 0.065, coxa: 0.04 },
  passo: 0.36,
  bate: 0.7,
};
const GAIVOTA: Ave = {
  corpo: [[-0.17, 0.17, 0.02, 0.018, 0.018], [-0.1, 0.17, 0.05, 0.038, 0.045], [-0.01, 0.165, 0.065, 0.05, 0.06], [0.07, 0.175, 0.055, 0.048, 0.055], [0.11, 0.19, 0.032, 0.032, 0.034]],
  pescoco: [[0.065, 0.2, 0.045], [0.1, 0.235, 0.031], [0.11, 0.262, 0.026]],
  cabeca: [[0.095, 0.272, 0.022, 0.022], [0.122, 0.278, 0.026, 0.025], [0.147, 0.273, 0.015, 0.016]],
  bico: { p: [0.146, 0.272], comp: 0.045, larg: 0.006, alto: 0.009, desce: 0.007 },
  olho: [0.0235, 0.283, 0.129, 0.0048],
  cauda: { p: [-0.16, 0.17], comp: 0.09, larg: 0.035, sobe: -0.006 },
  asa: { p: [0.055, 0.195, 0.055], braco: 0.2, mao: 0.3, corda: 0.125, dobra: [0.86, 0.5] },
  perna: { x: 0.027, p: [0.12, 0.0], calcanhar: [0.06, -0.015], r: 0.0045, pe: 0.036, coxa: 0.02, nada: true },
  passo: 0.2,
  bate: 0.75,
};
const PATO: Ave = {
  corpo: [[-0.24, 0.215, 0.028, 0.025, 0.02], [-0.17, 0.2, 0.08, 0.055, 0.065], [-0.05, 0.18, 0.112, 0.072, 0.095], [0.07, 0.175, 0.108, 0.075, 0.095], [0.15, 0.19, 0.078, 0.065, 0.075], [0.185, 0.205, 0.042, 0.04, 0.042]],
  pescoco: [[0.13, 0.225, 0.052], [0.165, 0.275, 0.035], [0.18, 0.325, 0.028], [0.19, 0.36, 0.028]],
  cabeca: [[0.17, 0.372, 0.028, 0.028], [0.2, 0.382, 0.034, 0.033], [0.232, 0.374, 0.022, 0.022]],
  bico: { p: [0.23, 0.37], comp: 0.06, larg: 0.019, alto: 0.019, desce: 0.012, chato: true },
  olho: [0.0305, 0.39, 0.21, 0.006],
  cauda: { p: [-0.225, 0.215], comp: 0.075, larg: 0.045, sobe: 0.03 },
  asa: { p: [0.095, 0.225, 0.08], braco: 0.2, mao: 0.23, corda: 0.15, dobra: [0.9, 0.36] },
  perna: { x: 0.05, p: [0.11, -0.02], calcanhar: [0.055, -0.02], r: 0.0085, pe: 0.06, coxa: 0.03, nada: true },
  calado: 0.115,
  passo: 0.24,
  bate: 0.85,
};
const PATINHO: Ave = {
  corpo: [[-0.06, 0.06, 0.012, 0.012, 0.01], [-0.03, 0.055, 0.034, 0.028, 0.03], [0.015, 0.052, 0.036, 0.029, 0.031], [0.045, 0.06, 0.02, 0.02, 0.02]],
  pescoco: [[0.026, 0.07, 0.022], [0.04, 0.095, 0.018]],
  cabeca: [[0.024, 0.106, 0.016, 0.016], [0.046, 0.11, 0.023, 0.022], [0.064, 0.106, 0.014, 0.014]],
  bico: { p: [0.063, 0.103], comp: 0.022, larg: 0.009, alto: 0.009, desce: 0.004, chato: true },
  olho: [0.0205, 0.115, 0.053, 0.0042],
  cauda: { p: [-0.055, 0.062], comp: 0.02, larg: 0.014, sobe: 0.01 },
  asa: { p: [0.031, 0.066, 0.02], braco: 0.028, mao: 0.02, corda: 0.032, dobra: [1, 0.6] },
  perna: { x: 0.016, p: [0.032, 0], calcanhar: [0.016, -0.004], r: 0.0032, pe: 0.022, coxa: 0, nada: true },
  calado: 0.03,
  passo: 0.08,
  bate: 0.9,
};
const CISNE: Ave = {
  corpo: [[-0.46, 0.33, 0.045, 0.04, 0.035], [-0.34, 0.31, 0.14, 0.1, 0.12], [-0.12, 0.275, 0.205, 0.135, 0.175], [0.12, 0.265, 0.2, 0.135, 0.175], [0.28, 0.29, 0.14, 0.115, 0.135], [0.35, 0.32, 0.075, 0.07, 0.075]],
  pescoco: [[0.26, 0.36, 0.088], [0.36, 0.43, 0.058], [0.395, 0.53, 0.045], [0.36, 0.64, 0.04], [0.335, 0.75, 0.037], [0.36, 0.835, 0.036], [0.405, 0.87, 0.036]],
  cabeca: [[0.385, 0.885, 0.036, 0.036], [0.43, 0.885, 0.045, 0.042], [0.48, 0.865, 0.03, 0.03]],
  bico: { p: [0.475, 0.86], comp: 0.1, larg: 0.022, alto: 0.026, desce: 0.04, chato: true },
  olho: [0.0395, 0.888, 0.452, 0.0065],
  cauda: { p: [-0.43, 0.33], comp: 0.13, larg: 0.075, sobe: 0.05 },
  asa: { p: [0.17, 0.35, 0.2], braco: 0.42, mao: 0.5, corda: 0.34, dobra: [0.92, 0.32] },
  perna: { x: 0.08, p: [0.17, -0.05], calcanhar: [0.085, -0.05], r: 0.013, pe: 0.1, coxa: 0.05, nada: true },
  calado: 0.17,
  passo: 0.4,
  bate: 0.65,
};
const CISNEZINHO: Ave = { ...PATINHO, pescoco: [[0.026, 0.07, 0.022], [0.042, 0.095, 0.016], [0.046, 0.122, 0.015]], cabeca: [[0.032, 0.132, 0.016, 0.016], [0.052, 0.135, 0.021, 0.02], [0.07, 0.13, 0.013, 0.013]], bico: { ...PATINHO.bico, p: [0.069, 0.128] }, olho: [0.0188, 0.14, 0.059, 0.0038] };

// ------------------------------------------------------------ penas

const BRANCO = cor('#eceae2');
const PRETO = cor('#171516');
const AMARELO = cor('#d69a2c');
const VERMELHO = cor('#b3241c');
const LARANJA = cor('#d9782a');
const PES = cor('#c9973a');

interface Cores {
  corpo: Cor;
  barriga?: Cor;
  asa?: Cor;
  mao?: Cor;
  cabeca?: Cor;
  cauda?: Cor;
  bico: Cor;
  pe: Cor;
}
const penas = (c: Cores, mais?: (parte: ParteDaAve, p: P3, n: P3, r: Cor) => Cor | Mancha): Pena => (parte, p, n) => {
  let r = parte === 'bico' ? c.bico : parte === 'pe' ? c.pe : parte === 'crista' ? VERMELHO : parte === 'asa' ? (c.asa ?? c.corpo) : parte === 'mao' ? (c.mao ?? c.asa ?? c.corpo) : parte === 'cabeca' || parte === 'pescoco' ? (c.cabeca ?? c.corpo) : parte === 'cauda' ? (c.cauda ?? c.corpo) : c.corpo;
  if (parte === 'corpo' || parte === 'coxa') r = mistura(r, c.barriga ?? r, vai(0.1, -0.6, n[1]));
  return mais ? mais(parte, p, n, r) : r;
};

const RUIVA = penas({ corpo: cor('#8f4a22'), barriga: cor('#a8693a'), asa: cor('#7a3b1a'), mao: cor('#5c2c15'), cabeca: cor('#a55a28'), cauda: cor('#2a1c16'), bico: PES, pe: PES });
const BRANCA = penas({ corpo: BRANCO, asa: cor('#e2ded2'), cauda: cor('#dad5c8'), bico: PES, pe: PES });
const CARIJO: Pena = (parte, p, n) => {
  const c = penas({ corpo: cor('#d4d1ca'), bico: PES, pe: PES })(parte, p, n);
  return parte === 'bico' || parte === 'pe' || parte === 'crista' ? c : { a: c as Cor, b: cor('#2b292a'), k: 0.5 + (mancha(p, 42, 5) - 0.5) * 2 };
};
const DE_BRIGA = penas({ corpo: cor('#1d2a26'), barriga: PRETO, asa: cor('#8a3417'), mao: cor('#1c2f2b'), cabeca: cor('#c46a1e'), cauda: cor('#123a34'), bico: PES, pe: PES }, (parte, _p, n, r) => (parte === 'corpo' && n[1] > 0.4 ? cor('#a8431a') : r));
const GALO_BRANCO = penas({ corpo: BRANCO, asa: cor('#ddd3bd'), cabeca: cor('#efe3c2'), cauda: cor('#cfcabd'), bico: PES, pe: PES });
const PENUGEM = (c: string, d?: string): Pena => penas({ corpo: cor(c), bico: LARANJA, pe: LARANJA }, (parte, p, n, r) => (d && parte !== 'bico' && parte !== 'pe' ? { a: r, b: cor(d), k: 0.5 + Math.min((n[1] - 0.45) * 1.4, (0.012 - Math.abs(p[0])) * 50) } : r));
const CINZA = penas({ corpo: cor('#7d8590'), barriga: cor('#8b929c'), asa: cor('#9aa1ab'), mao: cor('#4a4f58'), cabeca: cor('#3f4a55'), cauda: cor('#3d4148'), bico: cor('#33302f'), pe: cor('#b5493c') }, (parte, p, _n, r) => (parte === 'pescoco' ? { a: cor('#2f6a58'), b: cor('#6a4478'), k: 0.5 + (0.165 - p[1]) * 16 } : parte === 'asa' ? { a: r, b: cor('#2f3238'), k: p[2] < -0.012 ? 0.8 : 0.1 } : r));
const POMBO_BRANCO: Pena = (parte, p, n) => {
  const c = penas({ corpo: cor('#dedcd6'), bico: cor('#8a6a60'), pe: cor('#b5493c') })(parte, p, n) as Cor;
  return parte === 'bico' || parte === 'pe' ? c : { a: c, b: cor('#5a4a44'), k: 0.5 + (mancha(p, 14, 2) - 0.56) * 3 };
};
/** Bem-te-vi: barriga amarela, garganta e sobrancelha brancas, máscara preta. */
const AMARELA = penas({ corpo: cor('#6d5a3c'), barriga: cor('#e6bd1e'), asa: cor('#7a5e3a'), mao: cor('#5d4a30'), cauda: cor('#5d4a30'), bico: PRETO, pe: PRETO }, (parte, _p, n, r) => {
  if (parte === 'corpo') return { a: r, b: cor('#e8bf1c'), k: 0.5 - (n[1] - 0.12) * 1.6 };
  if (parte === 'pescoco') return n[2] > 0.1 || n[1] < 0 ? cor('#efece2') : cor('#4a3c2a');
  if (parte === 'cabeca') return BRANCO;
  return r;
});
const PARDAL = penas({ corpo: cor('#8a6a4a'), barriga: cor('#b9ad9a'), asa: cor('#7c4c2a'), mao: cor('#4e3a2a'), cabeca: cor('#7a6a5c'), cauda: cor('#4e3e30'), bico: cor('#2e2824'), pe: cor('#8a6a58') }, (parte, _p, n, r) => (parte === 'pescoco' && n[2] > 0.3 ? cor('#231d1a') : parte === 'cabeca' && Math.abs(n[0]) > 0.75 ? cor('#c9c0b0') : r));
const URUBU_PRETO = penas({ corpo: cor('#1c1a1a'), asa: cor('#211e1d'), mao: cor('#2a2726'), cabeca: cor('#3c3938'), cauda: cor('#161414'), bico: cor('#5a5148'), pe: cor('#8a8478') }, (parte, p, n, r) => (parte === 'mao' && n[1] < 0 ? { a: r, b: cor('#b5b0a6'), k: 0.5 + (Math.abs(p[0]) - 0.66) * 4 } : r));
const GAIVOTA_CINZA = penas({ corpo: BRANCO, asa: cor('#8f979f'), mao: cor('#7a828a'), bico: cor('#dba02e'), pe: cor('#d2a24a') }, (parte, p, _n, r) => (parte === 'mao' ? { a: r, b: PRETO, k: 0.5 + (Math.abs(p[0]) - 0.43) * 9 } : r));
const PATO_BRANCO = penas({ corpo: BRANCO, asa: cor('#e4e1d6'), bico: LARANJA, pe: LARANJA });
/** Pato-do-mato: preto, com branco na asa e a cara vermelha. */
const DO_MATO = penas({ corpo: cor('#1f2624'), asa: cor('#22332f'), mao: cor('#1c2120'), cauda: PRETO, bico: cor('#5a4a48'), pe: cor('#3a3432') }, (parte, p, _n, r) => (parte === 'asa' ? { a: r, b: BRANCO, k: 0.5 + (p[2] - 0.09) * 8 } : parte === 'cabeca' ? { a: r, b: VERMELHO, k: 0.5 + (p[2] - 0.2) * 26 } : r));
/** Marreco de cabeça verde. */
const MARRECO = penas({ corpo: cor('#a39d94'), barriga: cor('#c4beb3'), asa: cor('#7f776c'), mao: cor('#5a524a'), cabeca: cor('#1d5a3c'), cauda: cor('#2a2624'), bico: AMARELO, pe: LARANJA }, (parte, p, _n, r) => (parte === 'corpo' ? { a: r, b: cor('#5a3524'), k: 0.5 + (p[2] - 0.09) * 9 } : parte === 'pescoco' ? (p[1] < 0.27 && p[1] > 0.24 ? BRANCO : p[1] <= 0.24 ? cor('#5a3524') : r) : r));
const CISNE_BRANCO = penas({ corpo: cor('#f3f1ea'), asa: cor('#ebe8df'), bico: LARANJA, pe: cor('#2a2726') }, (parte, p, _n, r) => (parte === 'bico' ? { a: r, b: PRETO, k: 0.5 + (0.49 - p[2]) * 40 } : parte === 'cabeca' && p[2] > 0.47 ? PRETO : r));
/** Cisne de pescoço preto, o que vive no sul da América. */
const PESCOCO_PRETO = penas({ corpo: cor('#f3f1ea'), asa: cor('#ebe8df'), cabeca: cor('#1a1718'), bico: cor('#6f7680'), pe: cor('#b58a80') }, (parte, p, _n, r) => (parte === 'pescoco' ? { a: cor('#f3f1ea'), b: cor('#1a1718'), k: 0.5 + (p[1] - 0.46) * 9 } : parte === 'bico' ? { a: r, b: VERMELHO, k: 0.5 + (0.5 - p[2]) * 40 } : r));

export interface DeAve {
  medidas: Ave;
  pelos: Pena[];
  tam: number;
}
export const DE_AVE = {
  galinha: { medidas: GALINHA, pelos: [RUIVA, BRANCA, CARIJO], tam: 1 },
  galo: { medidas: GALO, pelos: [DE_BRIGA, GALO_BRANCO], tam: 1.14 },
  pintinho: { medidas: PINTINHO, pelos: [PENUGEM('#e8c14a'), PENUGEM('#d3a24a', '#4a3322')], tam: 1.05 },
  pombo: { medidas: POMBO, pelos: [CINZA, POMBO_BRANCO], tam: 1.1 },
  bemtevi: { medidas: BEMTEVI, pelos: [AMARELA], tam: 1.5 },
  pardal: { medidas: PASSARO, pelos: [PARDAL], tam: 1.15 },
  urubu: { medidas: URUBU, pelos: [URUBU_PRETO], tam: 1.15 },
  gaivota: { medidas: GAIVOTA, pelos: [GAIVOTA_CINZA], tam: 1.15 },
  pato: { medidas: PATO, pelos: [PATO_BRANCO, DO_MATO, MARRECO], tam: 1 },
  patinho: { medidas: PATINHO, pelos: [PENUGEM('#e3bd42'), PENUGEM('#d8b04a', '#3f2e22')], tam: 1.1 },
  cisne: { medidas: CISNE, pelos: [CISNE_BRANCO, PESCOCO_PRETO], tam: 1.05 },
  cisnezinho: { medidas: CISNEZINHO, pelos: [PENUGEM('#a8a39b')], tam: 1.9 },
} satisfies Record<string, DeAve>;
