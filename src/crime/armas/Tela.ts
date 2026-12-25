import type { Input } from '../../core/Input';
import { ARMA, type NomeArma } from './dados';

export interface NaTela {
  arma: NomeArma;
  sacada: boolean;
  pente: number;
  guarda: number;
  mira: boolean;
  /** Quanto o tiro abre (rad). */
  abre: number;
  luneta: boolean;
  trocando: boolean;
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
const FECHA = '<svg class="ic" viewBox="0 0 24 24"><path d="M5 9h14l-1.6 10.5H6.6zM9 9V6.6a3 3 0 0 1 6 0V9M12 12.5v3.6"/></svg>';

/** O que aparece por causa da arma: o ponto que abre e fecha, a munição, a luneta e os botões do celular. */
export class TelaDaArma {
  private mira: HTMLElement;
  private quadro: HTMLElement;
  private vidro: HTMLElement;
  private toque: HTMLElement | null = null;
  private chave = '';
  private x = 0;

  constructor(cel: boolean, faz: { saca(): void; guarda(): void; mira(): void; troca(): void }, input: Input) {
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
    if (!cel) return;
    const t = (this.toque = novo('touch-ui arma-ui', `<button class="tbtn tbtn-tiro" aria-label="Atirar">${BALA}</button>
      <button class="tbtn tbtn-apontar" aria-label="Mirar" aria-pressed="false">${PONTO}</button>
      <button class="tbtn tbtn-pente" aria-label="Trocar o pente">${TROCAR}</button>
      <button class="tbtn tbtn-guardar" aria-label="Guardar a arma">${FECHA}</button>
      <button class="tbtn tbtn-arma" aria-label="Arma"></button>`));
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
    liga('.tbtn-guardar', faz.guarda);
    liga('.tbtn-arma', faz.saca);
    // atirar: segurar atira e arrastar o mesmo dedo gira a vista
    const tiro = t.querySelector<HTMLElement>('.tbtn-tiro')!;
    let dedo: { id: number; x: number; y: number } | null = null;
    tiro.addEventListener('touchstart', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const q = e.changedTouches[0];
      dedo = { id: q.identifier, x: q.clientX, y: q.clientY };
      tiro.classList.add('down');
      input.press('Mouse0');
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
        input.release('Mouse0');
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
    const chave = q ? `${q.arma}${q.sacada}${q.pente}/${q.guarda}${q.mira}${q.trocando}` : '';
    if (chave === this.chave) return;
    this.chave = chave;
    document.body.classList.toggle('com-arma', !some);
    this.quadro.hidden = some;
    if (q && !some) {
      const a = ARMA[q.arma];
      this.quadro.innerHTML = `${svg(q.arma)}<div><b>${a.jeito === 'joga' ? q.pente + q.guarda : q.pente}</b>${a.jeito === 'joga' ? '' : `<small>/ ${q.guarda}</small>`}</div><em>${q.trocando ? 'Trocando o pente...' : a.nome}</em>`;
      this.quadro.classList.toggle('vazia', a.jeito !== 'joga' && q.pente <= a.pente * 0.2);
    }
    if (!this.toque) return;
    this.toque.hidden = !q;
    if (!q) return;
    this.toque.classList.toggle('guardada', some);
    this.toque.querySelector('.tbtn-apontar')!.setAttribute('aria-pressed', String(q.mira));
    this.toque.classList.toggle('de-jogar', ARMA[q.arma].jeito === 'joga');
    this.toque.querySelector('.tbtn-arma')!.innerHTML = svg(q.arma);
  }

  /** O xis de quem acertou. */
  acertou(cabeca: boolean): void {
    const s = this.mira.querySelector('s')!;
    s.className = cabeca ? 'foi cheio' : 'foi';
    clearTimeout(this.x);
    this.x = window.setTimeout(() => (s.className = ''), 160);
  }
}
