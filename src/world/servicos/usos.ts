import { comenta } from '../../radio/povo';
import type * as THREE from 'three';
import type { Action } from '../../interaction/Interaction';
import { brl } from '../../economy/Wallet';
import { itemDoPrato, itemName } from '../../economy/Items';
import type { Casa } from '../../comer/Comer';
import type { MesaDaCompra } from '../../ui/ShopPanel';
import { greeting } from '../Bodega';
import { COMIDA } from '../dentro/figuras';
import type { Look, Outfit } from '../../player/CharacterModel';
import { freguesLook, type Pessoa } from '../comercio/gente';
import { conversa, ocupado, paga, passaTempo, sorteia } from '../comercio/util';
import type { CtxServico, Planta } from './Planta';
import { atende, type Servico } from './dados';

/** Quem atende: sempre a mesma cara, com a roupa do serviço. */
export function lookDoDono(p: Planta, roupa?: Partial<Outfit>): () => Look {
  return () => {
    const l = freguesLook({ nome: `${p.s.dono} ${p.s.id}`, jeito: p.s.jeito === 'moço' ? 'rapaz' : p.s.jeito });
    l.outfit = { ...l.outfit, cap: null, ...roupa };
    return l;
  };
}

export const AVENTAL = (detalhe: string): Partial<Outfit> => ({ shirt: '#f7f7f2', stripe: detalhe, estampa: 'avental' });
export const JALECO: Partial<Outfit> = { shirt: '#ffffff', stripe: '#2f9a55', estampa: 'botoes', shorts: '#f1f3f1', sandal: '#f4f1ea', saia: false, calca: true };
export const FARDA = (camisa: string, detalhe: string): Partial<Outfit> => ({ shirt: camisa, stripe: detalhe, estampa: 'botoes', shorts: '#2a2f38', sandal: '#1d1d1d', saia: false, calca: true });

/** Atende no balcão: abre a lista do que vende. */
export function vende(p: Planta, onde: THREE.Vector3): () => void {
  const todos = (p.s.dados?.produtos ?? []).map(([id, preco]) => ({ id, nome: itemName(id), preco }));
  const names = Object.fromEntries(todos.map((q) => [q.id, q.nome]));
  return () => {
    // (um celular só; quem já tem não vê outro à venda)
    const produtos = todos.filter((q) => q.id !== 'celular' || !p.ctx.wallet.count('celular'));
    p.ctx.panel.open({
      title: p.s.nome.toUpperCase(),
      seller: p.s.dono,
      greeting: `${greeting(p.ctx.clock.hour)}! Vai querer o quê?`,
      placeId: `servico${p.s.id}`,
      products: produtos,
      wallet: p.ctx.wallet,
      fiadoLimit: 0,
      names,
      mesa: mesaDaCasa(p),
      onBuy: () => p.ctx.audio.oneShot('click', onde),
    });
  };
}

/** O ponto de falar com quem atende: a ação principal e a conversa. */
export function fala(p: Planta, x: number, z: number, principal: () => Action[], raio = 1.9): void {
  const papo = conversa(p.ctx, p.s.dono, p.s.dados?.falas ?? ['Opa!']);
  const converso = () => {
    const bicos = [...(p.ctx.cozinha?.opcoes(p) ?? []), ...(p.ctx.oficios?.dentroDo(p.s, p) ?? []), ...(p.ctx.entregas?.opcoes(p.s) ?? []), ...(p.ctx.bicos?.opcoes(p.s, p) ?? [])];
    if (!bicos.length) return papo();
    p.ctx.escolha.open(p.s.nome, `${p.s.dono}: "${comenta(p.ctx, 'loja', 0.55) ?? sorteia(p.s.dados?.falas ?? ['Opa!'])}"`, [...bicos, { nome: 'Jogar conversa fora', detalhe: 'Uns minutos de prosa', cor: '#8a5a8a', botao: 'Prosear', faz: papo }]);
  };
  p.ponto(p.s.dono, x, 1.3, z, raio, () => (ocupado() || p.ctx.negocios?.faltou(p.s.id) ? [] : [...principal(), { label: p.ctx.entregas?.tem(p.s) || p.ctx.oficios?.tem(p.s) || p.ctx.cozinha?.tem(p) ? 'Conversar / trabalho' : p.ctx.bicos?.tem(p.s) ? 'Conversar / bicos' : 'Conversar', run: converso }].slice(0, 2)));
}

