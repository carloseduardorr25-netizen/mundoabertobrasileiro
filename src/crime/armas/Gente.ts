import * as THREE from 'three';
import type { Look } from '../../player/CharacterModel';
import { sorteia } from '../../world/comercio/util';
import { Alguem } from '../Alguem';
import type { Crime } from '../Crime';
import type { NomeArma } from './dados';
import { ArmaFeita, MEDIDA } from './modelos';
import { empunha, novaPosse, type Posse } from './pose';

const suave = (t: number) => THREE.MathUtils.smoothstep(t, 0, 1);
export type Situacao = 'assalto' | 'foge' | 'caido' | 'atira' | 'briga';
/** Quanto tira cada soco de quem revida, e de quanto em quanto tempo ele bate (s). */
const REVIDE = { dano: 6, entre: 0.95 };

/** Uma arma na mão de alguém que não é quem joga: sobe para mirar, dá o coice e atira. */
export class NaMao {
  readonly a: ArmaFeita;
  readonly posse: Posse = novaPosse();
  /** Está apontando? */
  mira = false;

  constructor(
    readonly q: Alguem,
    readonly nome: NomeArma = 'pistola',
  ) {
    this.a = new ArmaFeita(nome, true);
  }
  /** Depois da pose do corpo: põe as mãos na arma. `alto` = quanto o alvo está acima (rad). */
  update(dt: number, alto: number): void {
    const p = this.posse;
    p.mira += ((this.mira ? 1 : 0) - p.mira) * Math.min(1, dt * 9);
    p.coice = Math.max(0, p.coice - dt * 7);
    p.alto = alto;
    empunha(this.q.modelo, this.a, p);
  }
  get boca(): THREE.Vector3 {
    this.a.raiz.updateWorldMatrix(true, false);
    return this.a.raiz.localToWorld(new THREE.Vector3(...MEDIDA[this.nome].boca));
  }
  fim(): void {
    this.a.descarta();
  }
}

/** Alguém da rua no meio da confusão: assaltado, ferido correndo, caído, ou com uma arma na mão. */
export class Envolvido {
  t = 0;
  vida = 60;
  arma: NaMao | null = null;
  private tiros = 0;
  private espera = 1.1;
  private deitou = 0;
  private lado = 1;
  private gemeu = false;
  /** Desmaiou com soco: em que hora se levanta (e vai embora). */
  private levanta = Infinity;
  private golpe = 0;

  constructor(
    private c: Crime,
    readonly q: Alguem,
    public como: Situacao,
  ) {
    if (como === 'atira') this.arma = new NaMao(q);
  }

  /** Levou um tiro, um soco (`mao`) ou o susto de uma explosão. Devolve se caiu agora. */
  leva(dano: number, de: THREE.Vector3, mao = false): boolean {
    if (this.como === 'caido') return false;
    this.vida -= dano;
    if (this.vida <= 0) {
      this.cai(de, mao);
      return true;
    }
    this.q.a.faz('leva');
    if (this.como === 'atira' || (mao && this.como === 'briga')) return false;
    const { mulher, idosa } = this.q.modelo.jeito;
    // (só no primeiro soco: tem quem corra e tem quem revide)
    if (mao && this.vida > 40 && this.como !== 'foge' && !mulher && !idosa && Math.random() < 0.5) {
      this.como = 'briga';
      this.t = 0;
      this.espera = 0.8;
      this.c.ctx.hud.toast(sorteia(['"Ah, é assim? Pois vem!"', '"Agora tu vai ver, cabra!"', '"Bateu no homem errado!"']), 2.5);
    } else this.como = 'foge';
    return false;
  }

  /** Cai de costas para longe do tiro e fica no chão. */
  cai(de: THREE.Vector3, levanta = false): void {
    this.como = 'caido';
    this.t = 0;
    this.levanta = levanta ? 6 : Infinity;
    this.arma?.fim();
    this.arma = null;
    const { q } = this;
    q.a.gesto = '';
    q.a.base = 'parado';
    q.para();
    q.olhaPara(de);
    q.a.yaw = q.a.olha!;
    this.lado = Math.random() < 0.5 ? 1 : -1;
    const y = q.y;
    // (a parede atrás dele: cai para o outro lado)
    const [s, c] = [Math.sin(q.a.yaw), Math.cos(q.a.yaw)];
    const paraTras = this.c.policia.livre(q.x, y + 0.5, q.z, q.x - s * 1.9, y + 0.5, q.z - c * 1.9);
    q.cena = (dt) => {
      const volta = this.t > this.levanta;
      this.deitou = THREE.MathUtils.clamp(this.deitou + (volta ? -dt / 1.1 : dt / 0.62), 0, 1);
      if (volta && this.deitou <= 0) {
        // (levantou: vai embora com o que sobrou)
        this.levanta = Infinity;
        this.gemeu = false;
        this.como = 'foge';
        this.vida = 22;
        this.t = 0;
        return q.soltaDaCena();
      }
      const k = suave(this.deitou) ** 1.3;
      q.raiz.position.set(q.x, y + 0.13 * k, q.z);
      q.corpo.rotation.set((paraTras ? -1 : 1) * (Math.PI / 2) * k, q.a.yaw, 0, 'YXZ');
      q.modelo.pose('caido', dt, () => {
        q.modelo.deita();
        q.modelo.armL.rotation.set(-0.35, 0, -0.75);
        q.modelo.armR.rotation.set(0.15, 0, 0.35);
        q.modelo.elbowL.rotation.x = -0.7;
        q.modelo.legL.rotation.set(-0.35, 0, -0.12);
        q.modelo.kneeL.rotation.x = 0.8;
        q.modelo.head.rotation.y = 0.5 * this.lado;
        // respira
        q.modelo.spine.rotation.x += Math.sin(this.t * 2.2) * 0.012;
      });
      if (this.deitou > 0.8 && !this.gemeu) {
        this.gemeu = true;
        this.c.ctx.audio.oneShot('bump', q.pos);
      }
    };
  }

