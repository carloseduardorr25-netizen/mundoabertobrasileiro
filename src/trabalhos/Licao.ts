import type { Vector3 } from 'three';
import type { CartaoDaLicao } from '../ui/Trabalho';

/** Um passo do ensino: só passa para o próximo quando o jogador faz. */
export interface Passo {
  titulo: string;
  texto: string | (() => string);
  /** Para onde a seta aponta (no chão) e a que altura ela fica. */
  alvo?: () => { pos: Vector3; alto?: number } | null;
  feito: () => boolean;
  /** Prepara o que o passo precisa (o freguês que chega, a prateleira vazia). */
  comeca?: () => void;
}

/** Aula do primeiro dia: um passo de cada vez, com o cartão na tela e a seta no lugar certo. */
export class Licao {
  private i = -1;
  acabou = false;

  constructor(
    private passos: Passo[],
    private cartao: CartaoDaLicao,
    private fim: (pulou: boolean) => void,
  ) {
    this.anda();
  }

  get passo(): Passo | null {
    return this.passos[this.i] ?? null;
  }
  get n(): number {
    return this.i + 1;
  }

  private anda(): void {
    this.i++;
    const p = this.passo;
    if (p) p.comeca?.();
    else this.encerra(false);
  }

  private encerra(pulou: boolean): void {
    if (this.acabou) return;
    this.acabou = true;
    this.cartao.mostra(null);
    this.fim(pulou);
  }

  pula(): void {
    this.encerra(true);
  }

  /** Larga sem avisar ninguém (o jogador saiu do lugar). */
  larga(): void {
    this.acabou = true;
    this.cartao.mostra(null);
  }

  update(): void {
    if (this.acabou) return;
    if (this.passo?.feito()) this.anda();
    const p = this.passo;
    if (!this.acabou && p) this.cartao.mostra({ n: this.n, de: this.passos.length, titulo: p.titulo, texto: typeof p.texto === 'string' ? p.texto : p.texto() });
  }
}
