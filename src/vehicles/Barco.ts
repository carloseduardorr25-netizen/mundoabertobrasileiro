import * as THREE from 'three';
import type { Input } from '../core/Input';
import type { LoopSound } from '../core/Audio';
import type { PropCtx } from '../interaction/props';
import { groundHeight, waterHeight } from '../world/Terrain';
import { escuroNaAgua, Espuma } from './Espuma';
import { Vehicle, type VehicleOpts } from './Vehicle';
import type { Navega } from './catalogo';
import type { Estado } from './oficina/ficha';
import { REFLEXO } from './oficina/pintura';

/**
 * Pedalinho, barquinho, lancha e jet ski. A origem fica no nível da água. O empurrão vai para onde
 * o barco aponta, mas a água segura pouco de lado: na curva ele escorrega. Balança com as ondinhas,
 * levanta o bico ao arrancar e deita na curva. Não passa por cima da margem rasa nem do cais.
 */
export class Barco extends Vehicle {
  private nada: Navega;
  /** Altura da água onde ele está. */
  private nivel: number;
  /** Velocidade de giro (rad/s, positivo = esquerda). */
  private giro = 0;
  private puxa = 0;
  // só no desenho
  private bico = 0;
  private deita = 0;
  private sobe = 0;
  private fase = Math.random() * 40;
  private helicePos = 0;
  private som: LoopSound;
  private espuma: Espuma;
  private escuro: ReturnType<typeof escuroNaAgua>;
  /** Onde a pessoa sobe ou desce agora: lado e lugar no casco (z). */
  private vaga: { s: 1 | -1; z: number } | null = null;
  private avisou = 0;

  constructor(ctx: PropCtx, o: VehicleOpts) {
    super(ctx, o);
    this.nada = this.spec.barco!;
    this.nivel = o.pos.y;
    this.som = ctx.audio.loop('water', o.pos, 0.34, 34);
    this.espuma = Espuma.da(ctx.b.scene);
    this.escuro = escuroNaAgua(this.spec.half[0], this.spec.half[2]);
    ctx.b.scene.add(this.escuro);
  }

  override pronto(): void {
    this.place(this.position, this.heading);
    super.pronto();
  }

  override get afoga(): boolean {
    return false;
  }

  /** Barco não atrapalha o trânsito. */
  override caixas(): [] {
    return [];
  }

  override place(pos: THREE.Vector3, heading: number): void {
    this.nivel = waterHeight(pos.x, pos.z) ?? pos.y;
    const p = { x: pos.x, y: this.nivel, z: pos.z };
    this.heading = heading;
    this.steer = this.speed = this.giro = this.pitch = this.roll = 0;
    this.vel.set(0, 0, 0);
    this.body.setTranslation(p, true);
    this.body.setNextKinematicTranslation(p);
    this.body.setRotation(this.quat(), true);
    this.body.setNextKinematicRotation(this.quat());
  }

  /** Falta fundo para o barco em (x, z)? Olha o bico, a popa e os dois lados; devolve quanto falta (m). */
  private encalha(x: number, z: number, rumo: number): number {
    const [hx, , hz] = this.spec.half;
    const [s, c] = [Math.sin(rumo), Math.cos(rumo)];
    let falta = 0;
    for (const [l, f] of [[0, 0.92], [0, -0.92], [0.85, 0], [-0.85, 0], [0.6, 0.6], [-0.6, 0.6]]) {
      const chao = groundHeight(x + c * l * hx + s * f * hz, z - s * l * hx + c * f * hz);
      falta = Math.max(falta, chao - (this.nivel - this.nada.calado));
    }
    return falta;
  }

