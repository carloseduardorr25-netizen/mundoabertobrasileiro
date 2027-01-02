import * as THREE from 'three';
import { dados as objetoDe, inteiro, lista, type Dados } from '../../core/Salvo';
import type { Action } from '../../interaction/Interaction';
import { TelaDaConversa } from '../../ui/Conversa';
import type { Opcao } from '../../ui/Escolha';
import { ocupa, ocupado, sorteia } from '../../world/comercio/util';
import type { CtxServico, Planta } from '../../world/servicos/Planta';
import { AULAS } from '../aulas';
import { ALUNOS } from '../elenco';
import type { Grupo } from '../encrenca/grupos';
import type { Escola } from '../Escola';
import { ATIVIDADES, MATERIAS, NOMES_DAS_MATERIAS, type Atividade } from '../horario';
import { VAGA_DO_ONIBUS } from '../liceu';
import type { Id } from '../planta';
import type { Figura } from '../Turma';
import { Cena, type Chao, type Linha } from './Cena';
import { CAPITULOS, LIVRES, MOTIVOS, NAO_ASSINOU, NO_ONIBUS, PATIO, type Passo, type RoteiroH } from './capitulos';
import { AGRADOS, type Rua } from '../../amizade/jadeRenata';
import type { Paqueras } from '../../amizade/Paqueras';
import { AMORES, BOLO, CANTINHO, COMO_NAMORAR, COR_DO_AMOR, DESCONFIA, DA_ESCOLA, DESCULPA, ENCONTROS, FLAGRA, JUNTINHOS, NOME, PRESENTES, TERMINO, daRua, de3, type Amor, type DaEscola, type LugarDeSair } from './namoro';

type Estado = 'nada' | 'amiga' | 'namoro' | 'magoada';
interface Laco {
  estado: Estado;
  /** Carinho (0 a 100) e desconfiança (0 a 100). */
  v: number;
  susp: number;
  /** Encontros da história já feitos. */
  enc: number;
  /** Dias da última saída, do último presente, da última vez juntos e da mágoa. */
  saiu: number;
  deu: number;
  junto: number;
  desde: number;
  /** Já ganhou o presente que é a cara dela; quantas vezes ouviu mentira. */
  especial: boolean;
  mentiras: number;
}
const novo = (): Laco => ({ estado: 'nada', v: 0, susp: 0, enc: 0, saiu: -1, deu: -1, junto: -1, desde: -1, especial: false, mentiras: 0 });
const ESTADOS: Estado[] = ['nada', 'amiga', 'namoro', 'magoada'];

/** O lado de fora, posto pelo jogo: sair do prédio, ir até um lugar da cidade e voltar. */
export interface MundoDaHistoria {
  cena: THREE.Object3D;
  sai(): void;
  /** `prepara`: monta o bairro em volta, para já estar lá. */
  vai(l: LugarDeSair, quem: string, prepara?: boolean): Chao;
  volta(pos: THREE.Vector3): void;
}

/** Onde cabe uma conversa em cada sala: meio, lado da câmera e quanto ela pode se afastar. */
const LOCAL: Partial<Record<Id, [number, number, number, number]>> = {
  patio: [...PATIO, 0, 4.2], hall: [2.7, -3.4, 0, 2.9], frente: [3.7, 5.4, 0, 4.4], quintal: [7.3, -53.6, 0, 4.4], cantina: [0, -33.2, 0, 2.6], quadra: [-22.5, -36.6, 0, 4.4],
  luta: [-30.7, -24.1, 0, 3.6], piscina: [11.1, -38, 0, 4], biblioteca: [17.4, -20.1, 0, 2.4], lab: [12.5, -18, 0, 4],
};
/** Onde quem combinou de sair espera, no portão. */
const PORTAO: [number, number, number][] = [[1.9, 12.3, Math.PI], [3.3, 12.8, Math.PI], [0.4, 12.9, Math.PI]];
/** Tempo entre um capítulo e outro (minutos do jogo). */
const DESCANSO = 150;

export interface FichaDaHistoria {
  titulo: string;
  agora: string;
  feitos: { nome: string; resumo: string }[];
  amores: { nome: string; cor: string; estado: string; f: number; detalhe: string; susp: number }[];
}

/** A história da escola: capítulos, conversas em 3D, namoros e segredos. */
export class Historia {
  cap = 0;
  passo = 0;
  readonly marcas = new Set<string>();
  readonly assinou = new Set<string>();
  private pontos = new Set<number>();
  /** O próximo capítulo só começa depois deste minuto. */
  private depoisDe = 0;
  private onibus = { n: 0, dia: -1 };
  lacos: Record<Amor, Laco> = { livia: novo(), beatriz: novo(), rita: novo(), jade: novo(), renata: novo(), yara: novo(), helena: novo() };
  /** Quem cuida da Jade, da Renata e da Yara, que não são da escola. */
  rua: Paqueras | null = null;
  /** Quais agrados cada uma já mostrou se gosta. */
  private sabe = new Set<string>();
  /** Quem vai esperar no portão, e em que dia. */
  combinado: { dia: number; ids: DaEscola[] } = { dia: -1, ids: [] };
  private viuComo = false;
  private diaVisto = -1;

  cena: Cena<Historia> | null = null;
  readonly tela: TelaDaConversa;
  mundo: MundoDaHistoria | null = null;
  private fora = false;
  private ocupada = false;
  private recusou = new Map<string, number>();
  private fila: (() => void) | null = null;
  private lugar = { name: 'História', pos: new THREE.Vector3(0, -500, 0), radius: 2.1, actions: () => this.naMarca() };
  private avisou = '';

  constructor(
    private ctx: CtxServico,
    private e: Escola,
    touch: boolean,
  ) {
    this.tela = new TelaDaConversa(touch);
  }

  // ------------------------------------------------------------------ guardar

