import type { IdCasa, Moradia } from '../imoveis/dados';
import { sorteio } from '../world/dentro/texturas';

/** Lar dos Bichos (adoção) e Ração do Sertão: os prédios no mapa. Dinheiro em centavos. */
export const LAR = { servico: 156, nome: 'Lar dos Bichos', dona: 'Dona Cidinha', bloco: '3,3', indice: 271 };
export const RACAO = { servico: 157, nome: 'Ração do Sertão', dono: 'Seu Abdias', bloco: '3,3', indice: 45 };

export type Tipo = 'cachorro' | 'gato';
export type Genio = 'medroso' | 'brincalhao' | 'preguicoso';
export const GENIO: Record<Genio, { nome: string; conta: string; fome: number; tedio: number; brinca: number }> = {
  medroso: { nome: 'medroso', conta: 'Se assusta com correria. Com calma e carinho, vira a sua sombra.', fome: 1, tedio: 0.9, brinca: 0.8 },
  brincalhao: { nome: 'brincalhão', conta: 'Quer brincar todo dia. Parado, fica triste mais depressa.', fome: 1.15, tedio: 1.45, brinca: 1.5 },
  preguicoso: { nome: 'preguiçoso', conta: 'Dorme em qualquer canto e come pouco. Busca a bolinha andando.', fome: 0.8, tedio: 0.7, brinca: 0.7 },
};
export const GENIOS = Object.keys(GENIO) as Genio[];
/** A cor de cada pelo, na ordem de `DE_QUATRO`. */
export const PELOS: Record<Tipo, string[]> = { cachorro: ['caramelo', 'preto', 'malhado'], gato: ['tigrado', 'laranja', 'preto', 'frajola'] };
/** (o gatinho não tem o pelo preto: do 2 ele pula para o frajola) */
export const PELO_DE_FILHOTE = (tipo: Tipo, v: number) => (tipo === 'gato' && v >= 2 ? 2 : v);

export const NOMES = ['Pipoca', 'Farofa', 'Paçoca', 'Bolota', 'Rapadura', 'Tapioca', 'Biscoito', 'Cuscuz', 'Mel', 'Tigrão', 'Canjica', 'Baião', 'Jujuba', 'Pitomba', 'Cocada', 'Faísca', 'Fubá', 'Moleque', 'Estrela', 'Amendoim', 'Caju', 'Pretinha', 'Zeca', 'Lampião'];
export const LETRAS = 12;

/** Quantos bichos cabem em cada casa. */
export const CABEM: Record<Moradia, number> = { socorro: 2, quitinete: 2, morro: 3, quintal: 4, praia: 4, luxo: 5 };
/** Os potes e as caminhas em cada casa (x, y, z; na de aluguel, medidas do jogo). */
export interface Canto {
  potes: [number, number, number];
  /** Para que lado dos potes o bicho fica (x, z). */
  lado: [number, number];
  camas: [number, number, number][];
}
export const CANTO: Record<Moradia, Canto> = {
  socorro: { potes: [-10.82, 0.476, 19.3], lado: [0, 1], camas: [[-10.7, 0.476, 18.55], [-7.15, 0.476, 17.95]] },
  quitinete: { potes: [6.3, 2.905, -0.45], lado: [0, -1], camas: [[5.35, 2.905, -0.55], [4.55, 2.905, -1.75]] },
  morro: { potes: [1.45, 0.005, -0.35], lado: [0, -1], camas: [[2.35, 0.005, -0.6], [0, 0.005, -4.2], [1.85, 0.005, -4.2]] },
  quintal: { potes: [-0.35, 0.005, -9.1], lado: [0, -1], camas: [[-1.15, 0.005, -9.2], [6.5, 0.005, -9.3], [6.5, 0.005, -11.0], [2.3, 0.005, -9.2]] },
  praia: { potes: [2.05, 0.005, -0.35], lado: [0, -1], camas: [[2.9, 0.005, -0.5], [4.05, 0.005, -0.5], [0.55, 0.005, -2.6], [2.3, 0.005, -2.6]] },
  luxo: { potes: [-4.6, 0.005, -6.3], lado: [0.25, -1], camas: [[-4.45, 0.005, -5.5], [4.45, 0.005, -5.4], [4.45, 0.005, -6.4], [-3.0, 0.005, -7.5], [3.6, 0.005, -0.6]] },
};
export const casaPropria = (m: Moradia): m is IdCasa => m !== 'socorro';

// ------------------------------------------------------------------ a loja de ração

