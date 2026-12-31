import { fama } from '../crime/dados';
import type { PropCtx } from '../interaction/props';
import { sorteia } from '../world/comercio/util';
import type { Crime } from '../crime/Crime';

type Quem = 'rua' | 'loja' | 'passa';
/** Como o povo fala com você conforme a sua fama. `passa`: sem parar para conversar. */
const FALAS: Record<string, Record<Quem, string[]>> = {
  'Gente boa': {
    rua: ['Olha quem é! Gente boa demais, esse menino.', 'Precisando de alguma coisa, é só bater lá em casa!', 'Minha sogra fala bem de ti. E ela não fala bem de ninguém!', 'Se todo mundo fosse assim, esse bairro era um paraíso.', 'Tu ajudou meu primo, não foi? Deus te pague!'],
    loja: ['Freguês bom é assim! Fica à vontade.', 'Pra ti eu abro até no domingo!', 'Senta, toma uma água. A casa é tua.', 'Já falei pros outros: esse aí é de confiança.'],
    passa: ['Opa! Bom te ver!', 'Olha ele aí, gente boa!', 'Fala, campeão!', 'Deus te abençoe, meu filho!', 'Ei, beleza?'],
  },
  'Meio falado': {
    rua: ['Andam falando umas coisas de ti por aí...', 'Tu é aquele da confusão, né?', 'Rapaz, toma jeito, enquanto é tempo.'],
    loja: ['Tô de olho, viu? Só avisando.', 'Vai comprar mesmo ou só olhar?', 'Ouvi umas conversas... Espero que seja mentira.'],
    passa: ['Hum. É aquele...', 'Olha quem vem...', 'Vixe.'],
  },
  'Mal falado': {
    rua: ['Eu não quero conversa contigo, não.', 'Tua mãe sabe o que tu anda fazendo?', 'Fala rápido, que eu não quero ser vista contigo.', 'Já contei meus trocados, viu? Tá tudo certinho aqui.'],
    loja: ['Compra e vai embora, por favor.', 'As mãos onde eu possa ver, hein?', 'Fiado? Pra ti? Tá de brincadeira.', 'Já escondi o que é de valor.'],
    passa: ['Esconde a bolsa, menina!', 'Atravessa, atravessa a rua!', 'Que cara de pau...', 'Olha o tipo!'],
  },
  Perigoso: {
    rua: ['Pelo amor de Deus, não me faz nada!', 'Eu não vi nada, eu não sei de nada!', 'Tá... tá tudo bem? Eu já tava indo embora.'],
    loja: ['Leva o que quiser, mas não quebra nada!', 'Eu... eu já paguei o mês passado...', 'Calma! Tô só trabalhando aqui.'],
    passa: ['Valha-me Deus, é ele!', 'Corre, menino!', 'Não olha! Não olha!'],
  },
};
/** Aponta para a camisa: a notícia do rádio era de alguém vestido como você. */
const DESCONFIA = [' ...Engraçado, tu tem uma camisa igualzinha.', ' ...Tu não sabe nada disso, sabe?', ''];

/** Uma fala sobre você (a fama ou o que saiu no rádio), ou nada. `chance`: de 0 a 1. */
export function comenta(ctx: PropCtx & { crime?: Crime }, quem: Quem, chance: number): string | null {
  if (Math.random() > chance) return null;
  const n = quem !== 'passa' && Math.random() < 0.4 ? ctx.radio?.comentario() : null;
  if (n) return n.texto + (n.bom ? '' : sorteia(DESCONFIA));
  const l = FALAS[fama(ctx.crime?.reputacao ?? 50)];
  return l ? sorteia(l[quem]) : null;
}
/** 1 = cumprimenta, -1 = olha torto, 0 = nem repara. */
export const jeitoDoPovo = (r: number): number => (r >= 65 ? 1 : r < 45 ? -1 : 0);
