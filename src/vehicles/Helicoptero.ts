import * as THREE from 'three';
import type { Input } from '../core/Input';
import type { LoopSound } from '../core/Audio';
import type { Action } from '../interaction/Interaction';
import type { PropCtx } from '../interaction/props';
import { foraDoMapa, groundHeight, waterHeight } from '../world/Terrain';
import { LUZ } from '../world/city/luz';
import { Espuma } from './Espuma';
import { RAY_DOWN, RAY_DOWN_Y, Vehicle, type VehicleOpts } from './Vehicle';
import type { Estado } from './oficina/ficha';
import { CAUDA, ROTOR } from './oficina/helicoptero';

/** Até onde ele sobe (m acima do chão) e quanto tempo a hélice leva para pegar força (s). */
const TETO = 160;
const ESQUENTA = 3.4;
/** Onde os esquis tocam o chão: x e z. */
const ESQUIS: [number, number][] = [[1.06, 1.4], [-1.06, 1.4], [1.06, -1.5], [-1.06, -1.5], [0, 0]];

/**
 * O helicóptero: Subir e Descer mudam a altura, para a frente e para trás ele anda e para os lados
 * ele gira. Sem mexer em nada, fica parado no ar. Pousa no chão, em laje e na ilha; na água não.
 */
export class Helicoptero extends Vehicle {
  /** Está no chão (ou numa laje)? */
  pousado = true;
  /** Pousando sozinho. */
  private descendo = false;
  /** Força da hélice (0 a 1) e quanto ela já girou. */
  private forca = 0;
  private helicePos = 0;
  private giro = 0;
  private sobe = 0;
  /** Subir (1) ou descer (−1), para o desenho. */
  private manda = 0;
  private bico = 0;
  private deita = 0;
  private som: LoopSound;
  private espuma: Espuma;
  private disco: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private discoDeTras: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private avisou = 0;
  /** Chão embaixo dele agora (laje, rua ou água) e se é água. */
  private chao = 0;
  private naAgua = false;

  constructor(ctx: PropCtx, o: VehicleOpts) {
    super(ctx, o);
    this.som = ctx.audio.loop('helice', o.pos, 0.95, 150);
    this.espuma = Espuma.da(ctx.b.scene);
    // as pás viram um disco quase transparente quando giram depressa
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    const q = g.createRadialGradient(64, 64, 4, 64, 64, 63);
    q.addColorStop(0, 'rgba(255,255,255,0.5)');
    q.addColorStop(0.3, 'rgba(255,255,255,0.75)');
    q.addColorStop(0.9, 'rgba(255,255,255,0.9)');
    q.addColorStop(0.92, 'rgba(255,190,180,1)');
    q.addColorStop(1, 'rgba(255,255,255,0.2)');
    g.fillStyle = q;
    g.beginPath();
    g.arc(64, 64, 63, 0, 7);
    g.fill();
    const mat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: '#2a2e33', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    const roda = (raio: number, p: THREE.Vector3Tuple, deLado: boolean) => {
      const m = new THREE.Mesh(new THREE.CircleGeometry(raio, 40), mat);
      m.position.set(...p);
      if (deLado) m.rotation.y = Math.PI / 2;
      else m.rotation.x = -Math.PI / 2;
      m.name = 'hélice girando';
      m.renderOrder = 5;
      m.visible = false;
      this.group.add(m);
      return m;
    };
    this.disco = roda(ROTOR.raio, [0, ROTOR.alto - 0.03, 0], false);
    this.discoDeTras = roda(CAUDA.raio, CAUDA.p, true);
  }

  override get altura(): number {
    return this.pousado ? 0 : Math.max(0, this.position.y - groundHeight(this.position.x, this.position.z));
  }

  override get afoga(): boolean {
    return false;
  }

  override get puxaCamera(): boolean {
    return !this.pousado && this.speed > -0.5;
  }

  /** Só atrapalha o trânsito quando está no chão da rua. */
  override caixas() {
    return this.pousado || this.altura < 4 ? super.caixas() : [];
  }

  override place(pos: THREE.Vector3, heading: number, noAr = 0): void {
    super.place(pos, heading);
    this.pousado = !noAr;
    this.descendo = false;
    this.forca = noAr ? 1 : 0;
    this.giro = this.sobe = this.bico = this.deita = 0;
    const g = this.olhaChao(pos.x, pos.y, pos.z);
    this.chao = g.y;
    const firme = !noAr && Math.abs(g.y - pos.y) < 0.6 && g.torto < 0.75;
    [this.pitch, this.roll] = firme ? [THREE.MathUtils.clamp(g.pitch, -0.3, 0.3), THREE.MathUtils.clamp(g.roll, -0.3, 0.3)] : [0, 0];
  }

  override maisUm(): number[] {
    return [this.pousado ? 0 : 1];
  }

