import type { ImagemAlta } from '../../visual/ImagemAlta';
import * as THREE from 'three';
import type { City } from '../city/City';
import type { DayNight } from '../DayNight';
import type { LoopKind, LoopSound } from '../../core/Audio';
import type { Interactable } from '../../interaction/Interaction';
import { isOpen } from '../../economy/Schedule';
import { FOOT_OFFSET, type Player } from '../../player/Player';
import type { ThirdPersonCamera } from '../../player/ThirdPersonCamera';
import { colhendo } from '../../core/coleta';
import { LUZ, LuzDeDentro, lugarFechado, quartoComLuz } from '../city/luz';
import { ocupa, ocupado } from '../comercio/util';
import { Planta, type CtxServico } from './Planta';
import { tipoDe, type Jogo } from './plantas';
import { atende, quandoAbre, type PortaDaRua, type Servico } from './dados';

/** O interior fica embaixo da própria porta, tão fundo que nada da rua chega lá (m). */
const FUNDURA = 60;
/** Interiores prontos guardados (o de agora e os últimos). */
const GUARDA = 3;
/** A loja começa a se montar quando o jogador chega a esta distância da porta (m). */
const PERTO = 10;
const GRANDES = new Set(['escola', 'supermercado', 'hospital', 'fabrica', 'deposito', 'hotel']);
/** Metade da abertura da foto da rua (tangente). */
const ABRE = 1.7;
const LADO = 512;

/** O ângulo `a`, mas a no máximo uns 50° de `meio`. */
const perto = (a: number, meio: number): number => meio + THREE.MathUtils.clamp(Math.atan2(Math.sin(a - meio), Math.cos(a - meio)), -0.9, 0.9);

const olhar = (v?: { olho: number; longe: number }): [number, number] => [v?.olho ?? 1.6, v?.longe ?? 9];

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
 * Entrar e sair dos serviços da cidade. A sala é montada aos poucos quando o jogador chega perto,
 * embaixo da porta, e ele entra sem tela escura: andando, onde a porta de enrolar está levantada, ou
 * abrindo a porta (vidro ou madeira), com a câmera virada para o mesmo lado. O
 * lugar no mapa continua o mesmo (rua, minimapa e contas não percebem), e enquanto o jogador está
 * lá dentro só ela é desenhada. Pela porta aparece uma foto da rua, tirada na hora de entrar.
 */
