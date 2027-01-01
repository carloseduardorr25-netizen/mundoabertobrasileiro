import * as THREE from 'three';
import { brl } from '../economy/Wallet';
import { bedLike, seat, TubeTV } from '../interaction/props';
import type { Casa } from '../comer/Comer';
import { SalvoDaCasa, type Imoveis } from '../imoveis/Imoveis';
import { Mobilia } from '../imoveis/mobilia';
import { greeting } from '../world/Bodega';
import { freguesLook } from '../world/comercio/gente';
import { ocupado, paga, passaTempo } from '../world/comercio/util';
import { abajur, cama, garrafaTermica, fruteira, mesinha, sofa } from '../world/dentro/casa';
import { arCondicionado, computador, recepcao, revistas } from '../world/dentro/comercio';
import { bolo, cestoDePaes, maquinaDeCafe } from '../world/dentro/cozinha';
import type { Cor } from '../world/dentro/molde';
import { PANO, QUADRO, TELA, balcao, cadeiraMadeira, mesaMadeira, quadro } from '../world/dentro/moveis';
import { quadroDeChaves } from '../world/dentro/servicos';
import type { Material } from '../world/dentro/texturas';
import type { Planta } from '../world/servicos/Planta';
import { Predio, type Ala, type Passagem } from '../world/servicos/Predio';
import type { Servico } from '../world/servicos/dados';
import type { Tipo } from '../world/servicos/plantas';
import { FARDA, dono, fala } from '../world/servicos/usos';
import { QUARTOS, ehQuarto, type IdQuarto } from './Estadia';
import { Andante, Elevador, PortaDeQuarto, placaDeNumero } from './pecas';
import { vistaDaCidade, vistaDoMar } from './vista';

const PI = Math.PI;
/** Altura do andar dos quartos. */
const Y = 3.7;
type Sala = 'recepcao' | 'salao' | 'cabine0' | 'cabine1' | 'corredor' | 'simples' | 'banho1' | 'ar' | 'banho2' | 'suite' | 'banho3' | 'sacada';

interface Estilo {
  andar: number;
  piso: [Material, Cor];
  corredor: [Material, Cor];
  quarto: [Material, Cor];
  paredes: Ala['paredes'];
  faixa: string;
  porta: Cor;
  caixilho: Cor;
  madeira: Cor;
  cama: Cor;
  colcha: number;
  cortina: number;
  tapete: string;
  sofa: [Cor, Cor, Cor];
  farda: [string, string];
}
const barra = (baixo: Cor, mat: Material, filete: Cor, cima: Cor): Ala['paredes'] => [{ ate: 1.0, mat, cor: baixo }, { ate: 1.05, mat: 'liso', cor: filete }, { mat: 'tinta', cor: cima }];
/** O do Centro, de madeira escura e tapete vermelho. */
const CENTRO: Estilo = {
  andar: 3, piso: ['ceramica', '#e6d6b4'], corredor: ['granilite', '#d8cfbd'], quarto: ['madeira', '#8a5a38'], paredes: barra('#5f3a22', 'madeira', '#d9b45a', '#f4e6c8'), faixa: '#7a1f1a',
  porta: '#5a3420', caixilho: '#6a4428', madeira: '#5a3420', cama: '#4a2c1c', colcha: PANO.colcha, cortina: PANO.cortina, tapete: '#8a1f1c', sofa: ['#6a1f1c', '#84302a', '#752722'], farda: ['#ffffff', '#7a1f1a'],
};
/** As pousadas da praia: azul, branco e palha. */
const PRAIA: Estilo = {
  andar: 2, piso: ['ceramica', '#efe2c6'], corredor: ['madeira', '#c9a272'], quarto: ['madeira', '#c09468'], paredes: barra('#3f9cb4', 'tinta', '#ffffff', '#fdf8ea'), faixa: '#2f7f96',
  porta: '#2f8aa6', caixilho: '#ffffff', madeira: '#b98d62', cama: '#c9a272', colcha: PANO.azul, cortina: PANO.azul, tapete: '#2f7f96', sofa: ['#e8dcc0', '#f6eeda', '#efe4cc'], farda: ['#f4efe2', '#2f7f96'],
};
const estiloDe = (s: Servico): Estilo => (s.regiao === 'praia' ? PRAIA : CENTRO);

function alasDe(e: Estilo): Record<Sala, Ala> {
  const sala = (nome: string, r: Ala['r'], mais: Partial<Ala> = {}): Ala => ({ nome, r, H: 2.75, piso: e.piso, paredes: e.paredes, teto: ['tinta', '#fffaf0'], luzes: [1, 1], forca: 3.2, claro: 0.6, passo: 0.6, rodape: e.madeira, lampada: '#ffeccc', ...mais });
  const quarto = (nome: string, r: Ala['r']) => sala(nome, r, { y: Y, piso: e.quarto, claro: 0.55 });
  const banho = (r: Ala['r']) => sala('Banheiro', r, { y: Y, piso: ['ceramica', '#e4eaea'], paredes: [{ ate: 1.8, mat: 'azulejo', cor: '#ffffff' }, { ate: 1.9, mat: 'azulejo', cor: e.faixa }, { mat: 'tinta', cor: '#f7f7f2' }], rodape: undefined, lampada: '#fff8ee' });
  const cabine = (y: number): Ala => sala('Elevador', [1.9, -9.9, 3.7, -8.2], { y, H: 2.45, piso: ['granito', '#b9ada0'], paredes: [{ ate: 0.9, mat: 'inox', cor: '#c4c8ca' }, { mat: 'madeira', cor: e.madeira }], rodape: undefined, claro: 0.3 });
  return {
    corredor: sala('Corredor', [-10, -8, 10, -6.1], { y: Y, piso: e.corredor, luzes: [5, 1], forca: 2.8 }),
    simples: quarto('Quarto simples', [-10, -5.9, -5.8, 0]),
    banho1: banho([-5.6, -5.9, -2.9, -3.1]),
    ar: quarto('Quarto com ar', [-2.7, -5.9, 2.3, 0]),
    banho2: banho([-5.6, -2.9, -2.9, 0]),
    suite: { ...quarto('Suíte', [-7, -14.4, 1.3, -8.2]), luzes: [2, 1] },
    banho3: banho([-10, -11.8, -7.2, -8.2]),
    sacada: { nome: 'Varanda', r: [-7, -16.6, 1.3, -14.6], y: Y, H: 1.0, piso: ['ceramica', '#dcc9a6'], paredes: [{ mat: 'tinta', cor: '#fbf6e8' }], teto: null, luzes: [0, 0], passo: 0.6 },
    cabine1: cabine(Y),
    recepcao: sala('Recepção', [-4.5, -8, 4.5, 0], { H: 3.3, luzes: [2, 2], forca: 3.6 }),
    salao: sala('Salão do café', [4.7, -8.6, 12, 0], { H: 3.3, luzes: [2, 2], forca: 3.4 }),
    cabine0: cabine(0),
  };
}
const P = (a: Sala, b: Sala, eixo: 'x' | 'z', p: number, a0: number, a1: number, h = 2.1, y?: number, porta = false): Passagem<Sala> => ({ a, b, eixo, p, a0, a1, h, y, porta });
const VAO = { x0: 2.25, x1: 3.35, z: -8.1, h: 2.1 };
const PASSAGENS: Passagem<Sala>[] = [
  P('recepcao', 'salao', 'x', 4.6, -5.4, -2.8, 2.5),
  P('recepcao', 'cabine0', 'z', VAO.z, VAO.x0, VAO.x1, VAO.h),
  P('corredor', 'cabine1', 'z', VAO.z, VAO.x0, VAO.x1, VAO.h, Y),
  P('corredor', 'simples', 'z', -6, -8.6, -7.7, 2.1, Y),
  P('corredor', 'ar', 'z', -6, -0.6, 0.3, 2.1, Y),
  P('corredor', 'suite', 'z', -8.1, -2.6, -1.7, 2.1, Y),
  P('simples', 'banho1', 'x', -5.7, -4.0, -3.2, 2.1, Y, true),
  P('ar', 'banho2', 'x', -2.8, -1.0, -0.15, 2.1, Y, true),
  P('suite', 'banho3', 'x', -7.1, -9.2, -8.35, 2.1, Y, true),
  P('suite', 'sacada', 'z', -14.5, -5.4, -1.4, 2.3, Y),
];
/** Os móveis de cada quarto são os da casa, no ponto dele. */
class DoHotel extends Mobilia<Sala> {
  override tem(): number {
    return 1;
  }
}

