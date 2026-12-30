import * as THREE from 'three';
import { isTouchDevice } from '../../ui/TouchControls';
import { EsqueletoReal } from './EsqueletoReal';
import { Gestos } from './Gestos';
import { Vida } from '../vida';

/**
 * TESTE: o protagonista com corpo, pele e roupa do MakeHuman (livres, CC0), montado por
 * ferramentas/pessoas (ver o LEIA-ME de lá), e com movimentos gravados. Entra por cima do corpo de sempre, preso nos mesmos 13
 * ossos: todas as poses do jogo continuam valendo, e ele só aparece com a roupa de começo.
 */
export interface Pacote {
  geo: THREE.BufferGeometry;
  juntas: [number, number, number][];
  mapa: THREE.Texture;
  gestos: ArrayBuffer;
}

let pacote: Promise<Pacote> | null = null;
const pega = async (n: string): Promise<ArrayBuffer> => {
  const r = await fetch(`${import.meta.env.BASE_URL}pessoas/${n}`);
  if (!r.ok) throw new Error(`pessoas/${n}: ${r.status}`);
  return r.arrayBuffer();
};
export function carrega(): Promise<Pacote> {
  return (pacote ??= monta().catch((e) => {
    pacote = null; // (sem internet: tenta de novo da próxima vez)
    throw e;
  }));
}
async function monta(): Promise<Pacote> {
  const [b, gestos, foto] = await Promise.all([pega('eu.bin'), pega('gestos.bin'), new THREE.TextureLoader().loadAsync(`${import.meta.env.BASE_URL}pessoas/eu.webp`)]);
  const n = new DataView(b).getUint32(0, true);
  const c = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) as { vertices: number; indices: number; quadrados: number; juntas: [number, number, number][] };
  let em = 4 + n;
  const v = c.vertices;
  const le = <T extends THREE.TypedArray>(T: new (b: ArrayBuffer, o: number, n: number) => T, q: number): T => {
    const a = new T(b, em, q);
    em += Math.ceil(a.byteLength / 4) * 4;
    return a;
  };
  const p = le(Int16Array, v * 3);
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(v * 3);
  for (let i = 0; i < pos.length; i++) pos[i] = (p[i] / 32767) * 2;
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(new THREE.BufferAttribute(le(Uint16Array, c.indices), 1));
  geo.setAttribute('uv', new THREE.BufferAttribute(le(Uint16Array, v * 2), 2, true));
  geo.setAttribute('normal', new THREE.BufferAttribute(le(Int8Array, v * 3), 3, true));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(le(Uint8Array, v * 4), 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(le(Uint8Array, v * 4), 4, true));
  const k = le(Uint8Array, v);
  const cor = new Uint8Array(v * 3);
  for (let i = 0; i < v; i++) cor.fill(k[i], i * 3, i * 3 + 3);
  geo.setAttribute('color', new THREE.BufferAttribute(cor, 3, true));
  geo.userData.quadrados = c.quadrados;
  let mapa: THREE.Texture = foto;
  if (isTouchDevice()) {
    // no celular a imagem entra com metade do tamanho
    const t = document.createElement('canvas');
    t.width = t.height = 1024;
    t.getContext('2d')!.drawImage(foto.image, 0, 0, 1024, 1024);
    mapa = new THREE.CanvasTexture(t);
    foto.dispose();
  }
  mapa.flipY = false;
  mapa.colorSpace = THREE.SRGBColorSpace;
  mapa.anisotropy = 4;
  mapa.needsUpdate = true;
  return { geo, juntas: c.juntas, mapa, gestos };
}

export class Real {
  readonly mesh: THREE.SkinnedMesh;
  readonly gestos: Gestos;
  readonly vida: Vida;

  constructor(p: Pacote, private ossos: THREE.Bone[], lugares: THREE.Vector3[]) {
    const mais = new EsqueletoReal(ossos, (i) => lugares[i], p.juntas);
    // a pose em pé, na origem: cada osso só está no lugar dele, sem giro
    const inversas = [...lugares, ...p.juntas.map((j) => new THREE.Vector3(...j))].map((q) => new THREE.Matrix4().makeTranslation(-q.x, -q.y, -q.z));
    this.mesh = new THREE.SkinnedMesh(p.geo, new THREE.MeshLambertMaterial({ map: p.mapa, vertexColors: true }));
    this.mesh.name = 'pessoa-real';
    this.mesh.castShadow = true;
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.25);
    this.mesh.boundingBox = new THREE.Box3(new THREE.Vector3(-0.45, 0, -0.3), new THREE.Vector3(0.45, 1.8, 0.35));
    this.mesh.bind(new THREE.Skeleton([...ossos, ...mais.ossos], inversas), new THREE.Matrix4());
    this.gestos = new Gestos(p.gestos);
    this.vida = new Vida(mais);
  }

  ajusta(): void {
    this.vida.e.ajusta();
  }
  anda(fase: number, dist: number, v: number): void {
    this.gestos.anda(this.ossos, fase, dist, v);
  }
  parado(t: number): void {
    this.gestos.parado(this.ossos, t);
  }
}
