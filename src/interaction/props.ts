import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { Builder } from '../world/Builder';
import type { Interactions, Action } from './Interaction';
import type { Player, PoseAnchor } from '../player/Player';
import type { AudioManager } from '../core/Audio';
import type { Hud } from '../ui/Hud';
import type { GameClock } from '../core/GameClock';
import { inteiro, type Salvo } from '../core/Salvo';
import type { Outfit } from '../player/CharacterModel';
import type { Wallet } from '../economy/Wallet';
import type { Needs } from '../economy/Needs';
import type { PowerMeter } from '../economy/Household';
import { juntaObjeto } from '../world/bake';
import { LuzDeDentro } from '../world/city/luz';

/** Tudo que um objeto usável precisa para funcionar. */
export interface PropCtx {
  b: Builder;
  ix: Interactions;
  player: Player;
  audio: AudioManager;
  hud: Hud;
  clock: GameClock;
  wallet: Wallet;
  /** Hora de acordar quando dorme à noite (com emprego cedo, 5h). */
  wakeHour?: () => number;
  needs?: Needs;
  /** Medidor de luz da casa (conta de luz e corte). */
  meter?: PowerMeter;
  /** Abre a sacola (para comer sentado à mesa). */
  openBag?: () => void;
  /** Onde cada objeto que muda registra o que guardar no jogo salvo. */
  salvo: Salvo;
}

/** Tem energia elétrica aqui? Se não, avisa. */
export function hasPower(ctx: PropCtx, pos: THREE.Vector3): boolean {
  if (!ctx.meter || ctx.meter.powered(pos)) return true;
  ctx.hud.toast('Sem luz! A companhia cortou a energia. Pague a conta com a Dona Socorro.');
  ctx.audio.oneShot('click', pos);
  return false;
}

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ------------------------------------------------------------------ luz

/** Luz de um cômodo: lâmpada fluorescente no teto. */
export class RoomLight {
  on = false;
  private light: LuzDeDentro;
  private lampMat: THREE.MeshStandardMaterial;

  constructor(
    private ctx: PropCtx,
    private pos: THREE.Vector3,
    color = '#f4f7ff',
    rotY = 0,
  ) {
    ctx.meter?.add(40, pos, () => this.on, () => this.set(false));
    this.lampMat = new THREE.MeshStandardMaterial({ color: '#dfe3e6', emissive: '#000000', roughness: 0.4 });
    const tube = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.06, 0.1), this.lampMat);
    tube.position.copy(pos);
    tube.rotation.y = rotY;
    ctx.b.scene.add(tube);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.04, 0.16), ctx.b.mat('#f1f1ec'));
    base.position.copy(pos).add(v(0, 0.04, 0));
    base.rotation.y = rotY;
    ctx.b.fixa(base);
    this.light = new LuzDeDentro(color, 0, 10, 1.3);
    this.light.position.copy(pos).add(v(0, -0.25, 0));
  }

  set(on: boolean): void {
    if (on && this.ctx.meter && !this.ctx.meter.powered(this.pos)) on = false;
    this.on = on;
    this.light.intensity = on ? 14 : 0;
    this.lampMat.emissive.set(on ? '#f4f7ff' : '#000000');
    this.lampMat.emissiveIntensity = on ? 1.6 : 0;
  }
}

/** Interruptor na parede. `normalYaw`: para onde a face do interruptor aponta. */
export function lightSwitch(ctx: PropCtx, pos: THREE.Vector3, normalYaw: number, light: RoomLight, room: string): void {
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.02), ctx.b.mat('#f3f0e6'));
  plate.position.copy(pos);
  plate.rotation.y = normalYaw;
  ctx.b.fixa(plate);
  const key = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.02), ctx.b.mat('#d8d3c4'));
  key.position.copy(pos).add(v(Math.sin(normalYaw) * 0.015, 0, Math.cos(normalYaw) * 0.015));
  key.rotation.y = normalYaw;
  ctx.b.scene.add(key);
  const point = pos.clone().add(v(Math.sin(normalYaw) * 0.25, -1.1, Math.cos(normalYaw) * 0.25));
  point.y = pos.y; // altura do interruptor (para a checagem de visão)
  ctx.ix.add({
    name: `Interruptor (${room})`,
    pos: point,
    radius: 1.2,
    actions: () => [
      {
        label: light.on ? 'Apagar a luz' : 'Acender a luz',
        run: () => {
          if (!light.on && !hasPower(ctx, pos)) return;
          light.set(!light.on);
          key.rotation.x = light.on ? -0.35 : 0.35;
          ctx.audio.oneShot('click', pos);
        },
      },
    ],
  });
  key.rotation.x = 0.35;
}

// ------------------------------------------------------------------ sentar / deitar

/** Lugar para sentar. Devolve o objeto registrado (para adicionar ações). */
export function seat(
  ctx: PropCtx,
  name: string,
  pos: THREE.Vector3,
  yaw: number,
  extra: () => Action[] = () => [],
  verb = 'Sentar',
  exitDist = 0.65,
): void {
  const exit = pos.clone().add(v(Math.sin(yaw) * exitDist, -0.45, Math.cos(yaw) * exitDist));
  exit.y = pos.y - 0.42;
  const it = ctx.ix.add({
    name,
    pos,
    radius: 1.1,
    actions: () => {
      const seated = ctx.player.anchor?.pos === pos;
      if (!seated) return [{ label: verb, run: () => sitDown() }];
      // as ações do assento vêm primeiro; andar também faz levantar
      return [...extra(), { label: 'Levantar', run: () => ctx.player.standUp() }].slice(0, 2);
    },
  });
  const sitDown = () => {
    const a: PoseAnchor = {
      kind: 'sit',
      pos,
      yaw,
      exit,
      onExit: () => {
        ctx.ix.locked = null;
      },
    };
    ctx.player.takePose(a);
    ctx.ix.locked = it;
  };
}

