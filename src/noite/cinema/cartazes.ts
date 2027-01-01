type G = CanvasRenderingContext2D;
const ceu = (g: G, w: number, h: number, cores: [number, string][]) => {
  const q = g.createLinearGradient(0, 0, 0, h);
  for (const [k, c] of cores) q.addColorStop(k, c);
  g.fillStyle = q;
  g.fillRect(0, 0, w, h);
};
const forma = (g: G, cor: string, pts: [number, number][]) => {
  g.fillStyle = cor;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
};
const roda = (g: G, cor: string, x: number, y: number, r: number, ry = r) => {
  g.fillStyle = cor;
  g.beginPath();
  g.ellipse(x, y, r, ry, 0, 0, 7);
  g.fill();
};
function titulo(g: G, linhas: string[], x: number, y: number, tam: number, cor: string, borda: string, fonte = '900 {}px Arial Black, Arial', larg = 1e4): void {
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  linhas.forEach((t, i) => {
    g.font = fonte.replace('{}', String(tam));
    g.strokeStyle = borda;
    g.lineWidth = tam * 0.2;
    g.strokeText(t, x, y + i * tam * 1.02, larg);
    g.fillStyle = cor;
    g.fillText(t, x, y + i * tam * 1.02, larg);
  });
}
const rodape = (g: G, w: number, h: number, t: string, cor: string) => {
  g.font = `700 ${h * 0.022}px Arial`;
  g.textAlign = 'center';
  g.fillStyle = cor;
  g.fillText(t, w / 2, h * 0.965, w * 0.92);
};

/** O delegado de costas para a explosão, e o fusquinha descendo a ladeira. */
export function cartazAcao(g: G, w: number, h: number): void {
  ceu(g, w, h, [[0, '#3a0f2a'], [0.35, '#c23a1e'], [0.62, '#f7a12b'], [1, '#2a1512']]);
  const [x, y] = [w * 0.56, h * 0.47];
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    forma(g, i % 2 ? 'rgba(255,214,90,.5)' : 'rgba(255,120,40,.5)', [[x, y], [x + Math.cos(a) * w * 1.1, y + Math.sin(a) * w * 1.1], [x + Math.cos(a + 0.14) * w * 1.1, y + Math.sin(a + 0.14) * w * 1.1]]);
  }
  roda(g, '#fff3b8', x, y, w * 0.2);
  // as casinhas da ladeira
  for (let i = 0; i < 5; i++) {
    const [a, b] = [w * (i * 0.21 - 0.04), h * (0.55 + i * 0.045)];
    g.fillStyle = ['#1d3a5a', '#5a1f3a', '#2a4a3a', '#5a3a1a', '#3a2450'][i];
    g.fillRect(a, b, w * 0.2, h);
    g.fillStyle = '#ffd36a';
    g.fillRect(a + w * 0.05, b + h * 0.035, w * 0.035, h * 0.03);
    g.fillRect(a + w * 0.115, b + h * 0.035, w * 0.035, h * 0.03);
  }
  forma(g, '#1a1416', [[0, h * 0.74], [w, h * 0.88], [w, h], [0, h]]);
  // o carro
  g.save();
  g.translate(w * 0.27, h * 0.75);
  g.rotate(0.14);
  const s = w * 0.19;
  g.fillStyle = '#e9c22f';
  g.beginPath();
  g.ellipse(0, 0, s, s * 0.34, 0, Math.PI, 0);
  g.ellipse(0, -s * 0.16, s * 0.56, s * 0.5, 0, Math.PI, 0);
  g.fill();
  forma(g, '#22364a', [[-s * 0.42, -s * 0.2], [-s * 0.3, -s * 0.52], [s * 0.26, -s * 0.52], [s * 0.42, -s * 0.2]]);
  for (const k of [-0.6, 0.6]) (roda(g, '#111', s * k, s * 0.03, s * 0.24), roda(g, '#c9c9c9', s * k, s * 0.03, s * 0.11));
  g.restore();
  // o delegado de chapéu
  const [dx, dy, d] = [w * 0.7, h * 0.9, h * 0.0042];
  const P = (l: [number, number][]) => l.map(([a, b]) => [dx + a * d, dy - b * d] as [number, number]);
  forma(g, '#120c0e', P([[-15, 0], [-13, 52], [-22, 50], [-27, 86], [-19, 104], [-7, 108], [7, 108], [19, 104], [27, 86], [22, 50], [13, 52], [16, 0], [4, 0], [0, 42], [-4, 0]]));
  roda(g, '#120c0e', dx, dy - 118 * d, 9.5 * d, 12 * d);
  roda(g, '#120c0e', dx, dy - 126 * d, 21 * d, 4 * d);
  forma(g, '#120c0e', P([[-11, 126], [-9, 140], [9, 140], [11, 126]]));
  forma(g, '#e0452e', P([[-11, 127], [-10.4, 131], [10.4, 131], [11, 127]]));
  titulo(g, ['FUGA NA', 'LADEIRA'], w / 2, h * 0.11, h * 0.088, '#ffe14a', '#5a0f12', undefined, w * 0.92);
  titulo(g, ['Delegado Trovoada não freia.'], w / 2, h * 0.265, h * 0.034, '#fff3d0', '#3a0f12', 'italic 800 {}px Arial', w * 0.9);
  rodape(g, w, h, 'ESTÚDIO CAJU FILMES · TODO MUNDO PODE VER', '#ffcf9a');
}

