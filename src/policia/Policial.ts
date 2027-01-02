import type * as THREE from 'three';
import { dados, inteiro, num, type Dados } from '../core/Salvo';
import { brl } from '../economy/Wallet';
import type { Action } from '../interaction/Interaction';
import type { Mundo } from '../noite/mundo';
import { cara } from '../crime/faccao/Bonde';
import { ROUPAS, type Look } from '../player/CharacterModel';
import type { MapServico } from '../ui/BigMap';
import type { Anotacao, PaginaDoCaderno } from '../ui/Caderno';
import type { Opcao } from '../ui/Escolha';
import { TelaDaProva } from '../ui/Prova';
import { freguesLook, Pessoa } from '../world/comercio/gente';
import { ocupado } from '../world/comercio/util';
import { Curso } from './Curso';
import { Patrulha } from './Viatura';
import { Plantao, type Rendeu } from './Plantao';
import { ABRE, ADVERTENCIAS, APOSTILA, cargoDe, CARGOS, ESPERA, EXAME, MODOS, type Modo, FARDA_DA_PM, FARDA_DE_ALUNO, FECHA, INSCRICAO, ORDEM_DOS_TREINOS, PROVA, QUESTOES, SARGENTO, TREINOS, type NomeDoTreino } from './dados';
import { CAMPO } from './lugar';

/** Até onde quem joga chegou na polícia. */
export type Fase = 'fora' | 'inscrito' | 'escrita' | 'apto' | 'soldado';
const FASES: Fase[] = ['fora', 'inscrito', 'escrita', 'apto', 'soldado'];
const estrelas = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n);

/** A carreira na polícia: concurso, exame, curso e, depois de formado, o serviço. */
export class Policial {
  fase: Fase = 'fora';
  /** Exame físico: barra e corrida já feitas. */
  readonly exame = { barra: false, volta: false };
  readonly notas: Record<NomeDoTreino, number> = { corrida: 0, tiro: 0, abordagem: 0, direcao: 0 };
  acertos = 0;
  /** Dia da última prova escrita (uma por dia). */
  private provaDia = -1;
  readonly curso: Curso;
  readonly prova = new TelaDaProva();
  readonly noMapa: MapServico;
  readonly plantao: Plantao;
  readonly patrulha: Patrulha;
  /** Experiência na carreira, advertências, serviços feitos de cada tipo e o dia do último. */
  xp = 0;
  advertencias = 0;
  readonly feitos: Record<Modo, number> = { ronda: 0, viatura: 0, blitz: 0 };
  private ultimoDia = -1;
  /** Dia em que perdeu a farda (−1 = nunca). */
  expulso = -1;
  /** Serviços feitos para o Bonde quando entrou para a polícia: mais um, e perde a farda. */
  private bonde0 = 0;
  private avisouTiro = 0;
  /** Quem quer saber que perdeu a farda (a colega do curso). */
  aoPerder: (() => void) | null = null;
  /** Terminou um serviço inteiro (bem ou mal). */
  aoServir: ((bem: boolean) => void) | null = null;
  /** A Helena está no campo agora? E a conversa dela (posta pela paquera). */
  temHelena: () => boolean = () => false;
  comHelena: () => Action[] = () => [];
  lookDaHelena(servico = this.soldado): Look {
    const l = cara('helena');
    return servico ? { ...l, outfit: FARDA_DA_PM } : l;
  }
  get chaoDaHelena(): { meio: THREE.Vector3; ry: number; raiz: THREE.Object3D; longe: number } {
    return { meio: this.curso.campo.em(5.2, 0.03, -18.4), ry: Math.PI, raiz: this.w.ctx.b.scene, longe: 3.1 };
  }
  /** O nome de quem joga está ligado ao crime? */
  get sujo(): boolean {
    const { crime } = this.w;
    return crime.ficha > 0 || !!crime.preso || crime.nivel >= 3 || !!crime.bonde.missao || crime.bonde.feitas > this.bonde0;
  }

