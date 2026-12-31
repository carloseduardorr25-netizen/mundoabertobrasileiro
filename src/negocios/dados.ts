/** Os quatro negócios que dá para comprar. Dinheiro em centavos. */
export type IdNegocio = 'banca' | 'lavajato' | 'sorveteria' | 'hotel';
export type Encrenca = 'quebrou' | 'faltou' | 'fiscal';

export interface Ramo {
  id: IdNegocio;
  servico: number;
  nome: string;
  /** Como se fala dele no meio de uma frase. */
  curto: string;
  bairro: string;
  preco: number;
  /** Quanto sobra por dia com o negócio no normal. */
  lucro: number;
  propaganda: string;
  mercadoria: string;
  quebra: string;
  /** O que o dono leva de graça, uma vez por dia. */
  mimo: { label: string; itens: string[]; texto: string } | null;
  /** Movimento de cada dia da semana (domingo primeiro). */
  semana: number[];
}

/** A banca fica na Praça da Matriz (medidas do jogo; `ang`: para onde o balcão olha). */
export const BANCA = { servico: 154, nome: 'Banca da Matriz', dono: 'Seu Hélio', x: 657, z: -20, ang: Math.PI };
export const LAVAJATO = { servico: 153, nome: 'Lava-jato Espuma', bloco: '2,3', indice: 118 };

export const RAMOS: Ramo[] = [
  { id: 'banca', servico: BANCA.servico, nome: BANCA.nome, curto: 'a banca', bairro: 'Praça da Matriz, no Centro', preco: 250000, lucro: 10000, propaganda: 'Revista, jornal e bala. Dá pouco trabalho e tem freguês todo dia.', mercadoria: 'revistas e jornais', quebra: 'A porta de enrolar emperrou', mimo: { label: 'Pegar um gibi', itens: ['gibi'], texto: 'Um gibi novinho, por conta da casa.' }, semana: [1.25, 0.95, 0.9, 0.95, 1, 1.05, 1.2] },
  { id: 'lavajato', servico: LAVAJATO.servico, nome: LAVAJATO.nome, curto: 'o lava-jato', bairro: 'Vila Nova', preco: 400000, lucro: 16000, propaganda: 'Carro sujo é o que não falta. Sábado faz fila na porta.', mercadoria: 'sabão, cera e estopa', quebra: 'A bomba de água pifou', mimo: null, semana: [0.7, 0.85, 0.85, 0.95, 1, 1.25, 1.6] },
  { id: 'sorveteria', servico: 25, nome: 'Sorveteria Gelato', curto: 'a sorveteria', bairro: 'Centro', preco: 550000, lucro: 22000, propaganda: 'Com esse calor, sorvete vende até de madrugada.', mercadoria: 'polpa, leite e casquinha', quebra: 'O freezer parou de gelar', mimo: { label: 'Tomar um sorvete', itens: ['sorvete'], texto: 'Duas bolas caprichadas. Patrão não paga!' }, semana: [1.5, 0.8, 0.85, 0.9, 0.95, 1.1, 1.4] },
  { id: 'hotel', servico: 74, nome: 'Pousada Brisa do Mar', curto: 'a pousada', bairro: 'Praia do Sol', preco: 1500000, lucro: 60000, propaganda: 'O melhor negócio da praia. Turista o ano inteiro, e você dorme na suíte de graça.', mercadoria: 'café da manhã e roupa de cama', quebra: 'O elevador enguiçou', mimo: null, semana: [1.3, 0.75, 0.75, 0.85, 1, 1.3, 1.4] },
];
export const ramoDe = (id: IdNegocio): Ramo => RAMOS.find((r) => r.id === id)!;
export const ramoDoServico = (s: number): Ramo | undefined => RAMOS.find((r) => r.servico === s);

/** Partes do lucro de um dia normal. */
export const BRUTO = 1.9;
export const SALARIO = 0.45;
export const LUZ = 0.15;
export const ESTOQUE_CHEIO = 2.1;
/** Quantos dias de mercadoria cabem, e quantos dias normais de lucro cabem no caixa. */
export const DIAS_DE_ESTOQUE = 7;
export const CAIXA_CHEIO = 10;

export const ENCRENCA: Record<Encrenca, { rende: number; aviso: (r: Ramo) => string; recado: (r: Ramo) => string }> = {
  quebrou: { rende: 0.4, aviso: (r) => r.quebra, recado: (r) => `Patrão, deu ruim! ${r.quebra}. Tá vendendo menos da metade. Dá um pulo aqui?` },
  faltou: { rende: 0.3, aviso: () => 'O funcionário faltou', recado: (r) => `Aqui é o vizinho d${r.curto}. Quem trabalha pra ti não veio hoje, acordou doente. Melhor passar lá.` },
  fiscal: { rende: 0.8, aviso: () => 'O fiscal passou', recado: () => 'Patrão, o fiscal da prefeitura deixou um papel. Tem três dias pra resolver, senão ele fecha a gente!' },
};
/** Dias que o fiscal espera. */
export const FISCAL_ESPERA = 3;
