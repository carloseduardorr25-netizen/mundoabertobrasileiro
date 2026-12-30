import * as THREE from 'three';
import type { CharacterModel } from '../player/CharacterModel';
import type { Comida } from './comidas';

/**
 * A mão direita fechada em volta de uma coisa. O corpo tem a mão aberta e sem dedos soltos, boa de longe;
 * nas cenas de perto ela dá lugar a esta, com cinco dedos que contornam a peça de verdade (copo, cabo do
 * garfo, coxinha), a palma encostada e o punho que dobra.
 *
 * Medidas da mão: y é o eixo do que se segura (o indicador em cima), a palma fica em -x, os dedos saem
 * para +z e dão a volta por +x; o polegar vai por trás.
 */
const V = THREE.Vector3;
type Seccao = (ang: number) => number;

/** Do cotovelo ao punho, no osso do antebraço. */
const ABRE_O_BRACO = 0.55;
const [ANEIS, LADOS] = [8, 14];
const PUNHO = new V(0, -0.265, 0.012);
/** Para que lado fica o cotovelo quando a mão está na boca (medidas do corpo). */
const COTOVELO = new V(-0.62, -0.62, -0.18).normalize();
/** Em que ângulo da volta os dedos saem da palma. */
const ABRE = 0.55;
/** Dedos: altura no eixo, comprimento e grossura. */
const DEDOS: [y: number, compr: number, r: number][] = [[0.0295, 0.079, 0.0092], [0.0098, 0.087, 0.0095], [-0.0098, 0.081, 0.0091], [-0.028, 0.066, 0.008]];

/** Tubo por uma linha de pontos, com ponta arredondada. `raio` por ponto: [grossura, largura para `lado`]. */
function tubo(linha: THREE.Vector3[], raio: [number, number][], lado: THREE.Vector3, n: number, pos: number[], idx: number[]): void {
  const base = pos.length / 3;
  linha.forEach((p, i) => {
    const t = linha[Math.min(i + 1, linha.length - 1)].clone().sub(linha[Math.max(i - 1, 0)]).normalize();
    const u = new V().crossVectors(t, lado).normalize();
    const w = new V().crossVectors(u, t);
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2;
      const q = p.clone().addScaledVector(u, Math.cos(a) * raio[i][0]).addScaledVector(w, Math.sin(a) * raio[i][1]);
      pos.push(q.x, q.y, q.z);
    }
  });
  for (let i = 0; i + 1 < linha.length; i++) for (let j = 0; j < n; j++) {
    const [a, b] = [base + i * n + j, base + i * n + ((j + 1) % n)];
    idx.push(a, b, a + n, b, b + n, a + n);
  }
  for (const [i, s] of [[0, 1], [linha.length - 1, 0]]) {
    const c = pos.length / 3;
    pos.push(linha[i].x, linha[i].y, linha[i].z);
    for (let j = 0; j < n; j++) {
      const [a, b] = [base + i * n + j, base + i * n + ((j + 1) % n)];
      idx.push(...(s ? [c, b, a] : [c, a, b]));
    }
  }
}