/** Hotel de verdade: recepção, salão do café, elevador, corredor com hóspedes e três quartos. */
export const hotel: Tipo = {
  medida: (s) => {
    const e = estiloDe(s);
    return { W: 25, D: 17, H: Y + 3, predio: true, vitrine: [9, 8, 3.3], piso: e.piso, paredes: [], teto: ['tinta', '#fffaf0'], luzes: [], lampada: '#ffeccc', fresco: true, vista: { olho: 3, longe: 14 } };
  },
  monta: (p) => {
    const e = estiloDe(p.s);
    const { ctx } = p;
    const praia = e === PRAIA;
    const salvo = new SalvoDaCasa();
    Object.defineProperties(p.ctx, { salvo: { value: salvo }, meter: { value: undefined }, agua: { value: undefined } });
    p.aoSair.push(() => salvo.solta());
    const predio = new Predio<Sala>(p, {
      alas: alasDe(e), passagens: PASSAGENS, entrada: 'recepcao', ja: ['recepcao'], padrao: 'recepcao', clareia: ['sacada'], casa: { porta: e.porta, caixilho: e.caixilho },
      janelas: [['recepcao', 'sul', -4.1, -1.8, 0.7, 2.5], ['recepcao', 'sul', 1.8, 4.1, 0.7, 2.5], ['salao', 'sul', 5.6, 8.1, 0.8, 2.5], ['salao', 'sul', 8.7, 11.2, 0.8, 2.5], ['simples', 'sul', -8.9, -6.9, 0.95, 2.1], ['ar', 'sul', -1.4, 1.2, 0.95, 2.1]],
    });
    const M = new DoHotel(p, predio, 'quitinete', ctx.imoveis as Imoveis, null, ctx.imoveis!.m.roupas());
    M.casco();
    const n = (q: IdQuarto) => `${e.andar}0${QUARTOS[q].n}`;
    const letras: [string, string] = ['T', String(e.andar)];
    const elevador = new Elevador(p, { ...VAO, Y, cabine: [1.9, -9.9, 3.7, -8.2], nomes: ['recepção', `${e.andar}º andar`], letras, cor: praia ? '#efe6d2' : '#6a5a4a', sobe: (dy) => ctx.imoveis!.m.interiores.sobe(dy) });
    elevador.monta(0, (fn) => M.em('recepcao', fn), (fn) => M.em('cabine0', fn));
    elevador.monta(1, (fn) => M.em('corredor', fn), (fn) => M.em('cabine1', fn));
    const emCima = () => ctx.player.position.y - p.origem.y > Y;
    const embaixo = () => !emCima();

    M.em('recepcao', () => recepcaoDoHotel(M, e, n));
    M.em('salao', () => salaoDoCafe(M, e, embaixo));
    M.em('corredor', () => corredor(M, e, n, emCima));
    M.em('simples', () => {
      const { m } = p;
      p.ventilador(-7.9, -2.9);
      dormir(M, e, 'simples', 1.3, -8.95, -2.3, 'oeste', 1);
      M.quadro('quadro1', -9.99, -2.3, 'oeste', 1.75);
      p.movel(-6.12, -1.6, -PI / 2, [0.9, 0.6, 0.45], () => mesinha(m, 0.9, 0.45, 0.6, e.madeira));
      new TubeTV(p.ctx, p.em(-6.12, 0.6, -1.6), -PI / 2);
      mesaDoQuarto(M, e, 'simples', -6.9, -5.35, -10, -5.9, -5.8, 0, -8.1);
      M.cortina('simples', 'sul', -7.9, 2.2, 1.55, 1.25, e.cortina);
      M.tapete(-7.5, -2.3, 0.7, 1.4, PANO.croche);
    });
    M.em('ar', () => {
      const { m } = p;
      dormir(M, e, 'ar', 1.5, 1.25, -2.4, 'leste', -1);
      p.poe(2.29, -4.6, -PI / 2, () => arCondicionado(m), 2.05);
      M.quadro('quadro1', 2.29, -2.4, 'leste', 1.8);
      p.movel(-2.42, -2.6, PI / 2, [1.1, 0.6, 0.45], () => mesinha(m, 1.1, 0.45, 0.6, e.madeira));
      new TubeTV(p.ctx, p.em(-2.42, 0.6, -2.6), PI / 2);
      frigobar(M, -2.42, -3.85, PI / 2);
      mesaDoQuarto(M, e, 'ar', 1.4, -5.35, -2.7, -5.9, 2.3, 0, -0.1);
      M.cortina('ar', 'sul', -0.1, 2.8, 1.55, 1.25, e.cortina);
      M.tapete(-0.6, -2.4, 1.9, 1.4, PANO.tapete);
      M.vaso(-2.4, -5.5, 0.9);
    });
    M.em('suite', () => suite(M, e));
    for (const b of ['banho1', 'banho2', 'banho3'] as const) M.banheiro(b, true);
    M.em('sacada', () => {
      const { m } = p;
      // a parede do prédio por cima do parapeito e o corrimão
      p.poe(-2.85, -14.6, PI, () => {
        m.mat('tinta');
        const L = 4.15;
        const cor = praia ? '#fdf8ea' : '#ead9b8';
        m.quad([-L, 1, 0.01], [-1.45, 1, 0.01], [-1.45, 3.4, 0.01], [-L, 3.4, 0.01], cor);
        m.quad([2.55, 1, 0.01], [L, 1, 0.01], [L, 3.4, 0.01], [2.55, 3.4, 0.01], cor);
        m.quad([-1.45, 2.3, 0.01], [2.55, 2.3, 0.01], [2.55, 3.4, 0.01], [-1.45, 3.4, 0.01], cor);
      });
      p.poe(-2.85, -16.62, 0, () => { m.mat('madeira', 0, { gira: true }); m.bloco([8.5, 0.05, 0.16], [0, 1.0, 0], e.madeira, { faces: 'ftdecb' }); });
      if (praia) {
        M.rede(-6.4, -3.6, -15.6, PANO.listra, true);
        vistaDoMar(p, -16.7);
      } else {
        M.balanco(-6.1, -15.6, PI, '#7a1f1a');
        vistaDaCidade(p, -16.7);
      }
      p.movel(-0.6, -15.7, 0, [0.6, 0.6, 0.6], () => { mesaMadeira(m, 0.6, 0.6, 0.62, e.madeira); m.em(0, 0.62, 0, 0, () => fruteira(m)); });
      for (const s of [-1, 1]) {
        p.poe(-0.6 + s * 0.72, -15.7, (-s * PI) / 2, () => cadeiraMadeira(m, e.madeira));
        seat(p.ctx, 'Cadeira da varanda', p.em(-0.6 + s * 0.72, 0.47, -15.7), (-s * PI) / 2);
      }
      p.ponto('Vista', -2.4, 1.2, -16.4, 1.3, () => [{ label: 'Admirar a vista', run: () => { p.ctx.needs?.add('diversao', 6); p.ctx.hud.toast(praia ? 'O mar até onde a vista alcança. Dá para ver as jangadas voltando.' : 'A cidade inteira aos seus pés. Lá embaixo, buzina; aqui, só o vento.', 5); } }]);
      M.vaso(0.9, -15.0, 1.1);
    });
  },
};