  constructor(private w: Mundo) {
    const { ctx } = w;
    this.curso = new Curso(w);
    this.prova.som = (s) => ctx.audio.oneShot(s, ctx.player.position);
    this.noMapa = { x: CAMPO.x, z: CAMPO.z - CAMPO.hw, nome: CAMPO.nome, cor: '#1d2b4a', aberto: () => this.aberto, hora: () => `Todo dia, das ${ABRE}h às ${FECHA}h` };
    this.gente();
    this.plantao = new Plantao(w, {
      xp: () => this.xp, pode: () => this.soldado, adverte: (m, s) => this.adverte(m, s), fim: (r) => this.fimDoServico(r),
      salva: (ok, nota) => {
        if (!ok) return;
        w.ctx.wallet.earn(800);
        w.crime.fama(3);
        this.ganhaXp(nota * 3);
      },
    });
    this.patrulha = new Patrulha(w, this.plantao);
    this.plantao.dupla = this.patrulha;
    w.crime.naLei = (que) => this.naLei(que);
  }
  get aberto(): boolean {
    const h = this.w.ctx.clock.hour;
    return h >= ABRE && h < FECHA;
  }
  get ativo(): boolean {
    return this.curso.ativo || this.plantao.ativo;
  }
  get cargo(): string {
    return CARGOS[cargoDe(this.xp)].nome;
  }
  /** Um papel na tela: o jogo espera. */
  get lendo(): boolean {
    return this.prova.isOpen || this.patrulha.blitz.tela.isOpen;
  }
  get soldado(): boolean {
    return this.fase === 'soldado';
  }

  // ------------------------------------------------------------------ quem fica no campo

  private gente(): void {
    const { ctx } = this.w;
    const { campo } = this.curso;
    const loja = { get open() { return true; } };
    const la = () => this.aberto;
    const sargento = freguesLook({ nome: SARGENTO, jeito: 'moço' });
    Object.assign(sargento, { skin: '#7a4a2e', hair: '#1a1512', mustache: true, belly: false, outfit: FARDA_DA_PM });
    const pos = campo.em(1.6, 0.03, -20.5);
    new Pessoa(ctx, loja, { look: () => sargento, pos, yaw: Math.PI, jeito: 'atende', quando: la });
    ctx.ix.add({ name: SARGENTO, pos: pos.clone().setY(pos.y + 1.1), radius: 2.3, actions: () => this.comSargento() });
    // a Helena, separada da fila, conferindo o caderninho
    const h = campo.em(5.2, 0.03, -18.8);
    new Pessoa(ctx, loja, { look: () => this.lookDaHelena(), pos: h, yaw: Math.PI, jeito: 'atende', quando: () => this.temHelena() });
    ctx.ix.add({ name: 'Helena', pos: h.clone().setY(h.y + 1.1), radius: 2.2, actions: () => (!this.temHelena() || this.curso.ativo || ctx.player.anchor || ocupado() ? [] : this.comHelena()) });
    // os colegas em forma
    for (const [i, nome] of ['Recruta Davi', 'Recruta Jonas', 'Recruta Marli'].entries()) {
      const l = freguesLook({ nome, jeito: i === 2 ? 'moça' : 'rapaz' });
      l.outfit = FARDA_DE_ALUNO;
      new Pessoa(ctx, loja, { look: () => l, pos: campo.em(-2.6 + i * 1.3 - 3, 0.03, -17.6), yaw: Math.PI, jeito: 'olha', quando: la });
    }
  }
  private comSargento(): Action[] {
    const { ctx } = this.w;
    if (!this.aberto || ctx.player.anchor || this.curso.ativo || ocupado()) return [];
    return [{ label: `Falar com o ${SARGENTO}`, run: () => this.conversa() }];
  }
  private fala(t: string, s = 6): void {
    this.w.ctx.hud.toast(`${SARGENTO}: "${t}"`, s);
  }

  // ------------------------------------------------------------------ na delegacia: inscrição e prova

