import * as THREE from 'three';
import type { City } from '../../../src/world/city/City';

/** O que está desenhado nos blocos carregados e no que mais for dado: acha se há algum triângulo perto de um ponto. */
export class Desenho {
  private casas = new Map<number, [Float32Array, number][]>();
  private tri = new THREE.Triangle();
  private q = new THREE.Vector3();
  constructor(city: City | null, mais: THREE.Object3D[] = [], so?: { x: number; z: number; raio: number }) {
    const v = new THREE.Vector3();
    const soma = (m: THREE.Object3D) => {
      const malha = m as THREE.Mesh;
      const pos = malha.isMesh ? malha.geometry.attributes.position : null;
      if (!pos) return;
      const idx = malha.geometry.index;
      const n = idx ? idx.count : pos.count;
      malha.updateWorldMatrix(true, false);
      const varios = m as THREE.InstancedMesh;
      for (let k = 0; k < (varios.isInstancedMesh ? varios.count : 1); k++) {
        const onde = varios.isInstancedMesh ? new THREE.Matrix4().fromArray(varios.instanceMatrix.array, k * 16).premultiply(malha.matrixWorld) : malha.matrixWorld;
        // (coisas repetidas aos milhares: só as de perto)
        if (so && varios.isInstancedMesh && Math.hypot(onde.elements[12] - so.x, onde.elements[14] - so.z) > so.raio) continue;
        const t = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) v.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(onde).toArray(t, i * 3);
        this.guarda(t, so);
      }
    };
    for (const b of city?.blocks.values() ?? []) {
      const c = b.terrain.geometry.boundingSphere;
      if (so && c && Math.hypot(c.center.x - so.x, c.center.z - so.z) > so.raio * 1.6) continue;
      for (const m of [b.props, b.leaves, b.placas, b.surface, ...b.pedacos.map((p) => p.mesh)]) m?.traverse(soma);
    }
    for (const m of mais) m.traverse(soma);
  }
  private guarda(t: Float32Array, so?: { x: number; z: number; raio: number }): void {
    for (let i = 0; i < t.length; i += 9) {
      if (so && Math.hypot(t[i] - so.x, t[i + 2] - so.z) > so.raio + 60) continue;
      const [x0, x1] = [Math.min(t[i], t[i + 3], t[i + 6]), Math.max(t[i], t[i + 3], t[i + 6])];
      const [z0, z1] = [Math.min(t[i + 2], t[i + 5], t[i + 8]), Math.max(t[i + 2], t[i + 5], t[i + 8])];
      for (let a = Math.floor(x0 / 2); a <= Math.floor(x1 / 2); a++) for (let b = Math.floor(z0 / 2); b <= Math.floor(z1 / 2); b++) {
        const k = a * 100003 + b;
        const l = this.casas.get(k);
        if (l) l.push([t, i]);
        else this.casas.set(k, [[t, i]]);
      }
    }
  }
  perto(p: THREE.Vector3, raio: number): boolean {
    for (let a = Math.floor((p.x - raio) / 2); a <= Math.floor((p.x + raio) / 2); a++) for (let b = Math.floor((p.z - raio) / 2); b <= Math.floor((p.z + raio) / 2); b++) {
      for (const [t, i] of this.casas.get(a * 100003 + b) ?? []) {
        if (Math.min(t[i + 1], t[i + 4], t[i + 7]) > p.y + raio || Math.max(t[i + 1], t[i + 4], t[i + 7]) < p.y - raio) continue;
        this.tri.a.fromArray(t, i);
        this.tri.b.fromArray(t, i + 3);
        this.tri.c.fromArray(t, i + 6);
        if (this.tri.closestPointToPoint(p, this.q).distanceTo(p) < raio) return true;
      }
    }
    return false;
  }
}
