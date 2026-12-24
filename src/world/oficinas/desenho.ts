import * as THREE from 'three';
import type { CityData } from '../city/CityData';
import type { Lampada } from '../city/luz';
import { cor, rng } from '../city/malha';
import { Obra, type Onde, type U3 } from '../marcos/pecas';
import { malhaDasPlacas } from '../postos/pintura';
import { CORES, PATIO, PINTURA } from './dados';

/** O que não se mexe na oficina de pintura e no pátio da Motor Forte: vai nas malhas do bloco, como as casas. */
const BRANCO = cor('#eceae2');
const PISO = cor('#a9a69d');
const PISO_CLARO = cor('#bdbab1');
const OLEO = cor('#6f6c66');
const ACO = cor('#a7adb0');
const PRETO = cor('#1e2022');
const CINZA = cor('#6c7175');
const AZUL = cor('#1f4fa8');
const LARANJA = cor('#e0701f');
const FUNDO = cor('#8d3f2c');
const LUZ = cor('#fffbe8');
const FAIXAS = ['#c8262b', '#e0701f', '#e8b01c', '#167a3c', '#1f4fa8', '#5a2b86'].map(cor);

type Chao = (u: number, v: number) => number;

export function oficinasDoBloco(data: CityData, key: string, onde: (x: number, z: number) => Onde): void {
  for (const p of [PINTURA, PATIO]) {
    if (p.bloco !== key) continue;
    const m = new Obra(onde(p.x, p.z), p.x, p.z, 0);
    const chao: Chao = (u, v) => data.heightAt(p.x + u, p.z + v);
    piso(m, p.piso, chao, p === PATIO ? 7 : 3);
    if (p === PINTURA) galpao(m, chao);
    else patio(m, chao);
  }
}

export function luzesDasOficinas(data: CityData): Lampada[] {
  const y = data.heightAt(PINTURA.x, PINTURA.z) + PINTURA.alto - 0.5;
  return [[-3, -3.2], [-3, 4.2], [4.6, 0]].map(([u, v]) => ({ x: PINTURA.x + u, z: PINTURA.z + v, y, r: 10, k: 1.15, cor: [1, 0.98, 0.92] as [number, number, number] }));
}

function piso(m: Obra, [u0, u1, v0, v1]: number[], chao: Chao, manchas: number): void {
  const { b, d } = m.o;
  const [nu, nv] = [Math.ceil((u1 - u0) / 3), Math.ceil((v1 - v0) / 3)];
  const r = rng(Math.round(u1 * 100 + v1));
  const em = (u: number, v: number, h = 0.045): U3 => [u, v, chao(u, v) + h];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const [a, e] = [u0 + ((u1 - u0) * i) / nu, u0 + ((u1 - u0) * (i + 1)) / nu];
    const [f, g] = [v0 + ((v1 - v0) * j) / nv, v0 + ((v1 - v0) * (j + 1)) / nv];
    m.placa(b, 'concreto', [em(a, f), em(a, g), em(e, g), em(e, f)], [0, 0, 1], r() < 0.5 ? PISO : PISO_CLARO, 0, 0.94 + r() * 0.1);
    m.placa(d, 'liso', [em(a, f, 0.056), em(a, f + 0.03, 0.056), em(e, f + 0.03, 0.056), em(e, f, 0.056)], [0, 0, 1], CINZA);
    m.placa(d, 'liso', [em(a, f, 0.056), em(a, g, 0.056), em(a + 0.03, g, 0.056), em(a + 0.03, f, 0.056)], [0, 0, 1], CINZA);
  }
  for (let i = 0; i < manchas; i++) mancha(m, u0 + 1.5 + r() * (u1 - u0 - 3), v0 + 1.5 + r() * (v1 - v0 - 3), 0.25 + r() * 0.5, chao, OLEO, 0.07, r);
}

