import * as THREE from 'three';
import type { Planta } from '../world/servicos/Planta';

const BRUMA = new THREE.Color('#c3d8e6');
/** Malha leve do que está longe: cor por vértice, sem luz de sala, que escurece à noite. */
class Longe {
  private pos: number[] = [];
  private cor: number[] = [];
  private noite: number[] = [];
  private c = new THREE.Color();
  private tri(a: number[], b: number[], c: number[], cor: string, acesa: boolean): void {
    const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = new THREE.Vector3(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx).normalize();
    const luz = 0.5 + 0.2 * Math.max(0, n.y) + 0.1 * n.x + 0.08 * n.z;
    for (const p of [a, b, c]) {
      this.pos.push(...p);
      this.c.set(cor).multiplyScalar(luz).lerp(BRUMA, Math.min(0.7, Math.hypot(p[0], p[2]) / 900));
      this.cor.push(this.c.r, this.c.g, this.c.b);
      if (acesa) this.noite.push(1, 0.72, 0.32);
      else this.noite.push(this.c.r * 0.12, this.c.g * 0.16, this.c.b * 0.3);
    }
  }
  quad(a: number[], b: number[], c: number[], d: number[], cor: string, acesa = false): void {
    this.tri(a, b, c, cor, acesa);
    this.tri(a, c, d, cor, acesa);
  }
  /** Prédio sem fundo nem base: frente, lados e teto. */
  bloco([w, h, p]: number[], [x, y, z]: number[], cor: string): void {
    const [a, b, f, t] = [x - w / 2, x + w / 2, z + p / 2, z - p / 2];
    this.quad([a, y, f], [b, y, f], [b, y + h, f], [a, y + h, f], cor);
    this.quad([a, y, t], [a, y, f], [a, y + h, f], [a, y + h, t], cor);
    this.quad([b, y, f], [b, y, t], [b, y + h, t], [b, y + h, f], cor);
    this.quad([a, y + h, f], [b, y + h, f], [b, y + h, t], [a, y + h, t], cor);
  }
  torno(perfil: number[][], [x, , z]: number[], cor: string, n: number): void {
    for (let k = 0; k + 1 < perfil.length; k++) for (let i = 0; i < n; i++) {
      const p = (r: number, y: number, j: number) => [x + Math.sin((j * Math.PI * 2) / n) * r, y, z + Math.cos((j * Math.PI * 2) / n) * r];
      const [[r0, y0], [r1, y1]] = [perfil[k], perfil[k + 1]];
      this.quad(p(r0, y0, i), p(r0, y0, i + 1), p(r1, y1, i + 1), p(r1, y1, i), cor);
    }
  }
  copa([x, y, z]: number[], r: number, cor: string): void {
    this.torno([[r * 0.55, y], [r, y + r * 0.6], [r * 0.75, y + r * 1.3], [0.05, y + r * 1.65]], [x, 0, z], cor, 7);
  }
  /** Entrega a malha na varanda, com o dia e a noite do relógio. */
  poe(p: Planta, x: number, z: number): void {
    const g = new THREE.BufferGeometry();
    const atr = (l: number[]) => new THREE.Float32BufferAttribute(l, 3);
    g.setAttribute('position', atr(this.pos));
    const cor = atr(this.cor.slice());
    g.setAttribute('color', cor);
    const malha = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }));
    malha.position.copy(p.em(x, 0, z));
    malha.name = 'vista da varanda';
    p.alvo.add(malha);
    let antes = -1;
    p.cena.cada.push(() => {
      const h = p.ctx.clock.hour;
      const dia = THREE.MathUtils.smoothstep(h, 5, 6.6) * (1 - THREE.MathUtils.smoothstep(h, 17.2, 18.8));
      if (Math.abs(dia - antes) < 0.03 && antes >= 0) return;
      antes = dia;
      const a = cor.array as Float32Array;
      for (let i = 0; i < a.length; i++) a[i] = this.noite[i] + (this.cor[i] - this.noite[i]) * dia;
      cor.needsUpdate = true;
    });
  }
}

/** O que se vê da varanda da suíte: tudo além do parapeito, com o chão 9 m abaixo. */
const F = -9;

