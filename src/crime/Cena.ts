import * as THREE from 'three';
import { CAMERA_VE } from '../core/Physics';
import type { Atleta } from '../escola/esportes/Atleta';
import type { Rotas } from '../trabalhos/entregas/Rota';
import type { Cinema } from '../ui/Cinema';
import type { Transito } from '../vehicles/Transito';
import { RAY_DOWN, RAY_DOWN_Y } from '../vehicles/Vehicle';
import { MODELOS } from '../vehicles/catalogo';
import { alturaVista } from '../world/Terrain';
import type { City } from '../world/city/City';
import type { CtxServico } from '../world/servicos/Planta';

type V = THREE.Vector3;
export const suave = (t: number) => THREE.MathUtils.smoothstep(t, 0, 1);

export interface MundoDaCena {
  city: City;
  transito: Transito;
  rotas: Rotas;
  cinema: Cinema;
  camera: THREE.PerspectiveCamera;
  celular: boolean;
}
export interface LugarDoCarro {
  x: number;
  z: number;
  rumo: number;
}

/** O que toda cena com um carro parado na rua usa: achar onde ele cabe, assentar no chão, andar em volta e filmar. */
export abstract class CenaDeRua {
  protected carro!: LugarDoCarro;
  protected grupo = new THREE.Group();
  protected andou = 0;
  protected hx: number;
  protected hz: number;
  private entre: number;
  private tomada: { de: V; alvo: () => V; avanca: number; t: number; fov: number } | null = null;
  private olho = new THREE.Vector3();
  private feitos = new Set<string>();

  constructor(
    protected ctx: CtxServico,
    protected m: MundoDaCena,
    modelo: keyof typeof MODELOS,
  ) {
    const { half, wheelBase } = MODELOS[modelo].spec;
    [this.hx, , this.hz] = half;
    this.entre = wheelBase;
  }

  /** Metros à esquerda e à frente do carro. */
  protected em(l: number, f: number, y = 0, c = this.carro): V {
    const [s, k] = [Math.sin(c.rumo), Math.cos(c.rumo)];
    return new THREE.Vector3(c.x + k * l + s * f, this.grupo.position.y + y, c.z - s * l + k * f);
  }
  protected chao(x: number, z: number): number {
    const { physics: P } = this.ctx.b;
    const gy = alturaVista(x, z, this.m.city.data.pisoEm(x, z) + 0.3);
    const bate = P.world.castRay(new P.R.Ray({ x, y: gy + 1.2, z }, RAY_DOWN), 3, true, P.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, (c) => c.isEnabled() && (!c.parent() || c.parent()!.isFixed()));
    return bate ? Math.max(gy, gy + 1.2 - bate.timeOfImpact * RAY_DOWN_Y) : gy;
  }

