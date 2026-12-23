import * as THREE from 'three';
import { comLuz } from '../../world/city/luz';
import { LETREIROS, folhaDeFiguras } from './figuras';

/** Quantas peças que se mexem um veículo pode ter (roda, guidão, volante, pedal...). */
export const PECAS = 16;

/** Cores do céu de agora, para o reflexo na lataria (quem manda é o céu do jogo). */
export const REFLEXO = {
  uTopo: { value: new THREE.Color('#2f7fd0') },
  uHor: { value: new THREE.Color('#c3dbea') },
  uSol: { value: new THREE.Color('#fff2d8') },
  uDir: { value: new THREE.Vector3(0.3, 0.9, 0.2) },
  uDia: { value: 1 },
};

/** O céu do jogo empresta as cores dele (as mesmas caixinhas de valor). */
export function reflexoDoCeu(cores: { uTopo: THREE.IUniform<THREE.Color>; uHor: THREE.IUniform<THREE.Color>; uSol: THREE.IUniform<THREE.Color>; uDir: THREE.IUniform<THREE.Vector3>; uDia: THREE.IUniform<number> }): void {
  Object.assign(REFLEXO, { uTopo: cores.uTopo, uHor: cores.uHor, uSol: cores.uSol, uDir: cores.uDir, uDia: cores.uDia });
}

/** O que se vê refletido: chão, casas no horizonte e o céu com a cor da hora. */
const CEU = `
uniform vec3 uTopo;
uniform vec3 uHor;
uniform vec3 uSol;
uniform vec3 uDir;
uniform float uDia;
vec3 refletido(vec3 d, float r) {
  float b = 0.03 + r * 0.55;
  vec3 ceu = mix(uHor * 1.15, uTopo, smoothstep(0.02, 0.75, d.y));
  float nuvem = sin(d.x * 5.1 + d.z * 2.3) * sin(d.z * 4.7 - d.x * 1.9 + 1.3);
  ceu = mix(ceu, mix(vec3(0.02, 0.03, 0.05), vec3(1.05), uDia), smoothstep(0.1, 0.1 + 0.5 + b, nuvem) * 0.55 * smoothstep(0.1, 0.35, d.y));
  vec3 chao = mix(vec3(0.012, 0.013, 0.018), vec3(0.24, 0.22, 0.195), uDia);
  vec3 casas = mix(vec3(0.014, 0.014, 0.02), vec3(0.33, 0.27, 0.22), uDia);
  float a = atan(d.z, d.x);
  float alto = 0.13 + 0.05 * sin(a * 7.0) + 0.035 * sin(a * 17.0 + 1.0);
  vec3 c = mix(chao, casas, smoothstep(-0.05 - b * 0.4, 0.02 + b * 0.4, d.y));
  return mix(c, ceu, smoothstep(alto - b * 0.45, alto + b * 0.45, d.y));
}`;

/** Quem é o veículo que está sendo desenhado: um só (as peças em `uPecas`) ou um dos muitos da frota (uma linha da tabela). */
type Dono = { pecas: { value: THREE.Matrix4[] }; tinta: { value: THREE.Color }; acesos: { value: THREE.Vector4 } } | { tabela: { value: THREE.DataTexture } };

/** Colunas da tabela da frota: 4 por peça, a tinta e as luzes próprias. */
export const COLUNAS = PECAS * 4 + 2;
const DA_TABELA = `uniform sampler2D uFrota;
const vec2 LETREIRO[${LETREIROS.length}] = vec2[${LETREIROS.length}](${LETREIROS.map((q) => `vec2(${q.map((v) => v.toFixed(7)).join(', ')})`).join(', ')});
mat4 daFrota(int linha, int qual) {
  int c = qual * 4;
  return mat4(texelFetch(uFrota, ivec2(c, linha), 0), texelFetch(uFrota, ivec2(c + 1, linha), 0), texelFetch(uFrota, ivec2(c + 2, linha), 0), texelFetch(uFrota, ivec2(c + 3, linha), 0));
}`;
const LINHA = 'int linha = int(getIndirectIndex(gl_DrawID));';

