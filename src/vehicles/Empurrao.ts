import * as THREE from 'three';
import type { CharacterModel } from '../player/CharacterModel';
import type { CenaDoCorpo } from './embarque';

const VELOCIDADE = 2.1;

/** Sem gasolina: a pessoa vai até a traseira do carro (ou ao lado da moto), firma as mãos e empurra. */
export class Empurrao implements CenaDoCorpo {
  private t = 0;
  private dura: number;
  private onde = new THREE.Vector3();
  private rumo: number;

  constructor(
    private o: {
      /** Onde ela estava, e por onde dá a volta. */
      de: THREE.Vector3;
      volta: () => THREE.Vector3;
      olhava: number;
      /** Pés de quem empurra, as duas mãos (esquerda, direita) e para onde o veículo aponta, agora. */
      pes: () => THREE.Vector3;
      maos: () => [THREE.Vector3, THREE.Vector3];
      rumo: () => number;
      /** Quanto o corpo se deita para fazer força (rad). */
      tronco: number;
    },
  ) {
    const [v, p] = [o.volta(), o.pes()];
    this.dura = Math.max(0.2, (o.de.distanceTo(v) + v.distanceTo(p)) / VELOCIDADE);
    this.onde.copy(o.de);
    this.rumo = o.olhava;
  }

  /** Já está com as mãos no veículo? */
  get firme(): boolean {
    return this.t >= this.dura;
  }

  passa(dt: number): void {
    this.t = Math.min(this.dura + 1, this.t + dt);
  }

  poe(root: THREE.Object3D, modelo: THREE.Object3D, look: CharacterModel, dt: number): void {
    const { o } = this;
    const k = Math.min(1, this.t / this.dura);
    const alvo = o.pes();
    const p = this.firme ? alvo : o.de.clone().multiplyScalar((1 - k) * (1 - k)).addScaledVector(o.volta(), 2 * k * (1 - k)).addScaledVector(alvo, k * k);
    const d = p.clone().sub(this.onde).setY(0);
    const passo = d.length();
    const para = k > 0.85 || passo < 0.002 ? o.rumo() : Math.atan2(d.x, d.z);
    this.rumo += Math.atan2(Math.sin(para - this.rumo), Math.cos(para - this.rumo)) * Math.min(1, dt * 10);
    if (this.firme) this.rumo = o.rumo();
    this.onde.copy(p);
    root.position.copy(p);
    modelo.rotation.set(0, this.rumo, 0);
    const forca = THREE.MathUtils.clamp((this.t - this.dura) * 3, 0, 1);
    look.pose(this.firme ? 'empurra' : 'anda', dt, () => {
      look.anda(Math.min(0.12, passo), this.firme ? 1.5 : VELOCIDADE);
      if (!forca) return;
      look.spine.rotation.x += o.tronco * forca;
      look.head.rotation.x -= o.tronco * 0.7 * forca;
      const [s, c] = [Math.sin(this.rumo), Math.cos(this.rumo)];
      const visto = (w: THREE.Vector3): [number, number, number] => {
        w.sub(p);
        return [w.x * c - w.z * s, w.y, w.x * s + w.z * c];
      };
      const [e, dir] = o.maos();
      look.pega(visto(e), visto(dir), forca);
    });
  }

  mira(): THREE.Vector3 {
    return this.onde.clone().setY(this.onde.y + 1.1);
  }
}
