import { vibra } from '../core/Vibra';
import * as THREE from 'three';
import type { Interactable } from '../interaction/Interaction';
import type { CharacterModel, Look } from '../player/CharacterModel';
import { VISUAIS } from '../world/moradores/rotina';
import type { Pessoa } from '../world/moradores/Moradores';
import { sorteia } from '../world/comercio/util';
import type { Vehicle } from '../vehicles/Vehicle';
import type { CenaDoCorpo } from '../vehicles/embarque';
import { twoWheels } from '../vehicles/catalogo';
import { Alguem } from './Alguem';
import type { Crime } from './Crime';
import { suave } from './Cena';
import { Socorro } from './Socorro';

/** Velocidade (m/s) em que a pessoa só se desequilibra, e a partir da qual ela é jogada longe. */
export const DEVAGAR = 4.5;
export const RAPIDO = 10.5;
/** Esbarrão mais leve do que isto não conta. */
const NADA = 1.6;

const RECLAMA = ['Ei! Tá cego, é?', 'Oxe! Quase me derruba, macho!', 'Presta atenção, criatura!', 'Arre égua! Olha por onde anda!', 'Tirou carteira onde, na feira?'];
const LEVANTOU = ['Ai, minha perna... tô bem, tô bem.', 'Valha-me Nossa Senhora, que susto...', 'Deu sorte que eu sou duro na queda!', 'Ai, ai... vou pra casa.'];
const POVO = ['Atropelaram! Acode aqui!', 'Meu Deus do céu! Chama a ambulância!', 'Vixe Maria! Alguém ajuda!'];
const OBRIGADO = ['Obrigado por parar... tem gente que foge.', 'Fica comigo até chegar a ambulância...', 'Tá doendo... mas brigado, visse?'];

export type Estado = 'tonto' | 'voa' | 'chao' | 'cuidado' | 'levanta' | 'manca' | 'embora';

let mancha: THREE.Mesh | null = null;
/** Manchinha escura no chão, de borda irregular. */
function manchaNoChao(): THREE.Mesh {
  if (!mancha) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4;
      const r = i < 6 ? 6 : 10 + (i % 5) * 3;
      g.fillStyle = `rgba(74,12,10,${i < 6 ? 0.9 : 0.75})`;
      g.beginPath();
      g.ellipse(32 + Math.sin(a) * r, 32 + Math.cos(a) * r, i < 6 ? 11 : 2.4 + (i % 3), i < 6 ? 9 : 2 + (i % 2), a, 0, 7);
      g.fill();
    }
    mancha = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    mancha.name = 'mancha no chão';
  }
  return mancha.clone();
}

/** Quem foi atropelado: cambaleia, cai ou é jogado longe; depois levanta mancando ou espera a ambulância. */
export class Vitima {
  t = 0;
  estado: Estado;
  /** Esperando socorro há quanto tempo (s). */
  espera = 0;
  ajudado = false;
  private deitou = 0;
  private lado = Math.random() < 0.5 ? 1 : -1;
  private de = new THREE.Vector3();
  private ate = new THREE.Vector3();
  private alto = 0;
  private dura = 1;
  private bateu = false;
  private marca: THREE.Mesh | null = null;
  private rumo: number;
  /** Quanto o corpo está fora do chão (na mão dos socorristas). */
  readonly corpo = new THREE.Vector3();

  constructor(
    private c: Crime,
    readonly q: Alguem,
    readonly forca: 'leve' | 'media' | 'forte',
    /** Para onde o veículo ia. */
    d: THREE.Vector3,
    v: number,
  ) {
    this.rumo = Math.atan2(d.x, d.z);
    if (forca === 'leve') {
      this.estado = 'tonto';
      q.a.faz('leva');
      q.a.qu = d.x * 1.7;
      q.a.qw = d.z * 1.7;
      return;
    }
    this.estado = 'voa';
    const forte = forca === 'forte';
    // cai de frente para o carro, com a cabeça para longe dele
    q.a.yaw = q.a.olha = this.rumo + Math.PI;
    this.de.copy(q.pos);
    let longe = forte ? Math.min(10, 1 + v * 0.38) : 1.4 + v * 0.14;
    longe = Math.min(longe, Math.max(0.2, this.livre(d, longe + 2) - 2));
    this.ate.copy(this.de).addScaledVector(d, longe);
    this.ate.y = c.m.city.data.pisoEm(this.ate.x, this.ate.z);
    this.alto = forte ? Math.min(2, 0.7 + v * 0.045) : 0.28;
    this.dura = forte ? 0.75 + longe * 0.07 : 0.62;
    this.corpo.copy(this.de);
    q.cena = (dt) => this.poe(dt);
  }

