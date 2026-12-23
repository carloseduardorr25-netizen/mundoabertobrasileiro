import * as THREE from 'three';
import type { AudioManager } from '../../core/Audio';
import type { Builder } from '../Builder';
import type { City } from '../city/City';
import { LUZ, corDaLuz } from '../city/luz';
import { LF, PB, cor, rng, type V3 } from '../city/malha';
import { ESPECIES, arvore } from '../city/arvores';
import { plaqueTexture } from '../textures';
import { Kit } from '../Kit';
import { MUSGO, ROCHA, ROCHA_CLARA, muralha, pedra, ruido3, type Solido } from './pedra';
import { descida, ferradura, macio, type Cachoeira } from './relevo';

/**
 * As duas cachoeiras: o paredão de pedra em volta do poço, a água caindo (com a espuma, a névoa e o
 * barulho), as pedras soltas e a placa. O morro e o poço em si são do relevo (`relevo.ts`).
 */

/** Até onde a pedra e a água aparecem (m) e até onde aparece a névoa. */
const LONGE = 300;
const LONGE_NEVOA = 110;
/** Meia largura do paredão e distância entre as colunas dele (m). */
const LADO = 57;
const COLUNA = 1.15;

const MADEIRA = cor('#6b4a30');

/** Um ponto do perfil: distância da beirada, altura, e quanto é degrau (1 = deitado). */
type Perfil = { s: number; y: number; deitado: number }[];

class Queda {
  /** Meia largura da água. */
  readonly h: number;
  /** Comprimento da descida e altura de cada degrau. */
  readonly L: number;
  private cache = new Map<number, Perfil>();
  /** Quanto o riacho desvia para o lado a `s` metros da beirada. */
  private rio: [number, number][] = [];

  constructor(
    readonly c: Cachoeira,
    readonly chao: (x: number, z: number) => number,
  ) {
    this.h = c.larg / 2;
    this.L = descida(c.degraus);
  }

  segue(r: { x: ArrayLike<number>; z: ArrayLike<number> }): void {
    const { c } = this;
    for (let i = 0; i < r.x.length; i++) {
      const [x, z] = [r.x[i] - c.x, r.z[i] - c.z];
      if (Math.hypot(x, z) < 90) this.rio.push([x * c.dx + z * c.dz, x * c.nx + z * c.nz]);
    }
    this.rio.sort((a, b) => a[0] - b[0]);
  }

  eixo(s: number): number {
    const k = this.rio.findIndex((p) => p[0] > s);
    if (k < 1) return this.rio[k]?.[1] ?? 0;
    const [a, b] = [this.rio[k - 1], this.rio[k]];
    return a[1] + ((b[1] - a[1]) * (s - a[0])) / (b[0] - a[0]);
  }

  P(s: number, t: number, y: number): V3 {
    const { c } = this;
    return [c.x + c.dx * s + c.nx * t, y, c.z + c.dz * s + c.nz * t];
  }

  H(s: number, t: number): number {
    const p = this.P(s, t, 0);
    return this.chao(p[0], p[2]);
  }

  /** O corte da pedra a `t` metros do meio, de cima para baixo. */
  perfil(t: number): Perfil {
    const k = Math.round(t * 100);
    let r = this.cache.get(k);
    if (!r) this.cache.set(k, (r = this.corta(t)));
    return r;
  }

