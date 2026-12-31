import { PALETES } from '../../trabalhos/oficios/paletes';
import type { Action } from '../../interaction/Interaction';
import { COMPANHIA, type ContaDaCasa, type Household } from '../../economy/Household';
import type { Opcao } from '../../ui/Escolha';
import { brl } from '../../economy/Wallet';
import type { Parte } from '../../visual/pecas';
import type { Look } from '../../player/CharacterModel';
import { inteiro, type Dados } from '../../core/Salvo';
import lojas from '../../data/lojas.json';
import { greeting } from '../Bodega';
import { ocupado, paga, passaTempo, sorteia } from '../comercio/util';
import { abajur, botijao, cama, mesinha, sofa, tapete } from '../dentro/casa';
import {
  aparelhoDePressao, arCondicionado, balancaDeColuna, bancadaDeLan, bebedouro, bufe, cadeiraDeSalao, cadeiraGiratoria, churrasqueira, computador, cruz, estanteDeFitas, gondola, lavaCabelo,
  mesaDeUnha, neon, penteadeira, pilhaDePratos, recepcao, revistas, secadorDePe, sinuca, suporteDeTv, temperos, tvLigada, videocassete,
} from '../dentro/comercio';
import { bandeja, bolo, cestoDePaes, coifa, maquinaDeCafe, panela, paoDoce } from '../dentro/cozinha';
import { PACOTE } from '../dentro/embalagens';
import type { Cor, Molde } from '../dentro/molde';
import {
  COMIDA, PAINEL, PANO, QUADRO, TELA, balanca, balcao, cadeiraMadeira, cadeiraPlastica, caixaDeSom, caixaRegistradora, copo, engradado, estante, etiquetas, freezer, garrafao, geladeiraDeVidro, lixeira,
  mesaMadeira, mesaPlastica, planta, prato, quadro, radioVelho, sacoAberto, sacoDeitado, tamborete, vassoura,
} from '../dentro/moveis';
import { SORTIMENTO, capa, enche } from '../dentro/produtos';
import {
  altar, arara, armarios, arquivo, balcaoRefrigerado, bancadaDeOficina, bancoDeIgreja, biombo, caixas, caixoteDeFruta, canos, carnes, carteira, compressor, cruzDeMadeira, escrivaninha, esteira, estanteDeDeposito,
  estanteDeSapatos, fornoALenha, fornoDeFarinha, ganchos, guiche, longarina, lousa, maca, manequim, maquina, palco, palete, pizza, pneuEmPe, pneus, pulpito, quadroDeChaves, refletores, sorvetes, tambor, tijolos,
} from '../dentro/servicos';
import { cozinhaDaPizzaria, cozinhaDoBar, cozinhaDoRestaurante } from '../../trabalhos/cozinha/casas';
import { cantoDosDrinques, chapa, chopeira, cubas, tabuaDePizza } from '../../trabalhos/cozinha/moveis';
import { DIVISA, LOJA } from '../../trabalhos/mercado/dados';
import { Loja } from '../../trabalhos/mercado/Loja';
import { LICEU, type MedidaDaPlanta, type Planta } from './Planta';
import { moradia } from '../../imoveis/casas';
import { corretora } from '../../imoveis/corretora';
import { liceu } from '../../escola/liceu';
import { atende, type Servico } from './dados';
import { AVENTAL, FARDA, JALECO, Mesas, PRATOS, atividade, cadeira, deGraca, dono, fala, vende } from './usos';

/** O que os serviços guardam do jogador (vai no jogo salvo). */
export class Ficha {
  /** Minutos de lan house já pagos. */
  credito = 0;
  /** Aulas do supletivo e o dia da última. */
  aulas = 0;
  ultimaAula = -1;
  /** Último dia de cada bico, pelo número do serviço. */
  bicos: Record<string, number> = {};
  /** Dia da última consulta. */
  consulta = -1;

  guarda(): Dados {
    return { credito: this.credito, aulas: this.aulas, ultimaAula: this.ultimaAula, consulta: this.consulta, bicos: { ...this.bicos } };
  }
  volta(d: Dados): void {
    this.credito = inteiro(d.credito, 0, 0, 6000);
    this.aulas = inteiro(d.aulas, 0, 0, 99);
    this.ultimaAula = inteiro(d.ultimaAula, -1, -1);
    this.consulta = inteiro(d.consulta, -1, -1);
    this.bicos = Object.fromEntries(Object.entries((d.bicos ?? {}) as Record<string, unknown>).map(([k, v]) => [k, inteiro(v, -1, -1)]));
  }
  /** Quem terminou o supletivo ganha um pouco mais nos bicos. */
  get diploma(): boolean {
    return this.aulas >= AULAS;
  }
}
export const AULAS = 5;

export interface Jogo {
  ficha: Ficha;
  household: Household;
}

export interface Tipo {
  medida: (s: Servico, r: number) => Omit<MedidaDaPlanta, 'porta'>;
  monta: (p: Planta, j: Jogo) => void;
}

const PI = Math.PI;
const INOX = '#dfe3e6';
const um = <T,>(l: readonly T[], r: number): T => l[Math.floor(r * l.length) % l.length];

const PISOS: [MedidaDaPlanta['piso'][0], Cor][] = [['ceramica', '#e6d3b4'], ['granilite', '#d8d2c4'], ['ceramica', '#d9c9b8'], ['caquinho', '#c4562f'], ['vermelhao', '#a63a26']];
const TINTAS: [Cor, Cor][] = [['#4f8f86', '#eaf2ec'], ['#c2703f', '#fbeed8'], ['#3f6fa8', '#eaf0f6'], ['#7a9a4a', '#f3f5e2'], ['#b5532c', '#fdf0dc'], ['#8a5a8a', '#f6ecf4']];
const pinta = (r: number): MedidaDaPlanta['paredes'] => {
  const [baixo, cima] = um(TINTAS, r * 7.7);
  return [{ ate: 1.15, mat: 'tinta', cor: baixo }, { ate: 1.2, mat: 'tinta', cor: '#ffffff' }, { mat: 'tinta', cor: cima }];
};
const azulejo = (alto: number, faixa: Cor, cima: Cor): MedidaDaPlanta['paredes'] => [{ ate: alto, mat: 'azulejo', cor: '#ffffff' }, { ate: alto + 0.1, mat: 'azulejo', cor: faixa }, { mat: 'tinta', cor: cima }];
/** Lâmpadas em grade: `nx` por `nz`. */
const luzes = (W: number, D: number, nx: number, nz: number): [number, number][] =>
  Array.from({ length: nx * nz }, (_, i) => [((i % nx) - (nx - 1) / 2) * (W / nx), -D * ((Math.floor(i / nx) + 0.5) / nz)]);

// ------------------------------------------------------------------ peças que se repetem

/** Prateleiras de mercadoria encostadas na parede. */
function prateleira(p: Planta, x: number, z: number, ry: number, w: number, filas: (keyof typeof SORTIMENTO)[], h = 2.15, cor: Cor = '#a9784a', d = 0.36): void {
  const { m } = p;
  const passo = (h - 0.3) / 5;
  const ys = [0, 1, 2, 3, 4].map((i) => 0.22 + i * passo);
  p.movel(x, z, ry, [w, h, d], () => {
    estante(m, w, d, h, ys, 'compensado', cor);
    ys.forEach((y, i) => {
      enche(m, SORTIMENTO[filas[i % filas.length]], -w / 2 + 0.08, w / 2 - 0.08, y + 0.026, 0.04, p.s.id * 13 + Math.round(x * 7) + i * 5, 0.08);
      if (i % 2 === 0) etiquetas(m, -w / 2 + 0.1, w / 2 - 0.1, y + 0.012, d / 2 - 0.008, Math.max(3, Math.round(w * 2)));
    });
  });
}

/** Geladeira de porta de vidro com refrigerantes. */
function bebidas(p: Planta, x: number, z: number, ry: number, w = 0.8): void {
  const { m, vidro } = p;
  p.movel(x, z, ry, [w, 1.95, 0.66], () => geladeiraDeVidro(m, vidro, w, 0.66, 1.95, (t, a, b, y, zz, i) => enche(t, SORTIMENTO.refris, a, b, y, zz, p.s.id * 3 + i, 0.05)), true);
}

function mesaDeBar(p: Planta, x: number, z: number, cor: Cor, mesas: Mesas | null, ocupada: number): void {
  const { m } = p;
  p.mesas.push({ x, z, alto: 0.72, assento: 0.45, ocupada: ocupada > 0 });
  p.movel(x, z, 0, [0.72, 0.72, 0.72], () => {
    mesaPlastica(m, cor);
    if (ocupada) {
      copo(m, -0.15, 0.72, 0.1, '#e8b03a');
      copo(m, 0.17, 0.72, -0.08, '#e8b03a');
      m.em(0.02, 0.72, 0, 0, () => enche(m, SORTIMENTO.bebidas, -0.06, 0.06, 0, 0, 5, 0));
    }
  });
  [[-0.68, 0], [0.68, 0], [0, 0.7], [0, -0.7]].forEach(([dx, dz], i) => {
    const ry = Math.atan2(-dx, -dz);
    p.poe(x + dx, z + dz, ry, () => cadeiraPlastica(m, cor));
    p.coluna(0.2, 0.44, x + dx, z + dz);
    if (i < ocupada) p.fregues(x + dx, z + dz, ry, i ? 'sentado' : 'domino', 0.45);
    else if (mesas) mesas.lugar(x + dx, z + dz, ry, 0.46);
    else cadeira(p, x + dx, z + dz, ry, 0.46, 0.722, 0.47, () => sentado(p), -0.66);
  });
}

function mesaDeJantar(p: Planta, x: number, z: number, pano: number, mesas: Mesas, ocupada: boolean): void {
  const { m } = p;
  p.mesas.push({ x, z, alto: 0.758, assento: 0.46, ocupada });
  p.movel(x, z, 0, [0.92, 0.76, 0.92], () => {
    mesaMadeira(m, 0.92, 0.92, 0.75, '#7a4a28', pano);
    if (!ocupada) temperos(m, 0.758);
    else {
      prato(m, -0.24, 0.758, 0, [COMIDA.arroz, COMIDA.feijao, COMIDA.frango]);
      prato(m, 0.24, 0.758, 0, PRATOS);
      copo(m, -0.12, 0.758, -0.24, '#f2a62a');
      copo(m, 0.14, 0.758, 0.24, '#8a4a22');
    }
  });
  for (const [dx, dz] of [[-0.72, 0], [0.72, 0], [0, 0.74], [0, -0.74]]) {
    if (ocupada && dz) continue;
    const ry = Math.atan2(-dx, -dz);
    p.poe(x + dx, z + dz, ry, () => cadeiraMadeira(m, '#8a5230'));
    p.coluna(0.2, 0.45, x + dx, z + dz);
    if (ocupada) p.fregues(x + dx, z + dz, ry, 'come', 0.46);
    else mesas.lugar(x + dx, z + dz, ry, 0.47);
  }
}

/** Sentado à mesa: pede daqui mesmo ou come o que trouxe. */
const sentado = (p: Planta): Action[] => [...(ocupado() || !p.s.dados?.produtos || !atende(p.s, p.ctx.clock) ? [] : [{ label: 'Pedir', run: vende(p, p.em(0, 1, -4)) }]), ...comerDaSacola(p)];
const comerDaSacola = (p: Planta): Action[] => (p.ctx.openBag && !ocupado() ? [{ label: 'Comer da sacola', run: () => p.ctx.openBag!() }] : []);

/** Balcão com caixa registradora e quem atende atrás. */
function caixa(p: Planta, x: number, z: number, w: number, corpo: [MedidaDaPlanta['piso'][0], Cor], tampo: [MedidaDaPlanta['piso'][0], Cor], roupa: Parameters<typeof dono>[3], principal: () => Action[], enfeite?: (m: Molde) => void): void {
  const { m } = p;
  p.movel(x, z, 0, [w, 1.05, 0.6], () => {
    balcao(m, w, 0.6, 1.02, corpo, tampo, { almofadas: corpo[0] === 'madeira' });
    m.em(-w / 2 + 0.42, 1.02, -0.04, PI, () => caixaRegistradora(m));
    enfeite?.(m);
  });
  const d = dono(p, x - w / 2 + 1.0, z - 0.75, roupa);
  fala(p, x - w / 2 + 1.0, z + 0.15, () => (d.aqui ? principal() : []));
}

const quadros = (p: Planta, lista: [id: number, x: number, y: number, z: number, ry: number, w: number, h: number][]) => {
  for (const [id, x, y, z, ry, w, h] of lista) p.poe(x, z, ry, () => quadro(p.m, id, w, h), y);
};

// ------------------------------------------------------------------ comércio

const bodega: Tipo = {
  medida: (_s, r) => ({ W: 7, D: 7.6, H: 3.1, piso: um(PISOS, r), paredes: pinta(r), teto: ['forro', '#f3ead8'], luzes: luzes(7, 7.6, 1, 2), forca: 4.4, som: ['radio', 0.25, 2.4, -5.6], fresco: true }),
  monta: (p) => {
    const { m } = p;
    const { W, D } = p.o;
    const abre = vende(p, p.em(0, 1, -5));
    caixa(p, 0.55, -5.2, 4.6, ['madeira', '#8a5a32'], ['madeira', '#b98a55'], undefined, () => [{ label: 'Comprar', run: abre }], () => {
      m.em(0.2, 1.02, 0, 0, () => balanca(m, '#d9dde0'));
      enche(m, SORTIMENTO.mercearia, 0.8, 2.0, 1.021, 0.1, p.s.id, 0.05);
    });
    prateleira(p, -1.1, -D + 0.2, 0, 2.2, ['graos', 'mercearia', 'limpeza']);
    prateleira(p, 1.15, -D + 0.2, 0, 2.2, ['bebidas', 'mercearia', 'graos']);
    p.poe(2.7, -D + 0.3, -0.3, () => { m.em(0, 0, 0, 0, () => tamborete(m, 0.9, ['madeira', '#8a5a32'], '#5a4a3a')); m.em(0, 0.9, 0, 0, () => radioVelho(m, '#8a4a2a')); });
    prateleira(p, -W / 2 + 0.2, -3.6, PI / 2, 2.6, ['limpeza', 'perfumaria', 'mercearia'], 1.9);
    p.movel(W / 2 - 0.42, -3.0, -PI / 2, [1.5, 0.9, 0.7], () => { freezer(m, 1.5, 0.7, 0.88, '#f4f6f4', PAINEL.picole); m.mat('liso', 0, { brilho: 0.5 }); m.bloco([1.46, 0.04, 0.66], [0, 0.88, 0], '#dfe8ee', { faces: 'ftdec', tapa: false }); });
    p.ponto('Freezer de picolé', W / 2 - 0.95, 0.9, -3.0, 1.1, () => [{ label: 'Ver o que tem', run: abre }]);
    bebidas(p, W / 2 - 0.36, -4.3, -PI / 2);
    [[-1.4, -1.3, COMIDA.feijao, '#c9b28a'], [-2.0, -1.2, COMIDA.arroz, '#d8c8a8'], [-2.6, -1.35, COMIDA.farofa, '#bfa77c']].forEach(([x, z, g, c]) => { p.poe(x as number, z as number, 0, () => sacoAberto(m, 0.24, 0.55, c as string, g as number)); p.coluna(0.24, 0.55, x as number, z as number); });
    [0, 1].forEach((i) => p.poe(2.95, -1.0 - i * 0.01, 0, () => engradado(m, i ? '#c62828' : '#f2b705'), i * 0.3));
    p.solido(0.4, 0.6, 0.5, 2.95, -1.0);
    p.poe(2.4, -1.05, 0.2, () => garrafao(m));
    p.coluna(0.15, 0.45, 2.4, -1.05);
    p.poe(-W / 2 + 0.25, -6.1, 0.4, () => vassoura(m, '#c0392b', '#d9b87a'));
    quadros(p, [[QUADRO.calendario, 2.6, 1.7, -D + 0.01, 0, 0.44, 0.58], [QUADRO.santo, W / 2 - 0.01, 1.75, -5.9, -PI / 2, 0.4, 0.5], [QUADRO.verdao, -W / 2 + 0.01, 1.7, -1.6, PI / 2, 0.55, 0.55]]);
    p.ventilador(0, -3);
    p.pega.push(p.em(-2.7, 0, -6.0));
    p.entrega.push(p.em(-2.5, 0, -2.4));
    if (p.r() < 0.6) p.fregues(1.6, -4.2, PI * 0.95, 'olha');
  },
};

const supermercado: Tipo = {
  medida: () => ({ ...LOJA, piso: ['ceramica', '#f0efe8'], paredes: [{ ate: 2.3, mat: 'tinta', cor: '#ffffff' }, { ate: 2.75, mat: 'tinta', cor: '#d6322a' }, { mat: 'tinta', cor: '#f7f6f0' }], teto: ['forro', '#ffffff'], luzes: [...luzes(LOJA.W, -DIVISA.z, 3, 3), [-4.4, -15.9], [0, -15.9], [4.6, -15.9]], lampada: '#f6faff', forca: 5, fresco: true }),
  monta: (p) => {
    const loja = new Loja(p);
    p.ctx.mercado?.liga(loja);
  },
};

const padaria: Tipo = {
  medida: (_s, r) => ({ W: 8, D: 8, H: 3.2, piso: ['ceramica', '#efe3cc'], paredes: azulejo(1.4, um(['#d9742a', '#b5532a', '#c79a3a'], r * 9), '#fdf0d8'), teto: ['forro', '#fffaf0'], luzes: luzes(8, 8, 2, 2), lampada: '#fff0d6', forca: 4.2, fresco: true }),
  monta: (p) => {
    const { m, vidro } = p;
    const { W, D } = p.o;
    const abre = vende(p, p.em(-1, 1, -5));
    p.movel(-1.4, -4.9, 0, [2.6, 1.2, 0.8], () =>
      balcaoRefrigerado(m, vidro, 2.6, () => {
        for (let i = 0; i < 3; i++) m.em(-0.85 + i * 0.85, 0, 0, 0, () => {
          bandeja(m, 0.72, 0.5);
          if (i === 0) for (let k = 0; k < 8; k++) paoDoce(m, -0.24 + (k % 4) * 0.16, 0.03, k > 3 ? 0.12 : -0.08);
          else bolo(m, 0, 0.03, 0, 0.16, 0.1, i === 1 ? COMIDA.boloChoc : COMIDA.boloMilho);
        });
      }, '#f7efe0'), true);
    caixa(p, 1.55, -4.9, 2.9, ['azulejo', '#f8efdd'], ['granito', '#e6ddcb'], AVENTAL('#d9742a'), () => [{ label: 'Comprar', run: abre }], () => m.em(1.0, 1.02, 0, 0, () => maquinaDeCafe(m, '#b3201e')));
    // cestos de pão na parede de trás
    for (let i = 0; i < 3; i++) {
      p.movel(-2.5 + i * 1.5, -D + 0.35, 0, [1.4, 1.7, 0.55], () => {
        m.mat('madeira');
        for (const s of [-1, 1]) m.bloco([0.04, 1.75, 0.5], [s * 0.68, 0, 0], '#9a6a3a');
        for (const y of [0.45, 0.95, 1.45]) m.em(0, y, 0.02, 0, () => { m.bloco([1.34, 0.03, 0.5], [0, -0.03, 0], '#9a6a3a', { tapa: false }); cestoDePaes(m, 1.24, 0.42, 9, i * 3 + Math.round(y * 10)); }, 0.18);
      });
    }
    p.placa(['PÃO R$ 0,15 • CAFÉ R$ 0,60', 'BOLO R$ 1,00 A FATIA'], 1.7, 0.6, W / 2 - 0.02, 2.0, -4.4, -PI / 2, '#fff7df', '#7a1f12');
    p.placa(['PÃO QUENTINHO TODA HORA'], 3.4, 0.5, -1.0, 2.45, -D + 0.02, 0, '#7a1f12', '#ffd98a');
    prateleira(p, 2.8, -D + 0.2, 0, 1.8, ['mercearia', 'graos'], 1.9);
    for (const [x, z, o] of [[-2.7, -1.7, 1], [2.6, -1.8, 0], [2.6, -3.3, 0]]) mesaDeBar(p, x, z, '#f4f1ea', null, o);
    bebidas(p, -W / 2 + 0.36, -3.4, PI / 2);
    quadros(p, [[QUADRO.jangada, -W / 2 + 0.01, 2.0, -1.8, PI / 2, 0.9, 0.7], [QUADRO.relogio, 1.0, 2.55, -D + 0.01, 0, 0.36, 0.36]]);
    p.ventilador(0, -2.6);
    p.pega.push(p.em(3.4, 0, -6.4));
    p.entrega.push(p.em(-2.5, 0, -7), p.em(0.5, 0, -7));
  },
};

