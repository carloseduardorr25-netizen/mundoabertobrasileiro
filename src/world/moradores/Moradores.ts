import * as THREE from 'three';
import T from '../../data/moradores.json';
import type { Action, Interactable } from '../../interaction/Interaction';
import type { Garage } from '../../vehicles/Vehicle';
import type { Transito } from '../../vehicles/Transito';
import { RAY_DOWN, RAY_DOWN_Y } from '../../vehicles/Vehicle';
import type { City } from '../city/City';
import type { Roundabout, Via } from '../city/CityData';
import { casasComPorta, frenteDaCasa } from '../city/portas';
import { terrainAt } from '../Terrain';
import { comenta, jeitoDoPovo } from '../../radio/povo';
import { ocupado, sorteia } from '../comercio/util';
import type { CtxServico } from '../servicos/Planta';
import { atende, type Servico } from '../servicos/dados';
import { contornos, pega, type Contorno } from './contorno';
import { Multidao, PASSADA, type Movimento } from './Multidao';
import { Racha, type Campo } from './Racha';
import { cadeiraNaCalcada, lugarDe, movimento, pesos, VISUAIS } from './rotina';

/** O chão é desenhado um pouco acima do relevo. */
const PISO = 0.05;
/** Altura do assento da cadeira de plástico e quanto o corpo desce para sentar. */
const SENTA = 0.45 - 0.8;

export interface Pessoa {
  vaga: number;
  visual: number;
  modo: 'anda' | 'solto' | 'conversa' | 'sentado';
  /** Passeando na areia ou na praça: para onde vai agora. */
  tx: number;
  tz: number;
  /** Por onde anda: via, metro ao longo dela, para que lado, e quanto fica do eixo. */
  via: Via;
  s: number;
  dir: 1 | -1;
  fora: number;
  foraAlvo: number;
  /** Contornando uma rotatória pela calçada: o caminho, para qual ponto dele vai e em que sentido. */
  roda: { c: Contorno; k: number; dir: 1 | -1 } | null;
  v: number;
  x: number;
  y: number;
  z: number;
  rumo: number;
  fase: number;
  /** Segundos parado (esperando o carro passar, falando com alguém). */
  espera: number;
  travado: number;
  paciencia: number;
  atento: number;
  naPista: boolean;
  chaoEm: number;
  chao: number;
  conversou: number;
  /** Segundos de susto que faltam: corre para longe. */
  medo: number;
  cadeira: number | null;
  longe: number;
  /** Vem um carro em cima: quanto falta para reagir (s). Quem demora não escapa. */
  reage?: number;
  /** Já reparou em quem joga (não fala de novo). */
  reparou?: boolean;
}

const D = new THREE.Vector3();

/** Cadeira de plástico branca, dessas de botar na calçada. */
function cadeiraDePlastico(): THREE.BufferGeometry {
  const pos: number[] = [];
  const cor: number[] = [];
  const bloco = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, k = 1) => {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).toNonIndexed();
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    pos.push(...g.attributes.position.array);
    for (let i = 0; i < g.attributes.position.count; i++) cor.push(k, k, k);
  };
  bloco(-0.24, 0.4, -0.22, 0.24, 0.43, 0.24);
  for (const x of [-0.23, 0.19]) for (const z of [-0.22, 0.19]) bloco(x, 0, z, x + 0.04, 0.4, z + 0.04, 0.92);
  for (let i = 0; i < 5; i++) bloco(-0.21 + i * 0.088, 0.45, -0.27, -0.21 + i * 0.088 + 0.062, 0.82, -0.245);
  bloco(-0.24, 0.8, -0.28, 0.24, 0.88, -0.245);
  for (const x of [-0.27, 0.22]) {
    bloco(x, 0.62, -0.26, x + 0.05, 0.65, 0.2);
    bloco(x, 0.4, 0.15, x + 0.04, 0.62, 0.19, 0.92);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
  g.computeVertexNormals();
  return g;
}
const CADEIRAS = 10;

export interface MundoDosMoradores {
  city: City;
  garage: Garage;
  transito: Transito;
  camera: THREE.PerspectiveCamera;
  servicos: Servico[];
  celular: boolean;
  campos: Campo[];
  /** Põe a marca vermelha no mapa. */
  marca: (x: number, z: number) => void;
}

/**
 * Os moradores: gente andando na calçada, conversando na esquina e, à noitinha, sentada na porta de
 * casa. Existem só em volta de quem joga; quantos e quem são depende da região, da hora e do dia.
 */
export class Moradores {
  private gente: Pessoa[] = [];
  /** Também desenha quem anda a cavalo e de carroça (`bichos/`). */
  readonly multidao: Multidao;
  readonly racha: Racha;
  private cadeiras: THREE.InstancedMesh;
  private vagasDeCadeira: boolean[] = Array.from({ length: CADEIRAS }, () => false);
  private frustum = new THREE.Frustum();
  private relogio = 0;
  private quadro = 0;
  private ultimo = new THREE.Vector3(1e9, 0, 0);
  private perto: Pessoa | null = null;
  private item: Interactable;
  private gritou = 0;
  private pracas: { x: number; z: number; r: number }[];
  private readonly max: number;
  private readonly longe: number;

