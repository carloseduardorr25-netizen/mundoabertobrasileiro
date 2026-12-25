import type { Atividade } from './horario';

/** Uma conversa curta que abre quando a amizade chega num ponto: a resposta é do jogador. */
export interface Cena {
  /** Quantos treinos (ou encontros) juntos. */
  com: number;
  fala: (a: Atividade) => string;
  opcoes: { diz: string; volta: (a: Atividade) => string; vale: number }[];
}
type PorAtividade = Partial<Record<Atividade, string>>;
const de = (l: PorAtividade, a: Atividade): string => l[a] ?? Object.values(l)[0]!;

/** Lívia: o esporte que o jogador escolher é o dela também. */
const LIVIA: Cena[] = [
  {
    com: 1,
    fala: (a) => de({
      futebol: 'Tu correu mais que cachorro atrás de moto! Aprendi a jogar no meio dos meninos da minha rua, descalça. E tu, de onde tirou esse fôlego?',
      volei: 'Boa! Quase ninguém daqui tem coragem de entrar embaixo de uma cortada. Aprendi com uma corda amarrada em dois postes. E tu?',
      basquete: 'Gostei de ver! Minha primeira cesta foi um balde sem fundo pregado no muro. E tu, já jogava?',
      natacao: 'Rapaz, tu nada! Aprendi no açude do meu avô, com medo de piaba morder o pé. E tu?',
      luta: 'Boa guarda! Entrei no tatame porque me mandaram ficar na arquibancada. E tu, por que veio?',
    }, a),
    opcoes: [
      { diz: '"Aprendi na rua também."', volta: () => 'Sabia! Quem aprende na rua não desiste fácil.', vale: 2 },
      { diz: '"Tô aprendendo hoje, com você."', volta: () => 'Então presta atenção, que eu cobro caro a aula. Um suco de caju!', vale: 2 },
      { diz: '"Vim só pra passar o tempo."', volta: () => 'Hum. Vamos ver se tu volta amanhã, então.', vale: 0 },
    ],
  },
  {
    com: 3,
    fala: (a) => `Posso te contar uma coisa? ${de({
      futebol: 'Um olheiro vem ver o torneio do fim do ano. É bolsa de estudo, com treino e tudo.',
      volei: 'Um time de Fortaleza dá bolsa de estudo para quem se destacar no torneio do fim do ano.',
      basquete: 'No fim do ano tem um torneio, e quem se destaca ganha bolsa de estudo.',
      natacao: 'Meu tempo está a dois segundos da marca do estadual. Dois! E dá bolsa de estudo.',
      luta: 'No fim do ano tem o campeonato, e quem vai bem ganha bolsa de estudo.',
    }, a)} Mas meu pai quer que eu largue o treino para ficar no balcão da loja com ele.`,
    opcoes: [
      { diz: '"Conversa com ele. Eu te ajudo a ensaiar."', volta: () => 'Tu faria isso? Então amanhã tu é o meu pai, de cara feia e tudo.', vale: 3 },
      { diz: '"Treina escondido!"', volta: () => 'Já pensei nisso... mas mentira tem perna curta, e eu corro demais pra isso.', vale: 1 },
      { diz: '"Balcão também é trabalho."', volta: () => 'É, eu sei. Só queria que alguém perguntasse o que EU quero.', vale: 1 },
    ],
  },
  {
    com: 6,
    fala: () => 'Falei com meu pai. Ele não disse que sim... mas disse que vem me ver treinar uma vez. Uma! Nem dormi. E se eu errar tudo na frente dele?',
    opcoes: [
      { diz: '"Errar todo mundo erra. Eu fico do teu lado."', volta: () => 'Fechado. Parceria é isso. Obrigada, de verdade.', vale: 3 },
      { diz: '"Finge que ele não está lá."', volta: () => 'Difícil, que ele grita mais que a torcida toda! Mas vou tentar.', vale: 2 },
      { diz: '"Então nem chama ele."', volta: () => 'Não. Dessa vez eu quero que ele veja.', vale: 0 },
    ],
  },
];

