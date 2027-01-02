import { vibra } from '../../core/Vibra';
import * as THREE from 'three';
import { inteiro, num, type Dados } from '../../core/Salvo';
import type { Input } from '../../core/Input';
import type { ThirdPersonCamera } from '../../player/ThirdPersonCamera';
import { VISUAIS } from '../../world/moradores/rotina';
import { ocupado } from '../../world/comercio/util';
import type { Crime } from '../Crime';
import { ARMA, BOCA, GRANADA, LONGE_DELES, ORDEM, PM, SENSIVEIS, VIDA, type NomeArma } from './dados';
import { Efeitos } from './Efeitos';
import { FALA_DO_ASSALTO, Gente, type NaMao } from './Gente';
import { ArmaFeita, MEDIDA } from './modelos';
import { empunha, novaPosse } from './pose';
import { Soco } from './Soco';
import { TelaDaArma } from './Tela';
import { Vendedor } from './Vendedor';
import { Vida } from './Vida';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { clamp } = THREE.MathUtils;

/** Um corpo (ou uma latinha) que a bala pode acertar. */
export interface Corpo {
  x: number;
  y: number;
  z: number;
  alto: number;
  raio: number;
  /** `mao`: foi soco, e não tiro. */
  leva(dano: number, de: THREE.Vector3, ponto: THREE.Vector3, mao?: boolean): void;
  /** Não é gente: sem gotas. */
  coisa?: boolean;
}
interface Voando {
  nome: 'fumaca' | 'granada';
  p: THREE.Vector3;
  v: THREE.Vector3;
  t: number;
  a: ArmaFeita;
  para: boolean;
  quicou: number;
}
interface Nuvem {
  p: THREE.Vector3;
  t: number;
  sai: number;
}

/** As armas de quem joga: ter, sacar, mirar, atirar, trocar o pente e jogar granada, e o que cada tiro acerta. */
export class Arsenal {
  /** As que tem: tiros no pente e munição guardada. */
  readonly tem = new Map<NomeArma, { pente: number; guarda: number }>();
  atual: NomeArma | null = null;
  /** Está na mão? */
  sacada = false;
  /** Alvos que acertou na vida (abre as armas melhores com o vendedor). */
  acertos = 0;
  /** Já leu como se atira, e já fez o treino das latinhas. */
  leu = false;
  treinou = false;
  mirando = false;
  /** Vendo pela luneta: o corpo não é desenhado. */
  luneta = false;
  /** Quanto a luneta aproxima além do normal (a missão do tiro de longe). */
  aumento = 1;
  /** Tremida da câmera (explosão perto). */
  tremor = 0;
  readonly vida: Vida;
  readonly gente: Gente;
  readonly efeitos: Efeitos;
  readonly tela: TelaDaArma;
  readonly vendedor: Vendedor;
  readonly soco: Soco;
  /** Outros alvos (as latinhas do treino). */
  readonly extras: Corpo[] = [];
  /** Quem mais pode ser acertado (gente das facções), e quem quer saber que um policial caiu. */
  outros: (() => Corpo[]) | null = null;
  aoCair: (() => void) | null = null;
  /** Há quanto tempo atirou (s). */
  desdeOTiro = 99;
  private a: ArmaFeita | null = null;
  private posse = novaPosse();
  private entre = 0;
  private troca = -1;
  private ferrolho = -1;
  private jogando = -1;
  private solta = false;
  private sons = 0;
  private abre = 0;
  private mirouNoToque = false;
  private seguraMira = 0;
  private avisou = 0;
  private noAr: Voando[] = [];
  readonly nuvens: Nuvem[] = [];
  private fov: number;
  private escondida = false;

  constructor(
    readonly c: Crime,
    private cam: ThirdPersonCamera,
    private input: Input,
  ) {
    const { ctx, m } = c;
    this.fov = m.camera.fov;
    this.efeitos = new Efeitos(ctx.b.scene, m.celular);
    this.vida = new Vida(ctx);
    this.gente = new Gente(c);
    this.tela = new TelaDaArma(m.celular, {
      escolhe: (n) => (n ? this.saca(n) : this.guardaNaCintura()),
      tem: () => ORDEM.filter((n) => this.tem.has(n)).map((n) => ({ n, ...this.tem.get(n)! })),
      mira: () => (this.mirouNoToque = !this.mirouNoToque),
      troca: () => this.trocaPente(),
    }, input);
    this.vendedor = new Vendedor(this);
    this.soco = new Soco(this);
    ctx.player.porCima = (dt) => this.noCorpo(dt);
  }

  // ------------------------------------------------------------ ter e sacar

  ganha(n: NomeArma, municao: number): void {
    const q = ARMA[n];
    const t = this.tem.get(n);
    if (!t) {
      const pente = q.jeito === 'joga' ? Math.min(1, municao) : Math.min(q.pente, municao);
      this.tem.set(n, { pente, guarda: Math.min(q.guarda, municao - pente) });
      this.atual ??= n;
    } else {
      t.guarda = Math.min(q.guarda, t.guarda + municao);
      if (q.jeito === 'joga' && !t.pente && t.guarda) [t.pente, t.guarda] = [1, t.guarda - 1];
    }
  }
  /** Arma que não é de quem joga (a do treino e a de serviço): o que havia antes volta na devolução. */
  private emprestada: { n: NomeArma; antes: { pente: number; guarda: number } | null; atual: NomeArma | null } | null = null;
  empresta(n: NomeArma, guarda: number): void {
    this.semEmprestada();
    this.emprestada = { n, antes: this.tem.get(n) ?? null, atual: this.atual };
    this.tem.set(n, { pente: ARMA[n].pente, guarda });
    this.atual = n;
  }
  semEmprestada(): void {
    const e = this.emprestada;
    if (!e) return;
    if (this.sacada && this.atual === e.n) this.guardaNaCintura();
    this.emprestada = null;
    if (e.antes) this.tem.set(e.n, e.antes);
    else this.tem.delete(e.n);
    this.atual = e.atual && this.tem.has(e.atual) ? e.atual : ([...this.tem.keys()][0] ?? null);
  }
  balas(n: NomeArma): number {
    const t = this.tem.get(n);
    return t ? t.pente + t.guarda : 0;
  }

