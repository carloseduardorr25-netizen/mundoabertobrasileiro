import { ESTACOES } from '../radio/programa';
import type { Corpo } from '../corpo/Corpo';
import type { Pesca } from '../pesca/Pesca';
import type { Lazer } from '../lazer/Lazer';
import type { Trofeus } from '../trofeus/Trofeus';
import type { Pets } from '../pets/Pets';
import type { Treino } from '../corpo/Treino';
import type { Radio } from '../radio/Radio';
import type { Baloes } from '../rua/Baloes';
import type { Amizade } from '../amizade/Amizade';
import * as THREE from 'three';
import { meu } from '../visual/pecas';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { Builder } from '../world/Builder';
import type { Interactions, Action } from './Interaction';
import type { Player, PoseAnchor } from '../player/Player';
import type { AudioManager, LoopSound } from '../core/Audio';
import type { Hud } from '../ui/Hud';
import type { GameClock } from '../core/GameClock';
import { inteiro, type Salvo } from '../core/Salvo';
import type { Outfit } from '../player/CharacterModel';
import type { Locacao } from '../economy/Locacao';
import type { Wallet } from '../economy/Wallet';
import type { Needs } from '../economy/Needs';
import type { PowerMeter, Relogio } from '../economy/Household';
import type { Escolha } from '../ui/Escolha';
import { banho, escova, lava } from '../world/casa/rotina';
import type { Roupas } from '../world/casa/roupa';
import { LuzDeDentro } from '../world/city/luz';
import {
  cabecaDeVentilador,
  chuveiro,
  filtroDeBarro,
  fogao,
  folhaDeArmario,
  geladeira,
  guardaRoupa,
  helice,
  peDeVentilador,
  placaDeLuz,
  portaDaGeladeira,
  roupaNoCabide,
  som,
  telona,
  torreDeSom,
  tvDeTubo,
} from '../world/dentro/casa';
import { torneira } from '../world/dentro/cozinha';
import { PANO, tubo } from '../world/dentro/moveis';
import { TELA_ACESA } from '../world/dentro/molde';
import type { Sala } from '../world/dentro/sala';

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
  /** Hidrômetro da casa (conta de água e corte). */
  agua?: Relogio;
  /** O gesto de comer ou beber com a mão. */
  comer?: { mostra(id: string): boolean };
  /** Painel de escolha (receitas). */
  escolha?: Escolha;
  /** Filme alugado na locadora (dá para ver na TV de casa). */
  fita?: Locacao;
  /** Abre a sacola (para comer sentado à mesa). */
  openBag?: () => void;
  /** Onde cada objeto que muda registra o que guardar no jogo salvo. */
  salvo: Salvo;
  /** Amizades: conversa, presente, favor (só existe depois que a cidade está montada). */
  amizade?: Amizade;
  paqueras?: import('../amizade/Paqueras').Paqueras;
  /** As rádios do bairro e as falas em cima da cabeça do povo. */
  radio?: Radio;
  baloes?: Baloes;
  /** Músculo, gordura e fôlego de quem joga, e o treino na academia. */
  corpo?: Corpo;
  treino?: Treino;
  /** Os bichos de casa, os de rua e as duas lojas deles. */
  pets?: Pets;
  /** A pescaria e os troféus ganhos. */
  pesca?: Pesca;
  trofeus?: Trofeus;
  /** As barracas da praia, a lagoa da floresta e a pelada. */
  lazer?: Lazer;
  /** Racha, noite do grau, baile, balada, cinema e festa em casa. */
  noite?: import('../noite/Noite').Noite;
  /** A carreira na polícia. */
  policial?: import('../policia/Policial').Policial;
}

/** Tem energia elétrica aqui? Se não, avisa. */
export function hasPower(ctx: PropCtx, pos: THREE.Vector3): boolean {
  if (!ctx.meter || ctx.meter.powered(pos)) return true;
  ctx.hud.toast('Sem luz! A CELUZ cortou. Pague a conta na lotérica. Vela vende na bodega.');
  ctx.audio.oneShot('click', pos);
  return false;
}
/** Tem água na torneira? Se não, avisa. */
export function hasWater(ctx: PropCtx, pos: THREE.Vector3): boolean {
  if (!ctx.agua || ctx.agua.powered(pos)) return true;
  ctx.hud.toast('Só pinga... A AGUALAR cortou a água. Pague a conta na lotérica.');
  ctx.audio.oneShot('click', pos);
  return false;
}

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ------------------------------------------------------------------ luz

/** Luz de um cômodo: lâmpada fluorescente no teto. */
export class RoomLight {
  on = false;
  private light: LuzDeDentro;
  private sala: Sala;

