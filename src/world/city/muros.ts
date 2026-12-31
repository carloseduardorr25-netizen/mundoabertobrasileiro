import * as THREE from 'three';
import { PORTOES_ABERTOS } from '../../imoveis/dados';
import { RECORTE, type FacName } from './fachadas';
import { COL, Frame, LF, PB, cor, rng, xz, type HeightFn, type PropColliders, type V3 } from './malha';

/**
 * Muros, portões, grades e cercas dos lotes (ferramentas/mapa/casas.py, `levanta_muros`): cada
 * peça é uma reta com altura, cor e tipo. O muro acompanha a ladeira, o portão ganha dois pilares
 * e às vezes está aberto (dá para entrar no quintal), e a grade e a cerca são recortadas.
 */

/** Inteiros por peça no arquivo: x0, z0, x1, z1 (dm), altura (dm), cor e tipo. */
export const MURO_REC = 7;

/** Meia espessura do muro (m) e quanto ele entra no chão. */
const E = 0.08;
const FUNDO = 0.35;
/** Tamanho máximo de cada pedaço desenhado e de cada caixa da física (m). */
const PASSO = 10;
const PASSO_FISICA = 28;
/** Altura da mureta embaixo da grade (m). */
const MURETA = 0.75;
/** Um em cada quatro portões de gente fica aberto. */
const ABERTO = 0.25;

const FERRO = ['#e6e4de', '#2a2d2f', '#e6e4de', '#3c5a44', '#6d7073', '#2f4d6b'].map(cor);
const TIJOLO = [cor('#ffffff'), new THREE.Color(0.92, 0.9, 0.88), new THREE.Color(1.05, 0.97, 0.92)];

export interface MurosDoBloco {
  src: number[];
  tipos: string[];
  cols: THREE.Color[];
  ox: number;
  oz: number;
  heightAt: HeightFn;
  /** Centro das casas do bloco (x, z), para saber para que lado o portão abre. */
  casas: number[];
}

interface Destino {
  b: PB;
  lf: LF;
  coll: PropColliders;
}

const chave = (x: number, z: number) => x * 100003 + z;

/** Quantas peças chegam em cada ponta, e um muro que passa por ela (para o pilar ter a cor dele). */
export function pontasDosMuros(m: MurosDoBloco): Map<number, { n: number; muro: number }> {
  const out = new Map<number, { n: number; muro: number }>();
  const { src, tipos } = m;
  for (let k = 0; k + MURO_REC <= src.length; k += MURO_REC) {
    const portao = tipos[src[k + 6]]?.startsWith('portao');
    for (const q of [chave(src[k], src[k + 1]), chave(src[k + 2], src[k + 3])]) {
      const p = out.get(q);
      if (p) {
        p.n++;
        if (p.muro < 0 && !portao) p.muro = k;
      } else out.set(q, { n: 1, muro: portao ? -1 : k });
    }
  }
  return out;
}

/** Camada da textura e tinta de um muro. */
function acabamento(tipo: string, c: THREE.Color, seed: number): [FacName, THREE.Color] {
  if (tipo === 'tijolo') return ['tijolo', TIJOLO[seed % 3]];
  if (tipo === 'concreto') return ['concreto', c];
  return ['muro', c];
}

