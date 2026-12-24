import { PACOTE as P } from '../../world/dentro/embalagens';

/** Números e produtos do emprego no supermercado. Medidas em metros, nas da planta (ver `Planta`). */

export interface Produto {
  id: string;
  nome: string;
  /** Preço em centavos. */
  preco: number;
  /** Rótulo na folha `pacotes`. */
  rotulo: number;
  tipo: 'pacote' | 'pet';
  w: number;
  h: number;
  d: number;
  /** Cor do líquido das garrafas. */
  liquido?: string;
  /** A partir de que nível a seção é do jogador. */
  nivel: number;
}

const pac = (id: string, nome: string, preco: number, rotulo: number, nivel: number, w = 0.2, h = 0.27, d = 0.12): Produto => ({ id, nome, preco, rotulo, tipo: 'pacote', w, h, d, nivel });
const pet = (id: string, nome: string, preco: number, rotulo: number, nivel: number, liquido: string): Produto => ({ id, nome, preco, rotulo, tipo: 'pet', w: 0.1, h: 0.31, d: 0.1, liquido, nivel });

export const PRODUTOS: Produto[] = [
  pac('arroz', 'Arroz', 175, P.arroz, 1),
  pac('feijao', 'Feijão', 210, P.feijao, 1),
  pac('acucar', 'Açúcar', 100, P.acucar, 3),
  pac('macarrao', 'Macarrão', 120, P.macarrao, 2),
  pac('cafe', 'Café', 220, P.cafe, 1, 0.16, 0.22, 0.1),
  pac('biscoito', 'Biscoito', 135, P.biscoito, 4, 0.18, 0.22, 0.1),
  pet('oleo', 'Óleo', 240, P.oleo, 1, '#e8b83a'),
  pac('leite', 'Leite', 110, P.leite, 2, 0.12, 0.26, 0.1),
  pac('sabaopo', 'Sabão em pó', 320, P.sabaopo, 1, 0.19, 0.27, 0.1),
  pac('papel', 'Papel higiênico', 190, P.papel, 3, 0.21, 0.24, 0.12),
  pet('guarana', 'Guaraná', 180, P.guarana, 1, '#a8641c'),
  pet('xampu', 'Xampu', 380, P.xampu, 4, '#e88ab8'),
];

/** O que se pesa no caixa: preço do quilo. */
export const FRUTAS: { id: string; nome: string; quilo: number; cor: string }[] = [
  { id: 'banana', nome: 'Banana', quilo: 120, cor: '#f2d03a' },
  { id: 'laranja', nome: 'Laranja', quilo: 90, cor: '#ee8a24' },
  { id: 'tomate', nome: 'Tomate', quilo: 180, cor: '#cf2f22' },
  { id: 'batata', nome: 'Batata', quilo: 140, cor: '#b98f55' },
];

/** Unidades numa seção cheia, por fileira, e quantas vêm em cada caixa. */
export const FILEIRA = 8;
export const CHEIA = 32;
export const POR_CAIXA = 16;
/** Caixas que cabem no lugar de cada produto no estoque. */
export const PILHA = 6;

// ------------------------------------------------------------------ a planta

export const LOJA = { W: 14, D: 18.4, H: 3.7 };
/** Parede que separa a loja do estoque, e a passagem nela. */
export const DIVISA = { z: -13.4, porta0: 5.35, porta1: 6.85 };
export const GONDOLAS = [-4.2, -1.4, 1.4, 4.2];
export const GONDOLA_Z = -8.3;
export const MEIA = 2.4;
/** Caixas registradoras: o 1 é da moça, o 2 é do jogador. O freguês passa do lado de +x. */
export const CAIXAS = { x: [-3.4, 3.4], z: -2.95, comp: 2.8 };
export const CORREDORES = ['Corredor 1', 'Corredor 2', 'Corredor 3'];