const bar: Tipo = {
  medida: (s, r) => ({ W: 8.4, D: 8.4, H: 3.2, piso: s.regiao === 'praia' ? ['madeira', '#b98a55'] : um(PISOS, r), paredes: s.regiao === 'praia' ? [{ mat: 'madeira', cor: '#c69a63' }] : pinta(r), teto: s.regiao === 'praia' ? ['palha', '#c9a86a'] : ['forro', '#efe2c8'], luzes: luzes(8.4, 8.4, 2, 1), lampada: '#ffe9c4', forca: 3.8, som: ['radio', 0.35, 3, -7], fresco: true }),
  monta: (p) => {
    const { m } = p;
    const { W, D } = p.o;
    const lanche = /Lanch/.test(p.s.nome);
    const abre = vende(p, p.em(0, 1, -6));
    caixa(p, 0, -6.2, 4.8, ['madeira', '#7a4a26'], ['madeira', '#a8703c'], undefined, () => [{ label: 'Pedir', run: abre }], () => {
      m.em(0.9, 1.02, 0, 0, () => { copo(m, 0, 0, 0); copo(m, 0.12, 0, 0.03); copo(m, 0.24, 0, -0.02); });
      if (lanche) m.em(1.7, 1.02, 0, 0, () => maquinaDeCafe(m, '#1f5fa8'));
      else {
        m.em(0, 1.02, -0.1, PI, () => chopeira(m));
        m.em(2.0, 1.02, -0.05, PI, () => cantoDosDrinques(m));
      }
    });
    for (let i = 0; i < 4; i++) { const x = -1.6 + i * 1.05; p.poe(x, -5.45, 0, () => tamborete(m, 0.74, ['tecido', '#a3271b'], '#3a3a3a')); p.coluna(0.16, 0.7, x, -5.45); }
    p.assento('Banquinho', 1.55, 0.76, -5.45, PI, () => comerDaSacola(p), 'Sentar', -0.7);
    prateleira(p, -0.9, -D + 0.2, 0, 3.2, ['bebidas', 'bebidas', 'mercearia'], 2.0, '#8a5a32');
    bebidas(p, 1.4, -D + 0.36, 0);
    bebidas(p, 2.25, -D + 0.36, 0);
    if (!lanche && p.s.id % 2) {
      p.movel(-W / 2 + 1.1, -3.0, PI / 2, [2.2, 0.85, 1.24], () => sinuca(m));
      p.ponto('Sinuca', -W / 2 + 2.0, 0.95, -3.0, 1.2, () => (ocupado() ? [] : [atividade(p, 'Jogar uma partida', 50, 'Na sinuca...', 25, 16, () => sorteia(['Matou a bola oito de tabela! Aplausos.', 'Suicidou a branca na última bola. Que raiva!', 'Partida longa, mas tu ganhou.']))]));
    } else {
      mesaDeBar(p, -2.7, -2.0, '#f2b705', null, 2);
      mesaDeBar(p, -2.7, -4.0, '#f2b705', null, 0);
    }
    mesaDeBar(p, 2.5, -1.9, '#c62828', null, 0);
    mesaDeBar(p, 2.5, -3.9, '#c62828', null, p.r() < 0.5 ? 2 : 1);
    if (!lanche) { p.poe(2.95, -D + 0.3, 0, () => lixeira(m, '#2f7d32', 0.18, 0.5)); p.coluna(0.18, 0.85, 2.95, -D + 0.3); }
    p.poe(3.3, -D + 0.02, 0, () => { suporteDeTv(m); m.em(0, 0, 0.28, 0, () => tvLigada(m, TELA.futebol)); }, 2.1);
    if (!lanche) { p.movel(W / 2 - 0.4, -D + 1.6, -PI / 2, [0.9, 0.9, 0.5], () => churrasqueira(m)); }
    p.poe(-W / 2 + 0.3, -D + 0.3, 0.6, () => caixaDeSom(m, 0.45, 0.9, 0.4));
    [0, 1, 2].forEach((i) => p.poe(-W / 2 + 0.35, -D + 1.3, 0, () => engradado(m, i % 2 ? '#f2b705' : '#c62828'), i * 0.3));
    p.solido(0.4, 0.9, 0.5, -W / 2 + 0.35, -D + 1.3);
    quadros(p, [[QUADRO.verdao, -W / 2 + 0.01, 1.8, -4.9, PI / 2, 0.7, 0.7], [QUADRO.forro, W / 2 - 0.01, 1.8, -2.8, -PI / 2, 0.7, 0.9], [QUADRO.cardapio, W / 2 - 0.01, 1.7, -5.2, -PI / 2, 0.8, 0.95]]);
    p.ventilador(0, -3.2);
    if (!lanche) cozinhaDoBar(p);
    p.pega.push(p.em(-3.2, 0, -7.4));
    p.entrega.push(p.em(-2.7, 0, -2.9), p.em(2.5, 0, -2.9));
  },
};

const salao: Tipo = {
  medida: (s) => {
    const barbearia = /Barbearia/.test(s.nome);
    return { W: 6.6, D: 7.4, H: 3.1, piso: barbearia ? ['hidraulico', '#ffffff'] : ['ceramica', '#f4eaea'], paredes: barbearia ? [{ ate: 1.1, mat: 'madeira', cor: '#6a4428' }, { ate: 1.16, mat: 'tinta', cor: '#c9a646' }, { mat: 'tinta', cor: '#e9efe9' }] : [{ ate: 1.0, mat: 'tinta', cor: um(['#8a5aa8', '#d9739f', '#3aa6a0'], s.id / 5) }, { ate: 1.06, mat: 'tinta', cor: '#ffffff' }, { mat: 'tinta', cor: '#fbf1f4' }], teto: ['forro', '#ffffff'], luzes: luzes(6.6, 7.4, 2, 1), lampada: '#fff4ec', forca: 4.6, fresco: true };
  },
  monta: (p) => {
    const { m } = p;
    const { W, D } = p.o;
    const barbearia = /Barbearia/.test(p.s.nome);
    const cor: Cor = barbearia ? '#7a1f1a' : '#2a2a2e';
    const cadeiras: [number, number][] = [[-1.35, 0], [1.35, 1]];
    for (const [x, i] of cadeiras) {
      p.movel(x, -D + 0.3, 0, [1.7, 0.8, 0.5], () => penteadeira(m, 1.7, barbearia ? '#6a4428' : '#ffffff'));
      p.poe(x, -D + 1.45, PI, () => cadeiraDeSalao(m, cor));
      p.coluna(0.3, 0.55, x, -D + 1.45);
      if (i) p.fregues(x, -D + 1.45, PI, 'sentado', 0.56);
    }
    const quem = dono(p, 0.15, -D + 1.7, barbearia ? JALECO : AVENTAL('#c2185b'));
    const abre = () => p.ctx.visual.salao({ titulo: p.s.nome.toUpperCase(), dono: p.s.dono, raiz: p.raiz, chao: p.origem.y, pos: cadeira, yaw: p.e * PI }, quem);
    const cadeira = p.assento('Cadeira de salão', -1.35, 0.57, -D + 1.45, PI, () => [{ label: 'Pedir um serviço', run: abre }], 'Sentar', -0.95);
    fala(p, 0.0, -D + 1.9, () => (quem.aqui ? [{ label: 'Pedir um serviço', run: abre }] : []), 2.0);
    if (barbearia) {
      p.poe(W / 2 - 0.25, -1.1, -PI / 2, () => { m.mat('liso', 0, { brilho: 0.5 }); for (let i = 0; i < 6; i++) m.cilindro(0.09, 0.09, 0.09, [0, 1.3 + i * 0.09, 0], ['#d6322a', '#ffffff', '#1f4fa8'][i % 3], { lados: 10, tapa: false }); });
    } else {
      p.movel(W / 2 - 0.45, -4.2, -PI / 2, [0.7, 0.9, 1.1], () => lavaCabelo(m, cor));
      p.poe(W / 2 - 0.5, -2.9, -PI / 2, () => secadorDePe(m, '#f2a0b8'));
      p.coluna(0.3, 1.4, W / 2 - 0.5, -2.9);
      p.movel(-W / 2 + 0.55, -4.3, PI / 2, [0.9, 0.75, 0.5], () => mesaDeUnha(m, '#ffffff'));
    }
    p.movel(-W / 2 + 0.5, -2.0, PI / 2, [1.7, 0.45, 0.8], () => sofa(m, 1.7, 0.8));
    p.assento('Sofá', -W / 2 + 0.55, 0.46, -1.65, PI / 2, () => [atividade(p, 'Ler uma revista', 0, 'Lendo a revista de fofoca...', 15, 7, () => 'O casal da novela se separou. Que babado!')]);
    p.fregues(-W / 2 + 0.55, -2.4, PI / 2, 'sentado', 0.46, () => p.ctx.clock.hour > 14);
    p.movel(-W / 2 + 1.5, -2.0, PI / 2, [0.7, 0.4, 0.45], () => { mesinha(m, 0.7, 0.45, 0.4, '#8a5a32'); m.em(0, 0.4, 0, 0, () => revistas(m, 5, p.s.id)); });
    prateleira(p, W / 2 - 0.2, -5.5, -PI / 2, 1.4, ['perfumaria'], 1.8, '#f1efe9', 0.3);
    p.poe(W / 2 - 0.35, -1.6, 0, () => planta(m, 0.9));
    quadros(p, [[QUADRO.cortes, -W / 2 + 0.01, 1.8, -4.2, PI / 2, 0.8, 1.0], [QUADRO.espelho, W / 2 - 0.01, 1.7, -2.2, -PI / 2, 0.5, 0.9], [QUADRO.alvara, 2.9, 1.7, -D + 0.01, 0, 0.4, 0.32]]);
    p.ventilador(0, -3.4);
    p.pega.push(p.em(2.6, 0, -6.4));
    p.entrega.push(p.em(0.9, 0, -4.6));
  },
};

const farmacia: Tipo = {
  medida: () => ({ W: 7.4, D: 7.8, H: 3.2, piso: ['ceramica', '#f4f6f2'], paredes: azulejo(1.2, '#2f9a55', '#f3f8f1'), teto: ['forro', '#ffffff'], luzes: luzes(7.4, 7.8, 2, 2), lampada: '#f4fbff', forca: 4.6, fresco: true }),
  monta: (p) => {
    const { m } = p;
    const { W, D } = p.o;
    const abre = vende(p, p.em(0, 1, -5));
    caixa(p, 0, -5.6, 5.4, ['compensado', '#f2f4f0'], ['liso', '#e2e8e4'], JALECO, () => [{ label: 'Comprar', run: abre }], () => m.em(1.4, 0, -0.05, PI, () => computador(m, TELA.mesa, 1.02, null)));
    for (const x of [-2.35, 0, 2.35]) prateleira(p, x, -D + 0.2, 0, 2.3, ['remedios'], 2.2, '#f1f4ef');
    p.poe(0, -D + 0.03, 0, () => cruz(m, 0.26), 2.75);
    p.movel(-0.2, -2.9, PI / 2, [2.2, 1.42, 0.7], () => gondola(m, 2.2, 1.42, (l) => { const ys = [0.14, 0.52, 0.9]; estante(m, 2.2, 0.32, 1.3, ys, 'liso', '#eef1ee'); ys.forEach((y, i) => enche(m, SORTIMENTO.perfumaria, -1.04, 1.04, y + 0.026, 0.05, 401 + l * 17 + i, 0.06)); }));
    prateleira(p, -W / 2 + 0.2, -3.0, PI / 2, 2.8, ['perfumaria', 'limpeza'], 1.5, '#eef1ee');
    p.movel(W / 2 - 0.45, -1.6, -PI / 2, [0.5, 1.7, 0.4], () => balancaDeColuna(m));
    p.ponto('Balança', W / 2 - 0.9, 1.2, -1.6, 1.1, () => [{ label: 'Subir na balança', run: () => p.ctx.hud.toast(`O ponteiro para em ${64 + Math.round(((p.ctx.needs?.fome ?? 60) - 50) / 12)},${Math.floor(Math.random() * 10)} kg.`) }]);
    p.movel(W / 2 - 0.4, -3.3, -PI / 2, [0.9, 0.74, 0.5], () => { mesinha(m, 0.9, 0.5, 0.72, '#e8ece8'); m.em(0, 0.72, 0, 0, () => aparelhoDePressao(m)); });
    p.ponto('Medir a pressão', W / 2 - 1.0, 0.9, -3.3, 1.1, () => [{ label: 'Medir a pressão (de graça)', run: () => pressao(p) }]);
    p.movel(W / 2 - 0.35, -4.3, -PI / 2, [0.34, 1.3, 0.34], () => bebedouro(m));
    deGraca(p, 'Bebedouro', 'Beber água', W / 2 - 0.8, -4.3, { sede: 25 }, 'Água geladinha, de graça.');
    p.poe(W / 2 - 0.01, -5.6, -PI / 2, () => arCondicionado(m), 2.3);
    quadros(p, [[QUADRO.saude, -W / 2 + 0.01, 2.1, -3.0, PI / 2, 0.9, 0.85], [QUADRO.fumar, W / 2 - 0.01, 1.8, -2.4, -PI / 2, 0.36, 0.36]]);
    p.pega.push(p.em(3.2, 0, -6.6));
    p.entrega.push(p.em(-2.6, 0, -3.4), p.em(0.9, 0, -2.6));
  },
};

function pressao(p: Planta): void {
  const n = p.ctx.needs;
  const alta = 12 + (n && n.energia < 30 ? 2 : 0) + (n && n.calor > 70 ? 1 : 0) - (n && n.sede < 25 ? 2 : 0);
  const recado = alta >= 14 ? 'Tá alta. Descansa um pouco e maneira no sal!' : alta <= 10 ? 'Tá baixa. Bebe água e toma um soro!' : 'Tá uma beleza, igual de menino!';
  p.ctx.clock.advance(5);
  p.ctx.hud.toast(`${p.s.dono}: "${alta} por ${alta >= 14 ? 9 : alta <= 10 ? 6 : 8}. ${recado}"`, 5);
}

const restaurante: Tipo = {
  medida: (_s, r) => ({ W: 10, D: 10, H: 3.4, piso: ['ceramica', um(['#dba981', '#c98a5a', '#e2c49a'], r * 5)], paredes: azulejo(1.1, '#b5532a', '#fce9c4'), teto: ['forro', '#fffaf0'], luzes: luzes(10, 10, 2, 2), lampada: '#fff0d6', forca: 4.2, fresco: true, som: ['radio', 0.12, 4, -8] }),
  monta: (p) => {
    const { m, vidro } = p;
    const { W, D } = p.o;
    const mesas = new Mesas(p);
    p.movel(-2.2, -6.2, 0, [3.6, 0.9, 0.72], () => bufe(m, vidro, [COMIDA.salada, COMIDA.arroz, COMIDA.baiao, COMIDA.feijao, COMIDA.macarrao, COMIDA.farofa, COMIDA.carne, COMIDA.peixe], '#8a4a22'), true);
    p.movel(0.35, -6.2, 0, [0.6, 0.88, 0.6], () => { m.mat('madeira', 0, { gira: true }); m.bloco([0.6, 0.86, 0.6], [0, 0, 0], '#8a4a22'); pilhaDePratos(m, -0.12, 0.87, 0, 14); pilhaDePratos(m, 0.14, 0.87, 0, 9); });
    caixa(p, 3.2, -6.4, 2.9, ['madeira', '#9a5a2e'], ['granito', '#e6ddcb'], AVENTAL('#b5532a'), () => [{ label: 'Pedir um prato', run: () => mesas.cardapio() }]);
    // cozinha à vista no fundo
    p.movel(-2.6, -D + 0.4, 0, [4.2, 0.95, 0.66], () => {
      balcao(m, 4.2, 0.62, 0.92, ['azulejo', '#f4f1ea'], ['inox', INOX]);
      [0.17, 0.15, 0.17].forEach((r, i) => panela(m, -1.85 + i * 0.42, 0.92, -0.06, r, r * 1.05, i % 2 ? '#cfd4d8' : '#b9bfc4', i === 1));
      m.em(-0.2, 0.92, 0, 0, () => { cubas(m, 0.8, [[COMIDA.arroz, '#ffffff'], [COMIDA.salada, '#ffffff'], [COMIDA.farofa, '#ffffff'], [COMIDA.macarrao, '#ffffff']]); });
      m.em(1.25, 0.92, 0, 0, () => chapa(m, 1.2));
      m.em(1.25, 1.95, -0.02, 0, () => coifa(m, 1.4, 0.66, p.o.H - 1.95));
    });
    p.poe(0.02, -D + 0.42, 0, () => lixeira(m, '#2f7d32', 0.18, 0.55));
    p.coluna(0.18, 0.85, 0.02, -D + 0.42);
    prateleira(p, 1.6, -D + 0.2, 0, 2.2, ['graos', 'mercearia'], 2.0);
    bebidas(p, 4.4, -D + 0.36, 0);
    p.ponto('Geladeira de bebidas', 4.3, 1.1, -D + 1.1, 1.2, () => [{ label: 'Comprar bebida', run: vende(p, p.em(4.3, 1, -D + 1)) }]);
    for (const [x, z, t, o] of [[-3.3, -1.9, PANO.xadrez, 0], [0, -2.6, PANO.azul, 1], [3.3, -1.9, PANO.frutas, 0], [-3.3, -4.2, PANO.frutas, 0], [3.3, -4.2, PANO.xadrez, 0]]) mesaDeJantar(p, x, z, t, mesas, !!o);
    quadros(p, [[QUADRO.cardapio, W / 2 - 0.01, 1.8, -3.1, -PI / 2, 1.0, 1.15], [QUADRO.jangada, -W / 2 + 0.01, 1.8, -1.9, PI / 2, 1.0, 0.76], [QUADRO.familia, -W / 2 + 0.01, 1.8, -4.2, PI / 2, 0.55, 0.55], [QUADRO.santo, 3.1, 1.9, -D + 0.01, 0, 0.42, 0.54]]);
    for (const x of [-W / 2 + 0.35, W / 2 - 0.35]) p.poe(x, -0.5, 0, () => planta(m, 0.95));
    p.ventilador(-2, -3.2);
    p.ventilador(2, -3.2);
    cozinhaDoRestaurante(p);
    p.pega.push(p.em(0.2, 0, -7.6));
    p.entrega.push(p.em(-2.1, 0, -3.0), p.em(1.7, 0, -3.1));
  },
};

