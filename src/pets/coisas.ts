import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { comLuz } from '../world/city/luz';
import { BonecoDeQuatro, type GestoDeQuatro } from '../world/bichos/quatro';
import { DE_QUATRO } from '../world/bichos/medidas';

/** As coisas dos bichos, feitas em código: coleira, guia, potes, caminha, bolinha, ratinho e a bacia do banho. */

let tinta: THREE.MeshLambertMaterial | null = null;
/** Material de todas: a cor vem nos pontos, e a luz dos postes e dos cômodos vale nelas. */
const material = () => {
  if (tinta) return tinta;
  tinta = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  tinta.onBeforeCompile = (sh) => comLuz(sh, 'objeto');
  tinta.customProgramCacheKey = () => 'coisas dos bichos';
  return tinta;
};
const pinta = (g: THREE.BufferGeometry, cor: string): THREE.BufferGeometry => {
  const q = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(cor);
  q.setAttribute('color', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3));
  return q;
};
const junta = (...g: THREE.BufferGeometry[]): THREE.Mesh => {
  const m = new THREE.Mesh(mergeGeometries(g), material());
  m.castShadow = false;
  return m;
};
const torno = (p: [number, number][], lados = 20) => new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), lados);

export type Especie4 = 'cachorro' | 'filhote' | 'gato' | 'gatinho';
const bonecos = new Map<Especie4, BonecoDeQuatro>();
const PESCOCO = 2;

/** Aro de couro com fivela e a medalha pendurada, no tamanho do pescoço da espécie. */
export function coleira(e: Especie4, cor: string): THREE.Mesh {
  const { pescoco } = DE_QUATRO[e].medidas;
  const [a, b] = [pescoco[1], pescoco[2]];
  const [z, y] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const [rx, ry] = [((a[2] + b[2]) / 2) * 1.14, ((a[3] + b[3]) / 2) * 1.14];
  const grossa = rx * 0.17;
  const aro = new THREE.TorusGeometry(1, 0.17, 7, 22);
  aro.scale(rx, ry, rx * 1.5);
  const medalha = new THREE.CylinderGeometry(rx * 0.3, rx * 0.3, rx * 0.08, 12).rotateX(Math.PI / 2).translate(0, -ry * 1.36, grossa);
  const m = junta(pinta(aro, cor), pinta(medalha, '#e8c24a'));
  // o aro fica atravessado no pescoço
  m.geometry.rotateX(-Math.atan2(b[1] - a[1], b[0] - a[0]));
  m.geometry.translate(0, y, z);
  const raiz = boneco(e).raiz[PESCOCO];
  m.geometry.translate(-raiz[0], -raiz[1], -raiz[2]);
  m.matrixAutoUpdate = false;
  return m;
}
function boneco(e: Especie4): BonecoDeQuatro {
  let b = bonecos.get(e);
  if (!b) bonecos.set(e, (b = new BonecoDeQuatro(DE_QUATRO[e].medidas)));
  return b;
}
/** Onde o pescoço está neste ponto do movimento (do corpo do bicho). */
export function noPescoco(e: Especie4, gesto: GestoDeQuatro, fase: number, em: THREE.Matrix4): THREE.Matrix4 {
  const b = boneco(e);
  b.gesto(gesto, fase - Math.floor(fase));
  b.ossos[0].updateMatrixWorld(true);
  return em.copy(b.ossos[PESCOCO].matrixWorld);
}