  constructor(
    private ctx: CtxServico,
    private m: MundoDosMoradores,
  ) {
    this.max = m.celular ? 14 : 28;
    this.longe = m.celular ? 72 : 105;
    this.pracas = m.servicos.filter((s) => s.tipo === 'praca').map((s) => ({ x: s.x, z: s.z, r: s.id === 12 ? 32 : 14 }));
    // (seis vagas a mais para o racha e três para quem anda a cavalo ou de carroça)
    this.multidao = new Multidao(ctx.b.scene, VISUAIS, this.max + 9);
    this.racha = new Racha(ctx.b.scene, this.multidao, m.campos, (x, z) => m.city.data.heightAt(x, z) + PISO);
    this.racha.onGol = (c, [a, b]) => {
      if (Math.hypot(ctx.player.position.x - c.x, ctx.player.position.z - c.z) < 26) ctx.hud.toast(`Goool! ${a} a ${b} no ${c.nome}.`, 3);
    };
    this.cadeiras = new THREE.InstancedMesh(cadeiraDePlastico(), new THREE.MeshLambertMaterial({ color: '#f1f0ea', vertexColors: true }), CADEIRAS);
    this.cadeiras.name = 'cadeiras na calçada';
    this.cadeiras.frustumCulled = false;
    this.cadeiras.userData.sempre = true;
    this.cadeiras.receiveShadow = true;
    this.cadeiras.visible = false;
    for (let i = 0; i < CADEIRAS; i++) this.cadeiras.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
    ctx.b.scene.add(this.cadeiras);
    this.item = ctx.ix.add({
      name: 'Morador',
      pos: new THREE.Vector3(0, -1e4, 0),
      radius: 1.7,
      passagem: 0.9,
      actions: () => {
        const p = this.perto;
        if (!p || ocupado() || ctx.player.anchor || ctx.player.carregando) return [];
        const outras = this.aoLado?.(p) ?? [];
        if (outras.length) return outras;
        return [{ label: 'Conversar', run: () => this.conversa(p) }, { label: 'Pedir informação', run: () => this.informa(p) }];
      },
    });
  }

  /** O que mais dá para fazer com quem está do lado (assaltar, com uma arma na mão). */
  aoLado: ((p: Pessoa) => Action[]) | null = null;
  /** Aluno, ou gente perto da escola: nunca é atropelada. */
  protegida(p: Pessoa): boolean {
    return VISUAIS[p.visual].quem === 'escola' || this.m.servicos.some((s) => s.tipo === 'escola' && Math.hypot(s.x - p.x, s.z - p.z) < 120);
  }
  /** Esta pessoa sai daqui: outra parte do jogo cuida dela agora. */
  leva(p: Pessoa): void {
    if (this.gente.includes(p)) this.tira(p);
  }

  get quantos(): number {
    return this.gente.length;
  }
  /** Para os testes: quem está na rua. */
  get lista(): readonly Pessoa[] {
    return this.gente;
  }

  /** Confusão neste lugar: quem está em pé por perto corre para longe. */
  assusta(x: number, z: number, raio: number): void {
    const Q = { x: 0, z: 0, dx: 0, dz: 0 };
    for (const p of this.gente) {
      if (p.modo === 'sentado' || p.modo === 'solto' || p.roda || Math.hypot(p.x - x, p.z - z) > raio) continue;
      p.modo = 'anda';
      p.medo = 5 + Math.random() * 4;
      p.espera = 0;
      this.em(p.via, p.s, 0, Q);
      p.dir = (p.x - x) * Q.dx + (p.z - z) * Q.dz > 0 ? 1 : -1;
    }
  }

  // ------------------------------------------------------------ quem aparece

  private aqui(x: number, z: number): string {
    const r = this.m.city.data.regionAt(x, z);
    return r ? lugarDe(r.id, r.classe) : 'rur';
  }

  private meta(x: number, z: number): number {
    const { clock } = this.ctx;
    const lugar = this.aqui(x, z);
    const cheio = { cen: 1, pop: 0.85, praia: 0.9, ind: 0.6, pub: 0.7, med: 0.6, lagoa: 0.6, rica: 0.4 }[lugar] ?? 0.15;
    return Math.round(this.max * cheio * movimento(lugar, clock.hour, clock.weekday));
  }

  private sorteiaVisual(x: number, z: number, filtro?: (quem: string) => boolean): number {
    const { clock } = this.ctx;
    const w = pesos(this.aqui(x, z), clock.hour, clock.weekday);
    const usados = new Set(this.gente.map((p) => p.visual));
    // (dois iguais lado a lado, nunca)
    const perto = new Set(this.gente.filter((p) => Math.hypot(p.x - x, p.z - z) < 16).map((p) => p.visual));
    // cada peso se divide entre os visuais daquele jeito; quem já está na rua quase não se repete
    const l = VISUAIS.map((q) => (filtro && !filtro(q.quem) ? 0 : w[q.quem] / VISUAIS.filter((o) => o.quem === q.quem).length));
    const f = l.map((q, i) => q * (perto.has(i) ? 1e-6 : usados.has(i) ? 0.12 : 1));
    let r = Math.random() * f.reduce((a, b) => a + b, 0);
    for (let i = 0; i < f.length; i++) if ((r -= f[i]) <= 0) return i;
    return 0;
  }

  /** Dá para aparecer (ou sumir) aqui sem ninguém ver? */
  private escondido(x: number, z: number): boolean {
    const c = this.m.camera.position;
    const d = Math.hypot(x - c.x, z - c.z);
    if (d > this.longe * 0.82) return true;
    if (d < 14) return false;
    return !this.frustum.intersectsSphere(new THREE.Sphere(D.set(x, this.m.city.data.heightAt(x, z) + 1, z), 1.6));
  }

  /** Limites de quanto se anda do eixo da via: da beira de fora do meio-fio até a parede das casas. */
  private faixa(v: Via): [number, number] {
    if (v.pedestre) return [0, Math.max(0.1, v.largura / 2 - 0.75)];
    if (!v.calcada) return [v.largura / 2 - 0.55, v.largura / 2 - 0.2];
    const larg = (v.largura - v.pista) / 2;
    return [v.pista / 2 + Math.min(0.55, larg * 0.35), v.largura / 2 - Math.min(0.55, larg * 0.32)];
  }

