import * as THREE from 'three';
import { inteiro, num, type Dados } from '../core/Salvo';
import type { GameClock } from '../core/GameClock';
import type { Player } from '../player/Player';
import type { Needs } from '../economy/Needs';
import { APARELHOS, COMECO, GOLPES_NOVOS, SERIES, type Aparelho } from './dados';

const { clamp, lerp } = THREE.MathUtils;
export type Fisico = 'magro' | 'normal' | 'forte' | 'gordo';

/** Fome que o corpo gasta por hora, em gordura: comer o de sempre mantém o peso. */
const GASTA = 0.2;
const VIRA_GORDURA = 0.068;

/**
 * O corpo de quem joga: músculo, gordura e fôlego (0 a 100), que mudam devagar com o treino, a comida
 * e o descuido, e a barra de fôlego de agora, que gasta correndo e pedalando.
 */
export class Corpo {
  musculo = COMECO.musculo;
  gordura = COMECO.gordura;
  folego = COMECO.folego;
  /** Séries feitas hoje. */
  series = 0;
  private dia = 0;
  /** Horas desde o último treino. */
  parado = 0;
  /** Treinos bons no saco de pancada: abrem os golpes novos. */
  noSaco = 0;
  /** Quanto fôlego sobra agora (0 a 1) e se está sem ar (só volta a correr quando recupera um pouco). */
  gas = 1;
  semAr = false;
  usando = 0;
  /** Modo desenvolvedor: não cansa. */
  imortal = false;

  constructor(private o: { player: () => Player; needs: Needs; clock: GameClock }) {
    o.needs.comeu = (n) => (this.gordura = clamp(this.gordura + n * VIRA_GORDURA, 0, 100));
  }

  get fisico(): Fisico {
    return this.gordura >= 58 ? 'gordo' : this.musculo >= 50 ? 'forte' : this.gordura < 14 && this.musculo < 30 ? 'magro' : 'normal';
  }
  get peso(): number {
    return 58 + this.musculo * 0.2 + this.gordura * 0.36;
  }
  /** Quantos golpes novos já sabe (0 a 3). */
  get golpes(): number {
    return GOLPES_NOVOS.filter((g) => this.noSaco >= g.treinos).length;
  }
  /** Quanto o soco fica mais forte. */
  get forca(): number {
    return 1 + Math.max(0, this.musculo - COMECO.musculo) / 130;
  }
  /** Correr, pedalar e nadar: até 20% mais rápido com fôlego, mais lento com muita gordura. */
  get rapidez(): number {
    const f = 1 + (Math.max(0, this.folego - COMECO.folego) / 80) * 0.2 - (Math.max(0, this.gordura - 50) / 50) * 0.13;
    return this.semAr ? Math.min(f, 0.72) : f;
  }
  get cansado(): boolean {
    return this.series >= SERIES;
  }

  /** Uma série terminada (`bem`: 0 a 1; `tudo`: no saco, acertou as três sequências). Diz o que mudou. */
  treinou(a: Aparelho, bem: number, tudo = false): { texto: string; golpe: string | null } {
    const d = APARELHOS[a];
    const antes = { m: this.musculo, f: this.folego, g: this.gordura, q: this.fisico };
    // (no começo rende mais; perto do limite, menos)
    const ainda = (v: number) => 1.25 - v / 110;
    this.musculo = clamp(this.musculo + d.musculo * bem * ainda(this.musculo), 0, 100);
    this.folego = clamp(this.folego + d.folego * bem * ainda(this.folego), 0, 100);
    this.gordura = clamp(this.gordura + d.gordura * bem, 4, 100);
    this.series++;
    this.parado = 0;
    const sabia = this.golpes;
    if (a === 'saco' && tudo) this.noSaco++;
    const mais = (n: number) => `+${n.toFixed(1).replace('.', ',')}`;
    const l: string[] = [];
    if (this.musculo - antes.m > 0.05) l.push(`Músculo ${mais(this.musculo - antes.m)}`);
    if (this.folego - antes.f > 0.05) l.push(`Fôlego ${mais(this.folego - antes.f)}`);
    if (antes.g - this.gordura > 0.05) l.push(`Gordura −${(antes.g - this.gordura).toFixed(1).replace('.', ',')}`);
    if (this.fisico !== antes.q) l.push(`seu corpo agora é ${this.fisico}`);
    this.mostra();
    return { texto: l.join(' · ') || 'Dessa vez não rendeu', golpe: this.golpes > sabia ? GOLPES_NOVOS[this.golpes - 1].nome : null };
  }

