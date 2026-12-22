import { type V2, type V3, cruz, curva1, entre, menos, passos, soma, tam, une, vezes } from './conta';
import type { Forja } from './forja';

/** De onde se olha para riscar na chapa: de lado (z, y), de frente ou de trás (x, y), de cima (x, z). */
export type Vista = 'lado' | 'frente' | 'cima';
const EIXO: Record<Vista, [0 | 1 | 2, 0 | 1 | 2]> = { lado: [2, 1], frente: [0, 1], cima: [0, 2] };

/** Janela, tampa ou recorte: contorno (sem reentrâncias) riscado de uma vista. */
export interface Recorte {
  /** `malha`: riscado na própria chapa, com o contorno em (costela, linha). */
  vista: Vista | 'malha';
  cont: V2[];
  /** Trecho da chapa onde ele vale (u0, u1, v0, v1): a mesma vista pega a frente e a traseira. */
  onde: [number, number, number, number];
}

export interface Pt {
  u: number;
  v: number;
}

/**
 * Chapa inteira de uma carroceria, feita a partir de uma tabela de pontos: `costelas[i][j]`, com i
 * da frente para trás e j do meio do carro para o lado. A chapa passa macia por todos eles. Serve
 * para meio carro; a outra metade é o espelho.
 */
export class Lataria {
  readonly tu: number[];
  readonly tv: number[];

  constructor(
    private costelas: V3[][],
    /** Repuxo: muda o lugar de um ponto (o bojo do farol, por exemplo). */
    private repuxa: ((p: V3) => V3) | null = null,
  ) {
    const m = costelas.length;
    const k = costelas[0].length;
    const media = (n: number, d: (i: number) => number) => {
      const t = [0];
      for (let i = 1; i < n; i++) t.push(t[i - 1] + Math.max(1e-4, d(i)));
      return t.map((q) => q / t[n - 1]);
    };
    this.tu = media(m, (i) => costelas[i].reduce((s, p, j) => s + tam(menos(p, costelas[i - 1][j])), 0) / k);
    this.tv = media(k, (j) => costelas.reduce((s, c) => s + tam(menos(c[j], c[j - 1])), 0) / m);
  }

  /** Outra chapa, com cada ponto da tabela levado por `fn` (o forro, um dedo para dentro). */
  levada(fn: (p: V3) => V3): Lataria {
    return new Lataria(this.costelas.map((c) => c.map(fn)));
  }

  em = (u: number, v: number): V3 => {
    const { tu, tv, costelas } = this;
    u = entre(u, 0, 1);
    v = entre(v, 0, 1);
    // só as costelas em volta entram na conta
    let i = 0;
    while (i < tu.length - 2 && u > tu[i + 1]) i++;
    const a = Math.max(0, i - 1);
    const b = Math.min(tu.length - 1, i + 2);
    const t = tu.slice(a, b + 1);
    const out: V3 = [0, 0, 0];
    for (let e = 0; e < 3; e++) {
      const y: number[] = [];
      for (let q = a; q <= b; q++) y.push(curva1(tv, costelas[q].map((p) => p[e]), v));
      out[e] = curva1(t, y, u);
    }
    return this.repuxa ? this.repuxa(out) : out;
  };

  normal = (u: number, v: number): V3 => {
    const e = 2e-3;
    const du = menos(this.em(u + e, v), this.em(u - e, v));
    const a = this.em(u, v + e);
    let b = this.em(u, v - e);
    // no meio do carro o outro lado é o espelho
    if (v < e && Math.abs(b[0]) < 1e-6) {
      b = this.em(u, e - v);
      b[0] = -b[0];
    }
    return une(cruz(menos(a, b), du));
  };

