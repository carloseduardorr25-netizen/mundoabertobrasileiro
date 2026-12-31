import { inteiro, type Dados, type Parte } from '../core/Salvo';
import type { GameClock } from '../core/GameClock';

export type IdQuarto = 'simples' | 'ar' | 'suite';
export const QUARTOS: Record<IdQuarto, { n: number; nome: string; detalhe: string; cor: string; energia: number; diversao: number; fala: string }> = {
  simples: { n: 1, nome: 'Quarto simples', detalhe: 'Ventilador, TV e janela para a rua', cor: '#c79a3a', energia: 0, diversao: 4, fala: '' },
  ar: { n: 2, nome: 'Quarto com ar-condicionado', detalhe: 'Cama de casal, ar gelado e frigobar', cor: '#2f7f96', energia: 15, diversao: 10, fala: ' No fresquinho do ar, dormiu feito pedra.' },
  suite: { n: 3, nome: 'Suíte com vista', detalhe: 'Banheira, cama enorme e varanda', cor: '#8a5a8a', energia: 30, diversao: 22, fala: ' Acordou com essa vista... vida de rei!' },
};
export const ehQuarto = (q: unknown): q is IdQuarto => typeof q === 'string' && q in QUARTOS;

/** Em que hotel o jogador está hospedado, em qual quarto e até quando (a diária vence ao meio-dia). */
export class Estadia implements Parte {
  atual: { hotel: number; quarto: IdQuarto; ate: number } | null = null;
  /** Último dia em que tomou o café da manhã da casa. */
  cafe = -1;

  constructor(private clock: GameClock) {}

  /** Hospeda até o meio-dia seguinte. */
  hospeda(hotel: number, quarto: IdQuarto): void {
    const { day, hour } = this.clock;
    this.atual = { hotel, quarto, ate: ((hour < 5 ? day : day + 1) * 24 + 12) * 60 };
  }
  /** O quarto que é dele neste hotel, agora. */
  em(hotel: number): IdQuarto | null {
    if (this.atual && this.clock.minutes >= this.atual.ate) this.atual = null;
    return this.atual?.hotel === hotel ? this.atual.quarto : null;
  }
  get ate(): string {
    const { ate } = this.atual!;
    return `${Math.floor(ate / 1440) === this.clock.day ? 'hoje' : 'amanhã'} ao meio-dia`;
  }

  guarda(): Dados {
    return { ...this.atual, cafe: this.cafe };
  }
  volta(d: Dados): void {
    this.atual = ehQuarto(d.quarto) ? { hotel: inteiro(d.hotel, 0, 0), quarto: d.quarto, ate: inteiro(d.ate, 0, 0) } : null;
    this.cafe = inteiro(d.cafe, -1, -1);
  }
}
