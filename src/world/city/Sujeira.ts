import { chave } from '../../visual/nivel';
import * as THREE from 'three';
import type { City } from './City';
import type { Via } from './CityData';
import { comLuz } from './luz';
import { MURO_REC } from './muros';
import { murosAbertos } from './placas';
import { casasComPorta } from './portas';
import { AO_LADO, FIGURA, folha, type Figura } from './sujeira-figuras';

/**
 * Rua com cara de usada: remendos, rachaduras, óleo, areia, folhas e papel no chão; reboco caído,
 * cartazes e recados pintados nos muros. Cada marca é um retângulo colado na superfície, e todas as
 * que estão perto saem numa chamada de desenho só. O lugar de cada uma vem de um sorteio com semente:
 * é sempre a mesma marca no mesmo lugar.
 */

type V3 = [number, number, number];
/** Uma marca: meio, meio lado de comprido, meio lado de alto e a figura. */
interface Marca {
  p: V3;
  u: V3;
  v: V3;
  fig: Figura;
  /** Clareia ou escurece. */
  k: number;
}

type Jeito = 'pobre' | 'centro' | 'praia' | 'fabrica' | 'chique' | 'comum' | 'roca';
const JEITO: Record<string, Jeito> = {
  vilanova: 'pobre', morro: 'pobre', esperanca: 'pobre', centro: 'centro', praia: 'praia', industrial: 'fabrica', distrito: 'fabrica', alto: 'chique', jardim: 'chique', lagoa: 'chique',
  residencial: 'comum', palmeiras: 'comum', publica: 'comum', rural: 'roca', mata: 'roca', serra: 'roca',
};

