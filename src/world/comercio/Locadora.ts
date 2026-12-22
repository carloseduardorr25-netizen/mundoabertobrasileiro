import { greeting } from '../Bodega';
import { CeilingFan, Storefront, fanSwitch } from '../Storefront';
import { QUADRO, TELA, quadro } from '../dentro/moveis';
import { computador, estanteDeFitas, gondola, recepcao, suporteDeTv, tvLigada, videocassete } from '../dentro/comercio';
import { SORTIMENTO, capa, enche } from '../dentro/produtos';
import { brl } from '../../economy/Wallet';
import { FILMES, type Locacao } from '../../economy/Locacao';
import type { Action } from '../../interaction/Interaction';
import { plaqueTexture } from '../textures';
import { Pessoa, freguesLook } from './gente';
import { conversa, monta, paga, v, type LojaCtx } from './util';
import lojas from '../../data/lojas.json';

const D = lojas.locadora;

/** Locadora Estrela: aluga um filme por vez, para ver na TV de casa e devolver no prazo. */
export function buildLocadora(ctx: LojaCtx & { fita: Locacao }, cx: number): Storefront {
  const s = new Storefront(ctx, {
    id: 'locadora',
    cx,
    w: 9,
    ext: '#7f7cc0',
    barra: '#2f2c70',
    porta: [7.9, 2.65],
    sign: 'LOCADORA ESTRELA',
    sub: 'FITAS • DVD • LANÇAMENTOS',
    signBg: '#ffd400',
    signFg: '#1d1a6b',
    owner: D.dono,
    piso: ['granilite', '#b9b4cf'],
    paredes: [{ ate: 2.3, mat: 'tinta', cor: '#4a47a0' }, { ate: 2.38, mat: 'tinta', cor: '#ffd400' }, { mat: 'tinta', cor: '#e6e4f6' }],
    teto: ['forro', '#ffffff'],
    rodape: '#1d1a4b',
    lampada: '#f6f4ff',
    forca: 4.6,
  });
  const { x0, x1, zb, F } = s;
  const { m, poe, solido } = monta(ctx, s);
  const { fita } = ctx;

  // ---------- estantes ----------
  const placa = (texto: string, x: number, z: number, ry: number) =>
    ctx.b.plane(1.3, 0.3, [x, F + 2.2, z], plaqueTexture([texto], '#ffd400', '#1d1a6b'), undefined, ry);
  const madeira = '#d9c7a4';
  poe(x0 + 0.36, 0, -12.1, Math.PI / 2, () => estanteDeFitas(m, 3.7, 2.0, 1, madeira));
  poe(x0 + 0.36, 0, -16.1, Math.PI / 2, () => estanteDeFitas(m, 3.7, 2.0, 2, madeira));
  poe(x1 - 0.36, 0, -12.1, -Math.PI / 2, () => estanteDeFitas(m, 3.7, 2.0, 3, madeira));
  poe(x0 + 3.0, 0, zb + 0.36, 0, () => estanteDeFitas(m, 3.6, 2.0, 4, '#c23a2c'));
  solido(0.3, 2.0, 3.7, x0 + 0.36, -12.1);
  solido(0.3, 2.0, 3.7, x0 + 0.36, -16.1);
  solido(0.3, 2.0, 3.7, x1 - 0.36, -12.1);
  solido(3.6, 2.0, 0.3, x0 + 3.0, zb + 0.36);
  placa('AÇÃO', x0 + 0.53, -12.1, Math.PI / 2);
  placa('TERROR', x0 + 0.53, -16.1, Math.PI / 2);
  placa('COMÉDIA', x1 - 0.53, -12.1, -Math.PI / 2);
  placa('LANÇAMENTOS', x0 + 3.0, zb + 0.53, 0);
  const [gx, gz] = [cx - 0.7, -13.3];
  poe(gx, 0, gz, Math.PI / 2, () => gondola(m, 3.0, 1.35, (l) => estanteDeFitas(m, 3.0, 1.35, 7 + l, madeira)));
  solido(0.64, 1.38, 3.0, gx, gz);

  // ---------- balcão ----------
  const [bx, bz] = [x1 - 1.55, -16.2];
  poe(bx, 0, bz, 0, () => {
    recepcao(m, 2.6, '#2f2c70', '#ffd400');
    m.em(-0.55, 0, -0.04, Math.PI, () => computador(m, TELA.mesa, 0.77, null));
    m.em(0.55, 0.77, -0.02, 0, () => videocassete(m));
    // fitas devolvidas, de pé, e as balas do lado
    for (let i = 0; i < 9; i++) m.em(0.15 + i * 0.03, 1.115, 0.22, Math.PI / 2, () => capa(m, i * 5 + 3, 0, 0, 0, 0.12, 0.2));
    enche(m, SORTIMENTO.limpeza.slice(2).map((f) => ({ ...f, ids: [16, 17, 18, 19, 20, 21] })), -1.2, -0.3, 1.116, 0.24, 61, 0.05);
  });
  solido(2.6, 1.1, 0.6, bx, bz);
  poe(x1 - 1.55, 2.3, zb + 0.2, 0, () => {
    suporteDeTv(m);
    m.em(0, 0, 0.27, 0, () => tvLigada(m, TELA.novela));
  });
  const som = ctx.audio.loop('tv', v(x1 - 1.55, F + 2.4, zb + 0.5), 0.09, 6);
  let ligado = false;
  ctx.ix.onUpdate(() => {
    if (s.open !== ligado) ctx.audio.setOn(som, (ligado = s.open));
  });
  poe(x1 - 0.2, 1.25, -14.6, -Math.PI / 2, () => quadro(m, QUADRO.lancamento, 0.7, 0.95));
  poe(x1 - 2.65, 1.35, zb + 0.2, 0, () => quadro(m, QUADRO.verdao, 0.55, 0.55));
  poe(x1 - 0.55, 1.35, zb + 0.2, 0, () => quadro(m, QUADRO.alvara, 0.4, 0.32));
  ctx.b.plane(1.15, 0.52, [bx, F + 0.62, bz + 0.31], plaqueTexture(['REBOBINE A FITA', 'ANTES DE DEVOLVER'], '#ffffff', '#c62828'));
  const fan = new CeilingFan(ctx, v(cx + 0.9, s.H - 0.4, -13.8), () => s.open);
  fanSwitch(ctx, v(x1 - 0.21, F + 1.35, -15.4), -Math.PI / 2, [fan], () => s.open);

  // ---------- alugar e devolver ----------
  const cintia = new Pessoa(ctx, s, {
    look: () => ({ skin: '#c08a5e', hair: '#1a1410', mulher: true, solto: true, outfit: { name: D.dono, shirt: '#ffd400', stripe: '#1d1a6b', shorts: '#2f4f86', cap: null, estampa: 'faixa', sandal: '#1d1d1d' } }),
    pos: v(bx + 0.25, F, bz - 0.75),
    yaw: 0,
    jeito: 'atende',
  });
  const devolver = () => {
    const f = fita.filme;
    if (!f) return;
    const { dias, multa } = fita.atraso(ctx.clock.day);
    if (multa && !paga(ctx, D.dono, multa)) return;
    fita.devolve();
    ctx.audio.oneShot('click', cintia.o.pos);
    ctx.hud.toast(dias ? `${D.dono}: "Ó, atrasou ${dias} ${dias > 1 ? 'dias' : 'dia'}: ${brl(multa)} de multa. Agora tá certo!"` : `${D.dono}: "Rebobinado e no prazo. Cliente bom é assim!"`, 5);
  };
  const escolher = () => {
    if (fita.filme) {
      ctx.hud.toast(`${D.dono}: "Tu ainda tá com “${fita.filme.nome}”. Devolve primeiro, que é um por vez."`, 5);
      return;
    }
    ctx.panel.open({
      title: 'LOCADORA ESTRELA',
      seller: D.dono,
      greeting: `${greeting(ctx.clock.hour)}! Fica ${D.dias} dias contigo. Atrasou, é ${brl(D.multaPorDia)} por dia.`,
      placeId: 'locadora',
      products: FILMES,
      wallet: ctx.wallet,
      fiadoLimit: 0,
      names: {},
      servico: 'filme',
      rodape: 'Dá para ver o filme na TV de casa (com ela desligada, escolha “Ver o filme”).',
      onBuy: (p) => {
        const f = FILMES.find((q) => q.id === p.id)!;
        fita.aluga(f, ctx.clock.day);
        ctx.audio.oneShot('click', cintia.o.pos);
        ctx.hud.toast(`Você alugou “${f.nome}”. Veja na TV de casa e devolva até ${ctx.clock.dateOf(fita.ate)}.`, 6);
      },
    });
  };
  const papo = conversa(ctx, D.dono, D.falas);
  ctx.ix.add({
    name: D.dono,
    pos: v(bx, F + 1.3, bz + 0.35),
    radius: 1.9,
    actions: (): Action[] => {
      if (!cintia.aqui) return [];
      return [fita.filme ? { label: `Devolver “${fita.filme.nome}”`, run: devolver } : { label: 'Alugar um filme', run: escolher }, { label: 'Conversar', run: papo }];
    },
  });
  for (const [x, z] of [[x0 + 1.2, -12.1], [x0 + 1.2, -16.1], [x1 - 1.2, -12.1], [x0 + 3.0, zb + 1.2]]) {
    ctx.ix.add({ name: 'Prateleira de filmes', pos: v(x, F + 1.2, z), radius: 1.2, actions: () => (cintia.aqui ? [{ label: fita.filme ? 'Olhar as capas' : 'Escolher um filme', run: escolher }] : []) });
  }
  new Pessoa(ctx, s, {
    look: () => freguesLook({ nome: 'Leandro', jeito: 'rapaz' }),
    pos: v(gx - 0.75, F, -13.0),
    yaw: Math.PI / 2,
    jeito: 'olha',
    quando: () => ctx.clock.hour >= 16,
  });
  return s;
}
