import * as THREE from 'three';
import dados from './letreiros.json';
import type { DaCena } from './Buildings';
import { comLuz } from './luz';
import { placaSai } from '../marcos/dados';
import { COL, Frame, LE_COR, Lista, PB, cor, type HeightFn, type PropColliders, type V3 } from './malha';

/**
 * Letreiros da cidade (entrega 4): as placas pintadas dos serviços e das lojas, as bandeirinhas de
 * lado, os toldos, as placas em pé e o totem dos postos. O que vai em cada prédio é decidido no
 * gerador (ferramentas/mapa/letreiros.py) e a pintura é uma imagem só (letreiros.cjs), então os
 * letreiros de um bloco inteiro saem numa chamada de desenho.
 */

type Ret = [number, number, number, number];
interface Dados {
  blocos: Record<string, number[]>;
  placas: Record<string, number[]>;
  /** Muros mudados: o trecho do mapa -> os pedaços que ficam (nenhum = o trecho sai). */
  muros: Record<string, Record<string, number[][]>>;
  tam: [number, number];
  artes: [number, number, number, number, string][];
  extras: { bandeiras: Ret[]; toldos: Ret[]; hotel: Ret; pousada: Ret; precos: Ret; branco: Ret };
}
const D = dados as unknown as Dados;

/** O que o gerador pôs na fachada de um prédio. */
export interface NaFachada {
  /** Uma placa por loja: qual pintura, e quantas lojas a fachada tem. */
  placas: number[];
  /** Casa que virou loja: porta de enrolar no lugar da porta e da janela. */
  vira: boolean;
  bandeira: { arte: number; lado: number } | null;
  /** 1 + o desenho das listras (0 = sem toldo). */
  toldo: number;
  varanda: { tipo: number; prof: number; colunas: boolean } | null;
  alpendre: { tipo: number; prof: number; inteiro: boolean } | null;
  escada: { lugar: number; comp: number } | null;
  sacadas: { tipo: number; prof: number } | null;
  /** 1 + a pintura de anúncio na parede (0 = nenhuma). */
  pintura: number;
}
/** Os códigos do gerador (L_PLACA etc. no letreiros.py). */
const PLACA = 1;
const BANDEIRA = 2;
const TOLDO = 3;
const VARANDA = 4;
const ALPENDRE = 5;
const ESCADA = 6;
const PINTURA = 7;
const SACADAS = 8;

/** Os muros do bloco sem os trechos que tapariam a frente de uma loja ou o caminho de uma escada (`rec` números por trecho). */
export function murosAbertos(key: string, ms: number[], rec: number): number[] {
  const corte = D.muros[key];
  if (!corte) return ms;
  const r: number[] = [];
  for (let i = 0; i + rec <= ms.length; i += rec) {
    const fica = corte[ms.slice(i, i + 4).join()] ?? [ms.slice(i, i + 4)];
    for (const q of fica) r.push(...q, ...ms.slice(i + 4, i + rec));
  }
  return r;
}

/** O que há nas fachadas de um bloco, pelo número da casa nele. */
export function fachadasDoBloco(key: string): Map<number, NaFachada> {
  const m = new Map<number, NaFachada>();
  const a = D.blocos[key] ?? [];
  for (let i = 0; i + 6 <= a.length; i += 6) {
    let q = m.get(a[i]);
    if (!q) m.set(a[i], (q = { placas: [], vira: false, bandeira: null, toldo: 0, varanda: null, alpendre: null, escada: null, sacadas: null, pintura: 0 }));
    const [t, x, y, z, w] = [a[i + 1], a[i + 2], a[i + 3], a[i + 4], a[i + 5]];
    if (t === PLACA) {
      if (placaSai(key, a[i])) continue;
      q.placas[y] = x;
      q.vira = !!w;
    } else if (t === BANDEIRA) q.bandeira = { arte: x, lado: y };
    else if (t === TOLDO) q.toldo = 1 + x;
    else if (t === VARANDA) q.varanda = { tipo: x, prof: y / 100, colunas: !!z };
    else if (t === ALPENDRE) q.alpendre = { tipo: x, prof: y / 100, inteiro: !!z };
    else if (t === ESCADA) q.escada = { lugar: x, comp: y / 100 };
    else if (t === PINTURA) q.pintura = 1 + x;
    else if (t === SACADAS) q.sacadas = { tipo: x, prof: y / 100 };
  }
  return m;
}

