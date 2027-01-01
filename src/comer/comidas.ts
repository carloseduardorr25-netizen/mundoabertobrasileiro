import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ITEMS } from '../economy/Items';
import { soComida, soPizza, tela } from '../trabalhos/cozinha/desenhos';

/**
 * Cada comida e bebida que se compra, com a forma dela: o que fica na bandeja (prato, garrafa,
 * guardanapo) e o que a mão leva à boca. A mordida come a peça de verdade: a parte mordida some e
 * aparece o miolo.
 *
 * As medidas são em metros, com o pé da peça em y = 0; z para a frente de quem come, x para a esquerda.
 */
type V3 = [number, number, number];
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const PI = Math.PI;

/** Como a mão leva à boca. */
export type Modo = 'mao' | 'copo' | 'garrafa' | 'canudo' | 'talher';

export interface Comida {
  id: string;
  modo: Modo;
  /** O que fica na bandeja. */
  fica: THREE.Object3D | null;
  /** O que sobe com a mão (o garfo, no prato). */
  sobe: THREE.Object3D;
  /** Onde a mão segura e onde a boca encosta, na peça que sobe. */
  pega: THREE.Vector3;
  boca: () => THREE.Vector3;
  /** Para onde aponta a ponta da comida quando chega à boca (medidas do corpo). */
  rumo: THREE.Vector3;
  /** Onde fica a comida dentro do prato (para o garfo). */
  monte: THREE.Vector3;
  /** Quanto já foi comido, de 0 a 1. */
  come: (f: number) => void;
  /** Aparece comida na ponta do garfo? */
  garfada: (sim: boolean) => void;
  /** Quantos lugares ocupa na bandeja (de seis). */
  lugares: number;
  bebida: boolean;
}

// ------------------------------------------------------------------ materiais

const opaco = new THREE.MeshLambertMaterial({ vertexColors: true });
const vidro = new THREE.MeshLambertMaterial({ color: '#dff0f4', transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
const folhas = new Map<string, THREE.MeshLambertMaterial>();
function folha(k: string, lado: number, pinta: (g: CanvasRenderingContext2D) => void, corta = 0): THREE.MeshLambertMaterial {
  let m = folhas.get(k);
  if (!m) {
    const t = new THREE.CanvasTexture(tela(lado, pinta));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    folhas.set(k, (m = new THREE.MeshLambertMaterial({ map: t, alphaTest: corta })));
  }
  return m;
}

// ------------------------------------------------------------------ montagem

type Tinta = string | ((p: THREE.Vector3) => string | THREE.Color);
const guardaCor = new Map<string, THREE.Color>();
const cor = (c: string) => guardaCor.get(c) ?? (guardaCor.set(c, new THREE.Color(c)), guardaCor.get(c)!);
const acaso = (p: THREE.Vector3, k = 1) => {
  const s = Math.sin(p.x * 913.7 * k + p.y * 577.3 * k + p.z * 1331.1 * k) * 43758.5;
  return s - Math.floor(s);
};
/** Mistura duas cores conforme o lugar, para a casca não ficar lisa. */
const pintado = (a: string, b: string, k = 1) => (p: THREE.Vector3) => cor(a).clone().lerp(cor(b), acaso(p, k));

/** Peças soltas que viram uma malha só. */
class Obra {
  private gs: THREE.BufferGeometry[] = [];
  bota(g: THREE.BufferGeometry, tinta: Tinta, onde: V3 = [0, 0, 0], giro: V3 = [0, 0, 0]): this {
    const n = g.index ? g.toNonIndexed() : g.clone();
    n.deleteAttribute('uv');
    n.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...giro)).setPosition(...onde));
    const { position } = n.attributes;
    const c = new Float32Array(position.count * 3);
    const p = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i);
      const q = typeof tinta === 'string' ? cor(tinta) : tinta(p);
      (typeof q === 'string' ? cor(q) : q).toArray(c, i * 3);
    }
    n.setAttribute('color', new THREE.BufferAttribute(c, 3));
    this.gs.push(n);
    return this;
  }
  malha(): THREE.Mesh {
    const m = new THREE.Mesh(mergeGeometries(this.gs), opaco);
    m.castShadow = true;
    return m;
  }
}

const cil = (r0: number, r1: number, h: number, n = 14, aberto = false) => new THREE.CylinderGeometry(r1, r0, h, n, 1, aberto).translate(0, h / 2, 0);
const torno = (p: [number, number][], n = 16) => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), n);
const elipse = (x: number, y: number, z: number, n = 18, m = 12) => new THREE.SphereGeometry(1, n, m).scale(x, y, z);
/** Bloco de cantos arredondados. */
function macio(x: number, y: number, z: number, quina = 5, n = 8): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(2, 2, 2, n, Math.max(2, n / 2), Math.max(3, n / 2));
  const p = g.attributes.position;
  const q = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    q.fromBufferAttribute(p, i);
    q.divideScalar((Math.abs(q.x) ** quina + Math.abs(q.y) ** quina + Math.abs(q.z) ** quina) ** (1 / quina));
    p.setXYZ(i, (q.x * x) / 2, (q.y * y) / 2, (q.z * z) / 2);
  }
  g.computeVertexNormals();
  return g;
}

/** Faz a peça ser mordida pela ponta +x. Devolve o que come e onde a boca encosta. */
function mordivel(malha: THREE.Mesh, miolo: Tinta, ate = 1): { come: (f: number) => void; boca: () => THREE.Vector3 } {
  const g = malha.geometry;
  const pos = g.attributes.position as THREE.BufferAttribute;
  const col = g.attributes.color as THREE.BufferAttribute;
  const nor = g.attributes.normal as THREE.BufferAttribute;
  const [p0, c0, n0] = [pos.array.slice(), col.array.slice(), nor.array.slice()];
  g.computeBoundingBox();
  const b = g.boundingBox!;
  const [x0, x1] = [b.min.x, b.max.x];
  const meio = b.getCenter(v(0, 0, 0));
  let fica = x1;
  return {
    come: (f) => {
      malha.visible = f < 0.999 || ate < 1;
      fica = f <= 0 ? x1 + 1 : x1 - (x1 - x0) * Math.min(f * ate, 0.985);
      const p = v(0, 0, 0);
      for (let i = 0; i < pos.count; i++) {
        p.set(p0[i * 3], p0[i * 3 + 1], p0[i * 3 + 2]);
        // marca dos dentes: meias luas
        const lim = fica - 0.006 * Math.abs(Math.cos((p.z + p.y * 0.4) * 190)) - 0.006;
        const mordeu = f > 0 && p.x > lim;
        pos.setXYZ(i, mordeu ? lim : p.x, p.y, p.z);
        if (mordeu) {
          const c = typeof miolo === 'string' ? cor(miolo) : miolo(p.setX(lim));
          col.setXYZ(i, ...((typeof c === 'string' ? cor(c) : c).toArray() as V3));
          nor.setXYZ(i, 1, 0, 0);
        } else {
          col.setXYZ(i, c0[i * 3], c0[i * 3 + 1], c0[i * 3 + 2]);
          nor.setXYZ(i, n0[i * 3], n0[i * 3 + 1], n0[i * 3 + 2]);
        }
      }
      pos.needsUpdate = col.needsUpdate = nor.needsUpdate = true;
      if (f <= 0) fica = x1;
    },
    boca: () => v(fica - 0.012, meio.y, meio.z),
  };
}

