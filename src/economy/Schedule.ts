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
