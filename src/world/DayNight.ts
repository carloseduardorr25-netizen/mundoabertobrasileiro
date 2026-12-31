import * as THREE from 'three';
import { CLARO_DENTRO, NIVEL } from '../visual/nivel';
import type { Ceu } from './Ceu';
import type { GameClock } from '../core/GameClock';
import type { AudioManager, LoopSound } from '../core/Audio';
import { LUZ } from './city/luz';
import { CAMADA_SOMBRA } from './city/sombras';

// A neblina conta a distância de verdade, e não a profundidade na tela: girando a câmera, o que está
// longe nos cantos não aparece nem some, e o que ela cobre não precisa ser desenhado (city/quartos.ts).
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n\tvFogDepth = length( mvPosition.xyz );\n#endif';

/**
 * Ciclo de dia e noite de Fortaleza: perto do Equador o dia tem ~12 horas o
 * ano todo. O sol nasce por volta das 5h30, passa quase a pino perto do
 * meio-dia e se põe por volta das 17h30. Os postes acendem às 17h45 e apagam
 * às 5h15. As janelas das casas acendem à noite e apagam de madrugada.
 */
const SUNRISE = 5.5;
const SUNSET = 17.5;
const LAMPS_ON = 17.75;
const LAMPS_OFF = 5.25;
/** Distância da câmera da sombra até o jogador (m). */
const LONGE = 100;

const C = (hex: string) => new THREE.Color(hex);
const COLORS = {
  fogDay: C('#c3dbea'),
  fogDusk: C('#e2a679'),
  fogNight: C('#0b1220'),
  hemiSkyDay: C('#cfe8ff'),
  hemiSkyNight: C('#3c4c78'),
  hemiGroundDay: C('#bda889'),
  hemiGroundNight: C('#2c2620'),
  sunDay: C('#fff1d6'),
  sunDusk: C('#ff9a4d'),
  moon: C('#9fb4ff'),
};
const LUAR = new THREE.Vector3(-30, 80, 25).normalize();
const CIMA = new THREE.Vector3(0, 1, 0);

const smooth = (a: number, b: number, x: number) => THREE.MathUtils.smoothstep(x, a, b);

export class DayNight {
  readonly sun: THREE.DirectionalLight;
  readonly hemi: THREE.HemisphereLight;
  readonly sunDir = new THREE.Vector3();
  private crickets: LoopSound;
  /** 0 = noite fechada, 1 = dia claro. */
  daylight = 1;
  /** Vista aberta de um lugar alto (0 a 1): a neblina vira só o ar, desde perto e bem devagar. */
  vista = 0;
  lampsOn = false;
  /** Janelas das casas acesas (do anoitecer até meia-noite e meia, e de madrugada). */
  windowsOn = false;
  /** Tamanho de um ponto da sombra no chão (m). */
  private ponto: number;
  private foco = new THREE.Vector3();
  private lado = new THREE.Vector3();
  private alto = new THREE.Vector3();
  private quadro = 0;

