import type { Atendente } from './comercio/gente';
import type { CtxServico } from './servicos/Planta';
import * as THREE from 'three';
import type { Casa } from '../comer/Comer';
import type { LojaCtx } from './comercio/util';
import { plaqueTexture } from './textures';
import type { Action } from '../interaction/Interaction';
import { CharacterModel, OUTFITS } from '../player/CharacterModel';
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
import type { EmpregoCozinha } from '../trabalhos/cozinha/Emprego';
import type { Cozinha, Estacao, Lugar } from '../trabalhos/cozinha/Lugar';
import { chapa, cubas } from '../trabalhos/cozinha/moveis';
import { Rede, type Movel } from '../trabalhos/cozinha/Rede';
import { inteiro } from '../core/Salvo';

export interface PadariaCtx extends ShopCtx {
  job: Job;
}

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

/**
 * Padaria Pão Quente: loja com interior e o primeiro emprego do jogo.
 * Dona Fátima atende no caixa e contrata. O turno (seg a sáb, 6h às 10h) começa no
 * relógio de ponto e acontece em `trabalhos/cozinha` (comandas, forno, chapa, café);
 * aqui ficam a loja, os lugares de trabalhar e as regras do emprego (horário, falta).
 */
export function buildPadaria(ctx: PadariaCtx, cx: number): { store: Storefront; cozinha: Cozinha } {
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
    pao: v(x0 + 2.95, F + 1.05, stationZ),
    paodoce: v(x0 + 3.9, F + 1.05, stationZ),
    bolo: v(x0 + 4.75, F + 1.05, stationZ),
    bancada: v(x0 + 5.75, F + 1.05, stationZ),
    chapa: v(x0 + 6.8, F + 1.05, stationZ),
    cafe: v(x0 + 7.85, F + 1.05, stationZ),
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
    m.bloco([0.2, 0.004, 0.028], [0, 0, 0.27], '#e6eaec', { tapa: false });
    m.mat('madeira', 0, { gira: true });
    m.bloco([0.11, 0.016, 0.024], [0.15, 0, 0.27], '#5a3a22', { tapa: false });
  });
  poe(st.cafe.x, 0.95, benchZ, 0, () => maquinaDeCafe(m, '#b3261e'));
  // bancada dos lanches (queijo, presunto, goma, coco, ovo) e a chapa
  poe(st.bancada.x, 0.95, benchZ, 0, () => cubas(m, 0.92, [[null, '#f6d987'], [null, '#e79a94'], [COMIDA.farofa, '#ffffff'], [COMIDA.arroz, '#ffffff'], [null, '#f4c33a']]));
  poe(st.chapa.x, 0.95, benchZ, 0, () => chapa(m, 0.98));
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
  const casa: Casa = { raiz: b.scene, chao: F, area: [x0, counterZ, x1, -9.1], balcao: v(x0 + 4.2, F, counterZ + 1.1), quem: 'Jéssica', roupa: { stripe: '#c62828' }, cadeiras: [] };
  for (const [tx, tz] of [
    [x0 + 1.1, -10.4],
    [x0 + 1.1, -12.0],
  ]) {
    poe(tx, 0, tz, 0.2, () => mesaRedonda(m, 0.4, '#ece6da'));
    b.physics.addStaticCylinder(0.12, 0.73, [tx, F + 0.37, tz]);
    for (const dx of [-0.55, 0.55]) {
      poe(tx + dx, 0, tz, 0, () => tamborete(m, 0.46, ['compensado', '#c23a2c'], '#8f9599', 0.17));
      b.physics.addStaticCylinder(0.18, 0.45, [tx + dx, F + 0.22, tz]);
      const pos = v(tx + dx, F + 0.49, tz);
      casa.cadeiras.push({ pos, yaw: dx < 0 ? Math.PI / 2 : -Math.PI / 2, alto: F + 0.752, longe: 0.49 });
      seat(ctx, 'Banquinho', pos, dx < 0 ? Math.PI / 2 : -Math.PI / 2, () => tableActions(), 'Sentar', -0.6);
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
      { label: 'Pedir na mesa', run: () => comprar() },
      { label: 'Abrir a sacola', run: () => ctx.openBag?.() },
    ];
  };

  // ---------- Dona Fátima ----------
  const fatima = new CharacterModel({
    skin: '#c99a6e',
    hair: '#3b2416',
    mulher: true,
    cabelo: 'coque',
    corpo: 'gordo',
    rosto: 4,
    outfit: { name: 'Dona Fátima', shirt: '#f7f7f2', stripe: '#c62828', shorts: '#3a2f5a', cap: '#ffffff', sandal: '#1d1d1d', estampa: 'avental', touca: true, saia: true },
  });
  const fatHome = v(caixaX, F, counterZ - 0.85);
  fatima.group.position.copy(fatHome);
  const dona: Atendente = { o: { pos: fatHome, jeito: 'atende' }, manda: null };
  s.pessoas.push(dona);
  b.scene.add(fatima.group);

  // ---------- o turno ----------
  // medidas da planta: a origem é o meio da porta, com o fundo para -z
  const [oz, L] = [-9, (x: number) => x - 5];
  let rede: Rede | null = null;
  const moveis: Movel[] = [
    { x: (cStart + cEnd) / 2 - cx, z: counterZ - oz, w: cLen, d: 0.62 },
    { x: benchX - cx, z: benchZ - oz, w: 7.4, d: 0.7 },
    { x: L(1), z: zb + 0.85 - oz, w: 1.6, d: 1.3 },
    { x: L(2.1), z: zb + 0.6 - oz, w: 0.46, d: 0.6 },
    { x: L(0.52), z: -16.75 - oz, w: 0.44, d: 0.64 },
    { x: fridgePos.x - cx, z: fridgePos.z - oz, w: 0.7, d: 0.8 },
    { x: binPos.x - cx, z: binPos.z - oz, w: 0.4, d: 0.4, leve: true },
    { x: coolerPos.x - 0.02 - cx, z: coolerPos.z - oz, w: 0.66, d: 0.76, leve: true },
    { x: x1 - 0.42 - cx, z: -10.9 - oz, w: 0.42, d: 2.6 },
    { x: L(1.1), z: -10.4 - oz, w: 1.5, d: 0.4 },
    { x: L(1.1), z: -12.0 - oz, w: 1.5, d: 0.4 },
  ];
  const lugar: Lugar = {
    raiz: b.scene,
    e: 1,
    em: (x, y, z) => v(cx + x, F + y, oz + z),
    de: (p) => ({ x: p.x - cx, z: p.z - oz }),
    get rede() {
      return (rede ??= new Rede(10, 10, moveis));
    },
    chegada: () => {
      const l = Math.random() < 0.5 ? -1 : 1;
      return [{ x: l * 8, z: 1.6 }, { x: l * 0.5, z: 1.5 }, { x: 0, z: 0.4 }, { x: 0, z: -0.7 }];
    },
  };
  const zEst = stationZ - oz;
  const naBancada = (tipo: Estacao['tipo'], nome: string, p: THREE.Vector3, resto: Partial<Estacao>): Estacao => ({ tipo, nome, x: p.x - cx, y: 1.05, z: zEst, raio: 0.95, de: { x: p.x - cx, z: zEst + 0.55 }, ...resto });
  const chapaX = st.chapa.x - cx;
  const pontoEm = { x: L(0.9), z: pontoPos.z - oz };
  const cozinha: Cozinha = {
    casa: 'padaria',
    lugar,
    chefe: 'Dona Fátima',
    chefeEm: { x: caixaX - cx, z: counterZ - oz },
    fim: { ...pontoEm, texto: 'Bata o ponto: acabou o turno' },
    estacoes: [
      naBancada('pega', 'Cesto de pão francês', st.pao, { da: ['pao'] }),
      naBancada('pega', 'Pão doce', st.paodoce, { da: ['paodoce'] }),
      naBancada('pega', 'Bolo de milho', st.bolo, { da: ['bolo'] }),
      naBancada('monta', 'Bancada dos lanches', st.bancada, {}),
      naBancada('fogo', 'Chapa', st.chapa, { fogo: 'chapa', vagas: [0, -0.31, 0.31].map((dx) => [chapaX + dx, 1.107, benchZ - oz + 0.02]) }),
      naBancada('enche', 'Máquina de café', st.cafe, { da: ['cafe'] }),
      { tipo: 'pega', nome: 'Geladeira de leite', da: ['leite'], x: fridgePos.x - 0.35 - cx, y: 1.1, z: fridgePos.z - oz, raio: 1.05, de: { x: fridgePos.x - 0.75 - cx, z: fridgePos.z - oz }, aoUsar: () => (fridgeOpen = 1.5) },
      { tipo: 'fogo', fogo: 'forno', nome: 'Forno', x: L(1), y: 1.1, z: zb + 1.5 - oz, raio: 1.15, de: { x: L(1.25), z: zb + 2.05 - oz }, vagas: [[L(1), 1.15, zb + 1.1 - oz]] },
      { tipo: 'lixo', nome: 'Lixeira', x: binPos.x - cx, y: 0.7, z: binPos.z - oz, raio: 1.0, de: { x: binPos.x - 0.6 - cx, z: binPos.z - 0.1 - oz } },
    ],
    postos: [L(3.85), L(4.85), L(7), L(7.95)].map((x, i) => ({
      nome: `Balcão ${i + 1}`, balcao: true, x, y: 1.3, z: counterZ - oz, raio: 1.05, de: { x, z: counterZ - 0.72 - oz },
      assentos: [{ x, z: counterZ + 0.8 - oz, ry: Math.PI, h: 0 }], prato: [[x, 1.03, counterZ - oz] as [number, number, number]],
    })),
    poe: (itens) => itens.forEach((i) => ctx.ix.add(i)),
    tira: (itens) => itens.forEach((i) => ctx.ix.tira(i)),
  };
  /** O sistema dos empregos nasce depois da loja. */
  const emprego = (): EmpregoCozinha | undefined => (ctx as { cozinha?: EmpregoCozinha }).cozinha;
  /** Roupa de antes do uniforme, num jogo salvo antigo. */
  let roupaAntiga = -1;
  let outside = 0;
  let endWarned = false;
  let staffWarned = false;
  ctx.salvo.parte('padaria', {
    guarda: () => ({ paes: breadStock }),
    volta: (d) => {
      breadStock = inteiro(d.paes, FORNADA, 0, 999);
      showBread();
      roupaAntiga = inteiro(d.roupa, -1);
      outside = 0;
    },
  });
  const startShift = () => {
    const late = job.start(ctx.clock);
    breadStock = FORNADA; // a fornada das 5h30 já saiu
    outside = 0;
    ctx.audio.oneShot('click', pontoPos);
    ctx.hud.toast(`Ponto batido às ${ctx.clock.timeText()}. ${late > job.def.toleranciaMin ? `Atrasado ${late} min!` : 'Na hora certa!'} Vestiu o uniforme.`, 4);
  };

  // ---------- interações ----------
  const comprar = () =>
    ctx.panel.open({
      title: 'PADARIA PÃO QUENTE',
      seller: 'Dona Fátima',
      greeting: `${greeting(ctx.clock.hour)}! Pão quentinho, vai querer?`,
      placeId: 'padaria',
      products: padaria.produtos,
      wallet: ctx.wallet,
      fiadoLimit: 0,
      names: Object.fromEntries(padaria.produtos.map((p) => [p.id, p.nome])),
      mesa: (ctx as unknown as LojaCtx).comer.mesa(casa, casa.cadeiras.some((c) => c.pos === ctx.player.anchor?.pos)),
      onBuy: () => ctx.audio.oneShot('click', fatima.group.position),
    });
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
      // (no turno, quem fala com ela é o ponto do trabalho)
      if (job.onDuty) return [];
      const list: Action[] = [
        { label: 'Comprar', run: comprar },
      ];
      list.push(
        job.hired
          ? { label: 'Conversar', run: () => (ctx.hud.toast(fatimaTalk(), 5), ctx.needs?.add('diversao', 4)) }
          : { label: 'Pedir emprego', run: () => {
              const c = ctx as unknown as Pick<CtxServico, 'crime' | 'cozinha'>;
              const nao = c.crime?.semEmprego({ id: 'padaria', x: cx, z: s.zf });
              if (nao) return ctx.hud.toast(`Dona Fátima: ${nao}`, 8);
              const fala = job.hire(ctx.clock);
              const cargo = job.hired ? c.cozinha?.comDiploma('padaria') : '';
              ctx.hud.toast(cargo ? `${fala} Com o teu diploma, já entra como ${cargo}.` : fala, 8);
            } },
      );
      return list;
    },
  });

  ctx.ix.add({
    name: 'Relógio de ponto',
    pos: pontoPos.clone().add(v(0.3, 0, 0)),
    radius: 1.2,
    actions: () => {
      if (job.onDuty) return [];
      if (!job.hired) return [{ label: 'Bater o ponto', run: () => ctx.hud.toast('Você não trabalha aqui. Fale com a Dona Fátima no caixa.') }];
      return [
        {
          label: 'Bater o ponto (entrada)',
          run: () => {
            const dirty = ctx.needs && ctx.needs.higiene < 25 ? 'Dona Fátima: "Assim não, meu filho! Vai tomar um banho primeiro, padaria tem que ser limpinha."' : null;
            const no = emprego()?.impede() || job.canClockIn(ctx.clock) || dirty;
            if (no) ctx.hud.toast(no);
            else startShift();
          },
        },
      ];
    },
  });

  // ---------- atualização ----------
  ctx.ix.onUpdate((dt) => {
    const c = emprego();
    const noTurno = c?.coz === cozinha && c.trabalhando;
    // o turno vive enquanto o ponto está batido (e volta junto com o jogo salvo)
    if (job.onDuty && c && !noTurno && !c.trabalhando) {
      if (roupaAntiga >= 0) ctx.player.look.setOutfit(OUTFITS[roupaAntiga] ?? OUTFITS[0]);
      roupaAntiga = -1;
      endWarned = false;
      c.comeca(cozinha, !c.carreiras.padaria.aula);
      c.turno!.paes = breadStock;
    } else if (!job.onDuty && noTurno) c.larga();
    if (noTurno && c.turno && c.turno.paes !== breadStock) {
      breadStock = c.turno.paes;
      showBread();
    }
    // forno
    const hot = !!noTurno && c.fogo.some((f) => f.est.fogo === 'forno');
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
    const feet = ctx.player.feet();
    const inside = s.inside(feet);
    const staffArea = inside && feet.z < counterZ - 0.3;

    // Dona Fátima
    fatima.group.visible = s.open;
    if (s.open && dona.manda) dona.manda(fatima, dt);
    else if (s.open) {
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

    if (job.onDuty && noTurno) {
      // largou o posto?
      if (!inside) {
        if (outside === 0) ctx.hud.toast('Volta pro balcão! Se sair da padaria, o turno acaba.');
        outside += dt;
        if (outside > 6) c.encerra('fora');
      } else outside = 0;
      // esqueceu de bater o ponto
      if (!endWarned && ctx.clock.hour >= job.def.fim + 1) {
        endWarned = true;
        c.encerra('fim');
      }
    }
  });

  return { store: s, cozinha };
}
