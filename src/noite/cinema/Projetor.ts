import * as THREE from 'three';
import type { AudioManager as Audio, Nota } from '../../core/Audio';
import { Atleta } from '../../escola/esportes/Atleta';
import { CharacterModel, SENTADO, type Look, type Outfit } from '../../player/CharacterModel';
import { Feito, type NomeFeito } from '../../vehicles/oficina';
import { FECHADO } from '../../vehicles/oficina/ficha';
import { MODELOS } from '../../vehicles/catalogo';
import { FICHAS, type Especie, type Gesto } from '../../world/bichos/Bando';
import { freguesLook } from '../../world/comercio/gente';
import { Montagem } from '../../world/servicos/Montagem';

type P3 = [number, number, number];
type Som = Parameters<Audio['oneShot']>[0];
type Voz = Parameters<Audio['bicho']>[0];
/** Largura da tela dividida pela altura. */
export const TELA = 2.35;
/** De onde a câmera do filme olha, para onde e com que abertura. */
export type Vista = [de: P3, para: P3, fov: number];

/** Um pedaço do filme, sem corte. */
export interface Tomada {
  dura: number;
  /** Cartela pintada no lugar da cena (título e fim). */
  cartela?: (g: CanvasRenderingContext2D, w: number, h: number) => void;
  /** Arruma os atores antes de começar. */
  ini?: () => void;
  /** `t`: segundos desta tomada. */
  anda?: (t: number, dt: number) => void;
  vista?: (t: number) => Vista;
  falas?: [t: number, texto: string][];
  sons?: [t: number, faz: () => void][];
  /** Hora boa para cochichar com quem está do lado. */
  calma?: boolean;
  /** Em que segundo a plateia pula da cadeira, ou cai na risada. */
  susto?: number;
  riso?: number;
}
export interface Filme {
  id: 'acao' | 'terror' | 'comedia';
  nome: string;
  genero: string;
  frase: string;
  cor: string;
  cartaz: (g: CanvasRenderingContext2D, w: number, h: number) => void;
  /** Um compasso da trilha: quanto dura (s) e as notas. */
  compasso: number;
  trilha: (i: number) => Nota[];
  monta: (e: Estudio) => Tomada[];
}

/** Um ator: o corpo de gente do jogo com os gestos das brincadeiras. */
export class Ator {
  readonly m: CharacterModel;
  readonly a = new Atleta(null, '', 0, null);
  /** Sentado dentro de um carro: quem manda no lugar é ele. */
  noCarro = false;
  constructor(cena: THREE.Object3D, look: Look) {
    this.m = new CharacterModel(look);
    this.a.base = 'parado';
    cena.add(this.m.group);
  }
  /** Lugar, para onde olha (graus), jeito de ficar e altura do chão. */
  poe(x: number, z: number, olha: number, base: Atleta['base'] = 'parado', chao = 0): this {
    this.a.poe(x, z, (olha * Math.PI) / 180);
    this.a.olha = (olha * Math.PI) / 180;
    this.a.base = base;
    this.a.chao = chao;
    this.m.group.visible = true;
    return this;
  }
  some(): void {
    this.m.group.visible = false;
  }
  passo(dt: number): void {
    const { a, m } = this;
    if (!m.group.visible || this.noCarro) return;
    a.passo(dt);
    a.posa(m, dt);
    const senta = a.base === 'banco' || a.base === 'senta' || a.base === 'carteira';
    m.group.position.set(a.u, a.y - (senta ? SENTADO : 0), a.w);
    m.group.rotation.y = a.yaw;
  }
}

/** Um carro de verdade dentro do filme. */
export class Carro {
  readonly g = new THREE.Group();
  readonly feito: Feito;
  private roda = 0;
  constructor(cena: THREE.Object3D, readonly nome: NomeFeito, cor: string) {
    this.feito = new Feito(this.g, nome, cor);
    this.g.rotation.order = 'YXZ';
    cena.add(this.g);
  }
  poe(x: number, y: number, z: number, yaw = 0, pitch = 0, tomba = 0): void {
    this.g.position.set(x, y, z);
    this.g.rotation.set(pitch, yaw, tomba);
  }
  gira(v: number, dt: number, vira = 0, capo = 0): void {
    this.roda += (v * dt) / 0.3;
    this.feito.mexe({ ...FECHADO, parado: 0, roda: this.roda, vira, capo });
  }
  leva(q: Ator): void {
    const s = MODELOS[this.nome].spec.seat;
    q.noCarro = true;
    q.m.sentaNoCarro();
    q.m.group.position.set(s.x, s.y - SENTADO, s.z);
    q.m.group.rotation.y = 0;
    this.g.add(q.m.group);
  }
}

