import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { Physics } from '../core/Physics';
import type { Input } from '../core/Input';

/**
 * Câmera em terceira pessoa por cima do ombro. O mouse gira (com o ponteiro
 * travado), a rodinha aproxima ou afasta. Se tiver parede entre o boneco e a
 * câmera, ela chega mais perto para não atravessar.
 */
export class ThirdPersonCamera {
  yaw = 0;
  pitch = -0.25;
  private distance = 4.8;
  private wanted = 4.8;
  private current = new THREE.Vector3();
  private initialized = false;

  constructor(
    public camera: THREE.PerspectiveCamera,
    private physics: Physics,
    private exclude: RAPIER.Collider,
  ) {}

  update(dt: number, input: Input, target: THREE.Vector3): void {
    const { dx, dy, wheel } = input.consumeMouse();
    const sens = 0.0024;
    this.yaw -= dx * sens;
    this.pitch -= dy * sens;
    // setas Q/E também giram (útil sem mouse)
    this.yaw += input.axis(['KeyE'], ['KeyQ']) * dt * 2.2;
    this.pitch = THREE.MathUtils.clamp(this.pitch, -1.2, 0.6);
    this.wanted = THREE.MathUtils.clamp(this.wanted + wheel * 0.6, 2, 9);
    this.distance += (this.wanted - this.distance) * Math.min(1, dt * 8);

    // ponto que a câmera mira: um pouco acima da cabeça e para o lado (ombro)
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const pivot = target.clone().add(new THREE.Vector3(0, 0.75, 0)).addScaledVector(right, 0.45);

    // direção da câmera para trás do pivô
    const back = new THREE.Vector3(
      Math.sin(this.yaw) * Math.cos(this.pitch),
      -Math.sin(this.pitch),
      Math.cos(this.yaw) * Math.cos(this.pitch),
    );

    // colisão da câmera com o cenário
    let dist = this.distance;
    const R = this.physics.R;
    const ray = new R.Ray({ x: pivot.x, y: pivot.y, z: pivot.z }, { x: back.x, y: back.y, z: back.z });
    const hit = this.physics.world.castRay(ray, dist + 0.3, true, undefined, undefined, this.exclude);
    if (hit) dist = Math.max(0.6, hit.timeOfImpact - 0.3);

    const desired = pivot.clone().addScaledVector(back, dist);
    if (!this.initialized) {
      this.current.copy(desired);
      this.initialized = true;
    } else {
      // segue rápido, mas sem tremer
      this.current.lerp(desired, Math.min(1, dt * 18));
      // nunca fica atrás de uma parede durante a suavização
      if (hit) this.current.copy(desired);
    }
    this.camera.position.copy(this.current);
    this.camera.lookAt(pivot);
  }
}
