import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { Physics } from '../core/Physics';

/**
 * Sistema de interação: todo objeto usável (interruptor, sofá, chuveiro...)
 * se registra aqui com um ponto no mundo e uma lista de ações. A cada quadro
 * o sistema escolhe o objeto mais próximo à frente do jogador e mostra as
 * ações: a 1ª na tecla E (ou botão de ação), a 2ª na tecla R. Com a mira ligada,
 * vale o objeto em que o ponto do meio da tela está.
 */
export interface Action {
  label: string;
  run: () => void;
}

export interface Interactable {
  name: string;
  /** Ponto de interação no mundo. */
  pos: THREE.Vector3;
  /** Distância máxima (horizontal) para usar. */
  radius?: number;
  /** Quem só está de passagem: perde a vez (m) para o que estiver por perto. */
  passagem?: number;
  /** Coisa grande e sólida: o ponto fica até isto (m) para dentro dela. */
  corpo?: number;
  /** Ações disponíveis agora (podem mudar com o estado do objeto). */
  actions: () => Action[];
}

/** De onde sai e para onde vai a linha do ponto do meio da tela. */
export interface Mira {
  de: THREE.Vector3;
  dir: THREE.Vector3;
}

/** Com a mira dá para usar de um pouco mais longe do que só chegando perto. */
const BRACO = 0.35;
const P = new THREE.Vector3();
const Q = new THREE.Vector3();

/** O que dá para usar num lugar à parte (o interior de um serviço): lá dentro só isto vale. */
export class Cena {
  readonly itens: Interactable[] = [];
  readonly cada: ((dt: number) => void)[] = [];
}

export class Interactions {
  private list: Interactable[] = [];
  private updaters: ((dt: number) => void)[] = [];
  /** Dentro de um serviço: vale o que há lá, e não o que está na rua. */
  cena: Cena | null = null;
  current: Interactable | null = null;
  /** Quando o jogador está sentado/deitado, só o objeto em uso responde. */
  locked: Interactable | null = null;
  private ray: RAPIER.Ray;

  constructor(
    private physics: Physics,
    private exclude: () => RAPIER.Collider,
  ) {
    this.ray = new physics.R.Ray({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 });
  }

  add<T extends Interactable>(i: T): T {
    this.list.push(i);
    return i;
  }

  /** O objeto deixou de existir (a entrega foi feita). */
  tira(i: Interactable): void {
    const k = this.list.indexOf(i);
    if (k >= 0) this.list.splice(k, 1);
    if (this.current === i) this.current = null;
  }

  /** Chama `fn` a cada quadro. Devolve como parar. */
  onUpdate(fn: (dt: number) => void): () => void {
    this.updaters.push(fn);
    return () => void (this.updaters = this.updaters.filter((q) => q !== fn));
  }

  update(dt: number, feet: THREE.Vector3, facing: number, mira: Mira | null = null): void {
    for (const u of this.updaters) u(dt);
    if (this.cena) for (const u of this.cena.cada) u(dt);
    if (this.locked) {
      this.current = this.locked;
      return;
    }
    const chest = new THREE.Vector3(feet.x, feet.y + 1.2, feet.z);
    if (mira) {
      this.current = this.miradoPor(mira, feet, chest);
      return;
    }
    const fx = Math.sin(facing);
    const fz = Math.cos(facing);
    let best: Interactable | null = null;
    let bestScore = Infinity;
    for (const it of this.cena?.itens ?? this.list) {
      const dx = it.pos.x - feet.x;
      const dz = it.pos.z - feet.z;
      const dy = it.pos.y - feet.y;
      const dist = Math.hypot(dx, dz);
      if (dist > (it.radius ?? 1.3) || dy < -0.6 || dy > 2.4) continue;
      const dot = dist > 0.01 ? (dx * fx + dz * fz) / dist : 1;
      if (dot < -0.3) continue;
      const score = dist - dot * 0.7 + (it.passagem ?? 0);
      if (score >= bestScore) continue;
      if (it.actions().length === 0) continue;
      if (!this.visible(chest, it.pos, it.corpo)) continue;
      best = it;
      bestScore = score;
    }
    this.current = best;
  }

  /** O objeto ao alcance que está embaixo do ponto (ou o mais perto dele). */
  private miradoPor({ de, dir }: Mira, feet: THREE.Vector3, chest: THREE.Vector3): Interactable | null {
    // (a linha começa a valer na altura do personagem: o que está entre ele e a câmera não conta)
    const t0 = Math.max(0, P.copy(chest).sub(de).dot(dir) - 0.25);
    const inicio = de.clone().addScaledVector(dir, t0);
    this.ray.origin = { x: inicio.x, y: inicio.y, z: inicio.z };
    this.ray.dir = { x: dir.x, y: dir.y, z: dir.z };
    const bate = this.physics.world.castRay(this.ray, 6, true, undefined, undefined, this.exclude());
    const ponto = bate ? inicio.clone().addScaledVector(dir, bate.timeOfImpact) : null;
    let best: Interactable | null = null;
    let bestScore = 1;
    for (const it of this.cena?.itens ?? this.list) {
      const raio = it.radius ?? 1.3;
      const dy = it.pos.y - feet.y;
      if (Math.hypot(it.pos.x - feet.x, it.pos.z - feet.z) > raio + BRACO || dy < -0.6 || dy > 2.4) continue;
      // distância do objeto até a linha, ou até onde ela bate (em coisa grande o ponto do objeto fica longe da linha)
      const t = Math.max(0, P.copy(it.pos).sub(inicio).dot(dir));
      let d = Q.copy(inicio).addScaledVector(dir, t).distanceTo(it.pos);
      if (ponto) d = Math.min(d, ponto.distanceTo(it.pos) * 0.8);
      // coisa grande (carro, gente atrás do balcão) tem mais folga; a que já está na mira não troca à toa
      const folga = 0.5 + Math.max(0, raio - 1.2) * 0.6;
      const score = d / folga - (it === this.current ? 0.12 : 0);
      if (score >= bestScore) continue;
      if (it.actions().length === 0) continue;
      if (!this.visible(chest, it.pos, it.corpo)) continue;
      best = it;
      bestScore = score;
    }
    return best;
  }

  /** Não deixa usar um interruptor do outro lado da parede. */
  private visible(from: THREE.Vector3, to: THREE.Vector3, corpo = 0.5): boolean {
    const dir = to.clone().sub(from);
    const dist = dir.length();
    if (dist < 0.05) return true;
    dir.divideScalar(dist);
    this.ray.origin = { x: from.x, y: from.y, z: from.z };
    this.ray.dir = { x: dir.x, y: dir.y, z: dir.z };
    const hit = this.physics.world.castRay(this.ray, dist, true, undefined, undefined, this.exclude());
    return !hit || hit.timeOfImpact > dist - corpo;
  }

  trigger(index: number): void {
    const a = this.current?.actions()[index];
    if (a) a.run();
  }
}
