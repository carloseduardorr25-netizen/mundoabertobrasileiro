import * as THREE from 'three';
import type { LoopSound } from '../../core/Audio';
import type { Input } from '../../core/Input';
import { inteiro, num, type Dados } from '../../core/Salvo';
import { faltaParaFechar, quaseFechando } from '../../economy/Schedule';
import { brl } from '../../economy/Wallet';
import type { Interactable } from '../../interaction/Interaction';
import { ROUPAS, type Outfit } from '../../player/CharacterModel';
import type { Opcao } from '../../ui/Escolha';
import type { Icone } from '../../ui/icones';
import { TelaDoCaixa } from '../../ui/Mercado';
import type { BigMap } from '../../ui/BigMap';
import type { Minimap } from '../../ui/Minimap';
import { TelaDoOficio } from '../../ui/Oficios';
import { relogio } from '../../ui/Entregas';
import { CartaoDaLicao, PainelDoTurno, Placar } from '../../ui/Trabalho';
import { Fumaca } from '../../vehicles/Fumaca';
import type { Garage } from '../../vehicles/Vehicle';
import type { City } from '../../world/city/City';
import { ocupado, sorteia } from '../../world/comercio/util';
import type { Guia } from '../../world/servicos/Bicos';
import type { Servico } from '../../world/servicos/dados';
import type { CtxServico, Planta } from '../../world/servicos/Planta';
import type { Rotas } from '../entregas/Rota';
import type { Trilha } from '../entregas/Trilha';
import { Licao, type Passo } from '../Licao';
import { pagamento } from '../mercado/Caixa';
import { estrelas } from '../mercado/dados';
import { Seta } from '../Seta';
import { cargoDe, OFICIOS, TODOS, TURNO, TURNO_CURTO, type Oficio } from './dados';
import { DiaDeFabrica } from './Fabrica';
import { DiaDeFrentista } from './Frentista';
import { DiaDeMecanico } from './Mecanico';
import { DiaDeObra, Obra } from './Obra';
import { DiaDePintor } from './Pintor';
import { DiaDeTaxi, PontoDeTaxi } from './Taxi';

export interface Tarefa {
  texto: string;
  icone: Icone;
  urgente?: boolean;
  barra?: number;
  alvo?: { pos: THREE.Vector3; alto?: number; raio?: number };
}

/** Um dia de trabalho de um ofício: o que ensina, o que pede agora e o que acontece a cada quadro. */
export interface Dia {
  passos(): Passo[];
  tarefa(): Tarefa;
  update(dt: number): void;
  /** Desfaz tudo o que é do dia. */
  larga(): void;
  /** No meio de um serviço: o turno espera ele terminar. */
  readonly ocupado: boolean;
  /** Linha extra no quadro do fim (casa pronta, notas da corrida). */
  resumo?(): [string, string][];
  /** Prêmio a mais em dinheiro (centavos). */
  premio?(): number;
}

/** De onde se trabalha: o serviço da cidade, quem manda e onde ele fica. */
export interface Local {
  s: Servico | null;
  chefe: string;
  /** Onde está quem manda, agora. */
  onde: () => THREE.Vector3;
}

interface Turno {
  o: Oficio;
  l: Local;
  dia: Dia;
  nivel: number;
  passou: number;
  dura: number;
  treino: boolean;
  notas: number[];
  feitas: number;
  perdidas: number;
  gorjetas: number;
  faltou: number;
  avisou: boolean;
}

interface Carreira {
  contratado: boolean;
  xp: number;
  ultimo: number;
  turnos: number;
  aula: boolean;
  melhor: number;
}
const nova = (): Carreira => ({ contratado: false, xp: 0, ultimo: -1, turnos: 0, aula: false, melhor: 0 });

export interface MundoDosOficios {
  city: City;
  garage: Garage;
  guia: Guia;
  minimap: Minimap;
  bigMap: BigMap;
  lista: Servico[];
  rotas: Rotas;
  trilha: Trilha;
  dentro: () => Planta | null;
  outro: () => string;
}

