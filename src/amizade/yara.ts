import type { Posto } from '../escola/historia/Cena';
import type { Encontro } from '../escola/historia/namoro';
import { N, abraco, ela, eu, pedido } from '../escola/historia/falas';
import type { Papo } from './jadeRenata';

// A Yara, 24 anos: organiza o racha da Rua dos Silos. Corajosa, de palavra, e confere tudo que dizem a ela.

export const SAIR_DA_YARA: Posto['roupa'] = { shirt: '#c23a5a', stripe: '#f4f1e8', shorts: '#2f4f86', estampa: 'lisa', calca: true, tenis: true, sandal: '#1d1d1d' };
const OFICINA: Posto['roupa'] = { shirt: '#4a6a8a', stripe: '#e0443a', shorts: '#2b3a52', estampa: 'lisa', calca: true, tenis: true, sandal: '#1d1d1d' };

/** O que ela diz quando descobre a mentira, conforme o assunto. */
export const COBRA: Record<string, string> = {
  carteira: 'Lembra que tu disse que corre desde os dez anos? Perguntei na rua inteira. Ninguém nunca te viu num volante. Por que tu mentiu para mim?',
  pai: 'Tu me disse que conheceu o meu pai. Meu pai não atende ninguém há seis anos. Eu fui perguntar para ele assim mesmo. Adivinha.',
  medo: 'Tu falou que nunca teve medo de nada. O Tiquinho me contou que te viu tremer na largada. Medo eu respeito. Mentira, não.',
  outra: 'Lembra do "é só amigo"? Eu sou organizadora, meu bem: eu confiro a lista. E o teu nome está em duas.',
};

export const PAPOS_DA_YARA: Papo[] = [
  { fala: 'Carinha nova na minha rua. Antes de correr, uma pergunta só, e eu confiro a resposta: tu já correu alguma vez?', opcoes: [
    { diz: '"Nunca. Vim aprender."', volta: 'Olha só. Todo mundo que chega aqui já nasceu campeão. Tu é a primeira pessoa honesta do mês.', vale: 9 },
    { diz: '"Já tomei muita poeira. Serve?"', volta: 'Serve! Quem já tomou poeira sabe onde pisa.', vale: 7 },
    { diz: '"Desde os dez anos. Ganhei todas."', volta: 'Todas, é? ...Tá bom. Vou anotar aqui no caderno.', vale: 2, mente: 'carteira' },
  ] },
  { fala: 'Sabe por que é nesta rua? Porque aqui não mora ninguém, não passa criança e dá para ver a esquina. Meu irmão Davi corria na avenida, de dia. Ele anda até hoje de bengala.', opcoes: [
    { diz: '"Por isso as tuas regras."', volta: 'Por isso cada uma delas. Quem acha exagero, corre em outro lugar.', vale: 9 },
    { diz: '"E ele vem aqui ver?"', volta: 'Nunca veio. Diz que barulho de motor dói no joelho. Eu acho que dói em outro canto.', vale: 8 },
    { diz: '"Eu não tenho medo de nada, não."', volta: 'Nada? Nem um pouquinho? ...Hum. Interessante.', vale: 2, mente: 'medo' },
  ] },
  { fala: 'Meu pai consertava caminhão na Rua da Oficina. Tinha um azul, de 1962, que era o nosso. Vendeu para pagar o hospital do Davi. Até hoje eu procuro esse caminhão nas estradas.', opcoes: [
    { diz: '"Como ele é? Eu ajudo a procurar."', volta: 'Azul-claro, com uma estrela pintada na porta. Fui eu que pintei. Com cinco pontas e meia.', vale: 9 },
    { diz: '"Tu entende de motor por causa dele?"', volta: 'Eu troquei a minha primeira correia com sete anos. Ele só segurava a lanterna.', vale: 8 },
    { diz: '"Conheci teu pai! Gente boa demais."', volta: 'Conheceu? Meu pai? ...Que coincidência. Vou contar para ele.', vale: 3, mente: 'pai' },
  ] },
];

