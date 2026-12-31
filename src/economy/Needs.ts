import { saiDepois } from '../core/coleta';
import * as THREE from 'three';
import { num, type Dados } from '../core/Salvo';

export type NeedId = 'fome' | 'sede' | 'energia' | 'higiene' | 'calor' | 'diversao';

/** Nomes para o HUD. Em "calor", quanto MAIOR, pior. */
export const NEED_LABELS: Record<NeedId, string> = {
  fome: 'Fome',
  sede: 'Sede',
  energia: 'Energia',
  higiene: 'Higiene',
  calor: 'Calor',
  diversao: 'Diversão',
};

/** Algo no mundo que mexe numa necessidade enquanto o jogador está perto (TV, ventilador...). */
interface Source {
  need: NeedId;
  pos: THREE.Vector3;
  radius: number;
  /** Pontos por hora do jogo (negativo diminui). */
  perHour: number;
  active: () => boolean;
  direct?: boolean;
}

export interface NeedsContext {
  feet: THREE.Vector3;
  lying: boolean;
  sitting: boolean;
  /** Dentro de casa ou de uma loja (na sombra). */
  indoors: boolean;
  /** Na sombra de uma árvore. */
  sombra: boolean;
  /** 0 de noite, 1 ao meio-dia. */
  sun: number;
  working: boolean;
  /** Com o radinho de pilha na sacola. */
  radinho?: boolean;
}

/**
 * Necessidades do personagem (0 a 100). Fome, sede, energia, higiene e
 * diversão: 100 é ótimo. Calor: 0 é fresco, 100 é insuportável.
 * Taxas em pontos por hora do jogo (1 hora do jogo = 2 minutos reais).
 */
export class Needs {
  fome = 70;
  sede = 70;
  energia = 85;
  higiene = 80;
  calor = 40;
  diversao = 60;
  /** Modo desenvolvedor: sem fome, sede, sono nem calor. */
  imortal = false;
  enche(): void {
    this.fome = this.sede = this.energia = this.higiene = this.diversao = 100;
    this.calor = this.starving = 0;
  }
  /** Horas do jogo seguidas com fome ou sede zerada. */
  starving = 0;
  private sources: Source[] = [];
  private listeners: ((ev: NeedEvent) => void)[] = [];
  private flags = new Set<string>();

  /**
   * Fonte de necessidade numa área. Para "calor", `perHour` muda o alvo
   * (ventilador, sombra); com `direct`, muda o calor direto (água do chuveiro).
   */
  addSource(need: NeedId, pos: THREE.Vector3, radius: number, perHour: number, active: () => boolean, direct = false): void {
    const s = { need, pos, radius, perHour, active, direct };
    this.sources.push(s);
    saiDepois(this.sources, s);
  }

  onEvent(fn: (ev: NeedEvent) => void): void {
    this.listeners.push(fn);
  }
  private emit(ev: NeedEvent): void {
    for (const fn of this.listeners) fn(ev);
  }

  get(id: NeedId): number {
    return this[id];
  }

  /** Comeu: quanto de fome matou, mesmo de barriga cheia (engorda, ver corpo/Corpo.ts). */
  comeu: ((n: number) => void) | null = null;

  /** Soma (ou tira) pontos, limitando entre 0 e 100. */
  add(id: NeedId, amount: number): void {
    if (id === 'fome' && amount > 0) this.comeu?.(amount);
    this[id] = THREE.MathUtils.clamp(this[id] + amount, 0, 100);
  }

  /** Multiplicador de velocidade (fraqueza com fome, sede ou sono). */
  speedFactor(): number {
    let f = 1;
    if (this.energia < 15) f *= 0.75;
    if (this.fome < 10 || this.sede < 10) f *= 0.8;
    return f;
  }

  /** Avança `hours` horas do jogo. */
  update(hours: number, c: NeedsContext): void {
    if (this.imortal) return this.enche();
    if (hours <= 0) return;
    // dormindo, o tempo pode pular várias horas de uma vez: anda em passos de 15 min
    const steps = Math.max(1, Math.ceil(hours / 0.25));
    const h = hours / steps;
    for (let i = 0; i < steps; i++) this.step(h, c);
    this.checkThresholds();
  }

