import * as THREE from 'three';
import { saiDepois } from '../../core/coleta';
import type { CityData } from './CityData';
import { LAMPADA, casasComLuz } from './Buildings';
import { noiteEm, sorte } from './noite';
import { capricha, chave } from '../../visual/nivel';

/**
 * Mapa de luz da cidade: uma imagem vista de cima com a luz de todos os postes. Parede, chão,
 * folhas, carros e gente consultam essa imagem à noite, sem nenhuma lâmpada de verdade (cada
 * lâmpada de verdade pesaria em todos os pontos da tela, acesa ou apagada).
 * Vermelho e verde: direção da lâmpada. Azul: força. A cor da luz (cada região tem a sua) fica
 * numa segunda imagem, pequena.
 */

/** Profundidade da água que o canal alfa guarda (m, 255 = tudo isso ou mais): usada em agua.ts. */
export const FUNDO_MAX = 4;
/** Metros por ponto da imagem. */
const M = 2.5;
/** Quantos pontos da imagem cabem num ponto da imagem das cores (de lado). */
const COR_M = 4;
/** Quantos lugares fechados (casa, lojas) valem ao mesmo tempo para a luz da rua não entrar: os mais perto. */
const FECHADOS = 4;
/** Quantas luzes de dentro (lâmpada do teto, TV, fogão) valem ao mesmo tempo: as mais perto da câmera. */
export const DENTRO_MAX = 4;

export const LUZ = {
  tex: { value: null as THREE.Texture | null },
  cor: { value: null as THREE.Texture | null },
  ref: { value: new THREE.Vector4(0, 0, 1, 1) },
  lamp: { value: 0 },
  dentro: { value: Array.from({ length: FECHADOS }, () => new THREE.Vector4(1e6, 1e6, -1e6, -1e6)) },
  /** Altura do teto de cada lugar fechado: em cima da laje já é rua. */
  teto: { value: new Array<number>(FECHADOS).fill(-1e6) },
  /** Luzes de dentro: posição e alcance; cor (já com a força) e queda; e o cômodo que elas clareiam. */
  lamP: { value: Array.from({ length: DENTRO_MAX }, () => new THREE.Vector4()) },
  lamC: { value: Array.from({ length: DENTRO_MAX }, () => new THREE.Vector4()) },
  lamR: { value: Array.from({ length: DENTRO_MAX }, () => new THREE.Vector4()) },
  /** 1 = lâmpada do teto que os móveis e as paredes já têm calculada (ver `dentro/sala.ts`). */
  lamPronta: { value: new Array<number>(DENTRO_MAX).fill(0) },
  /** 1 com o sol no céu, 0 de noite (o luar não entra nas casas). */
  sol: { value: 1 },
  /** Segundos de jogo, para o tremor das telas de tubo. */
  tempo: { value: 0 },
  /** Farol do veículo que o jogador dirige: posição e força; direção. */
  farolP: { value: new THREE.Vector4() },
  farolD: { value: new THREE.Vector3(0, 0, 1) },
};

/** Cômodos com luz própria (x0, z0, x1, z1): a lâmpada de um não atravessa a parede para o outro. */
const quartos: THREE.Vector4[] = [];
const EM_TODO_LUGAR = new THREE.Vector4(-1e6, -1e6, 1e6, 1e6);
const luzes: LuzDeDentro[] = [];

export function quartoComLuz(x0: number, z0: number, x1: number, z1: number): THREE.Vector4 {
  const q = new THREE.Vector4(x0, z0, x1, z1);
  quartos.push(q);
  return q;
}

/**
 * Lâmpada de dentro de casa. Não é uma luz do three (que pesaria em tudo na tela, acesa ou apagada
 * e de qualquer distância): os materiais dos objetos leem as poucas que estão perto da câmera.
 */
export class LuzDeDentro {
  readonly position = new THREE.Vector3();
  readonly color: THREE.Color;
  /** Lâmpada do teto de um cômodo com a luz já calculada. */
  pronta = false;

