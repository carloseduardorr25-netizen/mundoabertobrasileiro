import * as THREE from 'three';
import { FAIXA, IMAGEM, REGIAO, type Barba, type Corte } from './corpo';
import { remapa } from './cabeca';
import { granula, metalFino, olhoFino, rostoFino } from './pintaFina';

/**
 * Pinta a imagem de uma pessoa: rosto, cabelo, camisa, bermuda ou saia, boné e chinelo. Uma imagem
 * pequena por pessoa, repintada quando ela troca de roupa.
 */

export type Estampa = 'faixa' | 'time' | 'listras' | 'surfe' | 'botoes' | 'flores' | 'avental' | 'regata' | 'pele' | 'lisa' | 'polo' | 'xadrez' | 'banda';

export interface Pintura {
  pele: string;
  cabelo: string;
  mulher: boolean;
  bigode: boolean;
  corte?: Corte;
  /** Mechas claras. */
  mechas?: boolean;
  barba?: Barba;
  /** Cor da barba e da sobrancelha (sem isso, a do cabelo). */
  fio?: string;
  /** O pano de baixo e o solado, na roupa montada peça por peça. */
  pano?: 'liso' | 'jeans' | 'tactel' | 'cargo' | 'florido';
  sola?: string;
  idosa: boolean;
  /** Cor da camisa, do detalhe e da bermuda (ou saia). */
  camisa: string;
  detalhe: string;
  baixo: string;
  estampa: Estampa;
  /** Número nas costas (camisa de time). */
  numero: string;
  manga: boolean;
  saia: boolean;
  calca?: boolean;
  bone: string | null;
  chinelo: string;
  /** Corpo esculpido: rosto pintado de perto (pintaFina.ts). */
  fino?: boolean;
  /** Risquinho na sobrancelha. */
  risco?: boolean;
}

type C2 = CanvasRenderingContext2D;

/** Clareia (k > 1) ou escurece uma cor. */
export function tom(cor: string, k: number): string {
  const c = new THREE.Color(cor).convertLinearToSRGB();
  const f = (v: number) => Math.round(255 * THREE.MathUtils.clamp(k > 1 ? v + (1 - v) * (k - 1) : v * k, 0, 1));
  return `rgb(${f(c.r)}, ${f(c.g)}, ${f(c.b)})`;
}

/** Mistura duas cores. */
export const mistura = (a: string, b: string, t: number): string => {
  const c = new THREE.Color(a).convertLinearToSRGB().lerp(new THREE.Color(b).convertLinearToSRGB(), t);
  return `rgb(${Math.round(c.r * 255)}, ${Math.round(c.g * 255)}, ${Math.round(c.b * 255)})`;
};

/** Sorteio que repete sempre igual. */
export function sorte(semente: number): () => number {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function regiao(c: C2, r: keyof typeof REGIAO, f: (w: number, h: number) => void): void {
  const [x, y, w, h] = REGIAO[r];
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.translate(x, y);
  f(w, h);
  c.restore();
}

export function forma(c: C2, cor: string, pts: [number, number][], alfa = 1): void {
  c.globalAlpha = alfa;
  c.fillStyle = cor;
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fill();
  c.globalAlpha = 1;
}

export function bola(c: C2, cor: string, x: number, y: number, rx: number, ry = rx, alfa = 1): void {
  c.globalAlpha = alfa;
  c.fillStyle = cor;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
  c.globalAlpha = 1;
}

/** Mancha macia (sombra ou rubor). */
export function sopro(c: C2, cor: string, x: number, y: number, rx: number, ry: number, alfa: number): void {
  c.save();
  c.translate(x, y);
  c.scale(1, ry / rx);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, cor);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.globalAlpha = alfa;
  c.fillStyle = g;
  c.fillRect(-rx, -rx, rx * 2, rx * 2);
  c.restore();
}

/** Repete o desenho espelhado em volta do meio (frente do corpo). */
export const dosDoisLados = (f: (s: 1 | -1) => void) => {
  f(-1);
  f(1);
};

// ------------------------------------------------------------------ cabeça

/** Cabelo aparado que vai sumindo na costeleta e na nuca, fio por fio. */
function disfarcado(c: C2, p: Pintura, w: number, meia: [number, number][], alt: (y: number) => number): void {
  const M = w / 2;
  const g = c.createLinearGradient(0, alt(1.705), 0, alt(1.6));
  g.addColorStop(0, p.cabelo);
  g.addColorStop(0.45, `${p.cabelo}d8`);
  g.addColorStop(1, `${p.cabelo}30`);
  dosDoisLados((s) => {
    c.save();
    c.beginPath();
    meia.forEach(([x, y], i) => (i ? c.lineTo(M + s * x, y) : c.moveTo(M + s * x, y)));
    c.clip();
    c.fillStyle = g;
    c.fillRect(0, 0, w, alt(1.5));
    c.restore();
  });
  // a beirada não é um corte reto: fios curtos por cima dela
  const r = sorte(31);
  c.lineWidth = 0.22;
  for (let i = 0; i + 3 < meia.length; i++) {
    const [[x0, y0], [x1, y1]] = [meia[i], meia[i + 1]];
    const n = Math.round(Math.hypot(x1 - x0, y1 - y0) * 5);
    for (let q = 0; q < n; q++) {
      const t = r();
      const [x, y] = [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - 0.6 + r() * 1.4];
      const s = r() < 0.5 ? 1 : -1;
      c.strokeStyle = p.cabelo;
      c.globalAlpha = y > alt(1.64) ? 0.28 : 0.6;
      c.beginPath();
      c.moveTo(M + s * x, y - 0.8);
      c.lineTo(M + s * (x + (r() - 0.5) * 0.7), y + 0.5 + r() * 0.5);
      c.stroke();
    }
  }
  c.globalAlpha = 1;
}

