import * as THREE from 'three';
import { pedra } from '../natureza/pedra';
import { ESPECIES, arvore, type Copa } from './arvores';
import { facTexture, folhaTexture, type FacName } from './fachadas';
import { comLuz, corDaLuz, LUZ, type Lampada } from './luz';
import { noiteEm, sorte, type Noite } from './noite';
import type { CityData } from './CityData';
import { EIXO_ESCALA, COL, Frame, LE_COR, cor, LF, PB, UV_ESCALA, UV_FOLHA, rng, xz, type HeightFn, type LivreFn, type PropColliders, type V3 } from './malha';
import { MURO_REC, muro, pontasDosMuros, type MurosDoBloco } from './muros';
import { LARGA, LT, fachadasDoBloco, grande, placasEmPe, poeBandeira, poePintura, poePlaca, murosAbertos, type NaFachada } from './placas';
import { marcoDaCasa } from '../marcos/dados';
import type { Onde } from '../marcos/pecas';
import { MURETA, alpendre, escada, sacada, varanda, type Obra } from './varandas';

/**
 * Casas, árvores, postes, fios e muros de um bloco da cidade (entrega 2).
 *
 * Tudo vem pronto do gerador (ferramentas/mapa/casas.py): cada casa é um retângulo virado para a
 * rua, com o piso na altura da calçada e a base descendo até o chão mais baixo embaixo dela (o
 * platô com muro de arrimo). Aqui só se monta a geometria: as paredes com a cor de cada andar, o
 * telhado do tipo certo, a porta, as janelas e o portão na fachada. As paredes, os telhados e os
 * troncos do bloco inteiro viram uma malha só; o que é miúdo (janelas, portas, degraus, muros e
 * postes) vai em quatro pedaços que só aparecem de perto; folhas e grades são recortadas.
 */

export type { PropColliders } from './malha';

export interface PropTable {
  telhados: string[];
  fachadas: string[];
  especies: string[];
  postes: string[];
  fios: string[];
  muros: string[];
  cores: string[];
}

export interface PropSource {
  casas?: number[];
  arvores?: number[];
  /** Pedras da mata: x e z em dm e o raio em cm (ver natureza/mata.ts). */
  pedras?: number[];
  postes?: number[];
  fios?: number[];
  muros?: number[];
}

/** O que faz sombra num pedaço do bloco: caixas (x, y de baixo, y de cima, z, meia u, meia v, ângulo) e copas. */
export interface Sombra {
  caixas: number[];
  copas: Copa[];
}

/** Pedaço de 1/4 de bloco: os detalhes miúdos, a física e as sombras, ligados só perto do jogador. */
export interface Pedaco {
  geo: THREE.BufferGeometry | null;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  coll: PropColliders;
  sombra: Sombra;
}

export interface BlockProps {
  mesh: THREE.BufferGeometry | null;
  pedacos: Pedaco[];
  wires: THREE.BufferGeometry | null;
  leaves: THREE.BufferGeometry | null;
  /** Letreiros, toldos e placas em pé. */
  placas: THREE.BufferGeometry | null;
  /** Quantas casas, árvores, postes e muros (depuração). */
  counts: { casas: number; arvores: number; postes: number; muros: number };
}

/** Campos de uma casa no arquivo (ver casas.py). */
const REC = 18;
// telhados
const T_LAJE = 0;
const T_DUAS = 1;
const T_DUAS_LADO = 2;
const T_QUATRO = 3;
const T_MEIA = 4;
const T_PLATIBANDA = 5;
const T_ARCO = 6;
const T_PALHA = 7;
const T_TORRE = 8;
const T_COBERTURA = 9;
// fachadas
const F_CASA = 0;
const F_GARAGEM = 1;
const F_COMERCIO = 2;
const F_PORTAO = 3;
const F_GALPAO = 4;
const F_PREDIO = 5;
const F_CEGA = 6;
const F_VITRINE = 7;
const F_IGREJA = 8;
const F_POSTO = 9;
// bits
const B_CAIXA = 1;
const B_LOJA = 2;
const B_PEDRA = 4;
const B_LADOS = 8;
const B_EMPENA = 16;
/** Lado da porta (o gerador confere a saída da casa por aqui). */
const B_PORTA_DIREITA = 32;
/** A fachada só tem a porta (a casa da escada, na praça). */
const B_SEM_JANELA = 64;

/** Afasta da parede o que é pintado nela (porta, janela), para não piscar. */
const EPS = 0.07;
const PARAPEITO = 0.8;
/** Degrau de porta: altura, pisada e folga abaixo da qual não precisa de degrau (m). */
const ESPELHO = 0.2;
const PISADA = 0.3;
/** Pisada mais curta, quando a rua passa perto da porta (m). */
const PISADA_MIN = 0.2;
const SEM_DEGRAU = 0.14;

/** Altura dos fios de cada tipo (m sobre o chão), quantos e quanto descem no meio do vão. */
const FIOS: Record<string, { h: number; n: number; sag: number; bagunca: number }> = {
  normal: { h: 8.3, n: 3, sag: 0.55, bagunca: 0.1 },
  embolado: { h: 8.1, n: 6, sag: 0.9, bagunca: 0.55 },
  organizada: { h: 8.4, n: 3, sag: 0.4, bagunca: 0 },
  nova: { h: 8.4, n: 3, sag: 0.35, bagunca: 0 },
  rural: { h: 7.4, n: 2, sag: 0.7, bagunca: 0.05 },
  alta: { h: 10.4, n: 3, sag: 0.8, bagunca: 0 },
};

/** Lâmpada de cada tipo de poste: a que distância do poste ela fica, altura e alcance da luz (m). */
export const LAMPADA: Record<string, { d: number; h: number; r: number }> = {
  concreto: { d: 1.95, h: 7.4, r: 21 },
  concreto_trafo: { d: 1.95, h: 7.4, r: 21 },
  madeira: { d: 1.35, h: 6.6, r: 18 },
  ornamental: { d: 0.7, h: 4.8, r: 15 },
  refletor: { d: 0.8, h: 10.3, r: 30 },
};

// ------------------------------------------------------------------ casas

/** Prisma de 6 lados (caixa d'água) em pé no ponto. */
function prisma6(b: PB, x: number, y: number, z: number, r: number, h: number, side: THREE.Color, top: THREE.Color): void {
  const pts: [number, number][] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    pts.push([x + Math.cos(a) * r, z + Math.sin(a) * r]);
  }
  for (let i = 0; i < 6; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[(i + 1) % 6];
    b.quad([ax, y, az], [bx, y, bz], [bx, y + h, bz], [ax, y + h, az], side, 0, [(ax + bx) / 2 - x, 0, (az + bz) / 2 - z]);
  }
  for (let i = 1; i < 5; i++) {
    b.tri([pts[0][0], y + h, pts[0][1]], [pts[i][0], y + h, pts[i][1]], [pts[i + 1][0], y + h, pts[i + 1][1]], top, 0, [0, 1, 0]);
  }
}

/** Antena parabólica virada para o céu, num mastro curto (toda casa de telha tinha uma em 2004). */
function parabolica(b: PB, x: number, y: number, z: number, ang: number): void {
  const R = 0.85;
  const f = new Frame(x, z, ang);
  f.box(b, -0.04, 0.04, -0.04, 0.04, y - 0.3, y + 0.75, COL.trafo, COL.trafo);
  const cy = y + 0.85;
  const fundo = f.P(-0.15, 0, cy - 0.18);
  const p = (i: number): V3 => {
    const a = (i / 8) * Math.PI * 2;
    // disco olhando para cima e para a frente (o satélite fica a oeste, alto no céu)
    return f.P(Math.cos(a) * R * 0.76, Math.sin(a) * R, cy - Math.cos(a) * R * 0.64);
  };
  for (let i = 0; i < 8; i++) {
    b.tri(fundo, p(i), p(i + 1), COL.antena, 0, f.D(0.64, 0, 0.76), 1.05);
    b.tri(fundo, p(i), p(i + 1), COL.antena, 0, f.D(-0.64, 0, -0.76), 0.75);
  }
}

interface Alvo {
  /** Malha do bloco (paredes e telhados) e do pedaço (detalhes de perto). */
  b: PB;
  d: PB;
  coll: PropColliders;
  sombra: Sombra;
  /** Grades recortadas e placas do bloco. */
  lf: LF;
  lt: LT;
}

/** Esta casa tem lâmpada em cima da porta? */
const temLuzNaPorta = (r: number[], k: number, n: Noite) => (r[k + 14] === F_CASA || r[k + 14] === F_GARAGEM) && sorte(r[k] + 7, r[k + 1]) < n.porta;

/** Lampadinhas de festa das barracas de palha. */
const FESTA = ['#f2442e', '#ffc83c', '#4fd05a', '#4f8dff'].map(cor);

