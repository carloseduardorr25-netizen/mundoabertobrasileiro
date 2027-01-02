import type { CityData } from '../world/city/CityData';
import type { Lampada } from '../world/city/luz';

/** O campo de treino da polícia: um descampado entre a Avenida da Lagoa e o calçadão. O portão fica no norte. */
export const CAMPO = { nome: 'Centro de Treinamento da Polícia', x: 1060, z: 434, hu: 39, hw: 32 };
export const noCampo = (x: number, z: number, folga = 0): boolean => Math.abs(x - CAMPO.x) < CAMPO.hu + folga && Math.abs(z - CAMPO.z) < CAMPO.hw + folga;

const macio = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Na carga do mapa, antes da física: o chão do campo fica plano. O arquivo do mapa não muda. */
export function preparaCampo(data: CityData): void {
  const { heights: H, ground, step, ox, oz, nx, nz } = data;
  const y = data.heightAt(CAMPO.x, CAMPO.z);
  const R = 14;
  const lim = (v: number, n: number) => Math.min(n - 1, Math.max(0, v));
  for (let i = lim(Math.floor((CAMPO.z - CAMPO.hw - R + oz) / step), nz); i <= lim(Math.ceil((CAMPO.z + CAMPO.hw + R + oz) / step), nz); i++) {
    for (let j = lim(Math.floor((CAMPO.x - CAMPO.hu - R + ox) / step), nx); j <= lim(Math.ceil((CAMPO.x + CAMPO.hu + R + ox) / step), nx); j++) {
      const k = i * nx + j;
      const fora = Math.hypot(Math.max(0, Math.abs(j * step - ox - CAMPO.x) - CAMPO.hu), Math.max(0, Math.abs(i * step - oz - CAMPO.z) - CAMPO.hw));
      H[k] += (y - H[k]) * (1 - macio(step, step + 9, fora));
      if (!fora) ground[k] = (ground[k] & ~7) | 1;
    }
  }
}

/** Os refletores do campo. */
export function luzesDoCampo(data: CityData): Lampada[] {
  const y = data.heightAt(CAMPO.x, CAMPO.z) + 5;
  return [[-36, -29], [0, -29], [36, -29], [-36, 29], [11, 0], [36, 29], [-7, 0]].map(([u, w]) => ({ x: CAMPO.x + u, z: CAMPO.z + w, r: 20, k: 0.9, cor: [0.95, 0.97, 1] as [number, number, number], y }));
}
