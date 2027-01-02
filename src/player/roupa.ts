import * as THREE from 'three';
import { FAIXA, IMAGEM, REGIAO, type Barba, type Corte } from './corpo';
import { bonePintado, dobrasDaCalca, dobrasDaCamisa, dobrasDaManga, membros, orelhaPintada, rostoPintado, sapatoPintado, tenisPintado, torsoPintado } from './pintaRosto';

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
  peito: string;
  manga: boolean;
  saia: boolean;
  calca?: boolean;
  bone: string | null;
  chinelo: string;
  /** Quem joga (o jeito dele: ouro, coroa no boné). */
  eu?: boolean;
  /** Número da pessoa: grossura da sobrancelha, cor do olho, pintas. */
  jeito?: number;
  /** Saia comprida; bermuda curta; pé fechado. */
  comprida?: boolean;
  curta?: boolean;
  fechado?: boolean;
  /** Risquinho na sobrancelha. */
  risco?: boolean;
}

export type C2 = CanvasRenderingContext2D;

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

type Pt = [number, number];
/** Traço ou forma de beirada macia: é a sombra do desenho que aparece, e ele mesmo fica fora da imagem. */
function borrado(c: C2, cor: string, pts: Pt[], alfa: number, borra: number, faz: () => void): void {
  const k = c.getTransform().a;
  const longe = 4096;
  c.save();
  c.globalAlpha = Math.min(1, alfa);
  c.shadowColor = cor;
  c.shadowBlur = borra * k;
  c.shadowOffsetX = longe;
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x - longe / k, y) : c.moveTo(x - longe / k, y)));
  faz();
  c.restore();
}
export const macio = (c: C2, cor: string, pts: Pt[], alfa: number, borra: number): void =>
  borrado(c, cor, pts, alfa, borra, () => {
    c.fillStyle = '#000';
    c.closePath();
    c.fill();
  });
export function risco(c: C2, cor: string, pts: Pt[], larg: number, alfa: number, borra: number): void {
  borrado(c, cor, pts, alfa, borra, () => {
    c.strokeStyle = '#000';
    c.lineWidth = larg;
    c.lineCap = c.lineJoin = 'round';
    c.stroke();
  });
}

/** Repete o desenho espelhado em volta do meio (frente do corpo). */
export const dosDoisLados = (f: (s: 1 | -1) => void) => {
  f(-1);
  f(1);
};

// ------------------------------------------------------------------ cabeça

function rosto(c: C2, p: Pintura): void {
  const fio = p.fio ?? p.cabelo;
  rostoPintado(c, p);
  regiao(c, 'cabelo', (w, h) => {
    c.fillStyle = p.cabelo;
    c.fillRect(0, 0, w, h);
    // o brilho em volta do alto da cabeça, e a ponta mais escura
    macio(c, mistura(p.cabelo, '#c9a07a', 0.32), [[-4, h * 0.2], [w + 4, h * 0.2], [w + 4, h * 0.42], [-4, h * 0.42]], p.eu ? 0 : 0.75, 4);
    macio(c, '#000000', [[-4, h * 0.85], [w + 4, h * 0.85], [w + 4, h + 6], [-4, h + 6]], p.eu ? 0 : 0.3, 4);
    const r = sorte(3);
    for (let i = 0; i < 40; i++) {
      c.strokeStyle = r() < 0.5 ? tom(p.cabelo, 1.13) : tom(p.cabelo, 0.6);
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
        c.strokeStyle = tom(fio, i % 2 ? 1.13 : 0.6);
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
    if (nua || p.estampa === 'regata') torsoPintado(c, w, h, p.pele, p.mulher);
    if (p.estampa === 'regata') {
      const alca = (m: number) => {
        const lado = (s: number): [number, number][] => ([[0, 1.335], [9, 1.342], [17, 1.375], [24, 1.422], [40.5, 1.46], [40.5, 1.418], [34, 1.402], [30, 1.37], [31, 1.315], [41, 1.24], [41, 0.8], [0, 0.8]] as [number, number][]).map(([x, y]) => [m + s * x, y < 0.85 ? h : altT(y)]);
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
      if (p.numero) c.font = 'bold 6px Arial, sans-serif';
      c.fillText(p.numero || 'praia', M, altT(1.25));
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
      escudo(c, M + 17, altT(1.29), p.camisa);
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
      escreve(p.peito, M, altT(1.18), 'bold 11px Arial, sans-serif');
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
    if (!nua) dobrasDaCamisa(c, w, h, p.estampa === 'regata');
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
    dobrasDaManga(c, w, h);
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
      c.fillRect(0, alt(p.comprida ? 0.44 : 0.55), w, 1.6);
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
      dobrasDaCalca(c, w, h, p.pano === 'jeans', !!p.calca, p.curta ? 0.655 : 0.42);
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
  for (const f of etapas(c, p)) f();
}
/** O mesmo, em pedaços que podem ser feitos um por quadro. */
export const etapas = (c: C2, p: Pintura): (() => void)[] => [
  () => (c.clearRect(0, 0, IMAGEM, IMAGEM), rosto(c, p)),
  () => camisa(c, p),
  () => bermuda(c, p),
  () => (membros(c, p), resto(c, p)),
];
function resto(c: C2, p: Pintura): void {
  regiao(c, 'bone', (w, h) => {
    c.fillStyle = p.bone ?? p.cabelo;
    c.fillRect(0, 0, w, h);
    if (p.estampa === 'avental') {
      // touca de pano
      c.fillStyle = 'rgba(0,0,0,0.1)';
      for (let x = 0; x < w; x += 6) c.fillRect(x, 0, 1.5, h);
      c.fillStyle = p.detalhe;
      c.fillRect(0, h - 9, w, 3);
    } else if (p.bone) bonePintado(c, w, h, p.bone, !!p.eu);
  });
  regiao(c, 'sola', (w, h) => {
    c.fillStyle = p.sola ?? tom(p.chinelo, 0.8);
    c.fillRect(0, 0, w, h);
    orelhaPintada(c, w, h, p.pele);
  });
  regiao(c, 'tira', (w, h) => {
    c.fillStyle = p.chinelo;
    c.fillRect(0, 0, w, h);
    if (p.sola) tenisPintado(c, w, h, p.chinelo);
    else if (p.fechado) sapatoPintado(c, w, h);
  });
}
