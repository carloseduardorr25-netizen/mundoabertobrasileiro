import { lista, inteiro, type Dados } from '../core/Salvo';
import { brl } from '../economy/Wallet';
import { Atleta } from '../escola/esportes/Atleta';
import type { Pessoa } from '../world/comercio/gente';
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
/** Segundos para encher a sacola, e depois do alarme quanto demora cada estrela a mais. */
const ENCHE = 7;
const DEMORA = 25;
/** De que distância o dono se rende e enche a sacola (m): da porta de uma loja pequena já vale. */
const ALCANCE = 7;

type Fase = 'quieta' | 'rende' | 'foi';

/** Assaltar uma loja por dentro: sacar a arma, mandar encher a sacola e sair antes de a polícia fechar a rua. */
export class AssaltoLoja {
  private p: Planta | null = null;
  fase: Fase = 'quieta';
  /** Quanto da sacola já encheu (0 a 1). */
  enche = 0;
  /** Estrelas que esperam lá fora. */
  alarme = 0;
  private desde = 0;
  private hoje = new Map<number, number>();
  private dono: Pessoa | null = null;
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

  /** Hoje ela ainda não foi assaltada (a missão é nela). */
  libera(id: number): void {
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
    const p = m.interiores.dentro;
    if (p !== this.p) {
      // saiu: a conta chega na calçada
      const { alarme, onde } = this;
      this.limpa();
      this.aponta = this.ajudou = false;
      if (alarme && !p && !c.cena && !c.preso) {
        c.sobe(alarme, onde ? ctx.player.position.clone().set(onde.x, onde.y, onde.z) : undefined);
        c.policia.apressa();
      }
      if (p && CAIXA[p.s.tipo]) {
        this.p = p;
        this.dono = p.pessoas.find((q) => q.o.jeito === 'atende') ?? null;
        const porta = m.interiores.porta!;
        this.onde = { x: porta.x, y: porta.y, z: porta.z };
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
      ctx.hud.toast(`${this.p.s.dono}: "${sorteia(['Calma! Calma! Leva tudo!', 'Ai, meu Deus! Não atira, pelo amor de Deus!', 'Tá bom, tá bom! Eu abro o caixa!'])}"`, 4);
    }
    if (this.fase !== 'rende') return;
    if (this.hoje.get(this.p.s.id) === ctx.clock.day) {
      this.fase = 'foi';
      ctx.hud.toast(`${this.p.s.dono}: "Já me levaram tudo hoje! O caixa tá vazio!"`, 4);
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
    this.hoje.set(this.p.s.id, ctx.clock.day);
    const [de, ate] = CAIXA[this.p.s.tipo];
    const valor = Math.round((de + Math.random() * (ate - de)) / 100) * 100;
    ctx.wallet.earn(valor);
    ctx.audio.oneShot('gaveta', eu);
    if (!this.alarme) ctx.audio.oneShot('alarme', eu);
    this.alarme = Math.max(this.alarme, 2);
    this.desde = 0;
    c.fama(REPUTACAO.crime * 1.5);
    ctx.hud.toast(`Você levou ${brl(valor)} do caixa. O alarme tocou: saia daí!`, 5);
  }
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
    return { hoje: [...this.hoje].filter(([, d]) => d === day) };
  }
  volta(d: Dados): void {
    this.limpa();
    this.hoje = new Map(lista(d.hoje).slice(0, 60).map((q) => lista(q)).map(([id, dia]) => [inteiro(id, -1), inteiro(dia, -1)]));
  }
}
