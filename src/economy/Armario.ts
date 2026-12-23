import { ROUPAS_DA_LOJA, type Outfit } from '../player/CharacterModel';
import { lista, type Dados } from '../core/Salvo';

/** As roupas compradas nas lojas (as que já eram do jogador não contam aqui). */
class Armario {
  private compradas = new Set<string>();

  tem(nome: string): boolean {
    return this.compradas.has(nome);
  }
  compra(o: Outfit): void {
    this.compradas.add(o.name);
  }
  guarda(): Dados {
    return { compradas: [...this.compradas] };
  }
  volta(d: Dados): void {
    this.compradas = new Set(lista(d.compradas).map(String).filter((n) => ROUPAS_DA_LOJA.some((o) => o.name === n)));
  }
}

export const armario = new Armario();
