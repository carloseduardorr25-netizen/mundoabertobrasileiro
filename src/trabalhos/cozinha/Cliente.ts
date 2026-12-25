import * as THREE from 'three';
import { CharacterModel, SENTADO } from '../../player/CharacterModel';
import { freguesLook } from '../../world/comercio/gente';
import { sorteia } from '../../world/comercio/util';
import { NOMES, balao, type Cara } from '../mercado/Fregueses';
import type { Lugar } from './Lugar';
import type { Pt } from './Rede';
import { pintaPrato, tela } from './desenhos';

const bolhas = new Map<string, THREE.SpriteMaterial>();
/** Balão em cima da cabeça: o prato que quer, a mão levantada ou a conta. */
export function bolha(oque: string): THREE.SpriteMaterial {
  let m = bolhas.get(oque);
  if (m) return m;
  const c = tela(96, (g) => {
    g.fillStyle = oque === '!' ? '#ffc72e' : oque === '$' ? '#8fdc8a' : '#fffdf5';
    g.strokeStyle = '#1d1f22';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(50, 46, 40, 0.62 * Math.PI, 0.38 * Math.PI);
    g.lineTo(50, 98);
    g.closePath();
    g.fill();
    g.stroke();
    if (oque === '!' || oque === '$') {
      g.fillStyle = '#1d1f22';
      g.font = '900 56px Arial';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(oque, 50, 49);
    } else {
      g.translate(20, 15);
      g.scale(0.6, 0.6);
      pintaPrato(g, oque);
    }
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  bolhas.set(oque, (m = new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })));
  return m;
}

export interface Assento extends Pt {
  /** Para onde olha, altura do assento (0: em pé). */
  ry: number;
  h: number;
}

let ultima = 0;

/** Uma pessoa que entra, vai para o lugar dela, espera, come e vai embora. */
export class Cliente {
  x = 0;
  z = 0;
  yaw = Math.PI;
  nome = '';
  jovem = false;
  vivo = false;
  sentado = false;
  /** Está no lugar dela. */
  chegou = false;
  come = false;
  readonly modelo: CharacterModel;
  readonly icone = new THREE.Sprite();
  private rota: Pt[] = [];
  private assento: Assento | null = null;
  private desce = 0;
  private t = Math.random() * 9;
  private iconeT = 0;
  private preso = 0;
  private vel = 1.2;
  private saindo = false;
  private fixo = '';

  constructor(private l: Lugar) {
    ultima = performance.now();
    this.modelo = new CharacterModel(this.look());
    this.icone.renderOrder = 5;
    this.icone.scale.setScalar(0.42);
    this.modelo.group.add(this.icone);
    this.modelo.group.visible = false;
    l.raiz.add(this.modelo.group);
  }
  /** Fazer uma pessoa nova leva alguns milissegundos: uma por vez. */
  static get podeNascer(): boolean {
    return performance.now() - ultima > 60;
  }

  private look() {
    const [nome, jeito] = sorteia(NOMES);
    this.nome = nome;
    this.jovem = jeito === 'moça' || jeito === 'rapaz';
    return freguesLook({ nome, jeito });
  }

  /** `usados`: nomes que já estão no salão. */
  nasce(assento: Assento, usados: Set<string>, atraso: number): void {
    ultima = performance.now();
    let look = this.look();
    for (let k = 0; k < 12 && usados.has(this.nome); k++) look = this.look();
    this.modelo.vira(look);
    const de = this.l.chegada();
    this.x = de[0].x + atraso * 0.4;
    this.z = de[0].z + atraso * 0.5;
    this.vivo = true;
    this.sentado = this.chegou = this.come = this.saindo = false;
    this.desce = 0;
    this.fixo = '';
    this.iconeT = 0;
    this.assento = assento;
    this.vel = 1.15 + Math.random() * 0.25;
    this.rota = [...de.slice(1), ...this.l.rede.caminho(de[de.length - 1], assento)];
    this.modelo.group.visible = true;
  }