/** Um bicho: a mesma malha dos da rua, com a pose feita aqui (é um só). */
export class BichoDoFilme {
  readonly malha: THREE.Mesh;
  private boneco: ReturnType<(typeof FICHAS)[Especie]['boneco']>;
  private base: [Float32Array, Float32Array];
  private mats: THREE.Matrix4[] = [];
  constructor(cena: THREE.Object3D, especie: Especie, variante: number) {
    const f = FICHAS[especie];
    this.boneco = f.boneco();
    const g = f.malha(variante, true).pronta();
    // (a mancha do pelo entra na cor de cada ponto)
    const [cor, tinta] = [g.attributes.color, g.attributes.tinta];
    for (let i = 0; i < cor.count; i++) {
      const k = THREE.MathUtils.smoothstep(tinta.getW(i), 0.46, 0.54);
      cor.setXYZ(i, cor.getX(i) + (tinta.getX(i) - cor.getX(i)) * k, cor.getY(i) + (tinta.getY(i) - cor.getY(i)) * k, cor.getZ(i) + (tinta.getZ(i) - cor.getZ(i)) * k);
    }
    this.base = [new Float32Array(g.attributes.position.array), new Float32Array(g.attributes.normal.array)];
    this.malha = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
    this.malha.frustumCulled = false;
    this.malha.scale.setScalar(f.tam);
    cena.add(this.malha);
  }
  poe(x: number, y: number, z: number, rumo: number, gesto: Gesto, fase: number): void {
    const { boneco: b, malha, base: [p0, n0] } = this;
    malha.position.set(x, y, z);
    malha.rotation.y = rumo;
    b.gesto(gesto as never, fase - Math.floor(fase));
    b.ossos[0].updateMatrixWorld(true);
    b.ossos.forEach((o, i) => {
      const [a, c, d] = b.raiz[i];
      (this.mats[i] ??= new THREE.Matrix4()).makeTranslation(-a, -c, -d).premultiply(o.matrixWorld);
    });
    const { position: P, normal: N, skinIndex: I, skinWeight: W } = malha.geometry.attributes;
    for (let i = 0; i < P.count; i++) {
      let [x1, y1, z1, a, c, d] = [0, 0, 0, 0, 0, 0];
      for (let k = 0; k < 2; k++) {
        const w = W.getComponent(i, k);
        if (w <= 0) continue;
        const e = this.mats[I.getComponent(i, k)]?.elements;
        if (!e) continue;
        const [px, py, pz, nx, ny, nz] = [p0[i * 3], p0[i * 3 + 1], p0[i * 3 + 2], n0[i * 3], n0[i * 3 + 1], n0[i * 3 + 2]];
        x1 += w * (e[0] * px + e[4] * py + e[8] * pz + e[12]);
        y1 += w * (e[1] * px + e[5] * py + e[9] * pz + e[13]);
        z1 += w * (e[2] * px + e[6] * py + e[10] * pz + e[14]);
        a += w * (e[0] * nx + e[4] * ny + e[8] * nz);
        c += w * (e[1] * nx + e[5] * ny + e[9] * nz);
        d += w * (e[2] * nx + e[6] * ny + e[10] * nz);
      }
      P.setXYZ(i, x1, y1, z1);
      N.setXYZ(i, a, c, d);
    }
    P.needsUpdate = N.needsUpdate = true;
  }
}

/** O estúdio de um filme: cenário, atores, luz e sons. Tudo some quando o filme acaba. */
export class Estudio {
  readonly cena = new THREE.Scene();
  readonly atores: Ator[] = [];
  readonly carros: Carro[] = [];
  readonly ceu = new THREE.HemisphereLight('#ffffff', '#b8a890', 1.9);
  readonly sol = new THREE.DirectionalLight('#fff2dc', 2.2);
  private abobada: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;

