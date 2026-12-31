import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { Input } from '../core/Input';
import { dados as objetoDe, inteiro, lista, type Dados } from '../core/Salvo';
import { brl } from '../economy/Wallet';
import type { Action } from '../interaction/Interaction';
import { ROUPAS, type Outfit } from '../player/CharacterModel';
import { Licao, type Passo } from '../trabalhos/Licao';
import { Seta } from '../trabalhos/Seta';
import type { Aviso } from '../ui/Hud';
import { Caderneta, FaixaDaEscola, type NaFaixa, type Presenca } from '../ui/Escola';
import { TelaDaAula } from '../ui/Aula';
import { CartaoDaLicao, Placar } from '../ui/Trabalho';
import type { Icone } from '../ui/icones';
import { ocupa, ocupado, sorteia } from '../world/comercio/util';
import { LICEU, type CtxServico, type Planta } from '../world/servicos/Planta';
import { ALUNOS, FARDA, MESTRES } from './elenco';
import {
  ATIVIDADES, GRADE, MANHA, MATERIAS, NOMES_DAS_MATERIAS, TARDE, TOLERANCIA, agora, hora, type Agora, type Atividade, type Materia,
} from './horario';
import { AULAS } from './aulas';
import { VAGA_DO_ONIBUS, mobiliaDe, type Lugar, type Mobilia } from './liceu';
import type { OnibusEscolar } from './OnibusEscolar';
import { PASSAGENS, alaEm, nomeDaSala, type Id } from './planta';
import { Encrenca } from './Encrenca';
import { Historia } from './historia/Historia';
import { Tarde } from './Tarde';
import { LOUCA, Turma, bandeja, type Figura } from './Turma';

interface Nota {
  certas: number;
  feitas: number;
  presencas: number;
  atrasos: number;
  faltas: number;
}
/** Minuto da aula em que o professor vai para a lousa. */
const PERGUNTA = 8;
/** Ajuda do governo por dia de estudo (centavos): por aula assistida, mais o prêmio do dia completo. */
const POR_AULA = 150;
const COMPLETO = 600;
/** No intervalo o relógio anda devagar: dá tempo de atravessar a escola. */
const DEVAGAR = 0.2222;
const ATVS = Object.keys(ATIVIDADES) as Atividade[];
const SALAS_DE_AULA: Id[] = ['sala1', 'sala2', 'sala3', 'sala4', 'lab'];

const novaNota = (): Nota => ({ certas: 0, feitas: 0, presencas: 0, atrasos: 0, faltas: 0 });

/** A vida de estudante no Liceu: matrícula, sino, chamada, aula, merenda, esportes e clubes. */
export class Escola {
  matriculado = false;
  /** Já fez o passo a passo do primeiro dia. */
  aula = false;
  notas = Object.fromEntries(NOMES_DAS_MATERIAS.map((m) => [m, novaNota()])) as Record<Materia, Nota>;
  atividades = Object.fromEntries(ATVS.map((a) => [a, 0])) as Record<Atividade, number>;
  /** Quanto cada colega já conhece o jogador (uma conversa por dia conta). */
  amizade: Record<string, number> = {};
  diasCompletos = 0;
  /** O dia de hoje: presença nas seis aulas, o que fez à tarde, se comeu. */
  dia = -1;
  hoje: Presenca[] = Array(6).fill(null);
  tarde: (Atividade | null)[] = [null, null, null];
  comeu = false;
  private falouCom = new Set<string>();
  private perguntou = false;
  /** Desde que minuto do jogo as faltas contam, e até onde já foi conferido. */
  private desde = 0;
  private visto = 0;

  turma: Turma | null = null;
  licao: Licao | null = null;
  readonly placar = new Placar();
  readonly caderneta = new Caderneta();
  readonly lousa: TelaDaAula;
  readonly aulas = AULAS;
  readonly daTarde: Tarde;
  readonly encrenca: Encrenca;
  readonly historia: Historia;
  /** O ônibus escolar (posto pelo jogo). */
  onibus: OnibusEscolar | null = null;
  private turmas = new WeakMap<Planta, Turma>();
  private vagas = new WeakMap<Planta, RAPIER.Collider>();
  private p: Planta | null = null;
  private m: Mobilia | null = null;
  private faixa = new FaixaDaEscola(() => this.abreCaderneta());
  private cartao: CartaoDaLicao;
  private seta = new Seta();
  private rotaT = 0;
  private roupa: Outfit | null = null;
  private prendeu = false;
  private sairT = 0;
  private toque = '';
  private respondendo: { n: number; m: Materia } | null = null;
  private naMao: THREE.Mesh | null = null;
  private avisouT = 0;
  private lembrou = -1;
  private naAula = { viu: false, sentou: false, respondeu: false, trocou: false };

  constructor(
    private ctx: CtxServico,
    private o: { touch: boolean; input: Input; canvas: HTMLElement; camera: THREE.PerspectiveCamera },
  ) {
    this.lousa = new TelaDaAula(o.touch);
    this.lousa.som = (s) => this.som(s);
    this.daTarde = new Tarde(ctx, this, o.touch, () => o.input.direcao());
    this.encrenca = new Encrenca(ctx, this, o.touch, this.daTarde.tela, () => o.input.direcao());
    this.historia = new Historia(ctx, this, o.touch);
    this.cartao = new CartaoDaLicao(o.touch, () => this.licao?.pula());
  }

  // ------------------------------------------------------------------ guardar