/** As mesas de dentro de um serviço: a mesma casa para o painel, as cadeiras e quem serve. */
const casas = new WeakMap<Planta, Casa>();
export function casaDe(p: Planta): Casa {
  let c = casas.get(p);
  if (!c) {
    const { x, y, z } = p.origem;
    const { W, D } = p.o;
    // (de noite, na frente do balcão, longe da porta)
    casas.set(p, (c = { raiz: p.raiz, chao: y, area: [x - W / 2, z - D, x + W / 2, z], balcao: p.em(0, 0, -D * 0.55), quem: 'Garçonete', cadeiras: [] }));
  }
  return c;
}
/** Uma cadeira livre onde a bandeja chega. `alto`: o tampo da mesa. */
export function cadeira(p: Planta, x: number, z: number, ry: number, h: number, alto: number, longe: number, acoes: () => Action[], sai = -0.68): void {
  casaDe(p).cadeiras.push({ pos: p.assento('Cadeira', x, h, z, ry, acoes, 'Sentar à mesa', sai), yaw: p.e * ry, alto: p.origem.y + alto, longe });
}
/** Durante o turno de cozinha as mesas são dos fregueses. */
export const mesaDaCasa = (p: Planta, comeca = false) => (casaDe(p).cadeiras.length && !p.ctx.cozinha?.trabalhando ? p.ctx.comer.mesa(casaDe(p), comeca || p.ctx.player.anchor?.kind === 'sit') : undefined);

/** O cardápio de restaurante e pizzaria: pratos e bebidas, na mesa ou na marmita. */
export function cardapio(ctx: CtxServico, s: Servico, mesa: () => MesaDaCompra | undefined): () => void {
  const pratos = (s.dados?.pratos ?? []).map(([id, nome, preco]) => ({ id: itemDoPrato(id), nome, preco }));
  const produtos = [...pratos, ...(s.dados?.produtos ?? []).map(([id, preco]) => ({ id, nome: itemName(id), preco }))];
  return () =>
    ctx.panel.open({
      title: s.nome.toUpperCase(),
      seller: s.dono,
      greeting: `${greeting(ctx.clock.hour)}!`,
      placeId: `servico${s.id}`,
      products: produtos,
      wallet: ctx.wallet,
      fiadoLimit: 0,
      names: Object.fromEntries(produtos.map((q) => [q.id, q.nome])),
      mesa: mesa(),
    });
}

/** O que fazer sentado à mesa de um restaurante. */
export class Mesas {
  readonly cardapio: () => void;

  constructor(private p: Planta) {
    this.cardapio = cardapio(p.ctx, p.s, () => mesaDaCasa(p, true));
  }
  readonly come = (): Action[] => {
    if (ocupado()) return [];
    const { ctx, s } = this.p;
    return [...(atende(s, ctx.clock) ? [{ label: 'Pedir o cardápio', run: this.cardapio }] : []), { label: 'Comer da sacola', run: () => ctx.openBag?.() }];
  };
  /** Cadeira livre de uma mesa (já desenhada). */
  lugar(x: number, z: number, ry: number, h = 0.46): void {
    cadeira(this.p, x, z, ry, h, 0.758, 0.47, this.come);
  }
}

export const PRATOS = [COMIDA.baiao, COMIDA.carne, COMIDA.salada, COMIDA.farofa];

/** Bebedouro, café de graça e afins: uma ação que soma numa necessidade. */
export function deGraca(p: Planta, nome: string, label: string, x: number, z: number, soma: Partial<Record<'sede' | 'fome' | 'energia' | 'higiene' | 'diversao', number>>, texto: string): void {
  p.ponto(nome, x, 1, z, 1.0, () => [
    {
      label,
      run: () => {
        for (const [k, n] of Object.entries(soma)) p.ctx.needs?.add(k as 'sede', n);
        p.ctx.audio.oneShot('drink', p.em(x, 1, z));
        p.ctx.hud.toast(texto, 2.5);
      },
    },
  ]);
}

/** Ação paga que faz o tempo passar. */
export function atividade(p: Planta, label: string, preco: number, texto: string, minutos: number, diversao: number, fim: () => string): Action {
  return {
    label: preco ? `${label} (${brl(preco)})` : label,
    run: () => {
      if (ocupado() || !paga(p.ctx, p.s.dono, preco)) return;
      passaTempo(p.ctx, texto, minutos, diversao, fim);
    },
  };
}

/** Quem atende, já no lugar. */
export function dono(p: Planta, x: number, z: number, roupa?: Partial<Outfit>, ry = 0): Pessoa {
  return p.pessoa(lookDoDono(p, roupa), x, z, ry, 'atende', 0, () => !p.ctx.negocios?.faltou(p.s.id));
}
