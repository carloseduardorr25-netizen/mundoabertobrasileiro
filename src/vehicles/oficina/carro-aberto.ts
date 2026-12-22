import { type Kit, P, TINTA, beiraDaTampa, beiraDoCapo } from './carro';
import { type Risco, contornado, riscaLado } from './carroceria';
import { corta } from './carro-dentro';
import { type V2, type V3, contorno, linha, mistura, passos, soma } from './conta';
import { CAPRICHO, Forja, type Nivel, type Tinta } from './forja';
import { type Lataria, friso, meiaCana } from './lataria';
import { mola, pino } from './pecas';
import { ACO, BORRACHA, CROMO, ESCURO, PRETO, rodaDeCarro } from './roda';

/**
 * O que só aparece com uma porta ou tampa aberta: batentes, avesso das tampas, o cofre com o motor e
 * o porta-malas. Fica num desenho separado: com tudo fechado não pesa.
 */
const AVESSO: Tinta = { cor: '#c9c9c9', rug: 0.42, lataria: 1 };
const CARPETE: Tinta = { cor: '#2c2a28', rug: 0.98 };
const PAREDE: Tinta = { cor: '#3c3c3c', rug: 0.85, lataria: 0.75 };
const ALUM: Tinta = { cor: '#a4a7a9', metal: 0.8, rug: 0.5 };
const FERRO: Tinta = { cor: '#3a3d40', metal: 0.45, rug: 0.62 };

/** Fita de chapa entre dois caminhos com o mesmo número de pontos. */
function tira(h: Forja, a: V3[], b: V3[], vira = false): void {
  const n = a.length - 1;
  const em = (l: V3[], u: number): V3 => {
    const k = Math.max(0, Math.min(n - 1, Math.floor(u)));
    return mistura(l[k], l[k + 1], Math.max(0, Math.min(1, u - k)));
  };
  h.superficie(passos(n, 0, n), [0, 1], (u, v) => mistura(em(a, u), em(b, u), v), { vira });
}

/** Beirada pintada, borracha e paredes até o fundo (meio carro). `s` 1 = o meio do buraco fica do lado positivo do risco. */
function cuba(h: Forja, r: Risco, s: 1 | -1, fundo: (p: V3) => V3, meio: (p: V3) => V3, perto: boolean): void {
  const beira: V2[] = [[0, 0], [0, -0.016], [s * 0.026, -0.02]];
  h.tinta(TINTA);
  friso(h, r, s > 0 ? [...beira].reverse() : beira);
  if (perto) {
    h.tinta(BORRACHA);
    friso(h, r, meiaCana(0.013, 0.011, 2).map(([a, b]) => [a + s * 0.018, b - 0.02]));
  }
  const lado = r.map((q, i) => {
    const [a, b] = [r[Math.max(0, i - 1)].p, r[Math.min(r.length - 1, i + 1)].p];
    const t: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const l = Math.hypot(...t) || 1;
    const c: V3 = [(t[1] * q.n[2] - t[2] * q.n[1]) / l, (t[2] * q.n[0] - t[0] * q.n[2]) / l, (t[0] * q.n[1] - t[1] * q.n[0]) / l];
    const p = soma(soma(q.p, c, s * 0.026), q.n, -0.02);
    return [Math.max(0, p[0]), p[1], p[2]] as V3;
  });
  const baixo = lado.map(fundo);
  h.tinta(PAREDE);
  tira(h, lado, baixo, s > 0);
  h.tinta(CARPETE);
  tira(h, baixo, baixo.map(meio), s > 0);
}

/** Avesso de um painel inteiro que abre, com reforços. */
function avesso(h: Forja, l: Lataria, perto: boolean, reforco: V2[][]): void {
  h.tinta(AVESSO);
  l.chapa(h, l.tu, l.tv, [], { afasta: -0.014, vira: true });
  if (!perto) return;
  for (const q of reforco) {
    const r = q.map(([u, v]) => ({ p: soma(l.em(u, v), l.normal(u, v), -0.013), n: l.normal(u, v).map((w) => -w) as V3 }));
    friso(h, r, [[-0.03, 0], [-0.02, 0.013], [0.02, 0.013], [0.03, 0]], { tampas: true });
  }
}

