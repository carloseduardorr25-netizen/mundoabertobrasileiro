import { arruma, avalia, cai, tira, type Avaliacao, type Figura, type Grade, type Posto, type Volume } from '../trabalhos/entregas/Carga';
import { CORES } from '../trabalhos/entregas/dados';
import type { Caminho, P2 } from '../trabalhos/entregas/Rota';
import { MPP, numeroNoMapa, riscaRota } from './Minimap';
import { segura } from './Trabalho';

export const relogio = (s: number): string => `${s < 0 ? '-' : ''}${Math.floor(Math.abs(s) / 60)}:${String(Math.floor(Math.abs(s) % 60)).padStart(2, '0')}`;
const km = (m: number): string => (m >= 1000 ? `${(m / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(m / 10) * 10} m`);

/** Prepara o quadro de desenho para o tamanho que ele tem na tela. */
function quadro(c: HTMLCanvasElement): { g: CanvasRenderingContext2D; W: number; H: number } {
  const r = c.getBoundingClientRect();
  const k = Math.min(2, window.devicePixelRatio || 1);
  const [W, H] = [Math.max(60, r.width), Math.max(60, r.height)];
  if (c.width !== Math.round(W * k) || c.height !== Math.round(H * k)) [c.width, c.height] = [Math.round(W * k), Math.round(H * k)];
  const g = c.getContext('2d')!;
  g.setTransform(k, 0, 0, k, 0, 0);
  return { g, W, H };
}

// ------------------------------------------------------------------ a rota

export interface ParadaDaRota extends P2 {
  nome: string;
  rua: string;
  oque: string;
  /** Segundos de prazo, a partir da saída. */
  prazo: number;
  urgente: boolean;
}
export interface PedidoDeRota {
  paradas: ParadaDaRota[];
  base: P2;
  /** O caminho de uma parada a outra (-1 é a firma). */
  perna: (de: number, para: number) => Caminho | null;
  mapa: { base: HTMLCanvasElement; ox: number; oz: number };
  ritmo: number;
  porta: number;
  dica: string;
  fim: (ordem: number[]) => void;
}

/** Os pedidos no mapa: toca-se nas paradas na ordem de entregar, e o caminho aparece pelas ruas. */
export class TelaDaRota {
  private root = document.createElement('div');
  private canvas: HTMLCanvasElement;
  private o: PedidoDeRota | null = null;
  ordem: number[] = [];
  private lugar = { x: 0, z: 0, s: 1, W: 1, H: 1 };

  constructor() {
    this.root.className = 'panel rota hidden';
    this.root.innerHTML = `<div class="panel-box"><div class="panel-head"><div class="panel-title">MONTE A ROTA</div><div class="rota-total"></div></div>
      <div class="rota-corpo"><canvas></canvas><aside><p class="rota-dica"></p><ol></ol><div class="rota-botoes"><button class="leave">Desfazer</button><button class="rota-vai">Sair para entregar</button></div></aside></div></div>`;
    document.body.appendChild(this.root);
    segura(this.root);
    this.canvas = this.root.querySelector('canvas')!;
    this.canvas.addEventListener('pointerdown', (e) => {
      const r = this.canvas.getBoundingClientRect();
      const { x, z, s, W, H } = this.lugar;
      let [m, k] = [34, -1];
      this.o?.paradas.forEach((p, i) => {
        const d = Math.hypot(W / 2 + (p.x - x) * s - (e.clientX - r.left), H / 2 + (p.z - z) * s - (e.clientY - r.top));
        if (d < m) [m, k] = [d, i];
      });
      if (k >= 0) this.toca(k);
    });
    this.root.querySelector('.leave')!.addEventListener('click', () => {
      this.ordem.pop();
      this.pinta();
    });
    this.root.querySelector('.rota-vai')!.addEventListener('click', () => this.vai());
    window.addEventListener('resize', () => this.aberta && this.pinta());
  }

  get aberta(): boolean {
    return !!this.o;
  }

  abre(o: PedidoDeRota): void {
    this.o = o;
    this.ordem = [];
    this.root.classList.remove('hidden');
    this.root.querySelector('.rota-dica')!.textContent = o.dica;
    this.pinta();
  }

  /** Põe a parada na rota, ou tira (ela e as que vinham depois). */
  toca(k: number): void {
    const i = this.ordem.indexOf(k);
    if (i >= 0) this.ordem.length = i;
    else this.ordem.push(k);
    this.pinta();
  }

