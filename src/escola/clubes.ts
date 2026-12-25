import type { Licao, Rodada } from './aulas';
import { GIZ, escreve, quebra, risca, seta, type G } from './lousa';
import { embaralha, inteiroEntre, tira } from './sorte';
import { circuito, garrafa, vulcao } from './desenhosDosClubes';

/**
 * Os encontros dos clubes: cada um tem três, que se revezam. Como nas aulas, primeiro vem a explicação
 * e depois três rodadas de brincadeira. As histórias e os versos são nossos.
 */

// ------------------------------------------------------------------ clube do livro

const livroAberto = (g: G, a: string, b: string) => {
  g.fillStyle = '#f7f1dc';
  g.beginPath();
  g.roundRect(50, 26, 225, 178, 8);
  g.roundRect(285, 26, 225, 178, 8);
  g.fill();
  risca(g, [[280, 24], [280, 208]], '#8a5a34', 8);
  quebra(g, a, 162, 66, 195, 28, '#2a2a24');
  quebra(g, b, 397, 66, 195, 28, '#2a2a24');
};
const ler = (texto: string, fortes: number[], porque: string): Rodada => ({ pede: 'Leia em voz alta: toque quando a palavra AMARELA passar pelo arco.', jogo: { tipo: 'leitura', palavras: texto.split(' '), fortes }, porque });
const rima = (versos: string[], falta: number, certa: string, outras: string[], porque: string): Rodada => ({ pede: 'Complete o cordel com a palavra que RIMA e faz sentido.', jogo: { tipo: 'cordel', versos, falta, certa, outras }, porque });
const historia = (partes: string[], porque: string): Rodada => ({ pede: 'As páginas caíram no chão! Ponha a história na ordem.', jogo: { tipo: 'ordena', historia: true, fatos: embaralha(partes.map((t, i): [number, string] => [i + 1, t])) }, porque });