export type Coisa = 'racao' | 'petisco' | 'remedio' | 'cama' | 'bolinha' | 'ratinho';
export const A_VENDA: { id: Coisa; nome: string; detalhe: string; preco: number; vem: number; so1?: boolean }[] = [
  { id: 'racao', nome: 'Saco de ração (12 porções)', detalhe: 'Serve para cachorro e gato. Uma porção por refeição.', preco: 1200, vem: 12 },
  { id: 'petisco', nome: 'Petisco (4)', detalhe: 'Alegra o de casa e conquista o de rua.', preco: 300, vem: 4 },
  { id: 'cama', nome: 'Caminha de pano', detalhe: 'Quem dorme bem acorda mais alegre. Uma para cada bicho.', preco: 1800, vem: 1 },
  { id: 'bolinha', nome: 'Bolinha de borracha', detalhe: 'Você joga, o cachorro busca.', preco: 400, vem: 1, so1: true },
  { id: 'ratinho', nome: 'Ratinho de pano', detalhe: 'O gato caça e traz de volta.', preco: 400, vem: 1, so1: true },
  { id: 'remedio', nome: 'Remédio de pulga', detalhe: 'Acaba com a coceira e protege por 7 dias.', preco: 900, vem: 1 },
];
export const COLEIRAS: [nome: string, cor: string][] = [['vermelha', '#c8261e'], ['azul', '#2458b8'], ['amarela', '#f0b81e'], ['verde', '#2f8f45'], ['rosa', '#e0669a'], ['preta', '#1c1c20']];
export const PRECO_DA_COLEIRA = 500;

// ------------------------------------------------------------------ quem espera uma casa

export interface Esperando {
  id: string;
  tipo: Tipo;
  filhote: boolean;
  pelo: number;
  genio: Genio;
  historia: string;
}
const HISTORIAS: Record<Tipo, string[]> = {
  cachorro: ['Apareceu na porta num dia de chuva, dentro de uma caixa de banana.', 'O dono se mudou e deixou para trás. Ainda espera na janela.', 'Morava na feira e vivia de pastel. Já emagreceu um pouquinho.', 'Veio da beira da estrada. Hoje já deita de barriga para cima.', 'Era de um pescador que foi morar longe. Adora barulho de água.'],
  gato: ['Nasceu em cima do forro da igreja. O padre trouxe a ninhada toda.', 'Foi encontrado dormindo no motor de um carro. Saiu sem um arranhão.', 'Vivia no telhado da padaria. Por isso o gosto por pão.', 'Uma menina achou no bueiro e desceu para buscar. Os dois passam bem.', 'Chegou miando mais alto que o sino da igreja.'],
};
/** Quem está no Lar: a turma muda a cada três dias. */
export function esperando(dia: number): Esperando[] {
  const vez = Math.floor(Math.max(0, dia - 1) / 3);
  const r = sorteio(vez * 97 + 13);
  r();
  const escolhe = <T,>(l: readonly T[]) => l[Math.floor(r() * l.length) % l.length];
  const h = { cachorro: [...HISTORIAS.cachorro], gato: [...HISTORIAS.gato] };
  // (a cada turma, um de cada cor)
  const gira = Math.floor(r() * 3);
  const n = { cachorro: 0, gato: 0 };
  return ([['cachorro', false], ['cachorro', true], ['gato', false], ['gato', true], ['cachorro', false], ['gato', false]] as [Tipo, boolean][]).map(([tipo, filhote], i) => {
    const k = (gira + n[tipo]++) % 3;
    const pelo = tipo === 'cachorro' ? k : filhote ? [0, 1, 3][k] : (k + vez) % 4;
    return { id: `${vez}-${i}`, tipo, filhote, pelo, genio: GENIOS[(Math.floor(r() * 3) + i) % 3], historia: h[tipo].splice(h[tipo].indexOf(escolhe(h[tipo])), 1)[0] };
  });
}

// ------------------------------------------------------------------ na rua

/** Bicho sem casa, sempre no mesmo canto. Três dias de comida e carinho e ele vai com você. */
export interface DeRua {
  id: string;
  tipo: Tipo;
  filhote: boolean;
  pelo: number;
  genio: Genio;
  x: number;
  z: number;
  onde: string;
}
export const DE_RUA: DeRua[] = [
  { id: 'pretinho', tipo: 'cachorro', filhote: false, pelo: 1, genio: 'medroso', x: -45, z: 103, onde: 'na esquina da academia' },
  { id: 'tigrada', tipo: 'gato', filhote: false, pelo: 0, genio: 'preguicoso', x: 19, z: -7, onde: 'perto da bodega' },
  { id: 'malhado', tipo: 'cachorro', filhote: false, pelo: 2, genio: 'brincalhao', x: 742, z: 468, onde: 'no cais da lagoa' },
  { id: 'laranja', tipo: 'gato', filhote: true, pelo: 1, genio: 'brincalhao', x: 1797, z: -80, onde: 'na entrada do píer' },
];
export const DIAS_PARA_CONFIAR = 3;
