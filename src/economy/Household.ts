import * as THREE from 'three';
import type { GameClock } from '../core/GameClock';
import { dados, inteiro, lista, num, type Dados } from '../core/Salvo';
import { brl, type Wallet } from './Wallet';
import contas from '../data/contas.json';

/** Área da casa do jogador (só o que está dentro entra na conta de luz). */
export interface Area {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

/**
 * Medidor de luz da casa: cada aparelho ligado soma watts; o medidor
 * acumula kWh com o tempo do jogo. Se a companhia (Celuz) cortar, nada liga.
 */
export class PowerMeter {
  kwh = 0;
  cut = false;
  private consumers: { watts: number; on: () => boolean; off?: () => void }[] = [];

  constructor(private area: Area) {}

  inside(p: THREE.Vector3): boolean {
    return p.x >= this.area.x0 && p.x <= this.area.x1 && p.z >= this.area.z0 && p.z <= this.area.z1;
  }

  /** Registra um aparelho (ignorado se estiver fora da casa). */
  add(watts: number, pos: THREE.Vector3, on: () => boolean, off?: () => void): void {
    if (this.inside(pos)) this.consumers.push({ watts, on, off });
  }

  /** Corta (ou religa) a luz. Cortando, tudo que estava ligado apaga. */
  setCut(cut: boolean): void {
    this.cut = cut;
    if (cut) for (const c of this.consumers) if (c.on()) c.off?.();
  }

  /** Tem luz neste ponto? (fora da casa, sempre tem) */
  powered(pos: THREE.Vector3): boolean {
    return !this.cut || !this.inside(pos);
  }

  /** Potência ligada agora (W). */
  load(): number {
    return this.consumers.reduce((s, c) => s + (c.on() ? c.watts : 0), 0);
  }

  update(hours: number): void {
    if (hours > 0 && !this.cut) this.kwh += (this.load() / 1000) * hours;
  }

  guarda(): Dados {
    return { kwh: this.kwh, cortada: this.cut };
  }
  volta(d: Dados): void {
    this.kwh = num(d.kwh, 0, 0);
    // (volta com tudo desligado em casa)
    this.setCut(true);
    this.setCut(d.cortada === true);
  }
}

export interface Bill {
  kwh: number;
  amount: number;
  due: number;
  issued: number;
}

/**
 * Aluguel e conta de luz da casa. A dona da casa (Dona Socorro) recebe os dois.
 * - Aluguel: R$ 150 por mês; o primeiro vence no dia 7 do jogo (08/03).
 *   Atrasou: multa por dia. Muito atrasado: despejo (cadeado na porta).
 * - Luz: leitura a cada 30 dias (a primeira no dia 10), vence 7 dias depois.
 *   Atrasou muito: a Celuz corta a luz; para religar paga a taxa.
 */
export class Household {
  rentDue = contas.aluguel.primeiroVencimento;
  rentPaidCount = 0;
  evicted = false;
  bill: Bill | null = null;
  nextReading = contas.luz.primeiraLeitura;
  private lastKwh = 0;
  private listeners: ((msg: string) => void)[] = [];
  private warned = new Set<string>();

  constructor(readonly meter: PowerMeter) {}

  onEvent(fn: (msg: string) => void): void {
    this.listeners.push(fn);
  }
  private emit(key: string, msg: string): void {
    if (this.warned.has(key)) return;
    this.warned.add(key);
    for (const fn of this.listeners) fn(msg);
  }

  guarda(): Dados {
    return {
      aluguelVence: this.rentDue,
      alugueisPagos: this.rentPaidCount,
      despejado: this.evicted,
      conta: this.bill,
      proximaLeitura: this.nextReading,
      ultimaLeitura: this.lastKwh,
      avisos: [...this.warned],
    };
  }

