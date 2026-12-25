import type { CityData, Rings, Via } from '../world/city/CityData';

/**
 * Minimapa redondo (como o radar dos GTA): a cidade inteira desenhada uma vez num canvas e, a
 * cada atualização, o pedaço em volta do jogador girado com a câmera (a frente fica para cima).
 * A pé mostra uns 55 m em volta; dirigindo rápido, afasta até uns 140 m; voando alto, até 420 m.
 */

/** Metros por pixel do mapa pré-desenhado. */
export const MPP = 2;
export const AVENUES = new Set(['anel', 'beiramar', 'av_comercial', 'av_bairro']);

/** Cores de uma via no mapa: miolo e contorno (vias de pedestre não têm contorno). */
export function viaStyle(v: Via): { fill: string; edge: string | null } {
  if (v.pedestre) return { fill: '#e8dfcc', edge: null };
  const av = AVENUES.has(v.tipo);
  return {
    fill: av ? '#f6dd92' : v.piso === 'terra' || v.piso === 'areia' ? '#e3c899' : '#f3f0e8',
    edge: av ? '#7d6c43' : '#6f6a60',
  };
}
const GROUND = [
  [216, 201, 160], // areia
  [157, 181, 122], // grama
  [185, 149, 108], // terra
  [125, 154, 92], // mato
  [194, 189, 178], // cimento
  [239, 227, 191], // praia
  [154, 148, 136], // pedra
  [79, 143, 179], // água
];
const WATER = '#4f8fb3';

/** Uma parada das entregas nos mapas. */
export interface Parada {
  x: number;
  z: number;
  n: string;
  cor: string;
}

/** A linha do caminho, com beirada escura para aparecer em cima de qualquer rua. */
export function riscaRota(g: CanvasRenderingContext2D, pts: { x: number; z: number }[], X: (x: number) => number, Y: (z: number) => number, grossa: number, cor = '#ffc72e'): void {
  g.lineJoin = g.lineCap = 'round';
  for (const [c, w] of [['rgba(60,38,0,.75)', grossa * 1.55], [cor, grossa]] as const) {
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(X(p.x), Y(p.z)) : g.moveTo(X(p.x), Y(p.z))));
    g.strokeStyle = c;
    g.lineWidth = w;
    g.stroke();
  }
}

