import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { PropCtx } from '../interaction/props';
import type { EngineSound } from '../core/Audio';
import { GRUPO_FINO } from '../core/Physics';
import { type Garage, KMH } from './Vehicle';
import { Carroceria, LuzesDosVeiculos } from './models';

/**
 * Semáforo do cruzamento da avenida com a Rua do Calçamento e os carros que
 * passam na avenida. Os carros param no vermelho, respeitam o da frente,
 * freiam na lombada e buzinam para quem fica parado na frente deles.
 */
export type Signal = 'verde' | 'amarelo' | 'vermelho';
type Axis = 'avenida' | 'rua';

/** Fases do ciclo (segundos reais). */
const PHASES: { until: number; avenida: Signal; rua: Signal }[] = [
  { until: 20, avenida: 'verde', rua: 'vermelho' },
  { until: 23.5, avenida: 'amarelo', rua: 'vermelho' },
  { until: 25, avenida: 'vermelho', rua: 'vermelho' },
  { until: 39, avenida: 'vermelho', rua: 'verde' },
  { until: 42, avenida: 'vermelho', rua: 'amarelo' },
  { until: 43.5, avenida: 'vermelho', rua: 'vermelho' },
];
const CYCLE = PHASES[PHASES.length - 1].until;

/** Uma "boca" do cruzamento: direção de quem chega e linha de parada. */
interface Approach {
  axis: Axis;
  /** Direção de quem chega (x, z). */
  dir: [number, number];
  /** Posição da linha de parada ao longo de `dir` (produto escalar). */
  line: number;
  /** Está na faixa desta boca? */
  lane: (x: number, z: number) => boolean;
}

export const APPROACHES: Approach[] = [
  // indo para leste (pista sul da avenida): para antes da faixa de pedestre
  { axis: 'avenida', dir: [1, 0], line: -9.6, lane: (_x, z) => z > 0 && z < 6.2 },
  // indo para oeste (pista norte)
  { axis: 'avenida', dir: [-1, 0], line: -6.2, lane: (_x, z) => z < 0 && z > -6.2 },
  // subindo a Rua do Calçamento para a avenida
  { axis: 'rua', dir: [0, -1], line: -7.4, lane: (x, z) => Math.abs(x) < 4.2 && z > 5 },
];

const along = (a: Approach, x: number, z: number) => x * a.dir[0] + z * a.dir[1];

export class TrafficLights {
  t = 0;
  private heads: Axis[] = [];
  /** As lentes de todos os semáforos num desenho só (três por caixa: vermelho, amarelo e verde). */
  private lentes: THREE.InstancedMesh;
  private agora = '';

