import { greeting } from '../Bodega';
import { CeilingFan, Storefront, fanSwitch } from '../Storefront';
import { QUADRO, TELA, cadeiraPlastica, estante, planta, quadro } from '../dentro/moveis';
import { cadeiraDeSalao, lavaCabelo, mesaDeUnha, penteadeira, revistas, secadorDePe, suporteDeTv, tvLigada } from '../dentro/comercio';
import { mesinha, sofa } from '../dentro/casa';
import { SORTIMENTO, enche } from '../dentro/produtos';
import { seat } from '../../interaction/props';
import { inteiro } from '../../core/Salvo';
import { Pessoa, freguesLook } from './gente';
import { conversa, monta, passaTempo, v, type LojaCtx } from './util';
import lojas from '../../data/lojas.json';

const D = lojas.salao;
/** Cor do cabelo que cada tintura deixa. */
const TINTA: Record<string, string> = { preto: '#0d0a09', castanho: '#4a2a17', ruivo: '#6e2414', loiro: '#cfa352' };
const NATURAL = '#1f140c';
const CORES = [NATURAL, ...Object.values(TINTA)];

/** O serviço do salão escolhido no painel: o tempo passa e o jeito novo aparece. */
export function fazCabelo(ctx: LojaCtx, dono: string, id: string, nome: string): void {
  const { look } = ctx.player;
  const antes = look.aparencia;
  const [texto, minutos]: [string, number] = id === 'lavar' ? ['Lavando o cabelo...', 15] : id === 'bigode' || id === 'barba' ? ['Navalha na régua...', 15] : TINTA[id] || id === 'luzes' ? ['Pintando o cabelo...', 80] : ['Cortando o cabelo...', 30];
  passaTempo(ctx, texto, minutos, id === 'lavar' ? 3 : 10, () => {
    if (id === 'lavar') {
      ctx.needs?.add('higiene', 25);
      return `${dono}: "Cheiroso e fresquinho!"`;
    }
    if (id === 'bigode') look.mudaAparencia({ mustache: true });
    else if (id === 'barba') look.mudaAparencia({ mustache: false });
    else if (id === 'raspado') look.mudaAparencia({ corte: 'raspado', semBone: true });
    else if (id === 'social') look.mudaAparencia({ corte: undefined, semBone: true });
    else if (id === 'luzes') look.mudaAparencia({ corte: 'luzes', semBone: true });
    else look.mudaAparencia({ hair: TINTA[id] ?? antes.hair, corte: antes.corte === 'luzes' ? undefined : antes.corte, semBone: true });
    ctx.needs?.add('higiene', 6);
    return `${dono}: "Prontinho! ${nome}: ficou um arraso, viu?"`;
  });
}

