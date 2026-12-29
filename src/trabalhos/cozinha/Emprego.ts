import * as THREE from 'three';
import type { Input } from '../../core/Input';
import { dados as comoObjeto, inteiro, type Dados } from '../../core/Salvo';
import type { Job } from '../../economy/Jobs';
import { faltaParaFechar, quaseFechando } from '../../economy/Schedule';
import { brl } from '../../economy/Wallet';
import type { Action, Interactable } from '../../interaction/Interaction';
import { ROUPAS, UNIFORME_PADARIA, type Outfit } from '../../player/CharacterModel';
import { TelaDaCozinha, Comandas } from '../../ui/Cozinha';
import type { Opcao } from '../../ui/Escolha';
import { CartaoDaLicao, PainelDoTurno, Placar } from '../../ui/Trabalho';
import type { Icone } from '../../ui/icones';
import { ocupado, sorteia } from '../../world/comercio/util';
import type { CtxServico, Planta } from '../../world/servicos/Planta';
import type { Servico } from '../../world/servicos/dados';
import { Licao, type Passo as PassoDaAula } from '../Licao';
import { Seta } from '../Seta';
import { Cliente } from './Cliente';
import type { Cozinha, Estacao, Posto } from './Lugar';
import type { Pt } from './Rede';
import {
  CALMA, CASA, CASAS, CHEIO, ESPERA, PRATOS, PRESSA, TURNO, cardapio, doFogo, estrelas, falta, movimento, naBancada, nivelDe, oPrato, quantos,
  type CasaId, type Passo,
} from './dados';
import { aula, type Fez } from './aulas';
import { pintaPrato } from './desenhos';
import { Anel, NaBrasa, bandejaDeMao, objeto } from './objetos';

/** Uma coisa na mão: pronta (`falta` vazia) ou no meio do preparo. */
interface Peca {
  id: string;
  n: number;
  falta: Passo[];
  /** De 0 a 1: como ficou. */
  q: number;
}
interface NoFogo {
  p: Peca;
  est: Estacao;
  vaga: number;
  t: number;
  brasa: NaBrasa;
  anel: Anel;
  avisou: boolean;
}
export interface Pedido {
  prato: string;
  n: number;
  tem: number;
  quem: number;
}
interface Grupo {
  id: number;
  posto: Posto;
  gente: Cliente[];
  pedidos: Pedido[];
  estado: 'chega' | 'chama' | 'espera' | 'come' | 'conta';
  /** Paciência de agora (0 a 1) e a pior que já ficou. */
  pac: number;
  pior: number;
  erros: number;
  q: number[];
  t: number;
  /** Ano de nascimento de quem parece novo demais para beber. */
  nasceu?: number;
  servido: THREE.Group;
}
interface Turno {
  passou: number;
  dura: number;
  treino: boolean;
  nivel: number;
  grupos: Grupo[];
  gente: Cliente[];
  proximo: number;
  n: number;
  notas: number[];
  atendidos: number;
  perdidos: number;
  gorjetas: number;
  desconto: number;
  estragou: number;
  bons: number;
  fez: Record<Fez, number>;
  avisos: Set<string>;
  /** Pães no cesto (padaria). */
  paes: number;
}
interface Carreira {
  contratado: boolean;
  xp: number;
  ultimo: number;
  turnos: number;
  aula: boolean;
  melhor: number;
}
interface Tarefa {
  texto: string;
  icone: Icone;
  urgente?: boolean;
  barra?: number;
  alvo?: Pt & { alto?: number };
  grupo?: Grupo;
}

const TURNO_CURTO = 100;
const LIMITE_DO_FIADO = 1500;
export const FORNADA = 40;
const NO_FOGO: Record<string, string> = { forno: 'no forno', chapa: 'na chapa', brasa: 'na brasa' };
const DO_FOGO: Record<string, string> = { forno: 'do forno', chapa: 'da chapa', brasa: 'da brasa' };
const FELIZ = ['Tá uma delícia!', 'Capricharam, hein?', 'Ligeiro e gostoso. Volto amanhã!', 'Eita, coisa boa!', 'Do jeito que eu gosto!'];

/** Os empregos de cozinha e balcão: padaria, pizzaria, restaurante e bar. */
export class EmpregoCozinha {
  readonly carreiras = Object.fromEntries(CASAS.map((c) => [c, { contratado: false, xp: 0, ultimo: -1, turnos: 0, aula: false, melhor: 0 }])) as Record<CasaId, Carreira>;
  /** As cozinhas montadas, pelo interior delas. */
  readonly cozinhas = new WeakMap<Planta, Cozinha>();
  coz: Cozinha | null = null;
  turno: Turno | null = null;
  licao: Licao | null = null;
  mao: Peca[] = [];
  fogo: NoFogo[] = [];
  readonly placar = new Placar();
  readonly tela: TelaDaCozinha;
  readonly itens: Interactable[] = [];
  private comandas = new Comandas();
  private cartao: CartaoDaLicao;
  private painel = new PainelDoTurno();
  private seta = new Seta();
  private levando = new THREE.Group();
  private sujas = new Map<Posto, THREE.Object3D>();
  private roupa: Outfit | null = null;
  private prendeu = false;
  private sairT = 0;
  private rotaT = 0;
  private chia: ReturnType<CtxServico['audio']['loop']> | null = null;

  constructor(
    private ctx: CtxServico,
    private o: { touch: boolean; input: Input; canvas: HTMLElement; extra: () => number; job: Job; outro: () => string },
  ) {
    this.tela = new TelaDaCozinha(o.touch);
    this.cartao = new CartaoDaLicao(o.touch, () => this.licao?.pula());
    this.levando.name = 'na mão';
  }

  // ------------------------------------------------------------------ guardar

  guarda(): Dados {
    return { ...Object.fromEntries(CASAS.map((c) => [c, { ...this.carreiras[c] }])), roupa: this.roupa?.name ?? '' };
  }
  volta(d: Dados): void {
    this.larga();
    this.coz = null;
    for (const c of CASAS) {
      const q = comoObjeto(d[c]);
      Object.assign(this.carreiras[c], { contratado: q.contratado === true, xp: inteiro(q.xp, 0, 0, 99999), ultimo: inteiro(q.ultimo, -1, -1), turnos: inteiro(q.turnos, 0, 0), aula: q.aula === true, melhor: inteiro(q.melhor, 0, 0, 3) });
    }
    const r = ROUPAS.find((q) => q.name === d.roupa);
    if (r) this.ctx.player.look.setOutfit(r);
  }

  get trabalhando(): boolean {
    return !!this.turno;
  }
  /** Está com uma tela do trabalho aberta (o mouse fica solto e o personagem parado)? */
  get escolhendo(): boolean {
    return this.placar.aberto || this.tela.aberta;
  }
  private get quem(): string {
    return this.coz?.chefe ?? 'Chefe';
  }
  private diz(t: string, s = 5): void {
    this.ctx.hud.toast(`${this.quem}: "${t}"`, s);
  }
  private som(s: Parameters<CtxServico['audio']['oneShot']>[0]): void {
    this.ctx.audio.oneShot(s, this.ctx.player.position);
  }
  private abreMouse(): void {
    this.prendeu ||= this.o.input.pointerLocked;
    if (document.pointerLockElement) document.exitPointerLock();
  }
  private fechaMouse(): void {
    if (this.prendeu && !this.o.touch && !this.escolhendo) this.o.input.lockPointer(this.o.canvas);
    this.prendeu = false;
  }

  // ------------------------------------------------------------------ contratar

  liga(p: Planta, c: Cozinha): void {
    this.cozinhas.set(p, c);
  }
  tem(p: Planta): boolean {
    return this.cozinhas.has(p);
  }

  /** Quantos minutos do jogo cabem até fechar (no máximo um turno inteiro). */
  private duracao(s: Servico): number {
    const { clock } = this.ctx;
    if (!s.horario) return TURNO;
    return Math.min(TURNO, Math.round(faltaParaFechar(s.horario, clock) * 60) - 20);
  }
  /** Quem terminou os estudos já entra um cargo acima. */
  comDiploma(casa: CasaId): string {
    const c = this.carreiras[casa];
    const n = CASA[casa].niveis[1];
    if (!this.o.extra() || c.xp >= n.xp) return '';
    c.xp = n.xp;
    return n.nome;
  }
  private porque(casa: CasaId, s: Servico): string {
    const nunca = this.ctx.crime?.expulsou(s.id);
    if (nunca) return nunca;
    if (this.carreiras[casa].ultimo === this.ctx.clock.day) return 'Por hoje tu já trabalhou aqui. Descansa e volta amanhã!';
    return this.o.outro() || (this.duracao(s) < TURNO_CURTO ? quaseFechando(s.horario!, this.ctx.clock) : '');
  }

  /** Por que não dá para começar outro trabalho agora (vazio: dá). */
  impede(): string {
    return this.trabalhando ? 'Termine primeiro o turno que você já começou.' : this.o.outro();
  }

