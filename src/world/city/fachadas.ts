import * as THREE from 'three';

/** Texturas das construções: todas numa textura em camadas, uma chamada de desenho por bloco. */
export const FAC = {
  liso: 0, reboco: 1, reboco_velho: 2, tijolo: 3, telha: 4, fibro: 5, laje: 6, enrolar: 7,
  janela_grade: 8, janela_alum: 9, porta: 10, portao: 11, tronco: 12, vitrine: 13, muro: 14, concreto: 15,
  tabua: 16, cobogo: 17, rocha: 18,
} as const;
export type FacName = keyof typeof FAC;
/** Metros por ladrilho (0 = desenho inteiro na peça). */
export const FTILE: Record<FacName, number> = {
  liso: 1, reboco: 5, reboco_velho: 5, tijolo: 2, telha: 2, fibro: 2.2, laje: 5, enrolar: 0,
  janela_grade: 0, janela_alum: 0, porta: 0, portao: 0, tronco: 1.2, vitrine: 0, muro: 4, concreto: 3, tabua: 2, cobogo: 1, rocha: 4,
};
const S = 256;
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
type G = CanvasRenderingContext2D;
function wrap(x: number, y: number, r: number, f: (cx: number, cy: number) => void): void {
  for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) {
    const cx = x + dx, cy = y + dy;
    if (cx + r < 0 || cx - r > S || cy + r < 0 || cy - r > S) continue;
    f(cx, cy);
  }
}
function mancha(g: G, n: number, rgb: string, alpha: number, r0: number, r1: number, seed: number): void {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = r() * S, y = r() * S, rad = r0 + r() * (r1 - r0), a = alpha * (0.4 + 0.6 * r());
    wrap(x, y, rad, (cx, cy) => {
      const gr = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
      gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = gr; g.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    });
  }
}
function pontos(g: G, n: number, cores: string[], seed: number, size = 1.5): void {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    g.fillStyle = cores[Math.floor(r() * cores.length)];
    g.fillRect(r() * S, r() * S, size * (0.5 + r()), size * (0.5 + r()));
  }
}
function trincas(g: G, n: number, cor: string, seed: number): void {
  const r = rng(seed);
  g.strokeStyle = cor; g.lineWidth = 0.8;
  for (let i = 0; i < n; i++) {
    let x = r() * S, y = r() * S;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 7; k++) { x += (r() - 0.5) * 18; y += 4 + r() * 12; g.lineTo(x, y); }
    g.stroke();
  }
}
function escorridos(g: G, n: number, cor: string, seed: number): void {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = r() * S, w = 2 + r() * 7, h = 40 + r() * 150, y = r() * S;
    const gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, `rgba(${cor},${0.05 + r() * 0.1})`); gr.addColorStop(1, `rgba(${cor},0)`);
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    if (y + h > S) { g.save(); g.translate(0, -S); g.fillRect(x, y, w, h); g.restore(); }
  }
}
const DESCASCADO: [number, number, number, number][] = [[52, 214, 15, 1], [82, 226, 9, 2], [176, 205, 11, 3], [214, 70, 8, 4], [120, 120, 6, 5]];
function contorno(x: number, y: number, R: number, k: number): [number, number][] {
  const q = rng(300 + k);
  return Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * 6.283, rr = R * (0.65 + q() * 0.65); return [x + Math.cos(a) * rr * 1.5, y + Math.sin(a) * rr] as [number, number]; });
}
function descasca(g: G, x: number, y: number, R: number, k: number, cor = '#b4aa9b'): void {
  g.beginPath(); for (const [a, b] of contorno(x, y, R, k)) g.lineTo(a, b); g.closePath(); g.fillStyle = cor; g.fill();
  g.strokeStyle = 'rgba(70,60,50,0.4)'; g.lineWidth = 1; g.stroke();
}
const PAINT: Record<FacName, (g: G) => void> = {
  liso: (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, S, S); },
  reboco: (g) => {
    g.fillStyle = '#f0eeea'; g.fillRect(0, 0, S, S);
    mancha(g, 16, '255,255,255', 0.35, 20, 60, 1); mancha(g, 14, '120,105,85', 0.12, 24, 70, 2);
    pontos(g, 9000, ['rgba(255,255,255,0.20)', 'rgba(70,60,45,0.05)', 'rgba(70,60,45,0.08)'], 3, 1.3);
    escorridos(g, 16, '70,62,50', 4); trincas(g, 2, 'rgba(70,60,50,0.18)', 5);
  },
  reboco_velho: (g) => {
    g.fillStyle = '#ece8e0'; g.fillRect(0, 0, S, S);
    mancha(g, 16, '110,95,75', 0.17, 24, 70, 11); mancha(g, 7, '60,66,50', 0.16, 14, 44, 12);
    pontos(g, 9000, ['rgba(255,255,255,0.18)', 'rgba(60,50,40,0.08)'], 13, 1.4);
    escorridos(g, 26, '55,50,40', 15); trincas(g, 4, 'rgba(60,50,40,0.32)', 16);
    // tinta descascada: aparece o cimento (alfa quase 1 marca "não tinge")
    for (const [x, y, R, k] of DESCASCADO) descasca(g, x, y, R, k);
  },
  tijolo: (g) => {
    g.fillStyle = '#978d80'; g.fillRect(0, 0, S, S);
    const r = rng(21), h = S / 20, w = S / 10, cs = ['#c98058', '#d28c62', '#bd7049', '#cb8259', '#c2764f', '#d9986f'];
    for (let y = 0; y < 20; y++) for (let x = -1; x < 11; x++) {
      const off = y % 2 ? w / 2 : 0;
      g.fillStyle = cs[Math.floor(r() * cs.length)];
      const px = x * w + off + 0.9, py = y * h + 0.9;
      g.fillRect(px, py, w - 1.9, h - 1.9);
      g.fillStyle = 'rgba(255,220,190,0.18)'; g.fillRect(px, py, w - 1.9, 1.6);
      g.fillStyle = 'rgba(50,25,15,0.22)'; for (let k = 1; k < 4; k++) g.fillRect(px, py + (k * h) / 4, w - 1.9, 0.8);
    }
    mancha(g, 9, '70,55,45', 0.2, 20, 60, 22); pontos(g, 2500, ['rgba(180,172,160,0.4)', 'rgba(60,35,25,0.2)'], 23, 1.8);
  },
  telha: (g) => {
    g.fillStyle = '#7d6a60'; g.fillRect(0, 0, S, S);
    const r = rng(31), cw = S / 10, rh = S / 5;
    for (let c = 0; c < 10; c++) for (let q = 0; q < 5; q++) {
      const k = 0.8 + r() * 0.32, x = c * cw, y = q * rh;
      const gr = g.createLinearGradient(x, 0, x + cw, 0);
      const t = (v: number) => `rgb(${Math.min(255, 250 * v * k)},${Math.min(255, 238 * v * k)},${Math.min(255, 230 * v * k)})`;
      gr.addColorStop(0, t(0.42)); gr.addColorStop(0.25, t(0.85)); gr.addColorStop(0.5, t(1.05)); gr.addColorStop(0.75, t(0.88)); gr.addColorStop(1, t(0.4));
      g.fillStyle = gr; g.fillRect(x, y, cw + 0.5, rh + 0.5);
      g.fillStyle = 'rgba(40,20,12,0.55)'; g.beginPath(); g.ellipse(x + cw / 2, y + 1, cw * 0.52, 4.2, 0, 0, Math.PI); g.fill();
      g.fillStyle = 'rgba(255,240,225,0.3)'; g.fillRect(x + cw * 0.3, y + 6, cw * 0.4, 1.5);
    }
    mancha(g, 14, '30,28,22', 0.34, 10, 40, 32); pontos(g, 1500, ['rgba(40,36,28,0.35)', 'rgba(255,245,230,0.2)'], 33, 2.4);
  },
  fibro: (g) => {
    for (let x = 0; x < S; x++) {
      const v = 0.78 + 0.22 * Math.sin((x / S) * Math.PI * 2 * 12);
      g.fillStyle = `rgb(${235 * v},${235 * v},${230 * v})`; g.fillRect(x, 0, 1, S);
    }
    g.fillStyle = 'rgba(40,40,38,0.5)'; g.fillRect(0, 0, S, 3); g.fillRect(0, S * 0.5, S, 2.5);
    g.fillStyle = 'rgba(40,40,38,0.35)'; g.fillRect(0, 0, 2, S); g.fillRect(S / 2, 0, 2, S);
    mancha(g, 16, '50,48,40', 0.3, 14, 50, 41); escorridos(g, 20, '45,42,35', 42);
  },
  laje: (g) => {
    g.fillStyle = '#eeebe4'; g.fillRect(0, 0, S, S);
    mancha(g, 16, '70,66,58', 0.26, 16, 60, 51); mancha(g, 6, '40,44,34', 0.24, 10, 34, 52);
    pontos(g, 8000, ['rgba(255,255,255,0.3)', 'rgba(60,55,45,0.16)'], 53, 1.8);
    g.fillStyle = 'rgba(70,64,55,0.35)'; g.fillRect(0, 0, S, 1.5); g.fillRect(0, 0, 1.5, S); g.fillRect(0, S / 2, S, 1);
    trincas(g, 4, 'rgba(60,55,48,0.4)', 54);
  },
  enrolar: (g) => {
    for (let y = 0; y < S; y += 8) {
      const gr = g.createLinearGradient(0, y, 0, y + 8);
      gr.addColorStop(0, '#8d9296'); gr.addColorStop(0.35, '#dfe3e6'); gr.addColorStop(0.75, '#a9aeb2'); gr.addColorStop(1, '#5c6165');
      g.fillStyle = gr; g.fillRect(0, y, S, 8);
    }
    mancha(g, 9, '110,70,40', 0.22, 8, 30, 61);
    const gr = g.createLinearGradient(0, S * 0.8, 0, S); gr.addColorStop(0, 'rgba(70,50,35,0)'); gr.addColorStop(1, 'rgba(70,50,35,0.5)');
    g.fillStyle = gr; g.fillRect(0, S * 0.8, S, S * 0.2);
    g.fillStyle = '#4d5256'; g.fillRect(0, 0, 7, S); g.fillRect(S - 7, 0, 7, S); g.fillRect(0, S - 8, S, 8);
  },
  janela_grade: (g) => {
    g.fillStyle = '#d9d3c6'; g.fillRect(0, 0, S, S);
    g.fillStyle = '#6a4a31'; g.fillRect(12, 10, S - 24, S - 34);
    const v = (x: number, w: number) => {
      const gr = g.createLinearGradient(x, 20, x + w, 220);
      gr.addColorStop(0, '#5f7683'); gr.addColorStop(0.45, '#2c3a43'); gr.addColorStop(0.55, '#46596a'); gr.addColorStop(1, '#1d262c');
      g.fillStyle = gr; g.fillRect(x, 22, w, S - 58);
    };
    v(24, 98); v(134, 98);
    g.strokeStyle = '#ece9e2'; g.lineWidth = 5;
    for (let i = 0; i < 9; i++) { const x = 20 + i * 27; g.beginPath(); g.moveTo(x, 12); g.lineTo(x, S - 26); g.stroke(); }
    g.lineWidth = 6; for (const y of [18, 88, 160, S - 32]) { g.beginPath(); g.moveTo(12, y); g.lineTo(S - 12, y); g.stroke(); }
    g.strokeStyle = 'rgba(30,25,20,0.4)'; g.lineWidth = 1.5;
    for (let i = 0; i < 9; i++) { const x = 23 + i * 27; g.beginPath(); g.moveTo(x, 12); g.lineTo(x, S - 26); g.stroke(); }
    g.fillStyle = '#c9c1b2'; g.fillRect(0, S - 24, S, 16); g.fillStyle = 'rgba(40,32,24,0.55)'; g.fillRect(0, S - 8, S, 8); g.fillRect(12, 10, S - 24, 6);
  },
  janela_alum: (g) => {
    g.fillStyle = '#cfd3d4'; g.fillRect(0, 0, S, S);
    for (const x of [12, 132]) {
      const gr = g.createLinearGradient(x, 0, x + 112, S);
      gr.addColorStop(0, '#86a2b2'); gr.addColorStop(0.4, '#34444f'); gr.addColorStop(0.5, '#5d7787'); gr.addColorStop(1, '#212b32');
      g.fillStyle = gr; g.fillRect(x, 12, 112, S - 24);
    }
    g.fillStyle = 'rgba(20,20,20,0.35)'; g.fillRect(12, 12, S - 24, 7); g.fillRect(124, 12, 3, S - 24);
  },
  porta: (g) => {
    g.fillStyle = '#bdb5a6'; g.fillRect(0, 0, S, S); g.fillStyle = '#f2efe8'; g.fillRect(16, 9, S - 32, S - 9);
    for (const [y, h] of [[20, 62], [92, 62], [164, 78]] as const) for (const x of [34, 136]) {
      g.fillStyle = 'rgba(0,0,0,0.42)'; g.fillRect(x, y, 86, h); g.fillStyle = '#d4d0c8'; g.fillRect(x + 6, y + 6, 78, h - 8);
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x + 6, y + h - 4, 80, 3);
    }
    for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(40,20,10,0.10)'; g.fillRect(16 + ((i * 37) % 224), 9, 1.5, S); }
    g.fillStyle = '#e0c060'; g.beginPath(); g.arc(218, 140, 8, 0, 7); g.fill(); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(16, 9, 5, S); g.fillRect(16, 9, S - 32, 5);
  },
  portao: (g) => {
    g.fillStyle = '#e4e2dd'; g.fillRect(0, 0, S, S);
    for (let x = 0; x < S; x += 16) { g.fillStyle = 'rgba(0,0,0,0.42)'; g.fillRect(x, 0, 4, S); g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(x + 4, 0, 3, S); }
    g.fillStyle = '#f7f6f2'; for (const y of [0, 86, 170, S - 12]) { g.fillRect(0, y, S, 12); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, y + 12, S, 3); g.fillStyle = '#f7f6f2'; }
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(S / 2 - 2, 0, 4, S);
    mancha(g, 8, '110,60,30', 0.28, 6, 24, 71);
  },
  tronco: (g) => {
    g.fillStyle = '#d8d0c4'; g.fillRect(0, 0, S, S);
    const r = rng(81);
    for (let i = 0; i < 260; i++) { g.fillStyle = r() < 0.6 ? 'rgba(50,38,26,0.35)' : 'rgba(255,248,235,0.3)'; g.fillRect(r() * S, r() * S, 1 + r() * 3, 14 + r() * 50); }
  },
  vitrine: (g) => {
    g.fillStyle = '#dfe2e3'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 4; i++) {
      const x = 4 + i * 63, gr = g.createLinearGradient(x, 0, x + 58, S);
      gr.addColorStop(0, '#8fb0c0'); gr.addColorStop(0.45, '#3d525f'); gr.addColorStop(0.55, '#6b8797'); gr.addColorStop(1, '#2a363e');
      g.fillStyle = gr; g.fillRect(x, 8, 58, S - 20);
    }
  },
  muro: (g) => { PAINT.reboco_velho(g); },
  concreto: (g) => {
    g.fillStyle = '#e9e6df'; g.fillRect(0, 0, S, S);
    mancha(g, 12, '80,76,68', 0.2, 16, 50, 91); pontos(g, 6000, ['rgba(255,255,255,0.3)', 'rgba(60,56,48,0.2)'], 92, 1.6);
  },
  tabua: (g) => {
    // tábuas deitadas de 20 cm, com veios, emendas e pregos
    const r = rng(101), h = S / 10;
    for (let q = 0; q < 10; q++) {
      const k = 0.78 + r() * 0.3, y = q * h;
      g.fillStyle = `rgb(${232 * k},${222 * k},${208 * k})`; g.fillRect(0, y, S, h);
      for (let i = 0; i < 26; i++) { g.fillStyle = r() < 0.65 ? 'rgba(60,42,28,0.22)' : 'rgba(255,246,230,0.25)'; g.fillRect(r() * S - 30, y + r() * h, 30 + r() * 90, 0.9); }
      const e = r() * S;
      g.fillStyle = 'rgba(30,20,12,0.7)'; g.fillRect(e, y, 1.8, h); g.fillRect(0, y + h - 2, S, 2);
      g.fillStyle = 'rgba(40,34,30,0.8)'; for (const d of [-5, 6]) for (const v of [5, h - 7]) g.fillRect(e + d, y + v, 2, 2);
    }
    mancha(g, 8, '50,40,30', 0.2, 14, 40, 102);
  },
  cobogo: (g) => {
    // blocos vazados de 25 cm: moldura, sombra dentro do furo e a cruz do meio
    g.fillStyle = '#efece4'; g.fillRect(0, 0, S, S);
    const h = S / 4;
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      g.fillStyle = 'rgba(60,50,40,0.4)'; g.fillRect(x * h, y * h, h, 1.5); g.fillRect(x * h, y * h, 1.5, h);
      for (const [a, b] of [[8, 8], [36, 8], [8, 36], [36, 36]]) {
        g.fillStyle = '#2b2620'; g.beginPath(); g.roundRect(x * h + a, y * h + b, 20, 20, a === b ? [12, 2, 12, 2] : [2, 12, 2, 12]); g.fill();
        g.fillStyle = 'rgba(200,188,168,0.55)'; g.fillRect(x * h + a + 3, y * h + b + 16, 15, 3);
      }
    }
    mancha(g, 8, '90,75,55', 0.16, 20, 60, 111);
  },
  rocha: (g) => {
    // pedra bruta: manchas grandes, grão, rachas com a beira clara e líquen (a cor vem do vértice)
    g.fillStyle = '#d6d2ca'; g.fillRect(0, 0, S, S);
    mancha(g, 26, '70,64,56', 0.3, 14, 58, 121); mancha(g, 18, '255,252,242', 0.3, 10, 40, 122);
    pontos(g, 7000, ['rgba(255,255,255,0.28)', 'rgba(50,46,40,0.3)', 'rgba(110,98,80,0.3)'], 123, 2.2);
    const r = rng(124);
    for (let i = 0; i < 26; i++) {
      let x = r() * S, y = r() * S, a = (r() < 0.65 ? 1.45 : 0.1) + (r() - 0.5) * 0.9;
      const P: [number, number][] = [[x, y]];
      for (let k = 0; k < 9; k++) { a += (r() - 0.5) * 1.1; x += Math.cos(a) * 12; y += Math.sin(a) * 12; P.push([x, y]); }
      for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) for (const [o, c, w] of [[1.6, 'rgba(255,252,240,0.4)', 1.4], [0, 'rgba(38,33,28,0.6)', 0.8 + (i % 3) * 0.8]] as const) {
        g.strokeStyle = c; g.lineWidth = w; g.beginPath();
        P.forEach(([u, v], k) => (k ? g.lineTo(u + dx + o, v + dy + o) : g.moveTo(u + dx + o, v + dy + o)));
        g.stroke();
      }
    }
    mancha(g, 16, '150,160,110', 0.28, 4, 14, 125);
  },
};
/** Parte que acende à noite (vidro) de cada camada, em frações do desenho. */
const VIDRO: Partial<Record<FacName, [number, number, number, number][]>> = {
  janela_grade: [[24, 22, 98, 198], [134, 22, 98, 198]], janela_alum: [[12, 12, 112, 232], [132, 12, 112, 232]],
  vitrine: [[4, 8, 58, 236], [67, 8, 58, 236], [130, 8, 58, 236], [193, 8, 58, 236]],
};
let cached: THREE.DataArrayTexture | null = null;
export function facTexture(): THREE.DataArrayTexture {
  if (cached) return cached;
  const names = Object.keys(FAC) as FacName[];
  const data = new Uint8Array(S * S * 4 * names.length);
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  for (const n of names) {
    g.save(); g.clearRect(0, 0, S, S); PAINT[n](g); g.restore();
    const img = g.getImageData(0, 0, S, S).data;
    const v = VIDRO[n];
    let mask: Uint8ClampedArray | null = null;
    if (n === 'reboco_velho' || n === 'muro') {
      g.clearRect(0, 0, S, S); for (const [x, y, R, k] of DESCASCADO) descasca(g, x, y, R, k, '#000');
      mask = g.getImageData(0, 0, S, S).data;
    }
    for (let i = 0; i < S * S; i++) {
      const x = i % S, y = (i / S) | 0;
      img[i * 4 + 3] = v ? (v.some(([a, b, w, h]) => x >= a && x < a + w && y >= b && y < b + h) && img[i * 4] < 150 ? 255 : 0) : mask ? 255 - mask[i * 4 + 3] : 255;
    }
    const L = FAC[n];
    for (let y = 0; y < S; y++) { const s = (S - 1 - y) * S * 4; data.set(img.subarray(s, s + S * 4), (L * S * S + y * S) * 4); }
  }
  const t = new THREE.DataArrayTexture(data, S, S, names.length);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  cached = t;
  return t;
}
/**
 * Recortes (folhas, grades e cercas) numa imagem só. Metade de cima: um galho cheio, uma palma de
 * coqueiro, um leque de carnaúba e uma folha de bananeira. Embaixo, duas faixas que se repetem a
 * cada 4 m: grade de ferro e cerca de estaca com arame.
 */
