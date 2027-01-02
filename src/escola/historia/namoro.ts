import type { Atividade } from '../horario';
import { GIZ, escreve, seta } from '../lousa';
import type { Folha } from '../aulas';
import { N, ela, eu, pedido } from './falas';
import { BOLO_DA_RUA, DA_RUA, DESCONFIA_DA_RUA, DESCULPA_DA_RUA, ENCONTROS_DA_RUA, FLAGRA_DA_RUA, JUNTINHOS_DA_RUA, PRESENTES_DA_RUA, TERMINO_DA_RUA, type Rua } from '../../amizade/jadeRenata';
import type { H, RoteiroH } from './capitulos';

export type DaEscola = 'livia' | 'beatriz' | 'rita';
export type Amor = DaEscola | Rua;
export const DA_ESCOLA: DaEscola[] = ['livia', 'beatriz', 'rita'];
export const AMORES: Amor[] = [...DA_ESCOLA, ...DA_RUA];
export const daRua = (id: Amor): id is Rua => (DA_RUA as Amor[]).includes(id);
export const NOME: Record<Amor, string> = { livia: 'Lívia', beatriz: 'Beatriz', rita: 'Rita', jade: 'Jade', renata: 'Renata', yara: 'Yara', helena: 'Helena' };
export const COR_DO_AMOR: Record<Amor, string> = { livia: '#1f8f5a', beatriz: '#a0553a', rita: '#a0629a', jade: '#c9841a', renata: '#c23a34', yara: '#8a2f4a', helena: '#2f5f8a' };
/** Onde cada uma gosta de ficar, longe dos olhares. */
export const CANTINHO: Record<DaEscola, { ala: 'quintal' | 'quadra' | 'biblioteca'; nome: string }> = {
  livia: { ala: 'quadra', nome: 'na quadra' }, beatriz: { ala: 'biblioteca', nome: 'na biblioteca' }, rita: { ala: 'quintal', nome: 'no pátio de trás' },
};

const por = (_: H, l: Partial<Record<Atividade, string>>, a: Atividade | null): string => (a && l[a]) || Object.values(l)[0]!;

export type LugarDeSair = 'pier' | 'mirante' | 'praca' | 'praia' | 'quadra' | 'biblioteca' | 'quintal' | 'terminal' | 'campinho' | 'cachoeira' | 'chegada' | 'oficina' | 'silos';
export interface Encontro {
  /** Para onde vão (escrito no convite). */
  aonde: string;
  lugar: LugarDeSair;
  /** Hora em que a cena acontece (minuto do dia). */
  hora: number;
  roteiro: RoteiroH;
}