/** Pele, olhos, nariz e boca do corpo simples. */
function feicoes(c: C2, p: Pintura, w: number, h: number, alt: (y: number) => number, fio: string): void {
  const M = w / 2;
  c.fillStyle = p.pele;
  c.fillRect(0, 0, w, h);
  const escura = tom(p.pele, 0.5);
  // volume: laterais, têmporas, debaixo do queixo
  dosDoisLados((s) => {
    sopro(c, escura, M + s * 46, alt(1.6), 26, 34, 0.3);
    sopro(c, '#c0402a', M + s * 21, alt(1.606), 13, 9, p.mulher ? 0.2 : 0.12);
    sopro(c, escura, M + s * 13, alt(1.654), 10, 6, 0.38);
    sopro(c, tom(p.pele, 1.3), M + s * 19, alt(1.625), 9, 5, 0.3);
  });
  sopro(c, escura, M, alt(1.556), 14, 4, 0.3);
  const g = c.createLinearGradient(0, alt(1.53), 0, h);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.35, escura);
  g.addColorStop(1, escura);
  c.globalAlpha = 0.22;
  c.fillStyle = g;
  c.fillRect(0, alt(1.53), w, h);
  c.globalAlpha = 1;
  // olhos
  dosDoisLados((s) => {
    const x = M + s * 13.5;
    const y = alt(1.653);
    bola(c, '#e9e2d6', x, y, 5.4, 2.9);
    bola(c, '#2b1a10', x - s * 0.3, y, 2.6, 2.8);
    bola(c, '#050303', x - s * 0.3, y, 1.3);
    bola(c, '#ffffff', x - 1.1, y - 1.1, 0.7);
    c.strokeStyle = tom(p.pele, 0.32);
    c.lineWidth = p.mulher ? 1.7 : 1.2;
    c.beginPath();
    c.moveTo(x - s * 5.6, y + 0.8);
    c.quadraticCurveTo(x, y - 4.6, x + s * 6.2, y - 0.4);
    c.stroke();
    c.strokeStyle = tom(p.pele, 0.7);
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(x - s * 5, y + 1.6);
    c.quadraticCurveTo(x, y + 4.4, x + s * 5.4, y + 1);
    c.stroke();
    // sobrancelha
    c.strokeStyle = mistura(fio, '#241810', fio > '#a' ? 0.15 : 0.4);
    c.lineWidth = p.mulher ? 1.4 : 2.4;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x - s * 6.4, y - 6.4);
    c.quadraticCurveTo(x + s * 1, y - (p.mulher ? 10.2 : 8.8), x + s * 7.4, y - 5.6);
    c.stroke();
    // sombra do lado do nariz e narina
    sopro(c, escura, M + s * 5.4, alt(1.62), 3.4, 11, 0.4);
    bola(c, tom(p.pele, 0.4), M + s * 2.8, alt(1.604), 1.4, 0.8, 0.5);
    // sulco da boca (mais forte em quem é mais velho)
    c.strokeStyle = tom(p.pele, 0.62);
    c.globalAlpha = p.idosa ? 0.75 : 0.35;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(M + s * 7, alt(1.605));
    c.quadraticCurveTo(M + s * 12, alt(1.59), M + s * 12.5, alt(1.572));
    c.stroke();
    if (p.idosa) {
      for (const k of [0, 1, 2]) {
        c.beginPath();
        c.moveTo(x + s * 6.6, y + 0.5 + k);
        c.lineTo(x + s * 10, y - 2 + k * 2.4);
        c.stroke();
      }
    }
    c.globalAlpha = 1;
  });
  if (p.idosa) {
    c.strokeStyle = tom(p.pele, 0.66);
    c.globalAlpha = 0.5;
    for (const y of [1.692, 1.701]) {
      c.beginPath();
      c.moveTo(M - 13, alt(y));
      c.quadraticCurveTo(M, alt(y) - 1.6, M + 13, alt(y));
      c.stroke();
    }
    c.globalAlpha = 1;
  }
  // boca
  const yb = alt(1.577);
  const labio = mistura(tom(p.pele, 0.72), '#a03a34', p.mulher ? 0.5 : 0.22);
  forma(c, labio, [[M - 9.5, yb], [M - 3, yb - 2.6], [M, yb - 1.9], [M + 3, yb - 2.6], [M + 9.5, yb], [M + 4, yb + 3.4], [M - 4, yb + 3.4]]);
  c.strokeStyle = tom(p.pele, 0.33);
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(M - 9.5, yb);
  c.quadraticCurveTo(M, yb + 1.1, M + 9.5, yb - 0.3);
  c.stroke();
  // barba por fazer
  if (!p.mulher) {
    sopro(c, p.cabelo, M, alt(1.555), 34, 16, 0.2);
    sopro(c, p.cabelo, M, alt(1.592), 12, 5, 0.16);
  }
}

