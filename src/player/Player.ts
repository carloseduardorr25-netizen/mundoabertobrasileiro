import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { Physics } from '../core/Physics';
import type { Input } from '../core/Input';
import type { CenaDoCorpo } from '../vehicles/embarque';
import { isTouchDevice } from '../ui/TouchControls';
import { CharacterModel, OUTFITS, SENTADO, type Apoio } from './CharacterModel';
import { carrega } from './real/Real';
import { groundHeight, alturaVista } from '../world/Terrain';

const WALK_SPEED = 2.4; // m/s
const RUN_SPEED = 6.0;
const JUMP_SPEED = 5.2;
const GRAVITY = -18;
const TURN_RATE = 12; // quão rápido o corpo vira para a direção do movimento

/** Voo (para ver o mapa): teto acima do chão e velocidades, que crescem com a altura. */
const FLY_CEILING = 200;
const FLY_MIN = 0.4;
const flySpeed = (alt: number) => THREE.MathUtils.clamp(10 + 0.5 * alt, 10, 80);
const climbSpeed = (alt: number) => 6 + 0.25 * alt;

const HALF_HEIGHT = 0.55; // metade do cilindro da cápsula
const RADIUS = 0.32;
/** Folga que o controlador guarda entre a cápsula e o mundo (m). */
const FOLGA = 0.02;
/** Descendo até isto, o pé acompanha o chão em vez de cair (m). */
const DEGRAU = 0.4;
/** Degrau que ele sobe andando (m). */
const SOBE = 0.36;
/** Chão em que dá para ficar em pé: até 50 graus. */
const CHAO_DE_PE = Math.cos((50 * Math.PI) / 180);
const SEM_GIRO = { x: 0, y: 0, z: 0, w: 1 };
const PARA_BAIXO = { x: 0, y: -1, z: 0 };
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
  /** No veículo o corpo acompanha a carroceria (ladeira e curva): lugar do assento nela, pés e mãos. */
  veiculo?: { corpo: THREE.Object3D; assento: THREE.Vector3; apoio: () => Apoio };
  /** Cena em andamento (entrar, sair, abrir uma tampa): é ela que põe o corpo no lugar. */
  cena?: () => CenaDoCorpo | null;
}

/** Montado num cavalo: quem anda é ele. */
export interface Montaria {
  /** Velocidades a passo e a galope (m/s) e quanto vira por segundo (rad). */
  anda: number;
  corre: number;
  vira: number;
  /** Do meio até a ponta do focinho (m): para antes de encostar na parede. */
  frente: number;
  /** Põe o corpo na sela (`root` chega com os pés no chão). */
  poe(root: THREE.Object3D, modelo: THREE.Object3D, look: CharacterModel, dt: number): void;
}

