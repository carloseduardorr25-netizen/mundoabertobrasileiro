import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { SomDeSirene } from '../core/Audio';
import { GRUPO_FINO } from '../core/Physics';
import type { CtxServico } from '../world/servicos/Planta';
import type { City } from '../world/city/City';
import { freguesLook } from '../world/comercio/gente';
import { sorteia } from '../world/comercio/util';
import type { Caminho, Rotas } from '../trabalhos/entregas/Rota';
import type { Look } from '../player/CharacterModel';
import type { Carro, Transito } from '../vehicles/Transito';
import { RAY_DOWN, RAY_DOWN_Y, type Garage, type Vehicle } from '../vehicles/Vehicle';
import { MODELOS } from '../vehicles/catalogo';
import { molejo, rodado } from '../vehicles/rodas';
import { alturaVista } from '../world/Terrain';
import type { LuzesDosVeiculos } from '../vehicles/luzes';
import { FICHAS } from '../vehicles/oficina';
import { FECHADO, type Ficha } from '../vehicles/oficina/ficha';
import { visitas, type Visita } from '../vehicles/visitas';
import { Alguem } from './Alguem';
import { PM } from './armas/dados';
import { NaMao } from './armas/Gente';
import { VIATURAS_POR_NIVEL, VISTA } from './dados';

const { half: [HX, , HZ] } = MODELOS.viatura.spec;
const gira = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const entre = THREE.MathUtils.clamp;
/** Lugares de lado que a viatura experimenta para passar o trânsito (m, para a direita da faixa). */
const LADOS = [0, -1.7, -3.3, 1.5];

/** O mesmo caminho com um ponto a cada 2,5 m, no máximo (para saber onde está e o que há na frente). */
export function miudo(c: Caminho | null): Caminho | null {
  if (!c) return null;
  const r: Caminho = { ...c, pts: [], l: [] };
  c.pts.forEach((p, i) => {
    const q = c.pts[i - 1];
    if (q) {
      const n = Math.ceil((c.l[i] - c.l[i - 1]) / 2.5);
      for (let k = 1; k < n; k++) {
        r.pts.push({ ...p, x: q.x + ((p.x - q.x) * k) / n, z: q.z + ((p.z - q.z) * k) / n });
        r.l.push(c.l[i - 1] + ((c.l[i] - c.l[i - 1]) * k) / n);
      }
    }
    r.pts.push(p);
    r.l.push(c.l[i]);
  });
  return r;
}

export interface MundoDaPolicia {
  city: City;
  garage: Garage;
  transito: Transito;
  rotas: Rotas;
  celular: boolean;
}
interface Alvo {
  x: number;
  y: number;
  z: number;
}

export function farda(): Look {
  const l = freguesLook({ nome: `sd ${Math.floor(Math.random() * 99)}`, jeito: 'moço' });
  l.outfit = { name: 'polícia', shirt: '#59677c', stripe: '#1d2430', shorts: '#232a38', cap: '#1d2430', estampa: 'botoes', sandal: '#141414', calca: true };
  return l;
}

/** Policial a pé, que desceu de uma viatura (ou foi tirado dela). */
interface Oficial {
  q: Alguem;
  viatura: Viatura | null;
  volta: boolean;
  /** Há quanto tempo está com a mão em quem joga, e quanto falta para poder agarrar de novo. */
  segura: number;
  tonto: number;
  some: number;
  /** Há quanto tempo procura sem ver ninguém. */
  busca: number;
  vida: number;
  /** A arma na mão (quando a coisa fica feia), quanto falta para o próximo tiro e quantos faltam na sequência. */
  arma: NaMao | null;
  atira: number;
  serie: number;
}

const DESARMADO = () => ({ vida: PM.vida, arma: null, atira: 1, serie: 2 });

/** Uma viatura em serviço: segue o caminho das ruas até o alvo e, de perto, vai direto nele. */
export class Viatura implements Visita {
  readonly corpo: RAPIER.RigidBody;
  readonly m = new THREE.Matrix4();
  v = 0;
  y: number;
  dist = 0;
  /** Seguindo para longe, com a sirene desligada. */
  embora = false;
  vendo = false;
  fora: Oficial[] = [];
  desceu = false;
  encostou = 0;
  /** Há quanto tempo não sai do lugar. */
  parada = 0;
  protected estado = { ...FECHADO, parado: 0 };
  private readonly hx: number;
  private readonly hz: number;
  private readonly entreEixos: number;
  private readonly raio: number;
  private cam: Caminho | null = null;
  private i = 0;
  private refaz = 0;
  private lado = 0;
  /** O lado escolhido para passar e quanto há livre nele (olha de novo umas oito vezes por segundo). */
  private passagem = { lado: 0, livre: 0, em: 0 };
  /** Está no fim do caminho: mais perto do que isso, só a pé. */
  chegou = false;
  private presa = 0;
  private re = 0;
  private porta = 0;
  private pitch = 0;
  private alvoDoCam = { x: 1e9, z: 0 };
  readonly sirene: SomDeSirene;
  protected luz = 0;
  /** Estragos de tiro e granada (1 = não anda mais). */
  dano = 0;
  private soltaFumaca = 0;

