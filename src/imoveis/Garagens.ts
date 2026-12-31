import * as THREE from 'three';
import type { Dados } from '../core/Salvo';
import type { Action } from '../interaction/Interaction';
import type { Garage, Vehicle } from '../vehicles/Vehicle';
import { ocupa, ocupado } from '../world/comercio/util';
import type { Servico } from '../world/servicos/dados';
import type { CtxServico } from '../world/servicos/Planta';
import { CASAS, PORTAO_DA_GARAGEM, casaDe, type IdCasa } from './dados';
import type { Imoveis } from './Imoveis';

/** A que distância do portão da garagem já dá para guardar (m). */
const PERTO = 11;
/** O mais comprido que cabe (m). */
const CABE = 5.3;

export interface RuaDasGaragens {
  garage: Garage;
  /** Veículos que são do jogador. */
  meus: () => Vehicle[];
  /** Rua livre perto daqui e o rumo dela. */
  naRua: (p: THREE.Vector3) => THREE.Vector3 | null;
  rumo: (p: THREE.Vector3) => number;
  prepara: (p: THREE.Vector3) => void;
}

/** Os veículos guardados nas garagens das casas compradas: somem da rua e aparecem lá dentro. */
export class Garagens {
  readonly nela = new Map<Vehicle, IdCasa>();

  constructor(
    private ctx: CtxServico,
    private im: Imoveis,
    private rua: RuaDasGaragens,
  ) {
    const antes = rua.garage.extra;
    rua.garage.extra = (v) => this.noVeiculo(v) ?? antes?.(v) ?? null;
  }
  da(id: IdCasa): Vehicle[] {
    return [...this.nela].filter(([, c]) => c === id).map(([v]) => v);
  }
  /** O veículo do jogador parado na frente deste lugar. */
  naPorta(s: Servico): Vehicle | null {
    const d = (v: Vehicle) => Math.min(...s.portas.map((p) => Math.hypot(p.x - v.position.x, p.z - v.position.z)));
    return this.rua.meus().filter((v) => !v.guardado && d(v) < 16).sort((a, b) => d(a) - d(b))[0] ?? null;
  }
  private portao(id: IdCasa): THREE.Vector3 {
    const [x, z] = PORTAO_DA_GARAGEM[id]!;
    return new THREE.Vector3(x, this.im.servico(id).portas[0].y, z);
  }

  /** Dirigindo perto da garagem de uma casa sua. */
  private noVeiculo(v: Vehicle): Action | null {
    if (!v.driven || Math.abs(v.speed) > 3 || ocupado()) return null;
    const p = v.position;
    const c = CASAS.find((q) => q.vagas && this.im.minha(q.id) && Math.hypot(this.portao(q.id).x - p.x, this.portao(q.id).z - p.z) < PERTO);
    if (!c || !this.rua.meus().includes(v)) return null;
    const [a, b] = v.feito.pontas;
    if (Math.abs(a - b) > CABE) return { label: 'Garagem: não cabe', run: () => this.ctx.hud.toast('Esse é grande demais para a garagem.', 4) };
    if (this.da(c.id).length >= c.vagas) return { label: 'Garagem cheia', run: () => this.ctx.hud.toast(`A garagem de ${c.nome} já está cheia. Tire um veículo antes.`, 5) };
    return { label: 'Guardar na garagem', run: () => this.guardaVeiculo(v, c.id) };
  }
  guardaVeiculo(v: Vehicle, id: IdCasa): void {
    const { ctx, im } = this;
    ocupa();
    ctx.audio.oneShot('door', v.position);
    ctx.hud.fade('Guardando na garagem...', () => {
      ctx.player.standUp();
      this.poe(v, id);
      const s = im.servico(id);
      im.m.interiores.poe(s, s.portas[0]);
      const onde = im.naGaragem.get(im.m.interiores.dentro!);
      if (onde) (ctx.player.teleport(onde.clone().setY(onde.y + 0.97)), im.m.interiores.vira(Math.PI));
      ctx.hud.toast(`${v.name} está na garagem.`, 4);
    }, 700);
  }
  private poe(v: Vehicle, id: IdCasa): void {
    this.nela.set(v, id);
    v.guarda(this.im.servico(id));
    this.im.m.interiores.esquece(this.im.servico(id));
  }
  /** Sai dirigindo da garagem. */
  tira(v: Vehicle): void {
    const { ctx, im } = this;
    const id = this.nela.get(v);
    if (!id || ocupado()) return;
    ocupa();
    ctx.audio.oneShot('door', ctx.player.feet());
    ctx.hud.fade('Saindo da garagem...', () => {
      im.m.interiores.volta();
      this.solta(v);
      v.enter();
    }, 700);
  }
  /** Volta para a rua, na frente do portão. */
  private solta(v: Vehicle): void {
    const id = this.nela.get(v)!;
    this.nela.delete(v);
    this.im.m.interiores.esquece(this.im.servico(id));
    if (!this.rua.garage.list.includes(v)) return;
    const p = this.portao(id);
    this.rua.prepara(p);
    const onde = this.rua.naRua(p) ?? p;
    this.ctx.b.scene.add(v.group);
    v.solta();
    v.place(onde, this.rua.rumo(onde));
  }
  /** A casa não é mais do jogador. */
  esvazia(id: IdCasa): void {
    for (const v of this.da(id)) this.solta(v);
  }
  /** Foi buscado por outra pessoa (o Cadim): já está na rua. */
  esquece(v: Vehicle): void {
    const id = this.nela.get(v);
    if (!id) return;
    this.nela.delete(v);
    this.im.m.interiores.esquece(this.im.servico(id));
    this.ctx.b.scene.add(v.group);
    v.solta();
  }

  guarda(): Dados {
    return Object.fromEntries([...this.nela].map(([v, id]) => [v.id, id]));
  }
  /** Antes de aplicar o jogo salvo: ninguém guardado. */
  limpa(): void {
    for (const [v, id] of this.nela) {
      this.im.m.interiores.esquece(this.im.servico(id));
      if (!this.rua.garage.list.includes(v)) continue;
      this.ctx.b.scene.add(v.group);
      v.solta();
    }
    this.nela.clear();
  }
  volta(d: Dados): void {
    for (const [vid, casa] of Object.entries(d)) {
      const v = this.rua.garage.list.find((q) => q.id === vid);
      const c = CASAS.find((q) => q.id === casa);
      if (v && c && !v.driven && this.im.minha(c.id) && this.da(c.id).length < c.vagas) this.poe(v, c.id);
    }
  }
}
export const vagasDe = (id: IdCasa): number => casaDe(id).vagas;
