// Estúdio de fotos dos veículos: mostra um modelo sozinho, com a mesma pintura e a mesma luz do jogo.
// Quem abre é o estudio.cjs.
import * as THREE from 'three';
import { Pintura } from '../../src/vehicles/oficina/pintura';
import { FICHAS, type NomeFeito } from '../../src/vehicles/oficina';
import { FECHADO, type Estado } from '../../src/vehicles/oficina/ficha';
import { LUZ } from '../../src/world/city/luz';

interface Foto {
  veiculo: NomeFeito;
  nivel?: 0 | 1 | 2 | 3;
  cor?: string;
  /** Volta em graus (0 = de frente, 90 = lado do motorista), altura em graus, distância, para onde olha. */
  volta: number;
  alto?: number;
  longe?: number;
  mira?: [number, number, number];
  fov?: number;
  modo?: 'verso' | 'fio' | 'barro';
  /** Portas e tampas abertas, guidão virado... */
  estado?: Partial<Estado>;
  /** Letreiro e as duas luzes da sirene (0 a 3). */
  acesos?: [number, number, number];
}

const w = window as unknown as { foto: (o: Foto, larg: number, alt: number) => unknown };
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.9;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.style.margin = '0';
document.body.appendChild(renderer.domElement);
const branco = new THREE.DataTexture(new Uint8Array([127, 127, 0, 0]), 1, 1);
branco.needsUpdate = true;
LUZ.tex.value = branco;

const prontos = new Map<string, { grupo: THREE.Group; aberto: THREE.Mesh | null; pecas: THREE.Matrix4[]; acesos: THREE.Vector4; ms: number; tri: number[] }>();

w.foto = (o, larg, alt) => {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#b9cfdf');
  scene.add(new THREE.HemisphereLight('#cfe8ff', '#bda889', 2.3));
  const sol = new THREE.DirectionalLight('#fff1d6', 3.3);
  sol.position.set(10, 18, 8);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 });
  sol.shadow.bias = -0.0004;
  sol.shadow.normalBias = 0.04;
  scene.add(sol);
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshLambertMaterial({ color: '#77736c' }));
  chao.rotation.x = -Math.PI / 2;
  chao.receiveShadow = true;
  scene.add(chao);
  const ch = `${o.veiculo}/${o.nivel ?? 0}/${o.cor ?? ''}`;
  let m = prontos.get(ch);
  if (!m) {
    const t = performance.now();
    const { chapa, vidro, aberto } = FICHAS[o.veiculo].faz(o.nivel ?? 0) as ReturnType<(typeof FICHAS)['fusca']['faz']>;
    const pintura = new Pintura(o.cor ?? '#c8262b');
    const grupo = new THREE.Group();
    const corpo = new THREE.Mesh(chapa.pronta(), pintura.chapa);
    corpo.receiveShadow = true;
    grupo.add(corpo);
    if (vidro) grupo.add(new THREE.Mesh(vidro.pronta(), pintura.vidro));
    const dentro = aberto ? new THREE.Mesh(aberto.pronta(), pintura.chapa) : null;
    if (dentro) grupo.add(dentro);
    for (const q of grupo.children) q.castShadow = q !== grupo.children[1];
    corpo.customDepthMaterial = pintura.sombra;
    m = { grupo, aberto: dentro, pecas: pintura.pecas.value, acesos: pintura.acesos.value, ms: Math.round(performance.now() - t), tri: [chapa.triangulos, vidro?.triangulos ?? 0, aberto?.triangulos ?? 0] };
    prontos.set(ch, m);
  }
  const e = { ...FECHADO, ...o.estado };
  FICHAS[o.veiculo].mexe(m.pecas, e);
  m.acesos.set(0, ...(o.acesos ?? [0, 0, 0]));
  if (m.aberto) m.aberto.visible = e.portaE + e.portaD + e.capo + e.tampa + e.atrasE + e.atrasD > 0;
  scene.add(m.grupo);
  if (o.modo) {
    scene.overrideMaterial = o.modo === 'verso' ? new THREE.MeshBasicMaterial({ color: '#ff00ff', side: THREE.BackSide }) : new THREE.MeshLambertMaterial({ color: '#d8d8d8', wireframe: o.modo === 'fio' });
  }
  const camera = new THREE.PerspectiveCamera(o.fov ?? 32, larg / alt, 0.05, 100);
  const a = (o.volta * Math.PI) / 180;
  const h = ((o.alto ?? 12) * Math.PI) / 180;
  const d = o.longe ?? 7;
  const mira = new THREE.Vector3(...(o.mira ?? [0, 0.68, 0]));
  camera.position.set(mira.x + Math.sin(a) * Math.cos(h) * d, mira.y + Math.sin(h) * d, mira.z + Math.cos(a) * Math.cos(h) * d);
  camera.lookAt(mira);
  renderer.setPixelRatio(1);
  renderer.setSize(larg, alt);
  if (o.modo === 'verso') {
    renderer.autoClear = true;
    scene.overrideMaterial = null;
    renderer.render(scene, camera);
    renderer.autoClear = false;
    scene.background = null;
    chao.visible = false;
    scene.overrideMaterial = new THREE.MeshBasicMaterial({ color: '#ff00ff', side: THREE.BackSide });
    renderer.render(scene, camera);
    renderer.autoClear = true;
  } else renderer.render(scene, camera);
  return { tri: m.tri, ms: m.ms };
};
