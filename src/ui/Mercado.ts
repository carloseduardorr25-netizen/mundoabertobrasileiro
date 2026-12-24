import { brl } from '../economy/Wallet';
import { segura } from './Trabalho';

const CEDULAS = [2000, 1000, 500, 200, 100];
const MOEDAS = [50, 25, 10, 5];
const COR: Record<number, string> = { 5000: '#c98a3a', 2000: '#d9b23a', 1000: '#c2544a', 500: '#7a5fa8', 200: '#4a86b8', 100: '#5f9a56' };

/** Um punhado de cédulas e moedas desenhadas. */
function notas(valor: number): HTMLElement[] {
  const out: HTMLElement[] = [];
  for (const v of [5000, ...CEDULAS, ...MOEDAS]) while (valor >= v) {
    out.push(dinheiro(v));
    valor -= v;
  }
  return out;
}
function dinheiro(v: number, tag: 'span' | 'button' = 'span'): HTMLElement {
  const e = document.createElement(tag);
  e.className = v >= 100 ? 'cedula' : 'moeda';
  if (v >= 100) e.style.setProperty('--cor', COR[v]);
  e.innerHTML = '<b></b>';
  e.firstElementChild!.textContent = v >= 100 ? String(v / 100) : String(v);
  e.setAttribute('aria-label', brl(v));
  return e;
}

export interface OuveCaixa {
  /** Toque na cena, de -1 a 1. */
  toca: (x: number, y: number) => void;
  fruta: (k: number) => void;
  troco: (valor: number) => void;
  sai: () => void;
}

/** A tela do caixa: o visor com a nota, os botões da balança, a gaveta do troco e o botão de sair. */
export class TelaDoCaixa {
  private root = document.createElement('div');
  private dado = 0;
  private mao: number[] = [];
  aberta = false;

  /** `porta`: só a gaveta do troco, para receber na porta do freguês. */
  constructor(private ouve: OuveCaixa, touch: boolean, porta = false) {
    this.root.className = `caixa hidden${porta ? ' na-porta' : ''}`;
    this.root.innerHTML = `<div class="caixa-cena"></div>
      <section class="caixa-visor"><header>CAIXA 2</header><ol></ol><footer><span>TOTAL</span><b></b></footer></section>
      <p class="caixa-fala"></p>
      <div class="caixa-paciencia"><i></i></div>
      <div class="caixa-frutas"></div>
      <section class="caixa-troco"><div class="caixa-conta"></div><div class="caixa-dado"></div><div class="caixa-gaveta"></div>
        <footer><button class="caixa-desfaz">Desfazer</button><button class="caixa-entrega">Dar o troco</button></footer></section>
      <p class="caixa-dica"></p>
      <button class="caixa-sai">Sair do caixa${touch ? '' : ' <kbd>Esc</kbd>'}</button>`;
    document.body.appendChild(this.root);
    segura(this.root);
    const cena = this.q('.caixa-cena');
    cena.addEventListener('pointerdown', (e) => this.ouve.toca((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2));
    this.q('.caixa-sai').addEventListener('click', () => this.ouve.sai());
    this.q('.caixa-entrega').addEventListener('click', () => this.entrega());
    this.q('.caixa-desfaz').addEventListener('click', () => {
      this.dado -= this.mao.pop() ?? 0;
      this.pinta();
    });
    const gaveta = this.q('.caixa-gaveta');
    for (const v of [...CEDULAS, ...MOEDAS]) {
      const b = dinheiro(v, 'button');
      b.dataset.valor = String(v);
      b.addEventListener('click', () => this.poe(v));
      gaveta.append(b);
    }
  }

  private q<T extends HTMLElement>(s: string): T {
    return this.root.querySelector<T>(s)!;
  }

  abre(): void {
    this.aberta = true;
    this.root.classList.remove('hidden');
    document.body.classList.add('no-caixa');
  }
  fecha(): void {
    this.aberta = false;
    this.root.classList.add('hidden');
    document.body.classList.remove('no-caixa');
  }

  /** O turno acabou: a tela sai da página. */
  descarta(): void {
    this.fecha();
    this.root.remove();
  }

  /** O visor: os últimos produtos e o total. */
  visor(itens: { nome: string; valor: number }[], total: number): void {
    const ol = this.q('ol');
    ol.replaceChildren(...itens.slice(-5).map((i) => {
      const li = document.createElement('li');
      const b = document.createElement('b');
      b.textContent = brl(i.valor).slice(3);
      li.append(i.nome, b);
      return li;
    }));
    this.q('.caixa-visor footer b').textContent = brl(total);
  }

  fala(quem: string, texto: string): void {
    this.q('.caixa-fala').textContent = texto ? `${quem ? `${quem}: ` : ''}${texto}` : '';
  }
  dica(t: string): void {
    const d = this.q('.caixa-dica');
    if (d.textContent !== t) d.textContent = t;
  }
  paciencia(f: number | null): void {
    const p = this.q('.caixa-paciencia');
    p.classList.toggle('show', f !== null);
    if (f === null) return;
    p.classList.toggle('baixa', f < 0.3);
    (p.firstElementChild as HTMLElement).style.width = `${Math.max(0, f) * 100}%`;
  }

  /** Botões da balança: o que está em cima dela? */
  frutas(lista: { nome: string; cor: string; quilo: number }[] | null, peso = ''): void {
    const f = this.q('.caixa-frutas');
    f.classList.toggle('show', !!lista);
    f.replaceChildren();
    if (!lista) return;
    const p = document.createElement('p');
    p.textContent = `Na balança: ${peso}. O que é?`;
    f.append(p);
    lista.forEach((q, k) => {
      const b = document.createElement('button');
      b.innerHTML = '<i></i><span></span><small></small>';
      (b.firstElementChild as HTMLElement).style.background = q.cor;
      b.querySelector('span')!.textContent = q.nome;
      b.querySelector('small')!.textContent = `${brl(q.quilo)} o quilo`;
      b.addEventListener('click', () => this.ouve.fruta(k));
      f.append(b);
    });
  }

  private falta: number | null = null;
  /** Abre a gaveta. `mostra`: diz quanto é o troco (nos primeiros níveis). */
  troco(total: number, recebido: number, mostra: boolean): void {
    this.dado = 0;
    this.mao = [];
    this.falta = mostra ? recebido - total : null;
    const c = this.q('.caixa-conta');
    c.innerHTML = `<div><small>Total</small><b></b></div><div><small>Recebeu</small><b></b><span></span></div>${mostra ? '<div class="certo"><small>Troco</small><b></b></div>' : ''}`;
    const b = c.querySelectorAll('b');
    b[0].textContent = brl(total);
    b[1].textContent = brl(recebido);
    if (mostra) b[2].textContent = brl(recebido - total);
    c.querySelector('span')!.append(...notas(recebido));
    this.q('.caixa-troco').classList.add('show');
    this.root.classList.add('no-troco');
    this.pinta();
  }
  fechaGaveta(): void {
    this.q('.caixa-troco').classList.remove('show');
    this.root.classList.remove('no-troco');
  }
  get noTroco(): boolean {
    return this.root.classList.contains('no-troco');
  }
  private poe(v: number): void {
    if (this.mao.length >= 24) return;
    this.dado += v;
    this.mao.push(v);
    this.pinta();
  }
  entrega(): void {
    if (this.noTroco) this.ouve.troco(this.dado);
  }
  private pinta(): void {
    const d = this.q('.caixa-dado');
    const t = document.createElement('small');
    t.innerHTML = 'Na sua mão: <b></b>';
    t.querySelector('b')!.textContent = brl(this.dado);
    const m = document.createElement('span');
    m.append(...[...this.mao].sort((a, b) => b - a).map((v) => dinheiro(v)));
    d.replaceChildren(t, m);
    d.classList.toggle('certo', this.falta !== null && this.falta === this.dado);
    d.classList.toggle('demais', this.falta !== null && this.dado > this.falta);
  }
}

export interface CaixaDaNota {
  nome: string;
  figura: HTMLCanvasElement;
  validade: string;
  estado: string;
  /** Outros nomes para as duas linhas (Validade e Caixa). */
  campos?: [string, string];
}

/** Conferência da entrega: cada caixa que chegou, com a validade e o estado, para aceitar ou devolver. */
export class TelaDaNota {
  private root = document.createElement('div');
  aberta = false;

