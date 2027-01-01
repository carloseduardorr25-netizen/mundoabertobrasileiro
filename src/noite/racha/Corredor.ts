import * as THREE from 'three';
import { CharacterModel, SENTADO, type Look } from '../../player/CharacterModel';
import { twoWheels } from '../../vehicles/catalogo';
import type { Vehicle } from '../../vehicles/Vehicle';
import type { Mundo } from '../mundo';
import { TRAJETO, noTrajeto, progride, type Trajeto } from './pista';

const gira = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const entre = THREE.MathUtils.clamp;
/** Daqui para longe ele anda em cima do trajeto, sem física (as ruas de lá podem nem estar montadas). */
const LONGE = 85;
/** Até onde dá para sair do meio da rua (m). */
const BEIRA = 3.5;

/** Alguém correndo no racha: o veículo, quem dirige e o jeito de pilotar. */
export class Corredor {
  s: number;
  chegou = false;
  /** Esperando a largada. */
  espera = true;
  private lado: number;
  private alvo: number;
  private solto = false;
  private vel = 0;
  private corpo: CharacterModel;
  /** A faixa em que ele gosta de andar: na arrancada, a dele; na volta, mais perto do meio. */
  private casa: number;

  constructor(
    private w: Mundo,
    readonly v: Vehicle,
    readonly t: Trajeto,
    look: Look,
    lado: number,
    atras: number,
    /** Velocidade que ele alcança (m/s) e a força do motor (1 = a do veículo). */
    private topo: number,
    /** O quanto ele é bom (1 = o Rei): faz a curva mais depressa e espera menos quem ficou para trás. */
    private pe: number,
    private forca: number,
  ) {
    this.s = t.de - atras;
    this.lado = this.alvo = lado;
    this.casa = t === TRAJETO.reta ? lado : Math.sign(lado || 1) * 1.4;
    const m = (this.corpo = new CharacterModel(look));
    const { seat } = v.spec;
    m.group.position.set(seat.x, seat.y - SENTADO, seat.z);
    v.group.add(m.group);
    if (twoWheels(v.kind)) m.pose('monta', 1, () => m.monta(v.feito.apoio(seat)));
    else m.pose('senta', 1, () => m.sentaNoCarro());
    m.fazSombra(false);
    this.poe();
    v.piloto = { x: 0, y: 0, hand: true };
    v.racha = { forca, topo: topo / v.spec.max };
  }
  private poe(): void {
    const q = noTrajeto(this.t.c, this.s, this.lado);
    this.v.place(new THREE.Vector3(q.x, this.w.city.data.pisoEm(q.x, q.z) + 0.05, q.z), q.rumo);
  }

  /** `eu`: em que metro está quem joga (ele segura ou aperta um pouco, para a corrida ficar boa). */
  update(dt: number, eu: number): void {
    const { v, t, w } = this;
    const p = v.position;
    this.corpo.detalhe(p.distanceTo(w.camera.position) < (w.celular ? 7 : 14) ? 0 : 1);
    if (this.espera) return;
    const k = 1 + entre((eu - this.s) / 220, -0.05 - (1 - this.pe) * 0.7, 0.05);
    const topo = this.topo * k;
    v.racha = { forca: this.forca * k, topo: topo / v.spec.max };
    const longe = Math.hypot(p.x - w.camera.position.x, p.z - w.camera.position.z);
    const caiu = p.y < w.city.data.pisoEm(p.x, p.z) - 1.5;
    if (longe > LONGE - (this.solto ? 12 : 0) || caiu) {
      if (!this.solto) this.vel = v.speed;
      this.solto = true;
      this.vel += (Math.min(topo, this.curva(this.vel, topo)) - this.vel) * Math.min(1, dt * 0.8);
      this.s = Math.min(t.c.comp - 1, this.s + this.vel * dt);
      this.poe();
    } else {
      if (this.solto) (this.solto = false), (v.speed = this.vel);
      const g = progride(t.c, this.s, p);
      this.s = g.s;
      this.lado = g.lado;
      this.dirige(dt, topo);
    }
    if (this.s >= t.ate) this.chegou = true;
  }
  /** A velocidade boa para a curva que vem aí. */
  private curva(vel: number, topo: number): number {
    const { c } = this.t;
    const agora = noTrajeto(c, this.s).rumo;
    let quer = topo;
    for (const d of [6, 14, 24, 36, 50]) {
      const giro = Math.abs(gira(noTrajeto(c, this.s + d).rumo - agora));
      if (giro < 0.15) continue;
      const na = THREE.MathUtils.lerp(topo, 9.2 - (1 - this.pe) * 14, Math.min(1, giro / 0.9));
      quer = Math.min(quer, Math.sqrt(na * na + 2 * 6 * Math.max(0, d - 8)));
    }
    return this.s > this.t.ate + 25 ? Math.min(quer, Math.max(0, vel - 3)) : quer;
  }
  private dirige(dt: number, topo: number): void {
    const { v, t, w } = this;
    const p = v.position;
    const vel = v.speed;
    let quer = this.curva(vel, topo);
    // quem está na frente: passa pelo lado que tem mais lugar
    const [s, c] = [Math.sin(v.heading), Math.cos(v.heading)];
    let desvia = false;
    const olha = (x: number, z: number, larga: number, fundo: number, anda: number) => {
      const [dx, dz] = [x - p.x, z - p.z];
      const f = dx * s + dz * c - v.spec.half[2] - fundo;
      const l = -dx * c + dz * s;
      const perto = v.spec.half[0] + larga + 0.35;
      if (f < -2.5 || f > 5 + vel * 1.2 || Math.abs(l) > perto || anda > vel + 1) return;
      const dele = this.lado + l;
      const passa = perto + 0.35;
      const livres = [dele + passa, dele - passa].filter((q) => Math.abs(q) < BEIRA);
      if (livres.length) (this.alvo = livres.sort((a, b) => Math.abs(a - this.lado) - Math.abs(b - this.lado))[0]), (desvia = true);
      if (f < 2 + Math.max(0, vel - anda) * 0.5) quer = Math.min(quer, Math.max(2, anda - 0.5));
    };
    for (const q of w.garage.list) if (q !== v && !q.guardado) olha(q.position.x, q.position.z, q.spec.half[0], q.spec.half[2], q.speed * Math.cos(q.heading - v.heading));
    for (const q of w.transito.cars) olha(q.group.position.x, q.group.position.z, q.meia, q.tras, (q.hx * s + q.hz * c) * q.v);
    if (!desvia) this.alvo += (this.casa - this.alvo) * Math.min(1, dt * 0.35);
    const m = noTrajeto(t.c, this.s + v.spec.wheelBase + 3 + vel * 0.55, this.alvo);
    const dr = gira(Math.atan2(m.x - p.x, m.z - p.z) - v.heading);
    if (Math.abs(dr) > 0.8) quer = Math.min(quer, 5);
    v.piloto = {
      x: entre((-dr * 1.5 * (1 + Math.abs(vel) * 0.1)) / v.spec.steer, -1, 1),
      y: quer < 0.3 && vel < 0.5 ? 0 : entre((quer - vel) * 0.7, -1, 1),
      hand: quer < 0.3 && vel < 1,
    };
  }

  fim(): void {
    this.corpo.descarta();
    this.corpo.group.removeFromParent();
    this.v.piloto = null;
    this.v.racha = null;
    this.w.garage.tira(this.v);
  }
}
