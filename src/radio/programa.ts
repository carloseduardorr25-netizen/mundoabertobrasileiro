import type { LoopKind } from '../core/Audio';

export interface Estacao {
  nome: string;
  locutor: string;
  som: LoopKind;
  /** Entre uma música e outra. */
  fala: string[];
  /** Altura da voz (Hz) de quem fala. */
  voz: number;
}
export const ESTACOES: Estacao[] = [
  { nome: 'Rádio Verde FM 98,1', locutor: 'Chico Sanfona', som: 'radio', voz: 128, fala: ['Só forró das antigas, pra dançar agarradinho ou sozinho com a vassoura!', 'Aumenta esse som, que o vizinho também merece!', 'Essa aí é de 1987 e ainda faz poeira subir!', 'Quem tá na cozinha levanta a colher de pau!'] },
  { nome: 'Romântica FM 92,5', locutor: 'Valdete Veludo', som: 'brega', voz: 205, fala: ['Essa vai pra quem ligou e desligou sem falar nada. Eu ouvi a tua respiração, viu?', 'As mais pedidas do coração. E do cotovelo.', 'Se ele não te merece, a gente te merece. Fica com a gente!', 'Hoje tem lua. Só falta a coragem.'] },
  { nome: 'Maré FM 104,9', locutor: 'DJ Marola', som: 'reggae', voz: 112, fala: ['Reggae pra quem mora perto do mar. E pra quem queria morar.', 'Devagar, meu povo. A segunda-feira não vai fugir.', 'Vento leste, maré baixa e o coração na paz.', 'Chinelo no pé e som na caixa!'] },
  { nome: 'Rádio Povo AM 810', locutor: 'Nonato Trovão', som: 'noticia', voz: 98, fala: ['Rádio Povo: se aconteceu, a gente já sabe. Se não aconteceu, a gente apura!', 'Aqui a notícia chega antes da conta de luz!', 'Nonato Trovão no ar, com chuva ou com sol!'] },
];

/** Propaganda das lojas do bairro. */
export const PROPAGANDA = [
  'Bodega do Seu Zé! Tem de tudo, menos paciência com fiado atrasado.',
  'Padaria Pão Quente: se o pão não estiver quente, o forno quebrou. Volte amanhã!',
  'Oficina de pintura: seu carro sai de lá tão diferente que nem você reconhece.',
  'Lotérica: pague sua luz antes que a CELUZ apague o seu jogo!',
  'Fusquete 1300, na loja de carros! Pega no tranco, no empurrão e na reza.',
  'Locadora: rebobine a fita, seu preguiçoso! Multa de cinquenta centavos.',
  'Celular Acauã! Cabe no bolso, se o bolso for grande. Na loja de eletrônicos.',
  'Pizzaria do bairro: a borda é tão recheada que tem gente que joga o meio fora.',
  'Loja de motos: documento na hora, juízo não incluso.',
  'Salão de beleza: entra de boné, sai de penteado. Corte, barba e fofoca.',
  'Farmácia: remédio pra dor de cabeça, dor de barriga e dor de cotovelo em até três vezes.',
  'Ferro-velho do Biu: compramos o que você ia jogar fora e vendemos pra quem vai jogar depois.',
  'Barraquinhas da feira, todo sábado na praça: chegou cedo, escolhe. Chegou tarde, pechincha!',
  'Posto de gasolina: complete o tanque e ganhe um bom-dia de verdade.',
];

/** Recado de ouvinte. */
export const RECADOS = [
  'Dona Gertrudes, da Vila Nova, manda um beijo pro marido, que foi comprar pão ontem.',
  'O Zezinho do Conjunto pede uma música pra Neide. A Neide pede pro Zezinho parar.',
  'Alguém achou uma dentadura no ônibus da linha 2. Está na portaria do terminal, sorrindo.',
  'Seu Raimundo avisa: o galo dele não está com defeito, ele só mora em outro fuso.',
  'A turma do supletivo manda um abraço pra professora. E pede ponto.',
  'Vende-se uma bicicleta sem freio. Motivo: não para em casa.',
  'Perdeu-se um papagaio que canta o hino do Verdão. Se achar um torcedor do Tubarão chorando, está perto.',
  'Dona Socorro, da Rua do Calçamento, pergunta quem anda pegando manga no pé dela.',
  'O pessoal da fábrica avisa que a sexta-feira já foi pedida e vai chegar.',
  'Rita manda avisar que não é a Rita da música. É outra.',
];

/** Notícia de quando não aconteceu nada com você. */
export const NOTICIAS = [
  'Lotérica cheia no começo do mês: chegue cedo.', 'Dona de casa ensina: banho de cinco minutos corta a conta pela metade.', 'Verdão treina para o clássico de domingo contra o Tubarão.',
  'Matrícula aberta e de graça no Liceu do Bairro.', 'Moradores pedem mais ônibus na Vila do Morro.', 'Vaca passeia pela estrada da serra e causa congestionamento de dois carros.',
  'Prefeitura promete tapar buraco. O buraco agradece a atenção.', 'Pescador garante que viu peixe do tamanho de uma Kombosa. A Kombosa não comentou.',
];

