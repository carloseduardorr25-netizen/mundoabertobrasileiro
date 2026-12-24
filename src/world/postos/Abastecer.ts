import * as THREE from 'three';
import { brl } from '../../economy/Wallet';
import { CAMERA_VE } from '../../core/Physics';
import type { LoopSound } from '../../core/Audio';
import type { Cinema } from '../../ui/Cinema';
import { PORTINHOLA, giroDaBoca, raioDaBoca } from '../../vehicles/oficina/tanque';
import { twoWheels } from '../../vehicles/catalogo';
import type { Vehicle } from '../../vehicles/Vehicle';
import { sorteia } from '../comercio/util';
import type { CtxServico } from '../servicos/Planta';
import type { Frentista } from './Frentista';
import type { Bico } from './mangueira';
import { CABO, MangueiraEmUso, giroDoBico, lugarDoBico } from './mangueira';
import { BOMBA, BOMBAS, noPosto, type Posto } from './dados';
import { rumoDe } from './caminho';
import { visor } from './pintura';

type V = THREE.Vector3;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const CIMA = v3(0, 1, 0);
const suave = (t: number) => THREE.MathUtils.smoothstep(t, 0, 1);

export interface Pedido {
  posto: Posto;
  v: Vehicle;
  bico: Bico;
  litros: number;
  preco: number;
  centavos: number;
}

type Etapa = 'desce' | 'vai' | 'pega' | 'leva' | 'abre' | 'encaixa' | 'enche' | 'tira' | 'fecha' | 'traz' | 'guarda' | 'recebe' | 'paga' | 'fim';
/** Quanto dura cada etapa parada (s). */
const DURA: Partial<Record<Etapa, number>> = { pega: 1.1, abre: 0.9, encaixa: 0.9, tira: 0.7, fecha: 0.7, guarda: 0.9, paga: 1.7 };

const NA_BOMBA = ['Zerou a bomba, pode conferir!', 'Olha aí: tudo zerado.', 'Zero, zero... pode olhar.'];
const ENCHENDO = ['Quer que olhe a água e o óleo?', 'Esse aí tá bem cuidado, viu?', 'Calor da peste hoje...', 'O preço subiu de novo, mas fazer o quê.', 'Vou dar uma olhada nesse pneu.'];
const TCHAU = ['Valeu! Vai com Deus.', 'Prontinho! Volte sempre.', 'Tá abastecido. Boa viagem!'];

/** Uma tomada: para onde olha e onde a câmera fica. */
interface Tomada {
  alvo: () => V;
  de: V;
  /** A câmera chega mais perto devagar. */
  avanca: number;
  t: number;
  fov: number;
}

/**
 * A cena de abastecer, do começo ao fim: o frentista pega o bico, leva até o tanque deste veículo,
 * abre a tampa, encaixa, enche, guarda e recebe. O dinheiro e a gasolina já foram acertados quando a
 * pessoa escolheu: pular a cena (ou fechar o jogo no meio dela) não muda a conta.
 */
export class Abastecer {
  private etapa: Etapa = 'desce';
  private t = 0;
  private uso: MangueiraEmUso;
  private bico: ReturnType<typeof lugarDoBico>;
  private pegou = false;
  /** Boca do tanque: lugar, para fora e o giro do bico encaixado. */
  private boca = v3();
  private normal = v3();
  private encaixe = new THREE.Quaternion();
  private peDoTanque = v3();
  private tampa = new THREE.Group();
  private folha = new THREE.Group();
  private tela: CanvasRenderingContext2D;
  private painel: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private mostrado = -1;
  private enchendo: number;
  private tomada: Tomada | null = null;
  private fala = '';
  private olho = v3();
  private montado: boolean;
  private corte = 0;
  acabou = false;

