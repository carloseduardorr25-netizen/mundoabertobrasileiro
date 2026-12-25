import { brl } from '../economy/Wallet';
import { TelaDaCozinha, type Fim } from './Cozinha';

type G = CanvasRenderingContext2D;
export interface CartaoDeEscolha {
  nome: string;
  detalhe?: string;
  /** Desenho numa folha de 100 × 100. */
  pinta?: (g: G) => void;
  cor?: string;
  /** Já foi pedido: aparece em destaque (só na aula e para quem está começando). */
  vale?: boolean;
  /** O certo de verdade (só para os testes; não aparece). */
  certa?: boolean;
}
export interface PontoDoMotor {
  id: string;
  nome: string;
  /** Lugar no desenho (0 a 100) e o que se vê olhando de perto. */
  x: number;
  y: number;
  visto: string;
  ruim: boolean;
}
export interface Mistura {
  /** Tintas de base e quantas gotas de cada uma a cor certa leva. */
  potes: { nome: string; cor: string }[];
  certa: number[];
  dica: boolean;
}
type RGB = [number, number, number];
const rgb = (c: string): RGB => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) as RGB;
/** Mistura de tinta de verdade: branco clareia, preto escurece, azul com amarelo dá verde. */
export function misturada(potes: { cor: string }[], n: number[]): string {
  const total = n.reduce((a, b) => a + b, 0);
  if (!total) return '#f7f4ea';
  // (média geométrica: a luz que sobra depois de passar por todas)
  const c = [0, 1, 2].map((k) => Math.exp(potes.reduce((s, p, i) => s + (n[i] / total) * Math.log(Math.max(10, rgb(p.cor)[k]) / 255), 0)) * 255);
  return `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
}
/** Quanto duas cores se parecem (1 = iguais). */
export function parecidas(a: string, b: string): number {
  const [p, q] = [rgb(a), rgb(b)];
  const d = Math.sqrt(0.3 * (p[0] - q[0]) ** 2 + 0.5 * (p[1] - q[1]) ** 2 + 0.2 * (p[2] - q[2]) ** 2);
  return Math.max(0, 1 - d / 110);
}

/** As telas de trabalhar de perto dos ofícios: a bomba, o pano, a mistura de tinta, a esteira, o motor... */
export class TelaDoOficio extends TelaDaCozinha {
  private certo: (() => void) | null = null;
  private solta: (() => void) | null = null;

  override fecha(): void {
    super.fecha();
    this.certo = null;
    this.solta?.();
    this.solta = null;
  }
  private larga<T>(fim: Fim<T>): () => void {
    return () => (this.fecha(), fim(null));
  }
  /** Folha de desenho de `w` × `h`, nítida. */
  protected papel(q: HTMLCanvasElement, w: number, h: number): G {
    const k = Math.min(2, devicePixelRatio || 1);
    q.width = w * k;
    q.height = h * k;
    q.style.aspectRatio = `${w} / ${h}`;
    const g = q.getContext('2d')!;
    g.scale(k, k);
    return g;
  }
  protected no(q: HTMLElement, e: PointerEvent, w: number, h: number): [number, number] {
    const r = q.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * w, ((e.clientY - r.top) / r.height) * h];
  }

  /** Escolher um cartão (chamada do rádio, bico da bomba, peça da prateleira). */
  cartoes(titulo: string, dica: string, l: CartaoDeEscolha[], fim: Fim<number>, volta = 'Voltar'): void {
    const r = this.abre('cartoes', titulo, '<p class="bancada-dica"></p><div class="bancada-lista"></div>', this.larga(fim));
    const v = r.querySelector('.bancada-volta')!;
    if (volta !== 'Voltar') v.textContent = volta;
    r.querySelector('.bancada-dica')!.textContent = dica;
    r.querySelector('.bancada-lista')!.append(...l.map((c, i) => {
      const b = document.createElement('button');
      b.className = c.vale ? 'pedido' : '';
      b.innerHTML = `${c.pinta ? '<canvas></canvas>' : ''}<span></span><small></small>`;
      if (c.cor) b.style.boxShadow = `inset 0 7px 0 ${c.cor}`;
      if (c.pinta) {
        const g = this.papel(b.querySelector('canvas')!, 100, 100);
        c.pinta(g);
      }
      b.querySelector('span')!.textContent = c.nome;
      b.querySelector('small')!.textContent = c.detalhe ?? '';
      b.addEventListener('click', () => (this.fecha(), fim(i)));
      return b;
    }));
    const certa = l.findIndex((c) => c.certa);
    this.certo = () => (r.querySelectorAll<HTMLButtonElement>('.bancada-lista button')[certa] ?? r.querySelector<HTMLButtonElement>('.pedido') ?? r.querySelector<HTMLButtonElement>('.bancada-lista button'))!.click();
  }

  /** A bomba: segurar para pôr, soltar no valor pedido. Um toque curto põe só um pouquinho. */
  bomba(o: { titulo: string; dica: string; preco: number; alvo: number; cheio: boolean; mostra: boolean; vel: number; som: (liga: boolean) => void }, fim: Fim<number>): void {
    const r = this.abre('bomba', o.titulo, `<div class="bancada-meio"><div class="bomba-visor"><small>TOTAL A PAGAR</small><b class="bomba-reais">0,00</b><small>LITROS</small><b class="bomba-litros">0,00</b></div><p></p></div>
      <div class="bancada-regua"><s></s><i></i></div><div class="bancada-dois"><button class="bancada-bate">Segure para abastecer${this.touch ? '' : ' · Espaço'}</button><button class="bancada-pronto">Tirar o bico</button></div>`, null);
    r.querySelector('p')!.textContent = o.dica;
    const [reais, litros, marca, verde, pronto] = ['.bomba-reais', '.bomba-litros', '.bancada-regua i', '.bancada-regua s', '.bancada-pronto'].map((s) => r.querySelector<HTMLElement>(s)!);
    const teto = o.alvo * 1.35;
    verde.style.left = `${(o.alvo / teto) * 100 - 1.5}%`;
    verde.style.width = '3%';
    let v = 0;
    let q = 0;
    let abre = false;
    let desarmou = false;
    const pinta = () => {
      reais.textContent = brl(Math.round(v)).slice(3);
      litros.textContent = (v / o.preco).toFixed(2).replace('.', ',');
      marca.style.left = `${Math.min(100, (v / teto) * 100)}%`;
      const certo = Math.abs(v - o.alvo) <= 10 || (o.cheio && desarmou);
      pronto.classList.toggle('vale', certo);
      reais.classList.toggle('certo', o.mostra && certo);
      reais.classList.toggle('passou', o.mostra && v > o.alvo + 10);
    };
    this.anda = (dt) => {
      if (!abre) return;
      q = Math.min(1, q + dt * 1.6);
      // (chegando perto do valor, o bico pinga devagar para dar tempo)
      const falta = o.alvo - v;
      const perto = falta > 0 && falta < o.alvo * 0.16 ? 0.28 : 1;
      v += dt * o.vel * q * perto;
      if (o.cheio && v >= o.alvo) (v = o.alvo), (desarmou = true), this.bate?.(false), (r.querySelector('p')!.textContent = 'Clac! O bico desarmou: tanque cheio. Tire o bico.');
      if (v >= teto) (v = teto), this.bate?.(false);
      pinta();
    };
    this.bate = (desce) => {
      if (desce && desarmou) return;
      if (desce === abre) return;
      abre = desce;
      q = desce ? 0.12 : 0;
      o.som(desce);
    };
    this.solta = () => o.som(false);
    const b = r.querySelector<HTMLElement>('.bancada-bate')!;
    b.addEventListener('pointerdown', (e) => (b.setPointerCapture(e.pointerId), this.bate?.(true)));
    for (const ev of ['pointerup', 'pointercancel']) b.addEventListener(ev, () => this.bate?.(false));
    const acaba = () => {
      if (v < 5) return;
      const n = Math.round(v / 5) * 5;
      this.fecha();
      fim(n);
    };
    this.confirma = acaba;
    pronto.addEventListener('click', acaba);
    this.certo = () => {
      this.bate?.(true);
      for (let k = 0; k < 9000 && v < o.alvo - 2 && abre; k++) this.update(0.005);
      this.bate?.(false);
      acaba();
    };
    pinta();
  }

  /**
   * Passar a mão na folha até cobrir tudo: pano no vidro, lixa na lata, massa na parede e a pistola de
   * tinta (`escorre`: parar no mesmo lugar põe tinta demais). Devolve de 0 a 1.
   */
  esfrega(
    o: { titulo: string; dica: string; w: number; h: number; raio: number; fundo: (g: G) => void; cima: (g: G) => void; tinta?: string; escorre?: number; dentro?: (x: number, y: number) => boolean; alvo?: number; som: () => void },
    fim: Fim<number>,
  ): void {
    const r = this.abre('esfrega', o.titulo, '<p class="bancada-dica"></p><canvas class="esfrega"></canvas><footer class="esfrega-pe"><div class="bancada-regua"><s></s></div><button class="bancada-pronto">Pronto</button></footer>', null);
    r.querySelector('.bancada-dica')!.textContent = o.dica;
    const { w, h } = o;
    const tela = r.querySelector<HTMLCanvasElement>('.esfrega')!;
    const g = this.papel(tela, w, h);
    const camada = document.createElement('canvas');
    camada.width = w;
    camada.height = h;
    const c = camada.getContext('2d')!;
    if (!o.tinta) o.cima(c);
    const NX = 26;
    const NY = Math.max(6, Math.round((NX * h) / w));
    const conta = new Float32Array(NX * NY);
    const vale = Array.from(conta, (_, i) => o.dentro?.((((i % NX) + 0.5) / NX) * w, ((Math.floor(i / NX) + 0.5) / NY) * h) ?? true);
    const quantos = vale.filter(Boolean).length;
    const gotas = new Set<number>();
    let antes: [number, number] | null = null;
    let onde: [number, number] | null = null;
    let barulho = 0;
    const feito = () => conta.reduce((s, n, i) => s + (vale[i] && n >= 1 ? 1 : 0), 0) / quantos;
    const barra = r.querySelector<HTMLElement>('.bancada-regua s')!;
    const pronto = r.querySelector<HTMLButtonElement>('.bancada-pronto')!;
    const desenha = () => {
      g.clearRect(0, 0, w, h);
      o.fundo(g);
      g.drawImage(camada, 0, 0);
      if (o.tinta) o.cima(g);
      if (onde) {
        g.strokeStyle = 'rgba(255,199,46,.95)';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(onde[0], onde[1], o.raio, 0, 7);
        g.stroke();
      }
      const f = feito();
      barra.style.left = '0';
      barra.style.width = `${f * 100}%`;
      pronto.classList.toggle('vale', f >= (o.alvo ?? 0.92));
    };
    const passa = (x: number, y: number, k: number) => {
      const { raio } = o;
      if (o.tinta) {
        const gr = c.createRadialGradient(x, y, raio * 0.2, x, y, raio);
        gr.addColorStop(0, `${o.tinta}${Math.round(Math.min(1, 0.55 * k) * 255).toString(16).padStart(2, '0')}`);
        gr.addColorStop(1, `${o.tinta}00`);
        c.fillStyle = gr;
      } else c.globalCompositeOperation = 'destination-out';
      c.beginPath();
      c.arc(x, y, raio, 0, 7);
      c.fill();
      for (let i = 0; i < conta.length; i++) {
        const [cx, cy] = [(((i % NX) + 0.5) / NX) * w, ((Math.floor(i / NX) + 0.5) / NY) * h];
        const d = Math.hypot(cx - x, cy - y) / raio;
        if (d > 0.95) continue;
        conta[i] += o.tinta ? (1 - d * 0.55) * 0.9 * k : 1;
        // tinta demais no mesmo lugar: escorre
        if (o.escorre && conta[i] > o.escorre && vale[i] && !gotas.has(i) && ![...gotas].some((j) => Math.abs((j % NX) - (i % NX)) < 2 && Math.abs(j - i) < NX * 5)) {
          gotas.add(i);
          c.fillStyle = `${o.tinta}`;
          c.beginPath();
          c.roundRect(cx - 3, cy, 6, h * 0.16, 3);
          c.fill();
          c.fillStyle = 'rgba(0,0,0,.22)';
          c.fillRect(cx + 1, cy, 2, h * 0.15);
        }
      }
      if ((barulho -= 1) < 0) (barulho = 9), o.som();
    };
    const vai = (p: [number, number]) => {
      const a = antes ?? p;
      const L = Math.hypot(p[0] - a[0], p[1] - a[1]);
      const n = Math.max(1, Math.ceil(L / (o.raio * 0.4)));
      for (let i = 1; i <= n; i++) passa(a[0] + ((p[0] - a[0]) * i) / n, a[1] + ((p[1] - a[1]) * i) / n, 1);
      antes = p;
      onde = p;
      desenha();
    };
    tela.addEventListener('pointerdown', (e) => (tela.setPointerCapture(e.pointerId), (antes = null), vai(this.no(tela, e, w, h))));
    tela.addEventListener('pointermove', (e) => {
      const p = this.no(tela, e, w, h);
      if (antes) vai(p);
      else (onde = p), desenha();
    });
    for (const ev of ['pointerup', 'pointercancel']) tela.addEventListener(ev, () => (antes = null));
    // (pistola aberta parada: a tinta continua saindo)
    this.anda = (dt) => {
      if (antes && o.tinta) passa(antes[0], antes[1], dt * 3.2), desenha();
    };
    const acaba = () => {
      const f = feito();
      if (f < 0.35) return;
      this.fecha();
      fim(Math.max(0.15, Math.min(1, f / (o.alvo ?? 0.92)) - gotas.size * 0.09));
    };
    this.confirma = acaba;
    pronto.addEventListener('click', acaba);
    this.certo = () => {
      for (let y = o.raio * 0.5, k = 0; y < h + o.raio; y += o.raio * 0.8, k++) for (let x = 0; x <= w; x += o.raio * 0.5) passa(k % 2 ? w - x : x, y, 1);
      desenha();
      acaba();
    };
    desenha();
  }

  /** Contar o que vai na mistura ou na caixa: tocar para pôr, até ficar igual à lista. */
  conta(o: { titulo: string; dica: string; itens: { nome: string; quer: number; pinta: (g: G) => void }[]; mostra: boolean; botao: string; som: () => void }, fim: Fim<number>): void {
    const r = this.abre('conta', o.titulo, `<p class="bancada-dica"></p><div class="bancada-bandejas conta"></div><footer><button class="bancada-desfaz">Começar de novo</button><button class="bancada-pronto"></button></footer>`, null);
    r.querySelector('.bancada-dica')!.textContent = o.dica;
    const pronto = r.querySelector<HTMLButtonElement>('.bancada-pronto')!;
    pronto.textContent = o.botao;
    const n = o.itens.map(() => 0);
    const pinta = () => {
      r.querySelectorAll<HTMLElement>('.conta button').forEach((b, i) => {
        b.querySelector('b')!.textContent = o.mostra ? `${n[i]} de ${o.itens[i].quer}` : String(n[i]);
        b.classList.toggle('posto', o.mostra && n[i] === o.itens[i].quer);
        b.classList.toggle('demais', o.mostra && n[i] > o.itens[i].quer);
        b.classList.toggle('proximo', o.mostra && n[i] < o.itens[i].quer);
      });
      pronto.classList.toggle('vale', o.mostra ? n.every((q, i) => q === o.itens[i].quer) : n.some(Boolean));
    };
    r.querySelector('.conta')!.append(...o.itens.map((it, i) => {
      const b = document.createElement('button');
      b.innerHTML = '<canvas></canvas><span></span><b></b>';
      it.pinta(this.papel(b.querySelector('canvas')!, 100, 100));
      b.querySelector('span')!.textContent = it.nome;
      b.addEventListener('click', () => (n[i]++, o.som(), pinta()));
      return b;
    }));
    r.querySelector('.bancada-desfaz')!.addEventListener('click', () => (n.fill(0), pinta()));
    const acaba = () => {
      if (!n.some(Boolean)) return;
      const erro = n.reduce((s, q, i) => s + Math.abs(q - o.itens[i].quer), 0);
      this.fecha();
      fim(Math.max(0, 1 - erro * 0.3));
    };
    this.confirma = acaba;
    pronto.addEventListener('click', acaba);
    this.certo = () => {
      o.itens.forEach((it, i) => (n[i] = it.quer));
      acaba();
    };
    pinta();
  }

  /** Misturar tinta até chegar na cor da amostra. */
  mistura(o: Mistura & { titulo: string; dicaTexto: string; som: () => void }, fim: Fim<{ q: number; cor: string }>): void {
    const alvo = misturada(o.potes, o.certa);
    const r = this.abre('mistura', o.titulo, `<p class="bancada-dica"></p><div class="mistura"><div><i class="mistura-alvo"></i><small>A cor pedida</small></div><div><i class="mistura-agora"></i><small>A sua mistura</small></div><b></b></div><div class="bancada-bandejas conta"></div>
      <footer><button class="bancada-desfaz">Limpar a lata</button><button class="bancada-pronto">Usar esta tinta</button></footer>`, null);
    r.querySelector('.bancada-dica')!.textContent = o.dicaTexto;
    r.querySelector<HTMLElement>('.mistura-alvo')!.style.background = alvo;
    const n = o.potes.map(() => 0);
    const pronto = r.querySelector<HTMLButtonElement>('.bancada-pronto')!;
    const nota = () => (n.some(Boolean) ? parecidas(alvo, misturada(o.potes, n)) : 0);
    const pinta = () => {
      const q = nota();
      r.querySelector<HTMLElement>('.mistura-agora')!.style.background = misturada(o.potes, n);
      r.querySelector('.mistura b')!.textContent = n.some(Boolean) ? (q > 0.93 ? 'Igualzinha!' : q > 0.8 ? 'Quase lá' : q > 0.6 ? 'Parecida' : 'Longe da cor') : 'Lata vazia';
      pronto.classList.toggle('vale', q > 0.93);
      r.querySelectorAll<HTMLElement>('.conta button').forEach((b, i) => {
        b.querySelector('b')!.textContent = o.dica ? `${n[i]} de ${o.certa[i]}` : String(n[i]);
        b.classList.toggle('proximo', o.dica && n[i] < o.certa[i]);
        b.classList.toggle('posto', o.dica && o.certa[i] > 0 && n[i] === o.certa[i]);
        b.classList.toggle('demais', o.dica && n[i] > o.certa[i]);
      });
    };
    r.querySelector('.conta')!.append(...o.potes.map((p, i) => {
      const b = document.createElement('button');
      b.innerHTML = '<i class="pote"></i><span></span><b></b>';
      b.querySelector<HTMLElement>('i')!.style.background = p.cor;
      b.querySelector('span')!.textContent = p.nome;
      b.addEventListener('click', () => {
        if (n.reduce((a, q) => a + q, 0) >= 14) return;
        n[i]++;
        o.som();
        pinta();
      });
      return b;
    }));
    r.querySelector('.bancada-desfaz')!.addEventListener('click', () => (n.fill(0), pinta()));
    const acaba = () => {
      if (!n.some(Boolean)) return;
      const q = { q: nota(), cor: misturada(o.potes, n) };
      this.fecha();
      fim(q);
    };
    this.confirma = acaba;
    pronto.addEventListener('click', acaba);
    this.certo = () => {
      o.certa.forEach((q, i) => (n[i] = q));
      acaba();
    };
    pinta();
  }

  /** A esteira andando: tocar no que tem defeito antes que ele passe. */
  esteira(o: { titulo: string; dica: string; total: number; ruins: number; vel: number; pinta: (g: G, k: number, ruim: number) => void; som: (bom: boolean) => void }, fim: Fim<{ pegou: number; ruins: number; errou: number }>): void {
    const [W, H] = [640, 230];
    const r = this.abre('esteira', o.titulo, '<p class="bancada-dica"></p><canvas class="esfrega"></canvas><footer class="esfrega-pe"><div class="bancada-regua"><s></s></div><b class="esteira-conta"></b></footer>', null);
    r.querySelector('.bancada-dica')!.textContent = o.dica;
    const tela = r.querySelector<HTMLCanvasElement>('.esfrega')!;
    const g = this.papel(tela, W, H);
    // em que posição da fila vêm os defeituosos
    const ruins = new Map<number, number>();
    while (ruins.size < o.ruins) {
      const k = Math.floor(Math.random() * (o.total - 1)) + 1;
      if (!ruins.has(k)) ruins.set(k, 1 + (ruins.size % 3));
    }
    const PASSO = 142;
    const fora = new Map<number, number>();
    let x0 = -90;
    let pegou = 0;
    let errou = 0;
    let t = 0;
    const em = (i: number) => x0 - i * PASSO;
    const conta = r.querySelector('.esteira-conta')!;
    const barra = r.querySelector<HTMLElement>('.bancada-regua s')!;
    const desenha = () => {
      g.fillStyle = '#cfd6d4';
      g.fillRect(0, 0, W, H);
      g.fillStyle = '#8a9290';
      g.fillRect(0, 34, W, 162);
      g.fillStyle = '#2d3133';
      g.fillRect(0, 42, W, 146);
      g.fillStyle = '#3a4043';
      for (let x = (x0 % 46) - 46; x < W + 46; x += 46) g.fillRect(x, 42, 5, 146);
      g.fillStyle = '#f2c12e';
      for (let x = 0; x < W; x += 40) g.fillRect(x, 198, 20, 7);
      for (let i = 0; i < o.total; i++) {
        const x = em(i);
        if (x < -80 || x > W + 80) continue;
        const s = fora.get(i);
        if (s !== undefined && s > 0.5) continue;
        g.save();
        g.translate(x, 115 - (s ? s * 240 : 0));
        g.scale(1.25, 1.25);
        o.pinta(g, i, ruins.get(i) ?? 0);
        g.restore();
      }
      conta.textContent = `Defeitos tirados: ${pegou}`;
      barra.style.left = '0';
      barra.style.width = `${Math.min(1, (x0 + 90) / (W + o.total * PASSO)) * 100}%`;
    };
    const bate = (i: number) => {
      if (fora.has(i)) return;
      fora.set(i, 0.001);
      const bom = ruins.has(i);
      if (bom) pegou++;
      else errou++;
      o.som(bom);
    };
    const toca = (x: number, y: number) => {
      if (y < 20 || y > 212) return;
      let [m, k] = [66, -1];
      for (let i = 0; i < o.total; i++) if (!fora.has(i) && Math.abs(em(i) - x) < m) [m, k] = [Math.abs(em(i) - x), i];
      if (k >= 0) bate(k);
    };
    tela.addEventListener('pointerdown', (e) => toca(...this.no(tela, e, W, H)));
    // (no teclado, vale o que está no meio)
    this.bate = (desce) => desce && toca(W / 2, H / 2);
    this.anda = (dt) => {
      t += dt;
      x0 += dt * o.vel * Math.min(1, t);
      for (const [i, s] of fora) fora.set(i, s + dt * 1.6);
      desenha();
      if (em(o.total - 1) > W + 50) {
        this.fecha();
        fim({ pegou, ruins: ruins.size, errou });
      }
    };
    this.certo = () => {
      for (let k = 0; k < 20000 && this.modo === 'esteira'; k++) {
        for (const i of ruins.keys()) if (!fora.has(i) && Math.abs(em(i) - W / 2) < 30) bate(i);
        this.update(0.02);
      }
    };
    desenha();
  }

  /** O motor aberto: tocar nas peças para olhar de perto e dizer qual está ruim. */
  motor(o: { titulo: string; queixa: string; pinta: (g: G) => void; pontos: PontoDoMotor[]; dica: string | null; som: () => void }, fim: Fim<string>): void {
    const [W, H] = [420, 260];
    const r = this.abre('motor', o.titulo, '<p class="bancada-dica"></p><div class="motor"><canvas></canvas></div><p class="motor-visto">Toque nas bolinhas para olhar cada peça de perto.</p><footer><button class="bancada-pronto">É essa peça!</button></footer>', null);
    r.querySelector('.bancada-dica')!.textContent = o.queixa;
    const g = this.papel(r.querySelector('canvas')!, W, H);
    o.pinta(g);
    const pronto = r.querySelector<HTMLButtonElement>('.bancada-pronto')!;
    pronto.disabled = true;
    let agora: PontoDoMotor | null = null;
    r.querySelector('.motor')!.append(...o.pontos.map((p) => {
      const b = document.createElement('button');
      b.className = o.dica === p.id ? 'dica' : '';
      b.style.left = `${p.x}%`;
      b.style.top = `${p.y}%`;
      b.setAttribute('aria-label', p.nome);
      b.dataset.id = p.id;
      b.addEventListener('click', () => {
        agora = p;
        o.som();
        for (const q of r.querySelectorAll('.motor button')) q.classList.toggle('agora', q === b);
        b.classList.add('visto');
        r.querySelector('.motor-visto')!.textContent = `${p.nome}: ${p.visto}`;
        pronto.disabled = false;
        pronto.classList.add('vale');
        pronto.textContent = `Trocar: ${p.nome.toLowerCase()}`;
      });
      return b;
    }));
    const acaba = () => {
      if (!agora) return;
      const { id } = agora;
      this.fecha();
      fim(id);
    };
    this.confirma = acaba;
    pronto.addEventListener('click', acaba);
    this.certo = () => {
      agora = o.pontos.find((p) => p.ruim)!;
      acaba();
    };
  }

  /** Apertar os parafusos em cruz: um, o da frente dele, e assim por diante. */
  cruz(o: { titulo: string; dica: string; n: number; mostra: boolean; som: (bom: boolean) => void }, fim: Fim<number>): void {
    const r = this.abre('cruz', o.titulo, '<div class="bancada-meio"><div class="roda"></div><p></p></div>', null);
    r.querySelector('p')!.textContent = o.dica;
    const roda = r.querySelector('.roda')!;
    // com 4 parafusos o de frente é o oposto; com 5, o que pula um
    const pula = o.n === 4 ? [0, 2, 1, 3] : [0, 2, 4, 1, 3];
    let k = 0;
    let ini = -1;
    let erros = 0;
    const certo = (i: number) => {
      if (ini < 0) return true;
      const passo = (((i - ini) % o.n) + o.n) % o.n;
      return o.n === 4 ? (k === 1 ? passo === 2 : k === 2 ? passo % 2 === 1 : passo === (((pen - ini) % 4) + 6) % 4) : passo === pula[k] || (sentido < 0 && passo === (o.n - pula[k]) % o.n) || (k === 1 && passo === o.n - pula[1]);
    };
    let pen = 0;
    let sentido = 1;
    const marca = () => {
      const bs = [...roda.children] as HTMLElement[];
      bs.forEach((b, i) => b.classList.toggle('dica', o.mostra && !b.classList.contains('feito') && certo(i)));
    };
    roda.append(...Array.from({ length: o.n }, (_, i) => {
      const b = document.createElement('button');
      const a = (i / o.n) * Math.PI * 2 - Math.PI / 2;
      b.style.left = `${50 + Math.cos(a) * 31}%`;
      b.style.top = `${50 + Math.sin(a) * 31}%`;
      b.setAttribute('aria-label', `Parafuso ${i + 1}`);
      b.addEventListener('click', () => {
        if (b.classList.contains('feito')) return;
        const bom = certo(i);
        o.som(bom);
        if (!bom) {
          erros++;
          b.classList.remove('errou');
          void b.offsetWidth;
          b.classList.add('errou');
          return;
        }
        if (ini < 0) ini = i;
        else if (k === 1 && o.n === 5) sentido = (i - ini + o.n) % o.n === 2 ? 1 : -1;
        if (k === 2) pen = i;
        k++;
        b.classList.add('feito');
        b.textContent = String(k);
        if (k < o.n) return marca();
        this.fecha();
        fim(Math.max(0.2, 1 - erros * 0.2));
      });
      return b;
    }));
    this.certo = () => {
      for (let q = 0; q < 30 && this.modo === 'cruz'; q++) for (const b of [...roda.children] as HTMLButtonElement[]) {
        if (this.modo !== 'cruz') break;
        if (!b.classList.contains('feito') && certo([...roda.children].indexOf(b))) b.click();
      }
    };
    marca();
  }

  override acerta(): void {
    if (this.certo) this.certo();
    else super.acerta();
  }
}
