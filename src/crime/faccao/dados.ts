import type { Look } from '../../player/CharacterModel';
import type { Outfit } from '../../player/CharacterModel';
import { freguesLook } from '../../world/comercio/gente';
import type { NomeArma } from '../armas/dados';

/** Tudo das facções que se ajusta: nomes, lugares, cargos e o que cada missão paga. */
export const BONDE = 'Bonde do Mirante';
export const TRILHO = 'Turma do Trilho';

export type NomeMissao = 'fuga' | 'assalto' | 'trilho' | 'resiste' | 'alvo' | 'carga' | 'x9' | 'resgate' | 'final';
export type Hora = 'dia' | 'noite';
/** De que hora a que hora (a noite passa da meia-noite). */
export const JANELA: Record<Hora, [number, number]> = { dia: [6, 18], noite: [18, 29] };
export const NA_HORA: Record<Hora, string> = { dia: 'de dia, das 6h às 18h', noite: 'de noite, das 18h às 5h' };
export const naHora = (q: Hora, h: number): boolean => { const [a, b] = JANELA[q]; return (h >= a && h < b) || (h + 24 >= a && h + 24 < b); };
export interface FichaDaMissao {
  id: NomeMissao;
  nome: string;
  /** Uma linha para o mapa e para a lista. */
  resumo: string;
  /** Quando o serviço acontece. */
  hora: Hora;
  /** Pontos de volta (o de número 0 é o começo). */
  pontos?: string[];
  /** A arma que se ganha (sem ela, só dinheiro e respeito). */
  arma?: NomeArma;
  municao: number;
  dinheiro: number;
  respeito: number;
}
/** Na ordem em que o chefe oferece. Missão nova: mais uma linha aqui e o roteiro dela em `missoes.ts`. */
export const MISSOES: FichaDaMissao[] = [
  { id: 'fuga', nome: 'Piloto de fuga', resumo: 'Leve a turma, espere o assalto e fuja', hora: 'dia', arma: 'pistola', municao: 48, dinheiro: 12000, respeito: 10 },
  { id: 'assalto', nome: 'Mão na massa', resumo: 'Entre na loja e assalte você mesmo', hora: 'dia', arma: 'mini', municao: 120, dinheiro: 10000, respeito: 15 },
  { id: 'trilho', nome: 'Acerto na praça', resumo: `Enfrente a ${TRILHO}`, hora: 'noite', arma: 'sub', municao: 120, dinheiro: 20000, respeito: 20 },
  { id: 'resiste', nome: 'O morro não desce', resumo: 'Segure a operação da polícia', hora: 'noite', arma: 'fuzil', municao: 120, dinheiro: 25000, respeito: 25 },
  { id: 'alvo', nome: 'Um tiro só', resumo: 'Acerte de longe quem paga o rival', hora: 'dia', arma: 'precisao', municao: 15, dinheiro: 40000, respeito: 30 },
  { id: 'carga', nome: 'Carga do Trilho', resumo: `Siga o caminhão da ${TRILHO} e traga a carga`, hora: 'noite', pontos: ['Do começo', 'O caminhão já parou no galpão', 'Com o caminhão na mão'], municao: 0, dinheiro: 45000, respeito: 30 },
  { id: 'x9', nome: 'Tem X9 no morro', resumo: 'Descubra quem conta tudo para a polícia', hora: 'dia', pontos: ['Do começo', 'Falta seguir dois', 'Falta seguir um'], municao: 0, dinheiro: 40000, respeito: 35 },
  { id: 'resgate', nome: 'Resgate do Corisco', resumo: 'Pare a viatura e fuja com o chefe', hora: 'dia', pontos: ['Do começo', 'Com o Corisco solto'], municao: 0, dinheiro: 60000, respeito: 40 },
  { id: 'final', nome: 'A última do Trilho', resumo: `Tome a praça da ${TRILHO}`, hora: 'noite', pontos: ['Do começo', 'A segunda leva', 'O Dentinho'], municao: 0, dinheiro: 100000, respeito: 60 },
];
/** Cargo de quem já fez tantas missões. */
export const cargo = (feitas: number): string => (feitas >= 9 ? 'Braço direito' : feitas >= 7 ? 'Gerente' : feitas >= 3 ? 'Soldado' : feitas >= 1 ? 'Piloto' : 'Novato');
/** Quantas missões pedem as coisas que o Catraca só vende. */
export const VENDE: Partial<Record<NomeArma, number>> = { fumaca: 2, granada: 4 };

