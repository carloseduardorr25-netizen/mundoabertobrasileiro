import type { Outfit } from '../player/CharacterModel';

/** Números e textos da polícia: tudo que se ajusta para ficar mais fácil, mais difícil ou pagar mais está aqui. */
export const INSCRICAO = 2500;
/** A prova escrita: quantas perguntas caem e quantas é preciso acertar. */
export const PROVA = { caem: 10, passa: 7 };
/** O exame físico: barras certas que precisa fazer, e segundos para a volta inteira no campo. */
export const EXAME = { barras: 5, volta: 62 };
export const ABRE = 7;
export const FECHA = 18;

export const SARGENTO = 'Sargento Nunes';
export const ESCRIVAO = 'Plantonista';

export const FARDA_DE_ALUNO: Outfit = { name: 'Camisa do curso', shirt: '#f2f2ee', stripe: '#1d2b4a', shorts: '#232a38', cap: '#1d2b4a', estampa: 'lisa', numero: 'RECRUTA', sandal: '#141414', calca: true, tenis: true, pano: 'cargo' };
export const FARDA_DA_PM: Outfit = { name: 'Farda da polícia', shirt: '#59677c', stripe: '#1d2430', shorts: '#232a38', cap: '#1d2430', estampa: 'botoes', sandal: '#141414', calca: true, pano: 'cargo', gola: true };

export type NomeDoTreino = 'corrida' | 'tiro' | 'abordagem' | 'direcao';
export const TREINOS: Record<NomeDoTreino, { nome: string; curto: string; fala: string; linhas: [string, string][]; cor: string }> = {
  corrida: {
    nome: 'Pista de obstáculos', curto: 'Correr, pular e se equilibrar', cor: '#c8501e',
    fala: '"Bandido não espera você recuperar o ar. Aqui é pular, desviar e correr!"',
    linhas: [
      ['O caminho', 'Siga a seta amarela. Cada ponto apita quando você passa'],
      ['Muretas', 'Pule por cima. Não dá para passar andando'],
      ['Zigue-zague', 'Passe pelo lado certo de cada poste'],
      ['Ponte estreita', 'Suba e vá devagar. Se cair, volte para o começo dela'],
      ['Nota', 'Quanto mais rápido, mais estrelas'],
    ],
  },
  tiro: {
    nome: 'Estande de tiro', curto: 'Acertar bandido, nunca inocente', cor: '#7a3fb0',
    fala: '"Arma é o último recurso. Antes de apertar, olhe QUEM está na sua frente."',
    linhas: [
      ['Painéis', 'Eles levantam de surpresa e ficam pouco tempo'],
      ['Com arma na mão', 'É bandido armado: pode atirar'],
      ['Sem arma', 'É morador: não atire de jeito nenhum'],
      ['Na rua', 'Só se atira em quem está armado. Em quem está desarmado, é na mão'],
      ['Para passar', 'Acerte 5 dos 8 bandidos e nenhum morador, ou no máximo um'],
    ],
  },
  abordagem: {
    nome: 'Abordagem', curto: 'Parar e revistar do jeito certo', cor: '#2c63b8',
    fala: '"Abordagem bem feita acaba com todo mundo inteiro e em casa. Tem ordem, e a ordem salva vida."',
    linhas: [
      ['1. Distância', 'Pare na marca, de frente, sem encostar'],
      ['2. Aviso', 'Diga que é polícia e mande parar com as mãos à vista'],
      ['3. Segurança', 'Mãos na cabeça e de costas. Só então se reviste'],
      ['4. Documento', 'Só depois da revista'],
      ['5. Decisão', 'Achou arma: algeme. Não achou nada: agradeça e libere'],
    ],
  },
  direcao: {
    nome: 'Direção policial', curto: 'Cones, curva e vaga', cor: '#2f8f3a',
    fala: '"Viatura batida não atende chamado. Quero rapidez, mas quero o carro inteiro."',
    linhas: [
      ['Entre na viatura', 'Ela é do curso e fica parada na largada'],
      ['Cones', 'Passe em zigue-zague, um lado de cada vez'],
      ['Corredor', 'Devagar, sem encostar'],
      ['Vaga', 'Pare dentro das linhas'],
      ['Nota', 'Cada cone derrubado soma 3 segundos'],
    ],
  },
};
export const ORDEM_DOS_TREINOS = Object.keys(TREINOS) as NomeDoTreino[];

