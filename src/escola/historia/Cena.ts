import * as THREE from 'three';
import { CharacterModel, SENTADO, type Look, type Outfit } from '../../player/CharacterModel';
import { FOOT_OFFSET, type Player } from '../../player/Player';
import type { TelaDaConversa } from '../../ui/Conversa';
import { Atleta, vira, type Gesto } from '../esportes/Atleta';
import { LuzDeDentro } from '../../world/city/luz';
import { ALUNOS, FUNCIONARIOS, lookDe, type Gente } from '../elenco';
import { GENTE_DA_RUA } from '../../amizade/jadeRenata';
import { oculos, type Figura, type Turma } from '../Turma';

/** Luz macia do lado da câmera: ninguém conversa com o rosto na sombra. (Só pega em gente: o cenário já tem a luz dele.) */
const REBATE = new LuzDeDentro('#ffeedd', 0, 9, 1.1);
REBATE.pronta = true;

/** Onde a cena acontece: um chão com o meio, o lado para onde a câmera olha e quem guarda as malhas. */
export interface Chao {
  /** Do lugar para o mundo: u para a direita da tela, w para a câmera. */
  meio: THREE.Vector3;
  ry: number;
  raiz: THREE.Object3D;
  /** Quanto dá para afastar a câmera (m). */
  longe: number;
  /** Dentro do ônibus: a câmera fica no corredor, olhando para trás. */
  dentro?: boolean;
}
export type Base = Atleta['base'];
export type Tomada = 'perto' | 'dois' | 'geral' | 'costas';
/** [quem, o que diz, o que faz (gesto, ou `=postura` que fica), tomada]. Sem nome é o narrador. */
export type Fala = [quem: string, diz: string, faz?: string, tomada?: Tomada];
export interface Resposta<H> {
  diz: string;
  detalhe?: string;
  /** Só aparece se valer. */
  se?: (h: H) => boolean;
  faz?: (h: H) => void;
  linhas?: Linhas<H>;
}
export type Linha<H> = Fala | { escolha: Resposta<H>[] } | { faz: (h: H, c: Cena<H>) => void } | { se: (h: H) => boolean; sim: Linhas<H>; nao?: Linhas<H> };
export type Linhas<H> = Linha<H>[] | ((h: H) => Linha<H>[]);
export interface Posto {
  id: string;
  u: number;
  w: number;
  /** Para onde olha (graus: 0 = para a câmera, 90 = direita). Sem isto, olha para o meio. */
  olha?: number;
  base?: Base;
  roupa?: Partial<Outfit>;
  /** Altura de onde pisa ou senta. */
  chao?: number;
}
export interface Roteiro<H> {
  titulo?: string;
  gente: Posto[];
  linhas: Linhas<H>;
  /** Coisas só desta cena (bandeirinhas, palco). */
  monta?: (c: Cena<H>) => void;
}

/** Quem só aparece na história. */
export const DE_FORA: Gente[] = [
  ...GENTE_DA_RUA,
  { id: 'raimundo', nome: 'Seu Raimundo', jeito: 'senhor', turma: 0, look: { skin: '#8f5c3a', rosto: 2, corte: 'raspado', mustache: true, belly: true }, roupa: { shirt: '#d9e4ea', stripe: '#3f6f8a', estampa: 'botoes', shorts: '#3a3a34', calca: true, cap: null, sandal: '#2a1a10' } },
  { id: 'socorro', nome: 'Dona Socorro', jeito: 'senhora', turma: 0, look: { skin: '#c48c62', hair: '#e8e8e8', belly: true, mulher: true, idosa: true, cabelo: 'coque', rosto: 1 }, roupa: { shirt: '#7a3fa0', stripe: '#f28ab0', estampa: 'flores', saia: true, shorts: '#7a3fa0', cap: null, sandal: '#e8d9a6' } },
  { id: 'secretario', nome: 'Doutor Peixoto', jeito: 'senhor', turma: 0, oculos: true, look: { mustache: false, rosto: 3, corte: 'social', belly: true }, roupa: { shirt: '#3a4252', stripe: '#c9a13a', estampa: 'botoes', shorts: '#2b2f3a', calca: true, cap: null, sandal: '#1d1510' } },
];
const COR: Record<string, string> = { eu: '#1f5f9a', jade: '#a8660f', renata: '#b0302a', yara: '#8a2f4a', helena: '#2f5f8a', rogerio: '#3f6f8a', livia: '#1f8f5a', beatriz: '#a0553a', rita: '#8a4a8a', tonhao: '#a8322a', dudu: '#c06a1f', keila: '#7a45a0', wesley: '#2f7a4a', patricia: '#3f6f9f', osvaldo: '#4a5a62', marta: '#7a1f2a', socorro: '#7a3fa0', cadim: '#b3261e', corisco: '#1f4f8f' };
export const quemE = (id: string): Gente | undefined => ALUNOS.find((g) => g.id === id) ?? FUNCIONARIOS.find((g) => g.id === id) ?? DE_FORA.find((g) => g.id === id);

