import type { Especie } from './Bando';

/** Quem mora em cada lugar: espécie, pelo (sem isso, sorteado) e quantos. */
export type Turma = [Especie, number, number?][];
export interface Lugar {
  x: number;
  z: number;
  /** Até onde passeiam (m). */
  r: number;
  jeito: 'pasto' | 'cao' | 'bando' | 'ceu' | 'nada';
  turma: Turma;
  /** Cachorro que toma conta do lugar: late para quem chega perto. */
  bravo?: boolean;
  /** Altura do voo (m). */
  alto?: number;
  /** O caminho de quem nada (x, z). */
  volta?: [number, number][];
}

const quintal = (x: number, z: number, v = 0): Lugar => ({ x, z, r: 6.5, jeito: 'pasto', turma: [['galo', 1, v % 2], ['galinha', 2], ['pintinho', 3]] });

/** Lugares com bicho certo. Os outros aparecem sorteados pela rua, conforme o bairro. */
export const LUGARES: Lugar[] = [
  // a zona rural: gado, cabras, jumentos, cavalos e os quintais
  { x: -188, z: 584, r: 17, jeito: 'pasto', turma: [['vaca', 2], ['zebu', 1], ['bezerro', 1]] },
  { x: -380, z: 576, r: 17, jeito: 'pasto', turma: [['zebu', 1], ['vaca', 1], ['bezerro', 1]] },
  { x: -156, z: 792, r: 17, jeito: 'pasto', turma: [['vaca', 2], ['bezerro', 1]] },
  { x: 20, z: 704, r: 16, jeito: 'pasto', turma: [['cabra', 3], ['cabrito', 2]] },
  { x: -364, z: 704, r: 16, jeito: 'pasto', turma: [['cabra', 2], ['cabrito', 2]] },
  { x: -20, z: 600, r: 13, jeito: 'pasto', turma: [['selado', 1, 0], ['cavalo', 1], ['potro', 1]] },
  { x: -276, z: 632, r: 13, jeito: 'pasto', turma: [['selado', 1, 3], ['cavalo', 1]] },
  { x: 60, z: 784, r: 13, jeito: 'pasto', turma: [['jumento', 1], ['jumentinho', 1], ['selado', 1, 1]] },
  quintal(-324, 560),
  quintal(-212, 576, 1),
  quintal(36, 592),
  quintal(-308, 688, 1),
  quintal(68, 704),
  quintal(-180, 776, 1),
  quintal(-52, 824),
  // as áreas pobres da cidade: cavalo de montar perto da praça e no terreno
  { x: -148, z: -176, r: 5, jeito: 'pasto', turma: [['selado', 1, 2]] },
  { x: -76, z: 40, r: 5, jeito: 'pasto', turma: [['selado', 1, 0]] },
  { x: 1580, z: 248, r: 5, jeito: 'pasto', turma: [['selado', 1, 3], ['potro', 1]] },
  // o caramelo da bodega e o cachorro que toma conta do ferro-velho
  { x: 32, z: -5.5, r: 5, jeito: 'cao', turma: [['cachorro', 1, 0]] },
  { x: -250, z: 270, r: 8, jeito: 'cao', turma: [['cachorro', 1, 1], ['cachorro', 1, 2]], bravo: true },
  // pombos nas praças, na igreja e no calçadão
  { x: 634, z: -14, r: 15, jeito: 'bando', turma: [['pombo', 7, 0], ['pombo', 1, 1]] },
  { x: 712, z: -36, r: 8, jeito: 'bando', turma: [['pombo', 5, 0], ['pombo', 1, 1]] },
  { x: 679, z: 24, r: 6, jeito: 'bando', turma: [['pombo', 5, 0]] },
  { x: -114, z: -163, r: 11, jeito: 'bando', turma: [['pombo', 6, 0]] },
  { x: 1569, z: 250, r: 11, jeito: 'bando', turma: [['pombo', 6, 0]] },
  { x: 1415, z: -90, r: 10, jeito: 'bando', turma: [['pombo', 5, 0]] },
  // urubus rodando no alto
  { x: -257, z: 273, r: 20, jeito: 'ceu', alto: 30, turma: [['urubu', 3]] },
  { x: -120, z: 690, r: 28, jeito: 'ceu', alto: 38, turma: [['urubu', 3]] },
  { x: 1790, z: 499, r: 22, jeito: 'ceu', alto: 32, turma: [['urubu', 3]] },
  // Lagoa da Messejana: patos com os patinhos perto do cais e da ilha, cisnes no meio
  { x: 728, z: 505, r: 24, jeito: 'nada', volta: [[738, 498], [735, 515], [715, 522], [700, 508], [712, 498]], turma: [['pato', 1, 0], ['pato', 1, 2], ['patinho', 4]] },
  { x: 785, z: 515, r: 24, jeito: 'nada', volta: [[765, 500], [790, 502], [806, 516], [790, 530], [766, 518]], turma: [['cisne', 1, 0], ['cisne', 1, 0], ['cisnezinho', 2]] },
  { x: 690, z: 612, r: 24, jeito: 'nada', volta: [[684, 590], [706, 596], [712, 622], [692, 636], [680, 615]], turma: [['cisne', 2, 1], ['cisnezinho', 2]] },
  { x: 500, z: 520, r: 24, jeito: 'nada', volta: [[480, 510], [510, 506], [530, 518], [512, 536], [486, 530]], turma: [['pato', 1, 1], ['pato', 1, 0], ['patinho', 3]] },
  { x: 460, z: 620, r: 24, jeito: 'nada', volta: [[442, 604], [466, 598], [484, 616], [470, 640], [446, 634]], turma: [['pato', 2], ['cisne', 1, 0]] },
  { x: 720, z: 484, r: 5, jeito: 'pasto', turma: [['pato', 1, 0], ['pato', 1, 1]] },
];

/** Quem aparece sorteado em cada bairro: quantos grupos de cada (computador; no celular, menos). */
export interface Sorteio {
  cao?: number;
  gato?: number;
  muro?: number;
  passarinho?: number;
  terreiro?: number;
  estrada?: number;
  caranguejo?: number;
  gaivota?: number;
  gaivotaNoCeu?: number;
}
export const POR_BAIRRO: Record<string, Sorteio> = {
  esperanca: { cao: 2, gato: 1, muro: 2, passarinho: 2 },
  vilanova: { cao: 2, gato: 1, muro: 2, passarinho: 2, estrada: 1 },
  morro: { cao: 2, gato: 2, muro: 2, passarinho: 1, terreiro: 1, estrada: 1 },
  rural: { cao: 1, passarinho: 2, estrada: 1 },
  centro: { cao: 1, gato: 1, passarinho: 1 },
  publica: { cao: 1, passarinho: 1 },
  industrial: { cao: 2, gato: 1, passarinho: 1 },
  distrito: { cao: 2, passarinho: 1 },
  lagoa: { cao: 1, passarinho: 2 },
  praia: { cao: 1, caranguejo: 3, gaivota: 1, gaivotaNoCeu: 1 },
  palmeiras: { gato: 1, muro: 1, passarinho: 2 },
  residencial: { cao: 1, gato: 1, muro: 1, passarinho: 2 },
  jardim: { muro: 1, passarinho: 2 },
  alto: { muro: 1, passarinho: 1 },
  mata: { passarinho: 1 },
};