function rosto(c: C2, p: Pintura): void {
  const fio = p.fio ?? p.cabelo;
  if (p.fino) rostoFino(c, p);
  regiao(c, 'cabeca', (w, h) => {
    // (o corpo esculpido tem outras medidas de rosto)
    const alt = (y: number) => ((FAIXA.cabeca[1] - (p.fino ? remapa(y) : y)) / (FAIXA.cabeca[1] - FAIXA.cabeca[0])) * h;
    const M = w / 2;
    if (!p.fino) feicoes(c, p, w, h, alt, fio);
    // (a boca do corpo esculpido é um pouco mais larga)
    const largo = p.fino ? 1.16 : 1;
    if (p.bigode && p.fino) {
      forma(c, fio, ([[0, 1.5985], [6, 1.5975], [12, 1.5885], [18, 1.572], [12.5, 1.5815], [6, 1.5875], [0, 1.588], [-6, 1.5875], [-12.5, 1.5815], [-18, 1.572], [-12, 1.5885], [-6, 1.5975]] as [number, number][]).map(([x, y]) => [M + x, alt(y)]), 0.94);
    } else if (p.bigode) {
      forma(c, fio, [[M, alt(1.6)], [M + 7, alt(1.597)], [M + 13, alt(1.581)], [M + 8, alt(1.584)], [M, alt(1.587)], [M - 8, alt(1.584)], [M - 13, alt(1.581)], [M - 7, alt(1.597)]]);
    }
    if (p.barba) {
      // [distância do meio, altura]: metade do rosto, espelhada
      const DESENHO: Record<Barba, [number, number][]> = {
        cheia: [[53, 1.668], [62, 1.64], [62, 1.585], [54, 1.53], [32, 1.49], [0, 1.485], [0, 1.562], [7, 1.562], [12, 1.572], [13.5, 1.598], [19, 1.59], [33, 1.588], [46, 1.615]],
        cavanhaque: [[0, 1.564], [6, 1.563], [11.5, 1.574], [11, 1.597], [15, 1.592], [18, 1.572], [17, 1.535], [11, 1.505], [0, 1.498]],
        desenhada: [[54, 1.665], [61, 1.64], [61, 1.58], [51, 1.532], [30, 1.508], [0, 1.502], [0, 1.519], [28, 1.524], [46, 1.548], [55, 1.59], [55, 1.64]],
        costeleta: [[50, 1.668], [63, 1.65], [62, 1.592], [48, 1.572], [42, 1.578], [47, 1.61]],
      };
      dosDoisLados((s) => {
        const q = DESENHO[p.barba!].map(([x, y]) => [M + s * x * (x < 25 ? largo : 1), alt(y)] as [number, number]);
        c.save();
        c.lineJoin = 'round';
        c.strokeStyle = fio;
        c.globalAlpha = 0.28;
        c.lineWidth = 3;
        c.beginPath();
        q.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
        c.closePath();
        c.stroke();
        c.restore();
        forma(c, fio, q, 0.9);
        // fios
        c.save();
        c.beginPath();
        q.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
        c.clip();
        const r = sorte(19);
        for (let i = 0; i < 90; i++) {
          c.strokeStyle = tom(fio, r() < 0.5 ? 1.25 : 0.6);
          c.globalAlpha = 0.35;
          c.lineWidth = 0.8;
          const [x, y] = [M + s * r() * 64, alt(1.48 + r() * 0.19)];
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x - s * r() * 2, y + 3);
          c.stroke();
        }
        c.restore();
      });
      c.globalAlpha = 1;
    }
    // cabelo
    const k = p.mulher ? 1 : 0;
    const meia: [number, number][] = [
      [0, alt(1.727)],
      [18, alt(1.724)],
      [36, alt(1.706)],
      [48, alt(1.678)],
      [55, alt(1.634 - 0.02 * k)],
      [60, alt(1.63 - 0.02 * k)],
      [63, alt(1.662)],
      [76, alt(1.662)],
      [82, alt(1.62)],
      [90, alt(1.574 - 0.03 * k)],
      [M, alt(1.566 - 0.034 * k)],
      [M, -2],
      [0, -2],
    ];
    if (p.fino && !p.mulher && (!p.corte || p.corte === 'social')) disfarcado(c, p, w, meia, alt);
    else dosDoisLados((s) => {
      // beirada rala antes do cabelo cheio
      const ralo = { raspado: 0.42, moicano: 0.34, trancas: 0.5, degrade: 0.3, espetado: 0.62 }[p.corte as string] ?? 1;
      forma(c, p.cabelo, meia.map(([x, y]) => [M + s * x * 0.985, y > 0 ? y + 2.6 : y]), 0.35 * Math.min(1, ralo * 1.5));
      forma(c, p.cabelo, meia.map(([x, y]) => [M + s * x, y]), ralo);
      if (p.corte !== 'degrade' && p.corte !== 'espetado') return;
      // a máquina vai baixando do alto para a nuca
      const g = c.createLinearGradient(0, alt(1.72), 0, alt(1.61));
      g.addColorStop(0, p.cabelo);
      g.addColorStop(1, `${p.cabelo}00`);
      c.save();
      c.beginPath();
      meia.forEach(([x, y], i) => (i ? c.lineTo(M + s * x, y) : c.moveTo(M + s * x, y)));
      c.clip();
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      c.restore();
    });
    if (p.corte === 'trancas') {
      // tranças coladas, da testa até a nuca
      for (let q = -4; q <= 4; q++) {
        const x = q * 0.0165;
        for (const frente of [1, -1]) {
          const pts: [number, number][] = [];
          for (let y = 1.774; y > (frente > 0 ? 1.7 : 1.575); y -= 0.006) {
            const k = Math.sqrt(Math.max(0.02, 1 - Math.max(0, (y - 1.68) / 0.1) ** 2));
            const lado = x / (0.081 * k);
            if (Math.abs(lado) > 0.97) continue;
            const a = Math.atan2(lado, frente * Math.sqrt(1 - lado * lado));
            pts.push([M + (a / Math.PI) * M, alt(y)]);
          }
          for (const [cor, larg, traco] of [[tom(p.pele, 0.55), 5.4, []], [p.cabelo, 4, []], [tom(p.cabelo, p.fino ? 1.16 : 1.5), 1.6, [1.6, 1.8]]] as [string, number, number[]][]) {
            c.strokeStyle = cor;
            c.lineWidth = larg;
            c.setLineDash(traco);
            c.beginPath();
            pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
            c.stroke();
          }
          c.setLineDash([]);
        }
      }
    }
    const r = sorte(7);
    for (let i = 0; i < (p.corte === 'trancas' || p.fino ? 0 : 170); i++) {
      const x = r() * w;
      const y = r() * alt(1.6);
      c.strokeStyle = r() < 0.5 ? tom(p.cabelo, 1.22) : tom(p.cabelo, 0.6);
      c.globalAlpha = 0.28;
      c.lineWidth = 1;
      if (p.mechas && i % 2) {
        c.strokeStyle = '#e2bd72';
        c.globalAlpha = 0.75;
        c.lineWidth = 1.7;
      }
      const d = Math.abs(x - M);
      if (d < 56 && y > alt(1.752)) continue;
      if (d > 62 && d < 80 && y > alt(1.668)) continue;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + (r() - 0.5) * 3, y + 3 + r() * 5);
      c.stroke();
    }
    c.globalAlpha = 1;
  });
  regiao(c, 'cabelo', (w, h) => {
    c.fillStyle = p.cabelo;
    c.fillRect(0, 0, w, h);
    const r = sorte(3);
    for (let i = 0; i < 40; i++) {
      c.strokeStyle = r() < 0.5 ? tom(p.cabelo, p.fino ? 1.13 : 1.25) : tom(p.cabelo, 0.6);
      c.globalAlpha = 0.4;
      const x = r() * w;
      c.beginPath();
      c.moveTo(x, 0);
      c.quadraticCurveTo(x + 5, h / 2, x + (r() - 0.5) * 8, h);
      c.stroke();
    }
    if (p.mechas) {
      c.strokeStyle = '#e2bd72';
      c.globalAlpha = 0.85;
      c.lineWidth = 2;
      for (let x = 2; x < w; x += 5) {
        c.beginPath();
        c.moveTo(x, 0);
        c.lineTo(x + 2, h);
        c.stroke();
      }
    }
    if (p.barba) {
      // (a metade direita é da barba)
      c.globalAlpha = 1;
      c.fillStyle = fio;
      c.fillRect(w * 0.52, 0, w, h);
      for (let i = 0; i < 24; i++) {
        c.strokeStyle = tom(fio, i % 2 ? (p.fino ? 1.13 : 1.3) : 0.6);
        c.globalAlpha = 0.45;
        c.lineWidth = 0.8;
        c.beginPath();
        c.moveTo(w * (0.55 + r() * 0.43), 0);
        c.lineTo(w * (0.55 + r() * 0.43), h);
        c.stroke();
      }
    }
    c.globalAlpha = 1;
  });
}

