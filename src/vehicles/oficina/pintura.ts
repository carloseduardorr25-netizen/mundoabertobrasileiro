import * as THREE from 'three';
import { comLuz } from '../../world/city/luz';
import { AMASSA, MARCAS } from './amassado';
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

/** As marcas de batida: lugar e fundura, direção e raio, o vidro trincado e as luzes quebradas (lugar e tamanho). */
interface Batidas {
  uBatA: { value: THREE.Vector4[] };
  uBatB: { value: THREE.Vector4[] };
  uTrinca: { value: THREE.Vector4[] };
  uQuebra: { value: THREE.Vector4[] };
  uAmassa: { value: number };
}

/** Quem é o veículo que está sendo desenhado: um só (as peças em `uPecas`) ou um dos muitos da frota (uma linha da tabela). */
type Dono = { pecas: { value: THREE.Matrix4[] }; tinta: { value: THREE.Color }; acesos: { value: THREE.Vector4 }; gasto: { value: number }; nova: { value: THREE.Vector4 }; batidas: Batidas } | { tabela: { value: THREE.DataTexture } };

/** Colunas da tabela da frota: 4 por peça, a tinta, as luzes próprias e a batida (duas). */
export const COLUNAS = PECAS * 4 + 4;
const DA_TABELA = `uniform sampler2D uFrota;
const vec2 LETREIRO[${LETREIROS.length}] = vec2[${LETREIROS.length}](${LETREIROS.map((q) => `vec2(${q.map((v) => v.toFixed(7)).join(', ')})`).join(', ')});
mat4 daFrota(int linha, int qual) {
  int c = qual * 4;
  return mat4(texelFetch(uFrota, ivec2(c, linha), 0), texelFetch(uFrota, ivec2(c + 1, linha), 0), texelFetch(uFrota, ivec2(c + 2, linha), 0), texelFetch(uFrota, ivec2(c + 3, linha), 0));
}`;
const LINHA = 'int linha = int(getIndirectIndex(gl_DrawID));';

/** Só nos veículos do jogador: o estrago e a pintura nova. */
const GASTO = `
uniform float uGasto;
uniform vec4 uNova;
float acaso(vec3 p) { p = fract(p * vec3(0.1031, 0.103, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
/** Manchas soltas, de 0 a 1. */
float mancha(vec3 p) {
  vec3 i = floor(p);
  vec3 f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(acaso(i), acaso(i + vec3(1, 0, 0)), f.x), mix(acaso(i + vec3(0, 1, 0)), acaso(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(acaso(i + vec3(0, 0, 1)), acaso(i + vec3(1, 0, 1)), f.x), mix(acaso(i + vec3(0, 1, 1)), acaso(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
`;

/** Quanto um ponto está perto do meio de alguma batida (0 a 1), e as uniformes delas no desenho. */
const MARCADO = `
uniform highp mat4 modelMatrix;
uniform vec4 uBatA[${MARCAS}];
uniform vec4 uBatB[${MARCAS}];
uniform vec4 uTrinca[2];
uniform vec4 uQuebra[4];
float marcado(vec3 p) {
  float m = 0.0;
  vec3 g;
  for (int i = 0; i < ${MARCAS}; i++) {
    if (uBatA[i].w <= 0.0) break;
    m += afunda(p, uBatA[i], uBatB[i], g) / 0.25;
  }
  return min(m, 1.0);
}
`;
/** Vidro trincado: riscos que saem do ponto da pancada e umas voltas em roda dele, como teia. */
const RACHADO = `
for (int i = 0; i < 2; i++) {
  if (uTrinca[i].w <= 0.0) break;
  vec3 d = vLugar - uTrinca[i].xyz;
  float r = length(d);
  float raio = 0.22 + 0.62 * uTrinca[i].w;
  if (r > raio) continue;
  vec3 nl = normalize(cross(dFdx(vLugar), dFdy(vLugar)));
  vec3 tl = normalize(cross(vec3(0.02, 1.0, 0.03), nl));
  float a = atan(dot(d, cross(nl, tl)), dot(d, tl)) * sign(nl.z + nl.x * 0.3) / 6.2832 + 0.5;
  float n = 13.0;
  float setor = a * n + (mancha(vec3(r * 9.0, a * 5.0, 3.0)) - 0.5) * 0.55;
  float grossa = 0.0022 + 0.003 * (1.0 - r / raio);
  float vai = raio * (0.45 + 0.55 * acaso(vec3(floor(setor + 0.5), 7.0, float(i))));
  float risca = (1.0 - smoothstep(grossa, grossa * 2.2, abs(fract(setor + 0.5) - 0.5) / n * 6.2832 * r)) * step(r, vai);
  float volta = r * (1.0 + 0.16 * (acaso(vec3(floor(setor), 3.0, float(i))) - 0.5)) / (0.085 + 0.05 * uTrinca[i].w);
  risca = max(risca, (1.0 - smoothstep(0.03, 0.075, abs(fract(volta) - 0.5))) * step(r, raio * 0.62) * step(0.35, acaso(vec3(floor(setor), floor(volta), 5.0))));
  float miolo = 1.0 - smoothstep(0.02, 0.09 + 0.06 * uTrinca[i].w, r);
  float k = max(risca * 0.85, miolo * 0.8);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.88, 0.88), k);
  diffuseColor.a = max(diffuseColor.a, k * 0.9);
}`;

