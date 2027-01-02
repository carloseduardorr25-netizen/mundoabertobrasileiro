import type { Posto } from '../escola/historia/Cena';
import type { Encontro } from '../escola/historia/namoro';
import { N, abraco, ela, eu, pedido } from '../escola/historia/falas';
import type { Papo } from './jadeRenata';

// A Helena, 26 anos: colega do curso da polícia. Séria, de poucas palavras e humor seco. Entrou porque um dia ligou e ninguém veio.

export const SAIR_DA_HELENA: Posto['roupa'] = { shirt: '#b5563f', stripe: '#f2e6d0', shorts: '#34507a', estampa: 'botoes', cap: null, calca: true, tenis: true, sandal: '#5a3a24' };

export const PAPOS_DA_HELENA: Papo[] = [
  { fala: 'Teu coturno está amarrado errado. Na corrida, isso solta. ...De nada. Helena. Por que tu se inscreveu?', opcoes: [
    { diz: '"Para o povo daqui dormir tranquilo."', volta: 'Dormir. Engraçado tu falar logo isso. Um dia eu te explico.', vale: 9 },
    { diz: '"Ainda estou descobrindo."', volta: 'Resposta honesta. A maioria diz "vocação" e desiste na primeira chuva.', vale: 8 },
    { diz: '"Pela farda. Todo mundo olha."', volta: 'Olha mesmo. Principalmente quando a gente erra.', vale: 2 },
  ] },
  { fala: 'Minha mãe tem uma banca de fruta na feira. Foi assaltada três vezes. Na terceira eu liguei, e fiquei na porta esperando. Ninguém veio. Aí eu pensei: então eu vou.', opcoes: [
    { diz: '"E agora, quando ligarem, quem vem é tu."', volta: 'É. É isso. Eu levei um ano para conseguir dizer com essas palavras.', vale: 9 },
    { diz: '"E a tua mãe, o que achou?"', volta: 'Chorou, brigou comigo e passou a minha farda. Nessa ordem.', vale: 8 },
    { diz: '"Era só fechar a banca."', volta: 'Ela acorda às três da manhã há vinte anos. Vai tu lá dizer isso para ela.', vale: 1 },
  ] },
  { fala: 'Meu avô era vigia de rua. Dava a volta no bairro de bicicleta, a noite toda, apitando. Dois apitos curtos: "está tudo bem, pode dormir". Quando ele morreu, a rua passou uma semana sem dormir direito.', opcoes: [
    { diz: '"E o apito dele, ficou com quem?"', volta: 'Sumiu na mudança. Era de latão, com a boca gasta de um lado só. Eu já procurei em todo canto.', vale: 9 },
    { diz: '"Tu faz a mesma coisa que ele."', volta: '...Espera. Deixa eu olhar para o outro lado um minuto. Poeira.', vale: 9 },
    { diz: '"Apito não para ladrão."', volta: 'Não era para o ladrão. Era para quem estava na cama com medo.', vale: 3 },
  ] },
];

