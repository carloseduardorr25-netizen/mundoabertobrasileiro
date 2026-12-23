import * as THREE from 'three';

/**
 * Folha de figuras dos veículos, desenhada na hora: placa, velocímetro, letreiros, borracha do
 * pneu, tecido do banco. Tudo numa imagem só, para cada veículo ser um desenho só.
 */
const LADO = 1632;
const LARGO = 2048;
/** Lugar de cada figura na folha (x, y, largura, altura em pontos, a partir de cima). */
const LUGAR = {
  liso: [8, 8, 16, 16],
  placaCarro: [40, 8, 256, 96],
  placaMoto: [304, 8, 160, 128],
  velocimetro: [480, 8, 224, 224],
  piso: [712, 8, 128, 128],
  pisoMoto: [848, 8, 128, 128],
  lateralPneu: [40, 144, 128, 96],
  banco: [176, 144, 192, 192],
  grade: [376, 144, 96, 96],
  letreiroFusca: [8, 352, 384, 96],
  letreiroMotor: [400, 352, 160, 64],
  letreiroMoto: [568, 352, 384, 96],
  letreiroBici: [8, 456, 512, 96],
  emblema: [712, 144, 160, 160],
  sombra: [528, 456, 256, 256],
  farol: [792, 456, 192, 192],
  lanterna: [8, 560, 160, 160],
  painelMoto: [176, 560, 256, 160],
  corrente: [440, 560, 64, 64],
  faixaMoto: [8, 728, 512, 96],
  borracha: [440, 632, 64, 64],
  // (metade direita da folha: motos e bicicletas novas)
  nomeTitania125: [1032, 8, 384, 96],
  nomeTitania150: [1424, 8, 384, 96],
  nomeTrovao: [1032, 112, 384, 96],
  nomePopinha: [1424, 112, 384, 96],
  nomeMagrela18: [1032, 216, 384, 96],
  nomeMagrelaMotor: [1424, 216, 384, 96],
  asa125: [1032, 320, 384, 160],
  raio150: [1424, 320, 384, 160],
  trovao300: [1032, 488, 384, 160],
  gas: [1424, 488, 256, 128],
  agua: [1688, 488, 256, 128],
  risco: [1816, 8, 224, 96],
  cilindrada125: [1816, 112, 96, 64],
  cilindrada150: [1920, 112, 96, 64],
  placaAluguel: [1816, 184, 160, 128],
  painelDigital: [1816, 320, 224, 160],
  // (embaixo: carros)
  nomeUnico: [1032, 656, 256, 64],
  nomeKombosa: [1296, 656, 256, 64],
  nomeOpalino: [1560, 656, 256, 64],
  nomeGolaco: [1824, 656, 216, 64],
  nomeSantino: [8, 832, 256, 64],
  motor10: [272, 832, 128, 64],
  motor16: [408, 832, 104, 64],
  motor41: [408, 904, 104, 64],
  placaUnico: [1032, 728, 192, 72],
  placaKombosa: [1232, 728, 192, 72],
  placaOpalino: [1432, 728, 192, 72],
  placaGolaco: [1632, 728, 192, 72],
  placaTaxi: [1832, 728, 192, 72],
  placaViatura: [1784, 912, 192, 72],
  taxi: [1032, 808, 256, 96],
  policia: [1296, 808, 384, 96],
  relogio: [1688, 808, 96, 96],
  painelCarro: [1792, 808, 248, 96],
  lanternaDeitada: [1032, 912, 192, 96],
  lanternaEmPe: [1232, 912, 96, 104],
  taximetro: [1336, 912, 160, 96],
  brasao: [1504, 912, 104, 104],
  fone190: [1616, 912, 160, 96],
  frota: [8, 904, 256, 96],
  tecido: [272, 904, 112, 112],
  // (fileiras de baixo: ambulância, bombeiros, caminhões e ônibus)
  ambulancia: [8, 1032, 512, 96],
  bombeiros: [528, 1032, 512, 96],
  vendaval: [1048, 1032, 640, 160],
  cruz: [1696, 1032, 160, 160],
  brasaoFogo: [1864, 1032, 160, 160],
  escolar: [8, 1136, 512, 96],
  frete: [528, 1136, 512, 128],
  fone192: [8, 1240, 160, 96],
  fone193: [176, 1240, 160, 96],
  nomeHt100: [344, 1240, 176, 64],
  nomeHt1600: [344, 1312, 176, 64],
  frase: [528, 1272, 512, 64],
  linha: [1048, 1200, 512, 96],
  viacao: [1568, 1200, 456, 80],
  numeroDoCarro: [1568, 1288, 128, 56],
  entrada: [1704, 1288, 140, 56],
  saida: [1852, 1288, 140, 56],
  placaAmbulancia: [8, 1384, 192, 72],
  placaBombeiros: [208, 1384, 192, 72],
  placaHt100: [408, 1384, 192, 72],
  placaHt1600: [608, 1384, 192, 72],
  placaEscolar: [808, 1384, 192, 72],
  placaCircular: [1008, 1384, 192, 72],
  placaCarreta: [1208, 1384, 192, 72],
  festa: [1416, 1352, 320, 168],
  arabesco: [1744, 1352, 288, 96],
  refletiva: [8, 1464, 256, 48],
  aviso: [272, 1464, 256, 48],
  prefixo: [536, 1464, 256, 56],
  // (nos vãos do meio: barcos e helicóptero)
  nomeBarco: [520, 832, 504, 64],
  nomeLancha: [520, 904, 312, 64],
  nomeMotor90: [840, 904, 184, 64],
  nomeHeli: [520, 976, 312, 48],
  prefixoHeli: [840, 976, 184, 48],
  nomeJet: [528, 720, 256, 64],
  cisne: [528, 788, 256, 36],
  painelHeli: [792, 656, 232, 168],
  // (última fileira: os letreiros das linhas, do mesmo tamanho de `linha`)
  linha101: [0, 1528, 512, 96],
  linha202: [512, 1528, 512, 96],
  linha303: [1024, 1528, 512, 96],
  linha400: [1536, 1528, 512, 96],
} as const;
export type NomeFigura = keyof typeof LUGAR;

