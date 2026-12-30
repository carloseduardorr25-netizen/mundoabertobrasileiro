import * as THREE from 'three';
import type { Atleta } from '../escola/esportes/Atleta';
import type { LuzesDosVeiculos } from '../vehicles/luzes';
import { Feito } from '../vehicles/oficina';
import { MACA } from '../vehicles/oficina/ambulancia';
import { molejo, rodado } from '../vehicles/rodas';
import { MODELOS } from '../vehicles/catalogo';
import { Alguem } from './Alguem';
import type { Vitima } from './Atropela';
import { suave } from './Cena';
import type { Crime } from './Crime';
import { fardaDoSocorro, Maca } from './Hospital';
import { Viatura } from './Policia';

const { half: [HX, , HZ] } = MODELOS.ambulancia.spec;
/** Fundo do salão (altura do piso e onde a maca fica), e a pessoa deitada na maca. */
const PISO = 0.615;
const NO_SALAO = [0.12, -1.42] as const;
const COLCHAO = 0.67;
const PES = -0.86;

/** A ambulância que anda na rua: o mesmo jeito de andar da viatura, com o desenho dela e a porta de trás. */
class Ambulancia extends Viatura {
  readonly grupo = new THREE.Group();
  readonly feito: Feito;
  tampa = 0;
  /** A maca está aqui dentro? */
  comMaca = true;
  constructor(p: Crime['policia'], x: number, z: number, rumo: number) {
    super(p, -1, x, z, rumo, 'ambulancia');
    this.grupo.name = 'ambulância na rua';
    this.feito = new Feito(this.grupo, 'ambulancia', '#f4f4f0');
    p.ctx.b.scene.add(this.grupo);
  }
  override desenha(noite: boolean, luzes: LuzesDosVeiculos): void {
    this.m.decompose(this.grupo.position, this.grupo.quaternion, this.grupo.scale);
    this.grupo.updateMatrixWorld(true);
    this.feito.mexe({ ...this.estado, tampa: this.tampa });
    molejo(rodado('ambulancia')!, this.grupo.matrixWorld, this.feito.pecas);
    if (!this.comMaca) this.feito.pecas[MACA].makeScale(0, 0, 0);
    const q = (this.luz * 1.7) % 1;
    const pisca = (w: number) => (w < 0.4 && w % 0.2 < 0.12 ? 3 : 0);
    this.feito.acesos.z = pisca(q);
    this.feito.acesos.w = pisca((q + 0.5) % 1);
    luzes.acende(this.m, this.feito.ficha, noite ? '#fff1c4' : null, this.v < 0.5 ? '#ff3a24' : noite ? '#8a1408' : null, this.feito.pecas);
  }
  override fim(): void {
    super.fim();
    this.feito.descarta();
    this.grupo.removeFromParent();
  }
}

type Etapa = 'vem' | 'desce' | 'cuida' | 'sobe' | 'leva' | 'entra' | 'fecha' | 'parte';

/** Uma ambulância para uma pessoa: chega, os dois socorristas cuidam, a maca leva, e ela vai embora de sirene. */
export class Socorro {
  readonly carro: Ambulancia;
  etapa: Etapa = 'vem';
  /** A pessoa já está dentro da ambulância. */
  levou = false;
  private t = 0;
  private total = 0;
  private gente: Alguem[] = [];
  private maca: Maca | null = null;
  private macaEm = { p: new THREE.Vector3(), rumo: 0 };
  /** Caminho da maca, da porta de trás até a pessoa. */
  private via: THREE.Vector3[] = [];
  private d = 0;
  private largou = false;
  private tique = 0;

  constructor(
    private c: Crime,
    readonly v: Vitima,
    q: { x: number; z: number; rumo: number },
  ) {
    this.carro = new Ambulancia(c.policia, q.x, q.z, q.rumo);
    c.policia.socorro.push(this.carro);
  }

  larga(): void {
    this.largou = true;
  }

  private chao(p: THREE.Vector3): THREE.Vector3 {
    p.y = this.c.policia.chao(p.x, p.z, p.y);
    return p;
  }
  private muda(e: Etapa): void {
    this.etapa = e;
    this.t = 0;
  }
  private passo(a: Atleta, p: THREE.Vector3, v: number): number {
    const [dx, dz] = [p.x - a.u, p.z - a.w];
    const d = Math.hypot(dx, dz);
    const q = d < 0.06 ? 0 : Math.min(v, d * 4);
    a.qu = d ? (dx / d) * q : 0;
    a.qw = d ? (dz / d) * q : 0;
    return d;
  }

