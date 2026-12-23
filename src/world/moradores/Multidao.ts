import * as THREE from 'three';
import { CharacterModel, type Look } from '../../player/CharacterModel';
import { corpo, IMAGEM, OSSO } from '../../player/corpo';
import { pinta } from '../../player/roupa';
import { formaDe, pinturaDe } from '../../player/aparencia';
import { comLuz } from '../city/luz';
import { CAMADA_SOMBRA } from '../city/sombras';

/**
 * Gente da rua: o mesmo corpo, rosto e roupa dos outros personagens, mas todo mundo num desenho só
 * (e outro para as sombras). As poses são gravadas uma vez numa tabela de ossos; cada pessoa só diz
 * em que ponto de qual movimento está.
 */

/** Movimentos gravados. */
export const MOVIMENTO = { anda: 0, parado: 1, conversa: 2, sentado: 3, corre: 4 } as const;
export type Movimento = keyof typeof MOVIMENTO;
const QUADROS = 32;
const OSSOS = Object.keys(OSSO).length;
const POR_SEXO = Object.keys(MOVIMENTO).length * (QUADROS + 1);
/** Metros por volta completa do passo, andando e correndo (o pé não escorrega). */
export const PASSADA = { anda: 0, corre: 0 };
const VEL_ANDA = 1.3;
const VEL_CORRE = 3.6;

/** Versões do corpo: a de perto, a média e a de longe. */
const NIVEIS = [0, 1, 2] as const;

/** Uma volta de cada movimento, com o corpo de homem ou de mulher. */
function grava(mulher: boolean, saida: Float32Array, linha0: number): void {
  const look: Look = { skin: '#a06a44', hair: '#1a1410', mulher, outfit: { name: 'x', shirt: '#ffffff', stripe: '#ffffff', shorts: '#333333', cap: null } };
  const m = new CharacterModel(look);
  const T = Math.PI * 2;
  const faz: Record<Movimento, (f: number, i: number) => void> = {
    anda: (_f, i) => m.anda(i ? PASSADA.anda / QUADROS : 0, VEL_ANDA),
    corre: (_f, i) => m.anda(i ? PASSADA.corre / QUADROS : 0, VEL_CORRE),
    parado: (f) => {
      m.solta();
      const r = Math.sin(f * T);
      m.spine.rotation.x = r * 0.01;
      m.armL.rotation.x = 0.03 + r * 0.02;
      m.armR.rotation.x = 0.03 - r * 0.02;
      m.head.rotation.y = Math.sin(f * T) * 0.3;
      m.head.rotation.x = Math.sin(f * T * 2) * 0.04;
      m.hips.position.x = Math.sin(f * T) * 0.012;
    },
    conversa: (f) => {
      m.solta();
      const g = (k: number, d: number) => Math.max(0, Math.sin(f * T * k + d));
      m.armR.rotation.x = -0.25 - 0.35 * g(1, 0);
      m.elbowR.rotation.x = -0.9 - 0.6 * g(1, 0) + 0.22 * Math.sin(f * T * 4) * g(1, 0);
      m.armR.rotation.z = 0.12 + 0.12 * g(2, 1);
      m.armL.rotation.x = -0.05 - 0.25 * g(1, 3.6);
      m.elbowL.rotation.x = -0.3 - 0.9 * g(1, 3.6);
      m.head.rotation.x = 0.06 * Math.sin(f * T * 3);
      m.head.rotation.y = 0.12 * Math.sin(f * T);
      m.spine.rotation.y = 0.05 * Math.sin(f * T);
    },
    sentado: (f) => {
      m.senta();
      m.spine.rotation.x = -0.1 + 0.012 * Math.sin(f * T);
      m.head.rotation.y = 0.45 * Math.sin(f * T);
      m.head.rotation.x = 0.05 * Math.sin(f * T * 2);
      m.armL.rotation.x = -0.42;
      m.armR.rotation.x = -0.42 - 0.25 * Math.max(0, Math.sin(f * T + 2));
      m.elbowL.rotation.x = -0.75;
      m.elbowR.rotation.x = -0.75 - 0.5 * Math.max(0, Math.sin(f * T + 2));
    },
  };
  for (const [nome, k] of Object.entries(MOVIMENTO) as [Movimento, number][]) {
    if (nome === 'anda' || nome === 'corre') {
      const v = nome === 'anda' ? VEL_ANDA : VEL_CORRE;
      PASSADA[nome] = m.passada(v);
      m.anda(PASSADA[nome] * (1 - m.faseDoPasso), v); // começa do zero
    }
    for (let i = 0; i <= QUADROS; i++) {
      faz[nome](i / QUADROS, i);
      m.medeOssos(saida, (linha0 + k * (QUADROS + 1) + i) * OSSOS * 12);
    }
  }
  m.descarta();
}