export const ENCONTROS_DA_HELENA: Encontro[] = [
  {
    aonde: 'a volta do vigia, na Praça da Vila Nova', lugar: 'praca', hora: 17 * 60,
    roteiro: {
      titulo: 'Helena · A volta do vigia', gente: [eu(), ela('helena', { roupa: SAIR_DA_HELENA })],
      linhas: [
        ['helena', 'Cheguei vinte minutos antes. Não foi ansiedade, foi reconhecimento do terreno.', '=parado', 'geral'],
        ['eu', 'E o terreno?'],
        ['helena', 'Seguro. Tem um vendedor de pipoca suspeito. Vou ter que investigar de perto.', undefined, 'dois'],
        N('Foram duas pipocas. Ela comeu a dela em silêncio, com a seriedade de quem assina um boletim.'),
        ['helena', 'Meu avô começava a volta aqui. Passava na padaria, na igreja, na rua da minha mãe e voltava. Onze quilômetros. Trinta e quatro anos.', '=parado', 'perto'],
        ['helena', 'Uma vez eu perguntei se ele não tinha medo. Ele disse: "Tenho. Mas apito mais alto."', '=cabisbaixo', 'perto'],
        { escolha: [
          { diz: '"Me mostra o caminho. Eu quero fazer a volta."', faz: (h) => h.vale('helena', 10), linhas: [['helena', 'A pé? São onze quilômetros. ...Tá. Mas eu ando rápido.', '=parado']] },
          { diz: '"E tu, tem medo de quê?"', faz: (h) => h.vale('helena', 9), linhas: [['helena', 'De chegar tarde. Só disso. E de sapo, mas isso não sai daqui.', '=parado']] },
          { diz: '"Onze quilômetros? Eu ia de moto."', faz: (h) => h.vale('helena', 4), linhas: [['helena', 'De moto, ninguém escuta o apito.', '=cruza']] },
        ] },
        pedido('helena', 'Aceito. Aviso logo: eu não sei fazer isso pela metade. E não namoro quem anda do outro lado da lei.', 'Gosto assim, direto. Dupla de serviço e amigo de verdade. É mais raro que namorado.'),
      ],
    },
  },
  {
    aonde: 'o píer, depois de um dia difícil', lugar: 'pier', hora: 17 * 60,
    roteiro: {
      titulo: 'Helena · O minuto parado', gente: [eu(), ela('helena', { roupa: SAIR_DA_HELENA })],
      linhas: [
        ['helena', 'Obrigada por vir. Eu não ia ligar. Liguei três vezes e desliguei.', '=cabisbaixo', 'geral'],
        ['eu', 'O que foi?'],
        ['helena', 'Ontem, na ronda. Um senhor caiu na rua, e eu travei. Eu sabia tudo o que fazer. Tirei dez nessa aula. E fiquei ali, parada. Um minuto inteiro.', '=cabisbaixo', 'perto'],
        N('O mar bateu três vezes no poste antes de alguém falar.'),
        ['helena', 'Ele está bem. A moça da farmácia chegou antes de mim. Antes de MIM. Eu virei a pessoa que não vem.', '=cabisbaixo', 'perto'],
        { escolha: [
          { diz: '"Tu travou um minuto. Depois tu foi."', faz: (h) => (h.vale('helena', 10), h.marca('helena-minuto')), linhas: [['helena', '...Fui. Segurei a mão dele até a ambulância. Ele perguntou o meu nome. Disse que ia rezar por mim.', '=parado']] },
          { diz: '(Sentar do lado dela e esperar)', faz: (h) => (h.vale('helena', 10), h.marca('helena-minuto')), linhas: [N('Vocês ficaram ali até o sol sumir. Ela não pediu desculpa pelo silêncio, e você não cobrou.')] },
          { diz: '"Na próxima tu não pode errar."', faz: (h) => h.vale('helena', 3), linhas: [['helena', 'Eu sei. É exatamente isso que não me deixa dormir.', '=cruza']] },
        ] },
        ['helena', 'Sabe o que o sargento falou? "Quem nunca travou ainda não entendeu o tamanho do trabalho." E me mandou varrer o pátio.', undefined, 'dois'],
        ['eu', 'E tu varreu?'],
        ['helena', 'Duas vezes. Ficou impecável.', '=parado', 'dois'],
        abraco('helena'),
        N('Foi a primeira vez que você ouviu a risada dela. Curta. Parecia que não era usada fazia tempo.'),
      ],
    },
  },
  {
    aonde: 'o mirante: chegou uma carta da capital', lugar: 'mirante', hora: 17.5 * 60,
    roteiro: {
      titulo: 'Helena · Dois apitos', gente: [eu(), ela('helena', { roupa: SAIR_DA_HELENA })],
      linhas: (h) => [
        ['helena', 'Me chamaram para trabalhar na capital. Sala com ar-condicionado. Mesa com o meu nome.', '=parado', 'geral'],
        ['helena', 'Eu li a carta na banca da minha mãe. Ela não disse nada. Só embrulhou uma manga e me deu, igual quando eu ia para a escola.', '=cabisbaixo', 'perto'],
        ['eu', 'E o que tu quer?'],
        ['helena', 'Ninguém tinha me perguntado ainda.', undefined, 'perto'],
        { escolha: [
          { diz: '"Vai, se for o teu sonho. Eu te visito."', faz: (q) => q.vale('helena', 12), linhas: [['helena', 'Tu me deixaria ir. ...Era isso que eu precisava saber para poder ficar.', '=parado']] },
          { diz: '"O que o teu avô faria?"', faz: (q) => q.vale('helena', 12), linhas: [['helena', 'Ele? Pegava a bicicleta. Nem abria a carta.', '=parado']] },
          { diz: '"Fica. Eu preciso de ti aqui."', faz: (q) => q.vale('helena', 8), linhas: [['helena', 'Eu também preciso. Mas quero ficar porque eu escolhi, não porque tu pediu. E eu escolhi.', '=parado']] },
        ] },
        ['helena', 'Já respondi. Agradeci com muita educação. E pedi outra coisa no lugar: a ronda da noite na Vila Nova. De bicicleta.', undefined, 'dois'],
        ...(h.tem('helena-minuto') ? [['helena', 'Sabe o senhor que caiu? Mora na primeira rua da volta. Diz que vai deixar a luz da varanda acesa para mim.', undefined, 'perto'] as [string, string, undefined, 'perto']] : []),
        N('Lá embaixo, as luzes do bairro foram acendendo uma por uma.'),
        ['helena', 'Escuta.', '=parado', 'dois'],
        N('Ela pôs dois dedos na boca e assobiou. Dois apitos curtos. Longe, um cachorro respondeu.'),
        ['helena', '"Está tudo bem. Pode dormir." ...Agora tu sabe o que quer dizer.', undefined, 'perto'],
        abraco('helena'),
      ],
    },
  },
];