/** Cama ou rede: deitar e dormir. */
export function bedLike(
  ctx: PropCtx,
  name: string,
  surface: THREE.Vector3,
  yaw: number,
  exit: THREE.Vector3,
  sway?: () => THREE.Vector3,
  onLie?: (lying: boolean) => void,
): void {
  const it = ctx.ix.add({
    name,
    pos: surface,
    radius: 1.6,
    actions: () => {
      const lying = ctx.player.anchor?.pos === surface;
      if (!lying) {
        return [
          {
            label: name === 'Rede' ? 'Deitar na rede' : 'Deitar',
            run: () => {
              ctx.player.takePose({
                kind: 'lie',
                pos: surface,
                yaw,
                exit,
                sway,
                onExit: () => {
                  ctx.ix.locked = null;
                  onLie?.(false);
                },
              });
              ctx.ix.locked = it;
              onLie?.(true);
            },
          },
        ];
      }
      return [
        { label: 'Levantar', run: () => ctx.player.standUp() },
        {
          // de noite dorme até as 6h; de dia é só um cochilo de 2 horas
          label: sleepLabel(ctx),
          run: () => sleep(ctx),
        },
      ];
    },
  });
}

function isNight(clock: GameClock): boolean {
  const h = clock.hour;
  return h >= 19 || h < 5;
}

function sleepLabel(ctx: PropCtx): string {
  return isNight(ctx.clock) ? `Dormir até as ${ctx.wakeHour?.() ?? 6}h` : 'Cochilar 2 horas';
}

function sleep(ctx: PropCtx): void {
  const night = isNight(ctx.clock);
  ctx.hud.fade('Zzz...', () => {
    if (night) ctx.clock.advanceTo(ctx.wakeHour?.() ?? 6);
    else ctx.clock.advance(120);
    ctx.hud.toast(
      night
        ? `Bom dia! Você acordou ${ctx.clock.weekdayName()}, às ${ctx.clock.timeText()}.`
        : `Você cochilou e acordou às ${ctx.clock.timeText()}.`,
    );
  });
}

// ------------------------------------------------------------------ portas

/**
 * Porta com dobradiça. Usa um corpo cinemático: o personagem esbarra nela
 * quando está fechada. Abre para o lado oposto de quem abre.
 */
export class Door {
  open = false;
  locked = false;
  /** Bloqueio de fora (ex.: cadeado do despejo). Mostra este texto ao tentar abrir. */
  blockedMsg: string | null = null;
  private angle = 0;
  private target = 0;
  private pivot = new THREE.Group();
  private body: RAPIER.RigidBody;
  private baseYaw: number;

  constructor(
    private ctx: PropCtx,
    private hinge: THREE.Vector3,
    /** Direção em que a porta fechada se estende a partir da dobradiça. */
    closedDir: '+x' | '-x' | '+z' | '-z',
    private width = 0.95,
    color = '#7a4a26',
    name = 'Porta',
    opts: { open?: boolean; lockable?: boolean } = {},
  ) {
    this.baseYaw = { '+x': 0, '-x': Math.PI, '+z': -Math.PI / 2, '-z': Math.PI / 2 }[closedDir];
    const h = 2.08;
    const mat = ctx.b.mat(color, { roughness: 0.7 });
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(width - 0.02, h, 0.05), mat);
    leaf.position.set(width / 2, h / 2, 0);
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    this.pivot.add(leaf);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), ctx.b.mat('#c9a646', { metalness: 0.7, roughness: 0.3 }));
    knob.position.set(width - 0.12, 1.0, 0.05);
    const knob2 = knob.clone();
    knob2.position.z = -0.05;
    this.pivot.add(knob, knob2);
    this.pivot.position.copy(hinge);
    ctx.b.movel(this.pivot);

    const R = ctx.b.physics.R;
    this.body = ctx.b.physics.world.createRigidBody(
      R.RigidBodyDesc.kinematicPositionBased().setTranslation(hinge.x, hinge.y, hinge.z),
    );
    ctx.b.physics.world.createCollider(
      R.ColliderDesc.cuboid(width / 2 - 0.02, h / 2, 0.03).setTranslation(width / 2, h / 2, 0),
      this.body,
    );
    if (opts.open) {
      this.open = true;
      this.target = this.angle = 1.6;
    }
    this.apply(true);

    const mid = this.closedPoint(width / 2).setY(hinge.y + 1.0);
    ctx.ix.add({
      name,
      pos: mid,
      radius: 1.4,
      actions: () => {
        const list: Action[] = [
          { label: this.open ? 'Fechar a porta' : 'Abrir a porta', run: () => this.toggle() },
        ];
        if (this.blockedMsg && !this.open) return [{ label: 'Tentar abrir', run: () => this.toggle() }];
        if (opts.lockable && !this.open) {
          list.push({
            label: this.locked ? 'Destrancar' : 'Trancar',
            run: () => {
              this.locked = !this.locked;
              ctx.audio.oneShot('click', mid);
              ctx.hud.toast(this.locked ? 'Porta trancada.' : 'Porta destrancada.');
            },
          });
        }
        return list;
      },
    });
    ctx.ix.onUpdate((dt) => this.update(dt));
  }

  private closedPoint(along: number): THREE.Vector3 {
    return this.hinge.clone().add(v(Math.cos(this.baseYaw) * along, 0, -Math.sin(this.baseYaw) * along));
  }

  /** Fecha sem animação de jogador (usado pelo despejo). */
  close(): void {
    if (this.open) this.toggle();
  }

  toggle(): void {
    if (!this.open && this.blockedMsg) {
      this.ctx.hud.toast(this.blockedMsg);
      this.ctx.audio.oneShot('door', this.hinge);
      return;
    }
    if (!this.open && this.locked) {
      this.ctx.hud.toast('Está trancada.');
      this.ctx.audio.oneShot('door', this.hinge);
      return;
    }
    this.open = !this.open;
    if (this.open) {
      // abre para longe do jogador
      const p = this.ctx.player.feet();
      const tip = (sign: number) => {
        const a = this.baseYaw + sign * 1.6;
        return this.hinge.clone().add(v(Math.cos(a) * this.width, 0, -Math.sin(a) * this.width));
      };
      const s = tip(1).distanceToSquared(p) > tip(-1).distanceToSquared(p) ? 1 : -1;
      this.target = s * 1.6;
    } else {
      this.target = 0;
    }
    this.ctx.audio.oneShot('door', this.hinge);
  }

  private update(dt: number): void {
    if (Math.abs(this.target - this.angle) < 0.001) return;
    const step = 3.2 * dt;
    this.angle += THREE.MathUtils.clamp(this.target - this.angle, -step, step);
    this.apply(false);
  }

  private apply(immediate: boolean): void {
    const yaw = this.baseYaw + this.angle;
    this.pivot.rotation.y = yaw;
    const q = { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) };
    if (immediate) this.body.setRotation(q, true);
    this.body.setNextKinematicRotation(q);
  }
}

