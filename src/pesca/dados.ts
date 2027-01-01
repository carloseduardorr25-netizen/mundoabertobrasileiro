import type { FormaDoPeixe } from './peixe3d';

/** De onde vem o peixe. */
export type Agua = 'lagoa' | 'pier' | 'mar';
export const NOME_DA_AGUA: Record<Agua, string> = { lagoa: 'na lagoa', pier: 'no píer', mar: 'de barco, no mar' };

export interface Peixe {
  id: string;
  nome: string;
  onde: Agua;
  /** Do menor ao maior (kg). */
  kg: [number, number];
  /** Centavos por quilo. */
  preco: number;
  /** O quanto ele puxa (0 a 1). */
  forca: number;
  /** Só aparece nestas horas (os raros). */
  horas?: [number, number];
  /** O que o caderninho diz de quem ainda não foi pego. */
  pista: string;
  fala: string;
  forma: FormaDoPeixe;
}

export const PEIXES: Peixe[] = [
  {
    id: 'tilapia', nome: 'Tilápia', onde: 'lagoa', kg: [0.4, 1.8], preco: 300, forca: 0.18, pista: 'Na lagoa, o dia todo. É o mais fácil.', fala: 'Tilápia! Essa vai bem na brasa.',
    forma: { comp: 0.34, alto: 0.2, larg: 0.075, dorso: '#5f6b62', lado: '#9fa79a', barriga: '#dcd9c8', barbatana: '#6f6a66', cauda: 'reta', desenho: 'listras', risco: '#727a70' },
  },
  {
    id: 'curimata', nome: 'Curimatã', onde: 'lagoa', kg: [0.6, 3], preco: 260, forca: 0.26, pista: 'Na lagoa. Gosta do fundo.', fala: 'Curimatã ovada é coisa de rei!',
    forma: { comp: 0.38, alto: 0.16, larg: 0.075, dorso: '#56624f', lado: '#a9b0a0', barriga: '#e6e2d2', barbatana: '#b5744a', cauda: 'forca', desenho: 'liso', risco: '#56624f' },
  },
  {
    id: 'traira', nome: 'Traíra', onde: 'lagoa', kg: [0.5, 3.5], preco: 320, forca: 0.4, pista: 'Na lagoa. Tem dente e puxa com raiva.', fala: 'Traíra! Cuidado com o dedo, que ela morde.',
    forma: { comp: 0.44, alto: 0.11, larg: 0.085, dorso: '#3d3526', lado: '#7c6a45', barriga: '#d8c9a0', barbatana: '#5f5236', cauda: 'redonda', desenho: 'pintas', risco: '#4a3f2a' },
  },
  {
    id: 'pirarucu', nome: 'Pirarucu', onde: 'lagoa', kg: [18, 70], preco: 60, forca: 0.86, horas: [4, 7], pista: 'RARO. Na lagoa, antes do sol esquentar.', fala: 'PIRARUCU! Esse é mais velho que o cais!',
    forma: { comp: 0.43, alto: 0.12, larg: 0.1, dorso: '#3b4a42', lado: '#6d7a68', barriga: '#c9bfa6', barbatana: '#a83a2c', cauda: 'redonda', desenho: 'escamas', risco: '#b03a2c' },
  },
  {
    id: 'tainha', nome: 'Tainha', onde: 'pier', kg: [0.5, 3], preco: 320, forca: 0.28, pista: 'No píer. Anda em turma.', fala: 'Tainha gorda! Hoje tem escabeche.',
    forma: { comp: 0.42, alto: 0.11, larg: 0.07, dorso: '#4d6472', lado: '#b9c4c8', barriga: '#f1f1ea', barbatana: '#8a969a', cauda: 'forca', desenho: 'riscos', risco: '#7f929c' },
  },
  {
    id: 'carapeba', nome: 'Carapeba', onde: 'pier', kg: [0.3, 1.6], preco: 380, forca: 0.2, pista: 'No píer. Pequena e ligeira.', fala: 'Carapeba frita, crocante até a espinha.',
    forma: { comp: 0.35, alto: 0.18, larg: 0.06, dorso: '#8a9a94', lado: '#d5dad4', barriga: '#f6f6f0', barbatana: '#d9c36a', cauda: 'forca', desenho: 'liso', risco: '#8a9a94' },
  },
  {
    id: 'robalo', nome: 'Robalo', onde: 'pier', kg: [1, 7], preco: 350, forca: 0.5, pista: 'No píer. Esperto: finge que cansou.', fala: 'Robalo! Os restaurantes brigam por esse.',
    forma: { comp: 0.45, alto: 0.115, larg: 0.07, dorso: '#6b6f4e', lado: '#cfd0b8', barriga: '#f3f2e6', barbatana: '#d6b23c', cauda: 'forca', desenho: 'faixa', risco: '#23231e' },
  },
  {
    id: 'camurupim', nome: 'Camurupim', onde: 'pier', kg: [15, 60], preco: 70, forca: 0.9, horas: [18, 21], pista: 'RARO. No píer, no começo da noite.', fala: 'CAMURUPIM! O rei de prata! Ninguém vai acreditar.',
    forma: { comp: 0.42, alto: 0.145, larg: 0.07, dorso: '#4a6a78', lado: '#dbe2e4', barriga: '#f8f8f4', barbatana: '#71828a', cauda: 'lua', desenho: 'escamas', risco: '#b9c6ca' },
  },
  {
    id: 'cioba', nome: 'Cioba', onde: 'mar', kg: [0.8, 6], preco: 380, forca: 0.38, pista: 'De barco, no mar. Vermelha.', fala: 'Cioba! Olha a cor dessa bichona.',
    forma: { comp: 0.38, alto: 0.165, larg: 0.07, dorso: '#b0503c', lado: '#e08a6c', barriga: '#f5d9c6', barbatana: '#c8402c', cauda: 'forca', desenho: 'riscos', risco: '#e8b45a' },
  },
  {
    id: 'serra', nome: 'Serra', onde: 'mar', kg: [1, 5], preco: 340, forca: 0.46, pista: 'De barco, no mar. Comprida e pintada.', fala: 'Serra! Corta linha igual a faca.',
    forma: { comp: 0.52, alto: 0.085, larg: 0.05, dorso: '#2f5f74', lado: '#b7c6ca', barriga: '#f2f4f0', barbatana: '#4b6670', cauda: 'lua', desenho: 'pintas', risco: '#d9a62e' },
  },
  {
    id: 'cavala', nome: 'Cavala', onde: 'mar', kg: [2, 11], preco: 300, forca: 0.62, pista: 'De barco, no mar. Corre demais.', fala: 'Cavala! Segura, que ela ainda quer correr.',
    forma: { comp: 0.5, alto: 0.09, larg: 0.06, dorso: '#28455c', lado: '#9fb2bb', barriga: '#eef1ee', barbatana: '#33505f', cauda: 'lua', desenho: 'listras', risco: '#6f8896' },
  },
  {
    id: 'agulhao', nome: 'Agulhão-vela', onde: 'mar', kg: [20, 55], preco: 80, forca: 0.96, horas: [11, 14], pista: 'RARO. De barco, no mar, com o sol a pino.', fala: 'AGULHÃO-VELA! Hoje tu virou lenda!',
    forma: { comp: 0.47, alto: 0.095, larg: 0.055, dorso: '#1f3f86', lado: '#8fa8c6', barriga: '#eef2f4', barbatana: '#2a4fa6', cauda: 'lua', desenho: 'listras', risco: '#5f86c0', bico: true, vela: true },
  },
];
export const PEIXE: Record<string, Peixe> = Object.fromEntries(PEIXES.map((p) => [p.id, p]));