export type Feito = 'assalto' | 'roubo' | 'fuga' | 'prisao' | 'atropelou' | 'ajudou' | 'batida' | 'tiro' | 'diploma' | 'tarefa' | 'carteira' | 'conserto' | 'briga' | 'casa' | 'negocio' | 'racha' | 'grau' | 'baile';
/** `{q}` = "um rapaz de camisa verde"; `{o}` = o lugar; `{e}` = um detalhe (o nome da loja). */
export const MANCHETE: Record<Feito, { bom: boolean; vira: string[]; povo: string[] }> = {
  racha: { bom: true, vira: ['Dizem por aí que a Zona Industrial tem rei novo no volante: {q}. A Rádio não viu nada, e recomenda o sinal verde.', 'Barulho de motor {o} até de madrugada. O nome da vez é {q}. Motorista, corrida é no autódromo!'], povo: ['É verdade que tu passou o Zeca Trovoada? Me dá um autógrafo!', 'Meu primo viu tua corrida. Diz que foi só poeira!'] },
  grau: { bom: true, vira: ['A plateia foi ao delírio na Noite do Grau: {q} levou o troféu numa roda só!', 'Uma roda no chão e a outra na lua: {q} venceu a Noite do Grau.'], povo: ['Tu que é o campeão do grau? Ensina meu menino, mas de capacete!', 'Andar numa roda só! Nem pagando eu faço isso.'] },
  baile: { bom: true, vira: ['O baile do sábado teve dono: {q} mandou na roda e o DJ pediu bis!', 'Quem dançou, dançou. Quem viu {q} dançando, aplaudiu.'], povo: ['Te vi no baile! Que passinho foi aquele?', 'Me ensina aquele passo do sábado?'] },
  casa: { bom: true, vira: ['Tem morador novo {o}: {q} comprou {e}! A Rádio manda um pano de prato de presente.', 'Vendida! {e} tem dono novo: {q}. Diz que chorou quando pegou a chave.'], povo: ['Soube que tu comprou casa! Quando é o almoço?', 'Olha o dono de casa própria passando!'] },
  negocio: { bom: true, vira: ['Novidade no comércio: {e} tem dono novo, {q}. Boa sorte e bons troco!', 'De empregado a patrão: {q} comprou {e} e já pegou no batente.'], povo: ['Agora é patrão, é? Faz um desconto pra mim!', 'Vi que tu comprou um negócio. Tá de parabéns!'] },
  assalto: { bom: false, vira: ['Assalto n{e}! Segundo a testemunha, foi {q}. O dono passa bem, o caixa nem tanto.', 'Levaram o dinheiro d{e}. A polícia procura {q}. Se você é ele, abaixe o rádio e se entregue.'], povo: ['Tu soube? Assaltaram {e}. Disseram que foi {q}...', 'Tô com medo de andar na rua depois daquele assalto.'] },
  roubo: { bom: false, vira: ['Levaram mais um veículo, desta vez {o}. Quem viu fala em {q}. O dono foi embora a pé e de cara feia.', 'Atenção, motorista: tranque a porta! {o}, {q} anda pegando carona sem o dono.'], povo: ['Roubaram um carro {o}. Tranca o teu, viu?', 'Dizem que quem anda roubando carro é {q}.'] },
  fuga: { bom: false, vira: ['Perseguição {o}! {q} deu um baile na polícia e sumiu. As viaturas voltaram pra tomar café.', 'A polícia perdeu de vista {q}. O delegado disse que foi "estratégia".'], povo: ['Tu viu a correria da polícia ontem? O cara sumiu no mundo!'] },
  prisao: { bom: false, vira: ['Preso {o}: {q}. Na delegacia, pediu advogada e um copo d’água.', 'Caiu {q}! A polícia prendeu {o}, e a vizinhança ofereceu cadeira pra assistir.'], povo: ['Prenderam um rapaz esses dias. Parecia contigo, sabia?'] },
  atropelou: { bom: false, vira: ['Atropelamento {o}. A vítima passa bem e está brava. O motorista seria {q}.', 'Mais um atropelamento {o}. Motorista, o pedestre não é quebra-molas!'], povo: ['Olha pros dois lados, que atropelaram um {o}!'] },
  ajudou: { bom: true, vira: ['Nem tudo está perdido: {q} parou o carro e socorreu uma pessoa {o}. A Rádio aplaude!', 'Bonito de ver: {o}, {q} ficou com a vítima até a ambulância chegar.'], povo: ['Tu soube que um rapaz socorreu um homem {o}? Ainda tem gente boa.'] },
  batida: { bom: false, vira: ['Batida feia {o}! O poste passa bem. O carro, nem tanto. Quem dirigia era {q}.', 'Barulho {o}: não foi trovão, foi {q} estacionando.'], povo: ['Ouvi uma pancada danada {o}. Pensei que era o fim do mundo.'] },
  tiro: { bom: false, vira: ['Tiros {o}. Os moradores se abaixaram, e a novela perdeu audiência. Testemunhas falam em {q}.'], povo: ['Teve tiro {o}. Eu me joguei debaixo da cama!'] },
  diploma: { bom: true, vira: ['Festa no Liceu do Bairro! Formou-se a turma de 2004, com {q} chorando na primeira fila. Ele diz que foi cisco.'], povo: ['Tu se formou, foi? Parabéns! Tua mãe deve estar que não cabe em si.', 'Doutor! Olha o formado passando!'] },
  tarefa: { bom: true, vira: ['Notícia boa {o}: {q} resolveu um problema de uma senhora do bairro e não cobrou nada.'], povo: ['Dona Socorro só fala bem de ti, sabia?'] },
  carteira: { bom: true, vira: ['Ainda existe gente honesta! {q} achou uma carteira {o} e devolveu com tudo dentro.'], povo: ['Foi tu que devolveu aquela carteira? Bonito, viu!'] },
  conserto: { bom: true, vira: ['Motorista parado {o} foi salvo por {q}, que ajudou no conserto e seguiu viagem.'], povo: ['Tu ajudou meu compadre com o carro quebrado. Valeu demais!'] },
  briga: { bom: true, vira: ['Briga de vizinho {o} termina em café. Quem apartou foi {q}.'], povo: ['Tu que apartou aquela briga, foi? Corajoso!'] },
};
