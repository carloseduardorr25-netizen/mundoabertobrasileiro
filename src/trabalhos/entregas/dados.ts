import type { NomeFeito } from '../../vehicles/oficina';
import type { Outfit } from '../../player/CharacterModel';
import type { Icone } from '../../ui/icones';
import type { Figura, Grade, Volume } from './Carga';

/** Os quatro trabalhos de entregador, as firmas que contratam e os números de cada um. */

export type Linha = 'pizza' | 'gas' | 'agua' | 'frete';

export interface Nivel {
  nome: string;
  xp: number;
  diaria: number;
  /** Pedidos por saída. */
  pedidos: number;
  /** Folga do prazo (vezes o tempo de quem faz o melhor caminho sem correr). */
  folga: number;
  novidade: string;
}

export interface DefDaLinha {
  linha: Linha;
  /** Como aparece na conversa com o dono. */
  emprego: string;
  titulo: string;
  icone: Icone;
  /** Quanto se ganha por entrega feita (centavos), fora a diária. */
  porEntrega: number;
  /** Quanto o freguês paga: de quanto a quanto (centavos). Zero: já vem pago, ele só assina. */
  preco: [number, number];
  /** Distância da firma às casas (m, em linha reta). */
  raio: [number, number];
  /** Velocidade de quem vai sem correr (m/s) e o tempo de cada porta (s), para a conta do prazo. */
  ritmo: number;
  porta: number;
  /** O que se leva ("a pizza"), e o que volta vazio com a moto. */
  oque: string;
  volta?: string;
  roupa: Outfit;
  niveis: Nivel[];
  /** Por que a carga estraga. */
  estraga: string;
}

const farda = (name: string, shirt: string, stripe: string, cap: string | null): Outfit => ({ name, shirt, stripe, shorts: '#2a2f38', cap, sandal: '#1d1d1d', estampa: 'botoes', calca: true });