export function muro(m: MurosDoBloco, k: number, pontas: Map<number, { n: number; muro: number }>, d: Destino): void {
  const { src, tipos, cols, ox, oz, heightAt } = m;
  const x0 = ox + src[k] / 10;
  const z0 = oz + src[k + 1] / 10;
  const x1 = ox + src[k + 2] / 10;
  const z1 = oz + src[k + 3] / 10;
  const alt = src[k + 4] / 10;
  const c = cols[src[k + 5]] ?? COL.concreto;
  const tipo = tipos[src[k + 6]] ?? 'reboco';
  const len = Math.hypot(x1 - x0, z1 - z0);
  if (len < 0.3) return;
  const seed = (Math.imul(src[k], 73856093) ^ Math.imul(src[k + 1], 19349663)) >>> 0;
  // u atravessa o muro, v vai ao longo dele (de 0 a len, a partir da primeira ponta)
  const f = new Frame(x0, z0, Math.atan2(z1 - z0, x1 - x0) - Math.PI / 2);
  const pA = pontas.get(chave(src[k], src[k + 1]));
  const pB = pontas.get(chave(src[k + 2], src[k + 3]));
  if (tipo === 'portao' || tipo === 'portao_garagem') {
    portao(m, d, f, len, alt, c, tipo === 'portao_garagem', seed, pA?.muro ?? -1, pB?.muro ?? -1);
    return;
  }
  const { b, lf, coll } = d;
  // nos cantos o muro avança meia espessura, para a quina fechar
  const a0 = pA && pA.n > 1 ? -E : 0;
  const a1 = pB && pB.n > 1 ? len + E : len;
  const n = Math.max(1, Math.ceil(len / PASSO));
  const ys: number[] = [];
  const vs: number[] = [];
  for (let i = 0; i <= n; i++) {
    const v = a0 + ((a1 - a0) * i) / n;
    const p = f.P(0, v, 0);
    vs.push(v);
    ys.push(heightAt(p[0], p[2]));
  }
  const vazado = tipo === 'mureta_grade' || tipo === 'grade' || tipo === 'cerca';
  const hMuro = tipo === 'mureta_grade' ? MURETA : tipo === 'grade' ? 0.2 : tipo === 'cerca' ? 0 : alt;
  const [camada, tinta] = acabamento(tipo, c, seed);
  if (hMuro > 0) {
    b.mat(camada);
    b.origin(x0, ys[0], z0, f.vx, f.vz);
    for (let i = 0; i < n; i++) {
      const [va, vb, ga, gb] = [vs[i], vs[i + 1], ys[i], ys[i + 1]];
      const ta = ga + hMuro;
      const tb = gb + hMuro;
      for (const s of [1, -1]) {
        b.quad(f.P(s * E, va, ga - FUNDO), f.P(s * E, vb, gb - FUNDO), f.P(s * E, vb, tb), f.P(s * E, va, ta), tinta, 0, f.D(s, 0, 0), s > 0 ? 1 : 0.95, [ga, gb, gb, ga], [ta, tb, tb, ta]);
      }
      b.quad(f.P(E, va, ta), f.P(E, vb, tb), f.P(-E, vb, tb), f.P(-E, va, ta), tinta, 0, [0, 1, 0], 0.8);
    }
    // ponta solta: tampa
    for (const [solta, v, g, s] of [
      [!pA || pA.n < 2, a0, ys[0], -1],
      [!pB || pB.n < 2, a1, ys[n], 1],
    ] as [boolean, number, number, number][]) {
      if (solta) b.quad(f.P(E, v, g - FUNDO), f.P(-E, v, g - FUNDO), f.P(-E, v, g + hMuro), f.P(E, v, g + hMuro), tinta, 0, f.D(0, s, 0), 0.9, [g, g, g, g], [g + hMuro, g + hMuro, g + hMuro, g + hMuro]);
    }
  }
  if (vazado) {
    const [v0, v1] = tipo === 'cerca' ? RECORTE.cerca : RECORTE.grade;
    const ferro = tipo === 'cerca' ? COL.branco : FERRO[seed % FERRO.length];
    const nr: V3 = [f.ux * 0.5, 0.7, f.uz * 0.5];
    for (let i = 0; i < n; i++) {
      const u0 = vs[i] / RECORTE.passo;
      const u1 = vs[i + 1] / RECORTE.passo;
      const s = Math.floor(u0);
      const y0 = hMuro > 0 ? hMuro - 0.02 : -0.05;
      lf.plano(
        [f.P(0, vs[i], ys[i] + y0), f.P(0, vs[i + 1], ys[i + 1] + y0), f.P(0, vs[i + 1], ys[i + 1] + alt), f.P(0, vs[i], ys[i] + alt)],
        [u0 - s, v0, u1 - s, v0, u1 - s, v1, u0 - s, v1],
        nr,
        ferro,
      );
    }
  }
  // colisão: caixas compridas, da parte mais baixa à mais alta de cada trecho
  const nc = Math.max(1, Math.ceil(len / PASSO_FISICA));
  for (let i = 0; i < nc; i++) {
    const va = (len * i) / nc;
    const vb = (len * (i + 1)) / nc;
    let lo = Infinity;
    let hi = -Infinity;
    for (const v of [va, (va + vb) / 2, vb]) {
      const p = f.P(0, v, 0);
      const g = heightAt(p[0], p[2]);
      lo = Math.min(lo, g);
      hi = Math.max(hi, g);
    }
    const p = f.P(0, (va + vb) / 2, 0);
    caixa(coll, p[0], p[2], lo - FUNDO, hi + alt, E, (vb - va) / 2, f);
  }
}