export interface Questao {
  p: string;
  /** A primeira é a certa (na prova saem misturadas). */
  r: [string, string, string, string];
  porque: string;
}
/** A apostila: o que cai na prova, em folhas. */
export const APOSTILA: { titulo: string; linhas: string[] }[] = [
  { titulo: 'Cidadania', linhas: ['Todo mundo é inocente até provarem o contrário.', 'Preso também tem direitos: ficar calado, chamar a família e um advogado.', 'O policial se identifica pelo nome. Não se pede nem se aceita dinheiro: isso é corrupção.', 'Emergência de polícia é 190. Bombeiro é 193. Ambulância é 192.'] },
  { titulo: 'Uso da força', linhas: ['Primeiro a conversa, depois a mão, e a arma só em último caso.', 'Só se atira em quem está armado e é perigo para a vida de alguém.', 'Quem se rende não apanha: é algemado e levado para a delegacia.', 'Perto de escola, igreja e hospital não se puxa arma.'] },
  { titulo: 'Abordagem', linhas: ['A ordem é: avisar, mãos na cabeça, de costas, revistar e só então ver o documento.', 'Não achou nada? Agradeça e libere.', 'Cor da pele, roupa e bairro não são motivo para desconfiar de ninguém.'] },
  { titulo: 'Trânsito', linhas: ['Sinal vermelho: parar. Amarelo: parar, se der para parar com segurança.', 'Carro precisa de documento em dia, e quem dirige precisa de habilitação.', 'Moto só com capacete. No carro, cinto em todo mundo.', 'Com a sirene ligada a viatura tem preferência, mas ainda precisa de cuidado no cruzamento.'] },
];
export const QUESTOES: Questao[] = [
  { p: 'Qual é o número da polícia para uma emergência?', r: ['190', '193', '192', '102'], porque: '190 é polícia, 193 é bombeiro e 192 é ambulância.' },
  { p: 'Uma casa está pegando fogo. Para quem você liga primeiro?', r: ['193, bombeiros', '190, polícia', '192, ambulância', 'Para o vizinho'], porque: 'Fogo é com os bombeiros: 193.' },
  { p: 'Um motorista oferece dinheiro para não levar multa. O que fazer?', r: ['Recusar e registrar o caso', 'Aceitar só dessa vez', 'Pedir um pouco mais', 'Dividir com o colega'], porque: 'Aceitar é corrupção, e oferecer também é crime.' },
  { p: 'O suspeito levantou as mãos e se rendeu. E agora?', r: ['Algemar e levar', 'Bater para ele aprender', 'Atirar na perna', 'Mandar correr'], porque: 'Quem se rende não oferece mais perigo.' },
  { p: 'Quando o policial pode atirar?', r: ['Contra quem está armado e ameaça uma vida', 'Em quem corre', 'Em quem xinga', 'Para assustar'], porque: 'A arma é o último recurso.' },
  { p: 'Na abordagem, o que vem antes de pedir o documento?', r: ['A revista', 'A multa', 'O interrogatório', 'A algema'], porque: 'Primeiro a segurança de todo mundo, depois o papel.' },
  { p: 'Você revistou uma pessoa e não achou nada. O que faz?', r: ['Agradece e libera', 'Leva para a delegacia', 'Revista de novo até achar', 'Fica com o documento'], porque: 'Sem motivo, ninguém fica detido.' },
  { p: 'Qual destes é motivo para abordar alguém?', r: ['A pessoa bate com a descrição de um assalto', 'A cor da pele', 'A roupa simples', 'O bairro onde mora'], porque: 'Abordagem precisa de um motivo de verdade.' },
  { p: 'Quem foi preso tem direito a...', r: ['Ficar calado e chamar um advogado', 'Escolher a cela', 'Sair no fim de semana', 'Nada'], porque: 'Os direitos valem para todo mundo.' },
  { p: 'A moto passa com o piloto sem capacete. Isso é...', r: ['Infração de trânsito', 'Permitido em bairro', 'Problema só dele', 'Permitido de dia'], porque: 'Capacete é obrigatório sempre.' },
  { p: 'O sinal ficou amarelo e dá para parar com segurança. O certo é...', r: ['Parar', 'Acelerar', 'Buzinar e passar', 'Dar ré'], porque: 'Amarelo avisa que o vermelho vem aí.' },
  { p: 'A viatura está com a sirene ligada e o cruzamento está cheio. Você...', r: ['Passa com cuidado, olhando os lados', 'Passa sem olhar', 'Desliga tudo e espera', 'Sobe na calçada'], porque: 'Ter preferência não é ter licença para bater.' },
  { p: 'O que um motorista precisa mostrar numa blitz?', r: ['Habilitação e documento do carro', 'Conta de luz', 'Nota fiscal do som', 'Só o nome'], porque: 'Quem dirige e o carro precisam estar em dia.' },
  { p: 'Uma criança está perdida na praça. O que fazer?', r: ['Ficar com ela e procurar a família', 'Seguir a ronda', 'Mandar esperar sozinha', 'Dar dinheiro para o ônibus'], porque: 'Cuidar de gente também é serviço da polícia.' },
  { p: 'Uma ronda começou às 14h e durou 6 horas. Acabou às...', r: ['20h', '18h', '19h', '21h'], porque: '14 + 6 = 20.' },
  { p: 'Uma viatura anda 90 km em uma hora. Em 20 minutos ela anda...', r: ['30 km', '45 km', '20 km', '18 km'], porque: '20 minutos é um terço da hora: 90 ÷ 3 = 30.' },
  { p: 'Qual frase está escrita do jeito certo?', r: ['Os suspeitos fugiram.', 'Os suspeito fugiu.', 'Os suspeitos fugiu.', 'O suspeitos fugiram.'], porque: 'Tudo no plural: os suspeitos fugiram.' },
  { p: 'Um bandido DESARMADO parte para cima de você. O certo é...', r: ['Dominar na mão', 'Atirar', 'Jogar a viatura nele', 'Chamar a imprensa'], porque: 'Contra quem está desarmado não se usa arma.' },
];

