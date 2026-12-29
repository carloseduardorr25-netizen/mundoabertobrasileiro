import * as THREE from 'three';
import type { City } from '../city/City';
import type { DayNight } from '../DayNight';
import type { LoopKind, LoopSound } from '../../core/Audio';
import type { Interactable } from '../../interaction/Interaction';
import { isOpen } from '../../economy/Schedule';
import { FOOT_OFFSET, type Player } from '../../player/Player';
import type { ThirdPersonCamera } from '../../player/ThirdPersonCamera';
import { LUZ, LuzDeDentro, lugarFechado, quartoComLuz } from '../city/luz';
import { ocupa, ocupado } from '../comercio/util';
import { Planta, type CtxServico } from './Planta';
import { tipoDe, type Jogo } from './plantas';
import { atende, quandoAbre, type PortaDaRua, type Servico } from './dados';

/** O interior fica embaixo da própria porta, tão fundo que nada da rua chega lá (m). */
const FUNDURA = 60;
/** Interiores prontos guardados (o de agora e o anterior). */
const GUARDA = 2;
/** Metade da abertura da foto da rua (tangente). */
const ABRE = 1.7;
const LADO = 512;

export interface Cenario {
  scene: THREE.Scene;
  renderer: THREE.WebGLRenderer;
  camera: THREE.PerspectiveCamera;
  city: City;
  dayNight: DayNight;
  cam: ThirdPersonCamera;
  player: Player;
}

/**
 * Entrar e sair dos serviços da cidade. A sala é montada com a tela escura, embaixo da porta: o
 * lugar no mapa continua o mesmo (rua, minimapa e contas não percebem), e enquanto o jogador está
 * lá dentro só ela é desenhada. Pela porta aparece uma foto da rua, tirada na hora de entrar.
 */
export class Interiores {
  /** O interior onde o jogador está (nulo: na rua). */
  dentro: Planta | null = null;
  porta: PortaDaRua | null = null;
  private prontos: Planta[] = [];
  private lampada = new LuzDeDentro('#fff4e0', 0, 16, 1.0);
  private quarto = quartoComLuz(1e6, 1e6, -1e6, -1e6);
  /** Num prédio de várias salas, as salas vizinhas também têm a lâmpada delas. */
  private mais = [0, 1].map(() => ({ l: new LuzDeDentro('#fff4e0', 0, 16, 1.0), q: quartoComLuz(1e6, 1e6, -1e6, -1e6) }));
  private fechado = lugarFechado(1e6, 1e6, -1e6, -1e6, -1e6);
  private sons = new Map<LoopKind, LoopSound>();
  private foto = document.createElement('canvas');
  private rua: THREE.CanvasTexture;
  private vista: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private fotoEm = 0;
  private avisou = false;
  private sairT = 0;
  /** Quanto custou montar o último (ms), para medir. */
  tempo = 0;

