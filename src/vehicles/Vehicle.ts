import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { PropCtx } from '../interaction/props';
import type { Input } from '../core/Input';
import type { EngineSound } from '../core/Audio';
import type { Interactable } from '../interaction/Interaction';
import type { Player, PoseAnchor } from '../player/Player';
import { groundHeight, terrainAt, type TerrainInfo } from '../world/Terrain';
import { LUZ } from '../world/city/luz';
import { attachModel, MODELS } from './models';

/**
 * Veículos que o jogador usa: bicicleta e carro. Arcade, no estilo dos GTA
 * antigos: corpo cinemático com o controlador de personagem do Rapier
 * (sobe meio-fio baixo, bate em parede, não capota), direção tipo
 * "bicicleta" (modelo de Ackermann simplificado) e derrapagem na areia.
 *
 * Eixos locais do veículo: +z = frente, +x = esquerda (lado do motorista).
 */
export type VehicleKind = 'bike' | 'car' | 'moto';
/** Duas rodas (inclina na curva, desce pelo lado). */
export const twoWheels = (k: VehicleKind) => k !== 'car';

interface Spec {
  /** Meias-medidas do colisor (largura, altura, comprimento). */
  half: [number, number, number];
  /** Velocidade máxima no asfalto (m/s). */
  max: number;
  reverse: number;
  accel: number;
  brake: number;
  wheelBase: number;
  steer: number;
  /** Assento do motorista (local, altura do assento). */
  seat: THREE.Vector3;
  step: number;
  wheelR: number;
}

const SPECS: Record<VehicleKind, Spec> = {
  bike: { half: [0.26, 0.5, 0.85], max: 8.5, reverse: 1.1, accel: 2.4, brake: 7, wheelBase: 1.05, steer: 0.45, seat: new THREE.Vector3(0, 0.98, -0.22), step: 0.36, wheelR: 0.33 },
  // cinquentinha 50cc: uns 55 km/h no asfalto, sobe meio-fio, empurra para trás
  moto: { half: [0.3, 0.55, 0.92], max: 15.5, reverse: 0.9, accel: 3.4, brake: 8.5, wheelBase: 1.22, steer: 0.5, seat: new THREE.Vector3(0, 0.76, -0.22), step: 0.3, wheelR: 0.28 },
  car: { half: [0.8, 0.6, 1.98], max: 17.5, reverse: 4.5, accel: 4.2, brake: 10, wheelBase: 2.45, steer: 0.62, seat: new THREE.Vector3(0.36, 0.5, -0.15), step: 0.2, wheelR: 0.31 },
};

const GRAVITY = -18;
const RAY_DOWN = { x: 1e-3, y: -1, z: 7e-4 };
const RAY_DOWN_Y = 1 / Math.hypot(RAY_DOWN.x, RAY_DOWN.y, RAY_DOWN.z);
export const KMH = 3.6;

// ------------------------------------------------------------------ modelos

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}
const boxGeo = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

export interface CarModel {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  front: THREE.Object3D[];
  head: THREE.MeshStandardMaterial;
  tail: THREE.MeshStandardMaterial;
}

/** Carro popular dos anos 2000 (estilo fusca/gol quadrado). Origem no chão. */
/** Peças greybox a esconder quando o modelo 3D chega (fica só faróis e lanternas). */
export function greyboxParts(m: CarModel): THREE.Object3D[] {
  return m.group.children.filter((c) => {
    const mat = (c as THREE.Mesh).material;
    return mat !== m.head && mat !== m.tail && !(c as THREE.Light).isLight && c.type !== 'Object3D';
  });
}