  /** Por que não dá para sacar aqui (vazio = dá). */
  get naoDa(): string {
    const { ctx, m } = this.c;
    const { player } = ctx;
    if (this.c.preso || this.c.filmando || this.vida.caiu) return ' ';
    if (m.interiores.dentro && !this.c.loja.deixa(m.interiores.dentro)) return 'Aqui dentro não dá pra sacar arma. Ela continua com você.';
    // (a tela ainda está escura: é só um instante)
    if (ocupado()) return ' ';
    if (m.ocupado()) return 'Trabalhando, a arma fica guardada.';
    if (player.anchor || player.flying) return ' ';
    if (player.montaria) return 'Montado não dá pra sacar arma.';
    if (player.carregando) return 'Com as mãos ocupadas não dá.';
    if (m.interiores.dentro) return '';
    const festa = ctx.noite?.semArma;
    if (festa) return festa;
    const s = this.sensivel();
    return s ? `Perto d${/^(Escola|Igreja|Delegacia|Capela)/.test(s) ? 'a' : 'e'} ${s} não se puxa arma. Ela continua com você.` : '';
  }
  private sensivel(): string {
    const p = this.c.ctx.player.position;
    return this.c.m.servicos.find((s) => SENSIVEIS.has(s.tipo) && Math.hypot(s.x - p.x, s.z - p.z) < LONGE_DELES)?.nome ?? '';
  }

  saca(n: NomeArma | null = this.atual): boolean {
    if (!n || !this.tem.has(n)) return false;
    const nao = this.naoDa;
    if (nao) {
      if (nao !== ' ') this.c.ctx.hud.toast(nao, 3.5);
      else if (ocupado()) this.jaVai = n;
      return false;
    }
    if (this.sacada && this.atual === n) return true;
    this.larga();
    this.soco.larga();
    this.atual = n;
    this.sacada = true;
    this.a = new ArmaFeita(n, false);
    this.posse = novaPosse();
    this.posse.saca = 0;
    this.entre = 0.32;
    this.c.ctx.audio.arma('saca', this.c.ctx.player.position);
    // apontar arma na frente da polícia já é motivo
    return true;
  }
  /** Pediu a arma com a tela ainda escura (acabou de entrar na loja): ela sai assim que der. */
  private jaVai: NomeArma | null = null;
  /** Tira a arma da mão (sem barulho nem animação). */
  private larga(): void {
    this.a?.descarta();
    this.a = null;
    this.sacada = this.mirando = this.luneta = this.mirouNoToque = false;
    this.troca = this.ferrolho = this.jogando = -1;
    this.c.ctx.player.apontando = false;
  }
  guardaNaCintura(): void {
    if (!this.sacada) return;
    this.larga();
    this.c.ctx.audio.arma('guarda', this.c.ctx.player.position);
  }

  trocaPente(): void {
    const n = this.atual;
    const t = n && this.tem.get(n);
    if (!this.sacada || !n || !t || this.troca >= 0 || ARMA[n].jeito === 'joga' || t.pente >= ARMA[n].pente) return;
    if (!t.guarda) return this.c.ctx.hud.toast('Acabou a munição. O Catraca vende mais.', 2.5);
    this.troca = this.sons = 0;
  }

  // ------------------------------------------------------------ cada quadro

  /** O teclado, o mouse e os botões (`livre` = nenhum painel aberto). `r` = o R não tem outra coisa para fazer. */
  comanda(livre: boolean, r: boolean): void {
    if (!livre) return;
    const { input } = this;
    if (input.justPressed('Tab')) this.tela.lista.troca();
    if (input.justPressed('Digit0')) this.guardaNaCintura();
    // (o primeiro clique só prende o mouse; com o ponto da mira na tela, o clique usa as coisas)
    if (!this.sacada && (input.justPressed('Tiro') || input.justPressed('KeyX') || (input.pointerLocked && !this.miraDeUsar && input.justPressed('Mouse0')))) this.soco.da();
    ORDEM.forEach((n, i) => {
      if (!input.justPressed(`Digit${i + 1}`)) return;
      if (!this.tem.has(n)) return;
      if (this.sacada && this.atual === n) this.guardaNaCintura();
      else this.saca(n);
    });
    if (input.justPressed('KeyF')) {
      if (this.sacada) this.guardaNaCintura();
      else this.saca();
    }
    if (r && input.justPressed('KeyR')) this.trocaPente();
  }

  /** O ponto de usar as coisas está na tela? (o clique é dele) */
  miraDeUsar = false;

