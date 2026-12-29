import * as THREE from 'three';
import type { Input } from '../core/Input';
import type { CenaDoCorpo } from '../vehicles/embarque';
import type { PoseAnchor } from '../player/Player';
import { CharacterModel, SENTADO, type Look } from '../player/CharacterModel';
import { ITEMS, itemName, useItem } from '../economy/Items';
import type { Cinema } from '../ui/Cinema';
import type { MesaDaCompra } from '../ui/ShopPanel';
import type { LojaCtx } from '../world/comercio/util';
import type { Crime } from '../crime/Crime';
import { freguesLook } from '../world/comercio/gente';
import { Rede, type Pt } from '../trabalhos/cozinha/Rede';
import { descarta, novaComida, ocupa, temForma, type Comida } from './comidas';
import { Gesto } from './Gesto';
import { Lente } from './Lente';

type V = THREE.Vector3;
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const CIMA = v(0, 1, 0);
const suave = (t: number) => t * t * (3 - 2 * t);
const rumo = (de: V, para: V) => Math.atan2(para.x - de.x, para.z - de.z);
/** Passo de quem anda nas cenas (m/s), e o máximo que se vê andar (m). */
const PASSO = 1.55;
const ANDA_ATE = 3.6;
/** Quanto a bandeja pronta fica na mesa depois que se levanta (s). */
const SOBRA = 25;

/** Uma cadeira livre: o assento no mundo, para onde olha, a altura do tampo e a que distância fica a bandeja. */
export interface Cadeira {
  pos: V;
  yaw: number;
  alto: number;
  longe: number;
}
/** Um lugar que serve na mesa. */
export interface Casa {
  /** Onde a bandeja e quem serve entram (a cena ou o interior). */
  raiz: THREE.Object3D;
  /** Altura do piso e o retângulo por onde se anda. */
  chao: number;
  area: [x0: number, z0: number, x1: number, z1: number];
  /** Na frente do balcão: de onde sai quem serve. */
  balcao: V;
  /** Quem traz a bandeja: nome e roupa. */
  quem: string;
  roupa?: Partial<Look['outfit']>;
  cadeiras: Cadeira[];
  rede?: Rede;
}

interface MundoDeComer {
  camera: THREE.PerspectiveCamera;
  cinema: Cinema;
  /** Outra coisa está usando o personagem ou a tela? */
  ocupado: () => boolean;
  /** Água na altura dos joelhos ou mais. */
  molhado: (x: number, z: number) => boolean;
}
type Ctx = LojaCtx & { crime?: Crime };

/** O que as cenas têm em comum. */
interface CenaDeComer {
  acabou: boolean;
  update(dt: number): void;
  /** Põe o corpo e a câmera no lugar deste quadro. */
  corpo(dt: number): void;
  pula(): void;
}

/** Comer na mesa, com a bandeja, e comer da sacola, com a mão na frente da câmera. */
export class Comer {
  private m!: MundoDeComer;
  private cena: CenaDeComer | null = null;
  lente!: Lente;
  /** Bandejas vazias que ainda estão nas mesas. */
  private sobras: { o: THREE.Object3D; t: number }[] = [];

  /** As formas, para quem quiser só mostrar (e para os testes). */
  readonly forma = novaComida;

  constructor(private pega: () => Ctx) {}

  get ctx(): Ctx {
    return this.pega();
  }
  liga(m: MundoDeComer): void {
    this.m = m;
    this.lente = new Lente(m.camera, this.ctx.b.physics, () => this.ctx.player.collider.handle, this.ctx.b.scene, () => this.ctx.player.root);
  }
  get cinema(): Cinema {
    return this.m.cinema;
  }
  get filmando(): boolean {
    return !!this.cena;
  }

  /** A escolha entre a mesa e a sacola, para o painel de compras. */
  mesa(casa: Casa, comeca = false): MesaDaCompra {
    return {
      comeca,
      porque: () => this.porque(casa),
      cabe: (ids) => ids.reduce((n, id) => n + ocupa(id), 0) <= 6,
      serve: temForma,
      senta: (ids) => this.senta(casa, ids),
    };
  }

