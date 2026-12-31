import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Lugar } from './amigos';

type Peca = [THREE.BufferGeometry, string];
/** Junta umas peças com cor em uma malha só. */
export function junta(l: Peca[], fosco = true): THREE.Mesh {
  const gs = l.map(([g, cor]) => {
    const q = g.index ? g.toNonIndexed() : g;
    q.deleteAttribute('uv');
    const c = new THREE.Color(cor);
    q.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: q.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3));
    return q;
  });
  const m = new THREE.Mesh(mergeGeometries(gs), fosco ? new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }));
  m.castShadow = m.receiveShadow = true;
  return m;
}
export const cil = (a: number, b: number, h: number, x: number, y: number, z: number, n = 14) => new THREE.CylinderGeometry(a, b, h, n).translate(x, y + h / 2, z);
export const cx = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
export const bola = (r: number, x: number, y: number, z: number, n = 12) => new THREE.SphereGeometry(r, n, Math.ceil(n * 0.7)).translate(x, y, z);

const coco = (x: number, z: number, h: number): Peca[] => [[bola(0.075, x, 0.075 + h, z).scale(1, 1, 1), '#5f9a3a'], [cil(0.03, 0.03, 0.006, x, 0.145 + h, z, 10), '#f2f4e6'], [cil(0.003, 0.003, 0.1, x + 0.01, 0.148 + h, z, 5), '#e0443a']];
function mesa(): THREE.Mesh {
  const prato = (x: number): Peca[] => [[cil(0.115, 0.07, 0.014, x, 0.745, 0, 18), '#f6f6f2'], [cil(0.075, 0.08, 0.02, x, 0.756, 0, 12), '#d9b05a'], [bola(0.03, x + 0.03, 0.782, 0.02, 8), '#b0442a'], [bola(0.025, x - 0.03, 0.78, -0.02, 8), '#4f8f3a']];
  const copo = (x: number, z: number): Peca => [cil(0.03, 0.024, 0.1, x, 0.745, z, 12), '#c8782a'];
  return junta([
    [cil(0.4, 0.42, 0.03, 0, 0.715, 0, 26), '#c23a34'], [cil(0.43, 0.47, 0.2, 0, 0.53, 0, 26), '#c23a34'], [cil(0.03, 0.03, 0.7, 0, 0.02, 0), '#3a3f45'], [cil(0.22, 0.25, 0.03, 0, 0, 0, 18), '#3a3f45'],
    ...prato(-0.23), ...prato(0.23), copo(-0.16, 0.2), copo(0.16, -0.2),
    [cil(0.045, 0.055, 0.02, 0, 0.745, 0, 14), '#d9dde0'], [cil(0.013, 0.014, 0.12, 0, 0.76, 0, 8), '#fbf4dc'],
  ]);
}
const cadeira = (): THREE.Mesh => junta([
  [cx(0.4, 0.035, 0.4, 0, 0.43, 0), '#8a5a34'], ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]): Peca => [cx(0.035, 0.43, 0.035, x * 0.175, 0, z * 0.175), '#6f4526']),
  [cx(0.035, 0.46, 0.035, -0.175, 0.46, -0.18), '#6f4526'], [cx(0.035, 0.46, 0.035, 0.175, 0.46, -0.18), '#6f4526'], [cx(0.4, 0.09, 0.025, 0, 0.8, -0.18), '#8a5a34'], [cx(0.4, 0.06, 0.02, 0, 0.62, -0.18), '#8a5a34'],
]);

/** O que aparece em cada lugar de encontro, nas medidas da cena. */
export function enfeita(l: Lugar, poe: (o: THREE.Object3D, u: number, y: number, w: number, ry?: number) => void): void {
  if (l === 'jantar') {
    poe(mesa(), 0, 0, 0);
    const chama = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 8).scale(1, 2.2, 1), new THREE.MeshBasicMaterial({ color: '#ffd27a' }));
    poe(chama, 0, 0.9, 0);
    poe(cadeira(), -0.78, 0, 0, Math.PI / 2);
    poe(cadeira(), 0.78, 0, 0, -Math.PI / 2);
  } else if (l === 'praia') {
    poe(junta([[cx(1.5, 0.012, 0.95, 0, 0, 0), '#e8a23a'], [cx(1.5, 0.014, 0.12, 0, 0, -0.28), '#f6efdc'], [cx(1.5, 0.014, 0.12, 0, 0, 0.28), '#c23a34'], ...coco(-0.3, 0.05, 0.014), ...coco(0.22, -0.1, 0.014)]), 1.55, 0.02, -0.55, 0.25);
  } else if (l === 'lagoa') {
    poe(junta([[cil(0.05, 0.055, 0.2, 0, 0, 0), '#3f6f8a'], [cil(0.035, 0.05, 0.05, 0, 0.2, 0), '#e8e8e4'], [cil(0.035, 0.028, 0.07, 0.15, 0, 0.05), '#f2f2ee'], [cil(0.035, 0.028, 0.07, 0.12, 0, -0.11), '#f2f2ee']]), 1.35, 0.02, -0.3);
  }
}
