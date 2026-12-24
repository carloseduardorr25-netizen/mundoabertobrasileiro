import * as THREE from 'three';
import { BOMBA, BOMBAS, noPosto, type Posto } from './dados';

type V = THREE.Vector3;
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Um bico da bomba: a ilha, qual das duas bombas dela (0 ou 1) e o lado (1 = o da rua). */
export interface Bico {
  ilha: number;
  bomba: number;
  lado: 1 | -1;
}
export const chave = (b: Bico) => `${b.ilha},${b.bomba},${b.lado}`;

const PRETO = new THREE.Color('#1c1d1f');
const CINZA = new THREE.Color('#9aa0a4');
const RAIO = 0.016;

/** Lugares de um bico, no mundo. `chao` = altura do piso da ilha. */
export function lugarDoBico(p: Posto, b: Bico, ilhaY: number): { gancho: V; giro: THREE.Quaternion; saida: V; fora: V; pe: [number, number] } {
  const s = b.bomba ? 1 : -1;
  const v0 = p.ilhas[b.ilha] + BOMBAS[b.bomba] + s * BOMBA.v;
  const em = (u: number, v: number, y: number): V => {
    const [x, z] = noPosto(p, u, v);
    return v3(x, ilhaY + y, z);
  };
  const [ox, oz] = [em(0, 1, 0).x - em(0, 0, 0).x, em(0, 1, 0).z - em(0, 0, 0).z];
  const fora = v3(ox * s, 0, oz * s);
  // de bico para baixo no descanso, com o cabo para cima e para fora
  const giro = giroDoBico(fora.clone().multiplyScalar(0.42).setY(0.9), fora);
  return { gancho: em(b.lado * 0.13, v0 + s * 0.05, 0.92), giro, saida: em(b.lado * 0.2, v0 + s * 0.02, 1.38), fora, pe: [b.lado * 0.86, v0 + s * 0.28] };
}

/** Giro do bico: +z sai do tanque para a mão, +y é o alto do cabo. */
export function giroDoBico(z: V, alto: V): THREE.Quaternion {
  const Z = z.clone().normalize();
  const X = alto.clone().cross(Z);
  if (X.lengthSq() < 1e-4) X.set(1, 0, 0).cross(Z);
  X.normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Z.clone().cross(X), Z));
}
/** Onde a mão segura e onde a mangueira entra, nas medidas do bico. */
export const CABO = v3(0, 0.0, 0.2);
export const RABO = v3(0, -0.02, 0.33);

/** Bico em pedaços: cano prateado, corpo preto com o gatilho e a argola colorida. */
function pecasDoBico(cor: string): [THREE.BufferGeometry, THREE.Color][] {
  const cilindro = (a: V, b: V, r: number, r2 = r): THREE.BufferGeometry => {
    const d = b.clone().sub(a);
    const g = new THREE.CylinderGeometry(r2, r, d.length(), 8, 1);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), d.clone().normalize()));
    const m = a.clone().add(b).multiplyScalar(0.5);
    return g.translate(m.x, m.y, m.z);
  };
  const caixa = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  return [
    [cilindro(v3(0, 0, 0.09), v3(0, 0, -0.09), 0.012, 0.011), CINZA],
    [cilindro(v3(0, 0, 0.075), v3(0, 0, 0.115), 0.03, 0.022), new THREE.Color(cor)],
    [cilindro(v3(0, 0, 0.11), v3(0, -0.015, 0.33), 0.027, 0.02), PRETO],
    [caixa(0.05, 0.05, 0.09, 0, 0.012, 0.14), new THREE.Color(cor)],
    // alça em volta do gatilho
    [cilindro(v3(0, -0.012, 0.13), v3(0, -0.085, 0.17), 0.009), PRETO],
    [cilindro(v3(0, -0.085, 0.17), v3(0, -0.085, 0.27), 0.009), PRETO],
    [cilindro(v3(0, -0.085, 0.27), v3(0, -0.02, 0.31), 0.009), PRETO],
    [caixa(0.014, 0.012, 0.1, 0, -0.045, 0.21), CINZA],
  ];
}

/** Cano mole passando pelos pontos. */
function tubo(pts: V[], pos: number[], nor: number[], lados = 5): void {
  const X = v3(0, 0, 0);
  const Y = v3(0, 0, 0);
  const T = v3(0, 0, 0);
  let antes: number[] = [];
  let antesN: number[] = [];
  X.set(1, 0, 0);
  for (let i = 0; i < pts.length; i++) {
    T.copy(pts[Math.min(pts.length - 1, i + 1)]).sub(pts[Math.max(0, i - 1)]).normalize();
    X.addScaledVector(T, -X.dot(T));
    if (X.lengthSq() < 1e-5) X.set(0, 0, 1).addScaledVector(T, -T.z);
    X.normalize();
    Y.crossVectors(T, X);
    const anel: number[] = [];
    const anelN: number[] = [];
    for (let k = 0; k <= lados; k++) {
      const a = (k / lados) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const n = [X.x * c + Y.x * s, X.y * c + Y.y * s, X.z * c + Y.z * s];
      anelN.push(...n);
      anel.push(pts[i].x + n[0] * RAIO, pts[i].y + n[1] * RAIO, pts[i].z + n[2] * RAIO);
    }
    const poe = (p: number[], n: number[], k: number) => {
      pos.push(p[k * 3], p[k * 3 + 1], p[k * 3 + 2]);
      nor.push(n[k * 3], n[k * 3 + 1], n[k * 3 + 2]);
    };
    if (i) for (let k = 0; k < lados; k++) {
      poe(antes, antesN, k);
      poe(antes, antesN, k + 1);
      poe(anel, anelN, k + 1);
      poe(antes, antesN, k);
      poe(anel, anelN, k + 1);
      poe(anel, anelN, k);
    }
    antes = anel;
    antesN = anelN;
  }
}

