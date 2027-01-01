import * as THREE from 'three';
import { dados, inteiro, lista, num, type Dados, type Parte } from '../core/Salvo';
import type { GameClock } from '../core/GameClock';
import type { Action } from '../interaction/Interaction';
import { COMPANHIA, ContaDaCasa, PowerMeter, Relogio, type Household } from '../economy/Household';
import { brl } from '../economy/Wallet';
import type { Celular } from '../celular/Celular';
import type { Papel } from '../ui/Papel';
import type { Opcao } from '../ui/Escolha';
import type { Roupas } from '../world/casa/roupa';
import { ocupa, ocupado, passaTempo, sorteia } from '../world/comercio/util';
import type { Servico } from '../world/servicos/dados';
import type { CtxServico } from '../world/servicos/Planta';
import type { Interiores } from '../world/servicos/Interiores';
import type { Planta } from '../world/servicos/Planta';
import type { Garagens } from './Garagens';
import type { NaRua } from './naRua';
import { Visitas } from './Visitas';
import { CASAS, CORRETORA, DE_ALUGUEL, MOVEIS, NOME_DA_VAGA, PARCELAS, PERDE, QUADROS_A_VENDA, SEMANA, TINTA, TINTAS, casaDe, casaDoServico, entrada, parcela, type CasaAVenda, type IdCasa, type Moradia, type Vaga } from './dados';

const LONGE = { x0: 1e6, x1: 1e6, z0: 1e6, z1: 1e6 };
const semMais = (t: string) => t[0].toUpperCase() + t.slice(1);

/** O que os objetos de uma casa comprada guardam (panela no fogo, copos no filtro...): fica com ela, mesmo desmontada. */
export class SalvoDaCasa {
  dados: Dados = {};
  private partes = new Map<string, Parte>();
  parte(nome: string, p: Parte): void {
    // (a roupa do corpo é de quem veste, não da casa)
    if (nome === 'roupa') return;
    this.partes.set(nome, p);
    if (nome in this.dados) p.volta(dados(this.dados[nome]));
  }
  guarda(): Dados {
    for (const [nome, p] of this.partes) this.dados[nome] = p.guarda();
    return this.dados;
  }
  solta(): void {
    this.guarda();
    this.partes.clear();
  }
}

/** Uma casa que é do jogador. */
export class CasaPropria {
  readonly meter = new PowerMeter(LONGE);
  readonly agua = new Relogio(LONGE);
  readonly contas: ContaDaCasa[];
  readonly salvo = new SalvoDaCasa();
  /** Parcelas que faltam, quanto é cada uma e o dia da próxima (nulo: quitada). */
  divida: { faltam: number; valor: number; vence: number } | null = null;
  moveis: Partial<Record<Vaga, number>> = {};
  /** Tinta de cada cômodo (0 = a da casa). */
  tintas: Record<string, number> = {};

  constructor(readonly c: CasaAVenda) {
    this.contas = [new ContaDaCasa('luz', this.meter), new ContaDaCasa('agua', this.agua)];
    for (const q of this.contas) q.casa = c.nome;
  }
}

export interface MundoDosImoveis {
  household: Household;
  interiores: Interiores;
  lista: Servico[];
  celular: Celular;
  papel: Papel;
  roupas: () => Roupas;
  salvaAgora: () => void;
  marca: (x: number, z: number) => void;
  /** O meio de um prédio do mapa (medidas do jogo). */
  meio: (bloco: string, indice: number) => { x: number; z: number };
  /** Monta o bairro em volta deste ponto da rua. */
  chega: (p: THREE.Vector3) => void;
  /** A câmera fica atrás de quem olha para `rumo`. */
  olha: (rumo: number) => void;
}

/** Casas à venda e compradas: visita com o corretor, prestação, contas, mobília e onde o jogador mora. */
export class Imoveis implements Parte {
  readonly minhas = new Map<IdCasa, CasaPropria>();
  moro: Moradia = DE_ALUGUEL;
  /** Visitando com o corretor. */
  visita: IdCasa | null = null;
  /** Já entrou nesta (o corretor conta o que ela tem uma vez). */
  private dia = -1;
  private avisados = new Set<string>();
  /** Mudou quem é dono de quê (as placas da rua se refazem). */
  mudou: () => void = () => undefined;
  readonly visitas: Visitas;
  garagens: Garagens | null = null;
  naRua: NaRua | null = null;
  /** Onde se fica em pé na garagem de cada casa montada. */
  readonly naGaragem = new WeakMap<Planta, THREE.Vector3>();
  private subindo = false;
  private manga = { dia: -1, n: 0 };

