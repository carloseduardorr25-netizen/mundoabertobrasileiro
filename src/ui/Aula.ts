import { MAPA, type Folha, type Jogo, type Licao, type Rodada } from '../escola/aulas';
import { GIZ, LOUSA, LUGARES, MAO, ORGAOS, PARTES, balanca, casaNoMapa, coisa, corpo, escreve, joga, mapa, molecula, planta, puxa, quintal, risca, type G } from '../escola/lousa';
import { LADO, alcance, circuito, foguete, vulcao } from '../escola/desenhosDosClubes';
import { embaralha } from '../escola/sorte';
import { TelaDoOficio, misturada, parecidas } from './Oficios';

type Som = 'click' | 'bip' | 'erro' | 'estrela';
type J<T extends Jogo['tipo']> = Extract<Jogo, { tipo: T }>;
/** O jogo de uma rodada: quem chama já preparou a tela. */
type Fim = (certo: boolean) => void;
const [W, H] = LOUSA;
const MAOS: Record<string, number> = { H: 1, O: 2, N: 3, C: 4 };

/**
 * A lousa da aula: primeiro o professor explica (folha por folha, com desenho), depois vêm três rodadas
 * de brincadeira com o que ele explicou. No fim, a nota: de 0 a 3 acertos.
 */
export class TelaDaAula extends TelaDoOficio {
  som: (s: Som) => void = () => undefined;
  private r!: HTMLElement;
  private licao!: Licao;
  /** Só para os testes: acerta (ou erra) a rodada, passando pelos mesmos botões. */
  private resolve: ((certo: boolean) => void) | null = null;
  /** Folha ou rodada de agora (para os testes). */
  passo = '';

  private q<T extends HTMLElement>(s: string): T {
    return this.r.querySelector<T>(s)!;
  }
  private botao(texto: string, faz: () => void, classe = ''): HTMLButtonElement {
    const b = document.createElement('button');
    b.textContent = texto;
    b.className = classe;
    b.addEventListener('click', faz);
    return b;
  }
  private pe(...l: HTMLElement[]): void {
    this.q('.aula-pe').replaceChildren(...l);
  }
  /** O botão principal: também vale Enter, Espaço e E. */
  private principal(b: HTMLButtonElement): HTMLButtonElement {
    b.classList.add('aula-vai');
    this.confirma = () => !b.disabled && b.click();
    this.bate = (desce) => desce && this.confirma?.();
    return b;
  }
  private get g(): G {
    return this.papel(this.q<HTMLCanvasElement>('canvas'), W, H);
  }
  private diz(t: string, jeito = ''): void {
    const p = this.q('.aula-texto');
    p.textContent = t;
    p.className = `aula-texto ${jeito}`;
  }

  /** Dá a aula inteira e devolve os acertos. */
  aula(o: { materia: string; prof: string; cor: string; licao: Licao }, fim: (acertos: number) => void): void {
    const { licao } = o;
    this.licao = licao;
    let acertos = 0;
    const acaba = () => (this.fecha(), fim(acertos));
    this.r = this.abre('aula', `${o.materia} · ${licao.titulo}`, '<div class="aula-notas"><i></i><i></i><i></i></div><p class="aula-texto"></p><canvas class="aula-lousa"></canvas><div class="aula-jogo"></div><div class="aula-pe"></div>', acaba);
    this.q('.bancada-volta').textContent = 'Parar';
    this.q('.bancada-caixa').style.setProperty('--cor', o.cor);
    // ---- a explicação
    const folha = (i: number) => {
      const f = licao.folhas[i];
      delete this.r.dataset.jogo;
      this.passo = `folha ${i}`;
      this.limpa();
      this.diz(`${o.prof}: "${f.texto}"`);
      f.pinta(this.g);
      this.pe(
        ...(i ? [this.botao('Voltar', () => folha(i - 1))] : [this.botao('Pular explicação', () => rodada(0), 'aula-pula')]),
        this.principal(this.botao(i + 1 < licao.folhas.length ? 'Entendi, próxima' : 'Vamos jogar!', () => (this.som('click'), i + 1 < licao.folhas.length ? folha(i + 1) : rodada(0)))),
      );
    };
    // ---- a brincadeira
    let rodadas: Rodada[] = [];
    const rodada = (i: number) => {
      if (!i) rodadas = licao.rodadas();
      const q = rodadas[i];
      this.passo = `rodada ${i}`;
      this.limpa();
      this.diz(q.pede);
      const marca = this.r.querySelectorAll('.aula-notas i')[i];
      marca.className = 'agora';
      let acabou = false;
      this.joga(q.jogo, (certo) => {
        if (acabou) return;
        acabou = true;
        if (certo) acertos++;
        this.passo = `fim ${i}`;
        this.anda = this.resolve = null;
        this.som(certo ? 'estrela' : 'erro');
        marca.className = certo ? 'certo' : 'errado';
        this.diz(`${certo ? 'Isso aí!' : 'Quase!'} ${q.porque}`, certo ? 'certo' : 'errado');
        this.pe(this.principal(this.botao(i < 2 ? 'Próxima rodada' : 'Ver a nota', () => (this.som('click'), i < 2 ? rodada(i + 1) : nota()))));
      });
    };
    const nota = () => {
      delete this.r.dataset.jogo;
      this.passo = 'nota';
      this.limpa();
      this.diz(`${o.prof}: "${['Hoje não deu. Amanhã a gente tenta de novo!', 'Um já é um começo. Estude mais um pouquinho.', 'Muito bem! Faltou só um.', 'Aula perfeita! Quero ver assim todo dia!'][acertos]}"`);
      const g = this.g;
      for (let i = 0; i < 3; i++) this.estrela(g, 180 + i * 100, 88, 42, i < acertos);
      escreve(g, `${acertos} de 3`, 280, 178, 44, GIZ.amarelo);
      this.pe(this.principal(this.botao('Guardar o caderno', acaba)));
    };
    folha(0);
  }