  /** O que o dono oferece na conversa. */
  opcoes(p: Planta): Opcao[] {
    const coz = this.cozinhas.get(p);
    if (!coz || this.turno) return [];
    const { casa } = coz;
    const def = CASA[casa];
    const c = this.carreiras[casa];
    if (!c.contratado) return [{ nome: `${def.cargo} (vaga aberta)`, detalhe: `Diária de ${brl(def.niveis[0].diaria)} + ${brl(def.porFregues)} por freguês. ${def.oque}`, cor: '#ffc72e', botao: 'Quero', faz: () => this.pede(p, coz) }];
    const n = nivelDe(c.xp);
    const nivel = def.niveis[n - 1];
    const prox = def.niveis[n];
    const nao = this.porque(casa, p.s);
    const outro = this.o.outro();
    return [
      { nome: 'Começar o turno', detalhe: nao || `${nivel.nome} · diária de ${brl(nivel.diaria)} + ${brl(def.porFregues)} por freguês`, cor: nao ? '#8a8f96' : '#ffc72e', botao: nao ? 'Entendi' : 'Começar', faz: () => (nao ? this.ctx.hud.toast(`${coz.chefe}: "${nao}"`, 5) : this.comeca(coz, !c.aula, false, this.duracao(p.s))) },
      { nome: 'Ver a aula de novo', detalhe: nao ? 'Um treino, sem valer dinheiro' : 'Passo a passo, e depois o turno segue valendo', cor: '#3aa6a0', botao: 'Treinar', faz: () => (outro ? this.ctx.hud.toast(`${coz.chefe}: "${outro}"`, 5) : this.comeca(coz, true, !!nao, this.duracao(p.s))) },
      { nome: `${nivel.nome} (nível ${n} de ${def.niveis.length})`, detalhe: prox ? `Faltam ${prox.xp - c.xp} pontos para ${prox.nome}` : 'O cargo mais alto da casa', cor: '#8a5a8a', botao: 'Entendi', faz: () => undefined },
    ];
  }

  private pede(p: Planta, coz: Cozinha): void {
    const naoDa = this.ctx.crime?.semEmprego(p.s);
    if (naoDa) return this.ctx.hud.toast(`${coz.chefe}: ${naoDa}`, 6);
    const def = CASA[coz.casa];
    this.coz = coz;
    this.abreMouse();
    this.placar.abre(
      {
        titulo: `EMPREGO: ${def.cargo.toUpperCase()}`,
        estrelas: null,
        fala: `${coz.chefe}: "${def.convite}"`,
        linhas: [['Turno', 'Até 4 horas do jogo, uma vez por dia'], this.o.extra() ? [`Com o diploma já entra como ${def.niveis[1].nome}`, brl(def.niveis[1].diaria)] : ['Diária de novato', brl(def.niveis[0].diaria)], ['Por freguês atendido', `+ ${brl(def.porFregues)}`], ['O que se faz', def.oque]],
        botao: 'Aceitar o emprego',
      },
      () => {
        this.carreiras[coz.casa].contratado = true;
        this.comDiploma(coz.casa);
        this.fechaMouse();
        const nao = this.porque(coz.casa, p.s);
        if (nao) this.diz(`Contratado! ${nao}`, 7);
        else this.comeca(coz, true, false, this.duracao(p.s));
      },
    );
  }

  // ------------------------------------------------------------------ o turno

  comeca(coz: Cozinha, comAula: boolean, treino = false, dura = TURNO): void {
    if (this.turno) return;
    const { player, audio } = this.ctx;
    this.coz = coz;
    const { casa } = coz;
    const def = CASA[casa];
    const c = this.carreiras[casa];
    const t: Turno = (this.turno = {
      passou: 0, dura, treino, nivel: nivelDe(c.xp), grupos: [], gente: [], proximo: 1.5, n: 0, notas: [], atendidos: 0, perdidos: 0, gorjetas: 0, desconto: 0, estragou: 0, bons: 0,
      fez: { chega: 0, anota: 0, pega: 0, enche: 0, monta: 0, fogo: 0, tira: 0, corta: 0, serve: 0, conta: 0, limpa: 0 }, avisos: new Set(), paes: FORNADA,
    });
    if (casa === 'padaria') (t.atendidos = this.o.job.served), (t.perdidos = this.o.job.lost);
    this.roupa = player.look.outfit;
    player.look.setOutfit(casa === 'padaria' ? UNIFORME_PADARIA : { name: `Uniforme (${casa})`, ...def.farda, shorts: '#2a2a2e', sandal: '#1d1d1d', estampa: 'avental', touca: casa === 'restaurante', calca: true });
    player.look.group.add(this.levando);
    coz.lugar.raiz.add(this.seta.grupo);
    this.pontos(coz);
    coz.poe(this.itens);
    const quente = coz.estacoes.find((e) => e.tipo === 'fogo');
    if (quente) {
      const onde = coz.lugar.em(quente.x, quente.y, quente.z);
      this.chia ??= audio.loop('flame', onde, 0.16, 6);
      this.chia.pos.copy(onde);
    }
    audio.oneShot('click', player.position);
    if (comAula) this.ensina(coz);
    else if (!t.atendidos) {
      const nivel = def.niveis[t.nivel - 1];
      const novo = c.turnos && t.nivel > 1 && this.xpAntes[casa] !== undefined && this.xpAntes[casa]! < nivel.xp;
      this.diz(novo ? `Agora tu é ${nivel.nome}! ${nivel.novidade}` : sorteia(['Bom turno! As comandas ficam aí do lado.', 'Capricha que hoje vai ter movimento!', 'Olho no fogo e olho no salão!']), 6);
    }
  }
  private xpAntes: Partial<Record<CasaId, number>> = {};

  private ensina(coz: Cozinha): void {
    const t = this.turno!;
    const passos: PassoDaAula[] = aula(coz.casa, {
      fez: t.fez,
      tecla: this.o.touch ? 'toque no botão' : 'aperte E',
      alvo: () => {
        const a = this.tarefa().alvo;
        return a ? { pos: coz.lugar.em(a.x, 0, a.z), alto: a.alto } : null;
      },
      chega: (pedidos, balcao, n) => void this.chega(pedidos, coz.postos.find((p) => p.balcao === balcao && this.livre(p)) ?? coz.postos.find((p) => this.livre(p))!, n),
      mesa: () => t.grupos.filter((g) => !g.posto.balcao).pop()?.posto.nome.toLowerCase() ?? 'mesa',
      texto: () => this.tarefa().texto,
      paes: (n) => void (t.paes = n),
      treino: t.treino,
    });
    this.licao = new Licao(passos, this.cartao, (pulou) => {
      this.licao = null;
      this.seta.aponta(null);
      if (t.treino) return this.encerra('treino');
      this.carreiras[coz.casa].aula = true;
      t.proximo = 3;
      if (pulou) this.diz('Tá bom, já vi que tu sabe. Qualquer dúvida, fala comigo!');
    });
  }

  private acabou(t: Turno): boolean {
    return t.passou >= t.dura && !t.grupos.length;
  }

  /** Quer sair pela porta da rua: com turno aberto, avisa uma vez antes. */
  podeSair(): boolean {
    if (!this.turno || this.sairT > 0) return true;
    this.sairT = 6;
    this.ctx.hud.toast('O turno ainda não acabou! Se sair agora, recebe só pelo tempo trabalhado. Use a porta de novo para confirmar.', 5);
    return false;
  }
  saiu(): void {
    if (this.turno) this.encerra('fora');
    this.coz = null;
  }

