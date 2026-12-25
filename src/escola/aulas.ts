import { embaralha, inteiroEntre, tira } from './sorte';
import type { Materia } from './horario';
import { GIZ, balanca, bolaDeGiz, coisa, corpo, escreve, faixaDoTempo, joga, mapa, molecula, planta, quintal, risca, rosa, seta, type G } from './lousa';

/**
 * As aulas da manhã: cada matéria tem três lições que se revezam. A lição explica o assunto na lousa
 * (com desenho) e depois a turma brinca com o que acabou de ver: três rodadas, cada acerto vale nota.
 */

export interface Folha {
  texto: string;
  pinta: (g: G) => void;
}
/** Pão, camisa vermelha...: desenho e nome em inglês (e em português, para quando errar). */
export interface Coisa {
  id: string;
  cor?: string;
  ingles: string;
  nome: string;
}
export type Jogo =
  /** a·x + b = c·x + d, na balança. */
  | { tipo: 'balanca'; a: number; b: number; c: number; d: number; lances: number }
  | { tipo: 'caca'; palavras: string[]; errada: number; certa: string; outras: string[] }
  | { tipo: 'pedido'; fala: string; coisas: Coisa[]; quer: number[] }
  /** (`historia`: páginas de um conto, sem datas) */
  | { tipo: 'ordena'; fatos: [number, string][]; historia?: boolean }
  | { tipo: 'mapa'; de: [number, number]; ate: [number, number]; coordenadas: boolean }
  | { tipo: 'mistura'; potes: { nome: string; cor: string }[]; certa: number[] }
  | { tipo: 'molecula'; atomos: [string, number, number][]; liga: [number, number, number][]; paleta: string[] }
  | { tipo: 'lanca'; alvo: number; alto: number; lua: boolean; muro: number }
  | { tipo: 'aponta'; cena: 'corpo' | 'planta' | 'quintal'; certos: string[] }
  // ---- dos clubes
  | { tipo: 'leitura'; palavras: string[]; fortes: number[] }
  | { tipo: 'cordel'; versos: string[]; falta: number; certa: string; outras: string[] }
  | { tipo: 'vulcao'; alvo: number }
  | { tipo: 'circuito'; n: number }
  | { tipo: 'foguete'; alvo: number };
export interface Rodada {
  pede: string;
  jogo: Jogo;
  /** O que o professor explica no fim da rodada. */
  porque: string;
}
export interface Licao {
  titulo: string;
  folhas: Folha[];
  /** A ideia da lição numa frase: aparece no botão "Dica". */
  lembra: string;
  rodadas: () => Rodada[];
}

const tres = <T>(l: T[]): T[] => tira(l, 3);

// ------------------------------------------------------------------ matemática

const conta = (a: number, b: number, c: number, d: number): Rodada => {
  const lado = (x: number, u: number) => [x ? `${x > 1 ? x : ''}x` : '', u ? String(u) : ''].filter(Boolean).join(' + ');
  const x = (d - b) / (a - c);
  // quantos lances o melhor caminho gasta, com folga de dois
  const menos = Math.min(b, d);
  const q = a - c;
  const lances = c + Math.floor(menos / 5) + (menos % 5) + (q > 1 ? 1 : 0) + 2;
  return { pede: `Deixe o x sozinho: ${lado(a, b)} = ${lado(c, d)}`, jogo: { tipo: 'balanca', a, b, c, d, lances }, porque: `x = ${x}. Confira: ${a > 1 ? `${a} × ` : ''}${x}${b ? ` + ${b}` : ''} = ${a * x + b}.` };
};
const MATEMATICA: Licao[] = [
  {
    titulo: 'Equação é uma balança',
    lembra: 'O que você tira de um lado, tira do outro. A balança nunca pode pender.',
    folhas: [
      { texto: 'O sinal de igual quer dizer que os dois lados pesam a mesma coisa. O x é uma caixa: a gente quer descobrir quanto tem dentro dela.', pinta: (g) => balanca(g, 1, 3, 0, 8, 'x + 3 = 8') },
      { texto: 'Para a caixa ficar sozinha, tire 3 pesos dos DOIS lados. A balança continua reta e aparece a resposta: x = 5.', pinta: (g) => balanca(g, 1, 0, 0, 5, 'x = 5') },
    ],
    rodadas: () => [3, 6, 7].map((q) => {
      const b = q - inteiroEntre(0, 1);
      return conta(1, b, 0, b + inteiroEntre(2, 6));
    }),
  },
  {
    titulo: 'Repartir em partes iguais',
    lembra: 'Duas caixas iguais pesam 10? Então divida os dois lados por 2: cada uma pesa 5.',
    folhas: [
      { texto: '2x quer dizer duas caixas iguais. Se as duas juntas pesam 10, é só repartir: divida os DOIS lados por 2.', pinta: (g) => balanca(g, 2, 0, 0, 10, '2x = 10') },
      { texto: 'Se tiver peso solto junto, tire ele primeiro e divida depois. Em 2x + 1 = 7: tira 1, fica 2x = 6, divide por 2 e pronto: x = 3.', pinta: (g) => balanca(g, 2, 1, 0, 7, '2x + 1 = 7') },
    ],
    rodadas: () => [[2, 0], [3, 0], [2, inteiroEntre(1, 4)]].map(([a, b]) => conta(a, b, 0, a * inteiroEntre(2, 4) + b)),
  },
  {
    titulo: 'x dos dois lados',
    lembra: 'Também dá para tirar uma caixa x de cada lado. Junte as caixas num lado e os pesos no outro.',
    folhas: [
      { texto: 'E quando tem caixa nos dois lados? Todas as caixas x são iguais. Então dá para tirar uma de CADA lado, e a balança não se mexe.', pinta: (g) => balanca(g, 2, 1, 1, 5, '2x + 1 = x + 5') },
      { texto: 'Tirando um x de cada lado sobra x + 1 = 5. Aí é só tirar 1 dos dois lados: x = 4.', pinta: (g) => balanca(g, 1, 1, 0, 5, 'x + 1 = 5') },
    ],
    rodadas: () => [[2, 1], [2, 1], [3, 1]].map(([a, c], i) => {
      const [x, b] = [inteiroEntre(2, 4), i + inteiroEntre(0, 1)];
      return conta(a, b, c, (a - c) * x + b);
    }),
  },
];

// ------------------------------------------------------------------ português

