import { dados, inteiro, lista, num, type Dados, type Parte } from '../core/Salvo';
import type { Celular } from '../celular/Celular';
import type { Action } from '../interaction/Interaction';
import { brl } from '../economy/Wallet';
import type { Opcao } from '../ui/Escolha';
import { ocupado, passaTempo, sorteia } from '../world/comercio/util';
import type { Servico } from '../world/servicos/dados';
import type { Interiores } from '../world/servicos/Interiores';
import type { CtxServico, Planta } from '../world/servicos/Planta';
import { BRUTO, CAIXA_CHEIO, DIAS_DE_ESTOQUE, ENCRENCA, ESTOQUE_CHEIO, FISCAL_ESPERA, LUZ, RAMOS, SALARIO, ramoDe, ramoDoServico, type Encrenca, type IdNegocio, type Ramo } from './dados';

const limita = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const redondo = (c: number) => Math.round(c / 50) * 50;

/** Um negócio que é do jogador. */
export class MeuNegocio {
  caixa = 0;
  /** Dias de mercadoria que restam. */
  estoque = DIAS_DE_ESTOQUE;
  /** Fama do lugar, de 0 (abandonado) a 1 (a melhor da cidade). */
  fama = 0.5;
  problema: { que: Encrenca; dia: number } | null = null;
  /** O fiscal fechou as portas. */
  fechado = false;
  visita: number;
  mimo = -1;
  /** Entrou e gastou em cada um dos últimos dias. */
  dias: { entrou: number; gastou: number }[] = [];
  constructor(readonly r: Ramo, dia: number) {
    this.visita = dia;
  }
  get repoe(): number {
    return redondo(this.r.lucro * ESTOQUE_CHEIO * (1 - this.estoque / DIAS_DE_ESTOQUE));
  }
}

interface Mundo {
  interiores: Interiores;
  lista: Servico[];
  celular: Celular;
  salvaAgora: () => void;
  marca: (x: number, z: number) => void;
}

/** Os negócios do jogador: compra, caixa, mercadoria, problemas e a fama de cada um. */
export class Negocios implements Parte {
  readonly meus = new Map<IdNegocio, MeuNegocio>();
  private dia = -1;
  mudou: () => void = () => undefined;

  constructor(readonly ctx: CtxServico, readonly m: Mundo) {}

  tem(servico: number): boolean {
    const r = ramoDoServico(servico);
    return !!r && this.meus.has(r.id);
  }
  /** Quem trabalha neste serviço não veio hoje? */
  faltou(servico: number): boolean {
    const r = ramoDoServico(servico);
    return !!r && this.meus.get(r.id)?.problema?.que === 'faltou';
  }
  servico(r: Ramo): Servico {
    return this.m.lista.find((s) => s.id === r.servico)!;
  }
  onde(r: Ramo): { x: number; z: number } {
    const s = this.servico(r);
    return s.portas[0] ?? s;
  }

  // ------------------------------------------------------------------ no lugar

  /** O ponto do caixa e a plaquinha, dentro de uma loja (se for uma das que se compra). */
  ponto(p: Planta, x: number, y: number, z: number, placa: [x: number, y: number, z: number, ry: number]): void {
    const r = ramoDoServico(p.s.id);
    if (!r) return;
    const meu = this.meus.has(r.id);
    p.placa(meu ? ['SOB NOVA DIREÇÃO', 'O DONO É VOCÊ'] : ['PASSA-SE O PONTO', brl(r.preco)], 1.3, 0.42, ...placa, meu ? '#1f6b3a' : '#f2c12e', meu ? '#ffffff' : '#8a1c18');
    p.ponto('Caixa do negócio', x, y, z, 1.25, () => this.acoes(r));
  }
  acoes(r: Ramo): Action[] {
    if (ocupado()) return [];
    return this.meus.has(r.id) ? [{ label: 'Cuidar do negócio', run: () => this.cuida(r.id) }] : [{ label: 'Comprar este negócio', run: () => this.oferta(r) }];
  }

  // ------------------------------------------------------------------ comprar

