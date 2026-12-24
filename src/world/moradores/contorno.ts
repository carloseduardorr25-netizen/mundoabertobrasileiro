import { pointInRings, type CityData, type Roundabout } from '../city/CityData';

/** Até quantos metros além da roda o caminho acompanha a calçada dos braços. */
const ALEM = 15;
/** A quanto da beira do meio-fio se anda. */
const BEIRA = 0.85;

/** Calçada que liga dois braços vizinhos de uma rotatória, de um até o outro, em volta da roda. */
export interface Contorno {
  rot: Roundabout;
  x: number[];
  z: number[];
}

const guardados = new WeakMap<Roundabout, Contorno[]>();

/** Os caminhos a pé em volta da rotatória: só por cima da calçada, sem atravessar rua nenhuma. */
export function contornos(d: CityData, rot: Roundabout): Contorno[] {
  const tem = guardados.get(rot);
  if (tem) return tem;
  const l: Contorno[] = [];
  let c: Contorno | null = null;
  let antes = 0;
  const N = 240;
  // só as calçadas daqui de perto, cada uma com a caixa dela
  const R = rot.ro + ALEM + 2;
  const perto: { a: Parameters<typeof pointInRings>[0]; x0: number; x1: number; z0: number; z1: number }[] = [];
  for (const { bx, bz } of d.blocksNear(rot.x, rot.z, R)) {
    for (const { rings } of d.blocks.get(`${bx},${bz}`)?.sidewalks ?? []) {
      const o = rings[0];
      let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
      for (let i = 0; i < o.length; i += 2) {
        [x0, x1] = [Math.min(x0, o[i]), Math.max(x1, o[i])];
        [z0, z1] = [Math.min(z0, o[i + 1]), Math.max(z1, o[i + 1])];
      }
      if (x1 > rot.x - R && x0 < rot.x + R && z1 > rot.z - R && z0 < rot.z + R) perto.push({ a: rings, x0, x1, z0, z1 });
    }
  }
  const naCalcada = (x: number, z: number) => perto.some((q) => x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1 && pointInRings(q.a, x, z));
  const cabe = (x: number, z: number, ca: number, sa: number) => naCalcada(x, z) && naCalcada(x + ca * 0.45, z + sa * 0.45) && !d.onCarriageway(x, z);
  // começa em cima de um braço, onde não há calçada
  const a0 = rot.arms[0]?.ang ?? 0;
  for (let k = 0; k <= N; k++) {
    const a = a0 + (k / N) * Math.PI * 2;
    const [ca, sa] = [Math.cos(a), Math.sin(a)];
    let r = rot.ro - 1;
    while (r < rot.ro + ALEM && !naCalcada(rot.x + ca * r, rot.z + sa * r)) r += 0.25;
    r += BEIRA;
    const [x, z] = [rot.x + ca * r, rot.z + sa * r];
    if (r >= rot.ro + ALEM || !cabe(x, z, ca, sa)) {
      c = null;
      continue;
    }
    // (de um raio para o outro a beira pula: é a boca de uma rua, começa outro pedaço)
    if (!c || Math.abs(r - antes) > 4) l.push((c = { rot, x: [], z: [] }));
    c.x.push(x);
    c.z.push(z);
    antes = r;
  }
  const bons = l.filter((q) => q.x.length > 4);
  guardados.set(rot, bons);
  return bons;
}

/** O ponto do contorno mais perto de quem vem chegando (até `ate` metros). */
export function pega(l: Contorno[], x: number, z: number, ate: number): { c: Contorno; k: number } | null {
  let acho: { c: Contorno; k: number } | null = null;
  for (const c of l) {
    for (let k = 0; k < c.x.length; k++) {
      const q = Math.hypot(c.x[k] - x, c.z[k] - z);
      if (q < ate) {
        ate = q;
        acho = { c, k };
      }
    }
  }
  return acho;
}