const frase = (texto: string, errada: string, certa: string, outras: string[], porque: string): Rodada => {
  const palavras = texto.split(' ');
  return { pede: 'Uma palavra desta frase está errada. Toque nela!', jogo: { tipo: 'caca', palavras, errada: palavras.findIndex((p) => p.replace(/[.,?!]/g, '') === errada), certa, outras }, porque };
};
const PORTUGUES: Licao[] = [
  {
    titulo: 'O verbo combina com quem faz',
    lembra: 'Um faz: canta. Dois ou mais fazem: cantam. "Nós" pede "-mos". "A gente" vale por um só.',
    folhas: [
      { texto: 'O verbo muda conforme quem faz a ação. Se é uma pessoa só, "a menina canta". Se são várias, "as meninas cantam".', pinta: (g) => (escreve(g, 'A menina cant', 270, 82, 34, GIZ.branco, 'right'), escreve(g, 'A', 274, 82, 40, GIZ.amarelo, 'left'), escreve(g, 'As meninas cant', 270, 160, 34, GIZ.branco, 'right'), escreve(g, 'AM', 274, 160, 40, GIZ.amarelo, 'left'), bolaDeGiz(g, 420, 80, 1), bolaDeGiz(g, 405, 158, 3)) },
      { texto: '"Nós" termina em -MOS: nós vamos, nós jogamos. "A gente" parece muitos, mas o verbo fica no singular: a gente vai, a gente joga.', pinta: (g) => (escreve(g, 'Nós va', 220, 82, 38, GIZ.branco, 'right'), escreve(g, 'MOS', 224, 82, 42, GIZ.amarelo, 'left'), escreve(g, 'A gente va', 220, 162, 38, GIZ.branco, 'right'), escreve(g, 'I', 224, 162, 42, GIZ.verde, 'left'), escreve(g, '= nós todos', 440, 82, 24, GIZ.azul), escreve(g, '= vale por um', 440, 162, 24, GIZ.azul)) },
    ],
    rodadas: () => tres([
      frase('Amanhã nós vai à praia bem cedo.', 'vai', 'vamos', ['vão', 'ir'], '"Nós" pede -mos: nós vamos.'),
      frase('As meninas joga bola na quadra.', 'joga', 'jogam', ['jogamos', 'jogar'], 'São várias meninas: elas jogam.'),
      frase('A gente vamos ao cinema hoje.', 'vamos', 'vai', ['vão', 'iremos'], '"A gente" vale por um só: a gente vai.'),
      frase('Os menino chegaram cedo na escola.', 'menino', 'meninos', ['meninas', 'menina'], 'Se é "os", são vários: os meninos.'),
      frase('Os pescador vendem peixe na praia.', 'pescador', 'pescadores', ['pescadora', 'pescadors'], 'Vários: os pescadores.'),
      frase('Meus amigos mora perto da lagoa.', 'mora', 'moram', ['moramos', 'morar'], 'São vários amigos: eles moram.'),
    ]),
  },
  {
    titulo: 'O acento muda a palavra',
    lembra: 'Leia em voz alta: a sílaba mais forte mostra onde vai o acento. Toda proparoxítona leva acento.',
    folhas: [
      { texto: 'O acento mostra qual pedaço da palavra é o mais forte. E pode mudar tudo: "sabia" é do verbo saber, "sabiá" é o passarinho!', pinta: (g) => (escreve(g, 'sabia', 150, 90, 44), escreve(g, '= saber', 150, 140, 24, GIZ.azul), escreve(g, 'sabi', 400, 90, 44, GIZ.branco, 'right'), escreve(g, 'á', 402, 90, 44, GIZ.amarelo, 'left'), escreve(g, '= passarinho', 400, 140, 24, GIZ.azul), risca(g, [[285, 40], [285, 190]])) },
      { texto: 'Dica de ouro: quando o pedaço forte é o antepenúltimo, SEMPRE leva acento. Olhem só: lâmpada, médico, música, ônibus.', pinta: (g) => ['LÂM pa da', 'MÉ di co', 'MÚ si ca', 'Ô ni bus'].forEach((p, i) => { const [f, ...r] = p.split(' '); const [x, y] = [160 + (i % 2) * 260, 85 + Math.floor(i / 2) * 80]; escreve(g, f, x - 5, y, 38, GIZ.amarelo, 'right'); escreve(g, r.join('-'), x + 3, y, 32, GIZ.branco, 'left'); }) },
    ],
    rodadas: () => tres([
      frase('O cafe da vovó é o melhor de todos.', 'cafe', 'café', ['cáfe', 'cafê'], 'O pedaço forte é o final, com som aberto: café.'),
      frase('Hoje o onibus atrasou de novo.', 'onibus', 'ônibus', ['onibús', 'oníbus'], 'Forte no antepenúltimo: ônibus.'),
      frase('Fortaleza e a capital do Ceará.', 'e', 'é', ['ê', 'eh'], '"É" do verbo ser leva acento. "E" sozinho só junta palavras.'),
      frase('Voce viu meu caderno de Português?', 'Voce', 'Você', ['Vocé', 'Vóce'], 'O som é fechado: circunflexo, você.'),
      frase('A lampada da sala queimou ontem.', 'lampada', 'lâmpada', ['lampáda', 'lampadá'], 'Forte no antepenúltimo: lâmpada.'),
      frase('Meu avo pesca no rio com minha avó.', 'avo', 'avô', ['ávo', 'avõ'], 'Avô com som fechado, avó com som aberto.'),
    ]),
  },
  {
    titulo: 'Mas ou mais? Há ou a?',
    lembra: '"Mais" é o contrário de "menos". "Mas" é igual a "porém". "Há dez anos" = "faz dez anos".',
    folhas: [
      { texto: 'MAIS é quantidade: o contrário de menos. MAS quer dizer porém. Na dúvida, troque: "Queria ir, PORÉM choveu". Deu certo? Então é "mas".', pinta: (g) => (escreve(g, 'MAIS', 150, 80, 46, GIZ.amarelo), escreve(g, '+  (o contrário de menos)', 150, 128, 20, GIZ.azul), escreve(g, 'MAS', 415, 80, 46, GIZ.verde), escreve(g, 'porém...', 415, 128, 24, GIZ.azul), risca(g, [[290, 35], [290, 195]])) },
      { texto: 'HÁ é tempo que já passou: "moro aqui há dez anos" é igual a "faz dez anos". E antes de verbo é EU, não mim: "para eu fazer".', pinta: (g) => (escreve(g, 'HÁ dez anos  =  FAZ dez anos', 280, 80, 30, GIZ.amarelo), escreve(g, 'para EU fazer', 280, 135, 30, GIZ.verde), escreve(g, '(mim não faz nada!)', 280, 175, 22, GIZ.rosa)) },
    ],
    rodadas: () => tres([
      frase('Eu queria jogar, mais choveu muito.', 'mais', 'mas', ['más', 'mais que'], 'Dá para trocar por "porém": é mas.'),
      frase('Quero mas uma tapioca, por favor.', 'mas', 'mais', ['más', 'máis'], 'É quantidade: mais uma tapioca.'),
      frase('Moro neste bairro a dez anos.', 'a', 'há', ['à', 'ah'], 'Tempo que passou = faz dez anos: há.'),
      frase('Ela trouxe um livro para mim ler.', 'mim', 'eu', ['me', 'migo'], 'Antes do verbo é eu: para eu ler.'),
      frase('Estudei muito, mais a prova foi difícil.', 'mais', 'mas', ['más', 'mas que'], 'Dá para trocar por "porém": é mas.'),
      frase('O jogo acabou a duas horas.', 'a', 'há', ['à', 'as'], 'Já passou: há duas horas.'),
    ]),
  },
];

