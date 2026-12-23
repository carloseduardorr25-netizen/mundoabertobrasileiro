import * as THREE from 'three';
import type { Builder } from '../Builder';
import { Kit } from '../Kit';
import type { City } from '../city/City';
import type { CityData, Via } from '../city/CityData';
import type { Lampada } from '../city/luz';
import { COL, Frame, PB, cor, type V3 } from '../city/malha';
import { plaqueTexture } from '../textures';
import { ANTENA, DECK, VIGIA } from './mata';
import { MUSGO, ROCHA, ROCHA_CLARA, muralha, ruido3, type Solido } from './pedra';
import { macio } from './relevo';

/**
 * A estrada da serra: a mureta com olhos-de-gato do lado do barranco, a pedra cortada do lado do
 * morro, as placas de curva, o mirante com guarda-corpo, a casa do vigia e a torre de antena.
 */

/** De quantos em quantos metros de estrada a malha é dividida, e até onde cada pedaço aparece. */
const PEDACO = 150;
const LONGE = 260;
/** Mureta: distância do eixo da estrada, tamanho de cada bloco e a fresta entre eles (m). */
const MURETA = { d: 4.35, h: 0.66, comp: 3.6, vao: 0.4, e: 0.26 };

const CAIADO = cor('#d8d3c4');
const VERMELHO = cor('#d8301c');
const AMARELO = cor('#e8b418');
const PRETO = cor('#1f1e1b');
const MADEIRA = cor('#6b4a30');
const TORRE = [cor('#c23a26'), cor('#e6e3da')];
const TELHA = cor('#a8593c');
const PAREDE = cor('#e2d8bd');

const PT = { x: 0, z: 0, dx: 0, dz: 0 };

interface Trecho {
  pb: PB;
  kit: Kit;
  sol: Solido;
  x: number;
  z: number;
}

export class Serra {
  /** Lâmpadas para o mapa de luz da cidade. */
  readonly lampadas: Lampada[] = [];
  /** Luzes vermelhas da antena (piscam e aparecem da cidade toda). */
  readonly vermelhas: THREE.Vector3[] = [];
  /** Onde se olha a vista, no mirante. */
  readonly vista = new THREE.Vector3();
  private malhas: { m: THREE.Mesh; x: number; z: number; longe: number }[] = [];
  private data: CityData;

  constructor(
    private b: Builder,
    private city: City,
  ) {
    this.data = city.data;
    for (const v of this.data.vias) if (v.tipo === 'estrada_serra') this.estrada(v);
    this.mirante();
    this.antena();
    this.vigia();
  }

  private poe(g: THREE.BufferGeometry | null, mat: THREE.Material, nome: string, x: number, z: number, longe: number): void {
    if (!g) return;
    const m = new THREE.Mesh(g, mat);
    m.name = nome;
    m.userData.sempre = true;
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    this.b.scene.add(m);
    this.malhas.push({ m, x, z, longe });
  }

  /** Mureta, corte de pedra e placas ao longo de uma via. */
  private estrada(v: Via): void {
    const { data } = this;
    const total = v.s[v.s.length - 1];
    const n = Math.max(1, Math.round(total / PEDACO));
    const trechos: Trecho[] = Array.from({ length: n }, (_, i) => {
      data.viaPoint(v, ((i + 0.5) * total) / n, PT);
      return { pb: new PB(), kit: new Kit(this.b.physics), sol: { v: [], i: [] }, x: PT.x, z: PT.z };
    });
    const de = (s: number) => trechos[Math.min(n - 1, Math.max(0, Math.floor((s / total) * n)))];
    /** Altura do chão a `o` metros do eixo, para o lado `l`. */
    const G = (s: number, l: number, o: number): number => {
      data.viaPoint(v, s, PT);
      return data.heightAt(PT.x - PT.dz * l * o, PT.z + PT.dx * l * o);
    };
    /** Outra rua ou trilha passa por aqui? */
    const outra = (s: number, l: number, o: number): boolean => {
      data.viaPoint(v, s, PT);
      const q = data.viaAt(PT.x - PT.dz * l * o, PT.z + PT.dx * l * o, 1.6);
      return (!!q && q.via !== v) || (v.id !== 'serra_topo' && s > total - 34 && l > 0) || Math.hypot(PT.x - PT.dz * l * o - DECK.x, PT.z + PT.dx * l * o - DECK.z) < 11;
    };
    for (const l of [-1, 1]) {
      this.muretas(v, l, total, G, outra, de);
      this.corte(v, l, total, G, outra, trechos, n);
    }
    if (total > 300) this.placas(v, total, de);
    trechos.forEach((t, i) => {
      this.poe(t.pb.geometry(), this.city.propMat, `corte da serra ${i}`, t.x, t.z, LONGE);
      this.poe(t.kit.pb.geometry(), this.city.nearMat, `mureta ${v.id} ${i}`, t.x, t.z, LONGE - 40);
      if (!t.sol.i.length) return;
      const R = this.b.physics.R;
      this.b.physics.world.createCollider(R.ColliderDesc.trimesh(new Float32Array(t.sol.v), new Uint32Array(t.sol.i)).setFriction(0.9));
    });
  }

