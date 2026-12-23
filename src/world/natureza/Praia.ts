import * as THREE from 'three';
import { seat } from '../../interaction/props';
import { Kit } from '../Kit';
import type { City } from '../city/City';
import { COL, Frame, cor, rng, type V3 } from '../city/malha';
import type { CostaDoMar } from './Mar';

/** O que fica na areia: as jangadas dos pescadores, puxadas para cima da maré, e os guarda-sóis. */

const LONA = cor('#efe6cf');
const MADEIRA = cor('#8a6238');
const CASCOS = ['#e9e4d6', '#2f6f9a', '#d8a93a', '#3f8a5a', '#c9493a'].map(cor);
const FAIXAS = ['#2f6f9a', '#c9493a', '#e0a92e', '#2f8a5a', '#d8703a'].map(cor);
const SOIS: [string, string][] = [['#d8342a', '#f4f1e6'], ['#2a6fb5', '#f4f1e6'], ['#e8b52a', '#2f8a4a'], ['#e0632a', '#f7d24a']];
const PLASTICO = cor('#f2f0ea');
/** Onde ficam, na conta de metros ao longo da praia (norte para o sul). */
const JANGADAS = [330, 341, 520, 700, 712, 724, 905];
const GRUPOS = [430, 610, 800, 980];

export class Praia {
  private malhas: { m: THREE.Mesh; x: number; z: number }[] = [];

  constructor(
    private ctx: Parameters<typeof seat>[0],
    private city: City,
    scene: THREE.Scene,
    private costa: CostaDoMar,
  ) {
    const { physics } = ctx.b;
    const grupos = new Map<number, Kit>();
    /** As peças vizinhas vão na mesma malha. */
    const kit = (s: number) => {
      const q = Math.floor(s / 200);
      let k = grupos.get(q);
      if (!k) grupos.set(q, (k = new Kit(physics)));
      return k;
    };
    JANGADAS.forEach((s, i) => {
      const p = this.lugar(s, -15 - (i % 3) * 1.6);
      this.jangada(kit(s), p, i);
    });
    GRUPOS.forEach((s, g) => {
      const r = rng(g * 977 + 5);
      for (let q = 0; q < 7; q++) {
        const p = this.lugar(s + (q - 3) * 5.2 + r() * 1.6, -17 - (q % 2) * 5 - r() * 2);
        this.guardaSol(kit(s), p, SOIS[Math.floor(r() * SOIS.length)], r() * 0.5 - 0.25);
      }
    });
    for (const [q, k] of grupos) {
      const g = k.pb.geometry();
      if (!g) continue;
      const m = new THREE.Mesh(g, city.propMat);
      m.name = `areia da praia ${q}`;
      m.userData.sempre = true;
      m.receiveShadow = true;
      m.castShadow = true;
      m.matrixAutoUpdate = false;
      scene.add(m);
      const c = g.boundingSphere!.center;
      this.malhas.push({ m, x: c.x, z: c.z });
    }
  }

  /** Ponto da praia a `s` metros ao longo dela e `o` da beira, longe das árvores; a frente olha o mar. */
  private lugar(s: number, o: number): { x: number; y: number; z: number; ang: number } {
    const { data } = this.city;
    const p = this.costa.pontos[Math.min(this.costa.pontos.length - 1, Math.round(s / 3.5))];
    for (let k = 0; k < 12; k++) {
      const q = o - k * 0.7;
      const [x, z] = [p.x + p.nx * q, p.z + p.nz * q];
      if (this.livre(x, z, 2.6)) return { x, z, y: data.heightAt(x, z), ang: Math.atan2(p.nz, p.nx) };
    }
    const [x, z] = [p.x + p.nx * o, p.z + p.nz * o];
    return { x, z, y: data.heightAt(x, z), ang: Math.atan2(p.nz, p.nx) };
  }

  private livre(x: number, z: number, r: number): boolean {
    const { data } = this.city;
    const key = this.city.blockKeyAt(x, z);
    const t = key ? data.blocks.get(key)?.props?.arvores : null;
    if (!key || !t) return true;
    const [bx, bz] = key.split(',').map(Number);
    const [ox, oz] = data.blockOrigin(bx, bz);
    for (let k = 0; k < t.length; k += 4) if (Math.hypot(ox + t[k] / 10 - x, oz + t[k + 1] / 10 - z) < r) return false;
    return true;
  }

