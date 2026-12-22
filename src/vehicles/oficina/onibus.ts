import type { NomeFigura } from './figuras';
import { type Canto, Kit, P, PLASTICO, type Projeto, TINTA, VIDRO, VIDRO_LONGE, maosNoVolante } from './carro';
import { motorDagua } from './carro-aberto';
import { fazVolante } from './carro-dentro';
import { type Casca, arcoX, casca, contornado, curva, riscaFrente, riscaLado } from './carroceria';
import { type V2, type V3, contorno, entre, lerp, macio, passos } from './conta';
import { CHAO, type Ficha, type Luz, giraEm, rodando } from './ficha';
import { CAPRICHO, Forja, type Nivel, type Tinta } from './forja';
import { bloco, eixo, rodaDeCaminhao } from './grandes';
import { Lataria, type Pt, type Recorte, friso, meiaCana } from './lataria';
import { ACO, BORRACHA, ESCURO, PRETO } from './roda';

/**
 * Montagem dos ônibus: caixa comprida de chapa com janelas corridas, portas de duas folhas só do
 * lado direito, escada, bancos, barras, catraca e o motor atrás. Cada ônibus é uma folha de medidas.
 */

const TUDO: [number, number, number, number] = [0, 1, 0, 1];
const AMARELO: Tinta = { cor: '#e0a51c', rug: 0.4 };

export interface ProjetoDeOnibus {
  /** Ponta da frente e de trás (z), meia largura, saia, linha das janelas, beirada do teto e o alto dele (y). */
  frente: number;
  tras: number;
  x: number;
  saia: number;
  cinta: number;
  beira: number;
  alto: number;
  tintas?: { frente?: Tinta; tras?: Tinta; teto?: Tinta; janelas?: Tinta };
  /** Faixas da lateral, de cima (0) para baixo (1). */
  bandas?: [number, number, Tinta][];
  /** Faixa escura que junta as janelas. */
  fume?: { y: V2; z: V2; tinta: Tinta };
  rodas: { z: V2; raio: number; largura: number; aro: number; tinta: Tinta; arco: number };
  /** Janelas: de que altura a que altura, e onde começa e acaba cada uma (z), dos dois lados. */
  janelas: { y: V2; e: V2[]; d: V2[]; motorista: Canto[] };
  /** Portas do lado direito: altura e onde começam e acabam. */
  portas: { y: V2; frente: V2; tras?: V2 };
  piso: number;
  assento: V3;
  volante: Projeto['volante'];
  painel: { y: number; z: number; tinta: Tinta };
  /** Fileiras de bancos de cada lado (z do quadril) e o banco do fundo. */
  bancos: { e: number[]; d: number[]; fundo: number; larg: number };
  cores: { forro: Tinta; banco: Tinta; piso: Tinta };
  catraca?: number;
  motor: { y: V2; meia: number };
  farois: Luz[];
  lanternas: Luz[];
  letreiro?: boolean;
  veste(k: Kit): void;
}

type Folha = { cont: Canto[]; vidros: Canto[][]; peca: number };

/** As duas folhas de uma porta, cada uma com dois vidros. */
function folhas([y0, y1]: V2, [z0, z1]: V2, pecas: [number, number]): Folha[] {
  const m = (z0 + z1) / 2;
  return ([[z0, m + 0.004], [m - 0.004, z1]] as V2[]).map(([a, b], i) => {
    const vid = (c: number, d: number): Canto[] => [[a - 0.07, d, 0.05], [a - 0.07, c, 0.05], [b + 0.07, c, 0.05], [b + 0.07, d, 0.05]];
    const meio = y0 + (y1 - y0) * 0.46;
    return { cont: [[a, y1, 0.03], [a, y0, 0.03], [b, y0, 0.03], [b, y1, 0.03]], vidros: [vid(y0 + 0.12, meio - 0.05), vid(meio + 0.05, y1 - 0.1)], peca: pecas[i] };
  });
}