  constructor(
    readonly ctx: CtxServico,
    readonly m: MundoDosImoveis,
  ) {
    this.visitas = new Visitas(ctx, this);
  }
  meioDoPredio(bloco: string, indice: number): { x: number; z: number } {
    return this.m.meio(bloco, indice);
  }

  minha(id: IdCasa): CasaPropria | undefined {
    return this.minhas.get(id);
  }
  servico(id: IdCasa): Servico {
    return this.m.lista.find((s) => s.id === casaDe(id).servico)!;
  }
  get corretora(): Servico {
    return this.m.lista.find((s) => s.id === CORRETORA.servico)!;
  }

  // ------------------------------------------------------------------ portas

  /** Por que não dá para entrar nesta porta (nulo: pode). */
  tranca(s: Servico): string | null {
    const c = casaDoServico(s.id);
    if (!c || this.minhas.has(c.id) || this.visita === c.id) return null;
    return `${c.nome}: à venda por ${brl(c.preco)}. Para visitar, fale com ${CORRETORA.corretor} na ${CORRETORA.nome}, no Centro.`;
  }
  /** O que dá para fazer na porta de uma casa que ainda não é sua. */
  naPorta(_: Servico, bate: () => void): Action[] {
    return [{ label: 'Ler a placa', run: bate }, { label: 'Marcar a corretora no mapa', run: () => this.marcaCorretora() }];
  }
  marcaCorretora(): void {
    const p = this.corretora.portas[0];
    this.m.marca(p.x, p.z);
    this.ctx.hud.toast(`${CORRETORA.nome} está marcada no mapa. Abre de segunda a sexta das 8h às 18h, e sábado até as 13h.`, 5);
  }
  /** Saiu do interior: a visita acabou. */
  saiu(): void {
    if (this.subindo) return;
    this.visitas.acabou();
    this.ctx.noite?.festa.saiu();
    if (!this.visita) return;
    const c = casaDe(this.visita);
    this.visita = null;
    if (!this.minhas.has(c.id)) this.ctx.hud.toast(`${CORRETORA.corretor}: "Gostou? ${c.nome}, ${brl(c.preco)}. É só passar na corretora!"`, 6);
  }

  // ------------------------------------------------------------------ corretora

