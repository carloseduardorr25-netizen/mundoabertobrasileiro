import itemData from '../data/itens.json';
import type { Wallet } from './Wallet';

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
}

export const ITEMS = itemData.itens as Record<string, ItemDef>;
export const RECIPES = itemData.receitas;
export const itemName = (id: string) => ITEMS[id]?.nome ?? id;

/** O item pode ser usado direto da sacola? */
export function usable(id: string): boolean {
  return !!ITEMS[id]?.usar;
}

/** Usa (come/bebe) um item da sacola. Devolve a mensagem para mostrar. */
export function useItem(wallet: Wallet, id: string): string {
  const def = ITEMS[id];
  if (!def) return 'Item desconhecido.';
  if (!def.usar) return def.dica ?? 'Não dá para usar isso agora.';
  if (wallet.count(id) < 1) return `Você não tem ${def.nome}.`;
  if (def.precisa && wallet.count(def.precisa) < 1) return `Precisa de ${itemName(def.precisa)} para isso.`;
  wallet.removeItem(id);
  if (def.precisa) wallet.removeItem(def.precisa);
  return def.fala ?? `Você usou ${def.nome}.`;
}