  private corta(t: number): Perfil {
    const { c, h, L } = this;
    const D = c.degraus;
    const at = Math.abs(t);
    const borda = ferradura(t, c.larg);
    /** Nos degraus a pedra avança só onde passa a água. */
    const w = D > 1 ? 1 - macio(h + 0.6, h + 5, at) : 0;
    /** Na água a pedra é lisa; nos lados, bruta. */
    const bruta = 0.3 + 0.7 * macio(h - 0.2, h + 2.4, at);
    /** Nas pontas o paredão entra na terra. */
    const some = macio(LADO - 1, LADO - 15, at);
    const alto = Math.max(this.H(borda - 5, t), this.H(borda - 3.6, t));
    const margem = macio(h + 0.2, h + 3, at);
    const crista = (ruido3(t * 0.33 + c.x, 3.1, 0) * 1.5 - 0.35) * margem * some;
    const yT = (c.topo - 0.16) * (1 - margem) + (alto + 0.12 + crista) * margem;
    const yB = Math.min(this.H(borda + L * w + 3.2, t), this.H(borda + L * w + 5, t)) - 0.7;
    const out: Perfil = [
      { s: borda - 7.5, y: this.H(borda - 7.5, t) - 0.35, deitado: 1 },
      { s: borda - 3.4, y: yT - 0.12, deitado: 1 },
      { s: borda - 1.1, y: yT + 0.05, deitado: 1 },
    ];
    const dy = (yT - yB) / D;
    const R = D > 1 ? 5 : 13;
    for (let k = 0; k < D; k++) {
      const base = borda + k * 4.6 * w;
      for (let j = 0; j <= R; j++) {
        const v = j / R;
        const y = yT - (k + v) * dy;
        const p = this.P(base, t, y);
        const bloco = ruido3(p[0] * 0.42, y * 0.55, p[2] * 0.42) - 0.4;
        const miudo = ruido3(p[0] * 1.3, y * 1.5, p[2] * 1.3) - 0.5;
        // camadas da rocha: cada uma sai um pouco mais que a de cima
        const cam = y * 0.62 + ruido3(p[0] * 0.13, y * 0.1, p[2] * 0.13) * 2.4;
        const f = cam - Math.floor(cam);
        const camada = (f < 0.78 ? 0.55 - f * 0.5 : 0.16 + (f - 0.78) * 1.77) * 1.0;
        let s = base + (j === 0 ? 0 : 0.35 + v * (D > 1 ? 0.5 : 1.5)) + (bloco * 2.1 + miudo * 0.6 + camada) * bruta * (j === 0 ? 0.35 : 1);
        s -= (1 - some) * 3.2;
        // a terra nunca fura a pedra
        if (some > 0.3) for (let q = 0; q < 40 && Math.max(this.H(s, t), this.H(s, t - 1.2), this.H(s, t + 1.2)) > y - 0.3; q++) s += 0.25;
        out.push({ s, y, deitado: 0 });
      }
      if (k < D - 1) {
        // o patamar, com uma beirinha que segura a água
        const fim = borda + (k + 1) * 4.6 * w;
        const y = yT - (k + 1) * dy;
        const ini = out[out.length - 1].s;
        out.push({ s: Math.max(ini, ini + (fim - ini) * 0.5), y: y - 0.12 * w, deitado: 1 });
      }
    }
    return out;
  }
}

/** O paredão inteiro, de uma ponta à outra da ferradura. */
function paredao(b: PB, q: Queda, sol: Solido): void {
  const n = Math.round((LADO * 2) / COLUNA);
  const ts = Array.from({ length: n + 1 }, (_, i) => -LADO + i * COLUNA);
  const cols = ts.map((t) => q.perfil(t));
  muralha(b, {
    p: cols.map((c, i) => c.map((p) => q.P(p.s, ts[i], p.y))),
    fora: () => [q.c.dx, q.c.dz],
    pinta: (i, j, N, p, col) => {
      const t = Math.abs(ts[i]);
      // molhada perto da água, com limo onde junta terra, escura nas reentrâncias
      const molha = 1 - macio(q.h + 0.4, q.h + 3.2, t);
      const f = ruido3(p[0] * 0.9, p[1] * 0.35, p[2] * 0.9);
      col.copy(ROCHA).lerp(ROCHA_CLARA, ruido3(p[0] * 0.21, p[1] * 0.33, p[2] * 0.21));
      col.lerp(MUSGO, Math.min(0.85, macio(0.35, 0.8, N[1]) * 0.8 * macio(q.h, q.h + 2, t) + macio(0.52, 0.8, f) * 0.6));
      const fundo = cols[i][j].s - (cols[Math.max(0, i - 2)][j].s + cols[Math.min(n, i + 2)][j].s) / 2;
      return Math.min(1.15, Math.max(0.5, 0.94 + fundo * 0.22)) * (1 - 0.5 * molha) * (0.72 + 0.28 * macio(q.c.pe - 0.2, q.c.pe + 2.4, p[1]));
    },
  }, sol);
}

