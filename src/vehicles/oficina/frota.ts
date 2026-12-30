import * as THREE from 'three';
import { CAMADA_SOMBRA } from '../../world/city/sombras';
import type { Batida } from './amassado';
import { amassaveisDe, FICHAS, malha, type NomeFeito } from './index';
import type { Estado, Ficha } from './ficha';
import type { Nivel } from './forja';
import { COLUNAS, PECAS, pinturaDaFrota } from './pintura';

/**
 * A frota do trânsito: dezenas de veículos (e quem vai neles) em três desenhos só, um para as latarias,
 * um para os vidros e um para as sombras. Cada veículo ocupa uma vaga: uma linha da tabela guarda onde
 * estão as peças dele, a tinta e as luzes próprias; a versão do desenho troca conforme a distância.
 */

/** Uma malha a mais além das quatro da oficina: bem simples, para quem está longe. */
type Versao = Nivel | 4;
export type Boneco = 'motorista' | 'turma' | `lotacao:${number}` | `piloto:${NomeFeito}` | `piloto-longe:${NomeFeito}`;

/** Junta os pontos vizinhos (a menos de `passo` m) que olham para o mesmo lado e joga fora o que some. */
function simplifica(g: THREE.BufferGeometry, passo: number): THREE.BufferGeometry {
  const at = (n: string) => g.attributes[n] as THREE.BufferAttribute;
  const [p, n, a, i] = [at('position').array, at('normal').array, at('acab').array, g.index!.array];
  const novo = new Map<string, number>();
  const fica: number[] = [];
  const troca = Array.from({ length: p.length / 3 }, (_, v) => {
    const lado = [0, 1, 2].map((e) => (n[v * 4 + e] > 20000 ? 1 : n[v * 4 + e] < -20000 ? -1 : 0)).join('');
    const ch = `${[0, 1, 2].map((e) => Math.round(p[v * 3 + e] / passo)).join()}/${lado}/${a[v * 4 + 3]}`;
    let k = novo.get(ch);
    if (k === undefined) {
      novo.set(ch, (k = fica.length));
      fica.push(v);
    }
    return k;
  });
  const idx: number[] = [];
  const vistos = new Set<string>();
  for (let t = 0; t < i.length; t += 3) {
    const q = [troca[i[t]], troca[i[t + 1]], troca[i[t + 2]]];
    const ch = [...q].sort((x, y) => x - y).join();
    const [A, B, C] = q.map((k) => fica[k] * 3);
    const [ux, uy, uz, vx, vy, vz] = [p[B] - p[A], p[B + 1] - p[A + 1], p[B + 2] - p[A + 2], p[C] - p[A], p[C + 1] - p[A + 1], p[C + 2] - p[A + 2]];
    if (q[0] === q[1] || q[1] === q[2] || q[0] === q[2] || vistos.has(ch) || Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < 1e-5) continue;
    vistos.add(ch);
    idx.push(...q);
  }
  const s = new THREE.BufferGeometry();
  for (const [nome, b] of Object.entries(g.attributes) as [string, THREE.BufferAttribute][]) {
    const arr = new (b.array.constructor as new (n: number) => THREE.TypedArray)(fica.length * b.itemSize);
    fica.forEach((v, k) => { for (let e = 0; e < b.itemSize; e++) arr[k * b.itemSize + e] = b.array[v * b.itemSize + e]; });
    s.setAttribute(nome, new THREE.BufferAttribute(arr, b.itemSize, b.normalized));
  }
  s.setIndex(idx);
  s.computeBoundingSphere();
  return s;
}

interface Pecas {
  chapa: (number | undefined)[];
  vidro: (number | undefined)[];
  sombra: number;
}

/** Até que distância da câmera (m) vale cada versão, e quantos veículos podem ter cada uma (ou melhor). */
const ALCANCE: Record<'celular' | 'computador', [Versao, number][]> = {
  celular: [[1, 8], [2, 22], [3, 62]],
  computador: [[1, 26], [2, 55], [3, 130]],
};
const QUANTOS: Record<'celular' | 'computador', [number, Versao][]> = {
  celular: [[1, 1], [3, 2], [8, 3]],
  computador: [[6, 1], [14, 2], [24, 3]],
};

const IDENTIDADE = new THREE.Matrix4();
const COR = new THREE.Color();

export class Frota {
  private chapa: THREE.BatchedMesh;
  private vidro: THREE.BatchedMesh;
  private sombra: THREE.BatchedMesh;
  private tabela: { value: THREE.DataTexture };
  private dados: Float32Array;
  private feitos = new Map<NomeFeito, Pecas>();
  private bonecos = new Map<Boneco, number>();
  private livres: number[] = [];
  private qual: (NomeFeito | null)[];
  private versao: Versao[];
  /** Peças que se mexem de cada vaga (para quem precisa saber onde elas estão). */
  private pecas: THREE.Matrix4[][];