/**
 * Os trabalhos de rua e de mão na massa: taxista, frentista, mecânico, pintor, operário e pedreiro.
 * Aqui ficam a vaga, o turno, a aula, o dinheiro e os cargos; cada ofício tem o seu `Dia`.
 */
export class EmpregoOficios {
  readonly carreiras = Object.fromEntries(TODOS.map((o) => [o, nova()])) as Record<Oficio, Carreira>;
  turno: Turno | null = null;
  licao: Licao | null = null;
  readonly tela: TelaDoOficio;
  readonly placar = new Placar();
  readonly troco: TelaDoCaixa;
  readonly obra: Obra;
  readonly ponto: PontoDeTaxi;
  private cartao: CartaoDaLicao;
  private painel = new PainelDoTurno();
  private seta = new Seta();
  private roupa: Outfit | null = null;
  private itens: Interactable[] = [];
  private cobranca: { nome: string; total: number; recebe: number; erros: number; fim: (erros: number) => void } | null = null;
  private fazendo: { t: number; de: number; texto: string; onde: THREE.Vector3; fim: () => void } | null = null;
  private volume: THREE.Object3D | null = null;
  private relogio = 0;
  private alvoT = 0;
  private sairT = 0;
  private solto = false;
  private prendeu = false;
  private xpAntes = 0;
  /** Som de coisa saindo pelo cano (gasolina, tinta, água), e a fumaça e a névoa de tinta. */
  private chiado: LoopSound;
  readonly fumaca: Fumaca;
  t = 0;

  constructor(
    readonly ctx: CtxServico,
    readonly m: MundoDosOficios,
    readonly o: { touch: boolean; input: Input; canvas: HTMLElement; extra: () => number },
  ) {
    this.cartao = new CartaoDaLicao(o.touch, () => this.licao?.pula());
    this.tela = new TelaDoOficio(o.touch);
    this.troco = new TelaDoCaixa({ toca: () => undefined, fruta: () => undefined, troco: (v) => this.daTroco(v), sai: () => undefined }, o.touch, true);
    this.seta.grupo.userData.dentro = true;
    this.chiado = ctx.audio.loop('shower', new THREE.Vector3(), 0.3, 12);
    this.chiado.gain = 0;
    this.fumaca = new Fumaca(ctx.b.scene);
    this.obra = new Obra(this);
    this.ponto = new PontoDeTaxi(this);
  }

  // ------------------------------------------------------------------ jogo salvo

  guarda(): Dados {
    return { ...Object.fromEntries(TODOS.map((o) => [o, { ...this.carreiras[o] }])), roupa: this.roupa?.name ?? '', casas: this.obra.guarda(), carro: this.ponto.guarda() } as unknown as Dados;
  }
  volta(d: Dados): void {
    this.larga();
    for (const o of TODOS) {
      const q = (d[o] ?? {}) as Dados;
      const c = this.carreiras[o];
      c.contratado = q.contratado === true;
      c.xp = inteiro(q.xp, 0, 0, 99999);
      c.ultimo = inteiro(q.ultimo, -1, -1);
      c.turnos = inteiro(q.turnos, 0, 0);
      c.aula = q.aula === true;
      c.melhor = inteiro(q.melhor, 0, 0, 3);
    }
    const r = ROUPAS.find((q) => q.name === d.roupa);
    if (r) this.ctx.player.look.setOutfit(r);
    this.obra.volta(d.casas);
    this.ponto.volta(d.carro);
  }
  /** Quem já fazia corrida por conta própria entra na cooperativa com experiência. */
  corridasAntigas(d: Dados): void {
    const n = num(d.corridas, 0, 0, 1e6);
    if (n) this.carreiras.taxi.xp = Math.max(this.carreiras.taxi.xp, Math.min(379, Math.round(n) * 12));
  }

  // ------------------------------------------------------------------ para o resto do jogo