  vai(): void {
    const { o } = this;
    if (!o || this.ordem.length < o.paradas.length) return;
    this.fecha();
    o.fim([...this.ordem]);
  }

  fecha(): void {
    this.o = null;
    this.root.classList.add('hidden');
  }

  private pinta(): void {
    const { o, ordem } = this;
    if (!o) return;
    const { g, W, H } = quadro(this.canvas);
    const todos = [o.base, ...o.paradas, ...o.paradas.flatMap((_, i) => o.perna(-1, i)?.pts ?? [])];
    const [x0, x1] = [Math.min(...todos.map((p) => p.x)), Math.max(...todos.map((p) => p.x))];
    const [z0, z1] = [Math.min(...todos.map((p) => p.z)), Math.max(...todos.map((p) => p.z))];
    const s = Math.min((W - 64) / Math.max(60, x1 - x0), (H - 64) / Math.max(60, z1 - z0), 2.4);
    const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
    this.lugar = { x, z, s, W, H };
    const X = (q: number) => W / 2 + (q - x) * s;
    const Y = (q: number) => H / 2 + (q - z) * s;
    g.fillStyle = '#b9ab84';
    g.fillRect(0, 0, W, H);
    g.drawImage(o.mapa.base, X(-o.mapa.ox), Y(-o.mapa.oz), o.mapa.base.width * MPP * s, o.mapa.base.height * MPP * s);
    let comp = 0;
    const chega = new Map<number, number>();
    ordem.forEach((k, i) => {
      const c = o.perna(i ? ordem[i - 1] : -1, k);
      if (!c) return;
      riscaRota(g, c.pts, X, Y, 5, CORES[i % CORES.length]);
      comp += c.comp;
      chega.set(k, comp / o.ritmo + i * o.porta);
    });
    // a firma
    g.fillStyle = '#ffc72e';
    g.strokeStyle = '#3a2600';
    g.lineWidth = 2;
    g.beginPath();
    g.rect(X(o.base.x) - 9, Y(o.base.z) - 9, 18, 18);
    g.fill();
    g.stroke();
    g.fillStyle = '#3a2600';
    g.font = 'bold 13px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('F', X(o.base.x), Y(o.base.z) + 1);
    o.paradas.forEach((p, k) => {
      const i = ordem.indexOf(k);
      numeroNoMapa(g, X(p.x), Y(p.z), i < 0 ? 15 : 13, { n: i < 0 ? '?' : String(i + 1), cor: i < 0 ? (p.urgente ? '#b3131a' : '#3a3d42') : CORES[i % CORES.length] });
    });
    this.root.querySelector('.rota-total')!.textContent = comp ? km(comp) : '';
    const ol = this.root.querySelector('ol')!;
    ol.replaceChildren(...o.paradas.map((p, k) => {
      const i = ordem.indexOf(k);
      const b = document.createElement('button');
      b.className = `rota-parada${i < 0 ? '' : ' posta'}`;
      b.innerHTML = '<i></i><span><b></b><small></small></span><em></em>';
      const n = b.querySelector('i')!;
      n.textContent = i < 0 ? '?' : String(i + 1);
      n.style.background = i < 0 ? '#3a3d42' : CORES[i % CORES.length];
      b.querySelector('b')!.textContent = p.rua;
      b.querySelector('small')!.textContent = `${p.nome} · ${p.oque}`;
      const e = b.querySelector('em')!;
      const t = chega.get(k);
      e.textContent = t === undefined ? `${p.urgente ? 'URGENTE ' : ''}até ${relogio(p.prazo)}` : `chega ${relogio(t)} de ${relogio(p.prazo)}`;
      e.className = t === undefined ? (p.urgente ? 'ruim' : '') : t > p.prazo ? 'ruim' : 'bom';
      b.addEventListener('click', () => this.toca(k));
      const li = document.createElement('li');
      li.append(b);
      return li;
    }));
    this.root.querySelector<HTMLButtonElement>('.leave')!.disabled = !ordem.length;
    this.root.querySelector<HTMLButtonElement>('.rota-vai')!.disabled = ordem.length < o.paradas.length;
  }
}

// ------------------------------------------------------------------ a carga