function prepara(sh: THREE.WebGLProgramParametersWithUniforms, dono: Dono, vidro: boolean): void {
  comLuz(sh, 'objeto');
  const frota = 'tabela' in dono;
  if (frota) sh.uniforms.uFrota = dono.tabela;
  else {
    sh.uniforms.uPecas = dono.pecas;
    sh.uniforms.uTinta = dono.tinta;
    sh.uniforms.uAcesos = dono.acesos;
  }
  Object.assign(sh.uniforms, REFLEXO);
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>\nattribute vec4 acab;\nvarying vec4 vAcab;\nvarying vec3 vLugar;\nvarying float vAceso;\n${frota ? 'varying vec3 vTinta;' : `uniform vec4 uAcesos;\nuniform mat4 uPecas[${PECAS}];`}`)
    .replace('#include <batching_pars_vertex>', `#include <batching_pars_vertex>\n${frota ? DA_TABELA : ''}`)
    .replace(
      '#include <beginnormal_vertex>',
      `int qual = int(acab.w * 255.0 + 0.5);
${
  frota
    ? `${LINHA}
mat4 peca = daFrota(linha, qual & 15);
vAceso = texelFetch(uFrota, ivec2(${COLUNAS - 1}, linha), 0)[qual >> 4];
vec4 daTinta = texelFetch(uFrota, ivec2(${COLUNAS - 2}, linha), 0);
vTinta = daTinta.rgb;
if ((qual >> 4) == 1 && daTinta.w > 0.5) vMapUv += LETREIRO[int(daTinta.w + 0.5) - 1];`
    : 'mat4 peca = uPecas[qual & 15];\nvAceso = uAcesos[qual >> 4];'
}
vec3 objectNormal = mat3(peca) * normal;`,
    )
    .replace('#include <begin_vertex>', 'vec3 transformed = (peca * vec4(position, 1.0)).xyz;\nvAcab = acab;\nvLugar = position;');
  let f = sh.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying vec4 vAcab;\nvarying vec3 vLugar;\nvarying float vAceso;\n${frota ? 'varying vec3 vTinta;\n#define uTinta vTinta' : 'uniform vec3 uTinta;'}\n${CEU}`)
    // a cor do ponto guarda no quarto valor a claridade do canto (ou, no vidro, a transparência)
    .replace(
      '#include <color_fragment>',
      `diffuseColor.rgb *= vColor.rgb * mix(vec3(1.0), uTinta, vAcab.z);
float canto = ${vidro ? '1.0' : 'vColor.a'};
${
  vidro
    ? 'diffuseColor.a *= vColor.a;'
    : `// poeira da rua, que junta embaixo
float po = smoothstep(0.62, 0.08, vLugar.y) * (0.6 + 0.4 * sin(vLugar.x * 23.0 + vLugar.y * 31.0) * sin(vLugar.z * 17.0 + vLugar.y * 9.0));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.25, 0.18) * (0.35 + 0.65 * canto), po * 0.22 * (1.0 - 0.6 * vAcab.x));
diffuseColor.a = 1.0;`
}`,
    )
    // letreiro e sirene acesos
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vAceso;')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vAcab.y;')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vAcab.x;')
    .replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
{
  // o céu, as casas e o chão refletidos na peça
  vec3 vista = normalize(cameraPosition - vWp);
  vec3 nm = normalize(vWn) * faceDirection;
  float nv = clamp(dot(nm, vista), 0.0, 1.0);
  vec3 rd = reflect(-vista, nm);
  float ru = vAcab.y;
  vec3 f0 = mix(vec3(0.05), diffuseColor.rgb, vAcab.x);
  vec3 fr = f0 + (max(vec3(1.0 - ru), f0) - f0) * pow(1.0 - nv, 5.0);
  float liso = mix(1.0 - smoothstep(0.35, 0.95, ru), 1.0, vAcab.x * 0.7);
  vec3 luz = refletido(rd, ru) * mix(1.0, 0.35, coberto);
  // de noite, o poste brilha na lataria
  float poste = texture2D(tLuz, (vWp.xz + uLuz.xy) * uLuz.zw).b * uPoste * (1.0 - coberto);
  luz += texture2D(tCorLuz, (vWp.xz + uLuz.xy) * uLuz.zw).rgb * poste * (0.12 + 2.2 * smoothstep(0.8 - ru * 0.5, 0.99, rd.y));
  float brilha = liso * mix(0.25, 1.0, canto);
  reflectedLight.indirectDiffuse *= canto;
  reflectedLight.directDiffuse *= mix(0.55, 1.0, canto);
  reflectedLight.indirectSpecular = luz * fr * brilha;
  reflectedLight.directSpecular *= brilha;
}`,
    );
  if (vidro) {
    f = f
      .replace('#include <map_fragment>', 'vec4 figura = texture2D(map, vMapUv);\ndiffuseColor.rgb *= figura.rgb / max(figura.a, 0.004);\ndiffuseColor.a *= figura.a;')
      // o brilho do vidro não fica transparente junto com ele
      .replace('#include <opaque_fragment>', 'float cob = diffuseColor.a;\ngl_FragColor = vec4((totalDiffuse + totalEmissiveRadiance) * cob + totalSpecular * step(0.01, cob), clamp(cob + dot(totalSpecular, vec3(0.3)), 0.0, 1.0));')
      .replace('#include <premultiplied_alpha_fragment>', '')
      .replace('#include <fog_fragment>', '#ifdef USE_FOG\nfloat fogFactor = smoothstep(fogNear, fogFar, vFogDepth);\ngl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * gl_FragColor.a, fogFactor);\n#endif');
  }
  sh.fragmentShader = f;
}