// ------------------------------------------------------------------ inglês

const N = ['zero', 'one', 'two', 'three', 'four', 'five'];
const item = (id: string, ingles: string, nome: string, cor?: string): Coisa => ({ id, ingles, nome, cor });
const COMIDA = [item('pao', 'bread', 'pão'), item('suco', 'juice', 'suco'), item('leite', 'milk', 'leite'), item('ovo', 'egg', 'ovo'), item('banana', 'banana', 'banana'), item('agua', 'water', 'água')];
const ROUPA = [item('camisa', 'red shirt', 'camisa vermelha', '#d8323a'), item('camisa', 'blue shirt', 'camisa azul', '#2f6fd0'), item('camisa', 'yellow shirt', 'camisa amarela', '#f2c12e'), item('bone', 'red cap', 'boné vermelho', '#d8323a'), item('bone', 'green cap', 'boné verde', '#2f9a45'), item('bone', 'black cap', 'boné preto', '#26282c')];
const ESCOLAR = [item('livro', 'book', 'livro', '#2f8f7a'), item('caneta', 'pen', 'caneta'), item('bola', 'ball', 'bola'), item('chave', 'key', 'chave'), item('relogio', 'clock', 'relógio'), item('cadeira', 'chair', 'cadeira', '#c98a4a')];
const plural = (s: string, n: number) => (n > 1 && !['bread', 'juice', 'milk', 'water'].includes(s) ? `${s}s` : s);
function pedido(coisas: Coisa[], quantos: [number, number][], jeito: (l: string[]) => string): Rodada {
  const quais = tira(coisas.map((_, i) => i), quantos.length);
  const quer = coisas.map(() => 0);
  const l = quais.map((i, k) => {
    const n = (quer[i] = inteiroEntre(...quantos[k]));
    return `${N[n]} ${plural(coisas[i].ingles, n)}`;
  });
  return { pede: 'Um turista está pedindo. Toque no que ele quer e entregue:', jogo: { tipo: 'pedido', fala: jeito(l).replace(/(^|[!.?] )([a-z])/g, (t) => t.toUpperCase()), coisas, quer }, porque: `Ele pediu: ${quais.map((i) => `${quer[i]} × ${coisas[i].nome}`).join(', ')}.` };
}
const quadroDeCoisas = (l: Coisa[]) => (g: G) => l.slice(0, 6).forEach((c, i) => {
  const [x, y] = [100 + (i % 3) * 180, 52 + Math.floor(i / 3) * 104];
  coisa(g, c.id, x - 34, y - 36, 0.68, c.cor);
  escreve(g, c.ingles, x, y + 50, 24, GIZ.amarelo);
});
const numeros = (g: G) => N.slice(1).forEach((n, i) => (escreve(g, String(i + 1), 75 + i * 103, 82, 46, GIZ.amarelo), escreve(g, n, 75 + i * 103, 135, 28), escreve(g, ['uân', 'tu', 'fri', 'fór', 'fáiv'][i], 75 + i * 103, 172, 20, GIZ.azul)));
const INGLES: Licao[] = [
  {
    titulo: 'At the snack bar (na lanchonete)',
    lembra: 'bread = pão, juice = suco, milk = leite, egg = ovo, water = água. One = 1, two = 2, three = 3.',
    folhas: [
      { texto: 'Repitam comigo: bread, juice, milk, egg, banana, water. Com essas seis palavras ninguém passa fome em Nova Iorque!', pinta: quadroDeCoisas(COMIDA) },
      { texto: 'Os números de um a cinco. "Please" é por favor e "thank you" é obrigado. "Two eggs, please" = dois ovos, por favor.', pinta: numeros },
    ],
    rodadas: () => [pedido(COMIDA, [[1, 3]], ([a]) => `Hello! ${a}, please.`), pedido(COMIDA, [[1, 3], [1, 2]], ([a, b]) => `I want ${a} and ${b}, please.`), pedido(COMIDA, [[2, 4], [1, 3], [1, 2]], ([a, b, c]) => `Good morning! ${a}, ${b} and ${c}.`)],
  },
  {
    titulo: 'Colors and clothes (cores e roupas)',
    lembra: 'Em inglês a cor vem ANTES: red shirt = camisa vermelha. Cap = boné. Black = preto, green = verde.',
    folhas: [
      { texto: 'As cores: red é vermelho, blue é azul, green é verde, yellow é amarelo e black é preto.', pinta: (g) => ([['red', '#e2505a'], ['blue', '#5a9af0'], ['green', '#5fc070'], ['yellow', '#ffd866'], ['black', '#101214']] as const).forEach(([n, c], i) => { g.fillStyle = c; g.beginPath(); g.arc(75 + i * 103, 90, 34, 0, 7); g.fill(); g.strokeStyle = GIZ.branco; g.lineWidth = 3; g.stroke(); escreve(g, n, 75 + i * 103, 160, 28); }) },
      { texto: 'Atenção: em inglês a cor vem ANTES da coisa. Camisa vermelha é "red shirt". Boné verde é "green cap".', pinta: (g) => (coisa(g, 'camisa', 60, 30, 1.2, '#d8323a'), escreve(g, 'red shirt', 120, 190, 32, GIZ.amarelo), coisa(g, 'bone', 360, 30, 1.2, '#2f9a45'), escreve(g, 'green cap', 420, 190, 32, GIZ.amarelo)) },
    ],
    rodadas: () => [pedido(ROUPA, [[1, 1]], ([a]) => `I'm looking for ${a}.`), pedido(ROUPA, [[1, 2], [1, 1]], ([a, b]) => `I need ${a} and ${b}.`), pedido(ROUPA, [[1, 2], [1, 2], [1, 1]], ([a, b, c]) => `${a}, ${b} and ${c}, please!`)],
  },
  {
    titulo: 'In the classroom (na sala de aula)',
    lembra: 'book = livro, pen = caneta, ball = bola, key = chave, clock = relógio, chair = cadeira. Mais de um: põe S.',
    folhas: [
      { texto: 'O que tem na sala? Book, pen, ball, key, clock e chair. Olhem o desenho e repitam.', pinta: quadroDeCoisas(ESCOLAR) },
      { texto: 'Mais de um? Quase sempre é só pôr um S no fim: one book, two books. One key, four keys.', pinta: (g) => (coisa(g, 'livro', 70, 40, 0.9, '#2f8f7a'), escreve(g, 'one book', 115, 180, 28), coisa(g, 'livro', 330, 40, 0.9, '#2f8f7a'), coisa(g, 'livro', 420, 40, 0.9, '#c0502e'), escreve(g, 'two book', 440, 180, 28, GIZ.branco, 'right'), escreve(g, 'S', 442, 180, 36, GIZ.amarelo, 'left')) },
    ],
    rodadas: () => [pedido(ESCOLAR, [[2, 4]], ([a]) => `Can you bring me ${a}?`), pedido(ESCOLAR, [[1, 3], [2, 3]], ([a, b]) => `The teacher needs ${a} and ${b}.`), pedido(ESCOLAR, [[1, 4], [1, 3], [1, 2]], ([a, b, c]) => `We have ${a}, ${b} and ${c}.`)],
  },
];