  /** Por que não dá para comer na mesa agora (vazio: dá). */
  porque(casa: Casa): string {
    const { crime } = this.ctx;
    if (crime?.nivel) return 'Com a polícia atrás de você não dá para sentar e comer.';
    if (this.cena || this.m.ocupado()) return 'Agora não dá para sentar e comer.';
    if (!this.livre(casa)) return 'Não tem mesa livre agora. Dá para levar.';
    return '';
  }

  /** A cadeira onde já está sentado, ou a livre mais perto por onde dá para chegar. */
  private livre(casa: Casa): Cadeira | null {
    const a = this.ctx.player.anchor;
    const minha = a && casa.cadeiras.find((c) => c.pos === a.pos);
    if (minha) return minha;
    const pe = this.ctx.player.feet();
    const rede = this.rede(casa);
    const eu = this.naRede(casa, pe);
    const perto = [...casa.cadeiras].sort((p, q) => p.pos.distanceToSquared(pe) - q.pos.distanceToSquared(pe));
    return perto.find((c) => rede.liga(eu, this.naRede(casa, c.pos))) ?? null;
  }

  /** O chão livre da casa, medido na física uma vez só. */
  private rede(casa: Casa): Rede {
    if (casa.rede) return casa.rede;
    const [x0, z0, x1, z1] = casa.area;
    const { R, world } = this.ctx.b.physics;
    const eu = this.ctx.player.collider.handle;
    const forma = new R.Capsule(0.5, 0.21);
    return (casa.rede = new Rede(x1 - x0, z1 - z0, [], (p) => {
      const q = this.doMapa(casa, p);
      return !world.intersectionWithShape({ x: q.x, y: casa.chao + 0.82, z: q.z }, { x: 0, y: 0, z: 0, w: 1 }, forma, R.QueryFilterFlags.EXCLUDE_SENSORS | R.QueryFilterFlags.EXCLUDE_DYNAMIC, undefined, undefined, undefined, (c) => c.handle !== eu);
    }));
  }
  private naRede({ area: [x0, , x1, z1] }: Casa, p: V): Pt {
    return { x: p.x - (x0 + x1) / 2, z: p.z - z1 };
  }
  private doMapa({ area: [x0, , x1, z1], chao }: Casa, p: Pt): V {
    return v(p.x + (x0 + x1) / 2, chao, p.z + z1);
  }
  /** Caminho por dentro da casa, já no mundo. */
  caminho(casa: Casa, a: V, b: V): V[] {
    const r = this.rede(casa);
    return [a.clone().setY(casa.chao), ...r.caminho(this.naRede(casa, a), r.perto(this.naRede(casa, b))).map((p) => this.doMapa(casa, p))];
  }

  /**
   * Serve na mesa o que já foi pago e está na sacola. Só sai da sacola quando é comido: fechar o jogo
   * no meio não perde nem repete nada.
   */
  senta(casa: Casa, ids: string[], levaSozinho = false): boolean {
    if (this.cena) return false;
    const c = this.livre(casa);
    if (!c) {
      this.ctx.hud.toast('Não tem mesa livre agora: ficou tudo na sua sacola.', 5);
      return false;
    }
    this.cena = new NaMesa(this, casa, c, ids, levaSozinho);
    return true;
  }
  /** Deixa a bandeja um tempo na mesa. */
  sobra(o: THREE.Object3D): void {
    this.sobras.push({ o, t: SOBRA });
  }
  limpa(raiz: THREE.Object3D): void {
    this.sobras = this.sobras.filter((s) => s.o.parent !== raiz || (descarta(s.o), false));
  }