/** As lâmpadas das casas para o mapa de luz: a da porta e as das barracas da praia. */
export function casasComLuz(data: CityData): Lampada[] {
  const out: Lampada[] = [];
  for (const [key, b] of data.blocks) {
    const r = b.props?.casas;
    if (!r) continue;
    const [bx, bz] = key.split(',').map(Number);
    const [ox, oz] = data.blockOrigin(bx, bz);
    for (let k = 0; k + REC <= r.length; k += REC) {
      if (!r[k + 3]) continue;
      const [x, z] = [ox + r[k] / 10, oz + r[k + 1] / 10];
      const n = noiteEm(data, x, z);
      const a = r[k + 2] / 1000;
      const y = r[k + 5] / 100 - data.y0 + 2.4;
      if (r[k + 8] === T_PALHA) {
        for (const s of [-1, 1]) out.push({ x: x + Math.cos(a) * s * (r[k + 4] / 20 + 0.8), z: z + Math.sin(a) * s * (r[k + 4] / 20 + 0.8), y, r: 11, k: 0.75, cor: [1, 0.72, 0.4] });
      } else if (temLuzNaPorta(r, k, n)) {
        const d = r[k + 4] / 20 + 0.9;
        out.push({ x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, y, r: 6.5, k: 0.42, cor: n.branca > 0.3 ? [0.9, 0.97, 0.92] : [1, 0.76, 0.42] });
      }
    }
  }
  return out;
}