/** O cajueiro torto, a lua e a janela acesa. */
export function cartazTerror(g: G, w: number, h: number): void {
  ceu(g, w, h, [[0, '#05070f'], [0.5, '#14283a'], [0.8, '#2d4a4a'], [1, '#05080a']]);
  roda(g, 'rgba(214,232,214,.14)', w * 0.64, h * 0.36, w * 0.34);
  roda(g, '#e6efd6', w * 0.64, h * 0.36, w * 0.23);
  for (const [a, b, r] of [[0.56, 0.33, 0.035], [0.69, 0.4, 0.05], [0.66, 0.29, 0.025]]) roda(g, '#c2cdb0', w * a, h * b, w * r);
  const galho = (x: number, y: number, a: number, t: number, e: number) => {
    const [x2, y2] = [x + Math.cos(a) * t, y + Math.sin(a) * t];
    g.strokeStyle = '#030506';
    g.lineCap = 'round';
    g.lineWidth = e;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a + 0.5) * t * 0.5, y + Math.sin(a + 0.5) * t * 0.5, x2, y2);
    g.stroke();
    if (e > 2.5) for (const [d, k] of [[-0.55, 0.74], [0.42, 0.7], [0.05, 0.6]]) galho(x2, y2, a + d + Math.sin(x2 * 3.1) * 0.25, t * k, e * 0.62);
  };
  galho(w * 0.3, h * 0.86, -1.35, h * 0.2, w * 0.1);
  // dedos de galho por cima da casa, e dois olhos no tronco
  for (const x of [0.26, 0.355]) (roda(g, '#ff3b1e', w * x, h * 0.715, w * 0.022, w * 0.013), roda(g, '#ffe08a', w * x, h * 0.715, w * 0.008));
  forma(g, '#070b0d', [[w * 0.55, h * 0.72], [w * 0.74, h * 0.64], [w * 0.95, h * 0.72], [w * 0.95, h * 0.9], [w * 0.55, h * 0.9]]);
  g.fillStyle = '#ffc24a';
  g.fillRect(w * 0.67, h * 0.75, w * 0.13, h * 0.07);
  g.fillStyle = '#070b0d';
  g.fillRect(w * 0.73, h * 0.75, w * 0.008, h * 0.07);
  roda(g, '#070b0d', w * 0.705, h * 0.79, w * 0.016);
  g.fillRect(w * 0.688, h * 0.795, w * 0.034, h * 0.03);
  forma(g, '#030506', [[0, h * 0.86], [w * 0.5, h * 0.84], [w, h * 0.88], [w, h], [0, h]]);
  titulo(g, ['A SOMBRA DO', 'CAJUEIRO'], w / 2, h * 0.075, h * 0.07, '#d8f0c8', '#04080a', '900 {}px Georgia, serif', w * 0.94);
  titulo(g, ['Ele só quer entrar.'], w / 2, h * 0.915, h * 0.034, '#ff8a5a', '#050606', 'italic 700 {}px Georgia, serif');
  rodape(g, w, h, 'ESTÚDIO CAJU FILMES · PODE DAR MEDO', '#8fa79a');
}

