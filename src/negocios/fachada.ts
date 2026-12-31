import * as THREE from 'three';
import type { Servico } from '../world/servicos/dados';
import { signTexture } from '../world/textures';

/** O letreiro do lava-jato, em cima das portas. */
export function LOJAS_DE_FORA(s: Servico): { o: THREE.Object3D; x: number; z: number }[] {
  if (!s.portas.length) return [];
  const p = s.portas[0];
  const meio = s.portas.reduce((a, q) => ({ x: a.x + q.x / s.portas.length, z: a.z + q.z / s.portas.length }), { x: 0, z: 0 });
  const [c, n] = [Math.cos(p.ang), Math.sin(p.ang)];
  const g = new THREE.Group();
  const placa = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.25), new THREE.MeshLambertMaterial({ map: signTexture('LAVA-JATO ESPUMA', '#1f86b8', '#ffffff', 'LAVAGEM · CERA · POLIMENTO') }));
  const caixa = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.42, 0.12), new THREE.MeshLambertMaterial({ color: '#e8f4f8' }));
  caixa.position.z = -0.07;
  g.add(placa, caixa);
  g.position.set(meio.x + c * 0.45, p.y + p.altura + 0.85, meio.z + n * 0.45);
  g.rotation.y = Math.PI / 2 - p.ang;
  return [{ o: g, x: meio.x, z: meio.z }];
}
