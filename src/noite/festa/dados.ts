import type { LoopKind } from '../../core/Audio';
import type { IdCasa } from '../../imoveis/dados';
import type { Quem } from '../companhia';

export type IdComida = 'salgado' | 'churrasco' | 'mesa';
export type IdSom = 'forro' | 'brega' | 'reggae' | 'funk';
/** O que se serve: preço (centavos) e quanto anima cada rodada. */
export const COMIDAS: Record<IdComida, { nome: string; detalhe: string; preco: number; anima: number; rodadas: number; cor: string; serve: string }> = {
  salgado: { nome: 'Salgadinho e guaraná', detalhe: 'Coxinha, empada e copo descartável', preco: 2000, anima: 8, rodadas: 3, cor: '#d9962a', serve: 'A bandeja de coxinha rodou a sala. Voltou vazia.' },
  churrasco: { nome: 'Churrasco', detalhe: 'Espetinho, farofa e vinagrete', preco: 6000, anima: 13, rodadas: 4, cor: '#b0402a', serve: 'Saiu espetinho! Formou fila sozinha.' },
  mesa: { nome: 'Mesa cheia com bolo', detalhe: 'Bolo de dois andares, salgado, doce e refrigerante', preco: 12000, anima: 18, rodadas: 5, cor: '#c0508a', serve: 'Brigadeiro liberado! Teve gente guardando no bolso.' },
};
export const SONS: Record<IdSom, { nome: string; detalhe: string; kind: LoopKind; cor: string; grave: number }> = {
  forro: { nome: 'Forró', detalhe: 'Todo mundo sabe dançar', kind: 'radio', cor: '#c77a00', grave: 1 },
  brega: { nome: 'Brega romântico', detalhe: 'Para dançar coladinho. Incomoda pouco', kind: 'brega', cor: '#c0506a', grave: 0.75 },
  reggae: { nome: 'Reggae', detalhe: 'Na paz. É o que menos incomoda a rua', kind: 'reggae', cor: '#3f8a4a', grave: 0.6 },
  funk: { nome: 'Funk', detalhe: 'Anima muito, mas a parede treme', kind: 'funk', cor: '#8f3fc0', grave: 1.35 },
};
/** O som preferido de cada um (fica mais animado com ele). */
export const GOSTA: Record<Quem, IdSom[]> = {
  cadim: ['funk', 'forro'], corisco: ['brega'], catraca: ['funk'], tonhao: ['forro', 'funk'], socorro: ['forro', 'brega'], ze: ['brega', 'forro'],
  livia: ['funk'], beatriz: ['reggae', 'brega'], rita: ['reggae'], jade: ['forro', 'brega'], renata: ['funk', 'forro'], yara: ['funk', 'brega'], helena: ['brega', 'forro'],
};
/** Quanta gente cabe na sala de cada casa. */
export const CABE: Record<IdCasa, number> = { quitinete: 4, morro: 5, quintal: 6, praia: 7, luxo: 8 };
export const VIZINHO: Record<IdCasa, string> = { quitinete: 'Dona Neuma, do andar de baixo', morro: 'Seu Anselmo, do barraco do lado', quintal: 'Dona Carmelita, do sítio do lado', praia: 'Seu Otacílio, da casa vizinha', luxo: 'Doutor Fagundes, do casarão do lado' };
/** O que cada um conta no meio da festa. */
export const PAPO: Record<Quem, [string, string]> = {
  cadim: ['Macho, isso aqui tá melhor que réveillon na praia! Aumenta esse som!', 'Eu já comi sete coxinhas. Oito. Essa não conta.'],
  corisco: ['Festa boa. Ninguém olhando torto, ninguém devendo. Raridade.', 'Eu fico perto da porta. Costume, não é desfeita.'],
  catraca: ['Essa caixa de som tá com o falante frouxo. Segunda eu conserto de graça.', 'Se faltar luz, eu puxo da bateria da moto. Já fiz.'],
  tonhao: ['Cadê a comida? Digo... cadê a alegria? É a mesma coisa.', 'Bora fazer um campeonato de quem dança pior? Eu já ganhei.'],
  socorro: ['Ô meu filho, que festa bonita! Mas olha o volume, que tem criança dormindo.', 'Eu danço, viu? Joelho ruim é desculpa de quem não gosta de forró.'],
  ze: ['Festa dessas dá uns oitenta conto de refrigerante. Da próxima compra na minha bodega!', 'Hoje eu não cobro ninguém. Hoje.'],
  livia: ['Aposto que eu danço mais tempo que tu. Valendo!', 'Me guarda um brigadeiro? Eu treino amanhã, mas hoje é hoje.'],
  beatriz: ['Achei um cantinho ótimo para conversar. Senta aqui um pouco?', 'Ninguém está lendo, mas a trilha sonora está boa.'],
  rita: ['Eu desenhei todo mundo dançando no guardanapo. Olha o Tonhão!', 'A luz da festa na parede... fica parada, não mexe!'],
  jade: ['Que delícia ser convidada, e não estar servindo! Quer dizer... cadê a bandeja?', 'Vem dançar comigo antes que o pé reclame.'],
  helena: ['Vim à paisana. Se alguém perguntar, eu sou professora.', 'O volume está dentro da lei. Por dois pontinhos. Eu medi.'],
  yara: ['Contei as saídas: duas. E a caixa de som está a um metro do tapete. Tudo certo, pode dançar.', 'Festa sem regra é racha sem freio. Esta aqui está no ponto.'],
  renata: ['Dançar conta como aeróbico. Mais duas músicas!', 'Comi dois brigadeiros. Amanhã são quatro quilômetros.'],
};
