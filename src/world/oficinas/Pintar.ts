import * as THREE from 'three';
import { brl } from '../../economy/Wallet';
import type { LoopSound } from '../../core/Audio';
import type { Cartela } from '../../ui/Cartela';
import type { Cinema } from '../../ui/Cinema';
import type { Fumaca } from '../../vehicles/Fumaca';
import type { Vehicle } from '../../vehicles/Vehicle';
import { sorteia } from '../comercio/util';
import { rumoDe } from '../postos/caminho';
import type { CtxServico } from '../servicos/Planta';
import type { Atendente } from './Atendente';
import { CORES, tabela } from './dados';
import { Filmadora } from './Filmadora';

type V = THREE.Vector3;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const suave = (t: number) => THREE.MathUtils.smoothstep(t, 0, 1);
const COMECO = ['Essa cor aí vai ficar o bicho!', 'Boa escolha. Se afasta um pouquinho.', 'Já misturei a tinta. Bora!'];
const FIM = ['Olha o brilho! Só não encosta ainda.', 'Ficou zero. Pode desfilar!', 'Num falei? Virou outro.'];

/** A cartela aberta (a cor muda na hora, sem pagar) e a cena do pintor passando a tinta da frente para trás. */
export class Pintar {
  private etapa: 'cartela' | 'vai' | 'pinta' | 'mostra' = 'cartela';
  private t = 0;
  /** Volta da câmera: ângulo a partir do lado da rua, e para que lado ela vai indo. */
  private giro = 0.7;
  private indo = -1;
  private solto = 0;
  private fita: Filmadora;
  private lado = 1;
  private nova = '';
  private nome = '';
  private antiga: string;
  private preco: number;
  private pistola: THREE.Group;
  private mascara: THREE.Mesh;
  private dura = 7;
  private corte = 0;
  private gota = 0;
  acabou = false;