/** Samambaias e galhos pendurados na pedra, e as pedras soltas em volta do poço. */
function enfeites(b: PB, lf: LF, q: Queda, pedras: number[]): void {
  const { c } = q;
  const rnd = rng(Math.round(c.x * 7 + c.z * 3));
  const nada = { boxes: [], cyl: [] };
  for (let t = -LADO + 6; t < LADO - 6; t += 1.5 + rnd() * 1.6) {
    if (Math.abs(t) < q.h + 0.9) continue;
    const p = q.perfil(Math.round(t / COLUNA) * COLUNA);
    // na crista e em algum degrau da pedra
    const onde = rnd() < 0.5 ? 2 : 4 + Math.floor(rnd() * (p.length - 6));
    const [x, y, z] = q.P(p[onde].s + (onde > 2 ? 0.25 : -0.4), t, p[onde].y);
    if (y < c.pe + 0.6) continue;
    arvore(b, lf, x, y - 0.25, z, ESPECIES.arbusto, onde === 2 ? 1.5 + rnd() * 1.9 : 0.8 + rnd() * 1.0, rnd, nada, []);
  }
  const { s: ps, rs, rt } = c.poco;
  const solta = (s: number, t: number, r: number, molhada: number, afunda = 0.25) => {
    const y = q.H(s, t);
    const [x, , z] = q.P(s, t, 0);
    pedra(b, x, y + r * (0.3 - afunda), z, r, rnd, { molhada, limo: 0.7 * (1 - molhada * 0.6), n: r > 0.7 ? 4 : r > 0.3 ? 3 : 2 });
    if (r > 0.42) pedras.push(x, y, z, r);
  };
  // em volta do poço, menos onde a trilha chega
  const livre = (s: number, t: number) => {
    const [x, , z] = q.P(s, t, 0);
    return Math.hypot(x - c.chegada.x, z - c.chegada.z) > 3.4;
  };
  for (let i = 0; i < 74; i++) {
    const a = rnd() * 6.283;
    const k = 1.0 + rnd() * 0.42;
    const s = ps + Math.cos(a) * rs * k;
    const t = Math.sin(a) * rt * k;
    if (s < ferradura(t, c.larg) + 2.2 + (Math.abs(t) < q.h + 3 ? q.L : 0) || (s > ps + rs * 0.6 && Math.abs(t) < c.larg * 0.8) || !livre(s, t)) continue;
    const r = rnd() < 0.16 ? 0.9 + rnd() * 0.8 : 0.18 + rnd() * 0.5;
    solta(s, t, r, rnd() * 0.6);
  }
  // blocos caídos no pé da queda, dos dois lados da água
  for (let i = 0; i < 12; i++) {
    const l = i % 2 ? 1 : -1;
    const t = l * (q.h + 0.9 + rnd() * 3.4);
    solta(q.L * (rnd() < 0.5 ? 1 : 0.6) + 2 + rnd() * 2.6, t, 0.5 + rnd() * 0.9, 0.9, 0.1);
  }
  // riacho abaixo
  for (let i = 0; i < 46; i++) {
    const s = ps + rs + 3 + rnd() * 46;
    const l = rnd() < 0.5 ? 1 : -1;
    const eixo = q.eixo(s);
    const t = eixo + l * (c.larg * 0.5 + rnd() * 2.6);
    if (livre(s, t)) solta(s, t, 0.14 + rnd() ** 2 * 0.75, 0.5);
  }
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

/** `agua`: metros de lado, metros de caminho e quanto a água está em pé (0 deitada, 1 caindo). */
const PONTO = `
uniform sampler2D tOnda;
uniform sampler2D tLuz;
uniform vec4 uLuz;
uniform vec3 uHor;
uniform vec3 uTopo;
uniform float uDia;
uniform float uT;
uniform float uPoste;
uniform sampler2D tCorLuz;
uniform float uMeia;
varying vec3 vWp;
varying vec3 vAg;
#include <fog_pars_fragment>
void main() {
  float u = vAg.x;
  float v = vAg.y;
  float cai = vAg.z;
  float vel = mix(0.3, 1.0, cai);
  float a = texture2D(tOnda, vec2(u * 0.17, v * 0.035 - uT * 0.42 * vel)).z;
  float b = texture2D(tOnda, vec2(u * 0.46 + 0.31, v * 0.075 - uT * 0.62 * vel)).z;
  float c = texture2D(tOnda, vec2(u * 1.15 + 0.7, v * 0.16 - uT * 0.95 * vel)).z;
  float fio = a * 0.42 + b * 0.36 + c * 0.22;
  float beira = 1.0 - smoothstep(0.55, 1.0, abs(u) / uMeia + (b - 0.5) * 0.35);
  float cheio = smoothstep(0.30, 0.52, fio + beira * 0.24 - 0.06);
  float branca = mix(smoothstep(0.55, 0.8, fio), smoothstep(0.34, 0.66, fio) * 0.85 + 0.1, cai);
  float dia = mix(0.05, 1.0, uDia);
  vec3 funda = mix(vec3(0.10, 0.2, 0.18), uHor * 0.55, 0.35) ;
  vec3 cor = mix(funda * dia, vec3(0.86, 0.92, 0.94) * dia, branca);
  cor += mix(uHor, uTopo, 0.5) * 0.10 * (1.0 - branca);
  vec4 L = texture2D(tLuz, (vWp.xz + uLuz.xy) * uLuz.zw);
  cor += ${corDaLuz('vWp.xz')} * L.b * uPoste * (0.15 + 0.5 * branca);
  float alfa = beira * mix(0.55 + 0.4 * branca, cheio * (0.62 + 0.36 * branca), cai) * smoothstep(0.0, 0.8, v);
  if (alfa < 0.01) discard;
  gl_FragColor = vec4(cor, alfa);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

const NEVOA_V = `
attribute vec4 semente;
uniform float uT;
uniform float uTela;
varying float vA;
varying float vG;
#include <fog_pars_vertex>
void main() {
  float t = fract(semente.w + uT * (0.09 + 0.05 * semente.x));
  vec3 p = position + vec3(semente.x - 0.5, 0.0, semente.z - 0.5) * (1.0 + t * 4.0);
  p.y += (0.2 + 2.6 * semente.y) * t + 0.2;
  vA = sin(t * 3.1416) * (0.35 + 0.65 * semente.y);
  vG = semente.w * 6.283 + uT * 0.2 * (semente.x - 0.5);
  vec4 mvPosition = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  gl_PointSize = min(uTela * 0.42, uTela * (1.5 + 2.4 * t) / -mvPosition.z);
  // colada na câmera ela some (senão tapa a tela toda)
  vA *= smoothstep(1.5, 5.0, -mvPosition.z);
  #include <fog_vertex>
}`;

const NEVOA_P = `
uniform sampler2D tOnda;
uniform vec3 uHor;
uniform float uDia;
varying float vA;
varying float vG;
#include <fog_pars_fragment>
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float r = dot(q, q);
  if (r > 1.0) discard;
  float n = texture2D(tOnda, mat2(cos(vG), sin(vG), -sin(vG), cos(vG)) * q * 0.09 + vG).z;
  float a = (1.0 - r) * (1.0 - r) * smoothstep(0.2, 0.75, n) * vA * 0.34;
  gl_FragColor = vec4(mix(vec3(0.9, 0.94, 0.96), uHor, 0.25) * mix(0.06, 1.0, uDia), a);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

interface Feita {
  q: Queda;
  malhas: { m: THREE.Object3D; longe: number }[];
}

export class Cachoeiras {
  /** Quedas prontas: onde o som e o banho ficam. */
  private feitas: Feita[] = [];
  private tela = { value: 800 };
  /** Embaixo de cada queda, onde dá para tomar banho. */
  readonly banhos: THREE.Vector3[] = [];

  constructor(b: Builder, city: City, audio: AudioManager) {
    const { data } = city;
    const agua = city.agua.mat.uniforms;
    const comuns = { tOnda: agua.tOnda, uT: agua.uT, uTopo: agua.uTopo, uHor: agua.uHor, uDia: agua.uDia, tLuz: LUZ.tex, tCorLuz: LUZ.cor, uLuz: LUZ.ref, uPoste: LUZ.lamp };
    const nevoa = new THREE.ShaderMaterial({
      vertexShader: NEVOA_V,
      fragmentShader: NEVOA_P,
      transparent: true,
      depthWrite: false,
      fog: true,
      toneMapped: false,
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...comuns, uTela: this.tela },
    });
    for (const c of data.cachoeiras) {
      const q = new Queda(c, (x, z) => data.heightAt(x, z));
      const rio = data.rivers.find((r) => r.corte && Math.hypot(r.x[r.corte[0]] - c.x, r.z[r.corte[0]] - c.z) < 60);
      if (rio) q.segue(rio);
      const f: Feita = { q, malhas: [] };
      const mostra = (g: THREE.BufferGeometry | null, mat: THREE.Material, nome: string, sombra: boolean, longe = LONGE): void => {
        if (!g) return;
        const m = new THREE.Mesh(g, mat);
        m.receiveShadow = sombra;
        m.matrixAutoUpdate = false;
        m.name = nome;
        b.scene.add(m);
        f.malhas.push({ m, longe });
      };
      const pb = new PB();
      const lf = new LF();
      const sol: Solido = { v: [], i: [] };
      paredao(pb, q, sol);
      const pedras: number[] = [];
      enfeites(pb, lf, q, pedras);
      const kit = new Kit(b.physics);
      this.placa(b, kit, q);
      mostra(pb.geometry(), city.propMat, 'paredão', true);
      mostra(kit.pb.geometry(), city.nearMat, 'placa da cachoeira', true, 90);
      mostra(lf.geometry(), city.leafMat, 'folhas do paredão', false, 180);
      const R = b.physics.R;
      b.physics.world.createCollider(R.ColliderDesc.trimesh(new Float32Array(sol.v), new Uint32Array(sol.i)).setFriction(0.9));
      for (let i = 0; i < pedras.length; i += 4) b.physics.world.createCollider(R.ColliderDesc.ball(pedras[i + 3] * 0.8).setTranslation(pedras[i], pedras[i + 1], pedras[i + 2]));
      // a água que cai
      const mat = new THREE.ShaderMaterial({
        vertexShader: VERTICE,
        fragmentShader: PONTO,
        transparent: true,
        depthWrite: false,
        fog: true,
        toneMapped: false,
        side: THREE.DoubleSide,
        uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...comuns, uMeia: { value: q.h } },
      });
      mostra(this.lencol(q), mat, 'queda', false);
      f.malhas[f.malhas.length - 1].m.renderOrder = 3;
      const p = new THREE.Points(this.nevoa(q), nevoa);
      p.name = 'névoa';
      p.renderOrder = 4;
      p.matrixAutoUpdate = false;
      b.scene.add(p);
      f.malhas.push({ m: p, longe: LONGE_NEVOA });
      this.feitas.push(f);
      const [px, , pz] = q.P(q.L + 3, 0, 0);
      const pe = new THREE.Vector3(px, c.pe, pz);
      audio.loop('cachoeira', pe.clone().setY(c.pe + 2), 0.5, 95);
      this.banhos.push(pe);
    }
  }

  /** A folha de água, da beirada até o poço, um palmo na frente da pedra. */
  private lencol(q: Queda): THREE.BufferGeometry {
    const { c, h } = q;
    const n = Math.round(c.larg / 0.55);
    const pos: number[] = [];
    const at: number[] = [];
    const idx: number[] = [];
    let m = 0;
    for (let i = 0; i <= n; i++) {
      const t = -h + (i / n) * c.larg;
      const p = q.perfil(t);
      // começa em cima, no riacho, e passa pela beirada
      const pts: [number, number, number][] = [
        [-1.6, c.topo + 0.01, 0],
        [-0.5, c.topo, 0.1],
      ];
      let solta = -1;
      let pe = -Infinity;
      for (let j = 3; j < p.length; j++) {
        if (p[j].deitado) {
          pts.push([p[j].s, p[j].y + 0.2, 0]);
          solta = -1;
          continue;
        }
        if (p[j].y < c.pe - 0.05) {
          // o pé: corre por cima da pedra até entrar no poço
          const a = p[j - 1];
          pe = a.s + ((p[j].s - a.s) * Math.max(0, a.y - c.pe)) / Math.max(0.01, a.y - p[j].y);
          break;
        }
        // a água sai com impulso e cai em curva; se a pedra avança, ela escorre por cima
        if (solta < 0) solta = pts.length;
        const [s0, y0] = [Math.max(p[j].s, pts[solta - 1][0]), pts[solta - 1][1]];
        const queda = Math.max(0, y0 - p[j].y);
        const curva = pts[solta - 1][0] + 0.35 + 0.5 * Math.sqrt(queda);
        pts.push([Math.max(s0 + 0.16, curva), Math.min(p[j].y + (queda < 0.1 ? 0.12 : 0), y0), queda < 0.3 ? 0.5 : 1]);
      }
      const u = pts[pts.length - 1];
      pe = Math.max(pe, u[0]);
      pts.push([u[0] + 0.12, Math.min(u[1], c.pe + Math.max(0.12, (pe - u[0]) * 0.4)), 0.9]);
      pts.push([pe + 0.3, c.pe + 0.1, 0.6], [pe + 1.3, c.pe - 0.04, 0.4]);
      let v = 0;
      pts.forEach(([s, y, cai], j) => {
        if (j) v += Math.hypot(s - pts[j - 1][0], y - pts[j - 1][1]);
        pos.push(...q.P(s, t, y));
        at.push(t, v, cai);
      });
      m = pts.length;
      if (!i) continue;
      const a = pos.length / 3 - m;
      for (let j = 1; j < m; j++) idx.push(a - m + j - 1, a - m + j, a + j - 1, a + j - 1, a - m + j, a + j);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('agua', new THREE.Float32BufferAttribute(at, 3));
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
  }

  private nevoa(q: Queda): THREE.BufferGeometry {
    const rnd = rng(9);
    const pos: number[] = [];
    const sem: number[] = [];
    for (let i = 0; i < 22; i++) {
      pos.push(...q.P(q.L + 1.6 + rnd() * 2.4, (rnd() * 2 - 1) * q.h * 1.15, q.c.pe));
      sem.push(rnd(), rnd(), rnd(), rnd());
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('semente', new THREE.Float32BufferAttribute(sem, 4));
    g.computeBoundingSphere();
    g.boundingSphere!.radius += 6;
    return g;
  }

  /** Placa de madeira na chegada da trilha, virada para quem vem. */
  private placa(b: Builder, k: Kit, q: Queda): void {
    const { c } = q;
    const [cx, cz] = [c.chegada.x + c.nx * c.lado * 1.9, c.chegada.z + c.nz * c.lado * 1.9];
    const y = q.chao(cx, cz);
    // de frente para a trilha, que vem de rio abaixo
    const ang = Math.atan2(c.dz, c.dx);
    const f = (u: number, v: number, yy: number): V3 => [cx + c.dx * u + c.nx * v, y + yy, cz + c.dz * u + c.nz * v];
    for (const v of [-0.95, 0.95]) k.haste('tronco', f(0, v, -0.3), f(0, v, 2.15), 0.07, MADEIRA);
    k.caixa('tabua', [2.1, 1.05, 0.06], f(0.02, 0, 0.98), MADEIRA, { ang });
    k.caixa('tabua', [2.4, 0.07, 0.5], f(0.02, 0, 2.14), MADEIRA, { ang, colide: false, baixo: true });
    const tex = plaqueTexture([c.nome.toUpperCase(), 'Boa para banho', 'Cuidado: pedra', 'molhada escorrega'], '#4c3420', '#ffe9b0');
    b.plane(1.94, 0.94, f(0.07, 0, 1.505), tex, undefined, Math.atan2(c.dx, c.dz));
  }

  update(camera: THREE.Camera, altura: number): void {
    this.tela.value = altura;
    const p = camera.position;
    for (const f of this.feitas) {
      const d = Math.hypot(p.x - f.q.c.x, p.y - f.q.c.topo, p.z - f.q.c.z);
      for (const { m, longe } of f.malhas) m.visible = d < longe;
    }
  }
}