  constructor(
    cor: string,
    public intensity: number,
    readonly alcance: number,
    readonly queda: number,
  ) {
    this.color = new THREE.Color(cor);
    luzes.push(this);
    saiDepois(luzes, this);
  }
}

/** Escolhe as luzes de dentro que valem agora. */
export function acendeAsDePerto(camera: THREE.Vector3): void {
  const acesas: { l: LuzDeDentro; d: number }[] = [];
  for (const l of luzes) {
    if (l.intensity <= 0.001) continue;
    const d = l.position.distanceTo(camera);
    if (d < 30 + l.alcance) acesas.push({ l, d });
  }
  acesas.sort((a, b) => a.d - b.d);
  for (let i = 0; i < DENTRO_MAX; i++) {
    const p = LUZ.lamP.value[i];
    if (!acesas[i]) {
      p.w = 0;
      continue;
    }
    const { l } = acesas[i];
    p.set(l.position.x, l.position.y, l.position.z, l.alcance);
    // de dia a claridade que entra já faz a maior parte: a lâmpada só completa
    const k = (l.intensity / Math.PI) * (0.4 + 0.6 * LUZ.lamp.value);
    LUZ.lamC.value[i].set(l.color.r * k, l.color.g * k, l.color.b * k, l.queda);
    LUZ.lamPronta.value[i] = l.pronta ? 1 : 0;
    LUZ.lamR.value[i].copy(quartos.find((q) => p.x > q.x && p.z > q.y && p.x < q.z && p.z < q.w) ?? EM_TODO_LUGAR);
  }
}

export interface Lampada {
  x: number;
  z: number;
  /** Alcance no chão (m) e força (1 = poste comum). */
  r: number;
  k: number;
  /** Cor (linear) e altura da lâmpada; sem isso, vale a da região e o poste comum. */
  cor?: [number, number, number];
  y?: number;
}

/** Todas as lâmpadas de poste da cidade (posição da ponta do braço). */
export function lampadasDaCidade(data: CityData): Lampada[] {
  const out: Lampada[] = [];
  const tipos = data.propTable?.postes ?? [];
  for (const [key, b] of data.blocks) {
    const ps = b.props?.postes;
    if (!ps) continue;
    const [bx, bz] = key.split(',').map(Number);
    const [ox, oz] = data.blockOrigin(bx, bz);
    for (let i = 0; i + 4 <= ps.length; i += 4) {
      const l = LAMPADA[tipos[ps[i + 3]]] ?? LAMPADA.concreto;
      const a = ps[i + 2] / 1000;
      const [px, pz] = [ox + ps[i] / 10, oz + ps[i + 1] / 10];
      const n = noiteEm(data, px, pz);
      if (sorte(ps[i], ps[i + 1]) >= n.acesos) continue;
      out.push({ x: px + Math.cos(a) * l.d, z: pz + Math.sin(a) * l.d, y: data.heightAt(px, pz) + l.h, r: l.r, k: n.k, cor: n.cor });
    }
  }
  out.push(...casasComLuz(data));
  return out;
}