/** Dois potes de alumínio num tapetinho; o monte de ração desce conforme comem. */
export function potes(): { o: THREE.Group; cheio: (k: number) => void } {
  const o = new THREE.Group();
  const pote = (x: number, cor: string) => [
    pinta(torno([[0.075, 0], [0.105, 0.004], [0.088, 0.055], [0.095, 0.058], [0.09, 0.062], [0.078, 0.05], [0.074, 0.018], [0, 0.016]]).translate(x, 0.006, 0), '#c9ced2'),
    pinta(torno([[0.1065, 0.003], [0.095, 0.034]]).translate(x, 0.006, 0), cor),
  ];
  const base = junta(
    pinta(new THREE.BoxGeometry(0.5, 0.006, 0.28).translate(0, 0.003, 0), '#7a4a2c'),
    pinta(new THREE.BoxGeometry(0.46, 0.0065, 0.24).translate(0, 0.0035, 0), '#d9a94a'),
    ...pote(-0.12, '#c8372d'), ...pote(0.12, '#2c63b8'),
    pinta(new THREE.CircleGeometry(0.079, 18).rotateX(-Math.PI / 2).translate(0.12, 0.052, 0), '#8fc0d8'),
  );
  const graos: THREE.BufferGeometry[] = [pinta(torno([[0.079, 0], [0.05, 0.014], [0, 0.02]], 14), '#8a5228')];
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4;
    const r = 0.013 * Math.sqrt(i);
    graos.push(pinta(new THREE.OctahedronGeometry(0.0075).scale(1, 0.7, 1).translate(Math.cos(a) * r, 0.022 - r * 0.2, Math.sin(a) * r), i % 3 ? '#9a6032' : '#6f3f1c'));
  }
  const racao = junta(...graos);
  racao.position.set(-0.12, 0.05, 0);
  o.add(base, racao);
  return { o, cheio: (k) => ((racao.visible = k > 0), (racao.position.y = 0.022 + 0.03 * Math.min(1, k))) };
}

/** Caminha redonda de retalho; `velha`: um pano dobrado no chão, de quem ainda não ganhou a sua. */
export function caminha(cor: string, velha = false): THREE.Mesh {
  if (velha) return junta(pinta(new THREE.BoxGeometry(0.72, 0.022, 0.5).translate(0, 0.011, 0), '#8d8577'), pinta(new THREE.BoxGeometry(0.6, 0.02, 0.42).rotateY(0.12).translate(0.02, 0.03, 0.01), '#a39a88'), ...[-0.2, 0, 0.2].map((x) => pinta(new THREE.BoxGeometry(0.03, 0.0205, 0.43).rotateY(0.12).translate(x + 0.02, 0.031, 0.01), '#6f7f8c')));
  const beira = new THREE.TorusGeometry(0.335, 0.075, 9, 26).rotateX(Math.PI / 2).scale(1, 1.05, 0.82).translate(0, 0.078, 0);
  // (a frente é mais baixa, para entrar)
  const p = beira.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0.12) p.setY(i, p.getY(i) * (1 - 0.45 * THREE.MathUtils.smoothstep(p.getZ(i), 0.12, 0.3) * (1 - THREE.MathUtils.smoothstep(Math.abs(p.getX(i)), 0.14, 0.26))));
  beira.computeVertexNormals();
  const retalhos = ['#f3e4c2', '#d98f6a', '#7fa8b8', '#e8c878'];
  return junta(
    pinta(beira, cor),
    pinta(new THREE.CylinderGeometry(0.33, 0.33, 0.05, 24).scale(1, 1, 0.82).translate(0, 0.03, 0), '#efe2c8'),
    ...[-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => pinta(new THREE.BoxGeometry(0.12, 0.004, 0.1).translate(i * 0.125, 0.057, j * 0.105), retalhos[(i + j * 2 + 6) % 4]))),
  );
}

export function bolinha(): THREE.Mesh {
  const g = new THREE.SphereGeometry(0.036, 14, 10);
  return junta(pinta(g, '#e8452c'), pinta(new THREE.TorusGeometry(0.0352, 0.004, 5, 22), '#f8f0d8'));
}
export function ratinho(): THREE.Mesh {
  return junta(
    pinta(new THREE.SphereGeometry(0.03, 12, 8).scale(0.8, 0.7, 1.5), '#8f9aa4'),
    ...[-1, 1].map((s) => pinta(new THREE.SphereGeometry(0.012, 8, 6).scale(1, 1, 0.4).translate(s * 0.016, 0.02, 0.026), '#e8a0b0')),
    pinta(new THREE.CylinderGeometry(0.003, 0.002, 0.08, 5).rotateX(Math.PI / 2).translate(0, 0, -0.08), '#e8a0b0'),
  );
}

