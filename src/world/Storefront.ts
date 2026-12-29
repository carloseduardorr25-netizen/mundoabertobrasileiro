import type { Atendente } from './comercio/gente';
import * as THREE from 'three';
import { plaqueTexture } from './textures';
import { RoomLight, type PropCtx } from '../interaction/props';
import { cor } from './city/malha';
import { lugarFechado, quartoComLuz } from './city/luz';
import { novoComodo } from './comodos';
import { hasteDeVentilador, pasDeVentilador, tubo } from './dentro/moveis';
import type { Cor } from './dentro/molde';
import type { Sala, Vao } from './dentro/sala';
import type { Material } from './dentro/texturas';
import { FRENTE, FUNDO, PortasDeAco, batentes, fachadaDeLoja } from './lojas';
import { hoursText, isOpen, isOpenNow, nextOpening, placeInfo, type PlaceHours, type PlaceId } from '../economy/Schedule';

export interface StorefrontOpts {
  id: PlaceId;
  /** Centro em x; a frente fica em z = -9 (avenida) e o fundo em z = -19. */
  cx: number;
  w: number;
  /** Cor da fachada e da barra pintada embaixo. */
  ext: string;
  barra: string;
  /** Tem um andar em cima (moradia do dono). */
  andar?: boolean;
  /** Largura e altura da porta de aço (o padrão deixa uma parede de cada lado). */
  porta?: [number, number];
  sign: string;
  sub: string;
  signBg: string;
  signFg: string;
  /** Quem avisa que vai fechar. */
  owner: string;
  // ---------- por dentro ----------
  piso: [Material, Cor];
  /** Faixas da parede, de baixo para cima (a última vai até o teto). */
  paredes: { ate?: number; mat: Material; cor: Cor }[];
  teto: [Material, Cor];
  rodape?: Cor;
  /** Aberta para quem passa? (padrão: sim) Cor da lâmpada. */
  lampada?: string;
  forca?: number;
}

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const portas = new WeakMap<THREE.Scene, PortasDeAco>();

/**
 * Casca de uma loja de rua com interior (sem carregamento): piso, paredes,
 * teto, letreiro, placa de horário, porta de aço de enrolar e luz. Abre e
 * fecha sozinha pelo horário do JSON, mas não fecha com o jogador dentro.
 */
export class Storefront {
  readonly x0: number;
  readonly x1: number;
  readonly zb = FUNDO;
  readonly zf = FRENTE;
  readonly F = 0.16;
  readonly H = 3.6;
  readonly info: PlaceHours;
  /** Interior: piso, paredes, móveis e produtos parados. */
  readonly sala: Sala;
  /** Vão da porta: de onde a onde. */
  readonly v0: number;
  readonly v1: number;
  /** Está atendendo agora? */
  open: boolean;
  /** 0 = porta enrolada em cima, 1 = fechada até o chão. */
  shut: number;
  readonly lights: RoomLight[] = [];
  /** Quem está na loja (dono e fregueses). */
  readonly pessoas: Atendente[] = [];
  private warned = false;
  private warnedSoon = -1;