  constructor(
    private ctx: PropCtx,
    private pos: THREE.Vector3,
    color = '#f4f7ff',
    rotY = 0,
  ) {
    ctx.meter?.add(40, pos, () => this.on, () => this.set(false));
    this.sala = ctx.b.salaEm(pos)!;
    this.sala.lampada([pos.x, pos.y, pos.z], rotY);
    this.sala.m.em(pos.x, pos.y, pos.z, rotY, () => tubo(this.sala.m));
    this.light = new LuzDeDentro(color, 0, 10, 1.3);
    this.light.position.copy(pos).add(v(0, -0.25, 0));
    // piso, paredes e móveis já têm a luz dela calculada; esta vale para gente e objetos
    this.light.pronta = true;
  }

  set(on: boolean): void {
    if (on && this.ctx.meter && !this.ctx.meter.powered(this.pos)) on = false;
    this.on = on;
    this.light.intensity = on ? 14 : 0;
    this.sala.luz.acesa.value = on ? 1 : 0;
  }
}

/** Interruptor na parede. `normalYaw`: para onde a face do interruptor aponta. */
export function lightSwitch(ctx: PropCtx, pos: THREE.Vector3, normalYaw: number, light: RoomLight, room: string): void {
  const sala = ctx.b.salaEm(pos)!;
  const s = Math.sin(normalYaw);
  const c = Math.cos(normalYaw);
  sala.m.em(pos.x - s * 0.01, pos.y, pos.z - c * 0.01, normalYaw, () => placaDeLuz(sala.m, sala.o.y1 - pos.y - 0.06));
  const key = sala.movel([pos.x + s * 0.004, pos.y, pos.z + c * 0.004], (m) => m.mat('liso', 0, { brilho: 0.3 }).bloco([0.028, 0.05, 0.016], [0, -0.025, 0], '#d8d3c4', { faces: 'fdecb', tapa: false }));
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
  /** Cama boa: o que ela dá a mais numa noite de sono. */
  acordou?: () => string,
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
          run: () => sleep(ctx, acordou),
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

/** Até quando um toque a mais em "Dormir" não vale (ele pularia mais um dia). */
let descansouAte = 0;

function sleep(ctx: PropCtx, acordou?: () => string): void {
  if (performance.now() < descansouAte) return;
  descansouAte = performance.now() + 8000;
  const night = isNight(ctx.clock);
  ctx.hud.fade('Zzz...', () => {
    descansouAte = performance.now() + 1500;
    if (night) ctx.clock.advanceTo(ctx.wakeHour?.() ?? 6);
    else ctx.clock.advance(120);
    const mais = acordou?.() ?? '';
    ctx.hud.toast(
      night
        ? `Bom dia! Você acordou ${ctx.clock.weekdayName()}, às ${ctx.clock.timeText()}.${mais}`
        : `Você cochilou e acordou às ${ctx.clock.timeText()}.${mais}`,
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
    const escuro = ctx.b.mat('#' + new THREE.Color(color).multiplyScalar(0.8).getHexString(), { roughness: 0.75 });
    const peca = (w: number, a: number, d: number, x: number, y: number, m: THREE.Material) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(w, a, d), m);
      p.position.set(x, y, 0);
      p.castShadow = p.receiveShadow = true;
      this.pivot.add(p);
      return p;
    };
    // folha almofadada: montantes, travessas e quatro painéis rebaixados com o miolo saltado
    const L = width - 0.02;
    const e = 0.1;
    peca(e, h, 0.045, 0.01 + e / 2, h / 2, mat);
    peca(e, h, 0.045, 0.01 + L - e / 2, h / 2, mat);
    peca(0.07, h - 0.2, 0.04, 0.01 + L / 2, h / 2, mat);
    for (const [y, a] of [[0.1, 0.2], [1.0, 0.13], [h - 0.055, 0.11]]) peca(L - 2 * e, a, 0.044, 0.01 + L / 2, y, mat);
    const pw = (L - 2 * e - 0.07) / 2;
    for (const sx of [-1, 1]) {
      for (const [y0, y1] of [[0.2, 0.935], [1.065, h - 0.11]]) {
        const x = 0.01 + L / 2 + (sx * (pw + 0.07)) / 2;
        peca(pw, y1 - y0, 0.018, x, (y0 + y1) / 2, escuro);
        peca(pw - 0.09, y1 - y0 - 0.09, 0.034, x, (y0 + y1) / 2, mat);
      }
    }
    // maçaneta com o espelho da fechadura, dos dois lados, e as dobradiças
    const metal = ctx.b.mat('#c9a646', { metalness: 0.7, roughness: 0.3 });
    for (const s of [-1, 1]) {
      peca(0.04, 0.17, 0.008, width - 0.07, 1.0, metal).position.z = s * 0.026;
      const eixo = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.05, 6), metal);
      eixo.rotation.x = Math.PI / 2;
      eixo.position.set(width - 0.07, 1.03, s * 0.045);
      const alca = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, 0.11, 6), metal);
      alca.rotation.z = Math.PI / 2;
      alca.position.set(width - 0.12, 1.03, s * 0.066);
      this.pivot.add(eixo, alca);
    }
    for (const y of [0.25, 1.05, 1.85]) peca(0.02, 0.09, 0.056, 0.008, y, metal);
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
  private screen: THREE.Mesh;
  private t = 0;
  private redraw = 0;
  private sound;
  private glow: LuzDeDentro;
  static CHANNELS = ['Novela das 8', 'Futebol: Verdão x Tubarão', 'Jornal da Noite', 'Desenho do Calango', 'Show do Bigode', 'Chuvisco'];

  constructor(
    private ctx: PropCtx,
    pos: THREE.Vector3,
    yaw: number,
    /** Telona: diverte quase o dobro. */
    grande = false,
  ) {
    this.canvas.width = 160;
    this.canvas.height = 120;
    this.c2d = this.canvas.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.screenMat = new THREE.MeshBasicMaterial({ map: this.tex });

    const sala = ctx.b.salaEm(pos)!;
    sala.m.em(pos.x, pos.y, pos.z, yaw, () => (grande ? telona(sala.m) : tvDeTubo(sala.m)));
    // a imagem fica na frente do tubo apagado e só aparece ligada
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(0.53, 0.4), this.screenMat);
    this.screen.position.set(pos.x - 0.04 * Math.cos(yaw) + 0.226 * Math.sin(yaw), pos.y + 0.31, pos.z + 0.04 * Math.sin(yaw) + 0.226 * Math.cos(yaw));
    if (grande) {
      this.screen.scale.set(0.92 / 0.53, 2, 1);
      this.screen.position.set(pos.x + 0.302 * Math.sin(yaw), pos.y + 0.86, pos.z + 0.302 * Math.cos(yaw));
    }
    this.screen.rotation.y = yaw;
    this.screen.visible = false;
    ctx.b.scene.add(this.screen);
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
    ctx.meter?.add(grande ? 170 : 80, pos, () => this.on, () => this.toggle());
    ctx.needs?.addSource('diversao', pos, 5, grande ? 36 : 20, () => this.on);
  }

  /** Ações (também usadas pelo sofá, para mexer na TV sentado). */
  actions(): Action[] {
    const list: Action[] = [{ label: this.on ? 'Desligar a TV' : 'Ligar a TV', run: () => this.toggle() }];
    if (this.on) list.push({ label: 'Mudar de canal', run: () => this.next() });
    else list.push(...(this.ctx.fita?.naTv(this.ctx, () => !this.on && this.toggle()) ?? []));
    return list;
  }

  toggle(): void {
    if (!this.on && !hasPower(this.ctx, this.glow.position)) return;
    this.on = !this.on;
    this.screen.visible = this.on;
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
    const chuvisco = this.channel === TubeTV.CHANNELS.length - 1;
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
      const msg = 'BAIRRO REAL: CHUVA ALAGA RUAS NA PERIFERIA • LAN HOUSE VIRA FEBRE NOS BAIRROS • ';
      c.fillText(msg + msg, -((t * 40) % 420), 114);
    } else if (this.channel === 3) {
      // desenho: um calango de óculos escuros correndo do urubu na caatinga
      c.fillStyle = '#7fd0f2';
      c.fillRect(0, 0, W, H);
      c.fillStyle = '#ffd94a';
      c.beginPath();
      c.arc(132, 24, 13, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#e0a04c';
      c.fillRect(0, 86, W, 34);
      c.fillStyle = '#2f8f3a';
      for (let i = 0; i < 4; i++) {
        const x = ((i * 58 - t * 46) % 232 + 232) % 232 - 30;
        c.fillRect(x, 54, 9, 36);
        c.fillRect(x - 9, 62, 9, 6);
        c.fillRect(x - 9, 54, 5, 10);
        c.fillRect(x + 9, 68, 9, 6);
        c.fillRect(x + 13, 58, 5, 12);
      }
      const pulo = Math.abs(Math.sin(t * 7)) * 7;
      c.fillStyle = '#57b02e';
      c.beginPath();
      c.ellipse(72, 84 - pulo, 20, 7, 0, 0, Math.PI * 2);
      c.ellipse(94, 77 - pulo, 9, 7, 0, 0, Math.PI * 2);
      c.fill();
      c.lineWidth = 4;
      c.strokeStyle = '#57b02e';
      c.beginPath();
      c.moveTo(54, 85 - pulo);
      c.quadraticCurveTo(38, 88 - pulo, 30, 78 - pulo + Math.sin(t * 9) * 5);
      for (const [x, f] of [[62, 0], [82, 1]]) c.moveTo(x, 88 - pulo), c.lineTo(x + Math.sin(t * 14 + f * 3) * 8, 97);
      c.stroke();
      c.fillStyle = '#111';
      c.fillRect(90, 72 - pulo, 12, 4);
      c.fillStyle = '#26221f';
      const bate = Math.sin(t * 6) * 9;
      c.beginPath();
      c.moveTo(20, 34 + bate);
      c.lineTo(34, 30);
      c.lineTo(48, 34 + bate);
      c.lineTo(36, 38);
      c.fill();
    } else if (this.channel === 4) {
      // auditório: apresentador de bigode, bailarinas e a roleta
      c.fillStyle = '#5a1f7a';
      c.fillRect(0, 0, W, H);
      for (let i = 0; i < 16; i++) {
        c.fillStyle = (i + Math.floor(t * 4)) % 2 ? '#ffd21f' : '#ff5a8a';
        c.fillRect(i * 10 + 2, 3, 6, 6);
      }
      for (let i = 0; i < 8; i++) {
        c.fillStyle = ['#ffd21f', '#e0392f', '#2f9fe0', '#3fae4a'][i % 4];
        c.beginPath();
        c.moveTo(120, 48);
        c.arc(120, 48, 27, t * 2.2 + (i * Math.PI) / 4, t * 2.2 + ((i + 1) * Math.PI) / 4);
        c.fill();
      }
      c.fillStyle = '#2a2140';
      c.fillRect(0, 96, W, 24);
      c.fillStyle = '#f2f2ee';
      c.fillRect(40, 58, 30, 42);
      c.fillStyle = '#c98a60';
      c.beginPath();
      c.arc(55, 44, 13, 0, Math.PI * 2);
      c.fill();
      c.fillRect(68, 60 + Math.sin(t * 5) * 6, 18, 6);
      c.fillStyle = '#1c130e';
      c.fillRect(43, 30, 24, 7);
      c.fillRect(47, 48, 16, 5);
      c.fillStyle = '#fff';
      c.font = 'bold 11px Arial';
      c.fillText(Math.floor(t / 2.5) % 2 ? 'RODA A ROLETA!' : 'VALE UM FOGÃO!', 10, 113);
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
  private blades: THREE.Object3D;
  private head: THREE.Object3D;
  private t = 0;
  private sound;

  constructor(ctx: PropCtx, pos: THREE.Vector3, yaw: number) {
    const sala = ctx.b.salaEm(pos)!;
    sala.m.em(pos.x, pos.y, pos.z, yaw, () => peDeVentilador(sala.m));
    const eixo: [number, number, number] = [pos.x, pos.y + 1.2, pos.z];
    this.head = sala.movel(eixo, cabecaDeVentilador);
    this.head.rotation.y = yaw;
    this.blades = sala.movel(eixo, (m) => helice(m, '#2f6fb5'));
    this.blades.position.set(0, 0, 0.04);
    this.head.add(this.blades);
    ctx.b.scene.add(this.head);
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
export function radio(ctx: PropCtx, pos: THREE.Vector3, yaw: number, torre = false): void {
  const sala = ctx.b.salaEm(pos)!;
  sala.m.em(pos.x, pos.y, pos.z, yaw, () => (torre ? torreDeSom(sala.m) : som(sala.m)));
  const display = sala.movel(torre ? [pos.x + Math.sin(yaw) * 0.045, pos.y + 0.32, pos.z + Math.cos(yaw) * 0.045] : [pos.x, pos.y, pos.z], (m) =>
    m.aceso(TELA_ACESA, () => {
      m.mat('liso');
      m.quad([-0.1, 0.17, 0.1385], [0.1, 0.17, 0.1385], [0.1, 0.23, 0.1385], [-0.1, 0.23, 0.1385], '#1f7a2c');
      for (let i = 0; i < 4; i++) m.quad([-0.075 + i * 0.035, 0.18, 0.139], [-0.053 + i * 0.035, 0.18, 0.139], [-0.053 + i * 0.035, 0.22, 0.139], [-0.075 + i * 0.035, 0.22, 0.139], '#8dff9a');
    }),
  );
  display.rotation.y = yaw;
  display.visible = false;
  ctx.b.scene.add(display);
  let on = false;
  let qual = 0;
  let falta = 0;
  // (cada estação só é preparada quando alguém sintoniza)
  const sons = new Map<number, LoopSound>();
  const toca = () => {
    for (const s of sons.values()) ctx.audio.setOn(s, false);
    if (!on) return;
    if (!sons.has(qual)) sons.set(qual, ctx.audio.loop(ESTACOES[qual].som, pos, 0.55, 14));
    ctx.audio.setOn(sons.get(qual)!, true);
    falta = 2;
  };
  const diz = () => ctx.hud.toast(`${ESTACOES[qual].nome}, com ${ESTACOES[qual].locutor}`, 3);
  ctx.salvo.parte('radio', { guarda: () => ({ estacao: qual }), volta: (d) => void (qual = inteiro(d.estacao, 0, 0, ESTACOES.length - 1)) });
  const turnOff = () => {
    on = false;
    toca();
    display.visible = false;
  };
  ctx.meter?.add(20, pos, () => on, turnOff);
  ctx.needs?.addSource('diversao', pos, 7, torre ? 18 : 10, () => on);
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
          toca();
          display.visible = on;
          ctx.audio.oneShot('click', pos);
          if (on) diz();
        },
      },
      ...(on ? [{ label: 'Mudar de estação', run: () => {
        qual = (qual + 1) % ESTACOES.length;
        toca();
        ctx.audio.oneShot('click', pos);
        diz();
      } }] : []),
    ],
  });
  // quem está perto ouve o locutor
  ctx.ix.onUpdate((dt) => {
    if (!on || !ctx.radio) return;
    falta -= dt;
    const p = ctx.player.feet();
    if (falta > 0 || Math.hypot(p.x - pos.x, p.z - pos.z) > 6) return;
    const t = ctx.radio.proxima(qual);
    ctx.radio.diz(qual, t);
    falta = 14 + t.length * 0.07;
  });
}