// ------------------------------------------------------------------ história

const linhaDoTempo = (l: [number, string][], porque: string): Rodada => ({ pede: 'Toque nos acontecimentos na ordem, do mais antigo ao mais novo:', jogo: { tipo: 'ordena', fatos: embaralha(l) }, porque });
const historia = (titulo: string, lembra: string, a: [string, [number, string][]], b: [string, [number, string][]], porque: string): Licao => {
  const todos = [...a[1], ...b[1]];
  return {
    titulo, lembra,
    folhas: [{ texto: a[0], pinta: (g) => faixaDoTempo(g, a[1]) }, { texto: b[0], pinta: (g) => faixaDoTempo(g, b[1]) }],
    rodadas: () => [tira(todos, 3), tira(todos, 3), tira(todos, 4)].map((l) => linhaDoTempo(l, porque)),
  };
};
const HISTORIA: Licao[] = [
  historia('Do descobrimento à República', 'Primeiro os portugueses (1500), depois a Independência (1822), a abolição (1888) e a República (1889).',
    ['Os povos indígenas já viviam aqui quando os portugueses chegaram, em 1500. Em 1822, Dom Pedro I declarou a Independência. Em 1808 a família real tinha fugido para o Rio.', [[1500, 'Chegada dos portugueses'], [1808, 'A família real vem para o Rio'], [1822, 'Independência do Brasil']]],
    ['A Lei Áurea acabou com a escravidão em 1888. No ano seguinte, em 1889, o Marechal Deodoro proclamou a República e o imperador foi embora.', [[1888, 'Lei Áurea: fim da escravidão'], [1889, 'Proclamação da República']]],
    '1500 portugueses, 1808 família real, 1822 Independência, 1888 abolição, 1889 República.'),
  historia('A história do Ceará', 'O forte holandês vem antes da vila. Os jangadeiros pararam o porto antes da abolição no Ceará.',
    ['Fortaleza cresceu em volta de um forte feito pelos holandeses, em 1649. Virou vila em 1726. Em 1877 começou a Grande Seca, que empurrou muita gente do sertão para a cidade.', [[1649, 'Holandeses fazem o forte'], [1726, 'Fortaleza vira vila'], [1877, 'Começa a Grande Seca']]],
    ['Em 1881, os jangadeiros, com o Dragão do Mar, pararam o porto: ninguém embarcava mais escravizados. Em 1884 o Ceará acabou com a escravidão, quatro anos antes do Brasil!', [[1881, 'Greve dos jangadeiros'], [1884, 'Fim da escravidão no Ceará']]],
    '1649 forte, 1726 vila, 1877 Grande Seca, 1881 jangadeiros, 1884 abolição no Ceará.'),
  historia('O Brasil dos nossos avós', 'Getúlio (1930), primeira Copa (1958), Brasília (1960), Constituição (1988), Real (1994).',
    ['Em 1930 Getúlio Vargas virou presidente. Em 1958 o Brasil ganhou a primeira Copa. Em 1960 a capital saiu do Rio e foi para Brasília, novinha em folha.', [[1930, 'Getúlio Vargas no poder'], [1958, 'Primeira Copa do Mundo'], [1960, 'Inauguração de Brasília']]],
    ['Em 1988 saiu a Constituição, que garante escola e saúde para todos. E em 1994 nasceu o Real, o dinheiro que está no bolso de vocês.', [[1988, 'Nova Constituição'], [1994, 'Nasce o Real']]],
    '1930 Getúlio, 1958 Copa, 1960 Brasília, 1988 Constituição, 1994 Real.'),
];

// ------------------------------------------------------------------ geografia

