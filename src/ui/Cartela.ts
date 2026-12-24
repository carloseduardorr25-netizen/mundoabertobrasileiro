export interface OpCartela {
  veiculo: string;
  preco: string;
  dinheiro: string;
  atual: string;
  cores: [nome: string, cor: string][];
  /** Mostra a cor no veículo, sem pagar. */
  prova: (cor: string) => void;
  pinta: (cor: string, nome: string) => void;
  desiste: () => void;
  gira: (dx: number) => void;
}

/** Cartela de cores da oficina de pintura: fica de lado, para dar para ver o veículo com a cor. */
export class Cartela {
  private root = document.createElement('div');
  aberta = false;
  private fim: (() => void) | null = null;

  constructor() {
    this.root.className = 'cartela hidden';
    document.body.append(this.root);
    for (const ev of ['touchstart', 'touchmove', 'wheel', 'mousedown', 'click']) this.root.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
  }

  abre(o: OpCartela): void {
    this.aberta = true;
    document.body.classList.add('na-cartela');
    document.exitPointerLock?.();
    this.root.innerHTML = `
      <div class="cartela-gira" aria-hidden="true"></div>
      <section class="cartela-caixa" role="dialog" aria-label="Cartela de cores">
        <header><b></b><button class="cartela-x" aria-label="Fechar">✕</button></header>
        <p class="cartela-nome"></p>
        <div class="cartela-cores"></div>
        <footer><small></small><button class="cartela-paga"></button></footer>
      </section>
      <p class="cartela-dica">Arraste para girar o veículo</p>`;
    const q = <T extends HTMLElement>(s: string) => this.root.querySelector<T>(s)!;
    q('header b').textContent = o.veiculo;
    q('footer small').textContent = `Você tem ${o.dinheiro}`;
    const nome = q('.cartela-nome');
    const paga = q<HTMLButtonElement>('.cartela-paga');
    let cor = o.atual;
    const mostra = () => {
      const c = o.cores.find(([, x]) => x === cor);
      const mesma = cor === o.atual;
      nome.textContent = mesma ? `${c?.[0] ?? 'Cor de agora'} (a de agora)` : c![0];
      paga.textContent = mesma ? 'Escolha uma cor' : `Pintar por ${o.preco}`;
      paga.disabled = mesma;
      for (const b of this.root.querySelectorAll<HTMLElement>('.cartela-cores button')) b.setAttribute('aria-pressed', String(b.dataset.cor === cor));
    };
    for (const [n, c] of o.cores) {
      const b = document.createElement('button');
      b.style.background = c;
      b.dataset.cor = c;
      b.title = n;
      b.setAttribute('aria-label', n);
      b.addEventListener('click', () => {
        cor = c;
        o.prova(c);
        mostra();
      });
      q('.cartela-cores').append(b);
    }
    mostra();
    this.fim = o.desiste;
    q('.cartela-x').addEventListener('click', () => this.desiste());
    paga.addEventListener('click', () => {
      this.fim = null;
      this.fecha();
      o.pinta(cor, o.cores.find(([, x]) => x === cor)![0]);
    });
    const gira = q('.cartela-gira');
    let x = 0;
    gira.addEventListener('pointerdown', (e) => {
      x = e.clientX;
      gira.setPointerCapture(e.pointerId);
    });
    gira.addEventListener('pointermove', (e) => {
      if (!gira.hasPointerCapture(e.pointerId)) return;
      o.gira(e.clientX - x);
      x = e.clientX;
    });
    this.root.classList.remove('hidden');
  }

  desiste(): void {
    const f = this.fim;
    this.fim = null;
    this.fecha();
    f?.();
  }

  private fecha(): void {
    this.aberta = false;
    this.root.classList.add('hidden');
    document.body.classList.remove('na-cartela');
  }
}
