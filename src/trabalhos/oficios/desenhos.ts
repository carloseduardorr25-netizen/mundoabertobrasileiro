/** Desenhos das telas dos ofícios, numa folha de 100 × 100 (menos onde diz outra medida). */
type G = CanvasRenderingContext2D;
const TINTA = '#2a2420';
const disco = (g: G, x: number, y: number, r: number, c: string) => {
  g.fillStyle = c;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
};
const caixa = (g: G, x: number, y: number, w: number, h: number, c: string, r = 4) => {
  g.fillStyle = c;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
};
const risco = (g: G, c: string, l: number, ...p: [number, number][]) => {
  g.strokeStyle = c;
  g.lineWidth = l;
  g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
};
const poli = (g: G, c: string, ...p: [number, number][]) => {
  g.fillStyle = c;
  g.beginPath();
  p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
};

/** Bico de bomba da cor do combustível. */
export const bico = (cor: string) => (g: G) => {
  risco(g, '#1c1d1f', 9, [78, 96], [84, 70], [70, 46]);
  poli(g, '#1c1d1f', [40, 26], [76, 40], [70, 60], [36, 44]);
  poli(g, cor, [42, 22], [70, 33], [66, 44], [38, 34]);
  risco(g, '#9aa0a4', 8, [38, 32], [16, 40], [10, 58]);
  risco(g, '#1c1d1f', 4, [44, 46], [46, 64], [66, 62]);
};

export const PECAS: Record<string, (g: G) => void> = {
  vela: (g) => { caixa(g, 42, 6, 16, 14, '#c9ced2'); caixa(g, 38, 18, 24, 30, '#f7f4ea'); caixa(g, 30, 46, 40, 14, '#9aa0a4'); caixa(g, 38, 58, 24, 24, '#c9ced2', 1); for (let y = 62; y < 82; y += 5) risco(g, '#8a9094', 2, [38, y], [62, y + 2]); risco(g, '#6d7478', 4, [50, 82], [50, 88]); risco(g, '#6d7478', 4, [60, 82], [60, 94], [50, 94]); },
  correia: (g) => { g.strokeStyle = '#1d1f22'; g.lineWidth = 11; g.beginPath(); g.ellipse(50, 50, 38, 24, -0.4, 0, 7); g.stroke(); g.strokeStyle = '#5a5f63'; g.lineWidth = 2; g.setLineDash([4, 4]); g.stroke(); g.setLineDash([]); },
  oleo: (g) => { caixa(g, 22, 26, 56, 66, '#c8261c', 8); caixa(g, 34, 10, 20, 18, '#1d1f22', 3); caixa(g, 28, 46, 44, 26, '#f7d23c', 3); disco(g, 50, 60, 8, '#5a3a12'); poli(g, '#5a3a12', [43, 57], [57, 57], [50, 46]); },
  agua: (g) => { caixa(g, 22, 26, 56, 66, '#5fb8d8', 8); caixa(g, 34, 10, 20, 18, '#f7f4ea', 3); caixa(g, 28, 46, 44, 26, '#f7f4ea', 3); disco(g, 50, 61, 8, '#2f7fb8'); poli(g, '#2f7fb8', [43, 58], [57, 58], [50, 46]); },
  bateria: (g) => { caixa(g, 12, 32, 76, 54, '#1d1f22', 5); caixa(g, 20, 22, 14, 12, '#c8261c', 2); caixa(g, 66, 22, 14, 12, '#3a6fb0', 2); caixa(g, 20, 48, 60, 24, '#f7d23c', 3); risco(g, TINTA, 5, [30, 54], [30, 66]); risco(g, TINTA, 5, [24, 60], [36, 60]); risco(g, TINTA, 5, [64, 60], [76, 60]); },
  filtro: (g) => { disco(g, 50, 50, 40, '#d9752b'); for (let a = 0; a < 6.28; a += 0.26) risco(g, '#f7f0dc', 3, [50 + Math.cos(a) * 20, 50 + Math.sin(a) * 20], [50 + Math.cos(a) * 34, 50 + Math.sin(a) * 34]); disco(g, 50, 50, 18, '#2a2f33'); },
  pneu: (g) => { disco(g, 50, 50, 43, '#1d1f22'); disco(g, 50, 50, 26, '#c5cacc'); disco(g, 50, 50, 9, '#6f7579'); for (let i = 0; i < 4; i++) disco(g, 50 + Math.cos(i * 1.57) * 16, 50 + Math.sin(i * 1.57) * 16, 3.4, '#4a5054'); },
  freio: (g) => { g.strokeStyle = '#4a5054'; g.lineWidth = 22; g.beginPath(); g.arc(50, 78, 42, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); g.strokeStyle = '#c69a63'; g.lineWidth = 9; g.beginPath(); g.arc(50, 78, 49, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); disco(g, 30, 44, 4, '#c9ced2'); disco(g, 70, 44, 4, '#c9ced2'); },
};

