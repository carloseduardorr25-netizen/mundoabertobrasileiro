import type { PropCtx } from '../interaction/props';
import { Barco } from './Barco';
import { Helicoptero } from './Helicoptero';
import { Vehicle, type VehicleOpts } from './Vehicle';
import { MODELOS } from './catalogo';

/** Faz o veículo do jeito que ele anda: no chão, na água ou no ar. */
export function novoVeiculo(ctx: PropCtx, o: VehicleOpts): Vehicle {
  const { kind } = MODELOS[o.modelo];
  return kind === 'barco' ? new Barco(ctx, o) : kind === 'heli' ? new Helicoptero(ctx, o) : new Vehicle(ctx, o);
}