/** Desenha um volume de frente, no retângulo dado. */
function pintaVolume(g: CanvasRenderingContext2D, fig: Figura, x: number, y: number, w: number, h: number): void {
  const cx = x + w / 2;
  const caixa = (cor: string, a = x, b = y, c = w, d = h, r = 3) => {
    g.fillStyle = cor;
    g.beginPath();
    g.roundRect(a, b, c, d, r);
    g.fill();
  };
  g.save();
  g.beginPath();
  g.roundRect(x, y, w, h, 4);
  g.clip();
  switch (fig) {
    case 'pizza':
    case 'caixinha': {
      const t = h * 0.62;
      caixa('#a87c48', x, y + h - t, w, t);
      caixa('#d8b27c', x, y + h - t, w, t * 0.55);
      caixa('#c4261d', cx - Math.min(w * 0.3, h * 0.9), y + h - t * 0.5, Math.min(w * 0.6, h * 1.8), t * 0.3, 2);
      break;
    }
    case 'garrafa':
      caixa('#2f7d3a', x + w * 0.2, y + h * 0.26, w * 0.6, h * 0.74, w * 0.16);
      caixa('#2f7d3a', cx - w * 0.11, y + h * 0.07, w * 0.22, h * 0.3, 2);
      caixa('#d6322a', cx - w * 0.14, y + h * 0.03, w * 0.28, h * 0.09, 2);
      caixa('#f2c12e', x + w * 0.2, y + h * 0.48, w * 0.6, h * 0.24, 0);
      break;
    case 'lata':
      caixa('#e88a1f', x + w * 0.2, y + h * 0.14, w * 0.6, h * 0.86, 4);
      caixa('#d5d9dc', x + w * 0.2, y + h * 0.14, w * 0.6, h * 0.12, 2);
      break;
    case 'cimento':
    case 'saco':
      caixa(fig === 'cimento' ? '#b9b3a4' : '#c9a86a', x + 1, y + h * 0.12, w - 2, h * 0.88, h * 0.3);
      caixa(fig === 'cimento' ? '#8d8778' : '#a3803f', x + 1, y + h * 0.78, w - 2, h * 0.22, h * 0.2);
      if (fig === 'cimento') caixa('#1f5fa8', cx - w * 0.26, y + h * 0.36, w * 0.52, h * 0.26, 2);
      else caixa('#7a5a26', cx - w * 0.3, y + h * 0.42, w * 0.6, h * 0.1, 1);
      break;
    case 'tijolo': {
      const l = 4;
      for (let i = 0; i < l; i++) for (let k = -1; k < 4; k++) caixa(['#b5532c', '#c4633a', '#a84a26'][(i + k + 3) % 3], x + (k + (i % 2) / 2) * (w / 3) + 1, y + (i * h) / l + 1, w / 3 - 2, h / l - 2, 1);
      break;
    }
    case 'telha':
      for (let i = 0; i < 7; i++) {
        g.strokeStyle = i % 2 ? '#c96a3c' : '#a84f28';
        g.lineWidth = w / 9;
        g.beginPath();
        g.arc(x + ((i + 0.5) * w) / 7, y + h * 1.05, h * 0.62, Math.PI, Math.PI * 2);
        g.stroke();
      }
      break;
    case 'tinta':
      caixa('#c9ced2', x + w * 0.1, y + h * 0.16, w * 0.8, h * 0.84, 3);
      caixa('#2f6fb8', x + w * 0.1, y + h * 0.4, w * 0.8, h * 0.34, 0);
      caixa('#8d949a', x + w * 0.06, y + h * 0.1, w * 0.88, h * 0.12, 2);
      break;
    case 'cano':
      for (let i = 0; i < 3; i++) {
        caixa(i % 2 ? '#8a5a34' : '#a06a3e', x, y + h * (0.12 + i * 0.29), w, h * 0.26, h * 0.12);
        caixa('rgba(255,255,255,.25)', x, y + h * (0.16 + i * 0.29), w, h * 0.05, 1);
      }
      break;
    case 'vidro':
      caixa('#6b4a2c', x + w * 0.08, y + 1, w * 0.84, h - 1, 2);
      caixa('#a9d8e6', x + w * 0.2, y + h * 0.07, w * 0.6, h * 0.86, 1);
      g.strokeStyle = 'rgba(255,255,255,.85)';
      g.lineWidth = Math.max(1.5, w * 0.06);
      g.beginPath();
      g.moveTo(x + w * 0.3, y + h * 0.5);
      g.lineTo(x + w * 0.62, y + h * 0.2);
      g.moveTo(x + w * 0.38, y + h * 0.72);
      g.lineTo(x + w * 0.7, y + h * 0.42);
      g.stroke();
      break;
    case 'engradado':
      for (let i = 0; i < 5; i++) caixa('#4a2a14', x + ((i + 0.3) * w) / 5, y, w / 11, h * 0.6, 2);
      caixa('#c62828', x, y + h * 0.36, w, h * 0.64, 2);
      caixa('#8f1a1a', x + w * 0.3, y + h * 0.56, w * 0.4, h * 0.16, 3);
      break;
    default:
      caixa(fig === 'caixao' ? '#c69a63' : '#d2ab78');
      caixa('#a87c48', x, y + h * 0.9, w, h * 0.1, 0);
      caixa('#e6d2a6', cx - Math.min(w, h) * 0.09, y, Math.min(w, h) * 0.18, h, 0);
  }
  g.restore();
}