export interface Lugar {
  /** Gôndola, lado (1 olha para +x) e metade (1 é a da frente da loja). */
  g: number;
  lado: 1 | -1;
  meia: 1 | -1;
  /** Corredor de 0 a 2. */
  corredor: number;
}
const L = (g: number, lado: 1 | -1, meia: 1 | -1, corredor: number): Lugar => ({ g, lado, meia, corredor });
/** Onde fica cada produto, na ordem de `PRODUTOS`. */
export const LUGARES: Lugar[] = [
  L(0, 1, 1, 0), L(0, 1, -1, 0), L(1, -1, 1, 0), L(1, -1, -1, 0),
  L(1, 1, 1, 1), L(1, 1, -1, 1), L(2, -1, 1, 1), L(2, -1, -1, 1),
  L(2, 1, 1, 2), L(2, 1, -1, 2), L(3, -1, 1, 2), L(3, -1, -1, 2),
];
/** Meio da frente de uma seção e o rumo de quem olha para ela. */
export function frente(i: number, longe = 0.95): { x: number; z: number; olha: number } {
  const l = LUGARES[i];
  return { x: GONDOLAS[l.g] + l.lado * longe, z: GONDOLA_Z + l.meia * 1.18, olha: l.lado > 0 ? -Math.PI / 2 : Math.PI / 2 };
}
/** Lugar de cada produto no estoque. */
export const vagaX = (i: number): number => -5.95 + i * 1.0;
export const VAGA_Z = -LOJA.D + 0.36;
export const PONTO = { x: 4.7, z: DIVISA.z - 0.14 };
export const PALETE = { x: 5.75, z: -16.7 };
export const BALDE = { x: -6.4, z: -14.2 };
export const GERENTE = { x: 6.15, z: -2.0 };

// ------------------------------------------------------------------ carreira

export const NIVEIS: { nome: string; xp: number; diaria: number; novidade: string }[] = [
  { nome: 'Novato', xp: 0, diaria: 1200, novidade: '' },
  { nome: 'Repositor', xp: 150, diaria: 1500, novidade: 'Frutas na balança, óleo derramado para limpar e mais 2 produtos.' },
  { nome: 'Caixa', xp: 420, diaria: 1800, novidade: 'Você carrega 2 caixas por vez, faz a conta do troco de cabeça e cuida de mais 2 produtos.' },
  { nome: 'Fiscal de loja', xp: 850, diaria: 2200, novidade: 'Loja cheia: mais 2 produtos e fregueses com mais pressa.' },
  { nome: 'Encarregado', xp: 1450, diaria: 2800, novidade: 'O maior salário da loja e os dias mais corridos.' },
];
export const nivelDe = (xp: number): number => NIVEIS.reduce((n, q, i) => (xp >= q.xp ? i + 1 : n), 1);

/** Duração do turno em minutos do jogo (240 = 8 minutos de verdade). */
export const TURNO = 240;
/** Segundos entre um freguês e outro, por nível, na hora calma. */
export const INTERVALO = [21, 19, 17, 15, 13];
/** Quantos segundos um freguês espera na fila, por nível. */
export const PACIENCIA = [88, 78, 70, 62, 56];
/** De cada quatro fregueses, quantos escolhem o caixa da moça. */
export const NO_OUTRO_CAIXA = [0.45, 0.4, 0.33, 0.28, 0.25];
/** Ganho por freguês atendido (centavos). */
export const POR_FREGUES = 40;

/** Movimento ao longo do turno: `f` vai de 0 a 1. */
export function movimento(f: number): number {
  if (f < 0.12) return 0.75;
  if (f < 0.5) return 1;
  if (f < 0.8) return 1.7;
  return f < 0.96 ? 0.85 : 0;
}

/** Estrelas do turno pela satisfação média (0 a 5) e por quantos foram atendidos. */
export function estrelas(media: number, atendidos: number): number {
  if (!atendidos) return 0;
  return media >= 4.1 ? 3 : media >= 3.2 ? 2 : media >= 2 ? 1 : 0;
}

/** Fila de cada caixa, da frente para trás (o freguês passa do lado de +x). */
export const FILA = [[1.0, -2.55], [1.0, -3.4], [1.0, -4.2], [1.05, -5.0], [1.95, -5.1]] as const;
export const lugarNaFila = (caixa: number, i: number): { x: number; z: number } => {
  const [x, z] = FILA[Math.min(i, FILA.length - 1)];
  return { x: CAIXAS.x[caixa] + x, z };
};
/** Onde fica quem trabalha no caixa 2. */
export const ATRAS_DO_CAIXA = { x: 2.5, z: -2.75 };
