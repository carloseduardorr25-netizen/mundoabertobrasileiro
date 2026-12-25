import * as THREE from 'three';
import { FOOT_OFFSET } from '../player/Player';
import type { Interactable } from '../interaction/Interaction';
import type { PoseAnchor } from '../player/Player';
import type { Carro, Guia, Transito } from '../vehicles/Transito';
import { Cena, sobeDePassageiro, type Palco } from '../vehicles/embarque';
import { PASSAGEIRO } from '../vehicles/gente';
import { FICHAS, Feito } from '../vehicles/oficina';
import { FECHADO } from '../vehicles/oficina/ficha';
import { groundHeight } from '../world/Terrain';
import { ocupa, ocupado, sorteia } from '../world/comercio/util';
import type { Sentido } from '../world/city/Rede';
import type { CtxServico, Planta } from '../world/servicos/Planta';
import { VAGA_DO_ONIBUS, mobiliaDe } from './liceu';
import type { Escola } from './Escola';

/**
 * O ônibus escolar: de segunda a sexta ele encosta na frente de casa às 7:55, leva quem está
 * matriculado junto com outros alunos e chega no pátio da frente do Liceu às 8:00. Na saída, leva para casa.
 */

const COR = '#f0b91c';
/** Onde ele encosta (perto da casa do jogador). */
const CASA = { x: -14, z: 2 };
/** Minutos do dia: quando aparece na rua, quando sai de casa e quando chega na escola. */
const VEM = 454;
const PASSA = 475;
const PARTE = 480;
/** Banco livre e a porta, em medidas do ônibus. */
const BANCO = new THREE.Vector3(0.44, 1.315, 0.44);
const PORTA = 2.69;
/** Segundos de viagem na rua antes de a tela escurecer. */
const VIAGEM = 9;
const L = { x: 0, z: 0, hx: 0, hz: 0 };
const CONVERSA = ['Dudu: "Senta aqui, que o banco de trás balança demais!"', 'Dudu: "Tu fez a tarefa? Nem eu."', 'Rita: "Bom dia... tem lugar aqui, se quiser."', 'Lívia: "Bora! Hoje eu ganho a corrida até a sala."', 'Motorista: "Todo mundo sentado, que eu vou sair!"'];

export class OnibusEscolar implements Guia {
  private rota: Sentido[] = [];
  /** O trecho da rota em que ele encosta e o metro do trecho em que o eixo da frente para. */
  private k0 = 0;
  private d0 = 0;
  private k = 0;
  carro: Carro | null = null;
  private porta = 0;
  private chegou = false;
  private saiu = false;
  private dia = -1;
  private parouAs = 0;
  /** O jogador vai dentro. */
  dentro = false;
  private cena: Cena | null = null;
  private anchor: PoseAnchor | null = null;
  private viagem = 0;
  private naPorta = new THREE.Vector3(0, -500, 0);
  private banco: Interactable;
  /** O mesmo ônibus parado no pátio da escola. */
  private noPatio: { grupo: THREE.Group; feito: Feito; p: Planta } | null = null;
  onChegou: ((olha: number) => void) | null = null;