function casa(alvo: Alvo, r: number[], k: number, ox: number, oz: number, y0: number, cols: THREE.Color[], heightAt: HeightFn, livre: LivreFn, tem: NaFachada | undefined, nt: Noite): void {
  const { b, d: bd, coll, sombra, lf, lt } = alvo;
  const x = ox + r[k] / 10;
  const z = oz + r[k + 1] / 10;
  const ang = r[k + 2] / 1000;
  const w = r[k + 3] / 10;
  const d = r[k + 4] / 10;
  const piso = r[k + 5] / 100 - y0;
  const base = r[k + 6] / 100 - y0;
  const alt = r[k + 7] / 100;
  const roof = r[k + 8];
  const rh = r[k + 9] / 100;
  const c1 = cols[r[k + 10]] ?? COL.concreto;
  const c2 = cols[r[k + 11]] ?? c1;
  const cr = cols[r[k + 12]] ?? COL.concreto;
  const cd = cols[r[k + 13]] ?? COL.madeira;
  // (a casa onde o serviço funciona ganha porta de loja)
  const fach = tem?.vira ? F_COMERCIO : r[k + 14];
  const floors = Math.max(1, r[k + 15]);
  const bits = r[k + 16];
  const rnd = rng(r[k + 17] * 7919 + r[k] * 13 + r[k + 1]);
  const f = new Frame(x, z, ang);
  const P = (u: number, v: number, y: number) => f.P(u, v, y);
  const hu = d / 2;
  const hv = w / 2;
  const top = piso + alt;
  const parapet = roof === T_PLATIBANDA ? PARAPEITO : 0;
  const hA = (alt - parapet) / floors;
  const plinth = bits & B_PEDRA ? COL.pedra : c1.clone().multiplyScalar(0.72);

  if (roof === T_COBERTURA) {
    // posto/terminal: cobertura sobre quatro pilares (e as bombas embaixo)
    const pu = Math.max(0.6, hu - 1.2);
    const pv = Math.max(0.6, hv - 1.2);
    b.mat('liso');
    for (const su of [-1, 1]) {
      for (const sv of [-1, 1]) {
        f.box(b, su * pu - 0.2, su * pu + 0.2, sv * pv - 0.2, sv * pv + 0.2, base, top - 0.5, c1, c1);
        const [cx, , cz] = P(su * pu, sv * pv, 0);
        coll.cyl.push(cx, (base + top) / 2, cz, 0.3, (top - base) / 2);
      }
    }
    f.box(b, -hu, hu, -hv, hv, top - 0.6, top, cd, c1);
    b.quad(P(hu, -hv, top - 0.6), P(hu, hv, top - 0.6), P(-hu, hv, top - 0.6), P(-hu, -hv, top - 0.6), c1, 1, [0, -1, 0], 0.9);
    if (fach === F_POSTO && w > 6 && d < 20) {
      // (o terminal de ônibus também é uma cobertura, mas não tem bomba)
      for (const sv of [-0.25, 0.25]) {
        const v = sv * w;
        f.box(b, -0.55, 0.55, v - 1.5, v + 1.5, piso - 0.3, piso + 0.14, COL.concreto, COL.concreto);
        for (const q of [-0.55, 0.55]) {
          f.box(b, -0.26, 0.26, v + q - 0.36, v + q + 0.36, piso + 0.14, piso + 1.0, COL.bomba, COL.bomba);
          f.box(b, -0.26, 0.26, v + q - 0.36, v + q + 0.36, piso + 1.0, piso + 1.62, c1, c1);
          f.box(b, -0.28, 0.28, v + q - 0.26, v + q + 0.26, piso + 1.12, piso + 1.42, COL.trafo, COL.trafo);
          f.box(b, -0.29, 0.29, v + q + 0.3, v + q + 0.4, piso + 0.7, piso + 0.95, COL.trafo, COL.trafo);
        }
      }
    }
    sombra.caixas.push(x, top - 0.55, top - 0.05, z, hu, hv, ang);
    if (tem?.placas.length) {
      // letreiro na testeira da cobertura, na frente e atrás
      const alto = w > 40 ? 2 : 1.15;
      poePlaca(lt, f, hu + 0.12, -hv, hv, top - 0.65, top - 0.65 + alto, tem.placas[0], { solta: true });
      poePlaca(lt, new Frame(x, z, ang + Math.PI), hu + 0.12, -hv, hv, top - 0.65, top - 0.65 + alto, tem.placas[0], { solta: true });
    }
    return;
  }

  const rt = rng(r[k + 17] * 104729 + r[k] * 7 + r[k + 1]);
  const oficial = !!tem?.placas.length && grande(tem.placas[0]) && fach === F_PREDIO && !(bits & B_LOJA);
  const gasta = Math.max(rt(), oficial ? 0.5 : 0);
  const TJ = COL.tijolo.getHex();
  const pintura: FacName = gasta < 0.3 ? 'reboco_velho' : 'reboco';
  const tomTijolo = [new THREE.Color(1, 1, 1), new THREE.Color(0.92, 0.9, 0.88), new THREE.Color(1.05, 0.97, 0.92)][Math.floor(rt() * 3)];
  const matParede = (c: THREE.Color): FacName => (c.getHex() === TJ ? 'tijolo' : pintura);
  const tintaParede = (c: THREE.Color): THREE.Color => (c.getHex() === TJ ? tomTijolo : c);
  const matTelhado: FacName = roof === T_PALHA ? 'tronco' : roof === T_LAJE || roof === T_TORRE ? 'laje' : cr.r > cr.b * 1.6 ? 'telha' : 'fibro';
  b.origin(x, piso, z, f.vx, f.vz);
  bd.origin(x, piso, z, f.vx, f.vz);

  // paredes: base (platô), térreo, andares de cima e a platibanda
  b.wall = [piso, top];
  const bands: [number, number, THREE.Color][] = [];
  if (piso - base > 0.02) bands.push([base, piso, plinth]);
  bands.push([piso, piso + hA, c1]);
  if (floors > 1) bands.push([piso + hA, piso + hA * floors, c2]);
  if (parapet) bands.push([piso + hA * floors, top, floors > 1 ? c2 : c1]);
  const sides: [number, number, number, number, V3, boolean][] = [
    [hu, hv, hu, -hv, f.D(1, 0, 0), false],
    [hu, -hv, -hu, -hv, f.D(0, -1, 0), true],
    [-hu, -hv, -hu, hv, f.D(-1, 0, 0), false],
    [-hu, hv, hu, hv, f.D(0, 1, 0), true],
  ];
  for (const [ua, va, ub, vb, out, empena] of sides) {
    for (const [ya, yb, col] of bands) {
      const c = empena && bits & B_EMPENA && ya >= piso + hA - 0.01 ? COL.tijolo : col;
      b.mat(c.getHex() === TJ ? 'tijolo' : ya < piso - 0.01 ? 'concreto' : pintura);
      b.quad(P(ua, va, ya), P(ub, vb, ya), P(ub, vb, yb), P(ua, va, yb), tintaParede(c), 0, out, empena ? 0.96 : 1);
    }
  }
  b.wall = null;

  // telhado
  const up: V3 = [0, 1, 0];
  /** Triângulo ou trapézio de parede em cima da linha do telhado (empena). */
  const oitao = (q: V3[], out: V3, k2: number) => {
    b.mat(matParede(c2));
    if (q.length === 3) b.tri(q[0], q[1], q[2], tintaParede(c2), 0, out, k2);
    else b.quad(q[0], q[1], q[2], q[3], tintaParede(c2), 0, out, k2);
    b.mat(matTelhado);
  };
  /** Até onde a casa faz sombra (abaixo do telhado, para não escurecer ele). */
  let teto = top - 0.05;
  b.mat(matTelhado);
  if (roof === T_LAJE || roof === T_TORRE) {
    b.quad(P(hu, hv, top), P(hu, -hv, top), P(-hu, -hv, top), P(-hu, hv, top), cr, 0, up);
    if (roof === T_TORRE) {
      const mu = Math.min(3, d * 0.18);
      const mv = Math.min(4, w * 0.2);
      b.mat(pintura);
      f.box(b, -mu, mu, -mv, mv, top, top + rh, c2, cr);
      b.mat(matTelhado);
      sombra.caixas.push(x, top, top + rh - 0.05, z, mu, mv, ang);
    }
  } else if (roof === T_PLATIBANDA) {
    const yr = top - parapet + 0.15;
    teto = yr - 0.04;
    b.quad(P(hu, hv, yr), P(hu, -hv, yr), P(-hu, -hv, yr), P(-hu, hv, yr), cr, 0, up);
    // a parte de dentro da platibanda
    const pc = (floors > 1 ? c2 : c1).clone().multiplyScalar(0.8);
    b.mat(pintura);
    b.soPerto(() => {
      b.quad(P(hu, -hv, yr), P(hu, hv, yr), P(hu, hv, top), P(hu, -hv, top), pc, 0, f.D(-1, 0, 0));
      b.quad(P(-hu, hv, yr), P(-hu, -hv, yr), P(-hu, -hv, top), P(-hu, hv, top), pc, 0, f.D(1, 0, 0));
      b.quad(P(-hu, -hv, yr), P(hu, -hv, yr), P(hu, -hv, top), P(-hu, -hv, top), pc, 0, f.D(0, 1, 0));
      b.quad(P(hu, hv, yr), P(-hu, hv, yr), P(-hu, hv, top), P(hu, hv, top), pc, 0, f.D(0, -1, 0));
    });
    b.mat(matTelhado);
  } else if (roof === T_DUAS || roof === T_DUAS_LADO) {
    // duas águas: cumeeira ao longo do fundo (empena na fachada) ou ao longo da rua
    const o = 0.3;
    const yE = top - 0.06;
    const yR = top + rh;
    if (roof === T_DUAS) {
      b.quad(P(hu + o, -hv - o, yE), P(-hu - o, -hv - o, yE), P(-hu - o, 0, yR), P(hu + o, 0, yR), cr, 0, f.D(0, -0.5, 1));
      b.quad(P(-hu - o, hv + o, yE), P(hu + o, hv + o, yE), P(hu + o, 0, yR), P(-hu - o, 0, yR), cr, 0, f.D(0, 0.5, 1), 0.92);
      oitao([P(hu, -hv, top), P(hu, hv, top), P(hu, 0, yR)], f.D(1, 0, 0), 1);
      oitao([P(-hu, hv, top), P(-hu, -hv, top), P(-hu, 0, yR)], f.D(-1, 0, 0), 1);
    } else {
      b.quad(P(hu + o, hv + o, yE), P(hu + o, -hv - o, yE), P(0, -hv - o, yR), P(0, hv + o, yR), cr, 0, f.D(0.5, 0, 1));
      b.quad(P(-hu - o, -hv - o, yE), P(-hu - o, hv + o, yE), P(0, hv + o, yR), P(0, -hv - o, yR), cr, 0, f.D(-0.5, 0, 1), 0.92);
      oitao([P(hu, -hv, top), P(-hu, -hv, top), P(0, -hv, yR)], f.D(0, -1, 0), 0.93);
      oitao([P(-hu, hv, top), P(hu, hv, top), P(0, hv, yR)], f.D(0, 1, 0), 0.93);
    }
  } else if (roof === T_QUATRO || roof === T_PALHA) {
    const o = roof === T_PALHA ? 0.7 : 0.4;
    const yE = top - (roof === T_PALHA ? 0.2 : 0.06);
    const yR = top + rh;
    const eu = hu + o;
    const ev = hv + o;
    if (roof === T_PALHA) {
      teto = yE - 0.05;
      const apex = P(0, 0, yR);
      b.tri(P(eu, ev, yE), P(eu, -ev, yE), apex, cr, 0, f.D(1, 0, 1));
      b.tri(P(eu, -ev, yE), P(-eu, -ev, yE), apex, cr, 0, f.D(0, -1, 1), 0.92);
      b.tri(P(-eu, -ev, yE), P(-eu, ev, yE), apex, cr, 0, f.D(-1, 0, 1), 0.88);
      b.tri(P(-eu, ev, yE), P(eu, ev, yE), apex, cr, 0, f.D(0, 1, 1), 0.92);
      // varal de lâmpadas coloridas na beira da palha, fazendo barriga entre um canto e outro
      bd.mat('liso');
      const cantos: [number, number][] = [[eu, ev], [eu, -ev], [-eu, -ev], [-eu, ev]];
      cantos.forEach(([ua, va], q) => {
        const [ub, vb] = cantos[(q + 1) % 4];
        const n = Math.max(3, Math.round(Math.hypot(ub - ua, vb - va) / 0.8));
        for (let i = 0; i < n; i++) {
          const t = (i + 0.5) / n;
          const [cu, cv, cy] = [ua + (ub - ua) * t, va + (vb - va) * t, yE - 0.1 - 0.55 * t * (1 - t)];
          f.box(bd, cu - 0.045, cu + 0.045, cv - 0.045, cv + 0.045, cy - 0.12, cy, FESTA[(i + q) % 4], FESTA[(i + q) % 4], 3);
        }
      });
    } else if (d >= w) {
      const ru = Math.max(0, hu - hv);
      b.quad(P(eu, -ev, yE), P(-eu, -ev, yE), P(-ru, 0, yR), P(ru, 0, yR), cr, 0, f.D(0, -1, 1), 0.92);
      b.quad(P(-eu, ev, yE), P(eu, ev, yE), P(ru, 0, yR), P(-ru, 0, yR), cr, 0, f.D(0, 1, 1), 0.92);
      b.tri(P(eu, ev, yE), P(eu, -ev, yE), P(ru, 0, yR), cr, 0, f.D(1, 0, 1));
      b.tri(P(-eu, -ev, yE), P(-eu, ev, yE), P(-ru, 0, yR), cr, 0, f.D(-1, 0, 1), 0.88);
    } else {
      const rv = Math.max(0, hv - hu);
      b.quad(P(eu, ev, yE), P(eu, -ev, yE), P(0, -rv, yR), P(0, rv, yR), cr, 0, f.D(1, 0, 1));
      b.quad(P(-eu, -ev, yE), P(-eu, ev, yE), P(0, rv, yR), P(0, -rv, yR), cr, 0, f.D(-1, 0, 1), 0.88);
      b.tri(P(eu, -ev, yE), P(-eu, -ev, yE), P(0, -rv, yR), cr, 0, f.D(0, -1, 1), 0.92);
      b.tri(P(-eu, ev, yE), P(eu, ev, yE), P(0, rv, yR), cr, 0, f.D(0, 1, 1), 0.92);
    }
  } else if (roof === T_MEIA) {
    // meia-água: alta na frente, cai para o fundo
    const o = 0.3;
    const yF = top + rh;
    const s = rh / d;
    oitao([P(hu, -hv, top), P(hu, hv, top), P(hu, hv, yF), P(hu, -hv, yF)], f.D(1, 0, 0), 1);
    oitao([P(hu, -hv, top), P(-hu, -hv, top), P(hu, -hv, yF)], f.D(0, -1, 0), 0.93);
    oitao([P(-hu, hv, top), P(hu, hv, top), P(hu, hv, yF)], f.D(0, 1, 0), 0.93);
    b.quad(P(hu + o, hv + o, yF + o * s), P(hu + o, -hv - o, yF + o * s), P(-hu - o, -hv - o, top - o * s), P(-hu - o, hv + o, top - o * s), cr, 0, f.D(rh, 0, d));
  } else if (roof === T_ARCO) {
    // galpão de arco: abóbada ao longo do fundo
    const N = 6;
    const vs: number[] = [];
    const ys: number[] = [];
    for (let i = 0; i <= N; i++) {
      const t = (i / N) * 2 - 1;
      vs.push(t * (hv + 0.2));
      ys.push(top - 0.05 + rh * (1 - t * t));
    }
    for (let i = 0; i < N; i++) {
      const out = f.D(0, (vs[i] + vs[i + 1]) / 2, rh);
      b.quad(P(hu + 0.3, vs[i], ys[i]), P(-hu - 0.3, vs[i], ys[i]), P(-hu - 0.3, vs[i + 1], ys[i + 1]), P(hu + 0.3, vs[i + 1], ys[i + 1]), cr, 0, out, i < N / 2 ? 0.9 : 1);
      for (const su of [1, -1]) oitao([P(su * hu, vs[i], top), P(su * hu, vs[i + 1], top), P(su * hu, vs[i + 1], ys[i + 1]), P(su * hu, vs[i], ys[i])], f.D(su, 0, 0), 1);
    }
  }
  sombra.caixas.push(x, base, teto, z, hu, hv, ang);

  // em cima do telhado: caixa d'água na laje e antena parabólica
  if (bits & B_CAIXA && (roof === T_LAJE || roof === T_TORRE)) {
    const s = rnd() < 0.5 ? -1 : 1;
    const [cx, , cz] = P(-hu + Math.min(1.3, d * 0.25), s * Math.max(0, hv - 1.0), 0);
    b.mat('liso');
    // (no prédio a laje fica em `top`: a casa de máquinas, no meio dela, é que sobe até top + rh)
    prisma6(b, cx, top, cz, 0.6, 0.95, COL.caixa, COL.caixaTopo);
  } else rnd();
  const moradia = fach === F_CASA || fach === F_GARAGEM || fach === F_PORTAO;
  if (moradia && rt() < 0.16 && w > 4 && d > 5) {
    const au = -hu * 0.35;
    const av = (rt() < 0.5 ? -1 : 1) * hv * 0.4;
    const ya =
      roof === T_DUAS ? top + rh * 0.6 : roof === T_DUAS_LADO ? top + rh * 0.65 : roof === T_QUATRO ? top + rh * 0.55 : roof === T_MEIA ? top + rh * 0.33 : roof === T_PLATIBANDA ? top - parapet + 0.15 : top;
    const [px, , pz] = P(au, av, 0);
    bd.mat('liso');
    parabolica(bd, px, ya, pz, Math.PI);
  }

  // fachada
  const fq = (va: number, vb: number, ya: number, yb: number, col: THREE.Color, glow = 0) =>
    bd.quad(P(hu + EPS, va, ya), P(hu + EPS, vb, ya), P(hu + EPS, vb, yb), P(hu + EPS, va, yb), col, glow, f.D(1, 0, 0));
  /** Brilho da janela de noite: apagada, lâmpada comum, TV ou branca. */
  const lit = () => {
    const q = rnd() / nt.janelas;
    return q >= 1 ? 0 : q < nt.tv ? 4 : q < nt.tv + nt.branca ? (nt.sempre ? 6 : 5) : 2;
  };
  const W1 = COL.branco;
  const grade = rt() < 0.65;
  /** Na altura do chão em frente à fachada: degraus até a porta, ou uma rampa para o carro. */
  const chaoEm = (v: number) => {
    const q = P(hu + 0.35, v, 0);
    return heightAt(q[0], q[2]);
  };
  let hd = hu;
  const degraus = (vc: number, larg: number) => {
    const g = hd > hu ? heightAt(...xz(P(hd + 0.35, vc, 0))) : chaoEm(vc);
    const dif = piso - g;
    if (dif < SEM_DEGRAU || dif > 4) return;
    const a = vc - larg / 2;
    const c = vc + larg / 2;
    // os degraus param antes da pista: primeiro a pisada encurta, depois sobra só a soleira
    let n = Math.max(1, Math.min(8, Math.ceil(dif / ESPELHO) - 1));
    let folga = 0;
    while (folga < n * PISADA && [a, vc, c].every((v) => livre(...xz(P(hd + folga + 0.1, v, 0))))) folga += 0.1;
    n = Math.min(n, Math.floor(folga / PISADA_MIN + 1e-6));
    if (!n) return;
    const pisada = Math.min(PISADA, folga / n);
    const h = dif / (n + 1);
    bd.mat('concreto');
    for (let i = 1; i <= n; i++) {
      const u0 = hd + (i - 1) * pisada;
      const u1 = hd + i * pisada;
      const y = piso - i * h;
      const pe = i === n ? g - 0.2 : y - h;
      bd.quad(P(u1, c, y), P(u1, a, y), P(u0, a, y), P(u0, c, y), COL.concreto, 0, up);
      bd.quad(P(u1, c, pe), P(u1, a, pe), P(u1, a, y), P(u1, c, y), COL.concreto, 0, f.D(1, 0, 0), 0.85);
      bd.quad(P(u0, a, g - 0.2), P(u1, a, g - 0.2), P(u1, a, y), P(u0, a, y), COL.concreto, 0, f.D(0, -1, 0), 0.8);
      bd.quad(P(u0, c, g - 0.2), P(u1, c, g - 0.2), P(u1, c, y), P(u0, c, y), COL.concreto, 0, f.D(0, 1, 0), 0.8);
      const [cx, , cz] = P((hd + u1) / 2, vc, 0);
      coll.boxes.push(cx, (g - 0.2 + y) / 2, cz, (u1 - hd) / 2, (y - g + 0.2) / 2, larg / 2, ang);
    }
    bd.mat('liso');
  };
  const rampa = (va: number, vb: number) => {
    const g = chaoEm((va + vb) / 2);
    const dif = piso - g;
    if (dif < 0.08 || dif > 1.2) return;
    const L = Math.min(1.6, 0.35 + dif * 2);
    bd.mat('concreto');
    bd.quad(P(hu + L, vb, g + 0.01), P(hu + L, va, g + 0.01), P(hu, va, piso), P(hu, vb, piso), COL.concreto, 0, up, 0.95);
    for (const [v, s] of [
      [va, -1],
      [vb, 1],
    ])
      bd.tri(P(hu, v, g - 0.1), P(hu + L, v, g - 0.1), P(hu, v, piso), COL.concreto, 0, f.D(0, s, 0), 0.8);
    bd.mat('liso');
  };
  const janela = (vc: number, yb: number, ww = 1.2, hh = 1.1) => {
    bd.mat(grade ? 'janela_grade' : 'janela_alum');
    fq(vc - ww / 2, vc + ww / 2, yb, yb + hh, W1, lit());
    bd.mat('liso');
  };
  let luzNaPorta = temLuzNaPorta(r, k, nt);
  const claro = (q: THREE.Color) => q.clone().lerp(W1, 0.12).multiplyScalar(1.25);
  const porta = (vc: number, col: THREE.Color = cd, ww = 0.9, hh = 2.1) => {
    bd.mat('porta');
    fq(vc - ww / 2, vc + ww / 2, piso, piso + hh, claro(col));
    bd.mat('liso');
    if (luzNaPorta) {
      f.box(bd, hu, hu + 0.13, vc - 0.07, vc + 0.07, piso + hh + 0.16, piso + hh + 0.3, COL.lampada, COL.lampada, 7);
      luzNaPorta = false;
    }
    degraus(vc, ww + 0.3);
  };
  const portaoCarro = (va: number, vb: number, yb: number) => {
    bd.mat('portao');
    fq(va, vb, piso, yb, claro(cd));
    bd.mat('liso');
    rampa(va, vb);
  };
  const loja = (vc: number, ww: number, hh = 2.7) => {
    bd.mat('enrolar');
    fq(vc - ww / 2, vc + ww / 2, piso, piso + hh, W1);
    bd.mat('liso');
    degraus(vc, ww + 0.2);
  };
  const lado = bits & B_PORTA_DIREITA ? 1 : -1;
  rnd();
  // varanda, alpendre e escada de fora (antes das janelas: a porta deles toma o lugar delas)
  const obra: Obra = { d: bd, lf, coll, sombra, f, ang, hu, hv, piso, hA, tinta: tintaParede(floors > 1 ? c2 : c1), telha: cr, chao: heightAt };
  /** Até onde vai o vão do lado da porta, na casa com garagem. */
  const gw0 = Math.min(2.8, w - 1.6);
  const vaoPorta = (): [number, number] => {
    const g = fach === F_GARAGEM && gw0 > 1.5 ? hv - 0.4 - gw0 - 0.15 : hv - 0.12;
    return lado > 0 ? [-hv + 0.12, g] : [-g, hv - 0.12];
  };
  const naFrente = tem?.escada && escada(obra, tem.escada.lugar, tem.escada.comp, lado) ? tem.escada.lugar === 3 : false;
  let balcao: [number, number] | null = null;
  if (tem?.varanda && floors > 1) {
    const v = tem.varanda;
    let q = v.colunas ? vaoPorta() : ([-hv + 0.12, hv - 0.12] as [number, number]);
    if (q[1] - q[0] < 2.4) q = [-hv + 0.12, hv - 0.12];
    if (v.colunas && q[1] - q[0] > 6) {
      // na casa larga, só o pedaço em cima da porta
      const m = Math.max(q[0] + 3, Math.min(q[1] - 3, -lado * (hv - 2.6)));
      q = [m - 3, m + 3];
    }
    if (!v.colunas && w > 8 && rt() < 0.5) q = lado > 0 ? [q[0], q[0] + w * 0.55] : [q[1] - w * 0.55, q[1]];
    if (tem.placas.length) q = [-hv + 0.12, hv - 0.12];
    varanda(obra, q[0], q[1], v.prof, tem.placas.length ? MURETA : v.tipo, v.colunas);
    balcao = q;
  }
  const portaBalcao = (vc: number, y: number) => {
    bd.mat('janela_alum');
    fq(vc - 0.75, vc + 0.75, y + 0.02, y + 2.1, W1, lit());
    bd.mat('liso');
  };
  const andaresDeCima = () => {
    for (let a = 1; a < floors; a++) {
      const y = piso + a * hA;
      const vs = w >= 7 ? [-w / 4, w / 4] : [0];
      const meio = balcao && a === 1 ? (balcao[0] + balcao[1]) / 2 : null;
      const dela = meio === null ? null : vs.reduce((p, q) => (Math.abs(q - meio) < Math.abs(p - meio) ? q : p));
      for (const v of vs) {
        // (no canto da escada da frente já tem a porta de cima)
        if (naFrente && a === 1 && (vs.length === 1 || v * lado < 0)) continue;
        if (v === dela) portaBalcao(v, y);
        else janela(v, y + 0.95);
      }
    }
  };
  /** A porta com alpendre: piso, telhadinho e colunas na frente dela. */
  const comAlpendre = (vc: number) => {
    const a = tem?.alpendre;
    if (!a) return;
    const [x0, x1] = a.inteiro ? [-hv + 0.1, hv - 0.1] : vaoPorta();
    if (x1 - x0 < 2.3) return;
    hd = alpendre(obra, x0, x1, a.prof, a.tipo, vc);
  };
  // letreiros: um por loja, no vão livre em cima da porta
  const nomes = tem?.placas ?? [];
  const beiral = roof === T_QUATRO ? 0.4 : roof === T_PALHA ? 0.7 : roof === T_DUAS_LADO || roof === T_MEIA ? 0.3 : 0;
  const PAREDE = hu + EPS + 0.03;
  /** Altura da porta de enrolar: na casa baixa ela desce para o letreiro caber. */
  let hPorta = 2.7;
  const letreiros = (sobre: number) => {
    if (!nomes.length) return;
    const n = nomes.length;
    const cadaUm = (u: number, ya: number, yb: number, vaz: number, op: { faixa?: boolean; solta?: boolean; alto?: boolean }) => {
      for (let q = 0; q < n; q++) {
        const uw = w / n;
        const m = -hv + (q + 0.5) * uw;
        poePlaca(lt, f, u, m - uw / 2 + vaz, m + uw / 2 - vaz, piso + ya, piso + yb, nomes[q], op);
      }
    };
    if (grande(nomes[0])) {
      // serviço: letreiro grande no alto da fachada; se não houver vão, por cima do telhado
      const ultima = floors > 1 && fach !== F_GALPAO ? (floors - 1) * hA + 2.3 : sobre + 0.15;
      const livreAte = alt + (beiral ? -0.12 : roof === T_ARCO || roof === T_DUAS ? rh * 0.45 : 1.15);
      let ya = Math.max(ultima, sobre + 0.15);
      // (prédio muito comprido pede letreiro maior, que passa do telhado)
      const largo = w > 40 && !beiral && fach !== F_GALPAO ? 1.6 : 0;
      let yb = Math.min(livreAte + largo, ya + (w > 30 ? 3.4 : 2.6) + largo);
      if (yb - ya < 0.8 && beiral) [ya, yb] = [alt - 0.25, alt + 1.4];
      const pe = Math.min(yb - ya, w * 0.86 / LARGA, Math.max(1.3, alt * 0.42));
      const u = beiral && yb > alt ? hu + beiral + 0.1 : PAREDE;
      const sobra = ya + pe > alt - 0.05;
      poePlaca(lt, f, u, -hv + 0.1, hv - 0.1, piso + (sobra ? yb - pe : (ya + yb) / 2 - pe / 2), piso + (sobra ? yb : (ya + yb) / 2 + pe / 2), nomes[0], { solta: sobra });
      return;
    }
    if (balcao && tem?.varanda) {
      // na mureta da varanda
      cadaUm(hu + tem.varanda.prof + 0.03, hA - 0.12, hA + 0.94, 0.14, { faixa: true });
      return;
    }
    if (floors === 1 && alt < 3.6) {
      if (roof === T_LAJE || roof === T_PLATIBANDA) cadaUm(hu + 0.13, alt - 0.14, alt + 0.72, 0.1, { solta: true, faixa: true });
      else if (roof === T_MEIA && rh >= 0.5) cadaUm(PAREDE, sobre + 0.05, Math.min(alt + rh - 0.08, sobre + 1), 0.15, { faixa: true, alto: true });
      else if (roof === T_DUAS) cadaUm(PAREDE, sobre + 0.06, sobre + 0.76, n > 1 ? 0.2 : w * 0.1, { alto: true });
      else cadaUm(hu + beiral + 0.09, alt - 0.32, alt + 0.42, 0.25, { solta: true });
      return;
    }
    if (roof === T_QUATRO && floors > 1) {
      // pousada: tábua na beira do telhado
      cadaUm(hu + beiral + 0.09, alt - 0.3, alt + 0.75, 0.6, { solta: true });
      return;
    }
    const ya = sobre + 0.1;
    cadaUm(PAREDE, ya, Math.min(ya + 1, floors > 1 ? hA + 0.88 : alt - 0.08), 0.12, { faixa: loja0, alto: true });
  };
  const loja0 = fach === F_COMERCIO || fach === F_VITRINE || (fach === F_PREDIO && !!(bits & B_LOJA));
  if (nomes.length && fach === F_COMERCIO && floors === 1 && alt < 3.6 && !grande(nomes[0]) && (roof === T_DUAS || (roof === T_MEIA && rh < 0.5))) hPorta = 2.15;
  /** Toldo listrado em cima da porta da loja. */
  const toldo = (vc: number, ww: number) => {
    if (tem?.toldo && hPorta > 2.5 && !(balcao && hA < 2.9)) lt.lona(f, hu + 0.05, hu + 1.0, vc - ww / 2 - 0.25, vc + ww / 2 + 0.25, piso + 2.72, piso + 2.34, tem.toldo - 1);
  };
  if (fach === F_CASA) {
    if (w >= 4.2) {
      comAlpendre(lado * w * 0.25);
      porta(lado * w * 0.25);
      if (!(bits & B_SEM_JANELA) && !naFrente) janela(-lado * w * 0.25, piso + 1.0);
      if (tem?.pintura) poePintura(lt, f, hu + EPS, -lado * w * 0.25, piso + 0.32, Math.min(w * 0.5 - 0.3, 3.1), tem.pintura - 1);
    } else porta(0);
    letreiros(2.15);
    andaresDeCima();
  } else if (fach === F_GARAGEM) {
    const gw = Math.min(2.8, w - 1.6);
    if (gw > 1.5) {
      if (lado > 0) portaoCarro(hv - 0.4 - gw, hv - 0.4, piso + 2.2);
      else portaoCarro(-hv + 0.4, -hv + 0.4 + gw, piso + 2.2);
    }
    if (w >= 5.5) {
      comAlpendre(-lado * (hv - 1.3));
      porta(-lado * (hv - 1.3), COL.madeira);
    }
    if (w >= 7.5) janela(-lado * 0.3, piso + 1.0);
    andaresDeCima();
  } else if (fach === F_COMERCIO) {
    const n = nomes.length;
    if (n > 1) {
      for (let i = 0; i < n; i++) {
        const ww = Math.min(3.6, w / n - 0.9);
        loja(-hv + (i + 0.5) * (w / n), ww, hPorta);
        toldo(-hv + (i + 0.5) * (w / n), Math.min(w / n - 1, ww + 1));
      }
    } else if (w >= 8) {
      for (const s of [-1, 1]) loja((s * w) / 4, Math.min(3.2, w / 2 - 0.6), hPorta);
      toldo(0, w - 1.2);
    } else {
      loja(0, Math.min(3.6, w - 1.0), hPorta);
      toldo(0, w - 0.9);
    }
    letreiros(hPorta);
    andaresDeCima();
  } else if (fach === F_PORTAO) {
    const gw = Math.min(2.6, w * 0.45);
    if (lado > 0) portaoCarro(hv - 0.3 - gw, hv - 0.3, piso + 2.1);
    else portaoCarro(-hv + 0.3, -hv + 0.3 + gw, piso + 2.1);
    if (w >= 5) janela(-lado * w * 0.22, piso + 1.0);
    andaresDeCima();
  } else if (fach === F_CEGA) {
    porta(0, cd, Math.min(1.4, w * 0.4), 2.2);
    letreiros(2.3);
  } else if (fach === F_GALPAO) {
    const gw = Math.min(w * 0.45, 5.5);
    bd.mat('enrolar');
    // (o galpão largo tem três portões)
    const vaos = w >= 30 ? [-gw * 1.45, 0, gw * 1.45] : [0];
    for (const v of vaos) fq(v - gw / 2, v + gw / 2, piso, piso + Math.min(alt - 1.2, 5), W1);
    bd.mat('liso');
    for (const v of vaos) rampa(v - gw / 2, v + gw / 2);
    letreiros(Math.min(alt - 1.2, 5));
  } else if (fach === F_PREDIO || fach === F_VITRINE) {
    /** Prédio público ou hotel: porta de vidro com marquise, janelas no térreo e a faixa pintada. */
    const entrada = () => {
      const meia = w > 30 ? 2.2 : w > 12 ? 1.2 : 0.7;
      bd.mat(meia > 1 ? 'vitrine' : 'porta');
      fq(-meia, meia, piso, piso + 2.3, meia > 1 ? W1 : COL.vidroLoja, meia > 1 ? 2 : 0);
      bd.mat('liso');
      degraus(0, meia * 2 + 0.6);
      if (w <= 12) return;
      const ym = piso + Math.min(2.75, hA - 0.25);
      const av = livre(...xz(P(hu + 2.6, meia, 0))) && livre(...xz(P(hu + 2.6, -meia, 0))) ? 2.2 : 1;
      bd.mat('concreto');
      f.box(bd, hu, hu + av, -meia - 0.7, meia + 0.7, ym - 0.22, ym, cd, COL.concreto);
      bd.quad(P(hu, -meia - 0.7, ym - 0.22), P(hu + av, -meia - 0.7, ym - 0.22), P(hu + av, meia + 0.7, ym - 0.22), P(hu, meia + 0.7, ym - 0.22), COL.concreto, 0, [0, -1, 0]);
      if (av > 2)
        for (const s of [-1, 1]) {
          const [px, , pz] = P(hu + av - 0.2, s * (meia + 0.5), 0);
          const g = heightAt(px, pz) - 0.2;
          f.box(bd, hu + av - 0.28, hu + av - 0.12, s * (meia + 0.5) - 0.08, s * (meia + 0.5) + 0.08, g, ym - 0.2, COL.branco, COL.branco);
          coll.cyl.push(px, (g + ym) / 2, pz, 0.1, (ym - g) / 2);
        }
      // janelas do térreo dos dois lados da porta, de 6 em 6 metros
      const vao = hv - meia - 1.6;
      const nj = Math.min(12, Math.floor(vao / 5.5));
      bd.mat('janela_grade');
      for (let i = 0; i < nj; i++)
        for (const s of [-1, 1]) {
          const vc = s * (meia + 1.2 + (i + 0.5) * (vao / nj));
          fq(vc - 1.3, vc + 1.3, piso + 1, piso + 2.2, W1, lit());
        }
      bd.mat('liso');
      if (!oficial) return;
      // a faixa da cor do serviço em volta do prédio, que se vê de longe, e o rodapé
      b.mat('reboco');
      const faixas: [number, number][] = [[piso, piso + 0.85]];
      if (floors > 1) faixas.push([piso + hA + 0.05, piso + hA + 0.65]);
      b.soPerto(() => {
        for (const [ua, va, ub, vb, out] of sides) {
          for (const [ya, yb] of faixas) {
            const e = 0.035;
            const [dx, dz] = [out[0] * e, out[2] * e];
            const q = [P(ua, va, ya), P(ub, vb, ya), P(ub, vb, yb), P(ua, va, yb)].map((c): V3 => [c[0] + dx, c[1], c[2] + dz]);
            b.quad(q[0], q[1], q[2], q[3], cd, 0, out);
          }
        }
      });
    };
    const shop = bits & B_LOJA || fach === F_VITRINE;
    if (fach === F_VITRINE) {
      bd.mat('vitrine');
      fq(-hv + 0.6, hv - 0.6, piso + 0.2, piso + 2.9, W1, 2);
      bd.mat('liso');
      if (!nomes.length) fq(-hv + 0.2, hv - 0.2, piso + 3.1, piso + 3.9, cd);
      letreiros(2.95);
      degraus(0, 3);
    } else if (shop) {
      const n = Math.max(1, Math.floor(w / 4));
      for (let i = 0; i < n; i++) loja(-hv + (i + 0.5) * (w / n), Math.min(3.2, w / n - 0.6));
      letreiros(2.7);
    } else {
      entrada();
      letreiros(2.35);
    }
    // faixas de janelas nos andares de cima (nos quatro lados se o prédio é solto)
    const faces: [number, number, number, V3][] = [[1, 0, w, f.D(1, 0, 0)]];
    if (bits & B_LADOS) {
      faces.push([-1, 0, w, f.D(-1, 0, 0)], [0, 1, d, f.D(0, 1, 0)], [0, -1, d, f.D(0, -1, 0)]);
    }
    const desde = fach === F_VITRINE ? Math.max(1, Math.round(3.9 / hA)) : 1;
    // (o prédio alto se vê de muito longe: as janelas dele ficam na malha do bloco, que não some)
    const alto = floors >= 4;
    const bj = alto ? b : bd;
    const ej = alto ? 0.07 : EPS;
    bj.mat('janela_alum');
    for (const [su, sv, len, out] of faces) {
      // uma faixa de vidro por andar, em até 3 pedaços (cada um aceso ou apagado à noite)
      const n = Math.max(1, Math.min(3, Math.round((len - 1.2) / 4)));
      const step = (len - 1.2) / n;
      for (let a = desde; a < floors; a++) {
        const ya = piso + a * hA + 0.9;
        const yb = ya + Math.min(1.3, hA - 1.2);
        for (let i = 0; i < n; i++) {
          const s0 = -len / 2 + 0.6 + i * step + (i > 0 ? 0.2 : 0);
          const s1 = -len / 2 + 0.6 + (i + 1) * step - (i < n - 1 ? 0.2 : 0);
          const g = lit();
          if (su > 0 && tem?.sacadas && a >= (nomes.length && roof !== T_QUATRO ? 2 : 1)) {
            const meia = Math.min((s1 - s0) / 2, 1.7);
            sacada(obra, (s0 + s1) / 2 - meia, (s0 + s1) / 2 + meia, piso + a * hA, tem.sacadas.prof, tem.sacadas.tipo);
            bj.mat('janela_alum');
          }
          if (su !== 0) {
            const uu = su * (hu + ej);
            const va = su > 0 ? s0 : -s0;
            const vb = su > 0 ? s1 : -s1;
            bj.quad(P(uu, va, ya), P(uu, vb, ya), P(uu, vb, yb), P(uu, va, yb), W1, g, out);
          } else {
            const vv = sv * (hv + ej);
            bj.quad(P(s0, vv, ya), P(s1, vv, ya), P(s1, vv, yb), P(s0, vv, yb), W1, g, out);
          }
        }
      }
    }
    b.mat(matParede(c2));
    bd.mat('liso');
  } else if (fach === F_IGREJA) {
    porta(0, COL.madeira, 1.6, 3.0);
    fq(-0.6, 0.6, piso + 4.2, piso + 5.4, COL.vidro, lit());
    letreiros(3.05);
    // torre do sino na frente, de um lado
    const tv = -hv + 1.5;
    const th = alt + rh + 5;
    b.mat(pintura);
    b.wall = [piso, piso + th];
    f.box(b, hu - 2.4, hu + 0.5, tv - 1.4, tv + 1.4, base, piso + th, c1, c1);
    b.wall = null;
    b.mat(matTelhado);
    const tp = P(hu - 0.95, tv, piso + th + 2.2);
    const corners = [P(hu + 0.6, tv + 1.5, piso + th), P(hu + 0.6, tv - 1.5, piso + th), P(hu - 2.5, tv - 1.5, piso + th), P(hu - 2.5, tv + 1.5, piso + th)];
    for (let i = 0; i < 4; i++) {
      const a = corners[i];
      const c = corners[(i + 1) % 4];
      b.tri(a, c, tp, cr, 0, [(a[0] + c[0]) / 2 - tp[0], 0.8, (a[2] + c[2]) / 2 - tp[2]]);
    }
    const [cx, , cz] = P(hu - 0.95, tv, 0);
    coll.cyl.push(cx, (base + piso + th) / 2, cz, 1.4, (piso + th - base) / 2);
    sombra.caixas.push(cx, base, piso + th, cz, 1.4, 1.35, ang);
  }

  if (tem?.bandeira && !balcao) {
    const { arte, lado: s } = tem.bandeira;
    if (arte >= 100) poeBandeira(lt, f, hu, s * (hv - 0.4), piso + hA * 1.4, arte, Math.min(alt - hA * 1.6, 8.5));
    else poeBandeira(lt, f, hu, s * (hv - 0.35), piso + Math.max(2.75, Math.min(alt - 1, 2.95)), arte, 0);
  }

  coll.boxes.push(x, (base + top) / 2, z, hu, (top - base) / 2, hv, ang);
}