  constructor(
    protected p: Policia,
    readonly vaga: number,
    public x: number,
    public z: number,
    public rumo: number,
    readonly nome: 'viatura' | 'ambulancia' = 'viatura',
  ) {
    const { physics } = p.ctx.b;
    this.y = p.chao(x, z, null);
    this.corpo = physics.world.createRigidBody(physics.R.RigidBodyDesc.kinematicPositionBased().setTranslation(x, this.y, z));
    const { half: [hx, hy, hz], wheelBase } = MODELOS[nome].spec;
    [this.hx, this.hz, this.entreEixos, this.raio] = [hx, hz, wheelBase, (FICHAS[nome] as Ficha).raio];
    physics.world.createCollider(physics.R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(0, hy + 0.06, 0).setCollisionGroups(GRUPO_FINO), this.corpo);
    this.sirene = p.ctx.audio.sirene();
    visitas.add(this);
    p.m.transito.outros.push(this);
    this.assenta(0);
  }

  caixa(): { x: number; z: number; rumo: number; hx: number; hz: number } {
    return { x: this.x, z: this.z, rumo: this.rumo, hx: this.hx, hz: this.hz };
  }
  get vel(): number {
    return this.v > 0.3 ? this.v : 0;
  }
  longe(a: { x: number; z: number }): number {
    return Math.hypot(a.x - this.x, a.z - this.z);
  }
  /** Lugar ao lado da viatura (metros à esquerda e à frente). */
  em(l: number, f: number): THREE.Vector3 {
    const [s, c] = [Math.sin(this.rumo), Math.cos(this.rumo)];
    return new THREE.Vector3(this.x + c * l + s * f, this.y, this.z - s * l + c * f);
  }

  /** Anda um passo na direção de `alvo`; `vAlvo` = a velocidade dele. */
  anda(dt: number, alvo: Alvo, vAlvo: number, nivel: number): void {
    const longe = this.longe(alvo);
    this.refaz -= dt;
    // (quem ficou para trás pisa mais)
    let quer = this.embora ? 9 : 16.5 + nivel * 1.5 + (vAlvo > 6 ? entre((longe - 25) / 12, 0, 4) : 0);
    this.chegou = false;
    let mira: { x: number; z: number } | null = null;
// (reto para cima dele só com o caminho inteiro livre, na largura da viatura: cortando a esquina, ela bate no muro)
    this.semReto = Math.max(0, this.semReto - dt);
    const direto = !this.embora && !this.semReto && longe < (vAlvo > 4 ? 16 : 30) && this.reto(alvo, longe) && (vAlvo < 4 || this.semCarro(alvo, longe));
    if (this.desceu || this.dano >= 1) quer = 0;
    else if (direto) {
      mira = alvo;
      // chega perto e encosta, sem passar por cima
      const para = vAlvo > 2 ? this.hz + 3.2 : this.hz + 3.6;
      quer = Math.min(quer, Math.max(0, vAlvo) + Math.sqrt(2 * 5 * Math.max(0, longe - para)));
      this.cam = null;
      this.refaz = 0;
    } else {
      if (!this.cam || (this.refaz <= 0 && Math.hypot(alvo.x - this.alvoDoCam.x, alvo.z - this.alvoDoCam.z) > 9)) {
        const { rotas } = this.p.m;
        this.cam = miudo(rotas.entre(rotas.perto(this.x, this.z), rotas.perto(alvo.x, alvo.z), { x: Math.sin(this.rumo), z: Math.cos(this.rumo) }));
        this.alvoDoCam = { x: alvo.x, z: alvo.z };
        this.refaz = 1.3 + Math.random() * 0.4;
        this.i = 0;
      }
      const c = this.cam;
      if (c && c.pts.length > 1) {
        const d2 = (k: number) => (c.pts[k].x - this.x) ** 2 + (c.pts[k].z - this.z) ** 2;
        for (let k = this.i + 1; k < Math.min(c.pts.length, this.i + 14); k++) if (d2(k) < d2(this.i)) this.i = k;
        const ate = c.l[this.i] + 5 + this.v * 0.55;
        let k = this.i;
        while (k < c.pts.length - 1 && c.l[k] < ate) k++;
        const [a, b] = [c.pts[Math.max(0, k - 1)], c.pts[k]];
        const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        const [ux, uz] = [(b.x - a.x) / l, (b.z - a.z) / l];
        // passa o trânsito pelo lado que tiver mais espaço
        const w = this.passagem;
        w.livre = Math.max(0, w.livre - this.v * dt);
        if ((w.em -= dt) <= 0) {
          w.em = 0.12;
          let [melhor, livre] = [0, 0];
          for (const q of LADOS) {
            const f = this.livreNoLado(c, q);
            if (f > livre + (q ? 5 : 0)) [melhor, livre] = [q, f];
            // (o caminho reto está livre: nem olha os outros)
            if (!q && f > 7 + this.v * 1.2) break;
          }
          [w.lado, w.livre] = [melhor, livre];
        }
        const { lado: melhor, livre } = w;
        this.lado += entre(melhor - this.lado, -3.5 * dt, 3.5 * dt);
        mira = { x: b.x - uz * this.lado, z: b.z + ux * this.lado };
        quer = Math.min(quer, 1.5 + Math.sqrt(2 * 6 * Math.max(0, livre - 5)));
        // curva à frente: devagar
        let kk = k;
        while (kk < c.pts.length - 1 && c.l[kk] < c.l[this.i] + 7 + Math.max(this.v * 0.7, (this.v * this.v - 45) / 17)) kk++;
        const [e, g] = [c.pts[Math.max(0, kk - 1)], c.pts[kk]];
        const curva = Math.abs(gira(Math.atan2(g.x - e.x, g.z - e.z) - this.rumo));
        quer = Math.min(quer, THREE.MathUtils.lerp(quer, 7.2, Math.min(1, curva / 1.1)));
        const falta = c.comp - c.l[this.i];
        // (quem foge continua andando: só freia no fim do caminho se ele parou)
        const segue = this.embora ? 0 : vAlvo;
        if (!this.embora) quer = Math.min(quer, 2 + segue + Math.sqrt(2 * 5 * Math.max(0, falta - 2)));
        if (falta < 3 && segue < 4) quer = 0;
        else if (falta < 8 && segue >= 4) this.refaz = Math.min(this.refaz, 0.1);
        this.chegou = falta < 4 && this.v < 1.5;
      } else quer = 0;
    }
    let vira = 0;
    if (mira) {
      const dr = gira(Math.atan2(mira.x - this.x, mira.z - this.z) - this.rumo);
      if (Math.abs(dr) > 0.9) quer = Math.min(quer, 4.5);
      vira = entre(dr * 1.4, -0.62, 0.62);
    }
    // de cara para um muro: dá ré e tenta de novo
    if (this.re > 0) {
      this.re -= dt;
      quer = -3;
      vira = -vira;
    } else if (mira && quer > 1 && this.v < 0.5) {
      this.presa += dt;
      if (this.presa > (vAlvo > 4 ? 0.8 : 2.2)) [this.presa, this.re, this.cam, this.semReto] = [0, vAlvo > 4 ? 0.8 : 1.3, null, 4];
    } else this.presa = 0;
    const a = quer > this.v ? 6 : -11;
    this.v = a > 0 ? Math.min(quer, this.v + a * dt) : Math.max(quer, this.v + a * dt);
    if (Math.abs(this.v) > 0.05 && this.bate(this.v * dt)) this.v = 0;
    this.rumo += (this.v / this.entreEixos) * Math.tan(vira) * dt;
    this.x += Math.sin(this.rumo) * this.v * dt;
    this.z += Math.cos(this.rumo) * this.v * dt;
    this.estado.vira += (-vira - this.estado.vira) * Math.min(1, dt * 9);
    this.porta += entre((this.desceu && this.encostou < 1.6 ? 1 : 0) - this.porta, -2.2 * dt, 2.6 * dt);
    this.encostou = this.desceu ? this.encostou + dt : 0;
    this.parada = this.v < 0.5 && !this.desceu ? this.parada + dt : 0;
    this.assenta(dt);
  }

