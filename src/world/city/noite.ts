import type { CityData } from './CityData';

/**
 * A noite de cada região: a cor e a força dos postes, quantos estão acesos, quantas janelas têm
 * luz e de que tipo (lâmpada comum, TV ligada ou a branca econômica que todo mundo comprou no
 * apagão de 2001).
 */
export interface Noite {
  /** Cor da lâmpada dos postes (linear). */
  cor: [number, number, number];
  /** Força dos postes (1 = comum) e a parte deles que está acesa. */
  k: number;
  acesos: number;
  /** Parte das janelas com luz; dessas, quantas são TV e quantas são lâmpada branca. */
  janelas: number;
  tv: number;
  branca: number;
  /** Janela branca que fica acesa a noite toda (hospital, delegacia, turno da madrugada). */
  sempre?: boolean;
  /** Parte das casas com lâmpada em cima da porta. */
  porta: number;
}

const SODIO: [number, number, number] = [1, 0.5, 0.14];
const AMARELA: [number, number, number] = [1, 0.62, 0.24];
const QUENTE: [number, number, number] = [1, 0.78, 0.48];
const BRANCA: [number, number, number] = [0.84, 0.96, 0.9];
const FRIA: [number, number, number] = [0.82, 0.93, 1];

const N = (cor: Noite['cor'], k: number, acesos: number, janelas: number, tv: number, branca: number, porta: number, sempre = false): Noite => ({ cor, k, acesos, janelas, tv, branca, porta, sempre });

export const NOITES: Record<string, Noite> = {
  // laranja dos postes, TV nas janelas
  vilanova: N(SODIO, 1, 0.95, 0.6, 0.26, 0.12, 0.4),
  // um mar de luzes amarelas na encosta
  morro: N([1, 0.64, 0.22], 0.9, 1, 0.75, 0.16, 0.05, 0.65),
  esperanca: N(SODIO, 1, 1, 0.55, 0.22, 0.2, 0.35),
  residencial: N(AMARELA, 0.95, 1, 0.42, 0.26, 0.14, 0.4),
  palmeiras: N(AMARELA, 0.95, 1, 0.5, 0.22, 0.14, 0.4),
  // branca quente e jardins com luz
  alto: N(QUENTE, 1.05, 1, 0.5, 0.1, 0.08, 0.9),
  jardim: N([1, 0.72, 0.4], 1, 1, 0.7, 0.24, 0.2, 0.25),
  // branca, letreiros acesos
  centro: N(BRANCA, 1.15, 1, 0.34, 0.03, 0.65, 0.05),
  praia: N([1, 0.92, 0.76], 1.2, 1, 0.5, 0.12, 0.2, 0.3),
  publica: N(FRIA, 1.2, 1, 0.6, 0, 0.92, 0.2, true),
  lagoa: N([1, 0.74, 0.42], 1.05, 1, 0.5, 0.1, 0.2, 0.5),
  // escuro, poucas lâmpadas
  rural: N([1, 0.58, 0.2], 0.75, 0.45, 0.35, 0.12, 0.05, 0.55),
  distrito: N([1, 0.46, 0.1], 1, 0.9, 0.28, 0.02, 0.6, 0.12),
  // refletores e o turno da madrugada
  industrial: N(FRIA, 1.2, 1, 0.4, 0, 0.95, 0.1, true),
  // breu: só a antena, o vigia e o mirante
  mata: N(SODIO, 0.8, 0, 0.5, 0.1, 0.1, 0.6),
};

export function noiteEm(data: CityData, x: number, z: number): Noite {
  return NOITES[data.regionAt(x, z)?.id ?? ''] ?? NOITES.vilanova;
}

/** Sorte fixa (0 a 1) de cada coisa do mapa, pelos números dela. */
export function sorte(a: number, b: number): number {
  const q = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return q - Math.floor(q);
}
