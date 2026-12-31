import * as THREE from 'three';
import { Atleta } from '../escola/esportes/Atleta';
import { CharacterModel, type Outfit } from '../player/CharacterModel';
import type { Via } from '../world/city/CityData';
import type { City } from '../world/city/City';
import { alivia, freguesLook } from '../world/comercio/gente';
import type { CtxServico } from '../world/servicos/Planta';
import type { Transito } from '../vehicles/Transito';

/** O que as coisas da rua precisam saber da cidade. */
export interface MundoDaRua {
  ctx: CtxServico;
  city: City;
  transito: Transito;
  camera: THREE.PerspectiveCamera;
  /** Quem joga está livre para isso (sem missão, trabalho, painel ou cena). */
  livre: () => boolean;
  marca: (p: { x: number; z: number }, texto: string) => void;
}
export type JeitoDaRua = 'senhora' | 'senhor' | 'moça' | 'rapaz';

/** Altura de quem pisa aqui, conferindo degrau e calçada mais alta (só coisas paradas). */
export function pisoDe(w: MundoDaRua, x: number, z: number, perto?: number): number {
  const chao = w.city.data.pisoEm(x, z);
  const F = w.ctx.b.physics;
  const topo = Math.max(chao, perto ?? chao) + 0.6;
  const h = F.world.castRay(new F.R.Ray({ x, y: topo, z }, { x: 0, y: -1, z: 0 }), 2, true, F.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, (c) => !c.parent() || c.parent()!.isFixed());
  const y = h ? topo - h.timeOfImpact : chao;
  return y > chao + 0.02 && y < chao + 0.45 ? y : chao;
}

/** Alguém da rua com corpo próprio: anda até um ponto, faz pose e fala no balão. */
export class Figurante {
  readonly m: CharacterModel;
  readonly a: Atleta;
  readonly base: Atleta['base'];
  alvo: { x: number; z: number; v: number } | null = null;

  constructor(private w: MundoDaRua, readonly nome: string, jeito: JeitoDaRua, x: number, z: number, olha: number, base: Atleta['base'] = 'parado', roupa: Partial<Outfit> = {}) {
    const l = freguesLook({ nome, jeito });
    l.outfit = { ...l.outfit, ...roupa };
    this.m = new CharacterModel(l);
    this.base = base;
    this.a = new Atleta(null, nome, 0, null);
    this.a.poe(x, z, olha);
    this.a.olha = olha;
    this.a.base = base;
    this.a.chao = pisoDe(w, x, z);
    this.m.group.position.set(x, this.a.chao, z);
    this.m.group.rotation.y = olha;
    w.ctx.b.scene.add(this.m.group);
  }
  get x(): number {
    return this.a.u;
  }
  get z(): number {
    return this.a.w;
  }
  vai(x: number, z: number, v = 1.3): void {
    this.alvo = { x, z, v };
  }
  para(olha?: number): void {
    this.alvo = null;
    this.a.qu = this.a.qw = 0;
    if (olha !== undefined) this.a.olha = olha;
  }
  olhaPara(p: { x: number; z: number }): void {
    this.a.olha = Math.atan2(p.x - this.x, p.z - this.z);
  }
  diz(texto: string, s?: number): void {
    this.w.ctx.baloes?.diz(this, texto, () => ({ x: this.x, y: this.a.y + (/senta|banco/.test(this.a.base) ? 1.35 : 1.72), z: this.z }), s);
  }
  update(dt: number): void {
    const { a, alvo } = this;
    if (alvo) {
      const [dx, dz] = [alvo.x - a.u, alvo.z - a.w];
      const d = Math.hypot(dx, dz);
      const v = d < 0.15 ? 0 : Math.min(alvo.v, d * 3);
      a.qu = d ? (dx / d) * v : 0;
      a.qw = d ? (dz / d) * v : 0;
      a.base = v ? 'parado' : this.base;
    }
    a.chao += (pisoDe(this.w, a.u, a.w, a.chao) - a.chao) * Math.min(1, dt * 12);
    a.passo(dt);
    this.m.group.position.set(a.u, a.y, a.w);
    this.m.group.rotation.y = a.yaw;
    a.posa(this.m, dt);
    const p = this.w.ctx.player.position;
    alivia(this.m, Math.hypot(p.x - a.u, p.z - a.w));
  }
  some(): void {
    this.m.group.removeFromParent();
    this.m.descarta();
  }
}