// ------------------------------------------------------------------ roupa

/** Uma flor de cinco pétalas. */
function flor(c: C2, x: number, y: number, r: number, cor: string, miolo: string, giro: number): void {
  for (let i = 0; i < 5; i++) {
    const a = giro + (i / 5) * Math.PI * 2;
    bola(c, cor, x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.5);
  }
  bola(c, miolo, x, y, r * 0.3);
}

function florido(c: C2, w: number, h: number, p: Pintura, semente: number): void {
  const r = sorte(semente);
  const n = Math.round((w * h) / 190);
  for (let i = 0; i < n; i++) {
    const x = ((i * 0.618034) % 1) * w;
    const y = ((i + 0.5) / n) * h;
    const cor = r() < 0.6 ? p.detalhe : tom(p.detalhe, 1.45);
    for (const dx of [-w, 0, w]) flor(c, x + dx, y, 3.4 + r() * 1.8, cor, '#f4d35e', r() * 6);
    if (r() < 0.5) bola(c, '#3f7a3c', x + 5, y + 4, 2, 1, 0.8);
  }
}

/** Dobras macias do pano. */
function dobras(c: C2, w: number, h: number, semente: number, forca: number): void {
  const r = sorte(semente);
  for (let i = 0; i < 9; i++) {
    const x = r() * w;
    const y = h * (0.35 + r() * 0.6);
    c.save();
    c.translate(x, y);
    c.rotate((r() - 0.5) * 0.9);
    sopro(c, r() < 0.65 ? '#000000' : '#ffffff', 0, 0, 2.4 + r() * 2, 12 + r() * 14, forca * (0.6 + r() * 0.6));
    c.restore();
  }
}

