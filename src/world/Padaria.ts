import * as THREE from 'three';
import { plaqueTexture } from './textures';
import type { Action } from '../interaction/Interaction';
import { CharacterModel, OUTFITS, UNIFORME_PADARIA, type Look, type Outfit } from '../player/CharacterModel';
import { brl } from '../economy/Wallet';
import type { Job } from '../economy/Jobs';
import { CeilingFan, Storefront, fanSwitch, shelfProducts } from './Storefront';
import { seat } from '../interaction/props';
import { greeting, type ShopCtx } from './Bodega';
import padaria from '../data/padaria.json';
import { inteiro, num } from '../core/Salvo';

export interface PadariaCtx extends ShopCtx {
  job: Job;
}

type Order = Map<string, number>;
const COUNTER = padaria.balcao as Record<string, { nome: string; plural: string; preco: number }>;
const HAND_MAX = 12;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

/** "5 pães franceses e 1 café com leite" */
export function orderText(o: Order): string {
  const parts = [...o.entries()].filter(([, n]) => n > 0).map(([id, n]) => `${n} ${n > 1 ? COUNTER[id].plural : COUNTER[id].nome}`);
  if (!parts.length) return 'nada';
  return parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} e ${parts[parts.length - 1]}`;
}
const sameOrder = (a: Order, b: Order) => {
  const keys = new Set([...a.keys(), ...b.keys()]);
  for (const k of keys) if ((a.get(k) ?? 0) !== (b.get(k) ?? 0)) return false;
  return true;
};
const orderPrice = (o: Order) => [...o.entries()].reduce((s, [id, n]) => s + COUNTER[id].preco * n, 0);

function randomOrder(): Order {
  const o: Order = new Map();
  if (Math.random() < 0.75) o.set('pao', pick([2, 3, 4, 5, 5, 5, 6, 10]));
  const others = ['paodoce', 'bolo', 'cafe', 'cafe', 'leite'];
  if (!o.size || Math.random() < 0.5) {
    const id = pick(others);
    o.set(id, id === 'leite' || id === 'bolo' ? 1 : pick([1, 1, 2]));
  }
  return o;
}

/**
 * Aparência de um freguês: a mesma pessoa tem sempre o mesmo rosto (sai do nome), só a roupa muda.
 */
function freguesLook(f: { nome: string; jeito: string }): Look {
  let h = 7;
  for (const c of f.nome) h = (h * 31 + c.charCodeAt(0)) % 9973;
  const mulher = f.jeito === 'senhora' || f.jeito === 'moça';
  const velho = f.jeito === 'senhora' || f.jeito === 'senhor';
  const pele = f.nome === 'Galego' ? '#e8b48c' : ['#d9a37a', '#b07a52', '#8a5a3b', '#6b4430', '#c08a5e', '#a06a44'][h % 6];
  const cabelo = f.nome === 'Galego' ? '#a8763a' : velho ? ['#d6d6d2', '#9a9690', '#4a4642'][h % 3] : ['#1a1410', '#2b1a10', '#0f0c0a'][h % 3];
  const cor = () => pick(['#e0443a', '#f2c12e', '#2c63b8', '#f28ab0', '#6a3fa0', '#2f8f3a', '#e98d2f', '#3aa6a0', '#f4efe2']);
  const baixo = pick(['#2f4f86', '#3a3a3a', '#5a4a3a', '#6a6f4a', '#1f2f55']);
  const camisa = cor();
  const roupa: Outfit = { name: 'freguês', shirt: camisa, stripe: pick(['#f4efe2', '#ffffff', '#ffd21f', '#f28ab0'].filter((c) => c !== camisa)), shorts: baixo, cap: null, sandal: pick(['#f2d21b', '#3b2616', '#2c63b8', '#e8d9a6', '#1d1d1d']) };
  if (mulher) {
    roupa.estampa = velho || Math.random() < 0.4 ? 'flores' : 'faixa';
    roupa.saia = velho || Math.random() < 0.5;
    if (roupa.estampa === 'flores') roupa.shorts = velho ? camisa : baixo;
  } else if (velho) {
    roupa.estampa = 'botoes';
    roupa.shirt = pick(['#f2f2ee', '#cfe0ea', '#e8dcc0', '#c9d8c0']);
  } else {
    roupa.estampa = pick(['time', 'faixa', 'listras', 'surfe', 'regata'] as const);
    roupa.numero = String(2 + (h % 10));
    if (roupa.estampa === 'regata') roupa.shirt = pick(['#f2f2ee', '#1d1d1d', '#c62828']);
    if (Math.random() < 0.35) roupa.cap = cor();
  }
  return { skin: pele, hair: cabelo, mulher, idosa: velho, solto: mulher && !velho && h % 3 !== 0, belly: h % 3 === 1, mustache: f.jeito === 'senhor' && h % 2 === 0, outfit: roupa };
}

interface Customer {
  name: string;
  model: CharacterModel;
  order: Order;
  patience: number;
  max: number;
  slot: number;
  path: THREE.Vector3[];
  leaving: boolean;
  t: number;
}

/**
 * Padaria Pão Quente: loja com interior e o primeiro emprego do jogo.
 * Dona Fátima atende no caixa e contrata. No turno (seg a sáb, 6h às 10h)
 * o jogador bate o ponto, veste o uniforme e atende a fila: ouve o pedido,
 * pega os pães no cesto, o café na máquina, o leite na geladeira e entrega.
 * Freguês bem atendido dá bônus; freguês que cansa de esperar vai embora.
 */
export function buildPadaria(ctx: PadariaCtx, cx: number): { store: Storefront; hand: Order; customers: Customer[] } {
  const b = ctx.b;
  const job = ctx.job;
  const s = new Storefront(ctx, {
    id: 'padaria',
    cx,
    w: 10,
    ext: '#f2d07b',
    barra: '#8a3b12',
    dentro: 'prateleiras',
    int: '#fff4dc',
    floor: '#d9d2c3',
    sign: 'PADARIA PÃO QUENTE',
    sub: 'PÃO FRANCÊS • TAPIOCA • CAFÉ',
    signBg: '#fff7df',
    signFg: '#8a3b12',
    owner: 'Dona Fátima',
  });
  const { x0, x1, zb, F } = s;

  // ---------- balcão da frente ----------
  const counterZ = -13.4;
  const cStart = x0 + 0.2;
  const cEnd = x1 - 1.4; // vão de passagem para trás do balcão
  const cLen = cEnd - cStart;
  const cMid = (cStart + cEnd) / 2;
  const wood = b.mat('#8a5a35', { roughness: 0.6 });
  b.box([cLen, 1.0, 0.6], [cMid, F + 0.5, counterZ], wood);
  b.box([cLen + 0.05, 0.05, 0.7], [cMid, F + 1.02, counterZ], b.mat('#e8e0cc', { roughness: 0.35 }), { collide: false });
  // vitrine de bolos
  const glass = new THREE.MeshStandardMaterial({ color: '#cfe8f0', transparent: true, opacity: 0.25, roughness: 0.05 });
  b.box([1.6, 0.45, 0.55], [x0 + 2.6, F + 1.27, counterZ], glass, { collide: false, shadow: false });
  for (let i = 0; i < 3; i++) b.cylinder(0.18, 0.12, [x0 + 2.1 + i * 0.5, F + 1.12, counterZ], b.mat(['#f2c94c', '#7a4a2a', '#f4efe2'][i]), { collide: false });
  // caixa registradora
  const caixaX = x0 + 1.0;
  b.box([0.45, 0.25, 0.4], [caixaX, F + 1.17, counterZ - 0.05], b.mat('#3a3a3a'), { collide: false });
  b.box([0.3, 0.12, 0.05], [caixaX, F + 1.36, counterZ - 0.18], b.mat('#1d4d2a', { emissive: '#0b3a14' }), { collide: false });
  b.plane(1.6, 0.4, [cMid + 1.2, 2.55, zb + 0.13], plaqueTexture(['PÃO SAINDO 5H30 E 16H'], '#8a3b12', '#fff7df'));
  b.plane(1.2, 0.35, [x1 - 0.12, 2.2, -13.0], plaqueTexture(['SÓ FUNCIONÁRIOS'], '#ffffff', '#b3261e'), undefined, -Math.PI / 2);

  // ---------- bancada do fundo (estações do balconista) ----------
  const benchZ = zb + 0.65;
  b.box([7.4, 0.95, 0.7], [x1 - 0.2 - 3.7, F + 0.475, benchZ], b.mat('#c9c2b0', { roughness: 0.4 }));
  const stationZ = benchZ + 0.25;
  const st = {
    pao: v(x0 + 3.4, F + 1.05, stationZ),
    paodoce: v(x0 + 4.9, F + 1.05, stationZ),
    bolo: v(x0 + 6.4, F + 1.05, stationZ),
    cafe: v(x0 + 8.0, F + 1.05, stationZ),
  };
  // cesto de pão francês (cheio de pãezinhos)
  b.box([0.7, 0.18, 0.45], [st.pao.x, F + 1.04, benchZ], b.mat('#b5813c'), { collide: false });
  const paezinhos = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 8, 6), b.mat('#d9973f'), 14);
  for (let i = 0; i < 14; i++) {
    const lugar = v(st.pao.x - 0.25 + (i % 5) * 0.12, F + 1.15 + Math.floor(i / 10) * 0.05, benchZ - 0.12 + (Math.floor(i / 5) % 3) * 0.12);
    paezinhos.setMatrixAt(i, new THREE.Matrix4().makeScale(1.5, 0.8, 1).setPosition(lugar));
  }
  b.scene.add(paezinhos);
  const FORNADA = 40;
  let breadStock = FORNADA;
  const showBread = () => {
    paezinhos.count = Math.min(14, Math.ceil((breadStock / FORNADA) * 14));
    paezinhos.visible = paezinhos.count > 0;
  };
  // bandeja de pão doce
  b.box([0.6, 0.03, 0.4], [st.paodoce.x, F + 0.97, benchZ], b.mat('#9aa0a6', { metalness: 0.5 }), { collide: false });
  for (let i = 0; i < 6; i++) b.box([0.14, 0.07, 0.12], [st.paodoce.x - 0.2 + (i % 3) * 0.2, F + 1.02, benchZ - 0.08 + Math.floor(i / 3) * 0.16], b.mat('#e6b35a'), { collide: false });
  // bolo de milho inteiro
  b.cylinder(0.22, 0.14, [st.bolo.x, F + 1.02, benchZ], b.mat('#f2c94c'), { collide: false });
  b.box([0.2, 0.01, 0.03], [st.bolo.x + 0.3, F + 0.96, benchZ], b.mat('#cfd3d6', { metalness: 0.7 }), { collide: false });
  // máquina de café
  b.box([0.45, 0.6, 0.4], [st.cafe.x, F + 1.25, benchZ], b.mat('#9c1f1f', { roughness: 0.4 }), { collide: false });
  b.box([0.3, 0.05, 0.1], [st.cafe.x, F + 1.12, benchZ + 0.22], b.mat('#444'), { collide: false });
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.09, 10), b.mat('#ffffff'));
  cup.position.set(st.cafe.x, F + 1.0, benchZ + 0.22);
  cup.visible = false;
  b.scene.add(cup);
  // forno grande no canto
  b.box([1.6, 1.8, 1.3], [x0 + 1.0, F + 0.9, zb + 0.85], b.mat('#7d8085', { metalness: 0.4, roughness: 0.4 }));
  const ovenGlass = new THREE.MeshStandardMaterial({ color: '#3a2a1a', emissive: '#000000' });
  b.box([1.0, 0.5, 0.02], [x0 + 1.0, F + 1.1, zb + 1.51], ovenGlass, { collide: false });
  const ovenPos = v(x0 + 1.0, F + 1.1, zb + 1.9);
  let baking = -1; // minutos que faltam (-1 = vazio)
  let ovenOn = false;
  const ovenSound = ctx.audio.loop('flame', ovenPos, 0.15, 5);
  // geladeira de leite (vertical, de vidro)
  const fridgePos = v(x1 - 0.55, F, -16.2);
  b.box([0.7, 1.9, 0.8], [fridgePos.x, F + 0.95, fridgePos.z], b.mat('#e9ecef', { roughness: 0.3 }));
  const fridgeDoor = new THREE.Group();
  fridgeDoor.position.set(fridgePos.x - 0.36, F + 1.0, fridgePos.z - 0.3);
  const glassDoor = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.6, 0.6), new THREE.MeshStandardMaterial({ color: '#bfe3ff', emissive: '#2a4f6a', transparent: true, opacity: 0.6 }));
  glassDoor.position.z = 0.3;
  fridgeDoor.add(glassDoor);
  b.scene.add(fridgeDoor);
  let fridgeOpen = 0;
  for (let i = 0; i < 8; i++) b.box([0.05, 0.22, 0.14], [fridgePos.x - 0.3, F + 0.5 + Math.floor(i / 4) * 0.5, fridgePos.z - 0.22 + (i % 4) * 0.15], b.mat('#f4f7ff'), { collide: false, shadow: false });
  // pia dos funcionários (lavar as mãos)
  const sinkPos = v(x1 - 1.0, F + 1.0, benchZ);
  b.box([0.5, 0.06, 0.4], [sinkPos.x, F + 0.97, benchZ], b.mat('#cfd3d6', { metalness: 0.6 }), { collide: false });
  b.cylinder(0.015, 0.25, [sinkPos.x, F + 1.1, benchZ - 0.15], b.mat('#c9ccd0', { metalness: 0.8 }), { collide: false });
  ctx.ix.add({
    name: 'Pia',
    pos: sinkPos.clone().add(v(0, 0, 0.35)),
    radius: 1.0,
    actions: () => [
      {
        label: 'Lavar as mãos',
        run: () => {
          ctx.needs?.add('higiene', 6);
          ctx.audio.oneShot('drink', sinkPos);
          ctx.hud.toast('Mãos lavadas. Dona Fátima aprova!', 2);
        },
      },
    ],
  });
  // lixeira
  const binPos = v(x1 - 0.5, F, -14.4);
  b.cylinder(0.2, 0.55, [binPos.x, F + 0.28, binPos.z], b.mat('#2f7d32'));
  // relógio de ponto na parede
  const pontoPos = v(x0 + 0.14, F + 1.45, -15.6);
  b.box([0.08, 0.4, 0.3], [pontoPos.x, pontoPos.y, pontoPos.z], b.mat('#c7c2b4'), { collide: false });
  b.box([0.01, 0.12, 0.2], [pontoPos.x + 0.045, pontoPos.y + 0.08, pontoPos.z], b.mat('#1d4d2a', { emissive: '#0b3a14' }), { collide: false });
  b.plane(0.5, 0.18, [x0 + 0.11, F + 1.85, -15.6], plaqueTexture(['PONTO'], '#ffffff', '#1d1d1d'), undefined, Math.PI / 2);

  // ---------- lado do freguês ----------
  for (const [tx, tz] of [
    [x0 + 1.1, -10.4],
    [x0 + 1.1, -12.0],
  ]) {
    b.cylinder(0.4, 0.04, [tx, F + 0.75, tz], b.mat('#f4f4f0'), { collide: false });
    b.cylinder(0.05, 0.73, [tx, F + 0.37, tz], b.mat('#9aa0a6'));
    for (const dx of [-0.55, 0.55]) {
      b.cylinder(0.18, 0.45, [tx + dx, F + 0.22, tz], b.mat('#c62828'));
      seat(ctx, 'Banquinho', v(tx + dx, F + 0.49, tz), dx < 0 ? Math.PI / 2 : -Math.PI / 2, () => tableActions(), 'Sentar', -0.6);
    }
  }
  // prateleira de pacotes (biscoito, café, leite em pó) na parede direita
  b.box([0.4, 1.9, 2.6], [x1 - 0.4, F + 0.95, -10.9], b.mat('#8a5a35'), { collide: true });
  for (const y of [0.48, 0.98, 1.48]) b.box([0.42, 0.03, 2.6], [x1 - 0.72, F + y, -10.9], b.mat('#6b4a2e'), { collide: false });
  shelfProducts(b, -12.1, -9.7, x1 - 0.78, [F + 0.5, F + 1.0, F + 1.5], ['#e0443a', '#f2c12e', '#2c63b8', '#f4efe2', '#8a4b2a'], 11, true);

  const fans = [new CeilingFan(ctx, v(cx - 1.5, s.H - 0.4, -11.2), () => s.open), new CeilingFan(ctx, v(cx + 1.5, s.H - 0.4, -16.2), () => s.open)];
  fanSwitch(ctx, v(x0 + 0.11, F + 1.4, -13.9), Math.PI / 2, fans, () => s.open);

  const names = Object.fromEntries([...padaria.produtos, ...padaria.prateleira, ...padaria.vitrine, ...padaria.geladeira].map((p) => [p.id, p.nome]));
  const openPanel = (title: string, products: { id: string; nome: string; preco: number }[], hello: string) =>
    ctx.panel.open({
      title,
      seller: 'Dona Fátima',
      greeting: hello,
      placeId: 'padaria',
      products,
      wallet: ctx.wallet,
      fiadoLimit: 0,
      names,
      onBuy: () => ctx.audio.oneShot('click', fatima.group.position),
    });
  // geladeira de bebidas do freguês (porta de vidro), na parede direita
  const coolerPos = v(x1 - 0.42, F, -12.85);
  b.box([0.66, 1.8, 0.76], [coolerPos.x, F + 0.9, coolerPos.z], b.mat('#c62828', { roughness: 0.4 }));
  b.plane(0.6, 0.2, [coolerPos.x - 0.34, F + 1.68, coolerPos.z], plaqueTexture(['GELADINHO'], '#c62828', '#ffffff'), undefined, -Math.PI / 2);
  const coolerLight = b.mat('#eaf4ff', { emissive: '#bcd8ff' });
  b.box([0.02, 1.2, 0.62], [coolerPos.x - 0.33, F + 0.95, coolerPos.z], coolerLight, { collide: false, shadow: false });
  for (let i = 0; i < 12; i++) {
    const col = ['#f4f7ff', '#2e7d32', '#6d4c41', '#1565c0'][i % 4];
    b.box([0.08, 0.2, 0.08], [coolerPos.x - 0.22, F + 0.5 + Math.floor(i / 4) * 0.36, coolerPos.z - 0.22 + (i % 4) * 0.15], b.mat(col), { collide: false, shadow: false });
  }
  const coolerDoor = new THREE.Group();
  coolerDoor.position.set(coolerPos.x - 0.35, F + 0.95, coolerPos.z + 0.36);
  const coolerGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.03, 1.5, 0.7),
    new THREE.MeshStandardMaterial({ color: '#cfe8ff', transparent: true, opacity: 0.35, roughness: 0.05 }),
  );
  coolerGlass.position.z = -0.35;
  coolerDoor.add(coolerGlass);
  b.scene.add(coolerDoor);
  let coolerOpen = false;
  ctx.ix.add({
    name: 'Geladeira de bebidas',
    pos: v(coolerPos.x - 0.45, F + 1.1, coolerPos.z),
    radius: 1.3,
    actions: () => {
      if (!s.open || job.onDuty) return [];
      if (!coolerOpen)
        return [
          {
            label: 'Abrir a geladeira',
            run: () => {
              coolerOpen = true;
              ctx.audio.oneShot('click', coolerPos);
              openPanel('GELADEIRA', padaria.geladeira, 'Tá tudo geladinho! Pega e paga aqui comigo.');
            },
          },
        ];
      return [
        { label: 'Pegar bebida', run: () => openPanel('GELADEIRA', padaria.geladeira, 'Tá tudo geladinho! Pega e paga aqui comigo.') },
        { label: 'Fechar a geladeira', run: () => ((coolerOpen = false), ctx.audio.oneShot('click', coolerPos)) },
      ];
    },
  });
  ctx.ix.add({
    name: 'Prateleira (pague no caixa)',
    pos: v(x1 - 1.1, F + 1.1, -10.9),
    radius: 1.3,
    actions: () => (s.open && !job.onDuty ? [{ label: 'Pegar produtos', run: () => openPanel('PRATELEIRA', padaria.prateleira, 'Pega o que quiser aí e paga aqui no caixa, viu?') }] : []),
  });
  ctx.ix.add({
    name: 'Vitrine de doces',
    pos: v(x0 + 2.6, F + 1.25, counterZ + 0.5),
    radius: 1.3,
    actions: () => (s.open && !job.onDuty ? [{ label: 'Escolher um doce', run: () => openPanel('VITRINE DE DOCES', padaria.vitrine, 'O pudim saiu agorinha, tá uma beleza!') }] : []),
  });
  // sentado na mesinha: pedir um café que a Dona Fátima traz, ou comer o que tem na sacola
  const tableActions = () => {
    if (!s.open) return [{ label: 'Abrir a sacola', run: () => ctx.openBag?.() }];
    return [
      {
        label: 'Pedir café com leite (R$ 0,60)',
        run: () => {
          if (!ctx.wallet.pay(60)) return ctx.hud.toast('Dona Fátima: "Sem dinheiro não dá, meu filho."');
          ctx.needs?.add('energia', 15);
          ctx.needs?.add('sede', 10);
          ctx.needs?.add('fome', 5);
          ctx.needs?.add('diversao', 3);
          ctx.audio.oneShot('drink', ctx.player.feet());
          ctx.hud.toast('Dona Fátima trouxe um café com leite na mesa. Quentinho!');
        },
      },
      { label: 'Abrir a sacola', run: () => ctx.openBag?.() },
    ];
  };

  // ---------- Dona Fátima ----------
  const fatima = new CharacterModel({
    skin: '#c99a6e',
    hair: '#3b2416',
    mulher: true,
    outfit: { name: 'Dona Fátima', shirt: '#f7f7f2', stripe: '#c62828', shorts: '#3a2f5a', cap: '#ffffff', sandal: '#1d1d1d', estampa: 'avental', touca: true, saia: true },
  });
  const fatHome = v(caixaX, F, counterZ - 0.85);
  fatima.group.position.copy(fatHome);
  b.scene.add(fatima.group);

  // ---------- estado do turno ----------
  const hand: Order = new Map();
  const handCount = () => [...hand.values()].reduce((a, c) => a + c, 0);
  const customers: Customer[] = [];
  let spawnIn = 2;
  let lastMin = ctx.clock.minutes;
  let prevOutfit: Outfit | null = null;
  let outside = 0;
  let endWarned = -1;
  let staffWarned = false;
  let earlyConfirm = 0;
  let brewing = 0;

  // modelos dos fregueses (reaproveitados)
  const pool = padaria.fregueses.slice(0, 6).map((f) => new CharacterModel(freguesLook(f)));
  for (const m of pool) {
    m.group.visible = false;
    b.scene.add(m.group);
  }
  ctx.salvo.parte('padaria', {
    guarda: () => ({ forno: baking, paes: breadStock, roupa: prevOutfit ? OUTFITS.indexOf(prevOutfit) : -1 }),
    // no meio do turno, volta de uniforme e com a fila vazia (os fregueses vão chegando)
    volta: (d) => {
      baking = num(d.forno, -1, -1, 15);
      breadStock = inteiro(d.paes, FORNADA, 0, 999);
      showBread();
      hand.clear();
      for (const c of customers) c.model.group.visible = false;
      customers.length = 0;
      spawnIn = 2;
      outside = brewing = earlyConfirm = 0;
      cup.visible = false;
      lastMin = ctx.clock.minutes;
      prevOutfit = job.onDuty ? (OUTFITS[inteiro(d.roupa, 0)] ?? OUTFITS[0]) : null;
      if (job.onDuty) ctx.player.look.setOutfit(UNIFORME_PADARIA);
    },
  });
  const slotPos = (k: number) => v(cx + 0.7, F, counterZ + 0.95 + k * 0.85);
  const doorIn = v(cx, F, -8.2);

  const spawn = () => {
    const model = pool.find((m) => !customers.some((c) => c.model === m));
    if (!model) return;
    const slot = customers.filter((c) => !c.leaving).length;
    // ninguém aparece duas vezes na fila
    const quem = pick(padaria.fregueses.filter((f) => !customers.some((c) => c.name === f.nome)));
    model.vira(freguesLook(quem));
    model.group.position.copy(doorIn).add(v((Math.random() - 0.5) * 6, 0, 1));
    model.group.visible = true;
    const max = 30 + Math.random() * 15;
    customers.push({ name: quem.nome, model, order: randomOrder(), patience: max, max, slot, path: [doorIn.clone(), slotPos(slot)], leaving: false, t: Math.random() * 10 });
  };
  const leave = (c: Customer, line: string) => {
    c.leaving = true;
    const side = Math.random() < 0.5 ? -1 : 1;
    c.path = [v(cx + 0.7, F, -10), doorIn.clone(), v(cx + side * 9, F, -7.6)];
    ctx.hud.toast(`${c.name}: "${line}"`);
    // a fila anda
    customers.filter((o) => !o.leaving).forEach((o, i) => {
      if (o.slot !== i) {
        o.slot = i;
        o.path = [slotPos(i)];
      }
    });
  };
  const front = () => customers.find((c) => !c.leaving && c.slot === 0 && c.path.length === 0) ?? null;

  const startShift = () => {
    const late = job.start(ctx.clock);
    prevOutfit = ctx.player.look.outfit;
    ctx.player.look.setOutfit(UNIFORME_PADARIA);
    hand.clear();
    breadStock = FORNADA; // a fornada das 5h30 já saiu
    showBread();
    spawnIn = 2;
    lastMin = ctx.clock.minutes;
    outside = 0;
    ctx.audio.oneShot('click', pontoPos);
    ctx.hud.toast(
      `Ponto batido às ${ctx.clock.timeText()}. ${late > job.def.toleranciaMin ? `Atrasado ${late} min!` : 'Na hora certa!'} Vestiu o uniforme. Atenda a fila no balcão.`,
      5,
    );
  };
  const endShift = (why?: string) => {
    const r = job.finish(ctx.clock);
    ctx.wallet.earn(r.pay);
    if (prevOutfit) ctx.player.look.setOutfit(prevOutfit);
    prevOutfit = null;
    hand.clear();
    for (const c of customers) if (!c.leaving) leave(c, 'Vou ali e volto.');
    const h = Math.floor(r.minutes / 60);
    const m = r.minutes % 60;
    ctx.hud.toast(
      `${why ? why + ' ' : ''}Turno encerrado: ${h}h${String(m).padStart(2, '0')} trabalhadas, ${r.served} atendidos, ${r.lost} foram embora. Dona Fátima pagou ${brl(r.base)} + ${brl(r.bonus)} de bônus = ${brl(r.pay)}.`,
      7,
    );
    ctx.audio.oneShot('click', pontoPos);
  };

  // ---------- interações ----------
  const fatimaTalk = () => {
    if (!job.hired) return `Dona Fátima: "${pick(padaria.dona.falas)}"`;
    return `Dona Fátima: "${job.nextShiftText(ctx.clock)}. Advertências: ${job.warnings}/${job.def.advertenciasParaDemissao}. Turnos feitos: ${job.shifts}."`;
  };
  ctx.ix.add({
    name: 'Dona Fátima',
    pos: v(caixaX, F + 1.3, counterZ),
    radius: 2.0,
    actions: () => {
      if (!s.open) return [];
      if (job.onDuty) {
        return [
          {
            label: 'Pedir uma dica',
            run: () => ctx.hud.toast('Dona Fátima: "Pão no cesto, pão doce na bandeja, bolo do lado, café na máquina vermelha e leite na geladeira. Errou? Joga na lixeira e começa de novo."', 6),
          },
        ];
      }
      const list: Action[] = [
        {
          label: 'Comprar',
          run: () =>
            ctx.panel.open({
              title: 'PADARIA PÃO QUENTE',
              seller: 'Dona Fátima',
              greeting: `${greeting(ctx.clock.hour)}! Pão quentinho, vai querer?`,
              placeId: 'padaria',
              products: padaria.produtos,
              wallet: ctx.wallet,
              fiadoLimit: 0,
              names: Object.fromEntries(padaria.produtos.map((p) => [p.id, p.nome])),
              onBuy: () => ctx.audio.oneShot('click', fatima.group.position),
            }),
        },
      ];
      list.push(
        job.hired
          ? { label: 'Conversar', run: () => (ctx.hud.toast(fatimaTalk(), 5), ctx.needs?.add('diversao', 4)) }
          : { label: 'Pedir emprego', run: () => ctx.hud.toast(job.hire(ctx.clock), 8) },
      );
      return list;
    },
  });

  ctx.ix.add({
    name: 'Relógio de ponto',
    pos: pontoPos.clone().add(v(0.3, 0, 0)),
    radius: 1.2,
    actions: () => {
      if (!job.hired && !job.onDuty) {
        return [{ label: 'Bater o ponto', run: () => ctx.hud.toast('Você não trabalha aqui. Fale com a Dona Fátima no caixa.') }];
      }
      if (!job.onDuty) {
        return [
          {
            label: 'Bater o ponto (entrada)',
            run: () => {
              const dirty = ctx.needs && ctx.needs.higiene < 25 ? 'Dona Fátima: "Assim não, meu filho! Vai tomar um banho primeiro, padaria tem que ser limpinha."' : null;
              const no = job.canClockIn(ctx.clock) ?? dirty;
              if (no) ctx.hud.toast(no);
              else startShift();
            },
          },
        ];
      }
      if (job.shiftOver(ctx.clock)) return [{ label: 'Bater o ponto (saída)', run: () => endShift() }];
      return [
        {
          label: earlyConfirm > 0 ? 'Confirmar: sair mais cedo' : 'Sair mais cedo',
          run: () => {
            if (earlyConfirm > 0) {
              endShift('Saiu antes da hora.');
              earlyConfirm = 0;
            } else {
              earlyConfirm = 4;
              ctx.hud.toast(`O turno vai até as ${job.def.fim}h. Sair agora dá advertência. Aperte de novo para confirmar.`);
            }
          },
        },
      ];
    },
  });

  const take = (id: string, n: number, what: string) => {
    if (handCount() + n > HAND_MAX) {
      ctx.hud.toast('Mão cheia! Entregue ou jogue fora alguma coisa.');
      return;
    }
    hand.set(id, (hand.get(id) ?? 0) + n);
    ctx.audio.oneShot('click', ctx.player.feet());
    ctx.hud.toast(`Pegou ${what}. Na mão: ${orderText(hand)}.`, 2);
  };
  const station = (name: string, pos: THREE.Vector3, acts: () => Action[]) =>
    ctx.ix.add({ name, pos, radius: 1.1, actions: () => (job.onDuty ? acts() : []) });

  const takeBread = (n: number) => {
    if (breadStock < n) {
      ctx.hud.toast(breadStock ? `Só tem ${breadStock} no cesto.` : 'O cesto tá vazio! Bota uma fornada no forno.');
      return;
    }
    const before = handCount();
    take('pao', n, n === 1 ? '1 pão francês' : `${n} pães franceses`);
    if (handCount() > before) {
      breadStock -= n;
      showBread();
    }
  };
  station('Cesto de pão francês', st.pao, () => [
    { label: `Pegar 1 pão (${breadStock})`, run: () => takeBread(1) },
    { label: 'Pegar 5 pães', run: () => takeBread(5) },
  ]);
  station('Forno', ovenPos, () => {
    if (baking > 0) return [{ label: `Assando... ${Math.ceil(baking)} min`, run: () => ctx.hud.toast('A fornada tá assando. Enquanto isso, atende a fila!') }];
    if (baking === 0)
      return [
        {
          label: 'Tirar a fornada',
          run: () => {
            baking = -1;
            breadStock += FORNADA;
            showBread();
            ctx.hud.toast(`Pão quentinho! O cesto tem ${breadStock} pães.`);
            ctx.audio.oneShot('door', ovenPos);
          },
        },
      ];
    return [
      {
        label: 'Pôr uma fornada (15 min)',
        run: () => {
          baking = 15;
          ctx.audio.oneShot('door', ovenPos);
          ctx.hud.toast('Fornada no forno: 40 pães em 15 minutos (do jogo).');
        },
      },
    ];
  });
  station('Pão doce', st.paodoce, () => [{ label: 'Pegar pão doce', run: () => take('paodoce', 1, '1 pão doce') }]);
  station('Bolo de milho', st.bolo, () => [{ label: 'Cortar uma fatia', run: () => take('bolo', 1, '1 fatia de bolo') }]);
  station('Máquina de café', st.cafe, () =>
    brewing > 0
      ? [{ label: 'Enchendo o copo...', run: () => {} }]
      : [
          {
            label: 'Tirar café com leite',
            run: () => {
              if (handCount() + 1 > HAND_MAX) return ctx.hud.toast('Mão cheia!');
              brewing = 2.2;
              cup.visible = true;
              ctx.audio.oneShot('drink', st.cafe);
            },
          },
        ],
  );
  station('Geladeira de leite', fridgePos.clone().add(v(-0.6, 1.1, 0)), () => [
    {
      label: 'Pegar saco de leite',
      run: () => {
        fridgeOpen = 1.5;
        take('leite', 1, '1 saco de leite');
      },
    },
  ]);
  station('Lixeira', binPos.clone().add(v(0, 0.7, 0)), () =>
    handCount() ? [{ label: 'Jogar fora o que tá na mão', run: () => (hand.clear(), ctx.hud.toast('Jogou fora. Mão vazia.', 2)) }] : [],
  );

  ctx.ix.add({
    name: 'Freguês',
    pos: v(cx + 0.7, F + 1.3, counterZ),
    radius: 1.7,
    actions: () => {
      const c = front();
      if (!job.onDuty || !c) return [];
      const repeat = { label: 'Repetir o pedido', run: () => ctx.hud.toast(`${c.name}: "Me vê ${orderText(c.order)}, por favor."`, 4) };
      if (!handCount()) return [repeat];
      return [
        {
          label: 'Entregar o pedido',
          run: () => {
            if (sameOrder(hand, c.order)) {
              job.served++;
              hand.clear();
              ctx.audio.oneShot('click', c.model.group.position);
              leave(c, `${pick(padaria.falas.feliz)} (pagou ${brl(orderPrice(c.order))} no caixa)`);
            } else {
              job.wrong++;
              c.patience -= 8;
              ctx.hud.toast(`${c.name}: "${pick(padaria.falas.errado)} Eu pedi ${orderText(c.order)}." (Na mão: ${orderText(hand)})`, 5);
            }
          },
        },
        repeat,
      ];
    },
  });

  // ---------- atualização ----------
  ctx.ix.onUpdate((dt) => {
    const dm = Math.max(0, ctx.clock.minutes - lastMin);
    lastMin = ctx.clock.minutes;
    // forno
    if (baking > 0) {
      baking = Math.max(0, baking - dm);
      if (baking === 0) ctx.hud.toast('A fornada tá pronta! Tira do forno.');
    }
    const hot = baking >= 0;
    ovenGlass.emissive.set(hot ? '#ff6a00' : '#000000');
    ovenGlass.color.set(hot ? '#ff9b3d' : '#3a2a1a');
    if (hot !== ovenOn) {
      ovenOn = hot;
      ctx.audio.setOn(ovenSound, hot);
    }
    // porta de vidro da geladeira
    fridgeOpen = Math.max(0, fridgeOpen - dt);
    fridgeDoor.rotation.y += ((fridgeOpen > 0 ? -1.3 : 0) - fridgeDoor.rotation.y) * Math.min(1, dt * 6);
    if (coolerOpen && (ctx.player.feet().distanceTo(coolerPos) > 2.4 || !s.open)) coolerOpen = false;
    coolerDoor.rotation.y += ((coolerOpen ? 1.4 : 0) - coolerDoor.rotation.y) * Math.min(1, dt * 6);
    earlyConfirm = Math.max(0, earlyConfirm - dt);
    const feet = ctx.player.feet();
    const inside = s.inside(feet);
    const staffArea = inside && feet.z < counterZ - 0.3;

    // Dona Fátima
    fatima.group.visible = s.open;
    if (s.open) {
      fatima.idle(performance.now() / 1000);
      const dx = feet.x - fatHome.x;
      const dz = feet.z - fatHome.z;
      const target = Math.hypot(dx, dz) < 6 ? THREE.MathUtils.clamp(Math.atan2(dx, dz), -1.4, 1.4) : 0;
      fatima.group.rotation.y += (target - fatima.group.rotation.y) * Math.min(1, dt * 4);
    }
    if (staffArea && !job.onDuty) {
      if (!staffWarned) ctx.hud.toast('Dona Fátima: "Ei, aí atrás é só pra funcionário!"');
      staffWarned = true;
    } else if (!staffArea) staffWarned = false;

    // café
    if (brewing > 0) {
      brewing -= dt;
      if (brewing <= 0) {
        cup.visible = false;
        take('cafe', 1, '1 café com leite');
      }
    }

    if (job.onDuty) {
      // largou o posto?
      if (!inside) {
        if (outside === 0) ctx.hud.toast('Volta pro balcão! Se sair da padaria, o turno acaba.');
        outside += dt;
        if (outside > 6) endShift('Você largou o posto.');
      } else outside = 0;
      // fim do turno
      if (job.shiftOver(ctx.clock) && endWarned !== ctx.clock.day) {
        endWarned = ctx.clock.day;
        ctx.hud.toast(`Dona Fátima: "Deu ${job.def.fim}h! Termina os fregueses e bate o ponto."`, 5);
      }
      if (job.onDuty && ctx.clock.hour >= job.def.fim + 1) endShift();
      // chegam fregueses
      if (job.onDuty && !job.shiftOver(ctx.clock)) {
        spawnIn -= dm;
        if (spawnIn <= 0) {
          if (customers.filter((c) => !c.leaving).length < 4) spawn();
          spawnIn = 6 + Math.random() * 8;
        }
      }
    }

    // fregueses andam, esperam e perdem a paciência
    for (const c of [...customers]) {
      c.t += dt;
      const g = c.model.group;
      if (c.path.length) {
        const target = c.path[0];
        const d = target.clone().sub(g.position);
        d.y = 0;
        const dist = d.length();
        const step = 1.4 * dt;
        if (dist <= step) {
          g.position.copy(target);
          c.path.shift();
        } else {
          g.position.addScaledVector(d.normalize(), step);
          g.rotation.y = Math.atan2(d.x, d.z);
        }
        c.model.pose('anda', dt, () => c.model.walk(c.t));
        if (c.leaving && !c.path.length) {
          g.visible = false;
          customers.splice(customers.indexOf(c), 1);
        }
        continue;
      }
      if (c.leaving) continue;
      g.rotation.y += (Math.PI - g.rotation.y) * Math.min(1, dt * 5); // de frente para o balcão
      c.model.pose('parado', dt, () => c.model.idle(c.t));
      c.patience -= dm;
      if (c.patience <= 0) {
        job.lost++;
        leave(c, pick(padaria.falas.bravo));
      }
    }

    // cartão de trabalho no HUD
    if (job.onDuty) {
      const c = front();
      const lines = [
        `PADARIA · até as ${job.def.fim}h · atendidos ${job.served} · foram embora ${job.lost}`,
        c ? `${c.name}: ${orderText(c.order)}` : customers.some((x) => !x.leaving) ? 'Freguês chegando ao balcão...' : 'Sem fregueses agora.',
        `Na mão: ${handCount() ? orderText(hand) : 'nada'}`,
      ];
      ctx.hud.setWork(lines, c ? Math.max(0, c.patience / c.max) : null);
    } else ctx.hud.setWork(null, null);
  });

  return { store: s, hand, customers };
}