  noBalcao(): Action[] {
    if (this.fase === 'apto') return [];
    if (this.soldado) return this.plantao.ativo ? [{ label: 'Encerrar o serviço', run: () => this.plantao.acaba('Você encerrou antes da hora.') }] : [{ label: 'Entrar em serviço', run: () => this.escala() }];
    return [{ label: 'Concurso da polícia', run: () => this.edital() }];
  }
  /** Por que não pode nem se inscrever (vazio = pode). */
  private get impede(): string {
    const { crime } = this.w;
    if (crime.ficha) return 'Sua ficha está suja. Limpe com a Doutora Salete, aqui mesmo no balcão.';
    if (this.expulso >= 0 && this.w.ctx.clock.day < this.expulso + ESPERA) return `Você perdeu a farda. Pode tentar de novo em ${this.expulso + ESPERA - this.w.ctx.clock.day} dia(s).`;
    if (crime.nivel) return 'Você está sendo procurado. Resolva isso primeiro.';
    return '';
  }
  edital(): void {
    const { ctx, crime } = this.w;
    const { escolha, clock, hud, wallet } = ctx;
    const nao = this.impede;
    const ler: Opcao = { nome: 'Ler a apostila', detalhe: 'De graça. Tudo que cai na prova está nela', cor: '#2c63b8', botao: 'Ler', faz: () => this.prova.apostila(APOSTILA, () => this.edital()) };
    if (this.fase === 'escrita') {
      return escolha.open('CONCURSO DA POLÍCIA', `Você passou na prova escrita (${this.acertos} de ${PROVA.caem}). Agora é o exame físico, com o ${SARGENTO}, no Centro de Treinamento, na Avenida da Lagoa.`, [
        { nome: 'Exame físico', detalhe: `Barra e corrida, das ${ABRE}h às ${FECHA}h`, cor: '#2f9a55', botao: 'Ver no mapa', faz: () => this.w.marca(this.noMapa, 'Centro de Treinamento') },
      ]);
    }
    const passos = `Como funciona: 1. prova escrita, 2. exame físico, 3. quatro treinos. Quem passa em tudo vira soldado, com farda e salário.`;
    const l: Opcao[] = [ler];
    if (this.fase === 'fora') {
      l.unshift({
        nome: nao ? 'Inscrição' : `Fazer a inscrição: ${brl(INSCRICAO)}`, detalhe: nao || 'Ficha limpa: pode se inscrever', cor: nao ? '#8a8f94' : '#2f9a55', apagada: !!nao, botao: nao ? 'Não pode' : 'Inscrever',
        faz: () => {
          if (nao) return hud.toast(`Plantonista: "${nao}"`, 5);
          const assina = () => {
            if (!wallet.pay(INSCRICAO)) return hud.toast(`Plantonista: "A taxa é de ${brl(INSCRICAO)}. Volte quando tiver."`, 5);
            this.fase = 'inscrito';
            this.bonde0 = crime.bonde.feitas;
            ctx.audio.oneShot('moeda', ctx.player.position);
            this.edital();
          };
          if (!crime.bonde.entrou) return assina();
          escolha.open('INVESTIGAÇÃO SOCIAL', 'Plantonista: "Aqui diz que você andou com o Bonde do Mirante. Polícia e Bonde não combinam: se fizer mais um serviço para eles, perde a farda na hora."', [
            { nome: 'Larguei essa vida', detalhe: 'Você promete não fazer mais serviço para o Bonde', cor: '#2f9a55', botao: 'Prometer', faz: assina },
            { nome: 'Deixa pra lá', cor: '#8a8f94', botao: 'Voltar', faz: () => undefined },
          ]);
        },
      });
    } else {
      const hoje = this.provaDia === clock.day;
      l.push({
        nome: 'Fazer a prova escrita', detalhe: hoje ? 'Você já fez a prova hoje. Volte amanhã' : `${PROVA.caem} perguntas. Precisa acertar ${PROVA.passa}`, cor: hoje || nao ? '#8a8f94' : '#2f9a55', apagada: hoje || !!nao, botao: hoje ? 'Amanhã' : nao ? 'Não pode' : 'Começar',
        faz: () => {
          if (hoje || nao) return hud.toast(`Plantonista: "${nao || 'Uma prova por dia. Estude a apostila e volte amanhã.'}"`, 5);
          this.provaDia = clock.day;
          this.prova.faz(QUESTOES, PROVA.caem, PROVA.passa, (n) => {
            ctx.clock.advance(60);
            this.acertos = Math.max(this.acertos, n);
            if (n < PROVA.passa) return hud.toast(`Plantonista: "Foram ${n} certas. Precisava de ${PROVA.passa}. Leia a apostila e tente amanhã."`, 7);
            this.fase = 'escrita';
            this.edital();
          });
        },
      });
    }
    escolha.open('CONCURSO DA POLÍCIA', `Plantonista: "${passos}"`, l);
  }

  // ------------------------------------------------------------------ no campo: exame físico e treinos

