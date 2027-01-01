import * as THREE from 'three';
import type { Fase } from '../horario';
import type { Cena, Fala, Linha, Posto, Roteiro } from './Cena';
import type { Historia } from './Historia';
import { daRua, type DaEscola } from './namoro';

export type H = Historia;
export type RoteiroH = Roteiro<H>;
interface NoLugar {
  /** Aparece na faixa e na caderneta. */
  texto: string;
  /** Meio da cena, na planta, e para que lado fica a câmera (0 = lado da rua). */
  onde: [number, number];
  fases?: Fase[];
}
export type Passo =
  | (NoLugar & { t: 'cena'; ry?: number; longe?: number; roteiro: RoteiroH; antes?: string })
  | { t: 'junta'; texto: string; conta: (h: H) => number; de: number }
  | { t: 'pontos'; texto: string; fases?: Fase[]; pontos: { x: number; z: number; nome: string; acao: string; fala: [string, string] }[] }
  | (NoLugar & { t: 'faz'; nome: string; acao: string; faz: (h: H, pronto: () => void) => void });
export interface Capitulo {
  nome: string;
  /** O que ficou para contar depois. */
  resumo: (h: H) => string;
  passos: Passo[];
}

/** Hora livre para a história: fora das aulas. */
export const LIVRES: Fase[] = ['cedo', 'almoco', 'troca', 'atividade', 'saida'];
export const PATIO: [number, number] = [-5.3, -17.5];
const QUINTAL: [number, number] = [7.3, -53.6];
const HALL: [number, number] = [2.7, -3.4];
export const QUADRA: [number, number] = [-22.5, -36.6];

const eu = (u: number, w = 0, q: Partial<Posto> = {}): Posto => ({ id: 'eu', u, w, ...q });
const de = (id: string, u: number, w = 0, q: Partial<Posto> = {}): Posto => ({ id, u, w, ...q });
const N = (t: string): Fala => ['', t];
const marca = (...m: string[]) => (h: H) => m.forEach((q) => h.marca(q));

/** Bandeirinhas e a faixa pintada da festa. */
export function festa(titulo: string, dizeres: string) {
  return (c: Cena<H>): void => {
    const cores = ['#d8453a', '#f2c12e', '#2f86c0', '#2f9a55', '#e8803a'];
    const pos: number[] = [];
    const cor: number[] = [];
    const q = new THREE.Color();
    for (const w of [-1.9, -3.1]) for (let i = 0; i < 26; i++) {
      const u = -5.2 + i * 0.42;
      const y = 3.15 - Math.sin(((i % 13) / 12) * Math.PI) * 0.4;
      q.set(cores[(i + (w < -2 ? 2 : 0)) % 5]);
      for (const [a, b] of [[-0.13, 0], [0.13, 0], [0, -0.32]]) (pos.push(u + a, y + b, w), cor.push(q.r, q.g, q.b));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
    c.coisa(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })), 0, 0, 0);
    const t = document.createElement('canvas');
    [t.width, t.height] = [1024, 224];
    const x = t.getContext('2d')!;
    x.fillStyle = '#f6f1e2';
    x.fillRect(0, 0, 1024, 224);
    x.fillStyle = '#1f5f4a';
    x.fillRect(0, 0, 1024, 16);
    x.fillRect(0, 208, 1024, 16);
    x.textAlign = 'center';
    x.font = '900 104px Arial';
    x.fillText(titulo, 512, 126, 980);
    x.font = '700 42px Arial';
    x.fillStyle = '#b5452c';
    x.fillText(dizeres, 512, 184, 980);
    const map = new THREE.CanvasTexture(t);
    map.colorSpace = THREE.SRGBColorSpace;
    c.coisa(new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.0), new THREE.MeshBasicMaterial({ map })), 0, 2.45, -3.3);
  };
}

