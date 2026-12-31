import * as THREE from 'three';
import type { Builder } from './Builder';
import { posterTexture } from './textures';
import { COL, cor } from './city/malha';
import { quartoComLuz } from './city/luz';
import { novoComodo } from './comodos';
import {
  abajur,
  armador,
  botijao,
  cadeiraDeBalanco,
  cama,
  cortina,
  cortinaDeBoxe,
  escorredor,
  fruteira,
  garrafaTermica,
  lavatorio,
  mesinha,
  molduraDeVao,
  rackDeTv,
  rede,
  sandalias,
  sofa,
  tapete,
  toalhaNoVarao,
  vasoSanitario,
} from './dentro/casa';
import { cuba } from './dentro/cozinha';
import type { Molde } from './dentro/molde';
import { COMIDA, PANO, QUADRO, balcao, cadeiraMadeira, copo, lixeira, mesaMadeira, planta, prato, quadro, vassoura } from './dentro/moveis';
import { SORTIMENTO, enche } from './dentro/produtos';
import type { Buraco, Sala, Vao } from './dentro/sala';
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
import type { LojaCtx } from './comercio/util';
import { meu } from '../visual/pecas';
import { MEU_JEITO, OUTFITS, ROUPAS } from '../player/CharacterModel';
import { armario } from '../economy/Armario';
import type { Household } from '../economy/Household';
import type { Papel } from '../ui/Papel';
import { contasDePapel } from './casa/papel';
import { Roupas, tanque } from './casa/roupa';
import { vela } from './casa/vela';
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

