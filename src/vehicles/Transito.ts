import { visitas } from './visitas';
import { BATIVEIS, fundura, marcaEm } from './oficina/amassado';
import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { EngineSound } from '../core/Audio';
import { GRUPO_FINO } from '../core/Physics';
import type { PropCtx } from '../interaction/props';
import type { City } from '../world/city/City';
import { CICLO, type BracoDoSinal, type Curva, type Lugar, type No, type Rede, ROTATORIA, SEMAFORO, type Sentido, type Sinal } from '../world/city/Rede';
import { lentes, LENTE } from '../world/city/semaforo';
import { LOMBADAS } from '../world/city/trecho';
import { MODELOS } from './catalogo';
import { bonecos } from './gente';
import { LuzesDosVeiculos } from './luzes';
import { FICHAS, type NomeFeito } from './oficina';
import { type Estado, FECHADO, type Ficha } from './oficina/ficha';
import { Frota } from './oficina/frota';
import { assentado, molejo, rodado } from './rodas';
import { type Garage, KMH } from './Vehicle';

/**
 * O trânsito da cidade. Os carros existem em volta de quem joga: nascem longe ou fora da vista, andam
 * nas faixas, param no sinal vermelho e na linha, dão a preferência na rotatória e na rua maior,
 * respeitam o da frente, desviam do que está parado e somem quando ficam longe. Os ônibus (Onibus.ts)
 * andam aqui também, com o caminho e as paradas deles.
 */

const V = new THREE.Vector3();
const EIXO_X = new THREE.Vector3();
const EIXO_Y = new THREE.Vector3();
const EIXO_Z = new THREE.Vector3();
const M = new THREE.Matrix4();
const F: Lugar = { x: 0, z: 0, hx: 0, hz: 0 };
const R: Lugar = { x: 0, z: 0, hx: 0, hz: 0 };
const Q: Lugar = { x: 0, z: 0, hx: 0, hz: 0 };
const suave = (t: number) => t * t * (3 - 2 * t);
const entre = THREE.MathUtils.clamp;

// ------------------------------------------------------------------ que veículos passam

type Porte = 'moto' | 'carro' | 'grande';
interface Tipo {
  nome: NomeFeito;
  /** De cada quantos veículos, quantos são deste. */
  peso: number;
  porte: Porte;
  cores: string[];
  /** Horas em que anda. */
  hora?: [number, number];
}
const COMUNS = ['#e8e5dc', '#e8e5dc', '#a7abad', '#a7abad', '#6d7276', '#1d1f22', '#8c1c1a', '#24406b', '#2f5a45', '#c9b88f', '#5c1a24'];
const DE_ANTES = ['#e4dcc4', '#c9b88f', '#2f6ea5', '#8c1c1a', '#4b6b45', '#d8c04a', '#e8e5dc'];
const TIPOS: Tipo[] = [
  { nome: 'unico', peso: 20, porte: 'carro', cores: COMUNS },
  { nome: 'golaco', peso: 17, porte: 'carro', cores: COMUNS },
  { nome: 'fusca', peso: 11, porte: 'carro', cores: DE_ANTES },
  { nome: 'opalino', peso: 5, porte: 'carro', cores: ['#1d1f22', '#8c1c1a', '#c9b88f', '#6b4a2b', '#e8e5dc'] },
  { nome: 'kombosa', peso: 7, porte: 'carro', cores: ['#e8e5dc', '#e8e5dc', '#2f6ea5', '#c9b88f'] },
  { nome: 'santino', peso: 7, porte: 'carro', cores: ['#f0c419'] },
  { nome: 'titania125', peso: 10, porte: 'moto', cores: ['#a01818', '#1f3f8f', '#1a1a1c', '#2e6b46'] },
  { nome: 'titania150', peso: 9, porte: 'moto', cores: ['#1a1a1c', '#a01818', '#a7abad'] },
  { nome: 'popinha', peso: 6, porte: 'moto', cores: ['#a01818', '#1f3f8f', '#2e6b46'] },
  { nome: 'ht100', peso: 5, porte: 'grande', cores: ['#e8e5dc', '#2f6ea5'], hora: [5, 20] },
  { nome: 'ht1600', peso: 3, porte: 'grande', cores: ['#8c1c1a', '#2f6ea5', '#e8e5dc'], hora: [5, 20] },
  { nome: 'escolar', peso: 1.5, porte: 'grande', cores: ['#f0b91c'], hora: [6, 18] },
  { nome: 'viatura', peso: 1.5, porte: 'carro', cores: ['#e8e5dc'] },
];
const CAMISAS = ['#c94f3d', '#e6e2d6', '#3f6fa8', '#d9b64a', '#4d7f5a', '#2a2d33', '#8fa7b8', '#b8562a'];

/** Carros parados na avenida e na rua de casa, desde o começo: [modelo, cor, x, z, rumo]. */
const ESTACIONADOS: [NomeFeito, string, number, number, number][] = [
  ['unico', '#e8e3d6', -2.6, 58, Math.PI],
  ['kombosa', '#2a5aa8', -16, -5, -Math.PI / 2],
  ['golaco', '#3b7a3a', 67, 5.1, Math.PI / 2],
];

/** Movimento de cada classe de rua (ladeira ... avenida). */
const MOVIMENTO = [0.03, 0.09, 0.2, 0.36, 0.6, 0.9, 1];

const sorteia = <T,>(l: T[]): T => l[Math.floor(Math.random() * l.length)];

/** Um pedaço do caminho: um trecho de rua ou a passagem por um cruzamento. */
interface Peca {
  /** Trecho e faixa (na curva, de onde se vem). */
  q: Sentido;
  k: number;
  curva: Curva | null;
  /** Onde começa, contado desde o nascimento do veículo (m). */
  ini: number;
  comp: number;
  max: number;
  /** Já tem licença para entrar (só nas curvas). */
  livre?: boolean;
}

/** Mudança de lugar na faixa: de `de` a `para` metros à direita, entre `ini` e `fim`. */
interface Desvio {
  ini: number;
  fim: number;
  de: number;
  para: number;
  /** Quantos metros a volta já foi adiada por ter alguém do lado. */
  adia: number;
}

/** O caminho de um ônibus: quem escolhe a próxima rua e onde ele para. */
export interface Guia {
  proximo(c: Carro): Sentido;
  /** O trecho que está entrando no caminho tem parada (vai pela faixa da direita)? */
  direita(): boolean;
  /** Avisa que o trecho `p` entrou no caminho (é aqui que o ônibus marca as paradas). */
  entrou(c: Carro, p: Peca): void;
}

/** Altura (m) em que ficam as caixas de bater desligadas. */
const GUARDADO = -200;

/** Deixa quem joga amassar a lataria da vaga da frota (e trocar a marca só por uma mais funda). */
function amassavel(frota: Frota, vaga: number, nome: NomeFeito, corpo: RAPIER.RigidBody): void {
  const { half, centro = 0 } = MODELOS[nome].spec;
  let pior = 0;
  BATIVEIS.set(corpo.handle, {
    bateu: (x, z, nx, nz, forca, larga) => {
      const d = fundura(forca, half[0]);
      if (d <= pior) return;
      pior = d;
      const [p, q] = [corpo.translation(), corpo.rotation()];
      frota.amassa(vaga, marcaEm(p.x, p.z, 2 * Math.atan2(q.y, q.w), half, centro, x, z, nx, nz, d, larga));
    },
  });
}

/** Um corpo na rua, em bolas: quem precisa ser respeitado por quem vem atrás. */
interface Corpo {
  x: number;
  z: number;
  r: number;
  /** Direção e velocidade. */
  hx: number;
  hz: number;
  v: number;
  dono: object;
  jogador: boolean;
  /** Parado de vez (estacionado, no ponto): dá para passar ao lado. */
  fixo: boolean;
}

/** Veículo parado na rua, com dono que não aparece. */
export interface Parado {
  vaga: number;
  nome: NomeFeito;
  cor: string;
  onde: THREE.Vector3;
  rumo: number;
  m: THREE.Matrix4;
  corpo: Corpo[];
  solido: RAPIER.RigidBody;
  /** O alarme disparou: as luzes piscam. */
  pisca: boolean;
}

export class Carro {
  readonly ficha: Ficha;
  readonly porte: Porte;
  /** Meia largura, sobra na frente do eixo da frente e atrás dele, e distância entre eixos. */
  readonly meia: number;
  readonly frente: number;
  readonly tras: number;
  readonly eixo: number;
  readonly zf: number;
  /** Eixo da frente: metros andados desde que nasceu. */
  d = 0;
  v = 0;
  a = 0;
  pecas: Peca[] = [];
  proximo: Sentido = -1;
  desvios: Desvio[] = [];
  readonly group = new THREE.Object3D();
  readonly corpo: RAPIER.RigidBody;
  estado: Estado = { ...FECHADO, parado: 0 };
  readonly raio: number;
  /** Jeito de dirigir: 0,85 (devagar) a 1,1 (apressado). */
  jeito = 0.86 + Math.random() * 0.24;
  /** Há quanto tempo está parado (s) sem ser pelo sinal fechado, e parado por causa de quem joga. */
  espera = 0;
  /** Parado no sinal fechado, ou atrás de quem está. */
  naFila = false;
  preso = 0;
  buzinou = 0;
  freia = false;
  pref = Math.random() < 0.35 ? 1 : 0;
  roupa = sorteia(CAMISAS);
  /** Lugar onde tem de parar (m andados), marcado pelo ônibus. */
  parada = Infinity;
  /** Parado no ponto, com gente subindo e descendo. */
  noPonto = false;
  guia: Guia | null = null;
  /** No ônibus: que grupo de passageiros vai dentro. */
  lotacao = 0;
  /** Estacionado que já não atrapalha (passou raspando porque não havia outro jeito). */
  ignora: object | null = null;
  /** Até que metro do caminho ele finge que não vê (`ignora`). */
  ignoraAte = 0;
  /** O carro que está segurando este. */
  atras: Carro | null = null;
  /** O que o segura agora, para testes. */
  motivo = '';
  hx = 0;
  hz = 1;
  dist = 0;
  private y = NaN;
  private inclina = 0;
  private tomba = 0;
  ligado = false;

