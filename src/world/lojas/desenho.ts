import * as THREE from 'three';
import { MODELOS } from '../../vehicles/catalogo';
import { brl } from '../../economy/Wallet';
import type { CityData } from '../city/CityData';
import type { Lampada } from '../city/luz';
import { cor, rng } from '../city/malha';
import { Obra, type Onde, type U3 } from '../marcos/pecas';
import { malhaDasPlacas } from '../postos/pintura';
import { ALTO, GALPAO, LOJAS, MESA, PISO, naLoja, type LojaDeVeiculos } from './dados';

/** O que não se mexe nas lojas de veículos: vai nas malhas do bloco, como as casas. */
const BRANCO = cor('#eceae2');
const PISO_A = cor('#b4b1a8');
const PISO_B = cor('#c2bfb6');
const LISO = cor('#d8d5cb');
const LISO_B = cor('#c9c5b9');
const ACO = cor('#a7adb0');
const CINZA = cor('#6c7175');
const PRETO = cor('#1e2022');
const LUZ = cor('#fffbe8');
const MADEIRA = cor('#8a5f38');

export function lojasDoBloco(data: CityData, key: string, onde: (x: number, z: number) => Onde): void {
  for (const l of LOJAS) {
    if (`${Math.floor((l.x + data.ox) / data.blockSize)},${Math.floor((l.z + data.oz) / data.blockSize)}` === key) loja(new Obra(onde(l.x, l.z), l.x, l.z, l.ang), l, (u, v) => data.heightAt(...naLoja(l, u, v)));
  }
}

export const alturaDaLoja = (data: CityData, l: LojaDeVeiculos): number => data.heightAt(...naLoja(l, -3, 0));

export function luzesDasLojas(data: CityData): Lampada[] {
  return LOJAS.flatMap((l) => ([[-3.4, -3.6], [-3.4, 3.6], [3.4, 0]] as const).map(([u, v]) => {
    const [x, z] = naLoja(l, u, v);
    return { x, z, y: alturaDaLoja(data, l) + ALTO - 0.5, r: 10, k: 1.15, cor: [1, 0.98, 0.92] as [number, number, number] };
  }));
}

