import * as THREE from 'three';
import { inteiro, num } from '../../core/Salvo';
import type { Action } from '../../interaction/Interaction';
import { hasWater, type PropCtx } from '../../interaction/props';
import { balcao } from '../dentro/moveis';
import { cuba, torneira } from '../dentro/cozinha';
import { esfrega } from './rotina';

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Mudas de roupa que ele tem para revezar. */
const MUDAS = 3;
/** Em quantas horas de uso a roupa fica suja (e, sol a pino, bem antes). */
const SUJA = 30;
/** Horas para secar no varal. */
const SECA = 4;
/** Litros de uma lavada. */
const LITROS = 60;
const CORES = ['#1f8f3a', '#f2f2ee', '#2c9fd6'];

/** A roupa do corpo suja com o uso; as mudas vão para o cesto, do cesto para o tanque, do tanque para o varal. */
export class Roupas {
  /** Horas de uso da roupa do corpo. */
  uso = 0;
  limpas = MUDAS - 2;
  cesto = 1;
  varal = 0;
  /** Horas que faltam para secar. */
  seca = 0;
  private avisou = false;
  private antes: number;

  constructor(private ctx: PropCtx) {
    this.antes = ctx.clock.minutes;
    ctx.salvo.parte('roupas', {
      guarda: () => ({ uso: this.uso, limpas: this.limpas, cesto: this.cesto, varal: this.varal, seca: this.seca }),
      volta: (d) => {
        this.uso = num(d.uso, 0, 0, 999);
        this.cesto = inteiro(d.cesto, 1, 0, MUDAS - 1);
        this.varal = Math.min(inteiro(d.varal, 0, 0), MUDAS - 1 - this.cesto);
        this.limpas = MUDAS - 1 - this.cesto - this.varal;
        this.seca = num(d.seca, 0, 0, SECA);
        this.antes = this.ctx.clock.minutes;
        // (de volta ao jogo, não repete o aviso)
        this.avisou = this.suja;
      },
    });
    ctx.ix.onUpdate(() => this.passa());
  }

  get suja(): boolean {
    return this.uso >= SUJA;
  }
  /** Depois do banho: veste uma limpa, se a do corpo já rodou um pouco e tiver outra. */
  troca(minimo = 8): boolean {
    if (!this.limpas || this.uso < minimo) return false;
    this.limpas--;
    this.cesto++;
    this.uso = 0;
    this.avisou = false;
    return true;
  }

  private passa(): void {
    const { ctx } = this;
    const h = Math.max(0, ctx.clock.minutes - this.antes) / 60;
    this.antes = ctx.clock.minutes;
    if (!h) return;
    this.uso += h * ((ctx.needs?.calor ?? 0) > 70 ? 1.6 : 1);
    if (this.varal) this.seca = Math.max(0, this.seca - h);
    if (!this.suja) return;
    // roupa encardida: por mais que se lave, não fica limpo
    if (ctx.needs && ctx.needs.higiene > 60) ctx.needs.add('higiene', -Math.min(ctx.needs.higiene - 60, h * 12));
    if (this.avisou) return;
    this.avisou = true;
    ctx.hud.toast(this.limpas ? 'Sua roupa está encardida. Troque por uma limpa no cesto do banheiro.' : 'Sua roupa está encardida e não tem outra limpa. Lave no tanque do banheiro!', 5);
  }

  /** No cesto de roupa suja. */
  noCesto(): Action[] {
    const mudas = (n: number) => `${n} ${n === 1 ? 'muda' : 'mudas'}`;
    if (this.limpas && this.uso >= 2)
      return [{ label: 'Trocar por roupa limpa', run: () => {
        this.troca(0);
        this.ctx.audio.oneShot('door', this.ctx.player.feet());
        this.ctx.needs?.add('higiene', 8);
        this.ctx.hud.toast(`Roupa limpa! ${mudas(this.cesto)} no cesto para lavar.`);
      } }];
    return [{ label: 'Olhar o cesto', run: () => this.ctx.hud.toast(`No cesto: ${mudas(this.cesto)}. Limpas: ${this.limpas}. No varal: ${this.varal}.`) }];
  }
}

