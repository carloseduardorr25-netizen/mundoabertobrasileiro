import type * as THREE from 'three';
import { fazAbertoDoCarro } from './carro-aberto';
import { type Casca, type Medidas, type Risco, barra, casca, coluna, contornado, corre, remendo, riscaFrente, riscaLado, segueInteiro } from './carroceria';
import { type V2, type V3, contorno, entre, lerp, linha, macio, menos, passos, ponto, soma, une } from './conta';
import { dentroDoCarro } from './carro-dentro';
import { type Abre, CHAO, type Estado, type Ficha, type Luz, giraEm, rodando } from './ficha';
import type { NomeFigura } from './figuras';
import { CAPRICHO, Forja, type Nivel, type Tinta } from './forja';
import { type Lataria, type Pt, type Recorte, type Vista, fresta, friso, meiaCana } from './lataria';
import { ACO, BORRACHA, CROMO, ESCURO, PRETO, rodaDeCarro } from './roda';

/**
 * Montagem dos carros de chapa: da folha de medidas (`Projeto`) saem a lataria com portas e tampas
 * que abrem, os vidros, as rodas, o interior e o cofre do motor. Cada carro só diz as medidas dele
 * e o que tem de próprio na frente, atrás e nos lados (`veste`).
 */

/** Peças que se mexem. */
export const P = { frenteE: 1, frenteD: 2, tras: 3, volante: 4, portaE: 5, portaD: 6, capo: 7, tampa: 8, atrasE: 10, atrasD: 11, tampaD: 12, tras2: 13, reboque: 14, rodaReboque: 15 };
/** Peças que trocam de lado no espelho. */
export const ESPELHO = { [P.frenteE]: P.frenteD, [P.portaE]: P.portaD, [P.atrasE]: P.atrasD };

export const TINTA: Tinta = { cor: '#ffffff', rug: 0.16, lataria: 1 };
export const PLASTICO: Tinta = { cor: '#26282a', rug: 0.7 };
export const BRANCA: Tinta = { cor: '#f1f0ea', rug: 0.2 };
/** Letreiros colados: sem brilho em volta das letras. */
export const PRATA: Tinta = { cor: '#d3d7d9', rug: 0.96 };
export const GIZ: Tinta = { cor: '#f4f3ee', rug: 0.96 };
export const VIDRO: Tinta = { cor: '#141d1c', rug: 0.03 };
export const VIDRO_LONGE: Tinta = { cor: '#1a2226', rug: 0.06 };

export type Canto = [number, number, number];
type Parte = 'lado' | 'janelas' | 'frente' | 'capo' | 'moldura' | 'teto' | 'mala' | 'tras';

export interface Projeto {
  medidas: Medidas;
  /** Partes com cor própria (o teto branco da Kombosa); o resto leva a cor do carro. */
  tintas?: Partial<Record<Parte, Tinta>>;
  /** Faixas ao longo da lateral: de onde até onde (0 = cintura, 1 = soleira) e a cor. */
  bandas?: [number, number, Tinta][];
  rodas: { z: V2; x: number; raio: number; largura: number; aro: number; tinta: Tinta; calota: number; arco: number; capa?: (f: Forja, nivel: Nivel) => void; /** Roda própria (a de caminhão). */ faz?: (f: Forja, nivel: Nivel) => void };
  /** Vão da porta da frente (z, y, raio do canto): começa em cima na frente, desce, vai para trás e sobe. */
  porta: Canto[];
  /** Porta de trás. `corre` = é de correr, só do lado direito, e anda isto para trás. */
  atras?: { cont: Canto[]; corre?: number; /** A que distância dela a pessoa para (m). */ longe?: number };
  vidros: { cont: Canto[]; em?: 'porta' | 'atras' }[];
  /** Beirada de chapa em volta dos vidros da frente e de trás, em fileiras do painel: [lado, embaixo, em cima]. */
  quadros: { frente: V3; tras: V3 };
  /** Tampa de trás: desce até `ate` (y) com meia largura `meia` na traseira; `vidro` = o vidro de trás sobe com ela; `folhas` = são duas portas que abrem para os lados. Sem ela, é só a cabine de um caminhão: o resto vem em `veste`. */
  tampa?: { ate: number; meia: number; abre: number; vidro: boolean; folhas?: boolean };
  /** Quanto o capô abre (rad). Sem ele, a frente é inteira. */
  capo?: number;
  /** Tampa do motor atrás, embaixo da porta de trás (Kombosa): de `ate` até `de`. */
  motorAtras?: { de: number; ate: number; meia: number; abre: number };
  /** Quadril de quem dirige. */
  assento: V3;
  piso: number;
  volante: { p: V3; giro: number; raio: number; tinta?: Tinta };
  /** Painel: altura do alto dele, o z da face e a meia largura. */
  painel: { y: number; z: number; meia: number; tinta: Tinta; estilo: 'antigo' | 'quadrado' | 'redondo' };
  cores: { forro: Tinta; banco: Tinta; meio: Tinta; estampa?: NomeFigura; /** Forro de baixo das laterais e das portas (o normal é a cor do banco). */ lateral?: Tinta };
  /** Bancos de trás: [z, altura do quadril]. */
  atrasBanco: V2[];
  encosto: { alto: number; cabeca: boolean };
  macaneta: { y: number; tipo: 'cromada' | 'preta' };
  retrovisor: { p: V2; tipo: 'redondo' | 'caixa' | 'alto'; tinta: Tinta };
  farois: Luz[];
  lanternas: Luz[];
  letreiro?: boolean;
  sirene?: boolean;
  /** Nomes do que se abre (o normal é Capô e Porta-malas). */
  nomes?: { capo?: [string, string]; tampa?: [string, string]; atras?: [string, string] };
  /** Frente, traseira, frisos e letreiros deste carro. */
  veste(k: Kit): void;
  /** O que aparece com o capô e a tampa abertos. */
  recheio(k: Kit, h: Forja): void;
  /** Ponta da frente e de trás do veículo inteiro, quando ele é maior que a cabine. */
  pontas?: V2;
  /** Degraus para subir na cabine alta: [x, y, z] de cada um, de baixo para cima. */
  degraus?: V3[];
  /** Mais coisas que se abrem de fora e mais peças que se mexem (caçamba, reboque, segundo eixo). */
  mais?: { abre?: Abre[]; mexe?(m: THREE.Matrix4[], e: Estado): void };
}

