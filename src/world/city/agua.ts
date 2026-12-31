import { costaDoMar, marLiso, type CostaDoMar } from '../natureza/Mar';
import * as THREE from 'three';
import { AGUAS, ESPELHO, REFLETE } from '../../visual/nivel';
import type { CityData } from './CityData';
import { FUNDO_MAX, LUZ, corDaLuz } from './luz';
import type { CoresDoCeu } from '../Ceu';
import { descida, type Cachoeira } from '../natureza/relevo';

/**
 * Água da cidade (mar, lagoas e riachos) numa malha só: ondinhas que andam, reflexo do céu e do
 * sol, fundo claro na beira e espuma chegando na areia da praia. A profundidade de cada ponto vem
 * no canal alfa do mapa de luz (luz.ts), por isso a margem some suave em vez de cortar reto.
 */

/** Desenho das ondas: inclinação em x e z (vermelho e verde) e a altura (azul), sem emenda. */
function ondas(): THREE.DataTexture {
  const N = 128;
  const h = new Float32Array(N * N);
  // soma de senos com direções e fases sorteadas: repete certinho na borda
  let seed = 77;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 26; k++) {
    const fx = Math.round((rnd() - 0.5) * 18);
    const fy = Math.round((rnd() - 0.5) * 18);
    const f = Math.hypot(fx, fy) || 1;
    const a = 1 / f ** 0.9;
    const fase = rnd() * 6.283;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] += a * Math.sin(((fx * x + fy * y) / N) * 6.2832 + fase);
  }
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of h) {
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  const d = new Uint8Array(N * N * 4);
  const at = (x: number, y: number) => (h[((y + N) % N) * N + ((x + N) % N)] - lo) / (hi - lo);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4;
      d[i] = THREE.MathUtils.clamp(127.5 + (at(x + 1, y) - at(x - 1, y)) * 900, 0, 255);
      d[i + 1] = THREE.MathUtils.clamp(127.5 + (at(x, y + 1) - at(x, y - 1)) * 900, 0, 255);
      d[i + 2] = at(x, y) * 255;
      d[i + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(d, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

const VERTICE = `
attribute vec3 agua;
varying vec3 vWp;
varying vec3 vAg;
#include <fog_pars_vertex>
void main() {
  vWp = position;
  vAg = agua;
  vec4 mvPosition = viewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const PONTO = `
uniform sampler2D tOnda;
uniform sampler2D tLuz;
uniform sampler2D tCorLuz;
uniform vec4 uLuz;
uniform vec3 uTopo;
uniform vec3 uHor;
uniform vec3 uSol;
uniform vec3 uDir;
uniform float uDia;
uniform float uT;
uniform float uPoste;
varying vec3 vWp;
varying vec3 vAg;
#include <fog_pars_fragment>
${REFLETE}
void main() {
  vec3 V = cameraPosition - vWp;
  float dist = length(V);
  V /= dist;
  float mar = 1.0 - step(0.5, vAg.x);
  vec2 p = vWp.xz;
  vec3 a1 = texture2D(tOnda, p * 0.041 + vec2(uT * 0.011, uT * 0.007)).xyz;
  vec3 a2 = texture2D(tOnda, p * 0.137 + vec2(-uT * 0.021, uT * 0.016)).xyz;
  vec2 n = a1.xy + a2.xy - 1.0;
  float forca = mix(0.13, 0.3, mar) * mix(1.0, 0.3, smoothstep(30.0, 200.0, dist));
  vec3 N = normalize(vec3(n.x * forca, 1.0, n.y * forca));
  float fres = 0.03 + 0.97 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  vec3 R = reflect(-V, N);
  R.y = abs(R.y);
  vec3 ceu = mix(uHor, uTopo, 1.0 - exp(-3.0 * R.y * R.y / (R.y + 0.06)));
  if (vAg.x < 1.5) ceu = espelhado(ceu, vWp, n * mix(0.02, 0.05, mar), vWp.y);
  float s = max(dot(R, uDir), 0.0);
  ceu += uSol * uDia * (pow(s, 260.0) * 2.2 + pow(s, 22.0) * 0.14);
  vec4 L = texture2D(tLuz, (p + uLuz.xy) * uLuz.zw);
  float prof = vAg.x > 1.5 ? vAg.y : L.a * ${FUNDO_MAX}.0;
  float dia = mix(0.05, 1.0, uDia);
  vec3 raso = mix(vec3(0.17, 0.22, 0.13), vec3(0.2, 0.42, 0.38), mar);
  vec3 fundo = mix(vec3(0.03, 0.085, 0.075), vec3(0.012, 0.12, 0.19), mar);
  vec3 c = mix(raso, fundo, 1.0 - exp(-prof * 1.2)) * dia * (0.9 + 0.35 * (a2.z - 0.5));
  c = mix(c, ceu, fres);
  c += ${corDaLuz('p')} * L.b * uPoste * (0.05 + 0.3 * fres) * (0.6 + 0.8 * a2.z);
  float alfa = clamp(mix(0.35, 0.97, 1.0 - exp(-prof * 2.4)) + fres * 0.6, 0.0, 1.0);
  if (vAg.z > 0.004) {
    // espuma no pé da cachoeira: ferve onde a água bate e se espalha em rendas
    float r1 = texture2D(tOnda, p * 0.23 + vec2(uT * 0.09, -uT * 0.06)).z;
    float r2 = texture2D(tOnda, p * 0.61 + vec2(-uT * 0.13, uT * 0.11)).z;
    float esp = smoothstep(0.92 - vAg.z * 0.75, 1.12 - vAg.z * 0.55, r1 * 0.6 + r2 * 0.5);
    c = mix(c, vec3(0.86, 0.91, 0.92) * dia, esp * 0.9);
    alfa = max(alfa, esp * 0.95);
  }
  gl_FragColor = vec4(c, alfa * smoothstep(0.0, 0.07, prof));
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

/** Quantos metros o ponto está para dentro do contorno (0 se estiver fora). */
function adentro(c: ArrayLike<number>, x: number, z: number): number {
  let dentro = false;
  let d2 = Infinity;
  for (let i = 0, j = c.length - 2; i < c.length; j = i, i += 2) {
    const [x0, z0, x1, z1] = [c[j], c[j + 1], c[i], c[i + 1]];
    if (z1 > z !== z0 > z && x < ((x0 - x1) * (z - z1)) / (z0 - z1) + x1) dentro = !dentro;
    const [ex, ez] = [x1 - x0, z1 - z0];
    const t = Math.max(0, Math.min(1, ((x - x0) * ex + (z - z0) * ez) / (ex * ex + ez * ez || 1)));
    d2 = Math.min(d2, (x0 + ex * t - x) ** 2 + (z0 + ez * t - z) ** 2);
  }
  return dentro ? Math.sqrt(d2) : 0;
}

/** A água parada do poço de uma cachoeira, com a fundura de verdade e a espuma mais forte no pé da queda. */
function poco(data: CityData, c: Cachoeira, larg: number, pos: number[], tipo: number[], idx: number[]): void {
  const PASSO = 1.1;
  const { s: ps, rs, rt } = c.poco;
  const fim = ps + rs + 1.5;
  const ini = -1;
  const lado = rt * 1.25;
  const nS = Math.ceil((fim - ini) / PASSO);
  const nT = Math.ceil((lado * 2) / PASSO);
  const base = pos.length / 3;
  // (na queda reta a pedra avança mais para dentro do poço)
  const pe = descida(c.degraus) + (c.degraus > 1 ? 2.2 : 5);
  const meia = larg / 2 + 0.7;
  for (let i = 0; i <= nS; i++) {
    const s = ini + ((fim - ini) * i) / nS;
    // no fim o poço vai afinando até a largura do riacho, com a mesma fundura desenhada na fita dele
    const k = THREE.MathUtils.smoothstep(s, fim - 5, fim);
    for (let j = 0; j <= nT; j++) {
      const t = -lado + (lado * 2 * j) / nT;
      const x = c.x + c.dx * s + c.nx * t;
      const z = c.z + c.dz * s + c.nz * t;
      const fita = Math.max(0, 0.8 - (0.8 * Math.abs(t)) / meia);
      const fundo = Math.max(0, c.pe - data.heightAt(x, z));
      pos.push(x, c.pe, z);
      const d = Math.hypot(Math.max(0, Math.abs(t) - c.larg * 0.42), Math.max(0, s - pe));
      tipo.push(2, fundo * (1 - k) + Math.min(fundo + 0.1, fita) * k, Math.exp(-d / 3.2));
      if (!i || !j) continue;
      const a = base + i * (nT + 1) + j;
      const b = a - nT - 1;
      idx.push(b - 1, b, a - 1, a - 1, b, a);
    }
  }
}

export class Agua {
  readonly mesh: THREE.Mesh | null;
  readonly mat: THREE.ShaderMaterial;
  /** A linha da praia, para as ondas. */
  readonly costa: CostaDoMar | null;

  constructor(data: CityData, ceu: CoresDoCeu) {
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERTICE,
      fragmentShader: PONTO,
      transparent: true,
      fog: true,
      toneMapped: false,
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
        ...ceu,
        tOnda: { value: ondas() },
        tLuz: LUZ.tex,
        tCorLuz: LUZ.cor,
        uLuz: LUZ.ref,
        uPoste: LUZ.lamp,
        ...ESPELHO,
        uT: { value: 0 },
      },
    });
    AGUAS.push(this.mat);
    const pos: number[] = [];
    const tipo: number[] = [];
    const idx: number[] = [];
    const costa = costaDoMar(data);
    this.costa = costa;
    for (const w of data.waters) {
      for (const rings of w.polys) {
        // (a beira da praia é das ondas, em natureza/Mar.ts; daí o mar liso vai até o horizonte)
        const v2 = w.nome === 'Mar' && costa ? [marLiso(data, costa)] : rings.map((r) => Array.from({ length: r.length / 2 }, (_, k) => new THREE.Vector2(r[k * 2], r[k * 2 + 1])));
        const todos = v2.flat();
        const base = pos.length / 3;
        for (const q of todos) {
          pos.push(q.x, w.level, q.y);
          tipo.push(w.nome === 'Mar' ? 0 : 1, 0, 0);
        }
        for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(v2[0], v2.slice(1))) {
          const A = todos[a];
          const B = todos[b];
          const C = todos[c];
          const cima = (B.x - A.x) * (C.y - A.y) - (C.x - A.x) * (B.y - A.y) < 0;
          idx.push(base + a, base + (cima ? b : c), base + (cima ? c : b));
        }
      }
    }
    // riachos: uma fita acompanhando o leito, mais rasa nas beiras, que some dentro da lagoa ou do mar
    const margens = data.waters.flatMap((w) => w.polys.map((rings) => rings[0]));
    for (const r of data.rivers) {
      const n = r.x.length;
      const half = r.largura / 2 + 0.7;
      for (let i = 0; i < n; i++) {
        const a = Math.max(0, i - 1);
        const b = Math.min(n - 1, i + 1);
        let dx = r.x[b] - r.x[a];
        let dz = r.z[b] - r.z[a];
        const l = Math.hypot(dx, dz) || 1;
        dx /= l;
        dz /= l;
        const base = pos.length / 3;
        const some = Math.max(0, 1 - Math.max(0, ...margens.map((m) => adentro(m, r.x[i], r.z[i]))) / 7);
        for (const o of [-1, 0, 1]) {
          pos.push(r.x[i] - dz * half * o, r.y[i], r.z[i] + dx * half * o);
          tipo.push(2, (o === 0 ? 0.8 : 0) * some, 0);
        }
        if (i === 0 || (r.corte && i > r.corte[0] && i <= r.corte[1])) continue;
        const p = base - 3;
        idx.push(p, p + 1, base, p + 1, base + 1, base, p + 1, p + 2, base + 1, p + 2, base + 2, base + 1);
      }
    }
    for (const c of data.cachoeiras) poco(data, c, c.rio, pos, tipo, idx);
    if (!idx.length) {
      this.mesh = null;
      return;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('agua', new THREE.Float32BufferAttribute(tipo, 3));
    g.setIndex(idx);
    g.computeBoundingSphere();
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.name = 'agua';
    this.mesh.renderOrder = 2;
    this.mesh.matrixAutoUpdate = false;
  }

  update(dt: number): void {
    // o relógio das ondas dá a volta sem pulo perceptível (evita perder precisão no celular)
    this.mat.uniforms.uT.value = (this.mat.uniforms.uT.value + dt) % 4000;
  }
}
