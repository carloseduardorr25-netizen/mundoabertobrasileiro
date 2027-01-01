import * as THREE from 'three';
import { BATIDAS, type LoopSound } from '../core/Audio';
import { vibra } from '../core/Vibra';
import type { PropCtx } from '../interaction/props';
import { danca } from '../lazer/pecas';
import type { CharacterModel } from '../player/CharacterModel';
import type { PoseAnchor } from '../player/Player';
import { TelaDoEsporte, type BotaoDoJogo } from '../ui/Esporte';

const PI = Math.PI;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export type PassoDeDanca = 'e' | 'b' | 'c' | 'd';
const ORDEM: PassoDeDanca[] = ['e', 'b', 'c', 'd'];
const SETA: Record<PassoDeDanca, { s: string; cor: string }> = {
  e: { s: '◀', cor: '#ff5fa2' }, b: { s: '▼', cor: '#3fd0ff' }, c: { s: '▲', cor: '#ffd23a' }, d: { s: '▶', cor: '#5fe07a' },
};
const BOTOES: BotaoDoJogo[] = [
  { id: 'e', nome: '◀', teclas: ['ArrowLeft', 'KeyA'], letra: 'A' },
  { id: 'b', nome: '▼', teclas: ['ArrowDown', 'KeyS'], letra: 'S' },
  { id: 'c', nome: '▲', teclas: ['ArrowUp', 'KeyW'], letra: 'W' },
  { id: 'd', nome: '▶', teclas: ['ArrowRight', 'KeyD'], letra: 'D' },
];
/** Quanto pode errar o tempo (s) para valer "na batida" e "quase". */
const CERTO = 0.1;
const QUASE = 0.19;
/** Quantos segundos a seta leva do fim da fita até a argola. */
const VEM = 2.3;
/** Batidas de espera antes da primeira seta. */
const ESPERA = 6;

export interface FimDaDanca {
  /** 0 a 100. */
  nota: number;
  sequencia: number;
  certas: number;
  total: number;
  parou: boolean;
  rival: number;
}
export interface PedidoDeDanca {
  pe: THREE.Vector3;
  olha: number;
  som: LoopSound;
  /** 1 = calma, 2 = animada, 3 = batalha. */
  nivel: 1 | 2 | 3;
  /** Com quem está disputando e a nota dele. */
  rival?: { nome: string; nota: number };
  /** Muda o jeito do salão reagir. */
  reage?: (bom: boolean) => void;
  fim: (r: FimDaDanca) => void;
}
interface Nota { t: number; q: PassoDeDanca; el: HTMLElement | null; fim: '' | 'certo' | 'quase' | 'errou' }

/** As batidas onde cai cada seta: começa simples e aperta (`n` compassos de quatro batidas). */
function escreve(nivel: 1 | 2 | 3): [batida: number, q: PassoDeDanca][] {
  const saida: [number, PassoDeDanca][] = [];
  const FIGURAS: Record<1 | 2 | 3, number[][]> = {
    1: [[0, 2], [0, 2], [0, 1, 2]],
    2: [[0, 1, 2, 3], [0, 2, 3], [0, 1, 2], [0, 1, 1.5, 2]],
    3: [[0, 1, 1.5, 2, 3], [0, 0.5, 1, 2, 3], [0, 1, 2, 2.5, 3], [0, 0.5, 1, 1.5, 2, 3]],
  };
  const compassos = nivel === 1 ? 13 : 15;
  let antes = -1;
  for (let c = 0; c < compassos; c++) {
    // (a cada quatro compassos, um respiro)
    const figura = c % 4 === 3 ? [0, 2] : FIGURAS[nivel][Math.floor(Math.random() * FIGURAS[nivel].length)];
    for (const b of figura) {
      let q = Math.floor(Math.random() * 4);
      if (q === antes && Math.random() < 0.7) q = (q + 1 + Math.floor(Math.random() * 3)) % 4;
      antes = q;
      saida.push([c * 4 + b, ORDEM[q]]);
    }
  }
  return saida;
}

/** O passo de cada seta, por cima da ginga: `k` vai de 0 (apertou) a 1 (acabou). */
export function passo(m: CharacterModel, q: PassoDeDanca, k: number): void {
  const a = Math.sin(Math.min(1, k) * PI);
  if (q === 'b') {
    // desce até o chão
    m.hips.position.y -= 0.34 * a;
    for (const [l, n, f] of [[m.legL, m.kneeL, m.footL], [m.legR, m.kneeR, m.footR]] as const) (l.rotation.x = -1.28 * a + l.rotation.x * (1 - a)), (n.rotation.x = 1.9 * a + n.rotation.x * (1 - a)), (f.rotation.x = -0.6 * a);
    m.legL.rotation.z = -0.3 * a;
    m.legR.rotation.z = 0.3 * a;
    m.spine.rotation.x = 0.24 * a;
    return;
  }
  if (q === 'c') {
    // pula com os dois braços para cima
    m.hips.position.y += 0.15 * a;
    m.armL.rotation.set(-2.9 * a + m.armL.rotation.x * (1 - a), 0, 0.3);
    m.armR.rotation.set(-2.9 * a + m.armR.rotation.x * (1 - a), 0, -0.3);
    m.elbowL.rotation.x = m.elbowR.rotation.x = -1.25 * (1 - a) - 0.2;
    return;
  }
  // desliza de lado, com o braço apontando
  const s = q === 'd' ? -1 : 1;
  m.hips.rotation.y = s * 0.5 * a;
  m.spine.rotation.z = -s * 0.26 * a;
  const [perna, joelho] = s > 0 ? [m.legL, m.kneeL] : [m.legR, m.kneeR];
  perna.rotation.set(-0.5 * a, 0, -s * 0.38 * a);
  joelho.rotation.x = 0.5 * a;
  const braco = s > 0 ? m.armL : m.armR;
  braco.rotation.set(-0.25, 0, s * 1.5 * a + s * 0.2);
  (s > 0 ? m.elbowL : m.elbowR).rotation.x = -0.15;
}