  volta(d: Dados): void {
    this.rentDue = inteiro(d.aluguelVence, contas.aluguel.primeiroVencimento, 0);
    this.rentPaidCount = inteiro(d.alugueisPagos, 0, 0);
    this.evicted = d.despejado === true;
    this.nextReading = inteiro(d.proximaLeitura, contas.luz.primeiraLeitura, 1);
    this.lastKwh = num(d.ultimaLeitura, 0, 0);
    this.warned = new Set(lista(d.avisos).map(String));
    const c = dados(d.conta);
    this.bill = d.conta ? { kwh: num(c.kwh, 0, 0), amount: inteiro(c.amount, 0, 0), due: inteiro(c.due, 0, 0), issued: inteiro(c.issued, 0, 0) } : null;
  }

  /** A data pulou no modo desenvolvedor: os vencimentos pulam junto, e faltam os mesmos dias. */
  pula(dias: number): void {
    this.rentDue = Math.max(0, this.rentDue + dias);
    this.nextReading = Math.max(1, this.nextReading + dias);
    if (this.bill) {
      this.bill.due = Math.max(0, this.bill.due + dias);
      this.bill.issued = Math.max(0, this.bill.issued + dias);
    }
  }

  rentLateDays(clock: GameClock): number {
    return Math.max(0, clock.day - this.rentDue);
  }

  rentOwed(clock: GameClock): number {
    return contas.aluguel.valor + this.rentLateDays(clock) * contas.aluguel.multaPorDia;
  }

  billOwed(): number {
    if (!this.bill) return 0;
    return this.bill.amount + (this.meter.cut ? contas.luz.religacao : 0);
  }

  update(clock: GameClock): void {
    // leitura do medidor
    while (clock.day >= this.nextReading) {
      const used = this.meter.kwh - this.lastKwh;
      this.lastKwh = this.meter.kwh;
      const amount = Math.round(contas.luz.taxaMinima + used * contas.luz.precoKwh) + (this.bill?.amount ?? 0);
      this.bill = { kwh: used, amount, due: this.nextReading + contas.luz.prazoDias, issued: this.nextReading };
      this.nextReading += contas.luz.cicloDias;
      this.warned.delete('luz-atraso');
      this.emit(`conta-${this.bill.issued}`, `Chegou a conta de luz: ${used.toFixed(1)} kWh, ${brl(amount)}. Vence ${clock.dateOf(this.bill.due)}. Pague à Dona Socorro.`);
    }
    if (this.bill && clock.day > this.bill.due) this.emit('luz-atraso', `A conta de luz está atrasada! Com ${contas.luz.diasParaCorte} dias de atraso a Celuz corta.`);
    if (this.bill && !this.meter.cut && clock.day > this.bill.due + contas.luz.diasParaCorte) {
      this.meter.setCut(true);
      this.emit(`corte-${this.bill.issued}`, 'A Celuz cortou a sua luz! Pague a conta (mais a taxa de religação) com a Dona Socorro.');
    }
    // aluguel
    const falta = this.rentDue - clock.day;
    if (falta === 3) this.emit(`faltam3-${this.rentDue}`, `Faltam 3 dias para o aluguel: ${brl(contas.aluguel.valor)} até ${clock.dateOf(this.rentDue)}. Pague à Dona Socorro, na casa do lado.`);
    if (falta === 1) this.emit(`falta1-${this.rentDue}`, `O aluguel vence amanhã: ${brl(contas.aluguel.valor)}. Pague à Dona Socorro para não correr multa.`);
    const late = this.rentLateDays(clock);
    if (late > 0) this.emit(`aluguel-${this.rentDue}`, `O aluguel venceu! Multa de ${brl(contas.aluguel.multaPorDia)} por dia. Com ${contas.aluguel.diasParaDespejo} dias de atraso, despejo.`);
    if (!this.evicted && late > contas.aluguel.diasParaDespejo) {
      this.evicted = true;
      this.emit(`despejo-${this.rentDue}`, 'Dona Socorro botou um cadeado na sua porta! Pague o aluguel atrasado para entrar.');
    }
  }