export const RECORTE = {
  /** v (de baixo para cima) onde começa e termina cada faixa, com uma folga para não misturar. */
  grade: [0.2535, 0.4965] as const,
  cerca: [0.0035, 0.2465] as const,
  /** Metros de muro por volta da textura. */
  passo: 4,
};
const L = 1024;
const LIMIAR = 0.42;

function pintaRecortes(): ImageData {
  const c = document.createElement('canvas');
  c.width = c.height = L;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const r = rng(7);
  const folha = (x: number, y: number, a: number, len: number, w: number, v: number) => {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.fillStyle = `rgb(${v * 0.96},${v},${v * 0.86})`;
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(len * 0.5, -w, len, 0);
    g.quadraticCurveTo(len * 0.5, w, 0, 0);
    g.fill();
    g.strokeStyle = 'rgba(255,255,230,0.25)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(len, 0);
    g.stroke();
    g.restore();
  };
  // galho: hastes e três camadas de folhas (as de trás mais escuras)
  g.strokeStyle = '#6a5a44';
  g.lineWidth = 7;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.283 + r() * 0.4;
    g.beginPath();
    g.moveTo(256, 256);
    g.quadraticCurveTo(256 + Math.cos(a) * 90, 256 + Math.sin(a) * 90 + 12, 256 + Math.cos(a) * 190, 256 + Math.sin(a) * 180);
    g.stroke();
  }
  for (let p = 0; p < 3; p++) {
    for (let i = 0; i < 430; i++) {
      const a = r() * 6.283;
      const d = Math.pow(r(), 0.62) * 212 * (0.82 + 0.18 * Math.sin(a * 5 + 1) + 0.08 * Math.sin(a * 11));
      folha(256 + Math.cos(a) * d, 256 + Math.sin(a) * d, a + (r() - 0.5) * 2.2, 26 + r() * 22, 7 + r() * 6, (p === 0 ? 105 : p === 1 ? 165 : 215) + r() * 40);
    }
  }
  // palma de coqueiro (512..768): nervura no meio, da base à ponta, e folíolos virados para a ponta
  for (let i = 0; i < 60; i++) {
    const t = i / 60;
    const y = 502 - t * 470;
    const len = 122 * Math.pow(Math.min(1, Math.max(0, (t - 0.06) * 4.5)), 0.6) * (1 - 0.6 * t * t);
    if (len < 6) continue;
    for (const s of [-1, 1]) {
      const a = 1.0 - 0.4 * t + (r() - 0.5) * 0.14;
      const dx = Math.sin(a) * len * s;
      const dy = -Math.cos(a) * len;
      const v = 125 + r() * 110;
      const w = 5.4 - t * 1.8;
      g.fillStyle = `rgb(${v * 0.98},${v},${v * 0.74})`;
      g.beginPath();
      g.moveTo(640, y + w);
      g.quadraticCurveTo(640 + dx * 0.55, y + dy * 0.45 + w, 640 + dx, y + dy * 0.8 + 6);
      g.quadraticCurveTo(640 + dx * 0.5, y + dy * 0.45 - w, 640, y - w);
      g.fill();
    }
  }
  g.strokeStyle = '#d2cb92';
  g.lineCap = 'round';
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(640, 511);
  g.lineTo(640, 300);
  g.stroke();
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(640, 300);
  g.lineTo(640, 30);
  g.stroke();
  // leque de carnaúba (768..1024, em cima): o talo e as pontas abertas em volta
  g.strokeStyle = '#b3ad83';
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(896, 255);
  g.lineTo(896, 146);
  g.stroke();
  for (let i = 0; i < 30; i++) {
    folha(896, 146, -Math.PI / 2 + (i / 29 - 0.5) * 5.3, 104 + r() * 16, 12, 140 + (i % 2) * 42 + r() * 40);
  }
  // folha de bananeira (768..1024, embaixo): larga, com a nervura clara e rasgos na beira
  g.save();
  g.beginPath();
  g.moveTo(896, 508);
  g.bezierCurveTo(772, 470, 782, 300, 896, 262);
  g.bezierCurveTo(1010, 300, 1020, 470, 896, 508);
  g.clip();
  const lam = g.createLinearGradient(780, 0, 1012, 0);
  lam.addColorStop(0, '#c9d8a6');
  lam.addColorStop(0.46, '#a9ba86');
  lam.addColorStop(0.54, '#dbe6b8');
  lam.addColorStop(1, '#b5c592');
  g.fillStyle = lam;
  g.fillRect(768, 256, 256, 256);
  g.lineWidth = 1.4;
  for (let y = 250; y < 520; y += 7) {
    g.strokeStyle = r() < 0.5 ? 'rgba(60,80,30,0.3)' : 'rgba(255,255,220,0.25)';
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(896, y);
      g.lineTo(896 + s * 128, y - 34);
      g.stroke();
    }
  }
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 13; i++) {
    const s = i % 2 ? 1 : -1;
    const y = 296 + i * 14 + r() * 8;
    const w = 3 + r() * 7;
    g.beginPath();
    g.moveTo(896 + s * (26 + r() * 40), y);
    g.lineTo(896 + s * 128, y - 32 - w);
    g.lineTo(896 + s * 128, y - 32 + w);
    g.fill();
  }
  g.globalCompositeOperation = 'source-over';
  g.strokeStyle = '#e6e6b4';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(896, 510);
  g.lineTo(896, 268);
  g.stroke();
  g.restore();
  // grade: barras a cada 12,5 cm com ponta de lança e três travessas (a cor vem do vértice)
  g.save();
  g.beginPath();
  g.rect(0, 512, L, 256);
  g.clip();
  g.clearRect(0, 512, L, 256);
  for (let i = 0; i < 32; i++) {
    const x = i * 32 + 16;
    g.fillStyle = '#ffffff';
    g.fillRect(x - 3, 530, 6, 240);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(x + 1, 530, 2, 240);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(x - 6, 536);
    g.lineTo(x, 514);
    g.lineTo(x + 6, 536);
    g.fill();
  }
  for (const y of [546, 652, 752]) {
    g.fillStyle = '#ffffff';
    g.fillRect(0, y, L, 8);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(0, y + 6, L, 3);
  }
  for (let i = 0; i < 70; i++) {
    g.fillStyle = 'rgba(120,62,28,0.5)';
    g.globalCompositeOperation = 'source-atop';
    g.fillRect(r() * L, 512 + r() * 256, 3 + r() * 5, 4 + r() * 12);
  }
  g.restore();
  // cerca: estacas tortas e quatro fios de arame farpado
  g.save();
  g.beginPath();
  g.rect(0, 768, L, 256);
  g.clip();
  g.clearRect(0, 768, L, 256);
  g.strokeStyle = '#8d8a84';
  for (const y of [806, 856, 906, 960]) {
    g.lineWidth = 3;
    g.beginPath();
    for (let i = 0; i <= 6; i++) g.lineTo((i * L) / 6, y + (i % 2 ? 5 : 0));
    g.stroke();
    g.lineWidth = 2;
    for (let x = 12; x < L; x += 40) {
      g.beginPath();
      g.moveTo(x - 4, y - 3);
      g.lineTo(x + 5, y + 8);
      g.stroke();
    }
  }
  for (let i = 0; i < 3; i++) {
    const x = 170 + i * 341;
    const t = (r() - 0.5) * 16;
    g.fillStyle = '#77604a';
    g.beginPath();
    g.moveTo(x - 13, 1024);
    g.lineTo(x - 10 + t, 780 + r() * 12);
    g.lineTo(x + 10 + t, 784);
    g.lineTo(x + 13, 1024);
    g.fill();
    g.fillStyle = 'rgba(40,28,18,0.45)';
    g.beginPath();
    g.moveTo(x + 3, 1024);
    g.lineTo(x + 3 + t, 784);
    g.lineTo(x + 10 + t, 784);
    g.lineTo(x + 13, 1024);
    g.fill();
  }
  g.restore();
  return g.getImageData(0, 0, L, L);
}

