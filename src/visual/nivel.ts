import * as THREE from 'three';

/** Capricho da imagem: 0 Leve (o desenho de sempre), 1 Média, 2 Alta. Quem prepara um material lê daqui. */
export const NIVEL = { agora: 0 };

/** O céu de agora, para o brilho e o reflexo das coisas (as mesmas caixinhas de valor do céu do jogo). */
export const CEU_DE_AGORA: Record<'gTopo' | 'gHor' | 'gSol' | 'gDir' | 'gDia', THREE.IUniform> = {
  gTopo: { value: new THREE.Color('#2f7fd0') },
  gHor: { value: new THREE.Color('#c3dbea') },
  gSol: { value: new THREE.Color('#fff2d8') },
  gDir: { value: new THREE.Vector3(0.3, 0.9, 0.2) },
  gDia: { value: 1 },
};

/** Média e Alta: a claridade do céu na rua é menor (sombra mais funda); dentro de casa isto devolve o que falta. */
export const CLARO_DENTRO = { value: 1 };

export type Modo = 'parede' | 'chao' | 'folha' | 'objeto';

const DECLARA = `
uniform vec3 gTopo;
uniform vec3 gHor;
uniform vec3 gSol;
uniform vec3 gDir;
uniform float gDia;
uniform float gDentro;
float gAspero = 0.75;
float gBrilho = 0.35;
float gRelevo = 0.0;
/** O claro e o escuro da figura viram altos e baixos de verdade: a luz pega neles. */
vec3 relevo(vec3 p, vec3 n, float h, float k) {
  vec3 sx = dFdx(p);
  vec3 sy = dFdy(p);
  vec3 r1 = cross(sy, n);
  vec3 r2 = cross(n, sx);
  float det = dot(sx, r1);
  vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) * k;
  float a = max(abs(det), 1e-9);
  float t = length(g) / a;
  return normalize(n - g / a * min(1.0, 0.55 / max(t, 1e-5)));
}`;

/** Aspereza de cada piso, relevo e quanto brilha (ver LAYER em city/layers.ts). */
const CHAO = `
if (vLayer < 1.5) { gAspero = 0.62; gBrilho = 0.55; gRelevo = 0.05; }
else if (vLayer < 2.5) { gAspero = 0.5; gBrilho = 0.6; gRelevo = 0.09; }
else if (vLayer < 3.5) { gAspero = 0.7; gBrilho = 0.4; gRelevo = 0.012; }
else if (vLayer < 5.5) { gAspero = 0.95; gBrilho = 0.08; gRelevo = 0.045; }
else if (vLayer < 6.5) { gAspero = 0.42; gBrilho = 0.7; gRelevo = 0.008; }
else if (vLayer < 8.5) { gAspero = 0.7; gBrilho = 0.4; gRelevo = 0.014; }
else if (vLayer < 9.5) { gAspero = 0.3; gBrilho = 0.8; gRelevo = 0.006; }
else if (vLayer < 10.5) { gAspero = 0.6; gBrilho = 0.45; gRelevo = 0.08; }
else if (vLayer < 11.5) { gAspero = 0.95; gBrilho = 0.05; gRelevo = 0.07; }
else if (vLayer < 13.5) { gAspero = 0.55; gBrilho = 0.4; gRelevo = 0.01; }
else { gAspero = 0.95; gBrilho = 0.05; gRelevo = 0.05; }`;
const PAREDE = `
gAspero = 0.8; gBrilho = 0.3; gRelevo = 0.045;
// vidro da janela: liso, com o céu e o sol nele
if (vGlow > 1.5 && vGlow < 6.5 && abs(vGlow - 3.0) > 0.4) { gAspero = mix(0.7, 0.12, facA); gBrilho = mix(0.4, 1.0, facA); gRelevo = 0.0; }`;

const LUZ_FINA = `
{
  vec3 gv = normalize(vViewPosition);
  float nv = clamp(dot(normal, gv), 0.001, 1.0);
  float a2 = gAspero * gAspero;
  a2 *= a2;
  vec3 mais = vec3(0.0);
  #if NUM_DIR_LIGHTS > 0
  {
    // brilho do sol, só onde não tem sombra
    vec3 gl = directionalLights[0].direction;
    float nl = clamp(dot(normal, gl), 0.0, 1.0);
    vec3 gh = normalize(gl + gv);
    float nh = clamp(dot(normal, gh), 0.0, 1.0);
    float d = nh * nh * (a2 - 1.0) + 1.0;
    float k = (gAspero + 1.0) * (gAspero + 1.0) * 0.125;
    float vis = 0.25 / ((nl * (1.0 - k) + k) * (nv * (1.0 - k) + k));
    float f = 0.04 + 0.96 * pow(1.0 - clamp(dot(gv, gh), 0.0, 1.0), 5.0);
    mais += directLight.color * min(a2 / (PI * d * d) * vis * f * nl, 6.0) * gBrilho;
FOLHA
  }
  #endif
  // o céu (ou o chão) refletido, mais forte de raspão
  vec3 rd = inverseTransformDirection(reflect(-gv, normal), viewMatrix);
  float b = 0.05 + gAspero * 0.6;
  vec3 ceu = mix(gHor, gTopo, smoothstep(0.0, 0.8, rd.y));
  ceu = mix(mix(vec3(0.01, 0.011, 0.015), vec3(0.2, 0.18, 0.155), gDia), ceu, smoothstep(-b, b, rd.y));
  float fr = 0.03 + max((1.0 - gAspero) * (1.0 - gAspero) - 0.03, 0.0) * pow(1.0 - nv, 5.0);
  mais += ceu * fr * gBrilho * FORA;
  // claridade do céu: por cima mais azul, e o chão batido de sol clareia por baixo
  vec3 nw = inverseTransformDirection(normal, viewMatrix);
  reflectedLight.indirectDiffuse *= mix(vec3(1.0), mix(vec3(1.08, 1.0, 0.9), vec3(0.93, 0.99, 1.1), nw.y * 0.5 + 0.5), 0.8 * gDia);
DENTRO  reflectedLight.indirectDiffuse += mais;
}
#include <aomap_fragment>`;

