import * as THREE from 'three';
import type { PropCtx } from '../interaction/props';
import type { Action } from '../interaction/Interaction';
import { CharacterModel, SENTADO } from '../player/CharacterModel';
import { brl } from '../economy/Wallet';
import type { Household } from '../economy/Household';
import type { CasaComPorta } from './city/portas';

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const FALAS = [
  'No meu tempo, aluguel era pago em cruzeiro!',
  'Desliga esse chuveiro elétrico, menino, a conta vem uma fortuna.',
  'Tu viu a novela ontem? A Maria do Carmo tá sofrendo...',
  'Se precisar de açúcar, bate aqui que eu empresto.',
  'O Seu Zé da bodega é meu compadre, sabia?',
];

/**
 * Dona Socorro, a dona da casa do jogador. Mora na casa vizinha (`casa`, que vem do mapa). De manhã e
 * no fim da tarde fica sentada na calçada na cadeira de balanço; no resto do
 * tempo atende na porta (até as 22h). Recebe o aluguel e a conta de luz.
 */
export function buildSocorro(ctx: PropCtx, home: Household, casa: CasaComPorta | null): { emCena: boolean; pos: THREE.Vector3; fora: () => boolean; tarefa: () => Action | null } {
  /** (quando está numa cena, a cadeira fica vazia) */
  const ela = { emCena: false, pos: v(-5.6, 0.45, casa?.porta.z ?? 31.1), fora: (): boolean => outside(), tarefa: (): Action | null => null };
  const b = ctx.b;
  const pz = casa?.porta.z ?? 31.1;
  // a cadeira fica encostada na parede, do lado da porta que tem mais fachada
  const seatPos = v(-5.75, 0.45, pz + ((casa?.z ?? 29) >= pz ? 1.7 : -1.7));
  const doorPos = v(-6.3, 0.45, pz);
  // cadeira de balanço de fio na calçada
  const f = { x: seatPos.x, z: seatPos.z, rotY: Math.PI / 2 };
  const fio = b.mat('#d23a2e', { roughness: 0.5 });
  b.box([0.55, 0.06, 0.5], [0, 0.45 + 0.42, 0], fio, { frame: f, collide: false });
  b.box([0.55, 0.6, 0.05], [0, 0.45 + 0.75, -0.25], fio, { frame: f, collide: false });
  b.box([0.04, 0.04, 0.8], [-0.27, 0.45 + 0.05, 0], b.mat('#222'), { frame: f, collide: false });
  b.box([0.04, 0.04, 0.8], [0.27, 0.45 + 0.05, 0], b.mat('#222'), { frame: f, collide: false });

  const npc = new CharacterModel({
    skin: '#c48c62',
    hair: '#e8e8e8',
    belly: true,
    mulher: true,
    idosa: true,
    cabelo: 'coque',
    rosto: 1,
    outfit: { name: 'Dona Socorro', shirt: '#7a3fa0', stripe: '#f28ab0', shorts: '#7a3fa0', cap: null, sandal: '#e8d9a6', estampa: 'flores', saia: true },
  });
  b.scene.add(npc.group);
  // sentada
  npc.senta();
  npc.group.position.set(seatPos.x - 0.05, 0.45 + 0.45 - SENTADO, seatPos.z);
  npc.group.rotation.y = Math.PI / 2;

  const outside = () => {
    const h = ctx.clock.hour;
    return !ela.emCena && ((h >= 6.5 && h < 11) || (h >= 15.5 && h < 20.5));
  };
  const awake = () => ctx.clock.hour >= 6 && ctx.clock.hour < 22;
  let talk = 0;

  const deal = (): Action[] => {
    const list: Action[] = [];
    const days = home.rentDue - ctx.clock.day;
    if (days <= 10) list.push({ label: `Pagar aluguel (${brl(home.rentOwed(ctx.clock))})`, run: () => ctx.hud.toast(home.payRent(ctx.wallet, ctx.clock), 6) });
    if (home.bill) list.push({ label: `Pagar a luz (${brl(home.billOwed())})`, run: () => ctx.hud.toast(home.payBill(ctx.wallet, ctx.clock), 6) });
    const t = ela.tarefa();
    if (t) list.push(t);
    list.push({
      label: 'Conversar',
      run: () => {
        const late = home.rentLateDays(ctx.clock);
        const extra = late ? ` E o aluguel, hein? Já são ${late} dias de atraso!` : days > 10 ? ` Aluguel só dia ${ctx.clock.dateOf(home.rentDue)}, viu?` : '';
        ctx.hud.toast(`Dona Socorro: "${FALAS[talk++ % FALAS.length]}"${extra}`, 5);
        ctx.needs?.add('diversao', 5);
      },
    });
    // (com aluguel e luz para pagar, o pedido dela aparece no lugar da luz: as contas ela lembra depois)
    return t && !list.slice(0, 2).includes(t) ? [list[0], t] : list.slice(0, 2);
  };

  ctx.ix.add({ name: 'Dona Socorro', pos: v(seatPos.x + 0.3, 1.5, seatPos.z), radius: 1.8, actions: () => (outside() ? deal() : []) });
  ctx.ix.add({
    name: 'Casa da Dona Socorro',
    pos: v(doorPos.x, 1.6, doorPos.z),
    radius: 1.5,
    actions: () => {
      if (outside()) return [];
      if (!awake()) return [{ label: 'Bater na porta', run: () => ctx.hud.toast('Ninguém atende. Dona Socorro já tá dormindo (atende das 6h às 22h).') }];
      // de dia ela atende na janela
      return deal();
    },
  });

  let t = 0;
  ctx.ix.onUpdate((dt) => {
    t += dt;
    npc.group.visible = outside();
    if (!npc.group.visible) return;
    // balançando na cadeira
    npc.group.rotation.z = Math.sin(t * 1.4) * 0.05;
    npc.head.rotation.y = Math.sin(t * 0.31) * 0.45;
  });
  return ela;
}