export const ENCONTROS: Record<Amor, Encontro[]> = {
  livia: [
    {
      aonde: 'ver o pôr do sol no píer da Praia do Sol', lugar: 'pier', hora: 17 * 60 + 5,
      roteiro: {
        titulo: 'Lívia · O píer', gente: [eu(), ela('livia')],
        linhas: (h) => [
          ['livia', 'Corri até aqui todo dia das férias. Encosto a mão no último poste e volto. Hoje é a primeira vez que eu paro.', '=parado', 'geral'],
          ['eu', 'E por que parou?'],
          ['livia', 'Porque hoje tem alguém para olhar o mar comigo, ué.'],
          ['livia', por(h, {
            futebol: 'Minha mãe jogava bola, sabia? Goleira. Quando ela morreu, meu pai guardou as luvas numa caixa e nunca mais falou de futebol.',
            volei: 'Minha mãe jogava vôlei, sabia? Levantadora. Quando ela morreu, meu pai guardou a joelheira numa caixa e nunca mais falou de jogo.',
            basquete: 'Minha mãe jogava basquete, sabia? Baixinha igual a mim. Quando ela morreu, meu pai guardou a bola numa caixa e nunca mais falou de jogo.',
            natacao: 'Minha mãe nadava, sabia? Ela me ensinou a boiar. Quando ela morreu, meu pai guardou a touca dela numa caixa e nunca mais entrou na água.',
            luta: 'Minha mãe jogava capoeira, sabia? Numa época em que mulher não entrava na roda. Quando ela morreu, meu pai guardou o berimbau e nunca mais tocou no assunto.',
          }, h.time), 'triste', 'perto'],
          ['livia', 'Ele não tem raiva do treino. Ele tem é medo de me ver igual a ela.', '=cabisbaixo'],
          { escolha: [
            { diz: '"Já disse isso pra ele?"', faz: (q) => q.vale('livia', 8), linhas: [['livia', 'Nunca. Nem pra ninguém. Tu é o primeiro.', '=parado']] },
            { diz: '"Então ganha por ela."', faz: (q) => q.vale('livia', 6), linhas: [['livia', 'Por ela, não. COM ela. Mas eu entendi.', '=parado']] },
            { diz: '(Só ficar do lado dela, olhando o mar)', faz: (q) => q.vale('livia', 8), linhas: [N('Uma onda, duas, três. Ninguém precisou falar nada.')] },
          ] },
          pedido('livia', 'Quero! ...Falei rápido demais, né? Eu faço tudo rápido.', 'Tá. Melhor um amigo de verdade do que um namorado de mentira.'),
        ],
      },
    },
    {
      aonde: 'conhecer o pai dela: ele vem ver o treino', lugar: 'quadra', hora: 16 * 60 + 25,
      roteiro: {
        titulo: 'Lívia · Seu Raimundo', gente: [eu({ u: -0.9, w: 0.2 }), ela('livia', { u: 0.1, w: -0.4 }), { id: 'raimundo', u: 1.3, w: 0.1, base: 'cruza' }],
        linhas: (h) => [
          ['raimundo', 'Então é esse que faz a minha filha chegar em casa rindo.', '=cruza', 'dois'],
          ['livia', 'Pai! Tu prometeu que não ia fazer essa cara.', '=parado'],
          ['raimundo', 'Eu só tenho essa. Rapaz, me diga uma coisa: treino enche barriga?'],
          { escolha: [
            { diz: '"A bolsa de estudo enche, Seu Raimundo. E a Lívia tem chance."', faz: (q) => (q.vale('livia', 8), q.marca('sogro')), linhas: [['raimundo', 'Hum. Bolsa, é? Ela não me falou em bolsa.', '=parado'], ['livia', 'Falei. Três vezes.']] },
            { diz: '"Eu ajudo na loja no dia de treino dela."', detalhe: 'O balcão não vai ficar vazio', faz: (q) => (q.vale('livia', 10), q.marca('sogro')), linhas: [['raimundo', 'Tu sabe pesar farinha?', '=parado'], ['eu', 'Aprendo.'], ['raimundo', 'Hum. Quem diz "aprendo" já tá contratado.']] },
            { diz: '"Com todo respeito, o senhor tá com medo."', faz: (q) => q.vale('livia', 4), linhas: [['raimundo', '...', '=cabisbaixo'], ['raimundo', 'Tô. Minha mulher jogava com esse mesmo sorriso. Tô, sim.']] },
          ] },
          { faz: (_, c) => c.de('livia')?.a.faz('festeja') },
          ['raimundo', por(h, {
            futebol: 'Joga, minha filha. Eu trouxe uma coisa.', volei: 'Joga, minha filha. Eu trouxe uma coisa.', basquete: 'Joga, minha filha. Eu trouxe uma coisa.', natacao: 'Nada, minha filha. Eu trouxe uma coisa.', luta: 'Vai lá, minha filha. Eu trouxe uma coisa.',
          }, h.time), '=parado', 'perto'],
          N('Dentro da sacola estava a caixa. A caixa da mãe dela.'),
          ['livia', 'Pai...', 'triste', 'perto'],
        ],
      },
    },
    {
      aonde: 'caminhar na praia: ela recebeu uma carta', lugar: 'praia', hora: 17 * 60 + 15,
      roteiro: {
        titulo: 'Lívia · A carta', gente: [eu(), ela('livia', { base: 'le' })],
        linhas: [
          ['livia', 'Chegou. Passei na bolsa. PASSEI! ...É em Recife.', 'festeja', 'dois'],
          ['eu', 'Recife fica longe.'],
          ['livia', 'Doze horas de ônibus. Eu contei. Na verdade eu contei umas vinte vezes.', '=cabisbaixo', 'perto'],
          { escolha: [
            { diz: '"Vai. Eu te visito, e tu volta nas férias."', faz: (h) => (h.vale('livia', 12), h.marca('livia-recife')), linhas: [['livia', 'E tu espera?', '=parado'], ['eu', 'Tu é rápida. Nem vai demorar.']] },
            { diz: '"Quando eu me formar, procuro trabalho lá também."', faz: (h) => (h.vale('livia', 12), h.marca('livia-junto')), linhas: [['livia', 'Tu tá falando sério? Olha que eu cobro!', '=parado']] },
            { diz: '"Fica. Tem faculdade aqui."', faz: (h) => h.vale('livia', 2), linhas: [['livia', 'Parece meu pai falando. ...Eu preciso ir. E queria que tu entendesse.', '=cabisbaixo']] },
          ] },
          { faz: (_, c) => (c.move('eu', { u: -0.22, base: 'abraca' }), c.move('livia', { u: 0.2, base: 'abraca' })) },
          N('Ela apertou o abraço como quem quer guardar um dia inteiro dentro do bolso.'),
        ],
      },
    },
  ],
  beatriz: [
    {
      aonde: 'ver as estrelas no mirante da serra', lugar: 'mirante', hora: 18 * 60 + 20,
      roteiro: {
        titulo: 'Beatriz · O céu de Quixadá', gente: [eu(), ela('beatriz')],
        linhas: [
          ['beatriz', 'Falta muita estrela aqui. Lá em Quixadá, dá para ler com a luz delas. Quase.', '=parado', 'geral'],
          ['eu', 'Por que vocês vieram embora?'],
          ['beatriz', 'O açude secou. Meu pai vendeu as cabras, uma por uma, e pôs nome de gente em cada recibo. Depois trouxe a família e ficou lá, cuidando da casa vazia.', '=cabisbaixo', 'perto'],
          ['beatriz', 'Ele telefona no domingo. Do orelhão. Três minutos. Eu anoto tudo o que ele fala, para não gastar.'],
          { escolha: [
            { diz: '"E tu fala o quê, nesses três minutos?"', faz: (h) => h.vale('beatriz', 9), linhas: [['beatriz', 'Que está tudo bem. ...Domingo que vem eu vou falar de ti.', '=parado']] },
            { diz: '"Me ensina o nome de uma estrela."', faz: (h) => h.vale('beatriz', 8), linhas: [['beatriz', 'Aquelas ali são as Três Marias. Minha avó dizia que são três irmãs esperando a chuva.']] },
            { diz: '"Quem sabe um dia ele vem."', faz: (h) => h.vale('beatriz', 5), linhas: [['beatriz', 'Quem sabe. Eu guardo um prato para ele, de brincadeira. Só que não é de brincadeira.']] },
          ] },
          pedido('beatriz', 'Eu ensaiei esta resposta desde a página quarenta. Quero.', 'Tudo bem. Amigo que escuta é mais raro que namorado. Eu prefiro não perder.'),
        ],
      },
    },
    {
      aonde: 'a biblioteca, onde a avó dela quer conhecer você', lugar: 'biblioteca', hora: 16 * 60 + 25,
      roteiro: {
        titulo: 'Beatriz · Dona Socorro', gente: [eu({ u: -1, w: 0.1 }), ela('beatriz', { u: 0, w: -0.35, base: 'le' }), { id: 'socorro', u: 1, w: 0.1 }],
        linhas: (h) => [
          ['socorro', 'Chega pra cá, meu filho, que eu enxergo pouco e desconfio muito.', '=parado', 'dois'],
          ['beatriz', 'Vó!', '=parado'],
          ['socorro', 'Eu aprendi a ler com quarenta anos, num folheto de cordel. Ensinei esta aqui com quatro. E tu, meu filho, qual foi a última coisa que leu?'],
          { escolha: [
            { diz: '"O caderno da Beatriz. Inteiro. Duas vezes."', faz: (q) => (q.vale('beatriz', 10), q.marca('avo')), linhas: [['socorro', 'Então tu sabe mais dela do que o padre.'], ['beatriz', 'Vó, pelo amor de Deus.', '=cabisbaixo']] },
            { diz: '"A bula do remédio da minha mãe."', faz: (q) => (q.vale('beatriz', 7), q.marca('avo')), linhas: [['socorro', 'Quem lê bula para a mãe lê poesia para a mulher. Aprovado.']] },
            { diz: '"Placa de ônibus conta?"', faz: (q) => q.vale('beatriz', 5), linhas: [['socorro', 'Conta! Eu comecei por elas.'], ['beatriz', 'Vocês dois juntos vão dar trabalho.']] },
          ] },
          ['socorro', h.clube === 'ciencia' ? 'Ela te contou do filtro? Fez de barro, com as minhas panelas velhas. Um dia vai ter um em cada casa do sertão. Escreve o que eu tô dizendo.' : 'Ela te contou do livro? A velha da história sou eu. Mudou o nome, mas deixou a teimosia.', '=fala', 'perto'],
          ['beatriz', h.clube === 'ciencia' ? 'A feira do Centro é na semana que vem. E eu só consigo pensar que vou gaguejar.' : 'O resultado do concurso sai na semana que vem. E eu só consigo pensar que mandei a página errada.', '=cabisbaixo'],
          { escolha: [
            { diz: '"Se gaguejar, respira e olha pra mim."', faz: (q) => q.vale('beatriz', 6), linhas: [['beatriz', 'Vou olhar tanto que vão achar que é parte da apresentação.', '=parado']] },
            { diz: '"Tu ensaia com a tua avó. Ela é a banca mais brava do Ceará."', faz: (q) => q.vale('beatriz', 6), linhas: [['socorro', 'Tá aí! Gostei desse menino.', 'festeja']] },
          ] },
        ],
      },
    },
    {
      aonde: 'a Praça da Matriz, no Centro: hoje sai o resultado', lugar: 'praca', hora: 17 * 60 + 5,
      roteiro: {
        titulo: 'Beatriz · O resultado', gente: [eu(), ela('beatriz', { base: 'cabisbaixo' })],
        linhas: (h) => [
          ['beatriz', 'Eu não consigo abrir. Abre tu. Não, espera. Não abre. ...Abre.', undefined, 'dois'],
          N(h.clube === 'ciencia' ? '"A Feira de Ciência tem a honra de informar: primeiro lugar, Filtro de Barro do Sertão, de Beatriz."' : '"A Biblioteca do Centro tem a honra de informar: primeiro lugar, A Casa Que Esperava a Chuva, de Beatriz."'),
          ['beatriz', 'Primeiro? PRIMEIRO? Lê de novo. Lê devagar!', 'festeja', 'perto'],
          ['beatriz', h.clube === 'ciencia' ? 'Eles querem montar dez filtros... em Quixadá. E querem que eu vá junto, dois meses. Eu vou ver meu pai.' : 'Vão imprimir trezentos. Trezentos! E o lançamento é em Quixadá. Eu vou ver meu pai.', 'triste'],
          { escolha: [
            { diz: '"Vai e me escreve. Eu respondo tudo."', faz: (q) => (q.vale('beatriz', 12), q.marca('beatriz-cartas')), linhas: [['beatriz', 'Escrevo todo dia. Tu vai se arrepender de ter falado isso.', '=parado']] },
            { diz: '"Quero ir contigo conhecer esse céu."', faz: (q) => (q.vale('beatriz', 12), q.marca('beatriz-junto')), linhas: [['beatriz', 'Então separa um casaco. De noite, faz frio na pedra.', '=parado']] },
            { diz: '"Dois meses é muito tempo..."', faz: (q) => q.vale('beatriz', 2), linhas: [['beatriz', 'Eu esperei um ano por três minutos no telefone. Dois meses não é nada.']] },
          ] },
          { faz: (_, c) => (c.move('eu', { u: -0.22, base: 'abraca' }), c.move('beatriz', { u: 0.2, base: 'abraca' })) },
          N('No verso do envelope ela escreveu, com letra miúda: "para quem segurou a minha mão".'),
        ],
      },
    },
  ],
  rita: [
    {
      aonde: 'a Praça da Vila Nova, no fim da tarde', lugar: 'praca', hora: 17 * 60,
      roteiro: {
        titulo: 'Rita · A praça', gente: [eu(), ela('rita')],
        linhas: [
          ['rita', 'Eu nunca vim aqui de dia de semana. Vinha no domingo, depois da missa, com minha mãe. Ficava contando os sapatos.', '=parado', 'geral'],
          ['eu', 'Os sapatos?'],
          ['rita', 'Quem anda de cabeça baixa conhece todo mundo pelo sapato. O teu tem um rasgo do lado esquerdo.', undefined, 'perto'],
          ['rita', 'Eu cantava no coral, sabia? Aos doze anos, desafinei na festa da escola, e riram. Só uma vez. Mas eu escuto até hoje.', '=cabisbaixo'],
          { escolha: [
            { diz: '"Canta alguma coisa. Só tem eu."', faz: (h) => h.vale('rita', 9), linhas: [N('Ela olhou para os dois lados e cantou baixinho. Um passarinho parou. Você também.'), ['rita', 'Desafinei?', '=parado'], ['eu', 'Desafinou. Canta outra.']] },
            { diz: '"Quem riu nem lembra. Tu não precisa carregar por eles."', faz: (h) => h.vale('rita', 8), linhas: [['rita', 'Nunca pensei assim. Eu achava que o peso era meu.', '=parado']] },
            { diz: '"De quem é o sapato mais feio?"', faz: (h) => h.vale('rita', 7), linhas: [['rita', 'Do Fabinho. Verde-limão! Ai, desculpa... não, desculpa nada. É feio mesmo!', 'festeja']] },
          ] },
          pedido('rita', 'Eu? Contigo? ...Espera, deixa eu responder olhando pra ti. Quero.', 'Eu fico feliz. De verdade. Um amigo já é mais do que eu tinha em março.'),
        ],
      },
    },
    {
      aonde: 'o pátio de trás, onde ela quer mostrar uma coisa', lugar: 'quintal', hora: 16 * 60 + 25,
      roteiro: {
        titulo: 'Rita · O caderno de desenho', gente: [eu(), ela('rita', { base: 'le' })],
        linhas: [
          ['rita', 'Este é o caderno. Ninguém viu as últimas páginas.', undefined, 'dois'],
          N('Retratos. O Tonhão dormindo na carteira. Dona Neide mexendo a panela. O Seu Osvaldo de costas, olhando o portão. Todo mundo com uma cara que ninguém mostra.'),
          ['eu', 'Rita, isto aqui é muito bom.'],
          ['rita', 'O Tonhão também está aí. Desenhei no dia em que ele levou o meu lanche. Ele comeu metade e guardou a outra no bolso. Acho que levou para casa.', '=parado', 'perto'],
          { escolha: [
            { diz: '"Tu enxerga as pessoas. Mostra na Mostra do Liceu."', faz: (h) => (h.vale('rita', 9), h.marca('rita-expoe')), linhas: [['rita', 'Na parede? Com o meu nome?', '=parado'], ['eu', 'Com o teu nome. Bem grande.'], ['rita', '...Médio. Nome médio.']] },
            { diz: '"E eu? Tô aí no meio?"', faz: (h) => h.vale('rita', 8), linhas: [N('Ela virou a última página. Era você, no dia da cantina. De pé, na frente de todo mundo.'), ['rita', 'Foi o primeiro desenho em que eu também apareço. Pequena, ali no canto. Mas de cabeça erguida.', '=parado']] },
          ] },
          ['rita', 'Sabe o que mudou? Não foi o cabelo. Foi que eu parei de pedir desculpa por ocupar espaço.', '=parado', 'perto'],
        ],
      },
    },
    {
      aonde: 'o píer: ela tem uma decisão para tomar', lugar: 'pier', hora: 17 * 60 + 5,
      roteiro: {
        titulo: 'Rita · O retrato', gente: [eu(), ela('rita')],
        linhas: [
          ['rita', 'A professora Violeta me inscreveu na faculdade de arte. Sem me perguntar! Eu passei na primeira fase.', 'festeja', 'dois'],
          ['rita', 'E o Tonhão me pediu desculpa. Ele falou olhando para o chão. Eu conheço bem esse chão. Pedi para ele levantar a cabeça.', '=parado', 'perto'],
          { escolha: [
            { diz: '"E tu perdoou?"', faz: (h) => h.vale('rita', 8), linhas: [['rita', 'Ainda não. Mas falei bom-dia. Já é um começo, e quem decide o tempo sou eu.']] },
            { diz: '"Tu podia ter humilhado ele."', faz: (h) => h.vale('rita', 5), linhas: [['rita', 'Podia. Mas aí eu ia ter que me desenhar assim depois.']] },
          ] },
          ['rita', 'Tenho medo de uma coisa. De tu gostar da Rita que precisava de ajuda, e não desta aqui.', '=cabisbaixo'],
          { escolha: [
            { diz: '"Eu gosto desta. Que me corrige, me desenha e ri do sapato do Fabinho."', faz: (h) => (h.vale('rita', 12), h.marca('rita-inteira')), linhas: [['rita', 'Verde-limão.', '=parado'], ['eu', 'Verde-limão.']] },
            { diz: '"Agora quem precisa de ajuda sou eu."', faz: (h) => (h.vale('rita', 10), h.marca('rita-inteira')), linhas: [['rita', 'Então senta aqui. Hoje sou eu que fico na frente.', '=parado']] },
          ] },
          { faz: (_, c) => (c.move('eu', { u: -0.22, base: 'abraca' }), c.move('rita', { u: 0.2, base: 'abraca' })) },
          N('O sol caiu no mar. Ela não olhou para nenhum sapato.'),
        ],
      },
    },
  ],
  ...ENCONTROS_DA_RUA,
};