/** Dançar no ritmo: as setas correm na fita e a pessoa aperta quando entram na argola. */
export class Danca {
  readonly tela: TelaDoEsporte;
  private p: PedidoDeDanca | null = null;
  private ancora: PoseAnchor | null = null;
  private fita = document.createElement('div');
  notas: Nota[] = [];
  /** Tempo da música desde o começo desta dança (s). */
  t = 0;
  private bpm = 130;
  private seguida = 0;
  private melhor = 0;
  private pontos = 0;
  private passoDe: { q: PassoDeDanca; k: number } | null = null;
  private tonto = 0;
  private fimT = -1;
  private corta = true;
  private r: FimDaDanca | null = null;

  constructor(private pega: () => PropCtx, touch: boolean) {
    this.tela = new TelaDoEsporte(touch);
    this.fita.className = 'fita-danca';
  }
  get ativa(): boolean {
    return !!this.p;
  }
  /** Nota de agora (0 a 100). */
  get nota(): number {
    return Math.round((this.pontos / Math.max(1, this.notas.length)) * 100);
  }

  comeca(p: PedidoDeDanca): void {
    const ctx = this.pega();
    this.p = p;
    this.bpm = BATIDAS[p.som.kind] ?? 130;
    const batida = 60 / this.bpm;
    this.notas = escreve(p.nivel).map(([b, q]) => ({ t: (b + ESPERA) * batida, q, el: null, fim: '' }));
    this.seguida = this.melhor = this.pontos = this.tonto = 0;
    // (começa no meio da música, no tempo dela)
    this.t = (ctx.audio.fase(p.som) ?? 0) % batida;
    this.fimT = -1;
    this.passoDe = null;
    this.r = null;
    this.corta = true;
    let relogio = 0;
    this.ancora = {
      kind: 'sit', pos: p.pe.clone(), yaw: p.olha, exit: p.pe.clone(), locked: true,
      cena: () => (this.p ? { poe: (root, modelo, m, dt) => {
        relogio += dt;
        root.position.copy(p.pe);
        modelo.position.set(0, 0, 0);
        modelo.rotation.set(0, p.olha, 0);
        m.pose('danca', dt, () => {
          danca(m, (this.t * this.bpm * PI) / 60 / 7.4, 1);
          if (this.passoDe) passo(m, this.passoDe.q, this.passoDe.k);
          // errou: perde o pé
          if (this.tonto > 0) (m.spine.rotation.z += Math.sin(relogio * 22) * 0.2 * this.tonto), (m.armL.rotation.z += 0.7 * this.tonto), (m.armR.rotation.z -= 0.7 * this.tonto);
        });
      }, mira: () => p.pe.clone().setY(p.pe.y + 1.2) } : null),
    };
    ctx.player.takePose(this.ancora);
    this.tela.abre({ modo: 'danca', times: null, botoes: BOTOES, sair: () => this.acaba(true) });
    const raiz = document.querySelector('.esporte.jogo-danca');
    this.fita.innerHTML = '<div class="argola"></div>';
    raiz?.append(this.fita);
    this.tela.dica('Aperte a seta quando ela entrar na argola.');
  }

  update(dt: number): void {
    const { p, tela } = this;
    if (!p) return;
    const ctx = this.pega();
    if (ctx.player.anchor !== this.ancora) return this.fecha();
    if (!dt) return;
    tela.update(dt);
    this.t += dt;
    // (a fita segue a música de verdade: corrige devagar o que o relógio do jogo desviou)
    const batida = 60 / this.bpm;
    const fase = ctx.audio.fase(p.som);
    if (fase !== null) {
      let e = (fase - this.t) % batida;
      if (e > batida / 2) e -= batida;
      if (e < -batida / 2) e += batida;
      this.t += THREE.MathUtils.clamp(e, -dt * 0.3, dt * 0.3);
    }
    this.tonto = Math.max(0, this.tonto - dt * 2);
    if (this.passoDe && (this.passoDe.k += dt / 0.42) >= 1) this.passoDe = null;
    if (this.fimT >= 0) {
      if ((this.fimT -= dt) <= 0) this.fecha();
      return tela.limpa();
    }
    for (const q of ORDEM) if (tela.apertou(q)) this.aperta(q);
    for (const n of this.notas) if (!n.fim && this.t > n.t + QUASE) this.marca(n, 'errou');
    this.desenha();
    tela.tempo(`${this.nota} pontos${p.rival ? ` · ${p.rival.nome}: ${Math.round(p.rival.nota * Math.min(1, this.feitas / this.notas.length))}` : ''}`);
    tela.barras([{ nome: this.seguida > 1 ? `${this.seguida} seguidas` : 'Sequência', f: Math.min(1, this.seguida / 12), cor: '#ff5fa2' }]);
    if (this.feitas === this.notas.length) this.acaba(false);
    tela.limpa();
  }
  get feitas(): number {
    return this.notas.reduce((a, n) => a + (n.fim ? 1 : 0), 0);
  }

