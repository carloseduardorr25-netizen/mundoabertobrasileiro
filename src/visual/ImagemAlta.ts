import * as THREE from 'three';
import type { CityData } from '../world/city/CityData';
import { AGUAS, CEU_DE_AGORA, ESPELHO } from './nivel';

const VERT = 'varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

/** Sombra de contato: quanto cada canto é fechado pelo que está em volta (sai da distância de cada ponto). */
const CANTO = `
uniform sampler2D tFundo;
uniform mat4 uProj, uInv;
uniform vec2 uPx;
vec3 onde(vec2 uv) {
  // (no meio exato do ponto: a distância guardada é a dali, senão a parede de lado sai listrada)
  uv = (floor(uv / uPx) + 0.5) * uPx;
  vec4 p = uInv * vec4(vec3(uv, texture2D(tFundo, uv).x) * 2.0 - 1.0, 1.0);
  return p.xyz / p.w;
}
void main() {
  // (esta imagem tem metade do tamanho: cada ponto daqui olha um ponto certo da outra, nunca a divisa entre dois)
  vec2 aqui = (floor(gl_FragCoord.xy) * 2.0 + 0.5) * uPx;
  vec3 p = onde(aqui);
  float longe = -p.z;
  if (longe > 70.0) { gl_FragColor = vec4(1.0); return; }
  // o lado da superfície, pelo vizinho mais perto (não erra nas beiradas)
  vec3 r = onde(aqui + vec2(uPx.x, 0.0)) - p, l = p - onde(aqui - vec2(uPx.x, 0.0));
  vec3 u = onde(aqui + vec2(0.0, uPx.y)) - p, d = p - onde(aqui - vec2(0.0, uPx.y));
  vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
  float raio = 0.75;
  float tela = min(raio * uProj[1][1] * 0.5 / longe, 0.16);
  // (dezesseis giros que se repetem a cada 4 x 4 pontos: a alisada de depois junta todos)
  vec2 g4 = mod(floor(gl_FragCoord.xy), 4.0);
  float giro = mod(g4.x * 5.0 + g4.y * 7.0 + floor(g4.x * 0.5) * 3.0, 16.0) / 16.0 * 6.2832;
  float soma = 0.0;
  for (int i = 0; i < 12; i++) {
    float f = (float(i) + 0.5) / 12.0;
    float a = float(i) * 2.39996 + giro;
    vec3 v = onde(aqui + vec2(cos(a) * uPx.x / uPx.y, sin(a)) * tela * sqrt(f)) - p;
    float vv = dot(v, v);
    soma += max(0.0, dot(v, n) - 0.012 - longe * 0.0016) / (vv + 0.02) * smoothstep(raio * raio, 0.0, vv);
  }
  float k = clamp(1.0 - soma * 0.26, 0.0, 1.0);
  gl_FragColor = vec4(mix(k, 1.0, smoothstep(30.0, 70.0, longe)), 0.0, 0.0, 1.0);
}`;

/** Só o que brilha: lâmpada, sol, reflexo (de noite pega mais). No quarto valor, o céu claro, para os raios. */
const BRILHO = `
varying vec2 vUv;
uniform sampler2D tCor, tFundo;
uniform vec2 uPx;
uniform float gDia;
void main() {
  vec3 c = vec3(0.0);
  for (int i = 0; i < 4; i++) c += texture2D(tCor, vUv + (vec2(i & 1, i >> 1) - 0.5) * uPx).rgb;
  c *= 0.25;
  float l = max(c.r, max(c.g, c.b));
  c *= smoothstep(mix(0.86, 0.93, gDia), 1.0, l);
  gl_FragColor = vec4(c, step(0.99999, texture2D(tFundo, vUv).x) * smoothstep(0.55, 1.0, dot(c, vec3(0.33)) * 1.1));
}`;

const BORRA = `
varying vec2 vUv;
uniform sampler2D tCor;
uniform vec2 uPasso;
void main() {
  vec4 c = texture2D(tCor, vUv) * 0.227;
  c += (texture2D(tCor, vUv + uPasso * 1.385) + texture2D(tCor, vUv - uPasso * 1.385)) * 0.316;
  c += (texture2D(tCor, vUv + uPasso * 3.231) + texture2D(tCor, vUv - uPasso * 3.231)) * 0.0702;
  gl_FragColor = c;
}`;

