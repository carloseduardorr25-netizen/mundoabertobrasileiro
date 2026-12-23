import * as THREE from 'three';
import { brl } from '../../economy/Wallet';
import { CharacterModel, SENTADO } from '../../player/CharacterModel';
import type { Garage, Vehicle } from '../../vehicles/Vehicle';
import { num, type Dados } from '../../core/Salvo';
import { freguesLook } from '../comercio/gente';
import { sorteia } from '../comercio/util';
import type { CityData } from '../city/CityData';
import type { CtxServico } from './Planta';
import { metros, type Guia } from './Bicos';
import type { Servico } from './dados';

const NOMES: [string, 'senhor' | 'senhora' | 'moça' | 'rapaz'][] = [
  ['Dona Zefa', 'senhora'], ['Seu Raimundo', 'senhor'], ['Jéssica', 'moça'], ['Wellington', 'rapaz'], ['Dona Lourdes', 'senhora'], ['Seu Tarcísio', 'senhor'], ['Rayane', 'moça'], ['Cleiton', 'rapaz'],
];
const PAPO = ['Pode ir pela sombra, viu?', 'Bota um forrozinho aí, motorista!', 'Esse calor tá de rachar.', 'Tô atrasado, mas vai com calma.', 'Tu é daqui mesmo do bairro?', 'O jogo ontem, hein? Que sufoco!', 'Meu menino passou no vestibular!'];
const DESTINOS = ['hospital', 'terminal', 'supermercado', 'igreja', 'hotel', 'shopping', 'restaurante', 'escola', 'praca', 'loterica', 'farmacia', 'shows', 'roupas', 'ubs', 'pizzaria', 'bar', 'padaria', 'salao', 'evangelica'];
/** Bandeirada, preço por km e o que se perde do troco a cada batida (centavos). */
const BANDEIRADA = 280;
const POR_KM = 420;
/** O piso da calçada é desenhado um pouco acima do relevo. */
const PISO = 0.06;

type Fase = 'livre' | 'espera' | 'embarca' | 'leva' | 'desce';

/**
 * Dirigindo o Santino, tem gente dando com a mão na calçada: é só parar perto que a pessoa entra e
 * diz para onde vai. Paga a corrida (bandeirada mais distância) e, se foi sem batida, a gorjeta.
 */
export class Taxi {
  private fase: Fase = 'livre';
  private pessoa: CharacterModel | null = null;
  private nome = '';
  private de = new THREE.Vector3();
  private para = new THREE.Vector3();
  private destino = '';
  private preco = 0;
  private batidas = 0;
  private antes = 0;
  private t = 0;
  private espera = 3;
  private avisou = false;
  private papo = 0;
  corridas = 0;

  constructor(
    private ctx: CtxServico,
    private m: { data: CityData; garage: Garage; guia: Guia; lista: Servico[]; livre: () => boolean },
  ) {}

  guarda(): Dados {
    return { corridas: this.corridas };
  }
  volta(d: Dados): void {
    this.corridas = num(d.corridas, 0, 0, 1e6);
    this.acaba();
  }

  private get carro(): Vehicle | null {
    const v = this.m.garage.driving;
    return v?.id === 'santino' ? v : null;
  }

  /** Beira de rua para carro a `d` metros mais ou menos, com calçada. */
  private calcada(x: number, z: number, d0: number, d1: number): THREE.Vector3 | null {
    const { data } = this.m;
    for (let k = 0; k < 60; k++) {
      const a = Math.random() * Math.PI * 2;
      const d = d0 + Math.random() * (d1 - d0);
      const [px, pz] = [x + Math.sin(a) * d, z + Math.cos(a) * d];
      if (data.outside(px, pz, 20)) continue;
      const v = data.viaAt(px, pz);
      if (!v || v.via.pedestre || !v.via.calcada || v.via.pista < 5) continue;
      if (v.d < v.via.pista / 2 + 0.4 || v.d > v.via.largura / 2 - 0.3 || data.onCarriageway(px, pz)) continue;
      return new THREE.Vector3(px, data.heightAt(px, pz) + PISO, pz);
    }
    return null;
  }