  encerra(como: 'fim' | 'cedo' | 'fora' | 'treino'): void {
    const t = this.turno;
    const coz = this.coz;
    if (!t || !coz) return;
    const { ctx } = this;
    const { casa } = coz;
    const def = CASA[casa];
    const c = this.carreiras[casa];
    const media = t.notas.length ? t.notas.reduce((a, b) => a + b, 0) / t.notas.length : 0;
    const n = def.niveis[t.nivel - 1];
    let fez = Math.min(1, t.passou / TURNO);
    const est = como === 'fim' ? estrelas(media, t.atendidos) : 0;
    const soAula = !!this.licao && !t.passou;
    this.larga();
    if (como === 'treino') return this.diz('É isso! Amanhã tem turno valendo dinheiro.');
    if (casa === 'padaria') {
      // a padaria tem horário, falta e advertência: quem conta o tempo é o emprego dela
      const { job } = this.o;
      job.served = t.atendidos;
      job.lost = t.perdidos;
      fez = Math.min(1, job.finish(ctx.clock).minutes / TURNO);
    } else if (soAula) return;
    const r5 = (v: number) => Math.round(v / 5) * 5;
    const diaria = r5(n.diaria * fez);
    const bonus = est === 3 ? r5(n.diaria * 0.3) : est === 2 ? r5(n.diaria * 0.12) : 0;
    const porGente = t.atendidos * def.porFregues;
    const desconto = Math.min(diaria + porGente, r5(t.desconto));
    const estudo = r5((diaria + porGente + bonus) * this.o.extra());
    const total = diaria + porGente + bonus + estudo + t.gorjetas - desconto;
    const antes = c.xp;
    const ganhou = Math.round(t.atendidos * 6 + t.bons * 3 + est * 25);
    this.xpAntes[casa] = antes;
    c.xp += ganhou;
    c.ultimo = ctx.clock.day;
    c.turnos++;
    c.melhor = Math.max(c.melhor, est);
    ctx.wallet.earn(total);
    ctx.needs?.add('diversao', est * 4);
    if (como === 'fora') return ctx.hud.toast(`Você saiu no meio do turno. Recebeu ${brl(total)} pelo tempo trabalhado.`, 6);
    const [a, b] = [nivelDe(antes), nivelDe(c.xp)];
    const deste = def.niveis[b - 1];
    const prox = def.niveis[b];
    const f = (xp: number) => (prox ? THREE.MathUtils.clamp((xp - deste.xp) / (prox.xp - deste.xp), 0, 1) : 1);
    this.abreMouse();
    this.som('estrela');
    this.placar.abre(
      {
        titulo: 'FIM DO TURNO',
        estrelas: est,
        fala: `${coz.chefe}: "${como === 'cedo' ? 'Foi cedo hoje, hein?' : ['Hoje foi difícil. Amanhã a gente melhora.', 'Deu pro gasto. Cuidado com a demora!', 'Bom trabalho! O povo saiu satisfeito.', 'Eita, que turno! Tão elogiando até na rua.'][est]}"`,
        linhas: [
          [`Diária (${n.nome})`, brl(diaria)],
          [`Fregueses atendidos: ${t.atendidos}`, `+ ${brl(porGente)}`],
          ...(t.gorjetas ? [['Gorjetas', `+ ${brl(t.gorjetas)}`] as [string, string]] : []),
          ...(bonus ? [['Prêmio pelas estrelas', `+ ${brl(bonus)}`] as [string, string]] : []),
          ...(estudo ? [['Adicional de estudo', `+ ${brl(estudo)}`] as [string, string]] : []),
          ...(desconto ? [['Desconto (contas erradas e multas)', `- ${brl(desconto)}`] as [string, string]] : []),
          [`Satisfação ${media.toFixed(1).replace('.', ',')} de 5 · foram embora: ${t.perdidos}`, t.estragou ? `${t.estragou} no lixo` : 'nada no lixo'],
        ],
        total: ['Você recebeu', brl(total)],
        nivel: { nome: `${deste.nome} · nível ${b}`, de: b > a ? 0 : f(antes), ate: f(c.xp), falta: prox ? `+${ganhou} pontos · faltam ${prox.xp - c.xp}` : `+${ganhou} pontos`, subiu: b > a ? `Subiu de cargo! ${deste.novidade}` : undefined },
        botao: 'Receber',
      },
      () => {
        this.fechaMouse();
        this.som('moeda');
      },
    );
  }

  /** Desfaz tudo que é do turno, na hora. */
  larga(): void {
    const t = this.turno;
    this.licao?.larga();
    this.licao = null;
    if (!t) return;
    this.turno = null;
    this.tela.fecha();
    this.mao = [];
    this.pintaMao();
    this.levando.removeFromParent();
    for (const f of this.fogo) (f.brasa.descarta(), f.anel.descarta());
    this.fogo = [];
    for (const g of t.grupos) g.servido.removeFromParent();
    for (const c of t.gente) c.descarta();
    for (const m of this.sujas.values()) m.removeFromParent();
    this.sujas.clear();
    if (this.chia) this.ctx.audio.setOn(this.chia, false);
    this.seta.some();
    this.painel.mostra(null);
    this.comandas.mostra(null);
    this.coz?.tira(this.itens);
    this.itens.length = 0;
    if (this.roupa) this.ctx.player.look.setOutfit(this.roupa);
    this.roupa = null;
  }

  // ------------------------------------------------------------------ contas do que falta

  private naMao(id: string): number {
    return this.mao.reduce((n, p) => n + (p.id === id && !p.falta.length ? p.n : 0), 0);
  }
  private get carga(): number {
    return this.mao.reduce((n, p) => n + p.n, 0);
  }
  private get cabe(): number {
    return CASA[this.coz!.casa].mao[this.turno!.nivel - 1] - this.carga;
  }
  /** Quantos deste prato as comandas ainda pedem. */
  precisa(id: string): number {
    return this.turno!.grupos.reduce((n, g) => n + (g.estado === 'espera' ? g.pedidos.reduce((m, p) => m + (p.prato === id ? p.n - p.tem : 0), 0) : 0), 0);
  }
  /** Quantas comandas usam esta carne. */
  private precisaDaCarne(id: string): number {
    return Object.values(PRATOS).reduce((n, p) => n + (p.usa === id ? this.precisa(p.id) : 0), 0);
  }
  private serve(p: Peca): boolean {
    return PRATOS[p.id].meio ? this.precisaDaCarne(p.id) > 0 : this.precisa(p.id) > 0;
  }
  /** O que ainda ninguém começou a fazer, na ordem das comandas. */
  private porFazer(): { id: string; g: Grupo; n: number }[] {
    const tenho = new Map<string, number>();
    for (const p of [...this.mao, ...this.fogo.map((f) => f.p)]) tenho.set(p.id, (tenho.get(p.id) ?? 0) + p.n);
    const l: { id: string; g: Grupo; n: number }[] = [];
    for (const g of this.turno!.grupos) {
      if (g.estado !== 'espera') continue;
      for (const p of g.pedidos) {
        const quero = p.n - p.tem;
        const ja = Math.min(quero, tenho.get(p.prato) ?? 0);
        if (ja) tenho.set(p.prato, tenho.get(p.prato)! - ja);
        if (quero > ja) l.push({ id: p.prato, g, n: quero - ja });
      }
    }
    return l;
  }
  private est(tipo: Estacao['tipo'], ok: (e: Estacao) => boolean = () => true): Estacao | undefined {
    return this.coz!.estacoes.find((e) => e.tipo === tipo && ok(e));
  }

  private jogador(): Pt {
    return this.coz!.lugar.de(this.ctx.player.feet());
  }