  private jangada(k: Kit, p: { x: number; y: number; z: number; ang: number }, i: number): void {
    const b = k.pb;
    const f = new Frame(p.x, p.z, p.ang + ((i * 37) % 10) * 0.03 - 0.15);
    const y0 = p.y + 0.16;
    const casco = CASCOS[i % CASCOS.length];
    const faixa = FAIXAS[(i * 3 + 1) % FAIXAS.length];
    // casco baixo e largo, com a proa levantada (u para o mar)
    const SEC: [number, number, number, number][] = [[-3, 0.72, 0, 0.34], [-1.5, 0.86, 0, 0.36], [0.8, 0.88, 0, 0.36], [2.3, 0.7, 0.1, 0.4], [3.4, 0.24, 0.42, 0.62]];
    b.mat('tabua');
    b.origin(p.x, p.y, p.z, f.ux, f.uz);
    for (let q = 0; q + 1 < SEC.length; q++) {
      const [u0, w0, a0, t0] = SEC[q];
      const [u1, w1, a1, t1] = SEC[q + 1];
      for (const s of [-1, 1]) {
        b.quad(f.P(u0, s * w0 * 0.8, y0 + a0), f.P(u1, s * w1 * 0.8, y0 + a1), f.P(u1, s * w1, y0 + t1 - 0.1), f.P(u0, s * w0, y0 + t0 - 0.1), casco, 0, f.D(0, s, 0));
        b.quad(f.P(u0, s * w0, y0 + t0 - 0.1), f.P(u1, s * w1, y0 + t1 - 0.1), f.P(u1, s * w1, y0 + t1), f.P(u0, s * w0, y0 + t0), faixa, 0, f.D(0, s, 0));
      }
      b.quad(f.P(u0, -w0, y0 + t0), f.P(u1, -w1, y0 + t1), f.P(u1, w1, y0 + t1), f.P(u0, w0, y0 + t0), MADEIRA, 0, [0, 1, 0]);
      b.quad(f.P(u0, -w0 * 0.8, y0 + a0), f.P(u1, -w1 * 0.8, y0 + a1), f.P(u1, w1 * 0.8, y0 + a1), f.P(u0, w0 * 0.8, y0 + a0), casco, 0, [0, -1, 0], 0.6);
    }
    const [, wp, ap, tp] = SEC[0];
    b.quad(f.P(-3, -wp * 0.8, y0 + ap), f.P(-3, wp * 0.8, y0 + ap), f.P(-3, wp, y0 + tp - 0.1), f.P(-3, -wp, y0 + tp - 0.1), casco, 0, f.D(-1, 0, 0));
    b.quad(f.P(-3, -wp, y0 + tp - 0.1), f.P(-3, wp, y0 + tp - 0.1), f.P(-3, wp, y0 + tp), f.P(-3, -wp, y0 + tp), faixa, 0, f.D(-1, 0, 0));
    // toras de coqueiro embaixo, para rolar até a água
    for (const u of [-1.7, 1.2]) k.haste('tronco', f.P(u, -1.25, p.y + 0.06), f.P(u, 1.25, p.y + 0.06), 0.1, MADEIRA);
    // banco de governo, banco de vela e o samburá
    k.caixa('tabua', [1.1, 0.05, 0.3], f.P(-1.9, 0, y0 + 0.72), MADEIRA, { ang: p.ang, colide: false, baixo: true });
    for (const s of [-0.45, 0.45]) k.haste('tabua', f.P(-1.9, s, y0 + 0.3), f.P(-1.9, s, y0 + 0.74), 0.04, MADEIRA);
    k.caixa('tabua', [1.2, 0.06, 0.22], f.P(1.3, 0, y0 + 0.78), MADEIRA, { ang: p.ang, colide: false, baixo: true });
    for (const s of [-0.5, 0.5]) k.haste('tabua', f.P(1.3, s, y0 + 0.3), f.P(1.3, s, y0 + 0.8), 0.04, MADEIRA);
    const topo = f.P(0.75, 0, y0 + 5.0);
    k.haste('tronco', f.P(1.3, 0, y0 + 0.3), topo, 0.055, MADEIRA);
    k.physics.addStaticBox([6.4, 0.9, 1.7], [p.x, p.y + 0.45, p.z], -p.ang);
    if (i % 3 === 2) {
      // vela enrolada no mastro
      k.haste('liso', f.P(1.24, 0.06, y0 + 0.9), f.P(0.82, 0.06, y0 + 4.5), 0.12, LONA);
      return;
    }
    // vela de três pontas, com barriga de vento, e a tranca embaixo
    const pe = f.P(1.22, 0, y0 + 1.0);
    const ponta = f.P(-2.9, 0.55, y0 + 1.35);
    k.haste('tronco', pe, ponta, 0.035, MADEIRA);
    const N = 5;
    const vela = (a: number, h: number): V3 => {
      // `a`: do mastro (0) à ponta (1); `h`: de baixo (0) ao topo (1)
      const c = a * (1 - h);
      const x = (i2: 0 | 1 | 2) => pe[i2] + (ponta[i2] - pe[i2]) * c + (topo[i2] - pe[i2]) * h;
      const barriga = 0.55 * Math.sin(Math.PI * Math.min(1, a)) * (1 - h) * Math.sin(Math.PI * (0.25 + h * 0.75));
      return [x(0) + f.vx * barriga, x(1), x(2) + f.vz * barriga];
    };
    b.mat('liso');
    for (let h = 0; h < N; h++) {
      for (let a = 0; a < 4; a++) {
        const [h0, h1, a0, a1] = [h / N, (h + 1) / N, a / 4, (a + 1) / 4];
        const q: [V3, V3, V3, V3] = [vela(a0, h0), vela(a1, h0), vela(a1, h1), vela(a0, h1)];
        const c = h === 1 ? faixa : LONA;
        for (const s of [1, -1]) {
          if (h === N - 1) b.tri(q[0], q[1], q[3], c, 0, f.D(0, s, 0), 0.86 + 0.14 * a1);
          else b.quad(q[0], q[1], q[2], q[3], c, 0, f.D(0, s, 0), 0.86 + 0.14 * a1);
        }
      }
    }
  }

