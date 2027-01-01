import * as THREE from 'three';
import { inteiro, lista, type Dados } from '../core/Salvo';
import type { Interactable } from '../interaction/Interaction';
import type { Moradia } from '../imoveis/dados';
import type { CtxServico } from '../world/servicos/Planta';

export type IdTrofeu = 'pesca' | 'pelada';
export const TROFEU: Record<IdTrofeu, { nome: string; conta: string }> = {
  pesca: { nome: 'Troféu do Campeonato de Pesca', conta: 'O peixe dourado da Lagoa da Messejana.' },
  pelada: { nome: 'Taça do Campeonato de Pelada', conta: 'A taça do campinho. Ainda tem terra dentro.' },
};
/** Onde vai a prateleira em cada casa: meio, encostada na parede, e para onde olha. */
const PRATELEIRA: Record<Moradia, [number, number, number, number]> = {
  socorro: [-8.05, 1.62, 13.165, 0], quitinete: [2.3, 4.5, -6.19, 0], morro: [2.89, 1.55, -3.55, -Math.PI / 2],
  quintal: [3.09, 1.55, -2.95, -Math.PI / 2], praia: [-5.39, 1.55, -4.7, Math.PI / 2], luxo: [-4.99, 1.6, -2.0, Math.PI / 2],
};
const OURO = new THREE.MeshStandardMaterial({ color: '#e0ab2c', metalness: 0.75, roughness: 0.28, emissive: '#5a3a06', emissiveIntensity: 0.35 });
const PRETO = new THREE.MeshStandardMaterial({ color: '#1e1a18', roughness: 0.45 });
const TABUA = new THREE.MeshLambertMaterial({ color: '#7a4f2c' });

function base(alto: number): THREE.Group {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.13, alto, 0.11).translate(0, alto / 2, 0), PRETO), new THREE.Mesh(new THREE.BoxGeometry(0.08, alto * 0.5, 0.005).translate(0, alto / 2, 0.058), OURO));
  return g;
}
/** O desenho de cada um, com uns 30 cm. */
export function trofeu(id: IdTrofeu): THREE.Group {
  const g = base(0.07);
  const torno = (p: [number, number][]) => new THREE.Mesh(new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), 18), OURO);
  if (id === 'pesca') {
    g.add(torno([[0, 0.07], [0.035, 0.07], [0.012, 0.1], [0.01, 0.17], [0, 0.17]]));
    // peixe saltando
    const s = new THREE.Shape().moveTo(0.1, 0.02).quadraticCurveTo(0.03, 0.075, -0.06, 0.015).lineTo(-0.115, 0.055).lineTo(-0.1, 0).lineTo(-0.115, -0.05).lineTo(-0.06, -0.012).quadraticCurveTo(0.03, -0.05, 0.1, 0.02);
    const p = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.016, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 8 }).translate(0, 0, -0.008), OURO);
    p.position.y = 0.23;
    p.rotation.z = 0.75;
    g.add(p);
  } else {
    g.add(torno([[0, 0.07], [0.045, 0.07], [0.014, 0.1], [0.014, 0.14], [0.05, 0.17], [0.072, 0.24], [0.078, 0.3], [0.07, 0.3], [0.062, 0.24], [0.03, 0.19], [0, 0.18]]));
    for (const l of [1, -1]) g.add(new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.007, 6, 12, Math.PI).rotateZ(-l * Math.PI / 2).translate(l * 0.07, 0.235, 0), OURO));
  }
  return g;
}

/** Os troféus ganhos e a prateleira deles na casa onde o jogador mora. */
export class Trofeus {
  readonly ganhos = new Map<IdTrofeu, number>();
  private raiz = new THREE.Group();
  private chave = '';
  private item: Interactable;

  constructor(private c: () => CtxServico) {
    const ctx = c();
    this.raiz.userData.dentro = this.raiz.userData.sempre = true;
    this.raiz.name = 'troféus';
    ctx.b.scene.add(this.raiz);
    this.item = ctx.ix.add({ name: 'Prateleira de troféus', pos: new THREE.Vector3(0, -1e4, 0), radius: 1.5, passagem: 0.1, actions: () => (this.ganhos.size ? [{ label: 'Olhar os troféus', run: () => this.olha() }] : []) });
  }
  ganha(id: IdTrofeu): void {
    this.ganhos.set(id, (this.ganhos.get(id) ?? 0) + 1);
  }
  private olha(): void {
    const l = [...this.ganhos].map(([id, n]) => `${TROFEU[id].nome}${n > 1 ? ` (${n} vezes campeão)` : ''}: ${TROFEU[id].conta}`);
    this.c().hud.toast(l.join(' '), 7);
    this.c().needs?.add('diversao', 2);
  }
  update(): void {
    const { pets } = this.c();
    const onde = this.ganhos.size ? pets?.emCasa() : null;
    const chave = onde ? `${pets!.moradia} ${onde.x.toFixed(1)} ${onde.z.toFixed(1)} ${[...this.ganhos.keys()]}` : '';
    if (chave === this.chave) return;
    this.chave = chave;
    for (const o of [...this.raiz.children]) {
      o.removeFromParent();
      o.traverse((q) => (q as THREE.Mesh).geometry?.dispose());
    }
    this.item.pos.y = -1e4;
    if (!onde) return;
    const [x, y, z, ry] = PRATELEIRA[pets!.moradia];
    const g = new THREE.Group();
    g.position.set(x, y, z).add(onde);
    g.rotation.y = ry;
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.03, 0.18).translate(0, -0.015, 0.09), TABUA));
    for (const l of [-0.22, 0.22]) g.add(new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.12, 0.13).translate(l, -0.09, 0.065), TABUA));
    [...this.ganhos.keys()].forEach((id, i) => {
      const t = trofeu(id);
      t.position.set(this.ganhos.size > 1 ? i * 0.3 - 0.15 : 0, 0, 0.09);
      g.add(t);
    });
    this.raiz.add(g);
    this.item.pos.copy(g.position).add(new THREE.Vector3(Math.sin(ry) * 0.2, 0, Math.cos(ry) * 0.2));
  }

  guarda(): Dados {
    return { ganhos: [...this.ganhos] };
  }
  volta(d: Dados): void {
    this.ganhos.clear();
    for (const q of lista(d.ganhos)) {
      const [id, n] = lista(q);
      if (typeof id === 'string' && id in TROFEU) this.ganhos.set(id as IdTrofeu, inteiro(n, 1, 1, 999));
    }
    this.chave = '-';
  }
}
