import * as THREE from 'three';
import { REFLEXO } from '../../vehicles/oficina/pintura';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const sorte = (a: number, b: number) => a + Math.random() * (b - a);
const TOPO = V(0, 1, 0);

/** Uma bolinha macia que voa, cresce e some: fogo, fumaça, faísca, poeira, gota. */
interface Grao {
  p: THREE.Vector3;
  v: THREE.Vector3;
  t: number;
  dura: number;
  de: number;
  ate: number;
  cor: THREE.Color;
  forca: number;
  /** 1 brilha (fogo, faísca), 0 tapa (fumaça, poeira). */
  brilha: number;
  cai: number;
  freia: number;
  giro: number;
  chao: number;
}
interface Furo {
  m: THREE.Matrix4;
}
interface Capsula {
  p: THREE.Vector3;
  v: THREE.Vector3;
  g: number;
  t: number;
  chao: number;
}
const CAPSULAS = 24;
const FUROS = 48;
const RISCOS = 20;

/** Tudo o que se vê de um tiro: clarão, fumaça, risco da bala, faísca, furo, cápsula, explosão e nuvem. */
export class Efeitos {
  private g = new THREE.InstancedBufferGeometry();
  private malha: THREE.Mesh;
  private graos: Grao[] = [];
  private lugar: THREE.InstancedBufferAttribute;
  private jeito: THREE.InstancedBufferAttribute;
  private cor: THREE.InstancedBufferAttribute;
  private furos: THREE.InstancedMesh;
  private iFuro = 0;
  private lista: Furo[] = [];
  private caps: THREE.InstancedMesh;
  private capsulas: Capsula[] = [];
  private riscos: THREE.LineSegments;
  private tracos: { a: THREE.Vector3; b: THREE.Vector3; t: number }[] = [];
  private readonly max: number;

