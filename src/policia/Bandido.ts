import * as THREE from 'three';
import type { Corpo } from '../crime/armas/Arsenal';
import type { NomeArma } from '../crime/armas/dados';
import { Membro, type Rival } from '../crime/faccao/Membro';
import type { Mundo } from '../noite/mundo';
import type { Look } from '../player/CharacterModel';
import { freguesLook } from '../world/comercio/gente';
import { sorteia } from '../world/comercio/util';

export type P2 = { x: number; z: number };
const PERDI = ['"Perdi, perdi!"', '"Tá bom, me entrego!"', '"Calma, doutor, perdi!"', '"Não atira não, tô rendido!"'];

/** Roupa de quem está aprontando: bermuda, regata e boné. Cada um de um jeito. */
export function visualDeBandido(n: number): Look {
  const l = freguesLook({ nome: `suspeito ${n}`, jeito: 'rapaz' });
  const cor = ['#7d2a2a', '#2a2a2e', '#39506e', '#6b6b6b', '#8a6a1f'][n % 5];
  l.outfit = { ...l.outfit, name: 'suspeito', shirt: cor, stripe: '#1a1a1a', cap: ['#1a1a1a', null, '#5a1f1f'][n % 3], shorts: ['#2f3a4f', '#3a3a3a', '#5a4a3a'][n % 3], estampa: 'lisa' };
  return l;
}

/** Alguém que a polícia quer parar: foge, briga, atira ou se entrega, e acaba algemado. */
export class Bandido {
  readonly m: Membro;
  rendido = false;
  preso = false;
  /** Já foi levado pela viatura (ou pela ambulância). */
  fora = false;
  private t = 0;
  /** Cansaço de correr. */
  private corrida = 0;

  constructor(
    private w: Mundo,
    readonly nome: string,
    look: Look,
    p: P2,
    rumo: number,
    /** Alguém acertou ele a tiro (`armado`: ele ameaçava com arma). */
    private aoBaleado: (b: Bandido, armado: boolean) => void,
    rivais: () => Rival[],
    vida = 55,
  ) {
    this.m = new Membro(w.crime, nome, 'alvo', look, p.x, p.z, rumo, rivais, vida);
    this.m.q.raiz.userData.sempre = false;
  }
  get x(): number {
    return this.m.q.x;
  }
  get z(): number {
    return this.m.q.z;
  }
  get caiu(): boolean {
    return this.m.caiu;
  }
  /** Ameaça alguém com uma arma agora: contra este pode atirar. */
  get armado(): boolean {
    return !!this.m.arma && !this.rendido && !this.caiu;
  }
  /** Não dá mais trabalho. */
  get resolvido(): boolean {
    return this.preso || this.caiu;
  }
  diz(t: string, s = 3): void {
    this.w.ctx.baloes?.diz(this, t, () => ({ x: this.x, y: this.m.q.y + 1.72, z: this.z }), s);
  }
  get corpo(): Corpo {
    return { ...this.m.corpo, leva: (n, de, _p, mao) => this.leva(n, de, mao) };
  }
  leva(n: number, de: THREE.Vector3, mao = false): void {
    if (this.preso || this.caiu) return;
    if (!mao) {
      const armado = this.armado;
      this.aoBaleado(this, armado);
      return this.m.leva(n, de, true);
    }
    if (this.rendido) return;
    if (this.m.vida - n <= 0) return this.rende();
    this.m.leva(n, de, true, true);
    // (levou um soco com a arma na mão: pode deixar cair)
    if (this.m.arma && Math.random() < 0.55) {
      this.m.pega(null);
      this.m.como = 'maos';
      this.m.vez = true;
      this.w.ctx.audio.arma('lataria', this.m.q.pos);
      this.w.ctx.hud.toast('Você derrubou a arma dele! Agora é na mão.', 3);
    }
  }
  /** Larga tudo e levanta as mãos. */
  rende(): void {
    if (this.rendido || this.caiu) return;
    this.rendido = true;
    this.m.pega(null);
    this.m.vida = 40;
    const e = this.w.ctx.player.feet();
    this.m.para(Math.atan2(e.x - this.x, e.z - this.z));
    this.m.rende();
    this.diz(sorteia(PERDI));
  }
  foge(veloz = 5.1): void {
    this.m.corre();
    this.m.veloz = veloz;
    this.corrida = 0;
  }
  briga(): void {
    this.m.pega(null);
    this.m.como = 'maos';
    this.m.vez = true;
  }
  atira(arma: NomeArma = 'pistola'): void {
    this.m.luta(arma);
  }
  algema(): void {
    this.preso = true;
    this.m.q.a.base = 'algemado';
    this.w.ctx.audio.arma('penteEntra', this.m.q.pos);
    this.t = 0;
  }

  update(dt: number): void {
    if (this.fora) return;
    if (this.caiu) return void (this.fora = true);
    this.t += dt;
    const { q } = this.m;
    if (this.preso) {
      q.a.base = 'algemado';
      q.para();
      q.update(dt);
      // a viatura do plantão leva, quando ninguém está olhando
      const e = this.w.ctx.player.position;
      if ((this.t > 5 && (this.w.transito.escondido(q.x, q.z) || q.longe(e) > 30)) || this.t > 60) this.fim();
      return;
    }
    if (this.m.como === 'corre') {
      this.corrida += dt;
      // (ninguém corre para sempre)
      if (this.corrida > 9) this.m.veloz = Math.max(3.2, this.m.veloz - dt * 0.25);
    }
    this.m.update(dt);
  }
  fim(): void {
    if (this.fora) return;
    this.fora = true;
    this.m.fim();
  }
}
