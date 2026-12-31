import type { Crime } from '../../crime/Crime';
import type { Imoveis } from '../../imoveis/Imoveis';
import type { Negocios } from '../../negocios/Negocios';
import type { Estadia } from '../../hotel/Estadia';
import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { Cena, type Action, type Interactable, type Interactions } from '../../interaction/Interaction';
import { seat } from '../../interaction/props';
import type { Bicos } from './Bicos';
import type { EmpregoEntregas } from '../../trabalhos/entregas/Entregas';
import type { EmpregoOficios } from '../../trabalhos/oficios/Oficios';
import type { EmpregoCozinha } from '../../trabalhos/cozinha/Emprego';
import type { Escola } from '../../escola/Escola';
import type { Movel } from '../../trabalhos/cozinha/Rede';
import type { EmpregoMercado } from '../../trabalhos/mercado/Mercado';
import type { Escolha } from '../../ui/Escolha';
import type { LoopKind } from '../../core/Audio';
import type { Look } from '../../player/CharacterModel';
import type { LojaCtx } from '../comercio/util';
import { Pessoa, freguesLook, type Jeito } from '../comercio/gente';
import type { Builder } from '../Builder';
import { novoComodo } from '../comodos';
import type { Cor, Molde } from '../dentro/molde';
import { hasteDeVentilador, pasDeVentilador, tubo } from '../dentro/moveis';
import { Sala } from '../dentro/sala';
import { sorteio, type Material } from '../dentro/texturas';
import { plaqueTexture } from '../textures';
import type { Servico } from './dados';

export interface CtxServico extends LojaCtx {
  escolha: Escolha;
  /** Os bicos que os donos oferecem na conversa. */
  bicos?: Bicos;
  /** O emprego do supermercado. */
  mercado?: EmpregoMercado;
  /** Os empregos de entregador. */
  entregas?: EmpregoEntregas;
  /** Os empregos de cozinha e balcão. */
  cozinha?: EmpregoCozinha;
  /** Os trabalhos de rua e de mão na massa. */
  oficios?: EmpregoOficios;
  /** A rua vista pela porta e pelas janelas da frente. */
  vistaDaRua?: THREE.Material;
  /** Casas à venda e compradas. */
  imoveis?: Imoveis;
  /** Os negócios do jogador. */
  negocios?: Negocios;
  /** O quarto de hotel onde o jogador está hospedado. */
  hotel?: Estadia;
  /** Sai do prédio com este texto na tela escura. */
  sair?: (texto: string) => void;
  /** A vida de estudante no Liceu. */
  escola?: Escola;
  /** Polícia, ficha e fama no bairro. */
  crime?: Crime;
}

type Faixas = { ate?: number; mat: Material; cor: Cor }[];

export interface MedidaDaPlanta {
  /** Largura, fundo e pé-direito (m). */
  W: number;
  D: number;
  /** O terreno começa antes do prédio: a porta da rua fica neste z (0 = na parede da frente). O fundo continua em −D. */
  frente?: number;
  H: number;
  /** Vão da porta da rua: largura e altura; o meio fica em x = 0. */
  porta: [number, number];
  /** Altura do olho e distância do fundo na foto da rua (o normal é 1,6 e 9 m). */
  vista?: { olho: number; longe: number };
  piso: [Material, Cor];
  paredes: Faixas;
  teto: [Material, Cor];
  rodape?: Cor;
  lampada?: string;
  forca?: number;
  /** Lâmpadas do teto: [x, z]. */
  luzes: [number, number][];
  /** Som de fundo (rádio, TV, ventilador). */
  som?: [tipo: LoopKind, volume: number, x: number, z: number];
  /** Largura, fundo e altura do que se vê da rua pela porta (prédio de várias salas). */
  vitrine?: [number, number, number];
  /** Prédio de várias salas: as paredes e a luz são por conta dele. */
  predio?: boolean;
  /** Tem ventilador ou ar: refresca. */
  fresco?: boolean;
}

/** O Liceu do Bairro: a escola grande, de várias salas. */
export const LICEU = 36;

/** O que cuida de um prédio de várias salas. */
export interface CuidaDoPredio {
  fecha(): void;
  /** Deixa visível só o que a câmera alcança pelas portas. */
  prepara(camera: THREE.PerspectiveCamera): void;
  /** As salas acesas mais perto do jogador: onde fica a lâmpada, a força e o retângulo dela. */
  acesas(x: number, z: number): { pos: THREE.Vector3; forca: number; q: [number, number, number, number] }[];
  /** Coisa que se mexe: só aparece quando a sala onde está aparece. */
  solto(obj: THREE.Object3D, x: number, z: number): void;
  descarta(): void;
}