  /** Voando, o botão manda pousar; no chão, sair. */
  protected override acoesDirigindo(sai: string): Action[] {
    if (this.pousado) return [{ label: sai, run: () => this.sai() }];
    return [{ label: 'Pousar', run: () => (this.descendo = !this.descendo) }];
  }

  protected override parado(): boolean {
    return this.pousado;
  }

  protected override devagar(): boolean {
    if (this.pousado) return true;
    this.descendo = true;
    this.ctx.hud.toast('Pousando... espere encostar no chão para sair.', 3);
    return false;
  }

  /** O chão embaixo dos esquis: o mais alto (laje, rua, terreno ou água), se é água e quanto está torto. */
  private olhaChao(x: number, y: number, z: number): { y: number; agua: boolean; torto: number; pitch: number; roll: number } {
    const P = this.ctx.b.physics;
    const f = this.forward();
    const l = this.left();
    const topo = y + 0.5;
    const hs = ESQUIS.map(([a, b]) => {
      const [px, pz] = [x + l.x * a + f.x * b, z + l.z * a + f.z * b];
      const ray = new P.R.Ray({ x: px, y: topo, z: pz }, RAY_DOWN);
      const hit = P.world.castRay(ray, TETO + 60, true, P.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, (c) => {
        const parent = c.parent();
        return !parent || parent.isFixed();
      });
      const g = groundHeight(px, pz);
      return hit ? Math.max(g, topo - hit.timeOfImpact * RAY_DOWN_Y) : g;
    });
    const alto = Math.max(...hs);
    const agua = waterHeight(x, z);
    if (agua !== null && agua > alto - 0.15) return { y: agua, agua: true, torto: 0, pitch: 0, roll: 0 };
    const [fe, fd, te, td] = hs;
    return { y: alto, agua: false, torto: alto - Math.min(...hs), pitch: Math.atan2((fe + fd - te - td) / 2, 2.9), roll: Math.atan2((fe + te - fd - td) / 2, 2.12) };
  }

  /** A hélice (um disco) encosta em alguma coisa com o helicóptero em (x, y, z)? */
  private bateHelice(x: number, y: number, z: number): boolean {
    const { physics } = this.ctx.b;
    return !!physics.world.intersectionWithShape({ x, y: y + ROTOR.alto, z }, { x: 0, y: 0, z: 0, w: 1 }, new physics.R.Cylinder(0.12, ROTOR.raio - 0.15), physics.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, this.estranho);
  }

