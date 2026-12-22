import * as THREE from 'three';
import type { Atlas } from './atlas';
import { comodoDaCaixa, type Comodo } from './comodos';

/** Um pedaço de malha com um material só (a malha inteira, ou um grupo de faces dela). */
interface Piece {
  obj: THREE.Mesh | THREE.Line;
  start: number;
  count: number;
  /** Cor do material original (só quando o grupo usa cor de vértice). */
  color?: THREE.Color;
}

/**
 * Como trocar um material por um compartilhado: `key` agrupa, `make` cria o
 * material comum (com cor de vértice) e `color` é a cor que o pedaço leva.
 */
export type ShareRule = (m: THREE.Material) => { key: string; make: () => THREE.Material; color: THREE.Color } | null;

/**
 * Junta peças de cenário que nunca mudam em poucas malhas: uma por material
 * e por cômodo (o interior de cada casa ou loja fica separado, para sumir de
 * longe). Cada malha separada custa uma chamada de desenho (e outra na sombra),
 * e uma caixa com um material por face custa seis. Materiais que só diferem na
 * cor viram um só, com cor de vértice.
 *
 * Só entra o que ainda está direto na cena, sem filhos, visível e com
 * material opaco. O resto fica como está.
 */
export function bakeStatics(scene: THREE.Scene, items: THREE.Object3D[], comodos: Comodo[], share: ShareRule): { before: number; after: number } {
  interface Group {
    mat: THREE.Material;
    cast: boolean;
    recv: boolean;
    line: boolean;
    /** Cor de vértice: cada pedaço leva a cor do seu material original. */
    tint: boolean;
    comodo: number;
    list: Piece[];
  }
  const shared = new Map<string, THREE.Material>();
  const groups = new Map<string, Group>();
  const used: THREE.Object3D[] = [];
  const caixa = new THREE.Box3();
  const usable = (m: THREE.Material | undefined) => !!m && !m.transparent && !m.vertexColors && m.visible;
  let before = 0;
  for (const o of new Set(items)) {
    if (o.parent !== scene || o.children.length > 0 || !o.visible) continue;
    const mesh = o as THREE.Mesh;
    const line = (o as THREE.Line).isLine === true;
    if (!(mesh.isMesh && !(o as THREE.InstancedMesh).isInstancedMesh) && !line) continue;
    const geo = mesh.geometry;
    if (!geo.attributes.position || geo.morphAttributes.position) continue;
    const total = geo.index ? geo.index.count : geo.attributes.position.count;
    // pedaços: um por grupo de faces quando o material é uma lista
    const pieces: [THREE.Material, number, number][] = [];
    if (Array.isArray(mesh.material)) {
      if (line || geo.groups.length === 0) continue;
      const mats = mesh.material;
      if (!geo.groups.every((g) => usable(mats[g.materialIndex ?? 0]))) continue;
      for (const g of geo.groups) {
        const end = Math.min(total, g.start + g.count);
        if (end > g.start) pieces.push([mats[g.materialIndex ?? 0], g.start, end - g.start]);
      }
    } else {
      if (!usable(mesh.material)) continue;
      pieces.push([mesh.material, 0, total]);
    }
    o.updateMatrixWorld(true);
    const c = (o.userData.comodo as number | undefined) ?? comodoDaCaixa(comodos, caixa.setFromObject(o));
    for (const [mat, start, count] of pieces) {
      const rule = line ? null : share(mat);
      const key = `${rule ? rule.key : mat.uuid}|${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}|${line ? 'L' : 'M'}|${c}`;
      let g = groups.get(key);
      if (!g) {
        let gm = mat;
        if (rule) {
          gm = shared.get(rule.key) ?? rule.make();
          shared.set(rule.key, gm);
        }
        g = { mat: gm, cast: o.castShadow, recv: o.receiveShadow, line, tint: rule !== null, comodo: c, list: [] };
        groups.set(key, g);
      }
      g.list.push({ obj: mesh, start, count, color: rule?.color });
    }
    before += pieces.length;
    used.push(o);
  }
  for (const g of groups.values()) {
    const geo = g.line ? mergeLines(g.list) : mergeMeshes(g.list, g.tint);
    const merged = g.line ? new THREE.LineSegments(geo, g.mat) : new THREE.Mesh(geo, g.mat);
    merged.castShadow = g.cast;
    merged.receiveShadow = g.recv;
    merged.matrixAutoUpdate = false;
    merged.name = 'cenario';
    if (g.comodo >= 0) comodos[g.comodo].malhas.push(merged);
    scene.add(merged);
  }
  if (used.length) scene.remove(...used);
  return { before, after: groups.size };
}