// ------------------------------------------------------------------ postes

function poste(b: PB, x: number, y: number, z: number, ang: number, tipo: string, rnd: () => number, coll: PropColliders, sombra: Sombra, acesa = true): void {
  const f = new Frame(x, z, ang);
  const lampada = LAMPADA[tipo] ?? LAMPADA.concreto;
  if (tipo === 'ornamental') {
    b.mat('liso');
    f.box(b, -0.08, 0.08, -0.08, 0.08, y - 0.2, y + 5.2, COL.ferro, COL.ferro);
    f.box(b, -0.12, 0.12, -0.12, 0.12, y, y + 0.6, COL.ferro, COL.ferro);
    f.box(b, -0.06, 0.75, -0.04, 0.04, y + 5.0, y + 5.08, COL.ferro, COL.ferro);
    f.box(b, 0.55, 0.85, -0.15, 0.15, y + 4.6, y + 5.0, COL.lampada, COL.ferro, acesa ? 1 : 0);
    coll.cyl.push(x, y + 2.5, z, 0.14, 2.5);
    sombra.caixas.push(x, y - 0.2, y + 5.2, z, 0.09, 0.09, ang);
    return;
  }
  const madeira = tipo === 'madeira';
  const refletor = tipo === 'refletor';
  b.mat(madeira ? 'tronco' : refletor ? 'liso' : 'concreto');
  const h = refletor ? 11 : madeira ? 8 : 9;
  const r0 = madeira ? 0.13 : 0.16;
  const r1 = madeira ? 0.11 : 0.09;
  const col = madeira ? COL.poste_madeira : refletor ? COL.trafo : COL.concreto;
  // fuste afinando para cima (4 lados)
  const P = (u: number, v: number, yy: number) => f.P(u, v, yy);
  const ya = y - 0.3;
  const yb = y + h;
  const sides: [number, number, number, number, V3][] = [
    [1, 1, 1, -1, f.D(1, 0, 0)],
    [1, -1, -1, -1, f.D(0, -1, 0)],
    [-1, -1, -1, 1, f.D(-1, 0, 0)],
    [-1, 1, 1, 1, f.D(0, 1, 0)],
  ];
  b.eixo = [[x, ya, z], [x, yb, z]];
  for (const [au, av, bu, bv, out] of sides) {
    b.quad(P(au * r0, av * r0, ya), P(bu * r0, bv * r0, ya), P(bu * r1, bv * r1, yb), P(au * r1, av * r1, yb), col, 0, out, av === bv ? 0.9 : 1);
  }
  b.eixo = null;
  b.quad(P(r1, r1, yb), P(r1, -r1, yb), P(-r1, -r1, yb), P(-r1, r1, yb), col, 0, [0, 1, 0]);
  if (refletor) {
    f.box(b, -0.05, 0.9, -0.05, 0.05, yb - 0.6, yb - 0.5, COL.trafo, COL.trafo);
    f.box(b, 0.6, 1.0, -0.35, 0.35, yb - 0.9, yb - 0.45, COL.lampada, COL.trafo, acesa ? 1 : 0);
  } else {
    // cruzeta dos fios e braço da luminária para o lado da rua
    const yc = y + (madeira ? 7.4 : 8.3);
    f.box(b, -0.5, 1.2, -0.06, 0.06, yc - 0.1, yc + 0.02, madeira ? COL.poste_madeira : COL.concretoEscuro, COL.concretoEscuro);
    const yl = y + lampada.h;
    const L = lampada.d - 0.05;
    f.box(b, 0, L, -0.04, 0.04, yl, yl + 0.08, COL.concretoEscuro, COL.concretoEscuro);
    f.box(b, L - 0.25, L + 0.35, -0.13, 0.13, yl - 0.12, yl + 0.06, COL.lampada, COL.concretoEscuro, acesa ? 1 : 0);
    if (tipo === 'concreto_trafo' && rnd() < 0.35) f.box(b, -0.75, -0.2, -0.3, 0.3, y + 5.8, y + 6.9, COL.trafo, COL.trafo);
  }
  coll.cyl.push(x, y + 3, z, r0 + 0.02, 3);
  sombra.caixas.push(x, ya, yb, z, (r0 + r1) / 2, (r0 + r1) / 2, ang);
}