/** Espessura das paredes de fora (m). */
const E = 0.3;

/**
 * O interior de um serviço: a sala, os móveis, quem está lá dentro e o que dá para fazer. As
 * medidas são da planta: x = 0 no meio da porta da rua, z = 0 na parede da frente (o fundo fica em
 * z = -D) e a altura contada do piso. A frente dos móveis (+z) olha para a rua.
 */
/** Prédios de várias salas nunca saem espelhados. */
const SEM_ESPELHO = new Set(['corretora', 'moradia', 'hotel']);
/** Para que lado a planta deste serviço fica (1 normal, −1 espelhada). */
export const ladoDaPlanta = (s: Servico): 1 | -1 => (s.id === LICEU || SEM_ESPELHO.has(s.tipo) || sorteio(s.semente)() < 0.5 ? 1 : -1);

export class Planta {
  readonly raiz = new THREE.Group();
  readonly cena = new Cena();
  readonly colisores: RAPIER.Collider[] = [];
  /** Delegacia: abre (1) e fecha (0) o portão da cela. */
  portao: ((k: number) => void) | null = null;
  /** A sala que os móveis de agora mobíliam (num prédio de várias salas, ver `naSala`). */
  sala: Sala;
  readonly ctx: CtxServico;
  m: Molde;
  vidro: Molde;
  readonly r: () => number;
  /** Espelha a planta (lojas iguais ficam diferentes). */
  readonly e: 1 | -1;
  /** As pessoas só aparecem com o lugar em uso. */
  open = true;
  /** Onde vão as peças soltas de agora (numa casa, o grupo do cômodo). */
  alvo: THREE.Object3D = this.raiz;
  /** Altura do piso que vale agora (andar de cima). */
  base = 0;
  /** Como desligar do jogo o que este interior ligou (sons, luzes, aparelhos). */
  readonly aoSair: (() => void)[] = [];
  /** Mudou por dentro (móvel novo, parede pintada): na próxima vez monta de novo. */
  velha = false;
  readonly pessoas: Pessoa[] = [];
  predio: CuidaDoPredio | null = null;
  /** Lugares por onde dá para andar, para os bicos: pegar e entregar. */
  readonly pega: THREE.Vector3[] = [];
  readonly entrega: THREE.Vector3[] = [];
  /** O que ocupa o chão, para quem anda aqui dentro achar caminho. */
  readonly moveis: Movel[] = [];
  /** As mesas do salão: `ocupada` já tem gente de enfeite. */
  readonly mesas: { x: number; z: number; alto: number; assento: number; ocupada: boolean }[] = [];