  private semReto = 0;
  private reto(alvo: Alvo, longe: number): boolean {
    const [lx, lz] = [((alvo.z - this.z) / longe) * this.hx, (-(alvo.x - this.x) / longe) * this.hx];
    return [-1, 1].every((l) => this.p.livre(this.x + lx * l, this.y + 0.7, this.z + lz * l, alvo.x + lx * l * 0.5, alvo.y + 0.8, alvo.z + lz * l * 0.5));
  }
  /** Nenhum outro carro no meio do caminho reto até o alvo? */
  private semCarro(alvo: Alvo, longe: number): boolean {
    const [ux, uz] = [(alvo.x - this.x) / longe, (alvo.z - this.z) / longe];
    for (let d = this.hz + 1; d < longe - this.hz - 1.5; d += 1.6) if (this.p.tem(this.x + ux * d, this.z + uz * d, this.hx, this)) return false;
    return true;
  }

  /** Quantos metros livres há à frente, andando `lado` metros fora do meio da faixa. */
  private livreNoLado(c: Caminho, lado: number): number {
    const de = c.l[this.i] + this.hz;
    const ate = de + 8 + this.v * 1.3;
    for (let k = this.i; k < c.pts.length - 1 && c.l[k] < ate; k++) {
      if (c.l[k] < de - 1) continue;
      const [a, b] = [c.pts[k], c.pts[k + 1]];
      const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const [x, z] = [a.x - ((b.z - a.z) / l) * lado, a.z + ((b.x - a.x) / l) * lado];
      if (this.p.tem(x, z, this.hx + 0.15, this)) return Math.max(0, c.l[k] - de);
      if (lado && !this.p.m.city.data.onCarriageway(x, z)) return Math.max(0, c.l[k] - de) * 0.5;
    }
    return ate - de;
  }

  /** Parede (ou outro carro) logo na frente do para-choque? */
  private bate(passo: number): boolean {
    const s = Math.sign(passo);
    const [fx, fz] = [Math.sin(this.rumo) * s, Math.cos(this.rumo) * s];
    if (this.p.tem(this.x + fx * (this.hz + 0.1), this.z + fz * (this.hz + 0.1), 0.5, this)) return true;
    if (this.dist > 55) return false;
    const { physics } = this.p.ctx.b;
    for (const l of [-this.hx * 0.8, this.hx * 0.8]) {
      const ray = new physics.R.Ray({ x: this.x + fz * l, y: this.y + 0.75, z: this.z - fx * l }, { x: fx, y: s * Math.sin(this.pitch), z: fz });
      const hit = physics.world.castRayAndGetNormal(ray, this.hz + 0.25 + Math.abs(passo), true, physics.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, (c) => c.isEnabled() && (!c.parent() || c.parent()!.isFixed()));
      if (hit && Math.abs(hit.normal.y) < 0.5) return true;
    }
    return false;
  }

