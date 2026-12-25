import * as THREE from 'three';

/**
 * Corpo das pessoas feito por código: uma malha só (um desenho por pessoa), com ossos no quadril,
 * tronco, cabeça, ombros, cotovelos, coxas, joelhos e tornozelos. Origem no chão entre os pés, frente para +z,
 * 1,76 m de altura. O rosto e a roupa são pintados numa imagem (roupa.ts), dividida nas regiões UV.
 */

/** Alturas das juntas (m), usadas também pelas poses. */
export const JUNTA = { quadril: 0.88, joelho: 0.47, tornozelo: 0.06, ombro: 1.385, cotovelo: 1.105, punho: 0.855, ombroX: 0.195, pernaX: 0.092 };

export const OSSO = { quadril: 0, tronco: 1, cabeca: 2, bracoL: 3, antebracoL: 4, bracoR: 5, antebracoR: 6, coxaL: 7, canelaL: 8, coxaR: 9, canelaR: 10, peL: 11, peR: 12 } as const;

/** Regiões da imagem (px, de cima para baixo): x0, y0, largura, altura. */
export const IMAGEM = 256;
export const REGIAO = {
  cabeca: [0, 0, 256, 128],
  tronco: [0, 128, 160, 96],
  baixo: [160, 128, 96, 64],
  manga: [160, 192, 48, 32],
  bone: [208, 192, 48, 32],
  pele: [0, 224, 96, 32],
  sola: [96, 224, 32, 32],
  tira: [128, 224, 32, 32],
  cabelo: [160, 224, 32, 32],
} as const;
type Regiao = keyof typeof REGIAO;

/** Faixas de altura que cada região desenhada cobre (y de baixo, y de cima). */
export const FAIXA = { cabeca: [1.44, 1.78], tronco: [0.87, 1.47], baixo: [0.4, 0.98] } as const;

export interface Forma {
  mulher: boolean;
  barriga: boolean;
  /** Saia ou vestido no lugar da bermuda. */
  saia: boolean;
  /** Calça comprida e sapato fechado. */
  calca?: boolean;
  /** Tênis e meia no lugar do chinelo. */
  tenis?: boolean;
  /** Camisa com manga curta (sem ela aparece o ombro). */
  manga: boolean;
  /** Cabeça: cabelo curto, boné com aba, touca, cabelo preso ou solto. */
  cabeca: 'curto' | 'bone' | 'touca' | 'coque' | 'solto';
}

/** Um anel de um tubo: altura (ou posição ao longo do eixo), raios, centro e os ossos que o levam. */
interface Anel {
  y: number;
  rx: number;
  rz: number;
  x?: number;
  z?: number;
  /** Escurecimento (dobra, sombra do queixo). */
  k?: number;
  /** Osso principal, outro osso e quanto do outro. */
  o: number;
  o2?: number;
  p2?: number;
  /** Altura na textura (0 embaixo a 1 em cima); sem ela usa a faixa da região. */
  v?: number;
}

/** Quanto simplificar o que está sendo montado. */
let nivel: 0 | 1 | 2 = 0;

class Malha {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  cor: number[] = [];
  si: number[] = [];
  sw: number[] = [];
  idx: number[] = [];

  vert(p: THREE.Vector3, n: THREE.Vector3, r: Regiao, u: number, v: number, k: number, o: number, o2 = o, p2 = 0): number {
    const [x0, y0, w, h] = REGIAO[r];
    // meio ponto de folga para uma região não encostar na outra
    const px = x0 + 1 + THREE.MathUtils.clamp(u, 0, 1) * (w - 2);
    const py = y0 + 1 + (1 - THREE.MathUtils.clamp(v, 0, 1)) * (h - 2);
    this.pos.push(p.x, p.y, p.z);
    this.nor.push(n.x, n.y, n.z);
    this.uv.push(px / IMAGEM, 1 - py / IMAGEM);
    this.cor.push(k, k, k);
    this.si.push(o, o2, 0, 0);
    this.sw.push(1 - p2, p2, 0, 0);
    return this.pos.length / 3 - 1;
  }

