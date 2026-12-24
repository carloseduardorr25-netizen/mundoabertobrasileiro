import { CAIXAS, DIVISA, GONDOLAS, GONDOLA_Z, LOJA, MEIA } from './dados';

export interface Pt {
  x: number;
  z: number;
}
type Caixa = [x0: number, z0: number, x1: number, z1: number];

const G = 0.34;
/** O que atrapalha quem anda (já com a folga do corpo). */
const TAPA: Caixa[] = [
  ...GONDOLAS.map((x): Caixa => [x - 0.36 - G, GONDOLA_Z - MEIA - G, x + 0.36 + G, GONDOLA_Z + MEIA + G]),
  ...CAIXAS.x.map((x): Caixa => [x - 0.42 - G, CAIXAS.z - CAIXAS.comp / 2 - 0.15, x + 0.42 + G, CAIXAS.z + CAIXAS.comp / 2 + 0.15]),
  [-LOJA.W, DIVISA.z - 0.1 - G, DIVISA.porta0 + 0.3, DIVISA.z + 0.8 + G],
  [DIVISA.porta1 - 0.3, DIVISA.z - 0.1 - G, LOJA.W, DIVISA.z + 0.1 + G],
];

/** O segmento passa por dentro da caixa? */
function corta(a: Pt, b: Pt, [x0, z0, x1, z1]: Caixa): boolean {
  let t0 = 0;
  let t1 = 1;
  for (const [p, d, lo, hi] of [[a.x, b.x - a.x, x0, x1], [a.z, b.z - a.z, z0, z1]]) {
    if (Math.abs(d) < 1e-6) {
      if (p <= lo || p >= hi) return false;
      continue;
    }
    const q = (lo - p) / d;
    const r = (hi - p) / d;
    t0 = Math.max(t0, Math.min(q, r));
    t1 = Math.min(t1, Math.max(q, r));
  }
  return t1 - t0 > 1e-4;
}
const livre = (a: Pt, b: Pt): boolean => !TAPA.some((c) => corta(a, b, c));

const FRENTE = GONDOLA_Z + MEIA + 0.62;
const FUNDO = GONDOLA_Z - MEIA - 0.75;
const NOS: Pt[] = [
  ...[-5.5, -2.8, 0, 2.8, 5.6].flatMap((x) => [{ x, z: FRENTE }, { x, z: FUNDO }]),
  { x: 0, z: -1.1 }, { x: -1.4, z: -1.15 }, { x: 4.4, z: -1.1 }, { x: -2.4, z: -1.15 }, { x: 5.0, z: -2.9 }, { x: 2.0, z: -2.9 }, { x: -1.8, z: -2.9 },
  { x: 6.1, z: DIVISA.z + 1.3 }, { x: 6.1, z: DIVISA.z - 0.9 }, { x: 0, z: -15.7 }, { x: 5.0, z: -15.7 },
];
const D = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z);
const LIGA = NOS.map((a, i) => NOS.map((b, j) => (i !== j && livre(a, b) ? D(a, b) : Infinity)));

/** O caminho mais curto de `a` até `b`, sem atravessar gôndola, caixa ou parede (sem o ponto de saída). */
export function caminho(a: Pt, b: Pt): Pt[] {
  if (livre(a, b)) return [b];
  const n = NOS.length;
  const custo = NOS.map((p) => (livre(a, p) ? D(a, p) : Infinity));
  // (encostado numa prateleira: sai pelo nó mais perto)
  if (custo.every((c) => c === Infinity)) {
    const k = NOS.reduce((m, p, i) => (D(a, p) < D(a, NOS[m]) ? i : m), 0);
    custo[k] = D(a, NOS[k]);
  }
  const fim = NOS.map((p) => (livre(p, b) ? D(p, b) : Infinity));
  if (fim.every((c) => c === Infinity)) {
    const k = NOS.reduce((m, p, i) => (D(b, p) < D(b, NOS[m]) ? i : m), 0);
    fim[k] = D(b, NOS[k]);
  }
  const veio = NOS.map(() => -1);
  const visto = NOS.map(() => false);
  for (let q = 0; q < n; q++) {
    let i = -1;
    for (let k = 0; k < n; k++) if (!visto[k] && custo[k] < Infinity && (i < 0 || custo[k] < custo[i])) i = k;
    if (i < 0) break;
    visto[i] = true;
    for (let j = 0; j < n; j++) {
      const c = custo[i] + LIGA[i][j];
      if (c >= custo[j]) continue;
      custo[j] = c;
      veio[j] = i;
    }
  }
  let m = 0;
  for (let k = 1; k < n; k++) if (custo[k] + fim[k] < custo[m] + fim[m]) m = k;
  const volta: Pt[] = [b];
  for (let i = m; i >= 0; i = veio[i]) volta.push(NOS[i]);
  return volta.reverse();
}