  /** Lugar na chapa que cai no ponto (a, b) da vista, dentro do trecho `onde`. */
  acha(vista: Vista, q: V2, onde: [number, number, number, number], perto?: Pt): Pt {
    const [ea, eb] = EIXO[vista];
    const [u0, u1, v0, v1] = onde;
    let m: Pt = perto ?? { u: u0, v: v0 };
    let melhor = Infinity;
    const N = 14;
    for (let i = 0; !perto && i <= N; i++) {
      for (let j = 0; j <= N; j++) {
        const u = u0 + ((u1 - u0) * i) / N;
        const v = v0 + ((v1 - v0) * j) / N;
        const p = this.em(u, v);
        const d = (p[ea] - q[0]) ** 2 + (p[eb] - q[1]) ** 2;
        if (d < melhor) {
          melhor = d;
          m = { u, v };
        }
      }
    }
    for (let k = 0; k < 12; k++) {
      const h = 1e-4;
      const p = this.em(m.u, m.v);
      const [ra, rb] = [p[ea] - q[0], p[eb] - q[1]];
      if (Math.abs(ra) + Math.abs(rb) < 1e-6) break;
      const pu = this.em(m.u + h, m.v);
      const pv = this.em(m.u, m.v + h);
      const [a, b, c, d] = [(pu[ea] - p[ea]) / h, (pv[ea] - p[ea]) / h, (pu[eb] - p[eb]) / h, (pv[eb] - p[eb]) / h];
      const det = a * d - b * c;
      if (Math.abs(det) < 1e-9) break;
      const pu2 = entre((d * ra - b * rb) / det, -0.05, 0.05);
      const pv2 = entre((a * rb - c * ra) / det, -0.05, 0.05);
      m = { u: entre(m.u - pu2, 0, 1), v: entre(m.v - pv2, 0, 1) };
    }
    return m;
  }

  /** Posição (0 a 1) da costela `i` e da linha `j`, que podem ser quebradas (2.5 = entre a 2 e a 3). */
  u(i: number): number {
    const k = Math.min(this.tu.length - 2, Math.floor(i));
    return this.tu[k] + (this.tu[k + 1] - this.tu[k]) * (i - k);
  }
  v(j: number): number {
    const k = Math.min(this.tv.length - 2, Math.floor(j));
    return this.tv[k] + (this.tv[k + 1] - this.tv[k]) * (j - k);
  }

  /** O contrário de `u` e `v`: em que costela e em que linha um ponto está. */
  private conta(t: number[], q: number): number {
    let k = 0;
    while (k < t.length - 2 && q > t[k + 1]) k++;
    return k + (q - t[k]) / (t[k + 1] - t[k]);
  }
  /** Costela (quebrada) em que a linha `j` passa pela altura `z` do comprimento, entre `de` e `ate`. */
  costela(z: number, j: number, de: number, ate: number): number {
    for (let k = 0; k < 24; k++) {
      const m = (de + ate) / 2;
      if (this.em(this.u(m), this.v(j))[2] > z) de = m;
      else ate = m;
    }
    return de;
  }

  /** Um risco dado pela costela e pela linha de cada ponto. */
  segue(pts: V2[]): { p: V3; n: V3 }[] {
    return pts.map(([i, j]) => ({ p: this.em(this.u(i), this.v(j)), n: this.normal(this.u(i), this.v(j)) }));
  }

  /** Pontos da chapa (e a direção para fora) ao longo de um risco. */
  risca(vista: Vista, pts: V2[], onde: [number, number, number, number]): { p: V3; n: V3 }[] {
    const [ea, eb] = EIXO[vista];
    let antes: Pt | undefined;
    return pts.map((q) => {
      // começa a procura no ponto anterior; se não chegou, procura no trecho todo
      let k = this.acha(vista, q, onde, antes);
      let p = this.em(k.u, k.v);
      if (antes && Math.abs(p[ea] - q[0]) + Math.abs(p[eb] - q[1]) > 1e-3) {
        k = this.acha(vista, q, onde);
        p = this.em(k.u, k.v);
      }
      antes = k;
      return { p, n: this.normal(k.u, k.v) };
    });
  }

