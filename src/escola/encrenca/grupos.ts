/** Os cinco grupos do Liceu: quem manda, quem é de cada um, o que pedem e o que dão em troca. */
export type Grupo = 'valentoes' | 'atletas' | 'fundao' | 'estudiosos' | 'gremio';
export const GRUPOS: Grupo[] = ['valentoes', 'atletas', 'fundao', 'estudiosos', 'gremio'];

export interface Tarefa {
  /** O que o chefe fala quando pede. */
  pede: string;
  /** O que aparece na tela. */
  texto: string;
  /** O acontecimento que conta (ver `conta` em Encrenca). */
  evento: string;
  vezes: number;
  /** Prêmio em centavos. */
  paga: number;
  /** O que o chefe fala no fim. */
  volta: string;
}
export interface DadosDoGrupo {
  nome: string;
  chefe: string;
  gente: string[];
  cor: string;
  /** O que muda quando o respeito chega em 40. */
  vantagem: string;
  oi: string;
  tarefas: Tarefa[];
}

export const DADOS: Record<Grupo, DadosDoGrupo> = {
  valentoes: {
    nome: 'Valentões', chefe: 'tonhao', gente: ['tonhao', 'fabinho', 'diego'], cor: '#c0392b',
    vantagem: 'Ninguém mais mexe com você, e eles deixam você falar por quem é zoado.',
    oi: 'Que foi? Tá perdido?',
    tarefas: [
      { pede: 'Tu tem cara de mole. Quero ver tu fazer o Seu Osvaldo suar e voltar inteiro.', texto: 'Seja perseguido e escape', evento: 'fuga', vezes: 1, paga: 300, volta: 'Heh. O velho quase botou o pulmão pra fora!' },
      { pede: 'O Diego anda dizendo que ganha de qualquer um. Mostra pra ele, lá atrás.', texto: 'Vença o Diego no pátio de trás', evento: 'venceu:diego', vezes: 1, paga: 500, volta: 'O cuecão foi parar na orelha! Gostei.' },
      { pede: 'Falta eu. Sem arma, sem raiva, lá atrás. Quem perder paga o suco.', texto: 'Vença o Tonhão no pátio de trás', evento: 'venceu:tonhao', vezes: 1, paga: 800, volta: 'Tá bom, tá bom! Solta a minha cueca. Tu é dos nossos.' },
    ],
  },
  atletas: {
    nome: 'Atletas', chefe: 'wesley', gente: ['wesley', 'carla', 'renan', 'marcos', 'aline', 'tiago'], cor: '#1f8f5a',
    vantagem: 'Seu fôlego dura quase o dobro na hora de fugir.',
    oi: 'E aí! Bora treinar?',
    tarefas: [
      { pede: 'Aqui respeito se ganha suando. Aparece no treino hoje, qualquer esporte.', texto: 'Treine um esporte à tarde', evento: 'treino', vezes: 1, paga: 300, volta: 'Suou a camisa, já é alguém.' },
      { pede: 'Agora eu quero ver qualidade: três estrelas num treino.', texto: 'Tire três estrelas num esporte', evento: 'craque', vezes: 1, paga: 500, volta: 'Que partida, hein! O professor até guardou o apito.' },
      { pede: 'Atleta é todo dia. Mais quatro treinos e tu é da equipe.', texto: 'Faça mais quatro treinos', evento: 'treino', vezes: 4, paga: 1000, volta: 'Agora sim! Corre com a gente quando quiser.' },
    ],
  },
  fundao: {
    nome: 'Turma do Fundão', chefe: 'dudu', gente: ['dudu', 'igor', 'bruna'], cor: '#e0813a',
    vantagem: 'O Dudu dá uma bombinha de fedor de graça por dia.',
    oi: 'Opa! Se alguém perguntar, eu tava aqui o tempo todo.',
    tarefas: [
      { pede: 'Primeiro teste: três bolinhas de papel na mesma aula, sem o professor ver.', texto: 'Acerte três bolinhas de papel numa aula', evento: 'bolinha', vezes: 1, paga: 200, volta: 'Eu vi! A última fez até barulhinho.' },
      { pede: 'Agora o clássico: bombinha de fedor na lixeira. Eu te dou a primeira.', texto: 'Solte uma bombinha de fedor', evento: 'bomba', vezes: 1, paga: 400, volta: 'Minha roupa ainda tá cheirando. Obra de arte!' },
      { pede: 'O armário do Tonhão. Farinha. Nem preciso dizer mais nada.', texto: 'Faça o trote do armário do Tonhão', evento: 'trote', vezes: 1, paga: 700, volta: 'Parecia um pão antes de assar! Tu é lenda, macho.' },
    ],
  },
  estudiosos: {
    nome: 'Estudiosos', chefe: 'patricia', gente: ['patricia', 'simone', 'rita'], cor: '#4a7fb0',
    vantagem: 'Uma vez por dia, o grupo de estudo salva uma resposta errada na aula.',
    oi: 'Oi. Se for pra copiar a tarefa, a resposta é não.',
    tarefas: [
      { pede: 'Se quer estudar com a gente, acerta as três perguntas de uma aula.', texto: 'Acerte tudo numa aula', evento: 'aula3', vezes: 1, paga: 300, volta: 'Três de três. Pode puxar uma cadeira.' },
      { pede: 'Os clubes estão ficando vazios. Vai a dois encontros?', texto: 'Vá a dois encontros de clube', evento: 'clube', vezes: 2, paga: 500, volta: 'Obrigada! Assim o clube não fecha.' },
      { pede: 'Agora de verdade: mais três aulas com tudo certo.', texto: 'Acerte tudo em mais três aulas', evento: 'aula3', vezes: 3, paga: 1000, volta: 'Está decidido: o grupo de estudo tem mais uma pessoa.' },
    ],
  },
  gremio: {
    nome: 'Grêmio', chefe: 'keila', gente: ['keila', 'jessica'], cor: '#8a4fb0',
    vantagem: 'Uma vez por dia, o grêmio fala por você: o castigo cai um degrau.',
    oi: 'Oi! Já assinou o abaixo-assinado do bebedouro?',
    tarefas: [
      { pede: 'Me ajuda com os cartazes da feira? São quatro lugares, eu te mostro na seta.', texto: 'Cole os quatro cartazes', evento: 'cartaz', vezes: 4, paga: 400, volta: 'Ficaram lindos! E só um está torto.' },
      { pede: 'Representar é ouvir. Conversa com seis pessoas diferentes da escola.', texto: 'Converse com seis colegas diferentes', evento: 'fala', vezes: 6, paga: 400, volta: 'Viu? Todo mundo quer alguma coisa, e quase ninguém pergunta.' },
      { pede: 'Tem gente sendo humilhada no almoço e todo mundo olha pro prato. Não olha pro prato.', texto: 'Ajude a Rita no almoço', evento: 'rita', vezes: 1, paga: 800, volta: 'Era isso que faltava aqui: alguém levantar. Conta com o grêmio.' },
    ],
  },
};