  get escolhendo(): boolean {
    return this.tela.aberta || this.placar.aberto || this.troco.aberta;
  }
  get trabalhando(): boolean {
    return !!this.turno;
  }
  /** A aula está rolando, ou é treino: nada de pressa. */
  get aula(): boolean {
    return !!this.licao;
  }
  get nivel(): number {
    return this.turno?.nivel ?? 1;
  }
  /** Ainda aparece tudo mastigado (o troco certo, a quantidade certa)? */
  get mostra(): boolean {
    return this.aula || this.nivel < 3;
  }
  get livre(): boolean {
    return !!this.turno && !ocupado() && !this.escolhendo && !this.fazendo && !this.cobranca;
  }
  /** Que ofício este serviço da cidade oferece lá dentro. */
  private doServico(s: Servico): Oficio | null {
    return s.tipo === 'fabrica' ? 'fabrica' : s.tipo === 'oficina' ? 'mecanico' : null;
  }
  tem(s: Servico): boolean {
    return !!this.doServico(s) || s.tipo === 'material';
  }
  /** O que quem atende dentro do serviço oferece. */
  dentroDo(s: Servico, planta: Planta): Opcao[] {
    if (s.tipo === 'material') return this.obra.convite();
    const o = this.doServico(s);
    if (!o) return [];
    if (o === 'mecanico') return this.turno ? [] : [{ nome: 'Trabalhar na oficina', detalhe: 'Quem ensina o serviço é o mecânico, lá fora, na frente da porta', cor: '#ffc72e', botao: 'Entendi', faz: () => undefined }];
    return this.opcoes(o, { s, chefe: s.dono, onde: () => planta.em(2.9, 0, -6.2) });
  }

  opcoes(o: Oficio, l: Local): Opcao[] {
    const t = this.turno;
    if (t) {
      if (t.o !== o || t.l.s !== l.s) return [];
      return [
        { nome: 'O que eu faço agora?', detalhe: this.agora(), cor: '#ffc72e', botao: 'Perguntar', faz: () => this.diz(`${this.agora()}!`) },
        ...(this.licao ? [] : [{ nome: 'Encerrar o turno agora', detalhe: 'A diária fica só pelo tempo trabalhado', cor: '#d6322a', botao: 'Encerrar', faz: () => this.encerra('cedo') }]),
      ];
    }
    const def = OFICIOS[o];
    const c = this.carreiras[o];
    const n = cargoDe(o, c.xp);
    const { hud } = this.ctx;
    if (!c.contratado) return [{ nome: `${def.emprego} (vaga aberta)`, detalhe: `Diária de ${brl(def.cargos[0].diaria)} + ${brl(def.porServico)} por ${def.feitos[0].toLowerCase()}. ${def.faz}`, cor: '#ffc72e', botao: 'Quero', faz: () => this.pede(o, l) }];
    const nao = this.porque(o, l);
    const cargo = def.cargos[n - 1];
    const prox = def.cargos[n];
    return [
      { nome: `${def.emprego}: começar o turno`, detalhe: nao || `${cargo.nome} · diária de ${brl(cargo.diaria)} + ${brl(def.porServico)} por ${def.feitos[0].toLowerCase()}`, cor: nao ? '#8a8f96' : '#ffc72e', botao: nao ? 'Entendi' : 'Começar', faz: () => (nao ? hud.toast(`${l.chefe}: "${nao}"`, 5) : this.comeca(o, l, !c.aula)) },
      { nome: 'Ver a aula de novo', detalhe: nao ? 'Um treino, sem valer dinheiro' : 'Passo a passo, e depois o turno segue valendo', cor: '#3aa6a0', botao: 'Treinar', faz: () => (this.m.outro() ? hud.toast(`${l.chefe}: "${this.m.outro()}"`, 5) : this.comeca(o, l, true, !!nao)) },
      ...(prox ? [{ nome: `${cargo.nome} (nível ${n} de ${def.cargos.length})`, detalhe: `Faltam ${prox.xp - c.xp} pontos para ${prox.nome}`, cor: '#8a5a8a', botao: 'Entendi', faz: () => undefined }] : []),
    ];
  }

  /** Abre a conversa sobre o trabalho com quem está na rua. */
  conversa(o: Oficio, l: Local, titulo: string, papo: () => void): void {
    this.ctx.escolha.open(titulo, `${l.chefe}: "${sorteia(['Diz aí!', 'Aqui serviço não falta.', 'Quem trabalha direito cresce aqui.'])}"`, [...this.opcoes(o, l), { nome: 'Jogar conversa fora', detalhe: 'Uns minutos de prosa', cor: '#8a5a8a', botao: 'Prosear', faz: papo }]);
  }

