import * as THREE from 'three';
import type { PropCtx } from '../../interaction/props';
import { isTouchDevice } from '../../ui/TouchControls';
import { CharacterModel, SENTADO, type Look, type Outfit } from '../../player/CharacterModel';

/** No celular, só quem está bem perto faz sombra (a sombra é outro desenho inteiro da pessoa), e quem está longe nem aparece. */
const celular = isTouchDevice();
const alcanceDaSombra = celular ? 5.5 : 30;
/** Quanto de detalhe e de sombra a pessoa tem a esta distância de quem joga (com folga, para não ficar trocando). */
export function alivia(m: CharacterModel, d: number): void {
  m.fazSombra(d < alcanceDaSombra);
  const [a, b] = celular ? [6, 14] : [14, 32];
  if (d < a) m.detalhe(0);
  else if (d > a + 0.8 && d < b) m.detalhe(1);
  else if (d > b + 0.8) m.detalhe(2);
}
const alcanceDaVista = celular ? 38 : 90;

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

/**
 * Aparência de um freguês: a mesma pessoa tem sempre o mesmo rosto (sai do nome), só a roupa muda.
 */
export function freguesLook(f: { nome: string; jeito: string }): Look {
  let h = 7;
  for (const c of f.nome) h = (h * 31 + c.charCodeAt(0)) % 9973;
  const mulher = f.jeito === 'senhora' || f.jeito === 'moça';
  const velho = f.jeito === 'senhora' || f.jeito === 'senhor';
  const pele = f.nome === 'Galego' ? '#e8b48c' : ['#d9a37a', '#b07a52', '#8a5a3b', '#6b4430', '#c08a5e', '#a06a44'][h % 6];
  const cabelo = f.nome === 'Galego' ? '#a8763a' : velho ? ['#d6d6d2', '#9a9690', '#4a4642'][h % 3] : ['#1a1410', '#2b1a10', '#0f0c0a'][h % 3];
  const cor = () => pick(['#e0443a', '#f2c12e', '#2c63b8', '#f28ab0', '#6a3fa0', '#2f8f3a', '#e98d2f', '#3aa6a0', '#f4efe2']);
  const baixo = pick(['#2f4f86', '#3a3a3a', '#5a4a3a', '#6a6f4a', '#1f2f55']);
  const camisa = cor();
  const roupa: Outfit = { name: 'freguês', shirt: camisa, stripe: pick(['#f4efe2', '#ffffff', '#ffd21f', '#f28ab0'].filter((c) => c !== camisa)), shorts: baixo, cap: null, sandal: pick(['#f2d21b', '#3b2616', '#2c63b8', '#e8d9a6', '#1d1d1d']) };
  if (mulher) {
    roupa.estampa = velho || Math.random() < 0.4 ? 'flores' : 'faixa';
    roupa.saia = velho || Math.random() < 0.5;
    if (roupa.estampa === 'flores') roupa.shorts = velho ? camisa : baixo;
  } else if (velho) {
    roupa.estampa = 'botoes';
    roupa.shirt = pick(['#f2f2ee', '#cfe0ea', '#e8dcc0', '#c9d8c0']);
  } else {
    roupa.estampa = pick(['time', 'faixa', 'listras', 'surfe', 'regata'] as const);
    roupa.numero = String(2 + (h % 10));
    if (roupa.estampa === 'regata') roupa.shirt = pick(['#f2f2ee', '#1d1d1d', '#c62828']);
    if (Math.random() < 0.35) roupa.cap = cor();
  }
  return { skin: pele, hair: cabelo, mulher, idosa: velho, solto: mulher && !velho && h % 3 !== 0, belly: h % 3 === 1, mustache: f.jeito === 'senhor' && h % 2 === 0, outfit: roupa };
}

/** O que a pessoa está fazendo na loja. */
export type Jeito = 'atende' | 'joga' | 'digita' | 'come' | 'sentado' | 'domino' | 'olha';

/** Uma pessoa nova por quadro, no máximo: pintar rosto e roupa leva alguns milissegundos. */
let ultima = 0;

export interface OpcoesPessoa {
  look: () => Look;
  /** Pés no chão, ou o assento de quem está sentado. */
  pos: THREE.Vector3;
  yaw: number;
  jeito: Jeito;
  /** Está na loja agora? (a loja fechada já esconde) */
  quando?: () => boolean;
}

/** Alguém dentro de uma loja que pode ser rendido num assalto. */
export interface Atendente {
  readonly o: { pos: THREE.Vector3; jeito: Jeito };
  manda: ((m: CharacterModel, dt: number) => void) | null;
}

/**
 * Dono ou freguês parado dentro de uma loja. Só nasce quando o jogador chega perto pela primeira
 * vez, e só se mexe enquanto ele está por ali.
 */
