import * as THREE from 'three';
import type { Builder } from './Builder';
import {
  azulejoTexture,
  calendarTexture,
  caquinhoTexture,
  ceramicTexture,
  interiorWallTexture,
  posterTexture,
} from './textures';
import { COL, cor } from './city/malha';
import { quartoComLuz } from './city/luz';
import { novoComodo } from './comodos';
import {
  Door,
  RoomLight,
  StandFan,
  TubeTV,
  bedLike,
  clayFilter,
  faucet,
  fridge,
  lightSwitch,
  radio,
  seat,
  shower,
  stove,
  wardrobe,
  type PropCtx,
} from '../interaction/props';
import { OUTFITS } from '../player/CharacterModel';
import { cooking } from '../interaction/cooking';
import type { Action } from '../interaction/Interaction';

/**
 * A casa alugada do jogador, na Rua do Calçamento (lado oeste, calçada alta). Por fora, o mesmo
 * acabamento das outras casas da cidade; por dentro, os cômodos com tudo que dá para usar.
 * Planta (vista de cima, frente para a rua = leste, +x):
 *
 *   z=13 ┌──────────────┬─────────────┐
 *        │   COZINHA    │    SALA     │ porta da rua
 *        │              ⌐             ⌐ (x=-6.5)
 *   z=20.3├────⌐─────────┼────⌐───────┤
 *        │   BANHEIRO   │   QUARTO    │
 *   z=27.3└──────────────┴─────────────┘
 *       x=-16.5       x=-11.2       x=-6.5
 */

export const HOUSE = {
  x0: -16.5,
  x1: -6.5,
  z0: 13,
  z1: 27.3,
  midX: -11.2,
  midZ: 20.3,
  floor: 0.47,
  wallH: 2.8,
};

const T = 0.15; // espessura da parede
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

interface Opening {
  a: number;
  b: number;
  bottom?: number;
  top?: number;
}