  /** A lista de casas, na mesa do corretor. */
  mostra(): void {
    const { ctx } = this;
    ctx.escolha.open(CORRETORA.nome.toUpperCase(), `${CORRETORA.corretor}: "Tenho cinco beleza de casa. Qual te interessa?" Você tem ${brl(ctx.wallet.cents)}.`, [
      ...this.dividas().map((d) => this.linhaDaParcela(d)),
      ...CASAS.map((c): Opcao => {
        const q = this.minhas.get(c.id);
        return { nome: `${c.nome}: ${q ? 'é sua' : brl(c.preco)}`, detalhe: q ? (q.divida ? `Faltam ${q.divida.faltam} parcelas de ${brl(q.divida.valor)}` : 'Quitada') : `${c.bairro} · ${c.propaganda}`, cor: q ? '#2b8a3e' : '#c2703f', botao: 'Ver', faz: () => this.uma(c) };
      }),
      { nome: 'Negócios à venda', detalhe: 'Banca, lava-jato, sorveteria e pousada', cor: '#7a3a8a', botao: 'Ver', faz: () => ctx.negocios?.mostra() },
    ]);
  }
  uma(c: CasaAVenda): void {
    const { ctx } = this;
    const porta = this.servico(c.id).portas[0];
    const mapa: Opcao = { nome: 'Marcar no mapa', detalhe: c.bairro, cor: '#c62828', botao: 'Marcar', faz: () => { this.m.marca(porta.x, porta.z); ctx.hud.toast(`${c.nome} está marcada no mapa.`); } };
    const q = this.minhas.get(c.id);
    if (q) return ctx.escolha.open(c.nome.toUpperCase(), `${CORRETORA.corretor}: "Essa já é tua! E aí, tá gostando?"`, [mapa, ...(this.moro === c.id ? [] : [{ nome: 'Morar nela', detalhe: 'Você passa a acordar lá', cor: '#2b8a3e', botao: 'Morar', faz: () => this.mora(c.id) }])]);
    ctx.escolha.open(c.nome.toUpperCase(), `${CORRETORA.corretor}: "${c.propaganda}" ${brl(c.preco)}. Você tem ${brl(ctx.wallet.cents)}.`, [
      { nome: 'Visitar agora', detalhe: `${CORRETORA.corretor} te leva e mostra tudo por dentro`, cor: '#2c63b8', botao: 'Ir', faz: () => this.visitar(c.id) },
      ...this.jeitosDeComprar(c),
      mapa,
    ]);
  }
  /** À vista ou em parcelas (na corretora e durante a visita). */
  jeitosDeComprar(c: CasaAVenda): Opcao[] {
    const [e, p] = [entrada(c.preco), parcela(c.preco)];
    return [
      { nome: `Comprar à vista: ${brl(c.preco)}`, detalhe: 'A chave é sua na hora', cor: '#2b8a3e', botao: 'Comprar', faz: () => this.compra(c, false) },
      { nome: `Entrada de ${brl(e)} e ${PARCELAS} parcelas de ${brl(p)}`, detalhe: `Uma por semana. Com mais de ${PERDE} dias de atraso, perde a casa`, cor: '#c77a00', botao: 'Assinar', faz: () => this.compra(c, true) },
    ];
  }
  compra(c: CasaAVenda, emParcelas: boolean): boolean {
    const { ctx } = this;
    if (this.minhas.has(c.id)) return false;
    const quanto = emParcelas ? entrada(c.preco) : c.preco;
    if (!ctx.wallet.pay(quanto)) {
      ctx.hud.toast(`${CORRETORA.corretor}: "Precisa de ${brl(quanto)} e tu tem ${brl(ctx.wallet.cents)}. Junta mais um pouco que eu seguro ela pra ti."`, 6);
      return false;
    }
    const q = this.nova(c.id);
    for (const e of q.contas) e.nextReading = ctx.clock.day + SEMANA;
    if (emParcelas) q.divida = { faltam: PARCELAS, valor: parcela(c.preco), vence: ctx.clock.day + SEMANA };
    ctx.audio.oneShot('gaveta', ctx.player.feet());
    const dentro = this.visita === c.id;
    this.visita = null;
    this.m.interiores.esquece(this.servico(c.id));
    if (dentro) this.m.interiores.refazDentro();
    this.mudou();
    this.m.interiores.esquece(this.corretora);
    const vence = q.divida ? ` A primeira parcela vence dia ${ctx.clock.dateOf(q.divida.vence)}: paga aqui ou na lotérica.` : '';
    ctx.hud.toast(`Parabéns! ${semMais(c.curto)} é sua!${vence} Para morar nela, use o chaveiro perto da porta.`, 8);
    ctx.radio?.conta('casa', this.servico(c.id).portas[0], c.curto);
    this.m.salvaAgora();
    return true;
  }
  private nova(id: IdCasa): CasaPropria {
    const q = new CasaPropria(casaDe(id));
    this.minhas.set(id, q);
    return q;
  }

  /** Vai com o corretor: a tela escurece e os dois já estão dentro da casa. */
  visitar(id: IdCasa): void {
    const { ctx } = this;
    const s = this.servico(id);
    ocupa();
    ctx.hud.fade(`${CORRETORA.corretor} te leva de carro...`, () => {
      ctx.clock.advance(25);
      this.m.interiores.larga();
      this.visita = id;
      this.chegaNaRua(s);
      this.m.interiores.poe(s, s.portas[0]);
      ctx.hud.toast(`${CORRETORA.corretor}: "Pode entrar, fica à vontade! Eu vou contigo."`, 5);
    }, 700);
  }

  /** A rua desta casa fica pronta (é ela que aparece nas janelas). */
  private chegaNaRua(s: Servico): void {
    const { x, y, z } = s.portas[0];
    this.m.chega(new THREE.Vector3(x, y, z));
  }

