import { itemName } from '../economy/Items';
import { brl, type Wallet } from '../economy/Wallet';

export interface Product {
  id: string;
  nome: string;
  preco: number;
  /** O que entra na sacola, se não for o próprio `id` (ex.: 5 fichas), e quantos. */
  item?: string;
  qtd?: number;
}

/** Lugar com mesa: em vez de levar, o que se escolhe vem numa bandeja. */
export interface MesaDaCompra {
  /** Já abre com a mesa escolhida (restaurante, quem já está sentado). */
  comeca: boolean;
  /** Por que não dá para sentar agora (vazio: dá). */
  porque: () => string;
  /** Isto se come ou se bebe? */
  serve: (id: string) => boolean;
  cabe: (ids: string[]) => boolean;
  /** Já pago e na sacola: senta e come. */
  senta: (ids: string[]) => void;
}

/**
 * Painel de compras (funciona com mouse e com toque). Cada produto pode ser
 * pago na hora ou anotado no caderno de fiado, até o limite.
 */
export class ShopPanel {
  private root: HTMLElement;
  isOpen = false;
  /** Promoção do dia: quanto por cento sai de desconto nesta loja agora. */
  promocao: ((placeId: string) => number) | null = null;
  private onClose: (() => void) | null = null;

  constructor() {
    this.root = document.createElement('div');
    this.root.className = 'panel hidden';
    document.body.appendChild(this.root);
    // não deixa o clique/toque "vazar" para o jogo
    for (const ev of ['pointerdown', 'touchstart', 'touchmove', 'wheel']) {
      this.root.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
    }
  }