  private step(h: number, c: NeedsContext): void {
    const hot = this.calor > 70 ? 1.5 : 1;
    const sleeping = c.lying;
    this.add('fome', -3.5 * h * (sleeping ? 0.5 : 1) * (c.working ? 1.2 : 1));
    this.add('sede', -5 * h * hot * (sleeping ? 0.5 : 1));
    if (sleeping) this.add('energia', 11 * h);
    else this.add('energia', -(c.sitting ? 2.5 : 4.5) * h * (this.calor > 75 ? 1.25 : 1) * (this.diversao < 15 ? 1.2 : 1));
    this.add('higiene', -2.5 * h * hot * (c.working ? 1.4 : 1));
    this.add('diversao', -(c.radinho ? 1.3 : 2.5) * h);

    // calor: vai em direção a um "alvo" que depende do sol, da sombra e do vento
    let target = 25 + 55 * c.sun;
    if (c.indoors) target -= 15 * c.sun + 5;
    else if (c.sombra) target -= 18 * Math.min(1, c.sun * 1.5);
    let direct = 0;
    for (const s of this.sources) {
      if (!s.active()) continue;
      const d = Math.hypot(s.pos.x - c.feet.x, s.pos.z - c.feet.z);
      if (d > s.radius || Math.abs(s.pos.y - c.feet.y) > 3) continue;
      if (s.need !== 'calor') this.add(s.need, s.perHour * h);
      else if (s.direct) {
        // água fria: refresca na hora e o corpo molhado demora a esquentar
        direct += s.perHour * h;
        target = Math.min(target, 10);
      } else target += s.perHour; // ventilador: alvo mais fresco
    }
    target = THREE.MathUtils.clamp(target, 5, 95);
    this.calor += THREE.MathUtils.clamp(target - this.calor, -30 * h, 25 * h);
    if (direct) this.add('calor', direct);

    if (this.fome <= 0 || this.sede <= 0) this.starving += h;
    else this.starving = 0;
  }

  private checkThresholds(): void {
    const warn = (key: string, cond: boolean, ev: NeedEvent) => {
      if (cond && !this.flags.has(key)) {
        this.flags.add(key);
        this.emit(ev);
      } else if (!cond) this.flags.delete(key);
    };
    warn('fome', this.fome < 15, { kind: 'warn', text: 'Sua barriga tá roncando. Hora de comer alguma coisa!' });
    warn('sede', this.sede < 15, { kind: 'warn', text: 'Boca seca... bebe uma água!' });
    warn('energia', this.energia < 15, { kind: 'warn', text: 'Você tá morrendo de sono. Vá dormir!' });
    warn('higiene', this.higiene < 25, { kind: 'warn', text: 'Tá cheirando a suor. Toma um banho!' });
    warn('calor', this.calor > 80, { kind: 'warn', text: 'Que calor da peste! Procure uma sombra, um ventilador ou um picolé.' });
    warn('diversao', this.diversao < 15, { kind: 'warn', text: 'Que tédio... Vê uma TV, escuta um rádio, liga pra alguém.' });
    if (this.energia <= 0 && !this.flags.has('apagou')) {
      this.flags.add('apagou');
      this.emit({ kind: 'sleep' });
    } else if (this.energia > 0) this.flags.delete('apagou');
    if (this.starving >= 1 && !this.flags.has('desmaio')) {
      this.flags.add('desmaio');
      this.emit({ kind: 'faint' });
    } else if (this.starving < 1) this.flags.delete('desmaio');
  }

  guarda(): Dados {
    return { fome: this.fome, sede: this.sede, energia: this.energia, higiene: this.higiene, calor: this.calor, diversao: this.diversao, semComer: this.starving };
  }

  volta(d: Dados): void {
    for (const id of Object.keys(NEED_LABELS) as NeedId[]) this[id] = num(d[id], this[id], 0, 100);
    this.starving = num(d.semComer, 0, 0, 100);
    // (os avisos de fome, sede e sono valem de novo)
    this.flags.clear();
  }
}

export type NeedEvent = { kind: 'warn'; text: string } | { kind: 'sleep' } | { kind: 'faint' };
