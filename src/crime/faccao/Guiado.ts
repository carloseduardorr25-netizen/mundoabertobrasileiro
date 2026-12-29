import * as THREE from 'three';
import type { Caminho } from '../../trabalhos/entregas/Rota';
import type { Vehicle } from '../../vehicles/Vehicle';
import type { Crime } from '../Crime';
import { miudo } from '../Policia';

type P2 = { x: number; z: number };
const gira = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const entre = THREE.MathUtils.clamp;
/** Daqui para longe ele anda em cima do caminho, sem física (as ruas de lá podem nem estar montadas). */
const LONGE = 85;

/** Um veículo dirigido pelo jogo: segue as ruas até um lugar, freia nas curvas e atrás dos outros carros. */
export class Guiado {
  cam: Caminho | null;
  i = 0;
  /** Parado há quanto tempo (s), sem querer. */
  preso = 0;
  /** Mandado parar. */
  para = false;
  private s = 0;
  private solto = false;

  constructor(private c: Crime, readonly v: Vehicle, para: P2, public veloz: number, de?: P2) {
    const { rotas } = c.m;
    const p = de ?? v.position;
    this.cam = miudo(rotas.entre(rotas.perto(p.x, p.z), rotas.perto(para.x, para.z), { x: Math.sin(v.heading), z: Math.cos(v.heading) }));
    v.piloto = { x: 0, y: 0, hand: true };
  }