  update(dt: number): boolean {
    const { q, c } = this;
    const { player, hud } = c.ctx;
    const eu = player.feet();
    this.t += dt;
    const longe = q.longe(eu);
    const daqui = Math.atan2(q.x - eu.x, q.z - eu.z);
    if (this.como === 'assalto') {
      q.a.base = 'rende';
      q.olhaPara(eu);
      q.para();
      if (this.t > 3.4 || longe > 7) {
        this.como = 'foge';
        this.t = 0;
      }
    } else if (this.como === 'foge') {
      q.a.base = 'parado';
      // (atordoado, ainda não saiu do lugar)
      if (q.a.gesto === 'leva') q.para();
      else q.corre(daqui, longe < 45 ? (this.vida < 45 ? 3.4 : 5.2) : 2.6);
    } else if (this.como === 'briga') {
      q.a.base = 'parado';
      q.olhaPara(eu);
      if (longe > 12 || this.t > 25 || this.vida < 18 || !!c.cena || c.preso || c.m.garage.driving || c.arsenal.sacada || c.arsenal.vida.caiu) {
        this.como = 'foge';
        this.t = 0;
      } else if (longe > 1.15) q.vai(eu, 3.6, 1);
      else q.para();
      this.espera -= dt;
      if (this.golpe > 0 && (this.golpe -= dt) <= 0 && longe < 1.6 && q.a.gesto === 'soco') {
        c.ctx.audio.arma('soco', q.pos);
        c.arsenal.fere(REVIDE.dano, q.pos);
      } else if (longe < 1.3 && this.espera <= 0 && !q.a.gesto) {
        q.a.faz('soco');
        this.golpe = 0.16;
        this.espera = REVIDE.entre * (0.8 + Math.random() * 0.5);
      }
    } else if (this.como === 'atira') {
      const alvo = c.m.garage.driving;
      const some = this.tiros >= 5 || longe > 34 || this.t > 16 || !!c.cena || c.arsenal.vida.caiu;
      if (some) {
        this.arma?.fim();
        this.arma = null;
        this.como = 'foge';
        this.t = 0;
        return true;
      }
      q.a.base = 'parado';
      q.olhaPara(eu);
      const ve = longe < 26 && c.policia.livre(q.x, q.y + 1.4, q.z, eu.x, eu.y + 1.2, eu.z);
      if (!ve || longe > 14) q.vai(eu, 3.2, 8);
      else if (longe < 3.2) q.corre(daqui, 2.2);
      else q.para();
      this.arma!.mira = ve;
      this.espera -= dt;
      if (ve && this.espera <= 0 && Math.abs(Math.atan2(Math.sin(q.a.olha! - q.a.yaw), Math.cos(q.a.olha! - q.a.yaw))) < 0.3) {
        this.tiros++;
        this.espera = 0.75 + Math.random() * 0.7;
        c.arsenal.atiraEm(this.arma!, 11, 0.42, !!alvo);
        if (this.tiros === 5) hud.toast('Motorista: "Acabou a bala! Valha-me Deus!"', 3);
      }
    }
    q.update(dt);
    this.arma?.update(dt, Math.atan2(eu.y - q.y, Math.max(1, longe)));
    const { transito } = c.m;
    // some quando ninguém está olhando (quem caiu, a ambulância já levou)
    const some = this.como === 'caido' ? (this.t > 25 && (longe > 26 || transito.escondido(q.x, q.z))) || (longe > 90 && this.t > 20) || this.t > 90 : longe > 80 || (longe > 24 && this.t > 4 && transito.escondido(q.x, q.z));
    if (!some) return true;
    this.fim();
    return false;
  }
  fim(): void {
    this.arma?.fim();
    this.arma = null;
    this.q.fim();
  }
}

/** Todos os envolvidos de agora. */
export class Gente {
  readonly lista: Envolvido[] = [];
  constructor(private c: Crime) {}

  /** Quem passava na calçada para, e vira alguém que reage. */
  da(look: Look, x: number, z: number, rumo: number, como: Situacao): Envolvido {
    while (this.lista.length >= (this.c.m.celular ? 4 : 8)) this.lista.shift()!.fim();
    const e = new Envolvido(this.c, new Alguem(this.c.ctx, this.c.m.city.data, 'Morador', look, x, z, rumo), como);
    this.lista.push(e);
    return e;
  }
  /** O motorista, ou um policial, passa a ser cuidado aqui. */
  recebe(q: Alguem, como: Situacao): Envolvido {
    // (muita gente caída no chão: os mais antigos somem)
    const caidos = this.lista.filter((e) => e.como === 'caido');
    if (caidos.length >= (this.c.m.celular ? 3 : 7)) {
      this.lista.splice(this.lista.indexOf(caidos[0]), 1);
      caidos[0].fim();
    }
    const e = new Envolvido(this.c, q, como);
    this.lista.push(e);
    return e;
  }
  update(dt: number): void {
    for (const e of [...this.lista]) if (!e.update(dt)) this.lista.splice(this.lista.indexOf(e), 1);
  }
  limpa(): void {
    for (const e of this.lista.splice(0)) e.fim();
  }
}
export const FALA_DO_ASSALTO = () => sorteia(['"Calma, calma! Toma, é tudo que eu tenho!"', '"Não atira não! Leva!"', '"Ai meu Deus! Pega, pega!"', '"Era o dinheiro do pão... toma."']);
