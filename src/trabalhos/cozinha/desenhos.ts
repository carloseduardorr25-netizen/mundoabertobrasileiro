import { PRATOS } from './dados';

type G = CanvasRenderingContext2D;
const T = Math.PI * 2;

/** Sorteio sempre igual, para o mesmo desenho sair igual. */
function sorte(s: number): () => number {
  let a = s * 7919 + 13;
  return () => ((a = (a * 16807) % 2147483647), a / 2147483647);
}
const semente = (id: string) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 99991, 7);
const bola = (g: G, x: number, y: number, r: number, cor: string, ry = r) => {
  g.fillStyle = cor;
  g.beginPath();
  g.ellipse(x, y, r, ry, 0, 0, T);
  g.fill();
};
/** Mancha de borda torta. */
function mancha(g: G, x: number, y: number, r: number, cor: string, s: number, torto = 0.09, ry = r): void {
  const q = sorte(s);
  g.fillStyle = cor;
  g.beginPath();
  const n = 16;
  for (let i = 0; i <= n; i++) {
    const k = 1 - torto + q() * torto * 2;
    const a = (i / n) * T;
    g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r * k, y + Math.sin(a) * ry * k);
  }
  g.fill();
}
/** Espalha `n` pedaços dentro de um círculo. */
function espalha(n: number, r: number, s: number, fn: (x: number, y: number, a: number, k: number) => void, cx = 50, cy = 50): void {
  const q = sorte(s);
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + q() * 0.6;
    const d = r * Math.sqrt((i + 0.5) / n);
    fn(cx + Math.cos(a) * d, cy + Math.sin(a) * d, q() * T, q());
  }
}
const giro = (g: G, x: number, y: number, a: number, fn: () => void) => {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  fn();
  g.restore();
};