/** De quantos em quantos metros de rua há uma marca na pista e na calçada, e o que costuma ser (com o peso). */
const PISTA: Record<Jeito, [number, [Figura, number][]]> = {
  pobre: [5.5, [['trinca', 5], ['trinca2', 4], ['remendo', 4], ['remendo2', 4], ['oleo', 2], ['agua', 1], ['bueiro', 1]]],
  centro: [6, [['oleo', 4], ['remendo', 4], ['trinca', 2], ['bueiro', 2], ['pneu', 2]]],
  praia: [6, [['areia', 7], ['trinca', 2], ['bueiro', 1], ['oleo', 1]]],
  fabrica: [6.5, [['oleo', 5], ['pneu', 5], ['trinca2', 3], ['remendo', 3], ['remendo2', 2]]],
  chique: [18, [['bueiro', 2], ['remendo', 1], ['folhas', 2]]],
  comum: [9, [['trinca', 3], ['remendo', 3], ['oleo', 2], ['bueiro', 2], ['trinca2', 2]]],
  roca: [11, [['trinca2', 4], ['terra', 4], ['remendo2', 3], ['pneu', 1]]],
};
const CALCADA: Record<Jeito, [number, [Figura, number][]]> = {
  pobre: [5, [['papel', 4], ['lixo', 4], ['trinca', 4], ['mato', 4], ['folhas', 2], ['agua', 1]]],
  centro: [6, [['papel', 5], ['lixo', 3], ['chiclete', 5], ['trinca', 2], ['agua', 1]]],
  praia: [4, [['areia', 9], ['folhas', 2], ['papel', 1], ['lixo', 1]]],
  fabrica: [8, [['mato', 5], ['oleo', 2], ['trinca', 4], ['terra', 2], ['lixo', 1]]],
  chique: [10, [['folhas', 6], ['mato', 1]]],
  comum: [8, [['folhas', 4], ['trinca', 3], ['mato', 3], ['papel', 2]]],
  roca: [8, [['terra', 6], ['mato', 6], ['folhas', 2]]],
};
/** Marcas a cada tantos metros de muro. */
const MURO: Record<Jeito, [number, [Figura, number][]]> = {
  pobre: [6, [['reboco', 5], ['reboco2', 5], ['escorrido', 4], ['cartazFesta', 2], ['cartazRasgado', 2], ['recadoGeladinho', 1], ['recadoVende', 1], ['recadoGaragem', 1], ['cartazOuro', 1]]],
  centro: [2.4, [['cartazFesta', 5], ['cartazRasgado', 6], ['cartazOuro', 4], ['cartazCirco', 3], ['escorrido', 3], ['reboco', 2]]],
  praia: [12, [['escorrido', 3], ['reboco2', 2], ['cartazCirco', 2], ['recadoAluga', 1]]],
  fabrica: [7, [['escorrido', 6], ['reboco', 3], ['cartazRasgado', 2], ['recadoGaragem', 1]]],
  chique: [40, [['escorrido', 1]]],
  comum: [12, [['escorrido', 4], ['reboco2', 3], ['cartazCirco', 1], ['recadoVende', 1], ['recadoGaragem', 1]]],
  roca: [14, [['escorrido', 4], ['reboco', 4], ['recadoVende', 1]]],
};
/** Meia largura e meia altura (m) de cada figura, e quanto o tamanho varia. */
const TAM: Record<Figura, [number, number, number]> = {
  trinca: [1.2, 1.2, 0.4], trinca2: [1.5, 1.1, 0.4], remendo: [1.1, 0.8, 0.5], remendo2: [0.9, 0.9, 0.5], oleo: [0.55, 0.55, 0.5], agua: [0.9, 0.6, 0.4], bueiro: [0.36, 0.36, 0],
  areia: [1.3, 0.8, 0.4], terra: [1.4, 0.8, 0.4], folhas: [0.8, 0.8, 0.3], papel: [0.5, 0.5, 0.2], lixo: [0.5, 0.5, 0.2], pneu: [2.2, 1.1, 0.3], mato: [0.5, 0.25, 0.4], chiclete: [0.6, 0.6, 0.2],
  reboco: [0.7, 0.55, 0.5], reboco2: [0.55, 0.7, 0.5], escorrido: [0.7, 0.8, 0.3], cartazFesta: [0.42, 0.6, 0.05], cartazRasgado: [0.45, 0.6, 0.1], cartazOuro: [0.35, 0.5, 0.05], cartazCirco: [0.45, 0.62, 0.05],
  recadoGeladinho: [1.0, 0.5, 0.1], recadoVende: [1.0, 0.5, 0.1], recadoGaragem: [1.05, 0.52, 0.1], recadoAluga: [1.0, 0.5, 0.1],
  nomes: [0.75, 0.5, 0], lixoNao: [1.5, 0.75, 0], buraco: [0.85, 0.65, 0],
};

/** Frentes que podem ter papel colado ou reboco caído (posto, igreja e galpão não). */
const COMUNS = new Set(['casa', 'garagem', 'comercio', 'portao', 'predio', 'cega', 'vitrine']);

/** O que o vento junta nos cantos. */
const JUNTA = new Set<Figura>(['areia', 'terra', 'folhas']);

const MAX = 1400;
const PT = { x: 0, z: 0, dx: 0, dz: 0 };

export class Sujeira {
  private prontas = new Map<string, Marca[]>();
  private geo = new THREE.InstancedBufferGeometry();
  private aP = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private aU = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
  private aV = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
  private aUv = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private em = new THREE.Vector2(1e9, 0);
  private extra: Marca[] = [];

  constructor(
    scene: THREE.Scene,
    private city: City,
    private raio: number,
  ) {
    const g = this.geo;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('iP', this.aP);
    g.setAttribute('iU', this.aU);
    g.setAttribute('iV', this.aV);
    g.setAttribute('iUv', this.aUv);
    g.instanceCount = 0;
    const m = new THREE.Mesh(g, this.material());
    m.name = 'sujeira';
    // (as marcas mudam de lugar com quem joga: quem esconde o que está longe não mexe nelas)
    m.userData.sempre = true;
    m.frustumCulled = false;
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    m.renderOrder = 1;
    scene.add(m);
  }

