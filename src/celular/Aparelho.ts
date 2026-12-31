import { segura } from '../ui/Trabalho';
import { Calango } from './calango';
import { PRECO, reais, type Celular, type Contato, type Escolhas, type Ligacao, type Mensagem } from './Celular';
import { corta, escreve, mede, quebra } from './fonte';
import { TOQUES } from './toques';

/** Pontos do visor. */
const [W, H] = [128, 112];
const LINHA = 11;
/** Quantas linhas de lista (e de texto) cabem entre o título e os dois comandos de baixo. */
const CABE = 7;
const TINTA = '#16240c';

type Tecla = 'cima' | 'baixo' | 'esq' | 'dir' | 'ok' | 'volta' | 'liga' | 'desliga' | `n${string}`;
interface Item {
  texto: string;
  /** No canto direito. */
  mais?: string;
  novo?: boolean;
  faz: () => void;
}
interface Tela {
  titulo: string;
  itens?: Item[];
  texto?: string;
  i: number;
  ok?: string;
  volta?: string;
  aoOk?: () => void;
  aoVoltar?: () => void;
  /** Desenha tudo por conta própria (descanso, joguinho, chamada). */
  pinta?: (g: CanvasRenderingContext2D) => void;
  tecla?: (t: Tecla) => boolean;
}

const AJUDA = [
  'Bem-vindo! Setas escolhem, o botão da esquerda confirma e o da direita volta. Dá para tocar na tela também.',
  `Ligar custa ${reais(PRECO.ligacao)} e responder mensagem ${reais(PRECO.mensagem)}. Receber é de graça.`,
  'Crédito: cartão de R$ 5, 10 ou 20 na bodega do Seu Zé e na lotérica. Entra sozinho no aparelho.',
  'A bateria dura uns dois dias. O carregador fica no criado-mudo do quarto. Com a luz cortada, não carrega.',
  'Ligue para os amigos: eles chamam para sair, quebram galho e dão desconto. Quem some, esfria a amizade.',
];
const TECLADO: [string, string][] = [['1', ''], ['2', 'abc'], ['3', 'def'], ['4', 'ghi'], ['5', 'jkl'], ['6', 'mno'], ['7', 'pqrs'], ['8', 'tuv'], ['9', 'wxyz'], ['*', ''], ['0', ''], ['#', '']];
const DO_TECLADO: Record<string, Tecla> = { ArrowUp: 'cima', ArrowDown: 'baixo', ArrowLeft: 'esq', ArrowRight: 'dir', KeyW: 'cima', KeyS: 'baixo', KeyA: 'esq', KeyD: 'dir', Enter: 'ok', Space: 'ok', KeyE: 'ok', Backspace: 'volta', KeyR: 'volta' };

/** O celular na tela: aparelho de 2004 com antena, visor verde de pontinhos, teclas, agenda, mensagens e joguinho. */
export class Aparelho {
  isOpen = false;
  /** Em ligação: o personagem põe o aparelho no ouvido. */
  falando = false;
  aoFechar: (() => void) | null = null;
  private root = document.createElement('div');
  private g: CanvasRenderingContext2D;
  private pilha: Tela[] = [];
  private jogo: Calango | null = null;
  private relogio = 0;
  private toque: { x: number; y: number } | null = null;

