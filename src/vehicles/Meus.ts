import * as THREE from 'three';
import { lista, type Dados } from '../core/Salvo';
import type { PropCtx } from '../interaction/props';
import type { Garage, Vehicle } from './Vehicle';
import { MODELOS } from './catalogo';
import { novoVeiculo } from './novo';
import type { NomeFeito } from './oficina';

/** Os veículos que o jogador comprou ou ganhou: um de cada modelo, ficam onde ele deixar. */
export class Meus {
  readonly todos = new Map<Vehicle, string>();

  constructor(
    private ctx: PropCtx,
    private garage: Garage,
    /** O que se vende ou se ganha (o resto não volta de um jogo salvo). */
    private vale: (modelo: string) => boolean,
  ) {}

  tem(modelo: NomeFeito): Vehicle | null {
    return [...this.todos.keys()].find((v) => v.modeloId === modelo) ?? null;
  }

  nasce(modelo: NomeFeito, cor: string, pos: THREE.Vector3, rumo: number): Vehicle {
    const v = this.garage.add(novoVeiculo(this.ctx, { id: `meu-${modelo}`, modelo, name: MODELOS[modelo].nome, color: cor, pos, heading: rumo }));
    this.todos.set(v, cor);
    return v;
  }

  guarda(): Dados {
    return { lista: [...this.todos].map(([v, cor]) => [v.modeloId, cor]) };
  }
  /** Precisa voltar antes da parte dos veículos, que põe cada um no lugar. */
  volta(d: Dados): void {
    for (const v of this.todos.keys()) this.garage.tira(v);
    this.todos.clear();
    for (const q of lista(d.lista)) {
      const [modelo, cor] = lista(q);
      if (typeof modelo !== 'string' || !Object.hasOwn(MODELOS, modelo) || !this.vale(modelo) || typeof cor !== 'string' || !/^#[0-9a-f]{6}$/i.test(cor) || this.tem(modelo as NomeFeito)) continue;
      this.nasce(modelo as NomeFeito, cor, new THREE.Vector3(-2.4, 0.3, 40), 0);
    }
  }
}
