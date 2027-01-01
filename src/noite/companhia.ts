import { AMIGO, AMIGOS, type IdAmigo } from '../amizade/amigos';
import { AMORES, COR_DO_AMOR, NOME, type Amor } from '../escola/historia/namoro';
import type { CtxServico } from '../world/servicos/Planta';

/** Quem pode sair ou vir em casa: amigos e namoradas. */
export type Quem = IdAmigo | Amor;
export const eAmor = (id: Quem): id is Amor => (AMORES as string[]).includes(id);
export const nomeDe = (id: Quem): string => (eAmor(id) ? NOME[id] : AMIGO[id].nome);
export const corDe = (id: Quem): string => (eAmor(id) ? COR_DO_AMOR[id] : AMIGO[id].cor);

/** Quem aceitaria um convite hoje: amigo de verdade (40 pontos) ou quem já passou o telefone. */
export function quemVem({ amizade, escola }: CtxServico): Quem[] {
  return [...AMIGOS.filter((id) => amizade?.conhece(id) && amizade.amigo(id, 40)), ...AMORES.filter((id) => escola?.historia.podeLigar(id))];
}
/** Gostou (ou não) do programa: o laço cresce ou diminui. */
export function vale(ctx: CtxServico, id: Quem, n: number): void {
  if (eAmor(id)) ctx.escola?.historia.vale(id, n);
  else ctx.amizade?.vale(id, n);
}
/** Saiu com uma: as outras namoradas ficam sabendo de alguma coisa. */
export function ciume(ctx: CtxServico, com: Quem, n = 7): void {
  const h = ctx.escola?.historia;
  if (!h || !eAmor(com)) return;
  for (const k of h.namoradas) if (k !== com) h.lacos[k].susp = Math.min(100, h.lacos[k].susp + n);
}
