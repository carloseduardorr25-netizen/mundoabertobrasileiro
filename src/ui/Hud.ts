/** HUD do protótipo: título, área atual, dinheiro, controles e depuração. */
export class Hud {
  private zone: HTMLElement;
  private debug: HTMLElement;
  private overlay: HTMLElement;

  constructor() {
    const html = `
      <div class="hud hud-top-left">
        <div class="title">VILA VERDE</div>
        <div class="subtitle">Fortaleza, 2004 · protótipo (etapa 1)</div>
        <div class="zone" id="hud-zone"></div>
      </div>
      <div class="hud hud-top-right">
        <div class="money">R$ 37,50</div>
        <div class="subtitle">aluguel: R$ 150,00 vence em 7 dias</div>
      </div>
      <div class="hud hud-bottom-left">
        <div class="keys"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> andar · <kbd>Shift</kbd> correr ·
          <kbd>Espaço</kbd> pular · mouse girar câmera · <kbd>Q</kbd><kbd>E</kbd> girar sem mouse ·
          rodinha zoom · <kbd>Esc</kbd> soltar mouse</div>
        <div class="debug" id="hud-debug"></div>
      </div>
      <div class="overlay" id="hud-overlay">
        <div class="overlay-box">
          <h1>VILA VERDE</h1>
          <p>Você acabou de ficar desempregado e o aluguel está chegando.</p>
          <p>Por enquanto: explore o bairro, suba a calçada alta e a escada da laje.</p>
          <p><b>Clique para jogar</b></p>
        </div>
      </div>`;
    document.body.insertAdjacentHTML('beforeend', html);
    this.zone = document.getElementById('hud-zone')!;
    this.debug = document.getElementById('hud-debug')!;
    this.overlay = document.getElementById('hud-overlay')!;
  }

  /** Mostra a tela de pausa quando o mouse não está preso ao jogo. */
  setPaused(paused: boolean): void {
    this.overlay.classList.toggle('hidden', !paused);
  }

  onOverlayClick(fn: () => void): void {
    this.overlay.addEventListener('click', fn);
  }

  setZone(name: string): void {
    if (this.zone.textContent !== name) this.zone.textContent = name;
  }

  setDebug(text: string): void {
    this.debug.textContent = text;
  }
}
