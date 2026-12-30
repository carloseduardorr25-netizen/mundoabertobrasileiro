import * as THREE from 'three';
import type { Esqueleto } from './esqueleto';

/** O que dá vida a quem joga: pisca, olha em volta, muda a cara e abre e fecha as mãos. */
export class Vida {
  private falta = 2;
  private pisca = -1;
  private olha = 0;
  private alvo = [0, 0];
  private t = 0;

  constructor(readonly e: Esqueleto) {}

  tick(dt: number, estado: string, cotoveloL: number, cotoveloR: number, aperta: [number, number] | null): void {
    const { e } = this;
    const caido = estado === 'caido' || estado === 'deita';
    this.t += dt;
    this.falta -= dt;
    if (this.falta < 0) {
      this.pisca = 0;
      this.falta = Math.random() < 0.15 ? 0.3 : 2 + Math.random() * 3.5;
    }
    if (this.pisca >= 0) {
      this.pisca += dt / 0.17;
      e.pisca = Math.sin(Math.min(1, this.pisca) * Math.PI) ** 0.7;
      if (this.pisca >= 1) this.pisca = -1;
    } else e.pisca = caido ? 1 : 0;
    // os olhos pulam de um lugar para outro, e não deslizam
    if ((this.olha -= dt) < 0) {
      this.olha = 0.7 + Math.random() * 2.4;
      const longe = Math.random() < 0.3 ? 0.3 : 0.08;
      this.alvo = [(Math.random() * 2 - 1) * longe, (Math.random() * 2 - 1) * longe * 0.4];
    }
    const r = Math.min(1, dt * 28);
    e.olhar[0] += (this.alvo[0] - e.olhar[0]) * r;
    e.olhar[1] += (this.alvo[1] - e.olhar[1]) * r;
    // cara: tranquilo quase sempre; correndo abre a boca para respirar; montado aperta os olhos do vento
    const corre = estado === 'anda' ? THREE.MathUtils.smoothstep(-Math.min(cotoveloL, cotoveloR), 0.8, 1.4) : 0;
    const m = Math.min(1, dt * 5);
    const vai = (de: number, para: number) => de + (para - de) * m;
    const c = e.cara;
    c.abre = vai(c.abre, corre * (0.42 + 0.2 * Math.sin(this.t * 7)));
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