  private guardaSol(k: Kit, p: { x: number; y: number; z: number; ang: number }, cores: [string, string], gira: number): void {
    const b = k.pb;
    const ang = p.ang + gira;
    const f = new Frame(p.x, p.z, ang);
    const alto = p.y + 2.25;
    const cume = f.P(-0.1, 0, alto + 0.42);
    k.haste('liso', f.P(0, 0, p.y - 0.2), cume, 0.025, COL.branco);
    b.mat('liso');
    const [c0, c1] = [cor(cores[0]), cor(cores[1])];
    const N = 8;
    for (let i = 0; i < N; i++) {
      const [a0, a1] = [(i / N) * Math.PI * 2, ((i + 1) / N) * Math.PI * 2];
      const at = (a: number): V3 => f.P(Math.cos(a) * 1.15 - 0.05, Math.sin(a) * 1.15, alto);
      const m = (a0 + a1) / 2;
      const c = i % 2 ? c0 : c1;
      b.tri(at(a0), at(a1), cume, c, 0, f.D(Math.cos(m) * 0.35, Math.sin(m) * 0.35, 1));
      b.tri(at(a0), at(a1), cume, c, 0, f.D(-Math.cos(m) * 0.35, -Math.sin(m) * 0.35, -1), 0.62);
    }
    k.physics.addStaticCylinder(0.05, 2.2, [p.x, p.y + 1.1, p.z]);
    // duas cadeiras de plástico olhando o mar e a mesinha no meio
    k.caixa('liso', [0.5, 0.04, 0.5], f.P(0.1, 0.02, p.y + 0.46), PLASTICO, { ang, colide: false, baixo: true });
    k.haste('liso', f.P(0.1, 0.12, p.y - 0.1), f.P(0.1, 0.12, p.y + 0.46), 0.05, PLASTICO);
    for (const s of [-1, 1]) {
      const v = s * 0.72;
      k.caixa('liso', [0.48, 0.04, 0.46], f.P(0, v, p.y + 0.38), PLASTICO, { ang, colide: false, baixo: true });
      k.caixa('liso', [0.48, 0.5, 0.04], f.P(-0.25, v, p.y + 0.4), PLASTICO, { ang, colide: false });
      for (const [u, w] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) k.haste('liso', f.P(u, v + w, p.y - 0.08), f.P(u, v + w, p.y + 0.4), 0.022, PLASTICO);
      for (const w of [-0.23, 0.23]) k.haste('liso', f.P(-0.24, v + w, p.y + 0.6), f.P(0.2, v + w, p.y + 0.6), 0.022, PLASTICO);
      const e = f.P(0, v, p.y + 0.42);
      seat(this.ctx, 'Cadeira de praia', new THREE.Vector3(e[0], e[1], e[2]), Math.PI / 2 - ang, () => []);
    }
  }

  update(p: THREE.Vector3, alcance: number): void {
    for (const q of this.malhas) q.m.visible = Math.hypot(q.x - p.x, q.z - p.z) < Math.min(alcance, 320) + 60;
  }
}