export class Interiores {
  /** O interior onde o jogador está (nulo: na rua). */
  dentro: Planta | null = null;
  porta: PortaDaRua | null = null;
  private prontos: Planta[] = [];
  /** A loja que está sendo montada: um pedaço por quadro. */
  private obra: { planta: Planta; porta: PortaDaRua; falta: (() => void)[] } | null = null;
  private portas: { s: Servico; p: PortaDaRua }[] = [];
  private olhaT = 0;
  private naoT = 0;
  private fotoDe: PortaDaRua | null = null;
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
  private refazendo = false;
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
        uniforms: { tRua: { value: this.rua }, uPorta: { value: new THREE.Vector3() }, uVista: { value: new THREE.Vector2(1.6, 9) } },
        vertexShader: 'varying vec3 vP; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
        // a foto vira um chão e um fundo a 9 m: andando lá dentro, a rua se mexe do jeito certo
        fragmentShader: `uniform sampler2D tRua;
uniform vec3 uPorta;
uniform vec2 uVista;
varying vec3 vP;
void main() {
  vec3 o = cameraPosition - uPorta;
  vec3 d = normalize(vP - cameraPosition);
  float t = (uVista.y - o.z) / max(d.z, 0.02);
  if (d.y < 0.0) t = min(t, (-0.12 - o.y) / d.y);
  vec3 q = o + d * t;
  float z = max(q.z, 0.35);
  gl_FragColor = vec4(texture2D(tRua, clamp(vec2(-q.x, q.y - uVista.x) / (z * ${ABRE.toFixed(1)} * 2.0) + 0.5, 0.004, 0.996)).rgb, 1.0);
}`,
        toneMapped: false,
        fog: false,
      }),
    );
    this.vista.rotation.y = Math.PI;
    this.vista.name = 'rua pela porta';
    ctx.vistaDaRua = this.vista.material;
  }

  /** Um ponto da calçada na frente da porta, para os pés, e o rumo de quem sai. */
  static soleira(p: PortaDaRua, longe = 0.75): { pos: THREE.Vector3; olha: number } {
    return { pos: new THREE.Vector3(p.x + Math.cos(p.ang) * longe, p.y, p.z + Math.sin(p.ang) * longe), olha: Math.atan2(Math.cos(p.ang), Math.sin(p.ang)) };
  }

  get aberto(): boolean {
    return !!this.dentro && atende(this.dentro.s, this.ctx.clock);
  }

  /** Portas por onde se entra. */
  liga(s: Servico, p: PortaDaRua): void {
    this.portas.push({ s, p });
  }

  /** Na rua: monta a loja de que o jogador se aproxima e deixa entrar andando pela porta levantada. */
  private chega(dt: number): void {
    const { player } = this.c;
    this.naoT -= dt;
    if (this.obra) this.obra.falta.shift()!();
    if (player.anchor || player.montaria || player.flying || ocupado()) return;
    const pe = player.position;
    // (a volta por todas as portas só de vez em quando)
    if ((this.olhaT -= dt) <= 0) {
      this.olhaT = 0.12;
      this.perto = null;
      let d0 = PERTO;
      for (const q of this.portas) {
        const d = Math.hypot(q.p.x - pe.x, q.p.z - pe.z);
        if (d < d0 && Math.abs(q.p.y - pe.y) < 3 && atende(q.s, this.ctx.clock) && !this.ctx.imoveis?.tranca(q.s)) [d0, this.perto] = [d, q];
      }
      // (os prédios grandes demoram mais: só com o jogador quase na porta)
      if (this.perto && !this.obra && (d0 < 5 || !GRANDES.has(this.perto.s.tipo))) this.prepara(this.perto.s, this.perto.p);
    }
    const q = this.perto;
    if (!q || q.p.vao !== 'enrolar' || this.naoT > 0 || player.speed < 0.3 || this.ctx.ix.locked) return;
    const { fora, lado } = this.naPorta(q.p);
    const [c, n] = [Math.cos(q.p.ang), Math.sin(q.p.ang)];
    const indo = -(Math.sin(player.facing) * c + Math.cos(player.facing) * n);
    if (fora < 0.55 && fora > -0.3 && Math.abs(lado) < q.p.largura / 2 - 0.1 && indo > 0.6) {
      this.entra(q.s, q.p);
      // (não deu: não fica repetindo o aviso)
      if (!this.dentro) this.naoT = 4;
    }
  }
  private perto: { s: Servico; p: PortaDaRua } | null = null;

  /** Onde o jogador está em relação à porta: quanto para fora e quanto para o lado (m). */
  private naPorta(p: PortaDaRua): { fora: number; lado: number } {
    const pe = this.c.player.position;
    const [dx, dz, c, n] = [pe.x - p.x, pe.z - p.z, Math.cos(p.ang), Math.sin(p.ang)];
    return { fora: dx * c + dz * n, lado: dz * c - dx * n };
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
    const trancada = ctx.imoveis?.tranca(s) || (atende(s, ctx.clock) && ctx.noite?.tranca(s));
    if (trancada) {
      ctx.audio.oneShot('door', new THREE.Vector3(porta.x, porta.y + 1, porta.z));
      ctx.hud.toast(trancada, 5);
      return;
    }
    if (!atende(s, ctx.clock)) {
      ctx.audio.oneShot('door', new THREE.Vector3(porta.x, porta.y + 1, porta.z));
      ctx.hud.toast(quandoAbre(s, ctx.clock), 4);
      return;
    }
    ocupa(350);
    if (porta.vao !== 'enrolar') ctx.audio.oneShot('door', new THREE.Vector3(porta.x, porta.y + 1, porta.z));
    // o que está do lado continua do lado, e a câmera olha para onde olhava
    const { player, cam } = this.c;
    const { lado } = this.naPorta(porta);
    const [yaw, pitch, rumo] = [cam.yaw, cam.pitch, player.facing];
    this.poe(s, porta);
    const { origem, o } = this.dentro!;
    const cabe = Math.max(0, o.porta[0] / 2 - 0.4);
    const p = player.position;
    player.teleport(new THREE.Vector3(origem.x - THREE.MathUtils.clamp(lado, -cabe, cabe), p.y, p.z));
    const gira = porta.ang - Math.PI / 2;
    // (quem abriu a porta de costas ou de lado entra olhando para dentro)
    player.facing = perto(rumo + gira, Math.PI);
    cam.yaw = perto(yaw + gira, 0);
    cam.pitch = pitch;
    player.syncVisual(1);
    cam.snap();
  }

  /** Põe o jogador lá dentro agora. */
  poe(s: Servico, porta: PortaDaRua): void {
    const { cam, player } = this.c;
    const t0 = performance.now();
    // (dois toques com a moto na porta: ninguém entra na loja montado)
    if (player.anchor) player.standUp();
    this.larga();
    const { vista } = tipoDe(s).medida(s, 0);
    this.vista.material.uniforms.uVista.value.set(...olhar(vista));
    if (this.fotoDe !== porta || Math.abs(this.ctx.clock.minutes - this.fotoEm) > 5) this.fotografa(porta, vista);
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

  /** O elevador levou quem está nele: `dy` mais alto, olhando para o mesmo lado. */
  sobe(dy: number): void {
    const { cam, player } = this.c;
    const [p, rumo, yaw, pitch] = [player.position.clone(), player.facing, cam.yaw, cam.pitch];
    player.teleport(p.setY(p.y + dy));
    player.facing = rumo;
    [cam.yaw, cam.pitch] = [yaw, pitch];
    player.syncVisual(1);
    cam.snap();
  }

  /** Sai pela porta por onde entrou. */
  sai(texto = ''): void {
    const { ctx } = this;
    const porta = this.porta;
    if (!this.dentro || !porta || ocupado()) return;
    if (!texto && ((this.ctx.mercado && !this.ctx.mercado.podeSair()) || (this.ctx.cozinha && !this.ctx.cozinha.podeSair()) || (this.ctx.oficios && !this.ctx.oficios.podeSair()) || (this.ctx.escola && !this.ctx.escola.podeSair()))) return;
    if (texto) {
      ocupa();
      ctx.audio.oneShot('door', this.dentro.em(0, 1, this.dentro.o.frente ?? 0));
      ctx.hud.fade(texto, () => this.volta(), 600);
      return;
    }
    ocupa(350);
    if (porta.vao !== 'enrolar') ctx.audio.oneShot('door', this.dentro.em(0, 1, this.dentro.o.frente ?? 0));
    const { player, cam } = this.c;
    const lado = this.dentro.origem.x - player.position.x;
    const [yaw, pitch, rumo] = [cam.yaw, cam.pitch, player.facing];
    this.volta();
    const cabe = Math.max(0, porta.largura / 2 - 0.4);
    const l = THREE.MathUtils.clamp(lado, -cabe, cabe);
    const p = player.position;
    player.teleport(new THREE.Vector3(p.x - Math.sin(porta.ang) * l, p.y, p.z + Math.cos(porta.ang) * l));
    const gira = Math.PI / 2 - porta.ang;
    const olha = Math.atan2(Math.cos(porta.ang), Math.sin(porta.ang));
    player.facing = perto(rumo + gira, olha);
    cam.yaw = perto(yaw + gira, olha + Math.PI);
    cam.pitch = pitch;
    player.syncVisual(1);
    cam.snap();
  }

  /** Baixa as luzes da sala em que o jogador está (cinema): 1 acesas, 0 apagadas. */
  penumbra(k: number): void {
    const p = this.dentro;
    if (!p || p.predio) return;
    p.sala.luz.acesa.value = k;
    this.lampada.intensity = (8 + p.o.D * 1.1) * k;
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

  /** Este lugar mudou por dentro: monta de novo na próxima vez. */
  esquece(s: Servico): void {
    while (this.obra) this.obra.falta.shift()!();
    for (const q of this.prontos) if (q.s === s) q.velha = true;
  }

  /** Monta de novo com o jogador lá dentro, no mesmo lugar (móvel novo, parede pintada). */
  refazDentro(): void {
    const { dentro: p, porta } = this;
    if (!p || !porta) return;
    const { player, cam } = this.c;
    const [pe, rumo, yaw, pitch] = [player.position.clone(), player.facing, cam.yaw, cam.pitch];
    this.esquece(p.s);
    this.refazendo = true;
    this.poe(p.s, porta);
    this.refazendo = false;
    player.teleport(pe);
    player.facing = rumo;
    [cam.yaw, cam.pitch] = [yaw, pitch];
    player.syncVisual(1);
    cam.snap();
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
    if (!this.refazendo) this.ctx.imoveis?.saiu();
  }

  private monta(s: Servico, porta: PortaDaRua): Planta {
    this.prepara(s, porta);
    // (chegou correndo: o que falta sai de uma vez)
    while (this.obra) this.obra.falta.shift()!();
    return this.prontos.find((q) => q.s === s && q.origem.x === porta.x && q.origem.z === porta.z)!;
  }

  /** Começa a montar o interior desta porta, se ele não está pronto; a obra anda um pedaço por quadro. */
  private prepara(s: Servico, porta: PortaDaRua): void {
    for (const q of this.prontos.filter((e) => e.velha && e !== this.dentro)) {
      this.prontos.splice(this.prontos.indexOf(q), 1);
      q.descarta();
    }
    const i = this.prontos.findIndex((q) => q.s === s && q.origem.x === porta.x && q.origem.z === porta.z);
    if (i >= 0) return void this.prontos.push(...this.prontos.splice(i, 1));
    while (this.obra) this.obra.falta.shift()!();
    while (this.prontos.length >= GUARDA) this.prontos.shift()!.descarta();
    const { physics } = this.ctx.b;
    const tipo = tipoDe(s);
    const medida = tipo.medida(s, ((s.semente >> 3) % 97) / 97);
    const colisores: Planta['colisores'] = [];
    physics.coleta = colisores;
    const aoSair: (() => void)[] = [];
    const planta = colhendo(aoSair, () => {
      const q = new Planta(
        this.ctx,
        s,
        { ...medida, porta: [Math.min(porta.largura, medida.W - 1.6), Math.min(porta.altura, medida.H - 0.3)] },
        new THREE.Vector3(porta.x, porta.y - FUNDURA, porta.z),
      );
      tipo.monta(q, this.jogo);
      return q;
    });
    planta.aoSair.push(...aoSair);
    this.ctx.entregas?.quadro(planta);
    planta.ponto('Porta da rua', 0, 1.1, (medida.frente ?? 0) - 0.1, Math.max(1.1, planta.o.porta[0] / 2), () => [{ label: 'Sair', run: () => this.sai() }]);
    physics.coleta = null;
    planta.colisores.push(...colisores);
    for (const c of colisores) c.setEnabled(false);
    const { renderer, camera, scene } = this.c;
    const falta = [
      () => {
        physics.coleta = colisores;
        const n = colisores.length;
        planta.fecha();
        physics.coleta = null;
        planta.colisores.push(...colisores.slice(n));
        for (const c of colisores.slice(n)) c.setEnabled(false);
      },
      // o cartão de vídeo recebe as peças antes de elas aparecerem
      () => renderer.compile(planta.raiz, camera, scene),
      ...planta.pessoas.map((p) => () => p.prepara()),
      () => {
        if (!this.dentro) this.fotografa(porta, medida.vista);
      },
      () => {
        this.prontos.push(planta);
        this.obra = null;
      },
    ];
    this.obra = { planta, porta, falta };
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
  private fotografa(porta: PortaDaRua, vista = this.dentro?.o.vista ?? (this.obra?.porta === porta ? this.obra.planta.o.vista : undefined)): void {
    const { scene, renderer, player } = this.c;
    const { pos, olha } = Interiores.soleira(porta, 0.3);
    const olho = new THREE.PerspectiveCamera(2 * THREE.MathUtils.radToDeg(Math.atan(ABRE)), 1, 0.2, 300);
    olho.position.copy(pos).setY(pos.y + olhar(vista)[0]);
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
    this.fotoDe = porta;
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
    if (!p || !this.porta) return this.chega(dt);
    const { ctx } = this;
    // foi levado para outro lugar (desmaiou, voou pelo mapa, abriu outro jogo salvo)
    // (preso numa cena, o corpo fica guardado lá embaixo: vale o lugar da cena)
    const preso = this.c.player.anchor;
    const pe = preso?.locked ? preso.pos : this.c.player.position;
    if (pe.y > p.origem.y + p.o.H + 3 || pe.y < p.origem.y - 3) {
      this.larga();
      return;
    }
    // pela porta levantada sai andando, como entrou
    const { player } = this.c;
    this.naoT -= dt;
    if (this.porta.vao === 'enrolar' && this.naoT <= 0 && player.speed > 0.3 && !player.anchor && Math.cos(player.facing) > 0.5 && pe.z > p.origem.z + (p.o.frente ?? 0) + 0.1) {
      this.sai();
      if (!this.dentro) return;
      this.naoT = 4;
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
  desenha(alta: ImagemAlta | null): boolean {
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
    if (alta) alta.desenha(scene, camera, true);
    else renderer.render(scene, camera);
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
    actions: () => (ocupado() ? [] : ctx.imoveis?.tranca(s) ? ctx.imoveis.naPorta(s, entra) : atende(s, ctx.clock) ? [{ label: porta.vao === 'enrolar' ? 'Entrar' : 'Abrir a porta', run: entra }] : [{ label: 'Bater na porta', run: entra }]),
  };
}