export const CAPITULOS: Capitulo[] = [
  {
    nome: 'A cadeira de volta',
    resumo: (h) => `Depois de parar de estudar para trabalhar, você voltou para a escola aos 18${h.tem('motivo-mae') ? ', como prometeu para a sua mãe' : h.tem('motivo-dinheiro') ? ', para ganhar melhor' : ', sem saber bem por quê'}. O Dudu virou seu primeiro amigo.`,
    passos: [{
      t: 'cena', texto: 'O Dudu quer falar com você no pátio', onde: PATIO,
      roteiro: {
        titulo: 'Capítulo 1 · A cadeira de volta', gente: [eu(-0.6), de('dudu', 0.6), de('osvaldo', 2.6, -1.8, { base: 'cruza', olha: -40 })],
        linhas: [
          ['dudu', 'Eita, tu é o novo do terceirão! Eu sou o Dudu. Sei quem é quem, quem deve pra quem e onde a merenda é mais cheia.', 'cumprimenta', 'dois'],
          ['dudu', 'Mas tu tem cara de quem já trabalha. Parou de estudar, foi?'],
          ['eu', 'Parei com dezesseis. Precisava ajudar em casa. Aí perdi o emprego, o aluguel venceu, e em todo lugar me perguntavam a mesma coisa.', 'triste'],
          ['dudu', '"Tem o segundo grau completo?" Meu irmão ouve isso toda semana.'],
          ['dudu', 'E o que foi que te fez voltar mesmo?'],
          { escolha: [
            { diz: '"Prometi pra minha mãe que terminava."', faz: marca('motivo-mae'), linhas: [['dudu', 'Promessa de mãe é contrato. Então tu vai terminar, nem que eu te carregue.']] },
            { diz: '"Quero um emprego que pague direito."', faz: marca('motivo-dinheiro'), linhas: [['dudu', 'Tá certíssimo. Diploma não enche panela, mas abre a porta da cozinha.']] },
            { diz: '"Ainda não sei direito."', faz: marca('motivo-nada'), linhas: [['dudu', 'Sinceridade! Gostei. Quando descobrir, tu me conta primeiro.']] },
          ] },
          ['dudu', 'Presta atenção em três coisas. O homem de quepe ali é o Seu Osvaldo: vinte anos de inspetor, e ninguém nunca viu ele sorrir.', 'aponta', 'dois'],
          ['osvaldo', 'Eu tô ouvindo, Eduardo.', '=cruza'],
          ['dudu', 'Ele ouve tudo também. A segunda é o Tonhão: grandão, terceira vez no terceiro ano. Não olha muito pra ele.'],
          ['dudu', 'E a terceira... se precisar de alguém, eu tô sempre por aqui. Quase sempre. Bora?', 'cumprimenta'],
        ],
      },
    }],
  },
  {
    nome: 'O dono do corredor',
    resumo: (h) => (h.tem('pagou') ? 'O Tonhão cobrou "pedágio" no pátio, e você pagou para não ter confusão.' : h.tem('encarou') ? 'O Tonhão cobrou "pedágio" no pátio, e você não baixou a cabeça.' : 'O Tonhão cobrou "pedágio" no pátio, e você saiu dessa na conversa.'),
    passos: [
      { t: 'junta', texto: 'Assista a 2 aulas (sentado, na hora da chamada)', conta: (h) => h.aulas, de: 2 },
      {
        t: 'cena', texto: 'Tem uma confusão no pátio', onde: PATIO,
        roteiro: {
          titulo: 'Capítulo 2 · O dono do corredor', gente: [eu(-0.9, 0.2), de('dudu', -1.7, -0.5), de('tonhao', 0.7, 0, { base: 'cruza' }), de('fabinho', 1.6, -0.6, { base: 'cruza' }), de('rita', 2.7, -1.7, { base: 'cabisbaixo', olha: -30 })],
          linhas: [
            ['tonhao', 'Olha aí, Fabinho. O novato e o fofoqueiro. Pedágio do pátio: um real cada.', '=cruza', 'dois'],
            ['fabinho', 'A de óculos ali já pagou. Pagou com o lanche!'],
            ['dudu', 'Deixa disso, Tonhão. O rapaz chegou hoje...', '=cabisbaixo'],
            ['tonhao', 'E tu cala a boca, Eduardo. Tu mais que ninguém sabe ficar calado, né não?', 'empurra'],
            N('O Dudu olhou para o chão. Tem alguma coisa aí que ninguém contou.'),
            { escolha: [
              { diz: '"Pátio é da escola. Não vou pagar nada."', detalhe: 'Firme, sem gritar', faz: (h) => (h.marca('encarou'), h.respeito('valentoes', 6)), linhas: [['tonhao', 'Corajoso... ou burro. Vou descobrir qual dos dois.'], ['fabinho', 'Vai deixar, Tonhão?'], ['tonhao', 'Hoje vou. Tô com sono.']] },
              { diz: '"Tu tá com cara de cansado, cara. Tá tudo bem?"', detalhe: 'Ele não esperava por essa', faz: (h) => (h.marca('conversou'), h.respeito('valentoes', 4)), linhas: [['tonhao', '...Quê?'], ['tonhao', 'Ninguém te perguntou nada. Bora, Fabinho.', '=parado']] },
              { diz: '(Pagar os dois reais e seguir a vida)', detalhe: 'R$ 2,00', se: (h) => h.saldo >= 200, faz: (h) => (h.paga(200), h.marca('pagou')), linhas: [['tonhao', 'Assim que eu gosto. Aprendeu rápido.'], ['dudu', 'Desculpa. Eu te devolvo.', '=cabisbaixo']] },
            ] },
            { faz: (_, c) => (c.move('tonhao', { u: 4.6, w: -2.4, vai: true }), c.move('fabinho', { u: 5.2, w: -1.8, vai: true })) },
            ['eu', 'O que ele quis dizer, com tu ficar calado?'],
            ['dudu', 'História velha. A gente era amigo, eu e ele. Melhor amigo, mesmo. Depois eu te conto.', '=cabisbaixo'],
            ['rita', 'Ele não era assim. Ano passado ele me emprestava a borracha.', '=parado', 'perto'],
          ],
        },
      },
    ],
  },
  {
    nome: 'A carta da Secretaria',
    resumo: (h) => `A Secretaria quer fechar o Liceu no fim do ano e vender o terreno. Você ${h.tem('espalhou') ? 'contou para todo mundo' : h.tem('foi-na-marta') ? 'entrou na conversa e ofereceu ajuda para a diretora' : 'guardou o segredo com o Dudu até ter um plano'}.`,
    passos: [
      { t: 'junta', texto: 'Faça uma atividade da tarde (esporte ou clube)', conta: (h) => h.tardes, de: 1 },
      {
        t: 'cena', texto: 'O Dudu ouviu vozes na entrada da escola', onde: HALL,
        roteiro: {
          titulo: 'Capítulo 3 · A carta da Secretaria', gente: [eu(-2.7, 0.9, { base: 'agachado', olha: 110 }), de('dudu', -3.4, 1.3, { base: 'agachado', olha: 110 }), de('marta', 0.5, -0.4), de('secretario', 1.7, -0.4)],
          linhas: [
            ['dudu', 'Psiu! Abaixa. Aquele de gravata é da Secretaria.', undefined, 'perto'],
            ['secretario', 'Os números não mentem, Dona Marta. Prédio velho, piscina cara, metade da turma falta.', undefined, 'dois'],
            ['marta', 'Metade da turma TRABALHA, doutor. E mesmo assim vem.', '=cruza'],
            ['secretario', 'Fecha em dezembro. O terreno já tem comprador: vai virar estacionamento.'],
            ['marta', 'Eu entrei aqui com doze anos, de chinelo emprestado. O senhor quer pôr carro onde eu aprendi a ler?', 'triste'],
            ['secretario', 'Me dê um motivo, então. Alunos formados, comunidade envolvida... Volto antes da formatura. Com a caneta.'],
            { faz: (_, c) => c.move('secretario', { u: 5.2, w: 1.6, vai: true }) },
            ['dudu', 'Vão fechar o Liceu... E a gente faz o quê?', '=cabisbaixo', 'perto'],
            { escolha: [
              { diz: '"Conta pra todo mundo. Agora!"', detalhe: 'A escola inteira fica sabendo', faz: (h) => (h.marca('espalhou'), h.respeito('fundao', 6)), linhas: [['dudu', 'Contar pra todo mundo? Rapaz, eu nasci pra isso.', 'festeja']] },
              { diz: '"Vou falar com a diretora."', detalhe: 'Mostrar a cara e oferecer ajuda', faz: (h) => (h.marca('foi-na-marta'), h.respeito('gremio', 6)), linhas: [{ faz: (_, c) => (c.move('eu', { u: -0.7, w: 0.1, base: 'parado', vai: true }), c.move('dudu', { base: 'parado' })) }, ['marta', 'Escutou atrás do balcão, foi? Isso dá advertência.', '=cruza'], ['eu', 'Pode dar. Mas eu quero ajudar.'], ['marta', '...Fica sem advertência. E obrigada, meu filho.', '=parado']] },
              { diz: '"Ninguém pode saber. Ainda."', detalhe: 'Primeiro um plano', faz: (h) => (h.marca('guardou'), h.respeito('estudiosos', 6)), linhas: [['dudu', 'Guardar segredo... logo eu? Tá. Por ti e pelo Liceu, eu tento.']] },
            ] },
          ],
        },
      },
    ],
  },
  {
    nome: 'O aluno de 79',
    resumo: (h) => `Seu Osvaldo foi aluno do Liceu e acabou expulso um mês antes de se formar, em 1979. ${h.tem('osvaldo-volta') ? 'Você convenceu ele a terminar os estudos.' : 'Foi ele quem contou como a escola já se salvou uma vez.'}`,
    passos: [
      { t: 'junta', texto: 'Assista a mais aulas (6 no total)', conta: (h) => h.aulas, de: 6 },
      {
        t: 'cena', texto: 'O Seu Osvaldo está sozinho no pátio de trás', onde: QUINTAL,
        roteiro: {
          titulo: 'Capítulo 4 · O aluno de 79', gente: [eu(-0.7), de('osvaldo', 0.6, 0, { base: 'cabisbaixo', olha: 0 })],
          linhas: [
            ['osvaldo', 'Se veio pular o muro, hoje não. Hoje eu não tô com perna pra correr.', undefined, 'dois'],
            ['eu', 'Vim só respirar. O senhor já soube?'],
            ['osvaldo', 'Que vão fechar? Eu soube antes da diretora. Inspetor escuta parede.', '=fala'],
            ['osvaldo', 'Tá vendo aquele tijolo ali, com um risco? "O.S. 79". Fui eu.', 'aponta', 'geral'],
            ['eu', 'O senhor estudou AQUI?'],
            ['osvaldo', 'O pior aluno que esse Liceu já viu. Um mês antes da formatura soltei uma bombinha na sala do diretor. Me botaram pra fora. Minha mãe já tinha comprado o tecido do meu paletó.', '=cabisbaixo'],
            ['osvaldo', 'Vinte anos correndo atrás de menino em corredor. Sabe por quê? Pra nenhum sair daqui sem o papel que eu não tenho.'],
            { escolha: [
              { diz: '"Ainda dá tempo, Seu Osvaldo. Termina com a gente."', faz: marca('osvaldo-volta'), linhas: [['osvaldo', 'Eu? Com quarenta e três anos? Sentado no meio de vocês?', '=parado'], ['eu', 'Eu voltei com dezoito e achava que era tarde.'], ['osvaldo', '...Vou pensar. E se tu contar pra alguém, é detenção até o Natal.']] },
              { diz: '"Se o senhor fosse aluno hoje, eu te ajudava a fugir."', faz: marca('osvaldo-riu'), linhas: [['osvaldo', 'Hum.', '=cruza'], N('Dudu nunca vai acreditar: o Seu Osvaldo sorriu.')] },
              { diz: '"A culpa foi do senhor, né?"', linhas: [['osvaldo', 'Foi. E é por isso que eu sei do que tô falando.', '=cruza']] },
            ] },
            ['osvaldo', 'Presta atenção. Em 72 quiseram fechar isso aqui também. Os alunos juntaram assinatura de porta em porta e fizeram uma mostra. A cidade inteira veio. E o prefeito rasgou o papel.', '=fala'],
            ['osvaldo', 'O pessoal do grêmio gosta de assinatura. Eu não disse nada. E tira esse pé do muro!', 'aponta'],
          ],
        },
      },
    ],
  },
  {
    nome: 'Dez assinaturas',
    resumo: () => 'Cinco grupos que mal se falavam assinaram o mesmo papel. O Liceu começou a brigar pela própria vida.',
    passos: [
      {
        t: 'cena', texto: 'A Keila chamou todo mundo no pátio', onde: PATIO,
        roteiro: {
          titulo: 'Capítulo 5 · Dez assinaturas', gente: [eu(-1.2, 0.5), de('dudu', -1.9, -0.6), de('keila', 0, -0.9, { olha: 0 }), de('wesley', 1.2, -0.6, { base: 'cruza' }), de('patricia', 1.9, 0.3, { base: 'le' })],
          linhas: [
            ['keila', 'Gente, silêncio! Abaixo-assinado e uma Mostra do Liceu: esporte, livro, ciência, tudo junto. Quem topa?', '=fala', 'geral'],
            ['wesley', 'Atleta não carrega cadeira.', '=cruza'],
            ['patricia', 'E a gente não junta com quem copia a nossa prova.', '=parado'],
            ['keila', 'Tá vendo? É por ISSO que vai fechar. Cada um no seu cantinho do pátio.'],
            { escolha: [
              { diz: '"Wesley, sem quadra tu joga onde? Patrícia, sem laboratório tu pesquisa onde?"', faz: (h) => (h.respeito('atletas', 5), h.respeito('estudiosos', 5)), linhas: [['wesley', '...Tá. Uma cadeira eu carrego.', '=parado'], ['patricia', 'Argumento bom. Contra argumento bom eu não discuto.']] },
              { diz: '"Quem não quiser ajudar, que não atrapalhe."', faz: (h) => h.respeito('gremio', 6), linhas: [['wesley', 'Ei! Eu não falei que não ia.', '=parado'], ['dudu', 'Funcionou melhor do que eu esperava.']] },
              { diz: '"Eu passo o papel. De um por um."', faz: (h) => h.respeito('gremio', 4), linhas: [['keila', 'Olha só! Um que faz em vez de falar.']] },
            ] },
            ['keila', 'Dez assinaturas de peso pra começar. Cada um tem o seu motivo: descobre qual é, que a pessoa assina.', 'cumprimenta'],
          ],
        },
      },
      { t: 'junta', texto: 'Converse com os colegas e peça assinaturas', conta: (h) => h.assinou.size, de: 10 },
    ],
  },
  {
    nome: 'O que o Tonhão esconde',
    resumo: (h) => (h.tem('tonhao-amigo') ? 'O Tonhão trabalha a noite toda no ferro-velho desde o acidente do pai. Você estudou com ele, e ele passou para o seu lado.' : h.tem('tonhao-segredo') ? 'O Tonhão trabalha a noite toda no ferro-velho. Você guardou o segredo dele.' : 'O Tonhão trabalha a noite toda no ferro-velho. Você fez piada, e ele não esqueceu.'),
    passos: [
      {
        t: 'cena', texto: 'O Tonhão dormiu no pátio de trás', onde: QUINTAL,
        roteiro: {
          titulo: 'Capítulo 6 · O que o Tonhão esconde', gente: [eu(-0.9, 0.2), de('tonhao', 0.6, 0, { base: 'senta', olha: 10 })],
          linhas: [
            N('O Tonhão está dormindo sentado. As mãos dele estão pretas de graxa, e do bolso caiu um boletim todo vermelho.'),
            ['tonhao', 'Tá olhando o quê?! Me dá isso aqui.', '=cruza', 'dois'],
            ['eu', 'Tua mão. Isso é graxa?'],
            ['tonhao', 'É do ferro-velho. Das dez da noite às cinco da manhã. Pronto, agora vai lá contar pra todo mundo.', '=cruza'],
            ['tonhao', 'Um motor caiu na perna do meu pai, faz dois anos. Quem tu acha que paga o arroz lá em casa? Aí eu durmo na aula, reprovo, e pronto: o Tonhão é burro.', '=cabisbaixo'],
            { escolha: [
              { diz: '"Tu não é burro. Tu tá é cansado. Eu estudo contigo."', detalhe: 'Vai dar trabalho, mas pode mudar tudo', faz: marca('tonhao-amigo', 'estuda-tonhao'), linhas: [['tonhao', 'E tu ganha o quê com isso?', '=parado'], ['eu', 'Um a mais na formatura.'], ['tonhao', '...Na biblioteca. Quando não tiver ninguém. E se tu rir, eu te penduro no cabide.']] },
              { diz: '"Não vou contar pra ninguém."', faz: (h) => (h.marca('tonhao-segredo'), h.respeito('valentoes', 10)), linhas: [['tonhao', 'Se contar... Não. Tu não vai contar. Valeu.', '=parado']] },
              { diz: '"Então o valentão é catador de lata?"', detalhe: 'Ele não vai esquecer', faz: (h) => (h.marca('tonhao-inimigo'), h.respeito('valentoes', -25)), linhas: [['tonhao', 'Some da minha frente. SOME!', 'empurra'], N('Você riu sozinho. Não teve graça nenhuma.')] },
            ] },
            ['tonhao', 'E pergunta pro teu amigo Dudu quem foi que contou pro diretor, no ano passado, que eu dormia na aula. Pergunta!', '=cruza', 'perto'],
          ],
        },
      },
      { t: 'faz', nome: 'Estudar com o Tonhão', acao: 'Estudar matemática com o Tonhão', texto: 'O Tonhão espera você na biblioteca, com o caderno', onde: [15.6, -20.2], faz: (h, pronto) => h.estudaComTonhao(pronto) },
    ],
  },
  {
    nome: 'A caixinha sumiu',
    resumo: (h) => (h.tem('acusou-errado') ? 'O dinheiro da formatura sumiu. Você acusou a pessoa errada antes de achar a certa: foi o Dudu.' : 'O dinheiro da formatura sumiu. Você seguiu as pistas e descobriu: foi o Dudu.'),
    passos: [
      {
        t: 'cena', texto: 'Estão gritando na entrada', onde: HALL,
        roteiro: {
          titulo: 'Capítulo 7 · A caixinha sumiu', gente: [eu(-1.5, 0.6), de('keila', -0.3, -0.5), de('fabinho', 1.1, -0.2, { base: 'aponta', olha: 80 }), de('rita', 2.3, 0, { base: 'cabisbaixo', olha: -80 }), de('dudu', -2.4, -0.7, { base: 'cabisbaixo' })],
          linhas: [
            ['keila', 'Trezentos e vinte reais! Era a formatura inteira: som, bolo e o aluguel das becas. A caixinha tá VAZIA!', 'triste', 'geral'],
            ['fabinho', 'Foi a quatro-olhos! Ela vive sozinha na biblioteca, bem do lado do armário.'],
            ['rita', 'Eu não... eu nunca...', '=cabisbaixo'],
            { escolha: [
              { diz: '"Prova, Fabinho. Sem prova é fofoca."', faz: (h) => h.vale('rita', 6), linhas: [['fabinho', 'Prova? Eu... todo mundo sabe.', '=cruza'], ['rita', 'Obrigada.', '=parado']] },
              { diz: '"Calma, todo mundo. Eu descubro."', faz: (h) => h.respeito('gremio', 5), linhas: [['keila', 'Tu tem até a semana acabar. Depois eu chamo a diretora.']] },
            ] },
            ['dudu', 'É... melhor deixar isso quieto, né? Dinheiro vai, dinheiro vem...', '=cabisbaixo', 'perto'],
            N('Engraçado. O Dudu nunca quis deixar nada quieto.'),
          ],
        },
      },
      {
        t: 'pontos', texto: 'Procure 3 pistas do dinheiro',
        pontos: [
          { x: 15.4, z: -23.4, nome: 'Armário do grêmio', acao: 'Examinar o armário', fala: ['Pista 1', 'A fechadura não foi forçada. Quem abriu sabia onde a Keila esconde a chave: só os amigos dela sabem.'] },
          { x: -3.6, z: -36.6, nome: 'Balcão da cantina', acao: 'Perguntar para a Dona Neide', fala: ['Dona Neide', 'Dinheiro? Vi, sim. Um menino de boné verde me pediu pra trocar uma nota de cinquenta. Disse que era pro botijão da mãe.'] },
          { x: -2.2, z: 9.6, nome: 'Caderno caído', acao: 'Folhear o caderno', fala: ['Pista 3', 'Uma conta a lápis: "gás 34, luz atrasada 71, remédio da mãe 58... devolver TUDO até dezembro". A letra é bem redonda.'] },
        ],
      },
      {
        t: 'cena', texto: 'Você já sabe o bastante: resolva no pátio', onde: PATIO,
        roteiro: {
          gente: [eu(-1.1, 0.3), de('keila', 0.4, -0.7), de('tonhao', 1.7, -0.5, { base: 'cruza' }), de('rita', 2.6, 0.3, { base: 'cabisbaixo' }), de('dudu', -2.1, -0.7, { base: 'cabisbaixo' })],
          linhas: [
            ['keila', 'E aí? Quem foi?', '=cruza', 'geral'],
            { escolha: [
              { diz: '"Foi o Tonhão."', linhas: [['tonhao', 'EU? Quando eu quero dinheiro, eu trabalho!', 'empurra'], ['dudu', 'Não. Para. Não foi ele.', '=parado', 'perto']], faz: (h) => (h.marca('acusou-errado'), h.respeito('valentoes', -10)) },
              { diz: '"Foi a Rita."', linhas: [['rita', 'Tu também?', 'triste', 'perto'], ['dudu', 'Não foi ela! Deixa a menina. Não foi ela.', '=parado', 'perto']], faz: (h) => (h.marca('acusou-errado'), h.vale('rita', -20)) },
              { diz: '"Dudu... quer falar tu, ou falo eu?"', linhas: [N('O pátio inteiro ficou quieto.')], faz: (h) => (h.marca('acertou'), h.respeito('estudiosos', 6)) },
              { diz: '"Me dá um minuto a sós com o Dudu."', linhas: [['keila', 'Um minuto.', '=cruza']], faz: marca('acertou', 'discreto') },
            ] },
            ['dudu', 'Fui eu. Lá no pátio de trás eu explico. Por favor.', '=cabisbaixo', 'perto'],
          ],
        },
      },
    ],
  },
  {
    nome: 'O amigo que ficou calado',
    resumo: (h) => (h.tem('dudu-junto') ? 'O Dudu contou tudo para a diretora, com você do lado, e está pagando aos poucos.' : h.tem('dudu-pagou') ? 'Você completou o dinheiro do Dudu, e a caixinha voltou para o lugar.' : 'Você entregou o Dudu. A caixinha voltou, mas ele demorou para falar com você de novo.'),
    passos: [{
      t: 'cena', texto: 'O Dudu espera no pátio de trás', onde: QUINTAL,
      roteiro: {
        titulo: 'Capítulo 8 · O amigo que ficou calado', gente: [eu(-0.6), de('dudu', 0.6, 0, { base: 'cabisbaixo' })],
        linhas: [
          ['dudu', 'Cortaram a luz lá de casa. Minha mãe faz inalação, tu sabe? O aparelho liga na tomada. Eu ia devolver antes da formatura. Juro.', undefined, 'dois'],
          ['eu', 'E ia deixar a Rita levar a culpa?'],
          ['dudu', 'Eu travei. Eu sempre travo. No ano passado o diretor me perguntou do Tonhão, e em vez de contar por que ele dormia, eu só disse que dormia. Ele reprovou. Era meu melhor amigo.', '=cabisbaixo'],
          ['dudu', 'Eu falo o dia inteiro pra ninguém perceber que, na hora que importa, eu fico calado.', 'triste'],
          { escolha: [
            { diz: '"Vamos juntos contar pra diretora. Eu falo contigo."', detalhe: 'A verdade, com um amigo do lado', faz: marca('dudu-junto'), linhas: [['dudu', 'Tu vai comigo? Mesmo?', '=parado'], N('A Diretora Marta ouviu tudo. Tirou os óculos, limpou, e perguntou: "E a sua mãe, tem luz hoje?"')] },
            { diz: '"Eu completo o que falta. Devolve hoje."', detalhe: 'R$ 60,00 do seu bolso', se: (h) => h.saldo >= 6000, faz: (h) => (h.paga(6000), h.marca('dudu-pagou')), linhas: [['dudu', 'Isso é teu aluguel, homem.', '=parado'], ['eu', 'Tu me paga. Até dezembro, com letra redonda.'], ['dudu', '...Pago. Pago tudo.', 'cumprimenta']] },
            { diz: '"Desculpa, Dudu. Eu vou ter que contar."', faz: (h) => (h.marca('dudu-entregue'), h.respeito('fundao', -15), h.respeito('gremio', 6)), linhas: [['dudu', 'É. Tá certo. Alguém tinha que falar, né?', '=cabisbaixo']] },
          ] },
          { se: (h) => h.tem('tonhao-amigo'), sim: [
            { faz: (_, c) => (c.move('tonhao', { u: 2.1, w: 0.4 })) },
            ['tonhao', 'Eu ouvi. O muro é baixo.', '=cruza', 'perto'],
            ['dudu', 'Tonhão... ano passado, eu devia ter...', '=cabisbaixo'],
            ['tonhao', 'Devia. Mas tu era moleque, e eu também. Bora almoçar, que eu tô com fome.', 'cumprimenta', 'dois'],
          ] },
        ],
      },
    }],
  },
  {
    nome: 'O mutirão',
    resumo: () => 'Atleta varrendo, valentão pintando e professor trocando lâmpada: em uma tarde o Liceu ficou novo para a Mostra.',
    passos: [
      { t: 'junta', texto: 'Continue os treinos e o clube: 4 atividades da tarde no total', conta: (h) => h.tardes, de: 4 },
      {
        t: 'pontos', texto: 'Mutirão: arrume 4 lugares para a Mostra', fases: LIVRES,
        pontos: [
          { x: 8.6, z: 11.2, nome: 'Muro da frente', acao: 'Pintar o muro com a turma', fala: ['Professora Violeta', 'Verde embaixo, branco no meio, e ninguém pisa na tinta! Igor, o seu pé!'] },
          { x: 2.7, z: -13.1, nome: 'Pátio', acao: 'Pendurar as bandeirinhas', fala: ['Wesley', 'Carreguei quarenta cadeiras. QUARENTA. Não conta pra ninguém que eu gostei.'] },
          { x: 6.3, z: -37.6, nome: 'Cantina', acao: 'Ajudar no bolo de macaxeira', fala: ['Dona Neide', 'Em 72 eu era menina e descasquei macaxeira pra essa mesma festa. Mexe, meu filho, que tá grudando!'] },
          { x: -17.9, z: -34.8, nome: 'Quadra', acao: 'Trocar as lâmpadas', fala: ['Professor Aderbal', 'Trinta anos ensinando ângulo de noventa graus, e a primeira escada que eu seguro está torta.'] },
        ],
      },
      {
        t: 'cena', texto: 'Todo mundo parou para descansar no pátio', onde: PATIO,
        roteiro: {
          titulo: 'Capítulo 9 · O mutirão', gente: [eu(-0.9, 0.7), de('dudu', -2, -0.2), de('keila', 0.2, -0.7), de('wesley', 1.3, -0.7), de('rita', -0.9, -0.9), de('osvaldo', 2.4, 0.2)],
          linhas: [
            ['keila', 'Ficou bonito. Ficou bonito DEMAIS.', '=fala', 'geral'],
            ['osvaldo', 'Bonito era em 72. Mas tá quase.', '=cruza'],
            { se: (h) => h.tem('tonhao-inimigo'), sim: [N('De manhã, uma parede apareceu toda riscada. Ninguém viu quem foi. Você tem um palpite, e uma parte da culpa.')], nao: [['wesley', 'O Tonhão pintou o muro sozinho até as dez da noite. Depois foi trabalhar. Eu vi.']] },
            ['rita', 'Eu nunca tinha ficado aqui depois da aula sem estar me escondendo.', '=parado', 'perto'],
            { escolha: [
              { diz: '"Esse lugar é a melhor coisa que me aconteceu esse ano."', faz: marca('coracao'), linhas: [['dudu', 'Ih, ficou emocionado! Anota aí, Keila, que isso vai pro discurso.', 'festeja']] },
              { diz: '"Falta o mais difícil: passar nas provas."', faz: (h) => h.respeito('estudiosos', 5), linhas: [['osvaldo', 'Até que enfim um com juízo.']] },
            ] },
          ],
        },
      },
    ],
  },
  {
    nome: 'As provas finais',
    resumo: (h) => `Nove perguntas entre você e o diploma. ${h.tem('prova-10') ? 'Gabaritou!' : 'Passou.'}`,
    passos: [
      { t: 'junta', texto: 'Assista a mais aulas (12 no total) antes da prova', conta: (h) => h.aulas, de: 12 },
      { t: 'faz', nome: 'Prova final', acao: 'Fazer a prova final', texto: 'A prova final é na Sala 1: três matérias, acerte 5 de 9', onde: [-16, -7.4], faz: (h, pronto) => h.provaFinal(pronto) },
    ],
  },
  {
    nome: 'A Mostra do Liceu',
    resumo: (h) => (h.tem('venceu-tudo') ? 'O Doutor Peixoto rasgou a carta na frente de todo mundo. O Liceu fica, e vai ser reformado.' : 'O Doutor Peixoto deu mais um ano para o Liceu. A escola continua aberta.'),
    passos: [{
      t: 'cena', texto: 'A Mostra vai começar na quadra: o Doutor Peixoto chegou', onde: QUADRA, longe: 4.4,
      roteiro: {
        titulo: 'Capítulo 11 · A Mostra do Liceu', monta: festa('MOSTRA DO LICEU', 'NOSSA ESCOLA NÃO ESTÁ À VENDA'),
        gente: [eu(-0.8, 0.4), de('secretario', 0.7, 0.2, { base: 'cruza' }), de('marta', 1.9, -0.3), de('dudu', -2, -0.6), de('keila', -2.9, -0.2), de('rita', -3.6, -0.9), de('osvaldo', 2.9, -0.8), de('wesley', 3.7, -0.4), de('patricia', -1.2, -1.2)],
        linhas: (h) => [
          ['secretario', 'Muito colorido. Mas eu não vim por causa de bandeirinha. Vim fechar uma conta.', '=cruza', 'geral'],
          ['marta', 'Então faça a conta direito, doutor. O aluno aqui vai lhe ajudar.'],
          { escolha: [
            { diz: '"Olhe os números: provas feitas, sala cheia, gente se formando."', detalhe: 'Vale pelas suas aulas e notas', faz: (q) => q.marca(q.media >= 6 ? 'fala-boa' : 'fala-media'), linhas: (q): Linha<H>[] => [['secretario', q.media >= 6 ? 'Hum. A sua média... melhor que a minha, na sua idade.' : 'Os números estão melhorando. Melhorando não é ótimo.']] },
            { diz: '"Tem gente aqui que trabalha a noite toda e mesmo assim vem."', detalhe: 'Vale pelo que você fez pelos colegas', faz: (q) => q.marca(q.tem('tonhao-amigo') || q.tem('dudu-junto') || q.tem('dudu-pagou') ? 'fala-boa' : 'fala-media'), linhas: (q): Linha<H>[] => (q.tem('tonhao-amigo') ? [{ faz: (_, c) => c.move('tonhao', { u: 1.8, w: 0.9 }) }, ['tonhao', 'Sou eu. Tirei sete em matemática. SETE. Quer ver o boletim?', '=parado', 'perto'], ['secretario', '...Não é preciso, rapaz. Eu acredito.']] : [['secretario', 'Bonito. Mas cadê essa gente? Eu queria ouvir dela.']]) },
            { diz: '"Dez assinaturas viraram setecentas. O bairro inteiro assinou."', detalhe: 'Vale pela união dos grupos', faz: (q) => q.marca(q.unidos ? 'fala-boa' : 'fala-media'), linhas: (q): Linha<H>[] => [['secretario', q.unidos ? 'O bairro inteiro... e está todo mundo lá fora, na calçada. Eu mal consegui estacionar.' : 'É bastante papel. Vou mandar conferir.']] },
          ] },
          { se: (q) => q.tem('osvaldo-volta'), sim: [['osvaldo', 'Doutor, eu cuido deste corredor há vinte anos. Esse ano eu sentei nele. Com livro. Aos quarenta e três.', '=parado', 'perto']] },
          { faz: (q) => q.pontosDaMostra >= 3 && q.marca('venceu-tudo') },
          { se: (q) => q.tem('venceu-tudo'), sim: [
            N('O Doutor Peixoto tirou a carta da pasta. Olhou para as bandeirinhas, para a quadra cheia, para a Dona Marta.'),
            ['secretario', 'Minha neta vai fazer quinze anos. Eu queria que ela estudasse num lugar assim. O Liceu fica. E eu vou atrás da verba do telhado.', '=parado', 'perto'],
            N('Ele rasgou a carta. A quadra quase veio abaixo.'),
          ], nao: [
            ['secretario', 'Não vou prometer o que não posso. Um ano. Dou mais um ano, e volto para ver.', '=parado', 'perto'],
            ['marta', 'Em um ano, doutor, eu faço milagre com giz.'],
          ] },
          { faz: (_, c) => ['dudu', 'keila', 'wesley', 'patricia', 'rita', 'eu', 'marta'].forEach((q) => c.de(q)?.a.faz('festeja')) },
          ['dudu', h.tem('dudu-entregue') ? 'Tu conseguiu. Eu tava bravo contigo, mas... tu conseguiu. Me perdoa?' : 'CONSEGUIMOS! Eu vou contar isso pros meus netos. Pros netos dos outros também!', 'festeja', 'perto'],
        ],
      },
    }],
  },
  {
    nome: 'A formatura',
    resumo: () => 'Você terminou os estudos. O diploma tem o seu nome, e a foto da turma está na parede da entrada.',
    passos: [{
      t: 'cena', texto: 'É hoje! A formatura começa na quadra, depois das aulas', onde: QUADRA, longe: 4.4, fases: ['saida', 'atividade', 'troca'], antes: 'Dezembro de 2004. Noite de formatura...',
      roteiro: {
        titulo: 'Capítulo 12 · A formatura', monta: festa('FORMATURA 2004', 'LICEU DO BAIRRO · TERCEIRO ANO'),
        gente: [],
        linhas: (h) => {
          const n = h.namoradas.filter((q): q is DaEscola => !daRua(q));
          const l: Linha<H>[] = [
            ['marta', 'Boa noite, Vila! Este ano quiseram me vender um estacionamento. Eu preferi entregar diplomas.', '=fala', 'geral'],
            ['marta', 'Dudu! Quer dizer... Eduardo.', 'aponta'],
            ['dudu', h.tem('dudu-entregue') ? 'Obrigado por não me deixar calado. Doeu, mas foi bom.' : 'Mãe, olha eu aqui! Tá com luz lá em casa, viu, gente? TUDO PAGO!', 'festeja', 'perto'],
          ];
          if (h.tem('tonhao-amigo')) l.push(['marta', 'Antônio Carlos. Terceira vez no terceiro ano. E a última!'], ['tonhao', 'Pai... passei.', '=cabisbaixo', 'perto'], N('No fundo da quadra, um homem de muleta ficou em pé para bater palma.'));
          if (h.tem('osvaldo-volta')) l.push(['marta', 'E um diploma que está vinte e cinco anos atrasado. Osvaldo Silva.'], ['osvaldo', 'Minha mãe guardou o tecido. Olha aqui: virou o forro deste paletó.', '=cabisbaixo', 'perto'], N('Ninguém tinha visto o Seu Osvaldo chorar. Ninguém comentou.'));
          l.push(
            ['marta', 'E o aluno que chegou aqui em fevereiro sem saber se ficava. Venha cá. O microfone é seu.', '=parado'],
            { escolha: [
              { diz: h.tem('motivo-mae') ? '"Mãe, promessa cumprida."' : h.tem('motivo-dinheiro') ? '"Vim pelo emprego. Fico pelas pessoas."' : '"Agora eu sei por que eu voltei."', faz: marca('final-coracao'), linhas: [['dudu', 'Eu falei que ia te carregar se precisasse. Não precisou!', undefined, 'dois']] },
              { diz: '"Quem quiser desistir, passa lá em casa antes. A gente conversa."', faz: marca('final-amigo'), linhas: [['tonhao', h.tem('tonhao-amigo') ? 'E ele vai mesmo, viu? Esse aí não larga.' : 'Discurso bonito, novato.', undefined, 'perto']] },
              { diz: '"Vou ser breve: a merenda da Dona Neide é a melhor do Ceará."', faz: marca('final-riso'), linhas: [N('Foi o discurso mais aplaudido da noite. A Dona Neide chorou no pano de prato.')] },
            ] },
          );
          if (n.length === 1) l.push(...DEPOIS_DA_FORMATURA[n[0]]);
          else if (n.length > 1) l.push(N('Duas flores no seu bolso, dois bilhetes iguais. Você olhou para a festa e pensou: isso não vai acabar bem.'));
          else l.push(['dudu', 'Solteiro e formado! Rapaz, o mundo que se cuide.', undefined, 'dois']);
          l.push({ faz: (_, c) => c.corpos.forEach((q) => q.a.faz('festeja')) }, N('Três... dois... um... Viva a turma de 2004!'));
          return l;
        },
      },
    }],
  },
];
/** Quem está no palco depende do que aconteceu. */
CAPITULOS[11].passos.forEach((p) => {
  if (p.t !== 'cena') return;
  const beca = { shirt: '#1d2a4a', stripe: '#f2d27a', estampa: 'faixa' as const, shorts: '#1d2a4a', calca: true, saia: false, cap: null, sandal: '#17130f' };
  p.roteiro.gente = [eu(-0.6, 0.5, { roupa: beca }), de('marta', 0.8, 0.1), de('dudu', -1.7, -0.3, { roupa: beca }), de('livia', -2.6, -0.7, { roupa: beca }), de('beatriz', -3.4, -0.2, { roupa: beca }), de('tonhao', 2.1, 0.3, { roupa: beca }), de('rita', 2.4, -0.9, { roupa: beca }), de('osvaldo', 3.2, -0.3), de('wesley', -1.2, -1.3, { roupa: beca }), de('patricia', 1.3, -1.3, { roupa: beca })];
});

