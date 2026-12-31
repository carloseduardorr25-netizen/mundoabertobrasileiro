import { vibra } from '../../core/Vibra';
import * as THREE from 'three';
import type { CharacterModel } from '../../player/CharacterModel';
import type { Arsenal, Corpo } from './Arsenal';

type V3 = [number, number, number];
/** Quanto dura cada golpe (s), quanto tira de vida (de 100) e em que parte dele a mão chega. */
const GOLPES = [
  { nome: 'direto', dura: 0.34, dano: 13 },
  { nome: 'cruzado', dura: 0.4, dano: 16 },
  { nome: 'gancho', dura: 0.46, dano: 22 },
] as const;
const CHEGA = 0.42;
/** Até onde a mão alcança e até onde o corpo se vira sozinho para quem está perto (m). */
const ALCANCE = 1.5;
const PERTO = 2.4;
/** Quanto tempo as mãos ficam levantadas depois do último golpe (s). */
const GUARDA = 1.3;

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const suave = (t: number) => smoothstep(t, 0, 1);
const mix = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const giro = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Brigar com as mãos: três golpes que se emendam, um a cada toque. */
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
    this.g = this.parado < 0.7 ? (this.ultimo + 1) % GOLPES.length : 0;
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
    const q = this.procura(ALCANCE, 1);
    if (!q) return;
    const de = c.ctx.player.feet();
    const { dano } = GOLPES[this.g];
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
    const w = this.guarda;
    if (w <= 0) return;
    let e: V3 = [0.13, 1.37, 0.31];
    let d: V3 = [-0.13, 1.35, 0.22];
    let tronco = -0.18;
    let frente = 0.08;
    if (this.batendo) {
      const { k } = this;
      // arma, estica depressa e recolhe
      const arma = suave(clamp(k / 0.18, 0, 1)) * (1 - suave(clamp((k - 0.18) / 0.2, 0, 1)));
      const vai = suave(clamp((k - 0.16) / 0.26, 0, 1)) * (1 - suave(clamp((k - 0.52) / 0.48, 0, 1)));
      if (this.g === 0) {
        e = mix(mix(e, [0.17, 1.34, 0.16], arma), [0.0, 1.46, 0.7], vai);
        tronco += 0.2 * arma - 0.42 * vai;
      } else if (this.g === 1) {
        d = mix(mix(d, [-0.2, 1.33, 0.08], arma), [0.02, 1.46, 0.72], vai);
        tronco += -0.3 * arma + 0.85 * vai;
      } else {
        // o gancho vem de baixo e de lado
        const lado: V3 = [0.42, 1.24, 0.28];
        e = mix(mix(e, [0.32, 1.12, 0.06], arma), vai < 0.5 ? lado : mix(lado, [-0.05, 1.5, 0.56], (vai - 0.5) * 2), Math.min(1, vai * 2));
        tronco += 0.42 * arma - 0.75 * vai;
      }
      frente += 0.12 * vai;
    }
    m.hips.rotation.y += tronco * 0.4 * w;
    m.spine.rotation.y += tronco * 0.6 * w;
    m.spine.rotation.x += frente * w;
    m.head.rotation.y -= tronco * 0.9 * w;
    // parado, um pé fica na frente do outro e os joelhos dobram um pouco
    const p = w * clamp(1 - veloz / 1.2, 0, 1);
    m.legR.rotation.x -= 0.3 * p;
    m.kneeR.rotation.x += 0.3 * p;
    m.legL.rotation.x += 0.16 * p;
    m.kneeL.rotation.x += 0.24 * p;
    m.hips.position.y -= 0.035 * p;
    m.pega(e, d, w);
  }
}
