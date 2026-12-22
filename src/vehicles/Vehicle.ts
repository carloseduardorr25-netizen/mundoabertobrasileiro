import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { PropCtx } from '../interaction/props';
import type { Input } from '../core/Input';
import type { EngineSound } from '../core/Audio';
import { GRUPO_FINO } from '../core/Physics';
import type { Interactable } from '../interaction/Interaction';
import type { Player, PoseAnchor } from '../player/Player';
import type { Apoio } from '../player/CharacterModel';
import { groundHeight, terrainAt, type TerrainInfo } from '../world/Terrain';
import { LUZ } from '../world/city/luz';
import { Carroceria, type LuzesDosVeiculos } from './models';
import { lista, num, type Dados } from '../core/Salvo';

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
}

const SPECS: Record<VehicleKind, Spec> = {
  bike: { half: [0.26, 0.5, 0.85], max: 8.5, reverse: 1.1, accel: 2.4, brake: 7, wheelBase: 1.05, steer: 0.45, seat: new THREE.Vector3(0, 1.02, -0.24), step: 0.36 },
  // cinquentinha 50cc: uns 55 km/h no asfalto, sobe meio-fio, empurra para trás
  moto: { half: [0.3, 0.55, 0.92], max: 15.5, reverse: 0.9, accel: 3.4, brake: 8.5, wheelBase: 1.22, steer: 0.5, seat: new THREE.Vector3(0, 0.76, -0.25), step: 0.3 },
  car: { half: [0.8, 0.6, 1.98], max: 17.5, reverse: 4.5, accel: 4.2, brake: 10, wheelBase: 2.45, steer: 0.62, seat: new THREE.Vector3(0.36, 0.56, -0.15), step: 0.28 },
};

const GRAVITY = -18;
const RAY_DOWN = { x: 1e-3, y: -1, z: 7e-4 };
const RAY_DOWN_Y = 1 / Math.hypot(RAY_DOWN.x, RAY_DOWN.y, RAY_DOWN.z);
/** Onde o veículo sente o chão: [frente/traseira, esquerda/direita], de -1 a 1. */
const PONTOS_MOTO: [number, number][] = [[1, 0], [0, 0], [-1, 0]];
const PONTOS_CARRO: [number, number][] = [...PONTOS_MOTO, [0, 1], [0, -1]];
export const KMH = 3.6;

// ------------------------------------------------------------------ veículo

export interface VehicleOpts {
  /** Nome curto e fixo, para o jogo salvo saber qual é. */
  id: string;
  kind: VehicleKind;
  name: string;
  color: string;
  pos: THREE.Vector3;
  heading: number;
}