/** Um pedaço de cada ingrediente, em volta de (0,0), com uns 12 de tamanho. */
const PEDACO: Record<string, (g: G, k: number) => void> = {
  azeitona: (g) => (bola(g, 0, 0, 4.4, '#2f3a1c'), bola(g, 0, 0, 1.7, '#8f8a4a')),
  calabresa: (g) => { bola(g, 0, 0, 7.2, '#8f2a18'); bola(g, 0, 0, 6, '#c2452a'); for (const [x, y] of [[-2, 1], [2, -2], [1, 3], [-3, -2]]) bola(g, x, y, 0.9, '#e89a74'); },
  cebola: (g) => { for (const r of [6.4, 4]) { g.strokeStyle = r > 5 ? '#c58ac0' : '#f3e6f2'; g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, r, 0.3, 5.4); g.stroke(); } },
  frango: (g, k) => { g.fillStyle = k > 0.5 ? '#f0d9ae' : '#e3c18a'; g.fillRect(-6, -2, 12, 4); g.fillStyle = '#c99a5a'; g.fillRect(-6, 1.2, 12, 0.9); },
  requeijao: (g) => { g.strokeStyle = '#fffdf2'; g.lineWidth = 3.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(-7, 0); g.quadraticCurveTo(-3, -5, 0, 0); g.quadraticCurveTo(3, 5, 7, 0); g.stroke(); },
  tomate: (g) => { bola(g, 0, 0, 7.6, '#c22a1c'); bola(g, 0, 0, 6.3, '#e8553c'); for (let i = 0; i < 4; i++) giro(g, 0, 0, i * 1.57, () => bola(g, 3.4, 0, 1.9, '#f6c06a', 1.2)); },
  manjericao: (g) => { bola(g, 0, 0, 6, '#2f7d32', 3); g.strokeStyle = '#8fc46a'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-5, 0); g.lineTo(5, 0); g.stroke(); },
  presunto: (g) => { g.fillStyle = '#e88f96'; g.fillRect(-6, -5, 12, 10); g.fillStyle = '#f4b8b8'; g.fillRect(-6, -5, 12, 2.4); },
  ovo: (g) => (mancha(g, 0, 0, 8.4, '#fffdf4', 5), bola(g, 0.5, 0, 3.8, '#f5b41c')),
  carnedesol: (g, k) => { g.fillStyle = k > 0.5 ? '#7a3a22' : '#94502e'; g.fillRect(-6, -3, 12, 6); g.fillStyle = '#5a2614'; g.fillRect(-6, 1.4, 12, 1.6); },
  banana: (g) => { bola(g, 0, 0, 6.6, '#d9b04a'); bola(g, 0, 0, 5.6, '#fbe9a0'); for (const a of [0, 2.1, 4.2]) bola(g, Math.cos(a) * 1.6, Math.sin(a) * 1.6, 0.7, '#8a5a24'); },
  canela: (g) => bola(g, 0, 0, 1.3, '#7a3f16'),
  camarao: (g) => { for (const [x, y, a] of [[-5, -2, 0], [5, 0, 2], [-1, 6, 4]]) giro(g, x, y, a, () => { g.strokeStyle = '#c85a30'; g.lineWidth = 4.4; g.beginPath(); g.arc(0, 0, 4, 0.4, 4.6); g.stroke(); g.strokeStyle = '#f59a6a'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 4, 0.4, 4.6); g.stroke(); }); },
  limao: (g) => { bola(g, 0, 0, 8, '#5f9a2a'); bola(g, 0, 0, 6.7, '#dcefa0'); g.strokeStyle = '#fbffe6'; g.lineWidth = 1; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(Math.cos(i * 0.785) * 6.2, Math.sin(i * 0.785) * 6.2); g.lineTo(-Math.cos(i * 0.785) * 6.2, -Math.sin(i * 0.785) * 6.2); g.stroke(); } },
  macaxeira: (g) => { g.fillStyle = '#c99a3a'; g.fillRect(-8, -3.4, 16, 6.8); g.fillStyle = '#f8e7a6'; g.fillRect(-7, -2.6, 14, 4.4); },
  batata: (g) => { g.fillStyle = '#d99a26'; g.fillRect(-9, -2, 18, 4); g.fillStyle = '#ffd766'; g.fillRect(-9, -2, 18, 2.6); },
  gelo: (g) => { g.fillStyle = '#c5e4f2'; g.fillRect(-6, -6, 12, 12); g.fillStyle = '#eefaff'; g.fillRect(-4.6, -4.6, 6, 6); },
};

/** Montinho de comida no prato. */
const MONTE: Record<string, [string, string, number]> = {
  arroz: ['#f6f1e4', '#ffffff', 60], feijao: ['#5a2c1a', '#7a4026', 34], baiao: ['#cfae8a', '#7a4026', 40], farofa: ['#e2b44e', '#c98f2c', 60], macarrao: ['#f0cf7a', '#d9a63e', 0], salada: ['#5fa03a', '#8fcf5a', 14],
  cuscuz: ['#f3c33a', '#ffdf7a', 60],
};
function monte(g: G, id: string, x: number, y: number, r: number): void {
  const [cor, grao, n] = MONTE[id];
  const s = semente(id);
  mancha(g, x, y + 1, r, 'rgba(60,40,20,.25)', s);
  mancha(g, x, y, r, cor, s, id === 'salada' ? 0.2 : 0.07);
  if (id === 'macarrao') {
    g.strokeStyle = grao;
    g.lineWidth = 1.3;
    espalha(9, r * 0.6, s, (a, b, q) => { g.beginPath(); g.arc(a, b, r * 0.33, q, q + 3.6); g.stroke(); }, x, y);
    espalha(3, r * 0.4, 5, (a, b) => bola(g, a, b, 2.6, '#c2392a'), x, y);
  } else espalha(n, r * 0.86, s, (a, b, q) => giro(g, a, b, q, () => bola(g, 0, 0, id === 'feijao' ? 2.6 : id === 'salada' ? 4.4 : 1.7, grao, id === 'feijao' ? 1.7 : id === 'salada' ? 2.4 : 0.8)), x, y);
  if (id === 'salada') espalha(3, r * 0.55, 3, (a, b) => { g.save(); g.translate(a, b); g.scale(0.8, 0.8); PEDACO.tomate(g, 0); g.restore(); }, x, y);
}