  guarda(): Dados {
    return { cap: this.cap, passo: this.passo, marcas: [...this.marcas], assinou: [...this.assinou], pontos: [...this.pontos], depoisDe: Math.floor(this.depoisDe), onibus: { ...this.onibus }, lacos: structuredClone(this.lacos), combinado: { dia: this.combinado.dia, ids: [...this.combinado.ids] }, viu: this.viuComo, sabe: [...this.sabe] };
  }
  volta(d: Dados): void {
    this.fora = false;
    this.para();
    const nomes = (v: unknown, n: number) => lista(v).filter((k): k is string => typeof k === 'string').slice(0, n);
    this.cap = inteiro(d.cap, 0, 0, CAPITULOS.length);
    this.passo = this.formado ? 0 : inteiro(d.passo, 0, 0, CAPITULOS[this.cap].passos.length - 1);
    const troca = <T>(s: Set<T>, l: T[]) => (s.clear(), l.forEach((q) => s.add(q)));
    troca(this.marcas, nomes(d.marcas, 80));
    troca(this.assinou, nomes(d.assinou, 30).filter((q) => ALUNOS.some((g) => g.id === q)));
    troca(this.pontos, lista(d.pontos).filter((k): k is number => typeof k === 'number' && k >= 0 && k < 9));
    this.depoisDe = inteiro(d.depoisDe, 0, 0);
    const o = objetoDe(d.onibus);
    this.onibus = { n: inteiro(o.n, 0, 0, NO_ONIBUS.length), dia: inteiro(o.dia, -1, -1) };
    const l = objetoDe(d.lacos);
    for (const id of AMORES) {
      const q = objetoDe(l[id]);
      this.lacos[id] = {
        estado: ESTADOS.find((k) => k === q.estado) ?? 'nada', v: inteiro(q.v, 0, 0, 100), susp: inteiro(q.susp, 0, 0, 100), enc: inteiro(q.enc, 0, 0, 3), saiu: inteiro(q.saiu, -1, -1), deu: inteiro(q.deu, -1, -1),
        junto: inteiro(q.junto, -1, -1), desde: inteiro(q.desde, -1, -1), especial: q.especial === true, mentiras: inteiro(q.mentiras, 0, 0, 99),
      };
    }
    const c = objetoDe(d.combinado);
    this.combinado = { dia: inteiro(c.dia, -1, -1), ids: DA_ESCOLA.filter((q) => lista(c.ids).includes(q)) };
    troca(this.sabe, nomes(d.sabe, 20));
    this.viuComo = d.viu === true;
    this.recusou.clear();
    this.sossego = 0;
    this.avisou = '';
  }

  /** Modo desenvolvedor: vai direto para um capítulo. */
  testa(cap: number): void {
    this.para();
    this.cap = cap;
    this.passo = this.depoisDe = 0;
    this.pontos.clear();
    this.avisou = '';
  }

  // ------------------------------------------------------------------ o que os textos consultam

  get formado(): boolean {
    return this.cap >= CAPITULOS.length;
  }
  marca(m: string): void {
    this.marcas.add(m);
  }
  tem(m: string): boolean {
    return this.marcas.has(m);
  }
  get aulas(): number {
    return NOMES_DAS_MATERIAS.reduce((s, m) => s + this.e.notas[m].presencas + this.e.notas[m].atrasos, 0);
  }
  get tardes(): number {
    return Object.values(this.e.atividades).reduce((s, n) => s + n, 0);
  }
  /** Média das matérias que já têm nota. */
  get media(): number {
    const l = NOMES_DAS_MATERIAS.map((m) => this.e.notas[m]).filter((n) => n.feitas);
    return l.length ? l.reduce((s, n) => s + (n.certas / n.feitas) * 10, 0) / l.length : 0;
  }
  get unidos(): boolean {
    return Object.values(this.e.encrenca.respeito).filter((v) => v >= 40).length >= 2;
  }
  get pontosDaMostra(): number {
    return [this.media >= 6, this.tem('tonhao-amigo'), this.tem('dudu-junto') || this.tem('dudu-pagou'), this.tem('osvaldo-volta'), this.unidos, this.tem('fala-boa')].filter(Boolean).length;
  }
  get saldo(): number {
    return this.ctx.wallet.cents;
  }
  paga(c: number): boolean {
    return this.ctx.wallet.pay(c);
  }
  respeito(g: Grupo, n: number): void {
    this.e.encrenca.muda(g, n);
  }
  get time(): Atividade | null {
    return this.e.daTarde.time;
  }
  get clube(): Atividade | null {
    return this.e.daTarde.clube;
  }
  vale(id: Amor, n: number): void {
    const l = this.lacos[id];
    l.v = Math.max(0, Math.min(100, l.v + n));
  }
  get namoradas(): Amor[] {
    return AMORES.filter((id) => this.lacos[id].estado === 'namoro');
  }
  namorar(id: Amor): void {
    this.lacos[id].estado = 'namoro';
    this.vale(id, 15);
    this.e.som('estrela');
  }
  amigo(id: Amor): void {
    Object.assign(this.lacos[id], { estado: 'amiga', susp: 0 });
  }

  // ------------------------------------------------------------------ cenas

  /** Tem uma cena, uma prova ou uma explicação na tela: o relógio espera. */
  get jogando(): boolean {
    return !!this.cena || this.ocupada || this.fora;
  }
  private get livre(): boolean {
    return !this.jogando && !ocupado() && !this.ctx.escolha.isOpen && !this.e.encrenca.jogando && !this.e.encrenca.fugindo && !this.e.daTarde.jogando && !this.e.placar.aberto && !this.e.lousa.aberta;
  }
  private aqui(x: number, z: number, ry: number, longe: number): Chao {
    const p = this.e.planta!;
    return { meio: p.em(x, 0, z), ry, raiz: p.raiz, longe };
  }
  /** Abre uma cena neste chão. */
  abre(r: RoteiroH, chao: Chao, fim: () => void, sai: () => void = () => undefined): void {
    const { ctx, e } = this;
    this.cena?.larga(false);
    if (ctx.player.anchor) ctx.player.standUp();
    e.abreMouse();
    const p = e.planta;
    const desfaz = this.lembra();
    this.cena = new Cena<Historia>(r, chao, this, {
      player: ctx.player, camera: e.camera3d, tela: this.tela, turma: p ? e.turma : null, origem: p ? p.origem : null,
      fim: () => {
        this.cena = null;
        e.fechaMouse();
        fim();
      },
      sai: () => {
        this.cena = null;
        e.fechaMouse();
        desfaz();
        sai();
      },
    });
  }
  /** Como estava tudo o que uma resposta muda: quem sai no meio da conversa volta para cá, e ela pode acontecer de novo. */
  private lembra(): () => void {
    const { e, ctx } = this;
    const marcas = [...this.marcas];
    const lacos = structuredClone(this.lacos);
    const respeito = { ...e.encrenca.respeito };
    const amizade = { ...e.amizade };
    const { cents } = ctx.wallet;
    return () => {
      this.marcas.clear();
      marcas.forEach((m) => this.marcas.add(m));
      // (os mesmos objetos: quem abriu a conversa ainda guarda o laço)
      for (const id of AMORES) Object.assign(this.lacos[id], lacos[id]);
      Object.assign(e.encrenca.respeito, respeito);
      for (const id of Object.keys(e.amizade)) if (!(id in amizade)) delete e.amizade[id];
      Object.assign(e.amizade, amizade);
      if (ctx.wallet.cents !== cents) ctx.wallet.earn(cents - ctx.wallet.cents);
    };
  }
  /** Fugiu da pergunta: ninguém esquece. Elas vêm de novo daqui a pouco. */
  private sossego = 0;
  private adia(ids: Amor[] = []): void {
    this.sossego = this.ctx.clock.minutes + 20;
    for (const id of ids) if (this.lacos[id].estado === 'namoro') this.lacos[id].susp = 100;
    this.ctx.hud.toast('Você saiu sem responder. Essa conversa ainda vai voltar.', 5);
  }
  /** O chão de quem não é da escola: a barraca, a academia e o racha. */
  private la(id: string): Chao | undefined {
    return daRua(id as Amor) ? this.rua!.chao(id as Rua) : undefined;
  }
  toca(s: 'estrela' | 'erro'): void {
    this.e.som(s);
  }
  /** Uma explicação na lousa, em qualquer lugar da cidade. */
  ensina(o: Parameters<Escola['lousa']['explica']>[0], faz: () => void): void {
    this.ocupada = true;
    this.e.abreMouse();
    this.e.lousa.explica(o, () => {
      this.ocupada = false;
      this.e.fechaMouse();
      faz();
    });
  }
  /** Conversa de perto com uma pessoa, na sala em que se está. */
  conversa(id: string, linhas: Linha<Historia>[], fim: () => void = () => undefined, sai?: () => void): void {
    const [x, z, ry, longe] = LOCAL[this.e.ala ?? 'patio'] ?? LOCAL.patio!;
    this.abre({ gente: [{ id: 'eu', u: -0.52, w: 0 }, { id, u: 0.52, w: 0 }], linhas }, this.la(id) ?? this.aqui(x, z, ry, longe), fim, sai);
  }
  /** Uma fala com respostas, como as da amizade do time, do clube e do almoço. */
  papo(id: string, fala: string, opcoes: { diz: string; volta: string; faz: () => void }[], fim?: () => void, sai?: () => void): void {
    this.conversa(id, [[id, fala], { escolha: opcoes.map((o) => ({ diz: o.diz, faz: () => o.faz(), linhas: [[id, o.volta] as [string, string]] })) }], fim, sai);
  }

