/** As cinco casas à venda e a corretora. Dinheiro em centavos, prazos em dias do jogo. */
export type IdCasa = 'quitinete' | 'morro' | 'quintal' | 'praia' | 'luxo';
export const DE_ALUGUEL = 'socorro';
export type Moradia = IdCasa | typeof DE_ALUGUEL;

export interface CasaAVenda {
  id: IdCasa;
  servico: number;
  nome: string;
  /** Como se fala dela no meio de uma frase. */
  curto: string;
  bairro: string;
  regiao: string;
  preco: number;
  /** O prédio dela no mapa. */
  bloco: string;
  indice: number;
  /** Porta própria, quando não é a do prédio (medida ao longo da fachada). */
  porta?: { v: number; largura: number; altura: number };
  /** Gasto parado por hora: kWh e litros (a casa maior gasta mais). */
  luz: number;
  agua: number;
  /** Vagas da garagem. */
  vagas: number;
  /** O que o corretor diz para vender. */
  propaganda: string;
}

export const CORRETORA = { servico: 147, nome: 'Chave Certa Imóveis', corretor: 'Seu Valdir', bloco: '5,3', indice: 88 };

export const CASAS: CasaAVenda[] = [
  { id: 'quitinete', servico: 148, nome: 'Quitinete do Centro', curto: 'a quitinete', bairro: 'Centro', regiao: 'centro', preco: 150000, bloco: '4,3', indice: 96, porta: { v: 0, largura: 0.92, altura: 2.2 }, luz: 0.09, agua: 0.4, vagas: 0, propaganda: 'Em cima da loja de tecidos, com janela para a avenida.' },
  { id: 'morro', servico: 149, nome: 'Casa do Morro', curto: 'a casa do morro', bairro: 'Vila do Morro', regiao: 'morro', preco: 220000, bloco: '4,2', indice: 37, luz: 0.13, agua: 0.8, vagas: 0, propaganda: 'Uma laje com churrasqueira e a cidade toda na frente.' },
  { id: 'quintal', servico: 150, nome: 'Casa com Quintal', curto: 'a casa com quintal', bairro: 'Perto da lagoa', regiao: 'rural', preco: 350000, bloco: '4,5', indice: 3, luz: 0.2, agua: 2, vagas: 1, propaganda: 'Mangueira no quintal, rede na varanda e garagem.' },
  { id: 'praia', servico: 151, nome: 'Casa de Praia', curto: 'a casa de praia', bairro: 'Praia do Sol', regiao: 'praia', preco: 600000, bloco: '9,2', indice: 33, luz: 0.32, agua: 4, vagas: 0, propaganda: 'Varandão, chuveiro de fora e pé na areia.' },
  { id: 'luxo', servico: 152, nome: 'Casa do Bairro Alto', curto: 'a casa de luxo', bairro: 'Bairro Alto', regiao: 'alto', preco: 1200000, bloco: '7,1', indice: 14, luz: 0.65, agua: 8, vagas: 3, propaganda: 'Dois andares, piscina e garagem para três veículos.' },
];

export const casaDoServico = (id: number): CasaAVenda | undefined => CASAS.find((c) => c.servico === id);
export const casaDe = (id: IdCasa): CasaAVenda => CASAS.find((c) => c.id === id)!;

/** Compra parcelada: entrada, depois uma parcela por semana, com um pouco de juro. */
export const PARCELAS = 10;
const ENTRADA = 0.3;
const JURO = 1.1;
export const SEMANA = 7;
/** Dias de atraso para perder a casa. */
export const PERDE = 14;
export const entrada = (preco: number): number => Math.round((preco * ENTRADA) / 500) * 500;
export const parcela = (preco: number): number => Math.ceil(((preco - entrada(preco)) * JURO) / PARCELAS / 100) * 100;

// ------------------------------------------------------------------ móveis e tinta

