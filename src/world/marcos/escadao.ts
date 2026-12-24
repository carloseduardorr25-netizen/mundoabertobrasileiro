import type { CityData, Via } from '../city/CityData';
import { COL, cor } from '../city/malha';
import { Obra, type Onde, type U3 } from './pecas';

/**
 * A escadaria principal do morro: os dois becos que sobem da avenida até a igreja viram degraus de
 * verdade, com o espelho pintado pelos moradores, a beira caiada, corrimão nos trechos mais em pé e
 * bandeirinhas atravessadas.
 */

/** Os becos, de baixo para cima. */
const BECOS = ['morro_desce0_19', 'morro_desce0_50', 'morro_desce0_55'];
/** Altura de cada degrau (m): baixo, para o pé não sumir nele. */
const DEGRAU = 0.13;
const TINTAS = ['#d9483b', '#e9b130', '#3f86c4', '#4aa564', '#e8e2d2', '#d9783a', '#8a5aa8', '#e8e2d2'].map(cor);
const PISO = [cor('#c8c2b4'), cor('#bcb5a6'), cor('#d0cabd')];
const CAL = cor('#f1eee4');
const AZUL = cor('#2f64a8');

const PT = { x: 0, z: 0, dx: 0, dz: 0 };

export function escadao(data: CityData, dentro: (x: number, z: number) => boolean, onde: (x: number, z: number) => Onde): void {
  let conta = 0;
  for (const id of BECOS) {
    const v = data.vias.find((q) => q.id === id);
    if (v) conta = beco(data, v, conta, dentro, onde);
  }
  // o arco de ferro com o nome da igreja no pé de cada beco
  for (const a of arcosDoEscadao(data)) {
    if (!dentro(a.x, a.z)) continue;
    const m = new Obra(onde(a.x, a.z), a.x, a.z, a.ang);
    const w = a.larg / 2 + 0.16;
    for (const l of [-1, 1]) {
      m.cano(m.o.b, [0, l * w, a.y - 3.5], [0, l * w, a.y + 0.42], 0.06, AZUL, 6);
      m.o.coll.cyl.push(m.P([0, l * w, 0])[0], a.y - 1.6, m.P([0, l * w, 0])[2], 0.07, 1.6);
    }
    for (const h of [-0.36, 0.36]) m.cano(m.o.b, [0, -w, a.y + h], [0, w, a.y + h], 0.045, AZUL, 5);
  }
}

/** O perfil de um beco: por onde passa, para que lado sobe e onde fica cada degrau. */
type Perfil = ReturnType<typeof calculaPerfil>;
const perfis = new WeakMap<Via, Perfil>();
function perfil(data: CityData, v: Via): Perfil {
  let p = perfis.get(v);
  if (!p) perfis.set(v, (p = calculaPerfil(data, v)));
  return p;
}
function calculaPerfil(data: CityData, v: Via) {
  const total = v.s[v.s.length - 1];
  const meia = v.largura / 2 - 0.06;
  /** Altura do beco em `s`: a maior da largura toda, para o degrau não afundar de um lado. */
  const H = (s: number) => {
    data.viaPoint(v, s, PT);
    const [x, z, dx, dz] = [PT.x, PT.z, PT.dx, PT.dz];
    return Math.max(...[-meia, 0, meia].map((o) => data.heightAt(x - dz * o, z + dx * o)));
  };
  // as pontas ficam livres para o encontro com a rua
  // (nas curvas a rua entra mais na boca do beco: a escada começa depois dela)
  const livre = (de: number, para: number) => {
    let s = de;
    for (let i = 0; i < 16; i++, s += para * 0.2) {
      data.viaPoint(v, s, PT);
      const [x, z, dx, dz] = [PT.x, PT.z, PT.dx, PT.dz];
      if (![-meia, meia].some((o) => naRua(data, x - dz * o, z + dx * o, 0.1))) break;
    }
    return s;
  };
  const [s0, s1] = [livre(2.9, 1), livre(total - 2.9, -1)];
  const sobe = H(s1) > H(s0) ? 1 : -1;
  const N = Math.round((s1 - s0) / 0.1);
  /** Onde a ladeira passa de um degrau para o outro (sempre subindo). */
  const marcas: { s: number; y: number }[] = [];
  const pe = sobe > 0 ? s0 : s1;
  const y0 = H(pe);
  // o pé da escada pode estar atravessado na ladeira: os primeiros degraus partem do lado mais baixo
  data.viaPoint(v, pe, PT);
  let alto = Math.min(y0, ...[-meia, meia].map((o) => data.heightAt(PT.x - PT.dz * o, PT.z + PT.dx * o)));
  let falta = y0 - alto > 0.05;
  marcas.push({ s: sobe > 0 ? s0 : s1, y: alto });
  for (let i = 1; i <= N; i++) {
    const s = sobe > 0 ? s0 + i * 0.1 : s1 - i * 0.1;
    let y = H(s);
    if (falta && y >= alto + DEGRAU) {
      if (Math.abs(s - marcas[marcas.length - 1].s) < 0.28) continue;
      falta = y > alto + DEGRAU + 0.04;
      y = Math.min(y, alto + DEGRAU + 0.02);
    }
    if (y >= alto + DEGRAU) {
      alto = y;
      marcas.push({ s, y });
    }
  }
  marcas.push({ s: sobe > 0 ? s1 : s0, y: H(sobe > 0 ? s1 : s0) });
  const ponto = (s: number, o: number): [number, number] => {
    data.viaPoint(v, s, PT);
    return [PT.x - PT.dz * o * sobe, PT.z + PT.dx * o * sobe];
  };
  /** Do pé do beco, `e` metros para cima. */
  const doPe = (e: number) => (sobe > 0 ? s0 + e : s1 - e);
  return { meia, H, s0, s1, sobe, marcas, alto, y0, ponto, doPe };
}

