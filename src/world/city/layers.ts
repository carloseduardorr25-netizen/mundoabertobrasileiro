import { chave } from '../../visual/nivel';
import * as THREE from 'three';
import { comLuz } from './luz';
import { LE_COR } from './malha';

/**
 * Texturas do chão da cidade (asfalto, calçamento, calçada, terra...), todas numa textura em
 * camadas: o chão e as ruas de um bloco inteiro saem numa chamada de desenho só. Cada vértice
 * diz a camada e a coordenada de textura em metros já dividida pelo tamanho do ladrilho.
 */
export const LAYER = {
  asfalto: 0,
  asfalto_ruim: 1,
  paralelepipedo: 2,
  cimento: 3,
  terra: 4,
  areia: 5,
  pedra_portuguesa: 6,
  escada: 7,
  calcada: 8,
  ladrilho: 9,
  bloquete: 10,
  grama: 11,
  meio_fio: 12,
  tinta: 13,
  chao: 14,
} as const;
export type LayerName = keyof typeof LAYER;

/** Tamanho (m) de um ladrilho de cada camada. */
export const TILE: Record<LayerName, number> = {
  asfalto: 6,
  asfalto_ruim: 8,
  paralelepipedo: 4,
  cimento: 3,
  terra: 6,
  areia: 6,
  pedra_portuguesa: 3,
  escada: 2,
  calcada: 2,
  ladrilho: 1.2,
  bloquete: 1.2,
  grama: 3,
  meio_fio: 1,
  tinta: 1,
  chao: 7,
};

/** Piso de uma via (cidade.json) -> camada. */
export function pisoLayer(piso: string): LayerName {
  switch (piso) {
    case 'asfalto':
      return 'asfalto';
    case 'asfalto_ruim':
      return 'asfalto_ruim';
    case 'paralelepipedo':
      return 'paralelepipedo';
    case 'cimento':
      return 'cimento';
    case 'terra':
      return 'terra';
    case 'areia':
      return 'areia';
    case 'pedra_portuguesa':
      return 'pedra_portuguesa';
    case 'escada':
      return 'escada';
    case 'bloquete':
      return 'bloquete';
    default:
      return 'asfalto';
  }
}

const S = 256;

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

function speckle(g: CanvasRenderingContext2D, n: number, colors: string[], seed: number, size = 2): void {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[Math.floor(r() * colors.length)];
    const w = size * (0.5 + r());
    const h = size * (0.5 + r());
    const x = r() * S;
    const y = r() * S;
    g.fillRect(x, y, w, h);
    // repete nas bordas para o ladrilho não ter costura
    if (x + w > S) g.fillRect(x - S, y, w, h);
    if (y + h > S) g.fillRect(x, y - S, w, h);
  }
}

/** Manchas suaves e grandes (sem costura no ladrilho): quebram a repetição da textura. */
function blotches(g: CanvasRenderingContext2D, n: number, rgb: string, alpha: number, r0: number, r1: number, seed: number): void {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = r() * S;
    const y = r() * S;
    const rad = r0 + r() * (r1 - r0);
    const a = alpha * (0.4 + 0.6 * r());
    for (const dx of [-S, 0, S]) {
      for (const dy of [-S, 0, S]) {
        const cx = x + dx;
        const cy = y + dy;
        if (cx + rad < 0 || cx - rad > S || cy + rad < 0 || cy - rad > S) continue;
        const grad = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
        grad.addColorStop(0, `rgba(${rgb},${a})`);
        grad.addColorStop(1, `rgba(${rgb},0)`);
        g.fillStyle = grad;
        g.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
      }
    }
  }
}

type Painter = (g: CanvasRenderingContext2D) => void;