// ------------------------------------------------------------------ aparelhos

/** TV de tubo com canais da época (desenhados em canvas). */
export class TubeTV {
  on = false;
  channel = 0;
  private canvas = document.createElement('canvas');
  private c2d: CanvasRenderingContext2D;
  private tex: THREE.CanvasTexture;
  private screenMat: THREE.MeshBasicMaterial;
  private t = 0;
  private redraw = 0;
  private sound;
  private glow: LuzDeDentro;
  static CHANNELS = ['Novela das 8', 'Futebol: Verdão x Tubarão', 'Jornal da Noite', 'Chuvisco'];

  constructor(
    private ctx: PropCtx,
    pos: THREE.Vector3,
    yaw: number,
  ) {
    this.canvas.width = 160;
    this.canvas.height = 120;
    this.c2d = this.canvas.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.screenMat = new THREE.MeshBasicMaterial({ color: '#0a0c0b' });

    const g = new THREE.Group();
    g.position.copy(pos);
    g.rotation.y = yaw;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.58, 0.55), ctx.b.mat('#2a2a2c', { roughness: 0.5 }));
    body.position.set(0, 0.29, -0.05);
    body.castShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.3), ctx.b.mat('#2a2a2c'));
    back.position.set(0, 0.27, -0.45);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.41), this.screenMat);
    screen.position.set(-0.04, 0.31, 0.226);
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 10), ctx.b.mat('#888'));
    knob.rotation.x = Math.PI / 2;
    knob.position.set(0.3, 0.42, 0.23);
    const knob2 = knob.clone();
    knob2.position.y = 0.32;
    // antena "chifre de boi" com palha de aço na ponta
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.6), ctx.b.mat('#bbb', { metalness: 0.8 }));
    ant.position.set(-0.12, 0.8, -0.2);
    ant.rotation.z = 0.5;
    const ant2 = ant.clone();
    ant2.position.x = 0.12;
    ant2.rotation.z = -0.5;
    const bombril = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 5), ctx.b.mat('#b8b8b0', { metalness: 0.5, roughness: 0.9 }));
    bombril.position.set(-0.26, 1.06, -0.2);
    g.add(body, back, screen, knob, knob2, ant, ant2, bombril);
    ctx.b.movel(g);
    this.glow = new LuzDeDentro('#9fb8ff', 0, 4, 2);
    this.glow.position.copy(pos).add(v(Math.sin(yaw) * 0.6, 0.35, Math.cos(yaw) * 0.6));
    this.sound = ctx.audio.loop('tv', pos, 0.35, 9);

    const front = pos.clone().add(v(Math.sin(yaw) * 0.6, 0.3, Math.cos(yaw) * 0.6));
    ctx.ix.add({
      name: 'TV',
      pos: front,
      radius: 1.3,
      actions: () => this.actions(),
    });
    ctx.ix.onUpdate((dt) => this.update(dt));
    ctx.meter?.add(80, pos, () => this.on, () => this.toggle());
    ctx.needs?.addSource('diversao', pos, 5, 20, () => this.on);
  }

  /** Ações (também usadas pelo sofá, para mexer na TV sentado). */
  actions(): Action[] {
    const list: Action[] = [{ label: this.on ? 'Desligar a TV' : 'Ligar a TV', run: () => this.toggle() }];
    if (this.on) list.push({ label: 'Mudar de canal', run: () => this.next() });
    return list;
  }

  toggle(): void {
    if (!this.on && !hasPower(this.ctx, this.glow.position)) return;
    this.on = !this.on;
    this.screenMat.map = this.on ? this.tex : null;
    this.screenMat.color.set(this.on ? '#ffffff' : '#0a0c0b');
    this.screenMat.needsUpdate = true;
    this.glow.intensity = this.on ? 1.2 : 0;
    this.applySound();
    this.ctx.audio.oneShot('click', this.glow.position);
    if (this.on) this.ctx.hud.toast(`Canal ${this.channel + 2}: ${TubeTV.CHANNELS[this.channel]}`);
  }

  next(): void {
    this.channel = (this.channel + 1) % TubeTV.CHANNELS.length;
    this.applySound();
    this.ctx.hud.toast(`Canal ${this.channel + 2}: ${TubeTV.CHANNELS[this.channel]}`);
  }

  private applySound(): void {
    const chuvisco = this.channel === 3;
    this.ctx.audio.setOn(this.sound, this.on, chuvisco ? 0.4 : 0.12);
  }

  private update(dt: number): void {
    if (!this.on) return;
    this.t += dt;
    this.redraw -= dt;
    if (this.redraw > 0) return;
    this.redraw = 0.1;
    this.draw();
    this.tex.needsUpdate = true;
    this.glow.intensity = 0.9 + Math.random() * 0.6;
  }

  private draw(): void {
    const c = this.c2d;
    const t = this.t;
    const W = 160;
    const H = 120;
    if (this.channel === 0) {
      // novela: dois personagens conversando numa sala
      c.fillStyle = '#7a4b3a';
      c.fillRect(0, 0, W, H);
      c.fillStyle = '#c99a6b';
      c.fillRect(0, 70, W, 50);
      const talk = Math.floor(t * 1.2) % 2;
      for (const [x, col, hair] of [
        [50, '#d8a37c', '#2b1a10'],
        [112, '#a8704c', '#d9b35a'],
      ] as const) {
        c.fillStyle = '#3c5d8f';
        c.fillRect(x - 18, 62, 36, 58);
        c.fillStyle = col;
        c.beginPath();
        c.arc(x, 48, 15, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = hair;
        c.fillRect(x - 16, 30, 32, 10);
      }
      c.fillStyle = '#fff';
      c.font = 'bold 11px Arial';
      c.fillText(talk ? '— Você mentiu pra mim!' : '— Eu posso explicar...', 8, 112);
    } else if (this.channel === 1) {
      c.fillStyle = '#2f8f3a';
      c.fillRect(0, 0, W, H);
      c.strokeStyle = '#e8f5e0';
      c.lineWidth = 2;
      c.strokeRect(6, 20, W - 12, H - 26);
      c.beginPath();
      c.moveTo(W / 2, 20);
      c.lineTo(W / 2, H - 6);
      c.stroke();
      c.beginPath();
      c.arc(W / 2, 20 + (H - 26) / 2, 14, 0, Math.PI * 2);
      c.stroke();
      const bx = W / 2 + Math.sin(t * 1.3) * 55;
      const by = 65 + Math.sin(t * 2.1) * 28;
      for (let i = 0; i < 6; i++) {
        c.fillStyle = i < 3 ? '#1b7d2b' : '#ffffff';
        c.fillRect(bx + Math.sin(t + i * 2) * 30 - 2, by + Math.cos(t * 1.4 + i) * 20 - 4, 5, 8);
      }
      c.fillStyle = '#fff';
      c.beginPath();
      c.arc(bx, by, 2.5, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#111';
      c.fillRect(0, 0, W, 16);
      c.fillStyle = '#ffd21f';
      c.font = 'bold 11px Arial';
      c.fillText(`VER 1 x 0 TUB   ${String(20 + Math.floor(t / 2) % 70).padStart(2, '0')}'`, 6, 12);
    } else if (this.channel === 2) {
      c.fillStyle = '#163a7a';
      c.fillRect(0, 0, W, H);
      c.fillStyle = '#2f5fb0';
      c.fillRect(90, 10, 60, 45);
      c.fillStyle = '#ffd21f';
      c.font = 'bold 9px Arial';
      c.fillText('PREÇO DO GÁS', 93, 30);
      c.fillText('SOBE DE NOVO', 93, 42);
      c.fillStyle = '#d9a37a';
      c.beginPath();
      c.arc(45, 48, 16, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#222';
      c.fillRect(25, 66, 40, 50);
      c.fillStyle = '#c62828';
      c.fillRect(0, 100, W, 20);
      c.fillStyle = '#fff';
      c.font = 'bold 10px Arial';
      const msg = 'FORTALEZA: CHUVA ALAGA RUAS NA PERIFERIA • ORKUT VIRA FEBRE NAS LAN HOUSES • ';
      c.fillText(msg + msg, -((t * 40) % 420), 114);
    } else {
      const img = c.createImageData(W, H);
      for (let i = 0; i < img.data.length; i += 4) {
        const n = Math.random() * 255;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = n;
        img.data[i + 3] = 255;
      }
      c.putImageData(img, 0, 0);
    }
    // linhas de tubo
    c.fillStyle = 'rgba(0,0,0,0.12)';
    for (let y = 0; y < H; y += 3) c.fillRect(0, y, W, 1);
  }
}

/** Ventilador de pé: liga, 3 velocidades, hélice girando. */
export class StandFan {
  speed = 0;
  private blades = new THREE.Group();
  private head = new THREE.Group();
  private t = 0;
  private sound;

  constructor(ctx: PropCtx, pos: THREE.Vector3, yaw: number) {
    const m = ctx.b.mat('#e8e6df', { roughness: 0.5 });
    const blue = ctx.b.mat('#2f6fb5', { roughness: 0.4 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.05, 16), m);
    base.position.copy(pos).add(v(0, 0.025, 0));
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.1), m);
    pole.position.copy(pos).add(v(0, 0.6, 0));
    ctx.b.fixa(base, pole);
    this.head.position.copy(pos).add(v(0, 1.2, 0));
    this.head.rotation.y = yaw;
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.16, 12), m);
    motor.rotation.x = Math.PI / 2;
    motor.position.z = -0.08;
    const cage = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.008, 6, 24), m);
    cage.position.z = 0.04;
    this.head.add(motor, cage);
    for (let i = 0; i < 3; i++) {
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.01), blue);
      bl.position.y = 0.1;
      const holder = new THREE.Group();
      holder.rotation.z = (i / 3) * Math.PI * 2;
      holder.add(bl);
      this.blades.add(holder);
    }
    this.blades.position.z = 0.04;
    juntaObjeto(this.blades);
    this.head.add(this.blades);
    ctx.b.movel(this.head, [this.blades]);
    ctx.b.physics.addStaticCylinder(0.2, 1.2, [pos.x, pos.y + 0.6, pos.z]);
    this.sound = ctx.audio.loop('fan', this.head.position, 0.5, 8);
    ctx.meter?.add(60, pos, () => this.speed > 0, () => this.set(0));
    for (const sp of [1, 2, 3]) ctx.needs?.addSource('calor', pos, 3.5, -(10 + sp * 8), () => this.speed === sp);

    ctx.ix.add({
      name: 'Ventilador',
      pos: pos.clone().add(v(Math.sin(yaw) * 0.4, 0.6, Math.cos(yaw) * 0.4)),
      radius: 1.2,
      actions: () => {
        const list: Action[] = [
          {
            label: this.speed ? 'Desligar o ventilador' : 'Ligar o ventilador',
            run: () => {
              if (!this.speed && !hasPower(ctx, pos)) return;
              this.set(this.speed ? 0 : 1);
            },
          },
        ];
        if (this.speed) list.push({ label: `Velocidade ${(this.speed % 3) + 1}`, run: () => this.set((this.speed % 3) + 1) });
        return list;
      },
    });
    ctx.ix.onUpdate((dt) => {
      this.t += dt;
      this.blades.rotation.z -= dt * this.speed * 9;
      // vai e volta (oscila)
      if (this.speed) this.head.rotation.y = yaw + Math.sin(this.t * 0.5) * 0.6;
    });
    this.ctx = ctx;
  }
  private ctx: PropCtx;

  set(speed: number): void {
    this.speed = speed;
    this.ctx.audio.setOn(this.sound, speed > 0, 0.25 + speed * 0.12);
    this.ctx.audio.oneShot('click', this.head.position);
  }
}

