/**
 * Jogo salvo. Cada parte do jogo (relógio, carteira, emprego, casa...) se registra dizendo o que
 * guardar e como voltar. O `Salvo` tira a foto de tudo e devolve tudo ao lugar; o `Cofre` guarda a
 * foto no aparelho e, quando a página está aberta no Claude, também num lugar particular da pessoa
 * na internet, para o jogo continuar em outro aparelho.
 */

/** Trocar quando a casa, as lojas ou a rua do começo mudarem de lugar (o mapa tem assinatura própria). */
const LUGARES = '1';
const CHAVE = 'bairro-real:jogo';

export type Dados = Record<string, unknown>;

export interface Parte {
  guarda(): Dados;
  /** Recebe o que `guarda` devolveu. Vem de fora do jogo: conferir tudo (ver `num`, `lista`). */
  volta(d: Dados): void;
}

export interface JogoSalvo {
  v: 1;
  /** Quantas vezes este jogo já foi salvo: entre duas cópias, vale a maior. */
  n: number;
  lugares: string;
  partes: Record<string, Dados>;
}

// ------------------------------------------------------------------ leitura com conferência

export function num(d: unknown, padrao: number, min = -Infinity, max = Infinity): number {
  return typeof d === 'number' && Number.isFinite(d) ? Math.min(max, Math.max(min, d)) : padrao;
}
export const inteiro = (d: unknown, padrao: number, min = -Infinity, max = Infinity) => Math.round(num(d, padrao, min, max));
export const lista = (d: unknown): unknown[] => (Array.isArray(d) ? d : []);
export const dados = (d: unknown): Dados => (d && typeof d === 'object' && !Array.isArray(d) ? (d as Dados) : {});

function confere(d: unknown): JogoSalvo | null {
  const j = dados(d);
  if (j.v !== 1 || typeof j.n !== 'number' || !Number.isFinite(j.n) || !j.partes || typeof j.partes !== 'object') return null;
  return { v: 1, n: j.n, lugares: String(j.lugares), partes: j.partes as Record<string, Dados> };
}

const maisNovo = (a: JogoSalvo | null, b: JogoSalvo | null) => (a && b ? (b.n > a.n ? b : a) : (a ?? b));

// ------------------------------------------------------------------ foto do jogo

interface Registro {
  parte: Parte;
  /** Não pode se perder (dinheiro, emprego...): mudou, vai logo para a internet. */
  importante: boolean;
  /** É um lugar do mapa: se o mapa mudou desde que salvou, volta para o lugar do começo. */
  lugar: boolean;
}

export class Salvo {
  private partes = new Map<string, Registro>();
  private n = 0;
  private inicio: JogoSalvo | null = null;
  private readonly lugares: string;
  /** O jogo que está valendo veio de qual foto (0 = começou do zero). */
  carregado = 0;
  /** O mapa mudou desde que salvou: o jogador e os veículos voltaram para o lugar do começo. */
  mudouDeLugar = false;

  constructor(assinaturaDoMapa: string) {
    this.lugares = `${LUGARES}-${assinaturaDoMapa}`;
  }

  /** Registra uma parte. Na volta elas são chamadas nesta ordem. */
  parte(nome: string, parte: Parte, tipo: { importante?: boolean; lugar?: boolean } = {}): void {
    this.partes.set(nome, { parte, importante: !!tipo.importante, lugar: !!tipo.lugar });
  }

  foto(): JogoSalvo {
    const partes: Record<string, Dados> = {};
    for (const [nome, r] of this.partes) partes[nome] = r.parte.guarda();
    return JSON.parse(JSON.stringify({ v: 1, n: ++this.n, lugares: this.lugares, partes })) as JogoSalvo;
  }

  /** O que não pode se perder, num texto só (para saber se mudou). */
  importante(j: JogoSalvo): string {
    return JSON.stringify([...this.partes].filter(([, r]) => r.importante).map(([nome]) => j.partes[nome]));
  }

  /** Guarda o estado de um jogo novo, para "começar de novo" sem recarregar a página. */
  marcaInicio(): void {
    this.inicio = this.foto();
    this.n = 0;
  }

  aplica(j: JogoSalvo): void {
    this.mudouDeLugar = j.lugares !== this.lugares;
    for (const [nome, r] of this.partes) {
      const de = this.mudouDeLugar && r.lugar && this.inicio ? this.inicio : j;
      try {
        r.parte.volta(dados(de.partes[nome]));
      } catch (err) {
        console.warn(`não deu para voltar a parte "${nome}" do jogo salvo:`, err);
      }
    }
    this.depoisDe(j.n);
    this.carregado = j.n;
  }

  /** As próximas fotos valem mais que a de número `n`. */
  depoisDe(n: number): void {
    this.n = Math.max(this.n, n);
  }

  recomeca(): void {
    if (this.inicio) this.aplica(this.inicio);
  }
}