  constructor(
    private ctx: CtxServico,
    private t0: Transito,
    private escola: Escola,
    linhas: Sentido[][],
    private vaiParaEscola: () => Planta,
    private voltaParaCasa: (onde: THREE.Vector3, olha: number) => void,
  ) {
    const { rede } = t0;
    let melhor = Infinity;
    for (const r of linhas) r.forEach((q, i) => {
      for (let d = 12; d < rede.trechos[q >> 1].comp - 6; d += 1) {
        rede.em(q, d, 2, L);
        const e = Math.hypot(L.x - CASA.x, L.z - CASA.z);
        if (e < melhor - 0.01) (melhor = e), (this.rota = r), (this.k0 = i), (this.d0 = d);
      }
    });
    rede.em(this.rota[this.k0], this.d0, 0, L);
    const { pista } = rede.trechos[this.rota[this.k0] >> 1].via;
    // a placa na calçada, um pouco depois da porta
    const [px, pz] = [L.x - L.hz * (pista / 2 + 0.7) + L.hx * 0.6, L.z + L.hx * (pista / 2 + 0.7) + L.hz * 0.6];
    this.parada = new THREE.Vector3(px, groundHeight(px, pz), pz);
    this.poePlaca(Math.atan2(-L.hx, -L.hz));
    ctx.ix.add({ name: 'Parada do ônibus escolar', pos: this.parada.clone().setY(this.parada.y + 1.2), radius: 1.9, actions: () => (this.dentro || this.podeSubir ? [] : this.naParada()) });
    ctx.ix.add({ name: 'Ônibus escolar', pos: this.naPorta, radius: 3, actions: () => (this.podeSubir ? [{ label: 'Subir no ônibus escolar', run: () => this.sobe() }] : []) });
    this.banco = { name: 'Ônibus escolar', pos: new THREE.Vector3(), actions: () => (this.dentro && !this.cena && this.viagem < VIAGEM ? [{ label: 'Pular a viagem', run: () => (this.viagem = VIAGEM) }] : []) };
  }
  private parada: THREE.Vector3;

  private poePlaca(ry: number): void {
    const q = document.createElement('canvas');
    q.width = 256;
    q.height = 256;
    const g = q.getContext('2d')!;
    g.fillStyle = '#8d9498';
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#f2c12e';
    g.fillRect(16, 0, 240, 256);
    g.strokeStyle = '#1d1d1f';
    g.lineWidth = 8;
    g.strokeRect(28, 12, 216, 232);
    g.fillStyle = '#1d1d1f';
    g.textAlign = 'center';
    for (const [s, y, f] of [['ESCOLAR', 78, 46], ['LICEU DO BAIRRO', 122, 22], ['7:55', 186, 62], ['SEG A SEX', 224, 24]] as const) (g.font = `900 ${f}px Arial`), g.fillText(s, 136, y);
    const map = new THREE.CanvasTexture(q);
    map.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshLambertMaterial({ map });
    const poste = new THREE.BoxGeometry(0.06, 2.3, 0.06).translate(0, 1.15, 0);
    const placa = new THREE.BoxGeometry(0.56, 0.6, 0.03).translate(0, 2.0, 0.045);
    // o poste e as beiradas usam só o cinza da imagem
    for (const [geo, faces] of [[poste, [0, 1, 2, 3, 4, 5]], [placa, [0, 1, 2, 3]]] as const) {
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (const f of faces) for (let i = 0; i < 4; i++) uv.setXY(f * 4 + i, 0.03, 0.5);
      if (geo === placa) for (const f of [4, 5]) for (let i = 0; i < 4; i++) uv.setX(f * 4 + i, 0.063 + uv.getX(f * 4 + i) * 0.937);
    }
    const malha = new THREE.Mesh(poste, mat);
    malha.add(new THREE.Mesh(placa, mat));
    malha.position.copy(this.parada);
    malha.rotation.y = ry;
    malha.traverse((o) => ((o.castShadow = true), (o.matrixAutoUpdate = false), o.updateMatrix()));
    malha.updateMatrixWorld(true);
    this.ctx.b.scene.add(malha);
    this.ctx.b.physics.addStaticBox([0.12, 2.3, 0.12], [this.parada.x, this.parada.y + 1.15, this.parada.z]);
  }

  private get min(): number {
    return this.ctx.clock.minuteOfDay;
  }
  private get temAula(): boolean {
    const w = this.ctx.clock.weekday;
    return this.escola.matriculado && w >= 1 && w <= 5;
  }
  private get podeSubir(): boolean {
    return !!this.carro && this.chegou && !this.saiu && !this.dentro && this.porta > 0.8 && !this.ctx.player.anchor;
  }

  private naParada(): { label: string; run: () => void }[] {
    const { hud } = this.ctx;
    if (!this.escola.matriculado) return [{ label: 'Ler a placa', run: () => hud.toast('Ônibus escolar do Liceu: segunda a sexta, às 7:55. Só para alunos matriculados.', 6) }];
    if (this.temAula && this.min >= 390 && this.min < PASSA && !this.chegou) return [{ label: 'Esperar o ônibus escolar (7:55)', run: () => this.espera() }];
    return [{ label: 'Ler a placa', run: () => hud.toast('O ônibus escolar passa aqui às 7:55, de segunda a sexta. Chega na escola às 8:00.', 5) }];
  }