  constructor(
    base: CtxServico,
    readonly s: Servico,
    readonly o: MedidaDaPlanta,
    /** Meio da parede da frente, no piso (coordenadas do jogo). */
    readonly origem: THREE.Vector3,
  ) {
    const { W, D, H } = o;
    this.r = sorteio(s.semente);
    this.r();
    this.e = ladoDaPlanta(s);
    const { x, y, z } = origem;
    const [pl, pa] = o.porta;
    const comodo = novoComodo({ nome: s.nome, x0: x - W / 2, z0: z - D, x1: x + W / 2, z1: z, topo: y + H, ve: () => true, luz: () => 1 });
    const vao = { eixo: 'z' as const, p: z, a0: x - pl / 2, a1: x + pl / 2, y0: y, y1: y + pa };
    this.sala = new Sala(comodo, { x0: x - W / 2, z0: z - D, x1: x + W / 2, z1: z, y0: y, y1: y + H, vaos: [vao], corDaLampada: o.lampada, forca: o.forca });
    this.m = this.sala.m;
    this.vidro = this.sala.vidro;
    this.raiz.userData.sempre = true;
    this.raiz.name = 'interior';

    // o que os móveis e as pessoas criam vai para a cena daqui, e não para a da rua
    const { cena } = this;
    const ix = {
      add: <T extends Interactable>(i: T): T => (cena.itens.push(i), i),
      onUpdate: (fn: (dt: number) => void) => void cena.cada.push(fn),
      get locked() {
        return base.ix.locked;
      },
      set locked(i: Interactable | null) {
        base.ix.locked = i;
      },
    } as unknown as Interactions;
    const b = Object.create(base.b, { scene: { get: () => this.alvo }, salaEm: { value: () => this.sala } }) as Builder;
    this.ctx = Object.create(base, { ix: { value: ix }, b: { value: b } }) as CtxServico;

    if (o.predio) return;
    // casca
    const { sala: q } = this;
    q.piso(...o.piso);
    q.teto(...o.teto);
    const rod = o.rodape ?? null;
    for (const l of ['norte', 'oeste', 'leste'] as const) q.parede(l, o.paredes, [], rod);
    q.parede('sul', o.paredes, [[vao.a0, vao.a1, vao.y0, vao.y1]], rod);
    const fisica = base.b.physics;
    const caixa = (w: number, h: number, d: number, cx: number, cy: number, cz: number) => fisica.addStaticBox([w, h, d], [x + cx, y + cy, z + cz]);
    caixa(W + 2 * E, E, D + 3, 0, -E / 2, -D / 2 + 1);
    caixa(W + 2 * E, E, D + 2 * E, 0, H + E / 2, -D / 2);
    caixa(W + 2 * E, H, E, 0, H / 2, -D - E / 2);
    for (const l of [-1, 1]) caixa(E, H, D, l * (W / 2 + E / 2), H / 2, -D / 2);
    const lado = W / 2 - pl / 2;
    for (const l of [-1, 1]) if (lado > 0.02) caixa(lado, H, E, l * (pl / 2 + lado / 2), H / 2, E / 2);
    caixa(pl, H - pa, E, 0, pa + (H - pa) / 2, E / 2);
    // (do lado de fora da porta: ninguém passa daqui, e a câmera também não)
    caixa(pl + 2, H, E, 0, H / 2, 1.5);
    for (const l of [-1, 1]) caixa(E, H, 1.3, l * (pl / 2 + E / 2), H / 2, E + 0.6);
    // batente e soleira
    this.m.mat('liso', 0, { brilho: 0.25 });
    for (const l of [-1, 1]) this.poe(l * (pl / 2 - 0.03), 0.13, 0, () => this.m.bloco([0.07, pa, 0.28], [0, 0, 0], '#d8d2c4', { faces: 'ftde', tapa: false }));
    this.poe(0, 0.13, 0, () => this.m.bloco([pl, 0.07, 0.28], [0, pa - 0.035, 0], '#d8d2c4', { faces: 'ftb', tapa: false }));
    this.m.mat('granito', 0, { gira: true });
    this.poe(0, 0.5, 0, () => this.m.bloco([pl, 0.02, 1.0], [0, -0.015, 0], '#b9b2a4', { faces: 'c', tapa: false }));

    for (const [lx, lz] of o.luzes) {
      const p = this.em(lx, H - 0.06, lz);
      q.lampada([p.x, p.y, p.z]);
      this.m.em(p.x, p.y, p.z, 0, () => tubo(this.m));
    }
    q.luz.acesa.value = 1;
  }

  /** O que `fn` puser vai para esta sala do prédio. */
  naSala(q: Sala, fn: () => void): void {
    const antes = this.sala;
    this.sala = q;
    this.m = q.m;
    this.vidro = q.vidro;
    fn();
    this.sala = antes;
    this.m = antes.m;
    this.vidro = antes.vidro;
  }

  /** Um ponto da planta nas medidas do jogo (já espelhado). */
  em(x: number, y: number, z: number): THREE.Vector3 {
    return new THREE.Vector3(this.origem.x + this.e * x, this.origem.y + this.base + y, this.origem.z + z);
  }

  /** Põe um móvel no lugar. `ry` 0 olha para a rua; PI/2 olha para +x. */
  poe(x: number, z: number, ry: number, fn: () => void, y = 0): void {
    const p = this.em(x, y, z);
    this.m.em(p.x, p.y, p.z, this.e * ry, fn);
  }

  /** O mesmo, para móvel com vidro: `fn` desenha nos dois moldes. */
  poeV(x: number, z: number, ry: number, fn: () => void, y = 0): void {
    const p = this.em(x, y, z);
    this.m.em(p.x, p.y, p.z, this.e * ry, () => this.vidro.em(p.x, p.y, p.z, this.e * ry, fn));
  }

  solido(w: number, h: number, d: number, x: number, z: number, ry = 0, y = 0): void {
    const p = this.em(x, y + h / 2, z);
    const deitado = Math.abs(Math.sin(ry)) > 0.9;
    const reto = deitado || Math.abs(Math.sin(ry)) < 0.1;
    if (y < 1.6) this.moveis.push({ x, z, w: deitado ? d : w, d: deitado ? w : d });
    this.ctx.b.physics.addStaticBox(deitado ? [d, h, w] : [w, h, d], [p.x, p.y, p.z], reto ? 0 : this.e * ry);
  }