export interface Ponto {
  x: number;
  z: number;
  /** Direção da rua (unitária). */
  dx: number;
  dz: number;
}
/** O ponto a `s` metros da rua, `fora` metros para o lado do eixo. */
export function naVia(v: Via, s: number, fora: number): Ponto {
  let a = 0;
  let b = v.s.length - 2;
  while (a < b) {
    const k = (a + b + 1) >> 1;
    if (v.s[k] <= s) a = k;
    else b = k - 1;
  }
  const t = Math.max(0, Math.min(1, (s - v.s[a]) / Math.max(0.01, v.s[a + 1] - v.s[a])));
  const [dx, dz] = [v.dx[a] + (v.dx[a + 1] - v.dx[a]) * t, v.dz[a] + (v.dz[a + 1] - v.dz[a]) * t];
  const l = Math.hypot(dx, dz) || 1;
  return { x: v.x[a] + (v.x[a + 1] - v.x[a]) * t - (dz / l) * fora, z: v.z[a] + (v.z[a + 1] - v.z[a]) * t + (dx / l) * fora, dx: dx / l, dz: dz / l };
}
/** O meio da calçada, a partir do eixo da rua. */
export const meioDaCalcada = (v: Via): number => v.pista / 2 + (v.largura - v.pista) / 4;

/** Longe de esquina, ponte e rotatória. */
export function trechoLimpo(v: Via, s: number, folga: number): boolean {
  if (v.pedestre || !v.calcada || (v.largura - v.pista) / 2 < 0.95 || /serra|anel|rodovia/.test(v.tipo)) return false;
  if (s < folga || s > v.s[v.s.length - 1] - folga) return false;
  for (let i = 0; i + 1 < v.cuts.length; i += 2) if (s > v.cuts[i] - folga && s < v.cuts[i + 1] + folga) return false;
  return !v.bridges.some((b) => s > b.s0 - folga && s < b.s1 + folga);
}

const TELA = new THREE.Frustum();
const M = new THREE.Matrix4();
/** Está fora da tela (ou longe demais para reparar)? */
export function foraDaVista(w: MundoDaRua, x: number, z: number): boolean {
  const c = w.camera;
  if (Math.hypot(x - c.position.x, z - c.position.z) > 70) return true;
  c.updateMatrixWorld();
  TELA.setFromProjectionMatrix(M.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
  return !TELA.intersectsSphere(new THREE.Sphere(new THREE.Vector3(x, w.city.data.heightAt(x, z) + 1, z), 2.2));
}

export interface LugarDaRua extends Ponto {
  via: Via;
  s: number;
  /** De que lado do eixo fica (1 ou −1). */
  lado: 1 | -1;
}
/** Um pedaço de calçada livre perto de quem joga, onde ninguém está olhando. `caixa`: meia medida do que vai caber ali. */
export function achaCalcada(w: MundoDaRua, de: number, ate: number, caixa: [ao_longo: number, atraves: number], serve: (v: Via) => boolean = () => true): LugarDaRua | null {
  const { ctx, city } = w;
  const eu = ctx.player.position;
  const { world, R } = ctx.b.physics;
  for (let n = 0; n < 40; n++) {
    const a = Math.random() * Math.PI * 2;
    const r = de + Math.random() * (ate - de);
    const h = city.data.viaAt(eu.x + Math.sin(a) * r, eu.z + Math.cos(a) * r);
    if (!h || !trechoLimpo(h.via, h.s, 6 + caixa[0]) || !serve(h.via)) continue;
    const lado = Math.random() < 0.5 ? 1 : -1;
    const p = naVia(h.via, h.s, lado * meioDaCalcada(h.via));
    const d = Math.hypot(p.x - eu.x, p.z - eu.z);
    if (d < de * 0.8 || !foraDaVista(w, p.x, p.z)) continue;
    const y = city.data.pisoEm(p.x, p.z);
    if (Math.abs(y - eu.y) > 6) continue;
    const g = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(p.dx, p.dz));
    if (world.intersectionWithShape({ x: p.x, y: y + 1.05, z: p.z }, g, new R.Cuboid(caixa[1], 0.7, caixa[0]))) continue;
    return { ...p, via: h.via, s: h.s, lado };
  }
  return null;
}
