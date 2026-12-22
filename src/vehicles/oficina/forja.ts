import * as THREE from 'three';
import { type V2, type V3, cruz, entre, menos, passos, ponto, soma, tam, une, vezes } from './conta';
import { FIGURA, type NomeFigura } from './figuras';

/** Acabamento de uma peça. */
export interface Tinta {
  cor: string;
  /** 0 = tinta, borracha, pano; 1 = metal. */
  metal?: number;
  /** 0 = espelho; 1 = fosco. */
  rug?: number;
  /** Quanto a cor do veículo tinge esta peça (0 a 1). */
  lataria?: number;
}

/**
 * Versões de cada veículo: 0 = de perto no computador, 1 = de perto no celular, 2 = a meia
 * distância, 3 = de longe (e na sombra).
 */
export type Nivel = 0 | 1 | 2 | 3;
export const CAPRICHO = [1, 0.55, 0.8, 1];

interface OpSuperficie {
  /** Vira o lado de fora. */
  vira?: boolean;
  /** Figura colada na peça inteira (u, v de 0 a 1). */
  figura?: NomeFigura;
  /** Quanto afastar da superfície (m). */
  afasta?: number;
  /** Direção da primeira e da última fileira, quando elas se fecham numa ponta. */
  pontas?: [V3, V3];
}

const COR = new THREE.Color();
const NM = new THREE.Matrix3();
const W = new THREE.Vector3();

/**
 * Bancada onde as peças são feitas: junta pontos, triângulos e acabamentos numa malha só. Cada
 * ponto guarda a cor, o acabamento e de qual peça que se mexe ele é (0 = corpo).
 */
export class Forja {
  private p: number[] = [];
  private n: number[] = [];
  private c: number[] = [];
  private a: number[] = [];
  private t: number[] = [];
  private z: number[] = [];
  private i: number[] = [];
  private cor: V3 = [1, 1, 1];
  private metal = 0;
  private rug = 0.5;
  private lataria = 0;
  private opaco = 1;
  private m = new THREE.Matrix4();
  /** Peça que se mexe (roda, guidão...) dos próximos pontos. */
  peca = 0;
  /** Luz própria dos próximos pontos: 0 não acende, 1 letreiro, 2 e 3 as duas turmas da sirene. */
  luz = 0;
  /** Capricho das curvas (1 = todo; menos que 1 = menos gomos nas peças roliças e caixas de quina viva). */
  capricho = 1;
  private gomos(n: number, min: number): number {
    return this.capricho >= 1 ? n : Math.max(Math.min(n, min), Math.round(n * this.capricho));
  }

  get pontos(): number {
    return this.p.length / 3;
  }
  get triangulos(): number {
    return this.i.length / 3;
  }

  /** Acabamento das próximas peças. */
  tinta(t: Tinta, opaco = 1): this {
    COR.set(t.cor);
    this.cor = [COR.r, COR.g, COR.b];
    this.metal = t.metal ?? 0;
    this.rug = t.rug ?? 0.5;
    this.lataria = t.lataria ?? 0;
    this.opaco = opaco;
    return this;
  }