  /** Móvel que ocupa lugar: desenha e já deixa sólido (`tam` = largura, altura e fundo dele). */
  movel(x: number, z: number, ry: number, tam: [number, number, number], fn: () => void, vidro = false): void {
    if (vidro) this.poeV(x, z, ry, fn);
    else this.poe(x, z, ry, fn);
    this.solido(tam[0], tam[1], tam[2], x, z, ry);
  }

  /** Ventilador de teto girando. */
  ventilador(x: number, z: number): void {
    const { m, sala } = this;
    const p = this.em(x, sala.o.y1 - this.origem.y - this.base - 0.42, z);
    m.em(p.x, p.y, p.z, 0, () => hasteDeVentilador(m, 0.42));
    const pas = sala.movel([p.x, p.y, p.z], (t) => pasDeVentilador(t, '#a87b4e'));
    this.alvo.add(pas);
    this.predio?.solto(pas, x, z);
    this.cena.cada.push((dt) => void (pas.rotation.y += 9 * dt));
  }

  coluna(r: number, h: number, x: number, z: number): void {
    const p = this.em(x, h / 2, z);
    this.moveis.push({ x, z, w: r * 2, d: r * 2, leve: h < 0.8 });
    this.ctx.b.physics.addStaticCylinder(r, h, [p.x, p.y, p.z]);
  }

  /** Lugar de sentar: `h` é a altura do assento; levanta para o lado `sai` (negativo = para trás). */
  assento(nome: string, x: number, h: number, z: number, ry: number, acoes: () => Action[] = () => [], verbo = 'Sentar', sai = 0.68): THREE.Vector3 {
    const p = this.em(x, h, z);
    seat(this.ctx, nome, p, this.e * ry, acoes, verbo, sai);
    return p;
  }

  pessoa(look: () => Look, x: number, z: number, ry: number, jeito: Jeito, y = 0, quando?: () => boolean): Pessoa {
    const p = new Pessoa(this.ctx, this, { look, pos: this.em(x, y, z), yaw: this.e * ry, jeito, quando });
    return p;
  }

  /** Um freguês qualquer (sempre o mesmo neste lugar). */
  fregues(x: number, z: number, ry: number, jeito: Jeito, y = 0, quando?: () => boolean): Pessoa {
    const j = (['senhor', 'senhora', 'moça', 'rapaz'] as const)[Math.floor(this.r() * 4)];
    const nome = `freguês ${Math.floor(this.r() * 9999)}`;
    return this.pessoa(() => freguesLook({ nome, jeito: j }), x, z, ry, jeito, y, quando);
  }

  ponto(name: string, x: number, y: number, z: number, radius: number, actions: () => Action[]): Interactable {
    const i = { name, pos: this.em(x, y, z), radius, actions };
    this.cena.itens.push(i);
    return i;
  }

  /** Placa pintada na parede (ou onde for), virada para `ry`. */
  placa(linhas: string[], w: number, h: number, x: number, y: number, z: number, ry: number, fundo?: string, letra?: string): void {
    const p = this.em(x, y, z);
    const malha = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: plaqueTexture(linhas, fundo, letra) }));
    malha.position.copy(p);
    malha.rotation.y = this.e * ry;
    this.alvo.add(malha);
  }

  /** Janela da parede da frente: mostra a rua de verdade (ver `Interiores.vista`). */
  janelaDaRua(x: number, z: number, w: number, y0: number, y1: number): void {
    if (!this.ctx.vistaDaRua) return;
    const malha = new THREE.Mesh(new THREE.PlaneGeometry(w, y1 - y0), this.ctx.vistaDaRua);
    malha.position.copy(this.em(x, (y0 + y1) / 2, z + 0.09));
    malha.rotation.y = Math.PI;
    malha.name = 'janela da rua';
    this.alvo.add(malha);
  }

  /** Acabou de montar: calcula a luz e entrega as malhas. */
  fecha(): void {
    if (this.predio) return this.predio.fecha();
    for (const malha of this.sala.fecha()) {
      malha.visible = true;
      this.raiz.add(malha);
      malha.updateMatrixWorld(true);
    }
  }

  /** Joga fora o que só este lugar usa. */
  descarta(): void {
    for (const fn of this.aoSair) fn();
    this.predio?.descarta();
    for (const c of this.colisores) this.ctx.b.physics.world.removeCollider(c, false);
    for (const malha of this.sala.malhas) malha.geometry.dispose();
    this.sala.material.dispose();
    for (const p of this.pessoas) p.modelo?.descarta();
    // (as peças soltas da cena: letreiros, telas, vidros)
    this.raiz.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    this.raiz.removeFromParent();
  }
}
