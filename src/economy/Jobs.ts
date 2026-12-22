import type { GameClock } from '../core/GameClock';
import { inteiro, lista, num, type Dados } from '../core/Salvo';
import jobsData from '../data/empregos.json';

export type JobId = Exclude<keyof typeof jobsData, '_comentario'>;

export interface JobDef {
  lugar: string;
  cargo: string;
  chefe: string;
  dias: number[];
  inicio: number;
  fim: number;
  diaria: number;
  bonusPorFregues: number;
  toleranciaMin: number;
  advertenciasParaDemissao: number;
}

export interface ShiftReport {
  minutes: number;
  base: number;
  bonus: number;
  pay: number;
  served: number;
  lost: number;
  wrong: number;
  early: boolean;
}

const DAY_NAMES = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const hourText = (h: number) => {
  const m = Math.round((h % 1) * 60);
  return m ? `${Math.floor(h)}h${String(m).padStart(2, '0')}` : `${Math.floor(h)}h`;
};

/**
 * Um emprego: contratação, turno (bater ponto), faltas, atrasos,
 * advertências e pagamento da diária. Só regras: o cenário (padaria,
 * fregueses) fica em world/.
 */
export class Job {
  readonly def: JobDef;
  hired = false;
  /** Primeiro dia (absoluto) em que precisa ir trabalhar. */
  firstDay = 0;
  warnings = 0;
  absences = 0;
  shifts = 0;
  /** Depois de demitido, só aceita de novo a partir deste dia. */
  bannedUntil = -1;
  onDuty = false;
  /** Minuto absoluto em que bateu o ponto. */
  clockIn = 0;
  served = 0;
  lost = 0;
  wrong = 0;
  lastWorkedDay = -1;
  private checkedDay = -1;
  private listeners: ((msg: string) => void)[] = [];

  constructor(readonly id: JobId) {
    this.def = jobsData[id] as JobDef;
  }

  /** Avisos importantes (falta, advertência, demissão). */
  onEvent(fn: (msg: string) => void): void {
    this.listeners.push(fn);
  }
  private emit(msg: string): void {
    for (const fn of this.listeners) fn(msg);
  }

  private weekdayOf(clock: GameClock, day: number): number {
    return (((clock.weekday - (clock.day - day)) % 7) + 7) % 7;
  }

  isWorkday(clock: GameClock, day = clock.day): boolean {
    return this.hired && day >= this.firstDay && this.def.dias.includes(this.weekdayOf(clock, day));
  }

  /** Pedir emprego. Devolve a fala do chefe. */
  hire(clock: GameClock): string {
    const d = this.def;
    if (this.hired) return `${d.chefe}: "Tu já trabalha aqui, macho! ${this.nextShiftText(clock)}."`;
    if (clock.day < this.bannedUntil) return `${d.chefe}: "Depois do que tu aprontou? Volta outro dia que eu penso."`;
    this.hired = true;
    this.warnings = 0;
    const today = d.dias.includes(clock.weekday) && clock.hour < d.inicio - 0.25;
    this.firstDay = today ? clock.day : clock.day + 1;
    this.checkedDay = clock.day;
    return `${d.chefe}: "Tá contratado! ${d.cargo}, ${this.daysText()} das ${hourText(d.inicio)} às ${hourText(d.fim)}. Bate o ponto lá no fundo. ${this.nextShiftText(clock)}, não se atrase!"`;
  }

  daysText(): string {
    const ds = this.def.dias;
    if (ds.join() === '1,2,3,4,5,6') return 'de segunda a sábado';
    return ds.map((x) => DAY_NAMES[x]).join(', ');
  }

  canClockIn(clock: GameClock): string | null {
    const d = this.def;
    if (!this.hired) return 'Você não trabalha aqui.';
    if (this.onDuty) return 'Você já está trabalhando.';
    if (!this.isWorkday(clock)) return `Hoje não tem turno. ${this.nextShiftText(clock)}.`;
    if (this.lastWorkedDay === clock.day) return 'Você já trabalhou hoje.';
    if (clock.hour < d.inicio - 0.5) return `Ainda é cedo. O ponto abre às ${hourText(d.inicio - 0.5)}.`;
    if (clock.hour >= d.fim) return 'O turno de hoje já acabou.';
    return null;
  }

  /** Bate o ponto de entrada. Devolve os minutos de atraso. */
  start(clock: GameClock): number {
    this.onDuty = true;
    this.clockIn = clock.minutes;
    this.served = this.lost = this.wrong = 0;
    this.lastWorkedDay = clock.day;
    const late = Math.max(0, Math.round((clock.hour - this.def.inicio) * 60));
    if (late > this.def.toleranciaMin) this.warn(`Chegou ${late} minutos atrasado`, clock);
    return late;
  }

  /** O turno de hoje já pode acabar? */
  shiftOver(clock: GameClock): boolean {
    return clock.hour >= this.def.fim;
  }

