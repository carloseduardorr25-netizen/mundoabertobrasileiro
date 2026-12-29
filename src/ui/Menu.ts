import { desenho } from './icones';
import type { Aviso, Necessidade } from './Hud';

/**
 * Tela de começo e de pausa. Com ela aberta o jogo fica parado. Tocar em qualquer lugar dela
 * (ou no botão grande) começa ou continua; os botões de baixo não.
 */
export interface Resumo {
  /** "Seg 01/03/2004 · 07:42" */
  quando: string;
  dinheiro: string;
  lugar: string;
  necessidades: Necessidade[];
  /** Aluguel, luz, fiado e trabalho. */
  contas: Aviso[];
}

export interface Opcoes {
  medidor: boolean;
  mira: boolean;
}

export interface AcoesDoMenu {
  segue(): void;
  /** Volta para o primeiro dia (já confirmado). */
  comecaDeNovo(): void;
  /** Liga ou desliga o medidor; devolve como ficou. */
  medidor(): boolean;
  /** Liga ou desliga o ponto do meio da tela; devolve como ficou. */
  mira(): boolean;
  /** Abre a tela de mudar os botões de lugar. */
  ajeita(): void;
  /** Abre o painel do modo desenvolvedor (pede a senha se ainda não foi ativado). */
  dev(): void;
}

const TECLAS: [string, string][] = [
  ['W A S D', 'andar'],
  ['Shift', 'correr'],
  ['Espaço', 'pular'],
  ['E e R', 'usar o que está perto'],
  ['Q', 'mira: usar o que está no ponto, com E ou o clique'],
  ['Clique ou X', 'dar soco (com arma na mão, o clique atira)'],
  ['Tab, F e 0 a 7', 'ver as armas, sacar, guardar e trocar (R troca o pente)'],
  ['Mouse', 'girar a câmera (ou Z e C)'],
  ['Rodinha', 'chegar perto e afastar'],
  ['I', 'sacola'],
  ['M', 'mapa da cidade'],
  ['No veículo', 'W e S andam, A e D viram, Espaço freia, E sai, R buzina'],
  ['Segurar G', 'dar grau na Magrela e na Titânia 150'],
  ['Esc', 'pausa'],
];

export class Menu {
  aberto = true;
  private root: HTMLElement;
  private el: Record<'texto' | 'resumo' | 'ir' | 'opcoes' | 'confirma' | 'medidor' | 'mira' | 'novo', HTMLElement>;
  /** Perguntando se é para começar de novo: tocar fora não faz nada. */
  private perguntando = false;

  constructor(
    touch: boolean,
    private acoes: AcoesDoMenu,
  ) {
    document.body.insertAdjacentHTML(
      'beforeend',
      `<div class="overlay" id="hud-overlay">
        <div class="overlay-box">
          <h1>BAIRRO REAL</h1>
          <div class="ov-texto">
            <p>Você acabou de ficar desempregado, e o aluguel de <b>R$ 150</b> vence em <b>7 dias</b>.</p>
            <p>Na avenida tem a <b>bodega do Seu Zé</b> e a <b>Padaria Pão Quente</b>: peça emprego à Dona Fátima. Sua
              <b>bicicleta</b> está na calçada.</p>
            <p>Para conhecer a cidade, ${touch ? 'toque no <b>minimapa</b>' : 'aperte <b>M</b> para abrir o mapa'}.</p>
          </div>
          <div class="ov-resumo"></div>
          <button class="ov-ir"></button>
          <div class="ov-confirma">
            <p>Isto apaga o seu jogo: dinheiro, emprego e contas voltam para o primeiro dia.</p>
            <button class="ov-sim">Apagar e começar de novo</button>
            <button class="ov-nao">Não, voltar</button>
          </div>
          ${touch ? '' : `<dl class="ov-teclas">${TECLAS.map(([k, t]) => `<div><dt>${k}</dt><dd>${t}</dd></div>`).join('')}</dl>`}
          <div class="ov-opcoes">
            <button class="ov-cheia">Tela cheia</button>
            <button class="ov-ajeita">Ajeitar a tela</button>
            <button class="ov-mira"></button>
            <button class="ov-medidor"></button>
            <button class="ov-dev">Desenvolvedor</button>
            <button class="ov-novo">Começar de novo</button>
          </div>
          <p class="ov-nota">${touch ? 'Toque no minimapa para abrir o mapa. ' : ''}O jogo salva sozinho.</p>
        </div>
      </div>`,
    );
    this.root = document.getElementById('hud-overlay')!;
    const q = (nome: string) => this.root.querySelector<HTMLElement>(`.ov-${nome}`)!;
    this.el = { texto: q('texto'), resumo: q('resumo'), ir: q('ir'), opcoes: q('opcoes'), confirma: q('confirma'), medidor: q('medidor'), mira: q('mira'), novo: q('novo') };
    this.root.addEventListener('click', () => {
      if (!this.perguntando) this.acoes.segue();
    });
    const botao = (nome: string, fn: () => void) =>
      q(nome).addEventListener('click', (e) => {
        e.stopPropagation();
        fn();
      });
    botao('novo', () => this.pergunta(true));
    botao('nao', () => this.pergunta(false));
    botao('sim', () => {
      this.pergunta(false);
      this.acoes.comecaDeNovo();
    });
    botao('medidor', () => this.poe('medidor', this.acoes.medidor()));
    botao('dev', () => this.acoes.dev());
    botao('ajeita', () => this.acoes.ajeita());
    // tela cheia (o aplicativo ou o navegador pode não deixar: o botão avisa)
    const cheia = q('cheia');
    const nomeia = () => (cheia.textContent = document.fullscreenElement ? 'Sair da tela cheia' : 'Tela cheia');
    document.addEventListener('fullscreenchange', nomeia);
    botao('cheia', () => {
      const vai = async () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' }));
      vai().catch(() => (cheia.textContent = 'Tela cheia: não funciona aqui'));
    });
    botao('mira', () => this.poe('mira', this.acoes.mira()));
  }

