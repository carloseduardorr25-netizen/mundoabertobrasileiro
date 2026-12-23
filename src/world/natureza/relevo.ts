import type { CityData } from '../city/CityData';

/**
 * O relevo das duas cachoeiras. O arquivo do mapa traz os riachos numa ladeira só; aqui o morro sobe
 * rio acima, a pedra corta o caminho da água numa ferradura e embaixo dela a água cavou um poço. É
 * feito na carga do mapa, antes da física e do desenho: o arquivo não muda e o jogo salvo continua valendo.
 */

interface Queda {
  /** Riacho em que ela fica (id no mapa) e a trilha que leva até ela. */
  riacho: string;
  trilha: string;
  nome: string;
  /** Beirada por onde a água cai. */
  x: number;
  z: number;
  /** Quanto o morro sobe ali (m) e em quantos degraus a água desce. */
  alto: number;
  degraus: number;
  /** Largura da lâmina d'água (m). */
  larg: number;
  /** Poço: distância da beirada até o meio dele, e os raios (ao longo da água e para os lados). */
  poco: { s: number; rs: number; rt: number };
  /** De que lado do riacho a trilha chega (1 ou -1, ver `Cachoeira.nx`). */
  lado: 1 | -1;
}

const QUEDAS: Queda[] = [
  { riacho: 'riacho_palmeiras', trilha: 'trilha_0', nome: 'Cachoeira do Riacho', x: -652, z: 470.8, alto: 9.5, degraus: 1, larg: 5.4, poco: { s: 9.5, rs: 8.5, rt: 9.5 }, lado: -1 },
  { riacho: 'sangradouro', trilha: 'trilha_1', nome: 'Cachoeira do Sangradouro', x: 420, z: 941, alto: 10.5, degraus: 3, larg: 9, poco: { s: 18.5, rs: 9.5, rt: 12 }, lado: -1 },
];

/** Uma cachoeira pronta para desenhar (y do jogo). */
export interface Cachoeira {
  nome: string;
  x: number;
  z: number;
  /** Para onde a água corre (unitário) e o lado dela. */
  dx: number;
  dz: number;
  nx: number;
  nz: number;
  /** Nível da água em cima e no poço. */
  topo: number;
  pe: number;
  degraus: number;
  larg: number;
  /** Largura do riacho dela. */
  rio: number;
  poco: { s: number; rs: number; rt: number };
  /** Onde a trilha termina, na beira do poço, e o lado do riacho em que ela chega. */
  chegada: { x: number; z: number };
  lado: 1 | -1;
}

export const macio = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Comprimento da descida em degraus (0 na queda reta). */
export const descida = (degraus: number): number => (degraus - 1) * 4.6;

/** Até onde o paredão avança rio abaixo a `t` metros do meio: a ferradura em volta do poço. */
export const ferradura = (t: number, larg: number): number => 17 * (1 - Math.exp(-((Math.max(0, Math.abs(t) - larg * 0.5 - 1.5) / 14) ** 2)));

interface RawVia {
  id: string;
  pts: number[];
}

/** Leva a ponta das trilhas para a beira do poço (no mapa elas entram na água). Antes de montar as vias. */
export function encurtaTrilhas(raw: { vias: RawVia[]; origem: [number, number]; riachos: { id: string; pts: [number, number, number][] }[] }): void {
  for (const q of QUEDAS) {
    const v = raw.vias.find((o) => o.id === q.trilha);
    const r = raw.riachos.find((o) => o.id === q.riacho);
    if (!v || !r) continue;
    const pts: [number, number][] = [];
    let [x, z] = [0, 0];
    for (let i = 0; i < v.pts.length; i += 2) {
      x += v.pts[i];
      z += v.pts[i + 1];
      pts.push([x / 10 - raw.origem[0], z / 10 - raw.origem[1]]);
    }
    const eixo = r.pts.map(([a, b]) => [a / 10 - raw.origem[0], b / 10 - raw.origem[1]] as [number, number]);
    const d = rumo(eixo.map((p) => p[0]), eixo.map((p) => p[1]), r.pts.map((p) => p[2]), q);
    const fim = chegada(q, d);
    // tira os pontos que já passaram do lugar da chegada e faz a curva até ela
    while (pts.length > 1 && (pts[pts.length - 1][0] - fim.x) * d.dx + (pts[pts.length - 1][1] - fim.z) * d.dz < 6) pts.pop();
    pts.push([fim.x, fim.z]);
    const out: number[] = [];
    let [ax, az] = [0, 0];
    for (const [px, pz] of pts) {
      const [ix, iz] = [Math.round((px + raw.origem[0]) * 10), Math.round((pz + raw.origem[1]) * 10)];
      out.push(ix - ax, iz - az);
      [ax, az] = [ix, iz];
    }
    v.pts = out;
  }
}

/** Para onde a água corre na beirada. */
function rumo(xs: ArrayLike<number>, zs: ArrayLike<number>, ys: ArrayLike<number>, q: { x: number; z: number }): { dx: number; dz: number; k: number; desce: 1 | -1 } {
  let k = 0;
  let b = Infinity;
  for (let i = 0; i < xs.length; i++) {
    const d = Math.hypot(xs[i] - q.x, zs[i] - q.z);
    if (d < b) [b, k] = [d, i];
  }
  const a = Math.max(0, k - 3);
  const c = Math.min(xs.length - 1, k + 3);
  const desce = ys[c] < ys[a] ? 1 : -1;
  const l = Math.hypot(xs[c] - xs[a], zs[c] - zs[a]) || 1;
  return { dx: ((xs[c] - xs[a]) / l) * desce, dz: ((zs[c] - zs[a]) / l) * desce, k, desce };
}