  private livre(d: THREE.Vector3, ate: number): number {
    const { physics: P } = this.c.ctx.b;
    const h = P.world.castRay(new P.R.Ray({ x: this.de.x, y: this.de.y + 0.7, z: this.de.z }, d), ate, true, P.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, (c) => c.isEnabled() && (!c.parent() || c.parent()!.isFixed()));
    return h ? h.timeOfImpact : ate;
  }

  /** No chão, precisando de ajuda? */
  get ferida(): boolean {
    return this.estado === 'chao' && this.fica;
  }
  /** Machucou de verdade: não levanta sozinha. */
  fica = false;
  /** Meio do corpo deitado. */
  get meio(): THREE.Vector3 {
    const { yaw } = this.q.a;
    return new THREE.Vector3(this.corpo.x - Math.sin(yaw) * 0.9, this.corpo.y, this.corpo.z - Math.cos(yaw) * 0.9);
  }

  /** O corpo enquanto não está de pé. */
  private poe(dt: number): void {
    const { q, corpo } = this;
    const { modelo, a } = q;
    let rola = 0;
    if (this.estado === 'voa') {
      const k = Math.min(1, this.t / this.dura);
      const forte = this.forca === 'forte';
      // no ar até ~65% do tempo; depois escorrega (e, na forte, rola) no chão
      const ar = Math.min(1, k / 0.62);
      const anda = 1 - (1 - k) ** 1.7;
      corpo.lerpVectors(this.de, this.ate, anda);
      corpo.y = THREE.MathUtils.lerp(this.de.y, this.ate.y, anda) + this.alto * 4 * ar * (1 - ar);
      this.deitou = Math.min(1, ar * (forte ? 1.7 : 1.05));
      if (forte) rola = suave((k - 0.5) / 0.5) * Math.PI * 2 * this.lado;
      if (ar >= 1 && !this.bateu) {
        this.bateu = true;
        this.c.ctx.audio.oneShot('bump', corpo);
        this.c.arsenal.efeitos.poeira(corpo, 0.8);
      }
      if (k >= 1) this.muda('chao');
    } else if (this.estado === 'levanta') this.deitou = Math.max(0, 1 - this.t / 1.7);
    a.poe(corpo.x, corpo.z, a.yaw);
    q.y = corpo.y;
    const k = suave(this.deitou);
    q.raiz.position.set(corpo.x, corpo.y + 0.13 * k, corpo.z);
    q.corpo.rotation.set((-Math.PI / 2) * k, a.yaw, 0, 'YXZ');
    modelo.group.rotation.y = rola;
    const voando = this.estado === 'voa';
    const erguido = this.estado === 'cuidado';
    modelo.pose(voando ? 'voa-longe' : erguido ? 'na-maca' : 'caido', dt, () => {
      modelo.deita();
      if (voando) {
        const s = Math.sin(this.t * 17);
        modelo.armL.rotation.set(-1.1 + s * 0.5, 0, -1.3);
        modelo.armR.rotation.set(-0.7 - s * 0.5, 0, 1.4);
        modelo.legL.rotation.set(-0.9 + s * 0.35, 0, -0.2);
        modelo.legR.rotation.set(-0.3 - s * 0.35, 0, 0.2);
        modelo.kneeL.rotation.x = modelo.kneeR.rotation.x = 0.9;
        modelo.spine.rotation.x = 0.3;
      } else if (!erguido) {
        // a mão na perna que dói, e o rosto virado
        modelo.armL.rotation.set(0.25, 0, -0.95);
        modelo.elbowL.rotation.x = -0.9;
        modelo.legR.rotation.set(-0.75, 0, 0.1);
        modelo.kneeR.rotation.x = 1.25;
        modelo.armR.rotation.set(-0.35, 0, 0.12);
        modelo.elbowR.rotation.x = -0.25;
        modelo.head.rotation.y = 0.5 * this.lado + Math.sin(this.t * 0.9) * 0.18;
        if (this.estado === 'levanta') {
          // apoia a mão e senta antes de ficar em pé
          const s = Math.sin(Math.min(1, this.t / 1.7) * Math.PI);
          modelo.spine.rotation.x = 0.85 * s;
          modelo.kneeL.rotation.x = 1.5 * s;
          modelo.legL.rotation.x = -1.2 * s;
          modelo.armL.rotation.set(0.6 * s, 0, -0.5);
        }
      }
      modelo.spine.rotation.x += Math.sin(this.t * 2.6) * 0.02;
    });
  }

