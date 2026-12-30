import { FAIXA } from './corpo';
import { labioBaixo, labioCima, linhaDaBoca, MEIA_BOCA, noRosto, OLHO, remapa } from './cabeca';
import { bola, dosDoisLados, forma, mistura, regiao, sopro, sorte, tom, type Pintura } from './roupa';

/** A pintura de perto do corpo esculpido (fino.ts): pele com poros e tons, olhos, boca, pano e metal. */

type C2 = CanvasRenderingContext2D;

const graos = new Map<string, HTMLCanvasElement>();
/** Um quadradinho de grãos cinza (pele) ou de trama (pano), para repetir por cima da cor. */
function grao(tipo: 'pele' | 'malha' | 'sarja'): HTMLCanvasElement {
  let t = graos.get(tipo);
  if (t) return t;
  t = document.createElement('canvas');
  const n = (t.width = t.height = 128);
  const c = t.getContext('2d')!;
  const d = c.createImageData(n, n);
  const r = sorte(tipo.length * 77);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let v = r() - 0.5;
    if (tipo === 'malha') v = v * 0.5 + (x % 4 < 2 !== y % 4 < 2 ? 0.32 : -0.32);
    if (tipo === 'sarja') v = v * 0.8 + ((x + y) % 4 < 2 ? 0.4 : -0.4);
    const i = (y * n + x) * 4;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v > 0 ? 255 : 0;
    d.data[i + 3] = Math.abs(v) * 255;
  }
  c.putImageData(d, 0, 0);
  graos.set(tipo, t);
  return t;
}
/** Cobre a região com os grãos, um por ponto da imagem. */
export function granula(c: C2, tipo: 'pele' | 'malha' | 'sarja', w: number, h: number, alfa: number, escala = 1): void {
  const k = escala / c.getTransform().a;
  c.save();
  c.globalAlpha = alfa;
  c.fillStyle = c.createPattern(grao(tipo), 'repeat')!;
  c.scale(k, k);
  c.fillRect(0, 0, w / k, h / k);
  c.restore();
}