export interface PedidoDeCarga {
  titulo: string;
  grade: Grade;
  volumes: Volume[];
  dica: string;
  fim: (r: Avaliacao & { postos: Posto[] }) => void;
}

/** Arrumar a carga: escolhe-se a coisa, toca-se onde ela cai, e a barra diz se vai firme. */
export class TelaDaCarga {
  private root = document.createElement('div');
  private canvas: HTMLCanvasElement;
  private o: PedidoDeCarga | null = null;
  postos: Posto[] = [];
  escolhido = 0;
  private fantasma: Posto | null = null;
  private cel = { x: 0, y: 0, c: 30 };
  private caindo: { i: number; de: number; t0: number } | null = null;

  constructor() {
    this.root.className = 'panel carga hidden';
    this.root.innerHTML = `<div class="panel-box"><div class="panel-head"><div class="panel-title"></div><div class="carga-firmeza"><small>Firmeza</small><span><i></i></span></div></div>
      <div class="carga-corpo"><canvas></canvas><aside><p class="carga-dica"></p><div class="carga-fila"></div><div class="carga-botoes"><button class="leave carga-ajuda">Arruma por mim</button><button class="carga-pronto">Pronto</button></div></aside></div></div>`;
    document.body.appendChild(this.root);
    segura(this.root);
    const c = (this.canvas = this.root.querySelector('canvas')!);
    const onde = (e: PointerEvent): Posto | null => {
      const { o } = this;
      if (!o || this.escolhido < 0) return null;
      const r = c.getBoundingClientRect();
      const v = o.volumes[this.escolhido];
      const x = Math.round((e.clientX - r.left - this.cel.x) / this.cel.c - v.w / 2);
      return cai(o.grade, o.volumes, this.postos, this.escolhido, Math.max(0, Math.min(o.grade.cols - v.w, x)));
    };
    const mexe = (e: PointerEvent) => {
      this.fantasma = onde(e);
      this.desenha();
    };
    c.addEventListener('pointerdown', (e) => {
      c.setPointerCapture(e.pointerId);
      mexe(e);
    });
    c.addEventListener('pointermove', mexe);
    c.addEventListener('pointerleave', () => {
      this.fantasma = null;
      this.desenha();
    });
    c.addEventListener('pointerup', (e) => {
      const p = onde(e);
      this.fantasma = null;
      if (p) this.solta(p.x);
      else if (this.o && this.escolhido >= 0) this.recado('Aí não cabe. Tente em outro lugar.', true);
    });
    this.root.querySelector('.carga-pronto')!.addEventListener('click', () => this.pronto());
    this.root.querySelector('.carga-ajuda')!.addEventListener('click', () => {
      if (!this.o) return;
      // (quem despacha arruma, mas sem o capricho de quem vai dirigir)
      this.postos = arruma(this.o.grade, this.o.volumes, 3)?.postos ?? arruma(this.o.grade, this.o.volumes)?.postos ?? [];
      this.proximo();
      this.pinta();
    });
    window.addEventListener('resize', () => this.aberta && this.pinta());
  }

  get aberta(): boolean {
    return !!this.o;
  }

  abre(o: PedidoDeCarga): void {
    this.o = o;
    this.postos = [];
    this.fantasma = null;
    this.caindo = null;
    this.escolhido = 0;
    this.root.querySelector('.panel-title')!.textContent = o.titulo;
    this.root.classList.remove('hidden');
    this.root.classList.toggle('no-bau', o.grade.porta === 'cima');
    this.recado(o.dica);
    this.pinta();
  }
  fecha(): void {
    this.o = null;
    this.root.classList.add('hidden');
  }