/** Curva da mangueira guardada: desce da bomba, quase encosta no chão e volta para o bico. */
function guardada(a: V, b: V, fora: V): V[] {
  const n = 14;
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const p = a.clone().lerp(b, t);
    p.y -= Math.sin(Math.PI * t) * 0.72;
    return p.addScaledVector(fora, Math.sin(Math.PI * t) * 0.16);
  });
}

const MAT = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });

/** Todos os bicos e mangueiras de um posto que estão no descanso, numa malha só (menos o que está em uso). */
export function guardados(p: Posto, ilhaY: number[], menos: string | null): THREE.Mesh {
  const pos: number[] = [];
  const nor: number[] = [];
  const cor: number[] = [];
  p.ilhas.forEach((_, ilha) => {
    for (const bomba of [0, 1]) for (const lado of [1, -1] as const) {
      const b: Bico = { ilha, bomba, lado };
      if (chave(b) === menos) continue;
      const l = lugarDoBico(p, b, ilhaY[ilha]);
      const m = new THREE.Matrix4().compose(l.gancho, l.giro, v3(1, 1, 1));
      for (const [g, c] of pecasDoBico(lado > 0 ? '#c8281e' : '#2f8f3a')) {
        const q = g.toNonIndexed().applyMatrix4(m);
        pos.push(...q.attributes.position.array);
        nor.push(...q.attributes.normal.array);
        for (let i = 0; i < q.attributes.position.count; i++) cor.push(c.r, c.g, c.b);
      }
      const n = pos.length;
      tubo(guardada(l.saida, RABO.clone().applyMatrix4(m), l.fora), pos, nor);
      for (let i = n; i < pos.length; i += 3) cor.push(PRETO.r, PRETO.g, PRETO.b);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, MAT);
  m.name = 'mangueiras do posto';
  m.receiveShadow = true;
  m.matrixAutoUpdate = false;
  return m;
}

/** O bico que o frentista está usando, com a mangueira atrás. */
export class MangueiraEmUso {
  readonly bico = new THREE.Group();
  private mole: THREE.Mesh;
  /** Pontos da mangueira na última conta. */
  private static readonly N = 26;

  constructor(cor: string) {
    for (const [g, c] of pecasDoBico(cor)) this.bico.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: c })));
    for (const m of this.bico.children) m.castShadow = true;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MangueiraEmUso.N * 90), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(MangueiraEmUso.N * 90), 3).setUsage(THREE.DynamicDrawUsage));
    this.mole = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: PRETO, side: THREE.DoubleSide }));
    this.mole.frustumCulled = false;
    this.mole.castShadow = true;
    this.mole.name = 'mangueira';
  }

  poe(cena: THREE.Scene): void {
    cena.add(this.bico, this.mole);
  }
  tira(): void {
    for (const m of [...this.bico.children, this.mole] as THREE.Mesh[]) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
    this.bico.removeFromParent();
    this.mole.removeFromParent();
  }

  /** Estica a mangueira da bomba até o bico, deitada no chão pelo caminho que o frentista fez. */
  estica(saida: V, fora: V, caminho: V[], chao: (x: number, z: number) => number): void {
    this.bico.updateMatrixWorld();
    const fim = RABO.clone().applyMatrix4(this.bico.matrixWorld);
    const perto = Math.hypot(fim.x - saida.x, fim.z - saida.z) < 0.75;
    const pts: V[] = [];
    const n = MangueiraEmUso.N;
    if (perto) pts.push(...guardada(saida, fim, fora));
    else {
      const rota = [saida, ...caminho, fim];
      const soma = [0];
      for (let i = 1; i < rota.length; i++) soma.push(soma[i - 1] + Math.hypot(rota[i].x - rota[i - 1].x, rota[i].z - rota[i - 1].z));
      const L = soma[soma.length - 1];
      for (let k = 0; k <= n; k++) {
        const s = (L * k) / n;
        let i = 1;
        while (i < rota.length - 1 && s > soma[i]) i++;
        const t = THREE.MathUtils.clamp((s - soma[i - 1]) / (soma[i] - soma[i - 1] || 1), 0, 1);
        const p = rota[i - 1].clone().lerp(rota[i], t);
        const g = chao(p.x, p.z) + RAIO + 0.01;
        const cai = (y: number, d: number, a: number) => (y - g) * Math.max(0, 1 - d / a) ** 2;
        p.y = g + Math.max(cai(saida.y, s, Math.min(1.1, L * 0.62)), cai(fim.y, L - s, Math.min(0.95, L * 0.62)));
        pts.push(p);
      }
      // quinas do caminho mais macias
      for (let v = 0; v < 3; v++) for (let i = 1; i < pts.length - 1; i++) pts[i].lerp(pts[i - 1].clone().add(pts[i + 1]).multiplyScalar(0.5), 0.5);
    }
    const pos: number[] = [];
    const nor: number[] = [];
    tubo(pts, pos, nor);
    const g = this.mole.geometry;
    (g.attributes.position.array as Float32Array).set(pos);
    (g.attributes.normal.array as Float32Array).set(nor);
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
    g.setDrawRange(0, pos.length / 3);
  }
}