/**
 * Personagem do jogador: cápsula com controlador cinemático do Rapier
 * (sobe degraus de até 35 cm, gruda no chão ao descer, não escala paredes)
 * e o corpo que aparece (CharacterModel).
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
  montaria: Montaria | null = null;

  private vy = 0;
  /** Onde o corpo estava antes do último passo (o desenho fica entre os dois). */
  private antes = new THREE.Vector3();
  /** Relógio das poses (s). */
  private t = 0;
  grounded = false;
  speed = 0;
  /** Fraqueza (fome, sede, sono) deixa mais lento. */
  speedMul = 1;
  /** Correndo: o fôlego e o peso do corpo mudam a velocidade. */
  corridaMul = 1;
  running = false;
  /** Direção para onde o corpo olha (rad). */
  facing = 0;
  /** Voando (sem gravidade e atravessando tudo). */
  flying = false;
  /** Descendo sozinho para pousar. */
  landing = false;
  /** Pode pousar aqui? (água funda não). Sem resposta, pousa em qualquer lugar. */
  canLand: ((x: number, z: number) => boolean) | null = null;
  /** Avisado quando o pouso é cancelado: água funda ou nenhum lugar livre por perto. */
  onLandRefused: ((why: 'agua' | 'lugar') => void) | null = null;
  private flyV = new THREE.Vector3();
  private tilt = 0;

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

    this.controller = world.createCharacterController(FOLGA);
    this.controller.enableAutostep(SOBE, 0.15, false);
    this.controller.enableSnapToGround(DEGRAU);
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
    this.look = new CharacterModel({ skin: '#b07a52', hair: '#1f140c', outfit: OUTFITS[0], barba: 'cavanhaque', risco: true, fino: 1 }, isTouchDevice() ? 3 : 4);
    this.model.add(this.look.group);
  }

  /** Aparência (para trocar de roupa). */
  look!: CharacterModel;
  private querNovo = false;
  /** Troca entre o corpo de sempre e o do teste, guardado para depois (nenhum botão liga; os arquivos dele só chegam se alguém pedir). */
  corpoNovo(sim: boolean): void {
    if (sim === this.querNovo) return;
    this.querNovo = sim;
    if (!sim) return this.look.poeReal(null);
    carrega().then((p) => this.querNovo && this.look.poeReal(p), () => (this.querNovo = false));
  }

  /**
   * Um passo de física. `camYaw` é o giro da câmera: frente = para onde a
   * câmera olha.
   */
  update(dt: number, input: Input, camYaw: number): void {
    this.antes.copy(this.body.translation());
    const mv = input.move();
    if (this.flying) {
      this.flyStep(dt, input, camYaw);
      return;
    }
    if (this.anchor) {
      // qualquer movimento ou pulo faz levantar
      if (!this.anchor.locked && (Math.hypot(mv.x, mv.y) > 0.3 || input.justPressed('Space'))) this.standUp();
      return;
    }
    const { montaria } = this;
    const fwd = mv.y;
    const side = mv.x;
    const amount = Math.min(1, Math.hypot(fwd, side));
    this.running = mv.run && !this.carregando && !this.apontando && !this.batendo;
    const target = (this.running ? (montaria?.corre ?? RUN_SPEED * this.corridaMul) : (montaria?.anda ?? WALK_SPEED)) * this.speedMul * (this.batendo ? 0.45 : 1) * (amount < 0.95 ? Math.max(0.35, amount) : 1);

    // direção relativa à câmera
    const dir = new THREE.Vector3();
    let freio = 1;
    if (amount > 0.05) {
      const sin = Math.sin(camYaw);
      const cos = Math.cos(camYaw);
      // câmera olha para -z quando yaw = 0
      dir.set(-sin * fwd + cos * side, 0, -cos * fwd - sin * side);
      if (dir.lengthSq() < 1e-4) dir.set(0, 0, 0);
      else dir.normalize();
      const want = Math.atan2(dir.x, dir.z);
      if (!this.apontando && !this.batendo) {
        const diff = Math.atan2(Math.sin(want - this.facing), Math.cos(want - this.facing));
        this.facing += montaria ? THREE.MathUtils.clamp(diff * 6 * dt, -montaria.vira * dt, montaria.vira * dt) : diff * Math.min(1, TURN_RATE * dt);
        // (o cavalo só anda para onde está virado, e devagar na curva fechada)
        if (montaria) dir.set(Math.sin(this.facing), 0, Math.cos(this.facing));
        if (montaria) freio = Math.max(0.12, Math.cos(diff));
      }
      this.virando = false;
    }
    // apontando uma arma: o corpo fica sempre virado para a mira, e anda de lado e de costas
    if (this.apontando) {
      const diff = Math.atan2(Math.sin(camYaw + Math.PI - this.facing), Math.cos(camYaw + Math.PI - this.facing));
      this.facing += diff * Math.min(1, 22 * dt);
    }
    // com a mira ligada e parado: a cabeça acompanha o ponto e, se ele for longe, o corpo vira junto
    let resto = 0;
    if (this.olhar !== null) {
      resto = Math.atan2(Math.sin(camYaw + Math.PI - this.facing), Math.cos(camYaw + Math.PI - this.facing));
      if (amount <= 0.05) {
        if (Math.abs(resto) > 0.6) this.virando = true;
        else if (Math.abs(resto) < 0.06) this.virando = false;
        if (this.virando) this.facing += THREE.MathUtils.clamp(resto * 9, -7, 7) * dt;
      }
    } else this.virando = false;

    // aceleração suave
    if (montaria && this.semPassagem(montaria.frente + this.speed * 0.12)) (freio = 0), (this.speed = Math.min(this.speed, 0.4));
    const desired = dir.lengthSq() > 0 ? target * freio : this.batendo ? this.avanca : 0;
    const accel = montaria ? 1.9 : this.grounded ? 14 : 4;
    this.speed += (desired - this.speed) * Math.min(1, accel * dt);
    if (this.speed < 0.01) this.speed = 0;
    const moveDir = dir.lengthSq() > 0 ? dir : new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing));

    // pulo e gravidade
    if (this.grounded && !montaria && input.isDown('Space')) {
      this.vy = JUMP_SPEED;
      this.grounded = false;
    }
    // no chão ele anda de lado, sem ser empurrado para baixo: empurrando, o controlador do Rapier às
    // vezes "bate" no próprio chão plano e devolve movimento zero (as paredes invisíveis no meio da rua)
    const pisando = this.grounded && this.vy <= 0;
    this.vy += GRAVITY * dt;

    const desiredMove = {
      x: moveDir.x * this.speed * dt,
      y: pisando ? 0 : this.vy * dt,
      z: moveDir.z * this.speed * dt,
    };
    this.controller.computeColliderMovement(this.collider, desiredMove, undefined, undefined, this.vale);
    const m = this.controller.computedMovement();
    if (pisando) {
      const quer = Math.hypot(desiredMove.x, desiredMove.z);
      if (quer > 1e-4 && m.x * desiredMove.x + m.z * desiredMove.z < 0.7 * quer * quer) Object.assign(m, this.passaPorCima(desiredMove, quer));
      // (subindo numa quina o corpo já está apoiado nela)
      const desce = m.y > 0.002 ? 0 : this.ateOChao(m);
      this.grounded = desce !== null;
      m.y += desce ?? this.vy * dt;
    } else this.grounded = this.controller.computedGrounded();
    if (this.grounded && this.vy < 0) this.vy = 0;
    // bateu a cabeça
    if (this.vy > 0 && m.y < desiredMove.y * 0.5) this.vy = 0;

    const p = this.body.translation();
    this.body.setNextKinematicTranslation({ x: p.x + m.x, y: p.y + m.y, z: p.z + m.z });

    // pose: anda, corre, parado ou no ar
    this.t += dt;
    if (montaria) return void (this.noAr = this.grounded ? 0 : this.noAr + dt);
    const horiz = Math.hypot(m.x, m.z) / dt;
    const deCostas = this.apontando && moveDir.x * Math.sin(this.facing) + moveDir.z * Math.cos(this.facing) < -0.3;
    this.noAr = this.grounded ? 0 : this.noAr + dt;
    if (this.noAr > 0.12) this.look.pose('ar', dt, () => this.look.pula());
    else if (horiz > 0.12) this.look.pose('anda', dt, () => this.look.anda(horiz * dt * (deCostas ? -1 : 1), horiz));
    else if (this.virando) this.look.pose('anda', dt, () => this.look.anda(0.6 * dt, 0.6));
    else this.look.pose('parado', dt, () => this.look.idle(this.t));
    // (olhando para trás do ombro a cabeça volta para a frente)
    const lado = this.olhar === null || Math.abs(resto) > 1.9 ? 0 : THREE.MathUtils.clamp(resto, -0.9, 0.9);
    const alto = this.olhar === null ? 0 : THREE.MathUtils.clamp(-this.olhar * 0.75, -0.4, 0.6);
    this.cabeca.x += (alto - this.cabeca.x) * Math.min(1, dt * 10);
    this.cabeca.y += (lado - this.cabeca.y) * Math.min(1, dt * 10);
    if (this.carregando) this.look.carrega();
    this.look.olhaPara(this.cabeca.x, this.cabeca.y);
    this.porCima?.(dt);
  }

  /** A cavalo: tem parede (ou porta baixa) logo na frente? */
  private semPassagem(ate: number): boolean {
    const { R, world } = this.physics;
    const p = this.body.translation();
    const rumo = { x: Math.sin(this.facing), y: 0, z: Math.cos(this.facing) };
    return [-0.05, 1.35].some((y) => !!world.castRay(new R.Ray({ x: p.x, y: p.y + y, z: p.z }, rumo), ate, true, R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, this.collider, undefined, this.vale));
  }

  /** O que segura quem anda (`Physics.deVerdade`), sem contar o próprio corpo. */
  private vale = (c: RAPIER.Collider): boolean => c.handle !== this.collider.handle && Physics.deVerdade(c);

  /**
   * Quanto descer (ou subir um tiquinho) para o pé ficar na folga certa do chão depois de andar `m`:
   * acompanha degrau e ladeira. null = não tem chão perto, ou ele é íngreme demais para ficar em pé.
   */
  private ateOChao(m: { x: number; y: number; z: number }): number | null {
    const p = this.body.translation();
    const de = { x: p.x + m.x, y: p.y + m.y, z: p.z + m.z };
    // (encostado numa parede ou porta, só a cápsula mais fina enxerga o chão)
    for (const menos of [0.005, 0.04, 0.14]) {
      const d = this.chaoAbaixo(de, menos);
      if (d !== null) return d;
    }
    return null;
  }

  /** Quanto falta até o chão embaixo de `de` (já com a folga), sem contar o que só encosta de lado. */
  private chaoAbaixo(de: { x: number; y: number; z: number }, menos: number): number | null {
    const { R, world } = this.physics;
    const { HeightField, TriMesh } = R.ShapeType;
    const fina = new R.Capsule(HALF_HEIGHT + menos, RADIUS - menos);
    const doLado = new Set<number>();
    for (let k = 0; k < 5; k++) {
      const hit = world.castShape({ x: de.x, y: de.y + FOLGA, z: de.z }, SEM_GIRO, PARA_BAIXO, fina, 0, FOLGA * 2 + DEGRAU, true, R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, this.collider, undefined, (c) => !doLado.has(c.handle) && this.vale(c));
      if (!hit) return null;
      if (hit.normal1.y >= CHAO_DE_PE) return FOLGA * 2 - hit.time_of_impact;
      // (coluna, porta ou móvel encostado no corpo; no terreno e nas casas o chão pode ser a mesma peça)
      const tipo = hit.collider.shape.type;
      if (tipo === HeightField || tipo === TriMesh) return null;
      doLado.add(hit.collider.handle);
    }
    return null;
  }

  /**
   * O controlador segurou o passo. Se por cima de um degrau baixo (ou de nada) o corpo passa, ele anda
   * o que queria: meio-fio, quina de calçada e porta encostada não prendem. null = é parede mesmo.
   */
  private passaPorCima(d: { x: number; z: number }, quer: number): { x: number; y: number; z: number } | null {
    const { R, world } = this.physics;
    const p = this.body.translation();
    const rumo = { x: d.x / quer, y: 0, z: d.z / quer };
    const alto = { x: p.x, y: p.y + SOBE + FOLGA, z: p.z };
    const corpo = new R.Capsule(HALF_HEIGHT, RADIUS - 0.005);
    const F = R.QueryFilterFlags.EXCLUDE_SENSORS;
    if (world.castShape(alto, SEM_GIRO, rumo, corpo, 0, quer + 0.15, false, F, undefined, this.collider, undefined, this.vale)) return null;
    // tem chão em que dá para ficar em pé logo depois da quina?
    const pe = p.y - FOOT_OFFSET;
    const longe = RADIUS + 0.12;
    const raio = new R.Ray({ x: p.x + rumo.x * longe, y: pe + SOBE + 0.1, z: p.z + rumo.z * longe }, PARA_BAIXO);
    const chao = world.castRayAndGetNormal(raio, SOBE + 0.1 + DEGRAU, true, F, undefined, this.collider, undefined, this.vale);
    if (!chao || chao.normal.y < CHAO_DE_PE) return null;
    const fina = new R.Capsule(HALF_HEIGHT + 0.005, RADIUS - 0.005);
    const cai = world.castShape({ x: alto.x + d.x, y: alto.y, z: alto.z + d.z }, SEM_GIRO, PARA_BAIXO, fina, 0, SOBE + DEGRAU, true, F, undefined, this.collider, undefined, this.vale);
    if (!cai || cai.time_of_impact === 0) return { x: d.x, y: 0, z: d.z };
    return { x: d.x, y: Math.max(0, SOBE + FOLGA * 2 - cai.time_of_impact), z: d.z };
  }

  /** No meio de um soco: anda devagar e não vira o corpo. */
  batendo = false;
  /** O passo à frente que vai junto com o soco (m/s). */
  avanca = 0;
  /** Apontando uma arma: o corpo acompanha a câmera. */
  apontando = false;
  /** O que as mãos fazem por cima da pose de andar (segurar a arma). */
  porCima: ((dt: number) => void) | null = null;

  /** Mira ligada: a inclinação da câmera (rad); null desligada. */
  olhar: number | null = null;
  private virando = false;
  private cabeca = new THREE.Vector2();

  /** Há quanto tempo está sem chão (um degrau não conta como pulo). */
  private noAr = 0;

  // ------------------------------------------------------------- voo

  /** Começa a voar (de pé, fora de veículo). */
  startFlying(): boolean {
    if (this.anchor) return false;
    this.montaria = null;
    this.flying = true;
    this.landing = false;
    this.vy = 0;
    this.flyV.set(0, 0, 0);
    return true;
  }

  /** Desce sozinho até o chão (o jogador ainda guia para os lados). */
  land(): void {
    if (this.flying) this.landing = true;
  }

  /** Desiste de pousar e continua voando. */
  keepFlying(): void {
    this.landing = false;
  }

  /** Aparece voando sobre um ponto (o mapa manda para lá). */
  flyTo(x: number, z: number, height = 60): void {
    if (!this.flying && !this.startFlying()) return;
    this.landing = false;
    this.flyV.set(0, 0, 0);
    this.teleport(new THREE.Vector3(x, groundHeight(x, z) + height + FOOT_OFFSET, z));
  }

  /** Altura dos pés acima do chão. */
  altitude(): number {
    const p = this.body.translation();
    return p.y - FOOT_OFFSET - groundHeight(p.x, p.z);
  }

  private flyStep(dt: number, input: Input, camYaw: number): void {
    const mv = input.move();
    const p = this.body.translation();
    const alt = Math.max(0, p.y - FOOT_OFFSET - groundHeight(p.x, p.z));
    const amount = Math.min(1, Math.hypot(mv.x, mv.y));
    const dir = new THREE.Vector3();
    if (amount > 0.05) {
      const sin = Math.sin(camYaw);
      const cos = Math.cos(camYaw);
      dir.set(-sin * mv.y + cos * mv.x, 0, -cos * mv.y - sin * mv.x).normalize();
      let diff = Math.atan2(dir.x, dir.z) - this.facing;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      this.facing += diff * Math.min(1, TURN_RATE * 0.5 * dt);
    }
    // subir durante o pouso desiste de pousar
    if (this.landing && input.isDown('Space')) this.landing = false;
    let up = (input.isDown('Space') ? 1 : 0) - (input.isDown('ShiftLeft') || input.isDown('ShiftRight') || input.isDown('FlyDown') ? 1 : 0);
    if (this.landing) up = -1.6;
    const want = dir.multiplyScalar(flySpeed(alt) * amount);
    want.y = up * climbSpeed(alt);
    this.flyV.lerp(want, Math.min(1, dt * 3.5));

    const nx = p.x + this.flyV.x * dt;
    const nz = p.z + this.flyV.z * dt;
    const g = groundHeight(nx, nz);
    let feet = p.y - FOOT_OFFSET + this.flyV.y * dt;
    feet = Math.min(feet, g + FLY_CEILING);
    // pousa no primeiro chão de verdade embaixo (laje, calçada, carro ou o terreno)
    const floor = this.landing ? (this.surfaceBelow(nx, feet, nz) ?? g) : g;
    if (this.landing && feet <= floor + 0.6) {
      const water = !!this.canLand && !this.canLand(nx, nz);
      if (!water && this.finishLanding(nx, floor, nz, feet)) return;
      this.landing = false;
      this.flyV.y = 0;
      this.onLandRefused?.(water ? 'agua' : 'lugar');
      feet = Math.max(feet, floor + 1.5);
    }
    if (feet < g + FLY_MIN) {
      feet = g + FLY_MIN;
      if (this.flyV.y < 0) this.flyV.y = 0;
    }
    this.body.setNextKinematicTranslation({ x: nx, y: feet + FOOT_OFFSET, z: nz });

    // pose: deitado para a frente quando vai rápido (como herói de gibi), parado no ar quando não
    const hs = Math.hypot(this.flyV.x, this.flyV.z);
    this.speed = hs;
    const f = Math.min(1, hs / 25);
    this.tilt += (f * 1.25 - this.tilt) * Math.min(1, dt * 4);
    this.t += dt;
    this.look.pose('voo', dt, () => this.look.voa(f, this.t * 4));
  }

  /**
   * Altura da primeira superfície sólida e larga logo abaixo dos pés (até 3 m), ou null. Em cima
   * de poste ou tronco de árvore não dá para ficar: só vale se o chão continua em volta dos pés.
   */
  private surfaceBelow(x: number, feet: number, z: number): number | null {
    const P = this.physics;
    const top = feet + 1.0;
    const cast = (px: number, pz: number) => {
      const ray = new P.R.Ray({ x: px, y: top, z: pz }, { x: 0, y: -1, z: 0 });
      const hit = P.world.castRay(ray, 3, true, P.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, this.collider);
      return hit ? top - hit.timeOfImpact : null;
    };
    const y = cast(x, z);
    if (y === null) return null;
    let around = 0;
    for (const [dx, dz] of [[0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]]) {
      const h = cast(x + dx, z + dz);
      if (h !== null && Math.abs(h - y) < 0.35) around++;
    }
    return around >= 3 ? y : null;
  }

  /** Chegou no chão: acha um lugar livre (pode ter pousado dentro de uma parede). */
  /**
   * Chegou no chão: acha um lugar livre (pode ter descido num tronco, numa parede ou num piso
   * mais alto que o terreno, como a praça). Devolve false se não achar nada por perto.
   */
  private finishLanding(x: number, floor: number, z: number, feet: number): boolean {
    const at = (px: number, pz: number) => new THREE.Vector3(px, this.surfaceBelow(px, feet, pz) ?? groundHeight(px, pz), pz);
    let spot: THREE.Vector3 | null = new THREE.Vector3(x, floor, z);
    if (!this.fits(spot)) {
      spot = null;
      search: for (const r of [0, 0.8, 1.5, 2.5, 4, 6, 9]) {
        for (let k = 0; k < (r ? 16 : 1); k++) {
          const a = (k / 16) * Math.PI * 2;
          const c = at(x + Math.sin(a) * r, z + Math.cos(a) * r);
          if (this.fits(c)) {
            spot = c;
            break search;
          }
        }
      }
    }
    if (!spot) return false;
    this.endFlight();
    this.teleport(spot.clone().add(new THREE.Vector3(0, FOOT_OFFSET + 0.05, 0)));
    this.root.position.copy(spot);
    return true;
  }

  /** Volta ao normal na hora (sem descer). */
  endFlight(): void {
    this.flying = false;
    this.landing = false;
    this.flyV.set(0, 0, 0);
    this.tilt = 0;
    this.speed = 0;
    this.vy = 0;
    this.model.position.set(0, 0, 0);
    this.model.rotation.set(0, this.facing, 0);
  }

  /** Copia a posição da física para o boneco. */
  syncVisual(alpha: number): void {
    if (this.anchor) {
      this.poseVisual(this.anchor);
      return;
    }
    const p = this.naTela();
    if (this.flying) {
      this.root.position.set(p.x, p.y - FOOT_OFFSET, p.z);
      // inclina em volta da cintura, não dos pés
      const c = 0.9;
      const t = this.tilt;
      this.model.rotation.set(t, this.facing, 0);
      this.model.position.set(-Math.sin(this.facing) * c * Math.sin(t), c * (1 - Math.cos(t)), -Math.cos(this.facing) * c * Math.sin(t));
      return;
    }
    const target = new THREE.Vector3(p.x, p.y - FOOT_OFFSET, p.z);
    // o pé fica em cima do chão desenhado (o da física é um pouco mais baixo na pista)
    if (this.noAr < 0.12) {
      const g = alturaVista(p.x, p.z, target.y + 0.12);
      if (Math.abs(target.y - g) < 0.08) target.y = g + 0.003;
    }
    // suaviza a subida de degraus
    if (alpha < 1 && !this.montaria && Math.abs(this.root.position.y - target.y) < 0.5) {
      target.y = THREE.MathUtils.lerp(this.root.position.y, target.y, alpha);
    }
    this.root.position.copy(target);
    this.model.rotation.set(0, this.facing, 0);
    if (this.montaria) {
      this.pisa.copy(target);
      this.montaria.poe(this.root, this.model, this.look, 1 / 60);
    }
  }

  /** A cavalo: o chão embaixo dele. */
  private pisa = new THREE.Vector3();

  /** Onde o corpo aparece neste quadro: entre o passo anterior e o de agora. */
  private naTela(): THREE.Vector3 {
    const p = this.position;
    return this.antes.distanceToSquared(p) > 4 ? p : p.lerpVectors(this.antes, p, this.physics.entre);
  }

  private poseVisual(a: PoseAnchor): void {
    const sway = a.sway ? a.sway() : new THREE.Vector3();
    const dt = 1 / 60;
    const cena = a.cena?.();
    if (cena) {
      cena.poe(this.root, this.model, this.look, dt);
    } else if (a.veiculo) {
      const { corpo, assento, apoio } = a.veiculo;
      const p = this.root.position.copy(assento);
      p.y -= SENTADO;
      p.applyQuaternion(corpo.quaternion).add(corpo.position);
      this.model.quaternion.copy(corpo.quaternion);
      this.look.pose('monta', dt, () => this.look.monta(apoio()));
    } else if (a.kind === 'sit') {
      // na cadeira, encosta nas costas do assento
      const back = new THREE.Vector3(Math.sin(a.yaw), 0, Math.cos(a.yaw)).multiplyScalar(-0.1);
      this.root.position.set(a.pos.x + back.x, a.pos.y - SENTADO, a.pos.z + back.z).add(sway);
      this.model.rotation.set(0, a.yaw, 0);
      this.look.pose('senta', dt, () => this.look.senta());
    } else {
      const head = new THREE.Vector3(-Math.sin(a.yaw), 0, -Math.cos(a.yaw));
      this.root.position.copy(a.pos).addScaledVector(head, -0.95).add(sway);
      this.root.position.y = a.pos.y + 0.13 + sway.y;
      this.model.rotation.set(-Math.PI / 2, a.yaw, 0);
      this.look.pose('deita', dt, () => this.look.deita());
    }
  }

  /** Senta ou deita. */
  takePose(a: PoseAnchor): void {
    if (this.flying) this.endFlight();
    if (this.anchor) this.standUp();
    this.montaria = null;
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
        if (!this.vale(c)) return true;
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
    const hit = P.world.castRay(ray, len + RADIUS, true, P.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, this.collider, undefined, this.vale);
    return !hit;
  }

  /** Com uma caixa nos braços: anda, mas não corre. */
  carregando = false;
  /** Dentro de um serviço (que fica embaixo da rua): o chão da cidade não conta. */
  noInterior = false;
  private chao(x: number, z: number): number {
    return this.noInterior ? -Infinity : groundHeight(x, z);
  }

  /**
   * Onde levantar: a saída prevista se couber; senão o ponto livre mais
   * perto em volta do assento (evita nascer dentro da parede).
   */
  private safeExit(a: PoseAnchor): THREE.Vector3 {
    const ok = (p: THREE.Vector3) => this.fits(p) && this.clearPath(a.pos, p);
    // (no morro, o chão do lado pode ser mais alto que o do veículo)
    a.exit.y = Math.max(a.exit.y, this.chao(a.exit.x, a.exit.z));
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
        const p = new THREE.Vector3(px, Math.max(a.exit.y, this.chao(px, pz)), pz);
        if (ok(p)) return p;
      }
    }
    return a.exit;
  }

  /** Entrando, saindo ou mexendo num veículo? */
  get emCena(): boolean {
    return !!this.anchor?.cena?.();
  }

  /** Ponto que a câmera acompanha. */
  cameraTarget(): THREE.Vector3 {
    const cena = this.anchor?.cena?.();
    if (cena) return cena.mira();
    if (this.anchor) {
      return this.anchor.pos.clone().add(new THREE.Vector3(0, this.anchor.kind === 'sit' ? 0.55 : 0.4, 0));
    }
    return this.root.position.clone().add(new THREE.Vector3(0, 1.1, 0));
  }

  /** Pés do personagem (para o sistema de interação). */
  feet(): THREE.Vector3 {
    if (this.anchor) return this.anchor.pos.clone().setY(this.anchor.pos.y - 0.45);
    if (this.montaria) return this.pisa.clone();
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
    this.antes.copy(v);
    this.vy = 0;
  }
}
