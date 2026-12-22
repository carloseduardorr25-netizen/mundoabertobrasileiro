import * as THREE from 'three';
import type { Physics } from '../core/Physics';
import { Atlas } from './atlas';
import { bakeStatics, juntaObjeto, juntaPlacas } from './bake';
import type { Comodo } from './comodos';
import { fotografa, type Retrato } from './dentro/foto';
import { Sala, type MedidaDaSala, type Vao } from './dentro/sala';
import { Kit } from './Kit';
import { CAMADA_SOMBRA } from './city/sombras';
import { wallTexture } from './textures';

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
 * Ferramentas para montar o cenário feito à mão (o começo do jogo, os interiores): cada peça
 * visual pode ter o seu colisor de física. Paredes de fora, muretas e degraus usam o `kit`, com
 * as texturas das construções da cidade.
 */
export class Builder {
  private mats = new Map<string, THREE.MeshStandardMaterial>();
  private boxGeo = new THREE.BoxGeometry(1, 1, 1);
  /** Peças com o acabamento das construções da cidade (uma malha só). */
  readonly kit: Kit;
  /** Interiores: só são desenhados quando dá para ver lá dentro. */
  readonly comodos: Comodo[] = [];
  /** Interiores com os móveis e o piso numa malha só e a luz já calculada. */
  readonly salas: Sala[] = [];
  /** Lugares para sentar na rua (cadeiras, bancos): viram interativos depois. */
  seats: { name: string; pos: THREE.Vector3; yaw: number }[] = [];

  /**
   * Peças só de cenário (ninguém guarda a malha para mexer depois): `bake()`
   * junta todas. Quem precisar mexer numa peça cria a malha por conta própria.
   */
  private statics: THREE.Object3D[] = [];
  /** Cômodo de tudo que está sendo criado agora (ver `em`), ou -1. */
  private atual = -1;
  /** Letreiros, cartazes e plaquinhas: viram uma malha só, com os desenhos numa imagem. */
  private placas: THREE.Mesh[] = [];
  /** Desenhos do que se vê pelas portas abertas (e na frente dos interiores que não aparecem de longe). */
  private fundos: { m: THREE.Mesh; tampa: Comodo | null }[] = [];
  /** Paredes e tetos que seguram o sol do lado de fora dos interiores (ver `casca`). */
  private cascas: THREE.Matrix4[] = [];

  constructor(
    public scene: THREE.Scene,
    public physics: Physics,
  ) {
    this.kit = new Kit(physics);
  }

  private add(o: THREE.Object3D): void {
    this.scene.add(o);
    this.statics.push(o);
    if (this.atual >= 0) o.userData.comodo = this.atual;
  }

  /** Põe na cena peças feitas por fora que nunca vão se mexer (entram na junção do cenário). */
  fixa(...os: THREE.Object3D[]): void {
    for (const o of os) this.add(o);
  }

  /** Põe na cena um objeto que se mexe inteiro, com as peças de cor lisa numa malha só. */
  movel(g: THREE.Object3D, soltas: THREE.Object3D[] = []): void {
    juntaObjeto(g, soltas);
    this.scene.add(g);
  }

  /** Tudo que `fn` criar é do cômodo, até as paredes (que senão contam como de fora). */
  em(c: Comodo, fn: () => void): void {
    const antes = this.atual;
    this.atual = this.comodos.indexOf(c);
    fn();
    this.atual = antes;
  }

  /**
   * Parede ou teto de um interior, só para fazer sombra. A sombra comum guarda o lado de trás de
   * cada peça, e no encontro da parede com o teto esse lado fica colado no que devia escurecer: o
   * sol vaza numa faixa clara. Estas caixas guardam o lado do sol e são um pouco mais finas (`fino`)
   * que a parede de verdade, para não manchar o reboco.
   */
  casca(size: [number, number, number], pos: [number, number, number], fino: 'x' | 'y' | 'z'): void {
    const s = new THREE.Vector3(...size);
    s[fino] -= 0.04;
    this.cascas.push(new THREE.Matrix4().makeScale(s.x, s.y, s.z).setPosition(...pos));
  }

  /** Cria a sala de um cômodo (tudo que for parado dentro dela entra na malha dela). */
  sala(c: Comodo, o: MedidaDaSala): Sala {
    const s = new Sala(c, o);
    this.salas.push(s);
    return s;
  }

  /** A sala onde fica o ponto. */
  salaEm(p: { x: number; y: number; z: number }): Sala | null {
    return this.salas.find((s) => s.dentro(p)) ?? null;
  }

  /** O que se vê pela porta ou janela quando o interior não é desenhado: uma foto dele, tirada no `bake`. */
  retrato(sala: Sala, vao: Vao, junto: Sala[] = [], prof = 0.02): void {
    const tela = document.createElement('canvas');
    const [w, h] = [vao.a1 - vao.a0, vao.y1 - vao.y0];
    const k = Math.min(64, 380 / w);
    tela.width = Math.round(w * k);
    tela.height = Math.round(h * k);
    this.retratos.push({ sala, vao, junto, tela });
    const t = new THREE.CanvasTexture(tela);
    t.colorSpace = THREE.SRGBColorSpace;
    const { o } = sala;
    const naX = vao.eixo === 'x';
    const fora = Math.sign(vao.p - (naX ? (o.x0 + o.x1) / 2 : (o.z0 + o.z1) / 2));
    const meio = (vao.a0 + vao.a1) / 2;
    const p = vao.p - fora * prof;
    this.fundo(w, h, naX ? [p, (vao.y0 + vao.y1) / 2, meio] : [meio, (vao.y0 + vao.y1) / 2, p], t, sala.comodo, naX ? (fora * Math.PI) / 2 : fora > 0 ? 0 : Math.PI);
  }
  private retratos: Retrato[] = [];