  conversa(): void {
    const { ctx, crime } = this.w;
    const { escolha } = ctx;
    if (this.fase === 'fora' || this.fase === 'inscrito') {
      return escolha.open(SARGENTO.toUpperCase(), '"Aqui só treina quem passou na prova escrita. A inscrição é no balcão da Delegacia, no Centro. Precisa de ficha limpa."', [
        { nome: 'Delegacia de Polícia', detalhe: 'Inscrição e prova escrita', cor: '#1d2b4a', botao: 'Ver no mapa', faz: () => {
          const d = crime.m.servicos.find((s) => s.tipo === 'delegacia');
          if (d) this.w.marca(d, 'Delegacia');
        } },
      ]);
    }
    if (crime.ficha || crime.nivel) return this.fala('Com problema na justiça você não treina. Resolva na delegacia e volte.');
    if (this.fase === 'escrita') {
      const { barra, volta } = this.exame;
      const c = ctx.corpo;
      const faz = (q: 'barra' | 'volta') => () => this.explica(q);
      return escolha.open('EXAME FÍSICO', `${SARGENTO}: "São duas provas. Quem treina na academia chega aqui rindo." Seu corpo: músculo ${Math.round(c?.musculo ?? 0)}, fôlego ${Math.round(c?.folego ?? 0)}.`, [
        { nome: 'Barra fixa', detalhe: barra ? 'Feita!' : `${EXAME.barras} subidas certas. Mais músculo deixa mais fácil`, cor: barra ? '#2f9a55' : '#c8501e', apagada: barra, botao: barra ? '✓' : 'Fazer', faz: barra ? () => this.conversa() : faz('barra') },
        { nome: 'Corrida', detalhe: volta ? 'Feita!' : `Uma volta no campo em ${EXAME.volta} segundos. Mais fôlego deixa mais fácil`, cor: volta ? '#2f9a55' : '#2c63b8', apagada: volta, botao: volta ? '✓' : 'Fazer', faz: volta ? () => this.conversa() : faz('volta') },
      ]);
    }
    const faltam = ORDEM_DOS_TREINOS.filter((q) => !this.notas[q]).length;
    escolha.open(this.soldado ? 'TREINAR DE NOVO' : 'CURSO DE SOLDADO', this.soldado ? `${SARGENTO}: "Soldado bom treina sempre. Quer melhorar qual nota?"` : `${SARGENTO}: "${faltam === 4 ? 'Bem-vindo ao curso! São quatro treinos. Pode fazer na ordem que quiser.' : `Falta${faltam > 1 ? 'm' : ''} ${faltam}. Continue assim!`}"`,
      ORDEM_DOS_TREINOS.map((q) => ({ nome: TREINOS[q].nome, detalhe: this.notas[q] ? estrelas(this.notas[q]) : TREINOS[q].curto, cor: TREINOS[q].cor, botao: this.notas[q] ? 'Repetir' : 'Treinar', faz: () => this.explica(q) })));
  }