/** Varas, da emprestada à melhor: quanto de tranco a linha aguenta. */
export const VARAS = [
  { nome: 'Vara emprestada', detalhe: '', preco: 0, linha: 1, cor: '#b08a4a' },
  { nome: 'Vara de bambu', detalhe: 'Presente do Seu Raimundo.', preco: 0, linha: 1, cor: '#c8a050' },
  { nome: 'Vara com molinete', detalhe: 'A linha aguenta mais tranco e recolhe mais rápido.', preco: 4500, linha: 1.35, cor: '#2f5f8a' },
  { nome: 'Vara de alto-mar', detalhe: 'Para os grandes: a mais forte que existe por aqui.', preco: 14000, linha: 1.8, cor: '#8a1f1a' },
] as const;
export const ISCA: Record<Agua, { id: 'minhoca' | 'camarao'; nome: string; preco: number }> = {
  lagoa: { id: 'minhoca', nome: 'minhoca', preco: 150 },
  pier: { id: 'camarao', nome: 'camarão', preco: 300 },
  mar: { id: 'camarao', nome: 'camarão', preco: 300 },
};
export const ISCAS_POR_POTE = 10;
/** Quantos peixes cabem no isopor. */
export const CABEM = 12;

/** O que às vezes vem no lugar do peixe. */
export const TRECOS = ['Uma bota velha! Só falta o outro pé.', 'Um chinelo. Cadê o dono?', 'Uma bota com um caranguejo morando dentro. Devolveu a casa dele.', 'Bota furada. Até o lixo aqui tem história.'];

