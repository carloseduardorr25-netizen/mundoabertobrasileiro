import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { Physics } from '../../core/Physics';
import { CityData, type Rings } from './CityData';
import { LAYER, TILE, pisoLayer, layerMaterial, type LayerName } from './layers';

/**
 * A cidade no jogo: chão e ruas em blocos de 250 m que entram e saem em volta do jogador.
 *
 * Cada bloco tem duas malhas (o terreno e as superfícies: pistas, cruzamentos, calçadas, meio-fio,
 * ilhas das rotatórias e a pintura das avenidas) e, perto do jogador, um colisor com as calçadas.
 * O chão da cidade inteira é um campo de alturas só na física (Rapier), criado uma vez.
 */

/** Altura de cada camada sobre o chão (m). */
const LIFT_RIBBON = 0.03;
const LIFT_MARK = 0.045;
const LIFT_PLATE = 0.06;
/** O meio-fio desce abaixo do chão para não abrir fresta. */
const CURB_DOWN = 0.12;
/** Ilha das rotatórias (grama com meio-fio). */
const ISLAND_H = 0.3;
/** Lado máximo dos triângulos das calçadas e cruzamentos (para acompanhar o chão). */
const MAX_EDGE = 4;

const GROUND_COLORS = ['#dcc596', '#7c9f4e', '#a57c55', '#5e7f39', '#b3aea3', '#ecdfb4', '#8e877c', '#6f6a4e'];
/** A textura de detalhe do chão escurece um pouco: a cor do vértice compensa. */
const DETAIL_GAIN = 1.12;

const SIDEWALK_LAYER: Record<string, LayerName> = {
  concreto: 'calcada',
  ladrilho: 'ladrilho',
  pedra_portuguesa: 'pedra_portuguesa',
  bloquete: 'bloquete',
};

/** Pintura: avenidas com faixa dupla amarela e faixas brancas; ruas largas com tracejado amarelo. */
const AVENUES = new Set(['anel', 'beiramar', 'av_comercial', 'av_bairro']);
const TWO_LANE = new Set(['via_industrial', 'av_lagoa', 'rua_centro', 'rua_arborizada']);
const YELLOW = new THREE.Color('#e6c229');
const WHITE = new THREE.Color('#ecebe4');

export interface CityOptions {
  /** Raio (m) em que os blocos ficam carregados. */
  loadRadius: number;
  /** Raio (m) em que as calçadas têm colisão. */
  colliderRadius: number;
}

interface Block {
  key: string;
  bx: number;
  bz: number;
  terrain: THREE.Mesh;
  surface: THREE.Mesh | null;
  /** Calçadas e ilhas para o colisor (criado só perto do jogador). */
  solid: { v: Float32Array; i: Uint32Array } | null;
  collider: RAPIER.Collider | null;
  tris: number;
}

// ------------------------------------------------------------------ geometria

class Geo {
  p: number[] = [];
  n: number[] = [];
  c: number[] = [];
  uv: number[] = [];
  l: number[] = [];
  i: number[] = [];