export function mapaDeLuz(data: CityData, lampadas: Lampada[]): void {
  const W = Math.ceil(data.width / M);
  const H = Math.ceil(data.depth / M);
  const dx = new Float32Array(W * H);
  const dz = new Float32Array(W * H);
  const s = new Float32Array(W * H);
  const cw = Math.ceil(W / COR_M);
  const ch = Math.ceil(H / COR_M);
  const cor = new Float32Array(cw * ch * 4);
  for (const l of lampadas) {
    const [r, g, b] = l.cor ?? noiteEm(data, l.x, l.z).cor;
    const cx = (l.x + data.ox) / M;
    const cz = (l.z + data.oz) / M;
    const alc = Math.ceil(l.r / M);
    const R2 = l.r * l.r;
    for (let j = Math.max(0, Math.floor(cz - alc)); j <= Math.min(H - 1, cz + alc); j++) {
      for (let i = Math.max(0, Math.floor(cx - alc)); i <= Math.min(W - 1, cx + alc); i++) {
        const ex = (cx - i - 0.5) * M;
        const ez = (cz - j - 0.5) * M;
        const d2 = ex * ex + ez * ez;
        if (d2 >= R2) continue;
        const f = (l.k * (1 - d2 / R2) ** 2) / (1 + d2 / 60);
        const d = Math.sqrt(d2);
        const q = j * W + i;
        s[q] += f;
        dx[q] += (ex / (d + 1)) * f;
        dz[q] += (ez / (d + 1)) * f;
        const c = (Math.floor(j / COR_M) * cw + Math.floor(i / COR_M)) * 4;
        cor[c] += r * f;
        cor[c + 1] += g * f;
        cor[c + 2] += b * f;
        cor[c + 3] += f;
      }
    }
  }
  const out = new Uint8Array(W * H * 4);
  for (let q = 0; q < W * H; q++) {
    const k = s[q] || 1;
    out[q * 4] = 127.5 + (dx[q] / k) * 127;
    out[q * 4 + 1] = 127.5 + (dz[q] / k) * 127;
    out[q * 4 + 2] = Math.min(1, s[q]) * 255;
  }
  // canal alfa: profundidade do mar e das lagoas
  for (const w of data.waters) {
    for (const [fora] of w.polys) {
      let x0 = Infinity;
      let x1 = -Infinity;
      let z0 = Infinity;
      let z1 = -Infinity;
      for (let k = 0; k < fora.length; k += 2) {
        x0 = Math.min(x0, fora[k]);
        x1 = Math.max(x1, fora[k]);
        z0 = Math.min(z0, fora[k + 1]);
        z1 = Math.max(z1, fora[k + 1]);
      }
      const j1 = Math.min(H - 1, Math.ceil((z1 + data.oz) / M));
      const i1 = Math.min(W - 1, Math.ceil((x1 + data.ox) / M));
      for (let j = Math.max(0, Math.floor((z0 + data.oz) / M)); j <= j1; j++) {
        for (let i = Math.max(0, Math.floor((x0 + data.ox) / M)); i <= i1; i++) {
          const f = w.level - data.heightAt((i + 0.5) * M - data.ox, (j + 0.5) * M - data.oz);
          const v = THREE.MathUtils.clamp(f / FUNDO_MAX, 0, 1) * 255;
          const q = (j * W + i) * 4 + 3;
          if (v > out[q]) out[q] = v;
        }
      }
    }
  }
  LUZ.tex.value?.dispose();
  const t = new THREE.DataTexture(out, W, H);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  LUZ.tex.value = t;
  // as cores: onde nenhuma lâmpada chega vale a da região
  const tinta = new Uint8Array(cw * ch * 4);
  for (let j = 0; j < ch; j++) {
    for (let i = 0; i < cw; i++) {
      const c = (j * cw + i) * 4;
      const k = cor[c + 3];
      const base = noiteEm(data, (i + 0.5) * M * COR_M - data.ox, (j + 0.5) * M * COR_M - data.oz).cor;
      for (let q = 0; q < 3; q++) tinta[c + q] = ((cor[c + q] + base[q] * 0.02) / (k + 0.02)) * 255;
      tinta[c + 3] = 255;
    }
  }
  LUZ.cor.value?.dispose();
  const tc = new THREE.DataTexture(tinta, cw, ch);
  tc.magFilter = tc.minFilter = THREE.LinearFilter;
  tc.needsUpdate = true;
  LUZ.cor.value = tc;
  LUZ.ref.value.set(data.ox, data.oz, 1 / (W * M), 1 / (H * M));
}

type Shader = { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string };

/** Lê a cor da luz dos postes naquele lugar (`p`: x e z do mundo). */
export const corDaLuz = (p: string) => `texture2D(tCorLuz, (${p} + uLuz.xy) * uLuz.zw).rgb`;

