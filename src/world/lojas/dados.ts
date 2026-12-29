import type { NomeFeito } from '../../vehicles/oficina';
import type { BlocoDoMapa } from '../marcos/dados';
import { limpaPiso } from '../postos/dados';

/** Um veículo à venda: preço (centavos), o que o vendedor diz e onde fica exposto (u, v e giro). */
export interface Venda {
  modelo: NomeFeito;
  preco: number;
  fala: string;
  onde: [u: number, v: number, giro: number];
}
export interface LojaDeVeiculos {
  id: number;
  tipo: string;
  nome: string;
  regiao: string;
  x: number;
  z: number;
  /** Para onde a frente olha (rad). `u` corre para a rua e `v` para o lado. */
  ang: number;
  cor: string;
  faixa: string;
  linha: string;
  vendedor: string;
  jeito: 'senhor' | 'moça' | 'moço';
  camisa: [string, string];
  vendas: Venda[];
}

/** O terreno (u0, u1, v0, v1), o galpão aberto na frente e a mesa do vendedor. */
export const PISO: [number, number, number, number] = [-7.4, 8.4, -7.8, 7.8];
export const GALPAO: [number, number, number, number] = [-7, -0.4, -7.2, 7.2];
export const MESA: [number, number] = [-3.2, 5.6];
export const ALTO = 4.2;
/** Onde o comprado fica esperando (u, v), de frente para a rua. */
export const ENTREGA: [number, number][] = [[4.4, 2.4], [4.4, 5.2], [4.4, -0.4], [4.4, -3.2]];

/**
 * As três lojas de veículos, todas na Av. Quinze de Novembro, perto de casa. Como os postos e a oficina de
 * pintura, entram por cima do mapa: o arquivo da cidade continua o mesmo.
 */
export const LOJAS: LojaDeVeiculos[] = [
  {
    id: 144, tipo: 'bicicletas', nome: 'Pedal do Bairro', regiao: 'industrial', x: -39.8, z: 118.2, ang: -1.552,
    cor: '#167a3c', faixa: '#ffd21f', linha: 'BICICLETAS NOVAS E USADAS', vendedor: 'Raimundinho', jeito: 'moço', camisa: ['#167a3c', '#ffd21f'],
    vendas: [
      { modelo: 'magrela18', preco: 6000, fala: '18 marchas, leve e ligeira', onde: [-3.2, -4.6, 0.35] },
      { modelo: 'magrelaMotor', preco: 18000, fala: 'pedala sozinha: tem motor e tanque', onde: [-3.2, -1.6, 0.35] },
    ],
  },
  {
    id: 145, tipo: 'motos', nome: 'Duas Rodas Motos', regiao: 'industrial', x: 187.7, z: 152.8, ang: -1.024,
    cor: '#c8262b', faixa: '#f4f1e6', linha: 'MOTOS COM DOCUMENTO NA HORA', vendedor: 'Jucélia', jeito: 'moça', camisa: ['#c8262b', '#f4f1e6'],
    vendas: [
      { modelo: 'cinquentinha', preco: 30000, fala: 'baixinha, econômica e fácil', onde: [-3.4, -6, 0.3] },
      { modelo: 'popinha', preco: 50000, fala: 'pega na primeira e bebe pouco', onde: [-3.4, -3.9, 0.3] },
      { modelo: 'titania125', preco: 75000, fala: 'pau pra toda obra', onde: [-3.4, -1.8, 0.3] },
      { modelo: 'titania150', preco: 95000, fala: 'a que dá grau', onde: [-3.4, 0.3, 0.3] },
      { modelo: 'trovao', preco: 180000, fala: 'a mais braba da cidade', onde: [-3.4, 2.4, 0.3] },
    ],
  },
  {
    id: 146, tipo: 'carros', nome: 'Garagem Asa Branca', regiao: 'industrial', x: -247.5, z: 124.1, ang: -1.636,
    cor: '#1f4fa8', faixa: '#ffffff', linha: 'SEMINOVOS REVISADOS', vendedor: 'Seu Ademar', jeito: 'senhor', camisa: ['#e9edf2', '#1f4fa8'],
    vendas: [
      { modelo: 'fusca', preco: 80000, fala: 'valente, sobe até parede', onde: [-3.5, -5.7, 0] },
      { modelo: 'unico', preco: 120000, fala: 'pequeno e esperto', onde: [-3.5, -3.2, 0] },
      { modelo: 'golaco', preco: 190000, fala: 'arranca que é uma beleza', onde: [-3.5, -0.7, 0] },
      { modelo: 'opalino', preco: 240000, fala: 'seis canecos e pose de patrão', onde: [-3.7, 2, 0] },
      { modelo: 'kombosa', preco: 140000, fala: 'carrega a família e a mudança', onde: [3.9, -6.4, 0] },
      { modelo: 'ht100', preco: 280000, fala: 'caminhão de trabalho, documento em dia', onde: [4.2, 6.4, 0] },
    ],
  },
];

/** As cores que a loja entrega (a oficina de pintura tem as outras). */
export const CORES_DA_LOJA: [string, string][] = [['De fábrica', ''], ['Preto', '#141518'], ['Branco', '#eeece2'], ['Vermelho', '#c8262b'], ['Azul', '#1f4fa8']];

export const naLoja = (l: LojaDeVeiculos, u: number, v: number): [number, number] => [l.x + Math.cos(l.ang) * u - Math.sin(l.ang) * v, l.z + Math.sin(l.ang) * u + Math.cos(l.ang) * v];
/** O rumo de um veículo parado de frente para a rua, com este giro a mais. */
export const rumoNaLoja = (l: LojaDeVeiculos, giro = 0): number => Math.atan2(Math.cos(l.ang), Math.sin(l.ang)) + giro;
/** Onde o comprado espera: na loja dos carros a Kombosa e o caminhão ficam nas pontas. */
export const vagasDaLoja = (l: LojaDeVeiculos): [number, number][] => (l.tipo === 'carros' ? [[4.4, 1.9], [4.4, -1.4], [4.4, -3.6], [11, 0]] : ENTREGA);

export function aplicaLojas(blocos: Record<string, BlocoDoMapa>, bloco: number, ox: number, oz: number): void {
  const [u0, u1, v0, v1] = PISO;
  for (const l of LOJAS) {
    const [c, s] = [Math.cos(l.ang), Math.sin(l.ang)];
    limpaPiso(blocos, bloco, ox, oz, [Math.floor((l.x + ox) / bloco), Math.floor((l.z + oz) / bloco)], (x, z, f) => {
      const [dx, dz] = [x - l.x, z - l.z];
      const [u, v] = [dx * c + dz * s, -dx * s + dz * c];
      return u > u0 - f && u < u1 + 3 + f && v > v0 - f && v < v1 + f;
    });
  }
}
