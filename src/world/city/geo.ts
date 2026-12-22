import * as THREE from 'three';
import { LAYER, TILE, type LayerName } from './layers';
import { guarda } from './malha';

/**
 * Peças para montar o chão da cidade (ruas, calçadas, pontes, píeres): vértices compactos (28 bytes)
 * com a camada da textura de cada um, e os triângulos para a física.
 */

export type P3 = [number, number, number];

export class Geo {
  private pos = new Float32Array(1024 * 3);
  private nor = new Int8Array(1024 * 4);
  /** Cor (ver `guarda`) e, no quarto byte, a camada da textura. */
  private cor = new Uint8Array(1024 * 4);
  private uv = new Float32Array(1024 * 2);
  private cap = 1024;
  private n = 0;
  i: number[] = [];
  /** Triângulos que só aparecem de perto (lateral do meio-fio, saia das placas): vão no fim da lista. */
  private perto: number[] = [];

  get count(): number {
    return this.n;
  }

  private cresce(): void {
    const cap = this.cap * 2;
    const troca = <T extends Float32Array | Int8Array | Uint8Array>(novo: T, velho: T): T => {
      novo.set(velho);
      return novo;
    };
    this.pos = troca(new Float32Array(cap * 3), this.pos);
    this.nor = troca(new Int8Array(cap * 4), this.nor);
    this.cor = troca(new Uint8Array(cap * 4), this.cor);
    this.uv = troca(new Float32Array(cap * 2), this.uv);
    this.cap = cap;
  }

  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, r: number, g: number, b: number, u: number, w: number, layer: number): number {
    if (this.n === this.cap) this.cresce();
    const k = this.n++;
    this.pos[k * 3] = x;
    this.pos[k * 3 + 1] = y;
    this.pos[k * 3 + 2] = z;
    this.nor[k * 4] = nx * 127;
    this.nor[k * 4 + 1] = ny * 127;
    this.nor[k * 4 + 2] = nz * 127;
    this.cor[k * 4] = guarda(r);
    this.cor[k * 4 + 1] = guarda(g);
    this.cor[k * 4 + 2] = guarda(b);
    this.cor[k * 4 + 3] = layer;
    this.uv[k * 2] = u;
    this.uv[k * 2 + 1] = w;
    return k;
  }

  t(a: number, b: number, c: number): void {
    this.i.push(a, b, c);
  }

  /** Triângulo que some de longe. */
  tPerto(a: number, b: number, c: number): void {
    this.perto.push(a, b, c);
  }

  /** A malha pronta; `userData.longe` diz quantos índices bastam quando ela está longe. */
  geometry(): THREE.BufferGeometry | null {
    const longe = this.i.length;
    if (!longe) return null;
    for (const k of this.perto) this.i.push(k);
    this.perto.length = 0;
    const n = this.n;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, n * 4), 4, true));
    g.setAttribute('color', new THREE.BufferAttribute(this.cor.slice(0, n * 4), 4, true));
    g.setAttribute('uvL', new THREE.BufferAttribute(this.uv.slice(0, n * 2), 2));
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1));
    g.computeBoundingBox();
    g.boundingSphere = g.boundingBox!.getBoundingSphere(new THREE.Sphere());
    g.userData.longe = longe;
    return g;
  }
}

/** Triângulos (posições e índices) para o colisor das calçadas. */
export class Solid {
  v: number[] = [];
  i: number[] = [];
  add(x: number, y: number, z: number): number {
    this.v.push(x, y, z);
    return this.v.length / 3 - 1;
  }
}

/**
 * Monta peças retas (paredes, caixas) com normal de face: cada quadrilátero vai para a malha e,
 * se houver, para o colisor.
 */
export class Mason {
  /** Com `perto`, as peças somem de longe (ver `Geo.tPerto`). */
  constructor(
    private g: Geo,
    private solid: Solid | null,
    private perto = false,
  ) {}

