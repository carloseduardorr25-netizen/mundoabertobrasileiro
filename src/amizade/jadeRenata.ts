import type { Gente } from '../escola/elenco';
import type { Folha } from '../escola/aulas';
import type { Posto } from '../escola/historia/Cena';
import type { Encontro } from '../escola/historia/namoro';
import { N, abraco, ela, eu, pedido } from '../escola/historia/falas';
import { ENCONTROS_DA_YARA, PAPOS_DA_YARA, SAIR_DA_YARA, YARA } from './yara';
import { ENCONTROS_DA_HELENA, HELENA, PAPOS_DA_HELENA, SAIR_DA_HELENA } from './helena';
import { GIZ, escreve, seta } from '../escola/lousa';

/** As que não são da escola: Jade serve as mesas na Caju de Ouro; Renata treina na Ferro Bruto; Yara organiza o racha; Helena faz o curso da polícia. */
export type Rua = 'jade' | 'renata' | 'yara' | 'helena';
export const DA_RUA: Rua[] = ['jade', 'renata', 'yara', 'helena'];

export const GENTE_DA_RUA: Gente[] = [
  { id: 'helena', nome: 'Helena', jeito: 'moça', turma: 0, look: { skin: '#7a4a2e', hair: '#17110e', mulher: true, semBone: true, solto: false, cabelo: 'rabo', corpo: 'normal', rosto: 4, belly: false }, roupa: { shirt: '#f2f2ee', stripe: '#1d2b4a', shorts: '#232a38', cap: null, estampa: 'lisa', numero: 'RECRUTA', sandal: '#141414', calca: true, tenis: true } },
  { id: 'jade', nome: 'Jade', jeito: 'moça', turma: 0, look: { skin: '#b07a52', hair: '#4a2614', solto: true, cabelo: 'ondulado', corpo: 'normal', rosto: 1, belly: false }, roupa: { shirt: '#f2c12e', stripe: '#2f8f5a', shorts: '#2f8f5a', estampa: 'avental', sandal: '#8a5a34' } },
  { id: 'renata', nome: 'Renata', jeito: 'moça', turma: 0, look: { skin: '#8a5a3b', hair: '#14100d', solto: false, cabelo: 'rabo', corpo: 'forte', rosto: 3, belly: false }, roupa: { shirt: '#d8402f', stripe: '#1d1d1f', shorts: '#1d1d1f', estampa: 'regata', tenis: true, sandal: '#f4f4f0' } },
  { id: 'rogerio', nome: 'Rogério', jeito: 'rapaz', turma: 0, look: { skin: '#8a5a3b', hair: '#14100d', corte: 'raspado', barba: 'cheia', rosto: 2, belly: false }, roupa: { shirt: '#3f6f8a', stripe: '#e8e2d2', shorts: '#4a4a44', estampa: 'faixa', calca: true, tenis: true, sandal: '#2a2a2a' } },
];
export const ONDE: Record<Rua, string> = { jade: 'na barraca Caju de Ouro, na Praia do Sol, das 8h às 23h', renata: 'na Academia Ferro Bruto, das 6h às 11h e das 16h às 21h', yara: YARA.onde, helena: HELENA.onde };
const SAIR: Record<Rua, Posto['roupa']> = {
  yara: SAIR_DA_YARA,
  helena: SAIR_DA_HELENA,
  jade: { shirt: '#2f9aa0', stripe: '#f4efe2', shorts: '#2f9aa0', saia: true, estampa: 'flores', sandal: '#8a5a34' },
  renata: { shirt: '#f4f1e8', stripe: '#d8402f', shorts: '#3b5d8a', estampa: 'faixa', saia: false, tenis: true, sandal: '#f4f4f0' },
};
export const SAIR_DA_RUA = SAIR;
const CORRIDA: Posto['roupa'] = { shirt: '#d8402f', stripe: '#f4f1e8', shorts: '#1d1d1f', estampa: 'time', numero: '41', tenis: true, sandal: '#f2c12e' };

