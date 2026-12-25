import * as THREE from 'three';
import type { SomDeSirene } from '../core/Audio';
import { CAMERA_VE } from '../core/Physics';
import { Atleta } from '../escola/esportes/Atleta';
import type { CharacterModel, Look } from '../player/CharacterModel';
import type { Rotas } from '../trabalhos/entregas/Rota';
import type { Cinema } from '../ui/Cinema';
import type { Transito } from '../vehicles/Transito';
import { RAY_DOWN, RAY_DOWN_Y } from '../vehicles/Vehicle';
import { MODELOS } from '../vehicles/catalogo';
import type { CenaDoCorpo } from '../vehicles/embarque';
import { Feito } from '../vehicles/oficina';
import { FECHADO } from '../vehicles/oficina/ficha';
import { visitas, type Visita } from '../vehicles/visitas';
import type { City } from '../world/city/City';
import { sorteia } from '../world/comercio/util';
import type { CtxServico, Planta } from '../world/servicos/Planta';
import { Alguem } from './Alguem';

type V = THREE.Vector3;
const { half: [HX, , HZ], wheelBase } = MODELOS.viatura.spec;
const suave = (t: number) => THREE.MathUtils.smoothstep(t, 0, 1);
/** Por onde se entra atrás, e onde quem foi preso vai sentado (metros à esquerda, para cima e à frente). */
const SOLEIRA = -HZ - 0.55;
const NO_BAU = { y: 0.74, f: -1.62 };

type Etapa = 'rende' | 'algema' | 'leva' | 'entra' | 'fecha' | 'parte' | 'escuro' | 'cela' | 'fim';
const DURA: Record<Etapa, number> = { rende: 3.2, algema: 2.4, leva: 2.6, entra: 1.7, fecha: 1.5, parte: 2.4, escuro: 9, cela: 4.6, fim: 9 };

const ORDEM = ['Polícia! Levanta as mãos!', 'Perdeu! Mãos pra cima, onde eu possa ver!', 'Parado! Polícia! Levanta as mãos!'];
const ALGEMA = ['Devagar. Mãos pra trás. Você está preso.', 'Mãos pra trás. Tem o direito de ficar calado, visse?'];
const LEVA = ['Bora, pra viatura.', 'Anda. Cuidado com a cabeça.'];
const TRANCA = ['Fica aí e pensa na vida.', 'Pronto. Daqui a pouco o escrivão te chama.', 'Quietinho aí dentro.'];

export interface MundoDaPrisao {
  city: City;
  transito: Transito;
  rotas: Rotas;
  cinema: Cinema;
  camera: THREE.PerspectiveCamera;
  celular: boolean;
}
export interface LugarDaViatura {
  x: number;
  z: number;
  rumo: number;
}

/**
 * A cena de ser preso: mãos para cima, algema, o caminho até a traseira da viatura, a tampa que
 * fecha, a viatura indo embora e, depois do escuro, o portão da cela. Quem foi preso já está preso
 * quando ela começa: pular a cena (ou fechar o jogo no meio dela) não muda nada.
 */
export class CenaDaPrisao implements Visita, CenaDoCorpo {
  acabou = false;
  readonly vel = 0;
  private etapa: Etapa = 'rende';
  private t = 0;
  private relogio = 0;
  /** O corpo de quem joga. */
  private eu = new Atleta(null, 'eu', 0, null);
  private y = 0;
  private onde: V | null = null;
  private guardas: Alguem[] = [];
  private grupo = new THREE.Group();
  private feito: Feito;
  private sirene: SomDeSirene;
  private carro: LugarDaViatura;
  private anda = 0;
  private andou = 0;
  private livre = 0;
  private tampa = 0;
  private p: Planta | null = null;
  private tomada: { de: V; alvo: () => V; avanca: number; t: number; fov: number } | null = null;
  private olho = new THREE.Vector3();
  private feitos = new Set<string>();

