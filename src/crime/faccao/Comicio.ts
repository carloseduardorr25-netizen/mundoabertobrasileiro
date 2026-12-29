import * as THREE from 'three';
import type { Crime } from '../Crime';
import { Kit } from '../../world/Kit';
import { COL, cor } from '../../world/city/malha';
import { signTexture } from '../../world/textures';

/** Onde fica o palanque na Praça da Matriz (de frente para o Hotel Central) e a altura do tablado. */
export const PALANQUE = { x: 638, z: -54, w: 5.4, d: 4.4, h: 0.55 };

/** O palanque do Doutor Haroldo: só existe na missão. */
export class Comicio {
  private raiz = new THREE.Group();
  private corpos: { remove: () => void }[] = [];

  constructor(private c: Crime) {
    const { physics } = c.ctx.b;
    const sao = this.corpos;
    // (guarda o que é sólido, para tirar no fim)
    const guarda = { addStaticBox: (...a: Parameters<typeof physics.addStaticBox>) => {
      const q = physics.addStaticBox(...a);
      sao.push({ remove: () => physics.world.removeCollider(q, false) });
      return q;
    } } as typeof physics;
    const k = new Kit(guarda);
    const { x, z, w, d, h } = PALANQUE;
    const y = c.m.city.data.pisoEm(x, z);
    const T = y + h;
    const azul = cor('#1f4f8f');
    const branco = COL.branco;
    const preto = cor('#1b1c1e');
    k.caixa('tabua', [d, h + 0.3, w], [x, y - 0.3, z], cor('#9a6b3f'), { topo: ['tabua', cor('#a9784a')] });
    k.caixa('liso', [0.04, h * 0.8, w], [x - d / 2 - 0.03, y + 0.06, z], azul, { colide: false });
    // o painel do fundo, com a estrutura
    const f = x + d / 2 - 0.15;
    for (const s of [-1, 1]) k.haste('liso', [f, y, z + s * (w / 2 - 0.1)], [f, T + 3.1, z + s * (w / 2 - 0.1)], 0.05, cor('#c3c8cb'));
    k.caixa('liso', [0.06, 2.3, w - 0.3], [f, T + 0.7, z], azul);
    // púlpito e microfone, caixas de som e as bandeirinhas
    k.caixa('tabua', [0.45, 1.02, 0.7], [x - 1.75, T, z + 1.2], cor('#7a4a26'));
    k.haste('liso', [x - 1.7, T + 1.02, z + 1.2], [x - 1.5, T + 1.38, z + 1.2], 0.015, preto);
    for (const s of [-1, 1]) {
      k.caixa('liso', [0.6, 1.5, 0.7], [x - d / 2 - 0.5, y, z + s * (w / 2 + 0.6)], preto);
      for (const a of [0.45, 1.05]) k.caixa('liso', [0.03, 0.42, 0.42], [x - d / 2 - 0.81, y + a - 0.21, z + s * (w / 2 + 0.6)], cor('#4a4d51'), { colide: false });
    }
    k.haste('liso', [f, T + 3.1, z - w / 2], [f, T + 3.1, z + w / 2], 0.03, cor('#c3c8cb'));
    for (let i = 0; i < 12; i++) k.caixa('liso', [0.02, 0.26, 0.24], [f - 0.02, T + 2.82 - (i % 2) * 0.04, z - w / 2 + 0.3 + i * 0.44], [branco, azul, cor('#e9b820')][i % 3], { colide: false });
    const m = new THREE.Mesh(k.pb.geometry()!, c.m.city.nearMat);
    m.castShadow = m.receiveShadow = true;
    const faixa = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.5, 1.28), new THREE.MeshLambertMaterial({ map: signTexture('DR. HAROLDO', '#f4f1e8', '#1f4f8f', 'O CENTRO EM BOAS MÃOS') }));
    faixa.position.set(f - 0.1, T + 1.95, z);
    faixa.rotation.y = -Math.PI / 2;
    this.raiz.add(m, faixa);
    c.ctx.b.scene.add(this.raiz);
  }

  fim(): void {
    this.raiz.removeFromParent();
    this.raiz.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      if (o.material !== this.c.m.city.nearMat) (o.material as THREE.Material).dispose();
    });
    for (const q of this.corpos) q.remove();
    this.corpos = [];
  }
}
