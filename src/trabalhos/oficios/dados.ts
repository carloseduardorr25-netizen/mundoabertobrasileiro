import type { Outfit } from '../../player/CharacterModel';
import type { Icone } from '../../ui/icones';

/** Os trabalhos de rua e de mão na massa: os cargos, a farda e quanto cada um paga. */

export type Oficio = 'taxi' | 'frentista' | 'mecanico' | 'pintor' | 'fabrica' | 'obra';

export interface Cargo {
  nome: string;
  xp: number;
  diaria: number;
  novidade: string;
}

export interface DefDoOficio {
  emprego: string;
  icone: Icone;
  /** Quanto se ganha por serviço feito (centavos), fora a diária. */
  porServico: number;
  /** Como se chama um serviço e vários. */
  feitos: [string, string];
  roupa: Outfit;
  /** O que o chefe diz ao contratar e o que se faz, em uma linha. */
  contrata: string;
  faz: string;
  gorjeta: string;
  comeca: string[];
  cargos: Cargo[];
}

const farda = (name: string, shirt: string, stripe: string, cap: string | null, calca = '#2a2f38'): Outfit => ({ name, shirt, stripe, shorts: calca, cap, sandal: '#1d1d1d', estampa: 'botoes', calca: true });
const cargos = (base: number, nomes: string[], novidades: string[]): Cargo[] => nomes.map((nome, i) => ({ nome, xp: [0, 140, 380, 760, 1300][i], diaria: base + [0, 200, 450, 800, 1250][i], novidade: novidades[i - 1] ?? '' }));

