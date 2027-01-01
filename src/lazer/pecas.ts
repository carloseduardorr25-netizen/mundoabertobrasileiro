import * as THREE from 'three';
import type { CharacterModel } from '../player/CharacterModel';
import type { Action, Interactions } from '../interaction/Interaction';
import type { PropCtx } from '../interaction/props';
import { faz } from '../world/casa/rotina';
import { LUZ } from '../world/city/luz';
import { Montagem } from '../world/servicos/Montagem';

type P3 = [number, number, number];
const PI = Math.PI;

function pintura(w: number, h: number, pinta: (g: CanvasRenderingContext2D, w: number, h: number) => void, repete = true): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  [c.width, c.height] = [w, h];
  pinta(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repete) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
let palhaMat: THREE.MeshLambertMaterial | null = null;
let tabuaMat: THREE.MeshLambertMaterial | null = null;
/** Palha de carnaúba em camadas, com a ponta desfiada mais escura. */
export function palha(): THREE.MeshLambertMaterial {
  return (palhaMat ??= new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, map: pintura(256, 256, (g, w, h) => {
    g.fillStyle = '#b08d52';
    g.fillRect(0, 0, w, h);
    for (let c = 0; c < 4; c++) {
      const y0 = (c * h) / 4;
      const l = g.createLinearGradient(0, y0, 0, y0 + h / 4);
      l.addColorStop(0, 'rgba(50,30,10,.62)');
      l.addColorStop(0.2, 'rgba(50,30,10,0)');
      l.addColorStop(1, 'rgba(255,236,180,.16)');
      g.fillStyle = l;
      g.fillRect(0, y0, w, h / 4);
      for (let i = 0; i < 230; i++) {
        const x = Math.random() * w;
        g.strokeStyle = ['#8a6a36', '#d2b274', '#c29f60', '#74562a', '#e0c68c'][i % 5];
        g.globalAlpha = 0.55;
        g.lineWidth = 0.7 + Math.random() * 1.3;
        g.beginPath();
        g.moveTo(x, y0 + Math.random() * 14);
        g.lineTo(x + (Math.random() - 0.5) * 9, y0 + h / 4 - Math.random() * 10);
        g.stroke();
      }
      g.globalAlpha = 1;
    }
  }) }));
}
/** Tábuas de madeira lavada de sal: cada uma de um tom, com frestas e pregos. */
export function tabua(): THREE.MeshLambertMaterial {
  return (tabuaMat ??= new THREE.MeshLambertMaterial({ map: pintura(256, 256, (g, w, h) => {
    for (let i = 0; i < 8; i++) {
      const y = (i * h) / 8;
      g.fillStyle = ['#a98258', '#9c7750', '#b48d62', '#a27c54', '#ab875f', '#96704a', '#b08a60', '#a07a52'][i];
      g.fillRect(0, y, w, h / 8);
      for (let k = 0; k < 16; k++) {
        g.fillStyle = k % 2 ? 'rgba(60,36,16,.14)' : 'rgba(255,232,190,.12)';
        g.fillRect(0, y + Math.random() * (h / 8), w, 0.8 + Math.random());
      }
      g.fillStyle = 'rgba(30,18,8,.75)';
      g.fillRect(0, y, w, 1.6);
      g.fillRect(((i * 97) % w), y, 1.6, h / 8);
      g.fillStyle = 'rgba(40,40,44,.7)';
      for (const x of [6, w - 6]) g.fillRect((((i * 97) % w) + x) % w, y + h / 16, 2, 2);
    }
  }) }));
}

