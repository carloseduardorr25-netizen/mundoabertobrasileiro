import * as THREE from 'three';

/** A casinha que se levanta na obra, serviço por serviço. Frente para +x; medidas a partir do meio do lote. */
export type Etapa = 'alicerce' | 'paredes' | 'telhado' | 'esquadria' | 'reboco' | 'pintura';
export const ETAPAS: { id: Etapa; n: number; nome: string }[] = [
  { id: 'alicerce', n: 4, nome: 'Alicerce' },
  { id: 'paredes', n: 12, nome: 'Paredes' },
  { id: 'telhado', n: 6, nome: 'Telhado' },
  { id: 'esquadria', n: 2, nome: 'Porta e janelas' },
  { id: 'reboco', n: 4, nome: 'Reboco' },
  { id: 'pintura', n: 4, nome: 'Pintura' },
];
export const TOTAL = ETAPAS.reduce((s, e) => s + e.n, 0);
/** Em que etapa está quem já fez `n` serviços, e qual é o serviço dela. */
export function etapaDe(n: number): { e: (typeof ETAPAS)[number]; i: number } | null {
  for (const e of ETAPAS) {
    if (n < e.n) return { e, i: n };
    n -= e.n;
  }
  return null;
}

/** Meia medida (x = fundo, z = frente), pé-direito, espessura da parede e altura do piso. */
export const MEIA = { x: 3.4, z: 3 };
const PE = 2.7;
const ESP = 0.16;
export const PISO = 0.24;
type Vao = [a: number, b: number, y0: number, y1: number];
/** Paredes: frente, fundo, lado de lá e lado de cá. O eixo de cada uma e os vãos dela. */
export const PAREDES: { fixo: 'x' | 'z'; em: number; vaos: Vao[] }[] = [
  { fixo: 'x', em: MEIA.x, vaos: [[0.7, 1.65, 0, 2.1], [-2.0, -0.7, 0.95, 2.05]] },
  { fixo: 'x', em: -MEIA.x, vaos: [[-0.6, 0.6, 1.0, 2.0]] },
  { fixo: 'z', em: MEIA.z, vaos: [[-0.6, 0.6, 1.0, 2.0]] },
  { fixo: 'z', em: -MEIA.z, vaos: [[-0.6, 0.6, 1.0, 2.0]] },
];
const PINTURAS = ['#e8b64a', '#6fb8a0', '#d98a6a', '#8fb4d8'];
const TIJOLO = '#ffffff';
const REBOCO = '#bdb7aa';

interface Bloco {
  c: [number, number, number];
  h: [number, number, number];
}
/** Pedaços cheios de uma parede entre duas alturas. */
function pedacos(k: number, y0: number, y1: number): Bloco[] {
  const p = PAREDES[k];
  const L = p.fixo === 'x' ? MEIA.z + ESP / 2 : MEIA.x - ESP / 2;
  const cortes = [...new Set([-L, L, ...p.vaos.flatMap(([a, b]) => [a, b])])].sort((a, b) => a - b);
  const out: Bloco[] = [];
  for (let i = 1; i < cortes.length; i++) {
    const [a, b] = [cortes[i - 1], cortes[i]];
    const m = (a + b) / 2;
    const vao = p.vaos.find((v) => m > v[0] && m < v[1]);
    const alturas = vao ? [[y0, Math.min(y1, vao[2])], [Math.max(y0, vao[3]), y1]] : [[y0, y1]];
    for (const [u, v] of alturas) {
      if (v - u < 0.02) continue;
      const y = (u + v) / 2 + PISO;
      const [hl, hy] = [(b - a) / 2, (v - u) / 2];
      out.push(p.fixo === 'x' ? { c: [p.em, y, m], h: [ESP / 2, hy, hl] } : { c: [m, y, p.em], h: [hl, hy, ESP / 2] });
    }
  }
  return out;
}

/** Junta caixas e telhas numa malha só, com a cor em cada ponto e o desenho na medida certa. */
class Junta {
  p: number[] = [];
  n: number[] = [];
  c: number[] = [];
  uv: number[] = [];
  private cor = new THREE.Color();