function material(vidro: boolean, dono: Dono): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map: folhaDeFiguras(), vertexColors: true, roughness: 1, metalness: 1 });
  if (vidro) {
    m.transparent = true;
    m.premultipliedAlpha = true;
    m.depthWrite = false;
    m.polygonOffset = true;
    m.polygonOffsetFactor = m.polygonOffsetUnits = -1;
  }
  const quem = 'tabela' in dono ? 'frota' : 'veiculo';
  m.name = vidro ? 'vidro dos veículos' : 'lataria dos veículos';
  m.onBeforeCompile = (sh) => prepara(sh, dono, vidro);
  m.customProgramCacheKey = () => (vidro ? `${quem}-vidro` : `${quem}-chapa`);
  return m;
}

/** Pinturas do trânsito: um desenho só para muitos veículos, com as peças de cada um numa linha da tabela. */
export function pinturaDaFrota(tabela: { value: THREE.DataTexture }): { chapa: THREE.MeshStandardMaterial; vidro: THREE.MeshStandardMaterial; sombra: THREE.MeshDepthMaterial } {
  const sombra = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  sombra.onBeforeCompile = (sh) => {
    sh.uniforms.uFrota = tabela;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 acab;')
      .replace('#include <batching_pars_vertex>', `#include <batching_pars_vertex>\n${DA_TABELA}`)
      .replace('#include <begin_vertex>', `${LINHA}\nvec3 transformed = (daFrota(linha, int(acab.w * 255.0 + 0.5) & 15) * vec4(position, 1.0)).xyz;`);
  };
  sombra.customProgramCacheKey = () => 'frota-sombra';
  return { chapa: material(false, { tabela }), vidro: material(true, { tabela }), sombra };
}

/** Pintura de um veículo: a lataria (opaca) e os vidros, com a posição das peças que se mexem. */
export class Pintura {
  readonly pecas = { value: Array.from({ length: PECAS }, () => new THREE.Matrix4()) };
  readonly tinta = { value: new THREE.Color() };
  /** Quanto brilha cada luz própria (a primeira é a de quem não acende: sempre 0). */
  readonly acesos = { value: new THREE.Vector4() };
  readonly chapa: THREE.MeshStandardMaterial;
  readonly vidro: THREE.MeshStandardMaterial;
  /** Só para a sombra no chão: mexe as peças do mesmo jeito. */
  readonly sombra = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });

  constructor(cor: string) {
    this.tinta.value.set(cor);
    const dono = { pecas: this.pecas, tinta: this.tinta, acesos: this.acesos };
    this.chapa = material(false, dono);
    this.vidro = material(true, dono);
    this.sombra.onBeforeCompile = (sh) => {
      sh.uniforms.uPecas = this.pecas;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\nattribute vec4 acab;\nuniform mat4 uPecas[${PECAS}];`)
        .replace('#include <begin_vertex>', 'vec3 transformed = (uPecas[int(acab.w * 255.0 + 0.5) & 15] * vec4(position, 1.0)).xyz;');
    };
    this.sombra.customProgramCacheKey = () => 'veiculo-sombra';
  }
}
