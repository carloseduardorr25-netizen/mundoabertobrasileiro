import type { CityData, Sidewalk, Via } from './CityData';

/**
 * Calçada nas ruas de asfalto que o mapa trouxe sem. O asfalto continua do mesmo tamanho: a calçada
 * vai por cima da beira dele, dos dois lados, e a pista dos carros fica com a largura das outras ruas do mesmo
 * jeito. Estrada da serra, estrada de terra, ladeira estreita e beco ficam como estão.
 */
const PISTA: Record<string, number> = { anel: 21, av_bairro: 12.4, av_lagoa: 9.5, via_industrial: 11, rua_residencial: 7, rua_popular: 5.5 };
/** Altura do meio-fio (m), a mesma das outras calçadas. */
const ALTURA = 0.15;
/** Comprimento da rampa em cada ponta (m) e quanto sobra do degrau nela. */
export const RAMPA = 1.3;
/** De quanto em quanto se confere se cabe (m). */
const PASSO = 0.5;
/** Até onde a calçada recua na boca da rotatória de gota larga (m depois da roda). */
const BOCA = 14;
/** Pedaço menor que isto não vale a pena (m). */
const CURTA = 6;

/** Ponta de calçada: o meio da beira, para onde a rampa desce, meia largura. */
export interface Rampa {
  x: number;
  z: number;
  ux: number;
  uz: number;
  meia: number;
}

/** Estreita a pista das ruas sem calçada (antes de montar o índice e as pontes). */
export function abreCalcada(v: Via): void {
  const p = PISTA[v.tipo];
  if (v.calcada || v.pedestre || !p || !v.piso.startsWith('asfalto') || p > v.pista - 1.6) return;
  v.pista = p;
  v.calcada = true;
  v.nova = true;
}

/** Põe as calçadas novas nos blocos (depois do índice pronto). */
export function poeCalcadas(d: CityData): void {
  const pt = { x: 0, z: 0, dx: 0, dz: 0 };
  for (const v of d.vias) {
    if (!v.nova) continue;
    const dentro = v.pista / 2;
    const fora = v.asfalto / 2;
    const fim = v.s[v.s.length - 1];
    const material = v.tipo === 'av_lagoa' ? 'bloquete' : 'concreto';
    for (const lado of [-1, 1]) {
      const em = (s: number, o: number): [number, number] => {
        d.viaPoint(v, s, pt);
        return [pt.x + pt.dz * o * lado, pt.z - pt.dx * o * lado];
      };
      const cabe = (s: number): boolean => {
        for (const b of v.bridges) if (s > b.s0 - 1 && s < b.s1 + 1) return false;
        for (const o of [dentro + 0.05, (dentro + fora) / 2, fora - 0.05]) {
          const [x, z] = em(s, o);
          if (d.inPrototype(x, z) || !livre(d, v, x, z)) return false;
        }
        return true;
      };
      let ini = -1;
      for (let s = 0; ; s += PASSO) {
        const ok = s <= fim && cabe(s);
        if (ok && ini < 0) ini = s;
        if (!ok && ini >= 0) {
          const [a, b] = [ini, s - PASSO];
          ini = -1;
          if (b - a >= CURTA) faixa(d, v, a, b, dentro, fora, em, material);
        }
        if (s > fim) break;
      }
    }
  }
}

/** Longe da pista das outras ruas (com folga para a curva dos carros), das rotatórias e das outras calçadas. */
function livre(d: CityData, v: Via, x: number, z: number): boolean {
  for (const r of d.roundabouts) {
    const l = Math.hypot(x - r.x, z - r.z);
    if (l < r.ro + 2.5) return false;
    if (l > r.ro + BOCA) continue;
    // (gota larga ou pista bem mais estreita: a faixa abre para passar por fora dela e precisa do asfalto todo)
    const a = Math.atan2(z - r.z, x - r.x);
    if (v.asfalto * 0.375 + 0.6 > v.pista / 2 || r.arms.some((b) => b.splitter / 2 + 2.7 > v.pista / 2 && Math.abs(Math.atan2(Math.sin(a - b.ang), Math.cos(a - b.ang))) < 0.6)) return false;
  }
  for (const il of d.islands) if (Math.hypot(x - il.cx, z - il.cz) < 1.5) return false;
  if (d.pistaPerto(x, z, 2.6, v)) return false;
  return !d.calcadaEm(x, z);
}

function faixa(d: CityData, v: Via, a: number, b: number, dentro: number, fora: number, em: (s: number, o: number) => [number, number], material: string): void {
  const ss = [a];
  for (const s of v.s) if (s > a + 0.4 && s < b - 0.4) ss.push(s);
  ss.push(b);
  const quem = ss.map((s) => d.blocoDe(...em(s, (dentro + fora) / 2)));
  // cada bloco leva o pedaço que passa por ele, cortado na divisa
  for (let i = 0; i < ss.length; ) {
    let j = i;
    while (j + 1 < ss.length && quem[j + 1] === quem[i]) j++;
    const [i0, j0] = [Math.max(0, i - 2), Math.min(ss.length - 1, j + 2)];
    const anel: [number, number][] = [];
    for (let k = i0; k <= j0; k++) anel.push(em(ss[k], dentro));
    for (let k = j0; k >= i0; k--) anel.push(em(ss[k], fora));
    for (const q of new Set(quem.slice(i0, j0 + 1))) {
      if (q !== quem[i]) continue;
      const bl = d.blocks.get(q);
      if (!bl) continue;
      const c = corta(anel, d.blockRect(q));
      if (c.length >= 3) bl.sidewalks.push({ material, height: ALTURA, rings: [new Float32Array(c.flat())] } satisfies Sidewalk);
    }
    i = j + 1;
  }
  for (const [s, para] of [[a, -1], [b, 1]] as const) {
    const [x0, z0] = em(s, dentro);
    const [x1, z1] = em(s, fora);
    const [xa, za] = em(s - para * 0.5, (dentro + fora) / 2);
    const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
    const l = Math.hypot(x - xa, z - za) || 1;
    d.blocks.get(d.blocoDe(x, z))?.rampas.push({ x, z, ux: (x - xa) / l, uz: (z - za) / l, meia: (fora - dentro) / 2 });
  }
}

/** Corta o polígono no retângulo do bloco (Sutherland-Hodgman). */
function corta(p: [number, number][], [x0, z0, x1, z1]: [number, number, number, number]): [number, number][] {
  const lados: [number, number, number][] = [[0, 1, x0], [0, -1, x1], [1, 1, z0], [1, -1, z1]];
  let q = p;
  for (const [e, sinal, lim] of lados) {
    const o: [number, number][] = [];
    for (let i = 0; i < q.length; i++) {
      const a = q[(i + q.length - 1) % q.length];
      const b = q[i];
      const da = (a[e] - lim) * sinal;
      const db = (b[e] - lim) * sinal;
      if (da >= 0 !== db >= 0) {
        const t = da / (da - db);
        const m: [number, number] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        m[e] = lim;
        o.push(m);
      }
      if (db >= 0) o.push(b);
    }
    q = o;
  }
  return q;
}