/** Tamanho do mapa do jogo, em quarteirões. */
export const MAPA: [number, number] = [7, 5];
const LADOS: Record<string, [number, number]> = { norte: [0, -1], sul: [0, 1], leste: [1, 0], oeste: [-1, 0] };
function passeio(pernas: number, diz: (lado: string, n: number) => string): Rodada {
  for (;;) {
    const de: [number, number] = [inteiroEntre(0, MAPA[0] - 1), inteiroEntre(0, MAPA[1] - 1)];
    let [x, y] = de;
    let antes = '';
    const l: string[] = [];
    for (let i = 0; i < pernas; i++) {
      const lado = embaralha(Object.keys(LADOS)).find((k) => {
        const [dx, dy] = LADOS[k];
        return (!antes || !LADOS[antes][0] !== !dx) && x + dx * 2 >= 0 && x + dx * 2 < MAPA[0] && y + dy * 2 >= 0 && y + dy * 2 < MAPA[1];
      });
      if (!lado) break;
      const [dx, dy] = LADOS[lado];
      let n = inteiroEntre(1, 3);
      while (x + dx * n < 0 || x + dx * n >= MAPA[0] || y + dy * n < 0 || y + dy * n >= MAPA[1]) n--;
      [x, y, antes] = [x + dx * n, y + dy * n, lado];
      l.push(diz(lado, n));
    }
    if (l.length < pernas || (x === de[0] && y === de[1])) continue;
    return { pede: `Ande ${l.join(', depois ')}. Aí toque em "Cheguei".`, jogo: { tipo: 'mapa', de, ate: [x, y], coordenadas: false }, porque: 'No mapa: norte é para cima, sul para baixo, leste para a direita e oeste para a esquerda.' };
  }
}
const quadras = (n: number) => `${n} ${n > 1 ? 'quadras' : 'quadra'}`;
const GEOGRAFIA: Licao[] = [
  {
    titulo: 'A rosa dos ventos',
    lembra: 'Norte para cima, sul para baixo, leste para a direita, oeste para a esquerda.',
    folhas: [
      { texto: 'Todo mapa tem uma rosa dos ventos. Quase sempre o NORTE fica em cima. Aí o SUL é embaixo, o LESTE à direita e o OESTE à esquerda.', pinta: (g) => rosa(g, 280, 112, 78) },
      { texto: 'Com ela a gente explica qualquer caminho: "ande 2 quadras para o leste e depois 1 para o norte". Conte as quadras com o dedo!', pinta: (g) => (mapa(g, [1, 3], [1, 3], false), seta(g, 202, 167, 288, 167, '#c0201e'), seta(g, 292, 160, 292, 132, '#c0201e')) },
    ],
    rodadas: () => [1, 2, 3].map((n) => passeio(n, (l, k) => `${quadras(k)} para o ${l}`)),
  },
  {
    titulo: 'O sol é uma bússola',
    lembra: 'O sol NASCE no leste (direita do mapa) e se PÕE no oeste (esquerda).',
    folhas: [
      { texto: 'Perdeu o caminho? Olhe o sol! Ele nasce no LESTE. Em Fortaleza, no fim da tarde, ele se põe no OESTE.', pinta: (g) => { for (const [x, n, d] of [[120, 'OESTE', 'se põe'], [440, 'LESTE', 'nasce']] as const) { g.fillStyle = x < 200 ? '#ff9a5a' : GIZ.amarelo; g.beginPath(); g.arc(x, 130, 38, Math.PI, 0); g.fill(); escreve(g, n, x, 170, 28); escreve(g, d, x, 200, 22, GIZ.azul); } risca(g, [[40, 130], [520, 130]]); g.setLineDash([8, 8]); g.beginPath(); g.arc(280, 260, 205, -2.45, -0.7); g.strokeStyle = GIZ.amarelo; g.stroke(); g.setLineDash([]); } },
      { texto: 'Abra os braços: aponte o braço DIREITO para onde o sol nasce. O oeste fica no esquerdo, o norte na sua frente e o sul nas costas.', pinta: (g) => (bolaDeGiz(g, 280, 118, 1, 1.7), seta(g, 325, 118, 420, 118, GIZ.amarelo), escreve(g, 'LESTE', 470, 118, 26), seta(g, 235, 118, 140, 118, GIZ.azul), escreve(g, 'OESTE', 88, 118, 26), escreve(g, 'NORTE (na frente)', 280, 32, 24), escreve(g, 'SUL (nas costas)', 280, 206, 24)) },
    ],
    rodadas: () => [1, 2, 3].map((n) => passeio(n, (l, k) => `${quadras(k)} para ${l === 'leste' ? 'onde o sol nasce' : l === 'oeste' ? 'onde o sol se põe' : `o ${l}`}`)),
  },
  {
    titulo: 'Letra e número: coordenadas',
    lembra: 'Primeiro a letra (a coluna, de lado), depois o número (a linha, de cima para baixo).',
    folhas: [
      { texto: 'Mapa grande tem letras em cima e números do lado. Cada lugar tem um endereço: primeiro a LETRA, depois o NÚMERO.', pinta: (g) => mapa(g, null, [3, 1], true) },
      { texto: 'O X está em D2: desça da letra D até a linha do número 2. É igual a batalha naval e à latitude e longitude do globo!', pinta: (g) => (mapa(g, null, [3, 1], true), seta(g, 292, 34, 292, 74, '#1f5fb0'), seta(g, 96, 91, 270, 91, '#1f5fb0')) },
    ],
    rodadas: () => Array.from({ length: 3 }, () => {
      const [de, ate] = tira(Array.from({ length: MAPA[0] * MAPA[1] }, (_, i) => [i % MAPA[0], Math.floor(i / MAPA[0])] as [number, number]), 2);
      const nome = `${'ABCDEFG'[ate[0]]}${ate[1] + 1}`;
      return { pede: `Leve o bonequinho até ${nome} e toque em "Cheguei".`, jogo: { tipo: 'mapa', de, ate, coordenadas: true }, porque: `${nome}: coluna ${nome[0]}, linha ${nome[1]}.` } as Rodada;
    }),
  },
];

// ------------------------------------------------------------------ artes

