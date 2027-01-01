import * as THREE from 'three';

export interface FormaDoPeixe {
  /** Comprimento (m) de um de um quilo; altura e grossura do corpo em relação ao comprimento. */
  comp: number;
  alto: number;
  larg: number;
  dorso: string;
  lado: string;
  barriga: string;
  barbatana: string;
  cauda: 'forca' | 'lua' | 'reta' | 'redonda';
  desenho: 'liso' | 'listras' | 'riscos' | 'pintas' | 'faixa' | 'escamas';
  risco: string;
  bico?: boolean;
  vela?: boolean;
}

type P3 = [number, number, number];
/** O contorno de quase todo peixe: [lugar do focinho (0) à cauda (1), altura, grossura]. */
const PERFIL: P3[] = [[0, 0.04, 0.1], [0.02, 0.2, 0.36], [0.06, 0.42, 0.6], [0.12, 0.66, 0.84], [0.2, 0.88, 0.97], [0.3, 0.99, 1], [0.42, 0.98, 0.97], [0.54, 0.86, 0.84], [0.66, 0.66, 0.62], [0.77, 0.43, 0.38], [0.86, 0.28, 0.2], [0.91, 0.27, 0.12]];
const LADOS = 14;
const [LT, AT] = [256, 128];

/** A pele: dorso, lado, barriga, escamas, o desenho de cada espécie, guelra, boca e olho. A faixa de baixo é das barbatanas. */
function pele(f: FormaDoPeixe): THREE.CanvasTexture {
  const t = document.createElement('canvas');
  t.width = LT;
  t.height = AT;
  const g = t.getContext('2d')!;
  const H = 108;
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, f.dorso);
  gr.addColorStop(0.24, f.dorso);
  gr.addColorStop(0.46, f.lado);
  gr.addColorStop(0.66, f.lado);
  gr.addColorStop(0.84, f.barriga);
  gr.addColorStop(1, f.barriga);
  g.fillStyle = gr;
  g.fillRect(0, 0, LT, H);
  // escamas miúdas
  const passo = f.desenho === 'escamas' ? 9 : 6;
  for (let y = 0; y < H; y += passo * 0.62) for (let x = 52 + ((y / (passo * 0.62)) % 2) * (passo / 2); x < 236; x += passo) {
    g.strokeStyle = 'rgba(0,0,0,.13)';
    g.lineWidth = 1;
    g.beginPath();
    g.arc(x, y, passo * 0.5, -1.2, 1.2);
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,.07)';
    g.fillRect(x - 1, y - 1, 2, 1.5);
  }
  g.fillStyle = g.strokeStyle = f.risco;
  if (f.desenho === 'listras') for (let i = 0; i < 9; i++) {
    g.globalAlpha = 0.42;
    g.fillRect(62 + i * 19, 10, 7, 58 - (i % 2) * 12);
  }
  if (f.desenho === 'riscos') for (let i = 0; i < 6; i++) {
    g.globalAlpha = 0.5;
    g.fillRect(52, 26 + i * 9, 190, 2.5);
  }
  if (f.desenho === 'faixa') {
    g.globalAlpha = 0.85;
    g.fillRect(50, 52, 206, 4);
  }
  if (f.desenho === 'pintas') for (let i = 0; i < 46; i++) {
    g.globalAlpha = 0.7;
    g.beginPath();
    g.ellipse(58 + ((i * 47) % 182), 14 + ((i * 29) % 60), 3.4, 2.6, 0, 0, 7);
    g.fill();
  }
  if (f.desenho === 'escamas') {
    const q = g.createLinearGradient(120, 0, LT, 0);
    q.addColorStop(0, `${f.risco}00`);
    q.addColorStop(1, f.risco);
    g.globalAlpha = 0.6;
    g.fillStyle = q;
    g.fillRect(120, 20, LT - 120, 66);
  }
  g.globalAlpha = 1;
  // cabeça lisa, guelra, boca e olho
  const c = g.createLinearGradient(0, 0, 60, 0);
  c.addColorStop(0, 'rgba(0,0,0,.28)');
  c.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = c;
  g.fillRect(0, 0, 60, 80);
  g.strokeStyle = 'rgba(0,0,0,.5)';
  g.lineWidth = 2.5;
  g.beginPath();
  g.arc(26, 52, 27, -1.05, 1.05);
  g.stroke();
  g.strokeStyle = 'rgba(190,70,60,.4)';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(29, 52, 27, -0.9, 0.9);
  g.stroke();
  g.strokeStyle = 'rgba(20,10,8,.75)';
  g.beginPath();
  g.moveTo(0, 62);
  g.lineTo(14, 68);
  g.stroke();
  for (const [r, k] of [[6.6, '#2a2018'], [5.6, '#e9d48a'], [3.3, '#0c0a08']] as [number, string][]) {
    g.fillStyle = k;
    g.beginPath();
    g.ellipse(24, 38, r * 0.72, r, 0, 0, 7);
    g.fill();
  }
  g.fillStyle = '#fff';
  g.fillRect(23, 34.5, 2, 2);
  // barbatanas: raios finos
  g.fillStyle = f.barbatana;
  g.fillRect(0, H + 2, LT, AT - H - 2);
  for (let i = 0; i < LT; i += 5) {
    g.fillStyle = i % 2 ? 'rgba(0,0,0,.3)' : 'rgba(255,255,255,.16)';
    g.fillRect(i, H + 2, 2, AT - H - 2);
  }
  const x = new THREE.CanvasTexture(t);
  x.colorSpace = THREE.SRGBColorSpace;
  x.anisotropy = 4;
  return x;
}