  guarda(): Dados {
    return {
      matriculado: this.matriculado, aula: this.aula, notas: structuredClone(this.notas), atividades: { ...this.atividades }, amizade: { ...this.amizade }, dias: this.diasCompletos,
      dia: this.dia, hoje: this.hoje.map((q) => q ?? ''), tarde: this.tarde.map((q) => q ?? ''), comeu: this.comeu, perguntou: this.perguntou, desde: this.desde, visto: Math.floor(this.visto), roupa: this.roupa?.name ?? '', daTarde: this.daTarde.guarda(), encrenca: this.encrenca.guarda(), historia: this.historia.guarda(),
    };
  }
  volta(d: Dados): void {
    this.saiu();
    this.matriculado = d.matriculado === true;
    this.aula = d.aula === true;
    const notas = objetoDe(d.notas);
    for (const m of NOMES_DAS_MATERIAS) {
      const n = objetoDe(notas[m]);
      const q = novaNota();
      for (const k of Object.keys(q) as (keyof Nota)[]) q[k] = inteiro(n[k], 0, 0, 9999);
      q.certas = Math.min(q.certas, q.feitas);
      this.notas[m] = q;
    }
    const at = objetoDe(d.atividades);
    for (const a of ATVS) this.atividades[a] = inteiro(at[a], 0, 0, 9999);
    this.daTarde.volta(objetoDe(d.daTarde), this.atividades);
    this.encrenca.volta(objetoDe(d.encrenca));
    this.historia.volta(objetoDe(d.historia));
    const am = objetoDe(d.amizade);
    this.amizade = Object.fromEntries(ALUNOS.map((g) => [g.id, inteiro(am[g.id], 0, 0, 999)]).filter(([, v]) => v));
    this.diasCompletos = inteiro(d.dias, 0, 0, 9999);
    this.dia = inteiro(d.dia, -1, -1);
    const h = lista(d.hoje);
    this.hoje = Array.from({ length: 6 }, (_, i) => (h[i] === 'p' || h[i] === 'a' || h[i] === 'f' ? h[i] : null) as Presenca);
    const t = lista(d.tarde);
    this.tarde = [0, 1, 2].map((i) => ATVS.find((a) => a === t[i]) ?? null);
    this.comeu = d.comeu === true;
    this.perguntou = d.perguntou === true;
    this.desde = inteiro(d.desde, 0, 0);
    this.visto = inteiro(d.visto, 0, 0);
    this.falouCom.clear();
    this.toque = '';
    const r = ROUPAS.find((q) => q.name === d.roupa);
    if (r) this.ctx.player.look.setOutfit(r);
  }

  /** Está com uma tela da escola aberta (o mouse fica solto e o personagem parado)? */
  get escolhendo(): boolean {
    return this.placar.aberto || this.caderneta.aberta || this.lousa.aberta || this.daTarde.jogando || this.encrenca.jogando || this.historia.jogando;
  }
  get camera3d(): THREE.PerspectiveCamera {
    return this.o.camera;
  }
  /** Partida em andamento: a câmera é a do jogo. */
  camera(c: THREE.PerspectiveCamera, dt: number): boolean {
    return this.daTarde.camera(c, dt) || this.encrenca.camera(c, dt) || this.historia.camera(c, dt);
  }
  /** Quem treina corre mais; quem foge sem fôlego corre menos. */
  get folego(): number {
    return this.daTarde.folego * this.encrenca.passo;
  }
  get agora(): Agora {
    return agora(this.ctx.clock.weekday, this.ctx.clock.minuteOfDay);
  }
  diz(quem: string, t: string, s = 5): void {
    this.ctx.hud.toast(`${quem}: "${t}"`, s);
  }
  som(s: Parameters<CtxServico['audio']['oneShot']>[0]): void {
    this.ctx.audio.oneShot(s, this.ctx.player.position);
  }
  abreMouse(): void {
    this.prendeu ||= this.o.input.pointerLocked;
    if (document.pointerLockElement) document.exitPointerLock();
  }
  fechaMouse(): void {
    if (this.prendeu && !this.o.touch && !this.escolhendo) this.o.input.lockPointer(this.o.canvas);
    this.prendeu = false;
  }

  // ------------------------------------------------------------------ entrar e sair do prédio

  /** O prédio acabou de ser mobiliado: põe os pontos de usar. */
  montou(p: Planta): void {
    const m = mobiliaDe(p)!;
    const t = new Turma(p, m, (f) => this.comColega(f), () => this.lugar);
    this.turmas.set(p, t);
    const antes = p.predio!.descarta.bind(p.predio);
    p.predio!.descarta = () => (t.descarta(), antes());
    p.ponto('Quadro de horários', 4.95, 1.5, -6.6, 1.6, () => (this.escolhendo ? [] : [{ label: this.matriculado ? 'Ver horário e boletim' : 'Ver o horário', run: () => this.abreCaderneta() }]));
    const [bx, bz] = VAGA_DO_ONIBUS;
    const onde = p.em(bx, 1.4, bz);
    this.vagas.set(p, this.ctx.b.physics.addStaticBox([2.2, 2.8, 7.3], [onde.x, onde.y, onde.z]));
    p.ponto('Ônibus escolar', bx + 1.5, 1.2, bz - 2.7, 2, () => this.onibus?.noPatioFaz() ?? []);
    p.ponto('Merenda', -3.6, 1, -36.9, 2.2, () => this.naMerenda());
    this.encrenca.montou(p, m);
    this.historia.montou(p);
  }

  entrou(p: Planta): void {
    if (p.s.id !== LICEU) return;
    this.p = p;
    this.m = mobiliaDe(p);
    this.turma = this.turmas.get(p)!;
    p.raiz.add(this.seta.grupo);
    const { clock, player } = this.ctx;
    this.turma.rotina(this.agora, clock.weekday, clock.minuteOfDay, true);
    if (this.matriculado) {
      this.roupa = player.look.outfit;
      player.look.setOutfit(FARDA);
      if (!this.aula) this.ensina();
    }
    this.expulso = !this.encrenca.entrou();
  }
  /** Está suspenso: entrou, volta. */
  private expulso = false;