const AZUL = { nome: 'Azul', cor: '#1f5fd0' };
const VERMELHO = { nome: 'Vermelho', cor: '#dc2430' };
const AMARELO = { nome: 'Amarelo', cor: '#f8d410' };
const BRANCO = { nome: 'Branco', cor: '#ffffff' };
const PRETO = { nome: 'Preto', cor: '#181818' };
const tinta = (nome: string, potes: { nome: string; cor: string }[], certa: number[]): Rodada => ({ pede: `Misture as tintas para fazer ${nome}:`, jogo: { tipo: 'mistura', potes, certa }, porque: `${nome[0].toUpperCase()}${nome.slice(1)}: ${certa.map((n, i) => (n ? `${n} de ${potes[i].nome.toLowerCase()}` : '')).filter(Boolean).join(' + ')}.` });
const mancha = (g: G, x: number, c: string, n: string) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i <= 24; i++) { const a = i * 0.2618; const r = 36 + Math.sin(i * 2.3) * 4; g.lineTo(x + Math.cos(a) * r, 92 + Math.sin(a) * r); } g.fill(); escreve(g, n, x, 162, 22); };
const receita = (l: [string, string][]) => (g: G) => { const k = 560 / l.length; l.forEach(([c, n], i) => (mancha(g, k * (i + 0.5), c, n), i && escreve(g, i === l.length - 1 ? '=' : '+', k * i, 92, 40, GIZ.amarelo))); };
const ARTES: Licao[] = [
  {
    titulo: 'Três cores fazem o resto',
    lembra: 'Azul + amarelo = verde. Vermelho + amarelo = laranja. Azul + vermelho = roxo.',
    folhas: [
      { texto: 'Azul, vermelho e amarelo são as cores PRIMÁRIAS da tinta: não dá para fazer elas misturando. Mas elas fazem todas as outras!', pinta: receita([[AZUL.cor, 'azul'], [AMARELO.cor, 'amarelo'], ['#57a236', 'verde!']]) },
      { texto: 'Vermelho com amarelo dá laranja. Azul com vermelho dá roxo. Partes iguais dão a cor bem no meio.', pinta: receita([[VERMELHO.cor, 'vermelho'], [AMARELO.cor, 'amarelo'], ['#ea5a18', 'laranja!']]) },
    ],
    rodadas: () => embaralha([tinta('verde', [AZUL, VERMELHO, AMARELO], [1, 0, 1]), tinta('laranja', [AZUL, VERMELHO, AMARELO], [0, 1, 1]), tinta('roxo', [AZUL, VERMELHO, AMARELO], [1, 1, 0])]),
  },
  {
    titulo: 'Clarear e escurecer',
    lembra: 'Branco clareia, preto escurece. Vermelho + 2 de branco = rosa. Preto só um pouquinho!',
    folhas: [
      { texto: 'Pôr BRANCO clareia a cor: vermelho com branco vira rosa. Quanto mais branco, mais clarinho.', pinta: receita([[VERMELHO.cor, 'vermelho'], ['#ffffff', '2 brancos'], ['#f3a4a9', 'rosa!']]) },
      { texto: 'Pôr PRETO escurece. Mas cuidado: o preto é forte. Uma parte de preto para duas de azul já dá azul-marinho.', pinta: receita([[AZUL.cor, '2 azuis'], [PRETO.cor, 'preto'], ['#1c3d69', 'azul-marinho!']]) },
    ],
    rodadas: () => tres([tinta('rosa', [VERMELHO, BRANCO, PRETO], [1, 2, 0]), tinta('azul-céu', [AZUL, BRANCO, PRETO], [1, 2, 0]), tinta('azul-marinho', [AZUL, BRANCO, PRETO], [2, 0, 1]), tinta('vinho', [VERMELHO, BRANCO, PRETO], [2, 0, 1])]),
  },
  {
    titulo: 'As cores do sertão',
    lembra: 'Marrom de barro: as três primárias juntas, com mais amarelo e vermelho. Verde de cacto: 2 de amarelo e 1 de azul.',
    folhas: [
      { texto: 'Mude as partes e a cor muda. Duas de amarelo para uma de azul dá um verde claro de folha nova.', pinta: receita([[AMARELO.cor, '2 amarelos'], [AZUL.cor, '1 azul'], ['#80a321', 'verde-folha!']]) },
      { texto: 'E as três primárias juntas dão marrom, a cor do barro das nossas panelas e das casas de taipa.', pinta: receita([[VERMELHO.cor, '2 verm.'], [AMARELO.cor, '2 amar.'], [AZUL.cor, '1 azul'], ['#9a5627', 'barro!']]) },
    ],
    rodadas: () => [tinta('verde-folha', [AZUL, VERMELHO, AMARELO], [1, 0, 2]), tinta('laranja do pôr do sol', [AZUL, VERMELHO, AMARELO], [0, 1, 2]), tinta('marrom de barro', [AZUL, VERMELHO, AMARELO], [1, 2, 2])],
  },
];

// ------------------------------------------------------------------ química