function malhaDaMao(sec: Seccao, pele: string): { g: THREE.Group; punho: THREE.Vector3 } {
  const g = new THREE.Group();
  const [pos, idx]: [number[], number[]] = [[], []];
  const Y = new V(0, 1, 0);
  const palma = sec(0);
  const em = (ang: number, r: number, y: number) => new V(-Math.cos(ang) * r, y, Math.sin(ang) * r);
  // do punho aos nós dos dedos: a palma encosta na peça e acaba onde os dedos começam a volta; o punho
  // cai para o lado do mindinho, como quem segura um copo
  const no = em(ABRE, sec(ABRE) + 0.0104, 0);
  const dz = no.z - 0.016;
  const punho = new V(-palma - 0.022, -0.036, dz - 0.078);
  tubo(
    [punho.clone().add(new V(-0.002, -0.004, -0.008)), punho, new V(-palma - 0.0195, -0.024, dz - 0.058), new V(-palma - 0.0165, -0.008, dz - 0.03), new V(-palma - 0.0135, 0, dz - 0.004), no.clone().add(new V(-0.0005, 0, 0)), em(ABRE + 0.36, sec(ABRE + 0.36) + 0.0085, 0)],
    [[0.02, 0.0225], [0.0205, 0.0255], [0.0182, 0.032], [0.0162, 0.0385], [0.0125, 0.0395], [0.0098, 0.0375], [0.007, 0.034]], Y, 14, pos, idx,
  );
  const unhas: THREE.Matrix4[] = [];
  const unha = (l: THREE.Vector3[], r: number, fora: THREE.Vector3) => {
    const t = l[l.length - 1].clone().sub(l[l.length - 3]).normalize();
    const n = fora.clone().addScaledVector(t, -fora.dot(t)).normalize();
    unhas.push(new THREE.Matrix4().makeBasis(new V().crossVectors(n, t), n, t).setPosition(l[l.length - 2].clone().addScaledVector(n, r * 0.8)));
  };
  // cada dedo sai do nó e anda encostado na peça até acabar o comprimento
  const anda = (de: number, compr: number, r: number, y0: number, y1: number, passo: number): THREE.Vector3[] => {
    const l: THREE.Vector3[] = [];
    let ang = de;
    let feito = 0;
    let antes = em(ang, sec(ang) + r, y0);
    l.push(antes);
    while (feito < compr) {
      ang += passo;
      const p = em(ang, sec(ang) + r, y0 + ((y1 - y0) * feito) / compr);
      feito += p.distanceTo(antes);
      antes = p;
      l.push(p);
    }
    return Array.from({ length: 10 }, (_, i) => l[Math.round((i / 9) * (l.length - 1))]);
  };
  const jeito = (r: number, i: number): [number, number] => {
    // nós dos dedos um pouco mais grossos, ponta redonda
    const k = i === 9 ? 0.45 : i === 8 ? 0.86 : i === 3 || i === 6 ? 1.04 : 0.97 - i * 0.008;
    return [r * k, r * k * 1.02];
  };
  for (const [y, compr, r] of DEDOS) {
    const l = anda(ABRE - 0.1, compr, r * 0.94, y, y * 0.94, 0.02);
    l.unshift(l[0].clone().add(new V(-0.001, 0, -0.014)));
    tubo(l, l.map((_, i) => jeito(r, Math.max(0, i - 1))), Y, 8, pos, idx);
    unha(l, r, l[l.length - 2].clone().setY(0));
  }
  // polegar: nasce perto do punho e fecha pelo outro lado
  const p = anda(-0.75, 0.05, 0.0098, 0.03, 0.036, -0.02);
  p.unshift(new V(-palma - 0.012, 0.0, dz - 0.05));
  tubo(p, p.map((_, i) => (i === 0 ? [0.0125, 0.014] : jeito(0.0108, i - 1))), Y, 8, pos, idx);
  unha(p, 0.0108, p[p.length - 2].clone().setY(0));

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const cor = new THREE.Color(pele);
  const mao = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: cor }));
  mao.castShadow = true;
  const u = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6).scale(0.0052, 0.0016, 0.0066), new THREE.MeshLambertMaterial({ color: cor.clone().lerp(new THREE.Color('#e6b090'), 0.4) }), unhas.length);
  unhas.forEach((m, i) => u.setMatrixAt(i, m));
  u.frustumCulled = false;
  g.add(mao, u);
  return { g, punho };
}

/** A grossura da peça onde a mão pega: mede os pontos dela em volta do eixo. */
function mede(o: THREE.Object3D, eixo: 'x' | 'y', c0: number | null): { centro: THREE.Vector3; meia: [number, number] } {
  o.updateWorldMatrix(true, true);
  const volta = o.matrixWorld.clone().invert();
  const pts: THREE.Vector3[] = [];
  o.traverse((m) => {
    const g = (m as THREE.Mesh).isMesh && m.visible ? (m as THREE.Mesh).geometry.attributes.position : null;
    for (let i = 0; g && i < g.count; i++) pts.push(new V().fromBufferAttribute(g, i).applyMatrix4(m.matrixWorld).applyMatrix4(volta));
  });
  const tudo = new THREE.Box3().setFromPoints(pts);
  const [a, b] = [tudo.min[eixo], tudo.max[eixo]];
  // na comida, a mão fica do meio para trás, com a ponta de fora; no copo, no meio
  const c = c0 ?? (eixo === 'x' ? Math.min(a + (b - a) * 0.5 - 0.04, a + 0.036) : a + Math.min(0.085, (b - a) * 0.46));
  const perto = pts.filter((p) => Math.abs(p[eixo] - c) < 0.036);
  const caixa = perto.length > 7 ? new THREE.Box3().setFromPoints(perto) : tudo;
  const centro = caixa.getCenter(new V());
  centro[eixo] = c;
  const t = caixa.getSize(new V()).multiplyScalar(0.5);
  return { centro, meia: eixo === 'x' ? [t.y, t.z] : [t.z, t.x] };
}

