import * as THREE from 'three';

/** O que o barbeiro usa e o pano por cima de quem está na cadeira. Tudo em medidas do corpo de quem usa. */
const cor = (c: string, brilho = false) => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide, emissive: brilho ? '#1a1a1a' : '#000000' });
const aco = cor('#c8d0d6', true);
const preto = cor('#1d1d21');

/** Tesoura de barbeiro: a ponta é +z e os anéis ficam na mão. `abre` mexe as lâminas. */
export function tesoura(): { g: THREE.Group; abre: (k: number) => void } {
  const g = new THREE.Group();
  const lados = [1, -1].map((s) => {
    const l = new THREE.Group();
    const lamina = new THREE.Mesh(new THREE.ConeGeometry(0.0055, 0.1, 4).rotateX(Math.PI / 2).scale(1, 0.35, 1).translate(s * 0.002, 0, 0.055), aco);
    const cabo = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0028, 0.06, 5).rotateX(Math.PI / 2).translate(-s * 0.004, 0, -0.03), aco);
    const anel = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0026, 5, 12).rotateX(Math.PI / 2).translate(-s * 0.012, 0, -0.068), preto);
    l.add(lamina, cabo, anel);
    g.add(l);
    return l;
  });
  return { g, abre: (k) => lados.forEach((l, i) => (l.rotation.y = (i ? -1 : 1) * 0.3 * k)) };
}
/** Máquina de cortar (ou navalha, na barba): a ponta também é +z. */
export function maquina(navalha: boolean): THREE.Group {
  const g = new THREE.Group();
  if (navalha) {
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.02, 0.075).translate(0, 0, 0.045), aco), new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.014, 0.09).translate(0, 0, -0.035), preto));
    return g;
  }
  g.add(
    new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.032, 0.12, 1, 1, 1).translate(0, 0, -0.01), preto),
    new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.012, 0.022).translate(0, 0.006, 0.058), aco),
    new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.05, 5).rotateX(Math.PI / 2).translate(0, 0, -0.09), preto),
  );
  return g;
}
/** Pincel de tinta. */
export function pincel(tinta: string): THREE.Group {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.008, 0.1).translate(0, 0, -0.03), preto), new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.012, 0.035).translate(0, 0, 0.035), cor(tinta)));
  return g;
}

