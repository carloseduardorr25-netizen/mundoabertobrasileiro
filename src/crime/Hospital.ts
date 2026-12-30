import * as THREE from 'three';
import type { SomDeSirene } from '../core/Audio';
import { brl } from '../economy/Wallet';
import { Atleta } from '../escola/esportes/Atleta';
import type { CharacterModel, Look } from '../player/CharacterModel';
import { FOOT_OFFSET } from '../player/Player';
import type { CenaDoCorpo } from '../vehicles/embarque';
import { Feito } from '../vehicles/oficina';
import { MACA, macaDoSocorro } from '../vehicles/oficina/ambulancia';
import { FECHADO } from '../vehicles/oficina/ficha';
import { molejo, rodado } from '../vehicles/rodas';
import { Forja } from '../vehicles/oficina/forja';
import { Pintura } from '../vehicles/oficina/pintura';
import { visitas, type Visita } from '../vehicles/visitas';
import { freguesLook } from '../world/comercio/gente';
import { sorteia } from '../world/comercio/util';
import type { Planta } from '../world/servicos/Planta';
import { JALECO } from '../world/servicos/usos';
import { Alguem } from './Alguem';
import { CenaDeRua, suave, type MundoDaCena } from './Cena';
import type { MundoDoCrime } from './Crime';

type V = THREE.Vector3;
type Etapa = 'cai' | 'lascou' | 'cuida' | 'sobe' | 'leva' | 'entra' | 'fecha' | 'parte' | 'escuro' | 'cama' | 'alta';
const DURA: Record<Etapa, number> = { cai: 1.7, lascou: 3.1, cuida: 3.4, sobe: 1.9, leva: 3.3, entra: 1.9, fecha: 1.5, parte: 2.6, escuro: 9, cama: 4.4, alta: 5.4 };
const FILA = Object.keys(DURA) as Etapa[];

/** O hospital, o leito em que se acorda (o do fundo da sala fica atrás do biombo) e a conta. */
const HOSPITAL = 33;
const CONTA = 3000;
/** Do chão até o fundo do salão, e onde a maca fica lá dentro (metros à esquerda e à frente do meio). */
const PISO = 0.615;
const NO_SALAO = [0.12, -1.42] as const;
/** Corpo deitado na maca: a altura das costas, e quanto os pés ficam para trás do meio dela. */
const COLCHAO = 0.8;
const PES = -0.86;

const CHEGOU = ['Calma, tamo aqui. Não se mexe não.', 'Tá respirando! Traz a maca!', 'Ei, fica comigo. Qual teu nome?'];
const ERGUE = ['No três. Um, dois... três!', 'Segura a cabeça. Já!'];
const RUMO = ['Bora, bora, pro Pronto Atendimento!', 'Avisa lá que tamo chegando!'];
const ACORDA = ['Olha só quem acordou! Nasceu de novo, viu?', 'Bom dia, flor do dia. Você deu um susto na gente.', 'Voltou, foi? Já tava pegando o telefone da família.'];
const ALTA = ['Tá de alta. E vê se não volta por aqui desse jeito!', 'Pode ir. Repouso, água e juízo!', 'Alta assinada. Da próxima eu cobro a dormida.'];

export const fardaDoSocorro = (nome: string, jeito: string): Look => {
  const l = freguesLook({ nome, jeito });
  l.outfit = { name: 'socorrista', shirt: '#1c3f73', stripe: '#e8641b', shorts: '#1c3f73', cap: null, estampa: 'faixa', sandal: '#15161a', calca: true } as Look['outfit'];
  return l;
};

/** A maca solta, que os socorristas empurram. */
let forma: THREE.BufferGeometry | null = null;
export class Maca {
  readonly raiz = new THREE.Group();
  private pintura = new Pintura('#ffffff');
  constructor() {
    if (!forma) {
      const h = new Forja();
      macaDoSocorro(h, 9);
      forma = h.pronta();
    }
    const m = new THREE.Mesh(forma, this.pintura.chapa);
    m.name = 'maca';
    m.castShadow = m.receiveShadow = true;
    m.customDepthMaterial = this.pintura.sombra;
    this.raiz.add(m);
  }
  descarta(): void {
    this.raiz.removeFromParent();
    for (const m of [this.pintura.chapa, this.pintura.vidro, this.pintura.sombra]) m.dispose();
  }
}