function medidas(p: ProjetoDeOnibus) {
  const { frente: a, tras: b, x, saia: s, cinta: c, beira: t, alto: h } = p;
  // (costelas no meio, para o trecho comprido e reto não ondular)
  const meio = passos(Math.round((a - b) / 1.4), a - 0.6, b + 0.5);
  const teto = passos(Math.round((a - b) / 2), a - 0.8, b + 0.6);
  return {
    planta: [[a, x * 0.8], [a - 0.1, x * 0.91], [a - 0.28, x * 0.975], ...meio.map((z): V2 => [z, x]), [b + 0.2, x * 0.985], [b + 0.06, x * 0.94], [b, x * 0.86]] as V2[],
    borda: [[a, x * 0.8, c], [a - 0.1, x * 0.905, c], [a - 0.28, x * 0.97, c], ...meio.map((z): V3 => [z, x * 0.996, c]), [b + 0.2, x * 0.98, c], [b + 0.06, x * 0.935, c], [b, x * 0.85, c]] as V3[],
    saia: [[a, s + 0.05], [a - 0.5, s], [b + 0.6, s], [b, s + 0.08]] as V2[],
    corte: [[0, 0], [0.12, 0], [0.4, 0], [0.7, 0], [0.92, -0.006], [1, -0.04]] as V2[],
    deita: [0.02, 0] as V2,
    frente: [[s + 0.05, a + 0.1], [s + 0.4, a + 0.15], [c - 0.2, a + 0.15], [c, a + 0.135]] as V2[],
    capo: [],
    colunas: [a - 0.05, b + 0.05] as V2,
    teto: [[h - 0.2, a - 0.02], [h - 0.05, a - 0.26], ...teto.map((z): V2 => [h, z]), [h - 0.05, b + 0.16], [h - 0.13, b + 0.01]] as V2[],
    beira: [[x * 0.77, t - 0.1, a - 0.1], [x * 0.9, t - 0.01, a - 0.32], ...teto.map((z): V3 => [x * 0.94, t + 0.02, z]), [x * 0.91, t - 0.01, b + 0.2], [x * 0.82, t - 0.08, b + 0.05]] as V3[],
    mala: [],
    tras: [[c, b - 0.08], [c - 0.3, b - 0.085], [s + 0.4, b - 0.08], [s + 0.08, b - 0.05]] as V2[],
    redondo: { frente: 4, vidro: 3.6, teto: 3.4, tras: 5 },
  };
}

export function montaOnibus(p: ProjetoDeOnibus): Ficha & { assento: V3 } {
  const { rodas: r, volante, portas, motor } = p;
  const coluna: V3 = [0, Math.sin(volante.giro), -Math.cos(volante.giro)];
  const [z0, z1] = portas.frente;
  const xDobra = -p.x + 0.05;
  const zm = (z0 + z1) / 2;
  const abre: Ficha['abre'] = [{ qual: 'capo', nome: 'Motor', artigo: 'a tampa do motor', peca: P.capo, ponta: [0.14, motor.y[0] + 0.06, p.tras - 0.13], lugar: [0, p.tras - 0.62], chega: 0.14, abaixa: 0.24, solta: 0.8 }];
  if (portas.tras) {
    const [a, b] = portas.tras;
    abre.push({ qual: 'atrasD', nome: 'Porta de trás', artigo: 'a porta de trás', peca: P.atrasE, folha: P.atrasD, ponta: [-p.x - 0.02, 1.25, (a + b) / 2], lugar: [-p.x - 0.48, (a + b) / 2], chega: 0, abaixa: 0 });
  }
  const d1 = portas.y[0];
  const degraus: V3[] = [[-p.x + 0.16, d1, zm], [-p.x + 0.42, lerp(d1, p.piso, 0.5), zm]];
  return {
    assento: p.assento,
    raio: r.raio,
    farois: p.farois,
    lanternas: p.lanternas,
    letreiro: p.letreiro,
    abre,
    portas: {
      porta: [P.portaE, P.portaD],
      macaneta: [p.x + 0.02, 1.25, zm],
      quina: [p.x, 1.5, z0],
      alca: [p.x - 0.12, p.piso + 0.75, z0 - 0.05],
      tras: z1,
      soleira: d1,
      piso: p.piso,
      meia: p.x,
      painel: [p.painel.y, p.painel.z],
      degraus,
      corredor: [[-p.x - 0.62, 0, zm], ...degraus, [-p.x + 0.82, p.piso, zm], [-0.08, p.piso, Math.min(zm, p.assento[2] + 0.02)], [p.assento[0] - 0.34, p.piso, p.assento[2] + 0.12]],
    },
    faz: (nivel) => faz(p, nivel),
    mexe(m, e) {
      for (const [q, x] of [[P.frenteE, 1], [P.frenteD, -1]]) {
        const centro: V3 = [x * (p.x - r.largura / 2 - 0.05), r.raio, r.z[0]];
        rodando(m[q], centro, e.roda, giraEm(m[CHAO], centro, [0, 1, 0], -e.vira));
      }
      rodando(m[P.tras], [0, r.raio, r.z[1]], e.roda);
      giraEm(m[P.volante], volante.p, coluna, -e.vira * 3);
      // as folhas dobram para dentro, cada uma no seu batente
      const dobra = (a: number, b: number, [za, zb]: V2, t: number) => {
        giraEm(m[a], [xDobra, 0, za - 0.02], [0, 1, 0], -1.5 * t);
        giraEm(m[b], [xDobra, 0, zb + 0.02], [0, 1, 0], 1.5 * t);
      };
      dobra(P.portaE, P.portaD, portas.frente, e.portaD);
      if (portas.tras) dobra(P.atrasE, P.atrasD, portas.tras, e.atrasD);
      giraEm(m[P.capo], [0, motor.y[1], p.tras - 0.08], [1, 0, 0], 1.25 * e.capo);
      m[CHAO].identity();
    },
    apoio: maosNoVolante(volante, p.piso),
  };
}