/** A pele, os olhos, o nariz e a boca. Cabelo e barba vêm depois (roupa.ts). */
export function rostoFino(c: C2, p: Pintura): void {
  const fio = p.fio ?? p.cabelo;
  regiao(c, 'cabeca', (w, h) => {
    const reto = (y: number) => ((FAIXA.cabeca[1] - y) / (FAIXA.cabeca[1] - FAIXA.cabeca[0])) * h;
    const Y = (y: number) => reto(remapa(y));
    // (em metros, no rosto visto de frente)
    const P = (x: number, y: number): [number, number] => [noRosto(x, remapa(y)) * w, Y(y)];
    /** O mesmo, com as medidas da cabeça esculpida. */
    const E = (x: number, y: number): [number, number] => [noRosto(x, y) * w, reto(y)];
    const px = w / 0.5;
    const mancha = (cor: string, x: number, y: number, rx: number, ry: number, a: number) => sopro(c, cor, ...P(x, y), rx * px, (ry / 0.34) * h, a);
    const risca = (pts: [number, number][], cor: string, larg: number, a = 1) => {
      c.strokeStyle = cor;
      c.lineWidth = larg * px;
      c.globalAlpha = a;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.beginPath();
      const q = pts.map(([x, y]) => P(x, y));
      c.moveTo(...q[0]);
      for (let i = 1; i < q.length - 1; i++) c.quadraticCurveTo(...q[i], (q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2);
      c.lineTo(...q[q.length - 1]);
      c.stroke();
      c.globalAlpha = 1;
    };
    c.fillStyle = p.pele;
    c.fillRect(0, 0, w, h);
    const [escura, clara, rubor] = [tom(p.pele, 0.55), tom(p.pele, 1.22), mistura(p.pele, '#b8392a', 0.55)];
    // tons do rosto: testa mais clara, meio avermelhado, volta da boca mais escura
    mancha(clara, 0, 1.702, 0.05, 0.022, 0.3);
    mancha(clara, 0, 1.64, 0.009, 0.03, 0.35);
    mancha(clara, 0, 1.537, 0.013, 0.01, 0.2);
    mancha(rubor, 0, 1.612, 0.02, 0.014, 0.3);
    dosDoisLados((s) => {
      mancha(rubor, s * 0.046, 1.618, 0.03, 0.022, 0.2);
      mancha(clara, s * 0.044, 1.634, 0.018, 0.008, 0.3);
      mancha(escura, s * 0.056, 1.588, 0.022, 0.024, 0.09);
      mancha(escura, s * 0.031, 1.639, 0.017, 0.006, 0.16);
      mancha(escura, s * 0.024, 1.66, 0.014, 0.007, 0.16);
      mancha(escura, s * 0.0135, 1.632, 0.006, 0.018, 0.16);
    });
    const g = c.createLinearGradient(0, Y(1.535), 0, h);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.3, escura);
    c.globalAlpha = 0.16;
    c.fillStyle = g;
    c.fillRect(0, Y(1.535), w, h);
    c.globalAlpha = 1;
    const r = sorte(23);
    for (let i = 0; i < 190; i++) sopro(c, [escura, clara, rubor][i % 3], r() * w, r() * h, 1.5 + r() * 4, 1 + r() * 3, 0.08);
    // pintinhas
    for (const [x, y] of [[0.041, 1.601], [-0.052, 1.628], [-0.03, 1.558]]) bola(c, tom(p.pele, 0.42), ...P(x, y), 0.42, 0.42, 0.75);
    granula(c, 'pele', w, h, 0.07, 1.6);

    // sobrancelha: baixa perto do nariz, sobe reta e só cai no fim
    const arco = (t: number) => 1.6672 + 0.0112 * Math.sin(Math.min(1, t * 1.15) * 1.6) - 0.0062 * Math.max(0, t - 0.68) * 2.2;
    dosDoisLados((s) => {
      // dobra da pálpebra e olheira
      risca([[s * 0.0195, 1.655], [s * 0.029, 1.6628], [s * 0.039, 1.6612], [s * 0.0455, 1.6545]], tom(p.pele, 0.42), 0.0011, 0.6);
      risca([[s * 0.02, 1.6425], [s * 0.03, 1.637], [s * 0.041, 1.64]], tom(p.pele, 0.55), 0.0012, 0.3);
      // sobrancelha, fio por fio: grossa no meio, fina na ponta
      const q = sorte(5 + s);
      const pelo = tom(fio, 0.9);
      for (const [a, b] of p.risco && s > 0 ? [[0.014, 0.0385], [0.0425, 0.049]] : [[0.014, 0.049]]) {
        for (let x = a; x < b; x += 0.0012) {
          const t = (x - 0.0125) / 0.0375;
          mancha(pelo, s * x, arco(t) + 0.0004, 0.0024, 0.0052 * Math.min(1, 0.65 + t * 2) * (1 - 0.7 * t ** 2), 0.17);
        }
      }
      for (let i = 0; i < 330; i++) {
        const t = q();
        const x = 0.0125 + t * 0.0375;
        const meio = arco(t);
        const grossa = 0.0036 * Math.min(1, 0.6 + t * 2) * (1 - 0.78 * t ** 2);
        const y = meio + (q() * 2 - 1) * grossa;
        // o risquinho
        if (p.risco && s > 0 && Math.abs(x - 0.0405 - (y - 1.672) * 0.5) < 0.0014) continue;
        const sobe = 0.0046 * (1 - t) ** 1.2 - (y - meio) * 0.5;
        const larga = 0.0036 + 0.0022 * t;
        const fim = x + larga;
        if (p.risco && s > 0 && x < 0.0405 && fim > 0.0398) continue;
        risca([[s * x, y], [s * (x + larga * 0.5), y + sobe * 0.6], [s * fim, y + sobe]], tom(fio, 0.6 + q() * 0.6), 0.0006, 0.8);
      }
      // narina e a dobra da asa do nariz
      bola(c, tom(p.pele, 0.2), ...P(s * 0.0066, 1.6012), 1.9, 0.8, 0.85);
      risca([[s * 0.0185, 1.616], [s * 0.0208, 1.6085], [s * 0.0175, 1.6015]], tom(p.pele, 0.5), 0.001, 0.4);
      risca([[s * 0.021, 1.604], [s * 0.0275, 1.593], [s * 0.0315, 1.58]], tom(p.pele, 0.55), 0.0016, 0.22);
      if (p.idosa) for (const k of [-1, 0, 1]) risca([[s * 0.049, 1.65 + k * 0.002], [s * 0.057, 1.65 + k * 0.006]], tom(p.pele, 0.5), 0.0009, 0.5);
    });
    if (p.idosa) for (const y of [1.692, 1.702]) risca([[-0.03, y], [0, y + 0.002], [0.03, y]], tom(p.pele, 0.55), 0.001, 0.4);

    // boca
    const labio = mistura(tom(p.pele, 0.8), '#a8443c', p.mulher ? 0.5 : 0.36);
    const L = MEIA_BOCA;
    const lado = (f: (x: number) => number) => Array.from({ length: 13 }, (_, i) => -L + (2 * L * i) / 12).map((x) => E(x, f(x)));
    const linha = linhaDaBoca;
    const cima = (x: number) => linha(x) + labioCima(x);
    const baixo = (x: number) => linha(x) - labioBaixo(x);
    forma(c, tom(labio, 0.86), [...lado(cima), ...lado(linha).reverse()], 0.85);
    forma(c, labio, [...lado(linha), ...lado(baixo).reverse()], 0.85);
    mancha(tom(labio, 1.35), 0, 1.5745, 0.011, 0.0032, 0.45);
    mancha(escura, 0, 1.5615, 0.015, 0.004, 0.35);

    // barba por fazer: sombra e pontinhos
    if (!p.mulher) {
      const naBarba = (x: number, y: number) => {
        const X = Math.abs(x);
        const queixo = y < 1.565 ? 1 : 0;
        const bigode = y > 1.589 && y < 1.6 && X < 0.024 ? 0.9 : 0;
        const lado = X > 0.026 && y < 1.6 - (0.07 - X) * 0.2 ? 0.75 : 0;
        return Math.max(queixo, bigode, lado);
      };
      const cor = mistura(p.pele, fio, 0.75);
      mancha(cor, 0, 1.543, 0.045, 0.022, 0.26);
      mancha(cor, 0, 1.5945, 0.021, 0.006, 0.26);
      dosDoisLados((s) => mancha(cor, s * 0.054, 1.56, 0.026, 0.026, 0.14));
      const q = sorte(61);
      c.fillStyle = tom(fio, 0.8);
      for (let i = 0; i < 1500; i++) {
        const [x, y] = [(q() * 2 - 1) * 0.064, 1.51 + q() * 0.095];
        if (q() > naBarba(x, y)) continue;
        const [a, b] = P(x, y);
        c.globalAlpha = 0.14 + q() * 0.16;
        c.fillRect(a, b, 0.24, 0.3);
      }
      c.globalAlpha = 1;
    }
  });
}