export function carModel(color: string, kind: 'fusca' | 'popular' = 'popular'): CarModel {
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.25 });
  const glass = new THREE.MeshStandardMaterial({ color: '#1c2a34', roughness: 0.1, transparent: true, opacity: 0.55 });
  const chrome = new THREE.MeshStandardMaterial({ color: '#cfd3d6', roughness: 0.25, metalness: 0.8 });
  const dark = new THREE.MeshStandardMaterial({ color: '#1b1b1b', roughness: 0.9 });
  const head = new THREE.MeshStandardMaterial({ color: '#fff6d8', emissive: '#000000' });
  const tail = new THREE.MeshStandardMaterial({ color: '#8a1010', emissive: '#000000' });
  if (kind === 'fusca') {
    mesh(boxGeo(1.55, 0.5, 3.8), paint, 0, 0.58, 0, g);
    // capô dianteiro inclinado e traseira arredondada (greybox)
    const hood = mesh(boxGeo(1.4, 0.3, 1.2), paint, 0, 0.86, 1.25, g);
    hood.rotation.x = 0.22;
    const back = mesh(boxGeo(1.4, 0.35, 1.1), paint, 0, 0.86, -1.3, g);
    back.rotation.x = -0.3;
    mesh(boxGeo(1.36, 0.52, 1.6), glass, 0, 1.12, -0.15, g);
    mesh(boxGeo(1.3, 0.08, 1.4), paint, 0, 1.42, -0.2, g);
    // para-lamas
    for (const [x, z] of [[-0.72, 1.25], [0.72, 1.25], [-0.72, -1.25], [0.72, -1.25]]) mesh(boxGeo(0.25, 0.3, 0.95), paint, x, 0.72, z, g);
  } else {
    mesh(boxGeo(1.62, 0.6, 3.85), paint, 0, 0.62, 0, g);
    mesh(boxGeo(1.5, 0.5, 1.9), glass, 0, 1.17, -0.25, g);
    mesh(boxGeo(1.52, 0.08, 1.8), paint, 0, 1.45, -0.25, g);
  }
  // para-choques, faróis e lanternas
  mesh(boxGeo(1.6, 0.14, 0.12), chrome, 0, 0.42, 1.95, g);
  mesh(boxGeo(1.6, 0.14, 0.12), chrome, 0, 0.42, -1.95, g);
  const lamp = new THREE.CylinderGeometry(0.11, 0.11, 0.06, 12);
  for (const x of [-0.55, 0.55]) {
    const l = mesh(lamp, head, x, 0.72, 1.93, g);
    l.rotation.x = Math.PI / 2;
    mesh(boxGeo(0.26, 0.12, 0.05), tail, x, 0.72, -1.94, g);
  }
  // volante (visto pelo vidro)
  const wheelGeo = new THREE.TorusGeometry(0.17, 0.025, 6, 14);
  const sw = mesh(wheelGeo, dark, 0.36, 1.0, 0.4, g);
  sw.rotation.x = -0.9;
  // rodas
  const wheels: THREE.Object3D[] = [];
  const front: THREE.Object3D[] = [];
  const tireGeo = new THREE.CylinderGeometry(0.31, 0.31, 0.22, 14);
  const hubGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.23, 8);
  for (const [x, z] of [[-0.74, 1.25], [0.74, 1.25], [-0.74, -1.25], [0.74, -1.25]]) {
    const steer = new THREE.Group();
    steer.position.set(x, 0.31, z);
    g.add(steer);
    const spin = new THREE.Group();
    steer.add(spin);
    const t = mesh(tireGeo, dark, 0, 0, 0, spin);
    t.rotation.z = Math.PI / 2;
    const h = mesh(hubGeo, chrome, 0, 0, 0, spin);
    h.rotation.z = Math.PI / 2;
    mesh(boxGeo(0.24, 0.05, 0.2), chrome, 0, 0, 0, spin);
    wheels.push(spin);
    if (z > 0) front.push(steer);
  }
  return { group: g, wheels, front, head, tail };
}

interface BikeModel {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  front: THREE.Object3D[];
  crank: THREE.Object3D;
}