  private em(v: Via, s: number, fora: number, sai: { x: number; z: number; dx: number; dz: number }): void {
    // busca binária do pedaço
    let a = 0;
    let b = v.s.length - 2;
    while (a < b) {
      const k = (a + b + 1) >> 1;
      if (v.s[k] <= s) a = k;
      else b = k - 1;
    }
    const t = THREE.MathUtils.clamp((s - v.s[a]) / Math.max(0.01, v.s[a + 1] - v.s[a]), 0, 1);
    const dx = v.dx[a] + (v.dx[a + 1] - v.dx[a]) * t;
    const dz = v.dz[a] + (v.dz[a + 1] - v.dz[a]) * t;
    const l = Math.hypot(dx, dz) || 1;
    sai.dx = dx / l;
    sai.dz = dz / l;
    sai.x = v.x[a] + (v.x[a + 1] - v.x[a]) * t - sai.dz * fora;
    sai.z = v.z[a] + (v.z[a + 1] - v.z[a]) * t + sai.dx * fora;
  }

  /** Lugar aberto onde se passeia fora da rua: a areia da praia e as praças. */
  private aberto(x: number, z: number): boolean {
    const { data } = this.m.city;
    if (data.outside(x, z, 4) || data.viaAt(x, z, 1)) return false;
    const agua = data.waterLevelAt(x, z);
    if (agua !== null && agua > data.heightAt(x, z) - 0.12) return false;
    if (this.pracas.some((p) => Math.hypot(p.x - x, p.z - z) < p.r)) return true;
    if (data.regionAt(x, z)?.id !== 'praia' || terrainAt(x, z).id !== 'areia') return false;
    // (nada de nascer dentro de quiosque ou de casa)
    const F = this.ctx.b.physics;
    const gy = data.heightAt(x, z);
    const hit = F.world.castRay(new F.R.Ray({ x, y: gy + 14, z }, RAY_DOWN), 13.4, true, F.R.QueryFilterFlags.EXCLUDE_SENSORS);
    return !hit;
  }

  private passeia(p: Pessoa, dt: number): Movimento {
    if (p.espera > 0) {
      p.espera -= dt;
      return 'parado';
    }
    p.atento -= dt;
    let [dx, dz] = [p.tx - p.x, p.tz - p.z];
    let d = Math.hypot(dx, dz);
    if (d < 0.5 || (p.atento <= 0 && p.longe < 38 && this.bloqueado(p, dx / d, dz / d))) {
      // chegou (ou tem alguma coisa na frente): olha em volta e escolhe outro rumo
      if (d < 0.5) p.espera = Math.random() < 0.5 ? 2 + Math.random() * 7 : 0;
      for (let k = 0; k < 8; k++) {
        const a = p.rumo + (Math.random() - 0.5) * (k < 4 ? 2.4 : 6.2);
        const r = 5 + Math.random() * 14;
        const [x, z] = [p.x + Math.sin(a) * r, p.z + Math.cos(a) * r];
        if (!this.aberto(x, z)) continue;
        [p.tx, p.tz] = [x, z];
        break;
      }
      p.atento = 0.3;
      return 'parado';
    }
    if (p.atento <= 0) p.atento = 0.3;
    [dx, dz, d] = [dx / d, dz / d, 1];
    this.vira(p, Math.atan2(dx, dz), dt * 4);
    p.x += Math.sin(p.rumo) * p.v * dt;
    p.z += Math.cos(p.rumo) * p.v * dt;
    p.fase += (p.v * dt) / (PASSADA[VISUAIS[p.visual].passo] * VISUAIS[p.visual].tamanho);
    return VISUAIS[p.visual].passo;
  }

  /** A rotatória que está até `folga` metros da borda deste ponto. */
  private rotatoria(x: number, z: number, folga: number): Roundabout | null {
    return this.m.city.data.roundabouts.find((r) => Math.hypot(x - r.x, z - r.z) < r.ro + folga) ?? null;
  }

  /** Vai pela calçada em volta da rotatória até a rua seguinte e continua por ela. */
  private contorna(p: Pessoa, dt: number): Movimento {
    const { data } = this.m.city;
    const q = p.roda!;
    const { x, z, rot } = q.c;
    p.naPista = false;
    const visual = VISUAIS[p.visual];
    if (p.atento <= 0) {
      p.atento = 0.3;
      if (p.longe < 38 && this.bloqueado(p, Math.sin(p.rumo), Math.cos(p.rumo))) {
        p.travado++;
        if (p.travado > 7) {
          q.dir = q.dir === 1 ? -1 : 1;
          q.k = THREE.MathUtils.clamp(q.k + q.dir, 0, x.length - 1);
          p.travado = 0;
        }
      } else p.travado = Math.max(0, p.travado - 0.5);
    }
    const vel = p.travado > 3 ? 0.35 : p.v;
    const [dx, dz] = [x[q.k] - p.x, z[q.k] - p.z];
    const l = Math.hypot(dx, dz);
    const anda = Math.min(l, vel * dt);
    if (l > 1e-4) {
      p.x += (dx / l) * anda;
      p.z += (dz / l) * anda;
      this.vira(p, Math.atan2(dx, dz), dt * 6);
    }
    if (l - anda < 0.3) {
      q.k += q.dir;
      if (q.k < 0 || q.k >= x.length) {
        // chegou no outro braço: segue pela calçada dele, para longe da rotatória
        const n = data.viaAt(p.x, p.z, 1);
        const Q = { x: 0, z: 0, dx: 0, dz: 0 };
        if (n && n.via.calcada && !n.via.pedestre && n.via.tipo !== 'anel' && !this.naPonte(n.via, n.s)) {
          this.em(n.via, n.s, 0, Q);
          p.via = n.via;
          p.s = n.s;
          p.dir = (p.x - rot.x) * Q.dx + (p.z - rot.z) * Q.dz > 0 ? 1 : -1;
          p.fora = -(p.x - Q.x) * Q.dz + (p.z - Q.z) * Q.dx;
          const [f0, f1] = this.faixa(n.via);
          p.foraAlvo = Math.sign(p.fora) * (f0 + Math.random() * (f1 - f0));
          p.roda = null;
        } else {
          q.dir = q.dir === 1 ? -1 : 1;
          q.k = THREE.MathUtils.clamp(q.k, 0, x.length - 1);
        }
      }
    }
    const corre = visual.quem === 'corrida' && vel > 2;
    p.fase += (vel * dt) / (PASSADA[corre ? 'corre' : visual.passo] * visual.tamanho);
    return corre ? 'corre' : visual.passo;
  }

