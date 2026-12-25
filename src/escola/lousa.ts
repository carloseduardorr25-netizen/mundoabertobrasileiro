/** Os desenhos da lousa: giz numa folha de 560 × 230. */
export type G = CanvasRenderingContext2D;
export const LOUSA: [number, number] = [560, 230];
export const GIZ = { branco: '#f7f4e3', amarelo: '#ffd866', rosa: '#ff9db0', azul: '#9ad4ff', verde: '#a9e89a' };
const LETRA = '"Barlow Condensed", Arial, sans-serif';

export function escreve(g: G, t: string, x: number, y: number, tam: number, cor: string = GIZ.branco, lado: CanvasTextAlign = 'center'): void {
  g.font = `700 ${tam}px ${LETRA}`;
  g.textAlign = lado;
  g.textBaseline = 'middle';
  g.fillStyle = cor;
  g.fillText(t, x, y);
}
export function risca(g: G, pts: [number, number][], cor: string = GIZ.branco, larg = 3): void {
  g.strokeStyle = cor;
  g.lineWidth = larg;
  g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
}
export function seta(g: G, x0: number, y0: number, x1: number, y1: number, cor: string): void {
  risca(g, [[x0, y0], [x1, y1]], cor, 4);
  const a = Math.atan2(y1 - y0, x1 - x0);
  risca(g, [[x1 - Math.cos(a - 0.5) * 13, y1 - Math.sin(a - 0.5) * 13], [x1, y1], [x1 - Math.cos(a + 0.5) * 13, y1 - Math.sin(a + 0.5) * 13]], cor, 4);
}
function bola(g: G, x: number, y: number, r: number, cor: string, borda = ''): void {
  g.fillStyle = cor;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
  if (!borda) return;
  g.strokeStyle = borda;
  g.lineWidth = 3;
  g.stroke();
}
/** `n` bonequinhos de giz lado a lado. */
export function bolaDeGiz(g: G, x: number, y: number, n: number, k = 1): void {
  for (let i = 0; i < n; i++) {
    const q = x + i * 34 * k;
    g.strokeStyle = GIZ.branco;
    g.lineWidth = 3;
    g.beginPath();
    g.arc(q, y - 18 * k, 8 * k, 0, 7);
    g.stroke();
    risca(g, [[q, y - 10 * k], [q, y + 9 * k]]);
    risca(g, k > 1 ? [[q - 20 * k, y - 4 * k], [q + 20 * k, y - 4 * k]] : [[q - 11, y + 2], [q, y - 5], [q + 11, y + 2]]);
    risca(g, [[q - 8 * k, y + 24 * k], [q, y + 9 * k], [q + 8 * k, y + 24 * k]]);
  }
}
/** A balança com caixas x e pesos; `pende` de -1 a 1. */
export function balanca(g: G, a: number, b: number, c: number, d: number, titulo: string, pende = 0): void {
  escreve(g, titulo, 280, 24, 30, GIZ.amarelo);
  risca(g, [[280, 78], [280, 205]], '#d9b37a', 9);
  risca(g, [[225, 210], [335, 210]], '#d9b37a', 9);
  const dy = pende * 16;
  risca(g, [[130, 78 + dy], [430, 78 - dy]], '#d9b37a', 8);
  bola(g, 280, 78, 9, '#f2c12e');
  for (const [cx, y, x, u] of [[130, 78 + dy, a, b], [430, 78 - dy, c, d]] as const) {
    risca(g, [[cx, y], [cx - 78, y + 92]], GIZ.branco, 2);
    risca(g, [[cx, y], [cx + 78, y + 92]], GIZ.branco, 2);
    g.fillStyle = '#c9cfd2';
    g.beginPath();
    g.roundRect(cx - 90, y + 90, 180, 10, 5);
    g.fill();
    // as caixas x de um lado e os pesos do outro, em pilhas de três
    const cols = Math.ceil(u / 3);
    const larg = x * 36 + (x && u ? 8 : 0) + cols * 21;
    let q = cx - larg / 2;
    for (let i = 0; i < x; i++, q += 36) {
      g.fillStyle = '#c98a4a';
      g.fillRect(q + 2, y + 56, 32, 34);
      g.strokeStyle = '#7a4d22';
      g.lineWidth = 2;
      g.strokeRect(q + 2, y + 56, 32, 34);
      escreve(g, 'x', q + 18, y + 72, 27, '#fff8e0');
    }
    if (x && u) q += 8;
    for (let i = 0; i < u; i++) {
      const [px, py] = [q + Math.floor(i / 3) * 21, y + 71 - (i % 3) * 20];
      g.fillStyle = '#6aa7d8';
      g.beginPath();
      g.roundRect(px + 1, py, 19, 18, 4);
      g.fill();
      escreve(g, '1', px + 10, py + 10, 14, '#0f2f4a');
    }
  }
}

