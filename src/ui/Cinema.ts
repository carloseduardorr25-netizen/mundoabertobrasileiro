/** Faixas pretas, legenda e o botão de pular: a tela das cenas de cinema (o resto da tela some). */
export class Cinema {
  private root: HTMLElement;
  private legenda: HTMLElement;
  private dica: HTMLElement;
  private apagou = 0;
  aberto = false;
  onPula: (() => void) | null = null;

  constructor(touch: boolean) {
    this.root = document.createElement('div');
    this.root.className = 'cinema';
    this.root.innerHTML = `<i></i><i></i><p></p><button>Pular${touch ? '' : ' <kbd>Espaço</kbd>'}</button><div class="cinema-corte"></div>`;
    this.legenda = this.root.querySelector('p')!;
    this.dica = this.root.querySelector('.cinema-corte')!;
    this.root.querySelector('button')!.addEventListener('click', () => this.onPula?.());
    document.body.appendChild(this.root);
  }

  abre(pula: () => void): void {
    this.onPula = pula;
    this.aberto = true;
    this.fala('');
    document.body.classList.add('no-cinema');
  }
  fecha(): void {
    this.aberto = false;
    this.onPula = null;
    document.body.classList.remove('no-cinema');
  }
  fala(texto: string): void {
    if (this.legenda.textContent !== texto) this.legenda.textContent = texto;
  }
  /** Piscada escura na troca de lugar (só quando se pula a cena). */
  corta(): void {
    this.dica.classList.add('show');
    clearTimeout(this.apagou);
    this.apagou = window.setTimeout(() => this.dica.classList.remove('show'), 120);
  }
}
