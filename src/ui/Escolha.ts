export interface Opcao {
  nome: string;
  /** Texto menor embaixo do nome. */
  detalhe?: string;
  /** Cor da bolinha antes do nome (a cor da linha do ônibus). */
  cor?: string;
  /** Desenho pronto (feito no código) no lugar da bolinha. */
  desenho?: string;
  /** Linha apagada: ainda não dá. */
  apagada?: boolean;
  botao: string;
  faz: () => void;
}

/** Painel simples de escolha (linhas do ônibus, paradas): uma lista com um botão em cada linha. */
export class Escolha {
  isOpen = false;
  private root: HTMLElement;
  private desiste: (() => void) | undefined;

  constructor() {
    this.root = document.createElement('div');
    this.root.className = 'panel escolha hidden';
    document.body.appendChild(this.root);
    // não deixa o clique/toque "vazar" para o jogo
    for (const ev of ['pointerdown', 'touchstart', 'touchmove', 'wheel']) {
      this.root.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
    }
  }

  open(titulo: string, recado: string, opcoes: Opcao[], desiste?: () => void): void {
    this.isOpen = true;
    this.desiste = desiste;
    this.root.innerHTML = `
      <div class="panel-box">
        <div class="panel-head"><div class="panel-title"></div><button class="panel-close" aria-label="Fechar">✕</button></div>
        <div class="panel-msg"></div>
        <div class="panel-list"></div>
        <div class="panel-foot"><button class="leave">Voltar</button></div>
      </div>`;
    this.root.querySelector('.panel-title')!.textContent = titulo;
    this.root.querySelector('.panel-msg')!.textContent = recado;
    const lista = this.root.querySelector('.panel-list')!;
    for (const o of opcoes) {
      const linha = document.createElement('div');
      linha.className = 'row opcao';
      const nome = document.createElement('span');
      nome.className = 'name';
      if (o.cor) {
        const bola = document.createElement('i');
        bola.style.background = o.cor;
        nome.append(bola);
      }
      if (o.desenho) {
        const d = document.createElement('i');
        d.className = 'desenho';
        d.innerHTML = o.desenho;
        nome.append(d);
        linha.classList.add('com-desenho');
      }
      if (o.apagada) linha.classList.add('apagada');
      nome.append(o.nome);
      if (o.detalhe) {
        const d = document.createElement('small');
        d.textContent = o.detalhe;
        nome.append(d);
      }
      const b = document.createElement('button');
      b.textContent = o.botao;
      b.addEventListener('click', () => {
        this.close();
        o.faz();
      });
      linha.append(nome, b);
      lista.append(linha);
    }
    for (const q of ['.panel-close', '.leave']) this.root.querySelector(q)!.addEventListener('click', () => this.larga());
    this.root.classList.remove('hidden');
  }

  /** Fecha sem escolher nada (Voltar, ✕ ou Esc). */
  larga(): void {
    if (!this.isOpen) return;
    this.close();
    this.desiste?.();
  }

  close(): void {
    this.isOpen = false;
    this.root.classList.add('hidden');
  }
}
