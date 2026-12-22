import * as THREE from 'three';
import { Lista, cor, type V3 } from '../city/malha';
import { CAMADA, GRADE, PASSO, S, type Material } from './texturas';

/** Coordenada de textura guardada em inteiro: este tanto = uma volta. */
export const UV_DENTRO = 4096;

/** Quanto cada material reflete a lâmpada e a claridade da porta (0 a 1). */
const BRILHO: Partial<Record<Material, number>> = {
  azulejo: 0.5, ceramica: 0.42, caquinho: 0.32, granilite: 0.5, vermelhao: 0.45, granito: 0.65, inox: 0.8, hidraulico: 0.25, forro: 0.12,
  compensado: 0.22, madeira: 0.12, liso: 0.12, pacotes: 0.3, caixinhas: 0.25, capas: 0.35, telas: 0.4, paineis: 0.2, quadros: 0.2,
};

/** O desenho de cada textura escurece a cor pedida: este ganho devolve (é um sobre a claridade média dele). */
const GANHO: Partial<Record<Material, number>> = {
  tinta: 1.12, azulejo: 1.18, ceramica: 1.35, granilite: 1.5, vermelhao: 1.6, madeira: 1.62, granito: 1.7, inox: 1.6, tecido: 1.5, forro: 1.2, compensado: 1.55, palha: 1.7, borracha: 1.25,
};

/** Tipos de brilho próprio. */
export const LUMINARIA = 1;
export const TELA_ACESA = 2;
export const VITRINE = 3;
/** Parte que não é de vidro numa peça de vidro (moldura, puxador). */
export const OPACO = 4;

/** Bloco que faz sombra dentro do cômodo: centro, meias medidas e giro em torno de y. */
export interface Tapa {
  x: number;
  y: number;
  z: number;
  hx: number;
  hy: number;
  hz: number;
  c: number;
  s: number;
}

const tons = new Map<string, THREE.Color>();
/** Cor pronta a partir do texto (as mesmas se repetem muito). */
export function tom(c: string | THREE.Color): THREE.Color {
  if (typeof c !== 'string') return c;
  let t = tons.get(c);
  if (!t) tons.set(c, (t = cor(c)));
  return t;
}
export const BRANCO = '#ffffff';
export type Cor = string | THREE.Color;

export interface OpcoesBloco {
  /** Faces a fazer: frente, trás, direita, esquerda, cima, baixo. O padrão é tudo menos a de baixo. */
  faces?: string;
  /** Material e cor de cima, se for diferente. */
  topo?: [Material, Cor];
  /** Faz sombra nas outras peças (padrão: sim, se for grande). */
  tapa?: boolean;
  /** Vira o desenho da textura (o veio da madeira deitado). */
  gira?: boolean;
}

/**
 * Montagem das peças de dentro das casas e lojas. As medidas são locais: `em(x, y, z, giro, fn)` põe
 * no lugar o que `fn` fizer. A luz das lâmpadas e da porta é calculada uma vez por ponto (ver `Sala`).
 */
export class Molde extends Lista {
  private peca = new Uint8Array(256 * 4);
  /** Luz de cada vértice: lâmpada, claridade de fora e canto escuro. */
  luz = new Uint8Array(256 * 4);
  /** De qual amostra vem a luz de cada vértice. */
  private de = new Uint32Array(256);
  /** Amostras de luz: posição e lado para onde olham. */
  amostras: number[] = [];
  /** Blocos que fazem sombra (lista do cômodo). */
  readonly tapas: Tapa[] = [];

  private lay = 0;
  private T = 1;
  private reg: [number, number, number, number] = [0, 0, 1, 1];
  private bri = 0;
  private ganho = 1;
  private gir = false;
  private luzPropria = 0;
  /** Lugar atual: matriz 3 × 4 por linhas. */
  private M = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
  /** Amostra única para um objeto pequeno inteiro, ou -1. */
  private uma = -1;
  /** Tamanho máximo de um pedaço de face: a luz muda aos poucos dentro dela. */
  passo = 0.7;

  constructor(
    /** Onde fica a origem no mundo (peça que se mexe: as medidas dela são em volta do próprio eixo). */
    readonly base0: V3 = [0, 0, 0],
  ) {
    super();
  }