export class Pessoa {
  modelo: CharacterModel | null = null;
  /** Outra parte do jogo manda no corpo agora (rendido num assalto). */
  manda: ((m: CharacterModel, dt: number) => void) | null = null;
  private t = Math.random() * 20;

  constructor(
    private ctx: PropCtx,
    private loja: { readonly open: boolean; pessoas?: Atendente[] },
    readonly o: OpcoesPessoa,
  ) {
    loja.pessoas?.push(this);
    ctx.ix.onUpdate((dt) => this.update(dt));
  }

  get aqui(): boolean {
    return this.loja.open && (this.o.quando?.() ?? true);
  }

  /** Faz o boneco agora (a loja que se monta com o jogador chegando já deixa todos prontos). */
  prepara(): void {
    if (this.modelo || !this.aqui) return;
    const { o, ctx } = this;
    const m = (this.modelo = new CharacterModel(o.look()));
    const sentado = o.jeito === 'digita' || o.jeito === 'come' || o.jeito === 'sentado' || o.jeito === 'domino';
    m.group.position.copy(o.pos);
    if (sentado) m.group.position.y -= SENTADO;
    m.group.rotation.y = o.yaw;
    ctx.b.scene.add(m.group);
  }

  private update(dt: number): void {
    const { o, ctx } = this;
    const p = ctx.player.feet();
    const dx = p.x - o.pos.x;
    const dz = p.z - o.pos.z;
    const d = Math.hypot(dx, dz);
    const aqui = this.aqui;
    if (!this.modelo) {
      if (!aqui || d > 24 || performance.now() - ultima < 40) return;
      ultima = performance.now();
      this.prepara();
    }
    const m = this.modelo!;
    m.group.visible = aqui && d < alcanceDaVista;
    alivia(m, d);
    if (!aqui || d > 26) return;
    const t = (this.t += dt);
    if (this.manda) return this.manda(m, dt);
    if (o.jeito === 'atende' || o.jeito === 'olha') {
      m.idle(t);
      // quem atende se vira para quem chega perto
      let alvo = 0;
      if (o.jeito === 'atende' && d < 6) alvo = THREE.MathUtils.euclideanModulo(Math.atan2(dx, dz) - o.yaw + Math.PI, Math.PI * 2) - Math.PI;
      alvo = o.yaw + THREE.MathUtils.clamp(alvo, -1.2, 1.2);
      m.group.rotation.y += (alvo - m.group.rotation.y) * Math.min(1, dt * 4);
      return;
    }
    if (o.jeito === 'joga') {
      // em pé na máquina: uma mão no manche, a outra nos botões
      m.idle(t);
      m.armL.rotation.x = -0.62 + Math.sin(t * 5) * 0.03;
      m.armR.rotation.x = -0.62;
      m.elbowL.rotation.x = -0.72 + Math.sin(t * 6.3) * 0.05;
      m.elbowR.rotation.x = -0.72 + Math.max(0, Math.sin(t * 17)) * 0.06;
      m.spine.rotation.x = 0.1;
      m.head.rotation.set(0.16, Math.sin(t * 0.7) * 0.05, 0);
      return;
    }
    m.senta();
    if (o.jeito === 'digita') {
      m.armL.rotation.x = m.armR.rotation.x = -0.52;
      m.elbowL.rotation.x = -0.95 + Math.sin(t * 9) * 0.03;
      m.elbowR.rotation.x = -0.95 + Math.sin(t * 11 + 1) * 0.03;
      m.head.rotation.x = 0.05 + Math.sin(t * 0.4) * 0.05;
    } else if (o.jeito === 'come') {
      // leva o garfo à boca de vez em quando
      const g = Math.max(0, Math.sin(t * 1.3)) ** 3;
      m.armR.rotation.x = -0.5 - g * 0.45;
      m.elbowR.rotation.x = -0.95 - g * 1.15;
      m.armL.rotation.x = -0.5;
      m.elbowL.rotation.x = -0.95;
      m.head.rotation.x = 0.22 - g * 0.12;
    } else if (o.jeito === 'domino') {
      const g = Math.max(0, Math.sin(t * 0.6)) ** 6;
      m.armL.rotation.x = -0.55;
      m.elbowL.rotation.x = -0.9;
      m.armR.rotation.x = -0.55 - g * 0.35;
      m.elbowR.rotation.x = -0.9 + g * 0.45;
      m.head.rotation.x = 0.2;
      m.head.rotation.y = Math.sin(t * 0.33) * 0.3;
    } else {
      m.head.rotation.y = Math.sin(t * 0.4) * 0.35;
    }
  }
}
