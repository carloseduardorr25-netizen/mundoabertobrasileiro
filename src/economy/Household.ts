import * as THREE from 'three';
import { saiDepois } from '../core/coleta';
import type { GameClock } from '../core/GameClock';
import { dados, inteiro, lista, num, type Dados } from '../core/Salvo';
import { brl, type Wallet } from './Wallet';
import contas from '../data/contas.json';

/** Área da casa do jogador (só o que está dentro entra nas contas). */
export interface Area {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

/**
 * Relógio de luz ou de água da casa: cada coisa ligada gasta por hora do jogo e o relógio soma.
 * Se a companhia cortar, nada liga.
 */
export class Relogio {
  total = 0;
  cut = false;
  private consumers: { porHora: number; on: () => boolean; off?: () => void }[] = [];

  constructor(private area: Area) {}
  /** Outro lugar (a casa comprada só existe por dentro quando alguém chega perto). */
  muda(area: Area): void {
    this.area = area;
  }

  inside(p: THREE.Vector3): boolean {
    return p.x >= this.area.x0 && p.x <= this.area.x1 && p.z >= this.area.z0 && p.z <= this.area.z1;
  }

  /** Registra uma coisa que gasta (ignorada se estiver fora da casa). */
  add(porHora: number, pos: THREE.Vector3, on: () => boolean, off?: () => void): void {
    if (!this.inside(pos)) return;
    const c = { porHora, on, off };
    this.consumers.push(c);
    saiDepois(this.consumers, c);
  }
  /** Gastou de uma vez (encher o filtro, lavar roupa). */
  gasta(n: number): void {
    if (!this.cut) this.total += n;
  }

  /** Corta (ou religa). Cortando, tudo que estava ligado para. */
  setCut(cut: boolean): void {
    this.cut = cut;
    if (cut) for (const c of this.consumers) if (c.on()) c.off?.();
  }

  /** Tem luz (ou água) neste ponto? (fora da casa, sempre tem) */
  powered(pos: THREE.Vector3): boolean {
    return !this.cut || !this.inside(pos);
  }

  /** Quanto gasta por hora agora. */
  load(): number {
    return this.consumers.reduce((s, c) => s + (c.on() ? c.porHora : 0), 0);
  }

  update(hours: number): void {
    if (hours > 0 && !this.cut) this.total += this.load() * hours;
  }

  guarda(): Dados {
    return { total: this.total, cortada: this.cut };
  }
  volta(d: Dados): void {
    // (nos jogos salvos antes da conta de água, o total da luz se chamava kwh)
    this.total = num(d.total, num(d.kwh, 0, 0), 0);
    // (volta com tudo desligado em casa)
    this.setCut(true);
    this.setCut(d.cortada === true);
  }
}

/** Medidor de luz: os aparelhos são registrados em watts. */
export class PowerMeter extends Relogio {
  override add(watts: number, pos: THREE.Vector3, on: () => boolean, off?: () => void): void {
    super.add(watts / 1000, pos, on, off);
  }
}

export interface Bill {
  /** Quanto gastou desde a última leitura (kWh ou litros). */
  gasto: number;
  amount: number;
  due: number;
  issued: number;
  /** O papel já foi pego do chão? */
  pego: boolean;
}

export type QualConta = 'luz' | 'agua';
export const COMPANHIA: Record<QualConta, { nome: string; sigla: string; conta: string; unidade: string }> = {
  luz: { nome: 'Companhia de Luz do Bairro', sigla: 'CELUZ', conta: 'luz', unidade: 'kWh' },
  agua: { nome: 'Companhia de Água do Bairro', sigla: 'AGUALAR', conta: 'água', unidade: 'litros' },
};

/** A conta de uma companhia: a leitura do relógio, o papel que chega, o atraso, o corte e a religação. */
export class ContaDaCasa {
  bill: Bill | null = null;
  nextReading: number;
  /** De que casa é (nulo: a de aluguel). */
  casa: string | null = null;
  private last = 0;
  /** Os últimos gastos, do mais velho ao mais novo (o gráfico do papel). */
  historico: number[] = [];
  private readonly r;