const DEPOIS_DA_FORMATURA: Record<DaEscola, Linha<H>[]> = {
  livia: [['livia', 'Quem chegar por último na porta paga o suco! ...Vem cá. Obrigada por correr do meu lado o ano todo.', '=parado', 'perto'], N('A Lívia segurou a sua mão e não soltou até o fim da festa.')],
  beatriz: [['beatriz', 'Escrevi um final para a gente. Mas rasguei. Prefiro que continue.', '=parado', 'perto'], N('A Beatriz encostou a cabeça no seu ombro. Na mão dela, um caderno novo, em branco.')],
  rita: [['rita', 'Eu entrei aqui olhando para o chão. Hoje eu quero dançar no meio da quadra. Vem?', '=parado', 'perto'], N('A Rita dançou de óculos, sem olhar para os lados. A quadra abriu a roda.')],
};

// ------------------------------------------------------------------ no ônibus

/** Conversas no banco do ônibus, na chegada: uma por dia, em ordem. */
export const NO_ONIBUS: Linha<H>[][] = [
  [
    ['dudu', 'Senta aí. Tá vendo o motorista? Dirige esse ônibus há quinze anos e sabe o nome de todo mundo.', undefined, 'dois'],
    ['rita', 'Ele esperou por mim todo dia da semana em que minha mãe ficou doente. Eu descia atrasada, e ele fingia que o motor não pegava.', undefined, 'perto'],
    { escolha: [
      { diz: '"E tua mãe, melhorou?"', faz: (h) => h.vale('rita', 5), linhas: [['rita', 'Melhorou. Tu é o primeiro que pergunta.']] },
      { diz: '"Esperto, esse motorista."', linhas: [['dudu', 'O cara merece uma estátua. Ou pelo menos uma coxinha.']] },
    ] },
  ],
  [
    ['livia', 'Ontem corri atrás deste ônibus por três quarteirões. E alcancei!', undefined, 'perto'],
    ['dudu', 'O motorista parou, Lívia.'],
    ['livia', 'Detalhe! Meu pai diz que eu corro da loja. Eu digo que corro PARA alguma coisa.'],
    { escolha: [
      { diz: '"Para onde?"', faz: (h) => h.vale('livia', 5), linhas: [['livia', 'Ainda tô descobrindo. Mas tem linha de chegada, eu juro.']] },
      { diz: '"Tu corre é da conta do mês."', faz: (h) => h.vale('livia', 3), linhas: [['livia', 'Olha! Tem humor às oito da manhã. Gostei.', undefined, 'perto']] },
    ] },
  ],
  [
    ['dudu', 'Tu já reparou que o ônibus passa na frente do ferro-velho? O Tonhão sobe lá. Todo dia. Com a mesma camisa de ontem.', undefined, 'perto'],
    ['rita', 'Talvez ele não durma em casa.'],
    ['dudu', 'É. Talvez.', '=banco'],
    N('O Dudu, que nunca fica calado, passou o resto da viagem olhando pela janela.'),
  ],
  [
    ['rita', 'Posso te mostrar? Eu desenho as pessoas do ônibus. Aqui é o motorista. Aqui é o Dudu, dormindo de boca aberta.', undefined, 'perto'],
    ['dudu', 'EI!'],
    ['eu', 'E este aqui, sou eu?'],
    ['rita', 'É. Mas não ficou pronto. Tu não fica parado.'],
    { escolha: [
      { diz: '"Ficou melhor que o original."', faz: (h) => h.vale('rita', 6), linhas: [['rita', 'Mentiroso. Mas obrigada.']] },
      { diz: '"Posso ficar com ele?"', faz: (h) => h.vale('rita', 5), linhas: [['rita', 'Quando terminar. Eu não entrego nada pela metade.']] },
    ] },
  ],
];

// ------------------------------------------------------------------ assinaturas

/** Por que cada um assinaria: o motivo certo é o que toca a pessoa. */
export const MOTIVOS: { diz: string; sim: string[]; volta: string }[] = [
  { diz: '"Sem o Liceu, acabam os treinos e o time."', sim: ['livia', 'wesley', 'carla', 'renan', 'marcos', 'aline', 'tiago', 'bruna', 'igor'], volta: 'Acabar o time? Nem pensar. Me dá essa caneta!' },
  { diz: '"Sem o Liceu, acabam a biblioteca e o laboratório."', sim: ['beatriz', 'patricia', 'jessica', 'simone', 'keila', 'rita'], volta: 'A biblioteca, não! Onde é que eu assino?' },
  { diz: '"Sem o Liceu, cada um vai estudar longe, e a turma se separa."', sim: ['dudu', 'tonhao', 'fabinho', 'diego', 'rita', 'keila'], volta: 'Longe dos meus? Deus me livre. Assino.' },
];
export const NAO_ASSINOU = ['Hum... não me convenceu. Pensa em outro motivo e volta depois.', 'Sei não. O que é que EU perco com isso? Pensa e me procura mais tarde.'];
