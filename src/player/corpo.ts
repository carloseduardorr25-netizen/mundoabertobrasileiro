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
  olho: [192, 224, 32, 32],
  metal: [224, 224, 32, 32],
} as const;
export type Regiao = keyof typeof REGIAO;

/** Faixas de altura que cada região desenhada cobre (y de baixo, y de cima). */
export const FAIXA = { cabeca: [1.44, 1.78], tronco: [0.87, 1.47], baixo: [0.4, 0.98] } as const;

export type Corte = 'raspado' | 'luzes' | 'social' | 'degrade' | 'espetado' | 'moicano' | 'cacheado' | 'black' | 'surfista' | 'trancas' | 'careca';
export type Barba = 'cavanhaque' | 'cheia' | 'desenhada' | 'costeleta';

/** O corpo e o rosto de uma pessoa: tudo sai da mesma malha, que muda de forma. */
export interface Porte {
  corpo: 'normal' | 'magro' | 'forte' | 'gordo';
  /** Qual dos rostos (0 a 5). */
  rosto: number;
  velho: boolean;
  /** Cabelo com volume feito para mulher (sem isso, o corte). */
  cabelo?: Cabelo;
}
export type Cabelo = 'liso' | 'ondulado' | 'cacheado' | 'chanel' | 'rabo' | 'coque' | 'curto';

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
  /** Cabeça: cabelo curto, boné com aba (ou virada para trás), chapéu de pano, touca, cabelo preso ou solto. */
  cabeca: 'curto' | 'bone' | 'tras' | 'balde' | 'touca' | 'coque' | 'solto';
  /** Corte com volume (os outros são só pintados). */
  corte?: Corte;
  /** Barba com volume. */
  barba?: 'cheia' | 'cavanhaque';
  /** Gola dobrada. */
  gola?: boolean;
  /** Calça com chinelo: aparece o pé. */
  aberto?: boolean;
  /** Meia da cor do solado. */
  meia?: boolean;
  /** Sem camisa. */
  nu?: boolean;
  /** Corte só pintado, sem volume (raspado, tranças). */
  rente?: boolean;
  /** Bermuda curta (mulher). */
  curta?: boolean;
  /** As outras pessoas: o jeito do corpo e do rosto (ver gente.ts). */
  gente?: Porte;
  /** O corpo de quem joga, com dedos e rosto que mexe (ver classico.ts). */
  fino?: number;
  /** Músculo e gordura de quem joga, em décimos a mais que o corpo de começo (ver massa.ts). */
  massa?: [number, number];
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

