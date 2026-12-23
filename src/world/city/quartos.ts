import * as THREE from 'three';

/**
 * Cada malha de um bloco (250 m) é desenhada de uma vez só, mas de dentro dele quase metade fica
 * atrás da câmera. Aqui os triângulos entram na lista por quarto do bloco, em volta do centro, com os
 * dois primeiros quartos repetidos no fim: assim qualquer grupo de quartos vizinhos é um pedaço
 * contínuo da lista, e a cada quadro só vai para o desenho o que a câmera vê, sem desenho a mais.
 */
interface Quartos {
  /** Para cada conjunto (de longe, de perto): o começo de cada um dos 6 trechos e o fim. */
  trechos: number[][];
  caixas: THREE.Box3[];
}

const proj = new THREE.Matrix4();
const vista = new THREE.Frustum();
const olho = new THREE.Vector3();
/** As folhas balançam no vento: um pouco de folga na caixa de cada quarto. */
const FOLGA = 1;

/** `conjuntos` = os trechos [começo, fim] da lista que a malha usa de longe e de perto. */
export function porQuartos(mesh: THREE.Mesh, cx: number, cz: number, conjuntos: [number, number][]): void {
  const g = mesh.geometry as THREE.BufferGeometry;
  const idx = g.index!.array;
  const pos = g.attributes.position.array;
  const caixas = [0, 1, 2, 3].map(() => new THREE.Box3());
  const cantos = conjuntos.map(() => [0, 0, 0, 0]);
  const de = new Uint8Array(idx.length / 3);
  const p = new THREE.Vector3();
  let total = 0;
  for (let t = 0; t < de.length; t++) {
    let x = 0;
    let z = 0;
    for (let j = 0; j < 3; j++) {
      const k = idx[t * 3 + j] * 3;
      x += pos[k];
      z += pos[k + 2];
    }
    const leste = x > cx * 3;
    const q = z > cz * 3 ? (leste ? 2 : 3) : leste ? 1 : 0;
    de[t] = q;
    for (let j = 0; j < 3; j++) caixas[q].expandByPoint(p.fromArray(pos, idx[t * 3 + j] * 3));
  }
  conjuntos.forEach(([a, b], c) => {
    for (let t = a / 3; t < b / 3; t++) cantos[c][de[t]]++;
    const n = cantos[c];
    total += (b - a) + (n[0] + n[1]) * 3;
  });
  const novo = idx instanceof Uint32Array ? new Uint32Array(total) : new Uint16Array(total);
  const trechos: number[][] = [];
  let i = 0;
  conjuntos.forEach(([a, b]) => {
    const tr: number[] = [];
    for (const q of [0, 1, 2, 3, 0, 1]) {
      tr.push(i);
      for (let t = a / 3; t < b / 3; t++) {
        if (de[t] !== q) continue;
        novo[i++] = idx[t * 3];
        novo[i++] = idx[t * 3 + 1];
        novo[i++] = idx[t * 3 + 2];
      }
    }
    tr.push(i);
    trechos.push(tr);
  });
  g.setIndex(new THREE.BufferAttribute(novo, 1));
  for (const c of caixas) c.expandByScalar(FOLGA);
  const dados: Quartos = { trechos, caixas };
  g.userData.trechos = trechos;
  g.userData.conjuntos = conjuntos.length;
  g.userData.conjunto = conjuntos.length - 1;
  g.setDrawRange(trechos[conjuntos.length - 1][0], conjuntos[conjuntos.length - 1][1] - conjuntos[conjuntos.length - 1][0]);
  mesh.onBeforeRender = (_r, _s, camera) => escolhe(g, dados, mesh.matrixWorld.elements[13], camera);
}

/** Qual conjunto a malha usa: o de longe (o primeiro) ou o de perto (o último). */
export function deLonge(mesh: THREE.Mesh, longe: boolean): void {
  const u = mesh.geometry.userData;
  u.conjunto = longe ? 0 : u.conjuntos - 1;
}

function escolhe(g: THREE.BufferGeometry, d: Quartos, dy: number, camera: THREE.Camera): void {
  proj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  vista.setFromProjectionMatrix(proj);
  olho.setFromMatrixPosition(camera.matrixWorld);
  // depois do fim da vista a neblina já cobriu tudo, para qualquer lado
  const fim = (camera as THREE.PerspectiveCamera).far;
  const ve = d.caixas.map((c) => {
    if (c.isEmpty()) return false;
    c.min.y += dy;
    const r = vista.intersectsBox(c) && c.distanceToPoint(olho) < fim;
    c.min.y -= dy;
    return r;
  });
  const t = d.trechos[g.userData.conjunto as number];
  // o menor trecho em volta do centro com todos os quartos que aparecem
  let ini = 0;
  let n = 4;
  for (let s = 0; s < 4; s++) {
    let m = 0;
    for (let k = 0; k < 4; k++) if (ve[(s + k) % 4]) m = k + 1;
    if (m < n) [ini, n] = [s, m];
  }
  g.setDrawRange(t[ini], t[ini + n] - t[ini]);
}
