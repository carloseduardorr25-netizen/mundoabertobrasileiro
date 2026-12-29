import type { Input } from '../../core/Input';
import { ARMA, type NomeArma } from './dados';

export interface NaTela {
  /** null = de mãos vazias. */
  arma: NomeArma | null;
  sacada: boolean;
  pente: number;
  guarda: number;
  mira: boolean;
  /** Quanto o tiro abre (rad). */
  abre: number;
  luneta: boolean;
  trocando: boolean;
  /** De mãos vazias: dá para dar soco aqui? */
  soco: boolean;
}
export interface UmaArma {
  n: NomeArma;
  pente: number;
  guarda: number;
}
interface Faz {
  /** Pega esta arma (null = guarda e fica de mãos vazias). */
  escolhe(n: NomeArma | null): void;
  tem(): UmaArma[];
  mira(): void;
  troca(): void;
}

/** Contorno de cada arma, de lado, para a tela (48 × 24). */
export const PERFIL: Record<NomeArma, string> = {
  pistola: 'M10 6h27v5H25l-1 2h-5l-3 8H9l3-9-2-1z',
  mini: 'M7 5h30v2h6v3h-6v2H26l-2 3h-4v7h-6v-8H8z',
  sub: 'M2 7h12l2-1h20v1h8v2h-8v2H27l3 9h-4l-3-9h-3l-2 5h-4l2-5h-4l-8 3H2z',
  fuzil: 'M1 9l11-2h16l1-1h9l1-2h1v3h7v2H31v1h-5l5 9-4 1-6-9h-3l-2 5h-3l1-5-13 3z',
  precisao: 'M1 10l11-1 2-1h4V7h-2V4h12v3h-2v1h21v2H27v2h-7l-1 3h-3l-2-3-12 3z',
  fumaca: 'M18 6h3V3h5v2l5 6-1 1-4-5v1h2v13H18z',
  granada: 'M20 6V3h6v2l6 6-1 1-4-5a8 8 0 1 1-7-1z',
};
const svg = (n: NomeArma) => `<svg viewBox="0 0 48 24"><path d="${PERFIL[n]}"/></svg>`;
const TROCAR = '<svg class="ic" viewBox="0 0 24 24"><path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.8 3.6v4.6h-4.6"/></svg>';
const PONTO = '<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="6.5"/><path d="M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5"/></svg>';
const BALA = '<svg class="ic" viewBox="0 0 24 24"><path d="M8.5 20.5v-9.2c0-3.6 1.6-6.4 3.5-7.8 1.9 1.4 3.5 4.2 3.5 7.8v9.2zM8.5 16.6h7M8.5 11.6h7"/></svg>';
/** Punho fechado, de frente. */
const PUNHO = '<svg class="ic" viewBox="0 0 24 24"><path d="M6 11.2V8.4a1.7 1.7 0 0 1 3.4 0V7a1.7 1.7 0 0 1 3.4 0v.6a1.7 1.7 0 0 1 3.4 0v1a1.6 1.6 0 0 1 3.1.6v5.1c0 3.5-2.4 6.2-6 6.2h-1.6c-3.2 0-5.7-2-5.7-5.1zM9.4 8.2v3M12.8 8.2v3M16.2 8.8v2.4M6 11.6h5.6a1.75 1.75 0 0 1 0 3.5H9.4"/></svg>';

const municao = (q: UmaArma) => (ARMA[q.n].jeito === 'joga' ? `${q.pente + q.guarda}` : `${q.pente} / ${q.guarda}`);

