/**
 * Entrada do jogador: teclado, mouse e controles de toque (celular).
 * Os controles de toque escrevem aqui as mesmas "teclas" e movimentos,
 * então o resto do jogo não precisa saber de onde veio o comando.
 */
export class Input {
  private keys = new Set<string>();
  private pressed = new Set<string>();
  private mouseDX = 0;
  private mouseDY = 0;
  private wheel = 0;
  private virtualMove = { x: 0, y: 0, run: false };
  pointerLocked = false;
  /** Numa cena de cinema os comandos não mexem em nada (só o de pular). */
  mudo = false;

  constructor(canvas: HTMLElement) {
    window.addEventListener('keydown', (e) => {
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
      // (o Tab mostra as armas; com um menu ou painel aberto ele continua passando pelos botões)
      if (e.code === 'Tab' && !document.body.classList.contains('parado') && !document.querySelector('.panel:not(.hidden)')) e.preventDefault();
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === canvas;
      if (!this.pointerLocked) for (const b of [0, 1, 2]) this.keys.delete(`Mouse${b}`);
    });
    document.addEventListener('mousemove', (e) => {
      // com o mouse preso, todo movimento gira a câmera; sem ele, só arrastando
      if (this.pointerLocked || (e.buttons & 1 && e.target === canvas)) {
        this.addLook(e.movementX, e.movementY);
      }
    });
    // cliques (para a mira): com o mouse preso valem na hora; sem ele, só o toque curto que não arrastou
    let desce = { x: 0, y: 0, t: -1, b: -1 };
    canvas.addEventListener('mousedown', (e) => {
      if (this.pointerLocked) this.press(`Mouse${e.button}`);
      else desce = { x: e.clientX, y: e.clientY, t: performance.now(), b: e.button };
    });
    window.addEventListener('mouseup', (e) => this.keys.delete(`Mouse${e.button}`));
    canvas.addEventListener('mouseup', (e) => {
      if (!this.pointerLocked && e.button === desce.b && performance.now() - desce.t < 350 && Math.hypot(e.clientX - desce.x, e.clientY - desce.y) < 6) this.pressed.add(`Mouse${e.button}`);
      desce.b = -1;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener(
      'wheel',
      (e) => {
        this.wheel += Math.sign(e.deltaY);
        e.preventDefault();
      },
      { passive: false },
    );
  }

  /** Tenta prender o mouse (só funciona a partir de um clique). */
  lockPointer(canvas: HTMLElement): void {
    try {
      const r = canvas.requestPointerLock?.() as unknown;
      if (r instanceof Promise) r.catch(() => {});
    } catch {
      /* o navegador recusou: segue com arrastar para girar */
    }
  }

  isDown(code: string): boolean {
    return !this.mudo && this.keys.has(code);
  }

  /** Verdadeiro só no quadro em que a tecla foi apertada. */
  justPressed(code: string): boolean {
    return !this.mudo && this.pressed.has(code);
  }

  /** O mesmo, valendo também durante uma cena. */
  apertou(code: string): boolean {
    return this.pressed.has(code);
  }

  /** Chamado no fim de cada quadro. */
  endFrame(): void {
    this.pressed.clear();
  }

  // ---- usados pelos controles de toque ----
  press(code: string): void {
    this.keys.add(code);
    this.pressed.add(code);
  }
  release(code: string): void {
    this.keys.delete(code);
  }
  setVirtualMove(x: number, y: number, run: boolean): void {
    this.virtualMove = { x, y, run };
  }
  addLook(dx: number, dy: number): void {
    this.mouseDX += dx;
    this.mouseDY += dy;
  }
  addZoom(steps: number): void {
    this.wheel += steps;
  }

  /** Eixo de -1 a 1 a partir de duas listas de teclas. */
  axis(neg: string[], pos: string[]): number {
    let v = 0;
    if (neg.some((k) => this.keys.has(k))) v -= 1;
    if (pos.some((k) => this.keys.has(k))) v += 1;
    return v;
  }

  /** Movimento desejado: x = lado (direita +), y = frente (+), de -1 a 1. */
  move(): { x: number; y: number; run: boolean } {
    return this.mudo ? { x: 0, y: 0, run: false } : this.direcao();
  }
  /** O mesmo, valendo também quando os comandos estão mudos (nas partidas da escola). */
  direcao(): { x: number; y: number; run: boolean } {
    let x = this.axis(['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']) + this.virtualMove.x;
    let y = this.axis(['KeyS', 'ArrowDown'], ['KeyW', 'ArrowUp']) + this.virtualMove.y;
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    const run = this.isDown('ShiftLeft') || this.isDown('ShiftRight') || this.virtualMove.run;
    return { x, y, run };
  }

  /** Lê e zera o giro de câmera acumulado. */
  consumeMouse(): { dx: number; dy: number; wheel: number } {
    const out = { dx: this.mouseDX, dy: this.mouseDY, wheel: this.wheel };
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.wheel = 0;
    return out;
  }
}