/** O escudo do time: branco e da cor da camisa, com a coroa dourada. */
function escudo(c: C2, x: number, y: number, cor: string): void {
  const f = (k: number): [number, number][] => [[-4.4, -5], [0, -5.8], [4.4, -5], [4.4, 0.6], [3.2, 3.4], [0, 5.8], [-3.2, 3.4], [-4.4, 0.6]].map(([a, b]) => [x + a * k, y + b * k]);
  forma(c, '#f4f4f0', f(1));
  forma(c, tom(cor, 0.75), f(0.84));
  forma(c, '#f4f4f0', [[x - 3.7, y + 0.9], [x + 3.7, y + 0.9], [x + 3.4, y + 2.2], [x - 3.4, y + 2.2]]);
  forma(c, '#f4c93a', [[x - 2.6, y - 3.2], [x - 1.2, y - 1.9], [x, y - 3.9], [x + 1.2, y - 1.9], [x + 2.6, y - 3.2], [x + 2.1, y], [x - 2.1, y]]);
}

function camisa(c: C2, p: Pintura): void {
  const M = REGIAO.tronco[2] / 2;
  const altT = (y: number) => ((FAIXA.tronco[1] - y) / (FAIXA.tronco[1] - FAIXA.tronco[0])) * REGIAO.tronco[3];
  const nua = p.estampa === 'pele';
  regiao(c, 'tronco', (w, h) => {
    c.fillStyle = nua || p.estampa === 'regata' ? p.pele : p.camisa;
    c.fillRect(0, 0, w, h);
    const sombra = tom(p.pele, 0.5);
    if (nua || p.estampa === 'regata') {
      // peito, umbigo, coluna
      dosDoisLados((s) => {
        sopro(c, sombra, M + s * 14, altT(1.215), 15, 4, 0.4);
        bola(c, tom(p.pele, 0.6), M + s * 17, altT(1.255), 1.6, 1.3, 0.9);
        sopro(c, sombra, M + s * 40, altT(1.2), 7, 26, 0.35);
      });
      sopro(c, sombra, M, altT(1.12), 3, 22, 0.32);
      bola(c, tom(p.pele, 0.42), M, altT(1.02), 1.3, 1.7);
      for (const x of [0, w]) sopro(c, sombra, x, altT(1.15), 3.5, 40, 0.4);
    }
    if (p.estampa === 'regata') {
      const alca = (m: number) => {
        const lado = (s: number): [number, number][] => p.fino
          ? ([[0, 1.335], [9, 1.342], [17, 1.375], [24, 1.422], [40.5, 1.46], [40.5, 1.418], [34, 1.402], [30, 1.37], [31, 1.315], [41, 1.24], [41, 0.8], [0, 0.8]] as [number, number][]).map(([x, y]) => [m + s * x, y < 0.85 ? h : altT(y)])
          : [
          [m + s * 0, altT(1.33)],
          [m + s * 9, altT(1.355)],
          [m + s * 13, altT(1.46)],
          [m + s * 21, altT(1.46)],
          [m + s * 24, altT(1.36)],
          [m + s * 41, altT(1.25)],
          [m + s * 41, h],
          [m, h],
        ];
        dosDoisLados((s) => {
          forma(c, sombra, lado(s).map(([x, y]) => [x, y + (y < h ? 1.6 : 0)]), 0.25);
          forma(c, p.camisa, lado(s));
        });
      };
      alca(M);
      alca(0);
      alca(w);
    }
    if (p.estampa === 'regata' && p.numero) {
      // basquete: beirada e número
      dosDoisLados((s) => forma(c, p.detalhe, [[M + s * 36, h], [M + s * 34, altT(1.18)], [M + s * 41, altT(1.24)], [M + s * 41, h]]));
      c.fillStyle = p.detalhe;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = 'bold 9px Arial, sans-serif';
      c.fillText('BAIRRO', M, altT(1.27));
      for (const [x, t] of [[M, 24], [0, 32], [w, 32]]) {
        c.font = `bold ${t}px Arial, sans-serif`;
        c.fillText(p.numero, x, altT(1.15));
      }
    }
    if (p.estampa === 'xadrez') {
      for (let x = 2; x < w; x += 16) {
        c.fillStyle = p.detalhe;
        c.globalAlpha = 0.5;
        c.fillRect(x, 0, 7, h);
        c.globalAlpha = 0.8;
        c.fillStyle = '#f4efe2';
        c.fillRect(x + 11, 0, 1, h);
      }
      for (let y = 2; y < h; y += 16) {
        c.fillStyle = p.detalhe;
        c.globalAlpha = 0.5;
        c.fillRect(0, y, w, 7);
        c.globalAlpha = 0.8;
        c.fillStyle = '#f4efe2';
        c.fillRect(0, y + 11, w, 1);
      }
      c.globalAlpha = 1;
    }
    if (p.estampa === 'polo' || p.estampa === 'xadrez') {
      // carcela com os botões
      c.fillStyle = tom(p.camisa, 0.86);
      c.fillRect(M - 3, 0, 6, p.estampa === 'polo' ? altT(1.29) : h);
      for (let y = 1.385; y > (p.estampa === 'polo' ? 1.3 : 0.9); y -= p.estampa === 'polo' ? 0.034 : 0.075) bola(c, '#f4efe2', M, altT(y), 1.1);
      if (p.estampa === 'polo') {
        c.fillStyle = p.detalhe;
        c.fillRect(M + 15, altT(1.3), 5, 4);
        c.fillRect(0, altT(1.215), w, 8);
        c.fillStyle = '#f4efe2';
        c.fillRect(0, altT(1.215) - 2, w, 1.6);
        c.fillRect(0, altT(1.215) + 8.4, w, 1.6);
      }
    }
    if (p.estampa === 'lisa') {
      c.fillStyle = p.detalhe;
      c.font = 'bold 8px Arial, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('praia', M, altT(1.25));
      c.fillRect(M - 11, altT(1.225), 22, 1.4);
    }
    if (p.estampa === 'banda') {
      // banda de garagem do bairro
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      for (const x of [M, 0, w]) {
        forma(c, p.detalhe, [[x + 4, altT(1.3)], [x - 12, altT(1.18)], [x - 2, altT(1.18)], [x - 7, altT(1.07)], [x + 12, altT(1.21)], [x + 2, altT(1.21)], [x + 9, altT(1.3)]]);
        c.font = 'bold 10px Arial Black, Arial, sans-serif';
        c.lineWidth = 3;
        c.lineJoin = 'round';
        c.strokeStyle = p.camisa;
        c.strokeText('TROVÃO', x, altT(1.185));
        c.fillStyle = '#f4f1ea';
        c.fillText('TROVÃO', x, altT(1.185));
      }
    }
    if (p.estampa === 'faixa') {
      c.fillStyle = p.detalhe;
      c.fillRect(0, altT(1.27), w, 11);
      c.fillRect(0, altT(1.185), w, 2.5);
    }
    if (p.estampa === 'time' || p.estampa === 'listras') {
      if (p.estampa === 'listras') {
        c.fillStyle = p.detalhe;
        for (let x = 0; x < w; x += 20) c.fillRect(x + 5, 0, 10, h);
      } else {
        // recortes dos lados e golas da época
        dosDoisLados((s) => forma(c, p.detalhe, [[M + s * 37, h], [M + s * 34, altT(1.12)], [M + s * 40, altT(1.27)], [M + s * 46, altT(1.12)], [M + s * 43, h]]));
      }
      // escudo no peito
      if (p.fino) escudo(c, M + 17, altT(1.29), p.camisa);
      else bola(c, '#f4f4f0', M + 16, altT(1.29), 4.6, 5.2);
      if (!p.fino) {
        bola(c, p.camisa, M + 16, altT(1.29), 3.4, 4);
        bola(c, '#f4d35e', M + 16, altT(1.29), 1.5);
      }
      // patrocínio de mentira na frente e número atrás
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineJoin = 'round';
      const escreve = (t: string, x: number, y: number, fonte: string) => {
        c.font = fonte;
        c.lineWidth = 3;
        c.strokeStyle = p.camisa;
        c.fillStyle = '#ffffff';
        if (p.estampa === 'listras') c.strokeText(t, x, y);
        c.fillText(t, x, y);
      };
      escreve('REAL', M, altT(1.18), 'bold 11px Arial, sans-serif');
      for (const x of [0, w]) escreve(p.numero, x, altT(1.2), 'bold 34px Arial, sans-serif');
    }
    if (p.estampa === 'surfe') {
      // ondas na barra e hibiscos
      const onda = (y: number, cor: string, a: number) => {
        c.fillStyle = cor;
        c.beginPath();
        c.moveTo(0, h);
        for (let x = 0; x <= w; x += 2) c.lineTo(x, y + Math.sin((x / w) * Math.PI * 8) * a - Math.abs(Math.sin((x / w) * Math.PI * 4)) * a);
        c.lineTo(w, h);
        c.fill();
      };
      onda(altT(1.1), '#ffffff', 3.4);
      onda(altT(1.085), p.detalhe, 3.4);
      onda(altT(0.99), tom(p.camisa, 0.55), 2.6);
      for (const [x, y] of [[M - 20, 1.27], [M + 24, 1.2], [6, 1.29], [w - 24, 1.2], [w + 6, 1.29]]) flor(c, x, altT(y), 9, '#ffffff', p.detalhe, 0.3);
    }
    if (p.estampa === 'flores') florido(c, w, h, p, 11);
    if (p.estampa === 'botoes') {
      c.fillStyle = 'rgba(0,0,0,0.05)';
      for (let x = 0; x < w; x += 5) c.fillRect(x, 0, 1, h);
      c.strokeStyle = 'rgba(0,0,0,0.3)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(M - 4, altT(1.36));
      c.lineTo(M - 4, h);
      c.stroke();
      for (let y = 1.32; y > 0.9; y -= 0.085) bola(c, '#8a8478', M, altT(y), 1.2);
      // bolso com caneta
      c.strokeRect(M + 11, altT(1.28), 16, 17);
      c.fillStyle = '#1f3f9a';
      c.fillRect(M + 22, altT(1.28) - 4, 2, 9);
    }
    if (p.estampa === 'avental') {
      c.fillStyle = 'rgba(0,0,0,0.05)';
      for (let x = 0; x < w; x += 6) c.fillRect(x, 0, 1, h);
      const peito: [number, number][] = [[M - 19, altT(1.31)], [M + 19, altT(1.31)], [M + 31, altT(1.12)], [M + 34, h], [M - 34, h], [M - 31, altT(1.12)]];
      c.strokeStyle = p.detalhe;
      c.lineWidth = 3;
      forma(c, '#fdfdf8', peito);
      c.beginPath();
      peito.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
      c.stroke();
      // alças, laço da cintura e um pãozinho bordado
      dosDoisLados((s) => {
        c.beginPath();
        c.moveTo(M + s * 18, altT(1.31));
        c.lineTo(M + s * 13, 0);
        c.stroke();
      });
      c.fillStyle = p.detalhe;
      c.fillRect(0, altT(1.02), M - 33, 3);
      c.fillRect(M + 33, altT(1.02), M - 33, 3);
      bola(c, '#c98a3c', M, altT(1.22), 8, 4.4);
      c.strokeStyle = '#f0c987';
      c.lineWidth = 1.2;
      for (const d of [-4, 0, 4]) {
        c.beginPath();
        c.moveTo(M + d - 1.5, altT(1.22) - 2.4);
        c.lineTo(M + d + 1.5, altT(1.22) + 2);
        c.stroke();
      }
    }
    // gola: pele no decote e a beirada
    if (!nua && p.estampa !== 'regata') {
      const fundo = p.estampa === 'botoes' ? 1.345 : p.mulher ? 1.385 : 1.405;
      const largo = p.mulher ? 17 : 13;
      forma(c, p.pele, [[M - largo, 0], [M, altT(fundo)], [M + largo, 0]]);
      sopro(c, sombra, M, altT(1.44), 12, 6, 0.35);
      c.strokeStyle = p.estampa === 'botoes' ? tom(p.camisa, 0.8) : p.estampa === 'avental' ? tom(p.camisa, 0.85) : p.estampa === 'flores' ? tom(p.detalhe, 1.4) : p.estampa === 'xadrez' || p.estampa === 'lisa' || p.estampa === 'banda' ? tom(p.camisa, 0.8) : p.detalhe;
      c.lineWidth = p.estampa === 'botoes' ? 4.5 : 3;
      c.beginPath();
      c.moveTo(M - largo - 1, -1);
      c.lineTo(M, altT(fundo) + 0.5);
      c.lineTo(M + largo + 1, -1);
      c.stroke();
      c.fillStyle = c.strokeStyle;
      c.fillRect(0, 0, M - largo, altT(1.44));
      c.fillRect(M + largo, 0, M - largo, altT(1.44));
      // barra
      c.fillStyle = 'rgba(0,0,0,0.16)';
      c.fillRect(0, altT(0.897), w, 1);
    }
    if (!p.fino) dobras(c, w, h, 5, nua ? 0.05 : 0.13);
    else granula(c, nua ? 'pele' : 'malha', w, h, nua ? 0.07 : 0.1);
    // sombra do braço
    dosDoisLados((s) => sopro(c, '#000000', M + s * 40, altT(1.27), 9, 26, 0.2));
  });
  regiao(c, 'manga', (w, h) => {
    c.fillStyle = p.manga ? p.camisa : p.pele;
    c.fillRect(0, 0, w, h);
    if (!p.manga) return;
    if (p.estampa === 'listras') {
      c.fillStyle = p.detalhe;
      for (let x = 0; x < w; x += 12) c.fillRect(x + 3, 0, 6, h);
    }
    if (p.estampa === 'xadrez') {
      c.fillStyle = p.detalhe;
      c.globalAlpha = 0.5;
      for (let x = 1; x < w; x += 12) c.fillRect(x, 0, 5, h);
      for (let y = 1; y < h; y += 12) c.fillRect(0, y, w, 5);
      c.globalAlpha = 1;
    }
    if (p.estampa === 'flores') florido(c, w, h, p, 17);
    if (p.estampa === 'surfe') flor(c, w * 0.25, h * 0.45, 7, '#ffffff', p.detalhe, 1);
    if (p.fino) granula(c, p.estampa === 'pele' ? 'pele' : 'malha', w, h, p.estampa === 'pele' ? 0.03 : 0.1);
    else dobras(c, w, h, 9, 0.12);
    // (a ponta da manga fica no alto da imagem)
    if (p.estampa !== 'surfe') {
      c.fillStyle = p.estampa === 'botoes' || p.estampa === 'avental' || p.estampa === 'xadrez' || p.estampa === 'lisa' || p.estampa === 'banda' ? tom(p.camisa, 0.82) : p.detalhe;
      c.fillRect(0, 0, w, p.estampa === 'botoes' ? 1.5 : 4);
    }
  });
}