const TUDO: [number, number, number, number] = [0, 1, 0, 1];
/** Divide cada vão da lista em `k` partes. */
const malha = (t: number[], k: number): number[] => t.flatMap((a, i) => (i + 1 < t.length ? passos(k).slice(0, -1).map((q) => lerp(a, t[i + 1], q)) : [a]));

export interface Partes {
  porta: { l: Lataria; p: Pt[][] }[];
  atras: { l: Lataria; p: Pt[][] }[];
  tampa: { l: Lataria; p: Pt[][] }[];
}

/** O carro na bancada: as duas forjas, a casca e as ferramentas que todo carro usa. */
export class Kit {
  readonly perto: boolean;
  readonly partes: Partes = { porta: [], atras: [], tampa: [] };
  /** Peças que trocam de lado no espelho deste carro. */
  readonly espelho: Record<number, number>;
  /** Contorno do vidro de trás, em (costela, linha). */
  vigia: V2[] = [];

  constructor(
    readonly f: Forja,
    readonly g: Forja,
    readonly c: Casca,
    readonly p: Projeto,
    readonly nivel: Nivel,
  ) {
    this.perto = nivel < 2;
    this.espelho = p.tampa?.folhas ? { ...ESPELHO, [P.tampa]: P.tampaD } : ESPELHO;
  }

  /** Quantos gomos usar nesta versão. */
  s(n: number): number {
    return this.perto ? n : Math.max(6, Math.round(n * 0.45));
  }

  /** Faz dos dois lados, nas duas forjas. */
  dois(fn: () => void): void {
    this.f.dosDois(() => this.g.dosDois(fn, this.espelho), this.espelho);
  }

  /** Tudo que `fn` fizer mexe junto com a peça. */
  na(peca: number, fn: () => void): void {
    const antes = this.f.peca;
    this.f.peca = this.g.peca = peca;
    fn();
    this.f.peca = this.g.peca = antes;
  }

  /** Farol, pisca ou lanterna que acompanha a chapa, com moldura e, de perto, o vidro por cima. */
  lente(l: Lataria, vista: Vista, cantos: [V2, V2, V2, V2], o: { figura?: NomeFigura; tinta: Tinta; moldura?: Tinta; w?: number; h?: number; vidro?: boolean; n?: number; m?: number; afasta?: number }): void {
    const { f, g, perto, nivel } = this;
    f.tinta(o.tinta);
    const n = nivel === 3 ? 1 : (o.n ?? 4);
    const m = nivel === 3 ? 1 : (o.m ?? 2);
    remendo(f, l, vista, cantos, { figura: o.figura, n, m, afasta: o.afasta ?? 0.004, moldura: o.moldura && nivel < 3 ? { tinta: o.moldura, w: o.w ?? 0.02, h: o.h ?? 0.012 } : undefined });
    if (o.vidro && perto) {
      g.tinta({ cor: '#dfe8ea', rug: 0.03 }, 0.1);
      remendo(g, l, vista, cantos, { n, m, afasta: (o.afasta ?? 0.004) + 0.009 });
    }
  }

  /** Farol redondo na frente, com aro. */
  farolRedondo(x: number, y: number, z: number, r: number, aro: Tinta = CROMO): void {
    const { f, g, perto } = this;
    f.em([x, y, z], [0, -Math.PI / 2, 0], () => {
      f.tinta(aro);
      const e = r * 0.17;
      f.torno(perto ? [[r + e, -0.05], [r + e, 0.004], [r + e * 0.6, 0.016], [r, 0.014], [r - 0.004, -0.004]] : [[r + e, -0.05], [r + e, 0.012], [r, 0.004]], this.s(24));
    });
    f.tinta({ cor: '#ffffff', metal: 0.55, rug: 0.16 });
    f.em([x, y, z + 0.001], [0, 0, 0], () => f.disco(r, this.s(24), 'farol'));
    if (!perto) return;
    g.tinta({ cor: '#dfe8ea', rug: 0.03 }, 0.08);
    g.em([x, y, z + 0.007], [0, 0, 0], () => g.disco(r, 20, undefined, r * 0.24));
  }

  /** Grade: fundo escuro e barras deitadas. */
  grade(l: Lataria, cantos: [V2, V2, V2, V2], barras: number, tinta: Tinta, w = 0.012, moldura?: Tinta): void {
    const { f, nivel } = this;
    f.tinta(ESCURO);
    const em = remendo(f, l, 'frente', cantos, { n: this.perto ? 6 : 4, m: this.nivel === 3 ? 2 : 4, afasta: this.perto ? 0.004 : 0.009, moldura: moldura && nivel < 3 ? { tinta: moldura, w: 0.022, h: 0.014 } : undefined });
    if (nivel === 3) return;
    f.tinta(tinta);
    const n = this.perto ? barras : Math.min(4, Math.ceil(barras / 2));
    for (let k = 0; k < n; k++) friso(f, passos(this.perto ? 5 : 3).map((s) => em(s, (k + 0.5) / n)), meiaCana(this.perto ? w : w * 1.5, 0.01, 2));
  }

  /** Letreiro ou figura solta colada num lugar da chapa (sempre legível, dos dois lados do carro). */
  letreiro(l: Lataria, vista: Vista, q: V2, w: number, h: number, figura: NomeFigura, tinta: Tinta, o: { lado?: 1 | -1; vidro?: boolean; afasta?: number } = {}): void {
    const sai = o.afasta ?? 0.004 + w * 0.02;
    const f = o.vidro ?? true ? this.g : this.f;
    f.tinta(tinta, 1);
    const k = l.acha(vista, vista === 'lado' ? q : [Math.abs(q[0]), q[1]], TUDO);
    const s = vista === 'lado' ? (o.lado ?? 1) : q[0] < 0 ? -1 : 1;
    const [p, n] = [l.em(k.u, k.v), l.normal(k.u, k.v)];
    f.adesivo([(p[0] + n[0] * sai) * s, p[1] + n[1] * sai, p[2] + n[2] * sai], w, h, [n[0] * s, n[1], n[2]], [0, 1, 0], figura);
  }