/** Um pedaço de chão de tábua: meio, largura, fundo e espessura, com o desenho no tamanho certo. */
export function tablado(w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
  const p = g.attributes.position;
  const n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const cima = Math.abs(n.getY(i)) > 0.5;
    const [u, v] = cima ? [p.getX(i), p.getZ(i)] : Math.abs(n.getX(i)) > 0.5 ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)];
    g.attributes.uv.setXY(i, u / 1.6, v / 1.6);
  }
  return g.toNonIndexed();
}
/** Telhado de palha de quatro águas: `a` e `b` são meia largura e meio fundo do beiral, `c` é meia cumeeira. */
export function telhado(a: number, b: number, c: number, y0: number, y1: number, x = 0, z = 0, franja = 0.38): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const cam = 4;
  const F = (q: P3[], u: [number, number][]) => { for (const i of [0, 1, 2, 0, 2, 3]) pos.push(q[i][0] + x, q[i][1], q[i][2] + z), uv.push(...u[i]); };
  // cada lado em camadas, com um degrau entre elas
  const lados: [P3, P3, P3, P3][] = [
    [[-a, y0, b], [a, y0, b], [c, y1, 0], [-c, y1, 0]],
    [[a, y0, -b], [-a, y0, -b], [-c, y1, 0], [c, y1, 0]],
    [[a, y0, b], [a, y0, -b], [c, y1, 0], [c, y1, 0]],
    [[-a, y0, -b], [-a, y0, b], [-c, y1, 0], [-c, y1, 0]],
  ];
  const mix = (p: P3, q: P3, k: number): P3 => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k];
  for (const [p0, p1, p2, p3] of lados) {
    const larg = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]);
    const alto = Math.hypot((p2[0] + p3[0] - p0[0] - p1[0]) / 2, y1 - y0, (p2[2] + p3[2] - p0[2] - p1[2]) / 2);
    for (let i = 0; i < cam; i++) {
      const [k0, k1] = [i / cam, (i + 1) / cam];
      const sobe = (q: P3, d: number): P3 => [q[0], q[1] + d, q[2]];
      const q: P3[] = [sobe(mix(p0, p3, k0), 0.09), sobe(mix(p1, p2, k0), 0.09), mix(p1, p2, k1), mix(p0, p3, k1)];
      const v = (k: number) => (k * alto) / 2.4;
      F(q, [[0, v(k0)], [larg / 2.4, v(k0)], [larg / 2.4, v(k1)], [0, v(k1)]]);
      // a franja de cada camada
      const f = i ? 0.1 : franja;
      F([sobe(q[0], -f), sobe(q[1], -f), q[1], q[0]], [[0, 0.02], [larg / 2.4, 0.02], [larg / 2.4, 0.24], [0, 0.24]]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}
/** As placas de todos os lugares: de noite ficam acesas. */
const PLACAS: THREE.MeshLambertMaterial[] = [];
/** Uma tábua pintada com letras. */
export function letreiro(w: number, h: number, pinta: (g: CanvasRenderingContext2D, w: number, h: number) => void, px = 128): THREE.Mesh {
  const map = pintura(Math.round(w * px), Math.round(h * px), pinta, false);
  const mat = new THREE.MeshLambertMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0 });
  PLACAS.push(mat);
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
}

/** Cadeira de plástico de boteco virada para `ry`; assento a 0,45. */
export function cadeira(m: Montagem, x: number, z: number, ry: number, cor: string, y = 0): void {
  const [c, s] = [Math.cos(ry), Math.sin(ry)];
  const P = (u: number, v: number): [number, number] => [x + c * u + s * v, z - s * u + c * v];
  const cx = (w: number, h: number, d: number, u: number, yy: number, v: number) => { const [a, b] = P(u, v); m.caixa(w, h, d, a, y + yy, b, cor, ry); };
  for (const u of [-0.2, 0.2]) for (const v of [-0.19, 0.19]) cx(0.035, 0.44, 0.035, u, 0, v);
  cx(0.44, 0.03, 0.43, 0, 0.43, 0);
  for (const u of [-0.15, 0, 0.15]) cx(0.09, 0.34, 0.025, u, 0.48, -0.2);
  cx(0.45, 0.06, 0.03, 0, 0.82, -0.2);
  for (const u of [-0.22, 0.22]) cx(0.035, 0.03, 0.38, u, 0.65, 0), cx(0.03, 0.2, 0.03, u, 0.46, 0.17);
}
/** Mesa quadrada de plástico, 0,76 de altura. */
export function mesa(m: Montagem, x: number, z: number, cor: string, y = 0): void {
  m.caixa(0.84, 0.03, 0.84, x, y + 0.73, z, cor);
  for (const u of [-0.34, 0.34]) for (const v of [-0.34, 0.34]) m.caixa(0.045, 0.73, 0.045, x + u, y, z + v, cor);
}
/** Mesa posta: garrafa, copos, prato. */
export function posta(m: Montagem, x: number, z: number, k: number, y = 0): void {
  const Y = y + 0.76;
  m.haste([x + 0.1, Y, z - 0.08], [x + 0.1, Y + 0.17, z - 0.08], 0.034, k % 2 ? '#5a3212' : '#2f6b3a', 8).haste([x + 0.1, Y + 0.17, z - 0.08], [x + 0.1, Y + 0.25, z - 0.08], 0.013, k % 2 ? '#5a3212' : '#2f6b3a', 6);
  m.haste([x - 0.22, Y, z], [x - 0.22, Y + 0.1, z], 0.028, '#f0c860', 8).haste([x + 0.25, Y, z + 0.12], [x + 0.25, Y + 0.1, z + 0.12], 0.028, '#f0c860', 8);
  m.haste([x - 0.02, Y, z + 0.18], [x - 0.02, Y + 0.02, z + 0.18], 0.12, '#f2f0ea', 12);
  for (let i = 0; i < 4; i++) m.bola(0.035, x - 0.06 + i * 0.03, Y + 0.035, z + 0.17 + (i % 2) * 0.03, ['#c9803a', '#d99a4a', '#8fae4a', '#e0b060'][i], 0.7);
}
/** Varal de lâmpadas acesas de um ponto a outro, com barriga. */
export function varal(fio: Montagem, luz: Montagem, a: P3, b: P3, n: number, cores: string[], barriga = 0.3): void {
  let antes = a;
  for (let i = 1; i <= n; i++) {
    const k = i / n;
    const p: P3 = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - Math.sin(k * PI) * barriga, a[2] + (b[2] - a[2]) * k];
    fio.haste(antes, p, 0.008, '#23262a', 3);
    if (i < n) luz.bola(0.055, p[0], p[1] - 0.07, p[2], cores[i % cores.length]);
    antes = p;
  }
}
/** Material das lâmpadas: aceso de noite, apagado de dia (ver `acende`). */
export const lampada = (): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ vertexColors: true });