  override step(dt: number, input: Input | null): void {
    const sp = this.spec;
    const vale = input && this.driven && !this.cena;
    const alvo = this.driven && !this.cena ? 1 : this.pousado ? 0 : 1;
    this.forca = THREE.MathUtils.clamp(this.forca + Math.sign(alvo - this.forca) * (dt / (alvo ? ESQUENTA : 6)), 0, 1);
    this.avisou = Math.max(0, this.avisou - dt);
    this.bumpCool = Math.max(0, this.bumpCool - dt);
    if (this.pousado && !vale) return;

    const mv = vale ? input.move() : { x: 0, y: 0 };
    const desce = !!vale && (input.isDown('ShiftLeft') || input.isDown('ShiftRight') || input.isDown('FlyDown'));
    let vert = (vale && input.isDown('Space') ? 1 : 0) - (desce ? 1 : 0);
    this.manda = vert;
    const p = this.position;

    if (this.pousado) {
      this.vel.set(0, 0, 0);
      this.speed = this.sobe = 0;
      if (vert <= 0) return;
      if (this.forca < 0.95) {
        if (!this.avisou) {
          this.avisou = 4;
          this.ctx.hud.toast('Esquentando: espere a hélice pegar força...', 2.5);
        }
        return;
      }
      this.pousado = false;
      this.descendo = false;
    }
    if (!this.driven) this.descendo = true;
    if (vert > 0) this.descendo = false;

    // ---- giro e velocidade
    const v = Math.abs(this.speed) / sp.max;
    this.giro += (-mv.x * (1.25 - 0.6 * v) - this.giro) * Math.min(1, dt * 2.8);
    this.heading += this.giro * dt;
    this.steer += (mv.x * sp.steer - this.steer) * Math.min(1, dt * 6);
    const alto = p.y - this.chao;
    // perto do chão ele vai mais devagar, para dar para pousar com jeito
    const solta = THREE.MathUtils.clamp(0.3 + alto / 14, 0.3, 1);
    let quer = mv.y > 0 ? mv.y * sp.max * solta : mv.y * sp.reverse * solta;
    if (this.descendo && Math.abs(mv.y) < 0.1) quer = 0;
    const muda = THREE.MathUtils.clamp((quer - this.speed) * 0.9, -sp.brake, sp.accel) * dt;
    const f = this.forward();
    this.speed += muda;
    // o corpo demora a acompanhar a virada: escorrega para fora da curva
    this.vel.lerp(f.clone().multiplyScalar(this.speed), Math.min(1, dt * (1.1 + 2.2 * (1 - v))));

    // ---- subir e descer
    if (this.descendo) vert = -0.85;
    const freio = THREE.MathUtils.clamp(alto / 9, 0.16, 1);
    const querV = vert > 0 ? vert * 8 : vert * 8 * freio;
    this.sobe += (querV - this.sobe) * Math.min(1, dt * 2.4);
    if (p.y - groundHeight(p.x, p.z) > TETO && this.sobe > 0) this.sobe = 0;

    // ---- paredes: o corpo pelo colisor, a hélice pelo disco dela
    const desejo = { x: this.vel.x * dt, y: 0, z: this.vel.z * dt };
    this.body.setNextKinematicRotation(this.quat());
    this.controller.computeColliderMovement(this.collider, desejo, this.ctx.b.physics.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, this.estranho);
    const m = this.controller.computedMovement();
    let [nx, nz] = [p.x + m.x, p.z + m.z];
    let pancada = 0;
    if (foraDoMapa(nx, nz, 30) && !foraDoMapa(p.x, p.z, 30)) {
      [nx, nz] = [p.x, p.z];
      this.speed *= 0.5;
      this.vel.multiplyScalar(0.3);
      if (!this.avisou) {
        this.avisou = 5;
        this.ctx.hud.toast('Aqui acaba o mapa. Volte para a cidade!', 3);
      }
    }
    const desceu = this.sobe * dt;
    if (this.bateHelice(nx, p.y + desceu, nz) && !this.bateHelice(p.x, p.y, p.z)) {
      // a hélice ia pegar: volta para trás
      pancada = Math.max(3.2, this.vel.length());
      [nx, nz] = [p.x, p.z];
      if (this.bateHelice(p.x, p.y + desceu, p.z)) this.sobe = 0;
      this.vel.multiplyScalar(-0.35);
      this.speed = this.vel.dot(f);
      if (this.driven) this.ctx.hud.toast('Cuidado com a hélice!', 2);
    } else {
      const quis = Math.hypot(desejo.x, desejo.z);
      if (quis > 0.005) {
        const k = THREE.MathUtils.clamp((m.x * desejo.x + m.z * desejo.z) / (quis * quis), 0, 1);
        if (k < 0.6) {
          pancada = this.vel.length() * (1 - k);
          this.vel.multiplyScalar(k);
          this.speed *= k;
        }
      }
    }
    if (pancada > 3 && this.bumpCool <= 0) {
      this.ctx.audio.oneShot('bump', p);
      this.shakeT = 0.5;
      this.bumpCool = 0.8;
    }

    // ---- chão
    const g = this.olhaChao(nx, p.y, nz);
    this.chao = g.y;
    this.naAgua = g.agua;
    let ny = p.y + this.sobe * dt;
    const piso = g.agua ? g.y + 1.1 : g.torto > 0.75 ? g.y + 0.5 : g.y;
    if (ny <= piso) {
      const firme = piso === g.y;
      if (firme && this.sobe <= 0 && this.vel.length() < 6) {
        if (this.sobe < -3.5) this.ctx.audio.oneShot('bump', p);
        this.pousado = true;
        this.descendo = false;
        this.pitch = THREE.MathUtils.clamp(g.pitch, -0.3, 0.3);
        this.roll = THREE.MathUtils.clamp(g.roll, -0.3, 0.3);
        this.speed = this.sobe = this.giro = 0;
        this.vel.set(0, 0, 0);
      } else {
        if (this.sobe < 0) this.sobe = 0;
        if (!firme && (this.descendo || desce) && !this.avisou) {
          this.avisou = 5;
          this.descendo = false;
          this.ctx.hud.toast(g.agua ? 'Na água não dá para pousar. Procure o chão firme.' : 'O chão aqui é torto demais. Procure um lugar plano.', 3);
        }
      }
      ny = Math.max(ny, piso);
    } else if (!this.pousado) {
      this.pitch *= 1 - Math.min(1, dt * 3);
      this.roll *= 1 - Math.min(1, dt * 3);
    }
    this.body.setNextKinematicTranslation({ x: nx, y: ny, z: nz });
    this.body.setNextKinematicRotation(this.quat());
  }

  // ------------------------------------------------------------- desenho e som

  protected override estado(): Partial<Estado> {
    return { helice: this.helicePos, forca: this.forca, empina: this.manda };
  }