/** Aparelho de som 3 em 1 com rádio FM. */
export function radio(ctx: PropCtx, pos: THREE.Vector3, yaw: number): void {
  const g = new THREE.Group();
  g.position.copy(pos);
  g.rotation.y = yaw;
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.26), ctx.b.mat('#1f1f22', { roughness: 0.4 }));
  body.position.y = 0.13;
  const display = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.05), new THREE.MeshBasicMaterial({ color: '#102010' }));
  display.position.set(0, 0.18, 0.131);
  const spkMat = ctx.b.mat('#2b2b2e');
  for (const sx of [-0.36, 0.36]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.32, 0.22), spkMat);
    s.position.set(sx, 0.16, 0);
    const cone = new THREE.Mesh(new THREE.CircleGeometry(0.07, 16), ctx.b.mat('#555'));
    cone.position.set(sx, 0.17, 0.111);
    g.add(s, cone);
  }
  g.add(body, display);
  ctx.b.movel(g);
  const sound = ctx.audio.loop('radio', pos, 0.55, 14);
  let on = false;
  const dispMat = display.material as THREE.MeshBasicMaterial;
  const turnOff = () => {
    on = false;
    ctx.audio.setOn(sound, false);
    dispMat.color.set('#102010');
  };
  ctx.meter?.add(20, pos, () => on, turnOff);
  ctx.needs?.addSource('diversao', pos, 7, 10, () => on);
  ctx.ix.add({
    name: 'Som',
    pos: pos.clone().add(v(Math.sin(yaw) * 0.45, 0.1, Math.cos(yaw) * 0.45)),
    radius: 1.2,
    actions: () => [
      {
        label: on ? 'Desligar o som' : 'Ligar o rádio',
        run: () => {
          if (!on && !hasPower(ctx, pos)) return;
          on = !on;
          ctx.audio.setOn(sound, on);
          dispMat.color.set(on ? '#58ff6a' : '#102010');
          ctx.audio.oneShot('click', pos);
          if (on) ctx.hud.toast('Rádio Verde FM 98,1 — só forró das antigas!');
        },
      },
    ],
  });
}

