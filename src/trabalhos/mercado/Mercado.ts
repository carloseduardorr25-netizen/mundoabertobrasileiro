import * as THREE from 'three';
import type { Input } from '../../core/Input';
import { inteiro, type Dados } from '../../core/Salvo';
import { isOpen } from '../../economy/Schedule';
import { brl } from '../../economy/Wallet';
import { FOOT_OFFSET } from '../../player/Player';
import { ROUPAS, type Outfit } from '../../player/CharacterModel';
import { TelaDaNota } from '../../ui/Mercado';
import { CartaoDaLicao, PainelDoTurno, Placar } from '../../ui/Trabalho';
import type { Icone } from '../../ui/icones';
import { ocupado, sorteia } from '../../world/comercio/util';
import type { CtxServico, Planta } from '../../world/servicos/Planta';
import { Licao, type Passo } from '../Licao';
import { Seta } from '../Seta';
import { Caixa } from './Caixa';
import { caminho, type Pt } from './Caminhos';
import { confere } from './Entrega';
import { Fregues, artigo } from './Fregueses';
import type { Loja } from './Loja';
import {
  ATRAS_DO_CAIXA, BALDE, CHEIA, CORREDORES, GERENTE, INTERVALO, LUGARES, NIVEIS, NO_OUTRO_CAIXA, PACIENCIA, PALETE, PILHA, PONTO, POR_CAIXA, POR_FREGUES, PRODUTOS, TURNO, VAGA_Z,
  estrelas, frente, movimento, nivelDe, vagaX,
} from './dados';

const FARDA_DO_MERCADO: Outfit = { name: 'Uniforme do supermercado', shirt: '#d6322a', stripe: '#ffffff', shorts: '#2a2f38', cap: '#d6322a', sandal: '#1d1d1d', estampa: 'botoes', calca: true };

interface Tarefa {
  texto: string;
  icone: Icone;
  urgente?: boolean;
  barra?: number;
  /** Para onde a seta aponta (medidas da planta). */
  alvo?: Pt & { alto?: number };
}

/** O que está acontecendo no turno de agora. */
interface Turno {
  /** Minutos do jogo já trabalhados. */
  passou: number;
  /** Só treino: não paga nem conta. */
  treino: boolean;
  nivel: number;
  ativos: number[];
  gente: Fregues[];
  filas: [Fregues[], Fregues[]];
  proximo: number;
  notas: number[];
  atendidos: number;
  perdidos: number;
  gorjetas: number;
  faltou: number;
  repostos: number;
  entrega: 'nao' | 'chegou' | 'feita';
  certos: number;
  ruins: number;
  pocas: number;
  limpas: number;
  moca: number;
  ponto: boolean;
  avisos: Set<string>;
}

type Mao = { oque: 'caixa'; i: number; n: number } | { oque: 'rodo' } | null;

/**
 * O emprego no supermercado: funcionário que repõe as prateleiras, atende no caixa 2, confere a
 * entrega e limpa o chão, com aula no primeiro dia, turno que esquenta, estrelas e carreira.
 */
export class EmpregoMercado {
  contratado = false;
  xp = 0;
  ultimo = -1;
  turnos = 0;
  aula = false;
  melhor = 0;
  loja: Loja | null = null;
  /** As lojas montadas, pelo interior delas (para os testes). */
  readonly lojas = new WeakMap<Planta, Loja>();
  turno: Turno | null = null;
  licao: Licao | null = null;
  caixa: Caixa | null = null;
  mao: Mao = null;
  readonly placar = new Placar();
  readonly nota = new TelaDaNota();
  private cartao: CartaoDaLicao;
  private painel = new PainelDoTurno();
  private seta = new Seta();
  private levando = new THREE.Group();
  private roupa: Outfit | null = null;
  private repondo: { i: number; t: number } | null = null;
  private poca: Pt | null = null;
  private pocaPos = new THREE.Vector3(0, -1e4, 0);
  private duvidaPos = new THREE.Vector3(0, -1e4, 0);
  private rotaT = 0;
  private sairT = 0;
  private prendeu = false;

  /** `extra`: quem terminou os estudos ganha um pouco mais. */
  constructor(
    private ctx: CtxServico,
    private o: { touch: boolean; input: Input; canvas: HTMLElement; extra: () => number },
  ) {
    this.cartao = new CartaoDaLicao(o.touch, () => this.licao?.pula());
    this.levando.name = 'na mão';
  }

  get nivel(): number {
    return nivelDe(this.xp);
  }
  guarda(): Dados {
    const r = this.roupa?.name ?? '';
    return { contratado: this.contratado, xp: this.xp, ultimo: this.ultimo, turnos: this.turnos, aula: this.aula, melhor: this.melhor, roupa: r };
  }
  volta(d: Dados): void {
    this.larga();
    this.contratado = d.contratado === true;
    this.xpAntes = this.xp = inteiro(d.xp, 0, 0, 99999);
    this.ultimo = inteiro(d.ultimo, -1, -1);
    this.turnos = inteiro(d.turnos, 0, 0);
    this.aula = d.aula === true;
    this.melhor = inteiro(d.melhor, 0, 0, 3);
    // (salvou no meio do turno, de uniforme: volta com a roupa dele)
    const r = ROUPAS.find((q) => q.name === d.roupa);
    if (r) this.ctx.player.look.setOutfit(r);
  }

  /** Está com uma tela do trabalho aberta (o mouse fica solto e o personagem parado)? */
  get escolhendo(): boolean {
    return this.placar.aberto || this.nota.aberta || !!this.caixa?.ativo;
  }
  get trabalhando(): boolean {
    return !!this.turno;
  }

  private get tecla(): string {
    return this.o.touch ? 'toque no botão' : 'aperte E';
  }
  private get quem(): string {
    return this.loja?.gerente.nome ?? 'Gerente';
  }
  private diz(t: string, s = 5): void {
    this.ctx.hud.toast(`${this.quem}: "${t}"`, s);
  }

