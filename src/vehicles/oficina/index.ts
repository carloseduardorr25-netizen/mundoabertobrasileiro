import * as THREE from 'three';
import type { Apoio } from '../../player/CharacterModel';
import { CAMADA_SOMBRA } from '../../world/city/sombras';
import { amassaveis, quebradas, trinca, type Batida } from './amassado';
import { AMBULANCIA } from './ambulancia';
import { MAGRELA18, MAGRELA_MOTOR } from './bicicletas';
import { BARQUINHO } from './barquinho';
import { BOMBEIROS } from './bombeiros';
import { CARRETA } from './carreta';
import { CIRCULAR } from './circular';
import { CINQUENTINHA } from './cinquentinha';
import { ESCOLAR } from './escolar';
import { type Estado, FECHADO, type Ficha, type Luz } from './ficha';
import type { Nivel } from './forja';
import { FUSCA } from './fusca';
import { GOLACO } from './golaco';
import { HELICOPTERO } from './helicoptero';
import { HT100 } from './ht100';
import { HT1600 } from './ht1600';
import { JETSKI } from './jetski';
import { KOMBOSA } from './kombosa';
import { LANCHA } from './lancha';
import { MAGRELA } from './magrela';
import { MOTO_AGUA, MOTO_GAS, POPINHA, TITANIA125, TITANIA150, TROVAO } from './motos';
import { OPALINO } from './opalino';
import { PEDALINHO } from './pedalinho';
import { PECAS, Pintura } from './pintura';
import { SANTINO } from './santino';
import { TANQUES, poeTampa } from './tanque';
import { UNICO } from './unico';
import { VIATURA } from './viatura';

/**
 * Veículos desenhados do zero, em código. Cada um tem quatro versões da mesma peça, da mais
 * caprichada à mais simples; a lataria inteira é um desenho só e os vidros são outro.
 */
export const FICHAS = {
  fusca: FUSCA,
  cinquentinha: CINQUENTINHA,
  bicicleta: MAGRELA,
  magrela18: MAGRELA18,
  magrelaMotor: MAGRELA_MOTOR,
  popinha: POPINHA,
  titania125: TITANIA125,
  titania150: TITANIA150,
  trovao: TROVAO,
  motoGas: MOTO_GAS,
  motoAgua: MOTO_AGUA,
  unico: UNICO,
  kombosa: KOMBOSA,
  opalino: OPALINO,
  golaco: GOLACO,
  santino: SANTINO,
  viatura: VIATURA,
  ambulancia: AMBULANCIA,
  bombeiros: BOMBEIROS,
  ht100: HT100,
  ht1600: HT1600,
  escolar: ESCOLAR,
  circular: CIRCULAR,
  carreta: CARRETA,
  pedalinho: PEDALINHO,
  barquinho: BARQUINHO,
  lancha: LANCHA,
  jetski: JETSKI,
  helicoptero: HELICOPTERO,
} satisfies Record<string, Ficha>;
export type NomeFeito = keyof typeof FICHAS;

export interface Malha {
  chapa: THREE.BufferGeometry;
  vidro: THREE.BufferGeometry | null;
  aberto: THREE.BufferGeometry | null;
}
const malhas = new Map<string, Malha>();

/** Só para a sombra no celular: junta os pontos vizinhos (a menos de `passo` m) e joga fora o que some. */
const sombras = new Map<string, THREE.BufferGeometry>();
function vulto(nome: NomeFeito, passo: number): THREE.BufferGeometry {
  let g = sombras.get(nome);
  if (g) return g;
  const de = malha(nome, 3).chapa;
  const [p, a, i] = [de.attributes.position.array, de.attributes.acab.array, de.index!.array];
  const novo = new Map<string, number>();
  const [pos, acab, idx]: number[][] = [[], [], []];
  const troca = Array.from({ length: p.length / 3 }, (_, v) => {
    const ch = [0, 1, 2].map((e) => Math.round(p[v * 3 + e] / passo)).join() + '/' + a[v * 4 + 3];
    let k = novo.get(ch);
    if (k === undefined) {
      novo.set(ch, (k = pos.length / 3));
      pos.push(p[v * 3], p[v * 3 + 1], p[v * 3 + 2]);
      acab.push(a[v * 4], a[v * 4 + 1], a[v * 4 + 2], a[v * 4 + 3]);
    }
    return k;
  });
  const vistos = new Set<string>();
  for (let t = 0; t < i.length; t += 3) {
    const q = [troca[i[t]], troca[i[t + 1]], troca[i[t + 2]]];
    const ch = [...q].sort((x, y) => x - y).join();
    if (q[0] === q[1] || q[1] === q[2] || q[0] === q[2] || vistos.has(ch)) continue;
    vistos.add(ch);
    idx.push(...q);
  }
  g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('acab', new THREE.BufferAttribute(new Uint8Array(acab), 4, true));
  g.setIndex(idx);
  g.computeBoundingSphere();
  folga(nome, g);
  sombras.set(nome, g);
  return g;
}

