import type * as THREE from 'three';
import type { Interactable } from '../../interaction/Interaction';
import type { Planta } from '../../world/servicos/Planta';
import type { Assento } from './Cliente';
import type { CasaId, Fogo } from './dados';
import { Rede, type Movel, type Pt } from './Rede';

/** O salão onde o turno acontece, nas medidas da planta (serve para os interiores e para a padaria da avenida). */
export interface Lugar {
  raiz: THREE.Object3D;
  e: 1 | -1;
  em(x: number, y: number, z: number): THREE.Vector3;
  /** De volta às medidas da planta. */
  de(p: THREE.Vector3): Pt;
  rede: Rede;
  /** Por onde os fregueses entram (o último ponto já é dentro). */
  chegada(): Pt[];
}

export interface Estacao {
  nome: string;
  /** Onde o objeto está, e onde se fica para usar. */
  x: number;
  y: number;
  z: number;
  raio: number;
  de: Pt;
  tipo: 'pega' | 'enche' | 'monta' | 'fogo' | 'corta' | 'lixo';
  /** O que se pega ou se tira daqui. */
  da?: string[];
  fogo?: Fogo;
  /** Onde fica cada coisa que está no fogo. */
  vagas?: [x: number, y: number, z: number][];
  aoUsar?: () => void;
}

export interface Posto {
  nome: string;
  assentos: Assento[];
  /** Onde o prato de cada um é servido. */
  prato: [x: number, y: number, z: number][];
  /** O ponto de usar e onde se fica para servir. */
  x: number;
  y: number;
  z: number;
  raio: number;
  de: Pt;
  /** No balcão paga na hora: não tem conta nem mesa para limpar. */
  balcao: boolean;
}

export interface Cozinha {
  casa: CasaId;
  lugar: Lugar;
  /** Quem manda. */
  chefe: string;
  chefeEm: Pt;
  postos: Posto[];
  estacoes: Estacao[];
  /** Onde se encerra o turno. */
  fim: Pt & { texto: string };
  /** Põe e tira do salão o que só se usa no turno. */
  poe: (itens: Interactable[]) => void;
  tira: (itens: Interactable[]) => void;
}

/** O salão de um interior de serviço. */
export function lugarDaPlanta(p: Planta): Lugar {
  let rede: Rede | null = null;
  return {
    raiz: p.raiz,
    e: p.e,
    em: (x, y, z) => p.em(x, y, z),
    de: (q) => ({ x: (q.x - p.origem.x) * p.e, z: q.z - p.origem.z }),
    get rede() {
      return (rede ??= new Rede(p.o.W, p.o.D, p.moveis));
    },
    chegada: () => [{ x: (Math.random() - 0.5) * 0.4, z: -0.4 }],
  };
}
export type { Movel };
