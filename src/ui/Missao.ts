/** O que a missão pede agora. */
export interface EstadoDaMissao {
  titulo: string;
  /** O que fazer. */
  texto: string;
  /** Como se faz (explicação). */
  dica?: string;
  /** Barra embaixo (0 a 1), ou nulo. */
  barra?: number | null;
  /** Vermelho: está dando errado. */
  urgente?: boolean;
}

/** Faixa da missão no alto da tela: o nome, o que fazer agora e como se faz. */
export class PainelDaMissao {
  private root = document.createElement('div');
  private cartaz = document.createElement('div');
  private chave = '';
  private texto = '';

  constructor() {
    this.root.className = 'missao';
    this.root.innerHTML = '<small></small><b></b><p></p><div class="missao-barra"><i></i></div>';
    this.cartaz.className = 'missao-cartaz';
    this.cartaz.innerHTML = '<small>MISSÃO</small><b></b><span></span>';
    document.body.append(this.root, this.cartaz);
  }

  mostra(e: EstadoDaMissao | null): void {
    const barra = e?.barra == null ? -1 : Math.round(Math.max(0, Math.min(1, e.barra)) * 100);
    const chave = e ? [e.titulo, e.texto, e.dica, barra, e.urgente].join('|') : '';
    if (chave === this.chave) return;
    this.chave = chave;
    this.root.classList.toggle('show', !!e);
    document.body.classList.toggle('em-missao', !!e);
    if (!e) return void (this.texto = '');
    const q = <T extends HTMLElement>(s: string) => this.root.querySelector<T>(s)!;
    q('small').textContent = e.titulo.toUpperCase();
    q('b').textContent = e.texto;
    q('p').textContent = e.dica ?? '';
    q('.missao-barra').style.display = barra < 0 ? 'none' : '';
    q('i').style.width = `${barra}%`;
    this.root.classList.toggle('urgente', !!e.urgente);
    // (passo novo: a faixa pula para chamar o olho; número que muda não conta)
    const t = e.texto.replace(/\d+/g, '');
    if (t === this.texto) return;
    this.texto = t;
    this.root.classList.remove('novo');
    void this.root.offsetWidth;
    this.root.classList.add('novo');
  }

  /** O nome da missão, grande, por uns segundos. */
  abre(nome: string, resumo: string): void {
    this.cartaz.querySelector('b')!.textContent = nome;
    this.cartaz.querySelector('span')!.textContent = resumo;
    this.cartaz.classList.remove('show');
    void this.cartaz.offsetWidth;
    this.cartaz.classList.add('show');
  }
}
