import type { CtxServico } from '../../world/servicos/Planta';
import { VIDA } from './dados';

const CORACAO = '<svg viewBox="0 0 24 24"><path d="M12 20.5S3.5 15.4 3.5 9.3A4.6 4.6 0 0 1 12 6.8a4.6 4.6 0 0 1 8.5 2.5c0 6.1-8.5 11.2-8.5 11.2z"/></svg>';

/** A vida de quem joga: a barra na tela, a beirada vermelha quando apanha e a volta devagar. */
export class Vida {
  agora = VIDA.cheia;
  private semApanhar = 99;
  private barra: HTMLElement;
  private cheia: HTMLElement;
  private beirada: HTMLElement;
  private seta: HTMLElement;
  private dor = 0;
  private mostra = 0;

  constructor(private ctx: CtxServico) {
    this.barra = document.createElement('div');
    this.barra.className = 'vida';
    this.barra.hidden = true;
    this.barra.innerHTML = `${CORACAO}<span><i></i></span>`;
    this.cheia = this.barra.querySelector('i')!;
    const topo = document.querySelector('.hud-top-right');
    topo?.insertBefore(this.barra, topo.querySelector('.procurado'));
    this.beirada = document.createElement('div');
    this.beirada.className = 'ferido';
    this.seta = document.createElement('i');
    this.beirada.appendChild(this.seta);
    document.body.appendChild(this.beirada);
  }

  get caiu(): boolean {
    return this.agora <= 0;
  }
  /** Perde vida; `lado` = de que lado da tela veio (rad, 0 = da frente). Devolve se acabou. */
  leva(n: number, lado: number | null = null): boolean {
    if (this.caiu || this.ctx.needs?.imortal) return false;
    this.agora = Math.max(0, this.agora - n);
    this.semApanhar = 0;
    this.dor = Math.min(1, this.dor + 0.35 + n / 50);
    this.seta.style.opacity = lado === null ? '0' : '1';
    if (lado !== null) this.seta.style.transform = `rotate(${lado}rad)`;
    return this.caiu;
  }
  enche(n: number = VIDA.cheia): void {
    this.agora = n;
    this.semApanhar = 99;
    this.dor = 0;
  }

  update(dt: number, perigo: boolean): void {
    this.semApanhar += dt;
    if (!this.caiu && this.agora < VIDA.cheia && this.semApanhar > VIDA.espera) this.agora = Math.min(VIDA.cheia, this.agora + VIDA.volta * dt);
    this.dor = Math.max(0, this.dor - dt * 0.9);
    const k = this.agora / VIDA.cheia;
    this.mostra = perigo || k < 1 ? 3 : this.mostra - dt;
    const some = this.mostra <= 0;
    if (this.barra.hidden !== some) this.barra.hidden = some;
    const w = `${Math.round(k * 100)}%`;
    if (this.cheia.style.width !== w) {
      this.cheia.style.width = w;
      this.barra.classList.toggle('pouca', k < 0.35);
      this.barra.setAttribute('aria-label', `Vida: ${w}`);
    }
    const fraco = k < 0.35 && !this.caiu ? 0.45 + Math.sin(performance.now() / 260) * 0.15 : 0;
    const o = Math.max(this.dor, fraco).toFixed(2);
    if (this.beirada.style.opacity !== o) this.beirada.style.opacity = o;
    if (this.dor <= 0) this.seta.style.opacity = '0';
    void this.ctx;
  }
}
