import type * as THREE from 'three';
import type { Linha, Posto } from '../escola/historia/Cena';
import type { Historia } from '../escola/historia/Historia';
import type { Amor } from '../escola/historia/namoro';
import type { RoteiroH } from '../escola/historia/capitulos';
import type { Lugar } from './amigos';
import { SAIR_DA_RUA } from './jadeRenata';

export type LugarDoCasal = 'praia' | 'lagoa' | 'jantar' | 'moto';
export const DO_CASAL: LugarDoCasal[] = ['praia', 'lagoa', 'jantar', 'moto'];
/** O que o encontro custa, em centavos. */
export const CUSTO: Record<LugarDoCasal, number> = { praia: 240, lagoa: 0, jantar: 1800, moto: 0 };

type L = [abre: string, meio: string, certa: [string, string], outra: [string, string], fim: string];
const TEXTO: Record<Amor, Record<LugarDoCasal, L>> = {
  livia: {
    praia: ['Trouxe a bola! Quem errar o passe entra na água de roupa.', 'Tu ficou calado de repente. Tá pensando em quê?', ['"Que eu não queria estar em outro lugar."', 'Para! Fiquei vermelha. É o sol, viu? É o SOL.'], ['"Que a água tá gelada."', 'Então corre! Quem chegar por último é a mulher do padre!'], 'Vocês saíram da água batendo o queixo e rindo.'],
    lagoa: ['Bora dar a volta na lagoa inteira correndo? Brincadeira. Hoje eu só quero sentar.', 'Aquele pato manco sempre chega primeiro na comida. Eu torço por ele.', ['"Parece alguém que eu conheço."', 'Eu não sou manca! ...Mas chego primeiro. Tá, gostei.'], ['"Ele é o mais guloso, isso sim."', 'Guloso é tu, que comeu meu pastel no recreio!'], 'Ela encostou a cabeça no seu ombro e ficou quieta. Coisa rara.'],
    jantar: ['Nunca vim num lugar com vela na mesa. Posso assoprar?', 'Meu pai perguntou de ti hoje. Disse "e aquele rapaz?". Pra ele, isso é um discurso.', ['"Diz que o rapaz mandou um abraço."', 'Ele vai fingir que não ouviu e vai sorrir de costas. Eu conheço.'], ['"Ele ainda me dá medo."', 'Em mim também! Bota mais queijo nesse prato.'], 'Ela comeu o prato dela e metade do seu.'],
    moto: ['Aqui em cima é lindo! Mas tu dirige devagar demais. Eu ia mais rápido a pé.', 'Na curva eu te segurei forte. Era por causa do vento, tá?', ['"Então vou voltar pelo caminho com mais curva."', 'Tu não presta! ...Vai pelo das curvas.'], ['"O vento tava forte mesmo."', 'Tava, né? Muito vento. Demais.'], 'Na volta, ela foi cantando alto e errado a música inteira.'],
  },
  beatriz: {
    praia: ['O mar me assusta um pouco. Ele não acaba. Lá em Quixadá, tudo acaba em pedra.', 'Eu trouxe um caderno para anotar a cor da água. Já escrevi sete nomes de verde.', ['"Escreve o oitavo: o da tua blusa."', 'Verde-de-quem-veio-comigo. Pronto. Anotei.'], ['"Pra mim é tudo verde."', 'É por isso que quem anota sou eu.'], 'Vocês ficaram até o céu mudar de cor três vezes.'],
    lagoa: ['Sabia que essa água vem da chuva que caiu longe, anos atrás? Eu acho isso bonito e triste.', 'Quando era pequena, eu mandava carta em garrafa no açude. Ninguém nunca respondeu.', ['"Manda uma agora. Eu respondo."', 'Ela rasgou uma folha, escreveu e pôs no seu bolso. "Lê só em casa."'], ['"Era um açude, não tinha pra onde ir."', 'A minha avó disse a mesma coisa. E mesmo assim guardou as garrafas.'], 'Uma garça passou tão baixo que os dois abaixaram a cabeça.'],
    jantar: ['Li o cardápio inteiro duas vezes. Tem um erro de português na sobremesa.', 'Domingo eu contei de ti pro meu pai, no telefone. Gastei um minuto inteiro.', ['"E o que ele disse?"', '"Um minuto é muito, filha. Deve ser coisa séria." E eu disse que era.'], ['"Só um minuto?"', 'De três! É um terço da minha semana.'], 'Vocês foram os últimos a sair. O garçom já estava virando as cadeiras.'],
    moto: ['Fechei os olhos na subida. Mas abri na última curva, por tua causa.', 'De cima, a cidade parece um céu virado. Olha: ali é o Cruzeiro do Sul, ó. É a rua da padaria.', ['"E a gente tá em que estrela?"', 'Numa que ainda não tem nome. Eu vou pensar em um bom.'], ['"Prefiro o céu de verdade."', 'Eu também. Mas este aqui a gente pode visitar de moto.'], 'Ela anotou a hora: 18 e 12. Disse que um dia ia precisar lembrar.'],
  },
  rita: {
    praia: ['Trouxe o caderno de desenho. Fica parado aí. Mais pra esquerda. Isso.', 'Tu se mexe muito. Vou desenhar o coqueiro, que ele colabora.', ['"Desenha nós dois."', 'Nós dois? ...Tá. Mas tu vai ficar com o nariz que eu quiser.'], ['"Me desenha mais bonito."', 'Eu desenho o que eu vejo. Já tá bonito. Fica quieto.'], 'No desenho, vocês dois eram do tamanho do mar.'],
    lagoa: ['Aqui é bom porque ninguém olha pra gente. Só pato.', 'Antes eu vinha pra me esconder. Hoje eu vim pra mostrar. É diferente, né?', ['"Muito diferente. E eu gosto de ver."', 'Então olha. Pode olhar. Eu não vou baixar a cabeça.'], ['"O pato tá olhando, sim."', 'Tá mesmo! Esse aí vai pro caderno.'], 'Ela cantou para os patos. Um deles respondeu.'],
    jantar: ['Pedi sem falar "desculpa" pro garçom. Tu viu? Nem uma vez!', 'Minha mãe perguntou se tu é bom pra mim. Eu disse: "Ele me escuta." Ela chorou no arroz.', ['"E eu vou continuar escutando."', 'Eu sei. É por isso que eu falo mais agora.'], ['"Tomara que o arroz não tenha ficado salgado."', 'Bobo! Ficou sim. A gente comeu rindo.'], 'Ela deixou um desenho do garçom embaixo do prato. De gorjeta.'],
    moto: ['Eu gritei na descida. Pela primeira vez, sem vergonha! Tu ouviu?', 'De longe, tudo que me dava medo fica desse tamaninho. Até o Liceu.', ['"Tu que cresceu."', 'Acho que foi. E nem doeu tanto.'], ['"Quer gritar de novo?"', 'AAAAAH! ...Pronto. Agora tu.'], 'O eco dos dois voltou lá de baixo, um depois do outro.'],
  },
  jade: {
    praia: ['Hoje eu estou do lado de cá. Se alguém me pedir um coco, eu finjo que não ouvi.', 'Está vendo aquele navio? Aposto que tem gente nele olhando para cá e pensando: "quem será?"', ['"Somos nós. Dá tchau."', 'TCHAAAU! ...Ele apitou! Tu ouviu? Ele apitou!'], ['"Deve ser navio de carga."', 'Então é um saco de cimento pensando em mim. Aceito.'], 'Ela enterrou os pés na areia e disse que era para não sair voando.'],
    lagoa: ['Sabia que o cisne atravessa o mundo? Este aqui, não. Este gostou do pão.', 'Às vezes eu acho que sou igual a ele. Falo em voar e fico no pão.', ['"Ele só está esperando a hora."', 'Tomara. Vou torcer por nós dois, então.'], ['"O pão daqui é bom mesmo."', 'É! Ninguém fala disso. Ficar também tem gosto bom.'], 'Ela contou os patos em três línguas. Inventou duas.'],
    jantar: ['Não repara: eu já empilhei os pratos da mesa do lado. É mais forte que eu.', 'Que coisa boa é ser servida! Dá vontade de errar o pedido só para alguém voltar.', ['"Hoje tu não levanta para nada."', 'Nem para buscar guardanapo? ...Olha que eu choro.'], ['"A bandeja daqui é mais reta."', 'É! Eu reparei! Vou contar para a Dona Zenaide.'], 'Ela deixou a maior gorjeta da noite. "Hoje eu sei o que é", disse.'],
    moto: ['Vai mais devagar na descida, que eu quero decorar o caminho.', 'Se a gente seguisse essa estrada sem parar, ia dar onde?', ['"Em Teresina, e a gente jantava lá."', 'Com fome e sem roupa limpa! É assim que começa história boa.'], ['"Na garagem, que a gasolina acaba."', 'Estraga-prazer! ...Mas tu tem razão. Por enquanto.'], 'Na volta, ela abriu os braços no vento, igual avião.'],
  },
  helena: {
    praia: ['Vim de tênis na areia. É caso a gente precise correr.', 'Aqui, sem farda, ninguém me olha diferente. Eu tinha esquecido como era.', ['"Eu te olho diferente."', 'Isso é desacato. ...Pode continuar.'], ['"A farda te cai bem."', 'Cai. Mas esquenta. Hoje eu quero só o vento.'], 'Ela tirou o tênis no fim. Dobrou a meia direitinho dentro dele.'],
    lagoa: ['Dois pescadores, um casal e nove patos. Tudo sob controle.', 'Meu avô parava aqui no meio da volta e dividia o pão com os patos. Por isso eles são tão folgados.', ['"Trouxe pão. Um para eles e um para nós."', 'Tu está aprendendo a fazer a ronda direito.'], ['"Nove? Eu contei oito."', 'Tem um atrás da pedra. Ele acha que eu não vi.'], 'Na hora de ir embora, o pato de trás da pedra apareceu. Ela fez continência.'],
    jantar: ['Pedi o prato que demora menos. Costume de plantão. Hoje pode demorar.', 'Se eu ficar calada, não é braveza. É que eu estou gostando e não sei falar isso.', ['"Então fica calada bem alto."', 'Ela apertou a sua mão por cima da mesa e não disse mais nada.'], ['"Eu falo por dois."', 'Fala. Eu gosto de escutar. É a melhor parte do meu trabalho.'], 'Ela deixou a mesa arrumada, com os talheres alinhados.'],
    moto: ['Capacete, retrovisor, farol, pneu. Está liberado. Pode subir.', 'Daqui de cima dá para ver a volta inteira do meu avô. É um coração, olha. Meio torto.', ['"É o coração mais bem vigiado do mundo."', 'Para. Eu estou de serviço. ...Não estou? Então fala de novo.'], ['"Parece mais uma batata."', 'HAHA! É. É uma batata. Trinta e quatro anos dando volta numa batata.'], 'Na descida, ela avisou de cada buraco, um por um, no seu ouvido.'],
  },
  yara: {
    praia: ['Trouxe uma toalha só. Não foi plano, foi esquecimento. Estou falando a verdade.', 'O mar faz um barulho de motor em ponto morto. Já reparou?', ['"Nunca. Agora não vou parar de ouvir."', 'Pronto. Te estraguei o mar. De nada.'], ['"Já sim, sempre achei isso."', 'Mentira. Eu inventei agora. ...Mas foi bonitinho.'], 'Ela desenhou uma pista na areia, com curva e tudo. A onda levou a chegada.'],
    lagoa: ['Lugar calmo demais. Fico esperando alguém gritar "sujou".', 'O Davi me trazia aqui para pegar piaba com a mão. Ele nunca pegou nenhuma. Dizia que pegava e soltava.', ['"E tu acreditava?"', 'Eu era pequena, eu acreditava em tudo. Era bom, sabia?'], ['"Vai ver ele soltava mesmo."', 'Não defende! ...Tá. Defende um pouco.'], 'Ela tentou pegar uma piaba com a mão. Pegou. Ninguém vai acreditar.'],
    jantar: ['Escolhi a mesa de costas para a parede. Não repara.', 'Se eu te pedir para dizer uma coisa de que tu não gosta em mim, tu diz?', ['"Tu confere até o troco do pipoqueiro."', 'HAHA! E estava errado o troco! ...Obrigada. Ninguém nunca respondeu.'], ['"Não tem nada."', 'Tem. Pensa até a sobremesa. Eu espero.'], 'Ela pagou metade certinha, até o último centavo. E deixou a gorjeta maior.'],
    moto: ['Capacete. Os dois. Sem capacete eu vou a pé.', 'Eu nunca ando de garupa. Nunca. É a primeira vez que eu deixo alguém escolher a curva.', ['"Vou fazer por merecer."', 'Está fazendo. Freou antes, olhou, soltou. Eu reparo em tudo.'], ['"Relaxa, que eu sou profissional."', 'Não é. Mas vai devagar, e isso vale mais.'], 'Na última reta, ela soltou uma das mãos e abriu os dedos no vento.'],
  },
  renata: {
    praia: ['Areia fofa é o melhor treino que existe. Brincadeira. Eu prometi sentar. Estou sentada.', 'Quanto tempo a gente já está parado? Não responde. Não responde!', ['"Três ondas."', 'Três ondas? ...Gostei desse relógio. Vamos até vinte.'], ['"Dois minutos."', 'SÓ?! Ai, meu Deus. Conta uma história, rápido.'], 'Vocês contaram vinte e três ondas. Ela quis bater o recorde.'],
    lagoa: ['Aquele pato ganhou de todos até o pão. Respeito.', 'Meu pai me ensinou a andar de bicicleta aqui. Ele soltou e não avisou. Eu só descobri lá na frente.', ['"E tu caiu?"', 'Não! Fiquei tão brava que dei mais duas voltas. Sozinha.'], ['"Por isso tu não para nunca."', 'Olha... acho que é isso mesmo. Ninguém me avisou que podia.'], 'Ela deu o último pedaço de pão para o pato que chegou atrasado.'],
    jantar: ['Estou há dez minutos mastigando devagar. Tu está vendo? É um esforço.', 'Lá em casa, quem conversava na mesa ficava sem carne. Aqui a carne espera!', ['"Então conversa. Eu guardo o teu prato."', 'Tu GUARDA? ...Isso é a coisa mais bonita que já me disseram.'], ['"Aposto que termino primeiro."', 'Não faz isso comigo! ...Valendo!'], 'Ela pediu sobremesa e dividiu no meio. Com régua, quase.'],
    moto: ['De bicicleta eu subo essa serra em quarenta minutos. De moto não tem graça. ...Tá, tem um pouco.', 'Ali embaixo é a curva em que eu quase desisti, ano passado. De longe ela é tão pequena.', ['"E tu não desistiu."', 'Não. Mas agora eu sei que podia. E isso tirou um peso.'], ['"Quer descer e correr?"', 'Não me tenta! ...Hoje não. Hoje eu sou garupa.'], 'Ela dormiu dois minutos encostada nas suas costas. Nunca vai admitir.'],
  },
};