function faz(p: ProjetoDeOnibus, nivel: Nivel): { chapa: Forja; vidro: Forja | null; aberto: Forja } {
  const f = new Forja();
  const g = new Forja();
  const h = new Forja();
  f.capricho = g.capricho = h.capricho = CAPRICHO[nivel];
  const m = medidas(p);
  const c = casca(m);
  // teto comprido: cada costela é um arco inteiro, sem ondular
  const [cume, beira] = [curva(...m.teto.map(([y, z]): V3 => [0, y, z])), curva(...m.beira)];
  c.teto = new Lataria([0, 0.012, 0.03, 0.055, 0.1, 0.3, 0.5, 0.7, 0.9, 0.95, 0.975, 1].map((u) => {
    const [, y, z] = cume(u);
    const arco = arcoX([y, z], beira(u), m.redondo.teto);
    return passos(6).map((t) => arco(1 - Math.pow(1 - t, 1.5)));
  }));
  const k = new Kit(f, g, c, {} as Projeto, nivel);
  const perto = nivel < 2;
  const { lado: L, janelas: J } = c;
  const seg = [4, 2, 1, 1][nivel];
  const { rodas: r } = p;
  const ralo = (t: number[], n: number) => (t.length <= n + 1 ? t : passos(n).map((q) => t[Math.round(q * (t.length - 1))]));
  const us = (l: Lataria) => (nivel === 3 ? ralo(l.tu, 5) : l.tu);
  const vs = (l: Lataria) => (nivel === 3 ? ralo(l.tv, 2) : l.tv);

  // ------------------------------------------------------------ laterais
  const vao = (cont: Canto[]): Recorte => ({ vista: 'lado', cont: contorno(cont, seg), onde: TUDO });
  const arcos = r.z.map((z): Recorte => ({ vista: 'lado', cont: passos([26, 18, 12, 8][nivel]).slice(0, -1).map((t): V2 => [z + Math.cos(t * Math.PI * 2) * r.arco, r.raio + Math.sin(t * Math.PI * 2) * r.arco]), onde: TUDO }));
  const janela = ([a, b]: V2): Canto[] => [[a, p.janelas.y[1], 0.07], [a, p.janelas.y[0], 0.07], [b, p.janelas.y[0], 0.07], [b, p.janelas.y[1], 0.07]];
  const lados = {
    e: { janelas: [p.janelas.motorista, ...p.janelas.e.map(janela)], folhas: [] as Folha[] },
    d: { janelas: p.janelas.d.map(janela), folhas: [...folhas(p.portas.y, p.portas.frente, [P.portaE, P.portaD]), ...(p.portas.tras ? folhas(p.portas.y, p.portas.tras, [P.atrasE, P.atrasD]) : [])] },
  };
  const vidro = perto ? g : f;
  const bandas = p.bandas ?? [[0, 1, TINTA] as [number, number, Tinta]];
  const parede = ({ janelas, folhas: fl }: { janelas: Canto[][]; folhas: Folha[] }) => {
    const vidrosDaPorta = fl.flatMap((q) => q.vidros.map((v) => ({ v, peca: q.peca })));
    const poeVidro = (l: Lataria, q: Pt[][], peca: number) => {
      if (!q.length) return;
      vidro.tinta(perto ? VIDRO : VIDRO_LONGE, perto ? 0.46 : 1);
      vidro.peca = peca;
      l.solda(vidro, q, { afasta: perto ? -0.008 : -0.003 });
      vidro.peca = 0;
    };
    const poeFolha = (l: Lataria, q: Pt[][], peca: number, tinta: Tinta) => {
      f.peca = h.peca = peca;
      f.tinta(tinta);
      l.solda(f, q);
      // o avesso da folha (de perto, também se vê de dentro com a porta fechada)
      const avesso = perto ? f : h;
      avesso.tinta({ cor: '#a9aba8', rug: 0.7 });
      l.solda(avesso, q, { afasta: -0.03, vira: true });
      f.peca = h.peca = 0;
      if (perto) return;
      h.tinta(ESCURO);
      l.solda(h, q, { afasta: -0.06 });
    };
    for (const [a, b, tinta] of bandas) {
      f.tinta(tinta);
      const cortes = [...arcos, ...vidrosDaPorta.map((q) => vao(q.v)), ...fl.map((q) => vao(q.cont))];
      const partes = L.chapa(f, us(L), [a, ...vs(L).filter((q) => q > a + 1e-3 && q < b - 1e-3), b], cortes);
      vidrosDaPorta.forEach((q, i) => poeVidro(L, partes[arcos.length + i], q.peca));
      fl.forEach((q, i) => poeFolha(L, partes[arcos.length + vidrosDaPorta.length + i], q.peca, tinta));
    }
    f.tinta(p.tintas?.janelas ?? TINTA);
    const cortes = [...janelas.map(vao), ...vidrosDaPorta.map((q) => vao(q.v)), ...fl.map((q) => vao(q.cont))];
    if (p.fume) cortes.push(vao([[p.fume.z[0], p.fume.y[1], 0], [p.fume.z[0], p.fume.y[0], 0], [p.fume.z[1], p.fume.y[0], 0], [p.fume.z[1], p.fume.y[1], 0]]));
    const partes = J.chapa(f, us(J), vs(J), cortes);
    janelas.forEach((_, i) => poeVidro(J, partes[i], 0));
    vidrosDaPorta.forEach((q, i) => poeVidro(J, partes[janelas.length + i], q.peca));
    fl.forEach((q, i) => poeFolha(J, partes[janelas.length + vidrosDaPorta.length + i], q.peca, p.tintas?.janelas ?? TINTA));
    if (p.fume) {
      f.tinta(p.fume.tinta);
      J.solda(f, partes[partes.length - 1]);
    }
    if (nivel === 3) return;
    // borracha dos vidros, trilho das janelas de correr e as frestas das portas
    const passo = [0.25, 0.4, 0.8][nivel];
    const borda = (cont: Canto[], w: number, alto: number) => friso(f, riscaLado(c, contornado(cont, perto ? 3 : 1, passo)), meiaCana(w, alto, 2), { fecha: true });
    if (perto) {
      f.tinta(BORRACHA);
      for (const q of janelas) borda(q, 0.028, 0.009);
      f.tinta(ACO);
      for (const q of janelas.slice(fl.length ? 0 : 1)) {
        const [a, b] = [q[0][0], q[2][0]];
        const y = lerp(p.janelas.y[0], p.janelas.y[1], 0.66);
        friso(f, riscaLado(c, passos(2, a - 0.02, b + 0.02).map((z): V2 => [z, y])), meiaCana(0.03, 0.012, 2));
        friso(f, riscaLado(c, passos(2, y, p.janelas.y[1] - 0.02).map((v): V2 => [(a + b) / 2, v])), meiaCana(0.022, 0.01, 2));
      }
    }
    for (const q of fl) {
      f.peca = q.peca;
      f.tinta(BORRACHA);
      borda(q.cont, perto ? 0.02 : 0.03, 0.008);
      if (perto) for (const v of q.vidros) borda(v, 0.022, 0.008);
      f.peca = 0;
    }
  };
  parede(lados.e);
  f.outroLado(() => g.outroLado(() => h.outroLado(() => parede(lados.d))));

  // ------------------------------------------------------------ frente, traseira e teto
  const vidrado = (l: Lataria, [i0, i1, j]: V3, cor: Tinta) => {
    const m = l.tv.length - 1;
    f.tinta(cor);
    const cont = contorno([[i0, -m, 0], [i1, -m, 0], [i1, j, 0.4], [i0, j, 0.4]], seg);
    const [dentro] = l.chapa(f, nivel === 3 ? ralo(l.tu, 2) : l.tu, vs(l), [{ vista: 'malha', cont, onde: TUDO }]);
    vidro.tinta(perto ? VIDRO : VIDRO_LONGE, perto ? 0.42 : 1);
    l.solda(vidro, dentro, { afasta: perto ? -0.006 : -0.003 });
    return cont;
  };
  const tF = p.tintas?.frente ?? TINTA;
  const tT = p.tintas?.tras ?? TINTA;
  const { y: ym, meia } = p.motor;
  const tampa: Recorte = { vista: 'frente', cont: contorno([[-0.4, ym[0], 0], [-0.4, ym[1], 0], [meia, ym[1], 0.05], [meia, ym[0], 0.05]], seg), onde: TUDO };
  k.dois(() => {
    vidrado(c.parabrisa, [0.16, 2.95, 5.35], tF);
    vidrado(c.vigia, [1.1, 3.2, 4.7], tT);
    f.tinta(p.tintas?.teto ?? TINTA);
    c.teto.chapa(f, us(c.teto), vs(c.teto), []);
    f.tinta(tF);
    c.frente.chapa(f, us(c.frente), vs(c.frente), []);
    f.tinta(tT);
    const [motor] = c.tras.chapa(f, us(c.tras), vs(c.tras), [tampa]);
    f.peca = P.capo;
    c.tras.solda(f, motor);
    f.peca = h.peca = 0;
    h.dosDois(() => {
      h.peca = P.capo;
      h.tinta({ cor: '#3d3c39', rug: 0.85 });
      c.tras.solda(h, motor, { afasta: -0.03, vira: true });
      h.peca = 0;
    });
    // para-brisa partido no meio e a borracha
    if (nivel < 3) {
      f.tinta(BORRACHA);
      const l = c.parabrisa;
      friso(f, passos(4, 0.16, 2.95).map((i) => ({ p: l.em(l.u(i), 0), n: l.normal(l.u(i), 0) })), meiaCana(0.03, 0.01, 2));
    }
    // caixas de roda
    const xi = p.x - r.largura - 0.16 - 0.3;
    for (const z of r.z) {
      const a = Math.asin(entre((p.saia - r.raio) / r.arco, -0.9, 0.9));
      f.tinta(ESCURO);
      f.superficie(passos([12, 9, 7, 5][nivel], a, Math.PI - a), [0, 1], (q, t) => [lerp(p.x - 0.03, xi, t), r.raio + Math.sin(q) * (r.arco + 0.01), z + Math.cos(q) * (r.arco + 0.01)], { vira: true });
      f.superficie(passos(6, a, Math.PI - a), [0, 1], (q, t) => [xi, r.raio + Math.sin(q) * r.arco * (1 - t), z + Math.cos(q) * r.arco * (1 - t)], { vira: true });
      if (nivel === 3) continue;
      f.tinta(PRETO);
      const beira = L.risca('lado', passos([18, 12, 8][nivel], a, Math.PI - a).map((q): V2 => [z + Math.cos(q) * r.arco * 1.001, r.raio + Math.sin(q) * r.arco * 1.001]), TUDO);
      friso(f, beira, [[-0.03, 0.001], [-0.015, 0.012], [0.002, 0.008], [0.003, -0.05]]);
    }
    f.tinta(ESCURO);
    const zs = [p.frente - 0.02, r.z[0] + r.arco, r.z[0] - r.arco, r.z[1] + r.arco, r.z[1] - r.arco, p.tras + 0.02];
    zs.slice(0, -1).forEach((a, i) => {
      const w = i % 2 ? xi : p.x - 0.06;
      f.superficie([a, zs[i + 1]], [0, w], (z, x) => [x, p.saia + 0.02, z]);
    });
  });
  const roda = (z: number, peca: number, dupla: boolean) =>
    k.na(peca, () => f.em([p.x - (dupla ? 0.12 : 0.05) - r.largura / 2, r.raio, z], [0, 0, 0], () => rodaDeCaminhao(f, nivel, { raio: r.raio, largura: r.largura, aro: r.aro, tinta: r.tinta, dupla })));
  k.dois(() => {
    roda(r.z[0], P.frenteE, false);
    roda(r.z[1], P.tras, true);
  });
  for (const z of r.z) eixo(f, nivel, z, r.raio, p.x - 0.4);
  if (nivel < 3) k.risco(riscaFrente(c.tras, contornado([[-meia, ym[0], 0.05], [-meia, ym[1], 0.05], [meia, ym[1], 0.05], [meia, ym[0], 0.05]], perto ? 3 : 1, 0.2).filter((q) => q[0] >= 0)), 0.01);

  p.veste(k);
  f.sombreia((q, n, peca) => (peca === P.volante ? 1 : 1 - 0.4 * macio(0.55, 0.15, q[1]) * macio(0.75, -0.35, n[1])));

  // ------------------------------------------------------------ o que aparece com a tampa do motor aberta
  h.tinta(ESCURO);
  const [zf, zb] = [p.tras + 1.25, p.tras + 0.02];
  h.dosDois(() => {
    h.superficie([zf, zb], [ym[0] - 0.05, ym[1] + 0.05], (z, y) => [meia + 0.08, y, z]);
    h.superficie([zf, zb], [0, meia + 0.08], (z, x) => [x, ym[1] + 0.05, z], { vira: true });
    h.superficie([0, meia + 0.08], [ym[0] - 0.05, ym[1] + 0.05], (x, y) => [x, y, zf], { vira: true });
  });
  h.em([0, 0, 0], [0, Math.PI, 0], () => motorDagua(h, nivel, { p: [0, ym[0] + 0.06, -p.tras - 0.62], giro: 0, cilindros: 6, tampa: { cor: '#b8a02c', rug: 0.45, metal: 0.2 }, filtro: 'caixa', radiador: [0, ym[0] + 0.24, -p.tras - 1.2], parede: -p.tras - 1.24, meia: meia - 0.05 }));
  if (nivel === 3) return { chapa: f, vidro: null, aberto: h };
  if (perto) dentro(k, p, c, lados.e.janelas, lados.d.janelas, lados.d.folhas);
  g.tinta({ cor: '#000000', rug: 1 }, 0.72);
  g.peca = CHAO;
  g.adesivo([0, 0.018, (p.frente + p.tras) / 2], p.x * 2.6, (p.frente - p.tras) * 1.05, [0, 1, 0], [0, 0, 1], 'sombra');
  return { chapa: f, vidro: g, aberto: h };
}

