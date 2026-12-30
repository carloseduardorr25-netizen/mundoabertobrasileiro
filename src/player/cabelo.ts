import { OSSO as O, type Cabelo } from './corpo';
import { peleVirada } from './rosto';
import { Modelo, V, entre, lerp, smoothstep, type Pesos, type UV } from './quadros';

/**
 * Cabelo de mulher com volume: uma touca de mechas que nasce no alto da cabeça e desce por fora, com a
 * beirada abrindo no rosto. O comprido cai nas costas e tem o avesso escuro por dentro.
 */
interface Jeito {
  /** Onde cada mecha acaba: [ângulo a partir da testa (graus), altura]. */
  fim: number[][];
  /** Quanto fica longe da pele no alto, no meio e na ponta. */
  sobe: [number, number, number];
  /** Ondas (tamanho) e cachos (sorteio). */
  onda?: number;
  cacho?: number;
  /** Risca do cabelo (x) onde as mechas se abrem. */
  risca?: number;
}
const PRESO: number[][] = [[0, 1.733], [25, 1.73], [44, 1.716], [58, 1.694], [70, 1.662], [82, 1.652], [96, 1.655], [108, 1.63], [122, 1.588], [150, 1.572], [180, 1.57]];
const JEITOS: Record<Exclude<Cabelo, 'curto'>, Jeito> = {
  liso: { fim: [[0, 1.728], [24, 1.722], [42, 1.7], [56, 1.655], [66, 1.58], [76, 1.5], [90, 1.42], [115, 1.35], [180, 1.335]], sobe: [0.008, 0.013, 0.016], risca: 0.02 },
  ondulado: { fim: [[0, 1.728], [24, 1.72], [42, 1.698], [55, 1.66], [64, 1.6], [74, 1.52], [90, 1.46], [120, 1.4], [180, 1.36]], sobe: [0.012, 0.02, 0.03], onda: 0.007, risca: -0.022 },
  cacheado: { fim: [[0, 1.722], [24, 1.716], [42, 1.7], [54, 1.665], [62, 1.61], [72, 1.54], [90, 1.47], [120, 1.43], [180, 1.41]], sobe: [0.03, 0.042, 0.05], cacho: 0.02 },
  chanel: { fim: [[0, 1.708], [28, 1.704], [42, 1.692], [52, 1.65], [60, 1.585], [72, 1.558], [90, 1.55], [180, 1.545]], sobe: [0.009, 0.017, 0.016] },
  rabo: { fim: PRESO, sobe: [0.006, 0.007, 0.001] },
  coque: { fim: PRESO, sobe: [0.007, 0.008, 0.001] },
};
const graos = (i: number, j: number) => {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** `leve`: 0 a 3, de perto a longe. */
export function cabelo(m: Modelo, qual: Exclude<Cabelo, 'curto'>, leve: number): void {
  const J = JEITOS[qual];
  const N = [24, 16, 12, 8][leve];
  const L = [9, 7, 5, 4][leve];
  // (preso, o cabelo acompanha a nuca)
  const cair = qual === 'coque' || qual === 'rabo' ? 0 : 1.635;
  const desce = Math.min(...J.fim.map((q) => q[1])) < 1.5;
  // mecha: do alto (t 0) à ponta (t 1), no ângulo a
  const ponto = (a: number, t: number, i: number, j: number, dentro: number) => {
    const g = Math.abs((a * 180) / Math.PI);
    const [y1] = entre(J.fim, g);
    const y = lerp(1.7785, y1, 1 - Math.cos((t * Math.PI) / 2) ** (y1 < 1.6 ? 1.15 : 1));
    // abaixo da orelha não segue a pele: cai reto, abrindo um pouco
    const [p, n] = peleVirada(a, Math.max(y, cair));
    p.y = y;
    const cai = Math.max(0, cair - y);
    let d = t < 0.5 ? lerp(J.sobe[0], J.sobe[1], t * 2) : lerp(J.sobe[1], J.sobe[2], t * 2 - 1);
    // por fora da orelha
    if (y1 < 1.6 && cair) d += 0.016 * Math.exp(-(((g - 92) / 27) ** 2)) * smoothstep(1.725 - y, 0, 0.04);
    // a beirada da frente encosta na testa e no rosto
    d *= g < 60 ? 1 - 0.85 * smoothstep(t, 0.72, 1) : 1;
    if (J.onda) d += J.onda * Math.sin(y * 72 + a * 1.5) * smoothstep(t, 0.3, 0.7);
    if (J.cacho) d += J.cacho * (graos(i, j) - 0.5) * smoothstep(t, 0.02, 0.2) * (g < 60 ? 1 - smoothstep(t, 0.8, 1) * 0.8 : 1);
    if (J.risca !== undefined) d -= 0.006 * Math.exp(-(((p.x - J.risca) / 0.007) ** 2)) * smoothstep(p.z, -0.03, 0.03);
    n.y *= cai ? 0 : 1;
    p.addScaledVector(n.normalize(), d - dentro);
    if (cai) {
      const atras = smoothstep(g, 80, 130);
      // nas costas passa por fora da camisa; do lado acompanha o pescoço
      p.z = lerp(p.z, p.z - 0.004 - cai * 0.045, atras);
      if (y < 1.47) p.z = Math.min(p.z, lerp(p.z, -0.128 + dentro, atras));
      p.x *= 1 - 0.1 * smoothstep(cai, 0.03, 0.3) * atras;
    }
    return p;
  };
  const pesa = (y: number): Pesos => {
    const t = 0.75 * (1 - smoothstep(y, 1.38, 1.56));
    return t > 0.01 ? [[O.cabeca, 1 - t], [O.tronco, t]] : [[O.cabeca, 1]];
  };
  const crespo = J.cacho ? 0.3 : 0.12;
  const topo = m.ponto(ponto(Math.PI, 0, 0, 0, 0), [[O.cabeca, 1]]);
  const casca = (dentro: number, de: number, k: number): number[][] => {
    const l: number[][] = [];
    for (let i = de; i <= L; i++) {
      const q = Array.from({ length: N }, (_, j) => {
        const p = ponto(((j - N / 2) / (N / 2)) * Math.PI, i / L, i, j, dentro);
        return m.ponto(p, pesa(p.y), k * (1 - crespo + crespo * 1.6 * graos(J.cacho ? i : 3, j)) * (i === L ? 0.86 : 1));
      });
      l.push([...q, q[0]]);
    }
    return l;
  };
  const uv = (i: number, j: number): UV => [((j / N) * 4) % 1 * 0.46, 1 - i / L];
  const l = casca(0, 1, 1);
  for (let j = 0; j < N; j++) m.face([l[0][j + 1], topo, l[0][j]], [uv(1, j + 1), uv(0, j), uv(1, j)], 'cabelo', 60);
  m.rede(l, (i, j) => uv(i + 1, j), 'cabelo', { g: 60, vira: true });
  if (desce || qual === 'chanel') {
    const de = Math.floor(L * 0.4);
    const f = [...casca(0.009, de, 0.42), l[l.length - 1]];
    m.rede(f, (i, j) => uv(Math.min(L, i + de), j), 'cabelo', { g: 61 });
  }
  if (qual === 'coque' || qual === 'rabo') {
    const [K, R] = leve > 1 ? [5, 3] : [8, 5];
    const w: Pesos = [[O.cabeca, 1]];
    // coque: uma bola atrás no alto; rabo de cavalo: sai do mesmo lugar e cai
    const T = qual === 'coque'
      ? Array.from({ length: R + 1 }, (_, i) => { const a = (i / R) * Math.PI; return [1.722, -0.082 - 0.044 * (1 - Math.cos(a)), Math.max(0.002, 0.046 * Math.sin(a) ** 0.8)]; })
      : [[1.716, -0.088, 0.016], [1.722, -0.112, 0.018], [1.71, -0.14, 0.031], [1.66, -0.157, 0.034], [1.57, -0.158, 0.029], [1.48, -0.15, 0.021], [1.42, -0.146, 0.006]].filter((_, i, a) => leve < 2 || i % 2 === 0 || i === a.length - 1);
    const f = T.map(([y, z, r], i) => {
      const [A, B] = [T[Math.max(0, i - 1)], T[Math.min(T.length - 1, i + 1)]];
      const d = V(0, B[0] - A[0], B[1] - A[1]).normalize();
      const n = V(0, -d.z, d.y);
      const q = Array.from({ length: K }, (_, j) => {
        const a = (j / K) * Math.PI * 2;
        return m.ponto(V(Math.cos(a) * r * (qual === 'rabo' ? 1.15 : 1), y, z).addScaledVector(n, Math.sin(a) * r), w, 0.82 + 0.26 * graos(1, j));
      });
      return [...q, q[0]];
    });
    m.rede(f, (i, j) => [(j / K) * 0.46, 1 - i / T.length], 'cabelo', { g: 62, vira: true });
  }
}