export function fazAbertoDoCarro(k: Kit): Forja {
  const { c, p, nivel, perto } = k;
  const h = new Forja();
  h.capricho = CAPRICHO[nivel];
  const passo = [0.09, 0.15, 0.3, 0.6][nivel];
  const seg = perto ? 2 : 1;

  // ------------------------------------------------------------ portas
  const vaos = [{ cont: p.porta, peca: P.portaE, q: k.partes.porta }, ...(p.atras ? [{ cont: p.atras.cont, peca: P.atrasE, q: k.partes.atras }] : [])];
  vaos.forEach(({ cont, peca, q }, i) => {
    const corre = i === 1 && !!p.atras?.corre;
    const poe = () => {
      const r = riscaLado(c, contornado(cont, seg, passo));
      h.tinta(TINTA);
      friso(h, r, [[0, -0.032], [0, 0]], { fecha: true });
      h.peca = peca;
      friso(h, r, [[-0.004, 0], [-0.004, -0.045]], { fecha: true });
      if (!perto) {
        // de longe: o avesso da porta e o escuro lá dentro
        for (const { l, p: pols } of q) {
          h.peca = peca;
          h.tinta({ cor: '#3f3a36', rug: 0.8 });
          l.solda(h, pols, { afasta: -0.045, vira: true });
          h.peca = 0;
          h.tinta(ESCURO);
          l.solda(h, pols, { afasta: -0.075 });
        }
        h.peca = 0;
        return;
      }
      h.tinta(BORRACHA);
      friso(h, r, meiaCana(0.012, 0.01, 2).map(([a, b]) => [a - 0.012, b - 0.045]), { fecha: true });
      const zs = cont.map((w) => w[0]);
      const ys = cont.map((w) => w[1]);
      const [z0, z1, y0] = [Math.max(...zs), Math.min(...zs), Math.min(...ys)];
      const cinta = cont[0][1];
      const larg = z0 - z1;
      // (a porta recortada na roda é mais curta embaixo)
      const pe = cont.filter((w) => w[1] < y0 + 0.2).map((w) => w[0]);
      const [meio, base] = [(Math.max(...pe) + Math.min(...pe)) / 2, Math.max(...pe) - Math.min(...pe)];
      const x = riscaLado(c, [[(z0 + z1) / 2, cinta - 0.2]])[0].p[0] - 0.047;
      if (!corre) {
        // puxador, manivela do vidro, alça e bolsa
        h.tinta(CROMO);
        pino(h, [x, cinta - 0.13, z1 + larg * 0.24], [x - 0.022, cinta - 0.13, z1 + larg * 0.24], [[0, 0.016], [0.5, 0.016], [1, 0.01], [1, 0]], 10);
        h.tubo(linha([[x - 0.018, cinta - 0.13, z1 + larg * 0.24], [x - 0.026, cinta - 0.125, z1 + larg * 0.28], [x - 0.02, cinta - 0.135, z1 + larg * 0.34]], 6), 0.0055, 5, { tampas: true });
        pino(h, [x, cinta - 0.23, z0 - larg * 0.33], [x - 0.024, cinta - 0.23, z0 - larg * 0.33], [[0, 0.018], [0.5, 0.018], [1, 0.011], [1, 0]], 10);
        h.tubo([[x - 0.02, cinta - 0.23, z0 - larg * 0.33], [x - 0.028, cinta - 0.3, z0 - larg * 0.31]], 0.006, 5, { tampas: true });
        h.tinta(PRETO);
        h.bola([x - 0.036, cinta - 0.305, z0 - larg * 0.31], [0.011, 0.014, 0.014], 8, 4);
        const [a0, a1] = [z1 + 0.27, Math.min(z1 + 0.53, z0 - 0.18)];
        h.tubo(linha([[x + 0.004, cinta - 0.115, a0], [x - 0.03, cinta - 0.12, a0 + 0.04], [x - 0.036, cinta - 0.122, (a0 + a1) / 2], [x - 0.03, cinta - 0.125, a1 - 0.04], [x + 0.004, cinta - 0.13, a1]], 10), 0.0105, 6);
        h.tinta(p.cores.banco);
        h.em([x - 0.006, y0 + 0.17, meio], [0, 0, 0.03], () => h.caixa(0.03, 0.15, base * 0.62, 0.012, 1));
        h.em([x - 0.012, cinta - 0.2, (z0 + z1) / 2 - larg * 0.1], [0, 0, 0], () => h.caixa(0.05, 0.035, larg * 0.5, 0.012, 1));
      }
      h.tinta({ cor: '#8d8d8a', metal: 0.8, rug: 0.4 });
      h.em([x + 0.02, p.macaneta.y, z1 + 0.002], [0, 0, 0], () => h.caixa(0.03, 0.06, 0.008, 0.003));
      h.peca = 0;
      h.em([x + 0.026, p.macaneta.y, z1 - 0.001], [0, 0, 0], () => h.caixa(0.026, 0.05, 0.006, 0.002));
      // soleira
      const xs = riscaLado(c, [[meio, y0]])[0].p[0];
      h.tinta({ cor: '#2b2b2c', rug: 0.8 });
      h.em([xs - 0.055, y0 - 0.045, meio], [0, 0, 0], () => h.caixa(0.1, 0.075, base, 0.012));
      h.tinta(ACO);
      h.em([xs - 0.045, y0 - 0.0055, meio], [0, 0, 0], () => h.caixa(0.035, 0.004, base * 0.92, 0.001));
    };
    if (corre) h.outroLado(poe, k.espelho);
    else h.dosDois(poe, k.espelho);
  });

  // ------------------------------------------------------------ cofre do motor
  const n = perto ? 4 : 2;
  const xi = p.rodas.x - p.rodas.largura / 2 - 0.1;
  if (c.capo && p.capo) {
    const zA = corta(p) + 0.06;
    const zF = p.medidas.frente[0][1] - 0.12;
    const y = p.rodas.raio + 0.06;
    h.dosDois(() => {
      cuba(h, beiraDoCapo(c, n), 1, ([x, , z]) => [x < 1e-3 ? 0 : Math.min(xi, x * 3), y, Math.max(zA, Math.min(zF, z))], ([, , z]) => [0, y, z], perto);
      h.peca = P.capo;
      avesso(h, c.capo!, perto, [[[0.12, 0.8], [0.45, 0.72], [0.85, 0.62]], [[0.14, 0], [0.13, 0.4], [0.12, 0.78]], [[0.88, 0], [0.88, 0.6]]]);
      h.peca = 0;
    });
  }
  // ------------------------------------------------------------ porta-malas
  const r = p.tampa ? beiraDaTampa(c, p, n) : [];
  if (c.mala) {
    const zT = p.medidas.tras[p.medidas.tras.length - 1][1] + 0.1;
    const z0 = c.lado.em(c.cabine[1], 0)[2] + 0.12;
    const y = p.rodas.raio + 0.09;
    h.dosDois(() => {
      cuba(h, r, -1, ([x, , z]) => [x < 1e-3 ? 0 : Math.min(xi, x * 3), y, Math.max(zT, z > z0 - 0.2 ? z0 : z)], ([, , z]) => [0, y, z], perto);
      h.peca = P.tampa;
      avesso(h, c.mala!, perto, [[[0.12, 0], [0.13, 0.76]], [[0.88, 0], [0.88, 0.76]], [[0.14, 0.8], [0.86, 0.8]]]);
      h.tinta(AVESSO);
      for (const { l, p: q } of k.partes.tampa) l.solda(h, q, { afasta: -0.014, vira: true });
      h.peca = 0;
    });
  } else if (p.tampa) {
    h.dosDois(() => {
      h.tinta(TINTA);
      friso(h, r, [[0, 0], [0, -0.034]]);
      h.peca = P.tampa;
      friso(h, r, [[0.004, -0.036], [0.004, 0]]);
      if (!perto) {
        h.tinta({ cor: '#3f3a36', rug: 0.8 });
        for (const { l, p: q } of k.partes.tampa) l.solda(h, q, { afasta: -0.03, vira: true });
        h.peca = 0;
        h.tinta(ESCURO);
        for (const { l, p: q } of k.partes.tampa) l.solda(h, q, { afasta: -0.08 });
        c.vigia.chapa(h, c.vigia.tu, c.vigia.tv, [], { afasta: -0.08 });
      }
      h.peca = 0;
      if (perto) {
        h.tinta(BORRACHA);
        friso(h, r, meiaCana(0.013, 0.011, 2).map(([a, b]) => [a - 0.014, b - 0.034]));
        if (p.tampa!.folhas) return;
        // amortecedor que segura a tampa
        const [a, b] = [c.vigia.em(0.75, 0.93), c.vigia.em(0.1, 0.9)];
        h.tinta(PRETO);
        h.tubo([soma(a, [0, 0, 0.05]), mistura(soma(a, [0, 0, 0.05]), b, 0.6)], 0.009, 6, { tampas: true });
        h.tinta(ACO);
        h.tubo([mistura(soma(a, [0, 0, 0.05]), b, 0.6), soma(b, [0, -0.02, 0])], 0.005, 5);
      }
    }, k.espelho);
  }
  const desde = h.pontos;
  p.recheio(k, h);
  h.sombreia((q) => 0.55 + 0.45 * Math.min(1, Math.max(0, (q[1] - 0.42) / 0.3)), desde);
  return h;
}