  /** Metros que faltam. */
  get falta(): number {
    return this.cam ? this.cam.comp - this.cam.l[this.i] : 0;
  }
  get chegou(): boolean {
    return this.falta < 5 && Math.abs(this.v.speed) < 0.6;
  }
  /** Um ponto do caminho a `s` metros do começo, e para que lado ele vai. */
  em(s: number): P2 & { rumo: number } {
    const c = this.cam!;
    let k = 1;
    while (k < c.pts.length - 1 && c.l[k] < s) k++;
    const [a, b] = [c.pts[k - 1], c.pts[k]];
    const t = entre((s - c.l[k - 1]) / (c.l[k] - c.l[k - 1] || 1), 0, 1);
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, rumo: Math.atan2(b.x - a.x, b.z - a.z) };
  }
  /** Põe o veículo no caminho, a `s` metros do começo. */
  poe(s: number): void {
    const q = this.em(s);
    this.s = s;
    this.v.place(new THREE.Vector3(q.x, this.c.m.city.data.pisoEm(q.x, q.z) + 0.05, q.z), q.rumo);
    this.acha();
  }
  private acha(): void {
    const c = this.cam!;
    const p = this.v.position;
    const d2 = (k: number) => (c.pts[k].x - p.x) ** 2 + (c.pts[k].z - p.z) ** 2;
    let m = 0;
    for (let k = 1; k < c.pts.length; k++) if (d2(k) < d2(m)) m = k;
    this.i = m;
  }
  fim(): void {
    this.v.piloto = null;
  }

  update(dt: number): void {
    const { v, cam: c } = this;
    if (!c || !v.piloto) return;
    const p = v.position;
    const { transito, camera, garage, city } = this.c.m;
    const longe = Math.hypot(p.x - camera.position.x, p.z - camera.position.z);
    const caiu = p.y < city.data.pisoEm(p.x, p.z) - 1.5;
    if (longe > LONGE + (this.solto ? -12 : 0) || caiu) {
      if (!this.solto || caiu) (this.acha(), (this.s = c.l[this.i]));
      this.solto = true;
      if (!this.para) this.s = Math.min(c.comp - 1, this.s + this.veloz * 0.9 * dt);
      this.poe(this.s);
      return;
    }
    if (this.solto) (this.solto = false), (v.speed = this.para ? 0 : this.veloz * 0.8);
    const d2 = (k: number) => (c.pts[k].x - p.x) ** 2 + (c.pts[k].z - p.z) ** 2;
    for (let k = this.i + 1; k < Math.min(c.pts.length, this.i + 14); k++) if (d2(k) < d2(this.i)) this.i = k;
    const vel = v.speed;
    const ate = c.l[this.i] + v.spec.wheelBase + 2.5 + vel * 0.5;
    let k = this.i;
    while (k < c.pts.length - 1 && c.l[k] < ate) k++;
    const dr = gira(Math.atan2(c.pts[k].x - p.x, c.pts[k].z - p.z) - v.heading);
    // curva à frente: devagar; fim do caminho: para
    let kk = k;
    while (kk < c.pts.length - 1 && c.l[kk] < c.l[this.i] + 8 + vel * 1.1) kk++;
    const curva = Math.abs(gira(Math.atan2(c.pts[kk].x - c.pts[kk - 1].x, c.pts[kk].z - c.pts[kk - 1].z) - v.heading));
    let quer = this.para ? 0 : THREE.MathUtils.lerp(this.veloz, 5.5, Math.min(1, curva / 1.1));
    if (Math.abs(dr) > 0.7) quer = Math.min(quer, 4);
    quer = Math.min(quer, this.falta < 3 ? 0 : 1 + Math.sqrt(2 * 3 * Math.max(0, this.falta - 3)));
    // quem está na frente
    const [s, co] = [Math.sin(v.heading), Math.cos(v.heading)];
    const meio = v.spec.half[2];
    const naFrente = (x: number, z: number, atras: number, larga: number, anda: number) => {
      const [dx, dz] = [x - p.x, z - p.z];
      const f = dx * s + dz * co - meio - atras;
      if (f < -2 || f > 30 || Math.abs(dx * co - dz * s) > v.spec.half[0] + larga) return false;
      quer = Math.min(quer, Math.max(0, anda) + Math.sqrt(2 * 4 * Math.max(0, f - 2)));
      return f < 6;
    };
    let tapa: (typeof transito.cars)[number] | null = null;
    for (const q of transito.cars) if (naFrente(q.group.position.x, q.group.position.z, q.tras, q.meia - 0.1, (q.hx * s + q.hz * co) * q.v)) tapa = q;
    for (const q of garage.list) if (q !== v) naFrente(q.position.x, q.position.z, q.spec.half[2], q.spec.half[0] - 0.1, q.speed * Math.cos(q.heading - v.heading));
    if (!garage.driving) naFrente(this.c.ctx.player.position.x, this.c.ctx.player.position.z, 0.4, 0.4, 0);
    // rua travada: o carro da frente sai do caminho
    this.preso = !this.para && this.falta > 8 && vel < 0.6 ? this.preso + dt : 0;
    if (tapa && this.preso > 5 && (this.preso > 11 || transito.escondido(tapa.group.position.x, tapa.group.position.z))) transito.tira(tapa);
    v.piloto = {
      x: entre((-dr * 1.4 * (1 + Math.abs(vel) * 0.1)) / v.spec.steer, -1, 1),
      y: quer < 0.3 && vel < 0.5 ? 0 : entre((quer - vel) * 0.7, -1, 1),
      hand: quer < 0.3 && vel < 1,
    };
  }
}

/** Os dois veículos estão se encostando (com esta folga)? */
export function encosta(a: Vehicle, b: Vehicle, folga: number): boolean {
  const cantos = (v: Vehicle, k: number): P2[] => {
    const [hx, , hz] = v.spec.half;
    const [s, c] = [Math.sin(v.heading), Math.cos(v.heading)];
    return [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 1], [0, -1], [1, 0], [-1, 0]].map(([i, j]) => {
      const [l, f] = [i * (hx + k), j * (hz + k)];
      return { x: v.position.x + c * l + s * f, z: v.position.z - s * l + c * f };
    });
  };
  const dentro = (q: P2, v: Vehicle) => {
    const [dx, dz] = [q.x - v.position.x, q.z - v.position.z];
    const [s, c] = [Math.sin(v.heading), Math.cos(v.heading)];
    return Math.abs(dx * c - dz * s) < v.spec.half[0] && Math.abs(dx * s + dz * c) < v.spec.half[2];
  };
  return cantos(a, folga).some((q) => dentro(q, b)) || cantos(b, folga).some((q) => dentro(q, a));
}
