import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import type { GameClock } from '../core/GameClock';
import type { AudioManager, LoopSound } from '../core/Audio';
import type { Builder } from './Builder';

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

const C = (hex: string) => new THREE.Color(hex);
const COLORS = {
  fogDay: C('#cfe3ea'),
  fogDusk: C('#e2a679'),
  fogNight: C('#0b1220'),
  hemiSkyDay: C('#cfe8ff'),
  hemiSkyNight: C('#2a3a63'),
  hemiGroundDay: C('#c9a874'),
  hemiGroundNight: C('#14120f'),
  sunDay: C('#fff1d6'),
  sunDusk: C('#ff9a4d'),
  moon: C('#9fb4ff'),
  window: C('#ffcf80'),
  lamp: C('#ffcf6b'),
};

const smooth = (a: number, b: number, x: number) => THREE.MathUtils.smoothstep(x, a, b);

export class DayNight {
  readonly sun: THREE.DirectionalLight;
  readonly hemi: THREE.HemisphereLight;
  readonly sunDir = new THREE.Vector3();
  private sky = new Sky();
  private stars: THREE.Points;
  /** Poças de luz embaixo dos postes do protótipo (uma malha só). */
  private pools: THREE.Mesh | null = null;
  private lampLights: THREE.PointLight[] = [];
  private crickets: LoopSound;
  /** 0 = noite fechada, 1 = dia claro. */
  daylight = 1;
  lampsOn = false;
  /** Janelas das casas acesas (do anoitecer até meia-noite e meia, e de madrugada). */
  windowsOn = false;

