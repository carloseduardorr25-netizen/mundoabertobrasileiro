import type { V3 } from '../city/malha';
import { CAPAS, GARRAFA, LATA, PACOTE, REMEDIO } from './embalagens';
import type { Cor, Molde } from './molde';
import { sorteio } from './texturas';

/**
 * Mercadoria das prateleiras. Cada produto leva a luz de um ponto só e, na prateleira, só tem os
 * lados que dá para ver (a frente é +z).
 */

/** Coisa redonda vista só de frente (garrafa, lata na prateleira): meia volta de um torno. */
function meiaVolta(m: Molde, perfil: [number, number][], x: number, y: number, z: number, cor: Cor, lados = 5): void {
  const n = perfil.length - 1;
  const alt = perfil[n][1] || 1;
  m.curva(lados, n, (s, t) => {
    const i = Math.round(t * n);
    const a = (s - 0.5) * Math.PI;
    const [r, h] = perfil[i];
    const p = perfil[Math.max(0, i - 1)];
    const q = perfil[Math.min(n, i + 1)];
    const l = Math.hypot(q[1] - p[1], p[0] - q[0]) || 1;
    const [nr, ny] = [(q[1] - p[1]) / l, (p[0] - q[0]) / l];
    return [[x + Math.sin(a) * r, y + h, z + Math.cos(a) * r] as V3, [Math.sin(a) * nr, ny, Math.cos(a) * nr] as V3];
  }, Math.PI * perfil[0][0], alt, cor);
}

/** Saco ou pacote em pé, com o rótulo na frente. */
export function pacote(m: Molde, id: number, x: number, y: number, z: number, w: number, h: number, d: number): void {
  m.miudo(x, y + h * 0.6, z + d / 2, [0, 0.25, 0.97], () => {
    m.mat('pacotes', id);
    const [x0, x1, zf, zt] = [x - w / 2, x + w / 2, z + d / 2, z - d / 2];
    // a frente é estufada: fecha em cima e embaixo
    const b = d * 0.2;
    m.quad([x0, y, zf - b], [x1, y, zf - b], [x1, y + h * 0.86, zf], [x0, y + h * 0.86, zf], '#ffffff');
    m.quad([x0, y + h * 0.86, zf], [x1, y + h * 0.86, zf], [x1, y + h, z], [x0, y + h, z], '#ffffff', 0.94);
    m.mat('pacotes', id);
    m.quad([x1, y, zf - b], [x1, y, zt], [x1, y + h * 0.95, zt], [x1, y + h * 0.86, zf], '#b9b4aa', 0.8);
    m.quad([x0, y, zt], [x0, y, zf - b], [x0, y + h * 0.86, zf], [x0, y + h * 0.95, zt], '#b9b4aa', 0.8);
  });
}

/** Caixinha (remédio, sabonete): três lados e a tampa. */
export function caixinha(m: Molde, id: number, x: number, y: number, z: number, w: number, h: number, d: number): void {
  m.miudo(x, y + h * 0.6, z + d / 2, [0, 0.25, 0.97], () => {
    m.mat('caixinhas', id);
    m.bloco([w, h, d], [x, y, z], '#ffffff', { faces: 'fcde', tapa: false });
  });
}

export function lata(m: Molde, id: number, x: number, y: number, z: number, r: number, h: number): void {
  m.miudo(x, y + h * 0.7, z + r, [0, 0.3, 0.95], () => {
    m.mat('caixinhas', LATA + id);
    meiaVolta(m, [[r, 0], [r, h]], x, y, z, '#ffffff', 5);
    m.mat('inox');
    m.disco(r, [x, y + h, z], '#c9ccce', 7);
  });
}