// ------------------------------------------------------------------ bloco

/** De quantas em quantas peças a montagem dá uma pausa (o jogo espalha o bloco por vários quadros). */
const PAUSA_CASAS = 16;
const PAUSA_MUROS = 80;
const PAUSA_ARVORES = 12;

/** O que mais entra na malha do bloco (semáforos, pontos de ônibus): recebe quem escolhe o pedaço pela posição. */
export type ExtrasDoBloco = (onde: (x: number, z: number) => Onde) => void;

export function* montaBloco(src: PropSource, tab: PropTable, cols: THREE.Color[], ox: number, oz: number, size: number, y0: number, heightAt: HeightFn, livre: LivreFn, key: string, noite: (x: number, z: number) => Noite, extra?: ExtrasDoBloco): Generator<void, BlockProps> {
  const b = new PB();
  const lf = new LF();
  const lt = new LT();
  const naFachada = fachadasDoBloco(key);
  // detalhes, física e sombra em 4 pedaços (2 × 2) pela posição de cada peça
  const half = size / 2;
  const peds = [0, 1, 2, 3].map(() => ({ b, d: new PB(), lf, lt, coll: { boxes: [], cyl: [] } as PropColliders, sombra: { caixas: [], copas: [] } as Sombra }));
  const ped = (x: number, z: number) => peds[(x - ox >= half ? 1 : 0) + (z - oz >= half ? 2 : 0)];
  const cs = src.casas ?? [];
  const centros: number[] = [];
  for (let k = 0; k + REC <= cs.length; k += REC) {
    if (!cs[k + 3]) continue;
    const x = ox + cs[k] / 10;
    const z = oz + cs[k + 1] / 10;
    centros.push(x, z);
    // (os marcos são desenhados à mão, no lugar da casa)
    if (!marcoDaCasa(key, k / REC)) casa(ped(x, z), cs, k, ox, oz, y0, cols, heightAt, livre, naFachada.get(k / REC), noite(x, z));
    if ((k / REC) % PAUSA_CASAS === PAUSA_CASAS - 1) yield;
  }
  placasEmPe(key, ox, oz, lt, heightAt, ped);
  b.mat('tronco');
  const ts = src.arvores ?? [];
  for (let k = 0; k + 4 <= ts.length; k += 4) {
    const x = ox + ts[k] / 10;
    const z = oz + ts[k + 1] / 10;
    const sp = ESPECIES[tab.especies[ts[k + 2]]] ?? ESPECIES.oiti;
    const p = ped(x, z);
    arvore(b, lf, x, heightAt(x, z), z, sp, ts[k + 3] / 10, rng(ts[k] * 92821 + ts[k + 1] * 31 + ts[k + 2]), p.coll, p.sombra.copas);
    if ((k / 4) % PAUSA_ARVORES === PAUSA_ARVORES - 1) yield;
  }
  const rs = src.pedras ?? [];
  for (let k = 0; k + 3 <= rs.length; k += 3) {
    const x = ox + rs[k] / 10;
    const z = oz + rs[k + 1] / 10;
    const r = rs[k + 2] / 100;
    const y = heightAt(x, z);
    const p = ped(x, z);
    // as miúdas só aparecem de perto
    const faz = () => pedra(b, x, y + r * 0.12, z, r, rng(rs[k] * 517 + rs[k + 1] * 7919), { limo: 0.75, n: r > 1.1 ? 3 : 2 });
    if (r > 0.55) faz();
    else b.soPerto(faz);
    if (r > 0.45) p.coll.cyl.push(x, y + r * 0.2, z, r * 0.8, r * 0.42);
    if (r > 0.9) p.sombra.copas.push({ x, y: y + r * 0.15, z, rx: r * 0.9, ry: r * 0.6 });
    if ((k / 3) % PAUSA_ARVORES === PAUSA_ARVORES - 1) yield;
  }
  const ps = src.postes ?? [];
  for (let k = 0; k + 4 <= ps.length; k += 4) {
    const x = ox + ps[k] / 10;
    const z = oz + ps[k + 1] / 10;
    const p = ped(x, z);
    poste(p.d, x, heightAt(x, z), z, ps[k + 2] / 1000, tab.postes[ps[k + 3]] ?? 'concreto', rng(ps[k] * 7 + ps[k + 1] * 131), p.coll, p.sombra, sorte(ps[k], ps[k + 1]) < noite(x, z).acesos);
  }
  extra?.(ped);
  yield;
  const ms = murosAbertos(key, src.muros ?? [], MURO_REC);
  const m: MurosDoBloco = { src: ms, tipos: tab.muros ?? [], cols, ox, oz, heightAt, casas: centros };
  const pontas = pontasDosMuros(m);
  for (let k = 0; k + MURO_REC <= ms.length; k += MURO_REC) {
    const p = ped(ox + (ms[k] + ms[k + 2]) / 20, oz + (ms[k + 1] + ms[k + 3]) / 20);
    const antes = p.coll.boxes.length;
    muro(m, k, pontas, { b: p.d, lf, coll: p.coll });
    // o muro fechado faz sombra com a mesma caixa da física (a mureta, só até a altura dela)
    const tipo = tab.muros[ms[k + 6]];
    if (tipo !== 'cerca' && tipo !== 'grade') {
      for (let q = antes; q < p.coll.boxes.length; q += 7) {
        const c = p.coll.boxes;
        const y1 = c[q + 1] + c[q + 4] - (tipo === 'mureta_grade' ? ms[k + 4] / 10 - 0.75 : 0);
        p.sombra.caixas.push(c[q], c[q + 1] - c[q + 4], y1 - 0.03, c[q + 2], c[q + 3], c[q + 5], c[q + 6]);
      }
    }
    if ((k / MURO_REC) % PAUSA_MUROS === PAUSA_MUROS - 1) yield;
  }
  yield;
  const pedacos: Pedaco[] = peds.map((p, q) => {
    const x0 = ox + (q & 1 ? half : 0);
    const z0 = oz + (q & 2 ? half : 0);
    return { geo: p.d.geometry(), x0, z0, x1: x0 + half, z1: z0 + half, coll: p.coll, sombra: p.sombra };
  });
  yield;
  return {
    mesh: b.geometry(),
    pedacos,
    leaves: lf.geometry(),
    placas: lt.geometry(),
    wires: fiosDoBloco(src.fios ?? [], tab, ox, oz, heightAt),
    counts: { casas: Math.floor(cs.length / REC), arvores: Math.floor(ts.length / 4), postes: Math.floor(ps.length / 4), muros: Math.floor(ms.length / MURO_REC) },
  };
}