  constructor() {
    this.root.className = 'panel nota hidden';
    document.body.appendChild(this.root);
    segura(this.root);
  }

  abre(o: { titulo?: string; conta?: string; explica?: string; botoes?: [string, string]; hoje: string; pedido?: string; caixas: CaixaDaNota[]; decide: (i: number, aceita: boolean) => { certo: boolean; porque: string }; fim: () => void }): void {
    this.aberta = true;
    this.root.innerHTML = `<div class="panel-box"><div class="panel-head"><div class="panel-title">ENTREGA DE MERCADORIA</div><div class="nota-hoje"></div></div>
      <div class="nota-pedido"></div><div class="nota-meio"></div><div class="panel-foot"><span class="nota-conta"></span><button class="nota-nao">Devolver</button><button class="nota-sim">Aceitar</button></div></div>`;
    const q = <T extends HTMLElement>(s: string) => this.root.querySelector<T>(s)!;
    q('.nota-hoje').textContent = `Hoje: ${o.hoje}`;
    if (o.titulo) q('.panel-title').textContent = o.titulo;
    q('.nota-pedido').textContent = o.explica ?? `Pedido da loja: ${o.pedido}. Devolva o que venceu, o que está estragado e o que não está no pedido.`;
    if (o.botoes) [q('.nota-nao').textContent, q('.nota-sim').textContent] = o.botoes;
    let i = 0;
    let trava = false;
    const mostra = () => {
      const c = o.caixas[i];
      const m = q('.nota-meio');
      m.className = 'nota-meio';
      m.innerHTML = '<div class="nota-figura"></div><div class="nota-dados"><b></b><p><span></span>: <strong></strong></p><p><span></span>: <strong></strong></p><em></em></div>';
      m.querySelectorAll('.nota-dados span').forEach((e, k) => (e.textContent = (c.campos ?? ['Validade', 'Caixa'])[k]));
      m.querySelector('.nota-figura')!.append(c.figura);
      m.querySelector('b')!.textContent = c.nome;
      const s = m.querySelectorAll('strong');
      s[0].textContent = c.validade;
      s[1].textContent = c.estado;
      q('.nota-conta').textContent = `${o.conta ?? 'Caixa'} ${i + 1} de ${o.caixas.length}`;
    };
    const decide = (aceita: boolean) => {
      if (trava) return;
      trava = true;
      const r = o.decide(i, aceita);
      const m = q('.nota-meio');
      m.classList.add(r.certo ? 'certo' : 'errado');
      m.querySelector('em')!.textContent = r.porque;
      setTimeout(() => {
        trava = false;
        if (!this.aberta) return;
        i++;
        if (i < o.caixas.length) return mostra();
        this.fecha();
        o.fim();
      }, r.certo ? 700 : 1700);
    };
    q('.nota-sim').addEventListener('click', () => decide(true));
    q('.nota-nao').addEventListener('click', () => decide(false));
    mostra();
    this.root.classList.remove('hidden');
  }

  fecha(): void {
    this.aberta = false;
    this.root.classList.add('hidden');
  }
}
