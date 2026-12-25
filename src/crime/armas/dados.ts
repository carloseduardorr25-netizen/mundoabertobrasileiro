/** Números das armas: tudo que se ajusta para ficar mais forte, mais fraco, mais caro ou mais barato está aqui. */

export type NomeArma = 'pistola' | 'mini' | 'sub' | 'fuzil' | 'precisao' | 'fumaca' | 'granada';

export interface Arma {
  nome: string;
  /** Que tipo de arma é, em poucas palavras. */
  tipo: string;
  /** Tecla dela no computador. */
  tecla: number;
  jeito: 'mao' | 'longa' | 'joga';
  /** Quanto tira de vida num tiro no corpo (de 100). */
  dano: number;
  /** Segundos entre um tiro e outro, e se continua atirando com o botão apertado. */
  entre: number;
  rajada: boolean;
  /** Tiros no pente, quanto leva para trocar (s) e quanta munição cabe guardada. */
  pente: number;
  troca: number;
  guarda: number;
  alcance: number;
  /** Quanto o tiro abre (rad): mirando, e a mais sem mirar ou andando. */
  abre: number;
  solto: number;
  /** Quanto o cano sobe a cada tiro (rad). */
  coice: number;
  /** Quanto a vista se aproxima mirando (1 = nada). */
  zoom: number;
  /** Centavos: a arma e uma caixa de munição (ou uma unidade, nas granadas), e quantos tiros vêm nela. */
  preco: number;
  municao: number;
  caixa: number;
}

export const ARMA: Record<NomeArma, Arma> = {
  pistola: { nome: 'Pistola Jangada', tipo: 'Pistola', tecla: 1, jeito: 'mao', dano: 26, entre: 0.19, rajada: false, pente: 12, troca: 1.5, guarda: 96, alcance: 65, abre: 0.006, solto: 0.02, coice: 0.018, zoom: 1.25, preco: 9000, municao: 600, caixa: 24 },
  mini: { nome: 'Mini Urutu', tipo: 'Submetralhadora curta', tecla: 2, jeito: 'mao', dano: 13, entre: 0.063, rajada: true, pente: 30, troca: 1.8, guarda: 240, alcance: 50, abre: 0.017, solto: 0.034, coice: 0.0085, zoom: 1.2, preco: 22000, municao: 1100, caixa: 60 },
  sub: { nome: 'MP Carcará', tipo: 'Submetralhadora', tecla: 3, jeito: 'longa', dano: 18, entre: 0.08, rajada: true, pente: 30, troca: 2.0, guarda: 240, alcance: 75, abre: 0.007, solto: 0.024, coice: 0.0075, zoom: 1.35, preco: 45000, municao: 1400, caixa: 60 },
  fuzil: { nome: 'AK Mandacaru', tipo: 'Fuzil', tecla: 4, jeito: 'longa', dano: 34, entre: 0.105, rajada: true, pente: 30, troca: 2.3, guarda: 180, alcance: 130, abre: 0.006, solto: 0.034, coice: 0.0145, zoom: 1.5, preco: 90000, municao: 2600, caixa: 60 },
  precisao: { nome: 'Rifle Teju', tipo: 'Rifle de precisão', tecla: 5, jeito: 'longa', dano: 95, entre: 1.45, rajada: false, pente: 5, troca: 2.6, guarda: 40, alcance: 300, abre: 0.0005, solto: 0.06, coice: 0.05, zoom: 5, preco: 140000, municao: 2400, caixa: 10 },
  fumaca: { nome: 'Granada de fumaça', tipo: 'Granada', tecla: 6, jeito: 'joga', dano: 0, entre: 1.1, rajada: false, pente: 1, troca: 0, guarda: 6, alcance: 30, abre: 0, solto: 0, coice: 0, zoom: 1.1, preco: 1500, municao: 1500, caixa: 1 },
  granada: { nome: 'Granada explosiva', tipo: 'Granada', tecla: 7, jeito: 'joga', dano: 130, entre: 1.1, rajada: false, pente: 1, troca: 0, guarda: 4, alcance: 30, abre: 0, solto: 0, coice: 0, zoom: 1.1, preco: 6000, municao: 6000, caixa: 1 },
};
export const ORDEM = Object.keys(ARMA) as NomeArma[];

/** O que falta para o vendedor confiar esta arma a quem joga: a de antes, e quantos acertos já deu na vida. */
export const PEDE: Partial<Record<NomeArma, { antes: NomeArma; acertos: number }>> = {
  mini: { antes: 'pistola', acertos: 20 },
  sub: { antes: 'mini', acertos: 60 },
  fuzil: { antes: 'sub', acertos: 130 },
  precisao: { antes: 'fuzil', acertos: 220 },
  fumaca: { antes: 'pistola', acertos: 10 },
  granada: { antes: 'sub', acertos: 100 },
};

/** Segundos do pino puxado até acontecer, raio da explosão (m) e quanto a fumaça dura. */
export const GRANADA = { pavio: 2.6, raio: 7.5, fumaca: 15, nuvem: 5 };

/** Vida de quem joga (de 100): quanto tempo sem apanhar até começar a voltar, e quanto volta por segundo. */
export const VIDA = { cheia: 100, espera: 9, volta: 3.2 };
/** Policial: vida, dano de cada tiro dele, e chance de acertar de perto em quem está parado, andando ou correndo. */
export const PM = { vida: 90, dano: 9, mira: [0.6, 0.38, 0.22] as const, ve: 30, chega: 11 };

/** Onde não se pode sacar arma na rua: perto destes serviços (m da porta). */
export const SENSIVEIS = new Set(['escola', 'igreja', 'evangelica', 'hospital', 'ubs', 'delegacia']);
export const LONGE_DELES = 28;

/** O vendedor: onde fica (medidas do jogo) e para que lado é o treino. */
export const BOCA = { x: 132.7, z: -505.7, dx: 0.56, dz: -0.83 };
