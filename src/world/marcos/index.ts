import type { CityData } from '../city/CityData';
import type { Lampada } from '../city/luz';
import { FERRO_VELHO, IGREJA, NAVE, PIER, SHOPPING } from './dados';
import { escadao } from './escadao';
import { ferroVelho, luzesDoFerroVelho } from './ferroVelho';
import { MEIA_TORRE, igreja, luzesDaIgreja } from './igreja';
import type { Onde } from './pecas';
import { luzesDoPier, pier } from './pier';
import { GRUA_EM, luzesDoShopping, shopping } from './shopping';

/** Altura do piso da casa de um marco (y do jogo). */
export function piso(data: CityData, m: { bloco: string; casa: number }): number {
  return (data.blocks.get(m.bloco)?.props?.casas?.[m.casa * 18 + 5] ?? 0) / 100 - data.y0;
}

/** Altura do mar: a menor de todas as águas. */
export const nivelDoMar = (data: CityData): number => Math.min(...data.waters.map((w) => w.level));

/** O nome do marco onde este ponto está, para mostrar na tela. */
export function marcoEm(x: number, z: number): string | null {
  const [px, pz] = [x - PIER.x, z - PIER.z];
  const u = px * PIER.dx + pz * PIER.dz;
  if (u > -3 && u < PIER.comp + 1 && Math.abs(pz * PIER.dx - px * PIER.dz) < 7.5) return 'Píer da Praia do Sol';
  if (Math.hypot(x - IGREJA.x, z - IGREJA.z) < 11) return 'Igreja do Cruzeiro · Vila do Morro';
  const F = FERRO_VELHO;
  if (x > F.x0 && x < F.x1 && z > F.z0 && z < F.z1) return 'Ferro-Velho do Biu · Distrito Industrial';
  if (x > 1085 && x < 1160 && z > 49 && z < 125) return 'Shopping Bairro Real · Centro';
  return null;
}

/** Os marcos que caem neste bloco, montados nas malhas dele. */
export function marcosDoBloco(data: CityData, key: string, dentro: (x: number, z: number) => boolean, onde: (x: number, z: number) => Onde): void {
  const chao = (x: number, z: number) => data.heightAt(x, z);
  if (key === IGREJA.bloco) igreja(onde(IGREJA.x, IGREJA.z), chao, piso(data, IGREJA));
  if (key === IGREJA.bloco || key === '4,2') escadao(data, dentro, onde);
  if (key === SHOPPING.bloco) shopping(onde(SHOPPING.x, SHOPPING.z), chao, piso(data, SHOPPING));
  if (key === FERRO_VELHO.bloco) ferroVelho(onde(FERRO_VELHO.x, FERRO_VELHO.z), chao, piso(data, FERRO_VELHO));
  if (key === '10,2' || key === '10,3') pier(nivelDoMar(data), chao, dentro, onde);
}

export function luzesDosMarcos(data: CityData): Lampada[] {
  return [...luzesDaIgreja(piso(data, IGREJA)), ...luzesDoShopping(piso(data, SHOPPING)), ...luzesDoFerroVelho(data.heightAt(FERRO_VELHO.x, FERRO_VELHO.z)), ...luzesDoPier(nivelDoMar(data))];
}

/** Uma torre que continua aparecendo quando a cidade fica longe (a casa simples não tem torre). */
export interface TorreAoLonge {
  x: number;
  y: number;
  z: number;
  ang: number;
  d: number;
  w: number;
  h: number;
  sobe: number;
  cor: string;
  telha: string;
}

const naObra = (u: number, v: number) => ({ x: SHOPPING.x + Math.cos(SHOPPING.ang) * u - Math.sin(SHOPPING.ang) * v, z: SHOPPING.z + Math.sin(SHOPPING.ang) * u + Math.cos(SHOPPING.ang) * v });
/** O giro da lança e o meio dela. */
const LANCA = SHOPPING.ang + GRUA_EM.giro;
const PE_DA_GRUA = naObra(GRUA_EM.u, GRUA_EM.v);

const LONGE: Record<string, TorreAoLonge[]> = {
  [IGREJA.bloco]: [{
    x: IGREJA.x + Math.cos(IGREJA.ang) * (NAVE.torre - MEIA_TORRE), z: IGREJA.z + Math.sin(IGREJA.ang) * (NAVE.torre - MEIA_TORRE), y: 37, ang: IGREJA.ang,
    d: 3.2, w: 3.2, h: 23.6, sobe: 4.7, cor: '#f6f3ea', telha: '#2f64a8',
  }],
  [SHOPPING.bloco]: [
    { ...PE_DA_GRUA, y: -9, ang: SHOPPING.ang, d: 1.3, w: 1.3, h: GRUA_EM.alto + 6, sobe: 0, cor: '#c9a021', telha: '#c9a021' },
    { x: PE_DA_GRUA.x + Math.cos(LANCA) * 11, z: PE_DA_GRUA.z + Math.sin(LANCA) * 11, y: GRUA_EM.alto - 8, ang: LANCA, d: 43, w: 0.9, h: 0.9, sobe: 0, cor: '#c9a021', telha: '#c9a021' },
  ],
};

export const torresAoLonge = (key: string): TorreAoLonge[] => LONGE[key] ?? [];
