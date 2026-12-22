import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { CAMADA_SOMBRA } from '../world/city/sombras';

/**
 * Modelos 3D dos veículos (gerados no Triverse, licença CC BY 4.0; a moto foi enviada pelo
 * jogador). Cada um tem quatro versões: o desenho inteiro só aparece bem de perto, e as mais leves
 * (public/models/leves.json, feitas por ferramentas/modelos) entram conforme a câmera se afasta. A
 * sombra usa sempre a mais simples. Enquanto o modelo inteiro não chega, a simples aparece.
 */
export type NomeModelo = 'fusca' | 'bicicleta' | 'carro_popular' | 'moto_50cc';

interface Luz {
  /** Lugar (x, y, z) e meio tamanho (largura, altura) da lente. */
  p: [number, number, number];
  r: [number, number];
}

interface Ficha {
  /** Comprimento final (m) ao longo da frente. */
  length: number;
  /** Giro para a frente do modelo apontar para +z. */
  yaw: number;
  farois: Luz[];
  lanternas: Luz[];
}

const FICHAS: Record<NomeModelo, Ficha> = {
  fusca: {
    length: 3.95,
    yaw: 0,
    farois: [-0.66, 0.66].map((x) => ({ p: [x, 0.73, 1.705], r: [0.115, 0.115] })),
    lanternas: [-0.73, 0.73].map((x) => ({ p: [x, 0.66, -1.78], r: [0.055, 0.055] })),
  },
  carro_popular: {
    length: 3.75,
    yaw: 0,
    farois: [-0.6, 0.6].map((x) => ({ p: [x, 0.78, 1.765], r: [0.14, 0.07] })),
    lanternas: [-0.8, 0.8].map((x) => ({ p: [x, 0.85, -1.82], r: [0.07, 0.13] })),
  },
  bicicleta: { length: 1.55, yaw: Math.PI / 2, farois: [], lanternas: [] },
  moto_50cc: { length: 1.85, yaw: -Math.PI / 2, farois: [{ p: [0, 0.94, 0.49], r: [0.1, 0.05] }], lanternas: [{ p: [0, 0.66, -0.83], r: [0.1, 0.04] }] },
};

type Nivel = 'inteiro' | 'perto' | 'medio' | 'longe';

interface Leves {
  perto: Uint16Array<ArrayBuffer>;
  medio: Uint16Array<ArrayBuffer>;
  longe: THREE.BufferGeometry;
}
const leves = new Map<NomeModelo, Leves>();

function bytes(b64: string): ArrayBuffer {
  const s = atob(b64);
  const a = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
  return a.buffer;
}

/** Baixa as versões leves (antes de criar os veículos). */
export async function carregaLeves(): Promise<void> {
  const r = await fetch(import.meta.env.BASE_URL + 'models/leves.json');
  if (!r.ok) throw new Error(`leves.json: ${r.status}`);
  const d = (await r.json()) as Record<string, { perto: string; medio: string; longe: { escala: number; p: string; n: string; c: string; i: string } }>;
  for (const [nome, m] of Object.entries(d)) {
    const g = new THREE.BufferGeometry();
    const p = Float32Array.from(new Int16Array(bytes(m.longe.p)), (v) => v * m.longe.escala);
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(bytes(m.longe.n)), 3, true));
    const cor = new THREE.Color();
    const c = new Uint8Array(bytes(m.longe.c));
    const lin = new Float32Array(c.length);
    for (let i = 0; i < c.length; i += 3) cor.setRGB(c[i] / 255, c[i + 1] / 255, c[i + 2] / 255, THREE.SRGBColorSpace).toArray(lin, i);
    g.setAttribute('color', new THREE.BufferAttribute(lin, 3));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(m.longe.i)), 1));
    leves.set(nome as NomeModelo, { perto: new Uint16Array(bytes(m.perto)), medio: new Uint16Array(bytes(m.medio)), longe: g });
  }
}

interface Inteiro {
  geo: Record<'inteiro' | 'perto' | 'medio', THREE.BufferGeometry>;
  mat: THREE.MeshStandardMaterial;
  matriz: THREE.Matrix4;
}
const loader = new GLTFLoader();
const cache = new Map<NomeModelo, Promise<Inteiro>>();

/**
 * Baixa o arquivo do modelo. Os pontos e as fotos vêm escritos dentro dele (`data:`), e a página do
 * jogo não deixa buscar endereços assim: cada parte vira antes um arquivo na memória (`blob:`).
 */
