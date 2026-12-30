import * as THREE from 'three';
import type { Batida } from '../../vehicles/oficina/amassado';
import { brl } from '../../economy/Wallet';
import type { Cinema } from '../../ui/Cinema';
import type { Fumaca } from '../../vehicles/Fumaca';
import type { Abre } from '../../vehicles/oficina/ficha';
import { twoWheels } from '../../vehicles/catalogo';
import type { Vehicle } from '../../vehicles/Vehicle';
import { sorteia } from '../comercio/util';
import { rumoDe } from '../postos/caminho';
import type { CtxServico } from '../servicos/Planta';
import type { Atendente } from './Atendente';
import { Filmadora } from './Filmadora';

type V = THREE.Vector3;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const suave = (t: number) => THREE.MathUtils.smoothstep(t, 0, 1);

/** Onde se mexe no motor de um veículo: o lugar das mãos, onde o mecânico fica e a tampa que se abre. */
export interface LugarDoMotor {
  p: V;
  pe: V;
  tampa: Abre | null;
  agacha: number;
}
export function motorDe(v: Vehicle, lado = 1): LugarDoMotor {
  const tampa = (v.feito.ficha.abre ?? []).find((q) => (q.qual === 'capo' || q.qual === 'tampa') && /motor|capô/i.test(q.nome)) ?? null;
  if (tampa) {
    const para = -Math.sign(tampa.lugar[1]);
    const z = tampa.lugar[1] + para * (tampa.chega + 0.02);
    return { p: v3(0, THREE.MathUtils.clamp(tampa.ponta[1] - 0.1, 0.62, 1.2), z + para * 0.62), pe: v3(tampa.lugar[0], 0, z), tampa, agacha: 0.08 + Math.min(0.75, tampa.abaixa * 2.5) };
  }
  if (twoWheels(v.kind)) return { p: v3(lado * 0.17, 0.42, 0.1), pe: v3(lado * 0.72, 0, 0.12), tampa: null, agacha: 0.9 };
  // cabine alta: mexe pela grade da frente
  const z = (v.spec.centro ?? 0) + v.spec.half[2];
  return { p: v3(0, 1.12, z - 0.02), pe: v3(0, 0, z + 0.55), tampa: null, agacha: 0 };
}

type Etapa = 'desce' | 'vai' | 'abre' | 'mexe' | 'fecha' | 'testa' | 'recebe' | 'paga';
const DURA: Partial<Record<Etapa, number>> = { abre: 1.5, mexe: 7.2, fecha: 1.3, testa: 1.9, paga: 1.7 };
const SEGUE: Record<Etapa, Etapa | null> = { desce: 'vai', vai: 'abre', abre: 'mexe', mexe: 'fecha', fecha: 'testa', testa: 'recebe', recebe: 'paga', paga: null };
const OLHANDO = ['Vixe, olha o estado disso aqui...', 'Já vi onde é o problema.', 'Tá precisando de um carinho, viu?'];
const MEXENDO = ['Me passa a chave de boca... deixa, achei.', 'Isso aqui é a correia. Eu num disse?', 'Aperta aqui, afrouxa ali...', 'Vela nova faz milagre.'];
const TESTANDO = ['Escuta só: redondinho!', 'Tá ronronando que nem gato.', 'Olha aí, parece zero!'];
const TCHAU = ['Vai devagar nos buracos, viu?', 'Prontinho. Qualquer coisa, volta aqui.', 'Tá novo! Vai com Deus.'];

export interface Servico {
  v: Vehicle;
  centavos: number;
  minutos: number;
  /** Como estava antes de consertar (o que vale já mudou). */
  antes: { dano: number; risco: number; batidas: Batida[] };
}

/** O mecânico conserta: abre a tampa, mexe no motor, testa e recebe. O dinheiro e o conserto já valem desde o começo. */
export class Conserto {
  private etapa: Etapa = 'desce';
  private t = 0;
  private fita: Filmadora;
  private lugar: LugarDoMotor;
  private montado: boolean;
  private chave: THREE.Group;
  private corte = 0;
  private batida = 0;
  acabou = false;