const JUNTA = `
varying vec2 vUv;
uniform sampler2D tCor, tCanto, tFundo, tB1, tB2;
uniform vec2 uPx;
uniform vec3 uSolT;
uniform vec3 gSol;
uniform float gDia;
float fundo(vec2 uv) { float z = texture2D(tFundo, uv).x; return 1.0 / (1.0001 - z); }
void main() {
  vec3 c = texture2D(tCor, vUv).rgb;
  // a sombra de contato, alisada sem passar de uma peça para a outra
  float z = fundo(vUv);
  float k = 0.0, q = 0.0;
  for (int x = -1; x <= 2; x++) for (int y = -1; y <= 2; y++) {
    vec2 uv = vUv + (vec2(x, y) - 0.5) * uPx * 2.0;
    float w = max(0.02, 1.0 - abs(fundo(uv) - z) / z * 18.0);
    k += texture2D(tCanto, uv).r * w;
    q += w;
  }
  k /= q;
  c *= mix(vec3(0.32, 0.3, 0.32), vec3(1.0), k);
  vec3 b = texture2D(tB1, vUv).rgb * 0.5 + texture2D(tB2, vUv).rgb * 0.75;
  // raios do sol por entre as casas e as árvores
  float raio = 0.0;
  if (uSolT.z > 0.0) {
    vec2 passo = (uSolT.xy - vUv) / 24.0;
    float ac = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float forca = 1.0;
    for (int i = 0; i < 24; i++) { raio += texture2D(tB1, vUv + passo * (float(i) + ac)).a * forca; forca *= 0.94; }
    raio *= uSolT.z * 0.05 * smoothstep(1.3, 0.1, length((uSolT.xy - vUv) * vec2(uPx.y / uPx.x, 1.0)));
  }
  b = b * mix(0.95, 0.22, gDia) + mix(gSol, vec3(1.0, 0.62, 0.3), 0.55) * raio * 0.15;
  c = 1.0 - (1.0 - min(c, 1.0)) * (1.0 - min(b, 1.0));
  // um tico de contraste, e os cantos da tela mais fechados
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.08);
  vec2 v = vUv - 0.5;
  c *= 1.0 - dot(v, v) * 0.22;
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  gl_FragColor = vec4(c, 1.0);
}`;

type Alvo = THREE.WebGLRenderTarget & { isXRRenderTarget?: boolean };
interface Lamina {
  nivel: number;
  pontos: Float32Array;
}

/**
 * Qualidade Alta: o quadro é desenhado fora da tela e recebe sombra de contato, brilho em volta das
 * luzes, raios de sol e contraste; antes dele, o reflexo da água mais perto.
 */
export class ImagemAlta {
  private cor: Alvo;
  private espelho: Alvo;
  private canto = this.alvo();
  private b = [this.alvo(), this.alvo(), this.alvo(), this.alvo()];
  private quad: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private cena = new THREE.Scene();
  private olho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private virado = new THREE.PerspectiveCamera();
  private laminas: Lamina[] = [];
  private perto: Lamina | null = null;
  private vez = 0;
  private w = 0;
  private h = 0;
  private mCanto: THREE.ShaderMaterial;
  private mBrilho: THREE.ShaderMaterial;
  private mBorra: THREE.ShaderMaterial;
  private mJunta: THREE.ShaderMaterial;