  constructor(private audio: Audio, private ouvido: THREE.Vector3, readonly celular: boolean) {
    const g = new THREE.SphereGeometry(170, 20, 14);
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
    this.abobada = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
    this.abobada.renderOrder = -1;
    this.cena.add(this.ceu, this.sol, this.sol.target, this.abobada);
  }
  /** Cores do céu (em cima e no horizonte), a neblina e a força das luzes. */
  clima(alto: string, baixo: string, longe: number, ceu: number, sol: number, corDoSol: string, de: P3, chao = '#b8a890'): void {
    const [a, b, c] = [new THREE.Color(alto), new THREE.Color(baixo), new THREE.Color()];
    const { position: p, color } = this.abobada.geometry.attributes;
    for (let i = 0; i < p.count; i++) {
      c.copy(b).lerp(a, THREE.MathUtils.clamp(p.getY(i) / 90, 0, 1) ** 0.7);
      color.setXYZ(i, c.r, c.g, c.b);
    }
    color.needsUpdate = true;
    this.cena.fog = new THREE.Fog(baixo, longe * 0.25, longe);
    this.ceu.color.set(alto).lerp(new THREE.Color('#ffffff'), 0.55);
    this.ceu.groundColor.set(chao);
    this.ceu.intensity = ceu;
    this.sol.color.set(corDoSol);
    this.sol.intensity = sol;
    this.sol.position.set(...de);
  }
  /** O céu anda com a câmera. */
  segue(c: THREE.Vector3): void {
    this.abobada.position.copy(c);
  }
  /** Um pedaço de cenário: as medidas contam de (x, y, z). */
  cenario(x: number, y: number, z: number, faz: (m: Montagem) => void): THREE.Mesh {
    const m = new Montagem(new THREE.Vector3(x, y, z));
    faz(m);
    const o = m.malha('cenário', false);
    this.cena.add(o);
    return o;
  }
  /** Um quadro pintado (letreiro, vitral, sombra). */
  quadro(w: number, h: number, pinta: (g: CanvasRenderingContext2D, w: number, h: number) => void, o: { px?: number; furado?: boolean; acesa?: boolean } = {}): THREE.Mesh<THREE.PlaneGeometry, THREE.Material> {
    const c = document.createElement('canvas');
    [c.width, c.height] = [Math.round(w * (o.px ?? 96)), Math.round(h * (o.px ?? 96))];
    pinta(c.getContext('2d')!, c.width, c.height);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    const opt = { map, transparent: !!o.furado, side: THREE.DoubleSide, depthWrite: !o.furado };
    const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), o.acesa ? new THREE.MeshBasicMaterial({ ...opt, fog: !o.furado }) : new THREE.MeshLambertMaterial(opt));
    this.cena.add(q);
    return q;
  }
  ator(nome: string, jeito: string, look: Partial<Look>, roupa: Partial<Outfit>): Ator {
    const l = freguesLook({ nome, jeito });
    const q = new Ator(this.cena, { ...l, calcado: undefined, ...look, outfit: { ...l.outfit, cap: null, estampa: 'botoes', ...roupa } });
    q.some();
    this.atores.push(q);
    return q;
  }
  carro(nome: NomeFeito, cor: string): Carro {
    const c = new Carro(this.cena, nome, cor);
    this.carros.push(c);
    return c;
  }
  bicho(especie: Especie, variante: number): BichoDoFilme {
    return new BichoDoFilme(this.cena, especie, variante);
  }
  som(que: Som): void {
    this.audio.oneShot(que, this.ouvido);
  }
  voz(que: Voz): void {
    this.audio.bicho(que, this.ouvido);
  }
  notas(l: Nota[], v = 1): void {
    this.audio.canta(l, v);
  }
  descarta(): void {
    for (const c of this.carros) c.feito.descarta();
    for (const q of this.atores) (q.m.group.removeFromParent(), q.m.descarta());
    this.cena.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || o.parent?.userData.veiculo) return;
      // (as malhas dos carros são de todos e ficam)
      if (this.carros.some((c) => c.g === o.parent)) return;
      m.geometry.dispose();
      for (const t of [m.material].flat()) ((t as THREE.MeshLambertMaterial).map?.dispose(), t.dispose());
    });
    this.cena.clear();
  }
}