interface Corpo {
  id: string;
  a: Atleta;
  m: CharacterModel;
  f: Figura | null;
  /** O modelo é só desta cena. */
  novo: boolean;
  base: Base;
}
const BASES: Base[] = ['parado', 'fala', 'cruza', 'cabisbaixo', 'maos', 'abraca', 'le', 'banco', 'senta', 'tonto', 'puxa', 'pendura', 'aponta', 'mexe', 'agachado'];

/** Uma cena da história: gente em 3D no lugar, câmera de cinema, falas e respostas. */
export class Cena<H> {
  readonly corpos: Corpo[] = [];
  private coisas: THREE.Object3D[] = [];
  private fila: Linha<H>[];
  private acabou = false;
  private lente: number;
  private vestia: Outfit;
  private quem = '';
  private antes = '';
  private tomada: Tomada = 'geral';
  private t = 0;
  private sumidos: Figura[] = [];

  constructor(
    readonly r: Roteiro<H>,
    readonly chao: Chao,
    private h: H,
    private o: { player: Player; camera: THREE.PerspectiveCamera; tela: TelaDaConversa; turma: Turma | null; origem: { x: number; z: number } | null; fim: () => void; sai?: (respondeu: boolean) => void },
  ) {
    const { player, camera, tela, turma } = o;
    this.lente = camera.fov;
    this.vestia = player.look.outfit;
    this.fila = [...(typeof r.linhas === 'function' ? r.linhas(h) : r.linhas)];
    for (const q of r.gente) this.poe(q);
    // quem estava passando por ali dá licença
    if (turma && o.origem) {
      const x = chao.meio.x - o.origem.x;
      const z = chao.meio.z - o.origem.z;
      for (const f of turma.gente.values()) if (!f.emJogo && f.aqui && Math.hypot(f.x - x, f.z - z) < Math.min(4.2, chao.longe + 0.6)) (f.entraNoJogo(null, false), this.sumidos.push(f));
    }
    r.monta?.(this);
    const eu = this.de('eu')!;
    const pe = player.position.clone();
    player.takePose({
      kind: 'sit', pos: this.em(0, 1.2, 0), yaw: 0, exit: new THREE.Vector3(pe.x, pe.y - FOOT_OFFSET, pe.z),
      cena: () => ({
        poe: (root, modelo, look, dt) => {
          root.position.copy(this.em(eu.a.u, this.altura(eu.a), eu.a.w));
          modelo.rotation.set(0, eu.a.yaw + chao.ry, 0, 'YXZ');
          eu.a.posa(look, dt);
        },
        mira: () => this.em(eu.a.u, 1.2, eu.a.w),
      }),
    });
    tela.abre(r.titulo ?? '', () => this.pula(), () => this.sai());
    this.anda();
    this.poeCorpos(0);
  }

  em(u: number, y: number, w: number): THREE.Vector3 {
    const { meio, ry } = this.chao;
    const [s, c] = [Math.sin(ry), Math.cos(ry)];
    return new THREE.Vector3(meio.x + u * c + w * s, meio.y + y, meio.z - u * s + w * c);
  }
  de(id: string): Corpo | undefined {
    return this.corpos.find((c) => c.id === id);
  }
  /** Uma coisa que só existe nesta cena. */
  coisa<T extends THREE.Object3D>(o: T, u: number, y: number, w: number, ry = 0): T {
    o.position.copy(this.em(u, y, w));
    o.rotation.y = this.chao.ry + ry;
    this.chao.raiz.add(o);
    this.coisas.push(o);
    return o;
  }
  private altura(a: Atleta): number {
    return a.base === 'banco' || a.base === 'senta' ? a.chao - SENTADO : a.y;
  }

