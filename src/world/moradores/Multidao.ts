import { chave } from '../../visual/nivel';
import * as THREE from 'three';
import { CharacterModel, type Look } from '../../player/CharacterModel';
import { corpo, IMAGEM, OSSO } from '../../player/corpo';
import { etapas } from '../../player/roupa';
import { formaDe, pinturaDe } from '../../player/aparencia';
import { comLuz } from '../city/luz';
import { CAMADA_SOMBRA } from '../city/sombras';

/**
 * Gente da rua: o mesmo corpo, rosto e roupa dos outros personagens, mas todo mundo num desenho só
 * (e outro para as sombras). As poses são gravadas uma vez numa tabela de ossos; cada pessoa só diz
 * em que ponto de qual movimento está.
 */

/** Movimentos gravados. */
export const MOVIMENTO = { anda: 0, parado: 1, conversa: 2, sentado: 3, corre: 4, velho: 5, ginga: 6, rebola: 7, montado: 8 } as const;
/** Jeitos de andar: normal, curvado e devagar, balançando os braços, com o quadril. */
export type Passo = 'anda' | 'velho' | 'ginga' | 'rebola';
export type Movimento = keyof typeof MOVIMENTO;
const QUADROS = 32;
const OSSOS = Object.keys(OSSO).length;
const POR_SEXO = Object.keys(MOVIMENTO).length * (QUADROS + 1);
/** Metros por volta completa do passo, andando e correndo (o pé não escorrega). */
export const PASSADA = { anda: 0, corre: 0, velho: 0, ginga: 0, rebola: 0 };
const VEL_ANDA = 1.3;
const VEL_CORRE = 3.6;
const VEL: Record<keyof typeof PASSADA, number> = { anda: VEL_ANDA, corre: VEL_CORRE, velho: 0.8, ginga: 1.2, rebola: 1.25 };

/** Versões do corpo: a de perto, a média e a de longe. */
const NIVEIS = [1, 2, 3] as const;