  /** Terminou de olhar: os dois voltam para a loja. */
  voltaDaVisita(): void {
    const { ctx } = this;
    ocupa();
    ctx.hud.fade('Voltando para a corretora...', () => {
      ctx.clock.advance(25);
      this.subindo = true;
      this.m.interiores.larga();
      this.subindo = false;
      this.visita = null;
      const s = this.corretora;
      this.chegaNaRua(s);
      this.m.interiores.poe(s, s.portas[0]);
      ctx.hud.toast(`${CORRETORA.corretor}: "E aí, qual vai ser?"`, 4);
    }, 700);
  }

  // ------------------------------------------------------------------ o que se faz em casa

  /** O chaveiro perto da porta. */
  cuida(id: IdCasa, salas: [string, string][]): void {
    const { ctx } = this;
    const q = this.minhas.get(id)!;
    const deve = this.deveDa(q, ctx.clock);
    ctx.escolha.open(q.c.nome.toUpperCase(), deve.length ? deve.map((d) => d.texto.replace(`${q.c.nome}: `, '')).join(' · ') : 'Tudo em dia por aqui.', [
      { nome: 'Arrumar a casa', detalhe: 'Trocar móveis, quadros e a cor das paredes', cor: '#8a5f38', botao: 'Arrumar', faz: () => this.arruma(id, salas) },
      { nome: 'Chamar visita', detalhe: 'Amigos e namoradas', cor: '#c0506a', botao: 'Chamar', faz: () => this.visitas.convida(id) },
      ...(ctx.noite ? [ctx.noite.festa.opcao(id)] : []),
      { nome: 'Onde morar', detalhe: this.moro === id ? 'Você mora aqui' : 'Você ainda não mora aqui', cor: '#2b8a3e', botao: 'Escolher', faz: () => this.escolheOndeMorar() },
      ...(q.divida ? [this.linhaDaParcela(q)] : []),
      { nome: 'Guardar o jogo', detalhe: 'Salva agora', cor: '#2c63b8', botao: 'Guardar', faz: () => { this.m.salvaAgora(); ctx.hud.toast('Jogo guardado.', 3); } },
    ]);
  }
  /** O ponto da cama da casa onde mora (a da Dona Socorro é com o PlayerHouse). */
  acordaEm(): Servico | null {
    return this.moro === DE_ALUGUEL ? null : this.servico(this.moro);
  }
  sobeNaLaje(): void {
    const { ctx } = this;
    const { chegada } = this.naRua!;
    ocupa();
    ctx.hud.fade('Subindo...', () => {
      this.subindo = true;
      this.m.interiores.larga();
      this.subindo = false;
      this.m.chega(chegada.pos);
      ctx.player.teleport(chegada.pos.clone().setY(chegada.pos.y + 0.97));
      ctx.player.facing = chegada.olha;
      this.m.olha(chegada.olha);
    }, 450);
  }
  desceDaLaje(): void {
    const { ctx } = this;
    const s = this.servico('morro');
    const dentro = this.minhas.has('morro') || this.visita === 'morro';
    ocupa();
    ctx.hud.fade('Descendo...', () => {
      if (ctx.player.anchor) ctx.player.standUp();
      this.m.interiores.poe(s, s.portas[0]);
      if (!dentro) return this.m.interiores.volta();
      const { origem } = this.m.interiores.dentro!;
      ctx.player.teleport(new THREE.Vector3(origem.x - 1.9, origem.y + 0.97, origem.z - 3.4));
      this.m.interiores.vira(Math.PI / 2);
    }, 450);
  }
  /** Assa o que tiver na sacola. */
  acoesDoChurrasco(): Action[] {
    return [{ label: 'Fazer um churrasco', run: () => this.churrasco() }];
  }
  churrasco(): void {
    const { ctx } = this;
    const o = (['linguica', 'carne'] as const).find((q) => ctx.wallet.count(q) > 0);
    if (!o) return ctx.hud.toast('Falta a carne! O açougue vende carne e linguiça.', 5);
    const deu = passaTempo(ctx, 'O cheiro já chegou nos vizinhos...', 45, 22, () => `${o === 'carne' ? 'Carne no ponto' : 'Linguiça douradinha'}, com farofa. ${sorteia(['O vizinho gritou do muro: "Sobrou?"', 'Dava até para vender espetinho.', 'Domingo de verdade!'])}`);
    if (!deu) return;
    ctx.wallet.removeItem(o);
    ctx.needs?.add('fome', o === 'carne' ? 60 : 45);
    ctx.needs?.add('sede', -8);
  }
  /** Duas pencas por dia. */
  pegaManga(): Action[] {
    const { ctx } = this;
    if (!this.minhas.has('quintal')) return [{ label: 'Olhar a mangueira', run: () => ctx.hud.toast('Carregada de manga! Se a casa fosse sua...', 4) }];
    return [{ label: 'Pegar manga', run: () => {
      const { day } = ctx.clock;
      if (this.manga.dia !== day) this.manga = { dia: day, n: 0 };
      if (this.manga.n >= 2) return ctx.hud.toast('As que sobraram ainda estão verdes. Amanhã tem mais.', 4);
      this.manga.n++;
      ctx.wallet.addItem('manga');
      ctx.audio.oneShot('click', ctx.player.feet());
      ctx.hud.toast('Três mangas maduras na sacola.', 4);
    } }];
  }

