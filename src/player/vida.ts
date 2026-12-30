import * as THREE from 'three';
import { IMAGEM, REGIAO, type Regiao } from './corpo';

/**
 * O que dá vida ao corpo esculpido: pisca, abre e fecha as mãos, e a luz fica diferente na pele
 * (brilho suave e o vermelho de dentro na virada da sombra), no olho molhado e no metal.
 */
export class Vida {
  /** Pálpebra, mão de x negativo e mão de x positivo (0 a 1). */
  readonly quanto = { value: new THREE.Vector3(0, 0.1, 0.1) };
  private falta = 2;
  private pisca = -1;

  tick(dt: number, estado: string, cotoveloL: number, cotoveloR: number, aperta: [number, number] | null): void {
    const q = this.quanto.value;
    this.falta -= dt;
    if (this.falta < 0) {
      this.pisca = 0;
      this.falta = Math.random() < 0.15 ? 0.3 : 2 + Math.random() * 3.5;
    }
    if (this.pisca >= 0) {
      this.pisca += dt / 0.17;
      q.x = Math.sin(Math.min(1, this.pisca) * Math.PI) ** 0.7;
      if (this.pisca >= 1) this.pisca = -1;
    } else q.x = estado === 'caido' ? 1 : 0;
    // correndo o cotovelo dobra e o punho fecha; no volante, no guidão e na arma, sempre fechado
    const de = (c: number) => (estado === 'monta' ? 0.92 : estado === 'anda' ? 0.12 + 0.7 * THREE.MathUtils.smoothstep(-c, 0.65, 1.3) : estado === 'nada' || estado === 'voo' || estado === 'senta' || estado === 'deita' ? 0 : 0.1);
    const [d, e] = aperta ? [aperta[1], aperta[0]] : [de(cotoveloL), de(cotoveloR)];
    const k = Math.min(1, dt * 10);
    q.y += (d - q.y) * k;
    q.z += (e - q.z) * k;
  }
}

/** Retângulo da região na imagem: canto de baixo e canto de cima, de 0 a 1. */
const onde = (r: Regiao): string => {
  const [x, y, w, h] = REGIAO[r];
  return `vec4(${[x, IMAGEM - y - h, x + w, IMAGEM - y].map((v) => (v / IMAGEM).toFixed(5)).join(', ')})`;
};

export function daVida(m: THREE.MeshLambertMaterial, tex: THREE.Texture): Vida {
  const v = new Vida();
  tex.anisotropy = 8;
  m.onBeforeCompile = (s) => {
    s.uniforms.quanto = v.quanto;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 mexe;\nuniform vec3 quanto;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed += mexe.xyz * (mexe.w > 1.5 ? (position.x < 0.0 ? quanto.y : quanto.z) : mexe.w > 0.5 ? quanto.x : 0.0);`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <map_pars_fragment>', `#include <map_pars_fragment>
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
  m.customProgramCacheKey = () => 'vida';
  return v;
}