  /** A lista de negócios, na corretora. */
  mostra(): void {
    const { ctx } = this;
    ctx.escolha.open('NEGÓCIOS À VENDA', `"Quer ser patrão? Olha o que apareceu." Você tem ${brl(ctx.wallet.cents)}.`, RAMOS.map((r): Opcao => ({ nome: `${r.nome}: ${this.meus.has(r.id) ? 'é seu' : brl(r.preco)}`, detalhe: `${r.bairro} · rende perto de ${brl(r.lucro)} por dia`, cor: this.meus.has(r.id) ? '#2b8a3e' : '#c77a00', botao: 'Ver', faz: () => this.oferta(r) })));
  }
  oferta(r: Ramo): void {
    const { ctx } = this;
    const p = this.onde(r);
    const mapa: Opcao = { nome: 'Marcar no mapa', detalhe: r.bairro, cor: '#c62828', botao: 'Marcar', faz: () => { this.m.marca(p.x, p.z); ctx.hud.toast(`${r.nome} no mapa.`, 3); } };
    if (this.meus.has(r.id)) return ctx.escolha.open(r.nome.toUpperCase(), 'Esse já é seu. O dinheiro você busca no caixa, lá mesmo.', [mapa]);
    ctx.escolha.open(r.nome.toUpperCase(), `${r.propaganda} Rende perto de ${brl(r.lucro)} por dia, já tirando funcionário e luz. Você tem ${brl(ctx.wallet.cents)}.`, [
      { nome: `Comprar: ${brl(r.preco)}`, detalhe: 'O lucro cai no caixa todo dia, e você vai buscar', cor: '#2b8a3e', botao: 'Comprar', faz: () => this.compra(r) },
      { nome: 'Como funciona?', detalhe: 'O que o dono precisa fazer', cor: '#2c63b8', botao: 'Ouvir', faz: () => ctx.escolha.open('COMO FUNCIONA', 'Todo dia entra dinheiro e saem o salário e a luz. A mercadoria dura uma semana: reponha antes de acabar. Às vezes quebra uma máquina, falta funcionário ou chega o fiscal. Quem resolve logo e aparece sempre ganha fama, e o lucro sobe. Quem abandona vê o lucro cair.', [{ nome: 'Voltar para a oferta', detalhe: r.nome, cor: '#c77a00', botao: 'Voltar', faz: () => this.oferta(r) }]) },
      mapa,
    ]);
  }
  compra(r: Ramo): boolean {
    const { ctx } = this;
    if (this.meus.has(r.id)) return false;
    if (!ctx.wallet.pay(r.preco)) {
      ctx.hud.toast(`Custa ${brl(r.preco)}, e você tem ${brl(ctx.wallet.cents)}.`, 5);
      return false;
    }
    this.meus.set(r.id, new MeuNegocio(r, ctx.clock.day));
    ctx.audio.oneShot('gaveta', ctx.player.feet());
    this.refaz(r);
    ctx.hud.toast(`Parabéns, patrão! Agora ${r.curto} é ${r.curto.startsWith('o ') ? 'seu' : 'sua'}. O lucro cai no caixa a partir de amanhã: venha buscar e veja se falta alguma coisa.`, 9);
    ctx.radio?.conta('negocio', this.onde(r), r.curto);
    this.m.salvaAgora();
    return true;
  }
  /** Monta de novo o lugar (a plaquinha mudou, o funcionário voltou). */
  private refaz(r: Ramo): void {
    const s = this.servico(r);
    this.m.interiores.esquece(s);
    if (this.m.interiores.dentro?.s === s) this.m.interiores.refazDentro();
    this.mudou();
  }

  // ------------------------------------------------------------------ cuidar

