import { AGUAS, ESPELHO, REFLETE } from '../../visual/nivel';
import * as THREE from 'three';
import type { AudioManager, LoopSound } from '../../core/Audio';
import type { CityData } from '../city/CityData';
import { LUZ, corDaLuz } from '../city/luz';

/**
 * A beira do mar: uma faixa que acompanha a praia, onde as ondas vêm vindo, crescem, quebram em
 * espuma e sobem e descem na areia. Para fora dela o mar é o liso de agua.ts, e as duas se
 * encontram na mesma altura.
 */

/** Até onde a faixa vai para dentro do mar (m). */
const FORA = 75;
/** Passo ao longo da praia e tamanho de cada pedaço (m). */
const AO_LONGO = 3.5;
const COLUNAS = 26;
/** Quanto a praia continua para fora do mapa nas duas pontas (m). */
const SOBRA = 91;
/** Segundos entre uma onda e outra. */
const PERIODO = 7.5;

/** Distâncias da beira (negativo é areia): bem juntas onde a onda quebra. */
const FILAS = [...Array.from({ length: 36 }, (_, i) => -9.5 + i * 1.15), 33, 36, 40, 45, 51, 58, FORA];

interface Beira {
  x: number;
  z: number;
  /** Para dentro do mar. */
  nx: number;
  nz: number;
  s: number;
}

export interface CostaDoMar {
  nivel: number;
  pontos: Beira[];
}