// ------------------------------------------------------------------ motor

export interface Motor {
  /** Meio do bloco e giro dele (0 = comprido no sentido do carro). */
  p: V3;
  giro: number;
  cilindros: 4 | 6;
  tampa: Tinta;
  filtro: 'redondo' | 'caixa';
  /** Z do radiador e da parede dos pés, e meia largura do cofre. */
  radiador: V3;
  parede: number;
  meia: number;
}

/** Motor a água: bloco, cabeçote, filtro de ar, correias, radiador, bateria e mangueiras. */
export function motorDagua(h: Forja, nivel: Nivel, o: Motor): void {
  const s = (n: number) => (nivel === 0 ? n : Math.max(8, Math.round(n * 0.55)));
  const L = o.cilindros * 0.085 + 0.1;
  // radiador com a ventoinha
  const [rx, ry, rz] = o.radiador;
  h.tinta({ cor: '#1d1e20', rug: 0.6, metal: 0.3 });
  h.em([rx, ry, rz], [0, 0, 0], () => h.caixa(0.56, 0.36, 0.045, 0.006));
  h.em(o.p, [0, o.giro, 0], () => {
    h.tinta(FERRO);
    h.em([0, -0.06, 0], [0, 0, 0], () => h.caixa(0.24, 0.3, L, 0.02));
    h.tinta(ALUM);
    h.em([0, 0.13, 0], [0, 0, 0.12], () => h.caixa(0.18, 0.1, L * 0.96, 0.014));
    h.tinta(o.tampa);
    h.em([0.006, 0.2, 0], [0, 0, 0.12], () => h.caixa(0.15, 0.06, L * 0.92, 0.024, 2));
  });
  if (nivel === 3) return;
  h.em([rx, ry, rz - 0.03], [0, 0, 0], () => {
    h.tinta(PRETO);
    h.em([0, -0.01, -0.02], [0, Math.PI / 2, 0], () => h.torno([[0.165, -0.02], [0.17, 0.03], [0.155, 0.03]], s(22)));
    h.tinta({ cor: '#3a3c3f', rug: 0.7 });
    for (const g of passos(5).slice(0, -1)) h.em([0, -0.01, -0.03], [0, 0, g * Math.PI * 2], () => h.em([0, 0.08, 0], [0, 0.5, 0], () => h.caixa(0.05, 0.13, 0.004, 0)));
    h.tinta(ACO);
    h.em([0, -0.01, -0.035], [0, Math.PI, 0], () => h.disco(0.03, 10, undefined, 0.01));
  });
  // tampa do radiador
  h.tinta(CROMO);
  pino(h, [rx + 0.2, ry + 0.17, rz], [rx + 0.2, ry + 0.205, rz], [[0, 0.024], [0.4, 0.024], [0.45, 0.03], [0.9, 0.03], [1, 0.02], [1, 0]], 12);
  h.em(o.p, [0, o.giro, 0], () => {
    // correias e polias na frente do bloco
    const z = L / 2 + 0.018;
    h.tinta(ALUM);
    for (const [x, y, r] of [[0, -0.14, 0.075], [0.0, 0.04, 0.055], [0.16, 0.02, 0.036]]) pino(h, [x, y, z - 0.012], [x, y, z + 0.02], [[0, r], [0.2, r], [0.5, r * 0.88], [0.8, r], [1, r], [1, r * 0.5], [0.8, 0.012], [1, 0]], s(18));
    h.tinta(BORRACHA);
    h.tubo(linha([[-0.055, 0.045, z + 0.004], [0, 0.095, z + 0.004], [0.165, 0.057, z + 0.004], [0.195, 0.01, z + 0.004], [0.07, -0.16, z + 0.004], [0, -0.215, z + 0.004], [-0.075, -0.14, z + 0.004]], nivel === 0 ? 22 : 12, true), 0.0075, 4, { fecha: true });
    // alternador
    h.tinta(ALUM);
    pino(h, [0.16, 0.02, z - 0.025], [0.16, 0.02, z - 0.14], [[0, 0.05], [0.1, 0.056], [0.9, 0.056], [1, 0.045], [1, 0]], s(16));
    // tampa do óleo e parafusos
    h.tinta(PRETO);
    pino(h, [0.005, 0.225, -L * 0.28], [0.0, 0.255, -L * 0.28], [[0, 0.026], [0.6, 0.028], [1, 0.022], [1, 0]], 10);
    h.tinta(ACO);
    for (const q of [-0.32, 0, 0.32]) h.bola([0, 0.235, L * q], [0.009, 0.007, 0.009], 6, 3);
    // coletores: escape de um lado, admissão do outro
    for (let i = 0; i < o.cilindros; i++) {
      const q = ((i + 0.5) / o.cilindros - 0.5) * L * 0.88;
      h.tinta({ cor: '#6b4a34', rug: 0.85, metal: 0.3 });
      h.tubo(linha([[-0.09, 0.12, q], [-0.17, 0.11, q], [-0.2, 0.02, q * 0.75], [-0.2, -0.1, q * 0.4]], nivel === 0 ? 7 : 4), 0.018, 6);
      h.tinta(ALUM);
      h.tubo(linha([[0.09, 0.13, q], [0.16, 0.15, q * 0.7], [0.2, 0.17, q * 0.35]], nivel === 0 ? 5 : 3), 0.017, 6);
      // cabos de vela
      h.tinta({ cor: '#1a1a1c', rug: 0.55 });
      h.tubo(linha([[-0.08, 0.17, q], [-0.12, 0.24, q], [-0.1, 0.27, q * 0.6], [-0.08, 0.2, -L / 2 - 0.03]], nivel === 0 ? 8 : 4), 0.0045, 4);
    }
    h.tinta({ cor: '#7d3a18', rug: 0.32 });
    pino(h, [-0.08, 0.13, -L / 2 - 0.04], [-0.08, 0.215, -L / 2 - 0.04], [[0, 0.034], [0.6, 0.036], [0.8, 0.026], [1, 0.02], [1, 0]], 10);
    // filtro de ar
    if (o.filtro === 'redondo') {
      h.tinta({ cor: '#1f2124', rug: 0.35 });
      pino(h, [0.12, 0.245, 0], [0.12, 0.335, 0], [[0, 0], [0, 0.13], [0.2, 0.15], [0.75, 0.15], [0.85, 0.156], [0.95, 0.15], [1, 0.12], [1, 0]], s(26));
      h.tubo(linha([[0.2, 0.29, 0.1], [0.24, 0.29, 0.2], [0.24, 0.285, 0.27]], 5), 0.034, 9, { tampas: true });
      h.tinta(CROMO);
      pino(h, [0.12, 0.335, 0], [0.12, 0.355, 0], [[0, 0.018], [0.6, 0.02], [1, 0.012], [1, 0]], 8);
    } else {
      h.tinta({ cor: '#1f2124', rug: 0.6 });
      h.em([0.2, 0.26, 0], [0, 0, 0], () => h.caixa(0.2, 0.09, 0.3, 0.02, 1));
      h.tubo(linha([[0.2, 0.27, 0.15], [0.21, 0.27, 0.24], [0.27, 0.22, 0.3]], 5), 0.032, 8);
    }
  });
  if (nivel > 1) return;
  // mangueiras do radiador
  h.tinta({ cor: '#17181a', rug: 0.6 });
  h.tubo(linha([[rx - 0.18, ry + 0.13, rz - 0.03], [rx - 0.18, ry + 0.14, rz - 0.12], [o.p[0] - 0.05, o.p[1] + 0.14, rz - 0.2], [o.p[0], o.p[1] + 0.12, o.p[2] + 0.1]], 10), 0.019, 8);
  // bateria com os cabos
  const bz = o.parede + 0.2;
  const bx = -(o.meia - 0.15);
  h.tinta({ cor: '#1b1c1e', rug: 0.5 });
  h.em([bx, o.p[1] + 0.08, bz], [0, 0, 0], () => {
    h.caixa(0.18, 0.18, 0.23, 0.008);
    h.tinta({ cor: '#d8a516', rug: 0.45 });
    h.em([0, 0.094, 0], [0, 0, 0], () => h.caixa(0.17, 0.012, 0.22, 0.004));
    h.tinta(ACO);
    for (const q of [-0.07, 0.07]) pino(h, [0.04, 0.1, q], [0.04, 0.125, q], [[0, 0.013], [1, 0.011], [1, 0]], 8);
  });
  h.tinta({ cor: '#a81c14', rug: 0.5 });
  h.tubo(linha([[bx + 0.04, o.p[1] + 0.2, bz + 0.07], [bx + 0.12, o.p[1] + 0.22, bz + 0.05], [o.p[0] - 0.13, o.p[1] + 0.05, bz - 0.02]], 7), 0.007, 5);
  // água do limpador e reservatório
  h.tinta({ cor: '#d9dfe2', rug: 0.35 });
  h.em([o.meia - 0.13, o.p[1] + 0.06, o.radiador[2] - 0.14], [0, 0, 0], () => h.caixa(0.13, 0.19, 0.12, 0.025, 2));
  h.tinta({ cor: '#1c4fa3', rug: 0.4 });
  pino(h, [o.meia - 0.13, o.p[1] + 0.15, o.radiador[2] - 0.14], [o.meia - 0.13, o.p[1] + 0.18, o.radiador[2] - 0.14], [[0, 0.026], [1, 0.026], [1, 0]], 10);
  // hidrovácuo do freio, na frente do motorista
  const fx = Math.min(0.33, o.meia - 0.16);
  h.tinta({ cor: '#17181a', rug: 0.4 });
  pino(h, [fx, o.p[1] + 0.12, o.parede + 0.02], [fx, o.p[1] + 0.12, o.parede + 0.13], [[0, 0.1], [0.5, 0.108], [0.6, 0.112], [0.66, 0.108], [1, 0.07], [1, 0]], s(20));
  h.tinta(ALUM);
  h.em([fx, o.p[1] + 0.12, o.parede + 0.18], [0, 0, 0], () => h.caixa(0.045, 0.05, 0.12, 0.01));
  h.tinta({ cor: '#e6e3d6', rug: 0.4 });
  h.em([fx, o.p[1] + 0.17, o.parede + 0.18], [0, 0, 0], () => h.caixa(0.06, 0.045, 0.1, 0.012, 1));
}