/** Linha do tempo com os anos. */
export function faixaDoTempo(g: G, l: [number, string][]): void {
  risca(g, [[25, 105], [535, 105]], GIZ.branco, 5);
  seta(g, 500, 105, 542, 105, GIZ.branco);
  const w = 520 / l.length;
  l.forEach(([ano, t], i) => {
    const x = 20 + w * (i + 0.5);
    bola(g, x, 105, 10, GIZ.amarelo);
    escreve(g, String(ano), x, 64, 38, GIZ.amarelo);
    quebra(g, t, x, 140, w - 14, 21);
  });
}
/** Texto em várias linhas, no meio. */
export function quebra(g: G, t: string, x: number, y: number, w: number, tam: number, cor: string = GIZ.branco): void {
  g.font = `700 ${tam}px ${LETRA}`;
  const l = [''];
  for (const p of t.split(' ')) {
    const q = l[l.length - 1] ? `${l[l.length - 1]} ${p}` : p;
    if (g.measureText(q).width > w && l[l.length - 1]) l.push(p);
    else l[l.length - 1] = q;
  }
  l.forEach((q, i) => escreve(g, q, x, y + i * tam * 1.12, tam, cor));
}

export function rosa(g: G, x: number, y: number, r: number): void {
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 - Math.PI / 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    for (const k of [1, -1]) {
      g.fillStyle = k > 0 ? (i ? GIZ.branco : '#ff6a5a') : i ? '#9fb0a4' : '#b8342a';
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + c * r, y + s * r);
      g.lineTo(x + (c - s * k) * r * 0.2, y + (s + c * k) * r * 0.2);
      g.fill();
    }
    escreve(g, ['NORTE', 'LESTE', 'SUL', 'OESTE'][i], x + c * (r + (i % 2 ? 44 : 18)), y + s * (r + 18), 25, i ? GIZ.branco : GIZ.amarelo);
  }
}