/** Mancha torta no chão (óleo, tinta que caiu). */
function mancha(m: Obra, u: number, v: number, R: number, chao: Chao, c: THREE.Color, h: number, r: () => number): void {
  const y = chao(u, v) + h;
  const raio = Array.from({ length: 9 }, () => R * (0.65 + r() * 0.5));
  const at = (k: number): U3 => [u + Math.cos((k / 9) * Math.PI * 2) * raio[k % 9], v + Math.sin((k / 9) * Math.PI * 2) * raio[k % 9], y];
  for (let k = 0; k < 9; k++) m.tri(m.o.d, 'liso', [u, v, y], at(k), at(k + 1), [0, 0, 1], c);
}

/** Lata de tinta aberta (ou fechada). */
function lata(m: Obra, u: number, v: number, y: number, R: number, c: THREE.Color): void {
  m.torno(m.o.d, u, v, y, [[R, 0], [R, R * 1.9]], ACO, 8);
  m.torno(m.o.d, u, v, y + R * 0.35, [[R * 1.03, 0], [R * 1.03, R * 1.1]], c, 8);
  m.torno(m.o.d, u, v, y + R * 1.9, [[R * 0.94, 0.004], [0, 0.004]], c, 8);
}

function pneus(m: Obra, u: number, v: number, y: number, n: number): void {
  for (let i = 0; i < n; i++) m.torno(m.o.d, u, v, y + i * 0.19, [[0.17, 0.02], [0.27, 0], [0.32, 0.05], [0.32, 0.13], [0.27, 0.18], [0.17, 0.16]], PRETO, 11);
  const c = m.P([u, v, y + n * 0.095]);
  m.o.coll.cyl.push(c[0], c[1], c[2], 0.32, n * 0.095);
}

function patio(m: Obra, chao: Chao): void {
  const y = (u: number, v: number) => chao(u, v);
  pneus(m, 0.75, -3.6, y(1, -3.6), 4);
  pneus(m, 1.45, -3.9, y(1, -3.6), 2);
  const { b, d } = m.o;
  const g = y(0.7, 3.7);
  m.torno(b, 0.75, 3.6, g, [[0.29, 0], [0.29, 0.86], [0.27, 0.88], [0, 0.88]], AZUL, 10);
  const c = m.P([0.75, 3.6, 0]);
  m.o.coll.cyl.push(c[0], g + 0.44, c[2], 0.3, 0.44);
  // faixas amarelas da vaga
  for (const v of [-2.1, 2.1]) m.placa(d, 'liso', [[2.6, v - 0.06, g + 0.075], [2.6, v + 0.06, g + 0.075], [8.6, v + 0.06, g + 0.075], [8.6, v - 0.06, g + 0.075]], [0, 0, 1], cor('#e8b01c'));
}