export interface Papo {
  fala: string;
  opcoes: { diz: string; volta: string; vale: number; /** É mentira: ela vai descobrir (chave de COBRA). */ mente?: string }[];
}
/** As três primeiras conversas: uma por dia. */
export const PAPOS: Record<Rua, Papo[]> = {
  yara: PAPOS_DA_YARA,
  helena: PAPOS_DA_HELENA,
  jade: [
    { fala: 'Tu sabe quantos passos tem daqui até a cozinha? Trinta e dois. Hoje eu já andei até outra cidade e nem saí do lugar.', opcoes: [
      { diz: '"E se fosse pra andar de verdade, tu ia pra onde?"', volta: 'Ih, essa pergunta tem lista. Primeiro Jericoacoara. Depois, o resto do mundo, em ordem.', vale: 8 },
      { diz: '"Senta um pouco, que eu sirvo a mesa."', volta: 'Tu? Com essa bandeja torta? Olha, eu pago para ver!', vale: 7 },
      { diz: '"Me vê um peixe."', volta: 'Sai um peixe! ...Poxa, achei que tu ia perguntar para onde.', vale: 2 },
    ] },
    { fala: 'Está vendo aquele caju de barro, no balcão? É o meu cofre. Toda gorjeta vai para ele. Quando encher, eu quebro e vou.', opcoes: [
      { diz: '"E quanto falta?"', volta: 'Falta a metade de cima. E a coragem, que não cabe em cofre.', vale: 7 },
      { diz: '"Nunca deu vontade de gastar?"', volta: 'Já quebrei um, para o remédio da minha mãe. Não me arrependo. Este é o segundo.', vale: 7 },
      { diz: '"Viajar para quê? Aqui já tem mar."', volta: 'Tem. Mas é sempre o mesmo lado dele.', vale: 3 },
    ] },
    { fala: 'Uma turista me mandou um cartão-postal. Olha a neve! Ela escreveu: "tu ias gostar". Como é que ela sabe?', opcoes: [
      { diz: '"Porque tu pergunta de tudo para todo mundo."', volta: 'Pergunto mesmo! O que se come lá, se chove, se tem cachorro na rua... É assim que eu viajo, por enquanto.', vale: 8 },
      { diz: '"Um dia tu manda um para mim?"', volta: 'Mando. Mas aí tu vai ter que me dar o endereço... e o telefone, né?', vale: 8 },
      { diz: '"Deve ser frio demais."', volta: 'Para quem passa o dia do lado da chapa? Deve ser é uma maravilha!', vale: 4 },
    ] },
  ],
  renata: [
    { fala: 'Tu segura esse peso igual quem carrega compra do mercado. Não ri, que é sério! ...Tá, pode rir.', opcoes: [
      { diz: '"Então me ensina."', volta: 'Ombro para trás, pé no chão, respira. Viu? Já cresceu dois centímetros de moral.', vale: 8 },
      { diz: '"E tu, aguenta quanto?"', volta: 'Mais que tu. Hoje. Amanhã a gente confere de novo.', vale: 7 },
      { diz: '"Cada um tem o seu jeito."', volta: 'Cada um tem a sua dor nas costas, isso sim.', vale: 3 },
    ] },
    { fala: 'Sabe o que é perder por dois segundos? Ano passado, na Corrida da Serra, eu vi a fita. Na cintura de outra.', opcoes: [
      { diz: '"E o que tu fez depois?"', volta: 'Chorei no banheiro e treinei no dia seguinte. Nessa ordem.', vale: 8 },
      { diz: '"Este ano é teu."', volta: 'Não me dá sorte, me dá água! ...Mas valeu.', vale: 7 },
      { diz: '"Dois segundos não é nada."', volta: 'É o tempo certinho de falar "não é nada". Pois é.', vale: 4 },
    ] },
    { fala: 'Eu entrego encomenda de bicicleta o dia todo e ainda venho para cá. O Mestre diz que eu não sei descansar. Tu sabe?', opcoes: [
      { diz: '"Sei. Posso te ensinar."', volta: 'Aula de descansar? Nunca me desafiaram nisso. Topo!', vale: 8 },
      { diz: '"Só quando o corpo manda."', volta: 'O meu manda. Eu é que finjo que a ligação caiu.', vale: 6 },
      { diz: '"Descansar é perder tempo."', volta: 'Ih, achei alguém pior que eu. Nós dois juntos não vamos prestar.', vale: 4 },
    ] },
  ],
};