  constructor(
    private ctx: CtxServico,
    readonly s: Servico,
    readonly f: Atendente,
    private m: { cinema: Cinema; camera: THREE.PerspectiveCamera; fumaca: Fumaca },
  ) {
    const { v } = s;
    this.fita = new Filmadora(ctx, m.camera, v, f);
    this.montado = v.driven && twoWheels(v.kind);
    // na moto ele trabalha do outro lado de quem desceu
    const q = f.pos.clone().sub(v.position);
    this.lugar = motorDe(v, this.montado ? -1 : q.dot(v.left()) >= 0 ? 1 : -1);
    if (this.montado) v.sai();
    v.preso = true;
    v.visto = { ...s.antes };
    this.chave = chaveDeBoca();
    this.chave.visible = false;
    ctx.b.scene.add(this.chave);
    m.cinema.abre(() => this.pula());
    this.muda('desce');
  }

  private no(p: V): V {
    return this.s.v.group.localToWorld(p.clone());
  }
  private diz(t: string): void {
    this.m.cinema.fala(t ? `${this.f.nome}: "${t}"` : '');
  }
  private peito = (): V => this.f.pos.clone().setY(this.f.pos.y + 1.25 - this.f.agachado * 0.4);

  /** Direções em volta de quem trabalha, com o motor na frente dele. */
  private volta(): V[] {
    const p = this.no(this.lugar.p);
    const para = p.sub(this.f.pos).setY(0).normalize();
    const lado = v3(-para.z, 0, para.x);
    return [lado.clone().addScaledVector(para, -0.35), lado.clone().negate().addScaledVector(para, -0.35), lado.clone().addScaledVector(para, 0.4), lado.clone().negate().addScaledVector(para, 0.4)];
  }

  private muda(e: Etapa): void {
    this.etapa = e;
    this.t = 0;
    const { f, s, ctx, lugar } = this;
    const { v } = s;
    const fr = v.forward();
    const le = v.left();
    const meio = () => v.position.setY(v.position.y + 0.8);
    if (e === 'desce') {
      const longe = 2.4 + v.spec.half[2];
      this.fita.filma(meio, [fr.clone().add(le), fr.clone().sub(le), le.clone().sub(fr), le.clone().negate().sub(fr)], longe, 1.6, 0.05);
    } else if (e === 'vai') {
      const pe = this.no(lugar.pe);
      f.vai(f.chao(pe.x, pe.z));
      this.diz('Encosta aí que eu dou uma olhada.');
      this.fita.filma(this.peito, [fr.clone().add(le), fr.clone().sub(le), fr, fr.clone().negate(), le, le.clone().negate()], 4, 1.3, 0.05);
    } else if (e === 'abre') {
      const pe = this.no(lugar.pe);
      f.arrasta(pe.x, pe.z);
      f.olha(rumoDe(f.pos, this.no(lugar.p)));
      this.fita.filma(this.peito, this.volta(), 2.7, 0.75, 0.06);
      this.diz(sorteia(OLHANDO));
    } else if (e === 'mexe') {
      this.corte = 0;
      this.chave.visible = true;
      this.fita.filma(() => this.no(lugar.p), this.volta(), 1.45, 0.75, 0.12, 48);
      this.diz('');
    } else if (e === 'fecha') {
      this.chave.visible = false;
      v.visto = null;
      if (lugar.tampa) v.tampas[lugar.tampa.qual].alvo = 0;
      this.fita.filma(this.peito, this.volta(), 2.9, 0.8, 0.05);
      this.diz('');
    } else if (e === 'testa') {
      ctx.audio.oneShot('ignite', this.no(lugar.p));
      v.testando = !!v.modelo.motor;
      this.diz(sorteia(TESTANDO));
    } else if (e === 'recebe') {
      v.testando = false;
      const [onde] = f.quemPaga(v, ctx.player.root.position);
      f.vai(onde);
      this.fita.filma(this.peito, [fr.clone().add(le), fr, fr.clone().negate(), le], 3.8, 1.3, 0.04);
      this.diz('');
    } else {
      const [, cara] = f.quemPaga(v, ctx.player.root.position);
      f.olha(rumoDe(f.pos, cara));
      this.fita.filma(() => cara.clone().lerp(this.peito(), 0.5), [fr.clone().addScaledVector(le, 0.5), fr.clone().addScaledVector(le, 0.2), fr.clone().addScaledVector(le, -0.5), fr.clone().negate()], 2.4, 0.4, 0.08, 50);
      this.diz(sorteia(TCHAU));
    }
  }

