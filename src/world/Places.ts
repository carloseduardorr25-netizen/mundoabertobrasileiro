import * as THREE from 'three';
import type { GameClock } from '../core/GameClock';
import type { Lojas } from './lojas';
import { isOpenNow, placeInfo, type PlaceId } from '../economy/Schedule';

/** Faz as lojas da avenida abrirem e fecharem pelo horário: a porta de aço sobe ou desce. */
export class Places {
  private pronto = false;

  constructor(private lojas: Lojas) {}

  update(dt: number, clock: GameClock): void {
    this.lojas.portas.forEach((p, i) => {
      const alvo = isOpenNow(placeInfo(p.id), clock) ? 1 : 0;
      this.lojas.poe(i, this.pronto ? p.aberta + THREE.MathUtils.clamp(alvo - p.aberta, -dt * 0.8, dt * 0.8) : alvo);
    });
    this.pronto = true;
  }

  /** Lista de lugares abertos agora (para depuração). */
  openNow(clock: GameClock): PlaceId[] {
    return this.lojas.portas.filter((p) => isOpenNow(placeInfo(p.id), clock)).map((p) => p.id);
  }
}
