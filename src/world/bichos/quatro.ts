import * as THREE from 'three';
import { cor, Malha, vai, type Anel, type Cor, type Mancha, type P3, type Presa } from './forma';

/** Bichos de quatro patas: medidas do corpo, malha e movimentos. */

/** Ossos: tronco, garupa, pescoço, cabeça, queixo, rabo (2), orelhas, e três por perna. */
const O = { tronco: 0, garupa: 1, pescoco: 2, cabeca: 3, queixo: 4, rabo: 5, rabo2: 6, orelhas: 7, pernas: 8 };
export const OSSOS_DE_QUATRO = 20;

/** Uma perna vista de lado, de cima para baixo: [altura, para a frente]. */
interface Perna {
  x: number;
  alto: [number, number];
  joelho: [number, number];
  canela: [number, number];
  pe: [number, number];
  /** Grossura em cada junta. */
  r: [number, number, number, number];
}

export interface Quatro {
  /** Da garupa ao peito: [z, y, meia largura, para cima, para baixo]. */
  corpo: [number, number, number, number, number][];
  pescoco: [number, number, number, number][];
  /** Da nuca ao focinho. */
  cabeca: [number, number, number, number, number][];
  queixo: [number, number, number, number][];
  /** Raiz, ponta (a partir da raiz), largura; `cai`: dobrada para baixo no meio. */
  orelha: { p: P3; ponta: P3; larg: number; cai?: P3 };
  olho: [number, number, number, number];
  frente: Perna;
  tras: Perna;
  pata: { comp: number; larg: number; alto: number; casco?: boolean };
  rabo: [number, number, number][];
  /** Tufo na ponta do rabo (vaca, jumento) ou rabo de crina (cavalo). */
  tufo?: number;
  crina?: { alto: number; larg: number };
  chifre?: { p: P3; pts: P3[]; r: number };
  cupim?: [number, number, number, number, number];
  barbela?: number;
  ubere?: boolean;
  barbicha?: boolean;
  /** Quanto o corpo desce deitado e onde a cabeça chega para comer. */
  deitado: number;
  /** Passos: comprimento andando, trotando e correndo (m) e altura do pé. */
  passo: { anda: number; trota: number; corre: number; alto: number };
  arreio?: 'sela' | 'carroca';
  /** Quanto da ponta do focinho é nariz. */
  nariz?: number;
}

/** Pedaços da pele, para a pintura. */
export type Parte = 'corpo' | 'pescoco' | 'cabeca' | 'focinho' | 'queixo' | 'orelha' | 'perna' | 'pata' | 'rabo' | 'tufo' | 'crina' | 'chifre' | 'ubere';
export type Pelo = (parte: Parte, p: P3, n: P3) => Cor | Mancha;

const OLHO = cor('#120d0a');
const BRILHO = cor('#f4f4f0');
const COURO = cor('#5a331c');
const COURO_ESCURO = cor('#33201a');