const PAINT: Record<LayerName, Painter> = {
  asfalto: (g) => {
    g.fillStyle = '#4b4b4d';
    g.fillRect(0, 0, S, S);
    blotches(g, 9, '24,24,26', 0.16, 25, 70, 4);
    blotches(g, 6, '110,108,102', 0.08, 20, 55, 5);
    speckle(g, 6000, ['#555558', '#3f3f41', '#5e5d5a', '#444446', '#626160'], 3, 2);
  },
  asfalto_ruim: (g) => {
    g.fillStyle = '#5d5b57';
    g.fillRect(0, 0, S, S);
    blotches(g, 10, '30,30,32', 0.2, 20, 60, 13);
    blotches(g, 6, '128,118,100', 0.14, 15, 45, 14);
    speckle(g, 6000, ['#6a6864', '#4f4d4a', '#77736b', '#55534f'], 11, 2);
    const r = rng(12);
    // remendos e buracos
    for (let i = 0; i < 3; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(35,35,37,0.35)' : 'rgba(120,112,98,0.3)';
      g.beginPath();
      g.ellipse(40 + r() * 176, 40 + r() * 176, 8 + r() * 18, 6 + r() * 12, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = 'rgba(30,30,30,0.35)';
    g.lineWidth = 1.2;
    for (let i = 0; i < 6; i++) {
      let x = r() * S;
      let y = r() * S;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 6; k++) {
        x += (r() - 0.5) * 30;
        y += (r() - 0.5) * 30;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  },
  paralelepipedo: (g) => {
    g.fillStyle = '#5b5348';
    g.fillRect(0, 0, S, S);
    const r = rng(5);
    for (let y = 0; y < 8; y++) {
      let x = -r() * 20;
      while (x < S) {
        const w = 22 + r() * 18;
        const shade = 120 + Math.floor(r() * 50);
        g.fillStyle = `rgb(${shade},${shade - 8},${shade - 22})`;
        g.beginPath();
        g.roundRect(x + 2, y * 32 + 2, w - 4, 28, 6);
        g.fill();
        x += w;
      }
    }
    speckle(g, 800, ['rgba(220,200,150,0.5)'], 6, 2);
  },
  cimento: (g) => {
    g.fillStyle = '#a9a59c';
    g.fillRect(0, 0, S, S);
    blotches(g, 8, '90,85,75', 0.12, 25, 70, 22);
    speckle(g, 5000, ['#b3afa5', '#9c978d', '#a39f95', '#bdb9ae'], 21, 2);
    g.fillStyle = 'rgba(70,66,60,0.4)';
    g.fillRect(0, 0, S, 2);
    g.fillRect(0, 0, 2, S);
  },
  terra: (g) => {
    g.fillStyle = '#a77a52';
    g.fillRect(0, 0, S, S);
    speckle(g, 5000, ['#b48660', '#986c46', '#c09470', '#8e6440'], 31, 3);
    // sulcos de pneu ao longo da estrada
    for (const x of [S * 0.3, S * 0.7]) {
      const grad = g.createLinearGradient(x - 14, 0, x + 14, 0);
      grad.addColorStop(0, 'rgba(80,55,35,0)');
      grad.addColorStop(0.5, 'rgba(80,55,35,0.35)');
      grad.addColorStop(1, 'rgba(80,55,35,0)');
      g.fillStyle = grad;
      g.fillRect(x - 14, 0, 28, S);
    }
    speckle(g, 120, ['#7d7a6a', '#c7c0a8'], 32, 4);
  },
  areia: (g) => {
    g.fillStyle = '#e3cf9f';
    g.fillRect(0, 0, S, S);
    speckle(g, 4000, ['#d6bf8a', '#efdcaf', '#cbb27a', '#f3e6c4'], 1, 2);
    speckle(g, 60, ['#9c8a5f', '#7d7a5a'], 2, 3);
  },
  pedra_portuguesa: (g) => {
    g.fillStyle = '#ece8df';
    g.fillRect(0, 0, S, S);
    g.fillStyle = '#2a2a2a';
    for (let y = 0; y < S; y++) {
      const c = S / 2 + Math.sin((y / S) * Math.PI * 2) * S * 0.22;
      g.fillRect(c - 22, y, 44, 1);
    }
    const r = rng(41);
    g.strokeStyle = 'rgba(120,115,105,0.35)';
    g.lineWidth = 1;
    for (let i = 0; i < 260; i++) {
      const x = r() * S;
      const y = r() * S;
      g.strokeRect(x, y, 7 + r() * 5, 7 + r() * 5);
    }
  },
  escada: (g) => {
    g.fillStyle = '#a8a397';
    g.fillRect(0, 0, S, S);
    speckle(g, 3000, ['#b5b0a4', '#9a958a'], 51, 2);
    // degraus de 33 cm (a textura vale 2 m)
    for (let k = 0; k < 6; k++) {
      const y = (k * S) / 6;
      g.fillStyle = 'rgba(60,56,50,0.55)';
      g.fillRect(0, y, S, 5);
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.fillRect(0, y + 5, S, 3);
    }
  },
  calcada: (g) => {
    g.fillStyle = '#b9b3a8';
    g.fillRect(0, 0, S, S);
    speckle(g, 4000, ['#a9a296', '#c6c0b4', '#9d978b'], 7, 2);
    g.fillStyle = 'rgba(80,75,70,0.45)';
    for (const p of [0, S / 2]) {
      g.fillRect(p, 0, 2, S);
      g.fillRect(0, p, S, 2);
    }
  },
  ladrilho: (g) => {
    // ladrilho hidráulico vermelho e creme
    const n = 6;
    const c = S / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        g.fillStyle = (i + j) % 2 === 0 ? '#9c4e3b' : '#d3c6a8';
        g.fillRect(i * c, j * c, c, c);
        g.fillStyle = (i + j) % 2 === 0 ? 'rgba(211,198,168,0.7)' : 'rgba(156,78,59,0.7)';
        g.beginPath();
        g.arc(i * c + c / 2, j * c + c / 2, c * 0.22, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.strokeStyle = 'rgba(60,40,30,0.5)';
    for (let k = 0; k <= n; k++) {
      g.beginPath();
      g.moveTo(k * c, 0);
      g.lineTo(k * c, S);
      g.moveTo(0, k * c);
      g.lineTo(S, k * c);
      g.stroke();
    }
    speckle(g, 1500, ['rgba(255,255,255,0.12)', 'rgba(0,0,0,0.1)'], 61, 2);
  },
  bloquete: (g) => {
    g.fillStyle = '#5a5853';
    g.fillRect(0, 0, S, S);
    const r = rng(71);
    const h = S / 8;
    for (let y = 0; y < 8; y++) {
      const off = y % 2 ? h : 0;
      for (let x = -1; x < 5; x++) {
        const shade = 140 + Math.floor(r() * 35);
        g.fillStyle = `rgb(${shade},${shade - 4},${shade - 10})`;
        g.beginPath();
        g.roundRect(x * h * 2 + off + 2, y * h + 2, h * 2 - 4, h - 4, 4);
        g.fill();
      }
    }
  },
  grama: (g) => {
    g.fillStyle = '#6f8646';
    g.fillRect(0, 0, S, S);
    speckle(g, 9000, ['#7c9450', '#60773c', '#869c58', '#586d35', '#929f61'], 81, 2);
  },
  meio_fio: (g) => {
    g.fillStyle = '#d9d6cc';
    g.fillRect(0, 0, S, S);
    speckle(g, 2500, ['#cfccc2', '#e4e1d8', '#bdb9ae'], 91, 2);
    g.fillStyle = 'rgba(90,85,75,0.35)';
    g.fillRect(0, 0, 3, S);
  },
  tinta: (g) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, S, S);
    speckle(g, 900, ['#e6e6e6', '#d8d8d8'], 101, 2);
  },
  chao: (g) => {
    // detalhe do terreno: a cor vem dos vértices, isto só dá textura (grão fino e manchas macias)
    g.fillStyle = '#ececec';
    g.fillRect(0, 0, S, S);
    blotches(g, 26, '150,146,138', 0.2, 10, 34, 113);
    blotches(g, 20, '255,255,255', 0.35, 12, 40, 114);
    speckle(g, 9000, ['#f6f6f6', '#dedede', '#ffffff', '#d2d2d2', '#c6c6c6'], 111, 1.4);
    blotches(g, 46, '110,104,92', 0.3, 1.5, 4, 112);
  },
};

let cached: THREE.DataArrayTexture | null = null;

/** Monta (uma vez) a textura em camadas com todos os pisos. */
export function layerTexture(): THREE.DataArrayTexture {
  if (cached) return cached;
  const names = Object.keys(LAYER) as LayerName[];
  const data = new Uint8Array(S * S * 4 * names.length);
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  for (const name of names) {
    g.save();
    g.clearRect(0, 0, S, S);
    PAINT[name](g);
    g.restore();
    const img = g.getImageData(0, 0, S, S);
    // a textura em camadas é lida de baixo para cima: vira a imagem para ficar igual ao canvas
    const layer = LAYER[name];
    for (let y = 0; y < S; y++) {
      const src = (S - 1 - y) * S * 4;
      data.set(img.data.subarray(src, src + S * 4), (layer * S * S + y * S) * 4);
    }
  }
  const tex = new THREE.DataArrayTexture(data, S, S, names.length);
  tex.format = THREE.RGBAFormat;
  tex.type = THREE.UnsignedByteType;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  cached = tex;
  return tex;
}

/**
 * Material do chão da cidade: Lambert (barato no celular) com cor por vértice multiplicada pela
 * camada da textura. `offset` empurra a profundidade (o terreno fica "atrás" das ruas).
 */
export function layerMaterial(offset = 0): THREE.MeshLambertMaterial {
  const tex = layerTexture();
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  if (offset !== 0) {
    m.polygonOffset = true;
    m.polygonOffsetFactor = offset;
    m.polygonOffsetUnits = offset * 2;
  }
  m.onBeforeCompile = (sh) => {
    sh.uniforms.tLayers = { value: tex };
    // a camada vem no quarto byte da cor (ver geo.ts)
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 uvL;\nflat varying float vLayer;\nvarying vec2 vUvL;')
      .replace('#include <color_vertex>', LE_COR + '\nvLayer = floor(color.a * 255.0 + 0.5);\nvColor.a = 1.0;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvUvL = uvL;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform highp sampler2DArray tLayers;\nflat varying float vLayer;\nvarying vec2 vUvL;')
      .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb *= texture(tLayers, vec3(vUvL, vLayer)).rgb;
// manchas grandes e tortas por cima do ladrilho: o chão de perto não repete o de longe
if (vLayer < 3.5 || (vLayer > 6.5 && vLayer < 10.5)) {
  vec2 gp = vWp.xz * mat2(0.8, 0.6, -0.6, 0.8);
  float ga = texture(tLayers, vec3(gp / 31.0, 14.0)).g;
  float gb = texture(tLayers, vec3(gp.yx / 11.3, 14.0)).g;
  diffuseColor.rgb *= 0.62 + 0.58 * ga * gb;
}`);
    comLuz(sh, 'chao');
  };
  m.customProgramCacheKey = () => chave('cidade-camadas');
  return m;
}
