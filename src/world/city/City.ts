import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { Physics } from '../../core/Physics';
import { CityData, type Rings, type Roundabout, type Via } from './CityData';
import { LAYER, TILE, pisoLayer, layerMaterial, type LayerName } from './layers';
import { buildBlockProps, propMaterial, type PropColliders } from './Buildings';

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
/** Pintura da rotatória (em cima da placa). */
const LIFT_RING_MARK = 0.08;
/** O meio-fio desce abaixo do chão para não abrir fresta. */
const CURB_DOWN = 0.15;
/** Folga mínima sobre o chão: onde a grade do terreno passaria por cima, a superfície sobe. */
const CLEAR_ROAD = 0.02;
const CLEAR_WALK = 0.06;
/** A borda da pista sem calçada e a da placa descem um pouco abaixo do chão (saia). */
const SKIRT_DOWN = 0.2;
/** Largura máxima de cada faixa da malha da pista, de lado a lado (m). */
const RIBBON_COL = 3.5;
/** Lado máximo dos triângulos das calçadas e cruzamentos (para acompanhar o chão). */
const MAX_EDGE = 4;

// pontes
/** Espessura do tabuleiro (m). */
const DECK_T = 0.5;
/** Mureta de concreto: espessura e altura sobre a calçada (m). */
const PARAPET_T = 0.25;
const PARAPET_H = 0.85;
/** Ponte sem calçada: faixa de concreto (guarda-rodas) entre a pista e a mureta. */
const GUARD_H = 0.25;
/** O encontro (parede de cada margem) passa da largura da ponte. */
const WING = 1.6;
const CONCRETE = new THREE.Color(1, 1, 1);
const CONCRETE_DARK = new THREE.Color(0.6, 0.6, 0.6);
const CULVERT_DARK = new THREE.Color(0.11, 0.12, 0.13);
const PLAIN = new THREE.Color(1, 1, 1);

// rotatórias
const PALM_COLORS = { trunk: new THREE.Color('#8a7458'), leaf: new THREE.Color('#3f8a3a'), coco: new THREE.Color('#5b6b2a') };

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
  /** Raio (m) em que as calçadas, as casas, as árvores e os postes têm colisão. */
  colliderRadius: number;
  /** Casas e árvores fazem sombra (no computador). */
  propShadows?: boolean;
  /** Até quantos metros aparecem as janelas, portas e postes (pedaços de 1/4 de bloco). */
  detailRadius?: number;
  /** Até quantos metros aparecem os fios dos postes. */
  wireRadius?: number;
}

/** Colisores de casas, árvores e postes criados por quadro (o resto fica para os próximos). */
const COLLIDERS_PER_FRAME = 120;

interface Block {
  key: string;
  bx: number;
  bz: number;
  terrain: THREE.Mesh;
  surface: THREE.Mesh | null;
  /** Calçadas e ilhas para o colisor (criado só perto do jogador). */
  solid: { v: Float32Array; i: Uint32Array } | null;
  collider: RAPIER.Collider | null;
  /** Casas, árvores e postes (uma malha), os fios e as poças de luz dos postes. */
  props: THREE.Mesh | null;
  wires: THREE.LineSegments | null;
  pools: THREE.Mesh | null;
  /** Janelas, portas e postes em pedaços de 1/4 de bloco, ligados só perto do jogador. */
  details: { mesh: THREE.Mesh; x0: number; z0: number; x1: number; z1: number }[];
  /** Caixas das casas e cilindros das árvores e postes (colisão perto do jogador). */
  propColl: PropColliders | null;
  propBodies: RAPIER.Collider[];
  /** Quantas caixas e cilindros já viraram colisor (a criação é espalhada por vários quadros). */
  collBox: number;
  collCyl: number;
  colliding: boolean;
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

type P3 = [number, number, number];

/**
 * Monta peças retas (paredes, caixas) com normal de face: cada quadrilátero vai para a malha e,
 * se houver, para o colisor.
 */
class Mason {
  constructor(
    private g: Geo,
    private solid: Solid | null,
  ) {}

  /** Quadrilátero p0-p1-p2-p3 (anti-horário visto de fora), textura `T` m por repetição. */
  quad(p0: P3, p1: P3, p2: P3, p3: P3, layer: LayerName, col: THREE.Color, collide = true): void {
    const ux = p1[0] - p0[0];
    const uy = p1[1] - p0[1];
    const uz = p1[2] - p0[2];
    const vx = p3[0] - p0[0];
    const vy = p3[1] - p0[1];
    const vz = p3[2] - p0[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz);
    if (nl < 1e-9) return;
    nx /= nl;
    ny /= nl;
    nz /= nl;
    const T = TILE[layer];
    const L = LAYER[layer];
    const lu = Math.hypot(ux, uy, uz) / T;
    const lv = Math.hypot(vx, vy, vz) / T;
    const g = this.g;
    const a = g.v(p0[0], p0[1], p0[2], nx, ny, nz, col.r, col.g, col.b, 0, 0, L);
    const b = g.v(p1[0], p1[1], p1[2], nx, ny, nz, col.r, col.g, col.b, lu, 0, L);
    const c = g.v(p2[0], p2[1], p2[2], nx, ny, nz, col.r, col.g, col.b, lu, lv, L);
    const d = g.v(p3[0], p3[1], p3[2], nx, ny, nz, col.r, col.g, col.b, 0, lv, L);
    g.t(a, b, c);
    g.t(a, c, d);
    if (this.solid && collide) {
      const s = this.solid;
      const sa = s.add(...p0);
      const sb = s.add(...p1);
      const sc = s.add(...p2);
      const sd = s.add(...p3);
      s.i.push(sa, sb, sc, sa, sc, sd);
    }
  }

  /**
   * Caixa orientada: centro (x, z), base e topo em y, meias medidas ao longo de `u` (unitário, no
   * plano) e da perpendicular a ele. Sem a face de baixo.
   */
  box(x: number, z: number, y0: number, y1: number, ux: number, uz: number, hu: number, hv: number, layer: LayerName, col: THREE.Color): void {
    const vx = -uz;
    const vz = ux;
    const c = (su: number, sv: number, y: number): P3 => [x + ux * hu * su + vx * hv * sv, y, z + uz * hu * su + vz * hv * sv];
    const corners: [number, number][] = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    // a ordem (u, v) gira de u para v; as paredes ficam com a face para fora pelo sinal da área
    for (let k = 0; k < 4; k++) {
      const [a1, b1] = corners[k];
      const [a2, b2] = corners[(k + 1) % 4];
      const p0 = c(a1, b1, y0);
      const p1 = c(a2, b2, y0);
      this.wall(p0, p1, y0, y1, x, z, layer, col);
    }
    const t0 = c(-1, -1, y1);
    const t1 = c(1, -1, y1);
    const t2 = c(1, 1, y1);
    const t3 = c(-1, 1, y1);
    this.up(t0, t1, t2, t3, layer, col);
  }

