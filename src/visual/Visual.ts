import * as THREE from 'three';
import type { Input } from '../core/Input';
import { CAMERA_VE } from '../core/Physics';
import type { PoseAnchor } from '../player/Player';
import { CharacterModel, MEU_JEITO, ROUPAS, type Aparencia, type Look, type Outfit } from '../player/CharacterModel';
import { Mao } from '../comer/Mao';
import type { Cinema } from '../ui/Cinema';
import { TelaDoVisual, type Aba } from '../ui/TelaDoVisual';
import type { Pessoa } from '../world/comercio/gente';
import { ocupado, type LojaCtx } from '../world/comercio/util';
import type { Crime } from '../crime/Crime';
import { Miniaturas } from './Miniaturas';
import { Fios, Provador, capa, maquina, pincel, tesoura } from './Tesoura';
import { BARBAS, CORES_DO_SALAO, CORTES_DO_SALAO, NOME_DA_PARTE, PECAS, barbaDe, calcadoDaCor, corDe, corDoCalcado, corteDe, meu, peca, pecasDe, type OpcaoDoSalao, type Parte, type Pecas } from './pecas';

type V = THREE.Vector3;
type Ctx = LojaCtx & { crime?: Crime };
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const suave = (t: number) => t * t * (3 - 2 * t);

/** Onde se escolhe: a cadeira do salão ou o chão da loja. */
export interface LugarDoVisual {
  titulo: string;
  dono: string;
  raiz: THREE.Object3D;
  /** Altura do piso. */
  chao: number;
  /** O assento da cadeira, ou onde fica em pé. */
  pos: V;
  yaw: number;
}
interface MundoDoVisual {
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  cinema: Cinema;
  ocupado: () => boolean;
}

const LAVAR = 200;
/** Os três serviços do salão (o tempo que levam, em minutos). */
const SALAO: Record<string, { nome: string; opcoes: OpcaoDoSalao[]; min: number; agora: (a: Aparencia) => string }> = {
  corte: { nome: 'Corte', opcoes: CORTES_DO_SALAO, min: 30, agora: corteDe },
  cor: { nome: 'Cor', opcoes: CORES_DO_SALAO, min: 60, agora: corDe },
  barba: { nome: 'Barba', opcoes: BARBAS, min: 15, agora: barbaDe },
};
/** Para onde a câmera olha em cada aba: altura (em pé), distância e subida. */
const VISTA: Record<string, [y: number, dist: number, alto: number]> = { topo: [1.12, 2.5, 0.18], baixo: [0.8, 2.6, 0.2], pe: [0.32, 1.7, 0.45], cabeca: [1.5, 1.35, 0.08] };

/** Salão e lojas de roupa: experimenta com o personagem vivo na frente, paga e vê a cena curta. */
export class Visual {
  private m!: MundoDoVisual;
  private tela = new TelaDoVisual();
  private minis!: Miniaturas;
  private s: Sessao | null = null;
  private lente: { fov: number; near: number } | null = null;

  constructor(private pega: () => Ctx) {}
  get ctx(): Ctx {
    return this.pega();
  }
  liga(m: MundoDoVisual): void {
    this.m = m;
    this.minis = new Miniaturas(m.renderer);
    const { look } = this.ctx.player;
    meu.calcado = () => calcadoDaCor((meu.prova?.aparencia ?? look.aparencia).calcado);
    this.ctx.salvo.parte('visual', { guarda: () => meu.guarda(), volta: (d) => meu.volta(d, look) }, { importante: true });
  }

  /** Escolhendo na tela (o mouse fica solto e o jogo espera). */
  get escolhendo(): boolean {
    return this.tela.aberta;
  }
  get filmando(): boolean {
    return !!this.s;
  }

  private podeAbrir(): boolean {
    const { ctx } = this;
    const nao = ctx.crime?.nivel ? 'Com a polícia atrás de você, agora não dá.' : this.s || ocupado() || this.m.ocupado() ? 'Agora não dá: termine primeiro o que está fazendo.' : '';
    if (nao) ctx.hud.toast(nao, 4);
    return !nao;
  }
  /** Cabelo e barba, sentado na cadeira. `quem` corta. */
  salao(l: LugarDoVisual, quem?: Pessoa): void {
    if (this.podeAbrir()) this.s = new NoSalao(this, l, quem);
  }
  /** Roupa. `partes`: o que esta loja vende; `casa`: só o que já é dele, sem pagar. */
  loja(l: LugarDoVisual, partes: Parte[] = ['topo', 'baixo', 'pe', 'cabeca'], casa = false): void {
    if (!this.podeAbrir()) return;
    if (!ROUPAS.includes(this.ctx.player.look.outfit)) return this.ctx.hud.toast('Tire o uniforme primeiro: termine o turno.', 4);
    this.s = new NaLoja(this, l, partes, casa);
  }