const pizzaria: Tipo = {
  medida: () => ({ W: 9, D: 9.6, H: 3.4, piso: ['ceramica', '#8a3a24'], paredes: [{ ate: 1.2, mat: 'madeira', cor: '#7a4a28' }, { ate: 1.26, mat: 'tinta', cor: '#f2ead8' }, { mat: 'tinta', cor: '#f6e2b8' }], teto: ['forro', '#f7ecd6'], luzes: luzes(9, 9.6, 2, 2), lampada: '#ffe2b4', forca: 3.6, fresco: true, som: ['radio', 0.12, 3, -8] }),
  monta: (p) => {
    const { m } = p;
    const { W, D } = p.o;
    const mesas = new Mesas(p);
    p.movel(-2.7, -D + 0.85, 0, [1.8, 1.7, 1.55], () => fornoALenha(m));
    caixa(p, 1.4, -6.6, 4.4, ['madeira', '#7a3a1e'], ['granito', '#d9d2c4'], AVENTAL('#a3271b'), () => [{ label: 'Pedir uma pizza', run: () => mesas.cardapio() }], () => {
      pizza(m, 0.1, 1.02, 0, 0.2);
      pizza(m, 0.7, 1.02, 0.02, 0.2);
      m.em(1.6, 1.02, 0, 0, () => caixas(m, 1, 7, 0.4, 0.045, 0.4, ['#c69a63', '#d2ab78']));
    });
    p.movel(1.2, -D + 0.4, 0, [3.0, 0.95, 0.66], () => { balcao(m, 3.0, 0.62, 0.92, ['azulejo', '#f4f1ea'], ['inox', INOX]); m.em(-0.85, 0.92, 0, 0, () => cubas(m, 1.15, [[null, '#c23a22'], [null, '#f6d987'], [COMIDA.vinagrete, '#ffffff'], [COMIDA.carne, '#ffffff'], [COMIDA.salada, '#ffffff'], [COMIDA.frango, '#ffffff']])); m.em(0.12, 0.92, 0, 0, () => sacoDeitado(m, 0.42, 0.16, 0.3, '#efe6d2', PACOTE.farinha)); m.em(0.9, 0.92, 0.02, 0, () => tabuaDePizza(m)); });
    // a beirada de pedra na boca do forno, onde as pizzas assam, e a lixeira
    p.poe(-2.7, -D + 1.86, 0, () => { m.mat('granito', 0, { gira: true }); m.bloco([1.5, 0.07, 0.5], [0, 0.95, 0], '#8a8580', { tapa: false }); m.mat('ceramica'); for (const x of [-0.6, 0.6]) m.bloco([0.14, 0.95, 0.4], [x, 0, 0], '#b86a42', { tapa: false }); });
    p.solido(1.5, 1.0, 0.5, -2.7, -D + 1.86);
    p.poe(-1.05, -D + 0.35, 0, () => lixeira(m, '#2f7d32', 0.18, 0.55));
    p.coluna(0.18, 0.85, -1.05, -D + 0.35);
    p.ponto('Forno a lenha', -2.7, 1.3, -D + 1.9, 1.4, () => [{ label: 'Sentir o cheiro', run: () => p.ctx.hud.toast('Lenha de cajueiro e massa crocante... Deu fome!') }]);
    bebidas(p, W / 2 - 0.36, -7.6, -PI / 2);
    p.ponto('Geladeira de bebidas', W / 2 - 1.0, 1.1, -7.6, 1.1, () => [{ label: 'Comprar para levar', run: vende(p, p.em(3.5, 1, -7.6)) }]);
    for (const [x, z, o] of [[-2.9, -1.9, 0], [0.1, -2.6, 0], [3.0, -1.9, 1], [-2.9, -4.4, 0], [3.0, -4.4, 0]]) mesaDeJantar(p, x, z, PANO.xadrez, mesas, !!o);
    quadros(p, [[QUADRO.cardapio, W / 2 - 0.01, 1.85, -3.2, -PI / 2, 1.0, 1.15], [QUADRO.familia, -W / 2 + 0.01, 1.8, -3.1, PI / 2, 0.6, 0.6], [QUADRO.relogio, 3.4, 2.5, -D + 0.01, 0, 0.36, 0.36]]);
    p.placa(['FORNO A LENHA', 'MASSA FINA E BORDA RECHEADA'], 2.6, 0.62, 1.2, 2.3, -D + 0.02, 0, '#7a1f12', '#ffe2a8');
    p.ventilador(0, -4.2);
    cozinhaDaPizzaria(p);
    p.pega.push(p.em(3.2, 0, -8.6));
    p.entrega.push(p.em(-1.4, 0, -3.2), p.em(1.6, 0, -3.6));
  },
};

const lanhouse: Tipo = {
  medida: () => ({ W: 7.4, D: 9, H: 3.1, piso: ['ceramica', '#aab3c0'], paredes: [{ ate: 1.3, mat: 'tinta', cor: '#3a2a6a' }, { ate: 1.36, mat: 'tinta', cor: '#35e0b0' }, { mat: 'tinta', cor: '#d9dcec' }], teto: ['forro', '#eceff6'], rodape: '#1a1a34', luzes: luzes(7.4, 9, 1, 2), lampada: '#e8efff', forca: 3.6, fresco: true, som: ['fliper', 0.12, 0, -4] }),
  monta: (p, j) => {
    const { m } = p;
    const { W, D } = p.o;
    const L = lojas.lanhouse;
    const tempo = (n: number) => (n >= 60 ? `${Math.floor(n / 60)} h${n % 60 ? ` ${n % 60} min` : ''}` : `${n} min`);
    const uso = (): Action[] => {
      if (ocupado()) return [];
      if (j.ficha.credito < 30) return [{ label: 'Sem tempo: pague no balcão', run: () => p.ctx.hud.toast(`${p.s.dono}: "Compra um tempo aqui comigo que eu libero a máquina."`) }];
      const gasta = (texto: string, diversao: number, falas: string[]) => () => {
        if (passaTempo(p.ctx, texto, 30, diversao, () => `${sorteia(falas)} (Ainda tem ${j.ficha.credito ? tempo(j.ficha.credito) : 'nada'} de tempo.)`)) j.ficha.credito -= 30;
      };
      return [{ label: 'Jogar em rede (30 min)', run: gasta('Tiro Certo em rede...', 20, L.jogo) }, { label: 'Entrar na internet (30 min)', run: gasta('Navegando na internet...', 15, L.internet) }];
    };
    const PASSO = 0.96;
    for (const l of [-1, 1]) {
      const [x, ry, n] = [l * (W / 2 - 0.34), l < 0 ? PI / 2 : -PI / 2, 5];
      const z = -3.6;
      p.movel(x, z, ry, [n * PASSO, 1.2, 0.64], () => bancadaDeLan(m, n, PASSO, [TELA.tiro, TELA.papo, TELA.corrida, TELA.mesa, TELA.site], '#8a93a4'));
      for (let i = 0; i < n; i++) {
        const [sx, sz] = [x - l * 0.72, z + (i - (n - 1) / 2) * PASSO];
        p.poe(sx, sz, ry + PI, () => cadeiraGiratoria(m, ['#23508f', '#2a2d33', '#6a2a8a'][i % 3]));
        p.coluna(0.2, 0.46, sx, sz);
        if ((i * 3 + p.s.id + l) % 4 === 1) p.fregues(sx, sz, ry + PI, 'digita', 0.47);
        else p.assento('Computador', sx, 0.48, sz, ry + PI, uso, 'Sentar no computador', -0.62);
      }
    }
    p.movel(0, -7.4, 0, [2.6, 1.1, 0.6], () => { recepcao(m, 2.6, '#3a2a6a', '#d9dde2'); m.em(-0.4, 0, -0.02, PI, () => computador(m, TELA.mesa, 0.77, null)); enche(m, SORTIMENTO.mercearia.slice(2), 0.2, 1.2, 1.116, 0.24, 15, 0.1); });
    p.placa(['R$ 1,50 A HORA', 'MEIA HORA R$ 0,75'], 1.9, 0.52, 0, 0.62, -7.08, 0, '#ffffff', '#3a2a6a');
    const quem = dono(p, 0.55, -8.15);
    const abre = () =>
      p.ctx.panel.open({
        title: p.s.nome.toUpperCase(), seller: p.s.dono, greeting: j.ficha.credito ? `Tu ainda tem ${tempo(j.ficha.credito)} de tempo.` : 'Quanto tempo tu quer?', placeId: `servico${p.s.id}`, products: L.produtos, wallet: p.ctx.wallet, fiadoLimit: 0, names: {}, servico: 'tempo',
        rodape: j.ficha.credito ? `Tempo comprado: ${tempo(j.ficha.credito)}` : 'Nenhum tempo comprado.',
        onBuy: (q) => { j.ficha.credito += L.produtos.find((e) => e.id === q.id)?.minutos ?? 0; p.ctx.hud.toast(`${p.s.dono}: "Liberado! ${tempo(j.ficha.credito)}. Pode sentar em qualquer máquina livre."`, 5); },
      });
    fala(p, 0.3, -7.1, () => (quem.aqui ? [{ label: 'Comprar tempo', run: abre }] : []));
    bebidas(p, -W / 2 + 0.36, -7.4, PI / 2);
    p.poe(W / 2 - 0.01, -7.2, -PI / 2, () => arCondicionado(m), 2.2);
    quadros(p, [[QUADRO.jogo, -1.8, 1.7, -D + 0.01, 0, 0.8, 1.0], [QUADRO.lancamento, 2.2, 1.7, -D + 0.01, 0, 0.6, 0.8], [QUADRO.fumar, W / 2 - 0.01, 1.7, -8.0, -PI / 2, 0.4, 0.4]]);
    for (const l of [-1, 1]) p.poe(l * (W / 2 - 0.03), -3.6, 0, () => neon(m, [0, 0, -2.6], [0, 0, 2.6], l < 0 ? '#35e0b0' : '#b04aff'), 2.75);
    p.pega.push(p.em(-2.6, 0, -8.4));
    p.entrega.push(p.em(1.2, 0, -4));
  },
};

const hotel: Tipo = {
  medida: (s) => ({ W: 9, D: 9.4, H: 3.3, piso: s.regiao === 'praia' ? ['ceramica', '#e9d9b8'] : ['granilite', '#e4ddcf'], paredes: s.regiao === 'praia' ? [{ ate: 1.0, mat: 'tinta', cor: '#4aa3b8' }, { ate: 1.06, mat: 'tinta', cor: '#ffffff' }, { mat: 'tinta', cor: '#fdf6e6' }] : [{ ate: 1.0, mat: 'madeira', cor: '#6a4428' }, { mat: 'tinta', cor: '#f2e6cc' }], teto: ['forro', '#fffaf0'], luzes: luzes(9, 9.4, 2, 2), lampada: '#ffecc8', forca: 3.8, fresco: true }),
  monta: (p) => {
    const { m } = p;
    const { W, D } = p.o;
    const { ctx } = p;
    const praia = p.s.regiao === 'praia';
    p.movel(-1.6, -5.4, 0, [3.2, 1.1, 0.6], () => { recepcao(m, 3.2, praia ? '#2f7f96' : '#5a3a22', '#efe6d2'); m.em(-0.6, 0, -0.02, PI, () => computador(m, TELA.mesa, 0.77, null)); });
    p.poe(-2.6, -6.72, 0, () => quadroDeChaves(m), 1.6);
    const dorme = (nome: string, preco: number, ar: boolean) => {
      if (ocupado() || !paga(ctx, p.s.dono, preco)) return;
      const noite = ctx.clock.hour >= 18 || ctx.clock.hour < 5;
      const horas = noite ? (6.5 - ctx.clock.hour + 24) % 24 : 5;
      passaTempo(ctx, noite ? 'Boa noite...' : 'Descansando no quarto...', Math.round(horas * 60), ar ? 14 : 8, () => {
        ctx.needs?.add('energia', noite ? 100 : 55);
        ctx.needs?.add('higiene', 70);
        ctx.needs?.add('calor', ar ? -60 : -30);
        if (noite) { ctx.needs?.add('fome', 45); ctx.needs?.add('sede', 40); }
        return noite ? `Dormiu bem no ${nome.toLowerCase()}, tomou banho e o café da manhã da casa.` : 'Tomou um banho e descansou. Outra pessoa!';
      });
    };
    const quem = dono(p, -1.2, -6.15, FARDA(praia ? '#f4efe2' : '#ffffff', praia ? '#2f7f96' : '#7a1f1a'));
    const abre = () =>
      ctx.escolha.open(p.s.nome, `${p.s.dono}: "${greeting(ctx.clock.hour)}! Tem quarto livre. Café da manhã incluso."`, (p.s.dados?.quartos ?? []).map(([id, nome, preco]) => ({ nome, detalhe: `Banho, cama e café da manhã · ${brl(preco)}`, cor: id === 'ar' ? '#2f7f96' : '#c79a3a', botao: 'Ficar', faz: () => dorme(nome, preco, id === 'ar') })));
    fala(p, -1.4, -5.1, () => (quem.aqui ? [{ label: 'Pedir um quarto', run: abre }] : []));
    // sala de espera
    p.poe(2.4, -3.0, 0, () => tapete(m, 2.8, 2.2, PANO.tapete));
    p.movel(W / 2 - 0.55, -3.0, -PI / 2, [2.0, 0.45, 0.85], () => sofa(m, 2.0, 0.85));
    for (const z of [-2.55, -3.45]) p.assento('Sofá', W / 2 - 0.6, 0.46, z, -PI / 2, () => comerDaSacola(p));
    p.movel(2.6, -3.0, 0, [0.6, 0.42, 1.0], () => { mesinha(m, 0.6, 1.0, 0.42, '#7a4a28'); m.em(0, 0.42, 0.1, 0, () => revistas(m, 4, 2)); });
    p.movel(1.7, -4.7, 0, [0.7, 0.5, 0.7], () => { mesinha(m, 0.7, 0.7, 0.5, '#7a4a28'); m.em(0, 0.5, 0, 0, () => abajur(m, 0, '#f2dca8')); });
    // porta aberta para um quarto: a cama aparece no fundo
    p.movel(2.6, -D + 1.2, 0, [1.5, 0.5, 2.0], () => cama(m, 1.45, 1.95, '#7a4a28'));
    p.movel(0.95, -D + 1.6, 0, [0.12, 3.2, 3.2], () => { m.mat('tinta'); m.bloco([0.12, p.o.H, 3.2], [0, 0, 0], praia ? '#fdf6e6' : '#f2e6cc', { faces: 'ftde' }); });
    p.poe(3.9, -D + 0.5, 0, () => { mesinha(m, 0.5, 0.4, 0.5, '#7a4a28'); m.em(0, 0.5, 0, 0, () => abajur(m, 0, '#f7c98a')); });
    p.poe(2.6, -D + 0.02, 0, () => quadro(m, QUADRO.jangada, 1.0, 0.75), 1.9);
    p.placa(['QUARTOS'], 0.9, 0.28, 0.88, 2.4, -D + 2.4, -PI / 2, '#2a2a2e', '#f2d9a0');
    for (const [x, z] of [[-W / 2 + 0.4, -0.6], [W / 2 - 0.4, -0.6], [0.5, -5.6]]) p.poe(x, z, 0, () => planta(m, 1.0));
    p.movel(-W / 2 + 0.4, -2.6, PI / 2, [1.1, 0.8, 0.45], () => { mesinha(m, 1.1, 0.45, 0.8, '#7a4a28'); m.em(-0.2, 0.8, 0, 0, () => maquinaDeCafe(m, '#2a2a2e')); });
    deGraca(p, 'Café da recepção', 'Tomar um cafezinho', -W / 2 + 1.0, -2.6, { energia: 8, sede: 5 }, 'Cafezinho da casa, ainda quente.');
    quadros(p, [[QUADRO.jangada, -W / 2 + 0.01, 1.8, -4.4, PI / 2, 1.0, 0.76], [QUADRO.relogio, 0, 2.5, -6.7, 0, 0.36, 0.36]]);
    p.movel(-1.8, -6.8, 0, [5.4, 3.2, 0.12], () => { m.mat('tinta'); m.bloco([5.4, p.o.H, 0.12], [0, 0, 0], praia ? '#fdf6e6' : '#f2e6cc', { faces: 'f' }); });
    p.ventilador(1.6, -3);
    p.pega.push(p.em(-3.4, 0, -4.2));
    p.entrega.push(p.em(1.7, 0, -D + 2.8));
  },
};

// ------------------------------------------------------------------ lojas do Centro

/** Prova a roupa em pé no meio da loja: (x, z) é um canto livre, virado para a rua. */
const provaRoupa = (p: Planta, x: number, z: number, partes?: Parte[]) => () =>
  p.ctx.visual.loja({ titulo: p.s.nome.toUpperCase(), dono: p.s.dono, raiz: p.raiz, chao: p.origem.y, pos: p.em(x, 0, z), yaw: 0 }, partes);