  private assenta(dt: number): void {
    const [s, c] = [Math.sin(this.rumo), Math.cos(this.rumo)];
    const e = this.entreEixos / 2;
    const f = this.p.chao(this.x + s * e, this.z + c * e, this.y);
    const t = this.p.chao(this.x - s * e, this.z - c * e, this.y);
    const k = dt ? Math.min(1, dt * 14) : 1;
    this.y += ((f + t) / 2 - this.y) * k;
    this.pitch += (Math.atan2(f - t, this.entreEixos) - this.pitch) * k;
    this.m.makeRotationFromEuler(new THREE.Euler(-this.pitch, this.rumo, 0, 'YXZ')).setPosition(this.x, this.y, this.z);
    this.corpo.setNextKinematicTranslation({ x: this.x, y: this.y, z: this.z });
    this.corpo.setNextKinematicRotation(new THREE.Quaternion().setFromRotationMatrix(this.m));
    this.estado.roda += (this.v * dt) / this.raio;
    this.estado.portaE = this.estado.portaD = Math.max(0, this.porta);
    this.luz += dt;
    this.sirene.on = !this.embora && dt > 0;
    this.sirene.pos.set(this.x, this.y + 1, this.z);
    if (this.dano >= 0.6 && (this.soltaFumaca -= dt) <= 0 && dt) {
      this.soltaFumaca = 0.14;
      this.p.fumaca?.(this.em(0, this.hz - 0.5).setY(this.y + 0.95));
    }
  }

  /** Tiro ou explosão na lataria. */
  leva(n: number): void {
    this.dano = Math.min(3, this.dano + n * 0.34);
  }

  desenha(noite: boolean, luzes: LuzesDosVeiculos): void {
    const { frota } = this.p.m.transito;
    frota.poe(this.vaga, this.m);
    const pecas = frota.mexe(this.vaga, this.estado, this.dist < 60 ? (q) => molejo(rodado('viatura')!, this.m, q) : undefined);
    const pisca = (w: number) => (!this.embora && w < 0.36 && w % 0.18 < 0.11 ? 3 : 0);
    const q = (this.luz * 1.9) % 1;
    frota.acende(this.vaga, 0, pisca(q), pisca((q + 0.5) % 1));
    if (this.fora.length || frota.versaoDe(this.vaga) !== 1) frota.gente(this.vaga, null);
    else frota.gente(this.vaga, 'motorista', new THREE.Matrix4().makeTranslation(MODELOS.viatura.spec.seat).premultiply(this.m), '#59677c');
    luzes.acende(this.m, FICHAS.viatura, noite ? '#fff1c4' : null, this.v < 0.5 ? '#ff3a24' : noite ? '#8a1408' : null, pecas);
  }

  fim(): void {
    visitas.delete(this);
    const { outros, frota } = this.p.m.transito;
    outros.splice(outros.indexOf(this), 1);
    if (this.vaga >= 0) frota.solta(this.vaga);
    this.p.ctx.b.physics.world.removeRigidBody(this.corpo);
    this.p.ctx.audio.cala(this.sirene);
  }
}

/** O que a polícia vê e faz com quem joga, neste quadro. */
export interface Olhar {
  visto: boolean;
  /** Alguém pôs a mão: preso. */
  pegou: Oficial | null;
}

/** A polícia da cidade em serviço: viaturas que atendem o chamado, policiais que correm atrás e quem está vendo. */
export class Policia {
  readonly viaturas: Viatura[] = [];
  /** Ambulância atendendo na rua (quem cuida é o atropelamento). */
  readonly socorro: Viatura[] = [];
  readonly oficiais: Oficial[] = [];
  private chamaEm = 0;
  private quadro = 0;
  private olhaEm = 0;
  private visto = false;
  private gritou = 0;
  private procura = new Map<Viatura, { x: number; z: number; t: number }>();
  /** Quantos policiais a pé ao mesmo tempo. */
  private readonly max: number;
  /** Fumaça de viatura estragada, tiro de um policial, e nuvem no meio do caminho: quem cuida é o arsenal. */
  fumaca: ((p: THREE.Vector3) => void) | null = null;
  dispara: ((o: Oficial) => void) | null = null;
  tapa: ((a: Alvo, b: Alvo) => boolean) | null = null;
  /** Quem joga está com uma arma na mão? */
  armado = false;
  /** Operação grande: sabe onde ele está, e a viatura que ficou sem ninguém não conta. */
  operacao = false;
  /** Há poucos segundos ouviu tiro (s que faltam). */
  ouviu = 0;

  constructor(
    readonly ctx: CtxServico,
    readonly m: MundoDaPolicia,
  ) {
    this.max = m.celular ? 2 : 4;
  }

  /** Quem está em serviço, para o mapinha. */
  get noMapa(): { x: number; z: number }[] {
    return [...this.viaturas.filter((v) => !v.embora), ...this.oficiais.map((o) => o.q)].map(({ x, z }) => ({ x, z }));
  }

