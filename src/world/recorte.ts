import * as THREE from 'three';
import type { Vao } from './dentro/sala';

/** Sobra (m) em volta de cada porta e janela. */
const SOBRA = 0.3;
/** Mais perto que isso do vão, a rua inteira aparece. */
const NO_VAO = 0.6;

/**
 * O que dá para ver da rua estando dentro de casa ou de uma loja: só o que aparece pelas portas e
 * janelas. Cada vão vira um cone que sai da câmera e passa pelas quatro beiradas dele; quando o olhar
 * atravessa uma porta de dentro antes, vale o que está nos dois cones.
 */
export class Recorte {
  private cones: THREE.Plane[][] = [];
  private readonly q = [0, 1, 2, 3].map(() => new THREE.Vector3());
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private readonly meio = new THREE.Vector3();

  /**
   * Prepara para esta câmera. Cada caminho é uma lista de vãos (portas de dentro e, por último, o que
   * dá na rua). Devolve falso quando não dá para cortar nada (câmera na porta da rua).
   */
  aponta(cam: THREE.Vector3, caminhos: Vao[][]): boolean {
    this.cones.length = 0;
    for (const c of caminhos) {
      const planos: THREE.Plane[] = [];
      for (const v of c) {
        const naX = v.eixo === 'x';
        if (Math.abs((naX ? cam.x : cam.z) - v.p) < NO_VAO) {
          if (v === c[c.length - 1]) return false;
          continue;
        }
        const [a0, a1, y0, y1] = [v.a0 - SOBRA, v.a1 + SOBRA, v.y0 - SOBRA, v.y1 + SOBRA];
        const cantos: [number, number][] = [[a0, y0], [a1, y0], [a1, y1], [a0, y1]];
        cantos.forEach(([l, y], i) => (naX ? this.q[i].set(v.p, y, l) : this.q[i].set(l, y, v.p)));
        this.meio.copy(this.q[0]).add(this.q[2]).multiplyScalar(0.5);
        this.q.forEach((p, i) => {
          const n = this.a.copy(p).sub(cam).cross(this.b.copy(this.q[(i + 1) % 4]).sub(cam)).normalize();
          const plano = new THREE.Plane().setFromNormalAndCoplanarPoint(n, cam);
          planos.push(plano.distanceToPoint(this.meio) < 0 ? plano.negate() : plano);
        });
      }
      this.cones.push(planos);
    }
    return true;
  }

  veBola(c: THREE.Vector3, r: number): boolean {
    return this.cones.some((ps) => ps.every((p) => p.distanceToPoint(c) > -r));
  }

  veCaixa(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): boolean {
    return this.cones.some((ps) => ps.every((p) => p.normal.x * (p.normal.x > 0 ? x1 : x0) + p.normal.y * (p.normal.y > 0 ? y1 : y0) + p.normal.z * (p.normal.z > 0 ? z1 : z0) + p.constant > 0));
  }
}
