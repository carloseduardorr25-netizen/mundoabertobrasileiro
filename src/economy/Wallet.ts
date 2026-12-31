import { inteiro, lista, type Dados } from '../core/Salvo';

/** Dinheiro no bolso no primeiro dia (centavos). */
const COMECO = 3750;
const INFINITO = 99_999_999;

/**
 * Dinheiro, fiado e o que o jogador carrega. Valores em centavos para não
 * ter erro de arredondamento.
 */
export class Wallet {
  /** Dinheiro no bolso (centavos). */
  cents = COMECO;
  /** Dívidas de fiado por estabelecimento (centavos). */
  debts = new Map<string, number>();
  /** Dia do jogo em que cada fiado começou (para cobrar atraso). */
  debtSince = new Map<string, number>();
  /** Itens: id -> quantidade. */
  items = new Map<string, number>();
  private listeners: (() => void)[] = [];
  /** Modo desenvolvedor: a carteira nunca esvazia. Guarda o dinheiro de verdade para devolver. */
  private deVerdade: number | null = null;

  get infinito(): boolean {
    return this.deVerdade !== null;
  }
  poeInfinito(sim: boolean): void {
    if (sim === this.infinito) return;
    if (sim) [this.deVerdade, this.cents] = [this.cents, INFINITO];
    else [this.cents, this.deVerdade] = [this.deVerdade!, null];
    this.changed();
  }

  onChange(fn: () => void): void {
    this.listeners.push(fn);
  }
  private changed(): void {
    if (this.infinito) this.cents = INFINITO;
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

  addDebt(place: string, cents: number, day = 0): void {
    if (!this.debt(place)) this.debtSince.set(place, day);
    this.debts.set(place, this.debt(place) + cents);
    this.changed();
  }

  /** Paga o quanto der da dívida. Devolve quanto pagou. */
  payDebt(place: string): number {
    const amount = Math.min(this.debt(place), this.cents);
    if (amount <= 0) return 0;
    this.cents -= amount;
    this.debts.set(place, this.debt(place) - amount);
    if (!this.debt(place)) this.debtSince.delete(place);
    this.changed();
    return amount;
  }

  /** Entrou uma coisa na sacola (o celular usa para pôr o crédito). */
  ganhou: ((id: string) => void) | null = null;

  addItem(id: string, n = 1): void {
    this.items.set(id, (this.items.get(id) ?? 0) + n);
    this.changed();
    this.ganhou?.(id);
  }

  /** Tira um item da sacola. Devolve false se não tinha. */
  removeItem(id: string, n = 1): boolean {
    if (this.count(id) < n) return false;
    this.items.set(id, this.count(id) - n);
    this.changed();
    return true;
  }

  /** Total devido somando todos os lugares. */
  totalDebt(): number {
    return [...this.debts.values()].reduce((a, c) => a + c, 0);
  }

  count(id: string): number {
    return this.items.get(id) ?? 0;
  }

  guarda(): Dados {
    return {
      dinheiro: this.deVerdade ?? this.cents,
      fiado: [...this.debts].filter(([, v]) => v > 0).map(([lugar, v]) => [lugar, v, this.debtSince.get(lugar) ?? 0]),
      sacola: [...this.items].filter(([, n]) => n > 0),
    };
  }

  volta(d: Dados): void {
    this.deVerdade = null;
    this.cents = inteiro(d.dinheiro, COMECO, 0, 1e10);
    this.debts.clear();
    this.debtSince.clear();
    this.items.clear();
    for (const x of lista(d.fiado)) {
      const [lugar, v, desde] = lista(x);
      if (typeof lugar !== 'string') continue;
      this.debts.set(lugar, inteiro(v, 0, 0, 1e10));
      this.debtSince.set(lugar, inteiro(desde, 0, 0));
    }
    for (const x of lista(d.sacola)) {
      const [id, n] = lista(x);
      if (typeof id === 'string') this.items.set(id, inteiro(n, 0, 0, 9999));
    }
    this.changed();
  }
}

export function brl(cents: number): string {
  const neg = cents < 0;
  const v = Math.abs(cents);
  return `${neg ? '-' : ''}R$ ${String(Math.floor(v / 100)).replace(/\B(?=(\d{3})+$)/g, '.')},${String(v % 100).padStart(2, '0')}`;
}
