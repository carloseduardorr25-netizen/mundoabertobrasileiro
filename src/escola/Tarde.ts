import type * as THREE from 'three';
import { dados as objetoDe, inteiro, lista, type Dados } from '../core/Salvo';
import type { Action } from '../interaction/Interaction';
import { TelaDoEsporte } from '../ui/Esporte';
import { ocupado, sorteia } from '../world/comercio/util';
import type { CtxServico } from '../world/servicos/Planta';
import { CLUBES } from './clubes';
import { MESTRES } from './elenco';
import type { Escola } from './Escola';
import { ATIVIDADES, TARDE, type Atividade } from './horario';
import { BEM_VINDO, CENAS, NOME_DO_PAR, type Par } from './lacos';
import type { Figura } from './Turma';
import { ESPORTES, folhasDe, type Esporte } from './esportes/comoJoga';
import type { Resultado } from './esportes/Jogo';
import { Partida, doEsporte } from './esportes/Partida';

const ATVS = Object.keys(ATIVIDADES) as Atividade[];
/** Pontos para chegar em cada nível: cada treino vale 1, mais 1 por estrela. */
const NIVEIS = [0, 5, 13, 25, 42];
const NOMES = { esporte: ['Iniciante', 'Reserva', 'Titular', 'Destaque', 'Craque'], clube: ['Visitante', 'Curioso', 'Sócio', 'Referência', 'Mestre do clube'] };
const ehEsporte = (a: Atividade): a is Esporte => ATIVIDADES[a].esporte;
const COR: Record<Atividade, string> = { futebol: '#1f8f5a', volei: '#3f7fc0', basquete: '#d9702a', natacao: '#2f86c0', luta: '#c0392b', livro: '#7a4a3a', ciencia: '#4a95a0' };

/** As três atividades da tarde: partidas, encontros dos clubes, nível, time e as amizades que nascem daí. */
export class Tarde {
  pontos = Object.fromEntries(ATVS.map((a) => [a, 0])) as Record<Atividade, number>;
  /** O esporte e o clube de que o jogador faz parte. */
  time: Esporte | null = null;
  clube: 'livro' | 'ciencia' | null = null;
  /** Quantas vezes treinou com cada uma, e quais conversas já aconteceram. */
  juntos: Record<Par, number> = { livia: 0, beatriz: 0 };
  cenas: Record<Par, number> = { livia: 0, beatriz: 0 };
  /** Esportes que já tiveram a explicação. */
  private viu = new Set<Atividade>();
  readonly tela: TelaDoEsporte;
  partida: Partida | null = null;
  /** Vendo a explicação ou num encontro do clube: o relógio espera. */
  private ocupada = false;

  constructor(
    private ctx: CtxServico,
    private e: Escola,
    private touch: boolean,
    private move: () => { x: number; y: number },
  ) {
    this.tela = new TelaDoEsporte(touch);
  }

  guarda(): Dados {
    return { pontos: { ...this.pontos }, time: this.time ?? '', clube: this.clube ?? '', juntos: { ...this.juntos }, cenas: { ...this.cenas }, viu: [...this.viu] };
  }
  /** `treinos`: quantas vezes já tinha ido em cada uma (jogos salvos de antes disto valem por aí). */
  volta(d: Dados, treinos: Record<Atividade, number>): void {
    this.para();
    const p = objetoDe(d.pontos);
    for (const a of ATVS) this.pontos[a] = inteiro(p[a], Math.min(treinos[a], 4), 0, 99999);
    this.time = ESPORTES.find((q) => q === d.time) ?? null;
    this.clube = d.clube === 'livro' || d.clube === 'ciencia' ? d.clube : null;
    const [j, c] = [objetoDe(d.juntos), objetoDe(d.cenas)];
    for (const q of ['livia', 'beatriz'] as Par[]) {
      this.juntos[q] = inteiro(j[q], 0, 0, 9999);
      this.cenas[q] = inteiro(c[q], 0, 0, CENAS[q].length);
    }
    const v = lista(d.viu);
    this.viu = new Set(ATVS.filter((a) => v.includes(a)));
  }

  get jogando(): boolean {
    return !!this.partida || this.ocupada;
  }
  nivel(a: Atividade): number {
    return NIVEIS.filter((q) => this.pontos[a] >= q).length;
  }
  nomeDoNivel(a: Atividade): string {
    return NOMES[ATIVIDADES[a].esporte ? 'esporte' : 'clube'][this.nivel(a) - 1];
  }
  /** Quem treina corre um pouco mais: até 8% com o melhor esporte no máximo. */
  get folego(): number {
    return 1 + (Math.max(...ESPORTES.map((a) => this.nivel(a))) - 1) * 0.02;
  }
  /** Para onde vão a Lívia e a Beatriz de tarde. */
  get mudou(): Record<string, Atividade> {
    return { ...(this.time && { livia: this.time }), ...(this.clube && { beatriz: this.clube }) };
  }

