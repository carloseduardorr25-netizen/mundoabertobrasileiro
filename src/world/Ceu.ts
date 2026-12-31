import * as THREE from 'three';
import { CEU_FINO } from '../visual/nivel';

/** Cores do céu agora, para o céu e para o reflexo na água (as mesmas caixinhas de valor nos dois). */
export interface CoresDoCeu {
  [nome: string]: THREE.IUniform;
  uTopo: THREE.IUniform<THREE.Color>;
  uHor: THREE.IUniform<THREE.Color>;
  uSol: THREE.IUniform<THREE.Color>;
  uDir: THREE.IUniform<THREE.Vector3>;
  uDia: THREE.IUniform<number>;
}

const C = (h: string) => new THREE.Color(h);
/** Noite, dia e nascer/pôr do sol. */
const TOPO = [C('#03060f'), C('#2f7fd0'), C('#3f5f9a')];
const HOR = [C('#0b1220'), C('#c3dbea'), C('#f0b487')];

/** Desenho das nuvens: ruído em cinco tamanhos, sem emenda na borda. */
function nuvens(): THREE.DataTexture {
  const N = 256;
  const val = new Float32Array(N * N);
  let seed = 9;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const macio = (t: number) => t * t * (3 - 2 * t);
  let forca = 1;
  let total = 0;
  for (let f = 4; f <= 64; f *= 2) {
    const g = Array.from({ length: f * f }, rnd);
    const at = (p: number, q: number) => g[(p % f) + (q % f) * f];
    for (let y = 0; y < N; y++) {
      const v = (y / N) * f;
      const j = Math.floor(v);
      const b = macio(v - j);
      for (let x = 0; x < N; x++) {
        const u = (x / N) * f;
        const i = Math.floor(u);
        const a = macio(u - i);
        val[y * N + x] += forca * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b);
      }
    }
    total += forca;
    forca *= 0.55;
  }
  const d = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) {
    d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = (val[i] / total) * 255;
    d[i * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(d, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/**
 * Céu em degradê com o sol, a lua e nuvens que andam devagar. É desenhado por último, só onde não
 * tem nada na frente: no celular custa bem menos que o céu físico que o jogo usava.
 */
export class Ceu extends THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> {
  readonly cores: CoresDoCeu;

  constructor() {
    const cores: CoresDoCeu = {
      uTopo: { value: TOPO[1].clone() },
      uHor: { value: HOR[1].clone() },
      uSol: { value: C('#fff2d8') },
      uDir: { value: new THREE.Vector3(0, 1, 0) },
      uDia: { value: 1 },
    };
    super(
      new THREE.SphereGeometry(100, 24, 12),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        toneMapped: false,
        uniforms: { ...cores, uN: { value: nuvens() }, uT: { value: 0 }, uFino: CEU_FINO },
        vertexShader: `
varying vec3 vD;
void main() {
  vD = position;
  // sem a posição da câmera: o céu fica sempre em volta, no fundo de tudo
  vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0);
  gl_Position = p.xyww;
}`,
        fragmentShader: `
varying vec3 vD;
uniform vec3 uTopo, uHor, uSol, uDir;
uniform sampler2D uN;
uniform float uT, uDia, uFino;
void main() {
  vec3 d = normalize(vD);
  float h = max(d.y, 0.0);
  // começa bem devagar no horizonte, para não marcar um risco onde o céu encontra a neblina
  vec3 c = mix(uHor, uTopo, 1.0 - exp(-3.0 * h * h / (h + 0.06)));
  float s = max(dot(d, uDir), 0.0);
  float ouro = smoothstep(0.42, 0.06, uDir.y) * smoothstep(-0.16, 0.02, uDir.y);
  if (uFino > 0.5) {
    // o ar fica mais fundo no alto, claro e quente em volta do sol
    c = mix(c, c * vec3(0.8, 0.9, 1.04), smoothstep(0.25, 0.9, d.y) * uDia);
    c += uSol * uDia * (pow(s, 3.0) * 0.05 + pow(s, 220.0) * 0.4);
    // nascer e pôr do sol dourados
    c = mix(c, vec3(1.0, 0.5, 0.2), ouro * (0.55 * pow(s, 5.0) + 0.22 * pow(s, 1.5) * exp(-h * 5.0)));
  }
  c += uSol * uDia * (pow(s, 1200.0) * 4.0 + pow(s, 40.0) * 0.25 + pow(s, 6.0) * 0.08);
  // lua cheia do lado oposto ao sol
  float l = dot(d, normalize(vec3(-uDir.x, abs(uDir.y) + 0.25, 0.3)));
  c += (1.0 - uDia) * (vec3(0.85, 0.88, 0.95) * smoothstep(0.99935, 0.9995, l) + vec3(0.1, 0.12, 0.18) * pow(max(l, 0.0), 60.0));
  // estrelas
  float noite = 1.0 - uDia * 1.6;
  if (noite > 0.0 && d.y > 0.02) {
    vec3 q = d * 80.0;
    vec3 k = floor(q);
    float r = fract(sin(dot(k, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
    if (r > 0.97) c += noite * smoothstep(0.13, 0.02, length(q - k - 0.5)) * (0.25 + 25.0 * (r - 0.97)) * smoothstep(0.02, 0.3, d.y);
  }
  float a = smoothstep(0.015, 0.2, d.y);
  if (a > 0.0) {
    vec2 u = d.xz / (d.y + 0.22) * 0.23 + vec2(uT, uT * 0.4);
    if (uFino > 0.5) {
      // nuvem com volume: mais fechada de um lado, clara do lado do sol, com a beira acesa contra ele
      vec2 ds = (uDir.xz - d.xz * 0.6) * 0.035;
      float g = texture2D(uN, u * 0.45 + 0.2).r;
      float lim = mix(0.62, 0.44, smoothstep(0.35, 0.65, g));
      float n0 = texture2D(uN, u).r * 0.6 + texture2D(uN, u * 2.7 + 0.37).r * 0.26 + texture2D(uN, u * 7.1 + 0.11).r * 0.14;
      float n1 = texture2D(uN, u + ds).r * 0.6 + texture2D(uN, u * 2.7 + 0.37 + ds * 2.7).r * 0.26 + 0.07;
      float corpo = smoothstep(lim, lim + 0.16, n0);
      float luz = clamp(0.62 + (n0 - n1) * 3.6 - smoothstep(lim + 0.1, lim + 0.36, n0) * 0.22, 0.0, 1.0);
      vec3 k = mix(vec3(0.5, 0.56, 0.67), vec3(1.04, 1.02, 0.99), luz);
      k = mix(vec3(0.045, 0.06, 0.1) * (0.6 + 0.8 * luz), k * mix(uHor * 0.95 + 0.08, vec3(1.0), 0.62), uDia);
      k *= mix(vec3(1.0), vec3(1.0, 0.72, 0.5), ouro * (0.35 + 0.65 * s * s));
      k += mix(uSol, vec3(1.0, 0.5, 0.2), ouro) * uDia * pow(s, 9.0) * (1.0 - corpo * 0.75) * 0.4;
      c = mix(c, k, corpo * a * 0.95 * (1.0 - 0.7 * smoothstep(0.9985, 0.9997, s)));
    } else {
    float n = texture2D(uN, u).r * 0.72 + texture2D(uN, u * 3.1 + 0.37).r * 0.28;
    float m = smoothstep(0.53, 0.72, n);
    vec3 k = mix(vec3(1.0), vec3(0.74, 0.79, 0.86), smoothstep(0.62, 0.86, n));
    c = mix(c, k * mix(vec3(0.05, 0.07, 0.11), mix(uHor, vec3(1.0), 0.8), uDia), m * a * 0.92);
    }
  }
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`,
      }),
    );
    this.cores = cores;
    this.frustumCulled = false;
    this.userData.ceu = true;
    // depois das peças opacas: só pinta o que sobrou de céu
    this.renderOrder = 1;
    this.name = 'céu';
  }

  /** `dia` 0 a 1, `quente` 0 a 1 (nascer e pôr do sol). */
  ajusta(dt: number, dir: THREE.Vector3, dia: number, quente: number): void {
    const c = this.cores;
    c.uTopo.value.copy(TOPO[0]).lerp(TOPO[1], dia).lerp(TOPO[2], quente * 0.6);
    c.uHor.value.copy(HOR[0]).lerp(HOR[1], dia).lerp(HOR[2], quente * 0.55);
    c.uDir.value.copy(dir);
    c.uDia.value = dia;
    this.material.uniforms.uT.value = (this.material.uniforms.uT.value + dt * 0.0012) % 100;
  }
}
