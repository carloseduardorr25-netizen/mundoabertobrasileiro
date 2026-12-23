import * as THREE from 'three';
import { FAC, FTILE, type FacName } from './fachadas';

/**
 * Montagem das malhas da cidade (casas, muros, árvores, postes): os vértices vão direto para
 * listas compactas (32 bytes cada, no lugar de 60), que é o que a placa de vídeo do celular lê.
 */

export type V3 = [number, number, number];

export const cor = (hex: string) => new THREE.Color(hex);

export const COL = {
  vidro: cor('#28343c'),
  vidroLoja: cor('#3e4c56'),
  madeira: cor('#5b3f2c'),
  tijolo: cor('#a95c3c'),
  pedra: cor('#8f877a'),
  caixa: cor('#2f6db5'),
  caixaTopo: cor('#4583c9'),
  tronco: cor('#6b5139'),
  troncoPalma: cor('#8a7458'),
  troncoImperial: cor('#bdb6a6'),
  concreto: cor('#b8b4aa'),
  concretoEscuro: cor('#8f8c84'),
  ferro: cor('#2f3a35'),
  poste_madeira: cor('#6b4f35'),
  trafo: cor('#8c9497'),
  lampada: cor('#e8e2c8'),
  bomba: cor('#d23b2f'),
  antena: cor('#a9adac'),
  branco: cor('#ffffff'),
};

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Cor em 8 bits: raiz quadrada (os tons escuros não perdem detalhe), com folga até 2. */
export const guarda = (c: number) => (c <= 0 ? 0 : c >= 2 ? 255 : Math.sqrt(c / 2) * 255 + 0.5);
/** Desfaz a conta de `guarda` no vertex shader (depois de `color_vertex`). */
export const LE_COR = '#include <color_vertex>\nvColor.rgb *= vColor.rgb * 2.0;';
/** Coordenada de textura guardada em inteiro: 512 = uma volta do ladrilho. */
export const UV_ESCALA = 512;
/** Idem para as folhas (repetição da textura no material). */
export const UV_FOLHA = 2048;

/** Distância até o eixo do tronco guardada em inteiro: 200 = 1 m. */
export const EIXO_ESCALA = 200;

/** Marca dos vértices que não são de parede (longe do pé e do topo). */
const FORA_DA_PAREDE = 32000;

/** Vértices com crescimento automático; no fim vira uma BufferGeometry. */
export class Lista {
  pos = new Float32Array(256 * 3);
  nor = new Int8Array(256 * 4);
  cor = new Uint8Array(256 * 4);
  uv = new Int16Array(256 * 2);
  n = 0;
  i: number[] = [];
  /** Triângulos que só aparecem de perto (vão no fim da lista; ver `soPerto`). */
  protected iPerto: number[] = [];
  protected cap = 256;
  private x0 = Infinity;
  private y0 = Infinity;
  private z0 = Infinity;
  private x1 = -Infinity;
  private y1 = -Infinity;
  private z1 = -Infinity;

  /** O que `fn` fizer some quando a malha está longe. */
  soPerto(fn: () => void): void {
    const i = this.i;
    this.i = this.iPerto;
    fn();
    this.i = i;
  }

  protected cresce(): void {
    const novo = this.cap * 2;
    const p = new Float32Array(novo * 3);
    p.set(this.pos);
    this.pos = p;
    const n = new Int8Array(novo * 4);
    n.set(this.nor);
    this.nor = n;
    const c = new Uint8Array(novo * 4);
    c.set(this.cor);
    this.cor = c;
    const u = new Int16Array(novo * 2);
    u.set(this.uv);
    this.uv = u;
    this.cap = novo;
  }