function loja(m: Obra, l: LojaDeVeiculos, chao: (u: number, v: number) => number): void {
  const { b, d } = m.o;
  const [u0, u1, v0, v1] = GALPAO;
  const Y = chao(-3, 0);
  const e = 0.16;
  const [C, F] = [cor(l.cor), cor(l.faixa)];
  // piso: concreto no pátio e cerâmica debaixo do telhado
  const [p0, p1, q0, q1] = PISO;
  const r = rng(l.id);
  const [nu, nv] = [6, 6];
  const em = (u: number, v: number, h = 0.045): U3 => [u, v, chao(u, v) + h];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const [a, z] = [p0 + ((p1 - p0) * i) / nu, p0 + ((p1 - p0) * (i + 1)) / nu];
    const [f, g] = [q0 + ((q1 - q0) * j) / nv, q0 + ((q1 - q0) * (j + 1)) / nv];
    m.placa(b, 'concreto', [em(a, f), em(a, g), em(z, g), em(z, f)], [0, 0, 1], r() < 0.5 ? PISO_A : PISO_B, 0, 0.94 + r() * 0.1);
  }
  const [cu, cv] = [4, 8];
  for (let i = 0; i < cu; i++) for (let j = 0; j < cv; j++) {
    const [a, z] = [u0 + ((u1 + 0.3 - u0) * i) / cu, u0 + ((u1 + 0.3 - u0) * (i + 1)) / cu];
    const [f, g] = [v0 + ((v1 - v0) * j) / cv, v0 + ((v1 - v0) * (j + 1)) / cv];
    m.placa(b, 'liso', [em(a, f, 0.06), em(a, g, 0.06), em(z, g, 0.06), em(z, f, 0.06)], [0, 0, 1], (i + j) % 2 ? LISO : LISO_B);
  }
  const muro = (a0: number, a1: number, b0: number, b1: number, h: number) => m.caixa(b, 'reboco', a0, a1, b0, b1, Y - 0.4, Y + h, BRANCO, { solida: true, sombra: true });
  muro(u0, u0 + e, v0, v1, ALTO - 0.4);
  muro(u0 + e, u1, v0, v0 + e, ALTO - 0.25);
  muro(u0 + e, u1, v1 - e, v1, ALTO - 0.25);
  // barrado da cor da loja
  const faixa = (a: [number, number], q: [number, number], n: U3) => {
    m.placa(d, 'liso', [[...a, Y], [...q, Y], [...q, Y + 1], [...a, Y + 1]] as [U3, U3, U3, U3], n, C);
    m.placa(d, 'liso', [[...a, Y + 1], [...q, Y + 1], [...q, Y + 1.09], [...a, Y + 1.09]] as [U3, U3, U3, U3], n, F);
  };
  faixa([u0 + e + 0.012, v0 + e], [u0 + e + 0.012, v1 - e], [1, 0, 0]);
  faixa([u0, v0 - 0.012], [u1, v0 - 0.012], [0, -1, 0]);
  faixa([u0, v1 + 0.012], [u1, v1 + 0.012], [0, 1, 0]);
  faixa([u0 + e, v0 + e + 0.012], [u1, v0 + e + 0.012], [0, 1, 0]);
  faixa([u0 + e, v1 - e - 0.012], [u1, v1 - e - 0.012], [0, -1, 0]);
  // pilares e telhado que cai para o fundo
  for (const v of [v0 + 0.12, v1 - 0.12]) m.caixa(b, 'liso', u1 - 0.14, u1 + 0.12, v - 0.13, v + 0.13, Y - 0.4, Y + ALTO, C, { solida: true, sombra: false });
  const t = (u: number) => Y + ALTO - 0.02 - ((u1 - u) / (u1 - u0)) * 0.4;
  const [a, z, c0, c1] = [u0 - 0.4, u1 + 1.2, v0 - 0.3, v1 + 0.3];
  m.placa(b, 'fibro', [[a, c0, t(a) + 0.1], [a, c1, t(a) + 0.1], [z, c1, t(z) + 0.1], [z, c0, t(z) + 0.1]], [0, 0, 1], cor('#b9bcbb'));
  m.placa(b, 'fibro', [[a, c0, t(a) + 0.04], [a, c1, t(a) + 0.04], [z, c1, t(z) + 0.04], [z, c0, t(z) + 0.04]], [0, 0, -1], BRANCO, 0, 1.25);
  m.escurece(a, z, c0, c1, Y + ALTO - 0.4, Y + ALTO);
  m.solido(a, z, c0, c1, Y + ALTO - 0.2, Y + ALTO + 0.1);
  for (let u = u0 + 0.6; u < z; u += 2.2) m.cano(b, [u, v0, t(u) - 0.05], [u, v1, t(u) - 0.05], 0.06, ACO, 4);
  // testeira (a placa pintada vai por cima)
  m.caixa(b, 'liso', z, z + 0.12, c0, c1, Y + ALTO - 0.3, Y + ALTO + 1, C, { baixo: true, sombra: true });
  m.caixa(b, 'liso', z - 0.01, z + 0.14, c0 - 0.01, c1 + 0.01, Y + ALTO - 0.38, Y + ALTO - 0.26, F, { glow: 3 });
  for (const [u, v] of [[-5, -4], [-5, 0], [-5, 4], [-1.8, -4], [-1.8, 0], [-1.8, 4]]) {
    m.caixa(d, 'liso', u - 0.7, u + 0.7, v - 0.09, v + 0.09, t(u) - 0.3, t(u) - 0.24, ACO);
    m.placa(b, 'liso', [[u - 0.66, v - 0.06, t(u) - 0.32], [u - 0.66, v + 0.06, t(u) - 0.32], [u + 0.66, v + 0.06, t(u) - 0.32], [u + 0.66, v - 0.06, t(u) - 0.32]], [0, 0, -1], LUZ, 1, 2.6);
  }
  // mesa do vendedor, com papelada, telefone e duas cadeiras
  const [mu, mv] = MESA;
  m.caixa(d, 'tabua', mu - 0.4, mu + 0.4, mv - 0.7, mv + 0.7, Y + 0.74, Y + 0.8, MADEIRA, { baixo: true });
  m.caixa(d, 'tabua', mu + 0.32, mu + 0.38, mv - 0.62, mv + 0.62, Y + 0.12, Y + 0.74, MADEIRA);
  for (const s of [-0.62, 0.62]) m.caixa(d, 'liso', mu - 0.34, mu + 0.34, mv + s - 0.03, mv + s + 0.03, Y, Y + 0.74, CINZA);
  m.solido(mu - 0.42, mu + 0.42, mv - 0.72, mv + 0.72, Y, Y + 0.82);
  m.caixa(d, 'liso', mu - 0.12, mu + 0.16, mv - 0.2, mv + 0.02, Y + 0.8, Y + 0.812, BRANCO);
  m.caixa(d, 'liso', mu - 0.1, mu + 0.1, mv + 0.34, mv + 0.56, Y + 0.8, Y + 0.9, PRETO);
  m.caixa(d, 'liso', mu - 0.05, mu + 0.05, mv + 0.31, mv + 0.59, Y + 0.9, Y + 0.95, PRETO);
  for (const v of [mv - 0.45, mv + 0.45]) {
    const u = mu + 1;
    m.caixa(d, 'liso', u - 0.21, u + 0.21, v - 0.21, v + 0.21, Y + 0.42, Y + 0.47, C, { baixo: true });
    m.caixa(d, 'liso', u + 0.18, u + 0.22, v - 0.2, v + 0.2, Y + 0.55, Y + 0.9, C);
    for (const [q, w] of [[-0.18, -0.18], [-0.18, 0.18], [0.19, -0.18], [0.19, 0.18]]) m.cano(d, [u + q, v + w, Y], [u + q, v + w, Y + (q > 0 ? 0.9 : 0.43)], 0.016, CINZA, 4);
  }
  // o que está exposto também bate: parede fina em volta de cada um
  for (const { modelo, onde: [u, v, giro] } of l.vendas) {
    const { half, centro } = MODELOS[modelo].spec;
    const p = m.em(u, v, -giro);
    const y = chao(u, v);
    const w = (centro ?? 0);
    p.solido(w - half[2], w + half[2], -half[0], half[0], y, y + half[1] * 2);
  }
  // enfeites de cada loja
  if (l.tipo === 'bicicletas') {
    // pneus na parede e a bancada de conserto
    for (let i = 0; i < 6; i++) roda(m, u0 + e + 0.05, v0 + 1.1 + i * 0.86, Y + 2.6, 0.33, PRETO, ACO);
    m.caixa(d, 'tabua', u0 + 0.3, u0 + 0.95, 1.6, 3.6, Y + 0.8, Y + 0.87, MADEIRA, { baixo: true });
    for (const v of [1.7, 3.5]) m.caixa(d, 'liso', u0 + 0.36, u0 + 0.88, v - 0.04, v + 0.04, Y, Y + 0.8, CINZA);
    m.solido(u0 + e, u0 + 0.97, 1.55, 3.65, Y, Y + 0.88);
    for (let i = 0; i < 5; i++) m.caixa(d, 'liso', u0 + 0.45, u0 + 0.65, 1.8 + i * 0.32, 1.98 + i * 0.32, Y + 0.87, Y + 0.95 + (i % 3) * 0.05, [C, F, PRETO, ACO, C][i]);
  } else if (l.tipo === 'motos') {
    // prateleira de capacetes
    for (const y of [1.75, 2.25]) {
      m.caixa(d, 'liso', u0 + e, u0 + 0.5, 3.8, 6.6, Y + y, Y + y + 0.04, ACO, { baixo: true });
      for (let i = 0; i < 6; i++) m.torno(d, u0 + 0.34, 4.05 + i * 0.46, Y + y + 0.04, [[0.12, 0], [0.15, 0.08], [0.14, 0.18], [0.08, 0.26], [0, 0.28]], [C, F, PRETO, cor('#1f4fa8'), ACO, cor('#e8b01c')][(i + (y > 2 ? 3 : 0)) % 6], 9);
    }
  } else {
    // bandeirinhas do pátio
    const mastro = (v: number) => { m.cano(b, [7.4, v, Y], [7.4, v, Y + 6.4], 0.05, ACO, 6); m.solido(7.32, 7.48, v - 0.08, v + 0.08, Y, Y + 6.4); };
    mastro(-7.4);
    mastro(7.4);
    for (let i = 0; i < 22; i++) {
      const [f, g] = [-7.4 + (i * 14.8) / 22, -7.4 + ((i + 1) * 14.8) / 22];
      const y = (v: number) => Y + 6.3 - 0.55 * (1 - (v / 7.4) ** 2);
      const K = [C, F, cor('#e8b01c')][i % 3];
      for (const n of [1, -1]) m.tri(d, 'liso', [7.4, f, y(f)], [7.4, g, y(g)], [7.4, (f + g) / 2, y((f + g) / 2) - 0.34], [n, 0, 0], K);
    }
  }
}

