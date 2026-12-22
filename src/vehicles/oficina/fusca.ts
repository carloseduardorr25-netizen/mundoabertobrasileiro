import { type V2, type V3, contorno, curva1, lerp, linha, macio, menos, passos, soma } from './conta';
import { CAPRICHO, Forja, type Nivel, type Tinta } from './forja';
import { Lataria, type Pt, type Recorte, fresta, friso, meiaCana, picota } from './lataria';
import { fazAberto } from './fusca-aberto';
import { CHAO, type Ficha, giraEm, rodando } from './ficha';
import { ACO, BORRACHA, CROMO, ESCURO, PRETO, rodaDeCarro } from './roda';

/**
 * Fusquete 1300: o carro redondo de todo bairro, desenhado do zero. Medidas de verdade: 4,03 m de
 * comprimento, 1,54 de largura, 1,50 de altura e 2,40 entre os eixos.
 */
export const EIXO_F = 1.245;
export const EIXO_T = -1.155;
export const RODA_Y = 0.316;
export const RODA_X = 0.655;
/** Peças que se mexem. */
export const P = { frenteE: 1, frenteD: 2, tras: 3, volante: 4, portaE: 5, portaD: 6, capo: 7, tampa: 8 };
/** Peças que trocam de lado no espelho. */
export const ESPELHO = { [P.frenteE]: P.frenteD, [P.portaE]: P.portaD };
export const VOLANTE = { p: [0.36, 0.925, 0.31] as V3, giro: 0.5 };

const TINTA: Tinta = { cor: '#ffffff', rug: 0.16, lataria: 1 };
const FORRO: Tinta = { cor: '#cfc6b2', rug: 0.95 };
const NAPA: Tinta = { cor: '#3a2a20', rug: 0.62 };
const VIDRO: Tinta = { cor: '#16211d', rug: 0.03 };
const VIDRO_LONGE: Tinta = { cor: '#1a2226', rug: 0.06 };

// Meio carro, da frente para trás. Cada costela: meio (z, y), quina do capô ou do teto (x, y, z),
// linha da cintura (x, y, z), barriga da porta (x, y, z) e soleira (x, y, z).
type Costela = [V2, V3, V3, V3, V3];
const COSTELAS: Costela[] = [
  [[1.8, 0.36], [0.22, 0.36, 1.775], [0.33, 0.355, 1.72], [0.4, 0.35, 1.62], [0.42, 0.345, 1.55]],
  [[1.835, 0.47], [0.23, 0.47, 1.805], [0.345, 0.46, 1.74], [0.42, 0.42, 1.62], [0.44, 0.36, 1.5]],
  [[1.815, 0.585], [0.235, 0.58, 1.785], [0.355, 0.55, 1.7], [0.435, 0.46, 1.55], [0.455, 0.33, 1.42]],
  [[1.745, 0.7], [0.25, 0.69, 1.715], [0.375, 0.635, 1.62], [0.455, 0.5, 1.45], [0.475, 0.31, 1.32]],
  [[1.6, 0.805], [0.285, 0.785, 1.565], [0.41, 0.7, 1.47], [0.485, 0.53, 1.33], [0.5, 0.3, 1.22]],
  [[1.4, 0.89], [0.345, 0.862, 1.365], [0.465, 0.765, 1.285], [0.53, 0.56, 1.18], [0.545, 0.3, 1.1]],
  [[1.18, 0.95], [0.42, 0.917, 1.15], [0.53, 0.82, 1.09], [0.585, 0.585, 1.02], [0.585, 0.3, 0.97]],
  [[0.98, 0.988], [0.49, 0.955, 0.955], [0.588, 0.87, 0.915], [0.63, 0.6, 0.88], [0.62, 0.3, 0.86]],
  [[0.855, 1.008], [0.545, 0.975, 0.8], [0.622, 0.93, 0.775], [0.655, 0.61, 0.77], [0.64, 0.3, 0.77]],
  [[0.825, 1.02], [0.562, 1.0, 0.745], [0.634, 0.965, 0.7], [0.662, 0.62, 0.71], [0.645, 0.3, 0.71]],
  [[0.67, 1.195], [0.53, 1.165, 0.6], [0.645, 0.98, 0.56], [0.668, 0.62, 0.58], [0.65, 0.3, 0.58]],
  [[0.515, 1.37], [0.487, 1.325, 0.43], [0.65, 0.985, 0.42], [0.67, 0.62, 0.42], [0.652, 0.3, 0.42]],
  [[0.42, 1.418], [0.495, 1.362, 0.33], [0.655, 0.99, 0.32], [0.67, 0.62, 0.32], [0.652, 0.3, 0.32]],
  [[0.2, 1.47], [0.515, 1.395, 0.17], [0.66, 0.995, 0.17], [0.672, 0.62, 0.17], [0.653, 0.3, 0.17]],
  [[-0.08, 1.498], [0.525, 1.41, -0.08], [0.662, 0.998, -0.08], [0.673, 0.62, -0.08], [0.653, 0.3, -0.08]],
  [[-0.38, 1.486], [0.525, 1.395, -0.35], [0.66, 0.995, -0.35], [0.672, 0.62, -0.35], [0.652, 0.3, -0.35]],
  [[-0.65, 1.435], [0.515, 1.345, -0.6], [0.652, 0.985, -0.6], [0.665, 0.62, -0.58], [0.645, 0.3, -0.56]],
  [[-0.8, 1.388], [0.5, 1.285, -0.755], [0.64, 0.97, -0.78], [0.655, 0.62, -0.76], [0.635, 0.3, -0.72]],
  [[-0.975, 1.262], [0.475, 1.17, -0.925], [0.62, 0.945, -0.95], [0.635, 0.61, -0.93], [0.62, 0.3, -0.87]],
  [[-1.13, 1.125], [0.45, 1.045, -1.08], [0.595, 0.905, -1.1], [0.61, 0.6, -1.07], [0.6, 0.3, -1.0]],
  [[-1.26, 1.0], [0.42, 0.94, -1.21], [0.565, 0.85, -1.21], [0.58, 0.58, -1.18], [0.57, 0.3, -1.1]],
  [[-1.515, 0.815], [0.375, 0.775, -1.465], [0.505, 0.73, -1.39], [0.535, 0.55, -1.31], [0.53, 0.31, -1.22]],
  [[-1.69, 0.625], [0.355, 0.6, -1.64], [0.465, 0.585, -1.525], [0.5, 0.49, -1.4], [0.5, 0.33, -1.32]],
  [[-1.785, 0.46], [0.35, 0.45, -1.745], [0.45, 0.445, -1.625], [0.48, 0.42, -1.48], [0.485, 0.34, -1.41]],
  [[-1.8, 0.34], [0.34, 0.335, -1.765], [0.435, 0.335, -1.65], [0.47, 0.335, -1.53], [0.48, 0.335, -1.47]],
];