/** O mapa do bairro em quadras: 7 × 5. */
export const casaNoMapa = (x: number, y: number): [number, number] => [124 + x * 56, 53 + y * 38];
export function mapa(g: G, eu: [number, number] | null, x: [number, number] | null, letras: boolean): void {
  g.fillStyle = '#e8dcb4';
  g.fillRect(90, 30, 404, 196);
  g.fillStyle = '#9ad0e8';
  g.fillRect(90, 30, 404, 7);
  const V = ['#c9dca0', '#e6c79a', '#dcd0a8', '#c9dca0', '#e6c79a'];
  for (let i = 0; i < 7; i++) for (let k = 0; k < 5; k++) {
    const [cx, cy] = casaNoMapa(i, k);
    g.fillStyle = V[(i * 3 + k * 2) % 5];
    g.beginPath();
    g.roundRect(cx - 24, cy - 15, 48, 30, 5);
    g.fill();
    if ((i * 5 + k * 3) % 7 === 0) bola(g, cx + 13, cy - 5, 6, '#5a9a4a');
    if ((i + k * 4) % 6 === 1) {
      g.fillStyle = '#b5653c';
      g.fillRect(cx - 19, cy - 9, 12, 10);
    }
  }
  if (letras) {
    for (let i = 0; i < 7; i++) escreve(g, 'ABCDEFG'[i], casaNoMapa(i, 0)[0], 16, 23, GIZ.amarelo);
    for (let k = 0; k < 5; k++) escreve(g, String(k + 1), 74, casaNoMapa(0, k)[1], 23, GIZ.amarelo);
  } else {
    escreve(g, 'N', 524, 40, 24, GIZ.amarelo);
    seta(g, 524, 95, 524, 58, GIZ.amarelo);
  }
  if (x && !eu) {
    const [cx, cy] = casaNoMapa(...x);
    risca(g, [[cx - 11, cy - 10], [cx + 11, cy + 10]], '#c0201e', 6);
    risca(g, [[cx + 11, cy - 10], [cx - 11, cy + 10]], '#c0201e', 6);
  }
  if (eu) {
    const [cx, cy] = casaNoMapa(...eu);
    bola(g, cx, cy, 15, '#1f6fd0', '#ffffff');
    bola(g, cx, cy - 4, 5, '#ffffff');
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(cx, cy + 9, 8, Math.PI, 0);
    g.fill();
  }
}

const ATOMO: Record<string, [string, string]> = { H: ['#f4f4ef', '#23272b'], O: ['#e2453c', '#ffffff'], C: ['#3b3f44', '#ffffff'], N: ['#3f6fd8', '#ffffff'] };
export function molecula(g: G, atomos: [string, number, number][], liga: [number, number, number][], tem: (i: number) => string | boolean): void {
  for (const [a, b, n] of liga) {
    const [, x0, y0] = atomos[a];
    const [, x1, y1] = atomos[b];
    const q = Math.hypot(x1 - x0, y1 - y0);
    const [nx, ny] = [-(y1 - y0) / q, (x1 - x0) / q];
    for (let i = 0; i < n; i++) {
      const e = (i - (n - 1) / 2) * 13;
      risca(g, [[x0 + nx * e, y0 + ny * e], [x1 + nx * e, y1 + ny * e]], GIZ.amarelo, 5);
    }
  }
  atomos.forEach(([s, x, y], i) => {
    const t = tem(i);
    const quem = t === true ? s : t;
    const r = quem === 'H' ? 24 : 29;
    if (!quem) {
      bola(g, x, y, 27, '#1c3a31');
      g.setLineDash([7, 6]);
      g.strokeStyle = GIZ.branco;
      g.lineWidth = 3;
      g.stroke();
      g.setLineDash([]);
      return escreve(g, '?', x, y + 1, 26, GIZ.branco);
    }
    bola(g, x, y, r, ATOMO[quem as string][0], '#0f1a16');
    escreve(g, quem as string, x, y + 2, 30, ATOMO[quem as string][1]);
  });
}