  constructor(
    private scene: THREE.Scene,
    private renderer: THREE.WebGLRenderer,
    private ceu: Ceu,
    private audio: AudioManager,
    shadowRes: number,
    shadowSpan: number,
    /** Até onde se enxerga de dia (m): a neblina fecha ali. Voando, o jogo afasta. */
    public fogFar = 260,
    /** Refaz a sombra um quadro sim, outro não (celular). */
    private sombraAlternada = false,
  ) {
    scene.add(ceu);
    scene.fog = new THREE.Fog(COLORS.fogDay.clone(), 90, fogFar);

    this.hemi = new THREE.HemisphereLight(COLORS.hemiSkyDay.clone(), COLORS.hemiGroundDay.clone(), 2.3);
    scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(COLORS.sunDay.clone(), 3.3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(shadowRes, shadowRes);
    const sc = this.sun.shadow.camera;
    sc.left = -shadowSpan;
    sc.right = shadowSpan;
    sc.top = shadowSpan;
    sc.bottom = -shadowSpan;
    sc.near = 1;
    sc.far = 200;
    // a sombra das casas e das árvores vem de peças simples que só esta câmera enxerga
    sc.layers.enable(CAMADA_SOMBRA);
    this.ponto = (2 * shadowSpan) / shadowRes;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.04;
    scene.add(this.sun, this.sun.target);
    this.crickets = audio.loop('crickets', new THREE.Vector3(), 0.22, 1e9);
  }

  update(dt: number, clock: GameClock, focus: THREE.Vector3, listener: THREE.Vector3): void {
    const h = clock.hour;
    // ângulo do sol: 0 no nascer (leste), π no pôr (oeste)
    const a = ((h - SUNRISE) / (SUNSET - SUNRISE)) * Math.PI;
    const s = Math.sin(a); // >0 de dia, <0 de noite
    this.daylight = smooth(-0.12, 0.18, s);
    const warm = s > -0.2 ? Math.max(0, 1 - Math.abs(s) / 0.35) : 0;

    // sol (leste = +x, quase a pino; leve inclinação para o norte = -z)
    this.sunDir.set(Math.cos(a), s, -0.15).normalize();
    this.ceu.ajusta(dt, this.sunDir, this.daylight, warm);

    const sunUp = smooth(0, 0.22, s);
    const light = this.sun;
    const dia = sunUp > 0.01;
    if (dia) {
      light.color.copy(COLORS.sunDay).lerp(COLORS.sunDusk, warm);
      light.intensity = (NIVEL.agora ? 3.95 : 3.3) * sunUp;
    } else {
      light.color.copy(COLORS.moon);
      light.intensity = 0.6 * (1 - this.daylight);
    }
    // De noite a sombra não pesa nem é refeita, mas continua ligada: desligar faria a placa de vídeo
    // preparar de novo o desenho de tudo, e o jogo travava um instante no fim da tarde e ao amanhecer.
    light.shadow.intensity = dia ? 1 : 0;
    LUZ.sol.value = dia ? 1 : 0;
    this.sombraEmVolta(dia ? this.sunDir : LUAR, focus);
    const mapa = this.renderer.shadowMap;
    mapa.autoUpdate = dia && !this.sombraAlternada;
    if (this.quadro === 0 || (dia && this.quadro % 2 === 0)) mapa.needsUpdate = true;
    this.quadro++;

    this.hemi.color.copy(COLORS.hemiSkyNight).lerp(COLORS.hemiSkyDay, this.daylight);
    // (Média e Alta: sol mais forte e sombra mais funda)
    this.hemi.intensity = NIVEL.agora ? THREE.MathUtils.lerp(2.3, 1.75, this.daylight) : 2.3;
    CLARO_DENTRO.value = 2.3 / this.hemi.intensity;
    this.hemi.groundColor.copy(COLORS.hemiGroundNight).lerp(COLORS.hemiGroundDay, this.daylight);

    const fog = this.scene.fog as THREE.Fog;
    fog.color.copy(COLORS.fogNight).lerp(COLORS.fogDay, this.daylight).lerp(COLORS.fogDusk, warm * 0.55);
    // de noite enxerga menos
    fog.near = this.fogFar * THREE.MathUtils.lerp(0.1, 0.3, this.daylight) * (1 - 0.8 * this.vista);
    fog.far = this.fogFar * THREE.MathUtils.lerp(0.62, 1, this.daylight);
    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(0.98, 0.9, this.daylight);

    this.lampsOn = h >= LAMPS_ON || h < LAMPS_OFF;
    // janelas das casas: acesas do anoitecer até meia-noite e meia, e das 4h30 até clarear
    this.windowsOn = this.daylight < 0.5 && (h >= 17 || h < 0.5 || (h >= 4.5 && h < 7));

    // grilos à noite
    this.crickets.pos.copy(listener);
    this.audio.setOn(this.crickets, true, 0.18 * (1 - this.daylight));
  }

  /** Nitidez da sombra (pontos), até onde ela vai (m) e quanto a beira é macia. */
  sombra(pontos: number, alcance: number, macia: number): void {
    const { shadow } = this.sun;
    pontos = Math.min(pontos, this.renderer.capabilities.maxTextureSize);
    if (shadow.mapSize.x !== pontos) {
      shadow.mapSize.set(pontos, pontos);
      shadow.map?.dispose();
      shadow.map = null;
    }
    const c = shadow.camera;
    [c.left, c.right, c.top, c.bottom] = [-alcance, alcance, alcance, -alcance];
    c.updateProjectionMatrix();
    shadow.radius = macia;
    this.ponto = (2 * alcance) / pontos;
    this.quadro = 0;
  }

  /** Centra a sombra no jogador andando de ponto em ponto dela: a borda das sombras não treme. */
  private sombraEmVolta(dir: THREE.Vector3, focus: THREE.Vector3): void {
    const { foco, lado, alto, ponto } = this;
    lado.crossVectors(CIMA, dir).normalize();
    alto.crossVectors(dir, lado);
    const u = focus.dot(lado);
    const v = focus.dot(alto);
    foco
      .copy(focus)
      .addScaledVector(lado, Math.round(u / ponto) * ponto - u)
      .addScaledVector(alto, Math.round(v / ponto) * ponto - v);
    this.sun.target.position.copy(foco);
    this.sun.position.copy(foco).addScaledVector(dir, LONGE);
  }
}