  // ------------------------------------------------------------------ a loja

  /** A loja acabou de ser montada: os pontos do trabalho entram nela. */
  liga(loja: Loja): void {
    const { p } = loja;
    this.lojas.set(p, loja);
    const aqui = () => this.loja === loja && !!this.turno && !ocupado() && !this.escolhendo;
    const caixaNaMao = () => (this.mao?.oque === 'caixa' ? this.mao : null);
    p.ponto('Gerente', GERENTE.x - 0.2, 1.2, GERENTE.z - 0.5, 2.0, () => {
      if (ocupado() || this.escolhendo) return [];
      if (this.turno) return [{ label: 'O que eu faço agora?', run: () => this.diz(this.licao?.passo ? `${this.licao.passo.titulo}. Olha o cartão amarelo!` : this.tarefa().texto) }];
      if (!this.contratado) return [{ label: 'Pedir emprego', run: () => this.pede(loja) }];
      return [this.porque(p) ? { label: 'Meu emprego', run: () => this.ficha(loja) } : { label: 'Começar o turno', run: () => this.comeca(loja, !this.aula) }, ...(this.porque(p) ? [] : [{ label: 'Meu emprego', run: () => this.ficha(loja) }])];
    });
    for (let i = 0; i < PRODUTOS.length; i++) {
      const f = frente(i, 0.7);
      p.ponto(PRODUTOS[i].nome, f.x, 1, f.z, 1.2, () => {
        const c = caixaNaMao();
        if (!aqui() || !c || this.repondo) return [];
        return [{ label: c.i === i ? `Repor ${artigo(i).slice(2)}` : 'Repor aqui', run: () => this.repoe(i) }];
      });
      p.ponto(`Estoque: ${PRODUTOS[i].nome}`, vagaX(i), 1.0, VAGA_Z + 0.45, 1.15, () => {
        const t = this.turno;
        if (!aqui() || !t?.ativos.includes(i)) return [];
        const c = caixaNaMao();
        if (c) return c.i === i ? [{ label: 'Guardar a caixa', run: () => this.devolve() }] : [];
        if (this.mao) return [];
        if (this.licao && (this.licao.n > 3 || i !== 0)) return [];
        return [{ label: `Pegar caixa de ${PRODUTOS[i].nome.toLowerCase()}`, run: () => this.pega(i) }];
      });
    }
    p.ponto('Relógio de ponto', PONTO.x, 1.3, PONTO.z - 0.1, 1.5, () => {
      const t = this.turno;
      if (!aqui() || !t) return [];
      if (!t.ponto || this.acabou(t)) return [{ label: 'Bater o ponto', run: () => this.batePonto() }];
      if (this.licao) return [];
      return [{ label: 'Sair mais cedo', run: () => this.maisCedo() }];
    });
    p.ponto('Entrega', PALETE.x, 0.7, PALETE.z, 1.7, () => (aqui() && this.turno!.entrega === 'chegou' && !this.mao ? [{ label: 'Conferir a entrega', run: () => this.confere() }] : []));
    p.ponto('Balde', BALDE.x, 0.7, BALDE.z, 1.4, () => {
      if (!aqui()) return [];
      if (this.mao?.oque === 'rodo') return [{ label: 'Devolver o rodo', run: () => this.soltaTudo() }];
      return this.poca && !this.mao ? [{ label: 'Pegar o rodo', run: () => this.pegaRodo() }] : [];
    });
    p.cena.itens.push(
      { name: 'Óleo no chão', pos: this.pocaPos, radius: 1.4, actions: () => (aqui() && this.poca && this.mao?.oque === 'rodo' ? [{ label: 'Limpar o chão', run: () => this.limpa() }] : []) },
      { name: 'Freguês', pos: this.duvidaPos, radius: 1.8, actions: () => {
        const f = aqui() ? this.comDuvida() : null;
        return f ? [{ label: `Ajudar ${f.nome}`, run: () => this.ajuda(f) }] : [];
      } },
    );
    p.ponto('Caixa 2', ATRAS_DO_CAIXA.x, 1.1, ATRAS_DO_CAIXA.z, 1.0, () => {
      if (!aqui() || !this.turno!.ponto || (this.licao && this.licao.n < 4)) return [];
      return [{ label: 'Assumir o caixa', run: () => (this.mao ? this.ctx.hud.toast(this.mao.oque === 'rodo' ? 'Devolva o rodo ao balde antes.' : 'Você está com uma caixa nos braços. Guarde antes.', 3.5) : this.assume()) }];
    });
  }

  /** Por que não dá para começar agora (vazio: dá). */
  private porque(p: Planta): string {
    const { clock } = this.ctx;
    const nunca = this.ctx.crime?.expulsou(p.s.id);
    if (nunca) return nunca;
    if (this.ultimo === clock.day) return 'Por hoje tu já trabalhou. Descansa e volta amanhã!';
    if (this.ctx.bicos?.atual) return 'Termina primeiro o bico que tu já pegou.';
    if (this.ctx.entregas?.trabalhando || this.ctx.cozinha?.trabalhando || this.ctx.oficios?.trabalhando) return 'Tu já tá num turno! Um emprego de cada vez.';
    if (this.ctx.entregas?.trabalhando) return 'Termina primeiro as entregas que tu já pegou.';
    if (this.ctx.cozinha?.trabalhando) return 'Termina primeiro o turno que tu já pegou.';
    if ((this.ctx as { job?: { onDuty: boolean } }).job?.onDuty) return 'Tu tá no turno da padaria! Um emprego de cada vez.';
    const h = p.s.horario;
    if (h && (clock.hour + 4.7 >= 24 || !isOpen(h, clock.weekday, clock.hour + 4.7))) return 'Já tá tarde pra começar: o turno leva 4 horas. Vem amanhã mais cedo!';
    return '';
  }