/** Beatriz: o clube que o jogador escolher é o dela. */
const BEATRIZ: Cena[] = [
  {
    com: 1,
    fala: (a) => de({
      livro: 'Tu leu com vontade. Quase todo mundo lê como quem carrega saco de cimento. Eu cheguei de Quixadá no ano passado, e a biblioteca foi meu primeiro amigo aqui.',
      ciencia: 'Tu fez a conta antes de misturar! Quase todo mundo só quer ver explodir. Eu cheguei de Quixadá no ano passado, e o laboratório foi meu primeiro amigo aqui.',
    }, a),
    opcoes: [
      { diz: '"Agora tem dois amigos."', volta: () => 'Que resposta de livro! Vou anotar essa.', vale: 2 },
      { diz: '"Como é Quixadá?"', volta: () => 'Pedra do tamanho de prédio e um céu que não acaba. Um dia te mostro as fotos.', vale: 2 },
      { diz: '"Aqui é mais divertido."', volta: () => 'Tu fala isso porque nunca viu o céu de lá. Mas tudo bem.', vale: 0 },
    ],
  },
  {
    com: 3,
    fala: (a) => de({
      livro: 'Vou te mostrar uma coisa que ninguém viu. Este caderno... é meu. Eu escrevo. Minha avó me ensinou a ler com folheto de cordel, e eu queria escrever o dela.',
      ciencia: 'Vou te mostrar uma coisa que ninguém viu. É o projeto de um filtro de água de barro, igual ao pote da minha avó, só que melhor. Lá a água vem barrenta na seca.',
    }, a),
    opcoes: [
      { diz: '"Posso ver?"', volta: () => 'Pode. Mas devagar, e sem fazer cara engraçada.', vale: 3 },
      { diz: '"Mostra pra escola toda!"', volta: () => 'Calma! Primeiro tu, depois a professora, e um dia, quem sabe, a escola.', vale: 1 },
      { diz: '"Isso dá dinheiro?"', volta: () => 'Nem tudo que presta dá dinheiro. Mas seria bom, né?', vale: 0 },
    ],
  },
  {
    com: 6,
    fala: (a) => de({
      livro: 'Tem um concurso de contos da biblioteca do Centro. O primeiro lugar vira livro. O meu está pronto, mas a mão treme na hora de pôr no envelope.',
      ciencia: 'Tem uma feira de ciência no Centro. O primeiro lugar viaja para apresentar. O filtro está pronto, mas a mão treme na hora de fazer a inscrição.',
    }, a),
    opcoes: [
      { diz: '"Vamos juntos entregar."', volta: () => 'Vamos? Então é amanhã. Se eu correr, tu me segura!', vale: 3 },
      { diz: '"Me mostra primeiro."', volta: () => 'Pra ti eu consigo. Senta aí, que é comprido.', vale: 3 },
      { diz: '"Deixa pro ano que vem."', volta: () => 'No ano que vem a gente já se formou. Tem que ser agora.', vale: 0 },
    ],
  },
];
export type Par = 'livia' | 'beatriz';
export const CENAS: Record<Par, Cena[]> = { livia: LIVIA, beatriz: BEATRIZ };
export const NOME_DO_PAR: Record<Par, string> = { livia: 'Lívia', beatriz: 'Beatriz' };

/** O que elas dizem quando o jogador entra no time ou no clube. */
export const BEM_VINDO: Record<Atividade, string> = {
  futebol: 'Olha só, vou jogar no mesmo time que tu! Não me deixa sozinha no contra-ataque, hein?',
  volei: 'Agora é do time! Eu levanto, tu corta. Combinado?',
  basquete: 'Time fechado! Quem perder mais arremesso paga o suco.',
  natacao: 'Bem-vindo à equipe! Quem chegar por último seca a borda.',
  luta: 'Agora tu é do tatame! Respeito primeiro, e depois a gente vê quem é mais rápido.',
  livro: 'Que bom que ficou! A gente se reúne toda tarde. Traz um livro e uma opinião.',
  ciencia: 'Que bom que ficou! Avental na parede, óculos na gaveta, e ninguém bebe nada daqui.',
};
