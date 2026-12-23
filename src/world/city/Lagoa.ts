import * as THREE from 'three';
import type { Builder } from '../Builder';
import { Kit } from '../Kit';
import { muralTexture, plaqueTexture, signTexture } from '../textures';
import type { City } from './City';
import type { Pier } from './CityData';
import type { Lampada } from './luz';
import { COL, cor, type V3 } from './malha';

/**
 * A ilha da Lagoa da Messejana: o restaurante com varanda e telhado de barro, o píer dela e o cais
 * da margem norte. Para a ilha só se vai de barco ou de helicóptero (entram com os veículos): aqui
 * fica pronto o lugar deles pararem. O terreno, os caminhos e as árvores vêm do mapa.
 */

/** Até onde o conjunto aparece (m). */
const LONGE = 300;

const MADEIRA = cor('#8d6a4a');
const MADEIRA_CLARA = cor('#b08a62');
const MADEIRA_ESCURA = cor('#5e432d');
const TELHA = cor('#c0653d');
const PAREDE = cor('#f1e6cc');
const BARRA = cor('#a8502f');
const BRANCO = COL.branco;

export class Lagoa {
  /** Lâmpadas para o mapa de luz da cidade. */
  readonly lampadas: Lampada[] = [];
  private malha: THREE.Mesh | null = null;
  private x = 0;
  private z = 0;

  constructor(b: Builder, city: City) {
    const l = city.data.lagoa;
    if (!l) return;
    const k = new Kit(b.physics);
    this.restaurante(b, k, l.restaurante);
    for (const p of l.pieres) this.pier(b, k, p, city);
    this.x = l.restaurante.x;
    this.z = l.restaurante.z;
    this.malha = new THREE.Mesh(k.pb.geometry()!, city.nearMat);
    this.malha.name = 'cenario';
    this.malha.castShadow = this.malha.receiveShadow = true;
    this.malha.matrixAutoUpdate = false;
    b.scene.add(this.malha);
  }

  update(cam: THREE.Vector3): void {
    if (this.malha) this.malha.visible = Math.hypot(cam.x - this.x, cam.z - this.z) < LONGE;
  }