  // ------------------------------------------------------------------ com o professor

  /** O que o professor oferece agora (já passou pelas conferências de hora e matrícula). */
  acoes(a: Atividade, f: Figura): Action[] {
    if (!ehEsporte(a)) return [{ label: ATIVIDADES[a].faz, run: () => this.encontro(a as 'livro' | 'ciencia') }, ...this.trocaDeClube(a as 'livro' | 'ciencia', f)];
    const daqui = ESPORTES.filter((q) => ATIVIDADES[q].sala === ATIVIDADES[a].sala);
    if (daqui.length === 1) return [{ label: ATIVIDADES[a].faz, run: () => this.comeca(a) }, this.time === a || !this.viu.has(a) ? { label: 'Como se joga?', run: () => this.ensina(a, false) } : this.entrar(a, f)];
    const abre = (titulo: string, botao: string, faz: (q: Esporte) => void) => () =>
      this.ctx.escolha.open('QUADRA DO LICEU', `${f.g.nome}: "${titulo}"`, daqui.map((q) => ({ nome: ATIVIDADES[q].nome + (this.time === q ? ' (seu time)' : ''), detalhe: this.resumo(q), cor: COR[q], botao, faz: () => faz(q) })));
    const novo = daqui.some((q) => this.viu.has(q) && this.time !== q);
    return [{ label: 'Escolher o esporte', run: abre('Vai entrar em qual?', 'Jogar', (q) => this.comeca(q)) }, novo ? { label: 'Time e regras', run: () => this.ctx.escolha.open('QUADRA DO LICEU', `${f.g.nome}: "Quer entrar num time ou rever as regras?"`, daqui.flatMap((q) => [
      ...(this.time !== q && this.viu.has(q) ? [{ nome: `Entrar no time de ${ATIVIDADES[q].nome}`, detalhe: this.time ? `No lugar de ${ATIVIDADES[this.time].nome}` : 'A Lívia joga no mesmo time que você', cor: COR[q], botao: 'Entrar', faz: () => this.entra(q) }] : []),
      { nome: `Como se joga ${ATIVIDADES[q].nome}`, cor: COR[q], botao: 'Ver', faz: () => this.ensina(q, false) },
    ])) } : { label: 'Como se joga?', run: abre('Quer que eu explique qual?', 'Ver', (q) => this.ensina(q, false)) }];
  }
  private entrar(a: Esporte, f: Figura): Action {
    return { label: 'Time e regras', run: () => this.ctx.escolha.open(ATIVIDADES[a].nome.toUpperCase(), `${f.g.nome}: "Quer ficar de vez com a gente?"`, [
      { nome: `Entrar no time de ${ATIVIDADES[a].nome}`, detalhe: this.time ? `No lugar de ${ATIVIDADES[this.time].nome}` : 'A Lívia treina no mesmo time que você', cor: COR[a], botao: 'Entrar', faz: () => this.entra(a) },
      { nome: 'Como se joga', cor: COR[a], botao: 'Ver', faz: () => this.ensina(a, false) },
    ]) };
  }
  private trocaDeClube(a: 'livro' | 'ciencia', f: Figura): Action[] {
    if (this.clube === a || !this.viu.has(a)) return [];
    return [{ label: 'Entrar neste clube', run: () => this.ctx.escolha.open(ATIVIDADES[a].nome.toUpperCase(), `${f.g.nome}: "Quer ser do clube de vez?"`, [{ nome: `Entrar no ${ATIVIDADES[a].nome}`, detalhe: this.clube ? `No lugar do ${ATIVIDADES[this.clube].nome}` : 'A Beatriz participa do mesmo clube que você', cor: COR[a], botao: 'Entrar', faz: () => this.entra(a) }]) }];
  }
  private resumo(a: Atividade): string {
    const n = this.e.atividades[a];
    return n ? `${this.nomeDoNivel(a)} · ${n} ${n > 1 ? 'treinos' : 'treino'}` : 'Primeiro treino';
  }

  private entra(a: Atividade): void {
    if (ehEsporte(a)) this.time = a;
    else this.clube = a as 'livro' | 'ciencia';
    this.e.som('estrela');
    this.e.diz(NOME_DO_PAR[ehEsporte(a) ? 'livia' : 'beatriz'], BEM_VINDO[a], 7);
  }