  constructor(
    scene: THREE.Scene,
    private celular: boolean,
    nomes: NomeFeito[],
    gente: [Boneco, THREE.BufferGeometry][],
    /** Quantos veículos ao mesmo tempo. */
    readonly max: number,
    /** Quem pode ser visto por dentro mesmo no celular (o ônibus em que se anda). */
    porDentro: NomeFeito[],
  ) {
    const linhas = max * 2;
    this.dados = new Float32Array(COLUNAS * linhas * 4);
    const t = new THREE.DataTexture(this.dados as Float32Array<ArrayBuffer>, COLUNAS, linhas, THREE.RGBAFormat, THREE.FloatType);
    t.needsUpdate = true;
    this.tabela = { value: t };
    for (let i = 0; i < linhas; i++) for (let k = 0; k < PECAS; k++) IDENTIDADE.toArray(this.dados, (i * COLUNAS + k * 4) * 4);
    this.qual = Array.from({ length: max }, () => null);
    this.versao = Array.from({ length: max }, () => 4);
    this.pecas = Array.from({ length: max }, () => Array.from({ length: PECAS }, () => new THREE.Matrix4()));
    for (let i = max - 1; i >= 0; i--) this.livres.push(i);

    const versoes = (n: NomeFeito): Nivel[] => (celular && !porDentro.includes(n) ? [2, 3] : [1, 2, 3]);
    const malhas = nomes.map((n) => ({
      n,
      chapa: [...versoes(n).map((k) => [k, malha(n, k).chapa] as [Versao, THREE.BufferGeometry]), [4, simplifica(malha(n, 3).chapa, (FICHAS[n] as Ficha).portas ? 0.2 : 0.1)] as [Versao, THREE.BufferGeometry]],
      vidro: versoes(n).filter((k) => malha(n, k).vidro).map((k) => [k, malha(n, k).vidro!] as [Versao, THREE.BufferGeometry]),
    }));
    const soma = (l: THREE.BufferGeometry[]) => l.reduce(([v, i], g) => [v + g.attributes.position.count, i + g.index!.count], [0, 0]);
    const p = pinturaDaFrota(this.tabela);
    const faz = (l: THREE.BufferGeometry[], vagas: number, mat: THREE.Material, nome: string) => {
      const [v, i] = soma(l);
      const m = new THREE.BatchedMesh(vagas, v, i, mat);
      m.name = nome;
      m.frustumCulled = false;
      m.userData.sempre = true;
      m.receiveShadow = true;
      scene.add(m);
      return m;
    };
    this.chapa = faz([...malhas.flatMap((q) => q.chapa.map((c) => c[1])), ...gente.map((g) => g[1])], linhas, p.chapa, 'trânsito');
    this.vidro = faz(malhas.flatMap((q) => q.vidro.map((c) => c[1])), max, p.vidro, 'vidros do trânsito');
    this.sombra = faz(malhas.map((q) => q.chapa[q.chapa.length - 1][1]), max, new THREE.MeshBasicMaterial(), 'sombra do trânsito');
    this.sombra.castShadow = true;
    this.sombra.customDepthMaterial = p.sombra;
    this.sombra.layers.set(CAMADA_SOMBRA);
    this.sombra.userData.camada = CAMADA_SOMBRA;
    for (const { n, chapa, vidro } of malhas) {
      const q: Pecas = { chapa: [], vidro: [], sombra: 0 };
      for (const [k, g] of chapa) q.chapa[k] = this.chapa.addGeometry(g);
      for (const [k, g] of vidro) q.vidro[k] = this.vidro.addGeometry(g);
      q.sombra = this.sombra.addGeometry(chapa[chapa.length - 1][1]);
      this.feitos.set(n, q);
    }
    for (const [n, g] of gente) this.bonecos.set(n, this.chapa.addGeometry(g));
    const um = this.feitos.get(nomes[0])!;
    // as vagas dos veículos vêm primeiro; as das pessoas, depois (na mesma ordem)
    for (let i = 0; i < linhas; i++) this.chapa.setVisibleAt(this.chapa.addInstance(um.chapa[4]!), false);
    for (let i = 0; i < max; i++) {
      this.vidro.setVisibleAt(this.vidro.addInstance(um.vidro[2]!), false);
      this.sombra.setVisibleAt(this.sombra.addInstance(um.sombra), false);
    }
  }

  /** Ocupa uma vaga com um veículo pintado de `cor` (null = frota cheia). */
  pega(nome: NomeFeito, cor: string): number | null {
    const i = this.livres.pop();
    if (i === undefined) return null;
    this.qual[i] = nome;
    this.versao[i] = 4;
    const q = this.feitos.get(nome)!;
    this.chapa.setGeometryIdAt(i, q.chapa[4]!);
    this.sombra.setGeometryIdAt(i, q.sombra);
    this.chapa.setVisibleAt(i, true);
    this.sombra.setVisibleAt(i, true);
    this.vidro.setVisibleAt(i, false);
    this.pinta(i, cor);
    this.itinerario(i, 0);
    this.amassa(i, null);
    return i;
  }