  /** Altura da rua: o que há de sólido embaixo ou o relevo. */
  chao(x: number, z: number, y: number | null): number {
    const gy = alturaVista(x, z, (y ?? this.m.city.data.heightAt(x, z)) + 0.5);
    const { physics } = this.ctx.b;
    const topo = (y === null ? gy : Math.max(gy, y)) + 1;
    const bate = physics.world.castRay(new physics.R.Ray({ x, y: topo, z }, RAY_DOWN), 3.5, true, physics.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, (c) => !c.parent() || c.parent()!.isFixed());
    const hy = bate ? topo - bate.timeOfImpact * RAY_DOWN_Y : gy;
    // (em cima de muro ou de carro parado não vale)
    return hy > gy && hy < gy + 0.5 ? hy : gy;
  }

  /** Nenhuma parede entre os dois pontos (gente e carros não tapam)? */
  livre(x: number, y: number, z: number, X: number, Y: number, Z: number): boolean {
    const d = new THREE.Vector3(X - x, Y - y, Z - z);
    const l = d.length();
    if (l < 0.3) return true;
    d.divideScalar(l);
    const { physics } = this.ctx.b;
    return !physics.world.castRay(new physics.R.Ray({ x, y, z }, d), l - 0.2, true, physics.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, (c) => c.isEnabled() && (!c.parent() || c.parent()!.isFixed()));
  }

  /** Tem veículo neste pedaço de rua? */
  tem(x: number, z: number, r: number, menos: Viatura): boolean {
    const { transito, garage } = this.m;
    const caixa = (cx: number, cz: number, rumo: number, hx: number, hz: number) => {
      const [dx, dz] = [x - cx, z - cz];
      if (dx * dx + dz * dz > (hz + r + 1) ** 2) return false;
      const [s, c] = [Math.sin(rumo), Math.cos(rumo)];
      return Math.abs(dx * c - dz * s) < hx + r && Math.abs(dx * s + dz * c) < hz + r * 0.6;
    };
    for (const c of transito.cars) {
      const g = c.group.position;
      const e = c.zf + (c.frente - c.tras) / 2;
      if (caixa(g.x + c.hx * e, g.z + c.hz * e, c.rumo, c.meia, (c.frente + c.tras) / 2)) return true;
    }
    for (const p of transito.estacionados) {
      const h = MODELOS[p.nome].spec.half;
      if (caixa(p.onde.x, p.onde.z, p.rumo, h[0], h[2])) return true;
    }
    for (const v of garage.list) for (const q of v.caixas()) if (caixa(q.x, q.z, q.rumo, q.hx, q.hz)) return true;
    for (const v of [...this.viaturas, ...this.socorro]) if (v !== menos && caixa(v.x, v.z, v.rumo, HX, HZ)) return true;
    return false;
  }

  // ------------------------------------------------------------ chegar e ir embora

  private nova(x: number, z: number, rumo: number): Viatura | null {
    const vaga = this.m.transito.frota.pega('viatura', '#e8e5dc');
    if (vaga === null) return null;
    const v = new Viatura(this, vaga, x, z, rumo);
    this.viaturas.push(v);
    return v;
  }

  /** Uma viatura que passeava no trânsito entra em serviço. */
  assume(c: Carro): Viatura | null {
    const { x, z } = c.group.position;
    const { rumo, v } = c;
    this.m.transito.tira(c);
    const q = this.nova(x, z, rumo);
    if (q) q.v = v;
    return q;
  }

  /** Sai do batalhão: aparece numa rua fora da vista, virada para o lugar do chamado. */
  private manda(alvo: Alvo, perto: number): boolean {
    const q = this.saida(alvo, perto);
    return !!q && !!this.nova(q.x, q.z, q.rumo);
  }
  /** Uma rua fora da vista, com caminho até `alvo`, de onde alguém de sirene pode sair. */
  saida(alvo: Alvo, perto: number): { x: number; z: number; rumo: number } | null {
    const { rotas, transito, city } = this.m;
    for (let n = 0; n < 14; n++) {
      const a = Math.random() * Math.PI * 2;
      const r = perto + Math.random() * 70;
      const q = rotas.perto(alvo.x + Math.sin(a) * r, alvo.z + Math.cos(a) * r);
      if (Math.hypot(q.x - alvo.x, q.z - alvo.z) < perto * 0.7 || !transito.vago(q.x, q.z, 9) || !transito.escondido(q.x, q.z)) continue;
      if (this.viaturas.some((v) => v.longe(q) < 12)) continue;
      const t = city.rede.trechos[q.t];
      if (t.via.pista < 5) continue;
      const c = rotas.entre(q, rotas.perto(alvo.x, alvo.z), null);
      if (!c || c.pts.length < 3 || c.comp > r * 4) continue;
      const [p0, p1] = c.pts;
      return { x: p0.x, z: p0.z, rumo: Math.atan2(p1.x - p0.x, p1.z - p0.z) };
    }
    return null;
  }

  /** O próximo reforço chega já. */
  apressa(): void {
    this.chamaEm = 0;
  }

  /** Policial tirado da própria viatura: já está a pé, e bravo. */
  recebe(q: Alguem): void {
    this.oficiais.push({ q, viatura: null, volta: false, segura: 0, tonto: 0.6, some: 0, busca: 0, ...DESARMADO() });
  }