  // ------------------------------------------------------------------ prestação

  dividas(): CasaPropria[] {
    return [...this.minhas.values()].filter((q) => q.divida);
  }
  linhaDaParcela(q: CasaPropria): Opcao {
    const d = q.divida!;
    return { nome: `Parcela de ${brl(d.valor)}`, detalhe: `${q.c.nome} · faltam ${d.faltam} · vence ${this.ctx.clock.dateOf(d.vence)}`, cor: '#7a5a2a', botao: 'Pagar', faz: () => this.pagaParcela(q) };
  }
  pagaParcela(q: CasaPropria): boolean {
    const { ctx } = this;
    const d = q.divida;
    if (!d) return false;
    if (!ctx.wallet.pay(d.valor)) {
      ctx.hud.toast(`A parcela é ${brl(d.valor)}, e você só tem ${brl(ctx.wallet.cents)}.`, 5);
      return false;
    }
    ctx.audio.oneShot('gaveta', ctx.player.feet());
    d.faltam--;
    d.vence += SEMANA;
    if (d.faltam <= 0) {
      q.divida = null;
      ctx.hud.toast(`Última parcela paga! ${semMais(q.c.curto)} está quitada: ninguém tira mais.`, 7);
    } else ctx.hud.toast(`Parcela paga. Faltam ${d.faltam}. A próxima vence dia ${ctx.clock.dateOf(d.vence)}.`, 5);
    return true;
  }
  private perde(q: CasaPropria): void {
    this.garagens?.esvazia(q.c.id);
    this.minhas.delete(q.c.id);
    if (this.moro === q.c.id) this.mora(DE_ALUGUEL, true);
    this.m.interiores.esquece(this.servico(q.c.id));
    if (this.m.interiores.dentro?.s === this.servico(q.c.id)) this.m.interiores.volta();
    this.mudou();
    this.ctx.hud.toast(`${CORRETORA.corretor}: "Foram ${PERDE} dias de atraso. ${semMais(q.c.curto)} voltou para a corretora." Você perdeu a casa.`, 9);
  }

  // ------------------------------------------------------------------ onde mora

  mora(onde: Moradia, calado = false): void {
    if (this.moro === onde) return;
    this.moro = onde;
    this.m.household.pausado = onde !== DE_ALUGUEL;
    if (!calado) this.ctx.hud.toast(onde === DE_ALUGUEL ? 'Você voltou a morar na casa da Dona Socorro. O aluguel volta a contar.' : `Agora você mora aqui: ${casaDe(onde).nome}. O aluguel da Dona Socorro fica parado enquanto isso.`, 7);
  }
  escolheOndeMorar(): void {
    const op = (id: Moradia, nome: string, detalhe: string): Opcao => ({ nome, detalhe: this.moro === id ? 'Você mora aqui' : detalhe, cor: this.moro === id ? '#2b8a3e' : '#8a5a8a', apagada: this.moro === id, botao: 'Morar', faz: () => this.mora(id) });
    this.ctx.escolha.open('ONDE MORAR', 'É onde você acorda se passar mal, e para onde volta. As outras casas continuam suas.', [...[...this.minhas.values()].map((q) => op(q.c.id, q.c.nome, q.c.bairro)), op(DE_ALUGUEL, 'Casa da Dona Socorro', 'De aluguel, R$ 150,00 por semana')]);
  }