function corpo(): Lataria {
  return new Lataria(
    COSTELAS.map(([[zc, yc], q, c, b, s], i) => {
      const cabine = i > 8 && i < 19;
      const meio = (fx: number, fy: number): V3 => [q[0] * fx, lerp(yc, q[1], fy), lerp(zc, q[2], fy * 0.95)];
      const lado: V3 = [(q[0] + c[0]) / 2 + (cabine ? 0.012 : 0.022), (q[1] + c[1]) / 2 + (cabine ? 0 : 0.012), (q[2] + c[2]) / 2];
      const abaixo: V3 = [lerp(c[0], b[0], 0.4) + 0.008, lerp(c[1], b[1], 0.32), lerp(c[2], b[2], 0.32)];
      return [[0, yc, zc], meio(0.42, 0.13), meio(0.79, cabine ? 0.5 : 0.52), q, lado, c, abaixo, b, s];
    }),
  );
}

/** Linhas do para-lama vistas de fora: ângulo em volta da roda, raio da crista e o ponto da emenda com o corpo. */
interface Aba {
  eixo: number;
  /** [ângulo em graus, raio da crista, x da crista, raio da emenda]. */
  linhas: [number, number, number, number][];
  arco: number;
  farol: { x: number; y: number; z: number; r: number };
  onde: [number, number, number, number];
}

function paralama(c: Lataria, a: Aba, partes: number): { p: Lataria; emenda: V3[] } {
  const costelas = a.linhas.map(([g, R, xc, rj]) => {
    const s = (g * Math.PI) / 180;
    const no = (r: number, x: number): V3 => [x, RODA_Y + Math.sin(s) * r, a.eixo + Math.cos(s) * r];
    const e = no(rj, 0);
    // (a ponta da chapa entra um dedo no corpo: a emenda aparece onde as duas se cruzam)
    const { u, v } = c.acha('lado', [e[2], e[1]], a.onde);
    const emenda = soma(c.em(u, v), c.normal(u, v), -0.022);
    const m = (k: number) => a.arco + (R - a.arco) * k;
    const xm = lerp(emenda[0], xc, 0.55);
    return [emenda, no(lerp(rj, R, 0.75), xm), no(R, xc), no(m(0.93), lerp(xc, 0.768, 0.45)), no(m(0.7), lerp(xc, 0.768, 0.85)), no(m(0.35), 0.77), no(a.arco + 0.004, 0.768)];
  });
  const g = a.linhas.map((l) => l[0]);
  const risco = passos(a.linhas.length * partes, g[0], g[g.length - 1]).map((q): V2 => {
    const rj = curva1(g, a.linhas.map((l) => l[3]), q);
    const s = (q * Math.PI) / 180;
    return [a.eixo + Math.cos(s) * rj, RODA_Y + Math.sin(s) * rj];
  });
  const emenda = partes ? c.risca('lado', risco, a.onde).map((q) => soma(q.p, q.n, 0.001)) : [];
  // o bojo do farol (ou da lanterna) puxa a chapa para fora
  const { farol: l } = a;
  const s = Math.sign(l.z);
  const p = new Lataria(costelas, (p) => {
    const d = Math.hypot(p[0] - l.x, p[1] - l.y);
    if (d > l.r * 2.1 || p[2] * s < 1.3) return p;
    const k = 1 - macio(l.r * 1.02, l.r * 2.1, d);
    const z = Math.max(p[2] * s, lerp(p[2] * s, l.z * s, k));
    return [p[0], p[1], z * s];
  });
  return { p, emenda };
}

/** Divide cada vão da tabela em `k` partes. */
const malha = (t: number[], k: (i: number) => number): number[] => {
  const out: number[] = [];
  for (let i = 0; i + 1 < t.length; i++) for (let j = 0; j < k(i); j++) out.push(lerp(t[i], t[i + 1], j / k(i)));
  out.push(t[t.length - 1]);
  return out;
};