/** Torneira (pia da cozinha, pia do banheiro): o bico em `spout`; nasce na altura `base`, `vai` metros atrás dele. */
export function faucet(ctx: PropCtx, spout: THREE.Vector3, yaw: number, name: string, base: number, vai: number, chao = base - 0.862): void {
  const sala = ctx.b.salaEm(spout)!;
  sala.m.em(spout.x, base, spout.z, yaw, () => torneira(sala.m, 0, 0, -vai, undefined, vai));
  const handle = sala.movel([spout.x - Math.sin(yaw) * vai, base + 0.262, spout.z - Math.cos(yaw) * vai], (m) => {
    m.mat('liso', 0, { brilho: 0.5 });
    for (const a of [0, Math.PI / 2]) m.em(0, 0, 0, a, () => m.bloco([0.06, 0.012, 0.014], [0, 0, 0], '#d23a2e', { tapa: false }));
    m.cilindro(0.014, 0.012, 0.02, [0, -0.002, 0], '#d23a2e', { lados: 7, tapa: false });
  });
  const water = new THREE.Mesh(
    new THREE.CylinderGeometry(0.009, 0.014, 0.32, 8),
    new THREE.MeshStandardMaterial({ color: '#d6eefa', transparent: true, opacity: 0.6, roughness: 0.05 }),
  );
  water.position.set(spout.x, base + 0.06, spout.z);
  water.visible = false;
  ctx.b.scene.add(handle, water);
  const sound = ctx.audio.loop('water', spout, 0.35, 8);
  let open = false;
  const poe = (sim: boolean): boolean => {
    if (sim === open) return true;
    if (sim && !hasWater(ctx, spout)) return false;
    open = sim;
    water.visible = open;
    ctx.audio.setOn(sound, open);
    handle.rotation.y += Math.PI / 2;
    return true;
  };
  ctx.agua?.add(300, spout, () => open, () => poe(false));
  const bath = name.toLowerCase().includes('banheiro');
  // em pé na frente da pia, virado para ela
  const pe = v(spout.x + Math.sin(yaw) * 0.52, chao + 0.005, spout.z + Math.cos(yaw) * 0.52);
  const sai = v(spout.x + Math.sin(yaw) * 0.64, chao + 0.03, spout.z + Math.cos(yaw) * 0.64);
  const olha = yaw + Math.PI;
  /** Os dentes valem duas vezes por dia: de manhã e de noite. */
  let escovou = -1;
  const metade = () => Math.floor(ctx.clock.minutes / 720);
  if (bath) ctx.salvo.parte('dentes', { guarda: () => ({ em: escovou }), volta: (d) => void (escovou = inteiro(d.em, -1, -1)) });
  const dentes: Action = {
    label: 'Escovar os dentes',
    run: () => {
      if (!hasWater(ctx, spout)) return;
      escova(ctx, pe, olha, sai, poe, () => {
        const nova = escovou !== metade();
        escovou = metade();
        ctx.needs?.add('higiene', nova ? 15 : 2);
        ctx.hud.toast(nova ? 'Dentes limpos e hálito de hortelã!' : 'Já estavam brilhando. De novo só mais tarde.');
      });
    },
  };
  // deixou aberta e foi embora: ele lembra (a conta vem)
  let longe = false;
  ctx.ix.onUpdate(() => {
    if (!open) return void (longe = false);
    const p = ctx.player.feet();
    if (longe || Math.hypot(p.x - spout.x, p.z - spout.z) < 9) return;
    longe = true;
    ctx.hud.toast(`Você deixou a torneira aberta! Olha a conta de água...`, 4);
  });
  ctx.ix.add({
    name,
    pos: spout.clone().add(v(Math.sin(yaw) * 0.45, 0, Math.cos(yaw) * 0.45)),
    radius: 1.1,
    actions: () => {
      const list: Action[] = [
        {
          label: open ? 'Fechar a torneira' : 'Abrir a torneira',
          run: () => void poe(!open),
        },
      ];
      if (!open && bath) list.unshift(dentes);
      if (open) {
        list.push(
          bath
            ? {
                label: 'Lavar o rosto',
                run: () => lava(ctx, pe, olha, sai, 'rosto', spout, () => {
                  ctx.needs?.add('higiene', 12);
                  ctx.needs?.add('calor', -10);
                  ctx.hud.toast('Lavou o rosto. Que refresco!');
                }),
              }
            : {
                label: 'Lavar as mãos',
                run: () => lava(ctx, pe, olha, sai, 'maos', spout, () => {
                  ctx.needs?.add('higiene', 6);
                  ctx.hud.toast('Mãos lavadas.');
                }),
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
export function shower(ctx: PropCtx, head: THREE.Vector3, floorY: number, roupas?: Roupas): void {
  const sala = ctx.b.salaEm(head)!;
  sala.m.em(head.x, head.y, head.z, Math.PI / 2, () => chuveiro(sala.m, head.x - sala.o.x0));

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
  const poe = (sim: boolean): void => {
    on = sim;
    drops.visible = sim;
    ctx.audio.setOn(sound, sim);
  };
  const quente = () => !ctx.meter || ctx.meter.powered(head);
  // chuveiro elétrico: o vilão da conta de luz (sem luz, a água sai fria)
  ctx.meter?.add(4500, head, () => on && quente());
  ctx.agua?.add(360, head, () => on, () => poe(false));
  const under = v(head.x, floorY, head.z);
  ctx.needs?.addSource('higiene', under, 0.75, 480, () => on);
  ctx.needs?.addSource('calor', under, 0.75, -400, () => on, true);
  let cleanToast = false;
  const pe = v(head.x + 0.13, floorY + 0.028, head.z + 0.05);
  const toma: Action = {
    label: 'Tomar banho',
    run: () => {
      if (!hasWater(ctx, head)) return;
      const frio = !quente();
      banho(ctx, pe, Math.PI / 2, v(head.x + 1.25, floorY + 0.03, head.z + 0.4), poe, () => {
        const limpa = roupas?.troca();
        ctx.needs?.add('higiene', 100);
        ctx.needs?.add('calor', frio ? -50 : -35);
        ctx.needs?.add('energia', 3);
        ctx.agua?.gasta(35);
        if (!frio) ctx.meter?.gasta(0.5);
        ctx.hud.toast(`${frio ? 'Banho frio de arrepiar! Mas limpou.' : 'Banho tomado! Limpinho e fresquinho.'}${limpa ? ' E de roupa limpa.' : roupas?.suja ? ' Só falta uma roupa limpa...' : ''}`, 4);
      });
    },
  };
  ctx.ix.onUpdate(() => {
    if (!on || !ctx.needs || ctx.player.anchor) return;
    const p = ctx.player.feet();
    const close = Math.hypot(p.x - head.x, p.z - head.z) < 0.75;
    if (close && ctx.needs.higiene >= 99 && !cleanToast) {
      cleanToast = true;
      ctx.hud.toast('Banho tomado! Limpinho e fresquinho. Desliga o chuveiro pra não gastar luz nem água.');
    }
    if (!close) cleanToast = false;
  });
  ctx.ix.add({
    name: 'Chuveiro',
    pos: v(head.x + 0.5, floorY + 1.0, head.z),
    radius: 1.3,
    actions: () => [
      ...(on ? [] : [toma]),
      {
        label: on ? 'Desligar o chuveiro' : 'Ligar o chuveiro',
        run: () => {
          if (!on && !hasWater(ctx, head)) return;
          poe(!on);
          if (on) ctx.hud.toast(quente() ? 'Chuveiro ligado no "inverno". Entre debaixo dele. Cuidado com as contas de luz e de água!' : 'Sem luz, a água sai fria. Coragem!');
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

/** Fogão de 4 bocas. Devolve quantas bocas estão acesas e onde fica a panela. */
export function stove(ctx: PropCtx, pos: THREE.Vector3, yaw: number): { lit: () => number; pan: THREE.Mesh; fogo: (sim: boolean) => void; pe: THREE.Vector3; olha: number } {
  const f = { x: pos.x, z: pos.z, rotY: yaw };
  const sala = ctx.b.salaEm(pos)!;
  sala.m.em(pos.x, pos.y, pos.z, yaw, () => fogao(sala.m));
  ctx.b.physics.addStaticBox([0.6, 0.87, 0.6], [pos.x, pos.y + 0.435, pos.z], yaw);
  const burners: THREE.Vector3[] = [];
  const flames: THREE.Mesh[] = [];
  const flameMat = new THREE.MeshBasicMaterial({ color: '#4f8dff', transparent: true, opacity: 0.85 });
  for (const [lx, lz] of [
    [-0.14, 0.14],
    [0.14, 0.14],
    [-0.14, -0.14],
    [0.14, -0.14],
  ]) {
    const [wx, wz] = ctx.b.toWorld(f, lx, lz);
    const p = v(wx, pos.y + 0.875, wz);
    burners.push(p);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.08, 12, 1, true), flameMat);
    flame.position.copy(p).add(v(0, 0.04, 0));
    flame.visible = false;
    ctx.b.scene.add(flame);
    flames.push(flame);
  }
  // panela na boca da frente
  const p0 = burners[0];
  const pan = sala.movel([p0.x, p0.y + 0.1, p0.z], (m) => {
    m.mat('inox');
    m.torno([[0.1, -0.078], [0.112, -0.066], [0.114, 0.056], [0.12, 0.06]], [0, 0, 0], '#d3d8dc', 14);
    m.torno([[0.112, 0.06], [0.108, -0.05], [0.001, -0.05]], [0, 0, 0], '#a9b0b5', 14);
    m.mat('liso');
    m.cano([[0.112, 0.03, 0], [0.17, 0.035, 0], [0.3, 0.05, 0]], 0.011, '#1d1d1f', 6);
  });
  pan.rotation.y = yaw - 0.5;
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
    // (a panela vem primeiro: é nela que se cozinha)
    passagem: 0.7,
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
  const fogo = (sim: boolean) => {
    if (sim === lit > 0) return;
    lit = sim ? 1 : 0;
    apply();
    ctx.audio.oneShot(sim ? 'ignite' : 'click', burners[0]);
  };
  return { lit: () => lit, pan, fogo, pe: v(p0.x + Math.sin(yaw) * 0.52, pos.y + 0.005, p0.z + Math.cos(yaw) * 0.52), olha: yaw + Math.PI };
}

/** Geladeira: abre a porta, luz acende dentro, dá para beber água gelada. */
export function fridge(ctx: PropCtx, pos: THREE.Vector3, yaw: number, { cor, watts = 120, frutas = 4 }: { cor?: string; watts?: number; frutas?: number } = {}): void {
  const f = { x: pos.x, z: pos.z, rotY: yaw };
  const sala = ctx.b.salaEm(pos)!;
  sala.m.em(pos.x, pos.y, pos.z, yaw, () => {
    const m = sala.m;
    geladeira(m, cor);
    // garrafas de água de vidro, reaproveitadas
    m.mat('liso', 0, { brilho: 0.8 });
    for (const [x, z] of [[-0.02, 0.1], [0.08, 0.02]]) m.torno([[0.04, 0], [0.042, 0.16], [0.018, 0.21], [0.018, 0.26]], [x, 0.75, z], '#a9d8ea', 9);
  });
  {
    const [cx, cz] = ctx.b.toWorld(f, 0, -0.02);
    ctx.b.physics.addStaticBox([0.7, 1.7, 0.66], [cx, pos.y + 0.85, cz], yaw);
  }
  // meia melancia, enquanto tiver
  const [mx, mz] = ctx.b.toWorld(f, 0.14, 0.08);
  const melon = sala.movel([mx, pos.y + 0.43, mz], (m) => {
    m.mat('tinta', 0, { brilho: 0.3 });
    m.torno([[0.04, 0.005], [0.1, 0.035], [0.13, 0.09], [0.135, 0.13]], [0, 0, 0], '#2f7a2c', 14);
    m.disco(0.134, [0, 0.13, 0], '#e8efc0', 14);
    m.disco(0.12, [0, 0.131, 0], '#e0392f', 14);
    for (let i = 0; i < 9; i++) m.fofo([0.009, 0.004, 0.014], [Math.sin(i * 2.4) * (0.03 + i * 0.008), 0.131, Math.cos(i * 2.4) * (0.03 + i * 0.008)], '#1d1512', { m: 1, tapa: false });
  });
  ctx.b.scene.add(melon);

  // porta com dobradiça do lado esquerdo (visto de frente)
  const [hx, hz] = ctx.b.toWorld(f, -0.35, 0.31);
  const pivot = sala.movel([hx, pos.y, hz], (m) => portaDaGeladeira(m, cor));
  pivot.rotation.y = yaw;
  ctx.b.scene.add(pivot);
  const light = new LuzDeDentro('#eaf6ff', 0, 1.6, 2);
  const [lx, lz] = ctx.b.toWorld(f, 0, 0.1);
  light.position.set(lx, pos.y + 1.4, lz);

  let open = false;
  let angle = 0;
  let melancia = frutas;
  ctx.meter?.add(watts, pos, () => true); // geladeira fica sempre ligada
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
            if (!ctx.comer?.mostra('copo_agua')) ctx.audio.oneShot('drink', pos);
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
                melon.visible = melancia > 0;
                ctx.comer?.mostra('melancia');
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

/** Quantos copos cabem no filtro de barro, e os litros para encher. */
const COPOS = 12;

/** Filtro de barro: o jeito cearense de ter água fresquinha. Seca, e enche na torneira (se tiver água). */
export function clayFilter(ctx: PropCtx, pos: THREE.Vector3, yaw: number): void {
  const sala = ctx.b.salaEm(pos)!;
  sala.m.em(pos.x, pos.y, pos.z, yaw, () => filtroDeBarro(sala.m));
  let copos = COPOS;
  ctx.salvo.parte('barro', { guarda: () => ({ copos }), volta: (d) => void (copos = inteiro(d.copos, COPOS, 0, COPOS)) });
  const tem = () => (copos ? `${copos} ${copos === 1 ? 'copo' : 'copos'}` : 'seco');
  const it = {
    name: 'Filtro de barro',
    pos: pos.clone().add(v(Math.sin(yaw) * 0.5, 0.4, Math.cos(yaw) * 0.5)),
    radius: 1.1,
    actions: (): Action[] => {
      const bebe: Action = {
        label: `Beber água (${tem()})`,
        run: () => {
          copos--;
          if (!ctx.comer?.mostra('copo_agua')) ctx.audio.oneShot('drink', pos);
          ctx.needs?.add('sede', 35);
          ctx.hud.toast(!copos ? 'Era o último copo: o filtro secou.' : ctx.agua?.cut ? `Água fresquinha do barro. Sobram ${tem()}: economize!` : 'Água fresquinha do filtro de barro.');
        },
      };
      const enche: Action = {
        label: 'Encher o filtro',
        run: () => {
          if (!hasWater(ctx, pos)) return;
          ctx.agua?.gasta((COPOS - copos) * 0.4);
          copos = COPOS;
          ctx.audio.oneShot('flush', pos);
          ctx.hud.toast('Filtro cheio até a boca.');
        },
      };
      return [...(copos ? [bebe] : []), ...(copos < COPOS ? [enche] : [])];
    },
  };
  ctx.ix.add(it);
}

// ------------------------------------------------------------------ guarda-roupa

/**
 * Guarda-roupa de duas portas. Abre, mostra as roupas penduradas e deixa
 * trocar de roupa. Frente voltada para `yaw`. `tem` diz quais já são do jogador (as da loja, só depois
 * de compradas).
 */
export function wardrobe(ctx: PropCtx, pos: THREE.Vector3, yaw: number, outfits: Outfit[], tem: (o: Outfit) => boolean = () => true, monta?: () => void): void {
  const f = { x: pos.x, z: pos.z, rotY: yaw };
  const W = 1.4;
  const H = 2.0;
  const D = 0.6;
  const cor = '#b07a4a';
  const sala = ctx.b.salaEm(pos)!;
  // fechado para o personagem não entrar no armário
  ctx.b.physics.addStaticBox([W, H, D], [pos.x, pos.y + H / 2, pos.z], yaw);
  sala.m.em(pos.x, pos.y, pos.z, yaw, () => {
    guardaRoupa(sala.m, W, H, D, cor);
    const penduradas = outfits.filter(tem);
    penduradas.forEach((o, i) => {
      const x = -W / 2 + 0.2 + i * ((W - 0.4) / Math.max(1, penduradas.length - 1));
      roupaNoCabide(sala.m, x, H - 0.3, o.shirtless ? '#e8e2d0' : o.shirt, null);
      roupaNoCabide(sala.m, x + 0.08, H - 0.3, o.shorts === '#2f4f86' ? '#ffffff' : o.shorts, o.shorts === '#2f4f86' ? PANO.jeans : null);
    });
  });
  // portas; a da direita tem espelho
  const leaves = ([-1, 1] as const).map((side) => {
    const [hx, hz] = ctx.b.toWorld(f, side * (W / 2), D / 2);
    const leaf = sala.movel([hx, pos.y + 0.1, hz], (m) => folhaDeArmario(m, W / 2, H - 0.16, side > 0 ? -1 : 1, cor, side > 0));
    leaf.rotation.y = yaw;
    ctx.b.scene.add(leaf);
    return leaf;
  });

  let open = false;
  let angle = 0;
  /** A roupa do corpo (com o uniforme do trabalho, -1: a próxima é a primeira). */
  const vestida = () => outfits.indexOf(meu.prova?.roupa ?? meu.noBanho ?? ctx.player.look.outfit);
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
        let k = vestida();
        do k = (k + 1) % outfits.length;
        while (!tem(outfits[k]));
        const next = outfits[k];
        list.push({
          label: `Vestir: ${next.name}`,
          run: () => {
            // roupa de boné: ele volta para a cabeça
            ctx.player.look.mudaAparencia({ semBone: false });
            ctx.player.look.setOutfit(next);
            ctx.hud.toast(`Você vestiu: ${next.name}.`);
          },
        });
        if (monta) list.splice(1, 0, { label: 'Escolher as peças', run: monta });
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