/** Dançando no lugar. `b` é a batida (rad), `j` muda o jeito de cada um. */
export function danca(m: CharacterModel, t: number, j: number): void {
  const b = t * 7.4 + j;
  m.idle(t);
  const s = Math.sin(b / 2);
  m.hips.rotation.y = s * 0.16;
  m.spine.rotation.z = s * 0.09;
  m.spine.rotation.y = -s * 0.2;
  const [l, r] = [Math.max(0, s), Math.max(0, -s)];
  m.legL.rotation.x = -0.34 * l;
  m.kneeL.rotation.x = 0.62 * l;
  m.legR.rotation.x = -0.34 * r;
  m.kneeR.rotation.x = 0.62 * r;
  const alto = j % 3 < 1 ? 0.9 : 0;
  m.armL.rotation.set(-0.5 - alto + s * 0.35, 0, 0.22);
  m.armR.rotation.set(-0.5 - alto - s * 0.35, 0, -0.22);
  m.elbowL.rotation.x = -1.25;
  m.elbowR.rotation.x = -1.25;
  m.head.rotation.x = Math.abs(s) * 0.12 - 0.04;
}

/** Quem joga dança por uns segundos, ali mesmo (dá para parar antes). */
export function dancar(ctx: PropCtx, pe: THREE.Vector3, olha: number, fim: string): void {
  const jeito = Math.random() * 3;
  faz(ctx, { pe, olha, sai: pe.clone(), dura: 11, para: 'Parar de dançar', corpo: (look, t) => danca(look, t, jeito), fim: (inteira) => {
    ctx.needs?.add('diversao', inteira ? 16 : 5);
    ctx.needs?.add('energia', inteira ? -5 : -2);
    if (inteira) ctx.hud.toast(fim, 4);
  } });
}
/** Rede ou espreguiçadeira: só deitar e descansar (dormir mesmo, em casa). */
export function deita(ctx: PropCtx, nome: string, pos: THREE.Vector3, yaw: number, exit: THREE.Vector3, extra: () => Action[]): void {
  const it = ctx.ix.add({
    name: nome, pos, radius: 1.5,
    actions: () => {
      if (ctx.player.anchor?.pos === pos) return [{ label: 'Levantar', run: () => ctx.player.standUp() }, ...extra()];
      if (ctx.player.anchor) return [];
      return [{ label: nome.startsWith('Rede') ? 'Deitar na rede' : 'Deitar', run: () => {
        ctx.player.takePose({ kind: 'lie', pos, yaw, exit, onExit: () => (ctx.ix.locked = null) });
        ctx.ix.locked = it;
      } }];
    },
  });
}

/** Um lugar ao ar livre que some de longe. */
export class Cenario {
  readonly raiz = new THREE.Group();
  constructor(scene: THREE.Scene, ix: Interactions, private eu: () => THREE.Vector3, readonly centro: THREE.Vector3, readonly longe: number, nome: string) {
    this.raiz.name = nome;
    scene.add(this.raiz);
    ix.onUpdate(() => {
      this.raiz.visible = this.distancia < longe;
      if (this.raiz.visible) for (const m of PLACAS) m.emissiveIntensity = LUZ.lamp.value * 0.6;
    });
  }
  get distancia(): number {
    const p = this.eu();
    return Math.hypot(p.x - this.centro.x, p.z - this.centro.z);
  }
  poe(o: THREE.Object3D): void {
    o.traverse((q) => {
      q.updateMatrix();
      if (q instanceof THREE.Mesh) q.receiveShadow = true;
    });
    this.raiz.add(o);
  }
}

/** Água espirrando para todo lado quando alguém cai nela. */
export class Respingo {
  private o: THREE.Points;
  private v: THREE.Vector3[] = [];
  private de = new THREE.Vector3();
  private t = 9;
  constructor(pai: THREE.Object3D, private n = 190) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    this.o = new THREE.Points(g, new THREE.PointsMaterial({ color: '#e8f8ff', size: 0.07, transparent: true, opacity: 0.9 }));
    this.o.visible = this.o.frustumCulled = false;
    pai.add(this.o);
  }
  solta(de: THREE.Vector3): void {
    this.de.copy(de);
    this.t = 0;
    this.v = Array.from({ length: this.n }, (_, i) => {
      const a = i * 2.4;
      const r = 0.5 + Math.random() * 2;
      return new THREE.Vector3(Math.cos(a) * r, 2 + Math.random() * 3.8, Math.sin(a) * r);
    });
  }
  update(dt: number): void {
    this.t += dt;
    this.o.visible = this.t < 1.3;
    if (!this.o.visible) return;
    const a = this.o.geometry.attributes.position as THREE.BufferAttribute;
    const { de, t } = this;
    this.v.forEach((q, i) => a.setXYZ(i, de.x + q.x * t, Math.max(de.y - 0.1, de.y + q.y * t - 4.9 * t * t), de.z + q.z * t));
    a.needsUpdate = true;
  }
}
