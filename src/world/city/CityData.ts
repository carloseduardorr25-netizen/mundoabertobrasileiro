import { gunzipSync } from 'three/examples/jsm/libs/fflate.module.js';
import { abreCalcada, poeCalcadas, type Rampa } from './calcadas';
import type { PropSource, PropTable } from './Buildings';
import { plantaMata } from '../natureza/mata';
import { aplicaMarcos } from '../marcos/dados';
import { aplicaLojas } from '../lojas/dados';
import { aplicaOficinas } from '../oficinas/dados';
import { aplicaPostos } from '../postos/dados';
import { abreEspaco, preparaLazer } from '../../lazer/terreno';
import { preparaCampo } from '../../policia/lugar';
import { encurtaTrilhas, esculpe, type Cachoeira } from '../natureza/relevo';

/**
 * Dados da cidade inteira (public/mapa/cidade.json, gerado por ferramentas/mapa/jogo.py).
 *
 * O arquivo vem em coordenadas da cidade (X leste, Z sul, metros, de 0 a 3000 e de 0 a 2000);
 * aqui tudo passa para as coordenadas do jogo: x = X - 800, z = Z - 853,4 e y = Y - Y0, para o
 * trecho do começo do jogo (casa, lojas da avenida, praça e campinho) continuar exatamente onde está.
 */

export const GROUND_TYPES = ['areia', 'grama', 'terra', 'mato', 'cimento', 'praia', 'pedra', 'agua'] as const;
export type GroundType = (typeof GROUND_TYPES)[number];

export interface Via {
  id: string;
  nome: string;
  tipo: string;
  piso: string;
  regiao: string;
  /** Largura da pista (m) e largura total com as calçadas. */
  pista: number;
  largura: number;
  calcada: boolean;
  /** Largura do asfalto desenhado: maior que a pista onde a calçada nova vai por cima da beira. */
  asfalto: number;
  /** Rua que ganhou calçada no jogo (ver calcadas.ts). */
  nova?: boolean;
  velocidade: number;
  /** Eixo reamostrado a cada ~2,5 m (coordenadas do jogo). */
  x: Float32Array;
  z: Float32Array;
  /** Distância ao longo do eixo (m). */
  s: Float32Array;
  /** Direção do eixo em cada amostra (unitária). */
  dx: Float32Array;
  dz: Float32Array;
  pedestre: boolean;
  /** Trechos [s0, s1, s0, s1, ...] (m) cobertos pela placa de um cruzamento: ali a via não tem faixa. */
  cuts: Float32Array;
  /** Pontes desta via (em ordem ao longo dela). */
  bridges: Bridge[];
}

/** Ilha de rotatória (a do meio, de grama, ou uma gota de concreto separando entrada e saída). */
export interface Island {
  rings: Rings;
  /** Altura do meio-fio (m). */
  height: number;
  /** Ponto médio do contorno (para saber de que bloco ela é). */
  cx: number;
  cz: number;
  central: boolean;
}

export interface Roundabout {
  x: number;
  z: number;
  /** Raio da borda de fora do anel e da ilha do meio (m). */
  ro: number;
  ri: number;
  /** Braços: ângulo do centro para fora (rad), meia pista e largura da gota (0 = sem gota). */
  arms: { ang: number; half: number; splitter: number }[];
}

export interface Bridge {
  via: Via;
  nome: string;
  /** Posições ao longo da via (m): começo do tabuleiro, encontro, encontro e fim; o vão é sa..sb. */
  s0: number;
  sa: number;
  sb: number;
  s1: number;
  /** Altura da pista (y do jogo) de s0 a s1 em passos iguais. */
  ys: Float32Array;
  /** Meia largura do tabuleiro (até a face de fora da mureta) e meia pista. */
  half: number;
  roadHalf: number;
  sidewalk: { material: string; height: number } | null;
  /** Nível da água embaixo (y do jogo). */
  water: number;
}

/** Galeria: o riacho passa por baixo da rua; cada boca fica onde o leito aparece. */
export interface Culvert {
  via: Via;
  nome: string;
  /** Largura do riacho (m). */
  width: number;
  /** Boca: posição, direção para fora (rad, ao longo do riacho) e nível da água (y do jogo). */
  mouths: { x: number; z: number; ang: number; level: number }[];
}

/** Polígono com furos: anéis de pontos [x0, z0, x1, z1, ...] no jogo. */
export type Rings = Float32Array[];

export interface Sidewalk {
  material: string;
  height: number;
  rings: Rings;
}

