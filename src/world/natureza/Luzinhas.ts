import * as THREE from 'three';
import type { CityData } from '../city/CityData';
import { LUZ, lampadasDaCidade, type Lampada } from '../city/luz';
import { noiteEm, sorte } from '../city/noite';

/**
 * O mar de luzes: de noite, cada poste e cada casa acesa da cidade é um ponto de luz que se
 * enxerga de longe, muito além de onde a neblina esconde as casas. De perto o mesmo ponto vira o
 * clarão em volta da lâmpada. Uma malha só, um desenho só.
 */

/** Quantos pontos têm a vista conferida por quadro (se um morro ou o casario tapa). */
const POR_QUADRO = 420;
/** Passo da conferência (m) e altura do que tapa a vista em cada tipo de lugar. */
const PASSO = 32;
const CASARIO = 3.4;
const COPAS = 7;
/** Tamanho da grade grossa de alturas (m). */
const GROSSA = 25;

const VERT = `
attribute vec3 cor;
attribute vec4 dado; // tipo (0 poste, 1 janela, 2 vermelha), força, sorte, à vista
uniform float uPx, uMin, uPoste, uWin, uT, uPerto;
varying vec4 vCor;
void main() {
  vec4 mv = viewMatrix * vec4(position, 1.0);
  float dist = length(mv.xyz);
  float longe = smoothstep(uPerto * 0.5, uPerto * 0.95, dist);
  float tipo = dado.x * 255.0;
  float raio = tipo < 0.5 ? mix(1.15, 1.7, longe) : tipo < 1.5 ? 0.9 : 2.4;
  float px = raio * uPx / dist;
  gl_PointSize = clamp(px, uMin, 90.0);
  // perto é só um clarão leve; longe, um ponto vivo que vai se apagando no ar
  float f = tipo < 0.5 ? mix(0.3, 1.0, longe) * uPoste : tipo < 1.5 ? longe * 0.62 * uWin : (0.35 + 0.65 * smoothstep(-0.2, 0.5, sin(uT * 2.6 + dado.z * 6.0))) * uPoste * 1.3;
  f *= dado.y * (tipo > 1.5 ? 1.0 : exp(-dist / 2600.0)) * mix(1.0, 0.86 + 0.14 * sin(uT * (3.0 + dado.z * 4.0) + dado.z * 40.0), longe);
  f *= mix(1.0, dado.w, smoothstep(90.0, 160.0, dist));
  vCor = vec4(cor * f, longe);
  gl_Position = f < 0.004 ? vec4(0.0, 0.0, 2.0, 1.0) : projectionMatrix * mv;
  gl_Position.z = min(gl_Position.z, gl_Position.w * 0.99996);
}`;
const FRAG = `
varying vec4 vCor;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float h = max(1.0 - r, 0.0);
  float a = mix(h * h * h, h * h * 0.55 + smoothstep(0.55, 0.2, r) * 0.75, vCor.a);
  gl_FragColor = vec4(vCor.rgb * a, 1.0);
  #include <colorspace_fragment>
}`;

export class Luzinhas {
  private pts: THREE.Points;
  private u = { uPx: { value: 1 }, uMin: { value: 2 }, uPoste: LUZ.lamp, uWin: { value: 0 }, uT: LUZ.tempo, uPerto: { value: 300 } };
  private pos: Float32Array;
  private dado: Uint8Array;
  private attr: THREE.BufferAttribute;
  private vez = 0;
  private nx: number;
  private nz: number;
  /** Altura do chão com o que tem em cima, na grade grossa. */
  private tapa: Float32Array;
  private topo = 0;

  constructor(
    scene: THREE.Scene,
    private data: CityData,
    outras: Lampada[],
    vermelhas: THREE.Vector3[],
  ) {
    const p: number[] = [];
    const c: number[] = [];
    const d: number[] = [];
    const poe = (x: number, y: number, z: number, cor: readonly [number, number, number], tipo: number, k: number) => {
      p.push(x, y, z);
      c.push(...cor.map((v) => Math.min(255, v * 255)));
      d.push(tipo, Math.min(255, k * 200), sorte(x, z) * 255, 255);
    };
    for (const l of [...lampadasDaCidade(data), ...outras]) poe(l.x, l.y ?? data.heightAt(l.x, l.z) + 3.4, l.z, l.cor ?? noiteEm(data, l.x, l.z).cor, 0, l.k * Math.min(1, l.r / 18));
    this.janelas(poe);
    for (const v of vermelhas) poe(v.x, v.y, v.z, [1, 0.1, 0.05], 2, 1.2);
    this.pos = new Float32Array(p);
    this.dado = new Uint8Array(d);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('cor', new THREE.BufferAttribute(new Uint8Array(c), 3, true));
    this.attr = new THREE.BufferAttribute(this.dado, 4, true);
    this.attr.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('dado', this.attr);
    const m = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    this.pts = new THREE.Points(g, m);
    this.pts.name = 'luzes da cidade';
    this.pts.frustumCulled = false;
    this.pts.renderOrder = 4;
    this.pts.visible = false;
    scene.add(this.pts);

    this.nx = Math.ceil(data.width / GROSSA) + 1;
    this.nz = Math.ceil(data.depth / GROSSA) + 1;
    this.tapa = new Float32Array(this.nx * this.nz);
    for (let i = 0; i < this.nz; i++) {
      for (let j = 0; j < this.nx; j++) {
        const [x, z] = [j * GROSSA - data.ox, i * GROSSA - data.oz];
        const t = data.groundType(x, z);
        const h = data.heightAt(x, z) + (t === 'agua' || t === 'praia' ? 0 : data.regionAt(x, z)?.id === 'mata' ? COPAS : CASARIO);
        this.tapa[i * this.nx + j] = h;
        this.topo = Math.max(this.topo, h);
      }
    }
  }

