import * as THREE from 'three';
import { CharacterModel, type Look } from '../player/CharacterModel';

const LADO = 144;
/** De linear para a cor da tela. */
const SRGB = Uint8ClampedArray.from({ length: 256 }, (_, i) => 255 * (i / 255 <= 0.0031308 ? (i / 255) * 12.92 : 1.055 * (i / 255) ** (1 / 2.4) - 0.055));

/** De onde se vê cada parte: altura, distância e giro. */
const VISTA: Record<string, [y: number, dist: number, giro: number]> = {
  corte: [1.64, 1.02, 0.6], cor: [1.64, 1.02, 0.6], barba: [1.6, 0.86, 0.35], topo: [1.2, 1.95, 0.35], baixo: [0.62, 2.5, 0.35], pe: [0.09, 1.0, 0.75], cabeca: [1.66, 1.1, 0.6],
};

/** Desenha as fotinhas das opções, uma por quadro, com o próprio personagem usando cada uma. */
export class Miniaturas {
  private cena = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(26, 1.1, 0.05, 12);
  private alvo: THREE.WebGLRenderTarget | null = null;
  private boneco: CharacterModel | null = null;
  private tela = document.createElement('canvas');

  constructor(private renderer: THREE.WebGLRenderer) {
    this.cena.background = new THREE.Color('#dfe5dc').multiplyScalar(0.9);
    const sol = new THREE.DirectionalLight('#fff6e6', 2.2);
    sol.position.set(1.5, 2.5, 3);
    this.cena.add(new THREE.HemisphereLight('#ffffff', '#b8b0a0', 1.9), sol);
    this.tela.width = LADO * 1.1;
    this.tela.height = LADO;
  }

  tira(look: Look, parte: string): string {
    const { renderer, camera } = this;
    if (this.boneco) this.boneco.vira(look);
    else this.cena.add((this.boneco = new CharacterModel(look)).group);
    this.boneco.solta();
    const [y, dist, giro] = VISTA[parte] ?? VISTA.topo;
    camera.position.set(Math.sin(giro) * dist, y + dist * 0.07, Math.cos(giro) * dist);
    camera.lookAt(0, y, 0.02);
    const [w, h] = [this.tela.width, this.tela.height];
    this.alvo ??= new THREE.WebGLRenderTarget(w, h, { samples: 4 });
    const antes = renderer.getRenderTarget();
    renderer.setRenderTarget(this.alvo);
    renderer.render(this.cena, camera);
    const px = new Uint8Array(w * h * 4);
    renderer.readRenderTargetPixels(this.alvo, 0, 0, w, h, px);
    renderer.setRenderTarget(antes);
    const c = this.tela.getContext('2d')!;
    const img = c.createImageData(w, h);
    for (let l = 0; l < h; l++) for (let x = 0; x < w; x++) {
      const [de, para] = [((h - 1 - l) * w + x) * 4, (l * w + x) * 4];
      for (let k = 0; k < 3; k++) img.data[para + k] = SRGB[px[de + k]];
      img.data[para + 3] = 255;
    }
    c.putImageData(img, 0, 0);
    return this.tela.toDataURL('image/jpeg', 0.85);
  }
  descarta(): void {
    this.alvo?.dispose();
    this.alvo = null;
    this.boneco?.group.removeFromParent();
    this.boneco?.descarta();
    this.boneco = null;
  }
}
