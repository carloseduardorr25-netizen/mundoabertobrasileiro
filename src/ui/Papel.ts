import type { GameClock } from '../core/GameClock';
import { COMPANHIA, type ContaDaCasa } from '../economy/Household';
import { brl } from '../economy/Wallet';
import { segura } from './Trabalho';

const COR = { luz: '#c77a00', agua: '#1766a6' };

/** As contas de luz e de água no papel, do jeito que chegam debaixo da porta. */
export class Papel {
  isOpen = false;
  private root = document.createElement('div');

  constructor(
    private clock: GameClock,
    /** "Onde é a lotérica?": marca no mapa. */
    private marca: () => void,
  ) {
    this.root.className = 'panel papel hidden';
    document.body.appendChild(this.root);
    segura(this.root);
  }

  abre(contas: ContaDaCasa[]): void {
    const com = contas.filter((c) => c.bill);
    if (!com.length) return;
    this.isOpen = true;
    this.root.innerHTML = `<div class="papel-mesa"><div class="papel-folhas">${com.map((c) => this.folha(c)).join('')}</div>
      <div class="papel-pe"><button class="papel-mapa">Onde é a lotérica?</button><button class="papel-guarda">Guardar</button></div></div>`;
    this.root.querySelector('.papel-guarda')!.addEventListener('click', () => this.close());
    this.root.querySelector('.papel-mapa')!.addEventListener('click', () => {
      this.close();
      this.marca();
    });
    this.root.classList.remove('hidden');
  }
  close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.root.classList.add('hidden');
  }

  private folha(c: ContaDaCasa): string {
    const { nome, sigla, conta, unidade } = COMPANHIA[c.qual];
    const b = c.bill!;
    const late = this.clock.day > b.due;
    const n = (v: number) => (c.qual === 'luz' ? v.toFixed(1).replace('.', ',') : String(Math.round(v)));
    const maior = Math.max(1, ...c.historico);
    const barras = c.historico.map((v, i) => `<i style="height:${Math.max(6, Math.round((v / maior) * 100))}%"${i === c.historico.length - 1 ? ' class="agora"' : ''}></i>`).join('');
    // (o código de barras é só desenho: sai do valor e da data)
    let s = b.amount * 7 + b.due * 131 + sigla.length;
    const codigo = Array.from({ length: 54 }, () => ((s = (s * 48271) % 2147483647), `<i style="width:${1 + (s % 3)}px;margin-right:${1 + ((s >> 4) % 3)}px"></i>`)).join('');
    const aviso = c.relogio.cut ? 'CORTADA' : late ? 'AVISO DE CORTE' : '';
    return `<article class="folha" style="--cor:${COR[c.qual]}">
      <header><b>${sigla}</b><span>${nome}</span></header>
      <p class="folha-casa">${c.casa ?? 'Casa 47'} · Bairro Real · Leitura: ${this.clock.dateOf(b.issued)}</p>
      <div class="folha-gasto"><div><small>Gasto do mês</small><strong>${n(b.gasto)} ${unidade}</strong></div><div class="folha-barras" aria-hidden="true">${barras}</div></div>
      <dl><div><dt>Conta de ${conta}</dt><dd>${brl(b.amount)}</dd></div>${c.religacao ? `<div><dt>Taxa para religar</dt><dd>${brl(c.religacao)}</dd></div>` : ''}
      <div class="folha-vence${late ? ' ruim' : ''}"><dt>${late ? 'Venceu' : 'Vence'}</dt><dd>${this.clock.dateOf(b.due)}</dd></div>
      <div class="folha-total"><dt>Total</dt><dd>${brl(c.owed())}</dd></div></dl>
      <p class="folha-nota">${c.relogio.cut ? 'Pague a conta e a taxa para a ligação voltar.' : late ? `Pague até ${this.clock.dateOf(c.corte - 1)} para não ser cortada.` : 'Pagável em qualquer lotérica da cidade.'}</p>
      <div class="folha-codigo" aria-hidden="true">${codigo}</div>${aviso ? `<em class="folha-carimbo">${aviso}</em>` : ''}</article>`;
  }
}