  private restaurante(b: Builder, k: Kit, r: { nome: string; x: number; z: number; w: number; d: number; varanda: number; y: number }): void {
    const { x, z, w, d, varanda: V, y } = r;
    const pb = k.pb;
    const hw = w / 2;
    const hd = d / 2;
    const PE = 3.1;
    // piso da varanda, um degrau acima do chão, e o degrau da entrada (leste, de onde vem o caminho)
    k.caixa('concreto', [w + 2 * V, 1.2, d + 2 * V], [x, y - 1.2, z], COL.concreto, { topo: ['laje', cor('#d9a37c')] });
    k.caixa('concreto', [0.4, 1.0, 4], [x + hw + V + 0.2, y - 1.16, z], COL.concretoEscuro);

    // paredes com a barra pintada; as portas e janelas são placas um dedo na frente
    pb.wall = [y, y + PE];
    const muro = (lado: '+x' | '-x' | '+z' | '-z', p: number, a0: number, a1: number) => {
      k.parede('reboco', lado, p, a0, a1, y, y + 0.95, BARRA);
      k.parede('reboco', lado, p, a0, a1, y + 0.95, y + PE, PAREDE);
    };
    muro('+x', x + hw, z - hd, z + hd);
    muro('-x', x - hw, z - hd, z + hd);
    muro('+z', z + hd, x - hw, x + hw);
    muro('-z', z - hd, x - hw, x + hw);
    pb.wall = null;
    b.physics.addStaticBox([w, PE + 2, d], [x, y + (PE + 2) / 2, z]);
    const D = 0.03;
    // entrada: porta larga de duas folhas e uma janela de cada lado
    k.parede('porta', '+x', x + hw + D, z - 1.1, z, y, y + 2.3, MADEIRA_CLARA);
    k.parede('porta', '+x', x + hw + D, z, z + 1.1, y, y + 2.3, MADEIRA_CLARA);
    for (const s of [-1, 1]) k.parede('janela_alum', '+x', x + hw + D, z + s * 3.1 - 0.9, z + s * 3.1 + 0.9, y + 0.95, y + 2.25, BRANCO, 2);
    for (let i = 0; i < 4; i++) {
      const cx = x - hw + 2.4 + i * 4.4;
      k.parede('janela_alum', '+z', z + hd + D, cx - 1.1, cx + 1.1, y + 0.95, y + 2.25, BRANCO, 2);
      if (i < 3) k.parede('janela_alum', '-z', z - hd - D, cx + 2.1, cx + 4.3, y + 0.95, y + 2.25, BRANCO, 2);
    }
    // fundos: porta da cozinha, basculante e os botijões de gás
    k.parede('porta', '-x', x - hw - D, z + 1.6, z + 2.5, y, y + 2.1, cor('#7d8d86'));
    k.parede('janela_grade', '-x', x - hw - D, z - 2.4, z - 0.6, y + 1.3, y + 2.2, BRANCO, 2);
    for (const s of [0, 0.6]) k.caixa('liso', [0.42, 0.95, 0.42], [x - hw - 0.4, y, z + 3.2 + s], cor('#7f8f9b'));

    // telhado de barro de quatro águas, com beiral
    const bw = hw + V + 0.6;
    const bd = hd + V + 0.6;
    const beira = y + 2.75;
    const cume = beira + bd * 0.42;
    const mx = bw - bd;
    const P = (px: number, pz: number, py: number): V3 => [x + px, py, z + pz];
    const aguas = (dy: number, mat: 'telha' | 'tabua', c: THREE.Color, s: number) => {
      pb.mat(mat);
      const B = beira + dy;
      const C = cume + dy;
      pb.origin(x, B, z, 1, 0);
      pb.quad(P(-bw, bd, B), P(bw, bd, B), P(mx, 0, C), P(-mx, 0, C), c, 0, [0, s, s * 0.4]);
      pb.quad(P(-bw, -bd, B), P(bw, -bd, B), P(mx, 0, C), P(-mx, 0, C), c, 0, [0, s, -s * 0.4]);
      pb.origin(x, B, z, 0, 1);
      pb.tri(P(bw, -bd, B), P(bw, bd, B), P(mx, 0, C), c, 0, [s * 0.4, s, 0]);
      pb.tri(P(-bw, -bd, B), P(-bw, bd, B), P(-mx, 0, C), c, 0, [-s * 0.4, s, 0]);
    };
    aguas(0, 'telha', TELHA, 1);
    aguas(-0.12, 'tabua', MADEIRA_ESCURA, -1);
    // testeira de madeira em volta e a cumeeira
    k.parede('tabua', '+z', z + bd, x - bw, x + bw, beira - 0.16, beira + 0.02, MADEIRA);
    k.parede('tabua', '-z', z - bd, x - bw, x + bw, beira - 0.16, beira + 0.02, MADEIRA);
    k.parede('tabua', '+x', x + bw, z - bd, z + bd, beira - 0.16, beira + 0.02, MADEIRA);
    k.parede('tabua', '-x', x - bw, z - bd, z + bd, beira - 0.16, beira + 0.02, MADEIRA);
    k.haste('telha', P(-mx, 0, cume + 0.04), P(mx, 0, cume + 0.04), 0.12, TELHA);

    // esteios de carnaúba na beira da varanda, com a viga em cima
    const ex = hw + V - 0.25;
    const ez = hd + V - 0.25;
    const esteio = (px: number, pz: number) => {
      k.haste('tronco', P(px, pz, y), P(px, pz, beira + 0.15), 0.11, COL.troncoPalma);
      b.physics.addStaticBox([0.24, 3, 0.24], [x + px, y + 1.5, z + pz]);
    };
    for (let i = 0; i <= 5; i++) for (const s of [-1, 1]) esteio(-ex + (i * 2 * ex) / 5, s * ez);
    for (const pz of [-ez / 3, ez / 3]) for (const s of [-1, 1]) esteio(s * ex, pz);
    for (const s of [-1, 1]) {
      k.haste('tronco', P(-ex, s * ez, beira + 0.05), P(ex, s * ez, beira + 0.05), 0.08, COL.troncoPalma);
      k.haste('tronco', P(s * ex, -ez, beira + 0.05), P(s * ex, ez, beira + 0.05), 0.08, COL.troncoPalma);
    }
    // guarda-corpo de madeira nos lados da água (a frente fica aberta)
    const guarda = (ax: number, az: number, bx: number, bz: number) => {
      for (const h of [0.45, 0.9]) k.haste('liso', P(ax, az, y + h), P(bx, bz, y + h), 0.035, MADEIRA);
      const dx = Math.abs(bx - ax);
      const dz = Math.abs(bz - az);
      b.physics.addStaticBox([dx || 0.1, 1, dz || 0.1], [x + (ax + bx) / 2, y + 0.5, z + (az + bz) / 2]);
    };
    guarda(-ex, ez, ex, ez);
    guarda(-ex, -ez, ex, -ez);
    guarda(-ex, -ez, -ex, ez);

    // mesas com toalha e quatro cadeiras
    const mesa = (px: number, pz: number, c: THREE.Color) => {
      k.caixa('liso', [0.95, 0.05, 0.95], [x + px, y + 0.72, z + pz], c, { colide: false, baixo: true });
      k.haste('liso', P(px, pz, y), P(px, pz, y + 0.72), 0.05, MADEIRA_ESCURA);
      b.physics.addStaticBox([0.95, 0.8, 0.95], [x + px, y + 0.4, z + pz]);
      for (let q = 0; q < 4; q++) {
        const a = (q * Math.PI) / 2;
        const [cx, cz] = [px + Math.cos(a) * 0.82, pz + Math.sin(a) * 0.82];
        k.caixa('tabua', [0.42, 0.05, 0.42], [x + cx, y + 0.43, z + cz], MADEIRA_CLARA, { ang: a, colide: false, baixo: true });
        k.caixa('tabua', [0.42, 0.95, 0.04], [x + px + Math.cos(a) * 1.03, y, z + pz + Math.sin(a) * 1.03], MADEIRA_CLARA, { ang: a, colide: false });
      }
    };
    const toalha = [cor('#d94f3d'), cor('#f1efe6'), cor('#3f7fae'), cor('#e6b93a')];
    const lado = hd + V / 2;
    for (let i = 0; i < 4; i++) {
      const px = -hw + 1.6 + i * 4.9;
      mesa(px, lado, toalha[i % 4]);
      mesa(px, -lado, toalha[(i + 2) % 4]);
    }
    for (const s of [-1, 1]) mesa(hw + V / 2, s * 4.6, toalha[s + 1]);

    // lâmpadas penduradas na varanda (a luz delas vai no mapa de luz da cidade)
    for (let i = 0; i < 4; i++) {
      for (const s of [-1, 1]) {
        const px = -hw + 1.6 + i * 4.9;
        k.haste('liso', P(px, s * lado, beira - 0.45), P(px, s * lado, beira + 0.5), 0.012, COL.ferro);
        k.caixa('liso', [0.22, 0.16, 0.22], [x + px, beira - 0.6, z + s * lado], COL.lampada, { colide: false, baixo: true, glow: 1 });
      }
      this.lampadas.push({ x: x - hw + 1.6 + i * 4.9, z: z + lado, r: 9, k: 0.7 }, { x: x - hw + 1.6 + i * 4.9, z: z - lado, r: 9, k: 0.7 });
    }
    this.lampadas.push({ x: x + hw + V, z, r: 13, k: 1 });

    // letreiros: um para quem chega pelo píer, outro para quem olha da margem norte
    const placa = signTexture('RESTAURANTE DA ILHA', '#6d3a1f', '#ffe9b8', 'PEIXE FRITO • CAMARÃO • BAIÃO');
    for (const [px, pz, giro] of [
      [bw + 0.05, 0, Math.PI / 2],
      [0, -bd - 0.05, Math.PI],
    ]) {
      b.plane(6, 1.5, [x + px, beira + 0.72, z + pz], placa, undefined, giro);
      const [ux, uz] = [Math.cos(giro), -Math.sin(giro)];
      k.caixa('tabua', [6.2, 1.7, 0.08], [x + px - Math.sin(giro) * 0.06, beira - 0.13, z + pz - Math.cos(giro) * 0.06], MADEIRA_ESCURA, { ang: Math.PI / 2 - giro, colide: false });
      for (const s of [-2.4, 2.4]) k.haste('liso', [x + px + ux * s, beira - 0.1, z + pz + uz * s], [x + px * 0.8 + ux * s, beira + 1.2, z + pz * 0.8 + uz * s], 0.04, MADEIRA_ESCURA);
    }
  }