  /** Um ponto por casa com janela acesa; no prédio, vários, espalhados pelos andares. */
  private janelas(poe: (x: number, y: number, z: number, cor: readonly [number, number, number], tipo: number, k: number) => void): void {
    const { data } = this;
    const REC = 18;
    for (const [key, b] of data.blocks) {
      const r = b.props?.casas;
      if (!r) continue;
      const [bx, bz] = key.split(',').map(Number);
      const [ox, oz] = data.blockOrigin(bx, bz);
      for (let k = 0; k + REC <= r.length; k += REC) {
        if (!r[k + 3]) continue;
        const [x, z] = [ox + r[k] / 10, oz + r[k + 1] / 10];
        const n = noiteEm(data, x, z);
        const andares = Math.max(1, r[k + 15]);
        const ang = r[k + 2] / 1000;
        const [w, d] = [r[k + 3] / 10, r[k + 4] / 10];
        const y = r[k + 5] / 100 - data.y0;
        const quantas = Math.min(14, andares > 2 ? andares * 2 : 1);
        for (let q = 0; q < quantas; q++) {
          const s = sorte(r[k] + q * 3.1, r[k + 1] + q);
          if (s > n.janelas + 0.12) continue;
          const f = s / (n.janelas + 0.12);
          const cor = f < n.tv ? ([0.4, 0.58, 1] as const) : f < n.tv + n.branca ? ([0.85, 0.97, 0.9] as const) : ([1, 0.72, 0.38] as const);
          const andar = andares > 2 ? q >> 1 : andares - 1;
          const lado = q & 1 ? -1 : 1;
          const v = (sorte(q + 5, r[k]) - 0.5) * w * 0.7;
          const u = lado * (d / 2 + 0.25);
          poe(x + Math.cos(ang) * u - Math.sin(ang) * v, y + 1.6 + andar * 3, z + Math.sin(ang) * u + Math.cos(ang) * v, cor, 1, 0.9);
        }
      }
    }
  }

  /** O ponto está à vista da câmera, por cima dos morros, da mata e do casario? */
  private aVista(c: THREE.Vector3, x: number, y: number, z: number): boolean {
    const [dx, dy, dz] = [x - c.x, y - c.y, z - c.z];
    const L = Math.hypot(dx, dz);
    if (L < 90 || Math.min(c.y, y) > this.topo) return true;
    const { tapa, nx, nz, data } = this;
    for (let s = 24; s < L - 24; s += PASSO) {
      const t = s / L;
      const h = c.y + dy * t;
      if (h > this.topo) continue;
      const j = Math.round((c.x + dx * t + data.ox) / GROSSA);
      const i = Math.round((c.z + dz * t + data.oz) / GROSSA);
      if (i < 0 || j < 0 || i >= nz || j >= nx) continue;
      if (h < tapa[i * nx + j]) return false;
    }
    return true;
  }

  /** `perto`: até onde as casas e os postes de verdade aparecem (m). */
  update(camera: THREE.PerspectiveCamera, altura: number, janelas: number, perto: number, dentro: boolean): void {
    const liga = LUZ.lamp.value > 0.01 && !dentro;
    if (liga !== this.pts.visible) {
      this.pts.visible = liga;
      if (liga) this.confere(camera.position, this.pos.length / 3);
    }
    if (!liga) return;
    const u = this.u;
    u.uPx.value = altura / (2 * Math.tan((camera.fov * Math.PI) / 360));
    u.uMin.value = Math.max(2, altura / 290);
    u.uWin.value = janelas;
    u.uPerto.value = perto;
    this.confere(camera.position, POR_QUADRO);
  }

  private confere(c: THREE.Vector3, quantos: number): void {
    const n = this.pos.length / 3;
    const { pos, dado } = this;
    for (let q = 0; q < quantos; q++) {
      const i = this.vez;
      this.vez = (this.vez + 1) % n;
      const ve = this.aVista(c, pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]) ? 255 : 0;
      const a = dado[i * 4 + 3];
      // aparece e some aos poucos
      dado[i * 4 + 3] = quantos === n ? ve : a + (ve - a) * 0.6;
    }
    this.attr.needsUpdate = true;
  }
}