  // ------------------------------------------------------------------ capítulos

  private get oPasso(): Passo | null {
    return this.formado ? null : CAPITULOS[this.cap].passos[this.passo];
  }
  /** Já pode acontecer agora (depois do descanso, na hora livre)? */
  private get valendo(): Passo | null {
    const p = this.oPasso;
    if (!p || !this.e.matriculado || !this.e.aula || this.e.licao || this.ctx.clock.minutes < this.depoisDe) return null;
    return p.t === 'junta' || (p.fases ?? LIVRES).includes(this.e.agora.fase) ? p : null;
  }
  /** Para onde a seta aponta: a cena, a pista mais perto ou quem espera no portão. */
  alvo(j: { x: number; z: number }): { x: number; z: number } | null {
    if (this.noPortao.length) return { x: PORTAO[0][0], z: PORTAO[0][1] - 0.9 };
    const p = this.valendo;
    if (!p || p.t === 'junta') return null;
    if (p.t !== 'pontos') return { x: p.onde[0], z: p.onde[1] };
    return p.pontos.filter((_, i) => !this.pontos.has(i)).sort((a, b) => Math.hypot(a.x - j.x, a.z - j.z) - Math.hypot(b.x - j.x, b.z - j.z))[0] ?? null;
  }
  /** O recado da faixa: [título, o que fazer]. */
  get recado(): [string, string] | null {
    if (this.noPortao.length) return ['Encontro marcado', `${this.noPortao.map((q) => NOME[q]).join(' e ')}: no portão da escola`];
    const p = this.valendo;
    return p && p.t !== 'junta' ? [`História · ${CAPITULOS[this.cap].nome}`, `${p.texto}${p.t === 'pontos' ? ` (${this.pontos.size} de ${p.pontos.length})` : ''}`] : null;
  }
  private get objetivo(): string {
    const p = this.oPasso;
    if (!p) return 'Você se formou! A escola continua aberta: dá para treinar, ir aos clubes e ver todo mundo.';
    if (!this.e.aula) return 'Primeiro, conheça a rotina da escola.';
    if (this.ctx.clock.minutes < this.depoisDe) return 'Siga a sua rotina. A história continua daqui a pouco.';
    if (p.t === 'junta') return `${p.texto}: ${Math.min(p.de, p.conta(this))} de ${p.de}.`;
    return `${p.texto}${p.t === 'pontos' ? `: ${this.pontos.size} de ${p.pontos.length}` : ''}. ${(p.fases ?? LIVRES).includes(this.e.agora.fase) ? 'Siga a seta.' : 'Fora do horário das aulas.'}`;
  }

  private avanca(): void {
    const c = CAPITULOS[this.cap];
    this.pontos.clear();
    this.passo++;
    this.avisou = '';
    if (this.passo < c.passos.length) return;
    this.passo = 0;
    this.cap++;
    this.depoisDe = this.ctx.clock.minutes + DESCANSO;
    this.e.som('estrela');
    this.ctx.needs?.add('diversao', 8);
    if (this.formado) this.diploma();
    else this.ctx.hud.toast(`Capítulo ${this.cap} completo: ${c.nome}. Veja em "Minha história", na caderneta.`, 7);
  }
  private naMarca(): Action[] {
    const p = this.valendo;
    const { player } = this.ctx;
    if (!p || p.t === 'junta' || !this.livre || player.anchor || this.noPortao.length) return [];
    if (p.t === 'cena') return [{ label: 'Ver o que está acontecendo', run: () => this.passa(p) }];
    if (p.t === 'faz') return [{ label: p.acao, run: () => p.faz(this, () => this.avanca()) }];
    const i = this.maisPerto(p);
    if (i < 0) return [];
    const q = p.pontos[i];
    return [{ label: q.acao, run: () => {
      this.pontos.add(i);
      this.e.som('bip');
      this.e.diz(q.fala[0], q.fala[1], 8);
      if (this.pontos.size >= p.pontos.length) this.avanca();
    } }];
  }
  private maisPerto(p: Passo & { t: 'pontos' }): number {
    const o = this.e.planta?.origem;
    if (!o) return -1;
    const q = this.ctx.player.position;
    let melhor = -1;
    let d = Infinity;
    p.pontos.forEach((k, i) => {
      const e = Math.hypot(k.x - q.x + o.x, k.z - q.z + o.z);
      if (!this.pontos.has(i) && e < d) (d = e), (melhor = i);
    });
    return melhor;
  }
  private passa(p: Passo & { t: 'cena' }): void {
    const vai = () => this.abre(p.roteiro, this.aqui(p.onde[0], p.onde[1], p.ry ?? 0, p.longe ?? LOCAL[p.onde[0] === PATIO[0] ? 'patio' : p.onde[1] > -5 ? 'hall' : 'quintal']![3]), () => this.avanca());
    if (!p.antes) return vai();
    this.escurece(p.antes, vai);
  }
  private escurece(texto: string, faz: () => void): void {
    this.ocupada = true;
    ocupa();
    this.ctx.hud.fade(texto, () => {
      this.ocupada = false;
      faz();
    }, 900);
  }

