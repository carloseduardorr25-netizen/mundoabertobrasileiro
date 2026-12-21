import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { Physics } from '../core/Physics';
import type { Input } from '../core/Input';
import { CharacterModel, OUTFITS } from './CharacterModel';
import { groundHeight } from '../world/Terrain';

const WALK_SPEED = 2.4; // m/s
const RUN_SPEED = 6.0;
const JUMP_SPEED = 5.2;
const GRAVITY = -18;
const TURN_RATE = 12; // quão rápido o corpo vira para a direção do movimento

const HALF_HEIGHT = 0.55; // metade do cilindro da cápsula
const RADIUS = 0.32;
/** Distância do centro da cápsula até os pés. */
export const FOOT_OFFSET = HALF_HEIGHT + RADIUS;

/** Onde e como o personagem senta ou deita. */
export interface PoseAnchor {
  kind: 'sit' | 'lie';
  /** sit: centro do assento (altura do assento); lie: centro da superfície. */
  pos: THREE.Vector3;
  /** sit: para onde o personagem olha; lie: a cabeça fica na direção (-sen, -cos). */
  yaw: number;
  /** Onde ficar de pé ao levantar (pés). */
  exit: THREE.Vector3;
  /** Balanço extra (rede). */
  sway?: () => THREE.Vector3;
  onExit?: () => void;
  /** Dirigindo: andar não faz levantar (só a ação de sair). */
  locked?: boolean;
  /** Ângulo das pernas (pedalando) e dos braços (no guidão/volante). */
  legs?: () => [number, number];
  arms?: number;
  /** Inclinação lateral (bicicleta na curva). */
  roll?: () => number;
}

/**
 * Personagem do jogador: cápsula com controlador cinemático do Rapier
 * (sobe degraus de até 35 cm, gruda no chão ao descer, não escala paredes)
 * e um boneco greybox animado.
 */
export class Player {
  readonly body: RAPIER.RigidBody;
  readonly collider: RAPIER.Collider;
  private controller: RAPIER.KinematicCharacterController;
  private physics: Physics;

  readonly root = new THREE.Group();
  private model = new THREE.Group();
  /** Sentado ou deitado em algum lugar (null = em pé). */
  anchor: PoseAnchor | null = null;
  private legL!: THREE.Object3D;
  private legR!: THREE.Object3D;
  private armL!: THREE.Object3D;
  private armR!: THREE.Object3D;

  private vy = 0;
  private walkPhase = 0;
  grounded = false;
  speed = 0;
  /** Fraqueza (fome, sede, sono) deixa mais lento. */
  speedMul = 1;
  running = false;
  /** Direção para onde o corpo olha (rad). */
  facing = 0;

  constructor(
    physics: Physics,
    scene: THREE.Scene,
    spawn: THREE.Vector3,
  ) {
    this.physics = physics;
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

    this.model.rotation.order = 'YXZ';
    this.buildModel();
    this.root.add(this.model);
    scene.add(this.root);
    this.syncVisual(1);
  }

  private buildModel(): void {
    this.look = new CharacterModel({ skin: '#b07a52', hair: '#1f140c', outfit: OUTFITS[0] });
    this.model.add(this.look.group);
    this.legL = this.look.legL;
    this.legR = this.look.legR;
    this.armL = this.look.armL;
    this.armR = this.look.armR;
  }

  /** Aparência (para trocar de roupa). */
  look!: CharacterModel;

