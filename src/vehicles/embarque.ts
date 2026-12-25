import * as THREE from 'three';
import { SENTADO, pontaDoPe, type Apoio, type CharacterModel } from '../player/CharacterModel';
import type { V3 } from './oficina/conta';
import type { Abre, Portas } from './oficina/ficha';

/**
 * Cenas do jogador com os veículos: entrar pela porta, montar nas duas rodas, abrir as tampas.
 * Cada cena é um roteiro com a hora em que o quadril, os pés, as mãos e as peças do veículo passam
 * por cada lugar. De trás para a frente, o mesmo roteiro serve para sair (e para fechar).
 */

/** Um lugar do mundo; é função porque a porta, o guidão e o próprio veículo se mexem. */
type Onde = () => THREE.Vector3;
/** Passagens de um lugar: [hora em segundos, onde]. `null` = mão solta ao lado do corpo. */
type Trilha = [number, Onde | null][];
type Valores = [number, number][];
type Par<T> = [T, T];
export type Som = 'click' | 'door';

/** O que a cena sabe do veículo. Medidas dele: x esquerda, y cima, z frente. */
export interface Palco {
  assento: THREE.Vector3;
  /** Chão do mundo naquele lugar ao lado do veículo. */
  piso(x: number, z: number): THREE.Vector3;
  /** Lugar da carroceria (ou de uma peça que se mexe) agora. */
  corpo(x: number, y: number, z: number, peca?: number): THREE.Vector3;
  apoio(): Apoio;
  /** Giro da carroceria agora e para onde o veículo aponta. */
  giro(): THREE.Quaternion;
  rumo: number;
}

export interface Roteiro {
  dura: number;
  /** Lugar do quadril (a altura de quem está em pé é `SENTADO` acima do chão). */
  quadril: Trilha;
  /** Para onde o corpo olha, a partir do rumo do veículo (rad). */
  rumo: Valores;
  /** 0 = de pé no chão; 1 = acompanha a carroceria. */
  junto: Valores;
  tronco: Valores;
  lado?: Valores;
  /** Primeiro o pé e a mão esquerdos (lado de x positivo), depois os direitos. */
  pes: Par<Trilha>;
  pontas?: Par<Valores>;
  maos: Par<Trilha>;
  /** Peças do veículo. */
  porta?: Valores;
  tampa?: Valores;
  apoiado?: Valores;
  /** [hora, som indo, som voltando]. */
  sons: [number, Som | null, Som | null][];
  /** Onde os pés estão no começo do roteiro. */
  de: THREE.Vector3;
}

