import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import falas from '../data/escola.json';
import { CharacterModel, SENTADO, type Outfit } from '../player/CharacterModel';
import { sorteia } from '../world/comercio/util';
import { Rede, type Pt } from '../trabalhos/cozinha/Rede';
import type { Planta } from '../world/servicos/Planta';
import { ALUNOS, FUNCIONARIOS, lookDe, roupaDoEsporte, type Gente } from './elenco';
import { ATIVIDADES, GRADE, MATERIAS, type Agora, type Atividade } from './horario';
import type { Lugar, Mobilia } from './liceu';
import { FRENTE, FUNDO, LARGO, TANQUE, alaEm, type Id } from './planta';

type Faz = 'parado' | 'nariz' | 'conversa' | 'escreve' | 'come' | 'le' | 'ensina' | 'joga' | 'luta' | 'nada' | 'ronda' | 'some';

const SALAS: Id[] = ['sala1', 'sala2', 'sala3', 'sala4', 'lab'];
const RONDA: Pt[] = [[0, -8.5], [-12.2, -8.6], [-12.5, -26], [-12.4, -27.6], [0, -27.4], [12.5, -27.4], [12.4, -9], [5, -8.6]].map(([x, z]) => ({ x, z }));
const PORTA: Pt = { x: 0, z: FRENTE - 0.5 };
const solta = (x: number, z: number, ry: number): Lugar => ({ ala: 'hall', x, z, ry, h: 0, quem: null });

let ultima = 0;

const pinta = (q: THREE.BufferGeometry, cor: string) => {
  const g = q.index ? q.toNonIndexed() : q;
  const c = new THREE.Color(cor);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
};
const cil = (a: number, b: number, h: number, x: number, y: number, z: number, cor: string, n = 12) => pinta(new THREE.CylinderGeometry(a, b, h, n).translate(x, y + h / 2, z), cor);
/** A bandeja da merenda: feijão, arroz, suco e uma fruta. */
export const bandeja = (): THREE.BufferGeometry =>
  mergeGeometries([
    pinta(new THREE.BoxGeometry(0.4, 0.018, 0.29).translate(0, 0.009, 0), '#e0a030'),
    cil(0.11, 0.1, 0.02, -0.06, 0.018, 0, '#f6f4ec', 16),
    cil(0.05, 0.075, 0.03, -0.085, 0.034, 0.015, '#8a4a2a'),
    cil(0.03, 0.045, 0.03, -0.02, 0.034, -0.03, '#f6efdc'),
    cil(0.035, 0.03, 0.1, 0.135, 0.018, -0.07, '#e8b03a'),
    pinta(new THREE.IcosahedronGeometry(0.034, 1).translate(0.135, 0.05, 0.07), '#c0392b'),
  ]);
export const LOUCA = new THREE.MeshLambertMaterial({ vertexColors: true });

/** Óculos de grau, presos na cabeça. */
export function oculos(): THREE.Mesh {
  const aro = (x: number) => new THREE.TorusGeometry(0.0255, 0.0027, 5, 14).scale(1, 0.86, 1).translate(x, 0, 0);
  const haste = (x: number) => new THREE.BoxGeometry(0.004, 0.006, 0.1).translate(x, 0.004, -0.05);
  const ponta = (s: number) => new THREE.BoxGeometry(0.018, 0.004, 0.003).translate(s * 0.065, 0.004, -0.001);
  const g = mergeGeometries([aro(-0.0325), aro(0.0325), new THREE.BoxGeometry(0.016, 0.005, 0.005), haste(-0.0735), haste(0.0735), ponta(-1), ponta(1)].map((q) => pinta(q, '#23211f')));
  return new THREE.Mesh(g, LOUCA);
}

/** Uma pessoa da escola: anda sozinha até o lugar dela e faz o que a hora pede. */
export class Figura {
  x = 0;
  z = 0;
  yaw = 0;
  lugar: Lugar | null = null;
  faz: Faz = 'some';
  modelo: CharacterModel | null = null;
  rota: Pt[] = [];
  /** Espera um pouco antes de sair do lugar (nem todo mundo levanta junto). */
  atraso = 0;
  /** Está dentro da escola? */
  aqui = false;
  pedido = false;
  private sentado = false;
  private desce = 0;
  private preso = 0;
  private t = Math.random() * 30;
  private vel: number;
  private falaT = 0;
  private bateu = 9;
  private proximo = 0;
  private lado = 1;
  private salto = 0;
  private vestindo = '';
  private n = 0;
  readonly pos = new THREE.Vector3();
  /** Está numa partida: quem manda no corpo é o jogo. */
  emJogo = false;
  private escondido = false;