export function fazFusca(nivel: Nivel): { chapa: Forja; vidro: Forja | null; aberto: Forja } {
  const f = new Forja();
  const g = new Forja();
  const perto = nivel < 2;
  const fino = nivel === 0;
  f.capricho = g.capricho = CAPRICHO[nivel];
  const c = corpo();
  const { tu, tv } = c;
  const arco = [6, 4, 2, 1][nivel];
  const faixa = (i0: number, i1: number, j0: number, j1: number): [number, number, number, number] => [c.u(i0), c.u(i1), c.v(j0), c.v(j1)];

  // ------------------------------------------------------------ corpo e janelas
  const PARABRISA = contorno([[-0.505, 1.052, 0.06], [0.505, 1.052, 0.06], [0.432, 1.338, 0.075], [-0.432, 1.338, 0.075]], arco);
  const TRASEIRO = contorno([[-0.425, 1.155, 0.07], [0.425, 1.155, 0.07], [0.375, 1.345, 0.085], [-0.375, 1.345, 0.085]], arco);
  const PORTA = contorno([[0.6, 1.022, 0.025], [0.4, 1.275, 0.14], [0.24, 1.343, 0.3], [0.05, 1.358, 0.6], [-0.232, 1.358, 0.035], [-0.242, 1.022, 0.03]], arco);
  const QUEBRA = contorno([[-0.325, 1.022, 0.03], [-0.315, 1.355, 0.035], [-0.5, 1.335, 0.3], [-0.7, 1.255, 0.2], [-0.815, 1.135, 0.14], [-0.85, 1.022, 0.05]], arco);
  const cortes: Recorte[] = [
    { vista: 'frente', cont: PARABRISA, onde: faixa(8.5, 12, 0, 3.2) },
    { vista: 'frente', cont: TRASEIRO, onde: faixa(15.5, 20, 0, 3.2) },
    { vista: 'lado', cont: PORTA, onde: faixa(8.5, 15.5, 2.6, 6) },
    { vista: 'lado', cont: QUEBRA, onde: faixa(14.5, 19.5, 2.6, 6) },
  ];
  const curvas = [4, 2, 1, 1][nivel];
  const abre: Recorte[] = [
    { vista: 'lado', cont: riscoDaPorta(curvas), onde: faixa(8, 16, 2.6, 8) },
    { vista: 'malha', cont: riscoDoCapo(curvas > 2 ? 2 : 1), onde: [0, 1, 0, 1] },
    { vista: 'malha', cont: riscoDaTampa(curvas > 2 ? 2 : 1), onde: [0, 1, 0, 1] },
  ];
  const nu = nivel === 3 ? tu.filter((_, i) => ![1, 4, 10, 13, 15, 18, 22].includes(i)) : malha(tu, (i) => (fino && (i < 11 || i > 14) ? 2 : 1));
  const nv = nivel === 3 ? tv.filter((_, j) => ![1, 6].includes(j)) : malha(tv, (j) => (fino ? [3, 2, 2, 2, 1, 2, 1, 1][j] : j < 1 ? 2 : 1));
  const inicio = f.pontos;
  let [vidros, porta, capo, tampa]: [Pt[][][], Pt[][], Pt[][], Pt[][]] = [[], [], [], []];
  f.dosDois(() => {
    f.tinta(TINTA);
    const partes = c.chapa(f, nu, nv, [...cortes, ...abre]);
    [porta, capo, tampa] = partes.splice(cortes.length);
    vidros = partes;
    for (const [q, p] of [[P.portaE, porta], [P.capo, capo], [P.tampa, tampa]] as const) {
      f.peca = q;
      c.solda(f, p);
    }
    // vidros um dedo para dentro (o terceiro é o da porta)
    const v = perto ? g : f;
    v.tinta(perto ? VIDRO : VIDRO_LONGE, perto ? 0.4 : 1);
    const poe = () =>
      vidros.forEach((p, i) => {
        v.peca = i === 2 ? P.portaE : 0;
        c.solda(v, p, { afasta: perto ? -0.007 : -0.004 });
      });
    if (perto) g.dosDois(poe, ESPELHO);
    else poe();
    f.peca = g.peca = 0;
  }, ESPELHO);

  // riscos inteiros (os dois lados) das janelas da frente e de trás: a borracha dá a volta
  const meio = (cont: V2[], onde: [number, number, number, number]) => {
    const l = picota(cont, fino ? 0.09 : 0.17, true);
    return l.map(([x, y]) => {
      const r = c.risca('frente', [[Math.abs(x), y]], onde)[0];
      return x < 0 ? { p: [-r.p[0], r.p[1], r.p[2]] as V3, n: [-r.n[0], r.n[1], r.n[2]] as V3 } : r;
    });
  };
  if (nivel < 3) {
    const borracha = (r: { p: V3; n: V3 }[]) => {
      f.tinta(BORRACHA);
      friso(f, r, meiaCana(0.03, 0.009, perto ? 3 : 2), { fecha: true });
      if (!perto) return;
      f.tinta(CROMO);
      friso(f, r.map((q) => ({ p: soma(q.p, q.n, 0.0068), n: q.n })), meiaCana(0.007, 0.003, 2), { fecha: true });
    };
    borracha(meio(PARABRISA, cortes[0].onde));
    borracha(meio(TRASEIRO, cortes[1].onde));
    f.dosDois(() => {
      borracha(c.risca('lado', picota(QUEBRA, fino ? 0.1 : 0.2, true), cortes[3].onde));
      f.peca = P.portaE;
      borracha(c.risca('lado', picota(PORTA, fino ? 0.1 : 0.2, true), cortes[2].onde));
      f.peca = 0;
    }, ESPELHO);
  }

  // ------------------------------------------------------------ para-lamas
  const frente = paralama(c, {
    eixo: EIXO_F,
    arco: 0.372,
    farol: { x: 0.545, y: 0.665, z: 1.795, r: 0.108 },
    onde: faixa(0, 10, 2, 8),
    linhas: [[-2, 0.505, 0.56, 0.47], [10, 0.545, 0.555, 0.52], [22, 0.58, 0.55, 0.545], [34, 0.622, 0.545, 0.565], [46, 0.628, 0.548, 0.575], [60, 0.598, 0.555, 0.565], [78, 0.556, 0.57, 0.53], [98, 0.528, 0.59, 0.5], [118, 0.508, 0.62, 0.482], [138, 0.505, 0.66, 0.485], [155, 0.522, 0.7, 0.505], [170, 0.552, 0.725, 0.538], [181, 0.585, 0.735, 0.57]],
  }, [3, 1, 1, 0][nivel]);
  const tras = paralama(c, {
    eixo: EIXO_T,
    arco: 0.362,
    farol: { x: 0.605, y: 0.6, z: -1.775, r: 0.092 },
    onde: faixa(14, 24, 2, 8),
    linhas: [[-2, 0.53, 0.735, 0.515], [12, 0.505, 0.725, 0.485], [30, 0.5, 0.705, 0.475], [50, 0.525, 0.68, 0.495], [70, 0.556, 0.655, 0.52], [90, 0.572, 0.645, 0.52], [110, 0.572, 0.635, 0.505], [128, 0.572, 0.625, 0.485], [143, 0.588, 0.615, 0.475], [156, 0.622, 0.61, 0.475], [169, 0.648, 0.61, 0.495], [181, 0.652, 0.615, 0.49]],
  }, [3, 1, 1, 0][nivel]);
  f.dosDois(() => {
    for (const { p, emenda } of [frente, tras]) {
      const antes = f.pontos;
      const pu = nivel === 3 ? p.tu.filter((_, i) => i % 2 === 0) : malha(p.tu, (i) => (fino ? (p === frente.p ? (i > 0 && i < 6 ? 3 : 2) : i > 5 ? 3 : 2) : 1));
      const pv = nivel === 3 ? [p.tv[0], p.tv[2], p.tv[4], p.tv[6]] : malha(p.tv, (j) => (fino ? [1, 2, 2, 2, 2, 1][j] : 1));
      f.tinta(TINTA);
      p.chapa(f, pu, pv, []);
      if (nivel === 3) continue;
      // beirada dobrada, emenda com o corpo e o lado de dentro, escuro
      const beira = pu.map((u) => ({ p: p.em(u, 1), n: p.normal(u, 1) }));
      f.tubo(beira.map((q) => soma(q.p, [1, 0, 0], -0.007)), 0.008, perto ? 6 : 4);
      f.tinta(BORRACHA);
      f.tubo(emenda, 0.0075, perto ? 5 : 3);
      f.tinta(ESCURO);
      p.chapa(f, p.tu.filter((_, i) => i % 2 === 0), [p.tv[0], p.tv[2], p.tv[4], p.tv[6]], [], { afasta: -0.012, vira: true });
      f.sombreia((q, n) => 1 - 0.35 * macio(0.6, 0.3, q[1]) * macio(0.4, -0.4, n[1]), antes);
    }
  });

  // ------------------------------------------------------------ estribo, assoalho e para-choques
  f.dosDois(() => {
    const cam: V3[] = [[0.695, 0.335, 0.76], [0.695, 0.335, 0.4], [0.695, 0.335, 0], [0.695, 0.335, -0.4], [0.695, 0.335, -0.68]];
    f.tinta(BORRACHA);
    f.varre(cam, [0, 1, 0], [[-0.09, 0], [0.066, 0]], {});
    if (perto) {
      f.tinta({ cor: '#2b2b2c', rug: 0.8 });
      for (let k = 0; k < 6; k++) f.varre(cam, [0, 1, 0], meiaCana(0.01, 0.004, 2).map(([a, b]) => [a - 0.045 + k * 0.019, b]), {});
    }
    f.tinta(TINTA);
    f.varre(cam, [0, 1, 0], [[0.066, 0.002], [0.078, -0.004], [0.082, -0.018], [0.078, -0.036], [0.06, -0.042], [-0.09, -0.042]], { tampas: true });
    if (nivel < 3) {
      f.tinta(CROMO);
      f.em([0.7765, 0.318, 0], [0, 0, 0], () => f.varre([[0, 0, 0.72], [0, 0, -0.64]], [1, 0, 0], meiaCana(0.013, 0.005, perto ? 4 : 2)));
    }
    // assoalho
    f.tinta(ESCURO);
    f.superficie(nivel === 3 ? [0, 12, 24] : [0, 2, 4, 6, 8, 14, 18, 20, 22, 24], [0, 0.8, 1], (i, k) => {
      const q = COSTELAS[Math.max(0, Math.min(24, Math.round(i)))][4];
      return [q[0] * k, k < 1 ? 0.21 + (k > 0 ? 0.01 : 0) : q[1], q[2]];
    });
  });

  const lamina = (z: number): V3[] => {
    const s = Math.sign(z);
    const meia: V3[] = [[0, 0.44, 0], [0.25, 0.44, -0.004], [0.48, 0.44, -0.028], [0.63, 0.44, -0.062], [0.725, 0.44, -0.12], [0.768, 0.44, -0.2]];
    const todo = [...meia.slice(1).reverse().map(([x, y, d]) => [-x, y, d] as V3), ...meia].map(([x, y, d]) => [x * s, y, z + d * s] as V3);
    return linha(todo, [22, 14, 10, 6][nivel]);
  };
  for (const z of [2.0, -1.985]) {
    const cam = lamina(z);
    const s = Math.sign(z);
    const fora = cam.map((_, i) => {
      const t = menos(cam[Math.min(cam.length - 1, i + 1)], cam[Math.max(0, i - 1)]);
      // T = +x na frente; para fora = T × y... no sentido do para-choque
      return [-t[2], 0, t[0]] as V3;
    }).map((n) => (n[2] * s < 0 ? (n.map((q) => -q) as V3) : n));
    f.tinta(CROMO);
    f.varre(cam, fora, nivel === 3 ? [[-0.055, -0.01], [0, 0.014], [0.055, -0.01]] : [[-0.056, -0.016], [-0.054, -0.004], [-0.044, 0.006], [-0.02, 0.012], [0.02, 0.012], [0.044, 0.006], [0.054, -0.004], [0.056, -0.016]]);
    f.tinta(ESCURO);
    f.varre(cam, fora, [[0.056, -0.016], [-0.056, -0.016]].map(([a, b]) => [a, b] as V2));
    if (nivel === 3) continue;
    f.tinta(BORRACHA);
    f.varre(cam.slice(2, -2), fora.slice(2, -2), [[-0.013, 0.0125], [-0.011, 0.019], [0.011, 0.019], [0.013, 0.0125]]);
    f.dosDois(() => {
      f.tinta(PRETO);
      f.em([0.34, 0.42, z - 0.12 * s], [0, 0, 0], () => f.caixa(0.05, 0.05, 0.24, 0.008));
    });
  }

  // ------------------------------------------------------------ rodas
  const roda: Tinta = { cor: '#b9bab4', rug: 0.42, metal: 0.25 };
  const fazRoda = (z: number, peca: number) => {
    f.peca = peca;
    f.em([RODA_X, RODA_Y, z], [0, 0, 0], () => rodaDeCarro(f, nivel, { raio: RODA_Y, largura: 0.152, aro: 0.196, roda, calota: 0.112 }));
    f.peca = 0;
  };
  f.dosDois(() => fazRoda(EIXO_F, P.frenteE), ESPELHO);
  f.dosDois(() => fazRoda(EIXO_T, P.tras));

  const aberto = fazAberto(nivel, c, { vidro: vidros[2], porta, capo, tampa });
  if (nivel === 3) {
    // de longe bastam os faróis e as lanternas pintados
    f.dosDois(() => {
      f.tinta({ cor: '#d9dcd8', rug: 0.2 });
      f.em([0.545, 0.665, 1.802], [0, 0, 0], () => f.disco(0.1, 8));
      f.tinta({ cor: '#8e1712', rug: 0.25 });
      f.em([0.605, 0.6, -1.782], [0, Math.PI, 0], () => f.disco(0.085, 8));
    });
    f.sombreia((p, n) => 1 - 0.45 * macio(0.5, 0.1, p[1]) * macio(0.7, -0.3, n[1]), inicio);
    return { chapa: f, vidro: null, aberto };
  }
  detalhes(f, g, c, perto, faixa);
  // claridade: escurece embaixo e nas dobras viradas para o chão
  f.sombreia((p, n, peca) => (peca === P.volante ? 1 : 1 - 0.42 * macio(0.55, 0.1, p[1]) * macio(0.75, -0.35, n[1])), inicio);
  if (perto) dentro(f, c, [...cortes, abre[0]]);
  g.tinta({ cor: '#000000', rug: 1 }, 0.72);
  g.peca = CHAO;
  g.adesivo([0, 0.018, 0.04], 2.0, 4.5, [0, 1, 0], [0, 0, 1], 'sombra');
  return { chapa: f, vidro: g, aberto };
}