  protected cresce(): void {
    super.cresce();
    const a = new Uint8Array(this.cap * 4);
    a.set(this.peca);
    this.peca = a;
    const b = new Uint8Array(this.cap * 4);
    b.set(this.luz);
    this.luz = b;
    const c = new Uint32Array(this.cap);
    c.set(this.de);
    this.de = c;
  }

  // ------------------------------------------------------------------ estado

  /** Material das próximas peças. Nas folhas de figuras, `n` é o quadradinho. */
  mat(m: Material, n = 0, o: { gira?: boolean; brilho?: number } = {}): this {
    this.lay = CAMADA[m];
    this.T = PASSO[m];
    this.bri = o.brilho ?? BRILHO[m] ?? 0;
    this.gir = o.gira ?? false;
    this.ganho = GANHO[m] ?? 1;
    const g = GRADE[m];
    if (g) {
      const [nc, nl] = g;
      const f = 1.2 / S;
      const c = n % nc;
      const l = Math.floor(n / nc);
      this.reg = [c / nc + f, 1 - (l + 1) / nl + f, (c + 1) / nc - f, 1 - l / nl - f];
    } else this.reg = [0, 0, 1, 1];
    return this;
  }

  /** O que `fn` fizer usa só a beirada de baixo da figura (a barra da toalha, sem esticar o desenho). */
  barra(quanto: number, fn: () => void): void {
    const antes = this.reg;
    const [u0, v0, u1, v1] = antes;
    this.reg = [u0, v0, u1, v0 + (v1 - v0) * quanto];
    fn();
    this.reg = antes;
  }

  /** Tudo que `fn` fizer brilha sozinho (lâmpada acesa, tela ligada, vitrine). */
  aceso(tipo: number, fn: () => void): void {
    const antes = this.luzPropria;
    this.luzPropria = tipo;
    fn();
    this.luzPropria = antes;
  }