/** Garrafa com rótulo; `giro` completo quando fica em cima da mesa. */
export function garrafa(m: Molde, id: number, x: number, y: number, z: number, h = 0.3, vidro: Cor = '#6a3a12', inteira = false): void {
  const r = h * 0.125;
  m.miudo(x, y + h * 0.5, z + r, [0, 0.3, 0.95], () => {
    const corpo: [number, number][] = [[r, 0], [r, h * 0.56]];
    const pescoco: [number, number][] = [[r, h * 0.56], [r * 0.5, h * 0.72], [r * 0.38, h * 0.95]];
    m.mat('caixinhas', GARRAFA + (id % 16));
    if (inteira) m.torno(corpo, [x, y, z], '#ffffff', 8);
    else meiaVolta(m, corpo, x, y, z, '#ffffff');
    m.mat('liso', 0, { brilho: 0.7 });
    if (inteira) m.torno(pescoco, [x, y, z], vidro, 8);
    else meiaVolta(m, pescoco, x, y, z, vidro);
    m.cilindro(r * 0.42, r * 0.42, h * 0.05, [x, y + h * 0.95, z], '#d8b23a', { lados: 6, tapa: false });
  });
}

/** Garrafa de plástico de refrigerante, com o rótulo em volta. */
export function pet(m: Molde, id: number, x: number, y: number, z: number, h = 0.33, liquido: Cor = '#3a1a0c', inteira = false): void {
  const r = h * 0.15;
  m.miudo(x, y + h * 0.5, z + r, [0, 0.3, 0.95], () => {
    const f = (p: [number, number][], c: Cor) => (inteira ? m.torno(p, [x, y, z], c, 8) : meiaVolta(m, p, x, y, z, c));
    m.mat('liso', 0, { brilho: 0.6 });
    f([[r * 0.9, 0], [r, h * 0.06], [r, h * 0.34]], liquido);
    f([[r, h * 0.62], [r * 0.8, h * 0.76], [r * 0.32, h * 0.92]], liquido);
    m.mat('pacotes', id);
    f([[r * 1.01, h * 0.34], [r * 1.01, h * 0.62]], '#ffffff');
    m.mat('liso');
    m.cilindro(r * 0.36, r * 0.36, h * 0.07, [x, y + h * 0.92, z], '#d8281f', { lados: 6, tapa: false });
  });
}

type Tipo = 'pacote' | 'lata' | 'garrafa' | 'pet' | 'caixinha' | 'remedio';
export interface Fila {
  /** Desenhos usados, em ordem (cada produto ocupa um pedaço da prateleira). */
  tipo: Tipo;
  ids: number[];
  w: number;
  h: number;
  d: number;
  /** Quantos de cada, lado a lado. */
  n?: number;
  /** Cor do líquido ou do vidro, por produto. */
  cores?: string[];
}

/**
 * Enche uma prateleira de x0 a x1 com os produtos, arrumados em grupos iguais como na mercearia,
 * com um buraco aqui e outro ali de quem já comprou.
 */
export function enche(m: Molde, filas: Fila[], x0: number, x1: number, y: number, z: number, semente: number, falta = 0.07): void {
  const r = sorteio(semente);
  let x = x0;
  let k = Math.floor(r() * 50);
  while (x < x1 - 0.05) {
    const f = filas[k % filas.length];
    const id = f.ids[Math.floor(k / filas.length) % f.ids.length];
    const cor = f.cores?.[Math.floor(k / filas.length) % f.ids.length];
    const n = f.n ?? 3;
    for (let i = 0; i < n && x + f.w <= x1; i++) {
      const c = x + f.w / 2;
      const e = (r() - 0.5) * 0.02;
      if (r() > falta) {
        if (f.tipo === 'pacote') pacote(m, id, c, y, z + e, f.w * 0.94, f.h, f.d);
        else if (f.tipo === 'lata') lata(m, id, c, y, z + e + 0.03, f.w * 0.46, f.h);
        else if (f.tipo === 'garrafa') garrafa(m, id, c, y, z + e, f.h, cor);
        else if (f.tipo === 'pet') pet(m, id, c, y, z + e, f.h, cor);
        else caixinha(m, (f.tipo === 'remedio' ? REMEDIO : LATA) + id, c, y, z + e, f.w * 0.94, f.h, f.d);
      }
      x += f.w;
    }
    x += 0.025 + r() * 0.05;
    k++;
  }
}

