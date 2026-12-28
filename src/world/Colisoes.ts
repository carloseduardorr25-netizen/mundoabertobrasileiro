import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { Physics } from '../core/Physics';

/** Até onde as colisões aparecem (m) e de quanto em quanto tempo o desenho é refeito (s). */
const RAIO = 32;
const CADA = 0.25;
const MAX = 60000;
const PARADO = new THREE.Color('#ff3b30');
const ANDA = new THREE.Color('#35c7ff');
const FRENTE = new THREE.Color('#ffe11a');

/** As 12 arestas de uma caixa, em pares de cantos (bit 0 = x, 1 = y, 2 = z). */
const ARESTAS = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];

export interface NaFrente {
  /** "caixa de 2,1 × 3,0 × 0,2 m" */
  o: string;
  distancia: number;
}

/**
 * Mostra as colisões em volta (modo desenvolvedor): vermelho é parado, azul é o que anda (gente,
 * veículos), amarelo é o que está logo à frente. Aparece por cima de tudo, para achar parede invisível.
 */
export class Colisoes {
  private linhas: THREE.LineSegments;
  private pos = new Float32Array(MAX * 3);
  private cor = new Float32Array(MAX * 3);
  private n = 0;
  private t = 0;
  frente: NaFrente | null = null;

  constructor(
    private physics: Physics,
    scene: THREE.Scene,
  ) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.cor, 3).setUsage(THREE.DynamicDrawUsage));
    this.linhas = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true, opacity: 0.85, fog: false, toneMapped: false }));
    this.linhas.name = 'colisões';
    this.linhas.frustumCulled = false;
    this.linhas.renderOrder = 999;
    this.linhas.visible = false;
    scene.add(this.linhas);
  }

  get ligado(): boolean {
    return this.linhas.visible;
  }
  liga(sim: boolean): void {
    this.linhas.visible = sim;
    this.t = 0;
    this.frente = null;
  }

  /** `onde` é o meio do corpo; `rumo`, para onde ele olha; `meu`, o corpo de quem anda (não conta). */
  update(dt: number, onde: THREE.Vector3, rumo: number, meu: RAPIER.RigidBody | null): void {
    if (!this.ligado || (this.t -= dt) > 0) return;
    this.t = CADA;
    const { R, world } = this.physics;
    const raio = new R.Ray({ x: onde.x, y: onde.y, z: onde.z }, { x: Math.sin(rumo), y: 0, z: Math.cos(rumo) });
    const hit = world.castRay(raio, 6, false, R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, meu ?? undefined);
    this.frente = hit ? { o: nome(R, hit.collider), distancia: hit.timeOfImpact } : null;
    this.n = 0;
    world.collidersWithAabbIntersectingAabb({ x: onde.x, y: onde.y, z: onde.z }, { x: RAIO, y: RAIO, z: RAIO }, (c) => {
      if (c.isSensor() || !c.isEnabled()) return true;
      const corpo = c.parent();
      if (corpo && meu && corpo.handle === meu.handle) return true;
      this.desenha(R, c, onde, c.handle === hit?.collider.handle ? FRENTE : corpo && !corpo.isFixed() ? ANDA : PARADO);
      return this.n < MAX - 200;
    });
    const g = this.linhas.geometry;
    g.setDrawRange(0, this.n);
    for (const nomeDo of ['position', 'color']) {
      const a = g.getAttribute(nomeDo) as THREE.BufferAttribute;
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.n * 3);
      a.needsUpdate = true;
    }
  }

  private ponto(p: THREE.Vector3, cor: THREE.Color): void {
    p.toArray(this.pos, this.n * 3);
    cor.toArray(this.cor, this.n * 3);
    this.n++;
  }

  private desenha(R: typeof RAPIER, c: RAPIER.Collider, onde: THREE.Vector3, cor: THREE.Color): void {
    const t = c.translation();
    const q = c.rotation();
    const m = new THREE.Matrix4().compose(new THREE.Vector3(t.x, t.y, t.z), new THREE.Quaternion(q.x, q.y, q.z, q.w), new THREE.Vector3(1, 1, 1));
    const no = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyMatrix4(m);
    const tipo = c.shapeType();
    if (tipo === R.ShapeType.Cuboid || tipo === R.ShapeType.RoundCuboid) {
      const h = c.halfExtents();
      const r = tipo === R.ShapeType.RoundCuboid ? c.roundRadius() : 0;
      const cantos = Array.from({ length: 8 }, (_, i) => no((i & 1 ? 1 : -1) * (h.x + r), (i & 2 ? 1 : -1) * (h.y + r), (i & 4 ? 1 : -1) * (h.z + r)));
      for (const a of ARESTAS) this.ponto(cantos[a], cor);
    } else if (tipo === R.ShapeType.TriMesh) {
      // só o que é em pé: o chão não segura ninguém
      const { vertices: v, indices: k } = c.shape as RAPIER.TriMesh;
      const [a, b, d, ab, ad] = Array.from({ length: 5 }, () => new THREE.Vector3());
      for (let i = 0; i < k.length && this.n < MAX - 200; i += 3) {
        a.fromArray(v, k[i] * 3).applyMatrix4(m);
        if (Math.abs(a.x - onde.x) > RAIO || Math.abs(a.z - onde.z) > RAIO) continue;
        b.fromArray(v, k[i + 1] * 3).applyMatrix4(m);
        d.fromArray(v, k[i + 2] * 3).applyMatrix4(m);
        ab.subVectors(b, a).cross(ad.subVectors(d, a)).normalize();
        if (Math.abs(ab.y) > 0.6) continue;
        for (const p of [a, b, b, d, d, a]) this.ponto(p, cor);
      }
    } else if (tipo === R.ShapeType.Cylinder || tipo === R.ShapeType.Capsule || tipo === R.ShapeType.Ball) {
      const r = c.radius();
      const h = tipo === R.ShapeType.Ball ? r : c.halfHeight() + (tipo === R.ShapeType.Capsule ? r : 0);
      for (let i = 0; i < 10; i++) {
        const [a, b] = [i, i + 1].map((k) => (k * Math.PI) / 5);
        for (const y of [-h, h]) {
          this.ponto(no(Math.sin(a) * r, y, Math.cos(a) * r), cor);
          this.ponto(no(Math.sin(b) * r, y, Math.cos(b) * r), cor);
        }
        if (i % 2) continue;
        this.ponto(no(Math.sin(a) * r, -h, Math.cos(a) * r), cor);
        this.ponto(no(Math.sin(a) * r, h, Math.cos(a) * r), cor);
      }
    }
  }
}

const m1 = (v: number) => v.toFixed(1).replace('.', ',');

function nome(R: typeof RAPIER, c: RAPIER.Collider): string {
  const tipo = c.shapeType();
  const quem = c.parent() && !c.parent()!.isFixed() ? ' (anda)' : '';
  if (tipo === R.ShapeType.Cuboid || tipo === R.ShapeType.RoundCuboid) {
    const h = c.halfExtents();
    return `caixa de ${m1(h.x * 2)} × ${m1(h.y * 2)} × ${m1(h.z * 2)} m${quem}`;
  }
  if (tipo === R.ShapeType.Cylinder) return `poste de ${m1(c.radius() * 2)} m${quem}`;
  if (tipo === R.ShapeType.Capsule) return 'pessoa';
  return tipo === R.ShapeType.HeightField ? 'terreno' : 'chão ou degrau';
}