  /** Dá para mostrar a cena da mão aqui e agora? */
  private podeNaMao(): boolean {
    const { player, crime } = this.ctx;
    const a = player.anchor;
    if (this.cena || this.m.ocupado() || player.flying || player.carregando || player.apontando || document.hidden) return false;
    if (a && (a.kind !== 'sit' || a.locked || a.veiculo || a.cena)) return false;
    const p = player.root.position;
    if (!a && (!player.grounded || player.speed > 3 || this.m.molhado(p.x, p.z))) return false;
    return !crime || !(crime.nivel || crime.preso || crime.bonde.missao || crime.arsenal.sacada || crime.filmando || crime.escolhendo);
  }

  /** Acabou de gastar isto da sacola: mostra a mão levando à boca. Diz se mostrou. */
  mostra(id: string): boolean {
    if (!temForma(id) || !this.podeNaMao()) return false;
    const c = novaComida(id, true);
    if (!c) return false;
    this.cena = new NaMao(this, c);
    return true;
  }

  /** Depois da câmera do jogo: numa cena, o corpo e a câmera são dela. Diz se mexeu na câmera. */
  camera(dt: number): boolean {
    if (this.cena) {
      this.cena.corpo(dt);
      this.lente.camera(dt);
      return true;
    }
    return !!this.lente?.solta();
  }
  /** A cena que já estava aqui no quadro passado. */
  private vista: CenaDeComer | null = null;
  update(dt: number, input: Input): void {
    for (const s of this.sobras) if ((s.t -= dt) <= 0) descarta(s.o);
    this.sobras = this.sobras.filter((s) => s.t > 0);
    if (!this.cena) return;
    // (o toque que começou a cena não vale como pular)
    const nova = this.cena !== this.vista;
    this.vista = this.cena;
    if (!nova && ['Space', 'Enter', 'Escape', 'KeyE'].some((k) => input.apertou(k))) this.cena.pula();
    this.cena.update(dt);
    if (this.cena.acabou) this.cena = null;
  }
}

// ------------------------------------------------------------------ da sacola

class NaMao implements CenaDeComer {
  acabou = false;
  private g: Gesto;
  private t = Math.random() * 9;
  private fica: THREE.Object3D | null = null;
  private entrou = false;

  constructor(private m: Comer, private c: Comida) {
    const { player, audio } = m.ctx;
    const { look } = player;
    const talher = c.modo === 'talher';
    // (o prato na mão esquerda, na frente do peito; o resto sai da sacola, do lado)
    const prato = v(0.06, 1.13, 0.31);
    if (talher && c.fica) {
      this.fica = c.fica;
      this.fica.position.add(prato);
      look.group.add(this.fica);
    } else if (c.fica) descarta(c.fica);
    c.sobe.position.copy(talher ? v(-0.16, 1.1, 0.24) : v(-0.27, 0.98, 0.2));
    look.group.add(c.sobe);
    this.g = new Gesto(look, c, prato.clone().add(c.monte), 2, !!player.anchor, (q) => audio.oneShot(q.bebida ? 'drink' : 'bump', player.feet()));
    m.cinema.abre(() => this.pula());
    const de = (a: number) => v(Math.sin(player.facing + a), 0, Math.cos(player.facing + a));
    m.lente.filma({ alvo: () => look.group.localToWorld(v(-0.02, talher ? 1.4 : 1.49, 0.12)), de: [de(0.62), de(1.0), de(0.2), de(-0.6), de(-1.1)], dist: talher ? 1.18 : 1.0, alto: 0.08, fov: 42, avanca: 0.05 });
    m.cinema.fala(itemName(c.id));
  }
  update(): void {
    // levaram o personagem para outro canto: a cena acaba (já tinha comido)
    if (this.g.acabou) this.fim();
  }
  corpo(dt: number): void {
    if (this.acabou) return;
    const { player } = this.m.ctx;
    const { look } = player;
    this.t += dt;
    if (player.anchor) look.pose('senta', dt, () => look.senta());
    else look.pose('parado', dt, () => look.idle(this.t));
    this.g.tick(this.entrou ? dt : 0);
    this.entrou = true;
    if (this.fica) look.pega([0.13, 1.115, 0.27], null);
  }
  pula(): void {
    this.fim();
  }
  private fim(): void {
    if (this.acabou) return;
    this.acabou = true;
    this.g.larga();
    descarta(this.c.sobe);
    if (this.fica) descarta(this.fica);
    this.m.cinema.fecha();
  }
}