  constructor(
    ctx: PropCtx,
    readonly o: StorefrontOpts,
  ) {
    const b = ctx.b;
    const { cx, w } = o;
    const { zb, zf, F, H } = this;
    this.x0 = cx - w / 2;
    this.x1 = cx + w / 2;
    const { x0, x1 } = this;
    const d = zf - zb;
    const zc = (zf + zb) / 2;
    const [openW, openH] = o.porta ?? [Math.min(5, w - 3), 2.6];
    const T = 0.2;
    this.info = placeInfo(o.id);
    const v0 = (this.v0 = cx - openW / 2);
    const v1 = (this.v1 = cx + openW / 2);

    // o interior (até as paredes por dentro) só aparece para quem olha de frente e de perto, com a porta aberta
    const comodo = novoComodo({
      nome: this.info.nome,
      x0,
      z0: zb,
      x1,
      z1: zf,
      topo: H,
      ve: (c) => this.shut < 0.95 && c.z > zf - 0.5 && c.z < zf + 11 && Math.abs(c.x - cx) < openW / 2 + 1 + (c.z - zf) * 0.8,
      luz: () => (this.open ? 1 : 0.06),
    });
    b.comodos.push(comodo);
    quartoComLuz(x0, zb, x1, zf + 0.6);
    lugarFechado(x0, zb, x1, zf, H);

    // ---------- por fora: a mesma fachada das outras lojas ----------
    fachadaDeLoja(b, { x0, x1, vao: [v0, v1, openH], piso: F, cor: o.ext, barra: o.barra, h: H, andar: o.andar, letreiro: { nome: o.sign, sub: o.sub, bg: o.signBg, fg: o.signFg } });
    batentes(b, v0, v1, F, openH, T, cor(o.ext).multiplyScalar(0.8));
    const sideW = (w - openW) / 2;
    if (sideW > 1.15) b.plane(1.1, 0.64, [x1 - sideW / 2, 1.75, zf + 0.05], plaqueTexture(['HORÁRIO', ...hoursText(this.info).split(' · ')]));

    // ---------- por dentro ----------
    const vao: Vao = { eixo: 'z', p: zf - T, a0: v0, a1: v1, y0: F, y1: F + openH };
    const s = (this.sala = b.sala(comodo, { x0: x0 + T, z0: zb + T, x1: x1 - T, z1: zf - T, y0: F, y1: H, vaos: [vao], corDaLampada: o.lampada, forca: o.forca }));
    s.piso(...o.piso);
    s.teto(...o.teto);
    const rod = o.rodape ?? null;
    s.parede('norte', o.paredes, [], rod);
    s.parede('oeste', o.paredes, [], rod);
    s.parede('leste', o.paredes, [], rod);
    s.parede('sul', o.paredes, [[v0, v1, F, F + openH]], rod);
    b.retrato(s, vao);
    // física, e a sombra das paredes e do teto (o sol só entra pela porta)
    const parede = (size: [number, number, number], pos: [number, number, number], fino: 'x' | 'z') => {
      b.physics.addStaticBox(size, pos);
      // (a sombra entra um pouco no teto, para não sobrar fresta)
      b.casca([size[0], size[1] + 0.08, size[2]], [pos[0], pos[1] + 0.04, pos[2]], fino);
    };
    b.physics.addStaticBox([w, F, d], [cx, F / 2, zc]);
    parede([w, H, T], [cx, H / 2, zb + T / 2], 'z');
    parede([T, H, d], [x0 + T / 2, H / 2, zc], 'x');
    parede([T, H, d], [x1 - T / 2, H / 2, zc], 'x');
    parede([sideW, H, T], [x0 + sideW / 2, H / 2, zf - T / 2], 'z');
    parede([sideW, H, T], [x1 - sideW / 2, H / 2, zf - T / 2], 'z');
    parede([openW, H - openH - F, T], [cx, F + openH + (H - openH - F) / 2, zf - T / 2], 'z');
    b.physics.addStaticBox([w, 0.15, d], [cx, H + 0.075, zc]);
    b.casca([w - 0.04, 0.15, d - 0.04], [cx, H + 0.075, zc], 'y');

    // porta de aço
    let aco = portas.get(b.scene);
    if (!aco) portas.set(b.scene, (aco = new PortasDeAco(b.scene)));
    const porta = aco.nova(cx, openW, F + openH, openH, zf - 0.09);
    const doorCollider = b.physics.addStaticBox([openW, openH, 0.1], [cx, F + openH / 2, zf - 0.09]);

    // luzes: uma fila a cada ~5 m; loja larga leva dois tubos por fila
    const n = Math.max(1, Math.round(d / 5));
    for (let i = 0; i < n; i++) {
      const z = zb + (d / n) * (i + 0.5);
      const lado = w > 9.5 ? w / 4 : 0;
      this.lights.push(new RoomLight(ctx, v(cx - lado, H - 0.06, z), o.lampada));
      if (lado) {
        s.lampada([cx + lado, H - 0.06, z]);
        s.m.em(cx + lado, H - 0.06, z, 0, () => tubo(s.m));
      }
    }

    this.open = isOpenNow(this.info, ctx.clock);
    this.shut = this.open ? 0 : 1;
    let posta = -1;

    ctx.ix.add({
      name: `${this.info.nome} (fechada)`,
      pos: v(cx, F + 1.2, zf + 0.6),
      radius: 1.8,
      actions: () =>
        this.shut > 0.9
          ? [
              {
                label: 'Bater na porta',
                run: () => {
                  ctx.audio.oneShot('door', v(cx, 1, zf));
                  ctx.hud.toast(`Fechado. ${nextOpening(this.info, ctx.clock)}. (${hoursText(this.info)})`);
                },
              },
            ]
          : [],
    });

    ctx.ix.onUpdate((dt) => {
      const should = isOpenNow(this.info, ctx.clock);
      const playerInside = this.inside(ctx.player.feet());
      if (!should && this.open && playerInside) {
        if (!this.warned) {
          ctx.hud.toast(`${o.owner}: "Bora, macho, tô fechando!"`);
          this.warned = true;
        }
      } else {
        this.open = should;
        if (should) this.warned = false;
      }
      // aviso 15 minutos antes de fechar
      if (this.open && playerInside && !isOpen(this.info, ctx.clock.weekday, ctx.clock.hour + 0.25)) {
        if (this.warnedSoon !== ctx.clock.day) {
          this.warnedSoon = ctx.clock.day;
          ctx.hud.toast(`${o.owner}: "Daqui a pouco eu fecho, viu?"`);
        }
      }
      const target = this.open ? 0 : 1;
      this.shut += THREE.MathUtils.clamp(target - this.shut, -dt * 0.8, dt * 0.8);
      if (this.shut !== posta) {
        posta = this.shut;
        aco.poe(porta, 1 - this.shut);
        doorCollider.setEnabled(this.shut > 0.6);
        s.luz.aberta.value = 1 - this.shut;
        s.luz.ligado.value = this.open ? 1 : 0;
      }
      for (const l of this.lights) if (l.on !== this.open) l.set(this.open);
    });
  }

