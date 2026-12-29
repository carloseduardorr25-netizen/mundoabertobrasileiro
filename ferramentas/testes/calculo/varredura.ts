// Raios ao longo de todas as ruas da cidade (pista e calçada, em três alturas): onde a física segura
// alguma coisa tem de haver um desenho perto. Serve no Node (paredes.ts) e no jogo aberto (paredes-jogo.ts).
import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { Physics } from '../../../src/core/Physics';
import type { City } from '../../../src/world/city/City';
import type { CityData } from '../../../src/world/city/CityData';
import { Desenho } from './desenho';

/** Até onde (m) o desenho pode estar da batida. */
const PERTO = 0.25;
interface Raio { x: number; z: number; X: number; Z: number; rua: string }
export type Achado = { x: number; y: number; z: number; rua: string; oque: string; n: number; h: number };

/** Os raios de cada bloco da cidade, e quantos metros de rua eles cobrem. */
export function raiosDasRuas(city: City, data: CityData): { casas: Map<string, Raio[]>; metros: number } {
  const casas = new Map<string, Raio[]>();
  const pt = { x: 0, z: 0, dx: 0, dz: 0 };
  let metros = 0;
  for (const v of data.vias) {
    const comp = v.s[v.s.length - 1];
    const meia = Math.max(v.largura, v.pista) / 2 - 0.3;
    const n = Math.max(2, Math.round((2 * meia) / 0.6));
    metros += comp;
    for (let k = 0; k <= n; k++) {
      const o = -meia + (2 * meia * k) / n;
      let antes: { x: number; z: number } | null = null;
      for (let s = 0; s <= comp; s += 1) {
        data.viaPoint(v, s, pt);
        const p = { x: pt.x + pt.dz * o, z: pt.z - pt.dx * o };
        if (antes) {
          const ch = city.blockKeyAt(p.x, p.z);
          if (ch) (casas.get(ch) ?? casas.set(ch, []).get(ch)!).push({ x: antes.x, z: antes.z, X: p.x, Z: p.z, rua: v.id });
        }
        antes = p;
      }
    }
  }
  return { casas, metros };
}

/** Meio de um bloco. */
export function meioDoBloco(data: CityData, ch: string): [number, number] {
  const [bx, bz] = ch.split(',').map(Number);
  return [(bx + 0.5) * data.blockSize - data.ox, (bz + 0.5) * data.blockSize - data.oz];
}

/** Malhas que não são dos blocos da cidade (pontes, lagoa, lojas, vitrines...). */
export function deFora(city: City, scene: THREE.Object3D, serve: (o: THREE.Object3D) => boolean = () => true): THREE.Object3D[] {
  const b = new Set<unknown>([...city.blocks.values()].flatMap((q) => [q.terrain, q.surface, q.props, q.leaves, q.placas, q.wires, ...q.pedacos.map((p) => p.mesh)]));
  const out: THREE.Object3D[] = [];
  scene.traverse((o) => void ((o as THREE.Mesh).isMesh && !(o as THREE.BatchedMesh).isBatchedMesh && !b.has(o) && serve(o) && out.push(o)));
  return out;
}

export const conta = { raios: 0, batidas: 0 };
/** Solta os raios de um bloco (já carregado). `ignora`: colisores conferidos de outro jeito. */
export function varre(raios: Raio[], city: City, data: CityData, physics: Physics, fixos: Desenho, achados: Achado[], ignora: (c: RAPIER.Collider) => boolean = () => false): void {
  const { R, world } = physics;
  const altura = (x: number, z: number) => Math.max(data.heightAt(x, z), city.pisoDesenhado(x, z));
  if (!raios.length) return;
  const desenho = new Desenho(city, [], { x: raios[0].x, z: raios[0].z, raio: data.blockSize * 1.6 });
  for (const r of raios) {
    const y0 = altura(r.x, r.z);
    const y1 = altura(r.X, r.Z);
    for (const h of [0.35, 0.75, 1.3]) {
      const d = { x: r.X - r.x, y: y1 - y0, z: r.Z - r.z };
      const hit = world.castRayAndGetNormal(new R.Ray({ x: r.x, y: y0 + h, z: r.z }, d), 1, true, R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, (c) => c.isEnabled() && !ignora(c));
      conta.raios++;
      if (!hit || Math.abs(hit.normal.y) > 0.6) continue;
      conta.batidas++;
      const t = hit.timeOfImpact;
      const p = new THREE.Vector3(r.x + d.x * t, y0 + h + d.y * t, r.z + d.z * t);
      if (desenho.perto(p, PERTO) || fixos.perto(p, PERTO)) continue;
      const c = hit.collider;
      // (já estava dentro dela: a face por onde entrou foi conferida no raio de trás)
      if (t < 1e-4) continue;
      const ja = achados.find((a) => Math.hypot(a.x - p.x, a.z - p.z) < 1.5);
      if (ja) {
        ja.n++;
        continue;
      }
      const tr = c.translation();
      const s = c.shape as unknown as { type: number; halfExtents?: { x: number; y: number; z: number }; radius?: number; halfHeight?: number };
      achados.push({ x: p.x, y: p.y, z: p.z, rua: r.rua, h, n: 1, oque: s.halfExtents ? `caixa ${[s.halfExtents.x, s.halfExtents.y, s.halfExtents.z].map((q) => q.toFixed(2)).join(' ')} em ${tr.x.toFixed(1)},${tr.y.toFixed(1)},${tr.z.toFixed(1)}` : s.radius ? `cilindro ${s.radius.toFixed(2)}` : `malha ${s.type}` });
    }
  }
}
