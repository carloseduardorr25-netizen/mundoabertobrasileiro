import * as THREE from 'three';
import { inteiro, lista, type Dados } from '../core/Salvo';
import type { Interactable } from '../interaction/Interaction';
import type { Moradia } from '../imoveis/dados';
import type { CtxServico } from '../world/servicos/Planta';

export type IdTrofeu = 'pesca' | 'pelada' | 'racha' | 'grau' | 'baile' | 'curso';
export const TROFEU: Record<IdTrofeu, { nome: string; conta: string }> = {
  pesca: { nome: 'Troféu do Campeonato de Pesca', conta: 'O peixe dourado da Lagoa da Messejana.' },
  pelada: { nome: 'Taça do Campeonato de Pelada', conta: 'A taça do campinho. Ainda tem terra dentro.' },
  racha: { nome: 'Coroa do Rei do Racha', conta: 'Um pistão de motor com uma coroa em cima. Cheira a gasolina.' },
  baile: { nome: 'Caixa de Som de Ouro', conta: 'A miniatura do paredão Treme-Terra. Encoste o ouvido: parece que treme.' },
  curso: { nome: 'Distintivo de Formatura', conta: 'Você ganhou no dia em que virou Soldado. Brilha mais que a farda.' },
  grau: { nome: 'Troféu da Noite do Grau', conta: 'A rodinha empinada do Mestre. Nunca cai da prateleira.' },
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
  } else if (id === 'racha') {
    // pistão em pé, a biela e a coroa
    g.add(torno([[0, 0.07], [0.028, 0.07], [0.02, 0.085], [0.014, 0.1], [0.014, 0.155], [0, 0.155]]));
    g.add(torno([[0, 0.15], [0.05, 0.15], [0.05, 0.19], [0.044, 0.193], [0.044, 0.199], [0.05, 0.202], [0.05, 0.208], [0.044, 0.211], [0.044, 0.217], [0.05, 0.22], [0.05, 0.235], [0, 0.235]]));
    g.add(torno([[0.046, 0.24], [0.052, 0.24], [0.052, 0.262], [0.046, 0.262]]));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const p = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.05, 4).translate(Math.cos(a) * 0.049, 0.284, Math.sin(a) * 0.049), OURO);
      g.add(p, new THREE.Mesh(new THREE.IcosahedronGeometry(0.008, 1).translate(Math.cos(a) * 0.049, 0.312, Math.sin(a) * 0.049), OURO));
    }
  } else if (id === 'curso') {
    // um escudo com uma estrela, no suporte
    const e = new THREE.Shape().moveTo(0, -0.1).quadraticCurveTo(0.085, -0.04, 0.078, 0.07).quadraticCurveTo(0.04, 0.065, 0, 0.095).quadraticCurveTo(-0.04, 0.065, -0.078, 0.07).quadraticCurveTo(-0.085, -0.04, 0, -0.1);
    g.add(new THREE.Mesh(new THREE.ExtrudeGeometry(e, { depth: 0.014, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 8 }).translate(0, 0.19, -0.01), OURO));
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const [a, r] = [(i / 10) * Math.PI * 2 + Math.PI / 2, i % 2 ? 0.02 : 0.046];
      i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.add(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: false }).translate(0, 0.19, 0.01), PRETO));
  } else if (id === 'baile') {
    // três caixas empilhadas, com os alto-falantes, e uma estrela em cima
    for (let i = 0; i < 3; i++) {
      const [l, y] = [0.105 - i * 0.018, 0.07 + i * 0.066];
      g.add(new THREE.Mesh(new THREE.BoxGeometry(l, 0.062, 0.07).translate(0, y + 0.031, 0), i % 2 ? OURO : PRETO));
      for (const x of i < 2 ? [-l / 4, l / 4] : [0]) {
        const r = i < 2 ? 0.021 : 0.024;
        g.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.004, 6, 16).translate(x, y + 0.031, 0.036), i % 2 ? PRETO : OURO), new THREE.Mesh(new THREE.SphereGeometry(r * 0.45, 8, 6).scale(1, 1, 0.5).translate(x, y + 0.031, 0.036), i % 2 ? PRETO : OURO));
      }
    }
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const [a, r] = [(i / 10) * Math.PI * 2 + Math.PI / 2, i % 2 ? 0.013 : 0.031];
      i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.add(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: false }).translate(0, 0.295, -0.005), OURO));
  } else if (id === 'grau') {
    // a bicicletinha empinada
    g.add(torno([[0, 0.07], [0.04, 0.07], [0.016, 0.085], [0, 0.09]]));
    const b = new THREE.Group();
    const roda = (x: number, y: number) => {
      b.add(new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.006, 6, 20).translate(x, y, 0), OURO));
      for (let i = 0; i < 3; i++) b.add(new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0018, 0.09, 4).rotateZ((i * Math.PI) / 3).translate(x, y, 0), OURO));
    };
    const cano = (x: number, y: number, X: number, Y: number) => b.add(new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, Math.hypot(X - x, Y - y), 6).rotateZ(Math.atan2(x - X, Y - y)).translate((x + X) / 2, (y + Y) / 2, 0), OURO));
    roda(0, 0);
    roda(0.13, 0);
    for (const l of [[0, 0, 0.045, 0.075], [0.045, 0.075, 0.1, 0.075], [0.1, 0.075, 0.13, 0], [0.055, 0, 0.1, 0.075], [0, 0, 0.055, 0], [0.055, 0, 0.04, 0.09], [0.1, 0.075, 0.095, 0.105]] as [number, number, number, number][]) cano(...l);
    b.add(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.008, 0.02).translate(0.035, 0.093, 0), OURO), new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, 0.06).translate(0.095, 0.107, 0), OURO));
    b.position.set(-0.03, 0.135, 0);
    b.rotation.z = 0.85;
    g.add(b);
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
    const n = this.ganhos.size;
    const passo = n > 2 ? 0.205 : 0.3;
    const larga = Math.max(0.62, n * 0.205 + 0.04);
    g.add(new THREE.Mesh(new THREE.BoxGeometry(larga, 0.03, 0.18).translate(0, -0.015, 0.09), TABUA));
    for (const l of [0.09 - larga / 2, larga / 2 - 0.09]) g.add(new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.12, 0.13).translate(l, -0.09, 0.065), TABUA));
    [...this.ganhos.keys()].forEach((id, i) => {
      const t = trofeu(id);
      t.position.set((i - (n - 1) / 2) * passo, 0, 0.09);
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
