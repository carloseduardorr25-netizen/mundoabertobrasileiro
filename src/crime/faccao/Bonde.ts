import * as THREE from 'three';
import { inteiro, lista, type Dados } from '../../core/Salvo';
import { brl } from '../../economy/Wallet';
import { lookDe } from '../../escola/elenco';
import { Cena, DE_FORA, quemE, type Fala, type Linhas } from '../../escola/historia/Cena';
import type { Look } from '../../player/CharacterModel';
import { Seta } from '../../trabalhos/Seta';
import { Trilha } from '../../trabalhos/entregas/Trilha';
import { TelaDaConversa } from '../../ui/Conversa';
import { PainelDaMissao } from '../../ui/Missao';
import type { NomeFeito } from '../../vehicles/oficina';
import type { Vehicle } from '../../vehicles/Vehicle';
import { MODELOS } from '../../vehicles/catalogo';
import { novoVeiculo } from '../../vehicles/novo';
import { ocupa, ocupado, sorteia } from '../../world/comercio/util';
import type { Planta } from '../../world/servicos/Planta';
import { atende, type Servico } from '../../world/servicos/dados';
import type { Interactable } from '../../interaction/Interaction';
import type { Crime } from '../Crime';
import type { Corpo } from '../armas/Arsenal';
import { ARMA, ORDEM, type NomeArma } from '../armas/dados';
import { BONDE, CARRO, MISSOES, NA_HORA, PONTO, POSTOS, POSTOS_DO_TRILHO, PRACA, TRILHO, VENDE, VIZINHO, cargo, doBonde, doTrilho, naHora, type FichaDaMissao, type Lugar, type NomeMissao } from './dados';
import { ChaoDaLoja } from './lugar';
import { Membro, type Lado, type Rival } from './Membro';
import { PEDIDO, ROTEIRO, falaDoChefe, falaDoVizinho, type Etapa, type Roteiro } from './missoes';

type P2 = { x: number; z: number };

DE_FORA.push(
  { id: 'cadim', nome: 'Cadim', jeito: 'rapaz', turma: 0, look: { skin: '#8a5a3b', corpo: 'magro', rosto: 4, barba: 'costeleta', mustache: false }, roupa: { shirt: '#ece5d3', stripe: '#b3261e', estampa: 'faixa', shorts: '#4a5568', cap: '#f2c12e', sandal: '#1d1d1d' } },
  { id: 'corisco', nome: 'Corisco', jeito: 'rapaz', turma: 0, look: { skin: '#6b4430', corpo: 'normal', rosto: 3, corte: 'degrade', mustache: true }, roupa: { shirt: '#f1efe8', stripe: '#1f4f8f', estampa: 'botoes', shorts: '#1f2937', calca: true, cap: null, sandal: '#e9e9e4' } },
  { id: 'bira', nome: 'Bira', jeito: 'rapaz', turma: 0, look: { skin: '#7a4c33', corpo: 'forte', rosto: 2, corte: 'trancas', mustache: true }, roupa: { shirt: '#d9a520', stripe: '#1d1f24', estampa: 'listras', shorts: '#2b3038', cap: null, sandal: '#1d1d1d' } },
  { id: 'tico', nome: 'Tico', jeito: 'rapaz', turma: 0, look: { skin: '#a8744c', corpo: 'magro', rosto: 1 }, roupa: { shirt: '#3f8f5a', stripe: '#f4efe2', estampa: 'faixa', shorts: '#4a5568', cap: '#f4efe2', sandal: '#e9e9e4' } },
  { id: 'marreco', nome: 'Marreco', jeito: 'rapaz', turma: 0, look: { skin: '#c08a60', hair: '#7a4a22', corpo: 'normal', rosto: 0 }, roupa: { shirt: '#b8452f', stripe: '#f4efe2', estampa: 'time', shorts: '#23272e', cap: '#1d1f24', sandal: '#3a2a1a' } },
  { id: 'dentinho', nome: 'Dentinho', jeito: 'rapaz', turma: 0, look: { skin: '#8f5f40', rosto: 5, corte: 'social', barba: 'cavanhaque', mustache: true, belly: true }, roupa: { shirt: '#d96a20', stripe: '#1d1b19', estampa: 'botoes', shorts: '#23211f', calca: true, cap: null, sandal: '#101010' } },
  { id: 'piaba', nome: 'Piaba', jeito: 'rapaz', turma: 0, look: { skin: '#a06a44', corpo: 'magro', rosto: 3 }, roupa: { shirt: '#1d1f24', stripe: '#3a86d0', estampa: 'regata', shorts: '#3a4c66', cap: '#1f4f8f', sandal: '#e9e9e4' } },
);
export const cara = (id: string): Look => lookDe(quemE(id)!);

const PAPO_DO_CHEFE = ['Quem fala muito, erra muito.', 'Tu já viu o sol nascer daqui de cima? Devia.', 'O morro cuida de quem cuida do morro.', 'Confiança é igual vidro. Tu sabe o resto.', 'Hoje tá calmo. Calmo demais.'];
const PAPO_DO_MORRO = ['"Tudo na paz, cria."', '"Se os homem aparecer, tu ouve o assobio."', '"Fica na sombra que hoje tá quente demais."', '"O Corisco gosta de gente que cumpre o que fala."', '"Aqui em cima ninguém mexe com tu."', '"Já viu o jogo ontem? Que vergonha."'];
/** O que o Corisco diz no fim das missões de gente grande. */
const NO_FIM: Partial<Record<NomeMissao, string>> = {
  carga: 'Um caminhão inteiro! O Trilho vai chorar até o Natal.',
  x9: 'Resolvido sem bagunça. Agora tu é Gerente: quando eu não tô, quem fala é tu.',
  resgate: 'Tu voltou por mim. Isso eu não esqueço nunca.',
  final: 'A cidade é uma só agora. E do meu lado direito, só tu.',
};
const PAPO_DE_FORA = ['"Perdeu alguma coisa aqui, foi?"', '"Quem é tu? Nunca te vi por aqui."', '"Quer falar com o Corisco? Ele tá ali na barraca."'];