/** O balcão, a sala de espera e o que cada hotel tem de seu. */
function recepcaoDoHotel(M: DoHotel, e: Estilo, n: (q: IdQuarto) => string): void {
  const { p } = M;
  const { m } = p;
  const { ctx } = p;
  const estadia = ctx.hotel!;
  const praia = e === PRAIA;
  p.movel(-1.7, -6.1, 0, [3.6, 1.1, 0.6], () => { recepcao(m, 3.6, e.madeira, '#efe6d2'); m.em(-0.8, 0, -0.02, PI, () => computador(m, TELA.mesa, 0.77, null)); });
  p.poe(-1.9, -7.99, 0, () => quadroDeChaves(m), 1.6);
  p.placa([p.s.nome.toUpperCase(), 'RECEPÇÃO 24 HORAS'], 2.9, 0.5, -1.7, 2.62, -7.985, 0, e.faixa, '#f7e6b8');
  const quem = dono(p, -1.4, -6.95, FARDA(...e.farda));
  const hospeda = (q: IdQuarto, preco: number) => {
    if (ocupado() || !paga(ctx, p.s.dono, preco)) return;
    estadia.hospeda(p.s.id, q);
    ctx.audio.oneShot('gaveta', p.em(-1.4, 1, -6));
    ctx.hud.toast(`${p.s.dono}: "Aqui a chave ${n(q)}, ${e.andar}º andar. O elevador é ali do lado, e a diária vale até ${estadia.ate}. O café é das 6h às 10h!"`, 8);
  };
  const meuHotel = !!ctx.negocios?.tem(p.s.id);
  ctx.negocios?.ponto(p, -3.5, 1.1, -5.6, [-3.5, 1.35, -7.98, 0]);
  const abre = () => {
    const meu = estadia.em(p.s.id);
    const quartos = (p.s.dados?.quartos ?? []).filter(([id]) => ehQuarto(id) && id !== meu).map(([id, nome, preco]): [string, string, number] => [id, nome, meuHotel ? 0 : preco]);
    ctx.escolha.open(p.s.nome, meu ? `Você está no quarto ${n(meu)} até ${estadia.ate}. Quer trocar?` : `${p.s.dono}: "${greeting(ctx.clock.hour)}! Tem quarto livre, com café da manhã incluso." Você tem ${brl(ctx.wallet.cents)}.`, [
      ...quartos.map(([id, , preco]) => { const q = QUARTOS[id as IdQuarto]; return { nome: `${q.nome}: ${preco ? brl(preco) : 'é da casa'}`, detalhe: `Quarto ${n(id as IdQuarto)} · ${q.detalhe}`, cor: q.cor, botao: meu ? 'Trocar' : 'Pegar a chave', faz: () => hospeda(id as IdQuarto, preco) }; }),
      ...(meu ? [{ nome: 'Devolver a chave', detalhe: 'Fecha a conta agora', cor: '#7a5a2a', botao: 'Devolver', faz: () => { estadia.atual = null; ctx.hud.toast(`${p.s.dono}: "Volte sempre!"`, 4); } }] : []),
    ]);
  };
  fala(p, -1.4, -5.5, () => (quem.aqui ? [{ label: estadia.em(p.s.id) ? 'Falar do quarto' : 'Pedir um quarto', run: abre }] : []), 1.9);
  p.ponto('Campainha', -2.9, 1.15, -5.8, 0.8, () => [{ label: 'Tocar a campainha', run: () => { ctx.audio.oneShot('bell', p.em(-2.9, 1.1, -6)); ctx.hud.toast(`${p.s.dono}: "Tô aqui, tô aqui!"`, 3); } }]);
  p.poe(-3.1, -5.95, 0, () => { m.mat('inox'); m.torno([[0.05, 0], [0.045, 0.03], [0.012, 0.045], [0.012, 0.055]], [0, 1.1, 0], '#d9b45a', 12); });
  // espera
  p.movel(-3.95, -2.6, PI / 2, [2.0, 0.45, 0.85], () => sofa(m, 2.0, 0.85, e.sofa));
  for (const z of [-2.15, -3.05]) p.assento('Sofá', -3.9, 0.46, z, PI / 2, () => []);
  M.tapete(-2.4, -2.6, 2.3, 1.8);
  p.movel(-2.4, -2.6, 0, [0.6, 0.42, 1.0], () => { mesinha(m, 0.6, 1.0, 0.42, e.madeira); m.em(0, 0.42, 0.1, 0, () => revistas(m, 4, 2)); });
  M.vaso(-4.05, -4.4, 1.2);
  M.vaso(4.05, -7.5, 1.2);
  // passadeira da porta até o elevador
  p.poe(0, 0, 0, () => {
    m.mat('tecido');
    m.bloco([1.3, 0.012, 7.2], [1.0, 0, -4.1], e.tapete, { faces: 'c', tapa: false });
    for (const s of [-1, 1]) m.bloco([0.05, 0.013, 7.2], [1.0 + s * 0.58, 0, -4.1], '#d9b45a', { faces: 'c', tapa: false });
  });
  if (praia) {
    aquario(p, 4.1, -1.6);
    p.poe(4.3, -6.7, -PI / 2, () => { m.mat('liso', 0, { brilho: 0.6 }); m.em(0, 1.05, 0, 0, () => { m.fofo([0.52, 2.1, 0.07], [0, -1.05, 0], '#f2c12e', { m: 5, quina: 2.1, tapa: false }); m.bloco([0.05, 1.8, 0.075], [0, -0.9, 0], '#e0443a', { tapa: false }); }, -0.08); });
    p.coluna(0.2, 1.8, 4.25, -6.7);
    // rede de pesca com conchas na parede
    p.poe(-4.49, -2.6, PI / 2, () => {
      m.mat('tecido');
      for (let i = 0; i < 9; i++) for (const s of [-1, 1]) m.cano([[-1 + i * 0.25, 2.4, 0.02], [-1 + i * 0.25 + s * 0.55, 1.55, 0.02]], 0.006, '#e6d6ac', 3);
      m.mat('liso', 0, { brilho: 0.3 });
      for (let i = 0; i < 5; i++) for (let k = 0; k < 5; k++) m.em(-0.8 + i * 0.4, 1.75 + (i % 2) * 0.35, 0.03, 0, () => m.fofo([0.035, 0.11, 0.02], [Math.sin(k * 1.257) * 0.04, Math.cos(k * 1.257) * 0.04 - 0.055, 0], ['#e8743a', '#f4d9c0', '#e0a0a0'][i % 3], { m: 3, quina: 2, tapa: false }));
    });
  } else {
    piano(p, 3.95, -1.5);
    relogioDePe(p, 4.2, -6.4);
    p.poe(-4.49, -2.6, PI / 2, () => quadro(m, QUADRO.jangada, 1.3, 0.95), 1.9);
    p.poe(-0.35, -7.99, 0, () => quadro(m, QUADRO.alvara, 0.4, 0.5), 1.75);
  }
  p.fregues(-3.9, -2.15, PI / 2, 'sentado', 0.45, () => p.ctx.clock.hour > 9 && p.ctx.clock.hour < 20);
  // malas de quem está chegando
  p.poe(2.1, -6.9, 0.3, () => {
    m.mat('liso', 0, { brilho: 0.2 });
    m.fofo([0.6, 0.44, 0.2], [0, 0.02, 0], e.faixa, { m: 4, quina: 8 });
    m.fofo([0.42, 0.32, 0.18], [0.1, 0.02, 0.26], '#6a4a2c', { m: 4, quina: 8 });
    m.mat('inox');
    m.cano([[-0.1, 0.46, 0], [-0.1, 0.52, 0], [0.1, 0.52, 0], [0.1, 0.46, 0]], 0.012, '#2a2a2a', 5);
  });
  p.coluna(0.3, 0.45, 2.0, -6.9);
  p.pega.push(p.em(-3.7, 0, -5.4));
  p.entrega.push(p.em(1.5, 0, -7.3));
}

