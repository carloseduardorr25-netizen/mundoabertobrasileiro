/**
 * Dinheiro, fiado e o que o jogador carrega. Valores em centavos para não
 * ter erro de arredondamento.
 */
export class Wallet {
  /** Dinheiro no bolso (centavos). Começa com R$ 37,50. */
  cents = 3750;
  /** Dívidas de fiado por estabelecimento (centavos). */
  debts = new Map<string, number>();
  /** Itens: id -> quantidade. */
  items = new Map<string, number>();
  private listeners: (() => void)[] = [];

  onChange(fn: () => void): void {
    this.listeners.push(fn);
  }
  private changed(): void {
    for (const fn of this.listeners) fn();
  }

  canPay(cents: number): boolean {
    return this.cents >= cents;
  }

  pay(cents: number): boolean {
    if (!this.canPay(cents)) return false;
    this.cents -= cents;
    this.changed();
    return true;
  }

  earn(cents: number): void {
    this.cents += cents;
    this.changed();
  }

  debt(place: string): number {
    return this.debts.get(place) ?? 0;
  }

  addDebt(place: string, cents: number): void {
    this.debts.set(place, this.debt(place) + cents);
    this.changed();
  }

  /** Paga o quanto der da dívida. Devolve quanto pagou. */
  payDebt(place: string): number {
    const amount = Math.min(this.debt(place), this.cents);
    if (amount <= 0) return 0;
    this.cents -= amount;
    this.debts.set(place, this.debt(place) - amount);
    this.changed();
    return amount;
  }

  addItem(id: string, n = 1): void {
    this.items.set(id, (this.items.get(id) ?? 0) + n);
    this.changed();
  }

  count(id: string): number {
    return this.items.get(id) ?? 0;
  }
}

export function brl(cents: number): string {
  const neg = cents < 0;
  const v = Math.abs(cents);
  return `${neg ? '-' : ''}R$ ${Math.floor(v / 100)},${String(v % 100).padStart(2, '0')}`;
}