  /** O que é da arma neste quadro. `livre`: andando a pé, sem painel. */
  update(dt: number, livre: boolean): void {
    const { player, hud, audio } = this.c.ctx;
    const { input } = this;
    const cel = this.c.m.celular;
    this.desdeOTiro += dt;
    this.efeitos.update(dt);
    this.efeitos.olha(this.c.m.camera.position);
    this.tremor = Math.max(0, this.tremor - dt * 1.6);
    this.gente.update(dt);
    this.voa(dt);
    this.nuvem(dt);
    this.vida.update(dt, this.sacada || this.c.nivel > 2);
    this.vendedor.update(dt);
    if (this.jaVai && !ocupado()) {
      const q = this.jaVai;
      this.jaVai = null;
      if (livre && !this.sacada) this.saca(q);
    }
    if (this.sacada) {
      const nao = this.naoDa;
      if (nao && !(nao === ' ' && player.anchor && !this.c.m.garage.driving && !this.c.filmando)) {
        this.larga();
        if (nao !== ' ') hud.toast(nao, 3.5);
      }
    }
    // (um tranco ou um empurrão: a arma some da mão só enquanto ele dura)
    this.escondida = !!player.anchor;
    const n = this.atual;
    const q = n && ARMA[n];
    const t = n && this.tem.get(n);
    if (!this.sacada || !this.a || !q || !t || !n) {
      this.lente(dt, 1);
      this.soco.update(dt);
      const { interiores, ocupado: ocupa } = this.c.m;
      const some = ocupa() || !!this.c.preso || (!!interiores.dentro && !this.c.loja.deixa(interiores.dentro));
      this.tela.mostra(some ? null : { arma: null, sacada: false, pente: 0, guarda: 0, mira: false, abre: 0, luneta: false, trocando: false, soco: this.soco.pode });
      return;
    }
    this.a.raiz.visible = !this.escondida;
    const p = this.posse;
    p.saca = Math.min(1, p.saca + dt / 0.34);
    this.entre -= dt;
    this.seguraMira -= dt;
    p.coice = Math.max(0, p.coice - dt * (q.jeito === 'longa' && q.entre > 1 ? 3 : 9));
    p.aperta = Math.max(0, p.aperta - dt * 9);

    const gatilho = livre && !this.escondida && (input.isDown('Mouse0') || input.isDown('Tiro'));
    const quer = livre && !this.escondida && (input.isDown('Mouse2') || this.mirouNoToque) && !player.running;
    this.mirando = quer && this.troca < 0;
    if (q.jeito === 'joga') this.comGranada(gatilho, dt);
    else {
      const novo = livre && (input.justPressed('Mouse0') || input.justPressed('Tiro'));
      if (gatilho || novo) this.seguraMira = 1.1;
      if (this.troca < 0 && this.ferrolho < 0 && p.saca >= 1 && (q.rajada ? gatilho || novo : novo) && p.mira > 0.72) {
        // (muito rápido para um quadro: dispara o que couber)
        for (let k = 0; k < 3 && this.entre <= 0; k++) {
          if (!t.pente) {
            if (novo || this.entre < -0.4) audio.arma('vazio', player.position);
            this.entre = 0.3;
            if (t.guarda) this.trocaPente();
            break;
          }
          this.dispara(n);
          this.entre += this.entre < -dt ? -this.entre + q.entre : q.entre;
          if (!q.rajada) break;
        }
      } else if (novo && p.mira <= 0.72) this.quis = 0.4;
      if ((this.quis -= dt) > 0 && p.mira > 0.72 && this.entre <= 0 && this.troca < 0 && this.ferrolho < 0 && t.pente) {
        this.quis = 0;
        this.dispara(n);
        this.entre = q.entre;
      }
      if (!t.pente && t.guarda && this.troca < 0 && this.ferrolho < 0 && this.entre < -0.25) this.trocaPente();
    }
    this.andaTroca(dt, n);

    const aponta = !this.escondida && (this.mirando || this.seguraMira > 0 || this.jogando >= 0) && this.troca < 0;
    p.mira += ((aponta ? 1 : 0) - p.mira) * Math.min(1, dt * (aponta ? 15 : 6));
    if (aponta && p.mira > 0.97) p.mira = 1;
    player.apontando = !this.escondida && (aponta || this.troca >= 0) && !player.anchor;
    p.alto = this.cam.pitch;
    p.troca = this.troca;
    p.ferrolho = this.ferrolho;
    p.joga = this.jogando;
    const veloz = Math.min(1, player.speed / 4);
    this.abre = Math.max(0, this.abre - dt * 3.2);
    this.luneta = n === 'precisao' && this.mirando && p.mira > 0.9 && this.ferrolho < 0;
    this.lente(dt, this.mirando ? q.zoom : aponta ? 1.06 : 1);
    this.tela.mostra({ arma: n, sacada: true, pente: t.pente, guarda: t.guarda, mira: this.mirando, abre: this.espalha(q.abre, q.solto, veloz), luneta: this.luneta, trocando: this.troca >= 0, soco: false });
    void cel;
  }
  private quis = 0;
  private espalha(abre: number, solto: number, veloz: number): number {
    return abre + (this.mirando ? veloz * solto * 0.35 : solto * (0.55 + 0.6 * veloz)) + this.abre * 0.02;
  }

  /** Aproxima a vista, e a deixa girar mais devagar com a luneta. */
  private lente(dt: number, zoom: number): void {
    const { camera } = this.c.m;
    if (this.c.filmando) return;
    const alvo = this.fov / (this.luneta ? zoom * this.aumento : zoom < 3 ? zoom : 1.4);
    this.cam.sens = this.luneta ? 0.28 / this.aumento : zoom > 1.1 ? 0.62 : 1;
    if (Math.abs(camera.fov - alvo) < 0.02) return;
    if (zoom === 1 && !this.mexeu) return;
    this.mexeu = zoom !== 1;
    camera.fov = this.luneta ? alvo : camera.fov + (alvo - camera.fov) * Math.min(1, dt * 12);
    if (Math.abs(camera.fov - alvo) < 0.05) camera.fov = alvo;
    else this.mexeu = true;
    camera.updateProjectionMatrix();
  }
  private mexeu = false;
  /** Até onde a câmera chega perto (nulo = como estava). */
  get distancia(): number | null {
    if (!this.sacada || this.escondida) return null;
    return this.luneta ? 0.25 : this.mirando ? 1.9 : 3.1;
  }

