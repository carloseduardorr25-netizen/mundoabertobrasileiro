import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * Modelos 3D dos veículos (gerados no Triverse, licença CC BY 4.0, e
 * simplificados para ~8 mil triângulos). Ficam em public/models. Enquanto
 * carregam (ou se falharem) o veículo continua com o desenho greybox.
 */
export interface ModelSpec {
  url: string;
  /** Comprimento final (m) ao longo da frente. */
  length: number;
  /** Giro para a frente do modelo apontar para +z. */
  yaw: number;
}

export const MODELS = {
  fusca: { url: 'models/fusca.gltf.json', length: 3.95, yaw: 0 },
  bicicleta: { url: 'models/bicicleta.gltf.json', length: 1.75, yaw: Math.PI / 2 },
  carroPopular: { url: 'models/carro_popular.gltf.json', length: 3.75, yaw: 0 },
  // enviada pelo jogador; mantida na qualidade original (~50 mil triângulos)
  moto: { url: 'models/moto_50cc.gltf.json', length: 1.85, yaw: -Math.PI / 2 },
} satisfies Record<string, ModelSpec>;

const loader = new GLTFLoader();
const cache = new Map<string, Promise<THREE.Object3D>>();

/** Carrega uma vez e já deixa centralizado, no chão, na escala e virado para +z. */
function load(spec: ModelSpec): Promise<THREE.Object3D> {
  let p = cache.get(spec.url);
  if (!p) {
    p = loader.loadAsync(import.meta.env.BASE_URL + spec.url).then((g) => {
      const inner = g.scene;
      inner.rotation.y = spec.yaw;
      const holder = new THREE.Group();
      holder.add(inner);
      holder.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(holder);
      const size = box.getSize(new THREE.Vector3());
      const k = spec.length / Math.max(size.z, 1e-3);
      inner.scale.setScalar(k);
      holder.updateMatrixWorld(true);
      box.setFromObject(holder);
      const c = box.getCenter(new THREE.Vector3());
      inner.position.set(-c.x, -box.min.y, -c.z);
      holder.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      return holder;
    });
    cache.set(spec.url, p);
  }
  return p;
}

/**
 * Põe o modelo dentro de `parent` e esconde as peças greybox de `hide`.
 * `tint` tinge a pintura (o carro popular é branco: vira de outras cores).
 */
export function attachModel(parent: THREE.Object3D, spec: ModelSpec, hide: THREE.Object3D[], tint?: string): void {
  load(spec)
    .then((src) => {
      const m = src.clone(true);
      if (tint) {
        const col = new THREE.Color(tint);
        m.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (!mesh.isMesh) return;
          const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
          mat.color.copy(col);
          mesh.material = mat;
        });
      }
      parent.add(m);
      for (const h of hide) h.visible = false;
    })
    .catch((err) => console.warn('modelo 3D não carregou, fica o greybox:', spec.url, err));
}