  /** O que fazer agora, em poucas palavras. */
  private agora(): string {
    return this.licao?.passo?.titulo ?? this.turno?.dia.tarefa().texto ?? '';
  }

  // ------------------------------------------------------------------ contratar e começar

  private porque(o: Oficio, l: Local): string {
    const nunca = l.s && this.ctx.crime?.expulsou(l.s.id);
    if (nunca) return nunca;
    if (this.carreiras[o].ultimo === this.ctx.clock.day) return 'Por hoje tu já trabalhou. Descansa e volta amanhã!';
    return this.m.outro() || (this.duracao(l) < TURNO_CURTO ? quaseFechando(l.s!.horario!, this.ctx.clock) : '');
  }
  private duracao(l: Local): number {
    const { clock } = this.ctx;
    const horario = l.s?.horario;
    if (!horario) return TURNO;
    return Math.min(TURNO, Math.round(faltaParaFechar(horario, clock) * 60) - 15);
  }

  private pede(o: Oficio, l: Local): void {
    const naoDa = this.ctx.crime?.semEmprego(l.s ?? { id: o, x: l.onde().x, z: l.onde().z });
    if (naoDa) return this.ctx.hud.toast(`${l.chefe}: ${naoDa}`, 6);
    const def = OFICIOS[o];
    this.placar.abre(
      {
        titulo: def.emprego.toUpperCase(), estrelas: null, fala: `${l.chefe}: "${def.contrata}"`,
        linhas: [['Turno', 'Até 4 horas do jogo, uma vez por dia'], this.o.extra() ? [`Com o diploma já entra como ${def.cargos[1].nome}`, brl(def.cargos[1].diaria)] : ['Diária de novato', brl(def.cargos[0].diaria)], [`Por ${def.feitos[0].toLowerCase()}`, `+ ${brl(def.porServico)}`], [o === 'fabrica' || o === 'obra' ? 'Prêmio' : 'Gorjeta', def.gorjeta], ['O que se faz', def.faz]],
        botao: 'Aceitar o emprego',
      },
      () => {
        const c = this.carreiras[o];
        c.contratado = true;
        if (this.o.extra()) c.xp = Math.max(c.xp, def.cargos[1].xp);
        const nao = this.porque(o, l);
        if (nao) this.ctx.hud.toast(`${l.chefe}: "Contratado! ${nao}"`, 7);
        else this.comeca(o, l, true);
      },
    );
  }

  comeca(o: Oficio, l: Local, aula: boolean, treino = false): void {
    if (this.turno) return;
    const { ctx } = this;
    const def = OFICIOS[o];
    const c = this.carreiras[o];
    this.turno = { o, l, dia: null as unknown as Dia, nivel: cargoDe(o, c.xp), passou: 0, dura: treino ? TURNO : Math.max(TURNO_CURTO, this.duracao(l)), treino, notas: [], feitas: 0, perdidas: 0, gorjetas: 0, faltou: 0, avisou: false };
    const dia = o === 'taxi' ? DiaDeTaxi.novo(this) : o === 'frentista' ? DiaDeFrentista.novo(this) : o === 'mecanico' ? DiaDeMecanico.novo(this) : o === 'pintor' ? DiaDePintor.novo(this) : o === 'fabrica' ? DiaDeFabrica.novo(this) : new DiaDeObra(this);
    if (!dia) {
      this.turno = null;
      return ctx.hud.toast(`${l.chefe}: "Tá tudo parado por aqui agora. Volta daqui a pouquinho."`, 5);
    }
    this.turno.dia = dia;
    this.relogio = ctx.clock.minutes;
    this.roupa = ctx.player.look.outfit;
    ctx.player.look.setOutfit(def.roupa);
    ctx.b.scene.add(this.seta.grupo);
    ctx.audio.oneShot('click', ctx.player.position);
    if (aula) this.ensina(dia);
    else this.diz(this.novidade(o) || sorteia(def.comeca), 6);
  }