  constructor(
    readonly g: Gente,
    private turma: Turma,
  ) {
    this.vel = g.turma ? 1.35 + ((g.id.charCodeAt(0) * 7 + g.id.length) % 10) * 0.035 : 1.2;
    turma.p.cena.itens.push({ name: g.nome, pos: this.pos, radius: g.turma ? 1.35 : 1.8, actions: () => (this.aqui && !this.emJogo && !this.rota.length && this.modelo?.group.visible ? turma.acoes(this) : []) });
  }

  get andando(): boolean {
    return this.rota.length > 0;
  }

  /** Vai para outro lugar. */
  manda(l: Lugar | null, faz: Faz, ja: boolean, atraso: number): void {
    if (this.lugar === l && this.faz === faz && this.aqui) return;
    if (this.lugar?.quem === this) this.lugar.quem = null;
    if (l) l.quem = this;
    const estava = this.aqui;
    this.lugar = l;
    this.faz = faz;
    this.salto = 0;
    if (ja || (!estava && faz === 'some')) {
      this.rota = [];
      this.pedido = false;
      this.aqui = faz !== 'some';
      if (!l) return;
      [this.x, this.z, this.yaw] = [l.x, l.z, l.ry];
      this.sentado = l.h > 0;
      this.desce = 1;
      return;
    }
    if (!estava) {
      // acabou de chegar da rua
      this.aqui = true;
      [this.x, this.z, this.yaw] = [PORTA.x, PORTA.z, Math.PI];
      this.sentado = false;
      this.desce = 0;
    }
    this.atraso = atraso;
    this.pedido = true;
  }

  /** Aparece em pé aqui e vai a pé para o lugar dele. */
  surge(x: number, z: number, atraso: number): void {
    [this.x, this.z, this.rota] = [x, z, []];
    this.aqui = this.pedido = true;
    this.sentado = false;
    this.desce = 0;
    this.atraso = atraso;
  }

  /** Acha o caminho (um por vez: custa um pouco). */
  acha(): void {
    this.pedido = false;
    const l = this.lugar;
    const ate = l ?? PORTA;
    // (na água só se chega pulando da borda)
    const alvo = this.faz === 'nada' ? { x: TANQUE.r[0] - 1.75, z: ate.z } : ate;
    this.rota = this.turma.rede.caminho(this, alvo);
  }

  conversa(): void {
    this.falaT = 4;
  }
  /** Entra na partida com esta roupa (`ve` falso: só sai de cena enquanto dura o jogo). */
  entraNoJogo(roupa: Outfit | null, ve = true): void {
    this.emJogo = true;
    this.escondido = !ve;
    this.aqui = true;
    if (!ve) return void (this.modelo && (this.modelo.group.visible = false));
    if (!this.modelo) this.nasce();
    if (roupa) this.modelo!.setOutfit(roupa);
    this.vestindo = '?';
  }
  saiDoJogo(): void {
    this.emJogo = this.escondido = false;
  }
  /** Estava fora do lugar (partida, perseguição): volta a pé para onde devia estar. */
  retoma(): void {
    if (this.lugar && Math.hypot(this.lugar.x - this.x, this.lugar.z - this.z) < 0.4) return;
    this.rota = [];
    this.sentado = false;
    this.desce = 0;
    this.pedido = true;
    this.atraso = 0.4;
  }
  /** Trocou de roupa numa cena: a de sempre volta. */
  trocou(): void {
    this.modelo?.setOutfit(lookDe(this.g).outfit);
    this.vestindo = '';
  }
  /** Mudou o visual: o corpo é feito de novo. */
  renasce(): void {
    if (!this.modelo) return;
    const m = this.modelo;
    const { soltos } = this.turma.m.predio;
    soltos.splice(soltos.findIndex((s) => s.obj === m.group), 1);
    m.group.removeFromParent();
    m.descarta();
    this.modelo = null;
  }
  /** Levou uma bolinha de papel: dá um pulinho na cadeira. */
  susto(): void {
    this.assusta = 0.9;
  }
  private assusta = 0;
  /** Rebate a bola do jogo. */
  bate(): void {
    this.bateu = 0;
  }