/** O noivo voando na casca de banana e a cabra de véu. */
export function cartazComedia(g: G, w: number, h: number): void {
  ceu(g, w, h, [[0, '#35b6e0'], [0.7, '#bfeaf0'], [0.7, '#6fbf4a'], [1, '#3f8a34']]);
  // a igrejinha
  const [x, y] = [w * 0.5, h * 0.7];
  forma(g, '#fff8e6', [[x - w * 0.24, y], [x - w * 0.24, y - h * 0.2], [x, y - h * 0.31], [x + w * 0.24, y - h * 0.2], [x + w * 0.24, y]]);
  g.fillStyle = '#fff8e6';
  g.fillRect(x - w * 0.07, y - h * 0.4, w * 0.14, h * 0.2);
  forma(g, '#e0452e', [[x - w * 0.09, y - h * 0.4], [x, y - h * 0.47], [x + w * 0.09, y - h * 0.4]]);
  roda(g, '#c9962a', x, y - h * 0.345, w * 0.035);
  g.fillStyle = '#7a4424';
  g.fillRect(x - w * 0.055, y - h * 0.12, w * 0.11, h * 0.12);
  // o noivo de pernas para o ar
  g.save();
  g.translate(w * 0.3, h * 0.66);
  g.rotate(-1.05);
  const s = h * 0.0021;
  forma(g, '#22242c', [[-16 * s, 0], [16 * s, 0], [18 * s, 62 * s], [5 * s, 62 * s], [0, 16 * s], [-9 * s, 58 * s], [-22 * s, 52 * s]]);
  forma(g, '#22242c', [[-18 * s, 0], [-19 * s, -50 * s], [19 * s, -50 * s], [18 * s, 0]]);
  forma(g, '#ffffff', [[-7 * s, -50 * s], [7 * s, -50 * s], [0, -18 * s]]);
  forma(g, '#22242c', [[-19 * s, -48 * s], [-52 * s, -72 * s], [-48 * s, -82 * s], [-14 * s, -60 * s]]);
  forma(g, '#22242c', [[19 * s, -48 * s], [54 * s, -66 * s], [50 * s, -78 * s], [14 * s, -60 * s]]);
  roda(g, '#b07a52', 0, -68 * s, 15 * s, 18 * s);
  roda(g, '#1a1410', 0, -82 * s, 15 * s, 8 * s);
  roda(g, '#5a1a14', 0, -58 * s, 6 * s, 5 * s);
  for (const k of [-5, 5]) (roda(g, '#fff', k * s, -71 * s, 4.4 * s), roda(g, '#111', k * s, -71 * s, 1.8 * s));
  forma(g, '#e0452e', [[-8 * s, -47 * s], [8 * s, -41 * s], [8 * s, -47 * s], [-8 * s, -41 * s]]);
  g.restore();
  g.strokeStyle = '#ffd23a';
  g.lineWidth = w * 0.02;
  for (const a of [-0.9, -0.2, 0.5]) (g.beginPath(), g.moveTo(w * 0.47, h * 0.795), g.lineTo(w * 0.47 + Math.sin(a) * w * 0.07, h * 0.795 + Math.cos(a) * h * 0.028), g.stroke());
  // a cabra de véu
  const [cx, cy, c] = [w * 0.74, h * 0.79, w * 0.0022];
  roda(g, '#f4f1e8', cx, cy, 52 * c, 30 * c);
  for (const k of [-36, -18, 20, 36]) (g.fillStyle = '#e2dccb'), g.fillRect(cx + k * c, cy + 18 * c, 8 * c, 42 * c);
  roda(g, '#f4f1e8', cx - 62 * c, cy - 38 * c, 20 * c, 26 * c);
  forma(g, '#6a5a48', [[cx - 70 * c, cy - 58 * c], [cx - 84 * c, cy - 92 * c], [cx - 60 * c, cy - 62 * c]]);
  forma(g, '#6a5a48', [[cx - 54 * c, cy - 60 * c], [cx - 52 * c, cy - 94 * c], [cx - 44 * c, cy - 58 * c]]);
  forma(g, 'rgba(255,255,255,.82)', [[cx - 76 * c, cy - 66 * c], [cx - 42 * c, cy - 66 * c], [cx + 24 * c, cy + 26 * c], [cx - 20 * c, cy + 16 * c]]);
  for (const k of [-70, -55]) roda(g, '#111', cx + k * c, cy - 42 * c, 3.4 * c);
  for (const [a, b, q] of [[-88, -14, '#e0452e'], [-98, -24, '#ffcf3a'], [-96, -6, '#ff8ac8']] as const) roda(g, q, cx + a * c, cy + b * c, 9 * c);
  titulo(g, ['O NOIVO ERROU', 'DE IGREJA'], w / 2, h * 0.08, h * 0.066, '#fff34a', '#b8281e', undefined, w * 0.92);
  titulo(g, ['A noiva certa, a hora errada e uma cabra.'], w / 2, h * 0.9, h * 0.028, '#ffffff', '#2f5a24', 'italic 800 {}px Arial', w * 0.9);
  rodape(g, w, h, 'ESTÚDIO CAJU FILMES · PARA RIR ALTO', '#eaffd0');
}

/** Cartela do começo: o nome do filme na tela preta. */
export const abre = (nome: string[], cor: string, fundo: string, fonte?: string) => (g: G, w: number, h: number) => {
  const d = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.6);
  d.addColorStop(0, fundo);
  d.addColorStop(1, '#000');
  g.fillStyle = d;
  g.fillRect(0, 0, w, h);
  g.font = `700 ${h * 0.06}px Arial`;
  g.textAlign = 'center';
  g.fillStyle = '#d8d2c4';
  g.fillText('ESTÚDIO CAJU FILMES APRESENTA', w / 2, h * 0.17);
  titulo(g, nome, w / 2, h * (nome.length > 1 ? 0.45 : 0.56), h * 0.21, cor, '#000', fonte, w * 0.9);
};
export const fim = (texto: string, cor: string) => (g: G, w: number, h: number) => {
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, h);
  titulo(g, ['FIM'], w / 2, h * 0.44, h * 0.3, cor, '#000', 'italic 900 {}px Georgia, serif');
  g.font = `600 ${h * 0.062}px Arial`;
  g.fillStyle = '#c9c4b8';
  g.fillText(texto, w / 2, h * 0.76, w * 0.9);
};
