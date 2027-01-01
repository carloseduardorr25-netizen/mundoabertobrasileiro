import type { Fala, Linha, Posto } from './Cena';
import type { H } from './capitulos';
import type { Amor } from './namoro';

/** Peças que toda conversa da história usa. */
export const N = (t: string): Fala => ['', t];
export const eu = (q: Partial<Posto> = {}): Posto => ({ id: 'eu', u: -0.55, w: 0, ...q });
export const ela = (id: string, q: Partial<Posto> = {}): Posto => ({ id, u: 0.55, w: 0, ...q });

/** O pedido de namoro, no fim do primeiro encontro. */
export const pedido = (id: Amor, sim: string, nao: string): Linha<H> => ({
  escolha: [
    { diz: '"Quer namorar comigo?"', faz: (h) => h.namorar(id), linhas: [[id, sim, '=maos'], { faz: (_, c) => (c.move('eu', { u: -0.42, base: 'maos' }), c.move(id, { u: 0.42 })) }, N('Vocês ficaram de mãos dadas até a hora de ir embora.')] },
    { diz: '"Gosto muito de ti. Como amigo."', faz: (h) => h.amigo(id), linhas: [[id, nao]] },
  ],
});
export const abraco = (id: Amor): Linha<H> => ({ faz: (_, c) => (c.move('eu', { u: -0.22, base: 'abraca' }), c.move(id, { u: 0.2, base: 'abraca' })) });
