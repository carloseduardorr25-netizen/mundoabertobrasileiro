import type { Vector3 } from 'three';
import type { Household } from '../../economy/Household';
import type { Salvo } from '../../core/Salvo';
import type { CtxServico } from './Planta';
import { Interiores, pontoDaPorta, type Cenario } from './Interiores';
import { Ficha, PLANTAS, type Jogo } from './plantas';
import { FOTO, FOTOS, PortasAbertas } from './PortasAbertas';
import { armario } from '../../economy/Armario';
import { servicosDaCidade, type Servico } from './dados';

/** Os 141 serviços da cidade: portas, interiores e o que funciona na calçada. */
export class Servicos {
  readonly lista: Servico[];
  readonly ficha = new Ficha();
  readonly interiores: Interiores;
  /** O que `ferramentas/portas/fotografa.cjs` precisa saber para tirar as fotos das portas. */
  readonly fotos = FOTOS;
  readonly foto = FOTO;
  private abertas: PortasAbertas;

  constructor(ctx: CtxServico & { salvo: Salvo }, household: Household, private c: Cenario) {
    this.lista = servicosDaCidade(c.city.data);
    ctx.salvo.parte('servicos', this.ficha, { importante: true });
    ctx.salvo.parte('armario', armario, { importante: true });
    const jogo: Jogo = { ficha: this.ficha, household };
    this.interiores = new Interiores(ctx, jogo, c);
    for (const s of this.lista) {
      if (!PLANTAS[s.tipo]) continue;
      for (const porta of s.portas) ctx.ix.add(pontoDaPorta(s, porta, ctx, () => this.interiores.entra(s, porta)));
    }
    this.abertas = new PortasAbertas(this.lista, ctx.clock);
    c.scene.add(this.abertas.malha);
  }

  /** Dentro de um serviço, o lugar que vale para salvar é a calçada na frente da porta. */
  calcada(): Vector3 | null {
    const { porta } = this.interiores;
    if (!this.interiores.dentro || !porta) return null;
    const { pos } = Interiores.soleira(porta);
    return pos.setY(pos.y + 0.95);
  }

  update(dt: number, horas: number): void {
    this.interiores.update(dt, horas);
    if (!this.interiores.dentro) this.abertas.update(dt, this.c.camera.position, this.c.dayNight.daylight);
  }
}