/** A facção da Vila do Morro: o vizinho que apresenta, o chefe, quem fica no ponto, o rival e as missões. */
export class Bonde {
  /** Já ouviu o vizinho, já entrou para o Bonde, quantas missões fez e o respeito que tem. */
  ouviu = false;
  entrou = false;
  feitas = 0;
  respeito = 0;
  readonly painel = new PainelDaMissao();
  cena: Cena<Bonde> | null = null;
  /** `avulsa`: tarefa de outra pessoa, com o nome de quem pediu e o que acontece quando ela acaba bem. */
  missao: { ficha: Pick<FichaDaMissao, 'nome'> & Partial<FichaDaMissao>; r: Roteiro; i: number; avulsa?: { quem: string; fim: () => void } } | null = null;
  /** Alguém do bonde levou uma de quem joga; uma missão começou. */
  aoApanhar: ((nome: string) => void) | null = null;
  aoComecar: (() => void) | null = null;
  /** Presente que vem junto da missão de número `n` (linha do placar), ou nada. */
  brinde: ((n: number) => [string, string] | null) | null = null;
  /** Quem está na missão de agora. */
  readonly turma: Membro[] = [];
  /** O que o chefe ofereceu e quem joga aceitou, quando a conversa acabar. */
  quer: NomeMissao | null = null;
  chefe: Membro | null = null;
  /** O que foi feito do X9: 0 = ainda não se sabe, 1 = foi embora do morro, 2 = foi perdoado. */
  x9 = 0;
  /** O primeiro dia em que o Corisco tem serviço de novo. */
  private livreEm = 0;
  /** Onde a missão que falhou pode continuar: qual, e o número do ponto de volta. */
  private parou: { id: NomeMissao; ponto: number } | null = null;
  /** A falha de agora foi com o carro da turma: só tem outro no dia seguinte. */
  outroDia = false;
  /** Missão escolhida no modo desenvolvedor: quem avisar quando acabar (nada fica valendo). */
  teste: ((ok: boolean, motivo: string) => void) | null = null;
  private viz: Membro | null = null;
  private morro = new Map<number, Membro>();
  private praca = new Map<number, Membro>();
  /** A turma rival perdeu a paciência (0 calma, até 1 brava). */
  raiva = 0;
  private avisou = 0;
  /** Segundos até o vizinho chamar (ao abrir o jogo, os avisos importantes vêm antes). */
  private chamou = 12;
  private saudou = false;
  private saindo: { m: Membro; t: number }[] = [];
  private conversa: TelaDaConversa;
  private trilha: Trilha;
  private seta = new Seta();
  private indo: P2 | null = null;
  private recado = '';
  private prendeu = false;
  private noMapa = false;
  private pertoDe: Membro | null = null;

  constructor(readonly c: Crime) {
    const { ctx, m } = c;
    this.conversa = new TelaDaConversa(m.celular);
    this.trilha = new Trilha(m.city.data, m.rotas, m);
    this.trilha.malha.name = 'caminho da missão';
    ctx.b.scene.add(this.trilha.malha);
    this.seta.grupo.userData.dentro = true;
    c.arsenal.outros = () => this.corpos();
    const it: Interactable = ctx.ix.add({ name: '', pos: new THREE.Vector3(0, -99, 0), radius: 2.1, actions: () => {
      const q = this.pertoDe;
      if (!q || c.preso || c.filmando || this.escolhendo || ctx.player.anchor || ocupado()) return [];
      if (q === this.viz) return [{ label: 'Conversar', run: () => (this.ouviu && c.ctx.amizade && !this.missao ? c.ctx.amizade.menu('cadim', () => this.comVizinho()) : this.comVizinho()) }];
      if (q === this.chefe) return this.missao ? [] : [{ label: 'Falar com o Corisco', run: () => this.comChefe() }, ...(this.entrou && c.ctx.amizade ? [{ label: 'Trocar uma ideia', run: () => c.ctx.amizade!.menu('corisco', () => ctx.hud.toast(`Corisco: "${sorteia(PAPO_DO_CHEFE)}"`, 5)) }] : [])];
      return [{ label: 'Conversar', run: () => this.papo(q) }];
    } });
    ctx.ix.onUpdate(() => {
      const eu = ctx.player.feet();
      let m2: Membro | null = null;
      let d = 2.1;
      for (const q of [this.viz, this.chefe, ...this.morro.values(), ...this.praca.values()]) if (q && !q.caiu && q.como === 'posto' && q.q.longe(eu) < d) [d, m2] = [q.q.longe(eu), q];
      this.pertoDe = m2;
      if (!m2) return void (it.pos.y = -99);
      it.name = m2 === this.chefe || m2 === this.viz ? m2.nome : m2.lado === 'trilho' ? TRILHO : BONDE;
      it.pos.set(m2.q.x, m2.q.y + 1.1, m2.q.z);
    });
  }

  get escolhendo(): boolean {
    return !!this.cena;
  }
  get cargo(): string {
    return cargo(this.feitas);
  }
  /** Fez as cinco primeiras: todo mundo perto do morro sabe quem é. */
  get famoso(): boolean {
    return this.feitas >= 5;
  }
  get proxima(): FichaDaMissao | null {
    return MISSOES[this.feitas] ?? null;
  }
  /** O dia de rua vira às 5 da manhã: a madrugada ainda é da noite de antes. */
  private get hoje(): number {
    return Math.floor((this.c.ctx.clock.minutes - 300) / 1440);
  }
  /** Por que a próxima missão não pode ser agora: a fala do chefe e quando voltar (null = pode). */
  get espere(): { fala: string; quando: string } | null {
    const p = this.proxima;
    if (!p || this.teste) return null;
    if (Math.min(this.livreEm, this.hoje + 1) > this.hoje) return { fala: `Hoje tu já fez a tua parte. Vem amanhã, ${NA_HORA[p.hora]}.`, quando: `amanhã, ${NA_HORA[p.hora]}` };
    if (naHora(p.hora, this.c.ctx.clock.hour)) return null;
    return { fala: p.hora === 'dia' ? 'Esse serviço é de dia. Descansa e volta entre as 6 e as 18 horas.' : 'Esse serviço é de noite. Volta depois das 18 horas.', quando: NA_HORA[p.hora] };
  }
  /** O Catraca já vende isto? (vazio = vende) */
  falta(n: NomeArma): string {
    if (this.c.arsenal.tem.has(n)) return '';
    const i = MISSOES.findIndex((q) => q.arma === n);
    const pede = i >= 0 ? i + 1 : (VENDE[n] ?? 0);
    if (this.feitas >= pede) return '';
    return !this.entrou ? 'Só para quem é do Bonde. Fale com o Corisco' : `Você ganha na missão "${MISSOES[pede - 1].nome}"`.replace('Você ganha na', i >= 0 ? 'Você ganha na' : 'Só depois da');
  }