const grupo = (...o: (THREE.Object3D | null)[]) => {
  const g = new THREE.Group();
  for (const q of o) if (q) g.add(q);
  return g;
};
const nada = () => {};

// ------------------------------------------------------------------ louça

const LOUCA = '#f6f4ee';
const pratinho = (r = 0.075) => new Obra().bota(torno([[0, 0.003], [r * 0.62, 0.003], [r * 0.66, 0.001], [r, 0.011], [r, 0.014], [r * 0.66, 0.006], [0, 0.006]], 20), LOUCA).malha();
const guardanapo = () => new Obra().bota(new THREE.BoxGeometry(0.13, 0.002, 0.13), (p) => (Math.abs(p.x) > 0.064 ? '#e8e4da' : '#fbfaf5'), [0, 0.001, 0], [0, 0.2, 0]).malha();

/** Copo com a bebida dentro: o nível desce e o líquido fica deitado quando o copo vira. */
function copo(id: string, liquido: string, o: { h?: number; r?: number; plastico?: boolean; espuma?: string; gelo?: boolean; fica?: THREE.Object3D | null; lugares?: number } = {}): Comida {
  const h = o.h ?? 0.115;
  const r = o.r ?? 0.034;
  const base = r * 0.78;
  const g = new THREE.Group();
  const claro = cor(liquido).clone().lerp(cor('#ffffff'), 0.12);
  // (o meio do líquido é a origem, para encolher para baixo)
  const dentro = new Obra().bota(cil(base - 0.002, r - 0.0025, 1, 16), (p) => (p.y > 0.98 ? claro : cor(liquido))).malha();
  dentro.position.y = 0.005;
  g.add(dentro);
  const espuma = o.espuma ? new Obra().bota(cil(r - 0.002, r - 0.001, 0.02, 16), pintado(o.espuma, '#ffffff')).malha() : null;
  if (espuma) g.add(espuma);
  const gelo = o.gelo ? new Obra().bota(macio(0.02, 0.02, 0.02, 6, 4), '#eefaff', [0.008, 0, 0.004], [0.4, 0.5, 0.2]).bota(macio(0.018, 0.018, 0.018, 6, 4), '#e2f3fb', [-0.012, -0.004, -0.006], [0.2, 1, 0.5]).malha() : null;
  if (gelo) g.add(gelo);
  if (o.plastico) {
    // copinho branco: por fora opaco, com a boca aberta
    g.add(new Obra().bota(cil(base, r, h, 16, true), '#fbfaf6').bota(new THREE.TorusGeometry(r, 0.0016, 5, 18), '#ffffff', [0, h, 0], [PI / 2, 0, 0]).bota(cil(base, base, 0.002), '#f0eee6').malha());
  } else {
    const casca = new THREE.Mesh(mergeGeometries([cil(base, r, h, 16, true), cil(base, base, 0.004), new THREE.TorusGeometry(r, 0.0015, 4, 18).rotateX(PI / 2).translate(0, h, 0)].map((q) => (q.index ? q.toNonIndexed() : q))), vidro);
    casca.renderOrder = 2;
    g.add(casca);
  }
  const come = (f: number) => {
    const alto = h * (espuma ? 0.74 : 0.86) * (1 - f * 0.97);
    dentro.scale.set(1 - f * 0.14, Math.max(0.001, alto), 1 - f * 0.14);
    if (espuma) espuma.position.y = 0.005 + alto, espuma.scale.setScalar(1 - f * 0.14), (espuma.visible = f < 0.95);
    if (gelo) gelo.position.y = Math.max(0.014, alto - 0.004);
  };
  come(0);
  return { id, modo: 'copo', fica: o.fica ?? null, sobe: g, pega: v(-r * 0.75, h * 0.5, r * 0.8), boca: () => v(0, h, -r), rumo: v(0, 1, 0), monte: v(0, 0, 0), come, garfada: nada, lugares: o.lugares ?? 1, bebida: true };
}

const rotulo = (k: string, fundo: string, faixa: string, letra: string, nome: string, pe = '') =>
  folha(`rot ${k}`, 128, (g) => {
    g.fillStyle = fundo;
    g.fillRect(0, 0, 100, 100);
    g.fillStyle = faixa;
    g.beginPath();
    g.moveTo(0, 62);
    g.quadraticCurveTo(50, 84, 100, 58);
    g.lineTo(100, 80);
    g.quadraticCurveTo(50, 104, 0, 84);
    g.fill();
    g.fillStyle = letra;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `900 ${Math.min(30, 150 / nome.length)}px Arial`;
    for (const x of [25, 75]) g.fillText(nome, x, 38, 44);
    g.font = '700 9px Arial';
    if (pe) for (const x of [25, 75]) g.fillText(pe, x, 56, 44);
  });

function garrafa(h: number, r: number, vidroCor: string, tampa: string, papel: THREE.Material, claro = false): THREE.Group {
  const o = new Obra()
    .bota(torno([[0, 0.002], [r * 0.9, 0], [r, h * 0.04], [r, h * 0.6], [r * 0.5, h * 0.76], [r * 0.36, h * 0.8], [r * 0.36, h * 0.93]], 18), vidroCor)
    .bota(cil(r * 0.42, r * 0.42, h * 0.06, 12), tampa, [0, h * 0.93, 0]);
  const m = o.malha();
  if (claro) m.material = plastico;
  return grupo(m, new THREE.Mesh(new THREE.CylinderGeometry(r * 1.012, r * 1.012, h * 0.26, 18, 1, true).translate(0, h * 0.36, 0), papel));
}
const plastico = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.55 });

/** Comida de pegar com a mão e morder (a ponta que se morde é +x). */
function mordida(id: string, malha: THREE.Mesh, miolo: Tinta, o: Partial<Pick<Comida, 'fica' | 'rumo' | 'lugares' | 'pega'>> & { deita?: number; alto?: number; ate?: number } = {}): Comida {
  const m = mordivel(malha, miolo, o.ate);
  const b = malha.geometry.boundingBox!;
  const g = grupo(malha);
  malha.position.y = -b.min.y + (o.alto ?? 0.008);
  const y = malha.position.y;
  return {
    id, modo: 'mao', fica: o.fica === undefined ? guardanapo() : o.fica, sobe: g, come: m.come, boca: () => m.boca().add(v(0, y, 0)),
    pega: o.pega ?? v(b.min.x + 0.012, y + (b.min.y + b.max.y) / 2 - 0.004, 0), rumo: o.rumo ?? v(0.42, 0.34, -0.84).normalize(), monte: v(0, 0, 0), garfada: nada, lugares: o.lugares ?? 1, bebida: false,
  };
}