  saiu(): void {
    this.ctx.clock.ritmo = 1;
    if (!this.p) return;
    this.daTarde.para();
    this.encrenca.para();
    this.historia.para();
    this.p = this.m = this.turma = null;
    this.licao?.larga();
    this.licao = null;
    this.largaBandeja();
    this.seta.some();
    this.faixa.mostra(null);
    if (this.roupa) this.ctx.player.look.setOutfit(this.roupa);
    this.roupa = null;
    this.respondendo = null;
    this.lousa.fecha();
  }

  /** O prédio em que o jogador está agora. */
  get planta(): Planta | null {
    return this.p;
  }
  /** Tem ônibus parado no pátio da frente: ele fica sólido. */
  vaga(tem: boolean): void {
    const c = this.p && this.vagas.get(this.p);
    if (c && c.isEnabled() !== tem) c.setEnabled(tem);
  }
  /** Desceu do ônibus às 8:00, com a turma dele em volta. */
  chegouDeOnibus(): void {
    const { turma } = this;
    if (!turma) return;
    this.toque = 'cedo|0';
    let k = 0;
    for (const id of ['dudu', 'rita', 'livia', 'wesley', 'jessica']) {
      const f = turma.gente.get(id);
      if (!f) continue;
      const [x, z] = VAGA_DO_ONIBUS;
      f.surge(x + 2 + (k % 2) * 0.9, z - 1.4 + k * 0.9, 1 + k * 0.7);
      k++;
    }
    this.historia.noOnibus();
  }

  /** Sair no meio da aula: o inspetor avisa antes. */
  podeSair(): boolean {
    const { fase } = this.agora;
    if (!this.p || !this.matriculado || this.sairT > 0 || !['chamada', 'aula', 'intervalo'].includes(fase)) return true;
    this.sairT = 6;
    this.diz('Seu Osvaldo', 'Epa! Ainda tem aula. Se sair, leva falta nas que perder. Use a porta de novo para confirmar.', 5);
    return false;
  }

  /** O lugar onde o jogador está sentado agora. */
  get lugar(): Lugar | null {
    const a = this.ctx.player.anchor;
    if (!a || a.kind !== 'sit' || !this.m) return null;
    for (const l of Object.values(this.m.lugares)) for (const q of l) if (q.pos === a.pos) return q;
    return null;
  }
  get ala(): Id | null {
    if (!this.p) return null;
    const q = this.ctx.player.position;
    return alaEm(q.x - this.p.origem.x, q.z - this.p.origem.z);
  }

  // ------------------------------------------------------------------ matrícula

  /** O que Dona Lúcia oferece no balcão da secretaria. */
  secretaria(): Action[] {
    if (this.escolhendo) return [];
    return [this.matriculado ? { label: 'Ver horário e boletim', run: () => this.abreCaderneta() } : { label: 'Fazer a matrícula (de graça)', run: () => this.matricula() }];
  }

  private matricula(): void {
    this.abreMouse();
    this.placar.abre(
      {
        titulo: 'MATRÍCULA NO LICEU',
        estrelas: null,
        fala: 'Dona Lúcia: "Dezoito anos e querendo terminar os estudos? Muito bem! Tem vaga no terceiro ano. A farda e a merenda são de graça."',
        linhas: [
          ['Aulas', 'Segunda a sexta, das 8:05 às 12:00: seis aulas de 35 minutos'],
          ['Almoço', 'Das 12:00 às 14:00, na cantina'],
          ['À tarde', 'Das 14:05 às 16:00: esporte ou clube, você escolhe'],
          ['Ajuda por dia', `${brl(POR_AULA)} por aula. Com as seis e uma atividade à tarde, ${brl(POR_AULA * 6 + COMPLETO)} no dia`],
          ['Ônibus escolar', 'De graça: passa na frente da sua casa às 7:55 e chega às 8:00'],
          ['Se faltar', 'Fica marcado na caderneta'],
        ],
        botao: 'Fazer a matrícula',
      },
      () => {
        this.fechaMouse();
        const { clock, player } = this.ctx;
        this.matriculado = true;
        this.desde = this.visto = Math.ceil(clock.minutes);
        this.viraODia();
        this.roupa = player.look.outfit;
        player.look.setOutfit(FARDA);
        this.som('estrela');
        this.ensina();
        if (!this.licao) this.diz('Dona Lúcia', 'Matrícula feita! Chega amanhã antes das 8, que o sino não espera.', 7);
      },
    );
  }

  abreCaderneta(): void {
    if (this.escolhendo || this.ctx.escolha.isOpen) return;
    const { clock } = this.ctx;
    this.abreMouse();
    this.naAula.viu = true;
    this.caderneta.abre(
      { dia: clock.weekday, minuto: clock.minuteOfDay, hoje: this.dia === clock.day ? this.hoje : Array(6).fill(null), tarde: this.tarde, notas: this.notas, atividades: this.atividades, diasCompletos: this.diasCompletos, niveis: Object.fromEntries(ATVS.map((a) => [a, this.daTarde.nomeDoNivel(a)])) as Record<Atividade, string>, partes: [this.daTarde.time, this.daTarde.clube], grupos: this.encrenca.ficha, historia: this.historia.ficha },
      () => this.fechaMouse(),
    );
  }