  open(opts: {
    title: string;
    seller: string;
    placeId: string;
    products: Product[];
    wallet: Wallet;
    /** 0 = não vende fiado. */
    fiadoLimit: number;
    /** Motivo para não vender fiado agora (ex.: dívida atrasada). */
    fiadoBlock?: string | null;
    /** Dia do jogo (para anotar quando o fiado começou). */
    today?: number;
    greeting?: string;
    names: Record<string, string>;
    /** Serviço (corte de cabelo, prato feito...): não entra na sacola, e o painel fecha ao escolher. */
    servico?: string;
    /** Texto no lugar da sacola, embaixo da lista. */
    rodape?: string;
    /** Dá para comer na mesa daqui. */
    mesa?: MesaDaCompra;
    onBuy?: (p: Product, fiado: boolean) => void;
    onClose?: () => void;
  }): void {
    this.isOpen = true;
    this.onClose = opts.onClose ?? null;
    let message = `${opts.seller}: "${opts.greeting ?? 'Diga, macho! Vai querer o quê?'}"`;
    const pct = this.promocao?.(opts.placeId) ?? 0;
    if (pct) {
      opts.products = opts.products.map((p) => ({ ...p, preco: Math.max(5, Math.round((p.preco * (100 - pct)) / 500) * 5) }));
      message += ` Promoção de hoje: ${pct}% de desconto em tudo!`;
    }
    const hasFiado = opts.fiadoLimit > 0;
    if (opts.fiadoBlock) message += ` ${opts.fiadoBlock}`;
    const { mesa } = opts;
    let naMesa = !!mesa?.comeca && !mesa.porque();
    /** O que já foi escolhido para a bandeja (a posição na lista). */
    let bandeja: number[] = [];
    const idDe = (i: number) => opts.products[i].item ?? opts.products[i].id;
    const total = () => bandeja.reduce((n, i) => n + opts.products[i].preco, 0);
    if (mesa) message += ' Vai comer aqui ou é pra levar?';
    const render = () => {
      const w = opts.wallet;
      const rolou = this.root.querySelector('.panel-list')?.scrollTop ?? 0;
      const debt = w.debt(opts.placeId);
      const room = opts.fiadoLimit - debt;
      const bag = [...w.items.entries()]
        .filter(([, n]) => n > 0)
        .map(([id, n]) => `${n}× ${opts.names[id] ?? itemName(id)}`)
        .join(', ');
      this.root.innerHTML = `
        <div class="panel-box">
          <div class="panel-head">
            <div class="panel-title"></div>
            <button class="panel-close" aria-label="Fechar">✕</button>
          </div>
          <div class="panel-status">
            <span>No bolso: <b class="ok">${brl(w.cents)}</b></span>
            ${hasFiado ? `<span>Fiado: <b class="${debt ? 'bad' : ''}">${brl(debt)}</b> de ${brl(opts.fiadoLimit)}</span>` : ''}
          </div>
          ${mesa ? `<div class="panel-modo"><button data-modo="mesa" aria-pressed="${naMesa}">Comer na mesa</button><button data-modo="levar" aria-pressed="${!naMesa}">Para levar</button></div>` : ''}
          <div class="panel-msg"></div>
          <div class="panel-list">
            ${opts.products
              .map(
                (p, i) => `
              <div class="row${hasFiado ? '' : ' nofiado'}">
                <span class="name"></span>
                <span class="price">${brl(p.preco)}</span>
                <button data-i="${i}" data-id="${p.id}" data-f="0" ${w.canPay(p.preco + (naMesa ? total() : 0)) && (!naMesa || mesa!.serve(idDe(i))) ? '' : 'disabled'}>${opts.servico ? 'Escolher' : naMesa ? 'Pôr na bandeja' : 'Comprar'}</button>
                ${hasFiado ? `<button data-i="${i}" data-f="1" class="fiado" ${!opts.fiadoBlock && room >= p.preco ? '' : 'disabled'}>Fiado</button>` : ''}
              </div>`,
              )
              .join('')}
          </div>
          <div class="panel-bag"></div>
          <div class="panel-foot">
            ${hasFiado ? `<button class="pay" ${debt && w.cents ? '' : 'disabled'}>Pagar o fiado</button>` : ''}
            <button class="leave">Sair</button>
            ${naMesa ? `<button class="servir" ${bandeja.length ? '' : 'disabled'}>Servir na mesa · ${brl(total())}</button>` : ''}
          </div>
        </div>`;
      // textos vindos de dados entram como texto, nunca como HTML
      this.root.querySelector('.panel-title')!.textContent = opts.title;
      this.root.querySelector('.panel-msg')!.textContent = message;
      this.root.querySelectorAll('.row .name').forEach((el, i) => {
        const p = opts.products[i];
        const n = opts.servico ? 0 : w.count(p.item ?? p.id);
        el.textContent = n ? `${opts.products[i].nome} (tem ${n})` : opts.products[i].nome;
      });
      this.root.querySelector('.panel-bag')!.textContent = opts.rodape ?? (bag ? `Na sacola: ${bag}` : 'Sacola vazia.');

      if (naMesa) {
        // a bandeja: tocar numa coisa tira ela de lá
        const cx = this.root.querySelector('.panel-bag')!;
        cx.textContent = bandeja.length ? 'Na bandeja: ' : 'Bandeja vazia: escolha o que vai comer e beber.';
        bandeja.forEach((i, k) => {
          const q = document.createElement('button');
          q.className = 'na-bandeja';
          q.textContent = `${opts.products[i].nome} ✕`;
          q.addEventListener('click', () => (bandeja.splice(k, 1), render()));
          cx.append(q);
        });
      }
      this.root.querySelector('.panel-list')!.scrollTop = rolou;
      this.root.querySelectorAll<HTMLButtonElement>('[data-modo]').forEach((b) =>
        b.addEventListener('click', () => {
          const nao = b.dataset.modo === 'mesa' ? mesa!.porque() : '';
          naMesa = b.dataset.modo === 'mesa' && !nao;
          if (!naMesa) bandeja = [];
          message = nao || (naMesa ? 'Escolha tudo e toque em “Servir na mesa”: alguém leva na bandeja.' : 'O que comprar vai para a sacola, para comer quando quiser.');
          render();
        }),
      );
      this.root.querySelector('.servir')?.addEventListener('click', () => {
        const nao = mesa!.porque();
        if (nao || !bandeja.length || !w.pay(total())) return void ((message = nao || 'Tá faltando dinheiro.'), render());
        // pago e já é seu: entra na sacola e só sai dela quando for comido
        const ids = bandeja.map(idDe);
        for (const id of ids) w.addItem(id);
        opts.onBuy?.(opts.products[bandeja[0]], false);
        this.close();
        mesa!.senta(ids);
      });

      this.root.querySelectorAll<HTMLButtonElement>('.row button').forEach((b) =>
        b.addEventListener('click', () => {
          const p = opts.products[Number(b.dataset.i)];
          if (naMesa) {
            const i = Number(b.dataset.i);
            if (mesa!.cabe([...bandeja, i].map(idDe))) bandeja.push(i), (message = `${p.nome} na bandeja.`);
            else message = 'Não cabe mais nada nesta bandeja: coma esta primeiro.';
            return render();
          }
          const fiado = b.dataset.f === '1';
          if (fiado) {
            if (opts.fiadoBlock) {
              message = opts.fiadoBlock;
              render();
              return;
            }
            w.addDebt(opts.placeId, p.preco, opts.today ?? 0);
            message = `${opts.seller} anotou no caderno: ${p.nome} — ${brl(p.preco)}.`;
          } else if (w.pay(p.preco)) {
            message = `Você comprou ${p.nome} por ${brl(p.preco)}.`;
          } else {
            return;
          }
          if (opts.servico) {
            this.close();
            opts.onBuy?.(p, fiado);
            return;
          }
          w.addItem(p.item ?? p.id, p.qtd ?? 1);
          opts.onBuy?.(p, fiado);
          render();
        }),
      );
      this.root.querySelector('.pay')?.addEventListener('click', () => {
        const paid = w.payDebt(opts.placeId);
        if (paid && !w.debt(opts.placeId)) opts.fiadoBlock = null;
        message = paid
          ? `Você pagou ${brl(paid)} do fiado. ${w.debt(opts.placeId) ? `Ainda deve ${brl(w.debt(opts.placeId))}.` : `${opts.seller}: "Tá quitado, macho!"`}`
          : 'Sem dinheiro para pagar.';
        render();
      });
      this.root.querySelector('.panel-close')!.addEventListener('click', () => this.close());
      this.root.querySelector('.leave')!.addEventListener('click', () => this.close());
    };
    render();
    this.root.classList.remove('hidden');
  }

  close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.root.classList.add('hidden');
    this.onClose?.();
  }
}