/** Os cargos: experiência que pede, salário de cada serviço (centavos) e o que abre. */
export const CARGOS = [
  { nome: 'Soldado', xp: 0, diaria: 2200, novidade: 'Ronda a pé e viatura.' },
  { nome: 'Cabo', xp: 70, diaria: 2900, novidade: 'Agora você comanda blitz. E bandido armado se entrega mais fácil.' },
  { nome: 'Sargento', xp: 180, diaria: 3800, novidade: 'O rádio passa a te chamar para as operações grandes.' },
  { nome: 'Tenente', xp: 360, diaria: 5000, novidade: 'O maior cargo do batalhão. Todo mundo bate continência.' },
] as const;
export const cargoDe = (xp: number): number => CARGOS.reduce((n, q, i) => (xp >= q.xp ? i : n), 0);
/** Ganho por ocorrência resolvida, experiência por estrela e quantas ocorrências tem cada serviço. */
export const POR_OCORRENCIA = 500;
export const XP_POR_ESTRELA = 6;
export const QUANTAS = { ronda: 4, viatura: 4, blitz: 6 };
/** Advertências até perder a farda, e dias de espera para prestar concurso de novo. */
export const ADVERTENCIAS = 3;
export const ESPERA = 7;
/** Chance de um bandido armado se entregar quando ouve a voz de prisão, por cargo. */
export const SE_ENTREGA = [0.25, 0.4, 0.5, 0.6];

export type Modo = keyof typeof QUANTAS;
export const MODOS: Record<Modo, { nome: string; fala: string; linhas: [string, string][] }> = {
  ronda: {
    nome: 'Ronda a pé', fala: '"Ande pelas ruas e fique de olho. O rádio avisa onde está o problema."',
    linhas: [
      ['Siga a seta', 'O rádio marca a ocorrência no mapa'],
      ['Sem arma', 'Corra atrás e vença na mão. NUNCA atire: dá advertência'],
      ['Armado', 'Ele pode se entregar ou atirar. Se ameaçar, você pode atirar'],
      ['Rendido', 'Chegue perto e aperte Algemar'],
      ['Advertência', `${ADVERTENCIAS} advertências e você perde a farda`],
    ],
  },
  viatura: {
    nome: 'Patrulha de viatura', fala: '"A chave está no contato. Sirene ligada abre caminho, mas não abre parede."',
    linhas: [
      ['Rádio', 'Cada chamado aparece no mapa. Chegue rápido'],
      ['Sirene', 'Liga e desliga no botão da viatura. Os carros saem da frente'],
      ['Perseguição', 'Fique colado no carro em fuga até ele parar. Encostar ajuda'],
      ['Operação', 'Às vezes é bando armado. Seu parceiro vai com você'],
      ['Cuidado', 'Atropelar ou bater de propósito é crime, até de farda'],
    ],
  },
  blitz: {
    nome: 'Blitz', fala: '"Educação, olho vivo e papel na mão. Quem está certo segue viagem."',
    linhas: [
      ['Parar', 'O veículo encosta no cone. Vá até a janela e peça os documentos'],
      ['Conferir', 'Veja se a placa e a validade batem, e dê uma olhada no veículo'],
      ['Decidir', 'Liberar, multar, guinchar ou prender'],
      ['Suborno', 'Oferecer dinheiro a policial é crime. Aceitar também'],
      ['Nota', 'Cada decisão certa é uma estrela'],
    ],
  },
};