  /** A barraca de quem aluga os barcos: guarda-sol, mesinha com os coletes e a tábua de preços. */
  private barraca(b: Builder, k: Kit, P: (s: number, t: number, y: number) => V3, h: number, city: City, ang: number): void {
    const { pb } = k;
    const [px, , pz] = P(-2.1, -(h + 3.9), 0);
    const chao = city.data.heightAt(px, pz);
    const Q = (s: number, t: number, y: number) => P(-2.1 + s, -(h + 3.9) + t, chao + y);
    k.haste('liso', Q(0, 0, -0.1), Q(0, 0, 2.55), 0.03, BRANCO);
    const cores = [cor('#d8352a'), cor('#f4efe2')];
    const n = 10;
    pb.mat('liso');
    pb.origin(px, chao + 2, pz, 1, 0);
    for (let i = 0; i < n; i++) {
      const [a, e] = [(i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2];
      const [A, E, C] = [Q(Math.cos(a) * 1.5, Math.sin(a) * 1.5, 2.12), Q(Math.cos(e) * 1.5, Math.sin(e) * 1.5, 2.12), Q(0, 0, 2.6)];
      pb.tri(A, E, C, cores[i % 2], 0, [0, 1, 0]);
      const f = (q: V3): V3 => [q[0], q[1] - 0.02, q[2]];
      pb.tri(f(A), f(E), f(C), cores[i % 2], 0, [0, -1, 0], 0.7);
      const m = (q: V3): V3 => [q[0], q[1] - 0.16, q[2]];
      pb.quad(m(A), m(E), E, A, cores[(i + 1) % 2], 0, [Math.cos(a), 0, Math.sin(a)]);
      pb.quad(m(A), m(E), E, A, cores[(i + 1) % 2], 0, [-Math.cos(a), 0, -Math.sin(a)], 0.7);
    }
    const caixa = (tam: [number, number, number], s: number, t: number, y: number, c: THREE.Color, colide = false) => {
      const q = Q(s, t, y);
      k.caixa('tabua', tam, q, c, { ang, colide, baixo: true });
    };
    // mesinha com os coletes salva-vidas em cima
    caixa([1.1, 0.05, 0.6], 0.5, 0, 0.7, MADEIRA_CLARA);
    for (const [s, t] of [[0.28, -0.48], [0.72, -0.48], [0.28, 0.48], [0.72, 0.48]]) k.haste('liso', Q(s, t, 0), Q(s, t, 0.7), 0.025, MADEIRA_ESCURA);
    b.physics.addStaticBox([1.1, 0.8, 0.6], [Q(0.5, 0, 0)[0], chao + 0.4, Q(0.5, 0, 0)[2]], Math.PI / 2 - ang);
    for (let i = 0; i < 3; i++) k.caixa('liso', [0.32, 0.09, 0.42], Q(0.5, -0.2 + i * 0.03, 0.75 + i * 0.09), cor(i % 2 ? '#f2b21a' : '#f0641e'), { ang, colide: false });
    k.caixa('liso', [0.2, 0.12, 0.14], Q(0.5, 0.32, 0.75), cor('#3a7a4a'), { ang, colide: false });
    // remos encostados e a tábua de preços
    for (const t of [-1.25, -1.4]) {
      k.haste('liso', Q(0.9, t, 0), Q(0.7, t * 0.9, 1.9), 0.022, MADEIRA_CLARA);
      k.caixa('liso', [0.16, 0.5, 0.03], Q(0.72, t * 0.9, 1.75), cor('#1f6db0'), { ang, colide: false });
    }
    const placa = plaqueTexture(['ALUGUEL DE BARCOS', '3 horas:', 'Pedalinho  R$ 3,00', 'Barquinho  R$ 4,00', 'Jet ski  R$ 12,00', 'Lancha  R$ 15,00'], '#f4e7c3', '#1c3f6e');
    const [tx, , tz] = Q(-0.62, 0.05, 0);
    b.plane(1.05, 0.8, [tx, chao + 1.42, tz], placa, undefined, Math.atan2(-(P(1, 0, 0)[0] - P(0, 0, 0)[0]), -(P(1, 0, 0)[2] - P(0, 0, 0)[2])));
    caixa([1.13, 0.88, 0.04], -0.56, 0.05, 0.98, MADEIRA_ESCURA);
    for (const t of [-0.5, 0.6]) k.haste('liso', Q(-0.55, t, 0), Q(-0.55, t, 1.9), 0.025, MADEIRA_ESCURA);
  }

  /** Estrado de tábuas sobre estacas, com a ponta em T onde os barcos vão encostar. */
  private pier(b: Builder, k: Kit, p: Pier, city: City): void {
    const { x, z, dx, dz, comp, larg, teLarg, teComp, y } = p;
    const pb = k.pb;
    const [nx, nz] = [-dz, dx];
    /** Ponto a `s` metros do começo e `t` para o lado. */
    const P = (s: number, t: number, yy: number): V3 => [x + dx * s + nx * t, yy, z + dz * s + nz * t];
    const ang = Math.atan2(dz, dx);
    const estrado = (s0: number, s1: number, t: number) => {
      pb.mat('tabua');
      pb.origin(x, y, z, nx, nz);
      // em pedaços: cada um com o tom das suas tábuas
      const n = Math.max(1, Math.round((s1 - s0) / 4));
      for (let i = 0; i < n; i++) {
        const a = s0 + ((s1 - s0) * i) / n;
        const e = s0 + ((s1 - s0) * (i + 1)) / n;
        const c = MADEIRA_CLARA.clone().multiplyScalar(0.92 + ((i * 7) % 5) * 0.04);
        pb.quad(P(a, -t, y), P(a, t, y), P(e, t, y), P(e, -t, y), c, 0, [0, 1, 0]);
      }
      // longarinas em volta
      const by = y - 0.24;
      const lado = (q: V3, r: V3, ox: number, oz: number) => {
        pb.origin(q[0], by, q[2], 1, 0);
        pb.quad([q[0], by, q[2]], [r[0], by, r[2]], [r[0], y, r[2]], [q[0], y, q[2]], MADEIRA, 0, [ox, 0, oz], 0.85);
      };
      lado(P(s0, t, y), P(s1, t, y), nx, nz);
      lado(P(s0, -t, y), P(s1, -t, y), -nx, -nz);
      lado(P(s1, -t, y), P(s1, t, y), dx, dz);
      lado(P(s0, -t, y), P(s0, t, y), -dx, -dz);
      const [cx, , cz] = P((s0 + s1) / 2, 0, 0);
      b.physics.addStaticBox([s1 - s0, 0.24, t * 2], [cx, y - 0.12, cz], -ang);
    };
    const T0 = comp - teComp / 2;
    const T1 = comp + teComp / 2;
    const h = larg / 2;
    const H = teLarg / 2;
    estrado(0, T0, h);
    estrado(T0, T1, H);

    // estacas: do fundo até acima do estrado
    const estaca = (s: number, t: number, alto: number, r = 0.1) => {
      const [px, , pz] = P(s, t, 0);
      const fundo = city.data.heightAt(px, pz) - 0.3;
      k.haste('tronco', [px, fundo, pz], [px, y + alto, pz], r, MADEIRA_ESCURA);
    };
    const n = Math.max(2, Math.round(T0 / 3.4));
    for (let i = 0; i <= n; i++) for (const s of [-1, 1]) estaca(0.2 + ((T0 - 0.4) * i) / n, s * (h + 0.06), 0.95);
    // corrimão dos dois lados do caminho
    for (const s of [-1, 1]) {
      const t = s * (h + 0.06);
      for (const a of [0.5, 0.92]) k.haste('liso', P(0.2, t, y + a), P(T0 - 0.2, t, y + a), 0.035, MADEIRA);
      const [cx, , cz] = P(T0 / 2, t, 0);
      b.physics.addStaticBox([T0 - 0.4, 0.95, 0.1], [cx, y + 0.475, cz], -ang);
    }
    // na ponta, cabeços para amarrar os barcos e um poste em cada canto de dentro
    const m = Math.max(2, Math.round(teLarg / 3.6));
    for (let i = 0; i <= m; i++) {
      const t = -H + 0.25 + ((2 * H - 0.5) * i) / m;
      estaca(T1 + 0.02, t, 0.5, 0.13);
      if (Math.abs(t) > h + 0.5) estaca(T0 - 0.02, t, 0.3, 0.1);
    }
    for (const s of [-1, 1]) {
      const t = s * (H - 0.5);
      const pe = P(T0 + 0.35, t, y);
      k.haste('liso', pe, [pe[0], y + 3.1, pe[2]], 0.05, COL.ferro);
      k.haste('liso', [pe[0], y + 3.05, pe[2]], P(T0 + 1.1, t, y + 3.12), 0.03, COL.ferro);
      const l = P(T0 + 1.15, t, 0);
      k.caixa('liso', [0.24, 0.14, 0.44], [l[0], y + 3.0, l[2]], COL.lampada, { ang, colide: false, baixo: true, glow: 1 });
      this.lampadas.push({ x: l[0], z: l[2], r: 13, k: 1 });
    }
    if (p.id === 'cais') {
      // (o cais já tem a placa grande da cidade na entrada)
      this.barraca(b, k, P, h, city, ang);
      return;
    }
    // placa na entrada, virada para quem chega por terra
    const [ex, , ez] = P(-0.4, h + 0.9, 0);
    const chao = city.data.heightAt(ex, ez);
    for (const t of [h + 0.15, h + 1.65]) {
      const [px, , pz] = P(-0.4, t, 0);
      k.haste('tronco', [px, chao - 0.2, pz], [px, chao + 2.1, pz], 0.05, MADEIRA_ESCURA);
    }
    const [tx, , tz] = P(-0.48, h + 0.9, 0);
    b.plane(1.7, 0.6, [tx, chao + 1.7, tz], muralTexture('#7a4a2a', p.nome.toUpperCase(), '#ffe9b8'), undefined, Math.atan2(-dx, -dz));
    k.caixa('tabua', [1.8, 0.7, 0.05], [ex, chao + 1.35, ez], MADEIRA, { ang, colide: false });
  }
}