function caixa(coll: PropColliders, x: number, z: number, y0: number, y1: number, hu: number, hv: number, f: Frame): void {
  coll.boxes.push(x, (y0 + y1) / 2, z, hu, (y1 - y0) / 2, hv, Math.atan2(f.uz, f.ux));
}

/** Portão de chapa ou de enrolar entre dois pilares; o de gente às vezes está aberto para dentro. */
function portao(m: MurosDoBloco, d: Destino, f: Frame, len: number, alt: number, c: THREE.Color, garagem: boolean, seed: number, muroA: number, muroB: number): void {
  const { b, coll } = d;
  const { heightAt, cols, src, tipos } = m;
  const rnd = rng(seed);
  const gA = heightAt(...xz(f.P(0, 0, 0)));
  const gB = heightAt(...xz(f.P(0, len, 0)));
  const R = 0.13;
  // pilares na cor do muro ao lado
  for (const [v, g, km] of [
    [0, gA, muroA],
    [len, gB, muroB],
  ] as [number, number, number][]) {
    const tm = km >= 0 ? tipos[src[km + 6]] : 'reboco';
    const [camada, tinta] = acabamento(tm === 'tijolo' || tm === 'concreto' ? tm : 'reboco', km >= 0 ? (cols[src[km + 5]] ?? COL.concreto) : COL.concreto, seed);
    b.mat(camada);
    const p = f.P(0, v, 0);
    b.origin(p[0], g, p[2], f.vx, f.vz);
    b.wall = [g, g + alt + 0.12];
    f.box(b, -R, R, v - R, v + R, g - FUNDO, g + alt + 0.12, tinta, tinta);
    b.wall = null;
    caixa(coll, p[0], p[2], g - FUNDO, g + alt, R, R, f);
  }
  const larg = len - 2 * R;
  if (larg < 0.4) return;
  const tinta = c.clone().lerp(COL.branco, 0.1);
  const enrolar = garagem && rnd() < 0.4;
  b.mat(enrolar ? 'enrolar' : 'portao');
  const col = enrolar ? COL.branco : tinta;
  const y0 = Math.max(gA, gB) + 0.04;
  const y1 = Math.min(gA, gB) + alt;
  const naPorta = f.P(0, len / 2, 0);
  const aberto = !garagem && (rnd() < ABERTO || PORTOES_ABERTOS.some(([x, z]) => Math.hypot(x - naPorta[0], z - naPorta[2]) < 0.8));
  if (!aberto) {
    for (const s of [1, -1]) b.quad(f.P(s * 0.025, R, y0), f.P(s * 0.025, len - R, y0), f.P(s * 0.025, len - R, y1), f.P(s * 0.025, R, y1), col, 0, f.D(s, 0, 0), s > 0 ? 1 : 0.92);
    const p = f.P(0, len / 2, 0);
    caixa(coll, p[0], p[2], Math.min(gA, gB) - 0.1, y1, 0.04, larg / 2, f);
    return;
  }
  // aberto: gira na dobradiça para o lado da casa mais perto
  const meio = f.P(0, len / 2, 0);
  let lado = 1;
  let perto = Infinity;
  for (let i = 0; i < m.casas.length; i += 2) {
    const dx = m.casas[i] - meio[0];
    const dz = m.casas[i + 1] - meio[2];
    const q = dx * dx + dz * dz;
    if (q < perto) {
      perto = q;
      lado = dx * f.ux + dz * f.uz >= 0 ? 1 : -1;
    }
  }
  const giro = 1.15 + rnd() * 0.5;
  const du = Math.sin(giro) * larg * lado;
  const dv = Math.cos(giro) * larg;
  const n = f.D(dv, -du, 0);
  for (const s of [1, -1]) {
    b.quad(f.P(0, R, y0), f.P(du, R + dv, y0), f.P(du, R + dv, y1), f.P(0, R, y1), col, 0, [n[0] * s, 0, n[2] * s], s > 0 ? 1 : 0.92);
  }
}