/** Campeonato: domingo de manhã, no cais da lagoa. */
export const TORNEIO = {
  abre: 6, fecha: 11, inscricao: 1000, arremessos: 5, premios: [15000, 6000, 3000],
  rivais: [
    { nome: 'Zé Tarrafa', jeito: 'senhor', kg: [3, 7.5] }, { nome: 'Dona Piaba', jeito: 'senhora', kg: [2.4, 6.5] },
    { nome: 'Chico Anzol', jeito: 'moço', kg: [2, 5.5] }, { nome: 'Mané Boia', jeito: 'senhor', kg: [1, 5] },
  ] as { nome: string; jeito: string; kg: [number, number] }[],
};

const PI = Math.PI;
export interface PontoDePesca {
  nome: string;
  agua: Agua;
  x: number;
  z: number;
  /** Para onde olha quem pesca (rad). */
  olha: number;
}
/** As tábuas do Cais da Lagoa (y). */
export const Y_DO_CAIS = -8.69;
export const NO_CAIS: PontoDePesca[] = [
  { nome: 'Ponta do cais', agua: 'lagoa', x: 748.8, z: 510.55, olha: 0 },
  { nome: 'Canto do cais', agua: 'lagoa', x: 743.6, z: 508.0, olha: PI },
  { nome: 'Canto do cais', agua: 'lagoa', x: 755.2, z: 508.0, olha: PI },
  { nome: 'Ponta do píer da ilha', agua: 'lagoa', x: 680.7, z: 601.6, olha: PI / 2 },
];
/** No píer da praia: [u, v, rumo em relação ao píer]. */
export const NO_PIER: [number, number, number][] = [[77.3, -1.6, 0], [77.3, 4.4, 0], [70, 6.1, PI / 2]];

export const FALAS = {
  raimundo: [
    'Peixe tem hora. Quem dorme até tarde só pesca sono.', 'Antes do sol sair, passa um bicho enorme aqui embaixo. Eu já vi a sombra.', 'Viu a boia afundar? Não pensa, puxa!',
    'Linha é igual conversa: se puxar demais, arrebenta.', 'O Tião do píer diz que pegou um camurupim de cinquenta quilos. Diz.', 'Pescador não mente. Só aumenta.',
    'No mar, com o sol a pino, dizem que pula um de vela nas costas.', 'Meu pai pescava aqui, e o pai dele também. Esse cais é da família.',
  ],
  tiao: [
    'Peixe gosta de silêncio. Já mulher gosta de peixe.', 'De manhãzinha é que o robalo encosta.', 'Eu ajudei a bater essas estacas em oitenta e dois.',
    'Quando a maré tá seca dá pra ver o casco de um barco velho ali.', 'Quando acende a luz do píer, passa um prateado do tamanho de um homem.', 'Sentiu o cheiro? Isso é maresia. Enferruja até pensamento.',
  ],
};