export const ENCONTROS_DA_RUA: Record<Rua, Encontro[]> = {
  yara: ENCONTROS_DA_YARA,
  helena: ENCONTROS_DA_HELENA,
  jade: [
    {
      aonde: 'pisar na areia, depois do expediente', lugar: 'praia', hora: 17 * 60,
      roteiro: {
        titulo: 'Jade · O mapa de guardanapo', gente: [eu(), ela('jade', { roupa: SAIR.jade })],
        linhas: [
          ['jade', 'Eu trabalho de frente para este mar seis dias por semana. E nunca tinha parado aqui.', '=parado', 'geral'],
          ['eu', 'Nunca?'],
          ['jade', 'A areia é da freguesia. Hoje a freguesa sou eu.'],
          N('Ela tirou do bolso um guardanapo dobrado em oito. Era um mapa.'),
          ['jade', 'Fiz com a caneta das comandas. Cada bolinha é a cidade de um freguês. Tem quarenta e uma. Esta aqui, sem nome, sou eu.', undefined, 'perto'],
          ['jade', 'Minha avó também ia viajar. Juntou a vida inteira numa lata de biscoito. Quando foi abrir, o dinheiro já tinha mudado de nome e não valia mais nada.', '=cabisbaixo', 'perto'],
          { escolha: [
            { diz: '"Então não deixa o teu cofre esperar tanto."', faz: (h) => h.vale('jade', 9), linhas: [['jade', 'Está vendo? Por isso eu troquei a lata pelo caju. Barro, a gente quebra.', '=parado']] },
            { diz: '"Põe a minha rua nesse mapa."', faz: (h) => h.vale('jade', 8), linhas: [N('Ela desenhou uma bolinha do lado da dela. Tão perto que as duas se encostaram.')] },
            { diz: '"Tu já conhece gente de todo lugar. Para que ir?"', faz: (h) => h.vale('jade', 5), linhas: [['jade', 'Porque eles contam e vão embora. Uma vez na vida, eu queria ser quem conta.', '=parado']] },
          ] },
          pedido('jade', 'Quero. Mas eu aviso: eu namoro de mala pronta. A mala é emprestada. Mas está pronta.', 'Tá bom. Amigo também vai à rodoviária dar tchau, viu? Já está combinado.'),
        ],
      },
    },
    {
      aonde: 'ver os aviões passarem, no mirante da serra', lugar: 'mirante', hora: 17.5 * 60,
      roteiro: {
        titulo: 'Jade · As luzinhas', gente: [eu(), ela('jade', { roupa: SAIR.jade })],
        linhas: [
          ['jade', 'Olha lá! Todo fim de tarde passa um. Lá da barraca, eu sirvo peixe olhando para ele.', undefined, 'geral'],
          ['jade', 'Tem gente que conhece passarinho pelo canto. Eu conheço avião pelo barulho. Este vai para longe.', undefined, 'dois'],
          ['eu', 'E tu já entrou em um?'],
          ['jade', 'Eu? Nem em escada rolante!', undefined, 'perto'],
          ['jade', 'Vou te contar uma coisa que ninguém sabe na barraca: o caju já encheu. Faz tempo. E eu não quebrei.', '=cabisbaixo', 'perto'],
          { escolha: [
            { diz: '"Do que é que tu tem medo?"', faz: (h) => h.vale('jade', 9), linhas: [['jade', 'De chegar lá e ser só uma garçonete em outro lugar. Aqui, pelo menos, eu sou a Jade.', '=parado']] },
            { diz: '"É por causa da tua mãe?"', faz: (h) => h.vale('jade', 8), linhas: [['jade', 'Minha irmã já disse que cuida dela. Todo mundo já deixou. Só falta eu deixar.', '=parado']] },
            { diz: '"Quebra hoje mesmo!"', faz: (h) => h.vale('jade', 5), linhas: [['jade', 'Calma, doido! Deixa eu ter medo direito primeiro.', '=parado']] },
          ] },
          ['jade', 'Minha mãe diz que quem olha muito para o céu acaba tropeçando. Tropecei em ti.', undefined, 'dois'],
          { escolha: [
            { diz: '"Quando tu quebrar o caju, eu quero ouvir o barulho."', faz: (h) => (h.vale('jade', 9), h.marca('jade-caju')), linhas: [['jade', 'Vai ouvir. Tu vai segurar a toalha, para não perder nenhuma moeda.']] },
            { diz: '"Não tem pressa. Avião passa todo dia."', faz: (h) => h.vale('jade', 9), linhas: [['jade', 'Passa, né? ...Ninguém nunca me disse isso. É sempre "vai logo" ou "fica aqui".']] },
          ] },
          abraco('jade'),
          N('Passou mais um avião. Pela primeira vez, ela não olhou.'),
        ],
      },
    },
    {
      aonde: 'o Terminal de ônibus: ela disse para não se atrasar', lugar: 'terminal', hora: 16 * 60,
      roteiro: {
        titulo: 'Jade · A passagem', gente: [eu(), ela('jade', { roupa: SAIR.jade })],
        linhas: (h) => [
          ['jade', 'Quebrei! O caju! Ontem, dez da noite, com a panela da Dona Zenaide!', 'festeja', 'dois'],
          ...(h.tem('jade-caju') ? [N('Ela pôs uma coisa na sua mão: o cabinho do caju, com uma folha pintada. "Este pedaço é teu."')] : []),
          ['jade', 'Jericoacoara. Dois dias, que foi o que a Dona Zenaide me deu. Ela chorou em cima do peixe. Nem precisou de sal.', '=parado', 'perto'],
          ['jade', h.rua?.ajudou ? 'E olha aqui: esta é a passagem de ida. E esta é a de volta. A de volta eu comprei com as tuas gorjetas.' : 'Esta é a passagem de ida. A de volta eu compro lá. ...Eu volto, viu?', undefined, 'perto'],
          { escolha: [
            { diz: '"Vai. E me traz um cartão-postal."', faz: (q) => (q.vale('jade', 12), q.marca('jade-postal')), linhas: [['jade', 'Trago. E entrego na tua mão, que correio demora.']] },
            { diz: '"Na próxima, a gente vai junto."', faz: (q) => (q.vale('jade', 12), q.marca('jade-junto')), linhas: [['jade', 'Então começa a juntar! Eu te empresto o caju. ...O que sobrou dele.']] },
            { diz: '"E se tu não voltar?"', faz: (q) => q.vale('jade', 2), linhas: [['jade', 'Passei a vida com medo de ir. Não põe em mim o medo de voltar.', '=cabisbaixo']] },
          ] },
          abraco('jade'),
          N('O ônibus buzinou duas vezes. Na terceira ela subiu, rindo, e escolheu a janela.'),
        ],
      },
    },
  ],
  renata: [
    {
      aonde: 'uma volta no campinho: quem perder paga o açaí', lugar: 'campinho', hora: 16.5 * 60,
      roteiro: {
        titulo: 'Renata · O último pastel', gente: [eu(), ela('renata', { roupa: SAIR.renata })],
        linhas: [
          ['renata', 'Uma volta no campo. Quem perder paga o açaí. Três, dois... JÁ!', '=parado', 'geral'],
          N('Ela ganhou. Depois quis de novo. E ganhou de novo.'),
          ['renata', 'Tu corre pesado. Parece que está fugindo de cachorro.', 'festeja', 'dois'],
          ['eu', 'E tu, está fugindo do quê?'],
          ['renata', '...Boa pergunta. Ninguém me pergunta nada quando eu ganho.', '=parado', 'perto'],
          ['renata', 'Eu tenho quatro irmãos. Para comer o último pastel, tinha que chegar primeiro. Para falar, também. Aprendi a ganhar antes de aprender a ler.', undefined, 'perto'],
          { escolha: [
            { diz: '"E quando ninguém está correndo contra ti?"', faz: (h) => h.vale('renata', 9), linhas: [['renata', 'Aí eu corro contra ontem. ...Nossa. Falando assim, parece cansativo.']] },
            { diz: '"O último pastel hoje é teu. Sem corrida."', faz: (h) => h.vale('renata', 9), linhas: [N('Ela olhou para o pastel como quem olha para uma medalha.'), ['renata', 'Metade. Toma. Antes que eu mude de ideia.']] },
            { diz: '"Revanche!"', faz: (h) => h.vale('renata', 7), linhas: [['renata', 'AGORA sim! Tu vai perder, mas vai perder bonito.', 'festeja']] },
          ] },
          pedido('renata', 'Quero. Ganhei! ...Ganhei o quê? Não sei. Mas ganhei.', 'Empate, então. Eu odeio empate. Mas contigo eu aceito.'),
        ],
      },
    },
    {
      aonde: 'a cachoeira da serra, sem cronômetro', lugar: 'cachoeira', hora: 15 * 60,
      roteiro: {
        titulo: 'Renata · Devagar', gente: [eu(), ela('renata', { roupa: SAIR.renata })],
        linhas: [
          ['renata', 'Deixei o relógio em casa. De propósito. O braço está leve e esquisito.', '=parado', 'geral'],
          ['renata', 'A Corrida da Serra está chegando. Meu nome já está na lista. Do lado do nome da Sandra.', undefined, 'dois'],
          ['eu', 'A dos dois segundos?'],
          ['renata', 'Essa. E ela é gente boa. Isso me dá uma raiva!', '=cruza', 'perto'],
          { escolha: [
            { diz: '"E se tu perder de novo?"', faz: (h) => h.vale('renata', 9), linhas: [['renata', 'Todo mundo só fala "vai ganhar". ...Se eu perder, eu queria que alguém não mudasse de cara.', '=cabisbaixo']] },
            { diz: '(Ficar do lado dela, ouvindo a água)', faz: (h) => h.vale('renata', 9), linhas: [N('A água caía e não ganhava de ninguém. Ela encostou o ombro no seu.')] },
            { diz: '"Então bora treinar a subida."', faz: (h) => h.vale('renata', 6), linhas: [['renata', 'Hoje não. Olha só: EU falei "hoje não". Anota a data!', '=parado']] },
          ] },
          ['renata', 'Meu irmão mais velho corria. Era o melhor da serra, até machucar o joelho. Ele nunca mais foi ver uma corrida. Nem a minha.', '=parado', 'perto'],
          { escolha: [
            { diz: '"Tu já chamou ele?"', faz: (h) => (h.vale('renata', 9), h.marca('renata-irmao')), linhas: [['renata', 'Já. Correndo, da porta, sem esperar a resposta. ...Tá. Hoje eu sento e pergunto.']] },
            { diz: '"Eu vou. E vou gritar bem alto."', faz: (h) => (h.vale('renata', 9), h.marca('renata-grito')), linhas: [['renata', 'Grita o nome inteiro: Renata Maria. Se rir, eu te empurro no poço.']] },
          ] },
          abraco('renata'),
          N('Ela ficou vinte minutos parada. É o recorde dela.'),
        ],
      },
    },
    {
      aonde: 'a chegada da Corrida da Serra, no Centro', lugar: 'chegada', hora: 16 * 60,
      roteiro: {
        titulo: 'Renata · A fita', gente: [eu(), ela('renata', { roupa: CORRIDA, base: 'cabisbaixo' })],
        linhas: (h) => [
          N('A praça inteira na ponta dos pés. Vêm duas na frente, ombro com ombro: a Renata e a Sandra.'),
          N('Na última curva, a Sandra torceu o pé e caiu. A fita estava a quarenta metros. A Renata parou. E voltou.'),
          N('As duas cruzaram a linha abraçadas. Em quarto e quinto lugar.'),
          ['renata', 'Quarto lugar. QUARTO! Tu viu? Eu nunca cheguei em quarto na minha vida!', 'festeja', 'dois'],
          ['eu', 'E tu está rindo?'],
          ['renata', 'Estou! Eu ouvi a fita rasgar, e não era comigo, e não doeu. Tu entende isso? Não doeu!', '=parado', 'perto'],
          ...(h.tem('renata-irmao') ? [
            { faz: (_: unknown, c: { move(id: string, o: { u: number; w: number; olha: number; base: 'parado' }): void }) => c.move('rogerio', { u: 1.75, w: -0.5, olha: -60, base: 'parado' }) },
            ['rogerio', 'Parar faltando quarenta metros... Foi a melhor corrida que eu já vi na vida.', 'festeja', 'perto'] as [string, string, string, 'perto'],
            ['renata', 'Ele veio. Tu viu? Meu irmão veio.', '=cabisbaixo', 'perto'] as [string, string, string, 'perto'],
          ] : h.tem('renata-grito') ? [['renata', 'E eu te ouvi. A cidade inteira te ouviu! "RENATA MARIAAA!" Minha vida acabou.', undefined, 'perto'] as [string, string, undefined, 'perto']] : []),
          { escolha: [
            { diz: '"Ano que vem, treina junto com a Sandra."', faz: (q) => (q.vale('renata', 12), q.marca('renata-equipe')), linhas: [['renata', 'Já combinei! Segunda, cinco da manhã. Tu leva a água.', '=parado']] },
            { diz: '"Para mim, tu ganhou."', faz: (q) => q.vale('renata', 11), linhas: [['renata', 'Nem vem com consolo. ...Mas repete.', '=parado']] },
            { diz: '"Se tu não parasse, tinha ganhado."', faz: (q) => q.vale('renata', 2), linhas: [['renata', 'Eu sei. E tinha ganhado sozinha. Pensa nisso.', '=cruza']] },
          ] },
          ['renata', 'Toma. Medalha de participação. É de lata. Quero que fique contigo.', '=parado', 'dois'],
          abraco('renata'),
          N('Na fita da medalha, ela tinha escrito de caneta: "cheguei".'),
        ],
      },
    },
  ],
};