/** De onde sai a bola e quanto a gravidade puxa (folha por segundo ao quadrado). */
export const MAO: [number, number] = [70, 172];
export const puxa = (lua: boolean): number => (lua ? 300 / 6 : 300);
/** Cena do arremesso com o rastro de cada jogada ([ângulo, velocidade]); cesta em (alvo, alto). */
export function joga(g: G, tiros: [number, number][], alvo: number, alto: number, muro: number, lua: boolean, ate = 1, bolaEm: [number, number] | null = null): void {
  if (lua) {
    g.fillStyle = '#0c1424';
    g.fillRect(0, 0, 560, 230);
    for (let i = 0; i < 30; i++) bola(g, (i * 137) % 560, (i * 53) % 150, 1 + (i % 3) * 0.5, '#ffffff');
    bola(g, 480, 38, 18, '#4a90d8');
  }
  g.fillStyle = lua ? '#a8a9ac' : '#c98a4a';
  g.fillRect(0, 205, 560, 25);
  bolaDeGiz(g, 46, 180, 1);
  if (muro) {
    g.fillStyle = '#b5613a';
    g.fillRect(muro - 9, 112, 18, 93);
    for (let y = 122; y < 205; y += 11) risca(g, [[muro - 9, y], [muro + 9, y]], '#e8c9a8', 1.5);
  }
  if (alvo) {
    risca(g, [[alvo + 34, 205], [alvo + 34, alto - 34]], '#dfe5e2', 5);
    g.fillStyle = '#ffffff';
    g.fillRect(alvo + 27, alto - 44, 6, 46);
    risca(g, [[alvo - 23, alto], [alvo + 27, alto]], '#ff6a2a', 6);
    for (let i = 0; i < 4; i++) risca(g, [[alvo - 21 + i * 12, alto + 3], [alvo - 13 + i * 8, alto + 26]], GIZ.branco, 1.5);
  }
  tiros.forEach(([a, v], i) => {
    g.setLineDash([3, 9]);
    const pts: [number, number][] = [];
    for (let t = 0; t < 6 * ate; t += 0.03) {
      const [x, y] = [MAO[0] + Math.cos(a) * v * t, MAO[1] - Math.sin(a) * v * t + 0.5 * puxa(lua) * t * t];
      if (y > 200 || x > 556 || (alvo && x > alvo + 24) || (muro && Math.abs(x - muro) < 12 && y > 112)) break;
      pts.push([x, y]);
    }
    if (pts.length) risca(g, pts, [GIZ.rosa, GIZ.amarelo, GIZ.azul][tiros.length === 1 ? 1 : i], 4);
    g.setLineDash([]);
  });
  const [bx, by] = bolaEm ?? MAO;
  bola(g, bx, by, 12, '#e8762a', '#7a3410');
  risca(g, [[bx - 11, by], [bx + 11, by]], '#7a3410', 1.5);
}