/** A lista que abre no botão pequeno: a mão e as armas que tem, com a munição de cada uma. */
class Lista {
  private el = document.createElement('div');
  constructor(
    private faz: Faz,
    private cel: boolean,
    private botao: HTMLElement | null,
  ) {
    this.el.className = 'armas-lista';
    this.el.hidden = true;
    this.el.setAttribute('role', 'menu');
    document.body.appendChild(this.el);
    for (const ev of ['pointerdown', 'touchstart', 'mousedown']) this.el.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
    // (tocou em outro lugar: fecha, e o toque vale para o jogo)
    window.addEventListener('pointerdown', (e) => {
      const t = e.target as Node;
      if (!this.el.contains(t) && !this.botao?.contains(t)) this.fecha();
    }, true);
  }
  get aberta(): boolean {
    return !this.el.hidden;
  }
  private naMao: NomeArma | null = null;
  private pode = false;
  /** O que está na mão agora; `pode`: a pé, sem painel. */
  agora(n: NomeArma | null, pode: boolean): void {
    this.pode = pode;
    if (!pode) this.fecha();
    if (n === this.naMao) return;
    this.naMao = n;
    if (this.aberta) this.monta();
  }
  troca(): void {
    if (this.aberta) return this.fecha();
    if (!this.pode) return;
    this.monta();
    this.el.hidden = false;
    this.botao?.setAttribute('aria-expanded', 'true');
  }
  fecha(): void {
    if (this.el.hidden) return;
    this.el.hidden = true;
    this.botao?.setAttribute('aria-expanded', 'false');
  }
  private monta(): void {
    const linha = (n: NomeArma | null, desenho: string, nome: string, tiros: string, tecla: number) => {
      const b = document.createElement('button');
      b.className = n === this.naMao ? 'sim' : '';
      b.setAttribute('role', 'menuitemradio');
      b.setAttribute('aria-checked', String(n === this.naMao));
      b.innerHTML = `${desenho}<span>${nome}<b>${tiros}</b></span>${this.cel ? '' : `<kbd>${tecla}</kbd>`}`;
      b.addEventListener('click', () => {
        this.fecha();
        this.faz.escolhe(n);
      });
      return b;
    };
    this.el.replaceChildren(linha(null, PUNHO, 'Mão', 'soco', 0), ...this.faz.tem().map((q) => linha(q.n, svg(q.n), ARMA[q.n].nome, municao(q), ARMA[q.n].tecla)));
  }
}

/** O que aparece por causa da arma: o ponto que abre e fecha, a munição, a luneta e os botões do celular. */
export class TelaDaArma {
  private mira: HTMLElement;
  private quadro: HTMLElement;
  private vidro: HTMLElement;
  private toque: HTMLElement | null = null;
  private chave = '';
  readonly lista: Lista;
  private x = 0;