const roupas: Tipo = {
  medida: () => ({ W: 8.4, D: 9, H: 3.3, piso: ['granilite', '#ece6da'], paredes: [{ mat: 'tinta', cor: '#f8f0e8' }], teto: ['forro', '#ffffff'], rodape: '#8a5a3a', luzes: luzes(8.4, 9, 2, 2), lampada: '#fff6ea', forca: 4.6, fresco: true, som: ['radio', 0.12, 3, -8] }),
  monta: (p) => {
    const { m } = p;
    const { W, D } = p.o;
    const abre = provaRoupa(p, -3.25, -6.75);
    caixa(p, 1.9, -7.0, 2.8, ['compensado', '#f1e9dc'], ['madeira', '#a8703c'], undefined, () => [{ label: 'Ver as roupas', run: abre }]);
    const cores: Cor[][] = [['#e0443a', '#f2c12e', '#2c63b8', '#ffffff', '#2f8f3a'], ['#1d1d1f', '#8a8f96', '#f4efe2', '#6a3fa0'], ['#f28ab0', '#ffffff', '#e98d2f', '#3aa6a0'], ['#2f4f86', '#1f2f55', '#5a4a3a', '#c9b28a']];
    for (const [i, [x, z]] of ([[-1.7, -3.0], [1.4, -3.0], [-1.7, -5.0], [1.4, -4.9]] as [number, number][]).entries()) {
      p.movel(x, z, 0, [1.9, 1.5, 0.5], () => arara(m, 1.9, cores[i], i * 3 + p.s.id));
      p.ponto('Arara de roupas', x, 1.1, z + 0.5, 1.2, () => [{ label: 'Escolher uma roupa', run: abre }]);
    }
    for (const [x, c, b] of [[-2.9, '#e85a3a', '#f2ead8'], [2.9, '#9cc3e6', '#2b2f3a'], [-3.7, '#f2f2ee', '#8a7a5a']] as [number, Cor, Cor][]) { p.poe(x, -1.0, 0, () => manequim(m, c, b)); p.coluna(0.2, 1.7, x, -1.0); }
    for (const l of [-1, 1]) p.movel(l * (W / 2 - 0.25), -4.2, -l * (PI / 2), [3.6, 2.0, 0.4], () => {
      estante(m, 3.6, 0.4, 2.0, [0.3, 0.75, 1.2, 1.6], 'compensado', '#e9ddc8', { divisorias: 3 });
      m.mat('tecido');
      for (let a = 0; a < 4; a++) for (let k = 0; k < 8; k++) m.miudo(-1.6 + k * 0.45, [0.3, 0.75, 1.2, 1.6][a] + 0.1, 0.05, [0, 0, 1], () => { for (let q = 0; q < 3; q++) m.fofo([0.3, 0.06, 0.28], [-1.58 + k * 0.45, [0.3, 0.75, 1.2, 1.6][a] + 0.028 + q * 0.058, 0.02], cores[(a + k + q) % 4][(k + q) % 4], { m: 2, quina: 4, tapa: false }); });
    });
    // provador
    p.movel(-2.9, -D + 0.75, 0, [0.08, 2.2, 1.5], () => { m.mat('compensado'); m.bloco([0.08, 2.2, 1.5], [0, 0, 0], '#c9b08a'); });
    p.poe(-3.5, -D + 1.5, 0, () => { m.mat('panos', PANO.cortina, { brilho: 0 }); m.curva(12, 3, (u, t) => [[(u - 0.5) * 1.15, 0.2 + t * 1.9, Math.sin(u * 28) * 0.05], [0, 0, 1]], 1, 1, '#ffffff'); });
    p.ponto('Provador', -3.5, 1.1, -D + 1.7, 1.2, () => [{ label: 'Provar uma roupa', run: abre }, { label: 'Se olhar no espelho', run: () => p.ctx.hud.toast(sorteia(['Tá um pão!', 'Barriga pra dentro... agora sim.', 'Esse espelho emagrece, tenho certeza.'])) }]);
    quadros(p, [[QUADRO.espelho, -1.6, 1.4, -D + 0.01, 0, 0.8, 1.6], [QUADRO.lancamento, 3.7, 1.8, -D + 0.01, 0, 0.7, 0.9]]);
    p.placa(['LIQUIDA TUDO', 'EM 3 VEZES NO CARNÊ'], 2.6, 0.7, 1.0, 2.4, -D + 0.02, 0, '#d6322a', '#ffffff');
    p.fregues(0.0, -4.0, -PI / 2, 'olha');
    p.pega.push(p.em(3.6, 0, -8));
    p.entrega.push(p.em(-0.2, 0, -3.0), p.em(2.9, 0, -4.1));
  },
};

const calcados: Tipo = {
  medida: () => ({ W: 7, D: 8, H: 3.2, piso: ['ceramica', '#d8c4a4'], paredes: [{ mat: 'tinta', cor: '#f6efe2' }], teto: ['forro', '#ffffff'], rodape: '#7a4a28', luzes: luzes(7, 8, 2, 2), lampada: '#fff6ea', forca: 4.4, fresco: true }),
  monta: (p) => {
    const { m } = p;
    const { W, D } = p.o;
    const abre = provaRoupa(p, -1.7, -5.0, ['pe']);
    caixa(p, 1.4, -6.2, 2.6, ['compensado', '#efe4d0'], ['madeira', '#a8703c'], undefined, () => [{ label: 'Ver os calçados', run: abre }]);
    for (const l of [-1, 1]) { p.movel(l * (W / 2 - 0.2), -3.4, -l * (PI / 2), [4.2, 2.1, 0.34], () => estanteDeSapatos(m, 4.2, 2.1, '#d9bf94', l + 3)); p.ponto('Estante de calçados', l * (W / 2 - 0.9), 1.1, -3.4, 1.5, () => [{ label: 'Experimentar', run: abre }]); }
    p.movel(-1.6, -D + 0.25, 0, [2.6, 2.2, 0.36], () => caixas(m, 7, 14, 0.34, 0.15, 0.3, ['#f2f2ee', '#c62828', '#e98d2f', '#2c63b8'], p.s.id));
    p.movel(1.9, -D + 0.25, 0, [2.2, 1.9, 0.36], () => caixas(m, 6, 12, 0.34, 0.15, 0.3, ['#2f8f3a', '#f2f2ee', '#c69a63'], 4));
    p.movel(0, -2.6, 0, [0.5, 0.45, 1.8], () => { m.mat('tecido'); m.fofo([0.55, 0.42, 1.8], [0, 0.04, 0], '#7a2a24', { m: 4, quina: 6 }); });
    for (const l of [-1, 1]) p.assento('Banco de prova', l * 0.1, 0.46, -2.3 + l * 0.3, l * (PI / 2), () => [{ label: 'Pedir para provar', run: abre }]);
    quadros(p, [[QUADRO.espelho, -3.1, 0.7, -D + 0.45, 0.2, 0.5, 0.8]]);
    p.placa(['NÃO SOLTA AS TIRAS'], 2.4, 0.45, 0, 2.6, -D + 0.02, 0, '#1f4f94', '#ffffff');
    p.pega.push(p.em(-0.1, 0, -7));
    p.entrega.push(p.em(-2.2, 0, -3.6), p.em(2.2, 0, -3.6));
  },
};

/** Loja de prateleiras: 1,99, papelaria e eletrônica mudam só no recheio. */
function lojinha(fundo: Cor, recheio: (p: Planta, x: number, z: number, ry: number, w: number, k: number) => void, extra: (p: Planta) => void, letreiro: string[]): Tipo {
  return {
    medida: () => ({ W: 8, D: 8.6, H: 3.2, piso: ['ceramica', '#e6e2d8'], paredes: [{ ate: 2.3, mat: 'tinta', cor: '#f7f4ec' }, { ate: 2.7, mat: 'tinta', cor: fundo }, { mat: 'tinta', cor: '#f7f4ec' }], teto: ['forro', '#ffffff'], luzes: luzes(8, 8.6, 2, 2), lampada: '#f6faff', forca: 4.6, fresco: true }),
    monta: (p) => {
      const { W, D } = p.o;
      const abre = vende(p, p.em(1, 1, -6.6));
      caixa(p, 1.6, -6.7, 3.2, ['compensado', '#ece6da'], ['liso', '#c9ced2'], undefined, () => [{ label: 'Comprar', run: abre }]);
      recheio(p, -W / 2 + 0.22, -3.2, PI / 2, 4.4, 0);
      recheio(p, W / 2 - 0.22, -3.2, -PI / 2, 4.4, 1);
      recheio(p, -2.3, -D + 0.22, 0, 2.8, 2);
      recheio(p, 1.6, -D + 0.22, 0, 3.8, 3);
      extra(p);
      p.placa(letreiro, 2.8, 0.36, 0, 2.5, -D + 0.02, 0, String(fundo), '#ffffff');
      p.fregues(-1.9, -4.6, -PI / 2, 'olha');
      p.pega.push(p.em(-1.0, 0, -7.4));
      p.entrega.push(p.em(-2.9, 0, -3.0), p.em(2.9, 0, -3.2));
      p.ponto('Prateleira', W / 2 - 0.9, 1.1, -3.2, 1.6, () => [{ label: 'Levar ao caixa', run: abre }]);
    },
  };
}

const variedades = lojinha(
  '#d6322a',
  (p, x, z, ry, w, k) => prateleira(p, x, z, ry, w, [['limpeza', 'perfumaria', 'mercearia'], ['perfumaria', 'limpeza'], ['mercearia', 'graos'], ['limpeza', 'perfumaria']][k] as (keyof typeof SORTIMENTO)[], 2.0, '#eceff0'),
  (p) => {
    const { m } = p;
    // cestões de bola, balde e boneca no meio
    for (const [i, x] of [-1.5, 1.5].entries()) p.movel(x, -3.2, 0, [1.4, 0.8, 1.0], () => caixoteDeFruta(m, 1.4, 1.0, 0.7, i ? ['#e0443a', '#f2c12e', '#2c63b8'] : ['#2f8f3a', '#f28ab0', '#f4efe2'], 0.11));
    p.poe(-3.2, -1.0, 0, () => { m.mat('liso', 0, { brilho: 0.35 }); for (let i = 0; i < 5; i++) m.cilindro(0.17, 0.13, 0.26, [0, i * 0.09, 0], ['#e0443a', '#2c63b8', '#f2c12e'][i % 3], { lados: 12, tapa: false }); });
    p.placa(['TUDO 1,99'], 1.2, 0.5, -1.5, 1.35, -2.68, 0, '#ffd21f', '#c4161c');
    p.placa(['OFERTA'], 1.0, 0.4, 1.5, 1.3, -2.68, 0, '#ffd21f', '#c4161c');
  },
  ['BARATO DE VERDADE'],
);

const papelaria = lojinha(
  '#1f5fa8',
  (p, x, z, ry, w, k) => {
    const { m } = p;
    p.movel(x, z, ry, [w, 2.1, 0.34], () => {
      const ys = [0.25, 0.7, 1.15, 1.6];
      estante(m, w, 0.34, 2.1, ys, 'compensado', '#c9a878', { divisorias: 2 });
      // livros em pé
      ys.forEach((y, a) => {
        let u = -w / 2 + 0.08;
        for (let i = 0; u < w / 2 - 0.1; i++) {
          const q = (i * 7 + a * 5 + k * 3) % 11;
          const [lw, lh] = [0.025 + (q % 4) * 0.012, 0.22 + (q % 5) * 0.025];
          const onde = u + lw / 2;
          if (q !== 9) m.miudo(onde, y + 0.15, 0.08, [0, 0, 1], () => { m.mat('liso'); m.bloco([lw, lh, 0.17], [onde, y + 0.026, 0.02], ['#7a1f1a', '#1f3f6a', '#2f6a3a', '#c79a3a', '#3a2a4a', '#e8dcc0'][(q + a) % 6], { faces: 'fdec', tapa: false }); });
          u += lw + 0.004;
        }
      });
    });
  },
  (p) => {
    const { m } = p;
    p.movel(-0.2, -3.2, 0, [2.0, 0.85, 1.0], () => { mesaMadeira(m, 2.0, 1.0, 0.8, '#a8703c'); for (let i = 0; i < 12; i++) m.em(-0.8 + (i % 6) * 0.32, 0.8, i < 6 ? -0.25 : 0.22, 0, () => capa(m, (i * 5 + 3) % 48, 0, 0.02, 0, 0.2, 0.27), -1.35); });
    p.movel(-3.4, -7.6, 0.0, [0.9, 1.0, 0.6], () => { m.mat('liso', 0, { brilho: 0.25 }); m.bloco([0.9, 0.75, 0.6], [0, 0, 0], '#cfd2cc'); m.bloco([0.95, 0.2, 0.64], [0, 0.78, 0], '#e4e6e0'); m.bloco([0.4, 0.02, 0.4], [0.5, 0.6, 0.1], '#fbfaf4'); });
    p.ponto('Máquina de xerox', -3.1, 1, -6.8, 1.2, () => [{ label: 'Tirar xerox do documento (R$ 0,10)', run: () => { if (paga(p.ctx, p.s.dono, 10)) p.ctx.hud.toast('Xerox do RG na mão. Uma hora vão pedir!'); } }]);
  },
  ['LIVROS • CADERNOS • XEROX'],
);

const eletronicos = lojinha(
  '#24324a',
  (p, x, z, ry, w, k) => {
    const { m } = p;
    p.movel(x, z, ry, [w, 2.0, 0.55], () => {
      const ys = [0.35, 1.05];
      estante(m, w, 0.55, 1.75, ys, 'compensado', '#8a93a0', { divisorias: 1 });
      ys.forEach((y, a) => {
        const n = Math.floor(w / 0.85);
        for (let i = 0; i < n; i++) m.em(-w / 2 + (i + 0.5) * (w / n), y + 0.026, 0, 0, () => {
          const q = (i + a + k) % 3;
          if (q === 0) tvLigada(m, [TELA.novela, TELA.futebol, TELA.visor, TELA.juke][(i + k) % 4]);
          else if (q === 1) { radioVelho(m, '#3a3f45'); }
          else { videocassete(m); m.em(0, 0.1, 0, 0, () => videocassete(m)); m.em(0, 0.2, 0, 0, () => videocassete(m)); }
        });
      });
    });
  },
  (p) => {
    const { m } = p;
    p.movel(-0.6, -3.4, 0, [2.2, 0.85, 0.75], () => { balcao(m, 2.2, 0.75, 0.82, ['compensado', '#c9ced2'], ['borracha', '#3a5a4a']); m.em(-0.6, 0.82, 0, 0.3, () => tvLigada(m, TELA.apagada)); m.em(0.3, 0.82, 0, 0, () => videocassete(m)); m.mat('liso'); for (let i = 0; i < 6; i++) m.bloco([0.03, 0.02, 0.14], [0.65 + (i % 3) * 0.07, 0.82, -0.1 + i * 0.03], ['#d6322a', '#f2c12e', '#2c63b8'][i % 3], { tapa: false }); });
    p.placa(['CONSERTO NA HORA'], 1.4, 0.36, -0.6, 0.45, -3.0, 0, '#ffffff', '#24324a');
  },
  ['SOM • TV • CONSERTOS'],
);

const loterica: Tipo = {
  medida: () => ({ W: 6, D: 6, H: 3.1, piso: ['ceramica', '#e8ebe8'], paredes: [{ ate: 1.2, mat: 'tinta', cor: '#1f6f8f' }, { ate: 1.28, mat: 'tinta', cor: '#f29a1f' }, { mat: 'tinta', cor: '#f4f8f8' }], teto: ['forro', '#ffffff'], luzes: luzes(6, 6, 2, 1), lampada: '#f4fbff', forca: 4.6, fresco: true }),
  monta: (p, j) => {
    const { m, vidro } = p;
    const { W } = p.o;
    const { ctx } = p;
    for (const x of [-1.5, 0, 1.5]) { p.movel(x, -4.3, 0, [1.44, 2.1, 0.55], () => guiche(m, vidro, 1.44, '#e9f0f2'), true); p.poe(x, -4.3, 0, () => m.em(0.35, 0, -0.1, PI, () => computador(m, TELA.mesa, 0.8, null))); }
    p.solido(W, 2.2, 0.2, 0, -4.35);
    const quem = dono(p, 0, -5.05, FARDA('#e8f2f4', '#1f6f8f'));
    p.fregues(-1.5, -5.05, 0, 'olha');
    const pagaContas = () => {
      const { household } = j;
      const abertas = [...household.contas, ...(ctx.imoveis?.contas() ?? [])].filter((c) => c.bill);
      const parcelas = (ctx.imoveis?.dividas() ?? []).map((q) => ctx.imoveis!.linhaDaParcela(q));
      if (!abertas.length && !parcelas.length) return ctx.hud.toast(`${p.s.dono}: "Não tem conta em aberto no teu nome não. Próximo!"`);
      const paga = (quais: ContaDaCasa[]) => {
        const recado = household.payBills(quais, ctx.wallet);
        if (!recado) return ctx.hud.toast(`${p.s.dono}: "Dá ${brl(household.naLoterica(quais))}, e tu só tem ${brl(ctx.wallet.cents)}."`, 5);
        ctx.audio.oneShot('gaveta', ctx.player.feet());
        ctx.hud.toast(`${p.s.dono} carimbou. ${recado}`, 7);
      };
      const linha = (c: ContaDaCasa): Opcao => {
        const { sigla, conta } = COMPANHIA[c.qual];
        const mais = [c.religacao ? `com a taxa de religar (${brl(c.religacao)})` : `vence ${ctx.clock.dateOf(c.bill!.due)}`, ...(c.bill!.pego ? [] : [`segunda via do papel: ${brl(household.naLoterica([c]) - c.owed())}`])];
        return { nome: `Conta de ${conta}: ${brl(household.naLoterica([c]))}`, detalhe: `${c.casa ? `${c.casa} · ` : ''}${sigla} · ${mais.join(' · ')}`, cor: c.qual === 'luz' ? '#c77a00' : '#1766a6', botao: 'Pagar', faz: () => paga([c]) };
      };
      ctx.escolha!.open('CONTAS DA CASA', `${p.s.dono}: "Traz o papel que eu carimbo." Você tem ${brl(ctx.wallet.cents)}.`, [
        ...(abertas.length > 1 ? [{ nome: `Todas: ${brl(household.naLoterica(abertas))}`, detalhe: 'Todas as de luz e água de uma vez', cor: '#2b8a3e', botao: 'Pagar', faz: () => paga(abertas) }] : []),
        ...abertas.map(linha),
        ...parcelas,
      ]);
    };
    fala(p, 0, -3.8, () => (quem.aqui ? [{ label: 'Pagar as contas', run: pagaContas }] : []), 1.6);
    p.ponto('Guichê 3', 1.5, 1.3, -3.8, 1.0, () => [{ label: 'Comprar cartão de orelhão (R$ 3,50)', run: () => { if (paga(ctx, p.s.dono, 350)) { ctx.wallet.addItem('cartao'); ctx.hud.toast('Cartão de orelhão na sacola.'); } } }, { label: 'Crédito de celular', run: () => ctx.escolha!.open('CRÉDITO DE CELULAR', `Alô Verde, na hora. Você tem ${brl(ctx.wallet.cents)}.${ctx.wallet.count('celular') ? '' : ' Sem celular, o cartão fica guardado na sacola.'}`, [5, 10, 20].map((n) => ({ nome: `Crédito de ${brl(n * 100)}`, detalhe: `Dá umas ${Math.floor((n * 100) / 80)} ligações`, cor: '#2b8a3e', botao: 'Comprar', faz: () => { if (paga(ctx, p.s.dono, n * 100)) ctx.wallet.addItem(`credito${n}`); } }))) }]);
    for (let i = 0; i < 4; i++) { const x = -1.1 + (i % 2) * 2.2; const z = i < 2 ? -3.0 : -1.8; p.poe(x, z, 0, () => { m.mat('inox'); m.cilindro(0.15, 0.13, 0.03, [0, 0, 0], INOX, { lados: 12, tapa: false }); m.cano([[0, 0, 0], [0, 0.95, 0]], 0.022, INOX, 6); }); p.coluna(0.08, 0.95, x, z); }
    p.poe(0, 0, 0, () => { m.mat('tecido'); for (const x of [-1.1, 1.1]) m.bloco([0.008, 0.05, 1.2], [x, 0.86, -2.4], '#c62828', { tapa: false }); });
    p.fregues(-0.1, -2.6, PI, 'olha');
    p.placa(['CONTAS DE ÁGUA, LUZ E TELEFONE'], 3.6, 0.42, 0, 2.5, -4.18, 0, '#1f6f8f', '#ffffff');
    p.movel(-W / 2 + 0.35, -1.6, PI / 2, [1.2, 1.05, 0.4], () => { m.mat('compensado'); m.bloco([1.2, 1.0, 0.36], [0, 0, 0], '#e9f0f2'); m.mat('liso'); m.miudo(0, 1.05, 0, [0, 1, 0], () => { for (let i = 0; i < 5; i++) m.bloco([0.12, 0.03, 0.18], [-0.45 + i * 0.22, 1.0, 0], '#fbfaf4', { tapa: false }); }); });
    quadros(p, [[QUADRO.relogio, W / 2 - 0.01, 2.2, -3.0, -PI / 2, 0.4, 0.4], [QUADRO.calendario, W / 2 - 0.01, 1.6, -2.0, -PI / 2, 0.44, 0.58]]);
    p.poe(-W / 2 + 0.01, -3.2, PI / 2, () => arCondicionado(m), 2.2);
    p.pega.push(p.em(2.4, 0, -1.0));
    p.entrega.push(p.em(-2.2, 0, -2.6));
  },
};