  /** Põe o que `fn` fizer no lugar (x, y, z), girado `ry` em torno de y e inclinado `rx` em torno de x. */
  em(x: number, y: number, z: number, ry: number, fn: () => void, rx = 0, rz = 0): void {
    const A = this.M;
    const e = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).elements;
    const R = [e[0], e[4], e[8], x, e[1], e[5], e[9], y, e[2], e[6], e[10], z];
    const B = new Array<number>(12);
    for (let l = 0; l < 3; l++) {
      for (let c = 0; c < 4; c++) B[l * 4 + c] = A[l * 4] * R[c] + A[l * 4 + 1] * R[4 + c] + A[l * 4 + 2] * R[8 + c] + (c === 3 ? A[l * 4 + 3] : 0);
    }
    this.M = B;
    fn();
    this.M = A;
  }

  /** O que `fn` fizer leva uma luz só (produto de prateleira, objeto pequeno), a do ponto dado. */
  miudo(x: number, y: number, z: number, n: V3, fn: () => void): void {
    const antes = this.uma;
    const p = this.pt(x, y, z);
    const d = this.dir(n[0], n[1], n[2]);
    this.uma = this.amostra(p, d);
    fn();
    this.uma = antes;
  }

  private pt(x: number, y: number, z: number): V3 {
    const m = this.M;
    return [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]];
  }

  private dir(x: number, y: number, z: number): V3 {
    const m = this.M;
    return [m[0] * x + m[1] * y + m[2] * z, m[4] * x + m[5] * y + m[6] * z, m[8] * x + m[9] * y + m[10] * z];
  }

  private amostra(p: V3, n: V3): number {
    const b = this.base0;
    this.amostras.push(p[0] + b[0], p[1] + b[1], p[2] + b[2], n[0], n[1], n[2]);
    return this.amostras.length / 6 - 1;
  }

  /** Bloco de sombra no lugar atual (medidas locais: de x0,y0,z0 até x1,y1,z1). */
  tapa(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void {
    const p = this.pt((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const m = this.M;
    const b = this.base0;
    const l = Math.hypot(m[0], m[8]) || 1;
    this.tapas.push({ x: p[0] + b[0], y: p[1] + b[1], z: p[2] + b[2], hx: Math.abs(x1 - x0) / 2, hy: Math.abs(y1 - y0) / 2, hz: Math.abs(z1 - z0) / 2, c: m[0] / l, s: m[8] / l });
  }

  // ------------------------------------------------------------------ vértices

  private v(p: V3, n: V3, c: THREE.Color, k: number, u: number, w: number, am: number): number {
    k *= this.ganho;
    const i = this.poe(p[0], p[1], p[2], n[0], n[1], n[2], Math.min(1, c.r * k), Math.min(1, c.g * k), Math.min(1, c.b * k), u * UV_DENTRO, w * UV_DENTRO);
    this.peca[i * 4] = this.lay;
    this.peca[i * 4 + 1] = this.luzPropria;
    this.peca[i * 4 + 2] = this.bri * 255;
    this.de[i] = this.uma >= 0 ? this.uma : am >= 0 ? am : this.amostra(p, n);
    return i;
  }

  /**
   * Quadrilátero plano (medidas locais). Os cantos vão no sentido em que o desenho se lê: embaixo à
   * esquerda, embaixo à direita, em cima à direita, em cima à esquerda, de quem olha a face.
   */
  quad(a: V3, b: V3, c: V3, d: V3, col: Cor, k = 1): void {
    const ab: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const ad: V3 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    let n: V3 = [ab[1] * ad[2] - ab[2] * ad[1], ab[2] * ad[0] - ab[0] * ad[2], ab[0] * ad[1] - ab[1] * ad[0]];
    const l = Math.hypot(...n) || 1;
    n = [n[0] / l, n[1] / l, n[2] / l];
    const lu = Math.hypot(...ab);
    const lv = Math.hypot(...ad);
    const nu = this.uma >= 0 ? 1 : Math.max(1, Math.ceil(lu / this.passo - 0.01));
    const nv = this.uma >= 0 ? 1 : Math.max(1, Math.ceil(lv / this.passo - 0.01));
    const cr = tom(col);
    const N = this.dir(...n);
    // textura que se repete: conta em metros a partir da origem da peça
    const T = this.T;
    let uv: (p: V3, s: number, t: number) => [number, number];
    let mu = 0;
    let mv = 0;
    if (T) {
      const lh = Math.hypot(n[0], n[2]);
      const plano = (p: V3): [number, number] => {
        const r: [number, number] = lh < 0.5 ? [p[0], p[2]] : [(p[0] * n[2] - p[2] * n[0]) / lh, p[1]];
        return this.gir ? [r[1] / T, r[0] / T] : [r[0] / T, r[1] / T];
      };
      const qs = [a, b, c, d].map(plano);
      mu = Math.floor(Math.min(...qs.map((q) => q[0])));
      mv = Math.floor(Math.min(...qs.map((q) => q[1])));
      uv = plano;
    } else {
      const [u0, v0, u1, v1] = this.reg;
      uv = this.gir ? (_p, s, t) => [u0 + (u1 - u0) * t, v1 - (v1 - v0) * s] : (_p, s, t) => [u0 + (u1 - u0) * s, v0 + (v1 - v0) * t];
    }
    const ids: number[] = [];
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++) {
        const s = i / nu;
        const t = j / nv;
        const p: V3 = [0, 1, 2].map((e) => (a[e] * (1 - s) + b[e] * s) * (1 - t) + (d[e] * (1 - s) + c[e] * s) * t) as V3;
        const [u, w] = uv(p, s, t);
        ids.push(this.v(this.pt(...p), N, cr, k, u - mu, w - mv, -1));
      }
    }
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const q = j * (nu + 1) + i;
        this.i.push(ids[q], ids[q + 1], ids[q + nu + 2], ids[q], ids[q + nu + 2], ids[q + nu + 1]);
      }
    }
  }

  /** Superfície curva: `f(s, t)` dá o ponto e a normal; `lu` e `lv` são os comprimentos (m) para a textura. */
  curva(nu: number, nv: number, f: (s: number, t: number) => [V3, V3], lu: number, lv: number, col: Cor, k: number | ((s: number, t: number) => number) = 1): void {
    const cr = tom(col);
    const ids: number[] = [];
    const [u0, v0, u1, v1] = this.reg;
    const T = this.T;
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++) {
        const s = i / nu;
        const t = j / nv;
        const [p, n] = f(s, t);
        let u = T ? (s * lu) / T : u0 + (u1 - u0) * s;
        let w = T ? (t * lv) / T : v0 + (v1 - v0) * t;
        if (T && this.gir) [u, w] = [w, u];
        ids.push(this.v(this.pt(...p), this.dir(...n), cr, typeof k === 'number' ? k : k(s, t), u, w, -1));
      }
    }
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const q = j * (nu + 1) + i;
        this.i.push(ids[q], ids[q + 1], ids[q + nu + 2], ids[q], ids[q + nu + 2], ids[q + nu + 1]);
      }
    }
  }

  // ------------------------------------------------------------------ formas

  /** Bloco: `tam` = [largura, altura, fundo]; `pos` = [meio, embaixo, meio]. A frente é +z. */
  bloco(tam: V3, pos: V3, col: Cor, o: OpcoesBloco = {}): void {
    const [w, h, d] = tam;
    const [x, y, z] = pos;
    const [x0, x1, y0, y1, z0, z1] = [x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2];
    const f = o.faces ?? 'ftdec';
    const g = this.gir;
    if (o.gira !== undefined) this.gir = o.gira;
    if (f.includes('f')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col);
    if (f.includes('t')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col);
    if (f.includes('d')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col, 0.96);
    if (f.includes('e')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col, 0.96);
    if (f.includes('b')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col, 0.9);
    if (f.includes('c')) {
      const [l, t, r, b, q] = [this.lay, this.T, this.reg, this.bri, this.ganho];
      if (o.topo) this.mat(o.topo[0], 0, { gira: this.gir });
      this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], o.topo ? o.topo[1] : col);
      if (o.topo) [this.lay, this.T, this.reg, this.bri, this.ganho] = [l, t, r, b, q];
    }
    this.gir = g;
    if (o.tapa ?? (w * h * d > 0.02 && Math.min(w, h, d) > 0.015)) {
      const e = 0.004;
      this.tapa(x0 + e, y0 + e, z0 + e, x1 - e, y1 - e, z1 - e);
    }
  }

  /** Cilindro em pé (ou cone): raio de baixo e de cima. */
  cilindro(r0: number, r1: number, h: number, pos: V3, col: Cor, o: { lados?: number; tampa?: boolean; fundo?: boolean; corTampa?: Cor; tapa?: boolean } = {}): void {
    const [x, y, z] = pos;
    const L = o.lados ?? 10;
    const inc = (r0 - r1) / Math.hypot(h, r0 - r1);
    const co = Math.sqrt(1 - inc * inc);
    this.curva(L, Math.max(1, Math.ceil(h / 0.8)), (s, t) => {
      const a = s * Math.PI * 2;
      const r = r0 + (r1 - r0) * t;
      return [[x + Math.sin(a) * r, y + h * t, z + Math.cos(a) * r], [Math.sin(a) * co, inc, Math.cos(a) * co]];
    }, Math.PI * (r0 + r1), h, col);
    if (o.tampa ?? true) this.disco(r1, [x, y + h, z], o.corTampa ?? col, L);
    if (o.fundo) this.disco(r0, [x, y, z], o.corTampa ?? col, L, true);
    if (o.tapa ?? (r0 > 0.08 && h > 0.2)) this.tapa(x - r0 * 0.8, y, z - r0 * 0.8, x + r0 * 0.8, y + h - 0.004, z + r0 * 0.8);
  }

  /** Disco deitado, virado para cima (ou para baixo). */
  disco(r: number, pos: V3, col: Cor, lados = 12, baixo = false): void {
    const cr = tom(col);
    const n = this.dir(0, baixo ? -1 : 1, 0);
    const [u0, v0, u1, v1] = this.reg;
    const T = this.T;
    const uv = (dx: number, dz: number): [number, number] => (T ? [(dx + r) / T, (dz + r) / T] : [u0 + ((u1 - u0) * (dx / r + 1)) / 2, v0 + ((v1 - v0) * (1 - dz / r)) / 2]);
    const [x, y, z] = pos;
    const c = this.v(this.pt(x, y, z), n, cr, 1, ...uv(0, 0), -1);
    const ids: number[] = [];
    for (let i = 0; i <= lados; i++) {
      const a = (i / lados) * Math.PI * 2;
      const [dx, dz] = [Math.sin(a) * r, Math.cos(a) * r];
      ids.push(this.v(this.pt(x + dx, y, z + dz), n, cr, 1, ...uv(dx, dz), -1));
    }
    for (let i = 0; i < lados; i++) this.i.push(...(baixo ? [c, ids[i + 1], ids[i]] : [c, ids[i], ids[i + 1]]));
  }

  /** Disco em pé, virado para +z, com o desenho inteiro (relógio, alvo). */
  disco2(r: number, pos: V3, col: Cor, lados = 16): void {
    const cr = tom(col);
    const n = this.dir(0, 0, 1);
    const [u0, v0, u1, v1] = this.reg;
    const [x, y, z] = pos;
    const uv = (a: number, k: number): [number, number] => [u0 + (u1 - u0) * (0.5 + Math.sin(a) * 0.5 * k), v0 + (v1 - v0) * (0.5 + Math.cos(a) * 0.5 * k)];
    const c = this.v(this.pt(x, y, z), n, cr, 1, ...uv(0, 0), -1);
    const ids: number[] = [];
    for (let i = 0; i <= lados; i++) {
      const a = (i / lados) * Math.PI * 2;
      ids.push(this.v(this.pt(x + Math.sin(a) * r, y + Math.cos(a) * r, z), n, cr, 1, ...uv(a, 1), -1));
    }
    for (let i = 0; i < lados; i++) this.i.push(c, ids[i + 1], ids[i]);
  }

  /** Peça de torno (garrafa, vaso, panela): perfil de [raio, altura] de baixo para cima. */
  torno(perfil: [number, number][], pos: V3, col: Cor, lados = 10, k?: (t: number) => number): void {
    const [x, y, z] = pos;
    const n = perfil.length - 1;
    const comp = perfil.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - perfil[i][0], p[1] - perfil[i][1]), 0);
    const rm = Math.max(...perfil.map((p) => p[0]));
    this.curva(lados, n, (s, t) => {
      const i = Math.round(t * n);
      const a = s * Math.PI * 2;
      const p = perfil[Math.max(0, i - 1)];
      const q = perfil[Math.min(n, i + 1)];
      const l = Math.hypot(q[1] - p[1], p[0] - q[0]) || 1;
      const [nr, ny] = [(q[1] - p[1]) / l, (p[0] - q[0]) / l];
      const [r, h] = perfil[i];
      return [[x + Math.sin(a) * r, y + h, z + Math.cos(a) * r], [Math.sin(a) * nr, ny, Math.cos(a) * nr]];
    }, Math.PI * 2 * rm, comp, col, k ? (_s, t) => k(t) : 1);
  }

  /** Cano por uma lista de pontos. */
  cano(pts: V3[], r: number, col: Cor, lados = 5): void {
    const V = pts.map((p) => new THREE.Vector3(...p));
    const n = V.length - 1;
    const dirs = V.map((_, i) => V[Math.min(n, i + 1)].clone().sub(V[Math.max(0, i - 1)]).normalize());
    let u = Math.abs(dirs[0].y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const base = dirs.map((d) => {
      u = u.clone().addScaledVector(d, -u.dot(d)).normalize();
      return [u, new THREE.Vector3().crossVectors(d, u)] as const;
    });
    let comp = 0;
    for (let i = 1; i <= n; i++) comp += V[i].distanceTo(V[i - 1]);
    this.curva(lados, n, (s, t) => {
      const i = Math.round(t * n);
      const a = s * Math.PI * 2;
      const [e, f] = base[i];
      const q = e.clone().multiplyScalar(Math.cos(a)).addScaledVector(f, Math.sin(a));
      return [[V[i].x + q.x * r, V[i].y + q.y * r, V[i].z + q.z * r], [q.x, q.y, q.z]];
    }, Math.PI * 2 * r, comp, col);
  }

  /** Bloco fofo, de cantos redondos (almofada, colchão, estofado, pão). `m` = quadrados por lado. */
  fofo(tam: V3, pos: V3, col: Cor, o: { m?: number; quina?: number; tapa?: boolean } = {}): void {
    const [w, h, d] = tam;
    const [x, y, z] = pos;
    const m = o.m ?? 4;
    const e = o.quina ?? 5;
    const [hx, hy, hz] = [w / 2, h / 2, d / 2];
    // cada face do cubo, puxada para um bloco de cantos redondos
    const faces: [V3, V3, V3][] = [[[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]]];
    for (const [n, a, b] of faces) {
      const la = 2 * (Math.abs(a[0]) * hx + Math.abs(a[1]) * hy + Math.abs(a[2]) * hz);
      const lb = 2 * (Math.abs(b[0]) * hx + Math.abs(b[1]) * hy + Math.abs(b[2]) * hz);
      this.curva(m, lb < 0.3 && lb < la * 0.4 ? 2 : m, (s, t) => {
        const q = [0, 1, 2].map((i) => n[i] + a[i] * (2 * s - 1) + b[i] * (2 * t - 1));
        const l = (Math.abs(q[0]) ** e + Math.abs(q[1]) ** e + Math.abs(q[2]) ** e) ** (1 / e);
        const p = q.map((c) => c / l);
        const g = p.map((c, i) => (Math.sign(c) * Math.abs(c) ** (e - 1)) / [hx, hy, hz][i]);
        const lg = Math.hypot(...g) || 1;
        return [[x + p[0] * hx, y + hy + p[1] * hy, z + p[2] * hz], [g[0] / lg, g[1] / lg, g[2] / lg]];
      }, la, lb, col);
    }
    if (o.tapa ?? w * h * d > 0.02) this.tapa(x - hx * 0.9, y + 0.01, z - hz * 0.9, x + hx * 0.9, y + h * 0.9, z + hz * 0.9);
  }

  /** Malha com a mesma luz por canto, dividida nas linhas dadas (piso, parede): sem emenda aberta. */
  grade(us: number[], vs: number[], p: (u: number, v: number) => V3, n: V3, qual: (u: number, v: number) => [Material, Cor] | null, uvDe: (u: number, v: number) => [number, number]): void {
    const N = this.dir(...n);
    const am = new Map<number, number>();
    const no = (i: number, j: number): number => {
      const k = i * 10000 + j;
      let a = am.get(k);
      if (a === undefined) am.set(k, (a = this.amostra(this.pt(...p(us[i], vs[j])), N)));
      return a;
    };
    for (let j = 0; j + 1 < vs.length; j++) {
      for (let i = 0; i + 1 < us.length; i++) {
        const q = qual((us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2);
        if (!q) continue;
        this.mat(q[0]);
        const c = tom(q[1]);
        const T = this.T || 1;
        const cantos: [number, number][] = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
        const uv = cantos.map(([a, b]) => uvDe(us[a], vs[b]).map((e) => e / T) as [number, number]);
        const mu = Math.floor(Math.min(...uv.map((e) => e[0])));
        const mv = Math.floor(Math.min(...uv.map((e) => e[1])));
        const ids = cantos.map(([a, b], e) => this.v(this.pt(...p(us[a], vs[b])), N, c, 1, uv[e][0] - mu, uv[e][1] - mv, no(a, b)));
        this.i.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]);
      }
    }
  }

  /** Junta as amostras de luz já calculadas (três números de 0 a 255 por amostra) nos vértices. */
  recebeLuz(l: Uint8Array): void {
    for (let i = 0; i < this.n; i++) {
      const a = this.de[i] * 3;
      this.luz[i * 4] = l[a];
      this.luz[i * 4 + 1] = l[a + 1];
      this.luz[i * 4 + 2] = l[a + 2];
    }
  }

  geometry(): THREE.BufferGeometry | null {
    if (!this.i.length && !this.iPerto.length) return null;
    const g = this.base('uvL');
    g.setAttribute('peca', new THREE.BufferAttribute(this.peca.slice(0, this.n * 4), 4));
    g.setAttribute('luz', new THREE.BufferAttribute(this.luz.slice(0, this.n * 4), 4, true));
    return g;
  }

  /** O que `fn` fizer só é desenhado de perto (com a câmera dentro do cômodo). */
  soPerto(fn: () => void): void {
    const i = this.i;
    this.i = this.iPerto;
    fn();
    this.i = i;
  }
}