  /** Placa com a moldura, de frente (1) ou de costas (−1). */
  placa(y: number, z: number, s: 1 | -1, figura: NomeFigura, deita = 0): void {
    const { f } = this;
    const n: V3 = [0, Math.sin(deita), Math.cos(deita) * s];
    f.tinta({ cor: '#ffffff', rug: 0.5 });
    f.adesivo([0, y + n[1] * 0.004, z + n[2] * 0.004], 0.4, 0.13, n, [0, 1, 0], figura);
    f.tinta(ACO);
    f.em([0, y, z], [-deita, s < 0 ? Math.PI : 0, 0], () => f.caixa(0.408, 0.138, 0.006, this.nivel ? 0 : 0.002));
  }

  /** Para-choque que dá a volta. */
  parachoque(meia: V2[], y: number, perfil: V2[], tinta: Tinta, faixa?: { y: number; h: number; tinta: Tinta }): void {
    const { f, nivel } = this;
    const n = [22, 16, 8, 6][nivel];
    f.tinta(tinta);
    barra(f, meia, y, nivel > 1 ? perfil.filter((_, i) => i % 2 === 0 || i === perfil.length - 1) : perfil, n);
    if (!faixa || nivel === 3) return;
    f.tinta(faixa.tinta);
    const fora = Math.max(...perfil.map((q) => q[1]));
    barra(f, meia, y + faixa.y, [[faixa.h / 2, fora - 0.002], [faixa.h / 2, fora + 0.008], [-faixa.h / 2, fora + 0.008], [-faixa.h / 2, fora - 0.002]], n);
  }

  /** Risco escuro (fresta) ao longo de um caminho na chapa. */
  risco(r: Risco, w = 0.006, fecha = false): void {
    this.f.tinta(ESCURO);
    for (const q of fecha ? [r] : semQuinas(r)) friso(this.f, q, fresta(w), { fecha });
  }

  /** Limpadores do para-brisa: braço e palheta, em (costela, linha) do vidro. */
  limpadores(l: [V2, V2, V2][]): void {
    if (!this.perto) return;
    const { f, c } = this;
    f.tinta(PRETO);
    for (const pts of l) {
      const r = segueInteiro(c.parabrisa, pts).map((q) => soma(q.p, q.n, 0.014));
      f.tubo(linha(r, 5), 0.005, 4);
      f.tubo([soma(r[0], [0, -0.025, 0.02]), r[1]], 0.0035, 4);
    }
  }

  antena(a: V3, b: V3): void {
    if (!this.perto) return;
    const { f } = this;
    f.tinta(CROMO);
    f.tubo([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], b], (t) => 0.004 - t * 0.0022, 4);
    f.bola(b, 0.005, 6, 4);
  }

  escape(x: number, y: number, z: number, r = 0.022): void {
    const { f } = this;
    f.tinta(ACO);
    f.tubo([[x, y, z + 0.35], [x, y - 0.004, z + 0.1], [x, y - 0.006, z]], r, this.s(10));
    f.tinta(ESCURO);
    f.em([x, y - 0.006, z + 0.004], [0, Math.PI, 0], () => f.disco(r * 0.92, this.s(10)));
  }

  /** Fecho da tampa, luz da placa... uma caixinha encostada na chapa. */
  botao(l: Lataria, vista: Vista, q: V2, w: number, h: number, d: number, tinta: Tinta): void {
    const { f } = this;
    const k = l.acha(vista, q, TUDO);
    const [p, n] = [l.em(k.u, k.v), l.normal(k.u, k.v)];
    f.tinta(tinta);
    f.em(soma(p, n, d * 0.3), [Math.atan2(-n[1], Math.hypot(n[0], n[2])), Math.atan2(n[0], n[2]), 0], () => f.caixa(w, h, d, Math.min(w, h, d) * 0.3));
  }
}

/** Parte um risco nas quinas vivas, para a fresta não abrir em leque. */
function semQuinas(r: Risco): Risco[] {
  const out: Risco[] = [[r[0]]];
  for (let i = 1; i < r.length; i++) {
    out[out.length - 1].push(r[i]);
    if (i + 1 >= r.length) break;
    const [a, b] = [menos(r[i].p, r[i - 1].p), menos(r[i + 1].p, r[i].p)];
    if (ponto(une(a), une(b)) < 0.8) out.push([r[i]]);
  }
  return out.filter((q) => q.length > 1);
}

/** Meio contorno da tampa de trás visto de trás (x, y): fecha com folga por cima. */
const riscoDaTampa = (t: NonNullable<Projeto['tampa']>, seg: number): V2[] => contorno([[-0.4, 9, 0], [-0.4, t.ate, 0], [t.meia, t.ate, 0.05], [t.meia, 9, 0]], seg);

/** Beirada da tampa de trás (meio carro), do meio de cima até o meio de baixo. */
export function beiraDaTampa(c: Casca, p: Projeto, k: number): Risco {
  const q = p.tampa!;
  const cima = q.vidro ? c.vigia : c.mala!;
  const lado = q.vidro ? (t: number) => corre(c.vigia, [[t, 1]])[0] : (t: number) => corre(c.mala!, [[t, 1]])[0];
  const v1 = c.tras.acha('frente', [q.meia, c.tras.em(0, 0.5)[1]], TUDO).v;
  const r = corre(cima, passos(k, 0, 0.98).map((v) => [0, v]));
  r.push(...passos(k * 2).map(lado));
  r.push(...corre(c.tras, passos(2, 0.96, v1).map((v) => [0, v])));
  r.push(...c.tras.risca('frente', contornado([[q.meia, c.tras.em(0, v1)[1] - 0.03, 0], [q.meia, q.ate, 0.05], [0, q.ate, 0]], 2, 0.14).filter((w, i, l) => i === 0 || Math.hypot(w[0] - l[i - 1][0], w[1] - l[i - 1][1]) > 1e-4).filter((_, i, l) => i <= l.findIndex((w) => w[0] < 1e-6)), TUDO));
  return r;
}

/** Beirada do capô (meio carro), do meio de trás até o meio da frente. */
export function beiraDoCapo(c: Casca, k: number): Risco {
  const l = c.capo!;
  return [...corre(l, passos(k, 0, 0.98).map((v) => [1, v])), ...corre(l, passos(k * 2, 1, 0).map((u) => [u, 1])), ...corre(l, passos(k, 0.96, 0).map((v) => [0, v]))];
}

