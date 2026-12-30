import type { CityData, Rings, Via } from '../world/city/CityData';
import { nomeDaVia, pointInRings } from '../world/city/CityData';
import type { Input } from '../core/Input';
import { AVENUES, MPP, numeroNoMapa, riscaRota, viaStyle, type Parada } from './Minimap';

/** Ponto de interesse desenhado no mapa (casa, lojas, veículos). */
export interface MapPoi {
  x: number;
  z: number;
  nome: string;
  cor: string;
  /** Letra dentro do círculo (sem ela, desenha uma casinha). */
  sigla?: string;
}

/** Linhas de ônibus para desenhar por cima das ruas. */
export interface MapOnibus {
  linhas: { codigo: string; cor: string; /** x, z e direção de cada ponto do caminho. */ pts: Float32Array }[];
  pontos: { x: number; z: number; nome: string; linhas: string[] }[];
  /** Onde estão os ônibus agora. */
  carros: () => { x: number; z: number; codigo: string; cor: string }[];
}

/** Um serviço no mapa (o botão SERVIÇOS liga e desliga). */
export interface MapServico {
  x: number;
  z: number;
  nome: string;
  cor: string;
  aberto: () => boolean;
  /** "Aberto agora" ou quando abre. */
  hora: () => string;
}

export interface MapMark {
  x: number;
  z: number;
}

interface AreaLabel {
  x: number;
  z: number;
  nome: string;
  kind: 'regiao' | 'agua' | 'verde';
}