type Mol = Pick<Extract<Jogo, { tipo: 'molecula' }>, 'atomos' | 'liga'>;
const MOLECULAS: Record<string, Mol> = {
  agua: { atomos: [['O', 280, 80], ['H', 190, 150], ['H', 370, 150]], liga: [[0, 1, 1], [0, 2, 1]] },
  gas: { atomos: [['O', 160, 115], ['C', 280, 115], ['O', 400, 115]], liga: [[0, 1, 2], [1, 2, 2]] },
  oxigenio: { atomos: [['O', 215, 115], ['O', 345, 115]], liga: [[0, 1, 2]] },
  metano: { atomos: [['C', 280, 115], ['H', 170, 115], ['H', 390, 115], ['H', 280, 32], ['H', 280, 198]], liga: [[0, 1, 1], [0, 2, 1], [0, 3, 1], [0, 4, 1]] },
  amonia: { atomos: [['N', 280, 85], ['H', 170, 140], ['H', 280, 192], ['H', 390, 140]], liga: [[0, 1, 1], [0, 2, 1], [0, 3, 1]] },
  oxigenada: { atomos: [['H', 120, 80], ['O', 225, 130], ['O', 335, 100], ['H', 440, 150]], liga: [[0, 1, 1], [1, 2, 1], [2, 3, 1]] },
  alcool: { atomos: [['H', 95, 115], ['C', 190, 115], ['C', 300, 115], ['O', 405, 115], ['H', 490, 115], ['H', 190, 35], ['H', 190, 195], ['H', 300, 35], ['H', 300, 195]], liga: [[0, 1, 1], [1, 2, 1], [2, 3, 1], [3, 4, 1], [1, 5, 1], [1, 6, 1], [2, 7, 1], [2, 8, 1]] },
  acetileno: { atomos: [['H', 95, 115], ['C', 215, 115], ['C', 345, 115], ['H', 465, 115]], liga: [[0, 1, 1], [1, 2, 3], [2, 3, 1]] },
};
const monta = (id: string, nome: string, formula: string, paleta: string[], porque: string): Rodada => ({ pede: `Monte ${nome} (${formula}): escolha o átomo e toque na bolinha vazia.`, jogo: { tipo: 'molecula', ...MOLECULAS[id], paleta }, porque });
const desenhaMol = (id: string, nome: string) => (g: G) => (molecula(g, MOLECULAS[id].atomos, MOLECULAS[id].liga, () => true), escreve(g, nome, 500, 26, 22, GIZ.amarelo, 'right'));
const maos = (g: G) => (['H', 'O', 'N', 'C'] as const).forEach((a, i) => {
  const x = 85 + i * 130;
  const n = i + 1;
  g.strokeStyle = GIZ.amarelo;
  g.lineWidth = 5;
  for (let k = 0; k < n; k++) { const q = -Math.PI / 2 + (k * 2 * Math.PI) / n; g.beginPath(); g.moveTo(x + Math.cos(q) * 24, 95 + Math.sin(q) * 24); g.lineTo(x + Math.cos(q) * 48, 95 + Math.sin(q) * 48); g.stroke(); }
  molecula(g, [[a, x, 95]], [], () => true);
  escreve(g, `${n} ${n > 1 ? 'mãos' : 'mão'}`, x, 176, 24);
});
const QUIMICA: Licao[] = [
  {
    titulo: 'Os átomos se dão as mãos',
    lembra: 'H tem 1 mão, O tem 2, N tem 3 e C tem 4. Conte os risquinhos que chegam em cada bolinha!',
    folhas: [
      { texto: 'Tudo é feito de átomos, e eles se seguram pelas "mãos". O hidrogênio (H) tem 1, o oxigênio (O) tem 2, o nitrogênio (N) tem 3 e o carbono (C) tem 4.', pinta: maos },
      { texto: 'Na água, H₂O, o oxigênio dá uma mão para cada hidrogênio. Um risquinho = uma mão dada. Dois risquinhos = duas mãos.', pinta: desenhaMol('agua', 'água · H₂O') },
    ],
    rodadas: () => [monta('agua', 'a água', 'H₂O', ['H', 'O', 'C'], 'Um O no meio, segurando dois H.'), monta('oxigenio', 'o oxigênio do ar', 'O₂', ['H', 'O', 'N'], 'Dois O se seguram com as duas mãos.'), monta('gas', 'o gás carbônico', 'CO₂', ['H', 'O', 'C'], 'O C usa as 4 mãos: duas para cada O.')],
  },
  {
    titulo: 'Hidrogênio por todo lado',
    lembra: 'Quem tem mais mãos fica no meio: C segura 4 H, N segura 3 H, O segura 2 H.',
    folhas: [
      { texto: 'O carbono tem 4 mãos: segura quatro H e vira metano, o gás natural que move carro. Quem tem mais mãos fica no meio.', pinta: desenhaMol('metano', 'metano · CH₄') },
      { texto: 'O nitrogênio tem 3 mãos: com três H vira amônia, aquele cheiro forte de produto de limpeza.', pinta: desenhaMol('amonia', 'amônia · NH₃') },
    ],
    rodadas: () => embaralha([monta('metano', 'o metano', 'CH₄', ['H', 'O', 'C'], 'C no meio, com quatro H em volta.'), monta('amonia', 'a amônia', 'NH₃', ['H', 'N', 'C'], 'N no meio, com três H.'), monta('agua', 'a água', 'H₂O', ['H', 'O', 'N'], 'O no meio, com dois H.')]),
  },
  {
    titulo: 'Moléculas do dia a dia',
    lembra: 'Conte os risquinhos: 1 é H, 2 é O, 4 é C.',
    folhas: [
      { texto: 'A água oxigenada, do curativo, tem um O a mais: H₂O₂. Os dois O se dão as mãos no meio e cada um segura um H.', pinta: desenhaMol('oxigenada', 'água oxigenada · H₂O₂') },
      { texto: 'O álcool do posto e da limpeza é o etanol. Conte: cada C tem 4 risquinhos, o O tem 2 e cada H tem só 1.', pinta: desenhaMol('alcool', 'álcool · C₂H₆O') },
    ],
    rodadas: () => [monta('oxigenada', 'a água oxigenada', 'H₂O₂', ['H', 'O', 'C'], 'H, O, O, H: cada O com duas mãos ocupadas.'), monta('acetileno', 'o gás do maçarico', 'C₂H₂', ['H', 'O', 'C'], 'Os dois C se seguram com três mãos e sobra uma para cada H.'), monta('alcool', 'o álcool', 'C₂H₆O', ['H', 'O', 'C'], 'Dois C no meio, o O na ponta, e H em volta.')],
  },
];

// ------------------------------------------------------------------ física

const arremesso = (alvo: number, alto: number, lua = false, muro = 0): Rodada => ({
  pede: `${lua ? 'Agora na LUA, com a gravidade fraquinha. ' : ''}Puxe da bola para mirar e solte${muro ? ', por cima do muro' : ''}. Você tem 3 bolas.`,
  jogo: { tipo: 'lanca', alvo, alto, lua, muro },
  porque: lua ? 'Na Lua a bola cai seis vezes mais devagar: pouca força já basta.' : muro ? 'Com obstáculo, mire mais alto: a bola sobe antes e desce depois.' : 'Mais força vai mais longe. Perto de 45 graus é onde rende mais.',
});
const FISICA: Licao[] = [
  {
    titulo: 'Arremesso: ângulo e força',
    lembra: 'O ângulo de 45 graus é o que leva mais longe. Se passou, menos força. Se faltou, mais força.',
    folhas: [
      { texto: 'Toda bola jogada faz uma curva chamada PARÁBOLA: sobe enquanto tem embalo e cai por causa da gravidade.', pinta: (g) => joga(g, [[0.8, 330]], 400, 95, 0, false) },
      { texto: 'Muito baixo ela cai logo; muito alto ela sobe e volta. Perto de 45 GRAUS, no meio do caminho, é onde ela vai mais longe.', pinta: (g) => (joga(g, [[0.35, 330], [0.785, 330], [1.25, 330]], 0, 0, 0, false), escreve(g, '45°', 330, 60, 28, GIZ.amarelo)) },
    ],
    rodadas: () => [arremesso(inteiroEntre(270, 310), 95), arremesso(inteiroEntre(350, 400), 80), arremesso(inteiroEntre(430, 470), 110)],
  },
  {
    titulo: 'Gravidade: aqui e na Lua',
    lembra: 'Na Lua a gravidade é seis vezes mais fraca. Jogue bem mais fraquinho!',
    folhas: [
      { texto: 'A GRAVIDADE puxa tudo para o chão. Na Terra ela é forte: a bola volta logo.', pinta: (g) => joga(g, [[0.9, 330]], 0, 0, 0, false) },
      { texto: 'Na LUA ela é seis vezes mais fraca. A mesma jogada iria parar lá longe. Um astronauta pula como se fosse de mola!', pinta: (g) => joga(g, [[0.9, 175]], 0, 0, 0, true) },
    ],
    rodadas: () => [arremesso(inteiroEntre(300, 360), 90), arremesso(inteiroEntre(300, 360), 90, true), arremesso(inteiroEntre(400, 460), 105, true)],
  },
  {
    titulo: 'Por cima do muro',
    lembra: 'Mais alto passa o muro, mas pede mais força para chegar.',
    folhas: [
      { texto: 'E se tiver um muro no caminho? Aumente o ÂNGULO: a bola sobe mais antes de cair.', pinta: (g) => joga(g, [[1.05, 340]], 390, 95, 235, false) },
      { texto: 'Só que subir gasta embalo: com ângulo maior, precisa de mais FORÇA para chegar no mesmo lugar.', pinta: (g) => (joga(g, [[0.6, 300], [1.05, 340]], 390, 95, 235, false), escreve(g, 'bateu!', 180, 150, 22, GIZ.rosa)) },
    ],
    rodadas: () => [arremesso(inteiroEntre(330, 360), 95, false, 210), arremesso(inteiroEntre(380, 420), 85, false, 250), arremesso(inteiroEntre(430, 460), 100, false, 200)],
  },
];

