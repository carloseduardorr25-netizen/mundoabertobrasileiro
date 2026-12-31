import { lista, inteiro, type Dados } from '../core/Salvo';
import { brl } from '../economy/Wallet';
import { Atleta } from '../escola/esportes/Atleta';
import type { Atendente } from '../world/comercio/gente';
import { sorteia } from '../world/comercio/util';
import type { Planta } from '../world/servicos/Planta';
import type { EstadoDaMissao } from '../ui/Missao';
import type { Crime } from './Crime';
import { ARMA } from './armas/dados';
import { REPUTACAO } from './dados';

/** Lojas que dá para assaltar, e quanto tem no caixa (centavos, de, até). */
const CAIXA: Record<string, readonly [number, number]> = {
  bodega: [4500, 9000], padaria: [4000, 8000], sorveteria: [3000, 6500], acougue: [5000, 9500], papelaria: [3000, 6000], variedades: [5000, 10000], locadora: [3000, 6500],
  lanhouse: [3000, 6000], salao: [3000, 6500], farmacia: [7000, 13000], roupas: [6000, 12000], calcados: [6000, 12000], material: [8000, 14000], eletronicos: [9000, 16000], loterica: [12000, 20000],
};
/** O mesmo, nas lojas da avenida do começo (abertas para a rua). */
const NA_RUA: Record<string, readonly [number, number]> = {
  bodega: [4500, 9000], padaria: [4000, 8000], fliperama: [3000, 6000], locadora: [3000, 6500], lanhouse: [3000, 6000], bar: [4000, 8000], farmacia: [7000, 13000], restaurante: [5000, 9500], salao: [3000, 6500],
};
/** A loja onde quem joga está agora. */
interface Loja {
  id: number | string;
  dono: string;
  caixa: readonly [number, number];
  pessoas: Atendente[];
  /** Onde a polícia procura quando ele sai. */
  porta: { x: number; y: number; z: number };
}
/** Segundos para encher a sacola, e depois do alarme quanto demora cada estrela a mais. */
const ENCHE = 7;
const DEMORA = 25;
/** De que distância o dono se rende e enche a sacola (m): da porta de uma loja pequena já vale. */
const ALCANCE = 7;

const chave = (id: unknown): number | string => (typeof id === 'string' ? id.slice(0, 20) : inteiro(id, -1));
type Fase = 'quieta' | 'rende' | 'foi';

/** Assaltar uma loja por dentro: sacar a arma, mandar encher a sacola e sair antes de a polícia fechar a rua. */
export class AssaltoLoja {
  private p: Loja | null = null;
  /** Quem já foi assaltado alguma vez: nunca mais dá emprego. */
  readonly roubadas = new Set<number | string>();
  fase: Fase = 'quieta';
  /** Quanto da sacola já encheu (0 a 1). */
  enche = 0;
  /** Estrelas que esperam lá fora. */
  alarme = 0;
  private desde = 0;
  private hoje = new Map<number | string, number>();
  private dono: Atendente | null = null;
  private a = new Atleta(null, 'dono', 0, null);
  private onde: { x: number; y: number; z: number } | null = null;

  constructor(private c: Crime) {}

  /** Aqui dentro dá para sacar a arma? */
  deixa(p: Planta): boolean {
    return !!CAIXA[p.s.tipo] && !this.c.m.ocupado();
  }
  private limpa(): void {
    for (const q of this.p?.pessoas ?? []) q.manda = null;
    this.p = this.dono = null;
    this.fase = 'quieta';
    this.enche = this.desde = this.alarme = 0;
  }

