import { inteiro, lista, num, dados as objetoDe, type Dados } from '../core/Salvo';
import type { GameClock } from '../core/GameClock';
import type { Wallet } from '../economy/Wallet';

/** O que custa cada coisa, em centavos de crédito. */
export const PRECO = { ligacao: 80, mensagem: 30 };
/** Cartões de crédito vendidos na cidade: item da sacola e quanto vale. */
export const CARTOES: Record<string, number> = { credito5: 500, credito10: 1000, credito20: 2000 };
/** Quanto a carga cai por hora do jogo com ele parado (uns dois dias de bateria), e quanto sobe na tomada. */
const GASTA = 2;
const CARREGA = 34;
const MAX = 40;

export interface Mensagem {
  n: number;
  /** De quem (contato), para responder. */
  de: string;
  nome: string;
  texto: string;
  /** Minuto do jogo em que chegou. */
  em: number;
  lida: boolean;
  /** Convite ou pedido que espera resposta: quem cuida é `responde`. */
  pede?: string;
  resposta?: string;
}
export interface Escolhas {
  nome: string;
  /** O que a pessoa fala depois; ou a ligação continua com outras perguntas. */
  faz: () => string | Ligacao | void;
}
export interface Ligacao {
  falas: string[];
  opcoes?: Escolhas[];
}
export interface Contato {
  id: string;
  nome: string;
  /** Por que não atende agora (vazio: atende). */
  naoAtende?: () => string;
  liga: () => Ligacao;
}
/** Alguém ligando: até quando toca (segundos) e a conversa se atender. */
export interface Chamada {
  de: string;
  nome: string;
  falta: number;
  ligacao: Ligacao;
  perdeu?: () => void;
}
export type Som = 'mensagem' | 'liga' | 'tecla' | 'erro' | 'fim' | 'come' | 'grilo' | 'cheio';

export interface MundoDoCelular {
  clock: GameClock;
  wallet: Wallet;
  /** A tomada do quarto tem luz agora? */
  temLuz: () => boolean;
  som: (s: Som) => void;
  toca: (toque: number) => void;
  aviso: (texto: string, segundos?: number) => void;
}

/** O celular: quem liga, quem escreve, o crédito, a bateria e o toque. O aparelho na tela é o `Aparelho`. */
export class Celular {
  /** Crédito em centavos e carga de 0 a 100. */
  credito = 0;
  carga = 60;
  toque = 0;
  recorde = 0;
  /** Está no carregador, no criado-mudo de casa. */
  naTomada = false;
  viuAjuda = false;
  mensagens: Mensagem[] = [];
  chamada: Chamada | null = null;
  contatos: () => Contato[] = () => [];
  /** Os jeitos de responder um convite. */
  respostas: (m: Mensagem) => Escolhas[] = () => [];
  /** Mensagens que chegaram com ele desligado: caem todas quando liga. */
  private presas: Mensagem[] = [];
  private n = 0;
  private tocou = 0;
  private avisou = 100;
  private avisouCredito = false;

  constructor(readonly m: MundoDoCelular) {}

  get tem(): boolean {
    return this.m.wallet.count('celular') > 0;
  }
  get ligado(): boolean {
    return this.tem && this.carga > 0;
  }
  /** Dá para usar agora: com você e com carga. */
  get naMao(): boolean {
    return this.ligado && !this.naTomada;
  }
  get novas(): number {
    return this.mensagens.filter((q) => !q.lida).length;
  }

  // ------------------------------------------------------------ comprar e pôr crédito

  /** Entrou uma coisa na sacola: o cartão de crédito já vai direto para o aparelho. */
  ganhou(id: string): void {
    if (id !== 'celular' && !(id in CARTOES)) return;
    if (!this.tem) return this.m.aviso('Cartão de crédito guardado. Ele entra sozinho quando você tiver um celular.', 6);
    let soma = 0;
    for (const [q, v] of Object.entries(CARTOES)) while (this.m.wallet.removeItem(q)) soma += v;
    if (id === 'celular' && this.m.wallet.count('celular') === 1) {
      this.carga = 60;
      soma += 200;
    }
    if (!soma) return;
    this.credito += soma;
    this.avisouCredito = false;
    if (id !== 'celular') this.m.aviso(`Crédito no celular: agora você tem ${reais(this.credito)}.`, 5);
  }
  gasta(c: number): boolean {
    if (this.credito < c) return false;
    this.credito -= c;
    if (this.credito < PRECO.ligacao && !this.avisouCredito) {
      this.avisouCredito = true;
      this.recebe('operadora', 'Alô Verde', 'Seu crédito está acabando. Recarregue na lotérica ou na bodega, a partir de R$ 5,00.');
    }
    return true;
  }

  // ------------------------------------------------------------ mensagens e ligações