  private material(): THREE.MeshLambertMaterial {
    const m = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false });
    m.polygonOffset = true;
    m.polygonOffsetFactor = -3;
    m.polygonOffsetUnits = -8;
    const tex = folha();
    m.onBeforeCompile = (sh) => {
      sh.uniforms.tSuj = { value: tex };
      sh.uniforms.uRaio = { value: this.raio };
      comLuz(sh, 'folha');
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 iP;\nattribute vec3 iU;\nattribute vec3 iV;\nattribute vec4 iUv;\nvarying vec2 vSuj;\nvarying float vK;')
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(cross(iU, iV));')
        .replace('vWp = position;\nvWn = normal;', 'transformed = iP.xyz + iU * position.x + iV * position.y;\nvWp = transformed;\nvWn = normalize(cross(iU, iV));\nvSuj = iUv.xy + iUv.zw * (position.xy * 0.5 + 0.5);\nvK = iP.w;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D tSuj;\nuniform float uRaio;\nvarying vec2 vSuj;\nvarying float vK;')
        .replace('#include <map_fragment>', 'vec4 sj = texture2D(tSuj, vSuj);\ndiffuseColor.rgb *= sj.rgb * vK;\ndiffuseColor.a *= sj.a * (1.0 - smoothstep(uRaio * 0.72, uRaio * 0.96, distance(vWp.xz, cameraPosition.xz)));\nif (diffuseColor.a < 0.02) discard;');
    };
    m.customProgramCacheKey = () => chave('cidade-sujeira');
    return m;
  }

  /** Marca fora do sorteio (os detalhes únicos). `u` é para onde ela se lê. */
  poe(fig: Figura, p: V3, u: V3, v: V3, k = 1): void {
    const [a, b] = TAM[fig];
    this.extra.push({ fig, p, u: [u[0] * a, u[1] * a, u[2] * a], v: [v[0] * b, v[1] * b, v[2] * b], k });
    this.em.x = 1e9;
  }

  /** Quem joga andou: escolhe de novo as marcas de perto. */
  update(x: number, z: number): void {
    if (Math.hypot(x - this.em.x, z - this.em.y) < 14) return;
    this.em.set(x, z);
    const R = this.raio + 14;
    let n = 0;
    const usa = (l: Marca[]) => {
      for (const q of l) {
        if (n >= MAX) return;
        if (Math.abs(q.p[0] - x) > R || Math.abs(q.p[2] - z) > R || (q.p[0] - x) ** 2 + (q.p[2] - z) ** 2 > R * R) continue;
        this.aP.setXYZW(n, q.p[0], q.p[1], q.p[2], q.k);
        this.aU.setXYZ(n, ...q.u);
        this.aV.setXYZ(n, ...q.v);
        const [c, l, w, h] = FIGURA[q.fig];
        const e = 0.5 / (AO_LADO * 128);
        this.aUv.setXYZW(n, c / AO_LADO + e, 1 - (l + h) / AO_LADO + e, w / AO_LADO - 2 * e, h / AO_LADO - 2 * e);
        n++;
      }
    };
    usa(this.extra);
    const d = this.city.data;
    // só os blocos já montados, um novo por vez
    let novo = false;
    for (const b of d.blocksNear(x, z, R)) {
      const key = `${b.bx},${b.bz}`;
      let l = this.prontas.get(key);
      if (!l) {
        if (novo) {
          this.em.x = 1e9;
          continue;
        }
        novo = true;
        this.prontas.set(key, (l = this.sorteia(key)));
      }
      usa(l);
    }
    this.geo.instanceCount = n;
    for (const a of [this.aP, this.aU, this.aV, this.aUv]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, n * a.itemSize);
      a.needsUpdate = true;
    }
  }

  private sorteia(key: string): Marca[] {
    const d = this.city.data;
    const [x0, z0, x1, z1] = d.blockRect(key);
    const out: Marca[] = [];
    let sem = 7;
    for (const c of key) sem = (Math.imul(sem, 31) + c.charCodeAt(0)) >>> 0;
    const r = (): number => {
      sem = (sem + 0x6d2b79f5) >>> 0;
      let t = sem;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const tira = (l: [Figura, number][]): Figura => {
      let s = r() * l.reduce((a, q) => a + q[1], 0);
      for (const [f, w] of l) if ((s -= w) <= 0) return f;
      return l[0][0];
    };
    const dentro = (x: number, z: number) => x >= x0 && x < x1 && z >= z0 && z < z1;
    d.vias.forEach((v, vi) => {
      const j = JEITO[v.regiao] ?? 'comum';
      const L = v.s[v.s.length - 1];
      let toca = false;
      for (let i = 0; i < v.x.length && !toca; i += 4) toca = v.x[i] > x0 - 12 && v.x[i] < x1 + 12 && v.z[i] > z0 - 12 && v.z[i] < z1 + 12;
      if (!toca) return;
      if (!v.pedestre && v.piso.startsWith('asfalto')) {
        const [passo, l] = PISTA[j];
        for (let s = r() * passo; s < L; s += passo * (0.4 + r() * 1.2)) {
          const f = tira(l);
          const [q, a, k] = [r(), r(), r()];
          // (areia, terra e folha o vento junta no meio-fio)
          const o = JUNTA.has(f) ? (q < 0.5 ? -1 : 1) * (v.pista / 2 - 0.62) : (q - 0.5) * (v.pista - 2.6);
          d.viaPoint(v, s, PT);
          if (dentro(PT.x + PT.dz * o, PT.z - PT.dx * o)) this.naPista(out, v, vi, s, o, f, a, k);
        }
      }
      const larg = (v.largura - v.pista) / 2;
      if (v.calcada && !v.pedestre && larg > 0.9) {
        const [passo, l] = CALCADA[j];
        for (const lado of [-1, 1]) {
          for (let s = r() * passo; s < L; s += passo * (0.4 + r() * 1.2)) {
            const f = tira(l);
            const [q, a, k] = [r(), r(), r()];
            // mato e areia se juntam nos cantos: rente ao meio-fio ou ao muro
            const beira = f === 'mato' || JUNTA.has(f);
            const [ta, tb, tv] = TAM[f];
            const e = Math.min(1, (larg / 2 - 0.08) / tb) * (1 - tv * k * 0.6);
            const folga = larg / 2 - tb * e;
            const o = lado * ((v.pista + v.largura) / 4 + folga * (beira ? (q < 0.5 ? -0.98 : 0.98) : q * 1.9 - 0.95));
            d.viaPoint(v, s, PT);
            const [x, z, ux, uz] = [PT.x + PT.dz * o, PT.z - PT.dx * o, PT.dx, PT.dz];
            if (!dentro(x, z) || d.inPrototype(x, z)) continue;
            const c = beira ? (a < 0.5 ? 0 : Math.PI) : a * 6.28;
            const [gx, gz] = beira ? [ux, uz] : [Math.cos(c), Math.sin(c)];
            const [A, B] = [beira ? ta * (1 - tv * k * 0.6) : tb * e, tb * e];
            // o retângulo inteiro tem de estar em cima da calçada, longe da ponte
            if (![[A, 0], [-A, 0], [0, B], [0, -B], [0, 0]].every(([m, n]) => d.calcadaEm(x + gx * m - gz * n, z + gz * m + gx * n))) continue;
            out.push(this.noChao(x, z, gx, gz, A, B, f, 0.86 + k * 0.2, (px, pz) => d.heightAt(px, pz) + 0.165));
          }
        }
      }
    });
    const colaNaParede = (f: Figura, x: number, y: number, z: number, [nx, nz]: number[], sai: number, A: number, B: number, t: number) => {
      // (quem olha para o muro lê para a esquerda da normal)
      out.push({ fig: f, k: 0.9 + r() * 0.12, p: [x + nx * sai, y, z + nz * sai], u: [nz * A, t * A, -nx * A], v: [-nz * t * B, B, nx * t * B] });
    };
    /** Marcas ao longo de uma parede que começa em `a`, vai na direção `u` e olha para `n`. */
    const naParede = (a: number[], u: number[], len: number, n: number[], alt: number, sai: number, regiao: string) => {
      const [passo, l] = MURO[JEITO[regiao] ?? 'comum'];
      for (let s = r() * passo + 0.6; s < len - 0.6; s += passo * (0.5 + r())) {
        const f = tira(l);
        const [ta, tb, tv] = TAM[f];
        const e = 1 - tv * r();
        const [A, B] = [Math.min(ta * e, s - 0.1, len - s - 0.1), Math.min(tb * e, alt / 2 - 0.08)];
        // (papel e recado não encolhem: espremido, ninguém lê)
        if (A < 0.2 || (!f.startsWith('reboco') && f !== 'escorrido' && A < ta * 0.85)) continue;
        const [px, pz] = [a[0] + u[0] * s, a[1] + u[1] * s];
        const [h0, h1] = [-1, 1].map((k) => d.heightAt(px + u[0] * A * k + n[0] * 0.2, pz + u[1] * A * k + n[1] * 0.2));
        if (Math.abs(h1 - h0) > 0.35) continue;
        const pe = Math.max(h0, h1);
        const alto = Math.min(h0, h1) + alt;
        const q = r();
        // o escorrido vem do topo; o reboco cai mais embaixo; cartaz e recado na altura de quem lê
        const y = f === 'escorrido' ? alto - B - 0.02 : f.startsWith('reboco') ? pe + B + 0.1 + q * Math.max(0, alt * 0.45 - B) : pe + Math.min(alt - B - 0.1, 1.35 + q * 0.2);
        if (y - B < pe - 0.05 || y + B > alto + 0.02 || (sai < 0.05 && f === 'escorrido')) continue;
        colaNaParede(f, px, y, pz, n, sai, A, B, f.startsWith('cartaz') ? (r() - 0.5) * 0.12 : 0);
      }
    };
    // muros: do lado da rua
    const bd = d.blocks.get(key)?.props;
    const tipos = d.propTable?.muros ?? [];
    if (bd?.muros) {
      const ms = murosAbertos(key, bd.muros, MURO_REC);
      for (let k = 0; k + MURO_REC <= ms.length; k += MURO_REC) {
        const tipo = tipos[ms[k + 6]];
        const alt = ms[k + 4] / 10;
        if ((tipo !== 'reboco' && tipo !== 'concreto') || alt < 1.5) continue;
        const [ax, az, bx, bz] = [x0 + ms[k] / 10, z0 + ms[k + 1] / 10, x0 + ms[k + 2] / 10, z0 + ms[k + 3] / 10];
        const len = Math.hypot(bx - ax, bz - az);
        if (len < 2.6) continue;
        const [ux, uz] = [(bx - ax) / len, (bz - az) / len];
        const [mx, mz] = [(ax + bx) / 2, (az + bz) / 2];
        const lado = [1, -1].find((s) => d.viaAt(mx - uz * s * 1.2, mz + ux * s * 1.2, 1));
        if (!lado) continue;
        const [nx, nz] = [-uz * lado, ux * lado];
        naParede([ax, az], [ux, uz], len, [nx, nz], alt, 0.092, d.viaAt(mx + nx * 1.2, mz + nz * 1.2, 1)!.via.regiao);
      }
    }
    // casas e lojas: a parede do lado que dá para a rua (que não tem janela embaixo) e o canto livre da frente
    for (const c of casasComPorta(d, x0, z0, x1, z1)) {
      if (!COMUNS.has(c.fachada) || (c.fachada === 'predio' && c.largura > 14 && d.regionAt(c.x, c.z)?.id !== 'centro')) continue;
      const [nx, nz] = [Math.cos(c.ang), Math.sin(c.ang)];
      for (const s of [-1, 1]) {
        const [ox, oz] = [-nz * s, nx * s];
        const [mx, mz] = [c.x + (ox * c.largura) / 2, c.z + (oz * c.largura) / 2];
        const via = d.viaAt(mx + ox * 0.8, mz + oz * 0.8, 1)?.via;
        if (via && d.calcadaEm(mx + ox * 0.9, mz + oz * 0.9)) naParede([mx - (nx * c.fundo) / 2, mz - (nz * c.fundo) / 2], [nx, nz], c.fundo, [ox, oz], 2.6, 0.02, via.regiao);
      }
      const [fx, fz] = [c.x + (nx * c.fundo) / 2, c.z + (nz * c.fundo) / 2];
      const via = d.viaAt(fx + nx * 0.8, fz + nz * 0.8, 1)?.via;
      const j = via && (JEITO[via.regiao] ?? 'comum');
      if (!via || !j) continue;
      if (c.fachada === 'comercio' && c.largura > 5.6 && c.largura < 8 && (j === 'centro' || j === 'pobre') && r() < 0.7) {
        const m = (c.largura / 2 + 1.8) / 2;
        const v = r() < 0.5 ? m : -m;
        const y = Math.max(c.piso, d.heightAt(fx + nx * 0.3, fz + nz * 0.3)) + 1.5;
        const f = (['cartazFesta', 'cartazOuro', 'cartazCirco', 'cartazRasgado'] as const)[Math.floor(r() * 4)];
        colaNaParede(f, fx - nz * v, y, fz + nx * v, [nx, nz], 0.02, Math.min(0.4, c.largura / 4 - 1), 0.55, 0);
      } else if (c.fachada === 'casa' && c.largura > 4.8 && (j === 'pobre' || j === 'roca') && r() < 0.4) {
        colaNaParede(r() < 0.5 ? 'reboco' : 'reboco2', fx, c.piso + 0.5 + r() * 0.5, fz, [nx, nz], 0.02, 0.32, 0.36, 0);
      }
    }
    return out;
  }

  private naPista(out: Marca[], v: Via, vi: number, s: number, o: number, f: Figura, a: number, k: number): void {
    const d = this.city.data;
    // fora das placas dos cruzamentos e das faixas pintadas
    for (let i = 0; i < v.cuts.length; i += 2) if (s > v.cuts[i] - 3 && s < v.cuts[i + 1] + 3) return;
    const [x, z] = [PT.x + PT.dz * o, PT.z - PT.dx * o];
    if (d.inPrototype(x, z, 2) || this.city.rede.pontos.some((p) => Math.abs(p.s - s) < 12 && this.city.rede.trechos[p.sentido >> 1].vi === vi)) return;
    const [ta, tb, tv] = TAM[f];
    const e = 1 - tv * k;
    // remendo e pneu seguem a rua; o resto fica de qualquer jeito
    const c = f === 'remendo' || f === 'pneu' || JUNTA.has(f) ? Math.atan2(PT.dz, PT.dx) + (a - 0.5) * 0.08 : a * 6.28;
    const [ux, uz] = [PT.dx, PT.dz];
    const [cx, cz] = [PT.x, PT.z];
    out.push(
      this.noChao(x, z, Math.cos(c), Math.sin(c), JUNTA.has(f) ? 1.6 + k * 1.4 : ta * e, JUNTA.has(f) ? 0.55 : tb * e, f, 0.9 + k * 0.15, (px, pz) => {
        const [rx, rz] = [px - cx, pz - cz];
        return this.city.alturaDaRua(vi, s + rx * ux + rz * uz, rx * uz - rz * ux) + 0.012;
      }),
    );
  }

  /** Retângulo deitado, na inclinação do chão. */
  private noChao(x: number, z: number, gx: number, gz: number, a: number, b: number, fig: Figura, k: number, y: (x: number, z: number) => number): Marca {
    const [y0, y1, y2, y3] = [y(x - gx * a, z - gz * a), y(x + gx * a, z + gz * a), y(x + gz * b, z - gx * b), y(x - gz * b, z + gx * b)];
    // (v para o lado que deixa a face para cima)
    return { fig, k, p: [x, Math.max(y(x, z), (y0 + y1) / 2, (y2 + y3) / 2), z], u: [gx * a, (y1 - y0) / 2, gz * a], v: [gz * b, (y2 - y3) / 2, -gx * b] };
  }
}