  /** Tudo que `fn` fizer sai deslocado e girado. */
  em(pos: V3, giro: V3, fn: () => void, escala: number | V3 = 1): void {
    const antes = this.m.clone();
    const s = typeof escala === 'number' ? new THREE.Vector3(escala, escala, escala) : new THREE.Vector3(...escala);
    this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...giro, 'YXZ')), s));
    fn();
    this.m.copy(antes);
  }

  /** Tudo que `fn` fizer sai também do outro lado, como num espelho. `pecas` troca a peça que se mexe. */
  dosDois(fn: () => void, pecas: Record<number, number> = {}): void {
    const v0 = this.pontos;
    const i0 = this.i.length;
    fn();
    const v1 = this.pontos;
    const i1 = this.i.length;
    for (let v = v0; v < v1; v++) {
      const [q, w] = [v * 3, v * 4];
      this.p.push(-this.p[q], this.p[q + 1], this.p[q + 2]);
      this.n.push(-this.n[q], this.n[q + 1], this.n[q + 2]);
      this.c.push(this.c[w], this.c[w + 1], this.c[w + 2], this.c[w + 3]);
      const pc = this.a[w + 3];
      this.a.push(this.a[w], this.a[w + 1], this.a[w + 2], pecas[pc] ?? pc);
      this.t.push(this.t[v * 2], this.t[v * 2 + 1]);
      this.z.push(this.z[v]);
    }
    for (let k = i0; k < i1; k += 3) this.i.push(this.i[k] + v1 - v0, this.i[k + 2] + v1 - v0, this.i[k + 1] + v1 - v0);
  }

  /** Tudo que `fn` fizer sai só do outro lado (sem cópia), como num espelho. */
  outroLado(fn: () => void, pecas: Record<number, number> = {}): void {
    const v0 = this.pontos;
    const i0 = this.i.length;
    fn();
    for (let v = v0; v < this.pontos; v++) {
      this.p[v * 3] *= -1;
      this.n[v * 3] *= -1;
      const w = v * 4 + 3;
      this.a[w] = pecas[this.a[w]] ?? this.a[w];
    }
    for (let k = i0; k < this.i.length; k += 3) [this.i[k + 1], this.i[k + 2]] = [this.i[k + 2], this.i[k + 1]];
  }

  /** Põe um ponto e devolve o número dele. */
  v(p: V3, n: V3, uv: V2 = LISO, k = 1): number {
    W.set(...p).applyMatrix4(this.m);
    this.p.push(W.x, W.y, W.z);
    NM.getNormalMatrix(this.m);
    W.set(...n).applyMatrix3(NM).normalize();
    this.n.push(W.x, W.y, W.z);
    this.c.push(this.cor[0] * k, this.cor[1] * k, this.cor[2] * k, this.opaco);
    this.a.push(this.metal, this.rug, this.lataria, this.peca);
    this.t.push(uv[0], uv[1]);
    this.z.push(this.luz);
    return this.pontos - 1;
  }

  tri(a: number, b: number, c: number): void {
    this.i.push(a, b, c);
  }
  quad(a: number, b: number, c: number, d: number): void {
    this.i.push(a, b, c, a, c, d);
  }

  /** Escurece os pontos (cantos onde a claridade não chega): `f` recebe lugar e direção e devolve de 0 a 1. */
  sombreia(f: (p: V3, n: V3, peca: number) => number, desde = 0): void {
    for (let v = desde; v < this.pontos; v++) {
      const q = v * 3;
      this.c[v * 4 + 3] *= entre(f([this.p[q], this.p[q + 1], this.p[q + 2]], [this.n[q], this.n[q + 1], this.n[q + 2]], this.a[v * 4 + 3]), 0, 1);
    }
  }

  // ------------------------------------------------------------------ peças

  /** Chapa curva: `fn(u, v)` dá o lugar de cada ponto. O lado de fora é o de du × dv. */
  superficie(us: number[], vs: number[], fn: (u: number, v: number) => V3, o: OpSuperficie = {}): void {
    const e = 1e-3;
    const s = o.vira ? -1 : 1;
    const reg = o.figura ? FIGURA[o.figura] : null;
    const [u0, u1] = [us[0], us[us.length - 1]];
    const [v0, v1] = [vs[0], vs[vs.length - 1]];
    const [eu, ev] = [(u1 - u0) * e, (v1 - v0) * e];
    const ids: number[] = [];
    for (const u of us) {
      for (const v of vs) {
        const P = fn(u, v);
        let N = une(cruz(menos(fn(u + eu, v), fn(u - eu, v)), menos(fn(u, v + ev), fn(u, v - ev))));
        if (!Number.isFinite(N[0]) || tam(N) < 0.5) {
          // ponta onde os pontos se juntam: olha um pouco para dentro
          const uu = u + (u0 + u1 - 2 * u) * 0.02;
          const vv = v + (v0 + v1 - 2 * v) * 0.02;
          N = une(cruz(menos(fn(uu + eu, vv), fn(uu - eu, vv)), menos(fn(uu, vv + ev), fn(uu, vv - ev))));
        }
        N = o.pontas && u === u0 ? o.pontas[0] : o.pontas && u === u1 ? o.pontas[1] : vezes(N, s);
        const uv: V2 = reg ? [reg[0] + ((u - u0) / (u1 - u0)) * (reg[2] - reg[0]), reg[1] + ((v - v0) / (v1 - v0)) * (reg[3] - reg[1])] : LISO;
        ids.push(this.v(o.afasta ? soma(P, N, o.afasta) : P, N, uv));
      }
    }
    const m = vs.length;
    for (let i = 0; i + 1 < us.length; i++) {
      for (let j = 0; j + 1 < m; j++) {
        const [a, b, c, d] = [ids[i * m + j], ids[(i + 1) * m + j], ids[(i + 1) * m + j + 1], ids[i * m + j + 1]];
        if (o.vira) this.quad(a, d, c, b);
        else this.quad(a, b, c, d);
      }
    }
  }

  /**
   * Leva um perfil (lista de [lado, altura]) ao longo de um caminho. `cima` é a direção da altura
   * em cada ponto; o lado é caminho × cima. Cantos vivos do perfil ficam vivos.
   */
  varre(cam: V3[], cima: V3[] | V3, perfil: V2[], o: { fecha?: boolean; anel?: boolean; tampas?: boolean; escala?: (s: number) => number } = {}): void {
    const n = cam.length;
    const pf = facetas(perfil, o.anel ?? false);
    const quadros = cam.map((p, i) => {
      const a = cam[o.fecha ? (i + n - 1) % n : Math.max(0, i - 1)];
      const b = cam[o.fecha ? (i + 1) % n : Math.min(n - 1, i + 1)];
      const T = une(menos(b, a));
      let U = (Array.isArray(cima[0]) ? (cima as V3[])[i] : (cima as V3)) as V3;
      U = une(soma(U, T, -ponto(U, T)));
      return { p, T, U, L: cruz(T, U), k: o.escala ? o.escala(i / (n - 1)) : 1 };
    });
    for (const [a, b] of pf) {
      const ids = quadros.map((q) => [a, b].map(({ p, n: nn }) => this.v(soma(soma(q.p, q.L, p[0] * q.k), q.U, p[1] * q.k), soma(vezes(q.L, nn[0]), q.U, nn[1]))));
      for (let i = 0; i + (o.fecha ? 0 : 1) < n; i++) {
        const [r, s] = [ids[i], ids[(i + 1) % n]];
        this.quad(r[0], r[1], s[1], s[0]);
      }
    }
    if (o.tampas && !o.fecha) {
      for (const [q, s] of [[quadros[0], -1], [quadros[n - 1], 1]] as const) {
        const N = vezes(q.T, s);
        const ids = perfil.map((p) => this.v(soma(soma(q.p, q.L, p[0] * q.k), q.U, p[1] * q.k), N));
        for (let k = 1; k + 1 < ids.length; k++) this.tri(ids[0], ids[s > 0 ? k : k + 1], ids[s > 0 ? k + 1 : k]);
      }
    }
  }

  /** Cano ao longo dos pontos. `r` pode mudar no caminho (0 a 1). */
  tubo(cam: V3[], r: number | ((s: number) => number), lados = 8, o: { fecha?: boolean; tampas?: boolean } = {}): void {
    lados = this.gomos(lados, 4);
    const n = cam.length;
    const tang = cam.map((_, i) => une(menos(cam[o.fecha ? (i + 1) % n : Math.min(n - 1, i + 1)], cam[o.fecha ? (i + n - 1) % n : Math.max(0, i - 1)])));
    // o "lado" acompanha a curva sem torcer
    let U: V3 = Math.abs(tang[0][1]) < 0.8 ? [0, 1, 0] : [1, 0, 0];
    const ids: number[][] = [];
    for (let i = 0; i < n; i++) {
      const T = tang[i];
      U = une(soma(U, T, -ponto(U, T)));
      const L = cruz(T, U);
      const ra = typeof r === 'number' ? r : r(i / (n - 1));
      ids.push(
        Array.from({ length: lados + 1 }, (_, k) => {
          const g = (k / lados) * Math.PI * 2;
          const N = soma(vezes(L, Math.cos(g)), U, Math.sin(g));
          return this.v(soma(cam[i], N, ra), N);
        }),
      );
    }
    for (let i = 0; i + (o.fecha ? 0 : 1) < n; i++) {
      const [a, b] = [ids[i], ids[(i + 1) % n]];
      for (let k = 0; k < lados; k++) this.quad(a[k], b[k], b[k + 1], a[k + 1]);
    }
    if (o.tampas && !o.fecha) {
      for (const [i, s] of [[0, -1], [n - 1, 1]] as const) {
        const N = vezes(tang[i], s);
        const ra = typeof r === 'number' ? r : r(i / (n - 1));
        U = une(soma([0.3, 0.9, 0.2], tang[i], -ponto([0.3, 0.9, 0.2], tang[i])));
        const L = cruz(tang[i], U);
        const c = Array.from({ length: lados }, (_, k) => {
          const g = (k / lados) * Math.PI * 2;
          return this.v(soma(soma(cam[i], L, Math.cos(g) * ra), U, Math.sin(g) * ra), N);
        });
        for (let k = 1; k + 1 < lados; k++) this.tri(c[0], c[s > 0 ? k + 1 : k], c[s > 0 ? k : k + 1]);
      }
    }
  }

  /**
   * Peça torneada em volta do eixo x. O perfil é uma lista de [raio, x]; visto de fora, vai da
   * borda para o meio (o lado de fora fica para +x). Com `figura`, ela se repete `vezesFig` por volta.
   */
  torno(perfil: V2[], seg: number, o: { figura?: NomeFigura; vira?: boolean; de?: number; ate?: number } = {}): void {
    seg = this.gomos(seg, 8);
    const de = o.de ?? 0;
    const ate = o.ate ?? Math.PI * 2;
    const reg = o.figura ? FIGURA[o.figura] : null;
    const s = o.vira ? 1 : -1;
    // comprimento do perfil, para a figura não esticar
    let tot = 0;
    const pf = facetas(perfil, false).map(([a, b]) => {
      const l = Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1]);
      tot += l;
      return { a, b, i: tot - l, f: tot };
    });
    for (const { a, b, i, f } of pf) {
      for (let k = 0; k < seg; k++) {
        const g0 = de + ((ate - de) * k) / seg;
        const g1 = de + ((ate - de) * (k + 1)) / seg;
        const q = ([
          [a, g0, i, 0],
          [a, g1, i, 1],
          [b, g1, f, 1],
          [b, g0, f, 0],
        ] as const).map(([e, g, w, u]) => {
          // (n do perfil: x é a direção do raio, y é a do eixo)
          const N: V3 = [e.n[1] * s, e.n[0] * Math.cos(g) * s, e.n[0] * Math.sin(g) * s];
          return this.v([e.p[1], e.p[0] * Math.cos(g), e.p[0] * Math.sin(g)], N, reg ? [reg[0] + (reg[2] - reg[0]) * u, reg[1] + (reg[3] - reg[1]) * (w / tot)] : LISO);
        });
        if (o.vira) this.quad(q[0], q[3], q[2], q[1]);
        else this.quad(q[0], q[1], q[2], q[3]);
      }
    }
  }

  /** Caixa de cantos arredondados, com o centro na origem. */
  caixa(w: number, h: number, d: number, r = 0.01, seg = 1, figuraFrente?: NomeFigura): void {
    const meia: V3 = [w / 2, h / 2, d / 2];
    r = this.capricho < 1 && r < 0.03 ? 0 : Math.min(r, ...meia.map((q) => q * 0.98));
    const eixo = (m: number): number[] => {
      if (!r) return [-m, m];
      const arco = Array.from({ length: seg }, (_, k) => Math.tan((Math.PI / 4) * (1 - k / seg)) * r);
      return [...arco.map((a) => -m + r - a), -m + r, m - r, ...arco.reverse().map((a) => m - r + a)];
    };
    for (let e = 0; e < 3; e++) {
      const [a, b] = [(e + 1) % 3, (e + 2) % 3];
      const [la, lb] = [eixo(meia[a]), eixo(meia[b])];
      for (const s of [1, -1]) {
        const fig = figuraFrente && e === 2 && s === 1 ? FIGURA[figuraFrente] : null;
        const ids: number[] = [];
        for (const pa of la) {
          for (const pb of lb) {
            const P: V3 = [0, 0, 0];
            P[e] = s * meia[e];
            P[a] = pa;
            P[b] = pb;
            const I = P.map((q, k) => entre(q, -meia[k] + r, meia[k] - r)) as V3;
            const N: V3 = r ? une(menos(P, I)) : [0, 1, 2].map((k) => (k === e ? s : 0)) as V3;
            ids.push(this.v(soma(I, N, r), N, fig ? [fig[0] + (fig[2] - fig[0]) * (pa / w + 0.5), fig[1] + (fig[3] - fig[1]) * (pb / h + 0.5)] : LISO));
          }
        }
        const m = lb.length;
        for (let i = 0; i + 1 < la.length; i++) {
          for (let j = 0; j + 1 < m; j++) {
            const q = [ids[i * m + j], ids[(i + 1) * m + j], ids[(i + 1) * m + j + 1], ids[i * m + j + 1]];
            if (s > 0) this.quad(q[0], q[1], q[2], q[3]);
            else this.quad(q[0], q[3], q[2], q[1]);
          }
        }
      }
    }
  }

  /** Chapa recortada: contorno no plano (x, y), grossa em z, com a quina quebrada. */
  chapa(cont: V2[], grossura: number, quina = 0, figura?: NomeFigura): void {
    if (THREE.ShapeUtils.area(cont.map((q) => new THREE.Vector2(...q))) < 0) cont = [...cont].reverse();
    const n = cont.length;
    const fora = cont.map((_, i) => {
      const a = cont[(i + n - 1) % n];
      const b = cont[(i + 1) % n];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l] as V2;
    });
    const xs = cont.map((q) => q[0]);
    const ys = cont.map((q) => q[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const reg = figura ? FIGURA[figura] : null;
    const dentro = cont.map((q, i) => [q[0] - fora[i][0] * quina, q[1] - fora[i][1] * quina] as V2);
    const tris = THREE.ShapeUtils.triangulateShape(dentro.map((q) => new THREE.Vector2(...q)), []);
    const h = grossura / 2;
    for (const s of [1, -1]) {
      const ids = dentro.map((q) => this.v([q[0], q[1], s * h], [0, 0, s], reg && s > 0 ? [reg[0] + ((q[0] - x0) / (x1 - x0)) * (reg[2] - reg[0]), reg[1] + ((q[1] - y0) / (y1 - y0)) * (reg[3] - reg[1])] : LISO));
      for (const [a, b, c] of tris) this.tri(ids[a], ids[s > 0 ? b : c], ids[s > 0 ? c : b]);
    }
    const anel = (pa: V2[], za: number, pb: V2[], zb: number, nz: number) => {
      const N = fora.map((f) => une([f[0], f[1], nz]));
      const A = pa.map((q, i) => this.v([q[0], q[1], za], N[i]));
      const B = pb.map((q, i) => this.v([q[0], q[1], zb], N[i]));
      for (let i = 0; i < n; i++) this.quad(A[i], A[(i + 1) % n], B[(i + 1) % n], B[i]);
    };
    if (quina > 0) {
      anel(cont, h - quina, dentro, h, 0.8);
      anel(dentro, -h, cont, -h + quina, -0.8);
    }
    anel(cont, -h + quina, cont, h - quina, 0);
  }

  /** Retângulo com uma figura (placa, relógio, letreiro), de frente para `n`, com `cima` para cima. `espelhado` = para ler no retrovisor. */
  adesivo(centro: V3, w: number, h: number, n: V3, cima: V3, figura: NomeFigura, espelhado = false): void {
    const N = une(n);
    const X = une(cruz(cima, N));
    const Y = cruz(N, X);
    const g = FIGURA[figura];
    const ids = ([
      [-1, -1, g[0], g[1]],
      [1, -1, g[2], g[1]],
      [1, 1, g[2], g[3]],
      [-1, 1, g[0], g[3]],
    ] as const).map(([a, b, u, v]) => this.v(soma(soma(centro, X, ((espelhado ? -a : a) * w) / 2), Y, (b * h) / 2), N, [u, v]));
    if (espelhado) this.quad(ids[0], ids[3], ids[2], ids[1]);
    else this.quad(ids[0], ids[1], ids[2], ids[3]);
  }

  /** Disco de frente para +z (vidro de relógio, fundo de farol), abaulado para fora em `sai` metros. */
  disco(r: number, seg: number, figura?: NomeFigura, sai = 0): void {
    seg = this.gomos(seg, 8);
    const g = figura ? FIGURA[figura] : null;
    const uv = (x: number, y: number): V2 => (g ? [g[0] + (g[2] - g[0]) * (x / 2 + 0.5), g[1] + (g[3] - g[1]) * (y / 2 + 0.5)] : LISO);
    const aneis = sai ? [0.5, 1] : [1];
    const meio = this.v([0, 0, sai], [0, 0, 1], uv(0, 0));
    let antes: number[] = [];
    for (const k of aneis) {
      const anel = Array.from({ length: seg + 1 }, (_, i) => {
        const a = (i / seg) * Math.PI * 2;
        const [x, y] = [Math.cos(a) * k, Math.sin(a) * k];
        return this.v([x * r, y * r, sai * (1 - k * k)], une([x * sai * 2, y * sai * 2, r]), uv(x, y));
      });
      for (let i = 0; i < seg; i++) {
        if (antes.length) this.quad(antes[i], anel[i], anel[i + 1], antes[i + 1]);
        else this.tri(meio, anel[i], anel[i + 1]);
      }
      antes = anel;
    }
  }

  /** Bola (ou ovo, com raios diferentes). */
  bola(c: V3, r: number | V3, seg = 12, aneis = 8, de = 0, ate = Math.PI): void {
    const [rx, ry, rz] = typeof r === 'number' ? [r, r, r] : r;
    seg = this.gomos(seg, 6);
    aneis = this.gomos(aneis, 2);
    const ids = passos(aneis, de, ate).map((t) =>
      passos(seg, 0, Math.PI * 2).map((g) => {
        const q: V3 = [Math.sin(t) * Math.cos(g), Math.cos(t), Math.sin(t) * Math.sin(g)];
        return this.v([c[0] + q[0] * rx, c[1] + q[1] * ry, c[2] + q[2] * rz], une([q[0] / rx, q[1] / ry, q[2] / rz]));
      }),
    );
    for (let i = 0; i < aneis; i++) for (let k = 0; k < seg; k++) this.quad(ids[i][k], ids[i][k + 1], ids[i + 1][k + 1], ids[i + 1][k]);
  }

  /** A malha pronta para a placa de vídeo. */
  pronta(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    const n = this.pontos;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    const nn = new Int16Array(n * 4);
    for (let v = 0; v < n; v++) for (let e = 0; e < 3; e++) nn[v * 4 + e] = entre(this.n[v * 3 + e], -1, 1) * 32767;
    g.setAttribute('normal', new THREE.BufferAttribute(nn, 4, true));
    const c = new Uint16Array(n * 4);
    for (let v = 0; v < n * 4; v++) c[v] = entre(this.c[v], 0, 1) * 65535;
    g.setAttribute('color', new THREE.BufferAttribute(c, 4, true));
    const a = new Uint8Array(n * 4);
    for (let v = 0; v < n * 4; v += 4) {
      a[v] = this.a[v] * 255;
      a[v + 1] = this.a[v + 1] * 255;
      a[v + 2] = this.a[v + 2] * 255;
      // (a peça e a luz dela dividem o mesmo número)
      a[v + 3] = this.a[v + 3] + this.z[v / 4] * 16;
    }
    g.setAttribute('acab', new THREE.BufferAttribute(a, 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.t), 2));
    g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(this.i) : new Uint32Array(this.i), 1));
    g.computeBoundingSphere();
    return g;
  }
}

/** Pontinho branco da folha de figuras: peça sem desenho. */
export const LISO: V2 = [FIGURA.liso[0], FIGURA.liso[1]];

interface Quina {
  p: V2;
  n: V2;
}

/** Os trechos de um perfil com a direção de cada ponta: curva macia some a emenda, canto vivo aparece. */
function facetas(perfil: V2[], anel: boolean): [Quina, Quina][] {
  const n = perfil.length;
  const m = anel ? n : n - 1;
  const dir = Array.from({ length: m }, (_, i) => {
    const a = perfil[i];
    const b = perfil[(i + 1) % n];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] as V2;
  });
  const junta = (i: number, j: number, eu: V2): V2 => {
    if (i < 0 || j >= m) {
      if (!anel) return eu;
      i = (i + m) % m;
      j %= m;
    }
    const [a, b] = [dir[i], dir[j]];
    if (a[0] * b[0] + a[1] * b[1] < 0.72) return eu;
    const l = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1;
    return [(a[0] + b[0]) / l, (a[1] + b[1]) / l];
  };
  return dir.map((d, i) => [
    { p: perfil[i], n: junta(i - 1, i, d) },
    { p: perfil[(i + 1) % n], n: junta(i, i + 1, d) },
  ]);
}
