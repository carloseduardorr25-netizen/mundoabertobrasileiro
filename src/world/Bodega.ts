import * as THREE from 'three';
import type { Builder } from './Builder';
import { interiorWallTexture, plaqueTexture, signTexture, steelDoorTexture, wallTexture } from './textures';
import { RoomLight, type PropCtx } from '../interaction/props';
import { CharacterModel } from '../player/CharacterModel';
import { hoursText, isOpenNow, nextOpening, placeInfo } from '../economy/Schedule';
import type { Wallet } from '../economy/Wallet';
import type { ShopPanel } from '../ui/ShopPanel';
import bodegaData from '../data/bodega.json';

export interface BodegaCtx extends PropCtx {
  wallet: Wallet;
  panel: ShopPanel;
}

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/**
 * Bodega do Seu Zé: mercearia de esquina, com balcão, prateleiras, freezer de
 * picolé e o caderno de fiado. Abre e fecha pelo horário (porta de aço de
 * enrolar). Dá para entrar sem tela de carregamento.
 *
 * Frente para a avenida (sul, +z) em z = -9; fundo em z = -19.
 */
export function buildBodega(b: Builder, ctx: BodegaCtx, cx: number): { inside: (p: THREE.Vector3) => boolean } {
  const info = placeInfo('bodega');
  const x0 = cx - 4;
  const x1 = cx + 4;
  const zb = -19;
  const zf = -9;
  const H = 3.6;
  const F = 0.16;
  const openW = 5;
  const openH = 2.6;
  const T = 0.2;

  const ext = b.texMat(wallTexture('#c9e6b5'));
  const int = b.texMat(interiorWallTexture('#f4e9c9'));
  const edge = b.mat('#e0dccb');

  // piso de cimento queimado vermelho (clássico de bodega)
  b.box([8, F, 10], [cx, F / 2, -14], b.mat('#9c3b2c', { roughness: 0.45 }));
  // paredes
  b.box([8, H, T], [cx, H / 2, zb + T / 2], [edge, edge, edge, edge, int, ext]);
  b.box([T, H, 10], [x0 + T / 2, H / 2, -14], [int, ext, edge, edge, edge, edge]);
  b.box([T, H, 10], [x1 - T / 2, H / 2, -14], [ext, int, edge, edge, edge, edge]);
  const sideW = (8 - openW) / 2;
  b.box([sideW, H, T], [x0 + sideW / 2, H / 2, zf - T / 2], [edge, edge, edge, edge, ext, int]);
  b.box([sideW, H, T], [x1 - sideW / 2, H / 2, zf - T / 2], [edge, edge, edge, edge, ext, int]);
  b.box([openW, H - openH - F, T], [cx, F + openH + (H - openH - F) / 2, zf - T / 2], [edge, edge, edge, edge, ext, int]);
  // teto
  b.box([8, 0.15, 10], [cx, H + 0.075, -14], [edge, edge, b.mat('#8f8a80'), b.mat('#f2eee2', { emissive: '#3a3a36' }), edge, edge]);
  // letreiro, placa de horário e plaquinha de fiado
  b.plane(4.8, 1.0, [cx, F + openH + 0.45, zf + 0.01], signTexture('BODEGA DO SEU ZÉ', '#f7f1d0', '#2b5d12', 'SECOS E MOLHADOS • DESDE 1979'));
  b.plane(1.3, 0.75, [x1 - sideW / 2, 1.7, zf + 0.01], plaqueTexture(['HORÁRIO', ...hoursText(info).split(' · ')]));
  b.plane(1.0, 0.35, [cx - 1.0, 2.35, -14.47], plaqueTexture(['FIADO SÓ AMANHÃ'], '#fff', '#b3261e'));

  // porta de aço (topo fixo, "desce" escalando)
  const doorGeo = new THREE.BoxGeometry(openW, 1, 0.06);
  doorGeo.translate(0, -0.5, 0);
  const door = new THREE.Mesh(doorGeo, b.texMat(steelDoorTexture()));
  door.position.set(cx, F + openH, zf + 0.05);
  door.castShadow = true;
  b.scene.add(door);
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, openW, 12), b.mat('#7d8085', { metalness: 0.5 }));
  roll.rotation.z = Math.PI / 2;
  roll.position.set(cx, F + openH + 0.13, zf + 0.12);
  b.scene.add(roll);
  const doorCollider = b.physics.addStaticBox([openW, openH, 0.1], [cx, F + openH / 2, zf + 0.05]);

  // ---------- balcão ----------
  const counterZ = -14.2;
  const wood = b.mat('#7a4f2e', { roughness: 0.7 });
  b.box([5.6, 1.0, 0.6], [cx - 0.6, F + 0.5, counterZ], wood);
  b.box([5.7, 0.05, 0.7], [cx - 0.6, F + 1.02, counterZ], b.mat('#d8cfb8', { roughness: 0.4 }), { collide: false });
  b.box([1.4, 1.0, 0.08], [x1 - 0.9, F + 0.5, counterZ], wood); // portinhola
  // vitrine de doces em cima do balcão
  const glass = new THREE.MeshStandardMaterial({ color: '#cfe8f0', transparent: true, opacity: 0.25, roughness: 0.05 });
  b.box([1.6, 0.4, 0.5], [cx - 2.0, F + 1.25, counterZ], glass, { collide: false, shadow: false });
  const candy = ['#e0443a', '#f2c12e', '#2f8f3a', '#2c63b8', '#f28ab0', '#8a4b2a'];
  for (let i = 0; i < 18; i++) {
    b.box([0.12, 0.08, 0.12], [cx - 2.7 + (i % 9) * 0.17, F + 1.1 + Math.floor(i / 9) * 0.12, counterZ + (i % 2 ? 0.1 : -0.1)], b.mat(candy[i % candy.length]), { collide: false, shadow: false });
  }
  // caderno de fiado e balança
  b.box([0.3, 0.03, 0.22], [cx + 0.4, F + 1.06, counterZ + 0.05], b.mat('#2c4f9a'), { collide: false });
  b.box([0.35, 0.12, 0.3], [cx + 1.3, F + 1.1, counterZ], b.mat('#e8e6df'), { collide: false });
  b.box([0.3, 0.3, 0.05], [cx + 1.3, F + 1.32, counterZ - 0.12], b.mat('#c62828'), { collide: false });

  // ---------- prateleiras no fundo, cheias de produtos ----------
  const shelfMat = b.mat('#6b4a2e');
  for (const y of [0.55, 1.15, 1.75, 2.35]) b.box([7.4, 0.04, 0.45], [cx, F + y, zb + 0.45], shelfMat, { collide: false });
  b.physics.addStaticBox([7.4, 2.5, 0.45], [cx, F + 1.25, zb + 0.45]);
  {
    const colors = ['#e0443a', '#f2c12e', '#2f8f3a', '#2c63b8', '#f4efe2', '#8a4b2a', '#e98d2f', '#6a3fa0', '#1d1d1d', '#c62828'];
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.6 });
    const count = 4 * 30;
    const inst = new THREE.InstancedMesh(geo, mat, count);
    const m = new THREE.Matrix4();
    const col = new THREE.Color();
    let k = 0;
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (const y of [0.57, 1.17, 1.77, 2.37]) {
      let x = x0 + 0.5;
      while (x < x1 - 0.5 && k < count) {
        const w = 0.12 + rnd() * 0.18;
        const h = 0.15 + rnd() * 0.28;
        m.makeScale(w, h, 0.18 + rnd() * 0.15);
        m.setPosition(x + w / 2, F + y + h / 2, zb + 0.45);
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
  // sacos de arroz e feijão empilhados, garrafões de água e freezer de picolé
  for (let i = 0; i < 5; i++) {
    b.box([0.55, 0.25, 0.4], [x0 + 0.6, F + 0.13 + i * 0.26, -10.2 + (i % 2) * 0.05], b.mat(i % 2 ? '#efe6cf' : '#e6dcc0'), { collide: i === 0 });
  }
  b.physics.addStaticBox([0.6, 1.3, 0.45], [x0 + 0.6, F + 0.65, -10.2]);
  for (let i = 0; i < 3; i++) b.cylinder(0.14, 0.45, [x0 + 0.5 + i * 0.32, F + 0.23, -11.2], b.mat('#7fd0ff', { transparent: true, opacity: 0.7 }));
  b.box([1.4, 0.9, 0.7], [x1 - 1.0, F + 0.45, -10.4], b.mat('#f4f3ee', { roughness: 0.3 }));
  b.box([1.42, 0.08, 0.72], [x1 - 1.0, F + 0.94, -10.4], b.mat('#2c63b8'), { collide: false });
  b.plane(1.0, 0.3, [x1 - 1.0, F + 0.6, -10.04], plaqueTexture(['PICOLÉ • SORVETE'], '#2c63b8', '#ffffff'));

  // luz
  const light = new RoomLight(ctx, v(cx, H - 0.06, -14), '#f4f7ff');

  // ---------- Seu Zé ----------
  const ze = new CharacterModel({
    skin: '#9a6a46',
    hair: '#cfcfcf',
    belly: true,
    mustache: true,
    outfit: { name: 'Seu Zé', shirt: '#f2f2ee', stripe: '#d8d8d0', shorts: '#5a4a3a', cap: null, sandal: '#3b2616' },
  });
  ze.group.position.set(cx - 0.6, F, counterZ - 0.85);
  b.scene.add(ze.group);

  // ---------- funcionamento ----------
  const products = bodegaData.produtos;
  const names = Object.fromEntries(products.map((p) => [p.id, p.nome]));
  const inside = (p: THREE.Vector3) => p.x > x0 && p.x < x1 && p.z > zb && p.z < zf + 0.2;
  let open = isOpenNow(info, ctx.clock);
  let shut = open ? 0 : 1; // 0 = enrolada, 1 = fechada
  let warned = false;
  let t = 0;
  let talk = 0;

  ctx.ix.add({
    name: 'Seu Zé',
    pos: v(cx - 0.6, F + 1.3, counterZ),
    radius: 2.0,
    actions: () => {
      if (!open) return [];
      return [
        {
          label: 'Comprar',
          run: () => {
            ctx.panel.open({
              title: 'BODEGA DO SEU ZÉ',
              seller: 'Seu Zé',
              placeId: 'bodega',
              products,
              wallet: ctx.wallet,
              fiadoLimit: bodegaData.limiteFiado,
              names,
              onBuy: (_p, fiado) => ctx.audio.oneShot(fiado ? 'click' : 'drink', ze.group.position),
            });
          },
        },
        {
          label: 'Conversar',
          run: () => {
            const lines = bodegaData.falas;
            ctx.hud.toast(`Seu Zé: "${lines[talk++ % lines.length]}"`);
          },
        },
      ];
    },
  });
  ctx.ix.add({
    name: 'Bodega (fechada)',
    pos: v(cx, F + 1.2, zf + 0.6),
    radius: 1.8,
    actions: () =>
      shut > 0.9
        ? [
            {
              label: 'Bater na porta',
              run: () => {
                ctx.audio.oneShot('door', v(cx, 1, zf));
                ctx.hud.toast(`Fechado. ${nextOpening(info, ctx.clock)}. (${hoursText(info)})`);
              },
            },
          ]
        : [],
  });

  ctx.ix.onUpdate((dt) => {
    t += dt;
    const shouldOpen = isOpenNow(info, ctx.clock);
    const playerInside = inside(ctx.player.feet());
    if (!shouldOpen && open && playerInside) {
      // não fecha com o jogador dentro: Seu Zé avisa
      if (!warned) {
        ctx.hud.toast('Seu Zé: "Bora, macho, tô fechando!"');
        warned = true;
      }
    } else {
      open = shouldOpen;
      if (open) warned = false;
    }
    const target = open ? 0 : 1;
    shut += THREE.MathUtils.clamp(target - shut, -dt * 0.8, dt * 0.8);
    door.scale.y = THREE.MathUtils.lerp(0.08, openH, shut);
    doorCollider.setEnabled(shut > 0.6);
    light.set(open);
    ze.group.visible = open;
    if (open) ze.idle(t);
  });

  return { inside };
}