/** Lugar de cada figura em u, v (com meio ponto de folga). */
export const FIGURA = Object.fromEntries(
  Object.entries(LUGAR).map(([k, [x, y, w, h]]) => [k, [(x + 1) / LARGO, 1 - (y + h - 1) / LADO, (x + w - 1) / LARGO, 1 - (y + 1) / LADO]]),
) as Record<NomeFigura, [number, number, number, number]>;

type G = CanvasRenderingContext2D;
type Desenho = (g: G, w: number, h: number) => void;

function sorte(s: number): () => number {
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function texto(g: G, t: string, x: number, y: number, larg: number): void {
  const m = g.measureText(t).width;
  g.save();
  g.translate(x, y);
  if (m > larg) g.scale(larg / m, 1);
  g.fillText(t, 0, 0);
  g.restore();
}

function placa(g: G, w: number, h: number, cidade: string, a: string, b: string, duas: boolean): void {
  g.fillStyle = '#b9bcbd';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#3a3c3e';
  g.lineWidth = 3;
  g.strokeRect(5, 5, w - 10, h - 10);
  g.fillStyle = '#17181a';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `bold ${duas ? 17 : 16}px Arial, sans-serif`;
  texto(g, cidade, w / 2, duas ? 21 : 18, w - 24);
  g.font = `bold ${duas ? 50 : 58}px "Arial Narrow", Arial, sans-serif`;
  if (duas) {
    texto(g, a, w / 2, 56, w - 40);
    texto(g, b, w / 2, 102, w - 20);
  } else texto(g, `${a} ${b}`, w / 2, 60, w - 28);
}

/** Letreiro de ônibus: o número grande e, do lado, o caminho em duas linhas. */
const letreiroDeLinha = (numero: string, cima: string, baixo: string): Desenho => (g, w, h) => {
  g.fillStyle = '#0d0d0c';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffc64a';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.font = 'bold 74px "Arial Narrow", Arial, sans-serif';
  g.fillText(numero, 18, h / 2 + 4);
  g.textAlign = 'center';
  g.font = 'bold 34px "Arial Narrow", Arial, sans-serif';
  texto(g, cima, w * 0.63, h * 0.3, w * 0.66);
  texto(g, baixo, w * 0.63, h * 0.72, w * 0.66);
};

/** Placa cinza (ou vermelha, de aluguel; ou branca, do governo) de carro. */
const placaDe = (letras: string, num: string, fundo = '#b9bcbd', tinta = '#17181a'): Desenho => (g, w, h) => {
  g.fillStyle = fundo;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = tinta;
  g.lineWidth = 2;
  g.strokeRect(4, 4, w - 8, h - 8);
  g.fillStyle = tinta;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = 'bold 12px Arial, sans-serif';
  texto(g, 'CE - FORTALEZA', w / 2, 14, w - 20);
  g.font = 'bold 44px "Arial Narrow", Arial, sans-serif';
  texto(g, `${letras} ${num}`, w / 2, 45, w - 22);
};

/** Letreiro branco de uma linha (a tinta de quem cola dá a cor). */
const letreiro = (t: string, tam = 64, fonte = 'italic 900', letra = '"Arial Black", Arial, sans-serif'): Desenho => (g, w, h) => {
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `${fonte} ${tam}px ${letra}`;
  texto(g, t, w / 2, h / 2 + 2, w - 16);
};
/** Forma cheia ligando os pontos (de 0 a 1 na figura). */
function forma(g: G, w: number, h: number, cor: string, pts: [number, number][]): void {
  g.fillStyle = cor;
  g.beginPath();
  for (const [x, y] of pts) g.lineTo(x * w, y * h);
  g.closePath();
  g.fill();
}

const DESENHO: Record<NomeFigura, Desenho> = {
  liso: (g, w, h) => {
    g.fillStyle = '#fff';
    g.fillRect(-4, -4, w + 8, h + 8);
  },
  placaCarro: (g, w, h) => placa(g, w, h, 'CE - FORTALEZA', 'HUX', '1978', false),
  placaMoto: (g, w, h) => placa(g, w, h, 'CE - FORTALEZA', 'HWB', '5050', true),
  velocimetro: (g, w) => {
    const c = w / 2;
    g.fillStyle = '#0c0d0e';
    g.beginPath();
    g.arc(c, c, c, 0, 7);
    g.fill();
    g.translate(c, c);
    g.fillStyle = '#eef0ea';
    g.strokeStyle = '#eef0ea';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 19px Arial, sans-serif';
    for (let k = 0; k <= 28; k++) {
      const a = Math.PI * (0.78 + (1.44 * k) / 28);
      const gr = k % 4 === 0;
      g.lineWidth = gr ? 4 : 2;
      g.beginPath();
      g.moveTo(Math.cos(a) * (c - 8), Math.sin(a) * (c - 8));
      g.lineTo(Math.cos(a) * (c - (gr ? 24 : 17)), Math.sin(a) * (c - (gr ? 24 : 17)));
      g.stroke();
      if (gr) g.fillText(String(k * 5), Math.cos(a) * (c - 40), Math.sin(a) * (c - 40));
    }
    g.font = '13px Arial, sans-serif';
    g.fillText('km/h', 0, -26);
    g.fillStyle = '#e7e2cf';
    g.fillRect(-32, 22, 64, 17);
    g.fillStyle = '#111';
    g.font = 'bold 15px monospace';
    g.fillText('084 371', 0, 31);
    g.fillStyle = '#d8411f';
    g.rotate(Math.PI * 0.78);
    g.fillRect(-14, -3, c - 16, 6);
    g.fillStyle = '#222';
    g.beginPath();
    g.arc(0, 0, 13, 0, 7);
    g.fill();
  },
  // um gomo do piso do pneu (repete em volta): os sulcos são escuros
  piso: (g, w, h) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#5a5a5a';
    for (const y of [0.24, 0.41, 0.59, 0.76]) {
      g.beginPath();
      for (let x = 0; x <= 8; x++) g.lineTo((x / 8) * w, h * y - 4 + (x % 2 ? 7 : 0));
      for (let x = 8; x >= 0; x--) g.lineTo((x / 8) * w, h * y + 4 + (x % 2 ? 7 : 0));
      g.fill();
    }
    g.lineWidth = 5;
    g.strokeStyle = '#6a6a6a';
    for (let x = 0; x < 4; x++) {
      for (const [y0, y1] of [[0, 0.17], [0.83, 1]]) {
        g.beginPath();
        g.moveTo(((x + 0.5) / 4) * w, y0 * h);
        g.lineTo(((x + 0.7) / 4) * w, y1 * h);
        g.stroke();
      }
    }
  },
  pisoMoto: (g, w, h) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#5a5a5a';
    g.lineWidth = 9;
    for (let x = -1; x < 3; x++) {
      g.beginPath();
      g.moveTo(((x + 0.1) / 2) * w, 0);
      g.lineTo(((x + 0.75) / 2) * w, h * 0.42);
      g.moveTo(((x + 0.6) / 2) * w, h);
      g.lineTo(((x + 1.25) / 2) * w, h * 0.58);
      g.stroke();
    }
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(0, h / 2);
    g.lineTo(w, h / 2);
    g.stroke();
  },
  lateralPneu: (g, w, h) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#c9c9c9';
    g.fillRect(0, h * 0.2, w, 3);
    g.fillRect(0, h * 0.8, w, 2);
  },
  banco: (g, w, h) => {
    const r = sorte(11);
    g.fillStyle = '#f4f4f4';
    g.fillRect(0, 0, w, h);
    // napa com gomos costurados
    for (let k = 0; k < 6; k++) {
      const x = ((k + 0.5) / 6) * w;
      const l = g.createLinearGradient(x - w / 12, 0, x + w / 12, 0);
      l.addColorStop(0, 'rgba(0,0,0,0.42)');
      l.addColorStop(0.16, 'rgba(0,0,0,0.04)');
      l.addColorStop(0.84, 'rgba(0,0,0,0.04)');
      l.addColorStop(1, 'rgba(0,0,0,0.42)');
      g.fillStyle = l;
      g.fillRect(x - w / 12, 0, w / 6, h);
    }
    for (let k = 0; k < 1500; k++) {
      g.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.07})`;
      g.fillRect(r() * w, r() * h, 1.6, 1.6);
    }
  },
  grade: (g, w, h) => {
    g.fillStyle = '#9a9a9a';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#0e0e0e';
    for (let y = 0; y < 6; y++) g.fillRect(4, (y / 6) * h + 4, w - 8, h / 12);
  },
  letreiroFusca: (g, w, h) => {
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'italic bold 76px "Brush Script MT", "Segoe Script", cursive, serif';
    texto(g, 'Fusquete', w / 2, h / 2 + 2, w - 16);
  },
  letreiroMotor: (g, w, h) => {
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'italic bold 56px Georgia, serif';
    texto(g, '1300', w / 2, h / 2 + 2, w - 12);
  },
  letreiroMoto: (g, w, h) => {
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'italic 900 62px "Arial Black", Arial, sans-serif';
    texto(g, 'JANGADA 50', w / 2, h / 2 + 2, w - 16);
  },
  letreiroBici: (g, w, h) => {
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'italic 900 70px "Arial Black", Arial, sans-serif';
    g.letterSpacing = '6px';
    texto(g, 'MAGRELA', w / 2, h / 2 + 3, w - 24);
  },
  // emblema inventado: jangada com a vela, num círculo
  emblema: (g, w) => {
    const c = w / 2;
    g.strokeStyle = '#fff';
    g.fillStyle = '#fff';
    g.lineWidth = 9;
    g.beginPath();
    g.arc(c, c, c - 8, 0, 7);
    g.stroke();
    g.beginPath();
    g.moveTo(c - 6, 28);
    g.quadraticCurveTo(c + 52, 60, c + 46, 96);
    g.lineTo(c - 6, 96);
    g.fill();
    g.fillRect(c - 16, 24, 6, 78);
    g.beginPath();
    g.moveTo(34, 106);
    g.lineTo(w - 32, 106);
    g.lineTo(w - 46, 122);
    g.lineTo(48, 122);
    g.fill();
  },
  // mancha macia no chão, embaixo do veículo
  sombra: (g, w, h) => {
    const d = g.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const a = Math.abs((x / (w - 1)) * 2 - 1);
        const b = Math.abs((y / (h - 1)) * 2 - 1);
        const m = (t: number) => {
          const q = Math.max(0, Math.min(1, (1 - t) / 0.42));
          return q * q * (3 - 2 * q);
        };
        const i = (y * w + x) * 4;
        d.data[i] = d.data[i + 1] = d.data[i + 2] = 255;
        d.data[i + 3] = m(a) * m(b) * 255;
      }
    }
    const t = document.createElement('canvas');
    t.width = w;
    t.height = h;
    t.getContext('2d')!.putImageData(d, 0, 0);
    g.drawImage(t, 0, 0);
  },
  // fundo do farol: espelho com riscos do vidro
  farol: (g, w) => {
    const c = w / 2;
    const l = g.createRadialGradient(c, c * 0.8, 4, c, c, c);
    l.addColorStop(0, '#ffffff');
    l.addColorStop(0.18, '#f3f3ea');
    l.addColorStop(0.3, '#8f959a');
    l.addColorStop(0.62, '#dfe4e6');
    l.addColorStop(1, '#7d8387');
    g.fillStyle = l;
    g.fillRect(0, 0, w, w);
    g.lineWidth = 2;
    for (let k = -9; k <= 9; k++) {
      g.strokeStyle = k % 2 ? 'rgba(255,255,255,0.55)' : 'rgba(40,48,56,0.38)';
      g.beginPath();
      g.moveTo(c + k * 10, 0);
      g.lineTo(c + k * 10, w);
      g.stroke();
    }
    g.strokeStyle = 'rgba(40,48,56,0.3)';
    for (const y of [0.34, 0.66]) {
      g.beginPath();
      g.moveTo(0, w * y);
      g.lineTo(w, w * y);
      g.stroke();
    }
  },
  // lanterna redonda: freio vermelho, seta âmbar em cima e ré branca no meio
  lanterna: (g, w) => {
    const c = w / 2;
    g.fillStyle = '#b3140f';
    g.fillRect(0, 0, w, w);
    g.fillStyle = '#e8820e';
    g.fillRect(0, 0, w, w * 0.36);
    g.fillStyle = '#e9e6df';
    g.fillRect(w * 0.34, w * 0.62, w * 0.32, w * 0.2);
    g.fillStyle = 'rgba(0,0,0,0.5)';
    g.fillRect(0, w * 0.35, w, 4);
    g.strokeStyle = 'rgba(255,255,255,0.16)';
    g.lineWidth = 2;
    for (let r = 10; r < c; r += 10) {
      g.beginPath();
      g.arc(c, c, r, 0, 7);
      g.stroke();
    }
  },
  painelMoto: (g, w, h) => {
    g.fillStyle = '#101112';
    g.fillRect(0, 0, w, h);
    g.save();
    g.translate(w * 0.36, h * 0.56);
    g.strokeStyle = g.fillStyle = '#f1f1ea';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 14px Arial, sans-serif';
    for (let k = 0; k <= 16; k++) {
      const a = Math.PI * (0.85 + (1.3 * k) / 16);
      const gr = k % 4 === 0;
      g.lineWidth = gr ? 4 : 2;
      g.beginPath();
      g.moveTo(Math.cos(a) * 66, Math.sin(a) * 66);
      g.lineTo(Math.cos(a) * (gr ? 54 : 59), Math.sin(a) * (gr ? 54 : 59));
      g.stroke();
      if (gr) g.fillText(String(k * 5), Math.cos(a) * 40, Math.sin(a) * 40);
    }
    g.fillStyle = '#e0451f';
    g.rotate(Math.PI * 0.85);
    g.fillRect(-8, -2, 58, 4);
    g.restore();
    for (const [y, cor, t] of [[0.24, '#2faa4a', 'N'], [0.5, '#2f7fd0', 'O'], [0.76, '#e8a11c', '<>']] as const) {
      g.fillStyle = cor;
      g.beginPath();
      g.arc(w * 0.84, h * y, 13, 0, 7);
      g.fill();
      g.fillStyle = '#fff';
      g.font = 'bold 13px Arial, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(t, w * 0.84, h * y + 1);
    }
  },
  corrente: (g, w, h) => {
    g.fillStyle = '#6f6a62';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#17150f';
    for (let k = 0; k < 4; k++) g.fillRect((k / 4) * w + 6, h * 0.3, w / 4 - 12, h * 0.4);
  },
  faixaMoto: (g, w, h) => {
    for (const [y, cor, a] of [[0.12, '#ffffff', 0.3], [0.46, '#f2b01e', 0.2], [0.7, '#e4572e', 0.14]] as const) {
      g.fillStyle = cor;
      g.beginPath();
      g.moveTo(0, h * (y + a * 0.7));
      g.lineTo(w * 0.86, h * y);
      g.lineTo(w, h * (y - 0.1));
      g.lineTo(w * 0.94, h * (y + a));
      g.lineTo(0, h * (y + a));
      g.fill();
    }
  },
  borracha: (g, w, h) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#8a8a8a';
    for (let k = 0; k < 8; k++) g.fillRect(0, (k / 8) * h, w, h / 20);
  },
  nomeTitania125: letreiro('TITÂNIA', 66),
  nomeTitania150: letreiro('TITÂNIA 150', 60),
  nomeTrovao: letreiro('TROVÃO 300', 62),
  nomePopinha: letreiro('Popinha 100', 66, 'italic bold', 'Arial, sans-serif'),
  nomeMagrela18: letreiro('MAGRELA 18', 60),
  nomeMagrelaMotor: letreiro('MAGRELA MOTOR', 56),
  // (nas faixas a frente da moto fica à esquerda)
  asa125: (g, w, h) => {
    forma(g, w, h, '#ffffff', [[0.02, 0.36], [0.5, 0.62], [0.98, 0.5], [0.99, 0.62], [0.55, 0.84], [0.3, 0.76]]);
    forma(g, w, h, '#f0b21c', [[0.16, 0.6], [0.52, 0.88], [0.98, 0.66], [0.98, 0.74], [0.54, 0.98], [0.36, 0.92]]);
    forma(g, w, h, '#1a1a1c', [[0.02, 0.3], [0.5, 0.56], [0.98, 0.44], [0.98, 0.47], [0.5, 0.6], [0.05, 0.36]]);
  },
  raio150: (g, w, h) => {
    forma(g, w, h, '#a3131a', [[0.0, 0.2], [0.44, 0.52], [0.4, 0.3], [1, 0.62], [1, 0.74], [0.5, 0.6], [0.55, 0.8], [0.1, 0.44]]);
    forma(g, w, h, '#16171a', [[0.04, 0.5], [0.5, 0.86], [0.54, 0.7], [1, 0.8], [1, 0.9], [0.6, 0.82], [0.56, 0.98], [0.3, 0.86]]);
  },
  trovao300: (g, w, h) => {
    forma(g, w, h, '#d9a22b', [[0.02, 0.16], [0.52, 0.34], [0.44, 0.52], [0.99, 0.46], [0.36, 0.94], [0.45, 0.64], [0.12, 0.66], [0.26, 0.46]]);
    forma(g, w, h, '#c8231c', [[0.1, 0.3], [0.44, 0.4], [0.36, 0.58], [0.78, 0.54], [0.44, 0.82], [0.52, 0.6], [0.22, 0.6], [0.32, 0.48]]);
  },
  gas: (g, w, h) => {
    letreiro('GÁS', 84, '900')(g, w, h * 0.8);
    g.font = 'bold 22px Arial, sans-serif';
    texto(g, 'JANGADA · 3252-0013', w / 2, h * 0.84, w - 12);
  },
  agua: (g, w, h) => {
    letreiro('ÁGUA', 78, '900')(g, w, h * 0.8);
    g.font = 'bold 22px Arial, sans-serif';
    texto(g, 'SERRA FRIA · 20 LITROS', w / 2, h * 0.84, w - 12);
  },
  risco: (g, w, h) => {
    forma(g, w, h, '#ffffff', [[0, 0.1], [1, 0.34], [1, 0.5], [0.1, 0.36]]);
    forma(g, w, h, 'rgba(255,255,255,0.75)', [[0.12, 0.5], [1, 0.62], [1, 0.72], [0.24, 0.68]]);
    forma(g, w, h, 'rgba(255,255,255,0.55)', [[0.3, 0.8], [1, 0.84], [1, 0.9], [0.4, 0.92]]);
  },
  cilindrada125: letreiro('125', 48),
  cilindrada150: letreiro('150', 48),
  placaAluguel: (g, w, h) => {
    g.fillStyle = '#a5161a';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#f1eeee';
    g.lineWidth = 3;
    g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#f6f3f3';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 17px Arial, sans-serif';
    texto(g, 'CE - FORTALEZA', w / 2, 21, w - 24);
    g.font = 'bold 50px "Arial Narrow", Arial, sans-serif';
    texto(g, 'HVE', w / 2, 56, w - 40);
    texto(g, '2004', w / 2, 102, w - 20);
  },
  painelDigital: (g, w, h) => {
    g.fillStyle = '#0d0e10';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#9fb7a4';
    g.fillRect(w * 0.5, h * 0.2, w * 0.42, h * 0.5);
    g.fillStyle = '#10150f';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 44px monospace';
    g.fillText('00', w * 0.71, h * 0.42);
    g.font = 'bold 13px monospace';
    g.fillText('km/h  12:00', w * 0.71, h * 0.62);
    g.strokeStyle = g.fillStyle = '#f1f1ea';
    for (let k = 0; k <= 12; k++) {
      const a = Math.PI * (0.75 + (1.2 * k) / 12);
      g.lineWidth = k % 2 ? 2 : 4;
      g.strokeStyle = k > 9 ? '#e0331f' : '#f1f1ea';
      g.beginPath();
      g.moveTo(w * 0.25 + Math.cos(a) * 48, h * 0.5 + Math.sin(a) * 48);
      g.lineTo(w * 0.25 + Math.cos(a) * 36, h * 0.5 + Math.sin(a) * 36);
      g.stroke();
    }
    g.strokeStyle = '#e0451f';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(w * 0.25, h * 0.5);
    g.lineTo(w * 0.25 - 26, h * 0.5 + 26);
    g.stroke();
    for (const [k, cor] of ['#2faa4a', '#2f7fd0', '#e8a11c'].entries()) {
      g.fillStyle = cor;
      g.fillRect(w * (0.52 + k * 0.14), h * 0.8, 20, 10);
    }
  },
  nomeUnico: letreiro('UNICO', 46, 'italic 900'),
  nomeKombosa: letreiro('Kombosa', 48, 'italic bold', 'Georgia, serif'),
  nomeOpalino: letreiro('Opalino', 50, 'italic bold', '"Brush Script MT", "Segoe Script", cursive, serif'),
  nomeGolaco: letreiro('GOLAÇO', 42, 'bold', 'Arial, sans-serif'),
  nomeSantino: letreiro('Santino', 46, 'bold', 'Arial, sans-serif'),
  motor10: letreiro('1.0', 46, 'italic 900'),
  motor16: letreiro('1.6', 44, 'bold', 'Arial, sans-serif'),
  motor41: letreiro('4100', 40, 'italic bold', 'Georgia, serif'),
  placaUnico: placaDe('HVU', '1004'),
  placaKombosa: placaDe('HWK', '0097'),
  placaOpalino: placaDe('HUP', '1967'),
  placaGolaco: placaDe('HXG', '9602'),
  placaTaxi: placaDe('HVT', '2004', '#a5161a', '#f6f3f3'),
  placaViatura: placaDe('HYP', '0190', '#f0f0ec', '#17181a'),
  taxi: (g, w, h) => {
    g.fillStyle = '#fbfaf2';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#14130f';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '900 72px "Arial Black", Arial, sans-serif';
    texto(g, 'TÁXI', w / 2, h / 2 + 5, w - 24);
  },
  policia: letreiro('POLÍCIA', 74, '900'),
  relogio: (g, w) => {
    const c = w / 2;
    g.fillStyle = '#0c0d0e';
    g.fillRect(0, 0, w, w);
    g.strokeStyle = '#eef0ea';
    for (let k = 0; k <= 8; k++) {
      const a = Math.PI * (0.8 + (1.4 * k) / 8);
      g.lineWidth = k % 4 ? 2 : 4;
      g.beginPath();
      g.moveTo(c + Math.cos(a) * (c - 6), c + Math.sin(a) * (c - 6));
      g.lineTo(c + Math.cos(a) * (c - 16), c + Math.sin(a) * (c - 16));
      g.stroke();
    }
    g.strokeStyle = '#d8411f';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(c, c);
    g.lineTo(c - 18, c - 22);
    g.stroke();
  },
  // painel de instrumentos: velocidade, conta-giros, combustível e as luzinhas
  painelCarro: (g, w, h) => {
    g.fillStyle = '#0d0e10';
    g.fillRect(0, 0, w, h);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const [x, n, m] of [[0.27, 9, 20], [0.73, 6, 1]] as const) {
      const [cx, cy, r] = [w * x, h * 0.54, h * 0.43];
      g.strokeStyle = g.fillStyle = '#f1f1ea';
      g.font = 'bold 9px Arial, sans-serif';
      for (let k = 0; k <= n * 2; k++) {
        const a = Math.PI * (0.8 + (1.4 * k) / (n * 2));
        g.lineWidth = k % 2 ? 1 : 2.5;
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        g.lineTo(cx + Math.cos(a) * (r - (k % 2 ? 4 : 7)), cy + Math.sin(a) * (r - (k % 2 ? 4 : 7)));
        g.stroke();
        if (k % 2 === 0 && (n < 8 || k % 4 === 0)) g.fillText(String((k / 2) * m), cx + Math.cos(a) * (r - 14), cy + Math.sin(a) * (r - 14));
      }
      g.strokeStyle = '#e0451f';
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx - r * 0.62, cy + r * 0.42);
      g.stroke();
      g.fillStyle = '#26282a';
      g.beginPath();
      g.arc(cx, cy, 5, 0, 7);
      g.fill();
    }
    for (const [k, cor] of ['#2faa4a', '#2f7fd0', '#e8a11c', '#d8281c'].entries()) {
      g.fillStyle = cor;
      g.fillRect(w * 0.5 - 5, h * (0.16 + k * 0.19), 10, 7);
    }
  },
  // (visto de trás: a ponta de fora fica à esquerda)
  lanternaDeitada: (g, w, h) => {
    g.fillStyle = '#b3140f';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#e8820e';
    g.fillRect(0, 0, w * 0.3, h * 0.55);
    g.fillStyle = '#e9e6df';
    g.fillRect(w * 0.72, h * 0.06, w * 0.24, h * 0.46);
    g.strokeStyle = 'rgba(255,255,255,0.16)';
    g.lineWidth = 2;
    for (let x = 8; x < w; x += 9) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, h);
      g.stroke();
    }
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillRect(0, h * 0.54, w, 4);
    g.fillRect(w * 0.3, 0, 4, h * 0.55);
    g.fillRect(w * 0.7, 0, 4, h * 0.55);
  },
  lanternaEmPe: (g, w, h) => {
    g.fillStyle = '#b3140f';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#e8820e';
    g.fillRect(0, 0, w, h * 0.3);
    g.fillStyle = '#e9e6df';
    g.fillRect(0, h * 0.32, w, h * 0.2);
    g.strokeStyle = 'rgba(255,255,255,0.18)';
    g.lineWidth = 2;
    for (let y = 6; y < h; y += 8) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillRect(0, h * 0.3, w, 3);
    g.fillRect(0, h * 0.52, w, 3);
  },
  taximetro: (g, w, h) => {
    g.fillStyle = '#17181a';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#2a0805';
    g.fillRect(8, 10, w - 16, h * 0.46);
    g.fillStyle = '#ff4a2a';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 40px monospace';
    g.fillText('03,20', w / 2, h * 0.36);
    g.fillStyle = '#e8e6dc';
    g.font = 'bold 13px Arial, sans-serif';
    g.fillText('R$   BANDEIRA 1', w / 2, h * 0.7);
    for (let k = 0; k < 4; k++) g.fillRect(16 + k * 34, h * 0.82, 22, 9);
  },
  // brasão inventado: escudo com estrela e ondas
  brasao: (g, w, h) => {
    forma(g, w, h, '#f0c23a', [[0.5, 0], [0.95, 0.16], [0.9, 0.62], [0.5, 1], [0.1, 0.62], [0.05, 0.16]]);
    forma(g, w, h, '#173a78', [[0.5, 0.08], [0.87, 0.22], [0.82, 0.58], [0.5, 0.9], [0.18, 0.58], [0.13, 0.22]]);
    const pts = Array.from({ length: 10 }, (_, k): [number, number] => {
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      const r = k % 2 ? 0.09 : 0.22;
      return [0.5 + Math.cos(a) * r, 0.42 + Math.sin(a) * r];
    });
    forma(g, w, h, '#ffffff', pts);
    forma(g, w, h, '#ffffff', [[0.3, 0.7], [0.5, 0.66], [0.7, 0.7], [0.66, 0.74], [0.5, 0.7], [0.34, 0.74]]);
  },
  fone190: (g, w, h) => {
    letreiro('190', 80, '900')(g, w, h * 0.84);
    g.font = 'bold 15px Arial, sans-serif';
    texto(g, 'EMERGÊNCIA', w / 2, h * 0.88, w - 16);
  },
  frota: (g, w, h) => {
    letreiro('PONTO DA AVENIDA', 26, 'bold', 'Arial, sans-serif')(g, w, h * 0.5);
    g.font = '900 34px "Arial Black", Arial, sans-serif';
    texto(g, '3252-0028', w / 2, h * 0.66, w - 24);
  },
  ambulancia: letreiro('AMBULÂNCIA', 78, '900'),
  bombeiros: letreiro('BOMBEIROS', 82, '900'),
  escolar: letreiro('ESCOLAR', 92, '900'),
  nomeHt100: letreiro('HT 100', 50, 'italic 900'),
  nomeHt1600: letreiro('HT 1600', 46, 'italic 900'),
  viacao: letreiro('VIAÇÃO DUNAS', 56, 'italic 900'),
  numeroDoCarro: letreiro('0512', 46, 'bold', 'Arial, sans-serif'),
  entrada: letreiro('ENTRADA', 32, 'bold', 'Arial, sans-serif'),
  saida: letreiro('SAÍDA', 34, 'bold', 'Arial, sans-serif'),
  aviso: letreiro('MANTENHA DISTÂNCIA', 24, 'bold', 'Arial, sans-serif'),
  prefixo: letreiro('ABT-07', 48, 'bold', 'Arial, sans-serif'),
  nomeBarco: letreiro('Estrela da Lagoa', 50, 'italic bold', 'Georgia, serif'),
  nomeLancha: letreiro('Foquinha 19', 54, 'italic 900'),
  nomeMotor90: letreiro('MARÉ 90', 40, '900'),
  nomeHeli: letreiro('ESQUILINHO', 44, 'italic 900'),
  prefixoHeli: letreiro('PT-BRL', 40, 'bold', 'Arial, sans-serif'),
  nomeJet: letreiro('SIRI-DÚ', 58, 'italic 900'),
  cisne: letreiro('LAGOA DA MESSEJANA · 07', 22, 'bold', 'Arial, sans-serif'),
  // seis relógios redondos com ponteiro e a fileira de luzes
  painelHeli: (g, w, h) => {
    g.fillStyle = '#15171a';
    g.fillRect(0, 0, w, h);
    for (let k = 0; k < 6; k++) {
      const [cx, cy, r] = [w * (0.18 + (k % 3) * 0.32), h * (k < 3 ? 0.28 : 0.7), h * 0.18];
      g.fillStyle = '#050606';
      g.beginPath();
      g.arc(cx, cy, r, 0, 7);
      g.fill();
      if (k === 1) {
        // horizonte: céu e chão
        g.save();
        g.clip();
        g.fillStyle = '#3f87c8';
        g.fillRect(cx - r, cy - r, r * 2, r);
        g.fillStyle = '#7a5230';
        g.fillRect(cx - r, cy, r * 2, r);
        g.restore();
      }
      g.strokeStyle = '#8c9196';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(cx, cy, r, 0, 7);
      g.stroke();
      g.strokeStyle = '#e8e6dc';
      g.lineWidth = 1.5;
      for (let i = 0; i < 10; i++) {
        const a = 2.4 + i * 0.5;
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92);
        g.lineTo(cx + Math.cos(a) * r * 0.74, cy + Math.sin(a) * r * 0.74);
        g.stroke();
      }
      g.strokeStyle = k === 1 ? '#ffd21f' : '#f4f3ee';
      g.lineWidth = 2.5;
      g.beginPath();
      if (k === 1) {
        g.moveTo(cx - r * 0.6, cy);
        g.lineTo(cx + r * 0.6, cy);
      } else {
        const a = 2.4 + ((k * 7) % 10) * 0.34;
        g.moveTo(cx, cy);
        g.lineTo(cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78);
      }
      g.stroke();
    }
    for (const [k, cor] of ['#2faa4a', '#2faa4a', '#e8a11c', '#d8281c', '#2faa4a'].entries()) {
      g.fillStyle = cor;
      g.fillRect(w * (0.12 + k * 0.17), h * 0.925, 16, 7);
    }
  },
  frase: letreiro('DEVAGAR EU CHEGO LÁ', 42, 'italic bold', 'Georgia, serif'),
  frete: (g, w, h) => {
    letreiro('FRETES E MUDANÇAS', 46, '900')(g, w, h * 0.72);
    g.font = 'bold 36px Arial, sans-serif';
    texto(g, 'JANGADA · 3252-0100', w / 2, h * 0.78, w - 60);
  },
  fone192: (g, w, h) => {
    letreiro('192', 80, '900')(g, w, h * 0.84);
    g.font = 'bold 15px Arial, sans-serif';
    texto(g, 'EMERGÊNCIA', w / 2, h * 0.88, w - 16);
  },
  fone193: (g, w, h) => {
    letreiro('193', 80, '900')(g, w, h * 0.84);
    g.font = 'bold 15px Arial, sans-serif';
    texto(g, 'EMERGÊNCIA', w / 2, h * 0.88, w - 16);
  },
  // nome da carreta: letras amarelas com contorno, em cima de um raio
  vendaval: (g, w, h) => {
    forma(g, w, h, '#ffffff', [[0.02, 0.62], [0.3, 0.5], [0.27, 0.62], [0.72, 0.5], [0.68, 0.62], [0.98, 0.44], [0.6, 0.98], [0.64, 0.8], [0.24, 0.98], [0.3, 0.78]]);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    for (const [t, y, tam, cor] of [['CARRETA', 0.2, 52, '#ffffff'], ['VENDAVAL 2000', 0.62, 84, '#ffd21e']] as const) {
      g.font = `italic 900 ${tam}px "Arial Black", Arial, sans-serif`;
      const k = Math.min(1, (w - 40) / g.measureText(t).width);
      g.save();
      g.translate(w / 2, h * y);
      g.scale(k, 1);
      g.lineWidth = 16;
      g.strokeStyle = '#1b1464';
      g.strokeText(t, 0, 0);
      g.fillStyle = cor;
      g.fillText(t, 0, 0);
      g.restore();
    }
  },
  // socorro: coração com a cruz e a linha dos batimentos
  cruz: (g, w, h) => {
    g.fillStyle = '#c4161c';
    g.beginPath();
    g.moveTo(w * 0.5, h * 0.92);
    g.bezierCurveTo(w * -0.12, h * 0.5, w * 0.12, h * 0.02, w * 0.5, h * 0.26);
    g.bezierCurveTo(w * 0.88, h * 0.02, w * 1.12, h * 0.5, w * 0.5, h * 0.92);
    g.fill();
    g.fillStyle = '#ffffff';
    g.fillRect(w * 0.43, h * 0.3, w * 0.14, h * 0.44);
    g.fillRect(w * 0.28, h * 0.45, w * 0.44, h * 0.14);
  },
  // brasão inventado: chama dentro do escudo
  brasaoFogo: (g, w, h) => {
    forma(g, w, h, '#f0c23a', [[0.5, 0], [0.95, 0.16], [0.9, 0.62], [0.5, 1], [0.1, 0.62], [0.05, 0.16]]);
    forma(g, w, h, '#8e0f12', [[0.5, 0.08], [0.87, 0.22], [0.82, 0.58], [0.5, 0.9], [0.18, 0.58], [0.13, 0.22]]);
    for (const [cor, k] of [['#f39a1d', 1], ['#ffe27a', 0.55]] as const) {
      g.fillStyle = cor;
      g.save();
      g.translate(w * 0.5, h * 0.76);
      g.scale(k, k);
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(w * -0.34, h * -0.08, w * -0.2, h * -0.34, w * -0.06, h * -0.56);
      g.bezierCurveTo(w * -0.02, h * -0.4, w * 0.08, h * -0.42, w * 0.08, h * -0.34);
      g.bezierCurveTo(w * 0.3, h * -0.24, w * 0.24, h * -0.04, 0, 0);
      g.fill();
      g.restore();
    }
  },
  // letreiro da linha: letras cor de âmbar num fundo preto
  linha: letreiroDeLinha('051', 'CIRCULAR', 'ESPERANÇA - CENTRO'),
  linha101: letreiroDeLinha('101', 'VILA NOVA', 'CENTRO - PRAIA'),
  linha202: letreiroDeLinha('202', 'MORRO', 'CENTRO - LAGOA'),
  linha303: letreiroDeLinha('303', 'ESPERANÇA', 'CENTRO - PALMEIRAS'),
  linha400: letreiroDeLinha('400', 'CIRCULAR', 'ANEL VIÁRIO'),
  placaAmbulancia: placaDe('HZS', '0192', '#f0f0ec', '#17181a'),
  placaBombeiros: placaDe('HZB', '0193', '#f0f0ec', '#17181a'),
  placaHt100: placaDe('HVF', '1000', '#a5161a', '#f6f3f3'),
  placaHt1600: placaDe('HVF', '1600', '#a5161a', '#f6f3f3'),
  placaEscolar: placaDe('HVE', '0708', '#a5161a', '#f6f3f3'),
  placaCircular: placaDe('HVC', '0512', '#a5161a', '#f6f3f3'),
  placaCarreta: placaDe('HVV', '2000', '#a5161a', '#f6f3f3'),
  // lateral da carreta: raios de cor saindo de um canto, com estrelas
  festa: (g, w, h) => {
    const cores = ['#ff2d6f', '#ff8a1e', '#ffd21e', '#2fc24a', '#1ea7e8', '#5a35d6', '#d62fc0'];
    for (let k = 0; k < 21; k++) {
      const [a, b] = [k, k + 1].map((q) => (q / 21) * Math.PI);
      g.fillStyle = cores[k % 7];
      g.beginPath();
      g.moveTo(w / 2, h * 1.15);
      g.lineTo(w / 2 - Math.cos(a) * w, h * 1.15 - Math.sin(a) * w);
      g.lineTo(w / 2 - Math.cos(b) * w, h * 1.15 - Math.sin(b) * w);
      g.fill();
    }
    const r = sorte(77);
    g.fillStyle = '#ffffff';
    for (let k = 0; k < 16; k++) {
      const [x, y, t] = [r() * w, r() * h, 4 + r() * 9];
      g.beginPath();
      for (let j = 0; j < 10; j++) {
        const a = -Math.PI / 2 + (j * Math.PI) / 5;
        g.lineTo(x + Math.cos(a) * (j % 2 ? t * 0.42 : t), y + Math.sin(a) * (j % 2 ? t * 0.42 : t));
      }
      g.fill();
    }
  },
  // enfeite pintado na carroceria de madeira
  arabesco: (g, w, h) => {
    g.lineCap = 'round';
    for (const s of [1, -1]) {
      g.save();
      g.translate(w / 2, h / 2);
      g.scale(s, 1);
      g.strokeStyle = '#f2c21a';
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(14, 0);
      g.bezierCurveTo(50, -46, 92, -34, 88, -6);
      g.bezierCurveTo(84, 14, 58, 6, 66, -8);
      g.stroke();
      g.strokeStyle = '#f4f3ee';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(18, 6);
      g.bezierCurveTo(60, 44, 110, 34, 134, 4);
      g.stroke();
      g.restore();
    }
    forma(g, w, h, '#c4161c', [[0.5, 0.2], [0.55, 0.5], [0.5, 0.8], [0.45, 0.5]]);
  },
  // faixa refletiva de caminhão: vermelho e branco
  refletiva: (g, w, h) => {
    for (let k = 0; k < 4; k++) {
      g.fillStyle = k % 2 ? '#e9e7e0' : '#b5141a';
      g.fillRect((k * w) / 4, 0, w / 4, h);
    }
  },
  // tecido de banco listrado
  tecido: (g, w, h) => {
    const r = sorte(23);
    g.fillStyle = '#e4e4e4';
    g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 7) {
      g.fillStyle = x % 21 ? 'rgba(0,0,0,0.2)' : 'rgba(0,0,0,0.5)';
      g.fillRect(x, 0, 2.5, h);
    }
    for (let k = 0; k < 900; k++) {
      g.fillStyle = `rgba(0,0,0,${0.04 + r() * 0.1})`;
      g.fillRect(r() * w, r() * h, 1.5, 1.5);
    }
  },
};

let folha: THREE.CanvasTexture | null = null;

export function folhaDeFiguras(): THREE.Texture {
  if (folha) return folha;
  const c = document.createElement('canvas');
  c.width = LARGO;
  c.height = LADO;
  const g = c.getContext('2d')!;
  for (const [nome, [x, y, w, h]] of Object.entries(LUGAR) as unknown as [NomeFigura, number[]][]) {
    g.save();
    g.translate(x, y);
    if (nome !== 'liso') {
      g.beginPath();
      g.rect(0, 0, w, h);
      g.clip();
    }
    DESENHO[nome](g, w, h);
    g.restore();
  }
  folha = new THREE.CanvasTexture(c);
  folha.colorSpace = THREE.SRGBColorSpace;
  folha.anisotropy = 4;
  return folha;
}

/** Quanto o desenho do letreiro anda na folha para mostrar outra linha (1 = 101, 2 = 202, 3 = 303, 4 = 400). */
export const LETREIROS = (['linha101', 'linha202', 'linha303', 'linha400'] as const).map((n): [number, number] => [(LUGAR[n][0] - LUGAR.linha[0]) / LARGO, -(LUGAR[n][1] - LUGAR.linha[1]) / LADO]);