export function malhaDeQuatro(q: Quatro, pelo: Pelo, perto: boolean): Malha {
  const m = new Malha();
  const [N, M, K] = perto ? [12, 8, 6] : [7, 5, 4];
  const zs = q.corpo.map((r) => r[0]);
  const [z0, z1] = [zs[0], zs[zs.length - 1]];
  const meio = (z0 + z1) / 2 - (z1 - z0) * 0.08;
  const noCorpo = (z: number): Presa => {
    const k = vai(meio - (z1 - z0) * 0.16, meio + (z1 - z0) * 0.16, z);
    return k <= 0 ? [[O.garupa, 1]] : k >= 1 ? [[O.tronco, 1]] : [[O.tronco, k], [O.garupa, 1 - k]];
  };
  const corpo = q.corpo.map(([z, y, rx, ry, rb]): Anel => ({ c: [0, y, z], rx, ry, rb, w: noCorpo(z) }));
  const de = (parte: Parte) => (p: P3, n: P3) => pelo(parte, p, n);
  m.tubo(corpo, N, de('corpo'), { p0: q.corpo[0][2] * 0.5, p1: q.corpo[zs.length - 1][2] * 0.5, fase: 0.5 });
  /** Para onde olha a pele do corpo perto de um ponto: a emenda das pernas e do pescoço some na luz. */
  const doCorpo = (p: P3): P3 => {
    let k = 0;
    while (k < corpo.length - 2 && corpo[k + 1].c[2] < p[2]) k++;
    const [a, b] = [corpo[k], corpo[k + 1]];
    const t = Math.min(1, Math.max(0, (p[2] - a.c[2]) / (b.c[2] - a.c[2])));
    const [cy, rx, ry, rb] = [a.c[1] + (b.c[1] - a.c[1]) * t, a.rx + (b.rx - a.rx) * t, a.ry + (b.ry - a.ry) * t, a.rb! + (b.rb! - a.rb!) * t];
    const y = p[1] - cy;
    const n: P3 = [p[0] / rx ** 2, y / (y < 0 ? rb : ry) ** 2, 0];
    const l = Math.hypot(...n) || 1;
    return [n[0] / l, n[1] / l, 0];
  };
  if (q.cupim) {
    const [z, y, rx, ry, rz] = q.cupim;
    m.bola([0, y, z], [rx, ry, rz], [[O.tronco, 1]], de('corpo'), M);
  }
  // pescoço: a base obedece ao tronco, a ponta à cabeça
  const np = q.pescoco.length - 1;
  const pescoco = q.pescoco.map(([z, y, rx, ry], i): Anel => ({ c: [0, y, z], rx, ry, w: i === 0 ? [[O.tronco, 1]] : i === np ? [[O.pescoco, 0.5], [O.cabeca, 0.5]] : i === 1 && np > 2 ? [[O.pescoco, 0.6], [O.tronco, 0.4]] : [[O.pescoco, 1]] }));
  const [b0, b1] = [pescoco[0].c, pescoco[1].c];
  m.tubo(pescoco, perto ? 10 : 6, de('pescoco'), { fase: 0.5, funde: (p) => [doCorpo(p), 0.85 * vai(0.75, 0, ((p[2] - b0[2]) * (b1[2] - b0[2]) + (p[1] - b0[1]) * (b1[1] - b0[1])) / ((b1[2] - b0[2]) ** 2 + (b1[1] - b0[1]) ** 2))] });
  if (q.barbela) {
    const an = [...q.corpo.slice(-3).map(([z, y, , , rb]): Anel => ({ c: [0, y - rb, z], rx: 0.02, ry: q.barbela! * 0.8, w: [[O.tronco, 1]] })), ...pescoco.slice(1).map((a): Anel => ({ c: [0, a.c[1] - a.ry * 0.9, a.c[2] + a.ry * 0.35], rx: 0.015, ry: q.barbela! * 0.5, w: a.w }))];
    m.tubo(an, 4, de('pescoco'), { p0: 0.05, p1: 0.02 });
  }
  const naCabeca: Presa = [[O.cabeca, 1]];
  const cabeca = q.cabeca.map(([z, y, rx, ry, rb]): Anel => ({ c: [0, y, z], rx, ry, rb, w: naCabeca }));
  const ponta = q.cabeca[q.cabeca.length - 1];
  const nariz = ponta[0] - (ponta[0] - q.cabeca[0][0]) * (q.nariz ?? 0.12);
  m.tubo(cabeca, perto ? 10 : 7, (p, n) => pelo(p[2] > nariz ? 'focinho' : 'cabeca', p, n), { p0: ponta[2] * 0.6, p1: ponta[2] * 0.45, fase: 0.5 });
  m.tubo(q.queixo.map(([z, y, rx, ry]): Anel => ({ c: [0, y, z], rx, ry, w: [[O.queixo, 1]] })), K, de('queixo'), { p1: q.queixo[q.queixo.length - 1][2] * 0.5 });
  for (const s of [1, -1]) {
    const { p, ponta: t, larg, cai } = q.orelha;
    const pts: P3[] = cai ? [p, [p[0] + t[0], p[1] + t[1], p[2] + t[2]], [p[0] + cai[0], p[1] + cai[1], p[2] + cai[2]]] : [p, [p[0] + t[0] * 0.45, p[1] + t[1] * 0.45, p[2] + t[2] * 0.45], [p[0] + t[0], p[1] + t[1], p[2] + t[2]]];
    const l = [larg * 0.75, larg, cai ? larg * 0.55 : larg * 0.18];
    m.tubo(pts.map((c, i): Anel => ({ c: [c[0] * s, c[1], c[2]], rx: l[i], ry: l[i] * 0.28, w: [[O.orelhas, 1]] })), K, de('orelha'), { p1: larg * 0.3, lado: cai ? [0, 0, 1] : [1, 0, -0.5 * s] });
    const [ox, oy, oz, r] = q.olho;
    m.bola([ox * s, oy, oz], [r * 0.8, r, r], naCabeca, () => OLHO, perto ? 6 : 4);
    if (perto) m.bola([(ox + r * 0.62) * s, oy + r * 0.42, oz + r * 0.42], [r * 0.24, r * 0.24, r * 0.24], naCabeca, () => BRILHO, 4);
    if (q.chifre) {
      const { p: b, pts: cp, r: cr } = q.chifre;
      m.tubo([[0, 0, 0] as P3, ...cp].map((c, i, a): Anel => ({ c: [(b[0] + c[0]) * s, b[1] + c[1], b[2] + c[2]], rx: cr * (1 - (0.8 * i) / (a.length - 1)), ry: cr * (1 - (0.8 * i) / (a.length - 1)), w: naCabeca })), K, de('chifre'), { p1: cr, lado: [0, 0, 1] });
    }
  }
  // pernas
  ([[q.frente, 1, 0], [q.frente, -1, 1], [q.tras, 1, 2], [q.tras, -1, 3]] as const).forEach(([p, s, i]) => {
    const b = O.pernas + i * 3;
    const atras = i > 1;
    const x = p.x * s;
    const c = ([y, z]: [number, number], dx = 0): P3 => [x + dx * s, y, z];
    const e = (a: [number, number], d: [number, number], t: number): [number, number] => [a[0] + (d[0] - a[0]) * t, a[1] + (d[1] - a[1]) * t];
    const [r0, r1, r2, r3] = p.r;
    const pai = atras ? O.garupa : O.tronco;
    const funda = atras ? 1.45 : 1.3;
    const an: Anel[] = [
      { c: c([p.alto[0] + r0 * 0.5, p.alto[1]], -r0 * 0.35), rx: r0 * 0.55, ry: r0 * funda * 0.8, w: [[pai, 1]] },
      { c: c(p.alto, -r0 * 0.05), rx: r0 * 0.8, ry: r0 * funda, w: [[pai, 0.55], [b, 0.45]] },
      { c: c(e(p.alto, p.joelho, 0.55)), rx: (r0 * 0.45 + r1 * 0.5), ry: (r0 * 0.5 + r1 * 0.6) * (atras ? 1.15 : 1), w: [[b, 1]] },
      { c: c(p.joelho), rx: r1 * 0.9, ry: r1 * 1.1, w: [[b, 0.5], [b + 1, 0.5]] },
      { c: c(e(p.joelho, p.canela, 0.5)), rx: r1 * 0.45 + r2 * 0.5, ry: r1 * 0.6 + r2 * 0.5, w: [[b + 1, 1]] },
      { c: c(p.canela), rx: r2, ry: r2 * 1.15, w: [[b + 1, 0.5], [b + 2, 0.5]] },
      { c: c(e(p.canela, p.pe, 0.45)), rx: r3 * 0.85, ry: r3 * 0.95, w: [[b + 2, 1]] },
      { c: c([p.pe[0], p.pe[1]]), rx: r3, ry: r3 * 1.05, w: [[b + 2, 1]] },
    ];
    m.tubo(perto ? an : an.filter((_, k) => k !== 4 && k !== 6), M, de('perna'), { funde: (p_) => [doCorpo(p_), 0.95 * vai(p.joelho[0] + (p.alto[0] - p.joelho[0]) * 0.35, p.alto[0], p_[1])] });
    const { comp, larg, alto, casco } = q.pata;
    const [py, pz] = p.pe;
    if (casco) m.tubo([{ c: [x, py + alto * 0.1, pz], rx: larg * 0.86, ry: comp * 0.42, w: [[b + 2, 1]] }, { c: [x, 0, pz + comp * 0.18], rx: larg * 1.08, ry: comp * 0.56, w: [[b + 2, 1]] }], M, de('pata'));
    else m.tubo([-0.32, 0.1, 0.45].map((t, k): Anel => ({ c: [x, alto * [0.62, 0.55, 0.42][k], pz + comp * t], rx: larg * [0.8, 1.05, 0.95][k], ry: alto * [0.6, 0.6, 0.46][k], rb: alto * [0.6, 0.55, 0.42][k], w: [[b + 2, 1]] })), K + (perto ? 1 : 0), de('pata'), { p0: comp * 0.08, p1: comp * 0.14 });
  });
  // rabo
  const nr = q.rabo.length - 1;
  const rabo = q.rabo.map(([z, y, r], i): Anel => ({ c: [0, y, z], rx: r, ry: r, w: i === 0 ? [[O.garupa, 0.6], [O.rabo, 0.4]] : i * 2 < nr ? [[O.rabo, 1]] : i * 2 === nr ? [[O.rabo, 0.5], [O.rabo2, 0.5]] : [[O.rabo2, 1]] }));
  m.tubo(rabo, K, (p, n) => pelo(q.tufo && q.crina ? 'tufo' : 'rabo', p, n), { p1: q.rabo[nr][2] * 1.2 });
  if (q.tufo && !q.crina) {
    const [z, y] = q.rabo[nr];
    m.tubo([0, 0.4, 1].map((t): Anel => ({ c: [0, y - q.tufo! * t, z], rx: [0.02, 0.035, 0.012][t === 0 ? 0 : t < 1 ? 1 : 2], ry: [0.02, 0.035, 0.012][t === 0 ? 0 : t < 1 ? 1 : 2], w: [[O.rabo2, 1]] })), K, de('tufo'), { p1: 0.03 });
  }
  if (q.crina) {
    const { alto, larg } = q.crina;
    const topo = pescoco.map((a, i): Anel => {
      const b = pescoco[Math.min(np, i + 1)].c;
      const c = pescoco[Math.max(0, i - 1)].c;
      const l = Math.hypot(b[1] - c[1], b[2] - c[2]);
      return { c: [0, a.c[1] + ((b[2] - c[2]) / l) * (a.ry + alto * 0.25), a.c[2] - ((b[1] - c[1]) / l) * (a.ry + alto * 0.25)], rx: larg, ry: alto, w: a.w };
    });
    const nuca = q.cabeca[1];
    topo.push({ c: [0, nuca[1] + nuca[3] + alto * 0.1, nuca[0] + 0.02], rx: larg * 1.1, ry: alto * 0.5, w: naCabeca });
    m.tubo(topo, K, de('crina'), { p0: 0.03, p1: alto * 0.6 });
  }
  if (q.ubere) {
    const z = q.tras.alto[1] + 0.12;
    m.bola([0, q.corpo[2][1] - q.corpo[2][4] - 0.02, z], [0.13, 0.1, 0.15], [[O.garupa, 1]], de('ubere'), M);
    if (perto) for (const [dx, dz] of [[0.05, 0.05], [-0.05, 0.05], [0.05, -0.05], [-0.05, -0.05]]) m.tubo([0, 1].map((t): Anel => ({ c: [dx, q.corpo[2][1] - q.corpo[2][4] - 0.09 - t * 0.05, z + dz], rx: 0.014, ry: 0.014, w: [[O.garupa, 1]] })), 4, de('ubere'));
  }
  if (q.barbicha) {
    const [z, y] = q.queixo[q.queixo.length - 2];
    m.tubo([0, 1].map((t): Anel => ({ c: [0, y - t * 0.1, z + 0.01 - t * 0.015], rx: 0.018 - t * 0.012, ry: 0.022 - t * 0.014, w: [[O.queixo, 1]] })), 4, de('tufo'), { p1: 0.02 });
  }
  if (q.arreio) arreia(m, q, corpo, cabeca, perto);
  return m;
}