  constructor(ctx: PropCtx) {
    const b = ctx.b;
    const pole = b.mat('#3b3f44', { metalness: 0.5, roughness: 0.5 });
    const housing = b.mat('#1d1f22');
    const white = b.mat('#f2f2ec');
    const lugares: THREE.Vector3[] = [];
    // poste do lado direito de quem chega, braço por cima da pista
    const place = (axis: Axis, px: number, pz: number, ax: number, az: number, face: [number, number]) => {
      b.cylinder(0.09, 5.4, [px, 2.7, pz], pole);
      const len = Math.hypot(ax - px, az - pz);
      const arm = b.box([0.1, 0.1, len], [(px + ax) / 2, 5.3, (pz + az) / 2], pole, { collide: false });
      arm.rotation.y = Math.atan2(ax - px, az - pz);
      for (const [hx, hy, hz] of [
        [ax, 4.75, az],
        [px + face[0] * 0.2, 2.9, pz + face[1] * 0.2],
      ]) {
        const h = b.box([0.34, 1.0, 0.34], [hx, hy, hz], housing, { collide: false });
        h.rotation.y = Math.atan2(face[0], face[1]);
        for (let i = 0; i < 3; i++) lugares.push(new THREE.Vector3(hx + face[0] * 0.15, hy + 0.3 - i * 0.3, hz + face[1] * 0.15));
        this.heads.push(axis);
      }
    };
    place('avenida', -10.2, 7.7, -10.2, 2.6, [-1, 0]);
    place('avenida', 6.8, -7.7, 6.8, -2.6, [1, 0]);
    place('rua', 5.3, 7.9, 1.4, 7.9, [0, 1]);
    // linhas de parada
    b.box([0.35, 0.012, 5.8], [-9.8, 0.023, 3.1], white, { collide: false, shadow: false });
    b.box([0.35, 0.012, 5.8], [6.4, 0.023, -3.1], white, { collide: false, shadow: false });
    b.box([3.8, 0.012, 0.35], [2.0, 0.023, 7.6], white, { collide: false, shadow: false });
    this.lentes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 10, 7), new THREE.MeshBasicMaterial(), lugares.length);
    this.lentes.name = 'lentes dos semáforos';
    lugares.forEach((q, i) => this.lentes.setMatrixAt(i, new THREE.Matrix4().setPosition(q)));
    b.scene.add(this.lentes);
    this.pinta();
  }

  private pinta(): void {
    const cor = new THREE.Color();
    this.heads.forEach((axis, i) => {
      const s = this.signal(axis);
      this.lentes.setColorAt(i * 3, cor.set(s === 'vermelho' ? '#ff3a26' : '#2e0a0a'));
      this.lentes.setColorAt(i * 3 + 1, cor.set(s === 'amarelo' ? '#ffb81a' : '#2e2408'));
      this.lentes.setColorAt(i * 3 + 2, cor.set(s === 'verde' ? '#3dff78' : '#08240e'));
    });
    this.lentes.instanceColor!.needsUpdate = true;
  }

  signal(axis: Axis): Signal {
    const t = this.t % CYCLE;
    const ph = PHASES.find((p) => t < p.until) ?? PHASES[0];
    return ph[axis];
  }

  update(dt: number): void {
    this.t += dt;
    const agora = this.signal('avenida') + this.signal('rua');
    if (agora === this.agora) return;
    this.agora = agora;
    this.pinta();
  }
}

// ------------------------------------------------------------------ carros da avenida

const LANES = [
  { z: 1.6, dir: 1 },
  { z: -1.6, dir: -1 },
];
const X_END = 104;
const BUMPS = [-30, 30];
const COLORS = ['#e8e3d6', '#2a5aa8', '#3b7a3a', '#8c8c8c', '#d8b23a', '#6b1f2a'];
const HALF_LEN = 1.95;

class TrafficCar {
  readonly group = new THREE.Group();
  readonly carroceria: Carroceria;
  body: RAPIER.RigidBody;
  speed = 0;
  cruise: number;
  blockedBy = 0;
  honkCool = 0;
  engine: EngineSound;

  constructor(
    ctx: PropCtx,
    public lane: (typeof LANES)[number],
    public x: number,
    color: string,
  ) {
    this.carroceria = new Carroceria(this.group, 'carro_popular', color);
    ctx.b.scene.add(this.group);
    const physics = ctx.b.physics;
    const R = physics.R;
    const h = this.heading;
    this.body = physics.world.createRigidBody(
      R.RigidBodyDesc.kinematicPositionBased()
        .setTranslation(x, 0.62, lane.z)
        .setRotation({ x: 0, y: Math.sin(h / 2), z: 0, w: Math.cos(h / 2) }),
    );
    physics.world.createCollider(R.ColliderDesc.cuboid(0.8, 0.6, HALF_LEN).setCollisionGroups(GRUPO_FINO), this.body);
    this.cruise = 9 + Math.random() * 3.5;
    this.speed = this.cruise;
    this.engine = ctx.audio.engine(0.12, 24, 44 + Math.random() * 10);
    this.engine.on = true;
  }

  get heading(): number {
    return this.lane.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
  }
  /** Progresso ao longo da faixa. */
  get s(): number {
    return this.x * this.lane.dir;
  }
}

/** O que dá para atropelar/bater: posição e meio comprimento. */
export interface Obstacle {
  x: number;
  z: number;
  half: number;
  width: number;
  player: boolean;
}

export class Traffic {
  readonly lights: TrafficLights;
  private luzes: LuzesDosVeiculos;
  readonly cars: TrafficCar[] = [];
  /** Avanços de sinal vermelho do jogador (para a polícia, mais tarde). */
  redRuns = 0;
  /** Vezes que o jogador parou no vermelho e esperou abrir. */
  stops = 0;
  private prev = new Map<object, { x: number; z: number }>();
  private waiting: Approach | null = null;
  private hintCool = 0;