/**
 * Encaixa a luz dos postes num material do three. `parede`, `chao` e `folha` são da cidade (a
 * posição do vértice já é a do mundo); `objeto` serve para qualquer peça (gente, carro, móvel).
 */
export function comLuz(sh: Shader, modo: 'parede' | 'chao' | 'folha' | 'objeto'): void {
  sh.uniforms.tLuz = LUZ.tex;
  sh.uniforms.tCorLuz = LUZ.cor;
  sh.uniforms.uLuz = LUZ.ref;
  sh.uniforms.uPoste = LUZ.lamp;
  sh.uniforms.uFarolP = LUZ.farolP;
  sh.uniforms.uFarolD = LUZ.farolD;
  const objeto = modo === 'objeto';
  if (objeto) {
    sh.uniforms.uDentro = LUZ.dentro;
    sh.uniforms.uTeto = LUZ.teto;
    sh.uniforms.uLamP = LUZ.lamP;
    sh.uniforms.uLamC = LUZ.lamC;
    sh.uniforms.uLamR = LUZ.lamR;
  }
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;\nvarying vec3 vWn;');
  if (objeto) {
    sh.vertexShader = sh.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
vec4 lzP = vec4(transformed, 1.0);
#ifdef USE_BATCHING
lzP = batchingMatrix * lzP;
#endif
#ifdef USE_INSTANCING
lzP = instanceMatrix * lzP;
#endif
vWp = (modelMatrix * lzP).xyz;
vWn = inverseTransformDirection(transformedNormal, viewMatrix);`,
    );
  } else sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = position;\nvWn = normal;');
  const le = (p: string) => `vec4 L = texture2D(tLuz, (${p} + uLuz.xy) * uLuz.zw);`;
  const luz = {
    parede: `vec3 wn = normalize(vWn); ${le('vWp.xz + wn.xz * 1.6')} float hy = vPar.x < 8.9 ? smoothstep(10.0, 4.0, vPar.x) : 0.22; float nd = clamp(dot(wn.xz, L.rg * 2.0 - 1.0) * 0.8 + 0.3 + max(wn.y, 0.0) * 0.4, 0.0, 1.0); float f = L.b * nd * hy * 3.4;`,
    chao: `${le('vWp.xz')} float f = L.b * 1.7;`,
    folha: `${le('vWp.xz')} float f = L.b * 1.0;`,
    objeto: `${le('vWp.xz')} vec3 wn = normalize(vWn); float nd = clamp(dot(wn.xz, L.rg * 2.0 - 1.0) * 0.55 + 0.35 + max(wn.y, 0.0) * 0.55, 0.0, 1.0); float f = L.b * nd * 1.9 * (1.0 - coberto);`,
  }[modo];
  // farol: um cone de luz na frente do veículo (só pesa quando está aceso)
  const farol = `if (uFarolP.w > 0.0) {
  vec3 fd = vWp - uFarolP.xyz;
  float fl = length(fd);
  fd /= fl;
  float fk = smoothstep(0.86, 0.985, dot(fd, uFarolD)) * uFarolP.w * smoothstep(30.0, 6.0, fl) / (1.0 + fl * 0.16);
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.93, 0.76) * fk * (0.25 + 0.75 * clamp(-dot(normalize(vWn), fd) * 2.0, 0.0, 1.0));
}`;
  // lâmpadas do teto, TV e fogão, cada uma só no seu cômodo
  const dentro = `for (int i = 0; i < ${DENTRO_MAX}; i++) {
  vec4 lp = uLamP[i];
  vec4 lr = uLamR[i];
  if (lp.w > 0.0 && vWp.x > lr.x && vWp.z > lr.y && vWp.x < lr.z && vWp.z < lr.w) {
    vec3 ld = lp.xyz - vWp;
    float ll = max(length(ld), 0.05);
    float w = ll / lp.w;
    w = clamp(1.0 - w * w * w * w, 0.0, 1.0);
    totalEmissiveRadiance += diffuseColor.rgb * uLamC[i].rgb * (w * w * pow(ll, -uLamC[i].w)) * (0.12 + 0.88 * clamp(dot(normalize(vWn), ld / ll), 0.0, 1.0));
  }
}`;
  const decl = `uniform sampler2D tLuz;
uniform sampler2D tCorLuz;
uniform vec4 uLuz;
uniform float uPoste;
uniform vec4 uFarolP;
uniform vec3 uFarolD;
${objeto ? `float coberto = 0.0;\nuniform vec4 uDentro[${FECHADOS}];\nuniform float uTeto[${FECHADOS}];\nuniform vec4 uLamP[${DENTRO_MAX}];\nuniform vec4 uLamC[${DENTRO_MAX}];\nuniform vec4 uLamR[${DENTRO_MAX}];` : ''}
varying vec3 vWp;
varying vec3 vWn;`;
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${decl}`).replace(
    '#include <emissivemap_fragment>',
    `#include <emissivemap_fragment>
${objeto ? `for (int i = 0; i < ${FECHADOS}; i++) { vec4 q = uDentro[i]; if (vWp.x > q.x && vWp.z > q.y && vWp.x < q.z && vWp.z < q.w && vWp.y < uTeto[i]) coberto = 1.0; }` : ''}
if (uPoste > 0.01) { ${luz} totalEmissiveRadiance += diffuseColor.rgb * ${corDaLuz('vWp.xz')} * (f * uPoste); }
${farol}
${objeto ? dentro : ''}`,
  );
  // de noite as folhas não brilham sozinhas: longe dos postes a árvore é um vulto
  if (modo === 'folha') sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= 1.0 - 0.5 * uPoste;');
  // debaixo do teto entra só metade da claridade do céu (de dia)
  if (objeto) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= 1.0 - coberto * 0.5 * (1.0 - uPoste);');
  capricha(sh, modo);
}