/** É degrau? (no trecho quase plano o beco continua como era) */
const ehDegrau = (a: { s: number }, e: { s: number }) => Math.abs(e.s - a.s) <= 3.2 && Math.abs(e.s - a.s) >= 0.12;

/** Quantos degraus vão da avenida até a igreja. */
export function contaDegraus(data: CityData): number {
  let n = 0;
  for (const id of BECOS) {
    const v = data.vias.find((q) => q.id === id);
    if (v) perfil(data, v).marcas.forEach((m, i, t) => { if (i && ehDegrau(t[i - 1], m)) n++; });
  }
  return n;
}

/** O ponto fica na pista (ou a menos de um palmo) de alguma rua de carro? */
function naRua(data: CityData, x: number, z: number, folga = 0.35): boolean {
  return data.vias.some((v) => {
    if (v.pedestre) return false;
    const r = v.largura / 2 + folga;
    for (let s = 0; s <= v.s[v.s.length - 1]; s += 1) {
      data.viaPoint(v, s, PT);
      const d = Math.abs(PT.x - x) + Math.abs(PT.z - z);
      if (d < r * 1.5 && Math.hypot(PT.x - x, PT.z - z) < r) return true;
      // (longe: pula para perto)
      if (d > 40) s += d / 2 - 10;
    }
    return false;
  });
}

const arcos = new WeakMap<CityData, Arco[]>();
interface Arco {
  x: number;
  y: number;
  z: number;
  ang: number;
  larg: number;
}
/** Os arcos no pé de cada beco, onde vai a placa: o meio dela e para onde ela olha. */
export function arcosDoEscadao(data: CityData): Arco[] {
  let lista = arcos.get(data);
  if (!lista) arcos.set(data, (lista = calculaArcos(data)));
  return lista;
}
function calculaArcos(data: CityData): Arco[] {
  return BECOS.flatMap((id) => {
    const v = data.vias.find((q) => q.id === id);
    if (!v) return [];
    const p = perfil(data, v);
    // sobe o beco até os dois pés do arco saírem da rua (nas curvas ela entra na boca do beco)
    let e = 0.6;
    while (e < 6 && [-1, 1].some((l) => naRua(data, ...p.ponto(p.doPe(e), l * (p.meia + 0.16))))) e += 0.2;
    const s = p.doPe(e);
    const y = p.H(s) + 3.15;
    data.viaPoint(v, s, PT);
    return [{ x: PT.x, y, z: PT.z, ang: Math.atan2(-PT.dz * p.sobe, -PT.dx * p.sobe), larg: p.meia * 2 }];
  });
}