  private pede(loja: Loja): void {
    const naoDa = this.ctx.crime?.semEmprego(loja.p.s);
    if (naoDa) return this.ctx.hud.toast(`${loja.gerente.nome}: ${naoDa}`, 6);
    this.loja = loja;
    this.abreMouse();
    this.placar.abre(
      {
        titulo: 'EMPREGO: FUNCIONÁRIO',
        estrelas: null,
        fala: `${loja.gerente.nome}: "18 anos feitos? Então pode trabalhar! Aqui a gente começa por baixo, e quem se esforça sobe."`,
        linhas: [['Turno', '4 horas do jogo, uma vez por dia'], this.o.extra() ? [`Com o diploma já entra como ${NIVEIS[1].nome}`, brl(NIVEIS[1].diaria)] : ['Diária de novato', brl(NIVEIS[0].diaria)], ['Por freguês atendido', `+ ${brl(POR_FREGUES)}`], ['O que se faz', 'Repor, atender no caixa e conferir entregas']],
        botao: 'Aceitar o emprego',
      },
      () => {
        this.contratado = true;
        if (this.o.extra()) this.xp = Math.max(this.xp, NIVEIS[1].xp);
        this.fechaMouse();
        const nao = this.porque(loja.p);
        if (nao) this.diz(`Contratado! ${nao}`, 7);
        else this.comeca(loja, true);
      },
    );
  }

  private ficha(loja: Loja): void {
    this.loja = loja;
    const n = NIVEIS[this.nivel - 1];
    const prox = NIVEIS[this.nivel];
    const nao = this.porque(loja.p);
    this.ctx.escolha.open('Meu emprego', `${loja.gerente.nome}: "${nao || 'Bora trabalhar?'}"`, [
      ...(nao ? [] : [{ nome: 'Começar o turno', detalhe: `Diária de ${brl(n.diaria)} + ${brl(POR_FREGUES)} por freguês`, cor: '#ffc72e', botao: 'Começar', faz: () => this.comeca(loja, !this.aula) }]),
      { nome: 'Ver a aula de novo', detalhe: nao ? 'Um treino, sem valer dinheiro' : 'Passo a passo, e depois o turno segue valendo', cor: '#3aa6a0', botao: 'Treinar', faz: () => this.comeca(loja, true, !!nao) },
      { nome: `${n.nome} (nível ${this.nivel} de ${NIVEIS.length})`, detalhe: prox ? `Faltam ${prox.xp - this.xp} pontos para ${prox.nome}` : 'O cargo mais alto da loja', cor: '#8a5a8a', botao: 'Entendi', faz: () => undefined },
    ]);
  }

  // ------------------------------------------------------------------ o turno

  comeca(loja: Loja, aula: boolean, treino = false): void {
    if (this.turno) return;
    const { player } = this.ctx;
    this.loja = loja;
    const nivel = this.nivel;
    const ativos = PRODUTOS.map((_, i) => i).filter((i) => PRODUTOS[i].nivel <= nivel);
    this.turno = {
      passou: 0, treino, nivel, ativos, gente: [], filas: [[], []], proximo: 2.5, notas: [], atendidos: 0, perdidos: 0, gorjetas: 0, faltou: 0, repostos: 0,
      entrega: 'nao', certos: 0, ruins: 0, pocas: 0, limpas: 0, moca: 0, ponto: !aula, avisos: new Set(),
    };
    loja.emTurno = true;
    for (const [k, i] of ativos.entries()) {
      loja.secoes[i].tem = 5 + ((k * 7 + this.ctx.clock.day * 5) % 14);
      loja.guardaCaixas(i, 3 + ((k + this.ctx.clock.day) % 2));
    }
    this.roupa = player.look.outfit;
    player.look.setOutfit(FARDA_DO_MERCADO);
    loja.p.raiz.add(this.seta.grupo);
    this.caixa = new Caixa(loja, this.ctx.audio, { mostraTroco: () => nivel < 3 || !!this.licao, atendeu: (f, faltou, g) => this.atendeu(f, faltou, g), saiu: () => this.fechaMouse() }, this.o.touch);
    if (aula) this.ensina(loja);
    else {
      this.ctx.audio.oneShot('click', player.position);
      this.diz(this.novidade() || sorteia(['Bom turno! O painel lá em cima diz o que tá precisando.', 'Capricha que hoje vai ter movimento!', 'Fica de olho na fila e nas prateleiras.']), 6);
    }
  }

  /** Conta uma vez só o que muda ao subir de cargo. */
  private novidade(): string {
    return this.turnos && this.nivel > 1 && this.xpAntes < NIVEIS[this.nivel - 1].xp ? `Agora tu é ${NIVEIS[this.nivel - 1].nome}! ${NIVEIS[this.nivel - 1].novidade}` : '';
  }
  private xpAntes = 0;