  /**
   * Um passo de física. `camYaw` é o giro da câmera: frente = para onde a
   * câmera olha.
   */
  update(dt: number, input: Input, camYaw: number): void {
    const mv = input.move();
    if (this.anchor) {
      // qualquer movimento ou pulo faz levantar
      if (!this.anchor.locked && (Math.hypot(mv.x, mv.y) > 0.3 || input.justPressed('Space'))) this.standUp();
      return;
    }
    const fwd = mv.y;
    const side = mv.x;
    const amount = Math.min(1, Math.hypot(fwd, side));
    this.running = mv.run;
    const target = (this.running ? RUN_SPEED : WALK_SPEED) * this.speedMul * (amount < 0.95 ? Math.max(0.35, amount) : 1);

    // direção relativa à câmera
    const dir = new THREE.Vector3();
    if (amount > 0.05) {
      const sin = Math.sin(camYaw);
      const cos = Math.cos(camYaw);
      // câmera olha para -z quando yaw = 0
      dir.set(-sin * fwd + cos * side, 0, -cos * fwd - sin * side);
      if (dir.lengthSq() < 1e-4) dir.set(0, 0, 0);
      else dir.normalize();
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
    if (this.anchor) {
      this.poseVisual(this.anchor);
      return;
    }
    const p = this.body.translation();
    const target = new THREE.Vector3(p.x, p.y - FOOT_OFFSET, p.z);
    // suaviza a subida de degraus
    if (alpha < 1 && Math.abs(this.root.position.y - target.y) < 0.5) {
      target.y = THREE.MathUtils.lerp(this.root.position.y, target.y, alpha);
    }
    this.root.position.copy(target);
    this.model.rotation.y = this.facing;
  }

  private poseVisual(a: PoseAnchor): void {
    const sway = a.sway ? a.sway() : new THREE.Vector3();
    if (a.kind === 'sit') {
      const back = new THREE.Vector3(Math.sin(a.yaw), 0, Math.cos(a.yaw)).multiplyScalar(-0.12);
      this.root.position.set(a.pos.x + back.x, a.pos.y - 0.68, a.pos.z + back.z).add(sway);
      this.model.rotation.set(0, a.yaw, a.roll ? a.roll() : 0);
      const [l, r] = a.legs ? a.legs() : [-Math.PI / 2, -Math.PI / 2];
      this.legL.rotation.x = l;
      this.legR.rotation.x = r;
      this.armL.rotation.x = this.armR.rotation.x = a.arms ?? -0.35;
    } else {
      const head = new THREE.Vector3(-Math.sin(a.yaw), 0, -Math.cos(a.yaw));
      this.root.position.copy(a.pos).addScaledVector(head, -0.95).add(sway);
      this.root.position.y = a.pos.y + 0.15 + sway.y;
      this.model.rotation.set(-Math.PI / 2, a.yaw, 0);
      this.legL.rotation.x = this.legR.rotation.x = 0;
      this.armL.rotation.x = this.armR.rotation.x = -0.15;
    }
  }

  /** Senta ou deita. */
  takePose(a: PoseAnchor): void {
    if (this.anchor) this.standUp();
    this.anchor = a;
    this.speed = 0;
    this.vy = 0;
    this.collider.setEnabled(false);
    // no veículo o corpo fica guardado bem abaixo do mapa: um colisor
    // desativado ainda atrapalha o controlador do veículo
    const c = a.locked ? new THREE.Vector3(a.pos.x, -60, a.pos.z) : a.pos.clone().add(new THREE.Vector3(0, FOOT_OFFSET, 0));
    this.body.setTranslation({ x: c.x, y: c.y, z: c.z }, true);
    this.body.setNextKinematicTranslation({ x: c.x, y: c.y, z: c.z });
    if (a.kind === 'sit') this.facing = a.yaw;
  }

  standUp(): void {
    const a = this.anchor;
    if (!a) return;
    this.anchor = null;
    this.model.rotation.set(0, this.facing, 0);
    this.legL.rotation.x = this.legR.rotation.x = 0;
    this.armL.rotation.x = this.armR.rotation.x = 0;
    const exit = this.safeExit(a);
    this.collider.setEnabled(true);
    this.teleport(exit.clone().add(new THREE.Vector3(0, FOOT_OFFSET + 0.05, 0)));
    this.root.position.copy(exit);
    a.onExit?.();
  }

  /** O corpo cabe neste ponto (pés)? */
  fits(feet: THREE.Vector3): boolean {
    const P = this.physics;
    const shape = new P.R.Capsule(HALF_HEIGHT, RADIUS - 0.02);
    let hit = false;
    P.world.intersectionsWithShape(
      { x: feet.x, y: feet.y + FOOT_OFFSET + 0.06, z: feet.z },
      { x: 0, y: 0, z: 0, w: 1 },
      shape,
      (c) => {
        if (c.handle === this.collider.handle) return true;
        hit = true;
        return false;
      },
      P.R.QueryFilterFlags.EXCLUDE_SENSORS,
    );
    return !hit;
  }

  /** Nada sólido entre dois pontos (altura da cintura)? */
  private clearPath(from: THREE.Vector3, to: THREE.Vector3): boolean {
    const P = this.physics;
    const o = { x: from.x, y: to.y + 0.9, z: from.z };
    const d = new THREE.Vector3(to.x - from.x, 0, to.z - from.z);
    const len = d.length();
    if (len < 1e-3) return true;
    d.divideScalar(len);
    const ray = new P.R.Ray(o, { x: d.x, y: 0, z: d.z });
    const hit = P.world.castRay(ray, len + RADIUS, true, P.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, this.collider);
    return !hit;
  }

  /**
   * Onde levantar: a saída prevista se couber; senão o ponto livre mais
   * perto em volta do assento (evita nascer dentro da parede).
   */
  private safeExit(a: PoseAnchor): THREE.Vector3 {
    const ok = (p: THREE.Vector3) => this.fits(p) && this.clearPath(a.pos, p);
    // (no morro, o chão do lado pode ser mais alto que o do veículo)
    a.exit.y = Math.max(a.exit.y, groundHeight(a.exit.x, a.exit.z));
    if (ok(a.exit)) return a.exit;
    const base = new THREE.Vector3(a.exit.x - a.pos.x, 0, a.exit.z - a.pos.z);
    const ang0 = base.lengthSq() > 1e-4 ? Math.atan2(base.x, base.z) : a.yaw;
    for (const r of [0.6, 0.8, 1.0, 1.3]) {
      for (let k = 0; k < 16; k++) {
        // alterna lados a partir da direção original: 0, +1, -1, +2, -2...
        const step = Math.ceil(k / 2) * (k % 2 ? 1 : -1);
        const ang = ang0 + (step * Math.PI) / 8;
        const px = a.pos.x + Math.sin(ang) * r;
        const pz = a.pos.z + Math.cos(ang) * r;
        const p = new THREE.Vector3(px, Math.max(a.exit.y, groundHeight(px, pz)), pz);
        if (ok(p)) return p;
      }
    }
    return a.exit;
  }

  /** Ponto que a câmera acompanha. */
  cameraTarget(): THREE.Vector3 {
    if (this.anchor) {
      return this.anchor.pos.clone().add(new THREE.Vector3(0, this.anchor.kind === 'sit' ? 0.55 : 0.4, 0));
    }
    return this.root.position.clone().add(new THREE.Vector3(0, 1.1, 0));
  }

  /** Pés do personagem (para o sistema de interação). */
  feet(): THREE.Vector3 {
    if (this.anchor) return this.anchor.pos.clone().setY(this.anchor.pos.y - 0.45);
    return this.root.position.clone();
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
