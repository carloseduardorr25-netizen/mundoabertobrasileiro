import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { Physics } from '../core/Physics';

/**
 * Sistema de interação: todo objeto usável (interruptor, sofá, chuveiro...)
 * se registra aqui com um ponto no mundo e uma lista de ações. A cada quadro
 * o sistema escolhe o objeto mais próximo à frente do jogador e mostra as
 * ações: a 1ª na tecla E (ou botão de ação), a 2ª na tecla R.
 */
export interface Action {
  label: string;
  run: () => void;
}

export interface Interactable {
  name: string;
  /** Ponto de interação no mundo. */
  pos: THREE.Vector3;
  /** Distância máxima (horizontal) para usar. */
  radius?: number;
  /** Ações disponíveis agora (podem mudar com o estado do objeto). */
  actions: () => Action[];
}

export class Interactions {
  private list: Interactable[] = [];
  private updaters: ((dt: number) => void)[] = [];
  current: Interactable | null = null;
  /** Quando o jogador está sentado/deitado, só o objeto em uso responde. */
  locked: Interactable | null = null;
  private ray: RAPIER.Ray;

  constructor(
    private physics: Physics,
    private exclude: () => RAPIER.Collider,
  ) {
    this.ray = new physics.R.Ray({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 });
  }

  add<T extends Interactable>(i: T): T {
    this.list.push(i);
    return i;
  }

  onUpdate(fn: (dt: number) => void): void {
    this.updaters.push(fn);
  }

  update(dt: number, feet: THREE.Vector3, facing: number): void {
    for (const u of this.updaters) u(dt);
    if (this.locked) {
      this.current = this.locked;
      return;
    }
    const fx = Math.sin(facing);
    const fz = Math.cos(facing);
    const chest = new THREE.Vector3(feet.x, feet.y + 1.2, feet.z);
    let best: Interactable | null = null;
    let bestScore = Infinity;
    for (const it of this.list) {
      const dx = it.pos.x - feet.x;
      const dz = it.pos.z - feet.z;
      const dy = it.pos.y - feet.y;
      const dist = Math.hypot(dx, dz);
      if (dist > (it.radius ?? 1.3) || dy < -0.6 || dy > 2.4) continue;
      const dot = dist > 0.01 ? (dx * fx + dz * fz) / dist : 1;
      if (dot < -0.3) continue;
      const score = dist - dot * 0.7;
      if (score >= bestScore) continue;
      if (it.actions().length === 0) continue;
      if (!this.visible(chest, it.pos)) continue;
      best = it;
      bestScore = score;
    }
    this.current = best;
  }

  /** Não deixa usar um interruptor do outro lado da parede. */
  private visible(from: THREE.Vector3, to: THREE.Vector3): boolean {
    const dir = to.clone().sub(from);
    const dist = dir.length();
    if (dist < 0.05) return true;
    dir.divideScalar(dist);
    this.ray.origin = { x: from.x, y: from.y, z: from.z };
    this.ray.dir = { x: dir.x, y: dir.y, z: dir.z };
    const hit = this.physics.world.castRay(this.ray, dist, true, undefined, undefined, this.exclude());
    return !hit || hit.timeOfImpact > dist - 0.5;
  }

  trigger(index: number): void {
    const a = this.current?.actions()[index];
    if (a) a.run();
  }
}
