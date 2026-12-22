import * as THREE from 'three';
import type { PropCtx } from './props';
import { inteiro } from '../core/Salvo';

const CALLS: { who: string; lines: string[] }[] = [
  {
    who: 'Mãe',
    lines: [
      'Mãe: "Meu filho! Tá comendo direito? Tá pagando o aluguel?"',
      'Mãe: "Arrumou emprego? A Dona Fátima da padaria tá precisando de gente, vai lá!"',
      'Mãe: "Domingo vem almoçar aqui, vai ter baião de dois."',
    ],
  },
  {
    who: 'Primo Joca',
    lines: [
      'Joca: "E aí, doido! Bora no fliperama mais tarde?"',
      'Joca: "Soube que a lan house vai fazer campeonato de Counter-Strike."',
      'Joca: "Tô sem crédito, liguei a cobrar... brincadeira, foi tu que ligou!"',
    ],
  },
];

/**
 * Orelhão: com cartão telefônico (bodega) dá para ligar. Cada cartão tem 20
 * unidades; cada ligação gasta uma.
 */
export function payphone(ctx: PropCtx, pos: THREE.Vector3): void {
  let units = 0;
  let n = 0;
  ctx.salvo.parte('cartao', { guarda: () => ({ unidades: units }), volta: (d) => (units = inteiro(d.unidades, 0, 0, 20)) }, { importante: true });
  ctx.ix.add({
    name: 'Orelhão',
    pos,
    radius: 1.3,
    actions: () =>
      CALLS.map((c) => ({
        label: `Ligar: ${c.who}`,
        run: () => {
          if (units <= 0) {
            if (!ctx.wallet.removeItem('cartao')) {
              ctx.hud.toast('Precisa de cartão telefônico. Tem na bodega do Seu Zé (R$ 3,50, 20 unidades).');
              return;
            }
            units = 20;
          }
          units--;
          ctx.audio.oneShot('click', pos);
          ctx.hud.toast(`${c.lines[n++ % c.lines.length]}  (cartão: ${units} unidades)`, 5);
        },
      })),
  });
}