  // ------------------------------------------------------------ conversas

  private abreMouse(): void {
    this.prendeu ||= this.c.m.input.pointerLocked;
    if (document.pointerLockElement) document.exitPointerLock();
  }
  /** `quem` fica à direita, você à esquerda, no lugar onde ele está. */
  fala(quem: Membro, id: string, titulo: string, linhas: Linhas<Bonde>, fim: () => void, sai: (respondeu: boolean) => void = () => undefined, mais: string[] = []): void {
    const { ctx, m } = this.c;
    if (this.cena || ocupado()) return;
    this.c.arsenal.guardaNaCintura();
    this.abreMouse();
    const { rumo } = quem.casa;
    const [x, z] = [quem.q.x + Math.sin(rumo) * 0.75, quem.q.z + Math.cos(rumo) * 0.75];
    quem.q.raiz.visible = false;
    quem.ocupadoEmCena = true;
    this.cena = new Cena<Bonde>(
      { titulo, gente: [{ id: 'eu', u: -0.75, w: 0 }, { id, u: 0.75, w: 0 }, ...mais.map((q, i) => ({ id: q, u: i, w: -1.15 }))], linhas },
      { meio: new THREE.Vector3(x, m.city.data.pisoEm(x, z), z), ry: rumo + Math.PI / 2, raiz: ctx.b.scene, longe: 3.2 }, this,
      { player: ctx.player, camera: m.camera, tela: this.conversa, turma: null, origem: null, fim: () => {
        this.acabaFala(quem);
        fim();
      }, sai: (respondeu) => {
        this.acabaFala(quem);
        sai(respondeu);
      } },
    );
  }
  private acabaFala(quem: Membro | null): void {
    this.cena = null;
    for (const q of [quem, this.viz, this.chefe]) if (q) (q.q.raiz.visible = true), (q.ocupadoEmCena = false);
    if (this.prendeu && !this.c.m.celular) this.c.m.input.lockPointer(this.c.m.tela);
    this.prendeu = false;
  }

  comVizinho(): void {
    if (!this.viz) return;
    const antes = this.ouviu;
    const ouviu = () => {
      this.ouviu = true;
      this.poeNoMapa();
      if (this.entrou) return;
      this.c.m.marca(PONTO.x, PONTO.z);
      this.c.ctx.hud.toast('O ponto do Corisco está marcado no mapa: Vila do Morro, do lado da barraca do Catraca.', 7);
    };
    // (saiu no meio: se já perguntou alguma coisa, já sabe do morro; senão, o Cadim chama de novo outra hora)
    this.fala(this.viz, 'cadim', antes ? '' : 'O VIZINHO', falaDoVizinho(this), ouviu, (respondeu) => (respondeu ? ouviu() : (this.chamou = 90)));
  }
  comChefe(): void {
    const { chefe, c } = this;
    if (!chefe || this.missao) return;
    if (c.nivel) return c.ctx.hud.toast('Corisco: "Com a polícia na tua cola? Despista primeiro e depois volta."', 4);
    if (c.m.ocupado()) return c.ctx.hud.toast('Corisco: "Termina o teu serviço e volta aqui."', 4);
    const p = this.proxima;
    if (!p) return c.ctx.hud.toast(`Corisco: "${sorteia(['Por hoje o morro tá em paz. Vem coisa grande por aí, fica ligado.', 'Tu já provou o teu valor. Logo eu te chamo pra algo maior.'])}"`, 5);
    const espere = this.espere;
    if (espere && this.entrou) return c.ctx.hud.toast(`Corisco: "${espere.fala}"`, 6);
    this.quer = null;
    const volta = this.parou?.id === p.id ? this.parou.ponto : 0;
    let ponto = 0;
    const linhas: Linhas<Bonde> = espere ? [...falaDoChefe(this), ['corisco', espere.fala, 'aponta']] : [
      ...falaDoChefe(this),
      ...(volta ? [['corisco', 'Deu ruim da outra vez, mas não precisa começar do zero.'] as Fala] : PEDIDO[p.id]),
      { escolha: [
        ...(volta ? [{ diz: 'Continuo de onde parei.', detalhe: `${p.nome}: ${p.pontos?.[volta] ?? ''}`, faz: (b: Bonde) => ((ponto = volta), (b.quer = p.id)) }] : []),
        { diz: volta ? 'Começo de novo.' : 'Tô dentro.', detalhe: `${p.nome}: ganha ${p.arma ? `${ARMA[p.arma].nome} e ` : ''}${brl(p.dinheiro)}`, faz: (b) => (b.quer = p.id) },
        { diz: 'Agora não.', detalhe: 'Volte quando quiser' },
      ] },
    ];
    this.fala(chefe, 'corisco', this.entrou ? '' : 'O CHEFE DO MORRO', linhas, () => {
      if (!this.entrou) {
        this.entrou = this.ouviu = true;
        this.poeNoMapa();
      }
      if (this.quer) this.comeca(this.quer, ponto);
      else if (!espere) c.ctx.hud.toast('Corisco: "Sem pressa. Quando quiser, eu tô aqui."', 4);
    });
  }
  private papo(q: Membro): void {
    const { hud } = this.c.ctx;
    if (q.lado === 'trilho') return hud.toast(this.entrou ? `${TRILHO}: "Tu é do Bonde? Vaza daqui agora!"` : `${TRILHO}: "Aqui é nosso. Passa reto."`, 4);
    hud.toast(`${BONDE}: ${sorteia(this.entrou ? PAPO_DO_MORRO : PAPO_DE_FORA)}`, 4);
  }
  private poeNoMapa(): void {
    if (this.noMapa || !this.ouviu) return;
    this.noMapa = true;
    this.c.m.bigMap.servicos.push({ x: PONTO.x, z: PONTO.z, nome: `Corisco (${BONDE})`, cor: '#1f4f8f', aberto: () => true, hora: () => 'Toda hora' });
  }

