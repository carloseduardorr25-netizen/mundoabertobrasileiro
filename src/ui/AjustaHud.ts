import { dados, num, type Dados } from '../core/Salvo';

/** Uma parte da tela que dá para mudar de lugar e de tamanho. */
interface Peca {
  id: string;
  nome: string;
  sel: string;
  /** Em que situação ela aparece. */
  quando: 'sempre' | 'pe' | 'carro';
  /** Só existe no celular (ou só no computador). */
  so?: 'cel' | 'pc';
}
const PECAS: Peca[] = [
  { id: 'mapa', nome: 'Minimapa', sel: '.minimap', quando: 'sempre' },
  { id: 'nec', nome: 'Fome, sede e calor', sel: '.hud-needs', quando: 'sempre' },
  { id: 'dinheiro', nome: 'Hora, dinheiro e vida', sel: '.hud-top-right', quando: 'sempre' },
  { id: 'veloz', nome: 'Velocidade e gasolina', sel: '.hud-vehicle', quando: 'carro' },
  { id: 'municao', nome: 'Arma e munição', sel: '.municao', quando: 'pe', so: 'pc' },
  { id: 'andar', nome: 'Controle de andar', sel: '.stick', quando: 'sempre', so: 'cel' },
  { id: 'menu', nome: 'Menu', sel: '.tbtn-menu', quando: 'sempre', so: 'cel' },
  { id: 'sacola', nome: 'Sacola', sel: '.tbtn-bag', quando: 'sempre', so: 'cel' },
  { id: 'celular', nome: 'Celular', sel: '.tbtn-cel', quando: 'sempre', so: 'cel' },
  { id: 'radio', nome: 'Rádio do carro', sel: '.tbtn-radio', quando: 'carro', so: 'cel' },
  { id: 'mira', nome: 'Mira de usar as coisas', sel: '.tbtn-mira', quando: 'pe', so: 'cel' },
  { id: 'arma', nome: 'Armas', sel: '.tbtn-arma', quando: 'pe', so: 'cel' },
  { id: 'pular', nome: 'Pular e frear', sel: '.tbtn-jump', quando: 'sempre', so: 'cel' },
  { id: 'usar', nome: 'Usar (botão grande)', sel: '.tbtn-a1', quando: 'sempre', so: 'cel' },
  { id: 'usar2', nome: 'Segunda ação', sel: '.tbtn-a2, .tbtn-down', quando: 'sempre', so: 'cel' },
  { id: 'tiro', nome: 'Soco e tiro', sel: '.tbtn-tiro', quando: 'pe', so: 'cel' },
  { id: 'apontar', nome: 'Mirar com a arma', sel: '.tbtn-apontar', quando: 'pe', so: 'cel' },
  { id: 'pente', nome: 'Trocar o pente', sel: '.tbtn-pente', quando: 'pe', so: 'cel' },
  { id: 'grau', nome: 'Grau', sel: '.tbtn-grau', quando: 'carro', so: 'cel' },
];
const MENOR = 0.6;
const MAIOR = 1.8;

/** Quanto cada peça saiu do lugar (parte da largura e da altura da tela) e o tamanho dela. */
type Lugar = [x: number, y: number, tamanho: number];
interface Jeito {
  /** Um jeito para o celular deitado (e o computador) e outro para ele em pé. */
  deitado: Record<string, Lugar>;
  empe: Record<string, Lugar>;
  /** Quanto os botões aparecem (0,3 a 1). */
  forca: number;
}
const novo = (): Jeito => ({ deitado: {}, empe: {}, forca: 1 });

/**
 * Ajeitar a tela: arrastar cada botão e mostrador para onde quiser, mudar o tamanho e deixar mais
 * transparente. O celular e o computador têm cada um o seu jeito, e os dois ficam no jogo salvo.
 */
export class AjustaHud {
  aberto = false;
  private jeito: Jeito = novo();
  private outro: Dados | null = null;
  private raiz = document.createElement('div');
  private quadros = document.createElement('div');
  private caixa = document.createElement('div');
  private modo: 'pe' | 'carro' = 'pe';
  private escolhida: Peca | null = null;
  private fim: () => void = () => undefined;
  private pecas: Peca[];
  private meu: 'cel' | 'pc';