/** Torneira (pia da cozinha, pia do banheiro). */
export function faucet(ctx: PropCtx, spout: THREE.Vector3, yaw: number, name: string): void {
  const m = ctx.b.mat('#c9ccd0', { metalness: 0.8, roughness: 0.25 });
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.2), m);
  const back = v(-Math.sin(yaw) * 0.1, 0, -Math.cos(yaw) * 0.1);
  neck.position.copy(spout).add(back).add(v(0, -0.02, 0));
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.14), m);
  arm.position.copy(spout).add(back.clone().multiplyScalar(0.5)).add(v(0, 0.07, 0));
  arm.rotation.y = yaw;
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 8), ctx.b.mat('#d23a2e'));
  handle.position.copy(neck.position).add(v(0, 0.1, 0));
  const water = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.018, 0.3, 8),
    new THREE.MeshStandardMaterial({ color: '#bfe6ff', transparent: true, opacity: 0.7, roughness: 0.05 }),
  );
  water.position.copy(spout).add(v(0, -0.12, 0));
  water.visible = false;
  ctx.b.fixa(neck, arm);
  ctx.b.scene.add(handle, water);
  const sound = ctx.audio.loop('water', spout, 0.35, 8);
  let open = false;
  ctx.ix.add({
    name,
    pos: spout.clone().add(v(Math.sin(yaw) * 0.45, 0, Math.cos(yaw) * 0.45)),
    radius: 1.1,
    actions: () => {
      const list: Action[] = [
        {
          label: open ? 'Fechar a torneira' : 'Abrir a torneira',
          run: () => {
            open = !open;
            water.visible = open;
            ctx.audio.setOn(sound, open);
            handle.rotation.y += Math.PI / 2;
          },
        },
      ];
      if (open) {
        const bath = name.toLowerCase().includes('banheiro');
        list.push(
          bath
            ? {
                label: 'Lavar o rosto',
                run: () => {
                  ctx.needs?.add('higiene', 12);
                  ctx.needs?.add('calor', -10);
                  ctx.hud.toast('Lavou o rosto. Que refresco!');
                },
              }
            : {
                label: 'Lavar as mãos',
                run: () => {
                  ctx.needs?.add('higiene', 6);
                  ctx.hud.toast('Mãos lavadas.');
                },
              },
        );
      }
      return list;
    },
  });
  ctx.ix.onUpdate(() => {
    if (open) water.scale.x = water.scale.z = 0.85 + Math.random() * 0.3;
  });
}