  private poe(q: Posto): void {
    const g = quemE(q.id);
    const { player, turma } = this.o;
    const f = turma?.gente.get(q.id) ?? null;
    let m: CharacterModel;
    let novo = false;
    if (q.id === 'eu') {
      m = player.look;
      if (q.roupa) player.look.setOutfit({ ...this.vestia, ...q.roupa });
    } else if (f && g) {
      f.entraNoJogo({ ...lookDe(g).outfit, ...q.roupa });
      m = f.modelo!;
    } else {
      const look: Look = lookDe(g!);
      Object.assign(look.outfit, q.roupa);
      m = new CharacterModel(look);
      if (g!.oculos) {
        const o = oculos();
        o.position.set(0, 0.162, 0.0995);
        m.head.add(o);
      }
      this.chao.raiz.add(m.group);
      novo = true;
    }
    const a = new Atleta(null, g?.nome ?? 'Você', 0, null);
    const olha = q.olha === undefined ? Math.atan2(-q.u, 0.001 - q.w) : (q.olha * Math.PI) / 180;
    a.poe(q.u, q.w, olha);
    a.olha = olha;
    a.chao = q.chao ?? 0;
    a.base = q.base ?? 'parado';
    this.corpos.push({ id: q.id, a, m, f, novo, base: a.base });
  }

  // ------------------------------------------------------------------ as falas

