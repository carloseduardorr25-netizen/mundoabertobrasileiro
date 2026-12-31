import { GameClock } from '../core/GameClock';
import type { Dados } from '../core/Salvo';

/**
 * Modo desenvolvedor: painel com senha para testar o jogo (data, tempo, voo, colisões e veículos).
 * A senha só afasta curiosos: quem abre o código da página consegue passar.
 */
const SENHA = 'l3fh3xkjodj5';

/** Embaralha a senha para ela não ficar escrita no código. */
export function embaralha(t: string): string {
  let a = 0x9e3779b9;
  let b = 0x41c6ce57;
  for (let volta = 0; volta < 5000; volta++)
    for (let i = 0; i < t.length; i++) {
      a = Math.imul(a ^ (t.charCodeAt(i) + volta), 2654435761);
      b = Math.imul(b ^ (t.charCodeAt(i) + a), 1597334677);
      a ^= b >>> 15;
    }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
export const VELOCIDADES = [1, 10, 40, 200];

export interface AcoesDoDev {
  clock: GameClock;
  /** Muda a data e a hora (minutos desde o primeiro dia); devolve por que não deu, ou nada. */
  viaja(minutos: number): string | void;
  voa(): void;
  voando(): boolean;
  colisoes(liga: boolean): void;
  /** [modelo, nome, grupo] de cada veículo do jogo. */
  veiculos: [string, string, string][];
  /** Põe o veículo na frente do jogador (null tira); devolve por que não deu, ou nada. */
  veiculo(modelo: string | null): string | void;
  /** Dinheiro que não acaba, e nada de fome, sede, sono ou perder vida. */
  trapacas(infinito: boolean, imortal: boolean): void;
  /** [código, nome, grupo] de cada missão, ponto de volta e capítulo. */
  missoes: [string, string, string][];
  /** Joga uma missão só para testar: no fim, o jogo volta para onde estava. Devolve por que não deu, ou nada. */
  joga(qual: string): string | void;
  testando(): boolean;
  acabaTeste(): void;
  /** Texto com o lugar e o que está à frente, para mandar num relato de defeito. */
  lugar(): string;
  aviso(t: string): void;
  mudou(): void;
}

export class Dev {
  ligado = false;
  velocidade = 1;
  colisoes = false;
  infinito = false;
  imortal = false;
  /** A última missão escolhida na lista. */
  private missao = 'fuga:0';
  private root: HTMLElement;
  private chip: HTMLButtonElement;
  private leitura: HTMLElement;
  isOpen = false;

  constructor(private a: AcoesDoDev) {
    this.root = document.createElement('div');
    this.root.className = 'dev-fundo hidden';
    this.chip = document.createElement('button');
    this.chip.className = 'dev-chip hidden';
    this.chip.textContent = 'DEV';
    this.chip.setAttribute('aria-label', 'Modo desenvolvedor');
    this.chip.addEventListener('click', () => this.abre());
    this.leitura = document.createElement('button');
    this.leitura.className = 'dev-leitura hidden';
    this.leitura.addEventListener('click', () => this.copia());
    document.body.append(this.root, this.chip, this.leitura);
    // (o que se digita aqui não vale como tecla do jogo; Esc fecha)
    for (const ev of ['keydown', 'keyup'] as const)
      this.root.addEventListener(ev, (e) => {
        e.stopPropagation();
        if (ev === 'keydown' && e.code === 'Escape') this.fecha();
      });
    this.root.addEventListener('click', (e) => {
      if (e.target === this.root) this.fecha();
    });
  }

  guarda(): Dados {
    return { ligado: this.ligado, infinito: this.infinito, imortal: this.imortal };
  }
  /** Liga ou desliga (desligado, nada do modo continua valendo). */
  liga(sim: boolean, infinito = this.infinito, imortal = this.imortal): void {
    this.ligado = sim;
    this.poeTrapacas(sim && infinito, sim && imortal);
    if (!sim) {
      this.velocidade = 1;
      this.poeColisoes(false);
      this.a.veiculo(null);
      if (this.a.voando()) this.a.voa();
    }
    this.chip.classList.toggle('hidden', !sim);
    document.body.classList.toggle('dev', sim);
    this.a.mudou();
  }

  private poeTrapacas(infinito: boolean, imortal: boolean): void {
    [this.infinito, this.imortal] = [infinito, imortal];
    this.a.trapacas(infinito, imortal);
  }

  abre(): void {
    this.isOpen = true;
    this.root.classList.remove('hidden');
    if (this.ligado) this.painel();
    else this.pedeSenha();
  }
  fecha(): void {
    this.isOpen = false;
    this.root.classList.add('hidden');
    this.root.replaceChildren();
  }

  /** O que está à frente, com as colisões ligadas. */
  mostra(texto: string): void {
    if (this.leitura.textContent !== texto) this.leitura.textContent = texto;
  }

  private caixa(html: string): HTMLElement {
    this.root.innerHTML = `<div class="dev-caixa"><header><b>Modo desenvolvedor</b><button class="dev-x" aria-label="Fechar">✕</button></header>${html}</div>`;
    this.root.querySelector('.dev-x')!.addEventListener('click', () => this.fecha());
    return this.root.firstElementChild as HTMLElement;
  }

  private pedeSenha(): void {
    const c = this.caixa(`<form><p>Digite a senha para ativar.</p><input type="password" autocomplete="off" aria-label="Senha"><p class="dev-erro" role="alert"></p><button class="dev-sim">Ativar</button></form>`);
    const campo = c.querySelector('input')!;
    c.querySelector('form')!.addEventListener('submit', (e) => {
      e.preventDefault();
      if (embaralha(campo.value.trim().toLowerCase()) !== SENHA) {
        c.querySelector('.dev-erro')!.textContent = 'Senha errada.';
        campo.select();
        return;
      }
      campo.blur();
      this.liga(true);
      this.painel();
    });
    campo.focus();
  }

  private painel(): void {
    const { clock } = this.a;
    const { day, month } = clock.date();
    const hora = Math.floor(clock.hour);
    const ops = (n: number, de: number, qual: number, t: (i: number) => string) => Array.from({ length: n }, (_, i) => `<option value="${i + de}"${i + de === qual ? ' selected' : ''}>${t(i + de)}</option>`).join('');
    const escolhas = (l: [string, string, string][]) => [...new Set(l.map((v) => v[2]))].map((g) => `<optgroup label="${g}">${l.filter((v) => v[2] === g).map((v) => `<option value="${v[0]}">${v[1]}</option>`).join('')}</optgroup>`).join('');
    const c = this.caixa(`
      <section><h3>Para testar</h3><div class="dev-linha"><button class="dev-inf"></button><button class="dev-imo"></button></div>
        <p class="dev-nota">Imortal: sem fome, sede, sono nem calor, e tiro não machuca. Desligando, o seu dinheiro de antes volta.</p></section>
      <section><h3>Jogar uma missão</h3><div class="dev-linha">
          <select class="dev-missao" aria-label="Missão">${escolhas(this.a.missoes)}</select>
          <button class="dev-joga">Jogar</button><button class="dev-para">Acabar o teste</button></div>
        <p class="dev-nota">A hora, a arma e o lugar já vêm certos, sem esperar o outro dia. No fim do teste, o seu jogo volta como estava.</p></section>
      <section><h3>Data: <span class="dev-agora"></span></h3>
        <div class="dev-linha">
          <select class="dev-dia" aria-label="Dia">${ops(31, 1, day, String)}</select>
          <select class="dev-mes" aria-label="Mês">${ops(10, 3, month, (i) => MESES[i - 1])}</select>
          <select class="dev-hora" aria-label="Hora">${ops(24, 0, hora, (i) => `${String(i).padStart(2, '0')}h`)}</select>
          <button class="dev-ir">Ir para a data</button>
          <button data-soma="60">+1 hora</button><button data-soma="1440">+1 dia</button><button data-soma="10080">+7 dias</button>
        </div>
        <p class="dev-nota">Aluguel, luz e água não vencem por causa do pulo: os prazos andam junto.</p></section>
      <section><h3>Tempo</h3><div class="dev-linha">${VELOCIDADES.map((v) => `<button data-vel="${v}">${v === 1 ? 'Normal' : `${v}×`}</button>`).join('')}</div></section>
      <section><h3>Mundo</h3><div class="dev-linha"><button class="dev-voa"></button><button class="dev-col"></button><button class="dev-copia">Copiar o lugar</button></div>
        <p class="dev-nota">Colisões: vermelho é parado, azul anda, amarelo está logo à frente.</p></section>
      <section><h3>Veículo de teste</h3><div class="dev-linha">
          <select class="dev-qual" aria-label="Veículo">${escolhas(this.a.veiculos)}</select>
          <button class="dev-poe">Trazer para cá</button><button class="dev-tira">Tirar</button></div></section>
      <button class="dev-fim">Desativar o modo desenvolvedor</button>`);
    const q = <T extends HTMLElement>(s: string) => c.querySelector<T>(s)!;
    const toca = (s: string, fn: () => void) => q(s).addEventListener('click', fn);
    const pinta = () => {
      q('.dev-agora').textContent = `${clock.dateText()} · ${clock.timeText()}`;
      for (const b of c.querySelectorAll<HTMLElement>('[data-vel]')) b.classList.toggle('on', Number(b.dataset.vel) === this.velocidade);
      for (const [s, nome, liga] of [['.dev-inf', 'Dinheiro infinito', this.infinito], ['.dev-imo', 'Imortal', this.imortal]] as const) (q(s).textContent = `${nome}: ${liga ? 'ligado' : 'desligado'}`), q(s).classList.toggle('on', liga);
      q('.dev-voa').textContent = this.a.voando() ? 'Pousar' : 'Voar';
      q('.dev-col').textContent = this.colisoes ? 'Esconder colisões' : 'Ver colisões';
      q('.dev-col').classList.toggle('on', this.colisoes);
    };
    const vai = (min: number) => {
      const erro = this.a.viaja(min);
      if (erro) this.a.aviso(erro);
      const d = clock.date();
      q<HTMLSelectElement>('.dev-dia').value = String(d.day);
      q<HTMLSelectElement>('.dev-mes').value = String(d.month);
      q<HTMLSelectElement>('.dev-hora').value = String(Math.floor(clock.hour));
      pinta();
    };
    toca('.dev-ir', () => vai(GameClock.minutosDe(Number(q<HTMLSelectElement>('.dev-dia').value), Number(q<HTMLSelectElement>('.dev-mes').value)) + Number(q<HTMLSelectElement>('.dev-hora').value) * 60));
    for (const b of c.querySelectorAll<HTMLElement>('[data-soma]')) b.addEventListener('click', () => vai(clock.minutes + Number(b.dataset.soma)));
    for (const b of c.querySelectorAll<HTMLElement>('[data-vel]'))
      b.addEventListener('click', () => {
        this.velocidade = Number(b.dataset.vel);
        pinta();
      });
    toca('.dev-inf', () => (this.poeTrapacas(!this.infinito, this.imortal), pinta()));
    toca('.dev-imo', () => (this.poeTrapacas(this.infinito, !this.imortal), pinta()));
    toca('.dev-voa', () => {
      this.fecha();
      this.a.voa();
    });
    toca('.dev-col', () => {
      this.poeColisoes(!this.colisoes);
      pinta();
    });
    toca('.dev-copia', () => this.copia());
    const poe = (m: string | null) => {
      const erro = this.a.veiculo(m);
      if (erro) this.a.aviso(erro);
      else this.fecha();
    };
    toca('.dev-poe', () => poe(q<HTMLSelectElement>('.dev-qual').value));
    toca('.dev-tira', () => poe(null));
    q('.dev-para').hidden = !this.a.testando();
    q<HTMLSelectElement>('.dev-missao').value = this.missao;
    q('.dev-missao').addEventListener('change', () => (this.missao = q<HTMLSelectElement>('.dev-missao').value));
    toca('.dev-joga', () => {
      this.missao = q<HTMLSelectElement>('.dev-missao').value;
      this.fecha();
      const erro = this.a.joga(this.missao);
      if (erro) this.a.aviso(erro);
    });
    toca('.dev-para', () => {
      this.fecha();
      this.a.acabaTeste();
    });
    toca('.dev-fim', () => {
      this.liga(false);
      this.fecha();
      this.a.aviso('Modo desenvolvedor desativado.');
    });
    pinta();
  }

  private poeColisoes(sim: boolean): void {
    this.colisoes = sim;
    this.leitura.classList.toggle('hidden', !sim);
    this.a.colisoes(sim);
  }

  private copia(): void {
    const t = this.a.lugar();
    const deu = () => this.a.aviso(`Copiado: ${t}`);
    const naoDeu = () => this.a.aviso(t);
    if (navigator.clipboard) navigator.clipboard.writeText(t).then(deu, naoDeu);
    else naoDeu();
  }
}