/** Forro, assoalho com as escadas, bancos, barras e o posto de quem dirige. */
function dentro(k: Kit, p: ProjetoDeOnibus, c: Casca, janE: Canto[][], janD: Canto[][], fl: Folha[]): void {
  const { f, nivel } = k;
  const desde = f.pontos;
  const some = ([x, y, z]: V3): V3 => [x * 0.968, y - 0.03 * macio(p.cinta, p.alto, y), z * 0.992];
  const [L, J, T] = [c.lado.levada(some), c.janelas.levada(some), c.teto.levada(some)];
  const vao = (cont: Canto[]): Recorte => ({ vista: 'lado', cont: contorno(cont, 1), onde: TUDO });
  const liso = { ...p.cores.forro };
  const forra = (janelas: Canto[][], portas: Folha[]) => {
    f.tinta(liso);
    J.chapa(f, J.tu, [0, 1], [...janelas.map(vao), ...portas.map((q) => vao(q.cont))], { vira: true });
    L.chapa(f, L.tu, [0, (p.cinta - p.piso) / (p.cinta - p.saia)], portas.map((q) => vao(q.cont)), { vira: true });
  };
  forra(janE, []);
  f.outroLado(() => forra(janD, fl));
  f.dosDois(() => {
    T.chapa(f, ralos(T.tu, 5), ralos(T.tv, 3), [], { vira: true });
    c.vigia.chapa(f, c.vigia.tu, c.vigia.tv, [{ vista: 'malha', cont: contorno([[1.1, -6, 0], [3.2, -6, 0], [3.2, 4.7, 0.4], [1.1, 4.7, 0.4]], 1), onde: TUDO }], { afasta: -0.03, vira: true });
  });

  // assoalho com o vão das escadas
  const { piso, x } = p;
  const [zf, zt] = [p.frente - 0.05, p.tras + 0.08];
  const fundo = 0.86;
  const xs = -x + fundo;
  const y1 = p.portas.y[0];
  f.tinta(p.cores.piso);
  const [za, zb] = [p.frente - 0.42, p.tras + 0.3];
  bloco(f, [xs, piso - 0.03, za], [x - 0.05, piso, zb]);
  bloco(f, [-x * 0.84, piso - 0.03, zf], [x * 0.84, piso, za]);
  bloco(f, [-x * 0.84, piso - 0.03, zb], [x * 0.84, piso, zt]);
  const vaos = [p.portas.frente, ...(p.portas.tras ? [p.portas.tras] : [])];
  let de = za;
  for (const [a, b] of vaos) {
    bloco(f, [-x + 0.05, piso - 0.03, de], [xs, piso, a]);
    de = b;
    // paredes e degraus
    f.tinta({ cor: '#4a4c4e', rug: 0.6, metal: 0.3 });
    const n = 2;
    for (let i = 0; i < n; i++) {
      const y = lerp(y1, piso, i / n);
      const [xa, xb] = [-x + 0.03 + (fundo * i) / n, -x + (fundo * (i + 1)) / n];
      bloco(f, [xa, y - 0.03, a], [xb + 0.02, y, b]);
      bloco(f, [xb, y, a], [xb + 0.02, lerp(y1, piso, (i + 1) / n), b]);
      f.tinta(AMARELO);
      bloco(f, [xa, y, a], [xa + 0.03, y + 0.004, b]);
      f.tinta({ cor: '#4a4c4e', rug: 0.6, metal: 0.3 });
    }
    for (const z of [a, b]) f.superficie([0, 1], [0, 1], (s, t) => [lerp(-x + 0.03, xs, s), lerp(y1, piso, t), z], { vira: z === a });
    f.tinta(p.cores.piso);
  }
  bloco(f, [-x + 0.05, piso - 0.03, de], [xs, piso, zb]);

  // bancos: assento e encosto de plástico, pé de ferro e a alça
  const { larg } = p.bancos;
  const casal = (cx: number, z: number, w = larg, y = piso) => {
    f.tinta(p.cores.banco);
    f.em([cx, y + 0.42, z + 0.02], [-0.06, 0, 0], () => f.caixa(w, 0.07, 0.42, nivel ? 0 : 0.02));
    f.em([cx, y + 0.76, z - 0.21], [-0.14, 0, 0], () => f.caixa(w, 0.62, 0.06, nivel ? 0 : 0.02));
    f.tinta(ACO);
    f.em([cx, y + 0.2, z], [0, 0, 0], () => f.caixa(0.05, 0.4, 0.3, 0));
    if (nivel) return;
    f.tinta(AMARELO);
    f.tubo([[cx - w / 2 + 0.03, y + 1.04, z - 0.25], [cx - w / 2 + 0.03, y + 1.12, z - 0.26], [cx + w / 2 - 0.03, y + 1.12, z - 0.26], [cx + w / 2 - 0.03, y + 1.04, z - 0.25]], 0.014, 4);
  };
  for (const z of p.bancos.e) casal(x - 0.09 - larg / 2, z);
  for (const z of p.bancos.d) casal(-x + 0.09 + larg / 2, z);
  // degrau do fundo, em cima do motor, com o banco inteiriço
  f.tinta(p.cores.piso);
  bloco(f, [-x + 0.06, piso, p.bancos.fundo + 0.3], [x - 0.06, piso + 0.2, zb]);
  bloco(f, [-x * 0.84, piso, zb], [x * 0.84, piso + 0.2, zt]);
  casal(0, p.bancos.fundo, x * 2 - 0.3, piso + 0.2);

  // barras: duas no teto e as de pé
  f.tinta(AMARELO);
  const yb = p.alto - 0.3;
  const zi = p.assento[2] - 0.7;
  for (const s of [1, -1]) f.tubo([[s * 0.36, yb, zi], [s * 0.36, yb, p.bancos.fundo + 0.2]], 0.016, 5);
  const emPe = (bx: number, z: number, y0 = piso) => f.tubo([[bx, y0, z], [bx, p.alto - 0.06, z]], 0.018, 6);
  const fileiras = p.bancos.e.filter((_, i) => i % 2 === 0);
  for (const [i, z] of fileiras.entries()) emPe(i % 2 ? 0.36 : -0.36, z - 0.26);
  for (const [a, b] of vaos) for (const z of [a + 0.03, b - 0.03]) emPe(xs - 0.02, z);
  // corrimão das escadas
  for (const [a, b] of vaos) for (const z of [a - 0.05, b + 0.05]) f.tubo([[-x + 0.16, y1 + 0.7, z], [-x + 0.2, y1 + 0.82, z], [xs - 0.05, piso + 0.85, z]], 0.014, 5);

  if (p.catraca !== undefined) {
    // catraca de três braços e o posto de quem cobra
    const z = p.catraca;
    f.tinta({ cor: '#8d9194', rug: 0.4, metal: 0.5 });
    bloco(f, [-0.42, piso, z + 0.14], [-0.2, piso + 0.95, z - 0.14], 0.02);
    f.tinta({ cor: '#c4161c', rug: 0.35 });
    for (const q of [0, 1, 2]) {
      const g = (q / 3) * Math.PI * 2 + 0.5;
      f.tubo([[-0.2, piso + 0.82, z], [0.02, piso + 0.82 + Math.sin(g) * 0.1, z + Math.cos(g) * 0.1], [0.2, piso + 0.82 + Math.sin(g) * 0.28, z + Math.cos(g) * 0.28]], 0.017, 5);
    }
    f.tinta({ cor: '#56595c', rug: 0.7 });
    bloco(f, [-1.12, piso + 0.72, z + 0.3], [-0.46, piso + 0.78, z - 0.05], 0.01);
    casal(-0.8, z - 0.35, 0.44, piso + 0.1);
  }

  // posto de quem dirige: painel, volante, banco e a divisória
  const [ax, ay, az] = p.assento;
  f.tinta(p.painel.tinta);
  bloco(f, [x * 0.84, piso, p.painel.z + 0.56], [-0.5, p.painel.y - 0.12, p.painel.z + 0.3], 0.03);
  f.em([ax, p.painel.y - 0.08, p.painel.z + 0.2], [0.25, 0, 0], () => f.caixa(0.92, 0.2, 0.42, 0.05, 2));
  f.tinta(PRETO);
  f.em([ax, p.painel.y + 0.0, p.painel.z + 0.075], [-0.35, Math.PI, 0], () => {
    f.caixa(0.5, 0.15, 0.03, 0.01);
    f.tinta({ cor: '#ffffff', rug: 0.3 });
    for (const q of [-0.14, 0.14]) f.em([q, 0, 0.017], [0, 0, 0], () => f.disco(0.062, 16, 'relogio'));
  });
  fazVolante(f, p.volante, false);
  f.tinta(p.cores.banco);
  f.em([ax, ay - 0.1, az + 0.06], [-0.06, 0, 0], () => f.caixa(0.5, 0.13, 0.48, 0.05, 2));
  f.em([ax, ay + 0.27, az - 0.24], [-0.16, 0, 0], () => f.caixa(0.48, 0.66, 0.12, 0.05, 2));
  f.tinta(PRETO);
  f.em([ax, (ay - 0.17 + piso) / 2, az + 0.03], [0, 0, 0], () => f.caixa(0.36, ay - 0.17 - piso, 0.36, 0.02));
  f.tinta(ACO);
  f.tubo([[ax - 0.36, piso, az + 0.42], [ax - 0.36, piso + 0.45, az + 0.4], [ax - 0.34, piso + 0.62, az + 0.34]], 0.014, 6);
  f.tinta(PRETO);
  f.bola([ax - 0.34, piso + 0.65, az + 0.33], 0.032, 8, 5);
  for (const q of [-0.14, -0.02, 0.11]) f.em([ax + q, piso + 0.09, az + 0.68], [-0.7, 0, 0], () => f.caixa(0.07, 0.1, 0.014, 0.004));
  f.tinta(liso);
  bloco(f, [x - 0.06, piso, az - 0.5], [0.24, piso + 0.95, az - 0.53]);
  f.tinta(AMARELO);
  emPe(0.24, az - 0.515);

  f.sombreia((q) => 0.46 + 0.34 * macio(piso, p.alto - 0.2, q[1]), desde);
}

