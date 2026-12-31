import type { Contato } from './Celular';
import type { GameClock } from '../core/GameClock';

const vez = (n: { k: number }, l: string[]) => l[n.k++ % l.length];

/** A família, que atende sempre (os amigos entram por `amizade/`). */
export function familia(clock: GameClock): Contato[] {
  const [a, b] = [{ k: 0 }, { k: 0 }];
  const dorme = (nome: string) => (clock.hour < 6 || clock.hour > 22.5 ? `${nome} já está dormindo. Tente de dia.` : '');
  return [
    {
      id: 'mae', nome: 'Mãe', naoAtende: () => dorme('Sua mãe'),
      liga: () => ({ falas: [vez(a, ['Meu filho! Que surpresa boa! Tá comendo direito?', 'Oi, meu amor! Eu tava aqui pensando em tu.', 'Alô? Quem é? Ah, meu filho! Não reconheci o número.'])], opcoes: [
        { nome: 'Só queria ouvir a senhora', faz: () => 'Ô, meu Deus... Assim eu choro. Eu também tava com saudade.' },
        { nome: 'Me ensina uma receita?', faz: () => 'Baião de dois: arroz, feijão, queijo coalho e paciência. Junta arroz e feijão no teu fogão!' },
        { nome: 'Como tá o pessoal?', faz: () => 'Tudo bem, graças a Deus. Teu primo Joca comprou um videogame e não sai de casa.' },
      ] }),
    },
    {
      id: 'joca', nome: 'Primo Joca', naoAtende: () => (clock.hour < 9 ? 'Joca ainda está dormindo. Ele só acorda depois das 9.' : ''),
      liga: () => ({ falas: [vez(b, ['E aí, doido! Ligou do celular, foi? Tá rico!', 'Fala rápido que eu tô no meio de uma fase!', 'Primo! Tu já bateu teu recorde no Calango?'])], opcoes: [
        { nome: 'Tem uma dica do Calango?', faz: () => 'Anda sempre em zigue-zague e deixa o meio livre. E corre pro grilo, que vale cinco formigas!' },
        { nome: 'Como eu ganho dinheiro?', faz: () => 'Pede bico no balcão das lojas. E na padaria a Dona Fátima paga por dia!' },
        { nome: 'Liguei por engano', faz: () => 'Ah, tá! Então paga essa ligação chorando, hahaha!' },
      ] }),
    },
  ];
}
