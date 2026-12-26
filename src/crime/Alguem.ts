import * as THREE from 'three';
import type { PropCtx } from '../interaction/props';
import { CharacterModel, type Look } from '../player/CharacterModel';
import { Atleta } from '../escola/esportes/Atleta';
import { RAY_DOWN, RAY_DOWN_Y } from '../vehicles/Vehicle';
import type { CityData } from '../world/city/CityData';

/** Desvios que tenta quando tem alguma coisa na frente (rad). */
const DESVIOS = [0, 0.5, -0.5, 1.0, -1.0, 1.6, -1.6, 2.3, -2.3];

/** Alguém a pé no meio da confusão: o motorista que perdeu o carro, o policial que desceu da viatura. */
export class Alguem {
  readonly modelo: CharacterModel;
  /** Lugar dos pés e o giro do corpo. */
  readonly raiz = new THREE.Group();
  readonly corpo = new THREE.Group();
  readonly a: Atleta;
  y: number;
  private chaoEm = 0;
  private pensa = 0;
  private lado = 0;
  /** Quem manda no corpo dele agora (sendo puxado do carro) em vez do andar. */
  cena: ((dt: number) => void) | null = null;

  constructor(
    private ctx: PropCtx,
    private data: CityData,
    readonly nome: string,
    look: Look,
    x: number,
    z: number,
    rumo: number,
    y?: number,
  ) {
    this.modelo = new CharacterModel(look);
    this.a = new Atleta(null, nome, 0, null);
    this.a.base = 'parado';
    this.a.poe(x, z, rumo);
    this.a.olha = rumo;
    this.y = y ?? data.pisoEm(x, z);
    this.raiz.add(this.corpo);
    this.corpo.add(this.modelo.group);
    ctx.b.scene.add(this.raiz);
    this.mostra(0);
  }

  get x(): number {
    return this.a.u;
  }
  get z(): number {
    return this.a.w;
  }
  get pos(): THREE.Vector3 {
    return new THREE.Vector3(this.a.u, this.y, this.a.w);
  }
  /** Faz sombra ou não (no celular, só quem está perto: a sombra é outro desenho inteiro da pessoa). */
  sombra(sim: boolean): void {
    if (this.comSombra === sim) return;
    this.comSombra = sim;
    this.corpo.traverse((o) => (o.castShadow = sim));
  }
  private comSombra = true;
  longe(p: { x: number; z: number }): number {
    return Math.hypot(p.x - this.a.u, p.z - this.a.w);
  }
  olhaPara(p: { x: number; z: number }): void {
    this.a.olha = Math.atan2(p.x - this.a.u, p.z - this.a.w);
  }
  para(): void {
    this.a.qu = this.a.qw = 0;
  }

  /** Alguma coisa sólida na altura da cintura, até `ate` metros? */
  private bate(ang: number, ate: number): boolean {
    const P = this.ctx.b.physics;
    const ray = new P.R.Ray({ x: this.a.u, y: this.y + 0.75, z: this.a.w }, { x: Math.sin(ang), y: 0, z: Math.cos(ang) });
    return !!P.world.castRay(ray, ate, true, P.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, this.ctx.player.collider, undefined, (c) => c.isEnabled());
  }

  /** Corre (ou anda) para um lugar, contornando muros, postes e carros. Devolve quanto falta. */
  vai(p: { x: number; z: number }, v: number, chega = 0.3): number {
    const d = this.longe(p);
    if (d < chega) {
      this.para();
      return d;
    }
    this.corre(Math.atan2(p.x - this.a.u, p.z - this.a.w), v, Math.min(d, 1.1 + v * 0.12));
    return d;
  }
  private rumo = 0;
  corre(ang: number, v: number, vista = 1.1 + v * 0.12): void {
    if (this.pensa <= 0) {
      this.pensa = 0.1 + Math.random() * 0.04;
      // (continua dando a volta pelo mesmo lado)
      const l = this.lado ? DESVIOS.map((q) => q * this.lado) : DESVIOS;
      const livre = l.find((q) => !this.bate(ang + q, vista));
      this.lado = livre ? Math.sign(livre) : 0;
      this.rumo = livre ?? Math.PI;
    }
    this.a.qu = Math.sin(ang + this.rumo) * v;
    this.a.qw = Math.cos(ang + this.rumo) * v;
  }

  update(dt: number): void {
    this.pensa -= dt;
    if (this.cena) return this.cena(dt);
    this.a.passo(dt);
    this.mostra(dt);
  }

  /** Acabou a cena: o corpo passa macio dela para a pose nova (no mesmo tempo em que os ossos passam). */
  soltaDaCena(): void {
    this.cena = null;
    this.de = this.raiz.position.clone();
    this.macio = 0;
  }
  private de = new THREE.Vector3();
  private macio = 1;

  mostra(dt: number): void {
    this.chaoEm -= dt;
    const { u: x, w: z } = this.a;
    if (this.chaoEm <= 0) {
      this.chaoEm = 0.08;
      const P = this.ctx.b.physics;
      const gy = this.data.heightAt(x, z);
      const topo = Math.max(gy, this.y) + 0.9;
      const bate = P.world.castRay(new P.R.Ray({ x, y: topo, z }, RAY_DOWN), 4, true, P.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, (c) => !c.parent() || c.parent()!.isFixed());
      this.alvoY = Math.max(gy + 0.04, bate ? topo - bate.timeOfImpact * RAY_DOWN_Y : gy + 0.04);
    }
    this.y += (this.alvoY - this.y) * (dt ? Math.min(1, dt * 14) : 1);
    this.raiz.position.set(x, this.y + this.a.y, z);
    this.corpo.rotation.set(0, this.a.yaw, 0);
    if (this.macio < 1) {
      this.macio = Math.min(1, this.macio + dt / 0.17);
      this.raiz.position.lerpVectors(this.de, this.raiz.position.clone(), THREE.MathUtils.smoothstep(this.macio, 0, 1));
    }
    this.a.posa(this.modelo, dt);
  }
  private alvoY = 0;

  fim(): void {
    this.modelo.descarta();
    this.raiz.removeFromParent();
  }
}
