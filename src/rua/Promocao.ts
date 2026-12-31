import type { GameClock } from '../core/GameClock';
import { atende, type Servico } from '../world/servicos/dados';

interface Loja {
  id: string;
  nome: string;
  /** O que o carro de som diz que ficou barato. */
  de: string;
}
const DA_AVENIDA: Loja[] = [
  { id: 'bodega', nome: 'Bodega do Seu Zé', de: 'arroz, feijão, café e rapadura' },
  { id: 'padaria', nome: 'Padaria Pão Quente', de: 'pão, bolo e café com leite' },
  { id: 'farmacia', nome: 'Farmácia Popular', de: 'soro, vitamina e protetor solar' },
  { id: 'locadora', nome: 'Locadora Estrela', de: 'filme de luta, de amor e de assombração' },
];
const PCT = [20, 25, 30, 40];

/** A promoção do dia: uma loja só, com desconto de verdade no painel de compras. O carro de som e o rádio anunciam a mesma. */
export class Promocao {
  private lojas: Loja[];

  constructor(private clock: GameClock, lista: Servico[]) {
    const mais = lista.filter((s) => ['sorveteria', 'variedades', 'papelaria', 'acougue'].includes(s.tipo) && s.dados?.produtos?.length && s.portas.length);
    this.lojas = [...DA_AVENIDA, ...mais.slice(0, 4).map((s) => ({ id: `servico${s.id}`, nome: s.nome, de: 'tudo da prateleira' }))];
  }
  /** Vale das 8 às 20 h, uma loja por dia. */
  get hoje(): (Loja & { pct: number }) | null {
    const { day, hour } = this.clock;
    if (hour < 8 || hour >= 20) return null;
    return { ...this.lojas[(day * 5 + 1) % this.lojas.length], pct: PCT[(day * 3) % PCT.length] };
  }
  /** Quanto por cento sai de desconto nesta loja agora. */
  em(id: string): number {
    const h = this.hoje;
    return h && h.id === id ? h.pct : 0;
  }
  anuncio(): string {
    const h = this.hoje;
    return h ? `É hoje, é hoje! ${h.pct}% de desconto na ${h.nome}: ${h.de}. Só até as oito da noite!` : '';
  }
  aberta(lista: Servico[]): boolean {
    const s = lista.find((q) => `servico${q.id}` === this.hoje?.id);
    return !s || atende(s, this.clock);
  }
}