const CARNE: Record<string, [string, string]> = { frangog: ['#e0a04e', '#a8662a'], bifeg: ['#7a4028', '#4a2212'], carneg: ['#94482c', '#5e2414'], peixeg: ['#e8b45c', '#b87a2c'] };
function carne(g: G, id: string, x: number, y: number, k: number): void {
  const [a, b] = CARNE[id];
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  if (id === 'peixeg') {
    bola(g, 0, 0, 22, b, 9.5);
    bola(g, 0, -1, 20.5, a, 8);
    g.fillStyle = b;
    g.beginPath(); g.moveTo(18, 0); g.lineTo(31, -9); g.lineTo(28, 0); g.lineTo(31, 9); g.fill();
    bola(g, -15, -2, 1.4, '#2a1a10');
  } else {
    mancha(g, 0, 0, 20, b, semente(id), 0.12, 13);
    mancha(g, 0, -1, 18, a, semente(id), 0.12, 11);
  }
  g.strokeStyle = b;
  g.lineWidth = 1.8;
  for (const i of [-1, 0, 1]) { g.beginPath(); g.moveTo(i * 9 - 5, 6); g.lineTo(i * 9 + 4, -7); g.stroke(); }
  g.restore();
}
let semLouca = false;
function louca(g: G): void {
  if (semLouca) return;
  bola(g, 50, 52, 46, 'rgba(0,0,0,.18)');
  bola(g, 50, 50, 46, '#f4f2ec');
  bola(g, 50, 50, 36, '#ffffff');
  g.strokeStyle = '#d3dbe2';
  g.lineWidth = 1.4;
  g.beginPath();
  g.arc(50, 50, 36, 0, T);
  g.stroke();
}
const LUGAR: [number, number, number][][] = [[], [[50, 36, 18]], [[34, 36, 17], [66, 36, 17]], [[30, 38, 16], [64, 32, 16], [72, 60, 12]], [[28, 40, 15], [54, 28, 15], [75, 46, 13], [30, 66, 12]], [[27, 42, 15], [50, 27, 14], [74, 40, 13], [75, 65, 11], [28, 68, 12]]];

function massa(g: G): void {
  bola(g, 50, 51.5, 47, 'rgba(0,0,0,.2)');
  bola(g, 50, 50, 46, '#d9a55e');
  bola(g, 50, 50, 43.5, '#f0cf94');
  bola(g, 50, 50, 38, '#f7e2b4');
}