  quad(a: THREE.Vector3Tuple, b: THREE.Vector3Tuple, c: THREE.Vector3Tuple, d: THREE.Vector3Tuple, cor: string): void {
    const [A, B, C, D] = [a, b, c, d].map((q) => new THREE.Vector3(...q));
    const n = B.clone().sub(A).cross(D.clone().sub(A)).normalize();
    const [w, h] = [B.distanceTo(A), D.distanceTo(A)];
    this.cor.set(cor);
    // (a fiada continua de um pedaço para o outro)
    const u0 = Math.abs(n.x) > 0.5 ? A.z : A.x;
    const s = Math.abs(n.x) > 0.5 ? Math.sign(B.z - A.z) : Math.sign(B.x - A.x);
    for (const [q, u, v] of [[A, 0, 0], [B, w, 0], [C, w, h], [A, 0, 0], [C, w, h], [D, 0, h]] as [THREE.Vector3, number, number][]) {
      this.p.push(q.x, q.y, q.z);
      this.n.push(n.x, n.y, n.z);
      this.c.push(this.cor.r, this.cor.g, this.cor.b);
      this.uv.push(u0 + (s || 1) * u, A.y + v);
    }
  }
  caixa({ c: [x, y, z], h: [a, b, d] }: Bloco, cor: string): void {
    const [x0, x1, y0, y1, z0, z1] = [x - a, x + a, y - b, y + b, z - d, z + d];
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], cor);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], cor);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], cor);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], cor);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], cor);
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], cor);
  }
  malha(m: THREE.Material): THREE.Mesh | null {
    if (!this.p.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    const o = new THREE.Mesh(g, m);
    o.castShadow = o.receiveShadow = true;
    return o;
  }
}

function folha(w: number, h: number, m: [number, number], pinta: (g: CanvasRenderingContext2D) => void): THREE.Texture {
  const q = document.createElement('canvas');
  q.width = w;
  q.height = h;
  pinta(q.getContext('2d')!);
  const t = new THREE.CanvasTexture(q);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / m[0], 1 / m[1]);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