export const JUNTINHOS_DA_RUA: Record<Rua, [string, string][]> = {
  yara: YARA.juntinhos,
  helena: HELENA.juntinhos,
  jade: [['Cinco minutos, que a Dona Zenaide está de olho. ...Tá, dez.', 'Vocês dividiram uma água de coco, com dois canudos.'], ['Me conta um lugar aonde tu já foi. Qualquer um. Pode ser a casa da tua tia.', 'Ela ouviu tudo de olhos fechados, segurando a sua mão.'], ['Eu estou com cheiro de peixe. Tu me abraça mesmo assim?', 'Você abraçou. E valeu cada escama.']],
  renata: [['Deixa eu medir o teu pulso. ...Cento e dez? E tu nem treinou!', 'Ela não soltou a sua mão. Nem precisava mais contar.'], ['Queda de braço. Quem perder dá um beijo. ...Pode perder, vai.', 'Você perdeu com muita honra. Foi um beijo rápido, no rosto.'], ['Guardei os pesos. Agora me dá um abraço. Estou suada, e tu não vai reclamar.', 'Você não reclamou.']],
};
export const DESCONFIA_DA_RUA: Record<Rua, string> = {
  yara: YARA.desconfia,
  helena: HELENA.desconfia,
  jade: 'Garçonete escuta tudo, sabia? Ouvi o teu nome e o {de} na mesma mesa. Tem coisa aí?',
  renata: 'Vou perguntar uma vez só, que eu não gosto de segunda chamada: o que é que tu tem com {o}?',
};
export const FLAGRA_DA_RUA: Record<Rua, { chega: string; briga: string; fica: string; sai: string; empurra?: boolean }> = {
  yara: YARA.flagra,
  helena: HELENA.flagra,
  jade: { chega: 'Eu vim te mostrar um cartão-postal. E dou de cara com ISSO?', briga: 'Eu sirvo mesa, meu bem. Não sirvo de reserva!', fica: 'Eu fico. Mas a mala continua pronta, ouviu? Do lado da porta.', sai: 'Eu sempre soube que um dia ia embora. Só não sabia que era hoje.' },
  renata: { chega: 'Eu vim correndo te ver. Correndo! E corri à toa?', briga: 'Segundo lugar? Eu? De novo? NEM PENSAR!', fica: 'Tá. Mas daqui para a frente esta pista só tem uma raia. A minha.', sai: 'Perdi. E quer saber? Foi a melhor derrota da minha vida.', empurra: true },
};
export const TERMINO_DA_RUA: Record<Rua, string> = {
  yara: YARA.termino,
  helena: HELENA.termino,
  jade: 'Tudo bem. Eu ia viajar leve mesmo. ...Mentira. Vai pesar um pouquinho.',
  renata: 'Tá. Doeu. Amanhã dói menos. É igual treino de perna.',
};
export const DESCULPA_DA_RUA: Record<Rua, { fala: string; volta: string }> = {
  yara: YARA.desculpa,
  helena: HELENA.desculpa,
  jade: { fala: 'Tem dois fregueses na tua frente. Fala rápido.', volta: 'Essa eu aceito. Amigos. O resto tu junta de novo, moeda por moeda.' },
  renata: { fala: 'Dez segundos. E sem alongamento.', volta: 'Tá. Volta para a linha de largada. Sem queimar, hein?' },
};
export const BOLO_DA_RUA: Record<Rua, string> = {
  yara: YARA.bolo,
  helena: HELENA.bolo,
  jade: 'Troquei de turno por ti. TROQUEI DE TURNO! E tu não apareceu.',
  renata: 'Esperei uma hora parada. PARADA! Tu sabe o que isso custa para mim?',
};
/** O que dá para dar de presente, além da coisa que é a cara dela. Ela nem sempre gosta. */
export const AGRADOS: Record<Rua, { nome: string; preco: number; vale: number; fala: string }[]> = {
  yara: YARA.agrados,
  helena: HELENA.agrados,
  jade: [
    { nome: 'Um cartão-postal antigo', preco: 150, vale: 7, fala: 'Salvador, 1987. "Saudades, Marta." Quem será a Marta? Vou pensar nisso a semana toda!' },
    { nome: 'Um chaveiro de avião', preco: 300, vale: 6, fala: 'Um avião só meu! Vai na chave da mala.' },
    { nome: 'Um prato de peixe frito', preco: 1200, vale: 1, fala: 'Peixe? Para MIM? Meu bem, eu sonho com peixe. E não é sonho bom.' },
  ],
  renata: [
    { nome: 'Um cacho de bananas', preco: 200, vale: 7, fala: 'Comida de atleta! Tu me entende.' },
    { nome: 'Uma garrafa de água gelada', preco: 120, vale: 5, fala: 'Salvou a minha série. Valeu!' },
    { nome: 'Um buquê de flores', preco: 600, vale: 2, fala: 'Flor? Bonita. ...E eu faço o quê com isso, levanto?' },
  ],
};
export const PRESENTES_DA_RUA: Record<Rua, { nome: string; preco: number; vale: number; fala: string }> = {
  yara: YARA.presente,
  helena: HELENA.presente,
  jade: { nome: 'Um mapa do Brasil, do tamanho da parede', preco: 1400, vale: 12, fala: 'Vou furar ele todinho de alfinete! O primeiro é aqui, ó: a nossa praia.' },
  renata: { nome: 'Um cronômetro', preco: 1500, vale: 12, fala: 'Duas casas depois da vírgula! Agora eu vou saber quanto mede um "quase".' },
};
export const COFRE_DIZ = ['Plim! Ouviu? É o barulho da estrada.', 'Mais uma! Essa aqui já paga o pastel do caminho.', 'Assim eu vou parar na lua, hein?'];