  private muretas(v: Via, l: number, total: number, G: (s: number, l: number, o: number) => number, outra: (s: number, l: number, o: number) => boolean, de: (s: number) => Trecho): void {
    const { data } = this;
    const { d, h, comp, vao, e } = MURETA;
    const precisa = (s: number) => G(s, l, 14.5) - G(s, l, 0) < -1.3 && !outra(s, l, d);
    let k = 0;
    for (let s = 6; s + comp < total - 3; s += comp + vao) {
      const m = s + comp / 2;
      if (!precisa(s) || !precisa(m) || !precisa(s + comp)) continue;
      k++;
      const kit = de(m).kit;
      const pb = kit.pb;
      // acompanha a curva: cada bloco vai de uma ponta à outra, com o topo na inclinação da estrada
      const ponta = (q: number): { p: [number, number]; y: number } => {
        data.viaPoint(v, q, PT);
        const p: [number, number] = [PT.x - PT.dz * l * d, PT.z + PT.dx * l * d];
        return { p, y: data.heightAt(p[0], p[1]) };
      };
      const [A, B] = [ponta(s), ponta(s + comp)];
      const [ex, ez] = [B.p[0] - A.p[0], B.p[1] - A.p[1]];
      const L = Math.hypot(ex, ez) || 1;
      // para o lado da estrada
      const [ox, oz] = [(-(-ez) * -l) / L, (ex * -l) / L];
      const P = (c: { p: [number, number]; y: number }, o: number, y: number): V3 => [c.p[0] + ox * o, c.y + y, c.p[1] + oz * o];
      const tom = CAIADO.clone().multiplyScalar(0.86 + ruido3(m * 0.7, l, 0) * 0.24);
      pb.mat('reboco_velho');
      pb.origin(A.p[0], A.y, A.p[1], ex / L, ez / L);
      const pes: [number, number, number, number] = [A.y, B.y, B.y, A.y];
      const topos = pes.map((y) => y + h) as [number, number, number, number];
      const f = e / 2;
      pb.quad(P(A, f, -0.25), P(B, f, -0.25), P(B, f * 0.8, h), P(A, f * 0.8, h), tom, 0, [ox, 0, oz], 1, pes, topos);
      pb.quad(P(A, -f, -0.6), P(B, -f, -0.6), P(B, -f * 0.8, h), P(A, -f * 0.8, h), tom, 0, [-ox, 0, -oz], 0.94, pes, topos);
      pb.quad(P(A, f * 0.8, h), P(B, f * 0.8, h), P(B, -f * 0.8, h), P(A, -f * 0.8, h), tom, 0, [0, 1, 0]);
      for (const [c, q] of [[A, -1], [B, 1]] as const) pb.quad(P(c, f, -0.25), P(c, -f, -0.25), P(c, -f * 0.8, h), P(c, f * 0.8, h), tom, 0, [(ex / L) * q, 0, (ez / L) * q], 0.94);
      // olho-de-gato vermelho virado para quem passa
      const c = { p: [(A.p[0] + B.p[0]) / 2, (A.p[1] + B.p[1]) / 2] as [number, number], y: (A.y + B.y) / 2 };
      const T = (a: number, y: number, o: number): V3 => [c.p[0] + (ex / L) * a + ox * o, c.y + y, c.p[1] + (ez / L) * a + oz * o];
      pb.mat('liso');
      pb.quad(T(-0.09, 0.4, f + 0.02), T(0.09, 0.4, f + 0.02), T(0.09, 0.5, f + 0.02), T(-0.09, 0.5, f + 0.02), VERMELHO, 3, [ox, 0, oz]);
      this.b.physics.addStaticBox([L, h + 0.5, e], [c.p[0], c.y + h / 2 - 0.1, c.p[1]], -Math.atan2(ez, ex));
    }
  }