// ------------------------------------------------------------------ biologia

const onde = (cena: 'corpo' | 'planta', pede: string, certo: string, porque: string): Rodada => ({ pede, jogo: { tipo: 'aponta', cena, certos: [certo] }, porque });
const BIOLOGIA: Licao[] = [
  {
    titulo: 'A equipe dentro do corpo',
    lembra: 'Cérebro manda, pulmões respiram, coração bombeia, estômago amassa a comida, intestino aproveita.',
    folhas: [
      { texto: 'Seu corpo é uma equipe. O CÉREBRO manda em tudo. Os PULMÕES pegam o oxigênio do ar. O CORAÇÃO bombeia o sangue que leva ele para o corpo todo.', pinta: (g) => corpo(g, ['cerebro', 'pulmao', 'coracao']) },
      { texto: 'O ESTÔMAGO amassa e mistura a comida. Depois o INTESTINO, um tubo de sete metros todo enrolado, tira dela o que presta.', pinta: (g) => corpo(g, ['estomago', 'intestino']) },
    ],
    rodadas: () => tres([
      onde('corpo', 'Quem bombeia o sangue para o corpo todo? Toque nele!', 'coracao', 'O coração: bate umas cem mil vezes por dia.'),
      onde('corpo', 'Quem pega o oxigênio do ar? Toque nele!', 'pulmao', 'Os pulmões: por isso ficam no peito, junto do coração.'),
      onde('corpo', 'Quem manda em tudo, até no soluço? Toque nele!', 'cerebro', 'O cérebro, bem protegido pelo crânio.'),
      onde('corpo', 'Onde a comida é amassada e misturada? Toque lá!', 'estomago', 'No estômago, com um ácido bem forte.'),
      onde('corpo', 'Quem aproveita o que presta da comida? Toque nele!', 'intestino', 'O intestino: sete metros de tubo enrolado.'),
    ]),
  },
  {
    titulo: 'A planta trabalha',
    lembra: 'Raiz bebe, caule transporta, folha faz comida com o sol, flor chama as abelhas, fruto guarda a semente.',
    folhas: [
      { texto: 'A RAIZ bebe a água do chão. O CAULE leva para cima. A FOLHA usa a luz do sol para fazer o alimento: é a FOTOSSÍNTESE.', pinta: (g) => planta(g, ['raiz', 'caule', 'folha']) },
      { texto: 'A FLOR, colorida e cheirosa, chama as abelhas. Depois ela vira FRUTO, que guarda e protege a SEMENTE. Caju é assim!', pinta: (g) => planta(g, ['flor', 'fruto']) },
    ],
    rodadas: () => tres([
      onde('planta', 'Quem faz a comida da planta com a luz do sol? Toque nela!', 'folha', 'A folha, na fotossíntese.'),
      onde('planta', 'Quem bebe a água do chão? Toque nela!', 'raiz', 'A raiz. Ela também segura a planta em pé.'),
      onde('planta', 'Quem leva a água lá para cima? Toque nele!', 'caule', 'O caule, como um canudo.'),
      onde('planta', 'Quem chama as abelhas? Toque nela!', 'flor', 'A flor, com cor e cheiro.'),
      onde('planta', 'Quem guarda a semente? Toque nele!', 'fruto', 'O fruto, que protege a semente.'),
    ]),
  },
  {
    titulo: 'Guerra ao mosquito da dengue',
    lembra: 'O mosquito põe ovo em água PARADA e descoberta: pneu, garrafa em pé, pratinho de vaso, caixa sem tampa.',
    folhas: [
      { texto: 'O mosquito da dengue põe os ovos em ÁGUA PARADA. Em uma semana os ovos viram mosquito. Sem água parada, sem mosquito!', pinta: (g) => (['ovo', 'larva', 'casulo', 'mosquito'] as const).forEach((n, i) => { const x = 85 + i * 130; quintal.fase(g, i, x, 95); escreve(g, n, x, 170, 24); if (i) seta(g, x - 88, 95, x - 52, 95, GIZ.amarelo); }) },
      { texto: 'Garrafa se guarda de boca para BAIXO, caixa d\'água TAMPADA, pratinho de vaso com areia e pneu debaixo do telhado.', pinta: (g) => (quintal.coisa(g, 'garrafaCerta', 150, 170), quintal.coisa(g, 'caixaCerta', 300, 170), quintal.coisa(g, 'baldeCerto', 440, 170), escreve(g, 'assim, sim!', 280, 34, 28, GIZ.verde)) },
    ],
    rodadas: () => ([['pneu', 'garrafa'], ['caixa', 'prato'], ['pneu', 'prato', 'garrafa']]).map((certos) => ({ pede: `Tem ${certos.length} lugares com água parada neste quintal. Ache todos antes do mosquito!`, jogo: { tipo: 'aponta', cena: 'quintal', certos }, porque: 'Água parada e descoberta vira berço de mosquito. Virar, tampar ou jogar fora!' } as Rodada)),
  },
];

export const AULAS: Record<Materia, Licao[]> = { matematica: MATEMATICA, portugues: PORTUGUES, ingles: INGLES, historia: HISTORIA, geografia: GEOGRAFIA, artes: ARTES, quimica: QUIMICA, fisica: FISICA, biologia: BIOLOGIA };
