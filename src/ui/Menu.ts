import { desenho } from './icones';
import type { Aviso, Necessidade } from './Hud';
import { LETRAS, QUALIDADES, type Ajustes } from './Ajustes';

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
  ajustes: Ajustes;
  /** Volta para o primeiro dia (já confirmado). */
  comecaDeNovo(): void;
  /** Liga ou desliga o medidor; devolve como ficou. */
  medidor(): boolean;
  /** Liga ou desliga o ponto do meio da tela; devolve como ficou. */
  mira(): boolean;
  /** Abre o caderninho. */
  caderno(): void;
  /** Abre a tela de mudar os botões de lugar. */
  ajeita(): void;
  /** Abre o painel do modo desenvolvedor (pede a senha se ainda não foi ativado). */
  dev(): void;
}

type Pagina = 'inicio' | 'como' | 'ajustes' | 'creditos';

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
  ['L', 'celular (depois de comprar um)'],
  ['B', 'rádio do carro (liga, troca, desliga)'],
  ['M', 'mapa da cidade'],
  ['N', 'caderninho: o que fazer'],
  ['No veículo', 'W e S andam, A e D viram, Espaço freia, E sai, R buzina'],
  ['Segurar G', 'dar grau na Magrela e na Titânia 150'],
  ['Esc', 'pausa'],
];
const TOQUES: [string, string][] = [
  ['Lado esquerdo', 'arraste para andar; até a borda, corre'],
  ['Lado direito', 'arraste para girar a câmera'],
  ['Botão grande', 'usa o que está perto: porta, pessoa, veículo'],
  ['Seta dupla', 'pula; dirigindo, freia'],
  ['Punho', 'dá soco; com arma na mão, atira'],
  ['Arma', 'lista das armas; a Mão guarda tudo'],
  ['Mira', 'mostra o ponto para usar as coisas de longe'],
  ['Mapa redondo', 'abre o mapa da cidade; toque num lugar para marcar'],
  ['Sacola', 'comer, beber (até andando) e usar o que você carrega'],
  ['Celular', 'mensagens, ligações e joguinho (depois de comprar um)'],
  ['No veículo', 'esquerda dirige, a seta freia, o botão grande sai'],
  ['Caderninho', 'na pausa: o que fazer, missões, contas e veículos'],
  ['Ajeitar a tela', 'na pausa, em Ajustes: muda os botões de lugar'],
];

const CONTROLE: [string, string][] = [
  ['Alavancas', 'a esquerda anda, a direita gira a câmera'],
  ['L1 / LB', 'correr (ou aperte a alavanca esquerda)'],
  ['X / A', 'pular; nas cenas, passar; nos menus, escolher'],
  ['Quadrado / X', 'usar o que está perto (E)'],
  ['Triângulo / Y', 'a segunda opção (R)'],
  ['Bola / B', 'soco; dirigindo, freio de mão; nos menus, voltar'],
  ['R2 e L2', 'atirar e mirar; dirigindo, acelerar e frear'],
  ['R1 / RB', 'sacar ou guardar a arma; no veículo, dar grau'],
  ['Cruzeta', 'cima sacola, baixo caderninho, direita armas'],
  ['Select e Start', 'mapa e pausa'],
];

/** Tela de começo e de pausa: continuar, caderninho, como jogar, ajustes, créditos e começar de novo. */
export class Menu {
  aberto = true;
  private root: HTMLElement;
  private caixa: HTMLElement;
  private el: Record<'texto' | 'resumo' | 'ir' | 'confirma' | 'medidor' | 'mira' | 'novo' | 'caderno', HTMLElement>;
  /** Perguntando se é para começar de novo: tocar fora não faz nada. */
  private perguntando = false;
  private pagina: Pagina = 'inicio';

