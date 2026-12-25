import { INGREDIENTES, PRATOS, quantos } from '../trabalhos/cozinha/dados';
import { figura, pintaMontagem } from '../trabalhos/cozinha/desenhos';
import { segura } from './Trabalho';

export interface ComandaNaTela {
  id: number;
  lugar: string;
  nome: string;
  itens: { id: string; n: number; feito: boolean; fazendo: boolean }[];
  /** Paciência (0 a 1). */
  f: number;
  /** O freguês do próximo passo. */
  vez: boolean;
}

/** As comandas penduradas no canto da tela, na ordem em que chegaram. */
export class Comandas {
  private root = document.createElement('div');
  private chave = '';

  constructor() {
    this.root.className = 'comandas';
    document.body.appendChild(this.root);
  }

  mostra(l: ComandaNaTela[] | null): void {
    document.body.classList.toggle('na-cozinha', !!l);
    const chave = l ? l.map((c) => `${c.id}${c.vez}${c.itens.map((i) => `${i.id}${i.n}${i.feito}${i.fazendo}`).join()}`).join('|') : '';
    if (chave !== this.chave) {
      this.chave = chave;
      this.root.replaceChildren(...(l ?? []).slice(0, 6).map((c) => {
        const d = document.createElement('div');
        d.className = `comanda${c.vez ? ' vez' : ''}`;
        d.innerHTML = '<header><b></b><span></span></header><ul></ul><i><u></u></i>';
        d.querySelector('b')!.textContent = c.lugar;
        d.querySelector('span')!.textContent = c.nome;
        d.querySelector('ul')!.append(...c.itens.map((i) => {
          const li = document.createElement('li');
          li.className = i.feito ? 'feito' : i.fazendo ? 'fazendo' : '';
          const img = document.createElement('img');
          img.src = figura('prato', i.id);
          img.alt = '';
          li.append(img, quantos(i.id, i.n));
          return li;
        }));
        return d;
      }));
    }
    (l ?? []).slice(0, 6).forEach((c, k) => {
      const u = this.root.children[k]?.querySelector('u');
      if (!u) return;
      u.style.width = `${Math.max(0, c.f) * 100}%`;
      u.className = c.f < 0.3 ? 'ruim' : c.f < 0.6 ? 'medio' : '';
    });
  }
}

type Fim<T> = (r: T | null) => void;
const PEDE = 280;

/** A tela de trabalhar de perto: escolher o que vai ao fogo, montar, abrir a massa, cortar e encher o copo. */
export class TelaDaCozinha {
  private root = document.createElement('div');
  aberta = false;
  modo: '' | 'escolhe' | 'monta' | 'toque' | 'enche' = '';
  private anda: ((dt: number) => void) | null = null;
  private bate: ((desce: boolean) => void) | null = null;
  private volta: (() => void) | null = null;
  private confirma: (() => void) | null = null;
  private aperto = false;

  constructor(private touch: boolean) {
    this.root.className = 'bancada hidden';
    document.body.appendChild(this.root);
    segura(this.root);
    // Espaço e E valem como o toque; Esc volta
    addEventListener('keydown', (e) => {
      if (!this.aberta || !['Escape', 'Enter', 'Space', 'KeyE'].includes(e.code)) return;
      // (a tecla é só daqui: fechar a tela não pode abrir o menu nem fazer pular)
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      if (e.code === 'Escape') this.volta?.();
      else if (e.code === 'Enter') this.confirma ? this.confirma() : this.bate?.(true);
      else (this.aperto = true), this.bate?.(true);
    }, true);
    addEventListener('keyup', (e) => {
      if (this.aberta && this.aperto && (e.code === 'Space' || e.code === 'KeyE')) (this.aperto = false), this.bate?.(false);
    });
  }

  private abre(modo: TelaDaCozinha['modo'], titulo: string, miolo: string, volta: (() => void) | null): HTMLElement {
    this.fecha();
    this.aberta = true;
    this.modo = modo;
    this.root.className = `bancada modo-${modo}`;
    this.root.innerHTML = `<div class="bancada-caixa"><header><b></b>${volta ? `<button class="bancada-volta">Voltar${this.touch ? '' : ' <kbd>Esc</kbd>'}</button>` : ''}</header>${miolo}</div>`;
    this.root.querySelector('header b')!.textContent = titulo;
    this.volta = volta;
    if (volta) this.root.querySelector('.bancada-volta')!.addEventListener('click', volta);
    document.body.classList.add('na-bancada');
    return this.root;
  }
  fecha(): void {
    this.aberta = false;
    this.modo = '';
    this.anda = this.bate = this.volta = this.confirma = null;
    this.aperto = false;
    this.root.className = 'bancada hidden';
    document.body.classList.remove('na-bancada');
  }
  update(dt: number): void {
    this.anda?.(dt);
  }
  private folha(q: HTMLCanvasElement, pinta: (g: CanvasRenderingContext2D) => void): void {
    q.width = q.height = PEDE;
    const g = q.getContext('2d')!;
    g.scale(PEDE / 100, PEDE / 100);
    pinta(g);
  }