// ------------------------------------------------------------------ na mesa

const [LARG, FUNDO] = [0.5, 0.31];
const plastico = new THREE.MeshLambertMaterial({ color: '#8a4a2c' });
/** A bandeja: um fundo raso com a borda levantada. */
function novaBandeja(): THREE.Mesh {
  const f = new THREE.Shape();
  const [x, z, r] = [LARG / 2, FUNDO / 2, 0.04];
  f.moveTo(-x + r, -z).lineTo(x - r, -z).quadraticCurveTo(x, -z, x, -z + r).lineTo(x, z - r).quadraticCurveTo(x, z, x - r, z).lineTo(-x + r, z).quadraticCurveTo(-x, z, -x, z - r).lineTo(-x, -z + r).quadraticCurveTo(-x, -z, -x + r, -z);
  const chapa = new THREE.ExtrudeGeometry(f, { depth: 0.006, bevelEnabled: false, curveSegments: 4 });
  const borda = new THREE.Shape(f.getPoints(4));
  borda.holes.push(new THREE.Path(f.getPoints(4).map((p) => p.clone().multiply(new THREE.Vector2(1 - 0.012 / x, 1 - 0.012 / z))).reverse()));
  const aro = new THREE.ExtrudeGeometry(borda, { depth: 0.018, bevelEnabled: false });
  const m = new THREE.Mesh(chapa.rotateX(-Math.PI / 2), plastico);
  const b = new THREE.Mesh(aro.rotateX(-Math.PI / 2), plastico);
  m.castShadow = b.castShadow = true;
  m.add(b);
  return m;
}
/** Arruma as coisas nos seis cantinhos da bandeja: prato grande à direita de quem come, copos do outro lado. */
function arruma(b: THREE.Object3D, cs: Comida[]): Map<Comida, THREE.Group> {
  const usado = new Set<number>();
  const X = [-0.155, 0, 0.155];
  const Z = [-0.066, 0.068];
  const no = new Map<Comida, THREE.Group>();
  for (const c of [...cs].sort((a, q) => q.lugares - a.lugares)) {
    const g = new THREE.Group();
    const testa = (casas: number[]) => casas.every((k) => !usado.has(k));
    const opcoes: { casas: number[]; giro: number }[] = c.lugares >= 4 ? [{ casas: [0, 1, 3, 4], giro: 0 }] : c.lugares === 2 ? [[1, 2], [4, 5], [0, 1], [3, 4]].map((casas) => ({ casas, giro: 0 })).concat([2, 1, 0].map((k) => ({ casas: [k, k + 3], giro: -Math.PI / 2 }))) : [2, 5, 1, 4, 0, 3].map((k) => ({ casas: [c.bebida ? (k + 3) % 6 : k], giro: 0 }));
    const q = opcoes.find((o) => testa(o.casas)) ?? opcoes[0];
    q.casas.forEach((k) => usado.add(k));
    const meio = q.casas.reduce((s, k) => s.add(v(X[k % 3], 0, Z[Math.floor(k / 3)])), v()).divideScalar(q.casas.length);
    g.position.copy(meio).setY(0.007);
    g.rotation.y = q.giro;
    if (c.fica) g.add(c.fica);
    if (c.modo === 'talher') {
      // o garfo do lado da mão direita, apontando para a frente
      const r = new THREE.Box3().setFromObject(c.fica!);
      c.sobe.position.set(r.min.x - 0.008, 0.002, 0.02);
      c.sobe.rotation.y = -Math.PI / 2;
    } else if (c.lugares === 2 && c.fica) g.children[0].position.x += 0.005, (c.sobe.position.x = -0.05);
    g.add(c.sobe);
    b.add(g);
    no.set(c, g);
  }
  return no;
}

type Etapa = 'anda' | 'senta' | 'espera' | 'poe' | 'come' | 'levanta';