  /**
   * Faz a chapa com os recortes abertos. Devolve, para cada recorte, os pedacinhos que ficaram
   * dentro dele (é com eles que se faz o vidro).
   */
  chapa(f: Forja, nu: number[], nv: number[], cortes: Recorte[], o: { afasta?: number; vira?: boolean } = {}): Pt[][][] {
    const dentro: Pt[][][] = cortes.map(() => []);
    let fora: Pt[][] = [];
    for (let i = 0; i + 1 < nu.length; i++) {
      for (let j = 0; j + 1 < nv.length; j++) {
        fora.push([{ u: nu[i], v: nv[j] }, { u: nu[i], v: nv[j + 1] }, { u: nu[i + 1], v: nv[j + 1] }, { u: nu[i + 1], v: nv[j] }]);
      }
    }
    cortes.forEach((c, k) => {
      const { vista } = c;
      const lugar =
        vista === 'malha'
          ? (q: Pt): V2 => [this.conta(this.tu, q.u), this.conta(this.tv, q.v)]
          : (q: Pt): V2 => {
              const p = this.em(q.u, q.v);
              return [p[EIXO[vista][0]], p[EIXO[vista][1]]];
            };
      const [u0, u1, v0, v1] = c.onde;
      const n = c.cont.length;
      let area = 0;
      for (let i = 0; i < n; i++) area += c.cont[i][0] * c.cont[(i + 1) % n][1] - c.cont[(i + 1) % n][0] * c.cont[i][1];
      const s = area > 0 ? 1 : -1;
      const xs = c.cont.map((q) => q[0]);
      const ys = c.cont.map((q) => q[1]);
      const cx = [Math.min(...xs) - 0.02, Math.max(...xs) + 0.02, Math.min(...ys) - 0.02, Math.max(...ys) + 0.02];
      const sobra: Pt[][] = [];
      for (const pol of fora) {
        const um = (pol[0].u + pol[2 % pol.length].u) / 2;
        const vm = (pol[0].v + pol[2 % pol.length].v) / 2;
        const ps = pol.map(lugar);
        if (um < u0 || um > u1 || vm < v0 || vm > v1 || ps.every((p) => p[0] < cx[0]) || ps.every((p) => p[0] > cx[1]) || ps.every((p) => p[1] < cx[2]) || ps.every((p) => p[1] > cx[3])) {
          sobra.push(pol);
          continue;
        }
        let resto = pol;
        const lascas: Pt[][] = [];
        for (let i = 0; i < n && resto.length > 2; i++) {
          const A = c.cont[i];
          const B = c.cont[(i + 1) % n];
          const l = Math.hypot(B[0] - A[0], B[1] - A[1]);
          if (l < 1e-6) continue;
          const nx = (-(B[1] - A[1]) / l) * s;
          const ny = ((B[0] - A[0]) / l) * s;
          const dist = (q: Pt) => {
            const p = lugar(q);
            return (p[0] - A[0]) * nx + (p[1] - A[1]) * ny;
          };
          const [de, fo] = divide(resto, dist);
          if (fo.length > 2) lascas.push(fo);
          resto = de;
        }
        if (resto.length > 2) {
          dentro[k].push(resto);
          sobra.push(...lascas);
        } else sobra.push(pol);
      }
      fora = sobra;
    });
    this.solda(f, fora, o);
    return dentro;
  }

  /**
   * Transforma pedacinhos da chapa em triângulos, juntando os pontos iguais. Um ponto que cai no
   * meio da beirada do vizinho entra nela também: senão ficaria um fio aberto entre os dois.
   */
  solda(f: Forja, pols: Pt[][], o: { afasta?: number; vira?: boolean } = {}): void {
    const G = 24;
    const casa = (q: number) => Math.floor(q * G);
    const perto = new Map<number, Pt[]>();
    for (const pol of pols) {
      for (const q of pol) {
        const k = casa(q.u) * 1000 + casa(q.v);
        const l = perto.get(k);
        if (l) l.push(q);
        else perto.set(k, [q]);
      }
    }
    const inteira = (pol: Pt[]): [Pt[], boolean] => {
      const out: Pt[] = [];
      pol.forEach((a, i) => {
        const b = pol[(i + 1) % pol.length];
        out.push(a);
        const [du, dv] = [b.u - a.u, b.v - a.v];
        const l2 = du * du + dv * dv;
        const meio: { t: number; q: Pt }[] = [];
        for (let x = casa(Math.min(a.u, b.u) - 1e-6); x <= casa(Math.max(a.u, b.u) + 1e-6); x++) {
          for (let y = casa(Math.min(a.v, b.v) - 1e-6); y <= casa(Math.max(a.v, b.v) + 1e-6); y++) {
            for (const q of perto.get(x * 1000 + y) ?? []) {
              const t = ((q.u - a.u) * du + (q.v - a.v) * dv) / l2;
              if (t < 1e-3 || t > 1 - 1e-3) continue;
              const d = Math.abs((q.u - a.u) * dv - (q.v - a.v) * du) / Math.sqrt(l2);
              if (d < 2e-6 && !meio.some((m) => Math.abs(m.t - t) < 1e-3)) meio.push({ t, q });
            }
          }
        }
        meio.sort((m, n) => m.t - n.t);
        out.push(...meio.map((m) => m.q));
      });
      return [out, out.length > pol.length];
    };
    const ids = new Map<string, number>();
    const id = (q: Pt): number => {
      const ch = `${Math.round(q.u * 1e5)},${Math.round(q.v * 1e5)}`;
      let k = ids.get(ch);
      if (k === undefined) {
        const n = this.normal(q.u, q.v);
        const p = this.em(q.u, q.v);
        k = f.v(o.afasta ? soma(p, n, o.afasta) : p, o.vira ? vezes(n, -1) : n);
        ids.set(ch, k);
      }
      return k;
    };
    for (const pedaco of pols) {
      const [pol, cheia] = inteira(pedaco);
      const v = pol.map(id).filter((q, i, l) => q !== l[(i + 1) % l.length]);
      if (cheia && v.length > 3) {
        // com pontos no meio das beiradas, os triângulos saem do centro
        const m = id({ u: pedaco.reduce((s, q) => s + q.u, 0) / pedaco.length, v: pedaco.reduce((s, q) => s + q.v, 0) / pedaco.length });
        for (let k = 0; k < v.length; k++) f.tri(m, v[o.vira ? (k + 1) % v.length : k], v[o.vira ? k : (k + 1) % v.length]);
        continue;
      }
      for (let k = 1; k + 1 < v.length; k++) {
        if (o.vira) f.tri(v[0], v[k + 1], v[k]);
        else f.tri(v[0], v[k], v[k + 1]);
      }
    }
  }
}

