import * as THREE from 'three';
import type { SomDeSirene } from '../core/Audio';
import { Atleta } from '../escola/esportes/Atleta';
import type { CharacterModel, Look } from '../player/CharacterModel';
import { MODELOS } from '../vehicles/catalogo';
import type { CenaDoCorpo } from '../vehicles/embarque';
import { Feito } from '../vehicles/oficina';
import { FECHADO } from '../vehicles/oficina/ficha';
import { molejo, rodado } from '../vehicles/rodas';
import { visitas, type Visita } from '../vehicles/visitas';
import { sorteia } from '../world/comercio/util';
import type { CtxServico, Planta } from '../world/servicos/Planta';
import { Alguem } from './Alguem';
import { CenaDeRua, suave, type LugarDoCarro, type MundoDaCena } from './Cena';

type V = THREE.Vector3;
const { half: [HX, , HZ] } = MODELOS.viatura.spec;
/** Por onde se entra atrás, e onde quem foi preso vai sentado (metros à esquerda, para cima e à frente). */
const SOLEIRA = -HZ - 0.55;
const NO_BAU = { y: 0.74, f: -1.62 };

type Etapa = 'rende' | 'algema' | 'leva' | 'entra' | 'fecha' | 'parte' | 'escuro' | 'cela' | 'fim';
const DURA: Record<Etapa, number> = { rende: 3.2, algema: 2.4, leva: 2.6, entra: 1.7, fecha: 1.5, parte: 2.4, escuro: 9, cela: 4.6, fim: 9 };

const ORDEM = ['Polícia! Levanta as mãos!', 'Perdeu! Mãos pra cima, onde eu possa ver!', 'Parado! Polícia! Levanta as mãos!'];
const ALGEMA = ['Devagar. Mãos pra trás. Você está preso.', 'Mãos pra trás. Tem o direito de ficar calado, visse?'];
const LEVA = ['Bora, pra viatura.', 'Anda. Cuidado com a cabeça.'];
const TRANCA = ['Fica aí e pensa na vida.', 'Pronto. Daqui a pouco o escrivão te chama.', 'Quietinho aí dentro.'];

export type MundoDaPrisao = MundoDaCena;
export type LugarDaViatura = LugarDoCarro;

/**
 * A cena de ser preso: mãos para cima, algema, o caminho até a traseira da viatura, a tampa que
 * fecha, a viatura indo embora e, depois do escuro, o portão da cela. Quem foi preso já está preso
 * quando ela começa: pular a cena (ou fechar o jogo no meio dela) não muda nada.
 */
export class CenaDaPrisao extends CenaDeRua implements Visita, CenaDoCorpo {
  acabou = false;
  readonly vel = 0;
  private etapa: Etapa = 'rende';
  private t = 0;
  private relogio = 0;
  /** O corpo de quem joga. */
  private eu = new Atleta(null, 'eu', 0, null);
  private y = 0;
  private onde: V | null = null;
  private guardas: Alguem[] = [];
  private feito: Feito;
  private sirene: SomDeSirene;
  private anda = 0;
  private livre = 0;
  private tampa = 0;
  private p: Planta | null = null;

  constructor(
    ctx: CtxServico,
    m: MundoDaPrisao,
    private farda: () => Look,
    perto: LugarDaViatura | null,
    /** Leva para dentro da cela (com a tela escura) e devolve a planta da delegacia. */
    private praCela: () => Planta,
    private fim: () => void,
  ) {
    super(ctx, m, 'viatura');
    const { player } = ctx;
    if (player.anchor) player.standUp();
    this.carro = this.lugar(perto);
    this.feito = new Feito(this.grupo, 'viatura', '#e8e5dc');
    this.grupo.name = 'viatura da prisão';
    ctx.b.scene.add(this.grupo);
    this.sirene = ctx.audio.sirene();
    this.assenta();
    this.livre = this.folga(1, 16);
    visitas.add(this);
    const eu = this.em(0.1, -HZ - 3.0);
    this.eu.poe(eu.x, eu.z, this.carro.rumo + Math.PI);
    this.eu.olha = this.carro.rumo + Math.PI;
    this.eu.base = 'parado';
    this.y = this.chao(eu.x, eu.z);
    this.prende(eu.setY(this.y));
    for (const [l, f] of [[1.15, -HZ - 1.0], [-1.25, -HZ - 0.9]]) {
      const q = this.em(l, f);
      const g = new Alguem(ctx, m.city.data, 'Policial', farda(), q.x, q.z, this.carro.rumo + Math.PI, this.chao(q.x, q.z));
      g.a.base = 'aponta';
      this.guardas.push(g);
    }
    m.cinema.abre(() => this.pula());
    m.cinema.corta();
    this.muda('rende');
  }