export interface Plate {
  piso: string;
  rings: Rings;
  /** Caixa do contorno externo (para testes rápidos). */
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface BlockData {
  sidewalks: Sidewalk[];
  plates: Plate[];
  /** Rampas nas pontas das calçadas novas. */
  rampas: Rampa[];
  /** Casas, árvores, postes, fios e muros (listas de inteiros do gerador; ver Buildings.ts). */
  props: PropSource | null;
}

export interface WaterBody {
  nome: string;
  /** Nível da água (y do jogo). */
  level: number;
  polys: Rings[];
}

export interface River {
  id: string;
  largura: number;
  /** Pontos do eixo (x, z) e o nível da água em cada um (y do jogo). */
  x: Float32Array;
  z: Float32Array;
  y: Float32Array;
  /** Cachoeira: entre estes dois pontos não há fita de água (ver natureza/Cachoeiras.ts). */
  corte?: [number, number];
}

export interface Region {
  id: string;
  nome: string;
  classe: string;
  cor: string;
  polys: Rings[];
}

export interface Green {
  nome: string;
  tipo: string;
  polys: Rings[];
}

/** Píer ou cais de madeira na lagoa (coordenadas do jogo). */
export interface Pier {
  id: string;
  nome: string;
  /** Onde sai da terra e para que lado vai (unitário). */
  x: number;
  z: number;
  dx: number;
  dz: number;
  /** Passarela: comprimento e largura; a ponta em T: largura e fundo (m). */
  comp: number;
  larg: number;
  teLarg: number;
  teComp: number;
  /** Altura das tábuas (y do jogo). */
  y: number;
}

/** A ilha da Lagoa da Messejana: o restaurante, o píer dela e o cais da margem. */
export interface Lagoa {
  /** Nível da água (y do jogo). */
  nivel: number;
  restaurante: { nome: string; x: number; z: number; w: number; d: number; varanda: number; y: number };
  pieres: Pier[];
}

/** Retângulo [x0, z0, x1, z1] no jogo. */
export type Rect = [number, number, number, number];

interface RawCity {
  origem: [number, number];
  y0: number;
  tamanho: [number, number];
  bloco: number;
  nbx: number;
  nbz: number;
  chao: { passo: number; nx: number; nz: number; tipos: string[] };
  prototipo: Rect[];
  regioes: { id: string; nome: string; classe: string; cor: string; a: number[][][] }[];
  vias: { id: string; nome: string; tipo: string; piso: string; regiao: string; pista: number; largura: number; calcada: boolean; velocidade: number; pts: number[]; cortes?: number[] }[];
  ilhas: { a: number[][]; h: number }[];
  rotatorias: { c: [number, number]; ro: number; ri: number; b: [number, number, number][] }[];
  pontes: { v: number; nome: string; s: [number, number, number, number]; y: number[]; hw: number; cw: number; cal: [string, number] | null; agua: number }[];
  galerias: { v: number; nome: string; l: number; bocas: [number, number, number, number][] }[];
  aguas: { nome: string; nivel: number; a: number[][][] }[];
  riachos: { id: string; largura: number; pts: [number, number, number][] }[];
  verdes: { nome: string; tipo: string; a: number[][][] }[];
  blocos: Record<
    string,
    {
      calcadas?: { m: string; h: number; a: number[][] }[];
      cruzamentos?: { p: string; a: number[][] }[];
      casas?: number[];
      arvores?: number[];
      postes?: number[];
      fios?: number[];
      muros?: number[];
    }
  >;
  casas_tab?: PropTable;
  lagoa?: {
    nivel: number;
    restaurante: { nome: string; x: number; z: number; w: number; d: number; varanda: number; y: number };
    pieres: { id: string; nome: string; x: number; z: number; dx: number; dz: number; comp: number; larg: number; te_larg: number; te_comp: number; y: number }[];
  };
}

const PEDESTRE = new Set(['calcadao', 'beco', 'trilha', 'caminho']);
/** Tamanho do arquivo quando o servidor não diz (só para a porcentagem da tela de carregar). */
const TAMANHO = 750_000;
/** Célula do índice de vias (m). */
const CELL = 20;
/** Metade da passagem que fica livre no meio de um beco (m). */
const MEIA_PASSAGEM = 0.65;

function b64(s: string): Uint8Array {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Conta rápida (FNV-1a) sobre uma amostra do arquivo do mapa. */
function assinatura(texto: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i += 7) h = Math.imul(h ^ texto.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}

/**
 * Portões abertos em muros depois que o mapa ficou pronto (de x0 a x1, num muro que corre de leste a oeste
 * em z). Fica aqui, e não no arquivo do mapa, para o jogo salvo continuar valendo.
 */
const PORTOES = [{ x0: -81, x1: -69, z: 110.8 }];
const POR_MURO = 7;

function abrePortoes(raw: RawCity): void {
  const tab = raw.casas_tab;
  if (!tab) return;
  const portao = tab.muros.indexOf('portao_garagem');
  for (const { x0, x1, z } of PORTOES) {
    const [X0, X1, Z] = [x0 + raw.origem[0], x1 + raw.origem[0], z + raw.origem[1]];
    const [i, j] = [Math.floor(X0 / raw.bloco), Math.floor(Z / raw.bloco)];
    const ms = raw.blocos[`${i},${j}`]?.muros;
    if (!ms) continue;
    // em decímetros, a partir do canto do bloco
    const [a, b, c] = [X0 - i * raw.bloco, X1 - i * raw.bloco, Z - j * raw.bloco].map((q) => Math.round(q * 10));
    for (let k = 0; k < ms.length; k += POR_MURO) {
      const [p, pz, q, qz, alto, cor, tipo] = ms.slice(k, k + POR_MURO);
      if (Math.max(Math.abs(pz - c), Math.abs(qz - c)) > 5 || Math.min(p, q) > a || Math.max(p, q) < b) continue;
      const em = (x: number) => Math.round(pz + ((qz - pz) * (x - p)) / (q - p));
      const [perto, longe] = p < q ? [a, b] : [b, a];
      // a folha de correr fica aberta, encostada no muro por dentro
      const verde = tab.cores.push('#2f5a49') - 1;
      ms.splice(k, POR_MURO, p, pz, perto, em(perto), alto, cor, tipo, longe, em(longe), q, qz, alto, cor, tipo, b + 2, em(b) + 4, b + 2 + (b - a), em(b) + 4, 22, verde, portao);
      break;
    }
  }
}

export class CityData {
  /** Origem do jogo na cidade (X, Z) e altura de referência Y0. */
  readonly ox: number;
  readonly oz: number;
  readonly y0: number;
  /** Tamanho da cidade (m) e grade do chão. */
  readonly width: number;
  readonly depth: number;
  readonly step: number;
  readonly nx: number;
  readonly nz: number;
  readonly blockSize: number;
  readonly nbx: number;
  readonly nbz: number;
  /** Alturas do chão (y do jogo), linha por linha de norte para sul. */
  readonly heights: Float32Array;
  /** Tipo de chão (bits 0-2), calçado (bit 3), região (bits 4-7). */
  readonly ground: Uint8Array;
  readonly vias: Via[] = [];
  readonly blocks = new Map<string, BlockData>();
  readonly islands: Island[] = [];
  readonly roundabouts: Roundabout[] = [];
  readonly bridges: Bridge[] = [];
  readonly culverts: Culvert[] = [];
  readonly waters: WaterBody[] = [];
  readonly rivers: River[] = [];
  readonly cachoeiras: Cachoeira[];
  readonly regions: Region[] = [];
  readonly greens: Green[] = [];
  /** Trecho do começo do jogo: aqui manda o Comeco.ts (a cidade só põe o chão). */
  readonly prototype: Rect[];
  /** Nomes dos telhados, fachadas, espécies, postes, fios e as cores das casas. */
  readonly propTable: PropTable | null;
  readonly lagoa: Lagoa | null;
  /** Índice: em cada célula de 20 m, os pares (via, amostra) que passam perto. */
  private index = new Map<number, number[]>();
  private icols: number;

  private constructor(
    raw: RawCity,
    chao: Uint8Array,
    /** Muda quando o mapa muda (o jogo salvo confere se os lugares ainda são os mesmos). */
    readonly assinatura: string,
  ) {
    this.ox = raw.origem[0];
    this.oz = raw.origem[1];
    this.y0 = raw.y0;
    this.width = raw.tamanho[0];
    this.depth = raw.tamanho[1];
    this.step = raw.chao.passo;
    this.nx = raw.chao.nx;
    this.nz = raw.chao.nz;
    this.blockSize = raw.bloco;
    this.nbx = raw.nbx;
    this.nbz = raw.nbz;
    const n = this.nx * this.nz;
    // alturas: int16 em cm, cada ponto guardado como diferença para o vizinho a oeste
    const dv = new DataView(chao.buffer, chao.byteOffset, chao.byteLength);
    this.heights = new Float32Array(n);
    for (let i = 0; i < this.nz; i++) {
      let acc = 0;
      for (let j = 0; j < this.nx; j++) {
        const k = i * this.nx + j;
        acc += dv.getInt16(k * 2, true);
        this.heights[k] = acc / 100 - this.y0;
      }
    }
    this.ground = chao.slice(n * 2, n * 3);
    this.prototype = raw.prototipo.map(([a, b, c, d]) => [a - this.ox, b - this.oz, c - this.ox, d - this.oz] as Rect);
    this.propTable = raw.casas_tab ?? null;
    const lg = raw.lagoa;
    this.lagoa = lg
      ? {
          nivel: lg.nivel - this.y0,
          restaurante: { ...lg.restaurante, x: lg.restaurante.x - this.ox, z: lg.restaurante.z - this.oz, y: lg.restaurante.y - this.y0 },
          pieres: lg.pieres.map((p) => ({ id: p.id, nome: p.nome, x: p.x - this.ox, z: p.z - this.oz, dx: p.dx, dz: p.dz, comp: p.comp, larg: p.larg, teLarg: p.te_larg, teComp: p.te_comp, y: p.y - this.y0 })),
        }
      : null;

    for (const r of raw.regioes) this.regions.push({ id: r.id, nome: r.nome, classe: r.classe, cor: r.cor, polys: r.a.map((p) => this.rings(p)) });
    for (const v of raw.verdes) this.greens.push({ nome: v.nome, tipo: v.tipo, polys: v.a.map((p) => this.rings(p)) });
    for (const a of raw.aguas) this.waters.push({ nome: a.nome, level: a.nivel - this.y0, polys: a.a.map((p) => this.rings(p)) });
    for (const r of raw.riachos) {
      const m = r.pts.length;
      const rv: River = { id: r.id, largura: r.largura, x: new Float32Array(m), z: new Float32Array(m), y: new Float32Array(m) };
      r.pts.forEach(([x, z, y], i) => {
        rv.x[i] = x / 10 - this.ox;
        rv.z[i] = z / 10 - this.oz;
        rv.y[i] = y / 100 - this.y0;
      });
      this.rivers.push(rv);
    }
    // antes das ruas e das pontes, que se apoiam no chão
    this.cachoeiras = esculpe(this);
    for (const il of raw.ilhas) {
      const rings = this.rings(il.a);
      const o = rings[0];
      let cx = 0;
      let cz = 0;
      for (let i = 0; i < o.length; i += 2) {
        cx += o[i];
        cz += o[i + 1];
      }
      const n = o.length / 2 || 1;
      this.islands.push({ rings, height: il.h / 100, cx: cx / n, cz: cz / n, central: il.h >= 30 });
    }
    for (const r of raw.rotatorias ?? []) {
      this.roundabouts.push({
        x: r.c[0] / 10 - this.ox,
        z: r.c[1] / 10 - this.oz,
        ro: r.ro / 10,
        ri: r.ri / 10,
        arms: r.b.map(([a, h, ws]) => ({ ang: a / 1000, half: h / 10, splitter: ws / 10 })),
      });
    }
    // gota que avança para dentro da roda (a rua dela chega torta): empurra para fora, até a borda
    for (const il of this.islands) {
      if (il.central) continue;
      const r = this.roundabouts.find((q) => Math.hypot(q.x - il.cx, q.z - il.cz) < q.ro + 26);
      if (!r) continue;
      const o = il.rings[0];
      let perto = Infinity;
      for (let i = 0; i < o.length; i += 2) perto = Math.min(perto, Math.hypot(o[i] - r.x, o[i + 1] - r.z));
      const falta = r.ro + 0.5 - perto;
      if (falta <= 0.2) continue;
      const l = Math.hypot(il.cx - r.x, il.cz - r.z);
      const [dx, dz] = [((il.cx - r.x) / l) * falta, ((il.cz - r.z) / l) * falta];
      for (const a of il.rings) for (let i = 0; i < a.length; i += 2) [a[i], a[i + 1]] = [a[i] + dx, a[i + 1] + dz];
      il.cx += dx;
      il.cz += dz;
    }
    for (const [k, b] of Object.entries(raw.blocos)) {
      this.blocks.set(k, {
        rampas: [],
        sidewalks: (b.calcadas ?? []).map((c) => ({ material: c.m, height: c.h, rings: this.rings(c.a) })),
        plates: (b.cruzamentos ?? []).map((c) => {
          const rings = this.rings(c.a);
          const o = rings[0];
          let minX = Infinity;
          let maxX = -Infinity;
          let minZ = Infinity;
          let maxZ = -Infinity;
          for (let i = 0; i < o.length; i += 2) {
            minX = Math.min(minX, o[i]);
            maxX = Math.max(maxX, o[i]);
            minZ = Math.min(minZ, o[i + 1]);
            maxZ = Math.max(maxZ, o[i + 1]);
          }
          return { piso: c.p, rings, minX, maxX, minZ, maxZ };
        }),
        props: b.casas || b.arvores || b.postes || b.muros ? { casas: b.casas, arvores: b.arvores, postes: b.postes, fios: b.fios, muros: b.muros } : null,
      });
    }
    for (const v of raw.vias) this.vias.push(this.resample(v));
    for (const v of this.vias) abreCalcada(v);
    preparaLazer(this);
    preparaCampo(this);
    for (const p of raw.pontes ?? []) {
      const via = this.vias[p.v];
      const b: Bridge = {
        via,
        nome: p.nome,
        s0: p.s[0] / 10,
        sa: p.s[1] / 10,
        sb: p.s[2] / 10,
        s1: p.s[3] / 10,
        ys: Float32Array.from(p.y, (y) => y / 100 - this.y0),
        half: p.hw / 10,
        roadHalf: p.cw / 20,
        sidewalk: p.cal ? { material: p.cal[0], height: p.cal[1] / 100 } : null,
        water: p.agua / 100 - this.y0,
      };
      via.bridges.push(b);
      via.bridges.sort((a, c) => a.s0 - c.s0);
      this.bridges.push(b);
    }
    for (const g of raw.galerias ?? []) {
      this.culverts.push({
        via: this.vias[g.v],
        nome: g.nome,
        width: g.l / 10,
        mouths: g.bocas.map(([x, z, a, y]) => ({ x: x / 10 - this.ox, z: z / 10 - this.oz, ang: a / 1000, level: y / 100 - this.y0 })),
      });
    }
    this.icols = Math.ceil(this.width / CELL) + 1;
    this.buildIndex();
    poeCalcadas(this);
    abreEspaco(this);
    plantaMata(this);
  }

  static async load(url: string, onProgress?: (frac: number) => void): Promise<CityData> {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`não achei o mapa da cidade (${res.status})`);
    const total = Number(res.headers.get('content-length')) || TAMANHO;
    let text: string;
    if (res.body && onProgress) {
      const reader = res.body.getReader();
      const parts: Uint8Array[] = [];
      let got = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value);
        got += value.length;
        onProgress(Math.min(1, got / total));
      }
      const all = new Uint8Array(got);
      let o = 0;
      for (const p of parts) {
        all.set(p, o);
        o += p.length;
      }
      text = new TextDecoder().decode(all);
    } else text = await res.text();
    const pack = JSON.parse(text) as { formato: string; chao: string; mapa: string };
    const chao = gunzipSync(b64(pack.chao));
    const raw = JSON.parse(new TextDecoder().decode(gunzipSync(b64(pack.mapa)))) as RawCity;
    abrePortoes(raw);
    aplicaMarcos(raw.blocos, raw.bloco, raw.origem[0], raw.origem[1], raw.y0);
    aplicaPostos(raw.blocos, raw.bloco, raw.origem[0], raw.origem[1], raw.y0);
    aplicaOficinas(raw.blocos, raw.bloco, raw.origem[0], raw.origem[1]);
    aplicaLojas(raw.blocos, raw.bloco, raw.origem[0], raw.origem[1]);
    encurtaTrilhas(raw);
    return new CityData(raw, chao, assinatura(text));
  }

  /** Anéis em decímetros (cada ponto como diferença do anterior) -> coordenadas do jogo. */
  private rings(a: number[][]): Rings {
    return a.map((r) => {
      const out = new Float32Array(r.length);
      let x = 0;
      let z = 0;
      for (let i = 0; i < r.length; i += 2) {
        x += r[i];
        z += r[i + 1];
        out[i] = x / 10 - this.ox;
        out[i + 1] = z / 10 - this.oz;
      }
      return out;
    });
  }

  private resample(v: RawCity['vias'][number]): Via {
    const px: number[] = [];
    const pz: number[] = [];
    let x = 0;
    let z = 0;
    for (let i = 0; i < v.pts.length; i += 2) {
      x += v.pts[i];
      z += v.pts[i + 1];
      px.push(x / 10 - this.ox);
      pz.push(z / 10 - this.oz);
    }
    // amostras a cada ~2,5 m, sempre incluindo os vértices (curvas fechadas ficam certas)
    const ox: number[] = [px[0]];
    const oz: number[] = [pz[0]];
    for (let i = 1; i < px.length; i++) {
      const l = Math.hypot(px[i] - px[i - 1], pz[i] - pz[i - 1]);
      const n = Math.max(1, Math.ceil(l / 2.5));
      for (let k = 1; k <= n; k++) {
        ox.push(px[i - 1] + ((px[i] - px[i - 1]) * k) / n);
        oz.push(pz[i - 1] + ((pz[i] - pz[i - 1]) * k) / n);
      }
    }
    const m = ox.length;
    const out: Via = {
      id: v.id,
      nome: v.nome,
      tipo: v.tipo,
      piso: v.piso,
      regiao: v.regiao,
      pista: v.pista,
      asfalto: v.pista,
      largura: v.largura,
      calcada: v.calcada,
      velocidade: v.velocidade,
      x: new Float32Array(ox),
      z: new Float32Array(oz),
      s: new Float32Array(m),
      dx: new Float32Array(m),
      dz: new Float32Array(m),
      pedestre: PEDESTRE.has(v.tipo),
      cuts: Float32Array.from(v.cortes ?? [], (c) => c / 10),
      bridges: [],
    };
    for (let i = 1; i < m; i++) out.s[i] = out.s[i - 1] + Math.hypot(ox[i] - ox[i - 1], oz[i] - oz[i - 1]);
    for (let i = 0; i < m; i++) {
      const a = Math.max(0, i - 1);
      const b = Math.min(m - 1, i + 1);
      let dx = ox[b] - ox[a];
      let dz = oz[b] - oz[a];
      const l = Math.hypot(dx, dz) || 1;
      dx /= l;
      dz /= l;
      out.dx[i] = dx;
      out.dz[i] = dz;
    }
    return out;
  }

  private cellKey(cx: number, cz: number): number {
    return cz * this.icols + cx;
  }

  private buildIndex(): void {
    this.vias.forEach((v, vi) => {
      const r = v.largura / 2 + 3;
      for (let i = 0; i < v.x.length - 1; i++) {
        const x0 = Math.min(v.x[i], v.x[i + 1]) - r + this.ox;
        const x1 = Math.max(v.x[i], v.x[i + 1]) + r + this.ox;
        const z0 = Math.min(v.z[i], v.z[i + 1]) - r + this.oz;
        const z1 = Math.max(v.z[i], v.z[i + 1]) + r + this.oz;
        for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++) {
          for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) {
            const k = this.cellKey(cx, cz);
            let list = this.index.get(k);
            if (!list) this.index.set(k, (list = []));
            list.push(vi, i);
          }
        }
      }
    });
  }

  // ------------------------------------------------------------------ consultas

  /** Altura do chão (y do jogo), com a mesma triangulação da malha e da física. */
  heightAt(x: number, z: number): number {
    const fx = Math.min(this.nx - 1.0001, Math.max(0, (x + this.ox) / this.step));
    const fz = Math.min(this.nz - 1.0001, Math.max(0, (z + this.oz) / this.step));
    const j = Math.floor(fx);
    const i = Math.floor(fz);
    const tx = fx - j;
    const tz = fz - i;
    const k = i * this.nx + j;
    const h = this.heights;
    const h00 = h[k];
    const h01 = h[k + 1];
    const h10 = h[k + this.nx];
    const h11 = h[k + this.nx + 1];
    // diagonal de (j, i+1) a (j+1, i), como a do campo de alturas do Rapier
    if (tx + tz <= 1) return h00 + tx * (h01 - h00) + tz * (h10 - h00);
    return h11 + (1 - tx) * (h10 - h11) + (1 - tz) * (h01 - h11);
  }

  /** Normal do chão (diferenças centrais na grade). */
  normalAt(x: number, z: number, out: { x: number; y: number; z: number }): void {
    const e = this.step;
    const dx = this.heightAt(x + e, z) - this.heightAt(x - e, z);
    const dz = this.heightAt(x, z + e) - this.heightAt(x, z - e);
    const l = Math.hypot(dx, 2 * e, dz);
    out.x = -dx / l;
    out.y = (2 * e) / l;
    out.z = -dz / l;
  }

  /** Byte do chão no ponto da grade mais perto. */
  groundByte(x: number, z: number): number {
    const j = Math.round(Math.min(this.nx - 1, Math.max(0, (x + this.ox) / this.step)));
    const i = Math.round(Math.min(this.nz - 1, Math.max(0, (z + this.oz) / this.step)));
    return this.ground[i * this.nx + j];
  }

  groundType(x: number, z: number): GroundType {
    return GROUND_TYPES[this.groundByte(x, z) & 7];
  }

  regionAt(x: number, z: number): Region | null {
    const r = this.groundByte(x, z) >> 4;
    return r > 0 ? this.regions[r - 1] ?? null : null;
  }

  /** Dentro do trecho do começo do jogo? */
  inPrototype(x: number, z: number, margin = 0): boolean {
    for (const [x0, z0, x1, z1] of this.prototype) {
      if (x >= x0 - margin && x <= x1 + margin && z >= z0 - margin && z <= z1 + margin) return true;
    }
    return false;
  }

  /** Ponto do eixo da via em s (m): posição e direção. */
  viaPoint(v: Via, s: number, out: { x: number; z: number; dx: number; dz: number }): void {
    const n = v.s.length;
    let lo = 0;
    let hi = n - 1;
    if (s <= 0) hi = 1;
    else if (s >= v.s[n - 1]) lo = n - 2;
    else {
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (v.s[mid] <= s) lo = mid;
        else hi = mid;
      }
    }
    hi = lo + 1;
    const len = v.s[hi] - v.s[lo] || 1;
    const t = Math.max(0, Math.min(1, (s - v.s[lo]) / len));
    out.x = v.x[lo] + (v.x[hi] - v.x[lo]) * t;
    out.z = v.z[lo] + (v.z[hi] - v.z[lo]) * t;
    let dx = v.dx[lo] + (v.dx[hi] - v.dx[lo]) * t;
    let dz = v.dz[lo] + (v.dz[hi] - v.dz[lo]) * t;
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    out.dx = dx;
    out.dz = dz;
  }

  /** Altura da pista de uma ponte da via em s (y do jogo), ou null fora das pontes. */
  deckY(v: Via, s: number): number | null {
    for (const b of v.bridges) {
      if (s < b.s0 || s > b.s1) continue;
      const K = b.ys.length - 1;
      const f = ((s - b.s0) / (b.s1 - b.s0 || 1)) * K;
      const k = Math.min(K - 1, Math.max(0, Math.floor(f)));
      return b.ys[k] + (b.ys[k + 1] - b.ys[k]) * Math.min(1, Math.max(0, f - k));
    }
    return null;
  }

  /** Fora da cidade? */
  outside(x: number, z: number, margin = 0): boolean {
    const X = x + this.ox;
    const Z = z + this.oz;
    return X < margin || Z < margin || X > this.width - margin || Z > this.depth - margin;
  }

  /**
   * Via mais perto do ponto (até a borda da calçada): devolve a via, a distância ao eixo e a
   * posição ao longo dela; null se não houver nenhuma.
   */
  viaAt(x: number, z: number, extra = 0): { via: Via; d: number; s: number } | null {
    const k = this.cellKey(Math.floor((x + this.ox) / CELL), Math.floor((z + this.oz) / CELL));
    const list = this.index.get(k);
    if (!list) return null;
    let best: { via: Via; d: number; s: number } | null = null;
    let bestN = Infinity;
    for (let n = 0; n < list.length; n += 2) {
      const v = this.vias[list[n]];
      const i = list[n + 1];
      const ax = v.x[i];
      const az = v.z[i];
      const bx = v.x[i + 1];
      const bz = v.z[i + 1];
      const ex = bx - ax;
      const ez = bz - az;
      const l2 = ex * ex + ez * ez || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2));
      const d = Math.hypot(x - (ax + ex * t), z - (az + ez * t));
      const half = v.largura / 2 + extra;
      if (d > half) continue;
      // normalizada pela largura: a pista de uma rua estreita ganha da calçada de uma larga
      const dn = d / Math.max(0.5, v.pista / 2 || v.largura / 2);
      if (dn < bestN) {
        bestN = dn;
        best = { via: v, d, s: v.s[i] + (v.s[i + 1] - v.s[i]) * t };
      }
    }
    return best;
  }

  /** Piso do cruzamento (placa) no ponto, ou null. */
  plateAt(x: number, z: number): string | null {
    const bx = Math.floor((x + this.ox) / this.blockSize);
    const bz = Math.floor((z + this.oz) / this.blockSize);
    const b = this.blocks.get(`${bx},${bz}`);
    if (!b) return null;
    for (const p of b.plates) {
      if (x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ && pointInRings(p.rings, x, z)) return p.piso;
    }
    return null;
  }

  /** Bloco do ponto (chave de `blocks`) e o retângulo de um bloco, no jogo. */
  blocoDe(x: number, z: number): string {
    return `${Math.floor((x + this.ox) / this.blockSize)},${Math.floor((z + this.oz) / this.blockSize)}`;
  }
  blockRect(key: string): Rect {
    const [x, z] = this.blockOrigin(...(key.split(',').map(Number) as [number, number]));
    return [x, z, x + this.blockSize, z + this.blockSize];
  }

  /** O ponto está em cima de alguma calçada desenhada? */
  calcadaEm(x: number, z: number): boolean {
    return !!this.blocks.get(this.blocoDe(x, z))?.sidewalks.some((c) => pointInRings(c.rings, x, z));
  }

  /** O ponto está na pista de alguma via de carro? */
  onCarriageway(x: number, z: number): boolean {
    return this.pistaPerto(x, z);
  }

  /** O ponto está na pista de alguma via de carro, ou a menos de `folga` metros dela? (`menos`: esta não conta) */
  pistaPerto(x: number, z: number, folga = 0, menos?: Via): boolean {
    const list = this.index.get(this.cellKey(Math.floor((x + this.ox) / CELL), Math.floor((z + this.oz) / CELL)));
    if (!list) return false;
    for (let n = 0; n < list.length; n += 2) {
      const v = this.vias[list[n]];
      if (v.pedestre || v === menos) continue;
      const i = list[n + 1];
      const ax = v.x[i];
      const az = v.z[i];
      const ex = v.x[i + 1] - ax;
      const ez = v.z[i + 1] - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1)));
      if (Math.hypot(x - (ax + ex * t), z - (az + ez * t)) < v.pista / 2 + folga) return true;
    }
    return false;
  }

  /** Altura de quem pisa aqui: em cima da calçada (15 cm) ou no chão desenhado sobre o relevo. */
  pisoEm(x: number, z: number): number {
    const v = this.viaAt(x, z);
    return this.heightAt(x, z) + (v?.via.calcada && !v.via.pedestre && !this.onCarriageway(x, z) ? 0.15 : 0.05);
  }

  /** Dá para pôr um degrau aqui? Não na pista dos carros nem no meio de um beco (sobra passagem para gente). */
  livreParaDegrau(x: number, z: number): boolean {
    if (this.onCarriageway(x, z)) return false;
    const n = this.viaAt(x, z);
    return !n || !n.via.pedestre || n.d > MEIA_PASSAGEM;
  }

  /** Lagoa, lago, mar ou riacho no ponto: devolve o nível da água (y do jogo) ou null. */
  waterLevelAt(x: number, z: number): number | null {
    // água (7) ou areia (5): perto da beira do mar o fundo é de areia
    const t = this.groundByte(x, z) & 7;
    if (t !== 7 && t !== 5) return null;
    for (const w of this.waters) {
      for (const p of w.polys) if (pointInRings(p, x, z)) return w.level;
    }
    let best: number | null = null;
    let bd = Infinity;
    for (const r of this.rivers) {
      for (let i = 0; i < r.x.length; i++) {
        const d = Math.hypot(r.x[i] - x, r.z[i] - z);
        if (d < bd && d < r.largura + 6) {
          bd = d;
          best = r.y[i];
        }
      }
    }
    return best;
  }

  /** Blocos de 250 m que tocam o círculo (raio em m) em volta do ponto. */
  blocksNear(x: number, z: number, radius: number): { bx: number; bz: number; d: number }[] {
    const X = x + this.ox;
    const Z = z + this.oz;
    const out: { bx: number; bz: number; d: number }[] = [];
    const B = this.blockSize;
    for (let bz = 0; bz < this.nbz; bz++) {
      for (let bx = 0; bx < this.nbx; bx++) {
        const dx = Math.max(bx * B - X, 0, X - (bx + 1) * B);
        const dz = Math.max(bz * B - Z, 0, Z - (bz + 1) * B);
        const d = Math.hypot(dx, dz);
        if (d <= radius) out.push({ bx, bz, d });
      }
    }
    return out.sort((a, b) => a.d - b.d);
  }

  /** Canto noroeste de um bloco, no jogo. */
  blockOrigin(bx: number, bz: number): [number, number] {
    return [bx * this.blockSize - this.ox, bz * this.blockSize - this.oz];
  }
}

/** Nome da via para mostrar (sem o número que separa trechos de mesmo nome: "Beco do Gato 2"). */
export function nomeDaVia(v: Via): string {
  return v.nome.replace(/\s+\d+$/, '');
}

/** Ponto dentro de um polígono com furos (regra par-ímpar). */
export function pointInRings(rings: Rings, x: number, z: number): boolean {
  let inside = false;
  for (const r of rings) {
    const n = r.length / 2;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const xi = r[i * 2];
      const zi = r[i * 2 + 1];
      const xj = r[j * 2];
      const zj = r[j * 2 + 1];
      if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    }
  }
  return inside;
}