/** Chuveiro elétrico com água caindo (partículas). */
export function shower(ctx: PropCtx, head: THREE.Vector3, floorY: number): void {
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.16, 12), ctx.b.mat('#f2f2ee', { roughness: 0.4 }));
  body.position.copy(head);
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.35), ctx.b.mat('#ddd'));
  pipe.rotation.z = Math.PI / 2;
  pipe.position.copy(head).add(v(-0.17, 0.08, 0));
  // fios à mostra, como todo chuveiro elétrico que se preze
  const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.9), ctx.b.mat('#1a1a1a'));
  wire.position.copy(head).add(v(-0.3, 0.5, 0.05));
  wire.rotation.z = 0.3;
  ctx.b.fixa(body, pipe, wire);

  const N = 220;
  const pos = new Float32Array(N * 3);
  const speeds = new Float32Array(N);
  const reset = (i: number, randomY: boolean) => {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * 0.12;
    pos[i * 3] = head.x + Math.cos(a) * r;
    pos[i * 3 + 1] = randomY ? floorY + Math.random() * (head.y - floorY) : head.y - 0.08;
    pos[i * 3 + 2] = head.z + Math.sin(a) * r;
    speeds[i] = 3 + Math.random() * 2;
  };
  for (let i = 0; i < N; i++) reset(i, true);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const drops = new THREE.Points(
    geo,
    new THREE.PointsMaterial({ color: '#cfeeff', size: 0.035, transparent: true, opacity: 0.85, depthWrite: false }),
  );
  drops.visible = false;
  drops.frustumCulled = false;
  ctx.b.scene.add(drops);
  const sound = ctx.audio.loop('shower', head, 0.45, 9);
  let on = false;
  // chuveiro elétrico: o vilão da conta de luz
  ctx.meter?.add(4500, head, () => on, () => {
    on = false;
    drops.visible = false;
    ctx.audio.setOn(sound, false);
  });
  const under = v(head.x, floorY, head.z);
  ctx.needs?.addSource('higiene', under, 0.75, 480, () => on);
  ctx.needs?.addSource('calor', under, 0.75, -400, () => on, true);
  let cleanToast = false;
  ctx.ix.onUpdate(() => {
    if (!on || !ctx.needs) return;
    const p = ctx.player.feet();
    const close = Math.hypot(p.x - head.x, p.z - head.z) < 0.75;
    if (close && ctx.needs.higiene >= 99 && !cleanToast) {
      cleanToast = true;
      ctx.hud.toast('Banho tomado! Limpinho e fresquinho. Desliga o chuveiro pra não gastar luz.');
    }
    if (!close) cleanToast = false;
  });
  ctx.ix.add({
    name: 'Chuveiro',
    pos: v(head.x + 0.5, floorY + 1.0, head.z),
    radius: 1.3,
    actions: () => [
      {
        label: on ? 'Desligar o chuveiro' : 'Ligar o chuveiro',
        run: () => {
          if (!on && !hasPower(ctx, head)) return;
          on = !on;
          drops.visible = on;
          ctx.audio.setOn(sound, on);
          if (on) ctx.hud.toast('Chuveiro ligado no "inverno". Entre debaixo dele. Cuidado com a conta de luz!');
        },
      },
    ],
  });
  ctx.ix.onUpdate((dt) => {
    if (!on) return;
    for (let i = 0; i < N; i++) {
      pos[i * 3 + 1] -= speeds[i] * dt;
      pos[i * 3] += (pos[i * 3] - head.x) * dt * 0.8;
      pos[i * 3 + 2] += (pos[i * 3 + 2] - head.z) * dt * 0.8;
      if (pos[i * 3 + 1] < floorY) reset(i, false);
    }
    geo.attributes.position.needsUpdate = true;
  });
}

/** Fogão de 4 bocas com chama azul. */
/** Fogão de 4 bocas. Devolve quantas bocas estão acesas e onde fica a panela. */
export function stove(ctx: PropCtx, pos: THREE.Vector3, yaw: number): { lit: () => number; pan: THREE.Mesh } {
  const f = { x: pos.x, z: pos.z, rotY: yaw };
  const white = ctx.b.mat('#efeee8', { roughness: 0.35 });
  ctx.b.box([0.6, 0.85, 0.6], [0, pos.y + 0.425, 0], white, { frame: f });
  ctx.b.box([0.58, 0.02, 0.58], [0, pos.y + 0.86, 0], ctx.b.mat('#2a2a2a', { roughness: 0.3 }), { frame: f, collide: false });
  ctx.b.box([0.5, 0.35, 0.02], [0, pos.y + 0.4, 0.305], ctx.b.mat('#1d1d1d', { roughness: 0.2 }), { frame: f, collide: false });
  const burners: THREE.Vector3[] = [];
  const flames: THREE.Mesh[] = [];
  const flameMat = new THREE.MeshBasicMaterial({ color: '#4f8dff', transparent: true, opacity: 0.85 });
  for (const [lx, lz] of [
    [-0.14, -0.14],
    [0.14, -0.14],
    [-0.14, 0.14],
    [0.14, 0.14],
  ]) {
    const [wx, wz] = ctx.b.toWorld(f, lx, lz);
    const p = v(wx, pos.y + 0.875, wz);
    burners.push(p);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 16), ctx.b.mat('#444', { metalness: 0.6 }));
    ring.rotation.x = Math.PI / 2;
    ring.position.copy(p);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.08, 12, 1, true), flameMat);
    flame.position.copy(p).add(v(0, 0.04, 0));
    flame.visible = false;
    ctx.b.fixa(ring);
    ctx.b.scene.add(flame);
    flames.push(flame);
  }
  // panela na boca da frente
  const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.12, 16), ctx.b.mat('#9aa0a6', { metalness: 0.7, roughness: 0.3 }));
  pan.position.copy(burners[0]).add(v(0, 0.1, 0));
  ctx.b.scene.add(pan);
  const glow = new LuzDeDentro('#6f9bff', 0, 2.5, 2);
  glow.position.copy(pos).add(v(0, 1.05, 0));
  const sound = ctx.audio.loop('flame', burners[0], 0.25, 6);
  let lit = 0;
  const apply = () => {
    flames.forEach((fl, i) => (fl.visible = i < lit));
    glow.intensity = lit * 0.35;
    ctx.audio.setOn(sound, lit > 0, 0.12 + lit * 0.05);
  };
  ctx.ix.add({
    name: 'Fogão',
    pos: pos.clone().add(v(Math.sin(yaw) * 0.6, 0.9, Math.cos(yaw) * 0.6)),
    radius: 1.2,
    actions: () => {
      const list: Action[] = [];
      if (lit < 4) {
        list.push({
          label: `Acender boca (${lit + 1}/4)`,
          run: () => {
            lit++;
            apply();
            ctx.audio.oneShot('ignite', burners[lit - 1]);
          },
        });
      }
      if (lit > 0) {
        list.push({
          label: 'Apagar o fogo',
          run: () => {
            lit = 0;
            apply();
            ctx.audio.oneShot('click', pos);
          },
        });
      }
      return list;
    },
  });
  ctx.ix.onUpdate(() => {
    if (!lit) return;
    for (const fl of flames) if (fl.visible) fl.scale.set(1, 0.8 + Math.random() * 0.5, 1);
  });
  return { lit: () => lit, pan };
}

