import { segura } from './Trabalho';

export interface FichaDaBlitz {
  /** O que a pessoa diz pela janela. */
  fala: string;
  carteira: [string, string][];
  carro: [string, string][];
  /** O que se vê olhando o veículo. */
  visto: [string, string][];
  suborno: string;
}
export type Decisao = 'liberar' | 'multar' | 'guinchar' | 'prender' | 'aceitar';
const BOTOES: [Decisao, string, string][] = [['liberar', 'Liberar', 'Tudo certo'], ['multar', 'Multar', 'Carteira vencida, pneu ou farol'], ['guinchar', 'Guinchar', 'Licenciamento atrasado'], ['prender', 'Prender', 'Placa errada, roubo ou suborno']];

/** Os documentos abertos na janela do carro: conferir, olhar o veículo e decidir. */
export class TelaDaBlitz {
  isOpen = false;
  som: (s: 'click') => void = () => undefined;
  private root = document.createElement('div');
  private tecla: ((e: KeyboardEvent) => void) | null = null;

  constructor() {
    this.root.className = 'panel prova blitz hidden';
    document.body.appendChild(this.root);
    segura(this.root);
    addEventListener('keydown', (e) => {
      if (!this.isOpen || !this.tecla) return;
      this.tecla(e);
      e.stopPropagation();
    }, true);
  }
  close(): void {
    this.isOpen = false;
    this.tecla = null;
    this.root.classList.add('hidden');
  }
  abre(f: FichaDaBlitz, olhou: boolean, aoOlhar: () => void, fim: (d: Decisao) => void): void {
    this.isOpen = true;
    const cartao = (c: string, t: string) => `<section class="${c}"><h4>${t}</h4><dl></dl></section>`;
    this.root.innerHTML = `<div class="prova-folha"><header><b>Blitz</b><span>Hoje: ano de 2004</span></header><p class="blitz-fala"></p>
      <div class="blitz-docs">${cartao('cnh', 'Carteira de motorista')}${cartao('crlv', 'Documento do veículo')}${cartao('olho', 'O que você vê')}</div><div class="blitz-botoes"></div></div>`;
    const q = (s: string) => this.root.querySelector<HTMLElement>(s)!;
    q('.blitz-fala').textContent = f.fala;
    const enche = (s: string, l: [string, string][]) => q(s).replaceChildren(...l.flatMap(([a, b]) => [Object.assign(document.createElement('dt'), { textContent: a }), Object.assign(document.createElement('dd'), { textContent: b })]));
    enche('.cnh dl', f.carteira);
    enche('.crlv dl', f.carro);
    const olha = () => {
      enche('.olho dl', f.visto);
      q('.olho').classList.add('aberto');
      this.root.querySelector('.olhar')?.remove();
      if (!olhou) (this.som('click'), aoOlhar());
      olhou = true;
    };
    if (olhou) olha();
    else {
      const b = Object.assign(document.createElement('button'), { className: 'olhar', textContent: 'Olhar o veículo' });
      b.addEventListener('click', olha);
      q('.olho').append(b);
    }
    const vai = (d: Decisao) => (this.som('click'), this.close(), fim(d));
    const l: [Decisao, string, string][] = f.suborno ? [...BOTOES, ['aceitar', f.suborno, 'E ficar quieto']] : BOTOES;
    q('.blitz-botoes').append(...l.map(([d, nome, diz], i) => {
      const b = document.createElement('button');
      b.className = d;
      b.append(Object.assign(document.createElement('b'), { textContent: nome }), Object.assign(document.createElement('small'), { textContent: diz }));
      b.addEventListener('click', () => vai(d));
      b.dataset.n = String(i + 1);
      return b;
    }));
    this.root.classList.remove('hidden');
    this.tecla = (e) => {
      const n = Number(e.key);
      if (n >= 1 && n <= l.length) vai(l[n - 1][0]);
      else if (e.code === 'KeyE' || e.code === 'Space') olha();
    };
  }
}
