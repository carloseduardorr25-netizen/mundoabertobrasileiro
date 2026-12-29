import * as THREE from 'three';
import { dados as objetoDe, inteiro, lista, type Dados } from '../core/Salvo';
import { brl } from '../economy/Wallet';
import type { Action } from '../interaction/Interaction';
import type { TelaDoEsporte } from '../ui/Esporte';
import { TelaDaFuga } from '../ui/Escola';
import { ocupa, ocupado, sorteia } from '../world/comercio/util';
import type { CtxServico, Planta } from '../world/servicos/Planta';
import { ALUNOS } from './elenco';
import type { Escola } from './Escola';
import type { Agora } from './horario';
import { MATERIAS, GRADE } from './horario';
import type { Folha } from './aulas';
import { GIZ, bolaDeGiz, escreve, risca, seta as setaDeGiz } from './lousa';
import { ALAS, alaEm, nomeDaSala, type Id } from './planta';
import type { Mobilia } from './liceu';
import type { Figura } from './Turma';
import { Atleta } from './esportes/Atleta';
import type { Resultado } from './esportes/Jogo';
import { Partida, type Montagem } from './esportes/Partida';
import { ARENA, Briga } from './encrenca/Briga';
import { Bolinha } from './encrenca/Bolinha';
import { Bronca, Castigo } from './encrenca/Castigo';
import { Trote } from './encrenca/Trote';
import { DADOS, EFEITO, GRUPOS, RITA, RITA_NOVA, VALE, nivelDoRespeito, type Grupo } from './encrenca/grupos';

type Pt = { x: number; z: number };
type Traquinagem = 'bolinha' | 'bomba' | 'trote' | 'sino' | 'muro' | 'briga' | 'fuga';
const BONS = ['bolinha', 'bomba', 'trote', 'sino', 'muro', 'briga', 'fuga'] as Traquinagem[];

/** Onde dá para sumir: a lata (só a cabeça para fora), a caçamba, o armário e a cabine. */
interface Esconderijo {
  tipo: 'lata' | 'cacamba' | 'armario' | 'cabine';
  x: number;
  z: number;
  /** De onde se entra e para onde se olha. */
  sai: Pt;
  ry: number;
}
const NOME_DO: Record<Esconderijo['tipo'], string> = { lata: 'Lata de lixo', cacamba: 'Caçamba', armario: 'Armário vazio', cabine: 'Cabine' };
const ENTRA_NO: Record<Esconderijo['tipo'], string> = { lata: 'Esconder na lata de lixo', cacamba: 'Esconder na caçamba', armario: 'Esconder no armário', cabine: 'Esconder na cabine' };
const ESCONDERIJOS: Esconderijo[] = [
  ...([[6.9, -61.3, 6.9, -60.0], [13.3, -58.9, 12.4, -58.9], [-13.4, -51.4, -12.5, -52.3], [7.4, -46.8, 7.4, -47.8], [6.2, -60.7, 5.4, -60.1], [-12.7, -51.5, -11.9, -51.9]] as const).map(([x, z, sx, sz]) => ({ tipo: 'lata' as const, x, z, sai: { x: sx, z: sz }, ry: Math.atan2(sx - x, sz - z) })),
  { tipo: 'cacamba', x: 11.6, z: -60.9, sai: { x: 11.6, z: -59.8 }, ry: 0 },
  { tipo: 'cacamba', x: 8.9, z: -60.9, sai: { x: 8.9, z: -59.8 }, ry: 0 },
  { tipo: 'cacamba', x: -11.6, z: -48.2, sai: { x: -11.6, z: -49.3 }, ry: Math.PI },
  { tipo: 'armario', x: -7.6, z: -7.33, sai: { x: -7.6, z: -8.15 }, ry: Math.PI },
  { tipo: 'armario', x: 7.6, z: -7.33, sai: { x: 7.6, z: -8.15 }, ry: Math.PI },
  { tipo: 'armario', x: -13.67, z: -14.3, sai: { x: -12.85, z: -14.3 }, ry: Math.PI / 2 },
  { tipo: 'armario', x: -13.67, z: -19.2, sai: { x: -12.85, z: -19.2 }, ry: Math.PI / 2 },
  { tipo: 'armario', x: 13.67, z: -11.8, sai: { x: 12.85, z: -11.8 }, ry: -Math.PI / 2 },
  { tipo: 'armario', x: 13.67, z: -22.6, sai: { x: 12.85, z: -22.6 }, ry: -Math.PI / 2 },
  ...[1, 3].map((i) => ({ tipo: 'cabine' as const, x: -22.3 + i * 1.15, z: -25.75, sai: { x: -22.3 + i * 1.15, z: -27.2 }, ry: Math.PI })),
];
/** Lixeiras que aguentam uma bombinha de fedor. */
const LIXEIRAS: [Id, number, number][] = [
  ...(['sala1', 'sala2', 'sala3'] as Id[]).map((id): [Id, number, number] => [id, (ALAS[id].r[0] + ALAS[id].r[2]) / 2 + 4, ALAS[id].r[1] + 1.9]),
  ['cantina', -8.4, -29.6], ['cantina', 8.4, -29.6], ['patio', -9.95, -10.8],
];
const CARTAZES: [number, number, number][] = [[-9.6, -28.88, 0], [13.88, -17.9, -Math.PI / 2], [-8.88, -33, Math.PI / 2], [-9.12, -36, -Math.PI / 2]];

/** Fuga: quem corre atrás, onde viu por último e há quanto tempo perdeu de vista. */
interface Caca {
  motivo: 'aula' | 'bagunca' | 'feminino';
  quem: { f: Figura; rota: Pt[]; t: number; alvo: Pt; v: number; anda: number }[];
  ultimo: Pt;
  sumiu: number;
  /** Ainda não viu quem foi: só procura. */
  suspeita: boolean;
  t: number;
  /** Ele viu o jogador entrar no esconderijo. */
  viuEntrar: boolean;
}
const CORRE = 4.7;
const FOGE = 13;

/** Aprontar e aguentar: traquinagens, fuga, esconderijos, castigos, brigas de cuecão e os cinco grupos. */
export class Encrenca {
  /** De 0 a 3: quanto a escola está de olho hoje. */
  nivel = 0;
  /** Quantas vezes já foi pego hoje, e em que dia. */
  pegos = 0;
  private dia = -1;
  /** Dia em que está suspenso. */
  suspenso = -1;
  bombas = 0;
  feitas = Object.fromEntries(BONS.map((b) => [b, 0])) as Record<Traquinagem, number>;
  brigas = { ganhou: 0, perdeu: 0 };
  respeito = Object.fromEntries(GRUPOS.map((g) => [g, 0])) as Record<Grupo, number>;
  /** A tarefa de cada grupo: qual é, se foi aceita e quanto falta. */
  tarefas = Object.fromEntries(GRUPOS.map((g) => [g, { n: 0, aceita: false, feito: 0 }])) as Record<Grupo, { n: number; aceita: boolean; feito: number }>;
  /** Rita: quantas vezes foi ajudada, que conversa já teve e o dia da última confusão. */
  rita = { ajudas: 0, cena: 0, dia: -1 };
  /** O que já teve explicação. */
  private viu = new Set<string>();
  /** Já aconteceu hoje: trote, sino, graça do Dudu, mãozinha do grêmio e do grupo de estudo... */
  private hoje = new Set<string>();
  private falou = new Set<string>();

  caca: Caca | null = null;
  escondido: Esconderijo | null = null;
  partida: Partida | null = null;
  private ocupada = false;
  private folego = 1;
  private cansado = false;
  private esfria = 0;
  private noBanheiro = 0;
  private fedor: { ala: Id; x: number; z: number; t: number; nuvem: THREE.Points } | null = null;
  private agito = 0;
  private cena: 'nada' | 'vem' | 'espera' | 'foi' = 'nada';
  private naTela = new TelaDaFuga();
  private cartazes: { m: THREE.Mesh; i: number }[] = [];
  private colados = new Set<number>();
  private paz = 0;

  constructor(
    private ctx: CtxServico,
    private e: Escola,
    private touch: boolean,
    private tela: TelaDoEsporte,
    private move: () => { x: number; y: number },
  ) {}

  // ------------------------------------------------------------------ guardar

  guarda(): Dados {
    return {
      nivel: Math.round(this.nivel * 100) / 100, pegos: this.pegos, dia: this.dia, suspenso: this.suspenso, bombas: this.bombas, feitas: { ...this.feitas }, brigas: { ...this.brigas },
      respeito: { ...this.respeito }, tarefas: structuredClone(this.tarefas), rita: { ...this.rita }, viu: [...this.viu], hoje: [...this.hoje], falou: [...this.falou], colados: [...this.colados],
    };
  }
  volta(d: Dados): void {
    this.para();
    this.nivel = typeof d.nivel === 'number' && d.nivel >= 0 ? Math.min(3, d.nivel) : 0;
    this.pegos = inteiro(d.pegos, 0, 0, 99);
    this.dia = inteiro(d.dia, -1, -1);
    this.suspenso = inteiro(d.suspenso, -1, -1);
    this.bombas = inteiro(d.bombas, 0, 0, 3);
    const [f, b, r, t, q] = [d.feitas, d.brigas, d.respeito, d.tarefas, d.rita].map(objetoDe);
    for (const k of BONS) this.feitas[k] = inteiro(f[k], 0, 0, 9999);
    this.brigas = { ganhou: inteiro(b.ganhou, 0, 0, 9999), perdeu: inteiro(b.perdeu, 0, 0, 9999) };
    for (const g of GRUPOS) {
      this.respeito[g] = inteiro(r[g], 0, -100, 100);
      const k = objetoDe(t[g]);
      const n = inteiro(k.n, 0, 0, DADOS[g].tarefas.length);
      this.tarefas[g] = { n, aceita: k.aceita === true && n < DADOS[g].tarefas.length, feito: inteiro(k.feito, 0, 0, 99) };
    }
    this.rita = { ajudas: inteiro(q.ajudas, 0, 0, 999), cena: inteiro(q.cena, 0, 0, RITA.length), dia: inteiro(q.dia, -1, -1) };
    const nomes = (v: unknown) => new Set(lista(v).filter((k): k is string => typeof k === 'string').slice(0, 60));
    this.viu = nomes(d.viu);
    this.hoje = nomes(d.hoje);
    this.falou = nomes(d.falou);
    this.colados = new Set(lista(d.colados).filter((k): k is number => typeof k === 'number' && k >= 0 && k < CARTAZES.length));
    this.visualDaRita();
  }

