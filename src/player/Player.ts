import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { Physics } from '../core/Physics';
import type { Input } from '../core/Input';

const WALK_SPEED = 2.4; // m/s
const RUN_SPEED = 6.0;
const JUMP_SPEED = 5.2;
const GRAVITY = -18;
const TURN_RATE = 12; // quão rápido o corpo vira para a direção do movimento

const HALF_HEIGHT = 0.55; // metade do cilindro da cápsula
const RADIUS = 0.32;
/** Distância do centro da cápsula até os pés. */
export const FOOT_OFFSET = HALF_HEIGHT + RADIUS;

/**
 * Personagem do jogador: cápsula com controlador cinemático do Rapier
 * (sobe degraus de até 35 cm, gruda no chão ao descer, não escala paredes)
 * e um boneco greybox animado.
 */
export class Player {
  readonly body: RAPIER.RigidBody;
  readonly collider: RAPIER.Collider;
  private controller: RAPIER.KinematicCharacterController;

  readonly root = new THREE.Group();
  private model = new THREE.Group();
  private legL!: THREE.Object3D;
  private legR!: THREE.Object3D;
  private armL!: THREE.Object3D;
  private armR!: THREE.Object3D;

  private vy = 0;
  private walkPhase = 0;
  grounded = false;
  speed = 0;
  running = false;
  /** Direção para onde o corpo olha (rad). */
  facing = 0;

  constructor(
    physics: Physics,
    scene: THREE.Scene,
    spawn: THREE.Vector3,
  ) {
    const R = physics.R;
    const world = physics.world;
    this.body = world.createRigidBody(
      R.RigidBodyDesc.kinematicPositionBased().setTranslation(spawn.x, spawn.y, spawn.z),
    );
    this.collider = world.createCollider(R.ColliderDesc.capsule(HALF_HEIGHT, RADIUS), this.body);

    this.controller = world.createCharacterController(0.02);
    this.controller.enableAutostep(0.36, 0.15, false);
    this.controller.enableSnapToGround(0.4);
    this.controller.setMaxSlopeClimbAngle((50 * Math.PI) / 180);
    this.controller.setMinSlopeSlideAngle((35 * Math.PI) / 180);
    this.controller.setApplyImpulsesToDynamicBodies(true);

    this.buildModel();
    this.root.add(this.model);
    scene.add(this.root);
    this.syncVisual(1);
  }