  /** O próximo passo: é o que a aula, a seta e o painel mostram. */
  tarefa(): Tarefa {
    const t = this.turno!;
    const coz = this.coz!;
    const em = (e: Estacao | undefined, alto?: number) => (e ? { ...e.de, alto } : undefined);
    if (this.acabou(t)) return { texto: coz.fim.texto, icone: 'relogio', alvo: coz.fim };
    // passando do ponto não espera nada
    const quente = this.fogo.filter((f) => f.t >= PRATOS[f.p.id].tempo!).sort((a, b) => b.t - a.t)[0];
    if (quente && (this.cabe > 0 || quente.p.id === 'fornada')) {
      const p = PRATOS[quente.p.id];
      return { texto: `Tire ${oPrato(p.id)} ${DO_FOGO[p.fogo!]}!`, icone: 'fogo', urgente: true, barra: Math.max(0, 1 - (quente.t - p.tempo!) / (p.janela! * 2.2)), alvo: em(quente.est) };
    }
    // o que está na mão e já tem dono
    const quer = t.grupos.filter((g) => g.estado === 'espera' && g.pedidos.some((p) => p.tem < p.n && this.naMao(p.prato)));
    const completa = quer.find((g) => g.pedidos.every((p) => p.tem >= p.n || this.naMao(p.prato) >= p.n - p.tem));
    const leva = (g: Grupo): Tarefa => ({ texto: `Sirva: ${g.posto.nome.toLowerCase()}`, icone: 'comer', urgente: g.pac < 0.35, barra: g.pac, alvo: { ...g.posto.de, alto: 2.4 }, grupo: g });
    if (completa) return leva(completa);
    const meio = this.mao.find((p) => p.falta.length && this.serve(p));
    if (meio) {
      const passo = meio.falta[0];
      if (passo === 'corta') return { texto: 'Corte a pizza na tábua', icone: 'comer', alvo: em(this.est('corta')) };
      const e = this.est('fogo', (q) => q.fogo === PRATOS[meio.id].fogo);
      return this.vagaLivre(e!) >= 0 ? { texto: `Ponha ${oPrato(meio.id)} ${NO_FOGO[e!.fogo!]}`, icone: 'fogo', alvo: em(e) } : { texto: 'Espere uma vaga no fogo', icone: 'relogio', alvo: em(e) };
    }
    const carne = this.mao.find((p) => PRATOS[p.id].meio && !p.falta.length && this.serve(p));
    if (carne) return { texto: `Monte o prato com ${oPrato(carne.id)}`, icone: 'comer', alvo: em(this.est('monta')) };
    const sobra = this.mao.find((p) => !this.serve(p));
    if (sobra && this.cabe <= 0) return { texto: `Ninguém pediu ${oPrato(sobra.id)}: devolva ou jogue fora`, icone: 'lixo', alvo: em(this.est('lixo')) };
    // quem está chamando no salão
    const chama = t.grupos.filter((g) => g.estado === 'chama' || g.estado === 'conta').sort((a, b) => a.pac - b.pac)[0];
    const fazer = this.porFazer();
    const pior = fazer.length ? Math.min(...fazer.map((f) => f.g.pac)) : 1;
    if (chama && (chama.pac < pior || chama.pac < 0.55 || !fazer.length)) {
      return { texto: `${chama.estado === 'chama' ? 'Anote o pedido' : 'Leve a conta'}: ${chama.posto.nome.toLowerCase()}`, icone: chama.estado === 'chama' ? 'falar' : 'dinheiro', urgente: chama.pac < 0.35, barra: chama.pac, alvo: { ...chama.posto.de, alto: 2.4 }, grupo: chama };
    }
    const semPao = coz.casa === 'padaria' && t.paes < Math.max(12, this.precisa('pao')) && !this.fogo.some((f) => f.p.id === 'fornada');
    for (const { id, g, n } of fazer) {
      const p = PRATOS[id];
      if (id === 'pao' && t.paes < n) continue;
      const barra = g.pac;
      const base = { urgente: g.pac < 0.35, barra, grupo: g };
      if (this.cabe <= 0) break;
      if (p.faz !== 'prepara') return { ...base, texto: `Pegue ${quantos(id, n)}`, icone: p.faz === 'enche' ? 'beber' : 'mao', alvo: em(this.est(p.faz, (e) => e.da!.includes(id))) };
      if (p.usa) {
        // (a carne desta comanda já está no fogo?)
        if (this.fogo.some((f) => f.p.id === p.usa) || this.naMao(p.usa)) continue;
        const e = this.est('fogo', (q) => q.fogo === PRATOS[p.usa!].fogo)!;
        if (this.vagaLivre(e) >= 0) return { ...base, texto: `Ponha ${oPrato(p.usa)} ${NO_FOGO[e.fogo!]}`, icone: 'fogo', alvo: em(e) };
        continue;
      }
      if (p.abre || p.monta) return { ...base, texto: `Prepare ${oPrato(id)}`, icone: 'comer', alvo: em(this.est('monta')) };
      const e = this.est('fogo', (q) => q.fogo === p.fogo)!;
      if (this.vagaLivre(e) >= 0) return { ...base, texto: `Ponha ${oPrato(id)} ${NO_FOGO[e.fogo!]}`, icone: 'fogo', alvo: em(e) };
    }
    if (quer.length) return leva(quer[0]);
    if (chama) return { texto: `${chama.estado === 'chama' ? 'Anote o pedido' : 'Leve a conta'}: ${chama.posto.nome.toLowerCase()}`, icone: 'falar', barra: chama.pac, alvo: { ...chama.posto.de, alto: 2.4 }, grupo: chama };
    if (semPao) return { texto: 'O pão está acabando: ponha uma fornada no forno', icone: 'fogo', alvo: em(this.est('fogo', (e) => e.fogo === 'forno')) };
    const suja = [...this.sujas.keys()][0];
    if (suja) return { texto: `Limpe a ${suja.nome.toLowerCase()}`, icone: 'limpar', alvo: suja.de };
    if (this.fogo.length) return { texto: 'Fique de olho no fogo: tire no verde', icone: 'relogio', alvo: em(this.fogo[0].est) };
    return { texto: 'Tudo em ordem. Logo chega mais gente!', icone: 'rir' };
  }

  // ------------------------------------------------------------------ na mão

  private pintaMao(): void {
    this.levando.clear();
    const { player } = this.ctx;
    player.carregando = this.mao.length > 0;
    const l = this.mao.flatMap((p) => Array.from({ length: PRATOS[p.id].corpo === 'pao' ? 1 : Math.min(p.n, 4) }, () => p.id)).slice(0, 5);
    if (!l.length) return;
    const base = 0.96;
    if (l.length > 1 || PRATOS[l[0]].corpo !== 'pizza') {
      const b = bandejaDeMao();
      b.position.set(0, base, 0.4);
      this.levando.add(b);
    }
    const lugares = [[[0, 0]], [[-0.11, 0], [0.12, 0]], [[-0.12, 0.05], [0.12, 0.05], [0, -0.11]]][Math.min(2, l.length - 1)];
    let pizzas = 0;
    l.forEach((id, i) => {
      const o = objeto(id);
      if (PRATOS[id].corpo === 'pizza') o.position.set(0, base + 0.016 + pizzas++ * 0.05, 0.42);
      else {
        const [x, z] = lugares[i % lugares.length];
        o.position.set(x, base + 0.016 + (i >= 3 ? 0.05 : 0) + pizzas * 0.05, 0.4 + z);
      }
      this.levando.add(o);
    });
  }
  private ganha(p: Peca): void {
    const ja = this.mao.find((q) => q.id === p.id && !q.falta.length && !p.falta.length);
    if (ja) {
      ja.q = (ja.q * ja.n + p.q * p.n) / (ja.n + p.n);
      ja.n += p.n;
    } else this.mao.push(p);
    this.pintaMao();
  }
  private perde(p: Peca, n = p.n): void {
    p.n -= n;
    if (p.n <= 0) this.mao.splice(this.mao.indexOf(p), 1);
    this.pintaMao();
  }
  private cheia(): boolean {
    if (this.cabe > 0) return false;
    this.ctx.hud.toast('Mão cheia! Sirva, devolva ou jogue fora alguma coisa.', 3);
    this.som('erro');
    return true;
  }

  // ------------------------------------------------------------------ as estações

  private pontos(coz: Cozinha): void {
    const { lugar } = coz;
    const livre = () => !!this.turno && !ocupado() && !this.escolhendo;
    const ponto = (name: string, x: number, y: number, z: number, radius: number, faz: () => Action[]) => void this.itens.push({ name, pos: lugar.em(x, y, z), radius, actions: () => (livre() ? faz() : []) });
    for (const e of coz.estacoes) ponto(e.nome, e.x, e.y, e.z, e.raio, () => this.acoes(e));
    for (const p of coz.postos) ponto(p.nome, p.x, p.y, p.z, p.raio, () => this.noPosto(p));
    ponto(coz.chefe, coz.chefeEm.x, 1.3, coz.chefeEm.z, 1.5, () => {
      const t = this.turno!;
      if (this.acabou(t) && coz.casa !== 'padaria') return [{ label: 'Encerrar o turno', run: () => this.encerra('fim') }];
      const l: Action[] = [{ label: 'O que eu faço agora?', run: () => this.diz(this.licao?.passo ? `${this.licao.passo.titulo}. Olha o cartão amarelo!` : `${this.tarefa().texto}.`) }];
      if (this.licao) return l;
      if (coz.casa !== 'padaria') l.push({ label: 'Sair mais cedo', run: () => this.maisCedo() });
      else if (!this.acabou(t)) l.push({ label: 'Me ensina de novo', run: () => (t.grupos.length ? this.diz('Atende esse povo primeiro, que eu te mostro com calma.') : this.ensina(coz)) });
      return l;
    });
    if (coz.casa === 'padaria') ponto('Relógio de ponto', coz.fim.x, 1.45, coz.fim.z, 1.2, () => (this.o.job.shiftOver(this.ctx.clock) ? [{ label: 'Bater o ponto (saída)', run: () => this.encerra('fim') }] : [{ label: 'Sair mais cedo', run: () => this.maisCedo() }]));
  }
  private maisCedo(): void {
    const aviso = this.coz!.casa === 'padaria' ? 'Sair antes da hora dá advertência, viu?' : 'Já vai? A diária fica só pelo tempo trabalhado.';
    this.ctx.escolha.open('Sair mais cedo?', `${this.quem}: "${aviso}"`, [{ nome: 'Encerrar o turno agora', cor: '#d6322a', botao: 'Encerrar', faz: () => this.encerra('cedo') }]);
  }

  private vagas(e: Estacao): number {
    return e.fogo === 'forno' && this.coz!.casa === 'padaria' ? 1 : Math.min(e.vagas!.length, CASA[this.coz!.casa].vagas[this.turno!.nivel - 1]);
  }
  private vagaLivre(e: Estacao): number {
    for (let k = 0; k < this.vagas(e); k++) if (!this.fogo.some((f) => f.est === e && f.vaga === k)) return k;
    return -1;
  }

