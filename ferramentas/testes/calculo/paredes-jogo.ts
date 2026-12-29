// O mesmo que paredes.ts, dentro do jogo aberto: lojas, postos, feira, trânsito e tudo o que não é do
// mapa. Vira `window.__paredes`; quem abre é o paredes.cjs.
import type RAPIER from '@dimforge/rapier3d-compat';
import type * as THREE from 'three';
import type { Physics } from '../../../src/core/Physics';
import type { Transito } from '../../../src/vehicles/Transito';
import type { Garage } from '../../../src/vehicles/Vehicle';
import type { City } from '../../../src/world/city/City';
import type { CityData } from '../../../src/world/city/CityData';
import { Desenho } from './desenho';
import { deFora, meioDoBloco, raiosDasRuas, varre, type Achado } from './varredura';

interface Jogo {
  city: City;
  cityData: CityData;
  physics: Physics;
  scene: THREE.Scene;
  traffic: Transito;
  garage: Garage;
  player: { position: THREE.Vector3; body: RAPIER.RigidBody };
}
const g = (window as unknown as { __game: Jogo }).__game;
const { casas } = raiosDasRuas(g.city, g.cityData);
const vista = (o: THREE.Object3D | null): boolean => !o || (o.visible && vista(o.parent));

(window as unknown as { __paredes: unknown }).__paredes = {
  blocos: [...casas.keys()].map((k) => [k, ...meioDoBloco(g.cityData, k)]),
  /** Bloco já carregado, com o jogo parado nele: o que segura sem ter desenho. */
  varre(ch: string): Achado[] {
    const achados: Achado[] = [];
    const [x, z] = meioDoBloco(g.cityData, ch);
    for (let i = 0; i < 40; i++) g.city.update(x, z);
    g.city.prime(x, z);
    g.physics.step();
    const B = g.cityData.blockSize;
    // só o que é desenhado agora por perto (o que está escondido não conta como desenho)
    const fixos = deFora(g.city, g.scene, (o) => {
      const m = o as THREE.Mesh;
      if (!vista(m) || (m.material as THREE.Material).visible === false) return false;
      if ((m as THREE.InstancedMesh).isInstancedMesh) return true;
      m.geometry.boundingSphere ?? m.geometry.computeBoundingSphere();
      m.updateWorldMatrix(true, false);
      const s = m.geometry.boundingSphere!.clone().applyMatrix4(m.matrixWorld);
      return Math.hypot(s.center.x - x, s.center.z - z) < s.radius + B;
    });
    varre(casas.get(ch)!, g.city, g.cityData, g.physics, new Desenho(null, fixos, { x, z, raio: B * 1.6 }), achados, (c) => !!c.parent());
    return achados;
  },
  /** Corpos sólidos soltos (carros, gente) sem dono desenhado no lugar deles. */
  fantasmas(): string[] {
    const { traffic, garage } = g;
    const donos: { x: number; z: number }[] = [
      g.player.position,
      ...traffic.cars.map((c) => c.group.position),
      ...traffic.estacionados.map((e) => e.onde),
      ...garage.list.map((v) => v.position),
      ...garage.list.flatMap((v) => (v.reboque ? [v.reboque.body.translation()] : [])),
    ];
    // (os da polícia e dos fregueses: o grupo desenhado mais perto)
    g.scene.traverse((o) => void ((o as THREE.Group).isGroup && vista(o) && donos.push(o.position)));
    const out: string[] = [];
    g.physics.world.bodies.forEach((b) => {
      if (!b.isEnabled()) return;
      const p = b.translation();
      if (p.y < -60) return;
      let solido = false;
      for (let i = 0; i < b.numColliders(); i++) solido ||= b.collider(i).isEnabled() && !b.collider(i).isSensor();
      if (solido && !donos.some((d) => Math.hypot(d.x - p.x, d.z - p.z) < 2.5)) out.push(`${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}`);
    });
    return out;
  },
};