function galpao(m: Obra, chao: Chao): void {
  const { b, d } = m.o;
  const [u0, u1, v0, v1] = PINTURA.galpao;
  const Y = chao(0, 0);
  const H = PINTURA.alto;
  const e = 0.16;
  const muro = (a0: number, a1: number, b0: number, b1: number, h: number) => {
    m.caixa(b, 'reboco', a0, a1, b0, b1, Y - 0.3, Y + h, BRANCO, { solida: true, sombra: true });
  };
  muro(u0, u0 + e, v0, v1, H - 0.5);
  muro(u0 + e, u1, v0, v0 + e, H - 0.3);
  muro(u0 + e, u1, v1 - e, v1, H - 0.3);
  const M = PINTURA.meio;
  muro(u0 + e, u1 - 2.6, M, M + e, 2.6);
  // barrado colorido por dentro e por fora
  const faixa = (a: [number, number], q: [number, number], n: U3) => m.placa(d, 'liso', [[...a, Y], [...q, Y], [...q, Y + 1.1], [...a, Y + 1.1]] as [U3, U3, U3, U3], n, AZUL);
  faixa([u0 + e + 0.01, v0 + e], [u0 + e + 0.01, v1 - e], [1, 0, 0]);
  faixa([u0, v0 - 0.01], [u1, v0 - 0.01], [0, -1, 0]);
  faixa([u0, v1 + 0.01], [u1, v1 + 0.01], [0, 1, 0]);
  faixa([u0 + e, v0 + e + 0.01], [u1, v0 + e + 0.01], [0, 1, 0]);
  faixa([u0 + e, v1 - e - 0.01], [u1, v1 - e - 0.01], [0, -1, 0]);
  // pilares, tesouras e telhado que cai para o fundo
  for (const v of [v0 + 0.1, M + 0.08, v1 - 0.1]) m.caixa(b, 'liso', u1 - 0.14, u1 + 0.1, v - 0.12, v + 0.12, Y - 0.3, Y + H, LARANJA, { solida: true, sombra: false });
  const t = (u: number) => Y + H - 0.02 - ((u1 - u) / (u1 - u0)) * 0.5;
  const [a, z] = [u0 - 0.5, u1 + 0.5];
  const [c0, c1] = [v0 - 0.3, v1 + 0.3];
  m.placa(b, 'fibro', [[a, c0, t(a) + 0.1], [a, c1, t(a) + 0.1], [z, c1, t(z) + 0.1], [z, c0, t(z) + 0.1]], [0, 0, 1], cor('#b9bcbb'));
  m.placa(b, 'fibro', [[a, c0, t(a) + 0.04], [a, c1, t(a) + 0.04], [z, c1, t(z) + 0.04], [z, c0, t(z) + 0.04]], [0, 0, -1], BRANCO, 0, 1.25);
  m.escurece(a, z, c0, c1, Y + H - 0.5, Y + H);
  m.solido(a, z, c0, c1, Y + H - 0.3, Y + H);
  for (let u = u0 + 0.6; u < u1; u += 2.4) m.cano(b, [u, v0, t(u) - 0.05], [u, v1, t(u) - 0.05], 0.07, ACO, 4);
  // testeira com as faixas do arco-íris (a placa pintada vai por cima)
  m.caixa(b, 'liso', z, z + 0.12, c0, c1, Y + H - 0.35, Y + H + 0.95, BRANCO, { baixo: true, sombra: true });
  FAIXAS.forEach((c, i) => m.caixa(b, 'liso', z - 0.01, z + 0.14, c0 - 0.01, c1 + 0.01, Y + H - 0.4 + i * 0.05, Y + H - 0.35 + i * 0.05, c, { glow: 3 }));
  // lâmpadas compridas
  for (const [u, v] of [[-5, -4.6], [-5, -1.6], [-0.6, -4.6], [-0.6, -1.6], [-4, 4.4], [0, 4.4]]) {
    m.caixa(d, 'liso', u - 0.7, u + 0.7, v - 0.09, v + 0.09, t(u) - 0.3, t(u) - 0.24, ACO);
    m.placa(b, 'liso', [[u - 0.66, v - 0.06, t(u) - 0.32], [u - 0.66, v + 0.06, t(u) - 0.32], [u + 0.66, v + 0.06, t(u) - 0.32], [u + 0.66, v - 0.06, t(u) - 0.32]], [0, 0, -1], LUZ, 1, 2.6);
  }
  // a cartela de cores na parede do fundo da cabine
  const [cw, ch] = [0.62, 0.42];
  const v2 = v0 + e + 0.9;
  m.placa(d, 'liso', [[u0 + e + 0.02, v2 - 0.12, Y + 1.42], [u0 + e + 0.02, v2 + cw * 8 + 0.06, Y + 1.42], [u0 + e + 0.02, v2 + cw * 8 + 0.06, Y + 1.58 + ch * 3], [u0 + e + 0.02, v2 - 0.12, Y + 1.58 + ch * 3]], [1, 0, 0], PRETO);
  CORES.forEach(([, c], i) => {
    const [q, y] = [v2 + (i % 8) * cw, Y + 1.5 + (2 - Math.floor(i / 8)) * ch];
    m.placa(d, 'liso', [[u0 + e + 0.045, q, y], [u0 + e + 0.045, q + cw - 0.07, y], [u0 + e + 0.045, q + cw - 0.07, y + ch - 0.07], [u0 + e + 0.045, q, y + ch - 0.07]], [1, 0, 0], cor(c), 0, 1.15);
  });
  // tinta que caiu no chão, papel de cobrir e a vaga marcada
  const r = rng(143);
  for (let i = 0; i < 16; i++) mancha(m, u0 + 1 + r() * 9, v0 + 0.8 + r() * 7, 0.06 + r() * 0.2, chao, cor(CORES[Math.floor(r() * CORES.length)][1]), 0.075 + i * 0.0012, r);
  for (const v of [v0 + 1.3, M - 1.1]) m.placa(d, 'liso', [[u0 + 1, v - 0.05, Y + 0.066], [u0 + 1, v + 0.05, Y + 0.066], [u1 + 5, v + 0.05, Y + 0.066], [u1 + 5, v - 0.05, Y + 0.066]], [0, 0, 1], cor('#e8b01c'));
  // depósito: estante de latas, tambores, compressor e a bancada
  const [s0, s1] = [M + 0.6, v1 - 0.5];
  m.solido(u0 + e, u0 + 0.75, s0, s1, Y, Y + 2.2);
  for (let k = 0; k < 4; k++) {
    m.caixa(d, 'liso', u0 + e, u0 + 0.72, s0, s1, Y + 0.3 + k * 0.55, Y + 0.34 + k * 0.55, ACO, { baixo: true });
    for (let v = s0 + 0.22; v < s1 - 0.15; v += 0.3) if (r() < 0.85) lata(m, u0 + 0.45, v, Y + 0.34 + k * 0.55, 0.1 + r() * 0.03, cor(CORES[Math.floor(r() * CORES.length)][1]));
  }
  for (const v of [s0, s1]) for (const u of [u0 + 0.2, u0 + 0.7]) m.cano(d, [u, v, Y], [u, v, Y + 2.2], 0.02, CINZA, 4);
  m.caixa(d, 'tabua', -4.6, -2.2, v1 - 0.95, v1 - 0.22, Y + 0.78, Y + 0.86, cor('#a87f4e'), { baixo: true });
  for (const u of [-4.5, -2.3]) for (const v of [v1 - 0.9, v1 - 0.28]) m.cano(d, [u, v, Y], [u, v, Y + 0.8], 0.03, CINZA, 4);
  m.solido(-4.6, -2.2, v1 - 0.95, v1 - 0.2, Y, Y + 0.86);
  for (let i = 0; i < 6; i++) lata(m, -4.35 + i * 0.36, v1 - 0.55 + (i % 2) * 0.12, Y + 0.86, 0.075 + (i % 3) * 0.02, cor(CORES[(i * 5 + 4) % 24][1]));
  // compressor: tanque deitado, motor e a mangueira pela parede
  const [cu, cv] = [-0.4, v1 - 0.75];
  m.cano(b, [cu - 0.5, cv, Y + 0.42], [cu + 0.5, cv, Y + 0.42], 0.24, FAIXAS[0], 10);
  for (const s of [-1, 1]) m.torno(b, cu + s * 0.5, cv, Y + 0.18, [[0.02, 0], [0.24, 0.1], [0.24, 0.38], [0.02, 0.48]], FAIXAS[0], 8);
  m.caixa(d, 'liso', cu - 0.3, cu + 0.12, cv - 0.14, cv + 0.14, Y + 0.64, Y + 0.92, PRETO);
  m.torno(d, cu + 0.3, cv, Y + 0.64, [[0.11, 0], [0.11, 0.26], [0, 0.26]], CINZA, 8);
  m.solido(cu - 0.72, cu + 0.72, cv - 0.26, cv + 0.26, Y, Y + 0.95);
  // capô, porta e para-choque encostados na divisória, já no fundo
  const enc = (u: number, w: number, h: number, c: THREE.Color) => m.placa(d, 'liso', [[u, M + e + 0.4, Y + 0.05], [u + w, M + e + 0.4, Y + 0.05], [u + w * 0.94, M + e + 0.06, Y + h], [u + w * 0.06, M + e + 0.06, Y + h]], [0, 1, 0.3], c);
  enc(-5.6, 1.3, 1.2, FUNDO);
  enc(-4.0, 1.0, 1.0, cor('#c9ccc8'));
  enc(-2.7, 1.3, 1.15, FAIXAS[4]);
  m.torno(b, 1.6, v1 - 0.7, Y, [[0.29, 0], [0.29, 0.86], [0.27, 0.88], [0, 0.88]], FAIXAS[3], 10);
  m.solido(1.3, 1.9, v1 - 1, v1 - 0.4, Y, Y + 0.88);
  pneus(m, 2.2, v1 - 1.9, Y + 0.05, 3);
}