  /** Primeiro dia: um passo de cada vez, com a seta mostrando o caminho. */
  private ensina(): void {
    const a = this.agora;
    if (!['cedo', 'chamada', 'aula', 'intervalo'].includes(a.fase) || (a.fase === 'aula' && a.n === 5)) return;
    this.naAula = { viu: false, sentou: false, respondeu: false, trocou: false };
    const { touch } = this.o;
    const usa = touch ? 'toque no botão' : 'aperte E';
    const na = () => this.sala;
    let primeira = -1;
    const passos: Passo[] = [
      { titulo: 'Veja o seu horário', texto: `O quadro fica na parede do fundo da entrada. Siga a seta e ${usa} para abrir. Depois é só tocar na faixa do alto da tela${touch ? '' : ' (ou apertar H)'}.`, alvo: () => this.chao(4.95, -5.9), feito: () => this.naAula.viu && !this.caderneta.aberta },
      { titulo: 'Vá para a sala da aula', texto: () => { const q = na(); return q ? `${MATERIAS[q.m].nome} é ${q.sala === 'lab' ? 'no Laboratório' : `na ${nomeDaSala(q.sala)}`}. Siga as setas do chão: o nome fica em cima de cada porta.` : 'Siga as setas do chão até a sala.'; }, alvo: () => this.alvoDaSala(), feito: () => !!na() && this.ala === na()!.sala },
      { titulo: 'Escolha uma carteira e sente', texto: `Pode ser qualquer carteira vazia. Chegue perto e ${usa}. Depois que o sino toca, você tem ${TOLERANCIA} minutos para sentar sem levar atraso.`, alvo: () => this.alvoDaSala(), feito: () => !!na() && this.lugar?.ala === na()!.sala },
      { titulo: 'Espere a chamada', texto: 'O sino toca, o professor faz a chamada e a sua presença fica marcada na caderneta. Fique sentado!', feito: () => { const q = na(); return !!q && !!this.hoje[q.n]; } },
      { titulo: 'Preste atenção na aula', texto: `Sentado, ${touch ? 'toque em' : 'aperte E em'} "Prestar atenção". O professor explica a matéria na lousa e depois vem uma brincadeira de três rodadas: cada acerto vale nota.`, comeca: () => void (primeira = na()?.n ?? this.agora.n), feito: () => this.naAula.respondeu || this.agora.n !== primeira },
      { titulo: 'Toque do sino, troca de sala', texto: 'São 5 minutos até a próxima aula. A seta mostra a sala nova. No intervalo o relógio anda devagar, para dar tempo.', alvo: () => (this.agora.fase === 'intervalo' ? this.alvoDaSala() : null), feito: () => this.naAula.trocou },
      { titulo: 'Pronto, é assim o dia todo!', texto: `Às 12:00 tem almoço na cantina. Às 14:05 escolha um esporte ou um clube. Cada aula paga ${brl(POR_AULA)}, e o dia completo paga ${brl(POR_AULA * 6 + COMPLETO)}.`, comeca: () => void (this.avisouT = 9), feito: () => this.avisouT <= 0 },
    ];
    this.licao = new Licao(passos, this.cartao, (pulou) => {
      this.licao = null;
      this.aula = true;
      this.seta.aponta(null);
      if (pulou) this.ctx.hud.toast('A faixa no alto da tela mostra a próxima aula, e a seta leva até a sala.', 6);
    });
  }

  // ------------------------------------------------------------------ aula

  /** A aula de agora, ou a próxima que ainda não foi marcada. */
  private get sala(): { n: number; m: Materia; sala: Id } | null {
    const a = this.agora;
    if (!['cedo', 'chamada', 'aula', 'intervalo'].includes(a.fase)) return null;
    const m = GRADE[this.ctx.clock.weekday][a.n];
    return { n: a.n, m, sala: MATERIAS[m].sala };
  }
  /** A sala em que o jogador devia estar, e se já respondeu a chamada. */
  get salaDeAgora(): Id | null {
    return this.sala?.sala ?? null;
  }
  get presente(): boolean {
    const q = this.sala;
    return !!q && !!this.hoje[q.n];
  }
  /** Do lado de dentro da porta da sala. */
  portaDaSala(ala: Id): { x: number; z: number } {
    const q = PASSAGENS.find((k) => k.b === ala)!;
    const m = (q.a0 + q.a1) / 2;
    return q.eixo === 'x' ? { x: q.p + (q.p > 0 ? 0.8 : -0.8), z: m } : { x: m, z: q.p + 0.8 };
  }
  private chao(x: number, z: number, alto = 2.1): { pos: THREE.Vector3; alto: number } {
    return { pos: this.p!.em(x, 0, z), alto };
  }
  /** A carteira vazia mais fácil de chegar. */
  private alvoDaSala(): { pos: THREE.Vector3; alto: number } | null {
    const q = this.sala;
    if (!q || !this.p) return null;
    const j = this.jogador;
    const l = this.m!.lugares[q.sala].filter((s) => !s.quem).sort((a, b) => Math.hypot(a.x - j.x, a.z - j.z) - Math.hypot(b.x - j.x, b.z - j.z))[0];
    return l ? this.chao(l.x, l.z, 1.9) : null;
  }
  private get jogador(): { x: number; z: number } {
    const q = this.ctx.player.position;
    return { x: q.x - this.p!.origem.x, z: q.z - this.p!.origem.z };
  }