  // ------------------------------------------------------------ gente

  /** Quem `m` quer acertar agora. */
  private rivaisDe = (q: Membro): Rival[] => {
    const { c } = this;
    const l: Rival[] = [];
    if (q.lado === 'trilho') {
      if (!c.arsenal.vida.caiu && !c.cena && !c.preso && !c.m.interiores.dentro) l.push(this.eu);
      for (const o of this.turma) if (o.lado === 'bonde' && !o.caiu && o.como === 'luta') l.push(this.vivo(o));
    } else {
      for (const o of [...this.turma, ...this.praca.values()]) if (o.lado === 'trilho' && !o.caiu && o.como === 'luta') l.push(this.vivo(o));
      if (c.policia.operacao) for (const o of c.policia.oficiais) if (!o.volta) l.push({ get x() { return o.q.x; }, get y() { return o.q.y; }, get z() { return o.q.z; }, alto: 1.78, raio: 0.29, leva: (n, de) => c.policia.oficiais.includes(o) && c.arsenal.noPolicial(o, n, de, true) });
    }
    return l;
  };
  private vivo(o: Membro): Rival {
    return { get x() { return o.q.x; }, get y() { return o.q.y; }, get z() { return o.q.z; }, alto: 1.76, raio: 0.29, leva: (n, de) => o.leva(n, de, false) };
  }
  private eu: Rival = ((c: () => Crime): Rival => ({
    get x() { return c().ctx.player.position.x; }, get y() { return c().ctx.player.feet().y; }, get z() { return c().ctx.player.position.z; }, alto: 1.75, raio: 0.3, eu: true, leva: () => undefined,
  }))(() => this.c);

  private todos(): Membro[] {
    return [...this.turma, ...this.morro.values(), ...this.praca.values(), ...this.saindo.map((q) => q.m), ...[this.chefe, this.viz].filter((q): q is Membro => !!q)];
  }
  private corpos(): Corpo[] {
    return this.todos().filter((q) => !q.caiu && q.como !== 'carro' && q.como !== 'some' && !q.ocupadoEmCena).map((q) => q.corpo);
  }

  private novo(nome: string, lado: Lado, look: Look, x: number, z: number, rumo: number, vida?: number): Membro {
    const q = new Membro(this.c, nome, lado, look, x, z, rumo, this.rivaisDe, vida);
    if (lado === 'bonde') q.aoLevar = (eu) => {
      if (!eu || performance.now() - this.avisou < 4000) return;
      this.avisou = performance.now();
      this.c.ctx.hud.toast(`${nome}: "Tá doido? Eu sou do teu lado!"`, 3);
      this.aoApanhar?.(nome);
    };
    return q;
  }
  /** Alguém para a missão de agora. */
  nasce(nome: string, lado: Lado, look: Look, x: number, z: number, rumo: number, vida?: number): Membro {
    const q = this.novo(nome, lado, look, x, z, rumo, vida);
    this.turma.push(q);
    return q;
  }
  /** O que a missão montou na rua (palanque, barricada): some quando quem joga estiver longe. */
  private restos: { onde: P2; fim: () => void }[] = [];
  monta(onde: P2, fim: () => void): void {
    this.restos.push({ onde, fim });
  }
  private limpaRestos(ate: number): void {
    const p = this.c.ctx.player.position;
    this.restos = this.restos.filter((q) => Math.hypot(q.onde.x - p.x, q.onde.z - p.z) < ate || q.fim());
  }
  /** Alguém sai da missão: vai andando (ou correndo) e some fora da vista. */
  solta(q: Membro, para?: P2): void {
    const k = this.turma.indexOf(q);
    if (k >= 0) this.turma.splice(k, 1);
    if (q.caiu) return;
    if (q.como === 'some') return q.fim();
    q.pega(null);
    if (para) q.vai(para, 2.4, 1.5);
    else q.corre();
    this.saindo.push({ m: q, t: 0 });
  }
  /** Cria quem está perto e desfaz quem ficou longe. */
  private povoa(lugares: readonly Lugar[], mapa: Map<number, Membro>, max: number, ate: number, cria: (l: Lugar, i: number) => Membro, some: boolean): void {
    const c = this.c.m.camera.position;
    for (const [i, q] of mapa) if (q.caiu || some || Math.hypot(q.q.x - c.x, q.q.z - c.z) > ate + 25) {
      if (q.caiu && !some && Math.hypot(lugares[i].x - c.x, lugares[i].z - c.z) < ate + 25) continue; // (quem caiu não volta enquanto se está por perto)
      mapa.delete(i);
      q.fim();
    }
    if (some) return;
    for (let i = 0; i < Math.min(max, lugares.length); i++) {
      if (mapa.has(i) || Math.hypot(lugares[i].x - c.x, lugares[i].z - c.z) > ate) continue;
      mapa.set(i, cria(lugares[i], i));
      return; // (um por quadro)
    }
  }
  private umSo(q: Membro | null, l: Lugar, ate: number, aqui: boolean, nome: string, id: string): Membro | null {
    const c = this.c.m.camera.position;
    const d = Math.hypot(l.x - c.x, l.z - c.z);
    if (q && !q.ocupadoEmCena && (d > ate + 20 || (!aqui && d > 14))) {
      q.fim();
      return null;
    }
    if (q || !aqui || d > ate) return q;
    return this.novo(nome, 'bonde', cara(id), l.x, l.z, l.rumo);
  }

  // ------------------------------------------------------------ ajuda para os roteiros

