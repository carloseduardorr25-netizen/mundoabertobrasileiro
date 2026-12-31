import type { Nota } from '../core/Audio';

/** Uma melodia de campainha: notas [semitons a partir do lá, tempo, duração]. */
const canta = (passo: number, notas: [number, number, number][], v = 0.055, tipo: OscillatorType = 'square'): Nota[] => notas.map(([n, t, d]) => [880 * 2 ** (n / 12), t * passo, d * passo * 0.9, v, tipo]);
export const TOQUES: { nome: string; notas: Nota[] }[] = [
  { nome: 'Trim-trim', notas: [0, 1].flatMap((k) => Array.from({ length: 12 }, (_, i): Nota => [i % 2 ? 1480 : 1175, k * 0.95 + i * 0.05, 0.05, 0.055, 'square'])) },
  { nome: 'Forró do Calango', notas: canta(0.13, [[0, 0, 1], [0, 1, 1], [3, 2, 1], [7, 3, 2], [5, 5, 1], [3, 6, 1], [5, 7, 2], [3, 9, 1], [0, 10, 1], [-2, 11, 1], [0, 12, 3], [7, 15, 1], [5, 16, 1], [3, 17, 1], [0, 18, 3]]) },
  { nome: 'Amor no Orelhão', notas: canta(0.2, [[7, 0, 2], [8, 2, 1], [7, 3, 2], [3, 5, 1], [5, 6, 3], [2, 9, 2], [3, 11, 3]], 0.075, 'triangle') },
  { nome: 'Maré Mansa', notas: canta(0.16, [[0, 1, 1], [4, 1, 1], [0, 3, 1], [4, 3, 1], [2, 5, 1], [5, 5, 1], [2, 7, 1], [5, 7, 1], [4, 9, 1], [7, 9, 1], [9, 11, 1], [7, 12, 1], [4, 13, 2]]) },
  { nome: 'Grilo', notas: [0, 0.7, 1.4].flatMap((t) => Array.from({ length: 7 }, (_, i): Nota => [2790 + (i % 2) * 130, t + i * 0.045, 0.035, 0.045, 'triangle'])) },
  { nome: 'Só tremer', notas: [] },
];
/** Barulhinhos do aparelho. */
export const SONS: Record<string, Nota[]> = {
  mensagem: [[1568, 0, 0.09, 0.06, 'square'], [1568, 0.14, 0.09, 0.06, 'square'], [2093, 0.28, 0.2, 0.06, 'square']],
  liga: [[440, 0, 0.9, 0.05, 'sine']], tecla: [[1320, 0, 0.035, 0.03, 'square']], erro: [[330, 0, 0.12, 0.05, 'square']],
  fim: [[660, 0, 0.12, 0.05, 'square'], [440, 0.14, 0.12, 0.05, 'square'], [294, 0.28, 0.25, 0.05, 'square']],
  come: [[990, 0, 0.04, 0.045, 'square'], [1320, 0.04, 0.05, 0.045, 'square']], grilo: [[1320, 0, 0.05, 0.05, 'square'], [1760, 0.06, 0.05, 0.05, 'square'], [2349, 0.12, 0.1, 0.05, 'square']],
  cheio: [[1047, 0, 0.1, 0.05, 'square'], [1568, 0.12, 0.18, 0.05, 'square']],
};