  /** O que dá para fazer sentado neste lugar. */
  sentado(l: Lugar): Action[] {
    if (ocupado() || !this.matriculado || this.ctx.escolha.isOpen) return [];
    const a = this.agora;
    const min = this.ctx.clock.minuteOfDay;
    if (l.ala === 'cantina' && this.naMao) return [{ label: 'Comer a merenda', run: () => this.come() }];
    const q = this.sala;
    if (q && l.ala === q.sala) {
      if (a.fase === 'aula' && this.hoje[q.n]) return [...(this.perguntou ? [] : [{ label: 'Prestar atenção', run: () => this.passaAte(a.de + PERGUNTA, `Aula de ${MATERIAS[q.m].nome}...`) }]), ...this.encrenca.naCarteira(l.ala)];
      return [];
    }
    if (SALAS_DE_AULA.includes(l.ala) && a.fase === 'aula') return [{ label: 'Esta não é a sua sala', run: () => this.ctx.hud.toast(q ? `Agora é ${MATERIAS[q.m].nome}: ${nomeDaSala(q.sala)}.` : 'Agora não tem aula aqui.', 4) }];
    if (a.fase === 'cedo' || a.fase === 'almoco') {
      const ate = a.fase === 'cedo' ? a.ate - 3 : a.ate - 1;
      if (ate - min > 4) return [{ label: `Esperar até ${hora(ate)}`, run: () => this.passaAte(ate, 'Descansando um pouco...') }];
    }
    return [];
  }

  /** Pula para um minuto do dia, com a tela escura. */
  passaAte(minuto: number, texto: string, depois?: () => void): void {
    if (ocupado()) return;
    ocupa();
    this.ctx.hud.fade(texto, () => {
      const { clock } = this.ctx;
      const falta = minuto - clock.minuteOfDay;
      if (falta > 0) clock.advance(falta);
      depois?.();
      this.confere();
      this.turma?.rotina(this.agora, clock.weekday, clock.minuteOfDay, true);
    }, 700);
  }

  /** Meia-noite: folha nova na caderneta. */
  private viraODia(): void {
    this.dia = this.ctx.clock.day;
    this.hoje = Array(6).fill(null);
    this.tarde = [null, null, null];
    this.comeu = this.perguntou = false;
    this.falouCom.clear();
  }

  /** Marca falta em toda aula que acabou sem o jogador, mesmo que o tempo tenha pulado. */
  private confere(): void {
    if (!this.matriculado) return;
    const agoraMin = this.ctx.clock.minutes;
    if (agoraMin < this.visto) this.visto = agoraMin;
    // (depois de muitos dias dormindo ou longe, conta só a última semana)
    let d = Math.max(Math.floor(this.visto / 1440), Math.floor(agoraMin / 1440) - 7);
    for (; d <= Math.floor(agoraMin / 1440); d++) {
      const semana = (1 + d) % 7;
      if (semana >= 1 && semana <= 5) {
        for (let i = 0; i < 6; i++) {
          const fim = d * 1440 + MANHA[i][1];
          if (fim <= this.visto || fim > agoraMin || fim - 35 < this.desde) continue;
          const nota = this.notas[GRADE[semana][i]];
          const tinha = d === this.dia ? this.hoje[i] : null;
          if (tinha && this.perguntou) this.perguntou = false;
          else {
            // faltou, ou levantou antes da lição
            if (tinha === 'p') nota.presencas--;
            else if (tinha === 'a') nota.atrasos--;
            nota.faltas++;
            this.perguntou = false;
            if (d === this.ctx.clock.day) {
              if (d !== this.dia) this.viraODia();
              this.hoje[i] = 'f';
              if (this.p) this.ctx.hud.toast(tinha ? 'Você saiu antes da lição: ficou com falta.' : `Falta em ${MATERIAS[GRADE[semana][i]].nome}.`, 4);
            }
          }
        }
        const saida = d * 1440 + TARDE[2][1];
        const foi = this.hoje.filter((q) => q === 'p' || q === 'a').length;
        if (saida > this.visto && saida <= agoraMin && d === this.dia && foi) {
          const completo = foi === 6 && this.tarde.some(Boolean);
          const ganhou = foi * POR_AULA + (completo ? COMPLETO : 0);
          if (completo) this.diasCompletos++;
          this.ctx.wallet.earn(ganhou);
          this.som(completo ? 'estrela' : 'moeda');
          this.ctx.hud.toast(completo ? `Dia completo de estudo! Ajuda de hoje: ${brl(ganhou)}.` : `Ajuda de hoje pelos estudos: ${brl(ganhou)} (${foi} ${foi > 1 ? 'aulas' : 'aula'}). Dia completo paga ${brl(POR_AULA * 6 + COMPLETO)}.`, 7);
        }
      }
    }
    if (this.dia !== this.ctx.clock.day) this.viraODia();
    this.visto = agoraMin;
  }

  /** Sentou na sala certa com a aula valendo: o professor marca. */
  private chamada(): void {
    const a = this.agora;
    const q = this.sala;
    if (!q || a.fase !== 'aula' || this.hoje[q.n] || this.lugar?.ala !== q.sala) return;
    const minuto = this.ctx.clock.minuteOfDay - a.de;
    if (minuto > 30) return;
    const atraso = minuto > TOLERANCIA;
    this.hoje[q.n] = atraso ? 'a' : 'p';
    this.perguntou = false;
    this.notas[q.m][atraso ? 'atrasos' : 'presencas']++;
    this.som(atraso ? 'erro' : 'bip');
    const { prof } = MATERIAS[q.m];
    this.diz(prof, atraso ? 'Isso são horas? Vai ficar com atraso. Senta e presta atenção!' : sorteia([`Aluno novo? — Presente! — Muito bem. Hoje é ${MATERIAS[q.m].nome}.`, 'Chamada! — Presente! — Abram o caderno.', 'Todo mundo aqui? — Presente! — Então vamos começar.']), 5);
  }

