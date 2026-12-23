import * as THREE from 'three';
import { RECORTE } from './fachadas';
import { COL, type Frame, type HeightFn, type LF, type PB, type PropColliders, type V3, cor } from './malha';
import type { Sombra } from './Buildings';

/**
 * Varandas, alpendres, sacadas de prédio e escadas de fora (entrega 4). O gerador já conferiu que
 * cada uma cabe sem passar por cima da rua, de outra casa, de árvore ou de poste
 * (ferramentas/mapa/letreiros.py); aqui só se monta a geometria e a física.
 */
export interface Obra {
  /** Detalhes de perto, grades recortadas, física e sombra do pedaço do bloco. */
  d: PB;
  lf: LF;
  coll: PropColliders;
  sombra: Sombra;
  f: Frame;
  ang: number;
  /** Meia profundidade e meia largura da casa, piso do térreo e altura de um andar. */
  hu: number;
  hv: number;
  piso: number;
  hA: number;
  /** Tinta da casa e do telhado. */
  tinta: THREE.Color;
  telha: THREE.Color;
  chao: HeightFn;
}

/** Tipos de guarda-corpo (os mesmos números do gerador). */
export const GRADE = 0;
export const MURETA = 1;
export const COBOGO = 2;
export const PAINEL = 3;

const FERRO = ['#2f3a35', '#e9e6df', '#5b2f22', '#2e4d7d', '#e9e6df'].map(cor);
const LAJE = cor('#c9c5ba');
const FUNDO = cor('#a39f95');
const VIDRO = cor('#d5e6ea');
const TELHA = cor('#b5603c');
const ALTURA = 0.95;
const ESPESSURA = 0.09;

/** Caixa de física no referencial da casa. */
function bate(o: Obra, u0: number, u1: number, v0: number, v1: number, y0: number, y1: number): void {
  const [x, , z] = o.f.P((u0 + u1) / 2, (v0 + v1) / 2, 0);
  o.coll.boxes.push(x, (y0 + y1) / 2, z, Math.abs(u1 - u0) / 2, (y1 - y0) / 2, Math.abs(v1 - v0) / 2, o.ang);
}

/** Caixa com a face de baixo (laje no ar: quem está na calçada vê por baixo). */
function laje(o: Obra, u0: number, u1: number, v0: number, v1: number, y0: number, y1: number, c = LAJE): void {
  const { d, f } = o;
  f.box(d, u0, u1, v0, v1, y0, y1, c, c);
  d.quad(f.P(u0, v0, y0), f.P(u1, v0, y0), f.P(u1, v1, y0), f.P(u0, v1, y0), FUNDO, 0, [0, -1, 0]);
}

/** Um lado do guarda-corpo, de (ua, va) a (ub, vb); os pés podem estar em alturas diferentes (escada). */
function guarda(o: Obra, ua: number, va: number, ub: number, vb: number, ya: number, yb: number, tipo: number, alt = ALTURA): void {
  const { d, lf, f } = o;
  const n = f.D(vb - va, ua - ub, 0);
  const l = Math.hypot(n[0], n[2]) || 1;
  const nr: V3 = [n[0] / l, 0, n[2] / l];
  if (tipo === GRADE) {
    const c = FERRO[Math.floor(Math.abs(o.f.x * 3 + o.f.z * 7)) % FERRO.length];
    const L = Math.hypot(ub - ua, vb - va) / RECORTE.passo;
    const [v0, v1] = RECORTE.grade;
    lf.plano([f.P(ua, va, ya), f.P(ub, vb, yb), f.P(ub, vb, yb + alt), f.P(ua, va, ya + alt)], [0, v0, L, v0, L, v1, 0, v1], [nr[0] * 0.5, 0.7, nr[2] * 0.5], c);
    return;
  }
  // parede dos dois lados com a tampa em cima
  const e = tipo === PAINEL ? 0.012 : ESPESSURA / 2;
  const [du, dv] = [((vb - va) / l) * e, ((ua - ub) / l) * e];
  const topo = alt;
  d.mat(tipo === COBOGO ? 'cobogo' : tipo === PAINEL ? 'vitrine' : 'reboco');
  const c = tipo === COBOGO ? COL.branco : tipo === PAINEL ? VIDRO : o.tinta;
  for (const s of [1, -1]) {
    d.quad(f.P(ua + du * s, va + dv * s, ya), f.P(ub + du * s, vb + dv * s, yb), f.P(ub + du * s, vb + dv * s, yb + topo), f.P(ua + du * s, va + dv * s, ya + topo), c, 0, [nr[0] * s, 0, nr[2] * s], s > 0 ? 1 : 0.85);
  }
  if (tipo === PAINEL) return;
  d.mat('concreto');
  d.quad(f.P(ua + du, va + dv, ya + topo), f.P(ub + du, vb + dv, yb + topo), f.P(ub - du, vb - dv, yb + topo), f.P(ua - du, va - dv, ya + topo), LAJE, 0, [0, 1, 0]);
}