  constructor(cena: THREE.Scene, private leve: boolean) {
    this.max = leve ? 220 : 520;
    const quadro = new THREE.PlaneGeometry(1, 1);
    this.g.index = quadro.index;
    this.g.setAttribute('position', quadro.attributes.position);
    this.lugar = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4);
    this.jeito = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 3), 3);
    this.cor = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 3), 3);
    for (const [n, a] of [['lugar', this.lugar], ['jeito', this.jeito], ['tinta', this.cor]] as const) {
      a.setUsage(THREE.DynamicDrawUsage);
      this.g.setAttribute(n, a);
    }
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      // (o fogo soma e a fumaça tapa, no mesmo desenho)
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uDia: REFLEXO.uDia },
      vertexShader: `attribute vec4 lugar; attribute vec3 jeito; attribute vec3 tinta;
varying vec2 vP; varying vec3 vCor; varying vec3 vJeito;
void main() {
  float c = cos(jeito.z), s = sin(jeito.z);
  vP = position.xy * 2.0;
  vec4 m = viewMatrix * vec4(lugar.xyz, 1.0);
  m.xy += mat2(c, s, -s, c) * position.xy * lugar.w;
  m.z += lugar.w * 0.25;
  vCor = tinta; vJeito = jeito;
  gl_Position = projectionMatrix * m;
}`,
      fragmentShader: `uniform float uDia; varying vec2 vP; varying vec3 vCor; varying vec3 vJeito;
float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  float r = length(vP);
  float nuvem = n(vP * 2.2 + vJeito.z * 7.0) * 0.6 + n(vP * 5.1 - vJeito.z * 3.0) * 0.4;
  float a;
  vec3 c;
  if (vJeito.y > 0.5) {
    // fogo: línguas para fora, branco no meio e laranja na beirada
    float g = atan(vP.y, vP.x) + vJeito.z;
    r *= 1.0 + 0.45 * abs(sin(g * 2.5)) * r + (nuvem - 0.5) * 0.6;
    a = pow(max(0.0, 1.0 - r), 1.5) * vJeito.x;
    c = mix(vCor * vec3(1.0, 0.75, 0.55), vec3(1.0, 0.93, 0.78), smoothstep(0.35, 0.95, a));
  } else {
    a = (1.0 - smoothstep(0.2, 1.0, r + (nuvem - 0.5) * 0.8)) * vJeito.x;
    c = vCor * mix(0.13, 0.8, uDia) * (0.55 + 0.55 * nuvem + 0.24 * vP.y);
  }
  if (a < 0.004) discard;
  gl_FragColor = vec4(linearToOutputTexel(vec4(c, 1.0)).rgb * a, a * (1.0 - vJeito.y));
}`,
    });
    this.malha = new THREE.Mesh(this.g, mat);
    this.malha.name = 'fumaça e fogo';
    this.malha.frustumCulled = false;
    this.malha.renderOrder = 5;
    // (as bolinhas estão espalhadas: a distância da malha não diz nada)
    this.malha.userData.sempre = true;
    this.malha.visible = false;

    // furo de bala: um disco escuro com a beirada clara
    const furo = new THREE.CircleGeometry(0.032, 9);
    const c: number[] = [];
    for (let i = 0; i < furo.attributes.position.count; i++) c.push(...(i ? [0.42, 0.4, 0.37] : [0.02, 0.02, 0.02]));
    furo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    this.furos = new THREE.InstancedMesh(furo, new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), FUROS);
    this.furos.name = 'furos de bala';
    this.caps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.024, 6), new THREE.MeshLambertMaterial({ color: '#d2a64a', emissive: '#3a2a0c' }), CAPSULAS);
    this.caps.name = 'cápsulas';
    this.riscos = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.riscos.geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(RISCOS * 6), 3));
    this.riscos.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(RISCOS * 6), 3));
    this.riscos.name = 'riscos das balas';
    for (const m of [this.furos, this.caps, this.riscos]) {
      m.frustumCulled = false;
      m.visible = false;
      m.userData.sempre = true;
      cena.add(m);
    }
    this.furos.count = 0;
    cena.add(this.malha);
    // (dentro de uma loja o tiro também aparece)
    for (const m of [this.malha, this.furos, this.caps, this.riscos]) m.userData.dentro = true;
  }

  private grao(q: Partial<Omit<Grao, 'cor'>> & { p: THREE.Vector3; cor: string }): void {
    if (this.graos.length >= this.max) this.graos.shift();
    this.graos.push({ v: V(), t: 0, dura: 0.5, de: 0.1, ate: 0.3, forca: 1, brilha: 0, cai: 0, freia: 1.5, giro: Math.random() * 6.28, chao: -1e9, ...q, cor: new THREE.Color(q.cor) });
  }

  /** Clarão na boca do cano e um fio de fumaça. */
  clarao(p: THREE.Vector3, d: THREE.Vector3, k: number): void {
    this.grao({ p: p.clone().addScaledVector(d, 0.05 * k), cor: '#ffd58a', dura: 0.055, de: 0.2 * k, ate: 0.34 * k, brilha: 1, forca: 1 });
    this.grao({ p: p.clone().addScaledVector(d, 0.16 * k), v: d.clone().multiplyScalar(2), cor: '#ff9a3c', dura: 0.045, de: 0.15 * k, ate: 0.24 * k, brilha: 1, forca: 0.9 });
    for (let i = 0; i < (this.leve ? 1 : 2); i++) this.grao({ p: p.clone(), v: d.clone().multiplyScalar(sorte(0.8, 2.4) * k).add(V(sorte(-0.2, 0.2), sorte(0.15, 0.5), sorte(-0.2, 0.2))), cor: '#b9b6b0', dura: sorte(0.5, 0.9), de: 0.05 * k, ate: 0.42 * k, forca: 0.16, freia: 4 });
  }
  risco(a: THREE.Vector3, b: THREE.Vector3): void {
    this.tracos.push({ a: a.clone(), b: b.clone(), t: 0.07 });
    if (this.tracos.length > RISCOS) this.tracos.shift();
  }
  capsula(p: THREE.Vector3, v: THREE.Vector3, chao: number): void {
    this.capsulas.push({ p: p.clone(), v: v.clone(), g: Math.random() * 6, t: 5, chao: chao + 0.008 });
    if (this.capsulas.length > CAPSULAS) this.capsulas.shift();
  }

  /** A bala bateu em parede, chão ou lataria. */
  bate(p: THREE.Vector3, n: THREE.Vector3, ferro: boolean, marca: boolean): void {
    for (let i = 0; i < (ferro ? 6 : 2); i++) this.grao({ p: p.clone().addScaledVector(n, 0.02), v: n.clone().multiplyScalar(sorte(1, 4)).add(V(sorte(-2, 2), sorte(-0.5, 2.6), sorte(-2, 2))), cor: '#ffc46a', dura: sorte(0.12, 0.35), de: 0.035, ate: 0.012, brilha: 1, cai: 9 });
    if (!ferro) for (let i = 0; i < 3; i++) this.grao({ p: p.clone().addScaledVector(n, 0.05), v: n.clone().multiplyScalar(sorte(0.5, 1.7)).add(V(sorte(-0.4, 0.4), sorte(0, 0.7), sorte(-0.4, 0.4))), cor: '#a89c8a', dura: sorte(0.4, 0.8), de: 0.07, ate: sorte(0.3, 0.5), forca: 0.4, freia: 4 });
    if (!marca) return;
    const m = new THREE.Matrix4().compose(p.clone().addScaledVector(n, 0.006), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n), V(1, 1, 1).multiplyScalar(ferro ? 0.7 : sorte(0.8, 1.3)));
    this.furos.setMatrixAt(this.iFuro, m);
    this.lista[this.iFuro] = { m };
    this.iFuro = (this.iFuro + 1) % FUROS;
    this.furos.count = this.lista.length;
    this.furos.visible = true;
    this.furos.instanceMatrix.needsUpdate = true;
  }
  /** Acertou alguém: só umas gotinhas que somem logo. */
  gotas(p: THREE.Vector3, d: THREE.Vector3): void {
    this.grao({ p: p.clone(), cor: '#7c1712', dura: 0.28, de: 0.08, ate: 0.26, forca: 0.45, freia: 4, v: d.clone().multiplyScalar(0.6) });
    for (let i = 0; i < 5; i++) this.grao({ p: p.clone(), v: d.clone().multiplyScalar(sorte(0.4, 2)).add(V(sorte(-0.8, 0.8), sorte(0, 1.4), sorte(-0.8, 0.8))), cor: '#6e120e', dura: sorte(0.25, 0.5), de: 0.03, ate: 0.02, forca: 0.9, cai: 9 });
  }
  /** Areia ou terra que o pé, a granada ou a bala levanta. */
  poeira(p: THREE.Vector3, k: number): void {
    for (let i = 0; i < 4; i++) this.grao({ p: p.clone(), v: V(sorte(-0.8, 0.8) * k, sorte(0.2, 0.7) * k, sorte(-0.8, 0.8) * k), cor: '#a8987c', dura: sorte(0.5, 1), de: 0.1 * k, ate: 0.6 * k, forca: 0.3, freia: 3 });
  }

  explode(p: THREE.Vector3): void {
    const n = this.leve ? 0.5 : 1;
    this.grao({ p: p.clone().add(V(0, 0.7, 0)), cor: '#fff0c4', dura: 0.13, de: 3, ate: 8.5, brilha: 1 });
    for (let i = 0; i < 26 * n; i++) {
      const d = V(sorte(-1, 1), sorte(-0.1, 1.2), sorte(-1, 1)).normalize();
      this.grao({ p: p.clone().add(V(0, 0.4, 0)).addScaledVector(d, 0.5), v: d.multiplyScalar(sorte(3, 11)), cor: ['#ffb347', '#ff7a1e', '#ffd98a'][i % 3], dura: sorte(0.25, 0.6), de: sorte(0.9, 1.8), ate: sorte(1.6, 2.9), brilha: 1, forca: 0.85, freia: 5 });
    }
    for (let i = 0; i < 26 * n; i++) {
      const d = V(sorte(-1, 1), sorte(0.1, 1.4), sorte(-1, 1)).normalize();
      this.grao({ p: p.clone().add(V(0, 0.3, 0)), v: d.multiplyScalar(sorte(1.5, 7)).add(V(0, 1.2, 0)), cor: i % 2 ? '#3a3632' : '#5a5148', t: -sorte(0, 0.12), dura: sorte(1.6, 3.6), de: 1.0, ate: sorte(2.8, 4.8), forca: 0.62, freia: 2.6 });
    }
    // anel de poeira no chão e terra voando
    for (let i = 0; i < 18 * n; i++) {
      const a = Math.random() * 6.28;
      this.grao({ p: p.clone().add(V(0, 0.2, 0)), v: V(Math.sin(a) * sorte(6, 13), sorte(0.2, 0.8), Math.cos(a) * sorte(6, 13)), cor: '#b3a287', dura: sorte(0.8, 1.7), de: 0.6, ate: 2.6, forca: 0.34, freia: 4 });
    }
    for (let i = 0; i < 34 * n; i++) this.grao({ p: p.clone().add(V(0, 0.3, 0)), v: V(sorte(-9, 9), sorte(3, 13), sorte(-9, 9)), cor: i % 3 ? '#ffb04a' : '#2f2a25', brilha: i % 3 ? 1 : 0, dura: sorte(0.5, 1.4), de: 0.07, ate: 0.04, cai: 13, freia: 0.4, chao: p.y });
  }
  /** Um sopro da nuvem de uma granada de fumaça (chamado o tempo todo enquanto ela dura). */
  fumaca(p: THREE.Vector3, raio: number, k: number): void {
    const a = Math.random() * 6.28;
    const r = Math.sqrt(Math.random()) * raio * k;
    this.grao({ p: p.clone().add(V(Math.sin(a) * r * 0.55, 0.25, Math.cos(a) * r * 0.55)), v: V(Math.sin(a) * r * 0.32, sorte(0.25, 0.85), Math.cos(a) * r * 0.32), cor: ['#d9dcdc', '#c8cccd', '#e4e6e5'][Math.floor(Math.random() * 3)], dura: sorte(3.4, 5.4), de: 0.7, ate: sorte(3, 4.6), forca: this.leve ? 0.7 : 0.5, freia: 0.5 });
  }
  /** Fumaça escura de motor batido. */
  motor(p: THREE.Vector3): void {
    this.grao({ p: p.clone(), v: V(sorte(-0.2, 0.2), sorte(0.8, 1.4), sorte(-0.2, 0.2)), cor: '#3d3a37', dura: 1.8, de: 0.25, ate: 1.5, forca: 0.4, freia: 0.4 });
  }

  update(dt: number): void {
    if (dt <= 0) return;
    let n = 0;
    const l = this.lugar.array;
    const j = this.jeito.array;
    const c = this.cor.array;
    this.graos = this.graos.filter((q) => {
      q.t += dt;
      if (q.t >= q.dura) return false;
      if (q.t < 0) return true;
      q.v.multiplyScalar(Math.max(0, 1 - q.freia * dt));
      q.v.y -= q.cai * dt;
      q.p.addScaledVector(q.v, dt);
      if (q.p.y < q.chao + 0.03) [q.p.y, q.v.y] = [q.chao + 0.03, -q.v.y * 0.3];
      const k = q.t / q.dura;
      l.set([q.p.x, q.p.y, q.p.z, THREE.MathUtils.lerp(q.de, q.ate, Math.sqrt(k))], n * 4);
      j.set([q.forca * (q.brilha ? 1 - k * k : Math.min(1, q.t * 9) * (1 - k) ** 0.8), q.brilha, q.giro + q.t * 0.25], n * 3);
      c.set([q.cor.r, q.cor.g, q.cor.b], n * 3);
      n++;
      return true;
    });
    this.malha.visible = n > 0;
    this.g.instanceCount = n;
    if (n) for (const a of [this.lugar, this.jeito, this.cor]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, n * a.itemSize);
      a.needsUpdate = true;
    }

    if (this.capsulas.length) {
      const M = new THREE.Matrix4();
      const Q = new THREE.Quaternion();
      const E = new THREE.Euler();
      this.capsulas = this.capsulas.filter((q) => (q.t -= dt) > 0);
      this.capsulas.forEach((q, i) => {
        if (q.p.y > q.chao || q.v.y > 0) {
          q.v.y -= 9.8 * dt;
          q.p.addScaledVector(q.v, dt);
          q.g += dt * 22;
          if (q.p.y <= q.chao) {
            q.p.y = q.chao;
            if (q.v.y < -0.7) q.v.set(q.v.x * 0.5, -q.v.y * 0.35, q.v.z * 0.5);
            else q.v.set(0, 0, 0), (q.g = Math.PI / 2);
          }
        }
        this.caps.setMatrixAt(i, M.compose(q.p, Q.setFromEuler(E.set(q.g, i, Math.PI / 2)), V(1, 1, 1).multiplyScalar(Math.min(1, q.t * 2))));
      });
      this.caps.count = this.capsulas.length;
      this.caps.instanceMatrix.needsUpdate = true;
    }
    this.caps.visible = this.capsulas.length > 0;

    if (this.tracos.length) {
      const p = this.riscos.geometry.attributes.position as THREE.BufferAttribute;
      const k = this.riscos.geometry.attributes.color as THREE.BufferAttribute;
      this.tracos = this.tracos.filter((q) => (q.t -= dt) > 0);
      this.tracos.forEach((q, i) => {
        // o pedaço aceso corre do cano para o alvo
        const f = 1 - q.t / 0.07;
        const de = q.a.clone().lerp(q.b, Math.min(0.9, f * 0.8));
        const ate = q.a.clone().lerp(q.b, Math.min(1, f * 0.8 + 0.35));
        p.setXYZ(i * 2, de.x, de.y, de.z);
        p.setXYZ(i * 2 + 1, ate.x, ate.y, ate.z);
        k.setXYZ(i * 2, 0.25, 0.17, 0.06);
        k.setXYZ(i * 2 + 1, 1, 0.82, 0.45);
      });
      this.riscos.geometry.setDrawRange(0, this.tracos.length * 2);
      p.needsUpdate = k.needsUpdate = true;
    }
    this.riscos.visible = this.tracos.length > 0;
  }

  /** Longe de todos os furos: não precisa desenhar. */
  olha(c: THREE.Vector3): void {
    if (!this.lista.length) return;
    this.furos.visible = this.lista.some((q) => Math.hypot(q.m.elements[12] - c.x, q.m.elements[14] - c.z) < 45);
  }
  limpa(): void {
    this.graos = [];
    this.capsulas = [];
    this.tracos = [];
    this.lista = [];
    this.iFuro = this.furos.count = 0;
    this.furos.visible = false;
    this.update(1e-6);
  }
  static readonly TOPO = TOPO;
}