export const HELENA = {
  onde: 'no Campo de Treinamento da Polícia, das 7h às 18h, para quem se inscreveu no concurso',
  juntinhos: [['Cinco minutos. Estou marcando no relógio. ...O relógio parou. Que pena.', 'Ela encostou a cabeça no seu ombro. O relógio estava funcionando.'], ['Ajeita a gola. Assim. Agora não se mexe.', 'Ela ajeitou a sua gola por muito mais tempo do que precisava.']] as [string, string][],
  desconfia: 'Vou perguntar como se pergunta no balcão: com calma e uma vez só. O que existe entre você e {o}?',
  flagra: { chega: 'Boa tarde. Alguém pode me explicar a ocorrência?', briga: 'Eu não grito. Eu anoto. E isso aqui vai dar três páginas.', fica: 'Fico. Com uma advertência. Tu sabe melhor do que ninguém quantas a gente tem.', sai: 'Caso encerrado. Obrigada pela sinceridade, mesmo atrasada.' },
  termino: 'Entendido. ...Eu vou varrer o pátio um pouco. Ajuda.',
  desculpa: { fala: 'Estou ouvindo. Sem enrolar: o que foi, por que foi e o que muda.', volta: 'Registrado. Recomeça de recruta, sem regalia.' },
  bolo: 'Esperei uma hora no local combinado. Cheguei a achar que tinha acontecido alguma coisa contigo. Não faz isso com quem é da polícia.',
  agrados: [
    { nome: 'Um bloquinho de anotação', preco: 200, vale: 7, fala: 'Com espiral em cima! Dá para escrever em pé. Tu presta atenção nas coisas.' },
    { nome: 'Um saco de manga', preco: 300, vale: 6, fala: 'Da banca da minha mãe? Ela te deu desconto? Ela NUNCA dá desconto.' },
    { nome: 'Um bicho de pelúcia', preco: 1200, vale: 2, fala: 'É... um urso. Obrigada. Vou botar ele de sentinela na estante.' },
  ],
  presente: { nome: 'Um apito de latão, gasto de um lado só', preco: 1700, vale: 13, fala: 'Onde tu... Espera. A boca gasta do lado esquerdo. É o DELE. É o dele. Não fala nada agora. Só fica aqui.' },
  /** O que ela diz quando descobre que quem joga anda no crime. */
  crime: 'Li o boletim três vezes, achando que era outra pessoa com o teu nome. Eu te avisei no primeiro dia. Acabou. Não me procura enquanto isso não estiver limpo.',
  suja: 'Enquanto o teu nome estiver naquele papel, a gente não tem conversa. Limpa a tua ficha, presta o concurso de novo e me olha no olho.',
  perdeu: 'Soube da tua farda. Não vou passar a mão na tua cabeça. Mas sete dias passam. Eu guardo o teu lugar na fila.',
};
