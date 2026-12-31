import { noiteEm } from './noite';
import { RAMPA, type Rampa } from './calcadas';
import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { GRUPO_FINO, MEIO_FINO, type Physics } from '../../core/Physics';
import { CityData, type Rings, type Roundabout, type Via } from './CityData';
import type { Recorte } from '../recorte';
import { LAYER, TILE, pisoLayer, layerMaterial, type LayerName } from './layers';
import { Geo, Mason, Solid, type P3 } from './geo';
import { Agua } from './agua';
import type { CoresDoCeu } from '../Ceu';
import { marcosDoBloco } from '../marcos';
import { lojasDoBloco } from '../lojas/desenho';
import { oficinasDoBloco } from '../oficinas/desenho';
import { postosDoBloco } from '../postos/desenho';
import { LUZ, lampadasDaCidade, mapaDeLuz, type Lampada } from './luz';
import { materialDasPlacas } from './placas';
import { Piso } from './pisos';
import { deLonge, porQuartos } from './quartos';
import { materialDasCasas, materialDasFolhas, montaBloco, type DaCena, type Pedaco } from './Buildings';
import { pontosDoBloco } from './ponto';
import { Rede } from './Rede';
import { pinturaDoTransito, semaforosDoBloco, type Pintura } from './semaforo';
import { Sombras } from './sombras';

/**
 * A cidade no jogo: chão e ruas em blocos de 250 m que entram e saem em volta do jogador.
 *
 * Cada bloco tem duas malhas de chão (o terreno e as superfícies: pistas, cruzamentos, calçadas,
 * meio-fio, ilhas das rotatórias e a pintura das avenidas), as casas e as folhas; perto do jogador
 * entram os detalhes (portas, janelas, muros, postes) e a física. O bloco é montado aos poucos,
 * alguns milésimos por quadro, para o jogo não travar enquanto se anda.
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
/** Largura da beira inclinada das placas de cruzamento (m). */
const RAMPINHA = 0.5;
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

const GROUND_COLORS = ['#dcc596', '#7a8a4b', '#a57c55', '#56663a', '#b3aea3', '#ecdfb4', '#8e877c', '#6f6a4e'];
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
const PT = { x: 0, z: 0, dx: 0, dz: 0 };
/** Em que pedaço do eixo da rua está a posição `s`, e quanto dele já passou (0 a 1). */
function trechoEm(v: Via, s: number): [number, number] {
  let lo = 0;
  let hi = v.s.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (v.s[m] <= s) lo = m;
    else hi = m;
  }
  return [lo, Math.max(0, Math.min(1, (s - v.s[lo]) / (v.s[lo + 1] - v.s[lo] || 1)))];
}
const YELLOW = new THREE.Color('#e6c229');
const WHITE = new THREE.Color('#ecebe4');

export interface CityOptions {
  /** Raio (m) em que os blocos ficam carregados. */
  loadRadius: number;
  /** Quanto além disso um bloco pronto ainda fica (m), para não montar e desmontar na beira. */
  folga?: number;
  /** Raio (m) em que as calçadas (bloco inteiro) têm colisão. */
  colliderRadius: number;
  /** Raio (m) em que casas, muros, árvores e postes (1/4 de bloco) têm colisão. */
  propRadius: number;
  /** Até quantos metros do jogador as casas e árvores fazem sombra. */
  shadowRadius: number;
  /** Até quantos metros aparecem as janelas, portas, muros e postes (pedaços de 1/4 de bloco). */
  detailRadius?: number;
  /** Até quantos metros aparecem os fios dos postes. */
  wireRadius?: number;
  /** Até quantos metros aparecem os letreiros (o bloco inteiro de uma vez). */
  signRadius?: number;
  /** Letreiros em 16 bits (celular). */
  placasLeves?: boolean;
  /** Tempo por quadro para montar os blocos que faltam (ms). */
  buildBudget?: number;
}

/** Além desta distância (m), as ruas do bloco são desenhadas sem a lateral do meio-fio e sem as saias. */
const LONGE = 80;
/** Quanto o chão de longe desce (m), para nunca passar por cima das ruas. */
const DESCE_LONGE = 0.03;

/** Colisores de casas, muros, árvores e postes criados por quadro (o resto fica para os próximos). */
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
  /** Paredes, telhados e troncos (uma malha), as folhas e os fios. */
  props: THREE.Mesh | null;
  leaves: THREE.Mesh | null;
  wires: THREE.LineSegments | null;
  /** Letreiros, toldos e placas em pé (uma malha). */
  placas: THREE.Mesh | null;
  /** Janelas, portas, muros, postes, sombra e física em pedaços de 1/4 de bloco, ligados só de perto. */
  pedacos: PedacoVivo[];
  colliding: boolean;
  tris: number;
}

interface PedacoVivo extends Omit<Pedaco, 'geo'> {
  mesh: THREE.Mesh | null;
  bodies: RAPIER.Collider[];
  /** Quantas caixas e cilindros já viraram colisor (a criação é espalhada por vários quadros). */
  nBox: number;
  nCyl: number;
  solido: boolean;
}

