import * as THREE from 'three';

/** Um movimento gravado: `n` quadros de 13 giros e a altura do quadril; `d` é o chão que um passo completo cobre (m). */
interface Gesto {
  nome: string;
  n: number;
  d: number;
  T: number;
  q: Int16Array;
}
const POR_QUADRO = 13 * 4 + 1;
const E = 1 / 27000;
const A = new THREE.Quaternion();
const C = new THREE.Quaternion();
const { smoothstep, lerp } = THREE.MathUtils;

/**
 * Movimentos de gente de verdade (captura da Universidade Carnegie Mellon, de uso livre), já virados para
 * o nosso esqueleto: parado, andar e correr. O passo segue o chão andado, então o pé não escorrega.
 */
export class Gestos {
  private g = new Map<string, Gesto>();
  /** Quanto o passo é de corrida e quanto é de passo curto, mudando macio. */
  private corre = 0;
  private curto = 0;

  constructor(b: ArrayBuffer) {
    const n = new DataView(b).getUint32(0, true);
    const l = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) as Omit<Gesto, 'q'>[];
    let em = 4 + n;
    for (const c of l) {
      this.g.set(c.nome, { ...c, q: new Int16Array(b, em, c.n * POR_QUADRO) });
      em += c.n * POR_QUADRO * 2;
    }
  }

  /** Põe nos ossos o quadro `f` (0 a 1) misturado com o que já está neles; devolve a altura do quadril. */
  private poe(ossos: THREE.Bone[], g: Gesto, f: number, k: number): number {
    const t = (((f % 1) + 1) % 1) * g.n;
    const i = Math.floor(t) % g.n;
    const j = (i + 1) % g.n;
    const u = t - Math.floor(t);
    const [a, b] = [i * POR_QUADRO, j * POR_QUADRO];
    for (let o = 0; o < 13; o++) {
      A.fromArray(g.q, a + o * 4);
      C.fromArray(g.q, b + o * 4);
      const s = A.dot(C) < 0 ? -1 : 1;
      A.set(lerp(A.x, C.x * s, u), lerp(A.y, C.y * s, u), lerp(A.z, C.z * s, u), lerp(A.w, C.w * s, u)).normalize();
      if (k >= 1) ossos[o].quaternion.copy(A);
      else ossos[o].quaternion.slerp(A, k);
    }
    return lerp(g.q[a + 52], g.q[b + 52], u) * E;
  }

  private pega = (n: string) => this.g.get(n)!;
  private peso = (v: number) => smoothstep(v, 1.9, 4.2);

  /** Metros de um passo completo (dois pés) na velocidade `v`. */
  passada(v: number): number {
    const c = this.peso(v);
    const anda = this.pega('anda').d * lerp(0.62, 1.12, smoothstep(v, 0.3, 1.9));
    return lerp(anda, this.pega('corre').d * (1 + 0.14 * smoothstep(v, 4, 7)), c);
  }

  anda(ossos: THREE.Bone[], fase: number, dist: number, v: number): void {
    const dt = Math.min(0.1, Math.abs(dist) / Math.max(0.1, v));
    const m = 1 - Math.exp(-dt * 9);
    this.corre += (this.peso(v) - this.corre) * m;
    this.curto += (1 - smoothstep(v, 0.2, 1.25) - this.curto) * m;
    let y = this.poe(ossos, this.pega('anda'), fase, 1);
    if (this.corre > 0.004) y = lerp(y, this.poe(ossos, this.pega('corre'), fase, this.corre), this.corre);
    if (this.curto > 0.004) y = lerp(y, this.poe(ossos, this.pega('parado'), 0, this.curto * 0.6), this.curto * 0.6);
    ossos[0].position.y = y;
  }

  parado(ossos: THREE.Bone[], t: number): void {
    const g = this.pega('parado');
    this.corre = 0;
    this.curto = 1;
    ossos[0].position.y = this.poe(ossos, g, t / g.T, 1);
  }
}