/** Curva macia que passa por todos os valores sem passar do ponto. */
function curva(t: number[], y: number[], v: number): number {
  const n = t.length;
  if (v <= t[0]) return y[0];
  if (v >= t[n - 1]) return y[n - 1];
  let i = 0;
  while (v > t[i + 1]) i++;
  const inclina = (k: number): number => {
    if (k <= 0 || k >= n - 1) return 0;
    const a = (y[k] - y[k - 1]) / (t[k] - t[k - 1]);
    const b = (y[k + 1] - y[k]) / (t[k + 1] - t[k]);
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  const h = t[i + 1] - t[i];
  const s = (v - t[i]) / h;
  const [s2, s3] = [s * s, s * s * s];
  return y[i] * (2 * s3 - 3 * s2 + 1) + inclina(i) * h * (s3 - 2 * s2 + s) + y[i + 1] * (3 * s2 - 2 * s3) + inclina(i + 1) * h * (s3 - s2);
}
const valor = (l: Valores | undefined, t: number, seNao = 0): number => (l ? curva(l.map((q) => q[0]), l.map((q) => q[1]), t) : seNao);
function lugar(l: Trilha, t: number, solta: Onde): THREE.Vector3 {
  const ts = l.map((q) => q[0]);
  // só os quatro pontos em volta da hora entram na conta
  let i = 0;
  while (i < l.length - 2 && t > ts[i + 1]) i++;
  const de = Math.max(0, i - 1);
  const perto = l.slice(de, i + 3).map((q) => (q[1] ?? solta)());
  const tt = ts.slice(de, i + 3);
  return new THREE.Vector3(...([0, 1, 2] as const).map((e) => curva(tt, perto.map((p) => p.getComponent(e)), t)));
}

const CIMA = new THREE.Vector3(0, 1, 0);
const VELOCIDADE = 2.3;

/** Quem põe o corpo do jogador no lugar em vez do andar normal. */
export interface CenaDoCorpo {
  poe(root: THREE.Object3D, modelo: THREE.Object3D, look: CharacterModel, dt: number): void;
  /** Ponto que a câmera acompanha. */
  mira(): THREE.Vector3;
}

export class Cena implements CenaDoCorpo {
  /** Hora do roteiro. */
  private t: number;
  private anda: { de: THREE.Vector3; meio: THREE.Vector3; dura: number; t: number; rumo: number } | null = null;
  private quadril = new THREE.Vector3();
  private pe = new THREE.Vector3();
  private olha = 0;
  private junto = 0;
  readonly fim: THREE.Vector3;

  constructor(
    private palco: Palco,
    private r: Roteiro,
    /** De trás para a frente (sair, fechar). */
    readonly volta: boolean,
    /** Onde o jogador está agora (pés) e para onde olha: ele vai andando até o começo do roteiro. */
    vindo: { pes: THREE.Vector3; rumo: number } | null = null,
    /** Começa o roteiro já nesta hora (a porta já estava aberta). */
    desde = 0,
  ) {
    this.t = volta ? r.dura : desde;
    this.fim = r.de;
    if (vindo) {
      const d = vindo.pes.distanceTo(r.de);
      // sai primeiro para o lado e depois segue ao longo do veículo
      const f = new THREE.Vector3(Math.sin(palco.rumo), 0, Math.cos(palco.rumo));
      const meio = r.de.clone().addScaledVector(f, vindo.pes.clone().sub(r.de).dot(f));
      if (d > 0.08) this.anda = { de: vindo.pes.clone(), meio, dura: Math.max(0.25, d / VELOCIDADE), t: 0, rumo: vindo.rumo };
    }
    this.passa(0);
  }

  /** Anda no tempo; devolve os sons que passaram e se acabou. */
  passa(dt: number): { sons: Som[]; acabou: boolean } {
    const a = this.anda;
    if (a) {
      a.t += dt;
      if (a.t < a.dura) return { sons: [], acabou: false };
      this.anda = null;
      dt = 0;
    }
    const antes = this.t;
    const { r, volta } = this;
    this.t = THREE.MathUtils.clamp(antes + (volta ? -dt * 1.08 : dt), 0, r.dura);
    const sons = r.sons.filter(([h]) => (volta ? h < antes && h >= this.t : h > antes && h <= this.t)).map((q) => (volta ? q[2] : q[1]));
    return { sons: sons.filter((q) => q !== null), acabou: volta ? this.t <= 0 : this.t >= r.dura };
  }

  /** Hora do roteiro agora (só anda depois de chegar ao lado do veículo). */
  get hora(): number {
    return this.anda ? -1 : this.t;
  }
  /** Chão embaixo do quadril e para onde o corpo olha agora. */
  chao(): THREE.Vector3 {
    return this.quadril.clone().setY(this.quadril.y - SENTADO);
  }
  get olhaAgora(): number {
    return this.palco.rumo + valor(this.r.rumo, this.t);
  }
  get porta(): number {
    return valor(this.r.porta, this.t);
  }
  get tampa(): number {
    return valor(this.r.tampa, this.t);
  }
  get apoiado(): number {
    return valor(this.r.apoiado, this.t, 1);
  }
  /** Rumo do corpo no começo do roteiro (é como ele fica depois de sair). */
  get rumoFim(): number {
    return this.palco.rumo + this.r.rumo[0][1];
  }

  /** Põe o corpo no lugar e faz a pose desta hora. */
  poe(root: THREE.Object3D, modelo: THREE.Object3D, look: CharacterModel, dt: number): void {
    const { palco, r, t, anda } = this;
    if (anda) {
      // caminho macio: do lugar dele, por fora, até o começo do roteiro
      const k = Math.min(1, anda.t / anda.dura);
      const em = (q: number) => anda.de.clone().multiplyScalar((1 - q) * (1 - q)).addScaledVector(anda.meio, 2 * q * (1 - q)).addScaledVector(r.de, q * q);
      const p = em(k);
      const passo = root.position.distanceTo(p);
      const d = em(Math.min(1, k + 0.05)).sub(em(Math.max(0, k - 0.05)));
      const alvo = k > 0.72 ? this.rumoFim : Math.atan2(d.x, d.z);
      anda.rumo += Math.atan2(Math.sin(alvo - anda.rumo), Math.cos(alvo - anda.rumo)) * Math.min(1, dt * 11);
      root.position.copy(p);
      modelo.rotation.set(0, anda.rumo, 0);
      this.quadril.copy(p).setY(p.y + SENTADO);
      look.pose('anda', dt, () => look.anda(Math.min(0.1, passo), VELOCIDADE * 0.8));
      return;
    }
    const nada: Onde = () => this.quadril;
    this.quadril.copy(lugar(r.quadril, t, nada));
    this.junto = valor(r.junto, t);
    this.olha = valor(r.rumo, t);
    const giro = new THREE.Quaternion().setFromAxisAngle(CIMA, palco.rumo + this.olha);
    const preso = palco.giro().multiply(new THREE.Quaternion().setFromAxisAngle(CIMA, this.olha));
    giro.slerp(preso, this.junto);
    const doMundo = giro.clone().invert();
    const visto = (p: THREE.Vector3): [number, number, number] => {
      p.sub(this.quadril).applyQuaternion(doMundo);
      return [p.x, p.y, p.z];
    };
    const solta = (i: number): Onde => () => new THREE.Vector3(i ? -0.25 : 0.25, 0.005, 0.05).applyQuaternion(giro).add(this.quadril);
    const pes = r.pes.map((l) => visto(lugar(l, t, nada))) as Apoio['pes'];
    const maos = r.maos.map((l, i) => visto(lugar(l, t, solta(i)))) as Apoio['maos'];
    const a: Apoio = { pes, maos, tronco: valor(r.tronco, t), lado: valor(r.lado, t), pontas: r.pontas ? [valor(r.pontas[0], t), valor(r.pontas[1], t)] : [0, 0] };
    root.position.copy(this.pe.set(0, -SENTADO, 0).applyQuaternion(giro).add(this.quadril));
    modelo.quaternion.copy(giro);
    look.pose('cena', dt, () => look.monta(a));
  }

  /** Ponto que a câmera acompanha: em pé, a mesma altura de quem anda; sentado, a de quem dirige. */
  mira(): THREE.Vector3 {
    return this.quadril.clone().setY(this.quadril.y + 0.3 + 0.25 * this.junto);
  }
}

// ------------------------------------------------------------------ roteiros

/** De pé com o quadril em (x, z), virado para `rumo`: o quadril e os dois pés. */
function emPe(p: Palco, x: number, z: number, rumo: number, abaixa = 0): { q: Onde; pes: Par<Onde> } {
  const chao = p.piso(x, z);
  const q = chao.clone().setY(chao.y + SENTADO - abaixa);
  const pe = (l: number): Onde => {
    const [s, c] = [Math.sin(rumo), Math.cos(rumo)];
    const onde = p.piso(x + c * 0.11 * l + s * 0.09, z - s * 0.11 * l + c * 0.09);
    // (no meio-fio cada pé fica na altura dele)
    onde.y = THREE.MathUtils.clamp(onde.y, chao.y - 0.2, chao.y + 0.2);
    return () => onde.clone();
  };
  return { q: () => q.clone(), pes: [pe(1), pe(-1)] };
}

/** Pés e mãos de quem está dirigindo, em lugares do mundo. */
function dirigindo(p: Palco): { q: Onde; pes: Par<Onde>; maos: Par<Onde>; pontas: Par<number>; tronco: number; /** Frente dos pés no veículo. */ z: number } {
  const { assento: s } = p;
  const a = p.apoio();
  const onde = (k: 'pes' | 'maos', i: number): Onde => () => {
    const [x, y, z] = p.apoio()[k][i];
    return p.corpo(s.x + x, s.y + y, s.z + z);
  };
  return { q: () => p.corpo(s.x, s.y, s.z), pes: [onde('pes', 0), onde('pes', 1)], maos: [onde('maos', 0), onde('maos', 1)], pontas: [pontaDoPe(a.pes[0][1]), pontaDoPe(a.pes[1][1])], tronco: a.tronco, z: s.z + a.pes[0][2] };
}

/** Arruma as listas "perto do veículo" e "longe" em esquerda e direita. */
const troca = <T>(s: number, perto: T, longe: T): Par<T> => (s > 0 ? [perto, longe] : [longe, perto]);

/** Onde a pessoa para antes de cada cena (x já com o lado). */
export const LUGAR = { moto: [0.66, -0.12], bike: [0.64, -0.12] } as const;
/** No carro, atrás da porta fechada, ao alcance da maçaneta. */
export const lugarDaPorta = (q: Portas): [number, number] => [q.macaneta[0] + 0.485, q.tras - 0.135];

/** Entrar no carro pela porta do lado `s` (1 = motorista, −1 = carona, que passa para o outro banco). */
export function entraNoCarro(p: Palco, s: 1 | -1, q: Portas): Roteiro {
  const [ax, az] = lugarDaPorta(q);
  const f = dirigindo(p);
  const a = emPe(p, ax * s, az, -1.25 * s);
  const { porta, macaneta, quina, alca, soleira, piso, meia, painel } = q;
  const { x, y, z } = p.assento;
  // quanto este carro é mais largo que o Fusquete, de onde saiu o roteiro
  const dx = macaneta[0] - 0.695;
  const b = emPe(p, (0.95 + dx) * s, z + 0.14, -0.55 * s, 0.03);
  const c = (x: number, y: number, z: number): Onde => () => p.corpo(x * s, y, z);
  const naPorta = ([x, y, z]: readonly number[]): Onde => () => p.corpo(x * s, y, z, s > 0 ? porta[0] : porta[1]);
  const [n, l] = s > 0 ? [0, 1] : [1, 0];
  const carona = s < 0;
  const dura = carona ? 3.05 : 2.4;
  const pePerto: Trilha = [[0, a.pes[n]], [0.5, a.pes[n]], [0.7, () => a.pes[n]().lerp(b.pes[n](), 0.5).add(new THREE.Vector3(0, 0.07, 0))], [0.9, b.pes[n]], [1.4, b.pes[n]], [1.58, c(meia + 0.185, soleira + 0.11, z + 0.47)], [1.72, c(meia - 0.075, Math.max(soleira + 0.09, piso + 0.06), z + 0.61)], [1.88, c(x + 0.1, piso + 0.025, z + 0.57)]];
  const peLonge: Trilha = [[0, a.pes[l]], [0.68, a.pes[l]], [0.9, c(meia + 0.185, soleira + 0.11, z + 0.37)], [1.02, c(meia - 0.035, Math.max(soleira + 0.12, piso + 0.08), z + 0.49)], [1.2, c(x + 0.02, piso + 0.02, z + 0.57)], [1.55, c(x + 0.02, piso + 0.02, z + 0.57)]];
  const maoPerto: Trilha = [[0, null], [0.24, naPorta(macaneta)], [0.6, naPorta(macaneta)], [0.92, naPorta(quina)], [1.42, naPorta(quina)], [1.72, naPorta(alca)], [2.12, naPorta(alca)]];
  const maoLonge: Trilha = [[0, null], [0.72, null]];
  const quadril: Trilha = [[0, a.q], [0.48, a.q], [0.98, b.q], [1.14, c(0.87 + dx, y + 0.24, z + 0.1)], [1.32, c(0.68 + dx * 0.6, y + 0.11, z + 0.04)], [1.52, c(x + 0.1, y + 0.03, z)], [1.7, c(x, y, z)]];
  if (carona) {
    // passa por cima do câmbio para o banco do motorista
    maoLonge.push([1.15, c(0.02, ...painel)], [2.2, c(0.02, ...painel)], [2.6, f.maos[l]]);
    quadril.push([2.12, c(x, y, z)], [2.5, () => p.corpo(0, y + 0.07, z + 0.02)], [2.85, f.q]);
    pePerto.push([2.4, c(x + 0.1, piso + 0.025, z + 0.57)], [2.62, () => p.corpo(0, piso + 0.195, z + 0.57)], [2.9, f.pes[n]]);
    peLonge.push([2.15, c(x + 0.02, piso + 0.02, z + 0.57)], [2.38, () => p.corpo(0.06, piso + 0.195, z + 0.57)], [2.65, f.pes[l]]);
    maoPerto.push([2.55, null], [2.95, f.maos[n]]);
  } else {
    maoLonge.push([1.12, f.maos[l]]);
    pePerto.push([1.95, f.pes[n]]);
    peLonge.push([1.75, f.pes[l]]);
    maoPerto.push([2.38, f.maos[n]]);
  }
  const seg = carona ? 0.35 : 0;
  return {
    dura,
    quadril,
    rumo: [[0, -1.25 * s], [0.45, -1.25 * s], [0.95, -0.55 * s], [1.3, -0.4 * s], [1.65, 0]],
    junto: [[0.95, 0], [1.65, 1]],
    tronco: [[0, 0], [0.25, 0.12], [0.6, 0.04], [0.9, 0.14], [1.15, 0.78], [1.46, 0.66], [1.72, 0.08], [2.1, 0.02], [2.35 + seg, carona ? 0.5 : f.tronco], ...(carona ? ([[2.95, f.tronco]] as Valores) : [])],
    lado: [[1.04, 0], [1.32, 0.42 * s], [1.5, 0.24 * s], [1.72, -0.16 * s], [1.85, -0.16 * s], [2.15, 0]],
    pes: troca(s, pePerto, peLonge),
    pontas: [[[1.6, 0], [2.1, f.pontas[0]]], [[1.6, 0], [2.1, f.pontas[1]]]],
    maos: troca(s, maoPerto, maoLonge),
    porta: [[0.26, 0], [0.86, 1], [1.72, 1], [2.12, 0]],
    sons: [[0.26, 'click', 'door'], [2.1, 'door', 'click']],
    de: p.piso(ax * s, az),
  };
}

/** Hora em que a porta já está aberta e a pessoa, do lado do banco (nas motos ela já chega assim). */
export const PORTA_ABERTA = { porta: 0.98, cabine: 1.05, moto: 0.02 } as const;
/** Quanto dura o puxão. */
export const PUXAO = 1.25;

/**
 * Tirar o motorista: o mesmo roteiro de entrar, com um puxão no meio. Com a porta aberta, a pessoa se estica,
 * agarra quem está no banco, puxa para fora e só depois entra.
 */
export function comPuxao(p: Palco, r: Roteiro, t0: number): Roteiro {
  const { x, y, z } = p.assento;
  const t1 = t0 + PUXAO;
  const no = (l: Trilha): Trilha => {
    const fixo = lugar(l, t0, () => r.quadril[0][1]!());
    const f: Onde = () => fixo.clone();
    return [...l.filter(([t]) => t < t0 - 0.01), [t0, f], [t1, f], ...l.filter(([t]) => t > t0 + 0.01).map(([t, o]) => [t + PUXAO, o] as [number, Onde | null])];
  };
  const mao = (l: Trilha, dy: number, dz: number): Trilha => [
    ...l.filter(([t]) => t < t0 - 0.25), [t0, null],
    [t0 + 0.32, () => p.corpo(x + 0.17, y + 0.36 + dy, z + 0.1 + dz)], [t0 + 0.55, () => p.corpo(x + 0.17, y + 0.36 + dy, z + 0.1 + dz)],
    [t0 + 0.95, () => p.corpo(x + 0.95, y + 0.12 + dy, z - 0.02 + dz)], [t1, null],
    ...l.filter(([t]) => t > t0 + 0.3).map(([t, o]) => [t + PUXAO, o] as [number, Onde | null]),
  ];
  const num = (l: Valores | undefined, meio: Valores): Valores | undefined => {
    if (!l) return undefined;
    const v = valor(l, t0);
    return [...l.filter(([t]) => t < t0 - 0.01), [t0, v], ...meio.map(([t, q]) => [t0 + t, v + q] as [number, number]), [t1, v], ...l.filter(([t]) => t > t0 + 0.01).map(([t, q]) => [t + PUXAO, q] as [number, number])];
  };
  // (o corpo vai para trás com o peso de quem é puxado)
  const quadril = no(r.quadril);
  const q0 = lugar(r.quadril, t0, () => r.quadril[0][1]!());
  const atras = p.corpo(1, 0, 0).sub(p.corpo(0, 0, 0)).setY(0).normalize();
  quadril.splice(quadril.findIndex(([t]) => t === t1), 0, [t0 + 0.4, () => q0.clone()], [t0 + 0.95, () => q0.clone().addScaledVector(atras, 0.22)]);
  return {
    ...r,
    dura: r.dura + PUXAO,
    quadril,
    rumo: num(r.rumo, [[0.3, -1.3 - valor(r.rumo, t0)], [0.95, -1.3 - valor(r.rumo, t0)]])!,
    junto: num(r.junto, [])!,
    tronco: num(r.tronco, [[0.32, 0.5], [0.55, 0.42], [0.95, -0.2]])!,
    lado: num(r.lado, []),
    pes: [no(r.pes[0]), no(r.pes[1])],
    pontas: r.pontas && [num(r.pontas[0], [])!, num(r.pontas[1], [])!],
    maos: [mao(r.maos[0], 0.05, 0.1), mao(r.maos[1], 0.0, -0.1)],
    porta: num(r.porta, []),
    apoiado: num(r.apoiado, []),
    sons: r.sons.map(([t, a, b]) => [t > t0 ? t + PUXAO : t, a, b]),
  };
}

/** Quem estava dirigindo é arrancado do banco pelo lado esquerdo e cai sentado na rua, de frente para o veículo. */
export function arrancado(p: Palco, meia: number, alto: number): Roteiro {
  const f = dirigindo(p);
  const { x, y, z } = p.assento;
  const longe = Math.max(meia + 1.3, x + 1.45);
  const chao = p.piso(longe, z - 0.12);
  const c = (x: number, y: number, z: number): Onde => () => p.corpo(x, y, z);
  const noChao = (dx: number, dy: number, dz: number): Onde => () => p.piso(longe + dx, z - 0.12 + dz).setY(chao.y + dy);
  const cai: Onde = () => chao.clone().setY(chao.y + SENTADO - 0.69);
  return {
    dura: 1.2,
    quadril: [[0, f.q], [0.12, c(x + 0.06, y + 0.04, z)], [0.4, c(Math.max(meia * 0.75, x + 0.35), y + 0.12, z - 0.02)], [0.7, c(meia + 0.6, y + 0.02 - alto * 0.3, z - 0.08)], [1.0, cai], [1.2, cai]],
    rumo: [[0, 0], [0.2, -0.2], [0.7, -1.2], [1.0, -1.5]],
    junto: [[0.2, 1], [0.75, 0]],
    tronco: [[0, f.tronco], [0.35, 0.35], [0.75, -0.1], [1.05, -0.28]],
    lado: [[0, 0], [0.35, -0.5], [0.8, 0]],
    pes: [
      [[0, f.pes[0]], [0.3, c(x + 0.1, y - 0.18, z + 0.5)], [0.62, c(meia + 0.1, y - 0.2, z + 0.35)], [1.0, noChao(-0.72, 0.1, 0.16)], [1.2, noChao(-0.74, 0.03, 0.16)]],
      [[0, f.pes[1]], [0.42, c(x, y - 0.12, z + 0.5)], [0.74, c(meia + 0.02, y - 0.15, z + 0.25)], [1.05, noChao(-0.7, 0.14, -0.14)], [1.2, noChao(-0.74, 0.03, -0.14)]],
    ],
    maos: [
      [[0, f.maos[0]], [0.25, f.maos[0]], [0.6, c(meia + 0.3, y + 0.35, z + 0.3)], [1.0, noChao(0.32, 0.06, 0.3)], [1.2, noChao(0.34, 0.04, 0.3)]],
      [[0, f.maos[1]], [0.4, f.maos[1]], [0.72, c(meia, y + 0.3, z + 0.05)], [1.05, noChao(0.3, 0.06, -0.3)], [1.2, noChao(0.34, 0.04, -0.3)]],
    ],
    sons: [],
    de: chao,
  };
}

/** Onde a pessoa para antes de subir no ônibus: na calçada, de frente para a porta (x sem o lado). */
export const lugarDoOnibus = (q: Portas): [number, number] => [-q.corredor![0][0], q.corredor![0][2]];

/** Subir na cabine alta pelos degraus: abre a porta, sobe virado para dentro e gira para sentar (−1 = pela porta do carona, que passa para o outro banco). */
export function sobeNaCabine(p: Palco, s: 1 | -1, q: Portas): Roteiro {
  const [ax, az] = lugarDaPorta(q);
  const f = dirigindo(p);
  const { porta, macaneta, quina, alca, soleira, piso, meia, painel } = q;
  const [d1, d2] = q.degraus!;
  const { x, y, z } = p.assento;
  const dentro = -1.42 * s;
  const a = emPe(p, ax * s, az, -1.25 * s);
  const zb = d1[2] - 0.12;
  const b = emPe(p, (d1[0] + 0.44) * s, zb, dentro, 0.02);
  const c = (x: number, y: number, z: number): Onde => () => p.corpo(x * s, y, z);
  const naPorta = ([x, y, z]: readonly number[]): Onde => () => p.corpo(x * s, y, z, s > 0 ? porta[0] : porta[1]);
  // virado para dentro, a mão e o pé de fora são os da frente do veículo
  const [n, l] = s > 0 ? [0, 1] : [1, 0];
  const carona = s < 0;
  const meioPasso = (i: number, alto: number): Onde => () => a.pes[i]().lerp(b.pes[i](), 0.5).add(new THREE.Vector3(0, alto, 0));
  const coluna = c(meia - 0.02, soleira + 0.62, q.tras + 0.03);
  const quadril: Trilha = [
    [0, a.q], [0.5, a.q], [1.0, b.q], [1.18, b.q],
    [1.5, c(d1[0] + 0.17, d1[1] + SENTADO - 0.04, zb)], [1.62, c(d1[0] + 0.14, d1[1] + SENTADO - 0.03, zb)],
    [1.95, c(d2[0] + 0.02, d2[1] + SENTADO - 0.06, zb - 0.02)], [2.1, c(d2[0] - 0.06, d2[1] + SENTADO - 0.03, (zb + z) / 2 + 0.04)],
    [2.42, c((x + d2[0]) / 2 - 0.04, Math.max(y + 0.12, piso + 0.52), z + 0.09)], [2.72, c(x, y, z)],
  ];
  const pePerto: Trilha = [[0, a.pes[n]], [0.52, a.pes[n]], [0.7, meioPasso(n, 0.07)], [0.86, b.pes[n]], [1.52, b.pes[n]], [1.68, c(d1[0] + 0.1, d1[1] + 0.12, zb + 0.12)], [1.86, c(d2[0], d2[1] + 0.015, zb + 0.11)], [2.42, c(d2[0], d2[1] + 0.015, zb + 0.11)], [2.6, c(meia - 0.02, piso + 0.2, z + 0.5)], [2.78, c(x + 0.13, piso + 0.025, z + 0.55)]];
  const peLonge: Trilha = [[0, a.pes[l]], [0.72, a.pes[l]], [0.88, meioPasso(l, 0.07)], [1.02, b.pes[l]], [1.12, b.pes[l]], [1.26, c(d1[0] + 0.14, d1[1] + 0.1, zb - 0.1)], [1.4, c(d1[0], d1[1] + 0.015, zb - 0.09)], [1.98, c(d1[0], d1[1] + 0.015, zb - 0.09)], [2.16, c(meia - 0.02, piso + 0.13, zb - 0.02)], [2.34, c(x + 0.1, piso + 0.025, z + 0.5)], [2.62, c(x + 0.02, piso + 0.025, z + 0.55)]];
  const maoPerto: Trilha = [[0, null], [0.24, naPorta(macaneta)], [0.62, naPorta(macaneta)], [0.98, naPorta(quina)], [1.5, naPorta(quina)], [1.85, naPorta(alca)], [3.02, naPorta(alca)]];
  const maoLonge: Trilha = [[0, null], [0.8, null], [1.12, coluna], [2.05, coluna]];
  if (carona) {
    maoLonge.push([2.5, c(0.02, ...painel)], [3.15, c(0.02, ...painel)], [3.6, f.maos[l]]);
    quadril.push([3.1, c(x, y, z)], [3.5, () => p.corpo(0, y + 0.08, z + 0.03)], [3.85, f.q]);
    pePerto.push([3.38, c(x + 0.13, piso + 0.025, z + 0.55)], [3.6, () => p.corpo(0, piso + 0.2, z + 0.55)], [3.9, f.pes[n]]);
    peLonge.push([3.12, c(x + 0.02, piso + 0.025, z + 0.55)], [3.36, () => p.corpo(0.06, piso + 0.2, z + 0.55)], [3.64, f.pes[l]]);
    maoPerto.push([3.5, null], [3.95, f.maos[n]]);
  } else {
    maoLonge.push([2.5, f.maos[l]]);
    pePerto.push([2.95, f.pes[n]]);
    peLonge.push([2.8, f.pes[l]]);
    maoPerto.push([3.32, f.maos[n]]);
  }
  return {
    dura: carona ? 4.05 : 3.35,
    quadril,
    rumo: [[0, -1.25 * s], [0.5, -1.25 * s], [0.95, dentro], [2.08, dentro], [2.42, -0.7 * s], [2.72, 0]],
    junto: [[1.1, 0], [2.0, 1]],
    tronco: [[0, 0], [0.25, 0.12], [0.62, 0.04], [1.15, 0.2], [1.5, 0.3], [1.95, 0.5], [2.35, 0.62], [2.7, 0.1], [3.05, 0.04], [3.3 + (carona ? 0.15 : 0), carona ? 0.45 : f.tronco], ...(carona ? ([[3.95, f.tronco]] as Valores) : [])],
    lado: [[2.5, 0], [2.78, -0.2 * s], [2.95, -0.2 * s], [3.2, 0]],
    pes: troca(s, pePerto, peLonge),
    pontas: [[[2.4, 0], [2.9, f.pontas[0]]], [[2.4, 0], [2.9, f.pontas[1]]]],
    maos: troca(s, maoPerto, maoLonge),
    porta: [[0.26, 0], [0.88, 1], [2.62, 1], [3.02, 0]],
    sons: [[0.26, 'click', 'door'], [3.0, 'door', 'click']],
    de: p.piso(ax * s, az),
  };
}

/** Entrar no ônibus: a porta dobra, a pessoa sobe os degraus, anda até o banco de quem dirige e senta. */
export function entraNoOnibus(p: Palco, q: Portas): Roteiro {
  const f = dirigindo(p);
  const [rua, ...anda] = q.corredor!;
  const dentro = 1.5;
  const a = emPe(p, rua[0], rua[2], dentro);
  const { x, y, z } = p.assento;
  const c = (x: number, y: number, z: number): Onde => () => p.corpo(x, y, z);
  // um passo por lugar do caminho: direito, esquerdo, direito...; no fim os dois pés juntos
  const T0 = 0.95;
  const PASSO = 0.33;
  const pes: Par<Trilha> = [[[0, a.pes[0]]], [[0, a.pes[1]]]];
  const quadril: Trilha = [[0, a.q], [T0 - 0.12, a.q]];
  const lugares: V3[] = [...anda, anda[anda.length - 1]];
  let antes: V3 = rua;
  for (const [k, w] of lugares.entries()) {
    const i = k % 2 ? 0 : 1;
    const t = T0 + k * PASSO;
    const onde: V3 = [w[0] + 0.06, w[1] + 0.015, w[2] + (i ? 0.09 : -0.09)];
    const ultimo = pes[i][pes[i].length - 1][1]!;
    // (o degrau pede o pé mais alto, e só depois para a frente)
    pes[i].push([t, ultimo], [t + PASSO * 0.5, () => ultimo().lerp(p.corpo(...onde), 0.5).add(new THREE.Vector3(0, w[1] > antes[1] ? 0.17 : 0.06, 0))], [t + PASSO * 0.95, c(...onde)]);
    const baixo = k ? antes : rua;
    quadril.push([t + PASSO * 0.9, c(antes[0] + (w[0] - antes[0]) * 0.6, Math.min(w[1], baixo[1] + 0.12) + SENTADO - 0.01, antes[2] + (w[2] - antes[2]) * 0.6)]);
    antes = w;
  }
  const t1 = T0 + lugares.length * PASSO;
  const fim = antes;
  quadril.push([t1 + 0.1, c(fim[0], fim[1] + SENTADO - 0.01, fim[2])], [t1 + 0.32, c(fim[0] + 0.05, fim[1] + SENTADO - 0.04, fim[2] - 0.02)], [t1 + 0.62, c((fim[0] + x) / 2, Math.max(y + 0.07, fim[1] + SENTADO - 0.12), z + 0.04)], [t1 + 0.9, f.q]);
  // vira para a frente e passa uma perna de cada vez para baixo do volante
  pes[0].push([t1 + 0.12, pes[0][pes[0].length - 1][1]], [t1 + 0.4, c((fim[0] + x) / 2 + 0.05, q.piso + 0.14, z + 0.42)], [t1 + 0.68, f.pes[0]]);
  pes[1].push([t1 + 0.5, pes[1][pes[1].length - 1][1]], [t1 + 0.74, c((fim[0] + x) / 2, q.piso + 0.12, z + 0.44)], [t1 + 0.98, f.pes[1]]);
  const [bx, by, bz] = q.alca;
  const barra = c(-bx, by, bz);
  const empurra = c(-q.meia - 0.03, 1.28, q.corredor![0][2] + 0.04);
  return {
    dura: t1 + 1.3,
    quadril,
    rumo: [[0, dentro], [t1 - 0.05, dentro], [t1 + 0.42, 0.25], [t1 + 0.7, 0]],
    junto: [[T0 + 0.2, 0], [T0 + 1.0, 1]],
    tronco: [[0, 0], [0.24, 0.1], [0.6, 0.02], [T0 + 0.35, 0.24], [T0 + 1.1, 0.12], [t1, 0.03], [t1 + 0.5, 0.3], [t1 + 0.85, 0.1], [t1 + 1.2, f.tronco]],
    pes,
    pontas: [[[t1 + 0.4, 0], [t1 + 0.7, f.pontas[0]]], [[t1 + 0.7, 0], [t1 + 1, f.pontas[1]]]],
    maos: [[[0, null], [t1 + 0.1, null], [t1 + 0.55, f.maos[0]]], [[0, null], [0.24, empurra], [0.4, empurra], [0.62, null], [T0 + 0.1, null], [T0 + 0.42, barra], [T0 + 0.86, barra], [T0 + 1.25, null], [t1 + 0.6, null], [t1 + 1.1, f.maos[1]]]],
    porta: [[0.3, 0], [0.86, 1], [t1 + 0.35, 1], [t1 + 0.95, 0]],
    sons: [[0.3, 'click', 'door'], [t1 + 0.93, 'door', 'click']],
    de: p.piso(rua[0], rua[2]),
  };
}

/** Lugar por onde se passa andando: onde pisar, para onde olhar e quanto o pé sobe para chegar lá. */
interface Pisada {
  onde: Onde;
  rumo: number;
  alto?: number;
}

/** Anda pisando em cada lugar, um pé de cada vez, e termina com os dois juntos. Devolve a hora em que acabou. */
function andaPor(lugares: Pisada[], t0: number, passo: number, pes: Par<Trilha>, quadril: Trilha, rumo: Valores): number {
  let antes = lugares[0];
  const lista = [...lugares.slice(1), lugares[lugares.length - 1]];
  for (const [k, w] of lista.entries()) {
    const i = k % 2 ? 0 : 1;
    const t = t0 + k * passo;
    const l = i ? -0.09 : 0.09;
    const [c, s] = [Math.cos(w.rumo), Math.sin(w.rumo)];
    const ultimo = pes[i][pes[i].length - 1][1]!;
    const aqui: Onde = () => w.onde().add(ladoDe(c * l, -s * l)).add(new THREE.Vector3(0, 0.015, 0));
    pes[i].push([t, ultimo], [t + passo * 0.5, () => ultimo().lerp(aqui(), 0.5).add(new THREE.Vector3(0, w.alto ?? 0.06, 0))], [t + passo * 0.95, aqui]);
    const de = antes;
    quadril.push([t + passo * 0.9, () => {
      const [a, b] = [de.onde(), w.onde()];
      const y = Math.min(b.y, a.y + 0.12);
      return a.lerp(b, k === lista.length - 1 ? 1 : 0.6).setY(y + SENTADO - 0.01);
    }]);
    rumo.push([t + passo * 0.8, w.rumo]);
    antes = w;
  }
  return t0 + lista.length * passo;
}
/** Vetor do veículo (x esquerda, z frente) no mundo; quem monta o roteiro diz para onde ele aponta. */
let eixos: THREE.Quaternion = new THREE.Quaternion();
const ladoDe = (x: number, z: number): THREE.Vector3 => new THREE.Vector3(x, 0, z).applyQuaternion(eixos);

/** Pisadas pelo corredor, de meio em meio metro, de um z a outro. */
function corredor(p: Palco, piso: number, de: number, ate: number, rumo: number): Pisada[] {
  const n = Math.max(1, Math.round(Math.abs(ate - de) / 0.52));
  return Array.from({ length: n }, (_, k) => ({ onde: () => p.corpo(0, piso, de + ((ate - de) * (k + 1)) / n), rumo }));
}

/** Subir no ônibus como passageiro: degraus, catraca, corredor e o banco. */
export function sobeDePassageiro(p: Palco, q: Portas): Roteiro {
  eixos = p.giro();
  const [rua, ...anda] = q.corredor!;
  const zm = rua[2];
  const { x, y, z } = p.assento;
  const c = (x: number, y: number, z: number): Onde => () => p.corpo(x, y, z);
  const dentro = Math.PI / 2;
  const a = emPe(p, rua[0], zm, dentro);
  const fora: Onde = () => a.q().setY(a.q().y - SENTADO);
  const pes: Par<Trilha> = [[[0, a.pes[0]]], [[0, a.pes[1]]]];
  const quadril: Trilha = [[0, a.q], [0.25, a.q]];
  const rumo: Valores = [[0, dentro], [0.9, dentro]];
  const lugares: Pisada[] = [
    { onde: fora, rumo: dentro },
    { onde: c(...anda[0]), rumo: dentro, alto: 0.17 },
    { onde: c(...anda[1]), rumo: dentro, alto: 0.17 },
    { onde: c(...anda[2]), rumo: dentro + 0.35, alto: 0.17 },
    { onde: c(-0.06, q.piso, zm - 0.42), rumo: 2.7 },
    ...corredor(p, q.piso, zm - 0.42, z + 0.08, Math.PI),
  ];
  const t1 = andaPor(lugares, 0.35, 0.34, pes, quadril, rumo);
  // vira para a frente e senta
  const f = dirigindo(p);
  const [bx, by, bz] = q.alca;
  quadril.push([t1 + 0.35, c(0.05 * Math.sign(x), q.piso + SENTADO - 0.03, z + 0.05)], [t1 + 0.75, c(x * 0.6, y + 0.12, z + 0.1)], [t1 + 1.05, f.q]);
  pes[0].push([t1 + 0.1, pes[0][pes[0].length - 1][1]], [t1 + 0.32, c(x * 0.5, q.piso + 0.08, z + 0.2)], [t1 + 0.55, f.pes[0]]);
  pes[1].push([t1 + 0.4, pes[1][pes[1].length - 1][1]], [t1 + 0.62, c(x * 0.4, q.piso + 0.08, z + 0.25)], [t1 + 0.85, f.pes[1]]);
  rumo.push([t1 + 0.1, Math.PI], [t1 + 0.65, 0]);
  return {
    dura: t1 + 1.3,
    quadril,
    rumo,
    junto: [[0.5, 0], [1.3, 1]],
    tronco: [[0, 0], [0.5, 0.18], [1.3, 0.1], [1.7, 0.02], [t1, 0.02], [t1 + 0.6, 0.35], [t1 + 1.1, f.tronco]],
    pes,
    maos: [[[0, null], [t1 + 0.7, null], [t1 + 1.15, f.maos[0]]], [[0, null], [0.3, null], [0.6, c(-bx, by, bz)], [1.05, c(-bx, by, bz)], [1.45, null], [t1 + 0.7, null], [t1 + 1.15, f.maos[1]]]],
    sons: [[2.1, 'click', null]],
    de: p.piso(rua[0], zm),
  };
}

/** Descer pela porta de trás: levanta, vai até o fundo e desce os degraus. */
export function desceDoOnibus(p: Palco, q: Portas, zPorta: number): Roteiro {
  eixos = p.giro();
  const { x, y, z } = p.assento;
  const [rua, d1, d2, topo] = q.corredor!;
  const c = (x: number, y: number, z: number): Onde => () => p.corpo(x, y, z);
  const f = dirigindo(p);
  const fundo = -Math.PI;
  const sai = -Math.PI / 2;
  const [tx, tz] = [rua[0] - 0.12, zPorta];
  const chao = p.piso(tx, tz);
  const pes: Par<Trilha> = [[[0, f.pes[0]], [0.3, f.pes[0]], [0.55, c(0.12, q.piso + 0.07, z + 0.12)], [0.75, c(0.1, q.piso + 0.015, z)]], [[0, f.pes[1]], [0.1, f.pes[1]], [0.35, c(-0.02, q.piso + 0.08, z + 0.2)], [0.55, c(-0.09, q.piso + 0.015, z + 0.05)]]];
  const quadril: Trilha = [[0, f.q], [0.2, f.q], [0.55, c(x * 0.45, y + 0.2, z + 0.12)], [0.9, c(0, q.piso + SENTADO - 0.02, z)]];
  const rumo: Valores = [[0, 0], [0.4, 0], [1, fundo]];
  const lugares: Pisada[] = [
    { onde: c(0, q.piso, z), rumo: fundo },
    ...corredor(p, q.piso, z, zPorta + 0.35, fundo),
    { onde: c(topo[0] + 0.1, q.piso, zPorta), rumo: sai - 0.5 },
    { onde: c(d2[0], d2[1], zPorta), rumo: sai, alto: 0.03 },
    { onde: c(d1[0], d1[1], zPorta), rumo: sai, alto: 0.03 },
    { onde: () => chao.clone(), rumo: sai, alto: 0.03 },
  ];
  const t1 = andaPor(lugares, 1.0, 0.33, pes, quadril, rumo);
  return {
    dura: t1 + 0.15,
    quadril,
    rumo,
    junto: [[t1 - 1.1, 1], [t1 - 0.35, 0]],
    tronco: [[0, f.tronco], [0.35, 0.4], [0.9, 0.05], [t1 - 1.2, 0.06], [t1, 0]],
    pes,
    maos: [[[0, f.maos[0]], [0.25, f.maos[0]], [0.7, null], [t1, null]], [[0, f.maos[1]], [0.25, f.maos[1]], [0.7, null], [t1, null]]],
    sons: [],
    de: chao,
  };
}

/**
 * Entrar num barco aberto, do cais ou da margem: passa uma perna de cada vez por cima da beirada (na altura
 * `borda`), anda por `dentro` (lugares do chão do barco; o último é na frente do banco) e senta.
 */
export function entraNoBarco(p: Palco, s: 1 | -1, [ax, az]: readonly [number, number], dentro: V3[], borda: number): Roteiro {
  const f = dirigindo(p);
  const vira = -1.45 * s;
  const a = emPe(p, ax * s, az, vira);
  const { x, y, z } = p.assento;
  const c = (x: number, y: number, z: number): Onde => () => p.corpo(x, y, z);
  const chao = dentro[0][1];
  const lugares = [...dentro, dentro[dentro.length - 1]];
  const T0 = 0.3;
  const PASSO = 0.42;
  const pes: Par<Trilha> = [[[0, a.pes[0]]], [[0, a.pes[1]]]];
  const quadril: Trilha = [[0, a.q], [T0, a.q]];
  // o pé de trás no barco é o primeiro a entrar
  const comeca = s > 0 ? 1 : 0;
  // na beirada o pé sobe bem mais do que num passo comum
  const alto = c((ax - 0.36) * s, Math.max(borda + 0.16, p.piso(ax * s, az).y - p.corpo(0, 0, 0).y + 0.12), az);
  let antes: V3 = dentro[0];
  let t = T0;
  const total = Math.max(3, lugares.length);
  for (let k = 0; k < total; k++) {
    const i = (k + comeca) % 2;
    const w = k < 2 ? dentro[0] : lugares[Math.min(k - 1, lugares.length - 1)];
    const cruza = k < 2;
    const dura = cruza ? 0.58 : PASSO;
    // os dois pés ficam lado a lado, um palmo separados
    const l = i ? -1 : 1;
    const onde: V3 = cruza ? [w[0] + 0.05 * l * s, w[1] + 0.012, w[2] + 0.12 * -l * s] : [w[0] + 0.1 * l, w[1] + 0.012, w[2]];
    const ultimo = pes[i][pes[i].length - 1][1]!;
    pes[i].push([t, ultimo], [t + dura * 0.5, cruza ? alto : () => ultimo().lerp(p.corpo(...onde), 0.5).add(new THREE.Vector3(0, 0.09, 0))], [t + dura * 0.95, c(...onde)]);
    if (k === 0) quadril.push([t + dura * 0.6, () => a.q().lerp(p.corpo(w[0], w[1] + SENTADO, w[2]), 0.42).add(new THREE.Vector3(0, 0.05, 0))]);
    else quadril.push([t + dura * 0.85, c((antes[0] + w[0]) / 2, w[1] + SENTADO - 0.02, (antes[2] + w[2]) / 2)]);
    antes = w;
    t += dura;
  }
  const t1 = t;
  quadril.push([t1 + 0.12, c(antes[0], chao + SENTADO - 0.02, antes[2])], [t1 + 0.45, c((antes[0] + x) / 2, Math.max(y + 0.12, chao + 0.55), (antes[2] + z) / 2)], [t1 + 0.75, f.q]);
  for (const i of [0, 1] as const) pes[i].push([t1 + 0.25 + i * 0.2, pes[i][pes[i].length - 1][1]], [t1 + 0.4 + i * 0.2, () => pes[i][3][1]!().lerp(f.pes[i](), 0.8).setY(f.pes[i]().y + 0.1)], [t1 + 0.58 + i * 0.2, f.pes[i]]);
  return {
    dura: t1 + 1.1,
    quadril,
    rumo: [[0, vira], [T0 + 0.75, vira], [T0 + 1.3, -0.7 * s], [t1 + 0.15, -0.1 * s], [t1 + 0.5, 0]],
    junto: [[T0 + 0.25, 0], [T0 + 1.1, 1]],
    tronco: [[0, 0], [T0, 0.08], [T0 + 0.45, 0.32], [T0 + 1.0, 0.24], [t1, 0.12], [t1 + 0.4, 0.42], [t1 + 0.8, f.tronco]],
    pes,
    pontas: [[[t1 + 0.3, 0], [t1 + 0.6, f.pontas[0]]], [[t1 + 0.5, 0], [t1 + 0.8, f.pontas[1]]]],
    maos: [[[0, null], [t1 + 0.35, null], [t1 + 0.95, f.maos[0]]], [[0, null], [t1 + 0.45, null], [t1 + 1.05, f.maos[1]]]],
    sons: [[T0 + 0.55, 'door', 'door']],
    de: p.piso(ax * s, az),
  };
}

/** Subir no jet ski: um pé no poço de perto (na altura `poco`), segura o guidão e passa a outra perna por cima do banco. */
export function montaNoJet(p: Palco, s: 1 | -1, [ax, az]: readonly [number, number], poco: number): Roteiro {
  const f = dirigindo(p);
  const a = emPe(p, ax * s, az, -1.1 * s);
  const c = (x: number, y: number, z: number): Onde => () => p.corpo(x * s, y, z);
  const [n, l] = s > 0 ? [0, 1] : [1, 0];
  const { y, z } = p.assento;
  const alto = Math.max(0.3, p.piso(ax * s, az).y - p.corpo(0, 0, 0).y) + 0.12;
  const dentro = c(0.335, poco + 0.015, z + 0.02);
  return {
    dura: 2.1,
    quadril: [[0, a.q], [0.3, a.q], [0.72, () => a.q().lerp(p.corpo(0.4 * s, poco + SENTADO, z), 0.5).add(new THREE.Vector3(0, 0.03, 0))], [1.02, c(0.36, poco + SENTADO - 0.02, z)], [1.35, c(0.27, y + 0.16, z + 0.03)], [1.6, c(0.08, y + 0.08, z)], [1.78, f.q]],
    rumo: [[0, -1.1 * s], [0.4, -1.0 * s], [1.0, -0.25 * s], [1.5, 0]],
    junto: [[0.55, 0], [1.2, 1]],
    tronco: [[0, 0], [0.3, 0.14], [0.8, 0.42], [1.35, 0.5], [1.9, f.tronco]],
    lado: [[1.0, 0], [1.35, -0.2 * s], [1.7, 0]],
    pes: troca<Trilha>(
      s,
      [[0, a.pes[n]], [0.26, a.pes[n]], [0.48, c(ax - 0.36, alto, (az + z) / 2)], [0.7, dentro], [1.72, dentro], [1.86, c(0.33, poco + 0.08, z + 0.2)], [2.0, f.pes[n]]],
      [[0, a.pes[l]], [0.76, a.pes[l]], [1.0, c(0.44, y - 0.05, z - 0.22)], [1.22, c(0.16, y + 0.22, z - 0.34)], [1.42, c(-0.24, y + 0.1, z - 0.2)], [1.62, c(-0.34, poco + 0.2, z + 0.06)], [1.8, f.pes[l]]],
    ),
    pontas: troca<Valores>(s, [[1.7, 0], [2.0, f.pontas[n]]], [[0.8, 0], [1.1, 0.7], [1.45, 0.5], [1.8, f.pontas[l]]]),
    maos: troca<Trilha>(s, [[0, null], [0.5, null], [0.95, f.maos[n]]], [[0, null], [0.45, null], [0.85, f.maos[l]]]),
    sons: [[0.7, 'door', 'door'], [1.95, 'click', 'click']],
    de: p.piso(ax * s, az),
  };
}

/** Subir na cinquentinha ou na Popinha: segura o guidão e passa a perna por dentro, na altura `alto`, entre a frente e o banco. */
export function montaNaMoto(p: Palco, s: 1 | -1, alto: number): Roteiro {
  const [ax, az] = LUGAR.moto;
  const f = dirigindo(p);
  const a = emPe(p, ax * s, az, -0.35 * s);
  const b = emPe(p, 0.42 * s, -0.12, -0.12 * s);
  const c = (x: number, y: number, z: number): Onde => () => p.corpo(x * s, y, z);
  const [n, l] = s > 0 ? [0, 1] : [1, 0];
  const { y, z } = p.assento;
  return {
    dura: 1.6,
    quadril: [[0, a.q], [0.34, b.q], [0.5, b.q], [0.85, c(0.3, y + 0.075, z + 0.08)], [1.12, c(0.05, y + 0.02, z)], [1.25, f.q]],
    rumo: [[0, -0.35 * s], [0.4, -0.12 * s], [1, 0]],
    junto: [[0.5, 0], [1.2, 1]],
    tronco: [[0, 0], [0.4, 0.26], [0.85, 0.2], [1.45, f.tronco]],
    lado: [[0.4, 0], [0.75, -0.14 * s], [1.15, 0]],
    pes: troca<Trilha>(
      s,
      [[0, a.pes[n]], [0.05, a.pes[n]], [0.18, () => a.pes[n]().lerp(b.pes[n](), 0.5).add(new THREE.Vector3(0, 0.05, 0))], [0.32, b.pes[n]], [1.2, b.pes[n]], [1.36, c(0.27, 0.36, 0.0)], [1.5, f.pes[n]]],
      [[0, a.pes[l]], [0.2, a.pes[l]], [0.42, b.pes[l]], [0.5, b.pes[l]], [0.66, c(0.26, 0.42, 0.06)], [0.82, c(0.06, alto, 0.09)], [0.98, c(-0.14, alto - 0.08, 0.09)], [1.16, f.pes[l]]],
    ),
    pontas: troca<Valores>(s, [[0, 0], [1.2, 0], [1.3, 0.35], [1.5, f.pontas[n]]], [[0.5, 0], [0.66, 0.4], [0.98, 0.3], [1.16, f.pontas[l]]]),
    maos: troca<Trilha>(s, [[0, null], [0.08, null], [0.36, f.maos[n]]], [[0, null], [0.14, null], [0.48, f.maos[l]]]),
    apoiado: [[1.02, 1], [1.4, 0]],
    sons: [[1.38, 'click', 'click']],
    de: p.piso(ax * s, az),
  };
}

/** Subir numa moto de tanque: segura o guidão, fica num pé só e passa a outra perna por cima do banco (`perna`: os três lugares do pé). */
export function montaPorCima(p: Palco, s: 1 | -1, perna: [V3, V3, V3]): Roteiro {
  const [ax, az] = LUGAR.moto;
  const f = dirigindo(p);
  const a = emPe(p, ax * s, az, -0.3 * s);
  const b = emPe(p, 0.42 * s, -0.16, -0.06 * s);
  const c = (x: number, y: number, z: number): Onde => () => p.corpo(x * s, y, z);
  const [n, l] = s > 0 ? [0, 1] : [1, 0];
  const { y, z } = p.assento;
  const chao = b.pes[n];
  return {
    dura: 1.75,
    quadril: [[0, a.q], [0.34, b.q], [0.5, b.q], [0.88, c(0.25, y + 0.09, z + 0.09)], [1.16, c(0.05, y + 0.035, z + 0.01)], [1.32, f.q]],
    rumo: [[0, -0.3 * s], [0.4, -0.06 * s], [0.78, 0.14 * s], [1.18, 0]],
    junto: [[0.5, 0], [1.24, 1]],
    tronco: [[0, 0], [0.4, 0.3], [0.85, 0.46], [1.45, f.tronco]],
    lado: [[0.4, 0], [0.82, -0.22 * s], [1.18, 0]],
    pes: troca<Trilha>(
      s,
      [[0, a.pes[n]], [0.05, a.pes[n]], [0.18, () => a.pes[n]().lerp(chao(), 0.5).add(new THREE.Vector3(0, 0.05, 0))], [0.32, chao], [1.24, chao], [1.44, c(0.28, 0.34, f.z - 0.02)], [1.62, f.pes[n]]],
      [[0, a.pes[l]], [0.2, a.pes[l]], [0.42, b.pes[l]], [0.5, b.pes[l]], [0.7, c(...perna[0])], [0.88, c(...perna[1])], [1.06, c(...perna[2])], [1.2, c(-0.27, 0.5, f.z)], [1.36, f.pes[l]]],
    ),
    pontas: troca<Valores>(s, [[0.4, 0], [0.9, 0.35], [1.24, 0.3], [1.62, f.pontas[n]]], [[0.5, 0], [0.7, 0.8], [1.06, 0.6], [1.36, f.pontas[l]]]),
    maos: troca<Trilha>(s, [[0, null], [0.08, null], [0.36, f.maos[n]]], [[0, null], [0.14, null], [0.5, f.maos[l]]]),
    apoiado: [[1.08, 1], [1.48, 0]],
    sons: [[1.46, 'click', 'click']],
    de: p.piso(ax * s, az),
  };
}

/** Montar na bicicleta: segura o guidão e passa a perna por trás do selim. */
export function montaNaBicicleta(p: Palco, s: 1 | -1): Roteiro {
  const [ax, az] = LUGAR.bike;
  const f = dirigindo(p);
  const a = emPe(p, ax * s, az, -0.3 * s);
  const b = emPe(p, 0.38 * s, -0.12, -0.05 * s);
  const c = (x: number, y: number, z: number): Onde => () => p.corpo(x * s, y, z);
  const [n, l] = s > 0 ? [0, 1] : [1, 0];
  const { y, z } = p.assento;
  const chao = b.pes[n];
  return {
    dura: 1.7,
    quadril: [[0, a.q], [0.34, b.q], [0.5, b.q], [0.85, c(0.24, y - 0.05, z + 0.08)], [1.12, c(0.05, y + 0.02, z + 0.02)], [1.28, f.q]],
    rumo: [[0, -0.3 * s], [0.4, -0.05 * s], [0.75, 0.16 * s], [1.15, 0]],
    junto: [[0.5, 0], [1.2, 1]],
    tronco: [[0, 0], [0.4, 0.3], [0.8, 0.5], [1.4, f.tronco]],
    lado: [[0.4, 0], [0.8, -0.2 * s], [1.15, 0]],
    pes: troca<Trilha>(
      s,
      [[0, a.pes[n]], [0.05, a.pes[n]], [0.18, () => a.pes[n]().lerp(chao(), 0.5).add(new THREE.Vector3(0, 0.05, 0))], [0.32, chao], [1.18, () => chao().add(new THREE.Vector3(0, 0.03, 0))], [1.38, c(0.2, 0.3, 0.02)], [1.56, f.pes[n]]],
      [[0, a.pes[l]], [0.2, a.pes[l]], [0.42, b.pes[l]], [0.5, b.pes[l]], [0.68, c(0.36, 0.62, -0.62)], [0.86, c(0.12, 1.06, -0.64)], [1.02, c(-0.2, 0.9, -0.44)], [1.18, c(-0.24, 0.66, -0.1)], [1.34, f.pes[l]]],
    ),
    pontas: troca<Valores>(s, [[0.4, 0], [0.9, 0.55], [1.18, 0.75], [1.56, f.pontas[n]]], [[0.5, 0], [0.68, 0.9], [1.02, 0.8], [1.34, f.pontas[l]]]),
    maos: troca<Trilha>(s, [[0, null], [0.08, null], [0.36, f.maos[n]]], [[0, null], [0.14, null], [0.48, f.maos[l]]]),
    apoiado: [[0.95, 1], [1.4, 0]],
    sons: [[1.38, 'click', 'click']],
    de: p.piso(ax * s, az),
  };
}

/** Um passo de cada pé, de `a` para `b`, entre as horas `t0` e `t1`; `antes` é o pé que sai primeiro. */
function passo(a: Par<Onde>, b: Par<Onde>, t0: number, t1: number, antes: 0 | 1): Par<Trilha> {
  const m = (t0 + t1) / 2;
  return [0, 1].map((i): Trilha => {
    const [de, ate] = i === antes ? [t0, m] : [m, t1];
    return [[de, a[i]], [(de + ate) / 2, () => a[i]().lerp(b[i](), 0.5).add(new THREE.Vector3(0, 0.06, 0))], [ate, b[i]]];
  }) as Par<Trilha>;
}
const emenda = (a: Par<Trilha>, b: Par<Trilha>): Par<Trilha> => [[...a[0], ...b[0]], [...a[1], ...b[1]]];

/** Abrir uma tampa do carro, de pé em `z`: abaixa, puxa pela ponta e acompanha com as duas mãos. */
export function abreTampa(p: Palco, q: Abre, z: number = q.lugar[1]): Roteiro {
  const s = Math.sign(z);
  const rumo = s > 0 ? Math.PI : 0;
  const { peca, folha = peca, ponta, chega, solta = 1.02 } = q;
  const a = emPe(p, 0, z, rumo);
  const perto = emPe(p, 0, q.lugar[1] - s * chega, rumo, q.abaixa);
  const alto = emPe(p, 0, z - s * 0.02, rumo);
  // o corpo está virado para o carro: a mão esquerda fica do lado dele (e cada uma puxa a sua folha)
  const mao = (l: number): Onde => () => p.corpo(ponta[0] * l * -s, ponta[1], ponta[2], l * -s > 0 ? peca : folha);
  const m = (l: number): Trilha => [[0, null], [0.34, mao(l)], [solta, mao(l)], [Math.min(1.3, solta + 0.3), null]];
  // (tampa que abre para trás: um passo para chegar, outro para sair do caminho dela)
  const anda = chega > 0.16;
  return {
    dura: 1.3,
    quadril: [[0, a.q], [0.36, perto.q], ...(anda ? ([[0.45, perto.q]] as Trilha) : []), [0.85, alto.q], [1.3, a.q]],
    rumo: [[0, rumo]],
    junto: [[0, 0]],
    tronco: [[0, 0], [0.36, THREE.MathUtils.clamp(0.85 - 1.733 * (ponta[1] - 0.46), 0.2, 0.95)], [0.8, 0.12], [1.05, 0.04], [1.3, 0]],
    pes: anda ? emenda(passo(a.pes, perto.pes, 0.02, 0.34, 0), passo(perto.pes, a.pes, 0.46, 0.84, 1)) : [[[0, a.pes[0]]], [[0, a.pes[1]]]],
    maos: [m(1), m(-1)],
    tampa: [[0.38, 0], [0.98, 1]],
    sons: [[0.38, 'click', 'door']],
    de: p.piso(0, z),
  };
}

/** Abrir uma porta de trás pelo lado de fora: puxa pela maçaneta (ou empurra a de correr, andando junto). */
export function abreDeLado(p: Palco, q: Abre, x: number = q.lugar[0]): Roteiro {
  const s = Math.sign(x);
  const z = q.lugar[1];
  const { peca, ponta, corre = 0 } = q;
  const rumo = (q.folha ? -1.55 : corre ? -1.45 : -1.2) * s;
  const a = emPe(p, x, z, rumo);
  const pega: Onde = () => p.corpo(...ponta, peca);
  if (q.folha) {
    // porta de ônibus: empurra as duas folhas, que dobram para dentro
    const na = (l: number, folha: number): Onde => () => p.corpo(ponta[0], ponta[1], ponta[2] - 0.12 * l * -s, folha);
    const m = (l: number, folha: number): Trilha => [[0, null], [0.3, na(l, folha)], [0.46, na(l, folha)], [0.85, null]];
    return {
      dura: 1.2,
      quadril: [[0, a.q], [0.36, a.q]],
      rumo: [[0, rumo]],
      junto: [[0, 0]],
      tronco: [[0, 0], [0.32, 0.16], [0.7, 0.03], [1.2, 0]],
      pes: [[[0, a.pes[0]]], [[0, a.pes[1]]]],
      maos: s < 0 ? [m(1, q.folha), m(-1, peca)] : [m(1, peca), m(-1, q.folha)],
      tampa: [[0.32, 0], [1.0, 1]],
      sons: [[0.32, 'click', 'door']],
      de: p.piso(x, z),
    };
  }
  if (!corre) {
    return {
      dura: 1.2,
      quadril: [[0, a.q]],
      rumo: [[0, rumo]],
      junto: [[0, 0]],
      tronco: [[0, 0], [0.3, 0.14], [0.8, 0.08], [1.2, 0]],
      pes: [[[0, a.pes[0]]], [[0, a.pes[1]]]],
      maos: troca<Trilha>(s, [[0, null], [0.3, pega], [0.72, pega], [1.1, null]], [[0, null]]),
      tampa: [[0.32, 0], [1.0, 1]],
      sons: [[0.32, 'click', 'door']],
      de: p.piso(x, z),
    };
  }
  // a de correr: a pessoa acompanha a porta para trás e volta
  const b = emPe(p, x, z - corre * 0.62, rumo);
  return {
    dura: 2,
    quadril: [[0, a.q], [0.4, a.q], [1.15, b.q], [1.3, b.q], [1.95, a.q]],
    rumo: [[0, rumo]],
    junto: [[0, 0]],
    tronco: [[0, 0], [0.32, 0.16], [1.1, 0.16], [1.5, 0]],
    pes: emenda(passo(a.pes, b.pes, 0.42, 1.14, s > 0 ? 1 : 0), passo(b.pes, a.pes, 1.32, 1.94, s > 0 ? 0 : 1)),
    maos: troca<Trilha>(s, [[0, null], [0.32, pega], [1.16, pega], [1.45, null]], [[0, null]]),
    tampa: [[0.36, 0], [1.14, 1]],
    sons: [[0.36, 'click', 'door'], [1.13, 'door', null]],
    de: p.piso(x, z),
  };
}
