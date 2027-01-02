import type { Questao } from '../policia/dados';
import { segura } from './Trabalho';

const LETRAS = ['a', 'b', 'c', 'd'];
const mistura = <T>(l: T[]): T[] => {
  const q = [...l];
  for (let i = q.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [q[i], q[j]] = [q[j], q[i]];
  }
  return q;
};

/** A prova do concurso numa folha de papel, respondida a caneta, e a apostila para estudar antes. */
export class TelaDaProva {
  isOpen = false;
  som: (s: 'click' | 'estrela' | 'erro') => void = () => undefined;
  private root = document.createElement('div');
  private tecla: ((e: KeyboardEvent) => void) | null = null;
  /** Para os testes: a letra certa da pergunta de agora. */
  certa = -1;

  constructor() {
    this.root.className = 'panel prova hidden';
    document.body.appendChild(this.root);
    segura(this.root);
    addEventListener('keydown', (e) => {
      if (!this.isOpen || !this.tecla) return;
      this.tecla(e);
      e.stopPropagation();
    }, true);
  }
  private abre(html: string): void {
    this.isOpen = true;
    this.root.innerHTML = `<div class="prova-folha">${html}</div>`;
    this.root.classList.remove('hidden');
  }
  close(): void {
    this.isOpen = false;
    this.tecla = null;
    this.root.classList.add('hidden');
  }
  private q<T extends HTMLElement>(s: string): T {
    return this.root.querySelector<T>(s)!;
  }

  apostila(folhas: { titulo: string; linhas: string[] }[], fim: () => void): void {
    const mostra = (i: number) => {
      const f = folhas[i];
      this.abre(`<header><b>Apostila do concurso</b><span>folha ${i + 1} de ${folhas.length}</span></header><h3></h3><ul></ul><footer>${i ? '<button data-a="volta">Voltar</button>' : '<span></span>'}<button class="vai" data-a="vai">${i + 1 < folhas.length ? 'Próxima' : 'Fechar'}</button></footer>`);
      this.q('h3').textContent = f.titulo;
      this.q('ul').append(...f.linhas.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
      const vai = () => (this.som('click'), i + 1 < folhas.length ? mostra(i + 1) : (this.close(), fim()));
      this.q('[data-a=vai]').addEventListener('click', vai);
      this.root.querySelector('[data-a=volta]')?.addEventListener('click', () => mostra(i - 1));
      this.tecla = (e) => (e.code === 'Enter' || e.code === 'Space' || e.code === 'ArrowRight' ? vai() : e.code === 'ArrowLeft' && i ? mostra(i - 1) : undefined);
    };
    mostra(0);
  }

  /** Faz a prova e devolve os acertos. */
  faz(todas: Questao[], caem: number, passa: number, fim: (acertos: number) => void): void {
    const l = mistura(todas).slice(0, caem);
    let acertos = 0;
    const pergunta = (i: number) => {
      const q = l[i];
      const r = mistura([0, 1, 2, 3]);
      this.certa = r.indexOf(0);
      this.abre(`<header><b>Concurso da Polícia · Prova escrita</b><span>${i + 1} de ${caem}</span></header><p class="prova-pede"></p><div class="prova-op"></div><p class="prova-porque"></p><footer><i>${'<u></u>'.repeat(caem)}</i><button class="vai" disabled>${i + 1 < caem ? 'Próxima' : 'Entregar'}</button></footer>`);
      this.q('.prova-pede').textContent = `${i + 1}. ${q.p}`;
      this.marcas(i, feitas);
      let foi = false;
      const vai = this.q<HTMLButtonElement>('.vai');
      const segue = () => foi && (this.som('click'), i + 1 < caem ? pergunta(i + 1) : nota());
      const bs = r.map((n, k) => {
        const b = document.createElement('button');
        b.innerHTML = `<em>${LETRAS[k]}</em><span></span>`;
        b.querySelector('span')!.textContent = q.r[n];
        b.addEventListener('click', () => {
          if (foi) return;
          foi = true;
          const certo = n === 0;
          if (certo) acertos++;
          feitas.push(certo);
          this.som(certo ? 'estrela' : 'erro');
          bs.forEach((x, j) => x.classList.add(r[j] === 0 ? 'certo' : x === b ? 'errado' : 'outro'));
          this.q('.prova-porque').textContent = `${certo ? 'Certo!' : 'Errado.'} ${q.porque}`;
          this.marcas(i, feitas);
          vai.disabled = false;
        });
        return b;
      });
      this.q('.prova-op').append(...bs);
      vai.addEventListener('click', segue);
      this.tecla = (e) => {
        const k = ['1', '2', '3', '4'].indexOf(e.key) >= 0 ? Number(e.key) - 1 : LETRAS.indexOf(e.key.toLowerCase());
        if (k >= 0) bs[k].click();
        else if (e.code === 'Enter' || e.code === 'Space') segue();
      };
    };
    const feitas: boolean[] = [];
    const nota = () => {
      const ok = acertos >= passa;
      this.certa = -1;
      this.abre(`<header><b>Concurso da Polícia · Resultado</b><span></span></header><div class="prova-nota ${ok ? 'boa' : ''}"><b>${acertos}</b><small>de ${caem}</small></div><p class="prova-fim"></p><footer><i>${'<u></u>'.repeat(caem)}</i><button class="vai">Ok</button></footer>`);
      this.marcas(caem, feitas);
      this.q('.prova-fim').textContent = ok ? 'Aprovado na prova escrita!' : `Precisava de ${passa}. Leia a apostila e tente de novo amanhã.`;
      this.som(ok ? 'estrela' : 'erro');
      const sai = () => (this.close(), fim(acertos));
      this.q('.vai').addEventListener('click', sai);
      this.tecla = (e) => void ((e.code === 'Enter' || e.code === 'Space') && sai());
    };
    pergunta(0);
  }
  private marcas(i: number, feitas: boolean[]): void {
    this.root.querySelectorAll('footer u').forEach((u, k) => (u.className = k < feitas.length ? (feitas[k] ? 'certo' : 'errado') : k === i ? 'agora' : ''));
  }
}