/** Uma camada de comida em cima do prato, com relevo, que vai diminuindo. */
function monte(mat: THREE.Material, r: number, alto: number, semente: number): THREE.Mesh {
  const g = new THREE.CircleGeometry(1, 36);
  // (mais anéis, para o relevo aparecer)
  const n = 9;
  const q = 36;
  const [p, uv, idx]: [number[], number[], number[]] = [[], [], []];
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j <= q; j++) {
      const a = (j / q) * PI * 2;
      const t = i / n;
      const [x, z] = [Math.cos(a) * t, Math.sin(a) * t];
      const cai = 1 - t ** 5;
      const gomos = 0.5 + 0.28 * Math.sin(x * 9 + semente) * Math.cos(z * 8 - semente) + 0.16 * Math.sin(x * 23 + z * 19 + semente);
      p.push(x * r, alto * cai * (0.35 + 0.65 * gomos), z * r);
      uv.push(0.5 + x * 0.33, 0.52 - z * 0.33);
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < q; j++) {
    const a = i * (q + 1) + j;
    idx.push(a, a + 1, a + q + 1, a + 1, a + q + 2, a + q + 1);
  }
  g.setIndex(idx);
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true;
  return m;
}

/** Garfo ou colher: a ponta é +x, e a mão segura no cabo. */
function talher(tipo: 'garfo' | 'colher', bocado: Tinta): { g: THREE.Group; bocado: THREE.Mesh } {
  const aco = '#c3c9cd';
  const o = new Obra().bota(macio(0.115, 0.004, 0.011, 4, 6), aco, [-0.055, 0.006, 0], [0, 0, 0.1]).bota(macio(0.03, 0.005, 0.017, 3, 4), aco, [-0.105, 0.001, 0]);
  if (tipo === 'colher') o.bota(elipse(0.024, 0.005, 0.016, 12, 6), '#d3d9dc', [0.022, 0.009, 0]);
  else {
    o.bota(macio(0.024, 0.003, 0.02, 4, 4), aco, [0.01, 0.01, 0]);
    for (const z of [-0.0075, -0.0025, 0.0025, 0.0075]) o.bota(new THREE.BoxGeometry(0.026, 0.002, 0.0024), aco, [0.034, 0.011, z]);
  }
  const b = new Obra().bota(elipse(0.015, 0.009, 0.013, 9, 6), bocado, [0.03, 0.017, 0]).malha();
  b.visible = false;
  return { g: grupo(o.malha(), b), bocado: b };
}

/** Prato ou tigela: a mão leva o garfo e a comida diminui na louça. */
function noPrato(id: string, o: { mat: THREE.Material; r?: number; tipo?: 'garfo' | 'colher'; tigela?: boolean; liquido?: string; alto?: number; bocado: Tinta; lugares?: number; em?: 'prato' | 'marmita' | 'tabua' }): Comida {
  const tipo = o.tipo ?? 'garfo';
  const r = o.r ?? 0.092;
  const louca = o.tigela
    ? new Obra().bota(torno([[0, 0.004], [r * 0.5, 0], [r * 0.55, 0.006], [r * 0.95, 0.045], [r, 0.058], [r * 0.95, 0.058], [r * 0.9, 0.046], [r * 0.5, 0.012], [0, 0.01]], 22), (p) => (p.y > 0.05 && Math.hypot(p.x, p.z) > r * 0.94 ? '#7fa8c9' : LOUCA)).malha()
    : new Obra().bota(torno([[0, 0.004], [r * 0.84, 0.002], [r * 1.24, 0.016], [r * 1.24, 0.019], [r * 0.96, 0.01], [0, 0.009]], 28), (p) => (Math.hypot(p.x, p.z) > r * 1.19 ? '#dfe7ea' : LOUCA)).malha();
  const y0 = o.tigela ? 0.014 : 0.009;
  const c = o.liquido ? new THREE.Mesh(new THREE.CircleGeometry(r * 0.94, 24).rotateX(-PI / 2), o.mat) : monte(o.mat, r, o.alto ?? 0.024, id.length * 1.7);
  c.position.y = o.liquido ? 0.046 : y0;
  const t = talher(tipo, o.bocado);
  const come = (f: number) => {
    if (o.liquido) (c.position.y = 0.046 - f * 0.032), c.scale.setScalar(1 - f * 0.4);
    else c.scale.set(1 - f * 0.72, 1 - f * 0.55, 1 - f * 0.66), c.position.setX(f * r * 0.2);
    c.visible = f < 0.97;
  };
  return { id, modo: 'talher', fica: grupo(louca, c), sobe: t.g, pega: v(-0.075, 0.002, 0), boca: () => v(0.03, 0.013, 0), rumo: v(0.5, 0.12, -0.86).normalize(), monte: v(0, y0 + 0.012, 0), come, garfada: (s) => (t.bocado.visible = s), lugares: o.lugares ?? 4, bebida: false };
}

// ------------------------------------------------------------------ uma a uma

const DOURADO = pintado('#c8792c', '#e2a24c');
const prataria = (k: string, itens: string[], usa?: string) => folha(`comida ${k}`, 256, (g) => soComida(g, itens, usa), 0.5);
/** O que vai em cima de cada prato do cardápio. */
const PRATO_FEITO: Record<string, [itens: string[], usa: string | undefined, bocado: string]> = {
  pf: [['arroz', 'feijao', 'salada'], 'bifeg', '#efe6d2'],
  baiao_carne: [['baiao', 'farofa', 'macaxeira'], 'carneg', '#d9b98a'],
  peixe: [['baiao', 'salada', 'limao'], 'peixeg', '#e8d2a0'],
  peixe_frito: [['baiao', 'farofa', 'limao'], 'peixeg', '#e8d2a0'],
  peixada: [['arroz', 'salada', 'limao', 'limao'], 'peixeg', '#f0dcb0'],
  galinha: [['arroz', 'macarrao', 'farofa'], 'frangog', '#ecd9ae'],
  frango: [['arroz', 'feijao', 'farofa'], 'frangog', '#ecd9ae'],
  camarao: [['arroz', 'salada', 'farofa', 'camarao', 'camarao', 'camarao'], undefined, '#f0a070'],
  panelada: [['feijao', 'arroz', 'farofa'], 'carneg', '#a5683c'],
  self: [['baiao', 'salada', 'farofa', 'macarrao'], 'carneg', '#e2c493'],
  baiao: [['baiao', 'baiao', 'baiao', 'baiao', 'macaxeira'], undefined, '#d9b98a'],
  carne_arroz: [['arroz', 'arroz', 'salada'], 'carneg', '#efe6d2'],
  pacoca: [['farofa', 'baiao'], 'carneg', '#d9a860'],
  linguica_arroz: [['arroz', 'salada', 'arroz', 'calabresa', 'calabresa'], undefined, '#c2502e'],
  cuscuz: [['cuscuz', 'cuscuz', 'cuscuz', 'cuscuz', 'cuscuz'], undefined, '#f3c33a'],
  cuscuz_ovo: [['cuscuz', 'cuscuz', 'cuscuz', 'cuscuz', 'cuscuz', 'ovo'], undefined, '#f3c33a'],
};
const PIZZA: Record<string, string[]> = {
  mussarela: ['molho', 'queijo', 'azeitona'],
  calabresa: ['molho', 'queijo', 'calabresa', 'cebola'],
  portuguesa: ['molho', 'queijo', 'presunto', 'ovo', 'cebola', 'azeitona'],
  carnesol: ['molho', 'queijo', 'carnedesol', 'cebola', 'requeijao'],
};