/**
 * Até que hora da cena as mãos alcançam a ponta de uma tampa que sobe (`p` = dobradiça, `ang` = giro
 * dela aberta), com a pessoa indo de `perto` para `longe` (z).
 */
function horaDeSoltar(ponta: V3, p: V3, ang: number, perto: number, longe: number): number {
  let t = 0.5;
  while (t < 1.02) {
    const q = t + 0.03;
    const a = ang * macio(0.38, 0.98, q);
    const [dy, dz] = [ponta[1] - p[1], ponta[2] - p[2]];
    const y = p[1] + dy * Math.cos(a) - dz * Math.sin(a);
    const z = p[2] + dy * Math.sin(a) + dz * Math.cos(a);
    if (Math.hypot(y - 1.36, z - lerp(perto, longe, macio(0.45, 0.85, q))) > 0.55) break;
    t = q;
  }
  return Math.min(t, 1.02);
}

/** Mãos dos lados do volante (acompanham um pouco a volta dele) e pés nos pedais. */
export const maosNoVolante =
  (volante: Projeto['volante'], piso: number): Ficha['apoio'] =>
  (m, a) => {
    const volta = entre(Math.atan2(m[P.volante].elements[1], m[P.volante].elements[0]) * 0.4, -0.7, 0.7);
    const { p: v, raio, giro } = volante;
    const mao = (s: number): V3 => {
      const g = 0.22 + volta * s;
      return [v[0] - a.x + s * Math.cos(g) * raio, v[1] + Math.sin(g) * raio * Math.cos(giro) - a.y, v[2] + Math.sin(g) * raio * Math.sin(giro) - a.z];
    };
    const pe = piso + 0.02 - a.y;
    const zPe = Math.min(0.64, v[2] - a.z + 0.16);
    return { pes: [[0.1, pe, zPe - 0.04], [-0.03, pe + 0.01, zPe]], maos: [mao(1), mao(-1)], tronco: -0.13 };
  };

