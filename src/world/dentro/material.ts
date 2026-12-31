import * as THREE from 'three';
import { CLARO_DENTRO } from '../../visual/nivel';
import { LE_COR } from '../city/malha';
import { DENTRO_MAX, LUZ } from '../city/luz';
import { UV_DENTRO } from './molde';
import { texturaDeDentro } from './texturas';

/** O que muda num cômodo durante o jogo. */
export interface LuzDaSala {
  /** Lâmpadas do teto: 0 apagadas, 1 acesas. */
  acesa: { value: number };
  /** Aparelhos com tela ou luz própria: 0 desligados, 1 ligados. */
  ligado: { value: number };
  /** Quanto da claridade da rua entra (porta de aço fechada = 0). */
  aberta: { value: number };
  /** Cor da lâmpada. */
  cor: { value: THREE.Color };
  /** Onde estão as (até duas) lâmpadas que brilham no piso. */
  lamp: { value: THREE.Vector3[] };
  /** Abertura para a rua que reflete no piso: começo, fim, altura de baixo e de cima. */
  vao: { value: THREE.Vector4 };
  /** Em que plano fica a abertura, e se ele corta o x (1) ou o z (0). */
  vaoE: { value: THREE.Vector2 };
}

/**
 * Material de dentro das casas e lojas. A luz da lâmpada (com a sombra dos móveis), a claridade que
 * entra pela porta e o escuro dos cantos vêm prontos em cada vértice (`luz`); aqui entram o sol pela
 * porta, a TV e o fogão, e o reflexo no piso encerado.
 */