export function buildPlayerHouse(b: Builder, ctx: PropCtx): { spawn: THREE.Vector3; frontDoor: Door; bed: THREE.Vector3 } {
  const { x0, x1, z0, z1, midX, midZ, floor: F, wallH: H } = HOUSE;

  const edge = b.mat('#e9e2cf');
  const sala = b.texMat(interiorWallTexture('#f3e2b8'));
  const quarto = b.texMat(interiorWallTexture('#cfe3f0'));
  const cozinha = b.texMat(interiorWallTexture('#f6efd9', true));
  const banheiro = b.texMat(interiorWallTexture('#eef2f1', true));

  /** A sombra da parede entra um pouco no teto, para não sobrar fresta. */
  const sombra = (y0: number, y1: number, poe: (h: number, y: number) => void) => {
    const alto = y1 >= H ? H + 0.08 : y1;
    poe(alto - y0, F + (y0 + alto) / 2);
  };
  /** Parede ao longo de z (espessura em x). */
  const wallZ = (x: number, za: number, zb: number, open: Opening[], plusX: THREE.Material, minusX: THREE.Material) => {
    const mats = [plusX, minusX, edge, edge, edge, edge];
    segments(za, zb, open, (a, c, y0, y1) => {
      b.box([T, y1 - y0, c - a], [x, F + (y0 + y1) / 2, (a + c) / 2], mats, { shadow: false });
      sombra(y0, y1, (h, y) => b.casca([T, h, c - a], [x, y, (a + c) / 2], 'x'));
    });
  };
  /** Parede ao longo de x (espessura em z). */
  const wallX = (z: number, xa: number, xb: number, open: Opening[], plusZ: THREE.Material, minusZ: THREE.Material) => {
    const mats = [edge, edge, edge, edge, plusZ, minusZ];
    segments(xa, xb, open, (a, c, y0, y1) => {
      b.box([c - a, y1 - y0, T], [(a + c) / 2, F + (y0 + y1) / 2, z], mats, { shadow: false });
      sombra(y0, y1, (h, y) => b.casca([c - a, h, T], [(a + c) / 2, y, z], 'z'));
    });
  };
  // o de dentro só aparece de perto, ou da rua com a porta aberta
  const casa = novoComodo({
    nome: 'casa',
    x0,
    z0,
    x1,
    z1,
    topo: F + H,
    ve: (c) => {
      if (c.y > F + H + 0.4) return false;
      const dx = Math.max(x0 - c.x, 0, c.x - x1);
      const d = Math.hypot(dx, Math.max(z0 - c.z, 0, c.z - z1));
      return d < 2.5 || (c.x > x1 && (d < 5 || (frontDoor.open && d < 14 && Math.abs(c.z - 16.6) < 1 + d)));
    },
    luz: () => {
      const dia = Math.max(0, Math.sin((Math.PI * (ctx.clock.hour - 5.5)) / 12));
      return Math.max(0.02 + 0.2 * dia, lSala.on || lQuarto.on ? 0.6 : 0);
    },
  });
  b.comodos.push(casa);

  const segments = (s0: number, s1: number, open: Opening[], put: (a: number, c: number, y0: number, y1: number) => void) => {
    let cur = s0;
    for (const o of [...open].sort((p, q) => p.a - q.a)) {
      if (o.a > cur) put(cur, o.a, 0, H);
      const bottom = o.bottom ?? 0;
      const top = o.top ?? 2.1;
      if (bottom > 0) put(o.a, o.b, 0, bottom);
      if (top < H) put(o.a, o.b, top, H);
      cur = o.b;
    }
    if (cur < s1) put(cur, s1, 0, H);
  };

  // ---------- por fora: reboco pintado com barra, platibanda e laje ----------
  const k = b.kit;
  const verde = cor('#8cc79a');
  const barra = cor('#3f7d57');
  const cinza = cor('#b9b2a4');
  const topo = F + H + 0.75;
  const laje1 = F + H + 0.15;
  /** Parede de fora com os vãos, no plano `p`, pintada até a altura `ate`. */
  const porFora = (lado: '+x' | '-x' | '+z' | '-z', p: number, a0: number, a1: number, vaos: Opening[], ate: number, pintada: boolean) => {
    k.pb.wall = [0, ate];
    const peca = (a: number, c: number, y0: number, y1: number) => {
      const meio = F + 0.9;
      if (!pintada) return k.parede('reboco_velho', lado, p, a, c, y0, y1, cinza);
      if (y0 < meio) k.parede('reboco', lado, p, a, c, y0, Math.min(y1, meio), barra);
      if (y1 > meio) k.parede('reboco', lado, p, a, c, Math.max(y0, meio), y1, verde);
    };
    let cur = a0;
    for (const o of [...vaos].sort((q, r) => q.a - r.a)) {
      peca(cur, o.a, 0, ate);
      const [y0, y1] = [F + (o.bottom ?? 0), F + (o.top ?? 2.1)];
      peca(o.a, o.b, 0, y0);
      peca(o.a, o.b, y1, ate);
      cur = o.b;
    }
    peca(cur, a1, 0, ate);
    k.pb.wall = null;
  };
  const frente: Opening[] = [
    { a: 16.1, b: 17.1 },
    { a: 18.4, b: 19.6, bottom: 0.9, top: 2.0 },
    { a: 23.6, b: 25.0, bottom: 0.9, top: 2.0 },
  ];
  const fundos: Opening[] = [
    { a: 15.7, b: 16.8, bottom: 1.2, top: 2.0 },
    { a: 23.8, b: 24.4, bottom: 1.7, top: 2.2 },
  ];
  const E = 0.012;
  porFora('+x', x1 + E, z0, z1, frente, topo, true);
  porFora('-x', x0 - E, z0, z1, fundos, laje1, false);
  porFora('+z', z1 + E, x0, x1, [], laje1, false);
  porFora('-z', z0 - E, x0, x1, [], laje1, false);
  // platibanda da frente, laje e a pingadeira
  k.laje('laje', x0 - E, z0 - E, x1 - 0.15, z1 + E, laje1, cor('#b7b2a6'));
  k.parede('reboco_velho', '-x', x1 - 0.15, z0, z1, laje1, topo, cinza);
  k.parede('reboco', '+z', z1 + E, x1 - 0.15, x1 + E, laje1, topo, verde);
  k.parede('reboco', '-z', z0 - E, x1 - 0.15, x1 + E, laje1, topo, verde);
  k.caixa('concreto', [z1 - z0 + 0.06, 0.07, 0.24], [x1 - 0.07, topo, (z0 + z1) / 2], COL.concreto, { ang: 0, colide: false, baixo: true });
  b.physics.addStaticBox([0.15, 0.6, z1 - z0], [x1 - 0.075, F + H + 0.45, (z0 + z1) / 2]);
  // batentes dos vãos, peitoril das janelas e, atrás, o que se vê de longe no lugar dos cômodos
  const cortina = cortinaTexture();
  const vao = (lado: 1 | -1, o: Opening, porta: boolean) => {
    const [y0, y1] = [F + (o.bottom ?? 0), F + (o.top ?? 2.1)];
    const p = lado > 0 ? x1 : x0;
    const fora = p + lado * E;
    const dentro = p - lado * T;
    const [xa, xb] = lado > 0 ? [dentro, fora] : [fora, dentro];
    const c = cor('#efe9da');
    k.parede('liso', '+z', o.a, xa, xb, y0, y1, c);
    k.parede('liso', '-z', o.b, xa, xb, y0, y1, c);
    k.laje('liso', xa, o.a, xb, o.b, y1, c, false);
    if (!porta) k.caixa('concreto', [o.b - o.a + 0.16, 0.05, T + 0.1], [p - lado * 0.02, y0 - 0.05, (o.a + o.b) / 2], COL.concreto, { ang: 0, colide: false, baixo: true });
    else k.laje('concreto', xa, o.a, xb, o.b, y0 + 0.004, COL.concreto);
    b.fundo(o.b - o.a, y1 - y0, [dentro, (y0 + y1) / 2, (o.a + o.b) / 2], cortina, casa, (lado * Math.PI) / 2);
  };
  frente.forEach((o, n) => vao(1, o, n === 0));
  fundos.forEach((o) => vao(-1, o, false));

  // ---------- por dentro ----------
  const floorPlane = (xa: number, xb: number, za: number, zb: number, tex: THREE.Texture) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(xb - xa, zb - za), b.texMat(tex));
    m.rotation.x = -Math.PI / 2;
    m.position.set((xa + xb) / 2, F + 0.002, (za + zb) / 2);
    m.receiveShadow = true;
    b.fixa(m);
  };
  const fx = x1 - T / 2;
  const bx = x0 + T / 2;
  b.em(casa, () => {
    b.box([x1 - x0, F, z1 - z0], [(x0 + x1) / 2, F / 2, (z0 + z1) / 2], b.mat('#b5ae9f'));
    floorPlane(midX, x1, z0, z1, caquinhoTexture([3, 5]));
    floorPlane(x0, midX, z0, midZ, ceramicTexture([7, 10]));
    floorPlane(x0, midX, midZ, z1, azulejoTexture([9, 12], '#3f78b5'));
    // paredes da rua e do quintal (só o lado de dentro aparece); os vãos ficam um pouquinho maiores,
    // para a beirada não disputar o mesmo lugar com o batente
    const folga = (o: Opening): Opening => ({ a: o.a - 0.008, b: o.b + 0.008, bottom: o.bottom && o.bottom - 0.008, top: (o.top ?? 2.1) + 0.008 });
    const daRua = frente.map(folga);
    const doQuintal = fundos.map(folga);
    wallZ(fx, z0, midZ, daRua.slice(0, 2), edge, sala);
    wallZ(fx, midZ, z1, daRua.slice(2), edge, quarto);
    wallZ(bx, z0, midZ, doQuintal.slice(0, 1), cozinha, edge);
    wallZ(bx, midZ, z1, doQuintal.slice(1), banheiro, edge);
    wallX(z0 + T / 2, x0, midX, [], cozinha, edge);
    wallX(z0 + T / 2, midX, x1, [], sala, edge);
    wallX(z1 - T / 2, x0, midX, [], edge, banheiro);
    wallX(z1 - T / 2, midX, x1, [], edge, quarto);
    // paredes entre os cômodos
    wallZ(midX, z0 + T, midZ, [{ a: 16.6, b: 17.6 }], sala, cozinha);
    wallZ(midX, midZ, z1 - T, [], quarto, banheiro);
    wallX(midZ, x0 + T, midX, [{ a: -13.8, b: -12.8 }], banheiro, cozinha);
    wallX(midZ, midX, x1 - T, [{ a: -8.6, b: -7.6 }], quarto, sala);
    // teto
    b.box([x1 - x0, 0.15, z1 - z0], [(x0 + x1) / 2, F + H + 0.075, (z0 + z1) / 2], [edge, edge, edge, b.mat('#f4f1ea', { emissive: '#4a4a46' }), edge, edge], { shadow: false });
    b.casca([x1 - x0 - 0.04, 0.15, z1 - z0 - 0.04], [(x0 + x1) / 2, F + H + 0.075, (z0 + z1) / 2], 'y');
  });
  quartoComLuz(midX, z0, x1, midZ);
  quartoComLuz(midX, midZ, x1, z1);
  quartoComLuz(x0, z0, midX, midZ);
  quartoComLuz(x0, midZ, midX, z1);

  // grades nas janelas (do lado de fora)
  const grade = b.mat('#1d2a22', { metalness: 0.4, roughness: 0.6 });
  const bars = (x: number, za: number, zb: number, y0: number, y1: number) => {
    for (let z = za + 0.1; z < zb; z += 0.16) b.box([0.03, y1 - y0, 0.03], [x, F + (y0 + y1) / 2, z], grade, { collide: false, shadow: false });
    b.box([0.03, 0.03, zb - za], [x, F + y0 + 0.02, (za + zb) / 2], grade, { collide: false });
    b.box([0.03, 0.03, zb - za], [x, F + y1 - 0.02, (za + zb) / 2], grade, { collide: false });
  };
  bars(x1 + 0.04, 18.4, 19.6, 0.9, 2.0);
  bars(x1 + 0.04, 23.6, 25.0, 0.9, 2.0);
  bars(x0 - 0.04, 15.7, 16.8, 1.2, 2.0);

  // caixa d'água na laje
  b.cylinder(0.75, 1.0, [-13.5, F + H + 0.65, 24], b.mat('#2f6fb5'), { radiusTop: 0.85 });
  b.cylinder(0.87, 0.08, [-13.5, F + H + 1.19, 24], b.mat('#2f6fb5'), { collide: false });

  // número da casa
  b.plane(0.35, 0.22, [x1 + 0.03, F + 1.75, 17.5], posterTexture('47', '#1f4fa3', '#ffffff'), { x: 0, z: 0, rotY: 0 }, Math.PI / 2);

  // ---------- portas ----------
  const frontDoor = new Door(ctx, v(x1 - T / 2, F, 16.1), '+z', 0.95, '#6b3f22', 'Porta da rua', { lockable: true });
  new Door(ctx, v(midX, F, 16.6), '+z', 0.95, '#a8794c', 'Porta da cozinha', { open: true });
  new Door(ctx, v(-8.6, F, midZ), '+x', 0.95, '#a8794c', 'Porta do quarto', { open: true });
  new Door(ctx, v(-13.8, F, midZ), '+x', 0.95, '#d9d4c7', 'Porta do banheiro', { open: true });

  // ---------- luzes e interruptores ----------
  const ly = F + H - 0.06;
  const lSala = new RoomLight(ctx, v(-8.85, ly, 16.65), '#f4f7ff');
  const lQuarto = new RoomLight(ctx, v(-8.85, ly, 23.8), '#fff1d8');
  const lCozinha = new RoomLight(ctx, v(-13.85, ly, 16.65), '#f4f7ff', Math.PI / 2);
  const lBanheiro = new RoomLight(ctx, v(-13.85, ly, 23.8), '#fff6e8');
  const sy = F + 1.3;
  lightSwitch(ctx, v(x1 - T - 0.01, sy, 15.75), -Math.PI / 2, lSala, 'sala');
  lightSwitch(ctx, v(-9.0, sy, midZ + T / 2 + 0.01), 0, lQuarto, 'quarto');
  lightSwitch(ctx, v(midX - T / 2 - 0.01, sy, 16.25), -Math.PI / 2, lCozinha, 'cozinha');
  lightSwitch(ctx, v(-12.5, sy, midZ + T / 2 + 0.01), 0, lBanheiro, 'banheiro');

  // ================= SALA =================
  {
    const brown = b.mat('#7b4f33', { roughness: 0.8 });
    const cover = b.mat('#c9a86a', { roughness: 0.95 }); // capa de sofá
    b.box([2.4, 0.42, 0.85], [-9.2, F + 0.21, 13.575], brown);
    b.box([2.3, 0.1, 0.7], [-9.2, F + 0.47, 13.65], cover, { collide: false });
    b.box([2.4, 0.55, 0.22], [-9.2, F + 0.7, 13.26], cover);
    b.box([0.2, 0.62, 0.85], [-10.5, F + 0.31, 13.575], brown);
    b.box([0.2, 0.62, 0.85], [-7.9, F + 0.31, 13.575], brown);
  }
  // rack, TV e quadro
  b.box([1.4, 0.55, 0.45], [-9.6, F + 0.275, 19.95], b.mat('#5a3b24'));
  const tv = new TubeTV(ctx, v(-9.6, F + 0.55, 19.85), Math.PI);
  const tvFromSofa = () => tv.actions().map((a) => ({ label: a.label.replace('a TV', 'a TV (controle)'), run: a.run }));
  seat(ctx, 'Sofá', v(-9.75, F + 0.5, 13.75), 0, tvFromSofa);
  seat(ctx, 'Sofá', v(-8.65, F + 0.5, 13.75), 0, tvFromSofa);
  b.plane(0.6, 0.82, [-9.2, F + 1.75, z0 + T + 0.01], posterTexture('VERDÃO\nCAMPEÃO 2003', '#1b7d2b', '#ffffff'));
  // mesinha com o som, debaixo da janela
  b.box([0.5, 0.65, 1.1], [-6.95, F + 0.325, 19.1], b.mat('#5a3b24'));
  radio(ctx, v(-6.95, F + 0.65, 19.1), -Math.PI / 2);
  new StandFan(ctx, v(-10.7, F, 15.0), Math.atan2(1.5, -1.4));
  // cadeira de balanço de fio (clássica de Fortaleza)
  {
    const f = { x: -7.3, z: 14.6, rotY: -0.6 };
    const fio = b.mat('#2c63b8', { roughness: 0.5 });
    b.box([0.55, 0.06, 0.5], [0, F + 0.42, 0], fio, { frame: f, collide: false });
    b.box([0.55, 0.6, 0.05], [0, F + 0.75, -0.25], fio, { frame: f, collide: false });
    b.box([0.04, 0.04, 0.8], [-0.27, F + 0.05, 0], b.mat('#222'), { frame: f, collide: false });
    b.box([0.04, 0.04, 0.8], [0.27, F + 0.05, 0], b.mat('#222'), { frame: f, collide: false });
    b.box([0.04, 0.4, 0.04], [-0.27, F + 0.22, 0], b.mat('#222'), { frame: f, collide: false });
    b.box([0.04, 0.4, 0.04], [0.27, F + 0.22, 0], b.mat('#222'), { frame: f, collide: false });
    seat(ctx, 'Cadeira de balanço', v(-7.3, F + 0.46, 14.6), -0.6, () => [], 'Sentar', 0.7);
  }

  // ================= COZINHA =================
  const fogao = stove(ctx, v(-16.05, F, 14.0), Math.PI / 2);
  cooking(ctx, fogao);
  b.cylinder(0.17, 0.5, [-16.1, F + 0.25, 13.45], b.mat('#3a66b8', { roughness: 0.5 }));
  // bancada com pia
  b.box([0.6, 0.88, 1.6], [-16.05, F + 0.44, 16.2], b.mat('#e9e4d8'));
  b.box([0.62, 0.04, 1.62], [-16.05, F + 0.9, 16.2], b.mat('#7d7469', { roughness: 0.4 }), { collide: false });
  b.box([0.4, 0.03, 0.5], [-16.0, F + 0.92, 16.2], b.mat('#b9bdc0', { metalness: 0.7, roughness: 0.3 }), { collide: false });
  faucet(ctx, v(-15.95, F + 1.08, 16.2), Math.PI / 2, 'Pia da cozinha');
  fridge(ctx, v(-16.0, F, 18.3), Math.PI / 2);
  // mesa com toalha de plástico e duas cadeiras
  b.box([0.9, 0.05, 0.9], [-13.6, F + 0.75, 16.8], b.mat('#d94f3d', { roughness: 0.6 }));
  for (const [lx, lz] of [
    [-0.4, -0.4],
    [0.4, -0.4],
    [-0.4, 0.4],
    [0.4, 0.4],
  ]) {
    b.box([0.05, 0.75, 0.05], [-13.6 + lx, F + 0.375, 16.8 + lz], b.mat('#5a3b24'), { collide: false });
  }
  b.physics.addStaticBox([0.9, 0.78, 0.9], [-13.6, F + 0.39, 16.8]);
  const chair = (z: number, yaw: number) => {
    const f = { x: -13.6, z, rotY: yaw };
    const wood = b.mat('#8a5d3b');
    b.box([0.42, 0.05, 0.42], [0, F + 0.45, 0], wood, { frame: f, collide: false });
    b.box([0.42, 0.5, 0.04], [0, F + 0.72, -0.2], wood, { frame: f, collide: false });
    for (const [lx, lz] of [
      [-0.18, -0.18],
      [0.18, -0.18],
      [-0.18, 0.18],
      [0.18, 0.18],
    ]) {
      b.box([0.04, 0.45, 0.04], [lx, F + 0.225, lz], wood, { frame: f, collide: false });
    }
    seat(ctx, 'Cadeira', v(-13.6, F + 0.48, z), yaw, () => [], 'Sentar', -0.65);
  };
  chair(15.95, 0);
  chair(17.65, Math.PI);
  // filtro de barro no banquinho
  b.box([0.45, 0.5, 0.45], [-11.6, F + 0.25, 13.6], b.mat('#8a5d3b'));
  clayFilter(ctx, v(-11.6, F + 0.5, 13.6), -Math.PI / 2);
  b.plane(0.4, 0.6, [-14.6, F + 1.6, z0 + T + 0.01], calendarTexture());

  // ================= BANHEIRO =================
  shower(ctx, v(-16.15, F + 2.15, 21.1), F);
  b.box([1.3, 0.06, 1.3], [-15.75, F + 0.03, 21.05], b.mat('#dfe6e8'), { collide: false });
  {
    // vaso sanitário
    const white = b.mat('#f7f7f4', { roughness: 0.25 });
    b.box([0.4, 0.4, 0.5], [-15.95, F + 0.2, 26.4], white);
    b.box([0.2, 0.42, 0.5], [-16.25, F + 0.7, 26.4], white);
    b.box([0.42, 0.04, 0.5], [-15.95, F + 0.42, 26.4], b.mat('#e8e2d0'), { collide: false });
    const flush = (): Action[] => [
      {
        label: 'Dar descarga',
        run: () => {
          ctx.audio.oneShot('flush', v(-16.1, F + 0.7, 26.4));
          ctx.hud.toast('Fluuush!');
        },
      },
    ];
    seat(ctx, 'Vaso sanitário', v(-15.9, F + 0.46, 26.4), Math.PI / 2, flush);
  }
  // pia do banheiro com espelho
  b.box([0.2, 0.75, 0.2], [-12.6, F + 0.375, 26.95], b.mat('#f7f7f4'));
  b.box([0.5, 0.15, 0.4], [-12.6, F + 0.82, 26.9], b.mat('#f7f7f4', { roughness: 0.25 }));
  faucet(ctx, v(-12.6, F + 1.0, 26.95), Math.PI, 'Pia do banheiro');
  {
    const mirror = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.6), b.mat('#cfe3ea', { metalness: 0.9, roughness: 0.05 }));
    mirror.position.set(-12.6, F + 1.6, z1 - T - 0.01);
    mirror.rotation.y = Math.PI;
    b.fixa(mirror);
  }

  // ================= QUARTO =================
  {
    const wood = b.mat('#8a5d3b');
    b.box([2.0, 0.35, 1.4], [-10.12, F + 0.175, 25.9], wood);
    b.box([1.95, 0.16, 1.35], [-10.12, F + 0.43, 25.9], b.mat('#5a8fd0'), { collide: false });
    b.box([0.4, 0.12, 0.9], [-10.85, F + 0.56, 25.9], b.mat('#f2efe6'), { collide: false });
    b.box([0.08, 0.9, 1.4], [-11.08, F + 0.45, 25.9], wood);
    bedLike(ctx, 'Cama', v(-10.12, F + 0.52, 25.9), Math.PI / 2, v(-8.6, F, 25.9));
    // guarda-roupa (abre e troca de roupa)
    wardrobe(ctx, v(-7.5, F, 26.85), Math.PI, OUTFITS);
    b.plane(0.55, 0.75, [-9.5, F + 1.6, z1 - T - 0.01], posterTexture('FORRÓ\nBRASA VIVA', '#c2185b', '#ffd21f'), { x: 0, z: 0, rotY: 0 }, Math.PI);
  }
  hammock(b, ctx, -11.12, -6.66, 22.4, F);

  return { spawn: v(-9.2, F + 1.0, 15.6), frontDoor, bed: v(-8.6, F + 1.0, 25.9) };
}