/** Peixe de um metro, com a cabeça para +x e o dorso para cima. */
export function peixe3d(f: FormaDoPeixe): THREE.Mesh {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const x = (t: number) => 0.5 - t;
  const A = f.alto;
  PERFIL.forEach(([t, h, w], i) => {
    const [a, b] = [PERFIL[Math.max(0, i - 1)], PERFIL[Math.min(PERFIL.length - 1, i + 1)]];
    const abre = ((b[1] - a[1]) * A) / (b[0] - a[0]);
    for (let j = 0; j <= LADOS; j++) {
      const q = (j / LADOS) * Math.PI * 2;
      const [s, c] = [Math.sin(q), Math.cos(q)];
      pos.push(x(t), c * h * A * (c < 0 ? 0.94 : 1), s * w * f.larg);
      const n = new THREE.Vector3(abre, c / (A * h + 0.01), s / (f.larg * w + 0.01));
      n.x *= n.length();
      n.normalize();
      nor.push(n.x, n.y, n.z);
      // (os dois lados usam a mesma pele: do dorso à barriga)
      uv.push(Math.min(0.998, t / 0.91), 1 - ((q > Math.PI ? 2 * Math.PI - q : q) / Math.PI) * (106 / AT));
    }
  });
  const V = LADOS + 1;
  for (let i = 0; i < PERFIL.length - 1; i++) for (let j = 0; j < LADOS; j++) idx.push(i * V + j, (i + 1) * V + j, i * V + j + 1, i * V + j + 1, (i + 1) * V + j, (i + 1) * V + j + 1);
  // barbatanas: folhas finas, vistas dos dois lados
  const folha = (a: P3, b: P3, d: P3, u0 = 0, u1 = 0.3) => {
    const n = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).cross(new THREE.Vector3(...d).sub(new THREE.Vector3(...a))).normalize();
    for (const s of [1, -1]) {
      const k = pos.length / 3;
      for (const [p, u, v] of [[a, u0, 2], [b, u0, 16], [d, u1, 16]] as [P3, number, number][]) {
        pos.push(...p);
        nor.push(n.x * s, n.y * s + 0.25, n.z * s);
        uv.push(u, v / AT);
      }
      if (s > 0) idx.push(k, k + 1, k + 2);
      else idx.push(k, k + 2, k + 1);
    }
  };
  const fim = x(0.9);
  const [pt, pa, pm] = { forca: [0.14, 0.95, 0.05], lua: [0.14, 1.25, 0.03], reta: [0.11, 0.7, 0.1], redonda: [0.11, 0.55, 0.12] }[f.cauda];
  for (const s of [1, -1]) {
    folha([fim, s * A * 0.25, 0], [fim - pt, s * A * pa, 0], [fim - pm, 0, 0]);
    folha([fim, s * A * 0.25, 0], [fim - pm, 0, 0], [fim, 0, 0]);
  }
  const dorsal = f.vela ? 1.9 : 0.55;
  const [de, ate, N] = f.vela ? [0.16, 0.66, 10] : [0.28, 0.64, 7];
  for (let i = 0; i < N; i++) {
    const [t0, t1] = [de + ((ate - de) * i) / N, de + ((ate - de) * (i + 1)) / N];
    const sobe = (t: number, q: number) => A * (0.82 + dorsal * Math.sin(Math.PI * (0.25 + 0.75 * ((t - de) / (ate - de)))) * (q % 2 ? 0.93 : 1));
    folha([x(t0), A * 0.6, 0], [x(t0), sobe(t0, i), 0], [x(t1), sobe(t1, i + 1), 0], i / N, (i + 1) / N);
    folha([x(t0), A * 0.6, 0], [x(t1), sobe(t1, i + 1), 0], [x(t1), A * 0.55, 0], i / N, (i + 1) / N);
  }
  folha([x(0.6), -A * 0.6, 0], [x(0.74), -A * 1.05, 0], [x(0.78), -A * 0.35, 0]);
  folha([x(0.34), -A * 0.85, 0], [x(0.46), -A * 1.25, 0], [x(0.44), -A * 0.8, 0]);
  for (const s of [1, -1]) folha([x(0.25), -A * 0.15, s * f.larg * 0.95], [x(0.42), -A * 0.45, s * f.larg * 1.9], [x(0.27), -A * 0.45, s * f.larg * 0.9]);
  if (f.bico) for (const [y, z] of [[0.012, 0], [-0.006, 0.01], [-0.006, -0.01]]) folha([x(0.015), y, z], [x(-0.26), 0.002, 0], [x(0.015), y > 0 ? -0.008 : 0.006, -z], 0.4, 0.5);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: pele(f), roughness: 0.34, metalness: 0.1 }));
  m.castShadow = true;
  return m;
}

/** A bota que às vezes vem no anzol (também com um metro, para caber no mesmo jeito de segurar). */
export function bota3d(): THREE.Mesh {
  const partes = [[0.34, 0.62, 0.3, -0.16, 0.16], [0.72, 0.26, 0.3, 0.06, -0.24], [0.78, 0.07, 0.33, 0.06, -0.4], [0.38, 0.08, 0.34, -0.16, 0.45]];
  const pos: number[] = [];
  const nor: number[] = [];
  const cor: number[] = [];
  partes.forEach(([w, h, d, px, py], i) => {
    const g = new THREE.BoxGeometry(w, h, d, 1, 1, 1).toNonIndexed().translate(px, py, 0);
    pos.push(...g.attributes.position.array);
    nor.push(...g.attributes.normal.array);
    const k = new THREE.Color(['#4a3a2a', '#54422f', '#1c1916', '#6a543a'][i]);
    for (let q = 0; q < g.attributes.position.count; q++) cor.push(k.r, k.g, k.b);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
}