  /** Em qual loja está (de dentro de um serviço ou da avenida). */
  private aqui(): Loja | null {
    const { interiores, lojas } = this.c.m;
    const p = interiores.dentro;
    if (p) {
      const caixa = CAIXA[p.s.tipo];
      const { x, y, z } = interiores.porta!;
      return caixa ? { id: p.s.id, dono: p.s.dono, caixa, pessoas: p.pessoas, porta: { x, y, z } } : null;
    }
    const eu = this.c.ctx.player.feet();
    if (eu.z > -8 || eu.z < -20 || this.c.m.ocupado()) return null;
    const l = lojas.find((q) => q.open && q.inside(eu));
    return l && NA_RUA[l.o.id] ? { id: l.o.id, dono: l.o.owner, caixa: NA_RUA[l.o.id], pessoas: l.pessoas, porta: { x: l.o.cx, y: l.F, z: l.zf + 1.5 } } : null;
  }
  /** Está dentro de uma loja que dá para assaltar? */
  get dentro(): boolean {
    return !!this.p;
  }
  /** Hoje ela ainda não foi assaltada (a missão é nela). */
  libera(id: number | string): void {
    this.hoje.delete(id);
  }
  /** Está com uma arma que dá para apontar? */
  get armado(): boolean {
    const { sacada, atual } = this.c.arsenal;
    return sacada && !!atual && ARMA[atual].jeito !== 'joga';
  }
  /** Já começou: ninguém fecha a loja no meio do assalto. */
  get tranca(): boolean {
    return !!this.p && (this.fase !== 'quieta' || !!this.c.bonde.missao);
  }
  get lugarDoDono(): { x: number; y: number; z: number } | null {
    return this.dono?.o.pos ?? null;
  }
  /** Na missão, quem está junto manda encher a sacola quando quem joga demora demais. */
  ajuda(dt: number): void {
    this.rende();
    if (this.fase === 'rende' && !this.aponta) (this.enche = Math.min(1, this.enche + dt / ENCHE)), (this.a.base = 'mexe'), (this.ajudou = true);
  }
  private ajudou = false;
  /** Tiro dentro da loja: o alarme dispara na hora. */
  ouviuTiro(): void {
    if (!this.p) return;
    if (!this.alarme) this.c.ctx.hud.toast('O tiro assustou a rua inteira. Já ligaram pra polícia!', 4);
    this.alarme = Math.max(this.alarme, 2);
    this.rende();
  }

  private rende(): void {
    if (this.fase !== 'quieta' || !this.p) return;
    this.fase = 'rende';
    const { player } = this.c.ctx;
    this.a.base = 'rende';
    for (const q of this.p.pessoas) {
      const a = q === this.dono ? this.a : new Atleta(null, '', 0, null);
      if (q !== this.dono && q.o.jeito !== 'atende' && q.o.jeito !== 'olha') continue;
      a.base = 'rende';
      q.manda = (m, dt) => {
        a.t += dt;
        a.posa(m, dt);
        const alvo = Math.atan2(player.position.x - q.o.pos.x, player.position.z - q.o.pos.z);
        const d = Math.atan2(Math.sin(alvo - m.group.rotation.y), Math.cos(alvo - m.group.rotation.y));
        m.group.rotation.y += d * Math.min(1, dt * 7);
      };
    }
  }

