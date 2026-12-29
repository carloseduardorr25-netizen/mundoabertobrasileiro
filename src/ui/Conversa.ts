import { segura } from './Trabalho';

export interface OpcaoDaConversa {
  diz: string;
  detalhe?: string;
}

/** A conversa em tela de cinema: o nome de quem fala, o texto que vai aparecendo e as respostas. */
export class TelaDaConversa {
  aberta = false;
  private root = document.createElement('div');
  private texto = '';
  private letras = 0;
  private avanca: (() => void) | null = null;
  private escolhe: ((i: number) => void) | null = null;
  private pula: (() => void) | null = null;
  private sai: (() => void) | null = null;
  /** Um toque que abriu a cena não pode já passar a primeira fala. */
  private desde = 0;

  constructor(private touch: boolean) {
    this.root.className = 'conversa hidden';
    this.root.innerHTML = `<div class="cv-faixa cima"></div><button class="cv-pular">Pular ▸▸</button><button class="cv-sair">Sair ✕</button><p class="cv-titulo"></p>
      <div class="cv-caixa"><b></b><p></p><span class="cv-segue">${touch ? 'toque para continuar' : 'E ou clique para continuar'}</span></div><div class="cv-opcoes"></div>`;
    document.body.appendChild(this.root);
    segura(this.root);
    this.root.addEventListener('click', () => this.toca());
    this.root.querySelector('.cv-pular')!.addEventListener('click', (e) => (e.stopPropagation(), this.pula?.()));
    this.root.querySelector('.cv-sair')!.addEventListener('click', (e) => (e.stopPropagation(), this.sair()));
    addEventListener('keydown', (e) => {
      if (!this.aberta || document.body.classList.contains('parado')) return;
      const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
      if (n && this.escolhe) this.responde(Number(n[1]) - 1);
      else if (['KeyE', 'Space', 'Enter'].includes(e.code)) !e.repeat && this.toca();
      else if (e.code === 'Escape') !e.repeat && this.sair();
      else return;
      e.preventDefault();
      e.stopImmediatePropagation();
    }, true);
  }

  /** `pula` vai direto para a próxima resposta; `sai` fecha a conversa agora, sem ver o resto. */
  abre(titulo: string, pula: () => void, sai: () => void): void {
    this.aberta = true;
    this.pula = pula;
    this.sai = sai;
    this.desde = performance.now();
    this.root.classList.remove('hidden');
    const t = this.root.querySelector<HTMLElement>('.cv-titulo')!;
    t.textContent = titulo;
    t.classList.remove('show');
    void t.offsetWidth;
    if (titulo) t.classList.add('show');
    this.limpa();
    document.body.classList.add('no-jogo', 'em-conversa');
  }
  private limpa(): void {
    this.avanca = this.escolhe = null;
    this.root.querySelector('.cv-opcoes')!.innerHTML = '';
    this.root.classList.remove('escolhendo');
  }
  fecha(): void {
    if (!this.aberta) return;
    this.aberta = false;
    this.limpa();
    this.pula = this.sai = null;
    this.root.classList.add('hidden');
    document.body.classList.remove('no-jogo', 'em-conversa');
  }

  fala(quem: string, cor: string, texto: string, avanca: () => void): void {
    this.limpa();
    this.texto = texto;
    this.letras = 0;
    this.avanca = avanca;
    const caixa = this.root.querySelector<HTMLElement>('.cv-caixa')!;
    caixa.classList.toggle('narra', !quem);
    const b = caixa.querySelector('b')!;
    b.textContent = quem;
    b.style.background = cor;
    this.escreve();
  }
  pergunta(opcoes: OpcaoDaConversa[], faz: (i: number) => void): void {
    this.avanca = null;
    this.letras = this.texto.length;
    this.escreve();
    this.escolhe = faz;
    this.root.classList.add('escolhendo');
    this.root.querySelector('.cv-opcoes')!.append(...opcoes.map((o, i) => {
      const q = document.createElement('button');
      q.innerHTML = `${this.touch ? '' : `<kbd>${i + 1}</kbd>`}<span></span>${o.detalhe ? '<small></small>' : ''}`;
      q.querySelector('span')!.textContent = o.diz;
      if (o.detalhe) q.querySelector('small')!.textContent = o.detalhe;
      q.addEventListener('click', (e) => (e.stopPropagation(), this.responde(i)));
      return q;
    }));
  }
  private responde(i: number): void {
    const f = this.escolhe;
    if (!f || i < 0 || i >= this.root.querySelectorAll('.cv-opcoes button').length || performance.now() - this.desde < 300) return;
    this.limpa();
    f(i);
  }
  /** (O mesmo toque que abriu a conversa não pode já fechar.) */
  private sair(): void {
    if (performance.now() - this.desde >= 300) this.sai?.();
  }
  /** Primeiro toque completa o texto; o segundo passa adiante. */
  toca(): void {
    if (!this.avanca || performance.now() - this.desde < 300) return;
    if (this.letras < this.texto.length) {
      this.letras = this.texto.length;
      return this.escreve();
    }
    const f = this.avanca;
    this.avanca = null;
    f();
  }
  get falando(): boolean {
    return this.letras < this.texto.length;
  }
  private escreve(): void {
    const p = this.root.querySelector('.cv-caixa p')!;
    const n = Math.floor(this.letras);
    // (o resto já ocupa o lugar dele: a caixa não cresce no meio da fala)
    p.innerHTML = '<span></span><i></i>';
    p.firstElementChild!.textContent = this.texto.slice(0, n);
    p.lastElementChild!.textContent = this.texto.slice(n);
    this.root.classList.toggle('completa', n >= this.texto.length);
  }
  update(dt: number): void {
    if (!this.aberta || !this.falando) return;
    this.letras = Math.min(this.texto.length, this.letras + dt * 48);
    this.escreve();
  }
}