const LIVRO: Licao[] = [
  {
    titulo: 'Ler em voz alta',
    lembra: 'Não corra: espere a palavra amarela entrar no arco e toque.',
    folhas: [
      { texto: 'Hoje cada um lê um pedaço em voz alta. Ler bem não é ler depressa: é dar força nas palavras que contam a história.', pinta: (g) => livroAberto(g, 'A lua SUBIU no morro...', '...e o cachorro LATIU!') },
      { texto: 'As palavras vão passando da direita para a esquerda. Quando a AMARELA chegar no arco, toque na tela (ou Espaço). As brancas você deixa passar.', pinta: (g) => (g.beginPath(), g.arc(150, 110, 44, 0, 7), (g.strokeStyle = GIZ.azul), (g.lineWidth = 5), g.stroke(), escreve(g, 'LUA', 150, 112, 38, GIZ.amarelo), escreve(g, 'no', 300, 112, 34), escreve(g, 'morro', 420, 112, 34), seta(g, 480, 170, 340, 170, GIZ.verde), escreve(g, 'toque agora!', 150, 190, 24, GIZ.amarelo)) },
    ],
    rodadas: () => tira([
      ler('A noite caiu na rua e o poste piscou três vezes . Dona Zefa fechou a janela e rezou baixinho', [1, 2, 6, 7, 13, 15, 17], 'Nome de coisa e ação pedem mais voz: noite, caiu, piscou.'),
      ler('O jangadeiro olhou o mar e viu o vento virar . Puxou a vela com força e gritou pro filho segura', [1, 2, 4, 8, 9, 11, 13, 16, 19], 'As ações puxam a cena: olhou, virar, puxou, gritou.'),
      ler('O bode comeu a prova do professor e ainda pediu a tarefa . A turma riu tanto que caiu da cadeira', [1, 2, 4, 9, 11, 14, 15, 18], 'História engraçada precisa de pausa: a graça vem na palavra forte.'),
      ler('Na feira tem caju tem coentro tem grito tem sanfona . Só não tem silêncio nem lugar vazio', [1, 3, 5, 7, 9, 13, 16], 'Quando a palavra se repete, quem ganha força é a que vem depois.'),
    ], 3),
  },
  {
    titulo: 'Verso de cordel',
    lembra: 'Leia o fim de cada verso: o segundo rima com o quarto.',
    folhas: [
      { texto: 'Cordel é história em versos, vendida em folhetinho pendurado no barbante. Nasceu para ser falado na feira, por isso tem rima.', pinta: (g) => { risca(g, [[30, 50], [280, 66], [530, 50]], '#c9a070', 4); (['O BODE SABIDO', 'A MOÇA E O MAR', 'O TREM DA SERRA'] as const).forEach((t, i) => { const x = 60 + i * 160; g.fillStyle = ['#e8d08a', '#a9d0c0', '#e8a890'][i]; g.fillRect(x, 60, 120, 145); escreve(g, 'CORDEL', x + 60, 84, 18, '#5a3a20'); quebra(g, t, x + 60, 130, 104, 25, '#2a2018'); }); } },
      { texto: 'Rimar é terminar com o mesmo som: mar com luar, sertão com coração. Mas não basta rimar: a palavra tem que fazer sentido na história.', pinta: (g) => (escreve(g, 'No terreiro, ao luAR,', 280, 60, 32), escreve(g, 'a sanfona foi tocAR.', 280, 105, 32), escreve(g, 'luAR  →  tocAR', 280, 172, 38, GIZ.amarelo)) },
    ],
    rodadas: () => tira([
      rima(['Zé saiu de madrugada', 'com o balaio na mão,', 'foi vender tapioca quente', 'na porta da ____.'], 3, 'estação', ['escola', 'canção'], '"Mão" rima com "estação", e é num lugar que se vende. "Canção" rima, mas não tem porta!'),
      rima(['O bode de Seu Raimundo', 'não gostava de capim:', 'só comia flor cheirosa', 'roubada lá do ____.'], 3, 'jardim', ['quintal', 'amendoim'], '"Capim" rima com "jardim". Flor se rouba é do jardim!'),
      rima(['A chuva bateu na telha,', 'o menino foi olhar:', 'era tanta água na rua', 'que dava até pra ____.'], 3, 'nadar', ['correr', 'jantar'], '"Olhar" rima com "nadar", e com tanta água é isso mesmo.'),
      rima(['Maria comprou um rádio', 'de pilha e de botão,', 'e agora a rua inteira', 'dança no meio do ____.'], 3, 'salão', ['baile', 'feijão'], '"Botão" rima com "salão". No feijão ninguém dança!'),
      rima(['O ônibus deu um pulo', 'no buraco do asfalto,', 'e o chapéu do cobrador', 'foi parar lá no ____.'], 3, 'alto', ['chão', 'salto'], '"Asfalto" rima com "alto". O chapéu voou!'),
    ], 3),
  },
  {
    titulo: 'As páginas soltas',
    lembra: 'Procure quem aparece primeiro e o que só pode acontecer depois.',
    folhas: [
      { texto: 'O vento entrou na biblioteca e espalhou as páginas! Toda história tem começo, meio e fim: primeiro a gente conhece a pessoa, depois vem o problema, e no fim ele se resolve.', pinta: (g) => (['COMEÇO', 'MEIO', 'FIM'].forEach((t, i) => { const x = 40 + i * 170; g.fillStyle = '#f7f1dc'; g.beginPath(); g.roundRect(x, 40, 130, 120, 8); g.fill(); escreve(g, t, x + 65, 70, 24, '#8a5a34'); quebra(g, ['quem é?', 'deu ruim!', 'resolveu'][i], x + 65, 115, 110, 26, '#2a2a24'); if (i < 2) seta(g, x + 136, 100, x + 164, 100, GIZ.amarelo); }), escreve(g, 'uma coisa puxa a outra', 280, 195, 26, GIZ.azul)) },
    ],
    rodadas: () => tira([
      historia(['Lena acha uma chave velha na areia', 'Ela procura a porta pela cidade inteira', 'A chave abre um baú no farol', 'Dentro tem cartas do avô, e ela lê todas'], 'Primeiro acha, depois procura, então abre, e só aí pode ler.'),
      historia(['O circo chega no bairro', 'O palhaço perde a voz de tanto gritar', 'Um menino da plateia aprende as piadas', 'Os dois fazem o show juntos'], 'O problema (perdeu a voz) vem antes da solução (o menino ajuda).'),
      historia(['Seu Chico constrói uma jangada', 'A tempestade quebra o mastro', 'Os vizinhos emprestam madeira', 'A jangada volta cheia de peixe'], 'Só dá para consertar depois de quebrar!'),
      historia(['Rosa se muda e não conhece ninguém', 'Ela leva bolo para a rua toda', 'Uma vizinha pede a receita', 'Rosa abre uma confeitaria'], 'Cada passo nasce do anterior: do bolo veio a receita, e da receita o negócio.'),
    ], 3),
  },
];

// ------------------------------------------------------------------ clube de ciência

