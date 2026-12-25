import type { Vector3 } from 'three';
import type { Passo } from '../Licao';
import type { CasaId } from './dados';

/** O que o jogador já fez no turno (a aula espera cada um). */
export type Fez = 'chega' | 'anota' | 'pega' | 'enche' | 'monta' | 'fogo' | 'tira' | 'corta' | 'serve' | 'conta' | 'limpa';

export interface Ajuda {
  fez: Record<Fez, number>;
  /** "aperte E" ou "toque no botão". */
  tecla: string;
  alvo: () => { pos: Vector3; alto?: number } | null;
  /** Chama um freguês com um pedido certo. */
  chega: (pedidos: [string, number][], balcao: boolean, n: number) => void;
  mesa: () => string;
  texto: () => string;
  paes: (n: number) => void;
  treino: boolean;
}

/** O passo a passo do primeiro dia de cada casa. */
export function aula(casa: CasaId, a: Ajuda): Passo[] {
  const { tecla } = a;
  /** Um passo que termina quando `oque` acontece mais uma vez (ou `n`). */
  const p = (titulo: string, texto: string | (() => string), oque: Fez, o: { n?: number; comeca?: () => void; seta?: boolean } = {}): Passo => {
    let antes = 0;
    return { titulo, texto, alvo: o.seta === false ? undefined : a.alvo, comeca: () => ((antes = a.fez[oque]), o.comeca?.()), feito: () => a.fez[oque] >= antes + (o.n ?? 1) };
  };
  const espera = (titulo: string, texto: string, segundos: number, comeca?: () => void): Passo => {
    let desde = 0;
    return { titulo, texto, comeca: () => ((desde = performance.now()), comeca?.()), feito: () => performance.now() - desde > segundos * 1000 };
  };
  const fim = espera('Agora é com você!', `${a.treino ? 'Treino terminado.' : 'O turno começa a valer.'} As comandas ficam do lado da tela, com a barra da paciência. O painel no alto diz o próximo passo e a seta mostra onde. Bom trabalho!`, 7);
  const comanda = (quem: string) => p('Veja a comanda', `${quem} Cada pedido vira uma comanda no canto da tela, com o desenho do que a pessoa quer.`, 'chega', { seta: false });
  const lerComanda = espera('Leia o pedido', 'Olhe a comanda no canto: o desenho e o nome mostram o que fazer. O mesmo desenho aparece no balão em cima do freguês.', 5);

  if (casa === 'padaria') return [
    { ...comanda('Chegou freguês no balcão!'), comeca: () => a.chega([['pao', 4], ['cafe', 1]], true, 1), feito: () => a.fez.chega > 0 },
    lerComanda,
    p('Pegue os pães', `Siga as setinhas amarelas até o cesto de pão, na bancada do fundo, e ${tecla}. A quantidade do pedido já vem certa.`, 'pega'),
    p('Tire o café', `A máquina de café fica na mesma bancada. Chegue nela e ${tecla}. Depois segure o botão para encher o copo e solte na faixa verde.`, 'enche'),
    p('Entregue no balcão', `Está tudo na mão! Volte ao balcão, de frente para o freguês, e ${tecla} em Servir.`, 'serve'),
    p('Ponha uma fornada', `O cesto está quase vazio, e padaria sem pão não dá. Vá ao forno grande no canto e ${tecla} para pôr uma fornada.`, 'fogo', { comeca: () => a.paes(6) }),
    p('Tire no ponto certo', () => `Em cima do forno aparece um relógio. Amarelo: ainda está assando. Verde: no ponto, é a hora de tirar! Vermelho: está queimando. Espere o verde e ${tecla}.`, 'tira'),
    fim,
  ];
  if (casa === 'pizzaria') return [
    { ...comanda('Está chegando freguês!'), comeca: () => a.chega([['mucarela', 1]], false, 1), feito: () => a.fez.chega > 0 },
    lerComanda,
    p('Abra a massa e monte', `Siga as setinhas até a bancada, no fundo, e ${tecla}. Primeiro abra a massa: aperte quando o marcador passar no verde. Depois ponha os ingredientes da receita, um por um, e aperte Pronto.`, 'monta'),
    p('Leve ao forno', `A pizza crua está na sua mão. Leve até a boca do forno a lenha e ${tecla}.`, 'fogo'),
    p('Tire no ponto certo', `Olhe o relógio em cima do forno. Amarelo: ainda está assando. Verde: no ponto, é a hora de tirar! Vermelho: está queimando. Espere o verde e ${tecla}.`, 'tira'),
    p('Corte a pizza', `Leve a pizza à tábua, na outra ponta da bancada, e ${tecla}. São 3 cortes: acerte o verde para as fatias saírem iguais.`, 'corta'),
    p('Sirva a mesa', () => `Leve a pizza até a ${a.mesa()}, onde está a seta, e ${tecla} em Servir.`, 'serve'),
    p('Limpe a mesa', `Quando a pessoa terminar de comer e sair, a mesa fica suja, e suja ninguém senta. Chegue nela e ${tecla}.`, 'limpa'),
    fim,
  ];
  if (casa === 'restaurante') return [
    p('Anote o pedido', () => `Está chegando freguês. Quando sentar, ele levanta a mão. Siga a seta até a ${a.mesa()} e ${tecla} para anotar.`, 'anota', { comeca: () => a.chega([['pffrango', 1]], false, 1) }),
    lerComanda,
    p('Ponha o frango na chapa', `O prato feito começa pela carne. Vá até a chapa, na cozinha do fundo, e ${tecla}.`, 'fogo'),
    p('Tire no ponto certo', `Olhe o relógio em cima da chapa. Amarelo: ainda está assando. Verde: no ponto, é a hora de tirar! Vermelho: está queimando. Espere o verde e ${tecla}.`, 'tira'),
    p('Monte o prato', `Com o frango na mão, vá até as panelas, do lado da chapa, e ${tecla}. Ponha o que a receita pede e aperte Pronto.`, 'monta'),
    p('Sirva a mesa', () => `Leve o prato até a ${a.mesa()} e ${tecla} em Servir.`, 'serve'),
    p('Feche a conta', () => `Quando acabar de comer, a pessoa levanta a mão de novo. Vá até a ${a.mesa()}, some o que ela pediu e escolha o valor certo.`, 'conta'),
    p('Limpe a mesa', `Mesa suja ninguém senta. Chegue nela e ${tecla} para limpar.`, 'limpa'),
    fim,
  ];
  return [
    p('Anote o pedido', () => `Está chegando freguês no balcão. Quando sentar, ele levanta a mão. Vá para trás do balcão, siga a seta e ${tecla} para anotar.`, 'anota', { comeca: () => a.chega([['cerveja', 1]], true, 1) }),
    lerComanda,
    p('Tire a cerveja', `Vá até a torneira de chope, no balcão, e ${tecla}. Segure o botão para encher e solte na faixa verde, sem derramar.`, 'enche'),
    p('Sirva no balcão', () => `Volte para a frente do freguês e ${tecla} em Servir.`, 'serve'),
    p('Agora uma mesa', () => `Chegou gente na ${a.mesa()}! Vá até lá quando levantar a mão e ${tecla} para anotar.`, 'anota', { comeca: () => a.chega([['espetinho', 1]], false, 1) }),
    p('Asse o espetinho', `A churrasqueira fica atrás do balcão, no canto. Chegue nela e ${tecla}.`, 'fogo'),
    p('Tire no ponto certo', `Olhe o relógio em cima da brasa. Amarelo: ainda está assando. Verde: no ponto, é a hora de tirar! Vermelho: está queimando. Espere o verde e ${tecla}.`, 'tira'),
    p('Sirva a mesa', `Leve o espetinho até a mesa da seta e ${tecla} em Servir.`, 'serve'),
    p('Feche a conta', 'Quando a pessoa acabar, ela levanta a mão. Vá até a mesa, some o que ela pediu e escolha o valor certo. Se um dia pedirem fiado, confira o limite no caderno.', 'conta'),
    p('Limpe a mesa', `Mesa suja ninguém senta. Chegue nela e ${tecla} para limpar.`, 'limpa'),
    fim,
  ];
}