const chama = (g: G, t: string, x: number, y: number, tx: number, ty: number) => {
  risca(g, [[x, y], [tx, ty]], GIZ.amarelo, 2);
  escreve(g, t, tx + (tx > x ? 6 : -6), ty, 24, GIZ.amarelo, tx > x ? 'left' : 'right');
};
/** Onde se toca em cada desenho: [x, y, raio]. */
export const ORGAOS: Record<string, [number, number, number][]> = { cerebro: [[280, 24, 22]], pulmao: [[251, 92, 20], [313, 88, 16]], coracao: [[292, 103, 13]], estomago: [[291, 139, 17]], intestino: [[280, 178, 24]] };
export function corpo(g: G, nomes: string[] = []): void {
  // a silhueta
  g.fillStyle = '#e0b48c';
  g.beginPath();
  g.ellipse(280, 28, 27, 31, 0, 0, 7);
  g.fill();
  g.fillRect(268, 52, 24, 20);
  g.beginPath();
  g.roundRect(222, 64, 116, 160, 26);
  g.fill();
  g.beginPath();
  g.roundRect(192, 70, 26, 130, 13);
  g.roundRect(342, 70, 26, 130, 13);
  g.fill();
  // cérebro
  g.fillStyle = '#f08fa0';
  g.beginPath();
  g.ellipse(280, 19, 20, 14, 0, 0, 7);
  g.fill();
  risca(g, [[264, 18], [272, 13], [280, 21], [288, 13], [296, 19]], '#b85068', 2);
  // pulmões e coração
  for (const s of [-1, 1]) {
    g.fillStyle = '#e88aa0';
    g.beginPath();
    g.ellipse(280 + s * 27, 95, 17, 27, s * -0.16, 0, 7);
    g.fill();
  }
  risca(g, [[280, 58], [280, 78], [266, 86]], '#f4dcc8', 4);
  risca(g, [[280, 78], [294, 84]], '#f4dcc8', 4);
  g.fillStyle = '#c01f2a';
  g.beginPath();
  g.moveTo(291, 117);
  g.bezierCurveTo(268, 100, 280, 88, 291, 97);
  g.bezierCurveTo(303, 87, 314, 101, 291, 117);
  g.fill();
  // estômago
  g.fillStyle = '#e08a4a';
  g.beginPath();
  g.moveTo(283, 122);
  g.bezierCurveTo(318, 120, 312, 156, 282, 153);
  g.bezierCurveTo(268, 150, 290, 144, 283, 122);
  g.fill();
  // intestino
  const v: [number, number][] = [];
  for (let i = 0; i <= 60; i++) v.push([252 + Math.abs(((i * 2) % 40) - 20) * 2.8, 163 + i * 0.62]);
  risca(g, v, '#d86a78', 8);
  risca(g, [[250, 204], [250, 160], [312, 160], [312, 204]], '#c05262', 7);
  const N: Record<string, [string, number, number, number, number]> = { cerebro: ['cérebro', 296, 16, 390, 22], pulmao: ['pulmões', 246, 90, 170, 62], coracao: ['coração', 296, 104, 400, 96], estomago: ['estômago', 302, 138, 400, 138], intestino: ['intestino', 256, 180, 170, 190] };
  for (const n of nomes) chama(g, N[n][0], N[n][1], N[n][2], N[n][3], N[n][4]);
}
export const PARTES: Record<string, [number, number, number][]> = { raiz: [[280, 205, 34]], caule: [[280, 152, 15], [280, 120, 13]], folha: [[232, 128, 24], [328, 140, 24], [240, 92, 18]], flor: [[280, 38, 27]], fruto: [[334, 82, 20]] };
export function planta(g: G, nomes: string[] = []): void {
  g.fillStyle = '#7a4d2e';
  g.fillRect(150, 182, 260, 48);
  risca(g, [[280, 184], [280, 50]], '#4f9a45', 11);
  for (const [x, y] of [[245, 216], [264, 225], [282, 226], [303, 222], [318, 212]] as const) risca(g, [[280, 184], [(280 + x) / 2 + 3, 202], [x, y]], '#e8d0a0', 4);
  for (const [x, y, s, r] of [[280, 142, -1, 34], [280, 154, 1, 34], [280, 104, -1, 27]] as const) {
    g.fillStyle = '#5fc050';
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + s * r, y - 42, x + s * r * 2.1, y - 14);
    g.quadraticCurveTo(x + s * r, y + 10, x, y);
    g.fill();
    risca(g, [[x, y], [x + s * r * 1.8, y - 14]], '#2f7a2a', 2);
  }
  risca(g, [[280, 92], [318, 68], [334, 70]], '#4f9a45', 5);
  bola(g, 334, 86, 17, '#e2453c');
  bola(g, 329, 80, 4, '#ff9a90');
  for (let i = 0; i < 7; i++) bola(g, 280 + Math.cos(i * 0.898) * 17, 38 + Math.sin(i * 0.898) * 17, 11, '#f48ac0');
  bola(g, 280, 38, 10, GIZ.amarelo);
  const N: Record<string, [string, number, number, number, number]> = { raiz: ['raiz', 310, 214, 430, 206], caule: ['caule', 274, 170, 175, 164], folha: ['folha', 222, 126, 160, 112], flor: ['flor', 304, 32, 400, 30], fruto: ['fruto', 350, 86, 420, 92] };
  for (const n of nomes) chama(g, N[n][0], N[n][1], N[n][2], N[n][3], N[n][4]);
}

