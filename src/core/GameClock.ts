/**
 * Relógio do jogo. 1 dia do jogo = 48 minutos reais
 * (1 segundo real = 30 segundos do jogo = 0,5 minuto).
 *
 * O jogo começa na segunda-feira, 1º de março de 2004, às 7h30.
 * O aluguel (R$ 150) vence 7 dias depois: segunda, 8 de março.
 */
export const REAL_SECONDS_PER_GAME_DAY = 48 * 60;
const GAME_MIN_PER_REAL_SEC = 1440 / REAL_SECONDS_PER_GAME_DAY; // 0,5

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const WEEKDAYS_FULL = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const START = { year: 2004, month: 3, day: 1, weekday: 1, minutes: 7.5 * 60 };
const MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]; // 2004 é bissexto

export const RENT = { amount: 150, dueDay: 7 };

export class GameClock {
  /** Minutos desde 00:00 do primeiro dia. */
  minutes = START.minutes;
  /** Multiplicador de velocidade (para testes: segurar T acelera). */
  speed = 1;
  private dayListeners: ((day: number) => void)[] = [];
  private lastDay = 0;

  update(realDt: number): void {
    this.minutes += realDt * GAME_MIN_PER_REAL_SEC * this.speed;
    this.checkDay();
  }

  /** Avança o tempo (dormir, esperar). */
  advance(gameMinutes: number): void {
    this.minutes += gameMinutes;
    this.checkDay();
  }

  /** Avança até a próxima vez que o relógio marcar `hour` (ex.: 6 = 6h da manhã). */
  advanceTo(hour: number): number {
    let delta = hour * 60 - this.minuteOfDay;
    if (delta <= 0) delta += 1440;
    this.advance(delta);
    return delta;
  }

  onNewDay(fn: (day: number) => void): void {
    this.dayListeners.push(fn);
  }

  private checkDay(): void {
    const d = this.day;
    if (d !== this.lastDay) {
      this.lastDay = d;
      for (const fn of this.dayListeners) fn(d);
    }
  }

  /** Dia do jogo (0 = primeiro dia). */
  get day(): number {
    return Math.floor(this.minutes / 1440);
  }
  get minuteOfDay(): number {
    return this.minutes - this.day * 1440;
  }
  /** Hora decimal, de 0 a 24. */
  get hour(): number {
    return this.minuteOfDay / 60;
  }
  get weekday(): number {
    return (START.weekday + this.day) % 7;
  }

  /** Dia e mês do calendário. */
  date(dayOffset = 0): { day: number; month: number } {
    let day = START.day + this.day + dayOffset;
    let month = START.month;
    while (day > MONTH_DAYS[month - 1]) {
      day -= MONTH_DAYS[month - 1];
      month++;
    }
    return { day, month };
  }

  timeText(): string {
    const m = Math.floor(this.minuteOfDay);
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  }

  dateText(): string {
    const { day, month } = this.date();
    return `${WEEKDAYS[this.weekday]} ${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/2004`;
  }

  /** Data curta de um dia absoluto do jogo: "02/03". */
  dateOf(absDay: number): string {
    const { day, month } = this.date(absDay - this.day);
    return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}`;
  }

  weekdayName(): string {
    return WEEKDAYS_FULL[this.weekday];
  }

  /** Texto do aluguel para o HUD. */
  rentText(): { text: string; late: boolean } {
    const left = RENT.dueDay - this.day;
    const val = `R$ ${RENT.amount},00`;
    if (left > 1) return { text: `aluguel ${val} vence em ${left} dias`, late: false };
    if (left === 1) return { text: `aluguel ${val} vence amanhã`, late: false };
    if (left === 0) return { text: `aluguel ${val} vence HOJE`, late: true };
    return { text: `aluguel ${val} ATRASADO há ${-left} dia${left === -1 ? '' : 's'}`, late: true };
  }
}
