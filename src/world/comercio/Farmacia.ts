import { greeting } from '../Bodega';
import { CeilingFan, Storefront, fanSwitch } from '../Storefront';
import { QUADRO, TELA, balcao, caixaRegistradora, estante, etiquetas, quadro } from '../dentro/moveis';
import { aparelhoDePressao, arCondicionado, balancaDeColuna, bebedouro, computador, cruz, gondola } from '../dentro/comercio';
import { cadeiraPlastica } from '../dentro/moveis';
import { mesinha } from '../dentro/casa';
import { SORTIMENTO, caixinha, enche } from '../dentro/produtos';
import { plaqueTexture } from '../textures';
import { Pessoa, freguesLook } from './gente';
import { conversa, monta, v, type LojaCtx } from './util';
import lojas from '../../data/lojas.json';

const D = lojas.farmacia;

/** Farmácia Popular: remédios e higiene no balcão, balança, pressão e água de graça. */
export function buildFarmacia(ctx: LojaCtx, cx: number): Storefront {
  const s = new Storefront(ctx, {
    id: 'farmacia',
    cx,
    w: 9,
    ext: '#efeadc',
    barra: '#1e7a3b',
    porta: [7.9, 2.65],
    sign: 'FARMÁCIA POPULAR',
    sub: '',
    signBg: '#1e7a3b',
    signFg: '#ffffff',
    owner: D.dono,
    piso: ['ceramica', '#f4f6f2'],
    paredes: [{ ate: 1.2, mat: 'azulejo', cor: '#ffffff' }, { ate: 1.32, mat: 'azulejo', cor: '#2f9a55' }, { mat: 'tinta', cor: '#f3f8f1' }],
    teto: ['forro', '#ffffff'],
    lampada: '#f4fbff',
    forca: 4.8,
  });
  const { x0, x1, zb, F } = s;
  const { m, poe, solido, coluna } = monta(ctx, s);

  // ---------- balcão e a parede de remédios ----------
  const bz = -15.9;
  const bw = x1 - x0 - 1.6;
  const bx = x0 + 0.2 + bw / 2;
  poe(bx, 0, bz, 0, () => {
    balcao(m, bw, 0.6, 1.05, ['compensado', '#f2f4f0'], ['liso', '#e2e8e4'], { friso: '#2f9a55' });
    m.mat('liso');
    m.bloco([bw, 0.12, 0.006], [0, 0.5, 0.303], '#2f9a55', { faces: 'f', tapa: false });
    m.em(-2.3, 1.05, -0.03, Math.PI, () => caixaRegistradora(m));
    m.em(1.6, 0, -0.08, Math.PI, () => computador(m, TELA.mesa, 1.05, null));
    for (let i = 0; i < 15; i++) caixinha(m, 16 + (i % 8), -1.4 + (i % 5) * 0.13, 1.05 + Math.floor(i / 5) * 0.086, 0.12 - Math.floor(i / 5) * 0.05, 0.12, 0.085, 0.07);
    // cestinha de vitamina
    m.mat('liso', 0, { brilho: 0.4 });
    m.cilindro(0.13, 0.16, 0.1, [0.25, 1.05, 0.06], '#e8821f', { lados: 12, tapa: false, corTampa: '#ffd27a' });
  });
  solido(bw, 1.07, 0.62, bx, bz);
  for (let k = 0; k < 3; k++) {
    const x = x0 + 1.65 + k * 2.86;
    poe(x, 0, zb + 0.38, 0, () => {
      const ys = [0.5, 0.86, 1.22, 1.58, 1.94];
      estante(m, 2.8, 0.32, 2.3, ys, 'compensado', '#f1f4ef', { divisorias: 2 });
      m.mat('compensado');
      for (let i = 0; i < 3; i++) m.bloco([0.88, 0.42, 0.016], [-0.93 + i * 0.93, 0.04, 0.165], '#e4ebe4', { faces: 'fcdeb', tapa: false });
      ys.forEach((y, i) => [0, 1, 2].forEach((j) => enche(m, SORTIMENTO.remedios, -1.35 + j * 0.93, -0.5 + j * 0.93, y + 0.026, 0.06, 301 + k * 31 + i * 7 + j, 0.08)));
    });
  }
  solido(8.6, 2.3, 0.34, cx, zb + 0.38);
  poe(cx, 2.86, zb + 0.2, 0, () => cruz(m, 0.24));
  ctx.b.plane(1.9, 0.42, [x0 + 1.9, F + 2.75, zb + 0.215], plaqueTexture(['MEDICAMENTOS'], '#1e7a3b', '#ffffff'));
  ctx.b.plane(1.9, 0.42, [x1 - 1.9, F + 2.75, zb + 0.215], plaqueTexture(['GENÉRICOS'], '#1e7a3b', '#ffffff'));

  // ---------- gôndola e prateleira de higiene ----------
  const ysG = [0.14, 0.52, 0.9, 1.24];
  const higiene = (w: number, sem: number) => {
    estante(m, w, 0.32, 1.42, ysG, 'liso', '#eef1ee', {});
    ysG.forEach((y, i) => {
      enche(m, SORTIMENTO.perfumaria, -w / 2 + 0.06, w / 2 - 0.06, y + 0.026, 0.05, sem + i * 3, 0.06);
      etiquetas(m, -w / 2 + 0.06, w / 2 - 0.06, y + 0.012, 0.153, 6);
    });
  };
  const [gx, gz] = [cx - 0.55, -12.8];
  poe(gx, 0, gz, Math.PI / 2, () => gondola(m, 2.5, 1.42, (l) => higiene(2.5, 401 + l * 17)));
  solido(0.68, 1.42, 2.5, gx, gz);
  poe(x0 + 0.38, 0, -12.4, Math.PI / 2, () => higiene(3.2, 451));
  solido(0.32, 1.42, 3.2, x0 + 0.38, -12.4);
  poe(x0 + 0.2, 1.65, -12.4, Math.PI / 2, () => quadro(m, QUADRO.saude, 0.9, 0.85));
  for (const [x, z] of [[gx + 0.95, gz], [x0 + 1.15, -12.4]]) {
    ctx.ix.add({ name: 'Prateleira de higiene', pos: v(x, F + 1, z), radius: 1.0, actions: () => (lucia.aqui ? [{ label: 'Pegar e pagar no balcão', run: () => abre() }] : []) });
  }

  // ---------- balança, pressão e bebedouro ----------
  poe(x1 - 0.55, 0, -10.6, -Math.PI / 2, () => balancaDeColuna(m));
  solido(0.3, 1.7, 0.44, x1 - 0.4, -10.6);
  ctx.ix.add({
    name: 'Balança',
    pos: v(x1 - 0.95, F + 1.2, -10.6),
    radius: 1.1,
    actions: () =>
      s.open
        ? [
            {
              label: 'Subir na balança',
              run: () => {
                const kg = 64 + Math.round(((ctx.needs?.fome ?? 60) - 50) / 12);
                ctx.audio.oneShot('bump', v(x1 - 0.6, F, -10.6));
                ctx.hud.toast(`O ponteiro balança e para em ${kg},${Math.floor(Math.random() * 10)} kg.`);
              },
            },
          ]
        : [],
  });
  const [px, pz] = [x1 - 0.6, -13.1];
  poe(px, 0, pz, -Math.PI / 2, () => {
    mesinha(m, 0.9, 0.5, 0.72, '#e8ece8');
    m.em(-0.12, 0.72, 0, 0, () => aparelhoDePressao(m));
  });
  solido(0.5, 0.74, 0.9, px, pz);
  poe(px - 0.1, 0, pz + 0.85, Math.PI, () => cadeiraPlastica(m, '#f4f6f2'));
  coluna(0.2, 0.44, px - 0.1, pz + 0.85);
  poe(px - 0.1, 0, pz - 0.85, 0, () => cadeiraPlastica(m, '#f4f6f2'));
  coluna(0.2, 0.44, px - 0.1, pz - 0.85);
  ctx.ix.add({
    name: 'Medir a pressão',
    pos: v(px - 0.5, F + 0.9, pz),
    radius: 1.1,
    actions: () =>
      lucia.aqui
        ? [
            {
              label: 'Medir a pressão (de graça)',
              run: () => {
                const n = ctx.needs;
                const alta = 12 + (n && n.energia < 30 ? 2 : 0) + (n && n.calor > 70 ? 1 : 0) - (n && n.sede < 25 ? 2 : 0);
                const fala = alta >= 14 ? 'Tá alta. Descansa um pouco e maneira no sal!' : alta <= 10 ? 'Tá baixa. Bebe água e toma um soro!' : 'Tá uma beleza, igual de menino!';
                ctx.clock.advance(5);
                ctx.hud.toast(`${D.dono}: "${alta} por ${alta >= 14 ? 9 : alta <= 10 ? 6 : 8}. ${fala}"`, 5);
              },
            },
          ]
        : [],
  });
  poe(x1 - 0.42, 0, -14.75, -Math.PI / 2, () => bebedouro(m));
  solido(0.34, 1.3, 0.34, x1 - 0.42, -14.75);
  ctx.ix.add({
    name: 'Bebedouro',
    pos: v(x1 - 0.85, F + 1, -14.75),
    radius: 0.9,
    actions: () =>
      s.open
        ? [
            {
              label: 'Beber água',
              run: () => {
                ctx.needs?.add('sede', 25);
                ctx.audio.oneShot('drink', v(x1 - 0.5, F + 1, -14.75));
                ctx.hud.toast('Água geladinha, de graça.', 2.5);
              },
            },
          ]
        : [],
  });
  poe(x1 - 0.2, 2.35, -12.2, -Math.PI / 2, () => arCondicionado(m));
  poe(x1 - 0.2, 1.55, -11.7, -Math.PI / 2, () => quadro(m, QUADRO.fumar, 0.36, 0.36));
  poe(x1 - 0.2, 1.6, -16.9, -Math.PI / 2, () => quadro(m, QUADRO.alvara, 0.42, 0.34));
  ctx.needs?.addSource('calor', v(cx, F, -13), 5.5, -20, () => s.open);
  const fan = new CeilingFan(ctx, v(cx + 1.4, s.H - 0.4, -13.6), () => s.open);
  fanSwitch(ctx, v(x0 + 0.21, F + 1.55, -14.7), Math.PI / 2, [fan], () => s.open);
  new Pessoa(ctx, s, {
    look: () => freguesLook({ nome: 'Seu Raimundo', jeito: 'senhor' }),
    pos: v(px - 0.1, F + 0.45, pz - 0.85),
    yaw: 0,
    jeito: 'sentado',
    quando: () => ctx.clock.hour < 11 || (ctx.clock.hour > 15 && ctx.clock.hour < 19),
  });

  // ---------- Dona Lúcia ----------
  const lucia = new Pessoa(ctx, s, {
    look: () => ({ skin: '#d9a37a', hair: '#3a2416', mulher: true, idosa: true, outfit: { name: D.dono, shirt: '#ffffff', stripe: '#2f9a55', shorts: '#2f4f86', cap: null, estampa: 'botoes', sandal: '#f4f1ea' } }),
    pos: v(cx - 0.5, F, bz - 0.75),
    yaw: 0,
    jeito: 'atende',
  });
  const abre = () =>
    ctx.panel.open({
      title: 'FARMÁCIA POPULAR',
      seller: D.dono,
      greeting: `${greeting(ctx.clock.hour)}! No que eu posso ajudar?`,
      placeId: 'farmacia',
      products: D.produtos,
      wallet: ctx.wallet,
      fiadoLimit: 0,
      names: Object.fromEntries(D.produtos.map((p) => [p.id, p.nome])),
      onBuy: () => ctx.audio.oneShot('click', lucia.o.pos),
    });
  const papo = conversa(ctx, D.dono, D.falas);
  ctx.ix.add({ name: D.dono, pos: v(cx - 0.5, F + 1.3, bz), radius: 2.0, actions: () => (lucia.aqui ? [{ label: 'Comprar', run: abre }, { label: 'Conversar', run: papo }] : []) });
  return s;
}