/** Um minuto a dois na escola: conversa curta, de mãos dadas. */
export const JUNTINHOS: Record<Amor, [string, string][]> = {
  livia: [['Bora apostar? Quem piscar primeiro perde. ...Tu piscou!', 'Ela riu e segurou a sua mão.'], ['Hoje acordei com câimbra nas duas pernas. Mas vim. Adivinha por quê.', 'Um beijo rápido no rosto, e ela saiu correndo.'], ['Se alguém perguntar, a gente tá alongando.', 'Vocês dividiram um suco de caju, com um canudo só.']],
  beatriz: [['Marquei a página em que pensei em ti. Marquei tantas que o livro não fecha mais.', 'Ela encostou a cabeça no seu ombro.'], ['Fala baixo, que aqui é lugar de silêncio. ...Mais perto, então.', 'Um beijo de leve no rosto, atrás de um livro aberto.'], ['Tu tem cheiro de chuva. É o maior elogio que eu sei fazer.', 'Vocês ficaram de mãos dadas até a página acabar.']],
  rita: [['Trouxe tapioca. Fiz duas, e as duas saíram tortas. Escolhe a menos feia.', 'Ela riu alto, sem tapar a boca.'], ['Fica parado. Tô te desenhando. ...Pronto, pode respirar.', 'Ela pegou a sua mão, e foi ela quem não soltou.'], ['Hoje falei na frente da sala inteira. Minha voz tremeu, mas foi até o fim.', 'Um abraço apertado, no meio do pátio.']],
  ...JUNTINHOS_DA_RUA,
};

