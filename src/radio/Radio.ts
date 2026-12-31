import type { AudioManager, Nota } from '../core/Audio';
import { inteiro, lista, dados as objetoDe, type Dados } from '../core/Salvo';
import type { Player } from '../player/Player';
import type { GameClock } from '../core/GameClock';
import { sorteia } from '../world/comercio/util';
import { ESTACOES, MANCHETE, NOTICIAS, PROPAGANDA, RECADOS, type Feito } from './programa';

interface Noticia {
  que: Feito;
  /** Como a notícia sai (já com o lugar e a roupa). */
  texto: string;
  povo: string;
  /** Minuto do jogo em que aconteceu. */
  em: number;
}
/** A notícia demora a chegar na rádio (minutos do jogo) e depois fica velha. */
const CHEGA = 12;
const VELHA = 2 * 1440;

const CORES: [string, number, number, number][] = [['vermelha', 200, 45, 40], ['laranja', 235, 130, 40], ['amarela', 240, 200, 50], ['verde', 40, 140, 65], ['azul', 45, 95, 175], ['azul-clara', 140, 190, 230], ['roxa', 130, 80, 160], ['rosa', 235, 130, 170], ['branca', 240, 240, 236], ['cinza', 135, 135, 135], ['preta', 30, 30, 34], ['marrom', 115, 75, 45]];
/** O nome de uma cor (#rrggbb), como se fala. */
export function corDe(hex: string): string {
  const n = parseInt(hex.replace('#', ''), 16) || 0;
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255];
  return CORES.map(([nome, x, y, z]) => ({ nome, d: (r - x) ** 2 + (g - y) ** 2 + (b - z) ** 2 })).sort((p, q) => p.d - q.d)[0].nome;
}
const maiuscula = (t: string) => t[0].toUpperCase() + t.slice(1);

/** As rádios do bairro: locutor, propaganda, hora certa, recado de ouvinte e notícia do que você andou fazendo. */
export class Radio {
  private noticias: Noticia[] = [];
  private lidas = new Set<string>();
  private n = 0;
  private faixa = document.createElement('div');
  private some = 0;
  /** Promoção que está valendo em alguma loja (o carro de som anuncia a mesma). */
  promo: (() => string) | null = null;

  constructor(private o: { audio: AudioManager; clock: GameClock; player: () => Player; lugar: (x: number, z: number) => string }) {
    this.faixa.className = 'radio-faixa';
    this.faixa.innerHTML = '<b></b><span></span>';
    document.body.appendChild(this.faixa);
  }

  // ------------------------------------------------------------ o que aconteceu

  conta(que: Feito, onde: { x: number; z: number }, extra = ''): void {
    const em = this.o.clock.minutes;
    // (a mesma coisa, logo em seguida, é uma notícia só)
    if (this.noticias.some((q) => q.que === que && em - q.em < 90)) return;
    const { shirt } = this.o.player().look.outfit;
    const q = `um rapaz de camisa ${corDe(shirt)}`;
    const troca = (t: string) => maiuscula(t.replace(/\{q\}/g, q).replace(/\{o\}/g, this.o.lugar(onde.x, onde.z)).replace(/\{e\}/g, extra || 'a loja').replace(/([.!?] )(\p{Ll})/gu, (_, a: string, b: string) => a + b.toUpperCase()));
    this.noticias.unshift({ que, texto: troca(sorteia(MANCHETE[que].vira)), povo: troca(sorteia(MANCHETE[que].povo)), em });
    this.noticias.length = Math.min(8, this.noticias.length);
  }
  private frescas(): Noticia[] {
    const { minutes } = this.o.clock;
    return this.noticias.filter((q) => minutes - q.em >= CHEGA && minutes - q.em < VELHA);
  }
  /** O que o povo da rua comenta do que saiu na rádio, ou nada. */
  comentario(): { texto: string; bom: boolean } | null {
    const l = this.frescas();
    if (!l.length) return null;
    const q = sorteia(l);
    return { texto: q.povo, bom: MANCHETE[q.que].bom };
  }