async function abre(nome: NomeModelo): Promise<GLTF> {
  const r = await fetch(`${import.meta.env.BASE_URL}models/${nome}.gltf.json`);
  if (!r.ok) throw new Error(`${nome}: ${r.status}`);
  const d = (await r.json()) as { buffers?: { uri?: string }[]; images?: { uri?: string }[] };
  const partes: string[] = [];
  for (const p of [...(d.buffers ?? []), ...(d.images ?? [])]) {
    const m = /^data:([^;,]*);base64,/.exec(p.uri ?? '');
    if (!m) continue;
    p.uri = URL.createObjectURL(new Blob([bytes(p.uri!.slice(m[0].length))], { type: m[1] }));
    partes.push(p.uri);
  }
  try {
    return await loader.parseAsync(d as unknown as string, '');
  } finally {
    partes.forEach((u) => URL.revokeObjectURL(u));
  }
}

/** Carrega o modelo inteiro uma vez e já deixa centralizado, no chão, na escala e virado para +z. */
function inteiro(nome: NomeModelo): Promise<Inteiro> {
  let p = cache.get(nome);
  if (!p) {
    p = abre(nome).then((g) => {
      const { length, yaw } = FICHAS[nome];
      const dentro = g.scene;
      dentro.rotation.y = yaw;
      dentro.updateMatrixWorld(true);
      const caixa = new THREE.Box3().setFromObject(dentro);
      dentro.scale.setScalar(length / Math.max(caixa.max.z - caixa.min.z, 1e-3));
      dentro.updateMatrixWorld(true);
      caixa.setFromObject(dentro);
      const c = caixa.getCenter(new THREE.Vector3());
      dentro.position.set(-c.x, -caixa.min.y, -c.z);
      dentro.updateMatrixWorld(true);
      let m: THREE.Mesh | undefined;
      dentro.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) m ??= o as THREE.Mesh;
      });
      if (!m) throw new Error('modelo vazio');
      const cheia = m.geometry;
      // as versões de perto e do meio usam os mesmos pontos, com menos triângulos
      const menor = (idx: Uint16Array<ArrayBuffer>) => {
        const q = new THREE.BufferGeometry();
        for (const [n, a] of Object.entries(cheia.attributes)) q.setAttribute(n, a);
        q.setIndex(new THREE.BufferAttribute(idx, 1));
        q.boundingSphere = cheia.boundingSphere;
        return q;
      };
      cheia.computeBoundingSphere();
      const l = leves.get(nome);
      return {
        geo: { inteiro: cheia, perto: l ? menor(l.perto) : cheia, medio: l ? menor(l.medio) : cheia },
        mat: m.material as THREE.MeshStandardMaterial,
        matriz: m.matrixWorld.clone(),
      };
    });
    cache.set(nome, p);
  }
  return p;
}

/** Até que distância da câmera (m) vale cada versão. */
const ALCANCE = {
  celular: { inteiro: 3.6, perto: 10, medio: 26 },
  computador: { inteiro: 12, perto: 28, medio: 60 },
};
let alcance = ALCANCE.computador;
/** Começa a baixar o modelo inteiro quando a câmera chega a esta distância. */
const BAIXA = 45;

const todas: Carroceria[] = [];

/** Deixa a placa de vídeo preparar o desenho antes de ele aparecer (o jogo diz como). */
let prepara: (o: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>) => Promise<unknown> = () => Promise.resolve();
export function quemPrepara(fn: typeof prepara): void {
  prepara = fn;
}

/** O desenho de um veículo, que troca de versão conforme a distância da câmera. */
export class Carroceria {
  readonly ficha: Ficha;
  private simples: THREE.Mesh;
  private rica: THREE.Mesh | null = null;
  private modelo: Inteiro | null = null;
  private pediu = false;
  private nivel: Nivel = 'longe';