  constructor(
    private ctx: PropCtx,
    private garage: Garage,
  ) {
    this.lights = new TrafficLights(ctx);
    this.luzes = new LuzesDosVeiculos(ctx.b.scene);
    let k = 0;
    for (const lane of LANES) {
      for (let i = 0; i < 3; i++) {
        const x = (-80 + i * 62 + (lane.dir < 0 ? 25 : 0)) * lane.dir;
        this.cars.push(new TrafficCar(ctx, lane, x, COLORS[k++ % COLORS.length]));
      }
    }
  }

  signalFor(a: Approach): Signal {
    return this.lights.signal(a.axis);
  }

  /** Jogador e veículos dele (parados ou andando). */
  private obstacles(): Obstacle[] {
    const out: Obstacle[] = [];
    const pl = this.ctx.player;
    for (const v of this.garage.list) {
      const p = v.position;
      const eastWest = Math.abs(Math.sin(v.heading)) > 0.7;
      const [hw, , hl] = v.spec.half;
      out.push({ x: p.x, z: p.z, half: eastWest ? hl : hw, width: eastWest ? hw : hl, player: v.driven });
    }
    // (voando lá em cima ninguém precisa parar)
    if (!this.garage.driving && !(pl.flying && pl.altitude() > 3)) {
      const f = pl.feet();
      out.push({ x: f.x, z: f.z, half: 0.4, width: 0.4, player: true });
    }
    return out;
  }

  update(dt: number): void {
    this.lights.update(dt);
    const obs = this.obstacles();
    const night = this.ctx.clock.hour < 5.6 || this.ctx.clock.hour > 17.7;
    this.luzes.comeca();
    for (const v of this.garage.list) v.luzes(this.luzes);
    for (const c of this.cars) {
      const s = c.s;
      let gap = Infinity;
      let byPlayer = false;
      // carro da frente na mesma faixa
      for (const o of this.cars) {
        if (o === c || o.lane !== c.lane) continue;
        const ds = o.s - s;
        if (ds > 0 && ds - 2 * HALF_LEN < gap) gap = ds - 2 * HALF_LEN;
      }
      // jogador (a pé ou de veículo) na faixa
      for (const o of obs) {
        if (Math.abs(o.z - c.lane.z) > 0.9 + o.width) continue;
        const ds = o.x * c.lane.dir - s;
        if (ds <= -HALF_LEN) continue;
        const g = ds - HALF_LEN - o.half - 0.8;
        if (g < gap) {
          gap = g;
          byPlayer = o.player;
        }
      }
      // semáforo
      const ap = APPROACHES.find((a) => a.dir[0] === c.lane.dir && a.dir[1] === 0)!;
      const sig = this.signalFor(ap);
      if (sig !== 'verde') {
        const dist = ap.line - (along(ap, c.x, c.lane.z) + HALF_LEN) - 0.3;
        // no amarelo, se já não dá para parar, passa
        const canStop = dist > (c.speed * c.speed) / (2 * 7);
        if (dist > -0.5 && (sig === 'vermelho' || canStop) && dist < gap) {
          gap = Math.max(0, dist);
          byPlayer = false;
        }
      }
      // lombada
      let limit = c.cruise;
      for (const bx of BUMPS) {
        const ds = bx * c.lane.dir - s;
        if (ds > -HALF_LEN && ds < 12) limit = Math.min(limit, 3.2 + Math.max(0, ds - 2) * 0.5);
      }
      const vAllowed = gap <= 0 ? 0 : Math.sqrt(2 * 6 * Math.max(0, gap - 0.3));
      const target = Math.min(limit, vAllowed);
      if (gap <= 0) c.speed = 0;
      else c.speed += THREE.MathUtils.clamp(target - c.speed, -9 * dt, 2.4 * dt);
      if (c.speed < 0.02) c.speed = 0;
      c.x += c.lane.dir * c.speed * dt;
      // buzina para quem atrapalha
      c.honkCool = Math.max(0, c.honkCool - dt);
      if (byPlayer && c.speed < 0.5 && gap < 6) c.blockedBy += dt;
      else c.blockedBy = 0;
      if (c.blockedBy > 2.5 && c.honkCool <= 0) {
        this.ctx.audio.oneShot('horn2', new THREE.Vector3(c.x, 1, c.lane.z));
        c.honkCool = 5;
        if (!this.garage.driving) this.ctx.hud.toast('Motorista: "Sai do meio da pista, macho!"', 2.5);
      }
      // fim da avenida: volta do outro lado (se a entrada estiver livre)
      if (c.s > X_END) {
        const start = -X_END * c.lane.dir;
        const free = this.cars.every((o) => o === c || o.lane !== c.lane || Math.abs(o.x - start) > 14);
        if (free) {
          c.x = start;
          c.cruise = 9 + Math.random() * 3.5;
        } else c.speed = 0;
      }
      // pulinho na lombada
      let y = 0;
      for (const bx of BUMPS) y = Math.max(y, 0.12 * Math.max(0, 1 - Math.abs(c.x - bx) / 0.9));
      c.body.setNextKinematicTranslation({ x: c.x, y: 0.62 + y, z: c.lane.z });
      c.group.position.set(c.x, y, c.lane.z);
      c.group.rotation.y = c.heading;
      this.luzes.acende(c.group, c.carroceria.ficha, night ? '#fff1c4' : null, c.speed < target - 0.2 || c.speed === 0 ? '#ff3a24' : night ? '#8a1408' : null);
      c.engine.pos.set(c.x, 0.6, c.lane.z);
      c.engine.rpm = Math.min(1, c.speed / 12);
    }
    this.luzes.termina();
    this.watchPlayer(dt);
  }

