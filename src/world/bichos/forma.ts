import * as THREE from 'three';

/**
 * Peças de que os bichos são feitos: tubos de anéis (corpo, pescoço, perna, asa), que saem com a malha
 * em fileiras limpas e já presos aos ossos.
 */
export type P3 = [number, number, number];
export type Cor = [number, number, number];
/** A que osso cada pedaço obedece, e quanto. */
export type Presa = [osso: number, peso: number][];
/** Cor de um ponto da pele: onde ele está e para onde a pele olha. */
export type Pinta = (p: P3, n: P3) => Cor | Mancha;
/** Duas cores: a segunda aparece onde `k` passa de 0,5 (a beira da mancha é feita no desenho, bem nítida). */
export interface Mancha {
  a: Cor;
  b: Cor;
  k: number;
}

export interface Anel {
  c: P3;
  /** Meia largura, meia altura para cima e para baixo. */
  rx: number;
  ry: number;
  rb?: number;
  w: Presa;
}

const C = new THREE.Color();
const FEITAS = new Map<string, Cor>();
export function cor(hex: string): Cor {
  let c = FEITAS.get(hex);
  if (!c) {
    C.set(hex);
    FEITAS.set(hex, (c = [C.r, C.g, C.b]));
  }
  return c;
}
export const mistura = (a: Cor, b: Cor, k: number): Cor => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
export const vai = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const sorte = (x: number, y: number, z: number): number => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
/** Manchas macias (0 a 1) no espaço, sempre as mesmas para a mesma `semente`. */
export function mancha(p: P3, escala: number, semente: number): number {
  const [x, y, z] = [p[0] * escala + semente * 7.3, p[1] * escala + semente * 3.1, p[2] * escala + semente * 5.7];
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [a, b, c] = [vai(0, 1, x - i), vai(0, 1, y - j), vai(0, 1, z - k)];
  let r = 0;
  for (let q = 0; q < 8; q++) {
    const [u, v, w] = [q & 1, (q >> 1) & 1, q >> 2];
    r += sorte(i + u, j + v, k + w) * (u ? a : 1 - a) * (v ? b : 1 - b) * (w ? c : 1 - c);
  }
  return r;
}

const T = new THREE.Vector3();
const S = new THREE.Vector3();
const U = new THREE.Vector3();
const E1 = new THREE.Vector3();
const E2 = new THREE.Vector3();

export class Malha {
  private pos: number[] = [];
  private nor: number[] = [];
  private cor: number[] = [];
  private cor2: number[] = [];
  private oss: number[] = [];
  private pes: number[] = [];
  private idx: number[] = [];

  private ponto(p: P3, w: Presa): number {
    this.pos.push(...p);
    this.nor.push(0, 0, 0);
    for (let k = 0; k < 4; k++) {
      this.oss.push(w[k]?.[0] ?? 0);
      this.pes.push(Math.round((w[k]?.[1] ?? 0) * 255));
    }
    return this.pos.length / 3 - 1;
  }