const LE_OSSOS = `attribute vec4 skinIndex;
attribute vec4 skinWeight;
uniform sampler2D tOssos;
uniform sampler2D tGente;
mat4 ossoDaRua(vec4 eu) {
  mat4 r = mat4(0.0);
  for (int k = 0; k < 3; k++) {
    float w = skinWeight[k];
    if (w <= 0.0) continue;
    float x = floor(skinIndex[k] + 0.5) * 3.0;
    vec4 a = texture2D(tOssos, vec2((x + 0.5) / ${(OSSOS * 3).toFixed(1)}, eu.x));
    vec4 b = texture2D(tOssos, vec2((x + 1.5) / ${(OSSOS * 3).toFixed(1)}, eu.x));
    vec4 c = texture2D(tOssos, vec2((x + 2.5) / ${(OSSOS * 3).toFixed(1)}, eu.x));
    r += w * mat4(a.x, b.x, c.x, 0.0, a.y, b.y, c.y, 0.0, a.z, b.z, c.z, 0.0, a.w, b.w, c.w, 1.0);
  }
  return r;
}`;
const EU = 'vec4 eu = texelFetch(tGente, ivec2(int(getIndirectIndex(gl_DrawID)), 0), 0);\nmat4 ossos = ossoDaRua(eu);';

const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const P = new THREE.Vector3();
const S = new THREE.Vector3();
const CIMA = new THREE.Vector3(0, 1, 0);

export class Multidao {
  private corpos: THREE.BatchedMesh;
  private sombras: THREE.BatchedMesh;
  private geometrias: { corpo: number[]; sombra: number }[] = [];
  private forma: number[];
  private nivel: number[];
  private dados: Float32Array;
  private tabela: THREE.DataTexture;
  private roupas: THREE.DataArrayTexture;
  private pintada: boolean[];
  private tela = document.createElement('canvas');
  private livres: number[] = [];
  private visual: number[];
  private subiu = false;

