import type { GameClock } from '../../core/GameClock';
import { pintaPacotes } from '../../world/dentro/embalagens';
import { sorteia } from '../../world/comercio/util';
import type { CaixaDaNota, TelaDaNota } from '../../ui/Mercado';
import { PRODUTOS } from './dados';

/** Uma caixa que chegou no caminhão. */
export interface Chegada {
  i: number;
  validade: string;
  estado: string;
  /** O que há de errado, ou nada. */
  defeito: '' | 'vencido' | 'estragado' | 'pedido';
}

const DIAS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
/** A data de hoje mais `dias`, escrita. */
export function dataMais(hoje: { day: number; month: number }, dias: number): string {
  let { day, month } = hoje;
  let ano = 2004;
  day += dias;
  while (day < 1) {
    if (--month < 1) [month, ano] = [12, ano - 1];
    day += DIAS[month - 1];
  }
  while (day > DIAS[month - 1]) {
    day -= DIAS[month - 1];
    if (++month > 12) [month, ano] = [1, ano + 1];
  }
  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${ano}`;
}

let folha: HTMLCanvasElement | null = null;
/** O rótulo de um produto, num quadrinho. */
function figura(i: number): HTMLCanvasElement {
  if (!folha) {
    folha = document.createElement('canvas');
    folha.width = folha.height = 512;
    const g = folha.getContext('2d')!;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    pintaPacotes(g);
  }
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const r = PRODUTOS[i].rotulo;
  c.getContext('2d')!.drawImage(folha, (r % 8) * 64, Math.floor(r / 8) * 128, 64, 128, 0, 0, 64, 128);
  return c;
}

const BOAS = ['Fechada e seca', 'Inteira', 'Lacrada'];
const RUINS = ['Molhada e mofada', 'Rasgada, vazando', 'Amassada e aberta'];

/** Sorteia o que veio no caminhão. `ativos`: produtos que a loja está pedindo. */
export function sorteiaEntrega(ativos: number[], hoje: { day: number; month: number }, n = 5): { pedido: number[]; caixas: Chegada[] } {
  const mistura = [...ativos].sort(() => Math.random() - 0.5);
  const pedido = mistura.slice(0, Math.min(4, Math.max(3, ativos.length - 1)));
  const fora = PRODUTOS.map((_, i) => i).filter((i) => !pedido.includes(i));
  const defeitos: Chegada['defeito'][] = ['vencido', sorteia(['estragado', 'pedido'] as const)];
  while (defeitos.length < n) defeitos.push('');
  defeitos.sort(() => Math.random() - 0.5);
  const caixas = defeitos.map((defeito, k): Chegada => {
    const i = defeito === 'pedido' ? sorteia(fora) : pedido[k % pedido.length];
    return {
      i,
      defeito,
      validade: dataMais(hoje, defeito === 'vencido' ? -3 - Math.floor(Math.random() * 60) : 45 + Math.floor(Math.random() * 260)),
      estado: defeito === 'estragado' ? sorteia(RUINS) : sorteia(BOAS),
    };
  });
  return { pedido, caixas };
}

/** Abre a conferência. `fim` recebe o que entrou no estoque, os acertos e o que passou de ruim. */
export function confere(tela: TelaDaNota, clock: GameClock, ativos: number[], fim: (r: { entrou: number[]; certos: number; ruins: number }) => void, som: (certo: boolean) => void): void {
  const hoje = clock.date();
  const { pedido, caixas } = sorteiaEntrega(ativos, hoje);
  const r = { entrou: [] as number[], certos: 0, ruins: 0 };
  tela.abre({
    hoje: dataMais(hoje, 0),
    pedido: pedido.map((i) => PRODUTOS[i].nome).join(', '),
    caixas: caixas.map((c): CaixaDaNota => ({ nome: PRODUTOS[c.i].nome, figura: figura(c.i), validade: c.validade, estado: c.estado })),
    decide: (k, aceita) => {
      const c = caixas[k];
      const certo = aceita === !c.defeito;
      som(certo);
      if (certo) r.certos++;
      if (aceita && !c.defeito) r.entrou.push(c.i);
      if (aceita && c.defeito) r.ruins++;
      const porque = { vencido: 'Já venceu!', estragado: 'A caixa está estragada!', pedido: 'Não está no pedido!', '': 'Essa estava boa.' }[c.defeito];
      return { certo, porque: certo ? (aceita ? 'Certo! Vai para o estoque.' : `Certo! ${porque}`) : porque };
    },
    fim: () => fim(r),
  });
}