/** O globo do olho: branco, íris castanha com raios, pupila e o brilho do céu. */
export function olhoFino(c: C2): void {
  regiao(c, 'olho', (w, h) => {
    const [x, y] = [w / 2, h / 2];
    const R = (0.0063 / OLHO.r / 2) * (w - 2);
    c.fillStyle = '#e6ded3';
    c.fillRect(0, 0, w, h);
    dosDoisLados((s) => sopro(c, '#b4574a', x + s * 14, y, 7, 7, 0.45));
    bola(c, '#1c0f08', x, y, R * 1.04);
    const g = c.createRadialGradient(x, y, R * 0.3, x, y, R);
    g.addColorStop(0, '#6b3a1a');
    g.addColorStop(0.6, '#4a2612');
    g.addColorStop(1, '#1f1009');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, R * 0.95, 0, Math.PI * 2);
    c.fill();
    const r = sorte(9);
    c.lineWidth = 0.25;
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * Math.PI * 2;
      c.strokeStyle = r() < 0.5 ? '#9a5c2c' : '#2b160a';
      c.globalAlpha = 0.5;
      c.beginPath();
      c.moveTo(x + Math.cos(a) * R * 0.45, y + Math.sin(a) * R * 0.45);
      c.lineTo(x + Math.cos(a) * R * (0.7 + r() * 0.22), y + Math.sin(a) * R * (0.7 + r() * 0.22));
      c.stroke();
    }
    c.globalAlpha = 1;
    bola(c, '#050303', x, y, R * 0.42);
    bola(c, '#ffffff', x - R * 0.32, y - R * 0.38, R * 0.17, R * 0.15, 0.95);
    bola(c, '#dfeaf5', x + R * 0.34, y + R * 0.4, R * 0.1, R * 0.08, 0.4);
    // (no cantinho, a gengiva e a língua)
    c.fillStyle = '#b4524c';
    c.fillRect(0, 0, w * 0.07, h);
  });
}

/** A medalha (um sol nascendo no mar), o ouro da corrente e, no canto, a fita do pulso. */
export function metalFino(c: C2): void {
  regiao(c, 'metal', (w, h) => {
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#ffe59a');
    g.addColorStop(0.5, '#e0a832');
    g.addColorStop(1, '#a86f16');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    const [x, y] = [w / 2, h / 2];
    c.strokeStyle = '#7d4d0c';
    c.lineWidth = 0.9;
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI + (i / 8) * Math.PI;
      c.beginPath();
      c.moveTo(x + Math.cos(a) * 5.4, y + 1.5 + Math.sin(a) * 5.4);
      c.lineTo(x + Math.cos(a) * 9.6, y + 1.5 + Math.sin(a) * 9.6);
      c.stroke();
    }
    c.fillStyle = '#fff0b8';
    c.beginPath();
    c.arc(x, y + 1.5, 4.2, Math.PI, 0);
    c.fill();
    for (const d of [2.6, 5, 7.4]) {
      c.beginPath();
      for (let q = -9 + d * 0.5; q <= 9 - d * 0.5; q += 0.5) c.lineTo(x + q, y + d + Math.sin(q * 1.5) * 0.6);
      c.stroke();
    }
    c.fillStyle = '#c4161c';
    c.fillRect(w * 0.79, h * 0.81, w, h);
  });
}