  constructor(
    private scene: THREE.Scene,
    private renderer: THREE.WebGLRenderer,
    private builder: Builder,
    private audio: AudioManager,
    shadowRes: number,
    shadowSpan: number,
    /** Até onde se enxerga de dia (m): a neblina fecha ali. Voando, o jogo afasta. */
    public fogFar = 260,
  ) {
    this.sky.scale.setScalar(4000);
    const u = this.sky.material.uniforms;
    u.turbidity.value = 4;
    u.rayleigh.value = 1.6;
    u.mieCoefficient.value = 0.004;
    u.mieDirectionalG.value = 0.8;
    scene.add(this.sky);

    scene.fog = new THREE.Fog(COLORS.fogDay.clone(), 90, fogFar);

    this.hemi = new THREE.HemisphereLight(COLORS.hemiSkyDay.clone(), COLORS.hemiGroundDay.clone(), 1.1);
    scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(COLORS.sunDay.clone(), 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(shadowRes, shadowRes);
    const sc = this.sun.shadow.camera;
    sc.left = -shadowSpan;
    sc.right = shadowSpan;
    sc.top = shadowSpan;
    sc.bottom = -shadowSpan;
    sc.near = 1;
    sc.far = 200;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.04;
    scene.add(this.sun, this.sun.target);

    // estrelas (dentro do alcance da câmera)
    const n = 700;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(Math.random() * 0.95);
      pos[i * 3] = Math.sin(ph) * Math.cos(th) * 480;
      pos[i * 3 + 1] = Math.cos(ph) * 480;
      pos[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * 480;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.stars = new THREE.Points(
      g,
      new THREE.PointsMaterial({ color: '#ffffff', size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }),
    );
    this.stars.frustumCulled = false;
    scene.add(this.stars);

    // poça de luz amarela no chão debaixo de cada poste (barata: sem luz real)
    const tex = poolTexture();
    const poolMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const discs = builder.streetLamps.map((p) => {
      const g = new THREE.CircleGeometry(6, 24);
      g.rotateX(-Math.PI / 2);
      g.translate(p.x, 0.04, p.z);
      return g;
    });
    if (discs.length) {
      this.pools = new THREE.Mesh(mergeGeometries(discs), poolMat);
      this.pools.visible = false;
      this.pools.matrixAutoUpdate = false;
      this.pools.name = 'poças de luz do protótipo';
      scene.add(this.pools);
      for (const g of discs) g.dispose();
    }
    // e luz de verdade só nos 6 postes mais perto do jogador
    for (let i = 0; i < 6; i++) {
      const l = new THREE.PointLight(COLORS.lamp, 0, 10.5, 1.6);
      scene.add(l);
      this.lampLights.push(l);
    }
    this.crickets = audio.loop('crickets', new THREE.Vector3(), 0.22, 1e9);
  }

  update(clock: GameClock, focus: THREE.Vector3, listener: THREE.Vector3): void {
    const h = clock.hour;
    // ângulo do sol: 0 no nascer (leste), π no pôr (oeste)
    const a = ((h - SUNRISE) / (SUNSET - SUNRISE)) * Math.PI;
    const s = Math.sin(a); // >0 de dia, <0 de noite
    this.daylight = smooth(-0.12, 0.18, s);
    const warm = s > -0.2 ? Math.max(0, 1 - Math.abs(s) / 0.35) : 0;

    // sol (leste = +x, quase a pino; leve inclinação para o norte = -z)
    this.sunDir.set(Math.cos(a), s, -0.15).normalize();
    this.sky.material.uniforms.sunPosition.value.copy(this.sunDir);
    this.sky.material.uniforms.rayleigh.value = 1.6 + warm * 1.2;

    const sunUp = smooth(0, 0.22, s);
    const light = this.sun;
    if (sunUp > 0.01) {
      light.color.copy(COLORS.sunDay).lerp(COLORS.sunDusk, warm);
      light.intensity = 2.6 * sunUp;
      light.position.copy(focus).addScaledVector(this.sunDir, 100);
      light.castShadow = true;
    } else {
      // luar
      light.color.copy(COLORS.moon);
      light.intensity = 0.85 * (1 - this.daylight);
      light.position.copy(focus).add(new THREE.Vector3(-30, 80, 25));
      light.castShadow = false;
    }
    light.target.position.copy(focus);

    this.hemi.color.copy(COLORS.hemiSkyNight).lerp(COLORS.hemiSkyDay, this.daylight);
    this.hemi.groundColor.copy(COLORS.hemiGroundNight).lerp(COLORS.hemiGroundDay, this.daylight);
    this.hemi.intensity = THREE.MathUtils.lerp(0.5, 1.1, this.daylight);

    const fog = this.scene.fog as THREE.Fog;
    fog.color.copy(COLORS.fogNight).lerp(COLORS.fogDay, this.daylight).lerp(COLORS.fogDusk, warm * 0.55);
    // de noite enxerga menos
    fog.near = this.fogFar * THREE.MathUtils.lerp(0.1, 0.3, this.daylight);
    fog.far = this.fogFar * THREE.MathUtils.lerp(0.62, 1, this.daylight);
    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(0.82, 0.9, this.daylight);
    (this.stars.material as THREE.PointsMaterial).opacity = Math.max(0, 1 - this.daylight * 1.6);
    this.stars.position.copy(focus);

    // postes
    this.lampsOn = h >= LAMPS_ON || h < LAMPS_OFF;
    this.builder.lampMat.emissive.copy(this.lampsOn ? COLORS.lamp : new THREE.Color(0));
    this.builder.lampMat.emissiveIntensity = this.lampsOn ? 2.2 : 0;
    if (this.pools) this.pools.visible = this.lampsOn;
    if (this.lampsOn) {
      const near = [...this.builder.streetLamps].sort((p, q) => p.distanceToSquared(focus) - q.distanceToSquared(focus));
      this.lampLights.forEach((l, i) => {
        const p = near[i];
        if (!p) return;
        l.position.copy(p);
        l.intensity = 40;
      });
    } else {
      for (const l of this.lampLights) l.intensity = 0;
    }

    // janelas das casas: acesas do anoitecer até meia-noite e meia, e das 4h30 até clarear
    const windowsOn = this.daylight < 0.5 && (h >= 17 || h < 0.5 || (h >= 4.5 && h < 7));
    this.windowsOn = windowsOn;
    this.builder.windowMat.emissive.copy(windowsOn ? COLORS.window : new THREE.Color(0));
    this.builder.windowMat.emissiveIntensity = windowsOn ? 1.0 : 0;

    // grilos à noite
    this.crickets.pos.copy(listener);
    this.audio.setOn(this.crickets, true, 0.18 * (1 - this.daylight));
  }
}

function poolTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,190,90,0.55)');
  grad.addColorStop(0.5, 'rgba(255,170,70,0.22)');
  grad.addColorStop(1, 'rgba(255,160,60,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
