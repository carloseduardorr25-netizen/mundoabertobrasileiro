import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { CAMERA_VE, type Physics } from '../core/Physics';
import type { Input } from '../core/Input';

/** A mira fica este tanto para a direita do personagem (por cima do ombro). */
const OMBRO = 0.45;
/** Distância que a mira guarda das paredes dos lados (na direita, onde fica o ombro, e na esquerda). */
const FOLGA_DIREITA = 0.4;
const FOLGA_ESQUERDA = 0.3;
/** A câmera é uma bola deste raio: nenhuma parede chega mais perto da lente que isto. */
const BOLA = 0.2;
/** O mais perto que a câmera chega da mira (sem espaço atrás, a vista é a dos olhos do personagem). */
const PERTO = 0.05;
/** Começo da vista (m): normal; com parede do lado da lente (senão ela aparece cortada); voando. */
const LENTE = 0.25;
const LENTE_APERTADA = 0.1;
const LENTE_VOO = 1;
const CANTOS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const SEM_GIRO = { x: 0, y: 0, z: 0, w: 1 };

/**
 * Câmera em terceira pessoa por cima do ombro. O mouse gira (com o ponteiro
 * travado), a rodinha aproxima ou afasta. Se tiver parede entre o boneco e a
 * câmera, ela chega mais perto para não atravessar. Poste, tronco, gente e
 * carro não contam (ver `CAMERA_VE`): a câmera passa por eles.
 */
export class ThirdPersonCamera {
  yaw = 0;
  pitch = -0.25;
  private distance = 4.8;
  private wanted = 4.8;
  /** Teto da distância sem mexer no que o jogador escolheu (com a mira ligada a câmera chega perto). */
  perto = Infinity;
  /** Quanto a parede está puxando a câmera para perto (m): some aos poucos depois da quina. */
  private puxada = 0;
  /** Quanto a vista gira com o dedo ou o mouse (menos com a luneta). */
  sens = 1;
  private ombro = OMBRO;
  private current = new THREE.Vector3();
  private initialized = false;
  /** Dirigindo: a câmera volta sozinha para trás do veículo. */
  follow: number | null = null;
  /** Distância mínima enquanto dirige (carro precisa de mais). */
  minDistance = 0;
  /** Distância máxima da rodinha/pinça (voando dá para afastar mais). */
  maxDistance = 9;
  /** Quanto dá para olhar para baixo (voando, quase na vertical). */
  minPitch = -1.2;
  /** Voando alto: nada chega perto da lente. */
  nasAlturas = false;
  private idle = 0;

  constructor(
    public camera: THREE.PerspectiveCamera,
    private physics: Physics,
    private exclude: RAPIER.Collider,
  ) {}

  /** Pula direto para o lugar certo no próximo quadro (depois de um teletransporte). */
  snap(): void {
    this.initialized = false;
  }

  /** Quantos metros livres de parede a partir de um ponto (até `max`). */
  private livre(o: THREE.Vector3, d: THREE.Vector3, max: number): number {
    const R = this.physics.R;
    const hit = this.physics.world.castRay(new R.Ray(o, d), max, true, undefined, CAMERA_VE, this.exclude);
    return hit ? hit.timeOfImpact : max;
  }

  /** O mesmo, para a bola da câmera passar inteira. */
  private livreBola(o: THREE.Vector3, d: THREE.Vector3, max: number): number {
    const R = this.physics.R;
    const hit = this.physics.world.castShape(o, SEM_GIRO, d, new R.Ball(BOLA), 0, max, false, undefined, CAMERA_VE, this.exclude);
    return hit ? hit.time_of_impact : max;
  }

  /** Dá para ver um ponto do outro, sem parede no meio? */
  private enxerga(a: THREE.Vector3, b: THREE.Vector3): boolean {
    const d = b.clone().sub(a);
    const len = d.length();
    return len < 0.01 || this.livre(a, d.divideScalar(len), len) >= len;
  }