export function buildPlayerHouse(b: Builder, ctx: PropCtx, casaDasContas: Household, papel: Papel): { spawn: THREE.Vector3; frontDoor: Door; bed: THREE.Vector3; roupas: Roupas } {
  const { x0, x1, z0, z1, midX, midZ, floor: F, wallH: H } = HOUSE;

  /** Parede só de física e de sombra (o que se vê é da sala de cada lado). A sombra entra um pouco no teto, para não sobrar fresta. */
  const bloco = (size: [number, number, number], pos: [number, number, number], y1: number, fino: 'x' | 'z') => {
    b.physics.addStaticBox(size, pos);
    const e = y1 >= H ? 0.08 : 0;
    b.casca([size[0], size[1] + e, size[2]], [pos[0], pos[1] + e / 2, pos[2]], fino);
  };
  /** Parede ao longo de z (espessura em x). */
  const wallZ = (x: number, za: number, zb: number, open: Opening[]) =>
    segments(za, zb, open, (a, c, y0, y1) => bloco([T, y1 - y0, c - a], [x, F + (y0 + y1) / 2, (a + c) / 2], y1, 'x'));
  /** Parede ao longo de x (espessura em z). */
  const wallX = (z: number, xa: number, xb: number, open: Opening[]) =>
    segments(xa, xb, open, (a, c, y0, y1) => bloco([c - a, y1 - y0, T], [(a + c) / 2, F + (y0 + y1) / 2, z], y1, 'z'));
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
      return Math.max(0.03 + 0.42 * dia, lSala.on || lQuarto.on ? 0.95 : 0);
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
  };
  frente.forEach((o, n) => vao(1, o, n === 0));
  fundos.forEach((o) => vao(-1, o, false));

  // ---------- por dentro ----------
  const t2 = T / 2;
  const cadaVao = (p: number, o: Opening): Vao => ({ eixo: 'x', p, a0: o.a, a1: o.b, y0: F + (o.bottom ?? 0), y1: F + (o.top ?? 2.1) });
  const buraco = (o: Opening): Buraco => [o.a, o.b, F + (o.bottom ?? 0), F + (o.top ?? 2.1)];
  const portaCozinha: Opening = { a: 16.6, b: 17.6 };
  const portaQuarto: Opening = { a: -8.6, b: -7.6 };
  const portaBanheiro: Opening = { a: -13.8, b: -12.8 };
  const [xl, xr] = [x0 + T, x1 - T];
  const [ya, yb] = [F, F + H];
  const sSala = b.sala(casa, { x0: midX + t2, z0: z0 + T, x1: xr, z1: midZ - t2, y0: ya, y1: yb, vaos: frente.slice(0, 2).map((o) => cadaVao(xr, o)), claro: 0.16, forca: 4.2 });
  const sQuarto = b.sala(casa, { x0: midX + t2, z0: midZ + t2, x1: xr, z1: z1 - T, y0: ya, y1: yb, vaos: [cadaVao(xr, frente[2])], corDaLampada: '#fff1d8', claro: 0.16, forca: 4.2 });
  const sCozinha = b.sala(casa, { x0: xl, z0: z0 + T, x1: midX - t2, z1: midZ - t2, y0: ya, y1: yb, vaos: [cadaVao(xl, fundos[0])], claro: 0.16, forca: 4.2 });
  const sBanheiro = b.sala(casa, { x0: xl, z0: midZ + t2, x1: midX - t2, z1: z1 - T, y0: ya, y1: yb, vaos: [cadaVao(xl, fundos[1])], corDaLampada: '#fff6e8', claro: 0.16, forca: 4 });
  const passa = (a: Sala, z: Sala, eixo: 'x' | 'z', p: number, o: Opening) => {
    const vao: Vao = { eixo, p, a0: o.a, a1: o.b, y0: F, y1: F + 2.1 };
    a.passagens.push({ vao, para: z });
    z.passagens.push({ vao, para: a });
  };
  passa(sSala, sCozinha, 'x', midX, portaCozinha);
  passa(sSala, sQuarto, 'z', midZ, portaQuarto);
  passa(sCozinha, sBanheiro, 'z', midZ, portaBanheiro);
  const branco = '#f4f1ea';
  {
    const f = [{ ate: 1.0, mat: 'tinta' as const, cor: '#d9b77e' }, { ate: 1.03, mat: 'liso' as const, cor: '#8a5a3a' }, { mat: 'tinta' as const, cor: '#f3e2b8' }];
    sSala.piso('caquinho', '#ffffff');
    sSala.teto('tinta', branco);
    sSala.parede('norte', f, [], '#7a4a30');
    sSala.parede('leste', f, frente.slice(0, 2).map(buraco), '#7a4a30');
    sSala.parede('sul', f, [buraco(portaQuarto)], '#7a4a30');
    sSala.parede('oeste', f, [buraco(portaCozinha)], '#7a4a30');
  }
  {
    const f = [{ ate: 1.0, mat: 'tinta' as const, cor: '#9fc0d8' }, { ate: 1.03, mat: 'liso' as const, cor: '#5a86a8' }, { mat: 'tinta' as const, cor: '#d3e6f2' }];
    sQuarto.piso('caquinho', '#ffffff');
    sQuarto.teto('tinta', branco);
    sQuarto.parede('norte', f, [buraco(portaQuarto)], '#7a4a30');
    sQuarto.parede('leste', f, [buraco(frente[2])], '#7a4a30');
    sQuarto.parede('sul', f, [], '#7a4a30');
    sQuarto.parede('oeste', f, [], '#7a4a30');
  }
  {
    const f = [{ ate: 1.5, mat: 'azulejo' as const, cor: '#ffffff' }, { ate: 1.6, mat: 'azulejo' as const, cor: '#d9a84a' }, { mat: 'tinta' as const, cor: '#f6efd9' }];
    sCozinha.piso('ceramica', '#ffffff');
    sCozinha.teto('tinta', branco);
    sCozinha.parede('norte', f);
    sCozinha.parede('leste', f, [buraco(portaCozinha)]);
    sCozinha.parede('sul', f, [buraco(portaBanheiro)]);
    sCozinha.parede('oeste', f, [buraco(fundos[0])]);
  }
  {
    const f = [{ ate: 1.35, mat: 'azulejo' as const, cor: '#cfe4f2' }, { ate: 1.45, mat: 'azulejo' as const, cor: '#3f78b5' }, { ate: 1.8, mat: 'azulejo' as const, cor: '#f4f8fa' }, { mat: 'tinta' as const, cor: '#eef2f1' }];
    sBanheiro.piso('hidraulico', '#ffffff');
    sBanheiro.teto('tinta', branco);
    sBanheiro.parede('norte', f, [buraco(portaBanheiro)]);
    sBanheiro.parede('leste', f);
    sBanheiro.parede('sul', f);
    sBanheiro.parede('oeste', f, [buraco(fundos[1])]);
  }
  // batentes e soleiras das portas de dentro, e as molduras dos vãos
  const batente = (s: Sala, naX: boolean, p: number, o: Opening, tinta: string) => {
    const m = s.m;
    m.mat('madeira');
    const [a, c, y0, y1] = [o.a, o.b, F, F + 2.1];
    const [q0, q1] = [p - t2 - 0.018, p + t2 + 0.018];
    const P = (q: number, y: number, e: number): [number, number, number] => (naX ? [q, y, e] : [e, y, q]);
    const face = (k: [number, number, number][], vira: boolean, cor: string) => (vira ? m.quad(k[1], k[0], k[3], k[2], cor) : m.quad(k[0], k[1], k[2], k[3], cor));
    face([P(q0, y0, a), P(q1, y0, a), P(q1, y1, a), P(q0, y1, a)], !naX, tinta);
    face([P(q1, y0, c), P(q0, y0, c), P(q0, y1, c), P(q1, y1, c)], !naX, tinta);
    face([P(q0, y1, a), P(q1, y1, a), P(q1, y1, c), P(q0, y1, c)], !naX, tinta);
    m.mat('granito');
    face([P(q0, y0 + 0.006, c), P(q1, y0 + 0.006, c), P(q1, y0 + 0.006, a), P(q0, y0 + 0.006, a)], !naX, '#b9b2a6');
  };
  batente(sSala, true, midX, portaCozinha, '#efe6d2');
  batente(sSala, false, midZ, portaQuarto, '#efe6d2');
  batente(sCozinha, false, midZ, portaBanheiro, '#efe6d2');
  /** Põe a moldura de um vão da parede: `ry` é para onde a parede olha. */
  const moldura = (s: Sala, x: number, z: number, ry: number, o: Opening, porta: boolean, cor = '#efe6d2') => {
    const [y0, y1] = [F + (o.bottom ?? 0), F + (o.top ?? 2.1)];
    s.m.em(x, (y0 + y1) / 2, z, ry, () => molduraDeVao(s.m, o.b - o.a, y1 - y0, cor, porta));
  };
  const L = -Math.PI / 2;
  const O = Math.PI / 2;
  const S = Math.PI;
  const meio = (o: Opening) => (o.a + o.b) / 2;
  moldura(sSala, xr, meio(frente[0]), L, frente[0], true);
  moldura(sSala, xr, meio(frente[1]), L, frente[1], false);
  moldura(sSala, midX + t2, meio(portaCozinha), O, portaCozinha, true);
  moldura(sSala, meio(portaQuarto), midZ - t2, S, portaQuarto, true);
  moldura(sQuarto, meio(portaQuarto), midZ + t2, 0, portaQuarto, true);
  moldura(sQuarto, xr, meio(frente[2]), L, frente[2], false);
  moldura(sCozinha, midX - t2, meio(portaCozinha), L, portaCozinha, true);
  moldura(sCozinha, meio(portaBanheiro), midZ - t2, S, portaBanheiro, true);
  moldura(sCozinha, xl, meio(fundos[0]), O, fundos[0], false);
  moldura(sBanheiro, meio(portaBanheiro), midZ + t2, 0, portaBanheiro, true);
  moldura(sBanheiro, xl, meio(fundos[1]), O, fundos[1], false);
  // de longe, o que se vê pelos vãos é uma foto dos cômodos
  b.retrato(sSala, cadaVao(xr, frente[0]), [sCozinha]);
  b.retrato(sSala, cadaVao(xr, frente[1]));
  b.retrato(sQuarto, cadaVao(xr, frente[2]));
  b.retrato(sCozinha, cadaVao(xl, fundos[0]), [sSala]);
  b.retrato(sBanheiro, cadaVao(xl, fundos[1]));

  b.physics.addStaticBox([x1 - x0, F, z1 - z0], [(x0 + x1) / 2, F / 2, (z0 + z1) / 2]);
  wallZ(x1 - t2, z0, midZ, frente.slice(0, 2));
  wallZ(x1 - t2, midZ, z1, frente.slice(2));
  wallZ(x0 + t2, z0, midZ, fundos.slice(0, 1));
  wallZ(x0 + t2, midZ, z1, fundos.slice(1));
  wallX(z0 + t2, x0, midX, []);
  wallX(z0 + t2, midX, x1, []);
  wallX(z1 - t2, x0, midX, []);
  wallX(z1 - t2, midX, x1, []);
  // paredes entre os cômodos
  wallZ(midX, z0 + T, midZ, [portaCozinha]);
  wallZ(midX, midZ, z1 - T, []);
  wallX(midZ, x0 + T, midX, [portaBanheiro]);
  wallX(midZ, midX, x1 - T, [portaQuarto]);
  // teto
  b.physics.addStaticBox([x1 - x0, 0.15, z1 - z0], [(x0 + x1) / 2, F + H + 0.075, (z0 + z1) / 2]);
  b.casca([x1 - x0 - 0.04, 0.15, z1 - z0 - 0.04], [(x0 + x1) / 2, F + H + 0.075, (z0 + z1) / 2], 'y');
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

  /** Põe no lugar (na altura do piso) o que `fn` montar na malha da sala. */
  const poe = (s: Sala, x: number, y: number, z: number, ry: number, fn: (m: Molde) => void) => s.m.em(x, F + y, z, ry, () => fn(s.m));
  /** Quadro na parede: `ry` é para onde ele olha. */
  const quad = (s: Sala, id: number, w: number, h: number, x: number, y: number, z: number, ry: number) => poe(s, x, y, z, ry, (m) => quadro(m, id, w, h));

  // ================= SALA =================
  poe(sSala, -9.2, 0, 13.575, 0, (m) => sofa(m, 2.4, 0.85));
  b.physics.addStaticBox([2.4, 0.42, 0.85], [-9.2, F + 0.21, 13.575]);
  b.physics.addStaticBox([2.4, 0.55, 0.22], [-9.2, F + 0.7, 13.26]);
  b.physics.addStaticBox([0.2, 0.62, 0.85], [-10.5, F + 0.31, 13.575]);
  b.physics.addStaticBox([0.2, 0.62, 0.85], [-7.9, F + 0.31, 13.575]);
  // rack, TV e quadros
  poe(sSala, -9.6, 0, 19.95, S, (m) => rackDeTv(m, 1.4, 0.45, 0.55, '#a8703f'));
  b.physics.addStaticBox([1.4, 0.55, 0.45], [-9.6, F + 0.275, 19.95]);
  const tv = new TubeTV(ctx, v(-9.6, F + 0.55, 19.85), S);
  const tvFromSofa = () => tv.actions().map((a) => ({ label: a.label.replace('a TV', 'a TV (controle)'), run: a.run }));
  seat(ctx, 'Sofá', v(-9.75, F + 0.5, 13.75), 0, tvFromSofa);
  seat(ctx, 'Sofá', v(-8.65, F + 0.5, 13.75), 0, tvFromSofa);
  quad(sSala, QUADRO.verdao, 0.72, 0.72, -9.75, 1.75, z0 + T, 0);
  quad(sSala, QUADRO.familia, 0.42, 0.42, -8.75, 1.72, z0 + T, 0);
  quad(sSala, QUADRO.jangada, 0.78, 0.6, -9.6, 1.9, midZ - t2, S);
  quad(sSala, QUADRO.santo, 0.34, 0.42, midX + t2, 1.72, 18.5, O);
  poe(sSala, -9.2, 0, 16.4, 0, (m) => tapete(m, 1.9, 1.35, PANO.tapete));
  // o papel das contas chega aqui, debaixo da porta; pego, vai para o prego da cozinha
  contasDePapel(ctx, casaDasContas, papel, v(-7.35, F, 16.6), v(-13.9, F + 1.62, z0 + T + 0.004));
  vela(ctx, 'sala', v(-10.2, F + 0.552, 19.86), v(-10.1, F + 0.8, 19.3));
  poe(sSala, -10.82, 0, 19.9, 0.7, (m) => planta(m, 0.95));
  b.physics.addStaticCylinder(0.16, 0.5, [-10.82, F + 0.25, 19.9]);
  // mesinha com o som, debaixo da janela
  poe(sSala, -6.92, 0, 19.1, L, (m) => {
    mesinha(m, 1.1, 0.5, 0.65, '#9a6438');
    m.mat('panos', PANO.croche);
    m.quad([-0.5, 0.653, 0.2], [0.5, 0.653, 0.2], [0.5, 0.653, -0.2], [-0.5, 0.653, -0.2], '#ffffff');
    for (let i = 0; i < 8; i++) m.soPerto(() => m.miudo(-0.3 + i * 0.024, 0.26, 0.1, [0, 0.4, 1], () => {
      m.mat('capas', 6 + i * 5);
      m.bloco([0.012, 0.14, 0.15], [-0.3 + i * 0.024, 0.18, 0.06], '#ffffff', { faces: 'fdec', tapa: false });
    }));
  });
  b.physics.addStaticBox([0.5, 0.65, 1.1], [-6.92, F + 0.325, 19.1]);
  radio(ctx, v(-6.95, F + 0.654, 19.1), L);
  poe(sSala, xr, 1.45, 19, L, (m) => cortina(m, 1.2, 1.1, PANO.cortina));
  new StandFan(ctx, v(-10.7, F, 15.0), Math.atan2(1.5, -1.4));
  // cadeira de balanço de fio (clássica de Fortaleza)
  poe(sSala, -7.3, 0, 14.6, -0.6, (m) => cadeiraDeBalanco(m, '#2f66c0'));
  seat(ctx, 'Cadeira de balanço', v(-7.3, F + 0.46, 14.6), -0.6, () => [], 'Sentar', 0.7);
  poe(sSala, -8.1, 0, 14.55, 0.4, (m) => sandalias(m, '#2c63b8'));

  // ================= COZINHA =================
  const fogao = stove(ctx, v(-16.05, F, 14.0), O);
  cooking(ctx, fogao);
  poe(sCozinha, -16.14, 0, 13.42, O, (m) => {
    botijao(m, '#3a66b8');
    m.mat('borracha');
    m.cano([[0, 0.47, 0.03], [-0.06, 0.5, 0.06], [-0.2, 0.42, -0.1], [-0.36, 0.5, -0.17]], 0.009, '#e06a2a', 5);
  });
  b.physics.addStaticCylinder(0.18, 0.5, [-16.14, F + 0.25, 13.42]);
  // bancada com pia
  poe(sCozinha, -16.05, 0, 16.2, O, (m) => {
    balcao(m, 1.6, 0.58, 0.92, ['compensado', '#e6d6b4'], ['granito', '#a49c90']);
    for (let i = 0; i < 4; i++) {
      const x = -0.6 + i * 0.4;
      m.mat('compensado');
      m.bloco([0.36, 0.66, 0.016], [x, 0.14, 0.298], '#f0e4c8', { faces: 'fdecb', tapa: false });
      m.mat('inox');
      m.bloco([0.014, 0.12, 0.02], [x + (i % 2 ? -0.14 : 0.14), 0.55, 0.314], '#c9ced2', { faces: 'fdecb', tapa: false });
    }
    m.em(0, 0.922, 0.09, 0, () => cuba(m, 0.44, 0.31, false));
    m.em(-0.56, 0.922, 0, 0, () => escorredor(m));
    // sabão, bucha e detergente
    m.mat('liso', 0, { brilho: 0.4 });
    m.fofo([0.09, 0.03, 0.06], [0.34, 0.922, 0.1], '#e8c23a', { m: 2, tapa: false });
    m.torno([[0.032, 0], [0.034, 0.12], [0.014, 0.16], [0.014, 0.19]], [0.36, 0.922, -0.12], '#8fd06a', 8);
  });
  b.physics.addStaticBox([0.6, 0.92, 1.62], [-16.05, F + 0.46, 16.2]);
  faucet(ctx, v(-15.95, F + 1.08, 16.2), O, 'Pia da cozinha', F + 0.922, 0.2);
  poe(sCozinha, xl, 1.62, 16.25, O, (m) => cortina(m, 1.1, 0.72, PANO.xadrez, 0.35));
  // prateleira com mantimentos, panelas penduradas e o pano de prato
  poe(sCozinha, xl + 0.13, 1.62, 14.95, O, (m) => {
    m.mat('madeira', 0, { gira: true });
    m.bloco([1.1, 0.03, 0.25], [0, 0, 0], '#8a5a34', { faces: 'fdecb' });
    for (const x of [-0.4, 0.4]) m.bloco([0.03, 0.14, 0.16], [x, -0.14, -0.04], '#6f4526', { tapa: false });
    enche(m, SORTIMENTO.mercearia, -0.53, 0.53, 0.03, 0.03, 71, 0.12);
    m.mat('inox');
    for (let i = 0; i < 4; i++) m.em(-0.42 + i * 0.27, -0.24, -0.09, 0, () => {
      m.torno([[0.075 + i * 0.008, 0], [0.095 + i * 0.008, 0.05]], [0, 0, 0], '#d5dade', 12);
      m.disco(0.076 + i * 0.008, [0, 0, 0], '#c3cacf', 12, true);
      m.cano([[0, 0.02, -0.09], [0, 0.02, -0.21]], 0.007, '#2a2a2c', 4);
    }, -Math.PI / 2);
  });
  poe(sCozinha, xl, 1.35, 17.3, O, (m) => toalhaNoVarao(m, 0.34, 0.5, PANO.azul));
  fridge(ctx, v(-16.0, F, 18.3), O);
  // o pinguim de cima da geladeira
  poe(sCozinha, -16.0, 1.7, 18.25, O, (m) => {
    m.mat('panos', PANO.croche);
    m.quad([-0.17, 0.004, 0.17], [0.17, 0.004, 0.17], [0.17, 0.004, -0.17], [-0.17, 0.004, -0.17], '#ffffff');
    m.mat('azulejo', 0, { brilho: 0.7 });
    m.torno([[0.05, 0], [0.075, 0.03], [0.078, 0.09], [0.052, 0.17], [0.045, 0.2], [0.05, 0.23], [0.03, 0.265], [0.001, 0.272]], [0, 0.005, 0], '#1f2126', 12);
    m.fofo([0.1, 0.15, 0.05], [0, 0.02, 0.042], '#f4f2ea', { m: 3, quina: 2.2, tapa: false });
    m.fofo([0.02, 0.014, 0.05], [0, 0.222, 0.055], '#f0a02a', { m: 2, quina: 2.4, tapa: false });
    for (const x of [-0.03, 0.03]) m.fofo([0.045, 0.014, 0.07], [x, 0.003, 0.055], '#f0a02a', { m: 2, quina: 2.4, tapa: false });
  });
  poe(sCozinha, -16.2, 0, 19.05, O, (m) => vassoura(m, '#c8372d', '#d9b45a'));
  // mesa com toalha de plástico e duas cadeiras
  poe(sCozinha, -13.6, 0, 16.8, 0, (m) => {
    mesaMadeira(m, 0.9, 0.9, 0.775, '#8a5a34', PANO.frutas);
    m.em(-0.2, 0.78, -0.12, 0.5, () => garrafaTermica(m, '#c8372d'));
    m.em(0.14, 0.78, -0.16, 0, () => fruteira(m));
    copo(m, 0.2, 0.78, 0.2, '#efe6d0');
    prato(m, -0.16, 0.782, 0.22, [COMIDA.pao]);
  });
  b.physics.addStaticBox([0.9, 0.78, 0.9], [-13.6, F + 0.39, 16.8]);
  for (const [z, yaw] of [[15.95, 0], [17.65, S]]) {
    poe(sCozinha, -13.6, 0, z, yaw, (m) => cadeiraMadeira(m, '#a56f3f'));
    seat(ctx, 'Cadeira', v(-13.6, F + 0.48, z), yaw, () => [], 'Sentar', -0.65);
  }
  vela(ctx, 'cozinha', v(-13.25, F + 0.785, 16.8), v(-13.1, F + 0.9, 16.8));
  // filtro de barro no banquinho
  poe(sCozinha, -11.6, 0, 13.6, L, (m) => mesaMadeira(m, 0.44, 0.44, 0.5, '#a56f3f'));
  b.physics.addStaticBox([0.45, 0.5, 0.45], [-11.6, F + 0.25, 13.6]);
  clayFilter(ctx, v(-11.6, F + 0.5, 13.6), L);
  quad(sCozinha, QUADRO.calendario, 0.42, 0.55, -14.6, 1.95, z0 + T, 0);
  poe(sCozinha, midX - t2, 2.05, 15.2, L, (m) => {
    m.mat('quadros', QUADRO.relogio);
    m.disco2(0.14, [0, 0, 0.02], '#ffffff', 18);
  });
  poe(sCozinha, -14.45, 0, 19.98, 0, (m) => lixeira(m, '#2c63b8', 0.15, 0.36));
  b.physics.addStaticCylinder(0.15, 0.36, [-14.45, F + 0.18, 19.98]);

  // ================= BANHEIRO =================
  const roupas = new Roupas(ctx);
  shower(ctx, v(-16.15, F + 2.15, 21.1), F, roupas);
  tanque(ctx, roupas, v(-11.58, F, 23.0), L);
  vela(ctx, 'banheiro', v(-12.42, F + 1.257, z1 - T - 0.06), v(-12.3, F + 1.2, 26.4));
  poe(sBanheiro, -15.7, 0, 21.03, 0, (m) => {
    m.mat('ceramica');
    m.bloco([1.3, 0.025, 1.3], [0, 0, 0], '#dfeaf0', { faces: 'fdc', tapa: false });
    m.mat('granito');
    m.bloco([1.32, 0.07, 0.06], [0, 0, 0.68], '#d8d8d6', { faces: 'ftdc', tapa: false });
    m.bloco([0.06, 0.07, 1.42], [0.66, 0, 0.0], '#d8d8d6', { faces: 'fdec', tapa: false });
    m.mat('inox');
    m.disco(0.05, [-0.1, 0.028, 0.1], '#8f9598', 10);
    // sabonete e xampu na saboneteira
    m.mat('azulejo', 0, { brilho: 0.7 });
    m.bloco([0.3, 0.02, 0.1], [0.05, 1.15, -0.6], '#f4f8fa', { faces: 'fdecb' });
    m.mat('liso', 0, { brilho: 0.5 });
    m.fofo([0.08, 0.03, 0.05], [-0.04, 1.17, -0.6], '#f2a8c0', { m: 2, quina: 3, tapa: false });
    m.torno([[0.028, 0], [0.03, 0.13], [0.012, 0.16], [0.012, 0.18]], [0.06, 1.17, -0.61], '#3f9a5a', 8);
    m.torno([[0.026, 0], [0.028, 0.11], [0.014, 0.13], [0.014, 0.15]], [0.13, 1.17, -0.61], '#e8b23a', 8);
  });
  poe(sBanheiro, 0, 1.98, 21.73, 0, (m) => cortinaDeBoxe(m, xl + 0.02, -15.52, -15.04, 0, 1.78, PANO.azul));
  poe(sBanheiro, -14.75, 0, 21.6, O, (m) => tapete(m, 0.75, 0.5, PANO.retalho));
  poe(sBanheiro, -15.95, 0, 26.4, O, (m) => vasoSanitario(m));
  b.physics.addStaticBox([0.4, 0.4, 0.5], [-15.95, F + 0.2, 26.4]);
  b.physics.addStaticBox([0.2, 0.42, 0.5], [-16.25, F + 0.7, 26.4]);
  const flush = (): Action[] => [
    {
      label: 'Dar descarga',
      run: () => {
        ctx.audio.oneShot('flush', v(-16.1, F + 0.7, 26.4));
        ctx.hud.toast('Fluuush!');
      },
    },
  ];
  seat(ctx, 'Vaso sanitário', v(-15.9, F + 0.46, 26.4), O, flush);
  poe(sBanheiro, -15.6, 0.72, z1 - T, S, (m) => {
    // papel higiênico
    m.mat('inox');
    m.cano([[-0.07, 0.04, 0.005], [-0.07, 0, 0.06], [0.07, 0, 0.06]], 0.005, '#c9ced2', 4);
    m.mat('tecido');
    m.em(0, 0, 0.06, 0, () => m.cilindro(0.05, 0.05, 0.1, [0, -0.05, 0], '#f7f6f2', { lados: 10, fundo: true, tapa: false }), 0, Math.PI / 2);
    m.quad([-0.05, -0.17, 0.112], [0.05, -0.17, 0.112], [0.05, 0, 0.111], [-0.05, 0, 0.111], '#f7f6f2');
  });
  poe(sBanheiro, -16.15, 0, 25.75, 0, (m) => lixeira(m, '#e4e6e2', 0.11, 0.26));
  // lavatório com espelho e a prateleira das escovas
  poe(sBanheiro, -12.6, 0, 26.93, S, (m) => lavatorio(m));
  b.physics.addStaticBox([0.2, 0.75, 0.2], [-12.6, F + 0.375, 26.95]);
  b.physics.addStaticBox([0.5, 0.15, 0.4], [-12.6, F + 0.82, 26.9]);
  faucet(ctx, v(-12.6, F + 1.0, 26.95), S, 'Pia do banheiro', F + 0.862, 0.12);
  quad(sBanheiro, QUADRO.espelho, 0.5, 0.66, -12.6, 1.68, z1 - T, S);
  poe(sBanheiro, -12.6, 1.24, z1 - T - 0.06, S, (m) => {
    m.mat('azulejo', 0, { brilho: 0.7 });
    m.bloco([0.46, 0.016, 0.12], [0, 0, 0], '#f4f8fa', { faces: 'fdecb', tapa: false });
    m.torno([[0.03, 0], [0.034, 0.09]], [-0.14, 0.016, 0], '#8fc0e0', 8);
    m.mat('liso', 0, { brilho: 0.4 });
    m.cano([[-0.14, 0.03, 0], [-0.12, 0.19, 0.01]], 0.005, '#e0443a', 4);
    m.cano([[-0.145, 0.03, 0], [-0.165, 0.185, 0]], 0.005, '#2f8f3a', 4);
    m.bloco([0.15, 0.03, 0.035], [0.08, 0.016, 0], '#f1f1ee', { tapa: false });
    m.bloco([0.05, 0.031, 0.036], [0.1, 0.016, 0], '#d8281f', { tapa: false });
  });
  poe(sBanheiro, xl, 1.35, 23.0, O, (m) => toalhaNoVarao(m, 0.55, 0.75, PANO.banho));
  // cesto de roupa suja
  poe(sBanheiro, -11.6, 0, 25.4, 0.5, (m) => {
    m.mat('palha');
    m.torno([[0.19, 0], [0.24, 0.3], [0.25, 0.5], [0.262, 0.52], [0.24, 0.5]], [0, 0, 0], '#c99a5a', 14);
    m.mat('panos', PANO.listra, { brilho: 0 });
    m.fofo([0.42, 0.2, 0.42], [0, 0.4, 0], '#ffffff', { m: 4, quina: 2.4, tapa: false });
    m.tapa(-0.18, 0, -0.18, 0.18, 0.5, 0.18);
  });
  b.physics.addStaticCylinder(0.24, 0.52, [-11.6, F + 0.26, 25.4]);
  ctx.ix.add({ name: 'Cesto de roupa', pos: v(-11.95, F + 0.7, 25.35), radius: 1.0, actions: () => roupas.noCesto() });
  // vitrô basculante
  sBanheiro.vidro.em(x0 + T * 0.55, F + 1.95, 24.1, O, () => {
    const g = sBanheiro.vidro;
    g.mat('liso', 0, { brilho: 0.8 });
    for (let i = 0; i < 4; i++) g.em(0, -0.19 + i * 0.125, 0, 0, () => g.bloco([0.58, 0.118, 0.004], [0, -0.06, 0], '#e8f2f2', { faces: 'ft', tapa: false }), 0.5);
  });

  // ================= QUARTO =================
  poe(sQuarto, -10.12, 0, 25.9, O, (m) => cama(m, 1.4, 2.0, '#8f5c34'));
  b.physics.addStaticBox([2.0, 0.35, 1.4], [-10.12, F + 0.175, 25.9]);
  b.physics.addStaticBox([0.08, 0.9, 1.4], [-11.08, F + 0.45, 25.9]);
  bedLike(ctx, 'Cama', v(-10.12, F + 0.52, 25.9), O, v(-8.6, F, 25.9));
  poe(sQuarto, -10.9, 0, 24.88, O, (m) => {
    mesinha(m, 0.44, 0.4, 0.52, '#8f5c34');
    abajur(m, 0.52, '#f2d9a8');
    m.mat('compensado');
    m.bloco([0.09, 0.02, 0.13], [0.14, 0.52, 0.08], '#7a2430', { tapa: false });
  });
  b.physics.addStaticBox([0.4, 0.52, 0.44], [-10.9, F + 0.26, 24.88]);
  vela(ctx, 'quarto', v(-10.95, F + 0.52, 25.02), v(-10.5, F + 0.8, 24.75));
  poe(sQuarto, -8.55, 0, 25.7, O, (m) => tapete(m, 1.0, 0.6, PANO.croche));
  poe(sQuarto, -8.95, 0, 24.75, 0.9, (m) => sandalias(m, '#d8a21b'));
  // guarda-roupa (abre e troca de roupa)
  wardrobe(ctx, v(-7.5, F, 26.85), S, ROUPAS, (o) => OUTFITS.includes(o) || armario.tem(o.name) || (o === MEU_JEITO && meu.montou), () =>
    (ctx as unknown as LojaCtx).visual.loja({ titulo: 'SEU GUARDA-ROUPA', dono: '', raiz: b.scene, chao: F, pos: v(-7.75, F, 25.75), yaw: S }, undefined, true));
  quad(sQuarto, QUADRO.forro, 0.6, 0.78, -9.5, 1.6, z1 - T, S);
  quad(sQuarto, QUADRO.santo, 0.26, 0.32, midX + t2, 1.55, 25.9, O);
  poe(sQuarto, xr, 1.45, 24.3, L, (m) => cortina(m, 1.4, 1.1, PANO.chita, 0.4));
  hammock(sQuarto, ctx, midX + t2, xr, 22.4, F);

  return { spawn: v(-9.2, F + 1.0, 15.6), frontDoor, bed: v(-8.6, F + 1.0, 25.9), roupas };
}

/** Rede de dormir listrada, presa nos armadores das paredes. Balança. */
function hammock(sala: Sala, ctx: PropCtx, xa: number, xb: number, z: number, F: number): void {
  const hookY = F + 1.75;
  const lowY = F + 0.62;
  const cx = (xa + xb) / 2;
  const pano = sala.movel([cx, hookY, z], (m) => rede(m, xb - xa, hookY - lowY, PANO.listra));
  ctx.b.scene.add(pano);
  sala.m.em(xa, hookY, z, Math.PI / 2, () => armador(sala.m));
  sala.m.em(xb, hookY, z, -Math.PI / 2, () => armador(sala.m));

  let t = 0;
  let lying = false;
  let angle = 0;
  const depth = hookY - (lowY + 0.05);
  ctx.ix.onUpdate((dt) => {
    t += dt;
    angle = Math.sin(t * 1.4) * (lying ? 0.14 : 0.025);
    pano.rotation.x = angle;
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