/** A placa pintada da testeira e o aviso de dentro da cabine. */
export function placasDaPintura(data: CityData): THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial> {
  const tela = document.createElement('canvas');
  tela.width = tela.height = 1024;
  const c = tela.getContext('2d')!;
  c.fillStyle = '#eceae2';
  c.fillRect(0, 0, 1024, 100);
  c.textBaseline = 'middle';
  c.textAlign = 'center';
  c.font = '900 58px "Arial Black", Arial, sans-serif';
  c.fillStyle = '#1f4fa8';
  c.fillText('FUNILARIA E PINTURA', 350, 36, 660);
  ['A', 'R', 'C', 'O', '-', 'Í', 'R', 'I', 'S'].forEach((l, i) => {
    c.fillStyle = ['#c8262b', '#e0701f', '#d99a0c', '#167a3c', '#1f4fa8', '#1f4fa8', '#5a2b86', '#cf2674', '#c8262b'][i];
    c.fillText(l, 722 + i * 34, 36, 40);
  });
  c.font = '700 26px Arial, sans-serif';
  c.fillStyle = '#2a2f38';
  c.fillText('CARRO · MOTO · CAMINHÃO  —  VEJA A COR ANTES DE PAGAR', 512, 82, 980);
  c.fillStyle = '#e8b01c';
  c.fillRect(0, 110, 420, 90);
  c.fillStyle = '#1d1d1f';
  c.font = '900 34px "Arial Black", Arial, sans-serif';
  c.fillText('ESCOLHA SUA COR', 210, 156, 400);
  const mapa = new THREE.CanvasTexture(tela);
  mapa.colorSpace = THREE.SRGBColorSpace;
  mapa.anisotropy = 4;
  const [u0, u1, v0, v1] = PINTURA.galpao;
  const Y = data.heightAt(PINTURA.x, PINTURA.z);
  const g = malhaDasPlacas([
    [[0, 0, 1024, 100], new THREE.Vector3(PINTURA.x + u1 + 0.65, Y + PINTURA.alto + 0.44, PINTURA.z), 0, v1 - v0 - 3.4, (v1 - v0 - 3.4) * 0.0977 * 0.84],
    [[0, 110, 420, 90], new THREE.Vector3(PINTURA.x + u0 + 0.22, Y + 3.2, PINTURA.z + v0 + 3.6), 0, 2, 0.43],
  ]);
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: mapa, emissiveMap: mapa, emissive: '#ffffff', emissiveIntensity: 0 }));
  m.name = 'placas da pintura';
  m.matrixAutoUpdate = false;
  m.receiveShadow = true;
  return m;
}