/** Bicicleta barra-forte com garupa. Origem no chão. */
function bikeModel(color: string): BikeModel {
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.8 });
  const chrome = new THREE.MeshStandardMaterial({ color: '#c8ccd0', roughness: 0.3, metalness: 0.8 });
  const wheels: THREE.Object3D[] = [];
  const front: THREE.Object3D[] = [];
  const R = SPECS.bike.wheelR;
  const tire = new THREE.TorusGeometry(R - 0.03, 0.035, 8, 22);
  const spoke = new THREE.BoxGeometry(0.01, R * 1.9, 0.015);
  const makeWheel = (z: number, steerable: boolean) => {
    const steer = new THREE.Group();
    steer.position.set(0, R, z);
    g.add(steer);
    const spin = new THREE.Group();
    steer.add(spin);
    const t = mesh(tire, dark, 0, 0, 0, spin);
    t.rotation.y = Math.PI / 2;
    for (let k = 0; k < 3; k++) mesh(spoke, chrome, 0, 0, 0, spin).rotation.x = (k * Math.PI) / 3;
    wheels.push(spin);
    if (steerable) front.push(steer);
    return steer;
  };
  makeWheel(-0.52, false);
  const fw = makeWheel(0.52, true);
  // quadro: barra superior, tubo inferior, canote, garfo e guidão
  const tube = (len: number, x: number, y: number, z: number, rx: number, parent: THREE.Object3D = g, mat = paint) => {
    const m = mesh(new THREE.CylinderGeometry(0.025, 0.025, len, 6), mat, x, y, z, parent);
    m.rotation.x = rx;
    return m;
  };
  tube(0.78, 0, 0.78, 0.04, Math.PI / 2 - 0.08);
  tube(0.78, 0, 0.56, 0.1, Math.PI / 2 - 0.75);
  tube(0.58, 0, 0.62, -0.2, -0.3);
  tube(0.6, 0, 0.33, -0.36, Math.PI / 2 + 0.1);
  // garfo e guidão viram com a roda da frente
  tube(0.62, 0, 0.3, -0.06, 0.18, fw, chrome);
  const bar = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 6), chrome, 0, 0.66, -0.15, fw);
  bar.rotation.z = Math.PI / 2;
  for (const x of [-0.27, 0.27]) {
    const grip = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.1, 6), dark, x, 0.66, -0.15, fw);
    grip.rotation.z = Math.PI / 2;
  }
  // selim e garupa
  mesh(boxGeo(0.16, 0.06, 0.28), dark, 0, 0.92, -0.24, g);
  mesh(boxGeo(0.2, 0.03, 0.42), chrome, 0, 0.74, -0.55, g);
  // pedivela
  const crank = new THREE.Group();
  crank.position.set(0, 0.32, -0.02);
  g.add(crank);
  mesh(boxGeo(0.03, 0.34, 0.04), chrome, 0.08, 0, 0, crank);
  mesh(boxGeo(0.1, 0.03, 0.06), dark, 0.13, 0.16, 0, crank);
  mesh(boxGeo(0.1, 0.03, 0.06), dark, 0.03, -0.16, 0, crank);
  return { group: g, wheels, front, crank };
}

// ------------------------------------------------------------------ veículo

export interface VehicleOpts {
  kind: VehicleKind;
  name: string;
  color: string;
  pos: THREE.Vector3;
  heading: number;
}

export class Vehicle {
  readonly kind: VehicleKind;
  readonly name: string;
  readonly spec: Spec;
  readonly body: RAPIER.RigidBody;
  readonly collider: RAPIER.Collider;
  private controller: RAPIER.KinematicCharacterController;
  readonly group: THREE.Group;
  private wheels: THREE.Object3D[];
  private front: THREE.Object3D[];
  private crank: THREE.Object3D | null = null;
  private lights: { head: THREE.MeshStandardMaterial; tail: THREE.MeshStandardMaterial } | null = null;
  private engine: EngineSound | null = null;
  /** Direção (rad): frente = (sen, cos). */
  heading: number;
  /** Velocidade ao longo da frente (m/s; negativo = ré). */
  speed = 0;
  private vel = new THREE.Vector3();
  private vy = 0;
  private steer = 0;
  /** Inclinação na ladeira (rad, positivo = frente mais alta). */
  private pitch = 0;
  private grounded = true;
  private pedal = 0;
  private shakeT = 0;
  private bumpCool = 0;
  braking = false;
  driven = false;
  terrain: TerrainInfo;
  readonly item: Interactable;
  private seatWorld = new THREE.Vector3();
  private anchor: PoseAnchor | null = null;
  /** Avisado quando o jogador entra ou sai. */
  onDrive: ((v: Vehicle, driving: boolean) => void) | null = null;