export function materialDeDentro(l: LuzDaSala, vidro = false): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  if (vidro) {
    m.transparent = true;
    m.depthWrite = false;
    m.opacity = 0.16;
  }
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, {
      tDen: { value: texturaDeDentro() },
      uAcesa: l.acesa,
      uLigado: l.ligado,
      uAberta: l.aberta,
      uLampCor: l.cor,
      uLampada: l.lamp,
      uVao: l.vao,
      uVaoE: l.vaoE,
      uClaro: CLARO_DENTRO,
      uSol: LUZ.sol,
      uNoite: LUZ.lamp,
      uT: LUZ.tempo,
      uLamP: LUZ.lamP,
      uLamC: LUZ.lamC,
      uLamR: LUZ.lamR,
      uLamPronta: LUZ.lamPronta,
    });
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec4 peca;
attribute vec2 uvL;
attribute vec4 luz;
flat varying vec3 vPc;
varying vec2 vUvL;
varying vec3 vLz;
varying vec3 vWp;
varying vec3 vWn;`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;
vWn = inverseTransformDirection(transformedNormal, viewMatrix);
vPc = vec3(peca.xy, peca.z / 255.0);
vUvL = uvL / ${UV_DENTRO}.0;
vLz = luz.xyz * vec3(2.0, 2.0, 1.0);`,
      )
      .replace('#include <color_vertex>', LE_COR);
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform highp sampler2DArray tDen;
uniform float uAcesa;
uniform float uLigado;
uniform float uAberta;
uniform float uSol;
uniform float uClaro;
uniform float uNoite;
uniform float uT;
uniform vec3 uLampCor;
uniform vec3 uLampada[2];
uniform vec4 uVao;
uniform vec2 uVaoE;
uniform vec4 uLamP[${DENTRO_MAX}];
uniform vec4 uLamC[${DENTRO_MAX}];
uniform vec4 uLamR[${DENTRO_MAX}];
uniform float uLamPronta[${DENTRO_MAX}];
flat varying vec3 vPc;
varying vec2 vUvL;
varying vec3 vLz;
varying vec3 vWp;
varying vec3 vWn;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
diffuseColor.rgb *= texture(tDen, vec3(vUvL, vPc.x)).rgb;`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
vec3 wn = normalize(vWn);
vec3 lamp = uLampCor * (uAcesa * (0.6 + 0.4 * uNoite));
totalEmissiveRadiance += diffuseColor.rgb * lamp * vLz.x;
for (int i = 0; i < ${DENTRO_MAX}; i++) {
  vec4 lp = uLamP[i];
  vec4 lr = uLamR[i];
  if (lp.w > 0.0 && uLamPronta[i] < 0.5 && vWp.x > lr.x && vWp.z > lr.y && vWp.x < lr.z && vWp.z < lr.w) {
    vec3 ld = lp.xyz - vWp;
    float ll = max(length(ld), 0.12);
    float w = ll / lp.w;
    w = clamp(1.0 - w * w * w * w, 0.0, 1.0);
    totalEmissiveRadiance += diffuseColor.rgb * uLamC[i].rgb * (w * w * pow(ll, -uLamC[i].w)) * (0.1 + 0.9 * clamp(dot(wn, ld / ll), 0.0, 1.0)) * vLz.z;
  }
}
if (vPc.y > 0.5 && vPc.y < 3.5) {
  // tela de tubo: treme um pouco e tem a faixa clara que sobe
  float tubo = 1.24 + 0.1 * sin(uT * 23.0 + vWp.x * 3.0 + vWp.z * 5.0) + 0.3 * smoothstep(0.9, 1.0, fract(vWp.y * 1.4 - uT * 0.3 + vWp.x * 0.7 + vWp.z));
  totalEmissiveRadiance += diffuseColor.rgb * (vPc.y < 1.5 ? uLampCor * 1.9 * uAcesa : vec3((vPc.y < 2.5 ? tubo : 0.8) * uLigado));
}
if (vPc.z > 0.05) {
  // piso encerado, azulejo, inox: a lâmpada e o clarão da porta aparecem refletidos
  vec3 vv = normalize(vWp - cameraPosition);
  vec3 rr = reflect(vv, wn);
  float fr = 0.05 + 0.95 * pow(1.0 - clamp(-dot(vv, wn), 0.0, 1.0), 4.0);
  float af = mix(18.0, 240.0, vPc.z * vPc.z);
  float s = pow(max(dot(rr, normalize(uLampada[0] - vWp)), 0.0), af) + pow(max(dot(rr, normalize(uLampada[1] - vWp)), 0.0), af);
  vec3 ref = lamp * s * (0.35 + vPc.z) * min(vLz.x * 1.6, 1.0);
  vec2 px = mix(vWp.xz, vWp.zx, uVaoE.y);
  vec2 rx = mix(rr.xz, rr.zx, uVaoE.y);
  float t = (uVaoE.x - px.y) / (abs(rx.y) < 1e-3 ? 1e-3 : rx.y);
  if (t > 0.0) {
    vec2 q = vec2(px.x + rx.x * t, vWp.y + rr.y * t);
    float bo = 0.06 + t * 0.16 * (1.2 - vPc.z);
    float dentro = smoothstep(uVao.x - bo, uVao.x + bo, q.x) * smoothstep(uVao.y + bo, uVao.y - bo, q.x) * smoothstep(uVao.w + bo, uVao.w - bo, q.y) * smoothstep(uVao.z - bo, uVao.z + bo, q.y);
    ref += vec3(0.86, 0.93, 1.0) * dentro * (1.0 - uNoite) * uAberta * 0.95 * (0.35 + 0.65 * fr) * vPc.z;
  }
  totalEmissiveRadiance += ref * mix(fr, 1.0, 0.18) * vLz.z;
${vidro ? '  diffuseColor.a = vPc.y > 3.5 ? 1.0 : clamp(opacity + fr * 0.45 + max(ref.r, ref.b) * 0.5, 0.0, 0.85);' : ''}
}`,
      )
      .replace(
        '#include <lights_fragment_end>',
        // o sol só entra onde chega claridade da rua (e o luar não entra)
        `#include <lights_fragment_end>
reflectedLight.indirectDiffuse *= vLz.y * (0.12 + 0.88 * uAberta) * uClaro;
reflectedLight.directDiffuse *= uSol * min(1.0, vLz.y * 5.0);`,
      );
  };
  m.customProgramCacheKey = () => (vidro ? 'dentro-vidro' : 'dentro');
  return m;
}