  /** O corpo na tela acompanha, em décimos. */
  mostra(): void {
    const m = Math.round(lerp(-2.5, 0, clamp(this.musculo / COMECO.musculo, 0, 1)) + Math.max(0, (this.musculo - COMECO.musculo) / 80) * 10);
    const g = Math.round(lerp(-3.5, 0, clamp(this.gordura / COMECO.gordura, 0, 1)) + Math.max(0, (this.gordura - COMECO.gordura) / 75) * 10);
    this.o.player().look.encorpa([m, g]);
  }

  private mostraT = 0;
  /** `dt` em segundos de verdade, `horas` do jogo; `esforco`: quanto do fôlego está usando (0 a 1). */
  update(dt: number, horas: number, esforco: number): void {
    const { needs, clock } = this.o;
    if (clock.day !== this.dia) (this.dia = clock.day), (this.series = 0);
    if (horas > 0) {
      this.parado += horas;
      this.gordura = clamp(this.gordura - GASTA * horas, needs.get('fome') < 8 ? 0 : 6, 100);
      if (needs.get('fome') < 8) this.musculo = Math.max(5, this.musculo - 0.16 * horas);
      // (dois dias sem treinar, vai secando devagar até o corpo de começo)
      if (this.parado > 48) {
        if (this.musculo > COMECO.musculo) this.musculo = Math.max(COMECO.musculo, this.musculo - 0.05 * horas);
        if (this.folego > COMECO.folego) this.folego = Math.max(COMECO.folego, this.folego - 0.05 * horas);
      }
    }
    if ((this.mostraT -= dt) <= 0) (this.mostraT = 2), this.mostra();
    if (this.imortal) return void ((this.gas = 1), (this.semAr = false), (this.usando = 0));
    if (esforco > 0 && !this.semAr) {
      this.usando = 1.2;
      this.gas = Math.max(0, this.gas - (dt * esforco) / (24 + this.folego * 0.42));
      if (this.gas <= 0) this.semAr = true;
    } else {
      this.usando = Math.max(0, this.usando - dt);
      this.gas = Math.min(1, this.gas + dt / (11 - this.folego * 0.04));
      if (this.gas > 0.3) this.semAr = false;
    }
  }
  /** A barra na tela: nula quando não precisa aparecer. */
  get barra(): number | null {
    return this.usando > 0 && this.gas < 0.985 || this.gas < 0.6 ? this.gas : null;
  }

  guarda(): Dados {
    return { musculo: this.musculo, gordura: this.gordura, folego: this.folego, series: this.series, dia: this.dia, parado: this.parado, noSaco: this.noSaco };
  }
  volta(d: Dados): void {
    this.musculo = num(d.musculo, COMECO.musculo, 0, 100);
    this.gordura = num(d.gordura, COMECO.gordura, 0, 100);
    this.folego = num(d.folego, COMECO.folego, 0, 100);
    this.series = inteiro(d.series, 0, 0, SERIES);
    this.dia = inteiro(d.dia, 0, 0);
    this.parado = num(d.parado, 0, 0, 1e5);
    this.noSaco = inteiro(d.noSaco, 0, 0, 999);
    this.gas = 1;
    this.semAr = false;
    this.mostra();
  }
}