  embora(): void {
    this.saindo = true;
    this.chegou = this.come = false;
    this.fixo = '';
    const de = this.l.chegada().reverse();
    this.rota = [...this.l.rede.caminho(this, de[0]), ...de.slice(1)];
  }
  some(): void {
    this.vivo = false;
    this.modelo.group.visible = false;
  }
  /** Balão que fica até trocar (vazio: nenhum). */
  quer(oque: string): void {
    this.fixo = oque;
  }
  mostra(c: Cara, s = 3): void {
    this.icone.material = balao(c);
    this.iconeT = s;
  }
  get pos(): THREE.Vector3 {
    return this.l.em(this.x, 0, this.z);
  }

  update(dt: number, outros: Cliente[], jogador: Pt): void {
    if (!this.vivo) return;
    const { modelo: m, l } = this;
    this.t += dt;
    let andou = 0;
    if (this.saindo && this.sentado) {
      // levanta antes de andar
      this.desce = Math.max(0, this.desce - dt * 2.6);
      if (!this.desce) this.sentado = false;
    } else if (this.rota.length) {
      const a = this.rota[0];
      const dx = a.x - this.x;
      const dz = a.z - this.z;
      const d = Math.hypot(dx, dz);
      const barra = (q: Pt) => {
        const px = q.x - this.x;
        const pz = q.z - this.z;
        const c = Math.hypot(px, pz);
        return c < 0.6 && c > 0.01 && (px * dx + pz * dz) / (c * (d || 1)) > 0.6;
      };
      if (this.preso < 0.9 && d > 0.3 && (barra(jogador) || outros.some((q) => q !== this && q.vivo && !q.sentado && barra(q)))) this.preso += dt;
      else {
        this.preso = Math.max(0, this.preso - dt * 0.4);
        andou = Math.min(d, this.vel * dt);
        if (d > 1e-4) {
          this.x += (dx / d) * andou;
          this.z += (dz / d) * andou;
          this.gira(Math.atan2(dx, dz), dt * 9);
        }
        if (d - andou < 0.05) this.rota.shift();
        if (!this.rota.length) {
          if (this.saindo) return this.some();
          this.sentado = this.assento!.h > 0;
          this.chegou = !this.sentado;
        }
      }
    } else if (this.assento) {
      this.gira(this.assento.ry, dt * 8);
      if (this.sentado && this.desce < 1 && (this.desce = Math.min(1, this.desce + dt * 2.4)) === 1) this.chegou = true;
    }
    const h = this.sentado ? (this.assento!.h - SENTADO) * this.desce : 0;
    m.group.position.copy(l.em(this.x, h, this.z));
    m.group.rotation.y = l.e * this.yaw;
    if (andou > 0) m.pose('anda', dt, () => m.anda(andou, this.vel));
    else if (this.sentado) m.pose(this.come ? 'come' : 'senta', dt, () => {
      m.senta();
      const t = this.t;
      if (this.come) {
        const g = Math.max(0, Math.sin(t * 2.1)) ** 3;
        m.armR.rotation.x = -0.5 - g * 0.45;
        m.elbowR.rotation.x = -0.95 - g * 1.15;
        m.armL.rotation.x = -0.5;
        m.elbowL.rotation.x = -0.95;
        m.head.rotation.x = 0.22 - g * 0.12;
      } else if (this.fixo === '!' || this.fixo === '$') {
        // chama com o braço levantado
        m.armR.rotation.x = -2.5;
        m.elbowR.rotation.x = -0.35 + Math.sin(t * 6) * 0.25;
        m.head.rotation.y = Math.sin(t * 1.1) * 0.4;
      } else m.head.rotation.y = Math.sin(t * 0.5) * 0.35;
    });
    else m.pose('parado', dt, () => m.idle(this.t));
    this.iconeT -= dt;
    const y = this.sentado ? 1.95 : 2.08;
    if (this.iconeT <= 0 && this.fixo) this.icone.material = bolha(this.fixo);
    this.icone.visible = this.iconeT > 0 || !!this.fixo;
    this.icone.position.y = y + (this.fixo === '!' || this.fixo === '$' ? Math.abs(Math.sin(this.t * 4)) * 0.09 : 0);
    this.icone.scale.setScalar(this.iconeT > 0 ? 0.32 : 0.46);
  }

  private gira(alvo: number, k: number): void {
    this.yaw += (THREE.MathUtils.euclideanModulo(alvo - this.yaw + Math.PI, Math.PI * 2) - Math.PI) * Math.min(1, k);
  }

  descarta(): void {
    this.modelo.group.removeFromParent();
    this.modelo.descarta();
  }
}