/** Placa grande (serviço que se reconhece de longe)? */
export const grande = (arte: number): boolean => D.artes[arte][2] > 400;
/** Largura de uma placa para cada metro de altura. */
export const LARGA = 16 / 3;

const UV = 32000;
const METAL = cor('#8d9296');
const VERSO = cor('#6f7376');

/** Malha das placas: a cor multiplica a pintura, e o que falta de opaco nela é o quanto ela acende. */
export class LT extends Lista {
  /** Retângulo com um pedaço da pintura: q vai do canto de baixo à esquerda (de quem lê) em volta. */
  private face(q: V3[], n: V3, r: Ret, c: THREE.Color, luz: number): void {
    const [L, H] = D.tam;
    const u0 = r[0] / L;
    const u1 = (r[0] + r[2]) / L;
    const v0 = 1 - (r[1] + r[3]) / H;
    const v1 = 1 - r[1] / H;
    const us = [u0, u1, u1, u0];
    const vs = [v0, v0, v1, v1];
    let i0 = 0;
    q.forEach((p, j) => {
      const i = this.poe(p[0], p[1], p[2], n[0], n[1], n[2], c.r, c.g, c.b, us[j] * UV, vs[j] * UV);
      this.cor[i * 4 + 3] = 255 * (1 - luz);
      if (j === 0) i0 = i;
    });
    // a frente fica para o lado da normal
    const [a, b, d] = q;
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const g = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const vira = (e[1] * g[2] - e[2] * g[1]) * n[0] + (e[2] * g[0] - e[0] * g[2]) * n[1] + (e[0] * g[1] - e[1] * g[0]) * n[2] < 0;
    if (vira) this.i.push(i0, i0 + 2, i0 + 1, i0, i0 + 3, i0 + 2);
    else this.i.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
  }

  /** Retângulo de uma cor só. */
  cheio(q: V3[], n: V3, c: THREE.Color, luz = 0): void {
    this.face(q, n, [D.extras.branco[0] + 6, D.extras.branco[1] + 6, 4, 4], c, luz);
  }

  /**
   * Placa virada para a frente da casa: de `va` a `vb` ao longo da fachada, `u` à frente. Com
   * `grossa`, tem a caixa em volta; com `solta`, também as costas (a que passa do telhado).
   */
  frente(f: Frame, u: number, va: number, vb: number, ya: number, yb: number, r: Ret, luz: number, grossa = 0, solta = false): void {
    // quem olha a fachada da rua vê o +v à esquerda: a pintura começa por lá
    this.face([f.P(u, vb, ya), f.P(u, va, ya), f.P(u, va, yb), f.P(u, vb, yb)], f.D(1, 0, 0), r, COL.branco, luz);
    if (!grossa) return;
    const t = u - grossa;
    this.cheio([f.P(u, vb, yb), f.P(u, va, yb), f.P(t, va, yb), f.P(t, vb, yb)], [0, 1, 0], METAL);
    this.cheio([f.P(t, vb, ya), f.P(t, va, ya), f.P(u, va, ya), f.P(u, vb, ya)], [0, -1, 0], VERSO);
    this.cheio([f.P(u, va, ya), f.P(t, va, ya), f.P(t, va, yb), f.P(u, va, yb)], f.D(0, -1, 0), METAL);
    this.cheio([f.P(t, vb, ya), f.P(u, vb, ya), f.P(u, vb, yb), f.P(t, vb, yb)], f.D(0, 1, 0), METAL);
    if (solta) this.cheio([f.P(t, va, ya), f.P(t, vb, ya), f.P(t, vb, yb), f.P(t, va, yb)], f.D(-1, 0, 0), VERSO);
  }

  /** Placa atravessada na parede, lida dos dois lados: de `ua` a `ub` para a rua. */
  deLado(f: Frame, v: number, ua: number, ub: number, ya: number, yb: number, r: Ret, luz: number): void {
    const e = 0.05;
    this.face([f.P(ub, v - e, ya), f.P(ua, v - e, ya), f.P(ua, v - e, yb), f.P(ub, v - e, yb)], f.D(0, -1, 0), r, COL.branco, luz);
    this.face([f.P(ua, v + e, ya), f.P(ub, v + e, ya), f.P(ub, v + e, yb), f.P(ua, v + e, yb)], f.D(0, 1, 0), r, COL.branco, luz);
    this.cheio([f.P(ub, v - e, ya), f.P(ub, v + e, ya), f.P(ub, v + e, yb), f.P(ub, v - e, yb)], f.D(1, 0, 0), METAL);
    this.cheio([f.P(ua, v - e, yb), f.P(ub, v - e, yb), f.P(ub, v + e, yb), f.P(ua, v + e, yb)], [0, 1, 0], METAL);
    this.cheio([f.P(ub, v - e, ya), f.P(ua, v - e, ya), f.P(ua, v + e, ya), f.P(ub, v + e, ya)], [0, -1, 0], VERSO);
  }

