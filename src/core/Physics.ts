import RAPIER from '@dimforge/rapier3d-compat';

export type Rapier = typeof RAPIER;

/** Mundo de física (Rapier). Passo fixo de 60 Hz. */
export class Physics {
  static readonly STEP = 1 / 60;
  world!: RAPIER.World;
  R!: Rapier;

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
    return this.world.createCollider(desc);
  }

  step(): void {
    this.world.step();
  }
}
