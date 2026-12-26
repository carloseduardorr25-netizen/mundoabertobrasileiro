import * as THREE from 'three';
import type { Look } from '../../player/CharacterModel';
import { SENTADO } from '../../player/CharacterModel';
import type { Vehicle } from '../../vehicles/Vehicle';
import { Alguem } from '../Alguem';
import type { Crime } from '../Crime';
import type { Corpo } from '../armas/Arsenal';
import type { NomeArma } from '../armas/dados';
import { NaMao } from '../armas/Gente';

export type Lado = 'bonde' | 'trilho' | 'alvo';
/** Quem pode levar tiro de um membro. */
export type Rival = Corpo & { eu?: boolean };

/** Dano, chance de perto, tiros por sequência e tempo entre eles, para cada arma na mão de alguém. */
const TIRO: Partial<Record<NomeArma, { dano: number; chance: number; serie: number; entre: number }>> = {
  pistola: { dano: 8, chance: 0.42, serie: 3, entre: 0.42 },
  mini: { dano: 4, chance: 0.3, serie: 7, entre: 0.1 },
  sub: { dano: 5, chance: 0.34, serie: 6, entre: 0.12 },
  fuzil: { dano: 8, chance: 0.36, serie: 5, entre: 0.15 },
};
const gira = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Alguém de uma facção: fica no ponto, anda, entra no carro e, quando precisa, atira. */
export class Membro {
  readonly q: Alguem;
  arma: NaMao | null = null;
  como: 'posto' | 'luta' | 'vai' | 'carro' | 'some' | 'corre' = 'posto';
  vida: number;
  caiu = false;
  /** Parou de atirar por um instante: levou um tiro. */
  private tonto = 0;
  private alvo: Rival | null = null;
  private escolhe = 0;
  private atira = 0.8 + Math.random();
  private serie = 2;
  private lado2 = 0;
  private ladoT = 1 + Math.random() * 2;
  private ve = false;
  private olhaEm = 0;
  private destino: { x: number; z: number; v: number; chega: number; fim?: () => void } | null = null;
  /** Onde fica quando não tem ninguém para enfrentar. */
  casa: { x: number; z: number; rumo: number };

  constructor(
    private c: Crime,
    readonly nome: string,
    readonly lado: Lado,
    look: Look,
    x: number,
    z: number,
    rumo: number,
    private rivais: (m: Membro) => Rival[],
    vida = 70,
  ) {
    this.q = new Alguem(c.ctx, c.m.city.data, nome, look, x, z, rumo);
    // (pela luneta se vê gente bem mais longe que o normal)
    if (lado === 'alvo') this.q.raiz.userData.sempre = true;
    this.casa = { x, z, rumo };
    this.vida = vida;
  }

  pega(n: NomeArma | null): void {
    if (this.arma?.nome === n) return;
    this.arma?.fim();
    this.arma = n ? new NaMao(this.q, n) : null;
  }
  luta(arma: NomeArma): void {
    this.pega(arma);
    this.como = 'luta';
  }
  vai(p: { x: number; z: number }, v = 4.4, chega = 0.5, fim?: () => void): void {
    this.como = 'vai';
    this.destino = { x: p.x, z: p.z, v, chega, fim };
  }
  corre(): void {
    this.pega(null);
    this.como = 'corre';
  }

  // ------------------------------------------------------------ no carro