  private aperta(q: PassoDeDanca): void {
    this.passoDe = { q, k: 0 };
    const n = this.notas.find((k) => !k.fim && Math.abs(k.t - this.t) <= QUASE);
    if (!n) return void (this.seguida = 0);
    if (n.q !== q) return this.marca(n, 'errou');
    this.marca(n, Math.abs(n.t - this.t) <= CERTO ? 'certo' : 'quase');
  }
  private marca(n: Nota, fim: 'certo' | 'quase' | 'errou'): void {
    n.fim = fim;
    if (n.el) {
      n.el.classList.add(fim);
      const el = n.el;
      n.el = null;
      setTimeout(() => el.remove(), 260);
    }
    if (fim === 'errou') {
      this.seguida = 0;
      this.tonto = 1;
      vibra(0.15, 30);
      return;
    }
    this.pontos += fim === 'certo' ? 1 : 0.6;
    this.seguida++;
    this.melhor = Math.max(this.melhor, this.seguida);
    vibra(0.3, 35);
    if (this.seguida % 10 === 0) {
      this.tela.grita(['Arrasou!', 'Que passinho!', 'O chão tremeu!'][(this.seguida / 10 - 1) % 3], '#ffd23a');
      this.p!.reage?.(true);
    }
  }
  private desenha(): void {
    const largura = this.fita.clientWidth || 400;
    for (const n of this.notas) {
      if (n.fim) continue;
      const falta = n.t - this.t;
      if (falta > VEM) break;
      if (!n.el) {
        n.el = document.createElement('i');
        n.el.textContent = SETA[n.q].s;
        n.el.style.background = SETA[n.q].cor;
        this.fita.append(n.el);
      }
      n.el.style.transform = `translateX(${(54 + (falta / VEM) * (largura - 54)).toFixed(1)}px)`;
    }
    const b = (this.t * this.bpm) / 60;
    (this.fita.firstElementChild as HTMLElement).style.transform = `scale(${1 + 0.14 * Math.exp(-(b % 1) * 5)})`;
  }

  private acaba(parou: boolean): void {
    const { p } = this;
    if (!p || this.fimT >= 0) return;
    const nota = this.nota;
    this.r = { nota, sequencia: this.melhor, certas: this.notas.filter((n) => n.fim === 'certo').length, total: this.notas.length, parou, rival: p.rival?.nota ?? 0 };
    if (parou) return this.fecha();
    const bom = p.rival ? nota > p.rival.nota : nota >= 60;
    this.tela.dica('');
    this.tela.grita(p.rival ? (bom ? 'Ganhou a batalha!' : `${p.rival.nome} levou`) : nota >= 85 ? 'Show!' : nota >= 60 ? 'Mandou bem!' : 'Faltou ritmo', bom ? '#ffd23a' : '#ff8a5a');
    p.reage?.(bom);
    this.pega().audio.oneShot(bom ? 'estrela' : 'bip', p.pe);
    this.fimT = 2;
  }
  private fecha(): void {
    const { p } = this;
    const ctx = this.pega();
    this.p = null;
    this.tela.fecha();
    this.fita.remove();
    this.notas = this.notas.map((n) => ({ ...n, el: null }));
    if (ctx.player.anchor === this.ancora) ctx.player.standUp();
    this.ancora = null;
    const r = this.r;
    this.r = null;
    if (p) p.fim(r ?? { nota: 0, sequencia: 0, certas: 0, total: 0, parou: true, rival: 0 });
  }

  /** De frente para quem dança, rodando devagar. */
  camera(c: THREE.PerspectiveCamera): boolean {
    const { p } = this;
    if (!p) return false;
    const a = p.olha + Math.sin(this.t * 0.22) * 0.75;
    const alvo = V(p.pe.x, p.pe.y + 1.12, p.pe.z);
    const olho = V(p.pe.x + Math.sin(a) * 3.5, p.pe.y + 1.55 + Math.sin(this.t * 0.31) * 0.25, p.pe.z + Math.cos(a) * 3.5);
    if (this.corta) c.position.copy(olho);
    else c.position.lerp(olho, 0.2);
    this.corta = false;
    c.lookAt(alvo);
    if (c.fov !== 52) (c.fov = 52), c.updateProjectionMatrix();
    return true;
  }
}
