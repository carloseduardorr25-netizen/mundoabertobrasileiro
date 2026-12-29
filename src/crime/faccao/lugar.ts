import * as THREE from 'three';
import type { Planta } from '../../world/servicos/Planta';
import type { Crime } from '../Crime';

type P2 = { x: number; z: number };

/** Cabe uma pessoa em pé aqui (pés em `y`)? Quem joga não conta. */
function cabe(c: Crime, x: number, y: number, z: number): boolean {
  const { b, player } = c.ctx;
  const { R, world } = b.physics;
  return !world.intersectionWithShape({ x, y: y + 0.95, z }, { x: 0, y: 0, z: 0, w: 1 }, new R.Capsule(0.5, 0.3), R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, player.collider, undefined, (k) => k.isEnabled());
}

/** Um ponto da rua entre `de` e `ate` metros de `p`, livre e com o caminho aberto até ele. `vista`: pode ser à vista de quem joga. */
export function pontoLivre(c: Crime, p: P2, de: number, ate: number, vista = false): P2 | null {
  const { data } = c.m.city;
  const y0 = data.pisoEm(p.x, p.z);
  const giro = Math.random() * 6.283;
  for (let r = de; r <= ate; r += 0.8) for (let k = 0; k < 12; k++) {
    const a = giro + (k * Math.PI) / 6;
    const [x, z] = [p.x + Math.sin(a) * r, p.z + Math.cos(a) * r];
    const y = data.pisoEm(x, z);
    if (Math.abs(y - y0) > 1.3 || (!vista && !c.m.transito.escondido(x, z)) || !cabe(c, x, y + 0.06, z)) continue;
    if (c.policia.livre(x, y + 0.9, z, p.x, y0 + 0.9, p.z)) return { x, z };
  }
  return null;
}

/** Tamanho de cada quadradinho do chão da loja (m). */
const Q = 0.3;

/** Mais perto que isto (m), um corpo esbarra no outro. */
export const COLADO = 0.5;

/** O chão de uma loja por onde dá para andar a partir da porta: para não mandar ninguém para um canto fechado. */
export class ChaoDaLoja {
  private static feitos = new WeakMap<Planta, ChaoDaLoja>();
  static de(c: Crime, p: Planta): ChaoDaLoja {
    let q = ChaoDaLoja.feitos.get(p);
    if (!q) ChaoDaLoja.feitos.set(p, (q = new ChaoDaLoja(c, p)));
    return q;
  }
  private nx: number;
  private nz: number;
  /** Quadradinhos em que se chega andando desde a porta. */
  private chega: Uint8Array;

  private constructor(c: Crime, readonly p: Planta) {
    const { W, D } = p.o;
    this.nx = Math.floor(W / Q);
    this.nz = Math.floor(D / Q);
    const livre = new Uint8Array(this.nx * this.nz);
    for (let i = 0; i < livre.length; i++) {
      const q = this.meio(i);
      livre[i] = cabe(c, q.x, q.y + 0.03, q.z) ? 1 : 0;
    }
    this.chega = livre;
    const de = this.anda(this.maisPerto(p.em(0, 0, -0.8)), () => false);
    this.chega = livre.map((v, i) => (v && de.has(i) ? 1 : 0));
  }
  /** O meio do quadradinho `i`, no chão. */
  private meio(i: number): THREE.Vector3 {
    const { W } = this.p.o;
    return new THREE.Vector3(this.p.origem.x - W / 2 + ((i % this.nx) + 0.5) * (W / this.nx), this.p.origem.y, this.p.origem.z - (Math.floor(i / this.nx) + 0.5) * Q);
  }
  private maisPerto(p: P2): number {
    let [melhor, d] = [0, Infinity];
    for (let i = 0; i < this.chega.length; i++) {
      if (!this.chega[i]) continue;
      const q = this.meio(i);
      const e = (q.x - p.x) ** 2 + (q.z - p.z) ** 2;
      if (e < d) [melhor, d] = [i, e];
    }
    return melhor;
  }
  /** Espalha a partir de `de` até `para` valer; devolve de onde se chegou em cada quadradinho. */
  private anda(de: number, para: (i: number) => boolean, gente?: P2): Map<number, number> {
    const { nx, nz, chega } = this;
    const veio = new Map([[de, -1]]);
    const fila = [de];
    for (let k = 0; k < fila.length; k++) {
      const i = fila[k];
      if (para(i)) break;
      const [x, z] = [i % nx, Math.floor(i / nx)];
      const ok = (a: number, b: number) => a >= 0 && b >= 0 && a < nx && b < nz && !!chega[b * nx + a] && !(gente && this.colado(b * nx + a, gente));
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const j = (z + b) * nx + x + a;
        // (na diagonal, sem raspar na quina)
        if (!ok(x + a, z + b) || veio.has(j) || (a && b && !(ok(x + a, z) && ok(x, z + b)))) continue;
        veio.set(j, i);
        fila.push(j);
      }
    }
    return veio;
  }

  /** Este quadradinho encosta em quem está em `p`? */
  colado(i: number, p: P2): boolean {
    const q = this.meio(i);
    return Math.hypot(q.x - p.x, q.z - p.z) < COLADO;
  }

  /** O lugar livre mais perto deste ponto. */
  perto(p: P2): THREE.Vector3 {
    return this.meio(this.maisPerto(p));
  }
  /** O caminho andando de um ponto a outro, desviando dos móveis e de quem está parado em `gente` (vazio: não dá para passar). */
  caminho(de: P2, ate: P2, gente?: P2): THREE.Vector3[] {
    const [a, b] = [this.maisPerto(de), this.maisPerto(ate)];
    const veio = this.anda(a, (i) => i === b, gente);
    if (gente && !veio.has(b)) return [];
    const l: THREE.Vector3[] = [];
    for (let i = veio.has(b) ? b : a; i >= 0; i = veio.get(i)!) l.unshift(this.meio(i));
    return l;
  }
  /** `n` lugares na frente do balcão, longe uns dos outros e de `eu`. */
  cantos(n: number, eu: THREE.Vector3): THREE.Vector3[] {
    const livres: THREE.Vector3[] = [];
    const { z } = this.p.origem;
    for (let i = 0; i < this.chega.length; i++) {
      if (!this.chega[i]) continue;
      const q = this.meio(i);
      if (q.z < z - 1.5 && q.z > z - this.p.o.D * 0.56) livres.push(q);
    }
    const l: THREE.Vector3[] = [];
    while (l.length < n && livres.length) {
      const de = l.length ? l : [eu];
      const falta = (q: THREE.Vector3) => Math.min(...de.map((o) => o.distanceTo(q)));
      livres.sort((a, b) => falta(b) - falta(a));
      l.push(livres.shift()!);
    }
    return l;
  }
}
