import { segura } from './Trabalho';

export interface BotaoDoJogo {
  id: string;
  nome: string;
  teclas: string[];
  /** Como a tecla aparece escrita. */
  letra: string;
  /** O principal fica maior. */
  grande?: boolean;
}

/** A tela por cima do jogo: placar, tempo, recado, régua de acertar o ponto e os botões. */
export class TelaDoEsporte {
  aberta = false;
  private root = document.createElement('div');
  private botoes: BotaoDoJogo[] = [];
  private aperta = new Set<string>();
  private desce = new Set<string>();
  private sobe = new Set<string>();
  private escrito: Record<string, string> = {};
  private gritoT = 0;
  onSair: (() => void) | null = null;

  constructor(readonly touch: boolean) {
    this.root.className = 'esporte hidden';
    document.body.appendChild(this.root);
    segura(this.root);
    addEventListener('keydown', (e) => {
      if (!this.aberta) return;
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        return this.onSair?.();
      }
      const b = this.botoes.find((q) => q.teclas.includes(e.code));
      if (!b) return;
      e.preventDefault();
      if (!e.repeat) this.toca(b.id, true);
    }, true);
    addEventListener('keyup', (e) => {
      const b = this.aberta && this.botoes.find((q) => q.teclas.includes(e.code));
      if (b) this.toca(b.id, false);
    }, true);
    addEventListener('blur', () => { for (const id of [...this.aperta]) this.toca(id, false); });
  }

  abre(o: { modo: string; times: [string, string] | null; cores?: [string, string]; botoes: BotaoDoJogo[]; sair: () => void; solta?: boolean }): void {
    this.aberta = true;
    this.onSair = o.sair;
    this.botoes = o.botoes;
    this.escrito = {};
    this.aceso = null;
    this.aperta.clear();
    this.limpa();
    this.root.className = `esporte jogo-${o.modo}`;
    this.root.innerHTML = `<div class="esp-topo"><div class="esp-placar"${o.times ? '' : ' hidden'}><span class="casa"></span><b data-q="a">0</b><i>×</i><b data-q="b">0</b><span class="fora"></span></div><em data-q="tempo"></em></div>
      <button class="esp-sair" aria-label="Parar">Parar${this.touch ? '' : ' <kbd>Esc</kbd>'}</button>
      <p class="esp-dica" data-q="dica"></p><div class="esp-grito"></div>
      <div class="esp-barras"></div>
      <div class="esp-regua"><span data-q="regua"></span><div><u></u><u></u><s></s></div></div>
      <div class="esp-botoes"></div>`;
    if (o.times) {
      this.root.querySelector('.casa')!.textContent = o.times[0];
      this.root.querySelector('.fora')!.textContent = o.times[1];
      o.cores?.forEach((cor, i) => {
        const q = this.root.querySelector<HTMLElement>(i ? '.fora' : '.casa')!;
        q.style.background = cor;
        q.style.color = cor === '#f2c12e' ? '#1d2a4a' : '#fff';
      });
    }
    this.root.querySelector('.esp-sair')!.addEventListener('click', () => this.onSair?.());
    this.root.querySelector('.esp-botoes')!.append(...o.botoes.map((b) => {
      const q = document.createElement('button');
      q.className = b.grande ? 'grande' : '';
      q.dataset.id = b.id;
      q.innerHTML = `<span></span>${this.touch ? '' : `<kbd>${b.letra}</kbd>`}`;
      q.querySelector('span')!.textContent = b.nome;
      q.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        q.setPointerCapture(e.pointerId);
        this.toca(b.id, true);
      });
      for (const ev of ['pointerup', 'pointercancel'] as const) q.addEventListener(ev, () => this.toca(b.id, false));
      return q;
    }));
    this.regua(null);
    // (`solta`: por cima do jogo de sempre, com os botões dele)
    if (!o.solta) document.body.classList.add('no-jogo');
  }
  fecha(): void {
    this.aberta = false;
    this.onSair = null;
    this.root.className = 'esporte hidden';
    document.body.classList.remove('no-jogo');
  }

  /** Aperta ou solta um botão (dedo, mouse, tecla ou teste). */
  toca(id: string, desce: boolean): void {
    if (desce) {
      if (!this.aperta.has(id)) this.desce.add(id);
      this.aperta.add(id);
    } else if (this.aperta.delete(id)) this.sobe.add(id);
    this.root.querySelector(`[data-id="${id}"]`)?.classList.toggle('down', desce);
  }
  apertou(id: string): boolean {
    return this.desce.has(id);
  }
  soltou(id: string): boolean {
    return this.sobe.has(id);
  }
  segurando(id: string): boolean {
    return this.aperta.has(id);
  }
  limpa(): void {
    this.desce.clear();
    this.sobe.clear();
  }

  private escreve(q: string, t: string): void {
    if (this.escrito[q] === t) return;
    this.escrito[q] = t;
    this.root.querySelector(`[data-q="${q}"]`)!.textContent = t;
  }
  placar(a: number | string, b: number | string): void {
    this.escreve('a', String(a));
    this.escreve('b', String(b));
  }
  tempo(t: string): void {
    this.escreve('tempo', t);
  }
  dica(t: string): void {
    this.escreve('dica', t);
  }
  /** Troca o nome de um botão e apaga os que não valem agora. */
  botao(id: string, nome: string, vale = true): void {
    const chave = `${nome}|${vale}`;
    if (this.escrito[`b-${id}`] === chave) return;
    this.escrito[`b-${id}`] = chave;
    const b = this.root.querySelector(`[data-id="${id}"]`);
    if (!b) return;
    b.querySelector('span')!.textContent = nome;
    b.classList.toggle('sem-nome', !nome);
    b.classList.toggle('apagado', !vale);
  }
  /** Faz um botão piscar: é a vez dele. */
  brilha(id: string | null): void {
    if (this.aceso === id) return;
    this.aceso = id;
    this.root.querySelectorAll<HTMLElement>('.esp-botoes button').forEach((b) => b.classList.toggle('vez', b.dataset.id === id));
  }
  private aceso: string | null = null;
  /** Palavra grande no meio da tela. */
  grita(t: string, cor = '#ffcf3a'): void {
    const g = this.root.querySelector<HTMLElement>('.esp-grito');
    if (!g) return;
    g.textContent = t;
    g.style.color = cor;
    g.classList.remove('show');
    void g.offsetWidth;
    g.classList.add('show');
    this.gritoT = 1.4;
  }
  /** Régua com o ponto que anda e uma ou duas faixas verdes (0 a 1). */
  regua(r: { nome: string; f: number; faixas: [number, number][] } | null): void {
    const q = this.root.querySelector<HTMLElement>('.esp-regua');
    if (!q) return;
    q.classList.toggle('some', !r);
    if (!r) return;
    this.escreve('regua', r.nome);
    const u = q.querySelectorAll('u');
    for (let i = 0; i < 2; i++) {
      const f = r.faixas[i];
      u[i].hidden = !f;
      if (f) (u[i].style.left = `${f[0] * 100}%`), (u[i].style.width = `${(f[1] - f[0]) * 100}%`);
    }
    q.querySelector<HTMLElement>('s')!.style.left = `${Math.min(1, Math.max(0, r.f)) * 100}%`;
  }
  barras(l: { nome: string; f: number; cor: string }[]): void {
    const q = this.root.querySelector('.esp-barras')!;
    if (q.children.length !== l.length) q.innerHTML = l.map(() => '<div><span></span><i><u></u></i></div>').join('');
    l.forEach((b, i) => {
      const d = q.children[i];
      const s = d.querySelector('span')!;
      if (s.textContent !== b.nome) s.textContent = b.nome;
      const u = d.querySelector<HTMLElement>('u')!;
      u.style.width = `${Math.max(0, b.f) * 100}%`;
      u.style.background = b.cor;
    });
  }
  update(dt: number): void {
    if (this.gritoT > 0 && (this.gritoT -= dt) <= 0) this.root.querySelector('.esp-grito')?.classList.remove('show');
  }
}
