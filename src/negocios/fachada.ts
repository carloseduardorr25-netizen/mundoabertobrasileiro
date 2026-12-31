import * as THREE from 'three';
import type { Servico } from '../world/servicos/dados';
import { signTexture } from '../world/textures';

/** O letreiro de uma loja, em cima das portas (`larg`: largura da chapa atrás do nome; `desce`: quanto ela tapa para baixo; `lado`: o nome fora do meio; m). */
export function letreiroDaLoja(s: Servico, texto: [nome: string, fundo: string, letra: string, embaixo: string], moldura: string, { larg = 5.8, sai = 0.45, sobe = 0.85, desce = 0, lado = 0 } = {}): { o: THREE.Object3D; x: number; z: number }[] {
  if (!s.portas.length) return [];
  const p = s.portas[0];
  const meio = s.portas.reduce((a, q) => ({ x: a.x + q.x / s.portas.length, z: a.z + q.z / s.portas.length }), { x: 0, z: 0 });
  const [c, n] = [Math.cos(p.ang), Math.sin(p.ang)];
  const g = new THREE.Group();
  const placa = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.25), new THREE.MeshLambertMaterial({ map: signTexture(...texto) }));
  const caixa = new THREE.Mesh(new THREE.BoxGeometry(larg, 1.42 + desce, 0.12), new THREE.MeshLambertMaterial({ color: moldura }));
  caixa.position.set(0, -desce / 2, -0.07);
  placa.position.x = lado;
  g.add(placa, caixa);
  g.position.set(meio.x + c * sai, p.y + p.altura + sobe, meio.z + n * sai);
  g.rotation.y = Math.PI / 2 - p.ang;
  return [{ o: g, x: meio.x, z: meio.z }];
}