/** O que está sendo montado, ingrediente por ingrediente. */
export function pintaMontagem(g: G, id: string, itens: string[], usa?: string): void {
  const p = PRATOS[id];
  if (p.corpo === 'pizza') {
    massa(g);
    const doce = !itens.includes('molho');
    for (const [k, i] of itens.entries()) {
      if (i === 'molho') mancha(g, 50, 50, 37.5, '#c23a22', 11, 0.03);
      else if (i === 'queijo') {
        mancha(g, 50, 50, 35.5, '#f6d987', 23, 0.06);
        espalha(16, 31, 4, (x, y, _a, q) => bola(g, x, y, 2 + q * 3.4, q > 0.6 ? '#e3ad4e' : '#fdf0bd'));
      } else if (i === 'canela') espalha(60, 33, 17, (x, y) => giro(g, x, y, 0, () => PEDACO.canela(g, 0)));
      else if (i === 'milho') espalha(26, 31, 9, (x, y) => bola(g, x, y, 1.7, '#ffd21f'));
      else {
        const n = i === 'calabresa' || i === 'tomate' || (i === 'banana' && doce) ? 11 : i === 'ovo' ? 5 : 9;
        espalha(n, 30, 31 + k * 7, (x, y, a, q) => giro(g, x, y, a, () => PEDACO[i]?.(g, q)));
      }
    }
    return;
  }
  if (p.casa === 'bar') return copoDeBatida(g, itens, p.cor ?? '#fff');
  if (id === 'misto') {
    fatiaDePao(g);
    itens.forEach((i, k) => giro(g, 50, 50, k * 0.12, () => { g.fillStyle = { manteiga: '#ffe98a', queijo: '#f6cf5a', presunto: '#e88f96' }[i] ?? corDe(i); g.fillRect(-25 + k * 3, -23 + k * 3, 50 - k * 6, 46 - k * 6); }));
    return;
  }
  if (id === 'tapioca' || id === 'cuscuz') {
    louca(g);
    if (itens.includes('goma')) mancha(g, 50, 50, 31, '#fdfaf2', 8, 0.05);
    if (itens.includes('flocao')) { mancha(g, 50, 50, 27, '#f3c33a', 8, 0.05); espalha(50, 24, 5, (x, y) => bola(g, x, y, 1.2, '#ffdf7a')); }
    if (itens.includes('coco')) espalha(30, 24, 6, (x, y, a) => giro(g, x, y, a, () => { g.fillStyle = '#ffffff'; g.fillRect(-4, -0.8, 8, 1.6); g.fillStyle = '#e4dccb'; g.fillRect(-4, 0.8, 8, 0.7); }));
    if (itens.includes('queijo')) espalha(8, 19, 7, (x, y, a) => giro(g, x, y, a, () => { g.fillStyle = '#f6cf5a'; g.fillRect(-5, -2.4, 10, 4.8); }));
    if (itens.includes('manteiga')) { g.fillStyle = '#ffef9a'; g.fillRect(38, 38, 13, 10); }
    if (itens.includes('ovo')) giro(g, 57, 55, 0, () => (g.scale(1.7, 1.7), PEDACO.ovo(g, 0)));
    return;
  }
  louca(g);
  const lados = itens.filter((i) => MONTE[i]);
  const l = LUGAR[Math.min(5, Math.max(lados.length, 3))];
  lados.forEach((i, k) => monte(g, i, ...l[k % l.length]));
  if (usa) carne(g, usa, 50, 70, 0.95);
  itens.filter((i) => !MONTE[i]).forEach((i, k) => {
    const [x, y] = [[74, 62], [28, 66], [58, 47]][k % 3];
    if (i === 'batata' || i === 'macaxeira') for (let q = 0; q < 5; q++) giro(g, x + (q % 3) * 3 - 3, y + q * 2.6 - 5, 0.4 + q * 0.5, () => PEDACO[i](g, 0));
    else giro(g, i === 'ovo' ? 56 : x, i === 'ovo' ? 66 : y, 0, () => (g.scale(1.35, 1.35), PEDACO[i]?.(g, 0)));
  });
}

