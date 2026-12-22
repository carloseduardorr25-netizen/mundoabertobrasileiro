import * as THREE from 'three';
import type { Physics } from '../core/Physics';
import type { FacName } from './city/fachadas';
import { Frame, PB, type V3 } from './city/malha';

export interface OpcoesCaixa {
  /** Para onde aponta a frente (rad, 0 = leste, π/2 = sul). O padrão é o sul. */
  ang?: number;
  colide?: boolean;
  /** Textura e cor de cima, quando é diferente dos lados. */
  topo?: [FacName, THREE.Color];
  /** Faz também a face de baixo (marquise, tampo de mesa). */
  baixo?: boolean;
  glow?: number;
}

/**
 * Peças avulsas com o mesmo acabamento das construções da cidade (reboco, tijolo, concreto...):
 * a forma de todas vai numa malha só, e a física junto.
 */
export class Kit {
  readonly pb = new PB();

  constructor(readonly physics: Physics) {}

  /**
   * Caixa em pé: `tam` = [largura, altura, fundo], `pos` = [x do meio, y de baixo, z do meio]. A
   * largura fica de lado para a frente.
   */
  caixa(mat: FacName, tam: [number, number, number], pos: [number, number, number], cor: THREE.Color, o: OpcoesCaixa = {}): void {
    const ang = o.ang ?? Math.PI / 2;
    const [w, h, d] = tam;
    const [x, y, z] = pos;
    const f = new Frame(x, z, ang);
    const b = this.pb;
    b.mat(mat);
    b.origin(x, y, z, f.vx, f.vz);
    const P = (u: number, v: number, yy: number) => f.P(u, v, yy);
    const U = d / 2;
    const V = w / 2;
    const g = o.glow ?? 0;
    b.quad(P(U, V, y), P(U, -V, y), P(U, -V, y + h), P(U, V, y + h), cor, g, f.D(1, 0, 0));
    b.quad(P(-U, -V, y), P(-U, V, y), P(-U, V, y + h), P(-U, -V, y + h), cor, g, f.D(-1, 0, 0));
    b.quad(P(U, -V, y), P(-U, -V, y), P(-U, -V, y + h), P(U, -V, y + h), cor, g, f.D(0, -1, 0), 0.94);
    b.quad(P(-U, V, y), P(U, V, y), P(U, V, y + h), P(-U, V, y + h), cor, g, f.D(0, 1, 0), 0.94);
    if (o.topo) b.mat(o.topo[0]);
    b.quad(P(U, V, y + h), P(U, -V, y + h), P(-U, -V, y + h), P(-U, V, y + h), o.topo ? o.topo[1] : cor, g, [0, 1, 0]);
    if (o.baixo) {
      b.mat(mat);
      b.quad(P(U, V, y), P(U, -V, y), P(-U, -V, y), P(-U, V, y), cor, g, [0, -1, 0], 0.8);
    }
    if (o.colide ?? true) this.physics.addStaticBox([d, h, w], [x, y + h / 2, z], -ang);
  }

  /** Pedaço de parede virado para um lado: no plano `p`, de `a0` a `a1` (no chão) e de y0 a y1. Não colide. */
  parede(mat: FacName, lado: '+x' | '-x' | '+z' | '-z', p: number, a0: number, a1: number, y0: number, y1: number, cor: THREE.Color, glow = 0): void {
    const b = this.pb;
    b.mat(mat);
    if (lado === '+z' || lado === '-z') {
      b.origin(0, 0, p, 1, 0);
      // a ordem dos cantos é a de quem olha a parede de frente (o desenho inteiro não sai espelhado)
      const [e, d] = lado === '+z' ? [a0, a1] : [a1, a0];
      b.quad([e, y0, p], [d, y0, p], [d, y1, p], [e, y1, p], cor, glow, [0, 0, lado === '+z' ? 1 : -1]);
    } else {
      b.origin(p, 0, 0, 0, 1);
      const [e, d] = lado === '+x' ? [a1, a0] : [a0, a1];
      b.quad([p, y0, e], [p, y0, d], [p, y1, d], [p, y1, e], cor, glow, [lado === '+x' ? 1 : -1, 0, 0]);
    }
  }

  /** Placa deitada (laje, piso) virada para cima ou para baixo. */
  laje(mat: FacName, x0: number, z0: number, x1: number, z1: number, y: number, cor: THREE.Color, cima = true, glow = 0): void {
    this.pb.mat(mat);
    this.pb.origin(x0, y, z0, 1, 0);
    this.pb.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], cor, glow, [0, cima ? 1 : -1, 0], cima ? 1 : 0.8);
  }

  /** Cano ou haste entre dois pontos (4 lados). */
  haste(mat: FacName, a: V3, b: V3, r: number, cor: THREE.Color): void {
    const p = this.pb;
    p.mat(mat);
    p.origin(a[0], a[1], a[2], 1, 0);
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    const s = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const u = new THREE.Vector3().crossVectors(d, s).normalize();
    const v = new THREE.Vector3().crossVectors(d, u);
    const at = (q: V3, i: number): V3 => {
      const c = [1, 1, -1, -1][i % 4] * r;
      const e = [1, -1, -1, 1][i % 4] * r;
      return [q[0] + u.x * c + v.x * e, q[1] + u.y * c + v.y * e, q[2] + u.z * c + v.z * e];
    };
    for (let i = 0; i < 4; i++) {
      const n0 = at([0, 0, 0], i);
      const n1 = at([0, 0, 0], i + 1);
      p.quad(at(a, i), at(a, i + 1), at(b, i + 1), at(b, i), cor, 0, [n0[0] + n1[0], n0[1] + n1[1], n0[2] + n1[2]], i % 2 ? 0.9 : 1);
    }
  }
}
