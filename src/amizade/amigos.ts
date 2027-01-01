import { DE_FORA, type Linhas } from '../escola/historia/Cena';
import type { Amizade } from './Amizade';

export type IdAmigo = 'cadim' | 'corisco' | 'catraca' | 'tonhao' | 'socorro' | 'ze';
export const AMIGOS: IdAmigo[] = ['cadim', 'socorro', 'ze', 'tonhao', 'corisco', 'catraca'];
/** Onde dá para se encontrar na cidade. */
export type Lugar = 'praia' | 'pier' | 'praca' | 'lagoa' | 'mirante' | 'jantar' | 'moto' | 'terminal' | 'campinho' | 'cachoeira' | 'chegada' | 'oficina' | 'silos';
export const LUGAR: Record<Lugar, { nome: string; onde: string; hora: number }> = {
  praia: { nome: 'Praia do Sol', onde: 'na areia, perto do píer', hora: 17 }, pier: { nome: 'Píer da Praia do Sol', onde: 'na ponta do píer', hora: 17 }, praca: { nome: 'Praça da Vila Nova', onde: 'no meio da praça', hora: 17 },
  lagoa: { nome: 'Lagoa da Messejana', onde: 'na beira da água, no cais', hora: 16 }, mirante: { nome: 'Mirante da serra', onde: 'na varanda do mirante', hora: 17.5 },
  jantar: { nome: 'Jantar', onde: 'na mesa da calçada', hora: 19 }, moto: { nome: 'Passeio de moto', onde: 'na rua da sua casa, com a moto', hora: 17 },
  terminal: { nome: 'Terminal de ônibus', onde: 'debaixo da cobertura, entre as plataformas', hora: 16 }, campinho: { nome: 'Campinho', onde: 'na beira do campo', hora: 16.5 },
  cachoeira: { nome: 'Cachoeira da serra', onde: 'na beira do poço', hora: 15 }, chegada: { nome: 'Chegada da Corrida da Serra', onde: 'na praça do Centro', hora: 16 },
  oficina: { nome: 'Oficina do pai da Yara', onde: 'na calçada, do lado da porta', hora: 16 }, silos: { nome: 'Rua dos Silos', onde: 'na beira da rua, no lugar do racha', hora: 16.5 },
};

DE_FORA.push(
  { id: 'ze', nome: 'Seu Zé', jeito: 'senhor', turma: 0, look: { skin: '#9a6a46', hair: '#cfcfcf', belly: true, mustache: true, idosa: true, corte: 'careca', rosto: 3 }, roupa: { shirt: '#f2f2ee', stripe: '#d8d8d0', shorts: '#5a4a3a', sandal: '#3b2616', estampa: 'botoes' } },
  { id: 'catraca', nome: 'Catraca', jeito: 'rapaz', turma: 0, look: { skin: '#7a4d33', rosto: 2 }, roupa: { shirt: '#1d1f24', stripe: '#d9a521', shorts: '#4a5a72', cap: '#c2281f', estampa: 'regata', sandal: '#e9e9e4' } },
);

export interface Saida {
  lugar: Lugar;
  /** Como a pessoa chama. */
  chama: string;
  linhas: Linhas<Amizade>;
}
interface FichaDoAmigo {
  nome: string;
  cor: string;
  /** Onde se acha. */
  onde: string;
  /** O que adora ganhar, o que gosta e a dica. */
  adora: string[];
  gosta: string[];
  dica: string;
  obrigado: string;
  /** Pelo telefone. */
  alo: string[];
  /** Quanto empresta (centavos). */
  empresta: number;
  /** O que faz por você sendo amigo. */
  favor: string;
  saidas: Saida[];
}