const ralos = (t: number[], n: number): number[] => (t.length <= n + 1 ? t : passos(n).map((q) => t[Math.round(q * (t.length - 1))]));

/** Retrovisor de ônibus: braço que desce da quina do teto com o espelho comprido. */
export function espelhosDeOnibus(k: Kit, a: V3, tinta: Tinta = PLASTICO): void {
  const { f, nivel } = k;
  if (nivel === 3) return;
  k.dois(() => {
    f.tinta(tinta);
    const [x, y, z] = a;
    f.tubo([[x, y, z], [x + 0.13, y + 0.03, z + 0.18], [x + 0.2, y - 0.06, z + 0.24], [x + 0.2, y - 0.16, z + 0.24]], 0.022, nivel < 2 ? 6 : 4);
    f.em([x + 0.2, y - 0.38, z + 0.24], [0, 0.12, 0], () => f.caixa(0.2, 0.44, 0.08, nivel < 2 ? 0.03 : 0));
    if (nivel > 1) return;
    f.tinta({ cor: '#cfd9de', metal: 1, rug: 0.05 });
    f.em([x + 0.2, y - 0.38, z + 0.24], [0, 0.12, 0], () => f.adesivo([0, 0, -0.042], 0.17, 0.4, [0, 0, -1], [0, 1, 0], 'liso'));
  });
}

/** Letreiro nos dois lados do ônibus (texto nunca sai espelhado). */
export function nosDoisLados(k: Kit, l: Lataria, q: V2, w: number, h: number, figura: NomeFigura, tinta: Tinta): void {
  for (const lado of [1, -1] as const) k.letreiro(l, 'lado', q, w, h, figura, tinta, { lado, afasta: 0.008 });
}
