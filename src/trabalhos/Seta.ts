import * as THREE from 'three';
import { SetaDaBeirada } from '../ui/Trabalho';

const COR = '#ffc72e';
const PASSO = 0.85;
const MAX = 26;
const V = new THREE.Vector3();
const M = new THREE.Matrix4();

/** Setinha do chão: um "V" deitado que aponta para +z. */
function chevron(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const p = [[0, 0.2], [0.2, 0], [0.2, -0.13], [0, 0.07], [-0.2, -0.13], [-0.2, 0]];
  g.setAttribute('position', new THREE.Float32BufferAttribute(p.flatMap(([x, z]) => [x, 0, z]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5]);
  return g;
}

/**
 * O que não deixa ninguém se perder no trabalho: uma seta que balança em cima do alvo, um anel no
 * chão, a trilha de setinhas até lá e, com o alvo fora da vista, a seta na beirada da tela.
 */
export class Seta {
  readonly grupo = new THREE.Group();
  private seta: THREE.Group;
  private anel: THREE.Mesh;
  private trilha: THREE.InstancedMesh;
  private beirada = new SetaDaBeirada();
  private t = 0;
  private alvo: THREE.Vector3 | null = null;
  private pontos: THREE.Vector3[] = [];

  constructor() {
    const mat = new THREE.MeshBasicMaterial({ color: COR });
    const borda = new THREE.MeshBasicMaterial({ color: '#7a4b00', side: THREE.BackSide });
    this.seta = new THREE.Group();
    const bota = (r: number, h: number, y: number, m: THREE.Material, cone: boolean) => {
      const o = new THREE.Mesh(cone ? new THREE.ConeGeometry(r, h, 4).rotateX(Math.PI) : new THREE.BoxGeometry(r, h, r), m);
      o.position.y = y;
      this.seta.add(o);
    };
    bota(0.2, 0.26, 0.13, mat, true);
    bota(0.13, 0.2, 0.35, mat, false);
    bota(0.24, 0.33, 0.135, borda, true);
    bota(0.165, 0.235, 0.355, borda, false);
    this.anel = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.55, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: COR, transparent: true, opacity: 0.85, depthWrite: false }));
    this.trilha = new THREE.InstancedMesh(chevron(), new THREE.MeshBasicMaterial({ color: COR, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }), MAX);
    this.trilha.frustumCulled = false;
    this.grupo.add(this.seta, this.anel, this.trilha);
    this.grupo.name = 'seta do trabalho';
    this.grupo.visible = false;
  }

  /** `alvo`: no chão, embaixo do que interessa. `alto`: altura da seta. `pontos`: o caminho até lá, para a trilha. */
  aponta(alvo: THREE.Vector3 | null, alto = 2.1, pontos: THREE.Vector3[] = []): void {
    this.alvo = alvo;
    this.pontos = pontos;
    this.grupo.visible = !!alvo;
    if (!alvo) {
      this.beirada.mostra(null);
      return;
    }
    this.anel.position.set(alvo.x, alvo.y + 0.025, alvo.z);
    this.seta.position.set(alvo.x, alvo.y + alto, alvo.z);
    this.seta.userData.y = alvo.y + alto;
  }

  /** `perto`: a que distância ela tem o tamanho normal; mais longe que isso, cresce para não sumir. */
  update(dt: number, camera: THREE.Camera, perto = 0): void {
    const { alvo } = this;
    if (!alvo) return;
    this.seta.scale.setScalar(perto ? Math.max(1, camera.position.distanceTo(alvo) / perto) : 1);
    this.t += dt;
    this.seta.position.y = this.seta.userData.y + Math.abs(Math.sin(this.t * 3.4)) * 0.22;
    this.seta.rotation.y = this.t * 1.6;
    this.anel.scale.setScalar(1 + Math.sin(this.t * 5) * 0.08);
    // a trilha anda na direção do alvo
    let n = 0;
    let resto = (this.t * 0.9) % PASSO;
    for (let i = 0; i + 1 < this.pontos.length; i++) {
      const [a, b] = [this.pontos[i], this.pontos[i + 1]];
      const d = Math.hypot(b.x - a.x, b.z - a.z);
      const ang = Math.atan2(b.x - a.x, b.z - a.z);
      for (; resto < d && n < MAX; resto += PASSO) {
        if (i === 0 && resto < 0.7) continue;
        const f = resto / d;
        this.trilha.setMatrixAt(n++, M.makeRotationY(ang).setPosition(a.x + (b.x - a.x) * f, a.y + 0.03, a.z + (b.z - a.z) * f));
      }
      resto -= d;
    }
    this.trilha.count = n;
    this.trilha.instanceMatrix.needsUpdate = true;
    camera.updateMatrixWorld();
    V.copy(this.seta.position).applyMatrix4(M.copy(camera.matrixWorld).invert());
    const atras = V.z > -0.1;
    const [x, y] = [V.x, V.y];
    V.applyMatrix4(camera.projectionMatrix);
    const fora = atras || Math.abs(V.x) > 0.94 || V.y < -0.95 || V.y > 1.25;
    this.beirada.mostra(fora ? (atras ? { x: x || 0.01, y: Math.min(y, 0) * 0.3 } : { x: V.x, y: V.y }) : null);
  }

  some(): void {
    this.aponta(null);
    this.grupo.removeFromParent();
  }
}