/** Geladeira: abre a porta, luz acende dentro, dá para beber água gelada. */
export function fridge(ctx: PropCtx, pos: THREE.Vector3, yaw: number): void {
  const f = { x: pos.x, z: pos.z, rotY: yaw };
  const white = ctx.b.mat('#f4f3ee', { roughness: 0.3 });
  ctx.b.box([0.7, 1.7, 0.66], [0, pos.y + 0.85, -0.02], white, { frame: f });
  // interior
  ctx.b.box([0.6, 1.5, 0.02], [0, pos.y + 0.85, 0.3], ctx.b.mat('#dfe9ee', { emissive: '#000' }), { frame: f, collide: false });
  // garrafa de água (de vidro, reaproveitada) e meia melancia
  const [bx, bz] = ctx.b.toWorld(f, -0.15, 0.2);
  const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.26, 10), new THREE.MeshStandardMaterial({ color: '#7fd0ff', transparent: true, opacity: 0.6 }));
  bottle.position.set(bx, pos.y + 1.25, bz);
  const [mx, mz] = ctx.b.toWorld(f, 0.12, 0.15);
  const melon = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), ctx.b.mat('#2f7a2c'));
  melon.rotation.x = Math.PI;
  melon.position.set(mx, pos.y + 0.75, mz);
  const melonTop = new THREE.Mesh(new THREE.CircleGeometry(0.13, 12), ctx.b.mat('#e0443a'));
  melonTop.rotation.x = -Math.PI / 2;
  melonTop.position.set(mx, pos.y + 0.751, mz);
  ctx.b.scene.add(bottle);
  ctx.b.fixa(melon, melonTop);

  // porta com dobradiça do lado esquerdo (visto de frente)
  const pivot = new THREE.Group();
  const [hx, hz] = ctx.b.toWorld(f, -0.35, 0.33);
  pivot.position.set(hx, pos.y, hz);
  pivot.rotation.y = yaw;
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.7, 0.05), white);
  door.position.set(0.35, 0.85, 0.025);
  door.castShadow = true;
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.35, 0.04), ctx.b.mat('#bbb', { metalness: 0.6 }));
  handle.position.set(0.62, 1.05, 0.07);
  const magnet = new THREE.Mesh(new THREE.CircleGeometry(0.04, 10), ctx.b.mat('#ffd21f'));
  magnet.position.set(0.3, 1.3, 0.051);
  pivot.add(door, handle, magnet);
  ctx.b.movel(pivot);
  const light = new LuzDeDentro('#eaf6ff', 0, 1.6, 2);
  const [lx, lz] = ctx.b.toWorld(f, 0, 0.1);
  light.position.set(lx, pos.y + 1.4, lz);

  let open = false;
  let angle = 0;
  let melancia = 4;
  ctx.meter?.add(120, pos, () => true); // geladeira fica sempre ligada
  const setOpen = (o: boolean) => {
    open = o;
    light.intensity = open ? 1.5 : 0;
    ctx.audio.oneShot('door', pos);
  };
  const front = pos.clone().add(v(Math.sin(yaw) * 0.7, 1.0, Math.cos(yaw) * 0.7));
  ctx.ix.add({
    name: 'Geladeira',
    pos: front,
    radius: 1.3,
    actions: () => {
      // fechada: abrir. Aberta: beber água e comer melancia; fecha sozinha quando você se afasta
      if (!open) {
        return [
          {
            label: 'Abrir a geladeira',
            run: () => {
              setOpen(true);
              ctx.hud.toast(melancia ? `Tem água gelada e ${melancia} ${melancia === 1 ? 'fatia' : 'fatias'} de melancia.` : 'Só tem água gelada. A melancia acabou.');
            },
          },
        ];
      }
      const list: Action[] = [
        {
          label: 'Beber água gelada',
          run: () => {
            ctx.audio.oneShot('drink', pos);
            ctx.needs?.add('sede', 30);
            ctx.needs?.add('calor', -10);
            ctx.hud.toast('Ahh, água gelada!');
          },
        },
      ];
      list.push(
        melancia
          ? {
              label: `Comer melancia (${melancia})`,
              run: () => {
                melancia--;
                ctx.needs?.add('fome', 10);
                ctx.needs?.add('sede', 8);
                ctx.needs?.add('calor', -8);
                ctx.hud.toast('Fatia de melancia geladinha!');
              },
            }
          : { label: 'Fechar a geladeira', run: () => setOpen(false) },
      );
      return list;
    },
  });
  ctx.ix.onUpdate((dt) => {
    const target = open ? -1.9 : 0;
    angle += THREE.MathUtils.clamp(target - angle, -dt * 4, dt * 4);
    pivot.rotation.y = yaw + angle;
    if (open) {
      const p = ctx.player.feet();
      if (Math.hypot(p.x - front.x, p.z - front.z) > 2.2) setOpen(false);
    }
  });
}