  solta(i: number): void {
    this.qual[i] = null;
    for (const m of [this.chapa, this.vidro, this.sombra]) m.setVisibleAt(i, false);
    this.chapa.setVisibleAt(this.max + i, false);
    this.livres.push(i);
  }

  /** Quem vai no veículo da vaga `i`: no lugar dado, com a roupa da cor dada (null = ninguém). */
  gente(i: number, quem: Boneco | null, onde?: THREE.Matrix4, roupa?: string): void {
    const k = this.max + i;
    const g = quem === null ? undefined : this.bonecos.get(quem);
    this.chapa.setVisibleAt(k, g !== undefined);
    if (g === undefined) return;
    this.chapa.setGeometryIdAt(k, g);
    if (onde) this.chapa.setMatrixAt(k, onde);
    if (roupa) this.pinta(k, roupa);
  }

  private pinta(linha: number, cor: string): void {
    COR.set(cor).toArray(this.dados, (linha * COLUNAS + PECAS * 4) * 4);
  }

  /** Amassa a lataria da vaga `i` onde bateu (null = inteira). */
  amassa(i: number, b: Batida | null): void {
    this.dados.set(b ? [b.x, b.y, b.z, b.d, b.ax, b.az, b.r, amassaveisDe(this.qual[i]!)] : [0, 0, 0, 0, 0, 1, 1, 0], (i * COLUNAS + PECAS * 4 + 2) * 4);
  }

  /** Letreiro de ônibus: mostra a linha `n` (1 = 101, 2 = 202, 3 = 303, 4 = 400). */
  itinerario(i: number, n: number): void {
    this.dados[(i * COLUNAS + PECAS * 4) * 4 + 3] = n;
  }

  /** Brilho do letreiro e das sirenes. */
  acende(i: number, letreiro: number, azul = 0, vermelho = 0): void {
    this.dados.set([0, letreiro, azul, vermelho], (i * COLUNAS + PECAS * 4 + 1) * 4);
  }

  poe(i: number, m: THREE.Matrix4): void {
    this.chapa.setMatrixAt(i, m);
    this.vidro.setMatrixAt(i, m);
    this.sombra.setMatrixAt(i, m);
  }

  /** Mexe as rodas, o guidão e as portas da vaga `i` (e o que `mola` ajeitar depois); devolve onde ficou cada peça. */
  mexe(i: number, e: Estado, mola?: (pecas: THREE.Matrix4[]) => void): THREE.Matrix4[] {
    const m = this.pecas[i];
    (FICHAS[this.qual[i]!] as Ficha).mexe(m, e);
    mola?.(m);
    for (let k = 0; k < PECAS; k++) m[k].toArray(this.dados, (i * COLUNAS + k * 4) * 4);
    return m;
  }

  /** Onde ficou cada peça da vaga `i` (para testes). */
  onde(i: number): THREE.Matrix4[] {
    return this.pecas[i];
  }

  /** Escolhe a versão de cada um; `fila` vem do mais perto da câmera para o mais longe: [vaga, distância]. */
  nivela(fila: [number, number][]): void {
    const quem = this.celular ? 'celular' : 'computador';
    fila.forEach(([i, d], ordem) => {
      const q = this.feitos.get(this.qual[i]!)!;
      let n: Versao = 4;
      for (const [k, ate] of ALCANCE[quem]) {
        if (q.chapa[k] !== undefined && d < (this.versao[i] <= k ? ate * 1.12 : ate)) {
          n = k;
          break;
        }
      }
      n = Math.max(n, QUANTOS[quem].find(([m]) => ordem < m)?.[1] ?? 4) as Versao;
      if (n === this.versao[i]) return;
      this.versao[i] = n;
      this.chapa.setGeometryIdAt(i, q.chapa[n]!);
      const v = q.vidro[Math.min(n, 2)];
      // (de longe os vidros são só a sombra macia no chão)
      this.vidro.setVisibleAt(i, v !== undefined && d < 90);
      if (v !== undefined) this.vidro.setGeometryIdAt(i, v);
    });
  }

  versaoDe(i: number): Versao {
    return this.versao[i];
  }

  /** Manda a tabela para a placa de vídeo (uma vez por quadro). */
  termina(): void {
    this.tabela.value.needsUpdate = true;
  }

  /** Para testes: triângulos das versões que estão aparecendo. */
  get peso(): number {
    let t = 0;
    this.qual.forEach((n, i) => { if (n) t += this.chapa.getGeometryRangeAt(this.feitos.get(n)!.chapa[this.versao[i]]!)!.indexCount / 3; });
    return Math.round(t);
  }
}