const sorveteria: Tipo = {
  medida: (s) => ({ W: 7, D: 7, H: 3.1, piso: ['ceramica', '#f4eadc'], paredes: [{ ate: 1.1, mat: 'tinta', cor: s.id % 2 ? '#f28ab0' : '#5ac0b0' }, { ate: 1.18, mat: 'tinta', cor: '#ffffff' }, { mat: 'tinta', cor: '#fff6ea' }], teto: ['forro', '#ffffff'], luzes: luzes(7, 7, 2, 1), lampada: '#fff8ee', forca: 4.6, fresco: true, som: ['radio', 0.15, 2, -6] }),
  monta: (p) => {
    const { m, vidro } = p;
    const { W, D } = p.o;
    const abre = vende(p, p.em(0, 1, -4.6));
    p.movel(-0.7, -4.8, 0, [3.0, 1.2, 0.8], () => balcaoRefrigerado(m, vidro, 3.0, () => sorvetes(m, 2.8), '#fdf6ea'), true);
    caixa(p, 1.9, -4.8, 1.9, ['compensado', '#f28ab0'], ['granito', '#f4efe6'], AVENTAL('#e0447a'), () => [{ label: 'Pedir', run: abre }]);
    p.poe(-2.6, -D + 0.3, 0, () => { m.mat('liso', 0, { brilho: 0.3 }); for (let i = 0; i < 4; i++) m.em(i * 0.22, 1.0, 0, 0, () => { for (let k = 0; k < 6; k++) m.torno([[0.012, 0], [0.05, 0.13]], [0, k * 0.045, 0], '#d9a05a', 8); }); });
    p.movel(-1.0, -D + 0.3, 0, [4.4, 1.0, 0.5], () => { balcao(m, 4.4, 0.5, 0.98, ['azulejo', '#ffffff'], ['inox', INOX]); m.em(1.3, 0.98, 0, 0, () => maquinaDeCafe(m, '#e0447a')); });
    p.placa(['CAJÁ • CASTANHA • GRAVIOLA', 'TAPIOCA • COCO • CHOCOLATE'], 3.4, 0.66, 0, 2.3, -D + 0.02, 0, '#e0447a', '#ffffff');
    for (const [x, z, o] of [[-2.2, -1.6, 0], [2.2, -1.6, 1], [0, -2.9, 0]]) mesaDeBar(p, x, z, '#ffffff', null, o);
    p.movel(W / 2 - 0.4, -3.2, -PI / 2, [1.2, 0.9, 0.7], () => { freezer(m, 1.2, 0.7, 0.88, '#f4f6f4', PAINEL.picole); m.mat('liso', 0, { brilho: 0.5 }); m.bloco([1.16, 0.04, 0.66], [0, 0.88, 0], '#dfe8ee', { faces: 'ftdec', tapa: false }); });
    quadros(p, [[QUADRO.jangada, -W / 2 + 0.01, 1.9, -2.4, PI / 2, 0.9, 0.7]]);
    p.ventilador(0, -2.2);
    p.pega.push(p.em(2.9, 0, -6.2));
    p.entrega.push(p.em(-1.1, 0, -2.4));
  },
};

const acougue: Tipo = {
  medida: () => ({ W: 6, D: 6.4, H: 3.2, piso: ['ceramica', '#eceae4'], paredes: azulejo(2.2, '#a3271b', '#ffffff'), teto: ['forro', '#ffffff'], luzes: luzes(6, 6.4, 2, 1), lampada: '#fdf4f0', forca: 4.8, fresco: true, som: ['radio', 0.15, 2, -5] }),
  monta: (p) => {
    const { m, vidro } = p;
    const { W, D } = p.o;
    const abre = vende(p, p.em(0, 1, -3.8));
    p.movel(-0.6, -3.9, 0, [3.4, 1.2, 0.8], () => balcaoRefrigerado(m, vidro, 3.4, () => carnes(m, 3.2)), true);
    p.movel(2.1, -3.9, 0, [1.4, 1.0, 0.7], () => { balcao(m, 1.4, 0.7, 0.98, ['azulejo', '#ffffff'], ['inox', INOX]); m.em(0, 0.98, 0, 0, () => balanca(m, '#d9dde0')); });
    const quem = dono(p, 0.9, -4.75, AVENTAL('#a3271b'));
    fala(p, 0.7, -3.4, () => (quem.aqui ? [{ label: 'Comprar', run: abre }] : []));
    p.poe(-0.4, -D + 0.5, 0, () => ganchos(m, 4.2, 2.38));
    p.movel(-1.6, -D + 0.5, 0, [1.3, 0.9, 0.7], () => { m.mat('madeira'); m.cilindro(0.42, 0.42, 0.85, [0, 0, 0], '#b98a55', { lados: 16, corTampa: '#d9b27a' }); m.mat('liso', 0, { brilho: 0.6 }); m.bloco([0.3, 0.02, 0.1], [0.05, 0.86, 0.05], '#d9dde0', { tapa: false }); });
    p.placa(['PICANHA • ACÉM • COSTELA', 'LINGUIÇA CASEIRA • FRANGO'], 2.6, 0.55, 0.6, 2.86, -D + 0.02, 0, '#a3271b', '#ffffff');
    p.placa(['HOJE TEM', 'CARNE DE SOL', 'COSTELA PRO FEIJÃO'], 1.1, 0.62, W / 2 - 0.02, 1.8, -2.0, -PI / 2, '#ffffff', '#a3271b');
    quadros(p, [[QUADRO.santo, -W / 2 + 0.01, 1.8, -1.8, PI / 2, 0.4, 0.5]]);
    p.fregues(-1.2, -2.9, PI, 'olha');
    p.ventilador(0, -2.0);
    p.pega.push(p.em(-2.4, 0, -5.0));
    p.entrega.push(p.em(1.6, 0, -5.2));
  },
};

const material: Tipo = {
  medida: () => ({ W: 11, D: 11, H: 4.4, piso: ['granilite', '#b8b2a6'], paredes: [{ ate: 1.2, mat: 'tinta', cor: '#e07b1f' }, { mat: 'tinta', cor: '#e9e4d6' }], teto: ['compensado', '#b9b2a4'], luzes: luzes(11, 11, 2, 2), lampada: '#f4f6ff', forca: 5.6 }),
  monta: (p) => {
    const { m } = p;
    const { W, D } = p.o;
    const abre = vende(p, p.em(2.6, 1, -4.6));
    caixa(p, 2.7, -4.8, 3.6, ['compensado', '#e07b1f'], ['compensado', '#c9a878'], undefined, () => [{ label: 'Comprar uma água', run: abre }], () => m.em(1.2, 0, -0.05, PI, () => computador(m, TELA.mesa, 1.02, null)));
    p.movel(-W / 2 + 0.7, -2.4, PI / 2, [1.1, 1.3, 1.0], () => palete(m, 7, '#c9ced2', true));
    p.movel(-W / 2 + 0.7, -3.8, PI / 2, [1.1, 1.1, 1.0], () => palete(m, 6, '#c9ced2', true));
    p.movel(-W / 2 + 0.65, -5.4, PI / 2, [1.6, 1.2, 0.9], () => tijolos(m, 8, 12, 9));
    p.movel(-W / 2 + 0.4, -8.0, PI / 2, [3.0, 3.0, 0.6], () => canos(m, 3.0, 3.4));
    for (const x of [-2.4, 1.0, 4.0]) p.movel(x, -D + 0.45, 0, [x === 4 ? 2.4 : 3.2, 3.0, 0.8], () => estanteDeDeposito(m, x === 4 ? 2.4 : 3.2, 0.8, 3.0, 3, Math.round(x)));
    // latas de tinta empilhadas
    p.movel(0.0, -7.0, 0, [2.0, 1.3, 0.8], () => { m.mat('liso', 0, { brilho: 0.4 }); for (let y = 0; y < 4; y++) for (let i = 0; i < 6 - y; i++) for (const z of [-0.18, 0.18]) m.cilindro(0.15, 0.15, 0.3, [-0.8 + i * 0.32 + y * 0.16, y * 0.31, z], ['#f4f1ea', '#d6322a', '#2c63b8', '#f2c12e'][(i + y) % 4], { lados: 12, tapa: false, corTampa: '#c9ced2' }); m.tapa(-0.8, 0, -0.3, 0.8, 1, 0.3); });
    p.movel(W / 2 - 0.4, -2.6, -PI / 2, [2.4, 1.9, 0.6], () => bancadaDeOficina(m, 2.4));
    p.placa(['CIMENTO • TINTA • HIDRÁULICA'], 4.0, 0.5, 0, 3.6, -D + 0.02, 0, '#e07b1f', '#ffffff');
    p.fregues(1.4, -3.9, PI * 0.8, 'olha');
    p.pega.push(p.em(-W / 2 + 1.7, 0, -3.1));
    p.entrega.push(p.em(3.6, 0, -1.4));
  },
};

const locadora: Tipo = {
  medida: () => ({ W: 7, D: 8.4, H: 3.1, piso: ['ceramica', '#8a90a8'], paredes: [{ mat: 'tinta', cor: '#3a3f7a' }], teto: ['forro', '#eceaf4'], luzes: luzes(7, 8.4, 2, 1), lampada: '#fff2dc', forca: 4.2, fresco: true, som: ['tv', 0.2, 0, -5] }),
  monta: (p) => {
    const { m } = p;
    const { W, D } = p.o;
    for (const l of [-1, 1]) p.movel(l * (W / 2 - 0.2), -2.7, -l * (PI / 2), [3.8, 2.0, 0.3], () => estanteDeFitas(m, 3.8, 2.0, l + 5, '#4a4f8a'));
    // três televisões com videogame no fundo
    for (const x of [-2.1, 0, 2.1]) {
      p.movel(x, -D + 0.35, 0, [1.5, 1.2, 0.6], () => { m.mat('compensado'); m.bloco([1.5, 0.62, 0.55], [0, 0, 0], '#2a2d4a'); m.em(0, 0.62, 0, 0, () => tvLigada(m, [TELA.futebol, TELA.luta, TELA.corrida][Math.round(x / 2.1) + 1])); m.mat('liso', 0, { brilho: 0.4 }); m.bloco([0.26, 0.05, 0.2], [0.52, 0.62, 0.14], '#8a8f96', { tapa: false }); });
      p.poe(x, -D + 1.55, PI, () => cadeiraPlastica(m, '#f2b705'));
      p.coluna(0.2, 0.44, x, -D + 1.55);
      if (x < 0) p.fregues(x, -D + 1.55, PI, 'digita', 0.45);
      else p.assento('Videogame', x, 0.46, -D + 1.55, PI, () => (ocupado() ? [] : [atividade(p, 'Jogar 30 minutos', 100, x ? 'Corrida no videogame...' : 'Porrada no videogame...', 30, 20, () => sorteia(['Virou o jogo no último segundo!', 'O menino do lado te deu uma surra. De novo.', 'Achou a passagem secreta que ninguém conhecia!']))]), 'Sentar para jogar', -0.7);
    }
    p.movel(1.6, -4.7, 0, [2.6, 1.1, 0.6], () => { recepcao(m, 2.6, '#c62828', '#f2c12e'); m.em(-0.5, 0, 0, PI, () => computador(m, TELA.mesa, 0.77, null)); });
    const quem = dono(p, 1.9, -5.4);
    fala(p, 1.7, -4.3, () => (quem.aqui ? [atividade(p, 'Jogar 1 hora', 180, 'Uma hora de futebol...', 60, 32, () => 'Campeão do torneio da locadora! O prêmio foi um chiclete.')] : []));
    p.placa(['GAME: R$ 1,00 MEIA HORA'], 2.6, 0.42, 0, 2.4, -D + 0.02, 0, '#f2c12e', '#1d1d1f');
    quadros(p, [[QUADRO.jogo, -2.9, 1.9, -D + 0.01, 0, 0.6, 0.8], [QUADRO.lancamento, W / 2 - 0.01, 1.7, -5.6, -PI / 2, 0.6, 0.8]]);
    p.poe(-W / 2 + 0.03, -5.8, 0, () => neon(m, [0, 0, -1], [0, 0, 1], '#ff4a8a'), 2.6);
    p.pega.push(p.em(3, 0, -5.8));
    p.entrega.push(p.em(-2.6, 0, -3.0), p.em(2.6, 0, -2.6));
  },
};

const shows: Tipo = {
  medida: () => ({ W: 15, D: 16, H: 5, piso: ['madeira', '#a8703c'], paredes: [{ ate: 1.6, mat: 'madeira', cor: '#8a5230' }, { mat: 'tinta', cor: '#a8486a' }], teto: ['palha', '#b08050'], luzes: [[-4, -4], [4, -4], [-4, -9], [4, -9], [0, -13]], lampada: '#ffc08a', forca: 11, som: ['festa', 0.6, 0, -13], fresco: true }),
  monta: (p) => {
    const { m } = p;
    const { W, D } = p.o;
    const abre = vende(p, p.em(-6, 1, -6));
    p.movel(0, -D + 1.7, 0, [8, 0.55, 3.2], () => palco(m, 8, 3.2, 4.4));
    for (const x of [-4.7, 4.7]) p.movel(x, -D + 1.1, 0, [0.9, 2.0, 0.7], () => { caixaDeSom(m, 0.9, 1.0, 0.7); m.em(0, 1.0, 0, 0, () => caixaDeSom(m, 0.9, 1.0, 0.7)); });
    p.poe(0, -D + 3.6, 0, () => refletores(m, 7.6, 4.5));
    p.fregues(0.2, -D + 2.5, 0, 'olha', 0.55);
    p.fregues(-2.0, -D + 2.0, 0.2, 'olha', 0.55);
    p.fregues(2.2, -D + 2.0, -0.2, 'olha', 0.55);
    // bar do lado
    p.movel(-W / 2 + 1.4, -6.2, PI / 2, [4.4, 1.05, 0.6], () => { balcao(m, 4.4, 0.6, 1.02, ['madeira', '#6a3a1e'], ['madeira', '#a8703c'], { almofadas: true }); enche(m, SORTIMENTO.bebidas, 0.2, 1.8, 1.021, 0, 44, 0.4); });
    const quem = dono(p, -W / 2 + 0.7, -6.2, undefined, PI / 2);
    fala(p, -W / 2 + 1.9, -6.2, () => (quem.aqui ? [{ label: 'Comprar no bar', run: abre }] : []));
    for (const z of [-5, -7.4]) bebidas(p, -W / 2 + 0.36, z, PI / 2);
    // casais dançando no salão
    const pares: [number, number][] = [[-1.6, -7.4], [1.9, -8.6], [0.2, -10.4], [3.4, -6.4]];
    for (const [i, [x, z]] of pares.entries()) for (const l of [-1, 1]) {
      const q = p.fregues(x + l * 0.22, z, l > 0 ? -PI / 2 : PI / 2, 'olha');
      p.cena.cada.push(() => {
        const g = q.modelo?.group;
        if (!g) return;
        const t = performance.now() / 1000;
        const a = t * 0.7 + i * 2;
        const c = p.em(x + Math.sin(t * 0.5 + i) * 0.5, 0, z + Math.cos(t * 0.4 + i) * 0.4);
        g.position.set(c.x + Math.cos(a) * 0.24 * l, c.y + Math.abs(Math.sin(t * 4.4 + i)) * 0.03, c.z - Math.sin(a) * 0.24 * l);
        g.rotation.y = a + (l > 0 ? -PI / 2 : PI / 2);
      });
    }
    p.ponto('Pista de dança', 0, 1, -5.6, 2.2, () => (ocupado() ? [] : [atividade(p, 'Dançar um forró', 0, 'Dois pra lá, dois pra cá...', 40, 28, () => { p.ctx.needs?.add('energia', -10); p.ctx.needs?.add('sede', -12); return sorteia(['Dançou agarradinho três músicas seguidas!', 'Pisou no pé do par, mas ganhou um sorriso.', 'O sanfoneiro mandou um alô pra tu!']); })]));
    for (const [x, z, o] of [[5.4, -3.2, 2], [5.4, -6.0, 0], [5.4, -9.2, 1], [-3.4, -2.6, 0]]) mesaDeBar(p, x, z, '#f2b705', null, o);
    p.placa(['FORRÓ DO SOL'], 4.6, 0.9, 0, 3.7, -D + 0.08, 0, '#7a1420', '#ffd23a');
    // bandeirinhas
    p.poe(0, 0, 0, () => { m.mat('liso'); for (let l = 0; l < 4; l++) for (let i = 0; i < 24; i++) { const [x, z] = [-6.9 + i * 0.6, -3 - l * 2.6]; const y = 4.5 - Math.sin((i / 23) * PI) * 0.5; const c = ['#e0443a', '#f2c12e', '#2c63b8', '#2f8f3a', '#f28ab0'][(i + l) % 5]; m.quad([x - 0.14, y - 0.32, z], [x + 0.14, y - 0.32, z], [x + 0.14, y, z], [x - 0.14, y, z], c); m.quad([x + 0.14, y - 0.32, z - 0.004], [x - 0.14, y - 0.32, z - 0.004], [x - 0.14, y, z - 0.004], [x + 0.14, y, z - 0.004], c); } });
    p.pega.push(p.em(-6.6, 0, -9.2));
    p.entrega.push(p.em(4.0, 0, -4.6), p.em(-2.0, 0, -3.4));
  },
};

// ------------------------------------------------------------------ serviços públicos

function atendeSaude(p: Planta, j: Jogo): Action[] {
  const { ctx } = p;
  if (ocupado()) return [];
  if (j.ficha.consulta === ctx.clock.day) return [{ label: 'Já foi atendido hoje', run: () => ctx.hud.toast(`${p.s.dono}: "Tu já passou hoje, meu bem. Repouso e água!"`) }];
  return [
    {
      label: 'Passar no atendimento (de graça)',
      run: () => {
        if (!passaTempo(ctx, 'Esperando a senha... e no soro.', 60, -2, () => {
          ctx.needs?.add('sede', 45);
          ctx.needs?.add('energia', 30);
          ctx.needs?.add('fome', 8);
          ctx.needs?.add('calor', -30);
          return 'Tomou um soro, mediu a pressão e saiu com a receita: descanso e água.';
        })) return;
        j.ficha.consulta = ctx.clock.day;
      },
    },
  ];
}