  /** Quadrilátero p0-p1-p2-p3 (anti-horário visto de fora), textura `T` m por repetição. */
  quad(p0: P3, p1: P3, p2: P3, p3: P3, layer: LayerName, col: THREE.Color, collide = true): void {
    const ux = p1[0] - p0[0];
    const uy = p1[1] - p0[1];
    const uz = p1[2] - p0[2];
    const vx = p3[0] - p0[0];
    const vy = p3[1] - p0[1];
    const vz = p3[2] - p0[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz);
    if (nl < 1e-9) return;
    nx /= nl;
    ny /= nl;
    nz /= nl;
    const T = TILE[layer];
    const L = LAYER[layer];
    const lu = Math.hypot(ux, uy, uz) / T;
    const lv = Math.hypot(vx, vy, vz) / T;
    const g = this.g;
    const a = g.v(p0[0], p0[1], p0[2], nx, ny, nz, col.r, col.g, col.b, 0, 0, L);
    const b = g.v(p1[0], p1[1], p1[2], nx, ny, nz, col.r, col.g, col.b, lu, 0, L);
    const c = g.v(p2[0], p2[1], p2[2], nx, ny, nz, col.r, col.g, col.b, lu, lv, L);
    const d = g.v(p3[0], p3[1], p3[2], nx, ny, nz, col.r, col.g, col.b, 0, lv, L);
    if (this.perto) {
      g.tPerto(a, b, c);
      g.tPerto(a, c, d);
    } else {
      g.t(a, b, c);
      g.t(a, c, d);
    }
    if (this.solid && collide) {
      const s = this.solid;
      const sa = s.add(...p0);
      const sb = s.add(...p1);
      const sc = s.add(...p2);
      const sd = s.add(...p3);
      s.i.push(sa, sb, sc, sa, sc, sd);
    }
  }

  /**
   * Caixa orientada: centro (x, z), base e topo em y, meias medidas ao longo de `u` (unitário, no
   * plano) e da perpendicular a ele. Sem a face de baixo.
   */
  box(x: number, z: number, y0: number, y1: number, ux: number, uz: number, hu: number, hv: number, layer: LayerName, col: THREE.Color): void {
    const vx = -uz;
    const vz = ux;
    const c = (su: number, sv: number, y: number): P3 => [x + ux * hu * su + vx * hv * sv, y, z + uz * hu * su + vz * hv * sv];
    const corners: [number, number][] = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    // a ordem (u, v) gira de u para v; as paredes ficam com a face para fora pelo sinal da área
    for (let k = 0; k < 4; k++) {
      const [a1, b1] = corners[k];
      const [a2, b2] = corners[(k + 1) % 4];
      const p0 = c(a1, b1, y0);
      const p1 = c(a2, b2, y0);
      this.wall(p0, p1, y0, y1, x, z, layer, col);
    }
    const t0 = c(-1, -1, y1);
    const t1 = c(1, -1, y1);
    const t2 = c(1, 1, y1);
    const t3 = c(-1, 1, y1);
    this.up(t0, t1, t2, t3, layer, col);
  }

  /** Parede vertical de p0 a p1 (no chão em y0, topo em y1), virada para longe de (cx, cz). */
  wall(p0: P3, p1: P3, y0: number, y1: number, cx: number, cz: number, layer: LayerName, col: THREE.Color): void {
    const a: P3 = [p0[0], y0, p0[2]];
    const b: P3 = [p1[0], y0, p1[2]];
    const c: P3 = [p1[0], y1, p1[2]];
    const d: P3 = [p0[0], y1, p0[2]];
    this.face(a, b, c, d, (p0[0] + p1[0]) / 2 - cx, (p0[2] + p1[2]) / 2 - cz, layer, col);
  }

  /** Quadrilátero com a face para o lado (ox, oz) no plano (acerta a ordem sozinho). */
  face(p0: P3, p1: P3, p2: P3, p3: P3, ox: number, oz: number, layer: LayerName, col: THREE.Color, collide = true): void {
    const ux = p1[0] - p0[0];
    const uy = p1[1] - p0[1];
    const uz = p1[2] - p0[2];
    const vx = p3[0] - p0[0];
    const vy = p3[1] - p0[1];
    const vz = p3[2] - p0[2];
    const nx = uy * vz - uz * vy;
    const nz = ux * vy - uy * vx;
    if (nx * ox + nz * oz >= 0) this.quad(p0, p1, p2, p3, layer, col, collide);
    else this.quad(p0, p3, p2, p1, layer, col, collide);
  }

  /** Quadrilátero com a face para cima (ou para baixo, com `down`); acerta a ordem sozinho. */
  up(p0: P3, p1: P3, p2: P3, p3: P3, layer: LayerName, col: THREE.Color, collide = true, down = false): void {
    const cross = (p1[0] - p0[0]) * (p3[2] - p0[2]) - (p1[2] - p0[2]) * (p3[0] - p0[0]);
    if (cross < 0 !== down) this.quad(p0, p1, p2, p3, layer, col, collide);
    else this.quad(p0, p3, p2, p1, layer, col, collide);
  }

  /** Retângulo deitado na altura y (x0, z0) a (x1, z1), virado para cima. */
  piso(x0: number, z0: number, x1: number, z1: number, y: number, layer: LayerName, col: THREE.Color): void {
    this.up([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], layer, col, false);
  }
}