  private andaTroca(dt: number, n: NomeArma): void {
    const { audio, player } = this.c.ctx;
    const q = ARMA[n];
    if (this.troca >= 0) {
      this.troca += dt / q.troca;
      const passos: [number, 'penteSai' | 'penteEntra' | 'ferrolho'][] = [[0.16, 'penteSai'], [0.63, 'penteEntra'], [0.78, 'ferrolho']];
      while (this.sons < 3 && this.troca > passos[this.sons][0]) audio.arma(passos[this.sons++][1], player.position);
      if (this.troca >= 1) {
        const t = this.tem.get(n)!;
        const c = Math.min(q.pente - t.pente, t.guarda);
        t.pente += c;
        t.guarda -= c;
        this.troca = -1;
        this.entre = 0.05;
      }
    }
    if (this.ferrolho >= 0) {
      const antes = this.ferrolho;
      this.ferrolho += dt / 1.15;
      if (antes < 0.3 && this.ferrolho >= 0.3) {
        audio.arma('ferrolho', player.position);
        this.cospe(n);
      }
      if (this.ferrolho >= 1) this.ferrolho = -1;
    }
  }

  /** Depois da pose de andar: a arma vai para as mãos. */
  private noCorpo(dt: number): void {
    void dt;
    if (this.a && this.sacada && !this.escondida) empunha(this.c.ctx.player.look, this.a, this.posse);
    else if (!this.sacada) this.soco.noCorpo(this.c.ctx.player.look, this.c.ctx.player.speed);
  }

  // ------------------------------------------------------------ o tiro

  private ponta(n: NomeArma, onde: readonly [number, number, number]): THREE.Vector3 {
    this.a!.raiz.updateWorldMatrix(true, false);
    void n;
    return this.a!.raiz.localToWorld(V(...onde));
  }
  /** A cápsula sai pela janela, para a direita. */
  private cospe(n: NomeArma): void {
    if (this.luneta) return;
    const { player } = this.c.ctx;
    const f = player.facing;
    const v = V(-Math.cos(f), 0, Math.sin(f)).multiplyScalar(1.3 + Math.random() * 0.8);
    v.y = 1.6 + Math.random() * 0.8;
    this.efeitos.capsula(this.ponta(n, MEDIDA[n].janela), v, player.feet().y);
  }

  private dispara(n: NomeArma): void {
    const { ctx, m } = this.c;
    const { player, audio } = ctx;
    const q = ARMA[n];
    const t = this.tem.get(n)!;
    t.pente--;
    const luneta = this.luneta;
    const de = m.camera.position.clone();
    const d = m.camera.getWorldDirection(V());
    const abre = this.espalha(q.abre, q.solto, Math.min(1, player.speed / 4));
    const giro = Math.random() * 6.283;
    const r = Math.sqrt(Math.random()) * abre;
    const lado = V(-d.z, 0, d.x).normalize();
    const cima = lado.clone().cross(d);
    d.addScaledVector(lado, Math.cos(giro) * r).addScaledVector(cima, Math.sin(giro) * r).normalize();

    player.look.group.updateWorldMatrix(true, true);
    const boca = luneta ? de.clone().add(V(0, -0.12, 0)).addScaledVector(d, 0.6) : this.ponta(n, MEDIDA[n].boca);
    const peito = player.feet().setY(player.feet().y + 1.38);
    const { ponto, normal, corpo, ferro, fixo } = this.raio(de, d, q.alcance, peito, m.celular && !luneta ? 0.16 : 0.03);
    audio.tiro(n as 'pistola', player.position);
    vibra(n === 'fuzil' || n === 'precisao' ? 0.8 : 0.5, 45);
    if (!luneta) this.efeitos.clarao(boca, d, n === 'fuzil' || n === 'precisao' ? 1.35 : n === 'pistola' ? 1 : 0.85);
    this.efeitos.risco(boca, ponto);
    if (n === 'precisao') this.ferrolho = 0;
    else this.cospe(n);
    if (corpo) {
      const longe = peito.distanceTo(ponto);
      const cabeca = !corpo.coisa && ponto.y > corpo.y + corpo.alto * 0.86;
      if (!corpo.coisa) {
        this.efeitos.gotas(ponto, d);
        audio.arma('corpo', ponto);
      }
      corpo.leva(q.dano * (1 - 0.45 * clamp(longe / q.alcance, 0, 1)) * (cabeca ? 2.2 : 1), peito, ponto);
      this.tela.acertou(cabeca);
    } else if (normal) {
      this.efeitos.bate(ponto, normal, ferro, fixo && !ferro);
      audio.arma(ferro ? 'lataria' : 'parede', ponto);
      if (ferro) this.naLataria(ponto, q.dano / 100);
    }
    // o cano sobe
    const k = this.mirando ? 0.75 : 1;
    this.cam.pitch += q.coice * k * (0.8 + Math.random() * 0.4);
    this.cam.yaw += q.coice * k * (Math.random() - 0.5) * 0.9;
    this.posse.coice = 1;
    this.posse.aperta = 1;
    this.abre = Math.min(1, this.abre + q.coice * 14);
    this.seguraMira = 1.1;
    this.fezBarulho(peito);
  }

