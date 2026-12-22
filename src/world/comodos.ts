import type * as THREE from 'three';

/**
 * Interior de uma casa ou loja. Da rua não dá para ver os móveis, então eles só entram no desenho
 * quando a câmera chega perto (ou quando a porta está aberta): é o que mais pesava no começo do jogo.
 */
export interface Comodo {
  nome: string;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  /** Altura do teto: o que está em cima da laje é de fora. */
  topo: number;
  /** Da posição da câmera dá para ver lá dentro? */
  ve: (camera: THREE.Vector3) => boolean;
  /** Quanta luz tem lá dentro (0 a 1), para o desenho que aparece no lugar do interior. */
  luz: () => number;
  /** Móveis e objetos parados (preenchido ao juntar o cenário). */
  malhas: THREE.Object3D[];
  /** Desenho que cobre as portas e janelas quando o interior não aparece. */
  tampa: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | null;
}

/** As paredes do lugar (que se veem de fora) ficam na beirada do retângulo. */
const BEIRA = 0.1;

export function novoComodo(c: Pick<Comodo, 'nome' | 'x0' | 'z0' | 'x1' | 'z1' | 'topo' | 've' | 'luz'>): Comodo {
  return { ...c, malhas: [], tampa: null };
}

/** Em que cômodo a peça cabe inteira (índice), ou -1 se ela é de fora. */
export function comodoDaCaixa(comodos: Comodo[], b: THREE.Box3): number {
  return comodos.findIndex((c) => b.min.y < c.topo && b.min.x > c.x0 + BEIRA && b.max.x < c.x1 - BEIRA && b.min.z > c.z0 + BEIRA && b.max.z < c.z1 - BEIRA);
}

export function dentro(c: Comodo, p: THREE.Vector3, folga = 0): boolean {
  return p.y < c.topo && p.x > c.x0 - folga && p.x < c.x1 + folga && p.z > c.z0 - folga && p.z < c.z1 + folga;
}

/** Índice do cômodo onde está o ponto, ou -1. */
export function comodoEm(comodos: Comodo[], p: THREE.Vector3): number {
  return comodos.findIndex((c) => dentro(c, p, -BEIRA));
}