/** Bolinha numerada de uma parada. */
export function numeroNoMapa(g: CanvasRenderingContext2D, x: number, y: number, r: number, p: { n: string; cor: string }): void {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = p.cor;
  g.fill();
  g.lineWidth = r * 0.22;
  g.strokeStyle = '#ffffff';
  g.stroke();
  g.fillStyle = '#ffffff';
  g.font = `bold ${Math.round(r * 1.35)}px sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(p.n, x, y + r * 0.06);
}

export class Minimap {
  private el: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  /** A cidade inteira desenhada (o mapa grande usa o mesmo). */
  readonly base: HTMLCanvasElement;
  /** Só o chão, a água e as praças, sem as ruas (o mapa grande, de perto, redesenha as ruas nítidas). */
  readonly ground: HTMLCanvasElement;
  /** Ponto marcado no mapa grande (aparece aqui também; na borda, se estiver longe). */
  mark: { x: number; z: number } | null = null;
  /** Ponto amarelo do trabalho de agora. */
  guia: { x: number; z: number } | null = null;
  /** Caminho das entregas pelas ruas, e as paradas numeradas dele. */
  rota: { x: number; z: number }[] | null = null;
  paradas: Parada[] = [];
  /** Viaturas e policiais atrás de quem joga. */
  policia: { x: number; z: number }[] = [];
  /** Tocar ou clicar no minimapa abre o mapa grande. */
  onOpen: (() => void) | null = null;
  private size = 0;
  private dpr = 1;
  /** Raio mostrado (m). */
  private radius = 55;
  private wait = 0;

  constructor(
    private data: CityData,
    private touch: boolean,
  ) {
    this.ground = this.render();
    this.base = this.withStreets(this.ground);
    this.el = document.createElement('canvas');
    this.el.className = 'minimap';
    this.el.title = 'Abrir o mapa (M)';
    this.el.addEventListener('click', () => this.onOpen?.());
    document.body.appendChild(this.el);
    this.g = this.el.getContext('2d')!;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  private resize(): void {
    const r = this.el.getBoundingClientRect();
    this.size = Math.round(r.width) || (this.touch ? 104 : 168);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.el.width = Math.round(this.size * this.dpr);
    this.el.height = Math.round(this.size * this.dpr);
  }

  /** Desenha o chão da cidade inteira, com água e praças (uma vez). */
  private render(): HTMLCanvasElement {
    const d = this.data;
    const W = Math.ceil(d.width / MPP);
    const H = Math.ceil(d.depth / MPP);
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d')!;

    // chão: tipo de cada ponto da grade de 5 m com o relevo sombreado (luz do noroeste)
    const small = document.createElement('canvas');
    small.width = d.nx;
    small.height = d.nz;
    const sg = small.getContext('2d')!;
    const img = sg.createImageData(d.nx, d.nz);
    const hs = d.heights;
    for (let i = 0; i < d.nz; i++) {
      for (let j = 0; j < d.nx; j++) {
        const k = i * d.nx + j;
        const t = d.ground[k] & 7;
        const hx = (hs[i * d.nx + Math.min(d.nx - 1, j + 1)] - hs[i * d.nx + Math.max(0, j - 1)]) / (2 * d.step);
        const hz = (hs[Math.min(d.nz - 1, i + 1) * d.nx + j] - hs[Math.max(0, i - 1) * d.nx + j]) / (2 * d.step);
        const shade = t === 7 ? 1 : Math.max(0.72, Math.min(1.18, 1 + (hx + hz) * 0.9));
        const col = GROUND[t];
        img.data[k * 4] = Math.min(255, col[0] * shade);
        img.data[k * 4 + 1] = Math.min(255, col[1] * shade);
        img.data[k * 4 + 2] = Math.min(255, col[2] * shade);
        img.data[k * 4 + 3] = 255;
      }
    }
    sg.putImageData(img, 0, 0);
    const cell = d.step / MPP;
    g.imageSmoothingEnabled = true;
    g.drawImage(small, -cell / 2, -cell / 2, d.nx * cell, d.nz * cell);

    const P = (x: number, z: number): [number, number] => [(x + d.ox) / MPP, (z + d.oz) / MPP];
    const path = (rings: Rings) => {
      for (const r of rings) {
        for (let i = 0; i < r.length; i += 2) {
          const [px, pz] = P(r[i], r[i + 1]);
          if (i === 0) g.moveTo(px, pz);
          else g.lineTo(px, pz);
        }
        g.closePath();
      }
    };
    // praças e parques
    g.fillStyle = 'rgba(120,170,90,0.55)';
    for (const v of this.data.greens) {
      if (v.tipo === 'agua') continue;
      g.beginPath();
      for (const p of v.polys) path(p);
      g.fill('evenodd');
    }
    // água
    g.fillStyle = WATER;
    for (const w of d.waters) {
      g.beginPath();
      for (const p of w.polys) path(p);
      g.fill('evenodd');
    }
    g.strokeStyle = WATER;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const r of d.rivers) {
      g.lineWidth = Math.max(1.5, r.largura / MPP);
      g.beginPath();
      for (let i = 0; i < r.x.length; i++) {
        const [px, pz] = P(r.x[i], r.z[i]);
        if (i === 0) g.moveTo(px, pz);
        else g.lineTo(px, pz);
      }
      g.stroke();
    }

    return c;
  }

  /** Cópia do chão com as ruas por cima. */
  private withStreets(ground: HTMLCanvasElement): HTMLCanvasElement {
    const d = this.data;
    const c = document.createElement('canvas');
    c.width = ground.width;
    c.height = ground.height;
    const g = c.getContext('2d')!;
    g.drawImage(ground, 0, 0);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const P = (x: number, z: number): [number, number] => [(x + d.ox) / MPP, (z + d.oz) / MPP];
    // ruas: primeiro o contorno escuro de todas, depois o miolo (os cruzamentos se juntam)
    const vias = [...d.vias].sort((a, b) => +AVENUES.has(a.tipo) - +AVENUES.has(b.tipo) || a.pista - b.pista);
    const line = (v: (typeof vias)[number]) => {
      g.beginPath();
      for (let i = 0; i < v.x.length; i++) {
        const [px, pz] = P(v.x[i], v.z[i]);
        if (i === 0) g.moveTo(px, pz);
        else g.lineTo(px, pz);
      }
    };
    const fillW = (v: (typeof vias)[number]) => (v.pedestre ? 1.2 : Math.max(2, (v.pista + 1.5) / MPP));
    for (const v of vias) {
      const edge = viaStyle(v).edge;
      if (!edge) continue;
      line(v);
      g.lineWidth = fillW(v) + 1.8;
      g.strokeStyle = edge;
      g.stroke();
    }
    for (const v of vias) {
      line(v);
      g.lineWidth = fillW(v);
      g.strokeStyle = viaStyle(v).fill;
      g.stroke();
    }
    return c;
  }

  /**
   * Atualiza (até 20 vezes por segundo). `yaw` é o da câmera; `heading` a direção do jogador ou
   * do veículo; `speed` em m/s (afasta o mapa dirigindo).
   */
  update(dt: number, x: number, z: number, yaw: number, heading: number, speed: number, alt = 0): void {
    // voando, quanto mais alto mais cidade aparece
    const want = Math.min(420, Math.max(speed > 2 ? 55 + Math.min(1, (speed - 2) / 14) * 85 : 55, 55 + alt * 1.4));
    this.radius += (want - this.radius) * Math.min(1, dt * 1.5);
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = 0.05;
    const g = this.g;
    const S = this.el.width;
    const half = S / 2;
    const d = this.data;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, S, S);
    g.save();
    g.beginPath();
    g.arc(half, half, half - 1, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = '#b9ab84';
    g.fillRect(0, 0, S, S);
    // gira com a câmera: a frente dela fica para cima
    const k = (half / this.radius) * MPP;
    g.translate(half, half);
    g.rotate(yaw);
    g.scale(k, k);
    g.translate(-(x + d.ox) / MPP, -(z + d.oz) / MPP);
    g.imageSmoothingEnabled = true;
    g.drawImage(this.base, 0, 0);
    if (this.rota) riscaRota(g, this.rota, (q) => (q + d.ox) / MPP, (q) => (q + d.oz) / MPP, (4.5 * this.dpr) / k);
    g.restore();

    // ponto marcado: alfinete vermelho (na borda, apontando, se estiver fora do círculo)
    const s = this.dpr;
    for (const [marca, cor] of [[this.mark, '#e53935'], [this.guia, '#ffc72e']] as const) {
      if (!marca) continue;
      const u = ((marca.x - x) * half) / this.radius;
      const v = ((marca.z - z) * half) / this.radius;
      let px = u * Math.cos(yaw) - v * Math.sin(yaw);
      let py = u * Math.sin(yaw) + v * Math.cos(yaw);
      const lim = half - 10 * s;
      const dist = Math.hypot(px, py);
      const edge = dist > lim;
      if (edge) {
        px *= lim / dist;
        py *= lim / dist;
      }
      g.beginPath();
      g.arc(half + px, half + py, (edge ? 4.5 : 6) * s, 0, Math.PI * 2);
      g.fillStyle = cor;
      g.fill();
      g.lineWidth = 2 * s;
      g.strokeStyle = '#ffffff';
      g.stroke();
    }

    for (const p of this.policia) {
      const u = ((p.x - x) * half) / this.radius;
      const v = ((p.z - z) * half) / this.radius;
      const [px, py] = [u * Math.cos(yaw) - v * Math.sin(yaw), u * Math.sin(yaw) + v * Math.cos(yaw)];
      // (longe demais: fica na beirada, para mostrar de que lado vem)
      const k = Math.min(1, (half - 8 * s) / Math.max(1, Math.hypot(px, py)));
      g.beginPath();
      g.arc(half + px * k, half + py * k, (k < 1 ? 3.6 : 5) * s, 0, Math.PI * 2);
      g.fillStyle = Math.floor(performance.now() / 260) % 2 ? '#2f6bff' : '#8fb4ff';
      g.fill();
      g.lineWidth = 1.5 * s;
      g.strokeStyle = '#0a1a3a';
      g.stroke();
    }

    for (const p of this.paradas) {
      const u = ((p.x - x) * half) / this.radius;
      const v = ((p.z - z) * half) / this.radius;
      const px = u * Math.cos(yaw) - v * Math.sin(yaw);
      const py = u * Math.sin(yaw) + v * Math.cos(yaw);
      if (Math.hypot(px, py) < half - 9 * s) numeroNoMapa(g, half + px, half + py, 7.5 * s, p);
    }

    // seta do jogador
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    const sx = fx * Math.cos(yaw) - fz * Math.sin(yaw);
    const sy = fx * Math.sin(yaw) + fz * Math.cos(yaw);
    const ang = Math.atan2(sy, sx);
    g.save();
    g.translate(half, half);
    g.rotate(ang);
    g.beginPath();
    g.moveTo(9 * s, 0);
    g.lineTo(-6 * s, 6 * s);
    g.lineTo(-3 * s, 0);
    g.lineTo(-6 * s, -6 * s);
    g.closePath();
    g.fillStyle = '#ffffff';
    g.strokeStyle = '#1a1a1a';
    g.lineWidth = 2 * s;
    g.stroke();
    g.fill();
    g.restore();

    // borda e o norte
    g.beginPath();
    g.arc(half, half, half - 1.5 * s, 0, Math.PI * 2);
    g.lineWidth = 2 * s;
    g.strokeStyle = 'rgba(15,15,15,0.55)';
    g.stroke();
    const nx = Math.sin(yaw);
    const ny = -Math.cos(yaw);
    const r = half - 9 * s;
    g.beginPath();
    g.arc(half + nx * r, half + ny * r, 6 * s, 0, Math.PI * 2);
    g.fillStyle = '#1a1a1a';
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = `bold ${Math.round(8.5 * s)}px sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('N', half + nx * r, half + ny * r + 0.5 * s);
  }
}