  constructor(
    private ctx: PropCtx,
    o: VehicleOpts,
  ) {
    this.kind = o.kind;
    this.name = o.name;
    this.spec = SPECS[o.kind];
    this.heading = o.heading;
    const { physics } = ctx.b;
    const R = physics.R;
    const [hx, hy, hz] = this.spec.half;
    this.body = physics.world.createRigidBody(
      R.RigidBodyDesc.kinematicPositionBased().setTranslation(o.pos.x, o.pos.y, o.pos.z).setRotation(this.quat()),
    );
    // a origem do corpo fica no chão; o colisor flutua um palmo acima (folga):
    // a altura vem dos raios até o chão e o controlador só cuida do
    // movimento na horizontal (paredes, postes, outros carros). Degrau menor
    // que a folga (meio-fio, lombada) passa por baixo; calçada alta barra.
    const clear = this.spec.step;
    const chy = hy - clear / 2;
    const round = Math.min(0.1, hx * 0.5);
    this.collider = physics.world.createCollider(
      R.ColliderDesc.roundCuboid(hx - round, chy - round, hz - round, round).setTranslation(0, clear + chy, 0),
      this.body,
    );
    this.controller = physics.world.createCharacterController(0.02);
    this.controller.setMaxSlopeClimbAngle((40 * Math.PI) / 180);
    this.controller.setSlideEnabled(true);

    if (o.kind === 'car') {
      const m = carModel(o.color, 'fusca');
      this.group = m.group;
      this.wheels = m.wheels;
      this.front = m.front;
      this.lights = { head: m.head, tail: m.tail };
      this.engine = ctx.audio.engine(0.3, 35, 38);
      attachModel(this.group, MODELS.fusca, greyboxParts(m));
    } else {
      const m = bikeModel(o.color);
      this.group = m.group;
      this.wheels = m.wheels;
      this.front = m.front;
      this.crank = m.crank;
      attachModel(this.group, o.kind === 'moto' ? MODELS.moto : MODELS.bicicleta, [...this.group.children]);
      if (o.kind === 'moto') {
        this.crank = null;
        this.engine = ctx.audio.engine(0.22, 28, 72);
      }
    }
    ctx.b.scene.add(this.group);
    this.terrain = terrainAt(o.pos.x, o.pos.z);

    const verb = o.kind === 'car' ? 'Entrar no carro' : o.kind === 'moto' ? 'Subir na moto' : 'Montar na bicicleta';
    this.item = ctx.ix.add({
      name: o.name,
      pos: new THREE.Vector3(),
      radius: o.kind === 'car' ? 1.6 : 1.3,
      actions: () => {
        if (this.driven) {
          return o.kind === 'car'
            ? [
                { label: 'Sair do carro', run: () => this.leave() },
                { label: 'Buzinar', run: () => this.horn() },
              ]
            : o.kind === 'moto'
              ? [
                  { label: 'Descer da moto', run: () => this.leave() },
                  { label: 'Buzinar', run: () => this.horn() },
                ]
              : [
                  { label: 'Descer da bicicleta', run: () => this.leave() },
                  { label: 'Tocar a campainha', run: () => this.horn() },
                ];
        }
        if (ctx.player.anchor) return [];
        return [{ label: verb, run: () => this.enter() }];
      },
    });
    this.syncVisual(0);
  }

  private quat(h = this.heading, pitch = this.pitch): { x: number; y: number; z: number; w: number } {
    // primeiro o rumo (y), depois a inclinação no eixo x do veículo (frente para cima = x negativo)
    const cy = Math.cos(h / 2);
    const sy = Math.sin(h / 2);
    const cx = Math.cos(-pitch / 2);
    const sx = Math.sin(-pitch / 2);
    return { x: cy * sx, y: sy * cx, z: -sy * sx, w: cy * cx };
  }