const saude = (grande: boolean): Tipo => ({
  medida: () => ({ W: grande ? 12 : 8.4, D: grande ? 10 : 8.4, H: 3.2, piso: ['ceramica', '#eef1ee'], paredes: [{ ate: 1.3, mat: 'tinta', cor: grande ? '#8fc0c8' : '#9ac8a4' }, { ate: 1.38, mat: 'tinta', cor: '#ffffff' }, { mat: 'tinta', cor: '#f6faf8' }], teto: ['forro', '#ffffff'], luzes: grande ? luzes(12, 10, 3, 2) : luzes(8.4, 8.4, 2, 2), lampada: '#f0faff', forca: 4.8, fresco: true }),
  monta: (p, j) => {
    const { m } = p;
    const { W, D } = p.o;
    p.movel(-W / 4, -D + 2.6, 0, [3.0, 1.1, 0.6], () => { recepcao(m, 3.0, '#e9f0ee', '#ffffff'); m.em(-0.5, 0, 0, PI, () => computador(m, TELA.mesa, 0.77, null)); });
    const quem = dono(p, -W / 4 + 0.4, -D + 1.9, JALECO);
    fala(p, -W / 4 + 0.2, -D + 3.0, () => (quem.aqui ? atendeSaude(p, j) : []));
    for (const x of [-W / 4 - 0.8, -W / 4 + 0.5]) p.movel(x, -D + 0.35, 0, [0.48, 1.32, 0.6], () => arquivo(m));
    p.poe(-W / 4, -D + 0.02, 0, () => cruz(m, 0.3), 2.5);
    // espera
    for (const [i, z] of [-1.9, -3.4].entries()) {
      const n = grande ? 6 : 4;
      p.movel(-W / 4 + 0.2, z, PI, [n * 0.55, 0.45, 0.5], () => longarina(m, n, i ? '#2f7f96' : '#e07b1f'));
      for (let k = 0; k < n; k++) {
        const x = -W / 4 + 0.2 + (k - (n - 1) / 2) * 0.55;
        if ((k * 3 + i * 2 + p.s.id) % 5 === 0) p.fregues(x, z, PI, 'sentado', 0.46);
        else if (k % 2) p.assento('Cadeira de espera', x, 0.46, z, PI, () => [{ label: 'Esperar 15 minutos', run: () => void passaTempo(p.ctx, 'Esperando...', 15, -1, () => 'Chamaram a senha 47. A tua é a 52.') }]);
      }
    }
    // leitos com biombo
    const leitos = grande ? 3 : 1;
    for (let i = 0; i < leitos; i++) {
      const z = -D + 1.3 + i * 2.6;
      p.movel(W / 2 - 1.3, z, -PI / 2, [0.64, 0.75, 1.9], () => maca(m));
      p.poe(W / 2 - 1.3, z - 0.62, 0, () => { m.mat('inox'); m.cano([[1.05, 0, 0.1], [1.05, 1.9, 0.1]], 0.012, INOX, 5); m.mat('liso', 0, { brilho: 0.6 }); m.fofo([0.12, 0.2, 0.05], [1.05, 1.62, 0.1], '#dff0f2', { m: 2, tapa: false }); });
      if (i < leitos - 1 || !grande) { p.poe(W / 2 - 1.6, z + 1.3, 0, () => biombo(m, 3, '#bfe0dc')); p.solido(1.9, 1.7, 0.2, W / 2 - 1.6, z + 1.3); }
    }
    p.movel(W / 2 - 0.35, -1.2, -PI / 2, [0.34, 1.3, 0.34], () => bebedouro(m));
    deGraca(p, 'Bebedouro', 'Beber água', W / 2 - 0.8, -1.2, { sede: 25 }, 'Água geladinha.');
    p.movel(-W / 2 + 0.35, -D + 3.6, PI / 2, [0.8, 0.74, 0.5], () => { mesinha(m, 0.8, 0.5, 0.72, '#e8ece8'); m.em(0, 0.72, 0, 0, () => aparelhoDePressao(m)); });
    p.ponto('Medir a pressão', -W / 2 + 0.95, 0.9, -D + 3.6, 1.1, () => [{ label: 'Medir a pressão', run: () => pressao(p) }]);
    quadros(p, [[QUADRO.saude, -W / 2 + 0.01, 1.9, -2.6, PI / 2, 1.0, 0.95], [QUADRO.fumar, 0.4, 1.8, -D + 0.01, 0, 0.4, 0.4], [QUADRO.relogio, -W / 4 - 1.7, 2.4, -D + 0.01, 0, 0.4, 0.4]]);
    p.placa([grande ? 'PRONTO ATENDIMENTO' : 'VACINA DE GRAÇA TODA TERÇA'], 3.0, 0.42, W / 4, 2.6, -D + 0.02, 0, '#1f6f8f', '#ffffff');
    p.pega.push(p.em(W / 2 - 3.2, 0, -D + 1));
    p.entrega.push(p.em(W / 2 - 2.8, 0, -3));
  },
});

/** Quem está preso na cela hoje (muda com o dia), e o que conta para quem puxa conversa. */
const PRESOS: { nome: string; look: Look; falas: string[]; preso: string[] }[] = [
  {
    nome: 'Seu Nonato',
    look: { skin: '#a06a44', hair: '#9a9690', idosa: true, mustache: true, belly: true, outfit: { name: 'preso', shirt: '#e8dcc0', stripe: '#b9a888', shorts: '#5a4a3a', cap: null, estampa: 'botoes', sandal: '#3b2616', calca: true } },
    preso: ['Senta aí, criatura. Esse banco é duro, mas é o que tem.', 'Primeira vez? Paga a fiança se puder. Se não, cumpre a pena e sai de ficha limpa.'],
    falas: [
      'Me pegaram com quarenta CD pirata na mala. Quarenta! E nem era tudo forró.',
      'Aqui o ventilador só vira pro lado de lá. Repara.',
      'Se a polícia te perder de vista um tempinho, ela desiste. Eu é que não corro mais.',
      'A doutora Salete limpa qualquer ficha. O bolso ela limpa também.',
      'Minha mulher disse que vem me buscar. Disse isso na terça.',
    ],
  },
  {
    nome: 'Biu Galinha',
    look: { skin: '#6b4430', hair: '#1a1410', outfit: { name: 'preso', shirt: '#2f8f3a', stripe: '#f2c12e', shorts: '#3a3a3a', cap: null, estampa: 'listras', sandal: '#2c63b8' } },
    preso: ['Opa, companhia nova! O que foi que tu aprontou?', 'Esse canto do banco aqui é meu, visse? O resto é teu.'],
    falas: [
      'Eu não roubei galinha nenhuma. Ela é que veio atrás de mim.',
      'O café daqui é frio, mas é de graça.',
      'Carro velho o vidro quebra fácil. Carro novo faz é barulho e chama a rua toda. Foi um amigo que me contou.',
      'Pintou o carro de outra cor, ninguém reconhece mais. Também foi esse amigo.',
      'O escrivão digita com dois dedos. Meu processo tá na página dois desde ontem.',
    ],
  },
  {
    nome: 'Tonho Pardal',
    look: { skin: '#b07a52', hair: '#0f0c0a', outfit: { name: 'preso', shirt: '#c62828', stripe: '#f4efe2', shorts: '#1f2f55', cap: null, estampa: 'regata', sandal: '#1d1d1d' } },
    preso: ['Ih, te pegaram também? Bem-vindo ao hotel.', 'Dorme de barriga pra cima, que esse banco acaba com a coluna.'],
    falas: [
      'Peguei uma moto emprestada. Só esqueci de avisar o dono.',
      'Correr a pé pelos becos é melhor que de carro. Viatura não passa em beco.',
      'Já contei as barras da grade umas cem vezes. Nunca dá o mesmo número.',
      'Quando eu sair vou arrumar serviço. Dizem que o mercado tá chamando.',
      'Lá no morro tem gente que resolve tudo. Mas isso é conversa pra outro dia.',
    ],
  },
];

/** A cela da delegacia: grade na frente e do lado livre, portão, banco de cimento e alguém sempre preso. */
function cela(p: Planta): void {
  const { m } = p;
  const { W, D } = p.o;
  const FERRO = '#2a2d33';
  const [x0, x1, z0, z1] = [W / 2 - 2.95, W / 2, -D, -D + 2.75];
  // (o portão fica do lado da grade lateral)
  const [g0, g1] = [x0 + 0.3, x0 + 1.2];
  const barra = (x: number, z: number, y0 = 0, y1 = 3.2) => p.poe(x, z, 0, () => m.cano([[0, y0, 0], [0, y1, 0]], 0.014, FERRO, 5));
  const deitada = (xa: number, xb: number, za: number, zb: number, y: number) => p.poe((xa + xb) / 2, (za + zb) / 2, 0, () => m.bloco([Math.max(0.035, xb - xa), 0.05, Math.max(0.035, zb - za)], [0, y, 0], FERRO));
  m.mat('liso', 0, { brilho: 0.35 });
  for (let x = x0; x < x1 - 0.05; x += 0.15) if (x < g0 - 0.02 || x > g1 + 0.02) barra(x, z1);
  for (let x = g0 + 0.06; x < g1; x += 0.15) barra(x, z1, 2.12);
  for (let z = z1 - 0.15; z > z0 + 0.05; z -= 0.15) barra(x0, z);
  for (const y of [0.08, 1.1]) {
    deitada(x0, g0, z1, z1, y);
    deitada(g1, x1, z1, z1, y);
    deitada(x0, x0, z0, z1, y);
  }
  deitada(x0, x1, z1, z1, 2.1);
  deitada(x0, x0, z0, z1, 2.1);
  for (const x of [x0, g0, g1]) p.poe(x, z1, 0, () => m.bloco([0.05, 3.2, 0.05], [0, 0, 0], FERRO));
  p.solido(x1 - x0, 3, 0.1, (x0 + x1) / 2, z1);
  p.solido(0.1, 3, z1 - z0, x0, (z0 + z1) / 2);
  // o portão gira na dobradiça de fora
  const larg = g1 - g0;
  const dobra = p.em(g0, 0, z1);
  const folha = p.sala.movel([dobra.x, dobra.y, dobra.z], (t) => {
    t.mat('liso', 0, { brilho: 0.35 });
    const X = (x: number) => p.e * x;
    for (let x = 0.12; x < larg - 0.06; x += 0.15) t.cano([[X(x), 0.1, 0], [X(x), 2.06, 0]], 0.014, FERRO, 5);
    for (const x of [0.04, larg - 0.04]) t.bloco([0.04, 2.0, 0.04], [X(x), 0.07, 0], FERRO);
    for (const y of [0.07, 1.04, 2.03]) t.bloco([larg - 0.06, 0.045, 0.035], [X(larg / 2), y, 0], FERRO);
    t.bloco([0.16, 0.2, 0.06], [X(larg - 0.13), 0.96, 0], '#4a4e55');
    t.bloco([0.03, 0.05, 0.075], [X(larg - 0.12), 1.03, 0], '#c9a227');
  });
  p.raiz.add(folha);
  p.portao = (k) => void (folha.rotation.y = -p.e * k * 1.45);
  // banco de cimento na parede do fundo, com lugar para sentar
  m.mat('tinta');
  const [b0, b1] = [x0 + 0.12, x1];
  p.poe((b0 + b1) / 2, z0 + 0.27, 0, () => {
    m.bloco([b1 - b0, 0.09, 0.54], [0, 0.37, 0], '#b3b0a6');
    for (const x of [-1.1, 0, 1.1]) m.bloco([0.16, 0.37, 0.44], [x, 0, -0.03], '#9c998f');
  });
  p.solido(b1 - b0, 0.46, 0.5, (b0 + b1) / 2, z0 + 0.25);
  // os dias contados na parede
  m.mat('liso');
  p.poe(x1 - 0.012, z0 + 1.15, 0, () => {
    for (let g = 0; g < 4; g++) {
      for (let i = 0; i < 4; i++) m.bloco([0.006, 0.12, 0.008], [0, 1.35 - (g >> 1) * 0.2, (g & 1) * 0.24 + i * 0.035], '#23262b', { tapa: false });
      m.em(0, 1.41 - (g >> 1) * 0.2, (g & 1) * 0.24 + 0.053, 0, () => m.cano([[0, -0.045, -0.075], [0, 0.045, 0.075]], 0.005, '#23262b', 4));
    }
  });

  // quem está preso
  const px = x1 - 0.5;
  const hoje = () => PRESOS[p.ctx.clock.day % PRESOS.length];
  PRESOS.forEach((q) => p.pessoa(() => q.look, px, z0 + 0.3, 0, 'sentado', 0.46, () => hoje() === q));
  let [n, visto] = [0, 0];
  const conversa = (): Action => ({
    label: `Falar com ${hoje().nome}`,
    run: () => {
      const q = hoje();
      const junto = !!p.ctx.crime?.preso;
      // (preso junto, primeiro ele recebe quem chegou)
      const fala = junto && visto < q.preso.length ? q.preso[visto++] : q.falas[n++ % q.falas.length];
      p.ctx.hud.toast(`${q.nome}: "${fala}"`, 5);
      p.ctx.needs?.add('diversao', 2);
    },
  });
  p.ponto('Preso', px, 1.0, z0 + 0.45, 1.5, () => [conversa()]);
  p.ponto('Grade da cela', px - 0.7, 1.1, z1 + 0.15, 1.3, () => (p.ctx.crime?.preso ? [] : [conversa()]));
  for (const x of [x0 + 0.65, x0 + 1.45]) p.assento('Banco da cela', x, 0.46, z0 + 0.3, 0, () => [conversa()]);
}

const delegacia: Tipo = {
  medida: () => ({ W: 9, D: 8.6, H: 3.2, piso: ['granilite', '#c9c4b8'], paredes: [{ ate: 1.2, mat: 'tinta', cor: '#4a5a6a' }, { ate: 1.26, mat: 'tinta', cor: '#1d1d1f' }, { mat: 'tinta', cor: '#dfe2dc' }], teto: ['forro', '#eceee8'], luzes: luzes(9, 8.6, 2, 2), lampada: '#eef4ff', forca: 4.4, fresco: true }),
  monta: (p) => {
    const { m } = p;
    const { W, D } = p.o;
    p.movel(-1.2, -4.2, 0, [4.0, 1.1, 0.6], () => { recepcao(m, 4.0, '#3a4a5a', '#d9dde2'); m.em(-1.0, 0, 0, PI, () => computador(m, TELA.mesa, 0.77, null)); });
    const quem = dono(p, -0.8, -4.95, FARDA('#5a6a7a', '#1d1d1f'));
    fala(p, -0.9, -3.7, () => (quem.aqui ? [{ label: 'Pedir informação', run: () => p.ctx.hud.toast(`${p.s.dono}: "${sorteia(['De noite, prefere a avenida: tem luz e tem viatura.', 'Se te levarem alguma coisa, vem aqui e faz o BO.', 'No morro tá tranquilo. Mas anda ligado.', 'Achou documento na rua? Entrega aqui.'])}"`, 5) }, ...(p.ctx.crime?.noBalcao() ?? [])] : []));
    for (const [x, z] of [[-3.0, -7.0], [0.2, -7.0]]) { p.movel(x, z, 0, [1.4, 0.76, 0.7], () => { escrivaninha(m, 1.4, '#a8875a'); m.em(0.3, 0, 0, PI, () => computador(m, TELA.mesa, 0.755, null)); }); p.poe(x, z - 0.75, 0, () => cadeiraGiratoria(m, '#2a2d33')); }
    p.pessoa(() => ({ skin: '#8a5a3b', hair: '#1a1410', mustache: true, outfit: { name: 'escrivão', shirt: '#cfd8e0', stripe: '#3a4a5a', shorts: '#2a2f38', cap: null, estampa: 'botoes', sandal: '#1d1d1d', calca: true } }), -3.0, -7.75, 0, 'digita', 0.47);
    cela(p);
    for (const z of [-2.0]) { p.movel(W / 2 - 0.4, z, -PI / 2, [2.2, 0.45, 0.5], () => longarina(m, 4, '#3a4a5a')); p.assento('Banco', W / 2 - 0.42, 0.46, z + 0.3, -PI / 2); p.fregues(W / 2 - 0.42, z - 0.85, -PI / 2, 'sentado', 0.46); }
    for (let i = 0; i < 3; i++) p.movel(-W / 2 + 0.35, -5.6 - i * 0.52, PI / 2, [0.48, 1.32, 0.6], () => arquivo(m, '#7a8486'));
    quadros(p, [[QUADRO.calendario, -1.4, 1.8, -D + 0.01, 0, 0.5, 0.65], [QUADRO.relogio, 0.4, 2.3, -D + 0.01, 0, 0.4, 0.4], [QUADRO.fumar, W / 2 - 0.01, 1.8, -3.6, -PI / 2, 0.4, 0.4]]);
    p.placa(['PLANTÃO 24 HORAS'], 2.6, 0.42, -1.2, 2.6, -D + 0.02, 0, '#1d2b3a', '#ffffff');
    p.ventilador(-0.5, -2.6);
    p.pega.push(p.em(-3.6, 0, -3.4));
    p.entrega.push(p.em(1.6, 0, -6));
  },
};

