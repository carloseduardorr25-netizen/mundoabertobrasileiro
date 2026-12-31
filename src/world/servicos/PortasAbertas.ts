import * as THREE from 'three';
import type { GameClock } from '../../core/GameClock';
import { PLANTAS } from './plantas';
import { ladoDaPlanta } from './Planta';
import { atende, type PortaDaRua, type Servico } from './dados';

/** Ordem das fotos em `mapa/portas.webp` (6 por linha), feitas por `ferramentas/portas/fotografa.cjs`. */
export const FOTOS = Object.keys(PLANTAS).filter((t) => t !== 'moradia');
export const FOTO = { colunas: 6, lado: 320, abre: 1.15, recuo: 0.5, olho: 1.6 };
const LINHAS = Math.ceil(FOTOS.length / FOTO.colunas);
/** Até onde uma porta aberta aparece (m), e quantas de uma vez. */
const LONGE = 130;
const MAX = 48;

/**
 * As portas dos serviços que estão abertos, vistas da rua: por cima da porta fechada da fachada
 * entra um vão com a foto do interior, projetada nas paredes da sala para se mexer como se fosse
 * de verdade. Uma peça só para a cidade inteira.
 */
export class PortasAbertas {
  readonly malha: THREE.InstancedMesh;
  private portas: { s: Servico; p: PortaDaRua; foto: number; sala: [number, number, number]; vira: number }[] = [];
  private espera = 0;
  private aPorta = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private aVao = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private aSala = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);

  constructor(
    lista: Servico[],
    private clock: GameClock,
  ) {
    for (const s of lista) {
      const foto = FOTOS.indexOf(s.tipo);
      if (foto < 0) continue;
      const m = PLANTAS[s.tipo].medida(s, ((s.semente >> 3) % 97) / 97);
      for (const p of s.portas) this.portas.push({ s, p, foto, sala: m.vitrine ?? [m.W, m.D, m.H], vira: ladoDaPlanta(s) });
    }
    const geo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    geo.setAttribute('aPorta', this.aPorta);
    geo.setAttribute('aVao', this.aVao);
    geo.setAttribute('aSala', this.aSala);
    const tex = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}mapa/portas.webp`);
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    const mat = new THREE.ShaderMaterial({
      uniforms: { tFotos: { value: tex }, uDia: { value: 1 } },
      vertexShader: `attribute vec4 aPorta;