  private chama(x: number, z: number): void {
    const p = this.calcada(x, z, 70, 170);
    if (!p) return;
    const [nome, jeito] = sorteia(NOMES as unknown as string[]) as unknown as (typeof NOMES)[number];
    this.nome = nome;
    const look = freguesLook({ nome: `${nome} ${Math.floor(Math.random() * 99)}`, jeito });
    if (this.pessoa) this.pessoa.vira(look);
    else this.pessoa = new CharacterModel(look);
    const g = this.pessoa.group;
    this.ctx.b.scene.add(g);
    g.position.copy(p);
    g.visible = true;
    this.de.copy(p);
    this.fase = 'espera';
    this.t = 0;
    this.m.guia.aponta(p, 2.2);
  }

  private acaba(): void {
    if (this.pessoa) this.pessoa.group.removeFromParent();
    if (this.fase !== 'livre') this.m.guia.aponta(null);
    this.fase = 'livre';
    this.espera = 4;
    this.ctx.hud.setWork(null, null, 'taxi');
  }

  update(dt: number): void {
    const { ctx } = this;
    const c = this.carro;
    if (!c || !this.m.livre()) {
      if (this.fase === 'livre') return;
      // desceu do carro: o passageiro espera um pouco e vai embora
      this.t += dt;
      if (this.t > 25 || !this.m.livre()) {
        if (this.fase === 'leva') ctx.hud.toast(`${this.nome}: "Desisto, vou pegar o ônibus!"`);
        this.acaba();
      }
      return;
    }
    const p = c.position;
    if (!this.avisou) {
      this.avisou = true;
      ctx.hud.toast('Táxi livre! Pare perto de quem estiver dando com a mão (ponto amarelo).', 6);
    }
    const parado = Math.abs(c.speed) < 0.6;
    const g = this.pessoa?.group;
    const anda = (alvo: THREE.Vector3): boolean => {
      const d = alvo.clone().sub(g!.position).setY(0);
      const l = d.length();
      if (l < 0.25) return true;
      g!.position.addScaledVector(d.divideScalar(l), Math.min(l, 1.7 * dt));
      g!.position.y = Math.max(this.m.data.heightAt(g!.position.x, g!.position.z) + PISO, g!.position.y - dt);
      g!.rotation.y = Math.atan2(d.x, d.z);
      this.pessoa!.pose('anda', dt, () => this.pessoa!.walk(this.t));
      return false;
    };
    const porta = (): THREE.Vector3 => {
      const l = c.left();
      const f = c.forward();
      return new THREE.Vector3(p.x - l.x * 1.15 - f.x * 0.1, p.y, p.z - l.z * 1.15 - f.z * 0.1);
    };
    this.t += dt;
    if (this.fase === 'livre') {
      this.espera -= dt;
      if (this.espera <= 0) {
        this.espera = 3;
        this.chama(p.x + Math.sin(c.heading) * 60, p.z + Math.cos(c.heading) * 60);
      }
    } else if (this.fase === 'espera') {
      const d = Math.hypot(p.x - this.de.x, p.z - this.de.z);
      if (d > 420) return this.acaba();
      g!.rotation.y = Math.atan2(p.x - this.de.x, p.z - this.de.z);
      this.pessoa!.pose('parado', dt, () => {
        this.pessoa!.idle(this.t);
        // dando com a mão
        this.pessoa!.armR.rotation.set(-2.7, 0, 0.35 + Math.sin(this.t * 7) * 0.22);
        this.pessoa!.elbowR.rotation.x = -0.35;
      });
      ctx.hud.setWork([`TÁXI · ${this.corridas} ${this.corridas === 1 ? 'corrida' : 'corridas'}`, `${this.nome} está chamando · ${metros(d)}`], null, 'taxi');
      if (d < 11 && parado) this.fase = 'embarca';
    } else if (this.fase === 'embarca') {
      if (!parado && Math.hypot(p.x - g!.position.x, p.z - g!.position.z) > 14) this.fase = 'espera';
      else if (anda(porta())) this.entrou(c);
    } else if (this.fase === 'leva') {
      const d = Math.hypot(p.x - this.para.x, p.z - this.para.z);
      // batida: a velocidade some de uma vez
      if (this.antes - Math.abs(c.speed) > 5) {
        this.batidas++;
        ctx.hud.toast(`${this.nome}: "${sorteia(['Ai, meu Deus!', 'Cuidado, homem!', 'Olha a frente!'])}"`, 3);
      }
      this.papo -= dt;
      if (this.papo < 0) {
        this.papo = 22 + Math.random() * 14;
        ctx.hud.toast(`${this.nome}: "${sorteia(PAPO)}"`, 4);
      }
      this.pessoa!.pose('senta', dt, () => this.pessoa!.senta());
      ctx.hud.setWork([`TÁXI · corrida de ${brl(this.preco)}`, `${this.nome} → ${this.destino} · ${metros(d)}`], Math.max(0, 1 - this.batidas * 0.34), 'taxi');
      if (d < 16 && parado) this.chegou(c);
    } else if (anda(this.para) || this.t > 9) {
      this.acaba();
      this.espera = 5;
    }
    this.antes = Math.abs(c.speed);
  }