  private ensina(loja: Loja): void {
    const t = this.turno!;
    const { p } = loja;
    const em = (q: Pt, alto?: number) => ({ pos: p.em(q.x, 0, q.z), alto });
    const vaga = (i: number) => em({ x: vagaX(i), z: VAGA_Z + 0.62 });
    let trocos = 0;
    let certeza = 0;
    const passos: Passo[] = [
      { titulo: 'Bata o ponto', texto: `Siga as setinhas amarelas no chão até a porta do ESTOQUE, no fundo da loja. O relógio de ponto fica na parede, logo depois dela. Chegue perto e ${this.tecla}.`, alvo: () => em({ x: PONTO.x, z: PONTO.z - 0.6 }), feito: () => t.ponto },
      {
        titulo: 'Pegue uma caixa de arroz', texto: `Cada produto tem o seu lugar no estoque, com o nome em cima. Pare na frente do ARROZ e ${this.tecla}.`,
        comeca: () => ((loja.secoes[0].tem = 3), loja.guardaCaixas(0, Math.max(2, loja.estoque[0]))),
        alvo: () => vaga(0), feito: () => this.mao?.oque === 'caixa' && this.mao.i === 0,
      },
      { titulo: 'Reponha a prateleira', texto: `A prateleira do arroz está quase vazia! Ela fica no ${CORREDORES[LUGARES[0].corredor]}, embaixo da placa amarela ARROZ. Leve a caixa até lá e ${this.tecla}.`, alvo: () => em(frente(0, 0.85)), feito: () => loja.secoes[0].tem >= 3 + POR_CAIXA - 2 && !this.mao },
      { titulo: 'Assuma o caixa 2', texto: `Chegou freguês, e ele vai para o seu caixa. Vá para trás do balcão do CAIXA 2, na frente da loja, e ${this.tecla}.`, comeca: () => void this.chega([{ i: 0, n: 1 }, { i: 4, n: 2 }], 0, 1), alvo: () => em(ATRAS_DO_CAIXA), feito: () => !!this.caixa?.ativo },
      {
        titulo: 'Passe as compras no leitor',
        texto: () => (this.caixa?.fregues ? `${this.o.touch ? 'Toque' : 'Clique'} em cada produto da esteira. Quando fizer "bip", o preço entra na conta.` : 'O freguês está pegando os produtos e já vem para a fila. Espere um pouquinho.'),
        comeca: () => void (trocos = this.caixa?.trocos ?? 0), feito: () => this.caixa?.etapa === 'troco' || (this.caixa?.trocos ?? 0) > trocos,
      },
      { titulo: 'Dê o troco', texto: 'O troco certo aparece em verde. Toque nas notas e moedas até "Na sua mão" ficar igual, e então em Dar o troco. Errou? Use Desfazer.', feito: () => (this.caixa?.trocos ?? 0) > trocos },
      { titulo: 'Saia do caixa', texto: 'Muito bem! Sem fila, dá para sair e cuidar do resto da loja. Use o botão Sair do caixa.', feito: () => !this.caixa?.ativo },
      { titulo: 'Confira a entrega', texto: `Chegou mercadoria no estoque! Vá até as caixas no chão, perto do portão, e ${this.tecla}. Devolva o que venceu, o que estragou e o que não foi pedido.`, comeca: () => this.chegaEntrega(), alvo: () => em(PALETE), feito: () => t.entrega === 'feita' },
      { titulo: 'Agora é com você!', texto: `${t.treino ? 'Treino terminado.' : 'O turno começa a valer.'} O painel no alto mostra o que a loja precisa, e a seta amarela mostra onde. Bom trabalho!`, comeca: () => void (certeza = performance.now()), feito: () => performance.now() - certeza > 6500 },
    ];
    this.licao = new Licao(passos, this.cartao, (pulou) => {
      this.licao = null;
      this.seta.aponta(null);
      if (t.treino) return this.encerra('treino');
      this.aula = true;
      t.ponto = true;
      if (t.entrega === 'chegou') t.entrega = 'nao', (loja.entrega.visible = false);
      if (pulou) this.diz('Tá bom, já vi que tu sabe. Qualquer dúvida, fala comigo!');
    });
  }

  /** Terminou o tempo e não ficou ninguém para atender? */
  private acabou(t: Turno): boolean {
    return t.passou >= TURNO && !t.gente.some((f) => f.vivo && !f.fim);
  }

  private batePonto(): void {
    const t = this.turno!;
    this.ctx.audio.oneShot('click', this.ctx.player.position);
    if (!t.ponto) {
      t.ponto = true;
      return;
    }
    this.encerra('fim');
  }

  private maisCedo(): void {
    this.ctx.escolha.open('Sair mais cedo?', `${this.quem}: "Já vai? A diária fica só pelo tempo trabalhado."`, [{ nome: 'Encerrar o turno agora', cor: '#d6322a', botao: 'Encerrar', faz: () => this.encerra('cedo') }]);
  }

  /** Quer sair pela porta da rua: com turno aberto, avisa uma vez antes. */
  podeSair(): boolean {
    if (!this.turno || this.sairT > 0) return true;
    this.sairT = 6;
    this.ctx.hud.toast('O turno ainda não acabou! Se sair agora, recebe só pelo tempo trabalhado. Use a porta de novo para confirmar.', 5);
    return false;
  }

  /** Saiu da loja (pela porta, desmaiou, abriu outro jogo). */
  saiu(): void {
    if (this.turno) this.encerra('fora');
    this.loja = null;
  }