  private linhas(l: Linhas<H> | undefined): Linha<H>[] {
    return l ? (typeof l === 'function' ? l(this.h) : l) : [];
  }
  private anda(): void {
    if (this.acabou) return;
    const l = this.fila.shift();
    if (!l) return this.larga(true);
    if (Array.isArray(l)) return this.diz(l);
    if ('faz' in l) (l.faz(this.h, this), this.anda());
    else if ('se' in l) (this.fila.unshift(...this.linhas(l.se(this.h) ? l.sim : l.nao)), this.anda());
    else {
      const op = l.escolha.filter((q) => !q.se || q.se(this.h));
      this.calou();
      this.tomada = 'dois';
      this.o.tela.pergunta(op, (i) => {
        const q = op[i];
        this.respondeu = true;
        q.faz?.(this.h);
        this.fila.unshift(...this.linhas(q.linhas));
        // a resposta do jogador aparece na boca dele (se já não vier escrita)
        if (!/^\(/.test(q.diz)) this.diz(['eu', q.diz.replace(/^"|"$/g, '')]);
        else this.anda();
      });
    }
  }
  private calou(): void {
    for (const c of this.corpos) (c.a.falando = false), c.a.base === 'fala' && (c.a.base = c.base);
  }
  private diz([quem, texto, faz, tomada]: Fala): void {
    this.calou();
    const c = this.de(quem);
    if (c) {
      if (faz?.startsWith('=')) c.base = c.a.base = faz.slice(1) as Base;
      else if (faz) c.a.faz(faz as Gesto);
      if (c.a.base === 'parado') c.a.base = 'fala';
      c.a.falando = true;
      if (this.quem !== quem) this.antes = this.quem;
      this.quem = quem;
      // quem fala se vira para quem ouve, e você olha para quem fala
      const o = this.ouvinte(c);
      const fixo = (q: Corpo) => this.chao.dentro || ['agachado', 'senta', 'abraca', 'tonto', 'aponta'].includes(q.a.base);
      if (o && !fixo(c)) c.a.olha = Math.atan2(o.a.u - c.a.u, o.a.w - c.a.w);
      const eu = this.de('eu');
      if (eu && eu !== c && !fixo(eu)) eu.a.olha = Math.atan2(c.a.u - eu.a.u, c.a.w - eu.a.w);
    }
    this.tomada = tomada ?? (c ? 'perto' : 'geral');
    this.t = 0;
    this.corte = true;
    this.o.tela.fala(c || !quem ? (quem === 'eu' ? 'Você' : (c?.a.nome ?? '')) : quem, COR[quem] ?? '#5a5348', texto, () => this.anda());
  }
  /** Com quem esta pessoa está falando: quem falou antes, se está perto; senão, a pessoa mais perto. */
  private ouvinte(c: Corpo): Corpo | undefined {
    const antes = this.de(this.antes);
    if (antes && antes !== c && antes.a.longe(c.a) < 2.3) return antes;
    return this.corpos.filter((q) => q !== c).sort((a, b) => a.a.longe(c.a) - b.a.longe(c.a))[0];
  }
  private corte = true;
  /** Vai direto para a próxima resposta (ou para o fim). */
  private pula(): void {
    for (let n = 0; n < 200 && this.fila.length && !this.acabou; n++) {
      const l = this.fila[0];
      if (!Array.isArray(l) && 'escolha' in l) break;
      this.fila.shift();
      if (Array.isArray(l)) {
        const c = this.de(l[0]);
        if (c && l[2]?.startsWith('=')) c.base = c.a.base = l[2].slice(1) as Base;
        // (a última fala antes da pergunta fica escrita)
        const q = this.fila[0];
        if (q && !Array.isArray(q) && 'escolha' in q) this.diz(l);
      } else if ('faz' in l) l.faz(this.h, this);
      else if ('se' in l) this.fila.unshift(...this.linhas(l.se(this.h) ? l.sim : l.nao));
    }
    this.anda();
  }

  /** Já escolheu alguma resposta? */
  private respondeu = false;
  /**
   * Fecha agora. Quem já deu a última resposta não perde o que escolheu: a cena conta como vista. Antes disso ela não
   * aconteceu, e quem abriu decide como desfazer (`sai`).
   */
  private sai(): void {
    if (this.acabou) return;
    for (let n = 0; this.respondeu && n < 200; n++) {
      const l = this.fila[0];
      if (!l) return this.larga(true);
      if (!Array.isArray(l) && 'escolha' in l) break;
      this.fila.shift();
      if (Array.isArray(l)) continue;
      if ('faz' in l) l.faz(this.h, this);
      else if ('se' in l) this.fila.unshift(...this.linhas(l.se(this.h) ? l.sim : l.nao));
    }
    this.larga(false);
    this.o.sai?.(this.respondeu);
  }

  /** Muda alguém de lugar ou de postura no meio da cena. */
  move(id: string, o: { u?: number; w?: number; olha?: number; base?: Base; vai?: boolean }): void {
    let c = this.de(id);
    if (!c) {
      // entrou agora na conversa
      this.poe({ id, u: o.u ?? 1.5, w: o.w ?? 0, olha: o.olha, base: o.base });
      c = this.de(id)!;
      return;
    }
    if (o.base) c.base = c.a.base = o.base;
    if (o.olha !== undefined) c.a.olha = (o.olha * Math.PI) / 180;
    if (o.u === undefined && o.w === undefined) return;
    if (o.vai) (c as Corpo & { alvo?: [number, number] }).alvo = [o.u ?? c.a.u, o.w ?? c.a.w];
    else (c.a.u = o.u ?? c.a.u), (c.a.w = o.w ?? c.a.w);
  }

  // ------------------------------------------------------------------ a cada quadro

  update(dt: number): void {
    if (this.acabou) return;
    this.t += dt;
    this.o.tela.update(dt);
    for (const c of this.corpos) {
      const alvo = (c as Corpo & { alvo?: [number, number] }).alvo;
      if (alvo) c.a.vai(alvo[0], alvo[1], 1.5) < 0.12 && ((c.a.qu = c.a.qw = 0), delete (c as { alvo?: unknown }).alvo);
      // quem ouve olha para quem fala (sem girar o corpo todo)
      c.a.passo(Math.min(0.05, dt));
    }
    this.poeCorpos(dt);
  }
  private poeCorpos(dt: number): void {
    // a boca mexe enquanto o texto vai aparecendo
    if (this.o.tela.falando) this.de(this.quem)?.m.fala(0.12);
    for (const c of this.corpos) {
      if (c.id === 'eu') continue;
      if (c.f && this.o.origem) {
        const q = this.em(c.a.u, 0, c.a.w);
        [c.f.x, c.f.z] = [q.x - this.o.origem.x, q.z - this.o.origem.z];
      }
      const g = c.m.group;
      g.visible = true;
      g.position.copy(this.em(c.a.u, this.altura(c.a), c.a.w));
      g.rotation.set(0, c.a.yaw + this.chao.ry, 0, 'YXZ');
      if (!dt) continue;
      c.a.posa(c.m, dt);
      const s = this.de(this.quem);
      if (s && s !== c && !['banco', 'abraca', 'pendura', 'tonto', 'cabisbaixo'].includes(c.a.base)) c.m.head.rotation.y = Math.max(-0.9, Math.min(0.9, vira(Math.atan2(s.a.u - c.a.u, s.a.w - c.a.w) - c.a.yaw))) * 0.8;
    }
  }

  private pos = new THREE.Vector3();
  private alvo = new THREE.Vector3();
  camera(c: THREE.PerspectiveCamera, dt: number): void {
    if (this.acabou) return;
    const emPe = c.aspect < 1;
    const s = this.de(this.quem);
    const { longe } = this.chao;
    let [pu, py, pw, au, ay, aw, lente] = [0, 1.7, Math.min(longe, this.corpos.length > 2 ? 4.4 : 3.1), 0, 1.15, 0, 46];
    const outro = s && this.ouvinte(s);
    if (this.tomada === 'perto' && s && outro) {
      // por cima do ombro de quem ouve, do lado da câmera
      const d = Math.max(0.3, s.a.longe(outro.a));
      const [du, dw] = [(outro.a.u - s.a.u) / d, (outro.a.w - s.a.w) / d];
      const lado = du >= 0 ? 1 : -1;
      const [su, sw] = [-dw * lado, du * lado];
      const k = Math.min(1.5, d * 0.95 + 0.25);
      const senta = s.a.base === 'banco' || s.a.base === 'senta';
      const alto = senta ? 1.18 + s.a.chao - 0.45 : 1.5;
      [pu, py, pw] = [s.a.u + du * k + su * 0.62, alto + 0.08, s.a.w + dw * k + sw * 0.62];
      [au, ay, aw] = [s.a.u + su * 0.08, alto - (emPe ? 0.22 : 0.17), s.a.w + sw * 0.08];
      lente = 40;
    } else if (this.tomada === 'dois' && s) {
      const m = outro ?? s;
      [au, aw, ay] = [(s.a.u + m.a.u) / 2, (s.a.w + m.a.w) / 2, s.a.base === 'banco' ? 0.95 : 1.18];
      [pu, py, pw] = [au + 0.25, ay + 0.32, aw + Math.min(longe, 2.5)];
      lente = 44;
    } else if (this.tomada === 'costas') [pu, py, pw, au, ay, aw, lente] = [0.9, 1.9, Math.min(longe, 3.2), 0, 1.3, -6, 48];
    if (this.chao.dentro) {
      const m = this.tomada === 'perto' ? s : null;
      [pu, py, pw, au, ay, aw, lente] = m ? [-m.a.u * 0.2, 1.98, m.a.w - 0.95, m.a.u, 1.84, m.a.w, 50] : [0, 2.35, -2.75, 0, 1.75, -0.6, 48];
    }
    // (um passo de leve para a frente enquanto se fala)
    const k = Math.min(1, this.t / 8) * 0.07;
    const p = this.em(pu + (au - pu) * k, py, pw + (aw - pw) * k);
    const a = this.em(au, ay, aw);
    const f = this.corte ? 1 : 1 - Math.exp(-dt * 5);
    this.corte = false;
    this.pos.lerp(p, f);
    this.alvo.lerp(a, f);
    c.position.copy(this.pos);
    c.lookAt(this.alvo);
    const q = emPe ? Math.min(80, lente * 1.45) : lente;
    if (c.fov !== q) (c.fov = q), c.updateProjectionMatrix();
    c.updateMatrixWorld();
    REBATE.position.copy(this.pos).y += 0.35;
    REBATE.intensity = this.chao.dentro ? 2.2 : 3 * Math.max(1, this.pos.distanceTo(this.alvo));
  }

  larga(avisa: boolean): void {
    if (this.acabou) return;
    this.acabou = true;
    REBATE.intensity = 0;
    const { player, camera, tela } = this.o;
    tela.fecha();
    for (const o of this.coisas) {
      o.removeFromParent();
      o.traverse((q) => {
        if (!(q instanceof THREE.Mesh)) return;
        q.geometry.dispose();
        (q.material as THREE.Material).dispose();
      });
    }
    for (const c of this.corpos) {
      if (c.novo) (c.m.group.removeFromParent(), c.m.descarta());
      if (c.f) (c.f.saiDoJogo(), c.f.trocou(), c.f.retoma());
    }
    for (const f of this.sumidos) f.saiDoJogo();
    player.look.setOutfit(this.vestia);
    player.standUp();
    camera.fov = this.lente;
    camera.updateProjectionMatrix();
    if (avisa) this.o.fim();
  }
}
export { BASES };
