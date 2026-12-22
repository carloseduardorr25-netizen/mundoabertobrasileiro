import type { Action } from '../interaction/Interaction';
import type { PropCtx } from '../interaction/props';
import { hasPower } from '../interaction/props';
import { inteiro, type Dados } from '../core/Salvo';
import lojas from '../data/lojas.json';

export interface Filme {
  id: string;
  nome: string;
  preco: number;
  /** O que o jogador acha quando termina de ver. */
  critica: string;
}
export const FILMES: Filme[] = lojas.locadora.filmes;

/** O filme que está alugado agora (um por vez), até quando e se já foi visto. */
export class Locacao {
  filme: Filme | null = null;
  /** Último dia do jogo para devolver sem multa. */
  ate = 0;
  visto = false;

  aluga(f: Filme, hoje: number): void {
    this.filme = f;
    this.ate = hoje + lojas.locadora.dias;
    this.visto = false;
  }

  /** Dias de atraso e a multa (centavos). */
  atraso(hoje: number): { dias: number; multa: number } {
    const dias = this.filme ? Math.max(0, hoje - this.ate) : 0;
    return { dias, multa: Math.min(dias * lojas.locadora.multaPorDia, lojas.locadora.multaMaxima) };
  }

  devolve(): void {
    this.filme = null;
    this.visto = false;
  }

  /** O que a TV de casa oferece com o filme na mão. */
  naTv(ctx: PropCtx, liga: () => void): Action[] {
    const f = this.filme;
    if (!f || this.visto) return [];
    return [
      {
        label: `Ver o filme: ${f.nome}`,
        run: () => {
          if (!hasPower(ctx, ctx.player.feet())) return;
          ctx.hud.fade(`Vendo “${f.nome}”...`, () => {
            liga();
            ctx.clock.advance(110);
            ctx.needs?.add('diversao', 45);
            this.visto = true;
            ctx.hud.toast(`${f.critica} Agora é rebobinar e devolver na locadora até ${ctx.clock.dateOf(this.ate)}.`, 7);
          });
        },
      },
    ];
  }

  guarda(): Dados {
    return { filme: this.filme?.id ?? null, ate: this.ate, visto: this.visto };
  }
  volta(d: Dados): void {
    this.filme = FILMES.find((f) => f.id === d.filme) ?? null;
    this.ate = inteiro(d.ate, 0, 0, 36500);
    this.visto = d.visto === true;
  }
}
