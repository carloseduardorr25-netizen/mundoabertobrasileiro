import * as THREE from 'three';
import type { GameClock } from '../core/GameClock';
import type { ShopFront } from './Builder';
import { isOpenNow, placeInfo, type PlaceId } from '../economy/Schedule';

/**
 * Faz as lojas da avenida abrirem e fecharem pelo horário: a porta de aço
 * sobe ou desce e o fundo da loja acende quando está aberta.
 */
export class Places {
  constructor(private shops: { id: PlaceId; front: ShopFront }[]) {
    for (const s of shops) s.front.open = -1; // força o primeiro ajuste instantâneo
  }

  update(dt: number, clock: GameClock): void {
    for (const { id, front } of this.shops) {
      const target = isOpenNow(placeInfo(id), clock) ? 1 : 0;
      if (front.open < 0) front.open = target;
      front.open += THREE.MathUtils.clamp(target - front.open, -dt * 0.8, dt * 0.8);
      // aberta: porta enrolada em cima (15% da altura); fechada: até o chão
      front.door.scale.y = THREE.MathUtils.lerp(front.doorHeight, front.doorHeight * 0.12, front.open);
      front.inside.emissive.setRGB(0.35 * front.open, 0.27 * front.open, 0.12 * front.open);
    }
  }

  /** Lista de lugares abertos agora (para depuração). */
  openNow(clock: GameClock): PlaceId[] {
    return this.shops.filter((s) => isOpenNow(placeInfo(s.id), clock)).map((s) => s.id);
  }
}
