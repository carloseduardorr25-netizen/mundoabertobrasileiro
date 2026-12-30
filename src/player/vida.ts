import * as THREE from 'three';
import type { Esqueleto } from './esqueleto';

let ate = 0;
let quem: Vida | null = null;
let dele = 0;
const LA = new THREE.Vector3();
const AQUI = new THREE.Vector3();
const OLHOS = new THREE.Vector3(0, 0.163, 0.07);

/** O que dá vida ao rosto: pisca, olha em volta, muda a cara e (em quem joga) abre e fecha as mãos. */
export class Vida {
  private falta = 2;
  private pisca = -1;
  private olha = 0;
  private alvo = [0, 0];
  private t = 0;

  /** A cabeça de quem joga, no mundo: quem está perto olha para ela. */
  static readonly alvo = new THREE.Vector3(0, -999, 0);
  /** Alguém acabou de falar por escrito na tela: mexe a boca quem está mais perto, de frente. */
  static disse(segundos: number): void {
    ate = performance.now() + segundos * 1000;
    quem = null;
  }
  /** Segundos de boca mexendo que ainda faltam. */
  falando = 0;
  private relogio = performance.now() + Math.random() * 400;
  private viu = false;
  private pensa = 0;
  private humor = Math.random();

  constructor(readonly e: Esqueleto) {}

  /** O rosto das outras pessoas, que anda sozinho: pisca, olha para quem chega perto e mexe a boca falando. */
  sozinho(cabeca: THREE.Object3D): void {
    const agora = performance.now();
    const dt = Math.min(0.1, (agora - this.relogio) / 1000);
    if (dt <= 0.004) return;
    this.relogio = agora;
    this.piscadas(dt);
    if ((this.pensa -= dt) < 0) {
      this.pensa = 0.2;
      LA.copy(Vida.alvo);
      const d = LA.distanceTo(AQUI.setFromMatrixPosition(cabeca.matrixWorld));
      this.viu = d < 4 && d > 0.3;
      if (this.viu && agora < ate && d < 3.2 && (!quem || d < dele)) (quem = this), (dele = d);
      if (this.viu) {
        cabeca.worldToLocal(LA).sub(OLHOS);
        const [x, y] = [Math.atan2(LA.x, LA.z), Math.atan2(LA.y, Math.hypot(LA.x, LA.z))];
        this.viu = Math.abs(x) < 0.75;
        if (this.viu) this.alvo = [THREE.MathUtils.clamp(x, -0.42, 0.42), THREE.MathUtils.clamp(y, -0.2, 0.2)];
      }
    }
    if (!this.viu) this.passeia(dt);
    this.gira(dt);
    this.t += dt;
    const c = this.e.cara;
    const fala = this.falando > 0 || (quem === this && agora < ate);
    this.falando -= dt;
    const m = Math.min(1, dt * (fala ? 16 : 6));
    c.abre += ((fala ? 0.12 + 0.5 * Math.abs(Math.sin(this.t * 9.1) * Math.sin(this.t * 5.3 + 1)) : 0) - c.abre) * m;
    c.sorri += ((this.viu ? 0.42 : 0.1) + this.humor * 0.2 - (fala ? 0.15 * Math.sin(this.t * 6) : 0) - c.sorri) * m;
    c.testa += ((fala ? 0.35 * Math.sin(this.t * 2.3) : this.viu ? 0.16 : -0.04) - c.testa) * m;
  }

  private piscadas(dt: number, caido = false): void {
    this.falta -= dt;
    if (this.falta < 0) {
      this.pisca = 0;
      this.falta = Math.random() < 0.15 ? 0.3 : 2 + Math.random() * 3.5;
    }
    if (this.pisca >= 0) {
      this.pisca += dt / 0.17;
      this.e.pisca = Math.sin(Math.min(1, this.pisca) * Math.PI) ** 0.7;
      if (this.pisca >= 1) this.pisca = -1;
    } else this.e.pisca = caido ? 1 : 0;
  }
  /** Os olhos pulam de um lugar para outro, e não deslizam. */
  private passeia(dt: number): void {
    if ((this.olha -= dt) >= 0) return;
    this.olha = 0.7 + Math.random() * 2.4;
    const longe = Math.random() < 0.3 ? 0.3 : 0.08;
    this.alvo = [(Math.random() * 2 - 1) * longe, (Math.random() * 2 - 1) * longe * 0.4];
  }
  private gira(dt: number): void {
    const r = Math.min(1, dt * 28);
    for (const k of [0, 1]) this.e.olhar[k] += (this.alvo[k] - this.e.olhar[k]) * r;
  }

  tick(dt: number, estado: string, cotoveloL: number, cotoveloR: number, aperta: [number, number] | null): void {
    const { e } = this;
    const caido = estado === 'caido' || estado === 'deita';
    this.t += dt;
    this.piscadas(dt, caido);
    this.passeia(dt);
    this.gira(dt);
    // cara: tranquilo quase sempre; correndo abre a boca para respirar; montado aperta os olhos do vento
    const corre = estado === 'anda' ? THREE.MathUtils.smoothstep(-Math.min(cotoveloL, cotoveloR), 0.8, 1.4) : 0;
    const m = Math.min(1, dt * 5);
    const vai = (de: number, para: number) => de + (para - de) * m;
    const c = e.cara;
    this.falando -= dt;
    if (this.falando > 0) c.abre += (0.12 + 0.5 * Math.abs(Math.sin(this.t * 9.1) * Math.sin(this.t * 5.3 + 1)) - c.abre) * Math.min(1, dt * 16);
    else c.abre = vai(c.abre, corre * (0.42 + 0.2 * Math.sin(this.t * 7)));
    c.testa = vai(c.testa, corre ? -0.35 * corre : 0.12 * Math.sin(this.t * 0.31) - 0.05);
    c.sorri = vai(c.sorri, corre ? 0 : estado === 'monta' ? 0.5 : 0.18 + 0.18 * Math.sin(this.t * 0.23));
    c.aperta = vai(c.aperta, corre ? 0.16 : estado === 'monta' ? 0.24 : 0.02);
    // correndo o cotovelo dobra e o punho fecha; no volante, no guidão e na arma, sempre fechado
    const de = (q: number) => (estado === 'monta' ? 0.92 : estado === 'anda' ? 0.12 + 0.7 * THREE.MathUtils.smoothstep(-q, 0.65, 1.3) : estado === 'nada' || estado === 'voo' || estado === 'senta' || estado === 'deita' ? 0 : 0.1);
    const mao = aperta ? [aperta[1], aperta[0]] : [de(cotoveloL), de(cotoveloR)];
    const k = Math.min(1, dt * 10);
    for (const l of [0, 1]) e.fecha[l] += (mao[l] - e.fecha[l]) * k;
  }
}