/** O cofre do motor visto de cima (420 × 260). */
export function motor(g: G, ruim: string): void {
  const f = g.createLinearGradient(0, 0, 0, 260);
  f.addColorStop(0, '#39424a');
  f.addColorStop(1, '#20262b');
  g.fillStyle = f;
  g.fillRect(0, 0, 420, 260);
  g.strokeStyle = '#59646d';
  g.lineWidth = 12;
  g.strokeRect(6, 6, 408, 248);
  // radiador
  caixa(g, 86, 208, 248, 34, '#15181a', 4);
  for (let x = 92; x < 330; x += 7) risco(g, '#4b545a', 2, [x, 212], [x, 238]);
  caixa(g, 192, 196, 34, 16, ruim === 'agua' ? '#b9b3a4' : '#5fb8d8', 5);
  if (ruim === 'agua') for (let i = 0; i < 3; i++) { g.strokeStyle = 'rgba(230,230,230,.7)'; g.lineWidth = 5; g.beginPath(); g.arc(198 + i * 12, 176 - i * 9, 8, 0.4, 3.4); g.stroke(); }
  // bateria
  caixa(g, 34, 34, 82, 58, '#1b1d20', 5);
  caixa(g, 44, 50, 62, 26, '#f2c12e', 3);
  for (const [x, c] of [[46, '#c8261c'], [92, '#3a6fb0']] as const) {
    disco(g, x + 4, 40, 8, c);
    if (ruim === 'bateria') for (let i = 0; i < 9; i++) disco(g, x - 4 + ((i * 5) % 18), 33 + ((i * 7) % 15), 3.4, '#e6f0e4');
  }
  risco(g, '#c8261c', 5, [50, 40], [70, 16], [160, 22], [168, 60]);
  // bloco com a tampa e as velas
  caixa(g, 134, 56, 172, 118, '#6d767c', 8);
  caixa(g, 146, 68, 148, 44, '#2f5f8a', 6);
  g.fillStyle = '#dfe6ea';
  g.font = 'bold 17px Arial';
  g.textAlign = 'center';
  g.fillText('MOTOR 1.6', 220, 96);
  for (let i = 0; i < 4; i++) {
    const x = 160 + i * 36;
    const r = ruim === 'vela' && i === 1;
    risco(g, '#111315', 5, [x, 136], [x + 6, 122], [212, 116]);
    caixa(g, x - 6, 130, 12, 24, r ? '#141414' : '#f2efe4', 3);
    if (r) for (let k = 0; k < 6; k++) disco(g, x - 7 + k * 3, 128 + ((k * 7) % 16), 3, '#2b2320');
  }
  // vareta e tampa do óleo
  disco(g, 158, 90, 11, '#f2c12e');
  risco(g, ruim === 'oleo' ? '#8d3a22' : '#f2c12e', 5, [126, 166], [112, 184]);
  g.strokeStyle = '#f2c12e';
  g.lineWidth = 5;
  g.beginPath();
  g.arc(107, 190, 8, 0, 7);
  g.stroke();
  // polias e correia
  disco(g, 344, 98, 21, '#9aa3a8');
  disco(g, 344, 162, 27, '#9aa3a8');
  g.strokeStyle = '#14161a';
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(323, 98);
  g.arc(344, 98, 21, Math.PI, 0);
  g.lineTo(371, 162);
  g.arc(344, 162, 27, 0, Math.PI);
  g.closePath();
  g.stroke();
  if (ruim === 'correia') for (const [x, y] of [[368, 118], [320, 124], [370, 138]]) risco(g, '#e8e0d0', 3, [x - 6, y], [x - 1, y + 4], [x + 3, y - 2], [x + 7, y + 3]);
  // filtro de ar
  disco(g, 340, 44, 27, ruim === 'filtro' ? '#6b5434' : '#d9752b');
  disco(g, 340, 44, 13, '#23282c');
  if (ruim === 'filtro') for (let i = 0; i < 18; i++) disco(g, 340 + Math.cos(i * 2.4) * (15 + (i % 3) * 5), 44 + Math.sin(i * 2.4) * (15 + (i % 3) * 5), 3, '#8f7a56');
}

