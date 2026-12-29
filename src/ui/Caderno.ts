import { segura } from './Trabalho';

export interface Anotacao {
  titulo: string;
  detalhe: string;
  /** Riscado e com o visto. */
  feito?: boolean;
  /** Ainda não dá (apagado). */
  trancado?: boolean;
  grave?: boolean;
  botao?: string;
  faz?: () => void;
}
export interface PaginaDoCaderno {
  nome: string;
  recado?: string;
  linhas: Anotacao[];
}

/** O caderninho: o que fazer agora, as missões, as contas e os veículos, uma página de cada vez. */
export class Caderno {
  isOpen = false;
  private root = document.createElement('div');
  private pagina = 0;
  private paginas: () => PaginaDoCaderno[] = () => [];
  private fechou: (() => void) | null = null;

  constructor() {
    this.root.className = 'panel caderno hidden';
    document.body.appendChild(this.root);
    segura(this.root);
  }

  abre(paginas: () => PaginaDoCaderno[], fechou: (() => void) | null = null): void {
    this.paginas = paginas;
    this.fechou = fechou;
    this.pagina = 0;
    this.isOpen = true;
    this.root.classList.remove('hidden');
    this.pinta();
  }
  close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.root.classList.add('hidden');
    const f = this.fechou;
    this.fechou = null;
    f?.();
  }

  private pinta(): void {
    const todas = this.paginas();
    const p = todas[this.pagina] ?? todas[0];
    this.root.innerHTML = `<div class="panel-box"><div class="panel-head"><div class="panel-title">MEU CADERNINHO</div><button class="panel-close" aria-label="Fechar">✕</button></div>
      <div class="cad-abas"></div><div class="cad-folha"><p class="cad-recado"></p><ul></ul></div></div>`;
    this.root.querySelector('.panel-close')!.addEventListener('click', () => this.close());
    this.root.querySelector('.cad-abas')!.append(...todas.map((q, i) => {
      const b = document.createElement('button');
      b.textContent = q.nome;
      b.setAttribute('aria-pressed', String(q === p));
      b.addEventListener('click', () => ((this.pagina = i), this.pinta()));
      return b;
    }));
    const recado = this.root.querySelector<HTMLElement>('.cad-recado')!;
    recado.textContent = p.recado ?? '';
    recado.hidden = !p.recado;
    this.root.querySelector('ul')!.append(...p.linhas.map((l) => {
      const li = document.createElement('li');
      li.className = [l.feito && 'feito', l.trancado && 'trancado', l.grave && 'grave'].filter(Boolean).join(' ');
      li.innerHTML = '<i></i><div><b></b><span></span></div>';
      li.querySelector('b')!.textContent = l.titulo;
      li.querySelector('span')!.textContent = l.detalhe;
      if (l.botao) {
        const b = document.createElement('button');
        b.textContent = l.botao;
        b.addEventListener('click', () => (this.close(), l.faz?.()));
        li.append(b);
      }
      return li;
    }));
  }
}