  /** O carro encostou: sai do caminho dele. */
  empurra(dx: number, dz: number): void {
    const { a } = this.q;
    this.corpo.x += dx;
    this.corpo.z += dz;
    a.poe(a.u + dx, a.w + dz, a.yaw);
    this.marca?.position.add(new THREE.Vector3(dx, 0, dz));
  }

  muda(e: Estado): void {
    this.estado = e;
    this.t = 0;
    if (e === 'chao' && this.fica && this.forca === 'forte') {
      const m = (this.marca = manchaNoChao());
      const { yaw } = this.q.a;
      const { data } = this.c.m.city;
      const [x, z] = [this.corpo.x - Math.sin(yaw) * 1.5, this.corpo.z - Math.cos(yaw) * 1.5];
      m.position.set(x, Math.max(data.pisoEm(x, z), this.corpo.y) + 0.012, z);
      m.rotation.y = Math.random() * 6;
      m.scale.setScalar(0.01);
      this.c.ctx.b.scene.add(m);
    }
    if (e === 'manca') {
      this.q.modelo.group.rotation.y = 0;
      this.q.soltaDaCena();
    }
  }

  /** Devolve se continua existindo. */
  update(dt: number, carro: Vehicle | null): boolean {
    const { q, c } = this;
    this.t += dt;
    const eu = c.ctx.player.feet();
    const olho = carro?.position ?? eu;
    if (this.estado === 'tonto') {
      if (this.t > 0.45) {
        q.para();
        q.olhaPara(olho);
        q.a.base = this.t > 0.7 && this.t < 3 ? 'fala' : 'parado';
      }
      if (this.t > 3.4) this.muda('embora');
    } else if (this.estado === 'chao') {
      if (this.fica) this.espera += dt;
      else if (this.t > 3.4) {
        this.muda('levanta');
        if (q.longe(eu) < 25) c.ctx.hud.toast(`"${sorteia(LEVANTOU)}"`, 3);
      }
    } else if (this.estado === 'levanta') {
      if (this.t > 1.7) this.muda('manca');
    } else if (this.estado === 'embora' || this.estado === 'manca') {
      q.a.base = 'parado';
      const longe = Math.atan2(q.x - olho.x, q.z - olho.z);
      q.corre(longe, this.estado === 'manca' ? 0.75 : 1.35);
    }
    if (this.marca) {
      const s = Math.min(0.62, this.marca.scale.x + dt * 0.12);
      this.marca.scale.set(s, 1, s);
    }
    q.update(dt);
    if (this.estado === 'manca') {
      // arrasta uma perna, com a mão na coxa
      const m = q.modelo;
      const p = Math.sin(this.t * 6);
      m.spine.rotation.z += 0.13 * p + 0.06;
      m.spine.rotation.x += 0.16;
      m.legR.rotation.x *= 0.45;
      m.kneeR.rotation.x *= 0.25;
      m.armR.rotation.set(-0.2, 0, 0.1);
      m.elbowR.rotation.x = -0.35;
    }
    if (this.estado === 'cuidado') return true;
    const longe = q.longe(eu);
    if (longe > 120) return false;
    return !((this.estado === 'embora' || this.estado === 'manca') && this.t > 4 && (longe > 80 || (longe > 20 && c.m.transito.escondido(q.x, q.z))));
  }