  /** O que vai fazer? `n`: quantos as comandas pedem. */
  escolhe(titulo: string, l: { id: string; n: number }[], fim: Fim<string>): void {
    const r = this.abre('escolhe', titulo, '<div class="bancada-lista"></div>', () => (this.fecha(), fim(null)));
    r.querySelector('.bancada-lista')!.append(...l.map(({ id, n }) => {
      const b = document.createElement('button');
      b.className = n ? 'pedido' : '';
      b.dataset.id = id;
      b.innerHTML = `<img alt="" src="${figura('prato', id)}"><span></span>${n ? '<em></em>' : ''}`;
      b.querySelector('span')!.textContent = PRATOS[id].nome;
      if (n) b.querySelector('em')!.textContent = n > 1 ? `${n} pedidos` : 'Pedido';
      b.addEventListener('click', () => (this.fecha(), fim(id)));
      return b;
    }));
  }

  /** Montar um prato: os ingredientes da bancada e a receita (aberta para quem está começando). */
  monta(id: string, opcoes: { bandejas: string[]; receita: boolean; som: () => void }, fim: Fim<string[]>): void {
    const p = PRATOS[id];
    const feitos: string[] = [];
    const r = this.abre('monta', p.nome, `<div class="bancada-meio"><canvas></canvas><div class="bancada-receita"><b>Receita</b><ol></ol><button class="bancada-ver">Ver a receita</button></div></div><div class="bancada-bandejas"></div>
      <footer><button class="bancada-desfaz">Desfazer</button><button class="bancada-pronto">Pronto</button></footer>`, () => (this.fecha(), fim(null)));
    let ve = opcoes.receita;
    const receita = p.monta!;
    const pinta = () => {
      this.folha(r.querySelector('canvas')!, (g) => pintaMontagem(g, id, feitos, p.usa));
      const caixa = r.querySelector('.bancada-receita')!;
      caixa.classList.toggle('aberta', ve);
      caixa.querySelector('ol')!.replaceChildren(...(ve ? receita : feitos).map((i) => {
        const li = document.createElement('li');
        li.className = !receita.includes(i) && ve ? 'errado' : feitos.includes(i) ? 'posto' : '';
        li.textContent = INGREDIENTES[i];
        return li;
      }), ...(ve ? feitos.filter((i) => !receita.includes(i)).map((i) => {
        const li = document.createElement('li');
        li.className = 'errado';
        li.textContent = `${INGREDIENTES[i]} não vai`;
        return li;
      }) : []));
      caixa.querySelector('b')!.textContent = ve ? 'Receita' : 'Você pôs';
      for (const b of r.querySelectorAll<HTMLButtonElement>('.bancada-bandejas button')) {
        b.classList.toggle('posto', feitos.includes(b.dataset.id!));
        b.classList.toggle('proximo', ve && receita.find((i) => !feitos.includes(i)) === b.dataset.id);
      }
      r.querySelector<HTMLButtonElement>('.bancada-desfaz')!.disabled = !feitos.length;
      const cheio = receita.every((i) => feitos.includes(i));
      r.querySelector('.bancada-pronto')!.classList.toggle('vale', ve ? cheio : feitos.length >= receita.length);
    };
    r.querySelector('.bancada-bandejas')!.append(...opcoes.bandejas.map((i) => {
      const b = document.createElement('button');
      b.dataset.id = i;
      b.innerHTML = `<img alt="" src="${figura('ingrediente', i)}"><span></span>`;
      b.querySelector('span')!.textContent = INGREDIENTES[i];
      b.addEventListener('click', () => {
        if (feitos.includes(i)) feitos.splice(feitos.indexOf(i), 1);
        else feitos.push(i);
        opcoes.som();
        pinta();
      });
      return b;
    }));
    r.querySelector('.bancada-desfaz')!.addEventListener('click', () => (feitos.pop(), pinta()));
    r.querySelector('.bancada-ver')!.addEventListener('click', () => ((ve = true), pinta()));
    this.confirma = () => {
      if (!feitos.length) return;
      this.fecha();
      fim(feitos);
    };
    r.querySelector('.bancada-pronto')!.addEventListener('click', this.confirma);
    pinta();
  }