/**
 * Junta as peças de cor lisa de um objeto que se mexe inteiro (porta, TV, hélice) numa malha só,
 * com cor de vértice. O que tem textura, brilho ou transparência, e o que está em `soltas`
 * (peças que se mexem sozinhas), continua separado.
 */
export function juntaObjeto(g: THREE.Object3D, soltas: THREE.Object3D[] = []): void {
  g.updateMatrixWorld(true);
  const inv = g.matrixWorld.clone().invert();
  const pecas: THREE.Mesh[] = [];
  const olha = (o: THREE.Object3D) => {
    for (const f of o.children) {
      if (soltas.includes(f)) continue;
      const m = f as THREE.Mesh;
      if (m.isMesh && !Array.isArray(m.material) && m.material.userData.plain && m.visible) pecas.push(m);
      olha(f);
    }
  };
  olha(g);
  if (pecas.length < 2) return;
  const lista = pecas.map((m): Piece => {
    const q = new THREE.Mesh(m.geometry);
    q.matrixWorld.multiplyMatrices(inv, m.matrixWorld);
    return { obj: q, start: 0, count: m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count, color: (m.material as THREE.MeshStandardMaterial).color };
  });
  const uma = new THREE.Mesh(mergeMeshes(lista, true), MAT_OBJETO);
  uma.castShadow = pecas.some((m) => m.castShadow);
  uma.receiveShadow = pecas.some((m) => m.receiveShadow);
  for (const m of pecas) m.removeFromParent();
  g.add(uma);
}
const MAT_OBJETO = new THREE.MeshLambertMaterial({ vertexColors: true });