  constructor(
    private renderer: THREE.WebGLRenderer,
    data: CityData,
  ) {
    this.cor = this.alvo(4);
    this.cor.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
    this.cor.depthBuffer = true;
    this.espelho = this.alvo();
    this.espelho.depthBuffer = true;
    // o mundo sai com a mesma cor que teria indo direto para a tela
    this.cor.isXRRenderTarget = this.espelho.isXRRenderTarget = true;
    this.cor.texture.colorSpace = this.espelho.texture.colorSpace = THREE.SRGBColorSpace;
    // (guardada como sai, sem a placa converter de volta na leitura)
    this.cor.texture.internalFormat = this.espelho.texture.internalFormat = 'RGBA8';
    const m = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
    const px = { value: new THREE.Vector2() };
    const tCor = { value: this.cor.texture };
    const tFundo = { value: this.cor.depthTexture };
    this.mCanto = m(CANTO, { tFundo, uPx: px, uProj: { value: new THREE.Matrix4() }, uInv: { value: new THREE.Matrix4() } });
    this.mBrilho = m(BRILHO, { tCor, tFundo, uPx: { value: new THREE.Vector2() }, gDia: CEU_DE_AGORA.gDia });
    this.mBorra = m(BORRA, { tCor: { value: null }, uPasso: { value: new THREE.Vector2() } });
    this.mJunta = m(JUNTA, { tCor, tFundo, tCanto: { value: this.canto.texture }, tB1: { value: this.b[0].texture }, tB2: { value: this.b[2].texture }, uPx: px, uSolT: { value: new THREE.Vector3() }, gSol: CEU_DE_AGORA.gSol, gDia: CEU_DE_AGORA.gDia });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.quad = new THREE.Mesh(g, this.mJunta);
    this.quad.frustumCulled = false;
    this.cena.add(this.quad);
    this.cena.matrixWorldAutoUpdate = false;
    for (const a of data.waters) this.laminas.push({ nivel: a.level, pontos: Float32Array.from(a.polys.flatMap((p) => Array.from(p[0]))) });
  }

  private alvo(samples = 0): Alvo {
    const t = new THREE.WebGLRenderTarget(1, 1, { samples, depthBuffer: false, generateMipmaps: false });
    t.texture.name = 'cinema';
    return t;
  }

  private tamanho(): void {
    const t = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    if (t.x === this.w && t.y === this.h) return;
    [this.w, this.h] = [t.x, t.y];
    const p = (alvo: Alvo, k: number) => alvo.setSize(Math.max(1, Math.round(t.x / k)), Math.max(1, Math.round(t.y / k)));
    p(this.cor, 1);
    p(this.espelho, Math.max(2, Math.max(t.x, t.y) / 900));
    p(this.canto, 2);
    p(this.b[0], 4);
    p(this.b[1], 4);
    p(this.b[2], 12);
    p(this.b[3], 12);
    this.mJunta.uniforms.uPx.value.set(1 / t.x, 1 / t.y);
    this.mBrilho.uniforms.uPx.value.set(2 / t.x, 2 / t.y);
  }

  private passa(m: THREE.ShaderMaterial, para: Alvo | null): void {
    this.quad.material = m;
    this.renderer.setRenderTarget(para);
    this.renderer.render(this.cena, this.olho);
  }