  /** Chegando numa rotatória: pega a calçada em volta dela; sem calçada, dá meia-volta. */
  private chegaNaRoda(p: Pessoa): void {
    // (caminho sem calçada só para na beira da roda)
    const temCalcada = p.via.calcada && !p.via.pedestre;
    const r = this.rotatoria(p.x, p.z, temCalcada ? 13 : 2);
    if (!r) return;
    const Q = { x: 0, z: 0, dx: 0, dz: 0 };
    this.em(p.via, p.s, 0, Q);
    if (((p.x - r.x) * Q.dx + (p.z - r.z) * Q.dz) * p.dir > 0) return;
    const { data } = this.m.city;
    // (atravessando uma rua na esquina: primeiro termina de atravessar)
    if (temCalcada && data.onCarriageway(p.x, p.z) && Math.hypot(p.x - r.x, p.z - r.z) > r.ro + 2) return;
    const q = temCalcada ? pega(contornos(data, r), p.x, p.z, 5) : null;
    const livre = q && [0, 0.25, 0.5, 0.75].every((t) => !data.onCarriageway(p.x + (q.c.x[q.k] - p.x) * t, p.z + (q.c.z[q.k] - p.z) * t));
    if (livre) p.roda = { ...q, dir: q.k < q.c.x.length / 2 ? 1 : -1 };
    else p.dir = p.dir === 1 ? -1 : 1;
  }

  private naPonte(v: Via, s: number): boolean {
    return v.bridges.some((b) => s > b.s0 - 1.5 && s < b.s1 + 1.5);
  }

  private poe(p: Partial<Pessoa> & Pick<Pessoa, 'via' | 's' | 'x' | 'z' | 'rumo' | 'modo'>, visual: number): Pessoa | null {
    const vaga = this.multidao.pega(visual);
    if (vaga === null) return null;
    const y = this.m.city.data.pisoEm(p.x, p.z);
    const q: Pessoa = {
      vaga, visual, dir: 1, fora: 0, foraAlvo: 0, roda: null, v: 1.2, y, fase: Math.random(), espera: 0, travado: 0, paciencia: 0, atento: Math.random(), naPista: false, chaoEm: 0, chao: y, conversou: 0, medo: 0, cadeira: null, longe: 1e9, tx: p.x, tz: p.z, ...p,
    };
    this.gente.push(q);
    return q;
  }

  private tira(p: Pessoa): void {
    this.gente.splice(this.gente.indexOf(p), 1);
    this.multidao.solta(p.vaga);
    if (p.cadeira !== null) {
      this.vagasDeCadeira[p.cadeira] = false;
      this.cadeiras.setMatrixAt(p.cadeira, new THREE.Matrix4().makeScale(0, 0, 0));
      this.cadeiras.instanceMatrix.needsUpdate = true;
    }
    if (this.perto === p) this.perto = null;
  }

  private nasce(cheio: boolean): boolean {
    const { data } = this.m.city;
    const c = this.m.camera.position;
    const Q = { x: 0, z: 0, dx: 0, dz: 0 };
    for (let k = 0; k < 24; k++) {
      const a = Math.random() * Math.PI * 2;
      const d = (cheio ? 8 : 16) + Math.random() * (this.longe * 0.92 - 16);
      const [ax, az] = [c.x + Math.sin(a) * d, c.z + Math.cos(a) * d];
      const n = data.viaAt(ax, az);
      if (!n && this.aberto(ax, az) && (cheio ? d > 7 : this.escondido(ax, az)) && !this.gente.some((p) => Math.hypot(p.x - ax, p.z - az) < 4)) {
        const visual = this.sorteiaVisual(ax, az, (q) => q !== 'corrida');
        this.poe({ via: data.vias[0], s: 0, x: ax, z: az, rumo: Math.random() * 6.28, modo: 'solto', v: 0.8 + Math.random() * 0.5 }, visual);
        return true;
      }
      if (!n || n.via.tipo === 'estrada_serra' || n.via.tipo === 'anel' || this.naPonte(n.via, n.s) || this.rotatoria(ax, az, 14)) continue;
      const [f0, f1] = this.faixa(n.via);
      const lado = Math.random() < 0.5 ? 1 : -1;
      const fora = lado * (f0 + Math.random() * (f1 - f0));
      this.em(n.via, n.s, fora, Q);
      // (na esquina ninguém nasce no meio da rua)
      if (n.via.calcada && data.onCarriageway(Q.x, Q.z)) continue;
      if (data.waterLevelAt(Q.x, Q.z) !== null && data.waterLevelAt(Q.x, Q.z)! > data.heightAt(Q.x, Q.z)) continue;
      if (cheio ? Math.hypot(Q.x - c.x, Q.z - c.z) < 7 : !this.escondido(Q.x, Q.z)) continue;
      if (this.gente.some((p) => Math.hypot(p.x - Q.x, p.z - Q.z) < 3)) continue;
      const dir = Math.random() < 0.5 ? 1 : -1;
      const visual = this.sorteiaVisual(Q.x, Q.z);
      const quem = VISUAIS[visual].quem;
      const largo = n.via.calcada && (n.via.largura - n.via.pista) / 2 > 1.6;
      // (na esquina, nenhum dos dois pode ficar com o pé no asfalto)
      const papo = [-0.7, 0.7].every((t) => !data.onCarriageway(Q.x + Q.dx * t, Q.z + Q.dz * t));
      if (quem !== 'corrida' && largo && papo && Math.random() < 0.16 && this.gente.length + 2 <= this.max) {
        // dupla de papo, um de frente para o outro
        const u = { x: Q.dx * 0.42, z: Q.dz * 0.42 };
        this.poe({ via: n.via, s: n.s, x: Q.x - u.x, z: Q.z - u.z, rumo: Math.atan2(u.x, u.z), modo: 'conversa', fora, foraAlvo: fora }, visual);
        this.poe({ via: n.via, s: n.s, x: Q.x + u.x, z: Q.z + u.z, rumo: Math.atan2(-u.x, -u.z), modo: 'conversa', fora, foraAlvo: fora }, this.sorteiaVisual(Q.x, Q.z, (q) => q !== 'corrida'));
        return true;
      }
      const v = quem === 'corrida' ? 2.6 + Math.random() * 0.6 : (quem === 'idoso' ? 0.8 : 1.15) + Math.random() * 0.35;
      this.poe({ via: n.via, s: n.s, x: Q.x, z: Q.z, rumo: Math.atan2(Q.dx * dir, Q.dz * dir), modo: 'anda', dir, fora, foraAlvo: fora, v }, visual);
      return true;
    }
    return false;
  }