export type Vaga = 'sofa' | 'cama' | 'tv' | 'geladeira' | 'som' | 'quadro1' | 'quadro2' | 'quadro3';
export interface MovelAVenda {
  nome: string;
  detalhe: string;
  preco: number;
}
/** O que cabe em cada lugar da casa; o número 0 é o que já vem com ela. */
export const MOVEIS: Record<Exclude<Vaga, `quadro${number}`>, MovelAVenda[]> = {
  sofa: [
    { nome: 'Sofá antigo', detalhe: 'Veio com a casa', preco: 0 },
    { nome: 'Sofá azul de três lugares', detalhe: 'Sentado, você descansa um pouco', preco: 28000 },
    { nome: 'Sofá de couro', detalhe: 'Sentado, você descansa bem mais', preco: 65000 },
  ],
  cama: [
    { nome: 'Cama simples', detalhe: 'Veio com a casa', preco: 0 },
    { nome: 'Cama de casal', detalhe: 'Acorda mais disposto', preco: 32000 },
    { nome: 'Cama box grande', detalhe: 'Acorda novinho em folha', preco: 78000 },
  ],
  tv: [
    { nome: 'Sem TV', detalhe: 'O lugar está vazio', preco: 0 },
    { nome: 'TV de tubo, 20 polegadas', detalhe: 'Diverte', preco: 39000 },
    { nome: 'Telona de 34 polegadas', detalhe: 'Diverte quase o dobro', preco: 98000 },
  ],
  geladeira: [
    { nome: 'Geladeira branca', detalhe: 'Veio com a casa', preco: 0 },
    { nome: 'Geladeira vermelha nova', detalhe: 'Gasta metade da luz', preco: 48000 },
    { nome: 'Geladeira de aço grande', detalhe: 'Gasta menos luz e cabe mais comida', preco: 92000 },
  ],
  som: [
    { nome: 'Sem som', detalhe: 'O lugar está vazio', preco: 0 },
    { nome: 'Aparelho de som', detalhe: 'As três rádios em casa', preco: 24000 },
    { nome: 'Torre de som', detalhe: 'Som alto, diverte mais', preco: 59000 },
  ],
};
/** Quadros de parede: nome, figura e preço. */
export const QUADROS_A_VENDA: [string, number, number][] = [['Parede vazia', -1, 0], ['Jangada no mar', 4, 2500], ['Pôster do Verdão', 1, 1500], ['Baile de forró', 2, 1800], ['Retrato da família', 5, 2000], ['Santo protetor', 6, 1500], ['Espelho', 3, 3500], ['Relógio de parede', 12, 2200]];
export const NOME_DA_VAGA: Record<Vaga, string> = { sofa: 'Sofá', cama: 'Cama', tv: 'TV', geladeira: 'Geladeira', som: 'Som', quadro1: 'Quadro da sala', quadro2: 'Quadro do quarto', quadro3: 'Quadro da cozinha' };

export const TINTA = 4000;
/** Tintas de parede: nome, barra de baixo e cor de cima. */
export const TINTAS: [string, string, string][] = [
  ['A cor da casa', '', ''],
  ['Branco', '#d8d6ce', '#f6f4ee'], ['Amarelo', '#d9a441', '#fbe9b8'], ['Azul', '#4a7fb0', '#d3e6f2'], ['Verde', '#4f9a6a', '#d8eed8'],
  ['Rosa', '#c56a80', '#f8dfe2'], ['Laranja', '#c96a35', '#fbdcc0'], ['Lilás', '#8a6aa8', '#e9def2'], ['Vinho', '#6a2430', '#d9b3a8'],
];

// ------------------------------------------------------------------ na rua

/** O portão da garagem de cada casa que tem uma (medidas do jogo). */
export const PORTAO_DA_GARAGEM: Partial<Record<IdCasa, [number, number]>> = { quintal: [263.18, 449.74], luxo: [935.05, -486.81] };
/** Portões de gente que ficam sempre abertos: por eles se chega na porta das casas à venda. */
export const PORTOES_ABERTOS: [number, number][] = [[261.62, 456.26], [1631.96, -163.55], [942.15, -466.36]];