export class Vehicle {
  readonly id: string;
  readonly kind: VehicleKind;
  readonly name: string;
  readonly spec: Spec;
  readonly body: RAPIER.RigidBody;
  readonly collider: RAPIER.Collider;
  private controller: RAPIER.KinematicCharacterController;
  readonly group = new THREE.Group();
  private carroceria: Carroceria;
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
  /** Inclinação de lado (rad, positivo = lado esquerdo mais alto); quem tem duas rodas se equilibra. */
  private roll = 0;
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
    this.id = o.id;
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
      R.ColliderDesc.roundCuboid(hx - round, chy - round, hz - round, round).setTranslation(0, clear + chy, 0).setCollisionGroups(GRUPO_FINO),
      this.body,
    );
    this.controller = physics.world.createCharacterController(0.02);
    this.controller.setMaxSlopeClimbAngle((40 * Math.PI) / 180);
    this.controller.setSlideEnabled(true);

    this.carroceria = new Carroceria(this.group, o.kind === 'car' ? 'fusca' : o.kind === 'moto' ? 'moto_50cc' : 'bicicleta');
    if (o.kind === 'car') this.engine = ctx.audio.engine(0.3, 35, 38);
    else if (o.kind === 'moto') this.engine = ctx.audio.engine(0.22, 28, 72);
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

  private quat(): { x: number; y: number; z: number; w: number } {
    // primeiro o rumo (y), depois a ladeira no eixo x do veículo (frente para cima = x negativo) e, por
    // último, a inclinação de lado no eixo z
    const cy = Math.cos(this.heading / 2);
    const sy = Math.sin(this.heading / 2);
    const cx = Math.cos(-this.pitch / 2);
    const sx = Math.sin(-this.pitch / 2);
    const cz = Math.cos(this.roll / 2);
    const sz = Math.sin(this.roll / 2);
    const a = { x: cy * sx, y: sy * cx, z: -sy * sx, w: cy * cx };
    return { x: a.x * cz + a.y * sz, y: a.y * cz - a.x * sz, z: a.z * cz + a.w * sz, w: a.w * cz - a.z * sz };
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
    // já inclinado como o chão do lugar (parado ele não faz a conta de novo)
    const g = this.groundAt(pos.x, pos.z, pos.y);
    this.pitch = g ? g.pitch : 0;
    this.roll = g ? g.roll : 0;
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
      veiculo: { corpo: this.group, assento: this.spec.seat, apoio: () => this.apoio() },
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

  /** Onde o piloto apoia os pés e as mãos, a partir do assento. */
  private apoio(): Apoio {
    if (this.kind === 'moto') return { peL: [-0.46, 0.3], peR: [-0.46, 0.3], mao: [0.18, 0.47], tronco: 0.15, abre: 0.3 };
    if (this.kind === 'car') return { peL: [-0.31, 0.6], peR: [-0.31, 0.64], mao: [0.4, 0.4], tronco: -0.12, abre: 0.04 };
    const y = Math.cos(this.pedal) * 0.135;
    const z = Math.sin(this.pedal) * 0.135;
    return { peL: [-0.73 + y, 0.15 + z], peR: [-0.73 - y, 0.15 - z], mao: [0.17, 0.43], tronco: 0.22, abre: 0.28 };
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
    const wantRoll = this.grounded && g ? g.roll : this.roll * 0.98;
    this.pitch += (wantPitch - this.pitch) * Math.min(1, dt * 14);
    this.roll += (wantRoll - this.roll) * Math.min(1, dt * 14);
    this.body.setNextKinematicTranslation({ x: nx, y: ny, z: nz });
    this.body.setNextKinematicRotation(this.quat());
    if (this.kind === 'bike') this.pedal += (Math.abs(this.speed) > 0.2 && throttle > 0.05 ? this.speed : this.speed * 0.15) * dt * 1.8;
    // caiu por um buraco do mapa: volta para cima do chão
    const floor = groundHeight(p.x, p.z);
    if (p.y < floor - 5) {
      this.body.setTranslation({ x: p.x, y: floor + 1, z: p.z }, true);
      this.speed = 0;
      this.vy = 0;
      this.vel.set(0, 0, 0);
    }
  }

  /** Chão fixo sob o veículo (null = buraco): altura, inclinação entre frente e traseira e de um lado ao outro. */
  private groundAt(x: number, z: number, y: number): { y: number; pitch: number; roll: number } | null {
    const P = this.ctx.b.physics;
    const f = this.forward();
    const l = this.left();
    const hz = this.spec.half[2] * 0.8;
    const hx = this.kind === 'car' ? this.spec.half[0] * 0.8 : 0;
    const hs: (number | null)[] = [];
    // frente, meio e traseira; no carro, também a esquerda e a direita
    for (const [k, q] of hx ? PONTOS_CARRO : PONTOS_MOTO) {
      const ox = x + f.x * hz * k + l.x * hx * q;
      const oz = z + f.z * hz * k + l.z * hx * q;
      const top = y + this.spec.step + 0.25 + hz * Math.abs(Math.sin(this.pitch)) + hx * Math.abs(Math.sin(this.roll));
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
    const [fr, mid, rear, esq = null, dir = null] = hs;
    let best = mid;
    const ends = fr !== null && rear !== null ? (fr + rear) / 2 : (fr ?? rear);
    if (ends !== null) best = best === null ? ends : Math.max(best, ends);
    if (best === null) return null;
    const pitch = fr !== null && rear !== null ? THREE.MathUtils.clamp(Math.atan2(fr - rear, 2 * hz), -0.6, 0.6) : 0;
    const roll = esq !== null && dir !== null ? THREE.MathUtils.clamp(Math.atan2(esq - dir, 2 * hx), -0.45, 0.45) : 0;
    return { y: best, pitch, roll };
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

  /** Faróis e lanternas (só de quem está dirigindo). */
  luzes(l: LuzesDosVeiculos): void {
    if (!this.driven) return;
    const on = this.noite();
    l.acende(this.group, this.carroceria.ficha, on ? '#fff1c4' : null, this.braking ? '#ff3a24' : on ? '#8a1408' : null);
  }

  /** Atualiza o desenho e o som (a cada quadro). */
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
    this.group.rotation.set(-this.pitch + rough * 0.012 * Math.sin(now * 31), this.heading, parked ? (this.kind === 'moto' ? 0.09 : 0.14) : twoWheels(this.kind) ? -this.lean() : this.roll + rough * 0.015 * Math.sin(now * 23), 'YXZ');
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

  /** Onde cada veículo está parado (x, y, z e rumo). */
  guarda(): Dados {
    return Object.fromEntries(
      this.list.map((v) => {
        const p = v.position;
        return [v.id, [p.x, p.y, p.z, v.heading]];
      }),
    );
  }

  volta(d: Dados): void {
    for (const v of this.list) {
      v.place(v.position, v.heading); // (parado: só assim dá para descer)
      v.leave();
      const [x, y, z, rumo] = lista(d[v.id]).map((q) => num(q, NaN));
      if (Number.isFinite(x + y + z + rumo)) v.place(new THREE.Vector3(x, y, z), rumo);
    }
  }
}