  get count(): number {
    return this.p.length / 3;
  }

  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, r: number, g: number, b: number, u: number, w: number, layer: number): number {
    this.p.push(x, y, z);
    this.n.push(nx, ny, nz);
    this.c.push(r, g, b);
    this.uv.push(u, w);
    this.l.push(layer);
    return this.p.length / 3 - 1;
  }

  t(a: number, b: number, c: number): void {
    this.i.push(a, b, c);
  }

  geometry(): THREE.BufferGeometry | null {
    if (!this.i.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uvL', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('layer', new THREE.Float32BufferAttribute(this.l, 1));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

/** Triângulos (posições e índices) para o colisor das calçadas. */
class Solid {
  v: number[] = [];
  i: number[] = [];
  add(x: number, y: number, z: number): number {
    this.v.push(x, y, z);
    return this.v.length / 3 - 1;
  }
}

function hash(i: number, j: number): number {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Ruído suave (valor interpolado) entre 0 e 1. */
function vnoise(x: number, z: number): number {
  const i = Math.floor(x);
  const j = Math.floor(z);
  const fx = x - i;
  const fz = z - j;
  const sx = fx * fx * (3 - 2 * fx);
  const sz = fz * fz * (3 - 2 * fz);
  const a = hash(i, j) + (hash(i + 1, j) - hash(i, j)) * sx;
  const b = hash(i, j + 1) + (hash(i + 1, j + 1) - hash(i, j + 1)) * sx;
  return a + (b - a) * sz;
}

/** Área com sinal no plano x-z (negativa = o triângulo olha para cima no three.js). */
function areaXZ(px: number[], pz: number[], a: number, b: number, c: number): number {
  return (px[b] - px[a]) * (pz[c] - pz[a]) - (px[c] - px[a]) * (pz[b] - pz[a]);
}

/**
 * Divide os triângulos com lado maior que `L` (pelo meio do lado, sempre do mesmo jeito dos dois
 * lados de uma aresta: a malha continua fechada, sem rachaduras).
 */
function subdivide(px: number[], pz: number[], tris: number[], L: number): number[] {
  const L2 = L * L;
  const mids = new Map<number, number>();
  const mid = (a: number, b: number): number => {
    const k = a < b ? a * 1e6 + b : b * 1e6 + a;
    let m = mids.get(k);
    if (m === undefined) {
      m = px.length;
      px.push((px[a] + px[b]) / 2);
      pz.push((pz[a] + pz[b]) / 2);
      mids.set(k, m);
    }
    return m;
  };
  const long = (a: number, b: number) => (px[a] - px[b]) ** 2 + (pz[a] - pz[b]) ** 2 > L2;
  const out: number[] = [];
  const stack = tris.slice();
  while (stack.length) {
    const c = stack.pop()!;
    const b = stack.pop()!;
    const a = stack.pop()!;
    const ab = long(a, b);
    const bc = long(b, c);
    const ca = long(c, a);
    const n = +ab + +bc + +ca;
    if (n === 0) {
      out.push(a, b, c);
    } else if (n === 3) {
      const m1 = mid(a, b);
      const m2 = mid(b, c);
      const m3 = mid(c, a);
      stack.push(a, m1, m3, m1, b, m2, m3, m2, c, m1, m2, m3);
    } else if (n === 1) {
      // gira para o lado dividido ser a-b
      const [p, q, r] = ab ? [a, b, c] : bc ? [b, c, a] : [c, a, b];
      const m = mid(p, q);
      stack.push(p, m, r, m, q, r);
    } else {
      // dois lados: gira para o lado inteiro ser r-p
      const [p, q, r] = !ca ? [a, b, c] : !ab ? [b, c, a] : [c, a, b];
      const m1 = mid(p, q);
      const m2 = mid(q, r);
      stack.push(m1, q, m2, p, m1, m2, p, m2, r);
    }
  }
  return out;
}

/**
 * Troca as diagonais que deixam triângulos finos e compridos (critério de Delaunay): a
 * triangulação do earcut numa calçada comprida vira triângulos de um lado ao outro da faixa.
 * As bordas do polígono (lado de um triângulo só) nunca mudam.
 */
function delaunayFlips(px: number[], pz: number[], tris: number[]): void {
  const key = (a: number, b: number) => (a < b ? a * 1e6 + b : b * 1e6 + a);
  const edges = new Map<number, number[]>();
  const nT = tris.length / 3;
  const addEdge = (a: number, b: number, t: number) => {
    const k = key(a, b);
    const l = edges.get(k);
    if (l) l.push(t);
    else edges.set(k, [t]);
  };
  const dropEdge = (a: number, b: number, t: number) => {
    const k = key(a, b);
    const l = edges.get(k);
    if (!l) return;
    const i = l.indexOf(t);
    if (i >= 0) l.splice(i, 1);
    if (!l.length) edges.delete(k);
  };
  for (let t = 0; t < nT; t++) {
    const a = tris[t * 3];
    const b = tris[t * 3 + 1];
    const c = tris[t * 3 + 2];
    addEdge(a, b, t);
    addEdge(b, c, t);
    addEdge(c, a, t);
  }
  const orient = (a: number, b: number, c: number) => (px[b] - px[a]) * (pz[c] - pz[a]) - (px[c] - px[a]) * (pz[b] - pz[a]);
  const inCircle = (a: number, b: number, c: number, d: number) => {
    const adx = px[a] - px[d];
    const ady = pz[a] - pz[d];
    const bdx = px[b] - px[d];
    const bdy = pz[b] - pz[d];
    const cdx = px[c] - px[d];
    const cdy = pz[c] - pz[d];
    const det =
      (adx * adx + ady * ady) * (bdx * cdy - cdx * bdy) -
      (bdx * bdx + bdy * bdy) * (adx * cdy - cdx * ady) +
      (cdx * cdx + cdy * cdy) * (adx * bdy - bdx * ady);
    return det * Math.sign(orient(a, b, c)) > 1e-9;
  };
  const stack = [...edges.keys()];
  let guard = tris.length * 8;
  while (stack.length && guard-- > 0) {
    const k = stack.pop()!;
    const l = edges.get(k);
    if (!l || l.length !== 2) continue;
    const [t1, t2] = l;
    // t1 = (a, b, c) com a aresta a-b; t2 tem b-a e o vértice d
    let a = -1;
    let b = -1;
    let c = -1;
    for (let r = 0; r < 3; r++) {
      const p = tris[t1 * 3 + r];
      const q = tris[t1 * 3 + ((r + 1) % 3)];
      if (key(p, q) === k) {
        a = p;
        b = q;
        c = tris[t1 * 3 + ((r + 2) % 3)];
        break;
      }
    }
    let d = -1;
    for (let r = 0; r < 3; r++) {
      const p = tris[t2 * 3 + r];
      if (p !== a && p !== b) d = p;
    }
    if (a < 0 || d < 0 || !inCircle(a, b, c, d)) continue;
    // os dois triângulos novos têm de manter a orientação (quadrilátero convexo)
    const o = Math.sign(orient(a, b, c));
    if (Math.sign(orient(a, d, c)) !== o || Math.sign(orient(d, b, c)) !== o) continue;
    dropEdge(a, b, t1);
    dropEdge(a, b, t2);
    dropEdge(b, c, t1);
    dropEdge(a, d, t2);
    tris[t1 * 3] = a;
    tris[t1 * 3 + 1] = d;
    tris[t1 * 3 + 2] = c;
    tris[t2 * 3] = d;
    tris[t2 * 3 + 1] = b;
    tris[t2 * 3 + 2] = c;
    addEdge(a, d, t1);
    addEdge(c, d, t1);
    addEdge(c, d, t2);
    addEdge(b, c, t2);
    stack.push(key(a, d), key(d, b), key(b, c), key(c, a));
  }
}

/** Anel com os lados divididos em pedaços de no máximo `L`. */
function densify(r: Float32Array, L: number): { x: number[]; z: number[] } {
  const n = r.length / 2;
  const x: number[] = [];
  const z: number[] = [];
  for (let k = 0; k < n; k++) {
    const ax = r[k * 2];
    const az = r[k * 2 + 1];
    const bx = r[((k + 1) % n) * 2];
    const bz = r[((k + 1) % n) * 2 + 1];
    const m = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / L));
    for (let q = 0; q < m; q++) {
      x.push(ax + ((bx - ax) * q) / m);
      z.push(az + ((bz - az) * q) / m);
    }
  }
  return { x, z };
}

function ringArea(x: number[], z: number[]): number {
  let a = 0;
  for (let k = 0, j = x.length - 1; k < x.length; j = k++) a += x[j] * z[k] - x[k] * z[j];
  return a / 2;
}

// ------------------------------------------------------------------ cidade

export class City {
  readonly data: CityData;
  readonly blocks = new Map<string, Block>();
  private terrainMat = layerMaterial(1);
  private surfaceMat = layerMaterial(0);
  private waterMat: THREE.MeshPhongMaterial;
  /** Pedaços de via (índice da via, índice da amostra) de cada bloco, pelo meio do pedaço. */
  private segs = new Map<string, number[]>();
  private groundCols = GROUND_COLORS.map((c) => new THREE.Color(c).multiplyScalar(DETAIL_GAIN));
  private nrm = { x: 0, y: 1, z: 0 };
  /** Colisor do chão da cidade inteira (campo de alturas). */
  readonly heightfield: RAPIER.Collider;
  /** Caixa que envolve o trecho do protótipo (teste rápido). */
  private protoBox: [number, number, number, number];
  private lastBuild = 0;
  /** Triângulos e tempo de montagem por parte (depuração). */
  readonly profile: Record<string, number> = {};

  constructor(
    data: CityData,
    private scene: THREE.Scene,
    private physics: Physics,
    readonly opts: CityOptions,
  ) {
    this.data = data;
    let bx0 = Infinity;
    let bz0 = Infinity;
    let bx1 = -Infinity;
    let bz1 = -Infinity;
    for (const [x0, z0, x1, z1] of data.prototype) {
      bx0 = Math.min(bx0, x0);
      bz0 = Math.min(bz0, z0);
      bx1 = Math.max(bx1, x1);
      bz1 = Math.max(bz1, z1);
    }
    this.protoBox = [bx0, bz0, bx1, bz1];
    data.vias.forEach((v, vi) => {
      for (let i = 0; i < v.x.length - 1; i++) {
        const k = this.blockKeyAt((v.x[i] + v.x[i + 1]) / 2, (v.z[i] + v.z[i + 1]) / 2);
        if (!k) continue;
        let list = this.segs.get(k);
        if (!list) this.segs.set(k, (list = []));
        list.push(vi, i);
      }
    });
    this.heightfield = this.buildHeightfield();
    this.buildWalls();
    this.waterMat = new THREE.MeshPhongMaterial({ vertexColors: true, transparent: true, opacity: 0.86, shininess: 90, specular: new THREE.Color('#7f9aa6') });
    this.buildWater();
  }

  /** Chave do bloco que contém o ponto (null fora da cidade). */
  blockKeyAt(x: number, z: number): string | null {
    const d = this.data;
    const bx = Math.floor((x + d.ox) / d.blockSize);
    const bz = Math.floor((z + d.oz) / d.blockSize);
    if (bx < 0 || bz < 0 || bx >= d.nbx || bz >= d.nbz) return null;
    return `${bx},${bz}`;
  }

  // ---------------------------------------------------------------- física global

  private buildHeightfield(): RAPIER.Collider {
    const d = this.data;
    const R = this.physics.R;
    // o Rapier quer as alturas coluna por coluna (linhas ao longo de z, colunas ao longo de x)
    const hf = new Float32Array(d.nx * d.nz);
    for (let i = 0; i < d.nz; i++) for (let j = 0; j < d.nx; j++) hf[j * d.nz + i] = d.heights[i * d.nx + j];
    const sx = (d.nx - 1) * d.step;
    const sz = (d.nz - 1) * d.step;
    const desc = R.ColliderDesc.heightfield(d.nz - 1, d.nx - 1, hf, { x: sx, y: 1, z: sz }, R.HeightFieldFlags.FIX_INTERNAL_EDGES)
      .setTranslation(sx / 2 - d.ox, 0, sz / 2 - d.oz)
      .setFriction(0.8);
    return this.physics.world.createCollider(desc);
  }

  /** Paredes invisíveis na borda da cidade. */
  private buildWalls(): void {
    const d = this.data;
    const x0 = -d.ox;
    const z0 = -d.oz;
    const W = d.width;
    const D = d.depth;
    const H = 500;
    this.physics.addStaticBox([W + 8, H, 2], [x0 + W / 2, 150, z0 - 1]);
    this.physics.addStaticBox([W + 8, H, 2], [x0 + W / 2, 150, z0 + D + 1]);
    this.physics.addStaticBox([2, H, D + 8], [x0 - 1, 150, z0 + D / 2]);
    this.physics.addStaticBox([2, H, D + 8], [x0 + W + 1, 150, z0 + D / 2]);
  }

  // ---------------------------------------------------------------- água

  private buildWater(): void {
    const g = new Geo();
    const sea = new THREE.Color('#2c6f8c');
    const lake = new THREE.Color('#356f72');
    for (const w of this.data.waters) {
      const col = w.nome === 'Mar' ? sea : lake;
      for (const rings of w.polys) this.flatPolygon(g, rings, w.level, col);
    }
    for (const r of this.data.rivers) {
      const n = r.x.length;
      const half = r.largura / 2 + 0.4;
      let base = -1;
      for (let i = 0; i < n; i++) {
        const a = Math.max(0, i - 1);
        const b = Math.min(n - 1, i + 1);
        let dx = r.x[b] - r.x[a];
        let dz = r.z[b] - r.z[a];
        const l = Math.hypot(dx, dz) || 1;
        dx /= l;
        dz /= l;
        const i0 = g.v(r.x[i] + dz * half, r.y[i], r.z[i] - dx * half, 0, 1, 0, lake.r, lake.g, lake.b, 0, 0, 0);
        g.v(r.x[i] - dz * half, r.y[i], r.z[i] + dx * half, 0, 1, 0, lake.r, lake.g, lake.b, 0, 0, 0);
        if (base >= 0) {
          // base/i0 do lado "r" = (dz, -dx), base+1/i0+1 do outro: normal para cima
          g.t(base, base + 1, i0);
          g.t(base + 1, i0 + 1, i0);
        }
        base = i0;
      }
    }
    const geo = g.geometry();
    if (!geo) return;
    const m = new THREE.Mesh(geo, this.waterMat);
    m.name = 'agua';
    m.renderOrder = 2;
    m.receiveShadow = true;
    this.scene.add(m);
  }

  /** Polígono plano (água) na altura `y`, virado para cima. */
  private flatPolygon(g: Geo, rings: Rings, y: number, col: THREE.Color): void {
    const contour = this.vec2(rings[0]);
    const holes = rings.slice(1).map((r) => this.vec2(r));
    const faces = THREE.ShapeUtils.triangulateShape(contour, holes);
    const all = [contour, ...holes].flat();
    const px = all.map((p) => p.x);
    const pz = all.map((p) => p.y);
    const base = g.count;
    for (let k = 0; k < all.length; k++) g.v(px[k], y, pz[k], 0, 1, 0, col.r, col.g, col.b, 0, 0, 0);
    for (const [a, b, c] of faces) {
      if (areaXZ(px, pz, a, b, c) < 0) g.t(base + a, base + b, base + c);
      else g.t(base + a, base + c, base + b);
    }
  }

  private vec2(r: Float32Array): THREE.Vector2[] {
    const out: THREE.Vector2[] = [];
    for (let i = 0; i < r.length; i += 2) out.push(new THREE.Vector2(r[i], r[i + 1]));
    return out;
  }

  // ---------------------------------------------------------------- blocos

  /** Monta de uma vez os blocos em volta de um ponto (na tela de carregamento). */
  prime(x: number, z: number, radius = this.opts.loadRadius): void {
    for (const w of this.data.blocksNear(x, z, radius)) {
      const key = `${w.bx},${w.bz}`;
      if (!this.blocks.has(key)) this.build(w.bx, w.bz);
      if (w.d <= this.opts.colliderRadius) this.enableCollider(this.blocks.get(key)!);
    }
  }

  /** A cada quadro: carrega (um bloco por vez) e descarrega os blocos conforme o jogador anda. */
  update(x: number, z: number): void {
    const want = this.data.blocksNear(x, z, this.opts.loadRadius + 80);
    const near = new Map(want.map((w) => [`${w.bx},${w.bz}`, w.d]));
    let built = false;
    for (const w of want) {
      if (w.d > this.opts.loadRadius) break;
      const key = `${w.bx},${w.bz}`;
      if (!this.blocks.has(key) && !built && performance.now() - this.lastBuild > 50) {
        this.build(w.bx, w.bz);
        this.lastBuild = performance.now();
        built = true;
      }
    }
    let colliderDone = false;
    for (const b of this.blocks.values()) {
      const d = near.get(b.key);
      if (d === undefined) {
        this.dispose(b);
        continue;
      }
      if (d <= this.opts.colliderRadius && b.solid && !b.collider && !colliderDone) {
        this.enableCollider(b);
        colliderDone = true;
      } else if (d > this.opts.colliderRadius + 60 && b.collider) {
        this.physics.world.removeCollider(b.collider, false);
        b.collider = null;
      }
    }
  }

  /** Garante agora o bloco e a colisão das calçadas embaixo de um ponto (pouso do voo). */
  solidify(x: number, z: number): void {
    const key = this.blockKeyAt(x, z);
    if (!key) return;
    let b = this.blocks.get(key);
    if (!b) {
      const [bx, bz] = key.split(',').map(Number);
      b = this.build(bx, bz);
    }
    this.enableCollider(b);
  }

  private enableCollider(b: Block): void {
    if (b.collider || !b.solid) return;
    const R = this.physics.R;
    b.collider = this.physics.world.createCollider(R.ColliderDesc.trimesh(b.solid.v, b.solid.i).setFriction(0.8));
  }

  private dispose(b: Block): void {
    this.scene.remove(b.terrain);
    b.terrain.geometry.dispose();
    if (b.surface) {
      this.scene.remove(b.surface);
      b.surface.geometry.dispose();
    }
    if (b.collider) this.physics.world.removeCollider(b.collider, false);
    this.blocks.delete(b.key);
  }

  /** Números para a tela de depuração. */
  stats(): { blocks: number; colliders: number; tris: number } {
    let colliders = 0;
    let tris = 0;
    for (const b of this.blocks.values()) {
      if (b.collider) colliders++;
      tris += b.tris;
    }
    return { blocks: this.blocks.size, colliders, tris };
  }

  private build(bx: number, bz: number): Block {
    const key = `${bx},${bz}`;
    const terrain = new THREE.Mesh(this.terrainGeometry(bx, bz), this.terrainMat);
    terrain.receiveShadow = true;
    terrain.matrixAutoUpdate = false;
    terrain.name = `chao ${key}`;
    this.scene.add(terrain);
    const g = new Geo();
    const solid = new Solid();
    const [x0, z0] = this.data.blockOrigin(bx, bz);
    const B = this.data.blockSize;
    const rect: [number, number, number, number] = [x0, z0, x0 + B, z0 + B];
    const prof = this.profile;
    let tPrev = performance.now();
    let iPrev = 0;
    const mark = (name: string) => {
      const now = performance.now();
      prof[name + ' tri'] = (prof[name + ' tri'] ?? 0) + (g.i.length - iPrev) / 3;
      prof[name + ' ms'] = (prof[name + ' ms'] ?? 0) + (now - tPrev);
      tPrev = now;
      iPrev = g.i.length;
    };
    mark('terreno');
    this.ribbons(g, key);
    mark('pistas');
    const bd = this.data.blocks.get(key);
    if (bd) {
      for (const p of bd.plates) {
        const ln = pisoLayer(p.piso);
        this.polygon(g, p.rings, LIFT_PLATE, ln, rect, null, null);
      }
      mark('cruzamentos');
      for (const s of bd.sidewalks) {
        this.polygon(g, s.rings, s.height, SIDEWALK_LAYER[s.material] ?? 'calcada', rect, solid, s.height);
      }
      mark('calçadas');
    }
    for (const il of this.data.islands) {
      if (il.x < rect[0] || il.x >= rect[2] || il.z < rect[1] || il.z >= rect[3]) continue;
      const n = Math.max(16, Math.round(il.r * 3));
      const ring = new Float32Array(n * 2);
      for (let k = 0; k < n; k++) {
        ring[k * 2] = il.x + Math.cos((k / n) * Math.PI * 2) * il.r;
        ring[k * 2 + 1] = il.z + Math.sin((k / n) * Math.PI * 2) * il.r;
      }
      this.polygon(g, [ring], ISLAND_H, 'grama', rect, solid, ISLAND_H);
    }
    mark('ilhas');
    this.markings(g, key);
    mark('pintura');
    const geo = g.geometry();
    let surface: THREE.Mesh | null = null;
    if (geo) {
      surface = new THREE.Mesh(geo, this.surfaceMat);
      surface.receiveShadow = true;
      surface.matrixAutoUpdate = false;
      surface.name = `ruas ${key}`;
      this.scene.add(surface);
    }
    const block: Block = {
      key,
      bx,
      bz,
      terrain,
      surface,
      solid: solid.i.length ? { v: new Float32Array(solid.v), i: new Uint32Array(solid.i) } : null,
      collider: null,
      tris: (terrain.geometry.index!.count + (geo ? geo.index!.count : 0)) / 3,
    };
    this.blocks.set(key, block);
    return block;
  }

  // ---------------------------------------------------------------- terreno

  private terrainGeometry(bx: number, bz: number): THREE.BufferGeometry {
    const d = this.data;
    const n = Math.round(d.blockSize / d.step);
    const j0 = bx * n;
    const i0 = bz * n;
    const g = new Geo();
    const T = TILE.chao;
    const [x0, z0] = d.blockOrigin(bx, bz);
    const ur = Math.floor(x0 / T) * T;
    const vr = Math.floor(z0 / T) * T;
    const H = d.heights;
    const col = new THREE.Color();
    const grass = this.groundCols[1];
    const dirt = this.groundCols[2];
    for (let i = 0; i <= n; i++) {
      const gi = i0 + i;
      for (let j = 0; j <= n; j++) {
        const gj = j0 + j;
        const k = gi * d.nx + gj;
        const x = gj * d.step - d.ox;
        const z = gi * d.step - d.oz;
        const y = H[k];
        // normal pelas diferenças centrais na grade inteira (contínua entre blocos)
        const hl = H[gi * d.nx + Math.max(0, gj - 1)];
        const hr = H[gi * d.nx + Math.min(d.nx - 1, gj + 1)];
        const hu = H[Math.max(0, gi - 1) * d.nx + gj];
        const hd = H[Math.min(d.nz - 1, gi + 1) * d.nx + gj];
        const ddx = (hr - hl) / (2 * d.step);
        const ddz = (hd - hu) / (2 * d.step);
        const nl = Math.hypot(ddx, 1, ddz);
        const byte = d.ground[k];
        const type = byte & 7;
        col.copy(this.groundCols[type]);
        // manchas de terra batida na grama e no mato
        if (type === 1 || type === 3) {
          const m = THREE.MathUtils.smoothstep(vnoise(x / 41 + 50, z / 41), 0.62, 0.85) * 0.55;
          col.lerp(type === 1 ? dirt : grass, m);
        }
        const f = (0.86 + 0.24 * vnoise(x / 37, z / 37)) * (0.94 + 0.12 * vnoise(x / 8.5, z / 8.5));
        col.multiplyScalar(f);
        g.v(x, y, z, -ddx / nl, 1 / nl, -ddz / nl, col.r, col.g, col.b, (x - ur) / T, (z - vr) / T, LAYER.chao);
      }
    }
    const w = n + 1;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const a = i * w + j;
        const b = a + 1;
        const c = a + w;
        const e = c + 1;
        // mesma diagonal do campo de alturas do Rapier: de (j, i+1) a (j+1, i)
        g.t(a, c, b);
        g.t(b, c, e);
      }
    }
    return g.geometry()!;
  }

  // ---------------------------------------------------------------- vias

  /** Partes [t0, t1] de um pedaço de via fora do protótipo. */
  private outsideProto(ax: number, az: number, bx: number, bz: number): [number, number][] {
    const [px0, pz0, px1, pz1] = this.protoBox;
    if (Math.max(ax, bx) < px0 || Math.min(ax, bx) > px1 || Math.max(az, bz) < pz0 || Math.min(az, bz) > pz1) return [[0, 1]];
    const ins: [number, number][] = [];
    const dx = bx - ax;
    const dz = bz - az;
    for (const [x0, z0, x1, z1] of this.data.prototype) {
      let t0 = 0;
      let t1 = 1;
      const clip = (p: number, q: number): boolean => {
        if (p === 0) return q >= 0;
        const r = q / p;
        if (p < 0) {
          if (r > t1) return false;
          if (r > t0) t0 = r;
        } else {
          if (r < t0) return false;
          if (r < t1) t1 = r;
        }
        return true;
      };
      if (clip(-dx, ax - x0) && clip(dx, x1 - ax) && clip(-dz, az - z0) && clip(dz, z1 - az) && t1 > t0) ins.push([t0, t1]);
    }
    if (!ins.length) return [[0, 1]];
    ins.sort((a, b) => a[0] - b[0]);
    const out: [number, number][] = [];
    let t = 0;
    for (const [a, b] of ins) {
      if (a > t + 1e-4) out.push([t, a]);
      t = Math.max(t, b);
    }
    if (t < 1 - 1e-4) out.push([t, 1]);
    return out;
  }

  /** O ponto está num cruzamento (placa)? */
  private inPlate(x: number, z: number): boolean {
    return this.data.plateAt(x, z) !== null;
  }

  private ribbons(g: Geo, key: string): void {
    const segs = this.segs.get(key);
    if (!segs) return;
    const d = this.data;
    const nrm = this.nrm;
    for (let q = 0; q < segs.length; q += 2) {
      const v = d.vias[segs[q]];
      const i = segs[q + 1];
      const half = v.pista / 2;
      if (half < 0.3) continue;
      const ax = v.x[i];
      const az = v.z[i];
      const bx = v.x[i + 1];
      const bz = v.z[i + 1];
      if (this.inPlate(ax, az) && this.inPlate(bx, bz)) continue;
      // beco e trilha que chegam numa rua acabam na beira da pista
      if (v.pedestre && d.onCarriageway((ax + bx) / 2, (az + bz) / 2)) continue;
      const ln = pisoLayer(v.piso);
      const L = LAYER[ln];
      const T = TILE[ln];
      const across = Math.max(1, Math.ceil(v.pista / 6));
      const sRef = Math.floor(v.s[i] / T) * T;
      for (const [t0, t1] of this.outsideProto(ax, az, bx, bz)) {
        const base = g.count;
        for (const t of [t0, t1]) {
          const cx = ax + (bx - ax) * t;
          const cz = az + (bz - az) * t;
          let dx = v.dx[i] + (v.dx[i + 1] - v.dx[i]) * t;
          let dz = v.dz[i] + (v.dz[i + 1] - v.dz[i]) * t;
          const l = Math.hypot(dx, dz) || 1;
          dx /= l;
          dz /= l;
          const s = v.s[i] + (v.s[i + 1] - v.s[i]) * t;
          for (let k = 0; k <= across; k++) {
            const o = -half + (2 * half * k) / across;
            // lado "r" = (dz, -dx)
            const px = cx + dz * o;
            const pz = cz - dx * o;
            d.normalAt(px, pz, nrm);
            g.v(px, d.heightAt(px, pz) + LIFT_RIBBON, pz, nrm.x, nrm.y, nrm.z, 1, 1, 1, 0.5 + o / T, (s - sRef) / T, L);
          }
        }
        for (let k = 0; k < across; k++) {
          const a = base + k;
          const b = a + 1;
          const c = base + across + 1 + k;
          g.t(a, c, b);
          g.t(b, c, c + 1);
        }
      }
    }
  }

  private markings(g: Geo, key: string): void {
    const segs = this.segs.get(key);
    if (!segs) return;
    const d = this.data;
    const nrm = this.nrm;
    const L = LAYER.tinta;
    for (let q = 0; q < segs.length; q += 2) {
      const v = d.vias[segs[q]];
      if (v.piso !== 'asfalto') continue;
      const av = AVENUES.has(v.tipo);
      if (!av && !TWO_LANE.has(v.tipo)) continue;
      const i = segs[q + 1];
      const ax = v.x[i];
      const az = v.z[i];
      const bx = v.x[i + 1];
      const bz = v.z[i + 1];
      if (this.inPlate(ax, az) || this.inPlate(bx, bz)) continue;
      const lines: [number, number, THREE.Color, boolean][] = av
        ? [
            [-0.13, 0.11, YELLOW, false],
            [0.13, 0.11, YELLOW, false],
            [-v.pista / 4, 0.12, WHITE, true],
            [v.pista / 4, 0.12, WHITE, true],
          ]
        : [[0, 0.12, YELLOW, true]];
      const s0 = v.s[i];
      const s1 = v.s[i + 1];
      const len = s1 - s0;
      if (len < 0.01) continue;
      for (const [t0, t1] of this.outsideProto(ax, az, bx, bz)) {
        const sa = s0 + len * t0;
        const sb = s0 + len * t1;
        for (const [o, w, col, dash] of lines) {
          // trechos pintados dentro de [sa, sb]: contínuo, ou 3 m pintados a cada 6 m
          const parts: [number, number][] = [];
          if (!dash) parts.push([sa, sb]);
          else {
            for (let k = Math.floor(sa / 6); k * 6 < sb; k++) {
              const p0 = Math.max(sa, k * 6);
              const p1 = Math.min(sb, k * 6 + 3);
              if (p1 - p0 > 0.05) parts.push([p0, p1]);
            }
          }
          for (const [p0, p1] of parts) {
            const base = g.count;
            for (const s of [p0, p1]) {
              const t = (s - s0) / len;
              const cx = ax + (bx - ax) * t;
              const cz = az + (bz - az) * t;
              let dx = v.dx[i] + (v.dx[i + 1] - v.dx[i]) * t;
              let dz = v.dz[i] + (v.dz[i + 1] - v.dz[i]) * t;
              const l = Math.hypot(dx, dz) || 1;
              dx /= l;
              dz /= l;
              for (const e of [o - w / 2, o + w / 2]) {
                const px = cx + dz * e;
                const pz = cz - dx * e;
                d.normalAt(px, pz, nrm);
                g.v(px, d.heightAt(px, pz) + LIFT_MARK, pz, nrm.x, nrm.y, nrm.z, col.r, col.g, col.b, e, s / 2, L);
              }
            }
            g.t(base, base + 2, base + 1);
            g.t(base + 1, base + 2, base + 3);
          }
        }
      }
    }
  }

  // ---------------------------------------------------------------- polígonos (calçadas, cruzamentos, ilhas)

  /**
   * Polígono com furos acompanhando o chão a `lift` m de altura. Com `curb`, levanta o meio-fio em
   * volta (menos na borda do bloco, onde a calçada continua no bloco vizinho) e guarda os
   * triângulos para o colisor.
   */
  private polygon(g: Geo, rings: Rings, lift: number, ln: LayerName, rect: [number, number, number, number], solid: Solid | null, curb: number | null): void {
    const d = this.data;
    const nrm = this.nrm;
    const dense = rings.map((r) => densify(r, MAX_EDGE));
    if (dense[0].x.length < 3) return;
    const contour = dense[0].x.map((x, k) => new THREE.Vector2(x, dense[0].z[k]));
    const holes = dense.slice(1).filter((h) => h.x.length >= 3).map((h) => h.x.map((x, k) => new THREE.Vector2(x, h.z[k])));
    const faces = THREE.ShapeUtils.triangulateShape(contour, holes);
    if (!faces.length) return;
    const px: number[] = [];
    const pz: number[] = [];
    for (const p of contour) {
      px.push(p.x);
      pz.push(p.y);
    }
    for (const h of holes) {
      for (const p of h) {
        px.push(p.x);
        pz.push(p.y);
      }
    }
    const flat = faces.flat();
    delaunayFlips(px, pz, flat);
    // calçada é faixa estreita: basta a triangulação; cruzamento é largo e precisa de pontos no meio
    const tris = solid ? flat : subdivide(px, pz, flat, 7);
    const T = TILE[ln];
    const L = LAYER[ln];
    const ur = Math.floor(rect[0] / T) * T;
    const vr = Math.floor(rect[1] / T) * T;
    const base = g.count;
    const ys: number[] = [];
    for (let k = 0; k < px.length; k++) {
      const y = d.heightAt(px[k], pz[k]) + lift;
      ys.push(y);
      d.normalAt(px[k], pz[k], nrm);
      g.v(px[k], y, pz[k], nrm.x, nrm.y, nrm.z, 1, 1, 1, (px[k] - ur) / T, (pz[k] - vr) / T, L);
    }
    const sBase = solid ? solid.v.length / 3 : 0;
    if (solid) for (let k = 0; k < px.length; k++) solid.add(px[k], ys[k], pz[k]);
    for (let t = 0; t < tris.length; t += 3) {
      let a = tris[t];
      let b = tris[t + 1];
      const c = tris[t + 2];
      if (areaXZ(px, pz, a, b, c) > 0) [a, b] = [b, a];
      g.t(base + a, base + b, base + c);
      if (solid) solid.i.push(sBase + a, sBase + b, sBase + c);
    }
    if (curb === null) return;
    // meio-fio: paredes verticais nos contornos, viradas para fora da calçada
    const eps = 0.03;
    const onBorder = (x0: number, z0: number, x1: number, z1: number) =>
      (Math.abs(x0 - rect[0]) < eps && Math.abs(x1 - rect[0]) < eps) ||
      (Math.abs(x0 - rect[2]) < eps && Math.abs(x1 - rect[2]) < eps) ||
      (Math.abs(z0 - rect[1]) < eps && Math.abs(z1 - rect[1]) < eps) ||
      (Math.abs(z0 - rect[3]) < eps && Math.abs(z1 - rect[3]) < eps);
    const Lc = LAYER.meio_fio;
    const Tc = TILE.meio_fio;
    const ringsXZ = [contour, ...holes];
    ringsXZ.forEach((ring, ri) => {
      const xs = ring.map((p) => p.x);
      const zs = ring.map((p) => p.y);
      const ccw = ringArea(xs, zs) > 0;
      // contorno: a calçada fica dentro; furo: a calçada fica fora
      const outRight = ri === 0 ? ccw : !ccw;
      const n = xs.length;
      let run = 0;
      for (let k = 0; k < n; k++) {
        const k2 = (k + 1) % n;
        const x0 = xs[k];
        const z0 = zs[k];
        const x1 = xs[k2];
        const z1 = zs[k2];
        const len = Math.hypot(x1 - x0, z1 - z0);
        if (len < 1e-3 || onBorder(x0, z0, x1, z1)) {
          run += len;
          continue;
        }
        const ex = (x1 - x0) / len;
        const ez = (z1 - z0) / len;
        const nx = outRight ? ez : -ez;
        const nz = outRight ? -ex : ex;
        const g0 = d.heightAt(x0, z0);
        const g1 = d.heightAt(x1, z1);
        const t0y = g0 + curb;
        const t1y = g1 + curb;
        const b0y = g0 - CURB_DOWN;
        const b1y = g1 - CURB_DOWN;
        const hgt = (curb + CURB_DOWN) / Tc;
        const iT0 = g.v(x0, t0y, z0, nx, 0, nz, 1, 1, 1, run / Tc, hgt, Lc);
        const iT1 = g.v(x1, t1y, z1, nx, 0, nz, 1, 1, 1, (run + len) / Tc, hgt, Lc);
        const iB0 = g.v(x0, b0y, z0, nx, 0, nz, 1, 1, 1, run / Tc, 0, Lc);
        const iB1 = g.v(x1, b1y, z1, nx, 0, nz, 1, 1, 1, (run + len) / Tc, 0, Lc);
        if (outRight) {
          g.t(iT0, iT1, iB0);
          g.t(iT1, iB1, iB0);
        } else {
          g.t(iT0, iB0, iT1);
          g.t(iT1, iB0, iB1);
        }
        if (solid) {
          const s0 = solid.add(x0, t0y, z0);
          const s1 = solid.add(x1, t1y, z1);
          const s2 = solid.add(x0, b0y, z0);
          const s3 = solid.add(x1, b1y, z1);
          solid.i.push(s0, s1, s2, s1, s3, s2);
        }
        run += len;
      }
    });
  }
}