  private entrou(c: Vehicle): void {
    const { ctx } = this;
    const perto = this.m.lista.filter((s) => {
      const d = Math.hypot(s.x - c.position.x, s.z - c.position.z);
      return DESTINOS.includes(s.tipo) && s.regiao !== 'ilha' && d > 260 && d < 1100;
    });
    let achou: THREE.Vector3 | null = null;
    for (let k = 0; k < 12 && !achou && perto.length; k++) {
      const s = perto.splice(Math.floor(Math.random() * perto.length), 1)[0];
      const f = s.portas[0] ?? s;
      achou = this.calcada(f.x, f.z, 3, 26);
      this.destino = s.nome;
    }
    if (!achou) return this.acaba();
    this.para.copy(achou);
    const d = Math.hypot(this.para.x - c.position.x, this.para.z - c.position.z);
    // (pelas ruas dá uns 30% a mais que em linha reta)
    this.preco = Math.round((BANDEIRADA + (d * 1.3 * POR_KM) / 1000) / 10) * 10;
    const g = this.pessoa!.group;
    const a = c.spec.seat;
    c.group.add(g);
    g.position.set(-a.x, a.y - SENTADO, a.z);
    g.rotation.y = 0;
    ctx.audio.oneShot('door', c.position);
    this.fase = 'leva';
    this.batidas = 0;
    this.antes = 0;
    this.papo = 9;
    this.m.guia.aponta(this.para, 2.6);
    ctx.hud.toast(`${this.nome}: "Bora pra ${this.destino}, por favor."`, 5);
  }

  private chegou(c: Vehicle): void {
    const { ctx } = this;
    const gorjeta = this.batidas ? 0 : Math.round((this.preco * (0.08 + Math.random() * 0.14)) / 10) * 10;
    ctx.wallet.earn(this.preco + gorjeta);
    this.corridas++;
    ctx.audio.oneShot('door', c.position);
    const g = this.pessoa!.group;
    const l = c.left();
    ctx.b.scene.add(g);
    g.position.set(c.position.x - l.x * 1.3, this.m.data.heightAt(c.position.x, c.position.z) + PISO, c.position.z - l.z * 1.3);
    this.fase = 'desce';
    this.t = 0;
    this.m.guia.aponta(null);
    ctx.hud.setWork(null, null, 'taxi');
    ctx.hud.toast(`${this.nome} pagou ${brl(this.preco)}${gorjeta ? ` e deixou ${brl(gorjeta)} de gorjeta. "Deus te pague!"` : '. "Da próxima vai com mais cuidado, viu?"'}`, 6);
  }
}
