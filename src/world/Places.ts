import type { PlaceId } from '../economy/Schedule';
import type { Storefront } from './Storefront';

/** Todas as lojas da avenida. */
export class Places {
  constructor(readonly lojas: Storefront[]) {}

  /** Lista de lugares abertos agora (para depuração). */
  openNow(): PlaceId[] {
    return this.lojas.filter((l) => l.open).map((l) => l.o.id);
  }

  loja(id: PlaceId): Storefront | undefined {
    return this.lojas.find((l) => l.o.id === id);
  }
}