/** Uma volta de cada movimento, com o corpo de homem ou de mulher. */
function grava(mulher: boolean, saida: Float32Array, linha0: number): void {
  const look: Look = { skin: '#a06a44', hair: '#1a1410', mulher, outfit: { name: 'x', shirt: '#ffffff', stripe: '#ffffff', shorts: '#333333', cap: null } };
  const m = new CharacterModel(look);
  const T = Math.PI * 2;
  const faz: Partial<Record<Movimento, (f: number, i: number) => void>> = {
    anda: (_f, i) => m.anda(i ? PASSADA.anda / QUADROS : 0, VEL_ANDA),
    corre: (_f, i) => m.anda(i ? PASSADA.corre / QUADROS : 0, VEL_CORRE),
    velho: (_f, i) => {
      m.anda(i ? PASSADA.velho / QUADROS : 0, VEL.velho);
      m.spine.rotation.x += 0.17;
      m.head.rotation.x -= 0.13;
      m.armL.rotation.x = m.armL.rotation.x * 0.6 - 0.1;
      m.armR.rotation.x = m.armR.rotation.x * 0.6 - 0.1;
      m.elbowL.rotation.x -= 0.2;
      m.elbowR.rotation.x -= 0.2;
    },
    ginga: (f, i) => {
      m.anda(i ? PASSADA.ginga / QUADROS : 0, VEL.ginga);
      const s = Math.sin(f * T);
      m.spine.rotation.z = s * 0.06;
      m.spine.rotation.x -= 0.04;
      m.head.rotation.z = -s * 0.04;
      m.armL.rotation.x *= 1.3;
      m.armR.rotation.x *= 1.3;
      m.armL.rotation.z = -0.2;
      m.armR.rotation.z = 0.2;
      m.elbowL.rotation.x -= 0.18;
      m.elbowR.rotation.x -= 0.18;
    },
    rebola: (f, i) => {
      m.anda(i ? PASSADA.rebola / QUADROS : 0, VEL.rebola);
      const s = Math.sin(f * T);
      m.hips.rotation.z = s * 0.055;
      m.spine.rotation.z = -s * 0.075;
      m.legL.rotation.z = -s * 0.055 + 0.03;
      m.legR.rotation.z = -s * 0.055 - 0.03;
      m.elbowL.rotation.x -= 0.25;
      m.elbowR.rotation.x -= 0.25;
    },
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
  faz.montado = (f) => {
    // a cavalo: pés nos estribos, mãos na rédea
    const s = Math.sin(f * T * 2);
    m.monta({ pes: [[0.36, -0.6, 0.12], [-0.36, -0.6, 0.12]], maos: [[0.06, 0.18 + 0.01 * s, 0.34], [-0.06, 0.18 + 0.01 * s, 0.34]], tronco: 0.05 + 0.03 * s, pontas: [-0.1, -0.1] });
    m.head.rotation.y = 0.25 * Math.sin(f * T);
  };
  for (const [nome, k] of Object.entries(MOVIMENTO) as [Movimento, number][]) {
    if (nome in VEL) {
      const p = nome as keyof typeof PASSADA;
      const v = VEL[p];
      PASSADA[p] = m.passada(v);
      m.anda(PASSADA[p] * (1 - m.faseDoPasso), v); // começa do zero
    }
    for (let i = 0; i <= QUADROS; i++) {
      faz[nome]!(i / QUADROS, i);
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
        .replace('#include <begin_vertex>', 'vec3 eu0 = position;\nif (skinIndex.w > 0.5) eu0.y -= skinWeight.w * (skinIndex.w > 1.5 ? eu.w * 0.011 : eu.z * 0.0095);\nvec3 transformed = (ossos * vec4(eu0, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform mediump sampler2DArray tRoupas;\nvarying vec3 vRoupa;')
        .replace('#include <map_fragment>', 'diffuseColor *= texture(tRoupas, vec3(vRoupa.xy, floor(vRoupa.z + 0.5)));');
    };
    mat.customProgramCacheKey = () => chave('gente-da-rua');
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

  /** Pinta com calma quem ainda não apareceu: um pedaço da imagem por vez, para o jogo não engasgar. */
  adianta(): void {
    const k = this.pintada.indexOf(false);
    if (k < 0) return;
    if (this.meio?.k !== k) this.meio = { k, falta: etapas(this.pincel(), pinturaDe(this.looks[k])) };
    this.meio.falta.shift()!();
    if (!this.meio.falta.length) this.guarda(k);
  }
  private meio: { k: number; falta: (() => void)[] } | null = null;
  private pincel(): CanvasRenderingContext2D {
    const c = this.tela.getContext('2d', { willReadFrequently: true })!;
    c.setTransform(1, 0, 0, 1, 0, 0);
    return c;
  }
  private pintaVisual(k: number): void {
    const falta = this.meio?.k === k ? this.meio.falta : etapas(this.pincel(), pinturaDe(this.looks[k]));
    for (const f of falta) f();
    this.guarda(k);
  }
  private guarda(k: number): void {
    this.meio = null;
    const c = this.pincel();
    const { data } = c.getImageData(0, 0, IMAGEM, IMAGEM);
    // (a imagem do jogo começa embaixo)
    const L = IMAGEM * 4;
    const alvo = this.roupas.image.data as Uint8Array;
    for (let y = 0; y < IMAGEM; y++) alvo.set(data.subarray(y * L, (y + 1) * L), (k * IMAGEM + IMAGEM - 1 - y) * L);
    this.pintada[k] = true;
    this.roupas.addLayerUpdate(k);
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
    // piscada e boca de quem está perto
    const t = performance.now() / 1000 + i * 1.73;
    this.dados[i * 4 + 2] = t % (3.1 + (i % 5) * 0.37) < 0.13 ? 1 : 0;
    this.dados[i * 4 + 3] = mov === 'conversa' ? Math.abs(Math.sin(t * 9) * Math.sin(t * 5.3)) : 0;
  }

  termina(): void {
    this.adianta();
    this.tabela.needsUpdate = true;
  }
}