/** Bufê do café da manhã, com as mesas e os hóspedes de manhã. */
function salaoDoCafe(M: DoHotel, e: Estilo, embaixo: () => boolean): void {
  const { p } = M;
  const { m, ctx } = p;
  const estadia = ctx.hotel!;
  const manha = () => ctx.clock.hour >= 6 && ctx.clock.hour < 10;
  p.movel(8.35, -8.2, 0, [5.2, 0.95, 0.65], () => {
    balcao(m, 5.2, 0.65, 0.92, ['madeira', e.madeira], ['granito', '#efe6d6'], { almofadas: true });
    m.em(-2.1, 0.92, 0, 0, () => maquinaDeCafe(m, '#2a2a2e'));
    m.em(-1.35, 0.92, 0.05, 0.3, () => garrafaTermica(m, e.faixa));
    m.em(-0.75, 0.92, 0, 0, () => cestoDePaes(m, 0.42, 0.3, 9));
    m.em(0.0, 0.92, 0, 0, () => bolo(m, 0, 0, 0, 0.15, 0.1, 1));
    m.em(0.7, 0.92, 0, 0, () => fruteira(m));
    m.em(1.3, 0.92, 0, 0.8, () => fruteira(m));
    m.mat('inox');
    for (let i = 0; i < 3; i++) m.torno([[0.05, 0], [0.055, 0.2], [0.03, 0.24], [0.034, 0.27]], [1.85 + i * 0.17, 0.92, 0], ['#f5ac22', '#e8583a', '#f4efe2'][i], 10);
  });
  p.placa(['CAFÉ DA MANHÃ', 'DAS 6H ÀS 10H'], 2.0, 0.5, 8.35, 2.3, -8.585, 0, e.faixa, '#f7e6b8');
  const mesas: [number, number, boolean][] = [[6.6, -2.0, false], [10.2, -2.0, true], [6.6, -5.4, true], [10.2, -5.4, false]];
  const casa: Casa = { raiz: p.raiz, chao: p.origem.y, area: [p.origem.x + 4.7, p.origem.z - 7.8, p.origem.x + 12, p.origem.z], balcao: p.em(8.4, 0, -7.3), quem: 'Garçonete', cadeiras: [] };
  for (const [x, z, gente] of mesas) {
    p.movel(x, z, 0, [0.95, 0.76, 0.95], () => {
      mesaMadeira(m, 0.95, 0.95, 0.75, e.madeira, e === PRAIA ? PANO.azul : PANO.xadrez);
      m.mat('ceramica');
      m.torno([[0.035, 0], [0.045, 0.06], [0.02, 0.12], [0.026, 0.14]], [0, 0.758, 0], '#ffffff', 8);
      m.mat('tecido');
      for (let i = 0; i < 4; i++) m.fofo([0.05, 0.05, 0.05], [Math.sin(i * 1.6) * 0.03, 0.9 + (i % 2) * 0.025, Math.cos(i * 1.6) * 0.03], i % 2 ? '#e0443a' : '#f2c12e', { m: 3, quina: 2, tapa: false });
    });
    for (const s of [-1, 1]) {
      const ry = (-s * PI) / 2;
      p.poe(x + s * 0.74, z, ry, () => cadeiraMadeira(m, e.madeira));
      if (gente) p.fregues(x + s * 0.74, z, ry, 'come', 0.46, () => manha() && embaixo());
      casa.cadeiras.push({ pos: p.assento('Cadeira', x + s * 0.74, 0.47, z, ry, () => (ctx.openBag ? [{ label: 'Comer da sacola', run: () => ctx.openBag!() }] : []), 'Sentar à mesa', -0.68), yaw: ry, alto: p.origem.y + 0.758, longe: 0.47 });
      if (gente && s > 0) casa.cadeiras.splice(-2);
    }
  }
  p.ponto('Café da manhã', 8.35, 1.1, -7.8, 2.2, () => [{ label: 'Servir o café da manhã', run: () => {
    if (ocupado()) return;
    const { hud, wallet, clock } = ctx;
    if (!estadia.em(p.s.id)) return hud.toast('O café é só para hóspedes. Peça um quarto na recepção!', 4);
    if (!manha()) return hud.toast('O café da manhã é das 6h às 10h.', 4);
    if (estadia.cafe === clock.day) return hud.toast('Você já tomou o café de hoje. Que café!', 4);
    const porque = ctx.comer.porque(casa);
    if (porque) return hud.toast(porque, 4);
    estadia.cafe = clock.day;
    const ids = ['cafe_leite', 'cuscuz_ovo', 'suco'];
    for (const id of ids) wallet.addItem(id);
    ctx.needs?.add('diversao', 10);
    ctx.comer.senta(casa, ids);
  } }]);
  M.vaso(11.6, -0.5, 1.3);
  M.vaso(5.1, -7.4, 1.1);
  p.poe(11.99, -4.4, -PI / 2, () => quadro(m, QUADRO.jangada, 1.3, 0.95), 1.9);
  p.ventilador(8.4, -3.8);
}