  /** A pedra cortada do lado do morro. */
  private corte(v: Via, l: number, total: number, G: (s: number, l: number, o: number) => number, outra: (s: number, l: number, o: number) => boolean, trechos: Trecho[], n: number): void {
    const { data } = this;
    const PASSO = 1.7;
    const R = 7;
    interface Coluna {
      p: V3[];
      fora: [number, number];
      alto: number;
      y0: number;
    }
    const cols: Coluna[] = [];
    const m = Math.floor(total / PASSO);
    for (let i = 0; i <= m; i++) {
      const s = i * PASSO;
      const y0 = G(s, l, 5);
      const sobe = Math.min(G(s, l, 15), G(s, l, 18)) - y0;
      const livre = [8, 11].every((o) => !outra(s, l, o)) && !outra(Math.max(0, s - 6), l, 8) && !outra(Math.min(total, s + 6), l, 8);
      const bordas = macio(4, 16, s) * macio(total - 4, total - 16, s);
      const alto = livre ? (2.2 + 3.6 * ruido3(s * 0.045, l * 3, 7)) * macio(1.6, 4.6, sobe) * bordas : 0;
      // onde o barranco começa a subir
      let o1 = 6;
      while (o1 < 12 && G(s, l, o1) < y0 + 0.4) o1 += 0.5;
      data.viaPoint(v, s, PT);
      const [px, pz, nx, nz] = [PT.x, PT.z, -PT.dz * l, PT.dx * l];
      const ponto = (o: number, y: number): V3 => [px + nx * o, y, pz + nz * o];
      const p: V3[] = [];
      if (alto < 0.5) {
        for (let j = 0; j < R + 3; j++) {
          const o = o1 + 4 - (j / (R + 2)) * 4;
          p.push(ponto(o, G(s, l, o) - 0.6));
        }
        cols.push({ p, fora: [-nx, -nz], alto: 0, y0 });
        continue;
      }
      const face: [number, number][] = [];
      for (let j = 0; j <= R; j++) {
        const q = j / R;
        const y = y0 + alto * (1 - q) - 0.5 * q;
        const [wx, , wz] = ponto(o1, 0);
        const bloco = ruido3(wx * 0.45, y * 0.6, wz * 0.45) - 0.35;
        const miudo = ruido3(wx * 1.4, y * 1.7, wz * 1.4) - 0.5;
        const cam = y * 0.75 + ruido3(wx * 0.14, 1, wz * 0.14) * 3;
        const degrau = cam - Math.floor(cam);
        let o = o1 + 1.0 * (1 - q) - bloco * 1.5 - miudo * 0.5 - (degrau < 0.75 ? 0.35 : 0);
        // na frente da terra e fora da pista
        if (y > y0 + 0.5) for (let k = 0; k < 30 && G(s, l, o) > y - 0.25 && o > 5.2; k++) o -= 0.2;
        else if (j) o = face[j - 1][0] - 0.22;
        face.push([Math.max(5.2, o), y]);
      }
      // em cima, a pedra some dentro do barranco
      let o2 = face[0][0] + 0.6;
      while (o2 < 26 && G(s, l, o2) < y0 + alto + 0.35) o2 += 0.5;
      p.push(ponto(o2 + 1.2, G(s, l, o2 + 1.2) - 0.3), ponto((o2 + face[0][0]) / 2, y0 + alto + 0.28));
      for (const [o, y] of face) p.push(ponto(o, y));
      cols.push({ p, fora: [-nx, -nz], alto, y0 });
    }
    // um pedaço de cada vez, repetindo a coluna da emenda
    for (let k = 0; k < n; k++) {
      const a = Math.floor((k * m) / n);
      const e = Math.floor(((k + 1) * m) / n);
      let i = a;
      while (i <= e) {
        while (i <= e && !cols[i].alto) i++;
        if (i > e) break;
        let f = i;
        while (f < e && cols[f + 1].alto) f++;
        const parte = cols.slice(Math.max(a, i - 1), Math.min(e, f + 1) + 1);
        i = f + 1;
        if (parte.length < 4) continue;
        const { pb, sol } = trechos[k];
        muralha(pb, {
          p: parte.map((c) => c.p),
          fora: (q) => parte[q].fora,
          pinta: (q, _j, N, p, col) => {
            const g = ruido3(p[0] * 0.23, p[1] * 0.3, p[2] * 0.23);
            const f2 = ruido3(p[0] * 0.8, p[1] * 0.3, p[2] * 0.8);
            col.copy(ROCHA).lerp(ROCHA_CLARA, g);
            col.lerp(MUSGO, Math.min(0.9, macio(0.3, 0.8, N[1]) * 0.9 + macio(0.55, 0.82, f2) * 0.5));
            return (0.7 + 0.3 * macio(-0.3, 1.6, p[1] - parte[q].y0)) * (0.88 + 0.3 * ruido3(p[0] * 1.1, p[1] * 1.3, p[2] * 1.1));
          },
        }, sol);
      }
    }
  }