  /** Explicar a matéria para o Tonhão: três rodadas da brincadeira da aula. */
  estudaComTonhao(pronto: () => void): void {
    this.ocupada = true;
    this.e.abreMouse();
    this.e.lousa.aula({ materia: 'Estudando com o Tonhão', prof: 'Tonhão', cor: '#a8322a', licao: AULAS.matematica[0] }, (certos) => {
      this.ocupada = false;
      this.e.fechaMouse();
      if (certos < 2) return this.e.diz('Tonhão', 'Rapaz... nem tu entendeu! Bora de novo, com calma.', 6);
      this.respeito('valentoes', 20);
      this.e.diz('Tonhão', certos === 3 ? 'Peraí. É SÓ isso? Dois anos com medo de uma fração? ...Valeu, cara. De verdade.' : 'Acho que entendi. Não conta pra ninguém que eu gostei.', 7);
      pronto();
    });
  }
  /** Três matérias (as mais fracas do boletim), nove questões: precisa de cinco. */
  provaFinal(pronto: () => void): void {
    const { e } = this;
    const nota = (m: (typeof NOMES_DAS_MATERIAS)[0]) => (e.notas[m].feitas ? e.notas[m].certas / e.notas[m].feitas : 0.5);
    const tres = [...NOMES_DAS_MATERIAS].sort((a, b) => nota(a) - nota(b)).slice(0, 3);
    let soma = 0;
    this.ocupada = true;
    e.abreMouse();
    const faz = (i: number) => {
      const m = tres[i];
      e.lousa.aula({ materia: `Prova final · ${MATERIAS[m].nome}`, prof: MATERIAS[m].prof, cor: MATERIAS[m].cor, licao: AULAS[m][this.ctx.clock.day % AULAS[m].length] }, (certos) => {
        soma += certos;
        e.notas[m].feitas += 3;
        e.notas[m].certas += certos;
        if (i < 2) return faz(i + 1);
        const passou = soma >= 5;
        e.placar.abre({
          titulo: passou ? 'APROVADO!' : 'FICOU PARA A SEGUNDA CHAMADA', estrelas: soma >= 8 ? 3 : soma >= 6 ? 2 : soma >= 5 ? 1 : 0,
          fala: passou ? 'Diretora Marta: "Eu corrigi três vezes, só para ter certeza. Parabéns!"' : 'Diretora Marta: "Respira. Revê o caderno e volta. Aqui ninguém fica para trás."',
          linhas: [['Acertos', `${soma} de 9`], ['Para passar', '5']], botao: 'Continuar',
        }, () => {
          this.ocupada = false;
          e.fechaMouse();
          if (!passou) return;
          if (soma === 9) this.marca('prova-10');
          pronto();
        });
      });
    };
    faz(0);
  }

  private diploma(): void {
    const { e, ctx } = this;
    const n = this.namoradas;
    const premio = 20000;
    this.ocupada = true;
    e.abreMouse();
    ctx.wallet.earn(premio);
    ctx.radio?.conta('diploma', ctx.player.position);
    ctx.crime?.fama(8);
    e.placar.abre({
      titulo: 'DIPLOMA DO LICEU', estrelas: this.media >= 8 ? 3 : this.media >= 6 ? 2 : 1,
      fala: 'O Liceu do Bairro certifica que você concluiu o terceiro ano em 2004. A parede da entrada ganhou mais uma foto.',
      linhas: [
        ['Média final', this.media.toFixed(1).replace('.', ',')], ['O Liceu', this.tem('venceu-tudo') ? 'Fica aberto e vai ser reformado' : 'Fica aberto por mais um ano'],
        ['Tonhão', this.tem('tonhao-amigo') ? 'Formado, ao seu lado' : this.tem('tonhao-inimigo') ? 'Reprovou de novo' : 'Formado, por um triz'], ['Seu Osvaldo', this.tem('osvaldo-volta') ? 'Diploma 25 anos depois' : 'Continua no corredor'],
        ['Coração', n.length === 1 ? `Com a ${NOME[n[0]]}` : n.length ? 'Um segredo que não vai durar' : 'Livre'], ['Prêmio de formatura', 'R$ 200,00'],
      ],
      botao: 'Viva a turma de 2004!',
    }, () => {
      this.ocupada = false;
      e.fechaMouse();
      ctx.clock.advance(Math.max(0, 21 * 60 - ctx.clock.minuteOfDay));
      ctx.sair?.('Depois da festa...');
    });
  }

  // ------------------------------------------------------------------ assinaturas

  private assinatura(f: Figura): Action[] {
    const p = this.valendo;
    if (this.cap !== 4 || p?.t !== 'junta' || this.assinou.has(f.g.id) || (this.recusou.get(f.g.id) ?? 0) > this.ctx.clock.minutes) return [];
    return [{ label: 'Pedir a assinatura', run: () => {
      f.conversa();
      this.ctx.escolha.open(f.g.nome.toUpperCase(), `Assinatura para o Liceu não fechar. O que convence ${f.g.jeito === 'moça' ? 'a' : 'o'} ${f.g.nome}? Pense no que essa pessoa faz de tarde.`, MOTIVOS.map((m) => ({ nome: m.diz, cor: '#7a45a0', botao: 'Dizer', faz: () => {
        if (!m.sim.includes(f.g.id)) {
          this.recusou.set(f.g.id, this.ctx.clock.minutes + 40);
          this.e.som('erro');
          return this.e.diz(f.g.nome, sorteia(NAO_ASSINOU), 5);
        }
        this.assinou.add(f.g.id);
        this.e.som('bip');
        this.e.diz(f.g.nome, `${m.volta} (${this.assinou.size} de 10)`, 5);
      } })));
    } }];
  }

  // ------------------------------------------------------------------ namoro