/** Fatia de pizza: a ponta é +x e a borda fica na mão. */
function fatia(sabor: string): THREE.Mesh {
  const L = 0.125;
  const A = 0.36;
  const [n, k] = [10, 6];
  const o = new Obra();
  const g = new THREE.PlaneGeometry(1, 1, n, k).rotateX(-PI / 2);
  const p = g.attributes.position;
  const leva = (y: number) => {
    const q = g.clone();
    const w = q.attributes.position;
    for (let i = 0; i < w.count; i++) {
      const t = p.getX(i) + 0.5;
      const a = p.getZ(i) * 2 * A;
      const r = L * (1 - t);
      w.setXYZ(i, L / 2 - r * Math.cos(a), y - (y > 0.004 ? 0 : 0) + (t > 0.9 ? -0.002 : 0), r * Math.sin(a) * 1.06);
    }
    q.computeVertexNormals();
    return q;
  };
  const queijo = sabor === 'portuguesa' ? '#f3d489' : '#f6d47c';
  const pintas: Record<string, [string, number]> = { mussarela: ['#3a4422', 3], calabresa: ['#b23a24', 5], portuguesa: ['#e58a90', 5], carnesol: ['#7a3a22', 6] };
  o.bota(leva(0.011), pintado(queijo, '#e6a744', 2));
  const baixo = leva(0.002).toNonIndexed();
  baixo.scale(1, 1, 1);
  o.bota(new THREE.BoxGeometry(0.001, 0.001, 0.001), queijo);
  // a massa, com espessura
  const forma = new THREE.Shape([new THREE.Vector2(L / 2, 0), ...[-1, -0.6, -0.2, 0.2, 0.6, 1].map((a) => new THREE.Vector2(L / 2 - L * Math.cos(a * A), L * Math.sin(a * A) * 1.06))]);
  o.bota(new THREE.ExtrudeGeometry(forma, { depth: 0.009, bevelEnabled: false }).rotateX(PI / 2).translate(0, 0.01, 0), '#e0b06a');
  for (let i = 0; i < 5; i++) {
    const a = ((i - 2) / 2) * A * 0.9;
    o.bota(elipse(0.012, 0.009, 0.016, 8, 6), DOURADO, [L / 2 - L * Math.cos(a), 0.008, L * Math.sin(a) * 1.04], [0, -a, 0]);
  }
  const [cp, np] = pintas[sabor] ?? pintas.mussarela;
  for (let i = 0; i < np; i++) {
    const t = 0.35 + ((i * 0.37) % 0.55);
    const a = (((i * 0.61) % 1) - 0.5) * 1.3 * A;
    o.bota(cil(0.0085, 0.0085, 0.003, 9), cp, [L / 2 - L * t * Math.cos(a), 0.0105, L * t * Math.sin(a)]);
  }
  return o.malha();
}