/** Salão da Netinha: corte, tintura, bigode e barba. O jeito novo fica salvo. */
export function buildSalao(ctx: LojaCtx, cx: number): Storefront {
  const s = new Storefront(ctx, {
    id: 'salao',
    cx,
    w: 8,
    ext: '#e3adc6',
    barra: '#a24a78',
    porta: [6.9, 2.65],
    sign: 'SALÃO DA NETINHA',
    sub: 'CORTE • ESCOVA • LUZES',
    signBg: '#ffffff',
    signFg: '#c2185b',
    owner: D.dono,
    piso: ['ceramica', '#f2e4e6'],
    paredes: [{ ate: 0.95, mat: 'tinta', cor: '#d9739f' }, { ate: 1.01, mat: 'tinta', cor: '#ffffff' }, { mat: 'tinta', cor: '#fbe3ea' }],
    teto: ['forro', '#ffffff'],
    rodape: '#8a3f64',
    lampada: '#fff4ec',
    forca: 4.6,
  });
  const { x0, x1, zb, F } = s;
  const { m, poe, solido, coluna } = monta(ctx, s);

  ctx.salvo.parte('cabelo', {
    guarda: () => {
      const a = ctx.player.look.aparencia;
      return { cor: Math.max(0, CORES.indexOf(a.hair)), corte: a.corte ?? null, bigode: !!a.mustache, semBone: !!a.semBone };
    },
    volta: (d) =>
      ctx.player.look.mudaAparencia({
        hair: CORES[inteiro(d.cor, 0, 0, CORES.length - 1)],
        corte: d.corte === 'raspado' || d.corte === 'luzes' ? d.corte : undefined,
        mustache: d.bigode === true,
        semBone: d.semBone === true,
      }),
  }, { importante: true });

  // ---------- espelhos e cadeiras ----------
  const vagas: [x: number, z: number][] = [];
  for (let i = 0; i < 3; i++) {
    const z = -11.5 - i * 1.7;
    poe(x0 + 0.2, 0, z, Math.PI / 2, () => penteadeira(m, 1.36, '#f3ede4'));
    solido(0.36, 0.86, 1.36, x0 + 0.38, z);
    const x = x0 + 1.45;
    poe(x, 0, z, -Math.PI / 2 + 0.12 * (i - 1), () => cadeiraDeSalao(m, '#1f1f24'));
    coluna(0.28, 0.5, x, z);
    vagas.push([x, z]);
    seat(ctx, 'Cadeira do salão', v(x, F + 0.52, z), -Math.PI / 2, () => (netinha.aqui ? [{ label: 'Pedir um serviço', run: () => abre() }] : []), 'Sentar', -0.75);
  }

  // ---------- lavatórios, secador, unha e espera ----------
  for (const x of [x0 + 1.0, x0 + 2.15]) {
    poe(x, 0, zb + 1.15, 0, () => lavaCabelo(m, '#c2185b'));
    solido(0.7, 0.45, 1.5, x, zb + 1.0);
  }
  poe(x0 + 1.6, 1.5, zb + 0.36, 0, () => {
    const ys = [0, 0.38];
    estante(m, 2.4, 0.28, 0.75, ys, 'compensado', '#f1e2d2');
    ys.forEach((y, i) => enche(m, SORTIMENTO.perfumaria.slice(0, 1), -1.14, 1.14, y + 0.026, 0.03, 201 + i, 0.05));
  });
  poe(x1 - 0.75, 0, -15.0, -Math.PI / 2, () => {
    cadeiraPlastica(m, '#f4f1ea');
    m.em(0, 0, -0.52, 0, () => secadorDePe(m, '#e8b8cc'));
  });
  coluna(0.24, 1.3, x1 - 0.5, -15.0);
  new Pessoa(ctx, s, {
    look: () => freguesLook({ nome: 'Dona Creuza', jeito: 'senhora' }),
    pos: v(x1 - 0.78, F + 0.45, -15.0),
    yaw: -Math.PI / 2,
    jeito: 'sentado',
    quando: () => ctx.clock.hour < 17.5,
  });
  const [ux, uz] = [cx + 1.0, zb + 1.1];
  poe(ux, 0, uz, 0, () => mesaDeUnha(m, '#f3ede4'));
  solido(0.8, 0.73, 0.42, ux, uz);
  poe(ux, 0, uz + 0.6, Math.PI, () => cadeiraPlastica(m, '#e85a9a'));
  poe(ux, 0, uz - 0.6, 0, () => cadeiraPlastica(m, '#e85a9a'));
  coluna(0.2, 0.44, ux, uz + 0.6);
  coluna(0.2, 0.44, ux, uz - 0.6);
  seat(ctx, 'Cadeira da manicure', v(ux, F + 0.45, uz + 0.6), Math.PI, () => [], 'Sentar', -0.65);
  poe(x1 - 0.72, 0, -12.1, -Math.PI / 2, () => sofa(m, 1.9, 0.82));
  solido(0.82, 0.45, 1.9, x1 - 0.72, -12.1);
  seat(ctx, 'Sofá de espera', v(x1 - 0.72, F + 0.46, -11.7), -Math.PI / 2, () => ler(), 'Sentar', 0.75);
  poe(x1 - 1.75, 0, -12.1, Math.PI / 2, () => {
    mesinha(m, 0.8, 0.42, 0.4, '#8a5230');
    m.em(-0.15, 0.4, 0, 0, () => revistas(m, 5, 1));
    m.em(0.2, 0.4, 0.02, 0.6, () => revistas(m, 3, 4));
  });
  solido(0.42, 0.42, 0.8, x1 - 1.75, -12.1);
  const ler = () => [
    {
      label: 'Folhear uma revista',
      run: () => void passaTempo(ctx, 'Lendo revista de novela...', 15, 7, () => 'Você descobriu quem matou o Barão antes de todo mundo.'),
    },
  ];
  ctx.ix.add({ name: 'Revistas', pos: v(x1 - 1.75, F + 0.7, -12.1), radius: 1.0, actions: () => (s.open ? ler() : []) });

  // carrinho dos rolos e escovas, e o cabelo cortado no chão
  const [cxr, czr] = [x0 + 2.25, -12.35];
  poe(cxr, 0, czr, 0.35, () => {
    m.mat('liso', 0, { brilho: 0.3 });
    for (const [dx, dz] of [[-0.17, -0.13], [0.17, -0.13], [-0.17, 0.13], [0.17, 0.13]]) {
      m.bloco([0.018, 0.74, 0.018], [dx, 0.05, dz], '#e9e4ec', { faces: 'ftde', tapa: false });
      m.cilindro(0.025, 0.025, 0.05, [dx, 0, dz], '#2a2a2e', { lados: 6, tapa: false });
    }
    ['#f06aa8', '#f6f1f4', '#f06aa8'].forEach((c, i) => m.bloco([0.38, 0.09, 0.3], [0, 0.14 + i * 0.29, 0], c, { faces: 'fdetcb' }));
    m.miudo(0, 0.86, 0, [0, 1, 0], () => {
      ['#e8416a', '#3f8fd8', '#f2c62a', '#59b86a', '#8a5ac8'].forEach((c, i) => m.cilindro(0.022, 0.022, 0.07, [-0.13 + i * 0.062, 0.812, -0.06], c, { lados: 7, tapa: false }));
      m.em(-0.02, 0.812, 0.07, 0.3, () => m.bloco([0.2, 0.012, 0.035], [0, 0, 0], '#1f1f24', { tapa: false }));
      m.cilindro(0.028, 0.03, 0.17, [0.13, 0.812, 0.07], '#d8dfe4', { lados: 8, tapa: false });
    });
  });
  coluna(0.2, 0.8, cxr, czr);
  m.soPerto(() => {
    m.mat('liso');
    for (const [x, z] of vagas) {
      for (let i = 0; i < 16; i++) {
        const a = i * 2.4;
        const r = 0.34 + ((i * 7) % 9) * 0.045;
        m.em(x + Math.cos(a) * r, F + 0.004, z + Math.sin(a) * r * 0.9, a, () => m.quad([-0.04, 0, 0.008], [0.04, 0, 0.004], [0.036, 0, -0.008], [-0.034, 0, -0.004], '#241811'));
      }
    }
  });
  poe(x1 - 0.2, 2.2, -13.6, -Math.PI / 2, () => {
    suporteDeTv(m);
    m.em(0, 0, 0.27, 0, () => tvLigada(m, TELA.novela));
  });
  const tv = ctx.audio.loop('tv', v(x1 - 0.5, F + 2.3, -13.6), 0.07, 5);
  let ligada = false;
  ctx.ix.onUpdate(() => {
    if (s.open !== ligada) ctx.audio.setOn(tv, (ligada = s.open));
  });

  // ---------- paredes ----------
  poe(x1 - 0.2, 1.45, -12.1, -Math.PI / 2, () => quadro(m, QUADRO.cortes, 1.0, 0.95));
  poe(x1 - 0.2, 1.4, -13.55, -Math.PI / 2, () => quadro(m, QUADRO.precos, 0.55, 0.7));
  poe(x1 - 0.2, 1.75, -16.4, -Math.PI / 2, () => quadro(m, QUADRO.calendario, 0.44, 0.58));
  poe(cx + 1.0, 1.55, zb + 0.2, 0, () => quadro(m, QUADRO.santo, 0.4, 0.52));
  poe(cx + 2.1, 2.0, zb + 0.2, 0, () => {
    m.mat('quadros', QUADRO.relogio);
    m.disco2(0.16, [0, 0, 0.02], '#ffffff', 20);
  });
  poe(x1 - 0.5, 0, -10.4, 0.5, () => planta(m, 0.9));
  poe(x1 - 0.55, 0, zb + 0.6, 0.2, () => planta(m, 0.7));
  const fan = new CeilingFan(ctx, v(cx + 0.2, s.H - 0.4, -13.4), () => s.open);
  fanSwitch(ctx, v(x0 + 0.21, F + 1.4, -16.4), Math.PI / 2, [fan], () => s.open);

  // ---------- Netinha ----------
  const netinha = new Pessoa(ctx, s, {
    look: () => ({ skin: '#b07a52', hair: '#7a3a1c', mulher: true, solto: true, outfit: { name: D.dono, shirt: '#c2185b', stripe: '#ffffff', shorts: '#2f4f86', cap: null, estampa: 'faixa', sandal: '#f4f1ea' } }),
    pos: v(x0 + 2.35, F, -14.1),
    yaw: 0.9,
    jeito: 'atende',
  });
  const faz = (id: string, nome: string) => fazCabelo(ctx, D.dono, id, nome);
  const abre = () =>
    ctx.panel.open({
      title: 'SALÃO DA NETINHA',
      seller: D.dono,
      greeting: `${greeting(ctx.clock.hour)}, meu bem! Senta aqui. Vai ser o quê hoje?`,
      placeId: 'salao',
      products: D.produtos,
      wallet: ctx.wallet,
      fiadoLimit: 0,
      names: {},
      servico: 'corte',
      rodape: 'O corte novo aparece sem o boné. Trocar de roupa em casa põe o boné de volta.',
      onBuy: (p) => faz(p.id, p.nome),
    });
  const papo = conversa(ctx, D.dono, D.falas);
  ctx.ix.add({
    name: D.dono,
    pos: v(x0 + 2.35, F + 1.3, -14.1),
    radius: 1.9,
    actions: () => (netinha.aqui ? [{ label: 'Pedir um serviço', run: abre }, { label: 'Conversar', run: papo }] : []),
  });
  return s;
}