export class Mao {
  private g: THREE.Group;
  private punho: THREE.Vector3;
  /** Da peça para a mão. */
  private centro: THREE.Vector3;
  private giro: THREE.Quaternion;
  private cheia: THREE.BufferGeometry;
  private curta: THREE.BufferGeometry;
  private pulso: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;

  /** `naBoca`: o giro da peça quando chega à boca (é ali que o punho fica natural). `onde`: em que ponto do cabo pega. */
  constructor(private look: CharacterModel, private c: Pick<Comida, 'sobe' | 'modo'>, naBoca: THREE.Quaternion, onde = -0.088) {
    const eixo = c.modo === 'mao' || c.modo === 'talher' ? 'x' : 'y';
    const { centro, meia } = mede(c.sobe, eixo, c.modo === 'talher' ? onde : null);
    this.centro = centro;
    const Y = eixo === 'x' ? new V(1, 0, 0) : new V(0, 1, 0);
    // o punho fica para o lado do cotovelo
    const Z = COTOVELO.clone().applyQuaternion(naBoca.clone().invert()).negate();
    Z.addScaledVector(Y, -Z.dot(Y)).normalize();
    const X = new V().crossVectors(Y, Z);
    this.giro = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
    // a secção da peça (oval), vista da mão
    const [e1, e2] = eixo === 'x' ? [new V(0, 1, 0), new V(0, 0, 1)] : [new V(0, 0, 1), new V(1, 0, 0)];
    const [a, b] = meia.map((q) => THREE.MathUtils.clamp(q, 0.0105, 0.076));
    const { g, punho } = malhaDaMao((ang) => {
      const d = X.clone().multiplyScalar(-Math.cos(ang)).addScaledVector(Z, Math.sin(ang));
      return 1 / Math.hypot(d.dot(e1) / a, d.dot(e2) / b);
    }, look.jeito.skin);
    this.g = g;
    this.punho = punho;
    // a pele do punho: um pedaço de tubo que dobra entre o antebraço e a palma
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(ANEIS * LADOS * 3), 3));
    const idx: number[] = [];
    for (let i = 0; i + 1 < ANEIS; i++) for (let j = 0; j < LADOS; j++) {
      const [a, b] = [i * LADOS + j, i * LADOS + ((j + 1) % LADOS)];
      idx.push(a, a + LADOS, b, b, a + LADOS, b + LADOS);
    }
    this.pulso = new THREE.Mesh(geo.setIndex(idx), (g.children[0] as THREE.Mesh).material as THREE.Material);
    this.pulso.frustumCulled = false;
    look.group.add(g, this.pulso);
    // a mão aberta do corpo recolhe para dentro do punho
    this.cheia = look.mesh.geometry;
    this.curta = this.cheia.clone();
    this.curta.name = 'corpo sem mão';
    const [p, o, w] = [this.curta.attributes.position, this.curta.attributes.skinIndex, this.curta.attributes.skinWeight];
    // (no corpo com dedos, tudo o que está preso no antebraço e depois dele)
    const { bones } = look.mesh.skeleton;
    const daMao = new Set<number>();
    look.elbowL.traverse((b) => daMao.add(bones.indexOf(b as THREE.Bone)));
    let [soma, n] = [0, 0];
    const some: number[] = [];
    for (let i = 0; i < p.count; i++) {
      const dele = [0, 1, 2, 3].reduce((q, k) => q + (daMao.has(o.getComponent(i, k)) ? w.getComponent(i, k) : 0), 0) > 0.9;
      if (dele && p.getY(i) < 0.86) some.push(i), (soma += p.getX(i)), n++;
    }
    for (const i of some) p.setXYZ(i, soma / n, 0.866, 0.012);
    look.mesh.geometry = this.curta;
  }

  /** Leva o braço e a mão até a peça; `k` de 0 (braço como estava) a 1. */
  tick(k: number): void {
    const { look, c, g } = this;
    const { armL, elbowL } = look;
    const q = c.sobe.quaternion.clone().multiply(this.giro);
    const centro = this.centro.clone().applyQuaternion(c.sobe.quaternion).add(c.sobe.position);
    const punho = this.punho.clone().applyQuaternion(q).add(centro);
    const antes: [THREE.Quaternion, number] = [armL.quaternion.clone(), elbowL.rotation.x];
    const onde = () => {
      look.group.updateWorldMatrix(true, true);
      return look.group.worldToLocal(elbowL.localToWorld(PUNHO.clone()));
    };
    const alvo = punho.clone();
    for (let i = 0; i < 4; i++) {
      look.pega(null, alvo.toArray());
      alvo.add(punho).sub(onde());
    }
    // o cotovelo abre para o lado (o braço gira em volta da linha do ombro ao punho), e o punho dobra menos
    armL.updateMatrix();
    const linha = elbowL.localToWorld(PUNHO.clone());
    armL.parent!.worldToLocal(linha).sub(armL.position).normalize();
    armL.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(linha, ABRE_O_BRACO));
    if (k < 1) {
      armL.quaternion.slerpQuaternions(antes[0], armL.quaternion.clone(), k);
      elbowL.rotation.x = antes[1] + (elbowL.rotation.x - antes[1]) * k;
    }
    // a mão sai do punho de verdade: no caminho ela vai do rumo do braço para o rumo da peça
    const real = onde();
    const solta = look.group.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(elbowL.getWorldQuaternion(new THREE.Quaternion())).multiply(REPOUSO);
    g.quaternion.copy(solta).slerp(q, k);
    g.position.copy(real).sub(this.punho.clone().applyQuaternion(g.quaternion));
    // no lugar, a peça manda (a mão nunca larga dela)
    if (k > 0.98) g.position.copy(centro), g.quaternion.copy(q);
    this.dobra(solta);
  }

  /** A pele entre o fim do antebraço e o começo da palma. */
  private dobra(braco: THREE.Quaternion): void {
    const { look, g } = this;
    const de = look.group.worldToLocal(look.elbowL.localToWorld(new V(0, -0.222, 0.0105)));
    const ate = this.punho.clone().add(new V(0.003, 0.014, 0.024)).applyQuaternion(g.quaternion).add(g.position);
    const [t0, t1] = [new V(0, 0, 1).applyQuaternion(braco), new V(-0.05, 0.4, 0.9).normalize().applyQuaternion(g.quaternion)];
    const l = de.distanceTo(ate) * 0.42;
    const curva = new THREE.CubicBezierCurve3(de, de.clone().addScaledVector(t0, l), ate.clone().addScaledVector(t1, -l), ate);
    const pos = this.pulso.geometry.attributes.position as THREE.BufferAttribute;
    const Z = new V(0, 0, 1);
    for (let i = 0; i < ANEIS; i++) {
      const f = i / (ANEIS - 1);
      const giro = braco.clone().slerp(g.quaternion, f);
      // (o anel fica de pé na curva)
      giro.premultiply(new THREE.Quaternion().setFromUnitVectors(Z.clone().applyQuaternion(giro), curva.getTangent(f)));
      const c = curva.getPoint(f);
      const [rx, ry] = [THREE.MathUtils.lerp(0.0232, 0.0185, f), THREE.MathUtils.lerp(0.0292, 0.0325, f) - 0.003 * Math.sin(f * Math.PI)];
      for (let j = 0; j < LADOS; j++) {
        const a = (j / LADOS) * Math.PI * 2;
        const p = new V(Math.cos(a) * rx, Math.sin(a) * ry, 0).applyQuaternion(giro).add(c);
        pos.setXYZ(i * LADOS + j, p.x, p.y, p.z);
      }
    }
    pos.needsUpdate = true;
    this.pulso.geometry.computeVertexNormals();
  }

  /** Volta a mão do corpo. */
  larga(): void {
    this.pulso.removeFromParent();
    this.pulso.geometry.dispose();
    this.g.removeFromParent();
    this.g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.geometry.dispose(), (m.material as THREE.Material).dispose();
    });
    if (this.look.mesh.geometry === this.curta) this.look.mesh.geometry = this.cheia;
    this.curta.dispose();
  }
}
/** Mão fechada no fim do braço solto: os dedos para baixo, a palma para dentro. */
const REPOUSO = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V(1, 0, 0), new V(0, 0, 1), new V(0, -1, 0)));