  /** Toldo de lona listrada, com a saia na ponta. */
  lona(f: Frame, u0: number, u1: number, va: number, vb: number, y0: number, y1: number, listra: number): void {
    const r = D.extras.toldos[listra % D.extras.toldos.length];
    const saia = 0.17;
    const n = f.D(y0 - y1, 0, u1 - u0);
    const l = Math.hypot(n[0], n[1], n[2]);
    const cima: V3 = [n[0] / l, n[1] / l, n[2] / l];
    const q = [f.P(u1, vb, y1), f.P(u1, va, y1), f.P(u0, va, y0), f.P(u0, vb, y0)];
    this.face(q, cima, r, COL.branco, 0);
    this.face([f.P(u1, vb, y1 - saia), f.P(u1, va, y1 - saia), f.P(u1, va, y1), f.P(u1, vb, y1)], f.D(1, 0, 0), r, SAIA, 0);
    this.face(q, [-cima[0], -cima[1], -cima[2]], r, SOMBRA_LONA, 0);
    for (const [v, s] of [[va, -1], [vb, 1]]) this.cheio([f.P(u0, v, y1 - saia), f.P(u1, v, y1 - saia), f.P(u1, v, y1), f.P(u0, v, y0)], f.D(0, s, 0), SAIA);
  }

  geometry(): THREE.BufferGeometry | null {
    return this.i.length ? this.base('uv') : null;
  }
}
const SAIA = cor('#dcd6ca');
const SOMBRA_LONA = cor('#8b8478');

/** Quanto cada tipo de placa acende à noite: o acrílico tem lâmpada dentro, a pintada só pega a da rua. */
function luzDe(arte: number): number {
  const a = D.artes[arte];
  return LUZ_ARTE[a[4]] ?? (a[2] > 400 ? 0.5 : 0.12);
}
const LUZ_ARTE: Record<string, number> = { '#f5f6f4': 0.62, '#7a5231': 0.22, '#6a3d20': 0.05 };
for (const c of ['#d3221c', '#1c4fa8', '#ffd21f', '#ffffff', '#12824a', '#ef6a1a', '#6b2a86', '#0e8fa0', '#23272b']) LUZ_ARTE[c] = 0.95;

/** Põe a placa no vão (va..vb, ya..yb) da fachada, do maior tamanho que cabe e no meio dele. */
export function poePlaca(lt: LT, f: Frame, u: number, va: number, vb: number, ya: number, yb: number, arte: number, op: { faixa?: boolean; solta?: boolean; alto?: boolean } = {}): void {
  const a = D.artes[arte];
  const h = Math.min(yb - ya, (vb - va) / LARGA);
  if (h < 0.2) return;
  const y0 = op.alto ? ya : (ya + yb) / 2 - h / 2;
  const w = h * LARGA;
  const m = (va + vb) / 2;
  const luz = luzDe(arte);
  lt.frente(f, u, m - w / 2, m + w / 2, y0, y0 + h, [a[0], a[1], a[2], a[3]], luz, op.solta ? 0.12 : luz > 0.3 ? 0.1 : 0, op.solta);
  // o resto da testeira da loja continua o fundo da placa (uma coluna dela, esticada)
  if (!op.faixa) return;
  for (const [x0, x1] of [[va, m - w / 2], [m + w / 2, vb]]) {
    if (x1 - x0 < 0.12) continue;
    lt.frente(f, u - 0.01, x0, x1, y0, y0 + h, [a[0] + a[2] - 6, a[1], 2, a[3]], luz * 0.8, op.solta ? 0.1 : 0, op.solta);
  }
}

/** Bandeirinha (ou o letreiro em pé do hotel) presa na parede, de lado. */
export function poeBandeira(lt: LT, f: Frame, u: number, v: number, y: number, arte: number, alt: number): void {
  if (arte >= 100) {
    const r = arte === 100 ? D.extras.hotel : D.extras.pousada;
    lt.deLado(f, v, u + 0.12, u + 0.12 + (alt * r[2]) / r[3], y, y + alt, r, 1);
    return;
  }
  lt.deLado(f, v, u + 0.1, u + 0.98, y, y + 0.88, D.extras.bandeiras[arte], 0.9);
}