/**
 * Liga a luz dos postes em todos os materiais comuns do three (cenário, gente, carros, móveis):
 * vale para quem não tem um `onBeforeCompile` próprio. Quem tem chama `comLuz` por conta própria.
 */
export function luzNosObjetos(): void {
  THREE.Material.prototype.onBeforeCompile = function (sh) {
    if (sh.fragmentShader.includes('#include <emissivemap_fragment>') && sh.vertexShader.includes('#include <defaultnormal_vertex>')) comLuz(sh, 'objeto');
  };
  THREE.Material.prototype.customProgramCacheKey = function () {
    return chave(this.onBeforeCompile.toString());
  };
}

const fechados: { q: THREE.Vector4; teto: number }[] = [];

/**
 * Lugar fechado onde a luz da rua não entra e a do céu entra pela metade: retângulo de fora das
 * paredes e altura do teto. O limite fica no meio da parede (portas e fachada são rua) e um dedo
 * acima do teto (que é de dentro).
 */
export function lugarFechado(x0: number, z0: number, x1: number, z1: number, teto: number): { q: THREE.Vector4; teto: number } {
  const p = 0.12;
  const f = { q: new THREE.Vector4(x0 + p, z0 + p, x1 - p, z1 - p), teto: teto + 0.03 };
  fechados.push(f);
  return f;
}

/** Põe em uso os lugares fechados mais perto da câmera. */
export function fechaOsDePerto(camera: THREE.Vector3): void {
  const longe = (f: { q: THREE.Vector4 }) => Math.hypot(Math.max(f.q.x - camera.x, 0, camera.x - f.q.z), Math.max(f.q.y - camera.z, 0, camera.z - f.q.w));
  const perto = fechados.map((f) => ({ f, d: longe(f) })).sort((a, b) => a.d - b.d);
  for (let i = 0; i < FECHADOS; i++) {
    const p = perto[i];
    if (!p) continue;
    LUZ.dentro.value[i].copy(p.f.q);
    LUZ.teto.value[i] = p.f.teto;
  }
}