/** Sela, manta, cabresto e rédeas; ou os arreios de puxar carroça. */
function arreia(m: Malha, q: Quatro, corpo: Anel[], cabeca: Anel[], perto: boolean): void {
  const couro = () => COURO;
  const escuro = () => COURO_ESCURO;
  const dorso = q.corpo[Math.floor(q.corpo.length / 2)];
  const [z, y, rx, ry] = dorso;
  const w: Presa = [[O.tronco, 1]];
  const listra = [cor('#a32c22'), cor('#e6d3a4'), cor('#1f4a7a')];
  if (q.arreio === 'sela') {
    m.pano(corpo, z - 0.2, z + 0.34, 1.35, 0.016, (p) => listra[[0, 1, 0, 2, 0, 1, 0][Math.min(6, Math.max(0, Math.floor(((p[2] - z + 0.2) / 0.54) * 7)))]], 10, perto ? 6 : 3);
    const s = y + ry;
    m.tubo(([[-0.13, 0.12, 0.13, 0.1], [-0.07, 0.06, 0.15, 0.05], [0.04, 0.045, 0.13, 0.04], [0.15, 0.06, 0.1, 0.05], [0.21, 0.1, 0.05, 0.07]] as const).map(([dz, dy, r, a]): Anel => ({ c: [0, s + dy - 0.03, z + 0.06 + dz], rx: r, ry: a * 0.7, rb: 0.06, w })), perto ? 8 : 6, couro, { p0: 0.02, p1: 0.03 });
    m.tubo([{ c: [0, s + 0.08, z + 0.27], rx: 0.022, ry: 0.022, w }, { c: [0, s + 0.16, z + 0.29], rx: 0.03, ry: 0.03, w }], 5, escuro, { p1: 0.015 });
    m.pano(corpo, z + 0.12, z + 0.18, Math.PI, 0.02, escuro, 14, 1);
    for (const d of [1, -1]) {
      const x = (rx + 0.03) * d;
      m.tubo([{ c: [x * 0.8, s - 0.02, z + 0.12], rx: 0.09, ry: 0.012, w }, { c: [x * 1.02, y - 0.02, z + 0.13], rx: 0.1, ry: 0.012, w }, { c: [x * 1.0, y - 0.16, z + 0.14], rx: 0.06, ry: 0.012, w }], K6(perto), couro, { lado: [0, 0, 1] });
      m.tubo([{ c: [x * 1.08, y - 0.1, z + 0.15], rx: 0.016, ry: 0.006, w }, { c: [x * 1.08 + 0.09 * d, y - 0.4, z + 0.16], rx: 0.016, ry: 0.006, w }], 4, escuro, { lado: [0, 0, 1] });
      m.caixa([x * 1.08 + 0.09 * d - 0.05, y - 0.43, z + 0.1], [x * 1.08 + 0.09 * d + 0.05, y - 0.4, z + 0.22], w, escuro);
    }
  } else {
    const p = q.corpo[q.corpo.length - 2];
    m.pano(corpo, z + 0.02, z + 0.12, 2.6, 0.018, couro, 12, 1);
    m.tubo([[-0.16, 0.12], [0.0, 0.17], [0.1, 0.02], [0.05, -0.18]].map(([dz, dy]): Anel => ({ c: [0, p[1] + dy, p[0] + dz], rx: p[2] + 0.04, ry: 0.03, w })), perto ? 10 : 6, escuro);
  }
  // cabresto e rédeas
  const n = cabeca.length;
  const [f0, f1] = [cabeca[n - 3], cabeca[n - 2]];
  m.pano(cabeca, (f0.c[2] + f1.c[2]) / 2, (f0.c[2] + f1.c[2]) / 2 + 0.03, Math.PI, 0.008, escuro, 10, 1);
  m.pano(cabeca, cabeca[1].c[2] + 0.02, cabeca[1].c[2] + 0.045, Math.PI, 0.008, escuro, 10, 1);
  for (const d of [1, -1]) {
    const na: Presa = [[O.cabeca, 1]];
    m.tubo([{ c: [(cabeca[1].rx + 0.006) * d, cabeca[1].c[1], cabeca[1].c[2] + 0.03], rx: 0.012, ry: 0.004, w: na }, { c: [(f1.rx + 0.008) * d, f1.c[1] - 0.01, f1.c[2]], rx: 0.012, ry: 0.004, w: na }], 4, escuro, { lado: [0, 1, 0] });
    m.tubo([{ c: [(f1.rx + 0.012) * d, f1.c[1] - 0.03, f1.c[2]], rx: 0.008, ry: 0.008, w: na }, { c: [0.13 * d, q.pescoco[1][1] - 0.02, q.pescoco[1][0] + 0.02], rx: 0.008, ry: 0.008, w: [[O.pescoco, 1]] }, { c: [0.05 * d, y + ry + 0.13, z + 0.33], rx: 0.008, ry: 0.008, w }], 4, escuro);
  }
}
const K6 = (perto: boolean) => (perto ? 6 : 4);