/** Ela desconfiou de alguma coisa. */
export const DESCONFIA: Record<Amor, string> = {
  livia: 'Me disseram que tu anda de conversa com {o}. Eu sou rápida, mas não sou boba. É verdade?',
  beatriz: 'Tem uma parte desta história que tu pulou. Vi teu bilhete para {o}. O que é que eu não estou lendo?',
  rita: 'Eu passei anos olhando sapato. O teu estava do lado do sapato {de}. Tem alguma coisa que eu deva saber?',
  ...DESCONFIA_DA_RUA,
};
export const de3 = (id: Amor): string => `da ${NOME[id]}`;

/** Na hora em que as duas se encontram. */
export const FLAGRA: Record<Amor, { chega: string; briga: string; fica: string; sai: string; empurra?: boolean }> = {
  livia: { chega: 'Que palhaçada é essa?! Eu te esperando feito besta, e tu AQUI?', briga: 'E tu, sabia de mim? Sabia?! Então sai da minha frente!', fica: 'Tá. Mas eu corro na frente agora. Tu que me alcance.', sai: 'Perdeu. E eu não dou revanche.', empurra: true },
  beatriz: { chega: 'Então eu era a nota de rodapé. Bom saber.', briga: 'Eu não brigo por homem. Mas brigo por respeito, e tu está pisando no meu pé.', fica: 'Vou ficar. Mas esta página eu não arranco: ela fica no livro.', sai: 'Fim do capítulo. E sem continuação.' },
  rita: { chega: 'Eu levantei a cabeça... pra ver isso?', briga: 'Eu passei a vida abaixando a cabeça. Hoje, não. Fala baixo comigo!', fica: 'Eu fico. Porque eu quero, não porque tu escolheu. Entendeu a diferença?', sai: 'Obrigada pelo que tu fez por mim. E adeus pelo que tu fez comigo.' },
  ...FLAGRA_DA_RUA,
};
/** Terminou por bem. */
export const TERMINO: Record<Amor, string> = {
  livia: 'Tá. Obrigada por falar na minha cara. Hoje eu vou correr até o píer duas vezes.',
  beatriz: 'Tem livro bom que é curto. Eu vou ficar triste, e depois vou escrever sobre isso.',
  rita: 'Dói. Mas eu não vou olhar para o chão. Olha aqui: tô olhando pra ti.',
  ...TERMINO_DA_RUA,
};
/** Pedido de desculpa, dias depois. */
export const DESCULPA: Record<Amor, { fala: string; volta: string }> = {
  livia: { fala: 'Tu tem trinta segundos. Já tô contando.', volta: 'Vinte e nove. ...Tá. Amigos. O resto tu vai ter que correr atrás.' },
  beatriz: { fala: 'Se for desculpa decorada, eu percebo.', volta: 'Essa tu não decorou. Podemos recomeçar do prefácio. Do PREFÁCIO, ouviu?' },
  rita: { fala: 'Pode falar. Eu escuto. Escutar eu sempre soube.', volta: 'Eu acredito em segunda chance. Eu mesma fui uma. Mas é a última.' },
  ...DESCULPA_DA_RUA,
};
/** Levou um bolo. */
export const BOLO: Record<Amor, string> = {
  livia: 'Te esperei no portão até fechar! Eu não espero nem o ônibus, e esperei por ti!',
  beatriz: 'Li quarenta páginas te esperando no portão. Nenhuma tinha a tua cara.',
  rita: 'Fiquei no portão até as cinco. O Seu Osvaldo me deu um copo d\'água. Ele achou que eu ia chorar.',
  ...BOLO_DA_RUA,
};
export const PRESENTES: Record<Amor, { nome: string; preco: number; vale: number; fala: string }> = {
  livia: { nome: 'Uma munhequeira nova', preco: 900, vale: 12, fala: 'Verde! Minha cor! Não vou tirar nem pra tomar banho. Brincadeira. Mais ou menos.' },
  beatriz: { nome: 'Um caderno de capa dura', preco: 1000, vale: 12, fala: 'Folha sem pauta... Como é que tu sabia? A primeira página vai ser tua.' },
  rita: { nome: 'Uma caixa de lápis de cor', preco: 1200, vale: 12, fala: 'Trinta e seis cores! Eu nem sabia que existia tanto azul no mundo.' },
  ...PRESENTES_DA_RUA,
};

