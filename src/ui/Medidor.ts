import type * as THREE from 'three';

/** Quantos segundos a conta olha para trás. */
const JANELA = 5;

export interface OndeEstou {
  lugar: string;
  x: number;
  y: number;
  z: number;
  hora: string;
}

/**
 * Medidor de velocidade do jogo (liga e desliga no menu): serve para mandar um print com os números
 * do aparelho de verdade. Mostra os quadros por segundo dos últimos segundos, o pior quadro, o peso
 * do que está sendo desenhado, o lugar e a placa de vídeo.
 */
export class Medidor {
  ligado = false;
  private el: HTMLElement;
  /** Duração (s) dos últimos quadros. */
  private quadros: number[] = [];
  private soma = 0;
  private desenhos = 0;
  private triangulos = 0;
  private falta = 0;
  private readonly tela: string;

  constructor(private renderer: THREE.WebGLRenderer) {
    this.el = document.createElement('div');
    this.el.className = 'hud medidor';
    this.el.hidden = true;
    for (let i = 0; i < 5; i++) this.el.appendChild(document.createElement('div'));
    document.body.appendChild(this.el);
    this.tela = nomeDaPlaca(renderer.getContext());
  }

  liga(sim: boolean): void {
    this.ligado = sim;
    this.el.hidden = !sim;
    this.quadros.length = 0;
    this.soma = this.falta = 0;
  }

  /** Depois de desenhar cada quadro. `dt`: tempo real desde o anterior (s). */
  quadro(dt: number, onde: () => OndeEstou): void {
    if (!this.ligado || dt <= 0) return;
    this.quadros.push(dt);
    this.soma += dt;
    while (this.soma > JANELA && this.quadros.length > 1) this.soma -= this.quadros.shift()!;
    // (no celular a sombra é refeita um quadro sim, outro não: vale o mais pesado)
    const r = this.renderer.info.render;
    this.desenhos = Math.max(this.desenhos, r.calls);
    this.triangulos = Math.max(this.triangulos, r.triangles);
    this.falta -= dt;
    if (this.falta > 0) return;
    this.falta = 0.5;
    const media = this.quadros.length / this.soma;
    const pior = 1 / Math.max(...this.quadros);
    const p = onde();
    const { clientWidth: w, clientHeight: h } = this.renderer.domElement;
    const linhas = [
      `${Math.round(media)} FPS · pior ${pior < 10 ? pior.toFixed(1).replace('.', ',') : Math.round(pior)}`,
      `${this.desenhos} desenhos · ${Math.round(this.triangulos / 1000)} mil triângulos`,
      `${p.hora} · x ${Math.round(p.x)} y ${Math.round(p.y)} z ${Math.round(p.z)}`,
      p.lugar.slice(0, 34),
      `${w}×${h} ×${String(this.renderer.getPixelRatio()).slice(0, 4).replace('.', ',')} · ${this.tela}`,
    ];
    linhas.forEach((t, i) => (this.el.children[i].textContent = t));
    this.el.dataset.ritmo = media >= 45 ? 'bom' : media >= 28 ? 'medio' : 'ruim';
    this.desenhos = this.triangulos = 0;
  }
}

function nomeDaPlaca(gl: WebGLRenderingContext | WebGL2RenderingContext): string {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const nome = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    // "ANGLE (Qualcomm, Adreno (TM) 640, OpenGL ES 3.2)" -> "Adreno (TM) 640"
    const m = /^ANGLE \([^,]*, (.*?)(, [^,]*)?\)$/.exec(nome);
    return (m ? m[1] : nome).slice(0, 24);
  } catch {
    return 'placa de vídeo sem nome';
  }
}