  /** As três conversas do time, do clube ou do almoço já aconteceram? */
  private pronta(id: Amor): boolean {
    if (daRua(id)) return !!this.rua?.pronta(id);
    return id === 'rita' ? this.e.encrenca.rita.cena >= 3 : this.e.daTarde.cenas[id] >= 3;
  }
  /** Quem está esperando no portão agora. */
  private get noPortao(): DaEscola[] {
    return this.combinado.dia === this.ctx.clock.day && this.e.agora.fase === 'saida' && !!this.e.planta ? this.combinado.ids : [];
  }
  /** Lugares marcados no portão, para a rotina da turma. */
  get marcados(): Record<string, [number, number, number]> {
    return this.combinado.dia === this.ctx.clock.day ? Object.fromEntries(this.combinado.ids.map((id, i) => [id, PORTAO[i]])) : {};
  }
  /** O que dá para fazer com esta pessoa, além de conversar. `antes`: vem na frente da conversa. */
  acoesCom(f: Figura): { antes: boolean; l: Action[] } {
    if (!this.livre) return { antes: false, l: [] };
    const id = DA_ESCOLA.find((q) => q === f.g.id);
    if (id && this.noPortao.includes(id)) return { antes: true, l: [{ label: `Sair com a ${NOME[id]}`, run: () => this.saem(id) }] };
    const a = this.assinatura(f);
    if (a.length || !id || !this.pronta(id)) return { antes: false, l: a };
    return { antes: false, l: [{ label: this.lacos[id].estado === 'magoada' ? 'Pedir desculpa' : `Eu e a ${NOME[id]}`, run: () => this.explica(() => this.menu(id, f)) }] };
  }
  private explica(faz: () => void): void {
    if (this.viuComo) return faz();
    this.ocupada = true;
    this.e.abreMouse();
    this.e.lousa.explica({ titulo: 'Namoro no Liceu', prof: 'Dica do Dudu', cor: '#c0506a', folhas: COMO_NAMORAR, botao: 'Entendi' }, () => {
      this.ocupada = false;
      this.viuComo = true;
      this.e.fechaMouse();
      faz();
    });
  }
  menu(id: Amor, f: Figura | null): void {
    const l = this.lacos[id];
    const la = this.la(id);
    if (la && l.estado === 'namoro' && this.namoradas.length > 1 && this.ctx.clock.minutes >= this.sossego) {
      if (l.susp >= 100) return this.flagraFora([id, ...this.namoradas.filter((q) => q !== id)], la);
      if (l.susp >= 60) return this.desconfia(id);
    }
    const { clock, escolha, hud } = this.ctx;
    const nome = NOME[id];
    if (l.estado === 'nada') Object.assign(l, { estado: 'amiga', v: Math.max(l.v, 30) });
    if (l.estado === 'magoada') return this.desculpa(id);
    const cor = COR_DO_AMOR[id];
    const op: Opcao[] = [];
    const prox = ENCONTROS[id][l.enc];
    const jaMarcou = !daRua(id) && this.combinado.dia === clock.day && this.combinado.ids.includes(id);
    if (l.enc && l.estado === 'amiga') op.push({ nome: '"Mudei de ideia. Quer namorar comigo?"', detalhe: l.v >= 45 ? undefined : 'Ela ainda está pensando: mais carinho antes', cor, botao: 'Dizer', faz: () => {
      if (l.v < 45) return this.e.diz(nome, 'Deixa a gente ser amigo mais um pouco, tá?', 5);
      this.namorar(id);
      this.e.diz(nome, 'Demorou, hein? Quero!', 5);
    } });
    if (daRua(id)) op.push(...this.rua!.convites(id));
    else if (!jaMarcou && l.saiu !== clock.day && (l.estado === 'namoro' || !l.enc)) {
      const agora = this.e.agora.fase === 'saida';
      op.push({ nome: agora ? 'Sair juntos agora' : 'Convidar para sair hoje, às 16:00', detalhe: `Para ${prox ? prox.aonde : 'passear'}. ${agora ? '' : 'Encontro no portão'}`, cor, botao: agora ? 'Ir' : 'Convidar', faz: () => {
        if (agora) return this.saem(id);
        if (this.combinado.dia !== clock.day) this.combinado = { dia: clock.day, ids: [] };
        this.combinado.ids.push(id);
        this.e.diz(nome, sorteia(['Quatro horas, no portão. Não me deixa esperando!', 'Fechado! No portão, depois do sino.', 'Tá marcado. Se tu não aparecer, eu vou saber.']), 6);
        if (this.combinado.ids.length > 1) hud.toast('Cuidado: você marcou com duas no mesmo portão, na mesma hora!', 8);
      } });
    }
    if (l.estado === 'namoro' && l.junto !== clock.day) op.push({ nome: 'Ficar um pouco juntos', detalhe: daRua(id) ? 'Uns minutos só de vocês' : this.e.ala === CANTINHO[id].ala ? 'O cantinho dela: vale o dobro' : `Ela prefere ficar ${CANTINHO[id].nome}`, cor: '#c0506a', botao: 'Ficar', faz: () => this.juntos(id, f) });
    if (daRua(id)) op.push(...this.rua!.extra(id));
    if (l.deu !== clock.day) op.push({ nome: 'Dar um presente', detalhe: daRua(id) ? 'Lembra do que ela contou?' : 'Bombom, flor ou uma coisa que é a cara dela', cor: '#e0a030', botao: 'Escolher', faz: () => this.presente(id) });
    if (l.estado === 'namoro' && this.namoradas.length > 1) op.push({ nome: 'Contar a verdade para ela', detalhe: 'O namoro acaba, mas a amizade fica', cor: '#4a7fb0', botao: 'Contar', faz: () => this.verdade(id) });
    else if (l.estado === 'namoro') op.push({ nome: 'Terminar o namoro', detalhe: 'Olho no olho', cor: '#8a8f96', botao: 'Terminar', faz: () => this.acaba(id) });
    escolha.open(nome.toUpperCase(), jaMarcou ? 'Vocês já marcaram: às 16:00, no portão.' : this.resumo(id), op);
  }
  private resumo(id: Amor): string {
    const l = this.lacos[id];
    const c = l.v >= 80 ? 'Ela sorri assim que você chega.' : l.v >= 50 ? 'Ela gosta muito da sua companhia.' : 'Vocês estão se conhecendo.';
    return l.estado === 'namoro' ? `Vocês estão namorando. ${c}${l.susp >= 40 && this.namoradas.length > 1 ? ' Mas anda desconfiada...' : ''}` : c;
  }
  private presente(id: Amor): void {
    const l = this.lacos[id];
    const { clock, escolha, hud } = this.ctx;
    const q = PRESENTES[id];
    const gosto = (n: string, v: number) => (!daRua(id) ? '' : !this.sabe.has(`${id}|${n}`) ? ' · Será que ela gosta?' : v > 5 ? ' · Ela adora' : v > 3 ? ' · Ela gosta' : ' · Ela não liga');
    const da = (nome: string, preco: number, vale: number, fala: string, especial = false): Opcao => ({ nome, detalhe: `R$ ${(preco / 100).toFixed(2).replace('.', ',')}${gosto(nome, vale)}`, cor: '#e0a030', botao: 'Dar', faz: () => {
      if (!this.paga(preco)) return hud.toast('Você não tem esse dinheiro agora.', 4);
      l.deu = clock.day;
      if (especial) l.especial = true;
      this.sabe.add(`${id}|${nome}`);
      this.vale(id, vale);
      this.e.som('moeda');
      this.e.diz(NOME[id], fala, 6);
    } });
    escolha.open(`PRESENTE PARA A ${NOME[id].toUpperCase()}`, 'Um por dia. Não é o preço que conta: é acertar.', [
      ...(daRua(id) ? AGRADOS[id].map((a) => da(a.nome, a.preco, a.vale, a.fala)) : [
      da('Um bombom da cantina', 100, 4, sorteia(['Metade minha, metade tua. ...Tá bom, a metade maior é minha.', 'Meu preferido! Como tu adivinhou?'])),
      da('Uma flor do jardim da Dona Célia', 300, 6, sorteia(['Que linda! Vou guardar dentro do caderno.', 'Ninguém nunca tinha me dado flor.']))]),
      ...(l.especial ? [] : [da(q.nome, q.preco, q.vale, q.fala, true)]),
    ]);
  }