export const COMO_NAMORAR: Folha[] = [
  { texto: 'Depois de três conversas com a Lívia (no time), a Beatriz (no clube) ou a Rita (no almoço), dá para CONVIDAR PARA SAIR. Marque durante o dia e encontre com ela no PORTÃO depois das 16:00. Faltou? É bolo, e ela não esquece.', pinta: (g) => (escreve(g, '3 conversas', 130, 70, 30, GIZ.amarelo), seta(g, 235, 62, 320, 62, GIZ.branco), escreve(g, 'convite', 410, 70, 30, GIZ.verde), seta(g, 410, 90, 410, 140, GIZ.branco), escreve(g, 'portão, 16:00', 400, 180, 30, GIZ.rosa)) },
  { texto: 'Todo dia vale: conversar, dar um presente e ficar um pouco juntos no CANTINHO DELA. Cada uma tem três encontros, e a história dela muda com o que você responde.', pinta: (g) => (escreve(g, 'Lívia: quadra', 280, 60, 30, GIZ.verde), escreve(g, 'Beatriz: biblioteca', 280, 115, 30, GIZ.amarelo), escreve(g, 'Rita: pátio de trás', 280, 170, 30, GIZ.rosa)) },
  { texto: 'Dá para namorar mais de uma, mas ESCONDIDO. Beijo com colega por perto vira fofoca, e a desconfiança sobe. Se duas se encontrarem na mesma sala, ou no mesmo portão... a briga é certa. A caderneta (Minha história) mostra tudo.', pinta: (g) => (escreve(g, 'segredo', 280, 60, 36, GIZ.branco), escreve(g, 'colega olhando = fofoca', 280, 120, 28, GIZ.rosa), escreve(g, 'duas no mesmo lugar = briga!', 280, 175, 28, GIZ.rosa)) },
];
export type { H };