  update(dt: number): void {
    if (this.acabou) return;
    this.t += dt;
    const { etapa: e, t, f, s, lugar } = this;
    const { v } = s;
    const dura = DURA[e];
    const k = dura ? Math.min(1, t / dura) : 0;
    let segue = false;
    if (e === 'desce') segue = this.montado ? (!v.driven && t > 0.4) || t > 6 : t > 1.1;
    else if (e === 'vai' || e === 'recebe') segue = f.chegou || t > 6;
    else segue = t >= dura!;
    if (e === 'abre' && lugar.tampa && k > 0.35 && !v.tampas[lugar.tampa.qual].alvo) {
      v.tampas[lugar.tampa.qual].alvo = 1;
      this.ctx.audio.oneShot('door', this.no(lugar.p));
    }
    if (e === 'mexe') this.trabalha(dt, k);
    if (segue) {
      const q = SEGUE[e];
      if (!q) return this.fecha();
      this.muda(q);
    }
    const quer = e === 'abre' ? lugar.agacha * suave(k * 1.6) : e === 'mexe' ? lugar.agacha : e === 'fecha' ? lugar.agacha * (1 - suave(k * 1.6)) : 0;
    f.agachado += (quer - f.agachado) * Math.min(1, dt * 8);
    f.update(dt, () => this.pose(k));
    f.modelo!.group.updateMatrixWorld(true);
    if (this.chave.visible) {
      this.chave.position.copy(f.modelo!.palma('direita'));
      this.chave.quaternion.setFromUnitVectors(v3(0, 1, 0), this.no(lugar.p).sub(this.chave.position).normalize());
    }
  }

  /** O estrago vai sumindo enquanto ele trabalha; barulho de ferramenta e uma baforada do motor. */
  private trabalha(dt: number, k: number): void {
    const { s, lugar } = this;
    const { v } = s;
    const q = suave((k - 0.25) / 0.6);
    v.visto = { dano: THREE.MathUtils.lerp(s.antes.dano, v.dano, q), risco: THREE.MathUtils.lerp(s.antes.risco, v.risco, q), batidas: s.antes.batidas, funda: v.batidas === s.antes.batidas ? 1 : 1 - q };
    this.batida -= dt;
    if (this.batida <= 0) {
      this.batida = 0.32 + Math.random() * 0.4;
      this.ctx.audio.oneShot('click', this.no(lugar.p));
      if (s.antes.dano > 0.5 && k < 0.6) this.m.fumaca.solta(this.no(lugar.p), v3(0.1, 0.5, 0.1), { de: 0.12, ate: 0.7, vida: 1.6, cor: '#8a8a88', alfa: 0.35 });
    }
    const cortes: [number, () => void][] = [
      [2.4, () => {
        this.fita.filma(this.peito, this.volta(), 2.6 + (lugar.tampa ? 0 : 0.4), 0.9, 0.08, 44);
        this.diz(sorteia(MEXENDO));
      }],
      [4.9, () => {
        const de = this.volta();
        this.fita.filma(() => this.no(lugar.p), [de[1], de[0], de[3], de[2]], 1.3, 0.6, 0.12, 50);
        this.diz('');
      }],
    ];
    if (this.corte < cortes.length && this.t > cortes[this.corte][0]) cortes[this.corte++][1]();
  }