export function vistaDoMar(p: Planta, z: number): void {
  const m = new Longe();
  const faixa = (a: number, b: number, y: number, cor: string) => m.quad([-260, y, -a], [260, y, -a], [260, y, -b], [-260, y, -b], cor);
  faixa(0.2, 9, F, '#8a8f8a');
  faixa(9, 13, F + 0.02, '#efe9da');
  faixa(13, 46, F, '#ecd9ac');
  faixa(46, 50, F - 0.05, '#cdb888');
  faixa(50, 52, F - 0.05, '#f4faf8');
  faixa(52, 78, F - 0.08, '#5fc0c0');
  faixa(78, 81, F - 0.06, '#dff2f0');
  faixa(81, 620, F - 0.1, '#2f86a8');
  // guarda-sóis, coqueiros e jangadas
  for (let i = 0; i < 18; i++) {
    const [x, d] = [-52 + i * 6 + ((i * 7) % 5), 22 + ((i * 11) % 18)];
    const cor = ['#e0443a', '#f2c12e', '#2f86c0', '#ffffff'][i % 4];
    m.torno([[1.5, F + 2.0], [0.05, F + 2.6]], [x, 0, -d], cor, 8);
  }
  for (let i = 0; i < 9; i++) {
    const x = -40 + i * 10 + ((i * 3) % 4);
    for (const [a, b, c, d] of [[0, 0, 0.4, 4], [0.4, 4, 1.1, 7.4]]) m.quad([x + a - 0.17, F + b, -14.6], [x + a + 0.17, F + b, -14.6], [x + c + 0.13, F + d, -14.7], [x + c - 0.13, F + d, -14.7], '#a08a68');
    for (let k = 0; k < 8; k++) {
      const a = k * 0.785;
      const [s, c] = [Math.sin(a), Math.cos(a)];
      for (const f of [1, -1]) m.quad([x + 1.1 - c * 0.35 * f, F + 7.4, -14.8 + s * 0.35 * f], [x + 1.1 + c * 0.35 * f, F + 7.4, -14.8 - s * 0.35 * f], [x + 1.1 + s * 2.9 + c * 0.08 * f, F + 6.3, -14.8 + c * 2.9 - s * 0.08 * f], [x + 1.1 + s * 2.9 - c * 0.08 * f, F + 6.3, -14.8 + c * 2.9 + s * 0.08 * f], k % 2 ? '#5f9a3c' : '#4c8432');
    }
  }
  for (const [a, d, k] of [[-30, 105, 2.2], [18, 130, 2.6], [52, 96, 2.0], [-70, 160, 3]]) m.quad([a - 1.6 * k, F + 0.4, -d], [a + 1.4 * k, F + 0.4, -d], [a + 0.2 * k, F + 4 * k, -d], [a + 0.1 * k, F + 4 * k, -d], '#ffffff');
  m.poe(p, -2.85, z);
}

export function vistaDaCidade(p: Planta, z: number): void {
  const m = new Longe();
  m.quad([-300, F, -0.2], [300, F, -0.2], [300, F, -500], [-300, F, -500], '#8f9484');
  m.quad([-300, F + 0.05, -3], [300, F + 0.05, -3], [300, F + 0.05, -11], [-300, F + 0.05, -11], '#55575a');
  for (let i = 0; i < 26; i++) m.quad([-78 + i * 6, F + 0.1, -6.9], [-75 + i * 6, F + 0.1, -6.9], [-75 + i * 6, F + 0.1, -7.1], [-78 + i * 6, F + 0.1, -7.1], '#e8d24a');
  // quarteirões: casas de telha perto, prédios ao longe
  const paredes = ['#ead9b8', '#d9b99a', '#c9d4d0', '#e8c8a8', '#d8cfe0', '#f0e8d4'];
  for (let fila = 0; fila < 6; fila++) for (let i = 0; i < 15; i++) {
    const h = (i * 7919 + fila * 104729) % 97;
    const w = 7 + (h % 4);
    const alto = fila < 2 ? 3.5 + (h % 4) * 1.2 : 5 + (h % 9) * (fila > 3 ? 3 : 1.7);
    const x = -84 + i * 12 + (h % 3) + (fila % 2) * 5;
    const zz = -16 - fila * 19 - (h % 5);
    const cor = paredes[h % 6];
    m.bloco([w, alto, 9], [x, F, zz], cor);
    // janelas de frente para o hotel
    const n = Math.min(6, Math.floor(alto / 2.8));
    for (let a = 0; a < n; a++) for (let k = 0; k < (fila > 3 ? 2 : 3); k++) {
      const wx = x - w / 2 + ((k + 0.5) * w) / (fila > 3 ? 2 : 3);
      const y = F + 1 + a * 2.8;
      m.quad([wx - 0.55, y, zz + 4.53], [wx + 0.55, y, zz + 4.53], [wx + 0.55, y + 1.1, zz + 4.53], [wx - 0.55, y + 1.1, zz + 4.53], '#4a6a80', (h + a * 3 + k) % 3 === 0);
    }
    if (alto > 9) continue;
    const t = F + alto;
    m.quad([x - w / 2 - 0.3, t, zz + 4.8], [x + w / 2 + 0.3, t, zz + 4.8], [x + w / 2 + 0.3, t + 1.7, zz], [x - w / 2 - 0.3, t + 1.7, zz], '#b8532f');
  }
  // a torre da igreja e o verde das praças
  m.bloco([5, 17, 5], [22, F, -52], '#f7f1e0');
  m.torno([[3.6, F + 17], [0.1, F + 23]], [22, 0, -52], '#7a8f9a', 4);
  for (let i = 0; i < 16; i++) m.copa([-60 + i * 8.5, F, -13.6 - (i % 2) * 22], 2.1 + (i % 3) * 0.3, ['#4f8f3a', '#3f7a34', '#6aa544'][i % 3]);
  // a serra lá no fundo
  for (let i = 0; i < 12; i++) m.quad([-330 + i * 55, F, -330], [-250 + i * 55, F, -330], [-275 + i * 55, F + 26 + ((i * 5) % 7) * 5, -340], [-300 + i * 55, F + 26 + ((i * 5) % 7) * 5, -340], i % 2 ? '#6f8f8a' : '#7f9a94');
  m.poe(p, -2.85, z);
}
