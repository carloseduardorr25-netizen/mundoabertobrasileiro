import * as THREE from 'three';
import type { Builder } from './Builder';
import type { FacName } from './city/fachadas';
import { COL, cor } from './city/malha';
import { signTexture, steelDoorTexture } from './textures';

/**
 * Fachadas do comércio da avenida (lado norte, frente para o sul em z = -9): paredes de reboco
 * com barra pintada, marquise, platibanda com o letreiro pintado e a porta de aço de enrolar.
 */

/** Frente e fundo do comércio. */
export const FRENTE = -9;
export const FUNDO = -19;

export interface Fachada {
  x0: number;
  x1: number;
  /** Vão da porta: de onde a onde e até que altura. */
  vao: [number, number, number];
  piso: number;
  cor: string;
  barra: string;
  letreiro: { nome: string; sub?: string; bg: string; fg: string };
  /** Tem um andar em cima (moradia do dono). */
  andar?: boolean;
  /** Altura da laje. */
  h: number;
}

const BRANCO = new THREE.Color(1, 1, 1);

export function fachadaDeLoja(b: Builder, f: Fachada): void {
  const k = b.kit;
  const { x0, x1, piso, h } = f;
  const [v0, v1, vh] = f.vao;
  const c = cor(f.cor);
  const barra = cor(f.barra);
  const topo = f.andar ? 6.5 : h + 1.75;
  const z = FRENTE + 0.03;
  const pb = k.pb;
  const vaoY = piso + vh;
  pb.wall = [0, topo];
  // frente: pilares com a barra, e a parede acima do vão
  for (const [a, d] of [
    [x0, v0],
    [v1, x1],
  ]) {
    k.parede('reboco', '+z', z, a, d, 0, 1.05, barra);
    k.parede('reboco', '+z', z, a, d, 1.05, vaoY, c);
  }
  k.parede('reboco', '+z', z, x0, x1, vaoY, topo, c);
  // lados e fundo: quase sempre sem pintura
  const lado: FacName = 'reboco_velho';
  const cinza = c.clone().lerp(cor('#b9b2a4'), 0.6);
  for (const [s, p] of [
    ['-x', x0 - 0.02],
    ['+x', x1 + 0.02],
  ] as ['-x' | '+x', number][]) {
    k.parede(lado, s, p, FUNDO, z, 0, h + 0.15, cinza);
    if (f.andar) k.parede('tijolo', s, p, FUNDO + 2, z, h + 0.15, topo, BRANCO);
    else k.parede(lado, s, p, z - 0.3, z, h + 0.15, topo, cinza);
  }
  k.parede('tijolo', '-z', FUNDO - 0.02, x0, x1, 0, h + 0.15, BRANCO);
  pb.wall = null;
  // laje e costas da platibanda (vistas de cima, voando)
  if (f.andar) {
    k.parede('tijolo', '-z', FUNDO + 2, x0, x1, h + 0.15, topo, BRANCO);
    k.laje('fibro', x0, FUNDO + 2, x1, z, topo - 0.1, cor('#a9a59b'));
    k.laje('laje', x0, FUNDO, x1, FUNDO + 2, h + 0.16, cor('#b7b2a6'));
    b.physics.addStaticBox([x1 - x0, topo - h, FRENTE - FUNDO - 2], [(x0 + x1) / 2, (topo + h) / 2, (FRENTE + FUNDO + 2) / 2]);
  } else {
    k.parede(lado, '-z', z - 0.3, x0, x1, h + 0.15, topo, cinza);
    k.laje('laje', x0, z - 0.3, x1, z, topo, cinza);
    k.laje('laje', x0, FUNDO, x1, z - 0.3, h + 0.16, cor('#b7b2a6'));
    b.physics.addStaticBox([x1 - x0, topo - h, 0.3], [(x0 + x1) / 2, (topo + h) / 2, FRENTE - 0.15]);
  }
  // marquise de concreto e a pingadeira no alto
  k.caixa('concreto', [x1 - x0, 0.13, 1.15], [(x0 + x1) / 2, vaoY + 0.2, z + 0.56], COL.concreto, { baixo: true, topo: ['laje', cor('#a7a196')] });
  k.caixa('concreto', [x1 - x0 + 0.1, 0.09, 0.2], [(x0 + x1) / 2, topo, z - 0.06], COL.concreto, { colide: false, baixo: true });
  // letreiro pintado na parede
  const { nome, sub, bg, fg } = f.letreiro;
  const lw = Math.min(x1 - x0 - 0.5, 6);
  const lh = lw / 4;
  const ly = f.andar ? vaoY + 0.45 + lh / 2 : (vaoY + 0.33 + topo) / 2;
  b.plane(lw, lh, [(x0 + x1) / 2, ly, z + 0.02], signTexture(nome, bg, fg, sub));
  if (f.andar) {
    const y = ly + lh / 2 + 0.25;
    const m = (x0 + x1) / 2;
    for (const wx of [m - (x1 - x0) / 4, m + (x1 - x0) / 4]) k.parede('janela_alum', '+z', z + 0.03, wx - 0.75, wx + 0.75, y, Math.min(y + 1.1, topo - 0.25), BRANCO, 2);
  }
  // lâmpada sobre o letreiro, relógio da luz e o cano da calha
  k.caixa('liso', [0.5, 0.07, 0.16], [(x0 + x1) / 2, ly + lh / 2 + 0.08, z + 0.3], COL.lampada, { colide: false, baixo: true, glow: 1 });
  k.haste('liso', [(x0 + x1) / 2, ly + lh / 2 + 0.13, z], [(x0 + x1) / 2, ly + lh / 2 + 0.13, z + 0.3], 0.02, COL.ferro);
  const px = x0 + 0.24;
  k.caixa('liso', [0.3, 0.42, 0.14], [px, 1.35, z + 0.07], cor('#c9c8c0'), { colide: false });
  k.haste('liso', [px, 1.77, z + 0.04], [px, vaoY + 0.2, z + 0.04], 0.018, cor('#8d8d88'));
}