  constructor(cel: boolean) {
    this.meu = cel ? 'cel' : 'pc';
    this.pecas = PECAS.filter((p) => !p.so || p.so === this.meu);
    this.raiz.className = 'ajusta';
    this.raiz.hidden = true;
    this.caixa.className = 'ajusta-caixa';
    this.caixa.innerHTML = `
      <div class="aj-abas"><button data-modo="pe">A pé</button><button data-modo="carro">Dirigindo</button></div>
      <p class="aj-nome" aria-live="polite"></p>
      <div class="aj-linha"><span>Tamanho</span><button data-faz="menos" aria-label="Menor">−</button><b class="aj-tam"></b><button data-faz="mais" aria-label="Maior">+</button></div>
      <label class="aj-linha"><span>Transparência</span><input type="range" min="0" max="70" step="5"></label>
      <div class="aj-linha aj-fim"><button data-faz="este">Voltar este</button><button data-faz="tudo">Voltar tudo</button><button data-faz="pronto">Pronto</button></div>`;
    this.raiz.append(this.quadros, this.caixa);
    document.body.appendChild(this.raiz);
    this.caixa.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button');
      if (!b) return;
      if (b.dataset.modo) this.muda(b.dataset.modo as 'pe' | 'carro');
      else if (b.dataset.faz === 'pronto') this.fecha();
      else if (b.dataset.faz === 'mais') this.cresce(0.1);
      else if (b.dataset.faz === 'menos') this.cresce(-0.1);
      else if (b.dataset.faz === 'este' && this.escolhida) this.volta1(this.escolhida);
      else if (b.dataset.faz === 'tudo') {
        this.jeito[this.lado] = {};
        this.jeito.forca = 1;
        this.aplica();
        this.desenha();
      }
    });
    this.caixa.querySelector('input')!.addEventListener('input', (e) => {
      this.jeito.forca = 1 - Number((e.target as HTMLInputElement).value) / 100;
      this.aplica();
    });
    this.arrasta();
    window.addEventListener('resize', () => {
      this.aplica();
      if (this.aberto) requestAnimationFrame(() => this.desenha());
    });
    this.aplica();
  }

  private get lado(): 'deitado' | 'empe' {
    return this.meu === 'cel' && innerHeight > innerWidth ? 'empe' : 'deitado';
  }
  private lugar(p: Peca): Lugar {
    return this.jeito[this.lado][p.id] ?? [0, 0, 1];
  }
  /** O quanto o controle de andar está maior ou menor. */
  get andar(): number {
    return this.jeito[this.lado].andar?.[2] ?? 1;
  }

  /** Põe cada peça no lugar escolhido. */
  aplica(): void {
    document.body.style.setProperty('--forca', String(this.jeito.forca));
    for (const p of this.pecas) {
      const [x, y, t] = this.lugar(p);
      const mexeu = x !== 0 || y !== 0 || t !== 1;
      for (const el of document.querySelectorAll<HTMLElement>(p.sel)) {
        el.classList.toggle('ajustado', mexeu);
        if (!mexeu) continue;
        el.style.setProperty('--hx', `${(x * 100).toFixed(2)}vw`);
        el.style.setProperty('--hy', `${(y * 100).toFixed(2)}vh`);
        el.style.setProperty('--ht', t.toFixed(2));
      }
    }
  }

  // ------------------------------------------------------------ a tela de ajeitar

  /** Abre por cima do jogo parado; `fim` é chamado ao terminar. */
  abre(dirigindo: boolean, fim: () => void): void {
    this.fim = fim;
    this.aberto = true;
    this.escolhida = null;
    this.raiz.hidden = false;
    document.body.classList.add('ajustando');
    this.caixa.querySelector('input')!.value = String(Math.round((1 - this.jeito.forca) * 100));
    this.muda(dirigindo ? 'carro' : 'pe');
  }
  fecha(): void {
    if (!this.aberto) return;
    this.aberto = false;
    this.raiz.hidden = true;
    document.body.classList.remove('ajustando');
    this.mostra(false);
    this.fim();
  }
  private muda(m: 'pe' | 'carro'): void {
    this.modo = m;
    if (this.escolhida && !this.daqui(this.escolhida)) this.escolhida = null;
    for (const b of this.caixa.querySelectorAll<HTMLElement>('[data-modo]')) b.setAttribute('aria-pressed', String(b.dataset.modo === m));
    this.mostra(true);
    this.desenha();
  }
  private daqui(p: Peca): boolean {
    return p.quando === 'sempre' || p.quando === this.modo;
  }
  private um(p: Peca): HTMLElement | null {
    return document.querySelector<HTMLElement>(p.sel);
  }
  /** Todas as peças desta situação ficam à vista, mesmo as que só aparecem de vez em quando. */
  private mostra(sim: boolean): void {
    const pai = document.querySelector<HTMLElement>('.arma-ui');
    if (sim) pai?.style.setProperty('display', 'block', 'important');
    else pai?.style.removeProperty('display');
    for (const p of this.pecas) {
      const el = this.um(p);
      if (!el) continue;
      if (!sim) el.style.removeProperty('display');
      else el.style.setProperty('display', !this.daqui(p) ? 'none' : el.matches('.tbtn, .hud-vehicle, .hud-needs, .municao') ? 'flex' : 'block', 'important');
      el.classList.toggle('aj-vazio', sim && this.daqui(p) && !el.childElementCount && !el.matches('canvas'));
    }
  }

  private desenha(): void {
    this.quadros.replaceChildren();
    for (const p of this.pecas) {
      const el = this.um(p);
      if (!el || !this.daqui(p)) continue;
      const r = el.getBoundingClientRect();
      const q = document.createElement('div');
      q.className = `aj-quadro${p === this.escolhida ? ' sim' : ''}${el.matches('.tbtn, .minimap, .stick') ? ' redondo' : ''}`;
      q.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
      if (el.classList.contains('aj-vazio')) q.textContent = p.nome;
      this.quadros.appendChild(q);
    }
    const p = this.escolhida;
    this.caixa.querySelector('.aj-nome')!.textContent = p ? p.nome : 'Arraste cada coisa para onde quiser';
    this.caixa.querySelector('.aj-tam')!.textContent = p ? `${Math.round(this.lugar(p)[2] * 100)}%` : '–';
    for (const b of this.caixa.querySelectorAll<HTMLButtonElement>('[data-faz=mais], [data-faz=menos], [data-faz=este]')) b.disabled = !p;
  }

  private guardaLugar(p: Peca, l: Lugar): void {
    this.jeito[this.lado][p.id] = l;
    this.aplica();
    // (nada sai da tela)
    const r = this.um(p)!.getBoundingClientRect();
    const dx = r.left < 0 ? -r.left : r.right > innerWidth ? innerWidth - r.right : 0;
    const dy = r.top < 0 ? -r.top : r.bottom > innerHeight ? innerHeight - r.bottom : 0;
    if (dx || dy) {
      this.jeito[this.lado][p.id] = [l[0] + dx / innerWidth, l[1] + dy / innerHeight, l[2]];
      this.aplica();
    }
    this.desenha();
  }
  private cresce(n: number): void {
    const p = this.escolhida;
    if (!p) return;
    const [x, y, t] = this.lugar(p);
    this.guardaLugar(p, [x, y, Math.min(MAIOR, Math.max(MENOR, Math.round((t + n) * 10) / 10))]);
  }
  private volta1(p: Peca): void {
    delete this.jeito[this.lado][p.id];
    this.aplica();
    this.desenha();
  }

  private arrasta(): void {
    let puxa: { id: number; p: Peca; x: number; y: number; de: Lugar } | null = null;
    this.quadros.className = 'aj-area';
    this.quadros.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (puxa) return;
      // a menor peça embaixo do dedo (com uma folga), para o minimapa não esconder um botão
      let melhor: Peca | null = null;
      let area = Infinity;
      for (const p of this.pecas) {
        if (!this.daqui(p)) continue;
        const r = this.um(p)?.getBoundingClientRect();
        if (!r || e.clientX < r.left - 5 || e.clientX > r.right + 5 || e.clientY < r.top - 5 || e.clientY > r.bottom + 5) continue;
        const dentro = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
        const a = r.width * r.height * (dentro ? 1 : 50);
        if (a < area) [melhor, area] = [p, a];
      }
      this.escolhida = melhor;
      if (melhor) {
        puxa = { id: e.pointerId, p: melhor, x: e.clientX, y: e.clientY, de: [...this.lugar(melhor)] };
        this.quadros.setPointerCapture(e.pointerId);
      }
      this.desenha();
    });
    this.quadros.addEventListener('pointermove', (e) => {
      if (!puxa || e.pointerId !== puxa.id) return;
      const [dx, dy] = [e.clientX - puxa.x, e.clientY - puxa.y];
      if (Math.hypot(dx, dy) < 3) return;
      this.guardaLugar(puxa.p, [puxa.de[0] + dx / innerWidth, puxa.de[1] + dy / innerHeight, puxa.de[2]]);
    });
    for (const ev of ['pointerup', 'pointercancel'] as const) this.quadros.addEventListener(ev, (e) => {
      if (puxa?.id === e.pointerId) puxa = null;
    });
  }

  // ------------------------------------------------------------ jogo salvo

  guarda(): Dados {
    const outra = this.meu === 'cel' ? 'pc' : 'cel';
    return { [this.meu]: this.jeito, ...(this.outro ? { [outra]: this.outro } : {}) };
  }
  volta(d: Dados): void {
    const outra = this.meu === 'cel' ? 'pc' : 'cel';
    this.outro = d[outra] ? dados(d[outra]) : null;
    const m = dados(d[this.meu]);
    const le = (q: unknown): Record<string, Lugar> => {
      const r: Record<string, Lugar> = {};
      for (const [id, v] of Object.entries(dados(q))) if (Array.isArray(v) && PECAS.some((p) => p.id === id)) r[id] = [num(v[0], 0, -1, 1), num(v[1], 0, -1, 1), num(v[2], 1, MENOR, MAIOR)];
      return r;
    };
    this.jeito = { deitado: le(m.deitado), empe: le(m.empe), forca: num(m.forca, 1, 0.3, 1) };
    this.aplica();
  }
}