/** Uma laranja, caju, manga... cada um com o seu torno. */
type Faz = () => Comida;
const FAZ: Record<string, Faz> = {
  pao: () => mordida('pao', pao(), '#f7e8c8', { deita: 1 }),
  manteiga: () => mordida('manteiga', pao(true), '#fbeaa8', { fica: grupo(guardanapo()) }),
  paodoce: () => mordida('paodoce', new Obra().bota(elipse(0.052, 0.028, 0.046, 20, 12), (p) => (p.y > 0.008 && acaso(p, 3) > 0.62 ? '#fff8e6' : p.y < -0.014 ? '#b8702a' : cor('#d98b38').clone().lerp(cor('#efb35c'), acaso(p)))).malha(), '#fbe9c2'),
  bolo: () => mordida('bolo', new Obra().bota(macio(0.1, 0.05, 0.062, 9, 12), (p) => (p.y > 0.021 ? pintado('#c98426', '#dd9c3c')(p) : p.y < -0.021 ? '#c07e28' : pintado('#f4cb46', '#fbdc74', 3)(p))).malha(), pintado('#f4cb46', '#fbe08a', 4), { fica: pratinho() }),
  bolo_choc: () => mordida('bolo_choc', new Obra().bota(macio(0.1, 0.054, 0.062, 9, 12), (p) => (p.y > 0.017 ? '#3a1a0e' : Math.abs(p.y) < 0.004 ? '#f3e2c8' : pintado('#5a2e18', '#6d3b20', 3)(p))).malha(), (p) => (Math.abs(p.y) < 0.004 ? '#f3e2c8' : p.y > 0.017 ? '#3a1a0e' : '#6a3a20'), { fica: pratinho() }),
  pudim: () => ({ ...noPrato('pudim', { mat: folha('pudim', 64, (g) => { g.fillStyle = '#e2a53c'; g.fillRect(0, 0, 100, 100); g.fillStyle = '#7a3a10'; g.beginPath(); g.ellipse(50, 50, 28, 26, 0, 0, 7); g.fill(); }), r: 0.046, alto: 0.05, tipo: 'colher', bocado: '#eab650', lugares: 1 }) }),
  bolacha: () => mordida('bolacha', new Obra().bota(cil(0.029, 0.029, 0.005, 20), pintado('#8a5226', '#a4662f', 2), [0, 0, 0]).bota(cil(0.026, 0.026, 0.004, 20), '#fbe9ec', [0, 0.005, 0]).bota(cil(0.029, 0.029, 0.005, 20), pintado('#8a5226', '#a4662f', 2), [0, 0.009, 0]).malha(), (p) => (p.y > 0.004 && p.y < 0.01 ? '#fbe9ec' : '#a86c34'), { fica: saco('bolacha', '#c62f6e', '#ffd21f', '#ffffff', 'MARÉ', 'recheada'), lugares: 2 }),
  biscoito: () => mordida('biscoito', new Obra().bota(macio(0.056, 0.007, 0.05, 9, 10), (p) => (acaso(p, 2) > 0.8 ? '#b9772e' : '#edc98c')).malha(), '#f8e5bd', { fica: saco('biscoito', '#d8a11c', '#b3201e', '#7a1f12', 'SERTÃO', 'cream cracker'), lugares: 2 }),
  salgadinho: () => mordida('salgadinho', new Obra().bota(new THREE.TorusGeometry(0.02, 0.0085, 8, 18).rotateX(PI / 2).scale(1.25, 1, 1), pintado('#f0981c', '#ffc23c', 2)).malha(), '#ffe0a0', { fica: saco('salgadinho', '#e2461f', '#ffd21f', '#fff3b0', 'CROKÃO', 'queijo'), lugares: 2 }),
  rapadura: () => mordida('rapadura', new Obra().bota(macio(0.075, 0.024, 0.042, 9, 8), pintado('#8a4a1a', '#a86426', 2)).malha(), '#b87530'),
  picole: () => palito('picole', new Obra().bota(macio(0.085, 0.022, 0.042, 5, 14), pintado('#f7b22c', '#ffd05c', 2), [0.03, 0, 0]), '#ffe39a'),
  algodao_doce: () => palito('algodao_doce', new Obra().bota(elipse(0.06, 0.055, 0.055, 14, 10), pintado('#f59ac4', '#fbc4dd', 5), [0.055, 0, 0]).bota(elipse(0.035, 0.035, 0.035, 10, 8), pintado('#f7a8cc', '#fdd3e6', 5), [0.1, 0.012, 0.008]), '#fbc4dd'),
  pamonha: () => mordida('pamonha', new Obra().bota(macio(0.125, 0.04, 0.05, 6, 12), pintado('#a9bd52', '#cfd97f', 3)).bota(macio(0.012, 0.043, 0.053, 4, 12), '#e8dca0').malha(), pintado('#f2d058', '#fae08a', 4), { fica: pratinho(0.085) }),
  queijo: () => palito('queijo', new Obra().bota(macio(0.1, 0.022, 0.028, 8, 12), (p) => (acaso(p, 1.3) > 0.62 && Math.abs(p.z) > 0.01 ? '#c98a3a' : '#f8e3a4'), [0.035, 0, 0]), '#fff2c8'),
  espetinho: () => {
    const o = new Obra();
    for (let i = 0; i < 4; i++) o.bota(macio(0.025, 0.024, 0.027, 4, 6), pintado(i === 2 ? '#d9b27a' : '#6b3018', i === 2 ? '#a86a30' : '#9a522c', 2), [i * 0.0265, 0, 0], [i * 0.6, 0, 0]);
    const c = palito('espetinho', o, '#a8603c', 0.115);
    c.fica = grupo(pratinho(0.09), at(new Obra().bota(elipse(0.03, 0.014, 0.024, 12, 8), pintado('#e2b85a', '#c98f34', 5)).malha(), 0.0, 0.008, 0.045));
    c.lugares = 2;
    return c;
  },
  tapioca: () => mordida('tapioca', meiaLua('#fdfaf2', '#e8dcc0', '#f6cf5a'), (p) => (Math.abs(p.y) < 0.006 ? '#f6cf5a' : '#fffdf6'), { fica: pratinho(0.085) }),
  beiju: () => mordida('beiju', meiaLua('#f6efdc', '#d9b87c', '#efe2c2'), '#fffaf0'),
  salgado: () => mordida('salgado', new Obra().bota(torno([[0, -0.05], [0.004, -0.046], [0.011, -0.03], [0.022, -0.008], [0.029, 0.012], [0.028, 0.026], [0.018, 0.036], [0, 0.04]], 18).rotateZ(PI / 2), (p) => (acaso(p, 2) > 0.7 ? '#f0b04e' : '#c8762a')).malha(), (p) => (Math.hypot(p.y, p.z) < 0.013 ? '#efdcb8' : '#f8e6bc')),
  pastel: () => mordida('pastel', new Obra().bota(macio(0.105, 0.024, 0.07, 3, 14), (p) => (acaso(p, 1.5) > 0.72 ? '#f6cf80' : '#d9973c')).bota(macio(0.128, 0.006, 0.09, 12, 14), pintado('#c9842e', '#e0a34c', 2)).malha(), (p) => (Math.abs(p.y) < 0.006 && Math.abs(p.z) < 0.026 ? '#8a4a28' : '#fbeecb')),
  pizza: () => mordida('pizza', fatia('mussarela'), '#f7e3b8', { fica: pratinho(0.085) }),
  castanha: () => mordida('castanha', new Obra().bota(new THREE.TorusGeometry(0.0105, 0.0065, 8, 12, PI * 1.1).rotateX(PI / 2), pintado('#e8c890', '#c99a56', 2)).malha(), '#f7e6c4', { fica: saco('castanha', '#e9dcc0', '#8a5a2a', '#5a3314', 'CASTANHA', 'torrada') }),
  caju: () => mordida('caju', new Obra().bota(torno([[0, -0.034], [0.017, -0.031], [0.024, -0.015], [0.027, 0.006], [0.024, 0.026], [0.012, 0.036], [0, 0.037]], 18).rotateZ(-PI / 2), (p) => cor('#f0b01e').clone().lerp(cor('#dd3418'), THREE.MathUtils.clamp(0.5 - p.x * 14 + (acaso(p) - 0.5) * 0.4, 0, 1))).bota(new THREE.TorusGeometry(0.009, 0.0062, 7, 10, PI), '#6a5a48', [-0.043, 0.002, 0], [0, 0, PI / 2]).malha(), '#fbd98a', { fica: null, pega: v(-0.03, 0.02, 0) }),
  manga: () => mordida('manga', new Obra().bota(elipse(0.05, 0.034, 0.036, 20, 14), (p) => cor('#7fae32').clone().lerp(cor('#f0902a'), THREE.MathUtils.clamp(0.5 + p.x * 11 + (acaso(p) - 0.5) * 0.3, 0, 1))).malha(), '#ffbe35', { fica: null }),
  banana: () => {
    // a casca abre na mão e a fruta aparece
    const curva = (r: number, x0: number, x1: number, tinta: Tinta, o: Obra) => {
      const liso = new THREE.CylinderGeometry(1, 1, 1, 9, 14).translate(0, 0.5, 0);
      const p = liso.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const t = p.getY(i);
        const x = x0 + (x1 - x0) * t;
        const k = r * Math.min(1, Math.sqrt(Math.max(0.02, (t < 0.5 ? t : 1 - t) * 6)));
        p.setXYZ(i, x, 0.02 * Math.cos(x * 15) - 0.01 + p.getX(i) * k, p.getZ(i) * k);
      }
      liso.computeVertexNormals();
      o.bota(liso, tinta);
    };
    const o = new Obra();
    curva(0.0135, -0.03, 0.075, pintado('#fbf0c4', '#f3e09c', 2), o);
    const casca = new Obra();
    curva(0.0165, -0.09, 0.0, (p) => (acaso(p, 2) > 0.93 ? '#7a5a1e' : '#f4c824'), casca);
    casca.bota(cil(0.005, 0.004, 0.018, 7), '#8a7a2a', [-0.1, 0, 0], [0, 0, PI / 2]);
    for (let i = 0; i < 3; i++) casca.bota(macio(0.045, 0.003, 0.016, 3, 6), i ? '#f6d458' : '#f1c020', [0.004, -0.012 + (i === 1 ? 0.002 : 0), (i - 1) * 0.019], [0, (i - 1) * -0.5, -0.9]);
    const c = mordida('banana', o.malha(), '#fff6d6', { fica: null, alto: 0.014, pega: v(-0.06, 0.012, 0), rumo: v(0.35, 0.7, -0.6).normalize() });
    const k = casca.malha();
    k.position.y = c.sobe.children[0].position.y;
    c.sobe.add(k);
    return c;
  },
  melancia: () => {
    const f = new THREE.Shape([new THREE.Vector2(0.07, 0), new THREE.Vector2(-0.045, 0.078), new THREE.Vector2(-0.066, 0.04), new THREE.Vector2(-0.072, 0), new THREE.Vector2(-0.066, -0.04), new THREE.Vector2(-0.045, -0.078)]);
    const g = subdivide(new THREE.ExtrudeGeometry(f, { depth: 0.022, bevelEnabled: false }).rotateX(PI / 2), 3);
    const cura = (p: THREE.Vector3) => { const d = Math.hypot(p.x - 0.07, p.z); return d > 0.137 ? '#2f7d32' : d > 0.128 ? '#dff0c0' : d > 0.118 ? '#f6b8a8' : '#e8392f'; };
    const o = new Obra().bota(g, cura);
    for (let i = 0; i < 12; i++) for (const y of [0.001, -0.0225]) o.bota(elipse(0.0034, 0.0014, 0.0022, 6, 4), '#1d1410', [0.045 - (i % 4) * 0.026, y, ((i * 0.37) % 1 - 0.5) * (0.02 + (i % 4) * 0.028)]);
    return mordida('melancia', o.malha(), '#ee4a3e', { ate: 0.84, lugares: 2, rumo: v(0.3, 0.3, -0.9).normalize() });
  },
  sorvete: () => {
    const o = new Obra()
      .bota(torno([[0.004, 0], [0.024, 0.085], [0.0265, 0.088], [0.0225, 0.088]], 16).rotateZ(-PI / 2).translate(-0.09, 0, 0), (p) => (Math.sin(p.x * 420) * Math.sin(Math.atan2(p.y, p.z) * 8) > 0.55 ? '#a8682a' : '#d9a05a'))
      .bota(elipse(0.028, 0.029, 0.029, 18, 14), pintado('#f7b63a', '#ffd070', 3), [0.014, 0, 0])
      .bota(elipse(0.026, 0.026, 0.026, 18, 14), pintado('#6a3a22', '#86502e', 3), [0.05, 0.002, 0]);
    return mordida('sorvete', o.malha(), (p) => (p.x > 0.03 ? '#7a4628' : p.x > -0.01 ? '#ffd070' : '#e8bd7c'), { fica: null, pega: v(-0.05, 0.03, 0), rumo: v(0.22, 0.86, -0.46).normalize() });
  },
  // de prato e de colher
  tiragosto: () => noPrato('tiragosto', { mat: folha('comida macaxeira', 128, (g) => { for (let i = 0; i < 26; i++) { g.save(); g.translate(50 + Math.cos(i * 2.4) * Math.sqrt(i) * 7.4, 50 + Math.sin(i * 2.4) * Math.sqrt(i) * 7.4); g.rotate(i * 1.9); g.fillStyle = '#b87f26'; g.fillRect(-13, -5, 26, 10); g.fillStyle = i % 3 ? '#f3cf74' : '#e9b850'; g.fillRect(-12, -4, 24, 7); g.restore(); } }, 0.5), r: 0.066, alto: 0.03, bocado: '#f8dc8a', lugares: 2 }),
  caldo: () => noPrato('caldo', { mat: folha('caldo', 128, (g) => { g.fillStyle = '#9a5418'; g.fillRect(0, 0, 100, 100); for (let i = 0; i < 26; i++) { g.fillStyle = ['#c07a2c', '#5f8f2c', '#7a3e10', '#e2b04a'][i % 4]; g.beginPath(); g.arc((i * 37) % 100, (i * 61) % 100, 2 + (i % 3) * 1.6, 0, 7); g.fill(); } }), r: 0.066, tigela: true, liquido: '#9a5418', tipo: 'colher', bocado: '#b06a24', lugares: 2 }),
  sopa: () => noPrato('sopa', { mat: folha('sopa', 128, (g) => { g.fillStyle = '#c9862e'; g.fillRect(0, 0, 100, 100); for (let i = 0; i < 26; i++) { g.fillStyle = ['#c07a2c', '#5f8f2c', '#7a3e10', '#e2b04a'][i % 4]; g.beginPath(); g.arc((i * 37) % 100, (i * 61) % 100, 2 + (i % 3) * 1.6, 0, 7); g.fill(); } }), r: 0.066, tigela: true, liquido: '#c9862e', tipo: 'colher', bocado: '#b06a24', lugares: 2 }),
  acai: () => noPrato('acai', { mat: folha('acai', 128, (g) => { g.fillStyle = '#3d1235'; g.fillRect(0, 0, 100, 100); for (let i = 0; i < 40; i++) { g.fillStyle = i % 2 ? '#d9a55a' : '#54204a'; g.beginPath(); g.ellipse(50 + Math.cos(i * 2.4) * i * 0.8, 50 + Math.sin(i * 2.4) * i * 0.7, 2.6, 1.6, i, 0, 7); g.fill(); } for (let i = 0; i < 6; i++) { g.fillStyle = '#f6e6a0'; g.beginPath(); g.arc(50 + Math.cos(i) * 20, 50 + Math.sin(i) * 20, 6, 0, 7); g.fill(); } }), r: 0.066, tigela: true, liquido: '#3d1235', tipo: 'colher', bocado: '#54204a', lugares: 2 }),
  // bebidas
  refri: () => copo('refri', '#d2922a', { gelo: true, fica: at(garrafa(0.3, 0.047, '#b9791e', '#1f7a3b', rotulo('guarana', '#1f7a3b', '#ffd21f', '#ffffff', 'TUPÃ', 'guaraná')), 0.075, 0, 0), lugares: 2 }),
  refri_lata: () => lata('refri_lata', rotulo('lata', '#1f7a3b', '#ffd21f', '#ffffff', 'TUPÃ', 'guaraná')),
  cerveja: () => copo('cerveja', '#e9a820', { espuma: '#fff6dc', fica: at(garrafa(0.235, 0.034, '#5a2f10', '#d8b23a', rotulo('cerveja', '#f2c62a', '#b3201e', '#7a1410', 'SERTÃ', 'gelada')), 0.07, 0, 0), lugares: 2 }),
  suco: () => copo('suco', '#f5ac22', { h: 0.13, gelo: true }),
  caldo_cana: () => copo('caldo_cana', '#b9b24a', { h: 0.13, gelo: true }),
  cafe_leite: () => copo('cafe_leite', '#a8744a', { h: 0.09, r: 0.033, espuma: '#e8d0b0' }),
  cafe_pronto: () => copo('cafe_pronto', '#2a140a', { h: 0.066, r: 0.027, plastico: true }),
  leite: () => copo('leite', '#fdfbf4'),
  vitamina: () => copo('vitamina', '#f59a2a', { h: 0.1, espuma: '#ffd9a0' }),
  soro: () => copo('soro', '#dfe9e6'),
  copo_agua: () => copo('copo_agua', '#d6e8ee', { h: 0.1 }),
  antiacido: () => copo('antiacido', '#eef4f2', { h: 0.1, espuma: '#ffffff' }),
  dor: () => copo('dor', '#d6e8ee', { h: 0.1 }),
  agua: () => {
    const h = 0.21;
    const r = 0.031;
    const agua = new Obra().bota(cil(r * 0.9, r * 0.92, 1, 14), '#cfe9f4').malha();
    agua.material = plastico;
    const g = grupo(agua, garrafa(h, r, '#e6f4f8', '#2467b8', rotulo('agua', '#f4fbff', '#2467b8', '#1f4fa8', 'MARANGUAPE', 'água mineral'), true));
    const tampa = (f: number) => void agua.scale.set(1, Math.max(0.001, h * 0.7 * (1 - f)), 1);
    tampa(0);
    return { id: 'agua', modo: 'garrafa', fica: null, sobe: g, pega: v(-r * 0.7, h * 0.4, r * 0.8), boca: () => v(0, h, 0), rumo: v(0, 1, 0), monte: v(0, 0, 0), come: tampa, garfada: nada, lugares: 1, bebida: true };
  },
  achocolatado: () => {
    const cx = new Obra().bota(macio(0.05, 0.095, 0.036, 14, 6), (p) => (p.y > 0.022 ? '#fbf3df' : p.y < -0.024 ? '#f2b705' : '#5a2c14'), [0, 0.048, 0]).bota(elipse(0.014, 0.012, 0.002, 10, 6), '#f2dcb4', [0, 0.05, 0.0185]).bota(elipse(0.014, 0.012, 0.002, 10, 6), '#f2dcb4', [0, 0.05, -0.0185]).bota(cil(0.0026, 0.0026, 0.05, 6), '#f4f4f0', [0.01, 0.092, 0], [-0.3, 0, 0]).malha();
    return { id: 'achocolatado', modo: 'canudo', fica: null, sobe: grupo(cx), pega: v(-0.022, 0.045, 0.022), boca: () => v(0.01, 0.14, -0.015), rumo: v(0, 1, 0), monte: v(0, 0, 0), come: (f) => void cx.scale.setX(1 - f * 0.16), garfada: nada, lugares: 1, bebida: true };
  },
  coco: () => {
    const c = new Obra().bota(elipse(0.066, 0.064, 0.066, 20, 14), pintado('#4f8f2e', '#76ae42', 1), [0, 0.062, 0]).bota(cil(0.034, 0.03, 0.005, 14), '#f6f0dc', [0, 0.119, 0]).bota(cil(0.011, 0.011, 0.002, 10), '#8a7a5a', [0.004, 0.1235, 0]).bota(cil(0.003, 0.003, 0.075, 6), '#e0443a', [0.004, 0.112, 0], [-0.4, 0, 0]).malha();
    return { id: 'coco', modo: 'canudo', fica: null, sobe: grupo(c), pega: v(-0.054, 0.05, 0.036), boca: () => v(0.004, 0.18, -0.029), rumo: v(0, 1, 0), monte: v(0, 0, 0), come: nada, garfada: nada, lugares: 2, bebida: true };
  },
};