  private recado(t: string, ruim = false): void {
    const p = this.root.querySelector('.carga-dica')!;
    p.textContent = t;
    p.classList.toggle('ruim', ruim);
  }

  private proximo(): void {
    this.escolhido = this.o!.volumes.findIndex((_, i) => !this.postos.some((p) => p.i === i));
  }

  /** Solta o escolhido numa coluna. */
  solta(x: number): boolean {
    const { o } = this;
    const p = o && this.escolhido >= 0 ? cai(o.grade, o.volumes, this.postos, this.escolhido, x) : null;
    if (!o || !p) return false;
    this.postos.push(p);
    this.caindo = { i: p.i, de: o.grade.lins - p.y, t0: performance.now() };
    this.proximo();
    this.pinta();
    return true;
  }
  /** Pega um volume da fila (se já estava na carga, ele volta para a mão). */
  pega(i: number): void {
    const { o } = this;
    if (!o) return;
    if (this.postos.some((p) => p.i === i)) this.postos = tira(o.grade, o.volumes, this.postos, i);
    this.escolhido = i;
    this.pinta();
  }

  pronto(): void {
    const { o } = this;
    if (!o || this.postos.length < o.volumes.length) return;
    const r = avalia(o.grade, o.volumes, this.postos);
    const { postos } = this;
    this.fecha();
    o.fim({ ...r, postos });
  }

  private pinta(): void {
    const { o } = this;
    if (!o) return;
    const a = avalia(o.grade, o.volumes, this.postos);
    const cheio = this.postos.length === o.volumes.length;
    const barra = this.root.querySelector<HTMLElement>('.carga-firmeza i')!;
    barra.style.width = `${this.postos.length ? a.firmeza * 100 : 0}%`;
    barra.className = a.firmeza > 0.8 ? '' : a.firmeza > 0.55 ? 'media' : 'baixa';
    if (this.postos.length) {
      const p = a.problemas[0];
      this.recado(p ? `${p.texto}.${cheio ? ' Toque na coisa para mudar de lugar.' : ''}` : cheio ? 'Ficou firme! Pode fechar e sair.' : 'Tá ficando bom. Continue.', !!p);
    } else this.recado(o.dica);
    this.root.querySelector('.carga-fila')!.replaceChildren(...o.volumes.map((v, i) => {
      const b = document.createElement('button');
      const posta = this.postos.some((p) => p.i === i);
      b.className = `carga-coisa${posta ? ' posta' : ''}${i === this.escolhido ? ' escolhida' : ''}`;
      b.innerHTML = '<canvas width="96" height="72"></canvas><span></span><i></i>';
      const g = b.querySelector('canvas')!.getContext('2d')!;
      const k = Math.min(88 / v.w, 64 / v.h, 40);
      pintaVolume(g, v.fig, 48 - (v.w * k) / 2, 68 - v.h * k, v.w * k, v.h * k);
      b.querySelector('span')!.textContent = `${v.nome}${v.fragil ? ' · frágil' : v.peso >= 3 ? ' · pesado' : ''}`;
      const n = b.querySelector('i')!;
      n.textContent = String(v.parada + 1);
      n.style.background = CORES[v.parada % CORES.length];
      b.addEventListener('click', () => this.pega(i));
      return b;
    }));
    this.root.querySelector<HTMLButtonElement>('.carga-pronto')!.disabled = !cheio;
    this.desenha(a);
  }