  constructor(
    private ctx: CtxServico,
    readonly p: Pedido,
    private f: Frentista,
    private m: { cinema: Cinema; camera: THREE.PerspectiveCamera; motor: LoopSound; ilhaY: number; usaBico: (b: Bico | null) => void },
  ) {
    const { posto, bico, v } = p;
    this.bico = lugarDoBico(posto, bico, m.ilhaY);
    this.uso = new MangueiraEmUso(bico.lado > 0 ? '#c8281e' : '#2f8f3a');
    this.uso.poe(ctx.b.scene);
    m.usaBico(bico);
    this.uso.bico.position.copy(this.bico.gancho);
    this.uso.bico.quaternion.copy(this.bico.giro);
    this.montado = v.driven && twoWheels(v.kind);
    v.preso = true;
    if (this.montado) {
      v.preso = false;
      v.sai();
      v.preso = true;
    }
    // os números da bomba, no lado em que o carro está
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 160;
    this.tela = c.getContext('2d')!;
    const mapa = new THREE.CanvasTexture(c);
    mapa.colorSpace = THREE.SRGBColorSpace;
    this.painel = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.34), new THREE.MeshBasicMaterial({ map: mapa, toneMapped: false }));
    const [x, z] = noPosto(posto, bico.lado * (BOMBA.u - 0.03 + 0.02), posto.ilhas[bico.ilha] + BOMBAS[bico.bomba]);
    this.painel.position.set(x, m.ilhaY + 1.22, z);
    const [ox, oz] = [Math.cos(posto.ang) * bico.lado, Math.sin(posto.ang) * bico.lado];
    this.painel.rotation.y = Math.atan2(ox, oz);
    this.painel.name = 'visor da bomba';
    ctx.b.scene.add(this.painel);
    this.pinta(0);
    this.montaTampa();
    m.motor.pos.copy(this.painel.position);
    this.enchendo = THREE.MathUtils.clamp(3.6 + p.litros * 0.14, 4.4, 8);
    m.cinema.abre(() => this.pula());
    this.muda('desce');
  }

  // ------------------------------------------------------------ o tanque

  private montaTampa(): void {
    const { v } = this.p;
    const t = v.tanque!;
    const R = raioDaBoca(t);
    const g = this.tampa;
    g.quaternion.copy(giroDaBoca(t));
    g.position.set(...t.p);
    const mat = (cor: string, o: THREE.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial({ color: cor, ...o });
    const alto = t.tampa === 'porta' ? 0.014 : 0.034;
    const fundo = new THREE.Mesh(new THREE.CircleGeometry(t.tampa === 'porta' ? PORTINHOLA : R * 1.05, 18), mat('#0c0d0e'));
    fundo.position.z = alto;
    const boca = new THREE.Mesh(new THREE.TorusGeometry(t.tampa === 'porta' ? 0.03 : R * 1.05, 0.006, 6, 16), mat('#b9bec2'));
    boca.position.z = alto + 0.003;
    // a tampa: a portinhola gira na dobradiça; a de rosca vai na mão dele
    const chapa = new THREE.Mesh(t.tampa === 'porta' ? new THREE.CircleGeometry(PORTINHOLA, 18) : new THREE.CylinderGeometry(R, R, 0.03, 14), mat(t.tampa === 'porta' ? t.corDaTampa ?? v.cor : t.tampa === 'rosca' ? '#d9dde0' : '#1b1c1e', { side: THREE.DoubleSide }));
    if (t.tampa === 'porta') {
      this.folha.position.set(-PORTINHOLA, 0, alto + 0.004);
      chapa.position.x = PORTINHOLA;
    } else {
      chapa.rotation.x = Math.PI / 2;
      this.folha.position.z = 0.02;
    }
    this.folha.add(chapa);
    g.add(fundo, boca, this.folha);
    g.visible = false;
    v.group.add(g);
  }

  /** Onde está a boca agora (a moto tomba no pezinho quando a pessoa desce). */
  private mede(): void {
    const { v } = this.p;
    const t = v.tanque!;
    const q = v.group.quaternion;
    this.boca.set(...t.p).applyQuaternion(q).add(v.group.position);
    this.normal.set(...t.n).normalize().applyQuaternion(q);
    // de que lado ele fica: no carro, o da tampa; na moto, o lado em que a pessoa não está
    const esq = v.left();
    let lado = Math.sign(this.normal.dot(esq)) || 1;
    if (twoWheels(v.kind)) {
      const pl = this.ctx.player.root.position;
      if (Math.abs(this.normal.dot(esq)) < 0.5) lado = pl.clone().sub(v.position).dot(esq) > 0 ? -1 : 1;
    }
    const fora = esq.multiplyScalar(lado);
    // o bico entra inclinado quando a boca olha para cima
    const z = this.normal.clone();
    if (z.y > 0.6) z.multiplyScalar(0.75).add(fora.clone().multiplyScalar(0.62));
    else z.y += 0.3;
    z.normalize();
    this.encaixe.copy(giroDoBico(z, z.y > 0.6 ? fora.clone().multiplyScalar(-1).add(CIMA) : CIMA));
    const longe = twoWheels(v.kind) ? 0.52 : 0.5;
    this.peDoTanque.copy(this.boca).addScaledVector(fora, longe).addScaledVector(v3(-fora.z, 0, fora.x), 0.24);
  }

  // ------------------------------------------------------------ a bomba

  private pinta(k: number): void {
    const { centavos, litros, preco } = this.p;
    const agora = Math.round(centavos * k);
    if (agora === this.mostrado) return;
    this.mostrado = agora;
    const c = this.tela;
    c.fillStyle = k > 0 && k < 1 ? '#dcecb4' : '#c9d6a8';
    c.fillRect(0, 0, 256, 160);
    visor(c, 0, 0, 256, 160, agora, litros * k, preco);
    this.painel.material.map!.needsUpdate = true;
  }

  // ------------------------------------------------------------ as etapas

  private muda(e: Etapa): void {
    this.etapa = e;
    this.t = 0;
    const { f, ctx, p } = this;
    const { cinema } = this.m;
    const pe = (): V => this.f.chao(...noPosto(p.posto, ...this.bico.pe));
    const peito = () => f.pos.clone().setY(f.pos.y + 1.25);
    const lado = v3(Math.cos(p.posto.ang) * p.bico.lado, 0, Math.sin(p.posto.ang) * p.bico.lado);
    if (e === 'desce') {
      this.filma(() => (this.montado ? ctx.player.root.position.clone().setY(ctx.player.root.position.y + 0.9) : peito()), [lado, lado.clone().negate(), this.bico.fora], 4.2, 1.7, 0.06);
    } else if (e === 'vai') {
      f.vai(pe());
      this.filma(peito, [this.bico.fora, lado, this.bico.fora.clone().negate(), lado.clone().negate()], 3.8, 1.35, 0.05);
      this.diz(`${f.nome}: "É pra já!"`);
    } else if (e === 'pega') {
      f.olha(rumoDe(f.pos, this.bico.gancho));
      this.filma(() => this.bico.gancho.clone().setY(this.bico.gancho.y + 0.18), [this.bico.fora.clone().add(lado.clone().multiplyScalar(0.45)), this.bico.fora, lado, this.bico.fora.clone().add(lado.clone().multiplyScalar(-0.8))], 1.9, 0.55, 0.12, 46);
      this.diz(`${f.nome}: "${sorteia(NA_BOMBA)}"`);
      ctx.audio.oneShot('click', this.bico.gancho);
    } else if (e === 'leva') {
      this.mede();
      f.vai(this.peDoTanque.clone());
      const n = this.fora();
      this.filma(peito, [n, n.clone().add(p.v.forward().multiplyScalar(-1.2)), n.clone().add(p.v.forward().multiplyScalar(1.2)), lado, this.bico.fora], 3.4, 0.9, 0.05);
      this.diz('');
    } else if (e === 'abre') {
      this.mede();
      f.olha(rumoDe(f.pos, this.boca));
      this.tampa.visible = true;
      this.perto(0.95);
      ctx.audio.oneShot('click', this.boca);
    } else if (e === 'encaixa') {
      ctx.audio.oneShot('click', this.boca);
    } else if (e === 'enche') {
      this.m.motor.gain = 1;
      this.corte = 0;
    } else if (e === 'tira') {
      this.m.motor.gain = 0;
      this.pinta(1);
      this.perto(1.05);
      ctx.audio.oneShot('click', this.boca);
      this.diz('');
    } else if (e === 'fecha') {
      ctx.audio.oneShot('click', this.boca);
    } else if (e === 'traz') {
      f.vai(pe());
      this.filma(peito, [this.bico.fora, lado, lado.clone().negate(), this.bico.fora.clone().negate()], 3.6, 1.4, 0.04);
    } else if (e === 'guarda') {
      f.olha(rumoDe(f.pos, this.bico.gancho));
    } else if (e === 'recebe') {
      ctx.audio.oneShot('click', this.bico.gancho);
      this.pegou = false;
      this.m.usaBico(null);
      this.uso.tira();
      const [onde] = this.quemPaga();
      f.vai(onde);
      this.filma(peito, [this.bico.fora, lado, p.v.forward(), p.v.forward().negate()], 3.6, 1.45, 0.04);
    } else if (e === 'paga') {
      const [, cara] = this.quemPaga();
      f.olha(rumoDe(f.pos, cara));
      this.filma(() => cara.clone().lerp(peito(), 0.5), [p.v.forward().addScaledVector(p.v.left(), 0.5), p.v.forward().addScaledVector(p.v.left(), 0.2), p.v.forward().addScaledVector(p.v.left(), -0.5), p.v.forward().negate()], 2.4, 0.4, 0.08, 50);
      this.diz(`${f.nome}: "${sorteia(TCHAU)}"`);
    } else if (e === 'fim') {
      this.fecha();
    }
    if (!cinema.aberto) return;
    cinema.fala(this.fala);
  }

  private diz(t: string): void {
    this.fala = t;
    this.m.cinema.fala(t);
  }

  private fora(): V {
    return this.peDoTanque.clone().sub(this.boca).setY(0).normalize();
  }

  /** Onde ele recebe (pés) e o rosto de quem paga: na janela, ou ao lado de quem está a pé. */
  private quemPaga(): [V, V] {
    const { v } = this.p;
    const pl = this.ctx.player;
    if (v.driven) return [this.f.naJanela(v), v.position.addScaledVector(v.left(), v.spec.seat.x).addScaledVector(v.forward(), v.spec.seat.z).setY(v.position.y + v.spec.seat.y + 0.6)];
    const q = pl.root.position.clone();
    const d = this.f.pos.clone().sub(q).setY(0);
    if (d.lengthSq() < 0.01) d.set(1, 0, 0);
    return [this.f.chao(q.x + d.normalize().x * 0.85, q.z + d.z * 0.85), q.setY(q.y + 1.5)];
  }

  update(dt: number): void {
    if (this.acabou) return;
    this.t += dt;
    const { etapa: e, t, f, p } = this;
    const dura = DURA[e];
    const k = dura ? Math.min(1, t / dura) : 0;
    if (e === 'desce') {
      if (this.montado ? !p.v.driven && t > 0.4 || t > 6 : t > 0.5) this.muda('vai');
    } else if (e === 'vai' || e === 'leva' || e === 'traz' || e === 'recebe') {
      if (f.chegou || t > 9) this.muda(({ vai: 'pega', leva: 'abre', traz: 'guarda', recebe: 'paga' } as const)[e]);
    } else if (e === 'enche') {
      const q = Math.min(1, t / this.enchendo);
      // enche depressa e termina devagar, como quem acerta o valor
      this.pinta(q < 0.85 ? (q / 0.85) * 0.94 : 0.94 + ((q - 0.85) / 0.15) * 0.06);
      const cortes: [number, () => void][] = [
        [1.5, () => this.filmaVisor()],
        [this.enchendo * 0.52, () => this.filmaGeral()],
        [this.enchendo * 0.8, () => this.filmaVisor()],
      ];
      if (this.corte < cortes.length && t > cortes[this.corte][0]) cortes[this.corte++][1]();
      if (t > this.enchendo + 0.5) this.muda('tira');
    } else if (e !== 'fim' && t >= dura!) this.muda(({ pega: 'leva', abre: 'encaixa', encaixa: 'enche', tira: 'fecha', fecha: 'traz', guarda: 'recebe', paga: 'fim' } as Record<string, Etapa>)[e]);
    if (this.acabou) return;
    f.update(dt, () => this.pose(k));
    this.depois(k);
  }

  /** Braços e corpo dele nesta etapa, por cima do andar ou do parado. */
  private pose(k: number): void {
    const { etapa: e, f, uso } = this;
    const m = f.modelo!;
    const punho = CABO.clone();
    if (e === 'pega') {
      const s = suave(k / 0.55);
      m.spine.rotation.x += 0.12 * s;
      f.pega(null, punho.applyQuaternion(this.bico.giro).add(this.bico.gancho), s);
    } else if (e === 'leva' || e === 'traz') {
      // o bico na mão direita, na altura da cintura, e a esquerda ajeita a mangueira
      m.pega(null, [-0.24, 1.08, 0.32], 1);
    } else if (e === 'abre' || e === 'fecha') {
      m.spine.rotation.x += 0.22;
      m.pega(null, [-0.3, 1.05, 0.26], 1);
      const s = e === 'abre' ? suave(k / 0.4) : 1 - suave((k - 0.6) / 0.4);
      if (this.p.v.tanque!.tampa === 'porta') f.pega(this.folha.getWorldPosition(v3()).addScaledVector(this.normal, 0.04), null, s);
      else {
        // de rosca: a mão vai até a boca e volta com a tampa (ou o contrário)
        const q = e === 'abre' ? suave((k - 0.5) / 0.5) : 1 - suave(k / 0.5);
        f.pega(this.boca.clone().addScaledVector(this.normal, 0.05).lerp(m.group.localToWorld(v3(0.22, 1.05, 0.24)), q), null, s);
      }
    } else if (e === 'encaixa' || e === 'enche' || e === 'tira') {
      const s = e === 'encaixa' ? suave(k) : e === 'tira' ? 1 - suave(k) : 1;
      m.spine.rotation.x += 0.24;
      const alvo = punho.applyQuaternion(this.encaixe).add(this.boca);
      const g = f.modelo!.group;
      const solto = g.localToWorld(v3(-0.3, 1.05, 0.26));
      f.pega(null, solto.lerp(alvo, s), 1);
      if (e === 'enche') m.head.rotation.y += Math.sin(this.t * 0.9) * 0.35;
      if (this.p.v.tanque!.tampa !== 'porta') m.pega([0.22, 1.05, 0.24], null, 1);
      else if (e === 'enche') f.pega(this.apoioDaMao(), null, suave(this.t / 0.6));
    } else if (e === 'guarda') {
      const s = 1 - suave((k - 0.65) / 0.35);
      m.spine.rotation.x += 0.12 * s;
      const alvo = punho.applyQuaternion(this.bico.giro).add(this.bico.gancho);
      f.pega(null, m.group.localToWorld(v3(-0.24, 1.08, 0.32)).lerp(alvo, suave(k / 0.6)), k < 0.65 ? 1 : s);
    } else if (e === 'paga') {
      const s = Math.sin(Math.min(1, k * 1.15) * Math.PI);
      m.pega(null, [-0.12, 1.22, 0.5], Math.min(1, s * 1.6));
    }
    uso.bico.updateMatrixWorld();
  }

  /** A outra mão descansa na lataria, um palmo acima do tanque. */
  private apoioDaMao(): V {
    const f = this.p.v.forward();
    return this.boca.clone().addScaledVector(f, this.fora().cross(CIMA).dot(f) > 0 ? -0.34 : 0.34).addScaledVector(CIMA, 0.16).addScaledVector(this.normal, 0.03);
  }

  /** Depois da pose: o bico vai na mão, a mangueira estica, a tampa gira. */
  private depois(k: number): void {
    const { etapa: e, f, uso } = this;
    const m = f.modelo!;
    m.group.updateMatrixWorld(true);
    if (e === 'pega' && k > 0.55) this.pegou = true;
    if (this.pegou) {
      const palma = m.palma('direita');
      // de bico para cima e para a frente enquanto anda
      const frente = v3(Math.sin(m.group.rotation.y), 0, Math.cos(m.group.rotation.y));
      const naMao = giroDoBico(frente.clone().multiplyScalar(-0.55).setY(-0.72), CIMA.clone().add(frente));
      const g = uso.bico.quaternion;
      if (e === 'pega') g.slerpQuaternions(this.bico.giro, naMao, suave((k - 0.55) / 0.45));
      else if (e === 'encaixa') g.slerpQuaternions(naMao, this.encaixe, suave(k));
      else if (e === 'enche') g.copy(this.encaixe);
      else if (e === 'tira') g.slerpQuaternions(this.encaixe, naMao, suave(k));
      else if (e === 'guarda') g.slerpQuaternions(naMao, this.bico.giro, suave(k / 0.6));
      else g.copy(naMao);
      uso.bico.position.copy(palma).sub(CABO.clone().applyQuaternion(g));
      if (e === 'enche' || (e === 'encaixa' && k > 0.9)) uso.bico.position.copy(this.boca);
      if (e === 'guarda' && k > 0.6) {
        this.pegou = false;
        uso.bico.position.copy(this.bico.gancho);
        g.copy(this.bico.giro);
      }
    }
    if (e !== 'recebe' && e !== 'paga') {
      const quinas = this.pegou ? f.quinas(f.chao(...noPosto(this.p.posto, ...this.bico.pe)), uso.bico.position) : [];
      uso.estica(this.bico.saida, this.bico.fora, quinas, (x, z) => f.chao(x, z).y);
    }
    if (!this.tampa.visible) return;
    const aberta = e === 'abre' ? suave((k - 0.4) / 0.6) : e === 'fecha' ? 1 - suave(k / 0.6) : e === 'encaixa' || e === 'enche' || e === 'tira' ? 1 : 0;
    if (this.p.v.tanque!.tampa === 'porta') this.folha.rotation.y = -aberta * 1.9;
    else if (aberta > 0.02) {
      // a tampa de rosca acompanha a mão esquerda
      const mao = this.p.v.group.worldToLocal(m.palma('esquerda'));
      const la = this.tampa.worldToLocal(this.p.v.group.localToWorld(mao));
      this.folha.position.set(0, 0, 0.02).lerp(la, suave(aberta * 3));
    } else this.folha.position.set(0, 0, 0.02);
    if (e === 'traz' || e === 'recebe') this.tampa.visible = false;
  }

  // ------------------------------------------------------------ a câmera

  /** Escolhe, entre as direções, a primeira de onde se vê o alvo sem nada na frente. */
  private filma(alvo: () => V, de: V[], dist: number, alto: number, avanca: number, fov = 42): void {
    const a = alvo();
    const { physics } = this.ctx.b;
    const R = physics.R;
    let melhor: V | null = null;
    let quanto = 0;
    const dentro = twoWheels(this.p.v.kind) ? this.p.v.collider.handle : -1;
    for (const giro of [0, 0.45, -0.45, 0.95, -0.95]) for (const q of de) {
      const d = q.clone().setY(0).normalize().applyAxisAngle(CIMA, giro).multiplyScalar(dist).setY(alto - 0.2);
      const len = d.length();
      d.divideScalar(len);
      const o = a.clone().addScaledVector(d, 0.2);
      const bate = physics.world.castRay(new R.Ray(o, d), len, false, R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, (c) => c.isEnabled() && c.handle !== dentro);
      const ve = physics.world.castRay(new R.Ray(o, d), len, false, undefined, CAMERA_VE);
      let livre = Math.min(bate ? bate.timeOfImpact : len, ve ? ve.timeOfImpact : len);
      // nada grande tapando um dos lados do quadro
      if (livre >= len) for (const s of [-1, 1]) {
        const fim = o.clone().addScaledVector(d, len);
        const w = a.clone().add(v3(-d.z, 0, d.x).multiplyScalar(s * len * 0.3)).sub(fim);
        const l = w.length() * 0.85;
        if (physics.world.castRay(new R.Ray(fim, w.normalize()), l, false, R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, (c) => c.isEnabled() && c.handle !== dentro && c.handle !== this.p.v.collider.handle)) livre -= 0.4;
      }
      if (livre <= quanto + 0.05) continue;
      quanto = livre;
      melhor = o.addScaledVector(d, livre >= len ? len : Math.max(0.1, livre - 0.25));
      if (livre >= len) break;
    }
    const g = this.f.chao(melhor!.x, melhor!.z).y + 0.35;
    melhor!.y = Math.max(melhor!.y, g);
    this.tomada = { alvo, de: melhor!, avanca, t: 0, fov };
  }
  /** Bem perto da boca do tanque. */
  private perto(dist: number): void {
    const n = this.fora();
    // da mão direita dele, quase encostada na lataria: o corpo não tapa a boca do tanque
    const direita = v3(n.z, 0, -n.x);
    const moto = twoWheels(this.p.v.kind);
    const lado = moto ? this.p.v.forward().negate() : direita;
    const outro = lado.clone().negate();
    this.filma(() => this.boca.clone().addScaledVector(n, 0.12), [lado.clone().addScaledVector(n, 0.5), lado.clone().addScaledVector(n, 0.15), outro.clone().addScaledVector(n, 0.5)], dist * (moto ? 1.35 : 1.1), moto ? 0.75 : 0.42, 0.1, 50);
  }
  private filmaVisor(): void {
    const { posto, bico } = this.p;
    const n = v3(Math.cos(posto.ang) * bico.lado, 0, Math.sin(posto.ang) * bico.lado);
    const lado = v3(-n.z, 0, n.x);
    this.filma(() => this.painel.position.clone(), [n.clone().add(lado.clone().multiplyScalar(0.25)), n.clone().add(lado.multiplyScalar(-0.25)), n], 0.95, 0.12, 0.14, 44);
    this.diz('');
  }
  private filmaGeral(): void {
    const n = this.fora();
    const f = this.p.v.forward();
    this.filma(() => this.boca.clone().setY(this.boca.y + 0.35), [n.clone().add(f), n.clone().add(f.clone().negate()), n, f, f.clone().negate()], 3.7, 0.95, 0.07);
    this.diz(`${this.f.nome}: "${sorteia(ENCHENDO)}"`);
  }

  /** Põe a câmera do jogo no lugar desta tomada (depois que ela já andou com o jogador). */
  camera(dt: number): void {
    const q = this.tomada;
    if (!q || this.acabou) return;
    const c = this.m.camera;
    const nova = q.t === 0;
    q.t += dt;
    const a = q.alvo();
    if (nova) this.olho.copy(a);
    else this.olho.lerp(a, Math.min(1, dt * 5));
    c.position.copy(q.de).lerp(this.olho, Math.min(0.3, q.avanca * q.t * 0.35));
    c.lookAt(this.olho);
    // (na tela em pé do celular a vista abre um pouco para caber a mesma cena)
    const fov = q.fov * (c.aspect < 1 ? 1.35 : 1);
    if (Math.abs(c.fov - fov) > 0.01 || c.near !== 0.08) {
      c.fov = fov;
      c.near = 0.08;
      c.updateProjectionMatrix();
    }
    c.updateMatrixWorld();
  }

  // ------------------------------------------------------------ o fim

  pula(): void {
    if (this.acabou) return;
    this.m.cinema.corta();
    this.fecha();
  }

  private fecha(): void {
    if (this.acabou) return;
    this.acabou = true;
    const { ctx, p } = this;
    this.m.motor.gain = 0;
    this.m.usaBico(null);
    this.uso.tira();
    this.tampa.removeFromParent();
    this.tampa.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    });
    this.painel.material.map!.dispose();
    this.painel.material.dispose();
    this.painel.geometry.dispose();
    this.painel.removeFromParent();
    this.m.cinema.fecha();
    p.v.preso = false;
    if (this.montado) p.v.entra();
    this.f.descansa();
    ctx.hud.toast(`${p.v.cheio > 0.985 ? 'Tanque cheio' : `+${p.litros.toFixed(1).replace('.', ',')} litros`} · ${brl(p.centavos)}`, 4);
  }
}