  constructor(
    private t: Transito,
    readonly nome: NomeFeito,
    readonly cor: string,
    readonly vaga: number,
  ) {
    const { spec, kind } = MODELOS[nome];
    this.ficha = FICHAS[nome];
    this.porte = kind === 'moto' ? 'moto' : spec.half[2] > 2.5 && nome !== 'ht100' ? 'grande' : 'carro';
    const [zf, zr] = spec.eixos ?? [spec.wheelBase / 2, -spec.wheelBase / 2];
    this.meia = spec.half[0];
    this.zf = zf;
    this.eixo = zf - zr;
    this.frente = spec.half[2] - zf;
    this.tras = spec.half[2] + zf;
    this.raio = this.ficha.raio;
    const ph = t.ctx.b.physics;
    this.corpo = ph.world.createRigidBody(ph.R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, GUARDADO, 0));
    ph.world.createCollider(ph.R.ColliderDesc.cuboid(spec.half[0], spec.half[1], spec.half[2]).setTranslation(0, spec.half[1] + 0.06, 0).setCollisionGroups(GRUPO_FINO), this.corpo);
    this.corpo.setEnabled(false);
  }

  get rumo(): number {
    return Math.atan2(this.hx, this.hz);
  }
  get acel(): number {
    return this.porte === 'moto' ? 2.7 : this.porte === 'grande' ? 1.25 : 2;
  }

  /** Peça do caminho em que está a posição `d`. */
  peca(d: number): Peca {
    const l = this.pecas;
    for (let i = l.length - 1; i > 0; i--) if (d >= l[i].ini) return l[i];
    return l[0];
  }

  /** Quanto está fora do meio da faixa (m, para a direita) na posição `d`. */
  fora(d: number): number {
    for (let i = this.desvios.length - 1; i >= 0; i--) {
      const q = this.desvios[i];
      if (d >= q.ini) return q.de + (q.para - q.de) * suave(entre((d - q.ini) / (q.fim - q.ini), 0, 1));
    }
    return 0;
  }
  desvia(ini: number, fim: number, para: number): void {
    const de = this.fora(ini);
    this.desvios = this.desvios.filter((q) => q.ini < ini);
    this.desvios.push({ ini, fim: Math.max(fim, ini + 1), de, para, adia: 0 });
    if (this.desvios.length > 6) this.desvios.shift();
  }

  /** Lugar do caminho na posição `d`. */
  em(d: number, o: Lugar): void {
    const p = this.peca(d);
    const q = d - p.ini;
    const f = this.fora(d);
    if (p.curva) {
      p.curva.em(q, o);
      o.x -= o.hz * f;
      o.z += o.hx * f;
    } else this.t.rede.em(p.q, q, this.t.rede.lado(p.q, p.k, q) + f, o);
  }

  /** Altura da rua (y do jogo) no ponto `o` do caminho. */
  private altura(d: number, o: Lugar): number {
    const p = this.peca(d);
    const { rede, city } = this.t;
    let y: number;
    if (p.curva) y = city.data.heightAt(o.x, o.z) + 0.06;
    else {
      const t = rede.trechos[p.q >> 1];
      const q = d - p.ini;
      const lado = rede.lado(p.q, p.k, q) + this.fora(d);
      y = p.q & 1 ? city.alturaDaRua(t.vi, t.s0 + q, -lado) : city.alturaDaRua(t.vi, t.s1 - q, lado);
    }
    // a rua que está desenhada ali (cruzamento, lombada); de longe, sem o bloco carregado, a conta
    const visto = city.pisoDesenhado(o.x, o.z, y + 0.35);
    if (visto > y - 0.2) return visto;
    if (Math.abs(o.z) < 6 && Math.abs(o.x) < 32) for (const x of LOMBADAS) y += 0.09 * Math.max(0, 1 - ((o.x - x) / 0.75) ** 2);
    return y;
  }

  /** Põe o veículo na rua: os dois eixos no caminho, a carroceria na ladeira e a moto tombada na curva. */
  assenta(dt: number): void {
    this.em(this.d, F);
    this.em(this.d - this.eixo, R);
    const yf = this.altura(this.d, F);
    const yr = this.altura(this.d - this.eixo, R);
    let hx = F.x - R.x;
    let hz = F.z - R.z;
    const l = Math.hypot(hx, hz) || 1;
    hx /= l;
    hz /= l;
    this.hx = hx;
    this.hz = hz;
    const k = this.zf / this.eixo;
    const alvo = yf + (yr - yf) * k;
    // molejo: a carroceria acompanha o chão sem dar tranco
    const m = Number.isNaN(this.y) ? 1 : 1 - Math.exp(-14 * dt);
    this.y = Number.isNaN(this.y) ? alvo : this.y + (alvo - this.y) * m;
    if (Math.abs(this.y - alvo) > 0.12) this.y = alvo + Math.sign(this.y - alvo) * 0.12;
    const mergulho = this.porte === 'moto' ? 0 : entre(-this.a * 0.006, -0.02, 0.035);
    this.inclina += (Math.atan2(yf - yr, this.eixo) - mergulho - this.inclina) * m;
    // quanto a roda da frente vira: direção do caminho contra a da carroceria (positivo = direita)
    const vira = Math.asin(entre(hx * F.hz - hz * F.hx, -1, 1));
    this.estado.vira += (entre(vira, -0.62, 0.62) - this.estado.vira) * Math.min(1, dt * 9);
    if (this.porte === 'moto') {
      const lado = entre((this.v * this.v * Math.tan(this.estado.vira)) / this.eixo / 9.8, -0.6, 0.6);
      this.tomba += (Math.atan(lado) - this.tomba) * Math.min(1, dt * 5);
    }
    // eixos: z = frente, x = esquerda, y = cima
    const [ci, si] = [Math.cos(this.inclina), Math.sin(this.inclina)];
    EIXO_Z.set(hx * ci, si, hz * ci);
    EIXO_X.set(hz, 0, -hx);
    EIXO_Y.crossVectors(EIXO_Z, EIXO_X);
    if (this.tomba) {
      const [ct, st] = [Math.cos(this.tomba), Math.sin(this.tomba)];
      V.copy(EIXO_X);
      EIXO_X.multiplyScalar(ct).addScaledVector(EIXO_Y, st);
      EIXO_Y.multiplyScalar(ct).addScaledVector(V, -st);
    }
    const g = this.group;
    g.position.set(F.x - hx * this.zf, this.y, F.z - hz * this.zf);
    M.makeBasis(EIXO_X, EIXO_Y, EIXO_Z);
    g.quaternion.setFromRotationMatrix(M);
    g.updateMatrixWorld(true);
    this.estado.roda += (this.v * dt) / this.raio;
  }

  /** Cada roda encosta no chão dela. */
  readonly mola = (pecas: THREE.Matrix4[]): void => molejo(rodado(this.nome)!, this.group.matrixWorld, pecas);

  /** A caixa de bater acompanha (só perto de quem joga). */
  bate(perto: boolean): void {
    const p = this.group.position;
    const q = this.group.quaternion;
    if (perto !== this.ligado) {
      this.ligado = perto;
      this.corpo.setEnabled(perto);
      // desligada, a caixa fica guardada embaixo do mapa: deixada na rua, ela continuava sólida no lugar em
      // que o carro saiu de perto, sem nada desenhado (as paredes invisíveis de quem dirige)
      this.corpo.setTranslation(perto ? p : { x: p.x, y: GUARDADO, z: p.z }, perto);
      if (perto) this.corpo.setRotation(q, true);
      this.t.ctx.b.physics.world.propagateModifiedBodyPositionsToColliders();
    }
    if (!perto) return;
    this.corpo.setNextKinematicTranslation(p);
    this.corpo.setNextKinematicRotation(q);
  }

  /** Esquece o que já passou. */
  limpa(): void {
    const atras = this.d - this.tras - 6;
    while (this.pecas.length > 2 && this.pecas[0].ini + this.pecas[0].comp < atras) this.pecas.shift();
  }
}

export interface OpcoesDoTransito {
  celular: boolean;
  /** A câmera do jogo. */
  camera: THREE.PerspectiveCamera;
}

/** Distâncias (m): `longe` = nasce à vista; `escondido` = nasce fora da vista; `some` = vai embora. */
const DISTANCIA = {
  celular: { longe: 165, escondido: 62, some: 205, quantos: 16, parados: 6 },
  computador: { longe: 235, escondido: 70, some: 285, quantos: 28, parados: 14 },
};
/** Vagas do desenho guardadas para a polícia em serviço. */
export const VIATURAS = 4;