export function montaCarro(p: Projeto): Ficha & { assento: V3 } {
  const c = casca(p.medidas);
  const { rodas: r, volante } = p;
  const giro = volante.giro;
  const coluna: V3 = [0, Math.sin(giro), -Math.cos(giro)];
  // dobradiças: tiradas da própria chapa
  const frentePorta = p.porta[0][0];
  const cinta = p.porta[0][1];
  const xDobra = c.lado.em(c.lado.acha('lado', [frentePorta, cinta - 0.25], TUDO).u, 0.3)[0] - 0.03;
  const dobra = {
    porta: { p: [xDobra, 0, frentePorta] as V3, abre: 1.15 },
    capo: c.capo && p.capo ? { p: soma(c.capo.em(1, 0), [0, -0.02, -0.01]), abre: p.capo } : null,
    tampa: p.tampa && !p.tampa.folhas ? { p: soma(p.tampa.vidro ? c.vigia.em(0, 0) : c.mala!.em(0, 0), [0, -0.015, 0.02]), abre: p.tampa.abre } : null,
    folhas: p.tampa?.folhas ? { p: soma(c.tras.em(0, 1), [-0.02, 0, 0.0]), abre: p.tampa.abre } : null,
    motor: p.motorAtras ? { p: soma(c.tras.em(c.tras.acha('frente', [0, p.motorAtras.de], TUDO).u, 0), [0, 0, 0.01]), abre: p.motorAtras.abre } : null,
    atras: p.atras && !p.atras.corre ? { p: [xDobra, 0, p.atras.cont[0][0]] as V3, abre: 1.1 } : null,
  };
  const fundo = { frente: p.medidas.frente.reduce((m, q) => Math.max(m, q[1]), 0), tras: p.medidas.tras.reduce((m, q) => Math.min(m, q[1]), 0) };
  const abre: Abre[] = [];
  const nomes = { capo: ['Motor', 'o capô do motor'] as [string, string], tampa: p.tampa?.vidro ? (['Porta-malas', 'a tampa de trás'] as [string, string]) : (['Porta-malas', 'o porta-malas'] as [string, string]), atras: ['Porta de trás', 'a porta de trás'] as [string, string], ...p.nomes };
  if (dobra.capo) {
    const q = c.capo!.em(0, 0.16);
    const ponta: V3 = [0.12, q[1] - 0.02, q[2] + 0.01];
    const z = fundo.frente + 0.48;
    abre.push({ qual: 'capo', nome: nomes.capo[0], artigo: nomes.capo[1], peca: P.capo, ponta, lugar: [0, z], chega: 0.18, abaixa: entre(1.0 - q[1], 0, 0.3), solta: horaDeSoltar(ponta, dobra.capo.p, -dobra.capo.abre, z - 0.18, z) });
  }
  if (dobra.motor) {
    const k = c.tras.acha('frente', [0.12, p.motorAtras!.ate + 0.03], TUDO);
    abre.push({ qual: 'capo', nome: nomes.capo[0], artigo: nomes.capo[1], peca: P.capo, ponta: soma(c.tras.em(k.u, k.v), [0, 0, -0.02]), lugar: [0, fundo.tras - 0.55], chega: 0.15, abaixa: 0.3 });
  }
  if (dobra.folhas) {
    // duas portas: cada mão puxa uma, e a pessoa recua para elas passarem
    const y = p.macaneta.y;
    const k = c.tras.acha('frente', [0.05, y], TUDO);
    abre.push({ qual: 'tampa', nome: nomes.tampa[0], artigo: nomes.tampa[1], peca: P.tampa, folha: P.tampaD, ponta: soma(c.tras.em(k.u, k.v), [0.02, 0, -0.03]), lugar: [0, fundo.tras - 1.0], chega: 0.5, abaixa: 0, solta: 0.72 });
  }
  if (dobra.tampa) {
    const k = c.tras.acha('frente', [0.12, p.tampa!.ate + 0.03], TUDO);
    const q = c.tras.em(k.u, k.v);
    // fica fora do caminho da tampa e chega perto para pegar
    const [dy, dz] = [q[1] - dobra.tampa.p[1], q[2] - dobra.tampa.p[2]];
    const g = dobra.tampa.abre;
    const fora = Math.min(dz, -Math.hypot(dy, dz) * (Math.atan2(-dz, -dy) + g > Math.PI / 2 ? 1 : Math.sin(Math.atan2(-dz, -dy) + g))) + dobra.tampa.p[2];
    const z = Math.min(fundo.tras - 0.5, fora - 0.3);
    const ponta: V3 = [0.12, q[1], q[2] - 0.02];
    abre.push({ qual: 'tampa', nome: nomes.tampa[0], artigo: nomes.tampa[1], peca: P.tampa, ponta, lugar: [0, z], chega: fundo.tras - 0.42 - z, abaixa: entre(0.95 - q[1], 0, 0.3), solta: horaDeSoltar(ponta, dobra.tampa.p, g, fundo.tras - 0.42, z) });
  }
  if (p.atras) {
    const zs = p.atras.cont.map((q) => q[0]);
    const [z0, z1] = [Math.max(...zs), Math.min(...zs)];
    // na de correr o puxador fica na frente; na de abrir, atrás
    const zm = p.atras.corre ? z0 - 0.12 : z1 + 0.13;
    const x = c.lado.em(c.lado.acha('lado', [zm, p.macaneta.y], TUDO).u, c.lado.acha('lado', [zm, p.macaneta.y], TUDO).v)[0];
    for (const [qual, peca, s] of [['atrasE', P.atrasE, 1], ['atrasD', P.atrasD, -1]] as const) {
      if (p.atras.corre && s > 0) continue;
      abre.push({ qual, nome: nomes.atras[0], artigo: nomes.atras[1], peca, ponta: [(x + 0.03) * s, p.macaneta.y, zm], lugar: [s * (x + (p.atras.longe ?? 0.5)), p.atras.corre ? zm - 0.12 : z1 - 0.1], chega: 0, abaixa: 0, corre: p.atras.corre });
    }
  }
  abre.push(...(p.mais?.abre ?? []));
  const zs = p.porta.map((q) => q[0]);
  const ys = p.porta.map((q) => q[1]);
  const trasPorta = Math.min(...zs);
  const soleira = Math.min(...ys);
  const xEm = (z: number, y: number) => {
    const k = c.lado.acha('lado', [z, y], TUDO);
    return c.lado.em(k.u, k.v)[0];
  };
  const xm = xEm(trasPorta + 0.1, p.macaneta.y);

  return {
    assento: p.assento,
    raio: r.raio,
    farois: p.farois,
    lanternas: p.lanternas,
    letreiro: p.letreiro,
    sirene: p.sirene,
    abre,
    portas: { porta: [P.portaE, P.portaD], macaneta: [xm + 0.035, p.macaneta.y, trasPorta + 0.1], quina: [xm - 0.03, cinta + 0.04, trasPorta + 0.02], alca: [xEm(trasPorta + 0.4, cinta - 0.12) - 0.09, cinta - 0.12, trasPorta + 0.4], tras: trasPorta, soleira, piso: p.piso, meia: xEm(trasPorta + 0.3, soleira + 0.03), painel: [p.painel.y + 0.02, p.painel.z + 0.04], degraus: p.degraus },
    faz: (nivel) => faz(p, nivel),
    mexe(m, e) {
      for (const [q, x] of [[P.frenteE, r.x], [P.frenteD, -r.x]]) {
        const eixo: V3 = [x, r.raio, r.z[0]];
        rodando(m[q], eixo, e.roda, giraEm(m[CHAO], eixo, [0, 1, 0], -e.vira));
      }
      rodando(m[P.tras], [0, r.raio, r.z[1]], e.roda);
      giraEm(m[P.volante], volante.p, coluna, -e.vira * 3);
      const { porta, capo, tampa, folhas, motor, atras } = dobra;
      giraEm(m[P.portaE], porta.p, [0, 1, 0], -porta.abre * e.portaE);
      giraEm(m[P.portaD], [-porta.p[0], 0, porta.p[2]], [0, 1, 0], porta.abre * e.portaD);
      if (capo) giraEm(m[P.capo], capo.p, [1, 0, 0], -capo.abre * e.capo);
      else if (motor) giraEm(m[P.capo], motor.p, [1, 0, 0], motor.abre * e.capo);
      if (tampa) giraEm(m[P.tampa], tampa.p, [1, 0, 0], tampa.abre * e.tampa);
      else if (folhas) {
        giraEm(m[P.tampa], folhas.p, [0, 1, 0], -folhas.abre * e.tampa);
        giraEm(m[P.tampaD], [-folhas.p[0], 0, folhas.p[2]], [0, 1, 0], folhas.abre * e.tampa);
      }
      if (atras) {
        giraEm(m[P.atrasE], atras.p, [0, 1, 0], -atras.abre * e.atrasE);
        giraEm(m[P.atrasD], [-atras.p[0], 0, atras.p[2]], [0, 1, 0], atras.abre * e.atrasD);
      } else if (p.atras?.corre) {
        // primeiro salta para fora, depois corre pelo trilho
        m[P.atrasD].makeTranslation(-0.075 * macio(0, 0.18, e.atrasD), 0, -p.atras.corre * macio(0.1, 1, e.atrasD));
      }
      p.mais?.mexe?.(m, e);
      m[CHAO].identity();
    },
    apoio: maosNoVolante(volante, p.piso),
  };
}