  update(dt: number, jogador: Pt, ve: boolean): void {
    if (this.emJogo) return;
    if (!this.aqui) {
      if (this.modelo) this.modelo.group.visible = false;
      return;
    }
    this.t += dt;
    this.falaT -= dt;
    this.bateu += dt;
    this.assusta = Math.max(0, this.assusta - dt);
    let andou = 0;
    let v = this.vel;
    const l = this.lugar;
    if (this.atraso > 0) this.atraso -= dt;
    else if (this.rota.length && this.sentado) {
      this.desce = Math.max(0, this.desce - dt * 2.6);
      if (!this.desce) this.sentado = false;
    } else if (this.rota.length) {
      v = this.turma.corre && (this.faz === 'nariz' || this.faz === 'conversa') ? (this.faz === 'nariz' ? 3.4 : 2.2) : this.turma.pressa ? this.vel * 1.4 : this.vel;
      andou = this.anda(dt, v, jogador);
      if (!this.rota.length) {
        if (this.faz === 'some') return void (this.aqui = false);
        this.sentado = !!l && l.h > 0;
        if (this.faz === 'nada') this.salto = 0.001;
      }
    } else if (!this.pedido && l) {
      if (this.sentado) this.desce = Math.min(1, this.desce + dt * 2.4);
      if (this.faz === 'joga') andou = this.corre(dt, l);
      else if (this.faz === 'nada') this.nada(dt, l);
      else if (this.faz === 'ronda') {
        this.n = (this.n + 1) % RONDA.length;
        this.lugar = solta(RONDA[this.n].x, RONDA[this.n].z, 0);
        this.pedido = true;
      } else this.gira(this.falaT > 0 ? Math.atan2(jogador.x - this.x, jogador.z - this.z) : l.ry, dt * (this.sentado && this.falaT > 0 ? 0 : 7));
    }
    this.pos.copy(this.turma.p.em(this.x, 1.15, this.z));
    if (ve && !this.modelo && performance.now() - ultima > 40) this.nasce();
    const m = this.modelo;
    if (!m || !ve) return;
    this.veste();
    const h = this.sentado && l ? (l.h - SENTADO) * this.desce : 0;
    const dentroDagua = this.faz === 'nada' && !this.rota.length && !this.pedido;
    m.group.position.copy(this.turma.p.em(this.x, dentroDagua ? this.alturaNaAgua() : h, this.z));
    m.group.rotation.set(dentroDagua && this.salto >= 1 ? 1.5 : 0, this.yaw, 0, 'YXZ');
    this.posa(m, dt, andou, v, dentroDagua, jogador);
  }

  private anda(dt: number, v: number, jogador: Pt): number {
    const a = this.rota[0];
    const dx = a.x - this.x;
    const dz = a.z - this.z;
    const d = Math.hypot(dx, dz);
    const px = jogador.x - this.x;
    const pz = jogador.z - this.z;
    const c = Math.hypot(px, pz);
    if (this.preso < 0.9 && d > 0.3 && c < 0.6 && c > 0.01 && (px * dx + pz * dz) / (c * d) > 0.6) {
      this.preso += dt;
      return 0;
    }
    this.preso = Math.max(0, this.preso - dt * 0.4);
    const andou = Math.min(d, v * dt);
    if (d > 1e-4) {
      this.x += (dx / d) * andou;
      this.z += (dz / d) * andou;
      this.gira(Math.atan2(dx, dz), dt * 8);
    }
    if (d - andou < 0.05) this.rota.shift();
    return andou;
  }