// ------------------------------------------------------------------ geometria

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

/**
 * O chão do bloco visto de longe: junta de 4 em 4 (e de 2 em 2) os quadrados da grade onde ele é
 * quase plano. A de longe passa no máximo 3 cm por cima da de perto, e o bloco inteiro desce esses
 * 3 cm quando ela aparece (senão furaria as ruas). Na divisa usa os mesmos pontos, para não abrir
 * fresta com o bloco vizinho.
 */
function chaoDeLonge(n: number, alt: (i: number, j: number) => number, g: Geo): void {
  const ABAIXO = 0.2;
  const w = n + 1;
  /** O quadrado de lado `s` pode virar um só? */
  const plano = (i: number, j: number, s: number): boolean => {
    const a = alt(i, j);
    const b = alt(i, j + s);
    const c = alt(i + s, j);
    const e = alt(i + s, j + s);
    for (let p = 0; p <= s; p++) {
      for (let q = 0; q <= s; q++) {
        const u = q / s;
        const v = p / s;
        // a mesma diagonal da versão de perto
        const y = u + v <= 1 ? a + (b - a) * u + (c - a) * v : e + (c - e) * (1 - u) + (b - e) * (1 - v);
        const dif = y - alt(i + p, j + q);
        if (dif > DESCE_LONGE || dif < -ABAIXO) return false;
      }
    }
    return true;
  };
  const dono = new Uint8Array(n * n);
  const folhas: [number, number, number][] = [];
  const usado = new Uint8Array(w * w);
  for (const s of [4, 2, 1]) {
    for (let i = 0; i + s <= n; i += s) {
      for (let j = 0; j + s <= n; j += s) {
        if (dono[i * n + j] || dono[(i + s - 1) * n + j + s - 1] || (s > 1 && !plano(i, j, s))) continue;
        for (let p = 0; p < s; p++) for (let q = 0; q < s; q++) dono[(i + p) * n + j + q] = 1;
        folhas.push([i, j, s]);
        usado[i * w + j] = usado[i * w + j + s] = usado[(i + s) * w + j] = usado[(i + s) * w + j + s] = 1;
      }
    }
  }
  for (let k = 0; k <= n; k++) usado[k] = usado[n * w + k] = usado[k * w] = usado[k * w + n] = 1;
  const volta: number[] = [];
  for (const [i, j, s] of folhas) {
    const a = i * w + j;
    const b = a + s;
    const c = a + s * w;
    const e = c + s;
    // os pontos dos vizinhos menores que caem no meio dos lados também entram
    volta.length = 0;
    if (s > 1) {
      for (let q = 0; q < s; q++) if (usado[c + q]) volta.push(c + q);
      for (let p = s; p > 0; p--) if (usado[a + p * w + s]) volta.push(a + p * w + s);
      for (let q = s; q > 0; q--) if (usado[a + q]) volta.push(a + q);
      for (let p = 0; p < s; p++) if (usado[a + p * w]) volta.push(a + p * w);
    }
    if (volta.length <= 4) {
      g.t(a, c, b);
      g.t(b, c, e);
      continue;
    }
    const meio = a + (s / 2) * w + s / 2;
    for (let k = 0; k < volta.length; k++) g.t(meio, volta[k], volta[(k + 1) % volta.length]);
  }
}

