import * as THREE from 'three';
import { CAMERA_VE, type Physics } from '../core/Physics';

type V = THREE.Vector3;
/** Uma tomada: o que mostra e de onde. */
export interface Tomada {
  alvo: () => V;
  /** Direções para experimentar, na ordem da preferência (y é ignorado). */
  de: V[];
  dist: number;
  /** Quanto a câmera fica acima do alvo (m). */
  alto: number;
  fov: number;
  /** Chega mais perto devagar. */
  avanca?: number;
}

/** A câmera das cenas de comer e de mudar o visual: escolhe o lado sem parede na frente e devolve a lente como estava. */
export class Lente {
  private antes = { fov: 0, near: 0.1 };
  private t = 0;
  private olho = new THREE.Vector3();
  private de = new THREE.Vector3();
  private tomada: Tomada | null = null;
  /** Não achou nenhum lado livre (só para os testes). */
  tapada = false;

  constructor(
    private c: THREE.PerspectiveCamera,
    private physics: Physics,
    /** O personagem não tapa a própria câmera. */
    private eu: () => number,
    /** Tudo o que se vê, e o corpo de quem aparece. */
    private cena: THREE.Object3D,
    private corpo: () => THREE.Object3D,
  ) {}

  get ligada(): boolean {
    return !!this.tomada;
  }
  filma(q: Tomada): void {
    if (!this.tomada) this.antes = { fov: this.c.fov, near: this.c.near };
    this.tomada = q;
    this.t = 0;
    const a = q.alvo();
    let quanto = -9;
    const perto = this.emVolta(a, q.dist + 0.3);
    let provas = 0;
    for (const giro of [0, 0.35, -0.35, 0.8, -0.8, 1.3, -1.3]) {
      for (const d of q.de) {
        const v = d.clone().setY(0).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), giro).multiplyScalar(q.dist).setY(q.alto);
        const livre = this.livre(a, v);
        if (livre <= quanto + 0.06) continue;
        const olho = a.clone().addScaledVector(v.normalize(), livre);
        // (coisa sem parede de verdade, como a concha do orelhão, também tapa a vista)
        const nota = provas++ < 10 && this.tapa(perto, olho, a) ? livre - 5 : livre;
        if (nota <= quanto + 0.06) continue;
        quanto = nota;
        this.de.copy(olho);
        if (nota >= q.dist - 0.02) break;
      }
      if (quanto >= q.dist - 0.02) break;
    }
    this.tapada = quanto < 0;
  }
  /** Até onde dá para recuar nesta direção sem bater. */
  private livre(a: V, v: V): number {
    const { R, world } = this.physics;
    const len = v.length();
    const d = v.clone().divideScalar(len);
    const eu = this.eu();
    const bate = world.castRay(new R.Ray(a, d), len + 0.15, false, R.QueryFilterFlags.EXCLUDE_SENSORS, CAMERA_VE, undefined, undefined, (c) => c.isEnabled() && c.handle !== eu);
    return bate ? Math.max(0.25, bate.timeOfImpact - 0.15) : len;
  }

  /** O que é desenhado a menos de `r` metros daqui (fora gente e o próprio personagem). */
  private emVolta(a: V, r: number): THREE.Mesh[] {
    const l: THREE.Mesh[] = [];
    const bola = new THREE.Sphere();
    const eu = this.corpo();
    const olha = (o: THREE.Object3D): void => {
      if (!o.visible || o === eu) return;
      const m = o as THREE.InstancedMesh;
      if (m.isMesh && !(o as THREE.SkinnedMesh).isSkinnedMesh && !(m.material as THREE.Material).transparent) {
        const fonte = m.isInstancedMesh ? m : m.geometry;
        if (!fonte.boundingSphere) fonte.computeBoundingSphere();
        if (bola.copy(fonte.boundingSphere!).applyMatrix4(m.matrixWorld).distanceToPoint(a) < r) l.push(m);
      }
      for (const f of o.children) olha(f);
    };
    olha(this.cena);
    return l;
  }
  /** Tem alguma coisa entre o olho e o personagem? */
  private tapa(l: THREE.Mesh[], olho: V, alvo: V): boolean {
    const d = alvo.clone().sub(olho);
    const len = d.length();
    return new THREE.Raycaster(olho, d.divideScalar(len), 0, Math.max(0.1, len - 0.45)).intersectObjects(l, false).length > 0;
  }

  /** A que distância da câmera está este ponto. */
  perto(p: V): number {
    return this.c.position.distanceTo(p);
  }

  camera(dt: number): void {
    const { tomada: q, c } = this;
    if (!q) return;
    const a = q.alvo();
    if (this.t === 0) this.olho.copy(a);
    else this.olho.lerp(a, Math.min(1, dt * 6));
    this.t += dt;
    c.position.copy(this.de).lerp(this.olho, Math.min(0.25, (q.avanca ?? 0) * this.t));
    c.lookAt(this.olho);
    // (na tela em pé a vista abre para caber a mesma cena)
    const fov = c.aspect < 1 ? Math.min(75, q.fov * 1.35) : q.fov;
    if (Math.abs(c.fov - fov) > 0.01 || c.near !== 0.06) {
      c.fov = fov;
      c.near = 0.06;
      c.updateProjectionMatrix();
    }
    c.updateMatrixWorld();
  }
  /** Devolve a lente do jogo. Diz se estava filmando. */
  solta(): boolean {
    if (!this.tomada) return false;
    this.tomada = null;
    [this.c.fov, this.c.near] = [this.antes.fov, this.antes.near];
    this.c.updateProjectionMatrix();
    return true;
  }
}