  /** Quem joga fica por conta da cena. */
  private prende(p: V): void {
    this.ctx.player.takePose({ kind: 'sit', pos: p.clone().setY(p.y + 0.45), yaw: this.eu.yaw, exit: p.clone(), cena: () => this });
  }

  // ------------------------------------------------------------ o lugar

  caixa(): { x: number; z: number; rumo: number; hx: number; hz: number } {
    const q = this.em(0, -2);
    return this.p ? { x: 1e6, z: 1e6, rumo: 0, hx: 0, hz: 0 } : { x: q.x, z: q.z, rumo: this.carro.rumo, hx: HX + 0.5, hz: HZ + 2.2 };
  }
  // ------------------------------------------------------------ as etapas

  private muda(e: Etapa): void {
    this.etapa = e;
    this.t = 0;
    const [a, b] = this.guardas;
    const { cinema } = this.m;
    const { audio } = this.ctx;
    const eu = (h: number) => () => this.pes().setY(this.pes().y + h);
    if (e === 'rende') {
      audio.oneShot('apito', eu(1)());
      cinema.fala(`Policial: "${sorteia(ORDEM)}"`);
      this.filma(eu(1.25), [[1.7, -HZ - 6.6, 1.35], [-1.7, -HZ - 6.6, 1.35], [0.4, -HZ - 6.8, 1.6], [3.6, -HZ - 5.0, 1.5], [-3.6, -HZ - 5.0, 1.5]], 0.06, 46);
    } else if (e === 'algema') {
      cinema.fala(`Policial: "${sorteia(ALGEMA)}"`);
      a.a.base = 'conduz';
      b.a.base = 'parado';
      this.filma(eu(1.2), [[2.6, -HZ - 3.9, 1.5], [-2.6, -HZ - 3.9, 1.5], [2.4, -HZ - 1.8, 1.6], [-2.4, -HZ - 1.8, 1.6]], 0.08, 42);
    } else if (e === 'leva') {
      cinema.fala(`Policial: "${sorteia(LEVA)}"`);
      this.eu.base = 'algemado';
      this.eu.olha = this.carro.rumo;
      this.filma(() => this.em(0, (this.frente(this.eu) - HZ - 0.2) / 2, 1.0), [[3.9, -HZ - 2.4, 1.5], [-3.9, -HZ - 2.4, 1.5], [2.6, -HZ - 4.4, 1.7], [-2.6, -HZ - 4.4, 1.7]], 0.05, 44);
    } else if (e === 'entra') {
      cinema.fala('');
      this.filma(() => this.em(0, -HZ + 0.1, 0.95), [[0.75, -HZ - 3.7, 1.6], [-0.75, -HZ - 3.7, 1.6], [0, -HZ - 2.8, 1.75]], 0.05, 44);
    } else if (e === 'fecha') {
      a.a.base = 'parado';
      b.a.base = 'mexe';
    } else if (e === 'parte') {
      for (const g of this.guardas) g.raiz.visible = false;
      this.sirene.on = true;
      audio.oneShot('ignite', this.em(0, 0, 1));
      this.filma(() => this.em(0, this.andou - 0.6, 1.1), [[2.6, -HZ - 3.6, 1.0], [-2.6, -HZ - 3.6, 1.0], [0, -HZ - 4.4, 1.5]], 0, 44);
    } else if (e === 'escuro') {
      cinema.fala('');
      this.ctx.hud.fade('Você foi preso', () => {
        if (this.acabou) return;
        this.naDelegacia();
      }, 1500);
    } else if (e === 'cela') {
      cinema.fala('');
    }
  }

