import * as THREE from 'three';
import { REFLEXO } from './oficina/pintura';

/**
 * O rastro branco atrás do barco (uma fita que alarga e some) e os respingos; os mesmos respingos
 * servem para a poeira e a água que a hélice do helicóptero levanta. É um só para o jogo todo:
 * quem está dirigindo é o dono.
 */
const N = 44;
/** Metros entre um pedaço e outro da fita. */
const PASSO = 0.75;

interface Pedaco {
  x: number;
  z: number;
  /** Para o lado do barco. */
  lx: number;
  lz: number;
  larga: number;
  forca: number;
  t: number;
  /** Metros desde o começo (a figura anda com a água, não com o barco). */
  m: number;
}

/** Manchas de espuma; `beiras` = mais cheias dos dois lados. */
function riscos(beiras: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const g = c.getContext('2d')!;
  let s = 5;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.fillStyle = 'rgba(255,255,255,0.16)';
  g.fillRect(4, 0, 56, 128);
  for (let k = 0; k < 420; k++) {
    // mais cheia nas beiradas, onde as duas ondas quebram
    const beira = beiras && r() < 0.6;
    const x = beira ? (r() < 0.5 ? 6 + r() * 12 : 58 - r() * 12) : 8 + r() * 48;
    const y = r() * 128;
    const q = 0.8 + r() * 3.2;
    g.fillStyle = `rgba(255,255,255,${(beira ? 0.35 : 0.2) + r() * 0.4})`;
    for (const dy of [-128, 0, 128]) {
      g.beginPath();
      g.ellipse(x, y + dy, q * 0.7, q * 1.5, r() * 0.6, 0, 7);
      g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Contorno de um casco visto de cima, bico para o alto da folha, no meio de uma folha de l × a. */
function contorno(g: CanvasRenderingContext2D, l: number, a: number, meiaL: number, meioC: number): void {
  const [x, y] = [l / 2, a / 2];
  g.beginPath();
  g.moveTo(x, y - meioC);
  g.bezierCurveTo(x + meiaL * 0.95, y - meioC * 0.62, x + meiaL, y - meioC * 0.1, x + meiaL * 0.92, y + meioC * 0.96);
  g.lineTo(x - meiaL * 0.92, y + meioC * 0.96);
  g.bezierCurveTo(x - meiaL, y - meioC * 0.1, x - meiaL * 0.95, y - meioC * 0.62, x, y - meioC);
}

const PX = 40;
/** O escuro do casco na água (sombra e reflexo), um plano deitado um pouco maior que o barco. */
export function escuroNaAgua(hx: number, hz: number): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> {
  const [l, a] = [(hx + 0.7) * 2, (hz + 0.7) * 2];
  const c = document.createElement('canvas');
  c.width = Math.round(l * PX);
  c.height = Math.round(a * PX);
  const g = c.getContext('2d')!;
  // vai clareando para fora do casco
  g.fillStyle = 'rgba(4,16,18,0.1)';
  for (let q = 0; q < 14; q++) {
    const fora = 0.62 * (1 - q / 13) ** 1.6;
    contorno(g, c.width, c.height, (hx * 0.97 + fora) * PX, (hz * 0.98 + fora) * PX);
    g.fill();
  }
  const geo = new THREE.PlaneGeometry(l, a);
  // o alto da folha é o bico (+z); a esquerda do barco (+x) cai na esquerda de quem olha de cima
  geo.rotateX(-Math.PI / 2).rotateY(Math.PI);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.name = 'escuro do casco na água';
  m.renderOrder = 3;
  return m;
}

/** Forma da onda que abre no bico: dois bracos que saem do casco para trás (branco = espuma). */
function bracos(): THREE.CanvasTexture {
  const [L, A] = [128, 256];
  const c = document.createElement('canvas');
  c.width = L;
  c.height = A;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, L, A);
  for (let i = 0; i < 150; i++) {
    const t = i / 149;
    // t: 0 = bico, 1 = lá atrás
    const y = 14 + t * 236;
    const sai = 3 + 32 * Math.min(1, t * 2.1) ** 0.75 + 17 * t;
    const larga = 2.5 + 10 * t;
    const k = 0.42 * Math.min(1, t * 12) * (1 - t) ** 0.8;
    for (const s of [-1, 1]) {
      const q = g.createRadialGradient(L / 2 + s * sai, y, 0, L / 2 + s * sai, y, larga);
      q.addColorStop(0, `rgba(255,255,255,${k})`);
      q.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = q;
      g.fillRect(L / 2 + s * sai - larga, y - larga, larga * 2, larga * 2);
    }
  }
  return new THREE.CanvasTexture(c);
}

function gota(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  const q = g.createRadialGradient(16, 16, 0, 16, 16, 15);
  q.addColorStop(0, 'rgba(255,255,255,0.95)');
  q.addColorStop(0.45, 'rgba(255,255,255,0.45)');
  q.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = q;
  g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

export class Espuma {
  private static unica: Espuma | null = null;
  /** A espuma do jogo (feita na primeira vez). */
  static da(scene: THREE.Scene): Espuma {
    return (this.unica ??= new Espuma(scene));
  }

  private fita: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private pontos: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private bico: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private rastro: Pedaco[] = [];
  private andou = 0;
  private nivel = 0;
  private gotas: { p: THREE.Vector3; v: THREE.Vector3; t: number; dura: number; peso: number }[] = [];
  private proxima = 0;
  dono: object | null = null;

  private constructor(scene: THREE.Scene) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(N * 4), 2).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 8), 4).setUsage(THREE.DynamicDrawUsage));
    const idx: number[] = [];
    for (let i = 0; i < N - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
    g.setIndex(idx);
    this.fita = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: riscos(true), vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.fita.name = 'rastro do barco';
    // depois da água
    this.fita.renderOrder = 3;
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(90 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.pontos = new THREE.Points(q, new THREE.PointsMaterial({ map: gota(), size: 0.3, transparent: true, depthWrite: false, opacity: 0.75 }));
    this.pontos.name = 'respingos';
    this.pontos.renderOrder = 4;
    for (let i = 0; i < 90; i++) this.gotas.push({ p: new THREE.Vector3(0, -999, 0), v: new THREE.Vector3(), t: 1, dura: 1, peso: 1 });
    const plano = new THREE.PlaneGeometry(1, 1);
    plano.rotateX(-Math.PI / 2).rotateY(Math.PI);
    const manchas = riscos(false);
    manchas.wrapS = THREE.RepeatWrapping;
    this.bico = new THREE.Mesh(plano, new THREE.MeshBasicMaterial({ map: manchas, alphaMap: bracos(), transparent: true, depthWrite: false }));
    this.bico.name = 'onda do bico';
    this.bico.renderOrder = 4;
    for (const o of [this.fita, this.pontos, this.bico]) {
      o.frustumCulled = false;
      o.visible = false;
      // (o lugar deles é a origem do mapa: quem decide se aparecem são eles)
      o.userData.sempre = true;
      scene.add(o);
    }
  }

  /** O barco passou por aqui: `p` é a popa, `l` o lado dele, `forca` de 0 a 1. */
  passa(p: THREE.Vector3, l: THREE.Vector3, larga: number, forca: number, dt: number): void {
    this.nivel = p.y;
    const ponta: Pedaco = { x: p.x, z: p.z, lx: l.x, lz: l.z, larga, forca, t: 0, m: 0 };
    const [a, b] = this.rastro;
    if (a && Math.hypot(a.x - p.x, a.z - p.z) > 12) this.rastro.length = 0;
    if (!b) {
      this.andou += PASSO;
      this.rastro.unshift({ ...ponta, m: this.andou }, { ...ponta, m: this.andou });
    } else {
      // o primeiro acompanha a popa; a cada passo ele fica para trás e nasce outro
      const anda = Math.hypot(b.x - p.x, b.z - p.z);
      Object.assign(a, ponta, { m: b.m + anda });
      if (anda > PASSO) {
        this.andou = a.m;
        this.rastro.unshift({ ...ponta, m: a.m });
        this.rastro.length = Math.min(this.rastro.length, N);
      }
    }
    // respingos dos dois lados do bico para trás
    if (forca > 0.35 && Math.random() < dt * 60 * forca) {
      const s = Math.random() < 0.5 ? 1 : -1;
      const f = new THREE.Vector3(-l.z, 0, l.x);
      this.solta(
        p.clone().addScaledVector(l, s * larga * (0.8 + Math.random() * 0.3)).addScaledVector(f, -Math.random() * 0.4),
        l.clone().multiplyScalar(s * (0.6 + Math.random() * 1.5)).addScaledVector(f, -Math.random() * 1.5).setY(0.8 + Math.random() * 2.2 * forca),
        0.35 + Math.random() * 0.4,
        1,
      );
    }
  }

  /** A onda que abre no bico: vai colada no barco, e a espuma dela corre para trás. */
  abre(p: THREE.Vector3, rumo: number, hx: number, hz: number, forca: number, anda: number): void {
    const b = this.bico;
    const alto = hz * 2 * (1.15 + 0.5 * forca);
    b.scale.set(hx * 2 * (2 + 0.9 * forca), 1, alto);
    b.rotation.y = rumo;
    // o bico da folha fica no bico do barco (correndo, a onda nasce mais atrás)
    const z = hz * (1.02 - 0.38 * forca) - alto / 2;
    b.position.set(p.x + Math.sin(rumo) * z, p.y + 0.03, p.z + Math.cos(rumo) * z);
    const { map } = b.material;
    map!.repeat.set(1.5, alto * 0.3);
    map!.offset.y = (map!.offset.y + anda * 0.3) % 1;
    b.material.opacity = Math.min(1, forca * 1.5);
    b.visible = forca > 0.05;
  }

  /** Um respingo (ou um grão de poeira, que quase não pesa). */
  solta(p: THREE.Vector3, v: THREE.Vector3, dura: number, peso: number): void {
    const g = this.gotas[this.proxima];
    this.proxima = (this.proxima + 1) % this.gotas.length;
    g.p.copy(p);
    g.v.copy(v);
    g.t = 0;
    g.dura = dura;
    g.peso = peso;
  }

  /** Cor e tamanho dos grãos: água branca ou poeira do chão. */
  cor(cor: string, tamanho: number): void {
    this.pontos.material.color.set(cor);
    this.pontos.userData.cor = cor;
    this.pontos.material.size = tamanho;
  }

  /** Anda no tempo; o dono chama a cada quadro (parado também, até sumir tudo). */
  atualiza(dt: number): void {
    const dia = 0.09 + 0.86 * REFLEXO.uDia.value;
    const r = this.rastro;
    for (const q of r) q.t += dt;
    while (r.length && r[r.length - 1].t > 7) r.pop();
    this.fita.visible = r.length > 2;
    if (this.fita.visible) {
      const g = this.fita.geometry;
      const [p, u, c] = [g.attributes.position.array, g.attributes.uv.array, g.attributes.color.array] as Float32Array[];
      for (let i = 0; i < N; i++) {
        const q = r[Math.min(i, r.length - 1)];
        const w = q.larga + q.t * (0.25 + 0.55 * q.forca);
        const some = i >= r.length - 1 ? 0 : q.forca * Math.max(0, 1 - q.t / 7) ** 1.5 * (i < 1 ? 0.7 : 1);
        for (const s of [0, 1]) {
          const k = i * 2 + s;
          const l = s ? -w : w;
          p[k * 3] = q.x + q.lx * l;
          p[k * 3 + 1] = this.nivel + 0.02;
          p[k * 3 + 2] = q.z + q.lz * l;
          u[k * 2] = s;
          u[k * 2 + 1] = q.m * 0.16;
          c[k * 4] = c[k * 4 + 1] = c[k * 4 + 2] = dia;
          c[k * 4 + 3] = Math.min(0.9, some);
        }
      }
      for (const n of ['position', 'uv', 'color']) g.attributes[n].needsUpdate = true;
    }
    this.bico.material.color.setScalar(dia);
    if (!this.dono) this.bico.visible = false;
    let vivas = 0;
    const p = this.pontos.geometry.attributes.position.array as Float32Array;
    for (const [i, g] of this.gotas.entries()) {
      g.t += dt;
      if (g.t < g.dura) {
        vivas++;
        g.v.y -= 9 * g.peso * dt;
        if (g.peso < 0.5) g.v.multiplyScalar(1 - dt * 1.4);
        g.p.addScaledVector(g.v, dt);
      } else g.p.y = -999;
      p[i * 3] = g.p.x;
      p[i * 3 + 1] = g.p.y;
      p[i * 3 + 2] = g.p.z;
    }
    this.pontos.visible = vivas > 0;
    this.pontos.geometry.attributes.position.needsUpdate = true;
    this.pontos.material.color.set((this.pontos.userData.cor as string) ?? '#ffffff').multiplyScalar(dia);
  }

  get acabou(): boolean {
    return !this.rastro.length && !this.pontos.visible;
  }
}