function detalhes(f: Forja, g: Forja, c: Lataria, perto: boolean, faixa: (i0: number, i1: number, j0: number, j1: number) => [number, number, number, number]): void {
  const k = perto ? 1 : 0.45;
  const s = (n: number) => Math.max(6, Math.round(n * k));

  // frestas: porta, capô e tampa do motor (cada uma vai com a peça dela)
  f.tinta(ESCURO);
  f.dosDois(() => {
    f.peca = P.portaE;
    friso(f, c.risca('lado', picota(riscoDaPorta(perto ? 4 : 2), 0.08, true), faixa(8, 16, 2.6, 8)), fresta(0.006), { fecha: true });
    f.peca = P.capo;
    friso(f, c.segue(riscoDoCapo(perto ? 4 : 2)), fresta(0.006));
    f.peca = P.tampa;
    friso(f, c.segue(riscoDaTampa(perto ? 4 : 2)), fresta(0.006));
    f.peca = 0;
    // dobradiças da porta
    f.tinta(TINTA);
    for (const y of [0.52, 0.86]) f.tubo([[DOBRADICA.porta.p[0] - (y > 0.8 ? 0.01 : -0.004), y - 0.03, 0.676], [DOBRADICA.porta.p[0] - (y > 0.8 ? 0.012 : -0.004), y + 0.03, 0.676]], 0.011, s(6), { tampas: true });
  }, ESPELHO);

  // calha do teto e frisos cromados (o da cintura vai em três pedaços: o do meio é da porta)
  f.dosDois(() => {
    f.tinta(TINTA);
    friso(f, c.segue(passos(s(20), 9.6, 17.8).map((i) => [i, 3] as V2)), meiaCana(0.022, 0.016, 2), { tampas: true });
    f.tinta(CROMO);
    const LINHA = 5.08;
    const [a, b] = [0.664, -0.285].map((z) => c.costela(z, LINHA, 8, 18));
    for (const [de, ate, peca, n] of [[7.75, a - 0.02, 0, 4], [a + 0.02, b - 0.02, P.portaE, 12], [b + 0.02, 19.4, 0, 10]]) {
      f.peca = peca;
      friso(f, c.segue(passos(Math.max(3, Math.round(n * k)), de, ate).map((i) => [i, LINHA] as V2)), meiaCana(0.015, 0.006, perto ? 3 : 2), { tampas: true });
    }
    f.peca = 0;
  }, ESPELHO);
  f.tinta(CROMO);
  f.peca = P.capo;
  friso(f, c.segue(passos(s(14), 7.7, 3.7).map((i) => [i, 0] as V2)), meiaCana(0.013, 0.005, perto ? 3 : 2), { tampas: true });
  f.peca = 0;

  // faróis: aro cromado, espelho e vidro
  f.dosDois(() => {
    f.em([0.545, 0.665, 1.795], [0, -Math.PI / 2, 0], () => {
      f.tinta(CROMO);
      f.torno(perto ? [[0.113, -0.03], [0.112, 0.004], [0.106, 0.014], [0.098, 0.014], [0.093, -0.002]] : [[0.113, -0.03], [0.11, 0.012], [0.094, 0.004]], s(24));
    });
    f.tinta({ cor: '#ffffff', metal: 0.55, rug: 0.16 });
    f.em([0.545, 0.665, 1.796], [0, 0, 0], () => f.disco(0.095, s(24), 'farol'));
    // piscas em cima do para-lama
    f.tinta(CROMO);
    f.bola([0.6, 0.868, 1.365], [0.034, 0.016, 0.068], s(10), 2, 0, Math.PI / 2);
    f.tinta({ cor: '#e07a10', rug: 0.12 });
    f.bola([0.6, 0.876, 1.373], [0.027, 0.03, 0.055], s(10), 3, 0, Math.PI / 2);
    // lanternas redondas
    f.em([0.605, 0.6, -1.775], [0, Math.PI / 2, 0], () => {
      f.tinta(CROMO);
      f.torno([[0.097, -0.02], [0.094, 0.008], [0.086, 0.008]], s(22));
    });
    f.tinta({ cor: '#ffffff', rug: 0.12 });
    f.em([0.605, 0.6, -1.78], [0, Math.PI, 0], () => f.disco(0.088, s(20), 'lanterna', 0.022));
  });
  if (perto) {
    g.dosDois(() => {
      g.tinta({ cor: '#dfe8ea', rug: 0.03 }, 0.08);
      g.em([0.545, 0.665, 1.803], [0, 0, 0], () => g.disco(0.095, 20, undefined, 0.026));
    });
  }

  // emblema, puxador do capô, placas
  const bico = c.segue([[3.2, 0], [1.75, 0]]);
  f.tinta(CROMO);
  f.peca = g.peca = P.capo;
  f.em(soma(bico[0].p, bico[0].n, 0.004), [Math.atan2(-bico[0].n[1], bico[0].n[2]), 0, 0], () => {
    f.disco(0.042, s(20), undefined, 0.006);
  });
  g.tinta({ cor: '#16181a', rug: 0.4 }, 1);
  g.em(soma(bico[0].p, bico[0].n, 0.0115), [Math.atan2(-bico[0].n[1], bico[0].n[2]), 0, 0], () => g.adesivo([0, 0, 0], 0.074, 0.074, [0, 0, 1], [0, 1, 0], 'emblema'));
  f.tinta(CROMO);
  f.tubo(linha([[-0.055, 0.545, 1.822], [-0.04, 0.548, 1.846], [0, 0.55, 1.852], [0.04, 0.548, 1.846], [0.055, 0.545, 1.822]], 8), 0.008, perto ? 6 : 4, { tampas: true });
  f.peca = 0;
  f.tinta({ cor: '#ffffff', rug: 0.5 });
  const chapa = (y: number, z: number, n: V3) => {
    f.adesivo([0, y, z], 0.4, 0.13, n, [0, 1, 0], 'placaCarro');
    const t = Math.atan2(-n[1], Math.abs(n[2]));
    f.tinta(ACO);
    f.em([0, y, z - Math.sign(n[2]) * 0.004], [t, n[2] < 0 ? Math.PI : 0, 0], () => f.caixa(0.405, 0.135, 0.006, 0.002));
    f.tinta({ cor: '#ffffff', rug: 0.5 });
  };
  chapa(0.335, 1.985, [0, 0, 1]);
  f.peca = g.peca = P.tampa;
  chapa(0.545, -1.795, [0, 0.24, -0.97]);
  // luz da placa e trinco da tampa
  const luz = c.segue([[21.75, 0], [23.25, 0]]);
  f.tinta(TINTA);
  f.em(soma(luz[0].p, luz[0].n, 0.004), [0.75, 0, 0], () => f.caixa(0.15, 0.045, 0.075, 0.02, 2));
  f.tinta(CROMO);
  f.em(soma(luz[1].p, luz[1].n, 0.01), [0.4, 0, 0], () => f.caixa(0.05, 0.025, 0.025, 0.008, 1));

  // grades de ar embaixo do vidro e na tampa
  f.tinta(ESCURO);
  f.dosDois(() => {
    const n = perto ? 9 : 5;
    f.peca = 0;
    for (let q = 0; q < n; q++) friso(f, c.segue([[19.35, 0.25 + (q * 2.0) / n], [19.5, 0.25 + (q * 2.0) / n], [19.72, 0.25 + (q * 2.0) / n]]), fresta(perto ? 0.012 : 0.02));
    f.peca = P.tampa;
    for (const [a, b] of [[0.3, 0.95], [1.2, 1.9]]) for (let q = 0; q < (perto ? 6 : 2); q++) friso(f, c.segue([[20.45, lerp(a, b, q / (perto ? 5 : 2))], [20.6, lerp(a, b, q / (perto ? 5 : 2))], [20.8, lerp(a, b, q / (perto ? 5 : 2))]]), fresta(perto ? 0.011 : 0.02));
  });
  if (perto) {
    // o relevo claro ao lado de cada fresta
    f.tinta(TINTA);
    f.dosDois(() => {
      f.peca = 0;
      for (let q = 0; q < 9; q++) friso(f, c.segue([[19.33, 0.33 + (q * 2.0) / 9], [19.5, 0.33 + (q * 2.0) / 9], [19.74, 0.33 + (q * 2.0) / 9]]), meiaCana(0.009, 0.006, 2));
      f.peca = P.tampa;
      for (const [a, b] of [[0.3, 0.95], [1.2, 1.9]]) for (let q = 0; q < 6; q++) friso(f, c.segue([[20.43, lerp(a, b, q / 5) + 0.07], [20.6, lerp(a, b, q / 5) + 0.07], [20.82, lerp(a, b, q / 5) + 0.07]]), meiaCana(0.009, 0.006, 2));
    });
    // letreiro cromado na tampa
    const l = c.segue([[21.9, 1.75]])[0];
    g.tinta({ cor: '#d5d8da', metal: 1, rug: 0.18 }, 1);
    g.adesivo(soma(l.p, l.n, 0.004), 0.2, 0.05, l.n, [0, 1, 0], 'letreiroFusca');
    const m = c.segue([[21.9, -1.75 + 3.5]])[0];
    g.adesivo([-m.p[0], m.p[1] + 0.003, m.p[2] - 0.003], 0.09, 0.036, [-m.n[0], m.n[1], m.n[2]], [0, 1, 0], 'letreiroMotor');
  }

  f.peca = g.peca = 0;

  // escapamento: duas ponteiras
  f.dosDois(() => {
    f.tinta(CROMO);
    f.tubo([[0.2, 0.27, -1.62], [0.2, 0.268, -1.8], [0.2, 0.262, -1.965]], 0.019, s(10));
    f.tinta(ESCURO);
    f.em([0.2, 0.262, -1.96], [0, Math.PI, 0], () => f.disco(0.018, s(10)));
  });
  f.tinta({ cor: '#3c3a38', rug: 0.7, metal: 0.4 });
  f.em([0, 0.27, -1.6], [0, 0, Math.PI / 2], () => f.tubo([[0, -0.32, 0], [0, 0.32, 0]], 0.065, s(10), { tampas: true }));
  // eixos e chapas de baixo
  f.tinta({ cor: '#1c1b1a', rug: 0.85 });
  f.tubo([[-0.56, RODA_Y, EIXO_T], [0.56, RODA_Y, EIXO_T]], 0.035, 6);
  f.tubo([[-0.56, RODA_Y - 0.03, EIXO_F], [0.56, RODA_Y - 0.03, EIXO_F]], 0.045, 6);

  // maçanetas, retrovisores (vão com a porta), limpadores e antena
  f.peca = P.portaE;
  f.dosDois(() => {
    const [a, b] = c.risca('lado', [[-0.255, 0.885], [-0.125, 0.885]], faixa(12, 16, 4, 7));
    f.tinta(CROMO);
    f.tubo(linha([soma(a.p, a.n, 0.002), soma(a.p, a.n, 0.022), soma(b.p, b.n, 0.026), soma(b.p, b.n, 0.002)], perto ? 8 : 3), 0.0085, perto ? 5 : 3, { tampas: true });
    // retrovisor redondo
    const [e] = c.risca('lado', [[0.56, 0.965]], faixa(9, 13, 4, 7));
    f.tubo(linha([e.p, soma(e.p, [0.045, 0.02, -0.002]), soma(e.p, [0.09, 0.075, -0.01])], perto ? 6 : 3), 0.006, perto ? 6 : 4);
    f.em(soma(e.p, [0.098, 0.105, -0.012]), [0, Math.PI - 0.12, 0], () => {
      f.em([0, 0, 0], [0, -Math.PI / 2, 0], () => f.torno([[0.05, -0.004], [0.053, 0.002], [0.05, 0.007], [0.047, 0.004]], s(18)));
      f.tinta({ cor: '#cfd9de', metal: 1, rug: 0.03 });
      f.em([0, 0, 0.0045], [0, 0, 0], () => f.disco(0.048, s(18)));
      f.tinta(CROMO);
      f.em([0, 0, -0.002], [0, Math.PI, 0], () => f.disco(0.0515, s(18), undefined, 0.02));
    });
  }, ESPELHO);
  f.peca = 0;
  if (perto) {
    f.tinta(PRETO);
    for (const x of [0.1, -0.34]) {
      const pts = c.risca('frente', [[Math.abs(x), 1.058], [Math.abs(x + 0.17), 1.075], [Math.abs(x + 0.34), 1.105]], faixa(8.5, 12, 0, 3.2)).map((q, i) => {
        const lado = [x, x + 0.17, x + 0.34][i] < 0 ? -1 : 1;
        return [q.p[0] * lado, q.p[1] + 0.004, q.p[2] + 0.013] as V3;
      });
      f.tubo(linha(pts, 5), 0.005, 4);
      f.tubo([soma(pts[0], [0, -0.03, 0.012]), pts[1]], 0.0035, 4);
    }
    f.tinta(CROMO);
    f.tubo([[-0.6, 0.955, 0.72], [-0.608, 1.2, 0.69], [-0.618, 1.62, 0.6]], (t) => 0.004 - t * 0.0025, 4);
    f.bola([-0.618, 1.622, 0.6], 0.005, 6, 4);
  }
  // divisão do vidro da porta (o quebra-vento)
  f.peca = P.portaE;
  f.dosDois(() => {
    f.tinta(CROMO);
    const r = c.risca('lado', [[0.335, 1.025], [0.33, 1.15], [0.325, 1.305]], faixa(8.5, 15.5, 2.6, 6));
    friso(f, r, meiaCana(0.016, 0.005, 2));
  }, ESPELHO);
  f.peca = 0;
}

