import type { Quem } from '../companhia';
import type { Filme } from './Projetor';

type Genero = Filme['id'];
/** O filme preferido de cada um, o que cochicha no escuro e o que diz na saída do que gostou e do que não gostou. */
export const GOSTO: Partial<Record<Quem, { ama: Genero; foge?: Genero; cochicha: [string, string]; amou: string; nemTanto: string }>> = {
  cadim: { ama: 'acao', foge: 'terror', cochicha: ['Macho, eu dirigia melhor que esse aí.', 'Passa a pipoca, passa a pipoca!'], amou: 'Macho, QUE FILME! Eu quero um chapéu igual ao dele.', nemTanto: 'Foi bom... Mas faltou uma batida de carro, né?' },
  corisco: { ama: 'acao', cochicha: ['O fugitivo errou: nunca se desce ladeira sem freio.', 'Silêncio. Tô estudando.'], amou: 'Gostei do vilão. Mal aconselhado, mas gostei.', nemTanto: 'Distraiu a cabeça. Às vezes é só disso que a gente precisa.' },
  catraca: { ama: 'acao', foge: 'comedia', cochicha: ['Esse motor tá falhando no segundo cilindro. Escuta.', 'Eu tirava 20 cavalos a mais daí.'], amou: 'Aquele salto! Amanhã eu construo uma rampa.', nemTanto: 'Legalzinho. Não tinha um motor decente o filme inteiro.' },
  tonhao: { ama: 'comedia', foge: 'terror', cochicha: ['Eu não tô com medo. Tu que tá com medo.', 'Tem mais pipoca? Era pra dividir?'], amou: 'Chorei de rir! Aquela parte... não, espera, deixa eu respirar.', nemTanto: 'Bom, bom. Eu só fechei o olho umas quatro vezes.' },
  socorro: { ama: 'comedia', foge: 'terror', cochicha: ['Meu filho, esse povo não tem mãe, não?', 'Fala baixo que é falta de educação. Mas me conta.'], amou: 'Fazia era tempo que eu não ria assim! Deus te abençoe.', nemTanto: 'Ave Maria. Hoje eu durmo de luz acesa.' },
  ze: { ama: 'terror', cochicha: ['Oito contos a entrada... Dava dois quilos de feijão.', 'No meu tempo o projetor era na manivela.'], amou: 'Valeu cada centavo! E olha que eu conto centavo.', nemTanto: 'Bom. Mas a melancia do meu estoque é mais bonita.' },
  livia: { ama: 'acao', foge: 'terror', cochicha: ['Se ela corresse direito, já tinha chegado.', 'Não solta minha mão. É... pra EU não sair correndo.'], amou: 'Eu quero sair correndo agora! Bora até a esquina?', nemTanto: 'Foi legal! Mas eu balancei a perna o filme todo, né?' },
  beatriz: { ama: 'terror', foge: 'acao', cochicha: ['Repara na sombra. Ela aparece antes de tudo.', 'O livro deve ser melhor. Se tivesse livro.'], amou: 'O final! Você percebeu as pistas desde o começo? Eu percebi duas.', nemTanto: 'Divertido. Só que não sobrou nada para pensar no caminho de casa.' },
  rita: { ama: 'terror', foge: 'acao', cochicha: ['Olha a luz dessa cena. Eu pintaria isso.', 'Eu não tenho medo de sombra. Eu desenho sombra.'], amou: 'Vou desenhar aquilo hoje mesmo. Tu viu a cor da noite?', nemTanto: 'Gostei de vir. O filme era barulhento, mas tu não.' },
  jade: { ama: 'comedia', foge: 'terror', cochicha: ['Eu já servi um casamento assim. Juro.', 'Senta direito que eu apoio a cabeça.'], amou: 'Minha barriga está doendo de tanto rir! Obrigada por isso.', nemTanto: 'Me agarrei no teu braço, né? Desculpa. Mentira, não desculpa.' },
  helena: { ama: 'comedia', foge: 'acao', cochicha: ['Essa abordagem está toda errada. Toda.', 'Estou rindo por dentro. Juro.'], amou: 'Eu ri alto. Três vezes. Não conta para ninguém do batalhão.', nemTanto: 'Trabalhei o filme inteiro na cabeça. Mas a companhia era boa.' },
  yara: { ama: 'acao', foge: 'comedia', cochicha: ['Ele mentiu para o delegado. Vai dar errado, tu vai ver.', 'Essa curva foi cortada. Ninguém faz isso com pneu frio.'], amou: 'Ladeira sem freio e ninguém machucado. É filme, mas é lindo.', nemTanto: 'Quer a verdade? Não gostei. Mas gostei de vir contigo, e isso também é verdade.' },
  renata: { ama: 'acao', foge: 'comedia', cochicha: ['Ele freou tarde. Eu teria feito aquela curva.', 'Quanto falta? Brincadeira. Estou gostando.'], amou: 'Meu coração está a cento e quarenta! Melhor que treino.', nemTanto: 'Fiquei sentada quase uma hora. Isso já é prova de carinho, viu?' },
};