  // ------------------------------------------------------------------ para a escola

  /** Uma cena, uma explicação ou uma briga na tela: o relógio espera. */
  get jogando(): boolean {
    return !!this.partida || this.ocupada;
  }
  get fugindo(): boolean {
    return !!this.caca;
  }
  /** Sem fôlego na fuga, corre menos. */
  get passo(): number {
    return this.caca && this.cansado ? 0.62 : 1;
  }
  /** Um degrau de fama para cada tarefa: a caderneta mostra. */
  get ficha(): { nome: string; cor: string; nivel: string; f: number; tarefa: string }[] {
    return GRUPOS.map((g) => {
      const d = DADOS[g];
      const t = this.tarefas[g];
      const q = d.tarefas[t.n];
      const chefe = ALUNOS.find((k) => k.id === d.chefe)!.nome;
      return { nome: d.nome, cor: d.cor, nivel: nivelDoRespeito(this.respeito[g]), f: Math.max(0, this.respeito[g]) / 100, tarefa: this.respeito[g] >= VALE ? d.vantagem : t.aceita && q ? `${q.texto} (${Math.min(t.feito, q.vezes)} de ${q.vezes})` : q ? `Fale com ${chefe}` : 'Tudo feito' };
    });
  }

  montou(p: Planta, m0: Mobilia): void {
    for (const s of ESCONDERIJOS) p.ponto(NOME_DO[s.tipo], s.x + (s.sai.x - s.x) * 0.5, 1, s.z + (s.sai.z - s.z) * 0.5, 1.3, () => ((this.caca || this.nivel > 0 || s.tipo === 'lata') && !this.escondido && this.livre ? [{ label: ENTRA_NO[s.tipo], run: () => this.esconde(s) }] : []));
    for (const [ala, x, z] of LIXEIRAS) p.ponto('Lixeira', x, 0.6, z, 1.2, () => (this.livre && this.bombas && !this.fedor && this.e.matriculado ? [{ label: 'Soltar a bombinha de fedor', run: () => this.ensina('bomba', () => this.solta(ala, x, z)) }] : []));
    p.ponto('Armário do Tonhão', -13.4, 1.2, -12.8, 1.2, () => (this.livre && this.e.matriculado && !this.hoje.has('trote') && !this.caca ? [{ label: 'Aprontar no armário', run: () => this.trote() }] : []));
    p.ponto('Botão do sino', -3.42, 1.4, -6.6, 1.1, () => (this.livre && this.e.matriculado && !this.caca ? [{ label: 'Tocar o sino fora de hora', run: () => this.sino() }] : []));
    p.ponto('Muro dos fundos', 10.2, 1.2, -61.2, 1.5, () => (this.livre && this.e.matriculado ? [{ label: 'Pular o muro', run: () => this.muro() }] : []));
    this.cartazes = [];
    CARTAZES.forEach(([x, z, ry], i) => {
      p.ponto('Parede para o cartaz', x + Math.sin(ry) * 0.6, 1.5, z + Math.cos(ry) * 0.6, 1.4, () => (this.livre && this.fazendo('cartaz') && !this.colados.has(i) ? [{ label: 'Colar o cartaz', run: () => this.cola(i) }] : []));
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.2), CARTAZ());
      m.position.copy(p.em(x, 1.65, z)).add(new THREE.Vector3(Math.sin(ry) * 0.03, 0, Math.cos(ry) * 0.03));
      m.rotation.set(0, ry, i === 2 ? 0.12 : 0);
      p.raiz.add(m);
      this.cartazes.push({ m, i });
      m0.predio.soltos.push({ obj: m, x: () => x + Math.sin(ry) * 0.4, z: () => z + Math.cos(ry) * 0.4, quer: () => this.colados.has(i) });
    });
  }
  /** Livre para fazer coisa nova: sem tela, sem cena. */
  private get livre(): boolean {
    return !this.jogando && !ocupado() && !this.ctx.escolha.isOpen;
  }

  entrou(): boolean {
    this.viraODia();
    this.cena = 'nada';
    this.paz = 3;
    this.visualDaRita();
    if (this.suspenso !== this.ctx.clock.day || !this.e.matriculado) return true;
    this.e.diz('Seu Osvaldo', 'Hoje não! Suspenso é suspenso. Amanhã você volta, de cabeça fria.', 6);
    return false;
  }
  private viraODia(): void {
    const { day } = this.ctx.clock;
    if (this.dia === day) return;
    this.dia = day;
    this.pegos = this.nivel = 0;
    this.hoje.clear();
  }
  /** Saiu da escola ou abriu outro jogo: larga tudo. */
  para(): void {
    this.partida?.larga(null, false);
    this.partida = null;
    this.ocupada = false;
    this.escondido = null;
    this.acabaFuga();
    this.fedor?.nuvem.removeFromParent();
    this.fedor = null;
    this.agito = this.noBanheiro = 0;
    this.cena = 'nada';
  }

  // ------------------------------------------------------------------ explicação de cada coisa

  /** Na primeira vez, a lousa mostra como faz; depois vai direto. */
  private ensina(o: string, faz: () => void): void {
    if (this.viu.has(o)) return faz();
    const q = AULINHA[o](this.touch);
    this.ocupada = true;
    this.e.abreMouse();
    this.e.lousa.explica({ titulo: q.titulo, prof: q.quem, cor: '#e0813a', folhas: q.folhas, botao: q.botao }, (vai) => {
      this.ocupada = false;
      this.viu.add(o);
      this.e.fechaMouse();
      if (vai || o === 'fuga') faz();
    });
  }

  // ------------------------------------------------------------------ cenas

  private abre(o: Montagem, nivel: number, fim: (r: Resultado | null) => void): void {
    const { e, ctx } = this;
    const { planta: p, turma } = e;
    if (!p || !turma) return;
    e.abreMouse();
    this.partida = new Partida(o, {
      p, turma, player: ctx.player, camera: e.camera3d, tela: this.tela, nivel, move: this.move,
      som: (s, onde) => ctx.audio.oneShot(s, onde),
      fim: (r) => {
        this.partida = null;
        e.fechaMouse();
        this.paz = 2.5;
        fim(r);
      },
    });
  }
  private roda(ids: string[]): (turma: NonNullable<Escola['turma']>) => Atleta[] {
    return (turma) => [...turma.gente.values()].filter((f) => f.g.turma && f.aqui && !ids.includes(f.g.id) && f.g.id !== 'rita').slice(0, 7).map((f, i) => {
      const a = new Atleta(f, f.g.nome, 0, null);
      const k = Math.PI * (0.62 + (i / 6) * 0.98);
      a.poe(Math.sin(k) * 3.9, Math.cos(k) * 3.5, k + Math.PI);
      a.base = 'parado';
      return a;
    });
  }

  // ------------------------------------------------------------------ traquinagens

  /** Alguém que trabalha na escola está vendo? */
  private testemunha(raio = 10): Figura | null {
    const j = this.eu;
    const { turma } = this.e;
    const ala = this.e.ala;
    let quem: Figura | null = null;
    let d0 = raio;
    for (const f of turma!.gente.values()) {
      if (f.g.turma || !f.aqui || f.emJogo || f.g.id === 'neide') continue;
      const d = Math.hypot(f.x - j.x, f.z - j.z);
      if (d >= d0 || (alaEm(f.x, f.z) !== ala && !turma!.rede.direto(f, j))) continue;
      const olha = Math.cos(Math.atan2(j.x - f.x, j.z - f.z) - f.yaw);
      if (d > 2.4 && olha < 0.1) continue;
      [quem, d0] = [f, d];
    }
    return quem;
  }
  private get eu(): Pt {
    const q = this.ctx.player.position;
    const o = this.e.planta!.origem;
    return { x: q.x - o.x, z: q.z - o.z };
  }
  private apronta(o: Traquinagem, vale: number): void {
    this.feitas[o]++;
    this.nivel = Math.min(3, this.nivel + vale);
    this.esfria = 0;
    this.conta(o);
  }

  /** Sentado na aula certa: as ações a mais de quem não quer prestar atenção. */
  naCarteira(sala: Id): Action[] {
    if (!this.livre || this.hoje.has(`bolinha${this.e.agora.n}`) || this.e.agora.fase !== 'aula') return [];
    const m = MATERIAS[GRADE[this.ctx.clock.weekday][this.e.agora.n]];
    const prof = [...this.e.turma!.gente.values()].find((f) => f.g.nome === m.prof);
    const alvos = this.alvos(sala);
    if (!prof || prof.andando || alaEm(prof.x, prof.z) !== sala || alvos.length < 2) return [];
    return [{ label: 'Jogar bolinha de papel', run: () => this.ensina('bolinha', () => this.bolinha(prof, sala)) }];
  }
  private alvos(sala: Id): Figura[] {
    const j = this.eu;
    return this.e.turma!.na(sala).filter((f) => f.g.turma && !f.andando && f.lugar && f.lugar.h > 0 && f.z < j.z + 0.5 && Math.hypot(f.x - j.x, f.z - j.z) > 0.8).sort((a, b) => a.x - b.x);
  }
  private bolinha(prof: Figura, sala: Id): void {
    const j = this.eu;
    const alvos = this.alvos(sala);
    if (alvos.length < 2) return;
    this.hoje.add(`bolinha${this.e.agora.n}`);
    const giz: [number, number] = [prof.x, ALAS[sala].r[1] + 0.75];
    const nivel = Math.min(5, 1 + Math.floor(this.feitas.bolinha / 2));
    let jogo: Bolinha;
    this.abre({ modo: 'bolinha', ids: [prof.g.id], times: null, botoes: BOTOES.bolinha, roupa: () => null, nova: (c) => (jogo = new Bolinha(c, { x: j.x, z: j.z, alvos, giz, fundo: ALAS[sala].r[3] })) }, nivel, () => {
      if (jogo.acertos) this.feitas.bolinha++;
      if (jogo.acertos >= 3) this.conta('bolinha');
      if (jogo.pego) {
        this.nivel = Math.min(3, this.nivel + 1);
        this.pego('bagunca', prof, true);
      } else this.ctx.hud.toast(jogo.acertos >= 3 ? 'Três bolinhas e nenhum suspeito. A turma do fundão adorou!' : jogo.acertos ? `${jogo.acertos} de 3 acertos. Na próxima aula tem mais.` : 'Nenhuma acertou. Na próxima aula tem mais.', 5);
    });
  }

  private solta(ala: Id, x: number, z: number): void {
    if (this.fedor || !this.bombas) return;
    const p = this.e.planta!;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(150), 3));
    const nuvem = new THREE.Points(g, new THREE.PointsMaterial({ color: '#8fae3a', size: 0.55, transparent: true, opacity: 0, depthWrite: false }));
    nuvem.position.copy(p.em(x, 0.6, z));
    nuvem.frustumCulled = false;
    p.raiz.add(nuvem);
    this.bombas--;
    this.fedor = { ala, x, z, t: 5, nuvem };
    this.e.som('click');
    this.ctx.hud.toast('Tssss... Você tem 5 segundos para sair de perto!', 4);
    const t = this.testemunha(8);
    this.apronta('bomba', 1);
    if (t) this.persegue([t], 'bagunca');
  }
  private rodaFedor(dt: number): void {
    const q = this.fedor;
    if (!q) return;
    const antes = q.t;
    q.t -= dt;
    const a = q.nuvem.geometry.attributes.position as THREE.BufferAttribute;
    const idade = 5 - q.t;
    for (let i = 0; i < 50; i++) {
      const k = (idade * 0.16 + i * 0.021) % 1;
      const r = k * (q.t > 0 ? 0.6 : 3.2);
      a.setXYZ(i, Math.sin(i * 2.4) * r, k * 1.9, Math.cos(i * 2.4) * r);
    }
    a.needsUpdate = true;
    (q.nuvem.material as THREE.PointsMaterial).opacity = q.t > 0 ? 0.12 : 0.34 * Math.min(1, (18 + q.t) / 6);
    if (antes > 0 && q.t <= 0) {
      const { turma } = this.e;
      this.ctx.audio.oneShot('bump', q.nuvem.position);
      const n = turma!.evacua(q.ala);
      this.agito = 16;
      if (this.e.ala === q.ala) this.ctx.needs?.add('higiene', -12);
      this.ctx.hud.toast(n > 1 ? `FEDOR! ${n} pessoas saíram correndo da ${ALAS[q.ala].nome.split(' · ')[0].toLowerCase()}!` : 'FEDOR! Pena que não tinha quase ninguém.', 5);
      if (!this.caca) this.procura(q);
    }
    if (q.t < -18) {
      q.nuvem.removeFromParent();
      q.nuvem.geometry.dispose();
      this.fedor = null;
    }
  }

  private trote(): void {
    const t = this.testemunha(9);
    if (t) return this.ctx.hud.toast(`${t.g.nome} está olhando. Espere sair de perto.`, 4);
    const f = this.e.turma!.gente.get('tonhao')!;
    if (!f.aqui) return this.ctx.hud.toast('O Tonhão já foi embora: hoje ninguém abre esse armário.', 4);
    this.ensina('trote', () => {
      this.hoje.add('trote');
      this.abre({ modo: 'trote', ids: ['tonhao'], times: null, botoes: BOTOES.trote, roupa: () => null, some: (q) => alaEm(q.x, q.z) === 'corO', nova: (c) => new Trote(c) }, Math.min(5, 1 + this.feitas.trote), (r) => {
        f.trocou();
        if (!r) return this.ctx.hud.toast('Você largou o armário no meio.', 3);
        if (!r.venceu) {
          this.nivel = Math.min(3, this.nivel + 0.5);
          this.ctx.hud.toast('O cadeado travou e fez barulho. Melhor sair daqui!', 4);
          return this.procura({ x: -13, z: -12.8 });
        }
        this.apronta('trote', 1);
        if (r.estrelas < 2) {
          this.muda('valentoes', -6);
          this.ctx.hud.toast('O Tonhão desconfia de você. Ele vai cobrar!', 5);
        } else this.ctx.hud.toast('Ninguém viu nada. O Tonhão vai passar o dia cheirando a pão!', 5);
        this.procura({ x: -13, z: -12.8 });
      });
    });
  }

  private sino(): void {
    if (this.hoje.has('sino')) return this.ctx.hud.toast('Seu Osvaldo passou fita no botão: hoje não toca mais.', 4);
    const { fase } = this.e.agora;
    if (fase === 'fora') return;
    this.ensina('sino', () => {
      this.hoje.add('sino');
      const t = this.testemunha(9);
      this.e.som('sirene');
      let n = 0;
      if (fase === 'aula') for (const s of ['sala1', 'sala2', 'sala3', 'sala4', 'lab'] as Id[]) n += this.e.turma!.evacua(s, 'conversa');
      this.agito = 20;
      this.apronta('sino', 1);
      this.ctx.hud.toast(n ? `TRIIIM! ${n} pessoas acharam que era o intervalo!` : 'TRIIIM! Todo mundo olhou para o relógio.', 5);
      if (t) this.persegue([t], 'bagunca');
      else this.procura({ x: -3.2, z: -6 });
    });
  }

  private muro(): void {
    const { e } = this;
    this.ensina('muro', () => {
      const emAula = ['chamada', 'aula', 'intervalo'].includes(e.agora.fase);
      const t = this.testemunha(12);
      if (t && !this.caca) {
        this.apronta('muro', 0.5);
        return this.persegue([t], 'bagunca');
      }
      this.apronta('muro', 0.5);
      if (this.caca) this.escapou(false);
      this.ctx.needs?.add('diversao', 8);
      this.ctx.sair?.(emAula ? 'Um pé na caçamba, outro no muro... Liberdade! (as aulas que perder viram falta)' : 'Um pé na caçamba, outro no muro... e rua!');
    });
  }
  private cola(i: number): void {
    this.colados.add(i);
    this.e.som('click');
    this.conta('cartaz');
  }

  // ------------------------------------------------------------------ fuga

  /** Alguém ouviu e vai ver o que foi: ainda não sabe quem é. */
  private procura(onde: Pt): void {
    if (this.caca) return;
    this.persegue([], 'bagunca', { x: onde.x, z: onde.z });
  }
  private persegue(vistoPor: Figura[], motivo: Caca['motivo'], onde?: Pt): void {
    const { turma } = this.e;
    if (!turma || this.jogando) return;
    if (this.caca) {
      this.caca.suspeita = false;
      return;
    }
    if (!this.viu.has('fuga')) return this.ensina('fuga', () => this.persegue(vistoPor, motivo, onde));
    const quem = [...vistoPor];
    const osvaldo = turma.gente.get('osvaldo')!;
    if (!quem.includes(osvaldo) && osvaldo.aqui && !osvaldo.emJogo) quem.push(osvaldo);
    if (this.nivel >= 2 && quem.length < 3) {
      // com a escola de olho, a diretora também sai da sala
      const m = turma.gente.get('marta')!;
      if (m.aqui && !quem.includes(m)) quem.push(m);
    }
    if (!quem.length) return;
    const p = onde ?? this.eu;
    for (const f of quem) f.entraNoJogo(null);
    this.caca = { motivo, quem: quem.map((f, i) => ({ f, rota: [], t: 0, alvo: p, v: (CORRE + this.nivel * 0.18) * (f.g.id === 'osvaldo' ? 1 : i ? 0.9 : 0.95), anda: 0 })), ultimo: { ...p }, sumiu: onde ? 3 : 0, suspeita: !!onde, t: 0, viuEntrar: false };
    this.folego = 1;
    this.cansado = false;
    if (!onde) {
      this.e.som('erro');
      const q = quem[0];
      this.e.diz(q.g.nome, sorteia(motivo === 'feminino' ? ['EI! Banheiro FEMININO! Volta aqui!', 'O que você tá fazendo aí?! Pode parar!'] : motivo === 'aula' ? ['Ei! Isso é hora de passear? VOLTA AQUI!', 'Cadê a sua aula, rapaz?! Pega!'] : ['EU VI! Volta aqui agora!', 'Foi você, né? PARA AÍ!']), 4);
    }
  }
  private acabaFuga(): void {
    const c = this.caca;
    this.caca = null;
    this.naTela.mostra(null);
    if (!c) return;
    for (const { f } of c.quem) {
      f.saiDoJogo();
      f.retoma();
    }
  }
  private escapou(avisa = true): void {
    const suspeita = this.caca?.suspeita;
    this.acabaFuga();
    this.paz = 6;
    if (suspeita) return void (avisa && this.ctx.hud.toast('Desistiram de procurar. Ninguém sabe que foi você.', 4));
    this.feitas.fuga++;
    this.nivel = Math.max(0, this.nivel - 0.5);
    this.conta('fuga');
    this.e.som('estrela');
    if (avisa) this.ctx.hud.toast(sorteia(['Despistou! Eles desistiram.', 'Sumiu sem deixar rastro!', 'Seu Osvaldo parou para respirar. Escapou!']), 5);
  }

  /** Entra no esconderijo; andar faz sair. */
  private esconde(s: Esconderijo): void {
    const { player } = this.ctx;
    const p = this.e.planta!;
    const c = this.caca;
    if (c && !c.suspeita && c.sumiu < 0.5) c.viuEntrar = true;
    this.escondido = s;
    this.e.som('door');
    const dentro = p.em(s.x, 0, s.z);
    const olho = p.em(s.x + Math.sin(s.ry) * 0.25, s.tipo === 'lata' ? 1.05 : 1.4, s.z + Math.cos(s.ry) * 0.25);
    let baixa = 0;
    player.takePose({
      kind: 'sit', pos: dentro, yaw: s.ry, exit: p.em(s.sai.x, 0.02, s.sai.z),
      onExit: () => {
        this.escondido = null;
        if (this.caca) this.caca.viuEntrar = false;
      },
      cena: () => ({
        poe: (root, modelo, look, dt) => {
          const perto = !!this.caca?.quem.some(({ f }) => Math.hypot(f.x - s.x, f.z - s.z) < 5);
          baixa += ((perto ? 1 : 0) - baixa) * Math.min(1, dt * 6);
          // na lata a cabeça espia por cima do lixo, e some quando chega alguém; no resto o corpo todo some
          root.position.copy(dentro).setY(dentro.y + (s.tipo === 'lata' ? -0.5 - baixa * 0.62 : -40));
          modelo.rotation.set(0, s.ry, 0, 'YXZ');
          look.pose('esconde', dt, () => {
            look.idle(performance.now() / 1000);
            look.armL.rotation.set(0, 0, 0.06);
            look.armR.rotation.set(0, 0, -0.06);
            look.head.rotation.y = Math.sin(performance.now() / 700) * 0.7;
          });
        },
        mira: () => olho.clone(),
      }),
    });
    if (c?.viuEntrar) this.ctx.hud.toast('Ele viu você entrar! Sai daí!', 3);
    else if (c) this.ctx.hud.toast('Fique quietinho... Andar faz você sair.', 3);
    else this.ctx.hud.toast(s.tipo === 'lata' ? 'Cheiro de casca de banana. Ande para sair.' : 'Aqui ninguém acha. Ande para sair.', 3);
  }

  private corre(dt: number): void {
    const c = this.caca!;
    const { turma, planta: p } = this.e;
    const { player } = this.ctx;
    const { rede } = turma!;
    const j = this.eu;
    c.t += dt;
    // o fôlego de quem foge
    const vento = this.respeito.atletas >= VALE ? 0.065 : 0.115;
    if (!player.anchor && player.running && player.speed > 1) this.folego = Math.max(0, this.folego - dt * vento);
    else this.folego = Math.min(1, this.folego + dt * (this.escondido ? 0.3 : 0.17));
    if (!this.folego) this.cansado = true;
    else if (this.folego > 0.35) this.cansado = false;
    // quem ainda vê?
    let ve = false;
    for (const q of c.quem) {
      const d = Math.hypot(q.f.x - j.x, q.f.z - j.z);
      const frente = Math.cos(Math.atan2(j.x - q.f.x, j.z - q.f.z) - q.f.yaw);
      if (this.escondido || d > (c.suspeita ? 9 : 17) || (d > 2 && frente < (c.suspeita ? 0.3 : -0.1))) continue;
      if (!rede.direto(q.f, j)) continue;
      ve = true;
    }
    if (ve && c.suspeita) {
      // está perto demais da cena do crime
      c.suspeita = false;
      this.e.som('erro');
      this.e.diz(c.quem[0].f.g.nome, 'Ahá! Então foi VOCÊ! Volta aqui!', 4);
    }
    if (ve) (c.sumiu = 0), (c.ultimo = { ...j });
    else c.sumiu += dt;
    const sabe = !c.suspeita && (c.sumiu < 1.3 || c.viuEntrar);
    for (const [i, q] of c.quem.entries()) {
      const { f } = q;
      const alvo = sabe ? (this.escondido ? this.escondido.sai : j) : q.alvo;
      if ((q.t -= dt) <= 0) {
        q.t = 0.45 + i * 0.13;
        if (sabe) q.rota = rede.direto(f, alvo) ? [{ ...alvo }] : rede.caminho(f, alvo);
        else if (!q.rota.length) {
          // vai até onde viu por último e depois vasculha em volta
          const foi = Math.hypot(f.x - c.ultimo.x, f.z - c.ultimo.z) < 2.5;
          const a = Math.random() * 7;
          const r = foi || i ? 3 + Math.random() * 6 : 0;
          const x = c.ultimo.x + Math.sin(a) * r;
          const z = c.ultimo.z + Math.cos(a) * r;
          q.alvo = alaEm(x, z) ? { x, z } : { ...c.ultimo };
          q.rota = rede.caminho(f, q.alvo);
        }
      }
      if (q.rota.length && sabe && rede.direto(f, alvo)) q.rota = [{ ...alvo }];
      const a = q.rota[0];
      const v = c.t < 0.7 ? 0 : sabe ? q.v : q.v * 0.55;
      q.anda = 0;
      if (a && v) {
        const [dx, dz] = [a.x - f.x, a.z - f.z];
        const d = Math.hypot(dx, dz);
        q.anda = Math.min(d, v * dt);
        if (d > 1e-3) {
          f.x += (dx / d) * q.anda;
          f.z += (dz / d) * q.anda;
          f.yaw += Math.atan2(Math.sin(Math.atan2(dx, dz) - f.yaw), Math.cos(Math.atan2(dx, dz) - f.yaw)) * Math.min(1, dt * 9);
        }
        if (d - q.anda < 0.1) q.rota.shift();
      } else f.yaw += (sabe ? 0 : dt * 1.6);
      f.pos.copy(p!.em(f.x, 1.15, f.z));
      const m = f.modelo;
      if (m) {
        m.group.position.copy(p!.em(f.x, 0, f.z));
        m.group.rotation.set(0, f.yaw, 0, 'YXZ');
        if (m.group.visible) m.pose(q.anda ? 'corre' : 'procura', dt, () => {
          if (q.anda) {
            m.anda(q.anda, v);
            // o dedo em riste não abaixa nem correndo
            if (sabe) (m.armR.rotation.x = -2.5 + Math.sin(c.t * 14) * 0.15), (m.elbowR.rotation.x = -0.35);
          } else (m.idle(c.t), (m.head.rotation.y = Math.sin(c.t * 2.6) * 0.9));
        });
      }
      const longe = Math.hypot(f.x - j.x, f.z - j.z);
      if (c.t > 1 && !c.suspeita && ((!this.escondido && longe < 0.95) || (this.escondido && c.viuEntrar && Math.hypot(f.x - this.escondido.sai.x, f.z - this.escondido.sai.z) < 0.7))) return this.pego(c.motivo, f);
    }
    // sentou na aula certa: a perseguição perde o sentido
    if (c.motivo === 'aula' && this.e.lugar && this.e.lugar.ala === this.e.salaDeAgora) {
      this.acabaFuga();
      return this.ctx.hud.toast('Você sentou bem na hora. Seu Osvaldo bufou e foi embora.', 5);
    }
    const falta = this.escondido ? FOGE * 0.6 : FOGE;
    if (c.sumiu > falta) return this.escapou();
    this.naTela.mostra({
      titulo: c.suspeita ? 'Estão procurando quem foi' : ve ? 'FUJA!' : 'Perderam você de vista',
      dica: c.suspeita ? 'Saia de perto sem ser visto' : ve ? 'Dobre a esquina e se esconda' : this.escondido ? 'Fique quieto...' : 'Continue longe ou se esconda',
      vendo: ve, folego: this.folego, cansado: this.cansado, some: Math.min(1, c.sumiu / falta), nivel: Math.ceil(this.nivel),
    });
  }

  // ------------------------------------------------------------------ foi pego

  private pego(motivo: Caca['motivo'], quem: Figura, naSala = false): void {
    this.acabaFuga();
    this.escondido = null;
    const { e, ctx } = this;
    if (!e.matriculado) {
      e.diz(quem.g.nome, 'Você nem é aluno! Pra rua, já!', 5);
      return ctx.sair?.('Seu Osvaldo leva você até o portão.');
    }
    // matando aula, a primeira é só um puxão de orelha e o caminho da sala
    let grau = motivo === 'aula' && !this.pegos ? 0 : Math.min(2, this.pegos);
    this.pegos++;
    if (grau && this.respeito.gremio >= VALE && !this.hoje.has('gremio')) {
      this.hoje.add('gremio');
      grau--;
      ctx.hud.toast('O grêmio falou por você: o castigo caiu um degrau.', 5);
    }
    const falas = motivo === 'feminino' ? ['Banheiro FEMININO tem uma placa enorme na porta!', 'O masculino é do outro lado do corredor. Decore!'] : motivo === 'aula' ? ['Aula é na sala, não no corredor!', 'Anda, que eu te levo até a porta.'] : ['Vinte anos de Liceu e ninguém corre mais que eu!', 'Agora explica: foi você ou não foi?'];
    if (naSala) return this.sentenca(motivo, quem, grau, true);
    this.abre({ modo: 'bronca', ids: [quem.g.id], times: null, botoes: BOTOES.bronca, roupa: () => null, some: (q) => alaEm(q.x, q.z) === 'corS', nova: (c) => new Bronca(c, falas) }, 1, () => this.sentenca(motivo, quem, grau, false));
  }
  private sentenca(motivo: Caca['motivo'], quem: Figura, grau: number, naSala: boolean): void {
    const { e, ctx } = this;
    this.ctx.needs?.add('diversao', -4);
    if (motivo === 'aula' && !grau) return this.levaParaSala();
    const cumpre = (g: number) => (g <= 0 ? this.livrou(naSala) : g === 1 ? this.detencao() : this.suspende());
    const pena = ['só uma bronca', 'detenção: varrer o pátio de trás', 'suspensão até amanhã'][grau];
    ctx.escolha.open('E AGORA?', `${quem.g.nome}: "O que você tem a dizer?" (o castigo de agora é ${pena})`, [
      { nome: '"Foi mal. Não faço mais hoje."', detalhe: 'Aceita o castigo e a escola esquece de você', cor: '#2f9a55', botao: 'Dizer', faz: () => { this.nivel = 0; cumpre(grau); } },
      { nome: '"Não fui eu!"', detalhe: 'Pode colar... ou piorar', cor: '#e0a030', botao: 'Dizer', faz: () => {
        if (Math.random() < 0.45 - this.nivel * 0.08) (e.diz(quem.g.nome, 'Hmm. Vou fingir que acredito. Some daqui!', 5), this.livrou(naSala));
        else (e.diz(quem.g.nome, 'Além de tudo, mentindo? Piorou!', 5), cumpre(Math.min(2, grau + 1)));
      } },
      { nome: '"Foi o Tonhão!"', detalhe: 'Os valentões vão ficar sabendo', cor: '#c0392b', botao: 'Dizer', faz: () => {
        e.diz(quem.g.nome, 'O Tonhão, é? Vou ter uma conversinha com ele.', 5);
        this.conta('dedurou');
        this.livrou(naSala);
      } },
    ], () => cumpre(grau));
  }
  private livrou(naSala: boolean): void {
    this.paz = 6;
    if (!naSala) this.ctx.hud.toast('Escapou só com a bronca. Da próxima vez é detenção!', 5);
  }
  private levaParaSala(): void {
    const { e, ctx } = this;
    const ala = e.salaDeAgora;
    if (!ala) return;
    ocupa();
    ctx.hud.fade('Seu Osvaldo leva você pela orelha...', () => {
      const m = e.portaDaSala(ala);
      ctx.player.teleport(e.planta!.em(m.x, 0.97, m.z));
      this.paz = 8;
      e.diz('Seu Osvaldo', `Pronto: ${nomeDaSala(ala)}. Senta e aprende alguma coisa!`, 5);
    }, 700);
  }
  private detencao(): void {
    const { ctx, e } = this;
    ocupa();
    ctx.hud.fade('Detenção: o pátio de trás espera por você...', () => {
      this.ensina('castigo', () => this.abre({ modo: 'castigo', ids: ['osvaldo'], times: null, botoes: [], roupa: () => null, some: (f) => alaEm(f.x, f.z) === 'quintal', nova: (c) => new Castigo(c) }, 1, (r) => {
        ctx.player.teleport(e.planta!.em(ARENA[0], 0.97, ARENA[1] + 1));
        const n = r?.estrelas ?? 0;
        const a = e.agora;
        const min = ctx.clock.minuteOfDay;
        this.nivel = n >= 2 ? 0 : 1;
        this.paz = 8;
        e.passaAte(a.fase === 'aula' || a.fase === 'atividade' ? Math.min(a.ate, min + 25) : Math.min(Math.max(min, a.ate - 1), min + 25), 'Varrendo, varrendo...', () => e.diz('Seu Osvaldo', n >= 3 ? 'Olha só, dá até para almoçar nesse chão! Tá liberado.' : n >= 2 ? 'Tá bom, tá bom. Liberado. E juízo!' : 'Isso é varrer? Vou ficar de olho em você o resto do dia.', 5));
      }));
    }, 700);
  }
  private suspende(): void {
    const { ctx } = this;
    this.suspenso = ctx.clock.day;
    this.nivel = 0;
    this.conta('suspenso');
    ctx.sair?.('SUSPENSO! A Diretora Marta mandou você para casa. Amanhã tem aula de novo.');
  }

  // ------------------------------------------------------------------ brigas

  desafia(ids: string[], porque: 'marra' | 'rita' = 'marra'): void {
    this.ensina('briga', () => {
      const nivel = Math.min(5, 1 + Math.floor(this.brigas.ganhou / 2) + (ids[0] === 'tonhao' ? 1 : 0));
      const vai = () => this.abre({ modo: 'briga', ids, times: null, botoes: BOTOES.briga, roupa: () => null, plateia: this.roda(ids), some: (f) => Math.hypot(f.x - ARENA[0], f.z - ARENA[1]) < 5.5, nova: (c) => new Briga(c) }, nivel, (r) => this.depoisDaBriga(ids, porque, r));
      ocupa();
      this.ctx.hud.fade(porque === 'rita' ? '"Lá atrás. Agora."' : 'No pátio de trás...', () => {
        this.ctx.player.teleport(this.e.planta!.em(ARENA[0], 0.97, ARENA[1] + 2));
        vai();
      }, 600);
    });
  }
  private depoisDaBriga(ids: string[], porque: 'marra' | 'rita', r: Resultado | null): void {
    const { e, ctx } = this;
    this.hoje.add('briga');
    const nome = ALUNOS.find((g) => g.id === ids[0])!.nome;
    if (!r) {
      this.conta('perdeu');
      return ctx.hud.toast('Você saiu no meio da briga. Vão comentar...', 4);
    }
    this.feitas.briga++;
    this.nivel = Math.min(3, this.nivel + 0.5);
    ctx.needs?.add('energia', -8);
    ctx.needs?.add('higiene', -8);
    if (r.venceu) {
      this.brigas.ganhou++;
      this.conta('venceu');
      for (const id of ids) this.conta(`venceu:${id}`);
      ctx.needs?.add('diversao', 14);
    } else if (r.estrelas === 0) {
      this.brigas.perdeu++;
      this.conta('perdeu');
    }
    e.abreMouse();
    e.placar.abre({
      titulo: r.venceu ? 'CUECÃO DADO!' : r.estrelas ? 'EMPATE' : 'LEVOU O CUECÃO', estrelas: r.estrelas,
      fala: `${nome}: "${sorteia(r.venceu ? ['Ai, ai, ai! Tá bom! Eu me rendo!', 'Essa cueca era nova...', 'Tu briga direito, viu?'] : r.estrelas ? ['Salvo pelo Seu Osvaldo. Depois a gente termina!'] : ['Volta quando crescer o elástico!', 'Hahaha! Anda direito agora!'])}"`,
      linhas: r.linhas, botao: 'Ajeitar a roupa',
    }, () => {
      e.fechaMouse();
      if (porque === 'rita') this.salvou(r.venceu ? 'briga' : 'tentou');
      else if (r.estrelas === 1) this.persegue([e.turma!.gente.get('osvaldo')!], 'bagunca');
    });
  }

  // ------------------------------------------------------------------ a Rita no almoço

  private almoco(dt: number, a: Agora): void {
    const { turma } = this.e;
    const { clock } = this.ctx;
    const g = (id: string) => turma!.gente.get(id)!;
    const [rita, t, f] = [g('rita'), g('tonhao'), g('fabinho')];
    if (a.fase !== 'almoco' || !this.e.matriculado) return void (this.cena = 'nada');
    if (this.cena === 'nada' && this.rita.dia !== clock.day && clock.minuteOfDay > 727 && clock.minuteOfDay < 775 && rita.faz === 'come' && !rita.andando && rita.lugar && !this.caca) {
      this.cena = 'vem';
      const l = rita.lugar;
      const s = Math.sin(l.ry);
      const c = Math.cos(l.ry);
      t.manda({ ala: 'cantina', x: l.x - s * 0.95, z: l.z - c * 0.95, ry: l.ry, h: 0, quem: null }, 'conversa', false, 0.2);
      f.manda({ ala: 'cantina', x: l.x - s * 0.9 - 0.85, z: l.z - c * 0.9, ry: l.ry + 0.5, h: 0, quem: null }, 'conversa', false, 0.7);
    } else if (this.cena === 'vem' && !t.andando && !t.pedido) this.cena = 'espera';
    if (this.cena !== 'espera') return;
    // acaba o tempo e ninguém fez nada
    if (clock.minuteOfDay > 792 || this.rita.dia === clock.day) {
      this.cena = 'foi';
      if (this.rita.dia !== clock.day && this.e.ala === 'cantina') this.ctx.hud.toast('A Rita guardou o prato pela metade e saiu de cabeça baixa.', 5);
      this.rita.dia = clock.day;
      return turma!.recolhe();
    }
    const j = this.eu;
    const d = Math.hypot(rita.x - j.x, rita.z - j.z);
    if ((this.falaT -= dt) < 0 && this.e.ala === 'cantina') {
      this.falaT = 9;
      t.conversa();
      this.ctx.hud.toast(sorteia(['Tonhão: "Ó o tamanho desse óculos! Dá pra ver Sobral daí?"', 'Fabinho: "Senta sozinha porque ninguém aguenta, né?"', 'Tonhão: "Passa o suco pra cá, quatro-olhos."']), 4);
    }
    if (d < 2.6 && this.livre && !this.caca && !this.e.escolhendo) this.escolheNaCantina();
  }
  private falaT = 1;
  /** A cantina está com a Rita precisando de alguém: para a seta e a faixa. */
  get chamaNaCantina(): Pt | null {
    return this.cena === 'espera' && this.e.turma ? this.e.turma.gente.get('rita')! : null;
  }
  private escolheNaCantina(): void {
    const { ctx, e } = this;
    this.cena = 'foi';
    this.rita.dia = ctx.clock.day;
    const manso = this.respeito.valentoes >= 15;
    ctx.escolha.open('O TONHÃO E A RITA', 'Tonhão tirou o óculos da Rita e está segurando lá no alto. A cantina inteira olha para o prato.', [
      { nome: '"Devolve. Comigo é lá atrás."', detalhe: 'Resolve no pátio de trás, sem arma e sem sangue', cor: '#c0392b', botao: 'Encarar', faz: () => this.desafia(this.brigas.ganhou >= 3 ? ['fabinho', 'tonhao'] : ['tonhao'], 'rita') },
      { nome: '"Qual é, Tonhão. Ela tá almoçando."', detalhe: manso ? 'Ele te respeita: deve ouvir' : 'Sem o respeito dele, pode não funcionar', cor: '#e0a030', botao: 'Falar manso', faz: () => {
        if (manso || Math.random() < 0.35) (e.diz('Tonhão', 'Tá, tá. Só tava brincando. Toma teu óculos.', 5), this.salvou('conversa'));
        else {
          e.diz('Tonhão', 'E quem te chamou na conversa? Lá atrás, agora!', 5);
          this.desafia(['tonhao'], 'rita');
        }
      } },
      { nome: 'Chamar o Seu Osvaldo', detalhe: 'Funciona, mas os valentões não perdoam dedo-duro', cor: '#4a7fb0', botao: 'Chamar', faz: () => {
        e.diz('Seu Osvaldo', 'TONHÃO! FABINHO! Os dois, lavar bandeja. JÁ!', 5);
        this.conta('dedurou');
        this.salvou('inspetor');
      } },
      { nome: 'Não se meter', cor: '#8a8f96', botao: 'Sair', faz: () => {
        ctx.hud.toast('A Rita olhou para você por um segundo, e depois para o chão.', 5);
        e.turma?.recolhe();
      } },
    ], () => e.turma?.recolhe());
  }
  private salvou(como: 'briga' | 'conversa' | 'inspetor' | 'tentou'): void {
    const { e } = this;
    this.rita.ajudas++;
    this.conta('rita');
    e.conhece('rita');
    e.turma?.recolhe();
    const c = RITA[this.rita.cena];
    if (!c || this.rita.ajudas < c.com) return e.diz('Rita', { briga: 'Tu não precisava... mas a cara dele foi ótima. Obrigada!', conversa: 'Falar também funciona. Quem diria. Obrigada!', inspetor: 'Obrigada por chamar alguém. Quase ninguém chama.', tentou: 'Tu apanhou por mim? Isso foi a coisa mais boba e mais legal que já fizeram.' }[como], 6);
    this.rita.cena++;
    if (this.rita.cena === RITA.length) this.visualDaRita();
    e.historia.papo('rita', c.fala, c.opcoes.map((o) => ({ diz: o.diz, volta: o.volta, faz: () => {
      e.amizade.rita = Math.min(999, (e.amizade.rita ?? 0) + o.vale);
      e.historia.vale('rita', o.vale * 4);
    } })), undefined, () => {
      // (saiu sem responder: ela tenta de novo na próxima vez)
      this.rita.cena--;
      this.visualDaRita();
    });
  }
  /** Depois da terceira conversa ela aparece do jeito que escolheu. */
  private visualDaRita(): void {
    const g = ALUNOS.find((q) => q.id === 'rita')!;
    this.antiga ??= { look: g.look, roupa: g.roupa };
    const quer = this.rita.cena >= RITA.length ? RITA_NOVA : this.antiga;
    if (g.look === quer.look) return;
    g.look = quer.look;
    g.roupa = quer.roupa;
    this.e.turma?.gente.get('rita')?.renasce();
  }
  private antiga: { look: (typeof ALUNOS)[0]['look']; roupa: (typeof ALUNOS)[0]['roupa'] } | null = null;

  // ------------------------------------------------------------------ grupos

  muda(g: Grupo, v: number): void {
    const antes = this.respeito[g];
    this.respeito[g] = Math.max(-100, Math.min(100, antes + v));
    if (antes < VALE && this.respeito[g] >= VALE) {
      this.e.som('estrela');
      this.ctx.hud.toast(`${DADOS[g].nome}: agora você é parceiro! ${DADOS[g].vantagem}`, 8);
    }
  }
  private fazendo(evento: string): boolean {
    return GRUPOS.some((g) => this.tarefas[g].aceita && DADOS[g].tarefas[this.tarefas[g].n]?.evento === evento);
  }
  /** Alguma coisa aconteceu: mexe no respeito e nas tarefas aceitas. */
  conta(evento: string): void {
    for (const [g, v] of Object.entries(EFEITO[evento] ?? {})) this.muda(g as Grupo, v);
    for (const g of GRUPOS) {
      const t = this.tarefas[g];
      const q = DADOS[g].tarefas[t.n];
      if (!t.aceita || q?.evento !== evento || t.feito >= q.vezes) continue;
      t.feito++;
      const chefe = ALUNOS.find((k) => k.id === DADOS[g].chefe)!.nome;
      this.ctx.hud.toast(t.feito >= q.vezes ? `Tarefa pronta! Conte para ${chefe}.` : `${q.texto}: ${t.feito} de ${q.vezes}`, 5);
    }
  }
  /** Conversou com alguém (para o grêmio, só vale gente diferente). */
  conversou(id: string): void {
    if (!this.fazendo('fala') || this.falou.has(id)) return;
    this.falou.add(id);
    this.conta('fala');
  }
  /** Uma resposta errada salva pelo grupo de estudo, uma vez por dia. */
  cola3(acertos: number): number {
    if (acertos >= 3 || this.respeito.estudiosos < VALE || this.hoje.has('estudo')) return acertos;
    this.hoje.add('estudo');
    this.ctx.hud.toast('O grupo de estudo te passou o caderno: mais um acerto!', 5);
    return acertos + 1;
  }

  /** O que dá para fazer com cada colega além de conversar. */
  acoesCom(f: Figura): Action[] {
    if (!this.livre || !this.e.matriculado || this.caca || this.e.agora.fase === 'aula') return [];
    const { id } = f.g;
    const g = GRUPOS.find((k) => DADOS[k].chefe === id);
    if (g) return [{ label: `Falar dos ${DADOS[g].nome}`.replace('dos Turma', 'da Turma').replace('dos Grêmio', 'do Grêmio'), run: () => this.comChefe(g, f) }];
    if (DADOS.valentoes.gente.includes(id)) return [{ label: 'Chamar para o pátio de trás', run: () => this.chama(f) }];
    return [];
  }
  private chama(f: Figura): void {
    if (this.hoje.has('briga')) return this.e.diz(f.g.nome, 'Hoje não. Minha cueca ainda tá se recuperando. Amanhã!', 4);
    this.ctx.escolha.open('NO PÁTIO DE TRÁS', `${f.g.nome}: "Sem arma, sem sangue, e quem perder leva o cuecão. Fechado?"`, [
      { nome: 'Fechado!', detalhe: 'Uma briga por dia', cor: '#c0392b', botao: 'Brigar', faz: () => this.desafia([f.g.id]) },
      { nome: 'Deixa pra lá', cor: '#8a8f96', botao: 'Sair', faz: () => this.e.diz(f.g.nome, 'Arregou!', 3) },
    ]);
  }
  private comChefe(g: Grupo, f: Figura): void {
    const { ctx, e } = this;
    const d = DADOS[g];
    const t = this.tarefas[g];
    const q = d.tarefas[t.n];
    f.conversa();
    // entregou a tarefa
    if (q && t.aceita && t.feito >= q.vezes) {
      this.tarefas[g] = { n: t.n + 1, aceita: false, feito: 0 };
      ctx.wallet.earn(q.paga);
      e.som('estrela');
      e.conhece(f.g.id);
      e.diz(f.g.nome, `${q.volta} (${brl(q.paga)})`, 7);
      return this.muda(g, 20);
    }
    const op: Parameters<CtxServico['escolha']['open']>[2] = [];
    if (q && !t.aceita) op.push({ nome: q.texto, detalhe: `Prêmio: ${brl(q.paga)} e respeito`, cor: d.cor, botao: 'Aceitar', faz: () => {
      t.aceita = true;
      t.feito = 0;
      if (q.evento === 'cartaz') this.colados.clear();
      if (q.evento === 'fala') this.falou.clear();
      if (q.evento === 'bomba') this.bombas = Math.min(3, this.bombas + 1);
      e.diz(f.g.nome, 'Fechado, então. Tá anotado na sua caderneta.', 5);
    } });
    if (g === 'fundao') {
      const gratis = this.respeito.fundao >= VALE && !this.hoje.has('bomba');
      op.push({ nome: `Bombinha de fedor (você tem ${this.bombas})`, detalhe: this.bombas >= 3 ? 'Não cabe mais no bolso' : gratis ? 'A de hoje é de graça' : 'R$ 2,00. Solta na lixeira e corre!', cor: '#8fae3a', botao: this.bombas >= 3 ? 'Cheio' : 'Pegar', faz: () => {
        if (this.bombas >= 3) return;
        if (gratis) this.hoje.add('bomba');
        else if (!ctx.wallet.pay(200)) return ctx.hud.toast('Faltou dinheiro.', 3);
        this.bombas++;
        e.som('moeda');
        e.diz(f.g.nome, 'Lixeira de sala, da cantina ou do pátio. Solta e some!', 5);
      } });
    }
    if (g === 'valentoes') op.push({ nome: 'Chamar para o pátio de trás', detalhe: 'Sem arma e sem sangue: quem perde leva o cuecão', cor: '#c0392b', botao: 'Chamar', faz: () => this.chama(f) });
    const estado = q && t.aceita ? `${q.texto}: ${t.feito} de ${q.vezes}.` : q ? q.pede : 'Tu já é da casa. Aparece sempre!';
    ctx.escolha.open(d.nome.toUpperCase(), `${f.g.nome}: "${this.viu.has(g) ? '' : d.oi + ' '}${estado}" (respeito: ${nivelDoRespeito(this.respeito[g]).toLowerCase()})`, op);
    this.viu.add(g);
  }

  // ------------------------------------------------------------------ a cada quadro

  /** O esconderijo mais perto, para a seta. */
  get abrigo(): Pt | null {
    const c = this.caca;
    if (!c || this.escondido) return null;
    const j = this.eu;
    const nota = (s: Esconderijo) => Math.hypot(s.sai.x - j.x, s.sai.z - j.z) + (c.quem.some(({ f }) => Math.hypot(s.sai.x - f.x, s.sai.z - f.z) < 5) ? 25 : 0);
    return ESCONDERIJOS.reduce((a, b) => (nota(b) < nota(a) ? b : a)).sai;
  }
  /** O cartaz que falta colar. */
  get parede(): Pt | null {
    if (!this.fazendo('cartaz')) return null;
    const i = CARTAZES.findIndex((_, k) => !this.colados.has(k));
    if (i < 0) return null;
    const [x, z, ry] = CARTAZES[i];
    return { x: x + Math.sin(ry) * 0.8, z: z + Math.cos(ry) * 0.8 };
  }

  update(dt: number, a: Agora): void {
    this.partida?.update(dt);
    if (this.partida || dt <= 0 || !this.e.turma || !this.e.planta) return;
    if (this.dia !== this.ctx.clock.day) this.viraODia();
    this.paz = Math.max(0, this.paz - dt);
    this.rodaFedor(dt);
    if (this.agito > 0 && (this.agito -= dt) <= 0) this.e.turma.recolhe();
    if (this.caca) this.corre(dt);
    else if (this.nivel > 0 && (this.esfria += dt) > 20) (this.esfria = 0), (this.nivel = Math.max(0, this.nivel - 0.25));
    if (this.ocupada) return;
    this.feminino(dt);
    this.inspetor(a);
    this.almoco(dt, a);
  }
  camera(c: THREE.PerspectiveCamera, dt: number): boolean {
    if (!this.partida) return false;
    this.partida.camera(c, dt);
    return true;
  }

  /** Banheiro feminino: um grito de aviso, e quem não sai logo tem que correr. */
  private feminino(dt: number): void {
    if (this.e.ala !== 'banheiroF') return void (this.noBanheiro = Math.max(0, this.noBanheiro - dt));
    const antes = this.noBanheiro;
    this.noBanheiro += dt;
    if (!antes) {
      this.e.som('erro');
      this.e.diz('Voz de uma cabine', sorteia(['Ei! Aqui é o FEMININO! O masculino é do outro lado!', 'Errou de porta! Sai, sai, sai!', 'Tem homem aqui?! Vou contar até três!']), 3);
    }
    if (antes < 3 && this.noBanheiro >= 3 && !this.caca && !this.paz) {
      this.nivel = Math.min(3, this.nivel + 1);
      this.e.som('sirene');
      const lena = this.e.turma!.gente.get('lena')!;
      this.persegue(lena.aqui && !lena.emJogo && Math.hypot(lena.x - this.eu.x, lena.z - this.eu.z) < 14 ? [lena] : [], 'feminino');
    }
  }

  /** Fora da sala no meio da aula: quem vê, vem atrás. */
  private inspetor(a: Agora): void {
    const { e } = this;
    const sala = e.salaDeAgora;
    if (this.caca || this.paz || !e.matriculado || a.fase !== 'aula' || !sala || e.licao || e.presente || e.ala === sala || this.ctx.clock.minuteOfDay - a.de < 3 || this.escondido) return;
    const f = e.turma!.gente.get('osvaldo')!;
    const j = this.eu;
    if (f.emJogo || Math.hypot(f.x - j.x, f.z - j.z) > 9 || !e.turma!.rede.direto(f, j) || (Math.cos(Math.atan2(j.x - f.x, j.z - f.z) - f.yaw) < 0.1 && Math.hypot(f.x - j.x, f.z - j.z) > 2.5)) return;
    this.persegue([f], 'aula');
  }
}