  private novidade(o: Oficio): string {
    const c = this.carreiras[o];
    const n = cargoDe(o, c.xp);
    const q = OFICIOS[o].cargos[n - 1];
    return c.turnos && n > 1 && this.xpAntes < q.xp && this.xpAntes > 0 ? `Agora tu é ${q.nome}! ${q.novidade}` : '';
  }

  private ensina(dia: Dia): void {
    let fim = 0;
    const t = this.turno!;
    const passos: Passo[] = [...dia.passos(), { titulo: 'Agora é com você!', texto: `${t.treino ? 'Treino terminado.' : 'O turno começa a valer.'} O painel no alto diz sempre o que fazer, e a seta amarela mostra onde. Se tiver dúvida, fale com quem manda.`, comeca: () => void (fim = this.t), feito: () => this.t - fim > 7 }];
    this.licao = new Licao(passos, this.cartao, (pulou) => {
      this.licao = null;
      if (t.treino) return this.encerra('treino');
      this.carreiras[t.o].aula = true;
      if (pulou) this.diz('Tá bom, já vi que tu sabe. Qualquer dúvida, fala comigo!');
    });
  }

  // ------------------------------------------------------------------ o que os ofícios usam

  diz(t: string, s = 5): void {
    this.ctx.hud.toast(`${this.turno?.l.chefe ?? 'Chefe'}: "${t}"`, s);
  }
  get tecla(): string {
    return this.o.touch ? 'toque no botão' : 'aperte E';
  }
  /** Um ponto de usar que só existe no turno. */
  poe(i: Interactable): Interactable {
    const { actions } = i;
    i.actions = () => (this.livre ? actions() : []);
    this.itens.push(i);
    return this.ctx.ix.add(i);
  }
  tira(i: Interactable): void {
    this.itens = this.itens.filter((q) => q !== i);
    this.ctx.ix.tira(i);
  }
  /** Uma coisa que leva um tempinho, sem sair do lugar. */
  faz(de: number, texto: string, fim: () => void): void {
    this.fazendo = { t: 0, de, texto, onde: this.ctx.player.position.clone(), fim };
  }
  chia(liga: boolean): void {
    this.chiado.pos.copy(this.ctx.player.position);
    this.chiado.gain = liga ? 1 : 0;
  }
  /** O que ele leva nos braços (nada = mãos livres). */
  leva(o: THREE.Object3D | null, y = 1.08, z = 0.38): void {
    this.volume?.removeFromParent();
    this.volume = o;
    this.ctx.player.carregando = !!o;
    if (!o) return;
    o.position.set(0, y, z);
    this.ctx.player.look.group.add(o);
    this.ctx.audio.oneShot('click', this.ctx.player.position);
  }
  get levando(): boolean {
    return !!this.volume;
  }

  /** Receber: às vezes certinho, às vezes tem troco. `fim` recebe quantas vezes errou. */
  cobra(nome: string, total: number, fim: (erros: number) => void): void {
    const recebe = this.aula || Math.random() < 0.65 ? pagamento(total) : total;
    if (recebe <= total) {
      this.ctx.hud.toast(`${nome}: "Tá aqui, certinho: ${brl(total)}."`, 3);
      this.ctx.audio.oneShot('moeda', this.ctx.player.position);
      return fim(0);
    }
    this.cobranca = { nome, total, recebe, erros: 0, fim };
    this.troco.abre();
    this.troco.fala(nome, sorteia(['Tem troco?', 'Tá aqui, ó.', 'Só tenho essa.']));
    this.troco.troco(total, recebe, this.mostra);
  }
  private daTroco(valor: number): void {
    const q = this.cobranca;
    if (!q || !this.turno) return;
    const certo = q.recebe - q.total;
    if (valor < certo && q.erros < 2) {
      q.erros++;
      this.ctx.audio.oneShot('erro', this.ctx.player.position);
      this.troco.fala(q.nome, `Tá faltando ${brl(certo - valor)}, viu?`);
      return;
    }
    this.turno.faltou += Math.max(0, valor - certo);
    this.cobranca = null;
    this.troco.fechaGaveta();
    this.troco.fecha();
    this.ctx.audio.oneShot('moeda', this.ctx.player.position);
    q.fim(q.erros);
  }

