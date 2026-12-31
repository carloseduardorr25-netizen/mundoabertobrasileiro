import type { Input } from '../core/Input';
import { desenho, iconeDaAcao, type Icone } from './icones';

/** Celular ou tablet? */
export function isTouchDevice(): boolean {
  return 'ontouchstart' in window || navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches;
}

/**
 * Controles de toque:
 *  - metade esquerda da tela: analógico virtual (descansa no canto e vai para onde o dedo toca;
 *    empurrar até a borda faz correr);
 *  - metade direita: arrastar gira a câmera; pinça aproxima/afasta;
 *  - botões com desenhos: pular (ou freio, ou subir), as duas ações e, ao lado do minimapa, menu,
 *    sacola, mira e voar;
 *  - com a mira ligada, um toque curto na metade direita usa o que está no ponto.
 */
export class TouchControls {
  private stick: HTMLElement;
  private knob: HTMLElement;
  private moveId: number | null = null;
  private moveOrigin = { x: 0, y: 0 };
  private lookTouches = new Map<number, { x: number; y: number }>();
  private pinchDist = 0;
  /** Tamanho do controle de andar (1 = o normal), escolhido em "Ajeitar a tela". */
  tamanho = 1;
  /** Toque curto na metade direita = usar (só com o ponto da mira na tela). */
  toqueUsa = false;
  private toque: { id: number; x: number; y: number; t: number } | null = null;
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
      <button class="tbtn tbtn-jump"></button>
      <button class="tbtn tbtn-a1 hidden"></button>
      <button class="tbtn tbtn-a2 hidden"></button>
      <button class="tbtn mini tbtn-menu"></button>
      <button class="tbtn mini tbtn-bag"></button>
      <button class="tbtn mini tbtn-cel hidden" data-n="0"></button>
      <button class="tbtn mini tbtn-mira" aria-pressed="false"></button>
      <button class="tbtn mini tbtn-radio hidden"></button>
      <button class="tbtn mini tbtn-fly"></button>
      <button class="tbtn tbtn-down hidden"></button>
      <button class="tbtn tbtn-grau hidden"></button>`;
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

    const poe = (sel: string, icone: Icone, nome: string) => this.poe(root.querySelector(sel)!, icone, nome);
    poe('.tbtn-jump', 'pular', 'Pular');
    poe('.tbtn-menu', 'menu', 'Menu');
    poe('.tbtn-bag', 'sacola', 'Sacola');
    poe('.tbtn-cel', 'celular', 'Celular');
    poe('.tbtn-mira', 'mira', 'Mira');
    poe('.tbtn-radio', 'radio', 'Rádio');
    poe('.tbtn-fly', 'voar', 'Voar');
    poe('.tbtn-down', 'descer', 'Descer');
    this.poe(root.querySelector('.tbtn-grau')!, 'grau', 'Grau', true);
    this.button(root.querySelector('.tbtn-grau')!, 'KeyG');
    this.button(root.querySelector('.tbtn-mira')!, 'KeyQ');
    this.button(root.querySelector('.tbtn-jump')!, 'Space');
    this.button(this.action1, 'KeyE');
    this.button(this.action2, 'KeyR');
    this.button(root.querySelector('.tbtn-bag')!, 'KeyI');
    this.button(root.querySelector('.tbtn-cel')!, 'KeyL');
    this.button(root.querySelector('.tbtn-radio')!, 'KeyB');
    this.button(root.querySelector('.tbtn-fly')!, 'KeyV');
    this.button(root.querySelector('.tbtn-menu')!, 'Menu');
    this.button(root.querySelector('.tbtn-down')!, 'FlyDown');
  }

  /** Desenho do botão, com o nome escrito embaixo só quando `escreve`. */
  private poe(el: HTMLElement, icone: Icone, nome: string, escreve = false): void {
    const chave = `${icone}|${nome}|${escreve}`;
    if (el.dataset.chave === chave) return;
    el.dataset.chave = chave;
    el.setAttribute('aria-label', nome);
    el.innerHTML = desenho(icone);
    if (escreve) {
      const s = document.createElement('span');
      s.textContent = nome;
      el.appendChild(s);
    }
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
   * No veículo o botão de pular vira freio de mão; voando, vira subir e aparece o de descer.
   * `fly`: 'nao', 'voando', 'pousando' ou 'helicoptero' (sobe e desce com os mesmos dois botões).
   */
  setMode(driving: boolean, fly: 'nao' | 'voando' | 'pousando' | 'helicoptero', grau = false): void {
    const flying = fly === 'voando';
    const heli = fly === 'helicoptero';
    const set = (sel: string, icone: Icone, nome: string) => this.poe(document.querySelector(sel)!, icone, nome);
    // (pousando: Voar desiste do pouso e Subir também)
    if (driving && !heli) set('.tbtn-jump', 'freio', 'Freio');
    else if (fly !== 'nao') set('.tbtn-jump', 'subir', 'Subir');
    else set('.tbtn-jump', 'pular', 'Pular');
    if (flying) set('.tbtn-fly', 'pousar', 'Pousar');
    else set('.tbtn-fly', 'voar', 'Voar');
    document.querySelector('.tbtn-fly')!.classList.toggle('hidden', driving);
    document.querySelector('.tbtn-grau')!.classList.toggle('hidden', !grau);
    document.querySelector('.tbtn-down')!.classList.toggle('hidden', !flying && !heli);
    document.body.classList.toggle('flying', fly !== 'nao');
  }

  setMira(ligada: boolean): void {
    const el = document.querySelector('.tbtn-mira')!;
    if ((el.getAttribute('aria-pressed') === 'true') !== ligada) el.setAttribute('aria-pressed', String(ligada));
  }

  /** As ações de agora nos dois botões: desenho com o nome, ou só o desenho (mira ligada e dirigindo). */
  setActions(labels: string[], soDesenho: boolean): void {
    for (const [btn, label] of [
      [this.action1, labels[0]],
      [this.action2, labels[1]],
    ] as const) {
      if (label) {
        this.poe(btn, iconeDaAcao(label), label, !soDesenho);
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
    const t = e.changedTouches[0];
    this.toque = this.lookTouches.size === 1 ? { id: t.identifier, x: t.clientX, y: t.clientY, t: performance.now() } : null;
  }

  private currentPinch(): number {
    const [a, b] = Array.from(this.lookTouches.values());
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  private touchMove(e: TouchEvent): void {
    for (const t of Array.from(e.changedTouches)) {
      if (t.identifier === this.moveId) {
        e.preventDefault();
        const max = 55 * this.tamanho;
        let dx = t.clientX - this.moveOrigin.x;
        let dy = t.clientY - this.moveOrigin.y;
        const len = Math.hypot(dx, dy);
        const run = len > max * 1.15;
        if (len > max) {
          dx = (dx / len) * max;
          dy = (dy / len) * max;
        }
        this.knob.style.transform = `translate(calc(-50% + ${dx / this.tamanho}px), calc(-50% + ${dy / this.tamanho}px))`;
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
      const q = this.toque;
      if (q?.id !== t.identifier) continue;
      this.toque = null;
      if (this.toqueUsa && e.type === 'touchend' && performance.now() - q.t < 260 && Math.hypot(t.clientX - q.x, t.clientY - q.y) < 12) {
        this.input.press('KeyE');
        this.input.release('KeyE');
      }
    }
  }
}
