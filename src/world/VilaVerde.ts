import * as THREE from 'three';
import { Builder, type Frame, type ShopFront } from './Builder';
import type { PlaceId } from '../economy/Schedule';
import { asphaltTexture, cobbleTexture, concreteTexture, muralTexture } from './textures';
import { STREET_MOUTHS } from './Terrain';

/**
 * Trecho do jogo atual (protótipo, na Vila Nova), em greybox:
 *  - Av. Sete de Setembro (leste-oeste) com comércio do lado norte.
 *  - Rua do Calçamento descendo para o sul, com casas e calçada alta, até a Av. Quinze.
 *  - Rua de areia a oeste, com campinho.
 *  - Casa com escada externa para a laje (teste de escada).
 *
 * O chão (relevo, areia) e o resto das ruas vêm da cidade (world/city): aqui o chão da cidade é
 * plano na altura 0 e as ruas dela terminam nas bordas do trecho.
 *
 * Eixos: x = leste, z = sul, y = cima. Unidade: metros.
 */

const PAINT = ['#7fbf8e', '#5fb3c7', '#e89a9a', '#f0d26b', '#ef9d5a', '#b8d98c', '#9fc3e6', '#f4efe2'];

export interface WorldInfo {
  shopFronts: { id: PlaceId; front: ShopFront }[];
  /** Centro (x) do lote da bodega, frente em z = -9. */
  bodegaX: number;
  padariaX: number;
  spawn: THREE.Vector3;
  /** Áreas com nome, para mostrar onde o jogador está. */
  zones: { name: string; minX: number; maxX: number; minZ: number; maxZ: number }[];
}