/** Anúncio pintado na parede. */
export function poePintura(lt: LT, f: Frame, u: number, vc: number, y: number, w: number, arte: number): void {
  const a = D.artes[arte];
  lt.frente(f, u, vc - w / 2, vc + w / 2, y, y + w / LARGA, [a[0], a[1], a[2], a[3]], 0);
}

/** As placas em pé do bloco (praças, campos, cachoeiras) e o totem de preços dos postos. */
export function placasEmPe(key: string, ox: number, oz: number, lt: LT, heightAt: HeightFn, onde: (x: number, z: number) => { d: PB; coll: PropColliders }): void {
  const a = D.placas[key] ?? [];
  for (let i = 0; i + 5 <= a.length; i += 5) {
    const x = ox + a[i] / 10;
    const z = oz + a[i + 1] / 10;
    const f = new Frame(x, z, a[i + 2] / 1000);
    const { d, coll } = onde(x, z);
    const y = heightAt(x, z);
    const totem = a[i + 4] === 1;
    const vp = totem ? 0.75 : 1.35;
    const alto = totem ? 5.6 : 2.75;
    d.mat('liso');
    d.origin(x, y, z, f.vx, f.vz);
    for (const s of [-1, 1]) {
      const [px, , pz] = f.P(-0.08, s * vp, 0);
      const [hx, , hz] = f.P(-0.08, s * vp, 0);
      const fp = new Frame(px, pz, a[i + 2] / 1000);
      fp.box(d, -0.05, 0.05, -0.05, 0.05, y - 0.3, y + alto, COL.trafo, COL.trafo);
      coll.cyl.push(hx, y + alto / 2, hz, 0.07, alto / 2);
    }
    if (totem) {
      lt.frente(f, 0.06, -1, 1, y + 1.9, y + 4.9, D.extras.precos, 0.9, 0.2, true);
      poePlaca(lt, f, 0.06, -1.6, 1.6, y + 5, y + 5.62, a[i + 3], { solta: true });
      f.box(d, -0.35, 0.35, -1.1, 1.1, y - 0.3, y + 0.25, COL.concreto, COL.concreto);
    } else poePlaca(lt, f, 0.0, -1.7, 1.7, y + 2.0, y + 2.65, a[i + 3], { solta: true });
  }
}

let pintada: HTMLImageElement | null = null;

/** Busca a imagem das placas junto com o mapa, para nenhuma aparecer em branco. */
export async function carregaPlacas(): Promise<void> {
  const img = new Image();
  img.src = `${import.meta.env.BASE_URL}mapa/letreiros.webp`;
  await img.decode();
  pintada = img;
}

/** A imagem das placas: no celular, em 16 bits (metade da memória). */
function imagem(leve: boolean): THREE.Texture {
  const t = new THREE.Texture();
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 4;
  if (leve) {
    t.format = THREE.RGBFormat;
    // (o three não tem nome para este formato: ele aceita o do WebGL)
    t.type = 'UNSIGNED_SHORT_5_6_5' as unknown as THREE.TextureDataType;
    t.internalFormat = 'RGB565';
  }
  // (se a imagem não chegou, as placas ficam lisas, da cor de placa velha)
  t.image = pintada ?? new ImageData(new Uint8ClampedArray([222, 214, 196, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
}

export function materialDasPlacas(uniforms: DaCena, leve: boolean): THREE.MeshLambertMaterial {
  const tex = imagem(leve);
  tex.repeat.set(1 / UV, 1 / UV);
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, map: tex });
  m.polygonOffset = true;
  m.polygonOffsetFactor = -2;
  m.polygonOffsetUnits = -6;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWin = uniforms.uWin;
    sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', LE_COR);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uWin;')
      .replace('#include <map_fragment>', 'vec3 tinta = texture2D(map, vMapUv).rgb;\ndiffuseColor.rgb *= tinta * tinta * (tinta * 0.3 + 0.7);')
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= vColor.rgb;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (1.0 - vColor.a) * uWin * 0.95;');
    comLuz(sh, 'folha');
  };
  m.customProgramCacheKey = () => 'cidade-placas';
  return m;
}