  acoes(e: Estacao): Action[] {
    const t = this.turno!;
    const { casa } = this.coz!;
    if (e.tipo === 'lixo') return this.mao.length ? [{ label: 'Jogar fora o que está na mão', run: () => this.joga() }] : [];
    if (e.tipo === 'corta') {
      const p = this.mao.find((q) => q.falta[0] === 'corta');
      return p ? [{ label: 'Cortar a pizza', run: () => this.corta(p) }] : [];
    }
    if (e.tipo === 'pega' || e.tipo === 'enche') {
      const l = e.da!.filter((id) => PRATOS[id].nivel <= t.nivel).sort((a, b) => this.precisa(b) - this.naMao(b) - this.precisa(a) + this.naMao(a));
      const out: Action[] = [];
      for (const id of l) {
        const tenho = this.naMao(id);
        if (id === 'pao') {
          const n = Math.max(0, (t.grupos.find((g) => g.estado === 'espera' && g.pedidos.some((p) => p.prato === 'pao' && p.tem < p.n))?.pedidos.find((p) => p.prato === 'pao')?.n ?? 0) - tenho);
          if (n > 0) out.push({ label: `Pegar ${quantos('pao', n)} (cesto: ${t.paes})`, run: () => this.pegaPao(n) });
          else out.push({ label: `Pegar 1 pão (cesto: ${t.paes})`, run: () => this.pegaPao(1) });
        } else if (e.tipo === 'enche') out.push({ label: `Tirar ${PRATOS[id].curto}`, run: () => this.enche(id) });
        else out.push({ label: `Pegar ${PRATOS[id].curto}`, run: () => (e.aoUsar?.(), this.pega(id)) });
        if (tenho > this.precisa(id)) out.splice(1, 0, { label: `Devolver ${PRATOS[id].curto}`, run: () => this.devolve(id) });
      }
      return out.slice(0, 2);
    }
    if (e.tipo === 'monta') {
      const l = cardapio(casa, t.nivel).filter((p) => p.monta);
      if (!l.length) return [];
      return [{ label: { pizzaria: 'Fazer uma pizza', restaurante: 'Montar o prato', bar: 'Preparar um drinque', padaria: 'Montar um lanche' }[casa], run: () => this.monta() }];
    }
    // fogo
    const out: Action[] = [];
    const daqui = this.fogo.filter((f) => f.est === e).sort((a, b) => b.t / PRATOS[b.p.id].tempo! - a.t / PRATOS[a.p.id].tempo!);
    const p = this.mao.find((q) => q.falta[0] === 'fogo' && PRATOS[q.id].fogo === e.fogo);
    const vaga = this.vagaLivre(e);
    const pronto = daqui[0] && daqui[0].t >= PRATOS[daqui[0].p.id].tempo! ? daqui[0] : null;
    if (pronto) {
      const q = PRATOS[pronto.p.id];
      const queimou = pronto.t > q.tempo! + q.janela! * 2.2;
      out.push({ label: queimou ? 'Limpar o que queimou' : `Tirar ${oPrato(q.id)}`, run: () => this.tiraDoFogo(pronto) });
    }
    if (p) out.push(vaga >= 0 ? { label: `Pôr ${NO_FOGO[e.fogo!]}`, run: () => this.poeNoFogo(p, e) } : { label: 'Fogo cheio: espere', run: () => undefined });
    else {
      const l = doFogo(casa, t.nivel).filter((q) => q.fogo === e.fogo);
      if (l.length && vaga >= 0) out.push({ label: l.length === 1 ? (l[0].id === 'fornada' ? 'Pôr uma fornada' : `Assar ${PRATOS[l[0].id].curto}`) : `Pôr ${NO_FOGO[e.fogo!]}`, run: () => this.comecaNoFogo(e, l.map((q) => q.id)) });
    }
    if (!out.length && daqui.length) out.push({ label: `Assando... ${Math.max(1, Math.ceil(PRATOS[daqui[0].p.id].tempo! - daqui[0].t))} s`, run: () => this.ctx.hud.toast('Ainda não está no ponto. Espere o relógio ficar verde.', 2.5) });
    return out.slice(0, 2);
  }

  private pega(id: string): void {
    if (this.cheia()) return;
    this.ganha({ id, n: 1, falta: [], q: 1 });
    this.turno!.fez.pega++;
    this.som('click');
  }
  private pegaPao(n: number): void {
    const t = this.turno!;
    n = Math.min(n, this.cabe);
    if (n <= 0) return void this.cheia();
    if (t.paes < n) return this.ctx.hud.toast(t.paes ? `Só tem ${t.paes} no cesto. Ponha uma fornada no forno!` : 'O cesto está vazio! Ponha uma fornada no forno.', 3.5);
    t.paes -= n;
    this.ganha({ id: 'pao', n, falta: [], q: 1 });
    t.fez.pega++;
    this.som('click');
  }
  private devolve(id: string): void {
    const p = this.mao.find((q) => q.id === id && !q.falta.length);
    if (!p) return;
    const n = id === 'pao' ? p.n - this.precisa(id) : 1;
    if (id === 'pao') this.turno!.paes += n;
    this.perde(p, n);
    this.som('click');
  }
  private joga(): void {
    const t = this.turno!;
    t.estragou += this.mao.filter((p) => p.id !== 'pao').reduce((n, p) => n + p.n, 0);
    this.mao = [];
    this.pintaMao();
    this.som('bump');
    this.ctx.hud.toast('Foi para o lixo. Mão vazia.', 2);
  }

  private enche(id: string): void {
    if (this.cheia()) return;
    const cafe = id === 'cafe';
    this.abreMouse();
    this.tela.enche({ titulo: PRATOS[id].nome, dica: `Segure o botão para encher e solte na faixa verde. ${cafe ? 'Café derramado queima a mão!' : 'Sem derramar a espuma!'}`, cor: PRATOS[id].cor!, espuma: !cafe, vel: 0.52 + this.turno!.nivel * 0.05, som: () => this.som('drink') }, (q) => {
      if (q !== null && this.turno) {
        this.ganha({ id, n: 1, falta: [], q });
        this.turno.fez.enche++;
        if (q === 1) this.turno.bons++;
        this.som(q === 1 ? 'bip' : 'erro');
        this.ctx.hud.toast(q === 1 ? 'No ponto!' : 'Derramou... Mas dá para servir.', 2);
      }
      this.fechaMouse();
    });
  }

  private monta(): void {
    const t = this.turno!;
    const { casa } = this.coz!;
    let l = cardapio(casa, t.nivel).filter((p) => p.monta);
    if (casa === 'restaurante') {
      l = l.filter((p) => this.naMao(p.usa!));
      if (!l.length) return (this.som('erro'), this.ctx.hud.toast('Primeiro a carne: ponha na chapa e traga para cá quando ficar no ponto.', 4));
    } else if (this.cheia()) return;
    const conta = (id: string) => Math.max(0, this.precisa(id) - this.mao.concat(this.fogo.map((f) => f.p)).reduce((n, p) => n + (p.id === id ? p.n : 0), 0));
    const pedidos = l.filter((p) => conta(p.id));
    this.abreMouse();
    if (pedidos.length === 1) return this.prepara(pedidos[0].id);
    this.tela.escolhe('O que vai preparar?', (pedidos.length ? pedidos : l).map((p) => ({ id: p.id, n: conta(p.id) })), (id) => (id ? this.prepara(id) : this.fechaMouse()));
  }
  private prepara(id: string): void {
    const p = PRATOS[id];
    const t = this.turno!;
    const { casa } = this.coz!;
    const montar = (q0: number) => {
      this.tela.monta(id, { bandejas: naBancada(casa, t.nivel), receita: t.nivel <= 2 || !!this.licao, som: () => this.som('click') }, (feitos) => {
        if (feitos && this.turno) {
          const erros = p.monta!.filter((i) => !feitos.includes(i)).length + feitos.filter((i) => !p.monta!.includes(i)).length;
          let q = q0;
          if (p.usa) {
            const carne = this.mao.find((x) => x.id === p.usa && !x.falta.length)!;
            q = carne.q;
            this.perde(carne, 1);
          }
          q = Math.max(0, q - erros * 0.3);
          this.ganha({ id, n: 1, falta: falta(p), q });
          t.fez.monta++;
          if (!erros) t.bons++;
          this.som(erros ? 'erro' : 'bip');
          this.ctx.hud.toast(erros ? 'Não ficou igual à receita. O freguês vai notar.' : p.fogo ? `Montagem perfeita! Agora ${NO_FOGO[p.fogo]}.` : 'Montagem perfeita! Pode servir.', 3);
        }
        this.fechaMouse();
      });
    };
    if (!p.abre) return montar(1);
    const [vel, meia] = [0.85 + t.nivel * 0.08, 0.115 - t.nivel * 0.008];
    this.tela.toque(
      {
        titulo: 'Abrir a massa', dica: `${this.o.touch ? 'Toque' : 'Aperte'} quando o marcador passar no verde. São 3 vezes até a massa ficar do tamanho certo.`, botao: 'Abrir', golpes: 3, vel, meia, som: (bom) => this.som(bom ? 'bump' : 'erro'),
        pinta: (g, k) => {
          g.fillStyle = '#d9d2c4';
          g.fillRect(0, 0, 100, 100);
          const r = [17, 27, 37][k];
          for (const [q, cor] of [[r + 1.5, 'rgba(90,70,40,.3)'], [r, '#e8cf9c'], [r - 4, '#f8e8c2']] as [number, string][]) {
            g.fillStyle = cor;
            g.beginPath();
            g.ellipse(50, 50 + (q > r ? 2 : 0), q * (k === 1 ? 1.12 : 1), q, 0.4, 0, 7);
            g.fill();
          }
          g.fillStyle = '#b8803e';
          g.save(); g.translate(50, 88); g.rotate(-0.06); g.fillRect(-32, -5, 64, 10); g.fillStyle = '#8a5a28'; g.fillRect(-45, -2.5, 13, 5); g.fillRect(32, -2.5, 13, 5); g.restore();
        },
      },
      (q) => (q === null ? this.fechaMouse() : montar(0.6 + q * 0.4)),
    );
  }
  private corta(p: Peca): void {
    const t = this.turno!;
    this.abreMouse();
    this.tela.toque(
      {
        titulo: 'Cortar a pizza', dica: 'Corte quando o marcador passar no verde. Fatia igual, freguês feliz!', botao: 'Cortar', golpes: 3, vel: 1 + t.nivel * 0.08, meia: 0.11 - t.nivel * 0.007, som: (bom) => this.som(bom ? 'click' : 'erro'),
        pinta: (g, k) => {
          g.fillStyle = '#b8864e';
          g.beginPath(); g.roundRect(0, 0, 100, 100, 8); g.fill();
          g.save(); g.translate(6, 6); g.scale(0.88, 0.88); pintaPrato(g, p.id); g.restore();
          g.strokeStyle = 'rgba(70,40,20,.75)';
          g.lineWidth = 2;
          for (let i = 0; i < k; i++) { const a = (i * Math.PI) / 3 + 0.3; g.beginPath(); g.moveTo(50 + Math.cos(a) * 41, 50 + Math.sin(a) * 41); g.lineTo(50 - Math.cos(a) * 41, 50 - Math.sin(a) * 41); g.stroke(); }
        },
      },
      (q) => {
        if (q !== null && this.turno && this.mao.includes(p)) {
          p.falta.shift();
          p.q *= 0.8 + q * 0.2;
          t.fez.corta++;
          if (q === 1) t.bons++;
          this.pintaMao();
        }
        this.fechaMouse();
      },
    );
  }

