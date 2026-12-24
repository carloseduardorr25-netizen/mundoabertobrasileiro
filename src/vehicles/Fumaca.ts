import * as THREE from 'three';

const MAX = 72;
interface Bola {
  p: THREE.Vector3;
  v: THREE.Vector3;
  t: number;
  vida: number;
  de: number;
  ate: number;
  cor: THREE.Color;
  alfa: number;

}

/** Fumaça de motor ruim e a névoa da tinta: bolinhas macias, um desenho só para todas. */
export class Fumaca {
  private bolas: Bola[] = [];
  private malha: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private lugar = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private cor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);

  constructor(scene: THREE.Scene) {
    const g = new THREE.PlaneGeometry(1, 1);
    g.setAttribute('lugar', this.lugar);
    g.setAttribute('tinta', this.cor);
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute vec4 lugar;
attribute vec4 tinta;
varying vec2 vQ;
varying vec4 vC;
void main() {
  vQ = position.xy * 2.0;
  vC = tinta;
  vec4 p = viewMatrix * vec4(lugar.xyz, 1.0);
  p.xy += position.xy * lugar.w;
  gl_Position = projectionMatrix * p;
}`,
      fragmentShader: `varying vec2 vQ;
varying vec4 vC;
void main() {
  float r = length(vQ);
  float a = vC.a * smoothstep(1.0, 0.1, r + 0.12 * sin(vQ.x * 5.0 + vC.a * 40.0) * sin(vQ.y * 6.0));
  if (a < 0.004) discard;
  gl_FragColor = vec4(vC.rgb, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
    this.malha = new THREE.InstancedMesh(g, m, MAX);
    this.malha.name = 'fumaça';
    this.malha.frustumCulled = false;
    this.malha.visible = false;
    this.malha.renderOrder = 3;
    scene.add(this.malha);
  }

  /** `cor` já no claro do dia. */
  solta(p: THREE.Vector3, v: THREE.Vector3, o: { de: number; ate: number; vida: number; cor: string; alfa: number }): void {
    if (this.bolas.length >= MAX) this.bolas.shift();
    this.bolas.push({ p: p.clone(), v: v.clone(), t: 0, vida: o.vida, de: o.de, ate: o.ate, cor: new THREE.Color(o.cor), alfa: o.alfa });
  }

  get quantas(): number {
    return this.bolas.length;
  }

  update(dt: number, dia: number): void {
    this.bolas = this.bolas.filter((b) => (b.t += dt) < b.vida);
    const luz = 0.12 + 0.88 * dia;
    this.bolas.forEach((b, i) => {
      b.p.addScaledVector(b.v, dt);
      b.v.multiplyScalar(Math.max(0, 1 - dt * 0.9));
      const k = b.t / b.vida;
      this.lugar.setXYZW(i, b.p.x, b.p.y, b.p.z, b.de + (b.ate - b.de) * Math.sqrt(k));
      this.cor.setXYZW(i, b.cor.r * luz, b.cor.g * luz, b.cor.b * luz, b.alfa * Math.min(1, k * 8) * (1 - k));
    });
    this.malha.count = this.bolas.length;
    this.malha.visible = this.bolas.length > 0;
    this.lugar.needsUpdate = this.cor.needsUpdate = true;
  }
}