/** Coluna quadrada com física. */
function coluna(o: Obra, u: number, v: number, topo: number, r = 0.1, c = o.tinta): void {
  const [x, , z] = o.f.P(u, v, 0);
  const y0 = o.chao(x, z) - 0.25;
  o.d.mat('reboco');
  o.f.box(o.d, u - r, u + r, v - r, v + r, y0, topo, c, c);
  o.coll.cyl.push(x, (y0 + topo) / 2, z, r + 0.02, (topo - y0) / 2);
}

/** Varanda do 2º piso, de `va` a `vb`; `colunas` = apoiada até o chão. */
export function varanda(o: Obra, va: number, vb: number, prof: number, tipo: number, colunas: boolean): void {
  const y = o.piso + o.hA;
  const u1 = o.hu + prof;
  o.d.mat('concreto');
  laje(o, o.hu, u1, va, vb, y - 0.14, y + 0.02);
  guarda(o, u1 - 0.05, va, u1 - 0.05, vb, y, y, tipo);
  guarda(o, o.hu, va + 0.05, u1, va + 0.05, y, y, tipo);
  guarda(o, u1, vb - 0.05, o.hu, vb - 0.05, y, y, tipo);
  if (colunas) for (const v of [va + 0.13, vb - 0.13]) coluna(o, u1 - 0.13, v, y - 0.14, 0.11);
  else if (prof > 0.75) {
    // mão-francesa embaixo da laje em balanço
    o.d.mat('concreto');
    for (const v of [va + 0.25, vb - 0.25]) {
      for (const s of [-1, 1]) o.d.tri(o.f.P(o.hu, v + s * 0.06, y - 0.55), o.f.P(o.hu, v + s * 0.06, y - 0.14), o.f.P(o.hu + prof * 0.7, v + s * 0.06, y - 0.14), LAJE, 0, o.f.D(0, s, 0));
      o.d.quad(o.f.P(o.hu, v - 0.06, y - 0.55), o.f.P(o.hu, v + 0.06, y - 0.55), o.f.P(o.hu + prof * 0.7, v + 0.06, y - 0.14), o.f.P(o.hu + prof * 0.7, v - 0.06, y - 0.14), FUNDO, 0, o.f.D(0.5, 0, -0.5));
    }
  }
  bate(o, o.hu, u1, va, vb, y - 0.14, y + 0.02);
  bate(o, u1 - 0.1, u1, va, vb, y, y + ALTURA);
  bate(o, o.hu, u1, va, va + 0.1, y, y + ALTURA);
  bate(o, o.hu, u1, vb - 0.1, vb, y, y + ALTURA);
  const [x, , z] = o.f.P(o.hu + prof / 2, (va + vb) / 2, 0);
  o.sombra.caixas.push(x, y - 0.14, y - 0.02, z, prof / 2, (vb - va) / 2, o.ang);
}

/**
 * Alpendre no térreo: telhadinho sobre colunas, piso e mureta com a passagem da porta. Devolve
 * até onde o piso avança (os degraus da porta começam dali).
 */
