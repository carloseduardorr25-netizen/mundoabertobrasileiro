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

/** Quanto andar para o alvo neste quadro: a mesma suavidade em qualquer ritmo de tela. */
const suave = (dt: number, ritmo: number): number => 1 - Math.exp(-dt * ritmo);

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
  /** Velocidade escolhida nos ajustes. */
  giro = 1;
  private ombro = OMBRO;
  /** A câmera em relação ao alvo: ela anda grudada nele, e só o giro e a distância são suavizados. */
  private current = new THREE.Vector3();
  private rel = new THREE.Vector3();
  /** Altura do alvo já sem os degrauzinhos do chão. */
  private alto = 0;
  /** Tempo (s) que ela ainda espera antes de se afastar da parede ou de voltar para o ombro. */
  private espera = 0;
  private esperaOmbro = 0;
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
    const sens = 0.0024 * this.sens * this.giro;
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
    this.distance += (wantNow - this.distance) * suave(dt, 4);
    // ponto que a câmera mira: um pouco acima da cabeça e para o lado (ombro). Com parede do lado
    // o ombro encolhe: senão a mira entrava na parede e a câmera pulava para dentro do boneco
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    // (degrau, meio-fio e calçamento não sacodem a vista; queda, pulo grande e teletransporte acompanham na hora)
    const falta = target.y - this.alto;
    this.alto = this.initialized && Math.abs(falta) < 1.2 ? this.alto + falta * suave(dt, 11) : target.y;
    const alto = target.clone().setY(this.alto + 0.75);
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
      if (!this.enxerga(cabeca, m)) this.esperaOmbro = 0.5;
      // (na dúvida fica: trocando de ombro a cada quadro, a vista balança)
      if (this.esperaOmbro > 0) ombro = 0;
      this.esperaOmbro -= dt;
    }
    if (!this.initialized) {
      this.puxada = 0;
      this.ombro = ombro;
    }
    const ate = Math.min(this.ombro, quer);
    this.ombro = ate + (ombro - ate) * suave(dt, ombro < ate ? 9 : 4);
    const pivot = mira(this.ombro);

    // parede atrás: chega perto num instante (uns 5 quadros, sem corte seco); passou a quina, espera um pouco e volta devagar (senão ela
    // fica indo e vindo a cada janela, poste e muro)
    const cabe = Math.max(PERTO, this.livreBola(pivot, back, this.distance));
    const presa = cabe < this.distance - 0.001;
    const puxa = this.distance - cabe;
    if (puxa > this.puxada - 0.02) this.espera = 0.35;
    else this.espera -= dt;
    if (puxa > this.puxada) this.puxada = this.initialized ? this.puxada + (puxa - this.puxada) * suave(dt, 22) : puxa;
    else if (this.espera <= 0) this.puxada = Math.max(puxa, this.puxada * (1 - suave(dt, 3.5)));
    const desired = pivot.clone().addScaledVector(back, Math.max(PERTO, this.distance - this.puxada));
    if (!this.initialized) {
      this.rel.copy(desired).sub(alto);
      this.initialized = true;
    } else {
      // o giro é suave, sem ficar para trás de quem anda (com o ritmo da tela mudando, isso tremia);
      // e nunca fica atrás de uma parede durante a suavização
      this.rel.lerp(desired.sub(alto), presa ? 1 : suave(dt, 24));
    }
    this.current.copy(alto).add(this.rel);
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
