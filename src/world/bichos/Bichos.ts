import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { Voz } from '../../core/Audio';
import type { Interactable } from '../../interaction/Interaction';
import type { CtxServico } from '../servicos/Planta';
import { SENTADO, type Apoio, type CharacterModel } from '../../player/CharacterModel';
import type { MundoDosMoradores } from '../moradores/Moradores';
import type { Moradores } from '../moradores/Moradores';
import { VISUAIS } from '../moradores/rotina';
import { ocupado, sorteia } from '../comercio/util';
import { RAY_DOWN, RAY_DOWN_Y } from '../../vehicles/Vehicle';
import type { Via } from '../city/CityData';
import { MURO_REC } from '../city/muros';
import { terrainAt } from '../Terrain';
import { Bando, FICHAS, passada, type Especie, type Gesto } from './Bando';
import { DE_AVE } from './aves';
import { LUGARES, POR_BAIRRO, type Lugar, type Sorteio, type Turma } from './lugares';
import { CARROCA } from './outros';

/** O chão é desenhado um pouco acima do relevo. */
const PISO = 0.05;
/** Quantos bichos de casa, da loja e de rua podem aparecer ao mesmo tempo. */
const PETS = 12;
const TAU = Math.PI * 2;
/** Assento da sela, no cavalo (altura e quanto fica à frente do meio dele). */
const SELA = { y: 1.31, z: 0.12 };
const NA_SELA: Apoio = { pes: [[0.36, -0.6, 0.12], [-0.36, -0.6, 0.12]], maos: [[0.06, 0.18, 0.34], [-0.06, 0.18, 0.34]], tronco: 0.04, pontas: [-0.1, -0.1] };

type Jeito = Lugar['jeito'] | 'gato' | 'muro' | 'passarinho' | 'toca' | 'estrada';

interface Grupo {
  jeito: Jeito;
  /** De onde veio: um lugar certo ou o sorteio do bairro. */
  lugar: Lugar | null;
  sorteio: keyof Sorteio | null;
  x: number;
  z: number;
  r: number;
  bichos: Bicho[];
  /** Rodando no céu ou nadando: em que ponto da volta está. */
  t: number;
  muro?: { ax: number; az: number; bx: number; bz: number; alto: number };
  via?: { v: Via; s: number; dir: 1 | -1; fora: number; vel: number; pausa: number; gente: number | null };
}

export interface Bicho {
  vaga: number;
  especie: Especie;
  variante: number;
  tam: number;
  g: Grupo;
  x: number;
  y: number;
  z: number;
  rumo: number;
  inclina: number;
  gesto: Gesto;
  fase: number;
  /** Segundos até escolher outra coisa para fazer. */
  t: number;
  /** Indo para algum lugar (null: parado). */
  alvo: { x: number; z: number } | null;
  v: number;
  medo: number;
  atento: number;
  travado: number;
  chao: number;
  chaoEm: number;
  /** Segundos em que acompanha quem fez carinho, ou corre atrás de uma moto. */
  segue: number;
  persegue: number;
  folego: number;
  late: number;
  /** Voando: por onde vai passar e a velocidade de agora. */
  rota: THREE.Vector3[] | null;
  vel: THREE.Vector3;
  /** O caranguejo dentro da toca (0 fora, 1 dentro). */
  toca: number;
  /** Recebendo carinho ou montado: outro cuida do lugar dele. */
  preso: boolean;
  longe: number;
}

/** Bicho grande segura quem anda: meia largura, meia altura e meio comprimento da caixa. */
const CAIXA: Partial<Record<Especie, [number, number, number]>> = { vaca: [0.32, 0.6, 0.95], zebu: [0.32, 0.65, 0.95], cavalo: [0.26, 0.7, 0.95], selado: [0.28, 0.7, 0.95], jumento: [0.22, 0.5, 0.72], bezerro: [0.18, 0.4, 0.5], potro: [0.18, 0.5, 0.6] };
const RAIO: Partial<Record<Especie, number>> = { vaca: 0.95, zebu: 0.95, cavalo: 1, selado: 1, jumento: 0.8, puxador: 0.8, bezerro: 0.6, potro: 0.7, cabra: 0.5, jumentinho: 0.55, cachorro: 0.45, cabrito: 0.35 };
/** Dá para fazer carinho; `true` = bicho alto (em pé, do lado do pescoço). */
const CARINHO: Partial<Record<Especie, boolean>> = { cachorro: false, filhote: false, gato: false, gatinho: false, cavalo: true, selado: true, potro: true, jumento: true, jumentinho: true };
const NOME: Partial<Record<Especie, string>> = { cachorro: 'Cachorro', filhote: 'Cachorrinho', gato: 'Gato', gatinho: 'Gatinho', cavalo: 'Cavalo', selado: 'Cavalo', potro: 'Potro', jumento: 'Jumento', jumentinho: 'Jumentinho' };
const VOZ: Partial<Record<Especie, Voz>> = { cachorro: 'late', filhote: 'gane', gato: 'mia', gatinho: 'mia', vaca: 'muge', zebu: 'muge', bezerro: 'berra', cabra: 'berra', cabrito: 'berrinho', cavalo: 'relincha', selado: 'relincha', potro: 'relincha', jumento: 'zurra', jumentinho: 'zurra', puxador: 'zurra', galinha: 'cacareja', galo: 'canta', pintinho: 'pia', pombo: 'arrulha', bemtevi: 'bemtevi', pardal: 'pia', gaivota: 'gaivota', pato: 'grasna', patinho: 'pia', cisne: 'cisne' };
/** Quanto cada um corre (m/s) e a que distância foge de quem chega a pé. */
const CORRE: Partial<Record<Especie, number>> = { cachorro: 7.5, filhote: 4, gato: 6.5, gatinho: 4, galinha: 3.2, galo: 3.4, pintinho: 1.8, vaca: 5, zebu: 5, bezerro: 4.5, cabra: 5, cabrito: 4, pato: 2, caranguejo: 1.8 };
const FOGE: Partial<Record<Especie, number>> = { galinha: 1.5, galo: 1.3, pintinho: 1.4, pato: 1.6, cabrito: 1.2, cabra: 1 };
const AVES = new Set<Especie>(Object.keys(DE_AVE) as Especie[]);

const P = new THREE.Vector3();
const D = new THREE.Vector3();
const difere = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const entre = (a: number, b: number) => a + Math.random() * (b - a);

export interface MundoDosBichos extends MundoDosMoradores {
  moradores: Moradores;
}

/**
 * Os bichos da cidade: existem só em volta de quem joga, em lugares certos (pastos, praças, lagoa) ou
 * sorteados pelo bairro. Nenhum se machuca: saem da frente dos carros, voam ou correm.
 */
export class Bichos {
  readonly bando: Bando;
  private grupos: Grupo[] = [];
  private soltos: Bicho[] = [];
  private frustum = new THREE.Frustum();
  private relogio = 0;
  private ultimo = new THREE.Vector3(1e9, 0, 0);
  private item: Interactable;
  private perto: Bicho | null = null;
  private corpos: { corpo: RAPIER.RigidBody; col: RAPIER.Collider; de: string }[] = [];
  private meus = new Set<number>();
  private readonly longe: number;
  private calor = 0;
  /** O cavalo em que quem joga está montado. */
  montado: { b: Bicho; k: number; de: THREE.Vector3; chao: THREE.Vector3; ultimo: THREE.Vector3 } | null = null;
  private descer: Interactable;