  /** `dentro`: num cômodo fechado não há água para refletir nem sol na tela. */
  desenha(scene: THREE.Scene, camera: THREE.PerspectiveCamera, dentro: boolean): void {
    const { renderer } = this;
    const { info } = renderer;
    this.tamanho();
    // (os números do medidor contam o reflexo e o quadro juntos)
    info.autoReset = false;
    info.reset();
    if (!dentro) this.reflexo(scene, camera);
    renderer.setRenderTarget(this.cor);
    renderer.render(scene, camera);
    ESPELHO.uEsp.value.x = 0;
    const sombra = renderer.shadowMap.needsUpdate;
    const auto = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    this.mCanto.uniforms.uProj.value.copy(camera.projectionMatrix);
    this.mCanto.uniforms.uInv.value.copy(camera.projectionMatrixInverse);
    this.passa(this.mCanto, this.canto);
    this.passa(this.mBrilho, this.b[0]);
    const borra = (de: Alvo, por: Alvo, para: Alvo) => {
      const u = this.mBorra.uniforms;
      u.tCor.value = de.texture;
      u.uPasso.value.set(1 / por.width, 0);
      this.passa(this.mBorra, por);
      u.tCor.value = por.texture;
      u.uPasso.value.set(0, 1 / por.height);
      this.passa(this.mBorra, para);
    };
    borra(this.b[0], this.b[1], this.b[0]);
    borra(this.b[0], this.b[3], this.b[2]);
    // onde o sol está na tela
    const s = this.mJunta.uniforms.uSolT.value as THREE.Vector3;
    const dir = CEU_DE_AGORA.gDir.value as THREE.Vector3;
    const frente = -(camera.matrixWorldInverse.elements[2] * dir.x + camera.matrixWorldInverse.elements[6] * dir.y + camera.matrixWorldInverse.elements[10] * dir.z);
    const dia = CEU_DE_AGORA.gDia.value as number;
    if (dentro || frente < 0.05 || dia < 0.05 || dir.y < -0.05) s.set(0, 0, 0);
    else {
      s.copy(camera.position).addScaledVector(dir, 100).project(camera);
      s.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5, dia * THREE.MathUtils.smoothstep(frente, 0.05, 0.6));
    }
    this.passa(this.mJunta, null);
    renderer.shadowMap.autoUpdate = auto;
    renderer.shadowMap.needsUpdate = sombra;
    info.autoReset = true;
  }

  /** A água mais perto de quem olha (até 140 m), se está para o lado que a câmera aponta. */
  private escolhe(x: number, z: number, fx: number, fz: number): void {
    this.perto = null;
    let melhor = 140 * 140;
    for (const l of this.laminas) {
      const p = l.pontos;
      for (let i = 0; i < p.length; i += 2) {
        // (os lados compridos contam pelo meio também)
        const j = i + 2 < p.length ? i + 2 : 0;
        const [ex, ez] = [p[j] - p[i], p[j + 1] - p[i + 1]];
        const t = THREE.MathUtils.clamp(((x - p[i]) * ex + (z - p[i + 1]) * ez) / (ex * ex + ez * ez || 1), 0, 1);
        const [dx, dz] = [p[i] + ex * t - x, p[i + 1] + ez * t - z];
        const d = dx * dx + dz * dz;
        // (a margem comprida pode começar do lado e seguir para a frente: olha também as pontas)
        const vista = d < 36 || [dx, p[i] - x, p[j] - x].some((ax, k) => {
          const az = [dz, p[i + 1] - z, p[j + 1] - z][k];
          return ax * fx + az * fz > 0.45 * Math.hypot(ax, az);
        });
        if (vista && d < melhor) (melhor = d), (this.perto = l);
      }
    }
  }

  private reflexo(scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    const u = ESPELHO;
    u.uEsp.value.x = 0;
    camera.updateMatrixWorld();
    if (this.vez-- <= 0) {
      this.vez = 5;
      const f = new THREE.Vector3(0, 0, -1).transformDirection(camera.matrixWorld);
      const l = Math.hypot(f.x, f.z) || 1;
      this.escolhe(camera.position.x, camera.position.z, f.x / l, f.z / l);
    }
    const l = this.perto;
    if (!l || camera.position.y < l.nivel + 0.1) return;
    const { renderer, virado: v } = this;
    const { nivel } = l;
    const olha = new THREE.Vector3(0, 0, -1).transformDirection(camera.matrixWorld);
    const cima = new THREE.Vector3(0, 1, 0).transformDirection(camera.matrixWorld);
    v.position.copy(camera.position).setY(2 * nivel - camera.position.y);
    v.up.set(cima.x, -cima.y, cima.z);
    v.lookAt(v.position.x + olha.x, v.position.y - olha.y, v.position.z + olha.z);
    v.near = camera.near;
    v.far = camera.far;
    v.updateMatrixWorld();
    v.projectionMatrix.copy(camera.projectionMatrix);
    u.uEspM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    // o plano da frente da câmera vira a lâmina d'água: o que está no fundo não aparece
    const corte = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(nivel - 0.05)).applyMatrix4(v.matrixWorldInverse);
    const e = v.projectionMatrix.elements;
    const c = new THREE.Vector4(corte.normal.x, corte.normal.y, corte.normal.z, corte.constant);
    c.multiplyScalar(2 / c.dot(new THREE.Vector4((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14])));
    e[2] = c.x;
    e[6] = c.y;
    e[10] = c.z + 1;
    e[14] = c.w;
    v.projectionMatrixInverse.copy(v.projectionMatrix).invert();
    const mapa = renderer.shadowMap;
    const [auto, falta] = [mapa.autoUpdate, mapa.needsUpdate];
    mapa.autoUpdate = mapa.needsUpdate = false;
    for (const m of AGUAS) m.visible = false;
    u.tEsp.value = null;
    renderer.setRenderTarget(this.espelho);
    renderer.render(scene, v);
    for (const m of AGUAS) m.visible = true;
    mapa.autoUpdate = auto;
    mapa.needsUpdate = falta;
    u.tEsp.value = this.espelho.texture;
    u.uEsp.value.set(1, nivel);
  }

  /** Larga a memória da placa (saiu da Alta). */
  solta(): void {
    for (const a of [this.cor, this.espelho, this.canto, ...this.b]) a.dispose();
    this.w = this.h = 0;
  }
}