// ------------------------------------------------------------------ telas de cada cena

const b = (id: string, nome: string, teclas: string[], letra: string, grande = false) => ({ id, nome, teclas, letra, grande });
const BOTOES = {
  bolinha: [b('b', 'Outro alvo', ['KeyE', 'KeyK'], 'E'), b('a', 'Jogar', ['Space', 'KeyJ'], 'Espaço', true)],
  trote: [b('a', 'Girar', ['Space', 'KeyJ', 'KeyE'], 'Espaço', true)],
  bronca: [b('a', 'Pular', ['Space', 'KeyE'], 'Espaço', true)],
  briga: [b('b', 'Defender', ['KeyE', 'KeyK'], 'E'), b('c', 'Cuecão', ['KeyQ', 'KeyL'], 'Q'), b('a', 'Bater', ['Space', 'KeyJ'], 'Espaço', true)],
};

let cartaz: THREE.Material | null = null;
/** O cartaz da feira, feito à mão pela turma do grêmio. */
function CARTAZ(): THREE.Material {
  if (cartaz) return cartaz;
  const c = document.createElement('canvas');
  [c.width, c.height] = [190, 240];
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffe28a';
  g.fillRect(0, 0, 190, 240);
  g.fillStyle = '#8a4fb0';
  g.fillRect(0, 0, 190, 62);
  g.textAlign = 'center';
  const t = (q: string, y: number, s: number, cor: string) => ((g.fillStyle = cor), (g.font = `900 ${s}px Arial`), g.fillText(q, 95, y));
  t('GRÊMIO', 44, 38, '#fff');
  t('FEIRA', 106, 40, '#c0392b');
  t('DO LICEU', 140, 30, '#c0392b');
  t('SÁBADO NO PÁTIO', 176, 18, '#1d1d1f');
  t('VENHA! TRAGA A FAMÍLIA', 205, 13, '#1d1d1f');
  const x = new THREE.CanvasTexture(c);
  x.colorSpace = THREE.SRGBColorSpace;
  return (cartaz = new THREE.MeshLambertMaterial({ map: x }));
}