  get mundo(): MundoDoVisual {
    return this.m;
  }
  get painel(): TelaDoVisual {
    return this.tela;
  }
  get fotos(): Miniaturas {
    return this.minis;
  }
  acabou(): void {
    this.s = null;
    this.tela.fecha();
    this.minis.descarta();
  }

  /** Depois da câmera do jogo. Diz se mexeu nela. */
  camera(dt: number): boolean {
    const c = this.m?.camera;
    if (this.s) {
      this.lente ??= { fov: c.fov, near: c.near };
      this.s.corpo(dt);
      this.s?.camera(c, dt);
      return true;
    }
    if (!this.lente) return false;
    [c.fov, c.near] = [this.lente.fov, this.lente.near];
    this.lente = null;
    c.clearViewOffset();
    c.updateProjectionMatrix();
    return true;
  }
  update(dt: number, input: Input): void {
    if (!this.s) return;
    if (input.apertou('Escape') || (!this.escolhendo && ['Space', 'Enter', 'KeyE'].some((k) => input.apertou(k)))) this.s.larga();
    this.s?.update(dt);
  }
}

/** O que o salão e a loja têm em comum: provar, girar, a câmera, pagar uma vez só e desfazer. */
abstract class Sessao {
  protected t = 0;
  protected cena = false;
  protected giro = 0.35;
  private quer = 0.35;
  private olho = v();
  private alvo = v();
  private primeira = true;
  private fila: [string, string][] = [];
  protected abstract vista(): { alvo: V; dist: number; alto: number; fov: number };
  abstract corpo(dt: number): void;
  protected abstract monta(): Look;
  protected abstract jeitoCom(aba: string, id: string): Look;
  protected abstract continua(): boolean;
  protected abstract cenaAnda(dt: number): void;
  protected abstract fim(pagou: boolean): void;

  constructor(protected g: Visual, protected l: LugarDoVisual) {
    const { look } = g.ctx.player;
    meu.prova = { aparencia: look.aparencia, roupa: look.outfit };
    // (um pouco mais de claridade no personagem, para o cabelo escuro aparecer dentro da loja)
    look.mesh.material.color.setScalar(1.4);
  }

  protected abre(abas: Aba[], o: { escolhida: (aba: string) => string; escolhe: (aba: string, id: string) => void; total: () => number; paga: () => void; botao: string; dica: string; extra?: { nome: string; preco: number; ligado: () => boolean; troca: () => void } }): void {
    const { g } = this;
    g.painel.abre({
      titulo: this.l.titulo, abas, bolso: () => g.ctx.wallet.cents,
      ...o,
      dica: meu.viu ? o.dica : 'Toque numa foto para experimentar. Arraste para girar. Só paga no botão amarelo; “Sair” volta como estava.',
      aba: (id) => (this.fila = abas.find((a) => a.id === id)!.opcoes.filter((q) => g.painel.semFoto(id, q.id)).map((q) => [id, q.id])),
      gira: (r) => (this.quer += r),
      sai: () => this.larga(),
    });
    meu.viu = true;
  }
  /** Sair, ou pular a cena depois de pagar. */
  larga(): void {
    this.fecha(this.cena);
  }
  protected comeca(): void {
    this.cena = true;
    this.t = 0;
    this.g.painel.fecha();
    this.g.mundo.cinema.abre(() => this.larga());
  }
  protected fecha(pagou: boolean): void {
    const { player } = this.g.ctx;
    const p = meu.prova!;
    player.look.mesh.material.color.setScalar(1);
    if (!pagou) {
      player.look.mudaAparencia(p.aparencia);
      meu.veste(meu.pecas);
      player.look.setOutfit(p.roupa);
    }
    meu.prova = null;
    if (this.cena) this.g.mundo.cinema.fecha();
    this.fim(pagou);
    this.g.acabou();
  }