  protected override poeDesenho(dt: number, agora: number, treme: number): void {
    const p = this.naTela;
    const { forca } = this;
    this.helicePos = (this.helicePos + forca * forca * 31 * dt) % (Math.PI * 200);
    const v = this.speed / this.spec.max;
    const k = Math.min(1, dt * 2.2);
    const noAr = this.pousado ? 0 : 1;
    const alvo = noAr * (v * 0.16 + THREE.MathUtils.clamp((this.speed - this.vel.dot(this.forward())) * 0.03, -0.12, 0.12));
    this.bico += (alvo - this.bico) * k;
    this.deita += (noAr * -this.giro * (0.06 + Math.abs(v) * 0.34) - this.deita) * k;
    // parado no ar ele flutua um pouquinho; no chão, com a hélice girando, treme
    const flutua = noAr * (1 - Math.min(1, Math.abs(v) * 2)) * 0.05;
    this.group.position.set(p.x, p.y + treme + flutua * Math.sin(agora * 1.3) + (1 - noAr) * forca * 0.004 * Math.sin(agora * 71), p.z);
    this.group.rotation.set(-this.pitch + this.bico + flutua * 0.2 * Math.sin(agora * 0.9), this.rumoNaTela, this.roll + this.deita + flutua * 0.24 * Math.sin(agora * 0.7), 'YXZ');
    const some = THREE.MathUtils.smoothstep(forca, 0.35, 1);
    this.disco.visible = this.discoDeTras.visible = some > 0.01;
    this.disco.material.opacity = some * 0.2;
    this.venta(dt);
  }

  /** (o giro já foi posto junto com o lugar) */
  protected override giraDesenho(): void {}

  /** Perto do chão a hélice levanta poeira; perto da água, respingos. */
  private venta(dt: number): void {
    const { espuma, forca } = this;
    if (this.driven && espuma.dono !== this) {
      espuma.dono = this;
      espuma.abre(this.position, 0, 1, 1, 0, 0);
    }
    if (espuma.dono !== this) return;
    const p = this.position;
    const alto = p.y - this.chao;
    const sopro = forca > 0.8 && !(this.pousado && !this.driven) ? Math.max(0, 1 - alto / 9) : 0;
    if (sopro > 0.05) {
      espuma.cor(this.naAgua ? '#ffffff' : '#cbb48d', this.naAgua ? 0.3 : 0.85);
      const n = Math.random() < dt * 48 * sopro ? 1 : 0;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const r = 2.4 + Math.random() * 2.8;
        espuma.solta(new THREE.Vector3(p.x + c * r, this.chao + 0.12, p.z + s * r), new THREE.Vector3(c * (3.5 + Math.random() * 3), 0.5 + Math.random() * 0.9, s * (3.5 + Math.random() * 3)), 0.7 + Math.random() * 0.6, this.naAgua ? 0.45 : 0.06);
      }
    }
    espuma.atualiza(dt);
    if (!this.driven && espuma.acabou) espuma.dono = null;
  }

  protected override rotacao(): number {
    return Math.min(1, this.forca * 0.75 + (this.manda > 0 ? 0.18 : 0) + (Math.abs(this.speed) / this.spec.max) * 0.07);
  }

  override syncVisual(dt: number): void {
    super.syncVisual(dt);
    const p = this.position;
    const { forca } = this;
    if (this.engine) this.engine.on = forca > 0.04;
    this.som.pos.copy(p);
    this.som.gain = forca * forca * (this.pousado ? 0.75 : 1);
    this.som.ritmo = 0.35 + 0.65 * forca + (this.manda > 0 ? 0.05 : 0);
    // luz vermelha piscando em cima da cauda, enquanto a hélice gira
    this.feito.acesos.z = forca > 0.05 && (performance.now() / 1000) % 1.1 < 0.16 ? 3.5 : 0;
  }

  /** O farol dele aponta para o chão, um pouco para a frente. */
  override farol(): void {
    super.farol();
    const f = this.forward();
    const p = this.position;
    const d = LUZ.farolD.value.set(f.x * 0.6, -0.8, f.z * 0.6);
    // a luz do jogo alcança 30 m: mais alto que isso, ela "nasce" no meio do caminho e o círculo continua no chão
    const alto = Math.max(0, p.y - this.chao);
    const anda = Math.max(0, alto / 0.8 - 11);
    LUZ.farolP.value.set(p.x + f.x * 1.4, p.y + 0.6, p.z + f.z * 1.4, LUZ.farolP.value.w * (this.forca > 0.3 ? 1.8 * THREE.MathUtils.clamp(1.6 - alto / 60, 0, 1) : 0));
    LUZ.farolP.value.x += d.x * anda;
    LUZ.farolP.value.y += d.y * anda;
    LUZ.farolP.value.z += d.z * anda;
  }

  /** Por quem vem de fora: a porta fica na altura do peito. */
  protected override poeItens(p: THREE.Vector3): void {
    super.poeItens(p);
    this.item.pos.y = p.y + 0.8;
  }
}