  constructor(cel: boolean, faz: Faz, input: Input) {
    const novo = (c: string, h = '') => {
      const d = document.createElement('div');
      d.className = c;
      d.innerHTML = h;
      d.hidden = true;
      document.body.appendChild(d);
      return d;
    };
    this.vidro = novo('luneta', '<i></i><i></i>');
    this.mira = novo('mira-arma', '<i></i><i></i><i></i><i></i><b></b><s></s>');
    this.quadro = novo('hud municao');
    if (!cel) {
      this.lista = new Lista(faz, false, null);
      return;
    }
    const t = (this.toque = novo('touch-ui arma-ui', `<button class="tbtn tbtn-tiro" aria-label="Atirar">${BALA}</button>
      <button class="tbtn tbtn-apontar" aria-label="Mirar" aria-pressed="false">${PONTO}</button>
      <button class="tbtn tbtn-pente" aria-label="Trocar o pente">${TROCAR}</button>
      <button class="tbtn mini tbtn-arma" aria-label="Armas" aria-haspopup="menu" aria-expanded="false"></button>`));
    this.lista = new Lista(faz, true, t.querySelector('.tbtn-arma'));
    const liga = (s: string, fn: () => void) => {
      const el = t.querySelector<HTMLElement>(s)!;
      el.addEventListener('touchstart', (e) => {
        e.preventDefault();
        e.stopPropagation();
        el.classList.add('down');
        if (!input.mudo) fn();
      }, { passive: false });
      for (const q of ['touchend', 'touchcancel']) el.addEventListener(q, () => el.classList.remove('down'));
    };
    liga('.tbtn-apontar', faz.mira);
    liga('.tbtn-pente', faz.troca);
    liga('.tbtn-arma', () => this.lista.troca());
    // atirar: segurar atira e arrastar o mesmo dedo gira a vista
    const tiro = t.querySelector<HTMLElement>('.tbtn-tiro')!;
    let dedo: { id: number; x: number; y: number } | null = null;
    tiro.addEventListener('touchstart', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const q = e.changedTouches[0];
      dedo = { id: q.identifier, x: q.clientX, y: q.clientY };
      tiro.classList.add('down');
      input.press('Tiro');
    }, { passive: false });
    window.addEventListener('touchmove', (e) => {
      for (const q of Array.from(e.changedTouches)) if (dedo && q.identifier === dedo.id) {
        input.addLook((q.clientX - dedo.x) * 1.4, (q.clientY - dedo.y) * 1.4);
        [dedo.x, dedo.y] = [q.clientX, q.clientY];
      }
    }, { passive: true });
    const solta = (e: TouchEvent) => {
      for (const q of Array.from(e.changedTouches)) if (dedo && q.identifier === dedo.id) {
        dedo = null;
        tiro.classList.remove('down');
        input.release('Tiro');
      }
    };
    window.addEventListener('touchend', solta);
    window.addEventListener('touchcancel', solta);
  }

  mostra(q: NaTela | null): void {
    const some = !q?.sacada;
    if (this.mira.hidden !== (some || !!q?.luneta)) this.mira.hidden = some || !!q?.luneta;
    if (this.vidro.hidden !== !q?.luneta) this.vidro.hidden = !q?.luneta;
    if (!some) {
      // (o ponto abre o mesmo tanto que o tiro)
      const abre = `${Math.round(5 + q!.abre * innerHeight * 0.75)}px`;
      if (this.mira.style.getPropertyValue('--a') !== abre) this.mira.style.setProperty('--a', abre);
    }
    this.lista.agora(q?.arma ?? null, !!q && !document.body.classList.contains('driving') && !document.body.classList.contains('flying'));
    const chave = q ? `${q.arma}${q.pente}/${q.guarda}${q.mira}${q.trocando}${q.soco}` : '';
    if (chave === this.chave) return;
    this.chave = chave;
    document.body.classList.toggle('com-arma', !some);
    const a = q?.arma ? ARMA[q.arma] : null;
    const tiros = q?.arma ? municao({ n: q.arma, pente: q.pente, guarda: q.guarda }) : '';
    const pouca = !!a && a.jeito !== 'joga' && q!.pente <= a.pente * 0.2;
    // (no celular a munição fica dentro do botão de atirar)
    this.quadro.hidden = some || !!this.toque;
    if (q?.arma && !this.toque) {
      this.quadro.innerHTML = `${svg(q.arma)}<b>${tiros}</b>`;
      this.quadro.classList.toggle('vazia', pouca);
    }
    if (!this.toque) return;
    this.toque.hidden = !q;
    if (!q) return;
    this.toque.classList.toggle('guardada', some);
    this.toque.classList.toggle('sem-soco', some && !q.soco);
    this.toque.querySelector('.tbtn-apontar')!.setAttribute('aria-pressed', String(q.mira));
    this.toque.classList.toggle('de-jogar', a?.jeito === 'joga');
    this.toque.querySelector('.tbtn-arma')!.innerHTML = q.arma ? svg(q.arma) : PUNHO;
    const tiro = this.toque.querySelector('.tbtn-tiro')!;
    tiro.innerHTML = q.arma ? `${BALA}<span>${tiros}</span>` : PUNHO;
    tiro.setAttribute('aria-label', q.arma ? 'Atirar' : 'Dar soco');
    tiro.classList.toggle('vazia', pouca);
  }

  /** O xis de quem acertou. */
  acertou(cabeca: boolean): void {
    const s = this.mira.querySelector('s')!;
    s.className = cabeca ? 'foi cheio' : 'foi';
    clearTimeout(this.x);
    this.x = window.setTimeout(() => (s.className = ''), 160);
  }
}