function prepara(sh: THREE.WebGLProgramParametersWithUniforms, dono: Dono, vidro: boolean): void {
  comLuz(sh, 'objeto');
  const frota = 'tabela' in dono;
  if (frota) sh.uniforms.uFrota = dono.tabela;
  else {
    sh.uniforms.uPecas = dono.pecas;
    sh.uniforms.uTinta = dono.tinta;
    sh.uniforms.uAcesos = dono.acesos;
    sh.uniforms.uGasto = dono.gasto;
    sh.uniforms.uNova = dono.nova;
    Object.assign(sh.uniforms, dono.batidas);
  }
  Object.assign(sh.uniforms, REFLEXO);
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>\nattribute vec4 acab;\nvarying vec4 vAcab;\nvarying vec3 vLugar;\nvarying float vAceso;\n${frota ? 'varying vec3 vTinta;\nvarying float vBat;' : `uniform vec4 uAcesos;\nuniform mat4 uPecas[${PECAS}];\nuniform vec4 uBatA[${MARCAS}];\nuniform vec4 uBatB[${MARCAS}];\nuniform int uAmassa;`}\n${AMASSA}`)
    .replace('#include <batching_pars_vertex>', `#include <batching_pars_vertex>\n${frota ? DA_TABELA : ''}`)
    .replace(
      '#include <beginnormal_vertex>',
      `int qual = int(acab.w * 255.0 + 0.5);
${
  frota
    ? `${LINHA}
mat4 peca = daFrota(linha, qual & 15);
vAceso = texelFetch(uFrota, ivec2(${PECAS * 4 + 1}, linha), 0)[qual >> 4];
vec4 daTinta = texelFetch(uFrota, ivec2(${PECAS * 4}, linha), 0);
vTinta = daTinta.rgb;
if ((qual >> 4) == 1 && daTinta.w > 0.5) vMapUv += LETREIRO[int(daTinta.w + 0.5) - 1];`
    : 'mat4 peca = uPecas[qual & 15];\nvAceso = uAcesos[qual >> 4];'
}
vec3 torta = normal;
vec3 torto = position;
${
  frota
    ? `vec4 bA = texelFetch(uFrota, ivec2(${PECAS * 4 + 2}, linha), 0);
vec4 bB = texelFetch(uFrota, ivec2(${PECAS * 4 + 3}, linha), 0);
vBat = 0.0;
if (bA.w > 0.0 && ((int(bB.w) >> (qual & 15)) & 1) == 1) {
  vec3 lad;
  vBat = afunda(position, bA, bB, lad) / 0.2;
  torta = normalize(normal - lad * dot(normal, vec3(bB.x, 0.0, bB.y)));
  torto += empurra(position, bA, bB) * (0.88 + 0.12 * acab.z);
}`
    : `if (((uAmassa >> (qual & 15)) & 1) == 1) for (int i = 0; i < ${MARCAS}; i++) {
  if (uBatA[i].w <= 0.0) break;
  torto += empurra(position, uBatA[i], uBatB[i]) * (0.88 + 0.12 * acab.z); // (a chapa recua um pouco mais que a lente presa nela)
}`
}
vec3 objectNormal = mat3(peca) * torta;`,
    )
    .replace('#include <begin_vertex>', 'vec3 transformed = (peca * vec4(torto, 1.0)).xyz;\nvAcab = acab;\nvLugar = position;');
  let f = sh.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying vec4 vAcab;\nvarying vec3 vLugar;\nvarying float vAceso;\n${frota ? 'varying vec3 vTinta;\nvarying float vBat;\n#define uTinta vTinta' : `uniform vec3 uTinta;${GASTO}${AMASSA}${MARCADO}`}\n${CEU}`)
    // a cor do ponto guarda no quarto valor a claridade do canto (ou, no vidro, a transparência)
    .replace(
      '#include <color_fragment>',
      `diffuseColor.rgb *= vColor.rgb * mix(vec3(1.0), ${frota ? 'uTinta' : 'mix(uTinta, uNova.rgb, smoothstep(uNova.w - 0.12, uNova.w + 0.12, vLugar.z))'}, vAcab.z);
float canto = ${vidro ? '1.0' : 'vColor.a'};
${
  vidro
    ? `diffuseColor.a *= vColor.a;${frota ? '' : RACHADO}`
    : `// poeira da rua, que junta embaixo
float po = smoothstep(0.62, 0.08, vLugar.y) * (0.6 + 0.4 * sin(vLugar.x * 23.0 + vLugar.y * 31.0) * sin(vLugar.z * 17.0 + vLugar.y * 9.0));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.25, 0.18) * (0.35 + 0.65 * canto), po * 0.22 * (1.0 - 0.6 * vAcab.x));
${
  frota
    ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.13, 0.11), clamp(vBat, 0.0, 1.0) * 0.55 * vAcab.z);'
    : `// batidas: tinta ralada até o fundo e sujeira
float ralado = 0.0;
// (o arranhado do carro todo, e bem mais em cima de cada batida)
float aqui = marcado(vLugar);
float gasto = clamp(uGasto * 0.45 + aqui * 0.72, 0.0, 1.0);
if (gasto > 0.01) {
  vec3 q = vLugar + 20.0;
  float onde = mancha(q * 2.1);
  float fino = mancha(q * 23.0);
  // poucos lugares com a tinta arrancada: fundo cinza na beira, ferrugem no meio
  float buraco = onde * 0.78 + fino * 0.22 + (1.0 - smoothstep(0.25, 0.75, vLugar.y)) * 0.05;
  float corte = 0.92 - gasto * 0.27;
  float lasca = smoothstep(corte, corte + 0.02, buraco) * vAcab.z;
  // riscos compridos, de encostar em muro
  float r1 = mancha(vec3(q.x * 2.0, q.y * 46.0 + q.z * 3.0, q.z * 1.7));
  float perto = smoothstep(0.62 - gasto * 0.3, 0.8 - gasto * 0.3, mancha(q * 1.4 + 9.0));
  float risco = smoothstep(0.8 - gasto * 0.1, 0.86 - gasto * 0.1, r1) * perto * vAcab.z;
  vec3 fundo = mix(vec3(0.33, 0.32, 0.3), mix(vec3(0.17, 0.075, 0.03) * (0.7 + 0.6 * fino), vec3(0.27, 0.27, 0.27), smoothstep(0.02, 0.12, aqui)), smoothstep(corte + 0.035, corte + 0.075, buraco));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.49, 0.47), risco * 0.6);
  diffuseColor.rgb = mix(diffuseColor.rgb, fundo, lasca * 0.94);
  ralado = max(lasca, risco * 0.7);
  // na batida nova a tinta estala em lascas finas e fica marcada de encostar
  float estalo = smoothstep(0.7, 0.74, mancha(q * vec3(31.0, 12.0, 31.0))) * smoothstep(0.12, 0.5, aqui) * vAcab.z;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.28, 0.28, 0.28), estalo * 0.85);
  ralado = max(ralado, estalo);
  diffuseColor.rgb *= 1.0 - 0.25 * smoothstep(0.1, 0.9, aqui) * mancha(q * 5.0);
  // sujeira, mais embaixo
  float sujo = gasto * (0.1 + 0.5 * (1.0 - smoothstep(0.2, 0.95, vLugar.y)) * (0.4 + 0.6 * mancha(q * 3.1)));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.15, 0.1) * canto, sujo);
}
// farol ou lanterna quebrada: o buraco escuro com uns cacos
for (int i = 0; i < 4; i++) {
  if (uQuebra[i].w <= 0.0) break;
  float dentro = 1.0 - smoothstep(0.85, 1.0, length(vLugar - uQuebra[i].xyz) / uQuebra[i].w);
  if (dentro <= 0.0) continue;
  float caco = step(0.63, mancha(vLugar * 34.0 + 3.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.018), vec3(0.45, 0.47, 0.48), caco), dentro);
  ralado = max(ralado, dentro * (1.0 - caco));
}`
}
diffuseColor.a = 1.0;`
}`,
    )
    // letreiro e sirene acesos
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vAceso;')
    .replace('#include <roughnessmap_fragment>', frota || vidro ? 'float roughnessFactor = vAcab.y;' : 'float roughnessFactor = mix(vAcab.y, 0.85, max(ralado, gasto * 0.3 * vAcab.z));')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vAcab.x;')
    .replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
{
  // o céu, as casas e o chão refletidos na peça
  vec3 vista = normalize(cameraPosition - vWp);
  vec3 nm = normalize(vWn) * faceDirection;
${frota || vidro ? '' : '  nm = normalize(nm + amasso);'}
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
  // amassados: a chapa deixa de ser lisa e o reflexo se quebra
  if (!frota && !vidro) {
    f = f.replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
vec3 amasso = vec3(0.0);
if (uGasto > 0.01 || uBatA[0].w > 0.0) {
  // (uma dobra a cada meio metro, só onde bateu)
  vec3 q = vLugar * 3.3 + 40.0;
  float onde = smoothstep(0.72 - uGasto * 0.32, 0.92 - uGasto * 0.32, mancha(vLugar * 1.9 + 27.0)) * vAcab.z;
  // e em cima das batidas, a chapa toda dobrada
  onde = min(1.0, onde * 0.6 + marcado(vLugar) * 2.2 * vAcab.z);
  amasso = (vec3(mancha(q), mancha(q.yzx + 5.0), mancha(q.zxy + 11.0)) - 0.5) * onde * (0.35 + 0.75 * max(uGasto, 0.4));
  // quinas das dobras: a chapa muda de lado de repente
  {
    float m = marcado(vLugar) * vAcab.z;
    vec3 v = vLugar * 5.5 + (vec3(mancha(vLugar * 4.0), mancha(vLugar.yzx * 4.0), 0.0) - 0.5) * 2.2;
    amasso += (vec3(step(0.5, fract(v.x + v.y * 0.6)), step(0.5, fract(v.y * 0.9 - v.z)), step(0.5, fract(v.z + v.x * 0.5))) - 0.5) * m * 0.34;
  }
  mat3 giro = mat3(modelMatrix);
  for (int i = 0; i < ${MARCAS}; i++) {
    if (uBatA[i].w <= 0.0) break;
    vec3 lad;
    afunda(vLugar, uBatA[i], uBatB[i], lad);
    amasso -= giro * lad * dot(vWn, giro * vec3(uBatB[i].x, 0.0, uBatB[i].y)) * 1.3;
  }
  normal = normalize(normal + (viewMatrix * vec4(amasso, 0.0)).xyz);
}`,
    );
  }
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
  /** Lataria arranhada e amassada (0 a 1). */
  readonly gasto = { value: 0 };
  /** Tinta nova sendo passada: a cor e até onde (z) ela já chegou, da frente para trás. */
  readonly nova = { value: new THREE.Vector4(1, 1, 1, 1e4) };
  /** Onde ela está amassada (ver amassado.ts). */
  // (sem marca: tudo zero, e o Vector4 vazio não é)
  readonly batidas: Batidas = {
    uBatA: { value: Array.from({ length: MARCAS }, () => new THREE.Vector4(0, 0, 0, 0)) },
    uBatB: { value: Array.from({ length: MARCAS }, () => new THREE.Vector4(0, 1, 1, 0)) },
    uTrinca: { value: [new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4(0, 0, 0, 0)] },
    uQuebra: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 0, 0)) },
    uAmassa: { value: 0 },
  };
  readonly chapa: THREE.MeshStandardMaterial;
  readonly vidro: THREE.MeshStandardMaterial;
  /** Só para a sombra no chão: mexe as peças do mesmo jeito. */
  readonly sombra = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });

  constructor(cor: string) {
    this.tinta.value.set(cor);
    const dono = { pecas: this.pecas, tinta: this.tinta, acesos: this.acesos, gasto: this.gasto, nova: this.nova, batidas: this.batidas };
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
