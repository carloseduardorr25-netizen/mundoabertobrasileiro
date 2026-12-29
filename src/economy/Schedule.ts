import type { GameClock } from '../core/GameClock';
import places from '../data/estabelecimentos.json';

export interface PlaceHours {
  nome: string;
  horarios: { dias: number[]; faixas: number[][] }[];
}

export type PlaceId = Exclude<keyof typeof places, '_comentario'>;

export function placeInfo(id: PlaceId): PlaceHours {
  return places[id] as PlaceHours;
}

function ranges(p: PlaceHours, weekday: number): number[][] {
  return p.horarios.filter((h) => h.dias.includes(weekday)).flatMap((h) => h.faixas);
}

/** Aberto agora? Considera faixas que passam da meia-noite (ex.: 16 às 26 = 2h). */
export function isOpen(p: PlaceHours, weekday: number, hour: number): boolean {
  if (ranges(p, weekday).some(([a, b]) => hour >= a && hour < b)) return true;
  const yesterday = (weekday + 6) % 7;
  return ranges(p, yesterday).some(([, b]) => b > 24 && hour < b - 24);
}

export function isOpenNow(p: PlaceHours, clock: GameClock): boolean {
  return isOpen(p, clock.weekday, clock.hour);
}

const fmt = (h: number) => {
  const hh = Math.floor(h % 24);
  const mm = Math.round((h - Math.floor(h)) * 60);
  return mm ? `${hh}h${String(mm).padStart(2, '0')}` : `${hh}h`;
};

/** Quantas horas ainda faltam para fechar (até `max`; 0 se já fechou). */
export function faltaParaFechar(p: PlaceHours, clock: GameClock, max = 4.5): number {
  let h = 0;
  while (h < max && isOpen(p, clock.weekday, clock.hour + h + 0.1)) h += 0.1;
  return h;
}
/** O que o chefe diz a quem chega tarde demais para um turno: a que horas fecha hoje. */
export function quaseFechando(p: PlaceHours, clock: GameClock): string {
  if (!isOpenNow(p, clock)) return `Agora tá fechado. ${nextOpening(p, clock)}.`;
  const fim = Math.round((clock.hour + faltaParaFechar(p, clock)) * 4) / 4;
  return `Hoje a gente fecha às ${fmt(fim)}, não dá mais tempo de um turno. Vem mais cedo!`;
}

/** "Abre às 6h" / "Abre amanhã às 7h" / "Abre terça às 8h". */
export function nextOpening(p: PlaceHours, clock: GameClock): string {
  const names = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  for (let d = 0; d < 8; d++) {
    const wd = (clock.weekday + d) % 7;
    const starts = ranges(p, wd)
      .map(([a]) => a)
      .filter((a) => d > 0 || a > clock.hour)
      .sort((a, b) => a - b);
    if (starts.length) {
      const when = d === 0 ? 'hoje' : d === 1 ? 'amanhã' : names[wd];
      return `Abre ${when} às ${fmt(starts[0])}`;
    }
  }
  return 'Fechado';
}

/** Texto da placa de horário. */
export function hoursText(p: PlaceHours): string {
  const names = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  return p.horarios
    .map((h) => {
      const ds = [...h.dias].sort((a, b) => a - b);
      const daysTxt = ds.length === 7 ? 'Todo dia' : ds.length > 2 && ds[ds.length - 1] - ds[0] === ds.length - 1 ? `${names[ds[0]]} a ${names[ds[ds.length - 1]]}` : ds.map((d) => names[d]).join(', ');
      return `${daysTxt}: ${h.faixas.map(([a, b]) => `${fmt(a)} às ${fmt(b)}`).join(' e ')}`;
    })
    .join(' · ');
}