  /** A vizinhança bota as cadeiras na porta e fica vendo a rua. */
  private senta(cheio: boolean): void {
    const { data } = this.m.city;
    const c = this.m.camera.position;
    if (this.gente.filter((p) => p.modo === 'sentado').length > (this.m.celular ? 4 : 7)) return;
    const R = this.longe * 0.8;
    const casas = casasComPorta(data, c.x - R, c.z - R, c.x + R, c.z + R).filter((q) => q.largura < 11);
    for (let k = 0; k < 14 && casas.length; k++) {
      const h = casas.splice(Math.floor(Math.random() * casas.length), 1)[0];
      const f = frenteDaCasa(data, h);
      if (!f) continue;
      const [n, s] = [Math.cos(h.ang), Math.sin(h.ang)];
      const via = data.viaAt(f.x, f.z);
      if (!via || (!via.via.calcada && !via.via.pedestre) || via.via.largura - via.via.pista < 2.4) continue;
      const d = Math.hypot(f.x - c.x, f.z - c.z);
      if (d < 9 || d > R || (!cheio && !this.escondido(f.x, f.z)) || this.gente.some((p) => Math.hypot(p.x - f.x, p.z - f.z) < 9)) continue;
      const quantos = 2 + (Math.random() < 0.4 ? 1 : 0);
      const lado = Math.random() < 0.5 ? 1 : -1;
      const livres = this.vagasDeCadeira.map((q, i) => (q ? -1 : i)).filter((i) => i >= 0);
      if (livres.length < quantos || this.gente.length + quantos > this.max) return;
      const lugares: [number, number][] = [];
      for (let i = 0; i < quantos; i++) {
        const t = lado * (0.95 + i * 0.8);
        lugares.push([f.x - n * 0.25 - s * t, f.z - s * 0.25 + n * t]);
      }
      // calçada plana, fora da pista
      const y0 = data.heightAt(f.x, f.z);
      if (lugares.some(([x, z]) => data.onCarriageway(x + n * 0.4, z + s * 0.4) || Math.abs(data.heightAt(x, z) - y0) > 0.14)) continue;
      lugares.forEach(([x, z], i) => {
        const rumo = Math.atan2(n, s) + (i - (quantos - 1) / 2) * -0.35 * lado;
        const p = this.poe({ via: via.via, s: via.s, x, z, rumo, modo: 'sentado' }, this.sorteiaVisual(x, z, (q) => q === 'geral' || q === 'idoso'));
        if (!p) return;
        p.cadeira = livres[i];
        this.vagasDeCadeira[livres[i]] = true;
      });
      return;
    }
  }

  private povoa(cheio: boolean): void {
    const c = this.m.camera.position;
    const { clock, player } = this.ctx;
    // (voando alto não se vê ninguém)
    const alto = c.y - this.m.city.data.heightAt(c.x, c.z) > 60;
    const meta = alto ? 0 : this.meta(c.x, c.z);
    for (const p of [...this.gente]) {
      const d = Math.hypot(p.x - c.x, p.z - c.z);
      if (d > this.longe || alto || (d > 45 && this.gente.length > meta + 2 && this.escondido(p.x, p.z))) this.tira(p);
    }
    if (alto || player.flying) return;
    if (cadeiraNaCalcada(this.aqui(c.x, c.z), clock.hour)) this.senta(cheio);
    for (let k = 0; k < (cheio ? meta * 2 : 2) && this.gente.length < meta; k++) this.nasce(cheio);
  }

  // ------------------------------------------------------------ andar

  /** Altura do chão: perto de quem joga confere degraus, calçadas altas e pontes. */
  private chaoDe(p: Pessoa): number {
    const gy = this.m.city.data.heightAt(p.x, p.z);
    if (p.longe > 40) return this.m.city.data.pisoEm(p.x, p.z);
    const F = this.ctx.b.physics;
    const topo = Math.max(gy, p.y) + 1.1;
    const ray = new F.R.Ray({ x: p.x, y: topo, z: p.z }, RAY_DOWN);
    const hit = F.world.castRay(ray, 3.2, true, F.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, (c) => !c.parent() || c.parent()!.isFixed());
    const hy = hit ? topo - hit.timeOfImpact * RAY_DOWN_Y : gy;
    return hy > gy + 0.03 ? Math.min(hy, p.y + 0.5) : gy + PISO;
  }