  /** Do outro lado do escuro: a cela, com o portão ainda aberto. */
  private naDelegacia(): void {
    const { ctx } = this;
    this.recolhe();
    ctx.player.standUp();
    const p = (this.p = this.praCela());
    const { W, D } = p.o;
    this.y = p.origem.y;
    const pe = p.em(W / 2 - 2.0, 0, -D + 1.75);
    this.eu.poe(pe.x, pe.z, 0);
    this.eu.olha = 0;
    this.eu.base = 'cabisbaixo';
    this.prende(pe);
    p.portao?.(1);
    const l = p.em(W / 2 - 2.0, 0, -D + 3.35);
    const g = new Alguem(ctx, this.m.city.data, 'Policial', this.farda(), l.x, l.z, Math.PI, p.origem.y);
    g.a.base = 'mexe';
    g.a.olha = Math.PI;
    g.cena = (dt) => {
      g.a.passo(dt);
      g.raiz.position.set(g.a.u, p.origem.y, g.a.w);
      g.corpo.rotation.set(0, g.a.yaw, 0);
      g.a.posa(g.modelo, dt);
    };
    g.raiz.userData.dentro = true;
    g.cena(0);
    this.guardas = [g];
    this.muda('cela');
    const alvo = p.em(W / 2 - 1.75, 1.15, -D + 1.9);
    this.corta(p.em(W / 2 - 4.1, 1.75, -D + 5.1), () => alvo, 0.05, 50);
  }

  /** Some tudo o que era da rua. */
  private recolhe(): void {
    visitas.delete(this);
    for (const g of this.guardas) g.fim();
    this.guardas = [];
    if (this.grupo.parent) {
      this.feito.descarta();
      this.grupo.removeFromParent();
      this.ctx.audio.cala(this.sirene);
    }
  }

  pula(): void {
    if (this.acabou) return;
    if (this.etapa === 'cela') return this.termina();
    // (já escurecendo: a cela vem sozinha)
    if (this.etapa === 'escuro' || this.p) return;
    this.m.cinema.corta();
    this.naDelegacia();
    this.termina();
  }

  /** Acaba já, sem levar para lugar nenhum (outro jogo vai começar). */
  larga(): void {
    if (this.acabou) return;
    this.acabou = true;
    this.recolhe();
    this.p?.portao?.(0);
    this.ctx.player.standUp();
    this.m.cinema.fecha();
  }

  private termina(): void {
    this.p?.portao?.(0);
    this.larga();
    this.fim();
  }