  /** O relógio anda até 7:55, com ele já encostado. */
  espera(): void {
    if (ocupado()) return;
    ocupa();
    this.ctx.hud.fade('Esperando o ônibus escolar...', () => {
      const { clock } = this.ctx;
      clock.advance(Math.max(0, PASSA - this.min));
      this.tira();
      this.dia = clock.day;
      this.aparece(0);
    }, 700);
  }

  // ---------------------------------------------------------------- na rua

  proximo(): Sentido {
    this.k = (this.k + 1) % this.rota.length;
    return this.rota[this.k];
  }
  direita(): boolean {
    return (this.k - 1 + this.rota.length) % this.rota.length === this.k0;
  }
  entrou(c: Carro, p: { ini: number }): void {
    if (this.saiu || !this.direita()) return;
    const d = p.ini + this.d0;
    if (d > c.d - 0.3) c.parada = d;
  }

  /** Põe na rua a `antes` metros da parada (0 = já encostado, de porta aberta). */
  private aparece(antes: number): boolean {
    const { rede } = this.t0;
    let [k, d] = [this.k0, this.d0 - antes];
    while (d < 0) {
      k = (k - 1 + this.rota.length) % this.rota.length;
      d += rede.trechos[this.rota[k] >> 1].comp;
    }
    const comp = rede.trechos[this.rota[k] >> 1].comp;
    if (antes) {
      if (d < 4 || d > comp - 12) return false;
      rede.em(this.rota[k], d, 2, L);
      if (!this.t0.vago(L.x, L.z, 12) || !this.t0.escondido(L.x, L.z)) return false;
    } else {
      rede.em(this.rota[k], d, 2, L);
      this.t0.abreEspaco(L.x, L.z, 16);
    }
    this.k = k;
    this.chegou = this.saiu = false;
    this.porta = 0;
    const c = this.t0.cria('escolar', COR, this.rota[k], d, this);
    if (!c) return false;
    this.carro = c;
    c.jeito = 1;
    if (!antes) {
      c.v = 0;
      c.parada = c.d;
      this.encosta(true);
      c.assenta(0);
      this.parou();
      this.porta = 1;
    }
    this.t0.juntaCorpos();
    return true;
  }
  private encosta(ja = false): void {
    const c = this.carro!;
    const { rede } = this.t0;
    const tr = rede.trechos[this.rota[this.k0] >> 1];
    const lado = Math.max(0, tr.via.pista / 2 - 0.4 - c.meia - rede.faixa(tr, 0));
    if (lado < 0.1) return;
    if (ja) c.desvia(c.d - 12, c.d - 11, lado);
    else c.desvia(c.d, Math.max(c.d + 4, c.parada - 4), lado);
  }
  private parou(): void {
    const c = this.carro!;
    this.chegou = c.noPonto = true;
    this.parouAs = this.min;
    const { audio, hud, player } = this.ctx;
    audio.oneShot('horn2', c.group.position);
    audio.oneShot('door', c.group.position);
    if (c.group.position.distanceTo(player.position) < 130) hud.toast('O ônibus escolar chegou! Suba até as 8:00.', 6);
  }
  private parte(): void {
    const c = this.carro!;
    this.saiu = true;
    this.porta = 0;
    c.noPonto = false;
    c.parada = Infinity;
    if (Math.abs(c.fora(c.d)) > 0.05) c.desvia(c.d + 1, c.d + 14, 0);
  }
  private tira(): void {
    if (!this.carro) return;
    if (this.t0.mirado === this.carro) this.t0.mirado = null;
    this.t0.tira(this.carro);
    this.carro = null;
    this.chegou = this.saiu = false;
    this.naPorta.set(0, -500, 0);
  }

  // ---------------------------------------------------------------- subir e viajar