  constructor(
    private ctx: CtxServico,
    readonly v: Vehicle,
    readonly f: Atendente,
    private m: { cartela: Cartela; cinema: Cinema; camera: THREE.PerspectiveCamera; fumaca: Fumaca; ar: LoopSound; livre: (p: V) => boolean; espera: V },
  ) {
    this.antiga = v.cor;
    this.preco = tabela(v).pintura;
    this.fita = new Filmadora(ctx, m.camera, v, f);
    this.pistola = pistola();
    this.pistola.visible = false;
    ctx.b.scene.add(this.pistola);
    this.mascara = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 7), new THREE.MeshLambertMaterial({ color: '#d9dcd6' }));
    this.mascara.scale.set(1, 0.85, 0.75);
    this.mascara.position.set(0, 0.105, 0.095);
    this.mascara.visible = false;
    f.modelo!.head.add(this.mascara);
    v.preso = true;
    // (a câmera corta para a volta no veículo: ele já aparece no canto dele)
    f.arrasta(m.espera.x, m.espera.z);
    m.cartela.abre({
      veiculo: v.name,
      preco: brl(this.preco),
      dinheiro: brl(ctx.wallet.cents),
      atual: v.cor,
      cores: CORES,
      prova: (c) => this.v.feito.pintura.tinta.value.set(c),
      pinta: (c, nome) => this.paga(c, nome),
      desiste: () => this.fecha(false),
      gira: (dx) => {
        this.giro -= dx * 0.008;
        this.solto = 2.5;
      },
    });
  }

  private paga(cor: string, nome: string): void {
    const { v, ctx, m, f } = this;
    if (!ctx.wallet.pay(this.preco)) {
      ctx.hud.toast(`${f.nome}: "Aí falta dinheiro. A tinta tá cara, visse?"`, 5);
      this.fecha(false);
      return;
    }
    // já vale: a cor nova, sem nenhum arranhão. A cena só mostra a tinta chegando.
    this.nova = cor;
    this.nome = nome;
    // (a funilaria desamassa antes de pintar)
    const antes = { dano: v.dano, risco: v.risco, batidas: v.batidas, funda: 1 };
    v.risco = 0;
    v.batidas = [];
    v.pinta(cor);
    v.visto = antes;
    v.feito.pintura.tinta.value.set(this.antiga);
    const c = new THREE.Color(cor);
    v.feito.pintura.nova.value.set(c.r, c.g, c.b, 1e4);
    const [z0, z1] = v.feito.pontas;
    this.dura = THREE.MathUtils.clamp((z1 - z0) * 1.55, 5, 12);
    // do lado que tiver mais espaço para andar
    const cabe = (s: number) => [0, 0.25, 0.5, 0.75, 1].filter((k) => m.livre(this.passagem(s, k))).length;
    this.lado = cabe(1) >= cabe(-1) ? 1 : -1;
    m.cinema.abre(() => this.pula());
    m.cinema.fala(`${f.nome}: "${sorteia(COMECO)}"`);
    this.etapa = 'vai';
    this.t = 0;
    f.vai(this.passagem(this.lado, 0));
    const fr = v.forward();
    const la = v.left().multiplyScalar(this.lado);
    this.fita.filma(() => f.pos.clone().setY(f.pos.y + 1.2), [fr.clone().add(la), fr, la, fr.clone().sub(la), fr.clone().negate()], 4, 1.1, 0.05);
    this.pistola.visible = true;
    this.mascara.visible = true;
  }

  /** Por onde ele anda ao lado do veículo: `k` de 0 (frente) a 1 (traseira). */
  private passagem(lado: number, k: number): V {
    const { v } = this;
    const [z0, z1] = v.feito.pontas;
    const p = v.position.addScaledVector(v.left(), lado * (v.spec.half[0] + 0.72)).addScaledVector(v.forward(), z1 - 0.1 + (z0 - z1 + 0.2) * k);
    return this.f.chao(p.x, p.z);
  }

  update(dt: number): void {
    if (this.acabou) return;
    const { v, f, m } = this;
    this.t += dt;
    const { t } = this;
    const { nova } = v.feito.pintura;
    const [z0, z1] = v.feito.pontas;
    if (this.etapa === 'cartela') {
      this.solto -= dt;
      if (this.solto <= 0) this.balanca(dt * 0.22);
      if (f.chegou) f.olha(rumoDe(f.pos, v.position));
      f.update(dt);
      return;
    }
    if (this.etapa === 'vai' && (f.chegou || t > 8)) {
      this.etapa = 'pinta';
      this.t = 0;
      this.filma(0);
      m.cinema.fala('');
    } else if (this.etapa === 'pinta') {
      const k = Math.min(1, t / this.dura);
      const p = this.passagem(this.lado, k);
      f.arrasta(p.x, p.z);
      f.olha(Math.atan2(-this.lado * v.left().x, -this.lado * v.left().z));
      nova.value.w = z1 + 0.3 - (z1 - z0 + 0.6) * k;
      const some = k > 0.05 ? Math.max(0, 1 - dt * 1.2) : 1;
      v.visto = { dano: v.dano, risco: (v.visto?.risco ?? 0) * some, batidas: v.visto?.batidas, funda: (v.visto?.funda ?? 1) * some };
      if (this.corte < 1 && k > 0.34) this.filma(++this.corte);
      else if (this.corte === 1 && k > 0.67) this.filma(++this.corte);
      m.ar.gain = 1;
      m.ar.pos.copy(p);
      if (k >= 1) {
        this.etapa = 'mostra';
        this.t = 0;
        m.ar.gain = 0;
        this.pronta();
        this.pistola.visible = false;
        this.giro = -0.85;
        this.indo = 1;
        f.vai(this.recuo());
        m.cinema.fala(`${f.nome}: "${sorteia(FIM)}"`);
      }
    } else if (this.etapa === 'mostra') {
      this.balanca(dt * 0.4);
      if (f.chegou) f.olha(rumoDe(f.pos, v.position));
      if (t > 4.4) return this.fecha(true);
    }
    f.update(dt, () => this.pose());
    this.jato(dt);
  }

  /** A câmera vai e volta pelo lado aberto do galpão (no fundo tem parede). */
  private balanca(quanto: number): void {
    this.giro += this.indo * quanto;
    if (Math.abs(this.giro) > 0.95) this.indo = -Math.sign(this.giro);
  }

  /** Um passo para trás, para ver como ficou. */
  private recuo(): V {
    const p = this.passagem(this.lado, 0.12).addScaledVector(this.v.left(), this.lado * 0.4);
    return this.m.livre(p) ? this.f.chao(p.x, p.z) : this.passagem(this.lado, 0.12);
  }

  private filma(n: number): void {
    const { v, f } = this;
    const fr = v.forward();
    const la = v.left().multiplyScalar(this.lado);
    const L = v.feito.pontas[1] - v.feito.pontas[0];
    if (n === 1) this.fita.filma(() => f.pos.clone().lerp(v.position, 0.32).setY(f.pos.y + 1.05), [la.clone().add(fr.clone().multiplyScalar(1.3)), la.clone().sub(fr), fr, fr.clone().negate()], 2.5, 0.7, 0.06, 46);
    else {
      const s = n ? -1 : 1;
      this.fita.filma(() => v.position.setY(v.position.y + 0.75), [fr.clone().multiplyScalar(s * 1.2).add(la), la.clone().add(fr.clone().multiplyScalar(s * 0.5)), fr.clone().multiplyScalar(s).sub(la), la.clone().sub(fr)], 2.6 + L * 0.72, 1.7, 0.05, 46);
    }
  }

  private pose(): void {
    const m = this.f.modelo!;
    if (this.etapa === 'vai') m.pega(null, [-0.24, 1.08, 0.3], 1);
    else if (this.etapa === 'pinta') {
      const s = Math.sin(this.t * 3.4);
      const k = suave(this.t / 0.4);
      m.spine.rotation.x += 0.1 - s * 0.05;
      m.spine.rotation.y += Math.sin(this.t * 1.7) * 0.12;
      m.pega([0.24, 1.0 + s * 0.05, 0.2], [-0.1 + Math.sin(this.t * 1.7) * 0.16, 1.08 + s * 0.27, 0.46], k);
    }
  }

  /** A pistola vai na mão e solta a névoa da cor nova. */
  private jato(dt: number): void {
    if (!this.pistola.visible) return;
    const g = this.f.modelo!.group;
    g.updateMatrixWorld(true);
    const p = this.f.modelo!.palma('direita');
    this.pistola.position.copy(p);
    this.pistola.rotation.set(0, g.rotation.y, 0);
    if (this.etapa !== 'pinta') return;
    this.gota -= dt;
    if (this.gota > 0) return;
    this.gota = 0.035;
    const para = v3(Math.sin(g.rotation.y), 0, Math.cos(g.rotation.y));
    const bico = p.addScaledVector(para, 0.16).setY(p.y + 0.06);
    para.multiplyScalar(1.5 + Math.random() * 0.5).add(v3((Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.5));
    this.m.fumaca.solta(bico, para, { de: 0.06, ate: 0.62, vida: 0.55 + Math.random() * 0.4, cor: this.nova, alfa: 0.3 });
  }

  camera(dt: number): void {
    if (this.acabou) return;
    if (this.etapa === 'vai' || this.etapa === 'pinta') return this.fita.camera(dt);
    // dá a volta no veículo; com a cartela aberta, ele fica do lado livre da tela
    const { v } = this;
    const c = this.m.camera;
    const [z0, z1] = v.feito.pontas;
    const em = c.aspect < 0.8;
    const L = Math.max(2.4, z1 - z0);
    const cartela = this.etapa === 'cartela';
    const alvo = v.position.addScaledVector(v.forward(), (z0 + z1) / 2);
    alvo.y += Math.min(1.5, v.spec.half[1]) * 0.85;
    const d = (1.7 + L * 0.93) * (em ? 1.7 : cartela ? 1.18 : 1);
    // (0 = olhando da rua para dentro)
    const de = v3(Math.cos(this.giro), (0.55 + L * 0.13) / d, Math.sin(this.giro)).normalize();
    const { physics } = this.ctx.b;
    const bate = physics.world.castRay(new physics.R.Ray(alvo, de), d + 0.3, false, physics.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, (q) => q.isEnabled() && q.handle !== v.collider.handle);
    // com parede no caminho, chega mais perto e abre a vista
    const livre = Math.min(d, bate ? Math.max(1.2, bate.timeOfImpact - 0.3) : d);
    c.position.copy(alvo).addScaledVector(de, livre);
    c.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(21)) * Math.min(1.9, d / livre)));
    c.near = 0.08;
    c.lookAt(alvo);
    if (cartela) {
      // (gira só um pouco a mira: o veículo sai de trás da cartela)
      if (em) c.rotateX(-0.17);
      else c.rotateY(-0.19);
    }
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
  }

  /** O que precisa ficar invisível para a volta da câmera não passar por dentro. */
  pula(): void {
    if (this.acabou) return;
    if (this.etapa === 'cartela') return this.m.cartela.desiste();
    this.m.cinema.corta();
    this.fecha(true);
  }

  private pronta(): void {
    const { v } = this;
    v.feito.pintura.nova.value.w = 1e4;
    v.visto = null;
    v.pinta(v.cor);
  }

  private fecha(pintou: boolean): void {
    if (this.acabou) return;
    this.acabou = true;
    const { v, f, m, ctx } = this;
    if (m.cartela.aberta) m.cartela.desiste();
    this.pronta();
    m.ar.gain = 0;
    v.preso = false;
    this.pistola.removeFromParent();
    this.mascara.removeFromParent();
    this.mascara.geometry.dispose();
    (this.mascara.material as THREE.Material).dispose();
    this.pistola.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    });
    f.descansa();
    if (!pintou) return;
    m.cinema.fecha();
    ctx.clock.advance(90);
    ctx.hud.toast(`${v.name}: ${this.nome} · ${brl(this.preco)} · 1 hora e meia`, 6);
  }
}

function pistola(): THREE.Group {
  const g = new THREE.Group();
  const aco = new THREE.MeshLambertMaterial({ color: '#c3c8cb' });
  const corpo = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.045, 0.15), aco);
  corpo.position.set(0, 0.06, 0.07);
  const cabo = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.11, 0.032), new THREE.MeshLambertMaterial({ color: '#26282a' }));
  const copo = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.032, 0.085, 10), new THREE.MeshLambertMaterial({ color: '#d8dcde' }));
  copo.position.set(0, 0.125, 0.08);
  g.add(corpo, cabo, copo);
  return g;
}