/** Rede de dormir listrada, presa nos armadores das paredes. Balança. */
function hammock(b: Builder, ctx: PropCtx, xa: number, xb: number, z: number, F: number): void {
  const hookY = F + 1.75;
  const lowY = F + 0.62;
  const cx = (xa + xb) / 2;
  const group = new THREE.Group();
  group.position.set(cx, hookY, z);
  b.scene.add(group);

  // tecido: superfície curvada
  const len = 2.5;
  const width = 1.0;
  const geo = new THREE.PlaneGeometry(len, width, 20, 6);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i); // atravessado (vira z)
    const u = x / (len / 2);
    const sag = (hookY - lowY) * (1 - 0.55 * u * u) - 0.05;
    const across = y / (width / 2);
    pos.setXYZ(i, x, -sag + 0.18 * across * across, y * 0.75);
  }
  geo.computeVertexNormals();
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d')!;
  const stripes = ['#d62f2f', '#f2c12e', '#2f8f3a', '#2c63b8', '#f2efe6'];
  for (let i = 0; i < 16; i++) {
    g.fillStyle = stripes[i % stripes.length];
    g.fillRect(0, i * 4, 64, 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const cloth = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.95 }));
  cloth.castShadow = true;
  group.add(cloth);
  // cordas até os armadores
  const cordas: THREE.Vector3[] = [];
  for (const side of [-1, 1]) {
    const hook = new THREE.Vector3((side < 0 ? xa : xb) - cx, 0, 0);
    const end = new THREE.Vector3((side * len) / 2, -(hookY - lowY) * 0.45 - 0.05, 0);
    for (const dz of [-0.3, 0, 0.3]) cordas.push(hook, end.clone().setZ(dz));
    // armador (gancho) na parede
    const arm = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 12), b.mat('#444', { metalness: 0.7 }));
    arm.position.set(side < 0 ? xa : xb, hookY, z);
    arm.rotation.y = Math.PI / 2;
    b.fixa(arm);
  }
  group.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(cordas), new THREE.LineBasicMaterial({ color: '#e8dcc0' })));

  let t = 0;
  let lying = false;
  let angle = 0;
  const depth = hookY - (lowY + 0.05);
  ctx.ix.onUpdate((dt) => {
    t += dt;
    angle = Math.sin(t * 1.4) * (lying ? 0.14 : 0.025);
    group.rotation.x = angle;
  });
  const sway = () => new THREE.Vector3(0, depth * (1 - Math.cos(angle)), -depth * Math.sin(angle));
  bedLike(
    ctx,
    'Rede',
    new THREE.Vector3(cx, lowY, z),
    Math.PI / 2,
    new THREE.Vector3(cx, F, z - 0.9),
    sway,
    (l) => (lying = l),
  );
}

/** Vista da rua pela janela: a cortina de chita meio aberta e o escuro do cômodo. */
function cortinaTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d')!;
  const fundo = g.createLinearGradient(0, 0, 0, 128);
  fundo.addColorStop(0, '#6d5a48');
  fundo.addColorStop(1, '#3a2d24');
  g.fillStyle = fundo;
  g.fillRect(0, 0, 128, 128);
  let s = 23;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const [x0, w] of [
    [0, 46],
    [88, 40],
  ]) {
    for (let x = 0; x < w; x++) {
      const k = 0.78 + 0.22 * Math.sin(x * 0.9);
      g.fillStyle = `rgb(${Math.round(236 * k)},${Math.round(214 * k)},${Math.round(176 * k)})`;
      g.fillRect(x0 + x, 0, 1, 122);
    }
    for (let i = 0; i < 34; i++) {
      g.fillStyle = ['#c8372d', '#d9a21b', '#3f7d57'][i % 3];
      g.globalAlpha = 0.75;
      g.beginPath();
      g.arc(x0 + rnd() * w, rnd() * 118, 1.6 + rnd() * 1.6, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