  /** Quem viu? Namorada na mesma sala é flagra; colega por perto é fofoca. */
  private vista(id: Amor, f: Figura | null): Amor[] | null {
    const outras = this.namoradas.filter((q) => q !== id);
    const { turma, ala } = this.e;
    if (outras.length && daRua(id) && Math.random() < 0.6) {
      for (const q of outras) this.lacos[q].susp = Math.min(100, this.lacos[q].susp + 10);
      this.ctx.hud.toast('Um conhecido passou e viu vocês juntos. A fofoca vai correr...', 5);
      return null;
    }
    if (!outras.length || daRua(id) || !turma || !ala) return null;
    const x = f?.x ?? 0;
    const z = f?.z ?? 0;
    const ali = turma.na(ala).filter((q) => q.g.turma && q.g.id !== id && Math.hypot(q.x - x, q.z - z) < 14);
    const ela = outras.filter((q) => ali.some((k) => k.g.id === q));
    if (ela.length) return [id, ...outras];
    const n = Math.min(3, ali.length);
    if (n) {
      for (const q of outras) this.lacos[q].susp = Math.min(100, this.lacos[q].susp + n * 8);
      this.ctx.hud.toast(`${ali[0].g.nome} viu vocês juntos. A fofoca vai correr...`, 5);
    }
    return null;
  }
  private juntos(id: Amor, f: Figura | null): void {
    const l = this.lacos[id];
    const [fala, fim] = JUNTINHOS[id][(l.enc + this.ctx.clock.day) % 3];
    const antes = l.junto;
    l.junto = this.ctx.clock.day;
    const pego = this.vista(id, f);
    const { ala } = this.e;
    this.conversa(id, [
      { faz: (_, c) => (c.move('eu', { u: -0.42, base: 'maos' }), c.move(id, { u: 0.42, base: 'maos' })) }, [id, fala, '=maos', 'dois'],
      ...(pego ? [] : [{ faz: (_: Historia, c: Cena<Historia>) => (c.move('eu', { u: -0.22, base: 'abraca' }), c.move(id, { u: 0.2, base: 'abraca' })) }, ['', fim] as [string, string]]),
    ], () => {
      if (pego) return this.flagra(pego);
      this.vale(id, daRua(id) ? 7 : ala === CANTINHO[id].ala ? 10 : 5);
      this.ctx.needs?.add('diversao', 8);
    }, () => {
      if (pego) this.adia(pego);
      else l.junto = antes;
    });
  }

  // ------------------------------------------------------------------ sair juntos

  private saem(id: DaEscola): void {
    const l = this.lacos[id];
    const { ctx } = this;
    const outros = this.noPortao.filter((q) => q !== id);
    if (outros.length && [id, ...outros].filter((q) => this.lacos[q].estado === 'namoro').length > 1) return this.flagra(this.namoradas);
    const q = ENCONTROS[id][l.enc] ?? this.passeio(id);
    const emCasa = q.lugar === 'quadra' || q.lugar === 'biblioteca' || q.lugar === 'quintal';
    this.combinado.ids = this.combinado.ids.filter((k) => k !== id);
    const acabou = () => {
      l.saiu = ctx.clock.day;
      l.enc = Math.min(3, l.enc + 1);
      if (l.estado === 'nada') l.estado = 'amiga';
      this.vale(id, 6);
      for (const k of this.namoradas) if (k !== id) this.lacos[k].susp = Math.min(100, this.lacos[k].susp + 7);
      ctx.needs?.add('diversao', 25);
    };
    const hora = () => ctx.clock.advance(Math.max(0, q.hora - ctx.clock.minuteOfDay));
    if (emCasa || !this.mundo) return this.escurece(`Com a ${NOME[id]}...`, () => {
      hora();
      const [x, z, ry, longe] = LOCAL[emCasa ? (q.lugar as Id) : 'frente']!;
      this.abre(q.roteiro, this.aqui(x, z, ry, longe), acabou);
    });
    this.escurece(`Com a ${NOME[id]}...`, () => {
      this.mundo!.sai();
      hora();
      this.fora = true;
      const volta = ctx.player.position.clone();
      const levaEla = () => {
        ocupa();
        ctx.hud.fade('Você leva ela em casa...', () => {
          this.fora = false;
          ctx.clock.advance(25);
          this.mundo!.volta(volta);
        }, 800);
      };
      // (saiu no meio do encontro: vão para casa, e ele fica para outro dia)
      this.abre(q.roteiro, this.mundo!.vai(q.lugar, id), () => (acabou(), levaEla()), levaEla);
    });
  }
  /** Depois dos três encontros da história: passear quando quiser. */
  private passeio(id: Amor) {
    const l = JUNTINHOS[id];
    const { day } = this.ctx.clock;
    return {
      aonde: 'passear', lugar: (['pier', 'praia', 'praca'] as const)[day % 3], hora: 17 * 60,
      roteiro: { gente: [{ id: 'eu', u: -0.42, w: 0, base: 'maos' as const }, { id, u: 0.42, w: 0, base: 'maos' as const }], linhas: [[id, l[day % 3][0], '=maos', 'geral'], [id, sorteia(['Lembra do primeiro dia? Tu tava com uma cara de perdido!', 'Queria que a tarde tivesse mais umas três horas.', 'Quando a gente for velho, vai ter história pra contar.'])], { faz: (_: Historia, c: Cena<Historia>) => (c.move('eu', { u: -0.22, base: 'abraca' }), c.move(id, { u: 0.2, base: 'abraca' })) }, ['', l[day % 3][1]]] } as RoteiroH,
    };
  }

  // ------------------------------------------------------------------ encontros marcados pelo celular

  /** Já trocaram telefone? */
  podeLigar(id: Amor): boolean {
    return (daRua(id) || this.e.matriculado) && this.pronta(id) && (this.lacos[id].estado === 'amiga' || this.lacos[id].estado === 'namoro');
  }
  /** O encontro acontece onde vocês combinaram, fora da escola. */
  encontraFora(id: Amor, r: RoteiroH, chao: Chao, fim: () => void, sai: () => void): void {
    this.fora = true;
    this.abre(r, chao, () => {
      this.fora = false;
      this.lacos[id].saiu = this.ctx.clock.day;
      this.vale(id, 6);
      for (const k of this.namoradas) if (k !== id) this.lacos[k].susp = Math.min(100, this.lacos[k].susp + 7);
      fim();
    }, () => {
      this.fora = false;
      sai();
    });
  }
  flagraFora(ids: Amor[], chao: Chao): void {
    this.fora = true;
    this.flagra(ids, chao);
  }

  // ------------------------------------------------------------------ segredo, briga e fim