  private doCarro(x: number, y: number, z: number, o = new THREE.Vector3()): THREE.Vector3 {
    const { group } = this.carro!;
    return o.set(x, y, z).applyQuaternion(group.quaternion).add(group.position);
  }
  private sobe(): void {
    const { player, ix, audio } = this.ctx;
    const c = this.carro;
    if (!c || !this.podeSubir) return;
    audio.oneShot('click', player.root.position);
    const vindo = { pes: player.root.position.clone(), rumo: player.facing };
    this.dentro = true;
    this.viagem = 0;
    this.t0.mirado = c;
    this.anchor = {
      kind: 'sit',
      pos: new THREE.Vector3(),
      yaw: c.rumo,
      exit: new THREE.Vector3(),
      locked: true,
      veiculo: { corpo: c.group, assento: BANCO, apoio: () => PASSAGEIRO },
      cena: () => this.cena,
      onExit: () => {
        this.dentro = false;
        this.cena = this.anchor = null;
        this.t0.mirado = null;
        ix.locked = null;
      },
    };
    this.acompanha();
    player.takePose(this.anchor);
    ix.locked = this.banco;
    const p: Palco = {
      assento: BANCO,
      piso: (x, z) => {
        const q = this.doCarro(x, 0, z);
        q.y = groundHeight(q.x, q.z);
        return q;
      },
      corpo: (x, y, z) => this.doCarro(x, y, z),
      apoio: () => PASSAGEIRO,
      giro: () => c.group.quaternion.clone(),
      rumo: c.rumo,
    };
    this.cena = new Cena(p, sobeDePassageiro(p, FICHAS.escolar.portas!), false, vindo);
  }
  private acompanha(): void {
    const c = this.carro!;
    const a = this.anchor!;
    this.doCarro(BANCO.x, BANCO.y, BANCO.z, a.pos);
    a.yaw = c.rumo;
    this.banco.pos.copy(a.pos);
    this.doCarro(-1.9, 0, PORTA, a.exit);
    a.exit.y = groundHeight(a.exit.x, a.exit.z);
    this.ctx.player.facing = a.yaw;
  }

  private chega(): void {
    if (ocupado()) return;
    ocupa();
    this.ctx.hud.fade('Ônibus escolar...', () => {
      const { player, clock, hud } = this.ctx;
      player.standUp();
      this.tira();
      clock.advance(Math.max(0, PARTE - this.min));
      const p = this.vaiParaEscola();
      const [x, z] = VAGA_DO_ONIBUS;
      player.teleport(p.em(x + 2.3, FOOT_OFFSET + 0.02, z - PORTA + 0.2));
      this.onChegou?.(-0.65);
      this.escola.chegouDeOnibus();
      hud.toast('8:00: você chegou no Liceu! Siga a seta até a sala.', 6);
    }, 800);
  }

  // ---------------------------------------------------------------- parado no pátio da escola

  private patio(): void {
    const p = this.escola.planta;
    const m = this.min;
    const deTarde = m >= 957 && m < 1005;
    const tem = !!p && this.ctx.clock.weekday >= 1 && this.ctx.clock.weekday <= 5 && ((m >= PARTE && m < PARTE + 25) || deTarde);
    if (this.noPatio && this.noPatio.p !== p) (this.noPatio.feito.descarta(), this.noPatio.grupo.removeFromParent(), (this.noPatio = null));
    if (!p) return;
    if (tem && !this.noPatio) {
      const grupo = new THREE.Group();
      const feito = new Feito(grupo, 'escolar', COR);
      grupo.position.copy(p.em(VAGA_DO_ONIBUS[0], 0, VAGA_DO_ONIBUS[1]));
      grupo.rotation.y = Math.PI;
      grupo.name = 'onibus-no-patio';
      p.raiz.add(grupo);
      feito.mexe({ ...FECHADO, parado: 1, portaD: 1 });
      this.noPatio = { grupo, feito, p };
    }
    const n = this.noPatio;
    if (!n) return;
    n.grupo.visible = tem && mobiliaDe(p)!.predio.ve(...VAGA_DO_ONIBUS);
    this.escola.vaga(tem);
  }
  /** O que se faz na porta dele, no pátio. */
  noPatioFaz(): { label: string; run: () => void }[] {
    const m = this.min;
    if (!this.noPatio?.grupo.visible || ocupado()) return [];
    if (m < 957) return [{ label: 'Falar com o motorista', run: () => this.ctx.hud.toast('Motorista: "Corre, que o sino já tocou! Às 16:00 eu levo vocês de volta."', 5) }];
    return [{ label: 'Voltar para casa no ônibus', run: () => {
      if (this.min < 960) return this.ctx.hud.toast('Motorista: "Só depois do sino das 16:00!"', 4);
      ocupa();
      this.ctx.hud.fade('Voltando para casa...', () => {
        this.ctx.clock.advance(6);
        const olha = Math.atan2(this.parada.x > CASA.x ? 0.2 : -0.2, 1);
        this.voltaParaCasa(this.parada.clone().add(new THREE.Vector3(-1.2, FOOT_OFFSET + 0.05, 0.6)), olha);
        this.ctx.hud.toast('Motorista: "Até amanhã! Passo às 7:55."', 5);
      }, 800);
    } }];
  }