  // ------------------------------------------------------------------ mobília e tinta

  /** O que está em cada lugar (na visita, o que vem com a casa). */
  movel(id: IdCasa, v: Vaga): number {
    return this.minhas.get(id)?.moveis[v] ?? (id === 'luxo' && !v.startsWith('quadro') ? 1 : v === 'quadro1' ? 1 : 0);
  }
  tinta(id: IdCasa, sala: string): number {
    return this.minhas.get(id)?.tintas[sala] ?? 0;
  }
  arruma(id: IdCasa, salas: [string, string][]): void {
    const { ctx } = this;
    const vagas: Vaga[] = ['sofa', 'cama', 'tv', 'geladeira', 'som', 'quadro1', 'quadro2', 'quadro3'];
    ctx.escolha.open('ARRUMAR A CASA', `Escolha o que trocar. A loja entrega na hora. Você tem ${brl(ctx.wallet.cents)}.`, [
      ...vagas.map((v): Opcao => ({ nome: NOME_DA_VAGA[v], detalhe: `Agora: ${this.nomeDo(v, this.movel(id, v))}`, cor: '#8a5f38', botao: 'Trocar', faz: () => this.trocaMovel(id, v) })),
      ...salas.map(([sala, nome]): Opcao => ({ nome: `Pintar: ${nome}`, detalhe: `Agora: ${TINTAS[this.tinta(id, sala)][0].toLowerCase()} · ${brl(TINTA)}`, cor: '#2c63b8', botao: 'Pintar', faz: () => this.pinta(id, sala, nome) })),
    ]);
  }
  private nomeDo(v: Vaga, n: number): string {
    return (v.startsWith('quadro') ? QUADROS_A_VENDA[n][0] : MOVEIS[v as keyof typeof MOVEIS][n].nome).toLowerCase();
  }
  private trocaMovel(id: IdCasa, v: Vaga): void {
    const { ctx } = this;
    const agora = this.movel(id, v);
    const todos = v.startsWith('quadro') ? QUADROS_A_VENDA.map(([nome, , preco]) => ({ nome, detalhe: preco ? 'Para a parede' : 'Tirar o que está lá', preco })) : MOVEIS[v as keyof typeof MOVEIS];
    ctx.escolha.open(NOME_DA_VAGA[v].toUpperCase(), `Você tem ${brl(ctx.wallet.cents)}.`, todos.map((q, i): Opcao => ({ nome: `${q.nome}${q.preco ? `: ${brl(q.preco)}` : ''}`, detalhe: i === agora ? 'É o que está aí agora' : q.detalhe, cor: i === agora ? '#2b8a3e' : '#8a5f38', apagada: i === agora, botao: q.preco ? 'Comprar' : 'Usar', faz: () => this.poeMovel(id, v, i, q.preco) })));
  }
  poeMovel(id: IdCasa, v: Vaga, n: number, preco: number): boolean {
    return this.reforma(id, preco, v.startsWith('quadro') ? 'Pendurando...' : 'Chegou o caminhão da loja...', (q) => void (q.moveis[v] = n));
  }
  private pinta(id: IdCasa, sala: string, nome: string): void {
    const agora = this.tinta(id, sala);
    this.ctx.escolha.open(`PINTAR: ${nome.toUpperCase()}`, `Cada mão de tinta custa ${brl(TINTA)}. Você tem ${brl(this.ctx.wallet.cents)}.`, TINTAS.map(([cor, , cima], i): Opcao => ({ nome: cor, detalhe: i === agora ? 'É a cor de agora' : '', cor: cima || '#e8dcc0', apagada: i === agora, botao: 'Pintar', faz: () => this.poeTinta(id, sala, i) })));
  }
  poeTinta(id: IdCasa, sala: string, n: number): boolean {
    return this.reforma(id, TINTA, 'Passando a tinta...', (q) => void (q.tintas[sala] = n));
  }
  private reforma(id: IdCasa, preco: number, texto: string, faz: (q: CasaPropria) => void): boolean {
    const { ctx } = this;
    const q = this.minhas.get(id);
    if (!q) return false;
    if (!ctx.wallet.pay(preco)) {
      ctx.hud.toast(`Custa ${brl(preco)}, e você só tem ${brl(ctx.wallet.cents)}.`, 5);
      return false;
    }
    ocupa();
    faz(q);
    ctx.hud.fade(texto, () => {
      ctx.clock.advance(30);
      this.m.interiores.refazDentro();
      ctx.audio.oneShot('door', ctx.player.feet());
      ctx.needs?.add('diversao', 8);
      ctx.hud.toast('Prontinho! Ficou bonito.', 3);
    }, 700);
    return true;
  }