  /** Tem parede, poste ou carro parado logo na frente? */
  private bloqueado(p: Pessoa, dx: number, dz: number): boolean {
    const F = this.ctx.b.physics;
    const ray = new F.R.Ray({ x: p.x, y: p.y + 0.75, z: p.z }, { x: dx, y: 0, z: dz });
    return !!F.world.castRay(ray, 1.15, true, F.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, (c) => c.isEnabled());
  }

  private vemCarro(x: number, z: number): boolean {
    for (const c of this.m.transito.cars) {
      const g = c.group.position;
      const [dx, dz] = [x - g.x, z - g.z];
      const d = Math.hypot(dx, dz);
      if (d < 3.5 || (c.v > 0.6 && d < 7 + c.v * 2.2 && dx * c.hx + dz * c.hz > 0)) return true;
    }
    const v = this.m.garage.driving;
    return !!v && Math.abs(v.speed) > 1 && Math.hypot(v.position.x - x, v.position.z - z) < 8 + Math.abs(v.speed) * 1.6;
  }

  private anda(p: Pessoa, dt: number): Movimento {
    const { data } = this.m.city;
    const Q = { x: 0, z: 0, dx: 0, dz: 0 };
    const v = p.via;
    const fim = v.s[v.s.length - 1];
    const visual = VISUAIS[p.visual];
    p.atento -= dt;
    if (p.espera > 0) {
      p.espera -= dt;
      return 'parado';
    }
    if (p.roda) return this.contorna(p, dt);
    const [f0, f1] = this.faixa(v);
    this.em(v, p.s, p.fora, Q);
    const [ux, uz] = [Q.dx * p.dir, Q.dz * p.dir];
    if (p.atento <= 0) {
      p.atento = 0.25 + Math.random() * 0.1;
      // meio-fio: olha os carros antes de atravessar
      const adiante = v.calcada && !v.pedestre && data.onCarriageway(p.x + ux * 1.1, p.z + uz * 1.1);
      const naPista = v.calcada && !v.pedestre && data.onCarriageway(p.x, p.z);
      if (adiante && !naPista && p.paciencia < 9 && this.vemCarro(p.x + ux * 3, p.z + uz * 3)) {
        p.paciencia += 0.6;
        p.espera = 0.6;
        return 'parado';
      }
      if (naPista) p.paciencia = 0;
      p.naPista = naPista;
      if (p.longe < 38 && !naPista && this.bloqueado(p, ux, uz)) {
        p.travado++;
        const lado = Math.sign(p.fora) || 1;
        // desvia para o outro lado da calçada; se não der, volta
        const a = Math.abs(p.fora);
        p.foraAlvo = lado * (a - f0 > (f1 - f0) / 2 ? f0 : f1);
        if (v.pedestre) p.foraAlvo = p.fora > 0 ? -f1 : f1;
        if (p.travado > 7) {
          p.dir = p.dir === 1 ? -1 : 1;
          p.travado = 0;
        }
      } else if (p.travado) p.travado = Math.max(0, p.travado - 0.5);
    }
    let vel = p.medo > 0 ? 4.3 : p.travado > 3 ? 0.35 : p.v;
    if (p.naPista) vel = Math.max(vel, 1.5);
    const s = p.s + p.dir * vel * dt;
    if (s < 0.6 || s > fim - 0.6 || this.naPonte(v, s)) {
      p.dir = p.dir === 1 ? -1 : 1;
      // volta pela mesma calçada, um pouco mais para o lado
      p.foraAlvo = (Math.sign(p.fora) || 1) * (f0 + Math.random() * (f1 - f0));
    } else p.s = s;
    p.fora += THREE.MathUtils.clamp(p.foraAlvo - p.fora, -1.1 * dt, 1.1 * dt);
    this.em(v, p.s, p.fora, Q);
    p.x = Q.x;
    p.z = Q.z;
    this.vira(p, Math.atan2(Q.dx * p.dir, Q.dz * p.dir), dt * 6);
    this.chegaNaRoda(p);
    const corre = (visual.quem === 'corrida' || p.medo > 0) && vel > 2;
    p.fase += (vel * dt) / (PASSADA[corre ? 'corre' : visual.passo] * visual.tamanho);
    return corre ? 'corre' : visual.passo;
  }

  private vira(p: Pessoa, rumo: number, k: number): void {
    const d = THREE.MathUtils.euclideanModulo(rumo - p.rumo + Math.PI, Math.PI * 2) - Math.PI;
    p.rumo += d * Math.min(1, k);
  }