attribute vec4 aVao;
attribute vec4 aSala;
varying vec3 vOlho;
varying vec3 vPonto;
flat varying vec4 vVao;
flat varying vec4 vSala;
void main() {
  vec2 n = vec2(cos(aPorta.w), sin(aPorta.w));
  vec2 v = vec2(-n.y, n.x);
  float a = position.x * aVao.x;
  vec3 p = aPorta.xyz + vec3(n.x * 0.1 + v.x * a, position.y * aVao.y, n.y * 0.1 + v.y * a);
  // no lugar da porta: direita de quem olha para dentro, altura e fundura
  vec3 o = cameraPosition - aPorta.xyz;
  vOlho = vec3(-dot(o.xz, v), o.y, -dot(o.xz, n));
  vPonto = vec3(-a, position.y * aVao.y, 0.0);
  vVao = aVao;
  vSala = aSala;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`,
      fragmentShader: `uniform sampler2D tFotos;
uniform float uDia;
varying vec3 vOlho;
varying vec3 vPonto;
flat varying vec4 vVao;
flat varying vec4 vSala;
void main() {
  vec3 d = vPonto - vOlho;
  float longe = length(d);
  d /= longe;
  d.z = max(d.z, 0.02);
  vec2 meio = vec2(vVao.x * 0.5, vVao.y);
  // batente: a parede tem 18 cm
  vec2 q = vPonto.xy + d.xy / d.z * 0.18;
  vec3 cor;
  float tipo = vVao.w;
  float px = longe * 0.0016;
  if (abs(q.x) > meio.x || q.y > meio.y) {
    cor = vec3(0.62, 0.6, 0.55) * (q.y > meio.y ? 0.45 : 0.75) * mix(0.35, 1.0, uDia);
  } else if (q.y < 0.0) {
    cor = vec3(0.55, 0.53, 0.5) * mix(0.4, 1.0, uDia);
  } else {
    vec3 S = vec3(vSala.x * 0.5, vSala.z, vSala.y);
    vec3 t = vec3((sign(d.x) * S.x - vPonto.x) / (abs(d.x) < 1e-4 ? 1e-4 : d.x), ((d.y > 0.0 ? S.y : 0.0) - vPonto.y) / (abs(d.y) < 1e-4 ? 1e-4 : d.y), S.z / d.z);
    vec3 h = vPonto + d * min(min(t.x, t.y), t.z);
    float f = h.z + ${FOTO.recuo.toFixed(2)};
    vec2 uv = clamp(vec2(h.x * vSala.w, h.y - ${FOTO.olho.toFixed(2)}) / (f * ${(FOTO.abre * 2).toFixed(2)}) + 0.5, 0.012, 0.988);
    vec2 casa = vec2(mod(vVao.z, ${FOTO.colunas}.0), floor(vVao.z / ${FOTO.colunas}.0));
    float lod = clamp(log2(px * ${((FOTO.lado / FOTO.abre / 2) * 1).toFixed(1)} / f) - 0.3, 0.0, 3.0);
    cor = textureLod(tFotos, (casa + vec2(uv.x, 1.0 - uv.y)) * vec2(${(1 / FOTO.colunas).toFixed(6)}, ${(1 / LINHAS).toFixed(6)}) * vec2(1.0, -1.0) + vec2(0.0, 1.0), lod).rgb;
    // de dia o lado de dentro fica um pouco mais escuro que a rua
    cor *= mix(1.0, 0.86, uDia);
    if (tipo > 0.5 && tipo < 1.5) cor = mix(cor, vec3(0.62, 0.72, 0.8) * mix(0.15, 1.0, uDia), 0.1 + 0.35 * pow(1.0 - d.z, 3.0));
  }
  vec2 b = vec2(abs(vPonto.x), vPonto.y);
  if (tipo < 0.5) {
    // porta de enrolar: o rolo embaixo da verga
    float r = (meio.y - b.y) / 0.24;
    if (r < 1.0) cor = vec3(0.5, 0.51, 0.52) * (0.35 + 0.65 * sin(r * 2.6 + 0.3)) * (0.86 + 0.14 * smoothstep(0.3, 0.6, abs(fract(b.y * 14.0) - 0.5) * 2.0)) * mix(0.25, 1.0, uDia);
  } else {
    float m = min(min(meio.x - b.x, meio.y - b.y), tipo < 1.5 ? abs(b.x) + 0.02 : 9.0);
    if (m < 0.05) cor = (tipo < 1.5 ? vec3(0.72, 0.74, 0.76) : vec3(0.42, 0.27, 0.16)) * mix(0.25, 1.0, uDia) * (m < 0.012 ? 0.7 : 1.0);
  }
  gl_FragColor = vec4(cor, 1.0);
}`,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
      toneMapped: false,
      fog: false,
    });
    this.malha = new THREE.InstancedMesh(geo, mat, MAX);
    this.malha.name = 'portas abertas';
    this.malha.frustumCulled = false;
    this.malha.userData.sempre = true;
    this.malha.count = 0;
  }

  update(dt: number, camera: THREE.Vector3, dia: number): void {
    (this.malha.material as THREE.ShaderMaterial).uniforms.uDia.value = dia;
    this.espera -= dt;
    if (this.espera > 0) return;
    this.espera = 0.4;
    const perto = this.portas
      .map((q) => ({ q, d: (q.p.x - camera.x) ** 2 + (q.p.z - camera.z) ** 2 }))
      .filter(({ q, d }) => d < LONGE * LONGE && atende(q.s, this.clock))
      .sort((a, b) => a.d - b.d)
      .slice(0, MAX);
    perto.forEach(({ q: { p, foto, sala, vira } }, i) => {
      this.aPorta.setXYZW(i, p.x, p.y, p.z, p.ang);
      this.aVao.setXYZW(i, p.largura, p.altura, foto, p.vao === 'enrolar' ? 0 : p.vao === 'vidro' ? 1 : 2);
      this.aSala.setXYZW(i, sala[0], sala[1], sala[2], vira);
    });
    this.aPorta.needsUpdate = this.aVao.needsUpdate = this.aSala.needsUpdate = true;
    this.malha.count = perto.length;
    this.malha.visible = perto.length > 0;
  }
}