/** A bacia de alumínio cheia, com espuma que mexe e bolhas que sobem. */
export function bacia(): { o: THREE.Group; mexe: (t: number, dt: number, lombo?: number, comp?: number) => void } {
  const o = new THREE.Group();
  o.add(junta(
    pinta(torno([[0.3, 0], [0.42, 0.17], [0.44, 0.175], [0.43, 0.185], [0.29, 0.012], [0, 0.012]], 28), '#b9c0c6'),
    pinta(new THREE.CircleGeometry(0.4, 28).rotateX(-Math.PI / 2).translate(0, 0.13, 0), '#a8cfdc'),
  ));
  const bolha = new THREE.IcosahedronGeometry(1, 1);
  const espuma = new THREE.InstancedMesh(bolha, new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#5a6468' }), 60);
  espuma.frustumCulled = false;
  o.add(espuma);
  const M = new THREE.Matrix4();
  return {
    o,
    mexe: (t, _dt, lombo = 0.34, comp = 0.3) => {
      const cobre = THREE.MathUtils.smoothstep(t, 0.6, 2.4) * (1 - THREE.MathUtils.smoothstep(t, 4.6, 5.4));
      for (let i = 0; i < 60; i++) {
        const a = i * 2.399;
        let [x, y, z, r] = [0, 0, 0, 0];
        if (i < 34) {
          // na água
          const d = 0.12 + 0.27 * Math.sqrt((i % 17) / 17);
          [x, y, z, r] = [Math.cos(a) * d, 0.14 + 0.012 * Math.sin(t * 5 + i), Math.sin(a) * d, 0.024 + 0.016 * ((i * 7) % 5) / 5];
        } else if (i < 50) {
          // no lombo
          const k = (i - 34) / 16;
          [x, y, z, r] = [Math.cos(a) * 0.07, lombo - 0.02 + 0.03 * Math.sin(a * 3) + 0.01 * Math.sin(t * 9 + i), (k - 0.5) * comp, (0.03 + 0.014 * (i % 3)) * cobre];
        } else {
          // soltas no ar
          const v = (t * 0.45 + i * 0.137) % 1;
          [x, y, z, r] = [Math.cos(a) * (0.2 + v * 0.18), 0.2 + v * 0.75, Math.sin(a) * (0.2 + v * 0.12), 0.014 * (1 - v) + 0.004];
        }
        espuma.setMatrixAt(i, M.makeScale(r, r, r).setPosition(x, y, z));
      }
      espuma.instanceMatrix.needsUpdate = true;
    },
  };
}

/** A guia: um cordão que cai com o peso entre a mão e a coleira. */
export class Guia {
  readonly o: THREE.Mesh;
  private readonly N = 9;
  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((this.N + 1) * 9), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((this.N + 1) * 9), 3));
    const c = new THREE.Color('#b0302a');
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array((this.N + 1) * 9).map((_, i) => [c.r, c.g, c.b][i % 3]), 3));
    const ix: number[] = [];
    for (let i = 0; i < this.N; i++) for (let k = 0; k < 3; k++) {
      const [a, b] = [i * 3 + k, i * 3 + ((k + 1) % 3)];
      ix.push(a, b, a + 3, b, b + 3, a + 3);
    }
    g.setIndex(ix);
    this.o = new THREE.Mesh(g, material());
    this.o.frustumCulled = false;
    this.o.visible = false;
  }
  estica(a: THREE.Vector3, b: THREE.Vector3): void {
    const p = this.o.geometry.attributes.position as THREE.BufferAttribute;
    const n = this.o.geometry.attributes.normal as THREE.BufferAttribute;
    const d = a.distanceTo(b);
    const cai = 0.06 + 0.32 * Math.max(0, 1 - d / 2.4);
    for (let i = 0; i <= this.N; i++) {
      const t = i / this.N;
      const y = a.y + (b.y - a.y) * t - cai * 4 * t * (1 - t);
      for (let k = 0; k < 3; k++) {
        const g = (k * Math.PI * 2) / 3;
        const [nx, ny] = [Math.cos(g), Math.sin(g)];
        p.setXYZ(i * 3 + k, a.x + (b.x - a.x) * t + nx * 0.007, y + ny * 0.007, a.z + (b.z - a.z) * t + nx * 0.004);
        n.setXYZ(i * 3 + k, nx * 0.8, ny, nx * 0.4);
      }
    }
    p.needsUpdate = n.needsUpdate = true;
  }
}
