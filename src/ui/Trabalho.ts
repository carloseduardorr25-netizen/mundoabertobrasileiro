import { desenho, type Icone } from './icones';

/** Não deixa o clique ou o toque "vazar" para o jogo. */
export function segura(el: HTMLElement): void {
  for (const ev of ['pointerdown', 'touchstart', 'touchmove', 'wheel', 'mousedown', 'click']) el.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
}

/** Um passo do ensino, na tela. */
export interface PassoNaTela {
  n: number;
  de: number;
  titulo: string;
  texto: string;
}

/** Cartão do tutorial: o passo de agora, quantos faltam e o botão de pular. */
export class CartaoDaLicao {
  private root = document.createElement('div');
  private chave = '';

  constructor(touch: boolean, pula: () => void) {
    this.root.className = 'licao';
    this.root.innerHTML = `<div class="licao-topo"><small></small><i></i><button>Pular${touch ? '' : ' <kbd>P</kbd>'}</button></div><b></b><p></p>`;
    const b = this.root.querySelector('button')!;
    segura(b);
    b.addEventListener('click', pula);
    document.body.appendChild(this.root);
  }

  mostra(p: PassoNaTela | null): void {
    const chave = p ? `${p.n}|${p.titulo}|${p.texto}` : '';
    if (chave === this.chave) return;
    const novo = !!p && !this.chave.startsWith(`${p.n}|${p.titulo}`);
    this.chave = chave;
    this.root.classList.toggle('show', !!p);
    document.body.classList.toggle('na-licao', !!p);
    if (!p) return;
    this.root.querySelector('small')!.textContent = `PASSO ${p.n} DE ${p.de}`;
    this.root.querySelector('i')!.style.setProperty('--f', String(p.n / p.de));
    this.root.querySelector('b')!.textContent = p.titulo;
    this.root.querySelector('p')!.textContent = p.texto;
    if (!novo) return;
    this.root.classList.remove('novo');
    void this.root.offsetWidth;
    this.root.classList.add('novo');
  }
}

export interface EstadoDoTurno {
  /** Quanto do turno já passou (0 a 1) e o que falta, em texto. */
  f: number;
  resta: string;
  /** Satisfação média (0 a 5), ou nulo sem ninguém atendido ainda. */
  nota: number | null;
  fila: number;
  ganho: string;
  /** O que fazer agora. */
  tarefa: string;
  icone: Icone;
  urgente: boolean;
  /** Barra embaixo da tarefa (a paciência de quem espera), ou nulo. */
  barra: number | null;
  /** Nas entregas: quantas já foram feitas, no lugar da fila, e como está a carga (0 a 1). */
  feitas?: string;
  carga?: number | null;
}

/** Faixa do turno no alto da tela: tempo, satisfação, fila, ganho e a tarefa de agora. */
export class PainelDoTurno {
  private root = document.createElement('div');
  private chave = '';

  constructor() {
    this.root.className = 'turno';
    document.body.appendChild(this.root);
  }

  mostra(e: EstadoDoTurno | null): void {
    const chave = e ? [Math.round(e.f * 200), e.resta, e.nota?.toFixed(1), e.fila, e.ganho, e.tarefa, e.urgente, e.barra === null ? '' : Math.round(e.barra * 40), e.feitas, e.carga == null ? '' : Math.round(e.carga * 40)].join('|') : '';
    if (chave === this.chave) return;
    this.chave = chave;
    this.root.classList.toggle('show', !!e);
    document.body.classList.toggle('em-turno', !!e);
    if (!e) return;
    this.root.innerHTML = `<div class="turno-topo"><span title="Quanto falta do turno">${desenho('relogio')}<em></em></span><span title="Satisfação dos fregueses">${desenho('rir')}<em></em></span><span title="${e.feitas === undefined ? 'Fila no seu caixa' : 'Entregas feitas'}">${desenho(e.feitas === undefined ? 'gente' : 'caixote')}<em></em></span><span title="Ganho até agora">${desenho('dinheiro')}<em></em></span></div>
      <div class="turno-tempo"><i style="width:${Math.min(100, e.f * 100)}%"></i></div>
      <div class="turno-tarefa${e.urgente ? ' urgente' : ''}">${desenho(e.icone)}<span></span></div>${e.barra === null ? '' : `<div class="turno-barra${e.barra < 0.3 ? ' baixa' : ''}"><i style="width:${Math.max(0, e.barra * 100)}%"></i></div>`}${e.carga == null ? '' : `<div class="turno-carga"><small>Carga</small><div class="turno-barra${e.carga < 0.5 ? ' baixa' : ''}"><i style="width:${Math.max(0, e.carga * 100)}%"></i></div></div>`}`;
    const em = this.root.querySelectorAll('em');
    [e.resta, e.nota === null ? '–' : e.nota.toFixed(1).replace('.', ','), e.feitas ?? String(e.fila), e.ganho].forEach((t, i) => (em[i].textContent = t));
    this.root.querySelector('.turno-tarefa span')!.textContent = e.tarefa;
  }
}