  update(dt: number): void {
    // levaram o personagem daqui (desmaiou, foi preso): sem pagar, volta como estava
    if (!this.continua()) return this.fecha(this.cena);
    this.t += dt;
    if (this.cena) return this.cenaAnda(dt);
    const f = this.fila.shift();
    if (f) this.g.painel.foto(f[0], f[1], this.g.fotos.tira(this.jeitoCom(...f), f[0]));
  }

  camera(c: THREE.PerspectiveCamera, dt: number): void {
    const { alvo, dist, alto, fov } = this.vista();
    this.giro += (this.quer - this.giro) * Math.min(1, dt * 9);
    const a = this.l.yaw + this.anguloDaCamera();
    const d = v(Math.sin(a) * dist, alto, Math.cos(a) * dist);
    const len = d.length();
    d.divideScalar(len);
    const { R, world } = this.g.ctx.b.physics;
    const eu = this.g.ctx.player.collider.handle;
    const bate = world.castRay(new R.Ray(alvo, d), len + 0.15, false, R.QueryFilterFlags.EXCLUDE_SENSORS, CAMERA_VE, undefined, undefined, (q) => q.isEnabled() && q.handle !== eu);
    const olho = alvo.clone().addScaledVector(d, bate ? Math.max(0.3, bate.timeOfImpact - 0.12) : len);
    const k = this.primeira ? 1 : Math.min(1, dt * 7);
    this.primeira = false;
    this.olho.lerp(olho, k);
    this.alvo.lerp(alvo, k);
    c.position.copy(this.olho);
    c.lookAt(this.alvo);
    c.near = 0.06;
    c.fov = c.aspect < 1 ? Math.min(75, fov * 1.7) : fov;
    // o personagem fica no meio do que a tela deixa livre
    const q = this.g.painel.caixa;
    const [w, h] = [innerWidth, innerHeight];
    if (q && q.width < w * 0.9) c.setViewOffset(w, h, q.width / 2, 0, w, h);
    else if (q) c.setViewOffset(w, h, 0, q.height / 2, w, h);
    else c.clearViewOffset();
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
  }
  protected anguloDaCamera(): number {
    return this.giro;
  }
}

// ------------------------------------------------------------------ salão

const DURA = 5.6;
class NoSalao extends Sessao {
  private ancora: PoseAnchor;
  private capa = capa();
  private antes: Aparencia;
  private lava = false;
  private barbeiro: CharacterModel | null = null;
  private ferro = new THREE.Group();
  private mao: Mao | null = null;
  private corta: ((k: number) => void) | null = null;
  private fios: Fios | null = null;
  private trocou = false;
  private novo!: Aparencia;
  private som = 0;
  private servico = '';
  private abas: Aba[];
  private relogio = 0;