  // ------------------------------------------------------------------ o tempo passa

  /** Todas as contas de luz e água das casas compradas. */
  contas(): ContaDaCasa[] {
    return [...this.minhas.values()].flatMap((q) => q.contas);
  }
  private avisa(chave: string, texto: string): void {
    if (this.avisados.has(chave)) return;
    this.avisados.add(chave);
    this.ctx.hud.toast(texto, 7);
  }

  update(horas: number): void {
    const { day } = this.ctx.clock;
    // (desceu da laje por outro caminho no meio da visita)
    if (this.visita && !this.m.interiores.dentro && !ocupado() && !this.naRua?.noAlto(this.ctx.player.position)) this.saiu();
    for (const q of this.minhas.values()) {
      // (sem ninguém morando gasta só a metade: a geladeira e a luz da varanda)
      const k = this.moro === q.c.id ? 1 : 0.5;
      q.meter.gasta(q.c.luz * k * horas);
      q.agua.gasta(q.c.agua * k * horas);
      q.meter.update(horas);
      q.agua.update(horas);
    }
    if (day === this.dia) return;
    this.dia = day;
    for (const q of [...this.minhas.values()]) {
      for (const c of q.contas) {
        const houve = c.passa(day);
        const { conta, sigla } = COMPANHIA[c.qual];
        if (houve === 'chegou') this.avisa(`chegou-${q.c.id}-${c.qual}-${c.bill!.issued}`, `${q.c.nome}: chegou a conta de ${conta}, ${brl(c.bill!.amount)}. Paga na lotérica até ${this.ctx.clock.dateOf(c.bill!.due)}.`);
        else if (houve === 'cortou') this.avisa(`corte-${q.c.id}-${c.qual}-${c.bill!.due}`, `${q.c.nome}: a ${sigla} cortou a ${conta}! Pague na lotérica para religar.`);
      }
      const d = q.divida;
      if (!d) continue;
      const falta = d.vence - day;
      if (falta < -PERDE) this.perde(q);
      else if (falta === 1) this.avisa(`parcela-${q.c.id}-${d.vence}`, `${q.c.nome}: a parcela de ${brl(d.valor)} vence amanhã. Paga na corretora ou na lotérica.`);
      else if (falta < 0) this.avisa(`atraso-${q.c.id}-${d.vence}-${Math.floor(-falta / 4)}`, `${q.c.nome}: parcela atrasada há ${-falta} ${falta === -1 ? 'dia' : 'dias'}! Com mais de ${PERDE} dias você perde a casa.`);
    }
    if (this.avisados.size > 60) this.avisados = new Set([...this.avisados].slice(-30));
  }
  /** O que aparece no canto da tela: só o que está perto de vencer. */
  avisos(clock: GameClock): { texto: string; grave: boolean }[] {
    const l: { texto: string; grave: boolean }[] = [];
    for (const q of this.minhas.values()) {
      const d = q.divida;
      if (d && d.vence - clock.day <= 1) l.push({ texto: `Parcela ${d.vence < clock.day ? `atrasada há ${clock.day - d.vence} d` : d.vence === clock.day ? 'vence hoje' : 'vence amanhã'}: ${q.c.nome}`, grave: d.vence <= clock.day });
      for (const c of q.contas) {
        if (!c.bill) continue;
        const nome = c.qual === 'luz' ? 'Luz' : 'Água';
        if (c.relogio.cut) l.push({ texto: `${nome} cortada: ${q.c.nome}`, grave: true });
        else if (c.bill.due - clock.day <= 1) l.push({ texto: `${nome} ${c.bill.due < clock.day ? 'atrasada' : 'a vencer'}: ${q.c.nome}`, grave: c.bill.due < clock.day });
      }
    }
    return l;
  }
  /** Tudo que se deve das casas (tela de pausa e caderninho). */
  deve(clock: GameClock): { texto: string; grave: boolean }[] {
    return [...this.minhas.values()].flatMap((q) => this.deveDa(q, clock));
  }
  private deveDa(q: CasaPropria, clock: GameClock): { texto: string; grave: boolean }[] {
    return [
      ...(q.divida ? [{ texto: `${q.c.nome}: parcela de ${brl(q.divida.valor)}, vence ${clock.dateOf(q.divida.vence)} (faltam ${q.divida.faltam})`, grave: q.divida.vence < clock.day }] : []),
      ...q.contas.flatMap((c) => (c.bill ? [{ texto: `${q.c.nome}: ${COMPANHIA[c.qual].conta} ${brl(c.owed())}${c.relogio.cut ? ' CORTADA' : `, vence ${clock.dateOf(c.bill.due)}`}`, grave: c.relogio.cut || c.bill.due < clock.day }] : [])),
    ];
  }
  /** A data pulou no modo desenvolvedor. */
  pula(dias: number): void {
    for (const q of this.minhas.values()) {
      for (const c of q.contas) c.pula(dias);
      if (q.divida) q.divida.vence += dias;
    }
  }