  private pose(k: number): void {
    const { etapa: e, f, lugar, t } = this;
    const m = f.modelo!;
    if (e === 'abre' || e === 'fecha') {
      m.spine.rotation.x += 0.2;
      if (!lugar.tampa) return;
      const ponta = this.no(v3(...lugar.tampa.ponta));
      ponta.y = Math.min(ponta.y + (e === 'abre' ? suave((k - 0.35) / 0.4) : 1 - suave(k / 0.5)) * 0.75, f.pos.y + 1.75);
      const lado = v3(Math.cos(m.group.rotation.y), 0, -Math.sin(m.group.rotation.y)).multiplyScalar(0.16);
      const s = Math.min(1, k * 6) * (1 - suave((k - 0.72) / 0.2));
      f.pega(ponta.clone().add(lado), ponta.sub(lado), s);
    } else if (e === 'mexe') {
      m.spine.rotation.x += lugar.agacha > 0.6 ? 0.25 : lugar.tampa ? 0.62 : 0.2;
      m.head.rotation.x += 0.18;
      m.head.rotation.y += Math.sin(t * 0.8) * 0.14;
      const p = this.no(lugar.p);
      const lado = v3(Math.cos(m.group.rotation.y), 0, -Math.sin(m.group.rotation.y));
      const volta = p.clone().sub(f.pos).setY(0).normalize();
      const giro = t * 5.2;
      const dir = p.clone().addScaledVector(lado, -0.13 + Math.sin(giro) * 0.05).addScaledVector(volta, -0.16).setY(p.y + 0.06 + Math.cos(giro) * 0.05);
      const esq = p.clone().addScaledVector(lado, 0.17 + Math.sin(t * 1.3) * 0.03).addScaledVector(volta, -0.1).setY(p.y + 0.03 + Math.sin(t * 2.1) * 0.02);
      f.pega(esq, dir, suave(t / 0.4) * (1 - suave((k - 0.93) / 0.07)));
    } else if (e === 'testa') {
      // limpa as mãos na estopa
      const s = Math.sin(t * 9) * 0.04;
      m.pega([0.09 + s, 1.12, 0.3], [-0.07 - s, 1.15, 0.31], suave(t / 0.35));
    } else if (e === 'paga') {
      m.pega(null, [-0.12, 1.22, 0.5], Math.min(1, Math.sin(Math.min(1, k * 1.15) * Math.PI) * 1.6));
    }
  }

  camera(dt: number): void {
    if (!this.acabou) this.fita.camera(dt);
  }
  pula(): void {
    if (this.acabou) return;
    this.m.cinema.corta();
    this.fecha();
  }

  private fecha(): void {
    if (this.acabou) return;
    this.acabou = true;
    const { s, f, ctx } = this;
    const { v } = s;
    v.visto = null;
    v.testando = false;
    v.preso = false;
    if (this.lugar.tampa) v.tampas[this.lugar.tampa.qual].alvo = 0;
    this.chave.removeFromParent();
    this.chave.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    });
    f.agachado = 0;
    f.descansa();
    this.m.cinema.fecha();
    if (this.montado) v.entra();
    ctx.clock.advance(s.minutos);
    ctx.hud.toast(`${v.dano > 0.02 ? 'O motor voltou a puxar' : 'Consertado, novinho'} · ${brl(s.centavos)} · ${s.minutos} minutos`, 5);
  }
}

function chaveDeBoca(): THREE.Group {
  const g = new THREE.Group();
  const aco = new THREE.MeshLambertMaterial({ color: '#b9bec2' });
  const cabo = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.2, 0.008), aco);
  cabo.position.y = 0.06;
  const boca = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.007, 5, 10, 4.6), aco.clone());
  boca.position.y = 0.175;
  boca.rotation.z = -0.8;
  g.add(cabo, boca);
  return g;
}
