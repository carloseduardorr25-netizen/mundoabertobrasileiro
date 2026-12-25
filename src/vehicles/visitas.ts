/** Veículo de freguês (posto, oficina): quem anda por perto precisa saber onde ele está. */
export interface Visita {
  caixa(): { x: number; z: number; rumo: number; hx: number; hz: number };
  vel: number;
}
export const visitas = new Set<Visita>();