  constructor(g: Visual, l: LugarDoVisual, private quem?: Pessoa) {
    super(g, l);
    const { player, ix } = g.ctx;
    this.antes = player.look.aparencia;
    const f = v(Math.sin(l.yaw), 0, Math.cos(l.yaw));
    const jaSentado = player.anchor?.kind === 'sit' && player.anchor.pos.distanceTo(l.pos) < 0.05;
    this.ancora = jaSentado ? player.anchor! : { kind: 'sit', pos: l.pos, yaw: l.yaw, exit: l.pos.clone().addScaledVector(f, -0.85).setY(l.chao + 0.03), onExit: () => (ix.locked = null) };
    if (!jaSentado) player.takePose(this.ancora);
    player.look.group.add(this.capa);
    // na cadeira, sem boné
    player.look.mudaAparencia({ semBone: true });
    this.abas = Object.entries(SALAO).map(([id, s]) => ({ id, nome: s.nome, opcoes: s.opcoes.map(({ id: i, nome, preco }) => ({ id: i, nome, preco })) }));
    this.abre(this.abas, {
      dica: `${l.dono}: "Vai ser o quê hoje?"`, botao: 'Escolha um corte',
      escolhida: (a) => SALAO[a].agora(player.look.aparencia),
      escolhe: (a, id) => {
        const o = SALAO[a].opcoes.find((q) => q.id === id)!;
        // (tocar no que já tinha volta como estava)
        const era = SALAO[a].agora(this.antes) === id;
        player.look.mudaAparencia(era ? this.volta(a) : o.muda);
        if (a === 'cor') this.fotosVelhas('corte', 'barba');
        g.painel.diz(`${o.nome}: ${era ? 'como já está.' : 'olha aí no espelho!'}`);
      },
      total: () => this.mudou().reduce((n, [, o]) => n + o.preco, this.lava ? LAVAR : 0),
      extra: { nome: 'Lavar', preco: LAVAR, ligado: () => this.lava, troca: () => (this.lava = !this.lava) },
      paga: () => this.paga(),
    });
  }
  private fotosVelhas(...quais: string[]): void {
    for (const a of quais) this.g.painel.esquece(a);
  }
  private volta(a: string): Partial<Aparencia> {
    const { hair, corte, mechas, barba, fio, mustache } = this.antes;
    return a === 'corte' ? { corte } : a === 'cor' ? { hair, mechas, fio } : { barba, mustache };
  }
  private mudou(): [string, OpcaoDoSalao][] {
    const a = this.g.ctx.player.look.aparencia;
    return Object.entries(SALAO).flatMap(([k, s]) => (s.agora(a) === s.agora(this.antes) ? [] : [[k, s.opcoes.find((o) => o.id === s.agora(a))!] as [string, OpcaoDoSalao]]));
  }
  protected monta(): Look {
    return { ...this.g.ctx.player.look.jeito, semBone: true };
  }
  protected jeitoCom(aba: string, id: string): Look {
    return { ...this.monta(), ...SALAO[aba].opcoes.find((o) => o.id === id)!.muda, semBone: true };
  }
  protected vista() {
    const { look } = this.g.ctx.player;
    look.group.updateWorldMatrix(true, true);
    const alvo = look.head.localToWorld(v(0, 0.13, 0.02));
    if (this.cena) return { alvo: alvo.add(v(0, -0.07, 0)), dist: 1.55, alto: 0.24, fov: 40 };
    return { alvo, dist: this.g.painel.aba === 'barba' ? 0.72 : 0.86, alto: this.g.painel.aba === 'barba' ? 0.02 : 0.12, fov: 36 };
  }
  protected anguloDaCamera(): number {
    return this.cena ? -0.98 + this.t * 0.06 : this.giro;
  }
  protected continua(): boolean {
    return this.g.ctx.player.anchor === this.ancora;
  }

  private paga(): void {
    const { ctx } = this.g;
    const { player, wallet } = ctx;
    const m = this.mudou();
    const total = m.reduce((n, [, o]) => n + o.preco, this.lava ? LAVAR : 0);
    if (!total) return this.g.painel.diz('Escolha um corte, uma cor ou a barba primeiro.');
    if (this.cena || !wallet.pay(total)) return this.g.painel.diz('Tá faltando dinheiro pra esse.');
    this.novo = player.look.aparencia;
    // pago: é isto que fica salvo, mesmo fechando o jogo no meio da cena
    meu.prova!.aparencia = this.novo;
    const so = m.map(([k]) => k);
    this.servico = !so.length ? 'lava' : so.includes('corte') ? (['raspado', 'degrade', 'moicano'].includes(this.novo.corte ?? '') ? 'maquina' : 'tesoura') : so[0] === 'cor' ? 'cor' : 'barba';
    ctx.needs?.add('higiene', this.lava ? 25 : 6);
    if (so.length) ctx.needs?.add('diversao', 10);
    ctx.clock.advance(so.reduce((n, k) => n + SALAO[k].min, this.lava ? 15 : 0));
    // a cena começa com o cabelo de antes
    player.look.mudaAparencia({ ...this.antes, semBone: true });
    this.comeca();
    this.g.mundo.cinema.fala({ tesoura: 'Tesoura na mão...', maquina: 'Passando a máquina...', cor: 'Passando a tinta...', barba: 'Navalha na régua...', lava: 'Lavando a cabeça...' }[this.servico]!);
    this.chama();
  }
  private chama(): void {
    const { l } = this;
    const look = this.quem?.o.look() ?? { skin: '#a06a44', hair: '#1a1410', outfit: { name: 'barbeiro', shirt: '#f4f4f0', stripe: '#d8d8d0', shorts: '#2f3a55', cap: null, estampa: 'botoes' as const, calca: true, sandal: '#1d1d1d' } };
    // (um só: quem estava parado ali sai de cena)
    if (this.quem) this.quem.manda = (m) => void (m.group.visible = false);
    this.barbeiro = new CharacterModel(look);
    l.raiz.add(this.barbeiro.group);
    if (this.servico === 'tesoura') {
      const t = tesoura();
      this.corta = t.abre;
      this.ferro.add(t.g);
    } else if (this.servico === 'cor') this.ferro.add(pincel(this.novo.hair ?? '#333333'));
    else if (this.servico !== 'lava') this.ferro.add(maquina(this.servico === 'barba'));
    // (as ferramentas apontam para +z; o cabo, na mão, é o eixo x)
    for (const o of this.ferro.children) o.rotation.y = Math.PI / 2;
    this.barbeiro.group.add(this.ferro);
    this.fios = new Fios(this.servico === 'barba' ? (this.antes.fio ?? this.antes.hair) : this.antes.hair);
    if (this.servico === 'lava' || this.servico === 'cor') this.fios.malha.visible = false;
    l.raiz.add(this.fios.malha);
  }