/** Junta pontos entre os do risco, para ele acompanhar a curva da chapa. */
function densa(pts: V2[], k: number): V2[] {
  return linha(pts.map(([a, b]) => [a, b, 0]), (pts.length - 1) * k).map((p) => [p[0], Math.max(0, p[1])]);
}

/** Bancos, painel, volante e forro. */
function dentro(f: Forja, c: Lataria, cortes: Recorte[]): void {
  const desde = f.pontos;
  const nu = c.tu.slice(9, 21);
  f.dosDois(() => {
    for (const [t, nv] of [[FORRO, c.tv.slice(0, 6)], [{ cor: '#5c4535', rug: 0.8 }, c.tv.slice(5)]] as const) {
      f.tinta(t);
      const porta = c.chapa(f, nu, nv, cortes, { afasta: -0.028, vira: true })[cortes.length - 1];
      f.peca = P.portaE;
      c.solda(f, porta, { afasta: -0.045, vira: true });
      f.peca = 0;
    }
  }, ESPELHO);
  // assoalho e túnel
  f.tinta({ cor: '#1b1a19', rug: 0.95 });
  f.em([0, 0.24, 0.05], [0, 0, 0], () => f.caixa(1.24, 0.03, 1.8, 0.01));
  f.em([0, 0.3, -0.05], [0, 0, 0], () => f.caixa(0.2, 0.16, 1.55, 0.05));
  f.tinta({ cor: '#3a3a3b', rug: 0.7 });
  for (const x of [0.22, 0.34, 0.47]) f.em([x, 0.31, 0.56], [-0.7, 0, 0], () => f.caixa(0.06, 0.09, 0.012, 0.004));
  f.tinta({ cor: '#1b1a19', rug: 0.95 });
  f.em([0, 0.58, 0.79], [-0.35, 0, 0], () => f.caixa(1.2, 0.72, 0.04, 0.01));
  // laterais dos pés, na frente da porta
  f.dosDois(() => f.em([0.568, 0.5, 0.77], [0, 0, 0], () => f.caixa(0.03, 0.54, 0.24, 0.01)));
  f.em([0, 0.88, -1.02], [0.1, 0, 0], () => f.caixa(0.96, 0.04, 0.26, 0.01));
  // painel na cor do carro, com o relógio grande na frente do volante
  f.tinta(TINTA);
  f.em([0, 0.885, 0.655], [-0.12, 0, 0], () => f.caixa(1.2, 0.2, 0.06, 0.025));
  f.tinta(PRETO);
  f.em([0, 0.985, 0.69], [0, 0, 0], () => f.caixa(1.0, 0.028, 0.16, 0.012, 1));
  f.em([-0.32, 0.875, 0.622], [-0.12, 0, 0], () => f.caixa(0.36, 0.1, 0.01, 0.004));
  f.em([0.02, 0.89, 0.62], [-0.12, 0, 0], () => f.caixa(0.17, 0.06, 0.012, 0.004));
  f.tinta(CROMO);
  for (const x of [-0.05, 0.09]) f.em([x, 0.885, 0.612], [0, Math.PI, 0], () => f.disco(0.011, 8, undefined, 0.008));
  f.em([VOLANTE.p[0], 0.897, 0.62], [0, Math.PI / 2, 0], () => f.torno([[0.076, -0.01], [0.077, 0.008], [0.071, 0.01], [0.069, 0.002]], 22));
  f.tinta({ cor: '#ffffff', rug: 0.35 });
  f.em([VOLANTE.p[0], 0.897, 0.6165], [0, Math.PI, 0], () => f.disco(0.071, 22, 'velocimetro'));

  // bancos
  const banco = (x: number) => {
    f.tinta(NAPA);
    f.em([x, 0.345, -0.1], [-0.1, 0, 0], () => {
      f.caixa(0.48, 0.15, 0.5, 0.05);
      f.tinta({ cor: '#7a5a42', rug: 0.7 });
      f.em([0, 0.0765, 0], [-Math.PI / 2, 0, 0], () => f.adesivo([0, 0, 0], 0.38, 0.4, [0, 0, 1], [0, 1, 0], 'banco'));
      f.tinta(NAPA);
    });
    f.em([x, 0.7, -0.41], [-0.26, 0, 0], () => {
      f.caixa(0.47, 0.62, 0.13, 0.055, 2);
      f.tinta({ cor: '#7a5a42', rug: 0.7 });
      f.adesivo([0, 0.01, 0.0665], 0.37, 0.5, [0, 0, 1], [0, 1, 0], 'banco');
    });
    f.tinta(ACO);
    for (const q of [-0.18, 0.18]) f.em([x + q, 0.265, -0.1], [0, 0, 0], () => f.caixa(0.03, 0.06, 0.44, 0.005));
  };
  banco(0.345);
  banco(-0.345);
  f.tinta(NAPA);
  f.em([0, 0.4, -0.73], [-0.06, 0, 0], () => f.caixa(1.16, 0.17, 0.42, 0.06));
  f.em([0, 0.7, -0.96], [-0.26, 0, 0], () => f.caixa(1.14, 0.5, 0.13, 0.055, 2));

  // câmbio, freio de mão, espelho e pedais
  f.tinta(ACO);
  f.tubo(linha([[0, 0.42, 0.26], [0, 0.54, 0.24], [0, 0.68, 0.17]], 5), 0.006, 6);
  f.tubo([[0.0, 0.42, -0.06], [0, 0.47, 0.12]], 0.01, 6);
  f.tinta(PRETO);
  f.bola([0, 0.7, 0.163], 0.022, 8, 5);
  f.em([0, 1.335, 0.42], [0.1, 0, 0], () => f.caixa(0.2, 0.05, 0.02, 0.009, 1));
  f.tubo([[0, 1.335, 0.43], [0, 1.385, 0.45]], 0.006, 5);

  // volante: aro fino, dois raios e a buzina
  f.peca = P.volante;
  f.em(VOLANTE.p, [Math.PI + VOLANTE.giro, 0, 0], () => {
    f.tinta({ cor: '#141414', rug: 0.4 });
    f.tubo(passos(24).slice(0, -1).map((t) => [Math.cos(t * Math.PI * 2) * 0.195, Math.sin(t * Math.PI * 2) * 0.195, 0] as V3), 0.0115, 5, { fecha: true });
    f.tinta(ACO);
    for (const s of [-1, 1]) f.tubo(linha([[s * 0.19, -0.02, 0], [s * 0.1, 0.004, 0.028], [s * 0.02, 0.012, 0.04]], 5), 0.007, 5);
    f.tinta(PRETO);
    f.bola([0, 0.01, 0.035], [0.042, 0.042, 0.02], 10, 4);
  });
  f.peca = 0;
  f.tinta(PRETO);
  f.tubo([[VOLANTE.p[0], VOLANTE.p[1], VOLANTE.p[2] + 0.02], [VOLANTE.p[0], 0.72, 0.72]], 0.02, 8);

  // dentro do carro é mais escuro, ainda mais perto do chão
  f.sombreia((p, _, peca) => (peca === P.portaE || peca === P.portaD ? 0.85 : 0.4 + 0.34 * macio(0.35, 1.2, p[1])), desde);
}