  /** Infrações e avisos do jogador no cruzamento. */
  private watchPlayer(dt: number): void {
    const v = this.garage.driving;
    this.hintCool = Math.max(0, this.hintCool - dt);
    if (!v) {
      this.waiting = null;
      return;
    }
    const p = v.position;
    const prev = this.prev.get(v) ?? { x: p.x, z: p.z };
    this.prev.set(v, { x: p.x, z: p.z });
    const f = v.forward();
    for (const a of APPROACHES) {
      if (!a.lane(p.x, p.z)) continue;
      if (f.x * a.dir[0] + f.z * a.dir[1] < 0.5) continue;
      const before = along(a, prev.x, prev.z);
      const now = along(a, p.x, p.z);
      const sig = this.signalFor(a);
      // (um pulo grande não é direção: o carro foi rebocado ou o jogo voltou de onde parou)
      if (before < a.line && now >= a.line && now - before < 5) {
        if (sig === 'vermelho') {
          this.redRuns++;
          this.ctx.hud.toast(`Avançou o sinal vermelho! (${this.redRuns}ª vez) Quando tiver guarda na rua, isso dá multa.`, 4);
        } else if (sig === 'amarelo') this.ctx.hud.toast('Passou no amarelo... na marra.', 2.5);
        if (this.waiting === a) this.waiting = null;
      }
      const dist = a.line - now;
      if (sig === 'vermelho' && dist > 0 && dist < 9 && Math.abs(v.speed) < 0.4 && this.waiting !== a) {
        this.waiting = a;
        this.ctx.hud.toast('Parou no sinal vermelho. Espere abrir.', 2.5);
      }
      if (this.waiting === a && sig === 'verde') {
        this.waiting = null;
        this.stops++;
        this.ctx.hud.toast('Abriu o sinal! Pode seguir.', 2.5);
      }
    }
  }

  /** O sinal à frente do jogador (cor e distância, para o HUD), ou null. */
  ahead(): { cor: string; texto: string } | null {
    const v = this.garage.driving;
    if (!v) return null;
    const p = v.position;
    const f = v.forward();
    for (const a of APPROACHES) {
      if (!a.lane(p.x, p.z) || f.x * a.dir[0] + f.z * a.dir[1] < 0.5) continue;
      const dist = a.line - along(a, p.x, p.z);
      if (dist < -1 || dist > 35) continue;
      const sig = this.signalFor(a);
      return { cor: sig, texto: `${Math.max(0, Math.round(dist))} m` };
    }
    return null;
  }

  /** Velocidades (km/h) dos carros, para testes. */
  speeds(): number[] {
    return this.cars.map((c) => Math.round(c.speed * KMH));
  }
}