  /** Lugar da maca com `d` metros andados no caminho, e o rumo dela ali. */
  private no(d: number): { p: THREE.Vector3; rumo: number; fim: boolean } {
    const l = this.via;
    let falta = d;
    for (let i = 0; i < l.length - 1; i++) {
      const n = l[i].distanceTo(l[i + 1]);
      if (falta <= n || i === l.length - 2) {
        const k = Math.min(1, falta / Math.max(n, 0.01));
        return { p: l[i].clone().lerp(l[i + 1], k), rumo: Math.atan2(l[i + 1].x - l[i].x, l[i + 1].z - l[i].z), fim: i === l.length - 2 && k >= 1 };
      }
      falta -= n;
    }
    return { p: l[0].clone(), rumo: 0, fim: true };
  }
  private naMaca(): THREE.Vector3 {
    const { p, rumo } = this.macaEm;
    return new THREE.Vector3(p.x + Math.sin(rumo) * PES, p.y + COLCHAO, p.z + Math.cos(rumo) * PES);
  }
  private deitaNaMaca(): void {
    this.v.corpo.copy(this.naMaca());
    this.v.q.a.yaw = this.macaEm.rumo + Math.PI;
  }

  private desce(): void {
    const { c, carro, v } = this;
    carro.desceu = true;
    const alvo = v.meio;
    for (const [nome, jeito, l] of [['Naldo', 'moço', 1], ['Marlene', 'moça', -1]] as const) {
      const q = carro.em(l * (HX + 0.5), HZ - 1.5);
      const g = new Alguem(c.ctx, c.m.city.data, nome, fardaDoSocorro(nome, jeito), q.x, q.z, carro.rumo, carro.y);
      g.sombra(!c.m.celular);
      this.gente.push(g);
    }
    // a maca dá a volta pelo lado em que a pessoa está, e para ao lado dela
    const dx = (alvo.x - carro.x) * Math.cos(carro.rumo) - (alvo.z - carro.z) * Math.sin(carro.rumo);
    const s = dx >= 0 ? 1 : -1;
    const tras = carro.em(0.12, -HZ - 1.3);
    const quina = carro.em(s * (HX + 1.1), -HZ - 0.7);
    const frente = carro.em(s * (HX + 1.1), HZ + 0.2);
    const { yaw } = v.q.a;
    const perto = [1, -1].map((k) => alvo.clone().add(new THREE.Vector3(Math.cos(yaw) * k, 0, -Math.sin(yaw) * k).multiplyScalar(0.85))).sort((a, b) => a.distanceTo(frente) - b.distanceTo(frente))[0];
    const f = (alvo.x - carro.x) * Math.sin(carro.rumo) + (alvo.z - carro.z) * Math.cos(carro.rumo);
    this.via = f < -HZ - 0.5 ? [tras, perto] : f < HZ ? [tras, quina, perto] : [tras, quina, frente, perto];
    this.muda('desce');
  }

