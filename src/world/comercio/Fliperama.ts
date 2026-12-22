import { greeting } from '../Bodega';
import { CeilingFan, Storefront, fanSwitch } from '../Storefront';
import { PAINEL, QUADRO, TELA, caixaDeSom, lixeira, quadro, tamborete } from '../dentro/moveis';
import { alvo, fliperama, neon, portaTacos, radiola, recepcao, sinuca, totoTampo } from '../dentro/comercio';
import { SORTIMENTO, enche } from '../dentro/produtos';
import { brl } from '../../economy/Wallet';
import { inteiro, lista } from '../../core/Salvo';
import { Pessoa, freguesLook } from './gente';
import { conversa, monta, paga, passaTempo, sorteia, v, type LojaCtx } from './util';
import lojas from '../../data/lojas.json';

const D = lojas.fliperama;
/** Letreiro e tela de cada jogo. */
const CARA: [painel: number, tela: number, cor: string][] = [
  [PAINEL.luta, TELA.luta, '#8a1f1a'],
  [PAINEL.nave, TELA.nave, '#1b2f7a'],
  [PAINEL.corrida, TELA.corrida, '#c25a14'],
  [PAINEL.blocos, TELA.blocos, '#1a6a4a'],
];

/** Fliperama Turbo: quatro jogos com recorde, sinuca, totó e dardos. A ficha se compra no balcão. */
export function buildFliperama(ctx: LojaCtx, cx: number): Storefront {
  const s = new Storefront(ctx, {
    id: 'fliperama',
    cx,
    w: 9,
    ext: '#4a78b4',
    barra: '#1d2b4a',
    porta: [7.9, 2.65],
    sign: 'FLIPERAMA TURBO',
    sub: 'FICHAS • SINUCA',
    signBg: '#111111',
    signFg: '#ffd21f',
    owner: D.dono,
    piso: ['granilite', '#8d93ab'],
    paredes: [{ ate: 1.1, mat: 'tinta', cor: '#2a3a78' }, { ate: 1.22, mat: 'tinta', cor: '#ffb52a' }, { mat: 'tinta', cor: '#b9c2e2' }],
    teto: ['tinta', '#cdd3e6'],
    rodape: '#1a1e30',
    lampada: '#dfe6ff',
    forca: 3.4,
  });
  const { x0, x1, zb, F } = s;
  const { m, poe, solido, coluna } = monta(ctx, s);

  // ---------- máquinas ----------
  const jogadas = [0, 0, 0, 0];
  const melhor = [0, 0, 0, 0];
  ctx.salvo.parte('fliperama', {
    guarda: () => ({ jogadas, melhor }),
    volta: (d) => {
      for (let i = 0; i < 4; i++) {
        jogadas[i] = inteiro(lista(d.jogadas)[i], 0, 0, 1e6);
        melhor[i] = inteiro(lista(d.melhor)[i], 0, 0, 1e9);
      }
    },
  });
  const menino = new Pessoa(ctx, s, {
    look: () => freguesLook({ nome: 'Wellington', jeito: 'rapaz' }),
    pos: v(x0 + 1.36, F, -12.42),
    yaw: -Math.PI / 2,
    jeito: 'joga',
    quando: () => ctx.clock.hour >= 13 && ctx.clock.hour < 21,
  });
  const maquinas: [jogo: number, x: number, z: number, ry: number][] = [
    [0, x0 + 0.62, -11.4, Math.PI / 2],
    [1, x0 + 0.62, -12.42, Math.PI / 2],
    [2, x0 + 0.62, -13.44, Math.PI / 2],
    [3, x0 + 0.62, -14.46, Math.PI / 2],
    [0, x0 + 1.5, zb + 0.62, 0],
    [2, x0 + 2.55, zb + 0.62, 0],
    [1, x0 + 3.6, zb + 0.62, 0],
  ];
  maquinas.forEach(([jogo, x, z, ry], i) => {
    const [painel, tela, cor] = CARA[jogo];
    poe(x, 0, z, ry, () => fliperama(m, painel, tela, cor));
    solido(ry ? 0.8 : 0.68, 1.8, ry ? 0.68 : 0.8, x, z);
    const d = D.maquinas[jogo];
    const [fx, fz] = [Math.sin(ry), Math.cos(ry)];
    const pos = v(x + fx * 0.55, F + 1.1, z + fz * 0.55);
    ctx.ix.add({
      name: d.nome,
      pos,
      radius: 1.0,
      actions: () => {
        if (!s.open) return [];
        if (i === 1 && menino.modelo?.group.visible) return [{ label: 'Olhar o menino jogando', run: () => ctx.hud.toast(`Ele tá na fase ${2 + Math.floor(Math.random() * 7)} da ${d.nome} e nem pisca.`) }];
        return [
          {
            label: `Jogar ${d.nome} (1 ficha)`,
            run: () => {
              if (ctx.wallet.count('ficha') < 1) return ctx.hud.toast(`Sem ficha. Compre no balcão com o ${D.dono} (${brl(D.produtos[0].preco)} cada).`);
              const foi = passaTempo(ctx, `Jogando ${d.nome}...`, 10, 12, () => {
                const n = Math.min(60, jogadas[jogo]++);
                const pontos = Math.round((d.base * (0.6 + Math.random() * 1.2) * (1 + n * 0.12)) / 10) * 10;
                const bom = pontos > melhor[jogo];
                const antes = melhor[jogo];
                if (bom) melhor[jogo] = pontos;
                const txt = `${pontos.toLocaleString('pt-BR')} pontos`;
                if (pontos > d.recorde && antes <= d.recorde) {
                  ctx.wallet.addItem('refri_lata');
                  return `${txt}! VOCÊ BATEU O RECORDE DA MÁQUINA! ${D.dono} te deu um guaraná em lata.`;
                }
                if (bom && n > 0) return `${txt}: seu melhor até agora! O recorde da casa é ${d.recorde.toLocaleString('pt-BR')}, de ${d.dono}.`;
                return `Fim de jogo: ${txt}. ${n < 5 ? 'Você tá pegando o jeito.' : `Seu melhor: ${melhor[jogo].toLocaleString('pt-BR')}.`}`;
              });
              if (!foi) return;
              ctx.wallet.removeItem('ficha');
              ctx.player.facing = Math.atan2(-fx, -fz);
              ctx.audio.oneShot('bell', pos);
            },
          },
          {
            label: 'Ver os recordes',
            run: () => ctx.hud.toast(`${d.nome}: 1º ${d.dono} ${d.recorde.toLocaleString('pt-BR')}${melhor[jogo] ? ` • você ${melhor[jogo].toLocaleString('pt-BR')}` : ' • você ainda não jogou'}`, 5),
          },
        ];
      },
    });
  });
  for (const [x, z] of [[x0 + 1.5, -13.44], [x0 + 2.55, zb + 1.55]]) {
    poe(x, 0, z, 0, () => tamborete(m, 0.5, ['liso', '#c23a2c'], '#8f9599', 0.16));
    coluna(0.17, 0.5, x, z);
  }
  const som = ctx.audio.loop('fliper', v(x0 + 1.5, F + 1.2, -14.5), 0.14, 11);
  let ligado = false;
  ctx.ix.onUpdate(() => {
    if (s.open !== ligado) ctx.audio.setOn(som, (ligado = s.open));
  });
  ctx.needs?.addSource('diversao', v(cx, F, -14), 5.5, 4, () => s.open);

  // ---------- sinuca, totó e dardos ----------
  const [sx, sz] = [cx + 1.75, -15.1];
  poe(sx, 0, sz, Math.PI / 2, () => sinuca(m));
  solido(1.24, 0.84, 2.2, sx, sz);
  poe(x1 - 0.2, 0, -15.1, -Math.PI / 2, () => portaTacos(m));
  ctx.ix.add({
    name: 'Mesa de sinuca',
    pos: v(sx - 0.7, F + 0.95, sz),
    radius: 1.7,
    actions: () =>
      s.open
        ? [
            {
              label: `Jogar sinuca (${brl(D.sinuca)})`,
              run: () => {
                if (!paga(ctx, D.dono, D.sinuca)) return;
                passaTempo(ctx, 'Uma partida de sinuca...', 25, 15, () =>
                  sorteia([
                    `Você matou a sete no canto e ganhou do ${D.dono}!`,
                    `${D.dono} ganhou: "Treina mais, que a revanche tá de pé!"`,
                    'Bola branca na caçapa de novo... mas foi divertido.',
                    'Partida disputada até a última bola. Você ganhou no detalhe!',
                  ]),
                );
              },
            },
          ]
        : [],
  });
  const [tx, tz] = [cx - 1.0, -12.5];
  poe(tx, 0, tz, Math.PI / 2, () => totoTampo(m));
  solido(0.74, 0.92, 1.36, tx, tz);
  ctx.ix.add({
    name: 'Totó',
    pos: v(tx + 0.4, F + 1, tz),
    radius: 1.3,
    actions: () =>
      s.open
        ? [
            {
              label: 'Jogar totó (1 ficha)',
              run: () => {
                if (ctx.wallet.count('ficha') < 1) return ctx.hud.toast(`O totó também é de ficha. Compre com o ${D.dono}.`);
                if (passaTempo(ctx, 'Totó valendo!', 10, 10, () => sorteia(['Cinco a três pra você. Goleiro bom é de ferro!', 'Perdeu de cinco a quatro, no último gol.', 'Rolou um “não vale rodar!”, mas você ganhou.']))) ctx.wallet.removeItem('ficha');
              },
            },
          ]
        : [],
  });
  poe(x1 - 0.2, 1.72, -12.9, -Math.PI / 2, () => alvo(m));
  ctx.ix.add({
    name: 'Alvo de dardos',
    pos: v(x1 - 1.3, F + 1.2, -12.9),
    radius: 1.0,
    actions: () =>
      s.open
        ? [
            {
              label: 'Jogar dardos',
              run: () => {
                const p = [0, 0, 0].map(() => sorteia([1, 5, 7, 12, 14, 18, 20, 25, 50]));
                passaTempo(ctx, 'Três dardos...', 5, 5, () => `${p.join(' + ')} = ${p[0] + p[1] + p[2]} pontos.${Math.max(...p) === 50 ? ' Teve um na mosca!' : ''}`);
              },
            },
          ]
        : [],
  });

  // ---------- balcão das fichas ----------
  const [bx, bz] = [x1 - 1.35, -10.75];
  poe(bx, 0, bz, -Math.PI / 2, () => {
    recepcao(m, 1.9, '#28407e', '#d9b070');
    enche(m, SORTIMENTO.mercearia.slice(2), -0.85, 0.1, 1.116, 0.24, 5, 0.1);
    for (let i = 0; i < 7; i++) m.cilindro(0.018, 0.018, 0.02 + (i % 3) * 0.012, [0.3 + (i % 4) * 0.05, 1.115, 0.2 + Math.floor(i / 4) * 0.06], '#d8b23a', { lados: 8, tapa: false });
  });
  solido(0.62, 1.1, 1.9, bx - 0.02, bz);
  const naldo = new Pessoa(ctx, s, {
    look: () => ({ skin: '#b07a52', hair: '#1a1410', mustache: true, outfit: { name: D.dono, shirt: '#1d1d1f', stripe: '#ffd21f', shorts: '#3a3a3a', cap: '#c62828', estampa: 'faixa', sandal: '#1d1d1d' } }),
    pos: v(x1 - 0.68, F, bz),
    yaw: -Math.PI / 2,
    jeito: 'atende',
  });
  const papo = conversa(ctx, D.dono, D.falas);
  ctx.ix.add({
    name: `${D.dono} (fichas)`,
    pos: v(bx - 0.35, F + 1.2, bz),
    radius: 1.5,
    actions: () =>
      naldo.aqui
        ? [
            {
              label: 'Comprar fichas',
              run: () =>
                ctx.panel.open({
                  title: 'FLIPERAMA TURBO',
                  seller: D.dono,
                  greeting: `${greeting(ctx.clock.hour)}! Cada ficha é uma partida. Cinco saem por ${brl(D.produtos[1].preco)}.`,
                  placeId: 'fliperama',
                  products: D.produtos,
                  wallet: ctx.wallet,
                  fiadoLimit: 0,
                  names: { ficha: 'Ficha' },
                  onBuy: () => ctx.audio.oneShot('click', naldo.o.pos),
                }),
            },
            { label: 'Conversar', run: papo },
          ]
        : [],
  });

  // ---------- parede, radiola e enfeites ----------
  poe(x1 - 1.0, 0, zb + 0.47, 0, () => radiola(m));
  solido(0.82, 1.45, 0.5, x1 - 1.0, zb + 0.47);
  poe(x1 - 2.4, 1.35, zb + 0.2, 0, () => quadro(m, QUADRO.jogo, 0.75, 0.95));
  poe(x0 + 0.2, 2.15, -10.2, Math.PI / 2, () => quadro(m, QUADRO.lancamento, 0.6, 0.78));
  poe(x1 - 0.2, 2.2, -17.2, -Math.PI / 2, () => quadro(m, QUADRO.verdao, 0.7, 0.6));
  poe(x0 + 4.7, 0, zb + 0.45, 0, () => lixeira(m, '#1f5fa8', 0.18, 0.5));
  for (const x of [x0 + 0.5, x1 - 0.5]) poe(x, 2.55, zb + 0.4, x < cx ? 0.6 : -0.6, () => caixaDeSom(m, 0.34, 0.52, 0.3));
  const y = F + 2.62;
  neon(m, [x0 + 0.23, y, -18.6], [x0 + 0.23, y, -9.6], '#ff3fb0');
  neon(m, [x0 + 0.3, y, zb + 0.23], [x1 - 0.3, y, zb + 0.23], '#35d6ff');
  neon(m, [x1 - 0.23, y, -18.6], [x1 - 0.23, y, -9.6], '#ff3fb0');
  const fan = new CeilingFan(ctx, v(cx, s.H - 0.4, -13.6), () => s.open);
  fanSwitch(ctx, v(x1 - 0.21, F + 1.35, -9.75), -Math.PI / 2, [fan], () => s.open);
  return s;
}