const tarja = (g: CanvasRenderingContext2D, x: number, y: number, w: number, f: number, cor: string) => {
  g.fillStyle = 'rgba(255,255,255,.22)';
  g.fillRect(x, y, w, 20);
  g.fillStyle = cor;
  g.fillRect(x, y, w * f, 20);
};
const lata = (g: CanvasRenderingContext2D, x: number, y: number) => {
  risca(g, [[x - 26, y - 50], [x - 22, y + 24], [x + 22, y + 24], [x + 26, y - 50]], GIZ.azul, 4);
  risca(g, [[x - 32, y - 50], [x + 32, y - 50]], GIZ.azul, 5);
  risca(g, [[x - 25, y - 14], [x + 25, y - 14]], GIZ.azul, 2);
};
/** A explicação da primeira vez de cada coisa. */
const AULINHA: Record<string, (touch: boolean) => { titulo: string; quem: string; botao: string; folhas: Folha[] }> = {
  fuga: (touch) => ({
    titulo: 'Como fugir', quem: 'Dica do Dudu', botao: 'Correr!', folhas: [
      { texto: `Alguém te viu! ${touch ? 'Empurre o direcional até o fim para correr' : 'Segure Shift para correr'}. Você corre mais que eles, mas o FÔLEGO acaba: sem ele, eles alcançam.`, pinta: (g) => (bolaDeGiz(g, 130, 110, 1, 1.5), bolaDeGiz(g, 400, 110, 1, 1.5), setaDeGiz(g, 170, 110, 350, 110, GIZ.rosa), escreve(g, 'ele', 130, 175, 26, GIZ.rosa), escreve(g, 'você', 400, 175, 26, GIZ.amarelo), escreve(g, 'fôlego', 230, 34, 24, GIZ.azul), tarja(g, 280, 24, 160, 0.6, '#5fd07a')) },
      { texto: 'Dobre uma esquina ou entre numa sala: quando ninguém está VENDO você, a barra "Sumindo" enche. Cheia, eles desistem.', pinta: (g) => (risca(g, [[60, 90], [290, 90], [290, 20]], GIZ.branco, 5), risca(g, [[60, 170], [390, 170], [390, 20]], GIZ.branco, 5), bolaDeGiz(g, 100, 130, 1), setaDeGiz(g, 135, 130, 330, 130, GIZ.amarelo), setaDeGiz(g, 340, 125, 340, 50, GIZ.amarelo), escreve(g, 'Sumindo', 470, 60, 26, GIZ.azul), tarja(g, 415, 80, 110, 0.7, '#ffcf3a')) },
      { texto: 'Esconder é mais rápido: latas e caçambas do pátio de trás, armários do corredor e cabines do banheiro masculino. A seta mostra o mais perto. Mas não entre com ele olhando!', pinta: (g) => (lata(g, 150, 130), lata(g, 230, 130), risca(g, [[330, 50], [330, 170], [400, 170], [400, 50], [330, 50]], GIZ.verde, 4), risca(g, [[345, 70], [385, 70]], GIZ.verde, 3), escreve(g, 'lata', 190, 190, 24, GIZ.azul), escreve(g, 'armário', 365, 195, 24, GIZ.verde)) },
    ],
  }),
  bolinha: (touch) => ({
    titulo: 'Bolinha de papel', quem: 'Dica do Dudu', botao: 'Vamos lá!', folhas: [
      { texto: `Escolha o alvo com ${touch ? '"Outro alvo"' : 'E (ou A e D)'}. Segure ${touch ? '"Jogar"' : 'Espaço'} e solte quando o ponto estiver no VERDE: longe pede mais força.`, pinta: (g) => (bolaDeGiz(g, 110, 130, 1, 1.3), bolaDeGiz(g, 440, 110, 1, 1.3), risca(g, [[135, 100], [200, 60], [280, 45], [360, 60], [420, 90]], GIZ.branco, 3), tarja(g, 180, 170, 200, 1, 'rgba(255,255,255,.1)'), ((g.fillStyle = '#4fc070'), g.fillRect(280, 170, 40, 20))) },
      { texto: 'Só jogue com o professor VIRADO PARA A LOUSA. Um segundo antes de ele virar aparece o aviso. Se ele vir o braço levantado, a barra de desconfiança enche.', pinta: (g) => (bolaDeGiz(g, 160, 120, 1, 1.5), escreve(g, 'de costas: pode!', 160, 190, 26, GIZ.verde), bolaDeGiz(g, 400, 120, 1, 1.5), escreve(g, '! !', 400, 40, 34, GIZ.rosa), escreve(g, 'olhando: pare!', 400, 190, 26, GIZ.rosa)) },
    ],
  }),
  bomba: () => ({
    titulo: 'Bombinha de fedor', quem: 'Dica do Dudu', botao: 'Soltar!', folhas: [
      { texto: 'Solte na lixeira e saia em 5 SEGUNDOS. Todo mundo corre da sala de nariz tapado. Quem fica perto sai fedendo e vira suspeito.', pinta: (g) => (lata(g, 160, 130), escreve(g, '5', 160, 45, 50, GIZ.verde), bolaDeGiz(g, 300, 120, 3, 1.1), setaDeGiz(g, 400, 120, 500, 120, GIZ.amarelo)) },
      { texto: 'Antes de soltar, olhe em volta: se um professor ou o Seu Osvaldo vir, eles vêm direto atrás de você.', pinta: (g) => (bolaDeGiz(g, 180, 120, 1, 1.6), escreve(g, 'eu vi!', 180, 45, 32, GIZ.rosa), setaDeGiz(g, 220, 120, 380, 120, GIZ.rosa), bolaDeGiz(g, 420, 120, 1, 1.6)) },
    ],
  }),
  trote: (touch) => ({
    titulo: 'O armário do Tonhão', quem: 'Dica do Dudu', botao: 'Abrir!', folhas: [
      { texto: `O cadeado tem três números. O ponto vai e volta: aperte ${touch ? '"Girar"' : 'Espaço'} quando ele passar no VERDE. A cada número fica mais rápido e mais estreito.`, pinta: (g) => (risca(g, [[230, 70], [230, 40], [330, 40], [330, 70]], GIZ.branco, 7), risca(g, [[210, 70], [350, 70], [350, 170], [210, 170], [210, 70]], GIZ.amarelo, 5), escreve(g, '4  7  2', 280, 122, 38)) },
      { texto: 'Três erros e o cadeado trava com barulho. Se der certo, a farinha espera por ele lá dentro... e você finge que não viu nada.', pinta: (g) => (risca(g, [[200, 40], [200, 190], [300, 190], [300, 40], [200, 40]], GIZ.azul, 4), escreve(g, 'PUF!', 380, 110, 54, GIZ.branco), bolaDeGiz(g, 480, 120, 1, 1.4)) },
    ],
  }),
  sino: () => ({
    titulo: 'O sino fora de hora', quem: 'Dica do Dudu', botao: 'Tocar!', folhas: [
      { texto: 'Um toque e a escola inteira acha que é intervalo. Só dá uma vez por dia, e o Seu Osvaldo vem ver quem foi: toque e saia da entrada na hora!', pinta: (g) => (risca(g, [[220, 150], [240, 70], [280, 45], [320, 70], [340, 150], [220, 150]], GIZ.amarelo, 5), escreve(g, 'TRIIIM!', 440, 90, 44, GIZ.rosa)) },
    ],
  }),
  muro: () => ({
    titulo: 'Pular o muro', quem: 'Dica do Dudu', botao: 'Pular!', folhas: [
      { texto: 'Sobe na caçamba, passa a perna e pronto: rua! Serve para matar aula ou para fugir de uma perseguição. As aulas perdidas viram FALTA, e se alguém estiver vendo ele corre atrás.', pinta: (g) => (risca(g, [[330, 200], [330, 60], [360, 60], [360, 200]], GIZ.branco, 5), risca(g, [[220, 200], [220, 140], [320, 140], [320, 200]], GIZ.azul, 4), bolaDeGiz(g, 270, 105, 1, 1.1), setaDeGiz(g, 300, 60, 420, 60, GIZ.amarelo), escreve(g, 'rua', 460, 120, 34, GIZ.verde)) },
    ],
  }),
  briga: (touch) => ({
    titulo: 'Briga de escola', quem: 'Regras do pátio', botao: 'Valendo!', folhas: [
      { texto: `Sem arma e sem sangue. ${touch ? 'Ande com o direcional' : 'Ande com W A S D'}. Quando ele LEVANTAR O BRAÇO, segure ${touch ? '"Defender"' : 'E'}. Quando ele errar ou bater na sua guarda, é a sua vez.`, pinta: (g) => (bolaDeGiz(g, 180, 125, 1, 1.8), bolaDeGiz(g, 380, 125, 1, 1.8), risca(g, [[380, 115], [430, 60]], GIZ.rosa, 5), escreve(g, 'você', 180, 200, 24, GIZ.amarelo), escreve(g, 'levantou o braço!', 420, 30, 24, GIZ.rosa)) },
      { texto: `Bata com ${touch ? '"Bater"' : 'Espaço'}: soco, soco e empurrão. A marra dele acaba e ele fica TONTO por 5 segundos.`, pinta: (g) => (escreve(g, 'soco + soco + empurrão', 280, 60, 32, GIZ.amarelo), escreve(g, 'a marra dele', 280, 110, 24, GIZ.azul), tarja(g, 170, 130, 220, 0.15, '#ff8a5a')) },
      { texto: `Tonto, chegue perto e aperte ${touch ? '"CUECÃO!"' : 'Q'}. Depois aperte ${touch ? '"Puxar!"' : 'Espaço'} SEM PARAR até a cueca esticar toda. Se ele te pegar, faça o mesmo para escapar!`, pinta: (g) => (bolaDeGiz(g, 200, 130, 1, 1.6), bolaDeGiz(g, 360, 110, 1, 1.6), risca(g, [[230, 110], [290, 70], [345, 125]], GIZ.rosa, 6), escreve(g, 'CUECÃO!', 280, 32, 38, GIZ.amarelo)) },
    ],
  }),
  castigo: (touch) => ({
    titulo: 'Detenção', quem: 'Seu Osvaldo', botao: 'Varrer', folhas: [
      { texto: `Empurre as folhas com a vassoura até o círculo amarelo. ${touch ? 'Ande com o direcional' : 'Ande com W A S D'}: a vassoura vai na sua frente. Varreu tudo em um minuto, está perdoado.`, pinta: (g) => (risca(g, [[120, 50], [170, 170]], GIZ.amarelo, 6), risca(g, [[150, 175], [195, 160]], GIZ.amarelo, 12), escreve(g, '~ ~ ~', 270, 165, 40, GIZ.verde), setaDeGiz(g, 310, 165, 400, 165, GIZ.branco), risca(g, [[420, 165], [440, 145], [480, 145], [500, 165], [480, 185], [440, 185], [420, 165]], GIZ.amarelo, 4)) },
    ],
  }),
};