/** Lateral de um carro (640 × 230) da cor dada. */
const LATA: [number, number][] = [[24, 150], [30, 118], [96, 104], [168, 52], [398, 48], [482, 100], [596, 112], [618, 134], [616, 168], [30, 170]];
export function lateral(g: G, cor: string): void {
  g.fillStyle = '#b9c0bf';
  g.fillRect(0, 0, 640, 230);
  g.fillStyle = '#8d9492';
  g.fillRect(0, 186, 640, 44);
  poli(g, cor, ...LATA);
  g.fillStyle = 'rgba(255,255,255,.14)';
  g.fillRect(34, 118, 576, 9);
}
export function vidrosERodas(g: G): void {
  poli(g, '#2b3a42', [122, 102], [178, 62], [272, 60], [272, 102]);
  poli(g, '#2b3a42', [284, 60], [392, 58], [462, 100], [284, 102]);
  risco(g, 'rgba(0,0,0,.4)', 2, [278, 58], [278, 168]);
  risco(g, 'rgba(0,0,0,.4)', 2, [476, 104], [452, 168]);
  caixa(g, 296, 116, 26, 6, '#d9dde0', 3);
  caixa(g, 598, 118, 18, 16, '#f7e9b0', 3);
  caixa(g, 24, 122, 12, 18, '#c8261c', 2);
  for (const x of [136, 520]) disco(g, x, 170, 42, '#15171a'), disco(g, x, 170, 24, '#b9bfc2'), disco(g, x, 170, 7, '#6f7579');
}
/** O ponto está na lata (e não no vidro, na roda ou no fundo)? */
export function naLata(x: number, y: number): boolean {
  let d = false;
  for (let i = 0, j = LATA.length - 1; i < LATA.length; j = i++) if (LATA[i][1] > y !== LATA[j][1] > y && x < ((LATA[j][0] - LATA[i][0]) * (y - LATA[i][1])) / (LATA[j][1] - LATA[i][1]) + LATA[i][0]) d = !d;
  return d && Math.hypot(x - 136, y - 170) > 46 && Math.hypot(x - 520, y - 170) > 46 && !(y < 103 && y > 58 && x > 150 && x < 440);
}
/** Arranhões e ferrugem para lixar. */
export function arranhoes(g: G): void {
  for (let i = 0; i < 70; i++) {
    const x = 30 + ((i * 83) % 580);
    const y = 50 + ((i * 47) % 120);
    if (!naLata(x, y)) continue;
    risco(g, i % 3 ? 'rgba(240,240,236,.85)' : 'rgba(120,64,34,.9)', i % 3 ? 2.4 : 6, [x, y], [x + 22 - (i % 5) * 9, y + 9 - (i % 4) * 6]);
  }
  g.globalAlpha = 0.34;
  g.fillStyle = '#5a4a38';
  g.fillRect(0, 0, 640, 230);
  g.globalAlpha = 1;
}

/** Para-brisa por dentro da moldura (640 × 230), e a sujeira dele. */
export function parabrisa(g: G): void {
  g.fillStyle = '#23272a';
  g.fillRect(0, 0, 640, 230);
  const c = g.createLinearGradient(0, 0, 0, 220);
  c.addColorStop(0, '#7fb6d8');
  c.addColorStop(1, '#d8e6e4');
  poli(g, '#7fb6d8', [70, 14], [570, 14], [628, 216], [12, 216]);
  g.fillStyle = c;
  g.beginPath();
  g.moveTo(70, 14);
  g.lineTo(570, 14);
  g.lineTo(628, 216);
  g.lineTo(12, 216);
  g.fill();
  caixa(g, 292, 14, 56, 18, '#23272a', 5);
  risco(g, 'rgba(255,255,255,.35)', 16, [160, 40], [96, 190]);
}
export function sujeira(g: G): void {
  poli(g, 'rgba(142,116,82,.62)', [70, 14], [570, 14], [628, 216], [12, 216]);
  for (let i = 0; i < 60; i++) disco(g, 60 + ((i * 97) % 530), 24 + ((i * 53) % 184), 3 + (i % 5), i % 7 ? 'rgba(92,70,44,.75)' : 'rgba(238,238,226,.95)');
}