  update(dt: number): boolean {
    const { carro, c, v } = this;
    const { transito } = c.m;
    this.t += dt;
    this.total += dt;
    const { audio } = c.ctx;
    const eu = c.ctx.player.feet();
    const alvo = v.meio;
    carro.dist = Math.hypot(carro.x - transito.camera.position.x, carro.z - transito.camera.position.z);
    if (this.largou && this.etapa !== 'parte') this.vaiEmbora();
    // (na hora de ir embora ela não tem alvo: segue para longe)
    if (this.etapa === 'parte') carro.anda(dt, this.fuga, 0, 0);
    else carro.anda(dt, { x: alvo.x, y: v.corpo.y, z: alvo.z }, 0, 1);
    const [a, b] = this.gente;
    const e = this.etapa;
    if (e === 'vem') {
      const longe = carro.longe(alvo);
      if (carro.v < 0.5 && ((carro.chegou && longe < 40) || longe < 12)) this.desce();
      else if (this.total > 50 || (this.total > 25 && longe > 200)) return false;
    } else if (e === 'desce') {
      carro.tampa = suave((this.t - 1) / 0.8);
      const lado = alvo.clone().add(new THREE.Vector3(alvo.x - this.via.at(-1)!.x, 0, alvo.z - this.via.at(-1)!.z).normalize().multiplyScalar(0.62));
      const da = a.vai(lado, 3.2, 0.25);
      if (da < 0.4) {
        a.a.base = 'agachado';
        a.olhaPara(alvo);
      }
      // ela vai atrás buscar a maca
      if (!this.maca) {
        const porta = carro.em(0.12, -HZ - 1.9);
        const quina = carro.em(-HX - 0.7, -HZ - 0.9);
        const jaDeu = (b.x - carro.x) * Math.sin(carro.rumo) + (b.z - carro.z) * Math.cos(carro.rumo) < -HZ - 0.4;
        this.passo(b.a, jaDeu ? porta : quina, 3);
        b.a.olha = carro.rumo;
        if (b.longe(porta) < 0.5 && this.t > 1.8) {
          carro.comMaca = false;
          this.maca = new Maca();
          c.ctx.b.scene.add(this.maca.raiz);
          audio.oneShot('door', b.pos);
          this.d = 0;
        }
      } else {
        this.d += dt * Math.min(2.1, 0.4 + this.d);
        const q = this.no(this.d);
        this.empurra(q.p, q.rumo, dt);
        if (q.fim && da < 0.4) this.muda('cuida');
      }
      if (this.t > 40) return false;
    } else if (e === 'cuida') {
      b.para();
      b.olhaPara(alvo);
      b.a.base = 'parado';
      if (this.t > 0.4) this.passo(b.a, alvo.clone().add(new THREE.Vector3(Math.sin(v.q.a.yaw), 0, Math.cos(v.q.a.yaw)).multiplyScalar(0.95)), 1.8);
      if (this.t > 1.2) b.a.base = 'agachado';
      if (this.t > 1) a.a.base = Math.sin(this.t * 2) > 0 ? 'mexe' : 'agachado';
      if (this.t > 3.4) {
        this.de = v.corpo.clone();
        this.yaw0 = v.q.a.yaw;
        // vira a maca para o corpo não precisar girar muito
        v.muda('cuidado');
        this.muda('sobe');
      }
    } else if (e === 'sobe') {
      const k = suave((this.t - 0.3) / 1.2);
      const ate = this.naMaca();
      v.corpo.lerpVectors(this.de, ate, k);
      v.corpo.y = THREE.MathUtils.lerp(this.de.y, ate.y, suave(k * 1.7)) + Math.sin(k * Math.PI) * 0.12;
      const gira = Math.atan2(Math.sin(this.macaEm.rumo + Math.PI - this.yaw0), Math.cos(this.macaEm.rumo + Math.PI - this.yaw0));
      v.q.a.yaw = this.yaw0 + gira * k;
      for (const g of [a, b]) {
        g.a.base = 'conduz';
        g.para();
        g.olhaPara(v.meio);
      }
      if (this.t > 1.7) {
        v.limpaMarca();
        this.muda('leva');
        this.via.reverse();
        this.d = 0;
      }
    } else if (e === 'leva') {
      this.d += dt * Math.min(1.7, 0.3 + this.t);
      const q = this.no(this.d);
      this.empurra(q.p, q.rumo, dt);
      this.deitaNaMaca();
      this.passo(a.a, this.macaEm.p.clone().add(new THREE.Vector3(Math.cos(this.macaEm.rumo), 0, -Math.sin(this.macaEm.rumo)).multiplyScalar(0.8)), 2.2);
      a.a.base = 'parado';
      a.a.olha = this.macaEm.rumo;
      if (q.fim) this.muda('entra');
    } else if (e === 'entra') {
      const k = suave((this.t - 0.5) / 1.6);
      const r = carro.rumo;
      this.macaEm.rumo += Math.atan2(Math.sin(r - this.macaEm.rumo), Math.cos(r - this.macaEm.rumo)) * Math.min(1, dt * 7);
      const f = THREE.MathUtils.lerp(-HZ - 1.3, NO_SALAO[1], k);
      const q = carro.em(NO_SALAO[0], f);
      const solo = this.chao(q.clone()).y;
      this.macaEm.p.set(q.x, THREE.MathUtils.lerp(solo, carro.y + PISO, suave(k * 2.6)), q.z);
      this.poeMaca();
      this.deitaNaMaca();
      this.passo(b.a, carro.em(NO_SALAO[0], Math.min(f - 1.22, -HZ - 0.7)), 1.8);
      b.a.olha = r;
      this.passo(a.a, carro.em(-1.35, -HZ - 0.8), 1.8);
      a.a.olha = r + 0.6;
      if (this.t > 2.2) {
        this.maca!.descarta();
        this.maca = null;
        carro.comMaca = true;
        v.q.raiz.visible = false;
        this.levou = true;
        this.muda('fecha');
      }
    } else if (e === 'fecha') {
      carro.tampa = 1 - suave((this.t - 0.2) / 0.7);
      for (const [g, l] of [[a, -0.95], [b, 0.95]] as const) {
        this.passo(g.a, carro.em(l, -HZ - 0.75), 1.6);
        g.a.olha = carro.rumo;
        g.a.base = 'mexe';
      }
      if (this.t > 0.9) {
        audio.oneShot('door', carro.em(0, -HZ));
        c.ctx.hud.toast('A ambulância levou a pessoa para o Pronto Atendimento. Ela vai ficar bem.', 5);
        this.vaiEmbora();
      }
    } else if (e === 'parte') {
      // os dois voltam para a frente e entram
      this.gente.forEach((g, i) => {
        if (!g.raiz.visible) return;
        const l = i ? -1 : 1;
        const atras = (g.x - carro.x) * Math.sin(carro.rumo) + (g.z - carro.z) * Math.cos(carro.rumo) < -HZ - 0.2;
        g.a.base = 'parado';
        const porta = carro.em(l * (HX + 0.5), HZ - 1.5);
        const fora = Math.abs((g.x - carro.x) * Math.cos(carro.rumo) - (g.z - carro.z) * Math.sin(carro.rumo)) < HX + 0.4;
        this.passo(g.a, atras && fora ? carro.em(l * (HX + 0.6), -HZ - 0.7) : porta, 3.4);
        g.a.olha = null;
        if (g.longe(porta) < 0.35 || this.t > 6) {
          g.raiz.visible = false;
          audio.oneShot('door', g.pos);
        }
      });
      if (carro.desceu && this.gente.every((g) => !g.raiz.visible)) carro.desceu = false;
      if (this.t > 8 && (transito.escondido(carro.x, carro.z) || carro.longe(eu) > 150 || this.t > 60)) return false;
    }
    for (const g of this.gente) if (g.raiz.visible) g.update(dt);
    if (this.t < 0.02) this.poeMaca();
    return carro.longe(eu) < 260;
  }
  private de = new THREE.Vector3();
  private yaw0 = 0;
  private fuga = { x: 0, y: 0, z: 0 };

