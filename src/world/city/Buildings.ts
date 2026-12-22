import * as THREE from 'three';

/**
 * Casas, árvores, postes, fios e muros de um bloco da cidade (entrega 2).
 *
 * Tudo vem pronto do gerador (ferramentas/mapa/casas.py): cada casa é um retângulo virado para a
 * rua, com o piso na altura da calçada e a base descendo até o chão mais baixo embaixo dela (o
 * platô com muro de arrimo). Aqui só se monta a geometria: as paredes com a cor de cada andar, o
 * telhado do tipo certo, a porta, as janelas e o portão na fachada. O bloco inteiro (casas, árvores
 * e postes) vira uma malha só, com cor por vértice; os fios são linhas.
 *
 * O atributo `glow` marca o que acende à noite: 1 = lâmpada de poste, 2 = janela com luz.
 */

export interface PropTable {
  telhados: string[];
  fachadas: string[];
  especies: string[];
  postes: string[];
  fios: string[];
  cores: string[];
}

export interface PropSource {
  casas?: number[];
  arvores?: number[];
  postes?: number[];
  fios?: number[];
  muros?: number[];
}

export interface PropColliders {
  /** Caixas: cx, cy, cz, meia largura em x, y e z (no referencial da casa) e o ângulo em torno de y. */
  boxes: number[];
  /** Cilindros em pé: x, y do meio, z, raio, meia altura. */
  cyl: number[];
}

/** Pedaço de 1/4 de bloco com os detalhes miúdos (janelas, portas, letreiros e postes): só aparece de perto. */
export interface DetailTile {
  geo: THREE.BufferGeometry;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

export interface BlockProps {
  mesh: THREE.BufferGeometry | null;
  details: DetailTile[];
  wires: THREE.BufferGeometry | null;
  /** Poças de luz embaixo das lâmpadas (só aparecem à noite). */
  pools: THREE.BufferGeometry | null;
  colliders: PropColliders;
  /** Quantas casas, árvores e postes (depuração). */
  counts: { casas: number; arvores: number; postes: number };
}

type HeightFn = (x: number, z: number) => number;
type V3 = [number, number, number];

/** Campos de uma casa no arquivo (ver casas.py). */
const REC = 18;
// telhados
const T_LAJE = 0;
const T_DUAS = 1;
const T_DUAS_LADO = 2;
const T_QUATRO = 3;
const T_MEIA = 4;
const T_PLATIBANDA = 5;
const T_ARCO = 6;
const T_PALHA = 7;
const T_TORRE = 8;
const T_COBERTURA = 9;
// fachadas
const F_CASA = 0;
const F_GARAGEM = 1;
const F_COMERCIO = 2;
const F_PORTAO = 3;
const F_GALPAO = 4;
const F_PREDIO = 5;
const F_VITRINE = 7;
const F_IGREJA = 8;
const F_POSTO = 9;
// bits
const B_CAIXA = 1;
const B_LOJA = 2;
const B_PEDRA = 4;
const B_LADOS = 8;
const B_EMPENA = 16;

/** Afasta da parede o que é pintado nela (porta, janela), para não piscar. */
const EPS = 0.07;
const PARAPEITO = 0.8;

const C = (hex: string) => new THREE.Color(hex);
const COL = {
  vidro: C('#28343c'),
  vidroLoja: C('#3e4c56'),
  aco: C('#8a9095'),
  galpao: C('#79818a'),
  madeira: C('#5b3f2c'),
  tijolo: C('#a95c3c'),
  pedra: C('#8f877a'),
  caixa: C('#2f6db5'),
  caixaTopo: C('#4583c9'),
  tronco: C('#6b5139'),
  troncoPalma: C('#8a7458'),
  troncoImperial: C('#bdb6a6'),
  concreto: C('#b8b4aa'),
  concretoEscuro: C('#8f8c84'),
  ferro: C('#2f3a35'),
  poste_madeira: C('#6b4f35'),
  trafo: C('#8c9497'),
  lampada: C('#e8e2c8'),
  bomba: C('#d23b2f'),
};

/** Copa de cada espécie: cores e forma. */
interface Especie {
  copa: THREE.Color[];
  tipo: 'redonda' | 'camadas' | 'larga' | 'palma' | 'leque' | 'bananeira' | 'moita';
  /** Altura do tronco (fração da altura) e raios da copa (frações). */
  tronco: number;
  rx: number;
  ry: number;
  raioTronco: number;
}
const ESPECIES: Record<string, Especie> = {
  oiti: { copa: [C('#2f5d2a'), C('#3a6b31')], tipo: 'redonda', tronco: 0.35, rx: 0.4, ry: 0.3, raioTronco: 0.2 },
  nim: { copa: [C('#4f7d36'), C('#5c8a3d')], tipo: 'redonda', tronco: 0.42, rx: 0.33, ry: 0.28, raioTronco: 0.17 },
  castanhola: { copa: [C('#4e7a2e'), C('#5f8a35'), C('#9a5a2c')], tipo: 'camadas', tronco: 0.45, rx: 0.46, ry: 0.11, raioTronco: 0.22 },
  cajueiro: { copa: [C('#5b7a32'), C('#68873a')], tipo: 'larga', tronco: 0.25, rx: 0.55, ry: 0.3, raioTronco: 0.2 },
  mangueira: { copa: [C('#24502a'), C('#2e5c2f')], tipo: 'redonda', tronco: 0.3, rx: 0.46, ry: 0.38, raioTronco: 0.3 },
  ficus: { copa: [C('#2d5a2c'), C('#356432')], tipo: 'redonda', tronco: 0.32, rx: 0.36, ry: 0.38, raioTronco: 0.2 },
  ipe_amarelo: { copa: [C('#e3bd22'), C('#d4a91a')], tipo: 'redonda', tronco: 0.42, rx: 0.36, ry: 0.27, raioTronco: 0.17 },
  ipe_rosa: { copa: [C('#d57ab0'), C('#c76aa2')], tipo: 'redonda', tronco: 0.42, rx: 0.36, ry: 0.27, raioTronco: 0.17 },
  coqueiro: { copa: [C('#3f8a3a'), C('#4a9442')], tipo: 'palma', tronco: 1, rx: 0.3, ry: 0, raioTronco: 0.17 },
  palmeira: { copa: [C('#4d8f3f'), C('#57994a')], tipo: 'palma', tronco: 1, rx: 0.32, ry: 0, raioTronco: 0.19 },
  palmeira_imperial: { copa: [C('#3d7f38'), C('#478a40')], tipo: 'palma', tronco: 1, rx: 0.22, ry: 0, raioTronco: 0.22 },
  carnauba: { copa: [C('#6f8f6a'), C('#7a9a72')], tipo: 'leque', tronco: 1, rx: 0.25, ry: 0, raioTronco: 0.16 },
  bananeira: { copa: [C('#83b54d'), C('#78a845')], tipo: 'bananeira', tronco: 0.4, rx: 0.4, ry: 0, raioTronco: 0.13 },
  mato: { copa: [C('#6f8a3c'), C('#7b9445')], tipo: 'moita', tronco: 0, rx: 0.6, ry: 0.4, raioTronco: 0 },
};

/** Altura dos fios de cada tipo (m sobre o chão), quantos e quanto descem no meio do vão. */
const FIOS: Record<string, { h: number; n: number; sag: number; bagunca: number }> = {
  normal: { h: 8.3, n: 3, sag: 0.55, bagunca: 0.1 },
  embolado: { h: 8.1, n: 6, sag: 0.9, bagunca: 0.55 },
  organizada: { h: 8.4, n: 3, sag: 0.4, bagunca: 0 },
  nova: { h: 8.4, n: 3, sag: 0.35, bagunca: 0 },
  rural: { h: 7.4, n: 2, sag: 0.7, bagunca: 0.05 },
  alta: { h: 10.4, n: 3, sag: 0.8, bagunca: 0 },
};

// icosaedro (copas): vértices unitários e faces no sentido anti-horário vistas de fora
const IT = (1 + Math.sqrt(5)) / 2;
const ICO_V: V3[] = (
  [
    [-1, IT, 0], [1, IT, 0], [-1, -IT, 0], [1, -IT, 0], [0, -1, IT], [0, 1, IT],
    [0, -1, -IT], [0, 1, -IT], [IT, 0, -1], [IT, 0, 1], [-IT, 0, -1], [-IT, 0, 1],
  ] as V3[]
).map(([x, y, z]) => {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l] as V3;
});
const ICO_F = [
  0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8,
  3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1,
];

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------------ construtor de malha

