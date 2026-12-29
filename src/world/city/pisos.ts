import type * as THREE from 'three';

/**
 * Altura do que está desenhado no chão. As ruas são desenhadas uns centímetros acima do relevo da
 * física (senão o chão furaria o asfalto): quem encosta na rua, como os pneus, precisa da altura do desenho.
 */

/** Lado da casa da grade que acha os triângulos (m). */
const CASA = 4;

/** Os triângulos deitados de uma malha de chão, achados pelo lugar. */
export class Piso {
  private pos: ArrayLike<number>;
  private idx: ArrayLike<number>;
  private x0: number;
  private z0: number;
  private nx: number;
  private nz: number;
  /** Onde começa a lista de cada casa, e as listas (o primeiro índice de cada triângulo), uma atrás da outra. */
  private ini: Uint32Array;
  private lista: Uint32Array;

  constructor(g: THREE.BufferGeometry) {
    const pos = (this.pos = g.attributes.position.array);
    const idx = (this.idx = g.index!.array);
    const c = g.boundingBox!;
    this.x0 = c.min.x;
    this.z0 = c.min.z;
    const nx = (this.nx = Math.floor((c.max.x - c.min.x) / CASA) + 1);
    this.nz = Math.floor((c.max.z - c.min.z) / CASA) + 1;
    const ini = (this.ini = new Uint32Array(nx * this.nz + 1));
    // duas passadas: conta quantos há em cada casa e depois guarda
    let lista = new Uint32Array(0);
    for (const guarda of [false, true]) {
      for (let t = 0; t < idx.length; t += 3) {
        const a = idx[t] * 3;
        const b = idx[t + 1] * 3;
        const d = idx[t + 2] * 3;
        const [ax, az, bx, bz, dx, dz] = [pos[a], pos[a + 2], pos[b], pos[b + 2], pos[d], pos[d + 2]];
        // (os de pé, como a lateral do meio-fio, não são chão)
        if (Math.abs((bx - ax) * (dz - az) - (dx - ax) * (bz - az)) < 1e-4) continue;
        const j0 = this.casa(Math.min(ax, bx, dx) - this.x0);
        const j1 = this.casa(Math.max(ax, bx, dx) - this.x0);
        const i0 = this.casa(Math.min(az, bz, dz) - this.z0);
        const i1 = this.casa(Math.max(az, bz, dz) - this.z0);
        for (let i = i0; i <= i1; i++) {
          for (let j = j0; j <= j1; j++) {
            const k = i * nx + j;
            if (guarda) lista[--ini[k]] = t;
            else ini[k]++;
          }
        }
      }
      if (guarda) break;
      for (let k = 1; k < ini.length; k++) ini[k] += ini[k - 1];
      lista = new Uint32Array(ini[ini.length - 1]);
    }
    this.lista = lista;
  }

  private casa(v: number): number {
    return Math.floor(v / CASA);
  }

  /** A maior altura desenhada em (x, z) que não passe de `teto` (-Infinity = nada desenhado ali). */
  altura(x: number, z: number, teto: number): number {
    let alto = -Infinity;
    const j = this.casa(x - this.x0);
    const i = this.casa(z - this.z0);
    if (i < 0 || j < 0 || i >= this.nz || j >= this.nx) return alto;
    const { pos, idx, lista, ini } = this;
    const k = i * this.nx + j;
    for (let n = ini[k]; n < ini[k + 1]; n++) {
      const t = lista[n];
      const a = idx[t] * 3;
      const b = idx[t + 1] * 3;
      const c = idx[t + 2] * 3;
      const ax = pos[a];
      const az = pos[a + 2];
      const ux = pos[b] - ax;
      const uz = pos[b + 2] - az;
      const vx = pos[c] - ax;
      const vz = pos[c + 2] - az;
      const det = ux * vz - vx * uz;
      const p = ((x - ax) * vz - vx * (z - az)) / det;
      const q = (ux * (z - az) - (x - ax) * uz) / det;
      if (p < -1e-5 || q < -1e-5 || p + q > 1.00001) continue;
      const y = pos[a + 1] + p * (pos[b + 1] - pos[a + 1]) + q * (pos[c + 1] - pos[a + 1]);
      if (y > alto && y <= teto) alto = y;
    }
    return alto;
  }
}