  private encerra(como: 'fim' | 'cedo' | 'fora' | 'treino'): void {
    const t = this.turno;
    if (!t) return;
    const { ctx } = this;
    const media = t.notas.length ? t.notas.reduce((a, b) => a + b, 0) / t.notas.length : 0;
    const n = NIVEIS[t.nivel - 1];
    const fez = Math.min(1, t.passou / TURNO);
    const est = como === 'fim' ? estrelas(media, t.atendidos) : 0;
    this.larga();
    if (como === 'treino' || (this.licaoCortada && !t.passou)) {
      this.licaoCortada = false;
      if (como === 'treino') this.diz('É isso! Amanhã tem turno valendo dinheiro.');
      return;
    }
    const diaria = Math.round((n.diaria * fez) / 5) * 5;
    const bonus = est === 3 ? Math.round((n.diaria * 0.3) / 5) * 5 : est === 2 ? Math.round((n.diaria * 0.12) / 5) * 5 : 0;
    const porGente = t.atendidos * POR_FREGUES;
    const desconto = Math.min(diaria + porGente, t.faltou + t.ruins * 100);
    const estudo = Math.round(((diaria + porGente + bonus) * this.o.extra()) / 5) * 5;
    const total = diaria + porGente + bonus + estudo + t.gorjetas - desconto;
    const antes = this.xp;
    const ganhou = Math.round(t.atendidos * 6 + t.repostos * 0.25 + t.certos * 4 + t.limpas * 10 + est * 25);
    this.xpAntes = antes;
    this.xp += ganhou;
    this.ultimo = ctx.clock.day;
    this.turnos++;
    this.melhor = Math.max(this.melhor, est);
    ctx.wallet.earn(total);
    ctx.needs?.add('diversao', est * 4);
    if (como === 'fora') return ctx.hud.toast(`Você saiu no meio do turno. Recebeu ${brl(total)} pelo tempo trabalhado.`, 6);
    const [a, b] = [nivelDe(antes), this.nivel];
    const deste = NIVEIS[b - 1];
    const prox = NIVEIS[b];
    const f = (xp: number) => (prox ? THREE.MathUtils.clamp((xp - deste.xp) / (prox.xp - deste.xp), 0, 1) : 1);
    this.abreMouse();
    ctx.audio.oneShot('estrela', ctx.player.position);
    this.placar.abre(
      {
        titulo: 'FIM DO TURNO',
        estrelas: est,
        fala: `${this.quem}: "${como === 'cedo' ? 'Foi cedo hoje, hein?' : ['Hoje foi difícil. Amanhã a gente melhora.', 'Deu pro gasto. Cuidado com a fila!', 'Bom trabalho! A loja ficou em ordem.', 'Eita, que turno! Os fregueses saíram elogiando.'][est]}"`,
        linhas: [
          [`Diária (${n.nome})`, brl(diaria)],
          [`Fregueses atendidos: ${t.atendidos}`, `+ ${brl(porGente)}`],
          ...(t.gorjetas ? [['Gorjetas', `+ ${brl(t.gorjetas)}`] as [string, string]] : []),
          ...(bonus ? [['Prêmio pelas estrelas', `+ ${brl(bonus)}`] as [string, string]] : []),
          ...(estudo ? [['Adicional de estudo', `+ ${brl(estudo)}`] as [string, string]] : []),
          ...(desconto ? [[t.ruins ? 'Desconto (troco a mais e mercadoria ruim)' : 'Desconto (troco a mais)', `- ${brl(desconto)}`] as [string, string]] : []),
          [`Satisfação ${media.toFixed(1).replace('.', ',')} de 5 · foram embora: ${t.perdidos}`, `${t.repostos} repostos`],
        ],
        total: ['Você recebeu', brl(total)],
        nivel: { nome: `${deste.nome} · nível ${b}`, de: b > a ? 0 : f(antes), ate: f(this.xp), falta: prox ? `+${ganhou} pontos · faltam ${prox.xp - this.xp}` : `+${ganhou} pontos`, subiu: b > a ? `Subiu de cargo! ${deste.novidade}` : undefined },
        botao: 'Receber',
      },
      () => {
        this.fechaMouse();
        ctx.audio.oneShot('moeda', ctx.player.position);
      },
    );
  }
  private licaoCortada = false;

  /** Desfaz tudo que é do turno, na hora. */
  larga(): void {
    const t = this.turno;
    this.licaoCortada = !!this.licao;
    this.licao?.larga();
    this.licao = null;
    this.nota.fecha();
    if (!t) return;
    this.turno = null;
    this.caixa?.descarta();
    this.caixa = null;
    this.soltaTudo();
    for (const f of t.gente) f.descarta();
    this.poca = null;
    this.repondo = null;
    this.seta.some();
    this.painel.mostra(null);
    this.loja?.arruma();
    if (this.roupa) this.ctx.player.look.setOutfit(this.roupa);
    this.roupa = null;
  }

  // ------------------------------------------------------------------ mouse solto nas telas

  private abreMouse(): void {
    this.prendeu ||= this.o.input.pointerLocked;
    if (document.pointerLockElement) document.exitPointerLock();
  }
  private fechaMouse(): void {
    if (this.prendeu && !this.o.touch && !this.escolhendo) this.o.input.lockPointer(this.o.canvas);
    this.prendeu = false;
  }

  // ------------------------------------------------------------------ repor

  private pega(i: number): void {
    const { loja } = this;
    const t = this.turno;
    if (!loja || !t) return;
    const n = Math.min(t.nivel >= 3 ? 2 : 1, loja.estoque[i]);
    if (!n) return this.ctx.hud.toast(`Acabou ${artigo(i)} no estoque. ${t.entrega === 'feita' ? 'Só amanhã agora.' : 'Mais tarde chega entrega.'}`, 3.5);
    loja.guardaCaixas(i, loja.estoque[i] - n);
    this.mao = { oque: 'caixa', i, n: n * POR_CAIXA };
    for (let k = 0; k < n; k++) {
      const c = loja.naMao[i];
      const m = new THREE.Mesh(c.geometry, c.material);
      m.position.set(0, (n > 1 ? 0.8 : 0.93) + k * 0.32, 0.38);
      this.levando.add(m);
    }
    this.ctx.player.look.group.add(this.levando);
    this.ctx.player.carregando = true;
    this.ctx.audio.oneShot('click', this.ctx.player.position);
  }

  private devolve(): void {
    const m = this.mao;
    if (m?.oque !== 'caixa') return;
    this.loja!.guardaCaixas(m.i, this.loja!.estoque[m.i] + Math.max(1, Math.round(m.n / POR_CAIXA)));
    this.soltaTudo();
    this.ctx.audio.oneShot('bump', this.ctx.player.position);
  }

  private soltaTudo(): void {
    if (this.mao?.oque === 'rodo' && this.loja) {
      this.loja.p.raiz.add(this.loja.rodo);
      this.loja.rodo.position.copy(this.loja.p.em(BALDE.x, 0, BALDE.z));
      this.loja.rodo.rotation.set(0, 0, 0);
    }
    this.mao = null;
    this.repondo = null;
    this.levando.clear();
    this.levando.removeFromParent();
    this.ctx.player.carregando = false;
  }

