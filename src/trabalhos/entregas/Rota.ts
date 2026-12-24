import type { CityData } from '../../world/city/CityData';
import type { Lugar, Rede, Sentido } from '../../world/city/Rede';

export interface P2 {
  x: number;
  z: number;
}
/** Um ponto da rua: em que trecho, a quantos metros do começo dele e a que distância ficou de quem perguntou. */
export interface NaRua extends P2 {
  t: number;
  d: number;
  longe: number;
}
export interface Caminho {
  pts: P2[];
  /** Metros do começo até cada ponto. */
  l: number[];
  comp: number;
}

const L: Lugar = { x: 0, z: 0, hx: 0, hz: 0 };
/** Quanto custa a mais passar num cruzamento (m): entre dois caminhos iguais, vale o de menos curvas. */
const CRUZA = 6;

/** O caminho mais curto pelas ruas de verdade, na mão certa, por dentro das rotatórias. */
export class Rotas {
  private amostra: { x: Float32Array; z: Float32Array; t: Int32Array; d: Float32Array } | null = null;
  private meio: number[] = [];

  constructor(
    private data: CityData,
    private rede: Rede,
  ) {}

  /** Um ponto a cada 6 m de rua (feito uma vez). */
  private pontos(): NonNullable<Rotas['amostra']> {
    if (this.amostra) return this.amostra;
    const [x, z, t, d]: number[][] = [[], [], [], []];
    for (const q of this.rede.trechos) {
      const n = Math.max(1, Math.round(q.comp / 6));
      for (let i = 0; i <= n; i++) {
        this.rede.em(q.id * 2 + 1, (q.comp * i) / n, 0, L);
        x.push(L.x);
        z.push(L.z);
        t.push(q.id);
        d.push((q.comp * i) / n);
      }
    }
    // quanto falta de cada ponta do trecho até o meio do cruzamento
    for (const q of this.rede.trechos) {
      for (const [no, em] of [[q.a, 0], [q.b, q.comp]]) {
        this.rede.em(q.id * 2 + 1, em, 0, L);
        const o = this.rede.nos[no];
        this.meio.push(o ? Math.hypot(o.x - L.x, o.z - L.z) : 0);
      }
    }
    return (this.amostra = { x: Float32Array.from(x), z: Float32Array.from(z), t: Int32Array.from(t), d: Float32Array.from(d) });
  }

  /** A rua de carro mais perto de um lugar. */
  perto(x: number, z: number): NaRua {
    const a = this.pontos();
    let [m, k] = [Infinity, 0];
    for (let i = 0; i < a.x.length; i++) {
      const q = (a.x[i] - x) ** 2 + (a.z[i] - z) ** 2;
      if (q < m) [m, k] = [q, i];
    }
    // afina ao longo do trecho
    const t = this.rede.trechos[a.t[k]];
    let [de, longe] = [a.d[k], Infinity];
    let d = de;
    for (let e = -6; e <= 6; e += 0.5) {
      const q = Math.min(t.comp, Math.max(0, de + e));
      this.rede.em(t.id * 2 + 1, q, 0, L);
      const g = Math.hypot(L.x - x, L.z - z);
      if (g < longe) [longe, d] = [g, q];
    }
    this.rede.em(t.id * 2 + 1, d, 0, L);
    return { x: L.x, z: L.z, t: t.id, d, longe };
  }