// ------------------------------------------------------------------ onde guarda

interface Documento {
  get(): Promise<{ exists: boolean; data(): unknown; metadata?: { fromCache?: boolean } }>;
  set(d: object): Promise<unknown>;
}
/** O pouco que o jogo usa da página do Claude (fora dela, `window.claude` não existe). */
interface NaPagina {
  use?(nome: string): Promise<unknown>;
  hot?: { data?: unknown; snapshot?(fn: () => unknown): void; ready?(fn: (d: unknown) => void): void };
}
const pagina = () => (window as unknown as { claude?: NaPagina }).claude;
const espera = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const codigo = (err: unknown) => String((err as { code?: unknown })?.code ?? '');
/** Erro que não passa tentando de novo (a pessoa não deu permissão, a página perdeu o acesso). */
const semVolta = (err: unknown) => /revoked|not_granted|denied|capability/.test(codigo(err));

export class Cofre {
  private doc: Documento | null = null;
  /** Só escreve na internet depois que a primeira leitura respondeu (senão apagaria um jogo de outro aparelho). */
  private leu = false;
  private parou = false;
  private gravando = false;
  private fila: JogoSalvo | null = null;
  private falhas = 0;
  /** Avisado quando o jogo da internet só responde depois que o jogo já abriu. */
  onChegou: ((j: JogoSalvo) => void) | null = null;

  /**
   * Procura o jogo salvo no aparelho, na troca de versão da página e na internet. Espera a internet
   * alguns segundos (menos, se já achou no aparelho); se ela demorar mais, avisa por `onChegou`.
   */
  async procura(): Promise<JogoSalvo | null> {
    const nuvem = this.daInternet().catch(() => null);
    const aqui = maisNovo(this.doAparelho(), confere(await this.daTroca()));
    const r = await Promise.race([nuvem, espera(aqui ? 4000 : 8000).then(() => undefined)]);
    if (r === undefined) void nuvem.then((j) => j && this.onChegou?.(j));
    return maisNovo(aqui, r ?? null);
  }

  /** Se a página for trocada por uma versão nova com o jogo aberto, ele continua de onde estava. */
  naTroca(foto: () => JogoSalvo | null): void {
    pagina()?.hot?.snapshot?.(foto);
  }

  guarda(j: JogoSalvo, internet: boolean): void {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(j));
    } catch {
      /* o navegador não deixou guardar no aparelho: fica só a cópia da internet */
    }
    if (!internet) return;
    this.fila = j;
    void this.envia();
  }

  private doAparelho(): JogoSalvo | null {
    try {
      return confere(JSON.parse(localStorage.getItem(CHAVE) ?? 'null'));
    } catch {
      return null;
    }
  }

  private daTroca(): Promise<unknown> {
    const hot = pagina()?.hot;
    if (!hot?.ready) return Promise.resolve(hot?.data ?? null);
    return Promise.race([new Promise<unknown>((r) => hot.ready!(r)), espera(2000).then(() => null)]);
  }

  private async daInternet(): Promise<JogoSalvo | null> {
    const p = pagina();
    if (!p?.use) return null;
    const [db, user] = await Promise.all([p.use('db') as Promise<{ doc(c: string): Documento } | null>, p.use('user') as Promise<{ id(): Promise<string | null> } | null>]);
    const id = db && user ? await user.id() : null;
    if (!db || !id) return null;
    // (este caminho só a própria pessoa lê e escreve)
    this.doc = db.doc(`data/users/${id}/jogo`);
    for (let i = 0; i < 8; i++) {
      try {
        const s = await this.doc.get();
        // resposta da memória do navegador não vale: pode estar velha, ou dizer "não tem" sem ter perguntado
        if (!s.metadata?.fromCache) {
          const la = s.exists ? confere(s.data()) : null;
          // (o que esperava na fila é de antes de saber do jogo de lá: não pode apagar aquele)
          if (la) this.fila = null;
          this.leu = true;
          void this.envia();
          return la;
        }
      } catch (err) {
        if (semVolta(err)) {
          this.parou = true;
          return null;
        }
      }
      await espera(4000 * (i + 1));
    }
    return null;
  }

  /** Uma gravação de cada vez; se chegou outra no meio, vai só a mais nova. */
  private async envia(): Promise<void> {
    if (!this.doc || !this.leu || this.parou || this.gravando || !this.fila) return;
    const j = this.fila;
    this.fila = null;
    this.gravando = true;
    let pausa = 0;
    try {
      await this.doc.set(j);
      this.falhas = 0;
    } catch (err) {
      this.falhas++;
      if (semVolta(err) || this.falhas > 10) this.parou = true;
      this.fila ??= j;
      pausa = codigo(err) === 'resource_exhausted' ? 120_000 : 10_000 * this.falhas;
    }
    if (pausa) await espera(pausa);
    this.gravando = false;
    void this.envia();
  }
}