/** Distância (m) de um ponto a um retângulo (0 dentro). */
function distRet(r: { x0: number; z0: number; x1: number; z1: number }, x: number, z: number): number {
  return Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1));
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
  /** Materiais que o resto do cenário (o trecho do começo, a ilha) também usa. */
  readonly surfaceMat = layerMaterial(0);
  readonly agua: Agua;
  /** Pedaços de via (índice da via, índice da amostra) de cada bloco, pelo meio do pedaço. */
  private segs = new Map<string, number[]>();
  private groundCols = GROUND_COLORS.map((c) => new THREE.Color(c).multiplyScalar(DETAIL_GAIN));
  private nrm = { x: 0, y: 1, z: 0 };
  /** Colisor do chão da cidade inteira (campo de alturas). */
  readonly heightfield: RAPIER.Collider;
  /** Caixa que envolve o trecho do começo do jogo (teste rápido). */
  private protoBox: [number, number, number, number];
  /** Triângulos e tempo de montagem por parte (depuração). */
  readonly profile: Record<string, number> = {};
  /** Malha da pista de cada via (feita na primeira vez que um bloco precisa dela). */
  private grids = new Map<number, ViaGrid>();
  /** Quanto a pista, as placas e as calçadas tiveram de subir onde o chão furava (máximo, m). */
  /** As ruas como o trânsito as vê: cruzamentos, semáforos e linhas de ônibus. */
  readonly rede: Rede;
  private pinturas = new Map<string, Pintura[]>();
  readonly lifted = { pista: 0, placa: 0, calcada: 0 };
  /** Luz dos postes e das janelas, ligada pelo ciclo do dia, e quem joga (ver `DaCena`). */
  private propUniforms: DaCena = { uLamp: { value: 0 }, uWin: { value: 0 }, uQuem: { value: new THREE.Vector4(0, -1000, 0, 1) } };
  readonly propMat = materialDasCasas(this.propUniforms);
  readonly nearMat = materialDasCasas(this.propUniforms, true);
  readonly leafMat = materialDasFolhas(this.propUniforms);
  readonly signMat: THREE.MeshLambertMaterial;
  private wireMat = (() => {
    const m = new THREE.LineBasicMaterial({ color: '#26282b', transparent: true, depthWrite: false });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vDi;').replace('#include <project_vertex>', '#include <project_vertex>\nvDi = length(mvPosition.xyz);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vDi;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= mix(0.85, 0.0, smoothstep(12.0, 75.0, vDi));');
    };
    return m;
  })();
  private propCols: THREE.Color[];
  readonly sombras: Sombras;
  /** Bloco sendo montado aos poucos. */
  private obra: { key: string; it: Generator<void, Block> } | null = null;
  /** Muda quando entra ou sai um bloco. */
  versao = 0;

  constructor(
    data: CityData,
    private scene: THREE.Scene,
    private physics: Physics,
    readonly opts: CityOptions,
    ceu: CoresDoCeu,
  ) {
    this.data = data;
    this.signMat = materialDasPlacas(this.propUniforms, !!opts.placasLeves);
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
    this.rede = new Rede(data);
    for (const p of pinturaDoTransito(this.rede)) {
      const v = data.vias[p.vi];
      data.viaPoint(v, (p.s0 + p.s1) / 2, PT);
      const k = this.blockKeyAt(PT.x, PT.z);
      if (!k) continue;
      const l = this.pinturas.get(k);
      if (l) l.push(p);
      else this.pinturas.set(k, [p]);
    }
    this.sombras = new Sombras(scene, opts.shadowRadius);
    this.heightfield = this.buildHeightfield();
    this.buildWalls();
    this.agua = new Agua(data, ceu);
    if (this.agua.mesh) scene.add(this.agua.mesh);
    this.buildBridges();
  }

  /** Blocos já montados. */
  get prontos(): Iterable<string> {
    return this.blocks.keys();
  }

  /** Desenha o mapa de luz da noite com os postes da cidade e mais estas lâmpadas (chamar uma vez, no começo). */
  iluminar(outras: Lampada[]): void {
    mapaDeLuz(this.data, [...lampadasDaCidade(this.data), ...outras]);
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

  // ---------------------------------------------------------------- blocos

  /** Monta de uma vez os blocos em volta de um ponto (na tela de carregamento). */
  prime(x: number, z: number, radius = this.opts.loadRadius): void {
    for (const w of this.data.blocksNear(x, z, radius)) this.bloco(w.bx, w.bz);
    for (const b of this.blocks.values()) {
      if (this.distBloco(b, x, z) <= this.opts.colliderRadius) this.enableCollider(b);
      for (const p of b.pedacos) {
        if (distRet(p, x, z) > this.opts.propRadius) continue;
        p.solido = true;
        this.pumpColliders(p, Infinity);
      }
    }
  }

  /** O bloco pronto agora: termina a obra dele, se já começou, ou monta inteiro. */
  private bloco(bx: number, bz: number): Block {
    const key = `${bx},${bz}`;
    const b = this.blocks.get(key);
    if (b) return b;
    const it = this.obra?.key === key ? this.obra.it : this.build(bx, bz);
    if (this.obra?.key === key) this.obra = null;
    for (;;) {
      const r = it.next();
      if (r.done) return r.value;
    }
  }

  private distBloco(b: Block, x: number, z: number): number {
    const [x0, z0] = this.data.blockOrigin(b.bx, b.bz);
    const B = this.data.blockSize;
    return distRet({ x0, z0, x1: x0 + B, z1: z0 + B }, x, z);
  }

  /** A cada quadro: monta um pouco do bloco que falta e descarrega os que ficaram longe. */
  update(x: number, z: number, y?: number): void {
    const want = this.data.blocksNear(x, z, this.opts.loadRadius + (this.opts.folga ?? 80));
    const near = new Map(want.map((w) => [`${w.bx},${w.bz}`, w.d]));
    if (this.obra && !near.has(this.obra.key)) this.obra = null;
    const t0 = performance.now();
    const budget = this.opts.buildBudget ?? 5;
    for (const w of want) {
      if (performance.now() - t0 > budget) break;
      if (!this.obra) {
        if (w.d > this.opts.loadRadius) break;
        const key = `${w.bx},${w.bz}`;
        if (this.blocks.has(key)) continue;
        this.obra = { key, it: this.build(w.bx, w.bz) };
      }
      while (this.obra) {
        const t1 = performance.now();
        const r = this.obra.it.next();
        if (r.done) this.obra = null;
        const t2 = performance.now();
        this.profile['passo pior ms'] = Math.max(this.profile['passo pior ms'] ?? 0, t2 - t1);
        if (t2 - t0 > budget) break;
      }
    }
    let colliderDone = false;
    for (const b of this.blocks.values()) {
      const d = near.get(b.key);
      if (d === undefined) {
        this.dispose(b);
        continue;
      }
      if (d <= this.opts.colliderRadius && !b.colliding && b.solid && !colliderDone) {
        this.enableCollider(b);
        colliderDone = true;
      } else if (d > this.opts.colliderRadius + 60 && b.colliding) {
        this.disableCollider(b);
      }
    }
    // física das casas, muros, árvores e postes: um pouco por quadro, do pedaço mais perto primeiro
    const pr = this.opts.propRadius;
    const perto: { p: PedacoVivo; d: number }[] = [];
    for (const b of this.blocks.values()) {
      if ((near.get(b.key) ?? Infinity) > pr + 40) {
        for (const p of b.pedacos) if (p.solido) this.dropColliders(p);
        continue;
      }
      for (const p of b.pedacos) {
        const d = distRet(p, x, z);
        if (d <= pr) {
          p.solido = true;
          if (p.nBox < p.coll.boxes.length || p.nCyl < p.coll.cyl.length) perto.push({ p, d });
        } else if (d > pr + 40 && p.solido) this.dropColliders(p);
      }
    }
    if (perto.length) {
      perto.sort((a, b) => a.d - b.d);
      let resta = COLLIDERS_PER_FRAME;
      for (const { p } of perto) if (resta > 0) resta = this.pumpColliders(p, resta);
    }
    this.updateDetail(x, z, y);
    this.sombras.update(() => this.pedacos(), x, z, this.versao);
  }

  private *pedacos(): Generator<PedacoVivo> {
    for (const b of this.blocks.values()) yield* b.pedacos;
  }

  /** 1 = normal; menos que isso, os detalhes aparecem só de mais perto (celular com a tela cheia demais). */
  aperto = 1;
  /** Liga os detalhes (janelas, portas, muros, postes) e os fios só perto de quem olha; de cima, menos. */
  private updateDetail(x: number, z: number, y?: number): void {
    const dr = (this.opts.detailRadius ?? Infinity) * this.aperto;
    const wr = (this.opts.wireRadius ?? Infinity) * this.aperto;
    const up = y === undefined ? 0 : Math.max(0, y - this.data.heightAt(x, z) - 12);
    for (const b of this.blocks.values()) {
      for (const t of b.pedacos) if (t.mesh) t.mesh.visible = Math.hypot(distRet(t, x, z), up) <= dr;
      const d = Math.hypot(this.distBloco(b, x, z), up);
      if (b.wires) b.wires.visible = d <= wr;
      if (b.placas) b.placas.visible = d <= (this.opts.signRadius ?? Infinity);
      // de longe, as ruas perdem a lateral do meio-fio (menos de um ponto da tela)
      if (b.surface) deLonge(b.surface, d > LONGE);
      deLonge(b.terrain, d > LONGE);
      b.terrain.matrix.elements[13] = d > LONGE ? -DESCE_LONGE : 0;
      if (b.props) deLonge(b.props, d > 2 * LONGE);
    }
  }

  /** Chão desenhado por fora dos blocos (o trecho do começo). */
  readonly maisPisos: THREE.BufferGeometry[] = [];
  private pisos = new WeakMap<THREE.BufferGeometry, Piso>();
  private alturaEm(g: THREE.BufferGeometry, x: number, z: number, teto: number): number {
    const c = g.boundingBox;
    if (c && (x < c.min.x || x > c.max.x || z < c.min.z || z > c.max.z)) return -Infinity;
    let p = this.pisos.get(g);
    if (!p) this.pisos.set(g, (p = new Piso(g)));
    return p.altura(x, z, teto);
  }
  /** Altura da rua, calçada ou cruzamento desenhado em (x, z), sem passar de `teto` (-Infinity = só o relevo ali). */
  pisoDesenhado(x: number, z: number, teto = Infinity): number {
    let y = -Infinity;
    for (const g of this.maisPisos) y = Math.max(y, this.alturaEm(g, x, z, teto));
    const { ox, oz, blockSize: B } = this.data;
    const [bx, bz] = [Math.floor((x + ox) / B), Math.floor((z + oz) / B)];
    // (o pedaço de rua é do bloco do meio dele, e pode passar da divisa)
    const [fx, fz] = [x + ox - bx * B, z + oz - bz * B];
    for (let i = fz < 20 ? -1 : 0; i <= (fz > B - 20 ? 1 : 0); i++) {
      for (let j = fx < 20 ? -1 : 0; j <= (fx > B - 20 ? 1 : 0); j++) {
        const s = this.blocks.get(`${bx + j},${bz + i}`)?.surface;
        if (s) y = Math.max(y, this.alturaEm(s.geometry, x, z, teto));
      }
    }
    return y;
  }

  /** Garante agora o chão e a física embaixo de um ponto (pouso do voo). */
  solidify(x: number, z: number): void {
    const key = this.blockKeyAt(x, z);
    if (!key) return;
    const [bx, bz] = key.split(',').map(Number);
    const b = this.bloco(bx, bz);
    this.enableCollider(b);
    for (const p of b.pedacos) {
      if (distRet(p, x, z) > 12) continue;
      p.solido = true;
      this.pumpColliders(p, 400);
    }
  }

  private enableCollider(b: Block): void {
    if (b.colliding) return;
    b.colliding = true;
    const t0 = performance.now();
    const R = this.physics.R;
    if (b.solid) b.collider = this.physics.world.createCollider(R.ColliderDesc.trimesh(b.solid.v, b.solid.i).setFriction(0.8));
    this.noteCollTime(performance.now() - t0);
  }

  /** Cria até `budget` colisores de casas, muros, árvores e postes do pedaço; devolve quanto sobrou. */
  private pumpColliders(p: PedacoVivo, budget: number): number {
    const { boxes, cyl } = p.coll;
    if (p.nBox >= boxes.length && p.nCyl >= cyl.length) return budget;
    const t0 = performance.now();
    const R = this.physics.R;
    const world = this.physics.world;
    while (budget > 0 && p.nBox < boxes.length) {
      const i = p.nBox;
      const h = -boxes[i + 6] / 2;
      const desc = R.ColliderDesc.cuboid(boxes[i + 3], boxes[i + 4], boxes[i + 5])
        .setTranslation(boxes[i], boxes[i + 1], boxes[i + 2])
        .setRotation({ x: 0, y: Math.sin(h), z: 0, w: Math.cos(h) });
      if (boxes[i + 3] <= MEIO_FINO && boxes[i + 5] <= MEIO_FINO) desc.setCollisionGroups(GRUPO_FINO);
      p.bodies.push(world.createCollider(desc));
      p.nBox += 7;
      budget--;
    }
    while (budget > 0 && p.nCyl < cyl.length) {
      const i = p.nCyl;
      p.bodies.push(this.physics.addStaticCylinder(cyl[i + 3], 2 * cyl[i + 4], [cyl[i], cyl[i + 1], cyl[i + 2]]));
      p.nCyl += 5;
      budget--;
    }
    this.noteCollTime(performance.now() - t0);
    return budget;
  }

  private noteCollTime(ms: number): void {
    this.profile['colisão ms'] = (this.profile['colisão ms'] ?? 0) + ms;
    this.profile['colisão pior ms'] = Math.max(this.profile['colisão pior ms'] ?? 0, ms);
  }

  private dropColliders(p: PedacoVivo): void {
    for (const c of p.bodies) this.physics.world.removeCollider(c, false);
    p.bodies.length = 0;
    p.nBox = 0;
    p.nCyl = 0;
    p.solido = false;
  }

  private disableCollider(b: Block): void {
    if (b.collider) this.physics.world.removeCollider(b.collider, false);
    b.collider = null;
    b.colliding = false;
  }

  private dispose(b: Block): void {
    for (const m of [b.terrain, b.surface, b.props, b.leaves, b.wires, b.placas, ...b.pedacos.map((t) => t.mesh)]) {
      if (!m) continue;
      this.scene.remove(m);
      m.geometry.dispose();
    }
    this.disableCollider(b);
    for (const p of b.pedacos) this.dropColliders(p);
    this.blocks.delete(b.key);
    this.versao++;
  }

  /** O ponto está embaixo da copa de uma árvore? */
  naSombra(x: number, z: number): boolean {
    for (const b of this.blocks.values()) {
      for (const p of b.pedacos) {
        if (x < p.x0 - 6 || x > p.x1 + 6 || z < p.z0 - 6 || z > p.z1 + 6) continue;
        for (const c of p.sombra.copas) if ((c.x - x) ** 2 + (c.z - z) ** 2 < c.rx * c.rx) return true;
      }
    }
    return false;
  }

  /** Acende os postes e as janelas das casas da cidade (0 = apagado, 1 = aceso). */
  setNight(lamps: number, windows: number): void {
    this.propUniforms.uLamp.value = lamps;
    LUZ.lamp.value = lamps;
    this.propUniforms.uWin.value = windows;
  }

  /** Onde está quem joga e quantos metros em volta precisam aparecer: o que tapa some. */
  mostra(p: THREE.Vector3, raio: number): void {
    this.propUniforms.uQuem.value.set(p.x, p.y, p.z, raio);
  }

  /** Números para a tela de depuração. */
  stats(): { blocks: number; colliders: number; tris: number; bodies: number } {
    let colliders = 0;
    let tris = 0;
    let bodies = 0;
    for (const b of this.blocks.values()) {
      if (b.colliding) colliders++;
      for (const p of b.pedacos) bodies += p.bodies.length;
      tris += b.tris;
    }
    return { blocks: this.blocks.size, colliders, tris, bodies };
  }

  /** Monta um bloco em passos curtos (cada `yield` é uma pausa); as malhas só entram na cena no fim. */
  private *build(bx: number, bz: number): Generator<void, Block> {
    const key = `${bx},${bz}`;
    const d = this.data;
    const terra = this.terrainGeometry(bx, bz);
    yield;
    const g = new Geo();
    const solid = new Solid();
    const [x0, z0] = d.blockOrigin(bx, bz);
    const B = d.blockSize;
    const rect: [number, number, number, number] = [x0, z0, x0 + B, z0 + B];
    const prof = this.profile;
    let iPrev = 0;
    const mark = (name: string) => {
      prof[name + ' tri'] = (prof[name + ' tri'] ?? 0) + (g.i.length - iPrev) / 3;
      iPrev = g.i.length;
    };
    yield* this.ribbons(g, key);
    mark('pistas');
    const bd = d.blocks.get(key);
    let n = 0;
    if (bd) {
      for (const p of bd.plates) {
        this.polygon(g, p.rings, LIFT_PLATE, pisoLayer(p.piso), rect, null, null, true);
        if (++n % 4 === 0) yield;
      }
      mark('cruzamentos');
      yield;
      for (const c of bd.sidewalks) {
        this.polygon(g, c.rings, c.height, SIDEWALK_LAYER[c.material] ?? 'calcada', rect, solid, c.height);
        if (++n % 3 === 0) yield;
      }
      for (const q of bd.rampas) this.rampa(g, q, solid);
      mark('calçadas');
    }
    const inRect = (x: number, z: number) => x >= rect[0] && x < rect[2] && z >= rect[1] && z < rect[3];
    // ilhas das rotatórias: a do meio de grama, as gotas de concreto
    for (const il of d.islands) {
      if (!inRect(il.cx, il.cz)) continue;
      this.polygon(g, il.rings, il.height, il.central ? 'grama' : 'calcada', rect, solid, il.height);
    }
    mark('ilhas');
    this.markings(g, key);
    this.pintaTransito(g, key);
    for (const r of d.roundabouts) if (inRect(r.x, r.z)) this.ringMarks(g, r);
    mark('pintura');
    yield;
    const geo = g.geometry();
    yield;
    // casas, árvores, muros, postes e fios
    const r = bd?.props && d.propTable ? yield* montaBloco(bd.props, d.propTable, this.propCols, x0, z0, B, d.y0, (x, z) => d.heightAt(x, z), (x, z) => d.livreParaDegrau(x, z), key, (x, z) => noiteEm(d, x, z), (onde) => {
      const dentro = (x: number, z: number) => x >= x0 && x < x0 + B && z >= z0 && z < z0 + B;
      const chao = (x: number, z: number) => d.heightAt(x, z);
      semaforosDoBloco(this.rede, dentro, chao, onde);
      pontosDoBloco(this.rede, dentro, chao, onde);
      marcosDoBloco(d, key, dentro, onde);
      postosDoBloco(d, key, onde);
      oficinasDoBloco(d, key, onde);
      lojasDoBloco(d, key, onde);
    }) : null;

    let tris = 0;
    const malha = <T extends THREE.BufferGeometry | null>(q: T, mat: THREE.Material, nome: string, sombra = true): THREE.Mesh | null => {
      if (!q) return null;
      const m = new THREE.Mesh(q, mat);
      m.receiveShadow = sombra;
      m.matrixAutoUpdate = false;
      m.name = `${nome} ${key}`;
      this.scene.add(m);
      const [longe, tudo] = [q.userData.longe as number | undefined, q.index!.count];
      tris += tudo / 3;
      // (o chão tem duas malhas, a de longe e a de perto; nas outras, a de perto é a de longe e mais um pouco)
      if (!nome.startsWith('detalhes')) porQuartos(m, x0 + B / 2, z0 + B / 2, nome === 'chao' ? [[0, longe!], [longe!, tudo]] : longe! < tudo ? [[0, longe!], [0, tudo]] : [[0, tudo]]);
      return m;
    };
    const terrain = malha(terra, this.terrainMat, 'chao')!;
    const surface = malha(geo, this.surfaceMat, 'ruas');
    const antes = tris;
    const props = malha(r?.mesh ?? null, this.propMat, 'casas');
    const leaves = malha(r?.leaves ?? null, this.leafMat, 'folhas', false);
    const placas = malha(r?.placas ?? null, this.signMat, 'placas', false);
    const pedacos: PedacoVivo[] = (r?.pedacos ?? []).map(({ geo: q, ...resto }, i) => {
      const mesh = malha(q, this.nearMat, `detalhes ${i}`);
      if (mesh) mesh.visible = false;
      return { ...resto, mesh, bodies: [], nBox: 0, nCyl: 0, solido: false };
    });
    let wires: THREE.LineSegments | null = null;
    if (r?.wires) {
      wires = new THREE.LineSegments(r.wires, this.wireMat);
      wires.matrixAutoUpdate = false;
      wires.name = `fios ${key}`;
      this.scene.add(wires);
    }
    prof['casas tri'] = (prof['casas tri'] ?? 0) + tris - antes;
    const block: Block = {
      key,
      bx,
      bz,
      terrain,
      surface,
      solid: solid.i.length ? { v: new Float32Array(solid.v), i: new Uint32Array(solid.i) } : null,
      collider: null,
      props,
      leaves,
      wires,
      placas,
      pedacos,
      colliding: false,
      tris,
    };
    this.blocks.set(key, block);
    this.versao++;
    return block;
  }

  /** De dentro de uma casa ou loja: só desenha os blocos que aparecem pelas portas e janelas. */
  recorta(r: Recorte | null): void {
    const B = this.data.blockSize;
    const poe = (o: THREE.Object3D | null, ve: boolean): void => void o?.layers.set(ve ? 0 : 1);
    for (const b of this.blocks.values()) {
      const [x, z] = this.data.blockOrigin(b.bx, b.bz);
      // (telhado e copa passam um pouco da beira do bloco)
      const ve = !r || r.veCaixa(x - 6, -40, z - 6, x + B + 6, 120, z + B + 6);
      for (const o of [b.terrain, b.surface, b.props, b.leaves, b.wires, b.placas]) poe(o, ve);
      for (const p of b.pedacos) poe(p.mesh, ve && (!r || r.veCaixa(p.x0 - 3, -40, p.z0 - 3, p.x1 + 3, 60, p.z1 + 3)));
    }
  }

  // ---------------------------------------------------------------- terreno

  /**
   * Cor do chão num ponto da grade. Na divisa da praia e do mato com o resto, mistura com os
   * vizinhos (uns 10 m para cada lado): sem isso a divisa saía em dente de serra.
   */
  private corDoChao(gi: number, gj: number, type: number, col: THREE.Color): void {
    const d = this.data;
    const natural = (t: number) => t === 3 || t === 5;
    let divisa = false;
    for (let i = -2; i <= 2 && !divisa; i++) {
      for (let j = -2; j <= 2; j++) {
        const t = d.ground[THREE.MathUtils.clamp(gi + i, 0, d.nz - 1) * d.nx + THREE.MathUtils.clamp(gj + j, 0, d.nx - 1)] & 7;
        if (t !== type && (natural(t) || natural(type))) {
          divisa = true;
          break;
        }
      }
    }
    if (!divisa) {
      col.copy(this.groundCols[type]);
      return;
    }
    const peso = [1, 4, 6, 4, 1];
    let r = 0;
    let g = 0;
    let b = 0;
    for (let i = -2; i <= 2; i++) {
      for (let j = -2; j <= 2; j++) {
        const c = this.groundCols[d.ground[THREE.MathUtils.clamp(gi + i, 0, d.nz - 1) * d.nx + THREE.MathUtils.clamp(gj + j, 0, d.nx - 1)] & 7];
        const p = (peso[i + 2] * peso[j + 2]) / 256;
        r += c.r * p;
        g += c.g * p;
        b += c.b * p;
      }
    }
    col.setRGB(r, g, b);
  }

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
        const type = d.ground[k] & 7;
        this.corDoChao(gi, gj, type, col);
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
    // primeiro os triângulos de quando o bloco está longe, depois os de perto (ver `updateDetail`)
    chaoDeLonge(n, (i, j) => H[(i0 + i) * d.nx + j0 + j], g);
    const longe = g.i.length;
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
    const geo = g.geometry()!;
    geo.userData.longe = longe;
    return geo;
  }

  // ---------------------------------------------------------------- vias

  /** Partes [t0, t1] de um pedaço de via fora do trecho do começo. */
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
   * (os `cortes` da via) e fora do trecho do começo.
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
    const half = v.asfalto / 2;
    const across = Math.max(1, Math.ceil(v.asfalto / RIBBON_COL));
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

  private *ribbons(g: Geo, key: string): Generator<void, void> {
    const segs = this.segs.get(key);
    if (!segs) return;
    const d = this.data;
    const ms = new Mason(g, null, true);
    for (let q = 0; q < segs.length; q += 2) {
      if (q % 160 === 158) yield;
      const vi = segs[q];
      const v = d.vias[vi];
      const i = segs[q + 1];
      const half = v.asfalto / 2;
      if (half < 0.3) continue;
      // (beco e trilha que chegam numa rua acabam na beira da pista: o mapa já traz o corte e a emenda)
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
      const skirt = (!v.calcada || !!v.nova) && !onBridge;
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

  /** Rampa na ponta de uma calçada: do alto do meio-fio até o asfalto. */
  private rampa(g: Geo, q: Rampa, solid: Solid): void {
    const d = this.data;
    const P = (a: number, o: number, h: number): P3 => {
      const [x, z] = [q.x + q.ux * a - q.uz * o, q.z + q.uz * a + q.ux * o];
      return [x, d.heightAt(x, z) + h, z];
    };
    const m = q.meia;
    const [a, b, c, e] = [P(0, -m, 0.15), P(0, m, 0.15), P(RAMPA, m, 0.02), P(RAMPA, -m, 0.02)];
    const ms = new Mason(g, solid);
    ms.up(a, b, c, e, 'cimento', PLAIN);
    for (const [t, p, s] of [[b, c, 1], [a, e, -1]] as const) ms.face([t[0], t[1] - 0.3, t[2]], [p[0], p[1] - 0.17, p[2]], p, t, -q.uz * s, q.ux * s, 'meio_fio', PLAIN, false);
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
      const half = v.asfalto / 2;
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
  /** Linhas de parada, faixas de pedestre e vagas dos pontos de ônibus, no jeito da rua. */
  private pintaTransito(g: Geo, key: string): void {
    const d = this.data;
    const L = LAYER.tinta;
    const up = LIFT_MARK - LIFT_RIBBON + 0.004;
    for (const p of this.pinturas.get(key) ?? []) {
      const v = d.vias[p.vi];
      const vg = this.viaGrid(p.vi);
      const half = v.asfalto / 2;
      const col = p.cor === 'branco' ? WHITE : YELLOW;
      // quantos pedaços: a pista tem caimento e as faixas largas o acompanham
      const nl = Math.max(1, Math.ceil((p.o1 - p.o0) / 1.6));
      const ns = Math.max(1, Math.ceil((p.s1 - p.s0) / 1.4));
      const base = g.count;
      for (let a = 0; a <= ns; a++) {
        const s = p.s0 + ((p.s1 - p.s0) * a) / ns;
        d.viaPoint(v, s, PT);
        const [i, t] = trechoEm(v, s);
        for (let b = 0; b <= nl; b++) {
          const o = p.o0 + ((p.o1 - p.o0) * b) / nl;
          g.v(PT.x + PT.dz * o, this.gridY(vg, half, i, t, o) + up, PT.z - PT.dx * o, 0, 1, 0, col.r, col.g, col.b, o, s / 2, L);
        }
      }
      for (let a = 0; a < ns; a++) {
        for (let b = 0; b < nl; b++) {
          const q = base + a * (nl + 1) + b;
          g.t(q, q + nl + 1, q + 1);
          g.t(q + 1, q + nl + 1, q + nl + 2);
        }
      }
    }
  }

  /** Altura da pista (y do jogo) num ponto da rua: `o` metros à esquerda do eixo. */
  alturaDaRua(vi: number, s: number, o: number): number {
    const v = this.data.vias[vi];
    const [i, t] = trechoEm(v, s);
    const half = v.asfalto / 2;
    return this.gridY(this.viaGrid(vi), half, i, t, Math.max(-half, Math.min(half, o)));
  }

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
   * bloco vizinho) e guarda os triângulos para o colisor; com `skirt`, a borda desce numa rampa até abaixo do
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
    const down = CURB_DOWN;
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
      if (curb === null) {
        // cruzamento: a beira desce numa rampinha até sumir embaixo da pista que chega (sem degrau nem risco)
        const pe: number[] = [];
        for (let k = 0; k < n; k++) {
          const [a, c] = [(k + n - 1) % n, (k + 1) % n];
          let [ox, oz] = [0, 0];
          for (const [i, j] of [[a, k], [k, c]]) {
            const l = Math.hypot(xs[j] - xs[i], zs[j] - zs[i]) || 1;
            ox += ((zs[j] - zs[i]) / l) * (outRight ? 1 : -1);
            oz -= ((xs[j] - xs[i]) / l) * (outRight ? 1 : -1);
          }
          const l = Math.hypot(ox, oz) || 1;
          const [x, z] = [xs[k] + (ox / l) * RAMPINHA, zs[k] + (oz / l) * RAMPINHA];
          d.normalAt(x, z, nrm);
          pe.push(g.v(x, Math.min(d.heightAt(x, z) - 0.01, ys[first + k]), z, nrm.x, nrm.y, nrm.z, 1, 1, 1, (x - ur) / T, (z - vr) / T, L));
        }
        for (let k = 0; k < n; k++) {
          const c = (k + 1) % n;
          if (onBorder(xs[k], zs[k], xs[c], zs[c])) continue;
          const [t0, t1] = [base + first + k, base + first + c];
          if (outRight) {
            g.tPerto(t0, t1, pe[k]);
            g.tPerto(t1, pe[c], pe[k]);
          } else {
            g.tPerto(t0, pe[k], t1);
            g.tPerto(t1, pe[k], pe[c]);
          }
        }
        first += n;
        return;
      }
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
          g.tPerto(iT0, iT1, iB0);
          g.tPerto(iT1, iB1, iB0);
        } else {
          g.tPerto(iT0, iB0, iT1);
          g.tPerto(iT1, iB0, iB1);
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
   * colisão dele. Cada ponte e cada galeria é uma malha (a tela só desenha as que aparecem); o
   * colisor é um só para a cidade inteira.
   */
  private buildBridges(): void {
    const d = this.data;
    if (!d.bridges.length && !d.culverts.length) return;
    const solid = new Solid();
    let g = new Geo();
    let ms = new Mason(g, solid);
    const entrega = (nome: string) => {
      const geo = g.geometry();
      g = new Geo();
      ms = new Mason(g, solid);
      if (!geo) return;
      const mesh = new THREE.Mesh(geo, this.surfaceMat);
      mesh.name = nome;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      this.scene.add(mesh);
    };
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
      entrega('ponte');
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
      entrega('galeria');
    }
    if (solid.i.length) {
      const R = this.physics.R;
      this.physics.world.createCollider(R.ColliderDesc.trimesh(new Float32Array(solid.v), new Uint32Array(solid.i)).setFriction(0.8));
    }
  }
}