  cuida(id: IdNegocio): void {
    const { ctx } = this;
    const n = this.meus.get(id)!;
    const { r } = n;
    const { day } = ctx.clock;
    // (o patrão apareceu: o povo gosta)
    if (n.visita !== day) (n.visita = day), this.fama(n, 0.04);
    const nota = n.fama > 0.85 ? 'a melhor da cidade' : n.fama > 0.6 ? 'boa' : n.fama > 0.35 ? 'mais ou menos' : 'ruim';
    const dias = Math.ceil(n.estoque);
    const ops: Opcao[] = [
      { nome: `Buscar o dinheiro: ${brl(n.caixa)}`, detalhe: n.caixa >= this.teto(r) ? 'O caixa está cheio! Venha mais vezes' : 'O lucro dos últimos dias', cor: '#2b8a3e', botao: 'Buscar', apagada: n.caixa <= 0, faz: () => this.busca(n) },
      ...this.saidas(n),
      { nome: `Repor a mercadoria${n.repoe ? `: ${brl(n.repoe)}` : ''}`, detalhe: `${r.mercadoria[0].toUpperCase()}${r.mercadoria.slice(1)} · ${dias > 0 ? `dá para ${dias} ${dias === 1 ? 'dia' : 'dias'}` : 'acabou tudo!'}`, cor: dias > 1 ? '#8a5f38' : '#c62828', botao: 'Repor', apagada: n.repoe <= 0, faz: () => this.repoe(n) },
      { nome: 'Trabalhar umas horas', detalhe: 'Ajuda no serviço: três horas, e a fama sobe', cor: '#2c63b8', botao: 'Trabalhar', apagada: n.fechado, faz: () => this.trabalha(n) },
      { nome: 'Ver as contas', detalhe: 'O que entrou e saiu nos últimos dias', cor: '#8a5a8a', botao: 'Ver', faz: () => this.contas(n) },
    ];
    const { mimo } = r;
    if (mimo) ops.push({ nome: mimo.label, detalhe: 'Por conta da casa, um por dia', cor: '#c0506a', botao: 'Pegar', apagada: n.mimo === day, faz: () => { n.mimo = day; for (const i of mimo.itens) ctx.wallet.addItem(i); ctx.hud.toast(mimo.texto, 4); } });
    ctx.escolha.open(r.nome.toUpperCase(), `${n.fechado ? 'FECHADO PELO FISCAL! ' : n.problema ? `${ENCRENCA[n.problema.que].aviso(r)}! ` : ''}Fama: ${nota}. Você tem ${brl(ctx.wallet.cents)}.`, ops);
  }
  private teto(r: Ramo): number {
    return r.lucro * CAIXA_CHEIO;
  }
  private fama(n: MeuNegocio, k: number): void {
    n.fama = limita(n.fama + k, 0, 1);
  }
  busca(n: MeuNegocio): void {
    if (n.caixa <= 0) return;
    this.ctx.wallet.earn(n.caixa);
    this.ctx.audio.oneShot('gaveta', this.ctx.player.feet());
    this.ctx.hud.toast(`${brl(n.caixa)} no bolso. ${sorteia(['Dinheiro suado é outra coisa!', 'Bom ser patrão, né?', 'O caixa ficou limpinho.'])}`, 5);
    n.caixa = 0;
  }
  repoe(n: MeuNegocio): boolean {
    const preco = n.repoe;
    if (!this.paga(preco)) return false;
    n.estoque = DIAS_DE_ESTOQUE;
    this.fama(n, 0.03);
    this.ctx.hud.toast(`Chegou: ${n.r.mercadoria}. Dá para uma semana.`, 4);
    return true;
  }
  /** Paga do bolso; faltando, tira o resto do bolso avisando. */
  private paga(preco: number): boolean {
    const { ctx } = this;
    if (ctx.wallet.pay(preco)) {
      ctx.audio.oneShot('gaveta', ctx.player.feet());
      return true;
    }
    ctx.hud.toast(`Custa ${brl(preco)}, e você só tem ${brl(ctx.wallet.cents)}. Já olhou no caixa?`, 5);
    return false;
  }
  /** Os jeitos de resolver o problema de agora. */
  private saidas(n: MeuNegocio): Opcao[] {
    const { r } = n;
    const cor = '#c62828';
    if (n.fechado) return [{ nome: `Pagar a multa: ${brl(r.lucro * 2)}`, detalhe: 'O fiscal libera e abre de novo na hora', cor, botao: 'Pagar', faz: () => void (this.paga(r.lucro * 2) && this.resolve(n, 0, 'Multa paga, portas abertas de novo. Da próxima vez, não deixa vencer!')) }];
    const q = n.problema?.que;
    if (q === 'quebrou') return [
      { nome: `Chamar o técnico: ${brl(redondo(r.lucro * 0.8))}`, detalhe: `${r.quebra}. Fica pronto na hora`, cor, botao: 'Chamar', faz: () => void (this.paga(redondo(r.lucro * 0.8)) && this.resolve(n, 0.08, 'Consertado! Voltou a funcionar que é uma beleza.')) },
      { nome: 'Tentar consertar você mesmo', detalhe: 'De graça, uma hora, e pode não dar certo', cor: '#c77a00', botao: 'Tentar', faz: () => void passaTempo(this.ctx, 'Com a chave de fenda na mão...', 60, -6, () => {
        if (Math.random() < 0.6) return this.resolve(n, 0.12), 'Funcionou! Era só um parafuso solto. Economizou o técnico.';
        return 'Sobraram três peças e continua parado. Melhor tentar de novo ou chamar o técnico.';
      }) },
    ];
    if (q === 'faltou') return [
      { nome: 'Ficar no lugar de quem faltou', detalhe: 'Trabalha quatro horas e o dia não se perde', cor: '#c77a00', botao: 'Ficar', faz: () => void passaTempo(this.ctx, 'Atendendo o povo...', 240, -8, () => {
        const ganho = redondo(r.lucro * 0.7);
        n.caixa = Math.min(this.teto(r), n.caixa + ganho);
        this.resolve(n, 0.1);
        return `Deu conta sozinho! Entraram ${brl(ganho)} no caixa.`;
      }) },
      { nome: `Chamar um diarista: ${brl(redondo(r.lucro * 0.4))}`, detalhe: 'Alguém de confiança, só por hoje', cor, botao: 'Chamar', faz: () => void (this.paga(redondo(r.lucro * 0.4)) && this.resolve(n, 0.05, 'O diarista chegou e já pegou no serviço.')) },
    ];
    if (q === 'fiscal') return [
      { nome: 'Arrumar tudo antes de ele voltar', detalhe: 'Faxina e papelada: duas horas, de graça', cor: '#c77a00', botao: 'Arrumar', faz: () => void passaTempo(this.ctx, 'Vassoura, pano e pasta de documento...', 120, -8, () => (this.resolve(n, 0.12), 'O fiscal voltou, olhou tudo e deu os parabéns.')) },
      { nome: `Pagar a taxa atrasada: ${brl(r.lucro)}`, detalhe: 'Resolve na hora', cor, botao: 'Pagar', faz: () => void (this.paga(r.lucro) && this.resolve(n, 0.04, 'Taxa paga. O fiscal carimbou e foi embora.')) },
    ];
    return [];
  }
  private resolve(n: MeuNegocio, fama: number, texto = ''): void {
    const voltou = n.problema?.que === 'faltou';
    n.problema = null;
    n.fechado = false;
    this.fama(n, fama);
    if (texto) this.ctx.hud.toast(texto, 5);
    if (voltou) this.mudou();
  }
  private trabalha(n: MeuNegocio): void {
    passaTempo(this.ctx, 'Mão na massa...', 180, -5, () => {
      const ganho = redondo(n.r.lucro * 0.25);
      n.caixa = Math.min(this.teto(n.r), n.caixa + ganho);
      this.fama(n, 0.05);
      return `${sorteia(['Patrão que trabalha, freguês respeita.', 'Hoje rendeu!', 'Cansou, mas valeu.'])} Mais ${brl(ganho)} no caixa.`;
    });
  }
  private contas(n: MeuNegocio): void {
    const { ctx } = this;
    const hoje = ctx.clock.day;
    const l = n.dias.map((d, i): Opcao => ({ nome: `Dia ${ctx.clock.dateOf(hoje - n.dias.length + i)}: ${d.entrou - d.gastou >= 0 ? 'sobraram' : 'faltaram'} ${brl(Math.abs(d.entrou - d.gastou))}`, detalhe: `Entrou ${brl(d.entrou)} · salário e luz ${brl(d.gastou)}`, cor: d.entrou >= d.gastou ? '#2b8a3e' : '#c62828', botao: 'Voltar', faz: () => this.cuida(n.r.id) }));
    if (!l.length) return ctx.hud.toast('Ainda não fechou nenhum dia. Amanhã já tem conta para ver.', 4);
    ctx.escolha.open('AS CONTAS', `${n.r.nome}: os últimos dias.`, l.reverse());
  }