let mats: { tijolo: THREE.Material; liso: THREE.Material; telha: THREE.Material } | null = null;
function materiais() {
  if (mats) return mats;
  // tijolo de oito furos: 20 cm × 20 cm, com a massa escorrida
  const tijolo = folha(256, 128, [0.8, 0.4], (g) => {
    g.fillStyle = '#9d968a';
    g.fillRect(0, 0, 256, 128);
    for (let y = 0; y < 2; y++) for (let x = -1; x < 4; x++) {
      const [X, Y] = [x * 64 + (y ? 32 : 0) + 2, y * 64 + 2];
      g.fillStyle = ['#b9602f', '#c46b38', '#ad5529', '#bf6533'][(x + y * 2 + 5) % 4];
      g.fillRect(X, Y, 60, 60);
      g.fillStyle = 'rgba(0,0,0,.13)';
      for (let k = 6; k < 60; k += 9) g.fillRect(X, Y + k, 60, 2.5);
      g.fillStyle = 'rgba(255,240,220,.18)';
      g.fillRect(X, Y, 60, 3);
    }
  });
  const liso = folha(128, 128, [1.6, 1.6], (g) => {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, 128, 128);
    let s = 7;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(90,80,60,${0.015 + r() * 0.025})`;
      g.beginPath();
      g.ellipse(r() * 128, r() * 128, 3 + r() * 12, 2 + r() * 5, r() * 3, 0, 7);
      g.fill();
    }
  });
  const telha = folha(128, 128, [0.44, 0.7], (g) => {
    for (let x = 0; x < 128; x++) {
      const k = Math.sin((x / 64) * Math.PI * 2);
      g.fillStyle = `rgb(${190 + k * 34},${96 + k * 26},${58 + k * 18})`;
      g.fillRect(x, 0, 1, 128);
    }
    g.fillStyle = 'rgba(60,24,10,.45)';
    for (const y of [0, 64]) g.fillRect(0, y, 128, 6);
  });
  return (mats = {
    tijolo: new THREE.MeshLambertMaterial({ map: tijolo, vertexColors: true }),
    liso: new THREE.MeshLambertMaterial({ map: liso, vertexColors: true }),
    telha: new THREE.MeshLambertMaterial({ map: telha, vertexColors: true, side: THREE.DoubleSide }),
  });
}

/** Desenha a casa com `feitos` serviços prontos. Devolve o grupo e as caixas sólidas dela. */
export function desenhaCasa(feitos: number, cor: number): { grupo: THREE.Group; solidos: Bloco[] } {
  const m = materiais();
  const [tijolo, liso, telha] = [new Junta(), new Junta(), new Junta()];
  const solidos: Bloco[] = [];
  const n = {} as Record<Etapa, number>;
  let r = feitos;
  for (const e of ETAPAS) (n[e.id] = Math.min(e.n, r)), (r -= n[e.id]);
  const [X, Z] = [MEIA.x + 0.22, MEIA.z + 0.22];
  const CONCRETO = '#a8a59c';
  // alicerce: quatro lados, e no último a laje fecha
  if (n.alicerce >= 4) {
    const b: Bloco = { c: [0, PISO / 2 - 0.2, 0], h: [X, PISO / 2 + 0.2, Z] };
    liso.caixa(b, CONCRETO);
    solidos.push(b);
    if (feitos >= TOTAL - 4) liso.caixa({ c: [MEIA.x + 0.62, 0, 1.18], h: [0.42, 0.13, 0.75] }, CONCRETO), solidos.push({ c: [MEIA.x + 0.62, 0, 1.18], h: [0.42, 0.13, 0.75] });
  } else
    for (let k = 0; k < 4; k++) {
      const x = PAREDES[k].fixo === 'x';
      const c: Bloco = x ? { c: [PAREDES[k].em, -0.02, 0], h: [0.24, 0.12, Z] } : { c: [0, -0.02, PAREDES[k].em], h: [X, 0.12, 0.24] };
      // (a vala marcada na terra, e o concreto por cima)
      if (k < n.alicerce) liso.caixa(c, CONCRETO);
      else liso.caixa({ c: [c.c[0], 0.01, c.c[2]], h: [c.h[0], 0.02, c.h[2]] }, '#6a4a2e');
    }
  for (let k = 0; k < 4; k++) {
    const fiadas = Math.floor(n.paredes / 4) + (k < n.paredes % 4 ? 1 : 0);
    if (!fiadas) continue;
    const [j, c] = k < n.pintura ? [liso, PINTURAS[cor % 4]] : k < n.reboco ? [liso, REBOCO] : [tijolo, TIJOLO];
    for (const b of pedacos(k, 0, (PE / 3) * fiadas)) j.caixa(b, c), solidos.push(b);
    // barrado mais escuro na parede pintada
    if (k < n.pintura) for (const b of pedacos(k, 0, 0.7)) {
      const f = PAREDES[k].fixo === 'x' ? 0 : 2;
      const h = [...b.h] as Bloco['h'];
      h[f] += 0.012;
      liso.caixa({ c: b.c, h }, ['#a8681c', '#2f7d6a', '#a34a30', '#3f6a9c'][cor % 4]);
    }
  }
  // telhado de duas águas, cumeeira no sentido da rua
  const CUME = PE + PISO + 1.15;
  const BASE = PE + PISO - 0.06;
  const [bx, bz] = [MEIA.x + 0.6, MEIA.z + 0.45];
  if (n.paredes >= 12 && n.telhado > 0) {
    for (const s of [1, -1]) {
      const z = s * MEIA.z;
      const c = n.pintura >= (s > 0 ? 3 : 4) ? PINTURAS[cor % 4] : n.reboco >= (s > 0 ? 3 : 4) ? REBOCO : TIJOLO;
      const j = c === TIJOLO ? tijolo : liso;
      const [a, b] = [PE + PISO, CUME - 0.12];
      for (const [q, w] of [[z + ESP / 2, 1], [z - ESP / 2, -1]] as const) {
        const e: THREE.Vector3Tuple[] = [[-MEIA.x * w, a, q], [MEIA.x * w, a, q], [0, b, q]];
        j.quad(e[0], e[1], e[2], e[2], c);
      }
    }
    // caibros à mostra enquanto falta telha
    for (let i = 0; i <= 6; i++) for (const s of [1, -1]) {
      const z = -bz + 0.15 + (i * (bz * 2 - 0.3)) / 6;
      liso.quad([0, CUME - 0.05, z - 0.04], [0, CUME - 0.05, z + 0.04], [s * bx, BASE - 0.05, z + 0.04], [s * bx, BASE - 0.05, z - 0.04], '#7a5232');
      liso.quad([0, CUME - 0.05, z + 0.04], [0, CUME - 0.05, z - 0.04], [s * bx, BASE - 0.05, z - 0.04], [s * bx, BASE - 0.05, z + 0.04], '#7a5232');
    }
    for (let i = 0; i < n.telhado; i++) {
      const s = i % 2 ? -1 : 1;
      const k = Math.floor(i / 2);
      const [z0, z1] = [-bz + (k * bz * 2) / 3, -bz + ((k + 1) * bz * 2) / 3];
      const e: THREE.Vector3Tuple[] = s > 0 ? [[bx, BASE, z1], [bx, BASE, z0], [0, CUME, z0], [0, CUME, z1]] : [[-bx, BASE, z0], [-bx, BASE, z1], [0, CUME, z1], [0, CUME, z0]];
      telha.quad(e[0], e[1], e[2], e[3], '#ffffff');
    }
    if (n.telhado >= 6) liso.caixa({ c: [0, CUME + 0.03, 0], h: [0.13, 0.05, bz] }, '#b0562e');
  }
  // porta de madeira e janelas de veneziana
  const MADEIRA = '#7a4a26';
  if (n.esquadria >= 1) {
    const [a, b] = PAREDES[0].vaos[0];
    liso.caixa({ c: [MEIA.x, PISO + 1.05, (a + b) / 2], h: [0.035, 1.04, (b - a) / 2] }, MADEIRA);
    for (const y of [0.5, 1.5]) liso.caixa({ c: [MEIA.x + 0.03, PISO + y, (a + b) / 2], h: [0.02, 0.36, 0.3] }, '#8f5a30');
    liso.caixa({ c: [MEIA.x + 0.06, PISO + 1.02, a + 0.1], h: [0.03, 0.03, 0.03] }, '#d8c27a');
    solidos.push({ c: [MEIA.x, PISO + 1.05, (a + b) / 2], h: [0.05, 1.05, (b - a) / 2] });
  }
  if (n.esquadria >= 2)
    for (let k = 0; k < 4; k++) for (const [a, b, y0, y1] of PAREDES[k].vaos.filter((v) => v[2] > 0)) {
      const w = PAREDES[k];
      const no = (u: number, y: number, hu: number, hy: number, e: number, f = 0): Bloco => {
        const em = w.em + Math.sign(w.em) * f;
        return w.fixo === 'x' ? { c: [em, PISO + y, u], h: [e, hy, hu] } : { c: [u, PISO + y, em], h: [hu, hy, e] };
      };
      liso.caixa(no((a + b) / 2, (y0 + y1) / 2, (b - a) / 2, (y1 - y0) / 2, 0.03), '#2f6f86');
      for (let y = y0 + 0.1; y < y1 - 0.04; y += 0.12) liso.caixa(no((a + b) / 2, y, (b - a) / 2 - 0.06, 0.03, 0.015, 0.04), '#4b8ea6');
      liso.caixa(no((a + b) / 2, (y0 + y1) / 2, 0.025, (y1 - y0) / 2, 0.02, 0.05), '#24586b');
      liso.caixa(no((a + b) / 2, y0 - 0.04, (b - a) / 2 + 0.08, 0.04, 0.13), CONCRETO);
    }
  const grupo = new THREE.Group();
  grupo.name = 'casa da obra';
  for (const [j, q] of [[tijolo, m.tijolo], [liso, m.liso], [telha, m.telha]] as const) {
    const o = j.malha(q);
    if (o) grupo.add(o);
  }
  return { grupo, solidos };
}

/** As coisas do canteiro: betoneira, areia, tijolos, telhas e a placa. */
export function desenhaCanteiro(): THREE.Group {
  const m = materiais();
  const g = new THREE.Group();
  g.name = 'canteiro da obra';
  const [t, l] = [new Junta(), new Junta()];
  const { tijolos, telhas, betoneira, entulho } = CANTEIRO;
  t.caixa({ c: [tijolos[0], 0.4, tijolos[1]], h: [0.6, 0.4, 0.8] }, TIJOLO);
  for (let i = 0; i < 6; i++) l.caixa({ c: [telhas[0] - 0.5 + i * 0.2, 0.24, telhas[1]], h: [0.08, 0.24, 0.6] }, i % 2 ? '#b0562e' : '#c4683a');
  // latas de tinta e a porta encostada
  for (let i = 0; i < 3; i++) l.caixa({ c: [entulho[0], 0.16 + (i === 2 ? 0.33 : 0), entulho[1] - 0.2 + (i % 2) * 0.36 + (i === 2 ? 0.18 : 0)], h: [0.14, 0.16, 0.14] }, ['#c9ced2', '#e8b64a', '#6fb8a0'][i]);
  l.caixa({ c: [entulho[0] - 0.1, 0.8, entulho[1] + 0.9], h: [0.04, 0.8, 0.42] }, '#7a4a26');
  // cavalete da betoneira
  const [bx, bz] = betoneira;
  for (const s of [-1, 1]) l.caixa({ c: [bx, 0.42, bz + s * 0.52], h: [0.05, 0.42, 0.05] }, '#d9661c'), l.caixa({ c: [bx, 0.05, bz + s * 0.52], h: [0.45, 0.05, 0.05] }, '#d9661c');
  l.caixa({ c: [bx - 0.05, 0.62, bz + 0.72], h: [0.2, 0.17, 0.15] }, '#33383b');
  for (const q of [t.malha(m.tijolo), l.malha(m.liso)]) if (q) g.add(q);
  const tambor = new THREE.Mesh(new THREE.LatheGeometry([[0.05, -0.42], [0.34, -0.36], [0.46, 0], [0.3, 0.44], [0.27, 0.44], [0.4, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 16), new THREE.MeshLambertMaterial({ color: '#e07a24', side: THREE.DoubleSide }));
  tambor.position.set(bx, 0.95, bz);
  tambor.rotation.z = -0.75;
  tambor.castShadow = true;
  tambor.name = 'tambor';
  const areia = new THREE.Mesh(new THREE.ConeGeometry(1.15, 0.75, 14), new THREE.MeshLambertMaterial({ color: '#d2b47a' }));
  areia.position.set(CANTEIRO.areia[0], 0.33, CANTEIRO.areia[1]);
  areia.receiveShadow = true;
  g.add(tambor, areia);
  const q = document.createElement('canvas');
  q.width = 256;
  q.height = 160;
  const c = q.getContext('2d')!;
  c.fillStyle = '#f4efe2';
  c.fillRect(0, 0, 256, 160);
  c.fillStyle = '#e07a24';
  c.fillRect(0, 0, 256, 46);
  c.fillStyle = '#fff';
  c.textAlign = 'center';
  c.font = 'bold 30px Arial';
  c.fillText('OBRA', 128, 34);
  c.fillStyle = '#1d1d1f';
  c.font = 'bold 24px Arial';
  c.fillText('CASA PRÓPRIA', 128, 86);
  c.font = '20px Arial';
  c.fillText('Precisa-se de ajudante', 128, 122);
  const map = new THREE.CanvasTexture(q);
  map.colorSpace = THREE.SRGBColorSpace;
  const placa = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.0, 1.6), new THREE.MeshLambertMaterial({ map }));
  placa.position.set(CANTEIRO.placa[0], 1.55, CANTEIRO.placa[1]);
  placa.castShadow = true;
  const pes = new Junta();
  for (const s of [-0.6, 0.6]) pes.caixa({ c: [CANTEIRO.placa[0] - 0.05, 0.6, CANTEIRO.placa[1] + s], h: [0.035, 0.6, 0.035] }, '#7a5232');
  g.add(placa, pes.malha(m.liso)!);
  return g;
}
/** Lugar de cada coisa no canteiro (a partir do meio do lote; a rua fica para +x). */
export const CANTEIRO = {
  betoneira: [6.6, -1.2], areia: [6.6, -3.4], tijolos: [6.4, 3.0], telhas: [6.4, 5.0], entulho: [4.6, 5.2], placa: [8.2, -5.4], mestre: [7.4, 1.0],
} as const satisfies Record<string, readonly [number, number]>;
