import * as THREE from 'three';

/** Roupa e aparência do boneco greybox. */
export interface Outfit {
  name: string;
  shirt: string;
  stripe: string;
  shorts: string;
  cap: string | null;
  sandal?: string;
  /** Sem camisa (o calor de Fortaleza!). */
  shirtless?: boolean;
}

export interface Look {
  skin: string;
  hair: string;
  outfit: Outfit;
  /** Barriga um pouco maior (para NPCs). */
  belly?: boolean;
  /** Bigode. */
  mustache?: boolean;
}

export const OUTFITS: Outfit[] = [
  { name: 'Camisa do Verdão', shirt: '#1f8f3a', stripe: '#ffffff', shorts: '#2f4f86', cap: '#d63a2f' },
  { name: 'Regata branca', shirt: '#f2f2ee', stripe: '#f2f2ee', shorts: '#3a3a3a', cap: null },
  { name: 'Camisa de surfe', shirt: '#2c9fd6', stripe: '#ffd21f', shorts: '#e98d2f', cap: '#1d1d1d' },
  { name: 'Camisa do Tubarão', shirt: '#1d3f8f', stripe: '#d62f2f', shorts: '#f2f2ee', cap: '#1d3f8f' },
  { name: 'Sem camisa (calor!)', shirt: '#b07a52', stripe: '#b07a52', shorts: '#2f4f86', cap: null, shirtless: true },
];

/** Uniforme de quem trabalha na padaria (camisa branca e touca). */
export const UNIFORME_PADARIA: Outfit = { name: 'Uniforme da padaria', shirt: '#f7f7f2', stripe: '#c62828', shorts: '#2f2f2f', cap: '#ffffff', sandal: '#1d1d1d' };

/**
 * Boneco simples em blocos, usado pelo jogador e pelos NPCs. A origem fica
 * nos pés; frente para +z.
 */
export class CharacterModel {
  readonly group = new THREE.Group();
  legL!: THREE.Object3D;
  legR!: THREE.Object3D;
  armL!: THREE.Object3D;
  armR!: THREE.Object3D;
  private skin: THREE.MeshStandardMaterial;
  private shirt = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  private sleeve = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  private stripe = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  private shorts = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  private capMat = new THREE.MeshStandardMaterial({ roughness: 0.7 });
  private sandal = new THREE.MeshStandardMaterial({ roughness: 0.6 });
  private capParts: THREE.Mesh[] = [];
  private hairPart: THREE.Mesh;

  constructor(look: Look) {
    this.skin = new THREE.MeshStandardMaterial({ color: look.skin, roughness: 0.7 });
    const hair = new THREE.MeshStandardMaterial({ color: look.hair, roughness: 0.9 });
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    const g = this.group;
    const bw = look.belly ? 0.56 : 0.5;
    const bd = look.belly ? 0.36 : 0.28;
    add(new THREE.BoxGeometry(bw, 0.6, bd), this.shirt, g, 0, 1.15, 0);
    add(new THREE.BoxGeometry(bw + 0.01, 0.08, bd + 0.01), this.stripe, g, 0, 1.2, 0);
    add(new THREE.BoxGeometry(0.48, 0.22, 0.27), this.shorts, g, 0, 0.78, 0);
    add(new THREE.BoxGeometry(0.34, 0.36, 0.32), this.skin, g, 0, 1.68, 0);
    this.hairPart = add(new THREE.BoxGeometry(0.35, 0.08, 0.33), hair, g, 0, 1.87, -0.01);
    this.capParts.push(
      add(new THREE.BoxGeometry(0.36, 0.12, 0.34), this.capMat, g, 0, 1.88, 0),
      add(new THREE.BoxGeometry(0.3, 0.04, 0.2), this.capMat, g, 0, 1.83, 0.24),
    );
    const eye = new THREE.MeshStandardMaterial({ color: '#1a1a1a' });
    add(new THREE.BoxGeometry(0.05, 0.05, 0.02), eye, g, -0.08, 1.7, 0.165);
    add(new THREE.BoxGeometry(0.05, 0.05, 0.02), eye, g, 0.08, 1.7, 0.165);
    if (look.mustache) add(new THREE.BoxGeometry(0.16, 0.035, 0.02), hair, g, 0, 1.6, 0.165);

    const limb = (x: number, y: number, len: number, w: number, mat: THREE.Material, foot?: THREE.Material) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, y, 0);
      add(new THREE.BoxGeometry(w, len, w), mat, pivot, 0, -len / 2, 0);
      if (foot) add(new THREE.BoxGeometry(w + 0.02, 0.04, w + 0.14), foot, pivot, 0, -len, 0.05);
      g.add(pivot);
      return pivot;
    };
    this.legL = limb(-0.13, 0.7, 0.68, 0.17, this.skin, this.sandal);
    this.legR = limb(0.13, 0.7, 0.68, 0.17, this.skin, this.sandal);
    this.armL = limb(-(bw / 2 + 0.07), 1.42, 0.6, 0.13, this.skin);
    this.armR = limb(bw / 2 + 0.07, 1.42, 0.6, 0.13, this.skin);
    add(new THREE.BoxGeometry(0.16, 0.18, 0.16), this.sleeve, this.armL, 0, -0.08, 0);
    add(new THREE.BoxGeometry(0.16, 0.18, 0.16), this.sleeve, this.armR, 0, -0.08, 0);
    this.setOutfit(look.outfit);
  }

  /** Roupa que está vestindo agora. */
  outfit!: Outfit;

  setOutfit(o: Outfit): void {
    this.outfit = o;
    const skin = this.skin.color;
    this.shirt.color.set(o.shirtless ? skin : new THREE.Color(o.shirt));
    this.sleeve.color.copy(o.shirtless || o.name === 'Regata branca' ? skin : new THREE.Color(o.shirt));
    this.stripe.color.set(o.shirtless ? skin : new THREE.Color(o.stripe));
    this.shorts.color.set(o.shorts);
    this.sandal.color.set(o.sandal ?? '#f2d21b');
    for (const p of this.capParts) p.visible = !!o.cap;
    this.hairPart.visible = !o.cap;
    if (o.cap) this.capMat.color.set(o.cap);
  }

  /** Passos (balança braços e pernas). */
  walk(t: number): void {
    const s = Math.sin(t * 8) * 0.55;
    this.legL.rotation.x = s;
    this.legR.rotation.x = -s;
    this.armL.rotation.x = -s * 0.7;
    this.armR.rotation.x = s * 0.7;
  }

  /** Pose parada (braços soltos, pernas retas). */
  idle(t: number): void {
    const b = Math.sin(t * 1.6) * 0.04;
    this.armL.rotation.x = b;
    this.armR.rotation.x = -b;
    this.legL.rotation.x = this.legR.rotation.x = 0;
  }
}