  /** O casco (do nível da água até a altura do peito) encosta em alguma coisa? */
  protected override bate(rumo: number, dx = 0, dz = 0): boolean {
    const { physics } = this.ctx.b;
    const [hx, hy, hz] = this.spec.half;
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rumo);
    const p = this.position;
    return !!physics.world.intersectionWithShape({ x: p.x + dx, y: p.y + hy, z: p.z + dz }, q, new physics.R.Cuboid(hx - 0.03, hy - 0.05, hz - 0.03), physics.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, this.estranho);
  }

  override step(dt: number, input: Input | null, strength = 1): void {
    const sp = this.spec;
    const { nada } = this;
    let forca = 0;
    let leme = 0;
    let freia = false;
    if (input && this.driven && !this.cena) {
      const mv = input.move();
      forca = Math.abs(mv.y) > 0.05 ? mv.y : 0;
      leme = mv.x;
      freia = input.isDown('Space');
    }
    this.braking = freia;
    this.puxa += (forca - this.puxa) * Math.min(1, dt * 4);
    if (!forca && !leme && this.vel.lengthSq() < 1e-4 && Math.abs(this.giro) < 1e-3) {
      this.speed = this.giro = 0;
      this.vel.set(0, 0, 0);
      if (!this.driven) return;
    }

    // ---- giro: o leme precisa de água passando (ou do empurrão do motor)
    this.steer += (leme * sp.steer - this.steer) * Math.min(1, dt * 5);
    const passa = Math.min(1, Math.abs(this.speed) / (sp.max * 0.22) + Math.abs(this.puxa) * 0.55);
    // (rápido, a curva abre: o casco só aguenta certa força de lado)
    const maior = Math.min(nada.giro, nada.curva / Math.max(1, Math.abs(this.speed)));
    const quer = -(this.steer / sp.steer) * maior * passa * (this.speed < -0.15 ? -1 : 1);
    this.giro += (quer - this.giro) * Math.min(1, dt * 2.6);
    const p = this.position;
    const era = this.heading;
    let vira = this.giro * dt;
    let [ex, ez] = [0, 0];
    if (this.bate(era + vira)) {
      // girando (ou já encostado demais) no cais: o cais empurra o barco para fora
      const l = this.left();
      const f = this.forward();
      const raso = this.encalha(p.x, p.z, era);
      const empurra = (r: number) => {
        for (const passo of [0.03, 0.08, 0.16]) {
          for (const [d, k] of [[l, 1], [l, -1], [f, 1], [f, -1]] as const) {
            const [x, z] = [d.x * k * passo, d.z * k * passo];
            if (!this.bate(r, x, z) && this.encalha(p.x + x, p.z + z, r) <= raso) return [x, z];
          }
        }
        return null;
      };
      let sai = empurra(era + vira);
      if (!sai) {
        vira = this.giro = 0;
        if (this.bate(era)) sai = empurra(era);
      }
      if (sai) [ex, ez] = sai;
    }
    if (vira && this.encalha(p.x, p.z, era + vira) > Math.max(0, this.encalha(p.x, p.z, era))) vira = this.giro = 0;
    this.heading = era + vira;

    // ---- andar: a velocidade de verdade, separada em frente e lado
    const f = this.forward();
    const l = this.left();
    let frente = this.vel.dot(f);
    let lado = this.vel.dot(l) * Math.exp(-nada.quilha * dt);
    const top = sp.max * (this.pedala ? strength : 1);
    if (forca > 0) frente += sp.accel * forca * dt * (frente < 0 ? 1.4 : Math.max(0.05, 1 - frente / top));
    else if (forca < 0) frente = Math.max(Math.min(frente, -sp.reverse), frente + sp.brake * 0.8 * forca * dt);
    // a água segura: pouco devagar, bastante correndo
    if (forca <= 0) frente -= frente * Math.min(1, dt * (0.22 + 0.5 * Math.min(1, Math.abs(frente) / (sp.max * 0.6))));
    if (freia) frente -= Math.sign(frente) * Math.min(Math.abs(frente), sp.brake * 1.2 * dt);
    if (!forca && Math.abs(frente) < 0.06) frente *= 1 - Math.min(1, dt * 3);
    this.vel.copy(f).multiplyScalar(frente).addScaledVector(l, lado);

    // ---- cais, paredes e outros barcos
    const desejo = { x: this.vel.x * dt + ex, y: 0, z: this.vel.z * dt + ez };
    this.body.setNextKinematicRotation(this.quat());
    this.controller.computeColliderMovement(this.collider, desejo, this.ctx.b.physics.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, this.estranho);
    const m = this.controller.computedMovement();
    let [mx, mz] = [m.x, m.z];
    // ---- margem rasa: escorrega ao longo dela
    const agora = this.encalha(p.x, p.z, this.heading);
    const pode = (x: number, z: number) => this.encalha(p.x + x, p.z + z, this.heading) <= Math.max(0, agora - 1e-4);
    let raspou = false;
    if ((mx || mz) && !pode(mx, mz)) {
      raspou = true;
      if (Math.abs(mx) > Math.abs(mz) ? pode(mx, 0) : !pode(0, mz) && pode(mx, 0)) mz = 0;
      else if (pode(0, mz)) mx = 0;
      else mx = mz = 0;
    }
    const quis = desejo.x * desejo.x + desejo.z * desejo.z;
    this.bumpCool = Math.max(0, this.bumpCool - dt);
    if (quis > 1e-7) {
      const k = THREE.MathUtils.clamp((mx * desejo.x + mz * desejo.z) / quis, 0, 1);
      if (k < 0.75) {
        const pancada = this.vel.length() * (1 - k);
        if (pancada > 2 && this.bumpCool <= 0) {
          this.ctx.audio.oneShot('bump', p);
          this.shakeT = 0.35;
          this.bumpCool = 0.7;
          if (this.driven && pancada > 6) this.ctx.hud.toast(raspou ? 'Raso demais aqui! Volte pro meio da lagoa.' : 'Pancada! Chegue devagar no cais.', 2);
        }
        this.vel.set(mx / dt, 0, mz / dt);
      }
    }
    this.speed = this.vel.dot(f);
    if (raspou && this.driven && !this.pedala && this.avisou <= 0) this.avisou = 8;
    this.avisou = Math.max(0, this.avisou - dt);
    this.pedal += (forca ? Math.max(0.5, Math.abs(this.speed)) * Math.sign(forca) : 0) * dt * 2.6;
    this.body.setNextKinematicTranslation({ x: p.x + mx, y: this.nivel, z: p.z + mz });
  }

  // ------------------------------------------------------------- subir e descer

  protected override get lugar(): readonly [number, number] {
    return [this.spec.half[0] + 0.36, this.vaga?.z ?? this.spec.seat.z];
  }

  /** Procura onde pôr os pés, no cais ou na margem rasa: o mais perto de `pes` (ou do banco). */
  private procura(pes: THREE.Vector3 | null): { s: 1 | -1; z: number } | null {
    const e = this.modelo.entrada;
    const vagas = 'vagas' in e ? e.vagas : [this.spec.seat.z];
    const x = this.spec.half[0] + 0.36;
    let melhor: { s: 1 | -1; z: number } | null = null;
    let menos = Infinity;
    for (const s of [1, -1] as const) {
      for (const [i, z] of vagas.entries()) {
        const p = this.piso(x * s, z);
        const d = (pes ? p.distanceTo(pes) : s < 0 ? 0.5 : 0) + i * 0.12;
        if (d >= menos || p.y < this.nivel - 0.9 || p.y > this.nivel + 1.05 || !this.ctx.player.fits(p)) continue;
        menos = d;
        melhor = { s, z };
      }
    }
    return melhor;
  }

  protected override cabe(): boolean {
    return !!this.vaga;
  }

  protected override escolheLado(pes: THREE.Vector3): 1 | -1 {
    this.vaga = this.procura(pes);
    return this.vaga?.s ?? 1;
  }

  protected override ladoDeSair(): 1 | -1 | undefined {
    this.vaga = this.procura(null);
    return this.vaga?.s;
  }

  protected override semLugar(): void {
    this.ctx.hud.toast('Encoste no cais ou na margem rasa para descer.', 3);
  }

  override leave(): void {
    if (!this.driven || !this.anchor || !this.devagar()) return;
    const s = this.ladoDeSair();
    const [x, z] = this.lugar;
    this.levanta(s ? this.piso(x * s, z) : this.position.addScaledVector(this.left(), x), this.heading);
  }

  // ------------------------------------------------------------- desenho e som

  protected override estado(): Partial<Estado> {
    return { helice: this.helicePos };
  }

  protected override rotacao(): number {
    return Math.min(1, Math.abs(this.puxa) * 0.45 + (Math.abs(this.speed) / this.spec.max) * 0.55);
  }

  protected override poeDesenho(dt: number, agora: number, treme: number): void {
    const { nada } = this;
    const p = this.naTela;
    const v = Math.abs(this.speed) / this.spec.max;
    this.helicePos = (this.helicePos + (this.puxa * 9 + this.speed * 1.4) * dt) % (Math.PI * 2);
    // correndo ele sobe na água e bate nas ondinhas; parado só balança
    const plana = THREE.MathUtils.smoothstep(v, 0.25, 0.75);
    const k = Math.min(1, dt * 3);
    this.sobe += (plana * nada.plana - this.sobe) * k;
    const arranca = Math.max(0, this.puxa) * nada.bico * (1 - 0.55 * plana) + plana * nada.bico * 0.22;
    this.bico += (arranca - this.bico) * k;
    this.deita += (THREE.MathUtils.clamp(-this.giro * Math.abs(this.speed) * 0.045, -0.3, 0.3) - this.deita) * k;
    const t = agora + this.fase;
    const onda = nada.balanco * (0.014 + 0.02 * v);
    this.group.position.set(p.x, p.y + this.sobe + treme + onda * Math.sin(t * 1.35) + plana * 0.018 * Math.sin(t * 9.1), p.z);
    // peso de quem dirige: senta de um lado, o barco inclina um tiquinho para lá
    const peso = this.driven ? -this.spec.seat.x * 0.045 : 0;
    this.group.rotation.set(-this.bico + onda * 0.75 * Math.sin(t * 1.05 + 1) + plana * 0.008 * Math.sin(t * 8.3), this.rumoNaTela, this.deita + peso + onda * 1.2 * Math.sin(t * 0.83), 'YXZ');
    this.escuro.position.set(p.x, this.nivel + 0.015, p.z);
    this.escuro.rotation.y = this.rumoNaTela;
    // (de noite a água já é quase preta)
    this.escuro.material.color.setScalar(REFLEXO.uDia.value ** 2);
    // (planando o casco sai quase todo da água)
    this.escuro.scale.set(1 - 0.12 * plana, 1, 1 - 0.3 * plana);
    this.escuro.position.addScaledVector(this.forward(), -0.3 * plana * this.spec.half[2]);
    this.molha(dt, v);
  }

  /** (o giro já foi posto junto com o lugar) */
  protected override giraDesenho(): void {}

  /** Rastro, respingos e o barulho da água. */
  private molha(dt: number, v: number): void {
    const { espuma } = this;
    const p = this.position;
    const indo = this.vel.length();
    if (this.driven) espuma.dono = this;
    if (espuma.dono === this) {
      const [larga, z] = this.nada.popa;
      if (indo > 0.35) {
        espuma.cor('#ffffff', 0.12 + 0.2 * v);
        const l = this.left();
        espuma.passa(p.clone().addScaledVector(this.forward(), this.speed < 0 ? -z * 0.9 : z).setY(this.nivel), l, larga, Math.min(1, 0.18 + (indo / 9) * 0.9), dt);
      }
      const [hx, , hz] = this.spec.half;
      espuma.abre(p, this.heading, hx, hz, THREE.MathUtils.clamp((this.speed - 0.6) / 9, 0, 1), this.speed * dt);
      espuma.atualiza(dt);
      if (!this.driven && espuma.acabou) espuma.dono = null;
    }
    this.som.pos.copy(p);
    this.som.gain = Math.min(1, indo / 9);
  }

  protected override poeItens(p: THREE.Vector3): void {
    // ao lado do casco, no lugar mais perto do jogador
    const pl = this.ctx.player?.position;
    const l = this.left();
    const f = this.forward();
    const d = pl ? pl.clone().sub(p) : l;
    const hz = this.spec.half[2] * 0.8;
    const s = d.dot(l) >= 0 ? 1 : -1;
    this.item.pos.copy(p).addScaledVector(l, s * (this.spec.half[0] + 0.2)).addScaledVector(f, THREE.MathUtils.clamp(d.dot(f), -hz, hz)).setY(p.y + 0.62);
  }
}