  /** Vai até a porta e senta no lugar (0 = na frente, 1 e 2 = atrás). */
  entraNoCarro(v: Vehicle, lugar: number): void {
    const s = lugar === 2 ? 1 : -1;
    const l = v.left();
    const f = v.forward();
    const fz = v.spec.seat.z - (lugar ? 0.7 : 0);
    const k = (v.spec.half[0] + 0.45) * s;
    this.vai({ x: v.position.x + l.x * k + f.x * fz, z: v.position.z + l.z * k + f.z * fz }, 4.6, 0.7, () => this.senta(v, lugar));
  }
  private no: Vehicle | null = null;
  senta(v: Vehicle, lugar: number): void {
    const { seat } = v.spec;
    this.no = v;
    this.como = 'carro';
    this.pega(null);
    this.c.ctx.audio.oneShot('door', v.position);
    const { q } = this;
    q.para();
    v.group.add(q.raiz);
    const x = lugar === 2 ? seat.x * 0.9 : -seat.x * (lugar ? 0.9 : 1);
    q.raiz.position.set(x, seat.y - SENTADO, seat.z - (lugar ? 0.82 : 0));
    q.raiz.rotation.set(0, 0, 0);
    q.corpo.rotation.set(0, 0, 0);
    q.cena = (dt) => {
      q.modelo.pose('senta', dt, () => q.modelo.senta());
      [q.a.u, q.a.w, q.y] = [v.position.x, v.position.z, v.position.y];
    };
  }
  /** Desce do carro e fica do lado da porta. */
  desce(lugar: number): void {
    const v = this.no;
    if (!v) return;
    const s = lugar === 2 ? 1 : -1;
    const l = v.left();
    const f = v.forward();
    const fz = v.spec.seat.z - (lugar ? 0.7 : 0);
    const k = (v.spec.half[0] + 0.55) * s;
    const { q } = this;
    this.no = null;
    this.c.ctx.b.scene.add(q.raiz);
    q.a.poe(v.position.x + l.x * k + f.x * fz, v.position.z + l.z * k + f.z * fz, v.heading);
    q.y = v.position.y;
    q.cena = null;
    this.como = 'posto';
    this.casa = { x: q.x, z: q.z, rumo: v.heading };
    this.c.ctx.audio.oneShot('door', v.position);
  }
  get noCarro(): boolean {
    return this.como === 'carro';
  }
  /** Some da vista (entrou na loja) ou volta por onde sumiu. */
  mostra(sim: boolean, em?: { x: number; z: number; rumo: number }): void {
    this.q.raiz.visible = sim;
    if (em) {
      this.q.a.poe(em.x, em.z, em.rumo);
      this.casa = em;
    }
    this.como = sim ? 'posto' : 'some';
  }

  /** Dentro de uma loja: parado num lugar, com a arma apontada para `rumo`. */
  ficaDentro(p: THREE.Vector3, rumo: number): void {
    const { q } = this;
    this.como = 'posto';
    this.dentro = true;
    q.raiz.visible = true;
    q.raiz.userData.dentro = true;
    this.pega('pistola');
    q.cena = (dt) => {
      q.para();
      q.a.t += dt;
      [q.a.u, q.a.w, q.y] = [p.x, p.z, p.y];
      q.a.base = 'parado';
      q.raiz.position.copy(p);
      q.corpo.rotation.set(0, rumo, 0);
      q.a.posa(q.modelo, dt);
    };
  }
  private dentro = false;
  saiDeDentro(): void {
    if (!this.dentro) return;
    this.dentro = false;
    this.q.cena = null;
    this.q.raiz.userData.dentro = false;
    this.mostra(false);
  }

  // ------------------------------------------------------------ levar tiro

  get corpo(): Corpo {
    const { q } = this;
    return { x: q.x, y: q.y, z: q.z, alto: 1.76, raio: 0.29, leva: (n, de) => this.leva(n, de, true) };
  }
  /** Quem foi avisado de que caiu (`eu`: foi quem joga). */
  aoCair: ((eu: boolean) => void) | null = null;
  aoLevar: ((eu: boolean) => void) | null = null;
  leva(n: number, de: THREE.Vector3, eu: boolean): void {
    if (this.caiu || this.como === 'carro' || this.como === 'some') return;
    if (eu && this.lado === 'bonde') return void this.aoLevar?.(true);
    this.vida -= n;
    if (eu) this.c.arsenal.acertos++;
    this.aoLevar?.(eu);
    if (this.vida > 0) {
      this.q.a.faz('leva');
      this.tonto = 0.5;
      return;
    }
    this.caiu = true;
    this.arma?.fim();
    this.arma = null;
    this.c.arsenal.gente.recebe(this.q, 'foge').cai(de);
    this.aoCair?.(eu);
  }

  // ------------------------------------------------------------ cada quadro