  private fechaSalas(): void {
    for (const s of this.salas) {
      for (const m of s.fecha()) {
        s.comodo.malhas.push(m);
        this.scene.add(m);
      }
    }
  }

  private fazCascas(): void {
    if (!this.cascas.length) return;
    const m = new THREE.InstancedMesh(this.boxGeo, new THREE.MeshBasicMaterial({ shadowSide: THREE.FrontSide }), this.cascas.length);
    this.cascas.forEach((c, i) => m.setMatrixAt(i, c));
    m.computeBoundingSphere();
    m.castShadow = true;
    m.layers.set(CAMADA_SOMBRA);
    m.matrixAutoUpdate = false;
    m.name = 'sombra das paredes';
    m.userData.sempre = true;
    this.scene.add(m);
    this.cascas = [];
  }

  /**
   * Junta as peças de cenário por material (o que está dentro de um cômodo fica separado, para
   * sumir de longe). Chamar uma vez, depois de montar o mundo e antes do primeiro quadro.
   */
  bake(acabamento: THREE.Material, renderer: THREE.WebGLRenderer): { before: number; after: number } {
    const kit = this.kit.pb.geometry();
    if (kit) {
      const m = new THREE.Mesh(kit, acabamento);
      m.castShadow = m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      m.name = 'cenario';
      this.scene.add(m);
    }
    this.fechaSalas();
    fotografa(renderer, this.scene, this.retratos);
    this.retratos = [];
    const placas = this.placas.filter((m) => m.parent === this.scene && m.visible);
    juntaPlacas(this.scene, placas, this.fundos, this.comodos, new Atlas());
    this.placas = [];
    this.fundos = [];
    this.fazCascas();
    const r = bakeStatics(this.scene, this.statics, this.comodos, (mat) => {
      const m = mat as THREE.MeshStandardMaterial;
      if (!m.isMeshStandardMaterial || m.flatShading) return null;
      if (m.userData.plain) {
        return { key: 'cor|' + m.side, make: () => new THREE.MeshLambertMaterial({ vertexColors: true, side: m.side }), color: m.color };
      }
      // parede pintada: a mesma textura de reboco em branco, tingida pela cor do vértice
      const wall = m.map?.userData.wallColor as string | undefined;
      if (wall && m.userData.plainButMap && m.color.getHex() === 0xffffff) {
        return { key: 'parede|' + m.side, make: () => new THREE.MeshLambertMaterial({ vertexColors: true, map: wallTexture('#ffffff'), side: m.side }), color: new THREE.Color(wall) };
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
    if (opts.collide ?? true) this.physics.addStaticCylinder(Math.max(radius, opts.radiusTop ?? 0), height, [wx, pos[1], wz]);
    return m;
  }

  /** Placa plana com um desenho (letreiro, cartaz). Não colide. */
  plane(
    w: number,
    h: number,
    pos: [number, number, number],
    tex: THREE.Texture,
    frame: Frame = WORLD,
    rotY = 0,
  ): THREE.Mesh {
    const m = this.placa(w, h, pos, tex, frame, rotY);
    m.receiveShadow = true;
    this.placas.push(m);
    return m;
  }

  /**
   * Desenho do que se vê por uma porta aberta. Com `tampa`, só aparece quando o interior desse
   * cômodo não está sendo desenhado.
   */
  fundo(w: number, h: number, pos: [number, number, number], tex: THREE.Texture, tampa: Comodo | null = null, rotY = 0): void {
    this.fundos.push({ m: this.placa(w, h, pos, tex, WORLD, rotY), tampa });
  }

  private placa(w: number, h: number, pos: [number, number, number], tex: THREE.Texture, frame: Frame, rotY: number): THREE.Mesh {
    const [wx, wz] = this.toWorld(frame, pos[0], pos[2]);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.texMat(tex, { roughness: 0.8 }));
    m.position.set(wx, pos[1], wz);
    m.rotation.y = frame.rotY + rotY;
    this.scene.add(m);
    return m;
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

  /** Kombi estacionada, feita de caixas (só cenário, até a entrega dos veículos). */
  kombiParada(x: number, z: number, rotY: number, color: string): void {
    const f: Frame = { x, z, rotY };
    this.box([1.8, 1.0, 4.3], [0, 0.85, 0], this.mat(color, { roughness: 0.4, metalness: 0.2 }), { frame: f });
    this.box([1.78, 0.9, 4.28], [0, 1.8, 0], this.mat('#f2efe6'), { frame: f });
    this.box([1.82, 0.5, 4.0], [0, 1.85, -0.1], this.mat('#22303a', { roughness: 0.2 }), { frame: f, collide: false });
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
