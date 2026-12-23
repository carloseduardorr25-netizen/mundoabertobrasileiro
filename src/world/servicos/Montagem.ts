import * as THREE from 'three';

type P3 = [number, number, number];

/**
 * Peças simples de coisas ao ar livre (barracas, bancos, traves...), todas numa malha só. As medidas
 * são locais: a malha fica em `pos`, girada `giro` em torno de y.
 */
export class Montagem {
  private p: number[] = [];
  private n: number[] = [];
  private c: number[] = [];
  private cor = new THREE.Color();
  private readonly cos: number;
  private readonly sen: number;

  constructor(
    readonly pos: THREE.Vector3,
    readonly giro = 0,
  ) {
    this.cos = Math.cos(giro);
    this.sen = Math.sin(giro);
  }

  /** Ponto do mundo deste ponto local. */
  em(x: number, y: number, z: number): THREE.Vector3 {
    return new THREE.Vector3(this.pos.x + this.cos * x + this.sen * z, this.pos.y + y, this.pos.z - this.sen * x + this.cos * z);
  }

  private geo(g: THREE.BufferGeometry, cor: string, k = 1): void {
    const q = g.index ? g.toNonIndexed() : g;
    this.cor.set(cor).multiplyScalar(k);
    this.p.push(...q.attributes.position.array);
    this.n.push(...q.attributes.normal.array);
    for (let i = 0; i < q.attributes.position.count; i++) this.c.push(this.cor.r, this.cor.g, this.cor.b);
  }

  /** Caixa: largura, altura e fundo; meio em x e z, embaixo em y. */
  caixa(w: number, h: number, d: number, x: number, y: number, z: number, cor: string, ry = 0, rx = 0): this {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(0, h / 2, 0);
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    this.geo(g, cor);
    return this;
  }

  /** Cano, poste ou cabo entre dois pontos. */
  haste(a: P3, b: P3, r: number, cor: string, lados = 6): this {
    const [A, B] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
    const d = B.clone().sub(A);
    const g = new THREE.CylinderGeometry(r, r, d.length(), lados, 1);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
    const m = A.add(B).multiplyScalar(0.5);
    g.translate(m.x, m.y, m.z);
    this.geo(g, cor);
    return this;
  }

  bola(r: number, x: number, y: number, z: number, cor: string, sy = 1, detalhe = 0): this {
    const g = new THREE.IcosahedronGeometry(r, detalhe);
    // (a luz de uma bola redonda, mesmo com poucos lados)
    const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) g.attributes.normal.setXYZ(i, a.getX(i) / r, a.getY(i) / r, a.getZ(i) / r);
    g.scale(1, sy, 1);
    g.translate(x, y, z);
    this.geo(g, cor);
    return this;
  }

  /** Pano ou chapa de quatro cantos, vista dos dois lados. */
  pano(a: P3, b: P3, c: P3, d: P3, cor: string, avesso = 0.72): this {
    const n = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(d[0] - a[0], d[1] - a[1], d[2] - a[2])).normalize();
    for (const [l, s, k] of [[[a, b, c, a, c, d], 1, 1], [[a, c, b, a, d, c], -1, avesso]] as [P3[], number, number][]) {
      this.cor.set(cor).multiplyScalar(k);
      for (const q of l) {
        this.p.push(...q);
        this.n.push(n.x * s, n.y * s, n.z * s);
        this.c.push(this.cor.r, this.cor.g, this.cor.b);
      }
    }
    return this;
  }

  malha(nome: string, sombra = true): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
    m.name = nome;
    m.position.copy(this.pos);
    m.rotation.y = this.giro;
    m.castShadow = sombra;
    m.receiveShadow = true;
    return m;
  }
}
