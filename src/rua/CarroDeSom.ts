import * as THREE from 'three';
import { cx, junta } from '../amizade/coisas';
import { MODELOS } from '../vehicles/catalogo';
import type { Carro } from '../vehicles/Transito';
import { foraDaVista, type MundoDaRua } from './gente';
import type { Promocao } from './Promocao';
import type { Nota } from '../core/Audio';

const boca = (x: number, y: number, z: number, frente: number): [THREE.BufferGeometry, string][] => [
  [new THREE.CylinderGeometry(0.23, 0.07, 0.4, 14, 1, true).rotateX((Math.PI / 2) * frente).translate(x, y, z), '#d9dde0'],
  [new THREE.CylinderGeometry(0.215, 0.06, 0.38, 14, 1, false).rotateX((Math.PI / 2) * frente).translate(x, y, z), '#5a6064'],
];
/** As cornetas e a placa em cima do teto. */
const teto = () => junta([
  [cx(1.25, 0.05, 0.08, 0, 0, 0.6), '#3a3f45'], [cx(1.25, 0.05, 0.08, 0, 0, -0.6), '#3a3f45'], [cx(1.2, 0.5, 1.15, 0, 0.05, 0), '#d8352a'], [cx(1.24, 0.09, 1.19, 0, 0.5, 0), '#f4c62a'], [cx(1.24, 0.06, 1.19, 0, 0.08, 0), '#f4c62a'],
  ...boca(-0.32, 0.3, 0.76, 1), ...boca(0.32, 0.3, 0.76, 1), ...boca(-0.32, 0.3, -0.76, -1), ...boca(0.32, 0.3, -0.76, -1),
]);
const JINGLE: Nota[] = [523, 659, 784, 659, 880, 784, 659, 784].map((f, i) => [f, i * 0.16, 0.15, 0.05, 'square']);

/** O carro de som: roda devagar pelas ruas perto de você anunciando a promoção do dia. */
export class CarroDeSom {
  carro: Carro | null = null;
  private m: THREE.Mesh | null = null;
  private falta = 70;
  private fala = 3;
  private k = 0;

  constructor(private w: MundoDaRua, private promo: Promocao) {}

  nasce(): boolean {
    const { transito, city, ctx } = this.w;
    const eu = ctx.player.position;
    const { rede } = city;
    for (let n = 0; n < 60; n++) {
      const a = Math.random() * Math.PI * 2;
      const r = 30 + Math.random() * 60;
      // de preferência na rua em que você está, para passar por perto
      const minha = n < 30 ? city.data.viaAt(eu.x, eu.z, 6) : null;
      const s = minha ? minha.s + (n % 2 ? r : -r) : 0;
      const h = minha ? { via: minha.via, s } : city.data.viaAt(eu.x + Math.sin(a) * r, eu.z + Math.cos(a) * r, 8);
      const t = h && !h.via.pedestre ? rede.trechos.find((q) => q.via === h.via && h.s > q.s0 + 6 && h.s < q.s1 - 6) : null;
      if (!t || t.a < 0 || t.b < 0 || t.comp < 30) continue;
      const p = { x: 0, z: 0, hx: 0, hz: 1 };
      rede.em(t.id * 2 + 1, h!.s - t.s0, 0, p as never);
      const vem = (eu.x - p.x) * p.hx + (eu.z - p.z) * p.hz > 0;
      if (!transito.vago(p.x, p.z) || !foraDaVista(this.w, p.x, p.z)) continue;
      const c = transito.cria('kombosa', '#f2efe6', t.id * 2 + (vem ? 1 : 0), vem ? h!.s - t.s0 : t.s1 - h!.s);
      if (!c) return false;
      c.jeito = 0.4;
      c.v = 3;
      this.carro = c;
      if (!this.m) (this.m = teto()), (this.m.name = 'carro de som');
      ctx.b.scene.add(this.m);
      return true;
    }
    return false;
  }
  tira(): void {
    this.m?.removeFromParent();
    this.carro = null;
  }
  update(dt: number, naRua: boolean): void {
    const { ctx, transito } = this.w;
    if (!dt) return;
    const c = this.carro;
    if (c && !transito.cars.includes(c)) return this.tira();
    if (!c) {
      if (!naRua || !this.promo.hoje || ctx.crime?.nivel || (this.falta -= dt) > 0) return;
      this.falta = this.nasce() ? 210 : 8;
      return;
    }
    const g = c.group;
    const alto = MODELOS.kombosa.spec.half[1] * 2 + 0.06;
    this.m!.quaternion.copy(g.quaternion);
    this.m!.position.set(0, alto, -0.2).applyQuaternion(g.quaternion).add(g.position);
    const d = g.position.distanceTo(ctx.player.position);
    if ((this.fala -= dt) > 0 || d > 55 || !this.promo.hoje) return;
    this.fala = 9;
    const partes = this.partes();
    ctx.audio.canta(JINGLE, Math.max(0, 1 - d / 55) ** 2);
    ctx.baloes?.diz(this, partes[this.k++ % partes.length], () => ({ x: g.position.x, y: g.position.y + alto + 0.6, z: g.position.z }), 5.5);
  }
  private partes(): string[] {
    const h = this.promo.hoje!;
    return [`Atenção, vizinhança! É hoje: ${h.pct}% de desconto!`, `É na ${h.nome}!`, `Tem ${h.de}!`, 'Só até as oito da noite. Corra, freguês!'];
  }
}