/** A linha da água na praia, alisada, com a direção do mar em cada ponto. */
export function costaDoMar(data: CityData): CostaDoMar | null {
  const w = data.waters.find((q) => q.nome === 'Mar');
  if (!w) return null;
  const r = w.polys[0][0];
  const xf = data.width - data.ox;
  const zi = -data.oz;
  // (o contorno começa no canto do mapa; o resto é a praia, do norte para o sul)
  let l: [number, number][] = [];
  for (let k = 0; k < r.length; k += 2) if (!(r[k] > xf - 2 && r[k + 1] < zi + 2)) l.push([r[k], r[k + 1]]);
  if (l[0][1] > l[l.length - 1][1]) l.reverse();
  const estica = (a: [number, number], b: [number, number]): [number, number] => {
    const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    return [a[0] + ((a[0] - b[0]) / d) * SOBRA, a[1] + ((a[1] - b[1]) / d) * SOBRA];
  };
  l = [estica(l[0], l[1]), ...l, estica(l[l.length - 1], l[l.length - 2])];
  for (let v = 0; v < 3; v++) {
    const n: [number, number][] = [l[0]];
    for (let i = 0; i + 1 < l.length; i++) {
      const [a, b] = [l[i], l[i + 1]];
      n.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    n.push(l[l.length - 1]);
    l = n;
  }
  const pontos: Beira[] = [];
  let falta = 0;
  let s = 0;
  for (let i = 0; i + 1 < l.length; i++) {
    const [a, b] = [l[i], l[i + 1]];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let t = falta;
    for (; t < d; t += AO_LONGO) {
      pontos.push({ x: a[0] + ((b[0] - a[0]) * t) / d, z: a[1] + ((b[1] - a[1]) * t) / d, nx: 0, nz: 0, s });
      s += AO_LONGO;
    }
    falta = t - d;
  }
  // múltiplo do pedaço, para as emendas caírem certas
  pontos.length = Math.floor((pontos.length - 1) / COLUNAS) * COLUNAS + 1;
  const vira = () => {
    pontos.forEach((p, i) => {
      const a = pontos[Math.max(0, i - 6)];
      const b = pontos[Math.min(pontos.length - 1, i + 6)];
      const d = Math.hypot(b.x - a.x, b.z - a.z);
      p.nx = (b.z - a.z) / d;
      p.nz = -(b.x - a.x) / d;
    });
  };
  vira();
  // cada ponto vai para onde o chão cruza o nível da água, e a linha é alisada de novo
  const anda = pontos.map((p) => {
    for (let o = -14; o < 14; o += 0.5) if (data.heightAt(p.x + p.nx * o, p.z + p.nz * o) <= w.level) return o;
    return 0;
  });
  pontos.forEach((p, i) => {
    let q = 0;
    let n = 0;
    for (let k = -8; k <= 8; k++) if (anda[i + k] !== undefined) { q += anda[i + k]; n++; }
    p.x += (p.nx * q) / n;
    p.z += (p.nz * q) / n;
  });
  vira();
  return { nivel: w.level, pontos };
}

/** Contorno do mar liso: da ponta de fora da faixa até o horizonte. */
export function marLiso(data: CityData, c: CostaDoMar): THREE.Vector2[] {
  const LONGE = 2600;
  const xf = data.width - data.ox + LONGE;
  const zi = -data.oz - LONGE;
  // (os mesmos pontos da faixa das ondas: se pular algum, abre fresta entre as duas)
  const o = c.pontos.map((p) => new THREE.Vector2(p.x + p.nx * FORA, p.z + p.nz * FORA));
  return [...o, new THREE.Vector2(xf, o[o.length - 1].y), new THREE.Vector2(xf, zi), new THREE.Vector2(o[0].x, zi)];
}

/** A conta da onda, igual no vértice (altura) e no ponto (espuma): d = distância da beira, s = ao longo dela. */
const ONDA = `
uniform float uT;
float ruga(float s) { return 0.3 * sin(s * 0.021 + 1.0) + 0.22 * sin(s * 0.057 + uT * 0.021) + 0.1 * sin(s * 0.13 - uT * 0.05); }
float porte(float n, float s) { return 0.74 + 0.2 * sin(n * 2.4 + s * 0.017) + 0.16 * sin(n * 5.1 - s * 0.041); }
// altura, lugar dentro da onda (0 = crista, perto de 1 = a frente), quanto já quebrou, porte
vec4 onda(float d, float s) {
  float fi = log(1.0 + max(d, -4.0) * 0.045) / 0.045 / 1.9 / ${PERIODO.toFixed(1)} + uT / ${PERIODO.toFixed(1)} + ruga(s);
  float n = floor(fi);
  float f = fi - n;
  float a0 = porte(n, s);
  float a1 = porte(n + 1.0, s);
  float dq = 25.0 * mix(a0, a1, step(0.6, f));
  float q = smoothstep(dq + 5.0, dq - 3.0, d);
  float larg = mix(0.36, 0.09, q);
  float cai = mix(2.6, 4.6, q);
  float fim = exp(-(1.0 - larg) * cai);
  float h = f < 1.0 - larg ? a0 * exp(-f * cai) : mix(a0 * fim, a1, smoothstep(1.0 - larg, 1.0, f));
  // cresce chegando no raso, quebra e chega baixinha na areia
  float A = d > 24.0 ? mix(1.02, 0.0, pow(clamp((d - 24.0) / ${(FORA - 24).toFixed(1)}, 0.0, 1.0), 0.45)) : mix(0.1, 1.02, smoothstep(0.0, 24.0, d));
  return vec4((h - 0.24) * A, f, q, mix(a0, a1, step(1.0 - larg, f)));
}
// o quanto a última onda subiu na areia: vai depressa e volta devagar
float sobe(float s) {
  float fi = uT / ${PERIODO.toFixed(1)} + ruga(s);
  float f = fract(fi);
  return smoothstep(0.0, 0.3, f) * (1.0 - smoothstep(0.34, 0.98, f)) * porte(floor(fi) + 0.0, s) * 0.46;
}
float nivelEm(float d, float s) { return onda(d, s).x * smoothstep(-1.5, 3.0, d) + sobe(s) * exp(-max(d, 0.0) / 8.0) - 0.03 * smoothstep(20.0, 0.0, d); }`;

const VERT = `
#include <common>
#include <fog_pars_vertex>
${ONDA}
attribute vec4 mar; // distância da beira, ao longo dela, direção do mar
uniform float uNivel;
varying vec3 vWp;
varying vec3 vN;
varying vec3 vM;
void main() {
  float d = mar.x, s = mar.y;
  float y = nivelEm(d, s);
  float ed = (nivelEm(d + 0.7, s) - nivelEm(d - 0.7, s)) / 1.4;
  float es = (nivelEm(d, s + 2.0) - y) / 2.0;
  vec2 n = vec2(cos(mar.z), sin(mar.z));
  vN = vec3(-ed * n.x + es * n.y, 1.0, -ed * n.y - es * n.x);
  float chao = position.y;
  vM = vec3(d, s, chao);
  vWp = vec3(position.x, max(uNivel + y, chao + 0.035), position.z);
  // (a água de verdade, para a lâmina fina: pode ficar abaixo da areia)
  vM.z = uNivel + y - chao;
  vec4 mvPosition = viewMatrix * vec4(vWp, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const PONTO = `
#include <common>
#include <fog_pars_fragment>
${ONDA}
uniform sampler2D tOnda;
uniform sampler2D tLuz;
uniform sampler2D tCorLuz;
uniform vec4 uLuz;
uniform vec3 uTopo, uHor, uSol, uDir;
uniform float uDia, uPoste, uNivel;
varying vec3 vWp;
varying vec3 vN;
varying vec3 vM;
${REFLETE}
void main() {
  vec3 V = cameraPosition - vWp;
  float dist = length(V);
  V /= dist;
  vec2 p = vWp.xz;
  vec3 a1 = texture2D(tOnda, p * 0.041 + vec2(uT * 0.011, uT * 0.007)).xyz;
  vec3 a2 = texture2D(tOnda, p * 0.137 + vec2(-uT * 0.021, uT * 0.016)).xyz;
  vec2 n = a1.xy + a2.xy - 1.0;
  float prof = vM.z;
  float funda = smoothstep(0.0, 0.35, prof);
  float forca = 0.3 * mix(1.0, 0.3, smoothstep(30.0, 200.0, dist)) * mix(0.25, 1.0, funda);
  vec3 N = normalize(normalize(vN) + vec3(n.x * forca, 0.0, n.y * forca));
  float fres = 0.03 + 0.97 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  vec3 R = reflect(-V, N);
  R.y = abs(R.y);
  vec3 ceu = mix(uHor, uTopo, 1.0 - exp(-3.0 * R.y * R.y / (R.y + 0.06)));
  ceu = espelhado(ceu, vWp, N.xz * 0.12, uNivel);
  float sl = max(dot(R, uDir), 0.0);
  ceu += uSol * uDia * (pow(sl, 260.0) * 2.2 + pow(sl, 22.0) * 0.14);
  vec4 L = texture2D(tLuz, (p + uLuz.xy) * uLuz.zw);
  vec3 poste = ${corDaLuz('p')} * L.b * uPoste;
  float dia = mix(0.05, 1.0, uDia);
  vec4 o = onda(vM.x, vM.y);
  float pr = max(prof, 0.0);
  // água: verde-clara no raso, com a areia que a onda levanta, e azul no fundo
  vec3 raso = mix(vec3(0.36, 0.38, 0.28), vec3(0.2, 0.42, 0.38), smoothstep(0.1, 0.9, pr));
  vec3 c = mix(raso, vec3(0.012, 0.12, 0.19), 1.0 - exp(-pr * 1.0)) * dia * (0.9 + 0.35 * (a2.z - 0.5));
  // a crista fina, antes de quebrar, deixa passar a luz
  float alta = smoothstep(0.12, 0.62, o.x);
  c += vec3(0.02, 0.17, 0.13) * dia * alta * (1.0 - o.z * 0.7);
  c = mix(c, ceu, fres * mix(1.0, 0.55, alta));
  c += poste * (0.05 + 0.3 * fres) * (0.6 + 0.8 * a2.z);
  float alfa = clamp(mix(0.25, 0.97, 1.0 - exp(-pr * 2.2)) + fres * 0.6, 0.0, 1.0);
  // espuma: ferve na crista que quebra, desce pela frente e fica em rendas para trás
  float r1 = texture2D(tOnda, p * 0.19 + vec2(uT * 0.03, -uT * 0.02)).z;
  float r2 = texture2D(tOnda, p * 0.57 + vec2(-uT * 0.05, uT * 0.04)).z;
  float renda = r1 * 0.6 + r2 * 0.5;
  float frente = smoothstep(0.9, 1.0, o.y);
  float k = o.z * (max(exp(-o.y * 9.0), frente) * 0.85 + exp(-o.y * 2.6) * 0.34) * smoothstep(-2.0, 5.0, vM.x);
  k = max(k, (1.0 - o.z) * exp(-o.y * 26.0) * smoothstep(34.0, 28.0, vM.x) * 0.5);
  // na areia: a borda branca da língua d'água e as rendas que ela larga voltando
  float lingua = smoothstep(9.0, 2.0, vM.x);
  k = max(k, lingua * (smoothstep(0.075, 0.012, prof) * 0.8 + 0.24));
  float espuma = smoothstep(1.02 - k * 0.95, 1.2 - k * 0.8, renda) * smoothstep(0.0, 0.012, prof);
  vec3 branca = vec3(0.88, 0.92, 0.92) * (max(dia, 0.1) * (0.8 + 0.25 * r2)) + poste * 0.8;
  c = mix(c, branca, espuma * 0.94);
  alfa = max(alfa * smoothstep(0.0, 0.05, prof), espuma * 0.95);
  // areia que a onda acabou de molhar: mais escura e espelhada
  float g = vWp.y - uNivel;
  float molha = (1.0 - smoothstep(0.24, 0.44, g + (r1 - 0.5) * 0.16)) * (1.0 - smoothstep(0.0, 0.03, prof));
  float fm = 0.03 + 0.6 * pow(1.0 - max(V.y, 0.0), 4.0);
  vec3 cm = mix(vec3(0.17, 0.125, 0.075) * dia, espelhado(mix(uHor, uTopo, 0.35), vWp, vec2(0.0), uNivel), fm) + poste * 0.12;
  float am = molha * clamp(0.42 + fm * 0.7, 0.0, 0.9);
  gl_FragColor = vec4(mix(cm, c, smoothstep(0.0, 0.02, prof)), prof > 0.0 ? max(alfa, am) : am);
  if (gl_FragColor.a < 0.004) discard;
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

interface Pedaco {
  perto: THREE.Mesh;
  longe: THREE.Mesh;
  x: number;
  z: number;
}

export class Mar {
  private pedacos: Pedaco[] = [];
  private som: LoopSound;

  /** `agua`: os valores do mar liso (céu, relógio, textura das ondas), para os dois combinarem. */
  constructor(
    scene: THREE.Scene,
    data: CityData,
    private c: CostaDoMar,
    agua: Record<string, THREE.IUniform>,
    private audio: AudioManager,
  ) {
    const u: Record<string, THREE.IUniform> = { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uNivel: { value: c.nivel }, tLuz: LUZ.tex, tCorLuz: LUZ.cor, uLuz: LUZ.ref, uPoste: LUZ.lamp, ...ESPELHO };
    for (const n of ['tOnda', 'uT', 'uTopo', 'uHor', 'uSol', 'uDir', 'uDia']) u[n] = agua[n];
    const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: PONTO, transparent: true, fog: true, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    AGUAS.push(mat);
    const F = FILAS.length;
    const indice = (salto: number): number[] => {
      const idx: number[] = [];
      for (let i = 0; i < COLUNAS; i += salto) {
        for (let j = 0; j + salto < F; j += salto) {
          const a = i * F + j;
          const b = a + salto * F;
          idx.push(a, b, a + salto, a + salto, b, b + salto);
        }
      }
      return idx;
    };
    const [cheio, meio] = [indice(1), indice(2)];
    for (let q = 0; q + COLUNAS < c.pontos.length; q += COLUNAS) {
      const pos: number[] = [];
      const mar: number[] = [];
      for (let i = 0; i <= COLUNAS; i++) {
        const p = c.pontos[q + i];
        for (const d of FILAS) {
          const [x, z] = [p.x + p.nx * d, p.z + p.nz * d];
          pos.push(x, data.heightAt(x, z), z);
          mar.push(d, p.s, Math.atan2(p.nz, p.nx), 0);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('mar', new THREE.Float32BufferAttribute(mar, 4));
      g.setIndex(cheio);
      g.computeBoundingSphere();
      g.boundingSphere!.radius += 1.5;
      const g2 = new THREE.BufferGeometry();
      g2.setAttribute('position', g.getAttribute('position'));
      g2.setAttribute('mar', g.getAttribute('mar'));
      g2.setIndex(meio);
      g2.boundingSphere = g.boundingSphere;
      const faz = (geo: THREE.BufferGeometry, nome: string) => {
        const m = new THREE.Mesh(geo, mat);
        m.name = nome;
        m.userData.sempre = true;
        m.matrixAutoUpdate = false;
        m.renderOrder = 3;
        m.visible = false;
        scene.add(m);
        return m;
      };
      const meioP = c.pontos[q + COLUNAS / 2];
      this.pedacos.push({ perto: faz(g, 'ondas'), longe: faz(g2, 'ondas de longe'), x: meioP.x + meioP.nx * 15, z: meioP.z + meioP.nz * 15 });
    }
    this.som = audio.loop('mar', new THREE.Vector3(c.pontos[0].x, c.nivel, c.pontos[0].z), 0.75, 120);
  }

  /** `alcance`: até onde se enxerga (m). */
  update(camera: THREE.Vector3, alcance: number): void {
    for (const p of this.pedacos) {
      const d = Math.hypot(p.x - camera.x, camera.y - this.c.nivel, p.z - camera.z) - 55;
      p.perto.visible = d < 75;
      p.longe.visible = d >= 75 && d < alcance;
    }
    // o barulho vem do pedaço de praia mais perto
    let melhor = Infinity;
    for (const p of this.c.pontos) {
      const d = (p.x - camera.x) ** 2 + (p.z - camera.z) ** 2;
      if (d < melhor) {
        melhor = d;
        this.som.pos.set(p.x, this.c.nivel, p.z);
      }
    }
    this.audio.setOn(this.som, melhor < 150 * 150);
  }
}