  /** Sempre uma explicação antes, e só então começa. */
  explica(q: NomeDoTreino | 'barra' | 'volta'): void {
    const t = q === 'barra' ? {
      nome: 'Barra fixa', fala: '"Queixo passou da barra, valeu. Sem balançar!"',
      linhas: [['Como fazer', 'Uma marca vai e volta. Aperte Subir quando ela passar no verde'], ['Para passar', `${EXAME.barras} subidas certas. Com 4 erros você solta a barra`], ['Dica', 'Quanto mais músculo, maior é a faixa verde']] as [string, string][],
    } : q === 'volta' ? {
      nome: 'Corrida', fala: '"Uma volta inteira, rente à cerca. Guarde ar para o final."',
      linhas: [['O caminho', 'Siga a seta amarela em volta do campo'], ['Fôlego', 'Correr gasta o azul. Se zerar, você fica lento até recuperar'], ['Para passar', `Chegar antes de ${EXAME.volta} segundos`], ['Dica', 'Ande um trechinho antes de o fôlego acabar']] as [string, string][],
    } : TREINOS[q];
    this.w.crime.placar.abre({ explica: true, titulo: t.nome.toUpperCase(), estrelas: null, fala: `${SARGENTO}: ${t.fala}`, linhas: t.linhas, botao: 'Começar' }, () => this.curso.comeca(q, (r) => this.resultado(q, r)));
  }
  private resultado(q: NomeDoTreino | 'barra' | 'volta', r: { nota: number; texto: string; linhas: [string, string][] } | null): void {
    const { ctx, crime } = this.w;
    if (!r) return this.fala('Parou no meio? Quando quiser tentar de novo, é só falar comigo.');
    const n = ctx.needs;
    if (n) (n.add('energia', -5), n.add('sede', -8), n.add('higiene', -7));
    ctx.clock.advance(20);
    ctx.audio.oneShot(r.nota ? 'estrela' : 'erro', ctx.player.position);
    const exame = q === 'barra' || q === 'volta';
    if (exame) this.exame[q] ||= r.nota > 0;
    else this.notas[q] = Math.max(this.notas[q], r.nota);
    const nome = q === 'barra' ? 'Barra fixa' : q === 'volta' ? 'Corrida' : TREINOS[q].nome;
    crime.placar.abre({ titulo: nome.toUpperCase(), estrelas: exame ? null : r.nota, fala: r.nota ? r.texto : `${r.texto} Você pode tentar de novo agora mesmo.`, linhas: r.linhas, botao: 'Ok' }, () => this.subiu());
  }
  /** Terminou uma etapa inteira? */
  private subiu(): void {
    const { ctx, crime } = this.w;
    if (this.fase === 'escrita' && this.exame.barra && this.exame.volta) {
      this.fase = 'apto';
      return crime.placar.abre({ titulo: 'APROVADO NO CONCURSO', estrelas: null, fala: `${SARGENTO}: "Parabéns! Você foi aprovado na prova e no exame. Agora começa o curso: são quatro treinos aqui mesmo."`, linhas: [], botao: 'Vamos lá' }, () => this.conversa());
    }
    if (this.fase === 'apto' && ORDEM_DOS_TREINOS.every((q) => this.notas[q])) return this.formatura();
    if (this.fase === 'escrita' || this.fase === 'apto') this.conversa();
    void ctx;
  }
  private formatura(): void {
    const { ctx, crime } = this.w;
    this.fase = 'soldado';
    ctx.trofeus?.ganha('curso');
    const soma = ORDEM_DOS_TREINOS.reduce((s, q) => s + this.notas[q], 0);
    crime.placar.abre({
      titulo: 'FORMATURA', estrelas: soma >= 11 ? 3 : soma >= 7 ? 2 : 1,
      fala: `${SARGENTO}: "Hoje você deixa de ser recruta. Proteja quem precisa e honre essa farda, Soldado!"`,
      linhas: ORDEM_DOS_TREINOS.map((q) => [TREINOS[q].nome, estrelas(this.notas[q])] as [string, string]), botao: 'Sim, senhor!',
    }, () => this.aoFormar());
  }
  private aoFormar(): void {
    this.w.ctx.hud.toast('Você é Soldado da polícia! Apresente-se na Delegacia para começar o serviço.', 7);
    const d = this.w.crime.m.servicos.find((s) => s.tipo === 'delegacia');
    if (d) this.w.marca(d, 'Delegacia');
  }

  // ------------------------------------------------------------------ o serviço