const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number): T => (o.position.set(x, y, z), o);
/** Mais triângulos, para a mordida e a cor terem onde pegar. */
function subdivide(g: THREE.BufferGeometry, vezes: number): THREE.BufferGeometry {
  let n = g.index ? g.toNonIndexed() : g;
  for (let k = 0; k < vezes; k++) {
    const p = n.attributes.position;
    const fora: number[] = [];
    const [a, b, c, ab, bc, ca] = [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector3());
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i);
      b.fromBufferAttribute(p, i + 1);
      c.fromBufferAttribute(p, i + 2);
      ab.lerpVectors(a, b, 0.5);
      bc.lerpVectors(b, c, 0.5);
      ca.lerpVectors(c, a, 0.5);
      for (const q of [a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca]) fora.push(q.x, q.y, q.z);
    }
    n = new THREE.BufferGeometry();
    n.setAttribute('position', new THREE.Float32BufferAttribute(fora, 3));
  }
  n.computeVertexNormals();
  return n;
}

function pao(comManteiga = false): THREE.Mesh {
  return new Obra()
    .bota(elipse(0.072, 0.03, 0.036, 26, 16), (p) => (p.y > 0.012 && Math.abs(p.z) < 0.009 + 0.004 * Math.sin(p.x * 200) && Math.abs(p.x) < 0.052 ? (comManteiga ? '#ffe98a' : '#f8dfa8') : p.y < -0.014 ? '#c98a3c' : pintado('#d08a34', '#e8b25c')(p)))
    .malha();
}
function meiaLua(fora: string, pinta: string, recheio: string): THREE.Mesh {
  const meia = (y: number) => {
    const f = new THREE.Shape();
    f.absarc(0, 0, 0.066, 0, PI, false);
    return subdivide(new THREE.ExtrudeGeometry(f, { depth: 0.008, bevelEnabled: false }).rotateX(PI / 2).translate(0, y, 0.03), 2);
  };
  const casca = (p: THREE.Vector3) => (acaso(p, 1.2) > 0.86 ? pinta : fora);
  return new Obra().bota(meia(0.016), casca).bota(meia(0), casca).bota(macio(0.115, 0.009, 0.05, 6, 10), recheio, [0, 0.004, 0.002]).malha();
}
/** Saquinho aberto, em pé, com o rótulo. */
function saco(k: string, fundo: string, faixa: string, letra: string, nome: string, pe: string): THREE.Object3D {
  const g = macio(0.085, 0.115, 0.04, 5, 8).translate(0, 0.058, 0);
  // o rótulo dá a volta
  const [p, uv] = [g.attributes.position, new Float32Array(g.attributes.position.count * 2)];
  for (let i = 0; i < p.count; i++) (uv[i * 2] = 0.5 + (p.getX(i) / 0.085) * 0.48), (uv[i * 2 + 1] = p.getY(i) / 0.116);
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const m = new THREE.Mesh(g, folha(`saco ${k}`, 128, (c) => {
    c.fillStyle = fundo;
    c.fillRect(0, 0, 100, 100);
    c.fillStyle = faixa;
    c.fillRect(0, 26, 100, 34);
    c.fillStyle = letra;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `900 ${Math.min(24, 128 / nome.length)}px Arial`;
    c.fillText(nome, 50, 44, 84);
    c.font = '700 9px Arial';
    c.fillStyle = faixa;
    c.fillText(pe, 50, 72, 80);
    c.fillStyle = 'rgba(255,255,255,.35)';
    for (let i = 0; i < 12; i++) c.fillRect(i * 9, 0, 3, 7), c.fillRect(i * 9, 93, 3, 7);
  }));
  m.castShadow = true;
  return at(grupo(m), 0.07, 0, 0.01);
}
function palito(id: string, o: Obra, miolo: Tinta, cabo = 0.075): Comida {
  const m = o.malha();
  const c = mordida(id, m, miolo, { rumo: v(0.45, 0.62, -0.64).normalize() });
  const x0 = m.geometry.boundingBox!.min.x;
  const pau = new Obra().bota(macio(cabo + 0.04, 0.004, id === 'picole' ? 0.01 : 0.004, 4, 4), '#dcb77c', [x0 - cabo / 2 + 0.02, 0, 0]).malha();
  pau.position.y = m.position.y;
  c.sobe.add(pau);
  c.pega.set(x0 - cabo + 0.03, m.position.y, 0);
  return c;
}
function lata(id: string, mat: THREE.Material): Comida {
  const [h, r] = [0.12, 0.031];
  const o = new Obra().bota(torno([[0, 0.004], [r * 0.8, 0], [r, 0.008]], 18), '#c3c8cc').bota(torno([[r, h - 0.01], [r * 0.84, h], [r * 0.8, h - 0.004], [0, h - 0.004]], 18), '#cfd4d7').bota(elipse(0.008, 0.001, 0.011, 8, 4), '#9aa1a6', [0, h - 0.002, 0.004]).bota(elipse(0.009, 0.0008, 0.008, 8, 4), '#1c1c1e', [0, h - 0.0028, -0.013]).malha();
  const g = grupo(o, new THREE.Mesh(new THREE.CylinderGeometry(r, r, h - 0.018, 18, 1, true).translate(0, h / 2 - 0.001, 0), mat));
  return { id, modo: 'copo', fica: null, sobe: g, pega: v(-r * 0.75, h * 0.48, r * 0.8), boca: () => v(0, h, -r * 0.8), rumo: v(0, 1, 0), monte: v(0, 0, 0), come: nada, garfada: nada, lugares: 1, bebida: true };
}

