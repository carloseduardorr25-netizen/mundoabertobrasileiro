import * as THREE from 'three';
import { IMAGEM, REGIAO, type Regiao } from './corpo';
import type { Esqueleto } from './esqueleto';

/**
 * O que dá vida ao corpo esculpido: pisca, abre e fecha as mãos, e a luz fica diferente na pele
 * (brilho suave e o vermelho de dentro na virada da sombra), no olho molhado e no metal.
 */
export class Vida {
  private falta = 2;
  private pisca = -1;
  private olha = 0;
  private alvo = [0, 0];
  private t = 0;

  constructor(readonly e: Esqueleto) {}

  tick(dt: number, estado: string, cotoveloL: number, cotoveloR: number, aperta: [number, number] | null): void {
    const { e } = this;
    const caido = estado === 'caido' || estado === 'deita';
    this.t += dt;
    this.falta -= dt;
    if (this.falta < 0) {
      this.pisca = 0;
      this.falta = Math.random() < 0.15 ? 0.3 : 2 + Math.random() * 3.5;
    }
    if (this.pisca >= 0) {
      this.pisca += dt / 0.17;
      e.pisca = Math.sin(Math.min(1, this.pisca) * Math.PI) ** 0.7;
      if (this.pisca >= 1) this.pisca = -1;
    } else e.pisca = caido ? 1 : 0;
    // os olhos pulam de um lugar para outro, e não deslizam
    if ((this.olha -= dt) < 0) {
      this.olha = 0.7 + Math.random() * 2.4;
      const longe = Math.random() < 0.3 ? 0.3 : 0.08;
      this.alvo = [(Math.random() * 2 - 1) * longe, (Math.random() * 2 - 1) * longe * 0.4];
    }
    const r = Math.min(1, dt * 28);
    e.olhar[0] += (this.alvo[0] - e.olhar[0]) * r;
    e.olhar[1] += (this.alvo[1] - e.olhar[1]) * r;
    // cara: tranquilo quase sempre; correndo abre a boca para respirar; montado aperta os olhos do vento
    const corre = estado === 'anda' ? THREE.MathUtils.smoothstep(-Math.min(cotoveloL, cotoveloR), 0.8, 1.4) : 0;
    const m = Math.min(1, dt * 5);
    const vai = (de: number, para: number) => de + (para - de) * m;
    const c = e.cara;
    c.abre = vai(c.abre, corre * (0.42 + 0.2 * Math.sin(this.t * 7)));
    c.testa = vai(c.testa, corre ? -0.35 * corre : 0.12 * Math.sin(this.t * 0.31) - 0.05);
    c.sorri = vai(c.sorri, corre ? 0 : estado === 'monta' ? 0.5 : 0.18 + 0.18 * Math.sin(this.t * 0.23));
    c.aperta = vai(c.aperta, corre ? 0.16 : estado === 'monta' ? 0.24 : 0.02);
    // correndo o cotovelo dobra e o punho fecha; no volante, no guidão e na arma, sempre fechado
    const de = (q: number) => (estado === 'monta' ? 0.92 : estado === 'anda' ? 0.12 + 0.7 * THREE.MathUtils.smoothstep(-q, 0.65, 1.3) : estado === 'nada' || estado === 'voo' || estado === 'senta' || estado === 'deita' ? 0 : 0.1);
    const mao = aperta ? [aperta[1], aperta[0]] : [de(cotoveloL), de(cotoveloR)];
    const k = Math.min(1, dt * 10);
    for (const l of [0, 1]) e.fecha[l] += (mao[l] - e.fecha[l]) * k;
  }
}

/** Retângulo da região na imagem: canto de baixo e canto de cima, de 0 a 1. */
const onde = (r: Regiao): string => {
  const [x, y, w, h] = REGIAO[r];
  return `vec4(${[x, IMAGEM - y - h, x + w, IMAGEM - y].map((v) => (v / IMAGEM).toFixed(5)).join(', ')})`;
};

let relevo: THREE.DataTexture | null = null;
/** Relevo fininho que se repete: poros da pele (r, g) e trama do pano (b, a), como inclinação da superfície. */
function doRelevo(): THREE.DataTexture {
  if (relevo) return relevo;
  const n = 128;
  const alt = [new Float32Array(n * n), new Float32Array(n * n)];
  let s = 7;
  const sorte = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 520; i++) {
    const [x, y, r, f] = [sorte() * n, sorte() * n, 1.2 + sorte() * 1.5, 0.5 + sorte() * 0.5];
    for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) {
      const [q, w] = [Math.floor(x) + a, Math.floor(y) + b];
      alt[0][((w + n) % n) * n + ((q + n) % n)] -= f * Math.exp(-((q - x) ** 2 + (w - y) ** 2) / (r * r));
    }
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const [a, b] = [(x / 8) * Math.PI * 2, (y / 8) * Math.PI * 2];
    alt[1][y * n + x] = Math.sin(a) * Math.cos(b * 0.5) ** 2 + Math.sin(b) * Math.sin(a * 0.5) ** 2;
  }
  const d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (const k of [0, 1]) {
    const h = (a: number, b: number) => alt[k][((b + n) % n) * n + ((a + n) % n)];
    d[(y * n + x) * 4 + k * 2] = 127.5 + THREE.MathUtils.clamp((h(x - 1, y) - h(x + 1, y)) * 70, -127, 127);
    d[(y * n + x) * 4 + k * 2 + 1] = 127.5 + THREE.MathUtils.clamp((h(x, y - 1) - h(x, y + 1)) * 70, -127, 127);
  }
  relevo = new THREE.DataTexture(d, n, n);
  relevo.wrapS = relevo.wrapT = THREE.RepeatWrapping;
  relevo.minFilter = THREE.LinearMipmapLinearFilter;
  relevo.magFilter = THREE.LinearFilter;
  relevo.generateMipmaps = true;
  relevo.anisotropy = 4;
  relevo.needsUpdate = true;
  return relevo;
}