  // ---------------------------------------------------------------- a cada quadro

  update(dt: number): void {
    const { clock, player, ix, audio } = this.ctx;
    this.patio();
    const c = this.carro;
    if (!c) {
      if (!this.temAula || this.dia === clock.day || this.escola.planta || this.min < VEM || this.min >= PARTE - 3) return;
      // só aparece se tiver alguém perto para ver
      if (player.position.distanceTo(this.parada) > 260) return;
      if (this.min >= PASSA - 1 ? this.t0.escondido(this.parada.x, this.parada.z - 3) && this.aparece(0) : [118, 104, 132, 90, 146].some((q) => this.aparece(q))) this.dia = clock.day;
      return;
    }
    if (dt <= 0) return;
    if (!this.chegou) {
      const falta = c.parada - c.d;
      if (falta < 26 && !this.vindo) (this.vindo = true), this.encosta();
      if (falta < 0.8 && c.v < 0.25) (this.vindo = false), this.parou();
      // preso no trânsito: na hora marcada ele já está lá
      else if (this.min >= PASSA + 2 && this.t0.escondido(c.group.position.x, c.group.position.z) && this.t0.escondido(this.parada.x, this.parada.z - 3)) (this.vindo = false), this.tira(), this.aparece(0);
    } else if (!this.saiu) {
      this.porta = Math.min(1, this.porta + dt / 0.9);
      c.noPonto = true;
      if (this.dentro ? !this.cena : this.min >= Math.max(PARTE, this.parouAs + 6)) audio.oneShot('door', c.group.position), this.parte();
    } else if (!this.dentro && (c.dist > 160 || this.t0.escondido(c.group.position.x, c.group.position.z))) return this.tira();
    if (!this.carro) return;
    this.carro.estado.portaD = this.porta;
    if (this.podeSubir) {
      this.doCarro(-1.6, 0, PORTA, this.naPorta);
      this.naPorta.y = groundHeight(this.naPorta.x, this.naPorta.z) + 1.15;
    } else this.naPorta.set(0, -500, 0);
    if (!this.dentro) return;
    this.acompanha();
    // (na viagem o relógio anda devagar: chega às 8:00)
    clock.ritmo = 0.2;
    if (this.cena) {
      const { sons, acabou } = this.cena.passa(dt);
      for (const s of sons) audio.oneShot(s, player.root.position);
      if (acabou) {
        this.cena = null;
        this.ctx.hud.toast(sorteia(CONVERSA), 5);
      }
      return;
    }
    ix.locked = this.banco;
    if ((this.viagem += dt) >= VIAGEM) this.chega();
  }
  private vindo = false;

  /** Calçada (para o jogo salvo no meio da viagem). */
  calcada(): THREE.Vector3 | null {
    return this.dentro ? this.parada.clone().add(new THREE.Vector3(-1.2, 1.1, 0.6)) : null;
  }
  get kmh(): number {
    return (this.carro?.v ?? 0) * 3.6;
  }
}