  /** Triângulo com a frente para o lado das normais. */
  tri(a: number, b: number, c: number): void {
    const P = (i: number) => new THREE.Vector3().fromArray(this.pos, i * 3);
    const N = (i: number) => new THREE.Vector3().fromArray(this.nor, i * 3);
    const n = P(b).sub(P(a)).cross(P(c).sub(P(a)));
    if (n.lengthSq() < 1e-14) return;
    if (n.dot(N(a).add(N(b)).add(N(c))) >= 0) this.idx.push(a, b, c);
    else this.idx.push(a, c, b);
  }

  /**
   * Tubo de anéis. `e` = 2 é elipse, maior fica mais quadrado. `gira` leva o tubo (que corre em y)
   * para outro lugar. A costura fica atrás.
   */
  tubo(aneis: Anel[], lados: number, r: Regiao, op: { e?: number; gira?: (p: THREE.Vector3) => THREE.Vector3; faixa?: readonly [number, number]; tampas?: boolean } = {}): void {
    if (nivel) {
      if (Math.max(...aneis.map((a) => a.rx)) < 0.014 && lados <= 4) return; // (o polegar some)
      lados = nivel === 1 ? Math.max(5, Math.round(lados * 0.62)) : Math.max(4, Math.round(lados * 0.42));
      // anéis do meio que quase não mudam o contorno
      const n = aneis.length;
      if (n > 4) aneis = aneis.filter((a, i) => i === 0 || i === n - 1 || a.v !== undefined || (nivel === 1 ? n < 8 || i % 3 !== 1 : i % 2 === 0));
    }
    const e = 2 / (op.e ?? 2);
    const gira = op.gira ?? ((p) => p);
    const s = (v: number) => Math.sign(v) * Math.abs(v) ** e;
    const pt = (i: number, j: number) => {
      const a = aneis[THREE.MathUtils.clamp(i, 0, aneis.length - 1)];
      const t = ((j % lados) / lados) * Math.PI * 2 - Math.PI;
      return gira(new THREE.Vector3((a.x ?? 0) + a.rx * s(Math.sin(t)), a.y, (a.z ?? 0) + a.rz * s(Math.cos(t))));
    };
    const base = this.pos.length / 3;
    aneis.forEach((a, i) => {
      const cen = gira(new THREE.Vector3(a.x ?? 0, a.y, a.z ?? 0));
      for (let j = 0; j <= lados; j++) {
        const p = pt(i, j);
        const n = pt(i, j + 1).sub(pt(i, j + lados - 1)).cross(pt(i + 1, j).sub(pt(i - 1, j)));
        if (n.lengthSq() < 1e-12) n.copy(gira(new THREE.Vector3(a.x ?? 0, a.y + (i ? 1 : -1), a.z ?? 0))).sub(cen);
        else if (a.rx + a.rz > 0.02 && n.dot(p.clone().sub(cen)) < 0) n.negate();
        n.normalize();
        const v = a.v ?? (op.faixa ? (a.y - op.faixa[0]) / (op.faixa[1] - op.faixa[0]) : i / (aneis.length - 1));
        this.vert(p, n, r, j / lados, v, a.k ?? 1, a.o, a.o2, a.p2);
      }
    });
    const w = lados + 1;
    for (let i = 0; i + 1 < aneis.length; i++) {
      for (let j = 0; j < lados; j++) {
        const q = base + i * w + j;
        this.tri(q, q + 1, q + w);
        this.tri(q + 1, q + w + 1, q + w);
      }
    }
    if (op.tampas) {
      for (const i of [0, aneis.length - 1]) {
        const a = aneis[i];
        const c = gira(new THREE.Vector3(a.x ?? 0, a.y, a.z ?? 0));
        const n = gira(new THREE.Vector3(a.x ?? 0, a.y + (i ? 1 : -1), a.z ?? 0)).sub(c).normalize();
        const m = this.vert(c, n, r, 0.5, i ? 1 : 0, a.k ?? 1, a.o, a.o2, a.p2);
        const b0 = this.pos.length / 3;
        for (let j = 0; j <= lados; j++) this.vert(pt(i, j), n, r, j / lados, i ? 1 : 0, a.k ?? 1, a.o, a.o2, a.p2);
        for (let j = 0; j < lados; j++) this.tri(m, b0 + j, b0 + j + 1);
      }
    }
  }