  // ------------------------------------------------------------------ jogo salvo

  guarda(): Dados {
    return {
      moro: this.moro,
      casas: Object.fromEntries([...this.minhas].map(([id, q]) => [id, { divida: q.divida, moveis: q.moveis, tintas: q.tintas, luz: { ...q.meter.guarda(), ...q.contas[0].guarda() }, agua: { ...q.agua.guarda(), ...q.contas[1].guarda() }, coisas: q.salvo.guarda() }])),
      avisados: [...this.avisados].slice(-30),
      garagem: this.garagens?.guarda() ?? {},
      visitas: this.visitas.guarda(),
      manga: { ...this.manga },
    };
  }
  volta(d: Dados): void {
    this.garagens?.limpa();
    for (const c of CASAS) this.m.interiores.esquece(this.servico(c.id));
    this.minhas.clear();
    this.visita = null;
    this.dia = -1;
    const casas = dados(d.casas);
    for (const c of CASAS) {
      if (!casas[c.id]) continue;
      const e = dados(casas[c.id]);
      const q = this.nova(c.id);
      const v = dados(e.divida);
      const faltam = inteiro(v.faltam, 0, 0, PARCELAS);
      if (faltam) q.divida = { faltam, valor: inteiro(v.valor, parcela(c.preco), 100, c.preco), vence: inteiro(v.vence, this.ctx.clock.day + SEMANA, 0) };
      const mv = dados(e.moveis);
      for (const vaga of Object.keys(NOME_DA_VAGA) as Vaga[]) if (vaga in mv) q.moveis[vaga] = inteiro(mv[vaga], 0, 0, (vaga.startsWith('quadro') ? QUADROS_A_VENDA : MOVEIS[vaga as keyof typeof MOVEIS]).length - 1);
      for (const [sala, n] of Object.entries(dados(e.tintas))) q.tintas[sala] = inteiro(n, 0, 0, TINTAS.length - 1);
      for (const [i, r, qual] of [[0, q.meter, 'luz'], [1, q.agua, 'agua']] as const) {
        const w = dados(e[qual]);
        r.volta(w);
        q.contas[i].volta(w);
        if (num(w.proximaLeitura, 0) < 1) q.contas[i].nextReading = this.ctx.clock.day + SEMANA;
      }
      q.salvo.dados = dados(e.coisas);
    }
    this.moro = DE_ALUGUEL;
    const moro = CASAS.find((c) => c.id === d.moro);
    if (moro && this.minhas.has(moro.id)) this.moro = moro.id;
    this.m.household.pausado = this.moro !== DE_ALUGUEL;
    this.avisados = new Set(lista(d.avisados).map(String));
    this.garagens?.volta(dados(d.garagem));
    this.visitas.volta(dados(d.visitas));
    const g = dados(d.manga);
    this.manga = { dia: inteiro(g.dia, -1, -1), n: inteiro(g.n, 0, 0, 2) };
    this.mudou();
  }
}
