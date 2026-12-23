import * as THREE from 'three';
import type { Luz } from './oficina/ficha';

const P = new THREE.Vector3();
const M = new THREE.Matrix4();
const L = new THREE.Matrix4();
const COSTAS = new THREE.Matrix4().makeRotationY(Math.PI);

/**
 * Faróis e lanternas acesos de todos os veículos, num desenho só: discos em cima das lentes do
 * modelo, que só existem quando estão acesos.
 */
export class LuzesDosVeiculos {
  private mesh: THREE.InstancedMesh;
  private n = 0;
  private cor = new THREE.Color();

  constructor(scene: THREE.Scene, max = 256) {
    this.mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 12), new THREE.MeshBasicMaterial(), max);
    this.mesh.name = 'faróis';
    this.mesh.frustumCulled = false;
    this.mesh.userData.sempre = true;
    this.mesh.count = 0;
    // (a cor de cada disco)
    this.mesh.setColorAt(0, this.cor);
    scene.add(this.mesh);
  }

  comeca(): void {
    this.n = 0;
  }

  /**
   * Acende os faróis (`frente`) e as lanternas (`tras`) de um veículo. Sem cor fica apagado. `pecas` são
   * as que se mexem (o farol da moto vira com o guidão).
   */
  acende(corpo: THREE.Matrix4, ficha: { farois: Luz[]; lanternas: Luz[] }, frente: string | null, tras: string | null, pecas?: THREE.Matrix4[]): void {
    for (const [luzes, cor, atras] of [
      [ficha.farois, frente, false],
      [ficha.lanternas, tras, true],
    ] as [Luz[], string | null, boolean][]) {
      if (!cor) continue;
      for (const l of luzes) {
        if (this.n >= this.mesh.instanceMatrix.count) return;
        L.makeTranslation(...l.p);
        if (atras) L.multiply(COSTAS);
        L.scale(P.set(l.r[0], l.r[1], 1));
        if (pecas && l.peca) L.premultiply(pecas[l.peca]);
        this.mesh.setMatrixAt(this.n, M.multiplyMatrices(corpo, L));
        this.mesh.setColorAt(this.n++, this.cor.set(cor));
      }
    }
  }

  /** Um disco aceso no ponto dado, virado para (nx, nz): a lente do semáforo. */
  disco(x: number, y: number, z: number, nx: number, nz: number, raio: number, cor: string): void {
    if (this.n >= this.mesh.instanceMatrix.count) return;
    M.set(nz * raio, 0, nx, x, 0, raio, 0, y, -nx * raio, 0, nz, z, 0, 0, 0, 1);
    this.mesh.setMatrixAt(this.n, M);
    this.mesh.setColorAt(this.n++, this.cor.set(cor));
  }

  termina(): void {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    if (!this.n) return;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
}