function faz(p: Projeto, nivel: Nivel): { chapa: Forja; vidro: Forja | null; aberto: Forja } {
  const f = new Forja();
  const g = new Forja();
  f.capricho = g.capricho = CAPRICHO[nivel];
  const c = casca(p.medidas);
  const k = new Kit(f, g, c, p, nivel);
  const { perto } = k;
  const { lado: L, janelas: J } = c;
  const seg = [5, 3, 2, 1][nivel];
  const de = (q: Parte): Tinta => p.tintas?.[q] ?? TINTA;
  const { rodas: r } = p;
  const sub = [2, 1, 1, 1][nivel];
  const poupa = (t: number[], n: number) => (t.length <= n + 1 ? t : passos(n).map((q) => t[Math.round(q * (t.length - 1))]));
  const u = (l: Lataria, n = 3) => (nivel === 3 ? poupa(l.tu, n) : malha(l.tu, sub));
  const v = (l: Lataria, n = 4) => (nivel === 3 ? poupa(l.tv, n) : malha(l.tv, sub));

  // ------------------------------------------------------------ lateral e janelas
  const roda = (z: number): Recorte => ({ vista: 'lado', cont: passos([26, 20, 14, 8][nivel]).slice(0, -1).map((t) => [z + Math.cos(t * Math.PI * 2) * r.arco, r.raio + Math.sin(t * Math.PI * 2) * r.arco]), onde: TUDO });
  const vao = (cont: Canto[]): Recorte => ({ vista: 'lado', cont: contorno(cont, seg), onde: TUDO });
  // (a cabine de caminhão só tem o eixo da frente)
  const eixos = p.tampa ? r.z : r.z.slice(0, 1);
  const arcos = eixos.map(roda);
  const portas = [vao(p.porta), ...(p.atras ? [vao(p.atras.cont)] : [])];
  const vidros = p.vidros.map((q) => vao(q.cont));
  const pecaDe = { porta: P.portaE, atras: P.atrasE };
  const poe = (l: Lataria, q: Pt[][], peca: number, guarda: 'porta' | 'atras') => {
    f.peca = peca;
    l.solda(f, q);
    f.peca = 0;
    k.partes[guarda].push({ l, p: q });
  };
  k.dois(() => {
    const nu = nivel === 3 ? poupa(L.tu, 6) : malha(L.tu, sub);
    const nv = v(L, 4);
    for (const [a, b, tinta] of p.bandas ?? [[0, 1, de('lado')] as [number, number, Tinta]]) {
      f.tinta(tinta);
      const partes = L.chapa(f, nu, [a, ...nv.filter((q) => q > a + 1e-3 && q < b - 1e-3), b], [...arcos, ...portas]);
      poe(L, partes[arcos.length], P.portaE, 'porta');
      if (portas[1]) poe(L, partes[arcos.length + 1], P.atrasE, 'atras');
    }
    f.tinta(de('janelas'));
    const partes = J.chapa(f, nivel === 3 ? poupa(J.tu, 5) : J.tu, nivel === 3 ? poupa(J.tv, 2) : J.tv, [...vidros, ...portas]);
    poe(J, partes[vidros.length], P.portaE, 'porta');
    if (portas[1]) poe(J, partes[vidros.length + 1], P.atrasE, 'atras');
    const h = perto ? g : f;
    h.tinta(perto ? VIDRO : VIDRO_LONGE, perto ? 0.42 : 1);
    p.vidros.forEach((q, i) => {
      h.peca = q.em ? pecaDe[q.em] : 0;
      J.solda(h, partes[i], { afasta: perto ? -0.006 : -0.003 });
      h.peca = 0;
    });
  });

  // ------------------------------------------------------------ painéis do meio
  const quadro = (l: Lataria, [a, b, d]: V3, emPe: boolean): V2[] => {
    // `emPe`: a primeira costela é a de baixo (para-brisa); senão é a de cima (vidro de trás)
    const [n, m] = [l.tu.length - 1, l.tv.length - 1];
    const [i0, i1] = emPe ? [b, n - d] : [d, n - b];
    const j = Math.min(m - 0.3, coluna(a / 6));
    // (nas portas de duas folhas cada uma tem o vidro dela)
    if (!emPe && p.tampa?.folhas) return contorno([[i0, 0.45, 0.25], [i1, 0.45, 0.25], [i1, j, 0.25], [i0, j, 0.25]], seg);
    return contorno([[i0, -m, 0], [i1, -m, 0], [i1, j, 0.45], [i0, j, 0.45]], seg);
  };
  const vidrado = (l: Lataria, q: V3, emPe: boolean, peca: number, parte: Parte) => {
    const cont = quadro(l, q, emPe);
    f.tinta(de(parte));
    f.peca = peca;
    const [dentro] = l.chapa(f, nivel === 3 ? poupa(l.tu, 2) : u(l), v(l), [{ vista: 'malha', cont, onde: TUDO }]);
    const h = perto ? g : f;
    h.tinta(perto ? VIDRO : VIDRO_LONGE, perto ? 0.42 : 1);
    h.peca = peca;
    l.solda(h, dentro, { afasta: perto ? -0.006 : -0.003 });
    f.peca = g.peca = 0;
    return cont;
  };
  let contF: V2[] = [];
  let contT: V2[] = [];
  k.dois(() => {
    contF = vidrado(c.parabrisa, p.quadros.frente, true, 0, 'moldura');
    contT = vidrado(c.vigia, p.quadros.tras, false, p.tampa?.vidro ? P.tampa : 0, 'moldura');
    f.tinta(de('teto'));
    c.teto.chapa(f, u(c.teto, 5), v(c.teto), []);
    f.tinta(de('frente'));
    c.frente.chapa(f, u(c.frente, 4), v(c.frente), []);
    if (c.capo) {
      f.tinta(de('capo'));
      f.peca = p.capo ? P.capo : 0;
      c.capo.chapa(f, u(c.capo), v(c.capo), []);
    }
    f.peca = 0;
    if (c.mala) {
      f.tinta(de('mala'));
      f.peca = P.tampa;
      c.mala.chapa(f, u(c.mala), v(c.mala), []);
      f.peca = 0;
    }
    f.tinta(de('tras'));
    if (!p.tampa) {
      c.tras.chapa(f, u(c.tras, 4), v(c.tras), []);
      return;
    }
    const cortes: Recorte[] = [{ vista: 'frente', cont: riscoDaTampa(p.tampa, seg), onde: TUDO }];
    const q = p.motorAtras;
    if (q) cortes.push({ vista: 'frente', cont: contorno([[-0.4, q.de, 0], [-0.4, q.ate, 0], [q.meia, q.ate, 0.04], [q.meia, q.de, 0.04]], seg), onde: TUDO });
    const [tampa, motor] = c.tras.chapa(f, u(c.tras, 4), v(c.tras), cortes);
    f.peca = P.tampa;
    c.tras.solda(f, tampa);
    k.partes.tampa.push({ l: c.tras, p: tampa });
    if (motor) {
      f.peca = P.capo;
      c.tras.solda(f, motor);
    }
    f.peca = 0;
  });

  k.vigia = contT;

  // ------------------------------------------------------------ caixas de roda e assoalho
  const xi = r.x - r.largura / 2 - 0.09;
  k.dois(() => {
    for (const z of eixos) {
      const ys = L.em(L.acha('lado', [z + r.arco, 0.3], TUDO).u, 1)[1];
      const a = Math.asin(entre((ys - r.raio) / r.arco, -0.9, 0.9));
      const giros = passos([20, 14, 9, 5][nivel], a, Math.PI - a);
      const beira = L.risca('lado', giros.map((q) => [z + Math.cos(q) * r.arco * 1.001, r.raio + Math.sin(q) * r.arco * 1.001]), TUDO);
      f.tinta(ESCURO);
      f.superficie(giros.length > 6 ? passos(6, a, Math.PI - a) : giros, [0, 1], (q, t) => [lerp(L.em(L.acha('lado', [z, r.raio + r.arco], TUDO).u, 0.6)[0] - 0.05, xi, t), r.raio + Math.sin(q) * (r.arco + 0.02), z + Math.cos(q) * (r.arco + 0.02)], { vira: true });
      f.superficie(giros, [0, 1], (q, t) => [xi, r.raio + Math.sin(q) * (r.arco + 0.02) * (1 - t), z + Math.cos(q) * (r.arco + 0.02) * (1 - t)], { vira: true });
      if (nivel === 3) continue;
      f.tinta(p.bandas ? p.bandas[p.bandas.length - 1][2] : de('lado'));
      friso(f, beira, perto ? [[-0.013, 0.0005], [-0.006, 0.007], [0.001, 0.005], [0.002, -0.05]] : [[-0.012, 0.0005], [0.001, 0.005], [0.002, -0.05]]);
    }
    f.tinta(ESCURO);
    const fim = [L.em(0, 1)[2], L.em(1, 1)[2]];
    // trechos do fundo: sobe em cima de cada eixo
    const cortesZ = [fim[0], ...eixos.flatMap((z) => [z + r.arco, z - r.arco]), fim[1]];
    for (const [i, z0] of cortesZ.slice(0, -1).entries()) {
      const [z1, dentro] = [cortesZ[i + 1], i % 2 === 1];
      if (z0 <= z1) continue;
      f.superficie(dentro ? [0, 1] : [0, 0.5, 1], [0, 1], (t, q) => {
        const s = L.em(L.acha('lado', [lerp(z0, z1, t), 0.3], TUDO).u, 1);
        return [q * (dentro ? xi : s[0]), dentro ? r.raio : s[1], lerp(z0, z1, t)];
      }, { vira: true });
    }
  });

  // ------------------------------------------------------------ rodas
  const fazRoda = (z: number, peca: number) =>
    k.na(peca, () =>
      f.em([r.x, r.raio, z], [0, 0, 0], () => {
        if (r.faz) r.faz(f, nivel);
        else rodaDeCarro(f, nivel, { raio: r.raio, largura: r.largura, aro: r.aro, roda: r.tinta, calota: r.calota });
        r.capa?.(f, nivel);
      }),
    );
  k.dois(() => {
    fazRoda(r.z[0], P.frenteE);
    if (p.tampa) fazRoda(r.z[1], P.tras);
  });

  // ------------------------------------------------------------ frestas, borrachas e puxadores
  if (nivel < 3) detalhes(k, contF, contT);
  p.veste(k);
  f.sombreia((q, n, peca) => (peca === P.volante ? 1 : 1 - 0.42 * macio(0.5, 0.1, q[1]) * macio(0.75, -0.35, n[1])));
  const aberto = fazAbertoDoCarro(k);
  if (nivel === 3) return { chapa: f, vidro: null, aberto };
  if (perto) dentroDoCarro(k, [...arcos, ...portas], [...vidros, ...portas]);
  g.tinta({ cor: '#000000', rug: 1 }, 0.72);
  g.peca = CHAO;
  const [zf, zt] = p.pontas ? [p.pontas[0] + 0.25, p.pontas[1] - 0.25] : [L.em(0, 0.6)[2] + 0.25, L.em(1, 0.6)[2] - 0.25];
  g.adesivo([0, 0.018, (zf + zt) / 2], (r.x + r.largura) * 2.75, (zf - zt) * 1.06, [0, 1, 0], [0, 0, 1], 'sombra');
  return { chapa: f, vidro: g, aberto };
}