  private vaiEmbora(): void {
    const { carro } = this;
    this.muda('parte');
    if (this.maca) {
      this.maca.descarta();
      this.maca = null;
      carro.comMaca = true;
    }
    carro.tampa = 0;
    // para o hospital, que é para onde ela ia mesmo
    const s = this.c.m.servicos.find((q) => q.id === 33)!;
    this.fuga = { x: s.x, y: carro.y, z: s.z };
  }

  private empurra(p: THREE.Vector3, rumo: number, dt: number): void {
    const { macaEm, gente: [, b] } = this;
    if (!macaEm.p.lengthSq()) macaEm.rumo = this.carro.rumo;
    macaEm.rumo += Math.atan2(Math.sin(rumo - macaEm.rumo), Math.cos(rumo - macaEm.rumo)) * Math.min(1, dt * 4);
    macaEm.p.copy(this.chao(p));
    this.poeMaca();
    const atras = p.clone().add(new THREE.Vector3(-Math.sin(macaEm.rumo), 0, -Math.cos(macaEm.rumo)).multiplyScalar(1.22));
    this.passo(b.a, atras, 3.4);
    b.a.base = 'conduz';
    b.a.olha = macaEm.rumo;
    if ((this.tique -= dt) < 0) {
      this.tique = 0.42;
      this.c.ctx.audio.oneShot('click', p);
    }
  }
  private poeMaca(): void {
    this.maca?.raiz.position.copy(this.macaEm.p);
    this.maca?.raiz.rotation.set(0, this.macaEm.rumo, 0);
  }

  fim(): void {
    const l = this.c.policia.socorro;
    const i = l.indexOf(this.carro);
    if (i >= 0) l.splice(i, 1);
    this.carro.fim();
    this.maca?.descarta();
    this.maca = null;
    for (const g of this.gente.splice(0)) g.fim();
  }
}
