import * as THREE from 'three';

export interface Letreiro {
  linhas: string[];
  w: number;
  h: number;
  /** No plano da parede, em medidas do mundo. */
  pos: THREE.Vector3;
  ry: number;
  fundo: string;
  letra: string;
  /** Desenho no lugar do texto (medidas em metros, origem no canto de cima). */
  pinta?: (g: CanvasRenderingContext2D, w: number, h: number) => void;
}

const LADO = 1024;
const ALTO = 1024;

/** Todas as placas, cartazes e murais da escola numa imagem e numa malha só. */
export function letreiros(lista: Letreiro[]): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = LADO;
  c.height = ALTO;
  const g = c.getContext('2d')!;
  // prateleiras: os mais altos primeiro, todos na mesma escala (os compridos, um pouco menores)
  let escala = 150;
  const k = (q: Letreiro) => Math.min(escala, ((q.pinta && q.w > 2 ? 420 : 300) * escala) / 150 / q.w);
  const cabe = () => {
    let [cx, cy, ch] = [2, 2, 0];
    for (const q of [...lista].sort((u, v) => v.h * k(v) - u.h * k(u))) {
      const [w, h] = [Math.ceil(q.w * k(q)), Math.ceil(q.h * k(q))];
      if (cx + w + 2 > LADO) (cx = 2), (cy += ch + 4), (ch = 0);
      ch = Math.max(ch, h);
      cx += w + 4;
    }
    return cy + ch <= ALTO;
  };
  while (!cabe() && escala > 40) escala -= 4;
  const ordem = [...lista].sort((u, v) => v.h * k(v) - u.h * k(u));
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let [x, y, alt] = [2, 2, 0];
  for (const q of ordem) {
    const [w, h] = [Math.ceil(q.w * k(q)), Math.ceil(q.h * k(q))];
    if (x + w + 2 > LADO) {
      x = 2;
      y += alt + 4;
      alt = 0;
    }
    alt = Math.max(alt, h);
    if (y + h > ALTO) {
      console.warn('letreiro sem lugar:', q.linhas[0]);
      continue;
    }
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.translate(x, y);
    g.fillStyle = q.fundo;
    g.fillRect(-1, -1, w + 2, h + 2);
    if (q.pinta) {
      g.scale(k(q), k(q));
      q.pinta(g, q.w, q.h);
    } else {
      g.strokeStyle = g.fillStyle = q.letra;
      g.lineWidth = 2;
      g.strokeRect(4, 4, w - 8, h - 8);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const passo = (h - 12) / q.linhas.length;
      q.linhas.forEach((t, i) => {
        g.font = `${i ? 600 : 800} ${Math.min(passo * 0.8, i ? 40 : 60)}px Arial`;
        g.fillText(t, w / 2, 6 + passo * (i + 0.53), w - 18);
      });
    }
    g.restore();
    const n = pos.length / 3;
    const [cx, sx] = [Math.cos(q.ry), Math.sin(q.ry)];
    for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) {
      pos.push(q.pos.x + cx * a * q.w, q.pos.y + b * q.h, q.pos.z - sx * a * q.w);
      nor.push(sx, 0, cx);
      uv.push((x + (a + 0.5) * w) / LADO, 1 - (y + (0.5 - b) * h) / ALTO);
    }
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    x += w + 4;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const malha = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex }));
  malha.name = 'letreiros da escola';
  return malha;
}