  perto(p: P2, r: number): boolean {
    const v = this.c.m.garage.driving;
    const q = v ? v.position : this.c.ctx.player.position;
    return !this.c.m.interiores.dentro && Math.hypot(q.x - p.x, q.z - p.z) < r;
  }
  get longeDe(): (p: P2) => number {
    const v = this.c.m.garage.driving;
    const q = v ? v.position : this.c.ctx.player.position;
    return (p) => Math.hypot(q.x - p.x, q.z - p.z);
  }
  private carro: Vehicle | null = null;
  /** O carro está nas mãos de quem joga (só durante a missão dele). */
  private emServico = false;
  /** Como o carro ficou, e em que dia: de um dia para o outro a turma conserta e enche o tanque. */
  private estado: { dia: number; dano: number; risco: number; litros: number } | null = null;
  /** Uma vaga livre no acostamento, do lado da barraca. */
  private vaga(): THREE.Vector3 {
    const { garage, city } = this.c.m;
    const [sx, cz] = [Math.sin(CARRO.rumo), Math.cos(CARRO.rumo)];
    let p = new THREE.Vector3();
    for (const k of [0, -7, 7, -14]) {
      const [x, z] = [CARRO.x + sx * k, CARRO.z + cz * k];
      p = new THREE.Vector3(x, city.data.pisoEm(x, z) + 0.3, z);
      if (garage.list.every((v) => v === this.carro || Math.hypot(v.position.x - x, v.position.z - z) > 2.6 + v.spec.half[2])) break;
    }
    return p;
  }
  /** Deixa o carro na vaga, do jeito que ele está hoje. */
  private estaciona(nome: NomeFeito, cor: string): Vehicle {
    const { c } = this;
    if (this.carro && this.carro.modeloId !== nome) this.guardaCarro();
    const onde = this.vaga();
    if (this.carro) this.carro.place(onde, CARRO.rumo);
    else {
      const v = novoVeiculo(c.ctx, { id: 'da-turma', modelo: nome, name: MODELOS[nome].nome, color: cor, pos: onde, heading: CARRO.rumo });
      v.avulso = true;
      v.tranca = () => (this.emServico ? null : [{ label: 'Ver o carro', run: () => c.ctx.hud.toast('É o carro do Bonde do Mirante, e está trancado. Ele só roda em missão.', 4) }]);
      this.carro = c.m.garage.add(v);
    }
    const v = this.carro;
    const e = this.estado?.dia === this.hoje ? this.estado : null;
    [v.dano, v.risco, v.litros, v.visto] = [e?.dano ?? 0, e?.risco ?? 0, e?.litros ?? v.tanque!.litros, null];
    this.estado = null;
    return v;
  }
  private anotaCarro(): void {
    const v = this.carro;
    if (v) this.estado = { dia: this.hoje, dano: v.dano, risco: v.risco, litros: v.litros };
  }
  private guardaCarro(): void {
    const v = this.carro;
    if (!v) return;
    this.anotaCarro();
    if (v.driven) this.c.ctx.player.standUp();
    this.semCarro(v);
    this.c.m.garage.tira(v);
  }
  /** O carro da missão, no acostamento, destrancado. */
  poeCarro(nome: NomeFeito, cor: string): Vehicle {
    const { c } = this;
    for (const v of c.roubados.keys()) if (!v.driven && Math.hypot(v.position.x - CARRO.x, v.position.z - CARRO.z) < 5) c.some(v);
    if (this.carro && this.emServico) this.anotaCarro();
    this.emServico = true;
    return this.estaciona(nome, cor);
  }
  /** Fora de missão: fica trancado na vaga, e a turma busca o que ficou por aí. */
  private cuidaDoCarro(eu: P2): void {
    if (this.emServico) return;
    const longe = (p: P2) => Math.hypot(p.x - eu.x, p.z - eu.z);
    const v = this.carro;
    if (!v) {
      if (this.entrou && longe(CARRO) < 110 && longe(CARRO) > 12) this.estaciona('golaco', '#17191d');
      return;
    }
    const naVaga = Math.hypot(v.position.x - CARRO.x, v.position.z - CARRO.z) < 16;
    if (longe(v.position) > (naVaga ? 170 : 80)) return this.guardaCarro();
    if (this.estado && this.estado.dia !== this.hoje && longe(v.position) > 14) this.estaciona('golaco', '#17191d');
  }
  /** A missão de agora depende deste veículo? */
  usa(v: Vehicle): boolean {
    return this.carro === v || this.doServico.has(v);
  }
  /** Outros veículos da missão (caminhão, viatura): trancados fora dela, somem com quem joga longe. */
  private doServico = new Set<Vehicle>();
  veiculo(modelo: NomeFeito, cor: string, onde: P2, rumo: number, tranca = ''): Vehicle {
    const { c } = this;
    const v = novoVeiculo(c.ctx, { id: `servico-${modelo}`, modelo, name: MODELOS[modelo].nome, color: cor, pos: new THREE.Vector3(onde.x, c.m.city.data.pisoEm(onde.x, onde.z) + 0.3, onde.z), heading: rumo });
    v.avulso = true;
    v.tranca = () => (this.missao && !tranca && !v.piloto ? null : [{ label: 'Ver', run: () => c.ctx.hud.toast(tranca || 'Está trancado. O serviço já acabou.', 4) }]);
    c.m.garage.add(v);
    v.litros = v.tanque?.litros ?? 0;
    this.doServico.add(v);
    this.monta({ get x() { return v.position.x; }, get z() { return v.position.z; } }, () => {
      this.doServico.delete(v);
      if (v.driven) c.ctx.player.standUp();
      this.semCarro(v);
      c.m.garage.tira(v);
    });
    return v;
  }
  /** Este veículo vai deixar de existir (apreendido, vendido): quem está nele desce antes. */
  semCarro(v: Vehicle): void {
    for (const q of this.todos()) q.semCarro(v);
    if (this.carro === v) this.carro = null;
  }
  private espera = new Map<Membro, number>();
  private segue = 0;
  /** Manda cada um para o seu lugar no carro, atrás dele se ele andar. Devolve se já entraram todos. */
  embarca(l: Membro[], v: Vehicle, dt: number): boolean {
    let falta = 0;
    l.forEach((q, i) => {
      if (q.caiu || q.noCarro) return;
      falta++;
      const quieto = Math.abs(v.speed) < 1;
      const t = (this.espera.get(q) ?? 0) + (quieto ? dt : 0);
      this.espera.set(q, t);
      if (q.como !== 'vai' || (!quieto && (this.segue = (this.segue + dt) % 0.6) < dt)) q.entraNoCarro(v, i);
      // (enroscou num muro no caminho: com o carro parado, ninguém fica para fora)
      if (quieto && (t > 22 || (t > 9 && q.q.longe(v.position) < 14))) q.senta(v, i);
    });
    if (!falta) this.espera.clear();
    return !falta;
  }
  /** Se a loja está fechada (ou quase fechando), o tempo passa até ela abrir. */
  ateAbrir(s: Servico, pronto: () => void, folga = 120): void {
    const { clock } = this.c.ctx;
    const daqui = (min: number) => ({ weekday: (clock.weekday + Math.floor((clock.minuteOfDay + min) / 1440)) % 7, hour: ((clock.minuteOfDay + min) % 1440) / 60 });
    const boa = (min: number) => [0, folga / 2, folga].every((k) => atende(s, daqui(min + k) as typeof clock));
    let m = 0;
    while (!boa(m) && m < 3000) m += 15;
    this.passa(m, `Esperando abrir: ${s.nome}`, pronto);
  }
  /** O tempo passa com a tela escura (0 = nem escurece). */
  passa(min: number, texto: string, pronto: () => void, antes?: () => void): void {
    if (!min) return pronto();
    antes?.();
    ocupa();
    this.c.ctx.hud.fade(texto, () => {
      this.c.ctx.clock.advance(min);
      this.c.m.pulou();
      pronto();
    });
  }
  /** Lugares no chão da loja onde se chega andando, longe uns dos outros. */
  cantos(p: Planta, n: number): THREE.Vector3[] {
    return ChaoDaLoja.de(this.c, p).cantos(n, this.c.ctx.player.feet());
  }
  /** Quem chega sem bala para um tiroteio recebe um pouco. */
  municia(n: NomeArma, balas: number): void {
    const { arsenal } = this.c;
    const tem = ORDEM.filter((q) => ARMA[q].jeito !== 'joga').reduce((s, q) => s + arsenal.balas(q) * ARMA[q].dano, 0);
    if (tem < 1600) arsenal.ganha(arsenal.tem.has(n) ? n : 'pistola', balas);
  }