  /** Some todo mundo agora (com a tela escura). */
  limpa(): void {
    for (const v of this.viaturas.splice(0)) v.fim();
    for (const o of this.oficiais.splice(0)) (o.arma?.fim(), o.q.fim());
    this.visto = false;
    this.procura.clear();
  }

  // ------------------------------------------------------------ cada quadro

  /** O policial em `x, z`, virado para `rumo`, enxerga este lugar? */
  private enxerga(x: number, y: number, z: number, rumo: number, a: Alvo, ate: number): boolean {
    const [dx, dz] = [a.x - x, a.z - z];
    const d = Math.hypot(dx, dz);
    if (d > ate) return false;
    if (d > 13 && (dx * Math.sin(rumo) + dz * Math.cos(rumo)) / d < -0.1) return false;
    if (this.tapa?.({ x, y, z }, a)) return false;
    return this.livre(x, y + 1.4, z, a.x, a.y + 1.1, a.z);
  }
  private alcance(a: { dirige: boolean }): number {
    const h = this.ctx.clock.hour;
    return (a.dirige ? VISTA.carro : VISTA.pe) * (h < 5.6 || h > 17.9 ? VISTA.noite : 1);
  }
  /** Uma viatura que só passeava viu este lugar? */
  quemPassa(a: Alvo & { dirige: boolean }): Carro | null {
    const ate = this.alcance(a) * 0.75;
    return this.m.transito.cars.find((c) => c.nome === 'viatura' && this.enxerga(c.group.position.x, c.group.position.y, c.group.position.z, c.rumo, a, ate)) ?? null;
  }

  /**
   * `eu` = quem joga agora; `alvo` = onde a polícia acha que ele está. Devolve se foi visto e se alguém o agarrou.
   */
  update(dt: number, nivel: number, eu: Alvo & { dirige: Vehicle | null; some: boolean }, ultimo: Alvo): Olhar {
    this.quadro++;
    this.ouviu = Math.max(0, this.ouviu - dt);
    this.nivel = nivel;
    const { transito } = this.m;
    const cam = transito.camera.position;
    const alvo = this.visto ? eu : ultimo;
    // reforço conforme o nível
    const vazia = (v: Viatura) => this.operacao && v.desceu && !v.fora.length && v.encostou > 2;
    const emServico = this.viaturas.filter((v) => !v.embora && !vazia(v));
    const vazias = this.viaturas.filter(vazia);
    if (vazias.length > (this.m.celular ? 1 : 2) || vazias.some((v) => v.longe(eu) > 70 && transito.escondido(v.x, v.z))) this.solta(vazias.sort((a, b) => b.longe(eu) - a.longe(eu))[0]);
    this.chamaEm -= dt;
    if (nivel && !eu.some && emServico.length < Math.min(VIATURAS_POR_NIVEL[nivel], this.operacao && this.m.celular ? 2 : 9) && this.chamaEm <= 0) {
      const calma = this.viaturas.find((v) => v.embora);
      if (calma) calma.embora = false;
      else {
        // quem foge de carro é cercado: a viatura sai de uma rua mais à frente
        const c = eu.dirige;
        const f = c && Math.hypot(alvo.x - eu.x, alvo.z - eu.z) < 60 ? c.speed * 6 : 0;
        this.manda(f ? { x: alvo.x + Math.sin(c!.heading) * f, y: alvo.y, z: alvo.z + Math.cos(c!.heading) * f } : alvo, f ? 45 : emServico.length ? 110 : 80);
      }
      this.chamaEm = !emServico.length ? 1.2 : eu.dirige ? 2.5 : 5;
    }
    if (!nivel) {
      for (const v of this.viaturas) v.embora = true;
      for (const o of this.oficiais) o.volta = true;
    } else if (!this.operacao) while (this.viaturas.filter((v) => !v.embora).length > VIATURAS_POR_NIVEL[nivel]) this.viaturas.filter((v) => !v.embora).at(-1)!.embora = true;

    // quem está vendo (cada um olha umas quatro vezes por segundo)
    this.olhaEm -= dt;
    if (this.olhaEm <= 0) {
      this.olhaEm = 0.22;
      const ate = this.alcance({ dirige: !!eu.dirige });
      this.visto = !!nivel && !eu.some && (this.viaturas.some((v) => !v.embora && this.enxerga(v.x, v.y, v.z, v.rumo, eu, ate)) || this.oficiais.some((o) => !o.volta && this.enxerga(o.q.x, o.q.y, o.q.z, o.q.a.yaw, eu, ate)));
    }

    const vEu = eu.dirige ? Math.abs(eu.dirige.speed) : 0;
    for (const v of [...this.viaturas]) {
      v.dist = Math.hypot(v.x - cam.x, v.z - cam.z);
      const longe = v.longe(eu);
      if (v.embora && !v.fora.length && (longe > 230 || (longe > 45 && transito.escondido(v.x, v.z)))) {
        this.solta(v);
        continue;
      }
      // ficou para trás: outra chega por outro lado
      if (!v.embora && !v.fora.length && (longe > 260 || (longe > 115 && vEu > 6) || (longe > 70 && v.parada > 5) || (longe > 45 && vEu > 6 && v.parada > 1.5)) && transito.escondido(v.x, v.z)) {
        this.solta(v);
        this.chamaEm = 1;
        continue;
      }
      if (v.desceu && v.dano < 1 && !v.fora.length && !this.operacao && (v.embora || v.longe(alvo) > 22 || (eu.dirige && vEu > 5))) v.desceu = false;
      // sabe onde ele está: corta caminho para onde ele vai passar
      const sabe = this.visto || Math.hypot(ultimo.x - eu.x, ultimo.z - eu.z) < 4;
      const f = sabe && eu.dirige && vEu > 5 && longe > 35 ? eu.dirige.speed * Math.min(4, longe / 22) : 0;
      const frente = f ? { x: eu.x + Math.sin(eu.dirige!.heading) * f, y: eu.y, z: eu.z + Math.cos(eu.dirige!.heading) * f } : eu;
      v.anda(dt, v.embora ? this.praLonge(v) : sabe ? frente : this.ondeProcura(v, ultimo, dt), sabe ? vEu : 0, nivel);
      // perto e parado: descem
      // (a rua travada: vão a pé mesmo de mais longe)
      const perto = this.visto && vEu < 2.5 && v.v < 3 && longe < (v.parada > 1.6 ? 34 : eu.dirige ? 9.5 : 13);
      // (quem fugiu de carro eles continuam procurando de carro)
      const chegou = !this.visto && nivel > 0 && vEu < 4 && v.v < 2 && (v.longe(ultimo) < 12 || (v.chegou && v.longe(ultimo) < 70));
      if (!v.embora && !v.desceu && (perto || chegou || (v.dano >= 1 && v.v < 1))) {
        v.desceu = true;
        v.encostou = 0;
        this.desembarca(v);
      }
    }
    return { visto: this.visto, pegou: this.aPe(dt, eu, ultimo, vEu) };
  }