function fatiaDePao(g: G): void {
  g.fillStyle = 'rgba(0,0,0,.18)';
  g.fillRect(18, 20, 66, 64);
  g.fillStyle = '#b8722e';
  g.beginPath(); g.roundRect(16, 16, 66, 66, 12); g.fill();
  g.fillStyle = '#f8e3b4';
  g.beginPath(); g.roundRect(20, 20, 58, 58, 9); g.fill();
}
function copoDeBatida(g: G, itens: string[], cor: string): void {
  // de lado: copo baixo enchendo em camadas
  g.fillStyle = 'rgba(210,232,240,.55)';
  g.beginPath(); g.moveTo(24, 20); g.lineTo(76, 20); g.lineTo(69, 88); g.lineTo(31, 88); g.fill();
  const tem = (i: string) => itens.includes(i);
  const cheio = itens.filter((i) => ['cachaca', 'polpa', 'leitecoco', 'leitemoca'].includes(i)).length;
  const alto = cheio ? 88 - 18 - cheio * 17 : tem('acucar') ? 82 : 88;
  g.save();
  g.beginPath(); g.moveTo(26, 22); g.lineTo(74, 22); g.lineTo(67.5, 86); g.lineTo(32.5, 86); g.clip();
  if (tem('acucar')) { g.fillStyle = '#fffaf0'; g.fillRect(20, 80, 60, 8); }
  g.globalAlpha = 0.85;
  g.fillStyle = tem('polpa') || tem('leitecoco') || tem('leitemoca') || (tem('limao') && tem('cachaca')) ? cor : '#e8f2f2';
  if (cheio) g.fillRect(20, alto, 60, 90 - alto);
  g.globalAlpha = 1;
  if (tem('polpa')) espalha(14, 20, 3, (x, y) => bola(g, x, y + 12, 1.8, '#2a2a18'), 50, 56);
  if (tem('gelo')) for (const [x, y, a] of [[40, 44, 0.3], [60, 50, 0.9], [48, 64, 0.1]]) giro(g, x, Math.max(y, alto + 6), a, () => PEDACO.gelo(g, 0));
  if (tem('limao')) for (const [x, y] of [[38, 74], [60, 72], [50, 60]]) giro(g, x, y, x, () => PEDACO.limao(g, 0));
  g.restore();
  g.strokeStyle = '#9cb8c2';
  g.lineWidth = 2.4;
  g.beginPath(); g.moveTo(24, 20); g.lineTo(31, 88); g.lineTo(69, 88); g.lineTo(76, 20); g.stroke();
}
function espeto(g: G, cor: string, sombra: string, redondo: boolean): void {
  g.save();
  g.translate(50, 50);
  g.rotate(-0.7);
  g.strokeStyle = '#c99a62';
  g.lineWidth = 3;
  g.beginPath(); g.moveTo(-46, 0); g.lineTo(44, 0); g.stroke();
  for (let i = 0; i < 4; i++) {
    const x = -18 + i * 16;
    g.fillStyle = sombra;
    g.beginPath(); g.roundRect(x - 7.6, -9, 15, 19, redondo ? 7 : 3); g.fill();
    g.fillStyle = cor;
    g.beginPath(); g.roundRect(x - 7, -9, 13, 14, redondo ? 6 : 3); g.fill();
    g.strokeStyle = sombra;
    g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(x - 4, 3); g.lineTo(x + 2, -7); g.stroke();
  }
  g.restore();
}
function vidro(g: G, cor: string, espuma: boolean): void {
  g.fillStyle = 'rgba(215,232,238,.6)';
  g.beginPath(); g.moveTo(28, 12); g.lineTo(72, 12); g.lineTo(66, 90); g.lineTo(34, 90); g.fill();
  g.fillStyle = cor;
  g.beginPath(); g.moveTo(30.5, 24); g.lineTo(69.5, 24); g.lineTo(64, 86); g.lineTo(36, 86); g.fill();
  if (espuma) { g.fillStyle = '#fffaea'; g.beginPath(); g.roundRect(28, 12, 44, 17, 7); g.fill(); espalha(14, 24, 5, (x, y) => bola(g, x, y + 10, 1.2, '#fff0b8')); }
  g.fillStyle = 'rgba(255,255,255,.45)';
  g.fillRect(36, 28, 5, 50);
}

