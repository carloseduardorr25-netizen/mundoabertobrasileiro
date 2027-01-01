import type { Outfit } from '../../player/CharacterModel';
import { DE_FORA } from '../../escola/historia/Cena';
import type { NomeFeito } from '../../vehicles/oficina';

/** Quem corre de carro e quem corre de moto. */
export type Classe = 'carro' | 'moto';
export interface RivalDoRacha {
  nome: string;
  jeito: 'rapaz' | 'moça' | 'senhora' | 'senhor';
  modelo: NomeFeito;
  cor: string;
  /** Aposta mínima (centavos). */
  aposta: number;
  /** Quanto ele chega perto do que o seu veículo faz (1 = igual). */
  pe: number;
  fala: string;
  perde: string;
  ganha: string;
  rei?: boolean;
  roupa?: Partial<Outfit>;
}
const REI = {
  nome: 'Zeca Trovoada', jeito: 'rapaz' as const, rei: true, aposta: 10000, pe: 1,
  fala: 'Tem gente que corre para ganhar. Eu corro para lembrar quem manda.',
  perde: 'Faz três anos que ninguém me passava. A coroa é tua. Cuida dela.',
  ganha: 'Trovoada é assim: quando tu escuta, já passou.',
};
/** A lista de cada classe, do mais fraco ao Rei. */
export const LISTA: Record<Classe, RivalDoRacha[]> = {
  carro: [
    { nome: 'Tiquinho da Brasa', jeito: 'rapaz', modelo: 'fusca', cor: '#d96a20', aposta: 1000, pe: 0.86, fala: 'Esse Fusquete aqui foi do meu avô. E ele também corria!', perde: 'Foi o vento! Tinha vento contra!', ganha: 'Vovô ia ficar orgulhoso.' },
    { nome: 'Neide Pé-de-Chumbo', jeito: 'moça', modelo: 'unico', cor: '#3aa6a0', aposta: 2000, pe: 0.9, fala: 'Entrego marmita de dia e poeira de noite.', perde: 'Hoje tu comeu a marmita inteira, viu?', ganha: 'Quer que embrulhe para viagem?' },
    { nome: 'Beto Cambão', jeito: 'rapaz', modelo: 'golaco', cor: '#6a3fa0', aposta: 3000, pe: 0.94, fala: 'Troquei tudo nesse carro, menos o motorista.', perde: 'Acho que tá na hora de trocar o motorista.', ganha: 'Motor bom e juízo nenhum. É a receita.' },
    { nome: 'Dona Marcha', jeito: 'senhora', modelo: 'santino', cor: '#8a1f2a', aposta: 5000, pe: 0.97, fala: 'Trinta anos de táxi, meu filho. Conheço cada buraco daqui.', perde: 'Até que enfim um aluno que aprende!', ganha: 'Corrida encerrada. Deu tanto no taxímetro.' },
    { ...REI, modelo: 'opalino', cor: '#15161a' },
  ],
  moto: [
    { nome: 'Pipoca', jeito: 'rapaz', modelo: 'cinquentinha', cor: '#f2c12e', aposta: 1000, pe: 0.86, fala: 'É pequena mas é brava, igual formiga.', perde: 'Estourei antes da hora.', ganha: 'Pulou da panela e foi embora!' },
    { nome: 'Lua Cheia', jeito: 'moça', modelo: 'popinha', cor: '#c62828', aposta: 2000, pe: 0.9, fala: 'De noite eu enxergo melhor que todo mundo.', perde: 'Hoje foi minguante.', ganha: 'Lua cheia, rua vazia. Só eu na frente.' },
    { nome: 'Rasante', jeito: 'rapaz', modelo: 'titania125', cor: '#2c63b8', aposta: 3000, pe: 0.94, fala: 'Deito na curva e levanto na frente.', perde: 'Deitei demais. Acontece.', ganha: 'Passei e tu nem sentiu o vento.' },
    { nome: 'Vento Sul', jeito: 'moça', modelo: 'titania150', cor: '#1f8f5a', aposta: 5000, pe: 0.97, fala: 'Nove da noite eu chego do serviço. Nove e meia eu chego na frente.', perde: 'Tu soprou mais forte. Respeito.', ganha: 'Segura o chapéu!' },
    { ...REI, modelo: 'trovao', cor: '#15161a' },
  ],
};
/** O veículo que a Yara empresta a quem chega a pé, e quanto ela cobra. */
export const EMPRESTA: Record<Classe, { modelo: NomeFeito; cor: string; preco: number }> = {
  carro: { modelo: 'golaco', cor: '#e8e4da', preco: 1000 },
  moto: { modelo: 'titania125', cor: '#e8e4da', preco: 800 },
};
/** Gente que corre junto só para completar a largada da volta. */
export const DE_ENCHER: Record<Classe, { modelo: NomeFeito; cor: string }[]> = {
  carro: [{ modelo: 'unico', cor: '#f4efe2' }, { modelo: 'fusca', cor: '#2c63b8' }],
  moto: [{ modelo: 'titania125', cor: '#c62828' }, { modelo: 'popinha', cor: '#1d1d1d' }],
};

DE_FORA.push(
  { id: 'yara', nome: 'Yara', jeito: 'moça', turma: 0, look: { skin: '#9a6440', hair: '#2a130d', mulher: true, solto: true, cabelo: 'ondulado', corpo: 'normal', rosto: 4 }, roupa: { shirt: '#1d1f24', stripe: '#e0443a', estampa: 'faixa', shorts: '#2f4f86', calca: true, cap: null, sandal: '#1d1d1d', tenis: true } },
  { id: 'trovoada', nome: 'Zeca Trovoada', jeito: 'rapaz', turma: 0, look: { skin: '#6b4430', corpo: 'forte', rosto: 2, corte: 'raspado', barba: 'cavanhaque', mustache: true }, roupa: { shirt: '#15161a', stripe: '#e0ab2c', estampa: 'faixa', shorts: '#23272e', calca: true, cap: null, sandal: '#1d1d1d', tenis: true } },
);