class NaMesa implements CenaDeComer, CenaDoCorpo {
  acabou = false;
  private etapa: Etapa = 'anda';
  private t = 0;
  private relogio = 0;
  private ancora: PoseAnchor;
  private trilha: V[];
  private andou = 0;
  private pe = v();
  private olha = 0;
  private bandeja = novaBandeja();
  private lugar: Map<Comida, THREE.Group>;
  private fila: Comida[];
  private gesto: Gesto | null = null;
  private garcom: CharacterModel | null = null;
  private trilhaDele: V[] = [];
  private foi = 0;
  private de = { p: v(), q: new THREE.Quaternion() };
  private falas: string[] = [];
  private restou: string[] = [];
  private comeu = 0;

  constructor(private m: Comer, private casa: Casa, private c: Cadeira, ids: string[], private sozinho: boolean) {
    const { player } = m.ctx;
    m.limpa(casa.raiz);
    // primeiro o que é base do outro (pão da manteiga), depois comida, e a bebida por último
    const ordem = [...ids].sort((a, b) => +!!ITEMS[b].precisa - +!!ITEMS[a].precisa || +(ITEMS[a].tipo === 'bebida') - +(ITEMS[b].tipo === 'bebida'));
    this.fila = ordem.map((id) => novaComida(id)).filter((q): q is Comida => !!q);
    this.lugar = arruma(this.bandeja, this.fila);
    const f = this.frente();
    const exit = c.pos.clone().addScaledVector(f, -0.68).setY(casa.chao + 0.03);
    const jaSentado = player.anchor?.pos === c.pos;
    this.trilha = jaSentado ? [] : this.corta(m.caminho(casa, player.feet(), c.pos));
    this.pe.copy(this.trilha[0] ?? c.pos);
    this.olha = this.trilha.length > 1 ? rumo(this.trilha[0], this.trilha[1]) : c.yaw;
    if (jaSentado) this.ancora = player.anchor!;
    else {
      this.ancora = { kind: 'sit', pos: c.pos, yaw: c.yaw, exit, cena: () => (this.etapa === 'anda' || this.etapa === 'senta' ? this : null), onExit: () => (m.ctx.ix.locked = null) };
      player.takePose(this.ancora);
    }
    if (sozinho && !jaSentado) player.look.group.add(this.bandeja);
    m.cinema.abre(() => this.pula());
    this.filmaDeLonge();
    this.muda(jaSentado ? 'espera' : 'anda');
  }

  private frente(): V {
    return v(Math.sin(this.c.yaw), 0, Math.cos(this.c.yaw));
  }
  private lado(): V {
    return this.frente().applyAxisAngle(CIMA, Math.PI / 2);
  }
  /** Só o fim do caminho: atravessar o salão inteiro demora. */
  private corta(t: V[]): V[] {
    let falta = ANDA_ATE;
    for (let i = t.length - 1; i > 0; i--) {
      const d = t[i].distanceTo(t[i - 1]);
      if (d >= falta) return [t[i].clone().lerp(t[i - 1], falta / d), ...t.slice(i)];
      falta -= d;
    }
    return t;
  }
  private naTrilha(t: V[], andou: number): { p: V; ry: number; fim: boolean } {
    let q = andou;
    for (let i = 1; i < t.length; i++) {
      const d = t[i].distanceTo(t[i - 1]);
      if (q <= d) return { p: t[i - 1].clone().lerp(t[i], d ? q / d : 1), ry: rumo(t[i - 1], t[i]), fim: false };
      q -= d;
    }
    const n = t.length;
    return { p: t[n - 1].clone(), ry: n > 1 ? rumo(t[n - 2], t[n - 1]) : this.c.yaw, fim: true };
  }
  /** Onde a bandeja fica na mesa. */
  private naMesa(): V {
    return this.c.pos.clone().addScaledVector(this.frente(), this.c.longe).setY(this.c.alto + 0.002);
  }