function chegada(q: Queda, d: { dx: number; dz: number }): { x: number; z: number } {
  const s = q.poco.s + q.poco.rs * 0.75;
  const t = q.lado * (q.poco.rt * 0.75 + 2.2);
  return { x: q.x + d.dx * s - d.dz * t, z: q.z + d.dz * s + d.dx * t };
}

/** Sobe o morro, corta o paredão, cava o poço e acerta o nível da água dos riachos. */
export function esculpe(data: CityData): Cachoeira[] {
  const out: Cachoeira[] = [];
  const { heights: H, ground, nx, nz, step } = data;
  for (const q of QUEDAS) {
    const r = data.rivers.find((o) => o.id === q.riacho);
    if (!r) continue;
    const d = rumo(r.x, r.z, r.y, q);
    const [ux, uz] = [d.dx, d.dz];
    const [vx, vz] = [-uz, ux];
    const S = (x: number, z: number) => (x - q.x) * ux + (z - q.z) * uz;
    const T = (x: number, z: number) => (x - q.x) * vx + (z - q.z) * vz;
    /** Nível da água do mapa a `s` metros da beirada (pelo eixo do riacho). */
    const nivel = (s: number): number => {
      let b = Infinity;
      let y = 0;
      for (let i = 0; i < r.x.length; i++) {
        const e = Math.abs(S(r.x[i], r.z[i]) - s);
        if (Math.abs(T(r.x[i], r.z[i])) < 40 && e < b) [b, y] = [e, r.y[i]];
      }
      return y;
    };
    // a água do poço fica no nível de onde o riacho segue
    const fimPoco = q.poco.s + q.poco.rs + 1;
    const pe = nivel(fimPoco);
    const y0 = nivel(0);
    /** Quanto o chão sobe a `s` da beirada: rio acima o riacho fica quase plano. */
    const sobe = (s: number) => Math.max(0, q.alto - Math.max(0, -s) * 0.021);
    const topo = y0 + q.alto;
    const R = 420;
    const [j0, j1] = [Math.max(0, Math.floor((q.x - R + data.ox) / step)), Math.min(nx - 1, Math.ceil((q.x + R + data.ox) / step))];
    const [i0, i1] = [Math.max(0, Math.floor((q.z - R + data.oz) / step)), Math.min(nz - 1, Math.ceil((q.z + R + data.oz) / step))];
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const x = j * step - data.ox;
        const z = i * step - data.oz;
        const s = S(x, z);
        const t = T(x, z);
        const k = i * nx + j;
        const at = Math.abs(t);
        const borda = ferradura(t, q.larg);
        // o morro: cheio perto do riacho, sumindo para os lados
        const lados = 1 - macio(28, 105, at);
        if (lados > 0 && s < 40 + borda) {
          const ini = borda - 3.5;
          const fim = borda + 1.5;
          // longe do poço o paredão vira ladeira
          const abre = 26 * macio(26, 60, at);
          H[k] += sobe(s) * lados * (1 - macio(ini - abre * 0.4, fim + abre, s));
        }
        // o poço
        const e = Math.hypot((s - q.poco.s) / q.poco.rs, t / q.poco.rt);
        if (e < 1.7) {
          const fundo = pe - 1.05 * (1 - macio(0.35, 1.08, e)) + 0.55 * macio(1.0, 1.7, e);
          const perto = 1 - macio(1.15, 1.7, e);
          // (a saída do riacho continua aberta e a encosta do paredão não é cavada)
          if (s > borda + 1 && fundo < H[k]) H[k] += (fundo - H[k]) * perto;
          if (e < 1.02 && s > borda - 1) ground[k] = (ground[k] & ~7) | 7;
          else if (e < 1.5 && s > borda && (ground[k] & 7) === 3) ground[k] = (ground[k] & ~7) | 2;
        }
      }
    }
    // o riacho: em cima no nível novo, embaixo o poço parado; o trecho da queda não tem fita de água
    const n = r.x.length;
    for (let i = 0; i < n; i++) {
      const s = S(r.x[i], r.z[i]);
      if (Math.hypot(r.x[i] - q.x, r.z[i] - q.z) > R) continue;
      if (s <= 0.8) r.y[i] += sobe(s);
      else if (s < fimPoco) r.y[i] = pe;
    }
    const passo = d.desce;
    // último ponto de cima, na beirada, e o primeiro de baixo, onde o poço vira riacho de novo
    let a = d.k;
    while (S(r.x[a], r.z[a]) > 0.8) a -= passo;
    while (S(r.x[a + passo], r.z[a + passo]) <= 0.8) a += passo;
    r.x[a] = q.x + ux * 0.6;
    r.z[a] = q.z + uz * 0.6;
    r.y[a] = topo;
    let b = a + passo;
    while (S(r.x[b], r.z[b]) < fimPoco - 1) {
      r.y[b] = pe;
      b += passo;
    }
    const tb = T(r.x[b], r.z[b]);
    r.x[b] = q.x + ux * fimPoco + vx * tb;
    r.z[b] = q.z + uz * fimPoco + vz * tb;
    r.corte = passo > 0 ? [a, b] : [b, a];
    const c = chegada(q, d);
    out.push({ nome: q.nome, x: q.x, z: q.z, dx: ux, dz: uz, nx: vx, nz: vz, topo, pe, degraus: q.degraus, larg: q.larg, rio: r.largura, poco: q.poco, chegada: c, lado: q.lado });
  }
  return out;
}
