import * as THREE from 'three';
import { comodoEm, dentro, type Comodo } from './comodos';
import type { Sala, Vao } from './dentro/sala';
import { Recorte } from './recorte';

interface Item {
  o: THREE.Object3D;
  /** Partes desenháveis (luzes ficam de fora: tirar luz recompila os shaders). */
  parts: THREE.Object3D[];
  r: number;
  /** Centro em relação à posição do objeto (para o que anda). */
  off: THREE.Vector3;
  hidden: boolean;
}

const HIDDEN = 1;
/** Camada normal da peça: 0, ou outra que ela escolheu (a que só faz sombra). */
const camada = (o: THREE.Object3D): number => (o.userData.camada as number | undefined) ?? 0;
const MAX_R = 3.5;
/** Maior raio que conta para aparecer de mais longe (ônibus e carreta somem quase junto com os carros). */
const LONGE = 2.6;

/**
 * Some com o que não dá para ver: os objetos pequenos que estão longe da câmera (gente, carros,
 * pães...) e tudo que está dentro de uma casa ou loja quando a câmera está do lado de fora. Cada
 * objeto custa chamadas de desenho; quanto maior ele é, mais longe aparece.
 *
 * Usa a camada 1 (a câmera só desenha a 0), para não brigar com o `visible`
 * que o jogo liga e desliga. O cenário juntado e os blocos da cidade, que são
 * grandes, não entram (só os veículos compridos); nem quem tem `userData.sempre`.
 */
export class DetailCull {
  /** 1 = normal; menos que isso, o que é pequeno some de mais perto (celular com a tela cheia demais). */
  aperto = 1;
  private items: Item[] = [];
  private known = new WeakSet<THREE.Object3D>();
  private t = 0;
  private scanT = 0;
  private c = new THREE.Vector3();
  private box = new THREE.Box3();
  private readonly recorte = new Recorte();
  /** O interior onde a câmera está, quando a rua está recortada. */
  private sala: Comodo | null = null;
  /** Quais interiores estão aparecendo agora. */
  readonly vendo: boolean[];

  constructor(
    private scene: THREE.Scene,
    /** Distância (m) em que some um objeto de tamanho zero. */
    private base: number,
    private comodos: Comodo[] = [],
    /** Metros a mais por metro de raio do objeto. */
    private perMeter = 30,
    /** Interiores (de dentro deles, a rua só aparece pelas portas e janelas). */
    private salas: Sala[] = [],
    /** Esconde os blocos da cidade que não aparecem pelas portas (nulo: mostra todos). */
    private cidade: (r: Recorte | null) => void = () => {},
  ) {
    this.vendo = comodos.map(() => true);
  }

  private saidas = new Map<Sala, Vao[][]>();
  private guarda(s: Sala): Vao[][] {
    const l = s.saidas();
    this.saidas.set(s, l);
    return l;
  }

  /** A câmera está dentro de casa ou de uma loja? Então a rua só é desenhada pelas portas e janelas. */
  private recorta(cam: THREE.Vector3): void {
    const s = this.salas.find(({ o }) => cam.x > o.x0 && cam.x < o.x1 && cam.z > o.z0 && cam.z < o.z1 && cam.y > o.y0 && cam.y < o.y1);
    const antes = this.sala;
    this.sala = s && this.recorte.aponta(cam, this.saidas.get(s) ?? this.guarda(s)) ? s.comodo : null;
    if (this.sala || antes) this.cidade(this.sala ? this.recorte : null);
  }

  update(dt: number, cam: THREE.Vector3, jogador: THREE.Vector3): void {
    this.recorta(cam);
    this.scanT -= dt;
    if (this.scanT <= 0) {
      this.scanT = 2;
      this.scan();
    }
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.1;
    this.comodos.forEach((c, i) => {
      const v = dentro(c, jogador, 0.3) || dentro(c, cam, 0.3) || c.ve(cam);
      this.vendo[i] = v;
      // de longe (da rua) os detalhes miúdos ficam de fora
      const perto = dentro(c, cam, 5) || dentro(c, jogador, 0.3);
      for (const m of c.malhas) {
        m.visible = v;
        const g = (m as THREE.Mesh).geometry;
        if (g.userData.longe !== undefined) g.setDrawRange(0, perto ? Infinity : (g.userData.longe as number));
      }
      if (!c.tampa) return;
      c.tampa.visible = !v;
      c.tampa.material.color.setScalar(c.luz());
    });
    // quem saiu da cena volta ao normal (e é visto de novo se voltar)
    this.items = this.items.filter((it) => {
      if (it.o.parent === this.scene) return true;
      if (it.hidden) this.set(it, false);
      this.known.delete(it.o);
      return false;
    });
    for (const it of this.items) {
      it.o.getWorldPosition(this.c).add(it.off);
      let far = this.c.distanceTo(cam) - it.r > (this.base + this.perMeter * Math.min(it.r, LONGE)) * this.aperto;
      if (!far) {
        const k = comodoEm(this.comodos, this.c);
        if (k >= 0 && !this.vendo[k]) far = true;
        // (o recorte acompanha a câmera a cada quadro; esta lista, 10 vezes por segundo: por isso a folga)
        else if (this.sala && this.comodos[k] !== this.sala && !this.recorte.veBola(this.c, it.r + 1.2)) far = true;
      }
      if (far !== it.hidden) this.set(it, far);
    }
  }

  private scan(): void {
    for (const o of this.scene.children) {
      if (this.known.has(o)) continue;
      this.known.add(o);
      if (o.name === 'cenario' || o.userData.sempre || (o as THREE.Light).isLight || (o as THREE.Points).isPoints) continue;
      const parts: THREE.Object3D[] = [];
      o.traverse((d) => {
        if ((d as THREE.Mesh).isMesh || (d as THREE.Line).isLine || (d as THREE.Sprite).isSprite) parts.push(d);
      });
      if (!parts.length || parts.some((d) => !d.layers.isEnabled(camada(d)))) continue;
      this.box.setFromObject(o);
      if (this.box.isEmpty()) continue;
      const size = this.box.getSize(new THREE.Vector3());
      const r = size.length() / 2;
      if (r > MAX_R && !o.userData.veiculo) continue;
      const off = this.box.getCenter(new THREE.Vector3()).sub(o.getWorldPosition(new THREE.Vector3()));
      this.items.push({ o, parts, r, off, hidden: false });
    }
  }

  private set(it: Item, hidden: boolean): void {
    it.hidden = hidden;
    // pega também as peças que entraram depois (roupa trocada, item na mão)
    it.parts.length = 0;
    it.o.traverse((d) => {
      if ((d as THREE.Mesh).isMesh || (d as THREE.Line).isLine || (d as THREE.Sprite).isSprite) it.parts.push(d);
    });
    for (const p of it.parts) p.layers.set(hidden ? HIDDEN : camada(p));
  }
}