const COLUNA: V3 = [0, Math.sin(VOLANTE.giro), -Math.cos(VOLANTE.giro)];
/** Dobradiças: por onde passa o eixo e quanto abre (rad). */
const DOBRADICA = { porta: { p: [0.664, 0, 0.672] as V3, abre: 1.12 }, capo: { p: [0, 1.004, 0.925] as V3, abre: 0.98 }, tampa: { p: [0, 1.012, -1.252] as V3, abre: 0.86 } };

/** Onde as mãos pegam: maçaneta, quina de cima da porta, alça de puxar por dentro e a ponta de cada tampa. */
export const PORTAS = { porta: [P.portaE, P.portaD], macaneta: [0.695, 0.885, -0.19], quina: [0.6, 1.03, -0.262], alca: [0.595, 0.838, 0.1], tras: -0.285, soleira: 0.35, piso: 0.255, meia: 0.655, painel: [0.985, 0.6] } as const;
export const CAPO = { peca: P.capo, ponta: [0.11, 0.535, 1.835] } as const;
export const TAMPA = { peca: P.tampa, ponta: [0.12, 0.46, -1.8] } as const;
/** Risco da porta visto de lado (z, y): acompanha o arco da janela em cima e o estribo embaixo. */
export const riscoDaPorta = (seg: number): V2[] => contorno([[0.668, 0.985, 0.02], [0.655, 0.352, 0.06], [-0.285, 0.347, 0.06], [-0.285, 1.387, 0.03], [0.06, 1.385, 0.6], [0.26, 1.368, 0.3], [0.42, 1.29, 0.14]], seg);
/** Metade do risco das duas tampas, em (costela, linha): o porta-malas, na frente, e o motor, atrás. */
export const riscoDoCapo = (k: number): V2[] => densa([[7.9, 0], [7.88, 1], [7.8, 2], [7.6, 2.75], [7.2, 3.02], [6.5, 3.1], [5.5, 3.1], [4.5, 3.05], [3.5, 3], [2.6, 2.9], [1.9, 2.6], [1.5, 2], [1.32, 1], [1.28, 0]], k);
export const riscoDaTampa = (k: number): V2[] => densa([[20.05, 0], [20.03, 1], [20.05, 2], [20.25, 2.5], [20.8, 2.68], [21.5, 2.72], [22.4, 2.7], [23.1, 2.5], [23.4, 2], [23.5, 1], [23.52, 0]], k);