const bombeiros: Tipo = {
  medida: () => ({ W: 11, D: 10, H: 4.4, piso: ['granilite', '#c0bab0'], paredes: [{ ate: 1.4, mat: 'tinta', cor: '#b3131a' }, { ate: 1.48, mat: 'tinta', cor: '#f2c12e' }, { mat: 'tinta', cor: '#f0ede4' }], teto: ['compensado', '#d2ccc0'], luzes: luzes(11, 10, 2, 2), lampada: '#f4f8ff', forca: 5.4 }),
  monta: (p) => {
    const { m } = p;
    const { W, D } = p.o;
    p.movel(-2.6, -D + 0.35, 0, [4.6, 1.85, 0.45], () => armarios(m, 12, '#b3131a'));
    p.poe(-2.6, -D + 0.95, 0, () => { for (let i = 0; i < 7; i++) m.em(-1.8 + i * 0.6, 0, 0, 0, () => { m.mat('borracha'); for (const s of [-1, 1]) m.fofo([0.11, 0.32, 0.26], [s * 0.08, 0, 0], '#1d1d1f', { m: 2, tapa: false }); }); });
    // capacetes e mangueiras enroladas
    p.poe(W / 2 - 0.05, -4.4, -PI / 2, () => { for (let i = 0; i < 6; i++) m.em(-1.8 + i * 0.72, 0, 0.16, 0, () => { m.mat('liso', 0, { brilho: 0.5 }); m.torno([[0.19, 0], [0.13, 0.03], [0.12, 0.1], [0.07, 0.16], [0.001, 0.18]], [0, 1.9, 0], i % 3 ? '#f2c12e' : '#b3131a', 12); m.mat('tecido'); m.torno([[0.24, -0.04], [0.28, 0], [0.24, 0.04], [0.1, 0.04], [0.1, -0.04]], [0, 1.3, 0.0], '#d9cdb0', 16); }); });
    const quem = dono(p, 1.6, -4.4, FARDA('#c8461e', '#f2c12e'));
    fala(p, 1.6, -3.9, () => (quem.aqui ? [{ label: 'Perguntar do serviço', run: () => p.ctx.hud.toast(`${p.s.dono}: "${sorteia(['Queimada no segundo semestre é toda semana.', 'O caminhão tá sempre de tanque cheio.', 'Aqui o café nunca acaba.', 'Resgate de gato é treino, viu?'])}"`, 5) }] : []));
    p.movel(1.9, -6.6, 0, [2.0, 0.76, 0.9], () => { mesaMadeira(m, 2.0, 0.9, 0.75, '#8a5a32'); copo(m, 0.3, 0.75, 0.1, '#3a1a0c'); copo(m, -0.5, 0.75, -0.1, '#3a1a0c'); });
    for (const [x, z, ry] of [[1.3, -7.35, 0], [2.4, -7.35, 0], [1.3, -5.85, PI], [2.4, -5.85, PI]]) { p.poe(x, z, ry, () => cadeiraMadeira(m, '#8a5230')); p.coluna(0.2, 0.45, x, z); if (x > 2) p.fregues(x, z, ry, 'domino', 0.46); else p.assento('Cadeira', x, 0.47, z, ry, () => comerDaSacola(p), 'Sentar', -0.7); }
    // cano de descer
    p.poe(-3.6, -3.2, 0, () => { m.mat('inox'); m.cano([[0, 0, 0], [0, p.o.H, 0]], 0.04, '#e8c86a', 8); m.mat('borracha'); m.cilindro(0.5, 0.5, 0.05, [0, 0, 0], '#2a2a2e', { lados: 18, tapa: false }); });
    p.coluna(0.06, 3, -3.6, -3.2);
    for (let i = 0; i < 4; i++) p.poe(-W / 2 + 0.3, -1.4 - i * 0.42, PI / 2, () => { m.mat('liso', 0, { brilho: 0.4 }); m.torno([[0.08, 0], [0.09, 0.05], [0.09, 0.42], [0.04, 0.5], [0.03, 0.56]], [0, 0, 0], '#c4161c', 10); });
    p.movel(-W / 2 + 0.4, -5.6, PI / 2, [1.2, 0.95, 0.5], () => { balcao(m, 1.2, 0.5, 0.9, ['azulejo', '#ffffff'], ['inox', INOX]); m.em(0, 0.9, 0, 0, () => maquinaDeCafe(m, '#3a3f45')); });
    deGraca(p, 'Café do quartel', 'Tomar um café', -W / 2 + 1.0, -5.6, { energia: 10, sede: 4 }, 'Café forte de quartel!');
    p.placa(['EMERGÊNCIA 193'], 2.8, 0.6, 2.6, 3.0, -D + 0.02, 0, '#b3131a', '#ffffff');
    p.pega.push(p.em(-4.2, 0, -8.4));
    p.entrega.push(p.em(3.8, 0, -3));
  },
};

const escola: Tipo = {
  medida: (s) => ({ W: 9, D: 9.4, H: 3.3, piso: ['granilite', '#cfc8b8'], paredes: [{ ate: 1.3, mat: 'tinta', cor: s.id === 62 ? '#3f6fa8' : '#5a9a86' }, { ate: 1.36, mat: 'tinta', cor: '#ffffff' }, { mat: 'tinta', cor: '#f6f2e2' }], teto: ['forro', '#ffffff'], luzes: luzes(9, 9.4, 2, 2), lampada: '#f6faff', forca: 4.6, fresco: true }),
  monta: (p, j) => {
    const { m } = p;
    const { W, D } = p.o;
    const { ctx } = p;
    p.poe(0, -D + 0.01, 0, () => lousa(m, 4.4, 1.2), 1.75);
    p.movel(-2.8, -D + 1.3, 0, [1.4, 0.76, 0.7], () => escrivaninha(m, 1.4, '#c9a878'));
    const quem = dono(p, -0.6, -D + 1.2);
    const aula = (): Action[] => {
      if (ocupado()) return [];
      if (j.ficha.diploma) return [{ label: 'Você já tem o certificado', run: () => ctx.hud.toast(`${p.s.dono}: "Meu orgulho! Com o certificado, qualquer bico te paga melhor."`, 5) }];
      if (j.ficha.ultimaAula === ctx.clock.day) return [{ label: 'A próxima aula é amanhã', run: () => ctx.hud.toast(`${p.s.dono}: "Por hoje chega. Revisa a lição e volta amanhã!"`) }];
      return [{
        label: `Assistir à aula (${j.ficha.aulas + 1} de ${AULAS})`,
        run: () => {
          passaTempo(ctx, sorteia(['Aula de português...', 'Aula de matemática...', 'Aula de história do Ceará...']), 120, 4, () => {
            j.ficha.aulas++;
            j.ficha.ultimaAula = ctx.clock.day;
            ctx.needs?.add('energia', -8);
            return j.ficha.diploma ? 'Você terminou o supletivo e ganhou o certificado! Agora os bicos pagam 10% a mais.' : `Aula ${j.ficha.aulas} de ${AULAS} do supletivo. Volte amanhã para a próxima.`;
          });
        },
      }];
    };
    fala(p, -0.5, -D + 1.8, () => (quem.aqui ? aula() : []), 2.0);
    for (let l = 0; l < 3; l++) for (let c = 0; c < 4; c++) {
      const [x, z] = [-2.85 + c * 1.9, -5.6 + l * 1.5];
      p.poe(x, z, PI, () => carteira(m, l % 2 ? '#c9a878' : '#b98a52'));
      p.solido(0.6, 0.74, 0.42, x, z - 0.6);
      p.coluna(0.2, 0.44, x, z);
      if ((c * 5 + l * 3 + p.s.id) % 4 === 0) p.fregues(x, z, PI, 'digita', 0.45);
      else p.assento('Carteira', x, 0.46, z, PI, aula, 'Sentar', -0.7);
    }
    p.movel(W / 2 - 0.25, -4.6, -PI / 2, [2.6, 1.6, 0.36], () => { const ys = [0.2, 0.6, 1.0, 1.35]; estante(m, 2.6, 0.36, 1.6, ys, 'compensado', '#c9a878'); m.mat('liso'); ys.forEach((y, a) => { for (let i = 0; i < 34; i++) { const h = 0.2 + ((i * 7 + a) % 5) * 0.02; m.miudo(-1.2 + i * 0.07, y + 0.1, 0.08, [0, 0, 1], () => m.bloco([0.055, h, 0.17], [-1.2 + i * 0.07, y + 0.026, 0.02], ['#7a1f1a', '#1f3f6a', '#2f6a3a', '#c79a3a'][(i * 3 + a) % 4], { faces: 'fdec', tapa: false })); } }); });
    p.poe(W / 2 - 0.4, -1.0, 0, () => lixeira(m, '#2c63b8'));
    quadros(p, [[QUADRO.calendario, -W / 2 + 0.01, 1.8, -7.4, PI / 2, 0.5, 0.65], [QUADRO.relogio, 3.4, 2.5, -D + 0.01, 0, 0.4, 0.4], [QUADRO.jangada, -W / 2 + 0.01, 1.8, -4.2, PI / 2, 1.0, 0.75]]);
    p.placa(['SUPLETIVO: ENSINO DE GRAÇA', 'PARA JOVENS E ADULTOS'], 2.4, 0.62, W / 2 - 0.02, 2.3, -7.6, -PI / 2, '#ffffff', '#1f3f6a');
    p.ventilador(-1.8, -4);
    p.ventilador(1.8, -4);
    p.pega.push(p.em(3.8, 0, -8.2));
    p.entrega.push(p.em(3.6, 0, -2.2));
  },
};

/** Sentar e rezar: acalma, distrai um pouco e descansa. */
const reza = (p: Planta) => (): Action[] => (ocupado() ? [] : [{ label: 'Rezar em silêncio', run: () => void passaTempo(p.ctx, 'Em silêncio...', 20, 10, () => { p.ctx.needs?.add('energia', 8); p.ctx.needs?.add('calor', -10); return 'Saiu com o coração mais leve.'; }) }]);

const igreja: Tipo = {
  medida: (s) => ({ W: s.id === 13 ? 11 : 8.4, D: s.id === 13 ? 19 : 14, H: s.id === 13 ? 7 : 5.2, piso: ['hidraulico', '#ffffff'], paredes: [{ ate: 1.4, mat: 'tinta', cor: '#d9c08a' }, { ate: 1.5, mat: 'tinta', cor: '#b0883a' }, { mat: 'tinta', cor: '#fbf6ea' }], teto: ['madeira', '#8a5a36'], luzes: s.id === 13 ? luzes(11, 19, 2, 3) : luzes(8.4, 14, 2, 2), lampada: '#ffe6b8', forca: s.id === 13 ? 9 : 6, fresco: true }),
  monta: (p) => {
    const { m } = p;
    const { W, D, H } = p.o;
    p.movel(0, -D + 1.8, 0, [W - 2, 0.3, 3.2], () => { m.mat('granito', 0, { gira: true }); m.bloco([W - 2, 0.3, 3.2], [0, 0, 0], '#d9d2c2'); m.bloco([W - 1.4, 0.15, 3.8], [0, 0, 0], '#cfc6b4'); });
    p.poe(0, -D + 2.0, 0, () => altar(m), 0.3);
    p.solido(2.0, 1.3, 0.8, 0, -D + 2.0);
    p.poe(0, -D + 0.02, 0, () => { m.mat('tinta'); m.bloco([W * 0.42, H * 0.72, 0.1], [0, 0.3, 0.03], '#7a96b8', { faces: 'fdec', tapa: false }); m.mat('liso', 0, { brilho: 0.4 }); for (const x of [-1, 1]) m.cilindro(0.14, 0.16, H * 0.72, [x * W * 0.23, 0.3, 0.14], '#d9b85a', { lados: 10 }); m.bloco([W * 0.52, 0.22, 0.3], [0, 0.3 + H * 0.72, 0.12], '#d9b85a', { tapa: false }); m.em(0, H * 0.48, 0.1, 0, () => cruzDeMadeira(m, H * 0.36, '#5a3420')); });
    for (const l of [-1, 1]) p.poe(l * W * 0.36, -D + 0.6, 0, () => { m.mat('granito'); m.bloco([0.6, 1.2, 0.5], [0, 0.0, 0], '#e9e2d4'); m.mat('tecido'); m.torno([[0.2, 0], [0.22, 0.1], [0.16, 0.5], [0.12, 0.72], [0.05, 0.78]], [0, 1.2, 0], l < 0 ? '#3f6fb8' : '#8a5a36', 10); m.mat('liso'); m.torno([[0.03, 0.78], [0.07, 0.86], [0.06, 0.95], [0.001, 1.0]], [0, 1.2, 0], '#d9a37a', 8); });
    const n = Math.floor((D - 6.2) / 1.05);
    const bw = W / 2 - 1.5;
    for (let i = 0; i < n; i++) for (const l of [-1, 1]) {
      const [x, z] = [l * (bw / 2 + 0.75), -1.9 - i * 1.05];
      p.movel(x, z, PI, [bw, 0.45, 0.42], () => bancoDeIgreja(m, bw, '#7a4a28'));
      p.solido(bw, 0.95, 0.06, x, z + 0.22);
      if ((i * 3 + l) % 4 === 0) p.fregues(x + 0.4 * l, z, PI, 'sentado', 0.46);
      else if (i % 2 === 0) p.assento('Banco', x - l * (bw / 2 - 0.5), 0.47, z, PI, reza(p), 'Sentar', 0.62);
    }
    const quem = dono(p, W * 0.24, -D + 3.9, { shirt: '#f4f1ea', stripe: '#7a1f1a', shorts: '#1d1d1f', estampa: 'botoes', sandal: '#1d1d1d', saia: false, calca: true });
    fala(p, W * 0.22, -D + 4.3, () => (quem.aqui ? [{ label: 'Pedir a bênção', run: () => { p.ctx.needs?.add('diversao', 5); p.ctx.hud.toast(`${p.s.dono}: "Deus te abençoe e te guarde, meu filho."`, 4); } }] : []));
    // vitrais de luz nas paredes
    for (const l of [-1, 1]) for (let i = 0; i < Math.floor(D / 4); i++) p.poe(l * (W / 2 - 0.01), -2.8 - i * 3.6, -l * (PI / 2), () => { const [w, h, y] = [0.9, H * 0.36, H * 0.42]; m.mat('liso'); m.bloco([w + 0.16, h + 0.16, 0.04], [0, y - 0.08, 0.02], '#cfc6b4', { faces: 'fdecb', tapa: false }); m.aceso(3, () => { for (let a = 0; a < 3; a++) for (let b = 0; b < 5; b++) m.quad([-w / 2 + (a * w) / 3 + 0.01, y + (b * h) / 5 + 0.01, 0.045], [-w / 2 + ((a + 1) * w) / 3 - 0.01, y + (b * h) / 5 + 0.01, 0.045], [-w / 2 + ((a + 1) * w) / 3 - 0.01, y + ((b + 1) * h) / 5 - 0.01, 0.045], [-w / 2 + (a * w) / 3 + 0.01, y + ((b + 1) * h) / 5 - 0.01, 0.045], ['#3f6fb8', '#c0392b', '#e8b83a', '#2f8f5a', '#7a4aa8'][(a * 2 + b + i) % 5]); }); });
    p.poe(-W / 2 + 0.5, -0.7, 0, () => { m.mat('granito'); m.torno([[0.2, 0], [0.1, 0.1], [0.08, 0.7], [0.26, 0.85], [0.28, 0.95], [0.2, 0.92]], [0, 0, 0], '#e9e2d4', 14); });
    p.pega.push(p.em(-W * 0.36, 0, -D + 4));
    p.entrega.push(p.em(0, 0, -3));
  },
};

const evangelica: Tipo = {
  medida: () => ({ W: 8, D: 11.5, H: 3.8, piso: ['ceramica', '#efe9dc'], paredes: [{ ate: 1.1, mat: 'madeira', cor: '#9a6a3e' }, { mat: 'tinta', cor: '#f7f3ea' }], teto: ['forro', '#ffffff'], luzes: luzes(8, 11.5, 2, 2), lampada: '#fff4e0', forca: 5, fresco: true }),
  monta: (p) => {
    const { m } = p;
    const { W, D } = p.o;
    p.movel(0, -D + 1.2, 0, [W - 1.6, 0.3, 2.2], () => { m.mat('madeira', 0, { gira: true }); m.bloco([W - 1.6, 0.3, 2.2], [0, 0, 0], '#8a5a32'); });
    p.poe(0, -D + 1.7, 0, () => pulpito(m, '#6a4428'), 0.3);
    p.solido(0.7, 1.4, 0.5, 0, -D + 1.7);
    p.poe(0, -D + 0.02, 0, () => cruzDeMadeira(m, 1.6, '#6a4428'), 2.3);
    p.placa(['DEUS É FIEL'], 2.4, 0.42, 0, 3.4, -D + 0.02, 0, '#f7f3ea', '#1f3f6a');
    p.poe(-2.4, -D + 0.9, 0.3, () => { m.em(0, 0, 0, 0, () => caixaDeSom(m, 0.5, 0.95, 0.42)); }, 0.3);
    p.poe(2.4, -D + 0.9, -0.3, () => { m.mat('liso', 0, { brilho: 0.4 }); m.bloco([1.1, 0.1, 0.34], [0, 0.8, 0], '#1d1d1f'); m.bloco([1.0, 0.012, 0.13], [0, 0.9, 0.08], '#fbfaf4', { tapa: false }); for (const s of [-1, 1]) m.cano([[s * 0.4, 0, -s * 0.15], [-s * 0.4, 0.8, s * 0.15]], 0.016, '#3a3f45', 4); }, 0.3);
    for (let i = 0; i < 6; i++) for (let c = 0; c < 6; c++) {
      const [x, z] = [(c < 3 ? -3.0 : 1.4) + (c % 3) * 0.8, -1.8 - i * 1.0];
      p.poe(x, z, PI, () => cadeiraPlastica(m, '#ffffff'));
      p.coluna(0.2, 0.44, x, z);
      if ((i * 5 + c * 3 + p.s.id) % 7 === 0) p.fregues(x, z, PI, 'sentado', 0.45);
      else if ((c === 2 || c === 3) && i % 2 === 0) p.assento('Cadeira', x, 0.46, z, PI, reza(p), 'Sentar', 0.62);
    }
    const quem = dono(p, 1.3, -D + 3.1, { shirt: '#ffffff', stripe: '#1f3f6a', shorts: '#1f2a3a', estampa: 'botoes', sandal: '#1d1d1d', saia: false, calca: true });
    fala(p, 1.2, -D + 3.5, () => (quem.aqui ? [{ label: 'Pedir uma oração', run: () => { p.ctx.needs?.add('diversao', 5); p.ctx.hud.toast(`${p.s.dono}: "Tá entregue, irmão. Vai em paz!"`, 4); } }] : []));
    p.ventilador(-1.9, -4);
    p.ventilador(1.9, -4);
    p.pega.push(p.em(-3.4, 0, -D + 3));
    p.entrega.push(p.em(0, 0, -3));
  },
};

// ------------------------------------------------------------------ oficinas, galpões e sítio