const P = PACOTE;
/** Sortimentos prontos. */
export const SORTIMENTO = {
  graos: [{ tipo: 'pacote', ids: [P.arroz, P.feijao, P.acucar, P.flocao, P.farinha, P.macarrao], w: 0.17, h: 0.26, d: 0.12, n: 4 }] as Fila[],
  mercearia: [
    { tipo: 'pacote', ids: [P.cafe, P.leitepo, P.achocolatado, P.sal, P.biscoito, P.milho], w: 0.13, h: 0.2, d: 0.1, n: 4 },
    { tipo: 'lata', ids: [0, 3, 1, 5, 2, 4], w: 0.09, h: 0.11, d: 0.08, n: 5 },
    { tipo: 'pacote', ids: [P.biscoito, P.recheado, P.suco, P.salgadinho, P.molho], w: 0.14, h: 0.19, d: 0.09, n: 3 },
  ] as Fila[],
  limpeza: [
    { tipo: 'pet', ids: [P.sanitaria, P.detergente, P.oleo, P.vinagre], w: 0.105, h: 0.29, d: 0.1, n: 5, cores: ['#f2f2ec', '#8fd06a', '#e8b83a', '#d8c48a'] },
    { tipo: 'pacote', ids: [P.sabaopo, P.papel, P.vela], w: 0.18, h: 0.24, d: 0.1, n: 3 },
    { tipo: 'caixinha', ids: [13, 14, 12, 15], w: 0.1, h: 0.07, d: 0.09, n: 4 },
  ] as Fila[],
  bebidas: [
    { tipo: 'garrafa', ids: [0, 1, 4, 8, 9, 6], w: 0.095, h: 0.31, d: 0.09, n: 5, cores: ['#6a3a12', '#d8d2bf', '#b86a1c', '#6a3a12', '#d8d2bf', '#c9d8dc'] },
    { tipo: 'garrafa', ids: [2, 3, 5, 7, 12], w: 0.1, h: 0.33, d: 0.09, n: 4, cores: ['#24401f', '#4a1420', '#3f6f4a', '#8a5a1c', '#6a3a12'] },
  ] as Fila[],
  refris: [{ tipo: 'pet', ids: [P.guarana, P.cola, P.laranja, P.agua], w: 0.105, h: 0.31, d: 0.1, n: 4, cores: ['#a8641c', '#1f0c06', '#e87a1a', '#cfe6f0'] }] as Fila[],
  remedios: [
    { tipo: 'remedio', ids: [0, 1, 2, 3, 4, 5, 6, 7], w: 0.105, h: 0.075, d: 0.07, n: 4 },
    { tipo: 'remedio', ids: [8, 9, 10, 11, 12, 13, 14, 15], w: 0.085, h: 0.11, d: 0.06, n: 5 },
  ] as Fila[],
  perfumaria: [
    { tipo: 'pet', ids: [P.xampu, P.detergente, P.xampu], w: 0.09, h: 0.24, d: 0.08, n: 5, cores: ['#e88ab8', '#f2d23a', '#7ac0e8'] },
    { tipo: 'remedio', ids: [16, 17, 18, 19, 20, 21, 22, 23], w: 0.12, h: 0.085, d: 0.07, n: 4 },
  ] as Fila[],
};

/** Fita ou DVD em pé, com a capa de frente. */
export function capa(m: Molde, id: number, x: number, y: number, z: number, w = 0.125, h = 0.2): void {
  m.miudo(x, y + h / 2, z, [0, 0.2, 0.98], () => {
    m.mat('capas', ((id % CAPAS) + CAPAS) % CAPAS);
    m.bloco([w, h, 0.025], [x, y, z], '#ffffff', { faces: 'fc', tapa: false });
  });
}