/** O corredor: passadeira, portas numeradas, o carrinho da camareira e os hóspedes. */
function corredor(M: DoHotel, e: Estilo, n: (q: IdQuarto) => string, emCima: () => boolean): void {
  const { p } = M;
  const { m, ctx } = p;
  const estadia = ctx.hotel!;
  p.poe(0, -7.05, 0, () => {
    m.mat('tecido');
    m.bloco([19.4, 0.012, 1.0], [0, 0, 0], e.tapete, { faces: 'c', tapa: false });
    for (const s of [-1, 1]) m.bloco([19.4, 0.013, 0.05], [0, 0, s * 0.44], '#d9b45a', { faces: 'c', tapa: false });
  });
  let bateu = 0;
  const porta = (q: IdQuarto, x0: number, x1: number, z: number, dentro: 1 | -1) => new PortaDeQuarto(p, {
    x0, x1, z, h: 2.1, y: Y, dentro, naSala: (fn) => M.em(q, fn), cor: e.porta, numero: n(q), nome: `Quarto ${n(q)}`, chave: () => estadia.em(p.s.id) === q,
    barrou: () => { ctx.audio.oneShot('bump', p.em((x0 + x1) / 2, 1.2, z)); ctx.hud.toast(['"Tá ocupado!"', '"Não pedi nada não, meu filho."', '"Volta mais tarde!"', 'Ninguém responde. A porta está trancada.'][bateu++ % 4], 4); },
  });
  porta('simples', -8.6, -7.7, -6, 1);
  porta('ar', -0.6, 0.3, -6, 1);
  porta('suite', -2.6, -1.7, -8.1, -1);
  // portas dos outros hóspedes
  const outras: [string, number, number, number][] = [[`${e.andar}04`, 4.6, -6.1, PI], [`${e.andar}06`, 8.4, -6.1, PI], [`${e.andar}05`, 6.4, -8, 0], [`${e.andar}07`, -5.4, -8, 0]];
  for (const [num, x, z, ry] of outras) {
    p.poe(x, z, ry, () => {
      m.mat('madeira');
      m.bloco([0.86, 2.06, 0.04], [0, 0, 0.02], e.porta, { faces: 'fdec', tapa: false });
      m.mat('liso', 0, { brilho: 0.4 });
      for (const s of [-1, 1]) m.bloco([0.07, 2.12, 0.07], [s * 0.46, 0, 0.03], e.caixilho, { faces: 'fdec', tapa: false });
      m.bloco([0.99, 0.07, 0.07], [0, 2.06, 0.03], e.caixilho, { faces: 'fdecb', tapa: false });
      for (const y of [0.18, 1.12]) m.bloco([0.6, 0.76, 0.01], [0, y, 0.045], e.porta, { faces: 'fdecb', tapa: false });
      m.bloco([0.13, 0.025, 0.05], [0.33, 1.0, 0.06], '#d9b45a', { tapa: false });
    });
    placaDeNumero(p, num, x, 1.64, z + (ry ? -0.06 : 0.06), ry);
    p.ponto(`Quarto ${num}`, x, 1.1, z, 1.0, () => [{ label: 'Bater na porta', run: () => { ctx.audio.oneShot('bump', p.em(x, 1.2, z)); ctx.hud.toast(['"Quem é? Tá ocupado!"', '"Já vai! ...Ih, não era a pizza."', '"Shhh, o menino acabou de dormir!"'][bateu++ % 3], 4); } }]);
  }
  p.placa([`←  ${n('suite')} · ${n('ar')} · ${n('simples')}`, `${e.andar}04 A ${e.andar}06  →`], 1.0, 0.4, 2.8, 1.75, -6.105, PI, e.faixa, '#f7e6b8');
  // o carrinho da camareira
  p.movel(8.0, -7.65, 0, [0.95, 0.95, 0.5], () => {
    m.mat('inox');
    for (const y of [0.18, 0.55, 0.9]) m.bloco([0.95, 0.03, 0.5], [0, y, 0], '#c4c8ca', { faces: 'ftdecb', tapa: false });
    for (const a of [-1, 1]) for (const b of [-1, 1]) m.cano([[a * 0.45, 0.05, b * 0.22], [a * 0.45, 1.05, b * 0.22]], 0.014, '#aeb4b8', 5);
    m.mat('panos', PANO.lencol, { brilho: 0 });
    for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) m.fofo([0.27, 0.07, 0.36], [-0.3 + i * 0.3, 0.21 + k * 0.075, 0], ['#ffffff', '#dfeef4', '#f6e9d9'][k], { m: 3, quina: 8, tapa: false });
    m.mat('liso', 0, { brilho: 0.5 });
    for (let i = 0; i < 5; i++) m.torno([[0.035, 0], [0.037, 0.15], [0.014, 0.19], [0.014, 0.22]], [-0.34 + i * 0.13, 0.93, 0], ['#3f9a5a', '#2c63b8', '#f2c12e'][i % 3], 8);
  });
  // no fim do corredor: aparador, flores e quadro
  p.movel(-9.72, -7.05, PI / 2, [1.0, 0.8, 0.4], () => { mesinha(m, 1.0, 0.4, 0.8, e.madeira); m.em(0.25, 0.8, 0, 0, () => abajur(m, 0, '#f2dca8')); });
  p.poe(-9.99, -7.05, PI / 2, () => quadro(m, e === PRAIA ? QUADRO.jangada : QUADRO.familia, 0.8, 0.6), 1.75);
  p.movel(9.6, -7.05, -PI / 2, [1.3, 0.42, 0.7], () => sofa(m, 1.3, 0.7, e.sofa));
  p.assento('Sofá', 9.55, 0.46, -7.05, -PI / 2, () => []);
  for (const x of [-4.0, 1.0, 9.2]) M.vaso(x, -7.75, 0.8);
  for (const x of [-9.3, -5, 1.4, 6.5]) p.poe(x, -6.1, PI, () => {
    m.mat('inox');
    m.cano([[0, 1.75, 0], [0, 1.75, 0.1]], 0.014, '#d9b45a', 5);
    m.mat('liso', 0, { brilho: 0.1 });
    m.torno([[0.05, 0], [0.09, 0.14]], [0, 1.74, 0.11], '#ffe9b0', 10);
  });
  // gente indo e vindo
  const g = (nome: string, jeito: string) => () => freguesLook({ nome: `${nome} ${p.s.id}`, jeito });
  new Andante(p, { nome: 'Hóspede', look: g('hospede do 04', 'senhor'), caminho: [[4.6, -6.5], [4.4, -7.0], [2.8, -7.1], [2.8, -7.7]], Y, some: [5, 13], quando: emCima, comeca: 3, falas: e === PRAIA ? ['Bom dia! A água tá uma delícia hoje.', 'Já tomou o café daqui? Tem cuscuz!'] : ['Opa! Tá a passeio também?', 'Vim a trabalho. Amanhã cedo volto pra capital.'] });
  new Andante(p, { nome: 'Camareira', look: () => { const l = freguesLook({ nome: `camareira ${p.s.id}`, jeito: 'senhora' }); l.outfit = { ...l.outfit, cap: null, ...FARDA(...e.farda) }; return l; }, caminho: [[7.3, -7.3], [0.8, -7.0], [-5.4, -7.0], [-5.4, -7.6]], Y, some: [12, 25], quando: () => emCima() && ctx.clock.hour > 7 && ctx.clock.hour < 20, comeca: 1, falas: ['Com licença! Já arrumei o seu quarto.', 'Se faltar toalha, é só falar comigo.', 'Ontem teve um que levou até o travesseiro, acredita?'] });
  new Andante(p, { nome: 'Hóspede do 06', look: g('hospede do 06', 'moça'), caminho: [[8.4, -6.5], [7.6, -6.8], [-3.6, -6.8], [-3.6, -7.2]], Y, some: [15, 30], quando: emCima, comeca: 12, falas: ['Oi! Sabe se tem piscina aqui?', 'O elevador daqui demora, viu?', 'Boa estadia!'] });
}