export const FUSCA: Ficha = {
  faz: fazFusca,
  raio: RODA_Y,
  farois: [-0.545, 0.545].map((x) => ({ p: [x, 0.665, 1.8], r: [0.092, 0.092] })),
  lanternas: [-0.605, 0.605].map((x) => ({ p: [x, 0.6, -1.804], r: [0.084, 0.084] })),
  portas: PORTAS,
  abre: [
    { qual: 'capo', nome: 'Porta-malas', artigo: 'o porta-malas', peca: CAPO.peca, ponta: [...CAPO.ponta], lugar: [0, 2.4], chega: 0.1, abaixa: 0.12 },
    { qual: 'tampa', nome: 'Motor', artigo: 'o capô do motor', peca: TAMPA.peca, ponta: [...TAMPA.ponta], lugar: [0, -2.42], chega: 0.1, abaixa: 0.2 },
  ],
  mexe(m, e) {
    for (const [p, x] of [[P.frenteE, RODA_X], [P.frenteD, -RODA_X]]) {
      const c: V3 = [x, RODA_Y, EIXO_F];
      rodando(m[p], c, e.roda, giraEm(m[CHAO], c, [0, 1, 0], -e.vira));
    }
    rodando(m[P.tras], [0, RODA_Y, EIXO_T], e.roda);
    // o volante dá bem mais volta que a roda
    giraEm(m[P.volante], VOLANTE.p, COLUNA, -e.vira * 3);
    const { porta, capo, tampa } = DOBRADICA;
    giraEm(m[P.portaE], porta.p, [0, 1, 0], -porta.abre * e.portaE);
    giraEm(m[P.portaD], [-porta.p[0], 0, porta.p[2]], [0, 1, 0], porta.abre * e.portaD);
    giraEm(m[P.capo], capo.p, [1, 0, 0], -capo.abre * e.capo);
    giraEm(m[P.tampa], tampa.p, [1, 0, 0], tampa.abre * e.tampa);
    m[CHAO].identity();
  },
  apoio(m, a) {
    // as mãos ficam nos lados do volante e acompanham um pouco a volta dele
    const volta = Math.max(-0.7, Math.min(0.7, Math.atan2(m[P.volante].elements[1], m[P.volante].elements[0]) * 0.4));
    const mao = (s: number): V3 => {
      const g = 0.22 + volta * s;
      return [s * Math.cos(g) * 0.195, VOLANTE.p[1] + Math.sin(g) * 0.195 * Math.cos(VOLANTE.giro) - a.y, VOLANTE.p[2] + Math.sin(g) * 0.195 * Math.sin(VOLANTE.giro) - a.z];
    };
    return { pes: [[0.1, -0.15, 0.6], [-0.03, -0.14, 0.64]], maos: [mao(1), mao(-1)], tronco: -0.13 };
  },
};