export function buildVilaVerde(b: Builder): WorldInfo {
  // ---------- avenida (leste-oeste), z de -6 a 6 ----------
  const avLen = 220;
  const av = new THREE.Mesh(new THREE.PlaneGeometry(avLen, 12), b.texMat(asphaltTexture([avLen / 8, 1.5])));
  av.rotation.x = -Math.PI / 2;
  av.position.y = 0.01;
  av.receiveShadow = true;
  b.scene.add(av);
  // faixa amarela dupla e faixas brancas tracejadas
  b.box([avLen, 0.01, 0.1], [0, 0.02, -0.12], b.mat('#e6c229'), { collide: false, shadow: false });
  b.box([avLen, 0.01, 0.1], [0, 0.02, 0.12], b.mat('#e6c229'), { collide: false, shadow: false });
  for (let x = -avLen / 2; x < avLen / 2; x += 6) {
    b.box([3, 0.01, 0.12], [x, 0.02, -3], b.mat('#e9e9e2'), { collide: false, shadow: false });
    b.box([3, 0.01, 0.12], [x, 0.02, 3], b.mat('#e9e9e2'), { collide: false, shadow: false });
  }
  // faixa de pedestre na boca da rua de calçamento
  for (let k = 0; k < 11; k++) {
    b.box([3, 0.012, 0.5], [-7.5, 0.022, -5.25 + k * 1.0], b.mat('#efefe8'), { collide: false, shadow: false });
  }
  // lombada
  b.box([0.6, 0.12, 12], [30, 0.06, 0], b.mat('#e0c13a'), { shadow: false });
  b.box([0.6, 0.12, 12], [-30, 0.06, 0], b.mat('#e0c13a'), { shadow: false });

  // calçadas da avenida (0,15 m: sobe sem precisar de degrau), abertas nas bocas das ruas:
  // rua de calçamento (x de -5 a 5) e rua de areia (x -45 a -35) no lado sul, e as ruas da cidade
  // que chegam na avenida (Terrain.STREET_MOUTHS), com o calçamento indo até o asfalto
  const curbH = 0.15;
  const cut = (gaps: [number, number][]): [number, number][] => {
    const out: [number, number][] = [];
    let a = -avLen / 2;
    for (const [g0, g1] of [...gaps].sort((p, q) => p[0] - q[0])) {
      out.push([a, g0]);
      a = g1;
    }
    out.push([a, avLen / 2]);
    return out;
  };
  const mouths = (side: number) => STREET_MOUTHS.filter((m) => m[2] === side).map((m) => [m[0], m[1]] as [number, number]);
  const northSegs = cut(mouths(-1));
  const southSegs = cut([[-45, -35], [-5, 5], ...mouths(1)]);
  for (const [segs, z] of [
    [northSegs, -7.5],
    [southSegs, 7.5],
  ] as const) {
    for (const [a, c] of segs) {
      b.box([c - a, curbH, 3], [(a + c) / 2, curbH / 2, z], b.texMat(concreteTexture([(c - a) / 2, 1.5])));
      // meio-fio pintado de branco
      b.box([c - a, curbH + 0.01, 0.18], [(a + c) / 2, curbH / 2, z - Math.sign(z) * 1.45], b.mat('#ecebe4'), { collide: false });
    }
  }
  for (const [x0, x1, side] of STREET_MOUTHS) {
    const boca = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, 3), b.texMat(cobbleTexture([(x1 - x0) / 4, 0.75])));
    boca.rotation.x = -Math.PI / 2;
    boca.position.set((x0 + x1) / 2, 0.012, side * 7.5);
    boca.receiveShadow = true;
    b.scene.add(boca);
  }

  // ---------- comércio do lado norte da avenida ----------
  const shops: { id: PlaceId; name: string; sub?: string; color: string; bg: string; fg: string; w: number }[] = [
    { id: 'fliperama', name: 'FLIPERAMA TURBO', sub: 'FICHAS • SINUCA', color: '#3f6fb0', bg: '#111', fg: '#ffd21f', w: 9 },
    { id: 'bar', name: 'BAR DO CHICO', sub: 'CERVEJA GELADA • FORRÓ', color: '#d8473d', bg: '#f6e9c4', fg: '#b3261e', w: 8 },
    { id: 'padaria', name: 'PADARIA PÃO QUENTE', sub: 'PÃO FRANCÊS • TAPIOCA • CAFÉ', color: '#f2d07b', bg: '#fff7df', fg: '#8a3b12', w: 10 },
    { id: 'lanhouse', name: 'LAN HOUSE CONECTA', sub: 'INTERNET • JOGOS • R$ 1,50/H', color: '#8fc6e0', bg: '#0f2f66', fg: '#ffffff', w: 9 },
    { id: 'salao', name: 'SALÃO DA NETINHA', sub: 'CORTE • ESCOVA • LUZES', color: '#e6a3c4', bg: '#ffffff', fg: '#c2185b', w: 8 },
    { id: 'farmacia', name: 'FARMÁCIA POPULAR', color: '#f4efe2', bg: '#1e7a3b', fg: '#ffffff', w: 9 },
    { id: 'restaurante', name: 'RESTAURANTE SABOR', sub: 'SELF-SERVICE • PF • BAIÃO DE DOIS', color: '#e98d4f', bg: '#fff3d6', fg: '#2f6a1f', w: 11 },
    { id: 'locadora', name: 'LOCADORA ESTRELA', sub: 'FITAS • DVD • LANÇAMENTOS', color: '#5d5aa8', bg: '#ffd400', fg: '#1d1a6b', w: 9 },
  ];
  const shopFronts: { id: PlaceId; front: ShopFront }[] = [];
  let sx = -50;
  let padariaX = 0;
  for (const s of shops) {
    const f: Frame = { x: sx + s.w / 2, z: -14, rotY: 0 };
    // a padaria tem interior e emprego: construída à parte (Padaria.ts)
    if (s.id === 'padaria') {
      padariaX = sx + s.w / 2;
      sx += s.w + 0.4;
      continue;
    }
    shopFronts.push({ id: s.id, front: b.shop({ frame: f, w: s.w, d: 10, color: s.color, name: s.name, sub: s.sub, signBg: s.bg, signFg: s.fg }) });
    sx += s.w + 0.4;
  }
  // a bodega do Seu Zé (na esquina leste) é construída à parte, com interior: ver Bodega.ts
  const bodegaX = sx + 4.5;

  // ---------- rua de calçamento (norte-sul), x de -4 a 4, z de 9 a 93 (dali segue a da cidade) ----------
  const ruaLen = 84;
  const rua = new THREE.Mesh(new THREE.PlaneGeometry(8, ruaLen + 3), b.texMat(cobbleTexture([2, (ruaLen + 3) / 4])));
  rua.rotation.x = -Math.PI / 2;
  rua.position.set(0, 0.012, 6 + (ruaLen + 3) / 2);
  rua.receiveShadow = true;
  b.scene.add(rua);

  // lado oeste: calçada alta (0,45 m) com degraus na frente de cada casa
  const highH = 0.45;
  b.box([2.5, highH, ruaLen], [-5.25, highH / 2, 9 + ruaLen / 2], b.texMat(concreteTexture([1.25, ruaLen / 2])));
  // lado leste: calçada normal
  b.box([2.5, curbH, ruaLen], [5.25, curbH / 2, 9 + ruaLen / 2], b.texMat(concreteTexture([1.25, ruaLen / 2])));

  const houseW = 7;
  let i = 0;
  for (let z = 13; z + houseW / 2 < 9 + ruaLen; z += houseW + 0.3) {
    // oeste (frente para leste = rotY +90°). Os dois primeiros lotes são a casa do jogador.
    const playerLot = z < 27;
    const fw: Frame = { x: -6.5 - 5, z: z + houseW / 2, rotY: Math.PI / 2 };
    if (!playerLot) b.house({
      frame: fw,
      w: houseW,
      d: 10,
      base: highH,
      color: PAINT[i % PAINT.length],
      roof: i % 3 === 0 ? 'telha' : 'laje',
      tank: i % 2 === 0 ? 'azul' : 'cinza',
    });
    // degraus de 0,15 m descendo da calçada alta para a rua
    const stepZ = z + houseW / 2 - houseW / 4;
    if (!playerLot) {
      b.box([0.9, 0.15, 1.4], [-3.55, 0.075, stepZ], b.mat('#b5ae9f'));
      b.box([0.45, 0.3, 1.4], [-3.775, 0.15, stepZ], b.mat('#b5ae9f'));
    }
    // cadeiras na calçada em algumas casas (e na do jogador)
    if (i % 3 === 1) {
      b.plasticChair(-5.4, highH, z + 1.5, Math.PI / 2, '#2c63b8');
      b.plasticChair(-5.4, highH, z + 2.4, Math.PI / 2 + 0.3, '#d23a2e');
    }

    // leste (frente para oeste)
    const fe: Frame = { x: 6.5 + 5, z: z + houseW / 2, rotY: -Math.PI / 2 };
    b.house({
      frame: fe,
      w: houseW,
      d: 10,
      color: PAINT[(i + 4) % PAINT.length],
      roof: i % 3 === 2 ? 'telha' : 'laje',
      tank: i % 2 === 1 ? 'azul' : undefined,
    });
    i++;
  }


  // ---------- casa com escada externa para a laje (teste de escada) ----------
  {
    const hx = 22;
    const hz = 34;
    const h = 3;
    b.house({ frame: { x: hx, z: hz, rotY: -Math.PI / 2 }, w: 10, d: 10, color: '#c7b8a4', roof: 'laje', tank: 'azul' });
    // escada ao longo da parede norte, subindo para oeste -> leste
    const steps = 18;
    const rise = h / steps;
    const run = 0.3;
    const x0 = hx - 5 + 0.2;
    const stair = b.mat('#9d968a');
    for (let s = 0; s < steps; s++) {
      const top = rise * (s + 1);
      b.box([run, top, 1.1], [x0 + s * run + run / 2, top / 2, hz - 5 - 0.55], stair);
    }
    // patamar no topo da escada, de onde se entra na laje
    b.box([0.8, h, 1.1], [x0 + steps * run + 0.4, h / 2, hz - 5 - 0.55], stair);
    b.box([0.1, 1, 1.1], [x0 + steps * run + 0.85, h + 0.5, hz - 5 - 0.55], b.mat('#333'));
    // corrimão (visual) e parapeito da laje com abertura no topo da escada
    b.box([steps * run, 0.05, 0.05], [x0 + (steps * run) / 2, h / 2 + 1, hz - 5 - 1.08], b.mat('#333'), { collide: false }).rotation.z = Math.atan2(h, steps * run);
    const parapet = b.mat('#c7b8a4');
    b.box([10, 0.7, 0.15], [hx, h + 0.35, hz + 4.92], parapet);
    b.box([0.15, 0.7, 10], [hx + 4.92, h + 0.35, hz], parapet);
    b.box([0.15, 0.7, 10], [hx - 4.92, h + 0.35, hz], parapet);
    b.box([3, 0.7, 0.15], [hx + 3.5, h + 0.35, hz - 4.92], parapet);
    // varal na laje
    b.box([0.06, 1.6, 0.06], [hx - 3, h + 0.8, hz + 2], b.mat('#666'));
    b.box([0.06, 1.6, 0.06], [hx + 2, h + 0.8, hz + 2], b.mat('#666'));
    const roupas = ['#d33', '#36c', '#fd3', '#fff', '#3a3'];
    for (let k = 0; k < 5; k++) {
      b.box([0.6, 0.7, 0.02], [hx - 2.4 + k * 0.95, h + 1.2, hz + 2], b.mat(roupas[k], { side: THREE.DoubleSide }), { collide: false });
    }
  }

  // ---------- rua de areia e campinho (oeste) ----------
  // a rua de areia é o próprio chão; marcamos com sulcos de pneu
  for (let z = 10; z < 90; z += 4) {
    b.box([0.4, 0.005, 3.5], [-41.5, 0.006, z], b.mat('#c9b07a'), { collide: false, shadow: false });
    b.box([0.4, 0.005, 3.5], [-38.5, 0.006, z], b.mat('#c9b07a'), { collide: false, shadow: false });
  }
  // campinho de areia com traves
  const cx = -70;
  const cz = 40;
  const linha = b.mat('#f6f2e6');
  b.box([24, 0.01, 0.12], [cx, 0.015, cz - 18], linha, { collide: false, shadow: false });
  b.box([24, 0.01, 0.12], [cx, 0.015, cz + 18], linha, { collide: false, shadow: false });
  b.box([0.12, 0.01, 36], [cx - 12, 0.015, cz], linha, { collide: false, shadow: false });
  b.box([0.12, 0.01, 36], [cx + 12, 0.015, cz], linha, { collide: false, shadow: false });
  b.box([24, 0.01, 0.12], [cx, 0.015, cz], linha, { collide: false, shadow: false });
  const trave = b.mat('#e8e8e8');
  for (const gz of [cz - 18, cz + 18]) {
    b.cylinder(0.06, 2.1, [cx - 2.5, 1.05, gz], trave);
    b.cylinder(0.06, 2.1, [cx + 2.5, 1.05, gz], trave);
    b.box([5.1, 0.12, 0.12], [cx, 2.1, gz], trave, { collide: false });
  }
  // muro com pichação na frente do campinho
  b.box([24, 2.2, 0.25], [cx, 1.1, 14], b.mat('#e8e1d1'));
  b.plane(8, 2, [cx - 6, 1.1, 14.14], muralTexture('#e8e1d1', 'DISK GÁS 3222-1010', '#c81e1e'));
  b.plane(8, 2, [cx + 6, 1.1, 14.14], muralTexture('#e8e1d1', 'VOTE TONHÃO 15.123', '#0b6b2a'));

  // ---------- praça na esquina sudeste ----------
  b.box([24, 0.15, 18], [32, 0.075, 18], b.texMat(concreteTexture([12, 9])));
  b.coconutTree(26, 13, 8, 0.8);
  b.coconutTree(38, 22, 7, 0.5);
  b.shadeTree(32, 18, 1.2);
  for (const [bx, bz] of [
    [28, 23],
    [36, 13],
  ]) {
    b.box([2, 0.1, 0.5], [bx, 0.6, bz], b.mat('#9a8f7f'));
    b.box([0.3, 0.45, 0.4], [bx - 0.8, 0.375, bz], b.mat('#9a8f7f'));
    b.box([0.3, 0.45, 0.4], [bx + 0.8, 0.375, bz], b.mat('#9a8f7f'));
    for (const dx of [-0.5, 0.5]) b.seats.push({ name: 'Banco da praça', pos: new THREE.Vector3(bx + dx, 0.69, bz), yaw: 0 });
  }
  b.payphone(22, 8.2, Math.PI);
  b.busStop(52, 8.3, Math.PI);
  // banca de revista
  b.box([3, 2.6, 2.2], [42, 1.45, 12], b.mat('#2f7f4a'));
  b.box([3.4, 0.12, 2.8], [42, 2.85, 12.2], b.mat('#2f7f4a'));
  b.plane(3, 0.75, [42, 2.2, 13.12], muralTexture('#2f7f4a', 'BANCA DO ZECA', '#ffffff'));

  // ---------- postes e fios ----------
  const avPoles: THREE.Vector3[] = [];
  for (let x = -100; x <= 100; x += 25) {
    if ((x > -47 && x < -33) || (x > -7 && x < 7)) continue;
    avPoles.push(b.pole(x, 6.6, -1));
  }
  b.wires(avPoles);
  const ruaPoles: THREE.Vector3[] = [];
  for (let z = 15; z <= 85; z += 20) ruaPoles.push(b.pole(4.4, z, 1));
  b.wires(ruaPoles.map((p) => p.clone()));

  // ---------- árvores e carros ----------
  for (const [tx, tz] of [
    [-60, 8.8],
    [64, 8.8],
    [30, 60],
    [-30, 30],
    [-50, 70],
    [45, 55],
  ]) {
    b.shadeTree(tx, tz, 1);
  }
  for (const [tx, tz] of [
    [-25, -8],
    [62, -8],
    [-90, 20],
    [60, 30],
  ]) {
    b.coconutTree(tx, tz, 7 + (tx % 3), 0.7);
  }
  b.parkedCar(-2.6, 58, Math.PI, '#e8e3d6');
  b.parkedCar(-12, -4.5, Math.PI / 2, '#2a5aa8', 'kombi');
  b.parkedCar(18, 4.3, -Math.PI / 2, '#3b7a3a');

  return {
    shopFronts,
    bodegaX,
    padariaX,
    spawn: new THREE.Vector3(-5.2, highH + 1.2, 14),
    zones: [
      { name: 'Sua casa (alugada)', minX: -16.5, maxX: -6.5, minZ: 13, maxZ: 27.3 },
      { name: 'Bodega do Seu Zé', minX: bodegaX - 4, maxX: bodegaX + 4, minZ: -19, maxZ: -9 },
      { name: 'Padaria Pão Quente', minX: padariaX - 5, maxX: padariaX + 5, minZ: -19, maxZ: -9 },
      { name: 'Av. Sete de Setembro', minX: -110, maxX: 110, minZ: -20, maxZ: 9 },
      { name: 'Praça', minX: 20, maxX: 44, minZ: 9, maxZ: 27 },
      { name: 'Rua do Calçamento', minX: -17, maxX: 17, minZ: 9, maxZ: 93 },
      { name: 'Campinho', minX: -82, maxX: -58, minZ: 14, maxZ: 60 },
      { name: 'Rua da Areia', minX: -46, maxX: -34, minZ: 9, maxZ: 93 },
    ],
  };
}