  constructor(
    scene: THREE.Scene,
    /** Os visuais que existem na rua (cada um é uma imagem de rosto e roupa). */
    private looks: Look[],
    readonly max: number,
  ) {
    // poses
    const linhas = POR_SEXO * 2;
    const cru = new Float32Array(OSSOS * 12 * linhas);
    grava(false, cru, 0);
    grava(true, cru, POR_SEXO);
    const meia = new Uint16Array(cru.length);
    for (let i = 0; i < cru.length; i++) meia[i] = THREE.DataUtils.toHalfFloat(cru[i]);
    const ossos = new THREE.DataTexture(meia, OSSOS * 3, linhas, THREE.RGBAFormat, THREE.HalfFloatType);
    ossos.minFilter = ossos.magFilter = THREE.LinearFilter;
    ossos.needsUpdate = true;
    this.dados = new Float32Array(max * 4);
    this.tabela = new THREE.DataTexture(this.dados as Float32Array<ArrayBuffer>, max, 1, THREE.RGBAFormat, THREE.FloatType);
    this.tabela.needsUpdate = true;

    // rostos e roupas: uma folha para cada visual, pintada quando ele aparece pela primeira vez
    this.tela.width = this.tela.height = IMAGEM;
    this.roupas = new THREE.DataArrayTexture(new Uint8Array(IMAGEM * IMAGEM * 4 * looks.length), IMAGEM, IMAGEM, looks.length);
    this.roupas.colorSpace = THREE.SRGBColorSpace;
    this.roupas.generateMipmaps = true;
    this.roupas.minFilter = THREE.LinearMipmapLinearFilter;
    this.roupas.magFilter = THREE.LinearFilter;
    this.pintada = looks.map(() => false);

    // corpos diferentes (homem, mulher, saia, calça, boné...)
    const formas = new Map<string, number>();
    const geos: THREE.BufferGeometry[][] = [];
    this.forma = looks.map((l) => {
      const f = formaDe(l);
      const ch = JSON.stringify(f);
      let i = formas.get(ch);
      if (i === undefined) {
        formas.set(ch, (i = geos.length));
        geos.push(NIVEIS.map((n) => corpo(f, n)));
      }
      return i;
    });
    const conta = (l: THREE.BufferGeometry[]) => l.reduce(([v, i], g) => [v + g.attributes.position.count, i + g.index!.count], [0, 0]);
    const uni = { tOssos: { value: ossos }, tGente: { value: this.tabela }, tRoupas: { value: this.roupas } };
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    mat.onBeforeCompile = (sh) => {
      comLuz(sh, 'objeto');
      Object.assign(sh.uniforms, uni);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vRoupa;')
        .replace('#include <batching_pars_vertex>', `#include <batching_pars_vertex>\n${LE_OSSOS}`)
        .replace('#include <beginnormal_vertex>', `${EU}\nvRoupa = vec3(uv, eu.y);\nvec3 objectNormal = mat3(ossos) * normal;`)
        .replace('#include <begin_vertex>', 'vec3 transformed = (ossos * vec4(position, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform mediump sampler2DArray tRoupas;\nvarying vec3 vRoupa;')
        .replace('#include <map_fragment>', 'diffuseColor *= texture(tRoupas, vec3(vRoupa.xy, floor(vRoupa.z + 0.5)));');
    };
    mat.customProgramCacheKey = () => 'gente-da-rua';
    const [v, i] = conta(geos.flat());
    this.corpos = new THREE.BatchedMesh(max, v, i, mat);
    this.corpos.name = 'moradores';
    const doChao = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    doChao.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uni);
      sh.vertexShader = sh.vertexShader
        .replace('#include <batching_pars_vertex>', `#include <batching_pars_vertex>\n${LE_OSSOS}`)
        .replace('#include <begin_vertex>', `${EU}\nvec3 transformed = (ossos * vec4(position, 1.0)).xyz;`);
    };
    doChao.customProgramCacheKey = () => 'gente-da-rua-sombra';
    const [sv, si] = conta(geos.map((g) => g[2]));
    this.sombras = new THREE.BatchedMesh(max, sv, si, new THREE.MeshBasicMaterial());
    this.sombras.name = 'sombra dos moradores';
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
    for (const g of geos) this.geometrias.push({ corpo: g.map((q) => this.corpos.addGeometry(q)), sombra: this.sombras.addGeometry(g[2]) });
    for (let k = 0; k < max; k++) {
      this.corpos.setVisibleAt(this.corpos.addInstance(this.geometrias[0].corpo[2]), false);
      this.sombras.setVisibleAt(this.sombras.addInstance(this.geometrias[0].sombra), false);
      this.livres.unshift(k);
    }
    this.nivel = Array.from({ length: max }, () => -1);
    this.visual = Array.from({ length: max }, () => 0);
  }

  /** Uma pessoa com o visual `k`; null quando não cabe mais ninguém. */
  pega(k: number): number | null {
    const i = this.livres.shift();
    if (i === undefined) return null;
    if (!this.pintada[k]) this.pintaVisual(k);
    this.visual[i] = k;
    this.nivel[i] = -1;
    this.sombras.setGeometryIdAt(i, this.geometrias[this.forma[k]].sombra);
    return i;
  }

  solta(i: number): void {
    this.corpos.setVisibleAt(i, false);
    this.sombras.setVisibleAt(i, false);
    this.nivel[i] = -1;
    this.livres.push(i);
  }

  private pintaVisual(k: number): void {
    const c = this.tela.getContext('2d', { willReadFrequently: true })!;
    c.setTransform(1, 0, 0, 1, 0, 0);
    pinta(c, pinturaDe(this.looks[k]));
    const { data } = c.getImageData(0, 0, IMAGEM, IMAGEM);
    // (a imagem do jogo começa embaixo)
    const L = IMAGEM * 4;
    const alvo = this.roupas.image.data as Uint8Array;
    for (let y = 0; y < IMAGEM; y++) alvo.set(data.subarray(y * L, (y + 1) * L), (k * IMAGEM + IMAGEM - 1 - y) * L);
    this.pintada[k] = true;
    if (this.subiu) this.roupas.addLayerUpdate(k);
    this.subiu = true;
    this.roupas.needsUpdate = true;
  }

  /** Põe a pessoa no lugar. `fase` de 0 a 1; `nivel`: 0 perto, 1 médio, 2 longe, -1 fora da vista. */
  poe(i: number, x: number, y: number, z: number, rumo: number, tamanho: number, mov: Movimento, fase: number, nivel: number, sombra: boolean): void {
    M.compose(P.set(x, y, z), Q.setFromAxisAngle(CIMA, rumo), S.setScalar(tamanho));
    this.corpos.setMatrixAt(i, M);
    const k = this.visual[i];
    if (nivel !== this.nivel[i]) {
      if (nivel >= 0) this.corpos.setGeometryIdAt(i, this.geometrias[this.forma[k]].corpo[nivel]);
      this.corpos.setVisibleAt(i, nivel >= 0);
      this.nivel[i] = nivel;
    }
    this.sombras.setVisibleAt(i, sombra);
    if (sombra) this.sombras.setMatrixAt(i, M);
    const linha = (this.looks[k].mulher ? POR_SEXO : 0) + MOVIMENTO[mov] * (QUADROS + 1) + 0.5 + (fase - Math.floor(fase)) * QUADROS;
    this.dados[i * 4] = linha / (POR_SEXO * 2);
    this.dados[i * 4 + 1] = k;
  }

  termina(): void {
    this.tabela.needsUpdate = true;
  }
}