  /** Abre caminho para quem joga e pula fora do veículo dele. */
  private desvia(p: Pessoa, dt: number): void {
    const { player } = this.ctx;
    const v = this.m.garage.driving;
    if (v) {
      const [dx, dz] = [p.x - v.position.x, p.z - v.position.z];
      const d = Math.hypot(dx, dz);
      if (d > 34) return;
      const f = v.forward();
      const frente = dx * f.x + dz * f.z;
      const lado = dx * f.z - dz * f.x;
      const [hx, , hz] = v.spec.half;
      const vai = v.speed * 1.5 + Math.sign(v.speed || 1) * hz;
      const dentro = Math.abs(lado) < hx + 0.55 && (v.speed >= 0 ? frente > -hz - 0.4 && frente < Math.max(hz + 0.5, vai) : frente < hz + 0.4 && frente > Math.min(-hz - 0.5, vai));
      if (!dentro) return void (p.reage = undefined);
      const rapido = Math.abs(v.speed) > 2.5;
      if (rapido) {
        p.reage ??= this.protegida(p) ? 0 : 0.4 + Math.random() * 1.5 + (VISUAIS[p.visual].quem === 'idoso' ? 0.2 : 0);
        if ((p.reage -= dt) > 0) return;
      }
      const q = (lado >= 0 ? 1 : -1) * dt * (rapido ? 4.8 : 1.6);
      p.x += f.z * q;
      p.z -= f.x * q;
      this.solta(p);
      if (Math.abs(v.speed) > 5 && performance.now() - this.gritou > 7000) {
        this.gritou = performance.now();
        this.ctx.hud.toast(`"${sorteia(['Ei! Olha a frente, doido!', 'Quer me matar, é?', 'Calma aí, motorista!', 'Aqui é calçada, macho!'])}"`, 2.5);
      }
      return;
    }
    if (player.anchor || player.flying) return;
    const f = player.feet();
    const [dx, dz] = [p.x - f.x, p.z - f.z];
    const d = Math.hypot(dx, dz);
    if (d > 0.62 || d < 1e-3 || Math.abs(f.y - p.y) > 1.5) return;
    const k = Math.min(0.62 - d, 2.4 * dt) / d;
    p.x += dx * k;
    p.z += dz * k;
    this.solta(p);
  }

  /** Saiu do caminho: a volta para ele começa de onde está agora. */
  private solta(p: Pessoa): void {
    // (no contorno da rotatória basta seguir para o próximo ponto)
    if (p.modo !== 'anda' || p.roda) return;
    const Q = { x: 0, z: 0, dx: 0, dz: 0 };
    this.em(p.via, p.s, 0, Q);
    const [ex, ez] = [p.x - Q.x, p.z - Q.z];
    p.fora = -ex * Q.dz + ez * Q.dx;
    p.s = THREE.MathUtils.clamp(p.s + ex * Q.dx + ez * Q.dz, 0.7, p.via.s[p.via.s.length - 1] - 0.7);
  }

  // ------------------------------------------------------------ conversa

  private atende(p: Pessoa): void {
    p.espera = Math.max(p.espera, 6);
  }

  private falasDe(p: Pessoa): string[] {
    const { clock } = this.ctx;
    const F = T.falas as Record<string, string[]>;
    const h = clock.hour;
    const reg = this.m.city.data.regionAt(p.x, p.z);
    const l = [...F.geral, ...(h < 11 && h > 4 ? F.manha : h < 18 && h > 10 ? F.tarde : F.noite)];
    const lugar = this.aqui(p.x, p.z);
    for (const k of [lugar, lugar, reg?.id ?? '', VISUAIS[p.visual].quem]) if (F[k]) l.push(...F[k]);
    return l;
  }

  private conversa(p: Pessoa): void {
    const { hud, needs } = this.ctx;
    this.atende(p);
    const dica = Math.random() < 0.28;
    hud.toast(`"${comenta(this.ctx, 'rua', 0.5) ?? sorteia(dica ? T.dicas : this.falasDe(p))}"`, 5);
    if (p.conversou++ < 3) needs?.add('diversao', 2.5);
  }