export const COMO_DA_RUA: Folha[] = [
  { texto: 'Gostou de alguém fora da escola? CONVERSE UMA VEZ POR DIA. Depois de três conversas, vocês trocam telefone, e dá para convidar para sair.', pinta: (g) => (escreve(g, '3 conversas', 130, 70, 30, GIZ.amarelo), escreve(g, '(uma por dia)', 130, 105, 22, GIZ.branco), seta(g, 235, 62, 320, 62, GIZ.branco), escreve(g, 'telefone', 410, 70, 30, GIZ.verde), seta(g, 410, 90, 410, 140, GIZ.branco), escreve(g, 'encontro marcado', 410, 175, 28, GIZ.rosa)) },
  { texto: 'O encontro tem LUGAR E HORA: aparece no mapa e no caderninho. Chegue na hora e fale com ela. Faltou? Ela fica magoada. Cada uma tem três encontros só dela.', pinta: (g) => (escreve(g, 'lugar + hora', 280, 60, 34, GIZ.amarelo), escreve(g, 'mapa e caderninho', 280, 115, 28, GIZ.branco), escreve(g, '1   2   3', 280, 180, 42, GIZ.rosa)) },
  { texto: 'Cada uma tem o seu jeito. A JADE junta gorjeta para viajar. A RENATA faz uma APOSTA por dia nos aparelhos. A YARA não aceita MENTIRA. A HELENA, da polícia, não aceita CRIME. Preste atenção no que elas contam: o melhor presente está na conversa.', pinta: (g) => (escreve(g, 'Jade: gorjeta no caju', 280, 42, 28, GIZ.amarelo), escreve(g, 'Renata: aposta do dia', 280, 80, 28, GIZ.verde), escreve(g, 'Yara: só a verdade', 280, 118, 28, GIZ.branco), escreve(g, 'Helena: longe do crime', 280, 156, 28, GIZ.azul), escreve(g, 'presente certo = mais carinho', 280, 194, 25, GIZ.rosa)) },
  { texto: 'Namorar mais de uma, só ESCONDIDO. O povo comenta, a desconfiança sobe, e uma hora elas se encontram. Aí não tem conversa que salve.', pinta: (g) => (escreve(g, 'segredo', 280, 70, 36, GIZ.branco), escreve(g, 'o povo comenta...', 280, 125, 28, GIZ.rosa), escreve(g, 'duas no mesmo lugar = briga!', 280, 180, 30, GIZ.amarelo)) },
];
