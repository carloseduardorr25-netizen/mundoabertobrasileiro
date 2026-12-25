import type { NomeFeito } from '../vehicles/oficina';

/** Números do crime: tudo que se ajusta para ficar mais fácil ou mais difícil está aqui. */

/** Viaturas atrás de quem joga em cada nível de procurado (0 a 5). */
export const VIATURAS_POR_NIVEL = [0, 1, 2, 3, 3, 4];
/** Quantos segundos sem ser visto até a polícia desistir. */
export const SOME_EM = [0, 14, 22, 32, 44, 58];
/** Até onde um policial enxerga (m): de carro, a pé, e quanto vale à noite. */
export const VISTA = { carro: 62, pe: 44, noite: 0.7 };
/** Fiança (centavos) e tamanho da pena (horas) em cada nível. */
export const FIANCA = [0, 2000, 4000, 7000, 12000, 20000];
export const PENA = [0, 6, 12, 24, 36, 48];
/** A advogada limpa a ficha: o preço de uma passagem e o de cada uma a mais. */
export const ADVOGADA = [5000, 2500] as const;

/** Reputação de 0 a 100: todo mundo começa no meio. */
export const REPUTACAO = { comeco: 50, fiado: 35, emprego: 28, crime: -4, preso: -12, porDia: 1.5, advogada: 6, pena: 8 };
export const fama = (r: number): string => (r >= 65 ? 'Gente boa' : r >= 45 ? 'Normal' : r >= 35 ? 'Meio falado' : r >= 20 ? 'Mal falado' : 'Perigoso');

/**
 * O que cada veículo tem de difícil: quantas pancadas o vidro aguenta (de, até), chance de ter alarme, quantos
 * pinos tem a fechadura e quanto o desmanche paga (centavos; sem preço = o Biu não quer nem ver).
 */
export interface Alvo {
  vidro: [number, number];
  alarme: number;
  pinos: number;
  desmanche?: number;
}
export const ALVOS: Partial<Record<NomeFeito, Alvo>> = {
  fusca: { vidro: [1, 2], alarme: 0, pinos: 3, desmanche: 3000 },
  kombosa: { vidro: [1, 3], alarme: 0.05, pinos: 3, desmanche: 3800 },
  unico: { vidro: [2, 3], alarme: 0.25, pinos: 3, desmanche: 3500 },
  opalino: { vidro: [2, 4], alarme: 0.1, pinos: 4, desmanche: 4500 },
  golaco: { vidro: [4, 6], alarme: 0.6, pinos: 5, desmanche: 5500 },
  santino: { vidro: [4, 6], alarme: 0.75, pinos: 5, desmanche: 6000 },
  titania125: { vidro: [1, 1], alarme: 0, pinos: 3, desmanche: 2200 },
  titania150: { vidro: [1, 1], alarme: 0, pinos: 3, desmanche: 2800 },
  popinha: { vidro: [1, 1], alarme: 0, pinos: 3, desmanche: 1500 },
  ht100: { vidro: [2, 4], alarme: 0.2, pinos: 4, desmanche: 8000 },
  ht1600: { vidro: [3, 5], alarme: 0.2, pinos: 4, desmanche: 9500 },
};
/** Quantos veículos o Biu compra por dia, e o preço da chave mestra. */
export const DESMANCHE_POR_DIA = 2;
export const PRECO_DA_CHAVE = 1800;

/**
 * Como o motorista reage quando é tirado do carro. A última (puxar uma arma) é bem rara, e só acontece com `ARMAS`
 * verdadeiro.
 */
export const ARMAS: boolean = true;
export type Reacao = 'corre' | 'briga' | 'rende' | 'arma';
export const REACOES: [Reacao, number][] = [['corre', 0.42], ['briga', 0.32], ['rende', 0.26], ...(ARMAS ? ([['arma', 0.025]] as [Reacao, number][]) : [])];
/** Com uma arma apontada, quase todo mundo se rende. */
const APONTADO: [Reacao, number][] = [['rende', 0.66], ['corre', 0.32], ...(ARMAS ? ([['arma', 0.02]] as [Reacao, number][]) : [])];
export function sorteiaReacao(apontado = false): Reacao {
  const lista = apontado ? APONTADO : REACOES;
  let r = Math.random() * lista.reduce((s, q) => s + q[1], 0);
  for (const [q, p] of lista) if ((r -= p) <= 0) return q;
  return 'corre';
}
export const FALAS: Record<Reacao, string[]> = {
  corre: ['Socorro! Ladrão! Pega ladrão!', 'Valha-me Deus! Levaram meu carro!', 'Polícia! Alguém chama a polícia!'],
  briga: ['Tá doido, é? Esse carro é meu, rapaz!', 'Desce daí que tu vai ver!', 'Trabalhei dez anos pra pagar isso aí!'],
  rende: ['Calma! Pode levar, só não me machuca!', 'Leva, leva! Tenho filho pra criar!', 'Tá bom, tá bom! Não faz nada comigo!'],
  arma: ['Escolheu o cara errado! Larga meu carro!', 'Achou que eu andava desprevenido, foi?'],
};
