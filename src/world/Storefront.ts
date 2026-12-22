import * as THREE from 'three';
import { interiorWallTexture, plaqueTexture, steelDoorTexture } from './textures';
import { RoomLight, type PropCtx } from '../interaction/props';
import { cor } from './city/malha';
import { quartoComLuz } from './city/luz';
import { juntaObjeto } from './bake';
import { novoComodo } from './comodos';
import { FRENTE, FUNDO, batentes, fachadaDeLoja, pinturaDeDentro, type Loja } from './lojas';
import { hoursText, isOpen, isOpenNow, nextOpening, placeInfo, type PlaceHours, type PlaceId } from '../economy/Schedule';

export interface StorefrontOpts {
  id: PlaceId;
  /** Centro em x; a frente fica em z = -9 (avenida) e o fundo em z = -19. */
  cx: number;
  w: number;
  /** Cor da fachada e da barra pintada embaixo. */
  ext: string;
  barra: string;
  /** Como é o desenho do interior visto de longe. */
  dentro: Loja['dentro'];
  int: string;
  floor: string;
  sign: string;
  sub: string;
  signBg: string;
  signFg: string;
  /** Quem avisa que vai fechar. */
  owner: string;
}

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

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
  /** Está atendendo agora? */
  open: boolean;
  /** 0 = porta enrolada em cima, 1 = fechada até o chão. */
  shut: number;
  readonly lights: RoomLight[] = [];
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
    const openW = Math.min(5, w - 3);
    const openH = 2.6;
    const T = 0.2;
    this.info = placeInfo(o.id);

    // o interior (até as paredes por dentro) só aparece para quem olha de frente, com a porta aberta
    const comodo = novoComodo({
      nome: this.info.nome,
      x0,
      z0: zb,
      x1,
      z1: zf,
      topo: H,
      ve: (c) => this.shut < 0.95 && c.z > zf - 0.5 && c.z < zf + 15 && Math.abs(c.x - cx) < openW / 2 + 1 + (c.z - zf) * 1.3,
      luz: () => (this.open ? 0.55 : 0.04),
    });
    b.comodos.push(comodo);
    quartoComLuz(x0, zb, x1, zf + 0.6);

    // ---------- por fora: a mesma fachada das outras lojas ----------
    const v0 = cx - openW / 2;
    const v1 = cx + openW / 2;
    fachadaDeLoja(b, { x0, x1, vao: [v0, v1, openH], piso: F, cor: o.ext, barra: o.barra, h: H, letreiro: { nome: o.sign, sub: o.sub, bg: o.signBg, fg: o.signFg } });
    batentes(b, v0, v1, F, openH, T, cor(o.ext).multiplyScalar(0.8));
    const sideW = (w - openW) / 2;
    b.plane(1.1, 0.64, [x1 - sideW / 2, 1.75, zf + 0.05], plaqueTexture(['HORÁRIO', ...hoursText(this.info).split(' · ')]));
    b.fundo(openW, openH, [cx, F + openH / 2, zf - T - 0.02], pinturaDeDentro(o.dentro, 57 + Math.round(cx)), comodo);

    // ---------- por dentro ----------
    const int = b.texMat(interiorWallTexture(o.int));
    const edge = b.mat('#e0dccb');
    b.em(comodo, () => {
      b.box([w, F, d], [cx, F / 2, zc], b.mat(o.floor, { roughness: 0.45 }));
      const parede = (size: [number, number, number], pos: [number, number, number], mats: THREE.Material[], fino: 'x' | 'z') => {
        b.box(size, pos, mats, { shadow: false });
        // (a sombra entra um pouco no teto, para não sobrar fresta)
        b.casca([size[0], size[1] + 0.08, size[2]], [pos[0], pos[1] + 0.04, pos[2]], fino);
      };
      parede([w, H, T], [cx, H / 2, zb + T / 2], [edge, edge, edge, edge, int, edge], 'z');
      parede([T, H, d], [x0 + T / 2, H / 2, zc], [int, edge, edge, edge, edge, edge], 'x');
      parede([T, H, d], [x1 - T / 2, H / 2, zc], [edge, int, edge, edge, edge, edge], 'x');
      // um dedo para trás do batente, para as duas beiradas não disputarem o mesmo lugar
      const g = 0.008;
      parede([sideW - g, H, T], [x0 + (sideW - g) / 2, H / 2, zf - T / 2], [edge, edge, edge, edge, edge, int], 'z');
      parede([sideW - g, H, T], [x1 - (sideW - g) / 2, H / 2, zf - T / 2], [edge, edge, edge, edge, edge, int], 'z');
      parede([openW + 2 * g, H - openH - F - g, T], [cx, F + openH + g + (H - openH - F - g) / 2, zf - T / 2], [edge, edge, edge, edge, edge, int], 'z');
      b.box([w, 0.15, d], [cx, H + 0.075, zc], [edge, edge, edge, b.mat('#f2eee2', { emissive: '#3a3a36' }), edge, edge], { shadow: false });
      b.casca([w - 0.04, 0.15, d - 0.04], [cx, H + 0.075, zc], 'y');
    });

    // porta de aço: topo fixo, "desce" escalando
    const doorGeo = new THREE.BoxGeometry(openW, 1, 0.05);
    doorGeo.translate(0, -0.5, 0);
    const door = new THREE.Mesh(doorGeo, new THREE.MeshLambertMaterial({ map: steelDoorTexture() }));
    door.position.set(cx, F + openH, zf - 0.07);
    door.castShadow = true;
    b.scene.add(door);
    const doorCollider = b.physics.addStaticBox([openW, openH, 0.1], [cx, F + openH / 2, zf - 0.07]);

    // luzes (uma a cada ~5 m)
    const n = Math.max(1, Math.round(d / 5));
    for (let i = 0; i < n; i++) this.lights.push(new RoomLight(ctx, v(cx, H - 0.06, zb + (d / n) * (i + 0.5)), '#f4f7ff'));

    this.open = isOpenNow(this.info, ctx.clock);
    this.shut = this.open ? 0 : 1;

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
      door.scale.y = THREE.MathUtils.lerp(0.08, openH, this.shut);
      doorCollider.setEnabled(this.shut > 0.6);
      for (const l of this.lights) if (l.on !== this.open) l.set(this.open);
    });
  }

  inside(p: THREE.Vector3): boolean {
    return p.x > this.x0 && p.x < this.x1 && p.z > this.zb && p.z < this.zf + 0.2;
  }
}