type Shader = { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string };

/** Média e Alta: relevo, brilho do sol e reflexo do céu em cima do material de sempre. */
export function capricha(sh: Shader, modo: Modo): void {
  if (!NIVEL.agora || !sh.fragmentShader.includes('#define LAMBERT')) return;
  Object.assign(sh.uniforms, CEU_DE_AGORA, { gDentro: CLARO_DENTRO });
  const poe = modo === 'chao' && sh.fragmentShader.includes('vLayer') ? CHAO : modo === 'parede' && sh.fragmentShader.includes('facA') ? PAREDE : modo === 'folha' ? 'gAspero = 0.6; gBrilho = 0.35;' : modo === 'objeto' ? 'gAspero = 0.62; gBrilho = 0.5;' : 'gAspero = 0.9; gBrilho = 0.15;';
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>\n${DECLARA}`)
    .replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
${poe}
{
  float perto = 1.0 - smoothstep(5.0, 24.0, vViewPosition.z);
  if (gRelevo > 0.0 && perto > 0.0) normal = relevo(-vViewPosition, normal, dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)), gRelevo * perto);
}`,
    )
    .replace(
      '#include <aomap_fragment>',
      LUZ_FINA.replace('DENTRO', modo === 'objeto' ? '  reflectedLight.indirectDiffuse *= mix(1.0, gDentro, coberto);\n' : '').replace('FORA', modo === 'objeto' ? '(1.0 - 0.8 * coberto)' : modo === 'folha' ? '0.0' : '1.0').replace(
        'FOLHA',
        // folha contra o sol fica acesa por dentro
        modo === 'folha' ? '    mais += directLight.color * diffuseColor.rgb * vec3(0.95, 1.0, 0.35) * pow(clamp(-dot(gv, gl), 0.0, 1.0), 3.0) * 0.3;' : '',
      ),
    );
}

/** Nome do material com o capricho junto: trocando a qualidade, o desenho é preparado de novo. */
export const chave = (nome: string): string => (NIVEL.agora ? `${nome}-fino` : nome);

/** 0 = céu de sempre; 1 = nuvens com volume e luz do sol nelas. */
export const CEU_FINO = { value: 0 };

/** O reflexo de verdade na água (Alta): a imagem do outro lado do espelho, de onde ela vem e em que altura (liga, nível). */
export const ESPELHO = {
  tEsp: { value: null as THREE.Texture | null },
  uEspM: { value: new THREE.Matrix4() },
  uEsp: { value: new THREE.Vector2(0, 0) },
};
/** As águas (somem enquanto o reflexo é desenhado). */
export const AGUAS: THREE.Material[] = [];
export const REFLETE = `
uniform sampler2D tEsp;
uniform mat4 uEspM;
uniform vec2 uEsp;
/** Troca a cor do céu refletido pela imagem do espelho (\`torto\`: quanto a onda entorta). */
vec3 espelhado(vec3 ceu, vec3 p, vec2 torto, float nivel) {
  if (uEsp.x < 0.5 || abs(nivel - uEsp.y) > 0.25) return ceu;
  vec4 q = uEspM * vec4(p.x, uEsp.y, p.z, 1.0);
  vec2 uv = q.xy / q.w + torto;
  vec2 b = smoothstep(vec2(-0.02), vec2(0.03), uv) * smoothstep(vec2(1.02), vec2(0.97), uv);
  return mix(ceu, pow(texture2D(tEsp, clamp(uv, 0.002, 0.998)).rgb, vec3(2.2)), b.x * b.y);
}`;

// Média e Alta: a mesma curva de cor de sempre, com as cores um pouco mais vivas.
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  `vec3 CustomToneMapping( vec3 color ) {
  color = ACESFilmicToneMapping( color );
  float l = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );
  return saturate( mix( vec3( l ), color, 1.07 ) );
}`,
);
