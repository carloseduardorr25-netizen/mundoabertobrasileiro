import { dados as objetoDe, inteiro, type Dados } from '../core/Salvo';
import type { GameClock } from '../core/GameClock';
import { COMPANHIA, type Household } from '../economy/Household';
import type { Job } from '../economy/Jobs';
import { brl } from '../economy/Wallet';
import type { Celular } from './Celular';

/** Mensagens que chegam sozinhas, uma vez por dia no máximo cada uma. */
const ENGANOS = [
  'Amor, traz pão e leite. E não esquece do gás! (Número errado...)',
  'Seu Antônio, o portão tá pronto, pode vir buscar. (Número errado...)',
  'PARABÉNS! Você ganhou um carro 0 km! Mande R$ 200 para receber... (Golpe! Apague.)',
  'Jéssica, tu vai pro forró sábado? Responde, mulher! (Número errado...)',
];
const MAE = [
  'Meu filho, tá comendo direito? Me liga quando puder. Beijo da mãe.',
  'Fiz baião de dois e lembrei de tu. Se cuida, viu?',
  'Aprendi a mandar mensagem! Demorei meia hora nessa. Deus te abençoe.',
  'Tá fazendo muito calor aí? Bebe água, menino.',
];
export interface MundoDosRecados {
  clock: GameClock;
  casa: Household;
  job: Job;
  /** O dia tem mais alguma coisa para avisar (ofícios, escola)? [chave, quem, texto] */
  mais?: () => [string, string, string, string][];
}

export class Recados {
  /** Em que dia cada recado foi mandado pela última vez. */
  private feito: Record<string, number> = {};
  private min = -1;

  constructor(private c: Celular, private m: MundoDosRecados) {}

  private manda(chave: string, de: string, nome: string, texto: string, cada = 1): boolean {
    const { day } = this.m.clock;
    if (chave in this.feito && day - this.feito[chave] < cada) return false;
    this.feito[chave] = day;
    this.c.recebe(de, nome, texto);
    return true;
  }

  /** Confere de vez em quando o que há para avisar. */
  update(): void {
    const { clock, casa, job } = this.m;
    const m = Math.floor(clock.minutes);
    if (m === this.min || !this.c.tem) return;
    // (o tempo que passou também gasta ou enche a bateria)
    if (this.min >= 0 && m > this.min) this.c.passa(Math.min(24, (m - this.min) / 60));
    this.min = m;
    const h = clock.hour;
    const { day } = clock;
    if (this.manda('oi', 'operadora', 'Alô Verde', 'Bem-vindo à Alô Verde! Você ganhou R$ 2,00 de crédito. Para saber como usar: Menu, Ajuda.', 1e6)) return;
    if (h < 7 || h > 21.5) return;
    if (!casa.emDia(clock)) {
      const falta = casa.rentDue - day;
      const v = brl(casa.rentOwed(clock));
      if (falta === 2) this.manda('aluguel', 'socorro', 'Dona Socorro', `Meu filho, o aluguel é depois de amanhã, viu? ${v}. Vai juntando.`);
      else if (falta === 0 && h > 8) this.manda('aluguel', 'socorro', 'Dona Socorro', `Bom dia! Hoje é dia de aluguel: ${v}. Tô te esperando na calçada.`);
      else if (falta < 0 && h > 9) this.manda('aluguel', 'socorro', 'Dona Socorro', falta < -3 ? `Já são ${-falta} dias! Tá em ${v}. Desse jeito eu vou botar cadeado nessa porta!` : `Cadê o aluguel, menino? Já tá em ${v} com a multa.`);
    }
    for (const c of casa.contas) {
      const q = COMPANHIA[c.qual];
      if (!c.bill) continue;
      if (c.relogio.cut) this.manda(`corte-${c.qual}`, 'operadora', q.sigla, `Ligação de ${q.conta} cortada. Pague ${brl(c.owed())} na lotérica para religar.`, 3);
      else if (this.feito[`conta-${c.qual}`] !== c.bill.issued) (this.feito[`conta-${c.qual}`] = c.bill.issued), this.c.recebe('operadora', q.sigla, `Sua conta de ${q.conta} chegou: ${brl(c.bill.amount)}, vence dia ${clock.dateOf(c.bill.due)}. Pague na lotérica.`);
    }
    const t = job.turnoPerto(clock);
    if (t) this.manda('turno', 'fatima', 'Dona Fátima', t.grave ? 'Cadê tu? A padaria tá cheia e eu tô sozinha no balcão!' : `Bom dia! ${t.texto}, não se atrase. O forno já tá quente.`);
    for (const [chave, de, nome, texto] of this.m.mais?.() ?? []) this.manda(chave, de, nome, texto);
    if (h > 17.5 && h < 20 && this.feito.oi !== day) this.manda('mae', 'mae', 'Mãe', MAE[Math.floor(day / 3) % MAE.length], 3);
    if (h > 14 && h < 16 && day % 4 === 2) this.manda('engano', 'engano', `9${String(90210000 + day * 3571).slice(0, 7)}`, ENGANOS[Math.floor(day / 4) % ENGANOS.length], 3);
    if (clock.weekday === 0 && h > 9.5 && h < 11 && this.feito.liga !== day && this.c.naMao) {
      this.feito.liga = day;
      this.c.tocaPara({ de: 'mae', nome: 'Mãe', ligacao: { falas: ['Meu filho! Domingo é dia de ligar, né? Tá tudo bem aí?'], opcoes: [
        { nome: 'Tudo ótimo, mãe!', faz: () => 'Graças a Deus! Se cuida, e vê se aparece pra comer.' },
        { nome: 'Tá difícil, mãe.', faz: () => 'Calma, filho. Um dia de cada vez. Eu tô aqui, viu? Te amo.' },
      ] }, perdeu: () => this.c.recebe('mae', 'Mãe', 'Te liguei e tu não atendeu. Tá tudo bem?') });
    }
  }

  guarda(): Dados {
    return { feito: { ...this.feito } };
  }
  volta(d: Dados): void {
    this.feito = {};
    for (const [k, v] of Object.entries(objetoDe(d.feito)).slice(0, 60)) this.feito[k] = inteiro(v, -999);
    this.min = -1;
  }
}
