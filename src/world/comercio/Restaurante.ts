import type * as THREE from 'three';
import { greeting } from '../Bodega';
import { CeilingFan, Storefront, fanSwitch } from '../Storefront';
import { COMIDA, PANO, QUADRO, balcao, cadeiraMadeira, caixaRegistradora, copo, geladeiraDeVidro, mesaMadeira, planta, prato, quadro } from '../dentro/moveis';
import { bufe, pilhaDePratos, suqueira, temperos } from '../dentro/comercio';
import { coifa, panela } from '../dentro/cozinha';
import { fogao } from '../dentro/casa';
import type { Molde } from '../dentro/molde';
import { SORTIMENTO, enche } from '../dentro/produtos';
import { seat } from '../../interaction/props';
import type { Action } from '../../interaction/Interaction';
import { brl } from '../../economy/Wallet';
import { Pessoa, freguesLook } from './gente';
import { conversa, monta, ocupado, paga, passaTempo, v, type LojaCtx } from './util';
import lojas from '../../data/lojas.json';

const D = lojas.restaurante;
type Prato = { id: string; nome: string; preco: number; fome: number; sede: number; diversao: number };

/** Restaurante Sabor: serve-se no bufê ou pede-se um prato no caixa, e come-se sentado à mesa. */
export function buildRestaurante(ctx: LojaCtx, cx: number): Storefront {
  const s = new Storefront(ctx, {
    id: 'restaurante',
    cx,
    w: 11,
    ext: '#e59a5e',
    barra: '#8a3f1c',
    andar: true,
    porta: [9.9, 2.65],
    sign: 'RESTAURANTE SABOR',
    sub: 'SELF-SERVICE • PF • BAIÃO DE DOIS',
    signBg: '#fff3d6',
    signFg: '#2f6a1f',
    owner: D.dono,
    piso: ['ceramica', '#dba981'],
    paredes: [{ ate: 1.2, mat: 'azulejo', cor: '#f8efdd' }, { ate: 1.32, mat: 'azulejo', cor: '#b5532a' }, { mat: 'tinta', cor: '#fce9c4' }],
    teto: ['forro', '#fffaf0'],
    lampada: '#fff0d6',
    forca: 4.0,
  });
  const { x0, x1, zb, F } = s;
  const { m, vidro, poe, solido, coluna } = monta(ctx, s);

  /** O prato servido que o jogador ainda não comeu. */
  let servido: Prato | null = null;
  const serve = (p: Prato) => {
    servido = p;
    ctx.hud.toast(`${p.nome} no prato! Agora escolha uma mesa e sente para comer.`, 5);
  };

  // ---------- bufê ----------
  const comidas = [COMIDA.salada, COMIDA.vinagrete, COMIDA.arroz, COMIDA.baiao, COMIDA.feijao, COMIDA.macarrao, COMIDA.farofa, COMIDA.carne, COMIDA.frango, COMIDA.peixe];
  const [ux, uz] = [x0 + 2.75, -15.6];
  poe(ux, 0, uz, 0, () => {
    bufe(m, vidro, comidas, '#8a4a22');
  });
  solido(comidas.length * 0.42 + 0.16, 0.9, 0.72, ux, uz);
  // mesinha com os pratos e talheres na ponta
  poe(ux + 2.55, 0, uz, 0, () => {
    m.mat('madeira', 0, { gira: true });
    m.bloco([0.6, 0.86, 0.6], [0, 0, 0], '#8a4a22');
    m.mat('inox');
    m.bloco([0.62, 0.02, 0.62], [0, 0.86, 0], '#dfe3e6', { tapa: false });
    pilhaDePratos(m, -0.12, 0.88, -0.1, 16);
    pilhaDePratos(m, 0.14, 0.88, 0.02, 9);
    m.mat('inox');
    m.cilindro(0.05, 0.055, 0.13, [-0.16, 0.88, 0.19], '#c9ced2', { lados: 8, tapa: false });
    m.miudo(-0.16, 1.05, 0.19, [0, 1, 0], () => {
      for (let i = 0; i < 7; i++) m.cano([[-0.16, 0.95, 0.19], [-0.16 + Math.sin(i * 2.1) * 0.035, 1.08 + (i % 2) * 0.02, 0.19 + Math.cos(i * 2.1) * 0.035]], 0.006, '#dfe3e6', 3);
    });
  });
  solido(0.6, 0.88, 0.6, ux + 2.55, uz);
  const self = D.selfservice as Prato;
  ctx.ix.add({
    name: 'Bufê self-service',
    pos: v(ux + 0.6, F + 1.1, uz + 0.55),
    radius: 2.1,
    actions: () => {
      if (!raimunda.aqui || ocupado()) return [];
      if (servido) return [{ label: 'Já está servido: sente numa mesa', run: () => ctx.hud.toast('Puxe uma cadeira e bom apetite!') }];
      return [
        {
          label: `Se servir à vontade (${brl(self.preco)})`,
          run: () => {
            if (!paga(ctx, D.dono, self.preco)) return;
            ctx.audio.oneShot('click', v(ux, F + 1, uz));
            serve({ ...self, nome: 'Baião, carne, salada e farofa' });
          },
        },
      ];
    },
  });

  // ---------- cozinha à vista ----------
  poe(x0 + 1.2, 0, zb + 0.55, 0, () => {
    fogao(m);
    panela(m, 0.13, 0.9, 0.08, 0.12, 0.16);
  });
  poe(x0 + 2.0, 0, zb + 0.55, 0, () => fogao(m));
  poe(x0 + 1.6, 0, zb + 0.6, 0, () => coifa(m, 1.7, 0.7, s.H - F));
  solido(1.5, 0.95, 0.7, x0 + 1.6, zb + 0.55);
  poe(x0 + 4.2, 0, zb + 0.52, 0, () => {
    balcao(m, 2.9, 0.6, 0.92, ['azulejo', '#f4f1ea'], ['inox', '#dfe3e6']);
    [0.2, 0.16, 0.18, 0.14].forEach((r, i) => panela(m, -1.1 + i * 0.48, 0.92, -0.02, r, r * 1.1, i % 2 ? '#cfd4d8' : '#b9bfc4', i !== 2));
    m.mat('comida', COMIDA.salada);
    m.miudo(1.0, 0.98, 0, [0, 1, 0], () => m.fofo([0.4, 0.09, 0.3], [1.05, 0.92, 0], '#ffffff', { m: 3, tapa: false }));
  });
  solido(2.9, 0.94, 0.62, x0 + 4.2, zb + 0.52);
  poe(x0 + 4.2, 1.75, zb + 0.36, 0, () => {
    m.mat('inox');
    m.bloco([2.9, 0.025, 0.3], [0, 0, 0], '#c9ced2', { faces: 'fdecb' });
    enche(m, SORTIMENTO.graos, -1.4, 0.1, 0.026, 0.02, 501, 0.08);
    for (let i = 0; i < 4; i++) panela(m, 0.35 + i * 0.3, 0.025, 0, 0.12 - i * 0.012, 0.13, '#d5dade', i % 2 === 0);
  });

  // ---------- caixa, sucos e geladeira ----------
  const [kx, kz] = [x1 - 2.2, -16.3];
  poe(kx, 0, kz, 0, () => {
    balcao(m, 2.9, 0.6, 1.05, ['madeira', '#9a5a2e'], ['granito', '#e6ddcb'], { almofadas: true });
    m.em(-0.9, 1.05, -0.04, Math.PI, () => caixaRegistradora(m));
    m.miudo(0.1, 1.1, 0.1, [0, 1, 0], () => {
      m.mat('palha');
      m.cilindro(0.1, 0.12, 0.05, [0.1, 1.05, 0.12], '#d9b87a', { lados: 10, tapa: false, corTampa: '#f2c62a' });
    });
  });
  m.em(kx + 0.75, F + 1.05, kz - 0.02, 0, () => vidro.em(kx + 0.75, F + 1.05, kz - 0.02, 0, () => suqueira(m, vidro, ['#f2a62a', '#d8416a', '#e8e0a8'])));
  solido(2.9, 1.07, 0.62, kx, kz);
  const bebidas = (t: Molde, xa: number, xb: number, y: number, z: number, i: number) => enche(t, SORTIMENTO.refris, xa, xb, y, z, 520 + i, 0.05);
  poe(x1 - 0.55, 0, -14.4, -Math.PI / 2, () => geladeiraDeVidro(m, vidro, 0.8, 0.66, 1.95, bebidas));
  solido(0.66, 1.95, 0.8, x1 - 0.55, -14.4);

  // ---------- mesas ----------
  const pratoNaMesa = s.sala.movel([cx, F + 0.77, -12], (t) => prato(t, 0, 0, 0, [COMIDA.baiao, COMIDA.carne, COMIDA.salada, COMIDA.farofa], 0.125));
  pratoNaMesa.visible = false;
  ctx.b.scene.add(pratoNaMesa);
  const assentos: { pos: THREE.Vector3; yaw: number }[] = [];
  const comer = (): Action[] => {
    if (!servido || ocupado()) return ctx.openBag && !ocupado() ? [{ label: 'Comer da sacola', run: () => ctx.openBag!() }] : [];
    const p = servido;
    return [
      {
        label: `Comer: ${p.nome}`,
        run: () =>
          void passaTempo(ctx, 'Comendo sem pressa...', 25, p.diversao, () => {
            servido = null;
            ctx.needs?.add('fome', p.fome);
            ctx.needs?.add('sede', p.sede);
            return 'Que comida boa! Bateu até aquele sono de depois do almoço.';
          }),
      },
    ];
  };
  const mesa = (x: number, z: number, pano: number, ocupada: boolean) => {
    poe(x, 0, z, 0, () => {
      mesaMadeira(m, 0.92, 0.92, 0.75, '#7a4a28', pano);
      if (!ocupada) temperos(m, 0.758);
      else {
        prato(m, -0.24, 0.758, 0, [COMIDA.arroz, COMIDA.feijao, COMIDA.frango]);
        prato(m, 0.24, 0.758, 0, [COMIDA.baiao, COMIDA.carne, COMIDA.salada]);
        copo(m, -0.12, 0.758, -0.24, '#f2a62a');
        copo(m, 0.14, 0.758, 0.24, '#8a4a22');
      }
    });
    solido(0.92, 0.76, 0.92, x, z);
    for (const [dx, dz] of [[-0.72, 0], [0.72, 0], [0, 0.74], [0, -0.74]]) {
      if (ocupada && dz) continue;
      const yaw = Math.atan2(-dx, -dz);
      poe(x + dx, 0, z + dz, yaw, () => cadeiraMadeira(m, '#8a5230'));
      coluna(0.2, 0.45, x + dx, z + dz);
      if (ocupada) continue;
      const pos = v(x + dx, F + 0.47, z + dz);
      assentos.push({ pos, yaw });
      seat(ctx, 'Cadeira do restaurante', pos, yaw, comer, 'Sentar à mesa', -0.68);
    }
  };
  mesa(x0 + 2.0, -11.0, PANO.xadrez, false);
  mesa(cx, -11.6, PANO.azul, false);
  mesa(x1 - 2.0, -11.0, PANO.frutas, true);
  mesa(x0 + 2.0, -13.6, PANO.frutas, false);
  mesa(cx + 0.4, -14.0, PANO.xadrez, false);
  for (const [i, nome, jeito] of [[-1, 'Valdir', 'senhor'], [1, 'Socorrinha', 'moça']] as [number, string, string][]) {
    new Pessoa(ctx, s, {
      look: () => freguesLook({ nome, jeito }),
      pos: v(x1 - 2.0 + i * 0.68, F + 0.46, -11.0),
      yaw: i < 0 ? Math.PI / 2 : -Math.PI / 2,
      jeito: 'come',
    });
  }
  ctx.ix.onUpdate(() => {
    const a = ctx.player.anchor;
    const onde = servido && a ? assentos.find((q) => q.pos === a.pos) : undefined;
    pratoNaMesa.visible = !!onde;
    if (onde) pratoNaMesa.position.set(onde.pos.x + Math.sin(onde.yaw) * 0.5, F + 0.758, onde.pos.z + Math.cos(onde.yaw) * 0.5);
  });

  // ---------- paredes e enfeites ----------
  poe(x1 - 0.2, 1.5, -12.3, -Math.PI / 2, () => quadro(m, QUADRO.cardapio, 1.0, 1.15));
  poe(x0 + 0.2, 1.6, -11.0, Math.PI / 2, () => quadro(m, QUADRO.jangada, 0.95, 0.72));
  poe(x0 + 0.2, 1.65, -13.6, Math.PI / 2, () => quadro(m, QUADRO.familia, 0.55, 0.55));
  poe(kx - 0.4, 1.75, zb + 0.2, 0, () => quadro(m, QUADRO.santo, 0.42, 0.54));
  poe(kx + 0.5, 1.8, zb + 0.2, 0, () => quadro(m, QUADRO.alvara, 0.42, 0.34));
  poe(kx + 1.4, 1.75, zb + 0.2, 0, () => quadro(m, QUADRO.calendario, 0.44, 0.58));
  for (const [x, z] of [[x0 + 0.55, -9.75], [x1 - 0.55, -9.75], [x1 - 0.5, -15.5]]) poe(x, 0, z, x, () => planta(m, 0.95));
  const fans = [new CeilingFan(ctx, v(cx - 1.5, s.H - 0.4, -12.6), () => s.open), new CeilingFan(ctx, v(cx + 2.4, s.H - 0.4, -12.6), () => s.open)];
  fanSwitch(ctx, v(x1 - 0.21, F + 1.55, -13.5), -Math.PI / 2, fans, () => s.open);
  ctx.needs?.addSource('diversao', v(cx, F, -13), 6, 3, () => s.open);

  // ---------- Dona Raimunda ----------
  const raimunda = new Pessoa(ctx, s, {
    look: () => ({ skin: '#8a5a3b', hair: '#4a4642', belly: true, mulher: true, idosa: true, outfit: { name: D.dono, shirt: '#f7f7f2', stripe: '#b5532a', shorts: '#b5532a', cap: '#ffffff', touca: true, saia: true, estampa: 'avental', sandal: '#3b2616' } }),
    pos: v(kx, F, kz - 0.75),
    yaw: 0,
    jeito: 'atende',
  });
  const nomes = Object.fromEntries(D.bebidas.map((p) => [p.id, p.nome]));
  const pedir = () =>
    ctx.panel.open({
      title: 'RESTAURANTE SABOR',
      seller: D.dono,
      greeting: servido ? 'Teu prato já tá servido, meu filho. Senta que esfria!' : `${greeting(ctx.clock.hour)}! O prato sai na hora. Vai querer qual?`,
      placeId: 'restaurante',
      products: servido ? [] : D.pratos,
      wallet: ctx.wallet,
      fiadoLimit: 0,
      names: {},
      servico: 'prato',
      rodape: 'O prato é servido na mesa. Bebida para levar: escolha “Comprar bebida” na geladeira.',
      onBuy: (p) => serve(D.pratos.find((q) => q.id === p.id) as Prato),
    });
  const papo = conversa(ctx, D.dono, D.falas);
  ctx.ix.add({ name: D.dono, pos: v(kx, F + 1.3, kz + 0.1), radius: 1.9, actions: () => (raimunda.aqui ? [{ label: 'Pedir um prato', run: pedir }, { label: 'Conversar', run: papo }] : []) });
  ctx.ix.add({
    name: 'Geladeira de bebidas',
    pos: v(x1 - 1.05, F + 1.1, -14.4),
    radius: 1.1,
    actions: () =>
      raimunda.aqui
        ? [
            {
              label: 'Comprar bebida',
              run: () =>
                ctx.panel.open({
                  title: 'BEBIDAS',
                  seller: D.dono,
                  greeting: 'O suco é da fruta, viu? Pode pegar.',
                  placeId: 'restaurante',
                  products: D.bebidas,
                  wallet: ctx.wallet,
                  fiadoLimit: 0,
                  names: nomes,
                  onBuy: () => ctx.audio.oneShot('drink', v(x1 - 1.05, F + 1.1, -14.4)),
                }),
            },
          ]
        : [],
  });
  return s;
}
