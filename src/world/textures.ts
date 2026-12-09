import * as THREE from 'three';

/**
 * Texturas desenhadas em canvas: dão o "jeitão" de bairro sem precisar de
 * arquivos de imagem no protótipo. Depois serão trocadas por texturas feitas
 * pelos artistas.
 */

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function toTexture(c: HTMLCanvasElement, repeat?: [number, number]): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

function speckle(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  count: number,
  colors: string[],
  seed: number,
  size = 2,
): void {
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[Math.floor(r() * colors.length)];
    ctx.fillRect(r() * w, r() * h, size * (0.5 + r()), size * (0.5 + r()));
  }
}

const cache = new Map<string, THREE.Texture>();
function cached(key: string, make: () => THREE.Texture): THREE.Texture {
  let t = cache.get(key);
  if (!t) {
    t = make();
    cache.set(key, t);
  }
  return t;
}

/** Areia clara da periferia de Fortaleza. */
export function sandTexture(repeat: [number, number]): THREE.Texture {
  const [c, ctx] = canvas(256, 256);
  ctx.fillStyle = '#e3cf9f';
  ctx.fillRect(0, 0, 256, 256);
  speckle(ctx, 256, 256, 4000, ['#d6bf8a', '#efdcaf', '#cbb27a', '#f3e6c4'], 1, 2);
  speckle(ctx, 256, 256, 60, ['#9c8a5f', '#7d7a5a'], 2, 3);
  return toTexture(c, repeat);
}

export function asphaltTexture(repeat: [number, number]): THREE.Texture {
  const [c, ctx] = canvas(256, 256);
  ctx.fillStyle = '#4a4a4c';
  ctx.fillRect(0, 0, 256, 256);
  speckle(ctx, 256, 256, 5000, ['#555558', '#3f3f41', '#5e5d5a', '#444'], 3, 2);
  // remendos
  const r = rng(4);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = 'rgba(30,30,32,0.35)';
    ctx.fillRect(r() * 220, r() * 220, 20 + r() * 40, 15 + r() * 30);
  }
  return toTexture(c, repeat);
}

/** Calçamento de pedra tosca (paralelepípedo irregular). */
export function cobbleTexture(repeat: [number, number]): THREE.Texture {
  const [c, ctx] = canvas(256, 256);
  ctx.fillStyle = '#5b5348';
  ctx.fillRect(0, 0, 256, 256);
  const r = rng(5);
  const rows = 8;
  for (let y = 0; y < rows; y++) {
    let x = -r() * 20;
    while (x < 256) {
      const w = 22 + r() * 18;
      const shade = 120 + Math.floor(r() * 50);
      ctx.fillStyle = `rgb(${shade},${shade - 8},${shade - 22})`;
      ctx.beginPath();
      ctx.roundRect(x + 2, y * 32 + 2, w - 4, 28, 6);
      ctx.fill();
      x += w;
    }
  }
  speckle(ctx, 256, 256, 800, ['rgba(220,200,150,0.5)'], 6, 2);
  return toTexture(c, repeat);
}

export function concreteTexture(repeat: [number, number]): THREE.Texture {
  return cached(`concrete${repeat}`, () => {
    const [c, ctx] = canvas(128, 128);
    ctx.fillStyle = '#b9b3a8';
    ctx.fillRect(0, 0, 128, 128);
    speckle(ctx, 128, 128, 1200, ['#a9a296', '#c6c0b4', '#9d978b'], 7, 2);
    ctx.strokeStyle = 'rgba(80,75,70,0.5)';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, 128, 128);
    return toTexture(c, repeat);
  });
}

/**
 * Parede pintada: cor da casa, textura de reboco e a mancha escura de chuva
 * e terra na parte de baixo, tão comum nas casas de Fortaleza.
 */
export function wallTexture(color: string): THREE.Texture {
  return cached(`wall${color}`, () => {
    const [c, ctx] = canvas(256, 256);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 256, 256);
    speckle(ctx, 256, 256, 2500, ['rgba(255,255,255,0.08)', 'rgba(0,0,0,0.06)'], 8, 2);
    const g = ctx.createLinearGradient(0, 256, 0, 190);
    g.addColorStop(0, 'rgba(70,55,35,0.55)');
    g.addColorStop(1, 'rgba(70,55,35,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 190, 256, 66);
    // escorridos de chuva
    const r = rng(color.length * 31);
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = 'rgba(60,50,40,0.08)';
      ctx.fillRect(r() * 256, 0, 2 + r() * 4, 40 + r() * 120);
    }
    return toTexture(c);
  });
}

/** Porta de aço de enrolar (fechada). */
export function steelDoorTexture(): THREE.Texture {
  return cached('steel', () => {
    const [c, ctx] = canvas(128, 128);
    for (let y = 0; y < 128; y += 8) {
      ctx.fillStyle = '#8d9196';
      ctx.fillRect(0, y, 128, 6);
      ctx.fillStyle = '#5f6266';
      ctx.fillRect(0, y + 6, 128, 2);
    }
    speckle(ctx, 128, 128, 120, ['rgba(140,70,30,0.5)'], 9, 3);
    return toTexture(c);
  });
}

/** Letreiro pintado à mão. */
export function signTexture(
  text: string,
  bg: string,
  fg: string,
  sub?: string,
): THREE.Texture {
  return cached(`sign${text}${bg}${fg}${sub}`, () => {
    const [c, ctx] = canvas(512, 128);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = fg;
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 500, 116);
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold ${sub ? 52 : 62}px "Arial Black", Impact, sans-serif`;
    ctx.fillText(text, 256, sub ? 52 : 66, 480);
    if (sub) {
      ctx.font = 'bold 26px Arial, sans-serif';
      ctx.fillText(sub, 256, 102, 480);
    }
    speckle(ctx, 512, 128, 300, ['rgba(255,255,255,0.12)', 'rgba(0,0,0,0.1)'], 10, 3);
    return toTexture(c);
  });
}

/** Muro com pichação e propaganda pintada. */
export function muralTexture(base: string, text: string, color: string): THREE.Texture {
  return cached(`mural${base}${text}`, () => {
    const [c, ctx] = canvas(512, 128);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 128);
    speckle(ctx, 512, 128, 2000, ['rgba(0,0,0,0.06)', 'rgba(255,255,255,0.06)'], 11, 2);
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 44px Impact, "Arial Black", sans-serif';
    ctx.fillText(text, 256, 60, 470);
    // rabisco
    const r = rng(text.length);
    ctx.strokeStyle = 'rgba(20,20,20,0.7)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(30 + r() * 60, 110);
    for (let i = 0; i < 6; i++) ctx.lineTo(30 + r() * 140, 85 + r() * 35);
    ctx.stroke();
    return toTexture(c);
  });
}
