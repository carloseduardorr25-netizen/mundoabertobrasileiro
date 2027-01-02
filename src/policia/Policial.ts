import type * as THREE from 'three';
import { dados, inteiro, num, type Dados } from '../core/Salvo';
import { brl } from '../economy/Wallet';
import type { Action } from '../interaction/Interaction';
import type { Mundo } from '../noite/mundo';
import type { MapServico } from '../ui/BigMap';
import type { Anotacao, PaginaDoCaderno } from '../ui/Caderno';
import type { Opcao } from '../ui/Escolha';
import { TelaDaProva } from '../ui/Prova';
import { freguesLook, Pessoa } from '../world/comercio/gente';
import { ocupado } from '../world/comercio/util';
import { Curso } from './Curso';
import { ABRE, APOSTILA, EXAME, FARDA_DA_PM, FARDA_DE_ALUNO, FECHA, INSCRICAO, ORDEM_DOS_TREINOS, PROVA, QUESTOES, SARGENTO, TREINOS, type NomeDoTreino } from './dados';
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

  constructor(private w: Mundo) {
    const { ctx } = w;
    this.curso = new Curso(w);
    this.prova.som = (s) => ctx.audio.oneShot(s, ctx.player.position);
    this.noMapa = { x: CAMPO.x, z: CAMPO.z - CAMPO.hw, nome: CAMPO.nome, cor: '#1d2b4a', aberto: () => this.aberto, hora: () => `Todo dia, das ${ABRE}h às ${FECHA}h` };
    this.gente();
  }
  get aberto(): boolean {
    const h = this.w.ctx.clock.hour;
    return h >= ABRE && h < FECHA;
  }
  get ativo(): boolean {
    return this.curso.ativo;
  }
  /** Um papel na tela: o jogo espera. */
  get lendo(): boolean {
    return this.prova.isOpen;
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
    if (this.fase === 'apto' || this.soldado) return [];
    return [{ label: 'Concurso da polícia', run: () => this.edital() }];
  }
  /** Por que não pode nem se inscrever (vazio = pode). */
  private get impede(): string {
    const { crime } = this.w;
    if (crime.ficha) return 'Sua ficha está suja. Limpe com a Doutora Salete, aqui mesmo no balcão.';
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

  update(dt: number): void {
    this.curso.update(dt);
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
    return { nome: 'Polícia', recado: this.soldado ? 'Você é Soldado da polícia do bairro.' : 'Como vestir a farda da polícia.', linhas };
  }
  guarda(): Dados {
    return { fase: this.fase, exame: this.exame, notas: this.notas, acertos: this.acertos, provaDia: this.provaDia };
  }
  volta(d: Dados): void {
    this.fase = FASES.includes(d.fase as Fase) ? (d.fase as Fase) : 'fora';
    const [e, n] = [dados(d.exame), dados(d.notas)];
    this.exame.barra = e.barra === true;
    this.exame.volta = e.volta === true;
    for (const q of ORDEM_DOS_TREINOS) this.notas[q] = inteiro(n[q], 0, 0, 3);
    this.acertos = inteiro(d.acertos, 0, 0, PROVA.caem);
    this.provaDia = num(d.provaDia, -1, -1);
  }
}