  constructor(private c: Celular) {
    this.root.className = 'panel cel hidden';
    const b = (t: string, classe: string, nome: string, dentro = '') => `<button data-t="${t}" class="${classe}" aria-label="${nome}">${dentro}</button>`;
    this.root.innerHTML = `<div class="cel-corpo"><i class="cel-antena"></i><div class="cel-frente">
      <div class="cel-topo"><i></i><b>acauã</b></div>
      <div class="cel-vidro"><canvas width="${W}" height="${H}"></canvas></div>
      <div class="cel-teclas"><div class="cel-nav">
        ${b('ok', 'cel-soft', 'Confirmar', '<i></i>')}${b('cima', 'cel-seta c', 'Para cima', '▲')}${b('volta', 'cel-soft', 'Voltar', '<i></i>')}
        ${b('liga', 'cel-liga', 'Ligar', '✆')}<div class="cel-meio">${b('esq', 'cel-seta', 'Para a esquerda', '◀')}${b('baixo', 'cel-seta', 'Para baixo', '▼')}${b('dir', 'cel-seta', 'Para a direita', '▶')}</div>${b('desliga', 'cel-desliga', 'Guardar o celular', '✆')}
      </div><div class="cel-num">${TECLADO.map(([n, l]) => b(`n${n}`, '', `Tecla ${n}`, `${n}<small>${l}</small>`)).join('')}</div></div>
    </div></div>`;
    document.body.appendChild(this.root);
    segura(this.root);
    this.g = this.root.querySelector('canvas')!.getContext('2d')!;
    for (const q of this.root.querySelectorAll<HTMLButtonElement>('[data-t]')) q.addEventListener('click', () => this.tecla(q.dataset.t as Tecla));
    this.root.addEventListener('click', (e) => e.target === this.root && this.close());
    // o visor: tocar numa linha escolhe; no joguinho, arrastar vira o calango
    const tela = this.root.querySelector('canvas')!;
    const ponto = (e: PointerEvent) => { const r = tela.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }; };
    tela.addEventListener('pointerdown', (e) => (this.toque = ponto(e)));
    tela.addEventListener('pointermove', (e) => {
      if (!this.toque || !this.jogo) return;
      const p = ponto(e);
      const [dx, dy] = [p.x - this.toque.x, p.y - this.toque.y];
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 9) return;
      this.tecla(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'dir' : 'esq') : dy > 0 ? 'baixo' : 'cima');
      this.toque = p;
    });
    tela.addEventListener('pointerup', (e) => {
      const de = this.toque;
      this.toque = null;
      if (de) this.toca(ponto(e));
    });
    window.addEventListener('keydown', (e) => {
      if (!this.isOpen || e.repeat && !this.agora?.itens) return;
      const t = DO_TECLADO[e.code] ?? (/^(Digit|Numpad)\d$/.test(e.code) ? (`n${e.code.slice(-1)}` as Tecla) : null);
      if (!t) return;
      e.preventDefault();
      // (o botão com o foco não pode apertar junto com o Enter)
      (document.activeElement as HTMLElement | null)?.blur?.();
      this.tecla(t);
    });
  }

  private get agora(): Tela | undefined {
    return this.pilha[this.pilha.length - 1];
  }

  // ------------------------------------------------------------ abrir e fechar

  abre(): void {
    if (this.isOpen) return;
    this.isOpen = true;
    this.pilha = [this.descanso()];
    this.root.classList.remove('hidden');
    if (this.c.chamada) this.tocando();
    else if (!this.c.viuAjuda) this.ajuda(0);
    else if (this.c.novas) this.mensagens();
    this.pinta();
  }
  close(): void {
    if (!this.isOpen) return;
    this.isOpen = this.falando = false;
    this.root.classList.add('hidden');
    this.acabaJogo();
    if (this.c.chamada) this.c.recusa();
    this.pilha = [];
    this.aoFechar?.();
  }
  private poe(t: Omit<Tela, 'i'>, noLugar = false): void {
    if (noLugar) this.pilha.pop();
    this.pilha.push({ ...t, i: 0 });
    this.pinta();
  }
  private volta(): void {
    const t = this.agora;
    if (t?.aoVoltar) return t.aoVoltar();
    this.pilha.pop();
    if (!this.pilha.length) return this.close();
    this.pinta();
  }
  private aoDescanso(): void {
    this.pilha.length = 1;
    this.falando = false;
    this.pinta();
  }

  // ------------------------------------------------------------ teclas

  tecla(t: Tecla): void {
    const q = this.agora;
    if (!q || !this.isOpen) return;
    const n = t.startsWith('n') ? { 2: 'cima', 4: 'esq', 6: 'dir', 8: 'baixo', 5: 'ok' }[t.slice(1)] : undefined;
    if (n) t = n as Tecla;
    if (!this.jogo) this.c.m.som('tecla');
    if (t === 'desliga') return this.falando || this.pilha.length > 1 ? (this.falando ? this.desligou() : this.aoDescanso()) : this.close();
    if (q.tecla?.(t)) return this.pinta();
    if (t === 'volta') return this.volta();
    if (t === 'ok' || t === 'liga' || (t === 'dir' && q.itens)) {
      if (q.itens) q.itens[q.i]?.faz();
      else if (q.aoOk) q.aoOk();
      return this.pinta();
    }
    if (t === 'cima' || t === 'baixo') {
      const max = q.itens ? q.itens.length - 1 : q.texto ? Math.max(0, quebra(q.texto, W - 6).length - CABE) : 0;
      const p = q.i + (t === 'baixo' ? 1 : -1);
      q.i = q.itens ? (p + max + 1) % (max + 1) : Math.max(0, Math.min(max, p));
      if (!Number.isFinite(q.i)) q.i = 0;
    }
    this.pinta();
  }
  private toca(p: { x: number; y: number }): void {
    const q = this.agora;
    if (!q || (this.jogo && !this.jogo.acabou)) return;
    if (p.y > H - 14) return this.tecla(p.x < W / 2 ? 'ok' : 'volta');
    if (!q.itens) return q.texto && quebra(q.texto, W - 6).length > CABE ? this.tecla(p.y > H / 2 ? 'baixo' : 'cima') : this.tecla('ok');
    const k = Math.floor((p.y - 14) / LINHA) + this.rola(q);
    if (k < 0 || k >= q.itens.length) return;
    q.i = k;
    this.tecla('ok');
  }

  // ------------------------------------------------------------ as telas

  private descanso(): Tela {
    return {
      titulo: '', i: 0, volta: 'Agenda', ok: 'Menu', aoOk: () => this.menu(), aoVoltar: () => this.agenda(),
      tecla: (t) => (t === 'cima' || t === 'baixo' ? (this.agenda(), true) : t === 'liga' ? (this.agenda(), true) : false),
      pinta: (g) => {
        const { clock } = this.c.m;
        this.barras(g);
        const h = clock.timeText();
        escreve(g, h, (W - mede(h) * 3) / 2 + 1, 22, 3);
        const d = clock.dateText();
        escreve(g, d, (W - mede(d)) / 2, 51);
        const op = 'ALÔ VERDE';
        escreve(g, op, (W - mede(op)) / 2, 64);
        const n = this.c.novas;
        if (n) this.faixa(g, 80, n > 1 ? `${n} mensagens novas` : '1 mensagem nova');
      },
    };
  }
  private menu(): void {
    const { c } = this;
    this.poe({
      titulo: 'Menu', ok: 'Abrir', volta: 'Voltar',
      itens: [
        { texto: 'Mensagens', mais: c.novas ? `${c.novas} nova${c.novas > 1 ? 's' : ''}` : '', faz: () => this.mensagens() },
        { texto: 'Agenda', faz: () => this.agenda() },
        { texto: 'Calango Comilão', faz: () => this.calango() },
        { texto: 'Toques', mais: '', faz: () => this.toques() },
        { texto: 'Crédito', mais: reais(c.credito), faz: () => this.poe({ titulo: 'Crédito', ok: '', volta: 'Voltar', texto: `Você tem ${reais(c.credito)}. Dá para ${Math.floor(c.credito / PRECO.ligacao)} ligações ou ${Math.floor(c.credito / PRECO.mensagem)} mensagens. Compre cartão na bodega do Seu Zé ou na lotérica.` }) },
        { texto: 'Bateria', mais: `${Math.ceil(c.carga)}%`, faz: () => this.poe({ titulo: 'Bateria', ok: '', volta: 'Voltar', texto: `Carga: ${Math.ceil(c.carga)}%. O carregador fica no criado-mudo do seu quarto.` }) },
        { texto: 'Ajuda', faz: () => this.ajuda(0) },
      ],
    });
  }
  private ajuda(k: number): void {
    const fim = () => {
      this.c.viuAjuda = true;
      this.pilha.pop();
      this.pinta();
    };
    this.poe({ titulo: `Ajuda ${k + 1} de ${AJUDA.length}`, texto: AJUDA[k], ok: k < AJUDA.length - 1 ? 'Segue' : 'Entendi', volta: 'Pular', aoVoltar: fim, aoOk: () => (k < AJUDA.length - 1 ? this.ajuda(k + 1) : fim()) }, k > 0);
  }
  private toques(): void {
    this.poe({
      titulo: 'Toques', ok: 'Usar', volta: 'Voltar',
      itens: TOQUES.map((q, k) => ({ texto: q.nome, mais: k === this.c.toque ? 'usando' : '', faz: () => {
        this.c.toque = k;
        this.c.m.toca(k);
        const i = this.agora!.i;
        this.pilha.pop();
        this.toques();
        this.agora!.i = i;
      } })),
    });
  }

  private mensagens(): void {
    const l = this.c.mensagens;
    this.poe({ titulo: 'Mensagens', ok: l.length ? 'Ler' : '', volta: 'Voltar', ...(l.length ? { itens: l.map((m) => ({ texto: m.nome, novo: !m.lida, mais: this.c.m.clock.dateOf(Math.floor(m.em / 1440)), faz: () => this.le(m) })) } : { texto: 'Nenhuma mensagem.' }) });
  }
  private le(m: Mensagem): void {
    m.lida = true;
    const min = Math.floor(m.em % 1440);
    const r = m.pede && !m.resposta ? this.c.respostas(m) : [];
    const { c } = this;
    const quem = c.contatos().find((q) => q.id === m.de);
    const depois = m.resposta === '-' ? ' (Já passou da hora.)' : m.resposta ? ` (Você: "${m.resposta}")` : '';
    this.poe({
      titulo: `${m.nome} ${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`, texto: `${m.texto}${depois}`, ok: r.length ? 'Responder' : quem ? 'Ligar' : '', volta: 'Voltar',
      aoVoltar: () => {
        this.pilha.pop();
        // (a lista é refeita: a mensagem já não é nova)
        const lista = this.pilha.pop();
        this.mensagens();
        if (lista && this.agora) this.agora.i = Math.min(lista.i, Math.max(0, c.mensagens.length - 1));
        this.pinta();
      },
      aoOk: () => {
        if (!r.length) return void (quem && this.liga(quem));
        this.poe({ titulo: `Resposta: ${reais(PRECO.mensagem)}`, ok: 'Enviar', volta: 'Voltar', itens: r.map((e) => ({ texto: e.nome, faz: () => {
          if (!c.gasta(PRECO.mensagem)) return this.semCredito();
          m.resposta = e.nome;
          c.usa(0.5);
          const volta = e.faz();
          this.pilha.pop();
          this.pilha.pop();
          this.poe({ titulo: 'Mensagem enviada', texto: typeof volta === 'string' ? `${m.nome}: "${volta}"` : 'Resposta enviada.', ok: 'Certo', volta: 'Voltar', aoOk: () => this.volta() });
        } })) });
      },
    });
  }
  private semCredito(): void {
    this.c.m.som('erro');
    this.poe({ titulo: 'Sem crédito', texto: `Você tem ${reais(this.c.credito)}. Compre um cartão na bodega do Seu Zé ou na lotérica, a partir de R$ 5,00.`, ok: 'Certo', volta: 'Voltar', aoOk: () => this.volta() });
  }

  // ------------------------------------------------------------ ligar

  private agenda(): void {
    const l = this.c.contatos();
    this.poe({ titulo: 'Agenda', ok: 'Ligar', volta: 'Voltar', itens: l.map((q) => ({ texto: q.nome, faz: () => this.liga(q) })) });
  }
  private liga(q: Contato): void {
    const { c } = this;
    if (c.credito < PRECO.ligacao) return this.semCredito();
    this.falando = true;
    c.m.som('liga');
    let t = 0;
    const de = this.relogio;
    this.poe({
      titulo: '', ok: '', volta: 'Desligar', aoVoltar: () => this.desligou(),
      pinta: (g) => {
        t = this.relogio - de;
        this.chamando(g, 'Chamando...', q.nome);
        if (t < 1.6) return;
        const nao = q.naoAtende?.() ?? '';
        if (nao) return void ((this.falando = false), this.poe({ titulo: q.nome, texto: nao, ok: 'Certo', volta: 'Voltar', aoOk: () => this.volta() }, true));
        c.gasta(PRECO.ligacao);
        c.usa(1.5);
        this.pilha.pop();
        this.conversa(q.nome, q.liga());
      },
    });
  }
  /** Alguém está ligando agora. */
  private tocando(): void {
    const q = this.c.chamada!;
    this.poe({
      titulo: '', ok: 'Atender', volta: 'Recusar', aoVoltar: () => (this.c.recusa(), this.aoDescanso()),
      aoOk: () => {
        const l = this.c.atende();
        this.pilha.pop();
        if (l) (this.falando = true), this.conversa(l.nome, l.ligacao);
      },
      pinta: (g) => {
        if (!this.c.chamada) return void this.poe({ titulo: 'Chamada perdida', texto: `${q.nome} ligou e ninguém atendeu.`, ok: 'Certo', volta: 'Voltar', aoOk: () => this.volta() }, true);
        this.chamando(g, 'Ligando para você', q.nome);
      },
    });
  }
  private conversa(nome: string, l: Ligacao): void {
    const falas = [...l.falas];
    const anda = (primeira: boolean) => {
      const f = falas.shift();
      if (f === undefined) return l.opcoes?.length ? this.pergunta(nome, l.opcoes) : this.desligou();
      const acaba = !falas.length && !l.opcoes?.length;
      this.poe({ titulo: nome, texto: f, ok: acaba ? 'Desligar' : 'Segue', volta: acaba ? '' : 'Desligar', aoVoltar: () => this.desligou(), aoOk: () => anda(false) }, !primeira);
    };
    anda(true);
  }
  private pergunta(nome: string, op: Escolhas[]): void {
    this.poe({ titulo: nome, ok: 'Dizer', volta: 'Desligar', aoVoltar: () => this.desligou(), itens: op.map((e) => ({ texto: e.nome, faz: () => {
      const r = e.faz();
      this.pilha.pop();
      if (r && typeof r === 'object') return this.conversa(nome, r);
      this.conversa(nome, { falas: [r || 'Falou!'] });
    } })) }, true);
  }
  private desligou(): void {
    this.falando = false;
    while (this.pilha.length > 1 && this.agora?.titulo !== 'Agenda') this.pilha.pop();
    this.c.m.som('tecla');
    this.c.m.aviso(`Ligação encerrada. Crédito: ${reais(this.c.credito)}.`, 3);
    this.pinta();
  }
  private chamando(g: CanvasRenderingContext2D, oque: string, nome: string): void {
    this.barras(g);
    escreve(g, oque, (W - mede(oque)) / 2, 22);
    const k = mede(nome) * 2 < W - 6 ? 2 : 1;
    escreve(g, nome, (W - mede(nome) * k) / 2, 38, k);
    // um telefone com as ondinhas
    const p = Math.floor(this.relogio * 3) % 4;
    g.fillRect(58, 70, 12, 20);
    g.fillRect(67, 64, 3, 7);
    g.clearRect(60, 73, 8, 6);
    g.clearRect(60, 82, 8, 1);
    g.clearRect(60, 85, 8, 1);
    for (let i = 0; i < p; i++) for (const s of [-1, 1]) g.fillRect(64 + s * (12 + i * 6) - 1, 74 - i * 2, 2, 9 + i * 4);
  }

  // ------------------------------------------------------------ o joguinho

  private calango(): void {
    const { c } = this;
    const comeca = () => (this.jogo = new Calango((s) => c.m.som(s)));
    let como = true;
    this.jogo = null;
    this.poe({
      titulo: 'Calango Comilão', ok: 'Jogar', volta: 'Sair', aoVoltar: () => (this.acabaJogo(), this.pilha.pop(), this.pinta()),
      aoOk: () => {
        if (this.jogo && !this.jogo.acabou) return;
        como = false;
        comeca();
      },
      tecla: (t) => {
        const d = { cima: [0, -1], baixo: [0, 1], esq: [-1, 0], dir: [1, 0] }[t as string];
        if (!d || !this.jogo || this.jogo.acabou) return false;
        this.jogo.vira(d[0], d[1]);
        return true;
      },
      pinta: (g) => {
        const j = this.jogo;
        if (como || !j) {
          const n = 'Calango Comilão';
          escreve(g, n, (W - mede(n)) / 2, 3);
          quebra('Coma as formigas: cada uma deixa o rabo maior. O grilo vale mais e foge. Não bata na cerca nem no rabo!', W - 10).forEach((l, i) => escreve(g, l, 5, 18 + i * 11));
          escreve(g, `Recorde: ${c.recorde}`, 5, 88);
          return;
        }
        j.desenha(g, c.recorde);
        if (!j.acabou) return;
        c.recorde = Math.max(c.recorde, j.pontos);
        g.clearRect(16, 34, 96, 44);
        g.fillRect(16, 34, 96, 1); g.fillRect(16, 77, 96, 1); g.fillRect(16, 34, 1, 44); g.fillRect(111, 34, 1, 44);
        for (const [t, y] of [['Fim de jogo', 39], [`${j.pontos} pontos`, 51], [j.pontos && j.pontos === c.recorde ? 'Novo recorde!' : 'OK: de novo', 63]] as const) escreve(g, t, (W - mede(t)) / 2, y);
      },
    });
  }
  private acabaJogo(): void {
    if (this.jogo) this.c.recorde = Math.max(this.c.recorde, this.jogo.pontos);
    this.jogo = null;
  }

  // ------------------------------------------------------------ desenhar

  /** Sinal e bateria, em cima. */
  private barras(g: CanvasRenderingContext2D): void {
    for (let i = 0; i < 4; i++) g.fillRect(3 + i * 4, 9 - i * 2, 3, 2 + i * 2);
    const k = Math.ceil(this.c.carga / 25);
    g.strokeStyle = TINTA;
    g.fillRect(107, 2, 18, 1); g.fillRect(107, 10, 18, 1); g.fillRect(107, 2, 1, 9); g.fillRect(124, 2, 1, 9); g.fillRect(105, 5, 2, 3);
    for (let i = 0; i < k; i++) g.fillRect(120 - i * 4, 4, 3, 5);
  }
  /** Linha acesa: o fundo escuro e a letra vazada. */
  private faixa(g: CanvasRenderingContext2D, y: number, t: string, mais = ''): void {
    g.fillRect(0, y - 1, W, LINHA);
    g.globalCompositeOperation = 'destination-out';
    escreve(g, t, 4, y - 1);
    if (mais) escreve(g, mais, W - 4 - mede(mais), y - 1);
    g.globalCompositeOperation = 'source-over';
  }
  private rola(q: Tela): number {
    return Math.max(0, Math.min((q.itens?.length ?? 0) - CABE, q.i - 3));
  }
  private pinta(): void {
    const { g } = this;
    const q = this.agora;
    if (!q || !this.isOpen) return;
    g.clearRect(0, 0, W, H);
    g.fillStyle = TINTA;
    if (q.pinta) q.pinta(g);
    // (a tela pode ter trocado enquanto se desenhava)
    if (this.agora !== q) return this.pinta();
    if (!q.pinta) {
      escreve(g, corta(q.titulo, W - 8), 4, 0);
      g.fillRect(0, 11, W, 1);
      if (q.itens) {
        const r = this.rola(q);
        q.itens.slice(r, r + CABE).forEach((it, k) => {
          const y = 15 + k * LINHA;
          const mais = it.mais ?? '';
          const t = corta(`${it.novo ? '* ' : ''}${it.texto}`, W - 10 - (mais ? mede(mais) + 4 : 0));
          if (k + r === q.i) return this.faixa(g, y, t, mais);
          escreve(g, t, 4, y - 1);
          if (mais) escreve(g, mais, W - 4 - mede(mais), y - 1);
        });
        if (q.itens.length > CABE) g.fillRect(W - 1, 14 + ((CABE * LINHA - 12) * q.i) / (q.itens.length - 1), 1, 12);
      } else if (q.texto) {
        const l = quebra(q.texto, W - 6);
        l.slice(q.i, q.i + CABE).forEach((t, k) => escreve(g, t, 3, 14 + k * LINHA));
        if (l.length > CABE + q.i) for (let i = 0; i < 4; i++) g.fillRect(W / 2 - 3 + i, H - 9 + i, 7 - i * 2, 1);
      }
    }
    if (this.jogo && !this.jogo.acabou) return;
    g.clearRect(0, H - 13, W, 13);
    g.fillRect(0, H - 13, W, 1);
    if (q.ok) escreve(g, q.ok, 3, H - 12);
    if (q.volta) escreve(g, q.volta, W - 3 - mede(q.volta), H - 12);
  }

  /** `dt` em segundos de verdade (o mundo está parado, o aparelho não). */
  update(dt: number): void {
    if (!this.isOpen) return;
    this.relogio += dt;
    if (!this.c.naMao) return this.close();
    if (this.jogo) {
      this.jogo.update(Math.min(dt, 0.1));
      if (!this.jogo.acabou) this.c.usa(dt * 0.05);
    }
    if (this.agora?.pinta) this.pinta();
  }
  /** Para os testes: o que está escrito na tela de agora. */
  get lendo(): { titulo: string; texto?: string; itens?: string[]; i: number; jogo: Calango | null } | null {
    const q = this.agora;
    return q ? { titulo: q.titulo, texto: q.texto, itens: q.itens?.map((k) => k.texto), i: q.i, jogo: this.jogo } : null;
  }
}