  constructor(
    touch: boolean,
    private acoes: AcoesDoMenu,
  ) {
    const barra = (id: string, nome: string, de: number) => `<label class="aj-linha"><span>${nome}</span><input type="range" class="ov-${id}" min="${de}" max="10" step="1"><output></output></label>`;
    const opcoes = (id: string, nome: string, l: [string, string][]) => `<div class="aj-linha" data-de="${id}"><span>${nome}</span><div class="aj-opcoes" role="group" aria-label="${nome}">${l.map(([v, n]) => `<button data-v="${v}">${n}</button>`).join('')}</div></div>`;
    document.body.insertAdjacentHTML(
      'beforeend',
      `<div class="overlay" id="hud-overlay">
        <div class="overlay-box" data-pagina="inicio">
          <h1>BAIRRO REAL</h1>
          <div class="pg pg-inicio">
            <div class="ov-texto">
              <p>Bairro Real, 2004. Você ficou desempregado, tem <b>R$ 37,50</b> no bolso e o aluguel vence em <b>7 dias</b>.
                Trabalhar, estudar ou ir pelo caminho do morro: a escolha é sua.</p>
              <p class="ov-idade"><b>18</b><span>Para maiores de 18 anos: tem crime, armas e briga. Pessoas, marcas e lugares são inventados.</span></p>
            </div>
            <div class="ov-resumo"></div>
            <button class="ov-ir"></button>
            <div class="ov-confirma">
              <p>Isto apaga o seu jogo: dinheiro, emprego e contas voltam para o primeiro dia.</p>
              <button class="ov-sim">Apagar e começar de novo</button>
              <button class="ov-nao">Não, voltar</button>
            </div>
            <div class="ov-opcoes">
              <button class="ov-caderno">Caderninho</button>
              <button class="ov-como">Como jogar</button>
              <button class="ov-ajustes">Ajustes</button>
              <button class="ov-cheia">Tela cheia</button>
              <button class="ov-creditos">Créditos</button>
              <button class="ov-dev">Desenvolvedor</button>
              <button class="ov-novo">Começar de novo</button>
            </div>
            <p class="ov-nota">O jogo salva sozinho.</p>
          </div>
          <div class="pg pg-como">
            <h2>Como jogar</h2>
            <dl class="ov-teclas" data-jeito="comum">${(touch ? TOQUES : TECLAS).map(([k, t]) => `<div><dt>${k}</dt><dd>${t}</dd></div>`).join('')}</dl>
            <dl class="ov-teclas" data-jeito="controle" hidden>${CONTROLE.map(([k, t]) => `<div><dt>${k}</dt><dd>${t}</dd></div>`).join('')}</dl>
            <div class="ov-opcoes"><button class="ov-jeito">Ver com controle</button></div>
          </div>
          <div class="pg pg-ajustes">
            <h2>Ajustes</h2>
            <div class="aj-lista">
              ${barra('volume', 'Volume', 0)}${barra('camera', 'Velocidade da câmera', 1)}
              ${opcoes('qualidade', 'Qualidade da imagem', QUALIDADES)}<p class="ov-nota" style="margin:-4px 0;line-height:1.1">Média e Alta pedem aparelho forte. Se travar, volte para a Leve.</p>${opcoes('letra', 'Tamanho do texto', LETRAS)}
            </div>
            <div class="ov-opcoes"><button class="ov-ajeita">Ajeitar a tela</button><button class="ov-mira"></button><button class="ov-vibra"></button><button class="ov-medidor"></button></div>
          </div>
          <div class="pg pg-creditos">
            <h2>Créditos</h2>
            <p><b>Bairro Real</b>, versão de teste.</p>
            <p>Ideia, história e direção: o criador do Bairro Real. Programação, modelos, sons e texturas feitos em código, com ajuda de inteligência artificial.</p>
            <p>Feito com three.js e Rapier, de código aberto. Letra: Barlow Condensed.</p>
            <p>Obra de ficção. Pessoas, marcas, times, facções e empresas são inventados; qualquer semelhança é coincidência. O jogo não incentiva o crime.</p>
          </div>
          <button class="ov-voltar">Voltar</button>
        </div>
      </div>`,
    );
    this.root = document.getElementById('hud-overlay')!;
    this.caixa = this.root.querySelector('.overlay-box')!;
    const q = (nome: string) => this.root.querySelector<HTMLElement>(`.ov-${nome}`)!;
    this.el = { texto: q('texto'), resumo: q('resumo'), ir: q('ir'), confirma: q('confirma'), medidor: q('medidor'), mira: q('mira'), novo: q('novo'), caderno: q('caderno') };
    this.root.addEventListener('click', () => {
      if (!this.perguntando && this.pagina === 'inicio') this.acoes.segue();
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
    for (const p of ['como', 'ajustes', 'creditos'] as const) botao(p, () => this.vai(p));
    botao('voltar', () => this.vai('inicio'));
    botao('medidor', () => this.poe('medidor', this.acoes.medidor()));
    botao('dev', () => this.acoes.dev());
    botao('caderno', () => this.acoes.caderno());
    botao('ajeita', () => this.acoes.ajeita());
    // tela cheia (o aplicativo ou o navegador pode não deixar: o botão avisa)
    const cheia = q('cheia');
    const nomeia = () => (cheia.textContent = document.fullscreenElement ? 'Sair da tela cheia' : 'Tela cheia');
    document.addEventListener('fullscreenchange', nomeia);
    botao('cheia', () => {
      const vai = async () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' }));
      vai().catch(() => (cheia.textContent = 'Tela cheia: não funciona aqui'));
    });
    botao('vibra', () => {
      this.acoes.ajustes.poe({ vibra: this.acoes.ajustes.agora.vibra === 'sim' ? 'nao' : 'sim' });
      this.pintaAjustes();
    });
    // como jogar: as teclas (ou os toques) e o controle, um de cada vez
    botao('jeito', () => {
      const [comum, controle] = [...this.root.querySelectorAll<HTMLElement>('[data-jeito]')];
      comum.hidden = !comum.hidden;
      controle.hidden = !comum.hidden;
      q('jeito').textContent = comum.hidden ? (touch ? 'Ver no toque' : 'Ver no teclado') : 'Ver com controle';
    });
    botao('mira', () => this.poe('mira', this.acoes.mira()));
    for (const id of ['volume', 'camera'] as const) (q(id) as HTMLInputElement).addEventListener('input', (e) => {
      this.acoes.ajustes.poe({ [id]: Number((e.target as HTMLInputElement).value) });
      this.pintaAjustes();
    });
    for (const linha of this.root.querySelectorAll<HTMLElement>('[data-de]')) for (const b of linha.querySelectorAll('button')) b.addEventListener('click', () => {
      this.acoes.ajustes.poe({ [linha.dataset.de!]: b.dataset.v });
      this.pintaAjustes();
    });
  }

  private vai(p: Pagina): void {
    this.pagina = p;
    this.caixa.dataset.pagina = p;
    this.caixa.scrollTop = 0;
    if (p === 'ajustes') this.pintaAjustes();
  }
  private pintaAjustes(): void {
    const { agora } = this.acoes.ajustes;
    for (const id of ['volume', 'camera'] as const) {
      const i = this.root.querySelector<HTMLInputElement>(`.ov-${id}`)!;
      i.value = String(agora[id]);
      i.parentElement!.querySelector('output')!.textContent = id === 'volume' && !agora.volume ? 'mudo' : String(agora[id]);
    }
    for (const linha of this.root.querySelectorAll<HTMLElement>('[data-de]'))
      for (const b of linha.querySelectorAll('button')) b.setAttribute('aria-pressed', String(agora[linha.dataset.de as 'qualidade' | 'letra'] === b.dataset.v));
    this.root.querySelector('.ov-vibra')!.textContent = `Vibração: ${agora.vibra === 'sim' ? 'ligada' : 'desligada'}`;
  }

  /** `resumo` é o ponto em que o jogo está; sem ele, é a primeira vez (mostra a história). */
  abre(resumo: Resumo | null, opcoes: Opcoes): void {
    this.aberto = true;
    document.body.classList.add('parado');
    this.pergunta(false);
    this.vai('inicio');
    this.poe('medidor', opcoes.medidor);
    this.poe('mira', opcoes.mira);
    this.el.texto.hidden = !!resumo;
    this.el.resumo.hidden = !resumo;
    this.el.novo.hidden = this.el.caderno.hidden = !resumo;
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
    else if (this.pagina !== 'inicio') this.vai('inicio');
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
    this.el.ir.hidden = sim;
    this.root.querySelector<HTMLElement>('.pg-inicio .ov-opcoes')!.hidden = sim;
  }
}
