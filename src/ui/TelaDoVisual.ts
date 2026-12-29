import { brl } from '../economy/Wallet';

export interface Opcao {
  id: string;
  nome: string;
  /** Centavos (0: já é seu). */
  preco: number;
}
export interface Aba {
  id: string;
  nome: string;
  opcoes: Opcao[];
}
interface Pedido {
  titulo: string;
  dica: string;
  bolso: () => number;
  abas: Aba[];
  escolhida: (aba: string) => string;
  total: () => number;
  /** Serviço a mais (lavar o cabelo). */
  extra?: { nome: string; preco: number; ligado: () => boolean; troca: () => void };
  botao: string;
  escolhe: (aba: string, id: string) => void;
  aba: (id: string) => void;
  gira: (rad: number) => void;
  paga: () => void;
  sai: () => void;
}

/** Tela de escolher cabelo, barba ou roupa: o personagem fica à vista, as opções numa faixa com fotos grandes. */
export class TelaDoVisual {
  private root = document.createElement('div');
  private p: Pedido | null = null;
  private atual = '';
  private fotos = new Map<string, string>();

  constructor() {
    this.root.className = 'panel visual hidden';
    document.body.appendChild(this.root);
  }
  get aberta(): boolean {
    return !!this.p;
  }
  get aba(): string {
    return this.atual;
  }
  /** A caixa da tela, para a câmera deixar o personagem do lado livre. */
  get caixa(): DOMRect | null {
    return this.root.querySelector('.panel-box')?.getBoundingClientRect() ?? null;
  }

  abre(p: Pedido): void {
    this.p = p;
    this.atual = p.abas[0].id;
    this.fotos.clear();
    document.body.classList.add('no-visual');
    this.root.classList.remove('hidden');
    this.root.innerHTML = `
      <div class="visual-gira"></div>
      <div class="visual-setas"><button data-gira="-1" aria-label="Girar para um lado">⟲</button><button data-gira="1" aria-label="Girar para o outro lado">⟳</button></div>
      <div class="panel-box" role="dialog" aria-label="${p.titulo}">
        <div class="panel-head"><div class="panel-title">${p.titulo}</div><span class="visual-bolso"></span><button class="panel-close" aria-label="Fechar">✕</button></div>
        <div class="visual-abas">${p.abas.length > 1 ? p.abas.map((a) => `<button data-aba="${a.id}">${a.nome}</button>`).join('') : ''}</div>
        <div class="panel-msg">${p.dica}</div>
        <div class="visual-lista panel-list"></div>
        <div class="panel-foot">${p.extra ? '<button class="extra"></button>' : ''}<button class="leave">Sair</button><button class="pagar"></button></div>
      </div>`;
    for (const b of this.root.querySelectorAll('.panel-close, .leave')) b.addEventListener('click', () => this.p?.sai());
    this.root.querySelector('.pagar')!.addEventListener('click', () => this.p?.paga());
    this.root.querySelector('.extra')?.addEventListener('click', () => (this.p?.extra?.troca(), this.conta()));
    this.root.querySelectorAll<HTMLElement>('[data-aba]').forEach((b) => b.addEventListener('click', () => this.vai(b.dataset.aba!)));
    // girar: segurar as setas ou arrastar o personagem
    const area = this.root.querySelector<HTMLElement>('.visual-gira')!;
    let x = 0;
    area.addEventListener('pointerdown', (e) => ((x = e.clientX), area.setPointerCapture(e.pointerId)));
    area.addEventListener('pointermove', (e) => {
      if (!area.hasPointerCapture(e.pointerId)) return;
      this.p?.gira((e.clientX - x) * 0.011);
      x = e.clientX;
    });
    this.root.querySelectorAll<HTMLElement>('[data-gira]').forEach((b) => b.addEventListener('click', () => this.p?.gira(Number(b.dataset.gira) * 0.6)));
    this.vai(this.atual);
  }
  fecha(): void {
    this.p = null;
    this.root.classList.add('hidden');
    this.root.innerHTML = '';
    document.body.classList.remove('no-visual');
  }

  private vai(id: string): void {
    const { p } = this;
    if (!p) return;
    this.atual = id;
    p.aba(id);
    const l = this.root.querySelector<HTMLElement>('.visual-lista')!;
    l.innerHTML = p.abas
      .find((a) => a.id === id)!
      .opcoes.map((o) => `<button class="visual-opcao" data-id="${o.id}"><span class="foto"></span><b>${o.nome}</b><i>${o.preco ? brl(o.preco) : 'Já é seu'}</i></button>`)
      .join('');
    l.scrollLeft = l.scrollTop = 0;
    l.querySelectorAll<HTMLElement>('[data-id]').forEach((b) => {
      const f = this.fotos.get(`${id}/${b.dataset.id}`);
      if (f) this.foto(id, b.dataset.id!, f);
      b.addEventListener('click', () => (this.p?.escolhe(id, b.dataset.id!), this.conta()));
    });
    this.conta();
    l.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  /** A miniatura de uma opção ficou pronta. */
  foto(aba: string, id: string, url: string): void {
    this.fotos.set(`${aba}/${id}`, url);
    if (aba !== this.atual) return;
    const f = this.root.querySelector<HTMLElement>(`[data-id="${id}"] .foto`);
    if (f) f.style.backgroundImage = `url(${url})`;
  }
  /** As fotos desta aba precisam ser tiradas de novo. */
  esquece(aba: string): void {
    for (const k of [...this.fotos.keys()]) if (k.startsWith(`${aba}/`)) this.fotos.delete(k);
  }
  semFoto(aba: string, id: string): boolean {
    return !this.fotos.has(`${aba}/${id}`);
  }
  /** Atualiza o que está escolhido, a soma e o botão de pagar. */
  conta(): void {
    const { p, root } = this;
    if (!p) return;
    root.querySelectorAll<HTMLElement>('[data-aba]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.aba === this.atual)));
    const e = p.escolhida(this.atual);
    root.querySelectorAll<HTMLElement>('.visual-opcao').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === e)));
    const total = p.total();
    root.querySelector('.visual-bolso')!.innerHTML = `No bolso: <b>${brl(p.bolso())}</b>`;
    const b = root.querySelector<HTMLButtonElement>('.pagar')!;
    b.textContent = total ? `Pagar ${brl(total)}` : p.botao;
    b.disabled = total > p.bolso();
    const x = root.querySelector<HTMLElement>('.extra');
    if (x && p.extra) {
      x.textContent = `${p.extra.ligado() ? '✓ ' : '+ '}${p.extra.nome} ${brl(p.extra.preco)}`;
      x.setAttribute('aria-pressed', String(p.extra.ligado()));
    }
  }
  diz(t: string): void {
    const m = this.root.querySelector('.panel-msg');
    if (m) m.textContent = t;
  }
}