/** O quintal da dengue: cada coisa em pé (com água parada) ou guardada do jeito certo. */
export const LUGARES: Record<string, [number, number]> = { caixa: [82, 128], garrafa: [190, 205], pneu: [300, 206], prato: [408, 206], balde: [500, 206] };
const agua = (g: G, x: number, y: number, rx: number, ry: number) => {
  g.fillStyle = '#4fb0e8';
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, 7);
  g.fill();
};
export const quintal = {
  fase(g: G, i: number, x: number, y: number): void {
    if (i === 0) for (let k = 0; k < 7; k++) (g.save(), g.translate(x - 24 + (k % 4) * 16, y - 10 + Math.floor(k / 4) * 20), g.rotate(k), g.fillStyle = '#23272b', g.beginPath(), g.ellipse(0, 0, 8, 4, 0, 0, 7), g.fill(), g.restore());
    else if (i === 1) risca(g, [[x - 18, y - 20], [x - 6, y - 6], [x + 4, y + 4], [x + 4, y + 20]], '#c9b48a', 8);
    else if (i === 2) (bola(g, x - 4, y - 8, 13, '#8a7450'), risca(g, [[x + 4, y], [x + 12, y + 14], [x + 2, y + 22]], '#8a7450', 7));
    else {
      for (const s of [-1, 1]) (g.fillStyle = 'rgba(255,255,255,.55)', g.beginPath(), g.ellipse(x + s * 13, y - 14, 16, 7, s * -0.6, 0, 7), g.fill());
      risca(g, [[x, y - 14], [x, y + 16]], '#23272b', 7);
      for (const k of [2, 8]) risca(g, [[x - 2, y - 6 + k], [x + 2, y - 6 + k]], '#ffffff', 2);
      for (const s of [-1, 1]) for (const k of [0, 9]) risca(g, [[x, y - 4 + k], [x + s * 17, y - 10 + k], [x + s * 24, y + 14 + k]], '#23272b', 2);
    }
  },
  coisa(g: G, id: string, x: number, y: number): void {
    const certo = id.endsWith('Certa') || id.endsWith('Certo');
    if (id.startsWith('caixa')) {
      g.fillStyle = '#3f7fc0';
      g.beginPath();
      g.moveTo(x - 46, y - 58);
      g.lineTo(x + 46, y - 58);
      g.lineTo(x + 38, y);
      g.lineTo(x - 38, y);
      g.fill();
      if (certo) {
        g.fillStyle = '#2c5f98';
        g.beginPath();
        g.ellipse(x, y - 60, 50, 11, 0, 0, 7);
        g.fill();
      } else (g.fillStyle = '#24527f', g.beginPath(), g.ellipse(x, y - 58, 46, 11, 0, 0, 7), g.fill(), agua(g, x, y - 55, 39, 7));
    } else if (id.startsWith('garrafa')) {
      for (const k of [-24, 0, 24]) {
        g.save();
        g.translate(x + k, y - 24);
        if (certo) g.rotate(Math.PI);
        g.fillStyle = '#4f9a5a';
        g.beginPath();
        g.roundRect(-9, -8, 18, 32, 4);
        g.fill();
        g.fillRect(-4, -24, 8, 18);
        if (!certo) (g.fillStyle = '#4fb0e8', g.fillRect(-7, 2, 14, 20));
        g.restore();
      }
    } else if (id.startsWith('pneu')) {
      if (certo) {
        bola(g, x, y - 26, 27, '#23262a');
        bola(g, x, y - 26, 13, '#b9ab88');
      } else {
        g.fillStyle = '#23262a';
        g.beginPath();
        g.ellipse(x, y - 14, 38, 20, 0, 0, 7);
        g.fill();
        g.fillStyle = '#101214';
        g.beginPath();
        g.ellipse(x, y - 18, 22, 9, 0, 0, 7);
        g.fill();
        agua(g, x, y - 16, 19, 7);
      }
    } else if (id.startsWith('prato')) {
      g.fillStyle = '#a4542e';
      g.beginPath();
      g.ellipse(x, y - 6, 34, 9, 0, 0, 7);
      g.fill();
      if (certo) (g.fillStyle = '#e0cb96', g.beginPath(), g.ellipse(x, y - 8, 29, 6, 0, 0, 7), g.fill());
      else agua(g, x, y - 8, 29, 6);
      g.fillStyle = '#c56a3e';
      g.beginPath();
      g.moveTo(x - 21, y - 42);
      g.lineTo(x + 21, y - 42);
      g.lineTo(x + 15, y - 7);
      g.lineTo(x - 15, y - 7);
      g.fill();
      for (let i = 0; i < 5; i++) risca(g, [[x, y - 42], [x + (i - 2) * 11, y - 74 + Math.abs(i - 2) * 9]], '#4f9a45', 6);
    } else {
      // o balde está sempre virado: não junta água
      g.fillStyle = '#d8a23a';
      g.beginPath();
      g.moveTo(x - 17, y - 42);
      g.lineTo(x + 17, y - 42);
      g.lineTo(x + 25, y);
      g.lineTo(x - 25, y);
      g.fill();
    }
  },
  cena(g: G, ruins: string[]): void {
    g.fillStyle = '#a9d6ec';
    g.fillRect(0, 0, 560, 230);
    g.fillStyle = '#d9b98a';
    g.fillRect(0, 60, 560, 80);
    for (let i = 0; i < 24; i++) risca(g, [[i * 24, 60 + (i % 2) * 20], [i * 24, 80 + (i % 2) * 20]], '#c09a68', 2);
    g.fillStyle = '#b08a5c';
    g.fillRect(0, 140, 560, 90);
    g.fillStyle = '#8a7a68';
    g.fillRect(30, 128, 104, 60);
    for (const [k, [x, y]] of Object.entries(LUGARES)) quintal.coisa(g, ruins.includes(k) ? k : `${k}${k === 'caixa' || k === 'garrafa' ? 'Certa' : 'Certo'}`, x, y);
  },
};