  /** Serviço terminado: nota de 0 a 5, gorjeta para quem mereceu e a fala da pessoa. */
  conclui(o: { nome?: string; nota: number; gorjeta?: number; fala?: string; pontos?: number }): void {
    const t = this.turno;
    if (!t) return;
    const nota = THREE.MathUtils.clamp(o.nota, 0, 5);
    for (let k = 0; k < (o.pontos ?? 1); k++) t.notas.push(nota);
    t.feitas += o.pontos ?? 1;
    const g = nota >= 4.2 ? Math.round((o.gorjeta ?? 0) / 5) * 5 : 0;
    t.gorjetas += g;
    const fala = o.fala ?? (nota >= 4.2 ? sorteia(['Eita, que capricho!', 'Ficou uma beleza!', 'Obrigado, viu? Deus te acompanhe!', 'Serviço de primeira!']) : nota >= 3 ? sorteia(['Tá bom, obrigado.', 'Valeu.', 'Demorou um tiquinho, né?']) : sorteia(['Podia ser melhor, viu?', 'Desse jeito eu não volto.', 'Vou reclamar com o teu chefe!']));
    if (o.nome) this.ctx.hud.toast(`${o.nome}: "${fala}"${g ? ` Gorjeta de ${brl(g)}!` : ''}`, 4);
    this.ctx.audio.oneShot(g ? 'moeda' : 'bip', this.ctx.player.position);
    this.ctx.needs?.add('energia', -0.6);
  }
  /** Alguém cansou de esperar, ou foi embora sem o serviço. */
  perdeu(texto: string): void {
    const t = this.turno;
    if (!t) return;
    t.perdidas++;
    t.notas.push(0.6);
    this.ctx.hud.toast(texto, 4);
    this.ctx.audio.oneShot('erro', this.ctx.player.position);
  }
  /** Ainda dá tempo de pegar mais um serviço? */
  get cabeMais(): boolean {
    const t = this.turno;
    return !!t && (this.aula || t.dura - t.passou > 14);
  }

  // ------------------------------------------------------------------ fim do turno

