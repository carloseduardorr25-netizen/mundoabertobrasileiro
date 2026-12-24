import type { Escolha } from '../ui/Escolha';
import * as THREE from 'three';
import { plaqueTexture } from './textures';
import type { Action } from '../interaction/Interaction';
import { CharacterModel, OUTFITS, UNIFORME_PADARIA, type Outfit } from '../player/CharacterModel';
import { freguesLook } from './comercio/gente';
import { brl } from '../economy/Wallet';
import type { Job } from '../economy/Jobs';
import { CeilingFan, Storefront, fanSwitch } from './Storefront';
import { bandeja, bolo, carrinhoDeAssadeiras, cestoDePaes, cuba, fornoDePadaria, maquinaDeCafe, mesaRedonda, panela, paoDoce, paoFrances, relogioDePonto } from './dentro/cozinha';
import { TELA_ACESA, VITRINE, type Molde } from './dentro/molde';
import { COMIDA, PACOTE, QUADRO, TELA, balcao, caixaRegistradora, estante, etiquetas, geladeiraDeVidro, lixeira, planta, portaDeVidro, quadro, sacoDeitado, tamborete } from './dentro/moveis';
import { SORTIMENTO, caixinha, enche } from './dentro/produtos';
import { sorteio } from './dentro/texturas';
import { seat } from '../interaction/props';
import { greeting, type ShopCtx } from './Bodega';
import padaria from '../data/padaria.json';
import { inteiro, num } from '../core/Salvo';