function bermuda(c: C2, p: Pintura): void {
  const alt = (y: number) => ((FAIXA.baixo[1] - y) / (FAIXA.baixo[1] - FAIXA.baixo[0])) * REGIAO.baixo[3];
  regiao(c, 'baixo', (w, h) => {
    c.fillStyle = p.baixo;
    c.fillRect(0, 0, w, h);
    const M = w / 2;
    if (p.saia) {
      if (p.estampa === 'flores') florido(c, w, h, p, 23);
      // pregas
      for (let x = 0; x < w; x += 8) {
        const g = c.createLinearGradient(x, 0, x + 8, 0);
        g.addColorStop(0, 'rgba(0,0,0,0.2)');
        g.addColorStop(0.5, 'rgba(255,255,255,0.06)');
        g.addColorStop(1, 'rgba(0,0,0,0.02)');
        c.fillStyle = g;
        c.fillRect(x, alt(0.85), 8, h);
      }
      c.fillStyle = p.estampa === 'flores' ? tom(p.detalhe, 1.2) : 'rgba(0,0,0,0.25)';
      c.fillRect(0, alt(0.432), w, 2);
    } else {
      const esporte = p.pano ? p.pano === 'tactel' : p.estampa === 'time' || p.estampa === 'listras' || p.estampa === 'surfe';
      if (esporte) {
        c.fillStyle = p.baixo.toLowerCase() === '#f2f2ee' ? p.camisa : '#f2f2ee';
        for (const x of [w * 0.25, w * 0.75]) c.fillRect(x - 2.5, 0, 2, h);
        for (const x of [w * 0.25, w * 0.75]) c.fillRect(x + 0.8, 0, 2, h);
      } else {
        // costura, bolso e braguilha
        c.strokeStyle = 'rgba(0,0,0,0.32)';
        c.lineWidth = 1;
        for (const x of [w * 0.25, w * 0.75]) {
          c.beginPath();
          c.moveTo(x, 0);
          c.lineTo(x, h);
          c.stroke();
        }
        if (p.pano === 'jeans') {
          for (const [x, a] of [[w * 0.38, 0.22], [w * 0.62, 0.22], [w * 0.1, 0.14], [w * 0.9, 0.14]]) sopro(c, '#ffffff', x, alt(0.7), 8, 24, a);
          c.fillStyle = '#d9a55a';
          for (let y = 0; y < alt(0.88); y += 3) c.fillRect(M, y, 1, 1.6);
        }
        if (p.pano === 'florido') florido(c, w, h, { ...p, detalhe: '#ffd21f' }, 23);
        if (p.pano === 'cargo') {
          for (const x of [w * 0.25, w * 0.75]) {
            c.strokeRect(x - 7, alt(0.72), 14, 13);
            c.fillStyle = 'rgba(0,0,0,0.18)';
            c.fillRect(x - 7, alt(0.72), 14, 4);
          }
        }
        dosDoisLados((s) => {
          c.beginPath();
          c.moveTo(M + s * 10, alt(0.95));
          c.lineTo(M + s * 20, alt(0.86));
          c.stroke();
        });
      }
      c.fillStyle = 'rgba(0,0,0,0.22)';
      if (!p.calca) {
        c.fillRect(0, alt(0.552), w, 1);
        c.fillRect(0, alt(0.532), w, 2);
      }
      if (p.fino) granula(c, 'sarja', w, h, p.pano === 'jeans' ? 0.2 : 0.1);
      else dobras(c, w, h, 31, 0.16);
    }
    if (p.estampa === 'avental') {
      // o avental continua por cima
      c.fillStyle = '#fdfdf8';
      c.fillRect(M - 19, 0, 38, alt(p.saia ? 0.5 : 0.6));
      c.strokeStyle = p.detalhe;
      c.lineWidth = 2;
      c.strokeRect(M - 19, -3, 38, alt(p.saia ? 0.5 : 0.6) + 3);
      c.strokeStyle = 'rgba(0,0,0,0.25)';
      c.lineWidth = 1;
      c.strokeRect(M - 11, alt(0.84), 22, 14);
    }
  });
}