  corpo(dt: number): void {
    const { look } = this.g.ctx.player;
    this.relogio += dt;
    look.pose('senta', dt, () => look.senta());
    // parado, olhando para o espelho; as mãos embaixo da capa
    look.head.rotation.set(this.cena && this.servico !== 'barba' ? 0.16 : -0.02, this.cena ? 0.1 * Math.sin(this.t * 1.1) : 0, 0);
    if (!this.cena || !this.barbeiro) return;
    const { barbeiro: b, l, t } = this;
    // anda de um lado para o outro por trás da cadeira
    const a = l.yaw + Math.PI + 0.5 * Math.cos((t / DURA) * Math.PI);
    const cabeca = look.head.localToWorld(v(0, 0.13, 0));
    const antes = b.group.position.clone();
    b.group.position.set(cabeca.x + Math.sin(a) * 0.55, l.chao, cabeca.z + Math.cos(a) * 0.55);
    b.group.rotation.y = Math.atan2(cabeca.x - b.group.position.x, cabeca.z - b.group.position.z);
    const d = this.t < 0.05 ? 0 : antes.distanceTo(b.group.position);
    if (d > 0.0004) b.pose('anda', dt, () => b.anda(d, 0.5));
    else b.pose('parado', dt, () => b.idle(this.relogio));
    b.spine.rotation.x = 0.12;
    b.head.rotation.set(0.32, 0, 0);
    b.group.updateMatrixWorld(true);
    const alvo = b.group.worldToLocal(cabeca.clone());
    const rapido = this.servico === 'tesoura' ? 5 : this.servico === 'cor' ? 3 : 2.2;
    const passo = Math.sin(t * rapido);
    const barba = this.servico === 'barba';
    // ferramenta na mão direita (x negativo), rente ao cabelo; a outra segura a cabeça
    const ponta = barba ? alvo.clone().add(v(-0.075, -0.1 + 0.03 * passo, -0.02)) : alvo.clone().add(v(-0.085 - 0.02 * passo, 0.06 + 0.06 * Math.sin(t * 1.7), -0.05 + 0.05 * passo));
    const outra = this.servico === 'lava' ? alvo.clone().add(v(0.1, 0.08 + 0.03 * Math.sin(t * 9), -0.04)) : alvo.clone().add(v(0.115, barba ? 0.0 : 0.09, -0.05));
    if (this.servico === 'lava') b.pega(outra.toArray(), alvo.clone().add(v(-0.1, 0.08 - 0.03 * Math.sin(t * 9), -0.04)).toArray());
    else {
      b.pega(outra.toArray(), null);
      const d = v(0.5, -0.25, 0.8).normalize();
      this.ferro.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(d, v(0, 1, 0).addScaledVector(d, -d.y).normalize(), v().crossVectors(d, v(0, 1, 0)).normalize()));
      this.ferro.position.copy(ponta).addScaledVector(d, -0.075);
      this.mao ??= new Mao(b, { sobe: this.ferro, modo: 'talher' }, this.ferro.quaternion.clone(), this.servico === 'maquina' ? -0.03 : -0.05);
      this.mao.tick(1);
    }
    this.corta?.(0.5 + 0.5 * Math.sin(t * 16));
    if (this.fios?.malha.visible && t < DURA - 1 && Math.random() < dt * 9) this.fios.solta(l.raiz.worldToLocal(b.group.localToWorld(ponta.clone())));
    this.fios?.tick(dt, l.chao - l.raiz.getWorldPosition(v()).y);
  }
  protected cenaAnda(dt: number): void {
    const { audio, player } = this.g.ctx;
    if ((this.som -= dt) <= 0 && this.t < DURA - 0.8) {
      this.som = this.servico === 'tesoura' ? 0.39 : this.servico === 'maquina' ? 0.11 : 0.7;
      audio.oneShot('click', player.feet());
    }
    if (!this.trocou && this.t > DURA * 0.56) {
      this.trocou = true;
      player.look.mudaAparencia({ ...this.novo, semBone: true });
    }
    if (this.t > DURA) this.fecha(true);
  }
  protected fim(pagou: boolean): void {
    const { player, hud } = this.g.ctx;
    this.capa.removeFromParent();
    this.capa.geometry.dispose();
    this.mao?.larga();
    this.barbeiro?.group.removeFromParent();
    this.barbeiro?.descarta();
    this.fios?.malha.removeFromParent();
    this.fios?.malha.dispose();
    if (this.quem) this.quem.manda = null;
    if (pagou) {
      player.look.mudaAparencia(this.novo);
      hud.toast(`${this.l.dono}: "${this.servico === 'lava' ? 'Cheiroso e fresquinho!' : 'Prontinho! Ficou no jeito, viu?'}"`, 4);
    }
    if (player.anchor === this.ancora) player.standUp();
  }
}

