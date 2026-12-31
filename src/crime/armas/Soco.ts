import { vibra } from '../../core/Vibra';
import * as THREE from 'three';
import type { CharacterModel } from '../../player/CharacterModel';
import type { Arsenal, Corpo } from './Arsenal';
import { CHEGA, GOLPES, poseDeBriga } from './golpes';

/** Até onde o corpo se vira sozinho para quem está perto (m). */
const PERTO = 2.4;
/** Quanto tempo as mãos ficam levantadas depois do último golpe (s). */
const GUARDA = 1.3;

const { clamp } = THREE.MathUtils;
const giro = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Brigar com as mãos: os golpes se emendam, um a cada toque (três de começo e três que a academia ensina). */
export class Soco {
  /** Golpe de agora (−1 = nenhum) e em que parte dele está (0 a 1). */
  private g = -1;
  private k = 0;
  private bateu = false;
  private pediu = false;
  private ultimo = -1;
  private parado = 9;
  /** 0 = braços soltos, 1 = guarda levantada. */
  private guarda = 0;
  private alvo: Corpo | null = null;
  private fechou = false;

  constructor(private a: Arsenal) {}

  get batendo(): boolean {
    return this.g >= 0;
  }

  /** Dá para brigar aqui? (na rua ou em casa, a pé e de mãos vazias) */
  get pode(): boolean {
    const { c } = this.a;
    const { player } = c.ctx;
    return !(c.preso || c.filmando || c.escolhendo || this.a.vida.caiu || c.m.ocupado() || c.m.interiores.dentro || player.anchor || player.montaria || player.flying || player.carregando || c.m.garage.driving);
  }

  da(): void {
    if (!this.pode) return;
    // (tocando depressa, um golpe emenda no outro)
    if (this.batendo) this.pediu = true;
    else this.comeca();
  }

  private comeca(): void {
    const { player, audio } = this.a.c.ctx;
    this.g = this.parado < 0.7 ? (this.ultimo + 1) % (3 + (this.a.c.ctx.corpo?.golpes ?? 0)) : 0;
    this.ultimo = this.g;
    this.k = 0;
    this.bateu = this.pediu = false;
    this.alvo = this.procura(PERTO, 1.5);
    audio.arma('vento', player.position);
  }

  /** Quem está na frente, mais perto, sem parede no meio. */
  private procura(ate: number, abre: number): Corpo | null {
    const { c } = this.a;
    const p = c.ctx.player.feet();
    let melhor: Corpo | null = null;
    let d = ate;
    for (const q of this.a.corpos()) {
      const l = Math.hypot(q.x - p.x, q.z - p.z);
      if (q.coisa || l >= d || Math.abs(q.y - p.y) > 1) continue;
      if (Math.abs(giro(Math.atan2(q.x - p.x, q.z - p.z) - c.ctx.player.facing)) > abre) continue;
      if (!c.policia.livre(p.x, p.y + 1.2, p.z, q.x, q.y + 1.2, q.z)) continue;
      [melhor, d] = [q, l];
    }
    return melhor;
  }

  update(dt: number): void {
    const { player } = this.a.c.ctx;
    if (!this.pode) this.larga();
    this.parado += dt;
    if (this.batendo) {
      this.parado = 0;
      const { dura } = GOLPES[this.g];
      if (this.alvo && this.k < CHEGA) {
        const p = player.feet();
        player.facing += giro(Math.atan2(this.alvo.x - p.x, this.alvo.z - p.z) - player.facing) * Math.min(1, dt * 18);
        // (um pouco longe: um passo à frente junto com o golpe)
        player.avanca = clamp((Math.hypot(this.alvo.x - p.x, this.alvo.z - p.z) - 0.95) * 7, 0, 4.5);
      } else player.avanca = 0;
      this.k += dt / dura;
      if (!this.bateu && this.k >= CHEGA) this.acerta();
      if (this.k >= 1) {
        this.g = -1;
        if (this.pediu) this.comeca();
      }
    }
    player.batendo = this.batendo;
    const quer = this.batendo || this.parado < GUARDA ? 1 : 0;
    this.guarda += (quer - this.guarda) * Math.min(1, dt * (quer ? 20 : 6));
    if (this.guarda < 0.01) this.guarda = 0;
  }

  private acerta(): void {
    this.bateu = true;
    const { c } = this.a;
    const q = this.procura(GOLPES[this.g].alcance, 1);
    if (!q) return;
    const de = c.ctx.player.feet();
    const dano = GOLPES[this.g].dano * (c.ctx.corpo?.forca ?? 1);
    c.ctx.audio.arma('soco', new THREE.Vector3(q.x, q.y + 1.4, q.z));
    this.a.tremor = Math.max(this.a.tremor, 0.22 + this.g * 0.06);
    vibra(0.45, 60);
    q.leva(dano, de, new THREE.Vector3(q.x, q.y + 1.45, q.z), true);
  }

  larga(): void {
    this.g = -1;
    this.pediu = false;
    this.alvo = null;
    this.parado = 9;
    const { player } = this.a.c.ctx;
    player.batendo = false;
    player.avanca = 0;
  }

  /** Depois da pose de andar: mãos na altura do queixo, e o golpe que está saindo. */
  noCorpo(m: CharacterModel, veloz: number): void {
    // (punho fechado enquanto a guarda está levantada)
    if (this.guarda > 0.05) m.aperta = [1, 1];
    else if (this.fechou) m.aperta = null;
    this.fechou = this.guarda > 0.05;
    if (this.guarda > 0) poseDeBriga(m, this.g, this.k, this.guarda, veloz);
  }
}