/** Capa de barbeiro, para quem está sentado: do pescoço até os joelhos, com dobras. */
export function capa(): THREE.Mesh {
  // [altura, raio x, raio z, centro z]
  const A: [number, number, number, number][] = [
    [1.48, 0.083, 0.08, -0.012], [1.466, 0.108, 0.094, -0.01], [1.449, 0.18, 0.115, -0.006], [1.424, 0.255, 0.13, 0.0], [1.37, 0.302, 0.165, 0.012], [1.2, 0.335, 0.235, 0.06],
    [1.07, 0.35, 0.31, 0.12], [0.985, 0.36, 0.375, 0.17], [0.9, 0.365, 0.42, 0.2], [0.76, 0.375, 0.445, 0.21], [0.62, 0.385, 0.46, 0.215],
  ];
  const N = 40;
  const [pos, col, idx]: [number[], number[], number[]] = [[], [], []];
  const [claro, faixa] = [new THREE.Color('#2b2f3a'), new THREE.Color('#c9a646')];
  A.forEach(([y, rx, rz, cz], i) => {
    const solto = Math.max(0, i - 3) / (A.length - 4);
    for (let j = 0; j <= N; j++) {
      const a = (j / N) * Math.PI * 2;
      const onda = 1 + solto * (0.045 * Math.sin(a * 9) + 0.025 * Math.sin(a * 5 + 1));
      const s = (q: number) => Math.sign(q) * Math.abs(q) ** 0.86;
      pos.push(s(Math.sin(a)) * rx * onda, y + solto * 0.012 * Math.sin(a * 4), cz + s(Math.cos(a)) * rz * onda);
      const c = i === 0 || i === A.length - 1 ? faixa : claro;
      const k = 0.85 + 0.25 * solto * Math.sin(a * 9);
      col.push(c.r * k, c.g * k, c.b * k);
    }
  });
  for (let i = 0; i + 1 < A.length; i++) for (let j = 0; j < N; j++) {
    const q = i * (N + 1) + j;
    idx.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  m.castShadow = true;
  return m;
}

/** Cabelo cortado caindo. */
export class Fios {
  readonly malha: THREE.InstancedMesh;
  private q: { p: THREE.Vector3; v: THREE.Vector3; r: number }[] = [];
  private i = 0;
  constructor(fio: string) {
    this.malha = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.022, 0.006), cor(fio), 36);
    this.malha.frustumCulled = false;
    for (let i = 0; i < 36; i++) this.q.push({ p: new THREE.Vector3(0, -50, 0), v: new THREE.Vector3(), r: i });
  }
  solta(de: THREE.Vector3): void {
    const q = this.q[this.i++ % this.q.length];
    q.p.copy(de);
    q.v.set((Math.random() - 0.5) * 0.5, 0.2, (Math.random() - 0.5) * 0.5);
  }
  tick(dt: number, chao: number): void {
    const o = new THREE.Object3D();
    this.q.forEach((q, i) => {
      if (q.p.y > chao + 0.01) {
        q.v.y -= 5 * dt;
        q.v.multiplyScalar(1 - dt * 1.4);
        q.p.addScaledVector(q.v, dt);
        q.r += dt * 9;
      } else if (q.p.y > -40) q.p.y = chao + 0.008;
      o.position.copy(q.p);
      o.rotation.set(q.p.y > chao + 0.01 ? q.r : -Math.PI / 2, q.r * 0.7, i);
      o.updateMatrix();
      this.malha.setMatrixAt(i, o.matrix);
    });
    this.malha.instanceMatrix.needsUpdate = true;
  }
}

/** Provador redondo: um aro no alto e a cortina que corre por ele. `fecha` de 0 (juntada atrás) a 1. */
export class Provador {
  readonly g = new THREE.Group();
  private pano: THREE.Mesh;
  constructor(tinta = '#a8322c') {
    const R = 0.56;
    const aro = new THREE.Mesh(new THREE.TorusGeometry(R, 0.012, 6, 40).rotateX(Math.PI / 2).translate(0, 2.04, 0), aco);
    const hastes = [0.8, 2.34].map((a) => new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.1, 5).translate(-Math.cos(a) * R, 2.6, -Math.sin(a) * R), aco));
    const N = 110;
    const g = new THREE.PlaneGeometry(1, 1, N, 4);
    this.pano = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: tinta, side: THREE.DoubleSide }));
    this.pano.castShadow = true;
    this.pano.frustumCulled = false;
    this.g.add(aro, ...hastes, this.pano);
    this.poe(0, 0);
  }
  poe(fecha: number, mexe: number): void {
    const p = this.pano.geometry.attributes.position as THREE.BufferAttribute;
    const N = 110;
    // aberta: um maço atrás; fechada: a volta toda
    const arco = 0.5 + (Math.PI * 2 - 0.5) * fecha;
    for (let i = 0; i < p.count; i++) {
      const j = i % (N + 1);
      const l = Math.floor(i / (N + 1));
      const u = j / N;
      const a = Math.PI + (u - 0.5) * arco;
      const dobra = Math.sin(u * Math.PI * 2 * 26) * (0.045 - 0.022 * fecha);
      const bate = mexe * 0.05 * Math.sin(u * 19 + mexe * 40 + l) * (l / 4);
      const r = 0.56 + dobra * (0.6 + l * 0.12) + bate;
      p.setXYZ(i, Math.sin(a) * r, 2.03 - (l / 4) * 1.78, Math.cos(a) * r);
    }
    p.needsUpdate = true;
    this.pano.geometry.computeVertexNormals();
  }
  descarta(): void {
    this.g.removeFromParent();
    this.g.traverse((o) => (o as THREE.Mesh).isMesh && (o as THREE.Mesh).geometry.dispose());
  }
}