  /** Quem joga se ajoelhou do lado: a dor alivia um pouco. */
  limpaMarca(): void {
    this.marca?.removeFromParent();
    this.marca = null;
  }
  fim(): void {
    this.limpaMarca();
    this.q.fim();
  }
}

/** Gente na frente do carro de quem joga: o esbarrão, a queda, o socorro, a ambulância e a polícia. */
export class Atropelamento implements CenaDoCorpo {
  readonly lista: Vitima[] = [];
  socorro: Socorro | null = null;
  private avisou = 0;
  private ajuda: { v: Vitima; t: number; pos: THREE.Vector3; yaw: number } | null = null;
  private falouEm = 0;
  private relogio = 0;
  private ate = 0;

  constructor(private c: Crime) {
    const { ctx } = c;
    const it: Interactable = ctx.ix.add({ name: 'Pessoa ferida', pos: new THREE.Vector3(0, -99, 0), radius: 2, actions: () => {
      const v = this.aoLado();
      return v && !ctx.player.anchor && !ctx.player.flying && !c.preso && !c.filmando ? [{ label: 'Ajudar', run: () => this.ajoelha(v) }] : [];
    } });
    ctx.ix.onUpdate(() => {
      const v = this.lista.length ? this.aoLado() : null;
      if (v) it.pos.copy(v.meio).setY(v.corpo.y + 0.5);
      else it.pos.y = -99;
    });
  }

  private aoLado(): Vitima | null {
    const eu = this.c.ctx.player.feet();
    return this.lista.find((v) => v.ferida && !v.ajudado && v.meio.distanceTo(eu) < 2.4) ?? null;
  }

  // ------------------------------------------------------------ a batida

  private bate(v: Vehicle, dt: number): void {
    const { m } = this.c;
    const vel = Math.abs(v.speed);
    if (vel < 0.4 || v.kind === 'barco' || v.kind === 'heli' || !m.moradores) return;
    const f = v.forward();
    const p = v.position;
    const { half: [hx, , hz], centro = 0 } = v.spec;
    const s = Math.sign(v.speed);
    const pega = (x: number, y: number, z: number) => {
      const [dx, dz] = [x - p.x, z - p.z];
      const frente = dx * f.x + dz * f.z - centro;
      const lado = dx * f.z - dz * f.x;
      return Math.abs(y - p.y) < 1.2 && Math.abs(lado) < hx + 0.2 && Math.abs(frente) < hz + 0.28 ? { frente, lado } : null;
    };
    for (const q of [...m.moradores.lista]) {
      const b = pega(q.x, q.y, q.z);
      if (!b) continue;
      // aluno, e quem está perto da escola: sempre escapa
      if (m.moradores.protegida(q)) {
        const k = (hx + 0.35 - Math.abs(b.lado)) * (b.lado < 0 ? -1 : 1);
        q.x += f.z * k;
        q.z -= f.x * k;
        continue;
      }
      if (vel < NADA) continue;
      // (de raspão no lado do carro é só um tranco)
      this.atinge(v, q, b.frente * s < hz * 0.45 ? Math.min(vel, DEVAGAR * 0.9) : vel, b.lado);
    }
    // quem já levou a pancada: o carro não passa por cima, empurra para o lado e perde o embalo
    for (const e of this.lista) {
      if (e.estado === 'voa' || e.estado === 'cuidado') continue;
      const deitada = e.estado === 'chao' || e.estado === 'levanta';
      const pontos = deitada ? [e.corpo, e.meio, e.meio.multiplyScalar(2).sub(e.corpo)] : [e.q.pos];
      const b = pontos.map((q) => pega(q.x, q.y, q.z)).filter((q) => q !== null).sort((a, c) => Math.abs(a.lado) - Math.abs(c.lado))[0];
      if (!b) continue;
      if (deitada) v.speed *= 1 - Math.min(1, dt * 9);
      const l = Math.abs(b.lado) < 0.05 ? 1 : Math.sign(b.lado);
      const k = l * Math.min(hx + 0.22 - Math.abs(b.lado), dt * (deitada ? 2.5 : 5));
      e.empurra(f.z * k, -f.x * k);
    }
    // policial no meio da rua: é agressão das grandes
    if (vel > DEVAGAR) for (const o of [...this.c.policia.oficiais]) if (pega(o.q.x, o.q.y, o.q.z)) {
      this.c.arsenal.noPolicial(o, vel * 7, p, false, true);
      this.tranco(v, 'media', o.q.pos);
    }
  }

