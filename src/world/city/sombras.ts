import * as THREE from 'three';
import type { Sombra } from './Buildings';

/** Camada que só a câmera da sombra enxerga. */
export const CAMADA_SOMBRA = 2;

const MAX_CAIXAS = 1600;
const MAX_COPAS = 320;
/** A lista é refeita quando o jogador anda tantos metros. */
const PASSO = 5;

interface Fonte {
  sombra: Sombra;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

/**
 * Sombra das casas, muros, postes e árvores perto do jogador. No lugar das malhas da cidade
 * (blocos de 250 m, pesados demais para desenhar outra vez na sombra), entram caixas e bolas
 * simples do mesmo tamanho, só as que estão perto: duas chamadas de desenho ao todo.
 */
export class Sombras {
  private caixas: THREE.InstancedMesh;
  private copas: THREE.InstancedMesh;
  private x = Infinity;
  private z = Infinity;
  private versao = -1;

  constructor(
    scene: THREE.Scene,
    /** Até quantos metros do jogador. */
    public raio: number,
  ) {
    const mat = new THREE.MeshBasicMaterial();
    this.caixas = new THREE.InstancedMesh(new THREE.BoxGeometry(2, 2, 2), mat, MAX_CAIXAS);
    this.copas = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), mat, MAX_COPAS);
    this.caixas.name = 'sombra das casas';
    this.copas.name = 'sombra das árvores';
    for (const m of [this.caixas, this.copas]) {
      m.count = 0;
      m.castShadow = true;
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
      m.layers.set(CAMADA_SOMBRA);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(m);
    }
  }

  /** Muda até onde a sombra vai. */
  alcanca(raio: number): void {
    this.raio = raio;
    this.x = Infinity;
  }

  /** `versao` muda quando entram ou saem blocos da cidade. */
  update(fontes: () => Iterable<Fonte>, x: number, z: number, versao: number): void {
    if (versao === this.versao && Math.hypot(x - this.x, z - this.z) < PASSO) return;
    this.versao = versao;
    this.x = x;
    this.z = z;
    const R = this.raio;
    const a = this.caixas.instanceMatrix.array;
    const b = this.copas.instanceMatrix.array;
    let n = 0;
    let m = 0;
    for (const f of fontes()) {
      if (x < f.x0 - R - 20 || x > f.x1 + R + 20 || z < f.z0 - R - 20 || z > f.z1 + R + 20) continue;
      const c = f.sombra.caixas;
      for (let i = 0; i < c.length && n < MAX_CAIXAS; i += 7) {
        const dx = c[i] - x;
        const dz = c[i + 3] - z;
        const folga = R + Math.max(c[i + 4], c[i + 5]);
        if (dx * dx + dz * dz > folga * folga) continue;
        const [hu, hv] = [c[i + 4], c[i + 5]];
        const hy = (c[i + 2] - c[i + 1]) / 2;
        const cos = Math.cos(c[i + 6]);
        const sen = Math.sin(c[i + 6]);
        const o = n++ * 16;
        a[o] = cos * hu;
        a[o + 1] = 0;
        a[o + 2] = sen * hu;
        a[o + 3] = 0;
        a[o + 4] = 0;
        a[o + 5] = hy;
        a[o + 6] = 0;
        a[o + 7] = 0;
        a[o + 8] = -sen * hv;
        a[o + 9] = 0;
        a[o + 10] = cos * hv;
        a[o + 11] = 0;
        a[o + 12] = c[i];
        a[o + 13] = c[i + 1] + hy;
        a[o + 14] = c[i + 3];
        a[o + 15] = 1;
      }
      for (const q of f.sombra.copas) {
        if (m >= MAX_COPAS) break;
        if ((q.x - x) ** 2 + (q.z - z) ** 2 > (R + q.rx) ** 2) continue;
        const o = m++ * 16;
        b.fill(0, o, o + 16);
        b[o] = b[o + 10] = q.rx;
        b[o + 5] = q.ry;
        b[o + 12] = q.x;
        b[o + 13] = q.y;
        b[o + 14] = q.z;
        b[o + 15] = 1;
      }
    }
    this.caixas.count = n;
    this.copas.count = m;
    for (const [mesh, k] of [
      [this.caixas, n],
      [this.copas, m],
    ] as [THREE.InstancedMesh, number][]) {
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0, Math.max(1, k) * 16);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