  // ------------------------------------------------------------------ esporte

  private ensina(a: Esporte, joga: boolean): void {
    const g = this.e.turma?.gente.get(MESTRES[a]);
    if (!g || this.jogando) return;
    this.ocupada = true;
    this.e.abreMouse();
    this.e.lousa.explica({ titulo: `Como se joga: ${ATIVIDADES[a].nome}`, prof: g.g.nome, cor: COR[a], folhas: folhasDe(a, this.touch), botao: joga ? 'Vamos jogar!' : 'Entendi' }, (vai) => {
      this.ocupada = false;
      this.viu.add(a);
      if (joga && vai) this.joga(a);
      else this.e.fechaMouse();
    });
  }
  comeca(a: Esporte): void {
    if (this.jogando || ocupado()) return;
    if (this.viu.has(a)) this.joga(a);
    else this.ensina(a, true);
  }
  private joga(a: Esporte): void {
    const { e, ctx } = this;
    const { planta: p, turma } = e;
    if (!p || !turma) return;
    this.e.abreMouse();
    const nivel = this.nivel(a);
    this.partida = new Partida(doEsporte(a, nivel), {
      p, turma, player: ctx.player, camera: e.camera3d, tela: this.tela, nivel, move: this.move,
      som: (s, onde) => ctx.audio.oneShot(s, onde),
      fim: (r) => {
        this.partida = null;
        if (r) this.placar(a, r);
        else {
          e.fechaMouse();
          this.volta3();
          ctx.hud.toast('Você saiu no meio: este treino não contou. Pode tentar de novo.', 5);
        }
      },
    });
  }
  /** Todo mundo volta para o lugar de antes. */
  private volta3(): void {
    const { clock } = this.ctx;
    this.e.turma?.rotina(this.e.agora, clock.weekday, clock.minuteOfDay, true);
  }
  private placar(a: Esporte, r: Resultado): void {
    const { e } = this;
    const prof = e.turma?.gente.get(MESTRES[a])?.g.nome ?? 'Professor';
    const antes = this.nivel(a);
    const nivel = this.ganha(a, r.estrelas);
    if (r.estrelas === 3) e.encrenca.conta('craque');
    this.volta3();
    e.placar.abre({
      titulo: r.venceu ? 'VITÓRIA!' : 'FIM DO TREINO', estrelas: r.estrelas,
      fala: `${prof}: "${sorteia(r.venceu ? VENCEU[a] : r.estrelas >= 2 ? ['Foi por pouco! Jogo bom é assim.', 'Gostei da garra. Mais um treino e vocês passam.'] : ['Hoje foi deles. Reveja o tutorial e volta com calma.', 'Ninguém nasce sabendo. Amanhã tem mais!'])}"`,
      linhas: [...r.linhas, ...(antes < this.nivel(a) ? [['Seu nível subiu', 'agora eles jogam mais sério']] as [string, string][] : [])],
      nivel, botao: 'Ir para o vestiário',
    }, () => {
      e.fechaMouse();
      this.encerra(a, 'Um banho rápido e um copo d\'água...');
    });
  }
  /** Soma os pontos e devolve a barra do nível. */
  private ganha(a: Atividade, estrelas: number): { nome: string; de: number; ate: number; falta: string; subiu?: string } {
    const n0 = this.nivel(a);
    const p0 = this.pontos[a];
    this.pontos[a] += 1 + estrelas;
    const n = this.nivel(a);
    const [x, y] = [NIVEIS[n - 1], NIVEIS[n]];
    const f = (q: number) => (y ? Math.max(0, (q - x) / (y - x)) : 1);
    return { nome: `${ATIVIDADES[a].nome}: ${this.nomeDoNivel(a)}`, de: n > n0 ? 0 : f(p0), ate: f(this.pontos[a]), falta: y ? (y - this.pontos[a] === 1 ? 'falta 1 ponto' : `faltam ${y - this.pontos[a]} pontos`) : 'nível máximo', subiu: n > n0 ? `Subiu de nível: ${this.nomeDoNivel(a)}!` : undefined };
  }

  // ------------------------------------------------------------------ clube