  // ------------------------------------------------------------ no ar

  private hora(): string {
    const m = this.o.clock.minuteOfDay;
    const [h, min] = [Math.floor(m / 60), Math.floor(m % 60)];
    const n = h % 12 || 12;
    const parte = h < 5 ? 'da madrugada' : h < 12 ? 'da manhã' : h < 18 ? 'da tarde' : 'da noite';
    const base = h === 0 ? 'meia-noite' : h === 12 ? 'meio-dia' : `${n} ${n > 1 ? 'horas' : 'hora'}`;
    return `Hora certa: ${base}${min ? ` e ${min}` : ''}${h && h !== 12 ? ` ${parte}` : ''}. E você aí parado!`;
  }
  /** A próxima coisa que esta estação diz. */
  proxima(est: number): string {
    const e = ESTACOES[est];
    const k = this.n++;
    const nova = this.frescas().find((q) => !this.lidas.has(`${est}|${q.em}|${q.que}`));
    if (nova) {
      this.lidas.add(`${est}|${nova.em}|${nova.que}`);
      return `${e.som === 'noticia' ? 'Urgente' : 'Notícia rápida'}: ${nova.texto}`;
    }
    const promo = k % 5 === 1 ? this.promo?.() : '';
    if (promo) return promo;
    if (e.som === 'noticia') return [() => sorteia([...NOTICIAS, ...this.frescas().map((q) => q.texto)]), () => sorteia(PROPAGANDA), () => sorteia(NOTICIAS), () => this.hora(), () => sorteia(e.fala), () => `Recado de ouvinte: ${sorteia(RECADOS)}`][k % 6]();
    return [() => sorteia(e.fala), () => sorteia(PROPAGANDA), () => this.hora(), () => `Recado de ouvinte: ${sorteia(RECADOS)}`][k % 4]();
  }
  /** Fala na faixa de baixo da tela, com a voz de rádio. */
  diz(est: number, texto: string, volume = 1): void {
    const e = ESTACOES[est];
    this.faixa.querySelector('b')!.textContent = `${e.nome} · ${e.locutor}`;
    this.faixa.querySelector('span')!.textContent = texto;
    this.faixa.classList.add('show');
    this.some = 3 + texto.length * 0.055;
    // a vinheta e o blá-blá do locutor (sílabas curtas, com a altura da voz dele)
    const notas: Nota[] = [[784, 0, 0.14, 0.05, 'triangle'], [1046, 0.12, 0.2, 0.05, 'triangle']];
    const silabas = Math.min(46, Math.round(texto.length / 3));
    for (let i = 0; i < silabas; i++) if (i % 9 !== 8) notas.push([e.voz * (1 + Math.sin(i * 1.9) * 0.12 + (i % 5 === 0 ? 0.14 : 0)), 0.42 + i * 0.125, 0.1, 0.028, 'sawtooth']);
    this.o.audio.canta(notas, volume);
  }
  cala(): void {
    this.some = 0;
    this.faixa.classList.remove('show');
  }
  update(dt: number): void {
    if (this.some > 0 && (this.some -= dt) <= 0) this.faixa.classList.remove('show');
  }
  get noAr(): string {
    return this.some > 0 ? (this.faixa.querySelector('span')!.textContent ?? '') : '';
  }

  guarda(): Dados {
    return { noticias: this.noticias.map((q) => ({ ...q })) };
  }
  volta(d: Dados): void {
    this.lidas.clear();
    this.noticias = lista(d.noticias).slice(0, 8).map(objetoDe).filter((q) => typeof q.que === 'string' && Object.hasOwn(MANCHETE, q.que) && typeof q.texto === 'string' && typeof q.povo === 'string')
      .map((q) => ({ que: q.que as Feito, texto: String(q.texto).slice(0, 300), povo: String(q.povo).slice(0, 200), em: inteiro(q.em, 0, 0) }));
  }
}