export const LINHAS: Record<Linha, DefDaLinha> = {
  pizza: {
    linha: 'pizza', emprego: 'Entregador de pizza', titulo: 'EMPREGO: ENTREGADOR DE PIZZA', icone: 'comer', porEntrega: 110, preco: [1050, 2600], raio: [90, 380], ritmo: 7.5, porta: 24,
    oque: 'o pedido', roupa: farda('Uniforme da pizzaria', '#c4261d', '#ffe2a8', '#c4261d'), estraga: 'A pizza escorrega na curva fechada, na freada e no buraco.',
    niveis: [
      { nome: 'Novato', xp: 0, diaria: 700, pedidos: 2, folga: 1.75, novidade: '' },
      { nome: 'Entregador', xp: 140, diaria: 900, pedidos: 3, folga: 1.6, novidade: 'Três pedidos por saída e pedido urgente de vez em quando.' },
      { nome: 'Motoqueiro ligeiro', xp: 380, diaria: 1150, pedidos: 3, folga: 1.45, novidade: 'Prazo mais curto, gorjeta maior e a conta do troco é de cabeça.' },
      { nome: 'Rei da entrega', xp: 760, diaria: 1450, pedidos: 4, folga: 1.4, novidade: 'Quatro pedidos por saída: o baú vai cheio.' },
      { nome: 'Chefe dos motoqueiros', xp: 1300, diaria: 1900, pedidos: 4, folga: 1.3, novidade: 'O maior salário da pizzaria e os prazos mais apertados.' },
    ],
  },
  gas: {
    linha: 'gas', emprego: 'Entregador de gás', titulo: 'EMPREGO: ENTREGADOR DE GÁS', icone: 'fogo', porEntrega: 160, preco: [2900, 3300], raio: [90, 420], ritmo: 7, porta: 40,
    oque: 'o botijão', volta: 'o botijão vazio', roupa: farda('Uniforme do gás', '#1f5fa8', '#f2c12e', '#1f5fa8'), estraga: 'Botijão batendo um no outro amassa e assusta o freguês.',
    niveis: [
      { nome: 'Novato', xp: 0, diaria: 800, pedidos: 2, folga: 1.8, novidade: '' },
      { nome: 'Entregador', xp: 140, diaria: 1000, pedidos: 2, folga: 1.6, novidade: 'Tem freguês com pressa: comida no fogo e gás acabado.' },
      { nome: 'Homem de confiança', xp: 380, diaria: 1300, pedidos: 2, folga: 1.45, novidade: 'Você faz a conta do troco de cabeça, e a gorjeta aumenta.' },
      { nome: 'Encarregado do pátio', xp: 760, diaria: 1650, pedidos: 2, folga: 1.35, novidade: 'Mais botijão ruim no meio dos bons: olho vivo na conferência.' },
      { nome: 'Chefe das entregas', xp: 1300, diaria: 2100, pedidos: 2, folga: 1.25, novidade: 'O maior salário do depósito.' },
    ],
  },
  agua: {
    linha: 'agua', emprego: 'Entregador de água', titulo: 'EMPREGO: ENTREGADOR DE ÁGUA', icone: 'agua', porEntrega: 100, preco: [250, 400], raio: [80, 360], ritmo: 7, porta: 32,
    oque: 'o garrafão', volta: 'o garrafão vazio', roupa: farda('Uniforme da água', '#4aa3d6', '#ffffff', '#ffffff'), estraga: 'Garrafão que cai ou bate racha e vaza.',
    niveis: [
      { nome: 'Novato', xp: 0, diaria: 700, pedidos: 2, folga: 1.8, novidade: '' },
      { nome: 'Entregador', xp: 140, diaria: 900, pedidos: 3, folga: 1.65, novidade: 'Três garrafões por saída: o suporte vai cheio.' },
      { nome: 'Entregador da área', xp: 380, diaria: 1150, pedidos: 3, folga: 1.5, novidade: 'Você faz a conta do troco de cabeça, e a gorjeta aumenta.' },
      { nome: 'Encarregado da água', xp: 760, diaria: 1450, pedidos: 3, folga: 1.4, novidade: 'Mais garrafão vencido no meio dos bons.' },
      { nome: 'Chefe das entregas', xp: 1300, diaria: 1850, pedidos: 3, folga: 1.3, novidade: 'O maior salário do setor da água.' },
    ],
  },
  frete: {
    linha: 'frete', emprego: 'Motorista de frete', titulo: 'EMPREGO: MOTORISTA DE FRETE', icone: 'caixote', porEntrega: 320, preco: [0, 0], raio: [140, 700], ritmo: 7.5, porta: 60,
    oque: 'a carga', roupa: farda('Uniforme do frete', '#e07b1f', '#2a2f38', '#2a2f38'), estraga: 'Freada e curva fechada jogam a carga de um lado para o outro.',
    niveis: [
      { nome: 'Ajudante de motorista', xp: 0, diaria: 1100, pedidos: 1, folga: 1.8, novidade: '' },
      { nome: 'Motorista', xp: 150, diaria: 1400, pedidos: 2, folga: 1.65, novidade: 'Duas obras por viagem: o que desce primeiro vai perto da porta.' },
      { nome: 'Motorista de caminhão', xp: 420, diaria: 1800, pedidos: 2, folga: 1.55, novidade: 'As fábricas já te contratam, com o caminhão grande.' },
      { nome: 'Carreteiro', xp: 850, diaria: 2300, pedidos: 2, folga: 1.45, novidade: 'Carga maior e mais frágil.' },
      { nome: 'Chefe da frota', xp: 1450, diaria: 3000, pedidos: 3, folga: 1.4, novidade: 'Três paradas por viagem e o maior salário da estrada.' },
    ],
  },
};
export const nivelDe = (l: Linha, xp: number): number => LINHAS[l].niveis.reduce((n, q, i) => (xp >= q.xp ? i + 1 : n), 1);

