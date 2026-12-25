import type { Cor } from '../world/dentro/molde';
import type { Material } from '../world/dentro/texturas';

/**
 * A planta do Liceu, em metros: x = 0 no meio da porta da rua, z = 0 na parede da frente, o fundo
 * para z negativo. Um pátio a céu aberto no meio, corredor em volta, as salas dos dois lados e, no
 * fundo, a cantina, a quadra e a piscina.
 */
export type Id =
  | 'hall' | 'corS' | 'corN' | 'corO' | 'corL' | 'patio' | 'diretoria' | 'professores' | 'sala1' | 'sala2' | 'sala3' | 'sala4'
  | 'lab' | 'biblioteca' | 'banheiro' | 'banheiroF' | 'frente' | 'quintal' | 'cantina' | 'quadra' | 'luta' | 'piscina';

export interface Ala {
  nome: string;
  /** Faces de dentro das paredes: x0, z0 (fundo), x1, z1 (frente). */
  r: [number, number, number, number];
  H: number;
  piso: [Material, Cor];
  paredes: { ate?: number; mat: Material; cor: Cor }[];
  /** Sem teto: a céu aberto. */
  teto: [Material, Cor] | null;
  /** Lâmpadas: quantas no x e no z. */
  luzes: [number, number];
  forca?: number;
  /** Tamanho dos pedaços do piso (m): menor deixa a sombra dos móveis mais fina. */
  passo?: number;
  rodape?: Cor;
}

const VERDE = '#3f8f76';
const CREME = '#f4efdc';
const barra = (cor: Cor, cima: Cor = CREME): Ala['paredes'] => [{ ate: 1.25, mat: 'tinta', cor }, { ate: 1.32, mat: 'tinta', cor: '#ffffff' }, { mat: 'tinta', cor: cima }];
const FORRO: [Material, Cor] = ['forro', '#ffffff'];
const GRANI: [Material, Cor] = ['granilite', '#cfc8b8'];
const cor = (nome: string, r: Ala['r'], luzes: [number, number]): Ala => ({ nome, r, H: 3.4, piso: ['granilite', '#d6cfbe'], paredes: barra(VERDE), teto: ['tinta', '#f7f4ea'], luzes, forca: 2.6, passo: 0.8 });
const sala = (nome: string, r: Ala['r'], tinta: Cor): Ala => ({ nome, r, H: 3.2, piso: GRANI, paredes: barra(tinta), teto: FORRO, luzes: [2, 2], forca: 4.2, passo: 0.6, rodape: '#6b5138' });