function detalhes(k: Kit, contF: V2[], contT: V2[]): void {
  const { f, c, p, perto, nivel } = k;
  const seg = perto ? 3 : 1;
  const passo = [0.07, 0.13, 0.3][nivel];
  const vao = (cont: Canto[]) => riscaLado(c, contornado(cont, seg, passo));

  k.dois(() => {
    k.na(P.portaE, () => k.risco(vao(p.porta), 0.007, true));
    if (p.atras && !p.atras.corre) k.na(P.atrasE, () => k.risco(vao(p.atras!.cont), 0.007, true));
    if (c.capo && p.capo) k.na(P.capo, () => k.risco(beiraDoCapo(c, perto ? 4 : 2), 0.008));
    if (p.tampa) k.na(P.tampa, () => k.risco(beiraDaTampa(c, p, perto ? 4 : 2), 0.008));
    if (p.tampa?.folhas) {
      const m = perto ? 6 : 3;
      const v1 = c.tras.acha('frente', [0, p.tampa.ate], TUDO).u;
      k.na(P.tampa, () => k.risco([...corre(c.vigia, passos(m, 0.02, 0.98).map((t) => [t, 0.004])), ...corre(c.tras, passos(m, 0, v1).map((t) => [t, 0.004]))], 0.01));
      f.tinta(BORRACHA);
      k.na(P.tampa, () => friso(f, segueInteiro(c.vigia, contT), meiaCana(0.03, 0.008, 2), { fecha: true }));
    }
    const m = p.motorAtras;
    if (m) k.na(P.capo, () => k.risco(riscaFrente(c.tras, contornado([[0, m.de, 0], [m.meia, m.de, 0.04], [m.meia, m.ate, 0.04], [0, m.ate, 0]], seg, 0.14).slice(0, -1)), 0.008));
    // borrachas das janelas de lado
    for (const q of p.vidros) {
      k.na(q.em ? { porta: P.portaE, atras: P.atrasE }[q.em] : 0, () => {
        f.tinta(BORRACHA);
        friso(f, vao(q.cont), meiaCana(0.024, 0.007, 2), { fecha: true });
      });
    }
    // calha do teto
    if (perto) {
      f.tinta(p.tintas?.teto ?? TINTA);
      friso(f, corre(c.teto, passos(10).map((t) => [t, 1])), meiaCana(0.018, 0.012, 2));
    }
  });
  if (p.atras?.corre) {
    f.outroLado(() => {
      k.na(P.atrasE, () => k.risco(vao(p.atras!.cont), 0.008, true));
      // trilho da porta de correr
      const zs = p.atras!.cont.map((q) => q[0]);
      f.tinta(ESCURO);
      friso(f, riscaLado(c, passos(6, Math.min(...zs), Math.min(...zs) - p.atras!.corre! - 0.05).map((z) => [z, p.macaneta.y + 0.06])), fresta(0.03));
    }, ESPELHO);
  }
  // borracha dos vidros da frente e de trás, dando a volta inteira
  for (const [l, cont, peca] of [[c.parabrisa, contF, 0], [c.vigia, contT, p.tampa?.vidro ? P.tampa : 0]] as const) {
    if (l === c.vigia && p.tampa?.folhas) continue;
    const meia = cont.filter((q) => q[1] > -0.5);
    // o contorno vem fechado por fora do meio do carro: aqui só a metade de dentro, e o espelho dela
    const [i0, i1] = [cont[0][0], cont[1][0]];
    const n = perto ? 4 : 2;
    const v1 = Math.max(...cont.map((q) => q[1])) - 0.47;
    const de = passos(n, 0, v1);
    const curva = meia.filter((q) => q[1] > 0);
    const meio: V2[] = [...de.map((v): V2 => [i1, v]), ...curva, ...de.map((v): V2 => [i0, v]).reverse()];
    const volta = [...meio, ...meio.slice(1, -1).reverse().map(([a, b]): V2 => [a, -b])];
    f.tinta(BORRACHA);
    k.na(peca, () => friso(f, segueInteiro(l, volta.map(([a, b]) => [a, b === 0 ? 1e-4 : b])), meiaCana(0.03, 0.008, perto ? 3 : 2), { fecha: true }));
  }

  // maçanetas e retrovisores
  const zs = p.porta.map((q) => q[0]);
  const trinco = (z: number) => {
    const [a, b] = riscaLado(c, [[z, p.macaneta.y], [z + 0.13, p.macaneta.y]]);
    if (p.macaneta.tipo === 'cromada') {
      f.tinta(CROMO);
      f.tubo(linha([soma(a.p, a.n, 0.002), soma(a.p, a.n, 0.024), soma(b.p, b.n, 0.026), soma(b.p, b.n, 0.002)], perto ? 8 : 3), 0.0085, perto ? 5 : 3, { tampas: true });
      return;
    }
    f.tinta(PLASTICO);
    f.em(soma(a.p, a.n, 0.003), [0, Math.PI / 2, 0], () => f.em([-0.065, 0, 0], [0, 0, 0], () => f.caixa(0.15, 0.045, 0.022, 0.008)));
    if (!perto) return;
    f.tinta(ESCURO);
    f.em(soma(a.p, a.n, 0.0148), [0, Math.PI / 2, 0], () => f.adesivo([-0.065, -0.009, 0], 0.11, 0.014, [0, 0, 1], [0, 1, 0], 'liso'));
  };
  const { retrovisor: q } = p;
  k.dois(() => {
    k.na(P.portaE, () => {
      trinco(Math.min(...zs) + 0.05);
      const [e] = riscaLado(c, [q.p]);
      f.tinta(q.tinta);
      if (q.tipo === 'redondo') {
        f.tubo(linha([e.p, soma(e.p, [0.045, 0.02, -0.002]), soma(e.p, [0.09, 0.07, -0.01])], perto ? 6 : 3), 0.006, perto ? 6 : 4);
        f.em(soma(e.p, [0.098, 0.1, -0.012]), [0, Math.PI - 0.12, 0], () => {
          f.em([0, 0, 0], [0, -Math.PI / 2, 0], () => f.torno([[0.05, -0.004], [0.053, 0.002], [0.05, 0.007], [0.047, 0.004]], k.s(18)));
          f.em([0, 0, -0.002], [0, Math.PI, 0], () => f.disco(0.0515, k.s(18), undefined, 0.02));
          f.tinta({ cor: '#cfd9de', metal: 1, rug: 0.03 });
          f.em([0, 0, 0.0045], [0, 0, 0], () => f.disco(0.048, k.s(18)));
        });
        return;
      }
      if (q.tipo === 'alto') {
        // espelhão de caminhão, em pé, preso por dois braços
        for (const y of [-0.02, 0.36]) f.tubo([soma(e.p, [-0.03, y, 0]), soma(e.p, [0.2, y + 0.02, 0.05])], 0.011, perto ? 6 : 3);
        f.em(soma(e.p, [0.24, 0.18, 0.05]), [0, -0.16, 0], () => {
          f.caixa(0.2, 0.44, 0.07, 0.03, 2);
          f.tinta({ cor: '#cfd9de', metal: 1, rug: 0.03 });
          f.adesivo([0, 0.05, -0.0355], 0.168, 0.29, [0, 0, -1], [0, 1, 0], 'liso');
          f.adesivo([0, -0.155, -0.0355], 0.168, 0.09, [0, 0, -1], [0, 1, 0], 'liso');
        });
        return;
      }
      f.em(soma(e.p, [0.03, 0.02, 0.0]), [0, 0, 0], () => f.caixa(0.09, 0.035, 0.05, 0.012));
      f.em(soma(e.p, [0.125, 0.045, -0.015]), [0, -0.12, 0], () => {
        f.caixa(0.17, 0.115, 0.075, 0.028, 2);
        f.tinta({ cor: '#cfd9de', metal: 1, rug: 0.03 });
        f.adesivo([0, 0, -0.0385], 0.142, 0.088, [0, 0, -1], [0, 1, 0], 'liso');
      });
    });
    if (p.atras && !p.atras.corre) k.na(P.atrasE, () => trinco(Math.min(...p.atras!.cont.map((w) => w[0])) + 0.08));
  });
  if (p.atras?.corre) {
    const z0 = Math.max(...p.atras.cont.map((w) => w[0]));
    f.outroLado(() => k.na(P.atrasE, () => trinco(z0 - 0.19)), ESPELHO);
  }
}