  private alvoDoJogo: Pt = { x: 0, z: 0 };
  /** Na quadra: corre de um lado para o outro perto da posição dele. */
  private corre(dt: number, l: Lugar): number {
    if ((this.proximo -= dt) < 0) {
      this.proximo = 0.9 + Math.random() * 2.2;
      const goleiro = Math.abs(l.x + 22.5) > 8;
      this.alvoDoJogo = { x: l.x + (Math.random() - 0.5) * (goleiro ? 0.5 : 3.4), z: l.z + (Math.random() - 0.5) * (goleiro ? 1.8 : 3) };
    }
    const dx = this.alvoDoJogo.x - this.x;
    const dz = this.alvoDoJogo.z - this.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.15 || this.falaT > 0) {
      this.gira(Math.atan2(this.turma.bola.x - this.x, this.turma.bola.z - this.z), dt * 6);
      return 0;
    }
    const k = Math.min(d, 2.7 * dt);
    this.x += (dx / d) * k;
    this.z += (dz / d) * k;
    this.gira(Math.atan2(dx, dz), dt * 9);
    return k;
  }

  /** Pula da borda e vai e volta na raia. */
  private nada(dt: number, l: Lugar): void {
    const [x0, , x1] = TANQUE.r;
    if (this.salto < 1) {
      if (!this.salto) this.x = l.x;
      const de = x0 - 1.75;
      this.salto = Math.min(1, this.salto ? this.salto + dt / 0.95 : 1);
      if (this.salto < 1) this.x = de + (x0 + 1.3 - de) * this.salto;
      this.lado = 1;
      this.yaw = Math.PI / 2;
      return;
    }
    this.x += this.lado * 1.15 * dt;
    if (this.x > x1 - 1.9) this.lado = -1;
    else if (this.x < x0 + 1.9) this.lado = 1;
    this.gira((this.lado * Math.PI) / 2, dt * 5);
  }
  private alturaNaAgua(): number {
    if (this.salto < 1) return Math.sin(this.salto * Math.PI) * 1.1 - this.salto ** 3 * 0.5;
    return -TANQUE.agua - 0.02 + Math.sin(this.t * 2.2) * 0.02;
  }

  private gira(alvo: number, k: number): void {
    this.yaw += (THREE.MathUtils.euclideanModulo(alvo - this.yaw + Math.PI, Math.PI * 2) - Math.PI) * Math.min(1, k);
  }

  private nasce(): void {
    ultima = performance.now();
    const m = (this.modelo = new CharacterModel(lookDe(this.g)));
    if (this.g.oculos) {
      const o = oculos();
      o.position.set(0, 0.162, 0.0995);
      m.head.add(o);
    }
    this.turma.p.raiz.add(m.group);
    this.turma.m.predio.soltos.push({ obj: m.group, x: () => this.x, z: () => this.z, quer: () => this.aqui && !this.escondido });
  }
  /** Farda na aula, roupa de esporte na hora do esporte (troca quando chega). */
  private veste(): void {
    const { g } = this;
    const tarde = this.turma.tardeDe(g);
    const quer = tarde && this.turma.deTarde && !this.rota.length && !this.pedido ? tarde : '';
    if (!g.turma || quer === this.vestindo) return;
    const o = quer ? roupaDoEsporte(g, quer) : null;
    this.vestindo = quer;
    this.modelo!.setOutfit(o ?? lookDe(g).outfit);
  }

  private posa(m: CharacterModel, dt: number, andou: number, v: number, agua: boolean, jogador: Pt): void {
    const t = this.t;
    if (agua) {
      return m.pose('nada', dt, () => {
        m.voa(1, t * 3);
        const g = t * 3.4;
        // crawl: um braço de cada vez
        m.armL.rotation.set(-2.95 + Math.min(0, Math.sin(g)) * 2.6, 0, 0.1);
        m.armR.rotation.set(-2.95 + Math.min(0, -Math.sin(g)) * 2.6, 0, -0.1);
        m.legL.rotation.x = Math.sin(t * 13) * 0.22;
        m.legR.rotation.x = -Math.sin(t * 13) * 0.22;
        m.head.rotation.set(-0.5, Math.max(0, Math.sin(g)) * 0.8, 0);
      });
    }
    if (andou > 0) return m.pose('anda', dt, () => m.anda(andou, this.faz === 'joga' && !this.rota.length ? 2.7 : v));
    const olha = this.falaT > 0 ? THREE.MathUtils.clamp(THREE.MathUtils.euclideanModulo(Math.atan2(jogador.x - this.x, jogador.z - this.z) - this.yaw + Math.PI, Math.PI * 2) - Math.PI, -1.1, 1.1) : 0;
    if (this.sentado) {
      const faz = this.desce < 1 || this.falaT > 0 ? 'senta' : this.faz;
      return m.pose(faz, dt, () => {
        m.senta();
        if (faz === 'escreve') {
          // escreve, olha para a lousa e, de vez em quando, levanta a mão
          const c = (t * 0.11 + this.g.id.length * 0.37) % 1;
          m.armL.rotation.x = -0.52;
          m.elbowL.rotation.x = -0.95;
          if (c > 0.93) {
            m.armR.rotation.x = -2.7;
            m.elbowR.rotation.x = -0.3;
          } else {
            m.armR.rotation.x = -0.55;
            m.elbowR.rotation.x = -0.95 + (c < 0.6 ? Math.sin(t * 9) * 0.035 : 0);
          }
          m.head.rotation.x = c < 0.6 ? 0.28 : -0.08;
          m.head.rotation.y = Math.sin(t * 0.4) * 0.12;
        } else if (faz === 'come') {
          const g = Math.max(0, Math.sin(t * 1.9)) ** 3;
          m.armR.rotation.x = -0.5 - g * 0.45;
          m.elbowR.rotation.x = -0.95 - g * 1.15;
          m.armL.rotation.x = -0.5;
          m.elbowL.rotation.x = -0.95;
          m.head.rotation.x = 0.22 - g * 0.12;
        } else if (faz === 'le') {
          m.armL.rotation.x = m.armR.rotation.x = -0.6;
          m.elbowL.rotation.x = m.elbowR.rotation.x = -1.2;
          m.head.rotation.x = 0.36 + Math.sin(t * 0.3) * 0.05;
        } else m.head.rotation.y = olha || Math.sin(t * 0.4) * 0.35;
        if (this.assusta > 0) {
          const s = Math.sin((this.assusta / 0.9) * Math.PI);
          m.head.rotation.set(-0.35 * s, Math.sin(t * 16) * 0.5 * s, 0);
          m.armR.rotation.x = -2.6 * s;
          m.elbowR.rotation.x = -1.4;
        }
      });
    }
    if (this.falaT > 0) m.fala(0.15);
    m.pose(this.falaT > 0 ? 'fala' : this.faz, dt, () => {
      m.idle(t);
      const fala = this.falaT > 0 || ((this.faz === 'conversa' || this.faz === 'ensina') && (t * 0.13 + this.g.id.charCodeAt(1) * 0.1) % 1 < 0.5);
      if (this.faz === 'joga') {
        const k = Math.max(0, 1 - this.bateu / 0.4);
        m.armL.rotation.x = m.armR.rotation.x = -0.5 - k * 1.9;
        m.elbowL.rotation.x = m.elbowR.rotation.x = -0.9 + k * 0.5;
        m.kneeL.rotation.x = m.kneeR.rotation.x = 0.28;
        m.legL.rotation.x = m.legR.rotation.x = -0.16;
      } else if (this.faz === 'luta' && this.falaT <= 0) {
        // guarda alta; soco e chute de treino, sem encostar
        const c = (t * 0.55 + this.g.id.length * 0.4) % 1;
        const soco = c < 0.12 ? Math.sin((c / 0.12) * Math.PI) : 0;
        const chute = c > 0.5 && c < 0.7 ? Math.sin(((c - 0.5) / 0.2) * Math.PI) : 0;
        m.armL.rotation.x = -0.95;
        m.elbowL.rotation.x = -1.75;
        m.armR.rotation.x = -0.95 - soco * 0.55;
        m.elbowR.rotation.x = -1.75 + soco * 1.6;
        m.legL.rotation.x = -0.25;
        m.kneeL.rotation.x = 0.35;
        m.legR.rotation.x = 0.18 - chute * 1.55;
        m.kneeR.rotation.x = 0.3 - chute * 0.2;
        m.spine.rotation.x = -chute * 0.25;
      } else if (fala) {
        m.armR.rotation.x = -0.45 + Math.sin(t * 3.1) * 0.12;
        m.elbowR.rotation.x = -1.2 + Math.sin(t * 4.3) * 0.35;
        m.head.rotation.x = Math.sin(t * 2.7) * 0.05;
        if (this.faz === 'ensina' && Math.sin(t * 0.5) > 0.4) {
          m.armL.rotation.x = -1.2;
          m.elbowL.rotation.x = -0.4 + Math.sin(t * 5) * 0.1;
        }
      }
      if (this.faz === 'nariz') {
        // que fedor! uma mão tapa o nariz, a outra abana
        m.armR.rotation.x = -1.5;
        m.elbowR.rotation.x = -2.1;
        m.armR.rotation.z = 0.35;
        m.armL.rotation.x = -1.1;
        m.elbowL.rotation.x = -1.3 + Math.sin(t * 11) * 0.4;
        m.head.rotation.x = -0.1;
      }
      if (olha) m.head.rotation.y = olha * 0.4;
    });
  }

  descarta(): void {
    this.modelo?.descarta();
  }
}

