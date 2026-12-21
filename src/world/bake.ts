import * as THREE from 'three';

/** Um pedaço de malha com um material só (a malha inteira, ou um grupo de faces dela). */
interface Piece {
  obj: THREE.Mesh | THREE.Line;
  start: number;
  count: number;
  /** Cor do material original (só quando o grupo usa cor de vértice). */
  color?: THREE.Color;
  /** Rugosidade e metal do material original (idem). */
  look?: [number, number];
}

/**
 * Como trocar um material por um compartilhado: `key` agrupa, `make` cria o
 * material comum (com cor de vértice) e `color` é a cor que o pedaço leva.
 */
export type ShareRule = (m: THREE.Material) => { key: string; make: () => THREE.Material; color: THREE.Color; look: [number, number] } | null;

/**
 * Material padrão do three.js que lê a rugosidade e o metal de cada vértice
 * (atributo `look`), para peças de materiais diferentes caberem numa malha só
 * sem mudar o brilho de nenhuma.
 */
export function lookMaterial(params: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ ...params, vertexColors: true });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 look;\nvarying vec2 vLook;')
      .replace('#include <color_vertex>', '#include <color_vertex>\nvLook = look;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vLook;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vLook.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vLook.y;');
  };
  m.customProgramCacheKey = () => 'cenario-look';
  return m;
}

/**
 * Junta peças de cenário que nunca mudam em poucas malhas: uma por material
 * (e por célula do chão, se `cell` > 0). Cada malha separada custa uma chamada
 * de desenho (e outra na sombra), e uma caixa com um material por face custa
 * seis. Materiais que só diferem na cor viram um só, com cor de vértice.
 *
 * Só entra o que ainda está direto na cena, sem filhos, visível e com
 * material opaco. O resto fica como está.
 */
export function bakeStatics(scene: THREE.Scene, items: THREE.Object3D[], cell: number, share: ShareRule): { before: number; after: number } {
  interface Group {
    mat: THREE.Material;
    cast: boolean;
    recv: boolean;
    line: boolean;
    /** Cor de vértice: cada pedaço leva a cor do seu material original. */
    tint: boolean;
    list: Piece[];
  }
  const shared = new Map<string, THREE.Material>();
  const groups = new Map<string, Group>();
  const used: THREE.Object3D[] = [];
  const p = new THREE.Vector3();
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
    p.setFromMatrixPosition(o.matrixWorld);
    const c = cell > 0 ? `${Math.floor(p.x / cell)},${Math.floor(p.z / cell)}` : '';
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
        g = { mat: gm, cast: o.castShadow, recv: o.receiveShadow, line, tint: rule !== null, list: [] };
        groups.set(key, g);
      }
      g.list.push({ obj: mesh, start, count, color: rule?.color, look: rule?.look });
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
    scene.add(merged);
  }
  if (used.length) scene.remove(...used);
  return { before, after: groups.size };
}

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
  const look = tint ? new Float32Array(nv * 2) : null;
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
      if (look && pc.look) {
        look[o * 2] = pc.look[0];
        look[o * 2 + 1] = pc.look[1];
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
  if (look) out.setAttribute('look', new THREE.BufferAttribute(look, 2));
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