  payRent(wallet: Wallet, clock: GameClock): string {
    const owed = this.rentOwed(clock);
    if (!wallet.pay(owed)) return `Dona Socorro: "Ô meu filho, é ${brl(owed)}. Tu só tem ${brl(wallet.cents)}."`;
    // (quem pagou com mais de um mês de atraso não pode ficar devendo de novo no mesmo dia)
    do this.rentDue += contas.aluguel.cicloDias;
    while (this.rentDue <= clock.day);
    this.rentPaidCount++;
    const wasEvicted = this.evicted;
    this.evicted = false;
    return `Você pagou ${brl(owed)} de aluguel. Dona Socorro: "${wasEvicted ? 'Tá aqui a chave nova. Não me apronta mais isso!' : 'Deus lhe pague, meu filho!'}" Próximo vencimento: ${clock.dateOf(this.rentDue)}.`;
  }

  payBill(wallet: Wallet, clock: GameClock): string {
    const owed = this.billOwed();
    if (!owed) return 'Dona Socorro: "Não tem conta de luz pra pagar não."';
    if (!wallet.pay(owed)) return `Dona Socorro: "A conta tá ${brl(owed)}, meu filho. Volta quando tiver."`;
    const wasCut = this.meter.cut;
    this.bill = null;
    this.meter.setCut(false);
    return `Você pagou ${brl(owed)} de luz.${wasCut ? ' Dona Socorro ligou pra Celuz: a luz voltou!' : ''} Próxima leitura: ${clock.dateOf(this.nextReading)}.`;
  }

  /** Texto do aluguel para o HUD. */
  rentText(clock: GameClock): { text: string; late: boolean } {
    const d = this.rentDue - clock.day;
    const v = brl(contas.aluguel.valor);
    if (this.evicted) return { text: `DESPEJADO! aluguel ${brl(this.rentOwed(clock))}`, late: true };
    if (d < 0) return { text: `aluguel ATRASADO há ${-d} ${-d === 1 ? 'dia' : 'dias'} (${brl(this.rentOwed(clock))})`, late: true };
    if (d === 0) return { text: `aluguel ${v} vence HOJE`, late: true };
    if (d === 1) return { text: `aluguel ${v} vence amanhã`, late: false };
    return { text: `aluguel ${v} vence em ${d} dias`, late: false };
  }

  /** O que está para vencer (faltando até 2 dias) ou atrasado: só isso aparece durante o jogo. */
  avisos(clock: GameClock): { texto: string; grave: boolean }[] {
    const lista: { texto: string; grave: boolean }[] = [];
    const quando = (d: number) => (d < 0 ? `atrasado há ${-d} ${d === -1 ? 'dia' : 'dias'}` : d === 0 ? 'vence hoje' : d === 1 ? 'vence amanhã' : `vence em ${d} dias`);
    const aluguel = this.rentDue - clock.day;
    if (this.evicted) lista.push({ texto: 'Despejo: pague o aluguel', grave: true });
    else if (aluguel <= 2) lista.push({ texto: `Aluguel ${quando(aluguel)}`, grave: aluguel <= 0 });
    if (this.bill) {
      const luz = this.bill.due - clock.day;
      if (this.meter.cut) lista.push({ texto: 'Luz cortada', grave: true });
      else if (luz <= 2) lista.push({ texto: `Luz: ${luz < 0 ? 'conta atrasada' : quando(luz)}`, grave: luz < 0 });
    }
    return lista;
  }

  billText(clock: GameClock): string | null {
    if (!this.bill) return null;
    const late = clock.day > this.bill.due;
    return `luz ${brl(this.billOwed())}${this.meter.cut ? ' CORTADA' : late ? ' atrasada' : ` vence ${clock.dateOf(this.bill.due)}`}`;
  }
}