  // ------------------------------------------------------------ a missão

  /** A tela está escura, voltando para o ponto em que parou. */
  private esperando = false;
  comeca(id: NomeMissao, ponto = 0): void {
    const ficha = MISSOES.find((q) => q.id === id)!;
    if (this.missao) this.larga(false);
    this.painel.abre(ficha.nome, ficha.resumo);
    if (!this.teste) this.aoComecar?.();
    this.c.ctx.audio.oneShot('estrela', this.c.ctx.player.position);
    this.limpaRestos(-1);
    const r = ROTEIRO[id](this);
    this.outroDia = false;
    this.missao = { ficha, r, i: -1 };
    this.c.ctx.b.scene.add(this.seta.grupo);
    const p = r.pontos?.[ponto - 1];
    if (p) {
      p.prepara();
      this.missao.i = p.etapa - 1;
      const { onde } = p;
      // (volta direto para perto de onde parou)
      if (onde) return this.passa(5, 'Voltando para onde você parou...', () => {
        const { ctx, m } = this.c;
        m.city.prime(onde.x, onde.z);
        ctx.b.physics.step();
        ctx.player.teleport(new THREE.Vector3(onde.x, m.city.data.pisoEm(onde.x, onde.z) + 1, onde.z));
        this.esperando = false;
        this.anda();
      }, () => (this.esperando = true));
    }
    this.anda();
  }
  /** Modo desenvolvedor: esta missão, já com o cargo e as armas de quem chegou nela. */
  testa(id: NomeMissao, ponto: number, fim: (ok: boolean, motivo: string) => void): void {
    const n = MISSOES.findIndex((q) => q.id === id);
    this.larga(false);
    this.ouviu = this.entrou = true;
    this.feitas = n;
    for (const q of MISSOES.slice(0, n)) if (q.arma) this.c.arsenal.ganha(q.arma, q.municao);
    this.c.arsenal.leu = true;
    this.teste = fim;
    this.comeca(id, ponto);
  }
  /** Uma tarefa que não é do Corisco, com os mesmos passos, setas e explicações. */
  tarefa(nome: string, resumo: string, r: Roteiro, quem: string, fim: () => void): void {
    if (this.missao) this.larga(false);
    this.painel.abre(nome, resumo);
    this.c.ctx.audio.oneShot('estrela', this.c.ctx.player.position);
    this.missao = { ficha: { nome }, r, i: -1, avulsa: { quem, fim } };
    this.c.ctx.b.scene.add(this.seta.grupo);
    this.anda();
  }
  private anda(): void {
    const m = this.missao;
    if (!m) return;
    m.i++;
    const e = m.r.etapas[m.i];
    if (!e) return this.cumpriu();
    this.indo = null;
    // passou de um ponto de volta: se falhar daqui em diante, continua dele
    const k = m.r.pontos?.findIndex((q) => q.etapa === m.i) ?? -1;
    if (k >= 0 && m.ficha.id && !(this.parou?.id === m.ficha.id && this.parou.ponto > k)) {
      this.parou = { id: m.ficha.id, ponto: k + 1 };
      if (m.i) this.c.ctx.hud.toast('Ponto de volta: se der errado, você continua daqui.', 4);
    }
    e.comeca?.();
    if (m.i && this.missao === m) this.c.ctx.audio.oneShot('bip', this.c.ctx.player.position);
  }
  private larga(ok: boolean): void {
    const m = this.missao;
    if (!m) return;
    this.missao = null;
    this.esperando = false;
    m.r.larga?.(ok);
    for (const q of [...this.turma]) {
      if (q.noCarro) q.desce(0);
      this.solta(q);
    }
    const { c } = this;
    c.calmo = false;
    c.fixo = 0;
    c.policia.operacao = false;
    c.arsenal.aoCair = null;
    c.arsenal.aumento = 1;
    this.espera.clear();
    if (this.emServico) {
      const v = this.carro;
      if (v?.driven) {
        v.speed = 0;
        v.leave();
      }
      this.anotaCarro();
      this.emServico = false;
    }
    this.painel.mostra(null);
    this.seta.some();
    this.trilha.some();
    c.m.minimap.paradas = c.m.bigMap.paradas = [];
    this.indo = null;
  }
  private falhou(motivo: string): void {
    const { ficha: { nome }, avulsa } = this.missao!;
    this.larga(false);
    this.c.ctx.audio.oneShot('erro', this.c.ctx.player.position);
    if (this.teste) return this.acabaTeste(false, motivo);
    if (this.outroDia) this.livreEm = this.hoje + 1;
    this.recado = `${motivo} A missão "${nome}" falhou. ${this.outroDia ? 'Hoje não tem mais carro: volte ao Corisco amanhã.' : `Fale com ${avulsa?.quem ?? 'o Corisco'} para tentar de novo.`}`;
    this.outroDia = false;
  }
  private acabaTeste(ok: boolean, motivo: string): void {
    const f = this.teste;
    this.teste = null;
    f?.(ok, motivo);
  }
  private cumpriu(): void {
    const { avulsa } = this.missao!;
    if (avulsa) {
      this.larga(true);
      return avulsa.fim();
    }
    const ficha = this.missao!.ficha as FichaDaMissao;
    const { c } = this;
    this.larga(true);
    const antes = this.cargo;
    this.parou = null;
    this.livreEm = this.hoje + 1;
    this.feitas = Math.max(this.feitas, MISSOES.indexOf(ficha) + 1);
    this.respeito += ficha.respeito;
    if (this.feitas === 5 && MISSOES.indexOf(ficha) === 4) this.recado = 'Você ficou famoso no morro. Por ali ninguém mais dá emprego, mas longe dali contratam normalmente.';
    c.ctx.wallet.earn(ficha.dinheiro);
    if (ficha.arma) c.arsenal.ganha(ficha.arma, ficha.municao);
    const primeira = !c.arsenal.leu && !!ficha.arma;
    if (primeira) c.arsenal.atual = ficha.arma!;
    c.ctx.audio.oneShot('estrela', c.ctx.player.position);
    const p = this.proxima;
    c.placar.abre({
      titulo: 'MISSÃO CUMPRIDA',
      estrelas: null,
      explica: true,
      fala: `Corisco: "${ficha.id === 'fuga' ? 'Dirigiu como gente grande! Toma, isso aqui agora é teu.' : ficha.id === 'alvo' ? 'De longe assim? Tu é diferente. Fica com o rifle.' : NO_FIM[ficha.id] ?? 'Trabalho bonito! O morro sabe quem é tu agora.'}"`,
      linhas: [
        ...(ficha.arma ? [['Arma nova', ARMA[ficha.arma].nome] as [string, string]] : []),
        ['Dinheiro', brl(ficha.dinheiro)],
        ['Respeito', `+${ficha.respeito} (agora ${this.respeito})`],
        ...[this.brinde?.(this.feitas)].filter((q): q is [string, string] => !!q),
        ['Cargo', this.cargo === antes ? this.cargo : `${this.cargo}. Você subiu!`],
        ['E agora', p ? `Por hoje chega. Próxima com o Corisco: ${p.nome}, amanhã ${NA_HORA[p.hora]}` : 'A praça é do Bonde e a cidade está em paz. As lojas continuam por aí'],
      ],
      botao: 'Boa!',
    }, () => {
      if (this.teste) return this.acabaTeste(true, '');
      if (primeira) c.arsenal.vendedor.ensina();
    });
  }