/** Regiões da imagem (x0, y0, x1, y1 em frações, de baixo para cima): cada uma guarda o seu "quanto é cheio". */
const REGIOES: [number, number, number, number][] = [
  [0, 0.5, 0.5, 1],
  [0.5, 0.5, 0.75, 1],
  [0.75, 0.75, 1, 1],
  [0.75, 0.5, 1, 0.75],
  [0, 0.25, 1, 0.5],
  [0, 0, 1, 0.25],
];

/**
 * A textura dos recortes, com as versões reduzidas feitas à mão: de longe a média de folha e vazio
 * ficaria abaixo do limiar e a copa sumiria; aqui cada redução guarda a mesma parte cheia.
 */
export function folhaTexture(): THREE.DataTexture {
  const img = pintaRecortes().data;
  // de baixo para cima, e a cor das bordas emendada para dentro do vazio
  let cur = new Float32Array(L * L * 4);
  for (let y = 0; y < L; y++) {
    const s = (L - 1 - y) * L * 4;
    for (let x = 0; x < L; x++) {
      const a = img[s + x * 4 + 3] / 255;
      const d = (y * L + x) * 4;
      cur[d] = img[s + x * 4] * a;
      cur[d + 1] = img[s + x * 4 + 1] * a;
      cur[d + 2] = img[s + x * 4 + 2] * a;
      cur[d + 3] = a;
    }
  }
  const media = REGIOES.map(([x0, y0, x1, y1]) => {
    let r = 0;
    let g = 0;
    let b = 0;
    let a = 0;
    let cheio = 0;
    let n = 0;
    for (let y = y0 * L; y < y1 * L; y += 2) {
      for (let x = x0 * L; x < x1 * L; x += 2) {
        const d = (y * L + x) * 4;
        r += cur[d];
        g += cur[d + 1];
        b += cur[d + 2];
        a += cur[d + 3];
        if (cur[d + 3] > LIMIAR) cheio++;
        n++;
      }
    }
    return { cor: [r / a, g / a, b / a], cheio: cheio / n };
  });
  const niveis: { data: Uint8Array; width: number; height: number }[] = [];
  for (let S2 = L; ; S2 >>= 1) {
    const out = new Uint8Array(S2 * S2 * 4);
    REGIOES.forEach(([x0, y0, x1, y1], q) => {
      const X0 = Math.floor(x0 * S2);
      const X1 = Math.max(X0 + 1, Math.floor(x1 * S2));
      const Y0 = Math.floor(y0 * S2);
      const Y1 = Math.max(Y0 + 1, Math.floor(y1 * S2));
      let k = 1;
      if (S2 < L && S2 >= 8) {
        // fator que deixa a mesma fração de pontos acima do limiar
        const hist = new Uint32Array(256);
        let n = 0;
        for (let y = Y0; y < Y1; y++) {
          for (let x = X0; x < X1; x++) {
            hist[Math.min(255, Math.round(cur[(y * S2 + x) * 4 + 3] * 255))]++;
            n++;
          }
        }
        let melhor = Infinity;
        let ac = 0;
        for (let v = 255; v >= 1; v--) {
          ac += hist[v];
          const e = Math.abs(ac / n - media[q].cheio);
          if (e < melhor) {
            melhor = e;
            k = (LIMIAR + 0.02) / (v / 255);
          }
        }
        // melhor sumir do que virar uma parede cheia
        if (melhor > media[q].cheio) k = 0;
      }
      for (let y = Y0; y < Y1; y++) {
        for (let x = X0; x < X1; x++) {
          const d = (y * S2 + x) * 4;
          const a = cur[d + 3];
          const m = media[q].cor;
          for (let c = 0; c < 3; c++) out[d + c] = a > 0.02 ? Math.min(255, cur[d + c] / a) : m[c];
          out[d + 3] = Math.min(255, a * k * 255);
        }
      }
    });
    niveis.push({ data: out, width: S2, height: S2 });
    if (S2 === 1) break;
    const H = S2 >> 1;
    const prox = new Float32Array(H * H * 4);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < H; x++) {
        const d = (y * H + x) * 4;
        const a = (y * 2 * S2 + x * 2) * 4;
        for (let c = 0; c < 4; c++) prox[d + c] = (cur[a + c] + cur[a + 4 + c] + cur[a + S2 * 4 + c] + cur[a + S2 * 4 + 4 + c]) / 4;
      }
    }
    cur = prox;
  }
  const t = new THREE.DataTexture(niveis[0].data, L, L);
  t.mipmaps = niveis as unknown as typeof t.mipmaps;
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = false;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