/** Quem trabalha para quem: as firmas, o veículo de cada uma e quem despacha os pedidos na calçada. */
export interface Firma {
  s: number;
  linha: Linha;
  veiculo: NomeFeito;
  /** Artigo e nome do veículo na conversa. */
  chama: string;
  despacha: string;
  jeito: 'senhor' | 'senhora' | 'moça' | 'rapaz';
  /** Nível mínimo para ser contratado. */
  nivel?: number;
  /** Entrega em comércios em vez de casas. */
  comercio?: boolean;
}
export const FIRMAS: Firma[] = [
  { s: 63, linha: 'pizza', veiculo: 'popinha', chama: 'a Popinha', despacha: 'Marlene', jeito: 'moça' },
  { s: 68, linha: 'pizza', veiculo: 'popinha', chama: 'a Popinha', despacha: 'Jailson', jeito: 'rapaz' },
  { s: 80, linha: 'gas', veiculo: 'motoGas', chama: 'a moto do gás', despacha: 'Seu Adauto', jeito: 'senhor' },
  { s: 80, linha: 'agua', veiculo: 'motoAgua', chama: 'a moto da água', despacha: 'Seu Adauto', jeito: 'senhor' },
  { s: 45, linha: 'frete', veiculo: 'ht100', chama: 'o HT 100', despacha: 'Seu Zequinha', jeito: 'senhor' },
  { s: 82, linha: 'frete', veiculo: 'ht100', chama: 'o HT 100', despacha: 'Dona Neide', jeito: 'senhora' },
  ...[83, 84, 85, 86, 87, 88].map((s): Firma => ({ s, linha: 'frete', veiculo: 'ht1600', chama: 'o HT 1600', despacha: 'Seu Evandro', jeito: 'senhor', nivel: 3, comercio: true })),
];

/** Duração do turno em minutos do jogo (240 = 8 minutos de verdade), e o menor que vale a pena. */
export const TURNO = 240;
export const TURNO_CURTO = 100;

/** As cores das paradas: na rota, na carga e nos mapas. */
export const CORES = ['#d6322a', '#1f6fc4', '#1d8a3c', '#8a3fa8', '#c46a00'];

// ------------------------------------------------------------------ o que se carrega

type Peca = Omit<Volume, 'parada'>;
const v = (nome: string, fig: Figura, w: number, h: number, peso: number, fragil = false): Peca => ({ nome, fig, w, h, peso, fragil });

export const BAU: Grade = { cols: 6, lins: 6, porta: 'cima', equilibrio: true };
export const CARROCERIA: Grade = { cols: 9, lins: 5, porta: 'lado', equilibrio: false };
export const CARROCERIA_GRANDE: Grade = { cols: 12, lins: 5, porta: 'lado', equilibrio: false };