/** Uma roda pendurada na parede do fundo. */
function roda(m: Obra, u: number, v: number, y: number, R: number, fora: THREE.Color, raio: THREE.Color): void {
  const p = (k: number, q: number, s = 0): U3 => [u + s, v + Math.cos((k / 14) * Math.PI * 2) * q, y + Math.sin((k / 14) * Math.PI * 2) * q];
  for (let k = 0; k < 14; k++) m.placa(m.o.d, 'liso', [p(k, R), p(k + 1, R), p(k + 1, R - 0.045), p(k, R - 0.045)], [1, 0, 0], fora);
  for (let k = 0; k < 14; k += 2) m.placa(m.o.d, 'liso', [p(k, R - 0.045), p(k + 0.12, R - 0.045), p(k + 0.12, 0), p(k, 0)], [1, 0, 0], raio);
}

/** A placa da testeira e a tabela de preços de cada loja. */
export function placasDasLojas(data: CityData): THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>[] {
  return LOJAS.map((l) => {
    const tela = document.createElement('canvas');
    tela.width = tela.height = 1024;
    const c = tela.getContext('2d')!;
    c.fillStyle = l.cor;
    c.fillRect(0, 0, 1024, 110);
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    c.fillStyle = l.faixa;
    c.font = '900 60px "Arial Black", Arial, sans-serif';
    c.fillText(l.nome.toUpperCase(), 512, 42, 980);
    c.fillStyle = '#ffffff';
    c.font = '700 26px Arial, sans-serif';
    c.fillText(l.linha, 512, 90, 980);
    c.fillStyle = '#fbf8ec';
    c.fillRect(0, 120, 640, 420);
    c.fillStyle = l.cor;
    c.fillRect(0, 120, 640, 62);
    c.fillStyle = l.faixa;
    c.font = '900 34px "Arial Black", Arial, sans-serif';
    c.fillText('PREÇO À VISTA', 320, 152, 600);
    c.fillStyle = '#20242b';
    const passo = Math.min(76, 340 / l.vendas.length);
    l.vendas.forEach((q, i) => {
      const y = 182 + passo * (i + 0.6);
      c.font = '700 36px Arial, sans-serif';
      c.textAlign = 'left';
      c.fillText(MODELOS[q.modelo].nome, 26, y, 340);
      c.textAlign = 'right';
      c.fillText(brl(q.preco), 614, y, 230);
    });
    const mapa = new THREE.CanvasTexture(tela);
    mapa.colorSpace = THREE.SRGBColorSpace;
    mapa.anisotropy = 4;
    const Y = alturaDaLoja(data, l);
    const em = (u: number, v: number, y: number) => { const [x, z] = naLoja(l, u, v); return new THREE.Vector3(x, Y + y, z); };
    const L = 11.4;
    const g = malhaDasPlacas([
      [[0, 0, 1024, 110], em(GALPAO[1] + 1.34, 0, ALTO + 0.37), l.ang, L, L * (110 / 1024) * 0.9],
      [[0, 120, 640, 420], em(GALPAO[0] + 0.19, l.tipo === 'motos' ? 0 : l.tipo === 'carros' ? -1 : 5.4, l.tipo === 'carros' ? 2.6 : 2.25), l.ang, 2.7, 1.77],
    ]);
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: mapa, emissiveMap: mapa, emissive: '#ffffff', emissiveIntensity: 0 }));
    m.name = `placas: ${l.nome}`;
    m.matrixAutoUpdate = false;
    m.receiveShadow = true;
    return m;
  });
}