export function alpendre(o: Obra, va: number, vb: number, prof: number, tipo: number, porta: number): number {
  const { d, f, piso, hu } = o;
  const u1 = hu + prof;
  let g = Infinity;
  for (const v of [va, (va + vb) / 2, vb]) for (const u of [hu + 0.2, u1]) g = Math.min(g, o.chao(f.P(u, v, 0)[0], f.P(u, v, 0)[2]));
  d.mat('laje');
  f.box(d, hu, u1, va, vb, Math.min(g, piso) - 0.2, piso, LAJE, cor('#b9836a'));
  bate(o, hu, u1, va, vb, Math.min(g, piso) - 0.2, piso);
  // telhado: encosta logo abaixo do beiral da casa e cai para a frente
  const y0 = piso + 2.7;
  const y1 = piso + 2.28;
  const ue = u1 + 0.28;
  const [a, b] = [va - 0.12, vb + 0.12];
  const c = o.telha.r > o.telha.b * 1.6 ? o.telha : TELHA;
  d.mat('telha');
  d.quad(f.P(ue, b, y1), f.P(ue, a, y1), f.P(hu, a, y0), f.P(hu, b, y0), c, 0, f.D(0.2, 0, 1));
  d.mat('tabua');
  d.quad(f.P(ue, b, y1 - 0.08), f.P(ue, a, y1 - 0.08), f.P(hu, a, y0 - 0.08), f.P(hu, b, y0 - 0.08), COL.madeira, 0, f.D(-0.2, 0, -1));
  d.quad(f.P(ue, a, y1 - 0.08), f.P(ue, b, y1 - 0.08), f.P(ue, b, y1), f.P(ue, a, y1), COL.madeira, 0, f.D(1, 0, 0), 1.2);
  for (const [v, s] of [[a, -1], [b, 1]]) d.quad(f.P(hu, v, y0 - 0.08), f.P(ue, v, y1 - 0.08), f.P(ue, v, y1), f.P(hu, v, y0), COL.madeira, 0, f.D(0, s, 0), 1.2);
  const n = vb - va > 5 ? 3 : 2;
  for (let i = 0; i < n; i++) coluna(o, u1 - 0.12, va + 0.12 + ((vb - va - 0.24) * i) / (n - 1), y1 + 0.02, 0.09, COL.branco);
  // guarda-corpo baixo, aberto na frente da porta
  const alt = tipo === GRADE ? 0.85 : 0.7;
  const p0 = Math.max(va, porta - 0.75);
  const p1 = Math.min(vb, porta + 0.75);
  for (const [x0, x1] of [[va, p0], [p1, vb]]) {
    if (x1 - x0 < 0.35) continue;
    guarda(o, u1 - 0.05, x0, u1 - 0.05, x1, piso, piso, tipo, alt);
    bate(o, u1 - 0.1, u1, x0, x1, piso, piso + alt);
  }
  for (const v of [va + 0.05, vb - 0.05]) {
    guarda(o, hu, v, u1, v, piso, piso, tipo, alt);
    bate(o, hu, u1, v - 0.05, v + 0.05, piso, piso + alt);
  }
  const [x, , z] = f.P(hu + prof / 2, (va + vb) / 2, 0);
  o.sombra.caixas.push(x, y1 - 0.06, y1, z, prof / 2 + 0.1, (vb - va) / 2, o.ang);
  return u1;
}

/** Sacada de um andar de prédio (só o desenho: ninguém chega até ela). */
export function sacada(o: Obra, va: number, vb: number, y: number, prof: number, tipo: number): void {
  const u1 = o.hu + prof;
  o.d.mat('concreto');
  laje(o, o.hu, u1, va, vb, y - 0.12, y + 0.02);
  guarda(o, u1 - 0.05, va, u1 - 0.05, vb, y, y, tipo);
  guarda(o, o.hu, va + 0.05, u1, va + 0.05, y, y, tipo);
  guarda(o, u1, vb - 0.05, o.hu, vb - 0.05, y, y, tipo);
}

const ESPELHO = 0.205;
const PISADA = 0.262;
const PATAMAR = 0.95;
const LARGURA = 0.88;

/**
 * Escada de alvenaria até o 2º piso, encostada na lateral (`lugar` 1 = lado +v, 2 = lado -v, sobe da
 * frente para o fundo) ou na frente (3, sobe para o canto do lado contrário ao da porta). Dá para
 * subir. Devolve se ela coube.
 */