export class Transito {
  readonly rede: Rede;
  readonly frota: Frota;
  readonly cars: Carro[] = [];
  private luzes: LuzesDosVeiculos;
  /** Carros parados na calçada e no meio-fio, com dono que não aparece. */
  readonly estacionados: Parado[] = [];
  private corpos: Corpo[] = [];
  private motores: EngineSound[];
  private dis: (typeof DISTANCIA)['celular'];
  private frustum = new THREE.Frustum();
  private nascT = 0;
  private quadro = 0;
  private reservas = new Map<No, Set<Carro>>();
  private ultimo = new THREE.Vector3(Infinity, 0, 0);
  /** Depois de um pulo grande: os ônibus de perto podem aparecer à vista. */
  pulou = true;
  /** O ônibus em que o jogador vai: sempre com o desenho mais caprichado. */
  mirado: Carro | null = null;
  /** Quem guia os ônibus (posto por Onibus.ts). */
  onibus: { antes(dt: number): void; depois(dt: number): void } | null = null;
  /** Mais ou menos carros (testes e desempenho). */
  densidade = 1;
  /** Uma sirene atrás: quem está na frente encosta para ela passar. */
  sirene: { x: number; z: number; rumo: number } | null = null;
  /** Avanços de sinal vermelho do jogador (para a polícia, mais tarde). */
  redRuns = 0;
  /** Vezes que o jogador parou no vermelho e esperou abrir. */
  stops = 0;
  private antes: { x: number; z: number } | null = null;
  private esperando: BracoDoSinal | null = null;

  constructor(
    readonly ctx: PropCtx,
    private garage: Garage,
    readonly city: City,
    private op: OpcoesDoTransito,
  ) {
    this.rede = city.rede;
    this.dis = DISTANCIA[op.celular ? 'celular' : 'computador'];
    const nomes = [...TIPOS.map((t) => t.nome), 'circular' as const];
    this.frota = new Frota(ctx.b.scene, op.celular, nomes, bonecos(TIPOS.filter((t) => t.porte === 'moto').map((t) => t.nome)), this.dis.quantos + 8 + ESTACIONADOS.length + this.dis.parados + VIATURAS, ['circular']);
    this.luzes = new LuzesDosVeiculos(ctx.b.scene);
    for (const e of ESTACIONADOS) this.poeParado(...e);
    this.motores = [0, 1, 2].map(() => ctx.audio.engine(0.12, 24, 44));
  }