  constructor(
    private ctx: CtxServico,
    private jogo: Jogo,
    private c: Cenario,
  ) {
    this.lampada.pronta = true;
    for (const e of this.mais) e.l.pronta = true;
    this.foto.width = this.foto.height = LADO;
    this.rua = new THREE.CanvasTexture(this.foto);
    this.rua.generateMipmaps = false;
    this.rua.minFilter = THREE.LinearFilter;
    this.vista = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.ShaderMaterial({
        uniforms: { tRua: { value: this.rua }, uPorta: { value: new THREE.Vector3() } },
        vertexShader: 'varying vec3 vP; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
        // a foto vira um chão e um fundo a 9 m: andando lá dentro, a rua se mexe do jeito certo
        fragmentShader: `uniform sampler2D tRua;
uniform vec3 uPorta;
varying vec3 vP;
void main() {
  vec3 o = cameraPosition - uPorta;
  vec3 d = normalize(vP - cameraPosition);
  float t = (9.0 - o.z) / max(d.z, 0.02);
  if (d.y < 0.0) t = min(t, (-0.12 - o.y) / d.y);
  vec3 q = o + d * t;
  float z = max(q.z, 0.35);
  gl_FragColor = vec4(texture2D(tRua, clamp(vec2(-q.x, q.y - 1.6) / (z * ${ABRE.toFixed(1)} * 2.0) + 0.5, 0.004, 0.996)).rgb, 1.0);
}`,
        toneMapped: false,
        fog: false,
      }),
    );
    this.vista.rotation.y = Math.PI;
    this.vista.name = 'rua pela porta';
  }

  /** Um ponto da calçada na frente da porta, para os pés, e o rumo de quem sai. */
  static soleira(p: PortaDaRua, longe = 0.75): { pos: THREE.Vector3; olha: number } {
    return { pos: new THREE.Vector3(p.x + Math.cos(p.ang) * longe, p.y, p.z + Math.sin(p.ang) * longe), olha: Math.atan2(Math.cos(p.ang), Math.sin(p.ang)) };
  }

  get aberto(): boolean {
    return !!this.dentro && atende(this.dentro.s, this.ctx.clock);
  }

  entra(s: Servico, porta: PortaDaRua): void {
    const { ctx } = this;
    if (ocupado() || this.dentro) return;
    const nao = ctx.crime?.barra();
    if (nao) {
      ctx.audio.oneShot('door', new THREE.Vector3(porta.x, porta.y + 1, porta.z));
      ctx.hud.toast(nao, 4);
      return;
    }
    if (!atende(s, ctx.clock)) {
      ctx.audio.oneShot('door', new THREE.Vector3(porta.x, porta.y + 1, porta.z));
      ctx.hud.toast(quandoAbre(s, ctx.clock), 4);
      return;
    }
    ocupa();
    ctx.audio.oneShot('door', new THREE.Vector3(porta.x, porta.y + 1, porta.z));
    ctx.hud.fade(s.nome, () => this.poe(s, porta), 750);
  }

  /** Põe o jogador lá dentro agora (com a tela já escura). */
  poe(s: Servico, porta: PortaDaRua): void {
    const { cam, player } = this.c;
    const t0 = performance.now();
    this.larga();
    this.fotografa(porta);
    const planta = this.monta(s, porta);
    this.dentro = planta;
    this.porta = porta;
    this.avisou = false;
    this.sairT = 0;
    const { x, y, z } = planta.origem;
    const { W, D, H } = planta.o;
    const [pl, pa] = planta.o.porta;
    const rua = z + (planta.o.frente ?? 0);
    this.c.scene.add(planta.raiz);
    for (const c of planta.colisores) c.setEnabled(true);
    this.ctx.ix.cena = planta.cena;
    this.ctx.ix.locked = null;
    // luz para a gente e os objetos; os móveis já têm a deles calculada
    this.lampada.position.set(x, y + H - 0.4, z - D * 0.45);
    this.lampada.color.set(planta.o.lampada ?? '#f4f7ff');
    this.lampada.intensity = 8 + D * 1.1;
    this.quarto.set(x - W / 2, z - D, x + W / 2, rua + 2);
    this.fechado.q.set(x - W / 2 - 0.5, z - D - 0.5, x + W / 2 + 0.5, rua + 2);
    this.fechado.teto = y + H + 0.5;
    this.vista.scale.set(pl + 0.1, pa + 0.1, 1);
    this.vista.position.set(x, y + pa / 2, rua + 0.29);
    this.vista.material.uniforms.uPorta.value.set(x, y, rua + 0.29);
    planta.raiz.add(this.vista);
    this.toca(true);
    this.ctx.b.physics.step();
    player.noInterior = true;
    player.teleport(new THREE.Vector3(x, y + FOOT_OFFSET + 0.02, rua - 0.8));
    player.facing = Math.PI;
    cam.yaw = 0;
    cam.pitch = -0.18;
    cam.snap();
    this.ctx.escola?.entrou(planta);
    this.tempo = performance.now() - t0;
  }

  /** Quem joga passa a olhar para `rumo` (0 = para a rua), com a câmera atrás. */
  vira(rumo: number): void {
    const { cam, player } = this.c;
    player.facing = rumo;
    cam.yaw = rumo + Math.PI;
    cam.snap();
  }

  /** Sai pela porta por onde entrou. */
  sai(texto = ''): void {
    const { ctx } = this;
    const porta = this.porta;
    if (!this.dentro || !porta || ocupado()) return;
    if (!texto && ((this.ctx.mercado && !this.ctx.mercado.podeSair()) || (this.ctx.cozinha && !this.ctx.cozinha.podeSair()) || (this.ctx.oficios && !this.ctx.oficios.podeSair()) || (this.ctx.escola && !this.ctx.escola.podeSair()))) return;
    ocupa();
    ctx.audio.oneShot('door', this.dentro.em(0, 1, this.dentro.o.frente ?? 0));
    ctx.hud.fade(texto, () => this.volta(), 600);
  }

  /** De volta à calçada, agora. */
  volta(): void {
    const { cam, player, camera } = this.c;
    const { porta } = this;
    if (!porta) return;
    player.standUp();
    this.larga();
    const { pos, olha } = Interiores.soleira(porta);
    this.ctx.b.physics.step();
    player.teleport(pos.setY(pos.y + FOOT_OFFSET + 0.05));
    player.facing = olha;
    cam.yaw = olha + Math.PI;
    cam.pitch = -0.2;
    cam.snap();
    // a rua em volta se povoa a partir da câmera: ela já vai junto
    camera.position.copy(player.position).add(new THREE.Vector3(-Math.sin(olha) * 2, 1.4, -Math.cos(olha) * 2));
    camera.updateMatrixWorld();
  }

  /** Desliga o interior, sem mexer no jogador. */
  larga(): void {
    const p = this.dentro;
    if (!p) return;
    this.toca(false);
    p.raiz.removeFromParent();
    this.ctx.bicos?.update(null);
    this.ctx.mercado?.saiu();
    this.ctx.cozinha?.saiu();
    this.ctx.oficios?.saiu();
    this.ctx.escola?.saiu();
    for (const c of p.colisores) c.setEnabled(false);
    this.ctx.ix.cena = null;
    this.ctx.ix.locked = null;
    this.lampada.intensity = 0;
    for (const e of this.mais) e.l.intensity = 0;
    this.quarto.set(1e6, 1e6, -1e6, -1e6);
    this.fechado.q.set(1e6, 1e6, -1e6, -1e6);
    this.dentro = null;
    this.porta = null;
    this.c.player.noInterior = false;
  }

  private monta(s: Servico, porta: PortaDaRua): Planta {
    const pronto = this.prontos.find((q) => q.s === s && q.origem.x === porta.x && q.origem.z === porta.z);
    if (pronto) return pronto;
    while (this.prontos.length >= GUARDA) this.prontos.shift()!.descarta();
    const { physics } = this.ctx.b;
    const tipo = tipoDe(s);
    const medida = tipo.medida(s, ((s.semente >> 3) % 97) / 97);
    const colisores: Planta['colisores'] = [];
    physics.coleta = colisores;
    const planta = new Planta(
      this.ctx,
      s,
      { ...medida, porta: [Math.min(porta.largura, medida.W - 1.6), Math.min(porta.altura, medida.H - 0.3)] },
      new THREE.Vector3(porta.x, porta.y - FUNDURA, porta.z),
    );
    tipo.monta(planta, this.jogo);
    this.ctx.entregas?.quadro(planta);
    planta.ponto('Porta da rua', 0, 1.1, (medida.frente ?? 0) - 0.1, Math.max(1.1, planta.o.porta[0] / 2), () => [{ label: 'Sair', run: () => this.sai() }]);
    planta.fecha();
    physics.coleta = null;
    planta.colisores.push(...colisores);
    this.prontos.push(planta);
    return planta;
  }

  private toca(sim: boolean): void {
    const som = this.dentro?.o.som;
    if (!som) return;
    const [tipo, volume, x, z] = som;
    let l = this.sons.get(tipo);
    if (!l) this.sons.set(tipo, (l = this.ctx.audio.loop(tipo, new THREE.Vector3(), volume, 14)));
    l.pos.copy(this.dentro!.em(x, 1.2, z));
    this.ctx.audio.setOn(l, sim, volume);
  }

  /** A rua vista da porta. */
  private fotografa(porta: PortaDaRua): void {
    const { scene, renderer, player } = this.c;
    const { pos, olha } = Interiores.soleira(porta, 0.3);
    const olho = new THREE.PerspectiveCamera(2 * THREE.MathUtils.radToDeg(Math.atan(ABRE)), 1, 0.2, 300);
    olho.position.copy(pos).setY(pos.y + 1.6);
    olho.rotation.y = olha + Math.PI;
    olho.updateMatrixWorld();
    const antes = player.root.visible;
    player.root.visible = false;
    this.noQuadrado((w) => {
      renderer.render(scene, olho);
      const f = renderer.domElement;
      const lado = w * renderer.getPixelRatio();
      this.foto.getContext('2d')!.drawImage(f, 0, f.height - lado, lado, lado, 0, 0, LADO, LADO);
    });
    this.rua.needsUpdate = true;
    player.root.visible = antes;
    this.fotoEm = this.ctx.clock.minutes;
  }

  /** Desenha num quadrado no canto da tela (com a tela escura por cima, ou refeito no mesmo quadro). */
  private noQuadrado(fn: (lado: number) => void): void {
    const { renderer } = this.c;
    const t = renderer.getSize(new THREE.Vector2());
    const lado = Math.floor(Math.min(t.x, t.y, LADO));
    renderer.setViewport(0, 0, lado, lado);
    renderer.setScissor(0, 0, lado, lado);
    renderer.setScissorTest(true);
    fn(lado);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, t.x, t.y);
  }

  /** `horas`: quanto passou no jogo (para o ventilador e o ar refrescarem). */
  update(dt: number, horas: number): void {
    const p = this.dentro;
    if (!p || !this.porta) return;
    const { ctx } = this;
    // foi levado para outro lugar (desmaiou, voou pelo mapa, abriu outro jogo salvo)
    const pe = this.c.player.position;
    if (pe.y > p.origem.y + p.o.H + 3 || pe.y < p.origem.y - 3) {
      this.larga();
      return;
    }
    if (p.predio) this.acende(p);
    if (p.o.fresco) ctx.needs?.add('calor', -22 * horas);
    if (ctx.clock.minutes - this.fotoEm > 25 && !ocupado()) this.refaz();
    // hora de fechar
    if (atende(p.s, ctx.clock)) {
      if (!this.avisou && p.s.horario && !isOpen(p.s.horario, ctx.clock.weekday, ctx.clock.hour + 0.25)) {
        this.avisou = true;
        ctx.hud.toast(`${p.s.dono}: "Daqui a pouco eu fecho, viu?"`);
      }
    } else if (!ocupado() && !ctx.crime?.loja.tranca) {
      if (!this.sairT) ctx.hud.toast(`${p.s.dono}: "Bora, que eu tô fechando!"`);
      this.sairT += dt;
      if (this.sairT > 8) this.sai('Fechou!');
    }
  }

  /** A lâmpada da sala onde o jogador está e as das duas vizinhas mais perto. */
  private acende(p: Planta): void {
    const pe = this.c.player.position;
    const salas = p.predio!.acesas(pe.x, pe.z);
    [{ l: this.lampada, q: this.quarto }, ...this.mais].forEach(({ l, q }, i) => {
      const s = salas[i];
      l.intensity = s?.forca ?? 0;
      if (!s) return void q.set(1e6, 1e6, -1e6, -1e6);
      l.position.copy(s.pos);
      q.set(...s.q);
    });
  }

  private refaz(): void {
    const porta = this.porta!;
    const raiz = this.dentro!.raiz;
    raiz.visible = false;
    this.fotografa(porta);
    raiz.visible = true;
  }

  /** Desenha só o interior: a rua inteira fica de fora. */
  desenha(): boolean {
    const p = this.dentro;
    if (!p) return false;
    const { scene, renderer, camera, player, dayNight } = this.c;
    p.predio?.prepara(camera);
    const escondidos: THREE.Object3D[] = [];
    for (const o of scene.children) {
      if (!o.visible || o === p.raiz || o === player.root || o.userData.dentro || (p.predio && o.userData.ceu) || (o as THREE.Light).isLight) continue;
      o.visible = false;
      escondidos.push(o);
    }
    const sol = dayNight.sun.intensity;
    dayNight.sun.intensity = 0;
    const farol = LUZ.farolP.value.w;
    LUZ.farolP.value.w = 0;
    renderer.render(scene, camera);
    dayNight.sun.intensity = sol;
    LUZ.farolP.value.w = farol;
    for (const o of escondidos) o.visible = true;
    return true;
  }
}

/** Interação da porta, do lado da rua. */
export function pontoDaPorta(s: Servico, porta: PortaDaRua, ctx: CtxServico, entra: () => void): Interactable {
  const c = Math.cos(porta.ang);
  const n = Math.sin(porta.ang);
  return {
    name: s.nome,
    pos: new THREE.Vector3(porta.x + c * 0.35, porta.y + 1.1, porta.z + n * 0.35),
    radius: Math.max(1.5, porta.largura / 2 + 0.3),
    actions: () => (ocupado() ? [] : atende(s, ctx.clock) ? [{ label: 'Entrar', run: entra }] : [{ label: 'Bater na porta', run: entra }]),
  };
}