  update(dt: number): void {
    if (this.caiu || this.como === 'some') return;
    const { q, c } = this;
    if (this.como === 'carro') return q.update(dt);
    this.tonto = Math.max(0, this.tonto - dt);
    const eu = c.ctx.player.feet();
    let alto = 0;
    if (this.como === 'luta') alto = this.briga(dt);
    else if (this.como === 'vai' && this.destino) {
      const d = this.destino;
      q.a.base = 'parado';
      if (q.vai(d, d.v, d.chega) < d.chega + 0.15) {
        this.destino = null;
        this.como = 'posto';
        this.casa = { x: q.x, z: q.z, rumo: q.a.yaw };
        d.fim?.();
      }
    } else if (this.como === 'corre') {
      const p = c.ctx.player.position;
      q.a.base = 'parado';
      q.corre(Math.atan2(q.x - p.x, q.z - p.z), 5);
    } else {
      // no ponto: olha para quem chega
      if (this.arma) this.arma.mira = this.dentro;
      q.vai(this.casa, 1.5, 0.4);
      const d = q.longe(eu);
      if (Math.hypot(q.a.vu, q.a.vw) < 0.3) d < 6 && d > 0.3 && !c.m.interiores.dentro ? q.olhaPara(eu) : (q.a.olha = this.casa.rumo);
    }
    // (enquanto uma conversa usa o corpo dele, a cena manda)
    if (!this.ocupadoEmCena) q.update(dt);
    this.arma?.update(dt, alto);
  }
  ocupadoEmCena = false;

  /** O tiroteio: escolhe o rival, chega perto, dá um passo de lado e atira em sequência. Devolve a altura da mira. */
  private briga(dt: number): number {
    const { q, c } = this;
    const { policia } = c;
    const w = this.arma!;
    q.a.base = 'parado';
    if ((this.escolhe -= dt) <= 0) {
      this.escolhe = 0.7;
      let m = Infinity;
      this.alvo = null;
      for (const r of this.rivais(this)) {
        const d = Math.hypot(r.x - q.x, r.z - q.z) * (r.eu ? 0.9 : 1.1);
        if (d < m && d < 70) [m, this.alvo] = [d, r];
      }
    }
    const r = this.alvo;
    if (!r) {
      w.mira = false;
      q.vai(this.casa, 3, 1);
      return 0;
    }
    const longe = q.longe(r);
    if ((this.olhaEm -= dt) <= 0) {
      this.olhaEm = 0.25;
      this.ve = longe < 32 && policia.livre(q.x, q.y + 1.4, q.z, r.x, r.y + r.alto * 0.7, r.z) && !c.arsenal.tapa(q, r);
    }
    if (this.tonto > 0) q.para();
    else if (!this.ve || longe > 17) q.vai(r, 4.3, 9);
    else if (longe < 4) q.corre(Math.atan2(q.x - r.x, q.z - r.z), 2.2);
    else {
      // de vez em quando troca de lugar
      this.ladoT -= dt;
      if (this.ladoT < 0) {
        this.ladoT = 1.8 + Math.random() * 2.2;
        this.lado2 = Math.random() < 0.5 ? 1 : -1;
      }
      if (this.ladoT < 0.6 && this.lado2) q.corre(Math.atan2(r.x - q.x, r.z - q.z) + this.lado2 * 1.5, 3);
      else q.para();
    }
    q.olhaPara(r);
    const parado = Math.hypot(q.a.vu, q.a.vw) < 1.3;
    w.mira = this.ve && parado && this.tonto <= 0;
    this.atira -= dt;
    if (w.mira && this.atira <= 0 && w.posse.mira > 0.8 && Math.abs(gira(q.a.olha! - q.a.yaw)) < 0.3) {
      const t = TIRO[w.nome] ?? TIRO.pistola!;
      if (r.eu) c.arsenal.atiraEm(w, t.dano, t.chance, !!c.m.garage.driving);
      else c.arsenal.atiraNo(w, r, t.dano * 2.2, t.chance);
      if (--this.serie > 0) this.atira = t.entre;
      else {
        this.serie = 1 + Math.ceil(Math.random() * t.serie);
        this.atira = 1.1 + Math.random() * 1.1;
      }
    }
    return Math.atan2(r.y - q.y, Math.max(1, longe));
  }

  fim(): void {
    if (this.caiu) return;
    this.arma?.fim();
    this.arma = null;
    this.q.fim();
  }
}