  /** Parede vertical de p0 a p1 (no chão em y0, topo em y1), virada para longe de (cx, cz). */
  wall(p0: P3, p1: P3, y0: number, y1: number, cx: number, cz: number, layer: LayerName, col: THREE.Color): void {
    const a: P3 = [p0[0], y0, p0[2]];
    const b: P3 = [p1[0], y0, p1[2]];
    const c: P3 = [p1[0], y1, p1[2]];
    const d: P3 = [p0[0], y1, p0[2]];
    this.face(a, b, c, d, (p0[0] + p1[0]) / 2 - cx, (p0[2] + p1[2]) / 2 - cz, layer, col);
  }

  /** Quadrilátero com a face para o lado (ox, oz) no plano (acerta a ordem sozinho). */
  face(p0: P3, p1: P3, p2: P3, p3: P3, ox: number, oz: number, layer: LayerName, col: THREE.Color, collide = true): void {
    const ux = p1[0] - p0[0];
    const uy = p1[1] - p0[1];
    const uz = p1[2] - p0[2];
    const vx = p3[0] - p0[0];
    const vy = p3[1] - p0[1];
    const vz = p3[2] - p0[2];
    const nx = uy * vz - uz * vy;
    const nz = ux * vy - uy * vx;
    if (nx * ox + nz * oz >= 0) this.quad(p0, p1, p2, p3, layer, col, collide);
    else this.quad(p0, p3, p2, p1, layer, col, collide);
  }