  update(dt: number): void {
    const { c } = this;
    const { ctx, m } = c;
    const p = this.aqui();
    if (p?.id !== this.p?.id) {
      // saiu: a conta chega na calçada
      const { alarme, onde } = this;
      this.limpa();
      this.aponta = this.ajudou = false;
      if (alarme && !p && !c.cena && !c.preso) {
        c.sobe(alarme, onde ? ctx.player.position.clone().set(onde.x, onde.y, onde.z) : undefined);
        c.policia.apressa();
      }
      if (p) {
        this.p = p;
        this.dono = p.pessoas.find((q) => q.o.jeito === 'atende') ?? null;
        this.onde = p.porta;
      }
    }
    if (!this.p || !this.dono || c.preso) return;
    if (this.alarme) {
      this.desde += dt;
      if (this.desde > DEMORA && this.alarme < 4) {
        this.desde = 0;
        this.alarme++;
        ctx.audio.oneShot('sirene', ctx.player.position);
        ctx.hud.toast('A sirene tá chegando. Sai logo daí!', 3);
      }
    }
    const eu = ctx.player.position;
    const { pos } = this.dono.o;
    const longe = Math.hypot(eu.x - pos.x, eu.z - pos.z);
    const { armado } = this;
    if (armado && this.fase === 'quieta' && longe < ALCANCE) {
      this.rende();
      ctx.audio.oneShot('bump', eu);
      ctx.hud.toast(`${this.p.dono}: "${sorteia(['Calma! Calma! Leva tudo!', 'Ai, meu Deus! Não atira, pelo amor de Deus!', 'Tá bom, tá bom! Eu abro o caixa!'])}"`, 4);
    }
    if (this.fase !== 'rende') return;
    if (this.hoje.get(this.p.id) === ctx.clock.day) {
      this.fase = 'foi';
      ctx.hud.toast(`${this.p.dono}: "Já me levaram tudo hoje! O caixa tá vazio!"`, 4);
      return;
    }
    const c0 = m.camera.position;
    const olha = Math.atan2(pos.x - c0.x, pos.z - c0.z) - (m.cam.yaw + Math.PI);
    this.aponta = armado && longe < ALCANCE + 0.5 && Math.cos(olha) > 0.6;
    this.a.base = this.aponta || this.ajudou ? 'mexe' : 'rende';
    if (this.aponta) this.enche = Math.min(1, this.enche + dt / ENCHE);
    else if (!this.ajudou) return;
    this.ajudou = false;
    if (this.enche < 1) return;
    this.fase = 'foi';
    this.a.base = 'rende';
    this.hoje.set(this.p.id, ctx.clock.day);
    this.roubadas.add(this.p.id);
    if (this.p.id === 'padaria') this.demite?.();
    const [de, ate] = this.p.caixa;
    const valor = Math.round((de + Math.random() * (ate - de)) / 100) * 100;
    ctx.wallet.earn(valor);
    ctx.audio.oneShot('gaveta', eu);
    if (!this.alarme) ctx.audio.oneShot('alarme', eu);
    this.alarme = Math.max(this.alarme, 2);
    this.desde = 0;
    c.fama(REPUTACAO.crime * 1.5);
    ctx.radio?.conta('assalto', eu, `a loja de ${this.p.dono}`);
    ctx.hud.toast(`Você levou ${brl(valor)} do caixa. O alarme tocou: saia daí!`, 5);
  }
  /** A Dona Fátima manda embora quem trabalha com ela e assalta a padaria. */
  demite: (() => void) | null = null;
  /** A arma está virada para ele agora. */
  aponta = false;

  /** Para a faixa da tela, quando o assalto é por conta própria. */
  get tela(): EstadoDaMissao | null {
    if (!this.p || this.fase === 'quieta') return null;
    if (this.fase === 'rende') return { titulo: 'Assalto', texto: 'Aponte para quem está no caixa', dica: this.aponta ? 'Continue apontando até a sacola encher' : 'Chegue perto do balcão e vire para ele, com a arma na mão', barra: this.enche };
    return this.alarme ? { titulo: 'Assalto', texto: 'Saia da loja e fuja', dica: 'Quanto mais demorar, mais polícia chega', barra: this.alarme < 4 ? 1 - this.desde / DEMORA : null, urgente: true } : null;
  }

  guarda(): Dados {
    const { day } = this.c.ctx.clock;
    return { hoje: [...this.hoje].filter(([, d]) => d === day), roubadas: [...this.roubadas] };
  }
  volta(d: Dados): void {
    this.limpa();
    this.hoje = new Map(lista(d.hoje).slice(0, 60).map((q) => lista(q)).map(([id, dia]) => [chave(id), inteiro(dia, -1)]));
    this.roubadas.clear();
    for (const id of lista(d.roubadas).slice(0, 200)) this.roubadas.add(chave(id));
  }
}