  private repoe(i: number): void {
    const m = this.mao;
    if (m?.oque !== 'caixa') return;
    if (m.i !== i) {
      this.ctx.audio.oneShot('erro', this.ctx.player.position);
      const c = CORREDORES[LUGARES[m.i].corredor];
      return this.ctx.hud.toast(`Aqui é o lugar d${artigo(i)}. ${artigo(m.i).replace(/^o/, 'O')} fica no ${c}.`, 4);
    }
    if (this.loja!.secoes[i].tem >= CHEIA) return this.ctx.hud.toast('Essa prateleira já está cheia. Guarde a caixa no estoque.', 3.5);
    this.repondo = { i, t: 0 };
  }

  /** As unidades vão para a prateleira uma atrás da outra. */
  private vaiRepondo(dt: number): void {
    const r = this.repondo;
    const m = this.mao;
    if (!r || m?.oque !== 'caixa') return;
    const s = this.loja!.secoes[r.i];
    const f = frente(r.i, 0.7);
    const j = this.jogador();
    if (Math.hypot(j.x - f.x, j.z - f.z) > 2) return void (this.repondo = null);
    r.t += dt;
    while (r.t > 0.075) {
      r.t -= 0.075;
      if (!m.n || s.tem >= CHEIA) {
        this.repondo = null;
        if (!m.n) this.soltaTudo();
        this.ctx.audio.oneShot('bump', this.ctx.player.position);
        return;
      }
      m.n--;
      s.tem++;
      this.turno!.repostos++;
      if (s.tem % 2) this.ctx.audio.oneShot('click', this.ctx.player.position);
      if (this.levando.children.length > Math.ceil(m.n / POR_CAIXA)) this.levando.children[this.levando.children.length - 1].removeFromParent();
    }
  }

  // ------------------------------------------------------------------ entrega, chão e dúvidas

  private chegaEntrega(): void {
    const t = this.turno!;
    t.entrega = 'chegou';
    this.loja!.entrega.visible = true;
    this.ctx.audio.oneShot('horn3', this.loja!.p.em(PALETE.x, 1, PALETE.z));
    if (!this.licao) this.diz('Chegou a entrega! As caixas tão no estoque, vai lá conferir.', 5);
  }

  private confere(): void {
    const t = this.turno!;
    const loja = this.loja!;
    this.abreMouse();
    confere(this.nota, this.ctx.clock, t.ativos, (r) => {
      t.entrega = 'feita';
      t.certos += r.certos;
      t.ruins += r.ruins;
      loja.entrega.visible = false;
      for (const i of r.entrou) loja.guardaCaixas(i, Math.min(PILHA, loja.estoque[i] + 1));
      this.fechaMouse();
      this.ctx.hud.toast(r.ruins ? `Entrega conferida: ${r.certos} de 5. Entrou mercadoria ruim, e isso desconta.` : r.certos === 5 ? 'Entrega conferida sem nenhum erro!' : `Entrega conferida: ${r.certos} de 5.`, 4);
    }, (certo) => this.ctx.audio.oneShot(certo ? 'bip' : 'erro', this.ctx.player.position));
  }

  private derrama(): void {
    const t = this.turno!;
    const loja = this.loja!;
    const c = Math.floor(Math.random() * 3);
    this.poca = { x: -2.8 + c * 2.8 + (Math.random() - 0.5) * 0.5, z: -6.9 - Math.random() * 2.8 };
    t.pocas++;
    const w = loja.p.em(this.poca.x, 0.015, this.poca.z);
    loja.poca.position.copy(w);
    loja.poca.visible = true;
    this.pocaPos.copy(w).setY(w.y + 0.5);
    this.diz(`Derramaram óleo no ${CORREDORES[c]}! Pega o rodo no estoque antes que alguém escorregue.`, 6);
  }

  private pegaRodo(): void {
    this.mao = { oque: 'rodo' };
    const { rodo } = this.loja!;
    this.ctx.player.look.group.add(rodo);
    rodo.position.set(-0.3, 0.12, 0.34);
    rodo.rotation.set(0.22, 0, 0);
    this.ctx.audio.oneShot('click', this.ctx.player.position);
  }

  private limpa(): void {
    this.poca = null;
    this.loja!.poca.visible = false;
    this.pocaPos.y = -1e4;
    this.turno!.limpas++;
    this.ctx.audio.oneShot('flush', this.ctx.player.position);
    this.ctx.needs?.add('energia', -1);
    this.ctx.hud.toast('Chão limpo! Agora devolva o rodo ao balde.', 3);
  }

  private comDuvida(): Fregues | null {
    return this.turno?.gente.find((f) => f.vivo && f.estado === 'pergunta') ?? null;
  }

  private ajuda(f: Fregues): void {
    const i = f.duvida;
    const certo = LUGARES[i].corredor;
    this.ctx.escolha.open(f.nome, `"Onde fica ${artigo(i)}, por favor?"`, CORREDORES.map((c, k) => ({
      nome: c, cor: '#1f4f94', botao: 'Apontar', faz: () => {
        if (f.estado !== 'pergunta') return;
        if (k === certo) f.humor = Math.min(5, f.humor + 0.6), f.mostra('bem');
        else f.chateia(0.9);
        this.ctx.audio.oneShot(k === certo ? 'bip' : 'erro', f.pos);
        this.ctx.hud.toast(`${f.nome}: "${k === certo ? 'Obrigado! Achei fácil agora.' : 'Fui lá e não era... obrigado mesmo assim.'}"`, 3);
        f.proximo();
      },
    })));
  }

  // ------------------------------------------------------------------ fregueses

  private assume(): void {
    const { player } = this.ctx;
    const { p } = this.loja!;
    player.teleport(p.em(ATRAS_DO_CAIXA.x, FOOT_OFFSET + 0.02, ATRAS_DO_CAIXA.z));
    player.facing = (p.e * Math.PI) / 2;
    this.abreMouse();
    this.caixa!.entra();
  }