  private encontro(a: 'livro' | 'ciencia'): void {
    if (this.jogando || ocupado()) return;
    const { e } = this;
    const prof = e.turma?.gente.get(MESTRES[a])?.g.nome ?? '';
    const l = CLUBES[a];
    this.ocupada = true;
    this.viu.add(a);
    e.abreMouse();
    e.lousa.aula({ materia: ATIVIDADES[a].nome, prof, cor: COR[a], licao: l[e.atividades[a] % l.length] }, (acertos) => {
      this.ocupada = false;
      e.fechaMouse();
      const q = this.ganha(a, acertos);
      this.encerra(a, 'Guardando tudo e batendo papo...', q.subiu);
    });
  }

  // ------------------------------------------------------------------ depois

  /** O tempo corre até o fim da atividade, e aí vem a conversa. */
  private encerra(a: Atividade, texto: string, recado?: string): void {
    const { e, ctx } = this;
    const g = e.agora;
    if (g.fase !== 'atividade' && g.fase !== 'troca') return;
    e.passaAte(TARDE[g.n][1], texto, () => {
      e.tarde[g.n] = a;
      e.atividades[a]++;
      e.encrenca.conta(ehEsporte(a) ? 'treino' : 'clube');
      const { needs } = ctx;
      const { esporte } = ATIVIDADES[a];
      needs?.add('diversao', esporte ? 18 : 14);
      needs?.add('energia', esporte ? -10 : -3);
      if (a === 'natacao') needs?.add('calor', -30);
      else if (esporte) needs?.add('higiene', -6);
      const par: Par = esporte ? 'livia' : 'beatriz';
      e.conhece(par);
      this.juntos[par]++;
      if (recado) ctx.hud.toast(recado, 5);
      this.depois(par, a);
    });
  }
  private depois(par: Par, a: Atividade): void {
    const cena = CENAS[par][this.cenas[par]];
    const doTime = par === 'livia' ? this.time === a : this.clube === a;
    // a conversa vem primeiro; o convite, logo depois da primeira vez
    if (cena && this.juntos[par] >= cena.com && (cena.com === 1 || doTime)) {
      this.cenas[par]++;
      this.ctx.escolha.open(NOME_DO_PAR[par].toUpperCase(), `"${cena.fala(a)}"`, cena.opcoes.map((o) => ({
        nome: o.diz, cor: COR[a], botao: 'Dizer', faz: () => {
          this.e.amizade[par] = Math.min(999, (this.e.amizade[par] ?? 0) + o.vale);
          this.e.diz(NOME_DO_PAR[par], o.volta(a), 6);
          if (cena.com === 1 && !(par === 'livia' ? this.time : this.clube)) this.convida(par, a);
        },
      })));
    } else if (!(par === 'livia' ? this.time : this.clube)) this.convida(par, a);
  }
  private convida(par: Par, a: Atividade): void {
    const nome = ATIVIDADES[a].nome;
    const oQue = par === 'livia' ? `Entrar no time de ${nome}` : `Entrar no ${nome}`;
    this.ctx.escolha.open(par === 'livia' ? 'ENTRAR NO TIME?' : 'ENTRAR NO CLUBE?', par === 'livia' ? `O time tem vaga, e a Lívia treina com você no esporte que você escolher. Dá para trocar depois, falando com o professor.` : `O clube tem vaga, e a Beatriz participa do clube que você escolher. Dá para trocar depois.`, [
      { nome: oQue, cor: COR[a], botao: 'Entrar', faz: () => this.entra(a) },
      { nome: 'Ainda quero experimentar os outros', cor: '#8a8f96', botao: 'Depois', faz: () => undefined },
    ]);
  }

  // ------------------------------------------------------------------ a cada quadro

  update(dt: number): void {
    this.partida?.update(dt);
  }
  /** A câmera é da partida? */
  camera(c: THREE.PerspectiveCamera, dt: number): boolean {
    if (!this.partida) return false;
    this.partida.camera(c, dt);
    return true;
  }
  /** Saiu da escola, abriu outro jogo salvo: larga tudo. */
  para(): void {
    this.partida?.larga(null, false);
    this.partida = null;
    this.ocupada = false;
  }
}

const VENCEU: Record<Esporte, string[]> = {
  futebol: ['Que jogo! Esse time tem futuro.', 'Bola no chão e cabeça erguida: é assim!'],
  volei: ['Recebe, levanta e corta. Perfeito!', 'A quadra inteira levantou com esse ponto!'],
  basquete: ['Mão quente hoje, hein?', 'Defesa ganha jogo. E vocês defenderam!'],
  natacao: ['Braçada limpa e virada certa. Parabéns!', 'Se continuar assim, vai para o estadual!'],
  luta: ['Boa base! Aqui a gente aprende a não precisar brigar.', 'Quem lê o outro não apanha. Muito bem.'],
};