// ------------------------------------------------------------------ roupa

const TROCA = 4.4;
class NaLoja extends Sessao {
  private pecas: Pecas;
  private provador: Provador | null = null;
  private velho: Outfit;
  private t2 = Math.random() * 9;
  private abas: Aba[];
  private vestiu = false;

  constructor(g: Visual, l: LugarDoVisual, partes: Parte[], private casa: boolean) {
    super(g, l);
    const { player } = g.ctx;
    this.velho = { ...player.look.outfit };
    this.pecas = pecasDe(player.look.outfit, player.look.aparencia.calcado);
    if (player.look.aparencia.semBone) this.pecas.cabeca = 'nada';
    this.poe();
    if (!casa && partes.includes('topo')) {
      this.provador = new Provador();
      this.provador.g.position.copy(l.pos);
      this.provador.g.rotation.y = l.yaw;
      l.raiz.add(this.provador.g);
    }
    this.abas = partes.map((id) => ({ id, nome: NOME_DA_PARTE[id], opcoes: PECAS[id].filter((q) => !casa || meu.tem(id, q.id)).map((q) => ({ id: q.id, nome: q.nome, preco: meu.tem(id, q.id) ? 0 : q.preco })) }));
    this.abre(this.abas, {
      dica: casa ? 'Suas roupas. Toque para vestir.' : `${l.dono}: "Pode provar! Só paga o que levar."`, botao: casa ? 'Vestir' : 'Sair vestido assim',
      escolhida: (a) => this.pecas[a as Parte],
      escolhe: (a, id) => {
        this.pecas[a as Parte] = id;
        this.prova();
        g.painel.diz(`${peca(a as Parte, id).nome}${meu.tem(a as Parte, id) ? ': já é sua.' : '. Gire para ver atrás.'}`);
      },
      total: () => this.novas().reduce((n, [p, id]) => n + peca(p, id).preco, 0),
      paga: () => this.paga(),
    });
  }
  /** Fica em pé no lugar, virado para a câmera. */
  private poe(): void {
    const { player } = this.g.ctx;
    player.standUp();
    player.teleport(this.l.pos.clone().setY(this.l.chao + 0.92));
    player.facing = this.l.yaw;
  }
  private novas(): [Parte, string][] {
    return (Object.entries(this.pecas) as [Parte, string][]).filter(([p, id]) => !meu.tem(p, id));
  }
  private prova(): void {
    const { look } = this.g.ctx.player;
    look.mudaAparencia({ semBone: false });
    look.setOutfit(meu.veste(this.pecas));
  }
  protected monta(): Look {
    return this.g.ctx.player.look.jeito;
  }
  protected jeitoCom(aba: string, id: string): Look {
    // (a roupa da prova é uma só: monta esta, copia e devolve)
    const outfit = { ...meu.veste({ ...this.pecas, [aba]: id }) };
    meu.veste(this.pecas);
    return { ...this.monta(), outfit, semBone: false };
  }
  protected vista() {
    const [y, dist, alto] = this.cena ? [1.0, 2.7, 0.2] : VISTA[this.g.painel.aba];
    return { alvo: this.l.pos.clone().setY(this.l.chao + y), dist, alto, fov: 44 };
  }
  protected anguloDaCamera(): number {
    return 0;
  }
  protected continua(): boolean {
    const { player } = this.g.ctx;
    const p = player.feet();
    return !player.anchor && Math.hypot(p.x - this.l.pos.x, p.z - this.l.pos.z) < 0.6 && Math.abs(p.y - this.l.chao) < 1;
  }