  /** Golpes na hora certa (abrir a massa, cortar): o marcador vai e volta, e vale parar no verde. */
  toque(o: { titulo: string; dica: string; botao: string; golpes: number; vel: number; meia: number; pinta: (g: CanvasRenderingContext2D, k: number) => void; som: (bom: boolean) => void }, fim: Fim<number>): void {
    const r = this.abre('toque', o.titulo, '<div class="bancada-meio"><canvas></canvas><p></p></div><div class="bancada-regua"><s></s><i></i></div><button class="bancada-bate"></button>', () => (this.fecha(), fim(null)));
    const [regua, verde, marca] = ['.bancada-regua', '.bancada-regua s', '.bancada-regua i'].map((s) => r.querySelector<HTMLElement>(s)!);
    r.querySelector('p')!.textContent = o.dica;
    const botao = r.querySelector<HTMLButtonElement>('.bancada-bate')!;
    let k = 0;
    let t = Math.random();
    let soma = 0;
    let c = 0.5;
    let trava = 0.25;
    const novo = () => {
      c = 0.25 + Math.random() * 0.5;
      verde.style.left = `${(c - o.meia) * 100}%`;
      verde.style.width = `${o.meia * 200}%`;
      botao.textContent = `${o.botao} (${k + 1} de ${o.golpes})${this.touch ? '' : ' · Espaço'}`;
      this.folha(r.querySelector('canvas')!, (g) => o.pinta(g, k));
    };
    const onde = () => 0.5 - 0.5 * Math.cos(t * Math.PI);
    this.anda = (dt) => {
      trava -= dt;
      t += dt * o.vel;
      marca.style.left = `${onde() * 100}%`;
    };
    this.bate = (desce) => {
      if (!desce || trava > 0) return;
      const longe = Math.abs(onde() - c);
      const q = longe <= o.meia ? 1 : Math.max(0.2, 1 - (longe - o.meia) * 3.2);
      soma += q;
      o.som(q === 1);
      regua.classList.remove('bom', 'mau');
      void regua.offsetWidth;
      regua.classList.add(q === 1 ? 'bom' : 'mau');
      trava = 0.22;
      if (++k < o.golpes) return novo();
      this.fecha();
      fim(soma / o.golpes);
    };
    botao.addEventListener('pointerdown', () => this.bate?.(true));
    novo();
  }

  /** Segurar para encher e soltar na faixa verde. */
  enche(o: { titulo: string; dica: string; cor: string; espuma: boolean; vel: number; som: () => void }, fim: Fim<number>): void {
    const r = this.abre('enche', o.titulo, `<div class="bancada-meio"><div class="bancada-copo${o.espuma ? ' espuma' : ''}"><i></i><s></s></div><p></p></div><button class="bancada-bate">Segure para encher${this.touch ? '' : ' · Espaço'}</button>`, () => (this.fecha(), fim(null)));
    r.querySelector('p')!.textContent = o.dica;
    const liq = r.querySelector<HTMLElement>('.bancada-copo i')!;
    liq.style.background = o.cor;
    let n = 0;
    let abre = false;
    const pinta = () => (liq.style.height = `${Math.min(1.06, n) * 86}%`);
    this.anda = (dt) => {
      if (!abre) return;
      n += dt * o.vel * (0.75 + n * 0.5);
      pinta();
      if (n > 1.12) solta();
    };
    const solta = () => {
      if (!abre) return;
      abre = false;
      if (n < 0.3) return;
      const q = n > 1.03 ? 0.35 : n >= 0.84 ? 1 : Math.max(0.3, n / 0.84 - 0.1);
      if (n < 0.84) {
        // ainda cabe: dá para completar
        r.querySelector('p')!.textContent = 'Ainda falta! Segure mais um pouco, até a faixa verde.';
        return;
      }
      this.fecha();
      fim(q);
    };
    this.bate = (desce) => {
      if (desce) (abre = true), o.som();
      else solta();
    };
    const b = r.querySelector('.bancada-bate')!;
    b.addEventListener('pointerdown', (e) => ((b as HTMLElement).setPointerCapture((e as PointerEvent).pointerId), this.bate?.(true)));
    for (const ev of ['pointerup', 'pointercancel']) b.addEventListener(ev, () => this.bate?.(false));
    pinta();
  }

  /** Para os testes: toca na hora certa, monta a receita ou enche no ponto. */
  acerta(): void {
    const { root: r } = this;
    if (this.modo === 'monta') {
      r.querySelector<HTMLButtonElement>('.bancada-ver')!.click();
      for (let k = 0; k < 9; k++) r.querySelector<HTMLButtonElement>('.bancada-bandejas .proximo')?.click();
      r.querySelector<HTMLButtonElement>('.bancada-pronto')!.click();
    } else if (this.modo === 'toque') {
      for (let k = 0; k < 2000 && this.modo === 'toque'; k++) {
        this.update(0.01);
        const s = r.querySelector<HTMLElement>('.bancada-regua s')!;
        const x = parseFloat(r.querySelector<HTMLElement>('.bancada-regua i')!.style.left);
        if (x > parseFloat(s.style.left) && x < parseFloat(s.style.left) + parseFloat(s.style.width)) this.bate?.(true);
      }
    } else if (this.modo === 'enche') {
      this.bate?.(true);
      for (let k = 0; k < 2000 && parseFloat(r.querySelector<HTMLElement>('.bancada-copo i')!.style.height) < 80; k++) this.update(0.01);
      this.bate?.(false);
    } else if (this.modo === 'escolhe') (r.querySelector<HTMLButtonElement>('.pedido') ?? r.querySelector<HTMLButtonElement>('.bancada-lista button'))!.click();
  }
}