export class Malha {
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
export const PESCOCO_FINO = 0.051;

/** A linha do cabelo: [ângulo a partir do meio da testa (graus), altura]. A mesma pintada no rosto. */
const LINHA: [number, number][] = [[0, 1.727], [25, 1.724], [50, 1.706], [67, 1.678], [77, 1.634], [84, 1.63], [88.6, 1.662], [107, 1.662], [115, 1.62], [126, 1.574], [180, 1.566]];
const LONGA: [number, number][] = [[0, 1.7], [22, 1.69], [44, 1.676], [58, 1.64], [70, 1.59], [110, 1.57], [135, 1.52], [180, 1.505]];
const naLinha = (l: [number, number][], a: number): number => {
  const g = Math.abs(THREE.MathUtils.radToDeg(a));
  let i = 0;
  while (i < l.length - 2 && l[i + 1][0] < g) i++;
  const [p, q] = [l[i], l[i + 1]];
  return p[1] + ((q[1] - p[1]) * (g - p[0])) / (q[0] - p[0]);
};
/** A cabeça esculpida tem outra forma: enquanto ela é montada, o cabelo e a barba seguem esta. */
let esculpida: ((a: number, y: number) => [p: THREE.Vector3, n: THREE.Vector3]) | null = null;
let altura = (y: number) => y;
export function sobreA(f: typeof esculpida, muda: (y: number) => number, faz: () => void): void {
  [esculpida, altura] = [(a, y) => f!(a, muda(y)), muda];
  faz();
  [esculpida, altura] = [null, (y) => y];
}
/** Um ponto da pele da cabeça, no ângulo (0 na frente) e na altura, e para onde é o lado de fora. */
function naCabeca(a: number, y: number): [p: THREE.Vector3, n: THREE.Vector3] {
  return esculpida!(a, y);
}
/** Um pano de pontos vira malha, com a normal tirada dos vizinhos. */
function pano(m: Malha, g: THREE.Vector3[][], cor: (i: number, j: number) => number, u: (j: number) => number, fecha: boolean): void {
  const base = m.pos.length / 3;
  const [L, N] = [g.length - 1, g[0].length - 1];
  g.forEach((l, i) =>
    l.forEach((p, j) => {
      const e = l[fecha && j === 0 ? N - 1 : Math.max(0, j - 1)];
      const d = l[fecha && j === N ? 1 : Math.min(N, j + 1)];
      const n = d.clone().sub(e).cross(g[Math.min(L, i + 1)][j].clone().sub(g[Math.max(0, i - 1)][j]));
      if (n.lengthSq() < 1e-13) n.set(0, 1, 0);
      if (n.dot(new THREE.Vector3(p.x, p.y - 1.64, p.z + 0.01)) < 0) n.negate();
      m.vert(p, n.normalize(), 'cabelo', u(j), 1 - i / L, cor(i, j), OSSO.cabeca);
    }),
  );
  for (let i = 0; i < L; i++) for (let j = 0; j < N; j++) {
    const q = base + i * (N + 1) + j;
    m.tri(q, q + 1, q + N + 1);
    m.tri(q + 1, q + N + 2, q + N + 1);
  }
}

/** Os cortes que têm volume por cima da pele: [voltas, fileiras, por onde passa a beirada, quanto sobe]. */
type Volume = { N: number; L: number; linha: (a: number) => number; sobe: (a: number, t: number, p: THREE.Vector3, i: number, j: number) => number };
const beira = (t: number, k = 6) => 1 - t ** k;
const graos = (i: number, j: number, k: number) => {
  const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
const CORTES: Partial<Record<Corte, Volume>> = {
  social: { N: 20, L: 7, linha: (a) => naLinha(LINHA, a), sobe: (a, t) => (0.008 + 0.005 * Math.max(0, Math.cos(a))) * beira(t, 5) },
  degrade: { N: 20, L: 6, linha: (a) => Math.max(1.713, naLinha(LINHA, a)), sobe: (a, t) => (0.013 + 0.006 * Math.max(0, Math.cos(a))) * beira(t, 7) },
  espetado: { N: 22, L: 7, linha: (a) => Math.max(1.7, naLinha(LINHA, a)), sobe: (a, t, _p, i, j) => (0.01 + ((i + j) % 2 ? 0.026 + 0.01 * graos(i, j, 3) : 0) * (0.75 + 0.45 * Math.cos(a))) * beira(t, 5) },
  moicano: { N: 40, L: 9, linha: (a) => Math.max(Math.abs(a) > 2.7 ? 1.6 : 1.7, naLinha(LINHA, a)), sobe: (_a, t, p, i, j) => 0.04 * Math.exp(-((p.x / 0.021) ** 2)) * beira(t, 4) * (0.86 + 0.2 * graos(i, j, 5)) - 0.004 },
  cacheado: { N: 24, L: 9, linha: (a) => naLinha(LINHA, a) + 0.004, sobe: (_a, t, _p, i, j) => (0.017 + 0.013 * graos(i, j % 24, 7)) * beira(t, 7) },
  black: { N: 24, L: 11, linha: (a) => naLinha(LINHA, a) + 0.003, sobe: (a, t, _p, i, j) => (0.052 - 0.01 * Math.max(0, Math.cos(a)) + 0.004 * graos(i, j % 24, 9)) * beira(t, 5) },
  surfista: { N: 26, L: 10, linha: (a) => naLinha(LONGA, a), sobe: (_a, t, _p, i, j) => (0.013 + 0.007 * t + 0.004 * graos(j % 26, 1, 2) * (i > 2 ? 1 : 0)) * beira(t, 9) + 0.002 },
};
export const VOLUME: ReadonlySet<Corte> = new Set(Object.keys(CORTES) as Corte[]);

const NORMAL: Volume = { N: 36, L: 9, linha: (a) => naLinha(LINHA, a), sobe: (a, t) => (0.005 + 0.002 * Math.max(0, Math.cos(a))) * beira(t, 5) };
export function cabeleira(m: Malha, corte?: Corte, menos = 1): void {
  const v = corte ? CORTES[corte]! : NORMAL;
  const { linha, sobe } = v;
  const [N, L] = (corte ? [v.N, v.L] : [24, 6]).map((q) => Math.max(4, Math.round((q * menos) / 2) * 2));
  // (o que cai abaixo da orelha não segue o pescoço)
  const solto = corte !== 'surfista' ? 1.54 : 1.6;
  const alto = 1.7775;
  const g: THREE.Vector3[][] = [];
  for (let i = 0; i <= L; i++) {
    const t = i / L;
    const l: THREE.Vector3[] = [];
    for (let j = 0; j <= N; j++) {
      const a = ((j % N) / N) * Math.PI * 2 - Math.PI;
      const y0 = linha(a);
      const y = y0 + (alto - y0) * Math.cos((t * Math.PI) / 2);
      const [p, n] = naCabeca(a, Math.max(y, solto));
      p.y = altura(y);
      const d = sobe(i ? a : 0, t, p, i, i === 0 ? 0 : j % N);
      if (!i) p.setX(0).setZ(-0.012);
      l.push(p.addScaledVector(i ? n : new THREE.Vector3(0, 1, 0), d));
    }
    g.push(l);
  }
  const crespo = corte === 'cacheado' || corte === 'black';
  pano(m, g, (i, j) => (i === L ? 0.72 : 1) * (crespo ? 0.72 + 0.34 * graos(i, j % N, 1) : 0.86 + 0.18 * graos(j % N, 0, 4)), (j) => ((j / N) * 6) % 1 * 0.44, true);
}

const cache = new Map<string, THREE.BufferGeometry>();
/** Quem monta o corpo de quem joga (classico.ts se apresenta aqui). */
let montador: ((f: Forma) => THREE.BufferGeometry) | null = null;
export const montaCom = (f: typeof montador): void => void (montador = f);
/** E o das outras pessoas (gente.ts). */
let daGente: ((f: Forma, leve: number) => THREE.BufferGeometry) | null = null;
export const montaGente = (f: typeof daGente): void => void (daGente = f);

/** `leve`: 0 é quem está perto; 1, 2 e 3 são a gente da rua, cada vez mais de longe. */
export function corpo(f: Forma, leve: 0 | 1 | 2 | 3 = 0): THREE.BufferGeometry {
  const chave = JSON.stringify(f) + leve;
  let g = cache.get(chave);
  if (!g) {
    nivel = leve > 1 ? 2 : leve ? 1 : 0;
    g = f.fino ? montador!(f) : daGente!(f, leve);
    nivel = 0;
    cache.set(chave, g);
  }
  return g;
}

const semMarca = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
/** O mesmo corpo para quem tem esqueleto próprio: sem a marca da boca e da pálpebra, que só a multidão entende (no esqueleto ela puxaria o ponto em dobro). */
export function corpoSolto(f: Forma, leve: 0 | 1 | 2): THREE.BufferGeometry {
  const g = corpo(f, leve);
  if (leve !== 1 || f.fino) return g;
  let s = semMarca.get(g);
  if (!s) {
    s = new THREE.BufferGeometry();
    for (const [nome, a] of Object.entries(g.attributes)) s.setAttribute(nome, a);
    s.setIndex(g.index);
    const [si, sw] = [g.getAttribute('skinIndex').clone(), g.getAttribute('skinWeight').clone()];
    for (let i = 0; i < sw.count; i++) si.setW(i, 0), sw.setW(i, 0);
    s.setAttribute('skinIndex', si);
    s.setAttribute('skinWeight', sw);
    semMarca.set(g, s);
  }
  return s;
}

/** Boné, chapéu de pano, touca ou coque. */
export function chapeu(m: Malha, cabeca: Forma['cabeca']): void {
  const O = OSSO;
  if (cabeca === 'balde') {
    m.tubo(
      [
        { y: 1.706, rx: 0.086, rz: 0.108, z: -0.006, o: O.cabeca, k: 0.5 },
        { y: 1.688, rx: 0.131, rz: 0.153, z: -0.004, o: O.cabeca, k: 0.7 },
        { y: 1.692, rx: 0.132, rz: 0.154, z: -0.004, o: O.cabeca },
        { y: 1.716, rx: 0.0935, rz: 0.116, z: -0.007, o: O.cabeca, k: 0.85 },
        { y: 1.76, rx: 0.087, rz: 0.109, z: -0.01, o: O.cabeca },
        { y: 1.79, rx: 0.077, rz: 0.097, z: -0.012, o: O.cabeca, k: 0.95 },
        { y: 1.796, rx: 0, rz: 0, z: -0.012, o: O.cabeca },
      ],
      14, 'bone', { e: 2.1 },
    );
  } else if (cabeca === 'bone' || cabeca === 'tras' || cabeca === 'touca') {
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
      const vira = cabeca === 'tras' ? -1 : 1;
      const borda = (j: number, d: number): [number, number, number] => {
        const a = ((j / n) * 2 - 1) * 1.15;
        const [rx, rz] = [0.0875 + d * 0.012, 0.104 + d * 0.076 * Math.cos(a * 0.9)];
        return [rx * Math.sin(a), 1.701 - d * 0.012 - 0.012 * Math.sin(a) ** 2 * (0.3 + d), (rz * Math.cos(a) - 0.004) * vira - (vira < 0 ? 0.014 : 0)];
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
}
