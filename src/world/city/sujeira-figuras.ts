import * as THREE from 'three';

/**
 * As figuras da rua usada (ver Sujeira.ts), desenhadas numa folha só. Medidas em casas de 128 pixels:
 * [coluna, linha, largura, altura].
 */
export const AO_LADO = 8;
export const FIGURA = {
  trinca: [0, 0, 1, 1],
  trinca2: [1, 0, 1, 1],
  remendo: [2, 0, 1, 1],
  remendo2: [3, 0, 1, 1],
  oleo: [4, 0, 1, 1],
  agua: [5, 0, 1, 1],
  bueiro: [6, 0, 1, 1],
  chiclete: [7, 0, 1, 1],
  areia: [0, 1, 1, 1],
  terra: [1, 1, 1, 1],
  folhas: [2, 1, 1, 1],
  papel: [3, 1, 1, 1],
  lixo: [4, 1, 1, 1],
  mato: [5, 1, 1, 1],
  pneu: [6, 1, 2, 1],
  reboco: [0, 2, 1, 1],
  reboco2: [1, 2, 1, 1],
  escorrido: [2, 2, 1, 1],
  cartazFesta: [3, 2, 1, 1],
  cartazRasgado: [4, 2, 1, 1],
  cartazOuro: [5, 2, 1, 1],
  cartazCirco: [6, 2, 1, 1],
  recadoGeladinho: [0, 3, 2, 1],
  recadoVende: [2, 3, 2, 1],
  recadoGaragem: [4, 3, 2, 1],
  recadoAluga: [6, 3, 2, 1],
  lixoNao: [0, 4, 4, 2],
  nomes: [4, 4, 2, 2],
  buraco: [6, 4, 2, 2],
} as const;
export type Figura = keyof typeof FIGURA;

type G = CanvasRenderingContext2D;
type R = () => number;

const sorte = (sem: number): R => () => (sem = (sem * 16807) % 2147483647) / 2147483647;

/** Mancha de contorno torto. */
function mancha(g: G, r: R, x: number, y: number, a: number, b: number, torta = 0.25, n = 18): void {
  g.beginPath();
  for (let i = 0; i <= n; i++) {
    const t = ((i % n) / n) * 6.283;
    if (i === n) {
      g.closePath();
      break;
    }
    const k = 1 - torta + r() * torta;
    if (i) g.lineTo(x + Math.cos(t) * a * k, y + Math.sin(t) * b * k);
    else g.moveTo(x + Math.cos(t) * a * k, y + Math.sin(t) * b * k);
  }
}

function graos(g: G, r: R, n: number, w: number, h: number, cores: string[], t: number): void {
  for (let i = 0; i < n; i++) {
    g.fillStyle = cores[Math.floor(r() * cores.length)];
    g.fillRect(r() * w, r() * h, t * (0.5 + r()), t * (0.5 + r()));
  }
}

function trinca(g: G, r: R, x: number, y: number, a: number, passos: number, w: number): void {
  for (let i = 0; i < passos && w > 0.4; i++) {
    const [x1, y1] = [x + Math.cos(a) * 7, y + Math.sin(a) * 7];
    if (x1 < 5 || x1 > 123 || y1 < 5 || y1 > 123) return;
    g.strokeStyle = 'rgba(18,17,16,0.8)';
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x1, y1);
    g.stroke();
    g.strokeStyle = 'rgba(170,165,155,0.25)';
    g.lineWidth = w * 0.6;
    g.beginPath();
    g.moveTo(x + 1.4, y + 1.4);
    g.lineTo(x1 + 1.4, y1 + 1.4);
    g.stroke();
    if (r() < 0.24) trinca(g, r, x1, y1, a + (r() < 0.5 ? -1 : 1) * (0.6 + r() * 0.8), passos - i - 2, w * 0.7);
    [x, y] = [x1, y1];
    a += (r() - 0.5) * 1.1;
    w *= 0.985;
  }
}

/** Areia ou terra juntada: cheia no meio, rala nas beiras. */
function monte(g: G, r: R, cores: string[]): void {
  for (let i = 0; i < 3400; i++) {
    const t = r() * 6.283;
    const q = Math.pow(r(), 0.62);
    const [x, y] = [64 + Math.cos(t) * q * 60, 64 + Math.sin(t) * q * 58 * (0.8 + 0.2 * Math.sin(t * 5))];
    g.globalAlpha = Math.min(1, (1.05 - q) * 1.5);
    g.fillStyle = cores[i % cores.length];
    const s = 1.4 + r() * 2.6;
    g.fillRect(x, y, s, s);
  }
  g.globalAlpha = 1;
}

