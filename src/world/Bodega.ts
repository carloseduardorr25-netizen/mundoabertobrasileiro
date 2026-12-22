import * as THREE from 'three';
import { plaqueTexture } from './textures';
import type { PropCtx } from '../interaction/props';
import { CharacterModel } from '../player/CharacterModel';
import { brl } from '../economy/Wallet';
import type { ShopPanel } from '../ui/ShopPanel';
import { CeilingFan, Storefront, fanSwitch, quickBuy, shelfProducts } from './Storefront';
import bodegaData from '../data/bodega.json';

export interface ShopCtx extends PropCtx {
  panel: ShopPanel;
}

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Fiado atrasado: mais de 7 dias sem pagar. */
export const FIADO_PRAZO = 7;

/** Bom dia / boa tarde / boa noite. */
export function greeting(hour: number): string {
  return hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
}

/**
 * Bodega do Seu Zé: mercearia de esquina, com balcão, prateleiras, freezer de
 * picolé, rádio no forró, ventilador de teto e o caderno de fiado.
 * Frente para a avenida (sul) em z = -9.
 */
export function buildBodega(ctx: ShopCtx, cx: number): Storefront {
  const b = ctx.b;
  const s = new Storefront(ctx, {
    id: 'bodega',
    cx,
    w: 8,
    ext: '#c9e6b5',
    barra: '#2b5d12',
    dentro: 'prateleiras',
    int: '#f4e9c9',
    floor: '#9c3b2c',
    sign: 'BODEGA DO SEU ZÉ',
    sub: 'SECOS E MOLHADOS • DESDE 1979',
    signBg: '#f7f1d0',
    signFg: '#2b5d12',
    owner: 'Seu Zé',
  });
  const { x0, x1, zb, F } = s;
  const wallet = ctx.wallet;

  // ---------- balcão ----------
  const counterZ = -14.2;
  const wood = b.mat('#7a4f2e', { roughness: 0.7 });
  b.box([5.6, 1.0, 0.6], [cx - 0.6, F + 0.5, counterZ], wood);
  b.box([5.7, 0.05, 0.7], [cx - 0.6, F + 1.02, counterZ], b.mat('#d8cfb8', { roughness: 0.4 }), { collide: false });
  b.box([1.4, 1.0, 0.08], [x1 - 0.9, F + 0.5, counterZ], wood); // portinhola
  b.plane(1.0, 0.35, [cx - 1.0, 2.35, -14.47], plaqueTexture(['FIADO SÓ AMANHÃ'], '#fff', '#b3261e'));
  // vitrine de doces
  const glass = new THREE.MeshStandardMaterial({ color: '#cfe8f0', transparent: true, opacity: 0.25, roughness: 0.05 });
  b.box([1.6, 0.4, 0.5], [cx - 2.0, F + 1.25, counterZ], glass, { collide: false, shadow: false });
  const candy = ['#e0443a', '#f2c12e', '#2f8f3a', '#2c63b8', '#f28ab0', '#8a4b2a'];
  for (let i = 0; i < 18; i++) {
    b.box([0.12, 0.08, 0.12], [cx - 2.7 + (i % 9) * 0.17, F + 1.1 + Math.floor(i / 9) * 0.12, counterZ + (i % 2 ? 0.1 : -0.1)], b.mat(candy[i % candy.length]), { collide: false, shadow: false });
  }
  // caderno de fiado, lápis e balança
  const notebookPos = v(cx + 0.4, F + 1.06, counterZ + 0.05);
  b.box([0.3, 0.03, 0.22], [notebookPos.x, notebookPos.y, notebookPos.z], b.mat('#2c4f9a'), { collide: false });
  b.box([0.18, 0.015, 0.015], [cx + 0.42, F + 1.085, counterZ + 0.05], b.mat('#f2c12e'), { collide: false });
  b.box([0.35, 0.12, 0.3], [cx + 1.3, F + 1.1, counterZ], b.mat('#e8e6df'), { collide: false });
  b.box([0.3, 0.3, 0.05], [cx + 1.3, F + 1.32, counterZ - 0.12], b.mat('#c62828'), { collide: false });

  // ---------- prateleiras no fundo ----------
  const shelfMat = b.mat('#6b4a2e');
  const ys = [0.55, 1.15, 1.75, 2.35];
  for (const y of ys) b.box([7.4, 0.04, 0.45], [cx, F + y, zb + 0.45], shelfMat, { collide: false });
  b.physics.addStaticBox([7.4, 2.5, 0.45], [cx, F + 1.25, zb + 0.45]);
  shelfProducts(b, x0 + 0.5, x1 - 0.5, zb + 0.45, ys.map((y) => F + y + 0.02), ['#e0443a', '#f2c12e', '#2f8f3a', '#2c63b8', '#f4efe2', '#8a4b2a', '#e98d2f', '#6a3fa0', '#1d1d1d', '#c62828']);

  // rádio velho na prateleira tocando forró enquanto está aberta
  const radioPos = v(x1 - 0.8, F + 1.9, zb + 0.5);
  b.box([0.42, 0.24, 0.16], [radioPos.x, radioPos.y, radioPos.z], b.mat('#5a3a22'), { collide: false });
  b.box([0.16, 0.16, 0.01], [radioPos.x - 0.1, radioPos.y, radioPos.z + 0.085], b.mat('#222'), { collide: false });
  const radioSound = ctx.audio.loop('radio', radioPos, 0.22, 9);
  let radioWanted = true;
  ctx.needs?.addSource('diversao', radioPos, 6, 6, () => s.open && radioWanted);
  ctx.ix.add({
    name: 'Rádio do Seu Zé',
    pos: radioPos.clone().add(v(0, -0.5, 0.6)),
    radius: 1.4,
    actions: () =>
      s.open
        ? [
            {
              label: radioWanted ? 'Pedir pra baixar o rádio' : 'Pedir pra ligar o rádio',
              run: () => {
                radioWanted = !radioWanted;
                ctx.hud.toast(radioWanted ? 'Seu Zé: "Agora sim, um forrozinho!"' : 'Seu Zé: "Tá certo, desligo. Mas o jogo de domingo eu escuto!"');
              },
            },
          ]
        : [],
  });

  // sacos de arroz e feijão, garrafões
  for (let i = 0; i < 5; i++) {
    b.box([0.55, 0.25, 0.4], [x0 + 0.6, F + 0.13 + i * 0.26, -10.2 + (i % 2) * 0.05], b.mat(i % 2 ? '#efe6cf' : '#e6dcc0'), { collide: false });
  }
  b.physics.addStaticBox([0.6, 1.3, 0.45], [x0 + 0.6, F + 0.65, -10.2]);
  for (let i = 0; i < 3; i++) b.cylinder(0.14, 0.45, [x0 + 0.5 + i * 0.32, F + 0.23, -11.2], b.mat('#7fd0ff', { transparent: true, opacity: 0.7 }));
  const prod = (id: string) => bodegaData.produtos.find((p) => p.id === id)!;
  quickBuy(ctx, 'Sacos de arroz e feijão', v(x0 + 1.1, F + 0.9, -10.2), [{ ...prod('arroz'), label: 'Pesar 1 kg de arroz' }, { ...prod('feijao'), label: 'Pesar 1 kg de feijão' }], () => s.open, 'Seu Zé');
  quickBuy(ctx, 'Água mineral', v(x0 + 1.0, F + 0.7, -11.4), [{ ...prod('agua'), label: 'Pegar uma água' }], () => s.open, 'Seu Zé');

  // ---------- freezer de picolé (a tampa abre) ----------
  const fz = v(x1 - 1.0, F, -10.4);
  b.box([1.4, 0.9, 0.7], [fz.x, F + 0.45, fz.z], b.mat('#f4f3ee', { roughness: 0.3 }));
  b.plane(1.0, 0.3, [fz.x, F + 0.6, fz.z + 0.36], plaqueTexture(['PICOLÉ • SORVETE'], '#2c63b8', '#ffffff'));
  const lid = new THREE.Group();
  lid.position.set(fz.x, F + 0.9, fz.z - 0.35);
  const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.06, 0.72), b.mat('#2c63b8'));
  lidMesh.position.set(0, 0.03, 0.36);
  lid.add(lidMesh);
  b.scene.add(lid);
  for (let i = 0; i < 12; i++) {
    b.box([0.06, 0.02, 0.2], [fz.x - 0.5 + (i % 6) * 0.2, F + 0.84, fz.z - 0.15 + Math.floor(i / 6) * 0.25], b.mat(['#f2c12e', '#e0443a', '#a0522d'][i % 3]), { collide: false, shadow: false });
  }
  const picole = bodegaData.produtos.find((p) => p.id === 'picole')!;
  let lidOpen = 0;
  let lidTimer = 0;

  // ventilador de teto
  const fan = new CeilingFan(ctx, v(cx, s.H - 0.4, -12), () => s.open);
  fanSwitch(ctx, v(x0 + 0.11, F + 1.4, -12.6), Math.PI / 2, [fan], () => s.open);
  // balança: dá para se pesar
  ctx.ix.add({
    name: 'Balança',
    pos: v(cx + 1.3, F + 1.25, counterZ + 0.4),
    radius: 1.2,
    actions: () =>
      s.open
        ? [
            {
              label: 'Pedir pra se pesar',
              run: () => {
                const kg = 64 + Math.round(((ctx.needs?.fome ?? 60) - 50) / 12);
                ctx.hud.toast(`Seu Zé: "Sobe aqui na balança grande... ${kg} quilos! Tá ${kg < 63 ? 'magrinho, come mais' : 'no ponto'}!"`);
              },
            },
          ]
        : [],
  });

  // ---------- Seu Zé ----------
  const ze = new CharacterModel({
    skin: '#9a6a46',
    hair: '#cfcfcf',
    belly: true,
    mustache: true,
    idosa: true,
    outfit: { name: 'Seu Zé', shirt: '#f2f2ee', stripe: '#d8d8d0', shorts: '#5a4a3a', cap: null, sandal: '#3b2616', estampa: 'botoes' },
  });
  const zeHome = v(cx - 0.6, F, counterZ - 0.85);
  ze.group.position.copy(zeHome);
  b.scene.add(ze.group);

  const products = bodegaData.produtos;
  const names = Object.fromEntries(products.map((p) => [p.id, p.nome]));
  const overdue = () => {
    const since = wallet.debtSince.get('bodega');
    return wallet.debt('bodega') > 0 && since !== undefined && ctx.clock.day - since > FIADO_PRAZO ? since : null;
  };
  const fiadoBlock = () => {
    const since = overdue();
    if (since === null) return null;
    return `Seu Zé: "Macho, tu tá devendo desde ${ctx.clock.dateOf(since)}. Paga primeiro, visse?"`;
  };
  const hello = () => {
    const g = greeting(ctx.clock.hour);
    const d = wallet.debt('bodega');
    if (overdue() !== null) return `${g}! Ó, o caderno tá cobrando: ${brl(d)} atrasado.`;
    if (d > 0) return `${g}, macho! Tu tá com ${brl(d)} no caderno. Vai querer o quê?`;
    if (ctx.clock.weekday === 0) return `${g}! Hoje é domingo, fecho meio-dia, viu?`;
    return `${g}, macho! Vai querer o quê?`;
  };
  let talk = Math.floor(Math.random() * bodegaData.falas.length);

  ctx.ix.add({
    name: 'Seu Zé',
    pos: v(cx - 0.6, F + 1.3, counterZ),
    radius: 2.0,
    actions: () => {
      if (!s.open) return [];
      return [
        {
          label: 'Comprar',
          run: () => {
            ctx.panel.open({
              title: 'BODEGA DO SEU ZÉ',
              seller: 'Seu Zé',
              greeting: hello(),
              placeId: 'bodega',
              products,
              wallet,
              fiadoLimit: bodegaData.limiteFiado,
              fiadoBlock: fiadoBlock(),
              today: ctx.clock.day,
              names,
              onBuy: (_p, fiado) => ctx.audio.oneShot(fiado ? 'click' : 'drink', ze.group.position),
            });
          },
        },
        {
          label: 'Conversar',
          run: () => {
            const lines = bodegaData.falas;
            const h = ctx.needs && ctx.needs.higiene < 25 ? ' ...Ôxe, que catinga! Vai tomar um banho, macho!' : '';
            ctx.hud.toast(`Seu Zé: "${lines[talk++ % lines.length]}"${h}`);
            ctx.needs?.add('diversao', 4);
          },
        },
      ];
    },
  });

  ctx.ix.add({
    name: 'Caderno de fiado',
    pos: notebookPos.clone().add(v(0, 0.1, 0.3)),
    radius: 1.2,
    actions: () =>
      s.open
        ? [
            {
              label: 'Olhar o caderno',
              run: () => {
                const d = wallet.debt('bodega');
                const since = wallet.debtSince.get('bodega');
                if (!d || since === undefined) {
                  ctx.hud.toast('Seu nome não tá no caderno. Ficha limpa com o Seu Zé!');
                  return;
                }
                const late = ctx.clock.day - since > FIADO_PRAZO;
                const due = ctx.clock.dateOf(since + FIADO_PRAZO);
                ctx.hud.toast(`Caderno: você deve ${brl(d)} desde ${ctx.clock.dateOf(since)}. ${late ? 'ATRASADO! Sem fiado até pagar.' : `Prazo: ${due}.`} (limite ${brl(bodegaData.limiteFiado)})`);
              },
            },
          ]
        : [],
  });

  ctx.ix.add({
    name: 'Freezer de picolé',
    pos: v(fz.x, F + 1.0, fz.z),
    radius: 1.3,
    actions: () => {
      if (!s.open) return [];
      return [
        {
          label: `Pegar picolé (${brl(picole.preco)})`,
          run: () => {
            lidTimer = 2.5;
            if (!wallet.pay(picole.preco)) {
              ctx.hud.toast('Sem dinheiro para o picolé. Pode pedir pro Seu Zé botar no caderno.');
              return;
            }
            wallet.addItem('picole');
            ctx.audio.oneShot('click', fz);
            ctx.hud.toast(`Você pegou um picolé de cajá e deixou ${brl(picole.preco)} no balcão. Seu Zé: "Tá certo!"`);
          },
        },
        {
          label: 'Pegar e botar no fiado',
          run: () => {
            lidTimer = 2.5;
            const block = fiadoBlock();
            if (block) return ctx.hud.toast(block);
            if (wallet.debt('bodega') + picole.preco > bodegaData.limiteFiado) return ctx.hud.toast('Seu Zé: "O caderno tá cheio, macho. Paga um pouco primeiro."');
            wallet.addDebt('bodega', picole.preco, ctx.clock.day);
            wallet.addItem('picole');
            ctx.hud.toast('Seu Zé: "Pode levar, eu anoto aqui."');
          },
        },
      ];
    },
  });

  let t = 0;
  let radioOn = false;
  ctx.ix.onUpdate((dt) => {
    t += dt;
    // tampa do freezer
    lidTimer = Math.max(0, lidTimer - dt);
    lidOpen += THREE.MathUtils.clamp((lidTimer > 0 ? 1 : 0) - lidOpen, -dt * 3, dt * 3);
    lid.rotation.x = -lidOpen * 1.2;
    // rádio
    if ((s.open && radioWanted) !== radioOn) {
      radioOn = s.open && radioWanted;
      ctx.audio.setOn(radioSound, radioOn);
    }
    // Seu Zé olha para o jogador quando ele chega perto
    ze.group.visible = s.open;
    if (!s.open) return;
    ze.idle(t);
    const p = ctx.player.feet();
    const dx = p.x - zeHome.x;
    const dz = p.z - zeHome.z;
    const target = Math.hypot(dx, dz) < 6 ? THREE.MathUtils.clamp(Math.atan2(dx, dz), -1.1, 1.1) : 0;
    ze.group.rotation.y += (target - ze.group.rotation.y) * Math.min(1, dt * 4);
  });

  return s;
}