  encerra(como: 'fim' | 'cedo' | 'fora' | 'treino'): void {
    const t = this.turno;
    if (!t) return;
    const { ctx } = this;
    const def = OFICIOS[t.o];
    const c = this.carreiras[t.o];
    const n = def.cargos[t.nivel - 1];
    const { chefe } = t.l;
    const media = t.notas.length ? t.notas.reduce((a, b) => a + b, 0) / t.notas.length : 0;
    const est = como === 'fim' ? estrelas(media, t.feitas) : 0;
    const extras = t.dia.resumo?.() ?? [];
    const premio = t.dia.premio?.() ?? 0;
    const cortada = !!this.licao && !t.feitas;
    this.larga();
    if (como === 'treino' || cortada) {
      if (como === 'treino') ctx.hud.toast(`${chefe}: "É isso! No próximo turno vale dinheiro."`, 5);
      return;
    }
    const cinco = (v: number) => Math.round(v / 5) * 5;
    const diaria = cinco(n.diaria * Math.min(1, (como === 'fim' ? t.dura : t.passou) / TURNO));
    const porGente = t.feitas * def.porServico;
    const bonus = cinco(n.diaria * (est === 3 ? 0.3 : est === 2 ? 0.12 : 0)) + premio;
    const desconto = Math.min(diaria + porGente, t.faltou);
    const estudo = cinco((diaria + porGente + bonus) * this.o.extra());
    const total = diaria + porGente + bonus + estudo + t.gorjetas - desconto;
    const antes = c.xp;
    // (quem faz serviço curto, como na obra, ganha menos por cada um)
    const peso = { taxi: 2.4, frentista: 1.1, mecanico: 1.6, pintor: 2.2, fabrica: 1, obra: 0.55 }[t.o];
    const ganhou = Math.round(t.notas.reduce((a, b) => a + (4 + b * 2.4) * peso, 0) + est * 25);
    this.xpAntes = antes;
    c.xp += ganhou;
    c.ultimo = ctx.clock.day;
    c.turnos++;
    c.melhor = Math.max(c.melhor, est);
    ctx.wallet.earn(total);
    ctx.needs?.add('diversao', est * 4);
    if (como === 'fora') return ctx.hud.toast(`O turno terminou sem você lá. Recebeu ${brl(total)} pelo tempo trabalhado.`, 6);
    const [a, b] = [cargoDe(t.o, antes), cargoDe(t.o, c.xp)];
    const deste = def.cargos[b - 1];
    const prox = def.cargos[b];
    const fr = (xp: number) => (prox ? THREE.MathUtils.clamp((xp - deste.xp) / (prox.xp - deste.xp), 0, 1) : 1);
    ctx.audio.oneShot('estrela', ctx.player.position);
    this.placar.abre(
      {
        titulo: 'FIM DO TURNO', estrelas: est,
        fala: `${chefe}: "${como === 'cedo' ? 'Foi cedo hoje, hein?' : ['Hoje não foi teu dia. Amanhã a gente melhora.', 'Deu pro gasto. Capricha mais!', 'Bom trabalho! Tá pegando o jeito.', 'Eita, que turno! Assim tu vira chefe.'][est]}"`,
        linhas: [
          [`Diária (${n.nome})`, brl(diaria)],
          [`${def.feitos[1]}: ${t.feitas}`, `+ ${brl(porGente)}`],
          ...(t.gorjetas ? [['Gorjetas', `+ ${brl(t.gorjetas)}`] as [string, string]] : []),
          ...(bonus ? [['Prêmio', `+ ${brl(bonus)}`] as [string, string]] : []),
          ...(estudo ? [['Adicional de estudo', `+ ${brl(estudo)}`] as [string, string]] : []),
          ...(desconto ? [['Desconto (troco a mais)', `- ${brl(desconto)}`] as [string, string]] : []),
          ...extras,
          [`Capricho ${media.toFixed(1).replace('.', ',')} de 5`, t.perdidas ? `${t.perdidas} ${t.perdidas === 1 ? 'desistiu' : 'desistiram'}` : 'Ninguém desistiu'],
        ],
        total: ['Você recebeu', brl(total)],
        nivel: { nome: `${deste.nome} · nível ${b}`, de: b > a ? 0 : fr(antes), ate: fr(c.xp), falta: prox ? `+${ganhou} pontos · faltam ${prox.xp - c.xp}` : `+${ganhou} pontos`, subiu: b > a ? `Subiu de cargo! ${deste.novidade}` : undefined },
        botao: 'Receber',
      },
      () => ctx.audio.oneShot('moeda', ctx.player.position),
    );
  }

  larga(): void {
    const t = this.turno;
    this.licao?.larga();
    this.licao = null;
    this.tela.fecha();
    this.cobranca = null;
    if (this.troco.aberta) this.troco.fechaGaveta(), this.troco.fecha();
    if (!t) return;
    this.turno = null;
    this.fazendo = null;
    t.dia.larga();
    this.chia(false);
    this.leva(null);
    this.m.trilha.some();
    this.m.guia.aponta(null);
    this.seta.some();
    this.painel.mostra(null);
    for (const i of this.itens) this.ctx.ix.tira(i);
    this.itens = [];
    if (this.roupa) this.ctx.player.look.setOutfit(this.roupa);
    this.roupa = null;
  }

  /** Saiu do prédio no meio do turno (só a fábrica é lá dentro). */
  podeSair(): boolean {
    if (this.turno?.o !== 'fabrica' || this.sairT > 0) return true;
    this.sairT = 6;
    this.ctx.hud.toast('O turno ainda não acabou! Se sair agora, recebe só pelo tempo trabalhado. Use a porta de novo para confirmar.', 5);
    return false;
  }
  saiu(): void {
    if (this.turno?.o === 'fabrica') this.encerra('fora');
  }

  // ------------------------------------------------------------------ a cada quadro