  private filmaDeLonge(): void {
    const [f, l] = [this.frente(), this.lado()];
    const alvo = this.c.pos.clone().addScaledVector(f, 0.25).setY(this.casa.chao + 1.0);
    this.m.lente.filma({ alvo: () => alvo, de: [f.clone().addScaledVector(l, -0.75), f.clone().addScaledVector(l, 0.75), l.clone().negate(), l], dist: 2.7, alto: 0.75, fov: 50, avanca: 0.015 });
  }
  private filmaDePerto(): void {
    const [f, l] = [this.frente(), this.lado()];
    const alvo = this.c.pos.clone().addScaledVector(f, 0.2).setY(this.c.pos.y + 0.56);
    // (do outro lado de quem serviu, que ainda está ali em pé)
    const s = this.garcom && this.garcom.group.position.clone().add(this.casa.raiz.position).sub(this.c.pos).dot(l) > 0 ? -1 : 1;
    this.m.lente.filma({ alvo: () => alvo, de: [f.clone().addScaledVector(l, 0.75 * s), l.clone().multiplyScalar(s), f, f.clone().addScaledVector(l, -0.6 * s)], dist: 1.5, alto: 0.36, fov: 46, avanca: 0.02 });
  }

  private muda(e: Etapa): void {
    this.etapa = e;
    this.t = 0;
    const { m, casa } = this;
    const { player, audio } = m.ctx;
    if (e === 'senta') audio.oneShot('bump', player.feet());
    if (e === 'espera') {
      if (this.sozinho) return this.muda('poe');
      // quem serve fica em pé do lado da cadeira, pelo lado por onde chega mais fácil
      const casos = [-1, 1].map((s) => this.c.pos.clone().addScaledVector(this.lado(), s * 0.72).addScaledVector(this.frente(), 0.36));
      const ts = casos.map((p) => m.caminho(casa, casa.balcao, p));
      const erro = (i: number) => ts[i][ts[i].length - 1].distanceTo(casos[i].setY(casa.chao));
      this.trilhaDele = this.corta(ts[erro(0) <= erro(1) + 0.05 ? 0 : 1]);
      const l = freguesLook({ nome: casa.quem, jeito: 'moça' });
      l.outfit = { ...l.outfit, name: 'quem serve', cap: null, shirt: '#f7f7f2', stripe: '#b5532a', estampa: 'avental', ...casa.roupa };
      const g = (this.garcom = new CharacterModel(l));
      g.group.position.copy(this.trilhaDele[0]);
      this.bandeja.position.set(0, 1.07, 0.37);
      g.group.add(this.bandeja);
      casa.raiz.add(g.group);
    }
    if (e === 'poe') {
      this.solta();
      this.de = { p: this.bandeja.position.clone(), q: this.bandeja.quaternion.clone() };
    }
    if (e === 'come') {
      this.filmaDePerto();
      this.proxima();
    }
    if (e === 'levanta') this.fim(true);
  }
  /** A bandeja passa das mãos para o salão, sem sair do lugar. */
  private solta(): void {
    this.casa.raiz.updateWorldMatrix(true, false);
    this.bandeja.parent?.updateWorldMatrix(true, false);
    if (this.bandeja.parent) this.casa.raiz.attach(this.bandeja);
    else this.casa.raiz.add(this.bandeja);
  }
  private poeNaMesa(): void {
    if (this.bandeja.parent !== this.casa.raiz) this.solta();
    this.bandeja.position.copy(this.naMesa());
    this.bandeja.rotation.set(0, this.c.yaw, 0);
    this.bandeja.scale.setScalar(1);
  }