  /** O professor explica na lousa e a turma joga três rodadas: cada acerto vale nota. */
  private daAula(): void {
    const q = this.sala;
    if (!q) return;
    this.perguntou = true;
    const licoes = AULAS[q.m];
    // (cada dia de aula traz outra lição, a partir da que já foi vista)
    const licao = licoes[(this.notas[q.m].presencas + this.notas[q.m].atrasos + licoes.length - 1) % licoes.length];
    this.respondendo = { n: q.n, m: q.m };
    const { prof, cor, nome } = MATERIAS[q.m];
    this.som('bip');
    this.abreMouse();
    this.lousa.aula({ materia: nome, prof, cor, licao }, (acertos) => this.acabouAula(acertos));
  }
  private acabouAula(certos: number): void {
    const q = this.respondendo;
    if (!q) return;
    const acertos = this.encrenca.cola3(certos);
    if (acertos === 3) this.encrenca.conta('aula3');
    this.respondendo = null;
    this.fechaMouse();
    const n = this.notas[q.m];
    n.feitas += 3;
    n.certas += acertos;
    this.naAula.respondeu = true;
    const { prof, nome } = MATERIAS[q.m];
    this.diz(prof, [`Não desanime. Na próxima aula de ${nome} a gente tenta outra vez.`, 'Valeu o esforço. Reveja o caderno em casa!', 'Muito bem! Quase tudo certo.', sorteia(['Três de três! Estudou, hein?', 'Perfeito! Vou mostrar seu caderno para a turma.', 'Assim você se forma com honra!'])][acertos], 5);
    this.ctx.needs?.add('diversao', [0, 3, 6, 10][acertos]);
  }

  // ------------------------------------------------------------------ merenda

  private naMerenda(): Action[] {
    if (ocupado()) return [];
    const { fase } = this.agora;
    if (!this.matriculado) return [{ label: 'Pedir merenda', run: () => this.diz('Dona Neide', 'A merenda é dos alunos, meu bem. Faz a matrícula com a Lúcia, lá na entrada!') }];
    if (fase !== 'almoco') return [{ label: 'Pedir merenda', run: () => this.diz('Dona Neide', 'O almoço sai ao meio-dia, viu? Agora tá no fogo.') }];
    if (this.naMao) return [];
    if (this.comeu) return [{ label: 'Pedir para repetir', run: () => this.diz('Dona Neide', 'Tu já comeu, danado! Amanhã tem mais.') }];
    return [{ label: 'Pegar a merenda (de graça)', run: () => {
      const { player } = this.ctx;
      this.naMao = new THREE.Mesh(bandeja(), LOUCA);
      this.naMao.position.set(0, 1.0, 0.4);
      player.look.group.add(this.naMao);
      player.carregando = true;
      this.som('click');
      this.diz('Dona Neide', sorteia(['Capricho pra tu crescer mais um pouquinho!', 'Hoje tá uma delícia. Senta e come direitinho.', 'Cuidado com a bandeja!']), 4);
    } }];
  }
  private largaBandeja(): void {
    if (!this.naMao) return;
    this.naMao.removeFromParent();
    this.naMao.geometry.dispose();
    this.naMao = null;
    this.ctx.player.carregando = false;
  }
  private come(): void {
    this.passaAte(Math.min(839, this.ctx.clock.minuteOfDay + 20), 'Almoçando...', () => {
      this.largaBandeja();
      this.comeu = true;
      const { needs } = this.ctx;
      needs?.add('fome', 60);
      needs?.add('sede', 35);
      needs?.add('diversao', 6);
      this.ctx.hud.toast('Barriga cheia! Dá para conversar com o pessoal até as 14:00.', 5);
    });
  }

  // ------------------------------------------------------------------ esportes, clubes e conversa

  private comMestre(a: Atividade, f: Figura): Action[] {
    const g = this.agora;
    if (ocupado() || (g.fase !== 'atividade' && g.fase !== 'troca')) return [];
    const diz = (t: string) => () => this.diz(f.g.nome, t);
    if (!this.matriculado) return [{ label: 'Participar', run: diz('Só com a matrícula feita. Fala com a Lúcia, na entrada!') }];
    if (this.tarde[g.n]) return [{ label: 'Participar', run: diz('Por agora já deu. A próxima começa depois do sino!') }];
    if (g.fase === 'atividade' && this.ctx.clock.minuteOfDay - g.de > 20) return [{ label: 'Participar', run: diz(g.n < 2 ? 'Já estamos quase acabando. Volta na próxima, depois do sino.' : 'Por hoje acabou. Amanhã tem mais!') }];
    return this.daTarde.acoes(a, f);
  }

  conhece(id: string): void {
    if (this.falouCom.has(id)) return;
    this.falouCom.add(id);
    this.amizade[id] = Math.min(999, (this.amizade[id] ?? 0) + 1);
  }

  private comColega(f: Figura): Action[] {
    if (ocupado()) return [];
    const { g } = f;
    if (!g.turma) {
      // de tarde, quem cuida da quadra, da piscina ou do clube chama para participar
      const a = ATVS.find((q) => MESTRES[q] === g.id);
      const chama = a ? this.comMestre(a, f) : [];
      if (chama.length) return chama;
      const fala = FALA_DE[g.id];
      return [{ label: 'Conversar', run: () => (f.conversa(), this.diz(g.nome, sorteia(fala ?? FALA_DE.professor))) }];
    }
    const { fase } = this.agora;
    if (fase === 'aula') return [{ label: 'Cochichar', run: () => (f.conversa(), this.diz(g.nome, sorteia(['Psiu! O professor tá olhando.', 'Depois eu te conto!', 'Tu entendeu essa parte?']), 3)) }];
    const h = this.historia.acoesCom(f);
    return [...(h.antes ? h.l : []), { label: 'Conversar', run: () => {
      this.ctx.hud.toast(`${g.nome}: "${this.turma!.fala(f, this.agora)}"`, 5);
      if (!this.falouCom.has(g.id)) this.ctx.needs?.add('diversao', 3);
      this.conhece(g.id);
      this.encrenca.conversou(g.id);
    } }, ...(g.id === 'tonhao' && this.ctx.amizade?.conhece('tonhao') ? [{ label: 'Trocar uma ideia', run: () => this.ctx.amizade!.menu('tonhao', () => this.diz('Tonhão', sorteia(['Dormi três horas hoje. Tá bom demais.', 'Frações eu entendi. Agora me explica vírgula.', 'Meu pai mandou um abraço pra ti.', 'Se alguém mexer contigo, tu me fala.']), 5)) }] : []), ...(h.antes ? [] : h.l), ...this.encrenca.acoesCom(f)];
  }