/** Buraco no reboco com o tijolo aparecendo. */
function reboco(g: G, r: R, a: number, b: number): void {
  g.save();
  g.fillStyle = '#8f8880';
  mancha(g, r, 64, 64, a + 5, b + 5, 0.28, 26);
  g.fill();
  mancha(g, r, 64, 64, a, b, 0.3, 26);
  g.clip();
  g.fillStyle = '#a7a096';
  g.fillRect(0, 0, 128, 128);
  for (let y = 0, l = 0; y < 128; y += 15, l++) {
    for (let x = (l % 2) * -18; x < 128; x += 37) {
      const k = 0.85 + r() * 0.3;
      g.fillStyle = `rgb(${168 * k},${88 * k},${58 * k})`;
      g.fillRect(x, y, 34, 12.5);
      g.fillStyle = 'rgba(0,0,0,0.28)';
      g.fillRect(x, y, 34, 2);
    }
  }
  graos(g, r, 260, 128, 128, ['rgba(60,40,30,0.3)', 'rgba(230,215,195,0.25)'], 3);
  g.restore();
}

function escreve(g: G, t: string, x: number, y: number, tam: number, cor: string, larg = 999, fonte = 'Impact, "Arial Narrow", sans-serif'): void {
  g.font = `${tam}px ${fonte}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = cor;
  g.fillText(t, x, y, larg);
}

/** Papel colado: fundo, texto e o amarrotado por cima. */
function cartaz(g: G, r: R, fundo: string, linhas: [string, number, number, string][], rasga = 0): void {
  g.save();
  g.beginPath();
  // beiras tortas; rasgado, falta um pedaço
  g.moveTo(6 + r() * 3, 4 + r() * 3);
  if (rasga) for (let x = 40; x < 122; x += 9) g.lineTo(x, 4 + (x - 40) * rasga + r() * 12);
  else g.lineTo(122 - r() * 3, 4 + r() * 3);
  g.lineTo(121 - r() * 4, 123 - r() * 3);
  if (rasga) for (let x = 110; x > 14; x -= 9) g.lineTo(x, 122 - r() * 16);
  g.lineTo(6 + r() * 4, 122 - r() * 4);
  g.closePath();
  g.fillStyle = fundo;
  g.fill();
  g.clip();
  for (const [t, y, tam, c] of linhas) escreve(g, t, 64, y, tam, c, 108);
  for (let i = 0; i < 16; i++) {
    g.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,0.28)' : 'rgba(0,0,0,0.16)';
    g.lineWidth = 1 + r() * 2;
    g.beginPath();
    const [x, y] = [r() * 128, r() * 128];
    g.moveTo(x, y);
    g.lineTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 60);
    g.stroke();
  }
  g.fillStyle = 'rgba(120,95,50,0.16)';
  g.fillRect(0, 0, 128, 128);
  g.restore();
}

/** Recado pintado à mão num fundo caiado. */
function recado(g: G, r: R, l1: string, l2: string, fundo: string, c1: string, c2: string): void {
  g.fillStyle = fundo;
  g.beginPath();
  for (let x = 4; x <= 252; x += 8) g.lineTo(x, 7 + r() * 4);
  for (let x = 252; x >= 4; x -= 8) g.lineTo(x, 121 - r() * 4);
  g.fill();
  g.save();
  g.translate(128, 64);
  g.rotate(-0.025);
  const f = '"Comic Sans MS", "Chalkboard SE", "Trebuchet MS", sans-serif';
  escreve(g, l1, 0, -24, 44, c1, 228, `bold ${f}`.replace('bold ', ''));
  escreve(g, l2, 0, 27, 34, c2, 228, f);
  g.restore();
  // tinta já gasta
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 500; i++) {
    g.fillStyle = `rgba(0,0,0,${r() * 0.5})`;
    g.fillRect(r() * 256, r() * 128, 1 + r() * 4, 1 + r() * 3);
  }
  g.globalCompositeOperation = 'source-over';
}

const DESENHO: Record<Figura, (g: G, r: R) => void> = {
  trinca: (g, r) => {
    for (const a of [0.3, 2.4, 4.4]) trinca(g, r, 64, 64, a + r(), 14, 2.4);
  },
  trinca2: (g, r) => {
    // pele de jacaré: as rachaduras se fecham em gomos
    const p: [number, number][][] = [];
    for (let j = 0; j < 7; j++) p.push(Array.from({ length: 7 }, (_, i) => [14 + i * 16.5 + (r() - 0.5) * 12, 14 + j * 16.5 + (r() - 0.5) * 12]));
    g.fillStyle = 'rgba(40,38,36,0.28)';
    mancha(g, r, 64, 64, 56, 52);
    g.fill();
    g.strokeStyle = 'rgba(16,15,14,0.75)';
    for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) {
      if (Math.hypot(i - 3, j - 3) > 3.2) continue;
      for (const [a, b] of [[1, 0], [0, 1]]) {
        const q = p[j + b]?.[i + a];
        if (!q || Math.hypot(i + a - 3, j + b - 3) > 3.4 || r() < 0.12) continue;
        g.lineWidth = 0.9 + r() * 1.3;
        g.beginPath();
        g.moveTo(...p[j][i]);
        g.lineTo(...q);
        g.stroke();
      }
    }
  },
  remendo: (g, r) => {
    g.fillStyle = 'rgba(12,12,13,0.95)';
    g.fillRect(5, 6, 118, 116);
    g.fillStyle = '#212124';
    g.fillRect(8, 9, 112, 110);
    g.save();
    g.beginPath();
    g.rect(8, 9, 112, 110);
    g.clip();
    graos(g, r, 2600, 128, 128, ['#29292c', '#19191b', '#323235', '#212123'], 2);
    g.restore();
  },
  remendo2: (g, r) => {
    g.fillStyle = 'rgba(14,14,15,0.9)';
    mancha(g, r, 64, 64, 59, 56, 0.2);
    g.fill();
    g.save();
    mancha(g, r, 64, 64, 55, 52, 0.22);
    g.clip();
    g.fillStyle = '#615f5b';
    g.fillRect(0, 0, 128, 128);
    graos(g, r, 2400, 128, 128, ['#6e6b66', '#53514e', '#7b776f', '#5c5a56'], 2.4);
    g.restore();
  },
  oleo: (g, r) => {
    for (let i = 0; i < 9; i++) {
      const [x, y, q] = [64 + (r() - 0.5) * 50, 64 + (r() - 0.5) * 50, 12 + r() * 24];
      const d = g.createRadialGradient(x, y, 0, x, y, q);
      d.addColorStop(0, 'rgba(10,9,8,0.62)');
      d.addColorStop(0.7, 'rgba(14,12,10,0.4)');
      d.addColorStop(1, 'rgba(14,12,10,0)');
      g.fillStyle = d;
      g.fillRect(0, 0, 128, 128);
    }
    for (let i = 0; i < 26; i++) {
      g.fillStyle = 'rgba(12,10,9,0.5)';
      g.beginPath();
      g.arc(64 + (r() - 0.5) * 112, 64 + (r() - 0.5) * 112, 0.8 + r() * 2.6, 0, 7);
      g.fill();
    }
  },
  agua: (g, r) => {
    g.fillStyle = 'rgba(30,32,36,0.42)';
    mancha(g, r, 64, 64, 60, 56, 0.3, 14);
    g.fill();
    g.fillStyle = 'rgba(120,140,160,0.3)';
    mancha(g, r, 62, 62, 42, 36, 0.3, 14);
    g.fill();
  },
  bueiro: (g) => {
    g.fillStyle = '#8d8a83';
    g.beginPath();
    g.arc(64, 64, 62, 0, 7);
    g.fill();
    g.fillStyle = '#33312e';
    g.beginPath();
    g.arc(64, 64, 52, 0, 7);
    g.fill();
    g.save();
    g.clip();
    for (let y = 8; y < 128; y += 14) for (let x = (((y - 8) / 14) % 2) * 7; x < 128; x += 14) {
      g.fillStyle = '#4e4a45';
      g.fillRect(x, y, 9, 9);
      g.fillStyle = '#6a655e';
      g.fillRect(x, y, 9, 2);
    }
    g.fillStyle = '#33312e';
    g.fillRect(28, 52, 72, 25);
    g.restore();
    escreve(g, 'ESGOTO', 64, 65, 21, '#7a756d', 66);
  },
  chiclete: (g, r) => {
    for (let i = 0; i < 24; i++) {
      g.fillStyle = `rgba(${30 + r() * 30},${28 + r() * 26},${28 + r() * 24},0.55)`;
      g.beginPath();
      g.ellipse(8 + r() * 112, 8 + r() * 112, 1.5 + r() * 3, 1.2 + r() * 2.4, r() * 3, 0, 7);
      g.fill();
    }
  },
  areia: (g, r) => monte(g, r, ['#e3cf9f', '#d6bf8a', '#efdcaf', '#cbb27a']),
  terra: (g, r) => monte(g, r, ['#a77a52', '#986c46', '#b48660', '#8e6440']),
  folhas: (g, r) => {
    for (let i = 0; i < 60; i++) {
      const q = Math.sqrt(r()) * 56;
      const t = r() * 6.283;
      g.save();
      g.translate(64 + Math.cos(t) * q, 64 + Math.sin(t) * q);
      g.rotate(r() * 6.283);
      g.fillStyle = ['#8a5a2a', '#a7742f', '#6f4a22', '#b98f3c', '#7a7a34', '#93401f'][i % 6];
      g.beginPath();
      g.ellipse(0, 0, 3.4 + r() * 3, 1.6 + r() * 1.4, 0, 0, 7);
      g.fill();
      g.strokeStyle = 'rgba(40,25,12,0.6)';
      g.lineWidth = 0.7;
      g.beginPath();
      g.moveTo(-5, 0);
      g.lineTo(6, 0);
      g.stroke();
      g.restore();
    }
  },
  papel: (g, r) => {
    // folheto, bilhete e canhoto: papel amassado com umas linhas
    for (const [x, y, w, h, c] of [[34, 38, 30, 40, '#e9e5da'], [88, 74, 26, 18, '#f0d9a0'], [44, 98, 18, 12, '#d7e3ea'], [96, 28, 14, 20, '#efe9e2']] as const) {
      g.save();
      g.translate(x, y);
      g.rotate(r() * 6.283);
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.fillRect(-w / 2 + 2, -h / 2 + 2, w, h);
      g.fillStyle = c;
      g.beginPath();
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.lineTo((a * w) / 2 + (r() - 0.5) * 5, (b * h) / 2 + (r() - 0.5) * 5);
      g.fill();
      g.fillStyle = 'rgba(60,55,60,0.5)';
      for (let k = -h / 2 + 5; k < h / 2 - 3; k += 4) g.fillRect(-w / 2 + 4, k, (w - 8) * (0.5 + r() * 0.5), 1.2);
      g.restore();
    }
  },
  lixo: (g, r) => {
    const sombra = () => {
      g.shadowColor = 'rgba(0,0,0,0.5)';
      g.shadowOffsetX = g.shadowOffsetY = 2;
      g.shadowBlur = 3;
    };
    sombra();
    // sacola, latinha, garrafa, copo e canudo
    g.fillStyle = 'rgba(236,238,240,0.92)';
    mancha(g, r, 40, 44, 27, 21, 0.45, 12);
    g.fill();
    g.save();
    g.translate(90, 40);
    g.rotate(0.7);
    g.fillStyle = '#b3232a';
    g.fillRect(-6, -11, 12, 22);
    g.fillStyle = '#c9ccd0';
    g.fillRect(-6, -13, 12, 3);
    g.fillRect(-6, 10, 12, 3);
    g.restore();
    g.save();
    g.translate(80, 92);
    g.rotate(-0.5);
    g.fillStyle = 'rgba(92,140,96,0.85)';
    g.fillRect(-24, -7, 34, 14);
    g.fillRect(10, -3, 12, 6);
    g.fillStyle = '#e8dcb8';
    g.fillRect(-16, -7, 13, 14);
    g.restore();
    g.fillStyle = '#e8e4da';
    g.beginPath();
    g.moveTo(26, 86);
    g.lineTo(44, 82);
    g.lineTo(47, 104);
    g.lineTo(33, 106);
    g.fill();
    g.shadowColor = 'transparent';
    g.strokeStyle = '#d64545';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(56, 66);
    g.lineTo(72, 58);
    g.stroke();
  },
  mato: (g, r) => {
    for (let i = 0; i < 170; i++) {
      const x = 8 + r() * 112;
      const y = 64 + (r() - 0.5) * 30;
      g.strokeStyle = ['#5c7a34', '#6f8f3e', '#48642a', '#8aa04a'][i % 4];
      g.lineWidth = 1.4 + r() * 1.4;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + (r() - 0.5) * 16, y + (r() - 0.5) * 34, x + (r() - 0.5) * 26, y + (r() - 0.5) * 56);
      g.stroke();
    }
  },
  pneu: (g, r) => {
    for (const y of [34, 94]) {
      for (let x = 0; x < 256; x += 3) {
        const a = Math.sin((x / 256) * Math.PI) * 0.42 * (0.7 + r() * 0.3);
        g.fillStyle = `rgba(12,12,12,${a})`;
        g.fillRect(x, y - 9 + Math.sin(x / 60) * 3, 3, 18);
        g.fillStyle = `rgba(90,88,84,${a * 0.5})`;
        g.fillRect(x, y - 2 + Math.sin(x / 60) * 3, 2, 2);
      }
    }
  },
  reboco: (g, r) => reboco(g, r, 56, 44),
  reboco2: (g, r) => reboco(g, r, 42, 56),
  escorrido: (g, r) => {
    for (let i = 0; i < 26; i++) {
      const [x, w, h] = [r() * 118, 2 + r() * 9, 30 + r() * 92];
      const d = g.createLinearGradient(0, 0, 0, h);
      d.addColorStop(0, `rgba(38,36,28,${0.3 + r() * 0.3})`);
      d.addColorStop(1, 'rgba(38,36,28,0)');
      g.fillStyle = d;
      g.fillRect(x, 0, w, h);
    }
  },
  cartazFesta: (g, r) => cartaz(g, r, '#ffd21f', [['GRANDE', 18, 18, '#111'], ['FORRÓ', 42, 36, '#c4161c'], ['DO POVO', 70, 24, '#111'], ['SÁBADO 22H', 94, 17, '#1b3f8b'], ['DAMA NÃO PAGA', 112, 13, '#111']]),
  cartazRasgado: (g, r) => cartaz(g, r, '#e46a9b', [['BAILE DA', 58, 22, '#fff'], ['SAUDADE', 82, 28, '#fff36b'], ['CLUBE OPERÁRIO', 106, 14, '#fff']], 0.42),
  cartazOuro: (g, r) => cartaz(g, r, '#f1ede2', [['COMPRO', 26, 30, '#111'], ['OURO', 62, 44, '#b98a00'], ['PAGO NA HORA', 94, 17, '#c4161c'], ['FALAR C/ NILTON', 112, 12, '#111']]),
  cartazCirco: (g, r) => cartaz(g, r, '#2b62b5', [['CIRCO', 26, 34, '#ffd21f'], ['ESTRELA', 58, 30, '#fff'], ['DO SERTÃO', 84, 21, '#ff9d3b'], ['ÚLTIMOS DIAS', 108, 16, '#fff']]),
  recadoGeladinho: (g, r) => recado(g, r, 'DINDIM R$ 0,25', 'coco, manga e cajá', '#e8e6de', '#1d5fae', '#b3262c'),
  recadoVende: (g, r) => recado(g, r, 'VENDE-SE', 'tratar na casa ao lado', '#ece4cf', '#b3262c', '#2b2b2b'),
  recadoGaragem: (g, r) => recado(g, r, 'NÃO ESTACIONE', 'garagem 24 horas', '#e9e7df', '#1f1f1f', '#b3262c'),
  recadoAluga: (g, r) => recado(g, r, 'ALUGA-SE', 'quarto p/ temporada', '#e4eef0', '#0f6f7d', '#2b2b2b'),
  lixoNao: (g, r) => {
    g.fillStyle = '#e9e6dc';
    g.beginPath();
    for (let x = 6; x <= 506; x += 12) g.lineTo(x, 12 + r() * 8);
    for (let x = 506; x >= 6; x -= 12) g.lineTo(x, 246 - r() * 9);
    g.fill();
    const f = '"Comic Sans MS", "Chalkboard SE", "Trebuchet MS", sans-serif';
    g.save();
    g.translate(256, 128);
    g.rotate(-0.02);
    escreve(g, 'NÃO JOGUE LIXO', 0, -62, 66, '#b3262c', 470, f);
    escreve(g, 'aqui não é lixeira!!', 0, 6, 44, '#1f2a44', 470, f);
    escreve(g, 'ass: OS MORADORES', 0, 66, 36, '#1f2a44', 470, f);
    g.restore();
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 1500; i++) {
      g.fillStyle = `rgba(0,0,0,${r() * 0.45})`;
      g.fillRect(r() * 512, r() * 256, 1 + r() * 5, 1 + r() * 4);
    }
    g.globalCompositeOperation = 'source-over';
  },
  nomes: (g, r) => {
    // remendo de cimento liso, riscado com o dedo ainda mole
    g.fillStyle = 'rgba(70,64,56,0.8)';
    g.fillRect(3, 3, 250, 250);
    g.fillStyle = '#b3aea3';
    g.fillRect(6, 6, 244, 244);
    graos(g, r, 3000, 256, 256, ['#bbb6ab', '#a9a499', '#b0ab9f', '#c1bcb1'], 2.2);
    const f = '"Comic Sans MS", "Chalkboard SE", "Trebuchet MS", sans-serif';
    const risca = (t: string, x: number, y: number, tam: number) => {
      escreve(g, t, x + 2.2, y + 2.4, tam, 'rgba(255,252,240,0.65)', 230, f);
      escreve(g, t, x, y, tam, 'rgba(52,48,42,0.9)', 230, f);
    };
    risca('JÚNIOR', 128, 56, 52);
    risca('+ PATRÍCIA', 128, 112, 44);
    risca('12-06-98', 100, 164, 34);
    // coração e a mão de quem escreveu
    for (const [c, o] of [['rgba(255,252,240,0.65)', 2], ['rgba(52,48,42,0.9)', 0]] as const) {
      g.strokeStyle = c;
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(206 + o, 186 + o);
      g.bezierCurveTo(170 + o, 158 + o, 186 + o, 136 + o, 206 + o, 152 + o);
      g.bezierCurveTo(226 + o, 136 + o, 242 + o, 158 + o, 206 + o, 186 + o);
      g.stroke();
    }
    g.fillStyle = 'rgba(70,64,56,0.5)';
    g.beginPath();
    g.ellipse(60, 220, 15, 17, 0, 0, 7);
    g.fill();
    for (const [x, y, a] of [[44, 200, -0.4], [54, 193, -0.12], [65, 193, 0.1], [75, 199, 0.35], [82, 218, 1.1]] as const) {
      g.beginPath();
      g.ellipse(x, y, 4, 12, a, 0, 7);
      g.fill();
    }
  },
  buraco: (g, r) => {
    g.fillStyle = 'rgba(26,25,24,0.85)';
    mancha(g, r, 128, 128, 122, 118, 0.18, 26);
    g.fill();
    g.save();
    g.fillStyle = '#6b5a45';
    mancha(g, r, 128, 128, 106, 100, 0.2, 24);
    g.fill();
    g.clip();
    graos(g, r, 900, 256, 256, ['#7d6a52', '#54463a', '#8f8272', '#46392e'], 7);
    const d = g.createRadialGradient(122, 118, 10, 128, 128, 110);
    d.addColorStop(0, 'rgba(8,7,6,0.92)');
    d.addColorStop(0.6, 'rgba(12,10,8,0.62)');
    d.addColorStop(1, 'rgba(12,10,8,0)');
    g.fillStyle = d;
    g.fillRect(0, 0, 256, 256);
    // beira de cima iluminada
    g.restore();
    for (let i = 0; i < 40; i++) {
      const t = r() * 6.283;
      g.fillStyle = ['#59574f', '#3a3937', '#77736a'][i % 3];
      g.beginPath();
      g.arc(128 + Math.cos(t) * 116, 128 + Math.sin(t) * 112, 2 + r() * 5, 0, 7);
      g.fill();
    }
  },
};

let pronta: THREE.CanvasTexture | null = null;
export function folha(): THREE.CanvasTexture {
  if (pronta) return pronta;
  const c = document.createElement('canvas');
  c.width = c.height = AO_LADO * 128;
  const g = c.getContext('2d')!;
  (Object.keys(FIGURA) as Figura[]).forEach((n, i) => {
    const [x, y, w, h] = FIGURA[n];
    g.save();
    g.beginPath();
    g.rect(x * 128 + 1, y * 128 + 1, w * 128 - 2, h * 128 - 2);
    g.clip();
    g.translate(x * 128, y * 128);
    DESENHO[n](g, sorte(1234 + i * 977));
    g.restore();
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return (pronta = t);
}