  private atendeu(f: Fregues, faltou: number, gorjeta: number): void {
    const t = this.turno;
    if (!t) return;
    t.faltou += faltou;
    t.gorjetas += gorjeta;
    t.atendidos++;
    this.despede(f, 'atendido');
  }

  /** O freguês vai embora: vale a opinião dele. */
  private despede(f: Fregues, como: 'atendido' | 'desistiu'): void {
    const t = this.turno!;
    const nota = como === 'desistiu' ? 0 : THREE.MathUtils.clamp(f.humor - (1 - f.paciencia) * 2.2, 0, 5);
    t.notas.push(nota);
    for (const q of t.filas) if (q.includes(f)) q.splice(q.indexOf(f), 1);
    f.embora(como);
    f.mostra(nota >= 3.6 ? 'bem' : nota >= 2 ? 'serio' : 'bravo', 4);
  }

  /** Um freguês entra na loja. Devolve se coube. */
  chega(lista: { i: number; n: number }[], frutas: number, caixa: number): Fregues | null {
    const t = this.turno!;
    let f = t.gente.find((q) => !q.vivo) ?? null;
    if (!f) {
      if (t.gente.length >= (this.o.touch ? 6 : 8)) return null;
      t.gente.push((f = new Fregues(this.loja!)));
    }
    f.nasce(lista, frutas, caixa, movimento(t.passou / TURNO) - 1);
    return f;
  }

  private sorteiaFregues(t: Turno): void {
    const n = 1 + Math.floor(Math.random() * (t.nivel >= 3 ? 3 : 2.4));
    const escolhidos = [...t.ativos].sort(() => Math.random() - 0.5).slice(0, n);
    const frutas = t.nivel >= 2 && Math.random() < 0.4 ? 1 : 0;
    const f = this.chega(escolhidos.map((i) => ({ i, n: 1 + Math.floor(Math.random() * 2.3) })), frutas, Math.random() < NO_OUTRO_CAIXA[t.nivel - 1] ? 0 : 1);
    if (f && !this.comDuvida() && t.passou > 25 && Math.random() < 0.2) {
      f.duvida = escolhidos[0];
      f.vai(-0.7 + Math.random(), -4.75, 'escolhe', 0);
      f.estado = 'pergunta';
      f.espera = 32;
    }
  }

  private cuidaDaGente(t: Turno, dt: number): void {
    const j = this.jogador();
    for (const f of t.gente) {
      if (!f.vivo) continue;
      f.update(dt, t.gente, j, (q, texto) => !this.caixa?.ativo && this.ctx.hud.toast(`${q.nome}: "${texto}"`, 3));
      if (f.estado === 'pergunta') {
        if ((f.espera -= dt) < 0) f.chateia(0.5), f.proximo();
        else this.duvidaPos.copy(f.pos).setY(f.pos.y + 1.2);
      }
      // (foi embora sem achar nada: também dá a opinião dele, uma vez)
      if (f.fim === 'vazio' && !t.avisos.has(`v${f.modelo.group.id}`)) {
        t.avisos.add(`v${f.modelo.group.id}`);
        t.notas.push(Math.min(1.5, f.humor));
        t.perdidos++;
      } else if (f.fim !== 'vazio') t.avisos.delete(`v${f.modelo.group.id}`);
      if (f.estado === 'fila' && !t.filas[f.caixa].includes(f)) {
        if (f.caixa === 1 && t.filas[1].length >= 5) f.caixa = 0;
        else if (f.caixa === 0 && t.filas[0].length >= 5) f.caixa = 1;
        t.filas[f.caixa].push(f);
      }
    }
    for (const fila of t.filas) fila.forEach((f, i) => f.estado === 'fila' && f.naFila(i));
    // a fila do jogador vai perdendo a paciência (na aula, não)
    if (!this.licao) {
      for (const f of [...t.filas[1]]) {
        if (f.chegando) continue;
        f.paciencia = Math.max(0, f.paciencia - (dt * (f.estado === 'caixa' ? 0.4 : 1)) / PACIENCIA[t.nivel - 1]);
        if (f.paciencia <= 0 && f.estado === 'fila') {
          t.perdidos++;
          this.despede(f, 'desistiu');
          if (!this.caixa?.ativo) this.ctx.hud.toast(`${f.nome}: "${sorteia(['Cansei de esperar!', 'Vou comprar em outro lugar!', 'Cadê quem atende nesse caixa?'])}"`, 3.5);
        }
      }
    }
    const vez = t.filas[1][0];
    if (this.caixa?.ativo && !this.caixa.fregues && vez?.pronto) this.caixa.chama(vez);
    const dela = t.filas[0][0];
    if (dela?.pronto) {
      t.moca += dt;
      if (t.moca > 3 + dela.compras.length * 1.5) {
        t.moca = 0;
        this.despede(dela, 'atendido');
      }
    } else t.moca = 0;
  }

  // ------------------------------------------------------------------ o que fazer agora

  private jogador(): Pt {
    const { p } = this.loja!;
    const f = this.ctx.player.feet();
    return { x: (f.x - p.origem.x) * p.e, z: f.z - p.origem.z };
  }

