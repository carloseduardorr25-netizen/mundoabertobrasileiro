import * as THREE from 'three';
import type { ShopPanel } from '../../ui/ShopPanel';
import type { PropCtx } from '../../interaction/props';
import type { Storefront } from '../Storefront';
import type { Visual } from '../../visual/Visual';
import { comenta } from '../../radio/povo';
import type { Comer } from '../../comer/Comer';

export interface LojaCtx extends PropCtx {
  panel: ShopPanel;
  /** Comer na mesa e da sacola. */
  comer: Comer;
  /** Escolher cabelo, barba e roupa. */
  visual: Visual;
}

export const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const sorteia = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];

/** Atalhos para montar uma loja: altura contada a partir do piso dela. */
export function monta(ctx: LojaCtx, s: Storefront) {
  const { m, vidro } = s.sala;
  const { F } = s;
  return {
    m,
    vidro,
    /** Põe móvel no lugar, girado (a frente dele é +z). */
    poe: (x: number, y: number, z: number, ry: number, fn: () => void) => m.em(x, F + y, z, ry, fn),
    /** Bloco sólido: largura, altura e fundo; meio em x e z, embaixo em y. */
    solido: (w: number, h: number, d: number, x: number, z: number, y = 0) => ctx.b.physics.addStaticBox([w, h, d], [x, F + y + h / 2, z]),
    coluna: (r: number, h: number, x: number, z: number) => ctx.b.physics.addStaticCylinder(r, h, [x, F + h / 2, z]),
  };
}

let ate = 0;
/** Passa um tempo fazendo alguma coisa: a tela escurece, o relógio anda e a diversão sobe. */
export function passaTempo(ctx: PropCtx, texto: string, minutos: number, diversao: number, fim: () => string): boolean {
  if (performance.now() < ate) return false;
  ate = performance.now() + 2200;
  ctx.hud.fade(texto, () => {
    ctx.clock.advance(minutos);
    ctx.needs?.add('diversao', diversao);
    ctx.hud.toast(fim(), 6);
  });
  return true;
}
/** Vai escurecer a tela por conta própria (elevador) ou passar por uma porta: segura os outros (`ms`). */
export const ocupa = (ms = 2200) => void (ate = performance.now() + ms);
/** Está no meio de alguma coisa (tela escura)? */
export const ocupado = () => performance.now() < ate;

/** Puxar conversa: uma fala de cada vez, em ordem. */
export function conversa(ctx: PropCtx, dono: string, falas: string[]): () => void {
  let n = Math.floor(Math.random() * falas.length);
  return () => {
    const suja = ctx.needs && ctx.needs.higiene < 25 ? ' ...E um banhozinho, hein?' : '';
    ctx.hud.toast(`${dono}: "${comenta(ctx, 'loja', 0.55) ?? falas[n++ % falas.length]}"${suja}`, 5);
    ctx.needs?.add('diversao', 3);
  };
}

/** Paga na hora ou avisa que falta dinheiro. */
export function paga(ctx: PropCtx, dono: string, preco: number): boolean {
  if (ctx.wallet.pay(preco)) return true;
  ctx.hud.toast(`${dono}: "Tá faltando dinheiro, macho."`);
  return false;
}