const ROUPA: Record<Amor, Posto['roupa']> = {
  livia: { shirt: '#f2c12e', stripe: '#1f8f5a', shorts: '#3b5d8a', estampa: 'faixa', tenis: true, sandal: '#f4f4f0' },
  beatriz: { shirt: '#5aa08a', stripe: '#f3ead0', shorts: '#5aa08a', saia: true, estampa: 'flores', sandal: '#8a5a34' },
  ...SAIR_DA_RUA,
  rita: { shirt: '#8a5aa0', stripe: '#f2e4f4', shorts: '#39415a', estampa: 'lisa', sandal: '#2a2a2a' },
};
export const roupaDeSair = (id: Amor): Posto['roupa'] => ROUPA[id];

/** A cena do encontro marcado pelo celular. `n`: quantas vezes já saíram, para variar a ordem das respostas. */
export function encontroFora(id: Amor, lugar: LugarDoCasal, namora: boolean, monta: (l: Lugar, poe: (o: THREE.Object3D, u: number, y: number, w: number, ry?: number) => void) => void): RoteiroH {
  const [abre, meio, certa, outra, fim] = TEXTO[id][lugar];
  const senta = lugar === 'jantar';
  const roupa = ROUPA[id];
  const gente: Posto[] = senta
    ? [{ id: 'eu', u: -0.78, w: 0, base: 'banco', olha: 90, chao: 0.47 }, { id, u: 0.78, w: 0, base: 'banco', olha: -90, chao: 0.47, roupa }]
    : [{ id: 'eu', u: namora ? -0.42 : -0.55, w: 0, ...(namora ? { base: 'maos' as const } : {}) }, { id, u: namora ? 0.42 : 0.55, w: 0, roupa, ...(namora ? { base: 'maos' as const } : {}) }];
  const narra = (t: string): [string, string] => (/^(Ela|Vocês|O |Um)/.test(t) ? ['', t] : [id, t]);
  const respostas = [
    { diz: certa[0], faz: (h: Historia) => h.vale(id, 9), linhas: [narra(certa[1])] },
    { diz: outra[0], faz: (h: Historia) => h.vale(id, 4), linhas: [narra(outra[1])] },
  ];
  const linhas: Linha<Historia>[] = [
    [id, abre, undefined, 'geral'], [id, meio, senta ? undefined : '=parado', 'perto'],
    { escolha: lugar === 'lagoa' || lugar === 'moto' ? respostas.reverse() : respostas },
    ...(namora && !senta ? [{ faz: (_: Historia, c: Parameters<Extract<Linha<Historia>, { faz: unknown }>['faz']>[1]) => (c.move('eu', { u: -0.22, base: 'abraca' }), c.move(id, { u: 0.2, base: 'abraca' })) }] : []),
    ['', fim],
  ];
  return { gente, linhas, monta: (c) => monta(lugar, (o, u, y, w, ry) => c.coisa(o, u, y, w, ry)) };
}