/** Filtro de barro: o jeito cearense de ter água fresquinha. */
export function clayFilter(ctx: PropCtx, pos: THREE.Vector3, yaw: number): void {
  const clay = ctx.b.mat('#b5653e', { roughness: 0.95 });
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.3, 14), clay);
  top.position.copy(pos).add(v(0, 0.55, 0));
  const lid = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), clay);
  lid.position.copy(pos).add(v(0, 0.7, 0));
  const bottom = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.36, 14), clay);
  bottom.position.copy(pos).add(v(0, 0.2, 0));
  const tap = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.1), ctx.b.mat('#ddd', { metalness: 0.5 }));
  tap.position.copy(pos).add(v(Math.sin(yaw) * 0.18, 0.1, Math.cos(yaw) * 0.18));
  tap.rotation.y = yaw;
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.08, 10), ctx.b.mat('#e2c64a', { metalness: 0.6, roughness: 0.3 }));
  cup.position.copy(pos).add(v(Math.cos(yaw) * 0.22, 0.04 + 0.0, -Math.sin(yaw) * 0.22));
  ctx.b.fixa(top, lid, bottom, tap, cup);
  ctx.ix.add({
    name: 'Filtro de barro',
    pos: pos.clone().add(v(Math.sin(yaw) * 0.5, 0.4, Math.cos(yaw) * 0.5)),
    radius: 1.1,
    actions: () => [
      {
        label: 'Beber água do filtro',
        run: () => {
          ctx.audio.oneShot('drink', pos);
          ctx.needs?.add('sede', 35);
          ctx.hud.toast(ctx.needs && ctx.needs.sede > 97 ? 'Água fresquinha do filtro. Sede matada!' : 'Água fresquinha do filtro de barro.');
        },
      },
    ],
  });
}

// ------------------------------------------------------------------ guarda-roupa

/**
 * Guarda-roupa de duas portas. Abre, mostra as roupas penduradas e deixa
 * trocar de roupa. Frente voltada para `yaw`.
 */
export function wardrobe(ctx: PropCtx, pos: THREE.Vector3, yaw: number, outfits: Outfit[]): void {
  const f = { x: pos.x, z: pos.z, rotY: yaw };
  const wood = ctx.b.mat('#8a5d3b', { roughness: 0.75 });
  const dark = ctx.b.mat('#3b2616');
  const W = 1.4;
  const H = 2.0;
  const D = 0.6;
  // caixa: fundo, laterais, topo, base (oca por dentro)
  ctx.b.box([W, H, 0.04], [0, pos.y + H / 2, -D / 2 + 0.02], wood, { frame: f });
  ctx.b.box([0.04, H, D], [-W / 2 + 0.02, pos.y + H / 2, 0], wood, { frame: f });
  ctx.b.box([0.04, H, D], [W / 2 - 0.02, pos.y + H / 2, 0], wood, { frame: f });
  ctx.b.box([W, 0.04, D], [0, pos.y + H - 0.02, 0], wood, { frame: f });
  ctx.b.box([W, 0.1, D], [0, pos.y + 0.05, 0], wood, { frame: f });
  ctx.b.box([W - 0.08, 1.9, 0.02], [0, pos.y + 1.0, -D / 2 + 0.05], dark, { frame: f, collide: false });
  // colisor da frente (o personagem não entra no armário)
  {
    const [cx, cz] = ctx.b.toWorld(f, 0, D / 2 - 0.02);
    ctx.b.physics.addStaticBox([W, H, 0.04], [cx, pos.y + H / 2, cz], yaw);
  }
  // cabide e roupas penduradas
  ctx.b.box([W - 0.1, 0.02, 0.02], [0, pos.y + 1.75, 0], ctx.b.mat('#bbb', { metalness: 0.6 }), { frame: f, collide: false });
  outfits.forEach((o, i) => {
    const x = -W / 2 + 0.2 + i * ((W - 0.4) / Math.max(1, outfits.length - 1));
    ctx.b.box([0.06, 0.75, 0.42], [x, pos.y + 1.35, 0], ctx.b.mat(o.shirtless ? '#e8e2d0' : o.shirt), { frame: f, collide: false });
  });

  // portas
  const leaves: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    const [hx, hz] = ctx.b.toWorld(f, side * (W / 2), D / 2);
    pivot.position.set(hx, pos.y + 0.1, hz);
    pivot.rotation.y = yaw;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(W / 2 - 0.01, H - 0.12, 0.03), wood);
    leaf.position.set(-side * (W / 4), (H - 0.12) / 2, 0.015);
    leaf.castShadow = true;
    const knob = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.12, 0.03), ctx.b.mat('#c9a646', { metalness: 0.7 }));
    knob.position.set(-side * (W / 2 - 0.06), (H - 0.12) / 2, 0.04);
    pivot.add(leaf, knob);
    if (side > 0) {
      // espelho na porta da direita
      const mirror = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 1.2), ctx.b.mat('#cfe3ea', { metalness: 0.9, roughness: 0.05 }));
      mirror.position.set(-W / 4, (H - 0.12) / 2 + 0.1, 0.032);
      pivot.add(mirror);
    }
    ctx.b.movel(pivot);
    leaves.push(pivot);
  }

  let open = false;
  let angle = 0;
  /** A roupa do corpo (com o uniforme do trabalho, -1: a próxima é a primeira). */
  const vestida = () => outfits.indexOf(ctx.player.look.outfit);
  ctx.salvo.parte('roupa', {
    guarda: () => ({ vestida: vestida() }),
    volta: (d) => {
      const o = outfits[inteiro(d.vestida, 0)];
      if (o) ctx.player.look.setOutfit(o);
    },
  }, { importante: true });
  ctx.ix.add({
    name: 'Guarda-roupa',
    pos: pos.clone().add(v(Math.sin(yaw) * 0.75, 1.0, Math.cos(yaw) * 0.75)),
    radius: 1.3,
    actions: () => {
      const list: Action[] = [
        {
          label: open ? 'Fechar o guarda-roupa' : 'Abrir o guarda-roupa',
          run: () => {
            open = !open;
            ctx.audio.oneShot('door', pos);
          },
        },
      ];
      if (open) {
        const next = outfits[(vestida() + 1) % outfits.length];
        list.push({
          label: `Vestir: ${next.name}`,
          run: () => {
            ctx.player.look.setOutfit(next);
            ctx.hud.toast(`Você vestiu: ${next.name}.`);
          },
        });
      }
      return list;
    },
  });
  ctx.ix.onUpdate((dt) => {
    const target = open ? 1.9 : 0;
    angle += THREE.MathUtils.clamp(target - angle, -dt * 4, dt * 4);
    leaves[0].rotation.y = yaw - angle;
    leaves[1].rotation.y = yaw + angle;
  });
}