  inside(p: THREE.Vector3): boolean {
    return p.x > this.x0 && p.x < this.x1 && p.z > this.zb && p.z < this.zf + 0.2;
  }
}

/** Ventilador de teto. Gira enquanto a loja está aberta e o interruptor ligado. */
export class CeilingFan {
  enabled = true;
  private speed = 0;
  private wasOn = false;

  constructor(ctx: PropCtx, pos: THREE.Vector3, power: () => boolean) {
    const sala = ctx.b.salaEm(pos)!;
    sala.m.em(pos.x, pos.y, pos.z, 0, () => hasteDeVentilador(sala.m, sala.o.y1 - pos.y));
    const blades = sala.movel([pos.x, pos.y, pos.z], (m) => pasDeVentilador(m, '#a87b4e'));
    ctx.b.scene.add(blades);
    const sound = ctx.audio.loop('fan', pos, 0.12, 5);
    const floor = new THREE.Vector3(pos.x, 0.16, pos.z);
    ctx.needs?.addSource('calor', floor, 3.5, -25, () => this.speed > 4);
    ctx.ix.onUpdate((dt) => {
      const o = power() && this.enabled;
      this.speed += THREE.MathUtils.clamp((o ? 9 : 0) - this.speed, -dt * 3, dt * 3);
      blades.rotation.y += this.speed * dt;
      if (o !== this.wasOn) {
        ctx.audio.setOn(sound, o);
        this.wasOn = o;
      }
    });
  }
}

/** Interruptor de parede dos ventiladores de teto de uma loja. */
export function fanSwitch(ctx: PropCtx, pos: THREE.Vector3, normalYaw: number, fans: CeilingFan[], power: () => boolean): void {
  const m = ctx.b.salaEm(pos)!.m;
  m.em(pos.x, pos.y, pos.z, normalYaw, () => {
    m.mat('liso', 0, { brilho: 0.3 });
    m.bloco([0.09, 0.13, 0.012], [0, -0.065, 0], '#f3f0e6', { tapa: false });
    m.cilindro(0.02, 0.018, 0.018, [0, -0.01, 0.01], '#cfcabc', { lados: 8, tapa: false });
  });
  ctx.ix.add({
    name: 'Interruptor dos ventiladores',
    pos: pos.clone().add(new THREE.Vector3(Math.sin(normalYaw) * 0.3, 0, Math.cos(normalYaw) * 0.3)),
    radius: 1.2,
    actions: () =>
      power()
        ? [
            {
              label: fans[0].enabled ? 'Desligar os ventiladores' : 'Ligar os ventiladores',
              run: () => {
                const on = !fans[0].enabled;
                for (const f of fans) f.enabled = on;
                ctx.audio.oneShot('click', pos);
              },
            },
          ]
        : [],
  });
}

/** Compra rápida direto no objeto (garrafão, saco, freezer...). Paga na hora. */
export function quickBuy(
  ctx: PropCtx,
  name: string,
  pos: THREE.Vector3,
  items: { id: string; nome: string; preco: number; label?: string }[],
  open: () => boolean,
  seller: string,
): void {
  ctx.ix.add({
    name,
    pos,
    radius: 1.2,
    actions: () =>
      open()
        ? items.slice(0, 2).map((it) => ({
            label: `${it.label ?? `Comprar ${it.nome}`} (R$ ${(it.preco / 100).toFixed(2).replace('.', ',')})`,
            run: () => {
              if (!ctx.wallet.pay(it.preco)) {
                ctx.hud.toast(`${seller}: "Tá faltando dinheiro, macho."`);
                return;
              }
              ctx.wallet.addItem(it.id);
              ctx.audio.oneShot('click', pos);
              ctx.hud.toast(`Você comprou ${it.nome}. Tá na sacola.`);
            },
          }))
        : [],
  });
}