  // ------------------------------------------------------------------ a cada quadro

  /** Lembrete fora da escola. */
  avisos(): Aviso[] {
    const { clock } = this.ctx;
    const m = clock.minuteOfDay;
    if (!this.matriculado || this.p || clock.weekday < 1 || clock.weekday > 5 || m < 360 || m >= 720) return [];
    const i = MANHA.findIndex(([, b]) => m < b);
    return i < 0 ? [] : [{ texto: i || m >= MANHA[0][0] ? `Aula no Liceu agora: ${MATERIAS[GRADE[clock.weekday][i]].nome}` : m >= 480 ? 'Aula no Liceu às 8:05' : 'Ônibus escolar às 7:55, na frente de casa', grave: m >= MANHA[0][0] }];
  }

  private naFaixa(a: Agora): NaFaixa {
    const min = this.ctx.clock.minuteOfDay;
    const falta = Math.max(0, Math.ceil(a.ate - min));
    const f = (min - a.de) / Math.max(1, a.ate - a.de);
    const q = this.sala;
    const x = (titulo: string, tarefa: string, icone: Icone, urgente = false, resta = `${falta} min`): NaFaixa => ({ titulo, resta, f, tarefa, icone, urgente, alerta: Math.ceil(this.encrenca.nivel) });
    if (q) {
      const nome = `${q.n + 1}ª aula · ${MATERIAS[q.m].nome}`;
      const onde = nomeDaSala(q.sala);
      const la = this.lugar?.ala === q.sala;
      if (a.fase === 'aula') {
        if (this.hoje[q.n] === 'f') return x(nome, 'Ficou com falta nesta aula', 'relogio');
        if (!this.hoje[q.n]) return x(nome, min - a.de > 30 ? 'Perdeu esta aula: espere a próxima' : `Corre para ${q.sala === 'lab' ? 'o' : 'a'} ${onde} e sente!`, 'sentar', true);
        return x(nome, !la ? 'Volte para a carteira!' : this.perguntou ? 'Esperando o sino tocar...' : 'O professor já vai para a lousa', 'olhar', !la && !this.perguntou);
      }
      return x(nome, la ? 'Espere o sino e a chamada' : `Vá para ${q.sala === 'lab' ? 'o' : 'a'} ${onde} e sente`, la ? 'relogio' : 'sentar', !la && falta <= 2, `em ${falta + (a.fase === 'cedo' ? 5 : 0)} min`);
    }
    const h = this.historia.recado;
    if (h && !(a.fase === 'almoco' && this.encrenca.chamaNaCantina)) return x(h[0], h[1], 'gente');
    if (a.fase === 'almoco') return this.encrenca.chamaNaCantina ? x('Confusão na cantina', 'O Tonhão está mexendo com a Rita', 'gente', true) : x('Almoço na cantina', this.naMao ? 'Sente num banco para comer' : this.comeu ? 'Tempo livre: converse com o pessoal' : 'Pegue a merenda no balcão', 'comer');
    if (a.fase === 'atividade' || a.fase === 'troca') {
      const feito = this.tarde[a.n];
      return x(a.fase === 'troca' ? 'Esportes e clubes' : `${a.n + 1}ª atividade da tarde`, feito ? `${ATIVIDADES[feito].nome}: feito!` : 'Escolha: quadra, piscina, luta, biblioteca ou laboratório', 'jogar', false, a.fase === 'troca' ? `em ${falta} min` : `${falta} min`);
    }
    return x('Fim das aulas', 'Até amanhã! A escola fecha às 17:00', 'sair');
  }

