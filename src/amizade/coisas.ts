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

/** A mala emprestada da Jade: couro gasto, cantoneiras, alça e etiquetas de viagem dos outros. */
const mala = (): THREE.Mesh => junta([
  [cx(0.62, 0.42, 0.2, 0, 0.03, 0), '#8a5230'], [cx(0.63, 0.025, 0.21, 0, 0.27, 0), '#5f3820'],
  ...[-0.18, 0.18].map((x): Peca => [cx(0.035, 0.43, 0.212, x, 0.027, 0), '#5f3820']), ...[-0.18, 0.18].map((x): Peca => [cx(0.05, 0.05, 0.22, x, 0.29, 0), '#d9b45a']),
  ...[[-0.29, 0.03], [0.29, 0.03], [-0.29, 0.41], [0.29, 0.41]].map(([x, y]): Peca => [cx(0.07, 0.05, 0.215, x, y - 0.005, 0), '#c9a13a']),
  [new THREE.TorusGeometry(0.07, 0.013, 6, 14, Math.PI).translate(0, 0.455, 0), '#4a2c18'],
  [cx(0.13, 0.09, 0.004, -0.06, 0.1, 0.102), '#2f9aa0'], [cx(0.1, 0.07, 0.004, 0.09, 0.15, 0.103), '#f2c12e'], [cx(0.09, 0.09, 0.004, 0.03, 0.33, 0.102), '#e0443a'],
]);
/** O pórtico da chegada, com a fita já rasgada no chão e os cones. */
function portico(): THREE.Mesh {
  const c = document.createElement('canvas');
  [c.width, c.height] = [1024, 160];
  const g = c.getContext('2d')!;
  g.fillStyle = '#1f6f4a';
  g.fillRect(0, 0, 1024, 160);
  g.fillStyle = '#f2c12e';
  g.fillRect(0, 0, 1024, 12);
  g.fillRect(0, 148, 1024, 12);
  for (const x0 of [14, 1024 - 110]) for (let i = 0; i < 6; i++) for (let k = 0; k < 6; k++) (g.fillStyle = (i + k) % 2 ? '#15171a' : '#f4f1e8'), g.fillRect(x0 + i * 16, 32 + k * 16, 16, 16);
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.font = '900 78px Arial';
  g.fillText('CHEGADA', 512, 88);
  g.font = '700 30px Arial';
  g.fillText('CORRIDA DA SERRA 2004', 512, 130);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const cone = (x: number, z: number): Peca[] => [[cx(0.3, 0.03, 0.3, x, 0, z), '#1d1d1f'], [cil(0.025, 0.12, 0.45, x, 0.03, z, 10), '#e8692a'], [cil(0.06, 0.085, 0.1, x, 0.2, z, 10), '#f4f1e8']];
  const m = junta([
    ...[-2.3, 2.3].flatMap((x): Peca[] => [[cil(0.07, 0.07, 3.1, x, 0, 0, 10), '#f4f1e8'], [cx(0.5, 0.1, 0.5, x, 0, 0), '#3a3f45'], ...[0.5, 1.3, 2.1].map((y): Peca => [cil(0.073, 0.073, 0.35, x, y, 0, 10), '#e0443a'])]),
    [cx(4.7, 0.72, 0.05, 0, 2.5, 0), '#1f6f4a'],
    // a fita no chão
    [cx(1.5, 0.006, 0.08, -0.9, 0.005, 0.5).rotateY(0.25), '#f4f1e8'], [cx(0.9, 0.006, 0.08, 1.5, 0.005, 0.1).rotateY(-0.5), '#f4f1e8'],
    ...cone(-1.9, 1.3), ...cone(-2.1, 2.3), ...cone(2.2, 1.3), ...cone(2.4, 2.3),
  ]);
  const f = new THREE.Mesh(new THREE.PlaneGeometry(4.66, 0.7), new THREE.MeshLambertMaterial({ map: t }));
  f.position.set(0, 2.86, 0.03);
  m.add(f);
  return m;
}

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
  } else if (l === 'terminal') poe(mala(), 1.05, 0, 0.28, -0.2);
  else if (l === 'oficina') {
    // a roda no chão, o macaco e a caixa com a falta da chave treze
    poe(junta([
      [cil(0.3, 0.3, 0.19, -0.55, 0, 0.1, 22), '#1b1c1f'], [cil(0.17, 0.17, 0.2, -0.55, 0, 0.1, 18), '#b9bec4'], [cil(0.05, 0.05, 0.215, -0.55, 0, 0.1, 10), '#4a4f55'],
      [cx(0.5, 0.2, 0.24, 0.35, 0, 0), '#c62828'], [cx(0.5, 0.012, 0.24, 0.35, 0.2, 0), '#8a1c1c'],
      ...Array.from({ length: 6 }, (_, i): Peca => [cx(0.022, 0.012, 0.11 + i * 0.016, 0.16 + (i > 3 ? i + 1 : i) * 0.055, 0.212, 0), '#cfd4d9']),
      [cx(0.24, 0.07, 0.34, 0.95, 0, 0.1), '#2c63b8'], [cil(0.035, 0.05, 0.2, 0.95, 0.07, 0.1, 10), '#d9dde0'],
    ]), 1.5, 0, 0.35, -0.35);
  } else if (l === 'silos') {
    poe(junta([[cx(3, 0.006, 0.14, 0, 0.004, 0), '#f4f1e8'], [cx(0.34, 0.01, 0.3, 0.9, 0.006, 0.4).rotateY(0.3), '#e0443a']]), 0, 0, 0.9);
  } else if (l === 'chegada') poe(portico(), 0, 0, -5);
  else if (l === 'campinho') poe(junta([[bola(0.11, 0, 0.11, 0, 14), '#f4f1e8'], [cil(0.045, 0.05, 0.16, 0.5, 0, -0.1), '#6a3f8a'], [cil(0.045, 0.05, 0.16, 0.62, 0, 0.05), '#6a3f8a'], [cil(0.004, 0.004, 0.24, 0.51, 0, -0.1, 5), '#f2c12e'], [cil(0.004, 0.004, 0.24, 0.63, 0, 0.05, 5), '#f2c12e']]), 1.2, 0.01, -0.3);
  else if (l === 'cachoeira') poe(junta([[cx(1.1, 0.012, 0.6, 0, 0, 0), '#d8402f'], [cx(1.1, 0.014, 0.08, 0, 0, -0.18), '#f4f1e8'], [cx(1.1, 0.014, 0.08, 0, 0, 0.18), '#f4f1e8'], [cx(0.1, 0.05, 0.25, 0.3, 0.014, 0.05), '#f4f4f0'], [cx(0.1, 0.05, 0.25, 0.44, 0.014, 0.02), '#f4f4f0']]), 1.5, 0.02, 0.1, 0.4);
  else if (l === 'lagoa') {
    poe(junta([[cil(0.05, 0.055, 0.2, 0, 0, 0), '#3f6f8a'], [cil(0.035, 0.05, 0.05, 0, 0.2, 0), '#e8e8e4'], [cil(0.035, 0.028, 0.07, 0.15, 0, 0.05), '#f2f2ee'], [cil(0.035, 0.028, 0.07, 0.12, 0, -0.11), '#f2f2ee']]), 1.35, 0.02, -0.3);
  }
}
