import RAPIER from '@dimforge/rapier3d-compat';

export type Rapier = typeof RAPIER;

/**
 * Grupos de colisão (16 bits de "sou deste grupo" e 16 de "bato nestes grupos"). Tudo bate em tudo;
 * o grupo das coisas finas ou que passam (postes, troncos, carros) existe só para o raio da câmera
 * não enxergar: com ele, um poste no caminho puxava a câmera para cima do personagem.
 */
const FINO = 0x0002;
export const GRUPO_FINO = ((FINO << 16) | 0xffff) >>> 0;
/** O que a câmera enxerga: tudo, menos as coisas finas. */
export const CAMERA_VE = ((0xffff << 16) | (0xffff & ~FINO)) >>> 0;
/** Até esta meia largura (m), nos dois lados, a caixa conta como fina (poste, pilar de portão). */
export const MEIO_FINO = 0.3;
/** Até este raio (m), o cilindro conta como fino (poste, tronco). */
export const RAIO_FINO = 0.45;

/** A caixa fica no máximo a esta distância (m) da origem do corpo; mais longe, ela é do lugar antigo. */
const SOLTA = 4;

/** Mundo de física (Rapier). Passo fixo de 60 Hz. */
export class Physics {
  static readonly STEP = 1 / 60;
  world!: RAPIER.World;
  R!: Rapier;
  /** Quando não é nulo, os colisores parados criados agora entram aqui (para tirar tudo de uma vez depois). */
  coleta: RAPIER.Collider[] | null = null;
  /**
   * Quanto do próximo passo já passou neste quadro (0 a 1). A física anda em passos fixos e a tela
   * desenha no ritmo do aparelho: o desenho fica entre o passo anterior e o de agora, senão treme.
   */
  entre = 1;

  async init(): Promise<void> {
    await RAPIER.init();
    this.R = RAPIER;
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    this.world.timestep = Physics.STEP;
  }

  /** Colisor estático em forma de caixa. `size` é o tamanho total, `pos` o centro. */
  addStaticBox(
    size: [number, number, number],
    pos: [number, number, number],
    rotY = 0,
  ): RAPIER.Collider {
    const desc = this.R.ColliderDesc.cuboid(size[0] / 2, size[1] / 2, size[2] / 2).setTranslation(
      pos[0],
      pos[1],
      pos[2],
    );
    if (rotY) {
      desc.setRotation({ x: 0, y: Math.sin(rotY / 2), z: 0, w: Math.cos(rotY / 2) });
    }
    if (size[0] <= 2 * MEIO_FINO && size[2] <= 2 * MEIO_FINO) desc.setCollisionGroups(GRUPO_FINO);
    const c = this.world.createCollider(desc);
    this.coleta?.push(c);
    return c;
  }

  /** Colisor estático de poste, tronco ou coluna. `pos` é o centro. */
  addStaticCylinder(raio: number, altura: number, pos: [number, number, number]): RAPIER.Collider {
    const desc = this.R.ColliderDesc.cylinder(altura / 2, raio).setTranslation(pos[0], pos[1], pos[2]);
    if (raio <= RAIO_FINO) desc.setCollisionGroups(GRUPO_FINO);
    const c = this.world.createCollider(desc);
    this.coleta?.push(c);
    return c;
  }

  /** Rampa sólida (escada): os 8 cantos, em metros do jogo. */
  addRampa(cantos: Float32Array): RAPIER.Collider {
    const c = this.world.createCollider(this.R.ColliderDesc.convexHull(cantos)!);
    this.coleta?.push(c);
    return c;
  }

  /**
   * Vale para bater? O que está desligado ainda aparece nas consultas do Rapier (e, com o corpo desligado, o
   * colisor diz que está ligado), e um corpo mudado de lugar deixa a caixa no lugar antigo até o próximo
   * passo: nesses casos não há nada desenhado ali, e seria uma parede invisível.
   */
  static deVerdade(c: RAPIER.Collider): boolean {
    if (!c.isEnabled()) return false;
    const corpo = c.parent();
    if (!corpo) return true;
    if (!corpo.isEnabled()) return false;
    if (corpo.isFixed()) return true;
    const [a, b] = [c.translation(), corpo.translation()];
    return Math.abs(a.x - b.x) < SOLTA && Math.abs(a.z - b.z) < SOLTA;
  }

  step(): void {
    this.world.step();
  }
}
