/** HUD do protótipo: título, área, dinheiro, ações disponíveis, avisos. */
export class Hud {
  private zone: HTMLElement;
  private debug: HTMLElement;
  private overlay: HTMLElement;
  private prompt: HTMLElement;
  private toastEl: HTMLElement;
  private fadeEl: HTMLElement;
  private toastTimer = 0;
  private lastPrompt = '';

  constructor(private touch: boolean) {
    const keys = touch
      ? ''
      : `<div class="keys"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> andar · <kbd>Shift</kbd> correr ·
          <kbd>Espaço</kbd> pular · <kbd>E</kbd>/<kbd>R</kbd> usar · mouse girar câmera ·
          <kbd>Z</kbd><kbd>C</kbd> girar sem mouse · rodinha zoom · <kbd>I</kbd> sacola · segure <kbd>T</kbd> acelerar o tempo</div>`;
    const html = `
      <div class="hud hud-top-left">
        <div class="title">VILA VERDE</div>
        <div class="subtitle">Fortaleza, 2004 · protótipo (etapa 5)</div>
        <div class="zone" id="hud-zone"></div>
      </div>
      <div class="hud hud-top-right">
        <div class="clock" id="hud-clock">07:30</div>
        <div class="date" id="hud-date"></div>
        <div class="money" id="hud-money">R$ 37,50</div>
        <div class="fiado" id="hud-fiado"></div>
        <div class="rent" id="hud-rent"></div>
        <div class="job" id="hud-job"></div>
      </div>
      <div class="hud hud-prompt" id="hud-prompt"></div>
      <div class="hud hud-toast" id="hud-toast"></div>
      <div class="hud hud-work" id="hud-work"></div>
      <div class="hud hud-bottom-left">
        ${keys}
        <div class="debug" id="hud-debug"></div>
      </div>
      <div class="fade" id="hud-fade"></div>
      <div class="overlay" id="hud-overlay">
        <div class="overlay-box">
          <h1>VILA VERDE</h1>
          <p>Você acabou de ficar desempregado e o aluguel de <b>R$ 150</b> vence em <b>7 dias</b>.</p>
          <p>Sua casa funciona toda (luz, TV, rádio, fogão, chuveiro, rede...). Na avenida tem a
            <b>bodega do Seu Zé</b> (compra e fiado) e a <b>Padaria Pão Quente</b>: peça emprego à Dona Fátima.</p>
          <p class="start">${touch ? 'Toque para começar' : 'Clique para jogar'}</p>
        </div>
      </div>`;
    document.body.insertAdjacentHTML('beforeend', html);
    this.zone = document.getElementById('hud-zone')!;
    this.debug = document.getElementById('hud-debug')!;
    this.overlay = document.getElementById('hud-overlay')!;
    this.prompt = document.getElementById('hud-prompt')!;
    this.toastEl = document.getElementById('hud-toast')!;
    this.fadeEl = document.getElementById('hud-fade')!;
  }

  setPaused(paused: boolean): void {
    this.overlay.classList.toggle('hidden', !paused);
  }

  onOverlayClick(fn: () => void): void {
    this.overlay.addEventListener('click', fn);
  }

  private clockEl?: HTMLElement;
  private dateEl?: HTMLElement;
  private rentEl?: HTMLElement;

  setClock(time: string, date: string, rent: string, late: boolean, fast: boolean): void {
    this.clockEl ??= document.getElementById('hud-clock')!;
    this.dateEl ??= document.getElementById('hud-date')!;
    this.rentEl ??= document.getElementById('hud-rent')!;
    const t = fast ? `${time} ⏩` : time;
    if (this.clockEl.textContent !== t) this.clockEl.textContent = t;
    if (this.dateEl.textContent !== date) this.dateEl.textContent = date;
    if (this.rentEl.textContent !== rent) this.rentEl.textContent = rent;
    this.rentEl.classList.toggle('late', late);
  }

  /** Dinheiro no bolso e quanto deve no fiado. */
  setMoney(money: string, fiado: string | null): void {
    document.getElementById('hud-money')!.textContent = money;
    const f = document.getElementById('hud-fiado')!;
    f.textContent = fiado ?? '';
    f.style.display = fiado ? '' : 'none';
  }

  setZone(name: string): void {
    if (this.zone.textContent !== name) this.zone.textContent = name;
  }

  setDebug(text: string): void {
    this.debug.textContent = text;
  }

  /** Mostra o nome do objeto e as ações (só no computador; no celular os botões mostram). */
  setPrompt(name: string | null, labels: string[]): void {
    const key = name ? name + labels.join('|') : '';
    if (key === this.lastPrompt) return;
    this.lastPrompt = key;
    if (!name || this.touch) {
      this.prompt.classList.remove('show');
      return;
    }
    this.prompt.replaceChildren();
    const title = document.createElement('div');
    title.className = 'prompt-name';
    title.textContent = name;
    this.prompt.appendChild(title);
    labels.forEach((l, i) => {
      const row = document.createElement('div');
      const k = document.createElement('kbd');
      k.textContent = i === 0 ? 'E' : 'R';
      row.append(k, ` ${l}`);
      this.prompt.appendChild(row);
    });
    this.prompt.classList.add('show');
  }

  /** Mensagem rápida no alto da tela. `seconds`: quanto tempo fica. */
  toast(text: string, seconds = 3.2): void {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('show'), seconds * 1000);
  }

  private workKey = '';
  /** Cartão do trabalho (pedido do freguês, o que está na mão). null esconde. */
  setWork(lines: string[] | null, patience: number | null): void {
    const el = document.getElementById('hud-work')!;
    const key = lines ? lines.join('|') + (patience === null ? '' : Math.round(patience * 50)) : '';
    if (key === this.workKey) return;
    this.workKey = key;
    el.classList.toggle('show', !!lines);
    document.body.classList.toggle('working', !!lines);
    el.replaceChildren();
    if (!lines) return;
    lines.forEach((l, i) => {
      const d = document.createElement('div');
      d.className = i === 0 ? 'work-head' : 'work-line';
      d.textContent = l;
      el.appendChild(d);
      if (i === 1 && patience !== null) {
        const bar = document.createElement('div');
        bar.className = 'work-bar';
        const fill = document.createElement('div');
        fill.style.width = `${Math.round(patience * 100)}%`;
        fill.className = patience < 0.3 ? 'low' : '';
        bar.appendChild(fill);
        el.appendChild(bar);
      }
    });
  }

  /** Linha do emprego (próximo turno). */
  setJob(text: string | null): void {
    const el = document.getElementById('hud-job')!;
    const t = text ?? '';
    if (el.textContent !== t) el.textContent = t;
  }

  /** Escurece a tela, mostra um texto e volta. */
  fade(text: string, after: () => void): void {
    this.fadeEl.textContent = text;
    this.fadeEl.classList.add('show');
    window.setTimeout(() => {
      after();
      this.fadeEl.classList.remove('show');
    }, 1800);
  }
}