  // ------------------------------------------------------------------ o tempo passa

  update(): void {
    const { day } = this.ctx.clock;
    if (this.dia < 0 || day < this.dia) this.dia = day;
    if (day === this.dia) return;
    for (let d = Math.max(this.dia, day - 14); d < day; d++) for (const n of this.meus.values()) this.fecha(n, d);
    this.dia = day;
  }
  /** Fecha o caixa do dia `d` e vê o que aconteceu. */
  private fecha(n: MeuNegocio, d: number): void {
    const { r } = n;
    const rende = n.fechado ? 0 : (n.problema ? ENCRENCA[n.problema.que].rende : 1) * (n.estoque > 0 ? 1 : 0.25);
    const entrou = redondo(r.lucro * BRUTO * (0.4 + 1.2 * n.fama) * r.semana[(1 + d) % 7] * (0.9 + Math.random() * 0.2) * rende);
    const gastou = redondo(r.lucro * ((n.problema?.que === 'faltou' ? 0 : SALARIO) + LUZ));
    const saldo = n.caixa + entrou - gastou;
    // (sem dinheiro para o salário, o serviço piora)
    if (saldo < 0) this.fama(n, -0.08);
    n.caixa = limita(saldo, 0, this.teto(r));
    n.dias = [...n.dias, { entrou, gastou }].slice(-7);
    const antes = n.estoque;
    n.estoque = Math.max(0, n.estoque - rende);
    if (antes > 0 && n.estoque <= 0) this.avisa(n, `Patrão, acabou a mercadoria (${r.mercadoria})! Sem repor, não dá para vender quase nada.`);
    else if (antes > 1 && n.estoque <= 1) this.avisa(n, `Patrão, só tem mercadoria para mais um dia. Passa aqui para repor!`);
    if (n.problema || n.estoque <= 0) this.fama(n, -0.07);
    if (d - n.visita >= 4) this.fama(n, -0.05);
    if (n.problema) {
      if (n.problema.que === 'fiscal' && !n.fechado && d + 1 - n.problema.dia >= FISCAL_ESPERA) {
        n.fechado = true;
        this.avisa(n, `O fiscal voltou e fechou ${r.curto}! Só abre de novo com a multa paga.`);
      } else if (n.problema.que === 'faltou') (n.problema = null), this.mudou();
      return;
    }
    if (Math.random() < 0.3 - 0.14 * n.fama) this.complica(n, sorteia(['quebrou', 'faltou', 'fiscal'] as const), d + 1);
  }
  complica(n: MeuNegocio, que: Encrenca, dia = this.ctx.clock.day): void {
    n.problema = { que, dia };
    this.avisa(n, ENCRENCA[que].recado(n.r).replace('da a ', 'da ').replace('da o ', 'do '));
    if (que === 'faltou') this.mudou();
  }
  /** Recado no celular; sem celular, só o aviso na tela. */
  private avisa(n: MeuNegocio, texto: string): void {
    if (!this.m.celular.recebe(`negocio-${n.r.id}`, n.r.nome, texto)) this.ctx.hud.toast(`${n.r.nome}: "${texto}"`, 8);
  }
  avisos(): { texto: string; grave: boolean }[] {
    return [...this.meus.values()].flatMap((n) => [
      ...(n.fechado ? [{ texto: `Fechado pelo fiscal: ${n.r.nome}`, grave: true }] : n.problema ? [{ texto: `${ENCRENCA[n.problema.que].aviso(n.r)}: ${n.r.nome}`, grave: false }] : []),
      ...(n.estoque <= 0 ? [{ texto: `Sem mercadoria: ${n.r.nome}`, grave: true }] : []),
    ]);
  }
  /** A data pulou no modo desenvolvedor: nada acontece nesses dias. */
  pula(dias: number): void {
    this.dia += dias;
    for (const n of this.meus.values()) {
      n.visita += dias;
      if (n.problema) n.problema.dia += dias;
    }
  }