// ------------------------------------------------------------ movimentos

export const GESTOS_DE_QUATRO = ['parado', 'anda', 'trota', 'corre', 'come', 'deita', 'dorme', 'senta', 'voz', 'feliz', 'nado'] as const;
export type GestoDeQuatro = (typeof GESTOS_DE_QUATRO)[number];

const TAU = Math.PI * 2;
const V = new THREE.Vector3();
const angulo = (dy: number, dz: number) => Math.atan2(dz, -dy);

export class BonecoDeQuatro {
  readonly ossos: THREE.Object3D[] = [];
  /** Onde cada osso prende, no corpo parado. */
  readonly raiz: P3[] = [];
  private pernas: { p: Perna; b: number; pai: number; l: [number, number, number]; a: [number, number, number]; dobra: number }[] = [];

  constructor(private q: Quatro) {
    const { corpo, pescoco, cabeca, queixo, orelha, rabo, frente, tras } = q;
    const meio = corpo[Math.floor(corpo.length / 2)];
    const nr = rabo.length - 1;
    const r = this.raiz;
    r[O.tronco] = [0, meio[1], meio[0]];
    r[O.garupa] = [0, meio[1], meio[0]];
    r[O.pescoco] = [0, pescoco[0][1], pescoco[0][0]];
    r[O.cabeca] = [0, cabeca[0][1], cabeca[0][0]];
    r[O.queixo] = [0, queixo[0][1], queixo[0][0]];
    r[O.rabo] = [0, rabo[0][1], rabo[0][0]];
    r[O.rabo2] = [0, rabo[Math.ceil(nr / 2)][1], rabo[Math.ceil(nr / 2)][0]];
    r[O.orelhas] = [0, orelha.p[1], orelha.p[2]];
    const pais = [-1, O.tronco, O.tronco, O.pescoco, O.cabeca, O.garupa, O.rabo, O.cabeca];
    ([[frente, 1], [frente, -1], [tras, 1], [tras, -1]] as const).forEach(([p, s], i) => {
      const b = O.pernas + i * 3;
      const pts = [p.alto, p.joelho, p.canela, [0, p.pe[1]] as [number, number]];
      pts.slice(0, 3).forEach(([y, z], k) => {
        r[b + k] = [p.x * s, y, z];
        pais[b + k] = k ? b + k - 1 : i > 1 ? O.garupa : O.tronco;
      });
      const seg = [0, 1, 2].map((k) => [pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]]);
      const a = seg.map(([y, z]) => angulo(y, z)) as [number, number, number];
      this.pernas.push({ p, b, pai: i > 1 ? O.garupa : O.tronco, l: seg.map(([y, z]) => Math.hypot(y, z)) as [number, number, number], a, dobra: Math.sign(a[0] - a[1]) || 1 });
    });
    r.forEach((p, i) => {
      const o = new THREE.Object3D();
      this.ossos.push(o);
      const pai = pais[i];
      const b = pai < 0 ? [0, 0, 0] : r[pai];
      o.position.set(p[0] - b[0], p[1] - b[1], p[2] - b[2]);
      o.userData.casa = o.position.clone();
      if (pai >= 0) this.ossos[pai].add(o);
    });
  }

  private solta(): void {
    for (const o of this.ossos) {
      o.position.copy(o.userData.casa);
      o.rotation.set(0, 0, 0);
    }
  }

  /** Põe o pé `i` no lugar (contado de onde ele fica parado), com a canela virada `giro` (rad). */
  private pe(i: number, dx: number, y: number, dz: number, giro = 0): void {
    const { p, b, pai, l, a, dobra } = this.pernas[i];
    const o = this.ossos;
    o[0].updateMatrixWorld(true);
    const h = V.setFromMatrixPosition(o[b].matrixWorld);
    const vira = o[O.tronco].rotation.x + (pai === O.garupa ? o[O.garupa].rotation.x : 0);
    const a3 = a[2] + giro;
    const [jy, jz] = [y + Math.cos(a3) * l[2], p.pe[1] + dz - Math.sin(a3) * l[2]];
    let [ty, tz] = [jy - h.y, jz - h.z];
    let d = Math.hypot(ty, tz);
    const max = (l[0] + l[1]) * 0.997;
    if (d > max) (ty *= max / d), (tz *= max / d), (d = max);
    const min = Math.abs(l[0] - l[1]) * 1.02 + 0.001;
    if (d < min) (ty *= min / d), (tz *= min / d), (d = min);
    const base = angulo(ty, tz);
    const A = Math.acos(THREE.MathUtils.clamp((l[0] ** 2 + d * d - l[1] ** 2) / (2 * l[0] * d), -1, 1));
    const a1 = base + dobra * A;
    const [ky, kz] = [-Math.cos(a1) * l[0], Math.sin(a1) * l[0]];
    const a2 = angulo(ty - ky, tz - kz);
    const [g1, g2, g3] = [a[0] - a1, a[1] - a2, a[2] - a3];
    o[b].rotation.x = g1 - vira;
    o[b + 1].rotation.x = g2 - g1;
    o[b + 2].rotation.x = g3 - g2;
    o[b].rotation.z = Math.atan2(dx, h.y);
  }

  /** Perna de trás de quem está deitado: coxa para a frente do lado da barriga, canela de volta e o pé no chão. */
  private dobrada(i: number): void {
    const { b, l, a } = this.pernas[i];
    const o = this.ossos;
    o[0].updateMatrixWorld(true);
    const h = V.setFromMatrixPosition(o[b].matrixWorld).y;
    const a1 = 1.2;
    const a2 = -Math.acos(THREE.MathUtils.clamp((h - Math.cos(a1) * l[0] - 0.02) / l[1], -0.2, 1));
    const [g1, g2, g3] = [a[0] - a1, a[1] - a2, a[2] - 1.45];
    o[b].rotation.set(g1, 0, i === 2 ? 0.3 : -0.3);
    o[b + 1].rotation.x = g2 - g1;
    o[b + 2].rotation.x = g3 - g2;
  }

  private andando(f: number, passo: number, fases: number[], apoio: number, alto: number, dobraPe: number): void {
    for (let i = 0; i < 4; i++) {
      const t = (f + fases[i]) % 1;
      const meio = (passo * apoio) / 2;
      if (t < apoio) this.pe(i, 0, 0, meio - passo * t, 0);
      else {
        const u = (t - apoio) / (1 - apoio);
        const s = Math.sin(Math.PI * u);
        this.pe(i, 0, alto * s * (i > 1 ? 0.8 : 1), -meio + 2 * meio * vai(0, 1, u), -dobraPe * Math.sin(Math.PI * Math.min(1, u * 1.15)));
      }
    }
  }

  gesto(que: GestoDeQuatro, f: number): void {
    this.solta();
    const o = this.ossos;
    const { q } = this;
    const [t, g, p, c, j, r, r2, e] = o;
    const s = Math.sin(f * TAU);
    const s2 = Math.sin(f * TAU * 2);
    const grande = q.corpo[3][1] > 0.7;
    const parado = (abre = 0) => {
      for (let i = 0; i < 4; i++) this.pe(i, 0, 0, abre * (i > 1 ? -1 : 1));
    };
    const balanca = (k: number, n = 1) => {
      r.rotation.y = Math.sin(f * TAU * n) * k;
      r2.rotation.y = Math.sin(f * TAU * n - 0.8) * k * 1.2;
    };
    if (que === 'parado') {
      c.rotation.y = Math.sin(f * TAU) * 0.35;
      p.rotation.y = Math.sin(f * TAU) * 0.12;
      p.rotation.x = 0.03 * s2;
      e.rotation.x = f > 0.4 && f < 0.5 ? -0.3 : 0;
      t.position.y += 0.004 * s2;
      balanca(grande ? 0.35 : 0.25, grande ? 1 : 2);
      parado();
    } else if (que === 'anda') {
      t.position.y -= q.passo.alto * 0.12 - Math.abs(s) * 0.008;
      t.rotation.z = s * 0.02;
      p.rotation.x = 0.06 * s2 + 0.04;
      c.rotation.x = -0.05 * s2;
      g.rotation.y = s * 0.05;
      balanca(0.22);
      this.andando(f, q.passo.anda, [0.25, 0.75, 0, 0.5], 0.64, q.passo.alto, grande ? 0.9 : 0.8);
    } else if (que === 'trota') {
      t.position.y += Math.abs(s) * q.passo.alto * 0.4 - q.passo.alto * 0.3;
      p.rotation.x = -0.08 + 0.03 * s2;
      r.rotation.x = -0.25;
      balanca(0.15);
      this.andando(f, q.passo.trota, [0, 0.5, 0.5, 0], 0.46, q.passo.alto * 1.7, 1.2);
    } else if (que === 'corre') {
      const k = Math.cos(f * TAU);
      t.position.y += q.passo.alto * (0.35 * Math.sin(f * TAU + 0.6));
      t.rotation.x = 0.07 * k;
      g.rotation.x = -0.2 * Math.sin(f * TAU + 0.4) - 0.05;
      p.rotation.x = 0.22 + 0.12 * k;
      c.rotation.x = -0.22 - 0.1 * k;
      e.rotation.x = -0.5;
      r.rotation.x = -0.5 + 0.12 * s;
      this.andando(f, q.passo.corre, grande ? [0.62, 0.72, 0.1, 0.22] : [0.56, 0.64, 0.02, 0.1], 0.3, q.passo.alto * 2, 1.5);
    } else if (que === 'come') {
      // a cabeça desce até o focinho chegar no chão
      const u = q.cabeca[q.cabeca.length - 1];
      const alvo = 0.02 + 0.012 * Math.max(0, s2);
      let [a, b] = [0, 1.9];
      const desce = grande ? 0.05 : 0.12;
      t.rotation.x = desce;
      t.position.y -= grande ? 0.03 : 0.02;
      for (let k = 0; k < 14; k++) {
        const x = (a + b) / 2;
        p.rotation.x = x;
        c.rotation.x = -x * 0.22;
        t.updateMatrixWorld(true);
        const y = c.localToWorld(V.set(0, u[1] - this.raiz[O.cabeca][1], u[0] - this.raiz[O.cabeca][2])).y;
        if (y > alvo + u[2]) a = x;
        else b = x;
      }
      j.rotation.x = 0.12 * Math.max(0, Math.sin(f * TAU * 4));
      c.rotation.y = 0.12 * s;
      balanca(0.4);
      parado(q.passo.anda * 0.06);
    } else if (que === 'deita' || que === 'dorme') {
      const d = que === 'dorme';
      t.position.y -= q.deitado;
      t.position.y += 0.006 * s;
      // as da frente esticadas (ou dobradas embaixo do peito, nos de casco), as de trás recolhidas do lado
      if (q.pata.casco) {
        this.pe(0, 0, 0.05, 0.02, -2.4);
        this.pe(1, 0, 0.05, 0.1, -2.2);
        this.pe(2, 0.12, 0.03, 0.34, 0.9);
        this.pe(3, -0.02, 0.03, 0.3, 0.9);
      } else {
        const l = q.frente.alto[0];
        this.pe(0, 0, 0.005, l * 0.55, 1.35);
        this.pe(1, 0, 0.005, l * 0.62, 1.35);
        this.dobrada(2);
        this.dobrada(3);
      }
      if (d) {
        const u = q.cabeca[q.cabeca.length - 1];
        let [a, b] = [0, 2];
        for (let k = 0; k < 14; k++) {
          const x = (a + b) / 2;
          p.rotation.x = x;
          c.rotation.x = -x * 0.75;
          t.updateMatrixWorld(true);
          if (c.localToWorld(V.set(0, u[1] - this.raiz[O.cabeca][1], u[0] - this.raiz[O.cabeca][2])).y > u[4] * 1.4) a = x;
          else b = x;
        }
        p.rotation.y = 0.35;
        c.rotation.y = 0.3;
        r.rotation.set(q.pata.casco ? 1.1 : -1.05, 0.5, 0);
        r2.rotation.set(0.25, 0.6, 0);
      } else {
        c.rotation.y = 0.45 * s;
        p.rotation.x = -0.08;
        j.rotation.x = q.pata.casco ? 0.08 * Math.max(0, Math.sin(f * TAU * 6)) : 0.16 + 0.05 * Math.sin(f * TAU * 6);
        r.rotation.x = q.pata.casco ? 1.1 : -0.95;
        balanca(0.25);
      }
    } else if (que === 'senta') {
      const l = q.tras.alto[0];
      t.rotation.x = -0.62;
      // o peito fica na altura de sempre e a garupa desce até o chão
      t.position.y -= l * 0.27;
      t.position.z -= l * 0.06;
      this.pe(0, 0, 0, -l * 0.16);
      this.pe(1, 0, 0, -l * 0.16);
      this.pe(2, 0, 0, l * 0.4, 1.0);
      this.pe(3, 0, 0, l * 0.4, 1.0);
      o[O.pernas + 6].rotation.z = 0.35;
      o[O.pernas + 9].rotation.z = -0.35;
      p.rotation.x = 0.28;
      c.rotation.x = 0.34;
      c.rotation.y = 0.35 * s;
      r.rotation.x = 1.0;
      balanca(0.3, 2);
    } else if (que === 'voz') {
      const u = Math.max(0, Math.sin(f * TAU * (grande ? 1 : 3)));
      p.rotation.x = grande ? -0.18 * u : -0.12 - 0.1 * u;
      c.rotation.x = grande ? -0.3 * u : -0.05 - 0.12 * u;
      j.rotation.x = 0.42 * u;
      t.position.z += grande ? 0 : 0.012 * u;
      e.rotation.x = grande ? -0.3 * u : 0.1;
      r.rotation.x = -0.2;
      balanca(0.2, 3);
      parado(q.passo.anda * 0.03);
    } else if (que === 'feliz') {
      p.rotation.x = -0.14 + 0.04 * s2;
      c.rotation.x = -0.12;
      c.rotation.z = 0.2 * s;
      e.rotation.x = grande ? 0 : -0.45;
      j.rotation.x = grande ? 0 : 0.2 + 0.05 * Math.sin(f * TAU * 4);
      g.rotation.y = grande ? 0 : 0.1 * Math.sin(f * TAU * 4);
      balanca(grande ? 0.4 : 0.85, 4);
      parado();
    } else {
      // no pulo e na água: as patas remando
      this.andando(f, q.passo.trota * 0.7, [0, 0.5, 0.5, 0], 0.5, q.passo.alto * 2, 1);
    }
  }
}