  private flagra(todas: Amor[], la?: Chao): void {
    // (na briga cabem três)
    const ids = todas.slice(0, 3);
    const { e, ctx } = this;
    const [x, z, ry, longe] = LOCAL[e.ala ?? 'frente'] ?? LOCAL.patio!;
    this.combinado.ids = [];
    const u = [-0.1, 1.25, 2.3];
    const [a, b, c] = ids;
    const fica = (id: Amor) => () => {
      for (const q of ids) q === id ? Object.assign(this.lacos[q], { susp: 0, v: Math.max(20, this.lacos[q].v - 25) }) : this.magoa(q);
    };
    const linhas: Linha<Historia>[] = [
      [b, FLAGRA[b].chega, '=cruza', 'dois'], [a, FLAGRA[a].chega, '=cruza'], ...(c ? [[c, FLAGRA[c].chega, '=cruza'] as [string, string, string]] : []),
      [a, FLAGRA[a].briga, FLAGRA[a].empurra ? 'empurra' : 'aponta', 'dois'] as [string, string, string, 'dois'], [b, FLAGRA[b].briga, FLAGRA[b].empurra ? 'empurra' : undefined, 'dois'],
      ...(la ? [['', 'Quem estava em volta parou para olhar. O que você diz?'] as [string, string]] : [{ faz: (_: Historia, k: Cena<Historia>) => k.move('osvaldo', { u: 0.6, w: -0.9 }) },
      ['osvaldo', 'EI! Epa, epa, epa! Aqui ninguém briga. Muito menos por causa DESSE aí!', '=cruza', 'geral'],
      ['', 'A escola inteira está olhando. O que você diz?']] as Linha<Historia>[]),
      { escolha: [
        ...ids.map((id) => ({ diz: `"${NOME[id]}, é contigo que eu quero ficar."`, faz: fica(id), linhas: [...ids.filter((q) => q !== id).map((q) => [q, FLAGRA[q].sai, 'triste'] as [string, string, string]), [id, FLAGRA[id].fica] as [string, string]] })),
        { diz: '"Errei com vocês. Desculpa. Não mereço nenhuma."', faz: () => ids.forEach((q) => this.magoa(q, 12)), linhas: ids.map((q) => [q, FLAGRA[q].sai, '=cabisbaixo'] as [string, string, string]) },
        { diz: '"Não é nada disso que vocês estão pensando!"', faz: () => ids.forEach((q) => this.magoa(q, 0)), linhas: [[a, 'Ah, não é?'], [b, 'Mentira tem perna curta. E a tua nem perna tem.', FLAGRA[b].empurra ? 'empurra' : 'aponta', 'dois'], ['', 'As duas foram embora juntas, rindo de você.']] },
      ] },
    ];
    const vai = () => this.abre({ titulo: 'Flagrante!', gente: [{ id: 'eu', u: -1.3, w: 0.2 }, ...ids.map((id, i) => ({ id, u: u[i], w: i % 2 ? 0.1 : -0.1, olha: i ? -85 : 80 }))], linhas }, la ?? this.aqui(x, z, ry, longe), () => {
      this.fora = false;
      ctx.hud.toast(this.namoradas.length ? 'Acabou o segredo. Agora é cuidar de quem ficou.' : 'Você ficou só. Dá para pedir desculpa daqui a dois dias.', 7);
    }, () => ((this.fora = false), this.adia(ids)));
    vai();
  }
  magoa(id: Amor, v = 6): void {
    Object.assign(this.lacos[id], { estado: 'magoada', v, susp: 0, desde: this.ctx.clock.day });
  }
  private verdade(id: Amor): void {
    this.conversa(id, [['eu', 'Preciso te contar uma coisa. Eu não estou só contigo.', '=cabisbaixo', 'dois'], [id, TERMINO[id], '=cabisbaixo'], [id, daRua(id) ? 'Prefiro ter sabido por ti do que pela boca do povo.' : 'Prefiro ter sabido por ti do que pelo corredor.', '=parado']], () => {
      this.amigo(id);
      this.lacos[id].v = Math.min(this.lacos[id].v, 40);
    });
  }
  private acaba(id: Amor): void {
    this.conversa(id, [['eu', 'Acho que a gente funciona melhor como amigo.', '=cabisbaixo', 'dois'], [id, TERMINO[id], '=cabisbaixo']], () => {
      this.amigo(id);
      this.lacos[id].v = Math.min(this.lacos[id].v, 35);
    });
  }
  private desculpa(id: Amor): void {
    const l = this.lacos[id];
    if (this.ctx.clock.day - l.desde < 2) return this.e.diz(NOME[id], sorteia(['Hoje não. Me dá um tempo.', 'Não quero conversa contigo agora.']), 5);
    const { fala, volta } = DESCULPA[id];
    const errou = () => (l.desde = this.ctx.clock.day);
    this.conversa(id, [[id, fala, '=cruza'], { escolha: [
      { diz: '"Eu menti para ti. Não tem desculpa, só arrependimento."', faz: () => Object.assign(l, { estado: 'amiga', v: 40, mentiras: 0 }), linhas: [[id, volta, '=parado']] },
      { diz: '"A outra é que ficou atrás de mim."', faz: errou, linhas: [[id, 'E ainda põe a culpa nela. Tchau.', '=cruza']] },
      { diz: '"Tava com saudade. Bora esquecer isso?"', faz: errou, linhas: [[id, 'Esquecer é fácil para quem não chorou. Tenta de novo outro dia.', '=cruza']] },
    ] }]);
  }
  private desconfia(id: Amor): void {
    const l = this.lacos[id];
    const o = this.namoradas.filter((q) => q !== id)[0];
    const longe = l.mentiras > 0;
    this.conversa(id, [[id, DESCONFIA[id].replace('{o}', `a ${NOME[o]}`).replace('{de}', de3(o)), '=cruza'], { escolha: [
      { diz: daRua(id) || daRua(o) ? '"A gente é só amigo."' : '"A gente só estuda junto."', detalhe: 'Mentir', faz: () => (l.mentiras++, (l.susp = longe ? 100 : 30), id === 'yara' && this.rua?.mentiu('outra')), linhas: [[id, longe ? 'Foi o que tu disse da outra vez. Igualzinho.' : 'Hum. Tá. Vou acreditar em ti.', longe ? '=cruza' : '=parado']] },
      { diz: '"É verdade. Eu devia ter te contado."', detalhe: 'O namoro acaba, a amizade fica', faz: () => (this.amigo(id), (l.v = 40)), linhas: [[id, TERMINO[id], '=cabisbaixo']] },
      { diz: '(Mudar de assunto)', detalhe: 'Ganha um tempo, mas ela percebe', faz: () => ((l.susp = 52), this.vale(id, -10)), linhas: [[id, 'Tu mudou de assunto. Eu reparei, viu?']] },
    ] }], undefined, () => this.adia());
  }

  // ------------------------------------------------------------------ no ônibus

