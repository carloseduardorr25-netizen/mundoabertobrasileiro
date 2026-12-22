/**
 * Tela de começo e de pausa. Com ela aberta o jogo fica parado. Tocar em qualquer lugar dela
 * (ou no botão grande) começa ou continua; os botões de baixo não.
 */
export interface Resumo {
  /** "Seg 01/03/2004 · 07:42" */
  quando: string;
  dinheiro: string;
  lugar: string;
}

export interface AcoesDoMenu {
  segue(): void;
  /** Volta para o primeiro dia (já confirmado). */
  comecaDeNovo(): void;
  /** Liga ou desliga o medidor; devolve como ficou. */
  medidor(): boolean;
}

const TECLAS: [string, string][] = [
  ['W A S D', 'andar'],
  ['Shift', 'correr'],
  ['Espaço', 'pular'],
  ['E e R', 'usar o que está perto'],
  ['Mouse', 'girar a câmera (ou Z e C)'],
  ['Rodinha', 'chegar perto e afastar'],
  ['I', 'sacola'],
  ['M', 'mapa da cidade'],
  ['V', 'voar e pousar (Espaço sobe, Shift desce)'],
  ['No veículo', 'W e S andam, A e D viram, Espaço freia, E sai, R buzina'],
  ['Segurar T', 'o tempo corre'],
  ['Esc', 'pausa'],
];

export class Menu {
  aberto = true;
  private root: HTMLElement;
  private el: Record<'texto' | 'resumo' | 'ir' | 'opcoes' | 'confirma' | 'medidor' | 'novo', HTMLElement>;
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
              <b>bicicleta</b> está na calçada; a <b>cinquentinha</b> e o <b>Fusquete</b> do primo Joca, na rua.</p>
            <p>Para conhecer a cidade, ${touch ? 'toque no <b>minimapa</b> e use <b>VOAR</b>' : 'aperte <b>M</b> para o mapa e <b>V</b> para voar'}.</p>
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
            <button class="ov-novo">Começar de novo</button>
            <button class="ov-medidor"></button>
          </div>
          <p class="ov-nota">O jogo salva sozinho.</p>
        </div>
      </div>`,
    );
    this.root = document.getElementById('hud-overlay')!;
    const q = (nome: string) => this.root.querySelector<HTMLElement>(`.ov-${nome}`)!;
    this.el = { texto: q('texto'), resumo: q('resumo'), ir: q('ir'), opcoes: q('opcoes'), confirma: q('confirma'), medidor: q('medidor'), novo: q('novo') };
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
    botao('medidor', () => this.poeMedidor(this.acoes.medidor()));
  }

  /** `resumo` é o ponto em que o jogo está; sem ele, é a primeira vez (mostra a história). */
  abre(resumo: Resumo | null, medidor: boolean): void {
    this.aberto = true;
    this.pergunta(false);
    this.poeMedidor(medidor);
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
    this.root.classList.add('hidden');
  }

  private poeMedidor(ligado: boolean): void {
    this.el.medidor.textContent = `Medidor: ${ligado ? 'ligado' : 'desligado'}`;
  }

  private pergunta(sim: boolean): void {
    this.perguntando = sim;
    this.el.confirma.hidden = !sim;
    this.el.ir.hidden = this.el.opcoes.hidden = sim;
  }
}