  /** Cabe o carro, e quem vai atrás dela, sem muro, poste ou carro no meio? */
  protected cabe(c: LugarDoCarro): boolean {
    const { physics: P } = this.ctx.b;
    const [s, k] = [Math.sin(c.rumo), Math.cos(c.rumo)];
    const [x, z] = [c.x - s * 2, c.z - k * 2];
    const giro = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), c.rumo);
    const y = Math.max(this.chao(c.x, c.z), this.chao(x - s * 3, z - k * 3)) + 1.05;
    const bate = P.world.intersectionWithShape({ x, y, z }, giro, new P.R.Cuboid(this.hx + 0.7, 0.6, this.hz + 2.4), P.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, this.ctx.player.collider, undefined, (q) => q.isEnabled());
    return !bate && this.m.transito.vago(x, z, 6.5);
  }

  /** Onde o carro para: a que já estava ali, ou a rua mais perto com lugar. */
  protected lugar(perto: LugarDoCarro | null): LugarDoCarro {
    const { rotas, city } = this.m;
    const { x, z } = this.ctx.player.position;
    this.ctx.b.physics.step();
    if (perto && this.cabe(perto)) return perto;
    const q = rotas.perto(x, z);
    const t = city.rede.trechos[q.t];
    let reserva: LugarDoCarro | null = null;
    const L = { x: 0, z: 0, hx: 0, hz: 1, y: 0 } as unknown as Parameters<typeof city.rede.em>[3];
    for (const d of [0, 7, -7, 14, -14, 22, -22, 32, -32]) for (const s of [1, 0]) {
      const m = THREE.MathUtils.clamp(q.d + d, Math.min(8, t.comp / 2), Math.max(t.comp - 8, t.comp / 2));
      city.rede.em(q.t * 2 + s, s ? m : t.comp - m, city.rede.lado(q.t * 2 + s, 0, s ? m : t.comp - m), L);
      const c = { x: L.x, z: L.z, rumo: Math.atan2(L.hx, L.hz) };
      reserva ??= c;
      if (this.cabe(c)) return c;
    }
    return reserva!;
  }

  /** Metros livres na frente (1) ou atrás (−1) do carro. */
  protected folga(s: 1 | -1, ate: number): number {
    const { physics: P } = this.ctx.b;
    let livre = ate;
    const r = this.carro.rumo;
    for (const l of [-0.7, 0.7]) {
      const o = this.em(l, s * this.hz, 0.9);
      const h = P.world.castRay(new P.R.Ray(o, { x: Math.sin(r) * s, y: 0, z: Math.cos(r) * s }), ate + 0.5, true, P.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, this.ctx.player.collider, undefined, (c) => c.isEnabled());
      if (h) livre = Math.min(livre, h.timeOfImpact - 0.5);
    }
    return Math.max(0, livre);
  }

  protected assenta(): void {
    const { rumo } = this.carro;
    const [s, c] = [Math.sin(rumo), Math.cos(rumo)];
    const x = this.carro.x + s * this.andou;
    const z = this.carro.z + c * this.andou;
    const e = this.entre / 2;
    const [f, t] = [this.chao(x + s * e, z + c * e), this.chao(x - s * e, z - c * e)];
    this.grupo.position.set(x, (f + t) / 2, z);
    this.grupo.rotation.set(-Math.atan2(f - t, this.entre), rumo, 0, 'YXZ');
    this.grupo.updateMatrixWorld(true);
  }

  protected uma(nome: string, fn: () => void): void {
    if (this.feitos.has(nome)) return;
    this.feitos.add(nome);
    fn();
  }

  /** Quantos metros à frente do meio do carro alguém está. */
  protected frente(a: Atleta): number {
    return (a.u - this.carro.x) * Math.sin(this.carro.rumo) + (a.w - this.carro.z) * Math.cos(this.carro.rumo);
  }

  /** Leva alguém devagar até um lugar, sem desvio. */
  protected passo(a: Atleta, p: V, v: number): number {
    const [dx, dz] = [p.x - a.u, p.z - a.w];
    const d = Math.hypot(dx, dz);
    const q = d < 0.06 ? 0 : Math.min(v, d * 4);
    a.qu = d ? (dx / d) * q : 0;
    a.qw = d ? (dz / d) * q : 0;
    return d;
  }

  // ------------------------------------------------------------ a câmera

  /** Corta para a primeira tomada (esquerda, frente e altura, do carro) de onde se vê o alvo. */
  protected filma(alvo: () => V, de: [number, number, number][], avanca: number, fov: number): void {
    const { physics: P } = this.ctx.b;
    const a = alvo();
    let melhor: V | null = null;
    let quanto = -1;
    for (const [l, f, h] of de) {
      const c = this.em(l, f);
      c.y = this.chao(c.x, c.z) + h;
      const d = c.clone().sub(a);
      const len = d.length();
      d.divideScalar(len);
      const ray = new P.R.Ray(a, d);
      const bate = P.world.castRay(ray, len + 0.25, true, P.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, this.ctx.player.collider, undefined, (q) => q.isEnabled());
      const ve = P.world.castRay(ray, len + 0.25, true, undefined, CAMERA_VE, this.ctx.player.collider, undefined, (q) => q.isEnabled());
      const livre = Math.min(len, (bate?.timeOfImpact ?? 99) - 0.25, (ve?.timeOfImpact ?? 99) - 0.25);
      if (livre <= quanto + 0.05) continue;
      quanto = livre;
      melhor = a.clone().addScaledVector(d, Math.max(0.6, livre));
      if (livre >= len) break;
    }
    // (tudo apertado em volta: melhor continuar na tomada de antes do que colar no rosto)
    if (quanto < 1.3 && this.tomada) this.tomada.alvo = alvo;
    else this.corta(melhor!, alvo, avanca, fov);
  }
  protected corta(de: V, alvo: () => V, avanca: number, fov: number): void {
    this.tomada = { de, alvo, avanca, t: 0, fov };
    this.olho.copy(alvo());
  }
  camera(dt: number): void {
    const q = this.tomada;
    if (!q) return;
    const c = this.m.camera;
    q.t += dt;
    this.olho.lerp(q.alvo(), Math.min(1, dt * 6));
    c.position.copy(q.de).lerp(this.olho, Math.min(0.25, q.avanca * q.t));
    c.lookAt(this.olho);
    // (na tela em pé do celular a vista abre um pouco para caber a mesma cena)
    const fov = q.fov * (c.aspect < 1 ? 1.35 : 1);
    if (Math.abs(c.fov - fov) > 0.01 || c.near !== 0.08) {
      c.fov = fov;
      c.near = 0.08;
      c.updateProjectionMatrix();
    }
    c.updateMatrixWorld();
  }
}
