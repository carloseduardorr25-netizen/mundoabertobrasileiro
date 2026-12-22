import * as THREE from 'three';
import type { Builder } from './Builder';
import type { FacName } from './city/fachadas';
import { COL, cor } from './city/malha';
import { signTexture, steelDoorTexture } from './textures';
import type { PlaceId } from '../economy/Schedule';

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

// ------------------------------------------------------------------ lojas sem interior

export interface Loja {
  id: PlaceId;
  nome: string;
  sub?: string;
  cor: string;
  barra: string;
  bg: string;
  fg: string;
  largura: number;
  andar?: boolean;
  dentro: 'telas' | 'mesas' | 'prateleiras' | 'espelhos';
}

/** Loja que abre e fecha pelo horário: 0 = porta embaixo, 1 = enrolada. */
export interface PortaDeLoja {
  id: PlaceId;
  aberta: number;
}

/** Desenho do que se vê pela porta aberta: fundo, chão em perspectiva, luz e os móveis de cada tipo. */
export function pinturaDeDentro(tipo: Loja['dentro'], semente: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 176;
  const g = c.getContext('2d')!;
  let s = semente;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const W = 512;
  const H = 176;
  // parede do fundo, teto, lados e chão em perspectiva
  const [a, d, y0, y1] = [96, W - 96, 34, 112];
  g.fillStyle = '#d9cfb4';
  g.fillRect(0, 0, W, H);
  const quad = (p: number[], cor: string) => {
    g.fillStyle = cor;
    g.beginPath();
    for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
    g.closePath();
    g.fill();
  };
  quad([0, 0, W, 0, d, y0, a, y0], '#b8b09c');
  quad([0, 0, a, y0, a, y1, 0, H], '#c4b999');
  quad([W, 0, d, y0, d, y1, W, H], '#a99f84');
  quad([0, H, W, H, d, y1, a, y1], '#7d6a55');
  g.strokeStyle = 'rgba(40,30,20,0.3)';
  for (let i = -6; i <= 14; i++) {
    g.beginPath();
    g.moveTo((i / 8) * W, H);
    g.lineTo(a + (((i / 8) * W) / W) * (d - a), y1);
    g.stroke();
  }
  const cores = ['#e0443a', '#f2c12e', '#2f8f3a', '#2c63b8', '#f4efe2', '#8a4b2a', '#6a3fa0', '#1d1d1d', '#e98d2f'];
  const luz = (x: number) => {
    quad([x - 22, 8, x + 22, 8, x + 16, 14, x - 16, 14], '#fdfdf2');
    const gr = g.createRadialGradient(x, 14, 2, x, 30, 90);
    gr.addColorStop(0, 'rgba(255,250,220,0.55)');
    gr.addColorStop(1, 'rgba(255,250,220,0)');
    g.fillStyle = gr;
    g.fillRect(x - 100, 0, 200, 120);
  };
  if (tipo === 'prateleiras') {
    for (const y of [48, 68, 88, 108]) {
      g.fillStyle = '#6b4a2e';
      g.fillRect(a, y, d - a, 3);
      for (let x = a + 2; x < d - 6; ) {
        const w = 5 + rnd() * 9;
        const h = 8 + rnd() * 9;
        g.fillStyle = cores[Math.floor(rnd() * cores.length)];
        g.fillRect(x, y - h, w, h);
        x += w + 1;
      }
    }
    for (let i = 0; i < 5; i++) {
      g.fillStyle = cores[Math.floor(rnd() * cores.length)];
      const x = 20 + i * 13;
      g.fillRect(x, 60 + i * 5, 10, 60 - i * 6);
      g.fillRect(W - x - 10, 60 + i * 5, 10, 60 - i * 6);
    }
    quad([170, 176, 342, 176, 330, 118, 182, 118], '#6f4a30');
    quad([176, 118, 336, 118, 332, 112, 180, 112], '#d8cfb8');
  } else if (tipo === 'telas') {
    for (let i = 0; i < 6; i++) {
      const x = a + 6 + i * 52;
      g.fillStyle = ['#23262b', '#7b1f1f', '#1f3f7b'][i % 3];
      g.fillRect(x, 58, 40, 62);
      g.fillStyle = ['#4fd0ff', '#ffe27a', '#8dff9a', '#ff8fb0'][Math.floor(rnd() * 4)];
      g.fillRect(x + 5, 64, 30, 22);
      g.fillStyle = 'rgba(255,255,255,0.5)';
      g.fillRect(x + 8, 67, 10, 3);
      g.fillStyle = '#0e0e10';
      g.fillRect(x + 4, 92, 32, 6);
    }
    quad([150, 176, 250, 176, 240, 138, 168, 138], '#1d6b3a');
    quad([300, 176, 400, 176, 372, 138, 306, 138], '#1d6b3a');
  } else if (tipo === 'mesas') {
    g.fillStyle = '#7a4f2e';
    g.fillRect(a + 10, 84, d - a - 20, 30);
    g.fillStyle = '#d8cfb8';
    g.fillRect(a + 6, 80, d - a - 12, 5);
    for (let x = a + 20; x < d - 20; x += 12) {
      g.fillStyle = cores[Math.floor(rnd() * cores.length)];
      g.fillRect(x, 48 + rnd() * 6, 5, 20);
    }
    g.fillStyle = '#6b4a2e';
    g.fillRect(a + 12, 70, d - a - 24, 3);
    for (const [x, y, k] of [
      [60, 128, 1.3],
      [190, 136, 1.2],
      [330, 134, 1.2],
      [455, 128, 1.3],
    ]) {
      g.fillStyle = '#e8e3d6';
      g.fillRect(x - 30 * k, y, 60 * k, 7);
      g.fillStyle = '#c62828';
      g.fillRect(x - 46 * k, y - 8, 11 * k, 38);
      g.fillRect(x + 35 * k, y - 8, 11 * k, 38);
      g.fillStyle = '#5a4634';
      g.fillRect(x - 3, y + 7, 6, 34);
    }
  } else {
    for (let i = 0; i < 4; i++) {
      const x = a + 14 + i * 76;
      g.fillStyle = '#c9a646';
      g.fillRect(x - 3, 44, 56, 46);
      const gr = g.createLinearGradient(x, 47, x + 50, 87);
      gr.addColorStop(0, '#eaf6fa');
      gr.addColorStop(0.5, '#9fc0cc');
      gr.addColorStop(1, '#d6eaf0');
      g.fillStyle = gr;
      g.fillRect(x, 47, 50, 40);
      g.fillStyle = '#c2185b';
      g.fillRect(x + 10, 98, 30, 30);
      g.fillStyle = '#2b2b2e';
      g.fillRect(x + 21, 128, 8, 16);
    }
  }
  luz(170);
  luz(342);
  // de fora, o interior é mais escuro nas beiradas e embaixo da verga
  const v = g.createLinearGradient(0, 0, 0, H);
  v.addColorStop(0, 'rgba(10,8,6,0.55)');
  v.addColorStop(0.35, 'rgba(10,8,6,0.12)');
  v.addColorStop(1, 'rgba(10,8,6,0.3)');
  g.fillStyle = v;
  g.fillRect(0, 0, W, H);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * As lojas da avenida que ainda não têm interior: monta as fachadas e guarda as portas de aço,
 * que sobem e descem pelo horário (todas numa chamada de desenho).
 */
export class Lojas {
  readonly portas: PortaDeLoja[] = [];
  private malha: THREE.InstancedMesh;
  private lugares: { x: number; w: number; y: number; h: number }[] = [];
  private m = new THREE.Matrix4();

  constructor(b: Builder, lojas: { loja: Loja; cx: number }[]) {
    const H = 3.6;
    const PISO = 0.16;
    const VH = 2.65;
    lojas.forEach(({ loja: l, cx }, i) => {
      const x0 = cx - l.largura / 2;
      const x1 = cx + l.largura / 2;
      const v0 = x0 + 0.55;
      const v1 = x1 - 0.55;
      fachadaDeLoja(b, { x0, x1, vao: [v0, v1, VH], piso: PISO, cor: l.cor, barra: l.barra, h: H, andar: l.andar, letreiro: { nome: l.nome, sub: l.sub, bg: l.bg, fg: l.fg } });
      // física: o corpo da loja, os pilares e a parede acima da porta
      const p = b.physics;
      p.addStaticBox([l.largura, H, 9.4], [cx, H / 2, -14.3]);
      p.addStaticBox([0.55, H, 0.6], [x0 + 0.275, H / 2, -9.3]);
      p.addStaticBox([0.55, H, 0.6], [x1 - 0.275, H / 2, -9.3]);
      p.addStaticBox([l.largura, H - PISO - VH, 0.6], [cx, (H + PISO + VH) / 2, -9.3]);
      // batentes, soleira e o fundo pintado
      batentes(b, v0, v1, PISO, VH, 0.6, cor(l.cor).multiplyScalar(0.75));
      b.fundo(v1 - v0, VH, [cx, PISO + VH / 2, -9.58], pinturaDeDentro(l.dentro, 101 + i * 37));
      this.portas.push({ id: l.id, aberta: -1 });
      this.lugares.push({ x: cx, w: v1 - v0, y: PISO + VH, h: VH });
    });
    // porta de aço: a peça tem o topo na origem e "desce" esticando
    const g = new THREE.BoxGeometry(1, 1, 0.05);
    g.translate(0, -0.5, 0);
    this.malha = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ map: steelDoorTexture() }), lojas.length);
    this.malha.name = 'portas de aço';
    this.malha.frustumCulled = false;
    b.scene.add(this.malha);
    this.portas.forEach((_, i) => this.poe(i, 0));
  }

  /** `k` = 0 fechada até o chão, 1 enrolada em cima. */
  poe(i: number, k: number): void {
    if (this.portas[i].aberta === k) return;
    this.portas[i].aberta = k;
    const l = this.lugares[i];
    this.m.makeScale(l.w, THREE.MathUtils.lerp(l.h, l.h * 0.09, k), 1).setPosition(l.x, l.y, FRENTE - 0.22);
    this.malha.setMatrixAt(i, this.m);
    this.malha.instanceMatrix.needsUpdate = true;
  }
}