  // ------------------------------------------------------------------ jogo salvo

  guarda(): Dados {
    return { dia: this.dia, meus: Object.fromEntries([...this.meus].map(([id, n]) => [id, { caixa: n.caixa, estoque: n.estoque, fama: n.fama, problema: n.problema, fechado: n.fechado, visita: n.visita, mimo: n.mimo, dias: n.dias }])) };
  }
  volta(d: Dados): void {
    this.meus.clear();
    this.dia = inteiro(d.dia, -1, -1);
    const meus = dados(d.meus);
    for (const r of RAMOS) {
      this.m.interiores.esquece(this.servico(r));
      if (!meus[r.id]) continue;
      const e = dados(meus[r.id]);
      const n = new MeuNegocio(ramoDe(r.id), inteiro(e.visita, this.ctx.clock.day, 0));
      n.caixa = inteiro(e.caixa, 0, 0, this.teto(r));
      n.estoque = limita(num(e.estoque, DIAS_DE_ESTOQUE), 0, DIAS_DE_ESTOQUE);
      n.fama = limita(num(e.fama, 0.5), 0, 1);
      n.fechado = e.fechado === true;
      n.mimo = inteiro(e.mimo, -1, -1);
      const q = dados(e.problema);
      if (typeof q.que === 'string' && q.que in ENCRENCA) n.problema = { que: q.que as Encrenca, dia: inteiro(q.dia, 0, 0) };
      n.dias = lista(e.dias).slice(-7).map((v) => ({ entrou: inteiro(dados(v).entrou, 0, 0), gastou: inteiro(dados(v).gastou, 0, 0) }));
      this.meus.set(r.id, n);
    }
    this.mudou();
  }
}