// ------------------------------------------------------------------ bagagem

export function estepe(h: Forja, nivel: Nivel, k: Kit, p: V3, giro: V3): void {
  const { raio, largura, aro, tinta } = k.p.rodas;
  h.em(p, giro, () => rodaDeCarro(h, nivel === 0 ? 1 : nivel === 3 ? 3 : 2, { raio, largura, aro, roda: tinta, calota: 0 }));
}

export function ferramentas(h: Forja, p: V3, giro: number, cor = '#a32018'): void {
  h.em(p, [0, giro, 0], () => {
    h.tinta({ cor, rug: 0.38 });
    h.em([0, 0.06, 0], [0, 0, 0], () => h.caixa(0.36, 0.12, 0.17, 0.012));
    h.em([0, 0.128, 0], [0, 0, 0], () => h.caixa(0.366, 0.018, 0.176, 0.006));
    h.tinta(CROMO);
    h.tubo(linha([[-0.08, 0.137, 0], [-0.07, 0.167, 0], [0.07, 0.167, 0], [0.08, 0.137, 0]], 8), 0.006, 5);
    h.em([0, 0.105, 0.088], [0, 0, 0], () => h.caixa(0.035, 0.04, 0.008, 0.002));
  });
}

export function galao(h: Forja, p: V3, giro: number, cor = '#d9dfe2'): void {
  h.em(p, [0, giro, 0], () => {
    h.tinta({ cor, rug: 0.35 });
    h.em([0, 0.12, 0], [0, 0, 0], () => h.caixa(0.2, 0.24, 0.13, 0.03, 2));
    h.tubo(linha([[-0.05, 0.23, 0], [-0.045, 0.275, 0], [0.02, 0.275, 0], [0.03, 0.23, 0]], 8), 0.012, 6);
    h.tinta({ cor: '#1c4fa3', rug: 0.4 });
    pino(h, [0.065, 0.235, 0], [0.065, 0.27, 0], [[0, 0.02], [1, 0.02], [1, 0]], 10);
  });
}

