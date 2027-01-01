import { chave } from '../../visual/nivel';
import * as THREE from 'three';
import { comLuz } from '../city/luz';
import { CAMADA_SOMBRA } from '../city/sombras';
import { BonecoDeAve, DE_AVE, GESTOS_DE_AVE, malhaDeAve } from './aves';
import type { Malha } from './forma';
import { DE_QUATRO, type DeQuatro } from './medidas';
import { BonecoDeCaranguejo, BonecoDeCarroca, malhaDeCaranguejo, malhaDeCarroca, type Boneco } from './outros';
import { BonecoDeQuatro, GESTOS_DE_QUATRO, malhaDeQuatro, OSSOS_DE_QUATRO } from './quatro';

/**
 * Todos os bichos num desenho só (e outro para as sombras), do mesmo jeito que os moradores: as poses
 * são gravadas uma vez numa tabela, e cada bicho só diz em que ponto de qual movimento está.
 */
export type Especie = keyof typeof DE_QUATRO | keyof typeof DE_AVE | 'caranguejo' | 'carroca';
export type Gesto = (typeof GESTOS_DE_QUATRO)[number] | (typeof GESTOS_DE_AVE)[number];

interface Ficha {
  variantes: number;
  tam: number;
  gestos: readonly Gesto[];
  /** Pele do desenho: 0 pelo, 1 pena, 2 lisa; mais 4 quando tem riscos. */
  pele: (v: number) => number;
  malha: (v: number, perto: boolean) => Malha;
  boneco: () => Boneco;
}
export const FICHAS = {} as Record<Especie, Ficha>;
for (const [k, d] of Object.entries(DE_QUATRO) as [keyof typeof DE_QUATRO, DeQuatro][])
  FICHAS[k] = { variantes: d.pelos.length, tam: d.tam, gestos: GESTOS_DE_QUATRO, pele: (v) => (d.riscado?.includes(v) ? 4 : 0), malha: (v, p) => malhaDeQuatro(d.medidas, d.pelos[v], p), boneco: () => new BonecoDeQuatro(d.medidas) as unknown as Boneco };
for (const [k, d] of Object.entries(DE_AVE) as [keyof typeof DE_AVE, (typeof DE_AVE)[keyof typeof DE_AVE]][])
  FICHAS[k] = { variantes: d.pelos.length, tam: d.tam, gestos: GESTOS_DE_AVE, pele: () => 1, malha: (v, p) => malhaDeAve(d.medidas, d.pelos[v], p), boneco: () => new BonecoDeAve(d.medidas) as unknown as Boneco };
FICHAS.caranguejo = { variantes: 2, tam: 1.25, gestos: ['parado', 'anda', 'corre', 'voz'], pele: () => 2, malha: malhaDeCaranguejo, boneco: () => new BonecoDeCaranguejo() };
FICHAS.carroca = { variantes: 3, tam: 1, gestos: ['anda'], pele: () => 2, malha: malhaDeCarroca, boneco: () => new BonecoDeCarroca() };

const QUADROS = 16;
const TODAS = Object.keys(FICHAS) as Especie[];
/** Primeira linha de cada espécie na tabela de poses. */
const LINHA = {} as Record<Especie, number>;
let linhas = 0;
for (const e of TODAS) {
  LINHA[e] = linhas;
  linhas += FICHAS[e].gestos.length * (QUADROS + 1);
}
const LARG = OSSOS_DE_QUATRO * 3;

/** Metros de chão por volta do movimento. */
export function passada(e: Especie, g: Gesto): number {
  if (e in DE_QUATRO) {
    const d = DE_QUATRO[e as keyof typeof DE_QUATRO] as DeQuatro;
    return d.medidas.passo[g === 'trota' || g === 'corre' ? g : 'anda'] * d.tam;
  }
  if (e in DE_AVE) return DE_AVE[e as keyof typeof DE_AVE].medidas.passo * DE_AVE[e as keyof typeof DE_AVE].tam * (g === 'corre' ? 1.5 : 1);
  return e === 'carroca' ? 0.31 * Math.PI * 2 : 0.1;
}