class PB {
  p: number[] = [];
  n: number[] = [];
  c: number[] = [];
  g: number[] = [];
  i: number[] = [];

  get count(): number {
    return this.p.length / 3;
  }

  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, col: THREE.Color, glow: number, k = 1): number {
    this.p.push(x, y, z);
    this.n.push(nx, ny, nz);
    this.c.push(col.r * k, col.g * k, col.b * k);
    this.g.push(glow);
    return this.p.length / 3 - 1;
  }

  /** Quadrilátero plano a-b-c-d. Com `out`, vira a face para esse lado se precisar. */
  quad(a: V3, b: V3, c: V3, d: V3, col: THREE.Color, glow = 0, out?: V3, k = 1): void {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    if (out && nx * out[0] + ny * out[1] + nz * out[2] < 0) {
      [b, d] = [d, b];
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    const i0 = this.vert(a[0], a[1], a[2], nx, ny, nz, col, glow, k);
    this.vert(b[0], b[1], b[2], nx, ny, nz, col, glow, k);
    this.vert(c[0], c[1], c[2], nx, ny, nz, col, glow, k);
    this.vert(d[0], d[1], d[2], nx, ny, nz, col, glow, k);
    this.i.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
  }

  tri(a: V3, b: V3, c: V3, col: THREE.Color, glow = 0, out?: V3, k = 1): void {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    if (out && nx * out[0] + ny * out[1] + nz * out[2] < 0) {
      [b, c] = [c, b];
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    const l = Math.hypot(nx, ny, nz) || 1;
    const i0 = this.vert(a[0], a[1], a[2], nx / l, ny / l, nz / l, col, glow, k);
    this.vert(b[0], b[1], b[2], nx / l, ny / l, nz / l, col, glow, k);
    this.vert(c[0], c[1], c[2], nx / l, ny / l, nz / l, col, glow, k);
    this.i.push(i0, i0 + 1, i0 + 2);
  }

  /** Quadrilátero dos dois lados (folha de palmeira). */
  quad2(a: V3, b: V3, c: V3, d: V3, col: THREE.Color, k = 1): void {
    this.quad(a, b, c, d, col, 0, undefined, k);
    this.quad(a, d, c, b, col, 0, undefined, k * 0.8);
  }

  geometry(): THREE.BufferGeometry | null {
    if (!this.i.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('glow', new THREE.Float32BufferAttribute(this.g, 1));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

/** Referencial de uma peça virada para um lado: u para a frente, v para o lado, y para cima. */
class Frame {
  ux: number;
  uz: number;
  vx: number;
  vz: number;
  constructor(
    public x: number,
    public z: number,
    ang: number,
  ) {
    this.ux = Math.cos(ang);
    this.uz = Math.sin(ang);
    this.vx = -this.uz;
    this.vz = this.ux;
  }
  P(u: number, v: number, y: number): V3 {
    return [this.x + this.ux * u + this.vx * v, y, this.z + this.uz * u + this.vz * v];
  }
  D(du: number, dv: number, dy: number): V3 {
    return [this.ux * du + this.vx * dv, dy, this.uz * du + this.vz * dv];
  }
  /** Caixa no referencial: faces de lado e de cima (sem a de baixo). */
  box(b: PB, u0: number, u1: number, v0: number, v1: number, y0: number, y1: number, side: THREE.Color, top: THREE.Color, glow = 0): void {
    const P = (u: number, v: number, y: number) => this.P(u, v, y);
    b.quad(P(u1, v1, y0), P(u1, v0, y0), P(u1, v0, y1), P(u1, v1, y1), side, glow, this.D(1, 0, 0));
    b.quad(P(u0, v0, y0), P(u0, v1, y0), P(u0, v1, y1), P(u0, v0, y1), side, glow, this.D(-1, 0, 0));
    b.quad(P(u1, v0, y0), P(u0, v0, y0), P(u0, v0, y1), P(u1, v0, y1), side, glow, this.D(0, -1, 0), 0.94);
    b.quad(P(u0, v1, y0), P(u1, v1, y0), P(u1, v1, y1), P(u0, v1, y1), side, glow, this.D(0, 1, 0), 0.94);
    b.quad(P(u1, v1, y1), P(u1, v0, y1), P(u0, v0, y1), P(u0, v1, y1), top, glow, [0, 1, 0]);
  }
}

// ------------------------------------------------------------------ casas

/** Prisma de 6 lados (caixa d'água) em pé no ponto. */
function prism6(b: PB, x: number, y: number, z: number, r: number, h: number, side: THREE.Color, top: THREE.Color): void {
  const pts: [number, number][] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    pts.push([x + Math.cos(a) * r, z + Math.sin(a) * r]);
  }
  for (let i = 0; i < 6; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[(i + 1) % 6];
    const mx = (ax + bx) / 2 - x;
    const mz = (az + bz) / 2 - z;
    b.quad([ax, y, az], [bx, y, bz], [bx, y + h, bz], [ax, y + h, az], side, 0, [mx, 0, mz]);
  }
  for (let i = 1; i < 5; i++) {
    b.tri([pts[0][0], y + h, pts[0][1]], [pts[i][0], y + h, pts[i][1]], [pts[i + 1][0], y + h, pts[i + 1][1]], top, 0, [0, 1, 0]);
  }
}

function house(b: PB, bd: PB, r: number[], k: number, ox: number, oz: number, y0: number, cols: THREE.Color[], coll: PropColliders): void {
  const x = ox + r[k] / 10;
  const z = oz + r[k + 1] / 10;
  const ang = r[k + 2] / 1000;
  const w = r[k + 3] / 10;
  const d = r[k + 4] / 10;
  const piso = r[k + 5] / 100 - y0;
  const base = r[k + 6] / 100 - y0;
  const alt = r[k + 7] / 100;
  const roof = r[k + 8];
  const rh = r[k + 9] / 100;
  const c1 = cols[r[k + 10]] ?? COL.concreto;
  const c2 = cols[r[k + 11]] ?? c1;
  const cr = cols[r[k + 12]] ?? COL.concreto;
  const cd = cols[r[k + 13]] ?? COL.madeira;
  const fach = r[k + 14];
  const floors = Math.max(1, r[k + 15]);
  const bits = r[k + 16];
  const rnd = rng(r[k + 17] * 7919 + r[k] * 13 + r[k + 1]);
  const f = new Frame(x, z, ang);
  const P = (u: number, v: number, y: number) => f.P(u, v, y);
  const hu = d / 2;
  const hv = w / 2;
  const top = piso + alt;
  const parapet = roof === T_PLATIBANDA ? PARAPEITO : 0;
  const hA = (alt - parapet) / floors;
  const plinth = bits & B_PEDRA ? COL.pedra : c1.clone().multiplyScalar(0.72);

  if (roof === T_COBERTURA) {
    // posto/terminal: cobertura sobre quatro pilares (e as bombas embaixo)
    const pu = Math.max(0.6, hu - 1.2);
    const pv = Math.max(0.6, hv - 1.2);
    for (const su of [-1, 1]) {
      for (const sv of [-1, 1]) {
        f.box(b, su * pu - 0.2, su * pu + 0.2, sv * pv - 0.2, sv * pv + 0.2, base, top - 0.5, c1, c1);
        const [cx, , cz] = P(su * pu, sv * pv, 0);
        coll.cyl.push(cx, (base + top) / 2, cz, 0.3, (top - base) / 2);
      }
    }
    f.box(b, -hu, hu, -hv, hv, top - 0.6, top, cd, c1);
    b.quad(P(hu, -hv, top - 0.6), P(hu, hv, top - 0.6), P(-hu, hv, top - 0.6), P(-hu, -hv, top - 0.6), c1, 1, [0, -1, 0], 0.9);
    if (fach === F_POSTO && w > 6) {
      for (const sv of [-0.25, 0.25]) f.box(b, -0.6, 0.6, sv * w - 0.3, sv * w + 0.3, piso - 0.2, piso + 1.6, COL.bomba, COL.concreto);
    }
    return;
  }

  // paredes: base (platô), térreo, andares de cima e a platibanda
  const bands: [number, number, THREE.Color][] = [];
  if (piso - base > 0.02) bands.push([base, piso, plinth]);
  bands.push([piso, piso + hA, c1]);
  if (floors > 1) bands.push([piso + hA, piso + hA * floors, c2]);
  if (parapet) bands.push([piso + hA * floors, top, floors > 1 ? c2 : c1]);
  const sides: [number, number, number, number, V3, boolean][] = [
    [hu, hv, hu, -hv, f.D(1, 0, 0), false],
    [hu, -hv, -hu, -hv, f.D(0, -1, 0), true],
    [-hu, -hv, -hu, hv, f.D(-1, 0, 0), false],
    [-hu, hv, hu, hv, f.D(0, 1, 0), true],
  ];
  for (const [ua, va, ub, vb, out, lado] of sides) {
    for (const [ya, yb, col] of bands) {
      const cc = lado && bits & B_EMPENA && ya >= piso + hA - 0.01 ? COL.tijolo : col;
      b.quad(P(ua, va, ya), P(ub, vb, ya), P(ub, vb, yb), P(ua, va, yb), cc, 0, out, lado ? 0.93 : 1);
    }
  }

  // telhado
  const up: V3 = [0, 1, 0];
  const wallTop = c2;
  if (roof === T_LAJE || roof === T_TORRE) {
    b.quad(P(hu, hv, top), P(hu, -hv, top), P(-hu, -hv, top), P(-hu, hv, top), cr, 0, up);
    if (roof === T_TORRE) {
      const mu = Math.min(3, d * 0.18);
      const mv = Math.min(4, w * 0.2);
      f.box(b, -mu, mu, -mv, mv, top, top + rh, c2, cr);
    }
    if (bits & B_CAIXA) {
      const s = rnd() < 0.5 ? -1 : 1;
      const [cx, , cz] = P(-hu + Math.min(1.3, d * 0.25), s * Math.max(0, hv - 1.0), 0);
      const yy = roof === T_TORRE ? top + rh : top;
      prism6(b, cx, yy, cz, 0.6, 0.95, COL.caixa, COL.caixaTopo);
    }
  } else if (roof === T_PLATIBANDA) {
    const yr = top - parapet + 0.15;
    b.quad(P(hu, hv, yr), P(hu, -hv, yr), P(-hu, -hv, yr), P(-hu, hv, yr), cr, 0, up);
    // a parte de dentro da platibanda
    const pc = (floors > 1 ? c2 : c1).clone().multiplyScalar(0.8);
    b.quad(P(hu, -hv, yr), P(hu, hv, yr), P(hu, hv, top), P(hu, -hv, top), pc, 0, f.D(-1, 0, 0));
    b.quad(P(-hu, hv, yr), P(-hu, -hv, yr), P(-hu, -hv, top), P(-hu, hv, top), pc, 0, f.D(1, 0, 0));
    b.quad(P(-hu, -hv, yr), P(hu, -hv, yr), P(hu, -hv, top), P(-hu, -hv, top), pc, 0, f.D(0, 1, 0));
    b.quad(P(hu, hv, yr), P(-hu, hv, yr), P(-hu, hv, top), P(hu, hv, top), pc, 0, f.D(0, -1, 0));
  } else if (roof === T_DUAS || roof === T_DUAS_LADO) {
    // duas águas: cumeeira ao longo do fundo (empena na fachada) ou ao longo da rua
    const along = roof === T_DUAS;
    const o = 0.3;
    const yE = top - 0.06;
    const yR = top + rh;
    if (along) {
      b.quad(P(hu + o, -hv - o, yE), P(-hu - o, -hv - o, yE), P(-hu - o, 0, yR), P(hu + o, 0, yR), cr, 0, f.D(0, -0.5, 1));
      b.quad(P(-hu - o, hv + o, yE), P(hu + o, hv + o, yE), P(hu + o, 0, yR), P(-hu - o, 0, yR), cr, 0, f.D(0, 0.5, 1), 0.92);
      b.tri(P(hu, -hv, top), P(hu, hv, top), P(hu, 0, yR), wallTop, 0, f.D(1, 0, 0));
      b.tri(P(-hu, hv, top), P(-hu, -hv, top), P(-hu, 0, yR), wallTop, 0, f.D(-1, 0, 0));
    } else {
      b.quad(P(hu + o, hv + o, yE), P(hu + o, -hv - o, yE), P(0, -hv - o, yR), P(0, hv + o, yR), cr, 0, f.D(0.5, 0, 1));
      b.quad(P(-hu - o, -hv - o, yE), P(-hu - o, hv + o, yE), P(0, hv + o, yR), P(0, -hv - o, yR), cr, 0, f.D(-0.5, 0, 1), 0.92);
      b.tri(P(hu, -hv, top), P(-hu, -hv, top), P(0, -hv, yR), wallTop, 0, f.D(0, -1, 0), 0.93);
      b.tri(P(-hu, hv, top), P(hu, hv, top), P(0, hv, yR), wallTop, 0, f.D(0, 1, 0), 0.93);
    }
  } else if (roof === T_QUATRO || roof === T_PALHA) {
    const o = roof === T_PALHA ? 0.7 : 0.4;
    const yE = top - (roof === T_PALHA ? 0.2 : 0.06);
    const yR = top + rh;
    const eu = hu + o;
    const ev = hv + o;
    if (roof === T_PALHA) {
      const apex = P(0, 0, yR);
      b.tri(P(eu, ev, yE), P(eu, -ev, yE), apex, cr, 0, f.D(1, 0, 1));
      b.tri(P(eu, -ev, yE), P(-eu, -ev, yE), apex, cr, 0, f.D(0, -1, 1), 0.92);
      b.tri(P(-eu, -ev, yE), P(-eu, ev, yE), apex, cr, 0, f.D(-1, 0, 1), 0.88);
      b.tri(P(-eu, ev, yE), P(eu, ev, yE), apex, cr, 0, f.D(0, 1, 1), 0.92);
    } else if (d >= w) {
      const ru = Math.max(0, hu - hv);
      b.quad(P(eu, -ev, yE), P(-eu, -ev, yE), P(-ru, 0, yR), P(ru, 0, yR), cr, 0, f.D(0, -1, 1), 0.92);
      b.quad(P(-eu, ev, yE), P(eu, ev, yE), P(ru, 0, yR), P(-ru, 0, yR), cr, 0, f.D(0, 1, 1), 0.92);
      b.tri(P(eu, ev, yE), P(eu, -ev, yE), P(ru, 0, yR), cr, 0, f.D(1, 0, 1));
      b.tri(P(-eu, -ev, yE), P(-eu, ev, yE), P(-ru, 0, yR), cr, 0, f.D(-1, 0, 1), 0.88);
    } else {
      const rv = Math.max(0, hv - hu);
      b.quad(P(eu, ev, yE), P(eu, -ev, yE), P(0, -rv, yR), P(0, rv, yR), cr, 0, f.D(1, 0, 1));
      b.quad(P(-eu, -ev, yE), P(-eu, ev, yE), P(0, rv, yR), P(0, -rv, yR), cr, 0, f.D(-1, 0, 1), 0.88);
      b.tri(P(eu, -ev, yE), P(-eu, -ev, yE), P(0, -rv, yR), cr, 0, f.D(0, -1, 1), 0.92);
      b.tri(P(-eu, ev, yE), P(eu, ev, yE), P(0, rv, yR), cr, 0, f.D(0, 1, 1), 0.92);
    }
  } else if (roof === T_MEIA) {
    // meia-água: alta na frente, cai para o fundo
    const o = 0.3;
    const yF = top + rh;
    const s = rh / d;
    b.quad(P(hu, -hv, top), P(hu, hv, top), P(hu, hv, yF), P(hu, -hv, yF), wallTop, 0, f.D(1, 0, 0));
    b.tri(P(hu, -hv, top), P(-hu, -hv, top), P(hu, -hv, yF), wallTop, 0, f.D(0, -1, 0), 0.93);
    b.tri(P(-hu, hv, top), P(hu, hv, top), P(hu, hv, yF), wallTop, 0, f.D(0, 1, 0), 0.93);
    b.quad(P(hu + o, hv + o, yF + o * s), P(hu + o, -hv - o, yF + o * s), P(-hu - o, -hv - o, top - o * s), P(-hu - o, hv + o, top - o * s), cr, 0, f.D(rh, 0, d));
  } else if (roof === T_ARCO) {
    // galpão de arco: abóbada ao longo do fundo
    const N = 6;
    const vs: number[] = [];
    const ys: number[] = [];
    for (let i = 0; i <= N; i++) {
      const t = (i / N) * 2 - 1;
      vs.push(t * (hv + 0.2));
      ys.push(top - 0.05 + rh * (1 - t * t));
    }
    for (let i = 0; i < N; i++) {
      const out = f.D(0, (vs[i] + vs[i + 1]) / 2, rh);
      b.quad(P(hu + 0.3, vs[i], ys[i]), P(-hu - 0.3, vs[i], ys[i]), P(-hu - 0.3, vs[i + 1], ys[i + 1]), P(hu + 0.3, vs[i + 1], ys[i + 1]), cr, 0, out, i < N / 2 ? 0.9 : 1);
      for (const su of [1, -1]) {
        b.quad(P(su * hu, vs[i], top), P(su * hu, vs[i + 1], top), P(su * hu, vs[i + 1], ys[i]), P(su * hu, vs[i], ys[i]), c1, 0, f.D(su, 0, 0));
      }
    }
  }

  // fachada
  const fq = (va: number, vb: number, ya: number, yb: number, col: THREE.Color, glow = 0) =>
    bd.quad(P(hu + EPS, va, ya), P(hu + EPS, vb, ya), P(hu + EPS, vb, yb), P(hu + EPS, va, yb), col, glow, f.D(1, 0, 0));
  const lit = () => (rnd() < 0.55 ? 2 : 0);
  const janela = (vc: number, yb: number, ww = 1.2, hh = 1.1) => fq(vc - ww / 2, vc + ww / 2, yb, yb + hh, COL.vidro, lit());
  const porta = (vc: number, col: THREE.Color = cd, ww = 0.9, hh = 2.1) => fq(vc - ww / 2, vc + ww / 2, piso, piso + hh, col);
  const lado = rnd() < 0.5 ? -1 : 1;
  const loja = (vc: number, ww: number) => {
    fq(vc - ww / 2, vc + ww / 2, piso, piso + 2.7, COL.aco);
  };
  const placa = () => fq(-hv + 0.2, hv - 0.2, piso + 2.9, piso + 3.5, cd);
  const andaresDeCima = (desde: number) => {
    for (let a = desde; a < floors; a++) {
      const yb = piso + a * hA + 0.95;
      if (w >= 7) {
        janela(-w / 4, yb);
        janela(w / 4, yb);
      } else janela(0, yb);
    }
  };
  if (fach === F_CASA) {
    if (w >= 4.2) {
      porta(lado * w * 0.25);
      janela(-lado * w * 0.25, piso + 1.0);
    } else porta(0);
    andaresDeCima(1);
  } else if (fach === F_GARAGEM) {
    const gw = Math.min(2.8, w - 1.6);
    if (gw > 1.5) {
      if (lado > 0) fq(hv - 0.4 - gw, hv - 0.4, piso, piso + 2.2, cd);
      else fq(-hv + 0.4, -hv + 0.4 + gw, piso, piso + 2.2, cd);
    }
    if (w >= 5.5) porta(-lado * (hv - 1.3), COL.madeira);
    if (w >= 7.5) janela(-lado * 0.3, piso + 1.0);
    andaresDeCima(1);
  } else if (fach === F_COMERCIO) {
    if (w >= 8) {
      loja(-w / 4, Math.min(3.2, w / 2 - 0.6));
      loja(w / 4, Math.min(3.2, w / 2 - 0.6));
    } else loja(0, Math.min(3.6, w - 1.0));
    if (alt > 3.4) placa();
    andaresDeCima(1);
  } else if (fach === F_PORTAO) {
    const gw = Math.min(2.6, w * 0.45);
    if (lado > 0) fq(hv - 0.3 - gw, hv - 0.3, piso, piso + 2.1, cd);
    else fq(-hv + 0.3, -hv + 0.3 + gw, piso, piso + 2.1, cd);
    if (w >= 5) janela(-lado * w * 0.22, piso + 1.0);
    andaresDeCima(1);
  } else if (fach === F_GALPAO) {
    const gw = Math.min(w * 0.45, 5.5);
    fq(-gw / 2, gw / 2, piso, piso + Math.min(alt - 1.2, 5), COL.galpao);
  } else if (fach === F_PREDIO || fach === F_VITRINE) {
    const shop = bits & B_LOJA || fach === F_VITRINE;
    if (fach === F_VITRINE) {
      fq(-hv + 0.6, hv - 0.6, piso + 0.2, piso + 2.9, COL.vidroLoja, 2);
      fq(-hv + 0.2, hv - 0.2, piso + 3.1, piso + 3.9, cd);
    } else if (shop) {
      const n = Math.max(1, Math.floor(w / 4));
      for (let i = 0; i < n; i++) loja(-hv + (i + 0.5) * (w / n), Math.min(3.2, w / n - 0.6));
    } else porta(0, COL.vidroLoja, 1.4, 2.3);
    // faixas de janelas nos andares de cima (nos quatro lados se o prédio é solto)
    const faces: [number, number, number, V3][] = [[1, 0, w, f.D(1, 0, 0)]];
    if (bits & B_LADOS) {
      faces.push([-1, 0, w, f.D(-1, 0, 0)], [0, 1, d, f.D(0, 1, 0)], [0, -1, d, f.D(0, -1, 0)]);
    }
    const desde = fach === F_VITRINE ? Math.max(1, Math.round(3.9 / hA)) : 1;
    for (const [su, sv, len, out] of faces) {
      // uma faixa de vidro por andar, em até 3 pedaços (cada um aceso ou apagado à noite)
      const n = Math.max(1, Math.min(3, Math.round((len - 1.2) / 4)));
      const step = (len - 1.2) / n;
      for (let a = desde; a < floors; a++) {
        const ya = piso + a * hA + 0.9;
        const yb = ya + Math.min(1.3, hA - 1.2);
        for (let i = 0; i < n; i++) {
          const s0 = -len / 2 + 0.6 + i * step + (i > 0 ? 0.2 : 0);
          const s1 = -len / 2 + 0.6 + (i + 1) * step - (i < n - 1 ? 0.2 : 0);
          const g = lit();
          if (su !== 0) {
            const uu = su * (hu + EPS);
            const va = su > 0 ? s0 : -s0;
            const vb = su > 0 ? s1 : -s1;
            bd.quad(P(uu, va, ya), P(uu, vb, ya), P(uu, vb, yb), P(uu, va, yb), COL.vidro, g, out);
          } else {
            const vv = sv * (hv + EPS);
            bd.quad(P(s0, vv, ya), P(s1, vv, ya), P(s1, vv, yb), P(s0, vv, yb), COL.vidro, g, out);
          }
        }
      }
    }
  } else if (fach === F_IGREJA) {
    porta(0, COL.madeira, 1.6, 3.0);
    fq(-0.6, 0.6, piso + 4.2, piso + 5.4, COL.vidro, lit());
    // torre do sino na frente, de um lado
    const tv = -hv + 1.5;
    const th = alt + rh + 5;
    f.box(b, hu - 2.4, hu + 0.5, tv - 1.4, tv + 1.4, base, piso + th, c1, c1);
    const tp = f.P(hu - 0.95, tv, piso + th + 2.2);
    const corners = [f.P(hu + 0.6, tv + 1.5, piso + th), f.P(hu + 0.6, tv - 1.5, piso + th), f.P(hu - 2.5, tv - 1.5, piso + th), f.P(hu - 2.5, tv + 1.5, piso + th)];
    for (let i = 0; i < 4; i++) {
      const a = corners[i];
      const c = corners[(i + 1) % 4];
      b.tri(a, c, tp, cr, 0, [(a[0] + c[0]) / 2 - tp[0], 0.8, (a[2] + c[2]) / 2 - tp[2]]);
    }
    const [cx, , cz] = f.P(hu - 0.95, tv, 0);
    coll.cyl.push(cx, (base + piso + th) / 2, cz, 1.4, (piso + th - base) / 2);
  }

  coll.boxes.push(x, (base + top) / 2, z, hu, (top - base) / 2, hv, ang);
}

// ------------------------------------------------------------------ árvores

function trunk(b: PB, x: number, y: number, z: number, r0: number, r1: number, h: number, lx: number, lz: number, col: THREE.Color): void {
  const n = 5;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);
    b.quad(
      [x + c0 * r0, y, z + s0 * r0],
      [x + c1 * r0, y, z + s1 * r0],
      [x + lx + c1 * r1, y + h, z + lz + s1 * r1],
      [x + lx + c0 * r1, y + h, z + lz + s0 * r1],
      col,
      0,
      [(c0 + c1) / 2, 0, (s0 + s1) / 2],
      i < 2 ? 0.85 : 1,
    );
  }
}

function blob(b: PB, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, col: THREE.Color, rnd: () => number): void {
  const i0 = b.count;
  for (const [vx, vy, vz] of ICO_V) {
    const j = 0.86 + rnd() * 0.28;
    const k = (vy < -0.3 ? 0.72 : vy < 0.3 ? 0.9 : 1.05) * (0.9 + rnd() * 0.2);
    b.vert(cx + vx * rx * j, cy + vy * ry * j, cz + vz * rz * j, vx, vy, vz, col, 0, k);
  }
  for (let i = 0; i < ICO_F.length; i++) b.i.push(i0 + ICO_F[i]);
}

function tree(b: PB, x: number, y: number, z: number, sp: Especie, h: number, rnd: () => number, coll: PropColliders): void {
  const cor = sp.copa[Math.floor(rnd() * sp.copa.length)];
  const rot = rnd() * Math.PI * 2;
  switch (sp.tipo) {
    case 'redonda':
    case 'larga': {
      const ht = h * sp.tronco;
      const rt = sp.raioTronco * (0.7 + h / 25);
      const lx = (rnd() - 0.5) * 0.4;
      const lz = (rnd() - 0.5) * 0.4;
      trunk(b, x, y - 0.2, z, rt, rt * 0.7, ht + 0.4, lx, lz, COL.tronco);
      const cy = y + ht + h * sp.ry * 0.85;
      const rx = h * sp.rx;
      const ry = h * sp.ry;
      blob(b, x + lx, cy, z + lz, rx, ry, rx * (0.85 + rnd() * 0.3), cor, rnd);
      if (h > 5) {
        const a = rot;
        blob(b, x + lx + Math.cos(a) * rx * 0.45, cy + ry * 0.35, z + lz + Math.sin(a) * rx * 0.45, rx * 0.62, ry * 0.7, rx * 0.62, sp.copa[(Math.floor(rnd() * 9) + 1) % sp.copa.length], rnd);
      }
      coll.cyl.push(x, y + 1.5, z, rt + 0.05, 1.5);
      break;
    }
    case 'camadas': {
      const ht = h * sp.tronco;
      const rt = sp.raioTronco * (0.7 + h / 25);
      trunk(b, x, y - 0.2, z, rt, rt * 0.6, h * 0.9, 0, 0, COL.tronco);
      const verm = rnd() < 0.25;
      blob(b, x, y + ht + h * 0.05, z, h * sp.rx, h * sp.ry, h * sp.rx, verm ? sp.copa[2] : sp.copa[0], rnd);
      blob(b, x, y + ht + h * 0.3, z, h * sp.rx * 0.72, h * sp.ry * 0.9, h * sp.rx * 0.72, sp.copa[1], rnd);
      blob(b, x, y + h * 0.92, z, h * sp.rx * 0.42, h * sp.ry * 0.9, h * sp.rx * 0.42, verm ? sp.copa[2] : sp.copa[0], rnd);
      coll.cyl.push(x, y + 1.5, z, rt + 0.05, 1.5);
      break;
    }
    case 'moita': {
      blob(b, x, y + h * 0.3, z, h * sp.rx, h * sp.ry, h * sp.rx * 0.9, cor, rnd);
      break;
    }
    case 'palma':
    case 'leque': {
      const curva = sp === ESPECIES.coqueiro ? 0.12 * h : 0.02 * h;
      const lx = Math.cos(rot) * curva;
      const lz = Math.sin(rot) * curva;
      const rt = sp.raioTronco;
      const tcol = sp === ESPECIES.palmeira_imperial ? COL.troncoImperial : COL.troncoPalma;
      if (curva > 0.5) {
        trunk(b, x, y - 0.2, z, rt * 1.15, rt * 0.95, h * 0.55 + 0.2, lx * 0.3, lz * 0.3, tcol);
        trunk(b, x + lx * 0.3, y + h * 0.55, z + lz * 0.3, rt * 0.95, rt * 0.8, h * 0.45, lx * 0.7, lz * 0.7, tcol);
      } else trunk(b, x, y - 0.2, z, rt * 1.1, rt * 0.85, h + 0.2, lx, lz, tcol);
      const tx = x + lx;
      const ty = y + h;
      const tz = z + lz;
      const L = h * sp.rx + 1.2;
      const n = sp.tipo === 'leque' ? 7 : 6;
      for (let i = 0; i < n; i++) {
        const a = rot + (i / n) * Math.PI * 2 + rnd() * 0.3;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const px = -sa;
        const pz = ca;
        const rise = sp.tipo === 'leque' ? 0.35 : 0.25;
        const droop = sp.tipo === 'leque' ? 0.15 : 0.55;
        const wm = sp.tipo === 'leque' ? 0.9 : 0.55;
        const m: V3 = [tx + ca * L * 0.5, ty + L * rise, tz + sa * L * 0.5];
        const e: V3 = [tx + ca * L, ty - L * droop * (0.7 + rnd() * 0.5), tz + sa * L];
        b.quad2([tx - px * 0.08, ty, tz - pz * 0.08], [tx + px * 0.08, ty, tz + pz * 0.08], [m[0] + px * wm, m[1], m[2] + pz * wm], [m[0] - px * wm, m[1], m[2] - pz * wm], cor);
        b.quad2([m[0] - px * wm, m[1], m[2] - pz * wm], [m[0] + px * wm, m[1], m[2] + pz * wm], [e[0] + px * 0.06, e[1], e[2] + pz * 0.06], [e[0] - px * 0.06, e[1], e[2] - pz * 0.06], cor, 0.92);
      }
      coll.cyl.push(x, y + 1.5, z, rt + 0.05, 1.5);
      break;
    }
    case 'bananeira': {
      const ht = h * sp.tronco;
      trunk(b, x, y - 0.1, z, sp.raioTronco, sp.raioTronco * 0.8, ht + 0.1, 0, 0, sp.copa[1]);
      for (let i = 0; i < 6; i++) {
        const a = rot + (i / 6) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const L = h * 0.55;
        const px = -sa * 0.28;
        const pz = ca * 0.28;
        const m: V3 = [x + ca * L * 0.45, y + ht + L * 0.55, z + sa * L * 0.45];
        const e: V3 = [x + ca * L, y + ht + L * 0.45, z + sa * L];
        b.quad2([x, y + ht, z], [x, y + ht + 0.05, z], [m[0] + px, m[1], m[2] + pz], [m[0] - px, m[1], m[2] - pz], cor);
        b.quad2([m[0] - px, m[1], m[2] - pz], [m[0] + px, m[1], m[2] + pz], [e[0] + px * 0.3, e[1], e[2] + pz * 0.3], [e[0] - px * 0.3, e[1], e[2] - pz * 0.3], cor, 0.9);
      }
      coll.cyl.push(x, y + 1, z, 0.18, 1);
      break;
    }
  }
}

// ------------------------------------------------------------------ postes

function post(b: PB, x: number, y: number, z: number, ang: number, tipo: string, rnd: () => number, coll: PropColliders, lamps: number[]): void {
  const f = new Frame(x, z, ang);
  const lamp = (dist: number, r: number) => {
    const [lx, , lz] = f.P(dist, 0, 0);
    lamps.push(lx, lz, r);
  };
  if (tipo === 'ornamental') {
    lamp(0.7, 5);
    f.box(b, -0.08, 0.08, -0.08, 0.08, y - 0.2, y + 5.2, COL.ferro, COL.ferro);
    f.box(b, -0.12, 0.12, -0.12, 0.12, y, y + 0.6, COL.ferro, COL.ferro);
    f.box(b, -0.06, 0.75, -0.04, 0.04, y + 5.0, y + 5.08, COL.ferro, COL.ferro);
    f.box(b, 0.55, 0.85, -0.15, 0.15, y + 4.6, y + 5.0, COL.lampada, COL.ferro, 1);
    coll.cyl.push(x, y + 2.5, z, 0.14, 2.5);
    return;
  }
  const madeira = tipo === 'madeira';
  const refletor = tipo === 'refletor';
  const h = refletor ? 11 : madeira ? 8 : 9;
  const r0 = madeira ? 0.13 : 0.16;
  const r1 = madeira ? 0.11 : 0.09;
  const col = madeira ? COL.poste_madeira : refletor ? COL.trafo : COL.concreto;
  // fuste afinando para cima (4 lados)
  const P = (u: number, v: number, yy: number) => f.P(u, v, yy);
  const ya = y - 0.3;
  const yb = y + h;
  const sides: [number, number, number, number, V3][] = [
    [1, 1, 1, -1, f.D(1, 0, 0)],
    [1, -1, -1, -1, f.D(0, -1, 0)],
    [-1, -1, -1, 1, f.D(-1, 0, 0)],
    [-1, 1, 1, 1, f.D(0, 1, 0)],
  ];
  for (const [au, av, bu, bv, out] of sides) {
    b.quad(P(au * r0, av * r0, ya), P(bu * r0, bv * r0, ya), P(bu * r1, bv * r1, yb), P(au * r1, av * r1, yb), col, 0, out, av === bv ? 0.9 : 1);
  }
  b.quad(P(r1, r1, yb), P(r1, -r1, yb), P(-r1, -r1, yb), P(-r1, r1, yb), col, 0, [0, 1, 0]);
  if (refletor) {
    lamp(3, 10);
    f.box(b, -0.05, 0.9, -0.05, 0.05, yb - 0.6, yb - 0.5, COL.trafo, COL.trafo);
    f.box(b, 0.6, 1.0, -0.35, 0.35, yb - 0.9, yb - 0.45, COL.lampada, COL.trafo, 1);
  } else {
    // cruzeta dos fios e braço da luminária para o lado da rua
    const yc = y + (madeira ? 7.4 : 8.3);
    f.box(b, -0.5, 1.2, -0.06, 0.06, yc - 0.1, yc + 0.02, madeira ? COL.poste_madeira : COL.concretoEscuro, COL.concretoEscuro);
    const yl = y + (madeira ? 6.6 : 7.4);
    const L = madeira ? 1.3 : 1.9;
    lamp(L + 0.05, madeira ? 6 : 7);
    f.box(b, 0, L, -0.04, 0.04, yl, yl + 0.08, COL.concretoEscuro, COL.concretoEscuro);
    f.box(b, L - 0.25, L + 0.35, -0.13, 0.13, yl - 0.12, yl + 0.06, COL.lampada, COL.concretoEscuro, 1);
    if (tipo === 'concreto_trafo' && rnd() < 0.35) f.box(b, -0.75, -0.2, -0.3, 0.3, y + 5.8, y + 6.9, COL.trafo, COL.trafo);
  }
  coll.cyl.push(x, y + 3, z, r0 + 0.02, 3);
}

// ------------------------------------------------------------------ bloco

export function buildBlockProps(src: PropSource, tab: PropTable, cols: THREE.Color[], ox: number, oz: number, size: number, y0: number, heightAt: HeightFn): BlockProps {
  const b = new PB();
  // detalhes em 4 pedaços (2 × 2) pela posição de cada casa ou poste
  const half = size / 2;
  const dets = [new PB(), new PB(), new PB(), new PB()];
  const det = (x: number, z: number) => dets[(x - ox >= half ? 1 : 0) + (z - oz >= half ? 2 : 0)];
  const coll: PropColliders = { boxes: [], cyl: [] };
  const cs = src.casas ?? [];
  for (let k = 0; k + REC <= cs.length; k += REC) house(b, det(ox + cs[k] / 10, oz + cs[k + 1] / 10), cs, k, ox, oz, y0, cols, coll);
  const ts = src.arvores ?? [];
  for (let k = 0; k + 4 <= ts.length; k += 4) {
    const x = ox + ts[k] / 10;
    const z = oz + ts[k + 1] / 10;
    const sp = ESPECIES[tab.especies[ts[k + 2]]] ?? ESPECIES.oiti;
    const rnd = rng(ts[k] * 92821 + ts[k + 1] * 31 + ts[k + 2]);
    tree(b, x, heightAt(x, z), z, sp, ts[k + 3] / 10, rnd, coll);
  }
  const ps = src.postes ?? [];
  const lamps: number[] = [];
  for (let k = 0; k + 4 <= ps.length; k += 4) {
    const x = ox + ps[k] / 10;
    const z = oz + ps[k + 1] / 10;
    const rnd = rng(ps[k] * 7 + ps[k + 1] * 131);
    post(det(x, z), x, heightAt(x, z), z, ps[k + 2] / 1000, tab.postes[ps[k + 3]] ?? 'concreto', rnd, coll, lamps);
  }
  const ms = src.muros ?? [];
  for (let k = 0; k + 6 <= ms.length; k += 6) {
    const x0 = ox + ms[k] / 10;
    const z0 = oz + ms[k + 1] / 10;
    const x1 = ox + ms[k + 2] / 10;
    const z1 = oz + ms[k + 3] / 10;
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 0.3) continue;
    const ang = Math.atan2(z1 - z0, x1 - x0) + Math.PI / 2;
    const f = new Frame((x0 + x1) / 2, (z0 + z1) / 2, ang);
    const h0 = Math.min(heightAt(x0, z0), heightAt(x1, z1)) - 0.3;
    const h1 = Math.max(heightAt(x0, z0), heightAt(x1, z1)) + ms[k + 4] / 10;
    const col = cols[ms[k + 5]] ?? COL.concreto;
    f.box(b, -0.12, 0.12, -len / 2 - 0.12, len / 2 + 0.12, h0, h1, col, col);
    coll.boxes.push((x0 + x1) / 2, (h0 + h1) / 2, (z0 + z1) / 2, 0.12, (h1 - h0) / 2, len / 2, ang);
  }
  const details: DetailTile[] = [];
  dets.forEach((d, q) => {
    const geo = d.geometry();
    if (!geo) return;
    const x0 = ox + (q & 1 ? half : 0);
    const z0 = oz + (q & 2 ? half : 0);
    details.push({ geo, x0, z0, x1: x0 + half, z1: z0 + half });
  });
  return {
    mesh: b.geometry(),
    details,
    wires: wireGeometry(src.fios ?? [], tab, ox, oz, heightAt),
    pools: poolGeometry(lamps, heightAt),
    colliders: coll,
    counts: { casas: Math.floor(cs.length / REC), arvores: Math.floor(ts.length / 4), postes: Math.floor(ps.length / 4) },
  };
}