  /** Uma viatura sai de serviço (foi embora, ou foi levada). */
  solta(v: Viatura): void {
    v.fim();
    this.viaturas.splice(this.viaturas.indexOf(v), 1);
    this.procura.delete(v);
  }

  private praLonge(v: Viatura): Alvo {
    const p = this.ctx.player.position;
    const a = Math.atan2(v.x - p.x, v.z - p.z);
    let q = this.procura.get(v);
    if (!q || q.t !== -1) this.procura.set(v, (q = { x: v.x + Math.sin(a) * 320, z: v.z + Math.cos(a) * 320, t: -1 }));
    return { x: q.x, y: v.y, z: q.z };
  }
  /** Perdeu de vista: vai até o último lugar e depois roda pelas ruas em volta. */
  private ondeProcura(v: Viatura, u: Alvo, dt: number): Alvo {
    let q = this.procura.get(v);
    if (!q || q.t === -1) this.procura.set(v, (q = { x: u.x, z: u.z, t: 0 }));
    if (q.t === 0 && Math.hypot(q.x - u.x, q.z - u.z) > 6 && v.longe(u) > 25) [q.x, q.z] = [u.x, u.z];
    if (!v.desceu && v.v < 2 && (v.chegou || v.longe(q) < 14)) {
      q.t += dt;
      if (q.t > 1.5) {
        const a = Math.random() * 6.28;
        const r = 25 + Math.random() * 45;
        [q.x, q.z, q.t] = [u.x + Math.sin(a) * r, u.z + Math.cos(a) * r, 0.01];
      }
    }
    return { x: q.x, y: u.y, z: q.z };
  }

  private desembarca(v: Viatura): void {
    for (const l of [1, -1]) {
      if (this.oficiais.length >= this.max) return;
      const p = v.em(l * (HX + 0.5), 0.1);
      const q = new Alguem(this.ctx, this.m.city.data, 'Policial', farda(), p.x, p.z, v.rumo + (l * Math.PI) / 2, v.y);
      const o: Oficial = { q, viatura: v, volta: false, segura: 0, tonto: 0.35, some: 0, busca: 0, ...DESARMADO() };
      this.oficiais.push(o);
      v.fora.push(o);
    }
    this.ctx.audio.oneShot('door', v.em(0, 0));
    if (performance.now() - this.gritou > 6000) {
      this.gritou = performance.now();
      this.ctx.hud.toast(`Policial: "${sorteia(['Parado aí! Polícia!', 'Mão na cabeça! Encosta!', 'Pode parar! Acabou pra você!'])}"`, 3);
    }
  }