  /** Placas de curva fechada nos dois sentidos e a do mirante no começo da subida. */
  private placas(v: Via, total: number, de: (s: number) => Trecho): void {
    const { data } = this;
    const rumo = (s: number) => {
      data.viaPoint(v, Math.max(0, Math.min(total, s)), PT);
      return Math.atan2(PT.dz, PT.dx);
    };
    const vira = (s: number) => {
      const d = rumo(s + 17) - rumo(s - 17);
      return Math.atan2(Math.sin(d), Math.cos(d));
    };
    let ant = -99;
    for (let s = 20; s < total - 40; s += 2) {
      const c = Math.abs(vira(s));
      if (c < 1.5 || s - ant < 70 || Math.abs(vira(s + 2)) > c) continue;
      ant = s;
      const lado = Math.sign(vira(s));
      this.placaDeCurva(v, s - 34, 1, lado, de);
      this.placaDeCurva(v, s + 34, -1, -lado, de);
    }
    // na entrada, a placa marrom de lugar bonito
    data.viaPoint(v, 13, PT);
    const [dx, dz] = [PT.dx, PT.dz];
    const [x, z] = [PT.x - dz * 6.2, PT.z + dx * 6.2];
    this.tabua(x, z, dx, dz, ['MIRANTE DA SERRA', `Estrada estreita: ${Math.round(total / 50) * 50} m`, 'Suba devagar'], de(13).kit);
  }

  /** Tábua com letras, virada para quem vem andando na direção (dx, dz). */
  private tabua(x: number, z: number, dx: number, dz: number, linhas: string[], k: Kit): void {
    const y = this.data.heightAt(x, z);
    const f = (u: number, v: number, yy: number): V3 => [x - dx * u - dz * v, y + yy, z - dz * u + dx * v];
    const ang = Math.atan2(-dz, -dx);
    for (const v of [-0.95, 0.95]) k.haste('tronco', f(0, v, -0.3), f(0, v, 2.25), 0.07, MADEIRA);
    k.caixa('tabua', [2.1, 1.05, 0.06], f(0.02, 0, 1.08), MADEIRA, { ang });
    this.b.plane(1.94, 0.94, f(0.07, 0, 1.605), plaqueTexture(linhas, '#4c3420', '#ffe9b0'), undefined, Math.atan2(-dx, -dz));
  }

