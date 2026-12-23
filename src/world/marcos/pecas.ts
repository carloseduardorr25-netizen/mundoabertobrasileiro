import * as THREE from 'three';
import type { Sombra } from '../city/Buildings';
import type { FacName } from '../city/fachadas';
import { Frame, type LF, type PB, type PropColliders, type V3 } from '../city/malha';
import type { LT } from '../city/placas';

/** Onde um marco é montado: as mesmas malhas das casas do bloco (não custa nenhum desenho a mais). */
export interface Onde {
  /** Malha do bloco (se vê de longe) e a dos detalhes (só de perto). */
  b: PB;
  d: PB;
  /** Grades recortadas e placas pintadas. */
  lf: LF;
  lt: LT;
  coll: PropColliders;
  sombra: Sombra;
}

/** Ponto nas medidas da peça: u para a frente, v para o lado, y para cima (altura do jogo). */
export type U3 = [number, number, number];

export interface OpCaixa {
  topo?: [FacName, THREE.Color];
  /** Bate (física) e faz sombra. */
  solida?: boolean;
  sombra?: boolean;
  /** Desenha também o lado de baixo. */
  baixo?: boolean;
  glow?: number;
}

/** Ajudante para levantar um marco virado para um lado. */
export class Obra {
  readonly f: Frame;

  constructor(
    readonly o: Onde,
    x: number,
    z: number,
    readonly ang: number,
  ) {
    this.f = new Frame(x, z, ang);
  }

  /** Outra peça, com o meio neste ponto e girada em relação a esta. */
  em(u: number, v: number, giro = 0): Obra {
    const p = this.f.P(u, v, 0);
    return new Obra(this.o, p[0], p[2], this.ang + giro);
  }

  P(p: U3): V3 {
    return this.f.P(p[0], p[1], p[2]);
  }

  private tinta(pb: PB, mat: FacName, y: number): void {
    pb.mat(mat);
    pb.origin(this.f.x, y, this.f.z, this.f.vx, this.f.vz);
  }

  solido(u0: number, u1: number, v0: number, v1: number, y0: number, y1: number): void {
    const c = this.f.P((u0 + u1) / 2, (v0 + v1) / 2, (y0 + y1) / 2);
    this.o.coll.boxes.push(c[0], c[1], c[2], (u1 - u0) / 2, (y1 - y0) / 2, (v1 - v0) / 2, this.ang);
  }

  escurece(u0: number, u1: number, v0: number, v1: number, y0: number, y1: number): void {
    const c = this.f.P((u0 + u1) / 2, (v0 + v1) / 2, 0);
    this.o.sombra.caixas.push(c[0], y0, y1, c[2], (u1 - u0) / 2, (v1 - v0) / 2, this.ang);
  }

  caixa(pb: PB, mat: FacName, u0: number, u1: number, v0: number, v1: number, y0: number, y1: number, cor: THREE.Color, op: OpCaixa = {}): void {
    const { f } = this;
    this.tinta(pb, mat, y0);
    const g = op.glow ?? 0;
    const P = (u: number, v: number, y: number) => f.P(u, v, y);
    pb.quad(P(u1, v1, y0), P(u1, v0, y0), P(u1, v0, y1), P(u1, v1, y1), cor, g, f.D(1, 0, 0));
    pb.quad(P(u0, v0, y0), P(u0, v1, y0), P(u0, v1, y1), P(u0, v0, y1), cor, g, f.D(-1, 0, 0));
    pb.quad(P(u1, v0, y0), P(u0, v0, y0), P(u0, v0, y1), P(u1, v0, y1), cor, g, f.D(0, -1, 0), 0.94);
    pb.quad(P(u0, v1, y0), P(u1, v1, y0), P(u1, v1, y1), P(u0, v1, y1), cor, g, f.D(0, 1, 0), 0.94);
    if (op.baixo) pb.quad(P(u1, v1, y0), P(u1, v0, y0), P(u0, v0, y0), P(u0, v1, y0), cor, g, [0, -1, 0], 0.72);
    if (op.topo) pb.mat(op.topo[0]);
    pb.quad(P(u1, v1, y1), P(u1, v0, y1), P(u0, v0, y1), P(u0, v1, y1), op.topo ? op.topo[1] : cor, g, [0, 1, 0]);
    if (op.solida) this.solido(u0, u1, v0, v1, y0, y1);
    if (op.sombra ?? op.solida) this.escurece(u0, u1, v0, v1, y0, y1);
  }

  /** Polígono plano de quatro cantos, virado para `n`. */
  placa(pb: PB, mat: FacName, q: [U3, U3, U3, U3], n: U3, cor: THREE.Color, glow = 0, k = 1): void {
    this.tinta(pb, mat, Math.min(q[0][2], q[2][2]));
    pb.quad(this.P(q[0]), this.P(q[1]), this.P(q[2]), this.P(q[3]), cor, glow, this.f.D(n[0], n[1], n[2]), k);
  }

  tri(pb: PB, mat: FacName, a: U3, b: U3, c: U3, n: U3, cor: THREE.Color, glow = 0, k = 1): void {
    this.tinta(pb, mat, Math.min(a[2], b[2], c[2]));
    pb.tri(this.P(a), this.P(b), this.P(c), cor, glow, this.f.D(n[0], n[1], n[2]), k);
  }

