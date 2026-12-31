import type { Input } from './Input';
import { vibraNoControle } from './Vibra';

/** O que o jogo está mostrando agora: muda o que cada botão faz. */
export interface Momento {
  /** Tem menu, painel ou pausa aberto: o controle anda pelos botões da tela. */
  painel: boolean;
  mapa: boolean;
  /** Cena que se pula, conversa ou partida: os botões de confirmar valem, o de pausa não. */
  cena: boolean;
  dirigindo: boolean;
  armado: boolean;
}

/** Botões na ordem do padrão dos navegadores. */
const B = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, SELECT: 8, START: 9, L3: 10, R3: 11, CIMA: 12, BAIXO: 13, ESQ: 14, DIR: 15 } as const;
const FOLGA = 0.16;
/** Zona morta redonda, com a curva mais fina perto do meio. */
function alavanca(x: number, y: number): [number, number] {
  const l = Math.hypot(x, y);
  if (l < FOLGA) return [0, 0];
  const k = Math.min(1, (l - FOLGA) / (0.95 - FOLGA)) / l;
  return [x * k, y * k];
}

/**
 * Controle (joystick) no computador e no celular. Vira as mesmas teclas de sempre, então tudo que já
 * funciona no teclado funciona nele; nos menus, a cruzeta passa pelos botões e o A aperta.
 */
export class Controle {
  private antes: boolean[] = [];
  private teclas = new Map<string, string>();
  private correndo = false;
  private mexeu = false;
  private foco: HTMLElement | null = null;
  private repete = 0;
  private qual = -1;

  constructor(private input: Input, private momento: () => Momento, private chegou: () => void) {
    vibraNoControle(() => (this.qual >= 0 ? this.pad() : null));
    // quem voltou para o mouse ou para o toque não quer mais ver a marca do controle
    addEventListener('pointerdown', () => ((this.qual = -1), this.marca(null)), { capture: true });
  }

  private pad(): Gamepad | null {
    try {
      const l = [...(navigator.getGamepads?.() ?? [])].filter((g): g is Gamepad => !!g?.connected);
      return l.find((g) => g.index === this.qual) ?? l[0] ?? null;
    } catch {
      return null; // a página não deixa usar o controle
    }
  }

  /** Aperta ou solta uma tecla de mentira, do mesmo jeito que o teclado. */
  private tecla(code: string, desce: boolean): void {
    if (/^(Mouse|Tiro)/.test(code)) return desce ? this.input.press(code) : this.input.release(code);
    window.dispatchEvent(new KeyboardEvent(desce ? 'keydown' : 'keyup', { code, key: code === 'Space' ? ' ' : code.replace(/^Key|^Digit/, ''), bubbles: true, cancelable: true }));
  }
  private segura(dono: string, code: string | null): void {
    const era = this.teclas.get(dono);
    if (era === code || (!era && !code)) return;
    if (era) this.tecla(era, false);
    if (code) this.tecla(code, true), this.teclas.set(dono, code);
    else this.teclas.delete(dono);
  }