  private placaDeCurva(v: Via, s: number, sentido: 1 | -1, lado: number, de: (s: number) => Trecho): void {
    this.data.viaPoint(v, s, PT);
    const [dx, dz] = [PT.dx * sentido, PT.dz * sentido];
    // à direita de quem dirige
    const [x, z] = [PT.x - dz * 5.15, PT.z + dx * 5.15];
    const y = this.data.heightAt(x, z);
    const k = de(s).kit;
    const pb = k.pb;
    const f = new Frame(x, z, Math.atan2(-dz, -dx));
    k.haste('liso', f.P(-0.04, 0, y - 0.3), f.P(-0.04, 0, y + 2.75), 0.035, COL.trafo);
    pb.mat('liso');
    const frente = f.D(1, 0, 0);
    // (visto de frente, a direita de quem olha é o -v)
    const Q = (u: number, a: number, h: number): V3 => f.P(u, -a, y + 2.2 + h);
    const losango = (u: number, r: number, c: THREE.Color, fora: V3) => pb.quad(Q(u, 0, -r), Q(u, r, 0), Q(u, 0, r), Q(u, -r, 0), c, 0, fora);
    losango(0, 0.56, PRETO, frente);
    losango(0.008, 0.52, AMARELO, frente);
    losango(-0.012, 0.56, COL.trafo, f.D(-1, 0, 0));
    const w = 0.055;
    const l = lado;
    const barra = (a0: number, h0: number, a1: number, h1: number) => pb.quad(Q(0.016, a0, h0), Q(0.016, a1, h0), Q(0.016, a1, h1), Q(0.016, a0, h1), PRETO, 0, frente);
    // a seta sobe e dobra para o lado da curva
    barra(-l * 0.14 - w, -0.26, -l * 0.14 + w, 0.1);
    barra(-l * 0.14 - l * w, 0.1 - w, l * 0.1, 0.1 + w);
    pb.tri(Q(0.016, l * 0.08, 0.22), Q(0.016, l * 0.27, 0.1), Q(0.016, l * 0.08, -0.02), PRETO, 0, frente);
    this.b.physics.addStaticCylinder(0.06, 2.6, [x, y + 1.3, z]);
  }

  // ------------------------------------------------------------ lá em cima

