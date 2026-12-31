import * as THREE from 'three';

interface Balao {
  el: HTMLElement;
  /** Onde está a cabeça de quem fala. */
  onde: () => { x: number; y: number; z: number };
  falta: number;
  de: unknown;
}
const P = new THREE.Vector3();

/** Falas curtas em cima da cabeça de quem está na rua, sem parar o jogo. */
export class Baloes {
  private lista: Balao[] = [];
  private raiz = document.createElement('div');

  constructor(private camera: THREE.PerspectiveCamera) {
    this.raiz.className = 'baloes';
    document.body.appendChild(this.raiz);
  }
  diz(de: unknown, texto: string, onde: Balao['onde'], segundos = 2.2 + texto.length * 0.05): void {
    const ja = this.lista.find((q) => q.de === de);
    if (ja) {
      ja.el.textContent = texto;
      ja.falta = segundos;
      return;
    }
    if (this.lista.length >= 4) this.tira(this.lista[0]);
    const el = document.createElement('span');
    el.textContent = texto;
    this.raiz.appendChild(el);
    this.lista.push({ el, onde, falta: segundos, de });
  }
  fala(de: unknown): string {
    return this.lista.find((q) => q.de === de)?.el.textContent ?? '';
  }
  get todos(): string[] {
    return this.lista.map((q) => q.el.textContent ?? '');
  }
  private tira(b: Balao): void {
    b.el.remove();
    this.lista = this.lista.filter((q) => q !== b);
  }
  cala(): void {
    for (const b of [...this.lista]) this.tira(b);
  }
  update(dt: number, visivel: boolean): void {
    this.raiz.hidden = !visivel;
    for (const b of [...this.lista]) {
      b.falta -= dt;
      const { x, y, z } = b.onde();
      const d = Math.hypot(x - this.camera.position.x, z - this.camera.position.z);
      if (b.falta <= 0 || d > 34) {
        this.tira(b);
        continue;
      }
      P.set(x, y + 0.28, z).project(this.camera);
      const some = P.z > 1 || Math.abs(P.x) > 1.05 || Math.abs(P.y) > 1.05;
      b.el.style.visibility = some ? 'hidden' : '';
      b.el.style.opacity = String(Math.min(1, b.falta * 3));
      b.el.style.transform = `translate(-50%, -100%) translate(${((P.x + 1) / 2) * window.innerWidth}px, ${((1 - P.y) / 2) * window.innerHeight}px) scale(${Math.max(0.72, Math.min(1, 9 / d))})`;
    }
  }
}