  /** O que a linha acerta primeiro: gente, parede, carro ou nada. */
  private raio(de: THREE.Vector3, d: THREE.Vector3, ate: number, peito: THREE.Vector3, folga: number): { ponto: THREE.Vector3; normal: THREE.Vector3 | null; corpo: Corpo | null; ferro: boolean; fixo: boolean } {
    const P = this.c.ctx.b.physics;
    const { collider } = this.c.ctx.player;
    const bate = (o: THREE.Vector3, dir: THREE.Vector3, max: number) => P.world.castRayAndGetNormal(new P.R.Ray(o, dir), max, true, P.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, collider, undefined, (c) => c.isEnabled());
    // (o que está entre a câmera e quem joga não conta)
    const t0 = Math.max(0, peito.clone().sub(de).dot(d) + 0.1);
    const ini = de.clone().addScaledVector(d, t0);
    let h = bate(ini, d, ate);
    let livre = h ? h.timeOfImpact : ate;
    const corpo = this.quem(ini, d, livre, folga);
    if (corpo) livre = corpo.t;
    let ponto = ini.clone().addScaledVector(d, livre);
    let acertou = corpo?.c ?? null;
    // uma parede entre o cano e o alvo segura a bala
    const reto = ponto.clone().sub(peito);
    const l = reto.length();
    reto.divideScalar(l || 1);
    const antes = l > 0.8 ? bate(peito, reto, l - 0.35) : null;
    if (antes) {
      h = antes;
      ponto = peito.clone().addScaledVector(reto, antes.timeOfImpact);
      const no = this.quem(peito, reto, antes.timeOfImpact, folga);
      acertou = no?.c ?? null;
      if (no) ponto = peito.clone().addScaledVector(reto, no.t);
    } else if (acertou) h = null;
    const fixo = !!h && (!h.collider.parent() || h.collider.parent()!.isFixed());
    return { ponto, normal: h ? V(h.normal.x, h.normal.y, h.normal.z) : null, corpo: acertou, ferro: !!h && (!fixo || this.carroEm(ponto) !== null), fixo };
  }

  private quem(o: THREE.Vector3, d: THREE.Vector3, ate: number, folga: number): { c: Corpo; t: number } | null {
    let melhor: { c: Corpo; t: number } | null = null;
    const h2 = d.x * d.x + d.z * d.z;
    if (h2 < 1e-6) return null;
    for (const c of this.corpos()) {
      const t = ((c.x - o.x) * d.x + (c.z - o.z) * d.z) / h2;
      if (t < 0 || t > ate + 0.35 || (melhor && t >= melhor.t)) continue;
      const y = o.y + d.y * t;
      const f = c.coisa ? folga * 0.35 : folga;
      if (y < c.y - f || y > c.y + c.alto + f) continue;
      if (Math.hypot(o.x + d.x * t - c.x, o.z + d.z * t - c.z) > c.raio + f) continue;
      melhor = { c, t: Math.max(0.1, t - c.raio * 0.6) };
    }
    return melhor;
  }

  /** Todo mundo que pode ser acertado agora. (Quem está de farda da escola nunca é alvo.) */
  corpos(): Corpo[] {
    const { c } = this;
    const l: Corpo[] = [...this.extras, ...(this.outros?.() ?? [])];
    const { policia, roubo, m } = c;
    for (const o of policia.oficiais) l.push({ x: o.q.x, y: o.q.y, z: o.q.z, alto: 1.78, raio: 0.29, leva: (n, de, _p, mao) => this.noPolicial(o, n, de, false, mao) });
    for (const e of this.gente.lista) if (e.como !== 'caido') l.push({ x: e.q.x, y: e.q.y, z: e.q.z, alto: 1.76, raio: 0.29, leva: (n, de, _p, mao) => {
      const armado = e.como === 'atira';
      const caiu = e.leva(n, de, mao);
      if (mao) return;
      if (armado) this.acertos++;
      else if (caiu) c.fez('baleou', e.q.pos, 1);
    } });
    for (const v of roubo.vitimas) if (v.pronta) l.push({ x: v.q.x, y: v.q.y, z: v.q.z, alto: 1.76, raio: 0.29, leva: (n, de, _p, mao) => {
      const e = this.gente.recebe(roubo.entrega(v), 'foge');
      e.leva(n, de, mao);
      this.atacou(e.q.pos, mao);
    } });
    for (const p of m.moradores?.lista ?? []) {
      if (VISUAIS[p.visual].quem === 'escola') continue;
      l.push({ x: p.x, y: p.y, z: p.z, alto: p.modo === 'sentado' ? 1.3 : 1.74, raio: 0.27, leva: (n, de, _p, mao) => {
        const e = this.gente.da(VISUAIS[p.visual], p.x, p.z, p.rumo, 'assalto');
        m.moradores!.leva(p);
        e.leva(n, de, mao);
        this.atacou(e.q.pos, mao);
      } });
    }
    return l;
  }
  /** Machucou alguém que não tinha nada com isso: o povo vê e chama a polícia. */
  private atacou(p: THREE.Vector3, mao?: boolean): void {
    if (mao) this.c.fez('agressao', p, 0.35);
    else this.c.fez('baleou', p, 1);
  }
  /** `aliado`: quem atirou foi alguém do lado de quem joga. */
  noPolicial(o: Crime['policia']['oficiais'][number], n: number, de: THREE.Vector3, aliado = false, mao = false): void {
    const { c } = this;
    o.vida -= n;
    if (!aliado && !mao) this.acertos++;
    if (!aliado) c.sobe(Math.max(mao ? 2 : 3, c.nivel), o.q.pos);
    if (o.vida > 0) {
      o.q.a.faz('leva');
      o.tonto = 0.55;
      return;
    }
    const q = c.policia.perde(o);
    this.gente.recebe(q, 'foge').cai(de);
    this.aoCair?.();
    if (aliado) return;
    c.fama(-3);
    c.sobe(Math.min(5, c.nivel + 1), q.pos);
  }