  constructor(
    private ctx: CtxServico,
    private m: MundoDaPrisao,
    private farda: () => Look,
    perto: LugarDaViatura | null,
    /** Leva para dentro da cela (com a tela escura) e devolve a planta da delegacia. */
    private praCela: () => Planta,
    private fim: () => void,
  ) {
    const { player } = ctx;
    if (player.anchor) player.standUp();
    this.carro = this.lugar(perto);
    this.feito = new Feito(this.grupo, 'viatura', '#e8e5dc');
    this.grupo.name = 'viatura da prisão';
    ctx.b.scene.add(this.grupo);
    this.sirene = ctx.audio.sirene();
    this.assenta();
    this.livre = this.folga(1, 16);
    visitas.add(this);
    const eu = this.em(0.1, -HZ - 3.0);
    this.eu.poe(eu.x, eu.z, this.carro.rumo + Math.PI);
    this.eu.olha = this.carro.rumo + Math.PI;
    this.eu.base = 'parado';
    this.y = this.chao(eu.x, eu.z);
    this.prende(eu.setY(this.y));
    for (const [l, f] of [[1.15, -HZ - 1.0], [-1.25, -HZ - 0.9]]) {
      const q = this.em(l, f);
      const g = new Alguem(ctx, m.city.data, 'Policial', farda(), q.x, q.z, this.carro.rumo + Math.PI, this.chao(q.x, q.z));
      g.a.base = 'aponta';
      this.guardas.push(g);
    }
    m.cinema.abre(() => this.pula());
    m.cinema.corta();
    this.muda('rende');
  }

  /** Quem joga fica por conta da cena. */
  private prende(p: V): void {
    this.ctx.player.takePose({ kind: 'sit', pos: p.clone().setY(p.y + 0.45), yaw: this.eu.yaw, exit: p.clone(), cena: () => this });
  }

  // ------------------------------------------------------------ o lugar

  caixa(): { x: number; z: number; rumo: number; hx: number; hz: number } {
    const q = this.em(0, -2);
    return this.p ? { x: 1e6, z: 1e6, rumo: 0, hx: 0, hz: 0 } : { x: q.x, z: q.z, rumo: this.carro.rumo, hx: HX + 0.5, hz: HZ + 2.2 };
  }
  /** Metros à esquerda e à frente da viatura. */
  private em(l: number, f: number, y = 0, c = this.carro): V {
    const [s, k] = [Math.sin(c.rumo), Math.cos(c.rumo)];
    return new THREE.Vector3(c.x + k * l + s * f, this.grupo.position.y + y, c.z - s * l + k * f);
  }
  private chao(x: number, z: number): number {
    const { physics: P } = this.ctx.b;
    const gy = this.m.city.data.pisoEm(x, z);
    const bate = P.world.castRay(new P.R.Ray({ x, y: gy + 1.2, z }, RAY_DOWN), 3, true, P.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, (c) => c.isEnabled() && (!c.parent() || c.parent()!.isFixed()));
    return bate ? gy + 1.2 - bate.timeOfImpact * RAY_DOWN_Y : gy;
  }