  constructor(
    readonly qual: QualConta,
    readonly relogio: Relogio,
  ) {
    this.r = contas[qual];
    this.nextReading = this.r.primeiraLeitura;
  }

  get religacao(): number {
    return this.relogio.cut ? this.r.religacao : 0;
  }
  /** O dia em que cortam, se ninguém pagar. */
  get corte(): number {
    return (this.bill?.due ?? 0) + this.r.diasParaCorte + 1;
  }
  owed(): number {
    return this.bill ? this.bill.amount + this.religacao : 0;
  }

  /** Um dia de cada vez. Devolve o que aconteceu. */
  passa(day: number): 'chegou' | 'atrasou' | 'cortou' | null {
    let houve: 'chegou' | 'atrasou' | 'cortou' | null = null;
    while (day >= this.nextReading) {
      const gasto = Math.max(0, this.relogio.total - this.last);
      this.last = this.relogio.total;
      const antiga = this.bill;
      if (!this.relogio.cut) {
        const novo = Math.min(this.r.teto, Math.round(this.r.taxaMinima + gasto * this.r.preco));
        // (conta velha sem pagar: soma na nova, e o prazo continua o da velha)
        this.bill = { gasto, amount: novo + (antiga?.amount ?? 0), due: antiga?.due ?? this.nextReading + this.r.prazoDias, issued: this.nextReading, pego: false };
        this.historico = [...this.historico, gasto].slice(-6);
        houve = 'chegou';
      }
      this.nextReading += this.r.cicloDias;
    }
    if (!this.bill) return houve;
    if (!this.relogio.cut && day >= this.corte) {
      this.relogio.setCut(true);
      return 'cortou';
    }
    return houve ?? (day > this.bill.due && !this.relogio.cut ? 'atrasou' : null);
  }

  paga(): void {
    this.bill = null;
    this.relogio.setCut(false);
  }
  pula(dias: number): void {
    this.nextReading = Math.max(1, this.nextReading + dias);
    if (this.bill) (this.bill.due = Math.max(0, this.bill.due + dias)), (this.bill.issued = Math.max(0, this.bill.issued + dias));
  }
  /** Jogo salvo no tempo do mês de 30 dias: os prazos encurtam sem cobrar nada de surpresa. */
  encurta(day: number): void {
    this.nextReading = Math.min(this.nextReading, day + this.r.cicloDias);
    if (this.bill && !this.relogio.cut) this.bill.due = Math.min(Math.max(this.bill.due, day + 1), day + this.r.prazoDias);
  }

  guarda(): Dados {
    return { conta: this.bill, proximaLeitura: this.nextReading, ultimaLeitura: this.last, historico: this.historico };
  }
  volta(d: Dados): void {
    this.nextReading = inteiro(d.proximaLeitura, this.r.primeiraLeitura, 1);
    this.last = num(d.ultimaLeitura, 0, 0);
    this.historico = lista(d.historico).map((q) => num(q, 0, 0)).slice(-6);
    const c = dados(d.conta);
    this.bill = d.conta ? { gasto: num(c.gasto, num(c.kwh, 0, 0), 0), amount: inteiro(c.amount, 0, 0), due: inteiro(c.due, 0, 0), issued: inteiro(c.issued, 0, 0), pego: c.pego === true } : null;
  }
}

/**
 * Aluguel, luz e água da casa. Um mês da vida são 7 dias do jogo.
 * - Aluguel: R$ 150 por mês, pagos à Dona Socorro; o primeiro vence no dia 7 (08/03).
 *   Atrasou: multa por dia. Muito atrasado: despejo (cadeado na porta).
 * - Luz e água: o papel chega debaixo da porta e é pago na lotérica. Atrasou: aviso, corte e taxa para religar.
 */
export class Household {
  rentDue = contas.aluguel.primeiroVencimento;
  rentPaidCount = 0;
  evicted = false;
  /** Morando em casa própria: aluguel, luz e água daqui não correm. */
  pausado = false;
  private diaPausado = -1;
  readonly luz: ContaDaCasa;
  readonly agua: ContaDaCasa;
  private listeners: ((msg: string) => void)[] = [];
  private warned = new Set<string>();
  /** Jogo salvo de antes do mês de 7 dias. */
  private antigo = false;