  escala(): void {
    const { ctx, crime } = this.w;
    if (crime.ficha || crime.nivel) return ctx.hud.toast('Plantonista: "Com problema na justiça ninguém entra em serviço."', 5);
    if ((ctx.needs?.energia ?? 100) < 15) return ctx.hud.toast('Plantonista: "Você está caindo de sono. Vá dormir e volte."', 5);
    const extra = this.ultimoDia === ctx.clock.day;
    const k = cargoDe(this.xp);
    const falta: Record<Modo, string> = { ronda: '', viatura: this.feitos.ronda ? '' : 'Faça uma ronda a pé primeiro', blitz: k < 1 ? 'Só a partir de Cabo' : '' };
    const abertos = (Object.keys(MODOS) as Modo[]).filter((m) => this.modos.includes(m));
    const prox = CARGOS[k + 1];
    ctx.escolha.open(`${this.cargo.toUpperCase()} EM SERVIÇO`, `Salário de hoje: ${brl(CARGOS[k].diaria)}${extra ? ' (hora extra: metade)' : ''}. Advertências: ${this.advertencias} de ${ADVERTENCIAS}. ${prox ? `Próximo cargo: ${prox.nome}, faltam ${prox.xp - this.xp} pontos.` : ''}`,
      abertos.map((m) => ({ nome: MODOS[m].nome, detalhe: falta[m] || (this.feitos[m] ? `Feita ${this.feitos[m]} ${this.feitos[m] > 1 ? 'vezes' : 'vez'}` : 'Novidade!'), cor: falta[m] ? '#8a8f94' : { ronda: '#2c63b8', viatura: '#b3261e', blitz: '#c8501e' }[m], apagada: !!falta[m], botao: falta[m] ? 'Fechada' : 'Ir', faz: () => (falta[m] ? ctx.hud.toast(`Plantonista: "${falta[m]}."`, 4) : this.assume(m)) })));
  }
  /** Os serviços que já existem. */
  readonly modos: Modo[] = ['ronda', 'viatura', 'blitz'];
  private assume(m: Modo): void {
    const { crime, ctx } = this.w;
    const q = MODOS[m];
    crime.placar.abre({ explica: true, titulo: q.nome.toUpperCase(), estrelas: null, fala: `Plantonista: ${q.fala}`, linhas: q.linhas, botao: 'Vestir a farda' }, () => {
      const vai = () => this.plantao.comeca(m);
      if (!crime.m.interiores.dentro) return vai();
      crime.m.interiores.sai('Você veste a farda e pega a arma de serviço...');
      window.setTimeout(vai, 700);
      void ctx;
    });
  }
  private fimDoServico(r: Rendeu): void {
    const { ctx, crime } = this.w;
    const metade = this.ultimoDia === ctx.clock.day;
    this.ultimoDia = ctx.clock.day;
    const ganho = metade ? Math.round(r.ganho / 2) : r.ganho;
    if (ganho) ctx.wallet.earn(ganho);
    const cheio = !r.motivo;
    if (cheio) this.feitos[r.modo]++;
    if (cheio && r.modo !== 'ronda') this.aoServir?.(r.notas.reduce((a, b) => a + b, 0) / r.notas.length > 2.2);
    const n = ctx.needs;
    if (n) (n.add('energia', -14), n.add('sede', -12), n.add('fome', -10), n.add('higiene', -12));
    const antes = cargoDe(this.xp);
    this.xp += r.xp;
    const k = cargoDe(this.xp);
    const prox = CARGOS[k + 1];
    const media = r.notas.length ? r.notas.reduce((a, b) => a + b, 0) / r.notas.length : 0;
    crime.placar.abre({
      titulo: cheio ? 'FIM DO SERVIÇO' : 'SERVIÇO ENCERRADO', estrelas: r.notas.length ? Math.max(1, Math.round(media)) : 0,
      fala: r.motivo || (k > antes ? `Promoção! Agora você é ${CARGOS[k].nome}. ${CARGOS[k].novidade}` : media > 2.4 ? 'Plantonista: "Serviço limpo. O bairro agradece."' : 'Plantonista: "Podia ter sido melhor. Amanhã tem mais."'),
      linhas: [['Ocorrências', String(r.notas.length)], ['Pontos', `+${r.xp}`]], total: [metade ? 'Recebeu (hora extra)' : 'Recebeu', brl(ganho)],
      nivel: prox ? { nome: CARGOS[k].nome, de: k > antes ? 0 : Math.max(0, (this.xp - r.xp - CARGOS[k].xp) / (prox.xp - CARGOS[k].xp)), ate: (this.xp - CARGOS[k].xp) / (prox.xp - CARGOS[k].xp), falta: `Faltam ${prox.xp - this.xp} pontos para ${prox.nome}`, ...(k > antes ? { subiu: 'Você subiu de cargo!' } : {}) } : undefined, botao: 'Ok',
    }, () => undefined);
    ctx.audio.oneShot(ganho ? 'moeda' : 'erro', ctx.player.position);
  }
  private ganhaXp(n: number): void {
    const antes = cargoDe(this.xp);
    this.xp += n;
    const k = cargoDe(this.xp);
    if (k > antes) this.w.ctx.hud.toast(`Promoção! Agora você é ${CARGOS[k].nome}. ${CARGOS[k].novidade}`, 7);
  }
  adverte(motivo: string, emServico = this.plantao.ativo): void {
    const { ctx } = this.w;
    if (!this.soldado) return;
    this.advertencias++;
    this.advertiu = performance.now();
    ctx.audio.oneShot('erro', ctx.player.position);
    if (this.advertencias >= ADVERTENCIAS) return this.expulsa(`${motivo} Foi a ${ADVERTENCIAS}ª advertência.`);
    ctx.hud.toast(`ADVERTÊNCIA ${this.advertencias} de ${ADVERTENCIAS}: ${motivo}${emServico ? ' Vai descontar do salário.' : ''}`, 7);
  }
  expulsa(motivo: string): void {
    const { ctx, crime } = this.w;
    if (this.fase === 'fora') return;
    const era = this.soldado;
    this.plantao.limpa();
    this.zera();
    if (era) this.expulso = ctx.clock.day;
    if (era) this.aoPerder?.();
    const conta = () => crime.placar.abre({ explica: true, titulo: era ? 'VOCÊ PERDEU A FARDA' : 'FORA DO CONCURSO', estrelas: null, fala: motivo, linhas: [['Para voltar', era ? `Espere ${ESPERA} dias, com a ficha limpa, e preste o concurso de novo` : 'Faça a inscrição de novo, com a ficha limpa']], botao: 'Entendi' }, () => undefined);
    if (crime.filmando || crime.preso || crime.lendo || crime.nivel) ctx.hud.toast(`${era ? 'Você perdeu a farda da polícia' : 'Você saiu do concurso'}: ${motivo}`, 9);
    else conta();
  }
  private zera(): void {
    this.fase = 'fora';
    this.exame.barra = this.exame.volta = false;
    for (const q of ORDEM_DOS_TREINOS) this.notas[q] = 0;
    this.acertos = this.xp = this.advertencias = 0;
    for (const m of Object.keys(this.feitos) as Modo[]) this.feitos[m] = 0;
    this.ultimoDia = -1;
  }
  /** O que quem joga fez foi trabalho de polícia? (Se não foi, vira advertência ou crime.) */
  private naLei(que: string): boolean {
    if (!this.soldado || this.w.crime.nivel) return false;
    const { plantao } = this;
    if (que === 'tiro') {
      if (plantao.ameaca || this.w.crime.arsenal.gente.lista.some((e) => e.como === 'atira')) return true;
      if (!plantao.ativo) return false;
      if (performance.now() - this.avisouTiro > 12000) {
        this.avisouTiro = performance.now();
        // (quem levou o tiro já rendeu a advertência)
        if (performance.now() - this.advertiu > 600) this.adverte('Tiro sem necessidade no meio da rua.');
      }
      return true;
    }
    if (que === 'agressao' && plantao.ativo) {
      this.adverte('Bateu em quem não fez nada.');
      return true;
    }
    return false;
  }
  private advertiu = 0;
  /** Crime e farda não combinam. */
  private vigia(): void {
    const { crime } = this.w;
    if (this.fase === 'fora') return;
    if (crime.bonde.missao || crime.bonde.feitas > this.bonde0) return this.expulsa('A investigação descobriu que você trabalha para o Bonde do Mirante.');
    if (crime.preso || crime.ficha) return this.expulsa('Você foi preso e agora tem ficha na polícia.');
    if (this.soldado && crime.nivel >= 3) this.expulsa('Você cometeu um crime grave, e todo mundo viu a sua cara.');
    else if (this.plantao.ativo && crime.nivel) this.plantao.acaba('A polícia está atrás de VOCÊ. O serviço acabou.');
  }