const PIZZAS = [v('Pizza grande', 'pizza', 4, 1, 1, true), v('Pizza média', 'pizza', 3, 1, 1, true)];
const JUNTO = [v('Guaraná 2 litros', 'garrafa', 1, 2, 3), v('Guaraná 2 litros', 'garrafa', 1, 2, 3), v('Esfihas', 'caixinha', 2, 1, 1, true), v('Suco em lata', 'lata', 1, 1, 1)];
const OBRA = [v('Cimento', 'cimento', 2, 1, 3), v('Cimento', 'cimento', 2, 1, 3), v('Tijolos', 'tijolo', 2, 2, 4), v('Telhas', 'telha', 2, 1, 2, true), v('Tinta', 'tinta', 1, 1, 2), v('Canos', 'cano', 4, 1, 1), v('Vidraça', 'vidro', 1, 2, 1, true), v('Caixa de piso', 'caixa', 1, 1, 3)];
const DA_FABRICA: Record<number, Peca[]> = {
  83: [v('Fardo de rede', 'saco', 2, 1, 2), v('Fardo de pano', 'saco', 2, 1, 2), v('Caixa de linha', 'caixa', 1, 1, 1), v('Tear desmontado', 'caixao', 2, 2, 4), v('Espelho', 'vidro', 1, 2, 1, true)],
  84: [v('Castanha', 'saco', 2, 1, 3), v('Caixa de doce', 'caixa', 1, 1, 1, true), v('Caju em lata', 'caixao', 2, 2, 3), v('Garrafas de cajuína', 'engradado', 2, 1, 2, true)],
  85: [v('Caixa de sapato', 'caixa', 1, 1, 1), v('Couro', 'saco', 2, 1, 2), v('Caixa grande', 'caixao', 2, 2, 2), v('Vitrine', 'vidro', 1, 2, 1, true)],
  86: [v('Encomenda', 'caixa', 1, 1, 1), v('Geladeira', 'caixao', 2, 3, 4), v('Televisão', 'caixa', 2, 1, 2, true), v('Mudança', 'caixao', 2, 2, 3), v('Espelho', 'vidro', 1, 2, 1, true)],
  87: [v('Papelão', 'saco', 2, 1, 1), v('Latinhas', 'saco', 2, 1, 2), v('Ferro', 'cano', 4, 1, 4), v('Garrafas', 'engradado', 2, 1, 2, true), v('Motor velho', 'caixao', 2, 2, 4)],
  88: [v('Engradado', 'engradado', 2, 1, 2, true), v('Engradado', 'engradado', 2, 1, 2, true), v('Barril', 'tinta', 1, 1, 3), v('Fardo de garrafas', 'caixao', 2, 2, 4), v('Freezer', 'caixao', 2, 3, 4)],
};

const um = <T,>(l: T[], r: () => number): T => l[Math.floor(r() * l.length)];

/** Sorteia o que vai para cada parada (sempre cabe, com folga). */
export function sorteiaCarga(f: Firma, nivel: number, paradas: number, r: () => number = Math.random): { grade: Grade; volumes: Volume[] } {
  const volumes: Volume[] = [];
  if (f.linha === 'pizza') {
    let livre = BAU.cols * BAU.lins * 0.68;
    for (let p = 0; p < paradas; p++) {
      const l = [um(PIZZAS, r)];
      if (nivel > 1 && paradas < 4 && r() < 0.4) l.push(um(PIZZAS, r));
      if (p === 0 || r() < 0.6) l.push(um(JUNTO, r));
      for (const [k, q] of l.entries()) {
        if (k && livre < q.w * q.h + (paradas - p - 1) * 4) continue;
        livre -= q.w * q.h;
        volumes.push({ ...q, parada: p });
      }
    }
    return { grade: BAU, volumes };
  }
  const grade = f.comercio ? CARROCERIA_GRANDE : CARROCERIA;
  const lista = f.comercio ? DA_FABRICA[f.s] : OBRA;
  const porParada = paradas === 1 ? 5 : paradas === 2 ? 3 + (nivel > 3 ? 1 : 0) : 3;
  let livre = grade.cols * grade.lins * 0.62;
  for (let p = 0; p < paradas; p++) {
    for (let k = 0; k < porParada; k++) {
      const q = um(lista, r);
      if (livre < q.w * q.h) continue;
      livre -= q.w * q.h;
      volumes.push({ ...q, parada: p });
    }
  }
  return { grade, volumes };
}

export const VIZINHOS: [string, 'senhora' | 'senhor' | 'moça' | 'rapaz'][] = [
  ['Dona Lourdes', 'senhora'], ['Seu Chico', 'senhor'], ['Vanessa', 'moça'], ['Robson', 'rapaz'], ['Dona Socorro', 'senhora'], ['Seu Antenor', 'senhor'], ['Patrícia', 'moça'], ['Anderson', 'rapaz'],
  ['Dona Fátima', 'senhora'], ['Seu Moacir', 'senhor'], ['Luciana', 'moça'], ['Everton', 'rapaz'], ['Dona Salete', 'senhora'], ['Seu Geraldo', 'senhor'], ['Michele', 'moça'], ['Tiago', 'rapaz'],
];