/** Tanque de cimento com a tábua de esfregar e o varal em cima, encostados na parede de leste do banheiro. */
export function tanque(ctx: PropCtx, r: Roupas, pos: THREE.Vector3, yaw: number): void {
  const sala = ctx.b.salaEm(pos.clone().setY(pos.y + 1))!;
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  const em = (x: number, y: number, z: number) => v(pos.x + x * c + z * s, pos.y + y, pos.z - x * s + z * c);
  sala.m.em(pos.x, pos.y, pos.z, yaw, () => {
    const { m } = sala;
    balcao(m, 1.05, 0.5, 0.84, ['liso', '#bdb7aa'], ['granito', '#b2aca0']);
    m.em(-0.24, 0.842, 0.04, 0, () => cuba(m, 0.42, 0.36, false));
    // a tábua de esfregar
    m.mat('granito');
    for (let i = 0; i < 8; i++) m.bloco([0.4, 0.016, 0.022], [0.26, 0.841, -0.13 + i * 0.045], i % 2 ? '#cfc9bb' : '#c2bcae', { faces: 'ftde', tapa: false });
    m.mat('liso', 0, { brilho: 0.4 });
    m.fofo([0.1, 0.04, 0.06], [0.44, 0.858, -0.19], '#6f9fd8', { m: 2, tapa: false });
    m.torno([[0.04, 0], [0.042, 0.17], [0.018, 0.2], [0.018, 0.22]], [-0.46, 0.842, -0.17], '#f0b52a', 9);
    torneira(m, -0.24, 0.842, -0.2, undefined, 0.18);
    // o balde e o varal: duas linhas presas na parede
    m.torno([[0.12, 0], [0.155, 0.26], [0.16, 0.27]], [0.72, 0, 0.02], '#2f6fb5', 14);
    m.torno([[0.15, 0.262], [0.115, 0.02], [0.001, 0.02]], [0.72, 0, 0.02], '#245a94', 14);
    m.mat('inox');
    for (const x of [-1.5, 1.5]) m.cano([[x, 2.05, -0.27], [x, 2.05, 0.02]], 0.009, '#c9ced2', 5);
    for (const z of [-0.13, 0.0]) m.cano([[-1.5, 2.05, z], [0, 2.035, z], [1.5, 2.05, z]], 0.0035, '#3f8f5a', 4);
  });
  ctx.b.physics.addStaticBox([1.05, 0.84, 0.5], em(0, 0.42, 0).toArray(), yaw);
  const pecas: { o: THREE.Mesh; muda: number }[] = [];
  // cada muda no varal é uma camisa e uma bermuda, com os prendedores
  [[-1.2, 0], [-0.8, 0], [0.85, 1], [1.24, 1]].forEach(([x, muda], i) => {
    const cor = i % 2 ? ['#4a6488', '#3a3a3a'][muda] : CORES[muda];
    const p = em(x, 2.04, i % 2 ? 0 : -0.13);
    const o = sala.movel(p.toArray(), (m) => {
      m.mat('tecido');
      const pano = (w: number, y0: number, y1: number, cx: number, k = 1) => {
        for (const f of [1, -1]) m.curva(3, 3, (a, t) => [[cx + (a - 0.5) * w * f, y1 + (y0 - y1) * (1 - t), f * (0.008 + 0.014 * (1 - t)) + 0.008 * Math.sin(a * 8 + cx * 9) * (1 - t)], [0, 0, f]], w, y1 - y0, cor, k);
      };
      if (i % 2) pano(0.36, -0.2, 0, 0), pano(0.17, -0.46, -0.2, -0.095, 0.95), pano(0.17, -0.46, -0.2, 0.095, 0.95);
      else pano(0.4, -0.6, 0, 0), pano(0.12, -0.24, -0.02, -0.25, 0.94), pano(0.12, -0.24, -0.02, 0.25, 0.94);
      m.mat('madeira');
      for (const q of [-0.14, 0.14]) m.bloco([0.012, 0.055, 0.022], [q, -0.032, 0], '#d9b27a', { tapa: false });
    });
    o.rotation.y = yaw;
    ctx.b.scene.add(o);
    pecas.push({ o, muda });
  });
  const bica = em(-0.24, 1.1, -0.02);
  const agua = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.014, 0.27, 8), new THREE.MeshStandardMaterial({ color: '#d6eefa', transparent: true, opacity: 0.6, roughness: 0.05 }));
  agua.position.copy(bica).setY(pos.y + 0.94);
  agua.visible = false;
  ctx.b.scene.add(agua);
  const som = ctx.audio.loop('water', bica, 0.35, 8);
  const liga = (sim: boolean) => {
    agua.visible = sim;
    ctx.audio.setOn(som, sim);
  };
  ctx.ix.onUpdate(() => {
    for (const p of pecas) p.o.visible = p.muda < r.varal;
  });
  const pe = em(0.26, 0.005, 0.56);
  ctx.ix.add({
    name: 'Tanque',
    pos: em(0, 1.0, 0.42),
    radius: 1.25,
    actions: () => {
      const l: Action[] = [];
      if (r.varal && r.seca <= 0) l.push({ label: 'Tirar a roupa do varal', run: () => {
        r.limpas += r.varal;
        r.varal = 0;
        ctx.audio.oneShot('door', pos);
        ctx.hud.toast('Roupa seca e cheirosa, dobrada na gaveta.');
      } });
      if (r.cesto && !r.varal) l.push({ label: 'Lavar a roupa', run: () => {
        if (!hasWater(ctx, pos)) return;
        esfrega(ctx, pe, yaw + Math.PI, em(0.26, 0.03, 0.62), CORES[0], liga, () => {
          ctx.agua?.gasta(LITROS);
          r.varal = r.cesto;
          r.cesto = 0;
          r.seca = SECA;
          ctx.needs?.add('higiene', 5);
          ctx.hud.toast(`Roupa lavada e no varal. Seca em ${SECA} horas.`, 4);
        });
      } });
      if (r.varal && r.seca > 0) l.push({ label: 'Ver se secou', run: () => ctx.hud.toast(`Ainda molhada: falta ${Math.ceil(r.seca)} h.`) });
      if (!l.length) l.push({ label: 'Olhar o tanque', run: () => ctx.hud.toast('Não tem roupa suja para lavar.') });
      return l.slice(0, 2);
    },
  });
}
