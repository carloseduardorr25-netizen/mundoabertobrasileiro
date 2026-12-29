import { greeting } from '../Bodega';
import { CeilingFan, Storefront, fanSwitch } from '../Storefront';
import { COMIDA, QUADRO, TELA, balcao, cadeiraPlastica, caixaDeSom, copo, engradado, estante, geladeiraDeVidro, mesaPlastica, prato, quadro, tamborete } from '../dentro/moveis';
import { churrasqueira, domino, suporteDeTv, tvLigada } from '../dentro/comercio';
import type { Molde } from '../dentro/molde';
import { SORTIMENTO, enche, garrafa } from '../dentro/produtos';
import { seat } from '../../interaction/props';
import type { Action } from '../../interaction/Interaction';
import { Pessoa, freguesLook } from './gente';
import { conversa, monta, passaTempo, sorteia, v, type LojaCtx } from './util';
import type { Casa } from '../../comer/Comer';
import lojas from '../../data/lojas.json';

const D = lojas.bar;

/** Bar do Chico: caldo, espetinho, cerveja gelada, futebol na TV e dominó com a turma. */
export function buildBar(ctx: LojaCtx, cx: number): Storefront {
  const s = new Storefront(ctx, {
    id: 'bar',
    cx,
    w: 8,
    ext: '#d9584a',
    barra: '#7e231b',
    porta: [6.9, 2.65],
    sign: 'BAR DO CHICO',
    sub: 'CERVEJA GELADA • FORRÓ',
    signBg: '#f6e9c4',
    signFg: '#b3261e',
    owner: D.dono,
    piso: ['caquinho', '#f0e2d0'],
    paredes: [{ ate: 1.32, mat: 'azulejo', cor: '#f6f3ea' }, { ate: 1.44, mat: 'azulejo', cor: '#1f7a3b' }, { mat: 'tinta', cor: '#f7dc96' }],
    teto: ['tinta', '#f3ead4'],
    lampada: '#ffe6bd',
    forca: 4.2,
  });
  const { x0, x1, zb, F } = s;
  const { m, vidro, poe, solido, coluna } = monta(ctx, s);

  // ---------- balcão, prateleira e geladeira ----------
  const bz = -16.3;
  const bw = x1 - x0 - 1.7;
  const bx = x0 + 0.2 + bw / 2;
  poe(bx, 0, bz, 0, () => {
    balcao(m, bw, 0.6, 1.08, ['azulejo', '#2f9457'], ['granito', '#d8cdbb'], { friso: '#d8dcdf' });
    // estufa de tira-gosto, copos virados, garrafas abertas
    m.em(-1.6, 1.08, -0.05, 0, () => {
      m.mat('inox');
      m.bloco([0.8, 0.05, 0.4], [0, 0, 0], '#c9ced2', { tapa: false });
      m.bloco([0.8, 0.03, 0.4], [0, 0.32, 0], '#c9ced2', { faces: 'ftdecb', tapa: false });
      for (const x of [-0.39, 0.39]) for (const z of [-0.19, 0.19]) m.bloco([0.016, 0.28, 0.016], [x, 0.05, z], '#c9ced2', { faces: 'ftde', tapa: false });
      [COMIDA.frita, COMIDA.frango, COMIDA.carne].forEach((c, i) => {
        const x = -0.25 + i * 0.25;
        m.mat('comida', c, { brilho: 0.2 });
        m.miudo(x, 0.14, 0, [0, 1, 0.2], () => m.fofo([0.22, 0.1, 0.3], [x, 0.05, 0], '#ffffff', { m: 3, quina: 3, tapa: false }));
      });
    });
    for (let i = 0; i < 8; i++) copo(m, 0.2 + (i % 4) * 0.075, 1.08, -0.16 + Math.floor(i / 4) * 0.075, '#dfe8ea');
    garrafa(m, 8, 1.3, 1.08, 0.05, 0.3, '#d8d2bf', true);
    garrafa(m, 0, 1.45, 1.08, -0.03, 0.3, '#6a3a12', true);
  });
  vidro.em(bx - 1.6, F + 1.13, bz - 0.05, 0, () => {
    vidro.mat('liso', 0, { brilho: 0.9 });
    vidro.bloco([0.79, 0.27, 0.39], [0, 0, 0], '#ffeccc', { faces: 'fde', tapa: false });
  });
  solido(bw, 1.1, 0.62, bx, bz);
  // (a ponta direita do balcão fica livre: é onde se fala com o Chico)
  for (let i = 0; i < 3; i++) {
    const x = x0 + 1.0 + i * 1.15;
    poe(x, 0, bz + 0.72, 0, () => tamborete(m, 0.7, ['compensado', '#8a4a22'], '#3a3d44', 0.17));
    coluna(0.17, 0.7, x, bz + 0.72);
    seat(ctx, 'Banco do balcão', v(x, F + 0.72, bz + 0.72), Math.PI, () => [...(chico.aqui ? [{ label: 'Pedir alguma coisa', run: () => pedir() }] : []), ...comer()], 'Sentar', -0.7);
  }
  poe(x0 + 2.4, 0, zb + 0.4, 0, () => {
    const ys = [0.9, 1.35, 1.8, 2.25];
    estante(m, 4.2, 0.34, 2.65, ys, 'madeira', '#8a5230', { divisorias: 2 });
    ys.forEach((y, i) => [0, 1, 2].forEach((k) => enche(m, SORTIMENTO.bebidas, -2.05 + k * 1.4, -0.78 + k * 1.4, y + 0.026, 0.04, 91 + i * 5 + k, 0.08)));
    // embaixo, os engradados
    for (let i = 0; i < 6; i++) m.em(-1.75 + i * 0.7, 0, 0.02, 0, () => engradado(m, i % 2 ? '#b8483c' : '#c99a3a', true));
  });
  solido(4.2, 2.6, 0.36, x0 + 2.4, zb + 0.4);
  const cervejas = (t: Molde, xa: number, xb: number, y: number, z: number, i: number) =>
    enche(t, i === 3 ? SORTIMENTO.refris : [{ tipo: 'garrafa', ids: [4, 7, 12], w: 0.085, h: 0.29, d: 0.09, n: 8, cores: ['#6a3a12', '#7a4414', '#6a3a12'] }], xa, xb, y, z, 120 + i, 0.05);
  for (const x of [x1 - 1.55, x1 - 0.68]) {
    poe(x, 0, zb + 0.55, 0, () => geladeiraDeVidro(m, vidro, 0.8, 0.66, 1.95, cervejas));
    solido(0.8, 1.95, 0.66, x, zb + 0.55);
  }

  // ---------- mesas amarelas ----------
  const comer = (): Action[] => (ctx.openBag ? [{ label: 'Comer e beber da sacola', run: () => ctx.openBag!() }] : []);
  const casa: Casa = { raiz: ctx.b.scene, chao: F, area: [x0, zb, x1, -9.1], balcao: v(cx + 0.9, F, bz + 1.0), quem: 'Netinho', roupa: { stripe: '#1f7a3b' }, cadeiras: [] };
  const mesa = (x: number, z: number, cadeiras: [dx: number, dz: number, livre: boolean][], giro = 0.08) => {
    poe(x, 0, z, giro, () => mesaPlastica(m, '#f4c51f'));
    solido(0.72, 0.72, 0.72, x, z);
    for (const [dx, dz, livre] of cadeiras) {
      const yaw = Math.atan2(-dx, -dz);
      poe(x + dx, 0, z + dz, yaw + giro, () => cadeiraPlastica(m, '#f4c51f'));
      coluna(0.2, 0.44, x + dx, z + dz);
      if (!livre) continue;
      const pos = v(x + dx, F + 0.45, z + dz);
      const domino = x < cx && z < -12.5;
      if (!domino) casa.cadeiras.push({ pos, yaw, alto: F + 0.722, longe: 0.47 });
      seat(ctx, 'Cadeira do bar', pos, yaw, () => (domino ? [...jogar(), ...comer()] : [...(chico.aqui ? [{ label: 'Pedir alguma coisa', run: () => pedir() }] : []), ...comer()]), 'Sentar', -0.65);
    }
  };
  const [dxm, dzm] = [x0 + 1.75, -13.55];
  mesa(dxm, dzm, [[-0.66, 0, false], [0.66, 0, false], [0, 0.68, true], [0, -0.68, true]], 0);
  poe(dxm, 0.722, dzm, 0, () => {
    domino(m, 0);
    copo(m, -0.24, 0, 0.24, '#e0a83a');
    copo(m, 0.26, 0, -0.22, '#e0a83a');
    garrafa(m, 4, -0.26, 0, -0.26, 0.28, '#6a3a12', true);
  });
  mesa(x0 + 1.75, -10.9, [[-0.66, 0, true], [0.66, 0, true], [0, 0.68, true]]);
  poe(x0 + 1.75, 0.722, -10.9, 0, () => {
    garrafa(m, 7, 0.1, 0, 0.08, 0.28, '#6a3a12', true);
    copo(m, -0.1, 0, 0.12, '#e0a83a');
    prato(m, -0.05, 0, -0.14, [COMIDA.frita, COMIDA.vinagrete]);
  });
  mesa(x1 - 1.7, -13.6, [[-0.66, 0, true], [0.66, 0, true], [0, -0.68, true]], -0.06);
  poe(x1 - 1.7, 0.722, -13.6, 0, () => {
    m.mat('inox');
    m.miudo(0, 0.05, 0, [0, 1, 0], () => m.bloco([0.12, 0.09, 0.05], [0, 0, 0], '#c9ced2', { tapa: false }));
  });

  // turma do dominó
  const chair = F + 0.45;
  D.turma.forEach((nome, i) =>
    new Pessoa(ctx, s, {
      look: () => freguesLook({ nome, jeito: i ? 'rapaz' : 'senhor' }),
      pos: v(dxm + (i ? 0.62 : -0.62), chair, dzm),
      yaw: i ? -Math.PI / 2 : Math.PI / 2,
      jeito: 'domino',
    }),
  );
  const jogar = (): Action[] =>
    s.open
      ? [
          {
            label: 'Entrar no dominó',
            run: () =>
              void passaTempo(ctx, 'Batendo dominó...', 30, 18, () =>
                sorteia([
                  'Você bateu com a carroça de sena! A mesa tremeu.',
                  `${D.turma[0]} trancou o jogo e riu da sua cara.`,
                  `${D.turma[1]}: "Esse aí conta as pedras, não joga mais com nós não!"`,
                  'Perdeu de lavada, mas ganhou duas histórias novas.',
                ]),
              ),
          },
        ]
      : [];
  ctx.ix.add({ name: 'Mesa de dominó', pos: v(dxm + 0.2, F + 0.9, dzm + 0.55), radius: 1.3, actions: jogar });

  // ---------- churrasqueira, TV, som e paredes ----------
  poe(x1 - 0.62, 0, -10.4, -Math.PI / 2, () => churrasqueira(m));
  solido(0.44, 0.95, 1.0, x1 - 0.62, -10.4);
  const brasa = ctx.audio.loop('flame', v(x1 - 0.62, F + 0.9, -10.4), 0.1, 4);
  poe(x0 + 0.2, 2.15, -12.2, Math.PI / 2, () => {
    suporteDeTv(m);
    m.em(0, 0, 0.27, 0, () => tvLigada(m, TELA.futebol));
  });
  const tvSom = ctx.audio.loop('tv', v(x0 + 0.5, F + 2.3, -12.2), 0.08, 5);
  ctx.needs?.addSource('diversao', v(cx, F, -13), 5, 8, () => s.open);
  poe(x1 - 0.42, 2.35, -14.6, -Math.PI / 2, () => caixaDeSom(m, 0.36, 0.56, 0.32));
  const radio = ctx.audio.loop('radio', v(x1 - 0.5, F + 2.4, -14.6), 0.24, 10);
  let forro = true;
  let tocando = false;
  let aberto = false;
  ctx.ix.onUpdate(() => {
    if (s.open !== aberto) {
      aberto = s.open;
      ctx.audio.setOn(tvSom, aberto);
      ctx.audio.setOn(brasa, aberto);
    }
    if ((s.open && forro) !== tocando) ctx.audio.setOn(radio, (tocando = s.open && forro));
  });
  ctx.ix.add({
    name: 'Caixa de som',
    pos: v(x1 - 0.8, F + 1.2, -14.8),
    radius: 1.0,
    actions: () =>
      s.open
        ? [{ label: forro ? 'Pedir pra parar o forró' : 'Pedir um forró', run: () => ctx.hud.toast((forro = !forro) ? 'Chico: "Simbora! Aumenta que é forró!"' : 'Chico: "Tá, deixa eu ouvir o jogo então."') }]
        : [],
  });
  poe(x1 - 0.2, 1.75, -12.0, -Math.PI / 2, () => quadro(m, QUADRO.verdao, 0.75, 0.75));
  poe(x0 + 0.2, 1.75, -14.9, Math.PI / 2, () => quadro(m, QUADRO.forro, 0.55, 0.72));
  poe(x0 + 0.2, 1.8, -10.0, Math.PI / 2, () => quadro(m, QUADRO.cardapio, 0.55, 0.7));
  poe(x0 + 5.15, 2.05, zb + 0.2, 0, () => quadro(m, QUADRO.santo, 0.34, 0.44));
  poe(x0 + 5.15, 1.5, zb + 0.2, 0, () => quadro(m, QUADRO.alvara, 0.34, 0.28));
  for (let i = 0; i < 4; i++) poe(x1 - 0.45, i * 0.29, -15.4, Math.PI / 2 + (i % 2) * 0.07, () => engradado(m, i % 2 ? '#b8483c' : '#c99a3a', i === 3));
  solido(0.4, 1.16, 0.52, x1 - 0.45, -15.4);
  const fan = new CeilingFan(ctx, v(cx + 0.2, s.H - 0.4, -13.2), () => s.open);
  fanSwitch(ctx, v(x0 + 0.21, F + 1.6, -15.5), Math.PI / 2, [fan], () => s.open);

  // ---------- Chico ----------
  const chico = new Pessoa(ctx, s, {
    look: () => ({ skin: '#a06a44', hair: '#3a332c', belly: true, mustache: true, idosa: true, outfit: { name: D.dono, shirt: '#f2f2ee', stripe: '#1f7a3b', shorts: '#4a3a2c', cap: null, estampa: 'avental', sandal: '#3b2616' } }),
    pos: v(cx + 0.95, F, bz - 0.72),
    yaw: 0,
    jeito: 'atende',
  });
  const pedir = () =>
    ctx.panel.open({
      title: 'BAR DO CHICO',
      seller: D.dono,
      greeting: `${greeting(ctx.clock.hour)}, meu patrão! O caldo tá quente e a cerveja tá no ponto.`,
      placeId: 'bar',
      products: D.produtos,
      wallet: ctx.wallet,
      fiadoLimit: 0,
      names: Object.fromEntries(D.produtos.map((p) => [p.id, p.nome])),
      mesa: ctx.comer.mesa(casa, ctx.player.anchor?.kind === 'sit' && casa.cadeiras.some((c) => c.pos === ctx.player.anchor!.pos)),
      onBuy: (p) => ctx.audio.oneShot(p.id === 'caldo' || p.id === 'espetinho' ? 'click' : 'drink', chico.o.pos),
    });
  const papo = conversa(ctx, D.dono, D.falas);
  ctx.ix.add({
    name: D.dono,
    pos: v(cx + 0.95, F + 1.3, bz + 0.05),
    radius: 2.0,
    actions: () =>
      chico.aqui
        ? [
            { label: 'Pedir alguma coisa', run: pedir },
            { label: 'Conversar', run: papo },
          ]
        : [],
  });
  return s;
}