  update(dt: number, input: Input, target: THREE.Vector3): void {
    const { dx, dy, wheel } = input.consumeMouse();
    const sens = 0.0024 * this.sens;
    this.yaw -= dx * sens;
    this.pitch -= dy * sens;
    // Z/C também giram (útil sem mouse)
    this.yaw += input.axis(['KeyC'], ['KeyZ']) * dt * 2.2;
    if (Math.abs(dx) + Math.abs(dy) > 0.5 || input.isDown('KeyC') || input.isDown('KeyZ')) this.idle = 0;
    else this.idle += dt;
    if (this.follow !== null && this.idle > 1.2) {
      let d = this.follow - this.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.yaw += d * Math.min(1, dt * 2.5);
      this.pitch += (-0.28 - this.pitch) * Math.min(1, dt * 1.5);
    }
    this.pitch = THREE.MathUtils.clamp(this.pitch, this.minPitch, 0.6);
    this.wanted = THREE.MathUtils.clamp(this.wanted + wheel * (this.wanted > 9 ? 2.5 : 0.6), 2, this.maxDistance);
    const wantNow = Math.min(this.perto, Math.max(this.wanted, this.minDistance));
    this.distance += (wantNow - this.distance) * Math.min(1, dt * 4);
    // ponto que a câmera mira: um pouco acima da cabeça e para o lado (ombro). Com parede do lado
    // o ombro encolhe: senão a mira entrava na parede e a câmera pulava para dentro do boneco
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const alto = target.clone();
    alto.y += 0.75;
    const naDireita = this.livre(alto, right, OMBRO + FOLGA_DIREITA) - FOLGA_DIREITA;
    const naEsquerda = this.livre(alto, right.clone().negate(), OMBRO) - FOLGA_ESQUERDA;
    const quer = Math.min(OMBRO, Math.max(naDireita, -Math.max(0, naEsquerda)));

    // direção da câmera para trás da mira
    const back = new THREE.Vector3(
      Math.sin(this.yaw) * Math.cos(this.pitch),
      -Math.sin(this.pitch),
      Math.cos(this.yaw) * Math.cos(this.pitch),
    );
    const mira = (ombro: number) => alto.clone().addScaledVector(right, ombro);
    // na quina de uma casa a mira do ombro vê o outro lado, mas o personagem fica escondido: olha por cima da cabeça
    let ombro = quer;
    if (quer > 0.05) {
      const m = mira(quer);
      m.addScaledVector(back, this.livreBola(m, back, this.distance));
      const cabeca = target.clone();
      cabeca.y += 0.5;
      if (!this.enxerga(cabeca, m)) ombro = 0;
    }
    if (!this.initialized) {
      this.puxada = 0;
      this.ombro = ombro;
    }
    const ate = Math.min(this.ombro, quer);
    this.ombro = ate + (ombro - ate) * Math.min(1, dt * (ombro < ate ? 12 : 5));
    const pivot = mira(this.ombro);

    // parede atrás: chega perto na hora; passou a quina, volta aos poucos (senão a câmera fica pulando)
    const cabe = Math.max(PERTO, this.livreBola(pivot, back, this.distance));
    const presa = cabe < this.distance - 0.001;
    this.puxada = Math.max(this.distance - cabe, this.puxada * (1 - Math.min(1, dt * 5)));
    const desired = pivot.clone().addScaledVector(back, Math.max(PERTO, this.distance - this.puxada));
    if (!this.initialized) {
      this.current.copy(desired);
      this.initialized = true;
    } else {
      // segue rápido, mas sem tremer
      this.current.lerp(desired, Math.min(1, dt * 18));
      // nunca fica atrás de uma parede durante a suavização
      if (presa) this.current.copy(desired);
    }
    this.camera.position.copy(this.current);
    // (olha para um ponto além da mira: com a câmera colada nela a vista não vira de repente)
    this.camera.lookAt(pivot.addScaledVector(back, -2));
    this.ajustaLente(back, right);
  }

  /** Onde a vista começa: mais perto com uma parede do lado da lente; voando, mais longe (o fundo fica mais firme). */
  private ajustaLente(back: THREE.Vector3, right: THREE.Vector3): void {
    const c = this.camera;
    let near = LENTE;
    if (this.nasAlturas) near = LENTE_VOO;
    else {
      // os quatro cantos do começo da vista estão livres?
      const alta = LENTE * Math.tan(THREE.MathUtils.degToRad(c.fov / 2));
      const cima = back.clone().cross(right);
      const livre = CANTOS.every(([x, y]) =>
        this.enxerga(this.current, this.current.clone().addScaledVector(back, -LENTE).addScaledVector(right, x * alta * c.aspect).addScaledVector(cima, y * alta)),
      );
      if (!livre) near = LENTE_APERTADA;
    }
    if (near === c.near) return;
    c.near = near;
    c.updateProjectionMatrix();
  }
}