  /** Cano, viga ou cabo entre dois pontos, com `n` lados (r pode afinar até r1). */
  cano(pb: PB, a: U3, b: U3, r: number, cor: THREE.Color, n = 4, mat: FacName = 'liso', r1 = r): void {
    const A = this.P(a);
    const B = this.P(b);
    const d = new THREE.Vector3(B[0] - A[0], B[1] - A[1], B[2] - A[2]);
    const L = d.length();
    if (L < 1e-4) return;
    d.divideScalar(L);
    const s = Math.abs(d.y) > 0.9 ? new THREE.Vector3(this.f.ux, 0, this.f.uz) : new THREE.Vector3(0, 1, 0);
    const e = new THREE.Vector3().crossVectors(d, s).normalize();
    const g = new THREE.Vector3().crossVectors(d, e);
    pb.mat(mat);
    pb.origin(A[0], A[1], A[2], 1, 0);
    const at = (q: V3, i: number, rr: number): V3 => {
      const t = ((i + 0.5) / n) * Math.PI * 2;
      const [c, h] = [Math.cos(t) * rr, Math.sin(t) * rr];
      return [q[0] + e.x * c + g.x * h, q[1] + e.y * c + g.y * h, q[2] + e.z * c + g.z * h];
    };
    for (let i = 0; i < n; i++) {
      const t = ((i + 1) / n) * Math.PI * 2;
      const [c, h] = [Math.cos(t), Math.sin(t)];
      pb.quad(at(A, i, r), at(A, i + 1, r), at(B, i + 1, r1), at(B, i, r1), cor, 0, [e.x * c + g.x * h, e.y * c + g.y * h, e.z * c + g.z * h]);
    }
  }

  /** Peça redonda em pé (sino, vaso, cúpula, tambor): perfil [raio, altura] de baixo para cima. */
  torno(pb: PB, u: number, v: number, y: number, perfil: [number, number][], cor: THREE.Color, n = 8, mat: FacName = 'liso', glow = 0): void {
    this.tinta(pb, mat, y);
    const at = (i: number, [r, h]: [number, number]): V3 => {
      const t = (i / n) * Math.PI * 2 + Math.PI / n;
      return this.f.P(u + Math.cos(t) * r, v + Math.sin(t) * r, y + h);
    };
    for (let k = 0; k + 1 < perfil.length; k++) {
      const [p, q] = [perfil[k], perfil[k + 1]];
      const sobe = q[1] - p[1];
      const abre = q[0] - p[0];
      for (let i = 0; i < n; i++) {
        const t = ((i + 1) / n) * Math.PI * 2;
        const out = this.f.D(Math.cos(t) * sobe, Math.sin(t) * sobe, -abre);
        if (p[0] < 1e-3) pb.tri(at(0, p), at(i, q), at(i + 1, q), cor, glow, out);
        else if (q[0] < 1e-3) pb.tri(at(i, p), at(i + 1, p), at(0, q), cor, glow, out);
        else pb.quad(at(i, p), at(i + 1, p), at(i + 1, q), at(i, q), cor, glow, out);
      }
    }
  }

  /**
   * Vão de arco redondo numa parede: `Q(t, y)` dá o ponto da parede (t para o lado) e `n` para onde
   * ela olha. Vai de `y0` até o alto do arco em `y1`.
   */
  arco(pb: PB, mat: FacName, Q: (t: number, y: number) => U3, n: U3, tc: number, w: number, y0: number, y1: number, cor: THREE.Color, glow = 0, lados = 6): void {
    const r = w / 2;
    const ym = y1 - r;
    this.placa(pb, mat, [Q(tc - r, y0), Q(tc + r, y0), Q(tc + r, ym), Q(tc - r, ym)], n, cor, glow);
    const at = (i: number): U3 => Q(tc + Math.cos((i / lados) * Math.PI) * r, ym + Math.sin((i / lados) * Math.PI) * r);
    for (let i = 0; i < lados; i++) this.tri(pb, mat, Q(tc, ym), at(i), at(i + 1), n, cor, glow);
  }

  /** A moldura em volta de um vão de arco, com `e` de largura. */
  moldura(pb: PB, mat: FacName, Q: (t: number, y: number) => U3, n: U3, tc: number, w: number, y0: number, y1: number, e: number, cor: THREE.Color, lados = 6): void {
    const r = w / 2;
    const ym = y1 - r;
    for (const s of [-1, 1]) this.placa(pb, mat, [Q(tc + s * r, y0), Q(tc + s * (r + e), y0), Q(tc + s * (r + e), ym), Q(tc + s * r, ym)], n, cor);
    const at = (i: number, rr: number): U3 => Q(tc + Math.cos((i / lados) * Math.PI) * rr, ym + Math.sin((i / lados) * Math.PI) * rr);
    for (let i = 0; i < lados; i++) this.placa(pb, mat, [at(i, r), at(i, r + e), at(i + 1, r + e), at(i + 1, r)], n, cor);
  }
}
