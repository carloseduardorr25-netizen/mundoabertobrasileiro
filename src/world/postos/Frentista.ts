import { freguesLook } from '../comercio/gente';
import { Atendente, type MundoDeQuemAtende } from '../oficinas/Atendente';
import { FARDA } from '../servicos/usos';
import type { Caixa } from './caminho';
import { ILHA, noPosto, type Posto } from './dados';
import { pilares } from './desenho';

/** O frentista de um posto: espera na ponta da ilha, vai até a janela de quem para e abastece. */
export class Frentista extends Atendente {
  constructor(p: Posto, m: MundoDeQuemAtende) {
    const v = p.ilhas[0];
    // (frente da caixa = o v do posto)
    const caixa = (u: number, v: number, hx: number, hz: number): Caixa => {
      const [x, z] = noPosto(p, u, v);
      return { x, z, rumo: -p.ang, hx, hz };
    };
    const [x, z] = noPosto(p, 0.05, v + (v > 0 ? -1 : 1) * (ILHA.v + 0.55));
    super(
      p.frentista,
      [x, z, Math.atan2(Math.cos(p.ang), Math.sin(p.ang))],
      [...p.ilhas.map((q) => caixa(0, q, ILHA.u, ILHA.v)), ...pilares(p).map(([u, v]) => caixa(u, v, 0.2, 0.2)), caixa(p.loja.u, p.loja.v, p.loja.d / 2, p.loja.w / 2)],
      () => {
        const l = freguesLook({ nome: p.frentista, jeito: 'rapaz' });
        l.outfit = { ...l.outfit, ...FARDA(p.faixa, p.cor), cap: p.cor };
        return l;
      },
      m,
    );
  }
}