  /** O mouse fica solto enquanto uma tela está aberta, e volta a olhar em volta quando ela fecha. */
  private mouse(): void {
    const quer = this.escolhendo;
    if (quer === this.solto) return;
    this.solto = quer;
    const { input } = this.o;
    if (quer) {
      this.prendeu = input.pointerLocked;
      if (document.pointerLockElement) document.exitPointerLock();
    } else if (this.prendeu && !this.o.touch) input.lockPointer(this.o.canvas);
  }

  private aponta(dt: number): void {
    if ((this.alvoT -= dt) > 0) return;
    this.alvoT = 0.2;
    const { guia } = this.m;
    const alvo = this.escolhendo ? undefined : this.turno!.dia.tarefa().alvo;
    if (!alvo) {
      guia.aponta(null);
      return this.seta.aponta(null);
    }
    const p = this.ctx.player.position;
    const longe = Math.hypot(p.x - alvo.pos.x, p.z - alvo.pos.z);
    guia.aponta(alvo.pos.clone(), alvo.raio ?? 1);
    if (longe < 26 && !alvo.raio) guia.grupo.visible = false;
    this.seta.aponta(longe < 60 ? alvo.pos : null, alvo.alto);
  }

  update(dt: number, camera: THREE.PerspectiveCamera): void {
    const { input } = this.o;
    this.mouse();
    this.sairT -= dt;
    if (this.escolhendo && (input.apertou('Enter') || input.apertou('Space'))) {
      if (this.placar.aberto) this.placar.tecla();
      else if (this.troco.aberta) this.troco.entrega();
    }
    this.tela.update(dt);
    this.fumaca.update(dt, this.ctx.clock.hour > 6 && this.ctx.clock.hour < 18 ? 1 : 0.3);
    this.ponto.update(dt);
    this.obra.update(dt);
    const t = this.turno;
    if (!t) return;
    if (this.licao && input.apertou('KeyP')) this.licao.pula();
    if (!this.turno) return;
    const { clock, player, needs } = this.ctx;
    const pulo = clock.minutes - this.relogio;
    this.relogio = clock.minutes;
    if (dt <= 0 && pulo <= 40) return;
    this.t += dt;
    if (pulo > 40 || t.passou > t.dura + 200) return this.encerra('fora');
    this.licao?.update();
    if (!this.turno) return;
    if (!this.licao) {
      t.passou += dt * 0.5;
      needs?.add('energia', (-2.2 * dt) / 120);
      // não cabe mais nada e as mãos estão livres: acabou
      if (!this.cabeMais && !t.dia.ocupado && !this.escolhendo && !this.fazendo) return this.encerra('fim');
      if (t.passou > t.dura) {
        if ((!t.dia.ocupado || t.passou > t.dura + 60) && !this.escolhendo) return this.encerra('fim');
        if (!t.avisou) (t.avisou = true), this.diz('Deu a hora! Termina esse aí e tá liberado.', 5);
      }
    }
    if (this.volume) player.speedMul *= 0.86;
    const f = this.fazendo;
    if (f) {
      f.t += dt;
      if (player.position.distanceTo(f.onde) > 1.4) this.fazendo = null;
      else if (f.t >= f.de) (this.fazendo = null), f.fim();
    }
    t.dia.update(dt);
    if (!this.turno) return;
    this.aponta(dt);
    this.seta.update(dt, camera);
    if (this.escolhendo || this.licao) return this.painel.mostra(null);
    const q = t.dia.tarefa();
    const resta = Math.max(0, t.dura - t.passou);
    const g = this.fazendo;
    this.painel.mostra({
      f: t.passou / t.dura, resta: resta ? relogio(Math.ceil(resta * 2)) : 'Fim', nota: t.notas.length ? t.notas.reduce((a, b) => a + b, 0) / t.notas.length : null, fila: 0,
      feitas: String(t.feitas), ganho: brl(t.feitas * OFICIOS[t.o].porServico + t.gorjetas), tarefa: g ? `${g.texto}...` : q.texto, icone: q.icone, urgente: !!q.urgente, barra: g ? g.t / g.de : (q.barra ?? null),
    });
  }
}