  /** A próxima coisa da bandeja. */
  private proxima(): void {
    const c = this.fila[0];
    this.gesto?.larga();
    this.gesto = null;
    if (!c) return this.muda('levanta');
    const { player, audio } = this.m.ctx;
    const { look } = player;
    this.m.cinema.fala(itemName(c.id));
    look.group.updateWorldMatrix(true, false);
    this.bandeja.updateWorldMatrix(true, true);
    const prato = look.group.worldToLocal(this.lugar.get(c)!.localToWorld(c.monte.clone()));
    look.group.attach(c.sobe);
    const n = this.fila.length + this.comeu;
    const vezes = c.bebida ? 2 : n > 3 ? 2 : c.lugares >= 4 ? 4 : 3;
    this.gesto = new Gesto(look, c, prato, vezes, true, (q) => audio.oneShot(q.bebida ? 'drink' : 'bump', player.feet()));
  }
  /** Comeu esta: sai da sacola e as necessidades sobem. */
  private engole(id: string): void {
    const { wallet, needs } = this.m.ctx;
    const antes = wallet.count(id);
    const fala = useItem(wallet, id, needs);
    if (wallet.count(id) < antes) {
      this.comeu++;
      if (!this.falas.includes(fala)) this.falas.push(fala);
    } else this.restou.push(itemName(id));
  }

  // ---------- o corpo enquanto anda e senta
  poe(root: THREE.Object3D, modelo: THREE.Object3D): void {
    root.position.copy(this.pe);
    modelo.position.set(0, 0, 0);
    modelo.rotation.set(0, this.olha, 0);
  }
  mira(): V {
    return this.pe.clone().setY(this.casa.chao + 1.1);
  }

  corpo(dt: number): void {
    if (this.acabou) return;
    const { look } = this.m.ctx.player;
    if (this.etapa === 'anda') {
      const antes = this.andou;
      this.andou += dt * PASSO;
      const q = this.naTrilha(this.trilha, this.andou);
      this.pe.copy(q.p);
      this.olha += Math.atan2(Math.sin(q.ry - this.olha), Math.cos(q.ry - this.olha)) * Math.min(1, dt * 9);
      look.pose('anda', dt, () => look.anda(this.andou - antes, PASSO));
    } else if (this.etapa === 'senta') {
      const k = suave(Math.min(1, this.t / 0.6));
      const fundo = this.c.pos.clone().addScaledVector(this.frente(), -0.1).setY(this.c.pos.y - SENTADO);
      this.pe.lerpVectors(this.trilha[this.trilha.length - 1], fundo, k);
      this.olha += Math.atan2(Math.sin(this.c.yaw - this.olha), Math.cos(this.c.yaw - this.olha)) * Math.min(1, dt * 9);
      look.pose('senta', dt, () => look.senta());
    } else look.pose('senta', dt, () => look.senta());
    const { root } = this.m.ctx.player;
    if (this.etapa === 'anda' || this.etapa === 'senta') this.poe(root, look.group.parent!);
    if (this.sozinho && this.bandeja.parent === look.group) {
      const b = this.etapa === 'senta' ? 1.0 : 1.07;
      this.bandeja.position.set(0, b, 0.38);
      look.pega([0.24, b, 0.36], [-0.24, b, 0.36]);
    }
    if (this.etapa === 'poe') {
      const k = suave(Math.min(1, this.t / 0.75));
      const alvo = this.casa.raiz.worldToLocal(this.naMesa());
      this.bandeja.position.lerpVectors(this.de.p, alvo, k).y += Math.sin(k * Math.PI) * 0.07;
      this.bandeja.quaternion.slerpQuaternions(this.de.q, new THREE.Quaternion().setFromAxisAngle(CIMA, this.c.yaw), k);
    }
    if (this.sozinho && this.etapa === 'poe') this.segura(look, 0.1);
    this.serve(dt);
    if (this.etapa === 'come' && this.gesto) {
      this.gesto.tick(dt);
      look.head.rotation.x += 0.05;
    }
  }
  /** As duas mãos na bandeja, onde ela estiver. */
  private segura(look: CharacterModel, k: number): void {
    look.spine.rotation.x += k;
    look.group.updateWorldMatrix(true, false);
    this.bandeja.updateWorldMatrix(true, false);
    const [a, b] = [1, -1].map((s) => look.group.worldToLocal(this.bandeja.localToWorld(v(s * 0.235, -0.005, 0)))).sort((p, q) => q.x - p.x);
    look.pega(a.toArray(), b.toArray());
  }
  /** Quem serve: vem, põe a bandeja e volta. */
  private serve(dt: number): void {
    const g = this.garcom;
    if (!g?.group.visible) return;
    const indo = this.etapa === 'come';
    if (this.etapa === 'espera' || (indo && this.t > 0.5)) {
      this.foi += dt * PASSO;
      const t = indo ? [...this.trilhaDele].reverse() : this.trilhaDele;
      const q = this.naTrilha(t, this.foi);
      g.group.position.copy(q.p);
      const quer = q.fim && !indo ? rumo(q.p, this.naMesa()) : q.ry;
      g.group.rotation.y += Math.atan2(Math.sin(quer - g.group.rotation.y), Math.cos(quer - g.group.rotation.y)) * Math.min(1, dt * (this.foi < 0.1 ? 60 : 9));
      if ((q.fim && indo) || (indo && this.m.lente.perto(g.group.getWorldPosition(v()).setY(this.c.pos.y + 0.7)) < 0.95)) g.group.visible = false;
      if (q.fim) g.pose('parado', dt, () => g.idle(this.relogio));
      else g.pose('anda', dt, () => g.anda(dt * PASSO, PASSO));
    } else g.pose('parado', dt, () => g.idle(this.relogio));
    if (this.etapa === 'espera') g.pega([0.235, 1.065, 0.36], [-0.235, 1.065, 0.36]);
    if (this.etapa === 'poe') this.segura(g, 0.34 * suave(Math.min(1, this.t / 0.6)));
  }