  tarefa(): Tarefa {
    const t = this.turno!;
    const loja = this.loja!;
    const m = this.mao;
    const vaga = (i: number) => ({ x: vagaX(i), z: VAGA_Z + 0.62 });
    if (this.acabou(t)) return { texto: 'Acabou o turno! Bata o ponto no estoque.', icone: 'relogio', alvo: { x: PONTO.x, z: PONTO.z - 0.6 } };
    if (m?.oque === 'caixa') {
      const c = CORREDORES[LUGARES[m.i].corredor];
      return loja.secoes[m.i].tem >= CHEIA ? { texto: 'Prateleira cheia: guarde a caixa no estoque', icone: 'caixote', alvo: vaga(m.i) } : { texto: `Leve ${artigo(m.i)} para o ${c}`, icone: 'caixote', alvo: frente(m.i, 0.85) };
    }
    if (m) return this.poca ? { texto: 'Limpe o óleo derramado', icone: 'limpar', urgente: true, alvo: this.poca } : { texto: 'Devolva o rodo ao balde', icone: 'limpar', alvo: BALDE };
    const fila = t.filas[1].filter((f) => f.estado === 'fila');
    const pior = fila.length ? Math.min(...fila.map((f) => f.paciencia)) : 1;
    if (fila.length) return { texto: fila.length === 1 ? 'Tem freguês no seu caixa' : `${fila.length} fregueses no seu caixa!`, icone: 'dinheiro', urgente: pior < 0.45 || fila.length > 2, barra: pior, alvo: ATRAS_DO_CAIXA };
    if (this.poca) return { texto: 'Óleo no chão! Pegue o rodo no estoque', icone: 'limpar', urgente: true, alvo: BALDE };
    const d = this.comDuvida();
    if (d) return { texto: `${d.nome} precisa de ajuda`, icone: 'falar', alvo: { x: d.x, z: d.z, alto: 2.35 } };
    if (t.entrega === 'chegou') return { texto: 'Confira a entrega no estoque', icone: 'caixote', alvo: PALETE };
    const vazia = t.ativos.filter((i) => loja.estoque[i] > 0).sort((a, b) => loja.secoes[a].tem - loja.secoes[b].tem)[0];
    if (vazia !== undefined && loja.secoes[vazia].tem <= 14) {
      const n = loja.secoes[vazia].tem;
      return { texto: `${n ? 'Está acabando' : 'Acabou'} ${artigo(vazia)}: busque no estoque`, icone: 'caixote', urgente: n < 4, alvo: vaga(vazia) };
    }
    return { texto: 'Tudo em ordem. Fique de olho na loja!', icone: 'rir' };
  }

  private aponta(dt: number): void {
    if ((this.rotaT -= dt) > 0) return;
    this.rotaT = 0.2;
    const loja = this.loja!;
    const alvoDaAula = this.licao ? (this.licao.passo?.alvo?.() ?? null) : undefined;
    let alvo: { pos: THREE.Vector3; alto?: number } | null = null;
    if (alvoDaAula !== undefined) alvo = alvoDaAula;
    else {
      const q = this.tarefa().alvo;
      if (q) alvo = { pos: loja.p.em(q.x, 0, q.z), alto: q.alto };
    }
    if (!alvo || this.escolhendo) return this.seta.aponta(null);
    const j = this.jogador();
    const ali = { x: (alvo.pos.x - loja.p.origem.x) * loja.p.e, z: alvo.pos.z - loja.p.origem.z };
    this.seta.aponta(alvo.pos, alvo.alto, [j, ...caminho(j, ali)].map((q) => loja.p.em(q.x, 0, q.z)));
  }

  // ------------------------------------------------------------------ a cada quadro

  update(dt: number, camera: THREE.PerspectiveCamera): void {
    const t = this.turno;
    const { input } = this.o;
    if (this.placar.aberto && (input.apertou('Enter') || input.apertou('Space') || input.apertou('KeyE'))) this.placar.tecla();
    if (!t || !this.loja) return;
    if (this.licao && input.apertou('KeyP')) this.licao.pula();
    if (this.nota.aberta || this.placar.aberto || dt <= 0) return;
    this.licao?.update();
    if (!this.turno) return;
    const { player, needs } = this.ctx;
    if (this.mao?.oque === 'caixa') player.speedMul *= 0.86;
    if (!this.licao) {
      t.passou += dt * 0.5;
      needs?.add('energia', (-3.5 * dt) / 120);
      const f = t.passou / TURNO;
      if (f < 0.94 && (t.proximo -= dt) <= 0) {
        this.sorteiaFregues(t);
        t.proximo = (INTERVALO[t.nivel - 1] / Math.max(0.5, movimento(f))) * (0.75 + Math.random() * 0.5);
      }
      if (t.entrega === 'nao' && f > 0.33) this.chegaEntrega();
      if (t.nivel >= 2 && !this.poca && f < 0.85 && f > 0.18 + t.pocas * 0.42) this.derrama();
      if (f > 0.5 && !t.avisos.has('pico')) t.avisos.add('pico'), this.diz('Hora do movimento! Segura a fila!', 4);
      if (f >= 1 && !t.avisos.has('fim')) t.avisos.add('fim'), this.diz('Deu a hora! Termina quem tá na fila e bate o ponto.', 5);
    }
    this.sairT -= dt;
    this.vaiRepondo(dt);
    this.cuidaDaGente(t, dt);
    this.caixa?.update(dt, input);
    this.aponta(dt);
    this.seta.update(dt, camera);
    if (this.licao || this.caixa?.ativo) this.painel.mostra(null);
    else {
      const q = this.tarefa();
      const resta = Math.max(0, TURNO - t.passou);
      const s = Math.ceil(resta * 2);
      this.painel.mostra({
        f: t.passou / TURNO, resta: resta ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : 'Fim', nota: t.notas.length ? t.notas.reduce((a, b) => a + b, 0) / t.notas.length : null,
        fila: t.filas[1].length, ganho: brl(t.atendidos * POR_FREGUES + t.gorjetas), tarefa: q.texto, icone: q.icone, urgente: !!q.urgente, barra: q.barra ?? null,
      });
    }
  }

  camera(c: THREE.PerspectiveCamera): boolean {
    // (o turno acabou com o caixa aberto: o último ainda devolve a lente ao normal)
    if (this.caixa) this.lente = this.caixa;
    return this.lente?.olha(c) ?? false;
  }
  private lente: Caixa | null = null;
}