const lava = (alvo: number): Rodada => ({ pede: 'Faça a espuma subir até a faixa amarela, sem passar!', jogo: { tipo: 'vulcao', alvo }, porque: `Cada colher precisa de uma medida de vinagre. Com ${alvo} de cada, a espuma sobe até a faixa.` });
const luz = (semente: number): Rodada => ({ pede: 'Gire os fios até a lâmpada acender: a energia sai da pilha e tem que voltar.', jogo: { tipo: 'circuito', n: semente }, porque: 'Circuito fechado: a corrente sai de um lado da pilha, passa na lâmpada e volta pelo outro.' });
const voo = (alvo: number): Rodada => ({ pede: `Ponha água e bombeie: o foguete tem que chegar na nuvem (${alvo} metros).`, jogo: { tipo: 'foguete', alvo }, porque: 'O ar empurra a água para baixo, e ela empurra o foguete para cima. O melhor é mais ou menos um terço de água.' });

const CIENCIA: Licao[] = [
  {
    titulo: 'Vulcão de cozinha',
    lembra: 'O mesmo tanto dos dois! O que sobra de um não faz espuma nenhuma.',
    folhas: [
      { texto: 'Bicarbonato com vinagre faz um gás, o mesmo do refrigerante. Presas no detergente, as bolhas viram espuma e sobem: é o nosso vulcão!', pinta: (g) => vulcao(g, 3, 3, 1, 3) },
      { texto: 'Os dois gastam juntos: uma colher pede uma medida. Se puser 4 de um e 2 do outro, só 2 reagem e o resto fica parado no fundo.', pinta: (g) => (escreve(g, '4 colheres + 2 medidas', 280, 62, 34), escreve(g, '= espuma de 2', 280, 112, 38, GIZ.amarelo), escreve(g, 'sobraram 2 colheres sem reagir', 280, 172, 28, GIZ.rosa)) },
    ],
    rodadas: () => tira([2, 3, 4, 5], 3).map(lava),
  },
  {
    titulo: 'Acenda a lâmpada',
    lembra: 'Comece pela pilha e siga o fio com o dedo, casa por casa.',
    folhas: [
      { texto: 'A eletricidade só anda se o caminho der a volta inteira: sai da pilha, passa pela lâmpada e volta. Um fio solto e tudo apaga.', pinta: (g) => circuito(g, [6, 10, 12, 5, 0, 5, 3, 10, 9], 3, true) },
      { texto: 'Toque num pedaço de fio para girar. Quando todas as pontas se encontrarem, a lâmpada acende sozinha.', pinta: (g) => (risca(g, [[120, 115], [170, 115], [170, 165]], GIZ.amarelo, 8), seta(g, 210, 115, 300, 115, GIZ.branco), risca(g, [[370, 65], [370, 115], [420, 115]], GIZ.amarelo, 8), escreve(g, 'um toque = um quarto de volta', 280, 205, 26, GIZ.azul)) },
    ],
    rodadas: () => embaralha([0, 1, 2, 3, 4]).slice(0, 3).map(luz),
  },
  {
    titulo: 'Foguete de garrafa',
    lembra: 'Mais ou menos um terço de água. Depois é a pressão que decide a altura.',
    folhas: [
      { texto: 'Garrafa de refrigerante, um pouco de água e uma bomba de bicicleta. O ar espremido empurra a água para baixo, e a garrafa sai para CIMA.', pinta: (g) => (garrafa(g, 280, 90, 0.33, true), seta(g, 340, 130, 340, 40, GIZ.verde), escreve(g, 'foguete', 420, 80, 26, GIZ.verde), seta(g, 220, 150, 220, 210, GIZ.azul), escreve(g, 'água', 160, 180, 26, GIZ.azul)) },
      { texto: 'Pouca água: não tem o que empurrar. Muita água: não cabe ar. O melhor é um terço. Aí bombeie até a pressão certa: forte demais, ele passa da nuvem.', pinta: (g) => { ([[0.06, 'pouca'], [0.33, 'um terço'], [0.8, 'muita']] as const).forEach(([a, t], i) => (garrafa(g, 110 + i * 170, 84, a, false), escreve(g, t, 110 + i * 170, 190, 26, i === 1 ? GIZ.amarelo : GIZ.rosa))); } },
    ],
    rodadas: () => [inteiroEntre(5, 7), inteiroEntre(8, 11), inteiroEntre(12, 14)].map((q) => voo(q * 5)),
  },
];
export const CLUBES = { livro: LIVRO, ciencia: CIENCIA };