/** Quem puxa reboque precisa de mais folga para a câmera não sumir com ele dobrado. */
function folga(nome: NomeFeito, g: THREE.BufferGeometry): void {
  const { reboque } = FICHAS[nome] as Ficha;
  if (reboque) g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.8, reboque.pino), reboque.pino - reboque.caixa.z[0] + 1);
}

export function malha(nome: NomeFeito, nivel: Nivel): Malha {
  const ch = `${nome}/${nivel}`;
  let m = malhas.get(ch);
  if (!m) {
    const { chapa, vidro, aberto } = (FICHAS[nome] as Ficha).faz(nivel);
    if (nivel < 3 && TANQUES[nome]) poeTampa(chapa, TANQUES[nome]);
    m = { chapa: chapa.pronta(), vidro: vidro?.pronta() ?? null, aberto: aberto?.pronta() ?? null };
    for (const g of [m.chapa, m.vidro, m.aberto]) if (g) folga(nome, g);
    malhas.set(ch, m);
  }
  return m;
}

const quais = new Map<NomeFeito, number>();
/** As peças de um veículo que podem amassar (um bit para cada). */
export function amassaveisDe(nome: NomeFeito): number {
  let m = quais.get(nome);
  if (m === undefined) quais.set(nome, (m = amassaveis(FICHAS[nome], PECAS)));
  return m;
}

let leve = false;
/** Fabrica todas as peças antes de o jogo começar, sem travar a tela de carregar. */
export async function fabrica(celular: boolean, anda?: (f: number) => void): Promise<void> {
  leve = celular;
  const fila = (Object.keys(FICHAS) as NomeFeito[]).flatMap((n) => (celular ? [1, 2, 3] : [0, 1, 2, 3]).map((k) => [n, k as Nivel] as const));
  for (const [i, [nome, nivel]] of fila.entries()) {
    malha(nome, nivel);
    anda?.((i + 1) / fila.length);
    await new Promise((r) => setTimeout(r));
  }
}

/** Até que distância da câmera (m) vale cada versão; depois da última, a mais simples. */
const ALCANCE: Record<'celular' | 'computador', [Nivel, number][]> = {
  celular: [[1, 9], [2, 26]],
  computador: [[0, 14], [1, 30], [2, 60]],
};

/** Com muitos juntos, só os mais perto ganham o desenho caprichado: quantos podem ter cada versão (ou melhor). */
const VAGAS: Record<'celular' | 'computador', [number, Nivel][]> = {
  celular: [[2, 1], [4, 2]],
  computador: [[4, 0], [9, 1], [16, 2]],
};

/** Tampa que ninguém vê na boca do barco: a água, desenhada depois, não passa por ela. */
const TAMPA = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, side: THREE.DoubleSide });
function tampaDaBoca(boca: NonNullable<Ficha['boca']>): THREE.Mesh {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(boca.flat(2), 3));
  g.setIndex(boca.slice(1).flatMap((_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3]));
  const m = new THREE.Mesh(g, TAMPA);
  m.name = 'boca do barco';
  // (depois das coisas transparentes de dentro e antes da água)
  m.renderOrder = 1;
  return m;
}

const todos: Feito[] = [];
const L = new THREE.Vector3();
const F = new THREE.Vector3();
const D = new THREE.Vector3();

/** O desenho de um veículo feito em código. */
export class Feito {
  readonly ficha: Ficha;
  readonly pecas: THREE.Matrix4[];
  readonly pintura: Pintura;
  /** De onde até onde ele vai (z). */
  readonly pontas: [number, number];
  /** Brilho do letreiro (y) e das duas turmas da sirene (z, w). */
  readonly acesos: THREE.Vector4;
  private chapa: THREE.Mesh;
  private vidro: THREE.Mesh;
  /** Interior das portas e tampas: só aparece com alguma aberta. */
  private aberto: THREE.Mesh | null = null;
  private boca: THREE.Mesh | null = null;
  private nivel: Nivel = 3;
  /** Nos compridos: até onde vai o meio dele (z), para a distância contar da ponta mais perto. */
  private meio: [number, number] = [0, 0];