  protected poe(x: number, y: number, z: number, nx: number, ny: number, nz: number, r: number, g: number, b: number, u: number, v: number): number {
    if (this.n === this.cap) this.cresce();
    const k = this.n++;
    this.pos[k * 3] = x;
    this.pos[k * 3 + 1] = y;
    this.pos[k * 3 + 2] = z;
    this.nor[k * 4] = nx * 127;
    this.nor[k * 4 + 1] = ny * 127;
    this.nor[k * 4 + 2] = nz * 127;
    this.cor[k * 4] = guarda(r);
    this.cor[k * 4 + 1] = guarda(g);
    this.cor[k * 4 + 2] = guarda(b);
    this.cor[k * 4 + 3] = 255;
    this.uv[k * 2] = Math.round(u);
    this.uv[k * 2 + 1] = Math.round(v);
    if (x < this.x0) this.x0 = x;
    if (x > this.x1) this.x1 = x;
    if (y < this.y0) this.y0 = y;
    if (y > this.y1) this.y1 = y;
    if (z < this.z0) this.z0 = z;
    if (z > this.z1) this.z1 = z;
    return k;
  }

  /** `userData.longe` diz quantos índices bastam quando a malha está longe. */
  protected base(uvNome: string): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.userData.longe = this.i.length;
    for (const k of this.iPerto) this.i.push(k);
    this.iPerto.length = 0;
    const n = this.n;
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, n * 4), 4, true));
    g.setAttribute('color', new THREE.BufferAttribute(this.cor.slice(0, n * 4), 4, true));
    g.setAttribute(uvNome, new THREE.BufferAttribute(this.uv.slice(0, n * 2), 2));
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1));
    g.boundingBox = new THREE.Box3(new THREE.Vector3(this.x0, this.y0, this.z0), new THREE.Vector3(this.x1, this.y1, this.z1));
    g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    return g;
  }
}

/** Peças opacas com a textura em camadas das construções. */
export class PB extends Lista {
  /**
   * Camada da textura, brilho da noite (1 = lâmpada, 2 = janela com luz, 3 = aceso na própria cor; os outros em `materialDasCasas`) e, no tronco e no poste, a
   * distância do vértice até o eixo (meio centímetro por passo, 128 = no eixo; 0 = não é fino).
   */
  private peca = new Uint8Array(256 * 4);
  /** Centímetros acima do pé da parede e até o topo dela (sujeira, beiral e luz do poste). */
  private par = new Int16Array(256 * 2);
  private lay = 0;
  private tile = 1;
  private o: number[] = [0, 0, 0, 1, 0];
  /** Altura do pé e do topo da parede que está sendo feita. */
  wall: [number, number] | null = null;
  /** Eixo do tronco ou poste que está sendo feito (pé e ponta): ele afina quando tapa quem joga. */
  eixo: [V3, V3] | null = null;

  mat(n: FacName): this {
    this.lay = FAC[n];
    this.tile = FTILE[n];
    return this;
  }

  /** De onde a textura começa a contar (e a direção "ao longo da fachada"). */
  origin(x: number, y: number, z: number, ax: number, az: number): void {
    this.o = [x, y, z, ax, az];
  }

  protected cresce(): void {
    super.cresce();
    const m = new Uint8Array(this.cap * 4);
    m.set(this.peca);
    this.peca = m;
    const p = new Int16Array(this.cap * 2);
    p.set(this.par);
    this.par = p;
  }

  private uvDe(q: V3, nx: number, nz: number): [number, number] {
    const o = this.o;
    const dx = q[0] - o[0];
    const dy = q[1] - o[1];
    const dz = q[2] - o[2];
    const T = this.tile || 1;
    const lh = Math.hypot(nx, nz);
    if (lh < 0.12) return [(dx * o[3] + dz * o[4]) / T, (-dx * o[4] + dz * o[3]) / T];
    return [(dx * (nz / lh) - dz * (nx / lh)) / T, dy / lh / T];
  }

  private vert(q: V3, nx: number, ny: number, nz: number, col: THREE.Color, glow: number, k: number, u: number, v: number, pe: number, topo: number): number {
    const i = this.poe(q[0], q[1], q[2], nx, ny, nz, col.r * k, col.g * k, col.b * k, u * UV_ESCALA, v * UV_ESCALA);
    this.peca[i * 4] = this.lay;
    this.peca[i * 4 + 1] = glow;
    if (this.eixo) {
      const [e0, e1] = this.eixo;
      const t = (q[1] - e0[1]) / (e1[1] - e0[1]);
      this.peca[i * 4 + 2] = 128 + Math.round((q[0] - e0[0] - (e1[0] - e0[0]) * t) * EIXO_ESCALA);
      this.peca[i * 4 + 3] = 128 + Math.round((q[2] - e0[2] - (e1[2] - e0[2]) * t) * EIXO_ESCALA);
    }
    this.par[i * 2] = pe;
    this.par[i * 2 + 1] = topo;
    return i;
  }

