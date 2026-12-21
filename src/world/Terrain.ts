import type { CityData } from './city/CityData';

/**
 * Tipo de chão em cada ponto. Muda o andar, a bicicleta e o carro: asfalto é liso, calçamento
 * trepida, areia segura e derrapa, mato quase não deixa andar.
 */
export type TerrainId =
  | 'asfalto'
  | 'asfalto_ruim'
  | 'calcamento'
  | 'calcada'
  | 'cimento'
  | 'areia'
  | 'terra'
  | 'grama'
  | 'mato'
  | 'pedra'
  | 'agua';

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
  asfalto_ruim: { id: 'asfalto_ruim', nome: 'Asfalto esburacado', car: 0.82, bike: 0.88, walk: 1, grip: 0.95, drag: 0.05, shake: 0.55 },
  calcamento: { id: 'calcamento', nome: 'Calçamento', car: 0.62, bike: 0.72, walk: 1, grip: 0.85, drag: 0.15, shake: 1 },
  calcada: { id: 'calcada', nome: 'Calçada', car: 0.45, bike: 0.85, walk: 1, grip: 0.9, drag: 0.1, shake: 0.25 },
  cimento: { id: 'cimento', nome: 'Cimento', car: 0.85, bike: 0.95, walk: 1, grip: 0.95, drag: 0.03, shake: 0.15 },
  areia: { id: 'areia', nome: 'Areia', car: 0.42, bike: 0.5, walk: 0.88, grip: 0.45, drag: 0.6, shake: 0.35 },
  terra: { id: 'terra', nome: 'Terra', car: 0.6, bike: 0.62, walk: 0.95, grip: 0.6, drag: 0.3, shake: 0.65 },
  grama: { id: 'grama', nome: 'Grama', car: 0.5, bike: 0.55, walk: 0.95, grip: 0.55, drag: 0.4, shake: 0.4 },
  mato: { id: 'mato', nome: 'Mato', car: 0.32, bike: 0.35, walk: 0.78, grip: 0.5, drag: 0.75, shake: 0.7 },
  pedra: { id: 'pedra', nome: 'Pedra', car: 0.38, bike: 0.4, walk: 0.85, grip: 0.7, drag: 0.4, shake: 1.1 },
  agua: { id: 'agua', nome: 'Água', car: 0.25, bike: 0.2, walk: 0.55, grip: 0.4, drag: 1.2, shake: 0.2 },
};

const PISO: Record<string, TerrainId> = {
  asfalto: 'asfalto',
  asfalto_ruim: 'asfalto_ruim',
  paralelepipedo: 'calcamento',
  cimento: 'cimento',
  terra: 'terra',
  areia: 'areia',
  pedra_portuguesa: 'calcada',
  escada: 'calcada',
};
const CHAO: TerrainId[] = ['areia', 'grama', 'terra', 'mato', 'cimento', 'areia', 'pedra', 'agua'];

let city: CityData | null = null;

/** Liga o chão da cidade (fora do trecho do protótipo). */
export function setCity(c: CityData): void {
  city = c;
}

/** Altura do chão (y) em (x, z): o relevo da cidade (0 no protótipo e sem cidade). */
export function groundHeight(x: number, z: number): number {
  return city ? city.heightAt(x, z) : 0;
}

/** Que chão tem em (x, z)? */
export function terrainAt(x: number, z: number): TerrainInfo {
  if (city && !city.inPrototype(x, z)) return cityTerrain(city, x, z);
  return prototypeTerrain(x, z);
}

function cityTerrain(c: CityData, x: number, z: number): TerrainInfo {
  const plate = c.plateAt(x, z);
  if (plate) return TERRAINS[PISO[plate] ?? 'asfalto'];
  const hit = c.viaAt(x, z);
  if (hit) {
    const v = hit.via;
    if (hit.d <= v.pista / 2 + 0.15) return TERRAINS[PISO[v.piso] ?? 'asfalto'];
    if (v.calcada) return TERRAINS.calcada;
    // estrada sem calçada: acostamento de terra
    if (hit.d <= v.largura / 2) return TERRAINS[v.piso === 'areia' ? 'areia' : 'terra'];
  }
  return TERRAINS[CHAO[c.groundByte(x, z) & 7]];
}

/** Trecho do protótipo: segue o traçado de VilaVerde.ts. */
function prototypeTerrain(x: number, z: number): TerrainInfo {
  // avenida asfaltada (z de -6 a 6)
  if (Math.abs(z) <= 6 && Math.abs(x) <= 110) return TERRAINS.asfalto;
  // rua de calçamento (x de -4 a 4, z de 6 a 93)
  if (Math.abs(x) <= 4 && z > 6 && z <= 93.5) return TERRAINS.calcamento;
  // calçadas da avenida
  if (Math.abs(z) <= 9 && Math.abs(x) <= 110) {
    // bocas das ruas: rua de areia (lado sul) e ruas de calçamento da cidade
    if (z > 0 && x > -45 && x < -35) return TERRAINS.areia;
    for (const [a, b, side] of STREET_MOUTHS) if (x > a && x < b && Math.sign(z) === side) return TERRAINS.calcamento;
    return TERRAINS.calcada;
  }
  // calçadas e casas da rua de calçamento
  if (Math.abs(x) <= 17 && z > 9 && z <= 93.5) return TERRAINS.calcada;
  if (x >= 17 && x <= 27 && z >= 29 && z <= 39) return TERRAINS.calcada;
  // praça
  if (x >= 20 && x <= 44 && z >= 9 && z <= 27) return TERRAINS.calcada;
  // pisos internos (lojas do lado norte e casas): tratados como calçada
  if (z < -9 && z > -20 && Math.abs(x) <= 60) return TERRAINS.calcada;
  return TERRAINS.areia;
}

/**
 * Bocas das ruas da cidade que chegam na avenida do protótipo: [x0, x1, lado] (lado -1 = norte,
 * 1 = sul). Nessas bocas a calçada da avenida é interrompida e o calçamento chega até o asfalto.
 */
export const STREET_MOUTHS: [number, number, number][] = [
  [-63.4, -55.4, -1], // Rua Santo Antônio
  [43.5, 51.5, -1], // Rua da Paz
  [79.5, 87.5, 1], // Rua São Sebastião
];
