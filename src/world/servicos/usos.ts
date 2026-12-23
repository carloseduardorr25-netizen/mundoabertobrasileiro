import type * as THREE from 'three';
import type { Action } from '../../interaction/Interaction';
import { brl } from '../../economy/Wallet';
import { itemName } from '../../economy/Items';
import { greeting } from '../Bodega';
import { COMIDA } from '../dentro/figuras';
import { prato } from '../dentro/moveis';
import type { Look, Outfit } from '../../player/CharacterModel';
import { freguesLook, type Pessoa } from '../comercio/gente';
import { conversa, ocupado, paga, passaTempo, sorteia } from '../comercio/util';
import type { Planta } from './Planta';
import type { PratoCurto } from './dados';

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
  const produtos = (p.s.dados?.produtos ?? []).map(([id, preco]) => ({ id, nome: itemName(id), preco }));
  const names = Object.fromEntries(produtos.map((q) => [q.id, q.nome]));
  return () =>
    p.ctx.panel.open({
      title: p.s.nome.toUpperCase(),
      seller: p.s.dono,
      greeting: `${greeting(p.ctx.clock.hour)}! Vai querer o quê?`,
      placeId: `servico${p.s.id}`,
      products: produtos,
      wallet: p.ctx.wallet,
      fiadoLimit: 0,
      names,
      onBuy: () => p.ctx.audio.oneShot('click', onde),
    });
}

/** O ponto de falar com quem atende: a ação principal e a conversa. */
export function fala(p: Planta, x: number, z: number, principal: () => Action[], raio = 1.9): void {
  const papo = conversa(p.ctx, p.s.dono, p.s.dados?.falas ?? ['Opa!']);
  const converso = () => {
    const bicos = p.ctx.bicos?.opcoes(p.s, p) ?? [];
    if (!bicos.length) return papo();
    p.ctx.escolha.open(p.s.nome, `${p.s.dono}: "${sorteia(p.s.dados?.falas ?? ['Opa!'])}"`, [...bicos, { nome: 'Jogar conversa fora', detalhe: 'Uns minutos de prosa', cor: '#8a5a8a', botao: 'Prosear', faz: papo }]);
  };
  p.ponto(p.s.dono, x, 1.3, z, raio, () => (ocupado() ? [] : [...principal(), { label: p.ctx.bicos?.tem(p.s) ? 'Conversar / bicos' : 'Conversar', run: converso }].slice(0, 2)));
}

/** Comer sentado: pede-se no balcão e senta-se em qualquer mesa. */
export class Mesas {
  private servido: PratoCurto | null = null;
  private prato: THREE.Mesh;
  private lugares: { pos: THREE.Vector3; yaw: number }[] = [];

  constructor(
    private p: Planta,
    comida: number[],
    private alto = 0.758,
  ) {
    this.prato = p.sala.movel([p.origem.x, p.origem.y + alto, p.origem.z - 1], (t) => prato(t, 0, 0, 0, comida, 0.125));
    this.prato.visible = false;
    p.raiz.add(this.prato);
    p.cena.cada.push(() => {
      const a = p.ctx.player.anchor;
      const onde = this.servido && a ? this.lugares.find((q) => q.pos === a.pos) : undefined;
      this.prato.visible = !!onde;
      if (onde) this.prato.position.set(onde.pos.x + Math.sin(onde.yaw) * 0.5, p.origem.y + this.alto, onde.pos.z + Math.cos(onde.yaw) * 0.5);
    });
  }

  /** Cadeira livre de uma mesa (já desenhada). */
  lugar(x: number, z: number, ry: number, h = 0.46): void {
    const pos = this.p.assento('Cadeira', x, h, z, ry, () => this.come(), 'Sentar à mesa', -0.68);
    this.lugares.push({ pos, yaw: this.p.e * ry });
  }

  private come(): Action[] {
    const { ctx } = this.p;
    if (ocupado()) return [];
    const q = this.servido;
    if (!q) return [{ label: 'Pedir o cardápio', run: () => this.cardapio() }];
    return [
      {
        label: `Comer: ${q[1]}`,
        run: () =>
          void passaTempo(ctx, 'Comendo sem pressa...', 25, q[5], () => {
            this.servido = null;
            ctx.needs?.add('fome', q[3]);
            ctx.needs?.add('sede', q[4]);
            return 'Que comida boa! Bateu até aquele sono de depois do almoço.';
          }),
      },
    ];
  }

  cardapio(): void {
    const { p } = this;
    const pratos = p.s.dados?.pratos ?? [];
    p.ctx.panel.open({
      title: p.s.nome.toUpperCase(),
      seller: p.s.dono,
      greeting: this.servido ? 'Teu prato já tá servido. Senta que esfria!' : `${greeting(p.ctx.clock.hour)}! O que vai ser hoje?`,
      placeId: `servico${p.s.id}`,
      products: this.servido ? [] : pratos.map(([id, nome, preco]) => ({ id, nome, preco })),
      wallet: p.ctx.wallet,
      fiadoLimit: 0,
      names: {},
      servico: 'prato',
      rodape: 'O prato é servido na mesa: escolha uma cadeira e sente para comer.',
      onBuy: (q) => {
        this.servido = pratos.find((e) => e[0] === q.id) ?? null;
        if (!this.servido) return;
        p.ctx.hud.toast(p.ctx.player.anchor ? `${this.servido[1]} na mesa! Bom apetite.` : `${this.servido[1]} saindo! Escolha uma mesa e sente para comer.`, 5);
      },
    });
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
  return p.pessoa(lookDoDono(p, roupa), x, z, ry, 'atende');
}