/** `perto`: com o relevo de poros e de trama (no computador). */
export function daVida(m: THREE.MeshLambertMaterial, tex: THREE.Texture, e: Esqueleto, perto: boolean, cor: { value: THREE.Color }): Vida {
  const v = new Vida(e);
  tex.anisotropy = 8;
  m.onBeforeCompile = (s) => {
    if (perto) {
      s.uniforms.relevo = { value: doRelevo() };
      s.uniforms.corDaPele = cor;
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          float pele = max(naParte(${onde('cabeca')}), naParte(${onde('pele')}));
          float pano = max(max(naParte(${onde('tronco')}), naParte(${onde('baixo')})), max(naParte(${onde('manga')}), naParte(${onde('bone')})));
          // (peito e barriga à mostra são pele, mesmo no desenho da camisa)
          float nu = pano * smoothstep(0.994, 0.998, dot(normalize(diffuseColor.rgb + 1e-4), normalize(corDaPele)));
          pele += nu;
          pano -= nu;
          vec2 m = pele * (texture2D(relevo, vMapUv * vec2(22.0, 30.0)).rg * 2.0 - 1.0) * 0.34 + pano * (texture2D(relevo, vMapUv * vec2(38.0, 38.0)).ba * 2.0 - 1.0) * 0.3;
          vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition);
          vec2 s0 = dFdx(vMapUv), s1 = dFdy(vMapUv);
          vec3 a = cross(q1, normal), b = cross(normal, q0);
          vec3 T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y;
          float d = max(dot(T, T), dot(B, B));
          normal = normalize((d == 0.0 ? vec3(0.0) : (T * m.x + B * m.y) * inversesqrt(d)) + normal);
        }`);
    }
    s.fragmentShader = s.fragmentShader
      .replace('#include <map_pars_fragment>', `#include <map_pars_fragment>
        ${perto ? 'uniform sampler2D relevo;\nuniform vec3 corDaPele;' : ''}
        float naParte(vec4 q) { return step(q.x, vMapUv.x) * step(q.y, vMapUv.y) * step(vMapUv.x, q.z) * step(vMapUv.y, q.w); }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        {
          float pele = max(naParte(${onde('cabeca')}), naParte(${onde('pele')}));
          // (o cabelo pintado e a barba não são pele)
          pele *= smoothstep(0.02, 0.1, diffuseColor.r);
          float olho = naParte(${onde('olho')});
          float ouro = naParte(${onde('metal')}) * step(0.2, diffuseColor.g);
          vec3 L = directionalLights[0].direction;
          vec3 V = normalize(vViewPosition);
          vec3 sol = directionalLights[0].color;
          float nl = dot(normal, L);
          // quanto de sol chegou mesmo (sem a sombra), tirado da conta que já foi feita
          float luz = clamp(reflectedLight.directDiffuse.g / max(1e-4, diffuseColor.g * sol.g * RECIPROCAL_PI), 0.0, 1.0);
          float nh = max(0.0, dot(normal, normalize(L + V)));
          float borda = pow(1.0 - max(0.0, dot(normal, V)), 4.0);
          reflectedLight.directDiffuse += sol * RECIPROCAL_PI * diffuseColor.rgb * vec3(0.3, 0.07, 0.04) * pele * smoothstep(-0.35, 0.1, nl) * (1.0 - smoothstep(0.1, 0.6, nl));
          float brilho = pele * (0.03 * pow(nh, 12.0) + 0.02 * pow(nh, 50.0)) + olho * 1.2 * pow(nh, 180.0) + ouro * 1.1 * pow(nh, 26.0);
          reflectedLight.directDiffuse += sol * brilho * luz * mix(vec3(1.0), diffuseColor.rgb * 1.6, ouro);
          reflectedLight.indirectDiffuse += reflectedLight.indirectDiffuse * (ouro * 0.6 + borda * 0.5 * (1.0 - olho));
        }
        #endif`);
  };
  m.customProgramCacheKey = () => (perto ? 'vida de perto' : 'vida');
  return v;
}
