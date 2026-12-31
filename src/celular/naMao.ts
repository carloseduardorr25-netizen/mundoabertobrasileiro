import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Mao } from '../comer/Mao';
import type { CharacterModel } from '../player/CharacterModel';

const V = THREE.Vector3;
/** O aparelho: 11 cm de altura, de pé, com o visor para +z e a origem no meio de onde a mão segura. */
export function aparelhinho(): THREE.Mesh {
  const l: THREE.BufferGeometry[] = [];
  const poe = (w: number, h: number, d: number, x: number, y: number, z: number, cor: string) => {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    g.deleteAttribute('uv');
    const p = g.attributes.position;
    // as beiradas do corpo entram um pouco: não é um tijolo
    if (h > 0.08) for (let i = 0; i < p.count; i++) if (p.getZ(i) < 0) (p.setX(i, p.getX(i) * 0.8), p.setY(i, p.getY(i) * 0.95));
    g.translate(x, y, z);
    const c = new THREE.Color(cor);
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, () => [c.r, c.g, c.b]).flat(), 3));
    g.computeVertexNormals();
    l.push(g);
  };
  poe(0.046, 0.108, 0.019, 0, 0.012, 0, '#33495f');
  poe(0.007, 0.034, 0.007, 0.016, 0.078, -0.003, '#161b20');
  poe(0.036, 0.034, 0.002, 0, 0.036, 0.0095, '#0d1319');
  poe(0.031, 0.027, 0.002, 0, 0.036, 0.0104, '#a9c54c');
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) poe(0.0085, 0.0055, 0.002, (j - 1) * 0.0118, 0.01 - i * 0.0088, 0.0101, i ? '#dfe7ee' : ['#3fa04c', '#9fb0bf', '#c8463a'][j]);
  const m = new THREE.Mesh(mergeGeometries(l), new THREE.MeshLambertMaterial({ vertexColors: true }));
  m.name = 'celular';
  return m;
}

/** O personagem com o celular: olhando a tela ou com ele no ouvido. */
export class CelularNaMao {
  private grupo = new THREE.Group();
  private mao: Mao | null = null;
  private k = 0;
  private fala = 0;
  constructor(private look: () => CharacterModel) {
    this.grupo.add(aparelhinho());
  }
  get visivel(): boolean {
    return !!this.mao;
  }

  /** A cada quadro, depois da pose do corpo. */
  update(dt: number, usa: boolean, falando: boolean): void {
    if (!usa && !this.mao) return;
    const look = this.look();
    if (usa && !this.mao) {
      look.group.add(this.grupo);
      this.mao = new Mao(look, { sobe: this.grupo, modo: 'copo' }, new THREE.Quaternion());
      this.k = this.fala = 0;
    }
    this.k = THREE.MathUtils.clamp(this.k + (usa ? dt : -dt) / 0.3, 0, 1);
    this.fala = THREE.MathUtils.clamp(this.fala + (falando ? dt : -dt) / 0.35, 0, 1);
    const s = THREE.MathUtils.smoothstep(this.k, 0, 1);
    const f = THREE.MathUtils.smoothstep(this.fala, 0, 1);
    // (com o jogo parado a pose do corpo não é refeita: o giro da cabeça tem que ser o final, não somado)
    look.head.rotation.set(0.42 * s * (1 - f), 0, 0.12 * s * f);
    look.group.updateWorldMatrix(true, true);
    const ouvido = look.group.worldToLocal(look.head.localToWorld(new V(-0.103, 0.075, 0.022)));
    const peito = new V(-0.05, 1.24, 0.27);
    this.grupo.position.lerpVectors(peito, ouvido, f);
    // (na frente do peito o visor olha para o rosto; no ouvido, para a orelha)
    const olha = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.75, Math.PI, 0, 'YXZ'));
    const ouve = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.38, Math.PI / 2, 0, 'YXZ'));
    this.grupo.quaternion.slerpQuaternions(olha, ouve, f);
    this.mao!.tick(s);
    if (!usa && this.k <= 0) this.larga();
  }
  larga(): void {
    this.mao?.larga();
    this.mao = null;
    this.grupo.removeFromParent();
  }
}