  /** Polígono solto (leque), dos dois lados se pedir. */
  folha(ps: [number, number, number][], n: [number, number, number], r: Regiao, o: number, k = 1, uvs?: [number, number][], doisLados = false): void {
    for (const s of doisLados ? [1, -1] : [1]) {
      const N = new THREE.Vector3(...n).multiplyScalar(s).normalize();
      const is = ps.map((p, i) => this.vert(new THREE.Vector3(...p), N, r, uvs?.[i][0] ?? 0.5, uvs?.[i][1] ?? 0.5, k, o));
      for (let i = 1; i + 1 < is.length; i++) this.tri(is[0], is[i], is[i + 1]);
    }
  }

  geometria(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.cor, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    g.setIndex(this.idx);
    return g;
  }
}

/** Quanto a cabeça desce para dentro dos ombros (m), depois de desenhada. */
const PESCOCO = 0.022;

/** Contorno da cabeça: altura, meia largura, meia profundidade e centro em z. */
const CABECA: [number, number, number, number][] = [
  [1.42, 0.062, 0.056, -0.016],
  [1.465, 0.059, 0.06, -0.014],
  [1.503, 0.056, 0.063, -0.004],
  [1.519, 0.05, 0.067, 0.015],
  [1.538, 0.06, 0.081, 0.015],
  [1.57, 0.072, 0.095, 0.006],
  [1.612, 0.079, 0.101, 0.001],
  [1.654, 0.0818, 0.103, -0.003],
  [1.694, 0.0815, 0.103, -0.006],
  [1.731, 0.0745, 0.095, -0.009],
  [1.759, 0.056, 0.072, -0.011],
  [1.774, 0.029, 0.038, -0.012],
  [1.778, 0.0, 0.0, -0.012],
];

/** Cabelo de mulher com volume: uma casca em volta da cabeça, aberta no rosto. */
function cabelao(m: Malha, solto: boolean): void {
  const N = 14;
  const abre = solto ? 0.82 : 0.98;
  // linhas da casca: do alto da cabeça até a ponta, com a folga por cima da pele
  const linhas = solto ? [1.79, 1.772, 1.735, 1.69, 1.64, 1.57, 1.5, 1.455] : [1.788, 1.77, 1.732, 1.69, 1.648, 1.605, 1.567];
  const raio = (y: number): [number, number, number] => {
    if (y >= 1.787) return [0, 0, -0.012];
    const Y = Math.max(y, 1.6);
    let i = CABECA.length - 2;
    while (i > 0 && CABECA[i][0] > Y) i--;
    const [a, b] = [CABECA[i], CABECA[i + 1]];
    const t = (Y - a[0]) / (b[0] - a[0]);
    const v = (k: number) => a[k] + (b[k] - a[k]) * t;
    // solto: cai por fora das orelhas e abre um pouco na ponta; preso: fecha na nuca
    const d = solto ? 0.017 + Math.max(0, 1.6 - y) * 0.1 : 0.011 - Math.max(0, 1.63 - y) * 0.12;
    return [v(1) + d, v(2) + d, v(3) - (solto ? 0.006 : 0.004)];
  };
  const pt = (y: number, j: number): [number, number, number] => {
    // do canto do rosto, por trás, até o outro canto; em cima da testa a casca fecha
    const testa = THREE.MathUtils.clamp((y - 1.7) / 0.035, 0, 1);
    const c = abre * (1 - testa) + 0.02 * testa;
    const a = c + (j / N) * (Math.PI * 2 - 2 * c);
    const [rx, rz, z] = raio(y);
    return [rx * Math.sin(a), y, z + rz * Math.cos(a)];
  };
  for (const lado of solto ? [1, -1] : [1]) {
    const base = m.pos.length / 3;
    linhas.forEach((y, i) => {
      for (let j = 0; j <= N; j++) {
        const p = pt(y, j);
        const n = new THREE.Vector3(p[0] * 1.5, i === 0 ? 1 : (y - 1.66) * 5, p[2]).normalize();
        if (i > 1) n.set(p[0], Math.max(0, y - 1.7) * 1.4, p[2] + 0.01).normalize();
        m.vert(new THREE.Vector3(...p).addScaledVector(n, lado < 0 ? -0.004 : 0), n.multiplyScalar(lado), 'cabelo', (j / N) * 3 % 1, 1 - i / linhas.length, (lado < 0 ? 0.6 : 1) * (i > 5 ? 0.9 : 1), OSSO.cabeca);
      }
    });
    for (let i = 0; i + 1 < linhas.length; i++) {
      for (let j = 0; j < N; j++) {
        const q = base + i * (N + 1) + j;
        m.tri(q, q + 1, q + N + 1);
        m.tri(q + 1, q + N + 2, q + N + 1);
      }
    }
  }
}

