import * as THREE from 'three';
import { CharacterModel } from '../../player/CharacterModel';
import { freguesLook } from '../../world/comercio/gente';
import { sorteia } from '../../world/comercio/util';
import { caminho, type Pt } from './Caminhos';
import { FILA, FRUTAS, PRODUTOS, frente, lugarNaFila } from './dados';
import type { Loja } from './Loja';

export type Cara = 'bem' | 'serio' | 'bravo' | 'duvida';
const CARAS: Cara[] = ['bem', 'serio', 'bravo', 'duvida'];
const materiais = new Map<Cara, THREE.SpriteMaterial>();

/** Balãozinho em cima da cabeça. */
export function balao(cara: Cara): THREE.SpriteMaterial {
  if (!materiais.size) {
    for (const c of CARAS) {
      const tela = document.createElement('canvas');
      tela.width = tela.height = 64;
      const g = tela.getContext('2d')!;
      g.fillStyle = { bem: '#7fd67a', serio: '#ffc35c', bravo: '#ff6a55', duvida: '#5ab4f2' }[c];
      g.strokeStyle = '#1d1f22';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(32, 32, 28, 0, 7);
      g.fill();
      g.stroke();
      if (c === 'duvida') {
        g.fillStyle = '#1d1f22';
        g.font = '900 44px Arial';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('?', 32, 35);
      } else {
        g.fillStyle = '#1d1f22';
        for (const x of [22, 42]) g.fillRect(x - 3, 21, 6, 9);
        g.beginPath();
        if (c === 'bem') g.arc(32, 34, 13, 0.3, Math.PI - 0.3);
        else if (c === 'serio') {
          g.moveTo(21, 44);
          g.lineTo(43, 44);
        } else g.arc(32, 53, 12, Math.PI + 0.35, -0.35);
        g.stroke();
      }
      const t = new THREE.CanvasTexture(tela);
      t.colorSpace = THREE.SRGBColorSpace;
      materiais.set(c, new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
    }
  }
  return materiais.get(cara)!;
}

export interface Compra {
  tipo: 'produto' | 'fruta';
  i: number;
}

type Estado = 'anda' | 'escolhe' | 'pergunta' | 'fila' | 'caixa' | 'sai';

export const NOMES: [string, 'senhora' | 'senhor' | 'moça' | 'rapaz'][] = [
  ['Dona Zuleide', 'senhora'], ['Seu Raimundo', 'senhor'], ['Aline', 'moça'], ['Wellington', 'rapaz'], ['Dona Creuza', 'senhora'], ['Seu Valdir', 'senhor'], ['Jéssica', 'moça'],
  ['Cleiton', 'rapaz'], ['Dona Iracema', 'senhora'], ['Seu Nonato', 'senhor'], ['Priscila', 'moça'], ['Maicon', 'rapaz'], ['Dona Toinha', 'senhora'], ['Seu Expedito', 'senhor'], ['Rafaela', 'moça'], ['Diego', 'rapaz'],
];

/** Um freguês do turno: entra, pega das prateleiras, entra na fila, paga e vai embora. */
export class Fregues {
  x = 0;
  z = -0.35;
  yaw = Math.PI;
  estado: Estado = 'anda';
  nome = '';
  lista: { i: number; n: number }[] = [];
  compras: Compra[] = [];
  /** De 0 a 5; o que dá errado vai tirando. */
  humor = 5;
  /** O que falta de paciência na fila (0 a 1). */
  paciencia = 1;
  caixa = 1;
  /** Já foi atendido, perdido ou nem comprou nada. */
  fim: '' | 'atendido' | 'desistiu' | 'vazio' = '';
  vivo = false;
  /** Quer saber onde fica um produto. */
  duvida = -1;
  private rota: Pt[] = [];
  private t = Math.random() * 9;
  espera = 0;
  private depois: 'escolhe' | 'fila' | 'fora' = 'escolhe';
  private vel = 1.15;
  private olha = 0;
  private preso = 0;
  readonly modelo: CharacterModel;
  readonly icone: THREE.Sprite;
  readonly cesta: THREE.Mesh;
  private iconeT = 0;

  constructor(private loja: Loja) {
    this.modelo = new CharacterModel(this.look());
    this.icone = new THREE.Sprite(balao('bem'));
    this.icone.scale.setScalar(0.3);
    this.icone.position.y = 2.02;
    this.icone.renderOrder = 5;
    this.cesta = new THREE.Mesh(loja.cesta.geometry, loja.cesta.material);
    this.modelo.group.add(this.icone, this.cesta);
    this.modelo.group.visible = false;
    loja.p.raiz.add(this.modelo.group);
  }

  private look() {
    const [nome, jeito] = sorteia(NOMES);
    this.nome = nome;
    return freguesLook({ nome, jeito });
  }

  /** Entra na loja com uma lista. */
  nasce(lista: { i: number; n: number }[], frutas: number, caixa: number, pressa: number): void {
    if (this.vivo) return;
    this.modelo.vira(this.look());
    this.x = (Math.random() - 0.5) * 0.5;
    this.z = -0.35;
    this.yaw = Math.PI;
    this.lista = lista;
    this.compras = Array.from({ length: frutas }, () => ({ tipo: 'fruta' as const, i: Math.floor(Math.random() * FRUTAS.length) }));
    this.humor = 5;
    this.paciencia = 1;
    this.caixa = caixa;
    this.fim = '';
    this.duvida = -1;
    this.vivo = true;
    this.vel = 1.05 + Math.random() * 0.25 + pressa * 0.1;
    this.iconeT = 0;
    this.modelo.group.visible = true;
    this.proximo();
  }

  some(): void {
    this.vivo = false;
    this.modelo.group.visible = false;
  }

  vai(x: number, z: number, depois: 'escolhe' | 'fila' | 'fora', olha = this.yaw): void {
    this.estado = depois === 'fora' ? 'sai' : 'anda';
    this.rota = caminho(this, { x, z });
    this.depois = depois;
    this.olha = olha;
  }

  /** Mostra uma cara em cima da cabeça por uns segundos. */
  mostra(c: Cara, s = 3): void {
    this.icone.material = balao(c);
    this.iconeT = s;
  }
  chateia(quanto: number): void {
    this.humor = Math.max(0, this.humor - quanto);
    this.mostra(this.humor > 3.4 ? 'serio' : 'bravo');
  }

  /** O próximo produto da lista, ou a fila. */
  proximo(): void {
    const q = this.lista[0];
    if (q) {
      const f = frente(q.i, 0.72 + Math.random() * 0.25);
      this.vai(f.x, f.z + (Math.random() - 0.5) * 1.3, 'escolhe', f.olha);
    } else if (this.compras.length) this.estado = 'fila';
    else this.embora('vazio');
  }

  embora(como: Fregues['fim']): void {
    this.fim = como;
    this.vai(0, -0.3, 'fora');
  }

  /** Está na frente do caixa, parado? */
  get pronto(): boolean {
    return this.estado === 'fila' && !this.rota.length;
  }
  /** Ainda está indo para a fila (a paciência só conta depois que ele chega). */
  get chegando(): boolean {
    return this.estado === 'fila' && this.rota.length > 0 && this.paciencia === 1;
  }
  /** Vai para o lugar dele na fila. */
  naFila(i: number): void {
    const l = lugarNaFila(this.caixa, i);
    const fim = this.rota[this.rota.length - 1] ?? this;
    if (Math.hypot(fim.x - l.x, fim.z - l.z) < 0.12) return;
    this.rota = caminho(this, l);
    this.olha = i === 0 ? -Math.PI / 2 : i === FILA.length - 1 ? -Math.PI / 2 : 0;
  }

  get pos(): THREE.Vector3 {
    return this.loja.p.em(this.x, 0, this.z);
  }

  /** `outros`: para não andarem um dentro do outro. `fala`: o que ele diz ao não achar um produto. */
  update(dt: number, outros: Fregues[], jogador: Pt, fala: (f: Fregues, texto: string) => void): void {
    if (!this.vivo) return;
    const { modelo: m, loja } = this;
    const e = loja.p.e;
    this.t += dt;
    let andou = 0;
    if (this.rota.length) {
      const a = this.rota[0];
      const dx = a.x - this.x;
      const dz = a.z - this.z;
      const d = Math.hypot(dx, dz);
      // alguém bem na frente: espera um pouco e depois passa de lado
      const barra = (q: Pt) => {
        const px = q.x - this.x;
        const pz = q.z - this.z;
        const l = Math.hypot(px, pz);
        return l < 0.62 && l > 0.01 && (px * dx + pz * dz) / (l * (d || 1)) > 0.6;
      };
      if (this.preso < 1.1 && d > 0.3 && (barra(jogador) || outros.some((q) => q !== this && q.vivo && barra(q)))) this.preso += dt;
      else {
        this.preso = Math.max(0, this.preso - dt * 0.4);
        andou = Math.min(d, this.vel * dt);
        if (d > 1e-4) {
          this.x += (dx / d) * andou;
          this.z += (dz / d) * andou;
          this.gira(Math.atan2(dx, dz), dt * 9);
        }
        if (d - andou < 0.05) this.rota.shift();
        if (!this.rota.length) this.chegou();
      }
    } else {
      if (this.estado !== 'escolhe' || this.espera > 0) this.gira(this.olha, dt * 7);
      if (this.estado === 'escolhe' && (this.espera -= dt) <= 0) this.pega(fala);
    }
    m.group.position.copy(loja.p.em(this.x, 0, this.z));
    m.group.rotation.y = e * this.yaw;
    if (andou > 0) m.pose('anda', dt, () => m.anda(andou, this.vel));
    else m.pose('parado', dt, () => {
      m.idle(this.t);
      if (this.estado === 'escolhe') {
        // estica o braço para a prateleira
        const g = Math.max(0, Math.sin(this.t * 2.6));
        m.armR.rotation.x = -0.5 - g * 0.8;
        m.elbowR.rotation.x = -0.35;
        m.head.rotation.x = 0.05;
      }
    });
    const comCesta = this.estado !== 'caixa' && !this.fim;
    this.cesta.visible = comCesta;
    if (comCesta) {
      m.group.updateMatrixWorld(true);
      this.cesta.position.copy(m.group.worldToLocal(m.palma('direita')));
    }
    if (this.estado === 'fila') this.mostraPaciencia();
    else this.iconeT -= dt;
    this.icone.visible = this.estado === 'pergunta' || this.estado === 'fila' || this.iconeT > 0;
  }

  private mostraPaciencia(): void {
    this.icone.material = balao(this.paciencia > 0.6 ? 'bem' : this.paciencia > 0.28 ? 'serio' : 'bravo');
  }

  private gira(alvo: number, k: number): void {
    this.yaw += (THREE.MathUtils.euclideanModulo(alvo - this.yaw + Math.PI, Math.PI * 2) - Math.PI) * Math.min(1, k);
  }

  private chegou(): void {
    if (this.depois === 'fora' && this.estado === 'sai') return this.some();
    if (this.estado === 'anda' && this.depois === 'escolhe') {
      this.estado = 'escolhe';
      this.espera = 1.3 + Math.random() * 1.2;
    }
  }

  /** Tira da prateleira o que quer; se não tem, reclama. */
  private pega(fala: (f: Fregues, texto: string) => void): void {
    const q = this.lista.shift();
    if (!q) return this.proximo();
    const s = this.loja.secoes[q.i];
    const n = Math.min(q.n, s.tem);
    s.tem -= n;
    for (let k = 0; k < n; k++) this.compras.push({ tipo: 'produto', i: q.i });
    if (n < q.n) {
      this.chateia(n ? 0.5 : 1.3);
      if (!n) fala(this, sorteia([`Acabou ${artigo(q.i)}? Assim não dá!`, `Cadê ${artigo(q.i)} daqui?`, `De novo sem ${PRODUTOS[q.i].nome.toLowerCase()}!`]));
    }
    this.proximo();
  }

  descarta(): void {
    this.modelo.group.removeFromParent();
    this.modelo.descarta();
  }
}

/** "o arroz", "o sabão em pó". */
export const artigo = (i: number): string => `o ${PRODUTOS[i].nome.toLowerCase()}`;
