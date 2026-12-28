import * as THREE from 'three';
import type { PropCtx } from '../interaction/props';
import type { Garage, Vehicle } from './Vehicle';
import { MODELOS } from './catalogo';
import { novoVeiculo } from './novo';

/** O veículo de teste que está no mundo (um por vez; não vai para o jogo salvo). */
let atual: Vehicle | null = null;

export function tiraDeTeste(garage: Garage): void {
  if (atual) garage.tira(atual);
  atual = null;
}
export function criaDeTeste(ctx: PropCtx, garage: Garage, modelo: keyof typeof MODELOS, pos: THREE.Vector3, rumo: number): Vehicle {
  tiraDeTeste(garage);
  atual = garage.add(novoVeiculo(ctx, { id: 'de-teste', modelo, name: MODELOS[modelo].nome, color: '#c8262b', pos, heading: rumo }));
  return atual;
}