  /** De um lugar da rua para outro (nulo: não se chega). `olha`: para que lado o veículo já está virado. */
  entre(a: NaRua, b: NaRua, olha: P2 | null = null): Caminho | null {
    const { rede } = this;
    this.pontos();
    const [ta, tb] = [rede.trechos[a.t], rede.trechos[b.t]];
    // virado para o outro lado, dar meia-volta custa
    const volta = (q: Sentido) => {
      if (!olha) return 0;
      rede.em(q, q & 1 ? a.d : ta.comp - a.d, 0, L);
      return L.hx * olha.x + L.hz * olha.z < -0.3 ? 45 : 0;
    };
    if (a.t === b.t) {
      const q = a.t * 2 + (b.d >= a.d ? 1 : 0);
      return this.risca([q], q & 1 ? a.d : ta.comp - a.d, q & 1 ? b.d : tb.comp - b.d);
    }
    const n = rede.trechos.length * 2;
    const custo = new Float64Array(n).fill(Infinity);
    const antes = new Int32Array(n).fill(-1);
    const fila: [number, Sentido][] = [];
    // (por sentido de rua, e não por cruzamento: assim ele nunca manda dar meia-volta no meio do caminho)
    const poe = (q: Sentido, c: number, de: number) => {
      if (c >= custo[q]) return;
      custo[q] = c;
      antes[q] = de;
      let i = fila.push([c, q]) - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (fila[p][0] <= fila[i][0]) break;
        [fila[p], fila[i]] = [fila[i], fila[p]];
        i = p;
      }
    };
    const tira = (): [number, Sentido] => {
      const r = fila[0];
      const u = fila.pop()!;
      if (fila.length) {
        fila[0] = u;
        for (let i = 0; ; ) {
          let m = i;
          for (const f of [2 * i + 1, 2 * i + 2]) if (f < fila.length && fila[f][0] < fila[m][0]) m = f;
          if (m === i) break;
          [fila[m], fila[i]] = [fila[i], fila[m]];
          i = m;
        }
      }
      return r;
    };
    // custo = metros até o FIM do sentido
    poe(a.t * 2 + 1, ta.comp - a.d + volta(a.t * 2 + 1), -1);
    poe(a.t * 2, a.d + volta(a.t * 2), -1);
    let melhor = Infinity;
    let ultimo = -1;
    let chega: Sentido = 0;
    while (fila.length) {
      const [c, q] = tira();
      if (c > custo[q]) continue;
      if (c >= melhor) break;
      const no = rede.nos[rede.fim(q)];
      if (!no) continue;
      const sai = this.meio[(q >> 1) * 2 + (q & 1 ? 1 : 0)];
      for (const br of no.bracos) {
        const s = rede.saida(br);
        if (s >> 1 === q >> 1) continue;
        const ate = c + sai + this.meio[br.trecho * 2 + br.fim] + CRUZA;
        if (br.trecho === b.t) {
          const f = ate + (s & 1 ? b.d : tb.comp - b.d);
          if (f < melhor) [melhor, ultimo, chega] = [f, q, s];
        } else poe(s, ate + rede.trechos[br.trecho].comp, q);
      }
    }
    if (ultimo < 0) return null;
    const rota: Sentido[] = [chega];
    for (let q = ultimo; q >= 0; q = antes[q]) rota.unshift(q);
    return this.risca(rota, rota[0] & 1 ? a.d : ta.comp - a.d, chega & 1 ? b.d : tb.comp - b.d);
  }

  /** O desenho do caminho: a faixa de quem anda em cada rua e a curva de cada cruzamento. */
  private risca(rota: Sentido[], de: number, ate: number): Caminho {
    const { rede } = this;
    const pts: P2[] = [];
    const l: number[] = [];
    let comp = 0;
    const poe = (x: number, z: number) => {
      const u = pts[pts.length - 1];
      if (u) {
        const p = Math.hypot(x - u.x, z - u.z);
        if (p < 0.4) return;
        comp += p;
      }
      pts.push({ x, z });
      l.push(comp);
    };
    rota.forEach((q, i) => {
      const t = rede.trechos[q >> 1];
      const [d0, d1] = [i ? 0 : de, i === rota.length - 1 ? ate : t.comp];
      const n = Math.max(1, Math.ceil(Math.abs(d1 - d0) / 6));
      for (let k = 0; k <= n; k++) {
        const d = d0 + ((d1 - d0) * k) / n;
        rede.em(q, d, rede.lado(q, 0, d), L);
        poe(L.x, L.z);
      }
      const p = rota[i + 1];
      if (p === undefined) return;
      const c = rede.curva(q, rede.lado(q, 0, t.comp), p, rede.lado(p, 0, 0));
      for (let k = 0; k < c.x.length; k += 2) poe(c.x[k], c.z[k]);
    });
    return { pts, l, comp };
  }

  /** Nome da rua de um lugar. */
  rua(x: number, z: number): string {
    const v = this.data.viaAt(x, z);
    return v?.via.nome || this.rede.trechos[this.perto(x, z).t].via.nome || 'Rua sem nome';
  }
}

/** Ponto a `d` metros do começo de um caminho, com a direção. */
export function noCaminho(c: Caminho, d: number, o: Lugar): void {
  const { l, pts } = c;
  let [a, b] = [0, l.length - 1];
  while (b - a > 1) {
    const m = (a + b) >> 1;
    if (l[m] <= d) a = m;
    else b = m;
  }
  const q = pts[Math.min(a + 1, pts.length - 1)];
  const p = pts[a];
  const w = l[Math.min(a + 1, l.length - 1)] - l[a] || 1;
  const f = Math.min(1, Math.max(0, (d - l[a]) / w));
  o.x = p.x + (q.x - p.x) * f;
  o.z = p.z + (q.z - p.z) * f;
  o.hx = (q.x - p.x) / w;
  o.hz = (q.z - p.z) / w;
}

/** Todas as ordens possíveis de 0 a n - 1 (até 5 paradas: 120). */
export function ordens(n: number): number[][] {
  if (n < 1) return [[]];
  return ordens(n - 1).flatMap((o) => Array.from({ length: n }, (_, i) => [...o.slice(0, i), n - 1, ...o.slice(i)]));
}