  /** Quem mais está na rua a pé (vendedor que você chamou, quem joga na pelada): os carros esperam. */
  outros: { x: number; z: number }[] = [];
  /** Cena de conversa na rua: quem passa na frente da câmera não aparece. */
  filmando = false;
  private tampa(p: { x: number; z: number }, c: { x: number; z: number }, eu: { x: number; z: number }): boolean {
    const [dx, dz] = [eu.x - c.x, eu.z - c.z];
    const k = Math.max(0, Math.min(1, ((p.x - c.x) * dx + (p.z - c.z) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(p.x - c.x - dx * k, p.z - c.z - dz * k) < 1.7;
  }
  private reparo = 3;
  /** Quem passa cumprimenta quem tem fama boa e olha torto para quem apronta. */
  private repara(dt: number, eu: THREE.Vector3): void {
    const { ctx } = this;
    if ((this.reparo -= dt) > 0) return;
    this.reparo = 1.2;
    const r = ctx.crime?.reputacao ?? 50;
    const jeito = jeitoDoPovo(r);
    if (!jeito || !ctx.baloes || ctx.player.anchor || ctx.crime?.nivel) return;
    const p = this.gente.find((q) => !q.reparou && q.medo <= 0 && !q.naPista && Math.hypot(q.x - eu.x, q.z - eu.z) < 5.5 && Math.abs(q.y - eu.y) < 1.5);
    if (!p) return;
    p.reparou = true;
    const texto = comenta(ctx, 'passa', 0.75);
    if (!texto) return;
    const alto = (p.modo === 'sentado' ? 1.3 : 1.72) * VISUAIS[p.visual].tamanho;
    ctx.baloes.diz(p, texto, () => ({ x: p.x, y: p.y + alto, z: p.z }));
    this.reparo = 7;
    // (perigoso: sai de perto; os outros param e olham)
    if (r < 20 && p.modo !== 'sentado') p.medo = 3;
    else p.espera = Math.max(p.espera, 2.4);
  }

  private informa(p: Pessoa): void {
    const { ctx } = this;
    this.atende(p);
    const { x, z } = ctx.player.position;
    const busca = (tipos: string[]) => {
      const l = this.m.servicos.filter((s) => tipos.includes(s.tipo) && s.portas.length && s.id !== 140 && atende(s, ctx.clock));
      return l.map((s) => ({ s, d: Math.hypot(s.x - x, s.z - z) })).sort((a, b) => a.d - b.d)[0] ?? null;
    };
    const op = (nome: string, tipos: string[], cor: string) => {
      const q = busca(tipos);
      return {
        nome,
        detalhe: q ? `${q.s.nome} · ${Math.round(q.d / 10) * 10} m` : 'Tá tudo fechado a esta hora',
        cor,
        botao: q ? 'Marcar' : '—',
        faz: () => {
          if (!q) return;
          const f = q.s.portas[0];
          this.m.marca(f.x, f.z);
          ctx.hud.toast(`"${q.s.nome}? É ${pontoCardeal(f.x - x, f.z - z)}, uns ${Math.round(q.d / 10) * 10} metros. Marquei aí no teu mapa."`, 6);
        },
      };
    };
    ctx.escolha.open('INFORMAÇÃO', '"Tá procurando o quê?"', [
      op('Onde comer', ['restaurante', 'pizzaria', 'padaria', 'sorveteria', 'bar'], '#d9702e'),
      op('Fazer compras', ['supermercado', 'bodega'], '#2f8f3a'),
      op('Farmácia', ['farmacia'], '#2c63b8'),
      op('Médico', ['hospital', 'ubs'], '#c62828'),
      op('Roupa e calçado', ['roupas', 'calcados', 'variedades'], '#8a3f8a'),
      op('Dormir', ['hotel'], '#5a4a8a'),
    ]);
  }

  // ------------------------------------------------------------ cada quadro

  /** `ativo`: dentro de um serviço a rua não existe. */
  update(dt: number, ativo: boolean): void {
    this.cadeiras.visible = ativo && this.vagasDeCadeira.some(Boolean);
    if (!ativo) {
      for (const p of this.gente) this.multidao.poe(p.vaga, p.x, p.y, p.z, p.rumo, 1, 'parado', 0, -1, false);
      this.item.pos.y = -1e4;
      this.perto = null;
      this.racha.some();
      return;
    }
    if (dt <= 0) return;
    const { camera } = this.m;
    const c = camera.position;
    this.quadro++;
    this.relogio -= dt;
    const pulou = c.distanceToSquared(this.ultimo) > 60 * 60;
    this.ultimo.copy(c);
    if (pulou || this.relogio <= 0) {
      this.frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      this.relogio = 0.5;
      if (pulou) for (const p of [...this.gente]) if (Math.hypot(p.x - c.x, p.z - c.z) > this.longe) this.tira(p);
      this.povoa(pulou);
    }
    const eu = this.ctx.player.feet();
    this.repara(dt, eu);
    const atravessando: Pessoa[] = [];
    let perto: Pessoa | null = null;
    let dPerto = 1.6;
    let mexeu = false;
    const ordem = this.gente.map((p) => ({ p, d: (p.longe = Math.hypot(p.x - c.x, p.z - c.z)) })).sort((a, b) => a.d - b.d);
    ordem.forEach(({ p, d }, i) => {
      let mov: Movimento = 'parado';
      const visual = VISUAIS[p.visual];
      p.medo = Math.max(0, p.medo - dt);
      const de = Math.hypot(p.x - eu.x, p.z - eu.z);
      if (p.modo === 'anda' || p.modo === 'solto') {
        mov = p.modo === 'anda' ? this.anda(p, dt) : this.passeia(p, dt);
        if (mov === 'parado') p.fase += dt / 5;
        // quem está falando olha para quem joga
        if (p.espera > 0 && de < 3) {
          this.vira(p, Math.atan2(eu.x - p.x, eu.z - p.z), dt * 5);
          if (mov === 'parado') (mov = 'conversa'), (p.fase += dt / 20);
        }
      } else {
        p.espera = Math.max(0, p.espera - dt);
        mov = p.modo === 'sentado' ? 'sentado' : Math.floor(p.fase * 0.5 + p.vaga * 0.5) % 2 ? 'conversa' : 'parado';
        p.fase += dt / (p.modo === 'sentado' ? 7 : 4);
      }
      if (p.modo !== 'sentado' && d < 36) this.desvia(p, dt);
      if (p.naPista && p.modo === 'anda') atravessando.push(p);
      p.chaoEm -= dt;
      if (p.chaoEm <= 0) {
        p.chaoEm = p.longe < 40 ? 0.18 : 0.6;
        p.chao = this.chaoDe(p);
      }
      p.y += (p.chao - p.y) * Math.min(1, dt * 9);
      if (p.cadeira !== null) {
        this.cadeiras.setMatrixAt(p.cadeira, new THREE.Matrix4().makeRotationY(p.rumo).setPosition(p.x, p.y, p.z));
        mexeu = true;
      }
      if (de < dPerto && Math.abs(eu.y - p.y) < 1.2) {
        dPerto = de;
        perto = p;
      }
      const nivel = this.filmando && this.tampa(p, c, eu) ? -1 : d < 9 && i < 4 ? 0 : d < (this.m.celular ? 22 : 34) && i < 12 ? 1 : 2;
      this.multidao.poe(p.vaga, p.x, p.y + (p.modo === 'sentado' ? SENTA * visual.tamanho : 0), p.z, p.rumo, visual.tamanho, mov, p.fase, nivel, nivel >= 0 && d < 32);
    });
    this.racha.update(dt, c, eu.x, eu.z, !this.ctx.player.anchor && !this.ctx.player.flying, this.longe);
    this.multidao.termina();
    if (mexeu) this.cadeiras.instanceMatrix.needsUpdate = true;
    this.m.transito.pedestres = [...atravessando, ...this.outros];
    this.perto = perto;
    const q = perto as Pessoa | null;
    if (q) this.item.pos.set(q.x, q.y + 1.25, q.z);
    else this.item.pos.y = -1e4;
  }
}

const pontoCardeal = (dx: number, dz: number): string => (Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'pro lado do nascente' : 'pro lado do poente') : dz > 0 ? 'pro lado do sul' : 'pro lado do norte');
