import * as THREE from 'three';
import { Atleta, type Gesto } from '../escola/esportes/Atleta';
import type { PropCtx } from '../interaction/props';
import type { CharacterModel } from '../player/CharacterModel';
import type { CenaDoCorpo } from '../vehicles/embarque';

/** Quem joga faz um gesto curto em pé (empurrar, dar uma cotovelada, levar um tranco, levantar as mãos). */
export class GestoDoJogador implements CenaDoCorpo {
  private a = new Atleta(null, 'eu', 0, null);
  private pes: THREE.Vector3;
  private t = 0;
  private acabou = false;

  constructor(
    private ctx: PropCtx,
    gesto: Gesto | 'rende',
    rumo: number,
    private dura: number,
    private fim: () => void = () => {},
    /** Quanto o corpo é jogado (m) e para onde. */
    private leva: { ang: number; d: number } | null = null,
  ) {
    const { player } = ctx;
    this.pes = player.feet().clone();
    this.a.poe(this.pes.x, this.pes.z, rumo);
    this.a.olha = rumo;
    this.a.base = gesto === 'rende' ? 'rende' : 'parado';
    if (gesto !== 'rende') this.a.faz(gesto);
    player.facing = rumo;
    player.takePose({ kind: 'sit', pos: this.pes.clone().setY(this.pes.y + 0.45), yaw: rumo, exit: this.pes, locked: true, cena: () => this, onExit: () => (this.acabou = true) });
  }

  update(dt: number): boolean {
    if (this.acabou) return false;
    this.t += dt;
    const { leva: l } = this;
    if (l) {
      const passo = (l.d * dt) / this.dura;
      const p = this.pes.clone().add(new THREE.Vector3(Math.sin(l.ang) * passo, 0, Math.cos(l.ang) * passo));
      if (this.ctx.player.fits(p)) this.pes.copy(p);
    }
    this.a.passo(dt);
    if (this.t < this.dura) return true;
    this.larga();
    this.fim();
    return false;
  }
  larga(): void {
    if (this.acabou) return;
    this.acabou = true;
    this.ctx.player.standUp();
  }

  poe(root: THREE.Object3D, modelo: THREE.Object3D, look: CharacterModel, dt: number): void {
    root.position.copy(this.pes);
    modelo.rotation.set(0, this.a.yaw, 0);
    this.a.posa(look, dt);
  }
  mira(): THREE.Vector3 {
    return this.pes.clone().setY(this.pes.y + 1.1);
  }
}