  update(dt: number): void {
    if (this.acabou || !dt) return;
    this.t += dt;
    this.relogio += dt;
    const { t, eu, etapa: e } = this;
    const { audio } = this.ctx;
    const [a, b] = this.guardas;
    const r = this.carro.rumo;
    if (e === 'rende') {
      if (t > 0.75) eu.base = 'rende';
      if (t > 1.5) this.passo(a.a, this.em(0.55, -HZ - 2.35), 1.1);
      a.a.olha = b.a.olha = r + Math.PI;
    } else if (e === 'algema') {
      if (t > 0.7) eu.base = 'algemado';
      if (t > 1.0) this.uma('algema', () => audio.oneShot('click', this.pes()));
      this.passo(a.a, this.em(0.35, -HZ - 2.38), 1);
      a.a.olha = r + Math.PI;
      // o outro abre a tampa
      this.passo(b.a, this.em(-1.15, -HZ - 0.25), 1.4);
      b.a.olha = r;
      if (t > 1.3) this.uma('abre', () => audio.oneShot('door', this.em(0, -HZ, 1)));
      this.tampa = suave((t - 1.3) / 0.8);
    } else if (e === 'leva') {
      this.passo(eu, this.em(0, SOLEIRA), t > 0.35 ? 1.35 : 0);
      // (espera quem foi preso passar e vai junto, meio passo atrás)
      const f = this.frente(eu) - 0.55;
      a.a.base = f > this.frente(a.a) - 0.12 ? 'conduz' : 'parado';
      this.passo(a.a, this.em(0.5, Math.max(f, this.frente(a.a))), 1.6);
      a.a.olha = r;
      b.a.base = 'parado';
      b.a.olha = r - 0.9;
      this.tampa = 1;
    } else if (e === 'entra') {
      // sobe de costas, abaixando a cabeça, e fica sentado lá dentro
      const k = suave(t / 1.25);
      const [de, ate] = [this.em(0, SOLEIRA), this.em(0, NO_BAU.f)];
      eu.qu = eu.qw = 0;
      eu.olha = r + Math.PI;
      eu.base = k > 0.3 ? 'bau' : 'algemado';
      const chao = this.chao(de.x, de.z);
      // (sentado, quem encosta no fundo é o quadril)
      this.onde = de.lerp(ate, k).setY(THREE.MathUtils.lerp(chao, this.grupo.position.y + NO_BAU.y - 0.8, suave(k * 1.25)));
      a.a.base = t > 0.35 ? 'parado' : 'conduz';
      this.passo(a.a, this.em(1.3, -HZ - 0.45), t > 0.35 ? 1.3 : 0);
      a.a.olha = r - 0.7;
    } else if (e === 'fecha') {
      this.passo(b.a, this.em(-0.8, -HZ - 0.55), 1);
      b.a.olha = r + 0.5;
      this.tampa = 1 - suave((t - 0.25) / 0.6);
      if (t > 0.8) this.uma('fecha', () => audio.oneShot('door', this.em(0, -HZ, 1)));
    } else if (e === 'parte') {
      this.anda = Math.min(this.anda + 3.4 * dt, Math.sqrt(2 * 7 * Math.max(0, this.livre - this.andou)));
      this.andou += this.anda * dt;
      this.onde = this.em(0, NO_BAU.f + this.andou, NO_BAU.y - 0.8);
    } else if (e === 'escuro' && !this.p) {
      this.andou = Math.min(this.livre, this.andou + this.anda * dt);
      this.onde = this.em(0, NO_BAU.f + this.andou, NO_BAU.y - 0.8);
    } else if (e === 'cela' && this.p) {
      const p = this.p;
      p.portao?.(1 - suave((t - 0.7) / 0.8));
      if (t > 1.4) this.uma('tranca', () => {
        audio.oneShot('door', this.pes());
        this.m.cinema.fala(`Policial: "${sorteia(TRANCA)}"`);
      });
      if (t > 1.9) {
        this.uma('chave', () => audio.oneShot('click', this.pes()));
        // vai embora pelo salão
        a.a.base = 'parado';
        a.a.olha = null;
        this.passo(a.a, p.em(p.o.W / 2 - 1.4, 0, -2.9), t > 2.4 ? 1.3 : 0);
      }
    }
    if (!this.p) {
      this.assenta();
      this.feito.mexe({ ...FECHADO, parado: this.anda ? 0 : 1, roda: this.andou / this.feito.ficha.raio, tampa: this.tampa });
      molejo(rodado('viatura')!, this.grupo.matrixWorld, this.feito.pecas);
      const q = (this.relogio * 1.9) % 1;
      const pisca = (w: number) => (w < 0.36 && w % 0.18 < 0.11 ? 3 : 0);
      this.feito.acesos.z = pisca(q);
      this.feito.acesos.w = pisca((q + 0.5) % 1);
      this.sirene.pos.copy(this.grupo.position).y += 1;
    }
    eu.passo(dt);
    for (const g of this.guardas) g.update(dt);
    if (this.t < DURA[e]) return;
    if (e === 'cela') return this.termina();
    const ordem: Etapa[] = ['rende', 'algema', 'leva', 'entra', 'fecha', 'parte', 'escuro'];
    const i = ordem.indexOf(e);
    if (i < ordem.length - 1) this.muda(ordem[i + 1]);
  }

  // ------------------------------------------------------------ o corpo de quem joga

  private pes(): V {
    if (this.onde && !this.p) return this.onde.clone();
    return new THREE.Vector3(this.eu.u, this.y, this.eu.w);
  }
  poe(root: THREE.Object3D, modelo: THREE.Object3D, look: CharacterModel, dt: number): void {
    if (!this.p && !this.onde) this.y += (this.chao(this.eu.u, this.eu.w) - this.y) * Math.min(1, dt * 12);
    root.position.copy(this.pes());
    modelo.rotation.set(0, this.eu.yaw, 0);
    this.eu.posa(look, dt);
  }
  mira(): V {
    return this.pes().setY(this.pes().y + 1.1);
  }
}