  constructor(
    readonly pai: THREE.Object3D,
    readonly nome: NomeFeito,
    cor: string,
  ) {
    this.ficha = FICHAS[nome];
    this.luzes = this.ficha;
    const pintura = (this.pintura = new Pintura(cor));
    pintura.batidas.uAmassa.value = amassaveisDe(nome);
    this.pecas = pintura.pecas.value;
    this.acesos = pintura.acesos.value;
    const longe = malha(nome, 3);
    this.chapa = new THREE.Mesh(longe.chapa, pintura.chapa);
    this.chapa.name = nome;
    this.chapa.receiveShadow = true;
    this.vidro = new THREE.Mesh(longe.chapa, pintura.vidro);
    this.vidro.name = `vidros: ${nome}`;
    this.vidro.receiveShadow = true;
    this.vidro.visible = false;
    // só a câmera da sombra vê esta
    const sombra = new THREE.Mesh(leve ? vulto(nome, (this.ficha as Ficha).portas ? 0.12 : 0.045) : longe.chapa, new THREE.MeshBasicMaterial());
    sombra.castShadow = true;
    sombra.customDepthMaterial = pintura.sombra;
    sombra.layers.set(CAMADA_SOMBRA);
    sombra.userData.camada = CAMADA_SOMBRA;
    pai.add(this.chapa, this.vidro, sombra);
    if (longe.aberto) {
      this.aberto = new THREE.Mesh(longe.aberto, pintura.chapa);
      this.aberto.name = `por dentro: ${nome}`;
      this.aberto.receiveShadow = true;
      pai.add(this.aberto);
    }
    const { boca } = this.ficha;
    if (boca) {
      this.boca = tampaDaBoca(boca);
      this.boca.visible = false;
      pai.add(this.boca);
    }
    longe.chapa.computeBoundingBox();
    const { min, max } = longe.chapa.boundingBox!;
    this.pontas = [min.z, max.z];
    if (max.z - min.z > 5.5) this.meio = [min.z + 2.2, max.z - 2.2];
    this.mexe(FECHADO);
    todos.push(this);
  }

  /** Joga fora (o freguês foi embora). As malhas são de todos e ficam. */
  descarta(): void {
    todos.splice(todos.indexOf(this), 1);
    for (const m of [this.pintura.chapa, this.pintura.vidro, this.pintura.sombra]) m.dispose();
  }

  /** Distância da câmera até o veículo (até a parte mais perto dele, nos compridos). */
  distancia(camera: THREE.Vector3): number {
    const m = this.pai.matrixWorld;
    L.setFromMatrixPosition(m);
    F.setFromMatrixColumn(m, 2);
    return L.addScaledVector(F, THREE.MathUtils.clamp(D.copy(camera).sub(L).dot(F), ...this.meio)).distanceTo(camera);
  }

  mexe(e: Estado): void {
    this.ficha.mexe(this.pecas, e);
    if (this.aberto) this.aberto.visible = e.portaE + e.portaD + e.capo + e.tampa + e.atrasE + e.atrasD > 0;
  }

  private vistas: Batida[] | null = null;
  /** Faróis e lanternas inteiros (os que a batida quebrou não acendem). */
  luzes: { farois: Luz[]; lanternas: Luz[] };

  /** Mostra as batidas (com `k`, só essa parte da fundura: o mecânico está desamassando). */
  amassa(l: Batida[], k = 1): void {
    const u = this.pintura.batidas;
    if (this.vistas !== l) {
      this.vistas = l;
      const { farois, lanternas } = this.ficha;
      const ruins = quebradas([...farois, ...lanternas], l);
      this.luzes = { farois: farois.filter((q) => !ruins.includes(q)), lanternas: lanternas.filter((q) => !ruins.includes(q)) };
      u.uQuebra.value.forEach((v, i) => (ruins[i] ? v.set(...ruins[i].p, Math.max(...ruins[i].r) * 1.12) : v.set(0, 0, 0, 0)));
      const vidro = l.length ? malha(this.nome, 1).vidro : null;
      const t = l.map((b) => trinca(vidro, b)).filter((q) => q !== null);
      u.uTrinca.value.forEach((v, i) => (t[i] ? v.set(...t[i]) : v.set(0, 0, 0, 0)));
      l.forEach((b, i) => u.uBatB.value[i].set(b.ax, b.az, b.r, 0));
    }
    u.uBatA.value.forEach((v, i) => (l[i] ? v.set(l[i].x, l[i].y, l[i].z, l[i].d * k) : v.set(0, 0, 0, 0)));
  }

  apoio(assento: THREE.Vector3): Apoio {
    return this.ficha.apoio(this.pecas, assento);
  }

  /** Escolhe a versão pela distância da câmera (com folga, para não ficar trocando); `ordem` é a colocação dele, do mais perto (0) ao mais longe. */
  nivela(d: number, celular: boolean, ordem = 0): void {
    let n: Nivel = 3;
    for (const [k, ate] of ALCANCE[celular ? 'celular' : 'computador']) {
      if (d < (this.nivel <= k ? ate * 1.12 : ate)) {
        n = k;
        break;
      }
    }
    n = Math.max(n, VAGAS[celular ? 'celular' : 'computador'].find(([q]) => ordem < q)?.[1] ?? 3) as Nivel;
    if (n === this.nivel) return;
    this.nivel = n;
    const m = malha(this.nome, n);
    this.chapa.geometry = m.chapa;
    this.vidro.visible = !!m.vidro;
    if (this.boca) this.boca.visible = n < 3;
    if (m.vidro) this.vidro.geometry = m.vidro;
    if (this.aberto && m.aberto) this.aberto.geometry = m.aberto;
  }
}

export function nivelaFeitos(camera: THREE.Vector3, celular: boolean): void {
  const fila = todos.map((f) => ({ f, d: f.distancia(camera) })).sort((a, b) => a.d - b.d);
  for (const [i, { f, d }] of fila.entries()) f.nivela(d, celular, i);
}