  private naMissao(dt: number): void {
    const m = this.missao;
    if (!m || this.esperando) return;
    const { c } = this;
    const { player } = c.ctx;
    if (c.preso || c.cena) return this.falhou(c.preso ? 'Você foi preso.' : 'Você se lascou.');
    m.r.cada?.(dt);
    const ruim = m.r.vigia?.() ?? '';
    if (ruim) return this.falhou(ruim);
    const e: Etapa | undefined = m.r.etapas[m.i];
    if (!e) return;
    e.cada?.(dt);
    if (e.feito()) return this.anda();
    const de = <T,>(q: T | (() => T) | undefined): T | undefined => (typeof q === 'function' ? (q as () => T)() : q);
    this.painel.mostra({ titulo: m.ficha.nome, texto: de(e.texto)!, dica: de(e.dica), barra: e.barra?.() ?? null, urgente: e.urgente?.() });
    // para onde ir
    const a = e.alvo?.() ?? null;
    const v = c.m.garage.driving;
    const p = v ? v.position : player.position;
    const fora = !c.m.interiores.dentro;
    if (!a) {
      this.seta.aponta(null);
      if (this.indo) (this.trilha.some(), (this.indo = null));
    } else {
      const y = a.y ?? c.m.city.data.pisoEm(a.x, a.z);
      this.seta.aponta(new THREE.Vector3(a.x, y, a.z), e.alto ?? 2.3);
      const longe = Math.hypot(a.x - p.x, a.z - p.z);
      if (e.semRua && this.indo) (this.trilha.some(), (this.indo = null));
      if (fora && !e.semRua && longe > 45 && (!this.indo || Math.hypot(this.indo.x - a.x, this.indo.z - a.z) > 12)) {
        this.indo = { x: a.x, z: a.z };
        this.trilha.vai(p, a, v ? { x: Math.sin(v.heading), z: Math.cos(v.heading) } : null);
      } else if (this.indo && longe < 25) (this.trilha.some(), (this.indo = null));
    }
    c.m.minimap.paradas = c.m.bigMap.paradas = !fora ? [] : [...(e.pontos?.() ?? []).map((q) => ({ x: q.x, z: q.z, n: '', cor: '#e8741c' })), ...(a ? [{ x: a.x, z: a.z, n: '!', cor: '#1f4f8f' }] : [])];
    this.seta.update(dt, c.m.camera, c.arsenal.luneta ? 45 : 22);
    if (this.indo) this.trilha.update(dt, p, v ? { x: Math.sin(v.heading), z: Math.cos(v.heading) } : null, fora);
  }

  // ------------------------------------------------------------ cada quadro

  camera(dt: number): boolean {
    if (!this.cena) return false;
    this.cena.camera(this.c.m.camera, dt);
    return true;
  }