/**
 * Acabou a vida: cai no chão, a tela escura diz "SE LASCOU", a ambulância já está ali com dois
 * socorristas, a maca entra no carro, e depois do escuro quem joga acorda no hospital e tem alta.
 * Pular vai direto para a alta. Nada disso muda o jogo salvo: a vida volta e a conta é paga só no fim.
 */
export class CenaDoHospital extends CenaDeRua implements Visita, CenaDoCorpo {
  acabou = false;
  readonly vel = 0;
  private etapa: Etapa = 'cai';
  private t = 0;
  private relogio = 0;
  private corpo = { p: new THREE.Vector3(), yaw: 0, deita: 0, erguido: 0 };
  private eu = new Atleta(null, 'eu', 0, null);
  private gente: Alguem[] = [];
  private maca: Maca | null = null;
  private macaEm = { p: new THREE.Vector3(), rumo: 0 };
  private feito: Feito | null = null;
  private sirene: SomDeSirene | null = null;
  private anda = 0;
  private livre = 0;
  private portas = 1;
  private p: Planta | null = null;
  private tela: HTMLElement;
  private rolou = 0;

  constructor(
    ctx: ConstructorParameters<typeof CenaDeRua>[0],
    private mundo: MundoDoCrime,
    de: V | null,
    private fim: () => void,
    private cura: () => void,
  ) {
    super(ctx, mundo as MundoDaCena, 'ambulancia');
    const { player } = ctx;
    if (player.anchor) player.standUp();
    const pe = player.feet();
    const yaw = de ? Math.atan2(de.x - pe.x, de.z - pe.z) : player.facing;
    this.corpo = { p: pe.clone(), yaw, deita: 0, erguido: 0 };
    this.eu.poe(pe.x, pe.z, yaw);
    player.takePose({ kind: 'sit', pos: pe.clone().setY(pe.y + 0.45), yaw, exit: pe.clone(), cena: () => this });
    this.tela = document.createElement('div');
    this.tela.className = 'se-lascou';
    this.tela.innerHTML = '<b>SE LASCOU</b><small></small>';
    this.tela.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (this.etapa === 'lascou' && this.t > 0.8) this.t = 99;
    });
    document.body.appendChild(this.tela);
    this.m.cinema.abre(() => this.pula());
    this.muda('cai');
  }

  caixa(): { x: number; z: number; rumo: number; hx: number; hz: number } {
    if (!this.feito || !this.carro) return { x: 1e6, z: 1e6, rumo: 0, hx: 0, hz: 0 };
    const q = this.em(0, -2);
    return { x: q.x, z: q.z, rumo: this.carro.rumo, hx: this.hx + 0.6, hz: this.hz + 2.4 };
  }

  // ------------------------------------------------------------ as etapas

  private muda(e: Etapa): void {
    this.etapa = e;
    this.t = 0;
    const { cinema } = this.m;
    const { audio, player } = this.ctx;
    const HZ = this.hz;
    const alvo = () => this.meio();
    if (e === 'cai') {
      audio.oneShot('pancada', player.position);
      const { p, yaw } = this.corpo;
      const c = p.clone().add(new THREE.Vector3(Math.sin(yaw + 0.9) * 3.4, 1.5, Math.cos(yaw + 0.9) * 3.4));
      this.corta(this.semParede(alvo(), c), alvo, 0.05, 50);
    } else if (e === 'lascou') {
      cinema.corta();
      this.tela.querySelector('small')!.textContent = sorteia(['Mas ainda não foi dessa vez.', 'Alguém chamou a ambulância.', 'Vaso ruim não quebra.']);
      this.tela.classList.add('vem');
      audio.arma('explode', player.position.clone().add(new THREE.Vector3(0, 0, 45)));
      this.chama();
    } else if (e === 'cuida') {
      this.tela.classList.remove('vem');
      cinema.fala(`Socorrista: "${sorteia(CHEGOU)}"`);
      this.filma(() => this.meio().setY(this.meio().y + 0.35), [[1.9, -HZ - 6.4, 1.75], [2.6, -HZ - 5.6, 1.8], [0.6, -HZ - 6.9, 1.8], [-3.6, -HZ - 3.0, 1.6], [3.6, -HZ - 3.0, 1.6]], 0.05, 48);
    } else if (e === 'sobe') {
      cinema.fala(`Socorrista: "${sorteia(ERGUE)}"`);
    } else if (e === 'leva') {
      cinema.fala(`Socorrista: "${sorteia(RUMO)}"`);
      this.filma(() => this.em(0.05, (this.adiante(this.macaEm.p) - HZ) / 2, 1.0), [[3.8, -HZ - 2.6, 1.6], [-3.8, -HZ - 2.6, 1.6], [2.4, -HZ - 5.4, 1.8], [-2.4, -HZ - 5.4, 1.8]], 0.05, 46);
    } else if (e === 'entra') {
      cinema.fala('');
      this.filma(() => this.em(0, -HZ + 0.3, 1.15), [[1.0, -HZ - 4.2, 1.7], [-1.0, -HZ - 4.2, 1.7], [0, -HZ - 3.4, 1.8]], 0.05, 44);
    } else if (e === 'parte') {
      for (const g of this.gente) g.raiz.visible = false;
      if (this.sirene) this.sirene.on = true;
      audio.oneShot('ignite', this.em(0, 0, 1));
      this.filma(() => this.em(0, this.andou - 0.8, 1.3), [[2.9, -HZ - 4.0, 1.1], [-2.9, -HZ - 4.0, 1.1], [0, -HZ - 5.0, 1.6]], 0, 46);
    } else if (e === 'escuro') {
      this.ctx.hud.fade('Horas depois...', () => {
        if (!this.acabou && !this.p) this.noHospital('cama');
      }, 1300);
    } else if (e === 'cama') {
      cinema.fala('');
    } else if (e === 'alta') {
      cinema.fala(`Dra. Socorro: "${sorteia(ALTA)}"`);
    }
  }

  /** Com a tela escura: a ambulância já chegou, e o corpo está no chão atrás dela. */
  private chama(): void {
    const { ctx, m } = this;
    this.carro = this.lugar(null);
    this.feito = new Feito(this.grupo, 'ambulancia', '#f4f4f0');
    this.grupo.name = 'ambulância do socorro';
    ctx.b.scene.add(this.grupo);
    this.sirene = ctx.audio.sirene();
    this.assenta();
    this.livre = this.folga(1, 18);
    visitas.add(this);
    const r = this.carro.rumo;
    const HZ = this.hz;
    const pe = this.em(-0.55, -HZ - 4.4);
    pe.y = this.chao(pe.x, pe.z);
    // de barriga para cima, com a cabeça para o lado da ambulância
    this.corpo = { p: pe, yaw: r + Math.PI, deita: 1, erguido: 0 };
    this.maca = new Maca();
    ctx.b.scene.add(this.maca.raiz);
    const mc = this.em(0.95, -HZ - 2.6);
    this.macaEm = { p: mc.setY(this.chao(mc.x, mc.z)), rumo: r };
    for (const [nome, jeito, l, f] of [['Naldo', 'moço', -1.25, -HZ - 3.0], ['Marlene', 'moça', -1.3, -HZ - 3.75]] as const) {
      const q = this.em(l, f);
      const g = new Alguem(ctx, m.city.data, nome, fardaDoSocorro(nome, jeito), q.x, q.z, r - Math.PI / 2, this.chao(q.x, q.z));
      g.a.base = 'agachado';
      g.a.olha = Math.atan2(pe.x + Math.sin(r) * 0.9 - q.x, pe.z + Math.cos(r) * 0.9 - q.z);
      g.a.yaw = g.a.olha;
      this.gente.push(g);
    }
    this.poeMaca();
  }

  /** Do outro lado do escuro: o leito, a doutora e o soro. */
  private noHospital(etapa: 'cama' | 'alta'): void {
    const { ctx, mundo } = this;
    this.recolhe();
    ctx.player.standUp();
    ctx.clock.advance(180);
    mundo.pulou();
    this.cura();
    const s = mundo.servicos.find((q) => q.id === HOSPITAL)!;
    mundo.interiores.poe(s, s.portas[0]);
    const p = (this.p = mundo.interiores.dentro!);
    const cama = this.leito(p);
    this.corpo = { p: cama.clone().add(new THREE.Vector3(-0.9, 0.735 + 0.12, 0)), yaw: -Math.PI / 2, deita: 1, erguido: 0.25 };
    const saida = cama.clone().add(new THREE.Vector3(-0.35, 0, 0.95));
    ctx.player.takePose({ kind: 'sit', pos: saida.clone().setY(saida.y + 0.45), yaw: Math.PI, exit: saida, cena: () => this });
    const l: Look = freguesLook({ nome: 'Dra. Socorro', jeito: 'moça' });
    Object.assign(l.outfit, JALECO);
    const d = cama.clone().add(new THREE.Vector3(-0.5, 0, -0.78));
    const g = new Alguem(ctx, this.m.city.data, 'Dra. Socorro', l, d.x, d.z, 0, p.origem.y);
    g.raiz.userData.dentro = true;
    g.a.base = 'fala';
    g.a.olha = 0.75;
    g.cena = (dt) => {
      g.a.passo(dt);
      g.raiz.position.set(g.a.u, p.origem.y, g.a.w);
      g.corpo.rotation.set(0, g.a.yaw, 0);
      g.a.posa(g.modelo, dt);
    };
    g.cena(0);
    this.gente = [g];
    this.muda(etapa);
    const alvo = cama.clone().add(new THREE.Vector3(0.05, 0.98, -0.15));
    this.corta(cama.clone().add(new THREE.Vector3(-1.75, 1.75, 2.1)), () => alvo, 0.05, 48);
  }
  private leito(p: Planta): V {
    return p.em(p.o.W / 2 - 1.3, 0, -p.o.D + 1.3 + 2 * 2.6);
  }

  private recolhe(): void {
    visitas.delete(this);
    for (const g of this.gente) g.fim();
    this.gente = [];
    this.maca?.descarta();
    this.maca = null;
    if (this.feito) {
      this.feito.descarta();
      this.feito = null;
      this.grupo.removeFromParent();
    }
    if (this.sirene) this.ctx.audio.cala(this.sirene);
    this.sirene = null;
    this.tela.classList.remove('vem');
  }

  pula(): void {
    if (this.acabou) return;
    if (this.p) return this.termina();
    if (this.etapa === 'escuro' || (this.etapa === 'cai' && this.t < 0.5)) return;
    this.m.cinema.corta();
    this.noHospital('alta');
    this.termina();
  }
  /** Acaba já, sem levar para lugar nenhum (outro jogo vai começar). */
  larga(): void {
    if (this.acabou) return;
    this.acabou = true;
    this.recolhe();
    this.tela.remove();
    this.ctx.player.standUp();
    this.m.cinema.fecha();
  }
  private termina(): void {
    const { ctx, mundo } = this;
    const p = this.p!;
    this.larga();
    this.cura();
    const pe = this.leito(p).add(new THREE.Vector3(-0.35, FOOT_OFFSET + 0.02, 1.0));
    ctx.b.physics.step();
    ctx.player.teleport(pe);
    ctx.player.facing = -Math.PI / 2;
    mundo.interiores.vira(-Math.PI / 2);
    const n = ctx.needs;
    if (n) {
      n.sede = Math.max(n.sede, 60);
      n.fome = Math.max(n.fome, 45);
      n.energia = Math.max(n.energia, 70);
      n.starving = 0;
    }
    const conta = Math.min(CONTA, Math.max(0, ctx.wallet.cents));
    if (conta) ctx.wallet.pay(conta);
    ctx.hud.toast(`Você teve alta! ${conta ? `Os remédios da farmácia: ${brl(conta)}.` : 'Os remédios saíram de graça.'} Suas coisas estão com você.`, 6);
    this.fim();
  }

  /** Quantos metros à frente do meio do carro. */
  private adiante(p: V): number {
    return (p.x - this.carro.x) * Math.sin(this.carro.rumo) + (p.z - this.carro.z) * Math.cos(this.carro.rumo);
  }
  /** O lugar da maca (e de quem vai deitado) no chão, na subida e lá dentro. */
  private poeMaca(): void {
    const { p, rumo } = this.macaEm;
    this.maca?.raiz.position.copy(p);
    this.maca?.raiz.rotation.set(0, rumo, 0);
  }
  private naMaca(): V {
    const { p, rumo } = this.macaEm;
    return new THREE.Vector3(p.x + Math.sin(rumo) * PES, p.y + COLCHAO, p.z + Math.cos(rumo) * PES);
  }

  update(dt: number): void {
    if (this.acabou || !dt) return;
    this.t += dt;
    this.relogio += dt;
    const { t, etapa: e, corpo } = this;
    const { audio } = this.ctx;
    const HZ = this.hz;
    const [a, b] = this.gente;
    const r = this.carro?.rumo ?? 0;
    if (e === 'cai') {
      corpo.deita = Math.min(1, t / 0.75) ** 2;
      if (t > 0.72) this.uma('tombo', () => audio.oneShot('bump', corpo.p));
    } else if (e === 'cuida') {
      if (t > 1.6) this.uma('mede', () => (b.a.base = 'mexe'));
      if (t > 2.5) for (const g of [a, b]) g.a.base = 'agachado';
    } else if (e === 'sobe') {
      // os dois levantam junto com o corpo e o põem na maca
      const k = suave((t - 0.35) / 1.1);
      const chao = this.em(-0.55, -HZ - 4.4);
      const ate = this.naMaca();
      const y0 = this.chao(chao.x, chao.z) + 0.13;
      corpo.p.set(THREE.MathUtils.lerp(chao.x, ate.x, k), THREE.MathUtils.lerp(y0, ate.y, suave(k * 1.7)) + Math.sin(k * Math.PI) * 0.12, THREE.MathUtils.lerp(chao.z, ate.z, k));
      corpo.erguido = 0.35 * k;
      for (const [g, f] of [[a, 1.45], [b, 0.35]] as const) {
        g.a.base = k > 0.05 ? 'conduz' : 'agachado';
        const q = new THREE.Vector3(corpo.p.x, 0, corpo.p.z).addScaledVector(new THREE.Vector3(Math.cos(r), 0, -Math.sin(r)), -0.62).addScaledVector(new THREE.Vector3(Math.sin(r), 0, Math.cos(r)), f);
        this.passo(g.a, q, 1.6);
        g.a.olha = r + Math.PI / 2;
      }
      if (t > 1.45) this.uma('deitou', () => audio.oneShot('bump', corpo.p));
    } else if (e === 'leva') {
      const fim = -HZ - 1.15;
      const f0 = this.adiante(this.macaEm.p);
      this.rolou = Math.min(this.rolou + dt * 1.6, 1.25);
      const v = t > 0.5 ? this.rolou : 0;
      const f = Math.min(fim, f0 + v * dt);
      const l = THREE.MathUtils.lerp(0.95, NO_SALAO[0], suave((f + HZ + 2.6) / 1.45));
      const q = this.em(l, f);
      this.macaEm.p.set(q.x, this.chao(q.x, q.z), q.z);
      // um empurra atrás, o outro vai do lado
      this.passo(b.a, this.em(l, f - 1.42), 2);
      b.a.base = 'conduz';
      b.a.olha = r;
      this.passo(a.a, this.em(l - 0.78, f + 0.2), 2);
      a.a.base = 'parado';
      a.a.olha = r;
      corpo.p.copy(this.naMaca());
      if ((this.barulho -= dt) < 0 && v > 0.3 && f < fim) (this.barulho = 0.42), audio.oneShot('click', this.macaEm.p);
    } else if (e === 'entra') {
      // a cabeceira apoia no piso do salão, e a maca corre para dentro
      const k = suave(t / 1.55);
      const f = THREE.MathUtils.lerp(-HZ - 1.15, NO_SALAO[1], k);
      const q = this.em(NO_SALAO[0], f, PISO);
      const chao = this.chao(q.x, q.z);
      this.macaEm.p.set(q.x, THREE.MathUtils.lerp(chao, q.y, suave(k * 2.6)), q.z);
      corpo.p.copy(this.naMaca());
      const de = Math.min(f - 1.42, -HZ - 0.7);
      this.passo(b.a, this.em(NO_SALAO[0], de), 1.6);
      b.a.base = f - 1.42 < de + 0.3 ? 'conduz' : 'parado';
      b.a.olha = r;
      this.passo(a.a, this.em(-1.35, -HZ - 0.75), 1.5);
      a.a.olha = r + 0.6;
      if (t > 1.4) this.uma('travou', () => audio.oneShot('click', this.macaEm.p));
    } else if (e === 'fecha') {
      this.portas = 1 - suave((t - 0.35) / 0.65);
      for (const [g, l] of [[a, -0.95], [b, 0.95]] as const) {
        this.passo(g.a, this.em(l, -HZ - 0.75), 1.6);
        g.a.olha = r + (l < 0 ? 0.45 : -0.45);
        g.a.base = t > 0.3 ? 'mexe' : 'parado';
      }
      if (t > 0.95) this.uma('fechou', () => audio.oneShot('door', this.em(0, -HZ, 1)));
      corpo.p.copy(this.naMaca());
    } else if (e === 'parte' || (e === 'escuro' && !this.p)) {
      this.anda = Math.min(this.anda + 3.2 * dt, Math.sqrt(2 * 7 * Math.max(0, this.livre - this.andou)));
      this.andou = Math.min(this.livre, this.andou + this.anda * dt);
      const q = this.em(NO_SALAO[0], NO_SALAO[1] + this.andou, PISO);
      this.macaEm.p.copy(q);
      corpo.p.copy(this.naMaca());
    } else if (e === 'cama') {
      if (t > 1.2) this.uma('acorda', () => this.m.cinema.fala(`Dra. Socorro: "${sorteia(ACORDA)}"`));
      corpo.erguido = 0.25 + 0.4 * suave((t - 1.0) / 1.4);
    } else if (e === 'alta') {
      // senta na beira da cama
      if (t > 2.4) this.uma('senta', () => (corpo.deita = 0));
    }
    if (this.feito) {
      this.assenta();
      this.feito.mexe({ ...FECHADO, parado: this.anda ? 0 : 1, roda: this.andou / this.feito.ficha.raio, tampa: this.portas });
      molejo(rodado('ambulancia')!, this.grupo.matrixWorld, this.feito.pecas);
      this.feito.pecas[MACA].makeScale(0, 0, 0);
      const q = (this.relogio * 1.7) % 1;
      const pisca = (w: number) => (w < 0.4 && w % 0.2 < 0.12 ? 3 : 0);
      this.feito.acesos.z = pisca(q);
      this.feito.acesos.w = pisca((q + 0.5) % 1);
      this.sirene?.pos.copy(this.grupo.position).setY(this.grupo.position.y + 1.6);
      this.poeMaca();
    }
    for (const g of this.gente) g.update(dt);
    if (this.t < DURA[e]) return;
    if (e === 'alta') return this.termina();
    if (e !== 'escuro') this.muda(FILA[FILA.indexOf(e) + 1]);
  }
  private barulho = 0;

  // ------------------------------------------------------------ o corpo de quem joga

  private meio(): V {
    const { p, yaw, deita } = this.corpo;
    return new THREE.Vector3(p.x - Math.sin(yaw) * 0.9 * deita, p.y + 0.95 * (1 - deita) + 0.15 * deita, p.z - Math.cos(yaw) * 0.9 * deita);
  }
  poe(root: THREE.Object3D, modelo: THREE.Object3D, look: CharacterModel, dt: number): void {
    const { p, yaw, deita, erguido } = this.corpo;
    if (this.etapa === 'alta' && !deita && this.p) {
      const c = this.leito(this.p);
      root.position.set(c.x - 0.25, c.y + 0.735 + 0.06 - 0.8, c.z + 0.28);
      modelo.rotation.set(0, 0, 0);
      look.pose('beira', dt, () => {
        look.senta();
        look.head.rotation.x = 0.1 + Math.sin(this.t * 2) * 0.03;
      });
      return;
    }
    const k = suave(deita);
    const naRua = this.etapa === 'cai' || this.etapa === 'cuida' || this.etapa === 'lascou';
    root.position.set(p.x, p.y + (naRua ? 0.13 * k : 0), p.z);
    modelo.rotation.set((-Math.PI / 2) * k, yaw, 0, 'YXZ');
    look.pose(this.etapa === 'cai' ? 'tomba' : 'deitado', dt, () => {
      look.deita();
      if (naRua) {
        look.armL.rotation.set(-0.3, 0, -0.7);
        look.legL.rotation.set(-0.3, 0, -0.12);
        look.kneeL.rotation.x = 0.7;
      }
      if (this.etapa === 'cai') {
        look.spine.rotation.x += 0.35 * (1 - k);
        look.kneeL.rotation.x = look.kneeR.rotation.x = 0.9 * (1 - k) + 0.2;
        look.legL.rotation.x = look.legR.rotation.x = -0.5 * (1 - k);
      }
      look.spine.rotation.x += erguido + Math.sin(this.relogio * 2.2) * 0.012;
      if (this.etapa === 'cama') look.head.rotation.y = -0.5 * suave((this.t - 1.2) / 0.8);
    });
  }
  mira(): V {
    return this.meio();
  }
  private semParede(de: V, c: V): V {
    const { physics: P } = this.ctx.b;
    const d = c.clone().sub(de);
    const l = d.length();
    d.divideScalar(l);
    const h = P.world.castRay(new P.R.Ray(de, d), l + 0.2, true, P.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, this.ctx.player.collider, undefined, (q) => q.isEnabled());
    return h ? de.clone().addScaledVector(d, Math.max(0.5, h.timeOfImpact - 0.25)) : c;
  }
}