  update(dt: number): void {
    if (this.acabou) return;
    const { player } = this.m.ctx;
    // tiraram o personagem daqui (desmaiou, foi preso): o que não comeu continua na sacola
    if (player.anchor !== this.ancora) return this.fim(false);
    this.t += dt;
    this.relogio += dt;
    const { etapa: e, t } = this;
    if (e === 'anda' && this.naTrilha(this.trilha, this.andou).fim) this.muda('senta');
    else if (e === 'senta' && t > 0.75) this.muda('espera');
    else if (e === 'espera' && this.naTrilha(this.trilhaDele, this.foi).fim && t > 0.6) this.muda('poe');
    else if (e === 'poe' && t > 0.35 && !this.sozinho) {
      this.m.cinema.fala(`${this.casa.quem}: "Bom apetite!"`);
      if (t > 1.15) this.foi = 0, this.poeNaMesa(), this.muda('come');
    } else if (e === 'poe' && t > 0.85) this.poeNaMesa(), this.muda('come');
    else if (e === 'come' && this.gesto?.acabou) {
      const c = this.fila.shift()!;
      this.engole(c.id);
      // o copo ou o garfo volta para a bandeja; o que se comeu some
      if (c.modo === 'mao') descarta(c.sobe);
      else this.bandeja.attach(c.sobe);
      this.proxima();
    }
  }
  pula(): void {
    if (this.acabou) return;
    this.m.cinema.corta();
    this.poeNaMesa();
    this.fim(true);
  }

  private fim(comeTudo: boolean): void {
    if (this.acabou) return;
    this.acabou = true;
    this.gesto?.larga();
    const { ctx, cinema } = this.m;
    const { player } = ctx;
    // (pulou: come o que faltava, como na cena)
    for (const c of this.fila) {
      if (comeTudo) {
        this.engole(c.id);
        c.come(1);
      }
      if (c.modo === 'mao') descarta(c.sobe);
      else this.bandeja.attach(c.sobe);
    }
    this.fila = [];
    this.garcom?.group.removeFromParent();
    this.garcom?.descarta();
    if (comeTudo) {
      this.m.sobra(this.bandeja);
      ctx.clock.advance(Math.min(25, 6 + this.comeu * 5));
    } else descarta(this.bandeja);
    cinema.fecha();
    if (player.anchor === this.ancora) player.standUp();
    const falas = this.falas.slice(-1);
    if (this.restou.length) falas.push(`Não coube mais: ${this.restou.join(', ')} foi para a sacola.`);
    if (falas.length && comeTudo) ctx.hud.toast(falas.join(' '), 5);
  }
}