  /** Só a explicação (como se joga um esporte): folha por folha, e depois segue. */
  explica(o: { titulo: string; prof: string; cor: string; folhas: Folha[]; botao: string }, fim: (vai: boolean) => void): void {
    this.r = this.abre('aula', o.titulo, '<p class="aula-texto"></p><canvas class="aula-lousa"></canvas><div class="aula-jogo"></div><div class="aula-pe"></div>', () => (this.fecha(), fim(false)));
    this.q('.bancada-caixa').style.setProperty('--cor', o.cor);
    const folha = (i: number) => {
      this.passo = `folha ${i}`;
      this.limpa();
      const ultima = i + 1 >= o.folhas.length;
      this.diz(`${o.prof}: "${o.folhas[i].texto}"`);
      o.folhas[i].pinta(this.g);
      const vai = () => (this.fecha(), fim(true));
      this.pe(
        ...(i ? [this.botao('Voltar', () => folha(i - 1))] : [this.botao('Pular explicação', vai, 'aula-pula')]),
        this.principal(this.botao(ultima ? o.botao : 'Entendi, próxima', () => (this.som('click'), ultima ? vai() : folha(i + 1)))),
      );
    };
    folha(0);
  }

  private estrela(g: G, x: number, y: number, r: number, cheia: boolean): void {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5;
      const k = i % 2 ? r * 0.45 : r;
      g.lineTo(x + Math.sin(a) * k, y - Math.cos(a) * k);
    }
    g.closePath();
    g.fillStyle = cheia ? GIZ.amarelo : 'rgba(255,255,255,.12)';
    g.fill();
    g.strokeStyle = GIZ.branco;
    g.lineWidth = 3;
    g.stroke();
  }
  private limpa(): void {
    this.anda = this.bate = this.confirma = this.resolve = null;
    this.r.classList.remove('curta');
    const c = this.q<HTMLCanvasElement>('canvas');
    // (folha nova: some com quem escutava os toques na antiga)
    c.replaceWith(Object.assign(document.createElement('canvas'), { className: 'aula-lousa' }));
    this.q('.aula-jogo').replaceChildren();
    this.pe();
  }
  /** Para os testes. */
  faz(certo: boolean): void {
    if (this.resolve) this.resolve(!!certo);
    else this.confirma?.();
  }

  // ------------------------------------------------------------------ as nove brincadeiras

  private dica(): HTMLButtonElement {
    const b = this.botao('Dica', () => {
      const p = document.createElement('p');
      p.className = 'aula-dica';
      p.textContent = this.licao.lembra;
      b.replaceWith(p);
    });
    return b;
  }
  private joga(j: Jogo, fim: Fim): void {
    this.r.dataset.jogo = j.tipo;
    if (j.tipo === 'balanca') this.balanca(j, fim);
    else if (j.tipo === 'caca') this.caca(j, fim);
    else if (j.tipo === 'pedido') this.pedido(j, fim);
    else if (j.tipo === 'ordena') this.ordena(j, fim);
    else if (j.tipo === 'mapa') this.passeio(j, fim);
    else if (j.tipo === 'mistura') this.tintas(j, fim);
    else if (j.tipo === 'molecula') this.atomos(j, fim);
    else if (j.tipo === 'lanca') this.lanca(j, fim);
    else if (j.tipo === 'leitura') this.leitura(j, fim);
    else if (j.tipo === 'cordel') this.cordel(j, fim);
    else if (j.tipo === 'vulcao') this.vulcao(j, fim);
    else if (j.tipo === 'circuito') this.circuito(j, fim);
    else if (j.tipo === 'foguete') this.foguete(j, fim);
    else this.aponta(j, fim);
  }
  private naFolha(fn: (x: number, y: number, e: PointerEvent) => void, ev = 'pointerdown'): void {
    const c = this.q<HTMLCanvasElement>('canvas');
    c.addEventListener(ev as 'pointerdown', (e) => fn(...this.no(c, e, W, H), e));
  }

  /** Matemática: tirar e dividir dos dois lados até o x ficar sozinho. */
  private balanca(j: J<'balanca'>, fim: Fim): void {
    const g = this.g;
    let { a, b, c, d, lances } = j;
    const lado = (x: number, u: number) => [x ? `${x > 1 ? x : ''}x` : '', u || !x ? String(u) : ''].filter(Boolean).join(' + ');
    let treme = 0;
    const pinta = () => {
      g.clearRect(0, 0, W, H);
      balanca(g, a, b, c, d, `${lado(a, b)} = ${lado(c, d)}`, Math.sin(treme * 26) * treme);
      escreve(g, `jogadas: ${lances}`, 548, 22, 20, GIZ.azul, 'right');
    };
    this.anda = (dt) => {
      if (treme <= 0) return;
      treme = Math.max(0, treme - dt * 1.6);
      pinta();
    };
    const faz = (pode: boolean, fn: () => void) => () => {
      lances--;
      if (pode) (fn(), this.som('click'));
      else (treme = 0.8), this.som('erro');
      if (pode) treme = 0.18;
      pinta();
      botoes();
      if ((a === 1 && !b && !c) || (c === 1 && !d && !a)) fim(true);
      else if (lances <= 0) fim(false);
    };
    const botoes = () => {
      const l: [string, boolean, () => void][] = [
        ['Tirar 1', b > 0 && d > 0, () => (b--, d--)],
        ['Tirar 5', b > 4 && d > 4, () => ((b -= 5), (d -= 5))],
        ['Somar 1', true, () => (b++, d++)],
        ['Tirar um x', a > 0 && c > 0, () => (a--, c--)],
        ['Dividir por 2', !((a % 2) + (b % 2) + (c % 2) + (d % 2)), () => ((a /= 2), (b /= 2), (c /= 2), (d /= 2))],
        ['Dividir por 3', !((a % 3) + (b % 3) + (c % 3) + (d % 3)), () => ((a /= 3), (b /= 3), (c /= 3), (d /= 3))],
      ];
      const quais = l.filter(([n]) => n === 'Tirar 1' || n === 'Somar 1' || (n === 'Tirar 5' && (j.b > 4 || b > 4)) || (n === 'Tirar um x' && j.c) || (n.startsWith('Dividir') && (j.a > 1)));
      this.q('.aula-jogo').replaceChildren(...quais.map(([n, pode, fn]) => this.botao(n, faz(pode, fn))));
      const s = document.createElement('small');
      s.textContent = 'dos DOIS lados';
      this.q('.aula-jogo').prepend(s);
    };
    this.pe(this.dica());
    pinta();
    botoes();
    this.resolve = (certo) => {
      const toca = (n: string) => [...this.r.querySelectorAll<HTMLButtonElement>('.aula-jogo button')].find((q) => q.textContent === n)?.click();
      for (let i = 0; i < 40 && this.resolve; i++) {
        if (!certo) toca('Somar 1');
        else toca(c ? 'Tirar um x' : b > 4 ? 'Tirar 5' : b ? 'Tirar 1' : a === 3 ? 'Dividir por 3' : 'Dividir por 2');
      }
    };
  }

  /** Português: achar a palavra errada e trocar pela certa. */
  private caca(j: J<'caca'>, fim: Fim): void {
    const g = this.g;
    escreve(g, 'ENCONTRE O ERRO', 280, 34, 26, GIZ.amarelo);
    let vidas = 2;
    const vida = () => {
      g.clearRect(200, 60, 160, 40);
      for (let i = 0; i < 2; i++) this.estrela(g, 262 + i * 36, 80, 14, i < vidas);
    };
    vida();
    const f = document.createElement('div');
    f.className = 'aula-frase';
    const palavras = j.palavras.map((p, i) => this.botao(p, () => {
      if (i !== j.errada) {
        vidas--;
        vida();
        this.som('erro');
        palavras[i].classList.add('errou');
        palavras[i].disabled = true;
        if (!vidas) (palavras[j.errada].classList.add('achou'), fim(false));
        return;
      }
      this.som('bip');
      for (const b of palavras) b.disabled = true;
      palavras[i].classList.add('achou');
      this.diz('Achou! E qual é o jeito certo?');
      const ponto = p.match(/[.,?!]$/)?.[0] ?? '';
      const op = embaralha([j.certa, ...j.outras]);
      this.pe(...op.map((o) => this.botao(o, () => {
        palavras[i].textContent = j.certa + ponto;
        palavras[i].className = 'certa';
        fim(o === j.certa);
      }, 'aula-opcao')));
      this.resolve = (certo) => [...this.r.querySelectorAll<HTMLButtonElement>('.aula-opcao')].find((b) => (b.textContent === j.certa) === certo)!.click();
    }));
    f.append(...palavras);
    this.q('.aula-jogo').append(f);
    this.r.classList.add('curta');
    this.pe(this.dica());
    this.resolve = (certo) => {
      palavras[j.errada].click();
      this.resolve!(certo);
    };
  }

  /** Inglês: o turista pede, você entrega. */
  private pedido(j: J<'pedido'>, fim: Fim): void {
    const g = this.g;
    // o turista e o balão
    g.fillStyle = '#e8b48c';
    g.beginPath();
    g.arc(74, 118, 34, 0, 7);
    g.fill();
    g.fillStyle = '#e2453c';
    g.beginPath();
    g.roundRect(24, 156, 100, 80, 24);
    g.fill();
    g.fillStyle = '#e8d9a0';
    g.beginPath();
    g.ellipse(74, 92, 54, 12, 0, 0, 7);
    g.roundRect(46, 62, 56, 30, 10);
    g.fill();
    for (const x of [62, 86]) (g.fillStyle = '#23272b', g.beginPath(), g.arc(x, 116, 9, 0, 7), g.fill());
    risca(g, [[53, 114], [95, 114]], '#23272b', 3);
    risca(g, [[64, 134], [74, 139], [84, 134]], '#8a3a2a', 3);
    g.fillStyle = '#fffdf2';
    g.beginPath();
    g.roundRect(150, 40, 396, 130, 18);
    g.moveTo(152, 110);
    g.lineTo(122, 128);
    g.lineTo(152, 136);
    g.fill();
    let tam = 38;
    const linhas = () => {
      g.font = `700 ${tam}px "Barlow Condensed", Arial`;
      const l = [''];
      for (const p of j.fala.split(' ')) {
        const q = `${l[l.length - 1]} ${p}`.trim();
        if (g.measureText(q).width > 372 && l[l.length - 1]) l.push(p);
        else l[l.length - 1] = q;
      }
      return l;
    };
    while (linhas().length > 2) tam -= 2;
    linhas().forEach((t, i, l) => escreve(g, t, 348, 106 + (i - (l.length - 1) / 2) * tam * 1.15, tam, '#1d3f5a'));
    const n = j.coisas.map(() => 0);
    const l = j.coisas.map((c, i) => {
      const b = this.botao('', () => {
        n[i] = (n[i] + 1) % 6;
        this.som('click');
        conta();
      });
      b.innerHTML = '<canvas></canvas><b></b>';
      const q = b.querySelector('canvas')!;
      coisa(this.papel(q, 100, 100), c.id, 0, 0, 1, c.cor);
      b.setAttribute('aria-label', c.nome);
      return b;
    });
    const ok = this.principal(this.botao('Entregar', () => fim(n.every((q, i) => q === j.quer[i]))));
    const conta = () => {
      l.forEach((b, i) => ((b.querySelector('b')!.textContent = n[i] ? String(n[i]) : ''), b.classList.toggle('posto', n[i] > 0)));
      ok.disabled = !n.some(Boolean);
    };
    const grade = document.createElement('div');
    grade.className = 'aula-coisas';
    grade.append(...l);
    this.q('.aula-jogo').append(grade);
    this.pe(this.dica(), this.botao('Limpar', () => (n.fill(0), conta())), ok);
    conta();
    this.resolve = (certo) => {
      j.quer.forEach((q, i) => { for (let k = 0; k < q; k++) l[i].click(); });
      if (!certo) l[0].click();
      ok.click();
    };
  }

  /** História: os acontecimentos na ordem. */
  private ordena(j: J<'ordena'>, fim: Fim): void {
    const g = this.g;
    const ordem: number[] = [];
    const certa = j.fatos.map((_, i) => i).sort((a, b) => j.fatos[a][0] - j.fatos[b][0]);
    const w = 520 / j.fatos.length;
    const pinta = (anos = false) => {
      g.clearRect(0, 0, W, H);
      risca(g, [[20, 112], [535, 112]], GIZ.branco, 5);
      risca(g, [[522, 100], [538, 112], [522, 124]], GIZ.branco, 5);
      escreve(g, j.historia ? 'começo' : 'mais antigo', 20, 200, 20, GIZ.azul, 'left');
      escreve(g, j.historia ? 'fim' : 'mais novo', 540, 200, 20, GIZ.azul, 'right');
      j.fatos.forEach((_, k) => {
        const x = 20 + w * (k + 0.5);
        const i = ordem[k];
        g.beginPath();
        g.arc(x, 112, 20, 0, 7);
        g.fillStyle = i === undefined ? '#1c3a31' : anos && i !== certa[k] ? '#e2453c' : '#2f8f5a';
        g.fill();
        g.strokeStyle = GIZ.branco;
        g.lineWidth = 3;
        g.stroke();
        escreve(g, String(k + 1), x, 114, 24);
        if (anos && !j.historia) escreve(g, String(j.fatos[certa[k]][0]), x, 62, 38, GIZ.amarelo);
      });
    };
    const l = j.fatos.map(([, t], i) => this.botao(t, () => {
      const k = ordem.indexOf(i);
      if (k >= 0) ordem.splice(k, 1);
      else ordem.push(i);
      this.som('click');
      conta();
    }));
    const ok = this.principal(this.botao('Conferir', () => {
      pinta(true);
      l.forEach((b, i) => { b.disabled = true; b.dataset.n = String(j.fatos[i][0]); });
      fim(ordem.every((q, k) => q === certa[k]));
    }));
    const conta = () => {
      l.forEach((b, i) => ((b.dataset.n = ordem.includes(i) ? `${ordem.indexOf(i) + 1}º` : ''), b.classList.toggle('posto', ordem.includes(i))));
      ok.disabled = ordem.length < l.length;
      pinta();
    };
    const grade = document.createElement('div');
    grade.className = 'aula-fatos';
    grade.append(...l);
    this.q('.aula-jogo').append(grade);
    this.pe(this.dica(), ok);
    conta();
    this.resolve = (certo) => {
      for (const i of certo ? certa : [...certa].reverse()) l[i].click();
      ok.click();
    };
  }

  /** Geografia: andar pelo mapa seguindo o caminho. */
  private passeio(j: J<'mapa'>, fim: Fim): void {
    const g = this.g;
    const eu: [number, number] = [...j.de];
    const pinta = () => (g.clearRect(0, 0, W, H), mapa(g, eu, null, j.coordenadas));
    const anda = (dx: number, dy: number) => () => {
      const [x, y] = [eu[0] + dx, eu[1] + dy];
      if (x < 0 || y < 0 || x >= MAPA[0] || y >= MAPA[1]) return this.som('erro');
      [eu[0], eu[1]] = [x, y];
      this.som('click');
      pinta();
    };
    const setas = document.createElement('div');
    setas.className = 'aula-setas';
    const S: [string, number, number][] = [['Norte', 0, -1], ['Oeste', -1, 0], ['Leste', 1, 0], ['Sul', 0, 1]];
    setas.append(...S.map(([n, dx, dy], i) => this.botao(j.coordenadas ? ['▲', '◀', '▶', '▼'][i] : n[0], anda(dx, dy), `s${i}`)));
    setas.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-label', S[i][0]));
    this.q('.aula-jogo').append(setas);
    const ok = this.principal(this.botao('Cheguei!', () => {
      const certo = eu[0] === j.ate[0] && eu[1] === j.ate[1];
      if (!certo) {
        const [x, y] = casaNoMapa(...j.ate);
        risca(g, [[x - 13, y - 11], [x + 13, y + 11]], '#c0201e', 6);
        risca(g, [[x + 13, y - 11], [x - 13, y + 11]], '#c0201e', 6);
      }
      fim(certo);
    }));
    this.pe(this.dica(), this.botao('Do começo', () => ((eu[0] = j.de[0]), (eu[1] = j.de[1]), pinta())), ok);
    pinta();
    this.resolve = (certo) => {
      if (certo) {
        const vai = (n: number, b: number) => { for (let k = 0; k < Math.abs(n); k++) setas.querySelector<HTMLElement>(`.s${b}`)!.click(); };
        const [dx, dy] = [j.ate[0] - eu[0], j.ate[1] - eu[1]];
        vai(dx, dx < 0 ? 1 : 2);
        vai(dy, dy < 0 ? 0 : 3);
      }
      ok.click();
    };
  }

  /** Artes: as partes certas de cada tinta. */
  private tintas(j: J<'mistura'>, fim: Fim): void {
    const g = this.g;
    const alvo = misturada(j.potes, j.certa);
    const n = j.potes.map(() => 0);
    const mancha = (x: number, c: string) => {
      g.fillStyle = c;
      g.beginPath();
      for (let i = 0; i <= 28; i++) {
        const a = i * 0.2244;
        const r = 62 + Math.sin(i * 1.9) * 6;
        g.lineTo(x + Math.cos(a) * r * 1.25, 100 + Math.sin(a) * r);
      }
      g.fill();
    };
    const nota = () => (n.some(Boolean) ? parecidas(alvo, misturada(j.potes, n)) : 0);
    const pinta = () => {
      g.clearRect(0, 0, W, H);
      mancha(150, alvo);
      mancha(410, n.some(Boolean) ? misturada(j.potes, n) : 'rgba(255,255,255,.12)');
      escreve(g, 'a cor pedida', 150, 200, 24, GIZ.azul);
      escreve(g, 'a sua mistura', 410, 200, 24, GIZ.azul);
      const q = nota();
      escreve(g, !n.some(Boolean) ? '' : q > 0.88 ? 'igual!' : q > 0.7 ? 'quase' : 'longe', 280, 100, 26, GIZ.amarelo);
    };
    const l = j.potes.map((p, i) => {
      const b = this.botao('', () => {
        if (n.reduce((s, q) => s + q, 0) >= 9) return this.som('erro');
        n[i]++;
        this.som('click');
        conta();
      });
      b.innerHTML = '<i></i><span></span><b></b>';
      b.querySelector('i')!.style.background = p.cor;
      b.querySelector('span')!.textContent = p.nome;
      return b;
    });
    const ok = this.principal(this.botao('Está pronta', () => fim(nota() > 0.88)));
    const conta = () => {
      l.forEach((b, i) => (b.querySelector('b')!.textContent = n[i] ? `× ${n[i]}` : ''));
      ok.disabled = !n.some(Boolean);
      pinta();
    };
    const potes = document.createElement('div');
    potes.className = 'aula-potes';
    potes.append(...l);
    this.q('.aula-jogo').append(potes);
    this.pe(this.dica(), this.botao('Lavar o pincel', () => (n.fill(0), conta())), ok);
    conta();
    this.resolve = (certo) => {
      if (certo) j.certa.forEach((q, i) => { for (let k = 0; k < q; k++) l[i].click(); });
      else l[j.certa.indexOf(Math.min(...j.certa))].click();
      ok.click();
    };
  }

  /** Química: pôr cada átomo no lugar contando as mãos. */
  private atomos(j: J<'molecula'>, fim: Fim): void {
    const g = this.g;
    const posto = j.atomos.map(() => '');
    let mao = j.paleta[0];
    const pinta = () => (g.clearRect(0, 0, W, H), molecula(g, j.atomos, j.liga, (i) => posto[i]));
    const l = j.paleta.map((a) => {
      const b = this.botao('', () => ((mao = a), this.som('click'), marca()));
      b.innerHTML = `<b></b><small></small>`;
      b.className = `atomo-${a}`;
      b.querySelector('b')!.textContent = a;
      b.querySelector('small')!.textContent = `${MAOS[a]} ${MAOS[a] > 1 ? 'mãos' : 'mão'}`;
      return b;
    });
    const marca = () => l.forEach((b, i) => b.classList.toggle('posto', j.paleta[i] === mao));
    const ok = this.principal(this.botao('Conferir', () => {
      const certo = posto.every((s, i) => s === j.atomos[i][0]);
      if (!certo) {
        pinta();
        posto.forEach((s, i) => { if (s !== j.atomos[i][0]) { g.beginPath(); g.arc(j.atomos[i][1], j.atomos[i][2], 33, 0, 7); g.strokeStyle = '#ff5a4a'; g.lineWidth = 5; g.stroke(); } });
      }
      fim(certo);
    }));
    ok.disabled = true;
    const poe = (i: number) => {
      posto[i] = posto[i] === mao ? '' : mao;
      this.som('bip');
      ok.disabled = posto.some((s) => !s);
      pinta();
    };
    this.naFolha((x, y) => {
      const i = j.atomos.findIndex(([, ax, ay]) => Math.hypot(ax - x, ay - y) < 40);
      if (i >= 0 && this.resolve) poe(i);
    });
    const potes = document.createElement('div');
    potes.className = 'aula-potes';
    potes.append(...l);
    this.q('.aula-jogo').append(potes);
    this.pe(this.dica(), ok);
    marca();
    pinta();
    this.resolve = (certo) => {
      j.atomos.forEach(([s], i) => ((mao = certo ? s : j.paleta[(j.paleta.indexOf(s) + 1) % j.paleta.length]), poe(i)));
      ok.click();
    };
  }

  /** Física: puxar, mirar e soltar. */
  private lanca(j: J<'lanca'>, fim: Fim): void {
    const g = this.g;
    let bolas = 3;
    let mira: [number, number] | null = null;
    let voo: { a: number; v: number; t: number } | null = null;
    let ultimo: [number, number] | null = null;
    const grav = puxa(j.lua);
    const onde = (a: number, v: number, t: number): [number, number] => [MAO[0] + Math.cos(a) * v * t, MAO[1] - Math.sin(a) * v * t + 0.5 * grav * t * t];
    const pinta = () => {
      g.clearRect(0, 0, W, H);
      joga(g, mira ? [mira] : ultimo ? [ultimo] : [], j.alvo, j.alto, j.muro, j.lua, mira ? (j.lua ? 0.16 : 0.07) : 1, voo ? onde(voo.a, voo.v, voo.t) : null);
      escreve(g, `bolas: ${bolas}`, 14, 20, 22, GIZ.amarelo, 'left');
      if (mira) escreve(g, `${Math.round((mira[0] * 180) / Math.PI)}°   força ${Math.round((mira[1] / (j.lua ? 190 : 440)) * 100)}%`, 200, 20, 22, GIZ.branco, 'left');
    };
    /** De quanto se puxou para o ângulo e a velocidade. */
    const le = (x: number, y: number): [number, number] => {
      const [dx, dy] = [x - MAO[0], MAO[1] - y];
      const teto = j.lua ? 190 : 440;
      return [Math.min(1.5, Math.max(0.05, Math.atan2(dy, Math.max(1, dx)))), Math.min(teto, Math.hypot(dx, dy) * (teto / 260))];
    };
    const solta = (a: number, v: number) => {
      if (voo || !bolas) return;
      mira = null;
      ultimo = [a, v];
      bolas--;
      voo = { a, v, t: 0 };
      this.som('click');
    };
    let puxando = false;
    const c = this.q<HTMLCanvasElement>('canvas');
    this.naFolha((x, y, e) => {
      if (voo || !this.resolve) return;
      c.setPointerCapture(e.pointerId);
      puxando = true;
      mira = le(x, y);
      pinta();
    });
    this.naFolha((x, y) => { if (puxando) (mira = le(x, y)), pinta(); }, 'pointermove');
    const larga = () => {
      if (!puxando) return;
      puxando = false;
      if (mira && mira[1] > 40) solta(...mira);
      else (mira = null), pinta();
    };
    this.naFolha(larga, 'pointerup');
    this.naFolha(larga, 'pointercancel');
    /** Anda a bola; devolve se caiu na cesta, se acabou, ou nada. */
    const passa = (dt: number): boolean | null => {
      const v = voo!;
      const [x0, y0] = onde(v.a, v.v, v.t);
      v.t += dt;
      const [x, y] = onde(v.a, v.v, v.t);
      if (y0 <= j.alto && y > j.alto && Math.abs(x - j.alvo) < 26) return true;
      if (j.muro && Math.abs(x - j.muro) < 20 && y > 104) return false;
      if (x0 < j.alvo + 27 && x >= j.alvo + 27 && y > j.alto - 44 && y < j.alto + 6) return y < j.alto - 4; // bateu na tabela: cai dentro
      return y > 200 || x > 580 ? false : null;
    };
    const acabaVoo = (certo: boolean) => {
      voo = null;
      if (certo) {
        pinta();
        escreve(g, 'CESTA!', 280, 62, 46, GIZ.amarelo);
        return fim(true);
      }
      this.som('erro');
      pinta();
      if (!bolas) fim(false);
    };
    this.anda = (dt) => {
      if (!voo) return;
      for (let k = 0; k < 4 && voo; k++) {
        const r = passa(dt / 4);
        if (r !== null) return acabaVoo(r);
      }
      pinta();
    };
    this.pe(this.dica());
    pinta();
    this.resolve = (certo) => {
      // procura a jogada que entra, do mesmo jeito que a bola anda
      const entra = (a: number, v: number) => {
        voo = { a, v, t: 0 };
        let r: boolean | null = null;
        while (r === null) r = passa(0.004);
        voo = null;
        return r;
      };
      let boa: [number, number] = [0.3, 60];
      if (certo) busca: for (let a = 0.7; a < 1.4; a += 0.05) for (let v = 60; v <= (j.lua ? 190 : 440); v += 3) if (entra(a, v)) { boa = [a, v]; break busca; }
      while (bolas && this.resolve) {
        solta(...boa);
        for (let i = 0; i < 2000 && voo; i++) this.anda?.(0.016);
      }
    };
  }

  /** Biologia: tocar no lugar certo do desenho. */
  private aponta(j: J<'aponta'>, fim: Fim): void {
    const g = this.g;
    const zonas: Record<string, [number, number, number][]> = j.cena === 'corpo' ? ORGAOS : j.cena === 'planta' ? PARTES : Object.fromEntries(Object.entries(LUGARES).map(([k, [x, y]]) => [k, [[x, y - 26, 44]]]));
    let vidas = 2;
    const achados = new Set<string>();
    const pinta = () => {
      g.clearRect(0, 0, W, H);
      if (j.cena === 'corpo') corpo(g);
      else if (j.cena === 'planta') planta(g);
      else quintal.cena(g, j.certos);
      for (const k of achados) for (const [x, y, r] of zonas[k].slice(0, j.cena === 'quintal' ? 1 : 2)) (g.beginPath(), g.arc(x, y, r + 4, 0, 7), (g.strokeStyle = '#2fb050'), (g.lineWidth = 6), g.stroke());
      for (let i = 0; i < 2; i++) this.estrela(g, 26 + i * 34, 24, 13, i < vidas);
      if (j.certos.length > 1) escreve(g, `${achados.size} de ${j.certos.length}`, 545, 24, 26, j.cena === 'quintal' ? '#12364a' : GIZ.amarelo, 'right');
    };
    const toca = (x: number, y: number) => {
      let melhor = '';
      let perto = 1.25;
      for (const [k, l] of Object.entries(zonas)) for (const [zx, zy, r] of l) {
        const d = Math.hypot(zx - x, zy - y) / r;
        if (d < perto) (perto = d), (melhor = k);
      }
      if (!melhor || achados.has(melhor)) return;
      if (j.certos.includes(melhor)) {
        achados.add(melhor);
        this.som('bip');
        pinta();
        if (achados.size === j.certos.length) fim(true);
        return;
      }
      vidas--;
      this.som('erro');
      pinta();
      risca(g, [[x - 13, y - 13], [x + 13, y + 13]], '#d8232a', 6);
      risca(g, [[x + 13, y - 13], [x - 13, y + 13]], '#d8232a', 6);
      if (vidas) return;
      for (const k of j.certos) for (const [zx, zy, r] of zonas[k].slice(0, 1)) (g.beginPath(), g.arc(zx, zy, r + 4, 0, 7), (g.strokeStyle = GIZ.amarelo), (g.lineWidth = 6), g.stroke());
      fim(false);
    };
    this.naFolha((x, y) => this.resolve && toca(x, y));
    this.pe(this.dica());
    pinta();
    this.resolve = (certo) => {
      for (const k of certo ? j.certos : Object.keys(zonas).filter((q) => !j.certos.includes(q)).slice(0, 2)) toca(zonas[k][0][0], zonas[k][0][1]);
    };
  }

  // ------------------------------------------------------------------ as dos clubes

  /** Clube do Livro: ler em voz alta, dando força nas palavras certas. */
  private leitura(j: J<'leitura'>, fim: Fim): void {
    const g = this.g;
    const ARCO = 130;
    const V = 118;
    g.font = '700 36px "Barlow Condensed", Arial';
    // a distância entre as palavras acompanha o tamanho delas
    let x = 330;
    const l = j.palavras.map((t, i) => {
      const w = g.measureText(t).width;
      const q = { t, x: x + w / 2, w, forte: j.fortes.includes(i), foi: 0 };
      x += w + 34;
      return q;
    });
    const total = j.fortes.length;
    let [t, certas, erros] = [0, 0, 0];
    let pulsa = 0;
    const onde = (q: (typeof l)[0]) => q.x - t * V;
    const pinta = () => {
      g.clearRect(0, 0, W, H);
      g.beginPath();
      g.arc(ARCO, 100, 46 + pulsa * 10, 0, 7);
      g.fillStyle = 'rgba(154,212,255,.14)';
      g.fill();
      g.strokeStyle = GIZ.azul;
      g.lineWidth = 5;
      g.stroke();
      for (const q of l) {
        const p = onde(q);
        if (p < -80 || p > W + 80) continue;
        escreve(g, q.t, p, 100 + (q.foi > 0 ? -10 : 0), q.foi > 0 ? 42 : 36, q.foi > 0 ? GIZ.verde : q.foi < 0 ? '#ff8a7a' : q.forte ? GIZ.amarelo : GIZ.branco);
      }
      escreve(g, `palavras fortes: ${certas} de ${total}`, 280, 200, 24, GIZ.azul);
      escreve(g, erros ? `tropeços: ${erros}` : '', 545, 24, 22, GIZ.rosa, 'right');
    };
    const toca = () => {
      if (!this.resolve) return;
      pulsa = 1;
      const q = l.filter((k) => !k.foi).sort((a, b) => Math.abs(onde(a) - ARCO) - Math.abs(onde(b) - ARCO))[0];
      const f = l.find((k) => k.forte && !k.foi && Math.abs(onde(k) - ARCO) < 34 + k.w / 2);
      if (f) (f.foi = 1), certas++, this.som('bip');
      else (erros++, this.som('erro'), q && Math.abs(onde(q) - ARCO) < q.w / 2 + 10 && (q.foi = -1));
    };
    this.anda = (dt) => {
      t += dt;
      pulsa = Math.max(0, pulsa - dt * 4);
      for (const q of l) if (q.forte && !q.foi && onde(q) < ARCO - 34 - q.w / 2) (q.foi = -1), this.som('click');
      pinta();
      if (onde(l[l.length - 1]) < ARCO - 60) fim(certas >= Math.ceil(total * 0.7) && erros <= Math.ceil(total / 2));
    };
    this.naFolha(() => toca());
    const b = this.principal(this.botao('Dar força!', () => undefined));
    // (vale na hora em que aperta, não quando solta)
    b.addEventListener('pointerdown', toca);
    this.bate = (desce) => desce && toca();
    this.confirma = toca;
    this.pe(this.dica(), b);
    pinta();
    this.resolve = (certo) => {
      for (let i = 0; i < 4000 && this.resolve; i++) {
        if (certo && l.some((q) => q.forte && !q.foi && Math.abs(onde(q) - ARCO) < 8)) toca();
        this.anda?.(0.02);
      }
    };
  }

  /** Clube do Livro: a palavra que falta no cordel. */
  private cordel(j: J<'cordel'>, fim: Fim): void {
    const g = this.g;
    const pinta = (palavra: string, cor: string) => {
      g.fillStyle = '#ecd9a4';
      g.beginPath();
      g.roundRect(70, 8, 420, 214, 6);
      g.fill();
      g.strokeStyle = '#8a5a34';
      g.lineWidth = 5;
      g.strokeRect(80, 18, 400, 194);
      j.versos.forEach((v, i) => {
        const y = 48 + i * 45;
        if (i !== j.falta) return escreve(g, v, 280, y, 31, '#2a2018');
        const [a, b] = v.split('____');
        g.font = '700 31px "Barlow Condensed", Arial';
        const la = g.measureText(a).width;
        const lp = g.measureText(palavra).width;
        const x = 280 - (la + lp + g.measureText(b).width) / 2;
        escreve(g, a, x, y, 31, '#2a2018', 'left');
        escreve(g, palavra, x + la, y, 31, cor, 'left');
        escreve(g, b, x + la + lp, y, 31, '#2a2018', 'left');
      });
    };
    pinta('______', '#c0392b');
    const op = embaralha([j.certa, ...j.outras]).map((o) => this.botao(o, () => {
      const certo = o === j.certa;
      pinta(j.certa, certo ? '#1f7a3a' : '#c0392b');
      fim(certo);
    }, 'aula-opcao'));
    this.pe(this.dica(), ...op);
    this.resolve = (certo) => op.find((b) => (b.textContent === j.certa) === certo)!.click();
  }

  /** Clube de Ciência: a medida certa para a espuma chegar na faixa. */
  private vulcao(j: J<'vulcao'>, fim: Fim): void {
    const g = this.g;
    let [b, v, t, vidas] = [0, 0, -1, 2];
    const pinta = (k: number) => {
      g.clearRect(0, 0, W, H);
      vulcao(g, b, v, k, j.alvo);
      for (let i = 0; i < 2; i++) this.estrela(g, 505 + i * 34, 206, 13, i < vidas);
    };
    const poe = (fn: () => void) => () => {
      if (t >= 0) return;
      fn();
      this.som('click');
      pinta(0);
      ok.disabled = !b || !v;
    };
    const ok = this.principal(this.botao('Misturar!', () => {
      if (t >= 0) return;
      t = 0;
      ok.disabled = true;
      this.som('bip');
    }));
    ok.disabled = true;
    this.q('.aula-jogo').append(
      this.botao('+ colher de bicarbonato', poe(() => (b = Math.min(8, b + 1)))),
      this.botao('+ medida de vinagre', poe(() => (v = Math.min(8, v + 1)))),
      this.botao('Esvaziar', poe(() => (b = v = 0))),
    );
    this.anda = (dt) => {
      if (t < 0) return;
      t += dt;
      pinta(Math.min(1, t / 1.3));
      if (t < 1.9) return;
      const n = Math.min(b, v);
      if (n === j.alvo) return fim(true);
      vidas--;
      this.som('erro');
      this.diz(n < j.alvo ? (b === v ? 'Ficou baixo. Ponha mais dos dois!' : `Só ${n} reagiram: o ${b > v ? 'bicarbonato' : 'vinagre'} sobrou. Iguale os dois.`) : 'Transbordou! Ponha menos.', 'errado');
      t = -1;
      if (!vidas) return fim(false);
      b = v = 0;
      pinta(0);
    };
    this.pe(this.dica(), ok);
    pinta(0);
    this.resolve = (certo) => {
      const l = this.r.querySelectorAll<HTMLButtonElement>('.aula-jogo button');
      for (let q = 0; q < 2 && this.resolve; q++) {
        for (let i = 0; i < (certo ? j.alvo : 1); i++) (l[0].click(), l[1].click());
        ok.click();
        for (let i = 0; i < 60 && this.anda && t >= 0; i++) this.anda(0.05);
      }
    };
  }

  /** Clube de Ciência: girar os fios até fechar o circuito. */
  private circuito(j: J<'circuito'>, fim: Fim): void {
    const g = this.g;
    // caminhos prontos: a pilha fica embaixo no meio e a lâmpada em cima no meio
    const [larg, certas] = ([
      [3, [6, 10, 12, 5, 0, 5, 3, 10, 9]],
      [5, [0, 6, 10, 10, 12, 6, 9, 0, 0, 5, 3, 10, 10, 10, 9]],
      [5, [6, 12, 6, 10, 12, 5, 3, 9, 0, 5, 3, 10, 10, 10, 9]],
      [5, [6, 10, 10, 12, 0, 3, 12, 0, 3, 12, 0, 3, 10, 10, 9]],
      [5, [6, 10, 10, 10, 12, 3, 12, 0, 6, 9, 0, 3, 10, 9, 0]],
    ] as [number, number[]][])[j.n];
    const alt = certas.length / larg;
    const meio = Math.floor(larg / 2);
    const fixa = (i: number) => i === meio || i === (alt - 1) * larg + meio;
    const gira = (c: number) => ((c << 1) & 15) | (c >> 3);
    const casas = certas.map((c, i) => {
      if (fixa(i) || !c) return c;
      let q = c;
      // (as curvas começam sempre fora do lugar)
      for (let k = 1 + Math.floor(Math.random() * 3); k > 0; k--) q = gira(q);
      return q === c ? gira(q) : q;
    });
    let gasto = 0;
    let t = 60;
    const fechado = () => {
      // segue o fio da pilha até voltar nela, passando pela lâmpada
      let [i, lado] = [(alt - 1) * larg + meio, 2];
      let viu = false;
      for (let n = 0; n < 40; n++) {
        if (!(casas[i] & lado)) return false;
        const x = (i % larg) + (lado === 2 ? 1 : lado === 8 ? -1 : 0);
        const y = Math.floor(i / larg) + (lado === 4 ? 1 : lado === 1 ? -1 : 0);
        if (x < 0 || y < 0 || x >= larg || y >= alt) return false;
        i = y * larg + x;
        const volta = lado > 2 ? lado >> 2 : lado << 2;
        if (!(casas[i] & volta)) return false;
        if (i === meio) viu = true;
        if (i === (alt - 1) * larg + meio) return viu;
        lado = casas[i] & ~volta;
      }
      return false;
    };
    const pinta = (aceso = false) => {
      g.clearRect(0, 0, W, H);
      circuito(g, casas, larg, aceso);
      escreve(g, `${Math.ceil(t)} s`, 548, 24, 26, t < 12 ? GIZ.rosa : GIZ.amarelo, 'right');
      escreve(g, `giros: ${gasto}`, 12, 24, 22, GIZ.azul, 'left');
    };
    const toca = (i: number) => {
      if (!this.resolve || !casas[i]) return;
      if (fixa(i)) return this.som('erro');
      casas[i] = gira(casas[i]);
      gasto++;
      this.som('click');
      const ok = fechado();
      pinta(ok);
      if (ok) fim(true);
    };
    this.naFolha((x, y) => {
      const [i, k] = [Math.floor((x - 280 + (larg * LADO) / 2) / LADO), Math.floor((y - 115 + (alt * LADO) / 2) / LADO)];
      if (i >= 0 && k >= 0 && i < larg && k < alt) toca(k * larg + i);
    });
    this.anda = (dt) => {
      const antes = Math.ceil(t);
      t -= dt;
      if (t <= 0) return fim(false);
      if (Math.ceil(t) !== antes) pinta();
    };
    this.pe(this.dica());
    pinta();
    this.resolve = (certo) => {
      if (!certo) return void this.anda?.(99);
      for (let i = 0; i < casas.length; i++) for (let k = 0; k < 4 && this.resolve && casas[i] !== certas[i]; k++) toca(i);
    };
  }

  /** Clube de Ciência: água e pressão na medida para chegar na nuvem. */
  private foguete(j: J<'foguete'>, fim: Fim): void {
    const g = this.g;
    let [agua, pressao, t, vidas] = [0, 0, -1, 3];
    const pinta = (alto: number | null) => {
      g.clearRect(0, 0, W, H);
      foguete(g, agua, pressao, j.alvo, alto);
      escreve(g, `tentativas: ${vidas}`, 548, 24, 22, GIZ.amarelo, 'right');
    };
    const mexe = (fn: () => void) => () => {
      if (t >= 0) return;
      fn();
      this.som('click');
      pinta(null);
      ok.disabled = !agua || !pressao;
    };
    const ok = this.principal(this.botao('Lançar!', () => {
      if (t >= 0) return;
      t = 0;
      ok.disabled = true;
      this.som('estrela');
    }));
    ok.disabled = true;
    this.q('.aula-jogo').append(
      this.botao('+ água', mexe(() => (agua = Math.min(0.99, agua + 0.11)))),
      this.botao('− água', mexe(() => (agua = Math.max(0, agua - 0.11)))),
      this.botao('Bombear', mexe(() => (pressao = Math.min(1, pressao + 0.1)))),
      this.botao('Soltar ar', mexe(() => (pressao = Math.max(0, pressao - 0.05)))),
    );
    this.anda = (dt) => {
      if (t < 0) return;
      t += dt;
      const topo = alcance(agua, pressao);
      pinta(topo * Math.sin(Math.min(1, t / 1.5) * Math.PI * 0.5));
      if (t < 2) return;
      t = -1;
      if (Math.abs(topo - j.alvo) <= 5) return fim(true);
      vidas--;
      this.som('erro');
      const muda = Math.abs(agua - 0.33) > 0.12;
      this.diz(`Subiu ${Math.round(topo)} metros. ${topo < j.alvo ? (muda ? `Tem água ${agua < 0.33 ? 'de menos' : 'demais'}: tente um terço.` : 'Bombeie mais.') : 'Passou! Solte um pouco de ar.'}`, 'errado');
      ok.disabled = false;
      if (!vidas) fim(false);
      else pinta(null);
    };
    this.pe(this.dica(), ok);
    pinta(null);
    this.resolve = (certo) => {
      const l = this.r.querySelectorAll<HTMLButtonElement>('.aula-jogo button');
      for (let i = 0; i < (certo ? 3 : 1); i++) l[0].click();
      l[2].click();
      while (certo && alcance(agua, pressao) < j.alvo - 4 && pressao < 1) l[2].click();
      if (certo && alcance(agua, pressao) > j.alvo + 5) l[3].click();
      for (let q = 0; q < 3 && this.resolve; q++) {
        ok.click();
        for (let i = 0; i < 60 && this.anda && t >= 0; i++) this.anda(0.05);
      }
    };
  }
}
