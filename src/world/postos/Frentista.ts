import * as THREE from 'three';
import { CharacterModel } from '../../player/CharacterModel';
import type { Garage, Vehicle } from '../../vehicles/Vehicle';
import { freguesLook } from '../comercio/gente';
import type { CityData } from '../city/CityData';
import { FARDA } from '../servicos/usos';
import { pilares } from './desenho';
import { ILHA, noPosto, type Posto } from './dados';
import { caminho, type Caixa } from './caminho';

const PASSO = 1.75;

/** O frentista de um posto: espera na ponta da ilha, vai até a janela de quem para e abastece. */
export class Frentista {
  modelo: CharacterModel | null = null;
  readonly pos = new THREE.Vector3();
  readonly casa: THREE.Vector3;
  readonly nome: string;
  private rota: [number, number][] = [];
  private rumo: number;
  private querRumo: number | null = null;
  private t = Math.random() * 9;
  private ilhas: Caixa[];

  constructor(
    private p: Posto,
    private m: { data: CityData; garage: Garage; scene: THREE.Scene },
  ) {
    this.nome = p.frentista;
    const v = p.ilhas[0];
    this.casa = this.chao(...noPosto(p, 0.05, v + (v > 0 ? -1 : 1) * (ILHA.v + 0.55)));
    this.pos.copy(this.casa);
    this.rumo = Math.atan2(Math.cos(p.ang), Math.sin(p.ang));
    // (frente da caixa = o v do posto)
    this.ilhas = p.ilhas.map((q) => {
      const [x, z] = noPosto(p, 0, q);
      return { x, z, rumo: -p.ang, hx: ILHA.u, hz: ILHA.v };
    });
    const caixa = (u: number, v: number, hu: number, hv: number) => {
      const [x, z] = noPosto(p, u, v);
      this.ilhas.push({ x, z, rumo: -p.ang, hx: hu, hz: hv });
    };
    for (const [u, v] of pilares(p)) caixa(u, v, 0.2, 0.2);
    caixa(p.loja.u, p.loja.v, p.loja.d / 2, p.loja.w / 2);
  }

  chao(x: number, z: number): THREE.Vector3 {
    return new THREE.Vector3(x, this.m.data.heightAt(x, z) + 0.045, z);
  }

  private nasce(): CharacterModel {
    const l = freguesLook({ nome: this.nome, jeito: 'rapaz' });
    l.outfit = { ...l.outfit, ...FARDA(this.p.faixa, this.p.cor), cap: this.p.cor };
    const m = new CharacterModel(l);
    m.group.position.copy(this.pos);
    this.m.scene.add(m.group);
    return m;
  }

  /** Aparece (perto do jogador e com o posto aberto) ou some. */
  mostra(sim: boolean): void {
    if (sim) this.modelo ??= this.nasce();
    if (this.modelo) this.modelo.group.visible = sim;
    if (!sim) this.pos.copy(this.casa);
  }

  /** Carros parados por perto e as ilhas: ele anda em volta. */
  private caixas(): Caixa[] {
    const out = [...this.ilhas];
    for (const v of this.m.garage.list) if (v.position.distanceToSquared(this.pos) < 900) out.push(...v.caixas());
    return out;
  }

  vai(ate: THREE.Vector3): void {
    this.rota = caminho([this.pos.x, this.pos.z], [ate.x, ate.z], this.caixas());
    this.querRumo = null;
  }
  olha(rumo: number): void {
    this.querRumo = rumo;
  }
  descansa(): void {
    this.vai(this.casa);
  }
  get chegou(): boolean {
    return !this.rota.length;
  }

  /** Quinas por onde a mangueira passa entre a bomba e o bico. */
  quinas(de: THREE.Vector3, ate: THREE.Vector3): THREE.Vector3[] {
    return caminho([de.x, de.z], [ate.x, ate.z], this.caixas()).slice(0, -1).map(([x, z]) => this.chao(x, z));
  }

  /** Ao lado da janela de quem dirige. */
  naJanela(v: Vehicle): THREE.Vector3 {
    const { seat, half } = v.spec;
    const p = v.position.addScaledVector(v.left(), half[0] + 0.55).addScaledVector(v.forward(), seat.z + 0.1);
    return this.chao(p.x, p.z);
  }

  /** Mãos em lugares do mundo (esquerda, direita), por cima da pose. */
  pega(esquerda: THREE.Vector3 | null, direita: THREE.Vector3 | null, k: number): void {
    const g = this.modelo!.group;
    g.updateMatrixWorld();
    const visto = (p: THREE.Vector3 | null) => (p ? (g.worldToLocal(p.clone()).toArray() as [number, number, number]) : null);
    this.modelo!.pega(visto(esquerda), visto(direita), k);
  }

  update(dt: number, mais?: () => void): void {
    const m = this.modelo;
    if (!m) return;
    this.t += dt;
    let resta = PASSO * dt;
    let andou = 0;
    while (this.rota.length && resta > 1e-5) {
      const [x, z] = this.rota[0];
      const [dx, dz] = [x - this.pos.x, z - this.pos.z];
      const d = Math.hypot(dx, dz);
      if (d > 0.02) this.querRumo = Math.atan2(dx, dz);
      const anda = Math.min(d, resta);
      if (d > 1e-6) {
        this.pos.x += (dx / d) * anda;
        this.pos.z += (dz / d) * anda;
      }
      resta -= anda;
      andou += anda;
      if (anda >= d - 1e-6) this.rota.shift();
    }
    this.pos.y = this.chao(this.pos.x, this.pos.z).y;
    if (this.querRumo !== null) this.rumo += Math.atan2(Math.sin(this.querRumo - this.rumo), Math.cos(this.querRumo - this.rumo)) * Math.min(1, dt * 9);
    m.group.position.copy(this.pos);
    m.group.rotation.y = this.rumo;
    // (a pose de base se mistura sozinha; as mãos da cena vêm por cima)
    m.pose(andou > 0 ? 'anda' : 'parado', dt, () => {
      if (andou > 0) m.anda(andou, PASSO);
      else m.idle(this.t);
      mais?.();
    });
  }
}