/** A cama do quarto, com o criado, o abajur e o telefone. */
function dormir(M: DoHotel, e: Estilo, q: IdQuarto, w: number, x: number, z: number, lado: 'leste' | 'oeste' | 'norte', sai: 1 | -1): void {
  const { p } = M;
  const { m } = p;
  const ry = lado === 'leste' ? -PI / 2 : lado === 'oeste' ? PI / 2 : 0;
  p.movel(x, z, ry, [w, 0.35, 2.0], () => cama(m, w, 2.0, e.cama, e.colcha));
  const fora = w / 2 + 0.5;
  const [dx, dz] = ry ? [0, sai * fora] : [sai * fora, 0];
  bedLike(p.ctx, 'Cama do hotel', p.em(x, 0.52, z), ry, p.em(x + dx, 0, z + dz), undefined, undefined, () => {
    const { energia, diversao, fala: f } = QUARTOS[q];
    p.ctx.needs?.add('energia', energia);
    p.ctx.needs?.add('diversao', diversao);
    p.ctx.needs?.add('calor', q === 'simples' ? -25 : -60);
    return `${f}${p.ctx.clock.hour < 10 ? ' O café está servido no salão!' : ''}`;
  });
  const s = -sai * (w / 2 + 0.32);
  const [cx, cz] = ry ? [x - Math.sin(ry) * 0.78, z + s] : [x + s, z - 0.78];
  p.movel(cx, cz, ry, [0.46, 0.52, 0.4], () => {
    mesinha(m, 0.46, 0.4, 0.52, e.madeira);
    m.em(-0.1, 0, -0.05, 0, () => abajur(m, 0.52, '#f2d9a8'));
    // telefone
    m.mat('liso', 0, { brilho: 0.5 });
    m.bloco([0.16, 0.05, 0.14], [0.12, 0.52, 0.06], '#d9cfb4');
    m.bloco([0.2, 0.035, 0.045], [0.12, 0.585, 0.02], '#d9cfb4');
    m.disco(0.045, [0.12, 0.572, 0.08], '#5a5244', 12);
  });
}

const PEDIDOS: [string, string, string[], number][] = [
  ['Misto quente e suco', 'Rapidinho e gostoso', ['salgado', 'suco'], 900],
  ['Jantar do hotel', 'Prato feito com carne e refrigerante', ['carne_arroz', 'refri_lata'], 1800],
  ['Café com bolo', 'Para adoçar', ['cafe_leite', 'bolo'], 700],
];
/** A mesinha onde chega o serviço de quarto, e o pedido pelo telefone. */
function mesaDoQuarto(M: DoHotel, e: Estilo, q: IdQuarto, x: number, z: number, x0: number, z0: number, x1: number, z1: number, portaX: number): void {
  const { p } = M;
  const { m, ctx } = p;
  const o = p.origem;
  p.movel(x, z, 0, [0.8, 0.76, 0.7], () => mesaMadeira(m, 0.8, 0.7, 0.75, e.madeira, PANO.croche));
  const ry = q === 'suite' ? 0 : PI;
  const [cx, cz] = [x - Math.sin(ry) * 0.7, z - Math.cos(ry) * 0.68];
  p.poe(cx, cz, ry, () => cadeiraMadeira(m, e.madeira));
  const chao = p.em(0, 0, 0).y;
  const casa: Casa = { raiz: p.raiz, chao, area: [o.x + x0, o.z + z0, o.x + x1, o.z + z1], balcao: p.em(portaX, 0, q === 'suite' ? z1 - 0.6 : z0 + 0.6), quem: 'Camareira', cadeiras: [] };
  let falta = 0;
  let pediu: string[] | null = null;
  const come = () => {
    const porque = ctx.comer.porque(casa);
    if (porque) return ctx.hud.toast(porque, 4);
    const ids = pediu!;
    if (ctx.comer.senta(casa, ids)) pediu = null;
  };
  casa.cadeiras.push({ pos: p.assento('Cadeira', cx, 0.47, cz, ry, () => (pediu && !falta ? [{ label: 'Receber o pedido', run: come }] : ctx.openBag ? [{ label: 'Comer da sacola', run: () => ctx.openBag!() }] : []), 'Sentar à mesa', -0.66), yaw: ry, alto: chao + 0.758, longe: 0.47 });
  p.ponto('Telefone do quarto', x, 1.0, z, 1.5, () => (ocupado() ? [] : pediu && !falta ? [{ label: 'Receber o pedido', run: come }] : [{ label: 'Pedir serviço de quarto', run: () => {
    if (pediu) return ctx.hud.toast('Já está subindo!', 3);
    ctx.escolha.open('SERVIÇO DE QUARTO', `"Cozinha, pois não?" Você tem ${brl(ctx.wallet.cents)}.`, PEDIDOS.map(([nome, detalhe, ids, preco]) => ({ nome: `${nome}: ${brl(preco)}`, detalhe, cor: '#c2703f', botao: 'Pedir', faz: () => {
      if (!paga(ctx, 'Cozinha', preco)) return;
      for (const id of ids) ctx.wallet.addItem(id);
      pediu = ids;
      falta = 9;
      ctx.hud.toast('"Anotado! Já já a camareira bate aí."', 4);
    } })));
  } }]));
  p.cena.cada.push((dt) => {
    if (!falta) return;
    falta = Math.max(0, falta - dt);
    if (falta) return;
    ctx.audio.oneShot('bump', casa.balcao);
    ctx.hud.toast('Toc, toc! "Serviço de quarto!" Vá até a mesa para receber.', 6);
  });
}