  private tranco(v: Vehicle, forca: Vitima['forca'], onde: THREE.Vector3): void {
    const { audio } = this.c.ctx;
    audio.oneShot(forca === 'leve' ? 'click' : 'pancada', onde);
    if (forca !== 'leve') audio.oneShot('bump', onde);
    v.tranco(forca === 'leve' ? 0.75 : forca === 'media' ? 0.8 : 0.74, forca === 'leve' ? 0 : forca === 'media' ? 0.045 : 0.09, onde);
    if (forca !== 'leve' && twoWheels(v.kind)) v.derruba();
  }

  atinge(v: Vehicle, p: Pessoa, vel: number, lado: number): Vitima {
    const { c } = this;
    const { hud } = c.ctx;
    const forca = vel < DEVAGAR ? 'leve' : vel < RAPIDO ? 'media' : 'forte';
    const f = v.forward().multiplyScalar(Math.sign(v.speed) || 1);
    const look: Look = VISUAIS[p.visual];
    const q = new Alguem(c.ctx, c.m.city.data, 'Morador', look, p.x, p.z, p.rumo, p.y);
    c.m.moradores!.leva(p);
    // vai para a frente do carro e um pouco para o lado em que foi pega
    const fl = v.forward();
    const k = THREE.MathUtils.clamp(lado / v.spec.half[0], -1, 1) * (forca === 'leve' ? 1.2 : 0.32) * (twoWheels(v.kind) ? 1.6 : 1);
    const d = f.clone().add(new THREE.Vector3(fl.z * k, 0, -fl.x * k)).setY(0).normalize();
    const e = new Vitima(c, q, forca, d, vel);
    e.fica = forca === 'forte' || (forca === 'media' && Math.random() < 0.4);
    while (this.lista.length >= (c.m.celular ? 3 : 6)) {
      const velha = this.lista.find((o) => o.estado !== 'cuidado') ?? this.lista[0];
      this.some(velha);
    }
    this.lista.push(e);
    this.tranco(v, forca, q.pos);
    if (forca === 'leve') {
      hud.toast(`"${sorteia(RECLAMA)}"`, 3);
      return e;
    }
    if (forca === 'forte') c.arsenal.efeitos.gotas(q.pos.setY(q.y + 1), f);
    vibra(forca === 'forte' ? 1 : 0.6, 160);
    c.atropelou(q.pos, forca === 'forte');
    if (this.avisou++ < 2) hud.toast(e.fica ? 'Você atropelou uma pessoa! Pare, desça e ajude: a ambulância vem mais rápido e a polícia pega mais leve.' : 'Você derrubou uma pessoa! Cuidado com quem está na rua.', 6);
    else hud.toast(`"${sorteia(POVO)}"`, 3.5);
    return e;
  }

  // ------------------------------------------------------------ parar e ajudar