  update(dt: number): void {
    const g = this.pad();
    if (!g) {
      if (this.teclas.size || this.mexeu) this.solta();
      return;
    }
    const v = (i: number) => g.buttons[i]?.value ?? 0;
    const baixo = g.buttons.map((b, i) => (i === B.LT || i === B.RT ? b.value > 0.3 : b.pressed));
    const [lx, ly] = alavanca(g.axes[0] ?? 0, g.axes[1] ?? 0);
    const [rx, ry] = alavanca(g.axes[2] ?? 0, g.axes[3] ?? 0);
    if (this.qual !== g.index) {
      if (!baixo.some(Boolean) && !lx && !ly && !rx && !ry) return;
      this.qual = g.index;
      this.chegou();
    }
    const m = this.momento();
    const novo = (i: number) => !!baixo[i] && !this.antes[i];
    this.antes = this.antes.length ? this.antes : baixo.map(() => false);

    // ---- andar e olhar
    if (m.painel) {
      this.anda(0, 0, false);
    } else {
      if (novo(B.L3)) this.correndo = !this.correndo;
      if (Math.hypot(lx, ly) < 0.2) this.correndo = false;
      // dirigindo, os gatilhos aceleram e freiam na medida em que se aperta
      const gas = v(B.RT) - v(B.LT);
      this.anda(lx, m.dirigindo && Math.abs(gas) > 0.05 ? gas : -ly, this.correndo || !!baixo[B.LB]);
      const mira = m.armado && baixo[B.LT] ? 0.55 : 1;
      if (rx || ry) this.input.addLook(rx * Math.abs(rx) ** 0.5 * 1050 * dt * mira, ry * Math.abs(ry) ** 0.5 * 720 * dt * mira);
    }
    if (m.mapa) {
      this.segura('mx', lx > 0.35 ? 'KeyD' : lx < -0.35 ? 'KeyA' : null);
      this.segura('my', ly > 0.35 ? 'KeyS' : ly < -0.35 ? 'KeyW' : null);
      this.segura('zoom', ry < -0.35 ? 'Equal' : ry > 0.35 ? 'Minus' : null);
    } else for (const k of ['mx', 'my', 'zoom']) this.segura(k, null);

    // ---- botões da tela
    const [dx, dy] = [(baixo[B.DIR] ? 1 : 0) - (baixo[B.ESQ] ? 1 : 0), (baixo[B.BAIXO] ? 1 : 0) - (baixo[B.CIMA] ? 1 : 0)];
    const cruzeta = [B.CIMA, B.BAIXO, B.ESQ, B.DIR].some(novo);
    const pelaTela = m.painel || (m.cena && (!!this.foco || (cruzeta && this.botoes().length > 0)));
    if (this.foco && (!pelaTela || !this.vale(this.foco))) this.marca(null);
    if (pelaTela) {
      const [ax, ay] = m.painel && !m.mapa && !dx && !dy ? [Math.abs(lx) > 0.6 ? Math.sign(lx) : 0, Math.abs(ly) > 0.6 ? Math.sign(ly) : 0] : [dx, dy];
      this.repete -= dt;
      if (!ax && !ay) this.repete = 0;
      else if (this.repete <= 0) {
        this.repete = this.repete === 0 ? 0.38 : 0.13;
        this.passeia(ax, ay);
      }
      if (!this.foco && m.painel && !m.mapa) this.marca(this.principal());
      if (ry && m.painel && !m.mapa) this.rola(ry * 900 * dt);
      if (novo(B.A) && this.foco) this.aperta();
      else if (novo(B.A) && !m.painel) this.toca('Space');
      if (novo(B.B) || novo(B.START)) this.toca('Escape');
      if (novo(B.SELECT) && m.mapa) this.toca('KeyM');
      for (const k of [...this.teclas.keys()]) if (k.startsWith('b')) this.segura(k, null);
      this.antes = baixo;
      return;
    }

    // ---- botões do jogo
    const mapa: [number, string | null][] = [
      [B.A, 'Space'], [B.X, 'KeyE'], [B.Y, 'KeyR'],
      [B.B, m.cena ? 'Escape' : m.dirigindo ? 'Space' : m.armado ? null : 'KeyX'],
      [B.RB, m.dirigindo ? 'KeyG' : 'KeyF'],
      [B.RT, m.dirigindo ? null : 'Tiro'], [B.LT, !m.dirigindo && m.armado ? 'Mouse2' : null],
      [B.SELECT, 'KeyM'], [B.START, 'Escape'], [B.R3, 'KeyQ'], [B.CIMA, 'KeyI'], [B.BAIXO, 'KeyN'], [B.DIR, 'Tab'], [B.ESQ, 'KeyP'],
    ];
    for (const [i, code] of mapa) this.segura(`b${i}`, baixo[i] ? (this.teclas.get(`b${i}`) ?? (this.antes[i] ? null : code)) : null);
    this.antes = baixo;
  }