export interface Lugar {
  x: number;
  z: number;
  /** Para onde olha (rad). */
  rumo: number;
}
export const VIZINHO: Lugar = { x: -3.4, z: 28.4, rumo: 1.4 };
/** O ponto do chefe, no mato do lado da barraca do Catraca. */
export const PONTO: Lugar = { x: 123.5, z: -501, rumo: 1.2 };
/** Até onde a fama de quem é do Bonde chega (m, a partir do ponto do chefe). */
export const PERTO_DO_MORRO = 420;
/** O carro da fuga, no acostamento, e onde se para na volta. */
export const CARRO: Lugar = { x: 124, z: -489.5, rumo: Math.atan2(-0.56, 0.83) };
export const VOLTA = { x: 134, z: -494 };
/** Quem fica no morro: a turma do ponto e os olheiros. */
export const POSTOS: (Lugar & { olheiro?: boolean })[] = [
  { x: 121, z: -498.2, rumo: 2.2 },
  { x: 126.2, z: -497.6, rumo: 1.6, olheiro: true },
  { x: 119.5, z: -506, rumo: 1.0 },
  { x: 118.2, z: -483.7, rumo: 1.4, olheiro: true },
  { x: 141, z: -523, rumo: 0.6, olheiro: true },
];
/** O território do outro lado da cidade. */
export const PRACA = { x: 1569, z: 256, raio: 46 };
export const POSTOS_DO_TRILHO: Lugar[] = [
  { x: 1566, z: 252, rumo: 3.1 },
  { x: 1572, z: 259, rumo: -1.2 },
  { x: 1556, z: 268, rumo: 0.4 },
  { x: 1586, z: 246, rumo: 2.0 },
  { x: 1560, z: 243, rumo: -0.6 },
];

/** Uma cara para cada nome, com a cor do lado dele. */
export function visual(nome: string, roupa: Partial<Outfit>, mais: Partial<Look> = {}): Look {
  const l = freguesLook({ nome, jeito: 'moço' });
  l.outfit = { name: nome, shirt: '#1d1f24', stripe: '#2f6fb0', shorts: '#2c3440', cap: null, estampa: 'regata', sandal: '#e9e9e4', ...roupa };
  return Object.assign(l, mais);
}
const AZUIS: Partial<Outfit>[] = [
  { shirt: '#1f4f8f', stripe: '#f4efe2', estampa: 'faixa', shorts: '#23272e', cap: '#16181c' },
  { shirt: '#1d1f24', stripe: '#3a86d0', estampa: 'regata', shorts: '#3a4c66', cap: null },
  { shirt: '#2f6fb0', stripe: '#1d1f24', estampa: 'listras', shorts: '#1d1f24', cap: '#1f4f8f' },
  { shirt: '#e8e6de', stripe: '#1f4f8f', estampa: 'time', shorts: '#1f3558', cap: '#1f4f8f' },
];
const LARANJAS: Partial<Outfit>[] = [
  { shirt: '#c2501a', stripe: '#1d1d1d', estampa: 'faixa', shorts: '#2a2622', cap: '#1d1d1d' },
  { shirt: '#1d1b19', stripe: '#e07a24', estampa: 'listras', shorts: '#5a4a38', cap: '#c2501a' },
  { shirt: '#d96a20', stripe: '#f4e6cf', estampa: 'regata', shorts: '#23211f', cap: null },
  { shirt: '#8f3a14', stripe: '#e8d7b8', estampa: 'time', shorts: '#3a342c', cap: '#8f3a14' },
];
export const doBonde = (i: number): Look => visual(`bonde ${i}`, AZUIS[i % AZUIS.length]);
export const doTrilho = (i: number): Look => visual(`trilho ${i}`, LARANJAS[i % LARANJAS.length]);