/** Passa o filme numa tela: desenha cada tomada à parte e entrega a imagem pronta. */
export class Projetor {
  readonly filme: Filme;
  private readonly tomadas: Tomada[];
  private readonly estudio: Estudio;
  private readonly rt: THREE.WebGLRenderTarget;
  private readonly cam = new THREE.PerspectiveCamera(40, TELA, 0.1, 400);
  private cartelas = new Map<Tomada, THREE.CanvasTexture>();
  private i = -1;
  private t = 0;
  private total = 0;
  private bar = -1;
  private falou = 0;
  private tocou = 0;
  acabou = false;
  /** O que está escrito embaixo. */
  legenda = '';
  /** Desenhos e triângulos do último quadro. */
  peso = { calls: 0, tri: 0 };
  aoSusto: (() => void) | null = null;
  aoRiso: (() => void) | null = null;

  constructor(private renderer: THREE.WebGLRenderer, audio: Audio, ouvido: THREE.Vector3, filme: Filme, private material: THREE.MeshBasicMaterial, private celular: boolean) {
    this.filme = filme;
    this.estudio = new Estudio(audio, ouvido, celular);
    const w = celular ? 720 : 1120;
    this.rt = new THREE.WebGLRenderTarget(w, Math.round(w / TELA), { type: THREE.HalfFloatType, samples: celular ? 2 : 4 });
    this.tomadas = filme.monta(this.estudio);
    for (const q of this.tomadas) if (q.cartela) {
      const c = document.createElement('canvas');
      [c.width, c.height] = [1024, Math.round(1024 / TELA)];
      q.cartela(c.getContext('2d')!, c.width, c.height);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      this.cartelas.set(q, t);
    }
  }
  get dura(): number {
    return this.tomadas.reduce((a, q) => a + q.dura, 0);
  }
  get tomada(): Tomada | undefined {
    return this.tomadas[this.i];
  }
  /** Quanto já passou (s). */
  get onde(): number {
    return this.total;
  }
  get qual(): number {
    return this.i;
  }

  private troca(): void {
    this.t = this.i < 0 ? 0 : Math.max(0, this.t - this.tomadas[this.i].dura);
    this.i++;
    this.falou = this.tocou = 0;
    const q = this.tomada;
    if (!q) return void (this.acabou = true);
    this.legenda = '';
    q.ini?.();
    this.material.map = this.cartelas.get(q) ?? this.rt.texture;
    this.material.needsUpdate = true;
  }

  update(dt: number): void {
    if (this.acabou || !dt) return;
    this.t += dt;
    this.total += dt;
    if (this.i < 0 || this.t >= this.tomada!.dura) {
      const antes = this.t;
      this.troca();
      if (this.acabou) return;
      if (this.i === 0) this.t = antes;
    }
    const q = this.tomada!;
    const { t, filme, estudio } = this;
    while (q.falas && this.falou < q.falas.length && q.falas[this.falou][0] <= t) this.legenda = q.falas[this.falou++][1];
    while (q.sons && this.tocou < q.sons.length && q.sons[this.tocou][0] <= t) q.sons[this.tocou++][1]();
    if (q.susto !== undefined && t >= q.susto && t - dt < q.susto) this.aoSusto?.();
    if (q.riso !== undefined && t >= q.riso && t - dt < q.riso) this.aoRiso?.();
    const bar = Math.floor(this.total / filme.compasso);
    if (bar !== this.bar) {
      this.bar = bar;
      estudio.notas(filme.trilha(bar), 0.5);
    }
    if (q.cartela) return;
    q.anda?.(t, dt);
    for (const a of estudio.atores) a.passo(dt);
    this.desenha(q.vista!(t));
  }

  private desenha([de, para, fov]: Vista): void {
    const { cam, renderer, estudio, rt } = this;
    cam.position.set(...de);
    if (cam.fov !== fov) (cam.fov = fov), cam.updateProjectionMatrix();
    cam.lookAt(...para);
    estudio.segue(cam.position);
    for (const c of estudio.carros) if (c.g.visible) c.feito.nivela(c.feito.distancia(cam.position), this.celular);
    const antes = renderer.getRenderTarget();
    const sombra = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(rt);
    renderer.render(estudio.cena, cam);
    const r = renderer.info.render;
    this.peso = { calls: r.calls, tri: r.triangles };
    renderer.setRenderTarget(antes);
    renderer.shadowMap.autoUpdate = sombra;
  }

  descarta(): void {
    this.material.map = null;
    this.material.needsUpdate = true;
    this.estudio.descarta();
    for (const t of this.cartelas.values()) t.dispose();
    this.rt.dispose();
  }
}