  /** `tinta` tinge a pintura (o carro popular é branco: vira de outras cores). */
  constructor(
    readonly pai: THREE.Object3D,
    readonly nome: NomeModelo,
    private tinta?: string,
  ) {
    this.ficha = FICHAS[nome];
    const geo = leves.get(nome)?.longe ?? new THREE.BufferGeometry();
    this.simples = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, color: tinta ?? '#ffffff' }));
    this.simples.receiveShadow = true;
    // só a câmera da sombra vê esta
    const sombra = new THREE.Mesh(geo, new THREE.MeshBasicMaterial());
    sombra.castShadow = true;
    sombra.layers.set(CAMADA_SOMBRA);
    sombra.userData.camada = CAMADA_SOMBRA;
    pai.add(this.simples, sombra);
    todas.push(this);
  }

  /** Escolhe a versão pela distância da câmera (com folga, para não ficar trocando). */
  nivela(d: number): void {
    if (!this.pediu && d < BAIXA) {
      this.pediu = true;
      inteiro(this.nome)
        .then((m) => this.recebe(m))
        .catch((err) => console.warn('modelo 3D não carregou, fica a versão simples:', this.nome, err));
    }
    if (!this.modelo || !this.rica) return;
    const folga = (n: Nivel, lim: number) => (this.nivel === n ? lim * 1.12 : lim);
    let n: Nivel = 'longe';
    if (d < folga('inteiro', alcance.inteiro)) n = 'inteiro';
    else if (d < folga('perto', alcance.perto)) n = 'perto';
    else if (d < folga('medio', alcance.medio)) n = 'medio';
    if (n === this.nivel) return;
    this.nivel = n;
    this.simples.visible = n === 'longe';
    this.rica.visible = n !== 'longe';
    if (n !== 'longe') this.rica.geometry = this.modelo.geo[n];
  }

  private recebe(m: Inteiro): void {
    this.modelo = m;
    let mat = m.mat;
    if (this.tinta) {
      mat = mat.clone();
      mat.color.set(this.tinta);
    }
    const r = new THREE.Mesh(m.geo.medio, mat);
    r.matrixAutoUpdate = false;
    r.matrix.copy(m.matriz);
    r.receiveShadow = true;
    r.visible = false;
    // se o veículo está escondido por estar longe, a peça nova nasce escondida também
    r.layers.mask = this.simples.layers.mask;
    r.name = this.nome;
    this.pai.add(r);
    // só entra na troca depois de preparada: aparecer antes travaria a tela um instante
    const pronta = () => {
      this.rica = r;
    };
    prepara(r).then(pronta, pronta);
  }
}

/** Troca as versões de todos os veículos (a cada quadro). */
export function nivelaVeiculos(camera: THREE.Vector3, celular: boolean): void {
  alcance = celular ? ALCANCE.celular : ALCANCE.computador;
  for (const c of todas) c.nivela(P.setFromMatrixPosition(c.pai.matrixWorld).distanceTo(camera));
}

const P = new THREE.Vector3();
const M = new THREE.Matrix4();
const L = new THREE.Matrix4();
const COSTAS = new THREE.Matrix4().makeRotationY(Math.PI);

/**
 * Faróis e lanternas acesos de todos os veículos, num desenho só: discos em cima das lentes do
 * modelo, que só existem quando estão acesos.
 */
export class LuzesDosVeiculos {
  private mesh: THREE.InstancedMesh;
  private n = 0;
  private cor = new THREE.Color();

  constructor(scene: THREE.Scene, max = 48) {
    this.mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 12), new THREE.MeshBasicMaterial(), max);
    this.mesh.name = 'faróis';
    this.mesh.frustumCulled = false;
    this.mesh.userData.sempre = true;
    this.mesh.count = 0;
    // (a cor de cada disco)
    this.mesh.setColorAt(0, this.cor);
    scene.add(this.mesh);
  }

  comeca(): void {
    this.n = 0;
  }

  /** Acende os faróis (`frente`) e as lanternas (`tras`) de um veículo. Sem cor fica apagado. */
  acende(corpo: THREE.Object3D, ficha: Ficha, frente: string | null, tras: string | null): void {
    corpo.updateMatrixWorld();
    for (const [luzes, cor, atras] of [
      [ficha.farois, frente, false],
      [ficha.lanternas, tras, true],
    ] as [Luz[], string | null, boolean][]) {
      if (!cor) continue;
      for (const l of luzes) {
        if (this.n >= this.mesh.instanceMatrix.count) return;
        L.makeTranslation(...l.p);
        if (atras) L.multiply(COSTAS);
        L.scale(P.set(l.r[0], l.r[1], 1));
        this.mesh.setMatrixAt(this.n, M.multiplyMatrices(corpo.matrixWorld, L));
        this.mesh.setColorAt(this.n++, this.cor.set(cor));
      }
    }
  }

  termina(): void {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    if (!this.n) return;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
}