/** Frigobar: bebida gelada mais cara que na bodega. */
function frigobar(M: DoHotel, x: number, z: number, ry: number): void {
  const { p } = M;
  const { m, ctx } = p;
  p.movel(x, z, ry, [0.5, 0.75, 0.5], () => {
    m.mat('liso', 0, { brilho: 0.35 });
    m.fofo([0.5, 0.74, 0.48], [0, 0, 0], '#efece2', { m: 4, quina: 14 });
    m.bloco([0.03, 0.22, 0.03], [0.19, 0.42, 0.25], '#8f9598', { tapa: false });
  });
  const nomes = { agua: 'Água gelada', refri_lata: 'Refrigerante em lata', bolo_choc: 'Bolo de chocolate' };
  p.ponto('Frigobar', x + Math.sin(ry) * 0.3, 0.7, z + Math.cos(ry) * 0.3, 1.1, () => [{ label: 'Abrir o frigobar', run: () => ctx.panel.open({
    title: 'FRIGOBAR', seller: 'Frigobar', greeting: 'Vai na conta do quarto.', placeId: `frigobar${p.s.id}`, products: [{ id: 'agua', preco: 200 }, { id: 'refri_lata', preco: 300 }, { id: 'bolo_choc', preco: 350 }].map((q) => ({ ...q, nome: nomes[q.id as 'agua'] })), wallet: ctx.wallet, fiadoLimit: 0, names: nomes,
  }) }]);
}

/** A suíte: cama enorme, sala de estar, banheira e a porta da varanda. */
function suite(M: DoHotel, e: Estilo): void {
  const { p } = M;
  const { m, ctx } = p;
  dormir(M, e, 'suite', 1.9, -5.8, -11.6, 'oeste', -1);
  M.quadro('quadro1', -6.99, -11.6, 'oeste', 1.9);
  M.tapete(-3.6, -11.6, 1.7, 2.4);
  M.tapete(0.2, -10.2, 1.9, 1.3, PANO.croche);
  // estar
  p.movel(0.2, -11.5, 0, [1.7, 0.42, 0.85], () => sofa(m, 1.7, 0.85, e.sofa));
  const tv = new TubeTV(p.ctx, p.em(0.35, 0, -8.6), PI, true);
  p.solido(1.6, 1.3, 0.6, 0.35, -8.6);
  for (const x of [-0.2, 0.6]) seat(p.ctx, 'Sofá', p.em(x, 0.48, -11.42), 0, () => tv.actions());
  p.poe(1.29, -11.4, -PI / 2, () => arCondicionado(m), 2.05);
  frigobar(M, 1.02, -12.8, -PI / 2);
  mesaDoQuarto(M, e, 'suite', -4.0, -8.75, -7, -14.4, 1.3, -8.2, -2.15);
  M.cortina('suite', 'norte', -3.4, 4.6, 1.7, 1.55, e.cortina);
  M.vaso(0.9, -13.9, 1.3);
  M.vaso(-6.6, -13.9, 1.2);
  // banheira no canto, com a espuma
  p.movel(-6.1, -9.9 + 0.35, 0, [1.6, 0.56, 0.8], () => {
    m.mat('ceramica', 0, { brilho: 0.6 });
    m.bloco([1.6, 0.55, 0.05], [0, 0, 0.38], '#ffffff', { faces: 'ftcde' });
    m.bloco([1.6, 0.55, 0.05], [0, 0, -0.38], '#ffffff', { faces: 'ftcde' });
    for (const s of [-1, 1]) m.bloco([0.06, 0.55, 0.8], [s * 0.77, 0, 0], '#ffffff', { faces: 'ftcde' });
    m.mat('liso', 0, { brilho: 0.7 });
    m.quad([-0.75, 0.42, 0.36], [0.75, 0.42, 0.36], [0.75, 0.42, -0.36], [-0.75, 0.42, -0.36], '#8fd4e6');
    m.mat('tecido');
    for (let i = 0; i < 21; i++) m.fofo([0.46, 0.07 + (i % 3) * 0.02, 0.4], [-0.58 + (i % 7) * 0.17 + (i % 2) * 0.03, 0.39, Math.floor(i / 7) * 0.16 - 0.16], '#ffffff', { m: 3, quina: 2, tapa: false });
    m.mat('inox');
    m.cano([[0.72, 0.55, 0], [0.72, 0.78, 0], [0.5, 0.78, 0], [0.5, 0.7, 0]], 0.02, '#d9b45a', 6);
  });
  p.ponto('Banheira', -6.1, 0.8, -9.1, 1.2, () => (ocupado() ? [] : [{ label: 'Tomar banho de banheira', run: () => {
    passaTempo(ctx, 'Que água morninha...', 40, 18, () => {
      ctx.needs?.add('higiene', 100);
      ctx.needs?.add('energia', 15);
      return 'Limpo, cheiroso e com os dedos enrugados.';
    });
  } }]));
}