/** O prato pronto, do jeito que aparece na comanda, no balão e em cima da mesa. */
export function pintaPrato(g: G, id: string): void {
  const p = PRATOS[id];
  if (p.corpo === 'pizza') {
    pintaMontagem(g, id, p.monta!);
    return;
  }
  if (p.monta) return pintaMontagem(g, id, p.monta, p.usa);
  if (CARNE[id]) return louca(g), carne(g, id, 50, 50, 1.35);
  switch (id) {
    case 'pao': case 'fornada':
      for (const [x, y, a] of id === 'pao' ? [[50, 50, -0.5]] : [[36, 34, -0.4], [62, 52, -0.6], [38, 70, -0.3]]) giro(g, x, y, a, () => { const k = id === 'pao' ? 1.25 : 0.85; g.scale(k, k); bola(g, 0, 2, 32, '#9a5a20', 14); bola(g, 0, 0, 31, '#dc9a44', 13); bola(g, 0, -2, 22, '#f6d08a', 4); });
      return;
    case 'paodoce': louca(g); bola(g, 50, 50, 24, '#a8602a'); bola(g, 50, 49, 21, '#d98a3a'); g.strokeStyle = '#fff3cf'; g.lineWidth = 5; g.beginPath(); for (let i = 0; i < 40; i++) g.lineTo(50 + Math.cos(i * 0.4) * i * 0.42, 49 + Math.sin(i * 0.4) * i * 0.42); g.stroke(); return;
    case 'bolo': louca(g); g.fillStyle = '#c98a26'; g.beginPath(); g.moveTo(24, 66); g.lineTo(76, 66); g.lineTo(76, 46); g.lineTo(24, 58); g.fill(); g.fillStyle = '#f7cf4c'; g.beginPath(); g.moveTo(24, 58); g.lineTo(76, 46); g.lineTo(62, 32); g.fill(); g.fillStyle = '#fbe08a'; g.fillRect(25, 59, 50, 5); return;
    case 'leite': g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(24, 14, 52, 74, 9); g.fill(); g.strokeStyle = '#b8c8dc'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#2c63b8'; g.fillRect(24, 34, 52, 24); g.fillStyle = '#fff'; g.font = '900 17px Arial'; g.textAlign = 'center'; g.fillText('LEITE', 50, 52); return;
    case 'cafe': bola(g, 50, 82, 38, '#d8dee2', 8); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(22, 34); g.lineTo(74, 34); g.quadraticCurveTo(72, 80, 48, 80); g.quadraticCurveTo(24, 80, 22, 34); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.beginPath(); g.arc(76, 50, 11, -1.4, 1.6); g.stroke(); bola(g, 48, 34, 26, '#e6e2da', 8); bola(g, 48, 35, 22, '#9a6a42', 6); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 3; for (const x of [38, 52]) { g.beginPath(); g.moveTo(x, 24); g.quadraticCurveTo(x + 7, 16, x, 8); g.stroke(); } return;
    case 'paochapa': louca(g); for (const y of [36, 63]) { bola(g, 50, y + 2, 29, '#9a5a20', 12); bola(g, 50, y, 28, '#f3cf86', 11); bola(g, 50, y, 20, '#d98f36', 5); } return;
    case 'espetinho': return espeto(g, '#94482c', '#4a2010', false);
    case 'coalho': return espeto(g, '#fbe6a6', '#c98a3a', false);
    case 'linguica': return espeto(g, '#c2502e', '#7a2414', true);
    case 'cerveja': return vidro(g, '#eeb032', true);
    default:
  }
  if (p.corpo === 'garrafa') {
    g.fillStyle = p.cor!;
    g.beginPath(); g.moveTo(43, 14); g.lineTo(57, 14); g.lineTo(58, 32); g.quadraticCurveTo(70, 42, 69, 54); g.lineTo(68, 92); g.lineTo(32, 92); g.lineTo(31, 54); g.quadraticCurveTo(30, 42, 42, 32); g.fill();
    g.fillStyle = '#f4f1e6'; g.fillRect(31, 52, 38, 20);
    g.fillStyle = '#c62828'; g.fillRect(31, 57, 38, 10);
    g.fillStyle = '#c9ced2'; g.fillRect(41, 8, 18, 8);
    return;
  }
  vidro(g, p.cor ?? '#f2a62a', false);
}