  /** Que carro está neste ponto? */
  private carroEm(p: THREE.Vector3): { bate(n: number): void } | null {
    const { garage, transito } = this.c.m;
    const dentro = (x: number, z: number, rumo: number, hx: number, hz: number) => {
      const [dx, dz] = [p.x - x, p.z - z];
      const [s, c] = [Math.sin(rumo), Math.cos(rumo)];
      return Math.abs(dx * c - dz * s) < hx + 0.25 && Math.abs(dx * s + dz * c) < hz + 0.25;
    };
    for (const v of this.c.policia.viaturas) if (dentro(v.x, v.z, v.rumo, 0.9, 2.2)) return { bate: (n) => v.leva(n) };
    for (const v of garage.list) if (v.caixas().some((q) => dentro(q.x, q.z, q.rumo, q.hx, q.hz))) return { bate: (n) => v.estraga(n * 0.22, n * 0.1) };
    for (const c of transito.cars) {
      const g = c.group.position;
      if (Math.abs(g.x - p.x) < 9 && Math.abs(g.z - p.z) < 9 && dentro(g.x, g.z, c.rumo, c.meia, c.raio)) return { bate: () => undefined };
    }
    return null;
  }
  private naLataria(p: THREE.Vector3, n: number): void {
    this.carroEm(p)?.bate(n);
  }

  /** Tiro no meio da rua: o povo corre e alguém chama a polícia. No treino do morro, ninguém liga. */
  private fezBarulho(p: THREE.Vector3): void {
    this.desdeOTiro = 0;
    const { c } = this;
    c.policia.ouviu = 10;
    if (c.m.interiores.dentro || c.loja.dentro) return c.loja.ouviuTiro();
    if (Math.hypot(p.x - BOCA.x, p.z - BOCA.z) < 26 && !c.nivel) return;
    if (performance.now() - this.avisou < 3500) return;
    this.avisou = performance.now();
    c.fez('tiro', p, 1);
  }

  // ------------------------------------------------------------ quem atira em quem joga

  /** Alguém atira: mostra o tiro e vê se acertou (`chance` de 0 a 1, parado e de perto). */
  atiraEm(q: NaMao, dano: number, chance: number, carro: boolean): void {
    const { player, audio, b } = this.c.ctx;
    const boca = q.boca;
    const meio = player.position.clone().add(V(0, 0.25, 0));
    const longe = boca.distanceTo(meio);
    const v = player.speed;
    const k = chance * (v > 3.5 ? PM.mira[2] / PM.mira[0] : v > 0.5 ? PM.mira[1] / PM.mira[0] : 1) * clamp(1.25 - longe / (PM.ve * 1.15), 0.12, 1) * (carro ? 0.4 : 1);
    const acerta = Math.random() < k;
    const alvo = acerta ? meio : meio.clone().add(V((Math.random() - 0.5) * 2, (Math.random() - 0.3) * 1.4, (Math.random() - 0.5) * 2));
    const d = alvo.clone().sub(boca).normalize();
    q.posse.coice = 1;
    audio.tiro(q.nome as 'pistola', boca);
    this.efeitos.clarao(boca, d, 1);
    const P = b.physics;
    const h = P.world.castRayAndGetNormal(new P.R.Ray(boca, d), 60, true, P.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, player.collider, undefined, (c) => c.isEnabled() && (!carro || !c.parent() || c.parent()!.isFixed()));
    const ate = h ? h.timeOfImpact : 60;
    if (acerta && ate > longe - 0.6) {
      this.efeitos.risco(boca, meio);
      if (!carro || Math.random() < 0.7) this.fere(dano, boca);
      if (!carro) this.efeitos.gotas(meio, d);
      else this.c.m.garage.driving?.estraga(0.02, 0.02);
      return;
    }
    const fim = boca.clone().addScaledVector(d, ate);
    this.efeitos.risco(boca, fim);
    if (h) this.efeitos.bate(fim, V(h.normal.x, h.normal.y, h.normal.z), false, true);
    audio.arma('zune', meio);
  }

  /** Alguém atira em outra pessoa que não é quem joga. */
  atiraNo(q: NaMao, alvo: Corpo, dano: number, chance: number): void {
    const { audio, b } = this.c.ctx;
    const boca = q.boca;
    const meio = V(alvo.x, alvo.y + alvo.alto * 0.66, alvo.z);
    const longe = boca.distanceTo(meio);
    const acerta = Math.random() < chance * clamp(1.25 - longe / 40, 0.2, 1);
    const mira = acerta ? meio : meio.clone().add(V((Math.random() - 0.5) * 2, (Math.random() - 0.3) * 1.4, (Math.random() - 0.5) * 2));
    const d = mira.clone().sub(boca).normalize();
    q.posse.coice = 1;
    audio.tiro(q.nome as 'pistola', boca);
    this.efeitos.clarao(boca, d, 1);
    const P = b.physics;
    const h = P.world.castRayAndGetNormal(new P.R.Ray(boca, d), 60, true, P.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, (c) => c.isEnabled() && (!c.parent() || c.parent()!.isFixed()));
    const ate = h ? h.timeOfImpact : 60;
    if (acerta && ate > longe - 0.6) {
      this.efeitos.risco(boca, meio);
      this.efeitos.gotas(meio, d);
      return alvo.leva(dano, boca, meio);
    }
    const fim = boca.clone().addScaledVector(d, ate);
    this.efeitos.risco(boca, fim);
    if (h) this.efeitos.bate(fim, V(h.normal.x, h.normal.y, h.normal.z), false, true);
  }

  /** Quem joga perde vida. */
  fere(n: number, de: THREE.Vector3 | null): void {
    const { player, audio } = this.c.ctx;
    if (this.vida.caiu || this.c.filmando || this.c.preso) return;
    let lado: number | null = null;
    if (de) lado = Math.atan2(Math.sin(this.cam.yaw + Math.PI - Math.atan2(de.x - player.position.x, de.z - player.position.z)), Math.cos(this.cam.yaw + Math.PI - Math.atan2(de.x - player.position.x, de.z - player.position.z)));
    audio.arma('corpo', player.position);
    this.tremor = Math.min(1, this.tremor + 0.12);
    vibra(0.7, 110);
    if (this.vida.leva(n, lado)) this.c.lascou(de);
  }