  constructor(
    private ctx: CtxServico,
    private m: MundoDosBichos,
  ) {
    this.longe = m.celular ? 68 : 100;
    this.bando = new Bando(ctx.b.scene, (m.celular ? 30 : 56) + PETS, PETS);
    const { physics } = ctx.b;
    for (let i = 0; i < 6; i++) {
      const corpo = physics.world.createRigidBody(physics.R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -300 - i * 5, 0));
      const col = physics.world.createCollider(physics.R.ColliderDesc.cuboid(0.3, 0.6, 0.9), corpo);
      col.setEnabled(false);
      this.corpos.push({ corpo, col, de: '' });
      this.meus.add(col.handle);
    }
    this.item = ctx.ix.add({
      name: 'Bicho',
      pos: new THREE.Vector3(0, -1e4, 0),
      radius: 1.9,
      passagem: 0.4,
      corpo: 1.3,
      actions: () => {
        const b = this.perto;
        const { player } = ctx;
        if (!b || ocupado() || player.anchor || player.carregando || player.montaria) return [];
        const l = [{ label: 'Fazer carinho', run: () => this.carinho(b) }];
        if (b.especie === 'selado') l.unshift({ label: 'Montar', run: () => this.monta(b) });
        return l;
      },
    });
    this.descer = { name: 'Cavalo', pos: new THREE.Vector3(), actions: () => (this.montado && this.montado.k >= 1 ? [{ label: 'Descer do cavalo', run: () => this.desmonta() }] : []) };
  }

  /** Para os testes: todos os bichos que existem agora. */
  get lista(): readonly Bicho[] {
    return this.soltos;
  }

  // ------------------------------------------------------------ quem aparece

  private escondido(x: number, z: number, folga = 1.5): boolean {
    const c = this.m.camera.position;
    const d = Math.hypot(x - c.x, z - c.z);
    if (d > this.longe * 0.85) return true;
    if (d < 13) return false;
    return !this.frustum.intersectsSphere(new THREE.Sphere(D.set(x, this.m.city.data.heightAt(x, z) + 1, z), folga));
  }

  /** Dá para um bicho pisar aqui? (seco e fora da pista) */
  private seco(x: number, z: number, rua = false): boolean {
    const { data } = this.m.city;
    if (data.outside(x, z, 6)) return false;
    const w = data.waterLevelAt(x, z);
    if (w !== null && w > data.heightAt(x, z) - 0.06) return false;
    return rua || !data.onCarriageway(x, z);
  }

  private cria(g: Grupo, especie: Especie, variante: number, x: number, z: number, y?: number): Bicho | null {
    const vaga = this.bando.pega(especie, variante);
    if (vaga === null) return null;
    const chao = y ?? this.m.city.data.pisoEm(x, z);
    const b: Bicho = {
      vaga, especie, variante, tam: entre(0.93, 1.07), g, x, y: chao, z, rumo: Math.random() * TAU, inclina: 0, gesto: 'parado', fase: Math.random(), t: Math.random() * 3, alvo: null, v: 0, medo: 0, atento: Math.random() * 0.3, travado: 0, chao, chaoEm: 0, segue: 0, persegue: 0, folego: 0, late: 0, rota: null, vel: new THREE.Vector3(), toca: 0, preso: false, longe: 1e9,
    };
    g.bichos.push(b);
    this.soltos.push(b);
    return b;
  }

  private some(g: Grupo): void {
    for (const b of g.bichos) {
      if (b === this.montado?.b) continue;
      this.bando.solta(b.vaga);
      this.soltos.splice(this.soltos.indexOf(b), 1);
      if (this.perto === b) this.perto = null;
    }
    if (g.via?.gente !== null && g.via) this.m.moradores.multidao.solta(g.via.gente!);
    this.grupos.splice(this.grupos.indexOf(g), 1);
  }

  private junta(g: Omit<Grupo, 'bichos' | 't'>, turma: Turma): Grupo | null {
    const quantos = turma.reduce((s, [, n]) => s + n, 0);
    if (this.bando.sobra < quantos) return null;
    const q: Grupo = { ...g, bichos: [], t: Math.random() };
    this.grupos.push(q);
    for (const [e, n, v] of turma) {
      for (let i = 0; i < n; i++) {
        let [x, z] = [q.x, q.z];
        // (quem nada já aparece em fila, no começo da volta)
        const na = q.lugar?.volta?.[0];
        if (na) [x, z] = [na[0] + q.bichos.length * 0.55, na[1]];
        for (let k = na ? 14 : 0; k < 14; k++) {
          const a = Math.random() * TAU;
          const r = Math.sqrt(Math.random()) * q.r * 0.75;
          [x, z] = [q.x + Math.sin(a) * r, q.z + Math.cos(a) * r];
          if (this.seco(x, z) && this.livreEmCima(x, z) && !this.soltos.some((o) => Math.hypot(o.x - x, o.z - z) < (RAIO[e] ?? 0.3) + (RAIO[o.especie] ?? 0.3))) break;
        }
        this.cria(q, e, v ?? Math.floor(Math.random() * FICHAS[e].variantes), x, z);
      }
    }
    return q;
  }

  private povoa(cheio: boolean): void {
    const { data } = this.m.city;
    const c = this.m.camera.position;
    const alto = c.y - data.heightAt(c.x, c.z) > 70;
    for (const g of [...this.grupos]) {
      if (this.montado?.b.g === g) continue;
      const ceu = g.jeito === 'ceu' ? 90 : 0;
      const p = g.via ? g.bichos[0] : g;
      const d = Math.hypot(p.x - c.x, p.z - c.z);
      const vista = d > this.longe + g.r + ceu + 6;
      if (vista || (alto && !ceu)) this.some(g);
    }
    if (alto || this.ctx.player.flying) return;
    for (const l of LUGARES) {
      const d = Math.hypot(l.x - c.x, l.z - c.z);
      if (d > this.longe + (l.jeito === 'ceu' ? 70 : l.r * 0.5) || this.grupos.some((g) => g.lugar === l)) continue;
      // (aparece longe ou fora da vista; chegando de uma vez, aparece logo)
      if (!cheio && d < this.longe * 0.75 && !this.escondido(l.x, l.z, l.r)) continue;
      let turma = l.turma;
      if (this.m.celular) turma = turma.map(([e, n, v]) => [e, n > 3 ? Math.ceil(n * 0.7) : n, v]);
      this.junta({ jeito: l.jeito, lugar: l, sorteio: null, x: l.x, z: l.z, r: l.r }, turma);
    }
    const quer = POR_BAIRRO[data.regionAt(c.x, c.z)?.id ?? ''] ?? {};
    for (const k of Object.keys(quer) as (keyof Sorteio)[]) {
      const n = this.m.celular ? Math.ceil(quer[k]! * 0.6) : quer[k]!;
      const tem = this.grupos.filter((g) => g.sorteio === k).length;
      for (let i = tem; i < n && (cheio || i === tem); i++) this.sorteia(k, cheio);
    }
  }

  /** Um ponto qualquer em volta, fora da vista (ou só um pouco longe, se tudo acabou de aparecer). */
  private lugarEmVolta(cheio: boolean, min = 14): [number, number] | null {
    const c = this.m.camera.position;
    const a = Math.random() * TAU;
    const d = entre(cheio ? min * 0.7 : min, this.longe * 0.8);
    const [x, z] = [c.x + Math.sin(a) * d, c.z + Math.cos(a) * d];
    return cheio || this.escondido(x, z) ? [x, z] : null;
  }

  private sorteia(que: keyof Sorteio, cheio: boolean): void {
    const { data } = this.m.city;
    for (let k = 0; k < 14; k++) {
      const p = this.lugarEmVolta(cheio);
      if (!p) continue;
      let [x, z] = p;
      const base = { lugar: null, sorteio: que };
      if (que === 'cao' || que === 'gato' || que === 'terreiro') {
        const via = data.viaAt(x, z);
        if (!via || via.via.tipo === 'anel' || via.via.bridges.length) continue;
        const v = via.via;
        const lado = Math.random() < 0.5 ? 1 : -1;
        const q = em(v, via.s, lado * (v.calcada ? (v.pista + v.largura) / 4 : v.largura / 2 - 0.3));
        [x, z] = [q.x, q.z];
        if (!this.seco(x, z) || this.soltos.some((b) => Math.hypot(b.x - x, b.z - z) < 12)) continue;
        if (!cheio && !this.escondido(x, z)) continue;
        const turma: Turma = que === 'terreiro' ? [['galinha', 2], ['pintinho', 2], ['galo', 1]] : que === 'cao' ? (Math.random() < 0.18 ? [['cachorro', 1], ['filhote', 2]] : [['cachorro', 1]]) : Math.random() < 0.2 ? [['gato', 1], ['gatinho', 2]] : [['gato', 1]];
        this.junta({ ...base, jeito: que === 'terreiro' ? 'pasto' : que, x, z, r: que === 'terreiro' ? 3.5 : 2 }, turma);
        return;
      }
      if (que === 'muro') return this.noMuro(cheio);
      if (que === 'passarinho') {
        if (!this.seco(x, z) || !this.livreEmCima(x, z)) continue;
        this.junta({ ...base, jeito: 'passarinho', x, z, r: 3 }, Math.random() < 0.5 ? [['bemtevi', 1]] : [['pardal', 3]]);
        return;
      }
      if (que === 'estrada') return this.naEstrada(cheio);
      // praia: na areia, perto da água
      if (terrainAt(x, z).id !== 'areia' || !this.seco(x, z) || !this.livreEmCima(x, z)) continue;
      // (areia aberta: não serve o beco entre as casas)
      if ([[9, 0], [-9, 0], [0, 9], [0, -9], [6, 6], [-6, -6], [6, -6], [-6, 6]].some(([a, b]) => !this.livreEmCima(x + a, z + b))) continue;
      if (que === 'gaivotaNoCeu') {
        this.junta({ ...base, jeito: 'ceu', x, z, r: 24 }, [['gaivota', 3]]);
        return;
      }
      if (this.soltos.some((b) => Math.hypot(b.x - x, b.z - z) < 8)) continue;
      if (que === 'caranguejo') this.junta({ ...base, jeito: 'toca', x, z, r: 1.4 }, [['caranguejo', 1]]);
      else this.junta({ ...base, jeito: 'bando', x, z, r: 9 }, [['gaivota', 4]]);
      return;
    }
  }

  /** Sem casa, quiosque ou copa em cima. */
  private livreEmCima(x: number, z: number): boolean {
    const F = this.ctx.b.physics;
    const gy = this.m.city.data.heightAt(x, z);
    return !F.world.castRay(new F.R.Ray({ x, y: gy + 14, z }, RAY_DOWN), 13.2, true, F.R.QueryFilterFlags.EXCLUDE_SENSORS);
  }

  /** Gato (ou passarinho) em cima de um muro. */
  private noMuro(cheio: boolean): void {
    const { data } = this.m.city;
    const c = this.m.camera.position;
    const tipos = data.propTable?.muros ?? [];
    const bons: NonNullable<Grupo['muro']>[] = [];
    for (const { bx, bz } of data.blocksNear(c.x, c.z, this.longe * 0.6)) {
      const m = data.blocks.get(`${bx},${bz}`)?.props?.muros;
      if (!m) continue;
      const [ox, oz] = data.blockOrigin(bx, bz);
      for (let k = 0; k + MURO_REC <= m.length; k += MURO_REC) {
        if (!['reboco', 'tijolo', 'concreto'].includes(tipos[m[k + 6]]) || m[k + 4] < 11 || m[k + 4] > 26) continue;
        const [ax, az, ex, ez] = [ox + m[k] / 10, oz + m[k + 1] / 10, ox + m[k + 2] / 10, oz + m[k + 3] / 10];
        const comp = Math.hypot(ex - ax, ez - az);
        const d = Math.hypot((ax + ex) / 2 - c.x, (az + ez) / 2 - c.z);
        if (comp < 3 || comp > 24 || d > this.longe * 0.6 || d < 9) continue;
        bons.push({ ax, az, bx: ex, bz: ez, alto: m[k + 4] / 10 });
      }
    }
    for (let k = 0; k < 12 && bons.length; k++) {
      const muro = bons.splice(Math.floor(Math.random() * bons.length), 1)[0];
      const t = entre(0.2, 0.8);
      const [x, z] = [muro.ax + (muro.bx - muro.ax) * t, muro.az + (muro.bz - muro.az) * t];
      if ((!cheio && !this.escondido(x, z)) || this.soltos.some((b) => Math.hypot(b.x - x, b.z - z) < 14)) continue;
      // (só vale o muro que a física já conhece: é ela que diz a altura de verdade)
      const y = this.topo(x, z, muro.alto);
      if (y === null) continue;
      const g: Grupo = { jeito: 'muro', lugar: null, sorteio: 'muro', x, z, r: 2, bichos: [], t: 0, muro };
      this.grupos.push(g);
      const b = this.cria(g, 'gato', Math.floor(Math.random() * 4), x, z, y);
      if (!b) return void this.some(g);
      b.rumo = Math.atan2(muro.bx - muro.ax, muro.bz - muro.az);
      b.gesto = sorteia(['deita', 'dorme', 'senta'] as const);
      b.t = entre(4, 14);
      return;
    }
  }

  private topo(x: number, z: number, alto: number): number | null {
    const F = this.ctx.b.physics;
    const de = this.m.city.data.heightAt(x, z) + alto + 0.7;
    const hit = F.world.castRay(new F.R.Ray({ x, y: de, z }, RAY_DOWN), 1.3, true, F.R.QueryFilterFlags.EXCLUDE_SENSORS);
    return hit && hit.timeOfImpact > 0.05 ? de - hit.timeOfImpact * RAY_DOWN_Y : null;
  }

  /** Jumento com carroça, ou gente a cavalo, andando pela beira da rua. */
  private naEstrada(cheio: boolean): void {
    const { data } = this.m.city;
    for (let k = 0; k < 20; k++) {
      const p = this.lugarEmVolta(cheio, 24);
      const n = p && data.viaAt(...p);
      if (!n) continue;
      const v = n.via;
      const fim = v.s[v.s.length - 1];
      if (v.pedestre || v.pista < 4.5 || v.pista > 11 || v.tipo === 'anel' || v.tipo === 'estrada_serra' || fim < 60 || n.s < 14 || n.s > fim - 14 || v.bridges.length) continue;
      const dir = Math.random() < 0.5 ? 1 : -1;
      const carro = Math.random() < 0.5;
      const fora = dir * (v.pista / 2 - (carro ? 0.95 : 0.6));
      const q = em(v, n.s, fora);
      if (!this.seco(q.x, q.z, true) || Math.abs(this.m.city.data.heightAt(q.x + q.dx * 4, q.z + q.dz * 4) - this.m.city.data.heightAt(q.x, q.z)) > 0.6) continue;
      const homens = VISUAIS.map((o, i) => (o.quem === 'geral' && !o.mulher ? i : -1)).filter((i) => i >= 0);
      const gente = this.m.moradores.multidao.pega(sorteia(homens));
      if (gente === null) return;
      const g: Grupo = { jeito: 'estrada', lugar: null, sorteio: 'estrada', x: q.x, z: q.z, r: 4, bichos: [], t: 0, via: { v, s: n.s, dir, fora, vel: carro ? 1.45 : Math.random() < 0.6 ? 1.8 : 3.3, pausa: 0, gente } };
      this.grupos.push(g);
      const b = this.cria(g, carro ? 'puxador' : 'selado', Math.floor(Math.random() * 2), q.x, q.z);
      const c = carro && b ? this.cria(g, 'carroca', Math.floor(Math.random() * 3), q.x, q.z) : null;
      if (!b || (carro && !c)) return this.some(g);
      b.rumo = Math.atan2(q.dx * dir, q.dz * dir);
      if (c) (c.rumo = b.rumo), (c.tam = b.tam = 1);
      else b.tam = 1;
      return;
    }
  }

  // ------------------------------------------------------------ o que cada um faz

  private fala(b: Bicho, alcance = 32): void {
    const v = VOZ[b.especie];
    if (v && b.longe < alcance * 1.3) this.ctx.audio.bicho(v, P.set(b.x, b.y + 0.5, b.z), alcance);
  }

  /** Barulho ou confusão: quem está por perto foge. */
  assusta(x: number, z: number, raio: number): void {
    for (const b of this.soltos) {
      if (b.preso || Math.hypot(b.x - x, b.z - z) > raio) continue;
      this.espanta(b, x, z);
    }
  }

  private espanta(b: Bicho, x: number, z: number): void {
    const { jeito } = b.g;
    if (jeito === 'estrada' || jeito === 'ceu' || b.rota) return;
    if (jeito === 'bando' || jeito === 'passarinho') return void this.revoa(b.g, x, z);
    if (jeito === 'nada') return;
    if (b.medo <= 0 && Math.random() < 0.5) this.fala(b);
    b.medo = entre(2.2, 4);
    b.segue = b.persegue = 0;
    if (jeito === 'muro' || jeito === 'toca') return;
    const a = Math.atan2(b.x - x, b.z - z);
    b.alvo = this.saida(b, a, 9);
  }

  /** Um lugar para onde correr, mais ou menos naquele rumo. */
  private saida(b: Bicho, a: number, d: number): { x: number; z: number } {
    for (const g of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) {
      const [x, z] = [b.x + Math.sin(a + g) * d, b.z + Math.cos(a + g) * d];
      if (this.seco(x, z) && !this.bloqueado(b, a + g, Math.min(d, 3))) return { x, z };
    }
    return { x: b.x + Math.sin(a) * d * 0.4, z: b.z + Math.cos(a) * d * 0.4 };
  }

  private bloqueado(b: Bicho, rumo: number, ate: number): boolean {
    if (b.longe > 45) return false;
    const F = this.ctx.b.physics;
    const alto = Math.min(0.75, 0.2 + (RAIO[b.especie] ?? 0.2) * 0.6);
    const ray = new F.R.Ray({ x: b.x, y: b.y + alto, z: b.z }, { x: Math.sin(rumo), y: 0, z: Math.cos(rumo) });
    return !!F.world.castRay(ray, (RAIO[b.especie] ?? 0.25) + ate, true, F.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, (c) => c.isEnabled() && !this.meus.has(c.handle) && c.handle !== this.ctx.player.collider.handle);
  }

  private chaoDe(b: Bicho): number {
    const { data } = this.m.city;
    if (b.longe > 32) return data.pisoEm(b.x, b.z);
    const gy = data.heightAt(b.x, b.z);
    const F = this.ctx.b.physics;
    const topo = Math.max(gy, b.y) + 0.9;
    const hit = F.world.castRay(new F.R.Ray({ x: b.x, y: topo, z: b.z }, RAY_DOWN), 2.6, true, F.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, (c) => !c.parent() || c.parent()!.isFixed());
    const hy = hit ? topo - hit.timeOfImpact * RAY_DOWN_Y : gy;
    return hy > gy + 0.03 ? Math.min(hy, b.y + 0.45) : gy + PISO;
  }

  /** Anda até o alvo. Devolve false quando chegou (ou desistiu). */
  private caminha(b: Bicho, vel: number, dt: number, gira = 5): boolean {
    if (!b.alvo) return false;
    const [dx, dz] = [b.alvo.x - b.x, b.alvo.z - b.z];
    const d = Math.hypot(dx, dz);
    if (d < 0.3 + vel * 0.06) return (b.alvo = null), false;
    b.rumo += difere(Math.atan2(dx, dz), b.rumo) * Math.min(1, dt * gira);
    b.atento -= dt;
    if (b.atento <= 0) {
      b.atento = 0.28;
      if (this.bloqueado(b, b.rumo, 0.5 + vel * 0.12) && ++b.travado > 1) {
        b.travado = 0;
        if (b.medo > 0) b.alvo = this.saida(b, b.rumo + sorteia([1.7, -1.7]), 6);
        else b.alvo = null;
        return !!b.alvo;
      }
    }
    if (b.travado) vel *= 0.3;
    b.v += (vel - b.v) * Math.min(1, dt * 6);
    // (virando muito, anda menos: o corpo não anda de lado)
    const k = Math.max(0.25, Math.cos(difere(Math.atan2(dx, dz), b.rumo)));
    b.x += Math.sin(b.rumo) * b.v * k * dt;
    b.z += Math.cos(b.rumo) * b.v * k * dt;
    b.gesto = b.v > this.andar(b) * 1.5 ? (b.v > 3.4 || AVES.has(b.especie) ? 'corre' : 'trota') : 'anda';
    b.fase += (b.v * k * dt) / (passada(b.especie, b.gesto) * b.tam);
    return true;
  }
  private andar(b: Bicho): number {
    return Math.max(0.12, passada(b.especie, 'anda') * (AVES.has(b.especie) ? 1.5 : 0.85));
  }

  private passeia(b: Bicho, r: number): void {
    const { g } = b;
    for (let k = 0; k < 8; k++) {
      const a = Math.random() * TAU;
      const d = Math.sqrt(Math.random()) * r;
      const [x, z] = [g.x + Math.sin(a) * d, g.z + Math.cos(a) * d];
      if (!this.seco(x, z) || (b.longe < 60 && !this.livreEmCima(x, z))) continue;
      b.alvo = { x, z };
      return;
    }
  }

  private noite(): boolean {
    const h = this.ctx.clock.hour;
    return h < 5 || h >= 19;
  }

  /** Vaca, cabra, cavalo, jumento, galinha: come, anda um pouco, descansa. */
  private pasto(b: Bicho, dt: number): void {
    const e = b.especie;
    const cisca = AVES.has(e);
    if (b.medo > 0 && b.alvo) return void this.caminha(b, CORRE[e] ?? 5, dt, 9);
    // filhote não larga a mãe
    const mae = ['pintinho', 'bezerro', 'cabrito', 'potro', 'jumentinho', 'patinho'].includes(e) ? b.g.bichos[0].especie === 'galo' ? b.g.bichos[1] : b.g.bichos[0] : null;
    if (mae && mae !== b && !b.alvo && Math.hypot(mae.x - b.x, mae.z - b.z) > (cisca ? 1.3 : 4)) {
      const a = Math.random() * TAU;
      b.alvo = { x: mae.x + Math.sin(a) * (cisca ? 0.5 : 2), z: mae.z + Math.cos(a) * (cisca ? 0.5 : 2) };
    }
    if (b.alvo && this.caminha(b, this.andar(b) * (mae ? 1.35 : 1), dt)) return;
    b.v = 0;
    b.t -= dt;
    if (b.t > 0) return;
    const dorme = this.noite();
    const r = Math.random();
    b.fase = 0;
    if (dorme) (b.gesto = cisca || r < 0.7 ? 'dorme' : cisca ? 'parado' : 'deita'), (b.t = entre(12, 30));
    else if (r < 0.42) (b.gesto = 'come'), (b.t = entre(5, 12));
    else if (r < 0.62) (b.gesto = 'parado'), (b.t = entre(3, 8));
    else if (r < 0.7 && !cisca && e !== 'selado') (b.gesto = 'deita'), (b.t = entre(15, 30));
    else if (r < 0.78 || (e === 'galo' && r < 0.9)) {
      b.gesto = 'voz';
      b.t = e === 'galo' ? 2.4 : 1.6;
      this.fala(b, e === 'galo' ? 60 : 36);
    } else this.passeia(b, b.g.r);
  }

  /** Vira-lata: dorme na sombra, late, corre atrás de moto e acompanha quem faz carinho. */
  private cao(b: Bicho, dt: number): void {
    const { player } = this.ctx;
    const eu = player.feet();
    const de = Math.hypot(eu.x - b.x, eu.z - b.z);
    const v = this.m.garage.driving;
    b.folego = Math.max(0, b.folego - dt);
    b.late -= dt;
    if (b.medo > 0 && b.alvo) return void this.caminha(b, CORRE[b.especie]!, dt, 9);
    const moto = v && (v.kind === 'moto' || v.kind === 'bike') ? v : null;
    if (moto && b.persegue <= 0 && b.folego <= 0 && b.especie === 'cachorro' && Math.abs(moto.speed) > 3.5 && Math.abs(moto.speed) < 15) {
      const [dx, dz] = [moto.position.x - b.x, moto.position.z - b.z];
      if (dx * dx + dz * dz < 14 * 14) (b.persegue = entre(5, 7)), (b.folego = 24);
    }
    if (b.persegue > 0) {
      b.persegue -= dt;
      if (!moto || b.persegue <= 0 || Math.hypot(moto.position.x - b.x, moto.position.z - b.z) > 22) {
        b.persegue = 0;
        b.gesto = 'voz';
        b.t = 1.6;
        this.fala(b);
        b.alvo = null;
        return;
      }
      if (b.late <= 0) (b.late = entre(0.45, 0.8)), this.fala(b, 45);
      // corre do lado, na altura da roda de trás
      const f = moto.forward();
      const lado = Math.sign((b.x - moto.position.x) * f.z - (b.z - moto.position.z) * f.x) || 1;
      b.alvo = { x: moto.position.x + f.z * 1.7 * lado - f.x * 0.6, z: moto.position.z - f.x * 1.7 * lado - f.z * 0.6 };
      this.caminha(b, Math.min(8.6, Math.max(4.5, Math.abs(moto.speed) + 0.6)), dt, 8);
      return;
    }
    if (b.segue > 0 && !v && !player.flying) {
      b.segue -= dt;
      if (de > 2.1) {
        b.alvo = { x: eu.x + ((b.x - eu.x) / de) * 1.3, z: eu.z + ((b.z - eu.z) / de) * 1.3 };
        if (this.caminha(b, THREE.MathUtils.clamp((de - 1) * 1.3, 1.1, 6.2), dt, 7)) return;
      }
      b.v = 0;
      b.rumo += difere(Math.atan2(eu.x - b.x, eu.z - b.z), b.rumo) * Math.min(1, dt * 5);
      b.gesto = de < 3 ? 'feliz' : 'parado';
      if (b.segue <= 0) (b.g.x = b.x), (b.g.z = b.z);
      return;
    }
    if (b.g.lugar?.bravo && de < 11 && b.especie === 'cachorro' && !player.anchor) {
      // toma conta: encara e late, sem morder
      b.v = 0;
      b.alvo = null;
      b.rumo += difere(Math.atan2(eu.x - b.x, eu.z - b.z), b.rumo) * Math.min(1, dt * 6);
      b.gesto = b.late > 0.9 ? 'parado' : 'voz';
      if (b.late <= 0) (b.late = entre(1, 2.2)), this.fala(b, 40);
      b.t = 0.5;
      return;
    }
    if (b.alvo && this.caminha(b, b.especie === 'filhote' ? 0.7 : 1.1, dt)) return;
    b.v = 0;
    b.t -= dt;
    if (b.t > 0) return;
    const r = Math.random();
    const h = this.ctx.clock.hour;
    const preguica = this.noite() ? 0.8 : h > 10 && h < 16 ? 0.5 : 0.25;
    b.fase = 0;
    if (r < preguica * 0.6) (b.gesto = 'dorme'), (b.t = entre(18, 40));
    else if (r < preguica) (b.gesto = 'deita'), (b.t = entre(10, 22));
    else if (r < preguica + 0.15) (b.gesto = 'senta'), (b.t = entre(5, 12));
    else if (r < preguica + 0.22) (b.gesto = 'voz'), (b.t = 1.4), this.fala(b);
    else if (r < preguica + 0.3) (b.gesto = 'parado'), (b.t = entre(2, 5));
    else this.naCalcada(b, 7);
  }

  /** Um ponto mais adiante, na mesma calçada. */
  private naCalcada(b: Bicho, r: number): void {
    const n = this.m.city.data.viaAt(b.x, b.z);
    if (!n || !n.via.calcada) return this.passeia(b, Math.max(b.g.r, 4));
    const fim = n.via.s[n.via.s.length - 1];
    const s = THREE.MathUtils.clamp(n.s + entre(-r, r), 1, fim - 1);
    const q0 = em(n.via, n.s, 0);
    const lado = Math.sign(-(b.x - q0.x) * q0.dz + (b.z - q0.z) * q0.dx) || 1;
    const q = em(n.via, s, lado * ((n.via.pista + n.via.largura) / 4 + entre(-0.25, 0.35)));
    if (this.seco(q.x, q.z) && Math.hypot(q.x - b.g.x, q.z - b.g.z) < 26) b.alvo = { x: q.x, z: q.z };
    else b.t = 1;
  }

  private gato(b: Bicho, dt: number): void {
    const eu = this.ctx.player.feet();
    const de = Math.hypot(eu.x - b.x, eu.z - b.z);
    if (b.medo > 0 && b.alvo) return void this.caminha(b, CORRE[b.especie]!, dt, 10);
    if (de < 4.5 && this.ctx.player.running && !this.ctx.player.anchor && b.medo <= 0) return this.espanta(b, eu.x, eu.z);
    // com calma ele deixa chegar, e fica olhando
    if (b.alvo && this.caminha(b, b.segue > 0 ? 1.3 : 0.75, dt)) return;
    b.v = 0;
    b.t -= dt;
    if (b.segue > 0) {
      b.segue -= dt;
      if (de > 1.6 && de < 14) b.alvo = { x: eu.x + entre(-0.8, 0.8), z: eu.z + entre(-0.8, 0.8) };
    }
    if (b.t > 0) return;
    const r = Math.random();
    b.fase = 0;
    if (r < 0.28) (b.gesto = 'senta'), (b.t = entre(6, 14));
    else if (r < 0.5) (b.gesto = 'deita'), (b.t = entre(8, 18));
    else if (r < 0.68) (b.gesto = 'dorme'), (b.t = entre(14, 30));
    else if (r < 0.75) (b.gesto = 'voz'), (b.t = 1.4), this.fala(b, 16);
    else this.naCalcada(b, 5);
  }

  /** No alto do muro: dorme, senta e, se alguém chega, vai embora por cima dele. */
  private noAltoDoMuro(b: Bicho, dt: number): void {
    const m = b.g.muro!;
    const [dx, dz] = [m.bx - m.ax, m.bz - m.az];
    const l = Math.hypot(dx, dz);
    const eu = this.ctx.player.feet();
    const s = ((b.x - m.ax) * dx + (b.z - m.az) * dz) / l;
    const se = ((eu.x - m.ax) * dx + (eu.z - m.az) * dz) / l;
    const de = Math.hypot(eu.x - b.x, eu.z - b.z);
    if (!b.alvo && (b.medo > 0 || (de < 2.6 && !this.ctx.player.anchor))) {
      const fim = se > s ? 0.5 : l - 0.5;
      if (Math.abs(fim - s) > 1) b.alvo = { x: m.ax + (dx / l) * fim, z: m.az + (dz / l) * fim };
      b.v = 0;
    }
    if (b.alvo) {
      const [ex, ez] = [b.alvo.x - b.x, b.alvo.z - b.z];
      const d = Math.hypot(ex, ez);
      const vel = b.medo > 0 ? 3.4 : 1;
      b.v += (vel - b.v) * Math.min(1, dt * 5);
      if (d < 0.15) b.alvo = null;
      else {
        b.rumo += difere(Math.atan2(ex, ez), b.rumo) * Math.min(1, dt * 12);
        b.x += (ex / d) * Math.min(d, b.v * dt);
        b.z += (ez / d) * Math.min(d, b.v * dt);
        b.gesto = b.v > 1.6 ? 'trota' : 'anda';
        b.fase += (b.v * dt) / passada('gato', b.gesto);
        const y = this.topo(b.x, b.z, m.alto);
        // (o muro acaba ou desce um degrau: para ali)
        if (y === null || Math.abs(y - b.chao) > 0.5) (b.x -= (ex / d) * 0.35), (b.z -= (ez / d) * 0.35), (b.alvo = null);
        else b.chao = y;
        return;
      }
    }
    b.t -= dt;
    if (b.t > 0) return;
    b.fase = 0;
    const r = Math.random();
    if (r < 0.75) (b.gesto = sorteia(['deita', 'dorme', 'senta'] as const)), (b.t = entre(8, 24));
    else {
      const p = entre(0.5, l - 0.5);
      b.alvo = { x: m.ax + (dx / l) * p, z: m.az + (dz / l) * p };
    }
  }

  // ------------------------------------------------------------ aves que voam

  /** O bando todo levanta voo, dá uma volta e pousa mais longe. */
  private revoa(g: Grupo, x: number, z: number): void {
    const { data } = this.m.city;
    const some = g.jeito === 'passarinho';
    const a0 = Math.atan2(g.x - x, g.z - z) + entre(-0.6, 0.6);
    const gira = Math.random() < 0.5 ? 1 : -1;
    let tocou = false;
    g.bichos.forEach((b, i) => {
      if (b.rota || b.preso) return;
      if (!tocou) (tocou = true), this.ctx.audio.bicho('asas', P.set(b.x, b.y, b.z), 30);
      const gy = data.heightAt(b.x, b.z);
      const h = gy + entre(6.5, 9.5);
      const a = a0 + entre(-0.25, 0.25);
      const rota = [new THREE.Vector3(b.x + Math.sin(a) * 5, gy + 3.4 + i * 0.1, b.z + Math.cos(a) * 5)];
      if (some) for (const d of [16, 45, 80]) rota.push(new THREE.Vector3(b.x + Math.sin(a) * d, h + d * 0.12, b.z + Math.cos(a) * d));
      else {
        const R = Math.max(9, g.r) + entre(-1.5, 1.5);
        for (let k = 1; k <= 6; k++) rota.push(new THREE.Vector3(g.x + Math.sin(a + gira * k * 1.05) * R, h + entre(-0.8, 0.8), g.z + Math.cos(a + gira * k * 1.05) * R));
      }
      b.rota = rota;
      b.alvo = null;
      b.vel.set(Math.sin(a) * 1.5, 3, Math.cos(a) * 1.5);
      b.t = -i * 0.05;
    });
  }

  private voando(b: Bicho, dt: number): void {
    const rota = b.rota!;
    b.t += dt;
    if (b.t < 0) return;
    const p = rota[0];
    if (!p) return; // (passarinho que já foi embora: espera os outros)
    D.set(p.x - b.x, p.y - b.y, p.z - b.z);
    const d = D.length();
    const ultimo = rota.length === 1 && b.g.jeito !== 'passarinho';
    const vel = ultimo ? THREE.MathUtils.clamp(d * 1.6, 1.4, 6.5) : 7.5;
    b.vel.lerp(D.multiplyScalar(vel / Math.max(0.01, d)), Math.min(1, dt * (ultimo ? 5 : 2.6)));
    b.x += b.vel.x * dt;
    b.y += b.vel.y * dt;
    b.z += b.vel.z * dt;
    const h = Math.hypot(b.vel.x, b.vel.z);
    if (h > 0.4) b.rumo += difere(Math.atan2(b.vel.x, b.vel.z), b.rumo) * Math.min(1, dt * 7);
    b.inclina += (THREE.MathUtils.clamp(-b.vel.y * 0.09, -0.5, 0.3) - b.inclina) * Math.min(1, dt * 6);
    b.gesto = b.vel.y < -1.2 && !ultimo ? 'plana' : 'voa';
    b.fase += dt * (b.especie === 'gaivota' ? 2.6 : b.especie === 'pombo' ? 6 : 9);
    if (d > (ultimo ? 0.12 : 1.6)) return;
    rota.shift();
    if (rota.length) return;
    if (b.g.jeito === 'passarinho') {
      if (b.g.bichos.every((q) => !q.rota?.length)) this.some(b.g);
      return;
    }
    if (!ultimo) {
      // onde pousar: longe de quem joga e de carro andando
      const eu = this.ctx.player.feet();
      for (let k = 0; k < 10; k++) {
        const a = Math.random() * TAU;
        const r = Math.sqrt(Math.random()) * b.g.r;
        const [x, z] = [b.g.x + Math.sin(a) * r, b.g.z + Math.cos(a) * r];
        if (!this.seco(x, z) || Math.hypot(eu.x - x, eu.z - z) < 7 || this.alguemEm(x, z, 2)) continue;
        rota.push(new THREE.Vector3(x, this.m.city.data.pisoEm(x, z), z));
        return;
      }
      for (let k = 0; k < 4; k++) rota.push(new THREE.Vector3(b.g.x + Math.sin(k * 1.57) * Math.max(9, b.g.r), b.y, b.g.z + Math.cos(k * 1.57) * Math.max(9, b.g.r)));
      return;
    }
    b.rota = null;
    b.inclina = 0;
    b.gesto = 'parado';
    b.chao = b.y;
    b.chaoEm = 0;
    b.t = entre(0.5, 2);
  }

  private alguemEm(x: number, z: number, raio: number): { x: number; z: number } | undefined {
    return this.m.moradores.lista.find((p) => Math.abs(p.x - x) < raio && Math.abs(p.z - z) < raio);
  }

  private noChao(b: Bicho, dt: number): void {
    const eu = this.ctx.player.feet();
    const v = this.m.garage.driving;
    const de = Math.hypot(eu.x - b.x, eu.z - b.z);
    const medo = b.especie === 'gaivota' ? 4.5 : b.g.jeito === 'passarinho' ? 4 : 2.4;
    if (!this.ctx.player.flying && (v ? Math.abs(v.speed) > 1.5 && Math.hypot(v.position.x - b.x, v.position.z - b.z) < 9 + Math.abs(v.speed) * 0.7 : de < medo + (this.ctx.player.running ? 1.6 : 0))) return this.revoa(b.g, v?.position.x ?? eu.x, v?.position.z ?? eu.z);
    // morador passando no meio delas também espanta
    const p = this.alguemEm(b.x, b.z, 0.95);
    if (p) return this.revoa(b.g, p.x, p.z);
    if (b.alvo && this.caminha(b, this.andar(b), dt, 7)) return;
    b.v = 0;
    b.t -= dt;
    if (b.t > 0) return;
    b.fase = 0;
    const r = Math.random();
    if (this.noite()) (b.gesto = 'dorme'), (b.t = entre(10, 20));
    else if (r < 0.45) (b.gesto = 'come'), (b.t = entre(2, 5));
    else if (r < 0.6) (b.gesto = 'parado'), (b.t = entre(1, 4));
    else if (r < 0.7) (b.gesto = 'voz'), (b.t = 1.3), this.fala(b, b.especie === 'bemtevi' ? 40 : 22);
    else {
      const a = b.rumo + entre(-1.6, 1.6);
      const d = entre(0.6, 2.2);
      const [x, z] = [b.x + Math.sin(a) * d, b.z + Math.cos(a) * d];
      if (this.seco(x, z) && Math.hypot(x - b.g.x, z - b.g.z) < b.g.r + 2) b.alvo = { x, z };
      else this.passeia(b, b.g.r);
    }
  }

  /** Urubu e gaivota: rodam no alto, quase sem bater asa. */
  private noCeu(b: Bicho, i: number, dt: number): void {
    const { g } = b;
    const urubu = b.especie === 'urubu';
    const R = g.r * (0.65 + 0.2 * i);
    const vel = urubu ? 6.5 : 8;
    b.t += (vel / R) * dt * (i % 2 && !urubu ? -1 : 1);
    const a = b.t + i * 2.1;
    const [ox, oz] = [b.x, b.z];
    const deriva = Math.sin(performance.now() / 9000 + i) * g.r * 0.4;
    b.x = g.x + Math.sin(a) * R + deriva;
    b.z = g.z + Math.cos(a) * R * (urubu ? 1 : 0.55);
    b.y = this.m.city.data.heightAt(g.x, g.z) + (g.lugar?.alto ?? 9) + i * 2.2 + Math.sin(a * 0.7 + i) * 1.6;
    b.rumo = Math.atan2(b.x - ox, b.z - oz);
    b.inclina = 0;
    // de vez em quando umas batidas
    const bate = Math.sin(performance.now() / 1000 / (urubu ? 5.5 : 2.4) + i * 2) > (urubu ? 0.93 : 0.45);
    b.gesto = bate ? 'voa' : 'plana';
    b.fase += dt * (bate ? (urubu ? 1.6 : 2.4) : 0.25);
    if (!urubu && (b.late -= dt) < 0) (b.late = entre(5, 14)), this.fala(b, 60);
  }

  /** Patos e cisnes: a mãe na frente e os filhotes em fila atrás. */
  private nadando(g: Grupo, dt: number): void {
    const { data } = this.m.city;
    const volta = g.lugar!.volta!;
    const lider = g.bichos[0];
    if (!lider) return;
    const barcos = this.m.garage.list.filter((v) => v.kind === 'barco' && v.driven);
    const dorme = this.noite();
    g.bichos.forEach((b, i) => {
      if (i === 0) {
        const k = Math.floor(g.t) % volta.length;
        const [x, z] = volta[k];
        if (Math.hypot(x - b.x, z - b.z) < 2.5) g.t = k + 1;
        b.alvo = { x, z };
      } else {
        // cada um segue quem vai na frente; o segundo adulto nada do lado
        const p = AVES.has(b.especie) && ['pato', 'cisne'].includes(b.especie) ? lider : g.bichos[i - 1];
        const doLado = p === lider && ['pato', 'cisne'].includes(b.especie);
        const d = doLado ? 1.4 : ['pato', 'cisne'].includes(p.especie) ? (p.especie === 'cisne' ? 1.1 : 0.7) : 0.4;
        const a = p.rumo + (doLado ? 2 : Math.PI + Math.sin(performance.now() / 1300 + i) * 0.25);
        b.alvo = { x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d };
      }
      let [dx, dz] = [b.alvo.x - b.x, b.alvo.z - b.z];
      let vel = i === 0 ? (dorme ? 0.06 : 0.42 + 0.14 * Math.sin(performance.now() / 4100)) : THREE.MathUtils.clamp(Math.hypot(dx, dz) * 1.1, 0, 1.6);
      let foge = false;
      for (const v of barcos) {
        const [ex, ez] = [b.x - v.position.x, b.z - v.position.z];
        const d = Math.hypot(ex, ez);
        if (d > 9 + Math.abs(v.speed) * 1.3 || Math.abs(v.speed) < 0.5) continue;
        const f = v.forward();
        const lado = Math.sign(ex * f.z - ez * f.x) || 1;
        [dx, dz] = [f.z * lado * 2 + (ex / d) * 0.6, -f.x * lado * 2 + (ez / d) * 0.6];
        vel = Math.max(3, Math.abs(v.speed) * 0.55);
        foge = true;
        if (!b.medo) this.fala(b, 40);
        b.medo = 2;
      }
      const l = Math.hypot(dx, dz);
      if (l > 0.05) {
        b.rumo += difere(Math.atan2(dx, dz), b.rumo) * Math.min(1, dt * (foge ? 7 : i === 0 ? 0.9 : 2.5));
        b.v += (vel - b.v) * Math.min(1, dt * (foge ? 8 : 2));
        const [x, z] = [b.x + Math.sin(b.rumo) * b.v * dt, b.z + Math.cos(b.rumo) * b.v * dt];
        const w = data.waterLevelAt(x, z);
        if (w !== null && w - data.heightAt(x, z) > 0.25) (b.x = x), (b.z = z);
        else if (!foge) (b.x += (volta[0][0] - b.x) * dt * 0.05), (b.z += (volta[0][1] - b.z) * dt * 0.05);
      }
      const w = data.waterLevelAt(b.x, b.z) ?? b.y;
      const f = DE_AVE[b.especie as keyof typeof DE_AVE];
      const calado = (f.medidas as { calado?: number }).calado ?? 0.05;
      b.y = b.chao = w - calado * f.tam * b.tam + 0.012 * Math.sin(performance.now() / 700 + i * 1.7);
      b.gesto = foge && !b.especie.endsWith('inho') ? 'feliz' : 'nada';
      b.fase += dt * (foge ? 1.2 : 0.25 + b.v * 0.9);
      if ((b.late -= dt) < 0) (b.late = entre(9, 30)), dorme || this.fala(b, 34);
    });
  }

  /** Caranguejo: anda de lado e corre para a toca quando alguém chega. */
  private caranguejo(b: Bicho, dt: number): void {
    const { g } = b;
    const eu = this.ctx.player.feet();
    const de = this.ctx.player.flying ? 1e9 : Math.hypot(eu.x - b.x, eu.z - b.z);
    const perigo = de < 3.6 || b.medo > 0;
    const daToca = Math.hypot(b.x - g.x, b.z - g.z);
    if (b.toca >= 1) {
      b.t -= dt;
      if (perigo || Math.hypot(eu.x - g.x, eu.z - g.z) < 5.5) b.t = 2.5;
      if (b.t <= 0) b.toca = 0.99;
      return;
    }
    if (perigo) b.alvo = { x: g.x, z: g.z };
    if (b.toca > 0) {
      // entrando (com medo) ou saindo
      b.toca = THREE.MathUtils.clamp(b.toca + (perigo ? 4 : -1.2) * dt, 0, 1);
      b.gesto = 'anda';
      b.fase += dt * 3;
      if (b.toca >= 1) b.t = 3;
      return;
    }
    if (perigo && daToca < 0.12) return void (b.toca = 0.01);
    if (b.alvo) {
      const [dx, dz] = [b.alvo.x - b.x, b.alvo.z - b.z];
      const d = Math.hypot(dx, dz);
      if (d < 0.06) b.alvo = null;
      else {
        const vel = perigo ? 1.9 : 0.28;
        // de lado: o corpo fica atravessado no caminho
        const quer = Math.atan2(dx, dz) + Math.PI / 2;
        const outro = quer + Math.PI;
        b.rumo += difere(Math.abs(difere(quer, b.rumo)) < Math.abs(difere(outro, b.rumo)) ? quer : outro, b.rumo) * Math.min(1, dt * 9);
        const k = Math.min(d, vel * dt);
        b.x += (dx / d) * k;
        b.z += (dz / d) * k;
        b.gesto = perigo ? 'corre' : 'anda';
        b.fase += (vel * dt) / 0.14;
        return;
      }
    }
    b.t -= dt;
    if (b.t > 0) return;
    if (Math.random() < 0.6) {
      const a = Math.random() * TAU;
      b.alvo = { x: g.x + Math.sin(a) * entre(0.3, g.r), z: g.z + Math.cos(a) * entre(0.3, g.r) };
    }
    b.gesto = Math.random() < 0.35 ? 'voz' : 'parado';
    b.t = entre(1.5, 5);
  }

  /** Carroça e gente a cavalo: pela beira da rua, devagar; param se tem alguém na frente. */
  private naRua(g: Grupo, dt: number): void {
    const q = g.via!;
    const b = g.bichos[0];
    const c = g.bichos[1];
    const fim = q.v.s[q.v.s.length - 1];
    if (q.s < 9 || q.s > fim - 9) {
      // fim da rua: vira para o outro lado, na outra beira
      if (this.escondido(b.x, b.z, 4)) return void (g.r = -1e9);
      q.dir = q.dir === 1 ? -1 : 1;
      q.fora = -q.fora;
      q.s = THREE.MathUtils.clamp(q.s, 9.1, fim - 9.1);
    }
    q.pausa -= dt;
    b.atento -= dt;
    if (b.atento <= 0) {
      b.atento = 0.3;
      const eu = this.ctx.player.feet();
      const v = this.m.garage.driving;
      const na = (x: number, z: number, r: number) => {
        const [dx, dz] = [x - b.x, z - b.z];
        const f = dx * Math.sin(b.rumo) + dz * Math.cos(b.rumo);
        return f > 0 && f < 4 + r && Math.abs(dx * Math.cos(b.rumo) - dz * Math.sin(b.rumo)) < 0.8 + r;
      };
      if ((!this.ctx.player.flying && na(eu.x, eu.z, 0.3)) || (v && na(v.position.x, v.position.z, 1.2)) || this.m.transito.cars.some((k) => na(k.group.position.x, k.group.position.z, 1.6)) || this.bloqueado(b, b.rumo, 1.6)) {
        if (q.pausa <= 0 && Math.random() < 0.25) this.fala(b);
        q.pausa = 0.7;
      }
    }
    const vel = q.pausa > 0 ? 0 : q.vel;
    b.v += (vel - b.v) * Math.min(1, dt * 2);
    q.s += q.dir * b.v * dt;
    const p = em(q.v, q.s, q.fora);
    const quer = Math.atan2(p.x + p.dx * q.dir * 2.2 - b.x, p.z + p.dz * q.dir * 2.2 - b.z);
    if (b.v > 0.05) b.rumo += difere(quer, b.rumo) * Math.min(1, dt * 1.6);
    b.x += Math.sin(b.rumo) * b.v * dt;
    b.z += Math.cos(b.rumo) * b.v * dt;
    // (o corpo vai atrás do caminho; se ficou para trás, o caminho espera)
    if (Math.hypot(p.x - b.x, p.z - b.z) > 3) q.s -= q.dir * b.v * dt * 0.9;
    b.gesto = b.v < 0.15 ? 'parado' : b.v > 2.6 ? 'trota' : 'anda';
    b.fase += b.v < 0.15 ? dt / 6 : (b.v * dt) / passada(b.especie, b.gesto);
    [g.x, g.z] = [b.x, b.z];
    const { multidao } = this.m.moradores;
    const nivel = b.longe < 14 ? 0 : b.longe < 34 ? 1 : 2;
    const pose = (dy: number, dz: number, mov: 'montado' | 'sentado') => {
      const y = b.y + dy * Math.cos(b.inclina) - dz * Math.sin(b.inclina);
      multidao.poe(q.gente!, b.x + Math.sin(b.rumo) * dz, y - SENTADO + (b.gesto === 'trota' ? 0.05 * Math.abs(Math.sin(b.fase * TAU)) : 0.012 * Math.sin(b.fase * TAU * 2)), b.z + Math.cos(b.rumo) * dz, b.rumo, 1, mov, b.fase * 0.5, nivel, b.longe < 32);
    };
    if (c) {
      // a carroça vai presa no jumento e o eixo segue atrás
      const [ex, ez] = [b.x - Math.sin(c.rumo) * -CARROCA.eixo, b.z - Math.cos(c.rumo) * -CARROCA.eixo];
      const [hx, hz] = [b.x + Math.sin(b.rumo) * 0.1, b.z + Math.cos(b.rumo) * 0.1];
      c.rumo += difere(Math.atan2(hx - ex, hz - ez), c.rumo) * Math.min(1, b.v * dt * 1.2) + difere(b.rumo, c.rumo) * Math.min(1, b.v * dt * 0.6);
      [c.x, c.z] = [b.x, b.z];
      c.gesto = 'anda';
      c.fase += (b.v * dt) / passada('carroca', 'anda');
      const { data } = this.m.city;
      const ya = data.pisoEm(b.x - Math.sin(c.rumo) * 1.75, b.z - Math.cos(c.rumo) * 1.75);
      c.inclina = Math.atan2(ya - b.y, 1.75);
      c.y = b.y;
      const [x, z] = [c.x, c.z];
      const y = b.y + CARROCA.assento - CARROCA.senta * Math.sin(c.inclina);
      multidao.poe(q.gente!, x + Math.sin(c.rumo) * CARROCA.senta, y - SENTADO, z + Math.cos(c.rumo) * CARROCA.senta, c.rumo, 1, 'sentado', b.fase * 0.1, nivel, b.longe < 32);
    } else pose(SELA.y, SELA.z, 'montado');
  }

  // ------------------------------------------------------------ ninguém se machuca

  /** Sai da frente de qualquer veículo, na velocidade que precisar. */
  private desvia(b: Bicho, dt: number): void {
    const r = (RAIO[b.especie] ?? 0.25) * 0.75 + 0.3;
    const foge = (px: number, pz: number, fx: number, fz: number, v: number, hx: number, hz: number, meio = 0): void => {
      const [dx, dz] = [b.x - px, b.z - pz];
      if (Math.abs(dx) > 40 || Math.abs(dz) > 40) return;
      const s = v < 0 ? -1 : 1;
      const frente = (dx * fx + dz * fz) * s - meio;
      const lado = dx * fz - dz * fx;
      const vai = Math.abs(v);
      const falta = hx + r - Math.abs(lado);
      if (falta <= 0 || frente < -hz - r || frente > hz + r + vai * 1.5) return;
      if (vai < 0.4 && frente > hz + 0.1) return;
      const tempo = Math.max(0.05, (frente - hz - r) / Math.max(1, vai) - 0.12);
      const vel = Math.min(falta / tempo, Math.max(3, vai * 1.6, falta * 14));
      const l = lado >= 0 ? 1 : -1;
      b.x += fz * l * vel * dt;
      b.z -= fx * l * vel * dt;
      if (vai < 2 || b.persegue > 0) return;
      const a = Math.atan2(fz * l, -fx * l);
      if (b.medo < 0.5 && !b.rota) this.fala(b);
      b.medo = Math.max(b.medo, 1.6);
      b.segue = 0;
      b.alvo = { x: b.x + Math.sin(a) * 4, z: b.z + Math.cos(a) * 4 };
      b.rumo += difere(a, b.rumo) * Math.min(1, dt * 10);
      if (b.g.jeito === 'pasto' || b.g.jeito === 'cao' || b.g.jeito === 'gato') b.t = 0;
    };
    const v = this.m.garage.driving;
    if (v && v.kind !== 'heli' && v.kind !== 'barco') {
      const f = v.forward();
      foge(v.position.x, v.position.z, f.x, f.z, v.speed, v.spec.half[0], v.spec.half[2], v.spec.centro ?? 0);
    }
    for (const c of this.m.transito.cars) foge(c.group.position.x, c.group.position.z, c.hx, c.hz, c.v, c.meia, (c.frente + c.tras) / 2, c.zf + (c.frente - c.tras) / 2);
  }

  /** Bicho grande por perto vira obstáculo para quem anda a pé (e a carroça, para todo mundo). */
  private solidos(): void {
    const { player } = this.ctx;
    const dirige = !!this.m.garage.driving;
    const eu = dirige ? this.m.garage.driving!.position : player.feet();
    const l = this.soltos
      .filter((b) => (b.especie === 'carroca' ? true : CAIXA[b.especie] && !dirige && b.g.jeito !== 'estrada' && b !== this.montado?.b) && b.gesto !== 'deita' && Math.hypot(b.x - eu.x, b.z - eu.z) < (dirige ? 40 : 9))
      .sort((a, b) => Math.hypot(a.x - eu.x, a.z - eu.z) - Math.hypot(b.x - eu.x, b.z - eu.z));
    this.corpos.forEach((c, i) => {
      const b = l[i];
      if (!b) {
        if (c.de) c.col.setEnabled(false), (c.de = '');
        return;
      }
      const carro = b.especie === 'carroca';
      const [hx, hy, hz] = carro ? [0.72, 0.6, 1.85] : CAIXA[b.especie]!;
      if (c.de !== b.especie) {
        c.col.setHalfExtents({ x: hx, y: hy, z: hz });
        c.col.setEnabled(true);
      }
      const atras = carro ? -0.75 : 0;
      const alto = (carro ? 0.25 : hy * 0.45) + hy;
      const p = { x: b.x + Math.sin(b.rumo) * atras, y: b.y + alto, z: b.z + Math.cos(b.rumo) * atras };
      const g = { x: 0, y: Math.sin(b.rumo / 2), z: 0, w: Math.cos(b.rumo / 2) };
      if (c.de !== b.especie) c.corpo.setTranslation(p, true), c.corpo.setRotation(g, true);
      c.corpo.setNextKinematicTranslation(p);
      c.corpo.setNextKinematicRotation(g);
      c.de = b.especie;
    });
  }

  // ------------------------------------------------------------ carinho

  private carinho(b: Bicho): void {
    const { player, needs, hud } = this.ctx;
    const alto = CARINHO[b.especie]!;
    const pe = player.feet();
    const de = pe.clone();
    const para = pe.clone();
    const t0 = { x: b.x, z: b.z, rumo: b.rumo };
    let olha: number;
    const tam = FICHAS[b.especie].tam * b.tam;
    if (alto) {
      // do lado do pescoço
      const lado = Math.sign((pe.x - b.x) * Math.cos(b.rumo) - (pe.z - b.z) * Math.sin(b.rumo)) || 1;
      const [lx, lz] = [lado * 0.62, 0.55 * tam];
      para.x = b.x + Math.cos(b.rumo) * lx + Math.sin(b.rumo) * lz;
      para.z = b.z - Math.sin(b.rumo) * lx + Math.cos(b.rumo) * lz;
      para.y = this.m.city.data.pisoEm(para.x, para.z);
      if (Math.abs(para.y - pe.y) > 0.6 || !player.fits(para)) para.copy(pe);
      olha = Math.atan2(b.x + Math.sin(b.rumo) * 0.62 * tam - para.x, b.z + Math.cos(b.rumo) * 0.62 * tam - para.z);
    } else olha = Math.atan2(b.x - pe.x, b.z - pe.z);
    b.preso = true;
    b.alvo = null;
    b.medo = b.v = 0;
    b.gesto = alto ? 'feliz' : b.especie.startsWith('gat') ? 'senta' : 'feliz';
    b.fase = 0;
    let t = 0;
    let falou = false;
    // onde a mão chega: a cabeça do bicho pequeno, o pescoço do grande
    const f = tam * (b.especie.startsWith('gat') ? 0.3 : 0.5);
    const mao = (k: number): [number, number, number] => {
      const s = Math.sin(t * 6.5);
      return alto ? [-0.05 + 0.1 * s, Math.min(1.35, 1.3 * tam * (b.especie === 'jumento' || b.especie === 'jumentinho' ? 0.8 : 1)) + 0.05 * s, 0.5] : [-0.03 + 0.05 * s, Math.max(0.36, f * 1.32) + 0.02 * s, 0.42 + 0.06 * k * s];
    };
    const longe = alto ? 0 : 0.58 + f * 0.7;
    const volta = b.g;
    player.takePose({
      kind: 'sit', pos: para.clone().setY(para.y + 0.45), yaw: olha, exit: para.clone(), locked: true,
      cena: () => ({
        poe: (root, modelo, look: CharacterModel, dt) => {
          t += dt;
          const k = THREE.MathUtils.smoothstep(t, 0, 0.45);
          root.position.lerpVectors(de, para, k);
          modelo.rotation.set(0, olha, 0);
          const baixa = alto ? 0 : THREE.MathUtils.smoothstep(t, 0.2, 0.7) * THREE.MathUtils.smoothstep(2.9, 2.45, t);
          look.pose('carinho', dt, () => {
            look.solta();
            look.legL.rotation.x = -1.5 * baixa;
            look.kneeL.rotation.x = 2.1 * baixa;
            look.legR.rotation.x = -1.2 * baixa;
            look.kneeR.rotation.x = 2 * baixa;
            look.hips.position.y -= 0.42 * baixa;
            look.spine.rotation.x = alto ? 0.05 : 0.32 * baixa;
            look.head.rotation.x = alto ? 0 : 0.2 * baixa;
            look.pega(null, mao(1), THREE.MathUtils.smoothstep(t, 0.4, 0.8) * THREE.MathUtils.smoothstep(2.8, 2.4, t));
          });
          if (!alto) {
            // o bicho vem para a frente de quem chamou
            b.x = t0.x + (para.x + Math.sin(olha) * longe - t0.x) * k;
            b.z = t0.z + (para.z + Math.cos(olha) * longe - t0.z) * k;
            b.rumo = t0.rumo + difere(olha + Math.PI + 0.35, t0.rumo) * k;
          }
          if (t > 0.9 && !falou) (falou = true), this.fala(b);
        },
        mira: () => root0(para, alto),
      }),
      onExit: () => {
        b.preso = false;
        b.t = 1.5;
        if (!alto) b.segue = b.especie === 'cachorro' || b.especie === 'filhote' ? entre(40, 60) : 12;
        volta.t = 0;
      },
    });
    this.ctx.ix.locked = { name: '', pos: para, actions: () => [] };
    this.cenaAte = 2.95;
    needs?.add('diversao', this.calor > 0 ? 1 : 5);
    this.calor = 60;
    const nome = NOME[b.especie]!.toLowerCase();
    hud.toast(alto ? `O ${nome} gostou do carinho.` : b.especie.startsWith('gat') ? `O ${nome} ronronou.` : `O ${nome} abanou o rabo. Acho que ele vai com você um pedaço.`, 3.5);
  }
  private cenaAte = 0;

  // ------------------------------------------------------------ montar

  private monta(b: Bicho): void {
    const { player, ix, hud } = this.ctx;
    if (this.m.garage.driving || player.flying) return;
    b.preso = true;
    b.alvo = null;
    b.medo = b.v = 0;
    const de = player.feet();
    const chao = new THREE.Vector3(b.x, b.y, b.z);
    player.teleport(chao.clone().setY(this.chaoDe(b) + 0.87 + 0.06));
    player.facing = b.rumo;
    player.speed = 0;
    this.montado = { b, k: 0, de, chao, ultimo: chao.clone() };
    ix.locked = this.descer;
    const q = this.montado;
    player.montaria = {
      anda: 1.9, corre: 9.2, vira: 2.5, frente: 1.35,
      poe: (root, modelo, look, dt) => {
        // `root` chega com os pés no chão: o corpo sobe para a sela
        q.chao.copy(root.position);
        q.k = Math.min(1, q.k + dt / 0.75);
        const k = q.k;
        const s = THREE.MathUtils.smoothstep(k, 0, 1);
        const trote = b.gesto === 'trota' ? 0.055 * Math.abs(Math.sin(b.fase * TAU)) : b.gesto === 'corre' ? 0.05 * Math.sin(b.fase * TAU + 0.6) : 0.01 * Math.sin(b.fase * TAU * 2);
        const y = SELA.y * b.tam - SENTADO;
        P.set(q.chao.x + Math.sin(player.facing) * SELA.z, q.chao.y + y * Math.cos(b.inclina) - SELA.z * Math.sin(b.inclina) + trote, q.chao.z + Math.cos(player.facing) * SELA.z);
        root.position.lerpVectors(q.de, P, s);
        root.position.y += Math.sin(Math.PI * k) * 0.35 * (1 - k * 0.5);
        modelo.rotation.set(b.inclina, player.facing, 0);
        look.pose(k < 0.55 ? 'ar' : 'monta', dt, () => (k < 0.55 ? look.pula() : look.monta({ ...NA_SELA, tronco: b.gesto === 'corre' ? 0.32 : b.gesto === 'trota' ? 0.14 : 0.04 })));
      },
    };
    this.ctx.audio.bicho('relincha', chao, 30);
    hud.toast('Montado! Ande normal; correndo, ele galopa.', 4);
  }

  private desmonta(teleporta = true): void {
    const q = this.montado;
    if (!q) return;
    const { player, ix } = this.ctx;
    const { b } = q;
    this.montado = null;
    player.montaria = null;
    if (ix.locked === this.descer) ix.locked = null;
    b.preso = false;
    b.t = 4;
    b.gesto = 'parado';
    b.v = 0;
    // fica onde foi deixado: o pasto dele agora é aqui
    if (b.g.lugar) {
      b.g.bichos.splice(b.g.bichos.indexOf(b), 1);
      const g: Grupo = { jeito: 'pasto', lugar: null, sorteio: null, x: b.x, z: b.z, r: 2, bichos: [b], t: 0 };
      this.grupos.push(g);
      b.g = g;
    } else (b.g.x = b.x), (b.g.z = b.z);
    if (!teleporta) return;
    player.speed = 0;
    // desce de um lado; se tiver parede, do outro; no aperto, atrás
    for (const [lx, lz] of [[-0.85, 0.1], [0.85, 0.1], [-0.85, -0.6], [0.85, -0.6], [0, -1.7], [0, 1.9]]) {
      const x = b.x + Math.cos(b.rumo) * lx + Math.sin(b.rumo) * lz;
      const z = b.z - Math.sin(b.rumo) * lx + Math.cos(b.rumo) * lz;
      P.set(x, this.m.city.data.pisoEm(x, z), z);
      if (Math.abs(P.y - b.y) > 0.8 || !player.fits(P)) continue;
      player.teleport(P.clone().setY(P.y + 0.87 + 0.06));
      return;
    }
  }

  private cavalga(dt: number): void {
    const q = this.montado!;
    const { player } = this.ctx;
    const { b } = q;
    const p = player.position;
    // (uma cena, a polícia, o voo ou um pulo no mapa tiram quem joga de cima do cavalo)
    if (!player.montaria || player.anchor || Math.hypot(p.x - q.ultimo.x, p.z - q.ultimo.z) > 6) return this.desmonta(false);
    q.ultimo.copy(p);
    [b.x, b.z] = [q.chao.x, q.chao.z];
    b.y = b.chao = q.chao.y;
    b.rumo = player.facing;
    const v = player.speed;
    b.v = v;
    b.gesto = v < 0.12 ? 'parado' : v < 2.6 ? 'anda' : v < 5.6 ? 'trota' : 'corre';
    b.fase += v < 0.12 ? dt / 6 : (v * dt) / passada('selado', b.gesto);
    this.descer.pos.set(b.x, b.y + 1, b.z);
  }

  /** Ladeira: o corpo comprido acompanha o chão. */
  private inclina(b: Bicho, dt: number): void {
    const l = (RAIO[b.especie] ?? 0) * 0.75;
    if (l < 0.3 || b.longe > 50) return;
    const { data } = this.m.city;
    const [s, c] = [Math.sin(b.rumo) * l, Math.cos(b.rumo) * l];
    const q = THREE.MathUtils.clamp(-Math.atan2(data.heightAt(b.x + s, b.z + c) - data.heightAt(b.x - s, b.z - c), l * 2), -0.45, 0.45);
    b.inclina += (q - b.inclina) * Math.min(1, dt * 5);
  }

  // ------------------------------------------------------------ cada quadro

  /** `ativo`: dentro de um serviço a rua não existe. */
  update(dt: number, ativo: boolean): void {
    if (!ativo) {
      for (const b of this.soltos) this.bando.poe(b.vaga, b, b.gesto, b.fase, -1, false, 0);
      this.item.pos.y = -1e4;
      this.perto = null;
      return;
    }
    if (dt <= 0) return;
    const { camera } = this.m;
    const { player } = this.ctx;
    const c = camera.position;
    this.calor = Math.max(0, this.calor - dt);
    if (this.cenaAte > 0 && (this.cenaAte -= dt) <= 0) {
      this.ctx.ix.locked = null;
      if (player.anchor?.cena) player.standUp();
    }
    this.relogio -= dt;
    const pulou = c.distanceToSquared(this.ultimo) > 60 * 60;
    this.ultimo.copy(c);
    if (pulou || this.relogio <= 0) {
      this.frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      this.relogio = 0.6;
      this.povoa(pulou);
      this.bando.adianta();
    }
    if (this.montado) this.cavalga(dt);
    for (const g of [...this.grupos]) {
      for (const b of g.bichos) b.longe = Math.hypot(b.x - c.x, b.z - c.z);
      if (g.jeito === 'nada') this.nadando(g, dt);
      else if (g.jeito === 'estrada') this.naRua(g, dt);
      [...g.bichos].forEach((b, i) => {
        if (b.preso) return;
        b.medo = Math.max(0, b.medo - dt);
        if (g.jeito === 'nada' || g.jeito === 'estrada') {
          if (g.jeito === 'estrada' && b.especie === 'selado') this.desvia(b, dt);
        } else if (g.jeito === 'ceu') return this.noCeu(b, i, dt);
        else if (b.rota) return this.voando(b, dt);
        else {
          if (g.jeito === 'pasto') this.pasto(b, dt);
          else if (g.jeito === 'cao') this.cao(b, dt);
          else if (g.jeito === 'gato') this.gato(b, dt);
          else if (g.jeito === 'muro') this.noAltoDoMuro(b, dt);
          else if (g.jeito === 'toca') this.caranguejo(b, dt);
          else this.noChao(b, dt);
          if (g.jeito !== 'muro' && b.longe < 60) this.desvia(b, dt);
          this.abre(b, dt);
        }
        if (!['anda', 'trota', 'corre', 'nada'].includes(b.gesto) && g.jeito !== 'estrada' && g.jeito !== 'nada') b.fase += dt / DURA[b.gesto as keyof typeof DURA];
        if (g.jeito === 'nada' || b.especie === 'carroca') return;
        if (g.jeito !== 'muro' && (b.chaoEm -= dt) <= 0) {
          b.chaoEm = b.longe < 35 ? 0.15 : 0.6;
          b.chao = this.chaoDe(b);
        }
        b.y += (b.chao - b.y) * Math.min(1, dt * 10);
        this.inclina(b, dt);
      });
    }
    this.m.transito.lentos = this.soltos.filter((b) => b.g.jeito === 'estrada' || b === this.montado?.b).map((b) => ({ dono: b, x: b.x - Math.sin(b.rumo) * (b.especie === 'carroca' ? 1.7 : 0), z: b.z - Math.cos(b.rumo) * (b.especie === 'carroca' ? 1.7 : 0), r: 0.9, hx: Math.sin(b.rumo), hz: Math.cos(b.rumo), v: b.especie === 'carroca' ? b.g.bichos[0].v : b.v }));
    this.solidos();
    this.desenha(dt, c);
  }

  /** Abre caminho para quem anda, e um não fica dentro do outro. */
  private abre(b: Bicho, dt: number): void {
    const { player } = this.ctx;
    const r = RAIO[b.especie] ?? 0.16;
    if (!player.anchor && !player.flying && !this.m.garage.driving && b.longe < 30) {
      const f = player.montaria ? this.montado?.chao ?? player.feet() : player.feet();
      const [dx, dz] = [b.x - f.x, b.z - f.z];
      const d = Math.hypot(dx, dz);
      const foge = FOGE[b.especie];
      if (foge && b.g.jeito === 'pasto' && d < foge * (player.running || player.montaria ? 2 : 1) && b.medo <= 0) this.espanta(b, f.x, f.z);
      const min = (player.montaria ? 1.1 : 0.42) + r * (CAIXA[b.especie] && !player.montaria ? 0.35 : 0.6);
      if (d < min && d > 1e-3 && Math.abs(f.y - b.y) < 1.4) {
        const k = Math.min(min - d, (player.montaria ? 6 : 3) * dt) / d;
        b.x += dx * k;
        b.z += dz * k;
      }
    }
    for (const o of b.g.bichos) {
      if (o === b || o.rota) continue;
      const [dx, dz] = [b.x - o.x, b.z - o.z];
      const d = Math.hypot(dx, dz);
      const min = (r + (RAIO[o.especie] ?? 0.16)) * 0.85;
      if (d >= min || d < 1e-3) continue;
      const k = Math.min(min - d, 0.8 * dt) / d;
      b.x += dx * k;
      b.z += dz * k;
    }
  }

  private desenha(dt: number, c: THREE.Vector3): void {
    const { player } = this.ctx;
    const eu = player.feet();
    let perto: Bicho | null = null;
    let dPerto = 1.95;
    const cel = this.m.celular;
    for (const b of this.soltos) {
      const grande = (RAIO[b.especie] ?? 0.2) > 0.45 || b.especie === 'carroca' || b.g.jeito === 'ceu' || b.especie === 'cisne';
      const d = Math.hypot(b.longe, c.y - b.y);
      // (bicho pequeno longe não aparece de jeito nenhum: nem é desenhado)
      const ate = grande ? 1e9 : (b.especie === 'cachorro' || b.especie === 'gato' || b.especie === 'pato' ? 70 : 42) * (cel ? 0.8 : 1);
      const nivel = b.toca >= 1 || d > ate ? -1 : d < (grande ? 16 : 9) * (cel ? 0.7 : 1) ? 0 : 1;
      const y = b.y - b.toca * 0.14;
      this.bando.poe(b.vaga, { x: b.x, y, z: b.z, rumo: b.rumo, inclina: b.inclina, tam: b.tam }, b.gesto, b.fase, nivel, d < (cel ? 24 : 34) && b.toca <= 0 && b.g.jeito !== 'ceu', dt);
      if (!(b.especie in CARINHO) || b.preso || b.medo > 0 || b.g.jeito === 'estrada' || Math.abs(b.y - eu.y) > 1) continue;
      const de = Math.hypot(b.x - eu.x, b.z - eu.z) - (CAIXA[b.especie] ? 0.3 : 0);
      if (de < dPerto) (dPerto = de), (perto = b);
    }
    this.bando.termina();
    const q = perto as Bicho | null;
    this.perto = player.anchor || player.flying || player.montaria ? null : q;
    if (this.perto) {
      this.item.name = NOME[this.perto.especie]!;
      this.item.pos.set(this.perto.x, this.perto.y + (CAIXA[this.perto.especie] ? 1 : 0.4), this.perto.z);
    } else this.item.pos.y = -1e4;
  }
}