  private comecaNoFogo(e: Estacao, l: string[]): void {
    const { casa } = this.coz!;
    const poe = (id: string) => {
      this.poeNoFogo({ id, n: 1, falta: ['fogo'], q: 1 }, e);
    };
    if (l.length === 1) return poe(l[0]);
    const conta = (id: string) => Math.max(0, (PRATOS[id].meio ? this.precisaDaCarne(id) : this.precisa(id)) - [...this.mao, ...this.fogo.map((f) => f.p)].reduce((n, p) => n + (p.id === id ? p.n : 0), 0));
    const pedidos = l.filter((id) => conta(id));
    if (pedidos.length === 1) return poe(pedidos[0]);
    this.abreMouse();
    this.tela.escolhe(casa === 'bar' ? 'O que vai para a brasa?' : 'O que vai para a chapa?', (pedidos.length ? pedidos : l).map((id) => ({ id, n: conta(id) })), (id) => {
      if (id && this.turno) poe(id);
      this.fechaMouse();
    });
  }
  private poeNoFogo(p: Peca, e: Estacao): void {
    const vaga = this.vagaLivre(e);
    if (vaga < 0) return;
    if (this.mao.includes(p)) (this.mao.splice(this.mao.indexOf(p), 1), this.pintaMao());
    const brasa = new NaBrasa(p.id);
    const anel = new Anel();
    const { lugar } = this.coz!;
    const [x, y, z] = e.vagas![vaga];
    brasa.malha.position.copy(lugar.em(x, y, z));
    anel.sprite.position.copy(lugar.em(x, y + 0.42, z + (e.fogo === 'forno' ? 0.25 : 0)));
    lugar.raiz.add(brasa.malha, anel.sprite);
    this.fogo.push({ p, est: e, vaga, t: 0, brasa, anel, avisou: false });
    this.turno!.fez.fogo++;
    this.som('bump');
  }
  private tiraDoFogo(f: NoFogo): void {
    const t = this.turno!;
    const p = PRATOS[f.p.id];
    const passou = f.t - p.tempo! - p.janela!;
    const queimou = passou > p.janela! * 1.2;
    if (!queimou && p.id !== 'fornada' && this.cheia()) return;
    this.fogo.splice(this.fogo.indexOf(f), 1);
    f.brasa.descarta();
    f.anel.descarta();
    if (queimou) {
      t.estragou++;
      this.som('erro');
      return this.ctx.hud.toast(p.id === 'fornada' ? 'A fornada virou carvão! Ponha outra.' : `Queimou ${oPrato(p.id)}! Foi para o lixo.`, 3.5);
    }
    t.fez.tira++;
    const bom = passou <= 0;
    this.som(bom ? 'bip' : 'click');
    if (bom) t.bons++;
    if (p.id === 'fornada') {
      t.paes += bom ? FORNADA : FORNADA / 2;
      return this.ctx.hud.toast(bom ? `Pão quentinho! O cesto tem ${t.paes}.` : `Passou do ponto: só metade se salvou. O cesto tem ${t.paes}.`, 3.5);
    }
    f.p.falta.shift();
    if (!bom) f.p.q *= Math.max(0.35, 1 - (passou / p.janela!) * 0.6);
    this.ganha(f.p);
    this.ctx.hud.toast(bom ? 'No ponto certo!' : 'Passou um pouco do ponto...', 2);
  }

  // ------------------------------------------------------------------ o salão

  private livre(p: Posto): boolean {
    return !this.sujas.has(p) && !this.turno!.grupos.some((g) => g.posto === p);
  }

  /** Entra gente e vai para um lugar. Sem `pedidos`, sorteia. */
  chega(pedidos: [string, number][] | null, posto: Posto, n: number): Grupo | null {
    const t = this.turno!;
    if (!Cliente.podeNascer && !this.licao) return null;
    const { lugar } = this.coz!;
    const teto = this.o.touch ? 6 : 9;
    const gente: Cliente[] = [];
    const nomes = new Set(t.gente.filter((c) => c.vivo).map((c) => c.nome));
    for (let i = 0; i < Math.min(n, posto.assentos.length); i++) {
      let c = t.gente.find((q) => !q.vivo && !gente.includes(q));
      if (!c) {
        if (t.gente.length >= teto) break;
        t.gente.push((c = new Cliente(lugar)));
      }
      c.nasce(posto.assentos[i], nomes, i);
      nomes.add(c.nome);
      gente.push(c);
    }
    if (!gente.length) return null;
    const g: Grupo = { id: ++t.n, posto, gente, pedidos: [], estado: 'chega', pac: 1, pior: 1, erros: 0, q: [], t: 0, servido: new THREE.Group() };
    const l = pedidos ?? this.sorteiaPedido(gente.length);
    g.pedidos = l.map(([prato, k], i) => ({ prato, n: k, tem: 0, quem: i % gente.length }));
    if (this.coz!.casa === 'bar' && !pedidos && t.nivel >= 2 && gente[0].jovem && g.pedidos.some((p) => PRATOS[p.prato].alcool) && Math.random() < 0.45) g.nasceu = 1984 + Math.floor(Math.random() * 6);
    lugar.raiz.add(g.servido);
    t.grupos.push(g);
    return g;
  }

  private sorteiaPedido(gente: number): [string, number][] {
    const t = this.turno!;
    const { casa } = this.coz!;
    const menu = cardapio(casa, t.nivel);
    const soma = new Map<string, number>();
    const mais = (id: string, n = 1) => soma.set(id, (soma.get(id) ?? 0) + n);
    // (o prato novo do nível sai mais)
    const escolhe = (l: typeof menu) => sorteia([...l, ...l.filter((p) => p.nivel === t.nivel && t.nivel > 1)]).id;
    const comida = menu.filter((p) => p.corpo === 'prato' || p.corpo === 'pizza');
    const bebida = menu.filter((p) => !comida.includes(p));
    if (casa === 'padaria') {
      if (Math.random() < 0.72) mais('pao', sorteia([2, 3, 4, 5, 5, 5, 6, 10]));
      if (!soma.size || Math.random() < 0.6) mais(escolhe(menu.filter((p) => p.id !== 'pao')), sorteia([1, 1, 2]));
    } else if (casa === 'pizzaria') {
      mais(escolhe(comida));
      if (Math.random() < 0.6) mais(escolhe(bebida), gente);
    } else if (casa === 'restaurante') {
      for (let i = 0; i < gente; i++) mais(escolhe(comida)), Math.random() < 0.45 && mais(escolhe(bebida));
    } else {
      for (let i = 0; i < gente; i++) {
        const bebe = Math.random() < 0.75;
        if (bebe) mais(escolhe(bebida));
        if (!bebe || Math.random() < 0.45) mais(escolhe(comida));
      }
    }
    return [...soma];
  }

