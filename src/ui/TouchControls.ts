import type { Input } from '../core/Input';

/** Celular ou tablet? */
export function isTouchDevice(): boolean {
  return 'ontouchstart' in window || navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches;
}

/**
 * Controles de toque:
 *  - metade esquerda da tela: analógico virtual (aparece onde o dedo toca;
 *    empurrar até a borda faz correr);
 *  - metade direita: arrastar gira a câmera; pinça aproxima/afasta;
 *  - botões: Pular e os dois botões de ação, que mostram o nome da ação.
 */
export class TouchControls {
  private stick: HTMLElement;
  private knob: HTMLElement;
  private moveId: number | null = null;
  private moveOrigin = { x: 0, y: 0 };
  private lookTouches = new Map<number, { x: number; y: number }>();
  private pinchDist = 0;
  readonly action1: HTMLButtonElement;
  readonly action2: HTMLButtonElement;

  constructor(private input: Input) {
    document.body.classList.add('touch');
    const root = document.createElement('div');
    root.className = 'touch-ui';
    root.innerHTML = `
      <div class="touch-zone touch-left"></div>
      <div class="touch-zone touch-right"></div>
      <div class="stick"><div class="stick-knob"></div></div>
      <button class="tbtn tbtn-jump" aria-label="Pular">PULAR</button>
      <button class="tbtn tbtn-a1 hidden" aria-label="Ação"></button>
      <button class="tbtn tbtn-a2 hidden" aria-label="Ação 2"></button>
      <button class="tbtn tbtn-bag" aria-label="Sacola">SACOLA</button>
      <button class="tbtn tbtn-fly" aria-label="Voar">VOAR</button>
      <button class="tbtn tbtn-menu" aria-label="Menu">MENU</button>
      <button class="tbtn tbtn-down hidden" aria-label="Descer">DESCER</button>`;
    document.body.appendChild(root);
    this.stick = root.querySelector('.stick')!;
    this.knob = root.querySelector('.stick-knob')!;
    this.action1 = root.querySelector('.tbtn-a1')!;
    this.action2 = root.querySelector('.tbtn-a2')!;

    const left = root.querySelector<HTMLElement>('.touch-left')!;
    const right = root.querySelector<HTMLElement>('.touch-right')!;
    left.addEventListener('touchstart', (e) => this.moveStart(e), { passive: false });
    right.addEventListener('touchstart', (e) => this.lookStart(e), { passive: false });
    window.addEventListener('touchmove', (e) => this.touchMove(e), { passive: false });
    window.addEventListener('touchend', (e) => this.touchEnd(e));
    window.addEventListener('touchcancel', (e) => this.touchEnd(e));

    this.button(root.querySelector('.tbtn-jump')!, 'Space');
    this.button(this.action1, 'KeyE');
    this.button(this.action2, 'KeyR');
    this.button(root.querySelector('.tbtn-bag')!, 'KeyI');
    this.button(root.querySelector('.tbtn-fly')!, 'KeyV');
    this.button(root.querySelector('.tbtn-menu')!, 'Menu');
    this.button(root.querySelector('.tbtn-down')!, 'FlyDown');
  }

  private button(el: HTMLElement, code: string): void {
    el.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        el.classList.add('down');
        this.input.press(code);
      },
      { passive: false },
    );
    const up = () => {
      el.classList.remove('down');
      this.input.release(code);
    };
    el.addEventListener('touchend', up);
    el.addEventListener('touchcancel', up);
  }

  /**
   * No veículo o botão de pular vira freio de mão; voando, vira SUBIR e aparece o DESCER.
   * `fly`: 'nao', 'voando' ou 'pousando'.
   */
  setMode(driving: boolean, fly: 'nao' | 'voando' | 'pousando'): void {
    const flying = fly === 'voando';
    const set = (sel: string, t: string) => {
      const el = document.querySelector(sel)!;
      if (el.textContent !== t) el.textContent = t;
    };
    // (pousando: VOAR desiste do pouso e SUBIR também)
    set('.tbtn-jump', driving ? 'FREIO' : fly !== 'nao' ? 'SUBIR' : 'PULAR');
    set('.tbtn-fly', flying ? 'POUSAR' : 'VOAR');
    document.querySelector('.tbtn-fly')!.classList.toggle('hidden', driving);
    document.querySelector('.tbtn-down')!.classList.toggle('hidden', !flying);
    document.body.classList.toggle('flying', fly !== 'nao');
  }

  /** Mostra os nomes das ações disponíveis nos botões. */
  setActions(labels: string[]): void {
    for (const [btn, label] of [
      [this.action1, labels[0]],
      [this.action2, labels[1]],
    ] as const) {
      if (label) {
        if (btn.textContent !== label) btn.textContent = label;
        btn.classList.remove('hidden');
      } else {
        btn.classList.add('hidden');
      }
    }
  }

  private moveStart(e: TouchEvent): void {
    e.preventDefault();
    if (this.moveId !== null) return;
    const t = e.changedTouches[0];
    this.moveId = t.identifier;
    this.moveOrigin = { x: t.clientX, y: t.clientY };
    this.stick.style.left = `${t.clientX}px`;
    this.stick.style.top = `${t.clientY}px`;
    this.stick.classList.add('active');
    this.knob.style.transform = 'translate(-50%, -50%)';
  }

  private lookStart(e: TouchEvent): void {
    e.preventDefault();
    for (const t of Array.from(e.changedTouches)) this.lookTouches.set(t.identifier, { x: t.clientX, y: t.clientY });
    if (this.lookTouches.size === 2) this.pinchDist = this.currentPinch();
  }

  private currentPinch(): number {
    const [a, b] = Array.from(this.lookTouches.values());
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  private touchMove(e: TouchEvent): void {
    for (const t of Array.from(e.changedTouches)) {
      if (t.identifier === this.moveId) {
        e.preventDefault();
        const max = 55;
        let dx = t.clientX - this.moveOrigin.x;
        let dy = t.clientY - this.moveOrigin.y;
        const len = Math.hypot(dx, dy);
        const run = len > max * 1.15;
        if (len > max) {
          dx = (dx / len) * max;
          dy = (dy / len) * max;
        }
        this.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
        this.stick.classList.toggle('run', run);
        const nx = dx / max;
        const ny = -dy / max;
        const dead = Math.hypot(nx, ny) < 0.12;
        this.input.setVirtualMove(dead ? 0 : nx, dead ? 0 : ny, run);
      } else if (this.lookTouches.has(t.identifier)) {
        e.preventDefault();
        const prev = this.lookTouches.get(t.identifier)!;
        if (this.lookTouches.size === 1) {
          this.input.addLook((t.clientX - prev.x) * 1.6, (t.clientY - prev.y) * 1.6);
        }
        this.lookTouches.set(t.identifier, { x: t.clientX, y: t.clientY });
        if (this.lookTouches.size === 2) {
          const d = this.currentPinch();
          if (Math.abs(d - this.pinchDist) > 25) {
            this.input.addZoom(d > this.pinchDist ? -1 : 1);
            this.pinchDist = d;
          }
        }
      }
    }
  }

  private touchEnd(e: TouchEvent): void {
    for (const t of Array.from(e.changedTouches)) {
      if (t.identifier === this.moveId) {
        this.moveId = null;
        this.stick.classList.remove('active', 'run');
        this.input.setVirtualMove(0, 0, false);
      }
      this.lookTouches.delete(t.identifier);
    }
  }
}