interface StreetEntry {
  v: Via;
  nome: string;
  rank: number;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

const MAX_SCALE = 4; // px por metro
const OUTSIDE = '#8c8167';
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const fmtDist = (m: number) => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`);

/** Importância da via para o nome aparecer: 0 avenidas, 1 ruas, 2 becos, escadarias e trilhas. */
function rankOf(v: Via): number {
  if (AVENUES.has(v.tipo) || v.tipo.startsWith('av_')) return 0;
  if (v.pedestre || v.tipo === 'beco' || v.tipo === 'trilha') return 2;
  return 1;
}
const LABEL_MIN_SCALE = [0.42, 0.9, 1.8];
const LABEL_FONT = ['bold 13px sans-serif', 'bold 11.5px sans-serif', 'italic 11px sans-serif'];

/** Ponto bem dentro do polígono (longe das bordas), bom para escrever o nome. */
function labelPoint(rings: Rings): { x: number; z: number; area: number } {
  const outer = rings[0];
  let x0 = Infinity;
  let z0 = Infinity;
  let x1 = -Infinity;
  let z1 = -Infinity;
  let area = 0;
  for (let i = 0; i < outer.length; i += 2) {
    const j = (i + 2) % outer.length;
    area += outer[i] * outer[j + 1] - outer[j] * outer[i + 1];
    x0 = Math.min(x0, outer[i]);
    x1 = Math.max(x1, outer[i]);
    z0 = Math.min(z0, outer[i + 1]);
    z1 = Math.max(z1, outer[i + 1]);
  }
  const edgeDist = (x: number, z: number) => {
    let best = Infinity;
    for (const r of rings) {
      for (let i = 0; i < r.length; i += 2) {
        const j = (i + 2) % r.length;
        const ax = r[i];
        const az = r[i + 1];
        const dx = r[j] - ax;
        const dz = r[j + 1] - az;
        const L = dx * dx + dz * dz;
        const t = L > 0 ? clamp(((x - ax) * dx + (z - az) * dz) / L, 0, 1) : 0;
        best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
      }
    }
    return best;
  };
  // grade grossa e depois uma fina em volta do melhor ponto
  let bx = (x0 + x1) / 2;
  let bz = (z0 + z1) / 2;
  let bd = -1;
  const scan = (cx: number, cz: number, w: number, h: number, n: number) => {
    for (let i = 0; i <= n; i++) {
      for (let j = 0; j <= n; j++) {
        const x = cx - w / 2 + (w * i) / n;
        const z = cz - h / 2 + (h * j) / n;
        if (!pointInRings(rings, x, z)) continue;
        const d = edgeDist(x, z);
        if (d > bd) {
          bd = d;
          bx = x;
          bz = z;
        }
      }
    }
  };
  scan((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, 22);
  scan(bx, bz, (x1 - x0) / 11, (z1 - z0) / 11, 10);
  return { x: bx, z: bz, area: Math.abs(area) / 2 };
}

/**
 * Mapa grande da cidade (tela cheia): arrastar move, pinça ou rodinha aproximam, um toque marca
 * um ponto. Desenha o mapa pronto do minimapa e, de perto, as ruas de novo em vetor (nítidas),
 * com os nomes das ruas e dos bairros, a casa, as lojas, os veículos e o jogador.
 */
export class BigMap {
  isOpen = false;
  mark: MapMark | null = null;
  /** Ponto amarelo do trabalho de agora. */
  guia: MapMark | null = null;
  rota: MapMark[] | null = null;
  paradas: Parada[] = [];
  /** "Voar até aqui". */
  onFlyTo: ((x: number, z: number) => void) | null = null;
  /** A marca mudou (o minimapa e o farol no mundo acompanham). */
  onMark: ((m: MapMark | null) => void) | null = null;

  private root: HTMLDivElement;
  private canvas: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private infoEl: HTMLElement;
  private placeEl: HTMLElement;
  private distEl: HTMLElement;
  private tintBtn: HTMLElement;
  private w = 1;
  private h = 1;
  private dpr = 1;
  /** Centro da vista (jogo) e escala (px de tela por metro). */
  private cx = 0;
  private cz = 0;
  private s = 0.5;
  private me = { x: 0, z: 0, heading: 0 };
  private pois: MapPoi[] = [];
  private dirty = true;
  private tint = false;
  /** Linhas e pontos de ônibus (o botão ÔNIBUS liga e desliga). */
  onibus: MapOnibus | null = null;
  private verOnibus = false;
  servicos: MapServico[] = [];
  private verServicos = false;
  private firstOpen = true;
  private pointers = new Map<number, { x: number; y: number }>();
  private moved = 0;
  /** Caixas (x0, y0, x1, y1) dos nomes já escritos neste desenho. */
  private boxes: number[] = [];
  private areas: AreaLabel[] = [];
  private streets: StreetEntry[] = [];
  private widths = new Map<string, number>();

  constructor(
    private data: CityData,
    /** A cidade desenhada com as ruas e só o chão (os dois a 2 m por pixel, os do minimapa). */
    private base: HTMLCanvasElement,
    private ground: HTMLCanvasElement,
    private touch: boolean,
  ) {
    this.root = document.createElement('div');
    this.root.className = 'bigmap';
    this.root.innerHTML = `
      <canvas></canvas>
      <div class="bm-top">
        <div class="bm-title">Mapa · Bairro Real</div>
        <div class="bm-hint">${touch ? 'Arraste para mover · pinça aproxima · toque marca um ponto' : 'Arraste ou WASD para mover · rodinha ou +/− aproxima · clique marca um ponto · M ou Esc fecha'}</div>
        <button class="bm-close" aria-label="Fechar o mapa">✕</button>
      </div>
      <div class="bm-legend">
        <span><i class="ln av"></i>Avenida</span><span><i class="ln rua"></i>Rua</span><span><i class="ln terra"></i>Terra</span>
        <span><i class="ln beco"></i>Beco/escada</span><span><i class="sq agua"></i>Água</span><span><i class="sq verde"></i>Praça</span>
      </div>
      <div class="bm-legend so-serv">
        <span><i class="bola" style="background:#d9702e"></i>Comida</span><span><i class="bola" style="background:#2f8f3a"></i>Compras</span><span><i class="bola" style="background:#c62828"></i>Saúde</span>
        <span><i class="bola" style="background:#7a3a8a"></i>Lazer</span><span><i class="bola" style="background:#2c63b8"></i>Público</span><span><i class="bola" style="background:#7a5a2a"></i>Ofícios</span><span><i class="bola" style="background:#8d8d88"></i>Fechado agora</span>
      </div>
      <div class="bm-tools">
        <button class="bm-in" aria-label="Aproximar">+</button>
        <button class="bm-out" aria-label="Afastar">−</button>
        <button class="bm-me" aria-label="Centralizar em você">◎</button>
        <button class="bm-bus" aria-label="Mostrar as linhas de ônibus">ÔNIBUS</button>
        <button class="bm-serv" aria-label="Mostrar os serviços abertos agora">SERVIÇOS</button>
        <button class="bm-tint" aria-label="Mostrar os bairros">BAIRROS</button>
      </div>
      <div class="bm-info">
        <div class="bm-text"><div class="bm-place"></div><div class="bm-dist"></div></div>
        <button class="bm-fly">Voar até aqui</button>
        <button class="bm-clear">Tirar marca</button>
      </div>`;
    document.body.appendChild(this.root);
    this.canvas = this.root.querySelector('canvas')!;
    this.g = this.canvas.getContext('2d')!;
    this.infoEl = this.root.querySelector('.bm-info')!;
    this.placeEl = this.root.querySelector('.bm-place')!;
    this.distEl = this.root.querySelector('.bm-dist')!;
    this.tintBtn = this.root.querySelector('.bm-tint')!;
    const on = (sel: string, fn: () => void) => this.root.querySelector(sel)!.addEventListener('click', fn);
    on('.bm-close', () => this.close());
    on('.bm-in', () => this.zoomAt(this.w / 2, this.h / 2, this.s * 1.7));
    on('.bm-out', () => this.zoomAt(this.w / 2, this.h / 2, this.s / 1.7));
    on('.bm-me', () => {
      this.cx = this.me.x;
      this.cz = this.me.z;
      this.clampView();
    });
    on('.bm-tint', () => {
      this.tint = !this.tint;
      this.tintBtn.classList.toggle('on', this.tint);
      this.dirty = true;
    });
    on('.bm-bus', () => {
      this.verOnibus = !this.verOnibus;
      this.root.querySelector('.bm-bus')!.classList.toggle('on', this.verOnibus);
      this.dirty = true;
    });
    on('.bm-serv', () => {
      this.verServicos = !this.verServicos;
      this.root.querySelector('.bm-serv')!.classList.toggle('on', this.verServicos);
      this.root.querySelector('.bm-legend')!.classList.toggle('serv', this.verServicos);
      this.showInfo();
      this.dirty = true;
    });
    on('.bm-fly', () => {
      if (this.mark) this.onFlyTo?.(this.mark.x, this.mark.z);
    });
    on('.bm-clear', () => this.setMark(null));
    this.bindPointer();
    window.addEventListener('resize', () => {
      if (this.isOpen) this.resize();
    });
    this.prepare();
  }

  // ------------------------------------------------------------ dados

  /** Onde escrever cada nome de bairro, lagoa e praça; ruas com a caixa de cada uma. */
  private prepare(): void {
    const d = this.data;
    const add = (polys: Rings[], nome: string, kind: AreaLabel['kind']) => {
      let best: { x: number; z: number; area: number } | null = null;
      for (const p of polys) {
        const lp = labelPoint(p);
        if (!best || lp.area > best.area) best = lp;
      }
      if (best && best.area > 2500) this.areas.push({ x: best.x, z: best.z, nome, kind });
    };
    for (const r of d.regions) add(r.polys, r.nome, 'regiao');
    for (const w of d.waters) if (w.nome !== 'Mar') add(w.polys, w.nome, 'agua');
    for (const v of d.greens) if (v.tipo !== 'agua') add(v.polys, v.nome, 'verde');
    const vias = [...d.vias].sort((a, b) => +AVENUES.has(a.tipo) - +AVENUES.has(b.tipo) || a.pista - b.pista);
    for (const v of vias) {
      let x0 = Infinity;
      let z0 = Infinity;
      let x1 = -Infinity;
      let z1 = -Infinity;
      for (let i = 0; i < v.x.length; i++) {
        x0 = Math.min(x0, v.x[i]);
        x1 = Math.max(x1, v.x[i]);
        z0 = Math.min(z0, v.z[i]);
        z1 = Math.max(z1, v.z[i]);
      }
      this.streets.push({ v, nome: nomeDaVia(v), rank: rankOf(v), x0, z0, x1, z1 });
    }
  }

  /** Liga as linhas de ônibus (o painel do terminal abre o mapa assim). */
  mostraOnibus(): void {
    if (!this.verOnibus) this.root.querySelector<HTMLElement>('.bm-bus')!.click();
  }

  private servicoEm(x: number, z: number, px = 15): MapServico | undefined {
    if (!this.verServicos) return undefined;
    let melhor: MapServico | undefined;
    let d = px / this.s;
    for (const q of this.servicos) {
      const e = Math.hypot(q.x - x, q.z - z);
      if (e < d) [melhor, d] = [q, e];
    }
    return melhor;
  }

  // ------------------------------------------------------------ abrir e fechar

  /** Abre centrado no jogador (`heading`: para onde ele olha). */
  open(x: number, z: number, heading: number, pois: MapPoi[]): void {
    this.me = { x, z, heading };
    this.pois = pois;
    this.isOpen = true;
    this.root.classList.add('open');
    this.resize();
    if (this.firstOpen) {
      // primeira vez: mostra cerca de 1 km em volta
      this.s = Math.min(this.w, this.h) / 1000;
      this.firstOpen = false;
    }
    this.cx = x;
    this.cz = z;
    this.clampView();
    this.showInfo();
    this.draw();
  }

  close(): void {
    this.isOpen = false;
    this.root.classList.remove('open');
    this.pointers.clear();
  }

  /** Tira a marca (chegou lá). */
  clearMark(): void {
    this.setMark(null);
  }

  /** A cada quadro com o mapa aberto: teclado e redesenho. */
  update(dt: number, input: Input): void {
    if (!this.isOpen) return;
    const ax = (input.isDown('KeyD') || input.isDown('ArrowRight') ? 1 : 0) - (input.isDown('KeyA') || input.isDown('ArrowLeft') ? 1 : 0);
    const az = (input.isDown('KeyS') || input.isDown('ArrowDown') ? 1 : 0) - (input.isDown('KeyW') || input.isDown('ArrowUp') ? 1 : 0);
    if (ax || az) {
      const k = (650 * dt) / this.s;
      this.cx += ax * k;
      this.cz += az * k;
      this.clampView();
    }
    const zin = input.isDown('Equal') || input.isDown('NumpadAdd');
    const zout = input.isDown('Minus') || input.isDown('NumpadSubtract');
    if (zin !== zout) this.zoomAt(this.w / 2, this.h / 2, this.s * Math.exp((zin ? 1 : -1) * dt * 2));
    if (this.dirty) this.draw();
  }

  private resize(): void {
    this.w = Math.max(1, window.innerWidth);
    this.h = Math.max(1, window.innerHeight);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.clampView();
    this.dirty = true;
  }

  // ------------------------------------------------------------ vista

  private minScale(): number {
    return Math.min(this.w / this.data.width, this.h / this.data.depth) * 0.92;
  }

  private clampView(): void {
    const d = this.data;
    this.s = clamp(this.s, this.minScale(), MAX_SCALE);
    this.cx = clamp(this.cx, -d.ox, d.width - d.ox);
    this.cz = clamp(this.cz, -d.oz, d.depth - d.oz);
    this.dirty = true;
  }

  /** Muda a escala mantendo parado o ponto da cidade que está sob (px, py). */
  private zoomAt(px: number, py: number, s: number): void {
    const wx = this.cx + (px - this.w / 2) / this.s;
    const wz = this.cz + (py - this.h / 2) / this.s;
    this.s = clamp(s, this.minScale(), MAX_SCALE);
    this.cx = wx - (px - this.w / 2) / this.s;
    this.cz = wz - (py - this.h / 2) / this.s;
    this.clampView();
  }

  private bindPointer(): void {
    const c = this.canvas;
    const local = (e: { clientX: number; clientY: number }) => {
      const r = c.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    c.addEventListener('pointerdown', (e) => {
      c.setPointerCapture?.(e.pointerId);
      this.pointers.set(e.pointerId, local(e));
      // um dedo: pode ser toque (marca) ou arrasto; dois: pinça
      this.moved = this.pointers.size === 1 ? 0 : 99;
      c.classList.add('drag');
    });
    c.addEventListener('pointermove', (e) => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      const q = local(e);
      if (this.pointers.size === 1) {
        this.moved += Math.abs(q.x - p.x) + Math.abs(q.y - p.y);
        this.cx -= (q.x - p.x) / this.s;
        this.cz -= (q.y - p.y) / this.s;
        p.x = q.x;
        p.y = q.y;
        this.clampView();
      } else if (this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()];
        const m0 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const d0 = Math.hypot(a.x - b.x, a.y - b.y);
        p.x = q.x;
        p.y = q.y;
        const m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const d1 = Math.hypot(a.x - b.x, a.y - b.y);
        this.zoomAt(m0.x, m0.y, this.s * (d1 / Math.max(1, d0)));
        this.cx -= (m1.x - m0.x) / this.s;
        this.cz -= (m1.y - m0.y) / this.s;
        this.clampView();
      }
    });
    const up = (e: PointerEvent) => {
      if (!this.pointers.has(e.pointerId)) return;
      const single = this.pointers.size === 1;
      this.pointers.delete(e.pointerId);
      if (this.pointers.size === 0) c.classList.remove('drag');
      if (single && this.moved < 9 && e.type === 'pointerup') {
        const q = local(e);
        this.tap(q.x, q.y);
      }
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    c.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const q = local(e);
        this.zoomAt(q.x, q.y, this.s * Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.06 : 0.0018)));
      },
      { passive: false },
    );
  }

  /** Toque: marca o ponto (ou tira a marca, se tocou nela). */
  private tap(px: number, py: number): void {
    const x = this.cx + (px - this.w / 2) / this.s;
    const z = this.cz + (py - this.h / 2) / this.s;
    const m = this.mark;
    if (m && Math.hypot((m.x - x) * this.s, (m.z - z) * this.s) < 20) {
      this.setMark(null);
      return;
    }
    if (this.data.outside(x, z, 2)) return;
    const q = this.servicoEm(x, z);
    this.setMark(q ? { x: q.x, z: q.z } : { x, z });
  }

  private setMark(m: MapMark | null): void {
    this.mark = m;
    this.onMark?.(m);
    this.showInfo();
    this.dirty = true;
  }

  private showInfo(): void {
    const m = this.mark;
    this.infoEl.classList.toggle('show', !!m);
    if (!m) return;
    this.placeEl.textContent = this.describe(m.x, m.z);
    const q = this.servicoEm(m.x, m.z, 4);
    this.distEl.textContent = `${q ? `${q.hora()} · ` : ''}a ${fmtDist(Math.hypot(m.x - this.me.x, m.z - this.me.z))} de você`;
  }

  /** Nome do lugar: rua e bairro (ou água). */
  describe(x: number, z: number): string {
    const d = this.data;
    const q = this.servicoEm(x, z, 4);
    if (q) return q.nome;
    const p = this.verOnibus ? this.onibus?.pontos.find((q) => Math.hypot(q.x - x, q.z - z) * this.s < 14) : undefined;
    if (p) return `Ponto de ônibus: ${p.nome} (${p.linhas.join(', ')})`;
    const reg = d.regionAt(x, z);
    const w = d.waterLevelAt(x, z);
    if (w !== null && w - d.heightAt(x, z) > 1) return reg ? `Água · ${reg.nome}` : 'Água';
    const hit = d.viaAt(x, z, 4);
    const nome = hit ? nomeDaVia(hit.via) : '';
    if (nome) return reg ? `${nome} · ${reg.nome}` : nome;
    return reg ? reg.nome : 'Bairro Real';
  }

  // ------------------------------------------------------------ desenho

  private draw(): void {
    this.dirty = false;
    const { g, w: W, h: H, s } = this;
    const d = this.data;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.fillStyle = OUTSIDE;
    g.fillRect(0, 0, W, H);
    const X = (x: number) => W / 2 + (x - this.cx) * s;
    const Y = (z: number) => H / 2 + (z - this.cz) * s;
    const vx0 = this.cx - W / 2 / s - 30;
    const vx1 = this.cx + W / 2 / s + 30;
    const vz0 = this.cz - H / 2 / s - 30;
    const vz1 = this.cz + H / 2 / s + 30;

    // de perto as ruas vêm em vetor: o fundo é só o chão (sem as ruas borradas por baixo)
    const vector = s > 0.8;
    const img = vector ? this.ground : this.base;
    g.imageSmoothingEnabled = true;
    g.drawImage(img, X(-d.ox), Y(-d.oz), img.width * MPP * s, img.height * MPP * s);

    if (this.tint) {
      g.lineWidth = 1.5;
      g.setLineDash([6, 4]);
      for (const r of d.regions) {
        g.beginPath();
        for (const p of r.polys) this.ringPath(p, X, Y);
        g.globalAlpha = 0.38;
        g.fillStyle = r.cor;
        g.fill('evenodd');
        g.globalAlpha = 0.8;
        g.strokeStyle = '#2b2418';
        g.stroke();
      }
      g.setLineDash([]);
      g.globalAlpha = 1;
    }

    // de perto: ruas de novo em vetor (o mapa pronto tem 2 m por pixel e fica borrado)
    const vis = this.streets.filter((st) => st.x1 >= vx0 && st.x0 <= vx1 && st.z1 >= vz0 && st.z0 <= vz1);
    if (vector) {
      g.lineCap = 'round';
      g.lineJoin = 'round';
      if (s >= 1.6) {
        g.strokeStyle = '#d3ccbc';
        for (const st of vis) {
          if (!st.v.calcada || st.v.pedestre) continue;
          this.linePath(st.v, X, Y);
          g.lineWidth = st.v.largura * s;
          g.stroke();
        }
      }
      for (const st of vis) {
        const sty = viaStyle(st.v);
        if (!sty.edge) continue;
        this.linePath(st.v, X, Y);
        g.lineWidth = this.roadWidth(st.v) + Math.max(1.8, 0.5 * s);
        g.strokeStyle = sty.edge;
        g.stroke();
      }
      for (const st of vis) {
        this.linePath(st.v, X, Y);
        g.lineWidth = this.roadWidth(st.v);
        g.strokeStyle = viaStyle(st.v).fill;
        g.stroke();
      }
    }

    if (this.rota) riscaRota(g, this.rota, X, Y, Math.max(4, 3 * s));

    // nomes: primeiro o que não pode sumir (jogador, marca, casa...), depois bairros e ruas;
    // nada embaixo dos botões e das caixas da tela
    this.boxes.length = 0;
    for (const el of this.root.querySelectorAll<HTMLElement>('.bm-title, .bm-hint, .bm-close, .bm-legend, .bm-tools, .bm-info.show')) {
      const r = el.getBoundingClientRect();
      if (r.width > 0) this.reserve(r.left - 4, r.top - 4, r.right + 4, r.bottom + 4);
    }
    this.reserve(0, this.h - 56, 230, this.h);
    const mx = X(this.me.x);
    const my = Y(this.me.z);
    this.reserve(mx - 13, my - 13, mx + 13, my + 13);
    if (this.mark) this.reserve(X(this.mark.x) - 12, Y(this.mark.z) - 34, X(this.mark.x) + 12, Y(this.mark.z) + 2);
    if (this.verOnibus && this.onibus) this.drawOnibus(this.onibus, X, Y);
    if (this.verServicos) this.drawServicos(X, Y);
    this.drawPois(X, Y);
    if (this.verServicos) this.nomesDosServicos(X, Y);
    if (s < 1.4) {
      this.drawAreaNames(X, Y);
      this.drawStreetNames(vis, X, Y);
    } else {
      this.drawStreetNames(vis, X, Y);
      this.drawAreaNames(X, Y);
    }
    for (const p of this.paradas) numeroNoMapa(g, X(p.x), Y(p.z), 11, p);
    if (this.guia) this.drawPin(X(this.guia.x), Y(this.guia.z), '#ffc72e');
    if (this.mark) this.drawPin(X(this.mark.x), Y(this.mark.z));
    this.drawPlayer(mx, my);
    this.drawScale();
  }

  private roadWidth(v: Via): number {
    return v.pedestre ? Math.max(1.5, Math.min(4, v.largura) * this.s * 0.8) : Math.max(2, (v.pista + 1.5) * this.s);
  }

  private ringPath(rings: Rings, X: (x: number) => number, Y: (z: number) => number): void {
    const g = this.g;
    for (const r of rings) {
      for (let i = 0; i < r.length; i += 2) {
        if (i === 0) g.moveTo(X(r[i]), Y(r[i + 1]));
        else g.lineTo(X(r[i]), Y(r[i + 1]));
      }
      g.closePath();
    }
  }

  private linePath(v: Via, X: (x: number) => number, Y: (z: number) => number): void {
    const g = this.g;
    g.beginPath();
    // de longe, pula amostras (são de 2,5 m em 2,5 m)
    const step = Math.max(1, Math.floor(1.5 / (2.5 * this.s)));
    const n = v.x.length;
    for (let i = 0; i < n; i += step) {
      if (i === 0) g.moveTo(X(v.x[i]), Y(v.z[i]));
      else g.lineTo(X(v.x[i]), Y(v.z[i]));
    }
    if ((n - 1) % step) g.lineTo(X(v.x[n - 1]), Y(v.z[n - 1]));
  }

  private reserve(x0: number, y0: number, x1: number, y1: number): void {
    this.boxes.push(x0, y0, x1, y1);
  }

  /** Cabe aqui sem cobrir outro nome? Se couber, reserva. */
  private claim(x0: number, y0: number, x1: number, y1: number): boolean {
    if (x0 < 2 || y0 < 2 || x1 > this.w - 2 || y1 > this.h - 2) return false;
    const b = this.boxes;
    for (let i = 0; i < b.length; i += 4) {
      if (x0 < b[i + 2] && x1 > b[i] && y0 < b[i + 3] && y1 > b[i + 1]) return false;
    }
    b.push(x0, y0, x1, y1);
    return true;
  }

  private textWidth(text: string, font: string): number {
    const key = font + '|' + text;
    let w = this.widths.get(key);
    if (w === undefined) {
      this.g.font = font;
      w = this.g.measureText(text).width;
      this.widths.set(key, w);
    }
    return w;
  }

  private haloText(text: string, x: number, y: number, fill: string): void {
    const g = this.g;
    g.lineJoin = 'round';
    g.lineWidth = 3.2;
    g.strokeStyle = 'rgba(255,255,255,0.92)';
    g.strokeText(text, x, y);
    g.fillStyle = fill;
    g.fillText(text, x, y);
  }

  /** Linhas de ônibus: cada sentido do lado direito da rua, uma linha ao lado da outra; pontos e ônibus por cima. */
  private drawOnibus(o: MapOnibus, X: (x: number) => number, Y: (z: number) => number): void {
    const g = this.g;
    const s = this.s;
    const largo = clamp(2 + s * 1.4, 2.4, 5);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    const lugar: Record<string, number> = { 400: 0.5, 101: 1.5, 202: 2.5, 303: 3.5 };
    for (const l of o.linhas) {
      const fora = (lugar[l.codigo] ?? 0.5) * largo;
      g.beginPath();
      for (let i = 0; i < l.pts.length; i += 4) {
        const x = X(l.pts[i]) - l.pts[i + 3] * fora;
        const y = Y(l.pts[i + 1]) + l.pts[i + 2] * fora;
        if (i) g.lineTo(x, y);
        else g.moveTo(x, y);
      }
      g.closePath();
      g.strokeStyle = l.cor;
      g.lineWidth = largo;
      g.globalAlpha = 0.9;
      g.stroke();
    }
    g.globalAlpha = 1;
    // código das linhas num cantinho (a legenda)
    const vistos = o.linhas.filter((l, i) => o.linhas.findIndex((q) => q.codigo === l.codigo) === i);
    g.textBaseline = 'middle';
    vistos.forEach((l, i) => {
      const [x, y] = [16 + i * 50, this.h - 78];
      g.fillStyle = l.cor;
      g.fillRect(x, y - 11, 44, 22);
      g.font = 'bold 14px sans-serif';
      g.textAlign = 'center';
      g.fillStyle = '#ffffff';
      g.fillText(l.codigo, x + 22, y + 1);
      this.reserve(x, y - 11, x + 44, y + 11);
    });
    const r = clamp(2.5 + s * 1.6, 3, 7);
    const font = 'bold 11px sans-serif';
    for (const p of o.pontos) {
      const [x, y] = [X(p.x), Y(p.z)];
      if (x < -20 || y < -20 || x > this.w + 20 || y > this.h + 20) continue;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fillStyle = '#ffffff';
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = '#1c5c9e';
      g.stroke();
      if (s < 1) continue;
      const w = this.textWidth(p.nome, font);
      g.font = font;
      g.textAlign = 'left';
      for (const [tx, ty] of [[x + r + 4, y], [x - r - 4 - w, y]]) {
        if (!this.claim(tx - 2, ty - 7, tx + w + 2, ty + 7)) continue;
        this.haloText(p.nome, tx, ty, '#1c5c9e');
        break;
      }
    }
    for (const c of o.carros()) {
      const [x, y] = [X(c.x), Y(c.z)];
      if (x < -20 || y < -20 || x > this.w + 20 || y > this.h + 20) continue;
      g.fillStyle = c.cor;
      g.strokeStyle = '#ffffff';
      g.lineWidth = 2;
      g.beginPath();
      // de longe é só uma bolinha
      if (s < 0.6) {
        g.arc(x, y, 5, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        continue;
      }
      g.rect(x - 13, y - 8, 26, 16);
      g.fill();
      g.stroke();
      g.font = 'bold 11px sans-serif';
      g.textAlign = 'center';
      g.fillStyle = '#ffffff';
      g.fillText(c.codigo, x, y + 0.5);
      this.reserve(x - 14, y - 9, x + 14, y + 9);
    }
  }

  /** Bolinhas dos serviços: coloridas quando abertos, cinza quando fechados. */
  private drawServicos(X: (x: number) => number, Y: (z: number) => number): void {
    const g = this.g;
    const r = clamp(3.6 + this.s * 2.4, 4, 7.5);
    for (const k of [false, true]) {
      for (const q of this.servicos) {
        const [x, y] = [X(q.x), Y(q.z)];
        if (x < -20 || y < -20 || x > this.w + 20 || y > this.h + 20 || q.aberto() !== k) continue;
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fillStyle = k ? q.cor : '#8d8d88';
        g.fill();
        g.lineWidth = 1.5;
        g.strokeStyle = k ? '#ffffff' : '#d8d8d2';
        g.stroke();
      }
    }
  }

  private nomesDosServicos(X: (x: number) => number, Y: (z: number) => number): void {
    if (this.s < 0.85) return;
    const g = this.g;
    g.font = 'bold 11px sans-serif';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    for (const q of this.servicos) {
      const [x, y] = [X(q.x), Y(q.z)];
      const w = g.measureText(q.nome).width;
      const lado = [x + 10, x - 10 - w].find((a) => this.claim(a - 2, y - 7, a + w + 2, y + 7));
      if (lado === undefined) continue;
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(255,255,255,.92)';
      g.strokeText(q.nome, lado, y);
      g.fillStyle = q.aberto() ? '#1c1c1c' : '#6d6d68';
      g.fillText(q.nome, lado, y);
    }
  }

  private drawPois(X: (x: number) => number, Y: (z: number) => number): void {
    const g = this.g;
    // em ordem de importância: um ícone que cairia em cima de outro mais importante não aparece
    const shown: MapPoi[] = [];
    const icons: number[] = [];
    for (const p of this.pois) {
      const x = X(p.x);
      const y = Y(p.z);
      if (x < -20 || y < -20 || x > this.w + 20 || y > this.h + 20) continue;
      let free = true;
      for (let i = 0; i < icons.length; i += 2) if (Math.abs(icons[i] - x) < 17 && Math.abs(icons[i + 1] - y) < 17) free = false;
      if (!free) continue;
      icons.push(x, y);
      shown.push(p);
    }
    for (let k = shown.length - 1; k >= 0; k--) {
      const p = shown[k];
      const x = X(p.x);
      const y = Y(p.z);
      this.reserve(x - 10, y - 10, x + 10, y + 10);
      g.beginPath();
      if (p.sigla) g.arc(x, y, 8.5, 0, Math.PI * 2);
      else {
        // casinha
        g.moveTo(x, y - 10);
        g.lineTo(x + 9, y - 2);
        g.lineTo(x + 7, y - 2);
        g.lineTo(x + 7, y + 8);
        g.lineTo(x - 7, y + 8);
        g.lineTo(x - 7, y - 2);
        g.lineTo(x - 9, y - 2);
        g.closePath();
      }
      g.fillStyle = p.cor;
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = '#ffffff';
      g.stroke();
      if (p.sigla) {
        g.font = 'bold 10px sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = '#ffffff';
        g.fillText(p.sigla, x, y + 0.5);
      }
    }
    // nomes ao lado (direita, esquerda, em cima ou embaixo), se couberem
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    const font = 'bold 12px sans-serif';
    g.font = font;
    for (const p of shown) {
      const px = X(p.x);
      const py = Y(p.z);
      const w = this.textWidth(p.nome, font);
      const spots: [number, number][] = [
        [px + 13, py],
        [px - 13 - w, py],
        [px - w / 2, py - 19],
        [px - w / 2, py + 19],
      ];
      for (const [x, y] of spots) {
        if (!this.claim(x - 2, y - 8, x + w + 2, y + 8)) continue;
        this.haloText(p.nome, x, y, '#1a1a1a');
        break;
      }
    }
  }

  private drawAreaNames(X: (x: number) => number, Y: (z: number) => number): void {
    const g = this.g;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const a of this.areas) {
      const text = a.kind === 'regiao' ? a.nome.toUpperCase() : a.nome;
      const font = a.kind === 'regiao' ? `bold ${this.s < 0.5 ? 12 : 14}px sans-serif` : 'italic bold 12px sans-serif';
      const w = this.textWidth(text, font) + (a.kind === 'regiao' ? text.length * 1.2 : 0);
      const x = X(a.x);
      const y = Y(a.z);
      if (!this.claim(x - w / 2 - 3, y - 9, x + w / 2 + 3, y + 9)) continue;
      g.font = font;
      const ls = (g as CanvasRenderingContext2D & { letterSpacing?: string });
      if (a.kind === 'regiao' && 'letterSpacing' in g) ls.letterSpacing = '1.2px';
      this.haloText(text, x, y, a.kind === 'regiao' ? '#3a2c17' : a.kind === 'agua' ? '#1d4f73' : '#2f5d2a');
      if ('letterSpacing' in g) ls.letterSpacing = '0px';
    }
  }

  private drawStreetNames(vis: StreetEntry[], X: (x: number) => number, Y: (z: number) => number): void {
    const g = this.g;
    const s = this.s;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const list = vis.filter((st) => st.nome && s >= LABEL_MIN_SCALE[st.rank]).sort((a, b) => a.rank - b.rank);
    for (const st of list) {
      const v = st.v;
      const font = LABEL_FONT[st.rank];
      const tw = this.textWidth(st.nome, font);
      const len = v.s[v.s.length - 1];
      const labelM = (tw + 10) / s; // comprimento do nome no chão (m)
      if (labelM > len * 0.95) continue;
      const gap = Math.max(tw * 3, 420) / s;
      const half = Math.ceil(labelM / 2 / 2.5);
      for (let at = Math.min(len / 2, gap / 2); at < len; at += gap) {
        const i = Math.round((at / len) * (v.x.length - 1));
        const a = i - half;
        const b = i + half;
        if (a < 0 || b >= v.x.length) continue;
        // só escreve onde a rua é quase reta
        const ax = X(v.x[a]);
        const ay = Y(v.z[a]);
        const bx = X(v.x[b]);
        const by = Y(v.z[b]);
        const L = Math.hypot(bx - ax, by - ay);
        if (L < 1) continue;
        let bend = 0;
        for (let k = a + 1; k < b; k++) bend = Math.max(bend, Math.abs(((X(v.x[k]) - ax) * (by - ay) - (Y(v.z[k]) - ay) * (bx - ax)) / L));
        if (bend > 4) continue;
        let ang = Math.atan2(by - ay, bx - ax);
        if (ang > Math.PI / 2) ang -= Math.PI;
        if (ang < -Math.PI / 2) ang += Math.PI;
        const cx = (ax + bx) / 2;
        const cy = (ay + by) / 2;
        const hw = (tw + 6) / 2;
        const hh = 7;
        const ex = Math.abs(Math.cos(ang)) * hw + Math.abs(Math.sin(ang)) * hh;
        const ey = Math.abs(Math.sin(ang)) * hw + Math.abs(Math.cos(ang)) * hh;
        if (!this.claim(cx - ex, cy - ey, cx + ex, cy + ey)) continue;
        g.save();
        g.translate(cx, cy);
        g.rotate(ang);
        g.font = font;
        this.haloText(st.nome, 0, 0.5, st.rank === 0 ? '#4a3510' : '#2a2a2a');
        g.restore();
      }
    }
  }

  private drawPin(x: number, y: number, cor = '#e53935'): void {
    const g = this.g;
    g.beginPath();
    g.moveTo(x, y);
    g.bezierCurveTo(x - 4, y - 9, x - 11, y - 14, x - 11, y - 22);
    g.arc(x, y - 22, 11, Math.PI, 0);
    g.bezierCurveTo(x + 11, y - 14, x + 4, y - 9, x, y);
    g.closePath();
    g.fillStyle = cor;
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = '#ffffff';
    g.stroke();
    g.beginPath();
    g.arc(x, y - 22, 4, 0, Math.PI * 2);
    g.fillStyle = '#ffffff';
    g.fill();
  }

  private drawPlayer(x: number, y: number): void {
    const g = this.g;
    const h = this.me.heading;
    g.save();
    g.translate(x, y);
    g.rotate(Math.atan2(Math.cos(h), Math.sin(h)));
    g.beginPath();
    g.moveTo(12, 0);
    g.lineTo(-8, 8);
    g.lineTo(-4, 0);
    g.lineTo(-8, -8);
    g.closePath();
    g.fillStyle = '#ffffff';
    g.strokeStyle = '#111111';
    g.lineWidth = 2.5;
    g.stroke();
    g.fill();
    g.restore();
  }

  private drawScale(): void {
    const g = this.g;
    const s = this.s;
    let m = 10;
    for (const c of [10, 20, 50, 100, 200, 500, 1000, 2000]) if (c * s <= 150) m = c;
    const L = m * s;
    const x = 16;
    const y = this.h - (this.touch ? 18 : 22);
    g.fillStyle = 'rgba(20,20,20,0.6)';
    g.fillRect(x - 8, y - 22, L + 58, 30);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x, y - 6);
    g.lineTo(x, y);
    g.lineTo(x + L, y);
    g.lineTo(x + L, y - 6);
    g.stroke();
    g.font = 'bold 11px sans-serif';
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.fillStyle = '#ffffff';
    g.fillText(m >= 1000 ? `${m / 1000} km` : `${m} m`, x, y - 9);
    g.fillText('N ↑', x + L + 10, y - 1);
  }
}