  private paga(): void {
    const { ctx } = this.g;
    const n = this.novas();
    const total = n.reduce((s, [p, id]) => s + peca(p, id).preco, 0);
    if (this.cena || (total && !ctx.wallet.pay(total))) return this.g.painel.diz('Tá faltando dinheiro pra essa.');
    // pago: as peças já são dele e é esta roupa que fica salva
    for (const [, id] of n) meu.compra(id);
    meu.pecas = { ...this.pecas };
    meu.montou = true;
    const outfit = meu.veste(meu.pecas);
    const { look } = ctx.player;
    meu.prova = { aparencia: { ...look.aparencia, semBone: false, calcado: corDoCalcado(this.pecas.pe) ?? look.aparencia.calcado }, roupa: outfit };
    if (total) {
      ctx.needs?.add('diversao', 12);
      ctx.clock.advance(10);
    }
    this.comprou = n.length;
    if (!this.provador || !total) return this.fecha(true);
    // entra no provador com a roupa de antes
    look.setOutfit(this.velho);
    this.comeca();
    this.g.mundo.cinema.fala('No provador...');
  }
  private comprou = 0;

  corpo(dt: number): void {
    const { player } = this.g.ctx;
    const { look } = player;
    this.t2 += dt;
    // (gira o corpo, e a câmera fica parada na frente)
    let a = this.l.yaw - this.giro;
    if (this.cena) a = this.l.yaw - this.giro * Math.max(0, 1 - this.t) + (this.t > TROCA * 0.66 ? Math.PI * 2 * suave(Math.min(1, (this.t - TROCA * 0.66) / 1.1)) : 0);
    player.facing = a;
    look.group.parent!.rotation.set(0, a, 0);
    look.pose('parado', dt, () => look.idle(this.t2));
    look.head.rotation.y = 0;
    if (!this.cena || !this.provador) return;
    const { t } = this;
    const k = t < 0.7 ? suave(t / 0.7) : t < TROCA * 0.52 ? 1 : 1 - suave(Math.min(1, (t - TROCA * 0.52) / 0.7));
    this.provador.poe(k, k === 1 ? Math.sin(t * 6) : 0);
    // lá dentro: puxa a camisa por cima da cabeça
    if (k > 0.9) look.pega([0.16, 1.45 + 0.3 * Math.abs(Math.sin(t * 3)), 0.12], [-0.16, 1.45 + 0.3 * Math.abs(Math.cos(t * 3)), 0.12]);
  }
  protected cenaAnda(): void {
    const { audio, player } = this.g.ctx;
    if (!this.vestiu && this.t > TROCA * 0.36) {
      this.vestiu = true;
      audio.oneShot('bump', player.feet());
      this.veste();
    }
    if (this.t > TROCA) this.fecha(true);
  }
  private veste(): void {
    const { look } = this.g.ctx.player;
    look.mudaAparencia(meu.prova!.aparencia);
    look.setOutfit(MEU_JEITO);
  }
  protected fecha(pagou: boolean): void {
    if (pagou) this.veste();
    super.fecha(pagou);
  }
  protected fim(pagou: boolean): void {
    this.provador?.descarta();
    this.g.ctx.player.facing = this.l.yaw;
    if (!pagou) return;
    this.g.ctx.hud.toast(this.casa ? 'Roupa trocada.' : this.comprou ? `${this.l.dono}: "Ficou uma beleza!" O que você comprou fica no guarda-roupa de casa.` : 'Você saiu com a roupa montada.', 5);
  }
}