  private noPosto(p: Posto): Action[] {
    const t = this.turno!;
    if (this.sujas.has(p)) return [{ label: 'Limpar a mesa', run: () => this.limpa(p) }];
    const g = t.grupos.find((q) => q.posto === p);
    if (!g) return [];
    if (g.estado === 'chama') return [{ label: 'Anotar o pedido', run: () => this.anota(g) }];
    if (g.estado === 'conta') return [{ label: 'Levar a conta', run: () => this.conta(g) }];
    if (g.estado !== 'espera') return [];
    const repete: Action = { label: 'Repetir o pedido', run: () => this.ctx.hud.toast(`${g.gente[0].nome}: "${this.emTexto(g)}, por favor."`, 4) };
    return this.mao.some((q) => !q.falta.length) ? [{ label: 'Servir', run: () => this.serveGrupo(g) }, repete] : [repete];
  }
  private emTexto(g: Grupo): string {
    const l = g.pedidos.filter((p) => p.tem < p.n).map((p) => quantos(p.prato, p.n - p.tem));
    return l.length > 1 ? `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}` : (l[0] ?? 'nada');
  }

  private anota(g: Grupo): void {
    const faz = () => {
      if (!this.turno || g.estado !== 'chama') return;
      this.turno.fez.anota++;
      this.som('click');
      this.pedido(g);
      this.ctx.hud.toast(`${g.gente[0].nome}: "${this.emTexto(g)}, por favor."`, 4);
    };
    if (!g.nasceu) return faz();
    const nome = g.gente[0].nome;
    const { clock } = this.ctx;
    const mes = 1 + Math.floor(((g.id * 7) % 12));
    const dia = 1 + ((g.id * 11) % 28);
    const { day, month } = clock.date();
    const idade = 2004 - g.nasceu - (mes > month || (mes === month && dia > day) ? 1 : 0);
    const maior = idade >= 18;
    const doisD = (v: number) => String(v).padStart(2, '0');
    this.ctx.escolha.open('Conferir a identidade', `${nome}: "${this.emTexto(g)}!" Parece muito jovem. No documento: nascimento em ${doisD(dia)}/${doisD(mes)}/${g.nasceu}. Hoje é ${doisD(day)}/${doisD(month)}/2004. Só pode beber quem já fez 18 anos.`, [
      { nome: 'Já tem 18: pode vender', cor: '#2f9a55', botao: 'Vender', faz: () => {
        if (!maior) {
          this.turno!.desconto += 500;
          this.som('erro');
          this.ctx.hud.toast(`${this.quem}: "Ele tem ${idade} anos! Vender bebida para menor é crime. Isso sai do teu pagamento."`, 6);
          this.semAlcool(g);
        } else this.turno!.bons += 2;
        faz();
      } },
      { nome: 'É menor de idade: bebida, não', cor: '#d6322a', botao: 'Recusar', faz: () => {
        if (maior) {
          g.erros += 1.5;
          this.ctx.hud.toast(`${nome}: "Mas eu tenho ${idade} anos, faz a conta direito!"`, 4);
        } else {
          this.turno!.bons += 3;
          this.semAlcool(g);
          this.som('bip');
        }
        faz();
        if (!maior) this.ctx.hud.toast(`${this.quem}: "Muito bem! Menor aqui só toma refrigerante."`, 4);
      } },
    ]);
  }
  /** Troca a bebida por refrigerante. */
  private semAlcool(g: Grupo): void {
    let n = 0;
    g.pedidos = g.pedidos.filter((p) => !PRATOS[p.prato].alcool || ((n += p.n), false));
    const r = g.pedidos.find((p) => p.prato === 'refribar');
    if (r) r.n += n;
    else if (n) g.pedidos.push({ prato: 'refribar', n, tem: 0, quem: 0 });
  }

  /** A comanda está aberta: agora é cozinhar. */
  private pedido(g: Grupo): void {
    g.estado = 'espera';
    g.pac = 1;
    this.turno!.fez.chega++;
    this.baloes(g);
  }
  private baloes(g: Grupo): void {
    g.gente.forEach((c, i) => c.quer(g.pedidos.find((p) => p.quem === i && p.tem < p.n)?.prato ?? ''));
  }

  private serveGrupo(g: Grupo): void {
    const t = this.turno!;
    let deu = 0;
    for (const p of g.pedidos) {
      while (p.tem < p.n) {
        const q = this.mao.find((x) => x.id === p.prato && !x.falta.length);
        if (!q) break;
        const n = Math.min(q.n, p.n - p.tem);
        p.tem += n;
        for (let k = 0; k < (p.prato === 'pao' ? 1 : n); k++) (g.q.push(q.q), this.naMesa(g, p, deu++));
        this.perde(q, n);
      }
    }
    if (!deu) {
      g.erros++;
      g.pac = Math.max(0.05, g.pac - 0.12);
      this.som('erro');
      const q = this.mao.find((x) => !x.falta.length)!;
      return this.ctx.hud.toast(`${g.gente[0].nome}: "Eu não pedi ${PRATOS[q.id].curto}. É ${this.emTexto(g)}!"`, 4);
    }
    this.som('click');
    this.baloes(g);
    if (g.pedidos.some((p) => p.tem < p.n)) return this.ctx.hud.toast(`Servido! Ainda falta ${this.emTexto(g)}.`, 3);
    t.fez.serve++;
    const q = g.q.reduce((a, b) => a + b, 0) / g.q.length;
    for (const c of g.gente) (c.quer(''), c.mostra(q > 0.85 ? 'bem' : q > 0.55 ? 'serio' : 'bravo'));
    g.estado = 'come';
    g.t = g.posto.assentos[0].h ? 9 + Math.random() * 5 : 0.6;
    if (this.licao) g.t = Math.min(g.t, 6);
    for (const c of g.gente) c.come = g.posto.assentos[0].h > 0;
  }
  private naMesa(g: Grupo, p: Pedido, k: number): void {
    if (!g.posto.assentos[0].h) return;
    const [x, y, z] = g.posto.prato[p.quem % g.posto.prato.length];
    const o = objeto(p.prato);
    const grande = PRATOS[p.prato].corpo === 'prato';
    const pizza = PRATOS[p.prato].corpo === 'pizza';
    const meio = g.posto.balcao ? [x, z] : [g.posto.x, g.posto.z];
    const [ox, oz] = pizza ? [meio[0] - x, meio[1] - z] : grande ? [0, (k % 2) * 0.05] : [(k % 2 ? -1 : 1) * 0.15, 0.17 * (k % 3 > 1 ? -1 : 1)];
    o.position.copy(this.coz!.lugar.em(x + ox, y, z + oz));
    g.servido.add(o);
  }

  private total(g: Grupo): number {
    return g.pedidos.reduce((s, p) => s + PRATOS[p.prato].preco * p.n, 0);
  }
  private conta(g: Grupo): void {
    const t = this.turno!;
    const nome = g.gente[0].nome;
    const total = this.total(g);
    const outros = new Set<number>();
    const passo = t.nivel <= 2 ? 100 : 50;
    for (const d of [passo, -passo, passo * 2, -passo * 2].sort(() => Math.random() - 0.5)) if (outros.size < 2 && total + d > 0) outros.add(total + d);
    const valores = [total, ...outros].sort((a, b) => a - b);
    const nota = g.pedidos.map((p) => `${quantos(p.prato, p.n)} a ${brl(PRATOS[p.prato].preco)}`).join(' + ');
    this.ctx.escolha.open('Fechar a conta', `${nome}: "Quanto deu?" ${nota}.`, valores.map((v) => ({
      nome: brl(v), cor: '#2f9a55', botao: 'Cobrar', faz: () => {
        if (!this.turno || g.estado !== 'conta') return;
        t.fez.conta++;
        if (v === total) (t.bons++, this.som('moeda'));
        else {
          this.som('erro');
          if (v < total) (t.desconto += total - v), this.ctx.hud.toast(`${this.quem}: "Cobrou de menos! Eram ${brl(total)}. A diferença é tua."`, 5);
          else (g.erros += 1.5), this.ctx.hud.toast(`${nome}: "Tá me cobrando a mais! São ${brl(total)}."`, 4);
        }
        if (this.coz!.casa === 'bar' && !this.licao && v === total && Math.random() < 0.3) return this.fiado(g, total);
        this.despede(g, true);
      },
    })));
  }
  /** "Bota no caderno?": só dentro do limite da casa. */
  private fiado(g: Grupo, total: number): void {
    const nome = g.gente[0].nome;
    const deve = sorteia([0, 300, 700, 1100, 1400, 1800]);
    const pode = deve + total <= LIMITE_DO_FIADO;
    // (o painel que acabou de fechar abre de novo no próximo instante)
    setTimeout(() => {
      if (!this.turno || !this.turno.grupos.includes(g)) return;
      this.ctx.escolha.open('Caderno do fiado', `${nome}: "Bota no caderno pra mim?" No caderno: já deve ${brl(deve)}. A conta de agora é ${brl(total)}. Limite da casa: ${brl(LIMITE_DO_FIADO)} por pessoa.`, [
        { nome: 'Anotar no fiado', detalhe: 'Só se a soma couber no limite', cor: '#f2b705', botao: 'Anotar', faz: () => {
          if (!pode) (this.turno!.desconto += Math.round(total / 2)), this.som('erro'), this.ctx.hud.toast(`${this.quem}: "Passou do limite! Metade desse fiado é por tua conta."`, 5);
          else (this.turno!.bons += 2), this.som('bip');
          this.despede(g, true);
        } },
        { nome: 'Hoje só à vista', cor: '#d6322a', botao: 'Recusar', faz: () => {
          if (pode) (g.erros += 1), this.ctx.hud.toast(`${nome}: "Oxe, eu nem devo tanto assim!"`, 3.5);
          else (this.turno!.bons += 2), this.som('bip'), this.ctx.hud.toast(`${nome}: "Tá certo... tá aqui o dinheiro."`, 3.5);
          this.despede(g, true);
        } },
      ]);
    }, 60);
  }

