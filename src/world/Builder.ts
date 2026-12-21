import * as THREE from 'three';
import type { Physics } from '../core/Physics';
import { bakeStatics, lookMaterial } from './bake';
import { signTexture, steelDoorTexture, wallTexture } from './textures';

/** Fachada de loja: porta de aço que sobe e desce conforme o horário. */
export interface ShopFront {
  door: THREE.Mesh;
  doorHeight: number;
  /** Fundo da loja (acende por dentro quando aberta). */
  inside: THREE.MeshStandardMaterial;
  /** 0 = fechada (porta embaixo), 1 = aberta (enrolada). */
  open: number;
}

/** Posição e giro de um conjunto de peças (uma casa, uma loja...). */
export interface Frame {
  x: number;
  z: number;
  rotY: number;
}

export interface BoxOpts {
  collide?: boolean;
  shadow?: boolean;
  frame?: Frame;
  rotY?: number;
}

const WORLD: Frame = { x: 0, z: 0, rotY: 0 };

/** Parâmetros que impedem de juntar materiais que só diferem na cor. */
const PLAIN_BLOCKERS = new Set(['map', 'emissive', 'emissiveMap', 'emissiveIntensity', 'transparent', 'opacity', 'alphaTest', 'alphaMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'envMap', 'vertexColors', 'wireframe', 'color']);

/**
 * Ferramentas para montar o cenário em "greybox": cada peça visual pode ter
 * o seu colisor de física correspondente.
 */
export class Builder {
  private mats = new Map<string, THREE.MeshStandardMaterial>();
  private boxGeo = new THREE.BoxGeometry(1, 1, 1);
  /** Lâmpadas dos postes (para o ciclo dia/noite acender). */
  streetLamps: THREE.Vector3[] = [];
  /** Lugares para sentar na rua (cadeiras, bancos): viram interativos depois. */
  seats: { name: string; pos: THREE.Vector3; yaw: number }[] = [];
  /** Sombras de árvore (refrescam no calor). */
  shades: { pos: THREE.Vector3; radius: number }[] = [];
  readonly lampMat = new THREE.MeshStandardMaterial({ color: '#e8d9a6', emissive: '#000000', roughness: 0.5 });
  /** Vidro das janelas das casas (acende à noite). */
  readonly windowMat = new THREE.MeshStandardMaterial({ color: '#2b3a44', roughness: 0.3, emissive: '#000000' });

  /**
   * Peças só de cenário (ninguém guarda a malha para mexer depois): `bake()`
   * junta todas. Quem precisar mexer numa peça cria a malha por conta própria.
   */
  private statics: THREE.Object3D[] = [];

  constructor(
    public scene: THREE.Scene,
    public physics: Physics,
  ) {}

  private add(o: THREE.Object3D): void {
    this.scene.add(o);
    this.statics.push(o);
  }

  /**
   * Junta as peças de cenário por material, em células de `cell` metros
   * (para o corte do que está fora da tela continuar valendo). Chamar uma vez,
   * depois de montar o mundo e antes do primeiro quadro.
   */
  bake(cell = 0): { before: number; after: number } {
    const r = bakeStatics(this.scene, this.statics, cell, (mat) => {
      const m = mat as THREE.MeshStandardMaterial;
      if (!m.isMeshStandardMaterial || m.flatShading) return null;
      const look: [number, number] = [m.roughness, m.metalness];
      if (m.userData.plain) {
        return { key: 'cor|' + m.side, make: () => lookMaterial({ color: '#ffffff', side: m.side }), color: m.color, look };
      }
      // parede pintada: a mesma textura de reboco em branco, tingida pela cor do vértice
      const wall = m.map?.userData.wallColor as string | undefined;
      if (wall && m.userData.plainButMap && m.color.getHex() === 0xffffff) {
        return { key: 'parede|' + m.side, make: () => lookMaterial({ color: '#ffffff', map: wallTexture('#ffffff'), side: m.side }), color: new THREE.Color(wall), look };
      }
      return null;
    });
    this.statics = [];
    return r;
  }

  mat(color: string, extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
    const key = color + JSON.stringify(extra, (_k, v) => (v instanceof THREE.Texture ? v.uuid : v));
    let m = this.mats.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, ...extra });
      // cor lisa, sem textura nem brilho próprio: o bake pode trocar a cor por cor de vértice
      m.userData.plain = !Object.keys(extra).some((k) => PLAIN_BLOCKERS.has(k));
      m.userData.plainButMap = !Object.keys(extra).some((k) => k !== 'map' && PLAIN_BLOCKERS.has(k));
      this.mats.set(key, m);
    }
    return m;
  }

  texMat(tex: THREE.Texture, extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
    return this.mat('#ffffff', { map: tex, ...extra });
  }

  /** Converte uma posição local do conjunto para o mundo. */
  toWorld(f: Frame, lx: number, lz: number): [number, number] {
    const c = Math.cos(f.rotY);
    const s = Math.sin(f.rotY);
    return [f.x + lx * c + lz * s, f.z - lx * s + lz * c];
  }

  /** Caixa: `size` é o tamanho total, `pos` é o centro (local ao frame). */
  box(
    size: [number, number, number],
    pos: [number, number, number],
    material: THREE.Material | THREE.Material[],
    opts: BoxOpts = {},
  ): THREE.Mesh {
    const f = opts.frame ?? WORLD;
    const rot = f.rotY + (opts.rotY ?? 0);
    const [wx, wz] = this.toWorld(f, pos[0], pos[2]);
    const m = new THREE.Mesh(this.boxGeo, material);
    m.scale.set(size[0], size[1], size[2]);
    m.position.set(wx, pos[1], wz);
    m.rotation.y = rot;
    const shadow = opts.shadow ?? true;
    m.castShadow = shadow;
    m.receiveShadow = true;
    this.add(m);
    if (opts.collide ?? true) this.physics.addStaticBox(size, [wx, pos[1], wz], rot);
    return m;
  }

  cylinder(
    radius: number,
    height: number,
    pos: [number, number, number],
    material: THREE.Material,
    opts: BoxOpts & { segments?: number; radiusTop?: number } = {},
  ): THREE.Mesh {
    const f = opts.frame ?? WORLD;
    const [wx, wz] = this.toWorld(f, pos[0], pos[2]);
    const geo = new THREE.CylinderGeometry(opts.radiusTop ?? radius, radius, height, opts.segments ?? 12);
    const m = new THREE.Mesh(geo, material);
    m.position.set(wx, pos[1], wz);
    m.castShadow = opts.shadow ?? true;
    m.receiveShadow = true;
    this.add(m);
    if (opts.collide ?? true) {
      const R = this.physics.R;
      this.physics.world.createCollider(
        R.ColliderDesc.cylinder(height / 2, Math.max(radius, opts.radiusTop ?? 0)).setTranslation(wx, pos[1], wz),
      );
    }
    return m;
  }

  /** Placa plana com textura (letreiro, mural). Não colide. */
  plane(
    w: number,
    h: number,
    pos: [number, number, number],
    tex: THREE.Texture,
    frame: Frame = WORLD,
    rotY = 0,
  ): THREE.Mesh {
    const [wx, wz] = this.toWorld(frame, pos[0], pos[2]);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }),
    );
    m.position.set(wx, pos[1], wz);
    m.rotation.y = frame.rotY + rotY;
    m.receiveShadow = true;
    this.scene.add(m);
    return m;
  }

  /** Janela com grade de ferro, colada na fachada (local z = face). */
  window(f: Frame, lx: number, ly: number, lz: number, w = 1.2, h = 1.0): void {
    this.box([w, h, 0.06], [lx, ly, lz], this.windowMat, { frame: f, collide: false, shadow: false });
    this.box([w + 0.16, 0.08, 0.16], [lx, ly - h / 2 - 0.04, lz + 0.05], this.mat('#d9d4c7'), { frame: f, collide: false });
    const bars = Math.round(w / 0.2);
    const grade = this.mat('#1d2a22', { metalness: 0.4, roughness: 0.6 });
    for (let i = 0; i <= bars; i++) {
      const bx = lx - w / 2 + (i * w) / bars;
      this.box([0.03, h, 0.03], [bx, ly, lz + 0.08], grade, { frame: f, collide: false, shadow: false });
    }
    this.box([w, 0.03, 0.03], [lx, ly + h / 2, lz + 0.08], grade, { frame: f, collide: false, shadow: false });
    this.box([w, 0.03, 0.03], [lx, ly - h / 2, lz + 0.08], grade, { frame: f, collide: false, shadow: false });
  }

  /**
   * Casa térrea. Frente voltada para +z local. `base` é a altura do piso
   * (para casas em cima de calçada alta).
   */
  house(opts: {
    frame: Frame;
    w: number;
    d: number;
    h?: number;
    base?: number;
    color: string;
    roof?: 'laje' | 'telha';
    tank?: 'azul' | 'cinza';
    door?: string;
  }): void {
    const { frame: f, w, d, color } = opts;
    const h = opts.h ?? 3;
    const base = opts.base ?? 0;
    this.box([w, h, d], [0, base + h / 2, 0], this.texMat(wallTexture(color)), { frame: f });
    // porta
    this.box([1, 2.1, 0.08], [-w / 4, base + 1.05, d / 2 + 0.04], this.mat(opts.door ?? '#6b3f22'), { frame: f, collide: false });
    this.window(f, w / 4, base + 1.6, d / 2 + 0.03);

    if ((opts.roof ?? 'laje') === 'laje') {
      // platibanda
      this.box([w, 0.5, 0.15], [0, base + h + 0.25, d / 2 - 0.075], this.texMat(wallTexture(color)), { frame: f });
      if (opts.tank !== undefined) {
        const tankColor = opts.tank === 'azul' ? '#2f6fb5' : '#9a9a94';
        this.cylinder(0.7, 1.0, [w / 4, base + h + 0.5, -d / 4], this.mat(tankColor), { frame: f, radiusTop: 0.8 });
        this.cylinder(0.82, 0.08, [w / 4, base + h + 1.04, -d / 4], this.mat(tankColor), { frame: f, collide: false });
      }
    } else {
      // prisma triangular: cumeeira ao longo de x local, caindo para frente e para trás
      const geo = new THREE.CylinderGeometry(1, 1, 1, 3, 1);
      geo.rotateX(-Math.PI / 2);
      geo.rotateY(Math.PI / 2);
      const roof = new THREE.Mesh(geo, this.mat('#b0532f', { roughness: 0.85 }));
      roof.scale.set(w + 0.4, 0.8, (d + 0.6) / Math.sqrt(3));
      roof.rotation.y = f.rotY;
      const [wx, wz] = this.toWorld(f, 0, 0);
      roof.position.set(wx, base + h + 0.4, wz);
      roof.castShadow = true;
      this.add(roof);
      // colisor simples do telhado (para a câmera não atravessar)
      const [cx, cz] = this.toWorld(f, 0, 0);
      this.physics.addStaticBox([w + 0.4, 0.6, d * 0.7], [cx, base + h + 0.3, cz], f.rotY);
    }
  }

  /** Loja com porta de aço meio aberta e letreiro. Frente para +z local. */
  shop(opts: {
    frame: Frame;
    w: number;
    d: number;
    color: string;
    name: string;
    sub?: string;
    signBg: string;
    signFg: string;
  }): ShopFront {
    const { frame: f, w, d } = opts;
    const h = 3.6;
    // paredes: fundo e laterais; frente com vão da porta de aço
    const wall = this.texMat(wallTexture(opts.color));
    this.box([w, h, d - 0.5], [0, h / 2, -0.25], wall, { frame: f });
    this.box([0.5, h, 0.5], [-w / 2 + 0.25, h / 2, d / 2 - 0.25], wall, { frame: f });
    this.box([0.5, h, 0.5], [w / 2 - 0.25, h / 2, d / 2 - 0.25], wall, { frame: f });
    this.box([w, 0.8, 0.5], [0, h - 0.4, d / 2 - 0.25], wall, { frame: f });
    // porta de aço de enrolar: a geometria tem o topo na origem para "descer" escalando
    const doorGeo = new THREE.BoxGeometry(w - 1, 1, 0.05);
    doorGeo.translate(0, -0.5, 0);
    const door = new THREE.Mesh(doorGeo, this.texMat(steelDoorTexture()));
    const [dx, dz] = this.toWorld(f, 0, d / 2 - 0.4);
    door.position.set(dx, h - 0.8, dz);
    door.rotation.y = f.rotY;
    door.castShadow = true;
    this.scene.add(door);
    this.cylinder(0.25, w - 1, [0, h - 0.65, d / 2 - 0.4], this.mat('#7d8085', { metalness: 0.5 }), { frame: f, collide: false }).rotation.z = Math.PI / 2;
    const inside = new THREE.MeshStandardMaterial({ color: '#1a1712', emissive: '#000000' });
    this.box([w - 1, h - 0.8, 0.05], [0, (h - 0.8) / 2, d / 2 - 0.5], inside, { frame: f, collide: false, shadow: false });
    // letreiro
    this.plane(w - 0.4, (w - 0.4) / 4, [0, h + 0.7, d / 2 + 0.02], signTexture(opts.name, opts.signBg, opts.signFg, opts.sub), f);
    this.box([w - 0.2, (w - 0.4) / 4 + 0.2, 0.1], [0, h + 0.7, d / 2 - 0.04], this.mat('#333'), { frame: f, collide: false });
    return { door, doorHeight: h - 0.8, inside, open: 0 };
  }

  /** Poste de concreto com luminária. Devolve a ponta onde passam os fios. */
  pole(x: number, z: number, armDir = 1): THREE.Vector3 {
    const conc = this.mat('#a8a49b');
    this.cylinder(0.11, 8, [x, 4, z], conc, { radiusTop: 0.08, segments: 6 });
    this.box([0.08, 0.08, 1.4], [x, 7.2, z + armDir * 0.6], this.mat('#555'), { collide: false });
    this.box([0.3, 0.12, 0.45], [x, 7.15, z + armDir * 1.3], this.lampMat, { collide: false });
    this.streetLamps.push(new THREE.Vector3(x, 7.05, z + armDir * 1.3));
    this.box([1.2, 0.1, 0.1], [x, 7.7, z], conc, { collide: false });
    return new THREE.Vector3(x, 7.75, z);
  }

  /** Fios de luz entre postes, com barriga. */
  wires(points: THREE.Vector3[]): void {
    const mat = new THREE.LineBasicMaterial({ color: '#141414' });
    for (let i = 0; i < points.length - 1; i++) {
      for (const off of [-0.5, 0, 0.5]) {
        const a = points[i].clone().add(new THREE.Vector3(off, 0, 0));
        const b = points[i + 1].clone().add(new THREE.Vector3(off, 0, 0));
        const mid = a.clone().lerp(b, 0.5);
        mid.y -= 0.6 + Math.abs(off) * 0.4;
        const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
        const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(16));
        this.add(new THREE.Line(geo, mat));
      }
    }
  }

  /** Coqueiro: tronco curvo e folhas caídas. */
  coconutTree(x: number, z: number, height = 7, lean = 0.6): void {
    const trunk = this.mat('#8a7458');
    const segs = 6;
    let px = x;
    let py = 0;
    const dirA = (x * 13 + z * 7) % (Math.PI * 2);
    const dx = Math.cos(dirA);
    const dz = Math.sin(dirA);
    let pz = z;
    for (let i = 0; i < segs; i++) {
      const t = (i + 1) / segs;
      const nx = x + dx * lean * t * t * 2;
      const nz = z + dz * lean * t * t * 2;
      const ny = height * t;
      const len = Math.hypot(nx - px, ny - py, nz - pz);
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.17 - t * 0.04, 0.2 - t * 0.04, len, 7), trunk);
      seg.position.set((px + nx) / 2, (py + ny) / 2, (pz + nz) / 2);
      seg.lookAt(nx, ny, nz);
      seg.rotateX(Math.PI / 2);
      seg.castShadow = true;
      this.add(seg);
      px = nx;
      py = ny;
      pz = nz;
    }
    this.physics.world.createCollider(this.physics.R.ColliderDesc.cylinder(1.5, 0.22).setTranslation(x, 1.5, z));
    const leaf = this.mat('#3f8a3a', { side: THREE.DoubleSide });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 3.2, 1, 4), leaf);
      const pos = frond.geometry.attributes.position as THREE.BufferAttribute;
      for (let v = 0; v < pos.count; v++) {
        const yy = pos.getY(v) + 1.6; // 0..3.2
        pos.setZ(v, -0.12 * yy * yy);
        pos.setX(v, pos.getX(v) * (1 - yy / 3.6));
      }
      frond.geometry.computeVertexNormals();
      frond.geometry.translate(0, 1.6, 0);
      frond.rotation.order = 'YXZ';
      frond.rotation.y = a;
      frond.rotation.x = -Math.PI / 2 + 0.5;
      frond.position.set(px, py, pz);
      frond.castShadow = true;
      this.add(frond);
    }
    for (let i = 0; i < 4; i++) {
      const coco = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), this.mat('#5b6b2a'));
      coco.position.set(px + Math.cos(i * 1.6) * 0.25, py - 0.25, pz + Math.sin(i * 1.6) * 0.25);
      this.add(coco);
    }
  }

  /** Árvore de copa larga (castanhola / mangueira). */
  shadeTree(x: number, z: number, scale = 1): void {
    this.shades.push({ pos: new THREE.Vector3(x, 0, z), radius: 3.2 * scale });
    this.cylinder(0.25 * scale, 2.6 * scale, [x, 1.3 * scale, z], this.mat('#6e5a43'), { segments: 7 });
    const crown = this.mat('#4f8f3c');
    const r = (n: number) => Math.sin(x * 12.9 + z * 78.2 + n) * 0.5 + 0.5;
    for (let i = 0; i < 5; i++) {
      const s = new THREE.Mesh(new THREE.IcosahedronGeometry((1.3 + r(i) * 0.6) * scale, 0), crown);
      s.position.set(x + (r(i + 1) - 0.5) * 2 * scale, (3.4 + r(i + 2) * 0.9) * scale, z + (r(i + 3) - 0.5) * 2 * scale);
      s.castShadow = true;
      this.add(s);
    }
  }

  /** Orelhão. */
  payphone(x: number, z: number, rotY: number): void {
    this.cylinder(0.06, 2.2, [x, 1.1, z], this.mat('#777'), { segments: 6 });
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.75, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2.2),
      this.mat('#f08a24', { side: THREE.DoubleSide }),
    );
    shell.scale.set(1, 1.25, 1);
    shell.position.set(x, 1.55, z);
    shell.rotation.set(-0.35, rotY, 0, 'YXZ');
    shell.castShadow = true;
    this.add(shell);
    const f: Frame = { x, z, rotY };
    this.box([0.25, 0.45, 0.15], [0, 1.45, 0.12], this.mat('#d8d8d0'), { frame: f, collide: false });
  }

  /** Ponto de ônibus de concreto. */
  busStop(x: number, z: number, rotY: number): void {
    const f: Frame = { x, z, rotY };
    const c = this.mat('#c2bdb2');
    this.box([3.2, 0.15, 1.6], [0, 2.6, 0], c, { frame: f });
    this.box([0.15, 2.6, 0.15], [-1.4, 1.3, -0.6], c, { frame: f });
    this.box([0.15, 2.6, 0.15], [1.4, 1.3, -0.6], c, { frame: f });
    this.box([2.8, 0.1, 0.45], [0, 0.48, -0.45], c, { frame: f });
    this.box([3.0, 1.2, 0.08], [0, 1.6, -0.75], this.mat('#d9cf9f'), { frame: f });
    for (const lx of [-0.9, 0, 0.9]) {
      const [wx, wz] = this.toWorld(f, lx, -0.4);
      this.seats.push({ name: 'Banco do ponto de ônibus', pos: new THREE.Vector3(wx, 0.57, wz), yaw: rotY });
    }
  }

  /** Carro popular estacionado (só cenário por enquanto). */
  parkedCar(x: number, z: number, rotY: number, color: string, kind: 'popular' | 'kombi' = 'popular'): void {
    const f: Frame = { x, z, rotY };
    const body = this.mat(color, { roughness: 0.4, metalness: 0.2 });
    const glass = this.mat('#22303a', { roughness: 0.2 });
    if (kind === 'kombi') {
      this.box([1.8, 1.0, 4.3], [0, 0.85, 0], body, { frame: f });
      this.box([1.78, 0.9, 4.28], [0, 1.8, 0], this.mat('#f2efe6'), { frame: f });
      this.box([1.82, 0.5, 4.0], [0, 1.85, -0.1], glass, { frame: f, collide: false });
    } else {
      this.box([1.65, 0.65, 3.7], [0, 0.65, 0], body, { frame: f });
      this.box([1.5, 0.6, 1.9], [0, 1.25, -0.2], body, { frame: f });
      this.box([1.52, 0.45, 1.7], [0, 1.27, -0.2], glass, { frame: f, collide: false });
    }
    const tire = this.mat('#1b1b1b');
    for (const [wx, wz] of [
      [-0.8, 1.2],
      [0.8, 1.2],
      [-0.8, -1.2],
      [0.8, -1.2],
    ]) {
      const [px, pz] = this.toWorld(f, wx, wz);
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12), tire);
      t.rotation.set(0, rotY, Math.PI / 2, 'YXZ');
      t.position.set(px, 0.32, pz);
      t.castShadow = true;
      this.add(t);
    }
  }

  /** Cadeira de fio plástico ("cadeira de macarrão") na calçada. Só visual. */
  plasticChair(x: number, y: number, z: number, rotY: number, color: string): void {
    const f: Frame = { x, z, rotY };
    const m = this.mat(color, { roughness: 0.5 });
    this.box([0.5, 0.05, 0.5], [0, y + 0.45, 0], m, { frame: f, collide: false });
    this.box([0.5, 0.55, 0.05], [0, y + 0.75, -0.25], m, { frame: f, collide: false });
    for (const [lx, lz] of [
      [-0.22, -0.22],
      [0.22, -0.22],
      [-0.22, 0.22],
      [0.22, 0.22],
    ]) {
      this.box([0.04, 0.45, 0.04], [lx, y + 0.22, lz], m, { frame: f, collide: false });
    }
    this.seats.push({ name: 'Cadeira de plástico', pos: new THREE.Vector3(x, y + 0.5, z), yaw: rotY });
  }
}