/** Pinta tudo numa imagem de 256 x 256. */
export function pinta(c: C2, p: Pintura): void {
  c.clearRect(0, 0, IMAGEM, IMAGEM);
  rosto(c, p);
  camisa(c, p);
  bermuda(c, p);
  regiao(c, 'pele', (w, h) => {
    c.fillStyle = p.pele;
    c.fillRect(0, 0, w, h);
    const r = sorte(41);
    for (let i = 0; i < 26; i++) sopro(c, r() < 0.5 ? tom(p.pele, 0.6) : tom(p.pele, 1.25), r() * w, r() * h, 5 + r() * 6, 3 + r() * 5, 0.12);
    if (p.fino) granula(c, 'pele', w, h, 0.025, 1.6);
  });
  regiao(c, 'bone', (w, h) => {
    c.fillStyle = p.bone ?? p.cabelo;
    c.fillRect(0, 0, w, h);
    if (p.estampa === 'avental') {
      // touca de pano
      c.fillStyle = 'rgba(0,0,0,0.1)';
      for (let x = 0; x < w; x += 6) c.fillRect(x, 0, 1.5, h);
      c.fillStyle = p.detalhe;
      c.fillRect(0, h - 9, w, 3);
    } else if (p.fino && p.bone) {
      // costuras finas com pesponto e o ilhó de cada gomo
      granula(c, 'sarja', w, h, 0.14);
      for (let i = 0; i <= 6; i++) {
        const x = (i / 6) * w + w / 12;
        c.strokeStyle = 'rgba(0,0,0,0.34)';
        c.lineWidth = 0.3;
        c.setLineDash([]);
        c.beginPath();
        c.moveTo(x, 0);
        c.lineTo(x, h);
        c.stroke();
        bola(c, tom(p.bone, 0.45), x - w / 12, h * 0.36, 0.45, 0.6);
      }
      c.fillStyle = 'rgba(0,0,0,0.2)';
      c.fillRect(0, h - 2.2, w, 0.3);
    } else if (p.bone) {
      c.strokeStyle = 'rgba(0,0,0,0.25)';
      c.lineWidth = 1;
      for (let x = 0; x <= w; x += w / 6) {
        c.beginPath();
        c.moveTo(x, 0);
        c.lineTo(x, h);
        c.stroke();
      }
      bola(c, '#f4f4f0', w / 2, h * 0.5, 2.3, 3.6);
      bola(c, tom(p.bone, 0.7), w / 2, h * 0.5, 1.3, 2.2);
    }
  });
  if (p.fino) {
    olhoFino(c);
    metalFino(c);
  }
  regiao(c, 'sola', (w, h) => {
    c.fillStyle = p.sola ?? tom(p.chinelo, 0.8);
    c.fillRect(0, 0, w, h);
  });
  regiao(c, 'tira', (w, h) => {
    c.fillStyle = p.chinelo;
    c.fillRect(0, 0, w, h);
  });
}