export interface PadariaCtx extends ShopCtx {
  job: Job;
  /** Painel de opções (a explicação do serviço no primeiro turno). */
  escolha?: Escolha;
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
    sign: 'PADARIA PÃO QUENTE',
    sub: 'PÃO FRANCÊS • TAPIOCA • CAFÉ',
    signBg: '#fff7df',
    signFg: '#8a3b12',
    owner: 'Dona Fátima',
    piso: ['granilite', '#f2ece0'],
    paredes: [{ ate: 1.5, mat: 'azulejo', cor: '#ffffff' }, { ate: 1.6, mat: 'azulejo', cor: '#c8743a' }, { mat: 'tinta', cor: '#fbeecb' }],
    teto: ['forro', '#ffffff'],
    lampada: '#fff8ea',
  });
  const { x0, x1, zb, F } = s;
  const { m, vidro } = s.sala;
  const poe = (x: number, y: number, z: number, ry: number, fn: () => void) => m.em(x, F + y, z, ry, fn);

  // ---------- balcão da frente ----------
  const counterZ = -13.4;
  const cStart = x0 + 0.2;
  const cEnd = x1 - 1.4; // vão de passagem para trás do balcão
  const cLen = cEnd - cStart;
  const cMid = (cStart + cEnd) / 2;
  poe(cMid, 0, counterZ, 0, () => {
    balcao(m, cLen, 0.6, 1.02, ['compensado', '#b5713c'], ['granito', '#e6ddcb'], { friso: '#d8dcdf' });
    // frisos de alumínio e o painel do nome na frente
    m.mat('inox');
    for (const y of [0.3, 0.72]) m.bloco([cLen, 0.03, 0.008], [0, y, 0.304], '#d8dcdf', { faces: 'fc', tapa: false });
  });
  b.physics.addStaticBox([cLen, 1.04, 0.62], [cMid, F + 0.52, counterZ]);
  // vitrine de doces em cima do balcão: bolos e pudim nos pratos de pé
  poe(x0 + 2.6, 1.02, counterZ, 0, () => {
    m.mat('inox');
    m.bloco([1.66, 0.025, 0.58], [0, 0, 0], '#c9ced2', { tapa: false });
    for (const x of [-0.81, 0.81]) for (const z of [-0.27, 0.27]) m.bloco([0.016, 0.44, 0.016], [x, 0.025, z], '#c9ced2', { faces: 'ftde', tapa: false });
    bolo(m, -0.52, 0.025, 0, 0.17, 0.13, COMIDA.boloMilho);
    bolo(m, 0, 0.025, 0, 0.17, 0.15, COMIDA.boloChoc);
    bolo(m, 0.52, 0.025, 0, 0.16, 0.12, COMIDA.pudim);
  });
  vidro.em(x0 + 2.6, F + 1.045, counterZ, 0, () => {
    vidro.mat('liso', 0, { brilho: 0.9 });
    vidro.bloco([1.63, 0.44, 0.555], [0, 0, 0], '#dcecf0', { faces: 'fdec', tapa: false });
  });
  // caixa registradora, baleiro de caixinhas e o porta-guardanapo
  const caixaX = x0 + 1.0;
  poe(caixaX, 1.02, counterZ - 0.05, Math.PI, () => caixaRegistradora(m));
  poe(caixaX + 0.45, 1.02, counterZ + 0.12, 0, () => {
    for (let i = 0; i < 6; i++) caixinha(m, 24 + 16 + i, -0.08 + (i % 3) * 0.1, Math.floor(i / 3) * 0.07, 0.06 - Math.floor(i / 3) * 0.06, 0.095, 0.06, 0.12);
  });
  poe(cMid + 1.6, 1.02, counterZ - 0.02, 0, () => {
    // estufa de salgados
    m.mat('inox');
    m.bloco([0.9, 0.05, 0.42], [0, 0, 0], '#c9ced2', { tapa: false });
    m.bloco([0.9, 0.03, 0.42], [0, 0.33, 0], '#c9ced2', { faces: 'ftdecb', tapa: false });
    for (const x of [-0.44, 0.44]) for (const z of [-0.2, 0.2]) m.bloco([0.016, 0.3, 0.016], [x, 0.04, z], '#c9ced2', { faces: 'ftde', tapa: false });
    m.aceso(VITRINE, () => m.bloco([0.8, 0.01, 0.05], [0, 0.322, 0.1], '#ffd9a0', { faces: 'b', tapa: false }));
    for (let i = 0; i < 18; i++) {
      const [x, z] = [-0.37 + (i % 9) * 0.092, -0.08 + Math.floor(i / 9) * 0.16];
      m.miudo(x, 0.1, z, [0, 1, 0.3], () => {
        m.mat('comida', i % 9 < 4 ? COMIDA.frango : i % 9 < 7 ? COMIDA.farofa : COMIDA.pao, { brilho: 0.2 });
        if (i % 9 < 4) m.torno([[0.03, 0], [0.034, 0.025], [0.004, 0.085]], [x, 0.05, z], '#f2c890', 7);
        else m.fofo([0.08, 0.045, 0.11], [x, 0.05, z], '#ffe2b8', { m: 2, quina: 3, tapa: false });
      });
    }
  });
  vidro.em(cMid + 1.6, F + 1.07, counterZ - 0.02, 0, () => {
    vidro.mat('liso', 0, { brilho: 0.9 });
    vidro.bloco([0.89, 0.28, 0.41], [0, 0, 0], '#ffeccc', { faces: 'fde', tapa: false });
  });
  b.plane(1.9, 0.48, [x0 + 4.9, 2.98, zb + 0.215], plaqueTexture(['PÃO SAINDO 5H30 E 16H'], '#8a3b12', '#fff7df'));
  b.plane(1.2, 0.35, [x1 - 0.21, 2.5, -13.9], plaqueTexture(['SÓ FUNCIONÁRIOS'], '#ffffff', '#b3261e'), undefined, -Math.PI / 2);

  // ---------- bancada do fundo (estações do balconista) ----------
  const benchZ = zb + 0.65;
  const benchX = x1 - 0.2 - 3.7;
  poe(benchX, 0, benchZ, 0, () => {
    balcao(m, 7.4, 0.7, 0.95, ['azulejo', '#f4f1ea'], ['inox', '#dfe3e6']);
    // portas de armário embaixo
    m.mat('compensado');
    for (let i = 0; i < 9; i++) {
      const x = -3.28 + i * 0.82;
      m.bloco([0.74, 0.62, 0.018], [x, 0.16, 0.359], '#e8dcc4', { faces: 'fdecb', tapa: false });
      m.mat('inox');
      m.bloco([0.015, 0.14, 0.02], [x + (i % 2 ? -0.31 : 0.31), 0.5, 0.375], '#c9ced2', { faces: 'fdecb', tapa: false });
      m.mat('compensado');
    }
  });
  b.physics.addStaticBox([7.4, 0.95, 0.7], [benchX, F + 0.475, benchZ]);
  const stationZ = benchZ + 0.25;
  const st = {
    pao: v(x0 + 3.4, F + 1.05, stationZ),
    paodoce: v(x0 + 4.9, F + 1.05, stationZ),
    bolo: v(x0 + 6.4, F + 1.05, stationZ),
    cafe: v(x0 + 8.0, F + 1.05, stationZ),
  };
  // cesto de pão francês (o pão some conforme vai saindo)
  poe(st.pao.x, 0.95, benchZ, 0, () => cestoDePaes(m, 0.72, 0.46, 0));
  const PAES = 22;
  const paezinhos = s.sala.movel([st.pao.x, F + 0.97, benchZ], (t) => {
    const r = sorteio(8);
    for (let i = 0; i < PAES; i++) {
      const c = i < 14 ? 0 : 1;
      const x = c ? -0.2 + (i % 4) * 0.13 : -0.26 + (i % 5) * 0.13;
      const z = c ? -0.06 + Math.floor((i - 14) / 4) * 0.13 : -0.14 + Math.floor(i / 5) * 0.13;
      paoFrances(t, x, 0.012 + c * 0.055, z, Math.PI / 2 + (r() - 0.5) * 0.9, 1, r() < 0.3 ? '#f2ddc0' : '#ffffff');
    }
  });
  b.scene.add(paezinhos);
  const FORNADA = 40;
  let breadStock = FORNADA;
  const showBread = () => {
    const n = Math.min(PAES, Math.ceil((breadStock / FORNADA) * PAES));
    const g = paezinhos.geometry;
    if (g.index) g.setDrawRange(0, (g.index.count / PAES) * n);
    paezinhos.visible = n > 0;
  };
  // bandeja de pão doce, bolo de milho com a faca e a máquina de café
  poe(st.paodoce.x, 0.95, benchZ, 0, () => {
    bandeja(m, 0.66, 0.44);
    for (let i = 0; i < 12; i++) paoDoce(m, -0.24 + (i % 4) * 0.16, 0.012, -0.13 + Math.floor(i / 4) * 0.13, (i % 3) * 0.2 - 0.2);
  });
  poe(st.bolo.x, 0.95, benchZ, 0, () => {
    bolo(m, 0, 0, 0, 0.22, 0.12, COMIDA.boloMilho);
    m.mat('inox');
    m.bloco([0.2, 0.004, 0.028], [0.38, 0, 0.06], '#e6eaec', { tapa: false });
    m.mat('madeira', 0, { gira: true });
    m.bloco([0.11, 0.016, 0.024], [0.53, 0, 0.06], '#5a3a22', { tapa: false });
    m.bloco([0.36, 0.018, 0.24], [0.44, -0.001, -0.14], '#c99a62', { tapa: false });
  });
  poe(st.cafe.x, 0.95, benchZ, 0, () => maquinaDeCafe(m, '#b3261e'));
  const cup = s.sala.movel([st.cafe.x, F + 1.05, benchZ + 0.12], (t) => {
    t.mat('azulejo', 0, { brilho: 0.6 });
    t.cilindro(0.03, 0.04, 0.08, [0, 0, 0], '#ffffff', { lados: 10, corTampa: '#8a5a34', tapa: false });
  });
  cup.visible = false;
  b.scene.add(cup);
  // forno grande no canto, com a brasa atrás do vidro quando tem fornada
  poe(x0 + 1.0, 0, zb + 0.85, 0, () => fornoDePadaria(m, 1.6, 1.3, 1.65, s.H - F));
  b.physics.addStaticBox([1.6, 1.8, 1.3], [x0 + 1.0, F + 0.9, zb + 0.85]);
  const brasa = s.sala.movel([x0 + 1.0, F, zb + 1.5], (t) => {
    t.aceso(TELA_ACESA, () => {
      t.mat('telas', TELA.forno);
      for (const y of [0.42, 1.02]) t.quad([-0.6, y, 0.037], [0.44, y, 0.037], [0.44, y + 0.32, 0.037], [-0.6, y + 0.32, 0.037], '#ffffff');
    });
  });
  brasa.visible = false;
  b.scene.add(brasa);
  poe(x0 + 2.1, 0, zb + 0.6, 0, () => carrinhoDeAssadeiras(m, 0.44, 0.6, 1.7, 9));
  b.physics.addStaticBox([0.46, 1.7, 0.6], [x0 + 2.1, F + 0.85, zb + 0.6]);
  // sacos de farinha de trigo encostados
  for (let i = 0; i < 3; i++) poe(x0 + 0.52, i * 0.2, -16.75 + (i % 2) * 0.04, Math.PI / 2, () => sacoDeitado(m, 0.62, 0.21, 0.42, '#f2ecdc', PACOTE.farinha));
  b.physics.addStaticBox([0.44, 0.62, 0.64], [x0 + 0.52, F + 0.31, -16.75]);
  // cestos inclinados na parede do fundo, prateleira com formas e o relógio
  for (let i = 0; i < 4; i++) {
    m.em(x0 + 3.5 + i * 0.95, F + 1.72, zb + 0.44, 0, () => cestoDePaes(m, 0.86, 0.42, 13, 5 + i), 0.5);
    m.mat('madeira', 0, { gira: true });
    poe(x0 + 3.5 + i * 0.95, 1.6, zb + 0.4, 0, () => m.bloco([0.9, 0.03, 0.4], [0, 0, 0], '#a87443', { faces: 'fdecb' }));
  }
  poe(x0 + 8.1, 1.85, zb + 0.4, 0, () => {
    m.mat('inox');
    m.bloco([2.6, 0.025, 0.36], [0, 0, 0], '#c9ced2', { faces: 'fdecb' });
    for (let i = 0; i < 4; i++) panela(m, -1.05 + i * 0.36, 0.025, 0, 0.13 - i * 0.012, 0.16 - i * 0.02, '#d5dade', i % 2 === 0);
    enche(m, SORTIMENTO.mercearia, 0.3, 1.25, 0.026, 0.02, 41, 0.1);
  });
  poe(x0 + 8.1, 2.62, zb + 0.21, 0, () => {
    m.mat('quadros', QUADRO.relogio);
    m.disco2(0.17, [0, 0, 0.02], '#ffffff', 20);
  });
  const ovenPos = v(x0 + 1.0, F + 1.1, zb + 1.9);
  let baking = -1; // minutos que faltam (-1 = vazio)
  let ovenOn = false;
  const ovenSound = ctx.audio.loop('flame', ovenPos, 0.15, 5);
  // geladeira de leite (vertical, de vidro)
  const fridgePos = v(x1 - 0.55, F, -16.2);
  const leite = (t: Molde, xa: number, xb: number, y: number, z: number, i: number) => enche(t, [{ tipo: 'pacote', ids: i % 2 ? [PACOTE.leite, PACOTE.leitepo] : [PACOTE.leite], w: 0.11, h: 0.24, d: 0.1, n: 5 }], xa, xb, y, z, 60 + i, 0.05);
  poe(fridgePos.x, 0, fridgePos.z, -Math.PI / 2, () => geladeiraDeVidro(m, vidro, 0.8, 0.7, 1.9, leite, false));
  b.physics.addStaticBox([0.7, 1.9, 0.8], [fridgePos.x, F + 0.95, fridgePos.z]);
  const fridgeDoor = s.sala.movel([fridgePos.x - 0.36, F + 1.0, fridgePos.z - 0.38], (t) => portaDeVidro(t, 0.76, 1.3), true);
  b.scene.add(fridgeDoor);
  let fridgeOpen = 0;
  // pia dos funcionários (lavar as mãos)
  const sinkPos = v(x1 - 1.0, F + 1.0, benchZ);
  poe(sinkPos.x, 0.952, benchZ, 0, () => cuba(m, 0.46, 0.34));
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
  poe(binPos.x, 0, binPos.z, 0, () => lixeira(m, '#2f7d32', 0.2, 0.55));
  b.physics.addStaticCylinder(0.2, 0.55, [binPos.x, F + 0.28, binPos.z]);
  // relógio de ponto na parede
  const pontoPos = v(x0 + 0.14, F + 1.45, -15.6);
  poe(x0 + 0.2, 1.45, -15.6, Math.PI / 2, () => relogioDePonto(m));
  b.plane(0.5, 0.18, [x0 + 0.21, F + 1.82, -15.6], plaqueTexture(['PONTO'], '#ffffff', '#1d1d1d'), undefined, Math.PI / 2);

  // ---------- lado do freguês ----------
  for (const [tx, tz] of [
    [x0 + 1.1, -10.4],
    [x0 + 1.1, -12.0],
  ]) {
    poe(tx, 0, tz, 0.2, () => mesaRedonda(m, 0.4, '#ece6da'));
    b.physics.addStaticCylinder(0.12, 0.73, [tx, F + 0.37, tz]);
    for (const dx of [-0.55, 0.55]) {
      poe(tx + dx, 0, tz, 0, () => tamborete(m, 0.46, ['compensado', '#c23a2c'], '#8f9599', 0.17));
      b.physics.addStaticCylinder(0.18, 0.45, [tx + dx, F + 0.22, tz]);
      seat(ctx, 'Banquinho', v(tx + dx, F + 0.49, tz), dx < 0 ? Math.PI / 2 : -Math.PI / 2, () => tableActions(), 'Sentar', -0.6);
    }
  }
  // prateleira de pacotes (biscoito, café, leite em pó) na parede direita
  poe(x1 - 0.42, 0, -10.9, -Math.PI / 2, () => {
    const ys = [0.14, 0.6, 1.06, 1.5];
    estante(m, 2.6, 0.42, 1.9, ys, 'compensado', '#d2a873', { divisorias: 1 });
    ys.forEach((y, i) => {
      for (const [a, c] of [[-1.24, -0.04], [0.04, 1.24]]) enche(m, [SORTIMENTO.graos, SORTIMENTO.mercearia, SORTIMENTO.mercearia, SORTIMENTO.limpeza][i], a, c, y + 0.026, 0.05, 31 + i * 9 + (a > 0 ? 4 : 0), 0.05);
      etiquetas(m, -1.24, 1.24, y + 0.012, 0.202, 8);
    });
  });
  b.physics.addStaticBox([0.42, 1.9, 2.6], [x1 - 0.42, F + 0.95, -10.9]);
  // quadros, planta na entrada e o aviso de não fumar
  poe(x0 + 0.21, 1.95, -11.2, Math.PI / 2, () => quadro(m, QUADRO.jangada, 0.8, 0.62));
  poe(x0 + 0.21, 1.9, -12.9, Math.PI / 2, () => quadro(m, QUADRO.fumar, 0.32, 0.32));
  poe(x1 - 0.21, 2.35, -10.6, -Math.PI / 2, () => quadro(m, QUADRO.calendario, 0.42, 0.55));
  poe(x0 + 0.5, 0, -9.5, 0.4, () => planta(m, 0.8));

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
  const bebidas = (t: Molde, xa: number, xb: number, y: number, z: number, i: number) => enche(t, SORTIMENTO.refris, xa, xb, y, z, 80 + i * 3, 0.04);
  poe(coolerPos.x - 0.02, 0, coolerPos.z, -Math.PI / 2, () => geladeiraDeVidro(m, vidro, 0.76, 0.66, 1.9, bebidas, false));
  b.physics.addStaticBox([0.66, 1.9, 0.76], [coolerPos.x - 0.02, F + 0.95, coolerPos.z]);
  const coolerDoor = s.sala.movel([coolerPos.x - 0.37, F + 1.0, coolerPos.z - 0.36], (t) => portaDeVidro(t, 0.72, 1.3), true);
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

  // ---------- aprender o serviço ----------
  /** Quantos fregueses a Dona Fátima ainda acompanha, dizendo cada passo. */
  let aula = 0;
  const seta = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#ffc72e', depthTest: false, transparent: true }));
  seta.renderOrder = 5;
  seta.visible = false;
  b.scene.add(seta);
  const NOME: Record<string, string> = { pao: 'pão', paodoce: 'pão doce', bolo: 'fatia de bolo', cafe: 'café com leite', leite: 'saco de leite' };
  const ONDE: Record<string, string> = { pao: 'no cesto', paodoce: 'na bandeja', bolo: 'no prato do bolo', cafe: 'na máquina vermelha', leite: 'na geladeira' };
  const lugarDe = (id: string) => (id === 'leite' ? fridgePos.clone().add(v(-0.6, 1.1, 0)) : st[id as 'pao']);
  /** O que está na mão e não é do pedido (ou passou da conta). */
  const sobra = (c: Customer | null): [string, number][] =>
    [...hand].map(([id, n]) => [id, n - (c?.order.get(id) ?? 0)] as [string, number]).filter(([, n]) => n > 0);
  const devolve = (itens: [string, number][]) => {
    for (const [id, n] of itens) {
      const fica = (hand.get(id) ?? 0) - n;
      if (fica > 0) hand.set(id, fica);
      else hand.delete(id);
      if (id === 'pao') breadStock += n;
    }
    showBread();
    ctx.audio.oneShot('click', ctx.player.feet());
    ctx.hud.toast(`Devolveu ${orderText(new Map(itens))}. Na mão: ${handCount() ? orderText(hand) : 'nada'}.`, 2.5);
  };
  /** O próximo passo de quem está aprendendo: o que fazer e onde. */
  const passo = (): [string, THREE.Vector3 | null] => {
    const c = front();
    if (!c) return ['Espere o freguês chegar ao balcão', null];
    const balcaoDele = v(cx + 0.7, F + 1.3, counterZ);
    const demais = sobra(c);
    if (demais.length) return [`Isso não é do pedido: ${orderText(new Map(demais))}. Volte ao balcão e devolva`, balcaoDele];
    for (const [id, n] of c.order) {
      const falta = n - (hand.get(id) ?? 0);
      if (falta <= 0) continue;
      if (id === 'pao' && breadStock < falta) return [baking > 0 ? 'O pão está assando: espere a fornada' : baking === 0 ? 'Tire a fornada do forno' : 'Acabou o pão: ponha uma fornada no forno', ovenPos];
      return [`Pegue ${falta} ${NOME[id]}${falta > 1 && id === 'pao' ? ' (de 1 em 1 ou de 5 em 5)' : ''} ${ONDE[id]}`, lugarDe(id)];
    }
    return ['Está tudo na mão: entregue no balcão', balcaoDele];
  };
  function explica(): void {
    ctx.escolha?.open(
      'COMO É O SERVIÇO',
      'Dona Fátima: "É fácil. 1: o freguês pede no balcão. 2: tu pega cada coisa no lugar dela. 3: volta e entrega. Pegou errado? No balcão mesmo tu devolve. Acabou o pão, bota uma fornada no forno."',
      [
        { nome: 'Me mostra', detalhe: 'Uma seta aponta cada passo nos 3 primeiros fregueses', cor: '#ffc72e', botao: 'Quero', faz: () => void (aula = 3) },
        { nome: 'Já sei como é', detalhe: 'Dá pra pedir ajuda à Dona Fátima quando quiser', cor: '#8a3b12', botao: 'Bora', faz: () => void (aula = 0) },
      ],
    );
  }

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
    if (job.shifts === 0) {
      aula = 3;
      explica();
    }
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
            label: 'O que eu faço agora?',
            run: () => ctx.hud.toast(`Dona Fátima: "${passo()[0]}, meu filho."`, 5),
          },
          {
            label: aula ? 'Já aprendi' : 'Me ensina de novo',
            run: () => {
              if (!aula) return explica();
              aula = 0;
              ctx.hud.toast('Dona Fátima: "Pois agora é contigo!"');
            },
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
              const outro = (ctx as { entregas?: { trabalhando: boolean } }).entregas?.trabalhando ? 'Termine primeiro as entregas que você já pegou.' : null;
              const no = outro ?? job.canClockIn(ctx.clock) ?? dirty;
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

  /** Pegou a mais? No próprio lugar dá para devolver. */
  const larga = (id: string): Action[] => (hand.get(id) ? [{ label: `Devolver 1 ${NOME[id]}`, run: () => devolve([[id, 1]]) }] : []);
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
  station('Pão doce', st.paodoce, () => [{ label: 'Pegar pão doce', run: () => take('paodoce', 1, '1 pão doce') }, ...larga('paodoce')]);
  station('Bolo de milho', st.bolo, () => [{ label: 'Cortar uma fatia', run: () => take('bolo', 1, '1 fatia de bolo') }, ...larga('bolo')]);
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
          ...larga('cafe'),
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
    ...larga('leite'),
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
              if (aula && !--aula) ctx.hud.toast('Dona Fátima: "Pegou o jeito! Agora é contigo."', 4);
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
        // o que passou da conta volta para o lugar daqui mesmo
        sobra(c).length ? { label: `Devolver ${orderText(new Map(sobra(c)))}`, run: () => devolve(sobra(c)) } : repeat,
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
    brasa.visible = hot;
    if (hot !== ovenOn) {
      ovenOn = hot;
      ctx.audio.setOn(ovenSound, hot);
    }
    // porta de vidro da geladeira
    fridgeOpen = Math.max(0, fridgeOpen - dt);
    fridgeDoor.rotation.y += ((fridgeOpen > 0 ? -1.3 : 0) - fridgeDoor.rotation.y) * Math.min(1, dt * 6);
    if (coolerOpen && (ctx.player.feet().distanceTo(coolerPos) > 2.4 || !s.open)) coolerOpen = false;
    coolerDoor.rotation.y += ((coolerOpen ? -1.4 : 0) - coolerDoor.rotation.y) * Math.min(1, dt * 6);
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
      if (!aula) c.patience -= dm;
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
      const [faz, onde] = aula ? passo() : ['', null];
      if (faz) lines.push(`➜ ${faz}`);
      seta.visible = !!onde;
      if (onde) {
        seta.position.set(onde.x, onde.y + 0.62 + Math.sin(performance.now() / 180) * 0.06, onde.z);
        seta.rotation.y += dt * 2;
      }
      ctx.hud.setWork(lines, c ? Math.max(0, c.patience / c.max) : null);
    } else {
      seta.visible = false;
      ctx.hud.setWork(null, null);
    }
  });

  return { store: s, hand, customers };
}