/** Figuras do jogo de inglês, numa folha de 100 × 100. */
export function coisa(g: G, id: string, x0: number, y0: number, k: number, cor = '#d8323a'): void {
  g.save();
  g.translate(x0, y0);
  g.scale(k, k);
  const T = '#2a2418';
  const forma = (c: string, fn: () => void) => {
    g.fillStyle = c;
    g.strokeStyle = T;
    g.lineWidth = 2.5;
    g.lineJoin = 'round';
    g.beginPath();
    fn();
    g.fill();
    g.stroke();
  };
  if (id === 'pao') {
    forma('#e0a050', () => g.ellipse(50, 56, 40, 22, -0.25, 0, 7));
    for (const x of [30, 48, 66]) risca(g, [[x, 48 - (x - 48) * 0.2], [x + 10, 60 - (x - 48) * 0.2]], '#fbe6b8', 5);
  } else if (id === 'suco' || id === 'agua' || id === 'leite') {
    if (id === 'leite') {
      forma('#ffffff', () => (g.moveTo(28, 34), g.lineTo(50, 16), g.lineTo(72, 34), g.lineTo(72, 88), g.lineTo(28, 88), g.closePath()));
      forma('#4a90d8', () => g.rect(28, 50, 44, 22));
      escreve(g, 'MILK', 50, 62, 15, '#ffffff');
    } else {
      forma('#eef6f8', () => (g.moveTo(28, 18), g.lineTo(72, 18), g.lineTo(66, 88), g.lineTo(34, 88), g.closePath()));
      forma(id === 'suco' ? '#ff9a2a' : '#8fd0f4', () => (g.moveTo(30, 36), g.lineTo(70, 36), g.lineTo(66, 88), g.lineTo(34, 88), g.closePath()));
      if (id === 'suco') risca(g, [[58, 8], [48, 66]], '#d8323a', 5);
      else forma('#ffffff', () => g.rect(42, 44, 14, 13));
    }
  } else if (id === 'ovo') forma('#fdf4e2', () => g.ellipse(50, 54, 26, 34, 0, 0, 7));
  else if (id === 'banana') forma('#ffd83a', () => (g.moveTo(18, 30), g.quadraticCurveTo(30, 84, 84, 70), g.quadraticCurveTo(90, 62, 80, 58), g.quadraticCurveTo(42, 62, 28, 24), g.closePath()));
  else if (id === 'camisa') forma(cor, () => (g.moveTo(34, 18), g.quadraticCurveTo(50, 32, 66, 18), g.lineTo(92, 34), g.lineTo(82, 52), g.lineTo(72, 46), g.lineTo(72, 88), g.lineTo(28, 88), g.lineTo(28, 46), g.lineTo(18, 52), g.lineTo(8, 34), g.closePath()));
  else if (id === 'bone') {
    forma(cor, () => (g.moveTo(18, 62), g.quadraticCurveTo(18, 22, 50, 22), g.quadraticCurveTo(76, 22, 76, 62), g.closePath()));
    forma(cor, () => (g.moveTo(46, 58), g.quadraticCurveTo(90, 54, 96, 72), g.quadraticCurveTo(70, 66, 46, 68), g.closePath()));
  } else if (id === 'livro') {
    forma('#ffffff', () => g.rect(24, 20, 56, 64));
    forma(cor, () => g.rect(18, 16, 56, 64));
    risca(g, [[32, 34], [60, 34]], '#fff6d8', 4);
    risca(g, [[32, 44], [52, 44]], '#fff6d8', 4);
  } else if (id === 'caneta') {
    g.translate(50, 50);
    g.rotate(0.75);
    forma('#2f6fd0', () => g.rect(-8, -40, 16, 62));
    forma('#f4f1e6', () => (g.moveTo(-8, 22), g.lineTo(8, 22), g.lineTo(0, 42), g.closePath()));
  } else if (id === 'bola') {
    forma('#ffffff', () => g.arc(50, 52, 34, 0, 7));
    forma('#23272b', () => { for (let i = 0; i < 5; i++) g.lineTo(50 + Math.sin(i * 1.257) * 13, 52 - Math.cos(i * 1.257) * 13); g.closePath(); });
    for (let i = 0; i < 5; i++) risca(g, [[50 + Math.sin(i * 1.257) * 13, 52 - Math.cos(i * 1.257) * 13], [50 + Math.sin(i * 1.257) * 33, 52 - Math.cos(i * 1.257) * 33]], '#23272b', 3);
  } else if (id === 'chave') {
    forma('#f2c12e', () => (g.arc(30, 36, 19, 0, 7), g.moveTo(36, 36), g.arc(30, 36, 7, 0, 7, true)));
    risca(g, [[44, 49], [80, 84]], '#c9971e', 9);
    risca(g, [[68, 72], [78, 62]], '#c9971e', 7);
    risca(g, [[78, 82], [87, 73]], '#c9971e', 7);
  } else if (id === 'relogio') {
    forma('#f4f1e6', () => g.arc(50, 52, 35, 0, 7));
    for (let i = 0; i < 12; i++) risca(g, [[50 + Math.sin(i * 0.5236) * 28, 52 - Math.cos(i * 0.5236) * 28], [50 + Math.sin(i * 0.5236) * 32, 52 - Math.cos(i * 0.5236) * 32]], T, 3);
    risca(g, [[50, 32], [50, 52], [66, 60]], '#c0201e', 5);
  } else {
    risca(g, [[30, 12], [30, 90]], '#6a4a2a', 7);
    risca(g, [[72, 56], [72, 90]], '#6a4a2a', 7);
    forma(cor, () => g.rect(26, 14, 10, 40));
    forma(cor, () => g.rect(26, 50, 50, 10));
  }
  g.restore();
}