  // ------------------------------------------------------------ granadas

  private comGranada(gatilho: boolean, dt: number): void {
    const { audio, player } = this.c.ctx;
    const n = this.atual as 'fumaca' | 'granada';
    const t = this.tem.get(n)!;
    if (this.jogando < 0) {
      if (gatilho && t.pente && this.entre <= 0 && this.posse.saca >= 1) {
        // puxa o pino e segura; solta ao largar o botão
        if (!this.solta) audio.arma('pino', player.position);
        this.solta = true;
        this.seguraMira = 0.2;
        this.a!.mexe(0, 0, 0, 1);
      } else if (this.solta) {
        this.solta = false;
        if (this.entre <= 0) this.jogando = 0;
      }
      if (this.solta) this.seguraMira = 0.3;
      return;
    }
    const antes = this.jogando;
    this.jogando += dt / 0.55;
    if (antes < 0.46 && this.jogando >= 0.46) this.arremessa(n);
    if (this.jogando >= 1) {
      this.jogando = -1;
      this.entre = 0.5;
      if (t.guarda) [t.pente, t.guarda, this.posse.saca] = [1, t.guarda - 1, 0];
      else {
        this.tem.delete(n);
        const outra = ORDEM.find((q) => this.tem.has(q)) ?? null;
        this.larga();
        this.atual = outra;
        if (outra) this.saca(outra);
        return;
      }
      this.a!.raiz.visible = true;
    }
    if (this.jogando >= 0.46) this.a!.raiz.visible = false;
  }
  private arremessa(n: 'fumaca' | 'granada'): void {
    const { player, audio } = this.c.ctx;
    const t = this.tem.get(n)!;
    t.pente = 0;
    const d = this.c.m.camera.getWorldDirection(V());
    const p = player.feet().add(V(0, 1.62, 0)).addScaledVector(V(Math.sin(player.facing), 0, Math.cos(player.facing)), 0.45);
    const v = d.multiplyScalar(14.5).add(V(0, 3.4, 0));
    this.lanca(n, p, v);
    audio.arma('zune', player.position);
  }
  /** Uma granada no ar. */
  lanca(n: 'fumaca' | 'granada', p: THREE.Vector3, v: THREE.Vector3): void {
    const a = new ArmaFeita(n, true);
    a.mexe(1, 0, 0, 1);
    this.c.ctx.b.scene.add(a.raiz);
    this.noAr.push({ nome: n, p: p.clone(), v: v.clone(), t: n === 'granada' ? GRANADA.pavio : 1.7, a, para: false, quicou: 0 });
  }
  private voa(dt: number): void {
    const P = this.c.ctx.b.physics;
    for (const g of [...this.noAr]) {
      g.t -= dt;
      if (!g.para) {
        g.v.y -= 12 * dt;
        const passo = g.v.clone().multiplyScalar(dt);
        const l = passo.length();
        const h = l > 1e-4 ? P.world.castRayAndGetNormal(new P.R.Ray(g.p, passo.clone().divideScalar(l)), l + 0.05, true, P.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, this.c.ctx.player.collider, undefined, (c) => c.isEnabled()) : null;
        const chao = this.c.m.city.data.heightAt(g.p.x, g.p.z) + 0.05;
        if (h) {
          const nrm = V(h.normal.x, h.normal.y, h.normal.z);
          g.p.addScaledVector(passo.divideScalar(l), Math.max(0, h.timeOfImpact - 0.05));
          const f = g.v.dot(nrm);
          g.v.addScaledVector(nrm, -1.38 * f).multiplyScalar(0.68);
          if (Math.abs(f) > 1 && g.quicou++ < 5) this.c.ctx.audio.arma('quica', g.p);
        } else g.p.add(passo);
        if (g.p.y < chao) [g.p.y, g.v.y] = [chao, Math.abs(g.v.y) * 0.3];
        if (g.v.length() < 0.35 && (h || g.p.y <= chao + 0.02)) g.para = true;
      }
      g.a.raiz.position.copy(g.p);
      if (!g.para) g.a.raiz.rotation.set(g.t * 9, g.t * 5, g.para ? Math.PI / 2 : g.t * 3);
      if (g.t > 0) continue;
      this.noAr.splice(this.noAr.indexOf(g), 1);
      g.a.descarta();
      if (g.nome === 'granada') this.explode(g.p);
      else {
        this.nuvens.push({ p: g.p.clone(), t: GRANADA.fumaca, sai: 0 });
        this.c.ctx.audio.arma('fumaca', g.p);
      }
    }
  }
  explode(p: THREE.Vector3): void {
    const { c } = this;
    const { player, audio } = c.ctx;
    this.efeitos.explode(p);
    audio.arma('explode', p);
    const alto = p.clone().setY(p.y + 0.7);
    const forca = (q: THREE.Vector3) => {
      const d = q.distanceTo(alto);
      return d > GRANADA.raio || !c.policia.livre(alto.x, alto.y, alto.z, q.x, q.y, q.z) ? 0 : (1 - d / GRANADA.raio) ** 0.7;
    };
    const de = player.position.distanceTo(p);
    this.tremor = Math.max(this.tremor, clamp(1.3 - de / 38, 0, 1));
    if (de < 45) vibra(clamp(1.3 - de / 38, 0.1, 1), 320);
    for (const q of this.corpos()) {
      const k = forca(V(q.x, q.y + (q.coisa ? 0.1 : 1), q.z));
      if (k > 0) q.leva(ARMA.granada.dano * k, p, alto);
    }
    const eu = forca(player.position.clone());
    if (eu > 0 && !c.m.interiores.dentro) this.fere(120 * eu, p);
    for (const v of c.policia.viaturas) if (Math.hypot(v.x - p.x, v.z - p.z) < 5.5) v.leva(3);
    for (const v of c.m.garage.list) if (Math.hypot(v.position.x - p.x, v.position.z - p.z) < 5.5) v.estraga(0.55, 0.6);
    this.fezBarulho(p);
  }
  private nuvem(dt: number): void {
    for (const n of [...this.nuvens]) {
      n.t -= dt;
      const idade = GRANADA.fumaca - n.t;
      n.sai -= dt;
      while (n.sai <= 0 && n.t > 4) {
        n.sai += this.c.m.celular ? 0.11 : 0.05;
        this.efeitos.fumaca(n.p, GRANADA.nuvem, Math.min(1, 0.25 + idade / 2.5));
      }
      if (n.t <= 0) this.nuvens.splice(this.nuvens.indexOf(n), 1);
    }
  }
  /** Tem fumaça de granada no meio do caminho entre os dois pontos? */
  tapa(a: { x: number; z: number }, b: { x: number; z: number }): boolean {
    return this.nuvens.some((n) => {
      if (n.t > GRANADA.fumaca - 1.2 || n.t < 2) return false;
      const [dx, dz] = [b.x - a.x, b.z - a.z];
      const k = clamp(((n.p.x - a.x) * dx + (n.p.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      return Math.hypot(a.x + dx * k - n.p.x, a.z + dz * k - n.p.z) < GRANADA.nuvem * 0.75;
    });
  }

  // ------------------------------------------------------------ assalto

  /** Com a arma na mão, quem está do lado pode ser assaltado. */
  podeAssaltar(p?: { visual: number }): boolean {
    // (aluno da escola, não)
    return !(p && VISUAIS[p.visual].quem === 'escola') && this.sacada && this.atual !== null && ARMA[this.atual].jeito !== 'joga' && !this.naoDa;
  }
  assalta(p: { visual: number; x: number; z: number; rumo: number }): void {
    const { c } = this;
    const { wallet, hud, player, audio } = c.ctx;
    const lista = c.m.moradores;
    const quem = lista?.lista.find((q) => q === p);
    if (!lista || !quem || VISUAIS[p.visual].quem === 'escola') return;
    this.gente.da(VISUAIS[p.visual], p.x, p.z, p.rumo, 'assalto');
    lista.leva(quem);
    this.seguraMira = 2.6;
    const grana = 300 + Math.round(Math.random() * 22) * 100;
    window.setTimeout(() => {
      if (c.preso || this.vida.caiu) return;
      wallet.earn(grana);
      audio.oneShot('moeda', player.position);
      hud.toast(`${FALA_DO_ASSALTO()} Você levou R$ ${(grana / 100).toFixed(2).replace('.', ',')}.`, 4);
    }, 900);
    c.fez('assalto', new THREE.Vector3(p.x, player.position.y, p.z), 0.7);
  }

  // ------------------------------------------------------------ fim e jogo salvo

  /** Foi preso: a polícia fica com a munição e as granadas (as armas estavam escondidas). */
  apreende(): boolean {
    const tinha = [...this.tem.values()].some((t) => t.pente + t.guarda);
    this.larga();
    for (const [n, t] of [...this.tem]) {
      if (ARMA[n].jeito === 'joga') this.tem.delete(n);
      else t.pente = t.guarda = 0;
    }
    if (this.atual && !this.tem.has(this.atual)) this.atual = ORDEM.find((q) => this.tem.has(q)) ?? null;
    return tinha;
  }
  /** Uma arma que era só emprestada volta para o dono. */
  devolve(n: NomeArma): void {
    if (!this.tem.has(n)) return;
    if (this.sacada && this.atual === n) this.larga();
    this.tem.delete(n);
    if (this.atual === n) this.atual = ORDEM.find((q) => this.tem.has(q)) ?? null;
  }
  /** Tira tudo o que está no ar e no chão. */
  limpa(): void {
    this.larga();
    for (const g of this.noAr.splice(0)) g.a.descarta();
    this.nuvens.length = 0;
    this.efeitos.limpa();
    this.gente.limpa();
    this.tremor = 0;
    this.lente(1, 1);
  }

  guarda(): Dados {
    const e = this.emprestada;
    const tem = [...this.tem].flatMap(([n, t]) => (e?.n !== n ? [[n, [t.pente, t.guarda]]] : e.antes ? [[n, [e.antes.pente, e.antes.guarda]]] : []));
    return { tem: Object.fromEntries(tem), atual: e ? e.atual : this.atual, acertos: this.acertos, leu: this.leu, treinou: this.treinou, vida: Math.round(this.vida.agora) };
  }
  volta(d: Dados | undefined): void {
    this.limpa();
    this.emprestada = null;
    this.tem.clear();
    const l = (d?.tem ?? {}) as Record<string, unknown>;
    for (const n of ORDEM) {
      const q = l[n];
      if (!Array.isArray(q)) continue;
      this.tem.set(n, { pente: inteiro(q[0], 0, 0, ARMA[n].pente), guarda: inteiro(q[1], 0, 0, ARMA[n].guarda) });
    }
    this.atual = typeof d?.atual === 'string' && this.tem.has(d.atual as NomeArma) ? (d.atual as NomeArma) : ([...this.tem.keys()][0] ?? null);
    this.acertos = inteiro(d?.acertos, 0, 0, 1e6);
    this.leu = d?.leu === true;
    this.treinou = d?.treinou === true;
    this.vida.enche(num(d?.vida, VIDA.cheia, 5, VIDA.cheia));
  }
}
