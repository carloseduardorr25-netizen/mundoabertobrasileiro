import * as THREE from 'three';
import { VARAS } from './dados';

const GOMOS = 7;
const NA_LINHA = 14;
const V = new THREE.Vector3();

/** A vara que enverga, a linha, a boia e os anéis na água. */
export class Vara {
  readonly o = new THREE.Group();
  private pe = new THREE.Group();
  private gomos: THREE.Group[] = [];
  private fim = new THREE.Object3D();
  private linha: THREE.Line;
  readonly boia: THREE.Group;
  private aneis: { m: THREE.Mesh; t: number; forte: number }[] = [];
  private gotas: THREE.Points;
  private voa: { p: THREE.Vector3; v: THREE.Vector3 }[] = [];
  private matDaVara = new THREE.MeshLambertMaterial({ color: '#c8a050' });
  private molinete: THREE.Mesh;
  readonly comprimento = 2.5;

  constructor() {
    this.o.name = 'pescaria';
    this.o.visible = false;
    const L = this.comprimento / GOMOS;
    let pai: THREE.Object3D = this.pe;
    for (let i = 0; i < GOMOS; i++) {
      const g = new THREE.Group();
      const r = (k: number) => 0.0165 - 0.0125 * (k / GOMOS);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r(i + 1), r(i), L, 6, 1).translate(0, L / 2, 0), i ? this.matDaVara : new THREE.MeshLambertMaterial({ color: '#2a241e' }));
      g.add(m);
      if (i) g.position.y = L;
      pai.add(g);
      this.gomos.push(g);
      pai = g;
    }
    this.fim.position.y = L;
    pai.add(this.fim);
    this.molinete = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.06, 10).rotateZ(Math.PI / 2).translate(0, 0.3, 0.05), new THREE.MeshLambertMaterial({ color: '#5a6066' }));
    this.pe.add(this.molinete);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NA_LINHA * 3), 3));
    this.linha = new THREE.Line(g, new THREE.LineBasicMaterial({ color: '#f4f6f2', transparent: true, opacity: 0.75 }));
    this.linha.frustumCulled = false;
    this.boia = new THREE.Group();
    const bola = (y: number, c: string, t0: number, t1: number) => new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 6, 0, Math.PI * 2, t0, t1).translate(0, y, 0), new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.25 }));
    this.boia.add(bola(0, '#e8321e', 0, Math.PI / 2), bola(0, '#f6f2e6', Math.PI / 2, Math.PI / 2), new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 5).translate(0, 0.15, 0), new THREE.MeshLambertMaterial({ color: '#f2c21a', emissive: '#f2c21a', emissiveIntensity: 0.3 })));
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#eef6f6', transparent: true, opacity: 0, depthWrite: false }));
      m.visible = false;
      this.aneis.push({ m, t: 1, forte: 1 });
      this.o.add(m);
    }
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(20 * 3).fill(-1e4), 3));
    this.gotas = new THREE.Points(q, new THREE.PointsMaterial({ color: '#f2fafa', size: 0.07, transparent: true, opacity: 0.9, depthWrite: false }));
    this.gotas.frustumCulled = false;
    this.o.add(this.pe, this.linha, this.boia, this.gotas);
  }

  nivel(n: number): void {
    this.matDaVara.color.set(VARAS[n].cor);
    this.molinete.visible = n >= 2;
  }
  /** Vara e linha na mão? (na hora de mostrar o peixe, não) */
  mostra(sim: boolean): void {
    this.pe.visible = this.linha.visible = this.boia.visible = sim;
  }
  /** Cabo em `mao`, apontando para `rumo`, caída `cai` (0 em pé, π/2 deitada para a frente), envergada `enverga`. */
  poe(mao: THREE.Vector3, rumo: number, cai: number, enverga: number, lado = 0): void {
    this.pe.position.copy(mao);
    this.pe.rotation.set(cai, rumo, lado, 'YXZ');
    this.pe.translateY(-0.3);
    this.gomos.forEach((g, i) => i && (g.rotation.x = (enverga * (0.4 + i / GOMOS)) / GOMOS));
    this.pe.updateMatrixWorld(true);
  }
  ponta(): THREE.Vector3 {
    return this.fim.getWorldPosition(new THREE.Vector3());
  }
  /** Da ponta da vara até `ate`, com a barriga de linha frouxa `folga` (m). */
  estica(ate: THREE.Vector3, folga: number): void {
    const a = this.ponta();
    const p = this.linha.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < NA_LINHA; i++) {
      const k = i / (NA_LINHA - 1);
      V.lerpVectors(a, ate, k);
      p.setXYZ(i, V.x, Math.max(V.y - Math.sin(Math.PI * k) * folga, Math.min(a.y, ate.y)), V.z);
    }
    p.needsUpdate = true;
  }
  /** Anel na água; `forte` de 0,3 (beliscada) a 2 (peixe pulando). */
  anel(em: THREE.Vector3, forte: number): void {
    const q = this.aneis.reduce((a, b) => (a.t > b.t ? a : b));
    q.t = 0;
    q.forte = forte;
    q.m.position.copy(em).y += 0.03;
    q.m.visible = true;
    if (forte < 0.9) return;
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * 6.28;
      const r = (0.5 + Math.random()) * forte * 0.7;
      this.voa[i] = { p: em.clone(), v: new THREE.Vector3(Math.cos(a) * r, (1.4 + Math.random() * 1.8) * Math.min(1.7, forte), Math.sin(a) * r) };
    }
  }
  update(dt: number): void {
    for (const q of this.aneis) {
      if (q.t >= 1) continue;
      q.t += dt / 1.1;
      q.m.scale.setScalar(0.12 + q.t * 0.75 * q.forte);
      (q.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.75 * (1 - q.t));
      q.m.visible = q.t < 1;
    }
    const p = this.gotas.geometry.attributes.position as THREE.BufferAttribute;
    this.voa.forEach((g, i) => {
      g.v.y -= 9.8 * dt;
      g.p.addScaledVector(g.v, dt);
      p.setXYZ(i, g.p.x, g.v.y < -3.4 ? -1e4 : g.p.y, g.p.z);
    });
    p.needsUpdate = true;
  }
  /** Inclina a boia quando a linha puxa. */
  deita(k: number, rumo: number): void {
    this.boia.quaternion.setFromAxisAngle(V.set(Math.cos(rumo), 0, -Math.sin(rumo)), k);
  }
}
