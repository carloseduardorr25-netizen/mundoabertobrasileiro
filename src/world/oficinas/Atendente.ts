import * as THREE from 'three';
import { CharacterModel, type Look } from '../../player/CharacterModel';
import type { Garage, Vehicle } from '../../vehicles/Vehicle';
import { visitas } from '../../vehicles/visitas';
import type { CityData } from '../city/CityData';
import { caminho, type Caixa } from '../postos/caminho';

const PASSO = 1.75;

export interface MundoDeQuemAtende {
  data: CityData;
  garage: Garage;
  scene: THREE.Scene;
}

/** Quem trabalha na rua (frentista, mecânico, pintor): tem o lugar dele, anda desviando dos carros e usa as mãos. */
export class Atendente {
  modelo: CharacterModel | null = null;
  readonly pos = new THREE.Vector3();
  readonly casa: THREE.Vector3;
  private rota: [number, number][] = [];
  private volta = false;
  private rumo: number;
  private querRumo: number | null = null;
  private passinho = 0;
  private t = Math.random() * 9;
  private rumoDeCasa: number;
  /** Quanto está agachado (0 a 1). */
  agachado = 0;

  /**
   * `casa` = onde espera e para onde olha; `fixas` = o que não sai do lugar (ilhas, pilares, paredes).
   */
  constructor(
    readonly nome: string,
    casa: [number, number, number],
    private fixas: Caixa[],
    private look: () => Look,
    private m: MundoDeQuemAtende,
  ) {
    this.casa = this.chao(casa[0], casa[1]);
    this.pos.copy(this.casa);
    this.rumo = this.rumoDeCasa = casa[2];
  }

  chao(x: number, z: number): THREE.Vector3 {
    return new THREE.Vector3(x, this.m.data.heightAt(x, z) + 0.045, z);
  }

  private nasce(): CharacterModel {
    const m = new CharacterModel(this.look());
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
    const out = [...this.fixas];
    for (const v of this.m.garage.list) if (v.position.distanceToSquared(this.pos) < 900) out.push(...v.caixas());
    for (const w of visitas) out.push(w.caixa());
    return out;
  }

  vai(ate: THREE.Vector3): void {
    this.rota = caminho([this.pos.x, this.pos.z], [ate.x, ate.z], this.caixas());
    this.querRumo = null;
    this.volta = false;
  }
  olha(rumo: number): void {
    this.querRumo = rumo;
  }
  descansa(): void {
    this.vai(this.casa);
    this.volta = true;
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

  /** Onde ele recebe (pés) e o rosto de quem paga: na janela, ou ao lado de quem está a pé. */
  quemPaga(v: Vehicle, jogador: THREE.Vector3): [THREE.Vector3, THREE.Vector3] {
    if (v.driven) return [this.naJanela(v), v.position.addScaledVector(v.left(), v.spec.seat.x).addScaledVector(v.forward(), v.spec.seat.z).setY(v.position.y + v.spec.seat.y + 0.6)];
    const q = jogador.clone();
    const d = this.pos.clone().sub(q).setY(0);
    if (d.lengthSq() < 0.01) d.set(1, 0, 0);
    d.normalize();
    return [this.chao(q.x + d.x * 0.85, q.z + d.z * 0.85), q.setY(q.y + 1.5)];
  }

  /** Dobra os joelhos até ficar de cócoras, com os pés no chão. */
  private agacha(k: number): void {
    const m = this.modelo!;
    const L = m.hips.position.y;
    const a = Math.acos(1 - 0.5 * k);
    m.hips.position.y = L - 0.42 * k;
    for (const [c, j, p, s] of [[m.legL, m.kneeL, m.footL, 1], [m.legR, m.kneeR, m.footR, -1]] as const) {
      c.rotation.x = -a;
      c.rotation.z = 0.22 * k * s * -1;
      j.rotation.x = 2 * a;
      p.rotation.x = -a;
    }
  }

  /** Passinho de lado (ou para trás) até este ponto, sem mudar para onde olha. */
  arrasta(x: number, z: number): void {
    this.rota = [];
    this.passinho = Math.hypot(x - this.pos.x, z - this.pos.z);
    this.pos.x = x;
    this.pos.z = z;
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
    if (this.volta && !this.rota.length) {
      this.volta = false;
      this.querRumo = this.rumoDeCasa;
    }
    const lado = this.passinho;
    this.passinho = 0;
    this.pos.y = this.chao(this.pos.x, this.pos.z).y;
    if (this.querRumo !== null) this.rumo += Math.atan2(Math.sin(this.querRumo - this.rumo), Math.cos(this.querRumo - this.rumo)) * Math.min(1, dt * 9);
    m.group.position.copy(this.pos);
    m.group.rotation.y = this.rumo;
    // (a pose de base se mistura sozinha; as mãos da cena vêm por cima)
    m.pose(andou + lado > 0 ? 'anda' : 'parado', dt, () => {
      if (andou > 0) m.anda(andou, PASSO);
      else if (lado > 0) m.anda(lado, 0.7);
      else m.idle(this.t);
      if (this.agachado > 0.01) this.agacha(this.agachado);
      mais?.();
    });
  }
}