/** O que sai de cada fábrica (meio em 0, uns 80 de largura). `ruim`: 1 manchado, 2 rasgado ou trincado, 3 torto. */
export function produto(g: G, fabrica: number, k: number, ruim: number): void {
  g.save();
  if (ruim === 3) g.transform(1, 0.42, -0.28, 0.72, 0, 8);
  const c = ['#e85a3a', '#f2c12e', '#3aa6a0', '#5c79c8'][k % 4];
  switch (fabrica) {
    case 83:
      caixa(g, -38, -22, 76, 44, c, 20);
      for (let x = -26; x < 30; x += 13) caixa(g, x, -22, 6, 44, '#f7f0dc', 1);
      risco(g, '#f7f0dc', 4, [-38, 0], [-46, 0]);
      risco(g, '#f7f0dc', 4, [38, 0], [46, 0]);
      break;
    case 84:
      caixa(g, -26, -36, 52, 72, '#d9a441', 7);
      caixa(g, -26, -36, 52, 10, '#8a4a1c', 3);
      caixa(g, -20, -16, 40, 40, '#f7f0dc', 4);
      g.strokeStyle = '#c98f52';
      g.lineWidth = 10;
      g.beginPath();
      g.arc(0, 0, 9, 0.4, 3.9);
      g.stroke();
      break;
    case 85:
      poli(g, c, [-38, 14], [-34, -20], [-12, -20], [2, -4], [30, 2], [40, 14]);
      caixa(g, -40, 14, 82, 9, '#f7f4ea', 3);
      risco(g, '#f7f4ea', 3, [-8, -14], [4, -10]);
      risco(g, '#f7f4ea', 3, [-2, -7], [10, -4]);
      break;
    case 87:
      caixa(g, -36, -28, 72, 56, '#8fb7c9', 3);
      for (let i = 0; i < 14; i++) caixa(g, -34 + ((i * 19) % 58), -26 + ((i * 13) % 42), 14, 10, ['#d8e6ec', '#5f9fbd', '#7fcf9a', '#e8e0d0'][i % 4], 2);
      risco(g, '#23282c', 3, [-14, -28], [-14, 28]);
      risco(g, '#23282c', 3, [14, -28], [14, 28]);
      break;
    case 88:
      for (const x of [-22, 0, 22]) caixa(g, x - 8, -14, 16, 44, '#5a2d12', 4), caixa(g, x - 4, -34, 8, 22, '#5a2d12', 2), caixa(g, x - 5, -38, 10, 6, '#f2c12e', 1), caixa(g, x - 8, 0, 16, 16, '#f7f0dc', 0);
      break;
    default:
      caixa(g, -36, -28, 72, 56, '#c69a63', 3);
      caixa(g, -6, -28, 12, 56, '#e0c08c', 0);
      caixa(g, 10, 4, 22, 16, '#f7f4ea', 1);
  }
  if (ruim === 1) for (const [x, y, r] of [[-12, -6, 14], [6, 6, 11], [-2, 12, 9]]) disco(g, x, y, r, 'rgba(38,24,16,.82)');
  if (ruim === 2) {
    poli(g, '#2d3133', [40, -40], [4, -14], [16, -8], [-10, 10], [8, 10], [-6, 34], [30, 6], [18, 2], [44, -16]);
  }
  g.restore();
}

/** Coisas de obra. */
export const OBRA: Record<string, (g: G) => void> = {
  areia: (g) => { poli(g, '#d8b878', [8, 84], [34, 34], [54, 26], [76, 46], [94, 84]); for (let i = 0; i < 24; i++) disco(g, 24 + ((i * 17) % 56), 50 + ((i * 11) % 32), 1.6, '#a88a50'); },
  cimento: (g) => { caixa(g, 18, 18, 64, 70, '#b9b3a4', 7); caixa(g, 18, 40, 64, 24, '#2c63b8', 0); g.fillStyle = '#fff'; g.font = 'bold 13px Arial'; g.textAlign = 'center'; g.fillText('CIMENTO', 50, 57); },
  agua: (g) => { poli(g, '#2f8fd0', [22, 30], [78, 30], [70, 88], [30, 88]); g.fillStyle = '#8fd0f0'; g.beginPath(); g.ellipse(50, 31, 28, 8, 0, 0, 7); g.fill(); g.strokeStyle = '#5a6266'; g.lineWidth = 4; g.beginPath(); g.arc(50, 32, 27, Math.PI, 0); g.stroke(); },
};
/** Fiada de tijolos com o nível de bolha em cima. */
export function prumo(g: G): void {
  g.fillStyle = '#cfe0ea';
  g.fillRect(0, 0, 100, 100);
  for (let y = 0; y < 3; y++) for (let x = -1; x < 5; x++) caixa(g, x * 24 + (y % 2 ? 12 : 0) + 1, 52 + y * 16, 22, 14, x % 2 ? '#b5532c' : '#c4633a', 1);
  caixa(g, 8, 34, 84, 15, '#f2c12e', 3);
  caixa(g, 34, 37, 32, 9, '#bfe86a', 4);
  disco(g, 50, 41.5, 3.6, '#f4ffe0');
}