/** Segundos de uma volta de cada movimento de quem está parado. */
const DURA = { parado: 6, come: 3.2, deita: 7, dorme: 4.5, senta: 7, voz: 1.5, feliz: 1.6, nado: 1, voa: 1, plana: 4 };
const root0 = (p: THREE.Vector3, alto: boolean) => p.clone().setY(p.y + (alto ? 1.25 : 0.75));

/** Ponto da rua `s` metros adiante, `fora` metros para o lado do eixo, e a direção dela. */
function em(v: Via, s: number, fora: number): { x: number; z: number; dx: number; dz: number } {
  let a = 0;
  let b = v.s.length - 2;
  while (a < b) {
    const k = (a + b + 1) >> 1;
    if (v.s[k] <= s) a = k;
    else b = k - 1;
  }
  const t = THREE.MathUtils.clamp((s - v.s[a]) / Math.max(0.01, v.s[a + 1] - v.s[a]), 0, 1);
  const [ex, ez] = [v.dx[a] + (v.dx[a + 1] - v.dx[a]) * t, v.dz[a] + (v.dz[a + 1] - v.dz[a]) * t];
  const l = Math.hypot(ex, ez) || 1;
  const [dx, dz] = [ex / l, ez / l];
  return { x: v.x[a] + (v.x[a + 1] - v.x[a]) * t - dz * fora, z: v.z[a] + (v.z[a + 1] - v.z[a]) * t + dx * fora, dx, dz };
}