  /** Quadrilátero com a face para cima (ou para baixo, com `down`); acerta a ordem sozinho. */
  up(p0: P3, p1: P3, p2: P3, p3: P3, layer: LayerName, col: THREE.Color, collide = true, down = false): void {
    const cross = (p1[0] - p0[0]) * (p3[2] - p0[2]) - (p1[2] - p0[2]) * (p3[0] - p0[0]);
    if (cross < 0 !== down) this.quad(p0, p1, p2, p3, layer, col, collide);
    else this.quad(p0, p3, p2, p1, layer, col, collide);
  }
}

/**
 * Malha da pista de uma via inteira: uma linha de vértices em cada amostra do eixo, `across`
 * faixas de lado a lado (vértice da amostra i, coluna k em [i * (across + 1) + k]). Os blocos
 * usam pedaços dela, então duas partes vizinhas sempre emendam na mesma altura.
 */
interface ViaGrid {
  across: number;
  x: Float32Array;
  z: Float32Array;
  y: Float32Array;
  nx: Float32Array;
  ny: Float32Array;
  nz: Float32Array;
}

/**
 * Sobe os vértices de uma malha de superfície onde o chão passaria por cima dela. O chão é a grade
 * de 5 m com uma diagonal por casa, então basta conferir cada ponto da grade dentro de cada
 * triângulo e cada ponto onde um lado cruza uma linha da grade ou uma diagonal. Só sobe (uma
 * passada basta). Devolve a maior subida.
 */
function cover(d: CityData, px: ArrayLike<number>, pz: ArrayLike<number>, py: { [k: number]: number }, tris: ArrayLike<number>, clear: number): number {
  const st = d.step;
  const H = d.heights;
  const NX = d.nx;
  const NZ = d.nz;
  let worst = 0;
  const gx = (k: number) => (px[k] + d.ox) / st;
  const gz = (k: number) => (pz[k] + d.oz) / st;
  const edge = (p: number, q: number) => {
    const fx0 = gx(p);
    const fz0 = gz(p);
    const fx1 = gx(q);
    const fz1 = gz(q);
    const check = (t: number) => {
      if (t <= 1e-6 || t >= 1 - 1e-6) return;
      const x = px[p] + (px[q] - px[p]) * t;
      const z = pz[p] + (pz[q] - pz[p]) * t;
      const y = py[p] + (py[q] - py[p]) * t;
      const need = d.heightAt(x, z) + clear;
      if (y < need) {
        const dy = need - y;
        py[p] += dy;
        py[q] += dy;
        if (dy > worst) worst = dy;
      }
    };
    const cross = (a: number, b: number) => {
      if (Math.abs(b - a) < 1e-9) return;
      for (let m = Math.ceil(Math.min(a, b)); m <= Math.floor(Math.max(a, b)); m++) check((m - a) / (b - a));
    };
    cross(fx0, fx1);
    cross(fz0, fz1);
    cross(fx0 + fz0, fx1 + fz1);
  };
  for (let t = 0; t < tris.length; t += 3) {
    const a = tris[t];
    const b = tris[t + 1];
    const c = tris[t + 2];
    const ax = gx(a);
    const az = gz(a);
    const bx = gx(b);
    const bz = gz(b);
    const cx = gx(c);
    const cz = gz(c);
    const det = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
    if (Math.abs(det) > 1e-9) {
      const j0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx)));
      const j1 = Math.min(NX - 1, Math.floor(Math.max(ax, bx, cx)));
      const i0 = Math.max(0, Math.ceil(Math.min(az, bz, cz)));
      const i1 = Math.min(NZ - 1, Math.floor(Math.max(az, bz, cz)));
      for (let i = i0; i <= i1; i++) {
        for (let j = j0; j <= j1; j++) {
          const l1 = ((j - ax) * (cz - az) - (cx - ax) * (i - az)) / det;
          const l2 = ((bx - ax) * (i - az) - (j - ax) * (bz - az)) / det;
          const l0 = 1 - l1 - l2;
          if (l0 < -1e-6 || l1 < -1e-6 || l2 < -1e-6) continue;
          const y = l0 * py[a] + l1 * py[b] + l2 * py[c];
          const need = H[i * NX + j] + clear;
          if (y < need) {
            const dy = need - y;
            py[a] += dy;
            py[b] += dy;
            py[c] += dy;
            if (dy > worst) worst = dy;
          }
        }
      }
    }
    edge(a, b);
    edge(b, c);
    edge(c, a);
  }
  return worst;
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
  /** Malha da pista de cada via (feita na primeira vez que um bloco precisa dela). */
  private grids = new Map<number, ViaGrid>();
  /** Quanto a pista, as placas e as calçadas tiveram de subir onde o chão furava (máximo, m). */
  readonly lifted = { pista: 0, placa: 0, calcada: 0 };
  /** Luz dos postes e das janelas (0 a 1), ligada pelo ciclo do dia. */
  private propUniforms = { uLamp: { value: 0 }, uWin: { value: 0 } };
  private propMat = propMaterial(this.propUniforms);
  private wireMat = new THREE.LineBasicMaterial({ color: '#1d1d1d' });
  private poolMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, visible: false });
  private propCols: THREE.Color[];

  constructor(
    data: CityData,
    private scene: THREE.Scene,
    private physics: Physics,
    readonly opts: CityOptions,
  ) {
    this.data = data;
    this.propCols = (data.propTable?.cores ?? []).map((c) => new THREE.Color(c));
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
    this.buildBridges();
    this.buildPalms();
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
      if (w.d <= this.opts.colliderRadius) {
        const b = this.blocks.get(key)!;
        this.enableCollider(b);
        this.pumpColliders(b, Infinity);
      }
    }
  }

  /** A cada quadro: carrega (um bloco por vez) e descarrega os blocos conforme o jogador anda. */
  update(x: number, z: number, y?: number): void {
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
      if (d <= this.opts.colliderRadius && !b.colliding && (b.solid || b.propColl) && !colliderDone) {
        this.enableCollider(b);
        colliderDone = true;
      } else if (d > this.opts.colliderRadius + 60 && b.colliding) {
        this.disableCollider(b);
      }
    }
    // colisores das casas, árvores e postes: um pouco por quadro, do bloco mais perto primeiro
    let budget = COLLIDERS_PER_FRAME;
    for (const w of want) {
      if (budget <= 0) break;
      const b = this.blocks.get(`${w.bx},${w.bz}`);
      if (b && b.colliding) budget = this.pumpColliders(b, budget);
    }
    this.updateDetail(x, z, y);
  }

  /** Liga os detalhes (janelas, portas, postes) e os fios só perto de quem olha; de cima, menos. */
  private updateDetail(x: number, z: number, y?: number): void {
    const dr = this.opts.detailRadius ?? Infinity;
    const wr = this.opts.wireRadius ?? Infinity;
    const up = y === undefined ? 0 : Math.max(0, y - this.data.heightAt(x, z) - 12);
    const B = this.data.blockSize;
    for (const b of this.blocks.values()) {
      for (const t of b.details) {
        const dx = Math.max(t.x0 - x, 0, x - t.x1);
        const dz = Math.max(t.z0 - z, 0, z - t.z1);
        t.mesh.visible = Math.hypot(dx, dz, up) <= dr;
      }
      if (b.wires) {
        const [x0, z0] = this.data.blockOrigin(b.bx, b.bz);
        const dx = Math.max(x0 - x, 0, x - (x0 + B));
        const dz = Math.max(z0 - z, 0, z - (z0 + B));
        b.wires.visible = Math.hypot(dx, dz, up) <= wr;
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
    this.pumpColliders(b, Infinity);
  }

  private enableCollider(b: Block): void {
    if (b.colliding) return;
    b.colliding = true;
    const t0 = performance.now();
    const R = this.physics.R;
    const world = this.physics.world;
    if (b.solid) b.collider = world.createCollider(R.ColliderDesc.trimesh(b.solid.v, b.solid.i).setFriction(0.8));
    b.collBox = 0;
    b.collCyl = 0;
    this.noteCollTime(performance.now() - t0);
  }

  /** Cria até `budget` colisores de casas, árvores e postes do bloco; devolve quanto sobrou. */
  private pumpColliders(b: Block, budget: number): number {
    const pc = b.propColl;
    if (!pc || (b.collBox >= pc.boxes.length && b.collCyl >= pc.cyl.length)) return budget;
    const t0 = performance.now();
    const R = this.physics.R;
    const world = this.physics.world;
    const { boxes, cyl } = pc;
    while (budget > 0 && b.collBox < boxes.length) {
      const i = b.collBox;
      const h = -boxes[i + 6] / 2;
      const desc = R.ColliderDesc.cuboid(boxes[i + 3], boxes[i + 4], boxes[i + 5])
        .setTranslation(boxes[i], boxes[i + 1], boxes[i + 2])
        .setRotation({ x: 0, y: Math.sin(h), z: 0, w: Math.cos(h) });
      b.propBodies.push(world.createCollider(desc));
      b.collBox += 7;
      budget--;
    }
    while (budget > 0 && b.collCyl < cyl.length) {
      const i = b.collCyl;
      b.propBodies.push(world.createCollider(R.ColliderDesc.cylinder(cyl[i + 4], cyl[i + 3]).setTranslation(cyl[i], cyl[i + 1], cyl[i + 2])));
      b.collCyl += 5;
      budget--;
    }
    this.noteCollTime(performance.now() - t0);
    return budget;
  }

  private noteCollTime(ms: number): void {
    this.profile['colisão ms'] = (this.profile['colisão ms'] ?? 0) + ms;
    this.profile['colisão pior ms'] = Math.max(this.profile['colisão pior ms'] ?? 0, ms);
  }

  private disableCollider(b: Block): void {
    const world = this.physics.world;
    if (b.collider) world.removeCollider(b.collider, false);
    b.collider = null;
    for (const c of b.propBodies) world.removeCollider(c, false);
    b.propBodies.length = 0;
    b.collBox = 0;
    b.collCyl = 0;
    b.colliding = false;
  }

  private dispose(b: Block): void {
    this.scene.remove(b.terrain);
    b.terrain.geometry.dispose();
    for (const m of [b.surface, b.props, b.wires, b.pools, ...b.details.map((t) => t.mesh)]) {
      if (!m) continue;
      this.scene.remove(m);
      m.geometry.dispose();
    }
    this.disableCollider(b);
    this.blocks.delete(b.key);
  }

  /** Acende os postes e as janelas das casas da cidade (0 = apagado, 1 = aceso). */
  setNight(lamps: number, windows: number): void {
    this.propUniforms.uLamp.value = lamps;
    this.propUniforms.uWin.value = windows;
    this.poolMat.visible = lamps > 0.5;
  }

  /** Números para a tela de depuração. */
  stats(): { blocks: number; colliders: number; tris: number; bodies: number } {
    let colliders = 0;
    let tris = 0;
    let bodies = 0;
    for (const b of this.blocks.values()) {
      if (b.colliding) colliders++;
      bodies += b.propBodies.length;
      tris += b.tris;
    }
    return { blocks: this.blocks.size, colliders, tris, bodies };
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
        this.polygon(g, p.rings, LIFT_PLATE, ln, rect, null, null, true);
      }
      mark('cruzamentos');
      for (const s of bd.sidewalks) {
        this.polygon(g, s.rings, s.height, SIDEWALK_LAYER[s.material] ?? 'calcada', rect, solid, s.height);
      }
      mark('calçadas');
    }
    const inRect = (x: number, z: number) => x >= rect[0] && x < rect[2] && z >= rect[1] && z < rect[3];
    // ilhas das rotatórias: a do meio de grama, as gotas de concreto
    for (const il of this.data.islands) {
      if (!inRect(il.cx, il.cz)) continue;
      this.polygon(g, il.rings, il.height, il.central ? 'grama' : 'calcada', rect, solid, il.height);
    }
    mark('ilhas');
    this.markings(g, key);
    for (const r of this.data.roundabouts) if (inRect(r.x, r.z)) this.ringMarks(g, r);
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
    // casas, árvores, postes e fios
    let props: THREE.Mesh | null = null;
    let wires: THREE.LineSegments | null = null;
    let pools: THREE.Mesh | null = null;
    let propColl: PropColliders | null = null;
    const details: Block['details'] = [];
    let propTris = 0;
    if (bd?.props && this.data.propTable) {
      const r = buildBlockProps(bd.props, this.data.propTable, this.propCols, x0, z0, this.data.blockSize, this.data.y0, (x, z) => this.data.heightAt(x, z));
      if (r.mesh) {
        props = new THREE.Mesh(r.mesh, this.propMat);
        props.castShadow = !!this.opts.propShadows;
        props.receiveShadow = true;
        props.matrixAutoUpdate = false;
        props.name = `casas ${key}`;
        this.scene.add(props);
        propTris = r.mesh.index!.count / 3;
      }
      r.details.forEach((t, q) => {
        const mesh = new THREE.Mesh(t.geo, this.propMat);
        mesh.castShadow = !!this.opts.propShadows;
        mesh.receiveShadow = true;
        mesh.matrixAutoUpdate = false;
        mesh.visible = false;
        mesh.name = `detalhes ${key} ${q}`;
        this.scene.add(mesh);
        details.push({ mesh, x0: t.x0, z0: t.z0, x1: t.x1, z1: t.z1 });
        propTris += t.geo.index!.count / 3;
      });
      if (r.wires) {
        wires = new THREE.LineSegments(r.wires, this.wireMat);
        wires.matrixAutoUpdate = false;
        wires.name = `fios ${key}`;
        this.scene.add(wires);
      }
      if (r.pools) {
        pools = new THREE.Mesh(r.pools, this.poolMat);
        pools.matrixAutoUpdate = false;
        pools.renderOrder = 2;
        pools.name = `poças de luz ${key}`;
        this.scene.add(pools);
      }
      if (r.colliders.boxes.length || r.colliders.cyl.length) propColl = r.colliders;
    }
    prof['casas tri'] = (prof['casas tri'] ?? 0) + propTris;
    prof['casas ms'] = (prof['casas ms'] ?? 0) + (performance.now() - tPrev);
    const block: Block = {
      key,
      bx,
      bz,
      terrain,
      surface,
      solid: solid.i.length ? { v: new Float32Array(solid.v), i: new Uint32Array(solid.i) } : null,
      collider: null,
      props,
      wires,
      pools,
      details,
      propColl,
      propBodies: [],
      collBox: 0,
      collCyl: 0,
      colliding: false,
      tris: (terrain.geometry.index!.count + (geo ? geo.index!.count : 0)) / 3 + propTris,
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

  /**
   * Partes [t0, t1] do pedaço i da via que ganham faixa de asfalto: fora das placas dos cruzamentos
   * (os `cortes` da via) e fora do protótipo.
   */
  private segParts(v: Via, i: number): [number, number][] {
    const s0 = v.s[i];
    const len = v.s[i + 1] - s0;
    if (len < 1e-4) return [];
    let parts: [number, number][] = [[0, 1]];
    const c = v.cuts;
    for (let k = 0; k < c.length && parts.length; k += 2) {
      const a = (c[k] - s0) / len;
      const b = (c[k + 1] - s0) / len;
      if (b <= 0 || a >= 1) continue;
      const next: [number, number][] = [];
      for (const [p, q] of parts) {
        if (a > p) next.push([p, Math.min(q, a)]);
        if (b < q) next.push([Math.max(p, b), q]);
      }
      parts = next.filter(([p, q]) => q - p > 1e-4);
    }
    if (!parts.length) return parts;
    const out: [number, number][] = [];
    for (const [u0, u1] of this.outsideProto(v.x[i], v.z[i], v.x[i + 1], v.z[i + 1])) {
      for (const [p, q] of parts) {
        const lo = Math.max(p, u0);
        const hi = Math.min(q, u1);
        if (hi - lo > 1e-4) out.push([lo, hi]);
      }
    }
    return out;
  }

  /** Malha da pista da via inteira, já subida onde o chão furava (guardada para os outros blocos). */
  private viaGrid(vi: number): ViaGrid {
    const cached = this.grids.get(vi);
    if (cached) return cached;
    const d = this.data;
    const v = d.vias[vi];
    const half = v.pista / 2;
    const across = Math.max(1, Math.ceil(v.pista / RIBBON_COL));
    const W = across + 1;
    const n = v.x.length;
    const N = n * W;
    const x = new Float32Array(N);
    const z = new Float32Array(N);
    const y = new Float32Array(N);
    for (let i = 0; i < n; i++) {
      // na ponte a pista vai na altura do tabuleiro
      const deck = v.bridges.length ? d.deckY(v, v.s[i]) : null;
      for (let k = 0; k < W; k++) {
        const o = -half + (2 * half * k) / across;
        const q = i * W + k;
        x[q] = v.x[i] + v.dz[i] * o;
        z[q] = v.z[i] - v.dx[i] * o;
        y[q] = (deck ?? d.heightAt(x[q], z[q])) + LIFT_RIBBON;
      }
    }
    const tris: number[] = [];
    for (let i = 0; i < n - 1; i++) {
      if (!this.segParts(v, i).length) continue;
      for (let k = 0; k < across; k++) {
        const a = i * W + k;
        tris.push(a, a + W, a + 1, a + 1, a + W, a + W + 1);
      }
    }
    this.lifted.pista = Math.max(this.lifted.pista, cover(d, x, z, y, tris, CLEAR_ROAD));
    // normais pela própria malha (na ponte o chão embaixo não serve)
    const nx = new Float32Array(N);
    const ny = new Float32Array(N);
    const nz = new Float32Array(N);
    for (let i = 0; i < n; i++) {
      const i0 = Math.max(0, i - 1);
      const i1 = Math.min(n - 1, i + 1);
      for (let k = 0; k < W; k++) {
        const k0 = Math.max(0, k - 1);
        const k1 = Math.min(W - 1, k + 1);
        const a0 = i0 * W + k;
        const a1 = i1 * W + k;
        const b0 = i * W + k0;
        const b1 = i * W + k1;
        const ax = x[a1] - x[a0];
        const ay = y[a1] - y[a0];
        const az = z[a1] - z[a0];
        const bx = x[b1] - x[b0];
        const by = y[b1] - y[b0];
        const bz = z[b1] - z[b0];
        let cx = ay * bz - az * by;
        let cy = az * bx - ax * bz;
        let cz = ax * by - ay * bx;
        if (cy < 0) {
          cx = -cx;
          cy = -cy;
          cz = -cz;
        }
        const l = Math.hypot(cx, cy, cz) || 1;
        const q = i * W + k;
        nx[q] = cx / l;
        ny[q] = cy / l;
        nz[q] = cz / l;
      }
    }
    const vg: ViaGrid = { across, x, z, y, nx, ny, nz };
    this.grids.set(vi, vg);
    return vg;
  }

  /** Altura da pista no pedaço i, na fração t ao longo dele e a `o` m do eixo (pelos triângulos). */
  private gridY(vg: ViaGrid, half: number, i: number, t: number, o: number): number {
    const W = vg.across + 1;
    const f = Math.min(vg.across, Math.max(0, ((o + half) / (2 * half)) * vg.across));
    const k = Math.min(vg.across - 1, Math.floor(f));
    const w = f - k;
    const yA = vg.y[i * W + k];
    const yB = vg.y[i * W + k + 1];
    const yC = vg.y[(i + 1) * W + k];
    const yD = vg.y[(i + 1) * W + k + 1];
    if (t + w <= 1) return yA + t * (yC - yA) + w * (yB - yA);
    return yD + (1 - t) * (yB - yD) + (1 - w) * (yC - yD);
  }

  private ribbons(g: Geo, key: string): void {
    const segs = this.segs.get(key);
    if (!segs) return;
    const d = this.data;
    const ms = new Mason(g, null);
    for (let q = 0; q < segs.length; q += 2) {
      const vi = segs[q];
      const v = d.vias[vi];
      const i = segs[q + 1];
      const half = v.pista / 2;
      if (half < 0.3) continue;
      // beco e trilha que chegam numa rua acabam na beira da pista
      if (v.pedestre && d.onCarriageway((v.x[i] + v.x[i + 1]) / 2, (v.z[i] + v.z[i + 1]) / 2)) continue;
      const parts = this.segParts(v, i);
      if (!parts.length) continue;
      const vg = this.viaGrid(vi);
      const ln = pisoLayer(v.piso);
      const L = LAYER[ln];
      const T = TILE[ln];
      const W = vg.across + 1;
      const len = v.s[i + 1] - v.s[i];
      const sRef = Math.floor(v.s[i] / T) * T;
      // sem calçada, a beira da pista desce até abaixo do chão (na ponte quem fecha é a ponte)
      const onBridge = v.bridges.some((b) => v.s[i + 1] > b.s0 && v.s[i] < b.s1);
      const skirt = !v.calcada && !onBridge;
      for (const [t0, t1] of parts) {
        const base = g.count;
        for (const t of [t0, t1]) {
          const s = v.s[i] + len * t;
          for (let k = 0; k < W; k++) {
            const a = i * W + k;
            const b = a + W;
            const o = -half + (2 * half * k) / vg.across;
            g.v(
              vg.x[a] + (vg.x[b] - vg.x[a]) * t,
              vg.y[a] + (vg.y[b] - vg.y[a]) * t,
              vg.z[a] + (vg.z[b] - vg.z[a]) * t,
              vg.nx[a] + (vg.nx[b] - vg.nx[a]) * t,
              vg.ny[a] + (vg.ny[b] - vg.ny[a]) * t,
              vg.nz[a] + (vg.nz[b] - vg.nz[a]) * t,
              1,
              1,
              1,
              0.5 + o / T,
              (s - sRef) / T,
              L,
            );
          }
        }
        for (let k = 0; k < vg.across; k++) {
          const a = base + k;
          const b = a + 1;
          const c = base + W + k;
          g.t(a, c, b);
          g.t(b, c, c + 1);
        }
        if (!skirt) continue;
        for (const k of [0, vg.across]) {
          const other = k === 0 ? vg.across : 0;
          const a = i * W + k;
          const b = a + W;
          const top = (t: number): P3 => [vg.x[a] + (vg.x[b] - vg.x[a]) * t, vg.y[a] + (vg.y[b] - vg.y[a]) * t, vg.z[a] + (vg.z[b] - vg.z[a]) * t];
          const p0 = top(t0);
          const p1 = top(t1);
          const q0: P3 = [p0[0], d.heightAt(p0[0], p0[2]) - SKIRT_DOWN, p0[2]];
          const q1: P3 = [p1[0], d.heightAt(p1[0], p1[2]) - SKIRT_DOWN, p1[2]];
          ms.face(q0, q1, p1, p0, vg.x[a] - vg.x[i * W + other], vg.z[a] - vg.z[i * W + other], ln, PLAIN, false);
        }
      }
    }
  }

  private markings(g: Geo, key: string): void {
    const segs = this.segs.get(key);
    if (!segs) return;
    const d = this.data;
    const L = LAYER.tinta;
    const up = LIFT_MARK - LIFT_RIBBON;
    for (let q = 0; q < segs.length; q += 2) {
      const vi = segs[q];
      const v = d.vias[vi];
      if (v.piso !== 'asfalto') continue;
      const av = AVENUES.has(v.tipo);
      if (!av && !TWO_LANE.has(v.tipo)) continue;
      const i = segs[q + 1];
      const parts = this.segParts(v, i);
      if (!parts.length) continue;
      const vg = this.viaGrid(vi);
      const half = v.pista / 2;
      const ax = v.x[i];
      const az = v.z[i];
      const bx = v.x[i + 1];
      const bz = v.z[i + 1];
      const lines: [number, number, THREE.Color, boolean][] = av
        ? [
            [-0.13, 0.11, YELLOW, false],
            [0.13, 0.11, YELLOW, false],
            [-v.pista / 4, 0.12, WHITE, true],
            [v.pista / 4, 0.12, WHITE, true],
          ]
        : [[0, 0.12, YELLOW, true]];
      const s0 = v.s[i];
      const len = v.s[i + 1] - s0;
      for (const [t0, t1] of parts) {
        const sa = s0 + len * t0;
        const sb = s0 + len * t1;
        for (const [o, w, col, dash] of lines) {
          // trechos pintados dentro de [sa, sb]: contínuo, ou 3 m pintados a cada 6 m
          const pieces: [number, number][] = [];
          if (!dash) pieces.push([sa, sb]);
          else {
            for (let k = Math.floor(sa / 6); k * 6 < sb; k++) {
              const p0 = Math.max(sa, k * 6);
              const p1 = Math.min(sb, k * 6 + 3);
              if (p1 - p0 > 0.05) pieces.push([p0, p1]);
            }
          }
          for (const [p0, p1] of pieces) {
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
              const kn = i * (vg.across + 1) + Math.round(((o + half) / (2 * half)) * vg.across);
              for (const e of [o - w / 2, o + w / 2]) {
                g.v(cx + dz * e, this.gridY(vg, half, i, t, e) + up, cz - dx * e, vg.nx[kn], vg.ny[kn], vg.nz[kn], col.r, col.g, col.b, e, s / 2, L);
              }
            }
            g.t(base, base + 2, base + 1);
            g.t(base + 1, base + 2, base + 3);
          }
        }
      }
    }
  }

  /**
   * Pintura de uma rotatória: linha tracejada de "dê a preferência" na boca de cada entrada (do
   * lado de quem chega, à direita) e, no anel largo, o tracejado entre as duas faixas.
   */
  private ringMarks(g: Geo, r: Roundabout): void {
    const d = this.data;
    const L = LAYER.tinta;
    const paint = (pts: [number, number][]) => {
      const [p0, p1, p2, p3] = pts;
      const cross = (p1[0] - p0[0]) * (p3[1] - p0[1]) - (p1[1] - p0[1]) * (p3[0] - p0[0]);
      const order = cross < 0 ? [p0, p1, p2, p3] : [p0, p3, p2, p1];
      const base = g.count;
      for (const [x, z] of order) g.v(x, d.heightAt(x, z) + LIFT_RING_MARK, z, 0, 1, 0, WHITE.r, WHITE.g, WHITE.b, x, z, L);
      g.t(base, base + 1, base + 2);
      g.t(base, base + 2, base + 3);
    };
    // linha de dê a preferência: arco logo fora do anel, atravessando as faixas de entrada
    const rr = r.ro + 0.45;
    for (const arm of r.arms) {
      const ca = Math.cos(arm.ang);
      const sa = Math.sin(arm.ang);
      const oIn = arm.splitter > 0 ? arm.splitter / 2 + 0.35 : 0.25;
      const oOut = arm.half - 0.3;
      if (oOut - oIn < 0.6) continue;
      const at = (o: number, R: number): [number, number] => {
        const along = Math.sqrt(Math.max(0, R * R - o * o));
        // à direita de quem chega: (sen a, -cos a)
        return [r.x + ca * along + sa * o, r.z + sa * along - ca * o];
      };
      for (let o = oIn; o < oOut - 0.05; o += 1.05) {
        const o2 = Math.min(oOut, o + 0.6);
        paint([at(o, rr - 0.2), at(o2, rr - 0.2), at(o2, rr + 0.2), at(o, rr + 0.2)]);
      }
    }
    // anel de duas faixas: tracejado no meio (3 m pintados a cada 6 m)
    if (r.ro - r.ri >= 8.5) {
      const rl = (r.ro + r.ri) / 2;
      const n = Math.max(6, Math.floor((2 * Math.PI * rl) / 6));
      const step = (2 * Math.PI) / n;
      const dash = Math.min(step * 0.5, 3 / rl);
      for (let k = 0; k < n; k++) {
        for (let h = 0; h < 2; h++) {
          const a0 = k * step + (h * dash) / 2;
          const a1 = a0 + dash / 2;
          const pt = (a: number, R: number): [number, number] => [r.x + Math.cos(a) * R, r.z + Math.sin(a) * R];
          paint([pt(a0, rl - 0.06), pt(a1, rl - 0.06), pt(a1, rl + 0.06), pt(a0, rl + 0.06)]);
        }
      }
    }
  }

  // ---------------------------------------------------------------- polígonos (calçadas, cruzamentos, ilhas)

  /**
   * Polígono com furos acompanhando o chão a `lift` m de altura (e subindo onde o chão furaria).
   * Com `curb`, levanta o meio-fio em volta (menos na borda do bloco, onde a calçada continua no
   * bloco vizinho) e guarda os triângulos para o colisor; com `skirt`, a borda desce até abaixo do
   * chão (placa de cruzamento).
   */
  private polygon(g: Geo, rings: Rings, lift: number, ln: LayerName, rect: [number, number, number, number], solid: Solid | null, curb: number | null, skirt = false): void {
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
    const ys: number[] = [];
    for (let k = 0; k < px.length; k++) ys.push(d.heightAt(px[k], pz[k]) + lift);
    const up = cover(d, px, pz, ys, tris, curb === null ? CLEAR_ROAD : Math.min(lift, CLEAR_WALK));
    if (curb === null) this.lifted.placa = Math.max(this.lifted.placa, up);
    else this.lifted.calcada = Math.max(this.lifted.calcada, up);
    const base = g.count;
    for (let k = 0; k < px.length; k++) {
      d.normalAt(px[k], pz[k], nrm);
      g.v(px[k], ys[k], pz[k], nrm.x, nrm.y, nrm.z, 1, 1, 1, (px[k] - ur) / T, (pz[k] - vr) / T, L);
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
    if (curb === null && !skirt) return;
    // meio-fio (ou saia): paredes verticais nos contornos, viradas para fora do polígono
    const eps = 0.03;
    const onBorder = (x0: number, z0: number, x1: number, z1: number) =>
      (Math.abs(x0 - rect[0]) < eps && Math.abs(x1 - rect[0]) < eps) ||
      (Math.abs(x0 - rect[2]) < eps && Math.abs(x1 - rect[2]) < eps) ||
      (Math.abs(z0 - rect[1]) < eps && Math.abs(z1 - rect[1]) < eps) ||
      (Math.abs(z0 - rect[3]) < eps && Math.abs(z1 - rect[3]) < eps);
    const wl: LayerName = curb === null ? ln : 'meio_fio';
    const Lc = LAYER[wl];
    const Tc = TILE[wl];
    const down = curb === null ? SKIRT_DOWN : CURB_DOWN;
    const ringsXZ = [contour, ...holes];
    let first = 0;
    ringsXZ.forEach((ring, ri) => {
      const xs = ring.map((p) => p.x);
      const zs = ring.map((p) => p.y);
      const ccw = ringArea(xs, zs) > 0;
      // contorno: o polígono fica dentro; furo: fica fora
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
        // o topo é a própria borda (já subida onde precisou); o pé entra no chão
        const t0y = ys[first + k];
        const t1y = ys[first + k2];
        const b0y = d.heightAt(x0, z0) - down;
        const b1y = d.heightAt(x1, z1) - down;
        const h0 = (t0y - b0y) / Tc;
        const h1 = (t1y - b1y) / Tc;
        const iT0 = g.v(x0, t0y, z0, nx, 0, nz, 1, 1, 1, run / Tc, h0, Lc);
        const iT1 = g.v(x1, t1y, z1, nx, 0, nz, 1, 1, 1, (run + len) / Tc, h1, Lc);
        const iB0 = g.v(x0, b0y, z0, nx, 0, nz, 1, 1, 1, run / Tc, 0, Lc);
        const iB1 = g.v(x1, b1y, z1, nx, 0, nz, 1, 1, 1, (run + len) / Tc, 0, Lc);
        if (outRight) {
          g.t(iT0, iT1, iB0);
          g.t(iT1, iB1, iB0);
        } else {
          g.t(iT0, iB0, iT1);
          g.t(iT1, iB0, iB1);
        }
        if (solid && curb !== null) {
          const s0 = solid.add(x0, t0y, z0);
          const s1 = solid.add(x1, t1y, z1);
          const s2 = solid.add(x0, b0y, z0);
          const s3 = solid.add(x1, b1y, z1);
          solid.i.push(s0, s1, s2, s1, s3, s2);
        }
        run += len;
      }
      first += n;
    });
  }

  // ---------------------------------------------------------------- pontes e galerias

  /**
   * Pontes (calçada ou guarda-rodas, mureta, a laje vista de lado e de baixo, os encontros nas
   * margens) e as bocas das galerias. O asfalto da ponte é a faixa da própria via; aqui vai só a
   * colisão dele. Tudo numa malha e num colisor só, para a cidade inteira.
   */
  private buildBridges(): void {
    const d = this.data;
    if (!d.bridges.length && !d.culverts.length) return;
    const g = new Geo();
    const solid = new Solid();
    const ms = new Mason(g, solid);
    const pt = { x: 0, z: 0, dx: 0, dz: 0 };
    for (const b of d.bridges) {
      const v = b.via;
      const K = b.ys.length - 1;
      const walk = b.sidewalk;
      const walkLayer: LayerName = walk ? (SIDEWALK_LAYER[walk.material] ?? 'calcada') : 'cimento';
      const walkH = walk ? walk.height : GUARD_H;
      const ch = b.roadHalf;
      const hw = b.half;
      const S: { x: number; z: number; rx: number; rz: number; ux: number; uz: number; y: number }[] = [];
      for (let k = 0; k <= K; k++) {
        d.viaPoint(v, b.s0 + ((b.s1 - b.s0) * k) / K, pt);
        S.push({ x: pt.x, z: pt.z, rx: pt.dz, rz: -pt.dx, ux: pt.dx, uz: pt.dz, y: b.ys[k] + LIFT_RIBBON });
      }
      const P = (q: (typeof S)[number], o: number, y: number): P3 => [q.x + q.rx * o, y, q.z + q.rz * o];
      for (let k = 0; k < K; k++) {
        const A = S[k];
        const B = S[k + 1];
        // asfalto: só colisão (o desenho é a faixa da via)
        if (ch > 0.1) {
          const s0 = solid.add(...P(A, -ch, A.y));
          const s1 = solid.add(...P(B, -ch, B.y));
          const s2 = solid.add(...P(B, ch, B.y));
          const s3 = solid.add(...P(A, ch, A.y));
          solid.i.push(s0, s1, s2, s0, s2, s3);
        }
        for (const sg of [-1, 1]) {
          const o0 = sg * ch;
          const o1 = sg * (hw - PARAPET_T);
          const o2 = sg * hw;
          const wa = A.y + walkH;
          const wb = B.y + walkH;
          const pa = wa + PARAPET_H;
          const pb = wb + PARAPET_H;
          const inX = -sg * A.rx;
          const inZ = -sg * A.rz;
          // calçada (ou guarda-rodas) e o meio-fio virado para a pista
          ms.up(P(A, o0, wa), P(B, o0, wb), P(B, o1, wb), P(A, o1, wa), walkLayer, PLAIN);
          if (ch > 0.1) ms.face(P(A, o0, A.y - 0.05), P(B, o0, B.y - 0.05), P(B, o0, wb), P(A, o0, wa), inX, inZ, 'meio_fio', PLAIN);
          // mureta: face de dentro, topo e a face de fora, que desce até o fundo da laje
          ms.face(P(A, o1, wa), P(B, o1, wb), P(B, o1, pb), P(A, o1, pa), inX, inZ, 'meio_fio', PLAIN);
          ms.up(P(A, o1, pa), P(B, o1, pb), P(B, o2, pb), P(A, o2, pa), 'meio_fio', PLAIN);
          ms.face(P(A, o2, A.y - DECK_T), P(B, o2, B.y - DECK_T), P(B, o2, pb), P(A, o2, pa), -inX, -inZ, 'cimento', CONCRETE);
        }
        // fundo da laje
        ms.up(P(A, -hw, A.y - DECK_T), P(B, -hw, B.y - DECK_T), P(B, hw, B.y - DECK_T), P(A, hw, A.y - DECK_T), 'cimento', CONCRETE_DARK, true, true);
      }
      // pontas: tampa da calçada e da mureta, e um pilarete em cada canto
      for (const [q, dir] of [
        [S[0], -1],
        [S[K], 1],
      ] as const) {
        for (const sg of [-1, 1]) {
          const o0 = sg * ch;
          const o1 = sg * (hw - PARAPET_T);
          const o2 = sg * hw;
          const w = q.y + walkH;
          const p = w + PARAPET_H;
          ms.face(P(q, o0, q.y - 0.05), P(q, o1, q.y - 0.05), P(q, o1, w), P(q, o0, w), q.ux * dir, q.uz * dir, walkLayer, PLAIN);
          ms.face(P(q, o1, w), P(q, o2, w), P(q, o2, p), P(q, o1, p), q.ux * dir, q.uz * dir, 'meio_fio', PLAIN);
          const c = P(q, sg * (hw - 0.2), 0);
          ms.box(c[0] - q.ux * dir * 0.25, c[2] - q.uz * dir * 0.25, w, p + 0.15, q.ux, q.uz, 0.25, 0.22, 'meio_fio', PLAIN);
        }
      }
      // encontros: parede de cada margem, do fundo da laje até dentro do chão, um pouco mais
      // larga que a ponte
      for (const [sAb, dir] of [
        [b.sa, 1],
        [b.sb, -1],
      ] as const) {
        d.viaPoint(v, sAb, pt);
        const yDeck = (d.deckY(v, sAb) ?? d.heightAt(pt.x, pt.z)) + LIFT_RIBBON;
        const rx = pt.dz;
        const rz = -pt.dx;
        const half = hw + WING;
        let low = Infinity;
        for (let o = -half; o <= half + 1e-6; o += 1) low = Math.min(low, d.heightAt(pt.x + rx * o, pt.z + rz * o));
        const th = 0.6;
        ms.box(pt.x - pt.dx * dir * (th / 2), pt.z - pt.dz * dir * (th / 2), Math.min(low, b.water) - 0.9, yDeck - 0.06, pt.dx, pt.dz, th / 2, half, 'cimento', CONCRETE);
      }
    }
    // galerias: cabeceira de concreto com a boca escura onde o riacho sai de baixo da rua
    for (const c of d.culverts) {
      for (const m of c.mouths) {
        const ux = Math.cos(m.ang);
        const uz = Math.sin(m.ang);
        const half = c.width / 2 + 1.2;
        const th = 0.45;
        const behind = d.heightAt(m.x - ux * 2, m.z - uz * 2);
        const top = Math.max(behind, m.level + 0.9) + 0.35;
        ms.box(m.x - ux * (th / 2), m.z - uz * (th / 2), m.level - 1.3, top, ux, uz, th / 2, half, 'cimento', CONCRETE);
        const vx = -uz;
        const vz = ux;
        const bw = c.width * 0.42;
        const ox = m.x + ux * 0.02;
        const oz = m.z + uz * 0.02;
        const lo = m.level - 0.35;
        const hi = m.level + 0.55;
        ms.face([ox - vx * bw, lo, oz - vz * bw], [ox + vx * bw, lo, oz + vz * bw], [ox + vx * bw, hi, oz + vz * bw], [ox - vx * bw, hi, oz - vz * bw], ux, uz, 'cimento', CULVERT_DARK, false);
      }
    }
    const geo = g.geometry();
    if (geo) {
      const mesh = new THREE.Mesh(geo, this.surfaceMat);
      mesh.name = 'pontes';
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      this.scene.add(mesh);
    }
    if (solid.i.length) {
      const R = this.physics.R;
      this.physics.world.createCollider(R.ColliderDesc.trimesh(new Float32Array(solid.v), new Uint32Array(solid.i)).setFriction(0.8));
    }
  }

  // ---------------------------------------------------------------- palmeiras das rotatórias

  /** Um coqueiro (tronco inclinado, folhas e cocos) numa malha só, com 7 m de altura. */
  private palmGeometry(): THREE.BufferGeometry {
    const parts: THREE.BufferGeometry[] = [];
    const put = (geo: THREE.BufferGeometry, c: THREE.Color) => {
      const ng = geo.index ? geo.toNonIndexed() : geo;
      const n = ng.attributes.position.count;
      const cols = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        cols[i * 3] = c.r;
        cols[i * 3 + 1] = c.g;
        cols[i * 3 + 2] = c.b;
      }
      ng.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      ng.deleteAttribute('uv');
      parts.push(ng);
    };
    const height = 7;
    const lean = 0.7;
    const segs = 6;
    let px = 0;
    let py = 0;
    const yAxis = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < segs; i++) {
      const t = (i + 1) / segs;
      const nx = lean * t * t * 2;
      const ny = height * t;
      const dir = new THREE.Vector3(nx - px, ny - py, 0);
      const len = dir.length();
      dir.normalize();
      const seg = new THREE.CylinderGeometry(0.17 - t * 0.04, 0.2 - t * 0.04, len * 1.03, 7, 1, true);
      seg.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3((px + nx) / 2, (py + ny) / 2, 0), new THREE.Quaternion().setFromUnitVectors(yAxis, dir), new THREE.Vector3(1, 1, 1)));
      put(seg, PALM_COLORS.trunk);
      px = nx;
      py = ny;
    }
    for (let i = 0; i < 9; i++) {
      const fr = new THREE.PlaneGeometry(0.7, 3.2, 1, 4);
      const pos = fr.attributes.position as THREE.BufferAttribute;
      for (let v = 0; v < pos.count; v++) {
        const yy = pos.getY(v) + 1.6;
        pos.setZ(v, -0.12 * yy * yy);
        pos.setX(v, pos.getX(v) * (1 - yy / 3.6));
      }
      fr.computeVertexNormals();
      fr.translate(0, 1.6, 0);
      fr.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-Math.PI / 2 + 0.5, (i / 9) * Math.PI * 2 + 0.3, 0, 'YXZ')));
      fr.translate(px, py, 0);
      put(fr, PALM_COLORS.leaf);
    }
    for (let i = 0; i < 3; i++) {
      const c = new THREE.IcosahedronGeometry(0.16, 0);
      c.translate(px + Math.cos(i * 2.1) * 0.25, py - 0.25, Math.sin(i * 2.1) * 0.25);
      put(c, PALM_COLORS.coco);
    }
    return mergeGeometries(parts)!;
  }

  /** Coqueiros na ilha do meio de cada rotatória (um no centro e, nas grandes, uma roda deles). */
  private buildPalms(): void {
    const d = this.data;
    if (!d.roundabouts.length) return;
    const geo = this.palmGeometry();
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const R = this.physics.R;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    d.roundabouts.forEach((r, ri) => {
      const spots: [number, number][] = [[0, 0]];
      if (r.ri >= 5) {
        const k = Math.max(3, Math.min(8, Math.round(r.ri / 2)));
        const rr = Math.min(r.ri - 1.4, r.ri * 0.58);
        const a0 = hash(ri, 7) * Math.PI * 2;
        for (let i = 0; i < k; i++) {
          const a = a0 + (i / k) * Math.PI * 2;
          spots.push([Math.cos(a) * rr, Math.sin(a) * rr]);
        }
      }
      const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
      spots.forEach(([dx, dz], i) => {
        const x = r.x + dx;
        const z = r.z + dz;
        const y = d.heightAt(x, z) + 0.25;
        const s = 0.85 + 0.3 * hash(ri * 31 + i, 3);
        q.setFromAxisAngle(up, hash(ri * 17 + i, 5) * Math.PI * 2);
        m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s, s));
        mesh.setMatrixAt(i, m);
        this.physics.world.createCollider(R.ColliderDesc.cylinder(1.5, 0.22).setTranslation(x, y + 1.5, z));
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.castShadow = true;
      mesh.name = `coqueiros da rotatória ${ri}`;
      this.scene.add(mesh);
    });
  }
}