/** Corta um pedacinho pela linha onde `d` é zero: devolve a parte de dentro (d > 0) e a de fora. */
function divide(pol: Pt[], d: (q: Pt) => number): [Pt[], Pt[]] {
  const ds = pol.map(d);
  if (ds.every((q) => q >= -1e-6)) return [pol, []];
  if (ds.every((q) => q <= 1e-6)) return [[], pol];
  const de: Pt[] = [];
  const fo: Pt[] = [];
  for (let i = 0; i < pol.length; i++) {
    const j = (i + 1) % pol.length;
    const [a, b, da, db] = [pol[i], pol[j], ds[i], ds[j]];
    if (da >= -1e-6) de.push(a);
    if (da <= 1e-6) fo.push(a);
    if ((da > 1e-6 && db < -1e-6) || (da < -1e-6 && db > 1e-6)) {
      // sempre da mesma ponta, para o pedaço vizinho achar o mesmo lugar
      const troca = a.u > b.u || (a.u === b.u && a.v > b.v);
      let [p, q, dp, dq] = troca ? [b, a, db, da] : [a, b, da, db];
      let c = p;
      for (let k = 0; k < 6; k++) {
        const t = dp / (dp - dq);
        c = { u: p.u + (q.u - p.u) * t, v: p.v + (q.v - p.v) * t };
        const dc = d(c);
        if (Math.abs(dc) < 1e-6) break;
        if (dc > 0 === dp > 0) [p, dp] = [c, dc];
        else [q, dq] = [c, dc];
      }
      de.push(c);
      fo.push(c);
    }
  }
  return [de, fo];
}

/** Friso, borracha ou fresta que acompanha a chapa: perfil [lado, altura] ao longo do risco. */
export function friso(f: Forja, r: { p: V3; n: V3 }[], perfil: V2[], o: { fecha?: boolean; tampas?: boolean } = {}): void {
  f.varre(
    r.map((q) => q.p),
    r.map((q) => q.n),
    perfil,
    o,
  );
}

/** Perfil arredondado: `w` de largura e `h` de altura acima da chapa. */
export const meiaCana = (w: number, h: number, seg = 4): V2[] => passos(seg, -1, 1).map((t) => [(t * w) / 2, h * Math.sqrt(Math.max(0, 1 - t * t * 0.96)) - h * 0.2]);
/** Risco escuro chato, um fio acima da chapa. */
export const fresta = (w: number): V2[] => [[-w / 2, 0.0026], [w / 2, 0.0026]];

/** Pontos ao longo de um risco de cantos vivos, com no máximo `passo` metros entre eles. */
export function picota(pts: V2[], passo: number, fecha = false): V2[] {
  const out: V2[] = [];
  const n = pts.length;
  for (let i = 0; i + (fecha ? 0 : 1) < n; i++) {
    const [a, b] = [pts[i], pts[(i + 1) % n]];
    const k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / passo));
    for (let j = 0; j < k; j++) out.push([a[0] + ((b[0] - a[0]) * j) / k, a[1] + ((b[1] - a[1]) * j) / k]);
  }
  if (!fecha) out.push(pts[n - 1]);
  return out;
}