export const ENCONTROS_DA_YARA: Encontro[] = [
  {
    aonde: 'a oficina que foi do pai dela', lugar: 'oficina', hora: 16 * 60,
    roteiro: {
      titulo: 'Yara · A chave número treze', gente: [eu(), ela('yara', { roupa: OFICINA })],
      linhas: [
        ['yara', 'Chegou na hora. Ponto para ti. Esta oficina era do meu pai. Faz seis anos que é outra pessoa que levanta essa porta.', '=parado', 'geral'],
        ['yara', 'Hoje tu vai trocar uma roda. E não vale dizer que sabe se não sabe.', undefined, 'dois'],
        N('Você trocou a roda. Na segunda tentativa. Na primeira, ela deixou você descobrir o erro.'),
        ['yara', 'Meu pai tem uma caixa com vinte chaves. Falta a treze. Eu perdi, com oito anos. E disse que foi o vizinho.', '=cabisbaixo', 'perto'],
        ['yara', 'O vizinho parou de falar com ele. Por minha causa. Só contei a verdade dez anos depois. Foi a última mentira que eu contei na vida.', '=parado', 'perto'],
        { escolha: [
          { diz: '"E teu pai, disse o quê?"', faz: (h) => h.vale('yara', 9), linhas: [['yara', 'Que já sabia. Desde o primeiro dia. Estava só esperando eu ficar do tamanho da verdade.', '=parado']] },
          { diz: '"Eu também já menti e me arrependi."', faz: (h) => h.vale('yara', 9), linhas: [['yara', 'Está vendo? Falar isso custou mais que trocar a roda. E tu falou.', '=parado']] },
          { diz: '"Era só uma chave."', faz: (h) => h.vale('yara', 4), linhas: [['yara', 'Nunca é só uma chave.', '=cruza']] },
        ] },
        pedido('yara', 'Quero. Com uma condição só, e tu já sabe qual é. Verdade. Até a feia.', 'Melhor assim, dito na cara. Amigo que fala a verdade eu conto nesta mão. E sobra dedo.'),
      ],
    },
  },
  {
    aonde: 'a Rua dos Silos de dia, sem carro nenhum', lugar: 'silos', hora: 16.5 * 60,
    roteiro: {
      titulo: 'Yara · A rua vazia', gente: [eu(), ela('yara', { roupa: SAIR_DA_YARA })],
      linhas: [
        ['yara', 'Engraçada, né? De dia ela é só uma rua. Nem parece que treme.', undefined, 'geral'],
        ['yara', 'Foi ali que eu baixei o lenço pela primeira vez. Tinha quatro carros e eu. Hoje tem noite com trinta pessoas.', undefined, 'dois'],
        ['eu', 'E tu, por que nunca corre?'],
        ['yara', '...Ninguém me pergunta isso. Todo mundo acha que é por causa da organização.', '=cabisbaixo', 'perto'],
        ['yara', 'No dia do Davi, quem estava no outro carro era eu. Dezoito anos, carteira nova. Ele quis me acompanhar. Eu não freei, e ele não quis ficar para trás.', '=cabisbaixo', 'perto'],
        { escolha: [
          { diz: '(Segurar a mão dela, sem dizer nada)', faz: (h) => h.vale('yara', 10), linhas: [N('Ela ficou olhando para o fim da rua. Não soltou a sua mão.')] },
          { diz: '"E tu já falou disso com ele?"', faz: (h) => (h.vale('yara', 9), h.marca('yara-davi')), linhas: [['yara', 'Falo por cima. "Oi, e o joelho?" ...Tá. Este domingo eu levo bolo e falo por dentro.', '=parado']] },
          { diz: '"Não foi culpa tua."', faz: (h) => h.vale('yara', 4), linhas: [['yara', 'Foi um pouco. Não me tira a verdade para me dar consolo. Mas obrigada por querer.', '=parado']] },
        ] },
        ['yara', 'Sabe o que eu queria? Um lugar de verdade. Com mureta, capacete, ambulância na porta. Sem sirene atrás da gente.', undefined, 'dois'],
        { escolha: [
          { diz: '"Então pede. Com papel e assinatura."', faz: (h) => (h.vale('yara', 10), h.marca('yara-pista')), linhas: [['yara', 'Pedir? Para a prefeitura? ...Tu é doido. Me empresta uma caneta.', 'festeja']] },
          { diz: '"O que tu precisar, eu ajudo."', faz: (h) => (h.vale('yara', 9), h.marca('yara-pista')), linhas: [['yara', 'Cuidado. Eu anoto as coisas que me prometem.', '=parado']] },
        ] },
        abraco('yara'),
        N('Vocês atravessaram a rua inteira a pé. Trezentos metros. Levou uma hora.'),
      ],
    },
  },
  {
    aonde: 'o mirante da serra: ela tem um papel para mostrar', lugar: 'mirante', hora: 17.5 * 60,
    roteiro: {
      titulo: 'Yara · O papel carimbado', gente: [eu(), ela('yara', { roupa: SAIR_DA_YARA })],
      linhas: (h) => [
        ['yara', 'Lê. Lê em voz alta, que eu já li doze vezes e ainda acho que é mentira.', 'festeja', 'geral'],
        N('"A Prefeitura cede o pátio dos silos, um domingo por mês, para provas de arrancada com mureta, capacete e ambulância."'),
        ['eu', 'Um domingo por mês!'],
        ['yara', 'Onze idas ao balcão. Na oitava, a moça já me oferecia café. Na última, fui com trinta assinaturas. A primeira era a tua.', '=parado', 'dois'],
        ...(h.tem('yara-davi') ? [['yara', 'E a segunda é do Davi. Ele vem. Vai dar a largada sentado numa cadeira de praia, com o MEU lenço.', undefined, 'perto'] as [string, string, undefined, 'perto']] : []),
        ['yara', 'E tem mais. Sabe aquele caminhão azul? Apareceu. Estava num sítio, virado em galinheiro. A estrela ainda está na porta.', '=cabisbaixo', 'perto'],
        { escolha: [
          { diz: '"Vamos buscar. Com galinha e tudo."', faz: (q) => (q.vale('yara', 12), q.marca('yara-caminhao')), linhas: [['yara', 'Com galinha e tudo! Meu pai vai voltar a sujar a mão de graxa, nem que seja para reclamar do cheiro.', 'festeja']] },
          { diz: '"Tenho orgulho de ti. De verdade."', faz: (q) => q.vale('yara', 12), linhas: [['yara', '"De verdade." Tu sabe que essa palavra, comigo, vale dobrado.', '=parado']] },
          { diz: '"E o racha de noite, acabou?"', faz: (q) => q.vale('yara', 6), linhas: [['yara', 'Ainda não. Uma coisa de cada vez. Mas agora eu boto gente olhando em cada esquina. Ninguém mais sai dali preso nem machucado.', '=parado']] },
        ] },
        ['yara', 'Toma. Fica contigo.', '=parado', 'dois'],
        N('Era uma chave de boca. Número treze.'),
        ['yara', 'O vizinho achou no telhado. Guardou esse tempo todo. Disse que estava esperando eu perguntar.', undefined, 'perto'],
        abraco('yara'),
      ],
    },
  },
];