  /** O terraço de concreto sobre o barranco, com guarda-corpo, bancos e a placa do lugar. */
  private mirante(): void {
    const { data, b } = this;
    const k = new Kit(b.physics);
    const pb = k.pb;
    // u para fora (para a vista), v ao longo da estrada
    const f = new Frame(DECK.x, DECK.z, DECK.ang);
    const chao = (u: number, v: number) => {
      const p = f.P(u, v, 0);
      return data.heightAt(p[0], p[2]);
    };
    // a entrada fica na ponta mais alta da beira da estrada
    const cima = chao(-5.4, 5) > chao(-5.4, -5) ? 1 : -1;
    const y = chao(-5.4, 3.4 * cima) + 0.16;
    this.vista.set(...f.P(4.6, 0, y));
    const C: [number, number][] = [[-5.4, -6], [2.6, -6], [5.8, -3], [5.8, 3], [2.6, 6], [-5.4, 6]];
    pb.mat('laje');
    pb.origin(DECK.x, y, DECK.z, f.ux, f.uz);
    const piso = cor('#bdb6a6');
    const meio = f.P(0, 0, y);
    C.forEach((c, i) => {
      const e = C[(i + 1) % C.length];
      pb.tri(meio, f.P(c[0], c[1], y), f.P(e[0], e[1], y), piso, 0, [0, 1, 0]);
    });
    b.physics.addStaticBox([8, 0.4, 12], [f.P(-1.4, 0, 0)[0], y - 0.2, f.P(-1.4, 0, 0)[2]], -DECK.ang);
    b.physics.addStaticBox([3.6, 0.4, 7.6], [f.P(4, 0, 0)[0], y - 0.2, f.P(4, 0, 0)[2]], -DECK.ang);
    // os dois cantos cortados do terraço, em tiras que não passam do guarda-corpo
    for (const s of [-1, 1]) {
      for (let q = 0; q < 4; q++) {
        const v0 = 3.8 + q * 0.55;
        const u1 = 2.6 + ((6 - v0) / 3) * 3.2;
        const p = f.P((2.4 + u1) / 2, s * (v0 + 0.275), y - 0.2);
        b.physics.addStaticBox([u1 - 2.4, 0.4, 0.56], p, -DECK.ang);
      }
    }
    // meio degrau na entrada
    const d = f.P(-5.65, 3.4 * cima, y - 0.5);
    k.caixa('concreto', [4.6, 0.42, 0.6], d, COL.concreto, { ang: DECK.ang });
    // muros de baixo e guarda-corpo em volta
    C.forEach((c, i) => {
      const e = C[(i + 1) % C.length];
      const [mx, mz] = [(c[0] + e[0]) / 2, (c[1] + e[1]) / 2];
      const fora = f.D(e[1] - c[1], -(e[0] - c[0]), 0);
      const base = Math.min(chao(c[0], c[1]), chao(e[0], e[1]), chao(mx, mz)) - 0.6;
      pb.mat('concreto');
      const A = f.P(c[0], c[1], 0);
      const B = f.P(e[0], e[1], 0);
      const L = Math.hypot(B[0] - A[0], B[2] - A[2]);
      pb.origin(A[0], base, A[2], (B[0] - A[0]) / L, (B[2] - A[2]) / L);
      pb.wall = [base + 0.6, y];
      pb.quad([A[0], base, A[2]], [B[0], base, B[2]], [B[0], y, B[2]], [A[0], y, A[2]], COL.concreto, 0, fora);
      pb.wall = null;
      let [t0, t1] = [0, 1];
      if (i === C.length - 1) {
        // beira da estrada: metade é a entrada (C[5] é a ponta v = 6)
        if (cima > 0) t0 = 0.42;
        else t1 = 0.58;
      }
      const at = (t: number, h: number): V3 => [A[0] + (B[0] - A[0]) * t, y + h, A[2] + (B[2] - A[2]) * t];
      const l = L * (t1 - t0);
      const np = Math.max(1, Math.round(l / 1.9));
      for (let q = 0; q <= np; q++) {
        const [px, , pz] = at(t0 + ((t1 - t0) * q) / np, 0);
        k.caixa('concreto', [0.16, 1.12, 0.16], [px, y, pz], CAIADO, { ang: DECK.ang, colide: false });
      }
      for (const h of [0.45, 0.78, 1.05]) k.haste('liso', at(t0, h), at(t1, h), 0.032, cor('#2f6a4a'));
      const M = at((t0 + t1) / 2, 0);
      b.physics.addStaticBox([l, 1.15, 0.16], [M[0], y + 0.575, M[2]], -Math.atan2(B[2] - A[2], B[0] - A[0]));
    });
    // bancos de concreto virados para a vista e a luneta
    for (const s of [-3.4, 3.4]) {
      k.caixa('concreto', [2, 0.12, 0.5], f.P(1.2, s, y + 0.36), COL.concreto, { ang: DECK.ang, baixo: true });
      for (const q of [-0.75, 0.75]) k.caixa('concreto', [0.16, 0.36, 0.42], f.P(1.2, s + q, y), COL.concretoEscuro, { ang: DECK.ang, colide: false });
    }
    const L0 = f.P(4.7, -1.6, y);
    k.haste('liso', L0, [L0[0], y + 1.15, L0[2]], 0.05, COL.ferro);
    k.haste('liso', f.P(4.35, -1.6, y + 1.18), f.P(5.05, -1.6, y + 1.3), 0.075, cor('#3a5a78'));
    b.physics.addStaticCylinder(0.1, 1.3, [L0[0], y + 0.65, L0[2]]);
    // duas luminárias baixas
    for (const s of [-1, 1]) {
      const p = f.P(-4.9, s * 5.6, y);
      k.haste('liso', p, [p[0], y + 3.4, p[2]], 0.05, COL.ferro);
      k.caixa('liso', [0.34, 0.2, 0.34], [p[0], y + 3.4, p[2]], COL.lampada, { ang: DECK.ang, colide: false, glow: 1 });
      this.lampadas.push({ x: p[0], z: p[2], r: 13, k: 0.8 });
    }
    // a placa fica na entrada, do lado de dentro da curva
    const [tx, , tz] = f.P(-4.6, -2.6 * cima, 0);
    this.b.plane(1.9, 0.7, [f.P(-5.3, -2.6 * cima, 0)[0], y + 0.68, f.P(-5.3, -2.6 * cima, 0)[2]], plaqueTexture(['MIRANTE DA SERRA', '119 metros de altura'], '#2f6a4a', '#fff6d8'), undefined, Math.atan2(-f.ux, -f.uz));
    void [tx, tz];
    this.poe(pb.geometry(), this.city.nearMat, 'mirante da serra', DECK.x, DECK.z, 240);
  }