  /** O grupo vai embora: vale a opinião dele. */
  private despede(g: Grupo, comeu: boolean): void {
    const t = this.turno!;
    const q = g.q.length ? g.q.reduce((a, b) => a + b, 0) / g.q.length : 0;
    const nota = comeu ? THREE.MathUtils.clamp(5 - Math.max(0, 0.75 - g.pior) * 3 - g.erros * 0.7 - (1 - q) * 2.4, 0, 5) : 0;
    t.notas.push(nota);
    if (comeu) {
      t.atendidos += g.gente.length;
      if (nota >= 4.4 && Math.random() < 0.5) {
        const gorjeta = Math.max(10, Math.round((this.total(g) * 0.1) / 5) * 5);
        t.gorjetas += gorjeta;
        this.som('moeda');
        this.ctx.hud.toast(`${g.gente[0].nome}: "${sorteia(FELIZ)}" (gorjeta de ${brl(gorjeta)})`, 3);
      }
    } else t.perdidos += g.gente.length;
    t.grupos.splice(t.grupos.indexOf(g), 1);
    g.servido.removeFromParent();
    for (const c of g.gente) (c.embora(), c.mostra(nota >= 3.6 ? 'bem' : nota >= 2 ? 'serio' : 'bravo', 4));
    if (comeu && !g.posto.balcao) {
      const s = new THREE.Group();
      const { lugar } = this.coz!;
      g.gente.forEach((_, i) => {
        const o = objeto('sujo');
        o.position.copy(lugar.em(...g.posto.prato[i]));
        s.add(o);
      });
      lugar.raiz.add(s);
      this.sujas.set(g.posto, s);
    }
  }
  private limpa(p: Posto): void {
    this.sujas.get(p)?.removeFromParent();
    this.sujas.delete(p);
    this.turno!.fez.limpa++;
    this.som('flush');
    this.ctx.hud.toast('Mesa limpa: já pode sentar mais gente.', 2);
  }

  // ------------------------------------------------------------------ a cada quadro

  private cuidaDaGente(t: Turno, dt: number): void {
    const def = CASA[this.coz!.casa];
    const j = this.jogador();
    for (const c of t.gente) c.update(dt, t.gente, j);
    for (const g of [...t.grupos]) {
      if (g.estado === 'chega') {
        if (!g.gente.every((c) => c.chegou)) continue;
        if (def.anota) {
          g.estado = 'chama';
          g.gente[0].quer('!');
        } else this.pedido(g);
      } else if (g.estado === 'come') {
        if ((g.t -= dt) > 0) continue;
        for (const c of g.gente) c.come = false;
        if (def.anota && !g.posto.balcao) {
          g.estado = 'conta';
          g.pac = 1;
          g.gente[0].quer('$');
        } else this.despede(g, true);
      } else if (!this.licao) {
        const s = (ESPERA[g.estado] * (CALMA[this.coz!.casa] ?? 1)) / PRESSA[t.nivel - 1];
        // (com parte do pedido na mesa, espera melhor)
        g.pac = Math.max(0, g.pac - (dt * (g.q.length ? 0.6 : 1)) / s);
        g.pior = Math.min(g.pior, g.pac);
        if (g.pac > 0) continue;
        if (!this.escolhendo) this.ctx.hud.toast(`${g.gente[0].nome}: "${sorteia(['Cansei de esperar!', 'Vou comer em outro lugar!', 'Que demora é essa? Fui!'])}"`, 3.5);
        this.som('erro');
        this.despede(g, false);
      }
    }
  }

  private cuidaDoFogo(dt: number): void {
    for (const f of this.fogo) {
      const p = PRATOS[f.p.id];
      f.t += dt;
      // (na aula nada queima)
      if (this.licao) f.t = Math.min(f.t, p.tempo! + p.janela! * 0.5);
      const passou = f.t - p.tempo!;
      const k = passou < 0 ? f.t / p.tempo! : 1 + passou / (p.janela! * 2.2);
      f.brasa.cor(passou < p.janela! ? Math.min(1, k) : 1 + (passou - p.janela!) / (p.janela! * 1.2));
      f.anel.mostra(Math.min(2, k), 1 + 1 / 2.2);
      if (passou >= 0 && !f.avisou) (f.avisou = true), this.som('bip');
    }
    if (this.chia) this.ctx.audio.setOn(this.chia, this.fogo.length > 0);
  }

  private aponta(dt: number, alvo: Tarefa['alvo']): void {
    if ((this.rotaT -= dt) > 0) return;
    this.rotaT = 0.25;
    const { lugar } = this.coz!;
    let a = alvo ?? null;
    let pos = a ? lugar.em(a.x, 0, a.z) : null;
    if (this.licao) {
      const q = this.licao.passo?.alvo?.() ?? null;
      pos = q?.pos ?? null;
      a = pos ? { ...lugar.de(pos), alto: q!.alto } : null;
    }
    if (!pos || !a || this.escolhendo) return this.seta.aponta(null);
    const j = this.jogador();
    this.seta.aponta(pos, a.alto, [j, ...lugar.rede.caminho(j, a)].map((q) => lugar.em(q.x, 0, q.z)));
  }

  update(dt: number, camera: THREE.PerspectiveCamera): void {
    const t = this.turno;
    const { input } = this.o;
    if (this.placar.aberto && (input.apertou('Enter') || input.apertou('Space') || input.apertou('KeyE'))) this.placar.tecla();
    if (!t || !this.coz || this.placar.aberto || dt <= 0) return;
    if (this.licao && input.apertou('KeyP')) this.licao.pula();
    this.licao?.update();
    if (!this.turno) return;
    const { needs, clock } = this.ctx;
    const { casa } = this.coz;
    if (casa === 'padaria') t.passou = Math.max(0, (clock.minutes % 1440) - this.o.job.def.inicio * 60);
    if (!this.licao) {
      if (casa !== 'padaria') t.passou += dt * 0.5;
      needs?.add('energia', (-3.5 * dt) / 120);
      const f = t.passou / t.dura;
      if (f < 0.93 && (t.proximo -= dt) <= 0) {
        const livres = t.grupos.length < CHEIO[t.nivel - 1] + (casa === 'padaria' ? 1 : 0) ? this.coz.postos.filter((p) => this.livre(p)) : [];
        const dois = casa === 'padaria' ? 0 : t.nivel >= 2 ? 0.45 : 0.25;
        const veio = livres.length ? this.chega(null, sorteia(livres), Math.random() < dois ? 2 : 1) : null;
        t.proximo = veio ? (CASA[casa].intervalo[t.nivel - 1] / Math.max(0.5, movimento(f))) * (0.75 + Math.random() * 0.5) : 1.5;
      }
      if (f > 0.45 && !t.avisos.has('pico')) t.avisos.add('pico'), this.diz('Hora do movimento! Segura o rojão!', 4);
      if (f >= 1 && !t.avisos.has('fim')) t.avisos.add('fim'), this.diz('Deu a hora! Termina quem tá no salão e vem falar comigo.', 5);
    }
    this.sairT -= dt;
    this.tela.update(dt);
    this.cuidaDoFogo(dt);
    this.cuidaDaGente(t, dt);
    if (casa === 'padaria') {
      this.o.job.served = t.atendidos;
      this.o.job.lost = t.perdidos;
    }
    const q = this.tarefa();
    this.aponta(dt, q.alvo);
    this.seta.update(dt, camera);
    this.comandas.mostra(t.grupos.filter((g) => g.estado === 'espera').map((g) => ({
      id: g.id, lugar: g.posto.nome, nome: g.gente[0].nome, f: g.pac, vez: q.grupo === g,
      itens: g.pedidos.map((p) => ({ id: p.prato, n: p.tem < p.n ? p.n - p.tem : p.n, feito: p.tem >= p.n, fazendo: this.naMao(p.prato) >= p.n - p.tem || this.fogo.some((f) => f.p.id === p.prato || f.p.id === PRATOS[p.prato].usa) })),
    })));
    if (this.licao || this.tela.aberta) return this.painel.mostra(null);
    const resta = Math.max(0, t.dura - t.passou);
    const s = Math.ceil(resta * 2);
    this.painel.mostra({
      f: t.passou / t.dura, resta: resta ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : 'Fim', nota: t.notas.length ? t.notas.reduce((a, b) => a + b, 0) / t.notas.length : null,
      fila: t.grupos.length, ganho: brl(t.atendidos * CASA[casa].porFregues + t.gorjetas), tarefa: q.texto, icone: q.icone, urgente: !!q.urgente, barra: q.barra ?? null,
    });
  }
}