/** Marmita de alumínio com a comida do prato (o prato que se levou para comer depois). */
function marmita(c: Comida): Comida {
  const g = new THREE.Group();
  const borda = new Obra().bota(torno([[0, 0.002], [0.088, 0], [0.106, 0.036], [0.112, 0.038], [0.112, 0.036], [0.104, 0.034], [0.09, 0.005], [0, 0.005]], 28), pintado('#c9ced2', '#aeb5ba', 3)).malha();
  const comida = (c.fica as THREE.Group).children[1];
  g.add(borda, at(comida, 0, 0.02, 0));
  return { ...c, fica: g, monte: v(0, 0.03, 0) };
}

/** Uma comida ou bebida nova, pronta para a bandeja ou para a mão. */
export function novaComida(id: string, paraViagem = false): Comida | null {
  const e = ITEMS[id];
  if (!e || !temForma(id)) return null;
  const p = id.replace(/^prato_/, '');
  let c: Comida;
  if (FAZ[id]) c = FAZ[id]();
  else if (PIZZA[p]) {
    // pizza pequena, com a fatia já cortada na mão
    const inteira = monte(folha(`pizza ${p}`, 256, (g) => soPizza(g, PIZZA[p]), 0.5), 0.112, 0.012, 2);
    const uv = inteira.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + (uv.getX(i) - 0.5) * 1.386, 0.5 + (uv.getY(i) - 0.52) * 1.386);
    const base = new Obra().bota(cil(0.128, 0.128, 0.004, 28), '#aab2b8').bota(cil(0.108, 0.112, 0.008, 28), '#d9a55e', [0, 0.004, 0]).malha();
    c = mordida(id, fatia(p), '#f7e3b8', { fica: grupo(base, at(inteira, 0, 0.012, 0)), lugares: 4, alto: 0.03 });
    const morde = c.come;
    c.come = (f) => (morde(f), inteira.scale.setScalar(1 - f * 0.12));
  } else {
    const [itens, usa, bocado] = PRATO_FEITO[p] ?? PRATO_FEITO.pf;
    c = noPrato(id, { mat: prataria(p, itens, usa), bocado, tipo: /cuscuz|pacoca/.test(p) ? 'colher' : 'garfo' });
    if (paraViagem) c = marmita(c);
  }
  c.id = id;
  return c;
}

/** Dá para comer ou beber isto (e não passar na pele, ler, empinar...)? */
export const temForma = (id: string): boolean => !!ITEMS[id]?.usar && (!!FAZ[id] || !!PRATO_FEITO[id] || id.startsWith('prato_'));

const LUGARES = new Map<string, number>();
/** Quantos dos seis lugares da bandeja isto ocupa. */
export function ocupa(id: string): number {
  let n = LUGARES.get(id);
  if (n === undefined) {
    n = PRATO_FEITO[id] || id.startsWith('prato_') ? 4 : ['refri', 'cerveja', 'bolacha', 'biscoito', 'salgadinho', 'espetinho', 'melancia', 'tiragosto', 'caldo', 'acai', 'coco'].includes(id) ? 2 : 1;
    LUGARES.set(id, n);
  }
  return n;
}

/** Devolve a memória das malhas (os materiais são de todos). */
export function descarta(o: THREE.Object3D): void {
  o.removeFromParent();
  o.traverse((q) => (q as THREE.Mesh).isMesh && (q as THREE.Mesh).geometry.dispose());
}