/** Poça de luz amarela no chão embaixo de cada lâmpada: um leque com a cor caindo até o preto. */
function poolGeometry(lamps: number[], heightAt: HeightFn): THREE.BufferGeometry | null {
  if (!lamps.length) return null;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const N = 12;
  const LIFT = 0.33;
  const C0 = [0.5, 0.33, 0.13];
  const C1 = [0.2, 0.13, 0.05];
  for (let k = 0; k < lamps.length; k += 3) {
    const x = lamps[k];
    const z = lamps[k + 1];
    const R = lamps[k + 2];
    const i0 = pos.length / 3;
    pos.push(x, heightAt(x, z) + LIFT, z);
    col.push(C0[0], C0[1], C0[2]);
    for (const [f, c] of [[0.5, C1], [1, [0, 0, 0]]] as [number, number[]][]) {
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2;
        const px = x + Math.cos(a) * R * f;
        const pz = z + Math.sin(a) * R * f;
        pos.push(px, heightAt(px, pz) + LIFT, pz);
        col.push(c[0], c[1], c[2]);
      }
    }
    for (let i = 0; i < N; i++) {
      const a = i0 + 1 + i;
      const b2 = i0 + 1 + ((i + 1) % N);
      idx.push(i0, b2, a);
      const c = a + N;
      const d = b2 + N;
      idx.push(a, b2, d, a, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

function wireGeometry(fs: number[], tab: PropTable, ox: number, oz: number, heightAt: HeightFn): THREE.BufferGeometry | null {
  if (!fs.length) return null;
  const pos: number[] = [];
  const SEG = 6;
  for (let k = 0; k + 5 <= fs.length; k += 5) {
    const x0 = ox + fs[k] / 10;
    const z0 = oz + fs[k + 1] / 10;
    const x1 = ox + fs[k + 2] / 10;
    const z1 = oz + fs[k + 3] / 10;
    const kind = FIOS[tab.fios[fs[k + 4]]] ?? FIOS.normal;
    const rnd = rng(fs[k] * 3 + fs[k + 1] * 17 + fs[k + 2]);
    const dx = x1 - x0;
    const dz = z1 - z0;
    const L = Math.hypot(dx, dz) || 1;
    // os fios vão lado a lado na cruzeta, que fica atravessada na rua
    const px = -dz / L;
    const pz = dx / L;
    const ya = heightAt(x0, z0) + kind.h;
    const yb = heightAt(x1, z1) + kind.h;
    for (let wI = 0; wI < kind.n; wI++) {
      const off = (wI - (kind.n - 1) / 2) * 0.55 + 0.35 + (rnd() - 0.5) * kind.bagunca;
      const dy = -(rnd() * kind.bagunca * 0.8);
      const sag = kind.sag * (L / 35) * (0.8 + rnd() * 0.5 + kind.bagunca);
      let prev: V3 | null = null;
      for (let s = 0; s <= SEG; s++) {
        const t = s / SEG;
        const p: V3 = [x0 + dx * t + px * off, ya + (yb - ya) * t + dy - sag * 4 * t * (1 - t), z0 + dz * t + pz * off];
        if (prev) pos.push(prev[0], prev[1], prev[2], p[0], p[1], p[2]);
        prev = p;
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeBoundingSphere();
  return g;
}

/** Material das casas, árvores e postes: cor por vértice e o brilho que acende à noite. */
export function propMaterial(uniforms: { uLamp: { value: number }; uWin: { value: number } }): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uLamp = uniforms.uLamp;
    sh.uniforms.uWin = uniforms.uWin;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float glow;\nvarying float vGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uLamp;\nuniform float uWin;\nvarying float vGlow;')
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n' +
          'if (vGlow > 0.5) totalEmissiveRadiance += vGlow < 1.5 ? vec3(1.0, 0.8, 0.48) * 2.4 * uLamp : vec3(1.0, 0.76, 0.42) * 0.95 * uWin;',
      );
  };
  m.customProgramCacheKey = () => 'cidade-casas';
  return m;
}
