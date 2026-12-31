import * as THREE from 'three';
import type { CharacterModel } from '../player/CharacterModel';
import { Mao } from './Mao';
import type { Comida } from './comidas';

const V = THREE.Vector3;
const suave = (t: number) => t * t * (3 - 2 * t);
/** A boca, a partir do osso da cabeça. */
export const BOCA = new V(0, 0.105, 0.117);
const EIXO = new V(1, 0, 0);

/** Onde a peça está, nas medidas do corpo: lugar e giro. */
interface Lugar {
  p: THREE.Vector3;
  q: THREE.Quaternion;
}
interface Passo {
  ate: () => Lugar;
  dura: number;
  /** No meio deste passo acontece isto (a mordida, a garfada). */
  meio?: () => void;
}

/** Giro que põe a ponta (+x) para `d`, com o lado de cima para cima. */
function aponta(d: THREE.Vector3): THREE.Quaternion {
  const x = d.clone().normalize();
  const z = new V().crossVectors(x, new V(0, 1, 0)).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new V().crossVectors(z, x), z));
}

/**
 * Comer ou beber uma coisa: a mão direita pega, leva à boca umas vezes e solta. Só mexe no corpo e
 * na peça; quem chama faz antes a pose de base (em pé ou sentado), a cada quadro.
 */
export class Gesto {
  private passos: Passo[];
  private i = 0;
  private t = 0;
  private tudo = 0;
  private fez = false;
  private de: Lugar;
  private descanso: Lugar;
  private feitas = 0;
  private mao = 0;
  private dedos: Mao;
  acabou = false;

  /** A peça que sobe já está presa no corpo (`look.group`), no lugar de onde sai. `prato`: a comida, nas medidas do corpo. */
  constructor(
    private look: CharacterModel,
    readonly c: Comida,
    private prato: THREE.Vector3,
    private vezes: number,
    private sentado: boolean,
    private aoMorder: (c: Comida) => void = () => {},
  ) {
    const s = c.sobe;
    this.descanso = { p: s.position.clone(), q: s.quaternion.clone() };
    this.de = { p: s.position.clone(), q: s.quaternion.clone() };
    const talher = c.modo === 'talher';
    const morde = () => {
      this.feitas++;
      c.garfada(false);
      c.come(this.feitas / vezes);
      if (c.modo === 'mao' && this.feitas >= vezes) c.sobe.visible = false;
      this.aoMorder(c);
    };
    const L: Passo[] = [{ ate: () => this.descanso, dura: 0.26 }];
    for (let k = 0; k < vezes; k++) {
      if (talher) L.push({ ate: () => this.garfo(k), dura: k ? 0.34 : 0.24, meio: undefined }, { ate: () => this.garfo(k, true), dura: 0.12, meio: () => c.garfada(true) });
      L.push({ ate: () => this.boca(), dura: talher ? 0.38 : k ? 0.34 : 0.42 }, { ate: () => this.boca(), dura: c.bebida ? 0.46 : 0.26, meio: morde });
      if (!talher && k < vezes - 1) L.push({ ate: () => this.meio(), dura: 0.34 });
    }
    if (c.modo !== 'mao') L.push({ ate: () => this.descanso, dura: 0.38 });
    // em pé, da sacola, com calma: a cena toda leva de 2 a 3 segundos
    if (!sentado && !talher) for (const p of L) p.dura *= c.bebida ? 1.04 : 1.42;
    this.passos = L;
    this.dedos = new Mao(look, c, this.boca().q);
  }

  /** Quanto dura (s). */
  get dura(): number {
    return this.passos.reduce((s, p) => s + p.dura, 0) + 0.25;
  }

  private naBoca(): THREE.Vector3 {
    const { look } = this;
    look.group.updateWorldMatrix(true, true);
    return look.group.worldToLocal(look.head.localToWorld(BOCA.clone()));
  }
  private boca(): Lugar {
    const { c } = this;
    const f = this.feitas / this.vezes;
    const tomba = c.modo === 'copo' ? 0.5 + f * 0.75 : c.modo === 'garrafa' ? 1.0 + f * 0.75 : 0.1;
    const q = c.modo === 'mao' || c.modo === 'talher' ? aponta(c.rumo) : new THREE.Quaternion().setFromAxisAngle(EIXO, -tomba);
    return { p: this.naBoca().sub(c.boca().applyQuaternion(q)), q };
  }
  /** Entre uma vez e outra, a mão espera na frente do peito. */
  private meio(): Lugar {
    const b = this.boca();
    const q = this.c.modo === 'mao' ? b.q : new THREE.Quaternion().setFromAxisAngle(EIXO, -0.08);
    return { p: b.p.add(new V(-0.03, -0.15, this.c.modo === 'mao' ? 0.09 : 0.11)), q };
  }
  private garfo(k: number, fundo = false): Lugar {
    const a = k * 2.1;
    const q = aponta(new V(0.42, -0.6, 0.55));
    const ponta = this.prato.clone().add(new V(-0.015 + Math.cos(a) * 0.022, fundo ? 0.002 : 0.035, Math.sin(a) * 0.022));
    return { p: ponta.sub(this.c.boca().applyQuaternion(q)), q };
  }

  /** Um quadro, depois da pose de base. */
  tick(dt: number): void {
    const { look, c } = this;
    this.tudo += dt;
    if (this.acabou) return;
    const fim = this.i >= this.passos.length;
    // o corpo chega um pouco para a frente, e a cabeça acompanha
    const vai = suave(Math.min(1, this.tudo / 0.4)) * (fim ? this.mao : 1);
    const p = this.passos[Math.min(this.i, this.passos.length - 1)];
    look.spine.rotation.x += (this.sentado ? 0.15 : 0.03) * vai;
    look.head.rotation.x += (c.bebida ? -0.08 : 0.1) * vai;
    look.head.rotation.y *= 1 - vai;
    if (!fim) {
      this.t += dt;
      const k = Math.min(1, this.t / p.dura);
      if (!this.fez && k >= 0.5) {
        this.fez = true;
        p.meio?.();
      }
      const ate = p.ate();
      const s = suave(k);
      c.sobe.position.lerpVectors(this.de.p, ate.p, s);
      c.sobe.quaternion.slerpQuaternions(this.de.q, ate.q, s);
      if (k >= 1) {
        this.de = { p: ate.p.clone(), q: ate.q.clone() };
        this.i++;
        this.t = 0;
        this.fez = false;
      }
    }
    this.mao = fim ? Math.max(0, this.mao - dt / 0.25) : Math.min(1, this.mao + dt / 0.24);
    this.dedos.tick(suave(this.mao));
    if (fim && this.mao <= 0) this.larga();
  }

  /** Acabou, ou pularam: a mão do corpo volta. */
  larga(): void {
    if (this.acabou) return;
    this.acabou = true;
    this.dedos.larga();
  }
}