const borracharia: Tipo = {
  medida: () => ({ W: 7, D: 7, H: 3.4, piso: ['granilite', '#8f8a82'], paredes: [{ ate: 1.4, mat: 'tinta', cor: '#2f4f86' }, { mat: 'tinta', cor: '#d9d4c4' }], teto: ['compensado', '#a8a196'], luzes: luzes(7, 7, 1, 2), lampada: '#f4f6ff', forca: 4.6, som: ['radio', 0.3, -2, -6] }),
  monta: (p) => {
    const { m } = p;
    const { W, D } = p.o;
    for (const [x, z, n] of [[-2.9, -1.0, 6], [-2.9, -1.8, 5], [-2.2, -1.2, 4], [2.9, -5.9, 7], [2.2, -6.2, 5], [2.9, -5.1, 4]]) { p.poe(x, z, 0, () => pneus(m, n, 0.32)); p.coluna(0.33, n * 0.18, x, z); }
    for (let i = 0; i < 6; i++) p.poe(-W / 2 + 0.15, -3.4 - i * 0.5, PI / 2, () => pneuEmPe(m, 0.31), i % 2 ? 1.5 : 1.5);
    p.movel(-1.3, -D + 0.36, 0, [2.6, 1.9, 0.62], () => bancadaDeOficina(m, 2.6));
    p.movel(W / 2 - 0.5, -2.8, -PI / 2, [1.2, 0.95, 0.5], () => compressor(m));
    // tanque de achar o furo e a máquina de desmontar
    p.movel(0.9, -3.4, 0, [1.0, 0.55, 0.9], () => { m.mat('liso', 0, { brilho: 0.3 }); m.torno([[0.42, 0], [0.48, 0.5], [0.45, 0.5], [0.44, 0.42]], [0, 0, 0], '#4a6a8a', 14); m.disco(0.44, [0, 0.42, 0], '#5a7a78', 14); });
    p.movel(-0.6, -4.2, 0, [0.7, 0.9, 0.7], () => { m.mat('liso', 0, { brilho: 0.3 }); m.bloco([0.5, 0.6, 0.5], [0, 0, 0], '#b3201e'); m.cilindro(0.26, 0.26, 0.06, [0, 0.6, 0], '#3a3f45', { lados: 14 }); m.cano([[0.3, 0.6, -0.2], [0.3, 1.3, -0.2], [0, 1.35, 0]], 0.03, '#3a3f45', 6); m.em(0, 0.66, 0, 0, () => pneus(m, 1, 0.3, 0)); });
    const quem = dono(p, 0.2, -5.2);
    fala(p, 0.3, -4.7, () => (quem.aqui ? [atividade(p, 'Prosear um pouco', 0, 'Jogando conversa fora...', 15, 8, () => sorteia(['Aprendeu a tirar câmara de ar com duas espátulas.', 'Ouviu a história do prego que furou quatro pneus.']))] : []));
    p.movel(1.9, -1.1, 0.2, [0.4, 0.44, 0.4], () => cadeiraPlastica(m, '#f4f1ea'));
    p.assento('Cadeira', 1.9, 0.46, -1.1, 0.2, () => comerDaSacola(p));
    quadros(p, [[QUADRO.verdao, W / 2 - 0.01, 1.9, -1.4, -PI / 2, 0.7, 0.7], [QUADRO.calendario, 1.0, 1.9, -D + 0.01, 0, 0.5, 0.65]]);
    p.placa(['CONSERTO R$ 3,00', 'CALIBRAGEM GRÁTIS'], 1.8, 0.6, 1.9, 2.6, -D + 0.02, 0, '#f2c12e', '#1d1d1f');
    p.pega.push(p.em(1.5, 0, -5.9));
    p.entrega.push(p.em(-2.3, 0, -2.6));
  },
};

/** Fusca de portas abertas não cabe aqui: o carro na oficina é uma carcaça simples no elevador. */
const oficina: Tipo = {
  medida: () => ({ W: 12, D: 11.5, H: 4.8, piso: ['granilite', '#8a857c'], paredes: [{ ate: 1.5, mat: 'tinta', cor: '#3a6a5a' }, { mat: 'tinta', cor: '#d9d6ca' }], teto: ['compensado', '#a39c90'], luzes: luzes(12, 11.5, 2, 2), lampada: '#eef4ff', forca: 6, som: ['radio', 0.3, 4, -10] }),
  monta: (p) => {
    const { m } = p;
    const { W, D } = p.o;
    const carro = (cor: Cor, alto: number, capo: boolean) => {
      m.mat('liso', 0, { brilho: 0.45 });
      m.fofo([1.62, 0.62, 3.9], [0, alto + 0.3, 0], cor, { m: 6, quina: 5 });
      m.fofo([1.44, 0.6, 2.0], [0, alto + 0.86, -0.2], '#2a343c', { m: 5, quina: 3.4, tapa: false });
      m.fofo([1.3, 0.07, 1.5], [0, alto + 1.42, -0.2], cor, { m: 4, quina: 4, tapa: false });
      for (const s of [-1, 1]) m.torno([[0.09, 0], [0.1, 0.05], [0.001, 0.07]], [s * 0.55, alto + 0.6, 1.93], '#fbf6e2', 10);
      m.mat('inox');
      for (const z of [-1.98, 1.98]) m.bloco([1.6, 0.1, 0.08], [0, alto + 0.36, z], '#c9ced2', { tapa: false });
      for (const x of [-0.78, 0.78]) for (const z of [-1.2, 1.25]) m.em(x, alto + 0.3, z, PI / 2, () => m.em(0, 0, 0, 0, () => { m.mat('borracha'); m.torno([[0.17, -0.08], [0.28, -0.09], [0.3, -0.04], [0.3, 0.04], [0.28, 0.09], [0.17, 0.08]], [0, 0, 0], '#232326', 14); m.mat('inox'); m.disco(0.17, [0, 0.06, 0], '#b9bfc4', 12); m.disco(0.17, [0, -0.06, 0], '#b9bfc4', 12, true); }, PI / 2));
      if (capo) m.em(0, alto + 0.92, 0.85, 0, () => { m.mat('liso', 0, { brilho: 0.45 }); m.bloco([1.35, 0.04, 1.0], [0, 0, 0.5], cor, { faces: 'ftdecb', tapa: false }); }, -0.95);
    };
    p.movel(-2.9, -5.0, 0, [2.6, 0.2, 4.4], () => { m.mat('liso', 0, { brilho: 0.3 }); for (const s of [-1, 1]) { m.bloco([0.3, 2.6, 0.3], [s * 1.3, 0, 0], '#b3201e'); m.bloco([0.4, 0.1, 3.4], [s * 0.6, 1.55, 0], '#3a3f45'); } carro('#e8e4d8', 1.62, false); });
    p.solido(0.4, 2.6, 0.4, -4.2, -5.0);
    p.solido(0.4, 2.6, 0.4, -1.6, -5.0);
    p.movel(2.6, -4.6, 0, [1.7, 1.45, 4.0], () => carro('#2c63b8', 0, true));
    p.movel(-2.6, -D + 0.36, 0, [4.4, 1.9, 0.62], () => bancadaDeOficina(m, 4.4));
    p.movel(2.0, -D + 0.4, 0, [3.0, 2.6, 0.7], () => estanteDeDeposito(m, 3.0, 0.7, 2.7, 3, 3));
    for (const [x, c] of [[4.6, '#2c63b8'], [5.3, '#c0392b']] as [number, Cor][]) { p.poe(x, -D + 0.5, 0, () => tambor(m, c)); p.coluna(0.3, 0.87, x, -D + 0.5); }
    for (const [x, z, n] of [[5.3, -1.0, 4], [5.3, -1.9, 3]]) { p.poe(x, z, 0, () => pneus(m, n)); p.coluna(0.32, n * 0.18, x, z); }
    p.movel(-W / 2 + 0.5, -2.0, PI / 2, [1.2, 0.95, 0.5], () => compressor(m));
    const quem = dono(p, 0.4, -6.6, FARDA('#3a5a78', '#f2c12e'));
    fala(p, 0.4, -6.0, () => (quem.aqui ? [atividade(p, 'Olhar o serviço', 0, 'Vendo o motor aberto...', 20, 9, () => sorteia(['Aprendeu a diferença entre a biela e o pistão.', 'Segurou a lanterna. Aqui é cargo de confiança!']))] : []));
    p.fregues(2.6, -2.2, PI, 'olha');
    quadros(p, [[QUADRO.calendario, W / 2 - 0.01, 1.9, -4.0, -PI / 2, 0.55, 0.7], [QUADRO.verdao, W / 2 - 0.01, 1.9, -5.2, -PI / 2, 0.7, 0.7]]);
    p.placa(['MECÂNICA EM GERAL', 'RETÍFICA • FREIO • EMBREAGEM'], 3.4, 0.7, 1.2, 3.6, -D + 0.02, 0, '#f2c12e', '#1d1d1f');
    p.pega.push(p.em(1.9, 0, -D + 1.6));
    p.entrega.push(p.em(1.0, 0, -4.4));
  },
};

const deposito: Tipo = {
  medida: () => ({ W: 12, D: 11.5, H: 4.8, piso: ['granilite', '#a8a29a'], paredes: [{ ate: 1.4, mat: 'tinta', cor: '#1f5fa8' }, { mat: 'tinta', cor: '#e2dfd4' }], teto: ['compensado', '#b0a99c'], luzes: luzes(12, 11.5, 2, 2), lampada: '#f4f6ff', forca: 6, som: ['radio', 0.2, 4, -9] }),
  monta: (p) => {
    const { m } = p;
    const { W, D } = p.o;
    const abre = vende(p, p.em(3.2, 1, -3.4));
    caixa(p, 3.4, -3.6, 2.8, ['compensado', '#1f5fa8'], ['compensado', '#d9dde2'], undefined, () => [{ label: 'Comprar', run: abre }], () => m.em(0.9, 0, -0.05, PI, () => computador(m, TELA.mesa, 1.02, null)));
    // botijões, garrafões e engradados
    const gas = p.s.id === 80;
    if (gas) for (let i = 0; i < 24; i++) p.poe(-W / 2 + 0.6 + (i % 4) * 0.42, -2.0 - Math.floor(i / 4) * 0.42, i, () => botijao(m, i % 5 ? '#2f6fb8' : '#8a9298'));
    else for (const z of [-2.4, -3.8]) p.poe(-W / 2 + 1.2, z, PI / 2, () => palete(m, 4, '#d6322a', false));
    p.solido(1.8, 0.6, 2.7, -W / 2 + 1.25, -3.05);
    p.movel(-W / 2 + 0.9, -6.6, PI / 2, [2.4, 1.3, 1.2], () => { m.mat('madeira'); for (const y of [0.0, 0.56]) { m.bloco([2.4, 0.06, 1.0], [0, y, 0], '#8a6238', { tapa: false }); for (let i = 0; i < 12; i++) m.em(-1.0 + (i % 6) * 0.4, y + 0.06, i < 6 ? -0.24 : 0.24, 0, () => garrafao(m)); m.mat('madeira'); } });
    for (let c = 0; c < 5; c++) for (let a = 0; a < 5 - (c % 2); a++) p.poe(-0.9 + c * 0.42, -D + 0.6, 0, () => engradado(m, c % 2 ? '#c62828' : '#f2b705', a === 4 - (c % 2)), a * 0.3);
    p.solido(2.2, 1.5, 0.6, -0.05, -D + 0.6);
    for (const x of [3.0]) p.movel(x, -D + 0.5, 0, [4.4, 3.4, 0.9], () => estanteDeDeposito(m, 4.4, 0.9, 3.5, 3, 7));
    p.movel(0.6, -5.8, 0, [1.1, 1.5, 1.0], () => palete(m, 4, '#b98a52', false));
    p.movel(2.4, -6.4, 0, [1.1, 1.1, 1.0], () => palete(m, 3, '#c9ced2', false));
    quadros(p, [[QUADRO.calendario, W / 2 - 0.01, 1.8, -2.4, -PI / 2, 0.5, 0.65]]);
    p.placa(gas ? ['GÁS E ÁGUA NA SUA PORTA'] : ['SÓ NO ATACADO'], 3.8, 0.55, 0, 3.7, -D + 0.02, 0, '#f2c12e', '#1d1d1f');
    p.fregues(0.4, -3.6, -PI / 2, 'olha');
    p.pega.push(p.em(-0.1, 0, -D + 1.7));
    p.entrega.push(p.em(0.0, 0, -1.6));
  },
};

const fabrica: Tipo = {
  medida: () => ({ W: 16, D: 15, H: 6, piso: ['granilite', '#9c968c'], paredes: [{ ate: 2, mat: 'tinta', cor: '#4a7a86' }, { ate: 2.1, mat: 'tinta', cor: '#f2c12e' }, { mat: 'tinta', cor: '#dcd8cc' }], teto: ['compensado', '#a8a094'], luzes: luzes(16, 15, 3, 2), lampada: '#eef6ff', forca: 9, som: ['fan', 0.35, 0, -8] }),
  monta: (p) => {
    const { m } = p;
    const { W, D } = p.o;
    const k = p.s.id % 3;
    const cores: Cor[] = ['#2f6f86', '#3a7a4a', '#c46a1f'];
    for (const [i, x] of [-5.2, -1.8, 1.8].entries()) p.movel(x, -D + 2.0, 0, [2.6, 1.7, 1.15], () => maquina(m, 2.6, cores[(i + k) % 3], (i + k) % 3));
    const carga: Cor[] = p.s.id === 83 ? ['#e85a3a', '#f2c12e', '#3aa6a0', '#f4efe2', '#2c63b8'] : p.s.id === 88 ? ['#f2b705', '#c62828', '#f2b705', '#c62828', '#f2b705'] : ['#c69a63', '#b98a52', '#d2ab78', '#c69a63', '#b98a52'];
    p.movel(-2.0, -7.6, 0, [8.6, 1.0, 0.7], () => esteira(m, 8.6, [...carga, ...carga]));
    p.movel(-2.0, -4.8, 0, [6.4, 1.0, 0.7], () => esteira(m, 6.4, carga));
    for (const x of [-4.6, -2.2, 0.4]) p.fregues(x, -8.35, 0, 'joga');
    for (const [x, z] of [[5.0, -3.0], [5.0, -4.6], [6.8, -3.0], [6.8, -4.6]]) p.movel(x, z, 0, [1.1, 1.4, 1.0], () => palete(m, 4 - (z < -4 ? 1 : 0), carga[Math.abs(Math.round(x)) % carga.length], false));
    // a cidade para onde vai cada palete
    for (const q of PALETES) p.placa([q.cidade], 1.1, 0.36, q.x, q.z < -4 ? 2.35 : 1.72, q.z + 0.1, 0, '#f4efe2', '#1d1d1f');
    p.movel(5.4, -D + 0.7, 0, [4.4, 4.0, 1.0], () => estanteDeDeposito(m, 4.4, 1.0, 4.2, 3, k));
    if (p.s.id === 83) for (const z of [-6, -9]) p.poe(-W / 2 + 0.3, z, PI / 2, () => { m.mat('panos', PANO.croche, { brilho: 0 }); m.quad([-1.2, 1.2, 0.05], [1.2, 1.2, 0.05], [1.2, 3.2, 0.05], [-1.2, 3.2, 0.05], '#ffffff'); });
    p.movel(-W / 2 + 0.4, -2.6, PI / 2, [2.6, 1.85, 0.45], () => armarios(m, 7, '#4a7a86'));
    const quem = dono(p, 2.9, -6.2, FARDA('#4a7a86', '#f2c12e'));
    fala(p, 2.9, -5.6, () => (quem.aqui ? [{ label: 'Perguntar do trabalho', run: () => p.ctx.hud.toast(`${p.s.dono}: "Aqui tem vaga: conferir esteira, embalar e carregar o caminhão. Fala comigo!"`, 5) }] : []));
    p.placa(['USE O EQUIPAMENTO DE PROTEÇÃO', '0 ACIDENTES ESTE MÊS'], 4.0, 0.9, -2.0, 4.2, -D + 0.02, 0, '#f2c12e', '#1d1d1f');
    quadros(p, [[QUADRO.relogio, 1.6, 4.3, -D + 0.01, 0, 0.7, 0.7]]);
    p.pega.push(p.em(5.2, 0, -D + 2.0));
    p.entrega.push(p.em(5.9, 0, -5.8));
  },
};

const casa_farinha: Tipo = {
  medida: () => ({ W: 9, D: 9, H: 3.6, piso: ['vermelhao', '#8a5a3a'], paredes: [{ mat: 'tinta', cor: '#e2cfa8' }], teto: ['palha', '#a8804a'], luzes: luzes(9, 9, 2, 1), lampada: '#ffdca0', forca: 4 }),
  monta: (p) => {
    const { m } = p;
    const { W, D } = p.o;
    const abre = vende(p, p.em(2.4, 1, -4));
    p.movel(-2.2, -D + 2.2, 0, [2.2, 0.8, 2.2], () => fornoDeFarinha(m));
    // prensa de madeira
    p.movel(1.2, -D + 1.0, 0, [1.4, 1.9, 0.9], () => { m.mat('madeira'); for (const s of [-1, 1]) m.bloco([0.18, 2.1, 0.22], [s * 0.6, 0, 0], '#6a4628'); m.mat('madeira', 0, { gira: true }); m.bloco([1.5, 0.22, 0.26], [0, 1.9, 0], '#6a4628'); m.bloco([1.0, 0.5, 0.8], [0, 0.1, 0], '#8a6238'); m.mat('madeira'); m.cilindro(0.07, 0.07, 1.2, [0, 0.9, 0], '#8a6238', { lados: 10 }); m.cano([[-0.7, 1.55, 0.3], [0.7, 1.55, -0.3]], 0.03, '#a87b4e', 6); });
    // monte de mandioca
    p.movel(W / 2 - 1.0, -D + 1.4, 0, [1.6, 0.6, 1.6], () => { m.mat('madeira'); for (let i = 0; i < 34; i++) { const a = i * 2.4; const r = 0.12 * Math.sqrt(i); m.em(Math.cos(a) * r, 0.05 + Math.max(0, 0.42 - r * 0.55), Math.sin(a) * r, a * 1.7, () => m.torno([[0.012, -0.17], [0.045, -0.1], [0.05, 0.06], [0.02, 0.17]], [0, 0, 0], i % 3 ? '#7a5236' : '#8a6040', 6), 1.35); } });
    p.movel(2.5, -3.6, 0, [2.8, 0.85, 0.7], () => { mesaMadeira(m, 2.8, 0.7, 0.82, '#8a5a32'); for (let i = 0; i < 4; i++) m.em(-1.1 + i * 0.5, 0.82, 0, i, () => sacoAberto(m, 0.14, 0.26, '#e9dcc0', i % 2 ? COMIDA.farofa : COMIDA.arroz)); m.em(1.0, 0.82, 0, 0, () => balanca(m, '#d9dde0')); });
    const quem = dono(p, 2.2, -4.4);
    fala(p, 2.3, -3.2, () => (quem.aqui ? [{ label: 'Comprar', run: abre }] : []));
    for (const [x, z] of [[-3.7, -1.2], [-3.1, -1.4], [-3.8, -1.9]]) { p.poe(x, z, x, () => sacoAberto(m, 0.27, 0.7, '#d8c8a0', COMIDA.farofa)); p.coluna(0.27, 0.7, x, z); }
    p.fregues(-0.7, -D + 2.6, -PI / 2, 'olha');
    p.poe(3.9, -1.2, 0.2, () => tamborete(m, 0.45, ['madeira', '#8a5a32'], '#6a4628', 0.18));
    p.assento('Banquinho', 3.9, 0.46, -1.2, -0.6, () => comerDaSacola(p));
    quadros(p, [[QUADRO.santo, 0, 1.9, -D + 0.01, 0, 0.45, 0.58], [QUADRO.familia, W / 2 - 0.01, 1.8, -3, -PI / 2, 0.55, 0.55]]);
    p.pega.push(p.em(W / 2 - 1.2, 0, -D + 2.8));
    p.entrega.push(p.em(1.2, 0, -D + 2.0));
  },
};

export const PLANTAS: Record<string, Tipo> = {
  bodega, supermercado, padaria, bar, salao, farmacia, restaurante, pizzaria, lanhouse, hotel, roupas, calcados, variedades, papelaria, eletronicos, loterica, sorveteria, acougue, material, locadora, shows,
  hospital: saude(true), ubs: saude(false), delegacia, bombeiros, escola, igreja, evangelica, borracharia, oficina, deposito, fabrica, casa_farinha, corretora, moradia,
};

/** A planta de um serviço (o Liceu tem a dele, que é um prédio inteiro). */
export const tipoDe = (s: Servico): Tipo => (s.id === LICEU ? liceu : PLANTAS[s.tipo]);