export function escada(o: Obra, lugar: number, comp: number, lado: number): boolean {
  const { d, f, hu, hv } = o;
  const topo = o.piso + o.hA;
  // t anda ao longo da escada (0 = pé) e s para fora da parede (0 a LARGURA)
  const canto = -lado * hv;
  const P =
    lugar === 3
      ? (t: number, s: number, y: number): V3 => f.P(hu + 0.02 + s, canto + lado * (comp + PATAMAR - t), y)
      : (t: number, s: number, y: number): V3 => f.P(hu - 0.3 - t, (lugar === 1 ? 1 : -1) * (hv + 0.02 + s), y);
  const fora: V3 = lugar === 3 ? f.D(1, 0, 0) : f.D(0, lugar === 1 ? 1 : -1, 0);
  const frente: V3 = lugar === 3 ? f.D(0, lado, 0) : f.D(1, 0, 0);
  const pe = P(-0.15, LARGURA / 2, 0);
  const g = o.chao(pe[0], pe[2]);
  // (na escada curta os degraus são mais altos: com menos de PISADA de fundo, quem joga não sobe)
  const n = Math.min(Math.ceil((topo - g) / ESPELHO), Math.floor(comp / PISADA));
  const pisada = comp / n;
  const h = (topo - g) / n;
  if (h > 0.3 || topo - g < 1.6) return false;
  let base = g;
  for (const t of [comp / 2, comp, comp + PATAMAR]) base = Math.min(base, o.chao(P(t, LARGURA, 0)[0], P(t, LARGURA, 0)[2]));
  base -= 0.25;
  const bloco = (t0: number, t1: number, y: number) => {
    const c = P((t0 + t1) / 2, LARGURA / 2, 0);
    const [mu, mv] = lugar === 3 ? [LARGURA / 2, (t1 - t0) / 2] : [(t1 - t0) / 2, LARGURA / 2];
    o.coll.boxes.push(c[0], (base + y) / 2, c[2], mu, (y - base) / 2, mv, o.ang);
  };
  d.mat('concreto');
  for (let i = 0; i < n; i++) {
    const y = g + (i + 1) * h;
    const t0 = i * pisada;
    const t1 = i === n - 1 ? comp + PATAMAR : t0 + pisada;
    d.quad(P(t0, 0, y), P(t0, LARGURA, y), P(t1, LARGURA, y), P(t1, 0, y), LAJE, 0, [0, 1, 0]);
    d.quad(P(t0, 0, y - h), P(t0, LARGURA, y - h), P(t0, LARGURA, y), P(t0, 0, y), LAJE, 0, frente, 0.8);
    bloco(t0, t1, y);
  }
  // lateral cheia (uma viga cobre a ponta dos degraus) e o fundo do patamar
  d.mat('reboco');
  d.origin(...P(0, 0, g), f.vx, f.vz);
  const s = LARGURA + 0.01;
  d.quad(P(0, s, base), P(comp, s, base), P(comp, s, topo + 0.06), P(0, s, g + h + 0.06), o.tinta, 0, fora, 0.96);
  d.quad(P(comp, s, base), P(comp + PATAMAR, s, base), P(comp + PATAMAR, s, topo + 0.06), P(comp, s, topo + 0.06), o.tinta, 0, fora, 0.96);
  d.quad(P(comp + PATAMAR, 0, base), P(comp + PATAMAR, s, base), P(comp + PATAMAR, s, topo + 0.06), P(comp + PATAMAR, 0, topo + 0.06), o.tinta, 0, [-frente[0], 0, -frente[2]], 0.9);
  // corrimão de ferro
  const [v0, v1] = RECORTE.grade;
  const c = FERRO[Math.floor(Math.abs(f.x * 5 + f.z)) % FERRO.length];
  const nr: V3 = [fora[0] * 0.5, 0.7, fora[2] * 0.5];
  const k = RECORTE.passo;
  const q = LARGURA - 0.04;
  o.lf.plano([P(0, q, g + h), P(comp, q, topo), P(comp, q, topo + 0.88), P(0, q, g + h + 0.88)], [0, v0, comp / k, v0, comp / k, v1, 0, v1], nr, c);
  o.lf.plano([P(comp, q, topo), P(comp + PATAMAR, q, topo), P(comp + PATAMAR, q, topo + 0.95), P(comp, q, topo + 0.95)], [0, v0, PATAMAR / k, v0, PATAMAR / k, v1, 0, v1], nr, c);
  o.lf.plano([P(comp + PATAMAR - 0.04, 0, topo), P(comp + PATAMAR - 0.04, q, topo), P(comp + PATAMAR - 0.04, q, topo + 0.95), P(comp + PATAMAR - 0.04, 0, topo + 0.95)], [0, v0, q / k, v0, q / k, v1, 0, v1], nr, c);
  const cx = P(comp + PATAMAR / 2, q, 0);
  const [mu, mv] = lugar === 3 ? [0.04, PATAMAR / 2] : [PATAMAR / 2, 0.04];
  o.coll.boxes.push(cx[0], topo + 0.48, cx[2], mu, 0.48, mv, o.ang);
  const fx = P(comp + PATAMAR - 0.04, LARGURA / 2, 0);
  const [nu, nv] = lugar === 3 ? [LARGURA / 2, 0.04] : [0.04, LARGURA / 2];
  o.coll.boxes.push(fx[0], topo + 0.48, fx[2], nu, 0.48, nv, o.ang);
  // a porta de cima
  d.mat('porta');
  const pm = comp + PATAMAR / 2;
  if (lugar === 3) d.quad(f.P(hu + 0.07, canto + lado * (PATAMAR / 2 + 0.4), topo), f.P(hu + 0.07, canto + lado * (PATAMAR / 2 - 0.4), topo), f.P(hu + 0.07, canto + lado * (PATAMAR / 2 - 0.4), topo + 2.05), f.P(hu + 0.07, canto + lado * (PATAMAR / 2 + 0.4), topo + 2.05), cor('#b58a5f'), 0, fora);
  else {
    const sv = lugar === 1 ? 1 : -1;
    d.quad(f.P(hu - 0.3 - pm - 0.4, sv * (hv + 0.07), topo), f.P(hu - 0.3 - pm + 0.4, sv * (hv + 0.07), topo), f.P(hu - 0.3 - pm + 0.4, sv * (hv + 0.07), topo + 2.05), f.P(hu - 0.3 - pm - 0.4, sv * (hv + 0.07), topo + 2.05), cor('#b58a5f'), 0, fora);
  }
  d.mat('liso');
  return true;
}