  /** Centro do veículo no chão. */
  get position(): THREE.Vector3 {
    const p = this.body.translation();
    return new THREE.Vector3(p.x, p.y, p.z);
  }

  forward(): THREE.Vector3 {
    return new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading));
  }

  /** Lado do motorista (esquerda). */
  left(): THREE.Vector3 {
    return new THREE.Vector3(Math.cos(this.heading), 0, -Math.sin(this.heading));
  }

  kmh(): number {
    return Math.abs(this.speed) * KMH;
  }

  /** Põe o veículo parado num lugar (reboque, testes). */
  place(pos: THREE.Vector3, heading: number): void {
    this.heading = heading;
    this.pitch = 0;
    this.speed = 0;
    this.vel.set(0, 0, 0);
    this.vy = 0;
    this.body.setTranslation({ x: pos.x, y: pos.y, z: pos.z }, true);
    this.body.setNextKinematicTranslation({ x: pos.x, y: pos.y, z: pos.z });
    this.body.setRotation(this.quat(), true);
    this.body.setNextKinematicRotation(this.quat());
  }

  horn(): void {
    this.ctx.audio.oneShot(this.kind === 'car' ? 'horn' : this.kind === 'moto' ? 'horn2' : 'bell', this.position);
  }

  enter(): void {
    const ctx = this.ctx;
    if (this.driven || ctx.player.anchor) return;
    this.anchor = {
      kind: 'sit',
      pos: this.seatWorld,
      yaw: this.heading,
      exit: this.position,
      locked: true,
      arms: this.kind === 'car' ? -1.0 : this.kind === 'moto' ? -1.05 : -1.15,
      legs: this.kind === 'bike' ? () => [-0.75 + Math.sin(this.pedal) * 0.45, -0.75 - Math.sin(this.pedal) * 0.45] : this.kind === 'moto' ? () => [-1.15, -1.15] : () => [-1.35, -1.35],
      roll: () => (twoWheels(this.kind) ? this.lean() : 0),
      onExit: () => {
        this.driven = false;
        this.anchor = null;
        ctx.ix.locked = null;
        this.onDrive?.(this, false);
      },
    };
    this.updateSeat();
    ctx.player.takePose(this.anchor);
    ctx.ix.locked = this.item;
    this.driven = true;
    ctx.audio.oneShot(this.kind === 'car' ? 'door' : 'click', this.position);
    this.onDrive?.(this, true);
  }

  leave(): void {
    const ctx = this.ctx;
    if (!this.driven || !this.anchor) return;
    const limit = this.kind === 'car' ? 1.5 : this.kind === 'moto' ? 2.5 : 3;
    if (Math.abs(this.speed) > limit) {
      ctx.hud.toast(this.kind === 'car' ? 'Pare o carro antes de sair! (segure S ou Espaço)' : 'Freia primeiro! (S ou Espaço)', 2.5);
      return;
    }
    const side = this.spec.half[0] + 0.55;
    this.anchor.exit = this.position.add(this.left().multiplyScalar(side));
    this.anchor.exit.y = this.position.y;
    ctx.player.facing = this.heading;
    if (this.kind === 'car') ctx.audio.oneShot('door', this.position);
    ctx.player.standUp();
  }

  private lean(): number {
    // inclina para dentro da curva (e fica de pé com a velocidade)
    return -this.steer * Math.min(1, Math.abs(this.speed) / 4) * 0.45;
  }

  private updateSeat(): void {
    const p = this.position;
    const s = this.spec.seat;
    const f = this.forward();
    const l = this.left();
    this.seatWorld.set(p.x + l.x * s.x + f.x * s.z, p.y + s.y, p.z + l.z * s.x + f.z * s.z);
    if (this.anchor) this.anchor.yaw = this.heading;
  }

  /** Um passo de física. `input` só quando o jogador está dirigindo. */
  step(dt: number, input: Input | null, strength = 1): void {
    const sp = this.spec;
    const pos = this.position;
    this.terrain = terrainAt(pos.x, pos.z);
    const t = this.terrain;
    this.bumpCool = Math.max(0, this.bumpCool - dt);

    let throttle = 0;
    let steerIn = 0;
    let hand = false;
    if (input && this.driven) {
      const mv = input.move();
      throttle = mv.y;
      steerIn = mv.x;
      hand = input.isDown('Space');
    }
    const idle = !this.driven && Math.abs(this.speed) < 0.01 && this.grounded && this.vel.lengthSq() < 1e-4;
    if (idle) return;

    // velocidade ao longo da frente
    // a moto sofre na areia e no calçamento como a bicicleta, mas não cansa
    const top = sp.max * (this.kind === 'car' ? t.car : t.bike) * (this.kind === 'bike' ? strength : 1);
    this.braking = false;
    if (throttle > 0.05) {
      if (this.speed < -0.2) {
        this.speed = Math.min(0, this.speed + sp.brake * throttle * dt);
        this.braking = true;
      } else this.speed += sp.accel * throttle * dt * Math.max(0.12, 1 - this.speed / top);
    } else if (throttle < -0.05) {
      if (this.speed > 0.2) {
        this.speed = Math.max(0, this.speed + sp.brake * throttle * dt);
        this.braking = true;
      } else this.speed = Math.max(-sp.reverse, this.speed + sp.accel * 0.7 * throttle * dt);
    } else {
      // rodando solto: o atrito segura (mais na areia)
      const coast = (this.kind === 'car' ? 0.9 : 0.5) + t.drag * 4;
      this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), coast * dt);
    }
    if (hand) {
      this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), sp.brake * 1.2 * dt);
      this.braking = true;
    }
    // ladeira: subindo perde força, descendo embala
    if (this.grounded) this.speed -= 7.5 * Math.sin(this.pitch) * dt;
    // entrou num chão mais lento: perde velocidade aos poucos
    if (this.speed > top) this.speed = Math.max(top, this.speed - (2 + t.drag * 8) * dt);

    // direção: menos esterço em alta
    const want = steerIn * sp.steer / (1 + Math.abs(this.speed) * (this.kind === 'car' ? 0.1 : 0.1));
    this.steer += (want - this.steer) * Math.min(1, dt * 6);
    // virar à direita (steer > 0) diminui o heading
    this.heading -= (this.speed / sp.wheelBase) * Math.tan(this.steer) * dt * (hand && this.kind === 'car' ? 1.35 : 1);

    // aderência: o movimento real "persegue" a frente; na areia escorrega
    const fwd = this.forward();
    const targetVel = fwd.clone().multiplyScalar(this.speed);
    const grip = t.grip * (hand ? 0.35 : 1);
    this.vel.lerp(targetVel, Math.min(1, dt * 9 * grip));

    const desired = { x: this.vel.x * dt, y: 0, z: this.vel.z * dt };
    this.body.setNextKinematicRotation(this.quat());
    // (colisor desativado, como o do jogador sentado, ainda aparece na consulta)
    this.controller.computeColliderMovement(this.collider, desired, this.ctx.b.physics.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, (c) => c.isEnabled());
    const m = this.controller.computedMovement();

    // bateu? (andou bem menos do que queria na horizontal)
    const want2 = desired.x * desired.x + desired.z * desired.z;
    // (passos minúsculos, saindo do zero, o Rapier arredonda para nada: ignora)
    if (want2 > 0.005 * 0.005) {
      const ratio = (m.x * desired.x + m.z * desired.z) / want2;
      if (ratio < 0.55) {
        const impact = Math.abs(this.speed) * (1 - Math.max(0, ratio));
        if (impact > 3 && this.bumpCool <= 0) {
          this.ctx.audio.oneShot('bump', pos);
          this.shakeT = 0.4;
          this.bumpCool = 0.6;
          if (this.driven && impact > 7) this.ctx.hud.toast(this.kind === 'car' ? 'Pancada! Cuidado com o carro do Joca.' : this.kind === 'moto' ? 'Eita! Quase cai da moto.' : 'Eita! Quase caiu da bicicleta.', 2);
        }
        this.speed *= Math.max(0, ratio);
        this.vel.multiplyScalar(Math.max(0, ratio));
      }
    }
    const p = this.body.translation();
    const nx = p.x + m.x;
    const nz = p.z + m.z;
    // chão: meio do veículo ou a média de frente e traseira (sobe o meio-fio de frente, inclina na ladeira)
    const g = this.groundAt(nx, nz, p.y);
    const ground = g ? g.y : null;
    let ny = p.y;
    // descendo a ladeira ele acompanha o chão; de um degrau alto (ou rápido demais) ele voa
    const snap = this.grounded ? Math.max(0.03, Math.abs(this.speed) * dt * 0.4) : 0.03;
    if (ground !== null && ground >= p.y - snap) {
      if (ground - p.y > 0.05 && Math.abs(this.speed) > 4 && this.bumpCool <= 0) {
        this.shakeT = 0.25;
        this.bumpCool = 0.3;
      }
      ny = ground;
      this.vy = 0;
      this.grounded = true;
    } else {
      this.vy += GRAVITY * dt;
      ny = p.y + this.vy * dt;
      if (ground !== null && ny <= ground) {
        if (this.vy < -5) this.ctx.audio.oneShot('bump', pos);
        ny = ground;
        this.vy = 0;
        this.grounded = true;
      } else this.grounded = false;
    }
    const wantPitch = this.grounded && g ? g.pitch : this.pitch * 0.98;
    this.pitch += (wantPitch - this.pitch) * Math.min(1, dt * 14);
    this.body.setNextKinematicTranslation({ x: nx, y: ny, z: nz });
    this.body.setNextKinematicRotation(this.quat());
    if (this.crank) this.pedal += (Math.abs(this.speed) > 0.2 && throttle > 0.05 ? this.speed : this.speed * 0.15) * dt * 1.8;
    // caiu por um buraco do mapa: volta para cima do chão
    const floor = groundHeight(p.x, p.z);
    if (p.y < floor - 5) {
      this.body.setTranslation({ x: p.x, y: floor + 1, z: p.z }, true);
      this.speed = 0;
      this.vy = 0;
      this.vel.set(0, 0, 0);
    }
  }

  /** Chão fixo sob o veículo (null = buraco): altura e inclinação entre frente e traseira. */
  private groundAt(x: number, z: number, y: number): { y: number; pitch: number } | null {
    const P = this.ctx.b.physics;
    const f = this.forward();
    const hz = this.spec.half[2] * 0.8;
    const hs: (number | null)[] = [];
    for (const k of [1, 0, -1]) {
      const ox = x + f.x * hz * k;
      const oz = z + f.z * hz * k;
      const top = y + this.spec.step + 0.25 + hz * Math.abs(Math.sin(this.pitch));
      // (raio levemente inclinado: o Rapier erra o campo de alturas com raio vertical exatamente
      // em cima de uma linha da grade)
      const ray = new P.R.Ray({ x: ox, y: top, z: oz }, RAY_DOWN);
      const hit = P.world.castRay(ray, 4.5, true, P.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, (c) => {
        const parent = c.parent();
        return !parent || parent.isFixed();
      });
      // o chão do mapa vale sempre, mesmo se o raio escapar
      const gy = groundHeight(ox, oz);
      const hy = hit ? top - hit.timeOfImpact * RAY_DOWN_Y : null;
      hs.push(hy === null ? (gy <= top ? gy : null) : Math.max(hy, gy));
    }
    const [fr, mid, rear] = hs;
    let best = mid;
    const ends = fr !== null && rear !== null ? (fr + rear) / 2 : (fr ?? rear);
    if (ends !== null) best = best === null ? ends : Math.max(best, ends);
    if (best === null) return null;
    const pitch = fr !== null && rear !== null ? THREE.MathUtils.clamp(Math.atan2(fr - rear, 2 * hz), -0.6, 0.6) : 0;
    return { y: best, pitch };
  }

  private noite(): boolean {
    return this.ctx.clock.hour < 5.6 || this.ctx.clock.hour > 17.7;
  }

  /** Acende o farol deste veículo (de noite, quando não é a bicicleta). */
  farol(): void {
    const on = this.kind !== 'bike' && this.noite();
    const p = this.position;
    const f = this.forward();
    const frente = this.spec.half[2];
    LUZ.farolP.value.set(p.x + f.x * frente, p.y + 0.8 + Math.sin(this.pitch) * frente, p.z + f.z * frente, on ? 1.5 : 0);
    LUZ.farolD.value.set(f.x, Math.sin(this.pitch) - 0.13, f.z).normalize();
  }

  /** Atualiza o boneco, as rodas, luzes e o som (a cada quadro). */
  syncVisual(dt: number): void {
    const p = this.position;
    const t = this.terrain;
    this.shakeT = Math.max(0, this.shakeT - dt);
    // trepidação: calçamento balança; batida sacode
    const rough = t.shake * Math.min(1, Math.abs(this.speed) / 6);
    const now = performance.now() / 1000;
    const jig = rough * 0.025 * Math.sin(now * 47) + (this.shakeT > 0 ? Math.sin(now * 60) * 0.04 * this.shakeT : 0);
    this.group.position.set(p.x, p.y + jig, p.z);
    const parked = twoWheels(this.kind) && !this.driven && Math.abs(this.speed) < 0.1;
    this.group.rotation.set(-this.pitch + rough * 0.012 * Math.sin(now * 31), this.heading, parked ? (this.kind === 'moto' ? 0.09 : 0.14) : twoWheels(this.kind) ? -this.lean() : rough * 0.015 * Math.sin(now * 23), 'YXZ');
    for (const w of this.wheels) w.rotation.x += (this.speed * dt) / this.spec.wheelR;
    for (const f of this.front) f.rotation.y = this.steer * (this.kind === 'bike' ? 0.8 : 1);
    if (this.crank) this.crank.rotation.x = this.pedal;
    if (this.lights) {
      const on = this.driven && this.noite();
      this.lights.head.emissive.set(on ? '#fff1b0' : '#000000');
      this.lights.tail.emissive.set(this.braking && this.driven ? '#ff2a1a' : on ? '#6a0a05' : '#000000');
    }
    if (this.engine) {
      this.engine.on = this.driven;
      this.engine.pos.copy(p);
      // quatro marchas: a rotação sobe e cai a cada troca
      const g = (Math.abs(this.speed) / this.spec.max) * 4;
      this.engine.rpm = g < 0.05 ? 0 : Math.min(1, 0.2 + 0.8 * (g >= 3.999 ? 1 : g - Math.floor(g)));
    }
    this.updateSeat();
    // ponto de entrar: a porta do lado em que o jogador está (quem vem da calçada chega pelo lado do carona)
    const door = this.left().multiplyScalar(this.spec.half[0] + 0.35);
    const pl = this.ctx.player as Player | undefined;
    if (pl && (pl.position.x - p.x) * door.x + (pl.position.z - p.z) * door.z < 0) door.negate();
    this.item.pos.set(p.x + door.x, p.y + (this.kind === 'car' ? 0.9 : 0.75), p.z + door.z);
  }
}

// ------------------------------------------------------------------ garagem

/** Todos os veículos do jogador. */
export class Garage {
  list: Vehicle[] = [];
  driving: Vehicle | null = null;

  add(v: Vehicle): Vehicle {
    this.list.push(v);
    v.onDrive = (veh, on) => {
      this.driving = on ? veh : this.driving === veh ? null : this.driving;
    };
    return v;
  }

  step(dt: number, input: Input, strength: number): void {
    for (const v of this.list) v.step(dt, v === this.driving ? input : null, strength);
  }

  syncVisual(dt: number): void {
    for (const v of this.list) v.syncVisual(dt);
    if (this.driving) this.driving.farol();
    else LUZ.farolP.value.w = 0;
  }
}