/** Pelo e pena de perto: riscos finos na direção do corpo, em duas camadas de uma imagem só. */
function detalhe(): THREE.DataTexture {
  const L = 128;
  const d = new Uint8Array(L * L * 4);
  let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const pelo = new Float32Array(L * L).fill(0.5);
  for (let i = 0; i < 2600; i++) {
    let [x, y] = [r() * L, r() * L];
    const c = (r() - 0.5) * 0.5;
    const n = 6 + r() * 12;
    const g = (r() - 0.5) * 0.5;
    for (let k = 0; k < n; k++) {
      const q = (Math.floor(y + L) % L) * L + (Math.floor(x + L) % L);
      pelo[q] += c * Math.sin((k / n) * Math.PI);
      x += 1;
      y += g;
    }
  }
  for (let y = 0; y < L; y++)
    for (let x = 0; x < L; x++) {
      const q = y * L + x;
      // penas: escamas arredondadas, uma fileira por cima da outra
      const lin = Math.floor(y / 16);
      const u = ((x + (lin % 2) * 8) % 16) / 8 - 1;
      const t = (y % 16) / 16;
      const beira = t + u * u * 0.55;
      const pena = 0.62 - 0.34 * Math.max(0, Math.min(1, (beira - 0.72) * 5)) + 0.1 * (1 - t) - (Math.abs(u) < 0.08 ? 0.08 : 0);
      d[q * 4] = Math.max(0, Math.min(255, pelo[q] * 255));
      d[q * 4 + 1] = Math.max(0, Math.min(255, pena * 235));
      d[q * 4 + 2] = r() * 255;
      d[q * 4 + 3] = 255;
    }
  const t = new THREE.DataTexture(d, L, L, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

const LE = `attribute vec4 skinIndex;
attribute vec4 skinWeight;
attribute vec4 tinta;
uniform sampler2D tOssos;
uniform sampler2D tBicho;
mat4 poseDoBicho(float y) {
  mat4 r = mat4(0.0);
  for (int k = 0; k < 2; k++) {
    float w = skinWeight[k];
    if (w <= 0.0) continue;
    float x = floor(skinIndex[k] + 0.5) * 3.0;
    vec4 a = texture2D(tOssos, vec2((x + 0.5) / ${LARG.toFixed(1)}, y));
    vec4 b = texture2D(tOssos, vec2((x + 1.5) / ${LARG.toFixed(1)}, y));
    vec4 c = texture2D(tOssos, vec2((x + 2.5) / ${LARG.toFixed(1)}, y));
    r += w * mat4(a.x, b.x, c.x, 0.0, a.y, b.y, c.y, 0.0, a.z, b.z, c.z, 0.0, a.w, b.w, c.w, 1.0);
  }
  return r;
}`;
/** eu: linha de agora, linha de antes, quanto falta da troca e o tipo de pele. */
const EU = `vec4 eu = texelFetch(tBicho, ivec2(int(getIndirectIndex(gl_DrawID)), 0), 0);
mat4 ossos = poseDoBicho(eu.x);
if (eu.z > 0.0) ossos = ossos * (1.0 - eu.z) + poseDoBicho(eu.y) * eu.z;`;

const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const G = new THREE.Euler(0, 0, 0, 'YXZ');
const P = new THREE.Vector3();
const S = new THREE.Vector3();
const CASA = new THREE.Matrix4();

interface Vaga {
  especie: Especie;
  variante: number;
  nivel: number;
  gesto: Gesto | null;
  linha: number;
  antes: number;
  troca: number;
}

export class Bando {
  readonly corpos: THREE.BatchedMesh;
  readonly sombras: THREE.BatchedMesh;
  private geo = new Map<string, [number, number, number]>();
  private dados: Float32Array;
  private tabela: THREE.DataTexture;
  private vagas: Vaga[] = [];
  private livres: number[] = [];

  /** Lugares guardados para os bichos de casa e das lojas (`pets/`). */
  constructor(scene: THREE.Scene, readonly max: number, private reserva = 0) {
    const cru = new Uint16Array(LARG * 4 * linhas);
    for (const e of TODAS) {
      const f = FICHAS[e];
      const b = f.boneco();
      f.gestos.forEach((g, k) => {
        for (let i = 0; i <= QUADROS; i++) {
          b.gesto(g, i / QUADROS);
          b.ossos[0].updateMatrixWorld(true);
          const o = (LINHA[e] + k * (QUADROS + 1) + i) * LARG * 4;
          b.ossos.forEach((q, j) => {
            const [x, y, z] = b.raiz[j];
            const m = M.multiplyMatrices(q.matrixWorld, CASA.makeTranslation(-x, -y, -z)).elements;
            for (let l = 0; l < 3; l++) for (let c = 0; c < 4; c++) cru[o + j * 12 + l * 4 + c] = THREE.DataUtils.toHalfFloat(m[c * 4 + l]);
          });
        }
      });
    }
    const ossos = new THREE.DataTexture(cru, LARG, linhas, THREE.RGBAFormat, THREE.HalfFloatType);
    ossos.minFilter = ossos.magFilter = THREE.LinearFilter;
    ossos.needsUpdate = true;
    this.dados = new Float32Array(max * 4);
    this.tabela = new THREE.DataTexture(this.dados as Float32Array<ArrayBuffer>, max, 1, THREE.RGBAFormat, THREE.FloatType);
    this.tabela.needsUpdate = true;

    const uni = { tOssos: { value: ossos }, tBicho: { value: this.tabela }, tPelo: { value: detalhe() } };
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    mat.onBeforeCompile = (sh) => {
      comLuz(sh, 'objeto');
      Object.assign(sh.uniforms, uni);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec4 vTinta;\nvarying vec3 vPele;\nvarying vec3 vLado;\nflat varying float vTipo;')
        .replace('#include <batching_pars_vertex>', `#include <batching_pars_vertex>\n${LE}`)
        .replace('#include <beginnormal_vertex>', `${EU}\nvTinta = tinta;\nvPele = position;\nvLado = abs(normal);\nvTipo = eu.w;\nvec3 objectNormal = mat3(ossos) * normal;`)
        .replace('#include <begin_vertex>', 'vec3 transformed = (ossos * vec4(position, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D tPelo;\nvarying vec4 vTinta;\nvarying vec3 vPele;\nvarying vec3 vLado;\nflat varying float vTipo;')
        .replace('#include <color_fragment>', `{
  float tipo = vTipo > 3.5 ? vTipo - 4.0 : vTipo;
  // escala do pelo: bicho pequeno tem o desenho mais miúdo
  float e = tipo > 0.5 ? 5.0 : vTipo > 3.5 ? 7.0 : 3.2;
  vec3 a = texture2D(tPelo, vPele.zy * e).rgb;
  vec3 b = texture2D(tPelo, vPele.zx * e).rgb;
  vec3 q = mix(a, b, smoothstep(0.55, 0.8, vLado.y));
  float k = vTinta.a;
  if (vTipo > 3.5) {
    float torto = sin(vPele.y * 90.0 + vPele.x * 70.0) + sin(vPele.z * 47.0) * 1.6;
    float onda = sin(vPele.z * 185.0 + torto + (q.r - 0.5) * 5.0) * (0.72 + 0.28 * sin(vPele.z * 31.0 + vPele.y * 83.0));
    float perna = sin(vPele.y * 210.0 + torto * 0.6 + (q.r - 0.5) * 5.0) * 0.8;
    float cima = smoothstep(0.17, 0.2, vPele.y);
    k = 0.5 + (mix(perna, onda, cima) - 0.42) * 0.5 * vTinta.a - (1.0 - vTinta.a) * 0.6;
  } else k += (q.r - 0.5) * 0.16;
  diffuseColor.rgb = mix(vColor.rgb, vTinta.rgb, smoothstep(vTipo > 3.5 ? 0.38 : 0.46, vTipo > 3.5 ? 0.66 : 0.54, k));
  if (tipo < 1.5) diffuseColor.rgb *= 0.62 + 0.76 * (tipo > 0.5 ? q.g : q.r);
}`);
    };
    mat.customProgramCacheKey = () => chave('bichos');
    // a malha de cada bicho só é feita quando ele aparece pela primeira vez; aqui fica o lugar guardado
    this.corpos = new THREE.BatchedMesh(max, 120_000, 420_000, mat);
    this.corpos.name = 'bichos';
    const doChao = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    doChao.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uni);
      sh.vertexShader = sh.vertexShader.replace('#include <batching_pars_vertex>', `#include <batching_pars_vertex>\n${LE}`).replace('#include <begin_vertex>', `${EU}\nvec3 transformed = (ossos * vec4(position, 1.0)).xyz;`);
    };
    doChao.customProgramCacheKey = () => 'bichos-sombra';
    this.sombras = new THREE.BatchedMesh(max, 40_000, 130_000, new THREE.MeshBasicMaterial());
    this.sombras.name = 'sombra dos bichos';
    this.sombras.castShadow = true;
    this.sombras.customDepthMaterial = doChao;
    this.sombras.layers.set(CAMADA_SOMBRA);
    this.sombras.userData.camada = CAMADA_SOMBRA;
    this.corpos.receiveShadow = true;
    for (const m of [this.corpos, this.sombras]) {
      m.frustumCulled = false;
      m.userData.sempre = true;
      m.sortObjects = false;
      scene.add(m);
    }
    const [, longe, sombra] = this.malhas('pardal', 0);
    for (let k = 0; k < max; k++) {
      this.corpos.setVisibleAt(this.corpos.addInstance(longe), false);
      this.sombras.setVisibleAt(this.sombras.addInstance(sombra), false);
      this.vagas.push({ especie: 'pardal', variante: 0, nivel: -1, gesto: null, linha: 0, antes: 0, troca: 0 });
      this.livres.unshift(k);
    }
  }

  /** As malhas deste bicho: de perto, de longe e a da sombra. */
  private malhas(e: Especie, v: number): [number, number, number] {
    const ch = `${e}${v}`;
    let g = this.geo.get(ch);
    if (!g) {
      const [perto, longe] = [true, false].map((q) => FICHAS[e].malha(v, q).pronta());
      this.geo.set(ch, (g = [this.corpos.addGeometry(perto), this.corpos.addGeometry(longe), 0]));
      // (a sombra não tem cor: serve a mesma para todos os pelos)
      const s = `${e} sombra`;
      let q = this.geo.get(s);
      if (!q) this.geo.set(s, (q = [this.sombras.addGeometry(longe), 0, 0]));
      g[2] = q[0];
      perto.dispose();
      longe.dispose();
    }
    return g;
  }
  /** Faz com calma as malhas que ainda faltam: uma por vez. */
  adianta(): void {
    const falta = TODAS.flatMap((e) => Array.from({ length: FICHAS[e].variantes }, (_, v) => [e, v] as const)).find(([e, v]) => !this.geo.has(`${e}${v}`));
    if (falta) this.malhas(...falta);
  }

  /** `daReserva`: usa um lugar guardado (quem pega assim solta assim). */
  pega(especie: Especie, variante: number, daReserva = false): number | null {
    if (!daReserva && this.sobra <= 0) return null;
    const i = this.livres.shift();
    if (i === undefined) return null;
    if (daReserva) this.reserva--;
    this.vagas[i] = { especie, variante, nivel: -1, gesto: null, linha: 0, antes: 0, troca: 0 };
    this.sombras.setGeometryIdAt(i, this.malhas(especie, variante)[2]);
    return i;
  }

  solta(i: number, daReserva = false): void {
    if (daReserva) this.reserva++;
    this.corpos.setVisibleAt(i, false);
    this.sombras.setVisibleAt(i, false);
    this.vagas[i].nivel = -1;
    this.livres.push(i);
  }

  get sobra(): number {
    return this.livres.length - this.reserva;
  }

  /** Põe o bicho no lugar. `nivel`: 0 perto, 1 longe, -1 fora da vista. */
  poe(i: number, o: { x: number; y: number; z: number; rumo: number; inclina?: number; tomba?: number; tam: number; magro?: number }, gesto: Gesto, fase: number, nivel: number, sombra: boolean, dt: number): void {
    const v = this.vagas[i];
    const f = FICHAS[v.especie];
    M.compose(P.set(o.x, o.y, o.z), Q.setFromEuler(G.set(o.inclina ?? 0, o.rumo, o.tomba ?? 0)), S.setScalar(f.tam * o.tam));
    if (o.magro) M.scale(P.set(1 - 0.24 * o.magro, 1, 1));
    this.corpos.setMatrixAt(i, M);
    if (nivel !== v.nivel) {
      if (nivel >= 0) this.corpos.setGeometryIdAt(i, this.malhas(v.especie, v.variante)[nivel]);
      this.corpos.setVisibleAt(i, nivel >= 0);
      v.nivel = nivel;
    }
    this.sombras.setVisibleAt(i, sombra && nivel >= 0);
    if (sombra) this.sombras.setMatrixAt(i, M);
    if (gesto !== v.gesto) {
      if (v.gesto) (v.antes = v.linha), (v.troca = 1);
      v.gesto = gesto;
    }
    v.troca = Math.max(0, v.troca - dt / 0.28);
    const k = Math.max(0, f.gestos.indexOf(gesto));
    v.linha = (LINHA[v.especie] + k * (QUADROS + 1) + 0.5 + (fase - Math.floor(fase)) * QUADROS) / linhas;
    this.dados[i * 4] = v.linha;
    this.dados[i * 4 + 1] = v.antes;
    this.dados[i * 4 + 2] = v.troca * v.troca * (3 - 2 * v.troca);
    this.dados[i * 4 + 3] = f.pele(v.variante);
  }

  termina(): void {
    this.tabela.needsUpdate = true;
  }
}