  private toca(code: string): void {
    this.tecla(code, true);
    this.tecla(code, false);
  }
  private anda(x: number, y: number, corre: boolean): void {
    const agora = !!x || !!y;
    if (agora || this.mexeu) this.input.setVirtualMove(x, y, corre && agora);
    this.mexeu = agora;
  }
  private solta(): void {
    for (const k of [...this.teclas.keys()]) this.segura(k, null);
    this.anda(0, 0, false);
    this.marca(null);
    this.antes = [];
    this.qual = -1;
  }

  // ---------------------------------------------------------------- andar pelos botões da tela
  private vale(e: HTMLElement): boolean {
    if (!e.isConnected || (e as HTMLButtonElement).disabled) return false;
    const r = e.getBoundingClientRect();
    return r.width > 4 && r.height > 4 && getComputedStyle(e).visibility !== 'hidden';
  }
  private botoes(): HTMLElement[] {
    // o que está por cima de tudo é o que vale; dentro dele, tudo que se aperta
    const camadas = [...document.querySelectorAll<HTMLElement>('.panel:not(.hidden), #hud-overlay:not(.hidden)')].filter((q) => q.getClientRects().length);
    const alto = (q: HTMLElement) => +getComputedStyle(q).zIndex || 0;
    const raiz = camadas.sort((a, b) => alto(a) - alto(b)).pop() ?? document.body;
    return [...raiz.querySelectorAll<HTMLElement>('button, input[type=range], [role=button]')].filter((e) => !e.closest('.touch-ui, .tbtn, .minimap') && this.vale(e));
  }
  private principal(): HTMLElement | null {
    const l = this.botoes();
    return l.find((e) => e.matches('.ov-ir')) ?? l.find((e) => !e.matches('.panel-close, .leave')) ?? l[0] ?? null;
  }
  private marca(e: HTMLElement | null): void {
    if (e === this.foco) return;
    this.foco?.classList.remove('no-controle');
    this.foco = e;
    if (!e) return;
    e.classList.add('no-controle');
    e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  private passeia(dx: number, dy: number): void {
    const { foco } = this;
    if (!foco) return this.marca(this.principal());
    if (dx && foco instanceof HTMLInputElement) {
      foco.value = String(+foco.value + dx * (+foco.step || 1));
      foco.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    const a = foco.getBoundingClientRect();
    let melhor: HTMLElement | null = null;
    let nota = Infinity;
    for (const e of this.botoes()) {
      if (e === foco) continue;
      const r = e.getBoundingClientRect();
      // quanto anda no rumo pedido e quanto sai para o lado (botões na mesma linha não saem nada)
      const vai = dx ? (r.left + r.right - a.left - a.right) / 2 * dx : (r.top + r.bottom - a.top - a.bottom) / 2 * dy;
      if (vai < 4) continue;
      const sai = dx ? Math.max(0, r.top - a.bottom, a.top - r.bottom) : Math.max(0, r.left - a.right, a.left - r.right);
      const meio = dx ? Math.abs(r.top + r.bottom - a.top - a.bottom) / 2 : Math.abs(r.left + r.right - a.left - a.right) / 2;
      const n = vai + sai * 4 + meio * 0.3;
      if (n < nota) (nota = n), (melhor = e);
    }
    if (melhor) this.marca(melhor);
  }
  private rola(d: number): void {
    let e: HTMLElement | null = this.foco;
    while (e && !(e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY))) e = e.parentElement;
    e?.scrollBy(0, d);
  }
  private aperta(): void {
    const e = this.foco!;
    e.click();
    // a lista pode ter sido redesenhada: fica no botão que está no mesmo lugar
    if (this.vale(e)) return;
    const r = e.getBoundingClientRect();
    this.marca(null);
    if (!r.width) return;
    const outro = this.botoes().sort((a, b) => Math.abs(a.getBoundingClientRect().top - r.top) - Math.abs(b.getBoundingClientRect().top - r.top))[0];
    if (outro) this.marca(outro);
  }
}