const cache = new Map<string, THREE.BufferGeometry>();

/** `leve`: 1 tem metade dos triângulos e 2 um quarto (para a gente da rua, vista de longe). */
export function corpo(f: Forma, leve: 0 | 1 | 2 = 0): THREE.BufferGeometry {
  const chave = JSON.stringify(f) + leve;
  let g = cache.get(chave);
  if (!g) {
    nivel = leve;
    g = monta(f);
    nivel = 0;
    cache.set(chave, g);
  }
  return g;
}

function monta({ mulher, barriga, saia, calca, tenis, manga, cabeca }: Forma): THREE.BufferGeometry {
  const m = new Malha();
  const J = JUNTA;
  const O = OSSO;
  const b = barriga ? 1 : 0;
  const f = mulher ? 1 : 0;

  // ---------- cabeça e pescoço ----------
  m.tubo(
    CABECA.map(([y, rx, rz, z], i) => ({ y, rx: rx * (1 - 0.05 * f), rz: rz * (1 - 0.03 * f), z, k: i < 3 ? 0.84 + i * 0.04 : 1, o: i < 2 ? O.tronco : O.cabeca, o2: O.cabeca, p2: i === 1 ? 0.5 : 0 })),
    12, 'cabeca', { faixa: FAIXA.cabeca, e: 2.15 },
  );
  const uvRosto = (x: number, y: number, z: number): [number, number] => [(Math.atan2(x, z) + Math.PI) / (2 * Math.PI), (y - FAIXA.cabeca[0]) / (FAIXA.cabeca[1] - FAIXA.cabeca[0])];
  const nariz: [number, number, number][] = [
    [0, 1.66, 0.1005],
    [-0.0175, 1.608, 0.0965],
    [0, 1.613, 0.123 - 0.005 * f],
    [0.0175, 1.608, 0.0965],
    [0, 1.603, 0.101],
  ];
  const nz = (i: number[], n: [number, number, number], k = 1) => m.folha(i.map((q) => nariz[q]), n, 'cabeca', O.cabeca, k, i.map((q) => uvRosto(...nariz[q])));
  nz([0, 1, 2], [-0.75, 0.2, 0.6]);
  nz([0, 2, 3], [0.75, 0.2, 0.6]);
  nz([1, 4, 2], [-0.3, -0.5, 0.8], 0.8);
  nz([4, 3, 2], [0.3, -0.5, 0.8], 0.8);
  for (const s of [-1, 1]) {
    // orelha colada na cabeça, um pouco aberta atrás
    const o: [number, number, number][] = [
      [s * 0.0795, 1.668, -0.002],
      [s * 0.0855, 1.674, -0.018],
      [s * 0.0885, 1.655, -0.031],
      [s * 0.084, 1.622, -0.02],
      [s * 0.0775, 1.612, -0.003],
    ];
    m.folha(o, [s * 0.9, 0, 0.45], 'pele', O.cabeca, 0.92);
    m.folha(o, [-s * 0.4, 0, -0.9], 'pele', O.cabeca, 0.78);
  }
  if (cabeca === 'coque' || cabeca === 'solto') cabelao(m, cabeca === 'solto');
  if (cabeca === 'bone' || cabeca === 'touca') {
    const t = cabeca === 'touca' ? 1 : 0;
    m.tubo(
      [
        { y: 1.687, rx: 0.087, rz: 0.11, z: -0.006, o: O.cabeca, k: 0.8 },
        { y: 1.706, rx: 0.0895 + 0.004 * t, rz: 0.1125 + 0.003 * t, z: -0.007, o: O.cabeca },
        { y: 1.75 + 0.012 * t, rx: 0.0815 + 0.012 * t, rz: 0.104 + 0.008 * t, z: -0.01, o: O.cabeca },
        { y: 1.782 + 0.016 * t, rx: 0.053 + 0.012 * t, rz: 0.068 + 0.01 * t, z: -0.012, o: O.cabeca },
        { y: 1.795 + 0.018 * t, rx: 0, rz: 0, z: -0.012, o: O.cabeca },
      ],
      10, 'bone', { e: 2.2 },
    );
    if (!t) {
      // aba curva
      const n = 6;
      const borda = (j: number, d: number): [number, number, number] => {
        const a = ((j / n) * 2 - 1) * 1.15;
        const [rx, rz] = [0.0875 + d * 0.012, 0.104 + d * 0.076 * Math.cos(a * 0.9)];
        return [rx * Math.sin(a), 1.701 - d * 0.012 - 0.012 * Math.sin(a) ** 2 * (0.3 + d), rz * Math.cos(a) - 0.004];
      };
      for (let j = 0; j < n; j++) {
        const q = [borda(j, 0), borda(j, 1), borda(j + 1, 1), borda(j + 1, 0)];
        m.folha(q, [0, 1, 0.1], 'bone', O.cabeca, 1, q.map(() => [0.5, 0.1]));
        m.folha(q, [0, -1, 0], 'bone', O.cabeca, 0.55, q.map(() => [0.5, 0.1]));
      }
    }
  } else if (cabeca === 'coque') {
    m.tubo(
      [0, 0.35, 0.75, 1].map((t) => ({ y: 1.655 + t * 0.082, rx: 0.047 * Math.sin(Math.PI * (0.06 + t * 0.88)), rz: 0.044 * Math.sin(Math.PI * (0.06 + t * 0.88)), z: -0.122, o: O.cabeca })),
      7, 'cabelo', { tampas: true },
    );
  }

  // ---------- tronco (camisa ou blusa) ----------
  /** Barriga: quanto o corpo cresce nesta altura. */
  const pan = (y: number) => b * Math.exp(-(((y - 1.04) / 0.13) ** 2));
  const T: [number, number, number, number, number][] = mulher
    ? [
        [saia ? 0.92 : 0.885, saia ? 0.148 : 0.17, saia ? 0.1 : 0.122, 0, 0.8],
        [0.98, saia ? 0.145 : 0.156, saia ? 0.101 : 0.11, 0, 1],
        [1.07, 0.133, 0.094, 0.003, 1],
        [1.17, 0.141, 0.104, 0.012, 1],
        [1.245, 0.153, 0.122, 0.022, 1],
        [1.31, 0.163, 0.109, 0.01, 1],
        [1.37, 0.163, 0.089, -0.002, 1],
        [1.408, 0.138, 0.076, -0.007, 1],
        [1.436, 0.1, 0.069, -0.011, 1],
        [1.458, 0.072, 0.064, -0.013, 0.85],
      ]
    : [
        [0.88, 0.178, 0.123, 0, 0.75],
        [0.96, 0.17, 0.114, 0, 1],
        [1.06, 0.161, 0.105, 0.002, 1],
        [1.16, 0.168, 0.109, 0.004, 1],
        [1.25, 0.18, 0.115, 0.006, 1],
        [1.325, 0.19, 0.11, 0.002, 1],
        [1.38, 0.188, 0.094, -0.004, 1],
        [1.415, 0.16, 0.08, -0.009, 1],
        [1.441, 0.115, 0.073, -0.012, 1],
        [1.462, 0.077, 0.068, -0.014, 0.85],
      ];
  m.tubo(
    T.map(([y, rx, rz, z, k], i) => ({ y, rx: rx + pan(y) * 0.026, rz: rz + pan(y) * 0.05, z: z + pan(y) * 0.036, k, o: i < 2 ? O.quadril : O.tronco, o2: O.tronco, p2: i === 1 ? 0.5 : 0 })),
    12, 'tronco', { faixa: FAIXA.tronco, e: 2.5 },
  );

  // ---------- braços: manga, braço, antebraço e mão ----------
  for (const s of [-1, 1]) {
    const ox = s * (J.ombroX - 0.02 * f);
    const br = s < 0 ? O.bracoL : O.bracoR;
    const an = s < 0 ? O.antebracoL : O.antebracoR;
    const g = 1 - 0.16 * f;
    if (manga) {
      m.tubo(
        [
          { y: 1.432, rx: 0.024, rz: 0.044, x: ox - s * 0.066, z: -0.009, o: O.tronco, o2: br, p2: 0.3 },
          { y: 1.424, rx: 0.04 * g, rz: 0.055 * g, x: ox - s * 0.034, z: -0.007, o: br, o2: O.tronco, p2: 0.4 },
          { y: 1.394, rx: 0.056 * g, rz: 0.063 * g, x: ox - s * 0.009, z: -0.004, o: br, o2: O.tronco, p2: 0.15 },
          { y: 1.345, rx: 0.062 * g, rz: 0.067 * g, x: ox + s * 0.001, o: br },
          { y: 1.28, rx: 0.061 * g, rz: 0.067 * g, x: ox + s * 0.004, o: br },
          { y: 1.2, rx: 0.063 * g, rz: 0.069 * g, x: ox + s * 0.006, o: br, k: 0.95 },
        ],
        8, 'manga',
      );
    }
    const B: [number, number, number, number, number][] = [
      // altura, raio x, raio z, quanto é do antebraço, claridade
      ...((manga
        ? [[1.24, 0.043, 0.046, 0, 0.7]]
        : [
            [1.43, 0.022, 0.04, 0, 1],
            [1.42, 0.036, 0.05, 0, 1],
            [1.39, 0.05, 0.058, 0, 1],
            [1.34, 0.055, 0.06, 0, 1],
            [1.27, 0.048, 0.053, 0, 1],
          ]) as [number, number, number, number, number][]),
      [1.17, 0.043, 0.047, 0, manga ? 0.95 : 1],
      [1.115, 0.037, 0.041, 0.35, 1],
      [1.085, 0.036, 0.041, 0.7, 1],
      [1.03, 0.038, 0.042, 1, 1],
      [0.95, 0.031, 0.035, 1, 1],
      [0.87, 0.022, 0.028, 1, 1],
      [0.835, 0.02, 0.036, 1, 1],
      [0.785, 0.017, 0.041, 1, 1],
      [0.735, 0.013, 0.032, 1, 0.94],
      [0.7, 0.008, 0.018, 1, 0.9],
    ];
    m.tubo(
      B.map(([y, rx, rz, p, k]) => ({ y, rx: rx * g, rz: rz * g, x: ox + s * (y > 1.425 ? -0.06 : y > 1.4 ? -0.032 : y > 1.38 ? -0.01 : 0.006), z: y < 1.1 ? 0.004 + (1.1 - y) * 0.03 : 0, k, o: br, o2: an, p2: p })),
      7, 'pele', { tampas: true },
    );
    // polegar
    m.tubo(
      [
        { y: 0.845, rx: 0.012, rz: 0.013, x: ox + s * 0.002, z: 0.036, o: an },
        { y: 0.805, rx: 0.011, rz: 0.012, x: ox - s * 0.004, z: 0.056, o: an },
        { y: 0.775, rx: 0.005, rz: 0.006, x: ox - s * 0.006, z: 0.06, o: an },
      ],
      4, 'pele',
    );
  }

  // ---------- quadril, pernas da bermuda ou saia ----------
  if (saia) {
    const S: [number, number, number, number][] = [
      [0.985, 0.15, 0.107, 0],
      [0.9, 0.172, 0.125, 0],
      [0.8, 0.182, 0.13, 0.35],
      [0.68, 0.184, 0.132, 1],
      [0.54, 0.19, 0.138, 1],
      [0.42, 0.2, 0.146, 1],
    ];
    // cada metade acompanha a perna do seu lado
    const base = m.pos.length / 3;
    m.tubo(S.map(([y, rx, rz], i) => ({ y, rx: rx + pan(y) * 0.027 + b * 0.008, rz: rz + pan(y) * 0.05 + b * 0.01, z: pan(y) * 0.036, o: O.quadril, k: i > 4 ? 0.95 : 1 })), 14, 'baixo', { faixa: FAIXA.baixo, e: 2.3 });
    for (let v = base; v < m.pos.length / 3; v++) {
      const y = m.pos[v * 3 + 1];
      const x = m.pos[v * 3];
      const p = THREE.MathUtils.clamp((0.92 - y) / 0.2, 0, 1);
      const d = THREE.MathUtils.clamp(0.5 + x / 0.08, 0, 1);
      m.si.splice(v * 4, 4, O.quadril, O.coxaL, O.coxaR, 0);
      m.sw.splice(v * 4, 4, 1 - p, p * (1 - d), p * d, 0);
    }
  } else {
    m.tubo(
      [
        { y: 0.975, rx: 0.15 + b * 0.015, rz: 0.1 + b * 0.02, z: b * 0.012, o: O.quadril },
        { y: 0.915, rx: 0.162 + b * 0.006, rz: 0.108 + b * 0.008, o: O.quadril },
        { y: 0.865, rx: 0.169, rz: 0.11, o: O.quadril },
        { y: 0.825, rx: 0.163, rz: 0.102, o: O.quadril, k: 0.98 },
        { y: 0.79, rx: 0.13, rz: 0.082, o: O.quadril, k: 0.86 },
        { y: 0.768, rx: 0.05, rz: 0.04, o: O.quadril, k: 0.7 },
      ],
      12, 'baixo', { faixa: FAIXA.baixo, e: 2.4, tampas: true },
    );
    for (const s of [-1, 1]) {
      const cx = s < 0 ? O.coxaL : O.coxaR;
      m.tubo(
        [
          { y: 0.905, rx: 0.062, rz: 0.088, x: s * (J.pernaX - 0.008), o: O.quadril, o2: cx, p2: 0.4 },
          { y: 0.85, rx: 0.077, rz: 0.105, x: s * (J.pernaX - 0.002), o: cx, o2: O.quadril, p2: 0.3 },
          { y: 0.78, rx: 0.084, rz: 0.107, x: s * J.pernaX, o: cx },
          { y: 0.66, rx: 0.085, rz: 0.1, x: s * (J.pernaX + 0.002), o: cx },
          ...(calca ? [] : [{ y: 0.53, rx: 0.089, rz: 0.099, x: s * (J.pernaX + 0.004), o: cx }]),
        ],
        9, 'baixo', { faixa: FAIXA.baixo },
      );
      if (calca) {
        const ca = s < 0 ? O.canelaL : O.canelaR;
        // [altura, raio x, raio z, centro z, quanto é da canela, claridade]
        const C: [number, number, number, number, number, number][] = [
          [0.662, 0.0852, 0.1, 0, 0, 1], [0.56, 0.077, 0.088, 0.002, 0, 1], [0.5, 0.071, 0.08, 0.004, 0.3, 0.94], [0.45, 0.069, 0.077, 0.002, 0.7, 0.97],
          [0.36, 0.068, 0.076, -0.006, 1, 1], [0.2, 0.066, 0.074, -0.006, 1, 1], [0.07, 0.068, 0.078, -0.002, 1, 0.9], [0.055, 0.05, 0.058, -0.002, 1, 0.5],
        ];
        m.tubo(C.map(([y, rx, rz, z, p, k]) => ({ y, rx, rz, x: s * (J.pernaX + 0.002), z, k, o: cx, o2: ca, p2: p, v: 0.5 + y * 0.1 })), 9, 'baixo');
      }
    }
  }
  for (const s of [-1, 1]) {
    const cx = s < 0 ? O.coxaL : O.coxaR;
    const ca = s < 0 ? O.canelaL : O.canelaR;
    const pe = s < 0 ? O.peL : O.peR;
    const L: [number, number, number, number, number, number][] = [
      // altura, raio x, raio z, centro z, quanto é da canela, claridade
      [0.62, 0.062, 0.068, 0.004, 0, 0.62],
      [0.54, 0.057, 0.062, 0.006, 0, 0.85],
      [0.495, 0.05, 0.055, 0.008, 0.3, 1],
      [0.445, 0.048, 0.053, 0.004, 0.7, 1],
      [0.38, 0.05, 0.056, -0.008, 1, 1],
      [0.31, 0.047, 0.053, -0.012, 1, 1],
      [0.2, 0.034, 0.039, -0.008, 1, 1],
      [0.1, 0.028, 0.032, -0.008, 1, 0.95],
      [0.05, 0.03, 0.036, -0.006, 1, 0.9],
    ];
    const px = s * (J.pernaX - 0.002);
    if (!calca) m.tubo(L.map(([y, rx, rz, z, p, k]) => ({ y, rx: rx * (1 - 0.06 * f), rz: rz * (1 - 0.06 * f), x: px, z, k, o: y < 0.08 ? ca : cx, o2: y < 0.08 ? pe : ca, p2: y < 0.08 ? 0.6 : p })), 8, 'pele');
    // pé: tubo deitado, do calcanhar aos dedos
    const deita = (p: THREE.Vector3) => new THREE.Vector3(px + p.x + s * Math.max(0, p.y) * 0.1, p.z, p.y);
    const comprido: [number, number, number, number][] = [
      [-0.062, 0.02, 0.016, 0.034],
      [-0.045, 0.031, 0.028, 0.042],
      [0.0, 0.034, 0.034, 0.047],
      [0.05, 0.037, 0.024, 0.038],
      [0.11, 0.043, 0.015, 0.03],
      [0.155, 0.038, 0.01, 0.026],
      [0.178, 0.02, 0.006, 0.023],
    ];
    if (tenis && !calca) m.tubo(L.slice(5).map(([y, rx, rz, z, p, k]) => ({ y: y + (y > 0.3 ? -0.03 : 0), rx: rx + 0.005, rz: rz + 0.005, x: px, z, k, o: y < 0.08 ? ca : cx, o2: y < 0.08 ? pe : ca, p2: y < 0.08 ? 0.6 : p })), 8, 'tira');
    const fechado = calca || tenis;
    const sapato = fechado ? 1.14 : 1;
    m.tubo(comprido.map(([t, rx, ry, cy]) => ({ y: t, rx: rx * sapato, rz: ry * sapato, z: cy + (fechado ? 0.004 : 0), o: pe, k: 0.97 })), fechado ? 9 : 7, fechado ? 'tira' : 'pele', { gira: deita, tampas: true });
    // sandália: sola e a tira em V
    m.tubo(
      [
        { y: 0, rx: 0.046, rz: 0.132, x: px + s * 0.006, z: 0.058, o: pe, k: 0.6 },
        { y: 0.017, rx: 0.047, rz: 0.134, x: px + s * 0.006, z: 0.058, o: pe },
      ],
      10, 'sola', { e: 2.6, tampas: true },
    );
    if (!fechado) for (const d of [-1, 1]) {
      const a: [number, number, number] = [px + s * 0.008, 0.044, 0.122];
      const c: [number, number, number] = [px + d * 0.041, 0.022, 0.02];
      const q: [number, number, number][] = [a, [px + d * 0.024, 0.056, 0.078], [px + d * 0.034, 0.058, 0.05], c, [px + d * 0.043, 0.024, 0.044], [px + s * 0.008 + d * 0.004, 0.038, 0.13]];
      m.folha(q, [d * 0.35, 0.95, 0.2], 'tira', pe, 1, undefined, true);
    }
  }
  // o pescoço é curto: a cabeça toda desce um pouco
  for (let v = 0; v < m.pos.length / 3; v++) {
    const c = (m.si[v * 4] === O.cabeca ? m.sw[v * 4] : 0) + (m.si[v * 4 + 1] === O.cabeca ? m.sw[v * 4 + 1] : 0);
    m.pos[v * 3 + 1] -= PESCOCO * c;
  }
  return m.geometria();
}