export const YARA = {
  onde: 'na Rua dos Silos, no Distrito Industrial, nas noites de racha (menos quarta e domingo), das 20h às 3h',
  juntinhos: [['Senta aqui no capô. Cinco minutos, que depois eu tenho uma corrida para largar.', 'Vocês dividiram um refrigerante olhando os faróis passarem.'], ['Me diz uma verdade. Pode ser pequena.', 'Você disse. Ela guardou no bolso, junto com o lenço.'], ['Segura o meu caderno. Ninguém segura o meu caderno, viu?', 'Você segurou com as duas mãos. Ela encostou a testa na sua.']] as [string, string][],
  desconfia: 'Olha para mim. Eu vou perguntar uma vez, e eu SEMPRE confiro: tu tem alguma coisa com {o}?',
  flagra: { chega: 'Eu conferi a lista. E o teu nome aparece duas vezes.', briga: 'Eu aguento perder. Não aguento é ser enganada!', fica: 'Eu fico porque tu falou a verdade na frente das duas. É a última volta que eu te dou.', sai: 'Corrida encerrada. Devolve o meu lenço.' },
  termino: 'Obrigada por falar na cara. Dói, mas dói limpo.',
  desculpa: { fala: 'Pode falar. Mas só a verdade, que o resto eu já sei.', volta: 'Tá. Volta para a largada, atrás de todo mundo. Confiança aqui se ganha corrida por corrida.' },
  bolo: 'Tu me deu a tua palavra. Eu fiquei lá, com a tua palavra na mão, igual uma boba.',
  agrados: [
    { nome: 'Um pote de graxa boa', preco: 400, vale: 7, fala: 'Graxa de rolamento! Da azul! Tu é a primeira pessoa que acerta sem eu falar.' },
    { nome: 'Um milho assado', preco: 150, vale: 5, fala: 'Com manteiga? Dá cá. Não me olha comendo.' },
    { nome: 'Um perfume de shopping', preco: 1800, vale: 1, fala: 'Cheiroso. ...Eu passo o dia com cheiro de gasolina, e gosto. Dá para a tua tia.' },
  ],
  presente: { nome: 'Um caminhãozinho azul, com uma estrela na porta', preco: 1600, vale: 13, fala: 'Cinco pontas... e meia. Tu LEMBROU da meia. Não olha para mim agora, não.' },
};
