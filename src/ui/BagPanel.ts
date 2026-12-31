import { brl, type Wallet } from '../economy/Wallet';
import { ITEMS, itemName, usable, useItem } from '../economy/Items';
import type { Needs } from '../economy/Needs';

/**
 * Sacola: mostra o que o jogador carrega e deixa comer/beber.
 * Abre com I (computador) ou com o botão da sacola (celular).
 */
export class BagPanel {
  private root: HTMLElement;
  isOpen = false;
  /** A cena de comer. Diz se deu para mostrar (dirigindo ou na água, come sem cena). */
  mostra: ((id: string) => boolean) | null = null;
  /** Recado com a sacola já fechada. */
  avisa: ((texto: string) => void) | null = null;
  private onUse: ((id: string, msg: string) => void) | null = null;

  constructor(
    private wallet: Wallet,
    private needs?: Needs,
  ) {
    this.root = document.createElement('div');
    this.root.className = 'panel hidden';
    document.body.appendChild(this.root);
    for (const ev of ['pointerdown', 'touchstart', 'touchmove', 'wheel']) {
      this.root.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
    }
  }

  open(onUse?: (id: string, msg: string) => void): void {
    this.isOpen = true;
    this.onUse = onUse ?? null;
    this.render('O que tem na sacola:');
    this.root.classList.remove('hidden');
  }

  private render(message: string): void {
    const w = this.wallet;
    const items = [...w.items.entries()].filter(([, n]) => n > 0);
    const debt = w.totalDebt();
    this.root.innerHTML = `
      <div class="panel-box">
        <div class="panel-head">
          <div class="panel-title">SACOLA</div>
          <button class="panel-close" aria-label="Fechar">✕</button>
        </div>
        <div class="panel-status">
          <span>No bolso: <b class="ok">${brl(w.cents)}</b></span>
          ${debt ? `<span>Fiado: <b class="bad">${brl(debt)}</b></span>` : ''}
        </div>
        <div class="panel-msg"></div>
        <div class="panel-list">
          ${items.length ? items.map(([id], i) => `
            <div class="row nofiado">
              <span class="name"></span>
              <span class="price">×${w.count(id)}</span>
              ${usable(id) ? `<button data-i="${i}"></button>` : '<span class="hint"></span>'}
            </div>`).join('') : '<div class="row empty">Sacola vazia. Compre alguma coisa na bodega ou na padaria.</div>'}
        </div>
        <div class="panel-foot"><button class="leave">Fechar</button></div>
      </div>`;
    this.root.querySelector('.panel-msg')!.textContent = message;
    const rows = this.root.querySelectorAll('.row:not(.empty)');
    items.forEach(([id], i) => {
      const row = rows[i];
      row.querySelector('.name')!.textContent = itemName(id);
      const btn = row.querySelector('button');
      if (btn) {
        btn.textContent = ITEMS[id].usar!;
        btn.addEventListener('click', () => {
          if (!this.isOpen) return;
          const antes = w.count(id);
          const msg = useItem(w, id, this.needs);
          this.onUse?.(id, msg);
          // comeu ou bebeu de verdade: a sacola fecha e a mão leva à boca, sem parar o jogo
          if (w.count(id) < antes && this.mostra?.(id)) return this.close(), this.avisa?.(msg);
          this.render(msg);
        });
      } else {
        row.querySelector('.hint')!.textContent = ITEMS[id]?.dica ?? '';
      }
    });
    this.root.querySelector('.panel-close')!.addEventListener('click', () => this.close());
    this.root.querySelector('.leave')!.addEventListener('click', () => this.close());
  }

  close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.root.classList.add('hidden');
  }
}