  /** Pé e topo (cm) de um ponto da parede atual. */
  private parede(y: number, ny: number): [number, number] {
    if (!this.wall || ny >= 0.3) return [FORA_DA_PAREDE, FORA_DA_PAREDE];
    return [(y - this.wall[0]) * 100, (this.wall[1] - y) * 100];
  }

  /**
   * Quadrilátero plano a-b-c-d. Com `out`, vira a face para esse lado se precisar. `pes` (altura
   * do chão embaixo de cada canto) e `topos` servem para o muro em ladeira.
   */
  quad(a: V3, b: V3, c: V3, d: V3, col: THREE.Color, glow = 0, out?: V3, k = 1, pes?: [number, number, number, number], topos?: [number, number, number, number]): void {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    let D = [0, 0, 1, 0, 1, 1, 0, 1];
    if (out && nx * out[0] + ny * out[1] + nz * out[2] < 0) {
      D = [0, 0, 0, 1, 1, 1, 1, 0];
      [b, d] = [d, b];
      if (pes) pes = [pes[0], pes[3], pes[2], pes[1]];
      if (topos) topos = [topos[0], topos[3], topos[2], topos[1]];
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    const q = [a, b, c, d];
    if (this.tile) {
      let mu = Infinity;
      let mv = Infinity;
      for (let j = 0; j < 4; j++) {
        const [u, v] = this.uvDe(q[j], nx, nz);
        D[j * 2] = u;
        D[j * 2 + 1] = v;
        mu = Math.min(mu, u);
        mv = Math.min(mv, v);
      }
      // a textura se repete: tirar voltas inteiras não muda o desenho e o número fica pequeno
      mu = Math.floor(mu);
      mv = Math.floor(mv);
      for (let j = 0; j < 4; j++) {
        D[j * 2] -= mu;
        D[j * 2 + 1] -= mv;
      }
    }
    let i0 = 0;
    for (let j = 0; j < 4; j++) {
      const [p, t] = pes && topos ? [(q[j][1] - pes[j]) * 100, (topos[j] - q[j][1]) * 100] : this.parede(q[j][1], ny);
      const i = this.vert(q[j], nx, ny, nz, col, glow, k, D[j * 2], D[j * 2 + 1], p, t);
      if (j === 0) i0 = i;
    }
    this.i.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
  }

  tri(a: V3, b: V3, c: V3, col: THREE.Color, glow = 0, out?: V3, k = 1): void {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    if (out && nx * out[0] + ny * out[1] + nz * out[2] < 0) {
      [b, c] = [c, b];
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    const q = [a, b, c];
    const D = q.map((p) => this.uvDe(p, nx, nz));
    const mu = Math.floor(Math.min(D[0][0], D[1][0], D[2][0]));
    const mv = Math.floor(Math.min(D[0][1], D[1][1], D[2][1]));
    let i0 = 0;
    for (let j = 0; j < 3; j++) {
      const [p, t] = this.parede(q[j][1], ny);
      const i = this.vert(q[j], nx, ny, nz, col, glow, k, D[j][0] - mu, D[j][1] - mv, p, t);
      if (j === 0) i0 = i;
    }
    this.i.push(i0, i0 + 1, i0 + 2);
  }

  /** Vértice avulso com a normal dada (pedras, barrancos); os triângulos vão direto em `i`. `u` e `v` em ladrilhos. */
  ponto(q: V3, n: V3, col: THREE.Color, k: number, u: number, v: number): number {
    return this.vert(q, n[0], n[1], n[2], col, 0, k, u, v, FORA_DA_PAREDE, FORA_DA_PAREDE);
  }

  geometry(): THREE.BufferGeometry | null {
    if (!this.i.length) return null;
    const g = this.base('uvL');
    g.setAttribute('peca', new THREE.BufferAttribute(this.peca.slice(0, this.n * 4), 4));
    g.setAttribute('par', new THREE.BufferAttribute(this.par.slice(0, this.n * 2), 2));
    return g;
  }
}

/** Peças recortadas (folhas, grades, cercas): dois triângulos por cartão, vistos dos dois lados. */
export class LF extends Lista {
  /** Cartão com a luz de uma copa redonda em volta de `cen`. */
  card(q: V3[], uv: number[], cen: V3, col: THREE.Color, ks: number[]): void {
    let i0 = 0;
    q.forEach((v, j) => {
      const nx = v[0] - cen[0];
      const ny = (v[1] - cen[1]) * 1.2 + 0.6;
      const nz = v[2] - cen[2];
      const l = Math.hypot(nx, ny, nz) || 1;
      const k = ks[j];
      const i = this.poe(v[0], v[1], v[2], nx / l, ny / l, nz / l, col.r * k, col.g * k, col.b * k, uv[j * 2] * UV_FOLHA, uv[j * 2 + 1] * UV_FOLHA);
      if (j === 0) i0 = i;
    });
    this.i.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
  }

  /** Cartão plano (grade, cerca) com uma normal só. */
  plano(q: V3[], uv: number[], n: V3, col: THREE.Color): void {
    let i0 = 0;
    q.forEach((v, j) => {
      const i = this.poe(v[0], v[1], v[2], n[0], n[1], n[2], col.r, col.g, col.b, uv[j * 2] * UV_FOLHA, uv[j * 2 + 1] * UV_FOLHA);
      if (j === 0) i0 = i;
    });
    this.i.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
  }

  geometry(): THREE.BufferGeometry | null {
    return this.i.length ? this.base('uv') : null;
  }
}

/** Referencial de uma peça virada para um lado: u para a frente, v para o lado, y para cima. */
export class Frame {
  ux: number;
  uz: number;
  vx: number;
  vz: number;
  constructor(
    public x: number,
    public z: number,
    ang: number,
  ) {
    this.ux = Math.cos(ang);
    this.uz = Math.sin(ang);
    this.vx = -this.uz;
    this.vz = this.ux;
  }
  P(u: number, v: number, y: number): V3 {
    return [this.x + this.ux * u + this.vx * v, y, this.z + this.uz * u + this.vz * v];
  }
  D(du: number, dv: number, dy: number): V3 {
    return [this.ux * du + this.vx * dv, dy, this.uz * du + this.vz * dv];
  }
  /** Caixa no referencial: faces de lado e de cima (sem a de baixo). */
  box(b: PB, u0: number, u1: number, v0: number, v1: number, y0: number, y1: number, side: THREE.Color, top: THREE.Color, glow = 0): void {
    const P = (u: number, v: number, y: number) => this.P(u, v, y);
    b.quad(P(u1, v1, y0), P(u1, v0, y0), P(u1, v0, y1), P(u1, v1, y1), side, glow, this.D(1, 0, 0));
    b.quad(P(u0, v0, y0), P(u0, v1, y0), P(u0, v1, y1), P(u0, v0, y1), side, glow, this.D(-1, 0, 0));
    b.quad(P(u1, v0, y0), P(u0, v0, y0), P(u0, v0, y1), P(u1, v0, y1), side, glow, this.D(0, -1, 0), 0.94);
    b.quad(P(u0, v1, y0), P(u1, v1, y0), P(u1, v1, y1), P(u0, v1, y1), side, glow, this.D(0, 1, 0), 0.94);
    b.quad(P(u1, v1, y1), P(u1, v0, y1), P(u0, v0, y1), P(u0, v1, y1), top, glow, [0, 1, 0]);
  }
}

/** Caixas e cilindros da física. */
export interface PropColliders {
  /** Caixas: cx, cy, cz, meia largura em x, y e z (no referencial da peça) e o ângulo em torno de y. */
  boxes: number[];
  /** Cilindros em pé: x, y do meio, z, raio, meia altura. */
  cyl: number[];
}

export type HeightFn = (x: number, z: number) => number;
/** Pode ter degrau de porta neste ponto? (fora da pista e do meio dos becos) */
export type LivreFn = (x: number, z: number) => boolean;
export const xz = (p: V3): [number, number] => [p[0], p[2]];