export const ALAS: Record<Id, Ala> = {
  hall: { nome: 'Entrada', r: [-6.9, -6.9, 6.9, 0], H: 3.6, piso: ['granilite', '#d6cfbe'], paredes: barra(VERDE), teto: FORRO, luzes: [3, 1], forca: 4.6, passo: 0.6 },
  corS: cor('Corredor da frente', [-13.9, -9.9, 13.9, -7.1], [4, 1]),
  corN: cor('Corredor do fundo', [-13.9, -28.9, 13.9, -26.1], [4, 1]),
  corO: cor('Corredor das salas', [-13.9, -25.9, -11.1, -10.1], [1, 3]),
  corL: cor('Corredor do laboratório', [11.1, -25.9, 13.9, -10.1], [1, 3]),
  patio: { nome: 'Pátio', r: [-10.9, -25.9, 10.9, -10.1], H: 3.7, piso: ['granilite', '#c9bfa9'], paredes: barra(VERDE), teto: null, luzes: [0, 0], passo: 0.9 },
  diretoria: { ...sala('Diretoria', [-13.9, -6.9, -7.1, 0], '#8a6a4a'), luzes: [2, 1] },
  professores: { ...sala('Sala dos professores', [7.1, -6.9, 13.9, 0], '#6a7f9a'), luzes: [2, 1] },
  sala1: sala('Sala 1 · Português e Inglês', [-22.9, -8.5, -14.1, 0], '#4a7fb0'),
  sala2: sala('Sala 2 · Matemática', [-22.9, -16.9, -14.1, -8.7], '#b5653c'),
  sala3: sala('Sala 3 · História e Geografia', [-22.9, -24.9, -14.1, -17.1], '#7a8f45'),
  sala4: sala('Sala 4 · Artes', [14.1, -16.9, 22.9, -8.7], '#a0629a'),
  lab: { ...sala('Laboratório · Clube de Ciência', [14.1, -8.5, 22.9, 0], '#4a95a0'), paredes: [{ ate: 1.6, mat: 'azulejo', cor: '#ffffff' }, { ate: 1.68, mat: 'azulejo', cor: '#4a95a0' }, { mat: 'tinta', cor: '#f1f5f2' }] },
  biblioteca: { ...sala('Biblioteca · Clube do Livro', [14.1, -24.9, 22.9, -17.1], '#7a4a3a'), piso: ['madeira', '#b98a5c'], luzes: [2, 2], forca: 3.6 },
  frente: { nome: 'Entrada da rua', r: [-17.9, 0.2, 17.9, 16], H: 4.2, piso: ['granilite', '#c4b89f'], paredes: [{ ate: 1.25, mat: 'tinta', cor: VERDE }, { ate: 1.36, mat: 'tinta', cor: '#ffffff' }, { mat: 'tinta', cor: '#f0e6c8' }], teto: null, luzes: [0, 0], passo: 0.95 },
  quintal: { nome: 'Pátio de trás', r: [-13.9, -62, 13.9, -46.2], H: 3.2, piso: ['granilite', '#b9ad98'], paredes: [{ ate: 0.5, mat: 'tinta', cor: '#7f7564' }, { mat: 'tinta', cor: '#d9cba6' }], teto: null, luzes: [0, 0], passo: 0.95 },
  banheiro: { nome: 'Banheiro · Masculino', r: [-22.9, -28.9, -14.1, -25.1], H: 3.2, piso: ['ceramica', '#dfe6e4'], paredes: [{ ate: 1.9, mat: 'azulejo', cor: '#ffffff' }, { ate: 2, mat: 'azulejo', cor: '#4a7fb0' }, { mat: 'tinta', cor: '#f4f4ee' }], teto: FORRO, luzes: [2, 1], forca: 3.6 },
  banheiroF: { nome: 'Banheiro · Feminino', r: [14.1, -28.9, 22.9, -25.1], H: 3.2, piso: ['ceramica', '#eadfe2'], paredes: [{ ate: 1.9, mat: 'azulejo', cor: '#ffffff' }, { ate: 2, mat: 'azulejo', cor: '#b0508a' }, { mat: 'tinta', cor: '#f4f4ee' }], teto: FORRO, luzes: [2, 1], forca: 3.6 },
  cantina: { nome: 'Cantina', r: [-8.9, -42, 8.9, -29.1], H: 3.8, piso: ['ceramica', '#e6d3b4'], paredes: [{ ate: 1.5, mat: 'azulejo', cor: '#ffffff' }, { ate: 1.6, mat: 'azulejo', cor: '#e0a030' }, { mat: 'tinta', cor: '#fbf1d8' }], teto: FORRO, luzes: [3, 3], forca: 4.6, passo: 0.7 },
  quadra: { nome: 'Quadra', r: [-35.9, -46, -9.1, -29.1], H: 7.6, piso: ['tinta', '#4f86b0'], paredes: [{ ate: 2.2, mat: 'tinta', cor: VERDE }, { ate: 2.32, mat: 'tinta', cor: '#f2c12e' }, { mat: 'tinta', cor: '#eee8d6' }], teto: ['liso', '#c3c9cc'], luzes: [4, 2], forca: 17, passo: 0.95 },
  luta: { nome: 'Sala de luta', r: [-35.9, -28.9, -23.1, -19], H: 3.6, piso: ['madeira', '#a87a4e'], paredes: barra('#a8322a'), teto: FORRO, luzes: [2, 2], forca: 5, passo: 0.7 },
  piscina: { nome: 'Piscina', r: [9.1, -46, 34.9, -29.1], H: 3.4, piso: ['ceramica', '#d9d2c0'], paredes: [{ ate: 1.5, mat: 'azulejo', cor: '#ffffff' }, { ate: 1.65, mat: 'azulejo', cor: '#2f86c0' }, { mat: 'tinta', cor: '#f1f5f2' }], teto: null, luzes: [0, 0], passo: 0.95 },
};
/** O terreno inteiro: largura, até onde vai o fundo e o z do portão da rua. */
export const LARGO = 72;
export const FUNDO = 62.4;
export const FRENTE = 16;

/** Passagem entre duas salas. No plano z = p vai de a0 a a1 no x; no plano x = p, de a0 a a1 no z. */
export interface Passagem {
  a: Id;
  b: Id;
  eixo: 'x' | 'z';
  p: number;
  a0: number;
  a1: number;
  h: number;
  /** Tem batente e folha de porta; sem isso é vão livre. */
  porta?: boolean;
}

const P = (a: Id, b: Id, eixo: 'x' | 'z', p: number, a0: number, a1: number, h = 2.15, porta = true): Passagem => ({ a, b, eixo, p, a0, a1, h, porta });
/** Os vãos entre o corredor e o pátio, com um pilar entre cada dois. */
const vaos = (b: Id, eixo: 'x' | 'z', p: number, de: number, ate: number, n: number): Passagem[] => {
  const L = (ate - de) / n;
  return Array.from({ length: n }, (_, i) => P('patio', b, eixo, p, de + i * L + 0.19, de + (i + 1) * L - 0.19, 2.75, false));
};

