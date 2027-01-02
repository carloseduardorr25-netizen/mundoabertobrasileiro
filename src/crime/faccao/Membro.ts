import * as THREE from 'three';
import type { Look } from '../../player/CharacterModel';
import { SENTADO } from '../../player/CharacterModel';
import type { Vehicle } from '../../vehicles/Vehicle';
import { Alguem } from '../Alguem';
import type { Crime } from '../Crime';
import type { Corpo } from '../armas/Arsenal';
import type { NomeArma } from '../armas/dados';
import { NaMao } from '../armas/Gente';
import { COLADO, pontoLivre, type ChaoDaLoja } from './lugar';

export type Lado = 'bonde' | 'trilho' | 'alvo' | 'rua';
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
  como: 'posto' | 'luta' | 'maos' | 'vai' | 'carro' | 'some' | 'corre' = 'posto';
  vida: number;
  caiu = false;
  /** Parou de atirar por um instante: levou um tiro. */
  private tonto = 0;
  /** Briga de mão: é a vez dele de vir para cima (os outros rodeiam). */
  vez = false;
  private golpe = 0;
  private bate = 0.9;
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
    if (this.como !== 'vai' || !this.destino || Math.hypot(this.destino.x - p.x, this.destino.z - p.z) > 6) this.recomeca();
    this.como = 'vai';
    this.quieto = this.rendido = false;
    this.destino = { x: p.x, z: p.z, v, chega, fim };
  }
  /** Para onde está e fica olhando para `rumo`. */
  para(rumo: number): void {
    this.como = 'posto';
    this.destino = null;
    this.quieto = true;
    this.casa = { x: this.q.x, z: this.q.z, rumo };
    this.q.para();
  }
  /** Não vira para quem chega perto. */
  private quieto = false;
  /** De mãos para cima. */
  rende(): void {
    this.rendido = true;
  }
  private rendido = false;
  corre(): void {
    this.pega(null);
    this.como = 'corre';
  }

  // ------------------------------------------------------------ enroscou no caminho

  /** O mais perto que já chegou do destino, há quanto tempo não melhora (s), e o desvio que está tentando. */
  private melhor = Infinity;
  private parado = 0;
  /** Quando procurar de novo um lugar para reaparecer. */
  private procura = 0;
  private desvio = { t: 0, rumo: 0, n: 0 };
  private recomeca(): void {
    this.melhor = Infinity;
    this.parado = this.procura = this.desvio.t = this.desvio.n = 0;
  }
  /**
   * Quem anda e não chega mais perto de `p` se solta: primeiro sai de lado; se não adianta, aparece num lugar livre perto
   * de lá, fora da vista (`insiste`: depois de muito tempo, mesmo à vista). Devolve se está saindo de lado agora.
   */
  private destrava(dt: number, p: { x: number; z: number }, de: number, ate: number, insiste: boolean): boolean {
    const { q, c, desvio } = this;
    const d = q.longe(p);
    if (d < this.melhor - 0.4) return (this.recomeca(), (this.melhor = d), false);
    this.parado += dt;
    if (desvio.t > 0) {
      desvio.t -= dt;
      q.corre(desvio.rumo, 3.2);
      return true;
    }
    if (this.parado > 3.5 * (desvio.n + 1) && desvio.n < 2) {
      desvio.rumo = Math.atan2(p.x - q.x, p.z - q.z) + (desvio.n ? -1 : 1) * (1.2 + Math.random() * 1.2);
      desvio.t = 1.3;
      desvio.n++;
    }
    if (this.parado < 10) return false;
    // (procura lugar de segundo em segundo; o tempo preso continua contando)
    if (this.parado < this.procura) return false;
    this.procura = this.parado + 1;
    const vista = insiste && this.parado > 14;
    if (!vista && !c.m.transito.escondido(q.x, q.z)) return false;
    // (à vista e sem lugar nenhum em volta: aparece no próprio destino, para a missão não parar)
    const l = pontoLivre(c, p, de, ate, vista) ?? (insiste && this.parado > 20 ? p : null);
    if (!l) return false;
    q.a.poe(l.x, l.z, Math.atan2(p.x - l.x, p.z - l.z));
    q.y = c.m.city.data.pisoEm(l.x, l.z);
    this.recomeca();
    return false;
  }

  // ------------------------------------------------------------ no carro

  /** Vai até a porta e senta no lugar (0 = na frente, 1 e 2 = atrás, -1 = no volante). */
  entraNoCarro(v: Vehicle, lugar: number): void {
    const s = lugar === 2 || lugar < 0 ? 1 : -1;
    const l = v.left();
    const f = v.forward();
    const fz = v.spec.seat.z - (lugar > 0 ? 0.7 : 0);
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
    const x = lugar === 2 ? seat.x * 0.9 : lugar < 0 ? seat.x : -seat.x * (lugar ? 0.9 : 1);
    q.raiz.position.set(x, seat.y - SENTADO, seat.z - (lugar > 0 ? 0.82 : 0));
    q.raiz.rotation.set(0, 0, 0);
    q.corpo.rotation.set(0, 0, 0);
    q.cena = (dt) => {
      q.modelo.pose('senta', dt, () => q.modelo.sentaNoCarro());
      [q.a.u, q.a.w, q.y] = [v.position.x, v.position.z, v.position.y];
    };
  }
  /** Desce do carro e fica do lado da porta. */
  desce(lugar: number): void {
    const v = this.no;
    if (!v) return;
    const s = lugar === 2 || lugar < 0 ? 1 : -1;
    const l = v.left();
    const f = v.forward();
    const fz = v.spec.seat.z - (lugar > 0 ? 0.7 : 0);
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
  /** Este veículo vai deixar de existir: quem está nele desce. */
  semCarro(v: Vehicle): void {
    if (this.no === v) this.desce(0);
  }
  get noCarro(): boolean {
    return this.como === 'carro';
  }
  /** Some da vista (entrou na loja) ou volta por onde sumiu. */
  mostra(sim: boolean, em?: { x: number; z: number; rumo: number }): void {
    this.q.raiz.visible = sim;
    if (em) {
      this.q.a.poe(em.x, em.z, em.rumo);
      this.q.y = this.c.m.city.data.pisoEm(em.x, em.z);
      this.casa = em;
    }
    this.como = sim ? 'posto' : 'some';
  }

  // ------------------------------------------------------------ dentro de uma loja

  private dentro: { chao: ChaoDaLoja; rota: THREE.Vector3[]; olha: { x: number; z: number }; mira: boolean; mexe: boolean; v: number; preso: number; aperta: boolean; fim?: () => void } | null = null;
  /** Entra na loja pela porta e fica por lá. */
  entraNaLoja(chao: ChaoDaLoja, p: { x: number; z: number }): void {
    const { q } = this;
    const l = chao.perto(p);
    this.como = 'posto';
    this.destino = null;
    this.dentro = { chao, rota: [], olha: chao.p.em(0, 0, 0), mira: false, mexe: false, v: 1.7, preso: 0, aperta: false };
    q.raiz.visible = true;
    q.raiz.userData.dentro = true;
    q.a.poe(l.x, l.z, Math.PI);
    q.y = chao.p.origem.y;
    this.pega('pistola');
    q.cena = (dt) => this.naLoja(dt);
    q.update(0);
  }
  /** Lá dentro: anda até `p` desviando dos móveis e fica virado para `olha`, com a arma apontada ou mexendo na prateleira. */
  naLojaVai(p: { x: number; z: number }, olha: { x: number; z: number }, o: { mira?: boolean; mexe?: boolean; v?: number; fim?: () => void } = {}): void {
    const d = this.dentro;
    if (!d) return;
    Object.assign(d, { rota: d.chao.caminho({ x: this.q.x, z: this.q.z }, p), olha: { x: olha.x, z: olha.z }, mira: !!o.mira, mexe: !!o.mexe, v: o.v ?? 1.7, preso: 0, aperta: false, fim: o.fim });
  }
  private naLoja(dt: number): void {
    const { q } = this;
    const { a } = q;
    const d = this.dentro!;
    const eu = this.c.ctx.player.feet();
    a.base = 'parado';
    // (quem joga está no caminho: dá a volta; se não tem por onde, espera um pouco e passa apertado)
    const tapa = () => !d.aperta && q.longe(eu) < 1 && d.rota.slice(0, 3).some((k) => Math.hypot(k.x - eu.x, k.z - eu.z) < COLADO);
    if (tapa()) {
      const volta = d.chao.caminho(q, d.rota.at(-1)!, eu);
      if (volta.length > 1) d.rota = volta.slice(1);
    }
    const p = d.rota[0];
    if (p) {
      const longe = q.longe(p);
      d.preso += dt;
      if (d.preso > 1.6) d.aperta = true;
      if (tapa()) q.para();
      else a.vai(p.x, p.z, d.v, 0.05);
      a.olha = null;
      if (longe < (d.rota.length > 1 ? 0.28 : 0.12) || d.preso > 3.5) {
        if (d.preso > 3.5) a.poe(p.x, p.z, a.yaw);
        d.rota.shift();
        d.preso = 0;
        if (!d.rota.length) {
          const f = d.fim;
          d.fim = undefined;
          f?.();
        }
      }
    } else {
      q.para();
      q.olhaPara(d.olha);
      if (d.mexe) a.base = 'mexe';
    }
    if (this.arma) {
      this.arma.a.raiz.visible = !d.mexe || !!p;
      this.arma.mira = d.mira && !p;
    }
    a.passo(dt);
    q.raiz.position.set(q.x, q.y, q.z);
    q.corpo.rotation.set(0, a.yaw, 0);
    a.posa(q.modelo, dt);
  }
  /** Devolve se estava lá dentro. */
  saiDeDentro(): boolean {
    if (!this.dentro) return false;
    this.dentro = null;
    this.q.cena = null;
    this.q.raiz.userData.dentro = false;
    if (this.arma) this.arma.a.raiz.visible = true;
    this.mostra(false);
    return true;
  }

  // ------------------------------------------------------------ levar tiro

  get corpo(): Corpo {
    const { q } = this;
    return { x: q.x, y: q.y, z: q.z, alto: 1.76, raio: 0.29, leva: (n, de, _p, mao) => this.leva(n, de, true, mao) };
  }
  /** Quem foi avisado de que caiu (`eu`: foi quem joga). */
  aoCair: ((eu: boolean) => void) | null = null;
  aoLevar: ((eu: boolean) => void) | null = null;
  leva(n: number, de: THREE.Vector3, eu: boolean, mao = false): void {
    if (this.caiu || this.como === 'carro' || this.como === 'some') return;
    if (eu && this.lado === 'bonde') return void this.aoLevar?.(true);
    this.vida -= n;
    if (eu && !mao) this.c.arsenal.acertos++;
    this.aoLevar?.(eu);
    if (this.vida > 0) {
      this.q.a.faz('leva');
      this.tonto = 0.5;
      return;
    }
    this.caiu = true;
    this.arma?.fim();
    this.arma = null;
    this.c.arsenal.gente.recebe(this.q, 'foge').cai(de, mao);
    this.aoCair?.(eu);
  }

  // ------------------------------------------------------------ cada quadro

  update(dt: number): void {
    if (this.caiu || this.como === 'some') return;
    const { q, c } = this;
    if (this.como === 'carro') return q.update(dt);
    if (this.dentro) {
      q.update(dt);
      if (!this.dentro.mexe || this.dentro.rota.length) this.arma?.update(dt, 0);
      return;
    }
    this.tonto = Math.max(0, this.tonto - dt);
    const eu = c.ctx.player.feet();
    let alto = 0;
    if (this.como === 'luta') alto = this.briga(dt);
    else if (this.como === 'maos') this.naMao(dt, eu);
    else if (this.como === 'vai' && this.destino) {
      const d = this.destino;
      q.a.base = 'parado';
      // (já está lá, mesmo que no meio de um desvio: chegou)
      const chegou = q.longe(d) < d.chega + 0.15;
      if (!chegou && this.destrava(dt, d, 0.4, 5.2, true)) void 0;
      else if (q.vai(d, d.v, d.chega) < d.chega + 0.15) {
        this.destino = null;
        this.como = 'posto';
        this.casa = { x: q.x, z: q.z, rumo: q.a.yaw };
        d.fim?.();
      }
    } else if (this.como === 'corre') {
      const p = c.ctx.player.position;
      q.a.base = 'parado';
      q.corre(Math.atan2(q.x - p.x, q.z - p.z), this.veloz);
    } else {
      // no ponto: olha para quem chega
      if (this.arma) this.arma.mira = false;
      if (this.rendido) q.a.base = 'rende';
      q.vai(this.casa, 1.5, 0.4);
      const d = q.longe(eu);
      if (Math.hypot(q.a.vu, q.a.vw) < 0.3) d < 6 && d > 0.3 && !this.quieto && !c.m.interiores.dentro ? q.olhaPara(eu) : (q.a.olha = this.casa.rumo);
    }
    // (enquanto uma conversa usa o corpo dele, a cena manda)
    if (!this.ocupadoEmCena) q.update(dt);
    this.arma?.update(dt, alto);
  }
  ocupadoEmCena = false;
  /** Quanto corre quando foge (m/s). */
  veloz = 5;

  /** Briga só de soco com quem joga. */
  private naMao(dt: number, eu: THREE.Vector3): void {
    const { q, c } = this;
    const { player } = c.ctx;
    const longe = q.longe(eu);
    const rodeia = this.vez ? 1 : 2.7;
    q.a.base = 'parado';
    q.olhaPara(eu);
    this.bate -= dt;
    if (this.tonto > 0) {
      this.golpe = 0;
      return q.para();
    }
    if (c.m.garage.driving || c.arsenal.vida.caiu || c.escolhendo || player.anchor) return q.para();
    if (longe > rodeia + 0.2) q.vai(eu, 3.7, rodeia);
    else if (!this.vez && longe < 2) q.corre(Math.atan2(q.x - eu.x, q.z - eu.z), 1.9);
    else q.para();
    if (this.golpe > 0 && (this.golpe -= dt) <= 0) {
      if (longe < 1.55) {
        c.ctx.audio.arma('soco', q.pos);
        c.arsenal.fere(5, q.pos);
      }
    } else if (this.vez && longe < 1.3 && this.bate <= 0 && !q.a.gesto) {
      q.a.faz('soco');
      this.golpe = 0.16;
      this.bate = 1 + Math.random() * 0.6;
    }
  }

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
    // (preso atrás de um muro, longe da briga: ninguém consegue achar nem vencer quem não aparece)
    if (this.ve || longe < 10) this.recomeca();
    else if (this.tonto <= 0 && this.destrava(dt, r, 9, 17, false)) return 0;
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