/** Todo mundo da escola, e a rotina: quem está onde em cada hora do dia. */
export class Turma {
  readonly rede: Rede;
  readonly gente = new Map<string, Figura>();
  /** Bola da quadra (medidas da planta). */
  readonly bola: Pt & { y: number } = { x: -22.5, y: 0.12, z: -37.3 };
  pressa = false;
  deTarde = false;
  /** Tem partida acontecendo: a bola da quadra é a do jogo. */
  emJogo = false;
  /** Quem fica esperando no portão na saída: x, z e para onde olha. */
  marcados: Record<string, [number, number, number]> = {};
  /** Quem mudou de esporte ou de clube por causa do jogador. */
  mudou: Record<string, Atividade> = {};
  private bolas: THREE.Mesh;
  private voo: { de: Pt; ate: Figura; t: number } | null = null;
  private pratos: THREE.InstancedMesh;
  private chave = '';
  private esperaT = 0;

  constructor(
    readonly p: Planta,
    readonly m: Mobilia,
    readonly acoes: (f: Figura) => { label: string; run: () => void }[],
    /** Onde o jogador está sentado: ninguém tira o lugar dele. */
    private doJogador: () => Lugar | null,
  ) {
    this.rede = new Rede(LARGO, FUNDO + FRENTE, p.moveis, (q) => alaEm(q.x, q.z) !== null, FRENTE);
    for (const g of [...ALUNOS, ...FUNCIONARIOS]) this.gente.set(g.id, new Figura(g, this));
    this.bolas = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 2), new THREE.MeshLambertMaterial({ color: '#f4f1e6' }));
    this.pratos = new THREE.InstancedMesh(bandeja(), LOUCA, 24);
    this.pratos.frustumCulled = false;
    this.pratos.count = 0;
    p.raiz.add(this.bolas, this.pratos);
    m.predio.soltos.push({ obj: this.bolas, x: () => this.bola.x, z: () => this.bola.z }, { obj: this.pratos, x: () => 0, z: () => -34, quer: () => this.pratos.count > 0 });
  }

  tardeDe(g: Gente): Atividade | undefined {
    return this.mudou[g.id] ?? g.tarde;
  }

  /** Primeiro lugar livre a partir do preferido de cada um. */
  private livre(l: Lugar[], pref: number, f: Figura): Lugar | null {
    const j = this.doJogador();
    for (let i = 0; i < l.length; i++) {
      const q = l[(pref + i) % l.length];
      if ((!q.quem || q.quem === f) && q !== j) return q;
    }
    return null;
  }

  /** Sala da outra turma nesta aula: nunca a mesma do jogador. */
  static salaDaOutra(dia: number, n: number): Id {
    const nossa = MATERIAS[GRADE[dia][n]].sala;
    const q = MATERIAS[GRADE[dia][(n + 3) % 6]].sala;
    return q === nossa ? SALAS[(SALAS.indexOf(nossa) + 2) % 5] : q;
  }

  /** O que cada um faz agora. `ja`: aparece direto no lugar (entrou na escola, passou o tempo). */
  rotina(a: Agora, dia: number, minuto: number, ja: boolean): void {
    const meia = a.fase === 'almoco' ? (minuto >= 13 * 60 ? 1 : 0) : a.fase === 'cedo' ? Math.floor((minuto - 390) / 8) : 0;
    // (no intervalo já se vai para a próxima sala; a chamada e a aula são no mesmo lugar)
    const fase = a.fase === 'intervalo' || a.fase === 'chamada' ? 'aula' : a.fase === 'troca' ? 'atividade' : a.fase;
    const chave = [dia, fase, fase === 'atividade' ? Object.values(this.mudou).join() : a.n, meia, fase === 'saida' ? Object.keys(this.marcados).join() : ''].join('|');
    if (chave === this.chave && !ja) return;
    this.chave = chave;
    this.deTarde = fase === 'atividade';
    // larga os lugares antigos primeiro, para a dança das cadeiras funcionar
    if (ja) for (const f of this.gente.values()) if (f.lugar) (f.lugar.quem = null), (f.lugar = null);
    const { lugares, rodas, mestre } = this.m;
    const vai = (f: Figura, l: Lugar | null, faz: Faz) => f.manda(l, l ? faz : 'some', ja, f.g.turma ? 0.3 + Math.random() * 5 : Math.random() * 3);
    let i = 0;
    for (const g of ALUNOS) {
      const f = this.gente.get(g.id)!;
      const k = i++;
      const noPortao = fase === 'saida' && this.marcados[g.id];
      if (noPortao) vai(f, solta(...noPortao), 'parado');
      else if (fase === 'aula') {
        const sala = g.turma === 3 ? MATERIAS[GRADE[dia][a.n]].sala : Turma.salaDaOutra(dia, a.n);
        const l = lugares[sala];
        vai(f, this.livre(l, (k * 5 + a.n * 3) % l.length, f), 'escreve');
      } else if (fase === 'almoco' && (!meia || k % 3 === 0)) {
        // a Rita almoça sozinha, na ponta; o Tonhão, no meio da mesa dele
        const pref = g.id === 'rita' ? 29 : g.id === 'tonhao' ? 7 : (k * 11) % 26;
        vai(f, this.livre(lugares.cantina, pref, f), 'come');
      } else if (fase === 'atividade' && this.tardeDe(g)) {
        const s = ATIVIDADES[this.tardeDe(g)!].sala;
        vai(f, this.livre(lugares[s], s === 'biblioteca' ? k % 6 : (k * 5) % lugares[s].length, f), s === 'quadra' ? 'joga' : s === 'luta' ? 'luta' : s === 'piscina' ? 'nada' : s === 'lab' ? 'escreve' : 'le');
      } else if (fase === 'saida' || fase === 'fora' || (fase === 'cedo' && meia < (k * 5) % 9)) {
        vai(f, null, 'some');
      } else if (g.id === 'rita') vai(f, this.livre(fase === 'cedo' ? lugares.quintal : lugares.patio, fase === 'cedo' ? 0 : 9, f), 'le');
      else {
        // antes da aula a turma fica no pátio de trás e na frente da escola
        const onde = fase === 'cedo' ? rodas.filter((q) => q.ala === (k % 3 ? 'quintal' : 'frente')) : rodas;
        vai(f, this.livre(onde, (k * 7 + 4) % onde.length, f), 'conversa');
      }
    }
    // professores: na sala da vez, ou na sala dos professores
    const dando = new Map<string, Id>();
    if (fase === 'aula') {
      dando.set(MATERIAS[GRADE[dia][a.n]].prof, MATERIAS[GRADE[dia][a.n]].sala);
      const outra = Turma.salaDaOutra(dia, a.n);
      const prof = Object.values(MATERIAS).find((q) => q.sala === outra && !dando.has(q.prof));
      if (prof) dando.set(prof.prof, outra);
    } else if (fase === 'atividade') dando.set('Professor Nilo', 'lab');
    for (const g of FUNCIONARIOS) {
      const f = this.gente.get(g.id)!;
      const k = i++;
      if (fase === 'fora') vai(f, null, 'some');
      else if (g.id === 'neide') f.manda(mestre.cantina!, 'parado', true, 0);
      else if (g.id === 'celia') vai(f, mestre.biblioteca!, 'parado');
      else if (g.id === 'marta') vai(f, fase === 'cedo' ? solta(1.6, -5.6, 0.2) : fase === 'almoco' ? solta(-7.4, -30.2, 0.4) : mestre.diretoria!, 'parado');
      else if (g.id === 'osvaldo') {
        if (fase === 'aula' || fase === 'atividade') f.manda(solta(-3, -8.6, 0), 'ronda', ja, 1);
        else vai(f, fase === 'almoco' ? solta(7.6, -30, -0.6) : fase === 'cedo' ? solta(2.6, 1.6, 0) : solta(-2.4, -7.9, Math.PI), 'parado');
      } else if (g.id === 'valdir' && fase === 'atividade') vai(f, solta(-12.2, -32.4, -2), 'parado');
      else if (g.id === 'lena' && fase === 'atividade') vai(f, mestre.piscina!, 'parado');
      else if (g.id === 'bezerra' && fase === 'atividade') vai(f, solta(-26.2, -21.6, -2.2), 'parado');
      else if (dando.has(g.nome)) vai(f, mestre[dando.get(g.nome)!]!, 'ensina');
      else {
        const l = this.livre(lugares.professores, k % 6, f);
        vai(f, l ?? solta(8.2 + (k % 4) * 0.9, -5.4, 0.3), l ? 'le' : 'conversa');
      }
    }
  }

  /** Fedor na sala: todo mundo sai correndo para o pátio, e volta depois. */
  evacua(ala: Id, faz: Faz = 'nariz'): number {
    const { rodas } = this.m;
    const fora = rodas.filter((q) => q.ala !== ala && q.ala !== 'frente' && q.ala !== 'quintal');
    let n = 0;
    for (const f of this.na(ala)) {
      if (f.emJogo || f.g.id === 'neide' || f.g.id === 'osvaldo') continue;
      const l = fora[(n * 5) % fora.length];
      const a = n * 2.4;
      f.manda(solta(l.x + Math.sin(a) * 0.7, l.z + Math.cos(a) * 0.7, a + Math.PI), faz, false, 0.2 + Math.random() * 1.4);
      n++;
    }
    this.corre = 1;
    return n;
  }
  /** Acabou a confusão: cada um volta ao que estava fazendo. */
  recolhe(): void {
    this.chave = '';
    this.corre = 0;
  }
  /** Saída às pressas (o passo vira corrida). */
  corre = 0;

  fala(f: Figura, a: Agora): string {
    const bloco = a.fase === 'cedo' || a.fase === 'chamada' ? 'cedo' : a.fase === 'aula' || a.fase === 'intervalo' ? 'intervalo' : a.fase === 'almoco' ? 'almoco' : a.fase === 'saida' ? 'saida' : 'tarde';
    const todas = falas.falas as Record<string, Record<string, string[]>>;
    f.conversa();
    return sorteia(todas[f.g.falas ? f.g.id : 'alunos'][bloco]);
  }

  update(dt: number, jogador: Pt): void {
    // um caminho novo a cada poucos quadros
    if ((this.esperaT -= dt) <= 0) {
      let quem: Figura | null = null;
      for (const f of this.gente.values()) if (f.pedido && f.atraso <= 0) quem = f;
      if (quem) {
        quem.acha();
        this.esperaT = 0.05;
      }
    }
    const { predio } = this.m;
    for (const f of this.gente.values()) f.update(dt, jogador, f.aqui && predio.ve(f.x, f.z));
    this.jogo(dt);
    this.poePratos();
  }

  /** A bola vai de um para o outro. */
  private jogo(dt: number): void {
    const { bola } = this;
    this.bolas.scale.setScalar(this.emJogo ? 0 : 1);
    if (this.emJogo) return;
    const jogando = [...this.gente.values()].filter((f) => f.faz === 'joga' && !f.andando && !f.pedido && f.aqui);
    if (jogando.length < 2) this.voo = null;
    else {
      if (!this.voo) this.voo = { de: { x: bola.x, z: bola.z }, ate: sorteia(jogando), t: 0 };
      const v = this.voo;
      const d = Math.hypot(v.ate.x - v.de.x, v.ate.z - v.de.z);
      const dura = 0.55 + d * 0.085;
      v.t = Math.min(1, v.t + dt / dura);
      bola.x = v.de.x + (v.ate.x - v.de.x) * v.t;
      bola.z = v.de.z + (v.ate.z - v.de.z) * v.t;
      bola.y = 1.5 + Math.sin(v.t * Math.PI) * (0.9 + d * 0.22);
      if (v.t > 0.8) v.ate.bate();
      if (v.t >= 1) this.voo = { de: { x: bola.x, z: bola.z }, ate: sorteia(jogando.filter((f) => f !== v.ate)), t: 0 };
    }
    if (!this.voo) bola.y = Math.max(0.12, bola.y - dt * 4);
    this.bolas.position.copy(this.p.em(bola.x, bola.y, bola.z));
  }

  private poePratos(): void {
    let n = 0;
    const M = new THREE.Matrix4();
    for (const f of this.gente.values()) {
      if (f.faz !== 'come' || f.andando || f.pedido || !f.lugar || n >= 23) continue;
      const { x, z, ry } = f.lugar;
      this.pratos.setMatrixAt(n++, M.makeRotationY(ry + Math.PI).setPosition(this.p.em(x + Math.sin(ry) * 0.46, 0.762, z + Math.cos(ry) * 0.46)));
    }
    if (n !== this.pratos.count || n) this.pratos.instanceMatrix.needsUpdate = true;
    this.pratos.count = n;
  }

  /** Todos os que estão na sala, para as cenas e os testes. */
  na(ala: Id): Figura[] {
    return [...this.gente.values()].filter((f) => f.aqui && alaEm(f.x, f.z) === ala);
  }

  descarta(): void {
    for (const f of this.gente.values()) f.descarta();
    this.pratos.geometry.dispose();
    this.pratos.dispose();
    this.bolas.geometry.dispose();
  }
}