  update(dt: number, camera: THREE.Camera): void {
    const { input } = this.o;
    const { clock, player } = this.ctx;
    if (this.placar.aberto && (input.apertou('Enter') || input.apertou('Space') || input.apertou('KeyE'))) this.placar.tecla();
    if (this.caderneta.aberta && (input.apertou('Escape') || input.apertou('Enter') || input.apertou('KeyH') || input.apertou('KeyE'))) this.caderneta.tecla();
    this.lousa.update(Math.min(0.05, dt));
    this.confere();
    if (this.matriculado && !this.p && clock.weekday >= 1 && clock.weekday <= 5 && clock.minuteOfDay >= 420 && clock.minuteOfDay < 470 && this.lembrou !== clock.day) {
      this.lembrou = clock.day;
      this.ctx.hud.toast('Hoje tem aula: o ônibus escolar passa na frente da sua casa às 7:55.', 7);
    }
    const { p, turma } = this;
    // (o relógio espera a brincadeira da aula)
    const espera = !!this.respondendo || this.daTarde.jogando || this.encrenca.jogando || this.historia.jogando || (!!this.p && this.placar.aberto);
    clock.ritmo = espera ? 0 : 1;
    this.historia.update(dt);
    if (!p || !turma) return;
    const a = this.agora;
    this.sairT -= dt;
    this.avisouT -= dt;
    // o sino
    const toque = `${a.fase}|${a.n}`;
    if (toque !== this.toque) {
      if (this.toque && a.fase !== 'fora') this.som('sirene');
      if (this.toque && a.fase === 'intervalo') {
        this.naAula.trocou = true;
        const q = this.sala!;
        if (this.matriculado) this.ctx.hud.toast(`Bateu o sino! Próxima aula: ${MATERIAS[q.m].nome}, ${nomeDaSala(q.sala)}.`, 5);
      } else if (this.toque && this.matriculado && a.fase === 'almoco') this.ctx.hud.toast('Bateu o sino: hora do almoço!', 5);
      else if (this.toque && this.matriculado && a.fase === 'troca' && !a.n) this.ctx.hud.toast('Bateu o sino: escolha um esporte ou um clube.', 5);
      this.toque = toque;
    }
    turma.pressa = a.fase === 'chamada' || a.fase === 'intervalo' || a.fase === 'troca';
    turma.mudou = this.daTarde.mudou;
    turma.marcados = this.historia.marcados;
    if (this.expulso && !ocupado()) {
      this.expulso = false;
      return this.ctx.sair?.('Suspenso: hoje o portão não abre para você.');
    }
    if (!this.daTarde.partida && !this.encrenca.partida) turma.rotina(a, clock.weekday, clock.minuteOfDay, false);
    turma.update(dt, this.jogador);
    this.daTarde.update(dt);
    this.encrenca.update(dt, a);
    if (!this.p) return;
    if (this.daTarde.partida || this.encrenca.partida || this.historia.jogando) return;
    if (dt <= 0) return;
    if (this.matriculado) {
      this.chamada();
      const l = this.lugar;
      const q = this.sala;
      const naSala = !!q && l?.ala === q.sala;
      // devagar para dar tempo de trocar de sala; depressa para quem já está pronto
      if (espera) clock.ritmo = 0;
      else if (this.encrenca.fugindo) clock.ritmo = DEVAGAR;
      else if (turma.pressa) clock.ritmo = naSala ? 1.5 : DEVAGAR;
      else if (a.fase === 'aula' && naSala && this.perguntou) clock.ritmo = 6;
      if (q && a.fase === 'aula' && naSala && this.hoje[q.n] && !this.perguntou && clock.minuteOfDay - a.de >= PERGUNTA && !ocupado() && !this.escolhendo && !this.ctx.escolha.isOpen) this.daAula();
      if (input.apertou('KeyH') && !this.escolhendo) this.abreCaderneta();
      if (this.licao && input.apertou('KeyP')) this.licao.pula();
      this.licao?.update();
    }
    this.faixa.mostra(this.matriculado && a.fase !== 'fora' ? this.naFaixa(a) : null);
    this.aponta(dt, a);
    this.seta.update(dt, camera);
    if (this.naMao && player.anchor) this.naMao.position.set(0, 0.8, 0.5);
    else this.naMao?.position.set(0, 1.0, 0.4);
  }

  private aponta(dt: number, a: Agora): void {
    if ((this.rotaT -= dt) > 0) return;
    this.rotaT = this.encrenca.fugindo ? 0.5 : 0.9;
    const { encrenca } = this;
    if (!this.matriculado && !encrenca.fugindo) return this.seta.aponta(null);
    const q = this.sala;
    let alvo: { pos: THREE.Vector3; alto?: number } | null = null;
    const vai = encrenca.fugindo ? encrenca.abrigo : (encrenca.chamaNaCantina ?? (this.licao ? null : ['cedo', 'almoco', 'saida', 'troca'].includes(a.fase) ? encrenca.parede : null));
    const historia = this.historia.alvo(this.jogador);
    if (vai || encrenca.fugindo) alvo = vai && this.chao(vai.x, vai.z, 1.9);
    else if (this.licao) alvo = this.licao.passo?.alvo?.() ?? null;
    else if (q && a.fase !== 'cedo' && !this.hoje[q.n]) alvo = this.alvoDaSala();
    else if (historia) alvo = this.chao(historia.x, historia.z);
    else if (a.fase === 'almoco' && !this.comeu && !this.naMao) alvo = this.chao(-3.6, -36.7);
    if (!alvo || this.lugar) return this.seta.aponta(null);
    const o = this.p!.origem;
    const rota = [this.jogador, ...this.turma!.rede.caminho(this.jogador, { x: alvo.pos.x - o.x, z: alvo.pos.z - o.z })];
    this.seta.aponta(alvo.pos, alvo.alto, rota.map((r) => new THREE.Vector3(o.x + r.x, o.y, o.z + r.z)));
  }
}

const FALA_DE: Record<string, string[]> = {
  professor: ['Já fez a tarefa de hoje?', 'Café de sala de professor é o combustível da escola.', 'Qualquer dúvida, me procura depois da aula.', 'Tenho trinta provas para corrigir...'],
  marta: ['Aqui eu conheço cada aluno pelo nome. E pela bagunça também.', 'Boa nota abre porta, viu?', 'Quer resolver alguma coisa? Bate na porta e entra.'],
  osvaldo: ['Tô de olho, hein!', 'Correr no corredor, não!', 'Vinte anos de Liceu. Já vi de tudo.'],
  neide: ['Comida feita com carinho.', 'Baião bom é o de panela grande.'],
  celia: ['Fala baixinho, meu bem.', 'Já leu O Quinze? É daqui do Ceará!', 'O Clube do Livro é toda tarde, ali nos pufes.'],
  valdir: ['Alongou? Então bora!', 'Na quadra todo mundo joga.'],
  lena: ['Sem touca não entra, hein?', 'Quem nada não se cansa na ladeira!'],
  bezerra: ['Respeito primeiro, golpe depois.', 'Tatame não é lugar de briga.'],
};