function fiosDoBloco(fs: number[], tab: PropTable, ox: number, oz: number, heightAt: HeightFn): THREE.BufferGeometry | null {
  if (!fs.length) return null;
  const pos: number[] = [];
  const SEG = 6;
  for (let k = 0; k + 5 <= fs.length; k += 5) {
    const x0 = ox + fs[k] / 10;
    const z0 = oz + fs[k + 1] / 10;
    const x1 = ox + fs[k + 2] / 10;
    const z1 = oz + fs[k + 3] / 10;
    const kind = FIOS[tab.fios[fs[k + 4]]] ?? FIOS.normal;
    const rnd = rng(fs[k] * 3 + fs[k + 1] * 17 + fs[k + 2]);
    const dx = x1 - x0;
    const dz = z1 - z0;
    const L = Math.hypot(dx, dz) || 1;
    // os fios vão lado a lado na cruzeta, que fica atravessada na rua
    const px = -dz / L;
    const pz = dx / L;
    const ya = heightAt(x0, z0) + kind.h;
    const yb = heightAt(x1, z1) + kind.h;
    for (let wI = 0; wI < kind.n; wI++) {
      const off = (wI - (kind.n - 1) / 2) * 0.55 + 0.35 + (rnd() - 0.5) * kind.bagunca;
      const dy = -(rnd() * kind.bagunca * 0.8);
      const sag = kind.sag * (L / 35) * (0.8 + rnd() * 0.5 + kind.bagunca);
      let prev: V3 | null = null;
      for (let s = 0; s <= SEG; s++) {
        const t = s / SEG;
        const p: V3 = [x0 + dx * t + px * off, ya + (yb - ya) * t + dy - sag * 4 * t * (1 - t), z0 + dz * t + pz * off];
        if (prev) pos.push(prev[0], prev[1], prev[2], p[0], p[1], p[2]);
        prev = p;
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeBoundingSphere();
  return g;
}

// ------------------------------------------------------------------ materiais

/**
 * O que os materiais da cidade recebem do jogo: a luz dos postes e das janelas (0 a 1) e quem joga
 * (peito, em x, y e z, e quantos metros em volta precisam aparecer). Folhas, troncos e postes somem
 * entre a câmera e quem joga: senão, andando na calçada, cada árvore tapava o personagem.
 */
export interface DaCena {
  uLamp: { value: number };
  uWin: { value: number };
  uQuem: { value: THREE.Vector4 };
}

/**
 * Material das casas, muros e postes: textura em camadas, sujeira no pé da parede, sombra do
 * beiral e o brilho da noite. `perto` = os detalhes colados na parede (porta, janela).
 */
export function materialDasCasas(uniforms: DaCena, perto = false): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  if (perto) {
    m.polygonOffset = true;
    m.polygonOffsetFactor = -1;
    m.polygonOffsetUnits = -2;
  }
  const tex = facTexture();
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uLamp = uniforms.uLamp;
    sh.uniforms.uWin = uniforms.uWin;
    sh.uniforms.uTv = LUZ.tempo;
    sh.uniforms.uQuem = uniforms.uQuem;
    sh.uniforms.tFac = { value: tex };
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec4 uQuem;
attribute vec4 peca;
attribute vec2 uvL;
attribute vec2 par;
flat varying float vLayer;
varying float vGlow;
varying vec2 vUvL;
varying vec2 vPar;`,
      )
      .replace(
        '#include <begin_vertex>',
        // tronco e poste entre a câmera e quem joga afinam até sumir
        `#include <begin_vertex>
if (peca.z > 0.5) {
  vec2 eo = (peca.zw - 128.0) / ${EIXO_ESCALA}.0;
  vec2 ea = transformed.xz - eo - cameraPosition.xz;
  vec2 eq = uQuem.xz - cameraPosition.xz;
  float et = clamp(dot(ea, eq) / max(dot(eq, eq), 0.01), 0.0, 1.0);
  float er = 0.4 + 0.35 * uQuem.w * et;
  float ek = (1.0 - smoothstep(er * 0.7, er * 1.3, length(ea - eq * et))) * (1.0 - smoothstep(0.84, 0.95, et));
  transformed.xz -= eo * ek;
  // (fino demais: vai para baixo da terra, senão sobrava um risco)
  if (ek > 0.95) transformed.y -= 300.0;
}
vLayer = peca.x;
vGlow = peca.y;
vUvL = uvL / ${UV_ESCALA}.0;
vPar = par * 0.01;`,
      )
      .replace('#include <color_vertex>', LE_COR);
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uLamp;
uniform float uWin;
uniform float uTv;
uniform highp sampler2DArray tFac;
flat varying float vLayer;
varying float vGlow;
varying vec2 vUvL;
varying vec2 vPar;
float facA;`,
      )
      .replace(
        '#include <color_fragment>',
        // alfa da camada: onde a tinta não pega (reboco à mostra) ou o vidro que acende
        `#include <color_fragment>
vec4 tf = texture(tFac, vec3(vUvL, vLayer));
facA = tf.a;
diffuseColor.rgb = vLayer < 6.5 || vLayer > 13.5 ? mix(tf.rgb, diffuseColor.rgb * tf.rgb, tf.a) : diffuseColor.rgb * tf.rgb;
float su = 1.0 - smoothstep(0.0, 0.95, vPar.x + (tf.g - 0.8) * 1.6);
float bei = 1.0 - smoothstep(0.0, 0.5, vPar.y);
diffuseColor.rgb *= mix(vec3(1.0), vec3(0.5, 0.42, 0.33), su * 0.7) * (1.0 - 0.3 * bei);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
if (vGlow > 0.5) {
  // 1 poste, 2 janela, 3 aceso na própria cor, 4 TV, 5 lâmpada branca, 6 branca a noite toda, 7 lâmpada da porta
  vec3 br;
  if (vGlow < 1.5) br = mix(${corDaLuz('vWp.xz')}, vec3(1.0), 0.3) * 2.6 * uLamp;
  else if (vGlow < 2.5) br = vec3(1.0, 0.7, 0.36) * 0.95 * uWin * facA;
  else if (vGlow < 3.5) br = diffuseColor.rgb * 2.6 * uLamp;
  else if (vGlow < 4.5) br = vec3(0.34, 0.52, 1.0) * (0.42 + 0.2 * sin(uTv * 7.3 + vWp.x) * sin(uTv * 3.1 + vWp.z) + 0.14 * step(0.6, fract(uTv * 0.43 + vWp.x * 0.37))) * uWin * facA;
  else if (vGlow < 6.5) br = vec3(0.8, 0.95, 0.86) * 0.85 * (vGlow < 5.5 ? uWin : uLamp) * facA;
  else br = vec3(1.0, 0.8, 0.5) * 2.2 * uLamp;
  totalEmissiveRadiance += br;
}`,
      );
    comLuz(sh, 'parede');
  };
  m.customProgramCacheKey = () => 'cidade-casas';
  return m;
}

/** Folhas, grades e cercas recortadas, dos dois lados, com a luz da copa (não da folha). */
export function materialDasFolhas(uniforms: DaCena): THREE.MeshLambertMaterial {
  const tex = folhaTexture();
  tex.repeat.set(1 / UV_FOLHA, 1 / UV_FOLHA);
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, map: tex, alphaTest: 0.42, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', LE_COR);
    sh.uniforms.uQuem = uniforms.uQuem;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec4 uQuem;')
      .replace(
        '#include <color_fragment>',
        // as que tapam quem joga somem ponto a ponto, mais no meio e menos na beira
        `#include <color_fragment>
vec3 fv = vWp - cameraPosition;
vec3 fq = uQuem.xyz - cameraPosition;
float ft = clamp(dot(fv, fq) / dot(fq, fq), 0.0, 1.0);
float fr = mix(0.55, uQuem.w, ft);
float fk = (1.0 - smoothstep(fr * 0.45, fr * 1.4, length(fv - fq * ft))) * (1.0 - smoothstep(0.86, 0.98, ft));
if (fk > fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard;`,
      )
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
    comLuz(sh, 'folha');
  };
  m.customProgramCacheKey = () => 'cidade-folhas';
  return m;
}
