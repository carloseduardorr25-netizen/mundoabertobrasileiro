import * as THREE from 'three';
import type { Apoio } from '../../player/CharacterModel';
import { CAMADA_SOMBRA } from '../../world/city/sombras';
import { CINQUENTINHA } from './cinquentinha';
import { type Estado, FECHADO, type Ficha } from './ficha';
import type { Nivel } from './forja';
import { FUSCA } from './fusca';
import { MAGRELA } from './magrela';
import { Pintura } from './pintura';

/**
 * Veículos desenhados do zero, em código. Cada um tem quatro versões da mesma peça, da mais
 * caprichada à mais simples; a lataria inteira é um desenho só e os vidros são outro.
 */
export const FICHAS = { fusca: FUSCA, cinquentinha: CINQUENTINHA, bicicleta: MAGRELA } satisfies Record<string, Ficha>;
export type NomeFeito = keyof typeof FICHAS;

interface Malha {
  chapa: THREE.BufferGeometry;
  vidro: THREE.BufferGeometry | null;
  aberto: THREE.BufferGeometry | null;
}
const malhas = new Map<string, Malha>();

function malha(nome: NomeFeito, nivel: Nivel): Malha {
  const ch = `${nome}/${nivel}`;
  let m = malhas.get(ch);
  if (!m) {
    const { chapa, vidro, aberto } = (FICHAS[nome] as Ficha).faz(nivel);
    m = { chapa: chapa.pronta(), vidro: vidro?.pronta() ?? null, aberto: aberto?.pronta() ?? null };
    malhas.set(ch, m);
  }
  return m;
}

/** Fabrica todas as peças antes de o jogo começar, sem travar a tela de carregar. */
export async function fabrica(celular: boolean, anda?: (f: number) => void): Promise<void> {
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

const todos: Feito[] = [];

/** O desenho de um veículo feito em código. */
export class Feito {
  readonly ficha: Ficha;
  readonly pecas: THREE.Matrix4[];
  private chapa: THREE.Mesh;
  private vidro: THREE.Mesh;
  /** Interior das portas e tampas: só aparece com alguma aberta. */
  private aberto: THREE.Mesh | null = null;
  private nivel: Nivel = 3;

  constructor(
    readonly pai: THREE.Object3D,
    readonly nome: NomeFeito,
    cor: string,
  ) {
    this.ficha = FICHAS[nome];
    const pintura = new Pintura(cor);
    this.pecas = pintura.pecas.value;
    const longe = malha(nome, 3);
    this.chapa = new THREE.Mesh(longe.chapa, pintura.chapa);
    this.chapa.name = nome;
    this.chapa.receiveShadow = true;
    this.vidro = new THREE.Mesh(longe.chapa, pintura.vidro);
    this.vidro.name = `vidros: ${nome}`;
    this.vidro.receiveShadow = true;
    this.vidro.visible = false;
    // só a câmera da sombra vê esta
    const sombra = new THREE.Mesh(longe.chapa, new THREE.MeshBasicMaterial());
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
    this.mexe(FECHADO);
    todos.push(this);
  }

  mexe(e: Estado): void {
    this.ficha.mexe(this.pecas, e);
    if (this.aberto) this.aberto.visible = e.portaE + e.portaD + e.capo + e.tampa > 0;
  }

  apoio(assento: THREE.Vector3): Apoio {
    return this.ficha.apoio(this.pecas, assento);
  }

  /** Escolhe a versão pela distância da câmera (com folga, para não ficar trocando). */
  nivela(d: number, celular: boolean): void {
    let n: Nivel = 3;
    for (const [k, ate] of ALCANCE[celular ? 'celular' : 'computador']) {
      if (d < (this.nivel <= k ? ate * 1.12 : ate)) {
        n = k;
        break;
      }
    }
    if (n === this.nivel) return;
    this.nivel = n;
    const m = malha(this.nome, n);
    this.chapa.geometry = m.chapa;
    this.vidro.visible = !!m.vidro;
    if (m.vidro) this.vidro.geometry = m.vidro;
    if (this.aberto && m.aberto) this.aberto.geometry = m.aberto;
  }
}

const L = new THREE.Vector3();
export function nivelaFeitos(camera: THREE.Vector3, celular: boolean): void {
  for (const f of todos) f.nivela(L.setFromMatrixPosition(f.pai.matrixWorld).distanceTo(camera), celular);
}
