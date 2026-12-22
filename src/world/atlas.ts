import * as THREE from 'three';

const L = 1024;
const FOLGA = 4;

interface Item {
  c: HTMLCanvasElement;
  x: number;
  y: number;
}

/**
 * Junta os desenhos pequenos (letreiros, cartazes, plaquinhas) numa imagem só, para todas as
 * placas saírem numa chamada de desenho.
 */
export class Atlas {
  private itens = new Map<HTMLCanvasElement, Item>();

  usa(c: HTMLCanvasElement): void {
    if (!this.itens.has(c)) this.itens.set(c, { c, x: 0, y: 0 });
  }

  get tamanho(): number {
    return this.itens.size;
  }

  /** Arruma tudo em prateleiras. Devolve a textura e onde cada desenho ficou [u0, v0, u1, v1]. */
  monta(): { tex: THREE.CanvasTexture; onde: (c: HTMLCanvasElement) => [number, number, number, number] } {
    const lista = [...this.itens.values()].sort((a, b) => b.c.height - a.c.height || b.c.width - a.c.width);
    let x = 0;
    let y = 0;
    let alt = 0;
    for (const it of lista) {
      const w = it.c.width + FOLGA * 2;
      if (x + w > L) {
        x = 0;
        y += alt;
        alt = 0;
      }
      it.x = x + FOLGA;
      it.y = y + FOLGA;
      x += w;
      alt = Math.max(alt, it.c.height + FOLGA * 2);
    }
    const H = Math.max(64, Math.ceil((y + alt) / 64) * 64);
    const c = document.createElement('canvas');
    c.width = L;
    c.height = H;
    const g = c.getContext('2d')!;
    for (const it of lista) {
      const { width: w, height: h } = it.c;
      // a borda se repete na folga: de longe um desenho não mistura com o do lado
      g.drawImage(it.c, it.x - FOLGA, it.y - FOLGA, w + FOLGA * 2, h + FOLGA * 2);
      g.drawImage(it.c, it.x, it.y);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return {
      tex,
      onde: (q) => {
        const it = this.itens.get(q)!;
        return [it.x / L, 1 - (it.y + q.height) / H, (it.x + q.width) / L, 1 - it.y / H];
      },
    };
  }
}
