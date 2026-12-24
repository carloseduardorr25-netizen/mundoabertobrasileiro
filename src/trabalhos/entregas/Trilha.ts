import * as THREE from 'three';
import type { CityData } from '../../world/city/CityData';
import type { Lugar } from '../../world/city/Rede';
import { noCaminho, type Caminho, type NaRua, type P2, type Rotas } from './Rota';

const MAX = 18;
const PASSO = 7;
const M = new THREE.Matrix4();
const L: Lugar = { x: 0, z: 0, hx: 0, hz: 0 };
const X = new THREE.Vector3();
const Y = new THREE.Vector3();
const Z = new THREE.Vector3();

/** Seta larga pintada no asfalto, que aponta para +z. */
function seta(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const p = [[0, 1.1], [0.95, 0.1], [0.95, -0.65], [0, 0.35], [-0.95, -0.65], [-0.95, 0.1]];
  g.setAttribute('position', new THREE.Float32BufferAttribute(p.flatMap(([x, z]) => [x, 0, z]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5]);
  return g;
}

/** O caminho até a próxima parada: setas no chão da rua e a linha nos dois mapas. Refaz a conta quando se erra a entrada. */
export class Trilha {
  readonly malha: THREE.InstancedMesh;
  caminho: Caminho | null = null;
  private alvo: NaRua | null = null;
  /** Metros do caminho já andados. */
  andou = 0;
  private espera = 0;
  private primeira = -1;
  refez = 0;

  constructor(
    private data: CityData,
    private rotas: Rotas,
    private mapas: { minimap: { rota: P2[] | null }; bigMap: { rota: P2[] | null } },
  ) {
    this.malha = new THREE.InstancedMesh(seta(), new THREE.MeshBasicMaterial({ color: '#ffc72e', transparent: true, opacity: 0.82, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3 }), MAX);
    this.malha.name = 'caminho da entrega';
    this.malha.frustumCulled = false;
    this.malha.visible = false;
    this.malha.count = 0;
  }

  /** Quanto falta até a parada (m). */
  get falta(): number {
    return this.caminho ? Math.max(0, this.caminho.comp - this.andou) : 0;
  }

  vai(de: P2, para: P2, olha: P2 | null = null): void {
    this.alvo = this.rotas.perto(para.x, para.z);
    this.refaz(de, olha);
  }

  private refaz(de: P2, olha: P2 | null): void {
    this.caminho = this.alvo && this.rotas.entre(this.rotas.perto(de.x, de.z), this.alvo, olha);
    this.andou = 0;
    this.primeira = -1;
    this.espera = 1.5;
    this.mostra();
  }

  some(): void {
    this.caminho = null;
    this.alvo = null;
    this.malha.visible = false;
    this.mostra();
  }

  private mostra(): void {
    const c = this.caminho;
    this.mapas.minimap.rota = this.mapas.bigMap.rota = c ? c.pts : null;
  }

  update(dt: number, p: P2, olha: P2 | null, visivel: boolean): void {
    const c = this.caminho;
    this.malha.visible = visivel && !!c;
    if (!c) return;
    // o ponto do caminho mais perto, um pouco para trás e bastante para a frente
    let [m, em] = [Infinity, this.andou];
    for (let i = 0; i < c.l.length; i++) {
      if (c.l[i] < this.andou - 25 || c.l[i] > this.andou + 90) continue;
      const q = Math.hypot(c.pts[i].x - p.x, c.pts[i].z - p.z);
      if (q < m) [m, em] = [q, c.l[i]];
    }
    this.andou = em;
    this.espera -= dt;
    if (m > 22 && this.espera <= 0 && this.alvo && Math.hypot(this.alvo.x - p.x, this.alvo.z - p.z) > 30) {
      this.refez++;
      return this.refaz(p, olha);
    }
    if (!visivel) return;
    const k0 = Math.ceil((this.andou + 7) / PASSO);
    if (k0 === this.primeira) return;
    this.primeira = k0;
    let n = 0;
    for (let k = k0; n < MAX && k * PASSO < c.comp - 1; k++) {
      noCaminho(c, k * PASSO, L);
      const y = this.data.heightAt(L.x, L.z);
      Z.set(L.hx, this.data.heightAt(L.x + L.hx, L.z + L.hz) - y, L.hz).normalize();
      X.set(L.hz, 0, -L.hx).normalize();
      Y.crossVectors(Z, X);
      this.malha.setMatrixAt(n++, M.makeBasis(X, Y, Z).setPosition(L.x, y + 0.09, L.z));
    }
    this.malha.count = n;
    this.malha.instanceMatrix.needsUpdate = true;
  }
}