export const AMIGO: Record<IdAmigo, FichaDoAmigo> = {
  cadim: {
    nome: 'Cadim', cor: '#d8a21b', onde: 'na calçada, do lado da sua casa, das 6:30 às 21:30', adora: ['pizza', 'refri', 'refri_lata'], gosta: ['salgadinho', 'rede', 'salgado', 'pastel', 'espetinho', 'gibi'], dica: 'vive com sede e adora pizza',
    obrigado: 'Eita, pra mim? Tu é parceiro demais!', alo: ['Fala, vizinho! Tá me ligando da casa do lado, é?', 'Alô, quem tá falando? Ah, é tu, doido!'], empresta: 2000, favor: 'traz o seu veículo até você e dá uma força nas missões',
    saidas: [
      { lugar: 'praia', chama: 'E aí, vizinho! Bora dar um rolê na praia?', linhas: [
        ['cadim', 'Rapaz, olha esse marzão! E a gente lá na rua, brigando por causa de vaga de moto.', undefined, 'geral'],
        ['cadim', 'Quando eu era menino, meu pai me trazia aqui no domingo. Um pastel pra dividir em cinco. Eu sempre ficava com a ponta.', '=cabisbaixo', 'dois'],
        { escolha: [
          { diz: '"E teu pai, por onde anda?"', faz: (a) => a.vale('cadim', 4), linhas: [['cadim', 'Foi embora pra São Paulo e esqueceu o caminho de volta. Mas eu aprendi a pedir o pastel inteiro.', '=parado', 'perto']] },
          { diz: '"Hoje o pastel é por minha conta. Inteiro."', faz: (a) => a.vale('cadim', 5), linhas: [['cadim', 'Com queijo? Tu tá falando sério? Ó, eu choro, hein!', 'festeja', 'perto']] },
          { diz: '"Tu fala demais, Cadim."', faz: (a) => a.vale('cadim', 1), linhas: [['cadim', 'Falo mesmo! Quem fica calado, engasga.', '=parado', 'perto']] },
        ] },
        ['cadim', 'Valeu por vir, viu? Quando precisar de mim, é só bater na parede. Ou ligar, já que agora tu é chique.', 'acena', 'dois'],
      ] },
      { lugar: 'praca', chama: 'Bora na praça olhar o movimento? Tô entediado!', linhas: [
        ['cadim', 'Senta aí e olha o povo. Aquele ali diz que é dono de boi. O único boi que ele tem é o do açougue.', 'aponta', 'geral'],
        ['cadim', 'Me diz uma coisa: se tu ganhasse na loteria, tu fazia o quê?', undefined, 'dois'],
        { escolha: [
          { diz: '"Arrumava a rua da gente."', faz: (a) => a.vale('cadim', 5), linhas: [['cadim', 'Começa pela frente lá de casa, que quando chove eu saio de caiaque!', 'festeja', 'perto']] },
          { diz: '"Comprava um carro zero."', faz: (a) => a.vale('cadim', 3), linhas: [['cadim', 'E eu ia de carona. No banco da frente, tá? Já tô avisando.', undefined, 'perto']] },
        ] },
        ['cadim', 'Eu montava uma oficina de moto. "Cadim Motos". Bonito, né? Um dia tu vai ver a placa.', '=cruza', 'dois'],
      ] },
    ],
  },
  socorro: {
    nome: 'Dona Socorro', cor: '#8a4fa8', onde: 'na calçada da casa ao lado, de manhã e no fim da tarde', adora: ['bolo', 'cruzadinha', 'cafe', 'panela'], gosta: ['rapadura', 'pamonha', 'rede', 'beiju', 'pudim', 'manga', 'caju', 'pao', 'paodoce', 'bolo_choc'], dica: 'gosta de café, bolo de milho e palavras cruzadas',
    obrigado: 'Ô, meu filho, não precisava! Deus te abençoe.', alo: ['Alô? ALÔ? Ah, é tu! Eu falo alto porque esse negócio é pequeno.', 'Diga, meu filho. Aconteceu alguma coisa com a casa?'], empresta: 2000, favor: 'guarda um prato de comida por dia e perdoa a multa do aluguel',
    saidas: [
      { lugar: 'praca', chama: 'Meu filho, me acompanha até a praça? Quero rezar na capela e minhas pernas não ajudam sozinhas.', linhas: [
        ['socorro', 'Foi na capela, ali atrás, que eu casei. Mil novecentos e cinquenta e oito. O finado chegou atrasado e de sapato trocado.', 'aponta', 'geral'],
        ['eu', 'Trocado como?', undefined, 'dois'],
        ['socorro', 'Um preto e um marrom! Tava nervoso, o coitado. Eu ri tanto que o padre teve que esperar.'],
        { escolha: [
          { diz: '"A senhora sente falta dele?"', faz: (a) => a.vale('socorro', 5), linhas: [['socorro', 'Todo dia, às cinco da tarde. É a hora que ele chegava. Por isso que eu fico na calçada.', '=cabisbaixo', 'perto']] },
          { diz: '"E ele foi bom marido?"', faz: (a) => a.vale('socorro', 4), linhas: [['socorro', 'Roncava feito trator. Mas nunca me deixou carregar um balde d’água.', undefined, 'perto']] },
        ] },
        ['socorro', 'Tu é um menino bom. Só não conta pra ninguém, senão os outros inquilinos vão querer passeio também.', undefined, 'dois'],
      ] },
      { lugar: 'lagoa', chama: 'Bora na lagoa ver os patos? Levo uma garrafa de café.', linhas: [
        ['socorro', 'Eu lavava roupa bem aqui, antes de ter água encanada. Era uma fila de mulher, tudo cantando.', undefined, 'geral'],
        ['socorro', 'Aquele pato ali me olha desde que a gente chegou. Deve ser parente do Genival: só olha e não paga.', 'aponta', 'dois'],
        { escolha: [
          { diz: '"Canta uma daquelas pra eu ouvir."', faz: (a) => a.vale('socorro', 5), linhas: [['', 'Ela cantou baixinho uma moda de lavadeira. O pato foi embora no refrão.'], ['socorro', 'Não gostou, foi? Mal-educado!', undefined, 'perto']] },
          { diz: '"Hoje a senhora tem máquina de lavar."', faz: (a) => a.vale('socorro', 3), linhas: [['socorro', 'Tenho. E ela não canta. Vê se pode.', undefined, 'perto']] },
        ] },
        ['socorro', 'Toma teu café, antes que esfrie. E bota açúcar, que tu tá magro.', undefined, 'dois'],
      ] },
    ],
  },
  ze: {
    nome: 'Seu Zé', cor: '#2f7a4a', onde: 'no balcão da bodega', adora: ['radinho', 'cafe_leite', 'tapioca'], gosta: ['queijo', 'rede', 'pamonha', 'castanha', 'pastel', 'caldo', 'cruzadinha', 'bolo', 'sorvete'], dica: 'escuta jogo no rádio, mas o radinho dele quebrou; café com leite também serve',
    obrigado: 'Mas olha! Freguês que dá presente eu nunca tinha visto!', alo: ['Bodega do Seu Zé, boa! Ah, é tu? Vai querer o quê?', 'Fala rápido que tem freguês no balcão.'], empresta: 3000, favor: 'dá 10% de desconto na bodega e aumenta o fiado',
    saidas: [
      { lugar: 'praca', chama: 'Domingo eu fecho meio-dia. Bora na praça jogar conversa fora?', linhas: [
        ['ze', 'Trinta e dois anos atrás de um balcão. Eu nem sabia que essa praça tinha sombra de tarde.', undefined, 'geral'],
        ['ze', 'Sabe qual é o segredo da bodega? Não é o preço. É lembrar o nome da mãe do freguês.', '=cruza', 'dois'],
        { escolha: [
          { diz: '"E o senhor lembra o da minha?"', faz: (a) => a.vale('ze', 5), linhas: [['ze', 'Tu fala dela toda vez que compra feijão. Diz que o dela é melhor. É claro que eu lembro!', 'festeja', 'perto']] },
          { diz: '"Pensei que era o caderno do fiado."', faz: (a) => a.vale('ze', 4), linhas: [['ze', 'Também! Aquele caderno tem mais história que a biblioteca.', undefined, 'perto']] },
        ] },
        ['ze', 'Quando eu me aposentar, quero vir aqui todo dia. Só pra não vender nada a ninguém.', undefined, 'dois'],
      ] },
      { lugar: 'jantar', chama: 'Hoje eu não quero cozinhar. Bora comer fora? Cada um paga o seu, viu?', linhas: [
        ['ze', 'Ó o preço desse refrigerante! Lá na bodega é metade. METADE!', 'aponta', 'dois'],
        ['ze', 'Mas é bom ser servido, uma vez na vida. Olha aí: guardanapo de pano.', undefined, 'geral'],
        { escolha: [
          { diz: '"O senhor merece, Seu Zé."', faz: (a) => a.vale('ze', 5), linhas: [['ze', 'Rapaz... faz tempo que ninguém me fala isso. Come aí, antes que eu fique mole.', undefined, 'perto']] },
          { diz: '"Vai levar o guardanapo pra casa?"', faz: (a) => a.vale('ze', 4), linhas: [['ze', 'Fala baixo! ...Já tá no bolso.', undefined, 'perto']] },
        ] },
        ['ze', 'Amanhã às seis eu abro. Mas hoje, hoje eu sou freguês.', undefined, 'dois'],
      ] },
    ],
  },
  tonhao: {
    nome: 'Tonhão', cor: '#a8322a', onde: 'no Liceu, em dia de aula', adora: ['espetinho', 'carne_arroz', 'livro'], gosta: ['salgado', 'pastel', 'achocolatado', 'bolo_choc', 'pizza', 'baiao', 'gibi'], dica: 'trabalha a noite inteira e está sempre com fome; começou a gostar de ler',
    obrigado: 'Pra mim? ...Valeu. Não conta pra ninguém que eu sorri.', alo: ['Fala. Tô no serviço, mas pode falar.', 'Alô. Se for trote, eu descubro onde tu mora.'], empresta: 1000, favor: 'arruma um bico no ferro-velho uma vez por dia, a R$ 15,00',
    saidas: [
      { lugar: 'praia', chama: 'Hoje tô de folga. Bora na praia? Nunca vou.', linhas: [
        ['tonhao', 'Moro nessa cidade desde que nasci e vim aqui três vezes. Essa é a quarta.', undefined, 'geral'],
        ['tonhao', 'De noite, no ferro-velho, dá pra ouvir o mar. Parece alguém arrastando lata.', '=cruza', 'dois'],
        { escolha: [
          { diz: '"Como tá teu pai?"', faz: (a) => a.vale('tonhao', 5), linhas: [['tonhao', 'Voltou a andar. Devagar, de muleta. Ontem ele fez café e trouxe na minha cama. Derramou metade.', '=parado', 'perto'], ['tonhao', 'Foi o melhor café que eu já tomei.', undefined, 'perto']] },
          { diz: '"Aposta uma corrida até o píer?"', faz: (a) => a.vale('tonhao', 4), linhas: [['', 'Você ganhou por pouco. Ele jura que deixou.'], ['tonhao', 'Eu tava de sandália! Não vale!', undefined, 'perto']] },
        ] },
        ['tonhao', 'Tu foi o primeiro que falou comigo sem medo. Eu não esqueço essas coisas.', undefined, 'dois'],
      ] },
      { lugar: 'jantar', chama: 'Recebi hoje. Bora comer? Eu pago o meu, tu paga o teu.', linhas: [
        ['tonhao', 'Vou querer o prato grande. E outro grande.', undefined, 'dois'],
        ['tonhao', 'Engraçado: o garçom me olhou e guardou o vidro de pimenta. Todo mundo acha que eu vou quebrar tudo.', '=cabisbaixo', 'dois'],
        { escolha: [
          { diz: '"Quem te conhece sabe que não."', faz: (a) => a.vale('tonhao', 5), linhas: [['tonhao', 'Tu e a Rita. Já são dois. Dá pra começar uma lista.', '=parado', 'perto']] },
          { diz: '"Pede a pimenta de volta, com jeitinho."', faz: (a) => a.vale('tonhao', 4), linhas: [['tonhao', '"Moço, por gentileza, a pimenta?" ...Ó, ele trouxe! E sorriu!', 'festeja', 'perto']] },
        ] },
        ['tonhao', 'Quando eu me formar, a janta é por minha conta. Com sobremesa.', undefined, 'dois'],
      ] },
    ],
  },
  corisco: {
    nome: 'Corisco', cor: '#1f4f8f', onde: 'na Vila do Morro, do lado da barraca do Catraca', adora: ['cruzadinha', 'castanha', 'livro'], gosta: ['cafe_leite', 'cafe', 'queijo', 'pacoca', 'coco', 'pipa'], dica: 'pensa muito antes de falar; dizem que lê escondido',
    obrigado: 'Ninguém me dá nada sem querer algo de volta. Tu não quer? ...Então obrigado.', alo: ['Fala pouco, que telefone tem ouvido.', 'Sou eu. Pode dizer.'], empresta: 5000, favor: 'despista a polícia: tira uma estrela, uma vez a cada dois dias',
    saidas: [
      { lugar: 'mirante', chama: 'Sobe no mirante da serra. Quero te mostrar uma coisa. Vem só.', linhas: [
        ['corisco', 'Olha pra baixo. Dali tu vê as luzes do Centro. Do lado de cá, tá vendo aquele escuro? É o morro.', 'aponta', 'geral'],
        ['corisco', 'Já pedi poste, já pedi escola, já pedi posto de saúde. Sabe o que mandaram? Viatura.', '=cruza', 'dois'],
        { escolha: [
          { diz: '"E tu queria ser o quê, quando era menino?"', faz: (a) => a.vale('corisco', 5), linhas: [['corisco', 'Professor de geografia. Não ri.', '=parado', 'perto'], ['eu', 'Não tô rindo.', undefined, 'perto']] },
          { diz: '"Dá pra sair dessa vida, Corisco."', faz: (a) => a.vale('corisco', 4), linhas: [['corisco', 'Pra quem tá embaixo, parece fácil. Mas eu penso nisso. Penso todo dia.', '=cabisbaixo', 'perto']] },
          { diz: '(Ficar calado, olhando as luzes)', faz: (a) => a.vale('corisco', 5), linhas: [['', 'Ficaram os dois quietos um tempão. Às vezes, é disso que a pessoa precisa.']] },
        ] },
        ['corisco', 'Isso que tu viu aqui em cima fica aqui em cima. Certo?', undefined, 'dois'],
      ] },
    ],
  },
  catraca: {
    nome: 'Catraca', cor: '#c2281f', onde: 'na barraca dele, na Vila do Morro', adora: ['cafe', 'caldo', 'pacoca'], gosta: ['cafe_leite', 'panela', 'espetinho', 'tiragosto', 'carne', 'linguica', 'refri', 'gibi'], dica: 'bebe café o dia inteiro e gosta de um caldo forte',
    obrigado: 'Êta! Tu sabe agradar um velho rabugento!', alo: ['Barraca. Quem é? Ah. Diz.', 'Fala, menino. Trouxe café?'], empresta: 2000, favor: 'faz 15% de desconto na munição',
    saidas: [
      { lugar: 'lagoa', chama: 'Vou botar uma linha na lagoa. Vem comigo? Só não pode fazer barulho.', linhas: [
        ['catraca', 'Shhh. O peixe escuta.', undefined, 'dois'],
        ['', 'Meia hora de silêncio. Nenhum peixe.'],
        ['catraca', 'Tá vendo? Essa é a melhor parte. Meia hora sem ninguém me pedindo nada.', undefined, 'geral'],
        { escolha: [
          { diz: '"O senhor nunca pega nada, né?"', faz: (a) => a.vale('catraca', 5), linhas: [['catraca', 'Nunca! Nem isca eu boto, pra não atrapalhar.', 'festeja', 'perto']] },
          { diz: '"Por que Catraca?"', faz: (a) => a.vale('catraca', 5), linhas: [['catraca', 'Fui cobrador de ônibus doze anos. Pulavam a minha catraca todo dia. Aprendi a conhecer gente pelas costas.', undefined, 'perto']] },
        ] },
        ['catraca', 'Bora, que esse sol tá descendo. E se perguntarem, a gente pegou um deste tamanho.', 'aponta', 'dois'],
      ] },
    ],
  },
};

/** Quanto vale cada fase da amizade. */
export const FASES: [number, string][] = [[80, 'De casa'], [55, 'Amigo'], [30, 'Colega'], [0, 'Conhecido']];
export const fase = (v: number): string => FASES.find(([n]) => v >= n)![1];
/** Coisas da sacola que servem de presente. */
export const NAO_DA = ['celular', 'credito5', 'credito10', 'credito20', 'cartao', 'chave_mestra', 'vela', 'ficha', 'sabonete', 'dor', 'soro', 'antiacido', 'lenco', 'repelente'];
