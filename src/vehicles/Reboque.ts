import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { GRUPO_FINO, type Physics } from '../core/Physics';
import type { Ficha } from './oficina/ficha';

/** Quanto o reboque dobra para cada lado antes de encostar na cabine (rad). */
const DOBRA = 1.3;
const EIXO_Y = new THREE.Vector3(0, 1, 0);
const EIXO_X = new THREE.Vector3(1, 0, 0);

const curto = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Reboque preso no pino do cavalo: a frente vai para onde o pino vai e as rodas de trás só andam para
 * a frente delas, então ele segue o cavalo cortando a curva (e na ré vira para o lado contrário).
 */
export class Reboque {
  readonly body: RAPIER.RigidBody;
  readonly collider: RAPIER.Collider;
  rumo = 0;
  /** Inclinação na ladeira (rad, positivo = frente mais alta). */
  pitch = 0;
  private forma: RAPIER.Cuboid;
  private meio: THREE.Vector3;

  constructor(
    private physics: Physics,
    private medidas: NonNullable<Ficha['reboque']>,
  ) {
    const { R } = physics;
    const { pino, caixa } = medidas;
    const half = [caixa.x, (caixa.y[1] - caixa.y[0]) / 2, (caixa.z[1] - caixa.z[0]) / 2] as const;
    this.meio = new THREE.Vector3(0, (caixa.y[0] + caixa.y[1]) / 2, (caixa.z[0] + caixa.z[1]) / 2 - pino);
    this.body = physics.world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased());
    this.collider = physics.world.createCollider(R.ColliderDesc.cuboid(...half).setTranslation(this.meio.x, this.meio.y, this.meio.z).setCollisionGroups(GRUPO_FINO), this.body);
    // (a que confere se ele cabe é um tiquinho menor)
    this.forma = new R.Cuboid(half[0] - 0.05, half[1] - 0.05, half[2] - 0.05);
  }

  /** Quanto está dobrado em relação ao cavalo. */
  dobra(rumoDoCavalo: number): number {
    return curto(this.rumo - rumoDoCavalo);
  }

  /** Rumo dele depois de o pino andar de `de` para `para`. */
  segue(de: THREE.Vector3, para: THREE.Vector3, rumoDoCavalo: number): number {
    const lado = (para.x - de.x) * Math.cos(this.rumo) - (para.z - de.z) * Math.sin(this.rumo);
    return rumoDoCavalo + THREE.MathUtils.clamp(curto(this.rumo + lado / this.medidas.comp - rumoDoCavalo), -DOBRA, DOBRA);
  }

  /** Bate em alguma coisa com o pino em `pino` e este rumo? */
  bate(pino: THREE.Vector3, rumo: number, conta: (c: RAPIER.Collider) => boolean): boolean {
    const q = this.giro(rumo);
    const onde = this.meio.clone().applyQuaternion(q).add(pino);
    return !!this.physics.world.intersectionWithShape(onde, q, this.forma, this.physics.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, conta);
  }

  /** Lugar das rodas de trás no chão (x, z). */
  rodas(pino: THREE.Vector3): [number, number] {
    const { comp } = this.medidas;
    return [pino.x - Math.sin(this.rumo) * comp, pino.z - Math.cos(this.rumo) * comp];
  }

  /** Inclina para as rodas de trás ficarem nesta altura do chão. */
  inclina(pino: THREE.Vector3, chao: number | null, dt: number): void {
    const quer = chao === null ? 0 : THREE.MathUtils.clamp(Math.atan2(pino.y - chao, this.medidas.comp), -0.4, 0.4);
    this.pitch += (quer - this.pitch) * Math.min(1, dt * 12);
  }

  poe(pino: THREE.Vector3, jaChegou: boolean): void {
    const q = this.giro(this.rumo);
    this.body.setNextKinematicTranslation(pino);
    this.body.setNextKinematicRotation(q);
    if (!jaChegou) return;
    this.body.setTranslation(pino, true);
    this.body.setRotation(q, true);
  }

  private giro(rumo: number): THREE.Quaternion {
    return new THREE.Quaternion().setFromAxisAngle(EIXO_Y, rumo).multiply(new THREE.Quaternion().setFromAxisAngle(EIXO_X, -this.pitch));
  }
}