  /** Cabe a viatura, e quem vai atrás dela, sem muro, poste ou carro no meio? */
  private cabe(c: LugarDaViatura): boolean {
    const { physics: P } = this.ctx.b;
    const [s, k] = [Math.sin(c.rumo), Math.cos(c.rumo)];
    const [x, z] = [c.x - s * 2, c.z - k * 2];
    const giro = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), c.rumo);
    const y = Math.max(this.chao(c.x, c.z), this.chao(x - s * 3, z - k * 3)) + 1.05;
    const bate = P.world.intersectionWithShape({ x, y, z }, giro, new P.R.Cuboid(HX + 0.7, 0.6, HZ + 2.4), P.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, this.ctx.player.collider, undefined, (q) => q.isEnabled());
    return !bate && this.m.transito.vago(x, z, 6.5);
  }

  /** Onde a viatura para: a que já estava ali, ou a rua mais perto com lugar. */
  private lugar(perto: LugarDaViatura | null): LugarDaViatura {
    const { rotas, city } = this.m;
    const { x, z } = this.ctx.player.position;
    this.ctx.b.physics.step();
    if (perto && this.cabe(perto)) return perto;
    const q = rotas.perto(x, z);
    const t = city.rede.trechos[q.t];
    let reserva: LugarDaViatura | null = null;
    const L = { x: 0, z: 0, hx: 0, hz: 1, y: 0 } as unknown as Parameters<typeof city.rede.em>[3];
    for (const d of [0, 7, -7, 14, -14, 22, -22, 32, -32]) for (const s of [1, 0]) {
      const m = THREE.MathUtils.clamp(q.d + d, Math.min(8, t.comp / 2), Math.max(t.comp - 8, t.comp / 2));
      city.rede.em(q.t * 2 + s, s ? m : t.comp - m, city.rede.lado(q.t * 2 + s, 0, s ? m : t.comp - m), L);
      const c = { x: L.x, z: L.z, rumo: Math.atan2(L.hx, L.hz) };
      reserva ??= c;
      if (this.cabe(c)) return c;
    }
    return reserva!;
  }

  /** Metros livres na frente (1) ou atrás (−1) da viatura. */
  private folga(s: 1 | -1, ate: number): number {
    const { physics: P } = this.ctx.b;
    let livre = ate;
    const r = this.carro.rumo;
    for (const l of [-0.7, 0.7]) {
      const o = this.em(l, s * HZ, 0.9);
      const h = P.world.castRay(new P.R.Ray(o, { x: Math.sin(r) * s, y: 0, z: Math.cos(r) * s }), ate + 0.5, true, P.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, this.ctx.player.collider, undefined, (c) => c.isEnabled());
      if (h) livre = Math.min(livre, h.timeOfImpact - 0.5);
    }
    return Math.max(0, livre);
  }

  private assenta(): void {
    const { rumo } = this.carro;
    const [s, c] = [Math.sin(rumo), Math.cos(rumo)];
    const x = this.carro.x + s * this.andou;
    const z = this.carro.z + c * this.andou;
    const e = wheelBase / 2;
    const [f, t] = [this.chao(x + s * e, z + c * e), this.chao(x - s * e, z - c * e)];
    this.grupo.position.set(x, (f + t) / 2, z);
    this.grupo.rotation.set(-Math.atan2(f - t, wheelBase), rumo, 0, 'YXZ');
    this.grupo.updateMatrixWorld(true);
  }

  // ------------------------------------------------------------ as etapas

  private muda(e: Etapa): void {
    this.etapa = e;
    this.t = 0;
    const [a, b] = this.guardas;
    const { cinema } = this.m;
    const { audio } = this.ctx;
    const eu = (h: number) => () => this.pes().setY(this.pes().y + h);
    if (e === 'rende') {
      audio.oneShot('apito', eu(1)());
      cinema.fala(`Policial: "${sorteia(ORDEM)}"`);
      this.filma(eu(1.25), [[1.7, -HZ - 6.6, 1.35], [-1.7, -HZ - 6.6, 1.35], [0.4, -HZ - 6.8, 1.6], [3.6, -HZ - 5.0, 1.5], [-3.6, -HZ - 5.0, 1.5]], 0.06, 46);
    } else if (e === 'algema') {
      cinema.fala(`Policial: "${sorteia(ALGEMA)}"`);
      a.a.base = 'conduz';
      b.a.base = 'parado';
      this.filma(eu(1.2), [[2.6, -HZ - 3.9, 1.5], [-2.6, -HZ - 3.9, 1.5], [2.4, -HZ - 1.8, 1.6], [-2.4, -HZ - 1.8, 1.6]], 0.08, 42);
    } else if (e === 'leva') {
      cinema.fala(`Policial: "${sorteia(LEVA)}"`);
      this.eu.base = 'algemado';
      this.eu.olha = this.carro.rumo;
      this.filma(() => this.em(0, (this.frente(this.eu) - HZ - 0.2) / 2, 1.0), [[3.9, -HZ - 2.4, 1.5], [-3.9, -HZ - 2.4, 1.5], [2.6, -HZ - 4.4, 1.7], [-2.6, -HZ - 4.4, 1.7]], 0.05, 44);
    } else if (e === 'entra') {
      cinema.fala('');
      this.filma(() => this.em(0, -HZ + 0.1, 0.95), [[0.75, -HZ - 3.7, 1.6], [-0.75, -HZ - 3.7, 1.6], [0, -HZ - 2.8, 1.75]], 0.05, 44);
    } else if (e === 'fecha') {
      a.a.base = 'parado';
      b.a.base = 'mexe';
    } else if (e === 'parte') {
      for (const g of this.guardas) g.raiz.visible = false;
      this.sirene.on = true;
      audio.oneShot('ignite', this.em(0, 0, 1));
      this.filma(() => this.em(0, this.andou - 0.6, 1.1), [[2.6, -HZ - 3.6, 1.0], [-2.6, -HZ - 3.6, 1.0], [0, -HZ - 4.4, 1.5]], 0, 44);
    } else if (e === 'escuro') {
      cinema.fala('');
      this.ctx.hud.fade('Você foi preso', () => {
        if (this.acabou) return;
        this.naDelegacia();
      }, 1500);
    } else if (e === 'cela') {
      cinema.fala('');
    }
  }

  /** Do outro lado do escuro: a cela, com o portão ainda aberto. */
  private naDelegacia(): void {
    const { ctx } = this;
    this.recolhe();
    ctx.player.standUp();
    const p = (this.p = this.praCela());
    const { W, D } = p.o;
    this.y = p.origem.y;
    const pe = p.em(W / 2 - 2.0, 0, -D + 1.75);
    this.eu.poe(pe.x, pe.z, 0);
    this.eu.olha = 0;
    this.eu.base = 'cabisbaixo';
    this.prende(pe);
    p.portao?.(1);
    const l = p.em(W / 2 - 2.0, 0, -D + 3.35);
    const g = new Alguem(ctx, this.m.city.data, 'Policial', this.farda(), l.x, l.z, Math.PI, p.origem.y);
    g.a.base = 'mexe';
    g.a.olha = Math.PI;
    g.cena = (dt) => {
      g.a.passo(dt);
      g.raiz.position.set(g.a.u, p.origem.y, g.a.w);
      g.corpo.rotation.set(0, g.a.yaw, 0);
      g.a.posa(g.modelo, dt);
    };
    g.raiz.userData.dentro = true;
    g.cena(0);
    this.guardas = [g];
    this.muda('cela');
    const alvo = p.em(W / 2 - 1.75, 1.15, -D + 1.9);
    this.corta(p.em(W / 2 - 4.1, 1.75, -D + 5.1), () => alvo, 0.05, 50);
  }

  /** Some tudo o que era da rua. */
  private recolhe(): void {
    visitas.delete(this);
    for (const g of this.guardas) g.fim();
    this.guardas = [];
    if (this.grupo.parent) {
      this.feito.descarta();
      this.grupo.removeFromParent();
      this.ctx.audio.cala(this.sirene);
    }
  }

  pula(): void {
    if (this.acabou) return;
    if (this.etapa === 'cela') return this.termina();
    // (já escurecendo: a cela vem sozinha)
    if (this.etapa === 'escuro' || this.p) return;
    this.m.cinema.corta();
    this.naDelegacia();
    this.termina();
  }

  /** Acaba já, sem levar para lugar nenhum (outro jogo vai começar). */
  larga(): void {
    if (this.acabou) return;
    this.acabou = true;
    this.recolhe();
    this.p?.portao?.(0);
    this.ctx.player.standUp();
    this.m.cinema.fecha();
  }

  private termina(): void {
    this.p?.portao?.(0);
    this.larga();
    this.fim();
  }

  private uma(nome: string, fn: () => void): void {
    if (this.feitos.has(nome)) return;
    this.feitos.add(nome);
    fn();
  }

  /** Quantos metros à frente do meio da viatura alguém está. */
  private frente(a: Atleta): number {
    return (a.u - this.carro.x) * Math.sin(this.carro.rumo) + (a.w - this.carro.z) * Math.cos(this.carro.rumo);
  }

  /** Leva alguém devagar até um lugar, sem desvio. */
  private passo(a: Atleta, p: V, v: number): number {
    const [dx, dz] = [p.x - a.u, p.z - a.w];
    const d = Math.hypot(dx, dz);
    const q = d < 0.06 ? 0 : Math.min(v, d * 4);
    a.qu = d ? (dx / d) * q : 0;
    a.qw = d ? (dz / d) * q : 0;
    return d;
  }

  update(dt: number): void {
    if (this.acabou || !dt) return;
    this.t += dt;
    this.relogio += dt;
    const { t, eu, etapa: e } = this;
    const { audio } = this.ctx;
    const [a, b] = this.guardas;
    const r = this.carro.rumo;
    if (e === 'rende') {
      if (t > 0.75) eu.base = 'rende';
      if (t > 1.5) this.passo(a.a, this.em(0.55, -HZ - 2.35), 1.1);
      a.a.olha = b.a.olha = r + Math.PI;
    } else if (e === 'algema') {
      if (t > 0.7) eu.base = 'algemado';
      if (t > 1.0) this.uma('algema', () => audio.oneShot('click', this.pes()));
      this.passo(a.a, this.em(0.35, -HZ - 2.38), 1);
      a.a.olha = r + Math.PI;
      // o outro abre a tampa
      this.passo(b.a, this.em(-1.15, -HZ - 0.25), 1.4);
      b.a.olha = r;
      if (t > 1.3) this.uma('abre', () => audio.oneShot('door', this.em(0, -HZ, 1)));
      this.tampa = suave((t - 1.3) / 0.8);
    } else if (e === 'leva') {
      this.passo(eu, this.em(0, SOLEIRA), t > 0.35 ? 1.35 : 0);
      // (espera quem foi preso passar e vai junto, meio passo atrás)
      const f = this.frente(eu) - 0.55;
      a.a.base = f > this.frente(a.a) - 0.12 ? 'conduz' : 'parado';
      this.passo(a.a, this.em(0.5, Math.max(f, this.frente(a.a))), 1.6);
      a.a.olha = r;
      b.a.base = 'parado';
      b.a.olha = r - 0.9;
      this.tampa = 1;
    } else if (e === 'entra') {
      // sobe de costas, abaixando a cabeça, e fica sentado lá dentro
      const k = suave(t / 1.25);
      const [de, ate] = [this.em(0, SOLEIRA), this.em(0, NO_BAU.f)];
      eu.qu = eu.qw = 0;
      eu.olha = r + Math.PI;
      eu.base = k > 0.3 ? 'bau' : 'algemado';
      const chao = this.chao(de.x, de.z);
      // (sentado, quem encosta no fundo é o quadril)
      this.onde = de.lerp(ate, k).setY(THREE.MathUtils.lerp(chao, this.grupo.position.y + NO_BAU.y - 0.8, suave(k * 1.25)));
      a.a.base = t > 0.35 ? 'parado' : 'conduz';
      this.passo(a.a, this.em(1.3, -HZ - 0.45), t > 0.35 ? 1.3 : 0);
      a.a.olha = r - 0.7;
    } else if (e === 'fecha') {
      this.passo(b.a, this.em(-0.8, -HZ - 0.55), 1);
      b.a.olha = r + 0.5;
      this.tampa = 1 - suave((t - 0.25) / 0.6);
      if (t > 0.8) this.uma('fecha', () => audio.oneShot('door', this.em(0, -HZ, 1)));
    } else if (e === 'parte') {
      this.anda = Math.min(this.anda + 3.4 * dt, Math.sqrt(2 * 7 * Math.max(0, this.livre - this.andou)));
      this.andou += this.anda * dt;
      this.onde = this.em(0, NO_BAU.f + this.andou, NO_BAU.y - 0.8);
    } else if (e === 'escuro' && !this.p) {
      this.andou = Math.min(this.livre, this.andou + this.anda * dt);
      this.onde = this.em(0, NO_BAU.f + this.andou, NO_BAU.y - 0.8);
    } else if (e === 'cela' && this.p) {
      const p = this.p;
      p.portao?.(1 - suave((t - 0.7) / 0.8));
      if (t > 1.4) this.uma('tranca', () => {
        audio.oneShot('door', this.pes());
        this.m.cinema.fala(`Policial: "${sorteia(TRANCA)}"`);
      });
      if (t > 1.9) {
        this.uma('chave', () => audio.oneShot('click', this.pes()));
        // vai embora pelo salão
        a.a.base = 'parado';
        a.a.olha = null;
        this.passo(a.a, p.em(p.o.W / 2 - 1.4, 0, -2.9), t > 2.4 ? 1.3 : 0);
      }
    }
    if (!this.p) {
      this.assenta();
      this.feito.mexe({ ...FECHADO, parado: this.anda ? 0 : 1, roda: this.andou / this.feito.ficha.raio, tampa: this.tampa });
      const q = (this.relogio * 1.9) % 1;
      const pisca = (w: number) => (w < 0.36 && w % 0.18 < 0.11 ? 3 : 0);
      this.feito.acesos.z = pisca(q);
      this.feito.acesos.w = pisca((q + 0.5) % 1);
      this.sirene.pos.copy(this.grupo.position).y += 1;
    }
    eu.passo(dt);
    for (const g of this.guardas) g.update(dt);
    if (this.t < DURA[e]) return;
    if (e === 'cela') return this.termina();
    const ordem: Etapa[] = ['rende', 'algema', 'leva', 'entra', 'fecha', 'parte', 'escuro'];
    const i = ordem.indexOf(e);
    if (i < ordem.length - 1) this.muda(ordem[i + 1]);
  }

  // ------------------------------------------------------------ o corpo de quem joga

  private pes(): V {
    if (this.onde && !this.p) return this.onde.clone();
    return new THREE.Vector3(this.eu.u, this.y, this.eu.w);
  }
  poe(root: THREE.Object3D, modelo: THREE.Object3D, look: CharacterModel, dt: number): void {
    if (!this.p && !this.onde) this.y += (this.chao(this.eu.u, this.eu.w) - this.y) * Math.min(1, dt * 12);
    root.position.copy(this.pes());
    modelo.rotation.set(0, this.eu.yaw, 0);
    this.eu.posa(look, dt);
  }
  mira(): V {
    return this.pes().setY(this.pes().y + 1.1);
  }

  // ------------------------------------------------------------ a câmera

  /** Corta para a primeira tomada (esquerda, frente e altura, da viatura) de onde se vê o alvo. */
  private filma(alvo: () => V, de: [number, number, number][], avanca: number, fov: number): void {
    const { physics: P } = this.ctx.b;
    const a = alvo();
    let melhor: V | null = null;
    let quanto = -1;
    for (const [l, f, h] of de) {
      const c = this.em(l, f);
      c.y = this.chao(c.x, c.z) + h;
      const d = c.clone().sub(a);
      const len = d.length();
      d.divideScalar(len);
      const ray = new P.R.Ray(a, d);
      const bate = P.world.castRay(ray, len + 0.25, true, P.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, this.ctx.player.collider, undefined, (q) => q.isEnabled());
      const ve = P.world.castRay(ray, len + 0.25, true, undefined, CAMERA_VE, this.ctx.player.collider, undefined, (q) => q.isEnabled());
      const livre = Math.min(len, (bate?.timeOfImpact ?? 99) - 0.25, (ve?.timeOfImpact ?? 99) - 0.25);
      if (livre <= quanto + 0.05) continue;
      quanto = livre;
      melhor = a.clone().addScaledVector(d, Math.max(0.6, livre));
      if (livre >= len) break;
    }
    // (tudo apertado em volta: melhor continuar na tomada de antes do que colar no rosto)
    if (quanto < 1.3 && this.tomada) this.tomada.alvo = alvo;
    else this.corta(melhor!, alvo, avanca, fov);
  }
  private corta(de: V, alvo: () => V, avanca: number, fov: number): void {
    this.tomada = { de, alvo, avanca, t: 0, fov };
    this.olho.copy(alvo());
  }
  camera(dt: number): void {
    const q = this.tomada;
    if (!q) return;
    const c = this.m.camera;
    q.t += dt;
    this.olho.lerp(q.alvo(), Math.min(1, dt * 6));
    c.position.copy(q.de).lerp(this.olho, Math.min(0.25, q.avanca * q.t));
    c.lookAt(this.olho);
    // (na tela em pé do celular a vista abre um pouco para caber a mesma cena)
    const fov = q.fov * (c.aspect < 1 ? 1.35 : 1);
    if (Math.abs(c.fov - fov) > 0.01 || c.near !== 0.08) {
      c.fov = fov;
      c.near = 0.08;
      c.updateProjectionMatrix();
    }
    c.updateMatrixWorld();
  }
}