export interface Resumo {
  /** É um quadro de explicação (texto corrido), não um resultado. */
  explica?: boolean;
  titulo: string;
  estrelas: number | null;
  fala: string;
  linhas: [string, string][];
  total?: [string, string];
  /** Barra de experiência: nome do nível, de quanto a quanto (0 a 1) e o que falta. */
  nivel?: { nome: string; de: number; ate: number; falta: string; subiu?: string };
  botao: string;
}

/** Quadro no meio da tela: a explicação antes do turno e o resumo no fim, com as estrelas. */
export class Placar {
  private root = document.createElement('div');
  aberto = false;
  private fim: (() => void) | null = null;
  private desde = 0;

  /** Fecha por uma tecla (não vale a mesma apertada que abriu). */
  tecla(): void {
    if (performance.now() - this.desde > 500) this.fecha();
  }

  constructor() {
    this.root.className = 'panel placar hidden';
    document.body.appendChild(this.root);
    segura(this.root);
  }

  abre(r: Resumo, fim: () => void): void {
    this.aberto = true;
    this.desde = performance.now();
    this.fim = fim;
    this.root.classList.toggle('explica', !!r.explica);
    this.root.innerHTML = `<div class="panel-box"><div class="panel-head"><div class="panel-title"></div></div><div class="placar-corpo">
      ${r.estrelas === null ? '' : `<div class="placar-estrelas" aria-label="${r.estrelas} de 3 estrelas">${[0, 1, 2].map((i) => `<svg viewBox="0 0 24 24" class="${i < r.estrelas! ? 'cheia' : ''}" style="--i:${i}"><path d="M12 2.6l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.4l-5.9 3.3 1.3-6.6L2.5 9.5l6.6-.8z"/></svg>`).join('')}</div>`}
      <p class="placar-fala"></p><dl></dl>${r.nivel ? '<div class="placar-nivel"><div><b></b><small></small></div><span><i></i></span><em></em></div>' : ''}</div>
      <div class="panel-foot"><button class="placar-ok"></button></div></div>`;
    const q = <T extends HTMLElement>(s: string) => this.root.querySelector<T>(s)!;
    q('.panel-title').textContent = r.titulo;
    q('.placar-fala').textContent = r.fala;
    const dl = q('dl');
    for (const [a, b] of [...r.linhas, ...(r.total ? [r.total] : [])]) {
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = a;
      dd.textContent = b;
      dl.append(dt, dd);
    }
    if (r.total) dl.classList.add('com-total');
    if (r.nivel) {
      q('.placar-nivel b').textContent = r.nivel.nome;
      q('.placar-nivel small').textContent = r.nivel.falta;
      const i = q('.placar-nivel i');
      i.style.width = `${r.nivel.de * 100}%`;
      setTimeout(() => (i.style.width = `${r.nivel!.ate * 100}%`), 500);
      q('.placar-nivel em').textContent = r.nivel.subiu ?? '';
    }
    q('.placar-ok').textContent = r.botao;
    q('.placar-ok').addEventListener('click', () => this.fecha());
    this.root.classList.remove('hidden');
  }

  fecha(): void {
    if (!this.aberto) return;
    this.aberto = false;
    this.root.classList.add('hidden');
    const f = this.fim;
    this.fim = null;
    f?.();
  }
}

/** Seta na beirada da tela que mostra para que lado fica o alvo quando ele não aparece. */
export class SetaDaBeirada {
  private root = document.createElement('div');

  constructor() {
    this.root.className = 'beirada';
    this.root.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 12l13-8v16z"/></svg>';
    document.body.appendChild(this.root);
  }

  /** `x` e `y` de -1 a 1 na tela (y para cima); nulo esconde. */
  mostra(p: { x: number; y: number } | null): void {
    this.root.classList.toggle('show', !!p);
    if (!p) return;
    const a = Math.atan2(-p.y, p.x);
    const k = 1 / Math.max(Math.abs(Math.cos(a)) / 0.82, Math.abs(Math.sin(a)) / 0.62);
    this.root.style.left = `${50 + Math.cos(a) * k * 50}%`;
    this.root.style.top = `${50 + Math.sin(a) * k * 50}%`;
    this.root.style.transform = `translate(-50%, -50%) rotate(${a + Math.PI}rad)`;
  }
}