export function macaco(h: Forja, p: V3, giro: number): void {
  h.tinta({ cor: '#3d3f42', rug: 0.5, metal: 0.5 });
  h.em(p, [0, giro, 0], () => {
    h.em([0, 0.03, 0], [0, 0, 0], () => h.caixa(0.34, 0.05, 0.05, 0.008));
    h.em([0.1, 0.07, 0], [0, 0, 0.4], () => h.caixa(0.18, 0.03, 0.035, 0.006));
    mola(h, [-0.1, 0.06, 0], [0.02, 0.06, 0], 0.012, 6, 0.004);
  });
}

export function triangulo(h: Forja, p: V3, giro: V3): void {
  h.tinta({ cor: '#c81d12', rug: 0.3 });
  h.em(p, giro, () => h.tubo(contorno([[-0.17, 0, 0.012], [0.17, 0, 0.012], [0, 0.29, 0.012]], 2).map(([x, y]): V3 => [x, y, 0]), 0.012, 5, { fecha: true }));
}

/** Caixote de feira. */
export function caixote(h: Forja, p: V3, giro: number): void {
  h.em(p, [0, giro, 0], () => {
    h.tinta({ cor: '#a97b45', rug: 0.9 });
    for (const y of [0.04, 0.12, 0.2]) {
      for (const s of [1, -1]) {
        h.em([0, y, s * 0.15], [0, 0, 0], () => h.caixa(0.46, 0.06, 0.012, 0));
        h.em([s * 0.23, y, 0], [0, 0, 0], () => h.caixa(0.012, 0.06, 0.3, 0));
      }
    }
    h.em([0, 0.012, 0], [0, 0, 0], () => h.caixa(0.46, 0.014, 0.3, 0));
  });
}