  /** Acerta a luz (as normais) e a cor do que entrou desde o ponto `v0` e o índice `i0`. */
  private fecha(v0: number, i0: number, pinta: Pinta, escuro = 0.3, funde?: (p: P3) => [P3, number] | null): void {
    const { pos, nor, idx } = this;
    for (let i = i0; i < idx.length; i += 3) {
      const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3];
      E1.set(pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]);
      E2.set(pos[c] - pos[a], pos[c + 1] - pos[a + 1], pos[c + 2] - pos[a + 2]);
      E1.cross(E2);
      for (const q of [a, b, c]) (nor[q] += E1.x), (nor[q + 1] += E1.y), (nor[q + 2] += E1.z);
    }
    for (let v = v0; v < pos.length / 3; v++) {
      const q = v * 3;
      const l = Math.hypot(nor[q], nor[q + 1], nor[q + 2]) || 1;
      let n: P3 = [nor[q] / l, nor[q + 1] / l, nor[q + 2] / l];
      // (na emenda com outra peça a luz é a dela)
      const f = funde?.([pos[q], pos[q + 1], pos[q + 2]]);
      if (f) {
        const [o, k] = f;
        const r = n.map((v, i) => v + (o[i] - v) * k) as P3;
        const d = Math.hypot(...r) || 1;
        n = [r[0] / d, r[1] / d, r[2] / d];
      }
      [nor[q], nor[q + 1], nor[q + 2]] = n;
      const t = pinta([pos[q], pos[q + 1], pos[q + 2]], n);
      const [a, b, m] = Array.isArray(t) ? [t, t, 0] : [t.a, t.b, t.k];
      // (o que olha para o chão fica um pouco mais escuro)
      const k = 1 - escuro * vai(0.35, -1, n[1]);
      this.cor.push(a[0] * k, a[1] * k, a[2] * k);
      this.cor2.push(b[0] * k, b[1] * k, b[2] * k, Math.min(1, Math.max(0, m)));
    }
  }

  /**
   * Um tubo passando pelos anéis. `p0` e `p1`: quanto a ponta arredondada passa do primeiro e do último
   * anel; `lado`: para onde aponta a largura (sem dizer, para a direita do bicho).
   */
  tubo(an: Anel[], n: number, pinta: Pinta, { p0 = 0, p1 = 0, lado, fase = 0, escuro, funde }: { p0?: number; p1?: number; lado?: P3; fase?: number; escuro?: number; funde?: (p: P3) => [P3, number] | null } = {}): this {
    const v0 = this.pos.length / 3;
    const i0 = this.idx.length;
    const tan = (i: number) => {
      const [a, b] = [an[Math.max(0, i - 1)].c, an[Math.min(an.length - 1, i + 1)].c];
      return T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    };
    an.forEach((q, i) => {
      tan(i);
      S.set(...(lado ?? [1, 0, 0]));
      S.addScaledVector(T, -S.dot(T)).normalize();
      U.crossVectors(T, S);
      for (let k = 0; k < n; k++) {
        const a = ((k + fase) / n) * Math.PI * 2;
        const [x, y] = [Math.cos(a) * q.rx, Math.sin(a) * (Math.sin(a) < 0 ? (q.rb ?? q.ry) : q.ry)];
        this.ponto([q.c[0] + S.x * x + U.x * y, q.c[1] + S.y * x + U.y * y, q.c[2] + S.z * x + U.z * y], q.w);
      }
    });
    for (let i = 0; i + 1 < an.length; i++)
      for (let k = 0; k < n; k++) {
        const [a, b] = [v0 + i * n + k, v0 + i * n + ((k + 1) % n)];
        this.idx.push(a, b, b + n, a, b + n, a + n);
      }
    for (const [i, q, s] of [[0, p0, -1], [an.length - 1, p1, 1]]) {
      tan(i).multiplyScalar(q * s);
      const { c, w } = an[i];
      const meio = this.ponto([c[0] + T.x, c[1] + T.y, c[2] + T.z], w);
      for (let k = 0; k < n; k++) {
        const [a, b] = [v0 + i * n + k, v0 + i * n + ((k + 1) % n)];
        if (s > 0) this.idx.push(a, b, meio);
        else this.idx.push(b, a, meio);
      }
    }
    this.fecha(v0, i0, pinta, escuro, funde);
    return this;
  }

  bola(c: P3, [rx, ry, rz]: P3, w: Presa, pinta: Pinta, n = 6): this {
    const an = [-0.62, 0, 0.62].map((t): Anel => ({ c: [c[0], c[1], c[2] + t * rz], rx: rx * Math.sqrt(1 - t * t), ry: ry * Math.sqrt(1 - t * t), w }));
    return this.tubo(an, n, pinta, { p0: rz * 0.38, p1: rz * 0.38 });
  }

  /** Um pano por cima do corpo (manta, cilha, cabresto): de `-abre` a `abre` (rad) contando do alto. */
  pano(an: Anel[], z0: number, z1: number, abre: number, folga: number, pinta: Pinta, n = 8, fatias = 2): this {
    const v0 = this.pos.length / 3;
    const i0 = this.idx.length;
    for (let i = 0; i <= fatias; i++) {
      const z = z0 + ((z1 - z0) * i) / fatias;
      let k = 0;
      while (k < an.length - 2 && an[k + 1].c[2] < z) k++;
      const [a, b] = [an[k], an[k + 1]];
      const t = Math.min(1, Math.max(0, (z - a.c[2]) / (b.c[2] - a.c[2])));
      const e = (x: number, y: number) => x + (y - x) * t;
      const [cx, cy, rx, ry, rb] = [e(a.c[0], b.c[0]), e(a.c[1], b.c[1]), e(a.rx, b.rx) + folga, e(a.ry, b.ry) + folga, e(a.rb ?? a.ry, b.rb ?? b.ry) + folga];
      for (let j = 0; j <= n; j++) {
        const g = Math.PI / 2 + abre * (1 - (2 * j) / n);
        this.ponto([cx + Math.cos(g) * rx, cy + Math.sin(g) * (Math.sin(g) < 0 ? rb : ry), z], t < 0.5 ? a.w : b.w);
      }
    }
    for (let i = 0; i < fatias; i++)
      for (let j = 0; j < n; j++) {
        const a = v0 + i * (n + 1) + j;
        this.idx.push(a + 1, a, a + n + 1, a + 1, a + n + 1, a + n + 2);
      }
    // (cada fatia vira para fora: confere pelo meio do pano)
    this.fecha(v0, i0, pinta);
    const m = v0 + Math.floor(n / 2);
    if (this.nor[m * 3 + 1] < 0) {
      for (let i = i0; i < this.idx.length; i += 3) [this.idx[i], this.idx[i + 1]] = [this.idx[i + 1], this.idx[i]];
      for (let v = v0; v < this.pos.length / 3; v++) for (let q = 0; q < 3; q++) this.nor[v * 3 + q] *= -1;
    }
    return this;
  }

  /** Caixa de quinas vivas (tábua, rodado). */
  caixa(a: P3, b: P3, w: Presa, pinta: Pinta): this {
    for (let e = 0; e < 3; e++)
      for (const s of [0, 1]) {
        const v0 = this.pos.length / 3;
        const i0 = this.idx.length;
        const [f, g] = [(e + 1) % 3, (e + 2) % 3];
        for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
          const p: P3 = [0, 0, 0];
          p[e] = s ? b[e] : a[e];
          p[f] = u ? b[f] : a[f];
          p[g] = v ? b[g] : a[g];
          this.ponto(p, w);
        }
        if (s) this.idx.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3);
        else this.idx.push(v0, v0 + 2, v0 + 1, v0, v0 + 3, v0 + 2);
        this.fecha(v0, i0, pinta);
      }
    return this;
  }

  get triangulos(): number {
    return this.idx.length / 3;
  }

  pronta(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.cor, 3));
    g.setAttribute('tinta', new THREE.Float32BufferAttribute(this.cor2, 4));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(this.oss), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(this.pes), 4, true));
    g.setIndex(this.idx);
    return g;
  }
}