  private ajoelha(v: Vitima): void {
    const { player } = this.c.ctx;
    if (this.ajuda || player.anchor) return;
    const pe = player.feet();
    const alvo = v.meio;
    const yaw = Math.atan2(alvo.x - pe.x, alvo.z - pe.z);
    // (ajoelhado a meio metro do corpo)
    const d = Math.hypot(alvo.x - pe.x, alvo.z - pe.z);
    const pos = d > 0.75 ? new THREE.Vector3(alvo.x - Math.sin(yaw) * 0.75, pe.y, alvo.z - Math.cos(yaw) * 0.75) : pe.clone();
    this.ajuda = { v, t: 0, pos, yaw };
    v.ajudado = true;
    player.takePose({ kind: 'sit', pos: pos.clone().setY(pos.y + 0.45), yaw, exit: pos.clone(), cena: () => this });
    this.c.ctx.hud.toast(`"${sorteia(OBRIGADO)}"`, 3.5);
  }
  poe(root: THREE.Object3D, modelo: THREE.Object3D, look: CharacterModel, dt: number): void {
    const a = this.ajuda;
    if (!a) return;
    const k = suave(Math.min(a.t / 0.5, (4.2 - a.t) / 0.5));
    root.position.copy(a.pos);
    modelo.rotation.set(0, a.yaw, 0);
    look.pose('ajoelha', dt, () => {
      look.solta();
      // um joelho no chão, inclinado para a pessoa
      look.hips.position.y -= 0.4 * k;
      look.legL.rotation.x = -1.45 * k;
      look.kneeL.rotation.x = 1.6 * k;
      look.legR.rotation.x = 0.15 * k;
      look.kneeR.rotation.x = 1.5 * k;
      look.footR.rotation.x = 0.5 * k;
      look.spine.rotation.x = 0.55 * k;
      look.head.rotation.x = 0.2 * k;
      const s = Math.sin(a.t * 5) * 0.09;
      look.armL.rotation.set((-0.75 + s) * k, 0, 0.12);
      look.armR.rotation.set((-0.85 - s) * k, 0, -0.12);
      look.elbowL.rotation.x = look.elbowR.rotation.x = -0.45 * k;
    });
  }
  mira(): THREE.Vector3 {
    return this.ajuda ? this.ajuda.pos.clone().setY(this.ajuda.pos.y + 0.8) : this.c.ctx.player.feet();
  }

  private ajudando(dt: number): void {
    const a = this.ajuda;
    if (!a) return;
    a.t += dt;
    const { player } = this.c.ctx;
    if (a.t < 4.2 && player.anchor) return;
    this.ajuda = null;
    player.standUp();
    player.facing = a.yaw;
    if (a.t < 4.2) return;
    // a ambulância sai já
    a.v.espera = Math.max(a.v.espera, 60);
    this.c.ajudou();
  }

  // ------------------------------------------------------------ cada quadro

  update(dt: number): void {
    const { c } = this;
    this.relogio += dt;
    const { garage } = c.m;
    const carro = garage.driving;
    if (carro && !c.preso && !c.filmando) this.bate(carro, dt);
    if (!this.lista.length && !this.socorro) return;
    this.ajudando(dt);
    for (const v of [...this.lista]) if (!v.update(dt, carro)) this.some(v);
    if (this.socorro && !this.socorro.update(dt)) this.fimDoSocorro();
    // alguém liga para o socorro: em pouco tempo, ou na hora se quem joga ajudou
    const fila = this.lista.filter((v) => v.ferida && v !== this.ajuda?.v && v.espera > 9).sort((a, b) => b.espera - a.espera)[0];
    if (fila && !this.socorro && this.relogio > this.ate) {
      this.ate = this.relogio + 2;
      const q = c.policia.saida(fila.meio, fila.ajudado ? 60 : 90);
      if (q) {
        this.socorro = new Socorro(c, fila, q);
        if (this.relogio > this.falouEm) c.ctx.hud.toast('A ambulância está vindo.', 3);
        this.falouEm = this.relogio + 20;
      } else if (fila.espera > 100) {
        // (lugar sem rua por perto: vai a pé, com a ajuda de alguém)
        fila.fica = false;
        fila.muda('levanta');
      }
    }
  }

  private fimDoSocorro(): void {
    const s = this.socorro;
    if (!s) return;
    this.socorro = null;
    s.fim();
    if (s.levou) this.some(s.v);
    else if (this.lista.includes(s.v) && (s.v.estado === 'chao' || s.v.estado === 'cuidado')) {
      s.v.fica = false;
      s.v.muda('levanta');
    }
  }
  private some(v: Vitima): void {
    const i = this.lista.indexOf(v);
    if (i < 0) return;
    this.lista.splice(i, 1);
    if (this.ajuda?.v === v) {
      this.ajuda = null;
      this.c.ctx.player.standUp();
    }
    if (this.socorro?.v === v && !this.socorro.levou) this.socorro.larga();
    v.fim();
  }

  /** Outra cena vai tomar conta (preso, hospital, jogo carregado): a rua fica limpa. */
  limpa(): void {
    this.socorro?.fim();
    this.socorro = null;
    if (this.ajuda) {
      this.ajuda = null;
      this.c.ctx.player.standUp();
    }
    for (const v of this.lista.splice(0)) v.fim();
  }
}