/** Fileiras de produtos coloridos numa prateleira (um InstancedMesh só). */
export function shelfProducts(
  b: PropCtx['b'],
  x0: number,
  x1: number,
  z: number,
  ys: number[],
  colors: string[],
  seed = 7,
  /** Prateleira encostada numa parede lateral (fileira ao longo de z). */
  alongZ = false,
): void {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.6 });
  const count = ys.length * Math.ceil((x1 - x0) / 0.15);
  const inst = new THREE.InstancedMesh(geo, mat, count);
  const m = new THREE.Matrix4();
  const col = new THREE.Color();
  let k = 0;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const y of ys) {
    let x = x0;
    while (x < x1 && k < count) {
      const w = 0.12 + rnd() * 0.18;
      const h = 0.15 + rnd() * 0.28;
      const depth = 0.18 + rnd() * 0.15;
      if (alongZ) {
        m.makeScale(depth, h, w);
        m.setPosition(z, y + h / 2, x + w / 2);
      } else {
        m.makeScale(w, h, depth);
        m.setPosition(x + w / 2, y + h / 2, z);
      }
      inst.setMatrixAt(k, m);
      inst.setColorAt(k, col.set(colors[Math.floor(rnd() * colors.length)]));
      x += w + 0.03;
      k++;
    }
  }
  inst.count = k;
  inst.castShadow = true;
  b.scene.add(inst);
}

/** Ventilador de teto. Gira enquanto a loja está aberta e o interruptor ligado. */
export class CeilingFan {
  enabled = true;
  private speed = 0;
  private wasOn = false;

  constructor(ctx: PropCtx, pos: THREE.Vector3, power: () => boolean) {
    const b = ctx.b;
    const g = new THREE.Group();
    g.position.copy(pos);
    const metal = b.mat('#d9d6cc', { roughness: 0.4 });
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.35, 6), metal);
    rod.position.y = 0.17;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.12, 12), metal);
    g.add(rod, hub);
    const blades = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.015, 0.13), b.mat('#8a5a35'));
      bl.position.x = 0.36;
      const arm = new THREE.Group();
      arm.rotation.y = (i * Math.PI * 2) / 3;
      arm.add(bl);
      blades.add(arm);
    }
    blades.position.y = -0.04;
    juntaObjeto(blades);
    g.add(blades);
    b.movel(g, [blades]);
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
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.02), ctx.b.mat('#f3f0e6'));
  plate.position.copy(pos);
  plate.rotation.y = normalYaw;
  ctx.b.fixa(plate);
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
