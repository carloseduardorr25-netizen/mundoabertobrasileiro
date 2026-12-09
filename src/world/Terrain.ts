/**
 * Tipo de chão em cada ponto da Vila Verde. Muda o andar, a bicicleta e o
 * carro: asfalto é liso, calçamento trepida, areia segura e derrapa.
 */
export type TerrainId = 'asfalto' | 'calcamento' | 'calcada' | 'areia';

export interface TerrainInfo {
  id: TerrainId;
  nome: string;
  /** Velocidade máxima relativa (carro, bicicleta, a pé). */
  car: number;
  bike: number;
  walk: number;
  /** Aderência dos pneus (1 = gruda; menos = escorrega nas curvas). */
  grip: number;
  /** Arrasto extra (freia sozinho). */
  drag: number;
  /** Trepidação (balanço da carroceria e da câmera). */
  shake: number;
}

export const TERRAINS: Record<TerrainId, TerrainInfo> = {
  asfalto: { id: 'asfalto', nome: 'Asfalto', car: 1, bike: 1, walk: 1, grip: 1, drag: 0, shake: 0 },
  calcamento: { id: 'calcamento', nome: 'Calçamento', car: 0.62, bike: 0.72, walk: 1, grip: 0.85, drag: 0.15, shake: 1 },
  calcada: { id: 'calcada', nome: 'Calçada', car: 0.45, bike: 0.85, walk: 1, grip: 0.9, drag: 0.1, shake: 0.25 },
  areia: { id: 'areia', nome: 'Areia', car: 0.42, bike: 0.5, walk: 0.88, grip: 0.45, drag: 0.6, shake: 0.35 },
};

/** Que chão tem em (x, z)? Segue o traçado de VilaVerde.ts. */
export function terrainAt(x: number, z: number): TerrainInfo {
  // avenida asfaltada (z de -6 a 6)
  if (Math.abs(z) <= 6 && Math.abs(x) <= 110) return TERRAINS.asfalto;
  // rua de calçamento (x de -4 a 4, z de 6 a 101)
  if (Math.abs(x) <= 4 && z > 6 && z <= 101) return TERRAINS.calcamento;
  // calçadas da avenida
  if (Math.abs(z) <= 9 && Math.abs(x) <= 110) {
    // bocas das ruas no lado sul ficam sem calçada
    if (z > 0 && x > -45 && x < -35) return TERRAINS.areia;
    return TERRAINS.calcada;
  }
  // calçadas e casas da rua de calçamento
  if (Math.abs(x) <= 17 && z > 9 && z <= 101) return TERRAINS.calcada;
  if (x >= 17 && x <= 27 && z >= 29 && z <= 39) return TERRAINS.calcada;
  // praça
  if (x >= 20 && x <= 44 && z >= 9 && z <= 27) return TERRAINS.calcada;
  // pisos internos (lojas do lado norte e casas): tratados como calçada
  if (z < -9 && z > -20 && Math.abs(x) <= 60) return TERRAINS.calcada;
  return TERRAINS.areia;
}
