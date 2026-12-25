import * as THREE from 'three';
import type { Outfit } from '../../player/CharacterModel';
import type { Planta } from '../../world/servicos/Planta';
import type { TelaDoEsporte } from '../../ui/Esporte';
import type { Figura } from '../Turma';
import { Atleta } from './Atleta';

export type SomDoJogo = 'bump' | 'bip' | 'estrela' | 'erro' | 'click';
export interface Colega {
  f: Figura;
  nome: string;
}
export interface Cenario {
  p: Planta;
  tela: TelaDoEsporte;
  /** Quem joga junto, na ordem: a parceira do time primeiro. */
  colegas: Colega[];
  /** Nível do jogador neste esporte (1 a 5). */
  nivel: number;
  roupa: (f: Figura | null, lado: 0 | 1) => Outfit | null;
  /** Analógico ou teclas: x direita, y para cima na tela (-1 a 1). */
  move: () => { x: number; y: number };
  som: (s: SomDoJogo) => void;
}
export interface Resultado {
  /** 0 a 3. */
  estrelas: number;
  venceu: boolean;
  linhas: [string, string][];
}
export interface Olho {
  pos: [number, number, number];
  alvo: [number, number, number];
  lente: number;
}
export const sorte = (a: number, b: number) => a + Math.random() * (b - a);
export const limita = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Uma partida ou treino em andamento. `u` cresce para a direita da tela e `w` vem para a câmera. */
export abstract class Jogo {
  /** Meio do lugar, nas medidas da planta. */
  abstract readonly meio: [number, number];
  readonly gente: Atleta[] = [];
  eu!: Atleta;
  fim: Resultado | null = null;
  protected coisas: THREE.Object3D[] = [];
  private olhoDeAgora: Olho | null = null;
  tempo = 0;
  /** Celular em pé: a tela mostra menos dos lados. */
  protected emPe = false;

  constructor(readonly c: Cenario) {}

  abstract monta(): void;
  protected abstract passo(dt: number): void;
  protected abstract olho(): Olho;
  /** Como está o jogo agora (acabou, ou o jogador parou). */
  abstract conta(): Resultado;

  protected entra(f: Figura | null, nome: string, lado: 0 | 1): Atleta {
    const a = new Atleta(f, nome, lado, this.c.roupa(f, lado));
    this.gente.push(a);
    if (!f) this.eu = a;
    return a;
  }
  protected colega(i: number, lado: 0 | 1): Atleta {
    const q = this.c.colegas[i % this.c.colegas.length];
    return this.entra(q.f, q.nome, lado);
  }
  /** Uma coisa do jogo (bola, rede, marca no chão), nas medidas do lugar. */
  protected coisa<T extends THREE.Object3D>(o: T): T {
    this.c.p.raiz.add(o);
    this.coisas.push(o);
    return o;
  }
  protected leva(o: THREE.Object3D, u: number, y: number, w: number): void {
    o.position.copy(this.c.p.em(this.meio[0] + u, y, this.meio[1] + w));
  }
  protected bola(raio: number, cor: string, gomo: string): THREE.Mesh {
    const g = new THREE.IcosahedronGeometry(raio, 2).toNonIndexed();
    const n = g.attributes.position.count;
    const a = new Float32Array(n * 3);
    const [c, d] = [new THREE.Color(cor), new THREE.Color(gomo)];
    for (let i = 0; i < n; i++) (Math.floor(i / 3) % 7 < 2 ? d : c).toArray(a, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    const b = this.coisa(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })));
    const s = new THREE.Mesh(new THREE.CircleGeometry(raio * 1.1, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.3, depthWrite: false }));
    b.userData.sombra = this.coisa(s);
    return b;
  }
  protected poeBola(b: THREE.Mesh, u: number, y: number, w: number, anda = 0): void {
    this.leva(b, u, y, w);
    b.rotation.x += anda;
    b.rotation.z -= anda * 0.6;
    const s = b.userData.sombra as THREE.Mesh;
    this.leva(s, u, 0.02, w);
    s.scale.setScalar(1 + y * 0.12);
  }
  /** Anel no chão (embaixo de quem o jogador controla, ou onde a bola vai cair). */
  protected anel(raio: number, cor: string): THREE.Mesh {
    return this.coisa(new THREE.Mesh(new THREE.RingGeometry(raio * 0.82, raio, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0.85, depthWrite: false })));
  }

  roda(dt: number): void {
    let falta = Math.min(0.1, dt);
    while (falta > 0 && !this.fim) {
      const k = Math.min(1 / 60, falta);
      falta -= k;
      this.tempo += k;
      this.passo(k);
      for (const a of this.gente) a.passo(k);
      this.c.tela.limpa();
    }
  }
  /** A câmera do jogo, sempre suave. */
  camera(c: THREE.PerspectiveCamera, dt: number): void {
    this.emPe = c.aspect < 1;
    const o = this.olho();
    const q = (this.olhoDeAgora ??= structuredClone(o));
    const k = 1 - Math.exp(-dt * 4);
    for (let i = 0; i < 3; i++) (q.pos[i] += (o.pos[i] - q.pos[i]) * k), (q.alvo[i] += (o.alvo[i] - q.alvo[i]) * k);
    // (em pé, a tela é estreita: abre a lente)
    q.lente = c.aspect < 1 ? Math.min(82, o.lente * 1.55) : o.lente;
    const [mu, mw] = this.meio;
    c.position.copy(this.c.p.em(mu + q.pos[0], q.pos[1], mw + q.pos[2]));
    c.lookAt(this.c.p.em(mu + q.alvo[0], q.alvo[1], mw + q.alvo[2]));
    if (c.fov !== q.lente) (c.fov = q.lente), c.updateProjectionMatrix();
    c.updateMatrixWorld();
  }
  acaba(): void {
    this.fim ??= this.conta();
  }
  descarta(): void {
    for (const o of this.coisas) {
      o.removeFromParent();
      o.traverse((q) => {
        if (!(q instanceof THREE.Mesh || q instanceof THREE.LineSegments)) return;
        q.geometry.dispose();
        (q.material as THREE.Material).dispose();
      });
    }
    this.coisas = [];
  }
}