export const OFICIOS: Record<Oficio, DefDoOficio> = {
  taxi: {
    emprego: 'Taxista', icone: 'volante', porServico: 300, feitos: ['Corrida', 'Corridas'], roupa: farda('Camisa da cooperativa', '#f2c12e', '#2a2f38', null),
    contrata: 'Carteira na mão e 18 anos feitos? O Santino amarelo é teu no horário do serviço. A cooperativa põe a gasolina!', faz: 'Atender o rádio, buscar o passageiro, levar com cuidado e cobrar', gorjeta: 'Para quem chega na hora e sem sacudir',
    comeca: ['O rádio já tá chiando. Escolhe uma chamada!', 'Hoje tem passageiro! Pega o Santino e olha o rádio.'],
    cargos: cargos(700, ['Novato', 'Taxista', 'Taxista da praça', 'Motorista de confiança', 'Dono do ponto'], ['Passageiro com pressa e com bagagem no porta-malas.', 'A conta do troco é de cabeça, e aparece turista (gorjeta boa!).', 'Quatro chamadas por vez para escolher, corridas mais longas.', 'O maior salário da cooperativa.']),
  },
  frentista: {
    emprego: 'Frentista', icone: 'bomba', porServico: 90, feitos: ['Veículo atendido', 'Veículos atendidos'], roupa: farda('Uniforme do posto', '#f2b51d', '#1d4aa0', '#1d4aa0'),
    contrata: 'Aqui é atenção: combustível errado estraga o carro do povo! Topa começar?', faz: 'Atender na janela, pôr o combustível certo na conta certa e dar o troco', gorjeta: 'Para quem limpa o vidro e calibra o pneu',
    comeca: ['Fica de olho na rua: chegou carro, é contigo!', 'Hoje vai ter fila. Capricha no vidro que sai gorjeta!'],
    cargos: cargos(700, ['Novato', 'Frentista', 'Frentista ligeiro', 'Chefe da pista', 'Gerente do posto'], ['Dois veículos ao mesmo tempo, e gente pedindo para limpar o vidro.', 'A conta do troco é de cabeça, e tem pneu para calibrar.', 'Até três na pista, com muita gente apressada.', 'O maior salário do posto.']),
  },
  mecanico: {
    emprego: 'Ajudante de mecânico', icone: 'chave', porServico: 220, feitos: ['Conserto', 'Consertos'], roupa: farda('Macacão da oficina', '#27476b', '#e8b01c', '#27476b', '#27476b'),
    contrata: 'Mecânico bom escuta o carro antes de meter a mão. Quer aprender?', faz: 'Ouvir a queixa, achar o defeito, trocar a peça e testar o motor', gorjeta: 'Para conserto certo de primeira',
    comeca: ['Já tem gente chegando com carro ruim. Escuta a queixa primeiro!', 'Hoje a oficina enche. Olho no motor!'],
    cargos: cargos(800, ['Ajudante', 'Meio-oficial', 'Mecânico', 'Mecânico de confiança', 'Chefe da oficina'], ['Aparecem mais defeitos: correia, óleo e pneu.', 'Bateria e freio também, e a conta do troco é de cabeça.', 'Fregueses com pressa e serviço em caminhonete.', 'O maior salário da oficina.']),
  },
  pintor: {
    emprego: 'Ajudante de pintura', icone: 'pincel', porServico: 300, feitos: ['Pintura', 'Pinturas'], roupa: farda('Macacão de pintor', '#eceae2', '#1f4fa8', '#eceae2', '#dcd9cf'),
    contrata: 'Pintura é paciência: lixa bem, acerta a cor e não deixa escorrer. Bora?', faz: 'Lixar a lataria, misturar a tinta até acertar a cor e pintar sem escorrer', gorjeta: 'Para cor igualzinha e tinta lisa',
    comeca: ['Tem carro chegando pra pintar. Fala com o dono primeiro!', 'Hoje é dia de cor! Lixa bem lixado, hein?'],
    cargos: cargos(800, ['Ajudante', 'Lixador', 'Pintor', 'Pintor de primeira', 'Mestre das cores'], ['Cores com três tintas na mistura.', 'Freguês mais exigente com a cor, e a conta do troco é de cabeça.', 'Cores difíceis: quatro tintas na mistura.', 'O maior salário da pintura.']),
  },
  fabrica: {
    emprego: 'Operário de fábrica', icone: 'caixote', porServico: 130, feitos: ['Lote', 'Lotes'], roupa: farda('Uniforme da fábrica', '#4a7a86', '#f2c12e', '#f2c12e'),
    contrata: 'É esteira, embalagem e expedição. Quem tem olho bom e pé ligeiro cresce aqui!', faz: 'Tirar o que tem defeito da esteira, embalar o pedido e levar para o caminhão certo', gorjeta: 'Prêmio por lote perfeito',
    comeca: ['A esteira tá ligada! Vai pro teu posto.', 'O caminhão sai cedo hoje. Bora!'],
    cargos: cargos(900, ['Novato', 'Operário', 'Operador de esteira', 'Encarregado do lote', 'Chefe da produção'], ['Mais defeitos para achar e pedidos com três tipos de coisa.', 'A esteira anda mais depressa.', 'O caminhão sai mais cedo, e o prêmio aumenta.', 'O maior salário da fábrica.']),
  },
  obra: {
    emprego: 'Ajudante de obra', icone: 'caixote', porServico: 55, feitos: ['Serviço', 'Serviços'], roupa: farda('Roupa de obra', '#e0701f', '#f4efe2', '#f2c12e', '#5a4a3a'),
    contrata: 'Nós vamos levantar uma casa do zero, e ela fica de pé pra sempre. Tu ajuda?', faz: 'Fazer a massa, carregar o material e levantar a casa, do alicerce à pintura', gorjeta: 'Prêmio de casa pronta',
    comeca: ['Bora levantar essa casa! Começa pela massa.', 'O sol tá quente, mas a parede sobe!'],
    cargos: cargos(850, ['Servente', 'Ajudante', 'Meio-oficial', 'Pedreiro', 'Mestre de obras'], ['Você já carrega o dobro de cada vez.', 'O prumo fica mais exigente, e cada serviço rende mais.', 'O carrinho de mão: três de cada vez.', 'O maior salário da obra.']),
  },
};
export const TODOS = Object.keys(OFICIOS) as Oficio[];

export const cargoDe = (o: Oficio, xp: number): number => OFICIOS[o].cargos.filter((c) => xp >= c.xp).length;
/** Minutos do jogo de um turno inteiro e o menor que vale a pena começar. */
export const TURNO = 240;
export const TURNO_CURTO = 60;

/** Gente que chama, chega de carro e espera na calçada. */
export const GENTE: [string, 'senhor' | 'senhora' | 'moça' | 'rapaz'][] = [
  ['Dona Zefa', 'senhora'], ['Seu Raimundo', 'senhor'], ['Jéssica', 'moça'], ['Wellington', 'rapaz'], ['Dona Lourdes', 'senhora'], ['Seu Tarcísio', 'senhor'], ['Rayane', 'moça'], ['Cleiton', 'rapaz'],
  ['Dona Mundinha', 'senhora'], ['Seu Expedito', 'senhor'], ['Priscila', 'moça'], ['Edvaldo', 'rapaz'], ['Dona Creusa', 'senhora'], ['Seu Osmar', 'senhor'], ['Taciana', 'moça'], ['Fabrício', 'rapaz'],
];
