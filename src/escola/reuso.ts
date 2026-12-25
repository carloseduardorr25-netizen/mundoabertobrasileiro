/** Móveis que já existem no jogo e a escola também usa. */
import type { Molde } from '../world/dentro/molde';
import { SORTIMENTO, enche } from '../world/dentro/produtos';
import { geladeiraDeVidro } from '../world/dentro/moveis';

export { fogao, geladeira, lavatorio, sofa, tapete, vasoSanitario } from '../world/dentro/casa';
export { bebedouro, cadeiraGiratoria, computador, recepcao } from '../world/dentro/comercio';
export { coifa, panela } from '../world/dentro/cozinha';

export const geladeiraComVidro = (m: Molde, vidro: Molde, w: number, d: number, h: number, semente: number): void =>
  geladeiraDeVidro(m, vidro, w, d, h, (t, a, b, y, z, i) => enche(t, SORTIMENTO.refris, a, b, y, z, semente * 3 + i, 0.05));