export const nivelDoRespeito = (r: number): string => (r <= -20 ? 'De mal com você' : r < 15 ? 'Mal te conhecem' : r < 40 ? 'Conhecido' : r < 75 ? 'Parceiro' : 'É da turma');
/** Do respeito em diante que a vantagem do grupo vale. */
export const VALE = 40;

/** O que cada coisa que o jogador faz mexe no respeito dos grupos. */
export const EFEITO: Record<string, Partial<Record<Grupo, number>>> = {
  bolinha: { fundao: 4, estudiosos: -2 },
  bomba: { fundao: 6, estudiosos: -4, gremio: -3 },
  trote: { fundao: 6, valentoes: -5 },
  sino: { fundao: 5, gremio: -3, estudiosos: -2 },
  muro: { fundao: 5, valentoes: 2, estudiosos: -3 },
  fuga: { fundao: 3, valentoes: 2 },
  treino: { atletas: 2 },
  craque: { atletas: 3 },
  clube: { estudiosos: 2, gremio: 1 },
  aula3: { estudiosos: 2 },
  cartaz: { gremio: 1 },
  rita: { gremio: 6, estudiosos: 6, valentoes: -3 },
  venceu: { valentoes: 6, atletas: 1 },
  perdeu: { valentoes: -1 },
  dedurou: { valentoes: -10, fundao: -4 },
  suspenso: { gremio: -5, estudiosos: -3, fundao: 6 },
};

/** A história da Rita que começa quando alguém fica do lado dela: as escolhas são dela. */
export interface CenaDaRita {
  /** Quantas vezes o jogador já ajudou. */
  com: number;
  fala: string;
  opcoes: { diz: string; volta: string; vale: number }[];
}
export const RITA: CenaDaRita[] = [
  {
    com: 1,
    fala: 'Ninguém nunca tinha levantado por mim. Por que tu fez isso? Tu nem me conhece.',
    opcoes: [
      { diz: '"Porque tava errado."', volta: 'É. Tava. Obrigada. Eu sou a Rita. Quer dizer, tu já sabe.', vale: 3 },
      { diz: '"Posso almoçar aqui?"', volta: 'Aqui? Comigo? Pode. Só não mexe no meu suco.', vale: 3 },
      { diz: '"Tu devia se defender."', volta: 'Todo mundo fala isso. Ninguém fala como.', vale: 0 },
    ],
  },
  {
    com: 2,
    fala: 'Fiquei pensando. Eu ando de cabeça baixa faz tanto tempo que nem sei mais como eu gosto de ficar. Queria mudar umas coisas. Por mim, não por eles.',
    opcoes: [
      { diz: '"O que TU tem vontade de fazer?"', volta: 'Soltar o cabelo. E uma roupa que eu escolha, não a que sobrou da minha prima. Pronto, falei!', vale: 3 },
      { diz: '"Eu te acompanho, se tu quiser."', volta: 'Quero. No salão da Avenida, sábado. Tu fica do lado de fora e não ri.', vale: 3 },
      { diz: '"Por mim tu já tá bem assim."', volta: 'Eu sei. Mas agora eu quero descobrir por mim. Obrigada mesmo assim.', vale: 2 },
    ],
  },
  {
    com: 3,
    fala: 'E aí, notou? Soltei o cabelo e escolhi esta saia. O óculos fica: eu gosto dele e gosto de enxergar. Hoje entrei pela porta da frente e olhei todo mundo no olho.',
    opcoes: [
      { diz: '"Tá a tua cara!"', volta: 'Foi a melhor coisa que tu podia dizer. A MINHA cara.', vale: 4 },
      { diz: '"E se eles mexerem contigo?"', volta: 'Aí eu respondo. Ensaiei no espelho. E, se faltar palavra, eu sei quem chamar.', vale: 3 },
      { diz: '"Senta comigo hoje?"', volta: 'Senta TU comigo. A mesa é minha, lembra?', vale: 4 },
    ],
  },
];
/** Como a Rita aparece depois que decide mudar: cabelo solto e a roupa que ela escolheu. */
export const RITA_NOVA = { look: { skin: '#b9845a', hair: '#3a2214', solto: true, cabelo: 'liso' as const, rosto: 4, belly: true }, roupa: { shorts: '#7a2f5a', saia: true, calca: false } };