  update(dt: number): void {
    const { c } = this;
    const { ctx, m } = c;
    const cel = m.celular;
    const dentro = !!m.interiores.dentro;
    const h = ctx.clock.hour;
    this.viz = this.umSo(this.viz, VIZINHO, 45, h >= 6.5 && h < 21.5 && !dentro, 'Cadim', 'cadim');
    this.chefe = this.umSo(this.chefe, PONTO, 60, !dentro && this.missao?.ficha.id !== 'resgate' && this.missao?.ficha.id !== 'final', 'Corisco', 'corisco');
    const rua = this.missao?.ficha.id;
    const op = this.missao?.ficha.id === 'resiste';
    this.povoa(POSTOS, this.morro, op ? 0 : cel ? 2 : 5, 55, (l, i) => this.novo('Bonde', 'bonde', doBonde(i), l.x, l.z, l.rumo), op || dentro);
    this.povoa(POSTOS_DO_TRILHO, this.praca, cel ? 3 : 5, 75, (l, i) => {
      // (depois da última missão, a praça é do Bonde)
      if (this.feitas >= 9) return this.novo('Bonde', 'bonde', doBonde(i + 1), l.x, l.z, l.rumo);
      const q = this.novo('Trilho', 'trilho', doTrilho(i), l.x, l.z, l.rumo, 60);
      q.aoLevar = (eu) => eu && (this.raiva = 1);
      q.aoCair = (eu) => eu && c.fez('baleou', q.q.pos, 1);
      return q;
    }, rua === 'trilho' || rua === 'final' || dentro);
    this.cena?.update(dt);
    if (this.cena) return;
    for (const q of this.todos()) q.update(dt);
    if (cel) for (const q of [...this.todos().map((o) => o.q), ...c.policia.oficiais.map((o) => o.q)]) q.sombra(q.longe(m.camera.position) < 9);
    for (const s of [...this.saindo]) {
      s.t += dt;
      const d = s.m.q.longe(m.camera.position);
      if (s.m.caiu || d > 75 || (s.t > 5 && d > 18 && m.transito.escondido(s.m.q.x, s.m.q.z)) || s.t > 40) (s.m.fim(), this.saindo.splice(this.saindo.indexOf(s), 1));
    }
    this.naMissao(dt);
    if (!this.missao && this.restos.length) this.limpaRestos(170);
    if (!dentro && !c.cena && !c.preso && !ocupado()) this.cuidaDoCarro(ctx.player.position);
    if (this.recado && !c.cena && !c.placar.aberto) {
      ctx.hud.toast(this.recado, 8);
      this.recado = '';
    }
    if (dentro || c.preso || c.cena) return;
    const eu = ctx.player.position;
    // o vizinho chama quem passa
    if (!this.ouviu && this.viz && (this.chamou -= dt) < 0 && this.viz.q.longe(eu) < 16 && !m.garage.driving && !c.nivel) {
      this.chamou = 90;
      ctx.hud.toast('Cadim, o vizinho: "Ei! Chega aqui um instante, deixa eu te contar uma coisa."', 6);
    }
    // o olheiro vê quem chega no morro
    const noMorro = Math.hypot(eu.x - PONTO.x, eu.z - PONTO.z);
    if (noMorro > 120) this.saudou = false;
    else if (noMorro < 34 && !this.saudou && !this.missao) {
      this.saudou = true;
      ctx.audio.oneShot('apito', new THREE.Vector3(POSTOS[1].x, eu.y, POSTOS[1].z));
      ctx.hud.toast(this.entrou ? 'Olheiro: "É dos nosso! Pode chegar."' : 'Olheiro: "Tem gente nova subindo. Quer o quê aqui? Fala com o Corisco."', 4);
    }
    this.noRival(dt, eu);
  }

  /** Quem é do Bonde na praça da Turma do Trilho: primeiro o aviso, depois o tiro. */
  private noRival(dt: number, eu: THREE.Vector3): void {
    const d = Math.hypot(eu.x - PRACA.x, eu.z - PRACA.z);
    if (this.feitas >= 9 || this.missao?.ficha.id === 'trilho' || this.missao?.ficha.id === 'final' || !this.praca.size) return void (this.raiva = 0);
    if (d > 85) this.raiva = 0;
    else if (this.entrou && d < PRACA.raio && this.raiva < 1) {
      if (!this.raiva) this.c.ctx.hud.toast(`${TRILHO}: "Olha o moleque do Bonde! Some da nossa praça!"`, 4);
      this.raiva = Math.min(1, this.raiva + dt / 5);
    } else if (this.raiva < 1) this.raiva = Math.max(0, this.raiva - dt / 8);
    for (const q of this.praca.values()) if (!q.caiu) {
      if (this.raiva >= 1 && q.como !== 'luta') q.luta('pistola');
      else if (this.raiva <= 0 && q.como === 'luta') (q.pega(null), (q.como = 'posto'));
    }
  }

  /** Um tiro da polícia que ia em quem joga pode ir em quem está do lado dele. */
  desvia(o: { q: { x: number; z: number }; arma: Parameters<Crime['arsenal']['atiraNo']>[0] | null }, dano: number): boolean {
    if (!this.c.policia.operacao || !o.arma || Math.random() > 0.45) return false;
    const l = this.turma.filter((q) => q.lado === 'bonde' && !q.caiu && q.como === 'luta' && q.q.longe(o.q) < 30);
    if (!l.length) return false;
    this.c.arsenal.atiraNo(o.arma, this.vivo(sorteia(l)), dano, 0.35);
    return true;
  }

  // ------------------------------------------------------------ jogo salvo

  guarda(): Dados {
    return { ouviu: this.ouviu, entrou: this.entrou, feitas: this.feitas, respeito: this.respeito, x9: this.x9, livreEm: this.livreEm, parou: this.parou ? [this.parou.id, this.parou.ponto] : [] };
  }
  volta(d: Dados): void {
    this.cena?.larga(false);
    this.acabaFala(null);
    this.larga(false);
    for (const s of this.saindo.splice(0)) s.m.fim();
    this.ouviu = d.ouviu === true;
    this.entrou = d.entrou === true;
    this.feitas = inteiro(d.feitas, 0, 0, MISSOES.length);
    this.respeito = inteiro(d.respeito, 0, 0, 1e6);
    this.livreEm = inteiro(d.livreEm, 0, 0);
    this.x9 = inteiro(d.x9, 0, 0, 2);
    const [id, ponto] = lista(d.parou);
    const ficha = MISSOES.find((q) => q.id === id);
    this.parou = ficha ? { id: ficha.id, ponto: inteiro(ponto, 0, 0, (ficha.pontos?.length ?? 1) - 1) } : null;
    this.teste = null;
    this.limpaRestos(-1);
    this.guardaCarro();
    this.estado = null;
    this.raiva = 0;
    this.recado = '';
    this.chamou = 12;
    this.saudou = false;
    this.poeNoMapa();
  }
}