export const PASSAGENS: Passagem[] = [
  P('frente', 'hall', 'z', 0.1, -1.7, 1.7, 2.6, false),
  P('hall', 'corS', 'z', -7, -3, 3, 2.7, false),
  P('corS', 'corO', 'z', -10, -13.75, -11.25, 2.9, false),
  P('corS', 'corL', 'z', -10, 11.25, 13.75, 2.9, false),
  P('corO', 'corN', 'z', -26, -13.75, -11.25, 2.9, false),
  P('corL', 'corN', 'z', -26, 11.25, 13.75, 2.9, false),
  ...vaos('corS', 'z', -10, -10.9, 10.9, 5),
  ...vaos('corN', 'z', -26, -10.9, 10.9, 5),
  ...vaos('corO', 'x', -11, -25.9, -10.1, 4),
  ...vaos('corL', 'x', 11, -25.9, -10.1, 4),
  P('corS', 'diretoria', 'z', -7, -10.9, -9.9),
  P('corS', 'professores', 'z', -7, 9.9, 10.9),
  P('corS', 'sala1', 'x', -14, -8.4, -7.4),
  P('corS', 'lab', 'x', 14, -8.4, -7.4),
  P('corO', 'sala2', 'x', -14, -16.5, -15.5),
  P('corL', 'sala4', 'x', 14, -16.5, -15.5),
  P('corO', 'sala3', 'x', -14, -24.4, -23.4),
  P('corL', 'biblioteca', 'x', 14, -20.4, -19.0),
  P('corN', 'banheiro', 'x', -14, -28.1, -27.1),
  P('corN', 'banheiroF', 'x', 14, -28.1, -27.1),
  P('quadra', 'quintal', 'z', -46.1, -11, -9.6, 2.3),
  P('piscina', 'quintal', 'z', -46.1, 9.6, 11, 2.3),
  P('corN', 'cantina', 'z', -29, -1.7, 1.7, 2.5, false),
  P('corN', 'quadra', 'z', -29, -13.4, -11.4, 2.5, false),
  P('corN', 'piscina', 'z', -29, 11.4, 13.4, 2.5, false),
  P('quadra', 'luta', 'z', -29, -30.6, -29, 2.3, false),
];

/** Janelas para fora: [sala, parede, de, até, altura de baixo, de cima]. */
export const JANELAS: [Id, 'oeste' | 'leste' | 'norte' | 'sul', number, number, number, number][] = [
  ['sala1', 'oeste', -7.4, -4.7, 1.15, 2.55], ['sala1', 'oeste', -4.1, -1.4, 1.15, 2.55],
  ['sala2', 'oeste', -15.9, -13.2, 1.15, 2.55], ['sala2', 'oeste', -12.5, -9.8, 1.15, 2.55],
  ['sala3', 'oeste', -18.7, -17.5, 1.15, 2.55],
  ['sala4', 'leste', -15.9, -13.2, 1.15, 2.55], ['sala4', 'leste', -12.5, -9.8, 1.15, 2.55],
  ['lab', 'leste', -7.4, -4.7, 1.15, 2.55], ['lab', 'leste', -4.1, -1.4, 1.15, 2.55],
  ['biblioteca', 'leste', -24.2, -21.5, 1.15, 2.55], ['biblioteca', 'leste', -20.9, -18.2, 1.15, 2.55],
  ['diretoria', 'sul', -12.2, -9.6, 1.1, 2.4], ['professores', 'sul', 9.2, 11.8, 1.1, 2.4],
  ['luta', 'oeste', -27.6, -24.6, 1.7, 2.9], ['luta', 'oeste', -23.4, -20.4, 1.7, 2.9],
  ['quadra', 'norte', -34.5, -26.6, 4.4, 6.6], ['quadra', 'norte', -26, -19, 4.4, 6.6], ['quadra', 'norte', -18.4, -10.5, 4.4, 6.6],
  ['quadra', 'oeste', -44.5, -38.2, 4.4, 6.6], ['quadra', 'oeste', -37.4, -31, 4.4, 6.6],
];

/** A piscina: a beirada da água (x0, z0, x1, z1), a fundura e a altura da água abaixo da borda. */
export const TANQUE = { r: [13, -43.4, 31, -33] as [number, number, number, number], fundo: 1.5, agua: 0.16, raias: 5 };

/** Em que sala está o ponto (na passagem, vale a primeira das duas). */
export function alaEm(x: number, z: number, folga = 0.12): Id | null {
  for (const id in ALAS) {
    const [x0, z0, x1, z1] = ALAS[id as Id].r;
    if (x > x0 - folga && x < x1 + folga && z > z0 - folga && z < z1 + folga) return id as Id;
  }
  return null;
}

/** O nome curto da sala ("Sala 2"). */
export const nomeDaSala = (id: Id): string => ALAS[id].nome.split(' · ')[0];