  /** Bate o ponto de saída e calcula o pagamento. */
  finish(clock: GameClock): ShiftReport {
    const d = this.def;
    const dayStart = clock.day * 1440;
    const from = Math.max(this.clockIn, dayStart + d.inicio * 60);
    const to = Math.min(clock.minutes, dayStart + d.fim * 60);
    const minutes = Math.max(0, Math.round(to - from));
    const full = (d.fim - d.inicio) * 60;
    const base = Math.round((d.diaria * Math.min(1, minutes / full)) / 5) * 5;
    const bonus = this.served * d.bonusPorFregues;
    const early = clock.hour < d.fim;
    this.onDuty = false;
    this.shifts++;
    const report: ShiftReport = { minutes, base, bonus, pay: base + bonus, served: this.served, lost: this.lost, wrong: this.wrong, early };
    if (early) this.warn('Saiu antes da hora', clock);
    else if (this.lost >= 2 && this.lost > this.served) this.warn('Muito freguês foi embora sem ser atendido', clock);
    return report;
  }

  warn(reason: string, clock: GameClock): void {
    this.warnings++;
    const max = this.def.advertenciasParaDemissao;
    if (this.warnings >= max) {
      this.hired = false;
      this.onDuty = false;
      this.bannedUntil = clock.day + 3;
      this.emit(`${reason}. ${this.def.chefe}: "Assim não dá, macho. Tá demitido!"`);
      return;
    }
    this.emit(`Advertência (${this.warnings}/${max}): ${reason}.`);
  }

  /** Chamado todo quadro: marca falta se o turno passou sem você bater o ponto. */
  update(clock: GameClock): void {
    if (!this.hired) {
      this.checkedDay = clock.day;
      return;
    }
    // dias completos que passaram (dormir pode pular vários)
    while (this.checkedDay < clock.day) {
      this.checkedDay++;
      const d = this.checkedDay - 1;
      if (d >= 0) this.checkAbsence(clock, d);
      if (!this.hired) return;
    }
    if (clock.hour >= this.def.fim && this.missedFlag !== clock.day) {
      this.missedFlag = clock.day;
      this.checkAbsence(clock, clock.day);
    }
  }
  private missedFlag = -1;
  private absenceMarked = new Set<number>();

  guarda(): Dados {
    return {
      contratado: this.hired,
      primeiroDia: this.firstDay,
      advertencias: this.warnings,
      faltas: this.absences,
      turnos: this.shifts,
      demitidoAte: this.bannedUntil,
      trabalhando: this.onDuty,
      entrou: this.clockIn,
      atendidos: this.served,
      perdidos: this.lost,
      errados: this.wrong,
      ultimoTurno: this.lastWorkedDay,
      conferido: this.checkedDay,
      faltaDeHoje: this.missedFlag,
      diasDeFalta: [...this.absenceMarked],
    };
  }

  volta(d: Dados): void {
    this.hired = d.contratado === true;
    this.firstDay = inteiro(d.primeiroDia, 0, 0);
    this.warnings = inteiro(d.advertencias, 0, 0);
    this.absences = inteiro(d.faltas, 0, 0);
    this.shifts = inteiro(d.turnos, 0, 0);
    this.bannedUntil = inteiro(d.demitidoAte, -1, -1);
    this.onDuty = this.hired && d.trabalhando === true;
    this.clockIn = num(d.entrou, 0, 0);
    this.served = inteiro(d.atendidos, 0, 0);
    this.lost = inteiro(d.perdidos, 0, 0);
    this.wrong = inteiro(d.errados, 0, 0);
    this.lastWorkedDay = inteiro(d.ultimoTurno, -1, -1);
    this.checkedDay = inteiro(d.conferido, -1, -1);
    this.missedFlag = inteiro(d.faltaDeHoje, -1, -1);
    this.absenceMarked = new Set(lista(d.diasDeFalta).map((x) => inteiro(x, -1)));
  }

  private checkAbsence(clock: GameClock, day: number): void {
    if (this.absenceMarked.has(day)) return;
    if (!this.isWorkday(clock, day) || this.lastWorkedDay === day || this.onDuty) return;
    this.absenceMarked.add(day);
    this.absences++;
    this.warn(`Faltou no trabalho (${DAY_NAMES[this.weekdayOf(clock, day)]})`, clock);
  }

  /** Falta pouco para o turno (até 2 horas) ou já passou da hora. */
  turnoPerto(clock: GameClock): { texto: string; grave: boolean } | null {
    const d = this.def;
    if (!this.hired || this.onDuty || this.lastWorkedDay === clock.day || !this.isWorkday(clock, clock.day)) return null;
    if (clock.hour < d.inicio - 2 || clock.hour >= d.fim) return null;
    return clock.hour >= d.inicio ? { texto: 'Atrasado para o trabalho', grave: true } : { texto: `Trabalho às ${hourText(d.inicio)}`, grave: false };
  }

  /** "Padaria: hoje às 6h" etc. */
  nextShiftText(clock: GameClock): string {
    const d = this.def;
    if (!this.hired) return 'Sem emprego';
    if (this.onDuty) return `Trabalhando até as ${hourText(d.fim)}`;
    for (let k = 0; k < 8; k++) {
      const day = clock.day + k;
      if (!this.isWorkday(clock, day)) continue;
      if (k === 0 && (this.lastWorkedDay === day || clock.hour >= d.fim)) continue;
      const when = k === 0 ? (clock.hour >= d.inicio ? 'AGORA (atrasado!)' : 'hoje') : k === 1 ? 'amanhã' : DAY_NAMES[this.weekdayOf(clock, day)];
      return k === 0 && clock.hour >= d.inicio ? `Turno ${when}` : `Turno ${when} às ${hourText(d.inicio)}`;
    }
    return 'Sem turno marcado';
  }
}