function beco(data: CityData, v: Via, conta: number, dentro: (x: number, z: number) => boolean, onde: (x: number, z: number) => Onde): number {
  const { meia, H, s0, s1, sobe, marcas, alto, y0, ponto } = perfil(data, v);
  for (let i = 0; i + 1 < marcas.length; i++) {
    const [a, e] = [marcas[i], marcas[i + 1]];
    const L = Math.abs(e.s - a.s);
    if (!ehDegrau(a, e)) continue;
    const m = (a.s + e.s) / 2;
    data.viaPoint(v, m, PT);
    if (!dentro(PT.x, PT.z)) continue;
    // u aponta morro abaixo
    const ang = Math.atan2(-PT.dz * sobe, -PT.dx * sobe);
    const q = new Obra(onde(PT.x, PT.z), PT.x, PT.z, ang);
    const { b, d } = q.o;
    const y = e.y + 0.012;
    const pe = a.y - 0.05;
    const loc = (s: number, o: number): U3 => {
      const [x, z] = ponto(s, o);
      const [ex, ez] = [x - q.f.x, z - q.f.z];
      return [ex * q.f.ux + ez * q.f.uz, ex * q.f.vx + ez * q.f.vz, 0];
    };
    const [A, B, C, D] = [loc(a.s, -meia), loc(a.s, meia), loc(e.s, meia), loc(e.s, -meia)];
    const em = (p: U3, h: number): U3 => [p[0], p[1], h];
    const n = conta + i;
    // o espelho pintado, o piso de cimento e o fio branco na beira
    q.placa(b, 'reboco', [em(A, pe), em(B, pe), em(B, y), em(A, y)], [1, 0, 0], TINTAS[(n * 3) % TINTAS.length]);
    q.placa(b, 'concreto', [em(A, y), em(B, y), em(C, y), em(D, y)], [0, 0, 1], PISO[n % PISO.length]);
    const beira = (p: U3, r: U3, k: number): U3 => [p[0] + (r[0] - p[0]) * k, p[1] + (r[1] - p[1]) * k, y + 0.006];
    const k = Math.min(0.5, 0.09 / L);
    q.placa(d, 'liso', [beira(A, D, 0), beira(B, C, 0), beira(B, C, k), beira(A, D, k)], [0, 0, 1], CAL);
    q.solido(-L / 2, L / 2, -meia, meia, a.y - 0.3, y);
  }
  // corrimão de cano, encostado de um lado (no meio, quem sobe reto esbarrava nele), onde a subida é forte
  const inclina = (alto - y0) / Math.max(1, s1 - s0);
  if (inclina > 0.12) {
    const passo = 2.4;
    for (let s = s0 + 1; s + passo < s1 - 1; s += passo) {
      const [p, r] = [ponto(s, meia - 0.06), ponto(s + passo, meia - 0.06)];
      // (nas curvas a rua entra na boca do beco: ali não vai cano)
      if (!dentro(p[0], p[1]) || naRua(data, ...p)) continue;
      const q = new Obra(onde(p[0], p[1]), p[0], p[1], 0);
      const [ya, yb] = [H(s), H(s + passo)];
      const de: U3 = [0, 0, ya + 0.95];
      const ate: U3 = [r[0] - p[0], r[1] - p[1], yb + 0.95];
      q.cano(q.o.d, [0, 0, ya - 0.1], de, 0.028, COL.ferro, 4);
      q.cano(q.o.d, de, ate, 0.03, cor('#2f64a8'), 5);
      q.o.coll.cyl.push(p[0], ya + 0.5, p[1], 0.05, 0.5);
    }
  }
  // cordas de bandeirinha de parede a parede
  for (let s = s0 + 7; s < s1 - 4; s += 13) {
    const [p, r] = [ponto(s, -meia - 0.5), ponto(s + 1.4, meia + 0.5)];
    if (!dentro(p[0], p[1])) continue;
    const q = new Obra(onde(p[0], p[1]), p[0], p[1], 0);
    const y = H(s) + 3.5;
    const [ex, ez] = [r[0] - p[0], r[1] - p[1]];
    const l = Math.hypot(ex, ez);
    const at = (t: number): U3 => [ex * t, ez * t, y - Math.sin(t * Math.PI) * 0.3];
    q.cano(q.o.d, at(0), at(0.5), 0.01, CAL, 3);
    q.cano(q.o.d, at(0.5), at(1), 0.01, CAL, 3);
    const N2 = 9;
    for (let i = 0; i < N2; i++) {
      const [f, g] = [at((i + 0.15) / N2), at((i + 0.85) / N2)];
      const c = TINTAS[(i * 3 + conta) % TINTAS.length];
      for (const k of [1, -1]) q.placa(q.o.d, 'liso', [f, g, [g[0], g[1], g[2] - 0.26], [f[0], f[1], f[2] - 0.26]], [(-ez / l) * k, (ex / l) * k, 0], c, 0, k > 0 ? 1 : 0.85);
    }
  }
  return conta + marcas.length;
}