  /** Boneco simples: bermuda, camisa de time, boné e chinelo. */
  private buildModel(): void {
    const skin = new THREE.MeshStandardMaterial({ color: '#b07a52', roughness: 0.7 });
    const shirt = new THREE.MeshStandardMaterial({ color: '#1f8f3a', roughness: 0.8 });
    const stripe = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 });
    const shorts = new THREE.MeshStandardMaterial({ color: '#2f4f86', roughness: 0.9 });
    const cap = new THREE.MeshStandardMaterial({ color: '#d63a2f', roughness: 0.7 });
    const sandal = new THREE.MeshStandardMaterial({ color: '#f2d21b', roughness: 0.6 });

    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      parent.add(m);
      return m;
    };

    // tronco (camisa) e faixa
    add(new THREE.BoxGeometry(0.5, 0.6, 0.28), shirt, this.model, 0, 1.15, 0);
    add(new THREE.BoxGeometry(0.51, 0.08, 0.29), stripe, this.model, 0, 1.2, 0);
    add(new THREE.BoxGeometry(0.48, 0.22, 0.27), shorts, this.model, 0, 0.78, 0);
    // cabeça (um pouco grande: estilo cartoon) e boné
    add(new THREE.BoxGeometry(0.34, 0.36, 0.32), skin, this.model, 0, 1.68, 0);
    add(new THREE.BoxGeometry(0.36, 0.12, 0.34), cap, this.model, 0, 1.88, 0);
    add(new THREE.BoxGeometry(0.3, 0.04, 0.2), cap, this.model, 0, 1.83, 0.24);
    // olhos (para saber para onde olha)
    const eye = new THREE.MeshStandardMaterial({ color: '#1a1a1a' });
    add(new THREE.BoxGeometry(0.05, 0.05, 0.02), eye, this.model, -0.08, 1.7, 0.165);
    add(new THREE.BoxGeometry(0.05, 0.05, 0.02), eye, this.model, 0.08, 1.7, 0.165);

    const limb = (x: number, y: number, len: number, w: number, mat: THREE.Material, foot?: THREE.Material) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, y, 0);
      add(new THREE.BoxGeometry(w, len, w), mat, pivot, 0, -len / 2, 0);
      if (foot) add(new THREE.BoxGeometry(w + 0.02, 0.04, w + 0.14), foot, pivot, 0, -len, 0.05);
      this.model.add(pivot);
      return pivot;
    };
    this.legL = limb(-0.13, 0.7, 0.68, 0.17, skin, sandal);
    this.legR = limb(0.13, 0.7, 0.68, 0.17, skin, sandal);
    this.armL = limb(-0.32, 1.42, 0.6, 0.13, skin);
    this.armR = limb(0.32, 1.42, 0.6, 0.13, skin);
    // mangas
    add(new THREE.BoxGeometry(0.16, 0.18, 0.16), shirt, this.armL, 0, -0.08, 0);
    add(new THREE.BoxGeometry(0.16, 0.18, 0.16), shirt, this.armR, 0, -0.08, 0);
  }

  /**
   * Um passo de física. `camYaw` é o giro da câmera: frente = para onde a
   * câmera olha.
   */
  update(dt: number, input: Input, camYaw: number): void {
    const fwd = input.axis(['KeyS', 'ArrowDown'], ['KeyW', 'ArrowUp']);
    const side = input.axis(['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']);
    this.running = input.isDown('ShiftLeft') || input.isDown('ShiftRight');
    const target = this.running ? RUN_SPEED : WALK_SPEED;

    // direção relativa à câmera
    const dir = new THREE.Vector3();
    if (fwd || side) {
      const sin = Math.sin(camYaw);
      const cos = Math.cos(camYaw);
      // câmera olha para -z quando yaw = 0
      dir.set(-sin * fwd + cos * side, 0, -cos * fwd - sin * side).normalize();
      const want = Math.atan2(dir.x, dir.z);
      let diff = want - this.facing;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      this.facing += diff * Math.min(1, TURN_RATE * dt);
    }

    // aceleração suave
    const desired = dir.lengthSq() > 0 ? target : 0;
    const accel = this.grounded ? 14 : 4;
    this.speed += (desired - this.speed) * Math.min(1, accel * dt);
    if (this.speed < 0.01) this.speed = 0;
    const moveDir = dir.lengthSq() > 0 ? dir : new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing));

    // pulo e gravidade
    if (this.grounded && input.isDown('Space')) {
      this.vy = JUMP_SPEED;
      this.grounded = false;
    }
    this.vy += GRAVITY * dt;

    const desiredMove = {
      x: moveDir.x * this.speed * dt,
      y: this.vy * dt,
      z: moveDir.z * this.speed * dt,
    };
    this.controller.computeColliderMovement(this.collider, desiredMove);
    const m = this.controller.computedMovement();
    this.grounded = this.controller.computedGrounded();
    if (this.grounded && this.vy < 0) this.vy = 0;
    // bateu a cabeça
    if (this.vy > 0 && m.y < desiredMove.y * 0.5) this.vy = 0;

    const p = this.body.translation();
    this.body.setNextKinematicTranslation({ x: p.x + m.x, y: p.y + m.y, z: p.z + m.z });

    // animação de caminhada
    const horiz = Math.hypot(m.x, m.z) / dt;
    this.walkPhase += horiz * dt * 3.2;
    const swing = this.grounded ? Math.sin(this.walkPhase) * Math.min(0.9, horiz * 0.18) : 0.5;
    this.legL.rotation.x = swing;
    this.legR.rotation.x = this.grounded ? -swing : -0.3;
    this.armL.rotation.x = this.grounded ? -swing * 0.8 : -2.4;
    this.armR.rotation.x = this.grounded ? swing * 0.8 : -2.4;
  }

  /** Copia a posição da física para o boneco. */
  syncVisual(alpha: number): void {
    const p = this.body.translation();
    const target = new THREE.Vector3(p.x, p.y - FOOT_OFFSET, p.z);
    // suaviza a subida de degraus
    if (alpha < 1 && Math.abs(this.root.position.y - target.y) < 0.5) {
      target.y = THREE.MathUtils.lerp(this.root.position.y, target.y, alpha);
    }
    this.root.position.copy(target);
    this.model.rotation.y = this.facing;
  }

  get position(): THREE.Vector3 {
    const p = this.body.translation();
    return new THREE.Vector3(p.x, p.y, p.z);
  }

  /** Volta para um ponto (usado se cair fora do mapa). */
  teleport(v: THREE.Vector3): void {
    this.body.setTranslation({ x: v.x, y: v.y, z: v.z }, true);
    this.body.setNextKinematicTranslation({ x: v.x, y: v.y, z: v.z });
    this.vy = 0;
  }
}