function mergeMeshes(list: Piece[], tint: boolean): THREE.BufferGeometry {
  // cada pedaço leva só os vértices que os seus triângulos usam
  let nv = 0;
  let ni = 0;
  let hasUv = false;
  const maps: Map<number, number>[] = [];
  for (const pc of list) {
    const g = pc.obj.geometry;
    const map = new Map<number, number>();
    for (let k = pc.start; k < pc.start + pc.count; k++) {
      const vi = g.index ? g.index.getX(k) : k;
      if (!map.has(vi)) map.set(vi, map.size);
    }
    maps.push(map);
    nv += map.size;
    ni += pc.count;
    if (g.attributes.uv) hasUv = true;
  }
  const pos = new Float32Array(nv * 3);
  const nor = new Float32Array(nv * 3);
  const uv = hasUv ? new Float32Array(nv * 2) : null;
  const col = tint ? new Float32Array(nv * 3) : null;
  const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  const nm = new THREE.Matrix3();
  const v = new THREE.Vector3();
  let vo = 0;
  let io = 0;
  list.forEach((pc, n) => {
    const g = pc.obj.geometry;
    const P = g.attributes.position;
    const N = g.attributes.normal;
    const U = g.attributes.uv;
    const M = pc.obj.matrixWorld;
    nm.getNormalMatrix(M);
    const map = maps[n];
    for (const [vi, j] of map) {
      const o = vo + j;
      v.fromBufferAttribute(P, vi).applyMatrix4(M);
      pos[o * 3] = v.x;
      pos[o * 3 + 1] = v.y;
      pos[o * 3 + 2] = v.z;
      if (N) {
        v.fromBufferAttribute(N, vi).applyMatrix3(nm).normalize();
        nor[o * 3] = v.x;
        nor[o * 3 + 1] = v.y;
        nor[o * 3 + 2] = v.z;
      }
      if (uv && U) {
        uv[o * 2] = U.getX(vi);
        uv[o * 2 + 1] = U.getY(vi);
      }
      if (col && pc.color) {
        col[o * 3] = pc.color.r;
        col[o * 3 + 1] = pc.color.g;
        col[o * 3 + 2] = pc.color.b;
      }
    }
    // espelhada: o three.js inverteria a face da frente; aqui invertemos os triângulos
    const flip = M.determinant() < 0;
    for (let k = 0; k + 2 < pc.count; k += 3) {
      const at = (q: number) => vo + map.get(g.index ? g.index.getX(pc.start + q) : pc.start + q)!;
      idx[io + k] = at(k);
      idx[io + k + 1] = at(flip ? k + 2 : k + 1);
      idx[io + k + 2] = at(flip ? k + 1 : k + 2);
    }
    vo += map.size;
    io += pc.count;
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (uv) out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere();
  out.computeBoundingBox();
  return out;
}

/** Fios: cada linha vira pares de pontos de um LineSegments só. */
function mergeLines(list: Piece[]): THREE.BufferGeometry {
  const pts: number[] = [];
  const v = new THREE.Vector3();
  const w = new THREE.Vector3();
  for (const { obj } of list) {
    const P = obj.geometry.attributes.position;
    const step = (obj as THREE.LineSegments).isLineSegments === true ? 2 : 1;
    for (let i = 0; i + 1 < P.count; i += step) {
      v.fromBufferAttribute(P, i).applyMatrix4(obj.matrixWorld);
      w.fromBufferAttribute(P, i + 1).applyMatrix4(obj.matrixWorld);
      pts.push(v.x, v.y, v.z, w.x, w.y, w.z);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  out.computeBoundingSphere();
  return out;
}

/**
 * Letreiros, cartazes e desenhos de fundo: os desenhos vão para uma imagem só e as placas para uma
 * malha por cômodo.
 */
export function juntaPlacas(scene: THREE.Scene, placas: THREE.Mesh[], fundos: { m: THREE.Mesh; tampa: Comodo | null }[], comodos: Comodo[], atlas: Atlas): void {
  const desenho = (m: THREE.Mesh) => (m.material as THREE.MeshStandardMaterial).map!.image as HTMLCanvasElement;
  const todas = [...placas, ...fundos.map((f) => f.m)];
  if (!todas.length) return;
  for (const m of todas) atlas.usa(desenho(m));
  const { tex, onde } = atlas.monta();
  const junta = (lista: THREE.Mesh[], mat: THREE.Material): THREE.Mesh => {
    const pos: number[] = [];
    const nor: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    const v = new THREE.Vector3();
    for (const m of lista) {
      m.updateMatrixWorld(true);
      const [u0, v0, u1, v1] = onde(desenho(m));
      const g = m.geometry;
      const base = pos.length / 3;
      for (let i = 0; i < 4; i++) {
        v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(m.matrixWorld);
        pos.push(v.x, v.y, v.z);
        v.set(0, 0, 1).transformDirection(m.matrixWorld);
        nor.push(v.x, v.y, v.z);
        uv.push(THREE.MathUtils.lerp(u0, u1, g.attributes.uv.getX(i)), THREE.MathUtils.lerp(v0, v1, g.attributes.uv.getY(i)));
      }
      idx.push(base, base + 2, base + 1, base + 2, base + 3, base + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, mat);
    mesh.matrixAutoUpdate = false;
    mesh.name = 'cenario';
    scene.add(mesh);
    return mesh;
  };
  const caixa = new THREE.Box3();
  // (a parede da cidade é puxada para a frente; o letreiro pintado nela, mais ainda, senão some visto de lado)
  const pintado = new THREE.MeshLambertMaterial({ map: tex, polygonOffset: true, polygonOffsetFactor: -2.5, polygonOffsetUnits: -6 });
  const grupos = new Map<number, THREE.Mesh[]>();
  for (const m of placas) {
    m.updateMatrixWorld(true);
    const c = comodoDaCaixa(comodos, caixa.setFromObject(m));
    grupos.set(c, [...(grupos.get(c) ?? []), m]);
  }
  for (const [c, lista] of grupos) {
    const mesh = junta(lista, pintado);
    mesh.receiveShadow = true;
    if (c >= 0) comodos[c].malhas.push(mesh);
  }
  // interiores vistos pela porta: têm luz própria, igual de dia e de noite
  const aceso = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(0.55, 0.52, 0.46) });
  const abertos = fundos.filter((f) => !f.tampa).map((f) => f.m);
  if (abertos.length) junta(abertos, aceso);
  for (const c of comodos) {
    const lista = fundos.filter((f) => f.tampa === c).map((f) => f.m);
    // (a foto do interior já tem as cores finais)
    if (lista.length) c.tampa = junta(lista, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })) as Comodo['tampa'];
  }
  scene.remove(...todas);
}
