// Estúdio de fotos dos veículos: mostra um modelo sozinho, com a mesma pintura e a mesma luz do jogo.
// Quem abre é o estudio.cjs.
import * as THREE from 'three';
import { Pintura } from '../../src/vehicles/oficina/pintura';
import { fazFusca } from '../../src/vehicles/oficina/fusca';
import { fazCinquentinha } from '../../src/vehicles/oficina/cinquentinha';
import { fazMagrela } from '../../src/vehicles/oficina/magrela';
import { LUZ } from '../../src/world/city/luz';

const FAZ: Record<string, (n: 0 | 1 | 2 | 3) => { chapa: { pronta(): THREE.BufferGeometry; triangulos: number }; vidro: { pronta(): THREE.BufferGeometry; triangulos: number } | null }> = {
  fusca: fazFusca,
  cinquentinha: fazCinquentinha,
  bicicleta: fazMagrela,
};

interface Foto {
  veiculo: string;
  nivel?: 0 | 1 | 2 | 3;
  cor?: string;
  /** Volta em graus (0 = de frente, 90 = lado do motorista), altura em graus, distância, para onde olha. */
  volta: number;
  alto?: number;
  longe?: number;
  mira?: [number, number, number];
  fov?: number;
  modo?: 'verso' | 'fio' | 'barro';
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

const prontos = new Map<string, { grupo: THREE.Group; ms: number; tri: [number, number] }>();

w.foto = (o, larg, alt) => {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#b9cfdf');
  scene.add(new THREE.HemisphereLight('#cfe8ff', '#bda889', 2.3));
  const sol = new THREE.DirectionalLight('#fff1d6', 3.3);
  sol.position.set(5, 9, 4);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 30 });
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
    const { chapa, vidro } = FAZ[o.veiculo](o.nivel ?? 0);
    const pintura = new Pintura(o.cor ?? '#c8262b');
    const grupo = new THREE.Group();
    const corpo = new THREE.Mesh(chapa.pronta(), pintura.chapa);
    corpo.receiveShadow = true;
    grupo.add(corpo);
    if (vidro) grupo.add(new THREE.Mesh(vidro.pronta(), pintura.vidro));
    m = { grupo, ms: Math.round(performance.now() - t), tri: [chapa.triangulos, vidro?.triangulos ?? 0] };
    prontos.set(ch, m);
  }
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
