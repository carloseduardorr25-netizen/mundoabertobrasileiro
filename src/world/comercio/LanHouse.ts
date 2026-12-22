import { greeting } from '../Bodega';
import { CeilingFan, Storefront, fanSwitch } from '../Storefront';
import { PAINEL, QUADRO, TELA, lixeira, quadro } from '../dentro/moveis';
import { arCondicionado, bancadaDeLan, bebedouro, cadeiraGiratoria, computador, neon, recepcao } from '../dentro/comercio';
import { VITRINE } from '../dentro/molde';
import { SORTIMENTO, enche } from '../dentro/produtos';
import { seat } from '../../interaction/props';
import type { Action } from '../../interaction/Interaction';
import { inteiro } from '../../core/Salvo';
import { plaqueTexture } from '../textures';
import { Pessoa, freguesLook } from './gente';
import { conversa, monta, ocupado, passaTempo, sorteia, v, type LojaCtx } from './util';
import lojas from '../../data/lojas.json';

const D = lojas.lanhouse;
const tempo = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}` : `${min} min`);

/** Lan House Conecta: paga-se o tempo no balcão e usa-se em qualquer computador livre. */
export function buildLanHouse(ctx: LojaCtx, cx: number): Storefront {
  const s = new Storefront(ctx, {
    id: 'lanhouse',
    cx,
    w: 9,
    ext: '#9accde',
    barra: '#24507e',
    andar: true,
    porta: [7.9, 2.65],
    sign: 'LAN HOUSE CONECTA',
    sub: 'INTERNET • JOGOS • R$ 1,50/H',
    signBg: '#0f2f66',
    signFg: '#ffffff',
    owner: D.dono,
    piso: ['ceramica', '#aab3c0'],
    paredes: [{ ate: 1.3, mat: 'tinta', cor: '#1f4f94' }, { ate: 1.36, mat: 'tinta', cor: '#ffffff' }, { mat: 'tinta', cor: '#d9e6f2' }],
    teto: ['forro', '#f2f5f8'],
    rodape: '#1a2a44',
    lampada: '#eef4ff',
    forca: 3.8,
  });
  const { x0, x1, zb, F } = s;
  const { m, poe, solido, coluna } = monta(ctx, s);

  // minutos comprados e ainda não usados
  let credito = 0;
  ctx.salvo.parte('lanhouse', { guarda: () => ({ credito }), volta: (d) => void (credito = inteiro(d.credito, 0, 0, 6000)) }, { importante: true });

  // ---------- computadores ----------
  const PASSO = 0.96;
  const uso = (): Action[] => {
    if (!s.open || ocupado()) return [];
    if (credito < 30) return [{ label: 'Sem tempo: pague no balcão', run: () => ctx.hud.toast(`${D.dono}: "Compra um tempo aqui comigo que eu libero a máquina."`) }];
    const gasta = (texto: string, diversao: number, falas: string[]) => () => {
      if (!passaTempo(ctx, texto, 30, diversao, () => `${sorteia(falas)} (Ainda tem ${credito ? tempo(credito) : 'nada'} de tempo.)`)) return;
      credito -= 30;
    };
    return [
      { label: 'Jogar em rede (30 min)', run: gasta('Tiro Certo em rede...', 20, D.jogo) },
      { label: 'Entrar na internet (30 min)', run: gasta('Navegando na internet...', 15, D.internet) },
    ];
  };
  /** Bancada de `n` lugares; os lugares ocupados não têm assento. */
  const bancada = (x: number, z: number, ry: number, n: number, telas: number[], ocupados: Record<number, [string, string]>) => {
    poe(x, 0, z, ry, () => bancadaDeLan(m, n, PASSO, telas, '#c9b48e'));
    const [fx, fz] = [Math.sin(ry), Math.cos(ry)];
    solido(Math.abs(fx) > 0.5 ? 0.64 : n * PASSO, 1.2, Math.abs(fx) > 0.5 ? n * PASSO : 0.64, x, z);
    for (let i = 0; i < n; i++) {
      // ao longo da bancada: +x local vira (cos, -sen)
      const l = -(n * PASSO) / 2 + (i + 0.5) * PASSO - 0.05;
      const [sx, sz] = [x + Math.cos(ry) * l + fx * 0.72, z - Math.sin(ry) * l + fz * 0.72];
      poe(sx, 0, sz, ry + Math.PI + ((i * 7) % 5) * 0.09 - 0.18, () => cadeiraGiratoria(m, ['#23508f', '#2a2d33', '#8a2a2a'][(i + n) % 3]));
      coluna(0.2, 0.46, sx, sz);
      const quem = ocupados[i];
      if (quem) {
        new Pessoa(ctx, s, {
          look: () => freguesLook({ nome: quem[0], jeito: quem[1] }),
          pos: v(sx, F + 0.47, sz),
          yaw: ry + Math.PI,
          jeito: 'digita',
        });
      } else seat(ctx, 'Computador', v(sx, F + 0.48, sz), ry + Math.PI, uso, 'Sentar no computador', -0.62);
    }
  };
  bancada(x0 + 0.54, -13.4, Math.PI / 2, 4, [TELA.tiro, TELA.papo, TELA.tiro, TELA.mesa], { 2: ['Robson', 'rapaz'] });
  bancada(x1 - 0.54, -13.4, -Math.PI / 2, 4, [TELA.site, TELA.corrida, TELA.mesa, TELA.tiro], { 0: ['Patrícia', 'moça'] });
  bancada(cx - 0.34, -13.1, -Math.PI / 2, 2, [TELA.mesa, TELA.tiro], {});
  bancada(cx + 0.34, -13.1, Math.PI / 2, 2, [TELA.papo, TELA.mesa], {});
  ctx.needs?.addSource('calor', v(cx, F, -14), 5.5, -30, () => s.open);

  // ---------- balcão do dono ----------
  const [bx, bz] = [cx + 1.6, -16.6];
  poe(bx, 0, bz, 0, () => {
    recepcao(m, 2.4, '#1f4f94', '#d9dde2');
    m.em(-0.4, 0, -0.02, Math.PI, () => computador(m, TELA.mesa, 0.77, null));
    enche(m, SORTIMENTO.mercearia.slice(2), 0.2, 1.1, 1.116, 0.24, 15, 0.1);
  });
  solido(2.4, 1.1, 0.6, bx, bz);
  ctx.b.plane(1.9, 0.52, [bx, F + 0.62, bz + 0.31], plaqueTexture(['R$ 1,50 A HORA', 'MEIA HORA R$ 0,75'], '#ffffff', '#0f2f66'));
  const junior = new Pessoa(ctx, s, {
    look: () => ({ skin: '#c08a5e', hair: '#1a1410', outfit: { name: D.dono, shirt: '#e8821f', stripe: '#1d1d1f', shorts: '#3a3a3a', cap: null, estampa: 'faixa', sandal: '#1d1d1d' } }),
    pos: v(bx + 0.55, F, bz - 0.7),
    yaw: 0,
    jeito: 'atende',
  });
  const papo = conversa(ctx, D.dono, D.falas);
  ctx.ix.add({
    name: `${D.dono} (balcão)`,
    pos: v(bx + 0.3, F + 1.3, bz + 0.35),
    radius: 1.8,
    actions: () =>
      junior.aqui
        ? [
            {
              label: 'Comprar tempo',
              run: () =>
                ctx.panel.open({
                  title: 'LAN HOUSE CONECTA',
                  seller: D.dono,
                  greeting: `${greeting(ctx.clock.hour)}! ${credito ? `Tu ainda tem ${tempo(credito)} de tempo.` : 'Quanto tempo tu quer?'}`,
                  placeId: 'lanhouse',
                  products: D.produtos,
                  wallet: ctx.wallet,
                  fiadoLimit: 0,
                  names: {},
                  servico: 'tempo',
                  rodape: credito ? `Tempo comprado: ${tempo(credito)}` : 'Nenhum tempo comprado.',
                  onBuy: (p) => {
                    credito += D.produtos.find((q) => q.id === p.id)?.minutos ?? 0;
                    ctx.audio.oneShot('click', junior.o.pos);
                    ctx.hud.toast(`${D.dono}: "Liberado! ${tempo(credito)}. Pode sentar em qualquer máquina livre."`, 5);
                  },
                }),
            },
            { label: 'Conversar', run: papo },
          ]
        : [],
  });

  // ---------- fundo: servidor, bebedouro, ar e cartazes ----------
  poe(x0 + 1.5, 0, zb + 0.5, 0, () => {
    m.mat('compensado');
    m.bloco([1.5, 0.75, 0.5], [0, 0, 0], '#c9b48e');
    m.mat('compensado', 0, { gira: true });
    m.bloco([1.56, 0.03, 0.54], [0, 0.75, 0], '#d9c59e', { faces: 'ftdecb', tapa: false });
    m.mat('liso', 0, { brilho: 0.25 });
    // impressora e o servidor com as luzes da rede
    m.bloco([0.46, 0.2, 0.36], [-0.4, 0.78, 0], '#ddd8c8', { tapa: false });
    m.bloco([0.36, 0.01, 0.2], [-0.4, 0.86, 0.26], '#fbfaf4', { faces: 'ftdec', tapa: false });
    m.bloco([0.42, 0.06, 0.24], [0.4, 0.78, 0], '#24262c', { tapa: false });
    m.aceso(VITRINE, () => {
      for (let i = 0; i < 8; i++) m.bloco([0.014, 0.01, 0.004], [0.24 + i * 0.045, 0.805, 0.121], i % 3 ? '#4aff6a' : '#ffb52a', { faces: 'f', tapa: false });
    });
    m.mat('liso', 0, { brilho: 0.2 });
    m.bloco([0.19, 0.42, 0.42], [0.62, 0.845, 0], '#d6d1c0', { faces: 'tdec', tapa: false });
    m.mat('paineis', PAINEL.gabinete);
    m.quad([0.525, 0.845, 0.21], [0.715, 0.845, 0.21], [0.715, 1.265, 0.21], [0.525, 1.265, 0.21], '#ffffff');
  });
  solido(1.5, 1.2, 0.5, x0 + 1.5, zb + 0.5);
  poe(x0 + 2.95, 0, zb + 0.42, 0, () => bebedouro(m));
  solido(0.34, 1.3, 0.34, x0 + 2.95, zb + 0.42);
  ctx.ix.add({
    name: 'Bebedouro',
    pos: v(x0 + 2.95, F + 1, zb + 0.85),
    radius: 1.0,
    actions: () =>
      s.open
        ? [
            {
              label: 'Beber água',
              run: () => {
                ctx.needs?.add('sede', 25);
                ctx.audio.oneShot('drink', v(x0 + 2.95, F + 1, zb + 0.6));
                ctx.hud.toast('Um copinho de água gelada, de graça.', 2.5);
              },
            },
          ]
        : [],
  });
  poe(x0 + 3.65, 0, zb + 0.4, 0, () => lixeira(m, '#2a2d33', 0.17, 0.42));
  poe(x0 + 2.2, 2.45, zb + 0.2, 0, () => arCondicionado(m));
  poe(cx + 1.3, 1.55, zb + 0.2, 0, () => quadro(m, QUADRO.jogo, 0.8, 1.0));
  poe(cx + 2.6, 1.6, zb + 0.2, 0, () => quadro(m, QUADRO.alvara, 0.34, 0.28));
  poe(x0 + 0.2, 1.65, -16.6, Math.PI / 2, () => quadro(m, QUADRO.lancamento, 0.55, 0.72));
  poe(x1 - 0.2, 1.65, -16.4, -Math.PI / 2, () => quadro(m, QUADRO.fumar, 0.4, 0.4));
  ctx.b.plane(1.5, 0.52, [x1 - 0.205, F + 2.15, -13.4], plaqueTexture(['PROIBIDO COMER', 'NO COMPUTADOR'], '#ffd21f', '#1d1d1f'), undefined, -Math.PI / 2);
  const y = F + 2.85;
  neon(m, [x0 + 0.23, y, -18.6], [x0 + 0.23, y, -9.6], '#35b6ff');
  neon(m, [x1 - 0.23, y, -18.6], [x1 - 0.23, y, -9.6], '#35b6ff');
  const fan = new CeilingFan(ctx, v(cx, s.H - 0.4, -15.4), () => s.open);
  fanSwitch(ctx, v(x1 - 0.21, F + 1.55, -17.4), -Math.PI / 2, [fan], () => s.open);
  return s;
}