  recebe(de: string, nome: string, texto: string, pede?: string): Mensagem | null {
    if (!this.tem) return null;
    const m: Mensagem = { n: ++this.n, de, nome, texto, em: this.m.clock.minutes, lida: false, ...(pede ? { pede } : {}) };
    if (!this.ligado) return (this.presas.push(m), (this.presas = this.presas.slice(-12)), m);
    this.chega(m);
    return m;
  }
  private chega(m: Mensagem): void {
    this.mensagens.unshift(m);
    this.mensagens.length = Math.min(MAX, this.mensagens.length);
    this.m.som('mensagem');
    this.m.aviso(this.naTomada ? `O celular apitou no quarto: mensagem de ${m.nome}.` : `Mensagem de ${m.nome}.`, 4);
  }
  /** O convite passou da hora: não dá mais para responder. */
  passou(pede: string): void {
    for (const m of [...this.mensagens, ...this.presas]) if (m.pede === pede && !m.resposta) m.resposta = '-';
  }
  /** Alguém liga. Devolve falso se ele está desligado, longe ou já tocando. */
  tocaPara(c: Omit<Chamada, 'falta'>): boolean {
    if (!this.naMao || this.chamada) return false;
    this.chamada = { ...c, falta: 14 };
    this.tocou = 0;
    return true;
  }
  atende(): Chamada | null {
    const c = this.chamada;
    this.chamada = null;
    return c;
  }
  recusa(): void {
    const c = this.chamada;
    if (!c) return;
    this.chamada = null;
    c.perdeu?.();
  }

  // ------------------------------------------------------------ bateria

  usa(pontos: number): void {
    const antes = this.carga;
    this.carga = Math.max(0, this.carga - pontos);
    if (antes > 0 && !this.carga) {
      this.recusa();
      this.m.som('fim');
      this.m.aviso('A bateria do celular acabou. Carregue no criado-mudo do seu quarto.', 6);
    } else if (this.carga <= 15 && this.avisou > 15) this.m.aviso('Bateria do celular fraca. O carregador fica no criado-mudo do quarto.', 5);
    this.avisou = this.carga;
  }
  /** Horas do jogo que passaram (inclusive dormindo). */
  passa(horas: number): void {
    if (!this.tem || horas <= 0) return;
    if (!this.naTomada) return this.usa(GASTA * horas);
    if (!this.m.temLuz()) return this.usa(GASTA * horas);
    const antes = this.carga;
    this.carga = Math.min(100, this.carga + CARREGA * horas);
    this.avisou = this.carga;
    if (antes < 100 && this.carga >= 100) this.m.som('cheio');
    if (!antes && this.carga > 0) this.solta();
  }
  private solta(): void {
    const l = this.presas.splice(0);
    for (const m of l) this.mensagens.unshift(m);
    if (l.length) this.m.aviso(l.length > 1 ? `O celular ligou e chegaram ${l.length} mensagens.` : `O celular ligou: mensagem de ${l[0].nome}.`, 5);
  }

  /** `dt` em segundos de verdade. */
  update(dt: number): void {
    const c = this.chamada;
    if (!c || dt <= 0) return;
    if (!this.naMao) return this.recusa();
    if ((this.tocou -= dt) <= 0) {
      this.tocou = 3.2;
      this.m.toca(this.toque);
    }
    if ((c.falta -= dt) <= 0) {
      this.recusa();
      this.m.aviso(`Chamada perdida: ${c.nome}.`, 5);
    }
  }

  guarda(): Dados {
    return {
      credito: this.credito, carga: Math.round(this.carga * 10) / 10, toque: this.toque, recorde: this.recorde, naTomada: this.naTomada, ajuda: this.viuAjuda, n: this.n,
      mensagens: this.mensagens.map((m) => ({ ...m })), presas: this.presas.map((m) => ({ ...m })),
    };
  }
  volta(d: Dados): void {
    this.credito = inteiro(d.credito, 0, 0, 1e6);
    this.carga = num(d.carga, 60, 0, 100);
    this.toque = inteiro(d.toque, 0, 0, 5);
    this.recorde = inteiro(d.recorde, 0, 0, 1e5);
    this.naTomada = d.naTomada === true;
    this.viuAjuda = d.ajuda === true;
    this.n = inteiro(d.n, 0, 0);
    const le = (v: unknown): Mensagem[] => lista(v).slice(0, MAX).map(objetoDe).filter((m) => typeof m.de === 'string' && typeof m.nome === 'string' && typeof m.texto === 'string').map((m) => ({
      n: inteiro(m.n, 0, 0), de: m.de as string, nome: m.nome as string, texto: (m.texto as string).slice(0, 400), em: num(m.em, 0, 0), lida: m.lida === true,
      ...(typeof m.pede === 'string' ? { pede: m.pede } : {}), ...(typeof m.resposta === 'string' ? { resposta: m.resposta } : {}),
    }));
    this.mensagens = le(d.mensagens);
    this.presas = le(d.presas);
    this.chamada = null;
    this.avisou = this.carga;
    this.avisouCredito = this.credito < PRECO.ligacao;
  }
}

export const reais = (c: number): string => `R$ ${Math.floor(c / 100)},${String(c % 100).padStart(2, '0')}`;