  private aPe(dt: number, eu: Alvo & { dirige: Vehicle | null; some: boolean }, ultimo: Alvo, vEu: number): Oficial | null {
    let pegou: Oficial | null = null;
    for (const o of [...this.oficiais]) {
      const { q } = o;
      const { viatura: v } = o;
      const longe = q.longe(eu);
      o.tonto = Math.max(0, o.tonto - dt);
      // foi embora de carro: volta correndo para a viatura
      o.busca = this.visto ? 0 : o.busca + dt;
      if (!o.volta && v && ((longe > 30 && eu.dirige) || (o.busca > 5 && q.longe(ultimo) < 3) || o.busca > 26)) o.volta = true;
      if (o.volta) {
        o.some += dt;
        const porta = v?.em(HX + 0.5, 0.1);
        const d = porta ? q.vai(porta, 4.6, 0.5) : (q.corre(Math.atan2(q.x - eu.x, q.z - eu.z), 2.4), 99);
        if (d < 0.9 || (o.some > 9 && this.m.transito.escondido(q.x, q.z)) || o.some > 22) {
          this.oficiais.splice(this.oficiais.indexOf(o), 1);
          v?.fora.splice(v.fora.indexOf(o), 1);
          o.arma?.fim();
          q.fim();
          continue;
        }
      } else if (o.tonto > 0) q.para();
      else {
        o.some = 0;
        let onde: { x: number; z: number } = this.visto ? eu : ultimo;
        let chega = 0.95;
        const c = eu.dirige;
        // o mais perto vai direto; os outros cercam pelos lados, sem ficar um dentro do outro
        const i = this.oficiais.filter((w) => !w.volta && w !== o && (w.q.longe(onde) < q.longe(onde) || (w.q.longe(onde) === q.longe(onde) && w.q.x < q.x))).length;
        if (i && !c && q.longe(onde) < 6) {
          const p = this.oficiais.find((w) => !w.volta && w !== o)!.q;
          const a = Math.atan2(p.x - onde.x, p.z - onde.z) + (i % 2 ? 1.9 : -1.9);
          onde = { x: onde.x + Math.sin(a) * 1.15, z: onde.z + Math.cos(a) * 1.15 };
          chega = 0.25;
        }
        if (c && this.visto) {
          // a porta do motorista (a pé ele não atravessa o carro)
          const l = c.left();
          const f = c.forward();
          const s = (q.x - eu.x) * l.x + (q.z - eu.z) * l.z >= 0 ? 1 : -1;
          const k = c.spec.half[0] + 0.55;
          const g = c.spec.seat.z + i * 0.85;
          onde = { x: eu.x + l.x * k * s + f.x * g, z: eu.z + l.z * k * s + f.z * g };
          chega = 0.4;
        }
        // (corre quase tanto quanto quem joga; quem se cansa é pego)
        // tiroteio: para a uma distância boa, aponta e atira; de mãos vazias e parado, quem foge é preso
        if (this.fogo(o, dt, eu, vEu)) {
          q.update(dt);
          o.arma!.update(dt, Math.atan2(eu.y - q.y, Math.max(1, longe)));
          continue;
        }
        const d = q.vai(onde, d3(q, onde) > 4 ? 5.55 : 4.9, chega);
        if (d < chega + 0.1) q.olhaPara(eu);
        const alcanca = this.visto && !eu.some && Math.abs(q.y - eu.y) < 1.3 && (c ? d < 0.75 && vEu < 2.2 : longe < 1.35);
        o.segura = alcanca ? o.segura + dt : Math.max(0, o.segura - dt * 2);
        q.a.base = longe < 2 ? 'aponta' : 'parado';
        if (o.segura > (c ? 0.9 : 0.45)) pegou = o;
      }
      q.update(dt);
      if (o.arma) {
        o.arma.mira = false;
        o.arma.update(dt, 0);
      }
    }
    return pegou;
  }

  /** Atira em vez de correr para agarrar? (quem joga está armado, atirou há pouco, ou foge com quatro estrelas) */
  private fogo(o: Oficial, dt: number, eu: Alvo & { dirige: Vehicle | null; some: boolean }, vEu: number): boolean {
    const { q } = o;
    const longe = q.longe(eu);
    const foge = this.nivel >= 4 && (longe > 7 || vEu > 4);
    if (eu.some || !(this.armado || this.ouviu > 0 || foge) || this.nivel < 2) return false;
    if (!o.arma) {
      o.arma = new NaMao(q);
      o.atira = 0.8 + Math.random() * 0.6;
    }
    if (!this.visto || longe > PM.ve) return false;
    q.a.base = 'parado';
    if (longe > PM.chega) q.vai(eu, 4.4, PM.chega - 1);
    else if (longe < 4) q.corre(Math.atan2(q.x - eu.x, q.z - eu.z), 2);
    else q.para();
    q.olhaPara(eu);
    o.segura = 0;
    const parado = Math.hypot(q.a.vu, q.a.vw) < 1.2;
    o.arma.mira = parado;
    o.atira -= dt;
    if (o.atira <= 0 && parado && o.arma.posse.mira > 0.8 && this.livre(q.x, q.y + 1.4, q.z, eu.x, eu.y + 1.1, eu.z) && !this.tapa?.({ x: q.x, y: q.y, z: q.z }, eu)) {
      this.dispara?.(o);
      if (--o.serie > 0) o.atira = 0.28 + Math.random() * 0.16;
      else {
        o.serie = 1 + Math.floor(Math.random() * (this.nivel >= 4 ? 4 : 3));
        o.atira = (this.nivel >= 4 ? 0.9 : 1.3) + Math.random() * 0.8;
      }
    }
    return true;
  }
  private nivel = 0;

  /** Este policial caiu: sai do serviço, e quem cuida do corpo é o arsenal. */
  perde(o: Oficial): Alguem {
    this.oficiais.splice(this.oficiais.indexOf(o), 1);
    o.viatura?.fora.splice(o.viatura.fora.indexOf(o), 1);
    o.arma?.fim();
    o.arma = null;
    return o.q;
  }

  /** Quem joga empurrou o policial: ele cambaleia. */
  empurrado(o: Oficial): void {
    o.tonto = 1.4;
    o.segura = 0;
    o.q.a.faz('leva');
  }
}
const d3 = (q: Alguem, p: { x: number; z: number }) => q.longe(p);
export type { Oficial };