  /** Torre de antena de treliça, pintada de vermelho e branco. */
  private antena(): void {
    const { x, z } = ANTENA;
    const k = new Kit(this.b.physics);
    const y = this.data.heightAt(x, z);
    const H = 44;
    const N = 12;
    const meia = (h: number) => 1.7 + (0.32 - 1.7) * (h / H) ** 0.8;
    const canto = (i: number, h: number): V3 => {
      const m = meia(h);
      return [x + [m, m, -m, -m][i % 4], y + h, z + [m, -m, -m, m][i % 4]];
    };
    for (let n = 0; n < N; n++) {
      const [a, e] = [(n * H) / N, ((n + 1) * H) / N];
      const c = TORRE[n % 2];
      for (let i = 0; i < 4; i++) {
        k.haste('liso', canto(i, a), canto(i, e), 0.075, c);
        k.haste('liso', canto(i, a), canto(i + 1, e), 0.03, c);
        k.haste('liso', canto(i + 1, a), canto(i, e), 0.03, c);
        k.haste('liso', canto(i, e), canto(i + 1, e), 0.035, c);
      }
    }
    for (let i = 0; i < 4; i++) {
      const p = canto(i, 0);
      k.caixa('concreto', [0.9, 0.9, 0.9], [p[0], y - 0.6, p[2]], COL.concreto);
    }
    this.b.physics.addStaticBox([3.6, 14, 3.6], [x, y + 7, z]);
    // parabólicas e painéis
    for (const [h, a, r] of [[30, 0.5, 0.9], [33.5, 2.2, 0.7], [27, 3.9, 0.75]]) {
      const c: V3 = [x + Math.cos(a) * (meia(h) + 0.35), y + h, z + Math.sin(a) * (meia(h) + 0.35)];
      const fora = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      const lado = new THREE.Vector3(-fora.z, 0, fora.x);
      for (let q = 0; q < 10; q++) {
        const at = (w: number): V3 => [c[0] + lado.x * Math.cos(w) * r + fora.x * 0.22, c[1] + Math.sin(w) * r, c[2] + lado.z * Math.cos(w) * r + fora.z * 0.22];
        const [w0, w1] = [(q / 10) * Math.PI * 2, ((q + 1) / 10) * Math.PI * 2];
        k.pb.mat('liso');
        k.pb.tri(c, at(w0), at(w1), CAIADO, 0, [fora.x, 0, fora.z], 0.85 + 0.15 * Math.sin(w0));
        k.pb.tri(c, at(w0), at(w1), COL.trafo, 0, [-fora.x, 0, -fora.z]);
      }
    }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.4;
      k.caixa('liso', [0.26, 2.1, 0.12], [x + Math.cos(a) * 0.75, y + 39.4, z + Math.sin(a) * 0.75], CAIADO, { ang: a, colide: false, baixo: true });
    }
    k.haste('liso', [x, y + H, z], [x, y + H + 4, z], 0.035, TORRE[1]);
    for (const h of [H + 4.1, H * 0.52]) {
      const lados = h > H ? [[0, 0]] : [[meia(h) + 0.1, 0], [-meia(h) - 0.1, 0]];
      for (const [dx, dz] of lados) {
        k.caixa('liso', [0.24, 0.26, 0.24], [x + dx, y + h, z + dz], VERMELHO, { colide: false, glow: 3, baixo: true });
        this.vermelhas.push(new THREE.Vector3(x + dx, y + h + 0.13, z + dz));
      }
    }
    // cerca em volta e a casinha dos aparelhos
    const c = 4.6;
    const cantos: [number, number][] = [[-c, -c], [c, -c], [c, c], [-c, c]];
    cantos.forEach(([a, e], i) => {
      const [a2, e2] = cantos[(i + 1) % 4];
      for (let q = 0; q < 4; q++) {
        const [px, pz] = [x + a + ((a2 - a) * q) / 4, z + e + ((e2 - e) * q) / 4];
        const py = this.data.heightAt(px, pz);
        k.haste('concreto', [px, py - 0.3, pz], [px, py + 2.1, pz], 0.05, COL.concreto);
        const [qx, qz] = [x + a + ((a2 - a) * (q + 1)) / 4, z + e + ((e2 - e) * (q + 1)) / 4];
        const qy = this.data.heightAt(qx, qz);
        for (const h of [0.3, 0.7, 1.1, 1.5, 1.9]) k.haste('liso', [px, py + h, pz], [qx, qy + h, qz], 0.012, COL.trafo);
      }
      const [mx, mz] = [x + (a + a2) / 2, z + (e + e2) / 2];
      this.b.physics.addStaticBox([Math.abs(a2 - a) + 0.1, 3, Math.abs(e2 - e) + 0.1], [mx, y + 1, mz]);
    });
    k.caixa('reboco', [1.8, 2.1, 1.5], [x - 2.9, this.data.heightAt(x - 2.9, z + 2.6) - 0.1, z + 2.6], cor('#c8c4b6'), { topo: ['laje', COL.concreto] });
    this.poe(k.pb.geometry(), this.city.propMat, 'torre de antena', x, z, 420);
  }

  /** A casinha de quem toma conta da antena e do mirante. */
  private vigia(): void {
    const { x, z, ang } = VIGIA;
    const k = new Kit(this.b.physics);
    const pb = k.pb;
    const f = new Frame(x, z, ang);
    const cs = [[-1.8, -2.2], [1.8, -2.2], [-1.8, 2.2], [1.8, 2.2]].map(([u, v]) => { const p = f.P(u, v, 0); return this.data.heightAt(p[0], p[2]); });
    const y = Math.max(...cs) + 0.18;
    const h = 2.6;
    k.caixa('concreto', [5, y - Math.min(...cs) + 0.4, 4.2], [x, Math.min(...cs) - 0.4, z], COL.concreto, { ang });
    k.caixa('reboco', [4.4, h, 3.6], [x, y, z], PAREDE, { ang });
    // telhado de duas águas com a cumeeira ao longo da frente
    pb.mat('telha');
    const [U, V, alto] = [2.35, 2.6, 0.95];
    for (const s of [-1, 1]) {
      pb.origin(f.P(s * U, 0, 0)[0], y + h - 0.12, f.P(s * U, 0, 0)[2], f.vx, f.vz);
      pb.quad(f.P(s * U, -V, y + h - 0.12), f.P(s * U, V, y + h - 0.12), f.P(0, V, y + h + alto), f.P(0, -V, y + h + alto), TELHA, 0, f.D(s, 0, 2));
      pb.quad(f.P(s * U, -V, y + h - 0.16), f.P(s * U, V, y + h - 0.16), f.P(0, V, y + h + alto - 0.04), f.P(0, -V, y + h + alto - 0.04), MADEIRA, 0, f.D(-s, 0, -2), 0.6);
      pb.mat('reboco');
      pb.tri(f.P(-1.8, s * 2.2, y + h), f.P(1.8, s * 2.2, y + h), f.P(0, s * 2.2, y + h + alto - 0.2), PAREDE, 0, f.D(0, s, 0));
      pb.mat('telha');
    }
    // porta e janela na frente, com a lâmpada por cima
    const folha = (mat: 'porta' | 'janela_grade', v0: number, v1: number, y0: number, y1: number, glow = 0) => {
      pb.mat(mat);
      pb.quad(f.P(1.83, v1, y0), f.P(1.83, v0, y0), f.P(1.83, v0, y1), f.P(1.83, v1, y1), mat === 'porta' ? cor('#3f6a56') : COL.branco, glow, f.D(1, 0, 0));
    };
    folha('porta', -1.3, -0.45, y, y + 2.08);
    folha('janela_grade', 0.35, 1.55, y + 0.95, y + 2.0, 2);
    const p = f.P(1.95, -0.87, y + 2.25);
    k.caixa('liso', [0.16, 0.16, 0.2], p, COL.lampada, { ang, colide: false, glow: 1, baixo: true });
    this.lampadas.push({ x: f.P(2.6, -0.87, 0)[0], z: f.P(2.6, -0.87, 0)[2], r: 8, k: 0.7 });
    // tamborete e botija do lado da porta
    k.caixa('tabua', [0.34, 0.45, 0.34], f.P(2.25, 0.0, y - 0.05), MADEIRA, { ang });
    this.poe(pb.geometry(), this.city.nearMat, 'casa do vigia', x, z, 220);
  }

  update(p: THREE.Vector3): void {
    for (const q of this.malhas) q.m.visible = Math.hypot(q.x - p.x, q.z - p.z) < q.longe;
  }
}