  /** Deixa um veículo parado na rua (com duas rodas na calçada, se for o caso). */
  poeParado(nome: NomeFeito, cor: string, x: number, z: number, rumo: number, estado: Partial<Estado> = {}): Parado | null {
    const vaga = this.frota.pega(nome, cor);
    if (vaga === null) return null;
    const { half } = MODELOS[nome].spec;
    const [sx, sz] = [Math.sin(rumo), Math.cos(rumo)];
    const r = rodado(nome)!;
    const { y, pitch, roll } = assentado(r, x, z, rumo);
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-pitch, rumo, roll, 'YXZ')).setPosition(x, y, z);
    this.frota.poe(vaga, m);
    this.frota.mexe(vaga, { ...FECHADO, parado: 1, ...estado }, (pecas) => molejo(r, m, pecas));
    const { world, R: Ra } = this.ctx.b.physics;
    const solido = world.createRigidBody(Ra.RigidBodyDesc.fixed().setTranslation(x, y, z).setRotation(new THREE.Quaternion().setFromRotationMatrix(m)));
    world.createCollider(Ra.ColliderDesc.cuboid(...half).setTranslation(0, half[1] + 0.06, 0).setCollisionGroups(GRUPO_FINO), solido);
    const corpo = [-1, 0, 1].map((k) => ({ x: x + sx * k * (half[2] - half[0]), z: z + sz * k * (half[2] - half[0]), r: half[0], hx: sx, hz: sz, v: 0, jogador: false, fixo: true, dono: this as object }));
    for (const c of corpo) c.dono = corpo;
    const p: Parado = { vaga, nome, cor, onde: new THREE.Vector3(x, y, z), rumo, m, corpo, solido, pisca: false };
    this.estacionados.push(p);
    amassavel(this.frota, vaga, nome, solido);
    return p;
  }
  tiraParado(p: Parado): void {
    const i = this.estacionados.indexOf(p);
    if (i < 0) return;
    this.estacionados.splice(i, 1);
    this.frota.solta(p.vaga);
    BATIVEIS.delete(p.solido.handle);
    this.ctx.b.physics.world.removeRigidBody(p.solido);
  }

  // ---------------------------------------------------------------- caminho

  /** A próxima rua de quem está passeando: prefere seguir reto e as ruas maiores. */
  private escolhe(c: Carro, q: Sentido): Sentido {
    if (c.guia) return c.guia.proximo(c);
    const no = this.rede.fim(q);
    if (no < 0) return -1;
    const ops: [Sentido, number][] = [];
    let soma = 0;
    for (const b of this.rede.nos[no].bracos) {
      const s = this.rede.saida(b);
      if (b.trecho === q >> 1 || this.rede.fim(s) < 0) continue;
      const t = this.rede.trechos[b.trecho];
      if (!this.cabe(c, b.trecho)) continue;
      const g = Math.abs(this.rede.giro(q, s));
      const p = (0.4 + t.classe) * (g < 0.5 ? 2.6 : g < 2.2 ? 1 : 0.15) * (this.rede.apertada(q, s) ? 0.0001 : 1);
      ops.push([s, p]);
      soma += p;
    }
    if (!ops.length) return -1;
    let r = Math.random() * soma;
    for (const [s, p] of ops) if ((r -= p) <= 0) return s;
    return ops[0][0];
  }

  /** Este veículo passa nesta rua? */
  private cabe(c: { porte: Porte }, trecho: number): boolean {
    const { via } = this.rede.trechos[trecho];
    if (via.tipo === 'ladeira' || via.tipo === 'estrada_serra') return c.porte === 'moto';
    if (via.tipo === 'rua_popular' || via.tipo === 'estrada_terra') return c.porte !== 'grande';
    return c.porte !== 'grande' || via.pista > 6.5;
  }

  /** Faixa certa no trecho `q` para depois ir a `dep`. */
  private faixa(c: Carro, q: Sentido, dep: Sentido): number {
    if (this.rede.trechos[q >> 1].faixas === 1) return 0;
    if (dep < 0 || c.guia?.direita()) return 0;
    const no = this.rede.nos[this.rede.fim(q)];
    if (no.rot) return 0;
    const g = this.rede.giro(q, dep);
    if (g > 0.6) return 0;
    if (g < -0.6) return 1;
    return c.guia ? 0 : c.pref;
  }

  private poeTrecho(c: Carro, q: Sentido, k: number, ini: number): Peca {
    const t = this.rede.trechos[q >> 1];
    const p: Peca = { q, k, curva: null, ini, comp: t.comp, max: t.max };
    c.pecas.push(p);
    c.guia?.entrou(c, p);
    return p;
  }

  /** Estica o caminho até uns 75 m à frente. Falso = a rua acabou. */
  private planeja(c: Carro): boolean {
    for (let n = 0; n < 12; n++) {
      const p = c.pecas[c.pecas.length - 1];
      if (p.ini + p.comp > c.d + 75) return true;
      if (c.proximo < 0) return p.ini + p.comp > c.d + c.frente + 2;
      const q = c.proximo;
      const dep = this.escolhe(c, q);
      const k = this.faixa(c, q, dep);
      const t = this.rede.trechos[p.q >> 1];
      const cv = this.rede.curva(p.q, this.rede.lado(p.q, p.k, t.comp), q, this.rede.lado(q, k, 0));
      c.pecas.push({ q: p.q, k: p.k, curva: cv, ini: p.ini + p.comp, comp: cv.comp, max: Math.min(cv.max, Math.max(t.max, this.rede.trechos[q >> 1].max)) });
      this.poeTrecho(c, q, k, p.ini + p.comp + cv.comp);
      c.proximo = dep;
    }
    return true;
  }

  // ---------------------------------------------------------------- nascer e sumir

  get camera(): THREE.PerspectiveCamera {
    return this.op.camera;
  }
  /** Quantos veículos ficam parados no meio-fio em volta de quem joga. */
  get parados(): number {
    return this.dis.parados;
  }
  /** Quem mais precisa ser desenhado junto com a frota (a polícia em serviço). */
  outros: { vaga: number; dist: number; desenha(noite: boolean, luzes: LuzesDosVeiculos): void }[] = [];
  /** Daqui para fora os veículos somem (m). */
  get some(): number {
    return this.dis.some;
  }
  /** Tira os carros de um pedaço da rua (só com a tela escura). */
  abreEspaco(x: number, z: number, r: number): void {
    for (const c of [...this.cars]) if (!c.guia && Math.hypot(c.group.position.x - x, c.group.position.z - z) < r) this.tira(c);
    this.juntaCorpos();
  }

  /** Cria um veículo no trecho `q`, a `d` metros do começo dele. */
  cria(nome: NomeFeito, cor: string, q: Sentido, d: number, guia: Guia | null = null): Carro | null {
    const vaga = this.frota.pega(nome, cor);
    if (vaga === null) return null;
    const c = new Carro(this, nome, cor, vaga);
    c.guia = guia;
    c.d = d;
    c.proximo = this.escolhe(c, q);
    this.poeTrecho(c, q, this.faixa(c, q, c.proximo), 0);
    this.planeja(c);
    c.v = Math.min(this.rede.trechos[q >> 1].max * 0.7, 8);
    c.assenta(0);
    this.cars.push(c);
    amassavel(this.frota, vaga, nome, c.corpo);
    this.poeNaTela(c);
    return c;
  }

  tira(c: Carro): void {
    const i = this.cars.indexOf(c);
    if (i < 0) return;
    this.cars.splice(i, 1);
    this.frota.solta(c.vaga);
    BATIVEIS.delete(c.corpo.handle);
    this.ctx.b.physics.world.removeRigidBody(c.corpo);
    for (const s of this.reservas.values()) s.delete(c);
  }

  /** Dá para nascer (ou sumir) neste ponto sem ninguém ver? */
  escondido(x: number, z: number, folga = 0): boolean {
    const cam = this.op.camera.position;
    const d = Math.hypot(x - cam.x, z - cam.z);
    if (d > this.dis.longe + folga) return true;
    if (d < this.dis.escondido) return false;
    ESFERA.center.set(x, this.city.data.heightAt(x, z) + 1.2, z);
    return !this.frustum.intersectsSphere(ESFERA);
  }

  /** Tem lugar na rua para um veículo aqui? */
  vago(x: number, z: number, r = 11): boolean {
    for (const b of this.corpos) if ((b.x - x) ** 2 + (b.z - z) ** 2 < r * r) return false;
    return true;
  }

  private sorteiaTipo(): Tipo {
    const h = this.ctx.clock.hour;
    const l = TIPOS.filter((t) => !t.hora || (h >= t.hora[0] && h < t.hora[1]));
    let r = Math.random() * l.reduce((s, t) => s + t.peso, 0);
    for (const t of l) if ((r -= t.peso) <= 0) return t;
    return l[0];
  }

  /** Quantos carros a rua pede agora (de madrugada, quase nenhum). */
  private meta(): number {
    const h = this.ctx.clock.hour;
    const cheio = h >= 6 && h < 20 ? 1 : h < 5 ? 0.25 : h >= 23 ? 0.35 : 0.65;
    return Math.round(this.dis.quantos * cheio * this.densidade);
  }

  /** Tenta pôr um veículo na rua; `jaVisivel` = pode ser perto (na tela de carregar). */
  private nasce(jaVisivel: boolean): boolean {
    const cam = this.op.camera.position;
    const { some, escondido } = this.dis;
    // um ponto ao acaso em volta, na rua mais perto dele
    for (let n = 0; n < 24; n++) {
      const a = Math.random() * Math.PI * 2;
      const r = (jaVisivel ? 18 : escondido) + Math.random() * (some - 25 - (jaVisivel ? 18 : escondido));
      const x = cam.x + Math.cos(a) * r;
      const z = cam.z + Math.sin(a) * r;
      const v = this.city.data.viaAt(x, z, 14);
      if (!v || v.via.pedestre) continue;
      const t = this.trechoEm(v.via, v.s);
      if (!t || t.comp < 14 || t.a < 0 || t.b < 0) continue;
      const tipo = this.sorteiaTipo();
      if (!this.cabe(tipo, t.id)) continue;
      // ruas pequenas têm bem menos movimento
      if (Math.random() > MOVIMENTO[t.classe]) continue;
      // de preferência, vindo para perto de quem joga
      this.rede.em(t.id * 2 + 1, v.s - t.s0, 0, Q);
      const vem = (cam.x - Q.x) * Q.hx + (cam.z - Q.z) * Q.hz > 0;
      const f = Math.random() < 0.78 === vem ? 1 : 0;
      const q = t.id * 2 + f;
      const d = entre(f ? v.s - t.s0 : t.s1 - v.s, 6, t.comp - 4);
      this.rede.em(q, d, this.rede.faixa(t, 0), Q);
      if (!this.vago(Q.x, Q.z) || !(jaVisivel || this.escondido(Q.x, Q.z))) continue;
      return !!this.cria(tipo.nome, sorteia(tipo.cores), q, d);
    }
    return false;
  }

  private trechosDaVia = new Map<object, Rede['trechos']>();
  private trechoEm(via: object, s: number): Rede['trechos'][number] | null {
    if (!this.trechosDaVia.size) {
      for (const t of this.rede.trechos) {
        const l = this.trechosDaVia.get(t.via);
        if (l) l.push(t);
        else this.trechosDaVia.set(t.via, [t]);
      }
    }
    return this.trechosDaVia.get(via)?.find((t) => s >= t.s0 && s <= t.s1) ?? null;
  }

  /** Enche as ruas em volta de uma vez (começo do jogo e depois de um pulo grande). */
  povoa(): void {
    this.pulou = true;
    for (const c of [...this.cars]) if (!c.guia) this.tira(c);
    this.juntaCorpos();
    for (let n = 0; n < this.meta() * 10 && this.cars.length < this.meta(); n++) {
      if (this.nasce(true)) this.juntaCorpos();
    }
  }

  // ---------------------------------------------------------------- quem está na rua

  /** Gente atravessando a rua agora: os carros esperam. */
  pedestres: { x: number; z: number }[] = [];
  /** Carroças e gente a cavalo: vão devagar pela beira, e quem vem atrás segue ou espera. */
  lentos: { x: number; z: number; r: number; hx: number; hz: number; v: number; dono: object }[] = [];

  juntaCorpos(): void {
    const l = (this.corpos = [] as Corpo[]);
    for (const c of this.cars) {
      const comp = c.frente + c.tras;
      const n = Math.max(1, Math.round(comp / (c.meia * 2.4)));
      const p = c.group.position;
      const meio = c.zf + (c.frente - c.tras) / 2;
      for (let k = 0; k < n; k++) {
        const e = meio + (comp / 2 - c.meia) * (n === 1 ? 0 : 1 - (2 * k) / (n - 1));
        l.push({ x: p.x + c.hx * e, z: p.z + c.hz * e, r: c.meia, hx: c.hx, hz: c.hz, v: c.v, dono: c, jogador: false, fixo: c.noPonto });
      }
    }
    for (const v of this.garage.list) {
      const cam = this.op.camera.position;
      if ((v.position.x - cam.x) ** 2 + (v.position.z - cam.z) ** 2 > 260 * 260) continue;
      for (const { x, z, rumo, hx, hz } of v.caixas()) {
        const [sx, sz] = [Math.sin(rumo), Math.cos(rumo)];
        const n = Math.max(1, Math.round(hz / (hx * 1.2)));
        for (let k = 0; k < n; k++) {
          const e = n === 1 ? 0 : (hz - hx) * (1 - (2 * k) / (n - 1));
          l.push({ x: x + sx * e, z: z + sz * e, r: hx, hx: sx, hz: sz, v: v.driven ? v.speed : 0, dono: v, jogador: v.driven, fixo: !v.driven });
        }
      }
    }
    for (const w of visitas) {
      const { x, z, rumo, hx, hz } = w.caixa();
      const [sx, sz] = [Math.sin(rumo), Math.cos(rumo)];
      for (const k of [-1, 0, 1]) l.push({ x: x + sx * (hz - hx) * k, z: z + sz * (hz - hx) * k, r: hx, hx: sx, hz: sz, v: w.vel, dono: w, jogador: false, fixo: !w.vel });
    }
    for (const e of this.estacionados) l.push(...e.corpo);
    for (const q of this.lentos) l.push({ ...q, jogador: false, fixo: false });
    for (const q of this.pedestres) l.push({ x: q.x, z: q.z, r: 0.35, hx: 0, hz: 1, v: 0, dono: q, jogador: false, fixo: false });
    const pl = this.ctx.player;
    // (voando lá em cima, dirigindo ou dentro do ônibus ninguém precisa parar)
    if (!this.garage.driving && !(pl.flying && pl.altitude() > 3) && !pl.anchor?.veiculo) {
      const f = pl.feet();
      l.push({ x: f.x, z: f.z, r: 0.35, hx: 0, hz: 1, v: 0, dono: pl, jogador: true, fixo: false });
    }
  }

  /** O que está no caminho, até `ate` metros à frente do para-choque: distância, velocidade e quem é. */
  private olha(c: Carro, ate: number): { gap: number; v: number; b: Corpo | null; d: number } {
    const p = c.group.position;
    const perto = CANDIDATOS;
    perto.length = 0;
    const alcance = ate + c.frente + c.zf + 3;
    for (const b of this.corpos) {
      if (b.dono === c || b.dono === c.ignora) continue;
      const [dx, dz] = [b.x - p.x, b.z - p.z];
      if (dx * dx + dz * dz > (alcance + b.r) ** 2 || dx * c.hx + dz * c.hz < -1) continue;
      perto.push(b);
    }
    if (!perto.length) return NADA;
    const passo = 1.4;
    for (let s = 0; s <= ate; s += passo) {
      c.em(c.d + c.frente + s, Q);
      for (const b of perto) {
        const contra = b.hx * Q.hx + b.hz * Q.hz < -0.4;
        const w = c.meia + b.r + (contra ? 0.08 : b.jogador ? 0.45 : 0.22);
        if ((b.x - Q.x) ** 2 + (b.z - Q.z) ** 2 > w * w) continue;
        // (a bola encosta no caminho antes de o para-choque chegar nela)
        const gap = Math.max(0, s + c.meia * 0.8 - 0.3);
        return { gap, v: Math.max(0, b.v * (b.hx * Q.hx + b.hz * Q.hz)), b, d: c.d + c.frente + s };
      }
    }
    return NADA;
  }

  // ---------------------------------------------------------------- cruzamentos

  private reserva(no: No): Set<Carro> {
    let s = this.reservas.get(no);
    if (!s) this.reservas.set(no, (s = new Set()));
    return s;
  }

  /** O sinal para quem chega por este caminho (null = o cruzamento não tem semáforo). */
  private braco(cv: Curva): BracoDoSinal | null {
    if (cv.no.tipo !== SEMAFORO || !cv.no.sinal) return null;
    return cv.no.sinal.bracos.find((b) => b.trecho === cv.de >> 1 && b.fim === (cv.de & 1)) ?? null;
  }

  /** Pode entrar no cruzamento? Devolve o que segura, ou nada. */
  private segura(c: Carro, p: Peca, falta: number): string {
    const cv = p.curva!;
    const { no } = cv;
    const b = this.braco(cv);
    if (b) {
      const s = this.rede.sinal(b.sinal, b.grupo);
      if (s === 'vermelho') return 'vermelho';
      if (s === 'amarelo' && falta > (c.v * c.v) / (2 * 4.2)) return 'vermelho';
    }
    const dentro = this.reserva(no);
    const paciencia = c.espera > 14;
    // na saída tem de caber o carro inteiro
    const dep = c.pecas[c.pecas.indexOf(p) + 1];
    if (dep && !paciencia) {
      for (const o of this.cars) {
        if (o === c || o.v > 2.5) continue;
        const op = o.peca(o.d);
        const onde = op.curva ? null : op.q === dep.q && op.k === dep.k ? o.d - op.ini - o.tras : null;
        if (onde !== null && onde < c.frente + c.tras + 2) return 'saída cheia';
      }
    }
    if (no.tipo === ROTATORIA && no.rot) return this.rotatoria(c, cv, dentro);
    for (const o of dentro) {
      if (o === c) continue;
      const op = o.pecas.find((q) => q.curva?.no === no && q.livre && q.ini + q.comp > o.d - o.tras);
      if (op && this.rede.cruzam(cv, op.curva!) && !(paciencia && o.v < 0.1 && o.espera > 8) && this.aindaCruza(c, falta, cv, o, op)) return 'cruzamento ocupado';
    }
    // quem vem na rua maior (ou de frente, na conversão à esquerda) passa antes
    if (!paciencia) {
      const minha = this.rede.trechos[cv.de >> 1].classe;
      const meu = (falta + cv.comp + c.tras) / Math.max(3.5, c.v * 0.8);
      for (const o of this.cars) {
        // (e quem já esperou demais, com o sinal aberto para ele)
        const cansou = o.espera > 14 && o.v < 0.3 && (o.motivo === 'cruzamento ocupado' || o.motivo === 'dá a vez');
        if (o === c || (o.v < 1 && !cansou)) continue;
        const op = o.pecas.find((q) => q.curva?.no === no && q.ini + 1 > o.d);
        if (!op?.curva || op.livre || !this.rede.cruzam(cv, op.curva)) continue;
        if (cansou) return 'dá a vez';
        const chega = (op.ini - o.d) / Math.max(o.v, 3);
        if (chega > meu + 0.6 || chega > 6) continue;
        if (b) {
          const ob = this.braco(op.curva);
          if (!ob || this.rede.sinal(ob.sinal, ob.grupo) !== 'verde' || cv.vira > -0.5 || op.curva.vira < -0.5) continue;
          return 'dá a vez';
        }
        if (this.rede.trechos[op.curva.de >> 1].classe > minha) return 'dá a vez';
      }
    }
    // quem joga, de carro, também passa primeiro se já está no meio do cruzamento
    const v = this.garage.driving;
    if (v && !paciencia && Math.abs(v.speed) > 0.5) {
      const d = Math.hypot(v.position.x - no.x, v.position.z - no.z);
      if (d < 11 && !this.naMinhaFrente(c, v.position)) return 'jogador no cruzamento';
    }
    return '';
  }

  /** O que falta para `o` atravessar ainda passa pelo caminho `cv`? */
  private aindaCruza(c: Carro, falta: number, cv: Curva, o: Carro, op: Peca): boolean {
    // quem vai andando livre já terá saído de lá quando este chegar? (os cruzamentos do Centro são largos)
    const livre = o.v > 2.5 && (!o.motivo || (o.motivo === 'da frente' && !!o.atras && o.atras.v > 2)) && o.d + o.frente > op.ini;
    for (let s = Math.max(0, o.d - o.tras - op.ini); s <= op.comp; s += 1.5) {
      op.curva!.em(s, Q);
      const sai = livre ? (op.ini + s + o.tras + 1.5 - o.d) / (o.v * 0.9) + 0.7 : Infinity;
      for (let i = 0; i < cv.x.length; i++) {
        if ((cv.x[i] - Q.x) ** 2 + (cv.z[i] - Q.z) ** 2 >= 2.5 ** 2) continue;
        // o mais cedo que o nariz deste pode chegar ali
        const ate = Math.max(0, falta + cv.l[i] - 1.5);
        if ((Math.sqrt(c.v * c.v + 2 * c.acel * ate) - c.v) / c.acel < sai) return true;
      }
    }
    return false;
  }

  private naMinhaFrente(c: Carro, p: THREE.Vector3): boolean {
    const g = c.group.position;
    const [dx, dz] = [p.x - g.x, p.z - g.z];
    const l = Math.hypot(dx, dz) || 1;
    return (dx * c.hx + dz * c.hz) / l < -0.3;
  }

  /** Quem já está girando na rotatória passa antes de quem quer entrar. */
  private rotatoria(c: Carro, cv: Curva, dentro: Set<Carro>): string {
    if (cv.roda < 0) return '';
    cv.em(cv.roda, Q);
    const [ex, ez] = [Q.x, Q.z];
    for (const o of dentro) {
      if (o === c) continue;
      const op = o.pecas.find((q) => q.curva?.no === cv.no && q.livre);
      if (!op || op.curva!.de === cv.de) continue;
      // vai passar na minha entrada daqui a pouco?
      for (let s = -o.tras; s < 5 + o.v * 2.1; s += 1.6) {
        const d = o.d + s;
        if (d < op.ini || d > op.ini + op.comp) continue;
        o.em(d, Q);
        if ((Q.x - ex) ** 2 + (Q.z - ez) ** 2 < (c.meia + o.meia + 0.9) ** 2) return 'dá a vez na rotatória';
      }
    }
    const v = this.garage.driving;
    if (v && Math.abs(v.speed) > 0.5 && c.espera < 14) {
      const { rot } = cv.no;
      const raio = Math.hypot(v.position.x - rot!.x, v.position.z - rot!.z);
      if (raio < rot!.ro && Math.hypot(v.position.x - ex, v.position.z - ez) < 5 + Math.abs(v.speed) * 1.4) return 'dá a vez na rotatória';
    }
    return '';
  }

  // ---------------------------------------------------------------- dirigir

  private dirige(c: Carro, dt: number): void {
    const freio = c.porte === 'grande' ? 2.4 : 3.2;
    const vista = entre((c.v * c.v) / (2 * freio) + 12, 14, 62);
    // velocidade da rua, das curvas e das lombadas à frente
    let quer = Infinity;
    const nariz = c.d + c.frente;
    for (const p of c.pecas) {
      if (p.ini + p.comp < c.d - (p.curva ? c.eixo : 0)) continue;
      const falta = Math.max(0, p.ini - c.d);
      if (falta > vista) break;
      const lim = p.curva ? p.max * (c.porte === 'grande' ? 0.8 : 1) : p.max * c.jeito;
      if (p.curva && p.curva.roda >= 0) {
        // rotatória: só vai devagar onde a curva pede; nos braços vale a velocidade da rua
        const cv = p.curva;
        const rua = this.rede.trechos[(c.d < p.ini + cv.boca ? cv.de : cv.para) >> 1].max * c.jeito;
        quer = Math.min(quer, Math.sqrt(rua * rua + 2 * 1.7 * falta));
        if (c.d < p.ini + cv.comp) quer = Math.min(quer, cv.velocidade(c.d - p.ini) * (c.porte === 'grande' ? 0.8 : 1));
        continue;
      }
      quer = Math.min(quer, Math.sqrt(lim * lim + 2 * 1.7 * falta));
    }
    const p0 = c.group.position;
    if (Math.abs(p0.z) < 6 && Math.abs(p0.x) < 60) {
      for (const x of LOMBADAS) {
        const s = (x - p0.x) * c.hx;
        if (s > -c.tras && s < 26) quer = Math.min(quer, Math.sqrt(3.6 ** 2 + 2 * 1.6 * Math.max(0, s - 3)));
      }
    }
    // o que está na frente: a distância livre e a velocidade de quem segura
    let livre = Infinity;
    let vf = 0;
    let folga = 1.6;
    let vermelho = false;
    c.motivo = '';
    const o = this.olha(c, vista);
    if (o.b) {
      livre = o.gap;
      vf = o.v;
      c.motivo = o.b.jogador ? 'jogador' : o.b.fixo ? 'parado' : 'da frente';
      // atrás de quem está estacionado sobra espaço para sair pelo lado
      if (o.b.fixo) folga = 4.6;
    }
    const para = (d: number, porque: string) => {
      if (d < livre + 1.2) {
        livre = Math.max(0, d);
        vf = 0;
        folga = 0.15;
        c.motivo = porque;
      }
    };
    for (const p of c.pecas) {
      if (!p.curva) continue;
      if (p.livre) {
        // tinha a vez, mas a fila não andou e o sinal fechou antes da linha: espera o próximo
        const s = this.braco(p.curva);
        if (!s || this.rede.sinal(s.sinal, s.grupo) !== 'vermelho') continue;
        const t = this.rede.trechos[s.trecho];
        const linha = p.ini - nariz - Math.abs((s.fim ? t.s1 : t.s0) - s.s) - 0.5;
        if (linha < 0.2 || linha < (c.v * c.v) / (2 * 4.2)) continue;
        p.livre = false;
        this.reservas.get(p.curva.no)?.delete(c);
      }
      // (na rotatória a vez é dada na boca, não onde o braço começa)
      const falta = p.ini + p.curva.boca - nariz;
      if (falta > vista + 4) break;
      const b = this.braco(p.curva);
      // linha de parada do semáforo, ou um pouco antes da esquina
      const recuo = b ? Math.abs((b.fim ? this.rede.trechos[b.trecho].s1 : this.rede.trechos[b.trecho].s0) - b.s) + 0.5 : 0.9;
      const linha = falta - recuo;
      const porque = linha < -recuo - 0.5 ? '' : this.segura(c, p, Math.max(0, linha));
      vermelho ||= porque === 'vermelho';
      if (porque) {
        // (quem já passou da linha para na esquina)
        para(linha > -0.6 ? linha : falta - 0.4, porque);
        break;
      }
      // pega a vez quando já não dá para desistir
      if (linha < (c.v * c.v) / (2 * freio) + 5) {
        p.livre = true;
        this.reserva(p.curva.no).add(c);
      } else break;
    }
    if (c.parada < Infinity) para(c.parada - c.d, 'ponto');
    // o carro de quem joga parou na rua (fora do sinal fechado): sobra espaço para sair pelo lado sem encostar
    const atravanca = !vermelho && c.motivo === 'jogador' && !!o.b && o.b.dono !== this.ctx.player && Math.abs(o.b.v) < 0.5;
    if (atravanca) folga = 4.6;

    // acelera e freia como quem segue o carro da frente
    const v0 = Math.max(0.5, Math.min(quer, MODELOS[c.nome].spec.max));
    let a = c.acel * (1 - (c.v / v0) ** 4);
    if (livre < Infinity) {
      const s = Math.max(0.05, livre - folga * 0.4);
      const alvo = folga * 0.6 + Math.max(0, c.v * (vf > 0.5 ? 1.1 : 0.35) + (c.v * (c.v - vf)) / (2 * Math.sqrt(c.acel * freio)));
      a -= c.acel * (alvo / s) ** 2;
      if (livre < 0.12 && vf < 0.3) a = -8;
    }
    a = entre(a, -8, c.acel);
    c.freia = a < -0.6 || (c.v < 0.3 && livre < 4);
    c.a += (a - c.a) * Math.min(1, dt * 8);
    c.v = Math.max(0, c.v + a * dt);
    if (c.v < 0.05 && a <= 0) c.v = 0;
    const anda = Math.min(c.v * dt, livre < Infinity && vf < 0.3 ? Math.max(0, livre) : Infinity);
    c.d += anda;
    // (no sinal fechado a conta para, mas não volta a zero: quem perdeu o verde passa primeiro no próximo)
    const daFrente = o.b?.dono;
    c.naFila = c.v < 0.3 && (c.motivo === 'vermelho' || (c.motivo === 'da frente' && daFrente instanceof Carro && (daFrente.naFila || daFrente.noPonto)));
    c.espera = c.v >= 0.3 || c.motivo === 'ponto' || c.noPonto ? 0 : c.naFila ? c.espera : c.espera + dt;
    if (c.ignora && c.d > c.ignoraAte) c.ignora = null;
    // quem joga andou no meio da ultrapassagem: volta a contar, para um não entrar no outro
    if (c.ignora === this.garage.driving && this.garage.driving && Math.abs(this.garage.driving.speed) > 0.8) c.ignora = null;
    // colado nele não dá para virar: antes de contornar, dá uma ré
    if (atravanca && c.preso > 4 && o.gap < 4.2 && this.atrasLivre(c)) c.d -= 0.9 * dt;
    if (this.sirene) this.daPassagem(c, this.sirene);
    this.desviar(c, o);
    this.voltaParaAFaixa(c);
    c.atras = o.b?.dono instanceof Carro ? o.b.dono : null;
    if (c.espera > 4 && c.atras) this.destrava(c);
    // garantia: ninguém fica preso para sempre atrás do mesmo obstáculo
    if (c.espera > 40 && o.b && !o.b.jogador) {
      c.ignora = o.b.dono;
      c.ignoraAte = c.d + o.gap + c.frente + c.tras + 10;
      c.espera = 0;
    }

    // buzina para quem atrapalha
    c.buzinou = Math.max(0, c.buzinou - dt);
    if (o.b?.jogador && !vermelho && c.v < 0.5 && o.gap < 5.5) c.preso += dt;
    else c.preso = 0;
    if (c.preso > 2.5 && c.buzinou <= 0) {
      c.buzinou = 5;
      this.ctx.audio.oneShot(c.porte === 'grande' ? 'horn3' : 'horn2', c.group.position.clone().setY(c.group.position.y + 1));
      if (!this.garage.driving) this.ctx.hud.toast('Motorista: "Sai do meio da pista, macho!"', 2.5);
    }
    // já passou do cruzamento: devolve a vez
    for (const p of c.pecas) {
      if (p.curva && p.livre && p.ini + p.comp < c.d - c.tras + 1) this.reservas.get(p.curva.no)?.delete(c);
    }
  }

  /** Ouviu a sirene atrás: vai para a beirada e espera passar. */
  private daPassagem(c: Carro, s: { x: number; z: number; rumo: number }): void {
    const [dx, dz] = [c.group.position.x - s.x, c.group.position.z - s.z];
    const [sx, sz] = [Math.sin(s.rumo), Math.cos(s.rumo)];
    const f = dx * sx + dz * sz;
    if (f < 3 || f > 42 || Math.abs(dx * sz - dz * sx) > 7 || c.hx * sx + c.hz * sz < 0.7) return;
    c.v = Math.max(Math.min(c.v, 2.2), c.v - 0.12);
    const p = c.peca(c.d);
    if (p.curva || c.desvios.some((q) => q.fim > c.d)) return;
    const meia = this.rede.trechos[p.q >> 1].via.pista / 2;
    const alvo = Math.min(1.9, meia - 0.15 - c.meia - this.rede.lado(p.q, p.k, c.d - p.ini));
    if (alvo < 0.3) return;
    c.desvia(c.d, c.d + 5, alvo);
    c.desvia(c.d + 14, c.d + 22, 0);
  }

  /** Passa ao lado do que está parado (carro estacionado, ônibus no ponto), se não vier ninguém. */
  private desviar(c: Carro, o: { gap: number; b: Corpo | null; d: number }): void {
    const p = c.peca(o.d);
    // (carro estacionado se vê de longe: troca de faixa sem parar)
    const quer = o.b && (o.b.fixo ? o.gap < 32 : o.b.jogador && c.preso > 6 && o.gap < 9);
    const empacado = c.espera > 6 && !!o.b && (o.b.fixo || o.b.jogador);
    const naEsquina = !!(p.curva || c.peca(c.d).curva);
    if (!quer || (naEsquina && !empacado) || c.parada < c.d + 30) return;
    if (!empacado && c.desvios.some((q) => q.ini > c.d || q.fim > c.d + 0.5)) return;
    const dono = o.b!.dono;
    // até onde vai o obstáculo, ao longo da faixa e de lado
    c.em(o.d, Q);
    const base = c.fora(o.d);
    let [esq, dir, fim] = [Infinity, -Infinity, o.d];
    for (const b of this.corpos) {
      if (b.dono !== dono) continue;
      const [dx, dz] = [b.x - Q.x, b.z - Q.z];
      const s = dx * Q.hx + dz * Q.hz;
      const lado = base + (dz * Q.hx - dx * Q.hz);
      esq = Math.min(esq, lado - b.r);
      dir = Math.max(dir, lado + b.r);
      fim = Math.max(fim, o.d + s + b.r);
    }
    if (naEsquina) {
      // no meio do cruzamento: contorna por onde houver rua e ninguém
      for (const alvo of [esq - c.meia - 0.4, dir + c.meia + 0.4]) {
        if (Math.abs(alvo) > 5 || !this.contorno(c, alvo, fim + c.tras, dono)) continue;
        if (!this.passaRente(c, dono, () => {
          c.desvia(c.d, c.d + 3.5, alvo);
          c.desvia(fim + c.tras + 2, fim + c.tras + 10, 0);
        })) continue;
        c.ignora = dono;
        c.ignoraAte = fim + c.tras + 4;
        c.espera = 0;
        return;
      }
      return;
    }
    const eixo = this.rede.lado(p.q, p.k, o.d - p.ini);
    const meiaPista = this.rede.trechos[p.q >> 1].via.pista / 2;
    for (const alvo of [esq - c.meia - 0.45, dir + c.meia + 0.45]) {
      const lugar = eixo + alvo;
      if (Math.abs(lugar) + c.meia > meiaPista - 0.1) continue;
      const volta = fim + c.tras + 2;
      if (volta + 8 > p.ini + p.comp && this.rede.nos[this.rede.fim(p.q)]?.tipo === ROTATORIA) continue;
      // na contramão, só com a rua livre; na outra faixa, só sem ninguém do lado
      // (quem vem andando deixa para decidir mais perto se tiver de ir para a contramão)
      const contramao = lugar < c.meia + 0.2;
      if (contramao && o.gap > 12) continue;
      if (!this.podePassar(c, lugar, contramao ? 55 : 6)) continue;
      const ida = Math.min(Math.max(3.5, Math.abs(alvo - c.fora(c.d)) * 2.4, c.v * 1.7), Math.max(3.5, o.gap - 1));
      const vira = () => {
        c.desvia(c.d, c.d + ida, alvo);
        c.desvia(Math.max(volta, c.d + ida + 0.5), volta + 9, 0);
      };
      if (empacado || o.b!.jogador) {
        if (!this.passaRente(c, dono, vira)) continue;
        c.ignora = dono;
        c.ignoraAte = fim + c.tras + 4;
      } else vira();
      c.espera = 0;
      return;
    }
  }

  /** Faz o desvio (`vira`) se a carroceria inteira passar ao lado de `dono` sem encostar; senão deixa como estava. */
  private passaRente(c: Carro, dono: object, vira: () => void): boolean {
    const antes = c.desvios.map((q) => ({ ...q }));
    vira();
    const deles = this.corpos.filter((b) => b.dono === dono);
    const ate = c.desvios[c.desvios.length - 1].fim;
    const n = Math.max(2, Math.ceil((c.frente + c.tras) / (c.meia * 1.2)));
    for (let d = c.d; d < ate; d += 0.6) {
      c.em(d, F);
      c.em(d - c.eixo, R);
      const l = Math.hypot(F.x - R.x, F.z - R.z) || 1;
      const [hx, hz] = [(F.x - R.x) / l, (F.z - R.z) / l];
      for (let i = 0; i <= n; i++) {
        const k = c.frente - c.meia * 0.8 - ((c.frente + c.tras - c.meia * 1.6) * i) / n;
        for (const b of deles) {
          if ((F.x + hx * k - b.x) ** 2 + (F.z + hz * k - b.z) ** 2 > (c.meia + b.r + 0.3) ** 2) continue;
          c.desvios = antes;
          return false;
        }
      }
    }
    return true;
  }

  /** Tem lugar para uma ré curta? */
  private atrasLivre(c: Carro): boolean {
    if (c.d - c.tras < c.pecas[0].ini + 1.5) return false;
    const [x, z] = [c.group.position.x - c.hx * (c.tras - c.zf + 0.8), c.group.position.z - c.hz * (c.tras - c.zf + 0.8)];
    return !this.corpos.some((b) => b.dono !== c && (b.x - x) ** 2 + (b.z - z) ** 2 < (c.meia + b.r + 0.3) ** 2);
  }

  /** Antes de voltar para a faixa, espera quem está do lado passar (até uns 25 m). */
  private voltaParaAFaixa(c: Carro): void {
    const q = c.desvios[c.desvios.length - 1];
    if (!q || q.para !== 0 || Math.abs(q.de) < 0.3 || c.d < q.ini - 1.5 || c.d > q.ini + 0.3 || q.adia > 25) return;
    const p = c.peca(c.d);
    if (p.curva || q.fim + 1 > p.ini + p.comp || this.podePassar(c, this.rede.lado(p.q, p.k, c.d - p.ini), 4)) return;
    const mais = Math.max(0.1, c.d + 1.5 - q.ini);
    q.ini += mais;
    q.fim += mais;
    q.adia += mais;
  }

  /** Dois (ou mais) parados, um esperando o outro: sai primeiro quem encosta menos no da frente. */
  private destrava(c: Carro): void {
    const roda = [c];
    let k = c.atras;
    while (k && k !== c && k.v < 0.1 && roda.length < 8) {
      roda.push(k);
      k = k.atras;
    }
    if (k !== c) return;
    const minha = this.raspa(c);
    if (roda.some((o) => o !== c && this.raspa(o).livre > minha.livre)) return;
    c.ignora = c.atras;
    c.ignoraAte = c.d + c.frente + c.tras + 8;
    c.espera = 0;
    // chega um pouco para o lado, se houver rua
    const lado = c.fora(c.d) - Math.sign(minha.lado) * entre((1.05 - minha.livre) * 2.2, 0, 1.1);
    c.em(c.d + 4, Q);
    const f = lado - c.fora(c.d + 4);
    const v = this.city.data.viaAt(Q.x - Q.hz * f, Q.z + Q.hx * f);
    if (!v || v.d > v.via.pista / 2 - c.meia * 0.6) return;
    c.desvia(c.d, c.d + 4, lado);
    c.desvia(c.ignoraAte, c.ignoraAte + 8, 0);
  }
  /** Quanto o caminho de `c` passa livre de quem está na frente (1 = sem encostar) e de que lado ele está. */
  private raspa(c: Carro): { livre: number; lado: number } {
    let [livre, lado] = [9, 1];
    for (let s = 0; s < 9; s += 1) {
      c.em(c.d + c.frente + s, Q);
      for (const b of this.corpos) {
        if (b.dono !== c.atras) continue;
        const [dx, dz] = [b.x - Q.x, b.z - Q.z];
        const l = Math.hypot(dx, dz) / (c.meia + b.r);
        if (l < livre) [livre, lado] = [l, dz * Q.hx - dx * Q.hz || 1];
      }
    }
    return { livre, lado };
  }

  /** Dá para seguir pelo próprio caminho, `alvo` metros para o lado, até a posição `ate`? */
  private contorno(c: Carro, alvo: number, ate: number, dono: object): boolean {
    for (let d = c.d + 3; d < ate; d += 1.5) {
      c.em(d, Q);
      const f = alvo - c.fora(d);
      const [x, z] = [Q.x - Q.hz * f, Q.z + Q.hx * f];
      const v = this.city.data.viaAt(x, z);
      if (!v || v.d > v.via.pista / 2 - c.meia * 0.6) return false;
      for (const b of this.corpos) if (b.dono !== c && b.dono !== dono && (b.x - x) ** 2 + (b.z - z) ** 2 < (c.meia + b.r + 0.4) ** 2) return false;
    }
    return true;
  }

  private podePassar(c: Carro, lugar: number, vista: number): boolean {
    const p = c.peca(c.d + c.frente + 2);
    if (p.curva) return false;
    this.rede.em(p.q, c.d - p.ini, lugar, F);
    for (const b of this.corpos) {
      if (b.dono === c) continue;
      const [dx, dz] = [b.x - F.x, b.z - F.z];
      const s = dx * F.hx + dz * F.hz;
      const l = dz * F.hx - dx * F.hz;
      if (Math.abs(l) > c.meia + b.r + 0.25 || s > vista) continue;
      // logo atrás, parado ou seguindo este: não atrapalha
      if (s + b.r < -c.tras + 0.2 && (b.v < 0.5 || (b.dono instanceof Carro && b.dono.atras === c))) continue;
      const contra = b.v * (b.hx * F.hx + b.hz * F.hz);
      // de frente: conta longe; de trás na mesma faixa: precisa de espaço para ele frear
      if (contra < -0.5 && s > -2) return false;
      if (s > -c.tras - 3 - Math.max(0, contra) * 1.6 && s < c.frente + 5) return false;
    }
    return true;
  }

  // ---------------------------------------------------------------- quadro a quadro

  update(dt: number): void {
    this.rede.t += dt;
    this.quadro++;
    const cam = this.op.camera;
    const pc = cam.position;
    this.frustum.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    // um pulo grande (viagem, carona, dormir fora): a rua em volta é outra
    if (dt > 0 && this.ultimo.distanceTo(pc) > 120) this.povoa();
    this.ultimo.copy(pc);
    this.juntaCorpos();
    if (dt > 0) {
      this.onibus?.antes(dt);
      const h = Math.min(dt, 0.05);
      for (const c of [...this.cars]) {
        if (!this.planeja(c)) {
          // rua sem saída: vai embora quando ninguém olha; senão espera
          if (this.escondido(c.group.position.x, c.group.position.z)) {
            this.tira(c);
            continue;
          }
        }
        this.dirige(c, h);
        c.assenta(h);
        c.limpa();
        c.dist = c.group.position.distanceTo(pc);
        // longe de tudo, ou empacado fora da vista
        const p = c.group.position;
        if (!c.guia && (c.dist > this.dis.some || (c.espera > 40 && this.escondido(p.x, p.z)))) this.tira(c);
      }
      this.onibus?.depois(dt);
      this.nascT -= dt;
      if (this.nascT <= 0) {
        this.nascT = 0.25;
        const meta = this.meta();
        const n = this.cars.reduce((s, c) => s + (c.guia ? 0 : 1), 0);
        if (n < meta) this.nasce(false);
      }
    }
    this.desenha(dt);
    this.vigia(dt);
  }

  private poeNaTela(c: Carro): void {
    this.frota.poe(c.vaga, c.group.matrixWorld);
    this.frota.mexe(c.vaga, c.estado);
  }

  private desenha(dt: number): void {
    const pc = this.op.camera.position;
    const jog = this.ctx.player.feet();
    const noite = this.ctx.clock.hour < 5.6 || this.ctx.clock.hour > 17.7;
    this.luzes.comeca();
    for (const v of this.garage.list) v.luzes(this.luzes);
    const fila = this.cars.map((c) => {
      c.dist = c.group.position.distanceTo(pc);
      return c;
    }).sort((a, b) => a.dist - b.dist);
    // (nos compridos conta a ponta mais perto)
    const perto = fila.map((c) => [c.vaga, c === this.mirado ? 0 : Math.max(0, c.dist - (c.porte === 'grande' ? 3 : 0))] as [number, number]);
    for (const e of this.estacionados) perto.push([e.vaga, e.onde.distanceTo(pc)]);
    for (const o of this.outros) if (o.vaga >= 0) perto.push([o.vaga, o.dist]);
    this.frota.nivela(perto.sort((a, b) => a[1] - b[1]));
    for (const o of this.outros) o.desenha(noite, this.luzes);
    for (const e of this.estacionados) if (e.pisca && Math.sin(performance.now() / 80) > 0) this.luzes.acende(e.m, FICHAS[e.nome] as Ficha, '#ffb21a', '#ffb21a');
    for (const c of fila) {
      const p = c.group.position;
      c.bate(Math.hypot(p.x - jog.x, p.z - jog.z) < 45);
      this.frota.poe(c.vaga, c.group.matrixWorld);
      const pecas = c.dist < 85 || c.noPonto ? this.frota.mexe(c.vaga, c.estado, c.dist < 60 ? c.mola : undefined) : undefined;
      this.frota.acende(c.vaga, c.ficha.letreiro ? (noite ? 1.5 : 0.15) : 0);
      this.alguem(c);
      if (c.dist < 260) this.luzes.acende(c.group.matrixWorld, c.ficha, noite ? '#fff1c4' : null, c.freia ? '#ff3a24' : noite ? '#8a1408' : null, pecas);
    }
    this.frota.termina();
    this.lentesAcesas(pc);
    this.luzes.termina();
    // só os três mais perto roncam
    this.motores.forEach((m, i) => {
      const c = fila[i];
      m.on = !!c && dt > 0 && c.dist < 60;
      if (!c) return;
      const [vol, alcance, base] = MODELOS[c.nome].motor ?? [0.2, 25, 50];
      m.volume = vol * 0.5;
      m.range = alcance;
      m.base = base * (0.96 + (c.vaga % 5) * 0.02);
      m.pos.copy(c.group.position);
      m.rpm = Math.min(1, c.v / 13);
    });
  }

  /** Motorista (quando dá para ver dentro) e piloto da moto. */
  private alguem(c: Carro): void {
    const n = this.frota.versaoDe(c.vaga);
    const { seat } = MODELOS[c.nome].spec;
    if (c.porte === 'moto') {
      if (c.dist > 190) this.frota.gente(c.vaga, null);
      else this.frota.gente(c.vaga, `${n <= 2 ? 'piloto' : 'piloto-longe'}:${c.nome}`, M.makeTranslation(seat).premultiply(c.group.matrixWorld), c.roupa);
    } else if (c.nome === 'circular') this.frota.gente(c.vaga, n <= 2 ? `lotacao:${c.lotacao}` : null, c.group.matrixWorld, '#ffffff');
    else if (c.guia && c.nome === 'escolar') this.frota.gente(c.vaga, n <= 2 ? 'turma' : null, c.group.matrixWorld, '#ffffff');
    else if (n === 1) this.frota.gente(c.vaga, 'motorista', M.makeTranslation(seat).premultiply(c.group.matrixWorld), c.roupa);
    else this.frota.gente(c.vaga, null);
  }

  /** A lente acesa de cada semáforo que está de frente para a câmera. */
  private lugares = new Map<BracoDoSinal, [number, number, number][]>();
  private lentesAcesas(pc: THREE.Vector3): void {
    for (const s of this.rede.semaforos) {
      const longe = Math.hypot(s.no.x - pc.x, s.no.z - pc.z);
      if (longe > 280) continue;
      for (const b of s.bracos) {
        const [nx, nz] = [Math.cos(b.ang), Math.sin(b.ang)];
        if ((pc.x - b.x) * nx + (pc.z - b.z) * nz < 0) continue;
        let l = this.lugares.get(b);
        if (!l) this.lugares.set(b, (l = lentes(b, this.city.data.heightAt(b.x, b.z))));
        const cor = this.rede.sinal(s, b.grupo);
        const k = cor === 'vermelho' ? 0 : cor === 'amarelo' ? 1 : 2;
        const d = Math.hypot(pc.x - b.x, pc.z - b.z);
        // de longe a luz se espalha um pouco: continua dando para ver a cor
        const r = LENTE * entre(d / 45, 0.96, 2.6);
        const tom = ['#ff2a18', '#ffb21a', '#2cff78'][k];
        for (const base of d < 90 ? [0, 3] : [0]) {
          const [x, y, z] = l[base + k];
          this.luzes.disco(x + nx * 0.012, y, z + nz * 0.012, nx, nz, r, tom);
        }
      }
    }
  }

  // ---------------------------------------------------------------- quem joga

  /** Braço de semáforo em cuja faixa este ponto está, chegando: [braço, metros até a linha]. */
  private chegando(x: number, z: number, fx: number, fz: number): [BracoDoSinal, number] | null {
    for (const s of this.rede.semaforos) {
      if (Math.abs(s.no.x - x) > 75 || Math.abs(s.no.z - z) > 75) continue;
      for (const b of s.bracos) {
        const [nx, nz] = [Math.cos(b.ang), Math.sin(b.ang)];
        if (fx * nx + fz * nz > -0.5) continue;
        const [dx, dz] = [x - b.linha.x, z - b.linha.z];
        const falta = dx * nx + dz * nz;
        const lado = dx * nz - dz * nx;
        if (lado < -0.3 || lado > b.meia + 0.6 || falta < -6 || falta > 40) continue;
        return [b, falta];
      }
    }
    return null;
  }

  /** Infrações e avisos do jogador nos cruzamentos. */
  private vigia(dt: number): void {
    const v = this.garage.driving;
    if (!v || dt <= 0 || v.kind === 'heli' || v.kind === 'barco') {
      if (!v) this.antes = this.esperando = null;
      return;
    }
    const p = v.position;
    const antes = this.antes ?? { x: p.x, z: p.z };
    this.antes = { x: p.x, z: p.z };
    const f = v.forward();
    const q = this.chegando(p.x, p.z, f.x, f.z);
    if (!q) return;
    const [b, falta] = q;
    const eraFalta = falta + (antes.x - p.x) * Math.cos(b.ang) + (antes.z - p.z) * Math.sin(b.ang);
    const sig = this.rede.sinal(b.sinal, b.grupo);
    // (um pulo grande não é direção: o carro foi rebocado ou o jogo voltou de onde parou)
    if (eraFalta > 0 && falta <= 0 && eraFalta - falta < 5) {
      if (sig === 'vermelho' && !this.sirene) {
        this.redRuns++;
        this.ctx.hud.toast(`Avançou o sinal vermelho! (${this.redRuns}ª vez) Quando tiver guarda na rua, isso dá multa.`, 4);
      } else if (sig === 'amarelo') this.ctx.hud.toast('Passou no amarelo... na marra.', 2.5);
      this.esperando = null;
    }
    if (sig === 'vermelho' && falta > 0 && falta < 9 && Math.abs(v.speed) < 0.4 && this.esperando !== b) {
      this.esperando = b;
      this.ctx.hud.toast('Parou no sinal vermelho. Espere abrir.', 2.5);
    }
    if (this.esperando === b && sig === 'verde') {
      this.esperando = null;
      this.stops++;
      this.ctx.hud.toast('Abriu o sinal! Pode seguir.', 2.5);
    }
  }

  /** O sinal à frente do jogador (cor e distância, para o HUD), ou null. */
  ahead(): { cor: Sinal; texto: string } | null {
    const v = this.garage.driving;
    if (!v) return null;
    const f = v.forward();
    const q = this.chegando(v.position.x, v.position.z, f.x, f.z);
    if (!q || q[1] < -1 || q[1] > 38) return null;
    return { cor: this.rede.sinal(q[0].sinal, q[0].grupo), texto: `${Math.max(0, Math.round(q[1]))} m` };
  }

  /** Velocidades (km/h) dos carros, para testes. */
  speeds(): number[] {
    return this.cars.map((c) => Math.round(c.v * KMH));
  }
}

const ESFERA = new THREE.Sphere(new THREE.Vector3(), 3.2);
const CANDIDATOS: Corpo[] = [];
const NADA = { gap: Infinity, v: 0, b: null as Corpo | null, d: 0 };
export { CICLO };