  private desenha(a?: Avaliacao): void {
    const { o } = this;
    if (!o) return;
    a ??= avalia(o.grade, o.volumes, this.postos);
    const { g, W, H } = quadro(this.canvas);
    const { cols, lins, porta } = o.grade;
    const lado = porta === 'lado';
    const [esq, dir, cima, baixo] = lado ? [62, 26, 16, 34] : [30, 30, 26, 20];
    const c = Math.min((W - esq - dir) / cols, (H - cima - baixo) / lins);
    const [x0, y1] = [(W - esq - dir - c * cols) / 2 + esq, H - baixo - Math.max(0, (H - cima - baixo - c * lins) / 2)];
    this.cel = { x: x0, y: y1, c };
    const y0 = y1 - c * lins;
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#e4dabb';
    g.fillRect(0, 0, W, H);
    if (lado) {
      // o caminhão de lado: cabine à esquerda, porta de trás à direita
      const r = Math.min(15, baixo * 0.45);
      g.fillStyle = '#1d4f91';
      g.beginPath();
      g.roundRect(x0 - 56, y1 - Math.min(c * lins * 0.8, 96), 48, Math.min(c * lins * 0.8, 96), [14, 4, 2, 6]);
      g.fill();
      g.fillStyle = '#bfe0ee';
      g.beginPath();
      g.roundRect(x0 - 50, y1 - Math.min(c * lins * 0.8, 96) + 8, 28, 26, [9, 3, 2, 2]);
      g.fill();
      g.fillStyle = '#2a2d31';
      g.fillRect(x0 - 56, y1, c * cols + 60, 7);
      for (const q of [x0 - 32, x0 + c * cols * 0.78]) {
        g.fillStyle = '#17181a';
        g.beginPath();
        g.arc(q, y1 + r + 3, r, 0, 7);
        g.fill();
        g.fillStyle = '#b9bec2';
        g.beginPath();
        g.arc(q, y1 + r + 3, r * 0.45, 0, 7);
        g.fill();
      }
    }
    g.fillStyle = '#fffaf0';
    g.fillRect(x0, y0, c * cols, c * lins);
    g.strokeStyle = 'rgba(90,70,30,.16)';
    g.lineWidth = 1;
    g.beginPath();
    for (let i = 1; i < cols; i++) g.moveTo(x0 + i * c, y0), g.lineTo(x0 + i * c, y1);
    for (let i = 1; i < lins; i++) g.moveTo(x0, y0 + i * c), g.lineTo(x0 + c * cols, y0 + i * c);
    g.stroke();
    // paredes do baú; o lado aberto é por onde se tira
    g.strokeStyle = lado ? '#8a6238' : '#c4261d';
    g.lineWidth = 6;
    g.beginPath();
    if (lado) g.moveTo(x0 + c * cols + 3, y0 - 3), g.lineTo(x0 - 3, y0 - 3), g.lineTo(x0 - 3, y1 + 3), g.lineTo(x0 + c * cols + 3, y1 + 3);
    else g.moveTo(x0 - 3, y0 - 8), g.lineTo(x0 - 3, y1 + 3), g.lineTo(x0 + c * cols + 3, y1 + 3), g.lineTo(x0 + c * cols + 3, y0 - 8);
    g.stroke();
    g.fillStyle = '#5a4a2a';
    g.font = 'bold 12px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (lado) {
      g.save();
      g.translate(x0 + c * cols + 15, (y0 + y1) / 2);
      g.rotate(Math.PI / 2);
      g.fillText('PORTA', 0, 0);
      g.restore();
    } else g.fillText('TAMPA', x0 + (c * cols) / 2, y0 - 14);
    const ruins = new Set(a.problemas.map((p) => p.i));
    let anda = false;
    const poe = (p: Posto, alfa: number, sobe = 0) => {
      const v = o.volumes[p.i];
      const [x, y, w, h] = [x0 + p.x * c, y1 - (p.y + v.h + sobe) * c, v.w * c, v.h * c];
      g.globalAlpha = alfa;
      pintaVolume(g, v.fig, x + 1, y + 1, w - 2, h - 2);
      g.lineWidth = ruins.has(p.i) && alfa === 1 ? 3 : 1.5;
      g.strokeStyle = ruins.has(p.i) && alfa === 1 ? '#d6322a' : 'rgba(40,28,8,.55)';
      g.beginPath();
      g.roundRect(x + 1, y + 1, w - 2, h - 2, 4);
      g.stroke();
      numeroNoMapa(g, x + w - 10, y + 10, 8, { n: String(v.parada + 1), cor: CORES[v.parada % CORES.length] });
      g.globalAlpha = 1;
    };
    for (const p of this.postos) {
      const q = this.caindo;
      const t = q && q.i === p.i ? Math.min(1, (performance.now() - q.t0) / 190) : 1;
      if (t < 1) anda = true;
      poe(p, 1, q && t < 1 ? q.de * (1 - t * t) : 0);
    }
    if (this.fantasma) poe(this.fantasma, 0.5);
    if (anda) requestAnimationFrame(() => this.desenha());
  }
}