/** Um ingrediente sozinho, para o botão da bancada. */
export function pintaIngrediente(g: G, id: string): void {
  if (MONTE[id]) return monte(g, id, 50, 50, 38);
  if (id === 'molho' || id === 'polpa' || id === 'leitecoco' || id === 'leitemoca' || id === 'acucar' || id === 'queijo' || id === 'goma' || id === 'flocao' || id === 'coco' || id === 'canela' || id === 'manteiga') {
    bola(g, 50, 54, 42, '#8f9aa2', 40);
    bola(g, 50, 50, 42, '#d5dce0', 40);
    mancha(g, 50, 50, 35, corDe(id), semente(id), 0.05);
    if (id === 'queijo' || id === 'coco') espalha(26, 30, 8, (x, y, a) => giro(g, x, y, a, () => { g.fillStyle = id === 'queijo' ? '#fff3c4' : '#ffffff'; g.fillRect(-6, -1.5, 12, 3); g.fillStyle = 'rgba(120,90,40,.25)'; g.fillRect(-6, 1.5, 12, 1); }));
    if (id === 'polpa') espalha(18, 28, 8, (x, y) => bola(g, x, y, 2.6, '#2a2a18', 1.8));
    if (id === 'flocao' || id === 'canela' || id === 'acucar') espalha(40, 32, 8, (x, y) => bola(g, x, y, 1.4, id === 'canela' ? '#5a2c0e' : '#ffffff'));
    return;
  }
  if (id === 'cachaca') {
    g.fillStyle = '#dfeeee'; g.beginPath(); g.moveTo(42, 10); g.lineTo(58, 10); g.lineTo(59, 34); g.lineTo(70, 46); g.lineTo(70, 92); g.lineTo(30, 92); g.lineTo(30, 46); g.lineTo(41, 34); g.fill();
    g.fillStyle = '#2f7d32'; g.fillRect(30, 54, 40, 24); g.fillStyle = '#fff7df'; g.font = '900 13px Arial'; g.textAlign = 'center'; g.fillText('CANA', 50, 70);
    g.fillStyle = '#7a4a26'; g.fillRect(42, 5, 16, 8);
    return;
  }
  const grande = id === 'ovo' || id === 'tomate' || id === 'limao' || id === 'gelo' ? 1 : 0;
  espalha(grande ? 3 : 5, grande ? 21 : 25, semente(id), (x, y, a, k) => giro(g, x, y, a, () => (g.scale(grande ? 2.3 : 1.9, grande ? 2.3 : 1.9), PEDACO[id]?.(g, k))));
}
const corDe = (id: string): string => ({ molho: '#c23a22', polpa: '#f4c02a', leitecoco: '#fbf8f0', leitemoca: '#f3dfae', acucar: '#f7f3ea', queijo: '#f6d987', goma: '#fdfaf2', flocao: '#f3c33a', coco: '#f8f4ea', canela: '#8a4a1c', manteiga: '#ffe98a' })[id] ?? '#cccccc';

export function pintaPratoSujo(g: G): void {
  louca(g);
  mancha(g, 46, 54, 15, 'rgba(150,90,40,.5)', 4, 0.3);
  espalha(9, 24, 6, (x, y) => bola(g, x, y, 1.6, '#a8743a'));
  g.strokeStyle = '#9aa5ab'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(34, 26); g.lineTo(66, 76); g.stroke();
}

/** O mesmo, sem o prato embaixo: do jeito que vai ao fogo. */
export function pintaNoFogo(g: G, id: string): void {
  semLouca = true;
  if (PRATOS[id].usa || !CARNE[id]) pintaPrato(g, id);
  else carne(g, id, 50, 50, 1.9);
  semLouca = false;
}

/** Só a comida de um prato feito, sem a louça. */
export function soComida(g: G, itens: string[], usa?: string): void {
  semLouca = true;
  pintaMontagem(g, 'pfbife', itens, usa);
  semLouca = false;
}
/** Uma pizza com estes ingredientes. */
export const soPizza = (g: G, itens: string[]): void => pintaMontagem(g, 'calabresa', itens);

/** Uma tela de `lado` pontos com um desenho de 100 × 100. */
export function tela(lado: number, pinta: (g: G) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = lado;
  const g = c.getContext('2d')!;
  g.scale(lado / 100, lado / 100);
  pinta(g);
  return c;
}
const guardadas = new Map<string, string>();
/** O desenho pronto para uma imagem da tela. */
export function figura(tipo: 'prato' | 'ingrediente', id: string): string {
  const k = `${tipo}:${id}`;
  let u = guardadas.get(k);
  if (!u) guardadas.set(k, (u = tela(112, (g) => (tipo === 'prato' ? pintaPrato(g, id) : pintaIngrediente(g, id))).toDataURL()));
  return u;
}
