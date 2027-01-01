import type * as THREE from 'three';
import { dados, type Dados } from '../core/Salvo';
import type { MapServico } from '../ui/BigMap';
import type { City } from '../world/city/City';
import type { CityData } from '../world/city/CityData';
import type { CtxServico } from '../world/servicos/Planta';
import { Barracas } from './Barracas';
import { LagoaDaMata } from './LagoaDaMata';
import { Pelada } from './pelada/Pelada';

/** O lazer de dia: as barracas da praia, a lagoa da floresta e o campeonato de pelada. */
export class Lazer {
  readonly barracas: Barracas;
  readonly lagoa: LagoaDaMata;
  readonly pelada: Pelada;
  readonly noMapa: MapServico[];
  constructor(c: () => CtxServico, m: { data: CityData; city: City; camera: THREE.PerspectiveCamera }, touch: boolean) {
    this.barracas = new Barracas(c, m.data);
    this.lagoa = new LagoaDaMata(c, m.data, m.city.leafMat);
    this.pelada = new Pelada(c, m.data, m.camera, touch);
    this.noMapa = [...this.barracas.noMapa, this.lagoa.noMapa, this.pelada.noMapa];
    const [caju, onda, mata] = this.noMapa;
    this.pelada.lugares = [
      { nome: caju.nome, x: caju.x, z: caju.z, conta: 'Na Praia do Sol: mesa, peixe, redes na sombra e chuveirão. Forró do trio na sexta à noite, no sábado e no domingo.' },
      { nome: onda.nome, x: onda.x, z: onda.z, conta: 'Na Praia do Sol: toboágua com piscina, espreguiçadeiras, açaí e o balcão de jangada.' },
      { nome: mata.nome, x: mata.x, z: mata.z, conta: 'Ao lado do Anel: churrasco com os amigos, paredão de som, deck, balanço de corda e pneu de boiar.' },
    ];
  }
  /** Uma partida em andamento: ela manda no corpo, na câmera e nos botões. */
  get ativo(): boolean {
    return this.pelada.ativo;
  }
  guarda(): Dados {
    return { lagoa: this.lagoa.guarda(), pelada: this.pelada.guarda() };
  }
  volta(d: Dados): void {
    this.lagoa.volta(dados(d.lagoa));
    this.pelada.volta(dados(d.pelada));
  }
}