  /** Desceu... quase: antes, uma conversa no banco do ônibus, já parado no pátio. */
  noOnibus(): boolean {
    const l = NO_ONIBUS[this.onibus.n];
    if (!l || !this.e.aula || this.onibus.dia === this.ctx.clock.day) return false;
    this.onibus.dia = this.ctx.clock.day;
    this.fila = () => {
      const [x, z] = VAGA_DO_ONIBUS;
      const banco = (id: string, u: number, w: number, olha = 180) => ({ id, u, w, olha, base: 'banco' as const, chao: 1.24 });
      const p = this.e.planta!;
      this.onibus.n++;
      this.abre({ titulo: 'No ônibus, chegando na escola', gente: [banco('eu', -0.44, -1.2), banco('dudu', 0.44, -1.2), banco('rita', -0.44, -0.44), banco('livia', 0.44, -0.44)], linhas: l }, { meio: p.em(x, 0, z), ry: 0, raiz: p.raiz, longe: 1.6, dentro: true }, () => undefined, () => void this.onibus.n--);
    };
    return true;
  }

  // ------------------------------------------------------------------ caderneta

  get ficha(): FichaDaHistoria {
    return {
      titulo: this.formado ? 'Formado!' : `Capítulo ${this.cap + 1} · ${CAPITULOS[this.cap].nome}`,
      agora: this.objetivo,
      feitos: CAPITULOS.slice(0, this.cap).map((c, i) => ({ nome: `${i + 1}. ${c.nome}`, resumo: c.resumo(this) })),
      amores: DA_ESCOLA.map((id) => {
        const l = this.lacos[id];
        const k = id === 'rita' ? this.e.encrenca.rita.cena : this.e.daTarde.cenas[id];
        const como = { livia: 'treine no time com ela', beatriz: 'vá aos encontros do clube com ela', rita: 'ajude ela no almoço' }[id];
        const falta = l.estado === 'magoada' ? 'Magoada. Peça desculpa daqui a uns dias.' : !this.pronta(id) ? `${k} de 3 conversas: ${como}.` : l.enc < 3 ? `Encontros: ${l.enc} de 3. Cantinho dela: ${CANTINHO[id].nome}.` : `A história de vocês está completa. Cantinho dela: ${CANTINHO[id].nome}.`;
        const at = id === 'livia' ? this.time : id === 'beatriz' ? this.clube : null;
        return { nome: NOME[id], cor: COR_DO_AMOR[id], estado: { nada: 'Colega', amiga: 'Amiga', namoro: 'Namorada', magoada: 'Magoada' }[l.estado], f: l.v / 100, detalhe: `${at ? `${ATIVIDADES[at].nome}. ` : ''}${falta}`, susp: this.namoradas.length > 1 && l.estado === 'namoro' ? l.susp / 100 : 0 };
      }),
    };
  }

  // ------------------------------------------------------------------ a cada quadro

  montou(p: Planta): void {
    p.cena.itens.push(this.lugar);
  }
  update(dt: number): void {
    this.cena?.update(dt);
    const { hud } = this.ctx;
    this.viraODia();
    if (this.jogando) return;
    if (this.fila && !ocupado()) {
      const f = this.fila;
      this.fila = null;
      if (this.e.planta) return f();
    }
    const p = this.oPasso;
    if (p?.t === 'junta' && this.valendo && p.conta(this) >= p.de) {
      this.avanca();
      if (this.cap === 5 && !this.passo) hud.toast('Dez assinaturas! A Keila vai espalhar o papel pelo bairro inteiro.', 7);
    }
    if (p?.t === 'faz' && p.nome === 'Estudar com o Tonhão' && !this.tem('estuda-tonhao')) this.avanca();
    this.poeMarca();
    if (!this.e.planta || !this.livre) return;
    const r = this.recado;
    if (r && this.avisou !== r[1]) {
      if (!this.avisou || !r[1].includes(' de ')) hud.toast(`${r[0]}: ${r[1]}.`, 6);
      this.avisou = r[1];
    }
    this.olhos();
  }
  private poeMarca(): void {
    const v = this.valendo;
    const p = this.e.planta;
    if (!v || v.t === 'junta' || !p) return void this.lugar.pos.set(0, -500, 0);
    const q = v.t === 'pontos' ? v.pontos[this.maisPerto(v)] : { x: v.onde[0], z: v.onde[1] };
    if (q) this.lugar.pos.copy(p.em(q.x, 1.2, q.z));
    this.lugar.name = v.t === 'pontos' ? v.pontos[this.maisPerto(v)]?.nome ?? '' : v.t === 'faz' ? v.nome : CAPITULOS[this.cap].nome;
  }
  /** Desconfiada ou de coração partido: ela vem falar quando chega perto. */
  private olhos(): void {
    const { turma, agora } = this.e;
    if (!turma || this.namoradas.length < 2 || this.ctx.clock.minutes < this.sossego || !['cedo', 'almoco', 'saida', 'troca'].includes(agora.fase) || this.e.encrenca.chamaNaCantina || this.ctx.player.anchor) return;
    const o = this.e.planta!.origem;
    const j = this.ctx.player.position;
    const perto = (id: Amor) => {
      const f = turma.gente.get(id)!;
      return f.aqui && !f.emJogo && Math.hypot(f.x - j.x + o.x, f.z - j.z + o.z) < 4.5;
    };
    if (this.noPortao.length > 1 && this.noPortao.some(perto)) return this.flagra(this.namoradas);
    for (const id of this.namoradas) {
      if (!perto(id)) continue;
      if (this.lacos[id].susp >= 100) return this.flagra([id, ...this.namoradas.filter((q) => q !== id)]);
      if (this.lacos[id].susp >= 60) return this.desconfia(id);
    }
  }
  private viraODia(): void {
    const { clock, hud } = this.ctx;
    const c = this.combinado;
    // passou das cinco e ninguém apareceu no portão
    if (c.ids.length && (clock.day > c.dia || (clock.day === c.dia && clock.minuteOfDay >= 1020)) && !this.jogando) {
      for (const id of c.ids) this.vale(id, -15);
      hud.toast(`Bilhete da ${NOME[c.ids[0]]}: "${BOLO[c.ids[0]]}"`, 8);
      c.ids = [];
    }
    if (this.diaVisto === clock.day) return;
    if (this.diaVisto >= 0 && clock.day > this.diaVisto) for (const id of AMORES) this.lacos[id].susp = Math.max(0, this.lacos[id].susp - 6 * (clock.day - this.diaVisto));
    this.diaVisto = clock.day;
  }
  /** A câmera é da cena? */
  camera(c: THREE.PerspectiveCamera, dt: number): boolean {
    if (!this.cena) return false;
    this.cena.camera(c, dt);
    return true;
  }
  /** Saiu da escola ou abriu outro jogo salvo: larga tudo (menos a cena que está lá fora). */
  para(): void {
    if (this.fora && this.cena) return;
    this.cena?.larga(false);
    this.cena = null;
    this.fila = null;
    this.ocupada = this.fora = false;
  }
}