/** Aquário com peixinhos de verdade nadando. */
export function aquario(p: Planta, x: number, z: number): void {
  const { m } = p;
  p.movel(x, z, -PI / 2, [1.3, 1.45, 0.45], () => {
    m.mat('madeira', 0, { gira: true });
    m.bloco([1.34, 0.75, 0.46], [0, 0, 0], '#b98d62');
    m.bloco([1.34, 0.07, 0.46], [0, 1.4, 0], '#b98d62');
    m.mat('liso', 0, { brilho: 0.1 });
    m.bloco([1.28, 0.05, 0.4], [0, 0.75, 0], '#e6cf9a');
    m.quad([-0.64, 0.78, -0.2], [0.64, 0.78, -0.2], [0.64, 1.4, -0.2], [-0.64, 1.4, -0.2], '#2f86b8');
    m.mat('tecido');
    for (let i = 0; i < 6; i++) m.fofo([0.05, 0.2 + (i % 3) * 0.1, 0.05], [-0.52 + i * 0.21, 0.78, -0.1 + (i % 2) * 0.1], i % 2 ? '#3f9a4a' : '#e8743a', { m: 3, quina: 2, tapa: false });
  });
  const vidro = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 1.28), new THREE.MeshLambertMaterial({ color: '#7fd0ee', transparent: true, opacity: 0.32, depthWrite: false, emissive: '#1f6f96', emissiveIntensity: 0.5 }));
  vidro.position.copy(p.em(x, 1.09, z));
  vidro.renderOrder = 2;
  p.alvo.add(vidro);
  const corpo = new THREE.SphereGeometry(1, 8, 6).scale(0.02, 0.035, 0.06);
  const cauda = new THREE.ConeGeometry(0.035, 0.05, 4).rotateX(PI / 2).scale(0.3, 1, 1).translate(0, 0, -0.075);
  const peixes = ['#ff8a2a', '#ffd23a', '#ff5a6a', '#8a6aff'].map((cor, i) => {
    const mat = new THREE.MeshLambertMaterial({ color: cor, emissive: cor, emissiveIntensity: 0.35 });
    const g = new THREE.Group().add(new THREE.Mesh(corpo, mat), new THREE.Mesh(cauda, mat));
    p.alvo.add(g);
    return { g, i };
  });
  const c = p.em(x, 1.08, z);
  let t = 0;
  p.cena.cada.push((dt) => {
    t += dt;
    for (const { g, i } of peixes) {
      const a = t * (0.5 + i * 0.13) + i * 1.7;
      g.position.set(c.x + Math.cos(a * 1.3) * 0.1, c.y + Math.sin(a * 0.7 + i) * 0.18, c.z + Math.sin(a) * 0.48);
      g.rotation.y = (Math.cos(a) > 0 ? 0 : PI) + Math.sin(t * 9 + i) * 0.2;
    }
  });
  p.ponto('Aquário', x - 0.3, 1.1, z, 1.3, () => [{ label: 'Olhar os peixes', run: () => { p.ctx.needs?.add('diversao', 4); p.ctx.hud.toast('O amarelinho é o mais ligeiro. Dá uma paz...', 4); } }]);
}

/** Piano de armário da recepção: dá para arranhar umas notas. */
function piano(p: Planta, x: number, z: number): void {
  const { m } = p;
  p.movel(x, z, -PI / 2, [1.45, 1.2, 0.6], () => {
    m.mat('liso', 0, { brilho: 0.7 });
    m.bloco([1.45, 1.2, 0.34], [0, 0, -0.12], '#2a1610');
    m.bloco([1.45, 0.12, 0.3], [0, 0.62, 0.18], '#2a1610');
    m.bloco([1.5, 0.04, 0.4], [0, 1.2, -0.11], '#3a2016');
    for (const s of [-1, 1]) m.bloco([0.07, 0.62, 0.07], [s * 0.66, 0, 0.26], '#2a1610');
    m.bloco([1.3, 0.02, 0.16], [0, 0.74, 0.2], '#fbf8ee', { tapa: false });
    for (let i = 0; i < 24; i++) if (![2, 6].includes(i % 7)) m.bloco([0.022, 0.018, 0.09], [-0.6 + i * 0.052, 0.76, 0.165], '#151515', { tapa: false });
    m.mat('panos', PANO.croche, { brilho: 0 });
    m.quad([-0.5, 1.245, 0.08], [0.5, 1.245, 0.08], [0.5, 1.245, -0.28], [-0.5, 1.245, -0.28], '#ffffff');
  });
  p.poe(x - 0.72, z, -PI / 2, () => { m.mat('liso', 0, { brilho: 0.4 }); m.bloco([0.6, 0.06, 0.34], [0, 0.42, 0], '#7a1f1a'); for (const a of [-0.25, 0.25]) for (const b of [-0.12, 0.12]) m.bloco([0.05, 0.42, 0.05], [a, 0, b], '#2a1610', { faces: 'ftde', tapa: false }); });
  let n = 0;
  p.assento('Piano', x - 0.72, 0.49, z, PI / 2, () => [{ label: 'Tocar piano', run: () => { p.ctx.audio.oneShot((['bell', 'sino', 'moeda'] as const)[n % 3], p.em(x, 1, z)); p.ctx.needs?.add('diversao', 2); p.ctx.hud.toast(['Saiu um "Parabéns pra você" meio torto.', 'O hóspede do sofá fingiu que gostou.', 'Opa, essa foi bonita!'][n++ % 3], 3); } }]);
}

/** Relógio de pé, com o pêndulo e a hora certa. */
function relogioDePe(p: Planta, x: number, z: number): void {
  const { m } = p;
  p.movel(x, z, -PI / 2, [0.5, 2.1, 0.36], () => {
    m.mat('madeira');
    m.bloco([0.5, 0.35, 0.34], [0, 0, 0], '#4a2a18');
    m.bloco([0.4, 1.2, 0.28], [0, 0.35, 0], '#4a2a18');
    m.bloco([0.5, 0.5, 0.34], [0, 1.55, 0], '#4a2a18');
    m.mat('liso', 0, { brilho: 0.4 });
    m.bloco([0.26, 1.0, 0.004], [0, 0.45, 0.142], '#1d120c', { tapa: false });
  });
  p.poe(x - 0.172, z, -PI / 2, () => { m.mat('liso', 0, { brilho: 0.2 }); m.em(0, 1.8, 0, 0, () => m.disco(0.19, [0, 0, 0], '#fbf3dc', 20), PI / 2); });
  const pecas = (w: number, h: number, cor: string) => {
    const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), new THREE.MeshLambertMaterial({ color: cor }));
    q.rotation.order = 'YXZ';
    q.rotation.y = -PI / 2;
    p.alvo.add(q);
    return q;
  };
  const [hora, minuto] = [pecas(0.022, 0.1, '#1d1d1d'), pecas(0.014, 0.15, '#1d1d1d')];
  hora.position.copy(p.em(x - 0.178, 1.8, z));
  minuto.position.copy(p.em(x - 0.18, 1.8, z));
  const pendulo = new THREE.Group();
  const latao = new THREE.MeshLambertMaterial({ color: '#d9b45a', emissive: '#5a4210' });
  pendulo.add(new THREE.Mesh(new THREE.PlaneGeometry(0.016, 0.62).translate(0, -0.31, 0), latao), new THREE.Mesh(new THREE.CircleGeometry(0.075, 16).translate(0, -0.66, 0.001), latao));
  pendulo.rotation.order = 'YXZ';
  pendulo.rotation.y = -PI / 2;
  pendulo.position.copy(p.em(x - 0.15, 1.4, z));
  p.alvo.add(pendulo);
  let t = 0;
  p.cena.cada.push((dt) => {
    t += dt;
    pendulo.rotation.z = Math.sin(t * PI) * 0.12;
    const h = p.ctx.clock.hour;
    hora.rotation.z = (-h * PI) / 6;
    minuto.rotation.z = -(h % 1) * PI * 2;
  });
}