  /** `resumo` é o ponto em que o jogo está; sem ele, é a primeira vez (mostra a história). */
  abre(resumo: Resumo | null, opcoes: Opcoes): void {
    this.aberto = true;
    document.body.classList.add('parado');
    this.pergunta(false);
    this.poe('medidor', opcoes.medidor);
    this.poe('mira', opcoes.mira);
    this.el.texto.hidden = !!resumo;
    this.el.resumo.hidden = !resumo;
    this.el.novo.hidden = !resumo;
    this.el.ir.textContent = resumo ? 'Continuar' : 'Começar';
    this.el.resumo.replaceChildren();
    if (resumo) {
      for (const [classe, texto] of [
        ['quando', resumo.quando],
        ['dinheiro', resumo.dinheiro],
        ['lugar', resumo.lugar],
      ]) {
        const d = document.createElement('div');
        d.className = `ov-${classe}`;
        d.textContent = texto;
        this.el.resumo.appendChild(d);
      }
      const nec = document.createElement('div');
      nec.className = 'ov-necessidades';
      for (const n of resumo.necessidades) {
        const bom = n.inverse ? 100 - n.value : n.value;
        const d = document.createElement('div');
        d.dataset.estado = bom < 20 ? 'ruim' : bom < 45 ? 'medio' : 'bom';
        d.innerHTML = `${desenho(n.icone)}<span>${n.label}</span><i><b style="width:${Math.round(n.value)}%"></b></i>`;
        nec.appendChild(d);
      }
      const contas = document.createElement('div');
      contas.className = 'ov-contas';
      for (const c of resumo.contas) {
        const d = document.createElement('span');
        d.className = c.grave ? 'grave' : '';
        d.textContent = c.texto;
        contas.appendChild(d);
      }
      this.el.resumo.append(nec, contas);
    }
    this.root.classList.remove('hidden');
  }

  /** Enter ou Esc: continua (ou sai da pergunta sem apagar nada). */
  confirma(): void {
    if (this.perguntando) this.pergunta(false);
    else this.acoes.segue();
  }

  fecha(): void {
    this.aberto = false;
    document.body.classList.remove('parado');
    this.root.classList.add('hidden');
  }

  private poe(qual: 'medidor' | 'mira', ligado: boolean): void {
    this.el[qual].textContent = qual === 'mira' ? `Mira: ${ligado ? 'ligada' : 'desligada'}` : `Medidor: ${ligado ? 'ligado' : 'desligado'}`;
  }

  private pergunta(sim: boolean): void {
    this.perguntando = sim;
    this.el.confirma.hidden = !sim;
    this.el.ir.hidden = this.el.opcoes.hidden = sim;
  }
}