/** Lados e verga de um vão na parede da frente (até onde a porta de aço ou a vista de dentro ficam). */
export function batentes(b: Builder, v0: number, v1: number, piso: number, vh: number, prof: number, c: THREE.Color): void {
  const k = b.kit;
  const z0 = FRENTE - prof;
  const z1 = FRENTE + 0.03;
  k.parede('reboco', '+x', v0, z0, z1, 0, piso + vh, c);
  k.parede('reboco', '-x', v1, z0, z1, 0, piso + vh, c);
  k.laje('concreto', v0, z0, v1, z1, piso, COL.concreto);
  k.laje('concreto', v0, z0, v1, z1, piso + vh, COL.concretoEscuro, false);
  k.parede('concreto', '+z', z1, v0, v1, 0, piso, COL.concreto);
}

/** Portas de aço de enrolar das lojas da avenida: todas numa chamada de desenho. */
export class PortasDeAco {
  private malha: THREE.InstancedMesh;
  private lugares: { x: number; w: number; y: number; h: number; z: number }[] = [];
  private m = new THREE.Matrix4();

  constructor(scene: THREE.Scene, max = 12) {
    // a peça tem o topo na origem e "desce" esticando
    const g = new THREE.BoxGeometry(1, 1, 0.05);
    g.translate(0, -0.5, 0);
    this.malha = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ map: steelDoorTexture() }), max);
    this.malha.name = 'portas de aço';
    this.malha.count = 0;
    this.malha.frustumCulled = false;
    this.malha.castShadow = true;
    scene.add(this.malha);
  }

  /** Porta nova: meio, largura, altura de cima do vão, altura do vão e plano. */
  nova(x: number, w: number, y: number, h: number, z: number): number {
    const i = this.lugares.push({ x, w, y, h, z }) - 1;
    this.malha.count = this.lugares.length;
    this.poe(i, 0);
    return i;
  }

  /** `k` = 0 fechada até o chão, 1 enrolada em cima. */
  poe(i: number, k: number): void {
    const l = this.lugares[i];
    this.m.makeScale(l.w, THREE.MathUtils.lerp(l.h, l.h * 0.07, k), 1).setPosition(l.x, l.y, l.z);
    this.malha.setMatrixAt(i, this.m);
    this.malha.instanceMatrix.needsUpdate = true;
  }
}