  update(dt: number): void {
    this.curso.update(dt);
    this.plantao.update(dt);
    if (dt > 0) this.vigia();
  }
  camera(c: THREE.PerspectiveCamera): boolean {
    return this.curso.camera(c);
  }

  // ------------------------------------------------------------------ o resto do jogo

  pagina(): PaginaDoCaderno {
    const k = FASES.indexOf(this.fase);
    const mapa = (p: { x: number; z: number }, t: string) => ({ botao: 'Ver no mapa', faz: () => this.w.marca(p, t) });
    const d = this.w.crime.m.servicos.find((s) => s.tipo === 'delegacia')!;
    const feitos = ORDEM_DOS_TREINOS.filter((q) => this.notas[q]).length;
    const linhas: Anotacao[] = [
      { titulo: 'Inscrição no concurso', detalhe: k ? 'Feita.' : `No balcão da Delegacia. Precisa de ficha limpa e ${brl(INSCRICAO)}.`, feito: k > 0, ...(k ? {} : mapa(d, 'Delegacia')) },
      { titulo: 'Prova escrita', detalhe: k > 1 ? `Você acertou ${this.acertos} de ${PROVA.caem}.` : `${PROVA.caem} perguntas, precisa de ${PROVA.passa}. A apostila é de graça no balcão.`, feito: k > 1, trancado: k < 1 },
      { titulo: 'Exame físico', detalhe: `Barra ${this.exame.barra ? '✓' : '–'} · Corrida ${this.exame.volta ? '✓' : '–'}. No Centro de Treinamento.`, feito: k > 2, trancado: k < 2, ...(k === 2 ? mapa(this.noMapa, 'Centro de Treinamento') : {}) },
      { titulo: 'Curso de soldado', detalhe: k > 2 ? ORDEM_DOS_TREINOS.map((q) => `${TREINOS[q].nome} ${this.notas[q] ? estrelas(this.notas[q]) : '–'}`).join(' · ') : 'Quatro treinos: obstáculos, tiro, abordagem e direção.', feito: feitos === 4, trancado: k < 3, ...(k === 3 ? mapa(this.noMapa, 'Centro de Treinamento') : {}) },
    ];
    if (this.soldado) {
      const c = cargoDe(this.xp);
      const prox = CARGOS[c + 1];
      const emServico = this.plantao.ativo;
      linhas.splice(0, 3);
      linhas.unshift(
        { titulo: emServico ? 'Em serviço agora' : 'Entrar em serviço', detalhe: emServico ? 'Siga o rádio. Para parar antes da hora, encerre aqui.' : 'Fale com o plantonista no balcão da Delegacia.', feito: false, ...(emServico ? { botao: 'Encerrar', faz: () => this.plantao.acaba('Você encerrou antes da hora.') } : mapa(d, 'Delegacia')) },
        { titulo: `Cargo: ${CARGOS[c].nome}`, detalhe: prox ? `${this.xp} pontos. ${prox.nome} com ${prox.xp}.` : 'Você chegou ao topo.', feito: !prox },
        { titulo: 'Advertências', detalhe: `${this.advertencias} de ${ADVERTENCIAS}. Atirar em gente desarmada, bater em inocente ou prender sem prova.`, feito: false },
        { titulo: 'Serviços feitos', detalhe: (Object.keys(MODOS) as Modo[]).map((m) => `${MODOS[m].nome}: ${this.feitos[m]}`).join(' · '), feito: false },
      );
    }
    return { nome: 'Polícia', recado: this.soldado ? `Você é ${this.cargo} da polícia do bairro. Longe do crime, hein?` : 'Como vestir a farda da polícia.', linhas };
  }
  guarda(): Dados {
    return { fase: this.fase, exame: this.exame, notas: this.notas, acertos: this.acertos, provaDia: this.provaDia, xp: this.xp, adv: this.advertencias, feitos: this.feitos, ultimoDia: this.ultimoDia, expulso: this.expulso, bonde0: this.bonde0, roupa: this.plantao.antes };
  }
  volta(d: Dados): void {
    this.plantao.limpa();
    this.fase = FASES.includes(d.fase as Fase) ? (d.fase as Fase) : 'fora';
    const [e, n] = [dados(d.exame), dados(d.notas)];
    this.exame.barra = e.barra === true;
    this.exame.volta = e.volta === true;
    for (const q of ORDEM_DOS_TREINOS) this.notas[q] = inteiro(n[q], 0, 0, 3);
    this.acertos = inteiro(d.acertos, 0, 0, PROVA.caem);
    this.provaDia = num(d.provaDia, -1, -1);
    const r = ROUPAS.find((q) => q.name === d.roupa);
    if (r) this.w.ctx.player.look.setOutfit(r);
    this.xp = inteiro(d.xp, 0, 0, 99999);
    this.advertencias = inteiro(d.adv, 0, 0, ADVERTENCIAS - 1);
    const f = dados(d.feitos);
    for (const m of Object.keys(this.feitos) as Modo[]) this.feitos[m] = inteiro(f[m], 0, 0, 99999);
    this.ultimoDia = num(d.ultimoDia, -1, -1);
    this.expulso = num(d.expulso, -1, -1);
    this.bonde0 = inteiro(d.bonde0, 0, 0, 999);
  }
}