  constructor(readonly meter: Relogio, hidrometro: Relogio) {
    this.luz = new ContaDaCasa('luz', meter);
    this.agua = new ContaDaCasa('agua', hidrometro);
  }
  get contas(): ContaDaCasa[] {
    return [this.luz, this.agua];
  }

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
      ...this.luz.guarda(),
      agua: this.agua.guarda(),
      mes: contas.aluguel.cicloDias,
      avisos: [...this.warned].slice(-40),
    };
  }

  volta(d: Dados): void {
    this.rentDue = inteiro(d.aluguelVence, contas.aluguel.primeiroVencimento, 0);
    this.rentPaidCount = inteiro(d.alugueisPagos, 0, 0);
    this.evicted = d.despejado === true;
    this.luz.volta(d);
    this.agua.volta(dados(d.agua));
    this.warned = new Set(lista(d.avisos).map(String));
    // (num jogo novo não vem nada aqui: só é antigo se já tinha data de aluguel e não tinha o mês)
    this.antigo = d.aluguelVence !== undefined && d.mes === undefined;
  }

  /** A data pulou no modo desenvolvedor: os vencimentos pulam junto, e faltam os mesmos dias. */
  pula(dias: number): void {
    this.rentDue = Math.max(0, this.rentDue + dias);
    for (const c of this.contas) c.pula(dias);
  }

  /** Dona Socorro perdoa a multa de quem é amigo dela. */
  semMulta: () => boolean = () => false;

  rentLateDays(clock: GameClock): number {
    return Math.max(0, clock.day - this.rentDue);
  }

  rentOwed(clock: GameClock): number {
    return contas.aluguel.valor + (this.semMulta() ? 0 : this.rentLateDays(clock) * contas.aluguel.multaPorDia);
  }
  /** O aluguel deste mês já está pago? (falta mais de um mês para o próximo) */
  emDia(clock: GameClock): boolean {
    return this.rentDue - clock.day > contas.aluguel.cicloDias;
  }

  update(clock: GameClock): void {
    if (this.pausado) {
      if (this.diaPausado >= 0 && clock.day > this.diaPausado) this.pula(clock.day - this.diaPausado);
      this.diaPausado = clock.day;
      return;
    }
    this.diaPausado = -1;
    if (this.antigo) {
      this.antigo = false;
      if (!this.evicted) this.rentDue = Math.max(Math.min(this.rentDue, clock.day + contas.aluguel.cicloDias), clock.day - 1);
      // (a água nem existia: a primeira leitura é daqui a uma semana)
      if (!this.agua.bill) this.agua.nextReading = clock.day + contas.agua.cicloDias;
      for (const c of this.contas) c.encurta(clock.day);
      this.emit('mes-7', 'Agora um mês dura 7 dias: aluguel, luz e água vencem toda semana. Luz e água chegam em papel e são pagas na lotérica.');
    }
    // luz e água
    const chegou: ContaDaCasa[] = [];
    for (const c of this.contas) {
      const houve = c.passa(clock.day);
      if (!houve) continue;
      const { sigla, conta } = COMPANHIA[c.qual];
      if (houve === 'chegou') chegou.push(c);
      else if (houve === 'atrasou') this.emit(`atraso-${c.qual}-${c.bill!.due}`, `Aviso de corte: a conta de ${conta} venceu! Pague na lotérica até ${clock.dateOf(c.corte - 1)}, ou a ${sigla} corta.`);
      else this.emit(`corte-${c.qual}-${c.bill!.due}`, c.qual === 'luz' ? 'A CELUZ cortou a sua luz! Pague a conta e a religação na lotérica. Até lá, só com vela.' : 'A AGUALAR cortou a sua água! Pague a conta e a religação na lotérica. Até lá, só a do filtro de barro.');
    }
    if (chegou.length) {
      const nomes = chegou.map((c) => `${COMPANHIA[c.qual].conta} (${brl(c.bill!.amount)})`).join(' e ');
      this.emit(`chegou-${chegou.map((c) => `${c.qual}${c.bill!.issued}`).join('-')}`, `Chegou papel debaixo da porta: conta de ${nomes}. Paga na lotérica até ${clock.dateOf(Math.min(...chegou.map((c) => c.bill!.due)))}.`);
    }
    for (const c of this.contas) if (c.bill && !c.relogio.cut && c.bill.due - clock.day === 1) this.emit(`amanha-${c.qual}-${c.bill.due}`, `A conta de ${COMPANHIA[c.qual].conta} vence amanhã: ${brl(c.owed())}, na lotérica.`);
    // aluguel
    const falta = this.rentDue - clock.day;
    if (falta === 3) this.emit(`faltam3-${this.rentDue}`, `Faltam 3 dias para o aluguel: ${brl(contas.aluguel.valor)} até ${clock.dateOf(this.rentDue)}. Pague à Dona Socorro, na casa do lado.`);
    if (falta === 1) this.emit(`falta1-${this.rentDue}`, `O aluguel vence amanhã: ${brl(contas.aluguel.valor)}. Pague à Dona Socorro para não correr multa.`);
    const late = this.rentLateDays(clock);
    if (late > 0) this.emit(`aluguel-${this.rentDue}`, `O aluguel venceu! Multa de ${brl(contas.aluguel.multaPorDia)} por dia. Com mais de ${contas.aluguel.diasParaDespejo} dias de atraso, despejo.`);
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

  /** O que a lotérica cobra: a conta e, sem o papel na mão, a segunda via. */
  naLoterica(quais: ContaDaCasa[]): number {
    return quais.reduce((s, c) => s + c.owed() + (c.bill && !c.bill.pego ? contas.segundaVia : 0), 0);
  }
  /** Paga na lotérica. Devolve o recado, ou null se o dinheiro não deu. */
  payBills(quais: ContaDaCasa[], wallet: Wallet): string | null {
    const total = this.naLoterica(quais);
    if (!wallet.pay(total)) return null;
    const voltou = quais.filter((c) => c.relogio.cut).map((c) => `a ${COMPANHIA[c.qual].conta} voltou`);
    for (const c of quais) c.paga();
    return `Conta de ${quais.map((c) => COMPANHIA[c.qual].conta).join(' e ')} paga: ${brl(total)}.${voltou.length ? ` Avisaram a companhia: ${voltou.join(' e ')}!` : ''}`;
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
    if (this.pausado) return [];
    const lista: { texto: string; grave: boolean }[] = [];
    const quando = (d: number) => (d < 0 ? `atrasado há ${-d} ${d === -1 ? 'dia' : 'dias'}` : d === 0 ? 'vence hoje' : d === 1 ? 'vence amanhã' : `vence em ${d} dias`);
    const aluguel = this.rentDue - clock.day;
    if (this.evicted) lista.push({ texto: 'Despejo: pague o aluguel', grave: true });
    else if (aluguel <= 2) lista.push({ texto: `Aluguel ${quando(aluguel)}`, grave: aluguel <= 0 });
    for (const c of this.contas) {
      if (!c.bill) continue;
      const nome = c.qual === 'luz' ? 'Luz' : 'Água';
      const d = c.bill.due - clock.day;
      if (c.relogio.cut) lista.push({ texto: `${nome} cortada`, grave: true });
      else if (d <= 2) lista.push({ texto: `${nome}: ${d < 0 ? 'conta atrasada' : quando(d)}`, grave: d < 0 });
    }
    return lista;
  }

  billText(clock: GameClock, c: ContaDaCasa): { text: string; late: boolean } | null {
    if (!c.bill) return null;
    const late = clock.day > c.bill.due;
    return { text: `${COMPANHIA[c.qual].conta} ${brl(c.owed())}${c.relogio.cut ? ' CORTADA' : late ? ' atrasada' : ` vence ${clock.dateOf(c.bill.due)}`}`, late: late || c.relogio.cut };
  }
}
