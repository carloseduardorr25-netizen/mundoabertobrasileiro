import itemData from '../data/itens.json';
import lojas from '../data/lojas.json';
import servicos from '../data/servicos.json';
import type { Wallet } from './Wallet';
import type { NeedId, Needs } from './Needs';

export interface ItemDef {
  nome: string;
  tipo: 'comida' | 'bebida' | 'ingrediente' | 'outro' | string;
  usar?: string;
  fala?: string;
  dica?: string;
  /** Outro item que é gasto junto (ex.: manteiga precisa de pão). */
  precisa?: string;
  /** Quantas porções saem de uma vez (ex.: a garrafa de café). */
  doses?: number;
  /** Pontos que soma nas necessidades. */
  efeito?: Partial<Record<NeedId, number>>;
}

export const ITEMS = itemData.itens as Record<string, ItemDef>;
/** Prato de restaurante: comido na mesa ou levado na marmita, vale como qualquer comida da sacola. */
export const itemDoPrato = (id: string) => `prato_${id}`;
const pratos: [id: string, nome: string, fome: number, sede: number, diversao: number][] = [
  ...[servicos.tipos.restaurante, servicos.tipos.pizzaria].flatMap((t) => (t.pratos as [string, string, number, number, number, number][]).map(([id, nome, , f, s, d]) => [id, nome, f, s, d] as [string, string, number, number, number])),
  ...[...lojas.restaurante.pratos, { ...lojas.restaurante.selfservice, nome: 'Baião, carne, salada e farofa' }].map((p) => [p.id, p.nome, p.fome, p.sede, p.diversao] as [string, string, number, number, number]),
];
for (const [id, nome, fome, sede, diversao] of pratos) ITEMS[itemDoPrato(id)] ??= { nome, tipo: 'comida', usar: 'Comer', fala: 'Que comida boa! Bateu até aquele sono de depois do almoço.', efeito: { fome, sede, diversao } };

export const RECIPES = itemData.receitas;
export const itemName = (id: string) => ITEMS[id]?.nome ?? id;

/** O item pode ser usado direto da sacola? */
export function usable(id: string): boolean {
  return !!ITEMS[id]?.usar;
}

/** Usa (come/bebe) um item da sacola. Devolve a mensagem para mostrar. */
export function useItem(wallet: Wallet, id: string, needs?: Needs): string {
  const def = ITEMS[id];
  if (!def) return 'Item desconhecido.';
  if (!def.usar) return def.dica ?? 'Não dá para usar isso agora.';
  if (wallet.count(id) < 1) return `Você não tem ${def.nome}.`;
  if (def.precisa && wallet.count(def.precisa) < 1) return `Precisa de ${itemName(def.precisa)} para isso.`;
  const e = def.efeito ?? {};
  if (needs && (e.fome ?? 0) > 0 && !e.sede && needs.fome > 95) return 'Você tá de bucho cheio! Guarda pra depois.';
  if (needs && (e.sede ?? 0) > 0 && !e.fome && needs.sede > 97 && !(e.calor && needs.calor > 30)) return 'Sem sede agora.';
  wallet.removeItem(id);
  if (def.precisa) wallet.removeItem(def.precisa);
  if (needs) for (const [k, n] of Object.entries(e)) needs.add(k as NeedId, n);
  return def.fala ?? `Você usou ${def.nome}.`;
}
