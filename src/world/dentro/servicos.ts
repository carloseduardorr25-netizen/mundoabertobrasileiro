import type { V3 } from '../city/malha';
import { COMIDA, PANO } from './figuras';
import { VITRINE, type Cor, type Molde } from './molde';
import { roupaNoCabide } from './casa';

/**
 * Móveis dos serviços da cidade (entrega 6): arara de roupa, banco de igreja, carteira de escola,
 * maca, pilha de pneu, balcão de açougue, forno a lenha... Como os outros: nascem no chão, com o meio
 * na origem e a frente para +z.
 */

type M = Molde;
const INOX = '#dfe3e6';
const PRETO = '#22242a';

// ------------------------------------------------------------------ roupas e sapatos

/** Arara de cano com as roupas penduradas (ao longo de x). */
export function arara(m: M, w: number, cores: Cor[], semente = 0): void {
  m.mat('inox');
  for (const s of [-1, 1]) {
    m.cano([[s * w / 2, 0.04, 0], [s * w / 2, 1.5, 0]], 0.016, INOX, 6);
    m.cano([[s * w / 2, 0.03, -0.26], [s * w / 2, 0.03, 0.26]], 0.016, INOX, 5);
  }
  m.cano([[-w / 2, 1.5, 0], [w / 2, 1.5, 0]], 0.016, INOX, 6);
  const n = Math.floor((w - 0.2) / 0.13);
  for (let i = 0; i < n; i++) {
    const k = (i * 7 + semente * 3) % 11;
    if (k === 10) continue;
    m.em(-w / 2 + 0.14 + i * 0.13, 0, 0, ((k % 3) - 1) * 0.08, () => roupaNoCabide(m, 0, 1.44, cores[(i + semente) % cores.length], k % 5 === 0 ? PANO.jeans : null));
  }
  m.tapa(-w / 2 + 0.1, 0.62, -0.18, w / 2 - 0.1, 1.4, 0.18);
}

/** Manequim de loja (busto num pé), com a camisa da cor dada. */
export function manequim(m: M, camisa: Cor, baixo: Cor): void {
  m.mat('liso', 0, { brilho: 0.3 });
  m.cilindro(0.17, 0.17, 0.02, [0, 0, 0], '#c9ced2', { lados: 14, tapa: false });
  m.cano([[0, 0, 0], [0, 0.8, 0]], 0.014, '#c9ced2', 5);
  m.mat('tecido');
  m.torno([[0.11, 0.72], [0.17, 0.78], [0.165, 0.94], [0.13, 1.02]], [0, 0, 0], baixo, 12);
  m.torno([[0.132, 1.0], [0.135, 1.1], [0.165, 1.28], [0.175, 1.38], [0.1, 1.46], [0.055, 1.49]], [0, 0, 0], camisa, 12);
  for (const s of [-1, 1]) m.torno([[0.045, 0], [0.058, 0.1], [0.055, 0.2]], [s * 0.2, 1.2, 0], camisa, 8);
  m.mat('liso', 0, { brilho: 0.4 });
  m.torno([[0.05, 1.48], [0.045, 1.54], [0.075, 1.6], [0.08, 1.68], [0.05, 1.76], [0.001, 1.78]], [0, 0, 0], '#e9e1d2', 10);
  m.tapa(-0.14, 0.75, -0.12, 0.14, 1.45, 0.12);
}

/** Estante de sapatos encostada na parede (fundo em -z). */
export function estanteDeSapatos(m: M, w: number, h: number, cor: Cor, semente = 0): void {
  const d = 0.32;
  m.mat('compensado');
  for (const s of [-1, 1]) m.bloco([0.03, h, d], [s * (w / 2 - 0.015), 0, 0], cor);
  m.quad([-w / 2, 0, -d / 2 + 0.01], [w / 2, 0, -d / 2 + 0.01], [w / 2, h, -d / 2 + 0.01], [-w / 2, h, -d / 2 + 0.01], cor, 0.85);
  const cores = ['#1d1d1d', '#5a3a22', '#f2f2ee', '#2c63b8', '#c0392b', '#8a5230', '#e98d2f', '#3a3a3a'];
  const n = Math.floor((w - 0.1) / 0.27);
  for (let f = 0; f * 0.34 + 0.2 < h - 0.15; f++) {
    const y = 0.2 + f * 0.34;
    m.mat('compensado', 0, { gira: true });
    m.bloco([w - 0.06, 0.02, d], [0, y, 0], cor, { faces: 'fcb', tapa: false });
    for (let i = 0; i < n; i++) {
      const k = (i * 5 + f * 3 + semente) % 8;
      const x = -w / 2 + 0.05 + 0.27 * (i + 0.5);
      m.miudo(x, y + 0.1, 0.05, [0, 0.4, 0.9], () => {
        m.mat('liso', 0, { brilho: 0.25 });
        for (const s of [-1, 1]) {
          m.fofo([0.085, 0.07, 0.25], [x + s * 0.05, y + 0.022, 0.0], cores[k], { m: 2, tapa: false });
          m.fofo([0.08, 0.055, 0.1], [x + s * 0.05, y + 0.075, -0.07], cores[k], { m: 2, tapa: false });
          m.bloco([0.088, 0.02, 0.25], [x + s * 0.05, y + 0.02, 0], k % 3 ? '#f4f1ea' : '#3a2a1c', { faces: 'fde', tapa: false });
        }
      });
    }
  }
  m.tapa(-w / 2, 0.02, -d / 2, w / 2, h, 0);
}

/** Caixas de sapato empilhadas. */
export function caixas(m: M, nx: number, ny: number, w: number, h: number, d: number, cores: Cor[], semente = 0): void {
  m.mat('compensado');
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const k = (i * 3 + j * 5 + semente) % 7;
      if (j === ny - 1 && k > 4) continue;
      m.em((i - (nx - 1) / 2) * (w + 0.015), j * h, 0, ((k % 3) - 1) * 0.03, () => m.bloco([w, h - 0.004, d], [0, 0, 0], cores[(i + j + semente) % cores.length], { faces: 'ftdec', tapa: false }));
    }
  }
  m.tapa((-nx * w) / 2, 0, -d / 2, (nx * w) / 2, ny * h - 0.02, d / 2);
}

// ------------------------------------------------------------------ comida

/** Balcão refrigerado de vidro (açougue, frios, sorvete). `dentro` põe a mercadoria na bandeja (y = 0 nela). */
export function balcaoRefrigerado(m: M, vidro: M, w: number, dentro: () => void, cor: Cor = '#f4f1ea'): void {
  m.mat('liso', 0, { brilho: 0.35 });
  m.bloco([w, 0.62, 0.78], [0, 0.06, 0], cor);
  m.bloco([w - 0.08, 0.06, 0.68], [0, 0, 0], PRETO, { faces: 'fde', tapa: false });
  m.mat('inox');
  m.bloco([w, 0.05, 0.05], [0, 0.63, 0.365], INOX, { faces: 'fcde', tapa: false });
  m.quad([-w / 2, 0.69, 0.34], [w / 2, 0.69, 0.34], [w / 2, 0.76, -0.3], [-w / 2, 0.76, -0.3], '#e9edf0');
  m.bloco([w, 0.03, 0.34], [0, 1.18, -0.2], INOX, { faces: 'ftdecb' });
  m.bloco([w, 0.5, 0.03], [0, 0.68, -0.36], cor, { faces: 'ftde', tapa: false });
  for (const s of [-1, 1]) m.bloco([0.03, 0.5, 0.74], [s * (w / 2 - 0.015), 0.68, -0.01], cor, { faces: 'fdetc', tapa: false });
  m.aceso(VITRINE, () => m.bloco([w - 0.1, 0.02, 0.03], [0, 1.155, -0.08], '#fff6ea', { faces: 'fb', tapa: false }));
  m.em(0, 0.72, 0, 0, dentro);
  m.em(0, 0, 0, 0, () => vidro.quad([-w / 2, 0.68, 0.375], [w / 2, 0.68, 0.375], [w / 2, 1.18, -0.03], [-w / 2, 1.18, -0.03], '#ffffff'));
}

/** Carnes na bandeja do balcão. */
export function carnes(m: M, w: number): void {
  const n = Math.floor(w / 0.42);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * (w / n);
    m.miudo(x, 0.12, 0.05, [0, 1, 0], () => {
      m.mat('inox');
      m.bloco([0.38, 0.02, 0.5], [x, 0.0, 0.02], '#eef1f3', { faces: 'fdec', tapa: false });
      m.mat('liso', 0, { brilho: 0.4 });
      const cor = ['#a8222a', '#b8383a', '#c86a52', '#8e1b22', '#d88a78'][i % 5];
      for (let j = 0; j < 4; j++) m.em(x + ((j % 2) - 0.5) * 0.17, 0.02 + (j > 1 ? 0.03 : 0), -0.08 + Math.floor(j / 2) * 0.2, j * 0.7, () => {
        m.fofo([0.17, 0.05, 0.19], [0, 0, 0], cor, { m: 2, tapa: false });
        m.bloco([0.12, 0.004, 0.025], [0, 0.05, 0.05], '#f2dcd2', { faces: 'c', tapa: false });
      });
    });
  }
}

/** Trilho com as peças de carne penduradas. */
export function ganchos(m: M, w: number, y: number): void {
  m.mat('inox');
  m.cano([[-w / 2, y, 0], [w / 2, y, 0]], 0.018, INOX, 6);
  for (let i = 0; i * 0.5 < w - 0.4; i++) {
    const x = -w / 2 + 0.3 + i * 0.5;
    m.cano([[x, y, 0], [x, y - 0.12, 0]], 0.006, INOX, 4);
    m.mat('liso', 0, { brilho: 0.3 });
    m.torno([[0.03, 0], [0.12, 0.12], [0.14, 0.36], [0.09, 0.66], [0.03, 0.78]], [x, y - 0.9, 0], i % 2 ? '#a32a2c' : '#b8504a', 9);
    m.mat('inox');
  }
}

/** Potes de sorvete na bandeja, com as bolas. */
export function sorvetes(m: M, w: number): void {
  const cores = ['#f7efc8', '#f2a03a', '#e86a8a', '#6a3a22', '#bfe3c0', '#f4f1ea', '#c9a2d8', '#f7d23a'];
  const n = Math.floor(w / 0.3);
  for (let i = 0; i < n * 2; i++) {
    const [x, z] = [-w / 2 + ((i % n) + 0.5) * (w / n), i < n ? 0.16 : -0.14];
    m.miudo(x, 0.12, z, [0, 1, 0], () => {
      m.mat('inox');
      m.bloco([0.27, 0.06, 0.27], [x, 0, z], '#c9ced2', { faces: 'fdet', tapa: false });
      m.mat('liso', 0, { brilho: 0.15 });
      m.fofo([0.26, 0.13, 0.26], [x, 0.0, z], cores[i % 8], { m: 3, quina: 3, tapa: false });
    });
  }
}

/** Forno a lenha redondo de tijolo, com o fogo dentro. */
export function fornoALenha(m: M): void {
  m.mat('ceramica');
  m.bloco([1.7, 0.95, 1.5], [0, 0, 0], '#b86a42');
  m.mat('granito', 0, { gira: true });
  m.bloco([1.8, 0.06, 1.62], [0, 0.95, 0.03], '#8a8580', { faces: 'ftdec', tapa: false });
  m.mat('caquinho');
  m.torno([[0.8, 0], [0.79, 0.2], [0.68, 0.48], [0.42, 0.7], [0.16, 0.78]], [0, 1.01, -0.05], '#c8643e', 16);
  m.tapa(-0.65, 1.0, -0.7, 0.65, 1.65, 0.5);
  m.mat('liso');
  m.bloco([0.62, 0.36, 0.2], [0, 1.01, 0.72], '#5a3a2a', { faces: 'cde', tapa: false });
  m.quad([-0.29, 1.012, 0.825], [0.29, 1.012, 0.825], [0.29, 1.35, 0.825], [-0.29, 1.35, 0.825], '#1a0d08');
  m.aceso(VITRINE, () => {
    m.quad([-0.22, 1.015, 0.83], [0.22, 1.015, 0.83], [0.14, 1.2, 0.83], [-0.12, 1.17, 0.83], '#ff7a1f');
    m.quad([-0.12, 1.015, 0.833], [0.13, 1.015, 0.833], [0.05, 1.13, 0.833], [-0.05, 1.12, 0.833], '#ffd05a');
  });
  m.mat('liso');
  m.cilindro(0.14, 0.12, 1.4, [0, 1.75, -0.05], '#6a4a3a', { lados: 10, tapa: false });
  // lenha empilhada no vão de baixo
  m.mat('madeira');
  for (let i = 0; i < 7; i++) m.cano([[-0.5 + (i % 4) * 0.28, 0.1 + Math.floor(i / 4) * 0.13, 0.62], [-0.48 + (i % 4) * 0.28, 0.1 + Math.floor(i / 4) * 0.13, 0.92]], 0.06, '#8a6238', 6);
}

/** Pizza numa forma redonda. */
export function pizza(m: M, x: number, y: number, z: number, r = 0.17): void {
  m.miudo(x, y + 0.03, z, [0, 1, 0], () => {
    m.mat('inox');
    m.disco(r + 0.02, [x, y + 0.004, z], INOX, 14);
    m.mat('liso');
    m.torno([[r, 0.004], [r, 0.022], [r * 0.9, 0.028]], [x, y, z], '#d9a05a', 14);
    m.disco(r * 0.92, [x, y + 0.02, z], '#e8b83a', 14);
    for (let i = 0; i < 7; i++) m.disco(r * 0.15, [x + Math.cos(i * 2.4) * r * 0.55, y + 0.024 + i * 0.0002, z + Math.sin(i * 2.4) * r * 0.55], i % 3 ? '#b5301f' : '#2f6a2a', 7);
  });
}

/** Forno de torrar farinha: a chapa redonda enorme em cima da base de barro. */
export function fornoDeFarinha(m: M): void {
  m.mat('tinta');
  m.torno([[1.15, 0], [1.15, 0.62], [1.2, 0.68]], [0, 0, 0], '#c9b08a', 20);
  m.tapa(-0.8, 0, -0.8, 0.8, 0.64, 0.8);
  m.mat('liso', 0, { brilho: 0.4 });
  m.torno([[1.18, 0.68], [1.2, 0.8], [1.12, 0.8], [1.1, 0.72], [0.001, 0.7]], [0, 0, 0], '#4a4440', 20);
  m.mat('comida', COMIDA.farofa, { brilho: 0 });
  m.torno([[0.95, 0.73], [0.6, 0.78], [0.001, 0.8]], [0, 0, 0], '#fff4d2', 18);
  m.mat('liso');
  m.quad([-0.24, 0.02, 1.16], [0.24, 0.02, 1.16], [0.2, 0.42, 1.16], [-0.2, 0.42, 1.16], '#140b07');
  m.aceso(VITRINE, () => m.quad([-0.18, 0.03, 1.165], [0.18, 0.03, 1.165], [0.08, 0.2, 1.165], [-0.1, 0.18, 1.165], '#ff6a1a'));
  // o rodo de madeira
  m.mat('madeira');
  m.cano([[0.2, 0.86, 0.2], [1.3, 1.25, 1.1]], 0.02, '#a87b4e', 5);
}

// ------------------------------------------------------------------ igreja e escola

/** Banco comprido de igreja (ao longo de x), com encosto. Assento a 0,45 m; olha para +z. */
export function bancoDeIgreja(m: M, w: number, cor: Cor): void {
  m.mat('madeira', 0, { gira: true });
  m.bloco([w, 0.04, 0.4], [0, 0.42, 0], cor, { faces: 'ftcb' });
  m.bloco([w, 0.42, 0.03], [0, 0.5, -0.2], cor, { faces: 'ftcb', tapa: false });
  m.bloco([w, 0.03, 0.16], [0, 0.92, -0.24], cor, { faces: 'ftcb', tapa: false });
  m.mat('madeira');
  for (const s of [-1, 1]) {
    m.bloco([0.05, 0.95, 0.09], [s * (w / 2 - 0.02), 0, -0.2], cor);
    m.bloco([0.05, 0.62, 0.42], [s * (w / 2 - 0.02), 0, 0], cor);
  }
}

/** Altar com toalha branca, castiçais e flores. */
export function altar(m: M): void {
  m.mat('granito', 0, { gira: true });
  m.bloco([2.0, 0.95, 0.8], [0, 0, 0], '#e9e2d4');
  m.mat('tecido');
  m.bloco([2.08, 0.012, 0.86], [0, 0.95, 0], '#ffffff', { faces: 'fdec', tapa: false });
  m.quad([-1.04, 0.62, 0.435], [1.04, 0.62, 0.435], [1.04, 0.96, 0.435], [-1.04, 0.96, 0.435], '#fbfbf7');
  m.mat('liso');
  m.bloco([1.9, 0.03, 0.004], [0, 0.66, 0.438], '#c9a646', { faces: 'f', tapa: false });
  for (const s of [-0.8, 0.8]) {
    m.mat('inox');
    m.torno([[0.06, 0], [0.02, 0.03], [0.016, 0.16], [0.035, 0.19]], [s, 0.962, 0], '#d9b14a', 8);
    m.mat('liso');
    m.cilindro(0.016, 0.016, 0.16, [s, 1.15, 0], '#fdf8ea', { lados: 7, tapa: false });
    m.aceso(VITRINE, () => m.torno([[0.002, 0], [0.012, 0.02], [0.001, 0.055]], [s, 1.31, 0], '#ffd05a', 6));
  }
  m.miudo(0, 1.05, 0.1, [0, 1, 0], () => {
    m.bloco([0.34, 0.03, 0.26], [0, 0.965, 0.1], '#8a1f1f', { tapa: false });
    m.bloco([0.3, 0.012, 0.22], [0, 0.995, 0.1], '#fbf6e6', { tapa: false });
  });
}

/** Cruz de madeira na parede (meio na origem). */
export function cruzDeMadeira(m: M, h: number, cor: Cor): void {
  m.mat('madeira');
  m.bloco([h * 0.09, h, 0.06], [0, -h / 2, 0.04], cor, { faces: 'fdecb', tapa: false });
  m.mat('madeira', 0, { gira: true });
  m.bloco([h * 0.56, h * 0.09, 0.062], [0, h * 0.16, 0.041], cor, { faces: 'fdecb', tapa: false });
}

/** Púlpito com microfone. */
export function pulpito(m: M, cor: Cor): void {
  m.mat('madeira');
  m.bloco([0.62, 1.02, 0.42], [0, 0, 0], cor);
  m.em(0, 1.03, 0, 0, () => m.bloco([0.7, 0.03, 0.5], [0, 0, 0], cor, { tapa: false }), 0.25);
  m.mat('liso', 0, { brilho: 0.4 });
  m.cano([[0.12, 1.05, 0.1], [0.12, 1.3, 0.02], [0.05, 1.38, -0.05]], 0.008, PRETO, 4);
  m.fofo([0.045, 0.045, 0.07], [0.04, 1.37, -0.07], PRETO, { m: 2, tapa: false });
}

/** Carteira de escola: cadeira com a mesinha na frente. Assento a 0,44 m; olha para +z. */
export function carteira(m: M, tampo: Cor): void {
  const ferro = '#3a5a78';
  m.mat('liso', 0, { brilho: 0.3 });
  for (const s of [-1, 1]) {
    m.cano([[s * 0.19, 0, -0.2], [s * 0.18, 0.42, -0.18], [s * 0.17, 0.82, -0.24]], 0.013, ferro, 4);
    m.cano([[s * 0.19, 0, 0.18], [s * 0.18, 0.42, 0.17]], 0.013, ferro, 4);
    m.cano([[s * 0.26, 0, 0.75], [s * 0.25, 0.7, 0.72]], 0.014, ferro, 4);
    m.cano([[s * 0.26, 0, 0.42], [s * 0.25, 0.7, 0.45]], 0.014, ferro, 4);
  }
  m.mat('compensado', 0, { gira: true });
  m.bloco([0.4, 0.025, 0.38], [0, 0.42, 0], tampo, { faces: 'ftdecb' });
  m.bloco([0.38, 0.2, 0.02], [0, 0.62, -0.22], tampo, { faces: 'ftdec', tapa: false });
  m.bloco([0.62, 0.025, 0.42], [0, 0.71, 0.6], tampo, { faces: 'ftdecb' });
}

/** Lousa verde na parede (meio na origem), com a lição escrita. */
export function lousa(m: M, w: number, h: number): void {
  m.mat('liso', 0, { brilho: 0.1 });
  m.bloco([w + 0.1, h + 0.1, 0.03], [0, -h / 2 - 0.05, 0.015], '#8a6238', { faces: 'fdecb', tapa: false });
  m.quad([-w / 2, -h / 2, 0.034], [w / 2, -h / 2, 0.034], [w / 2, h / 2, 0.034], [-w / 2, h / 2, 0.034], '#1f5a3f');
  m.bloco([w * 0.6, 0.025, 0.09], [0, -h / 2 - 0.05, 0.07], '#8a6238', { faces: 'fdecb', tapa: false });
  // linhas de giz
  m.soPerto(() => {
    for (let l = 0; l < 6; l++) {
      let x = -w / 2 + 0.2;
      for (let i = 0; x < (l < 1 ? 0.2 : w / 2 - 0.5 - (l % 3) * 0.5); i++) {
        const c = 0.07 + ((i * 5 + l * 3) % 7) * 0.035;
        const y = h / 2 - 0.2 - l * (h / 7.5);
        m.quad([x, y, 0.036], [x + c, y, 0.036], [x + c, y + (l ? 0.03 : 0.05), 0.036], [x, y + (l ? 0.03 : 0.05), 0.036], '#dfe8dc');
        x += c + 0.05;
      }
    }
  });
}

// ------------------------------------------------------------------ saúde e delegacia

/** Fila de cadeiras presas (sala de espera), de `n` lugares ao longo de x. Assento a 0,44 m. */
export function longarina(m: M, n: number, cor: Cor): void {
  const p = 0.55;
  m.mat('liso', 0, { brilho: 0.4 });
  m.bloco([n * p, 0.05, 0.05], [0, 0.33, -0.02], PRETO, { faces: 'ftdecb', tapa: false });
  for (const s of [-1, 1]) {
    const x = s * (n * p * 0.5 - 0.3);
    m.cano([[x, 0.33, 0], [x, 0.03, 0]], 0.025, PRETO, 6);
    m.cano([[x, 0.02, -0.26], [x, 0.02, 0.26]], 0.022, PRETO, 5);
  }
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * p;
    m.fofo([0.46, 0.06, 0.44], [x, 0.38, 0.02], cor, { m: 3, quina: 4 });
    m.em(x, 0.46, -0.22, 0, () => m.fofo([0.44, 0.42, 0.05], [0, 0, 0], cor, { m: 3, quina: 4, tapa: false }), -0.2);
  }
}

/** Maca de consultório com lençol. */
export function maca(m: M): void {
  m.mat('inox');
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) m.cano([[x * 0.26, 0, z * 0.78], [x * 0.26, 0.62, z * 0.78]], 0.018, INOX, 5);
  m.bloco([0.62, 0.03, 1.86], [0, 0.6, 0], INOX, { faces: 'ftdeb', tapa: false });
  m.mat('tecido');
  m.fofo([0.62, 0.1, 1.86], [0, 0.63, 0], '#cfe0ea', { m: 4, quina: 6 });
  m.fofo([0.42, 0.09, 0.3], [0, 0.72, -0.72], '#ffffff', { m: 3, quina: 4, tapa: false });
  m.bloco([0.635, 0.008, 1.0], [0, 0.732, 0.2], '#ffffff', { faces: 'fcde', tapa: false });
}

/** Biombo de pano com rodinhas. */
export function biombo(m: M, n: number, cor: Cor): void {
  for (let i = 0; i < n; i++) {
    m.em((i - (n - 1) / 2) * 0.62, 0, (i % 2) * 0.1 - 0.05, (i % 2 ? 1 : -1) * 0.3, () => {
      m.mat('inox');
      for (const s of [-1, 1]) m.cano([[s * 0.32, 0, 0], [s * 0.32, 1.7, 0]], 0.014, INOX, 5);
      m.mat('tecido');
      m.bloco([0.6, 1.4, 0.012], [0, 0.26, 0], cor, { faces: 'ftde', tapa: true });
    });
  }
}

/** Arquivo de aço com quatro gavetas. */
export function arquivo(m: M, cor: Cor = '#9aa3a2'): void {
  m.mat('liso', 0, { brilho: 0.3 });
  m.bloco([0.48, 1.32, 0.6], [0, 0, 0], cor);
  for (let i = 0; i < 4; i++) {
    m.bloco([0.44, 0.3, 0.012], [0, 0.03 + i * 0.322, 0.305], cor, { faces: 'fdecb', tapa: false });
    m.bloco([0.12, 0.02, 0.02], [0, 0.2 + i * 0.322, 0.32], '#d5dade', { faces: 'fdecb', tapa: false });
    m.bloco([0.1, 0.035, 0.004], [0, 0.245 + i * 0.322, 0.313], '#fbfaf4', { faces: 'f', tapa: false });
  }
}

/** Mesa de escritório com papéis. */
export function escrivaninha(m: M, w: number, cor: Cor): void {
  m.mat('compensado', 0, { gira: true });
  m.bloco([w, 0.035, 0.7], [0, 0.72, 0], cor, { faces: 'ftdecb' });
  m.mat('compensado');
  m.bloco([0.4, 0.68, 0.62], [w / 2 - 0.24, 0.04, 0], cor);
  m.bloco([0.03, 0.72, 0.62], [-w / 2 + 0.03, 0, 0], cor);
  m.bloco([w - 0.4, 0.4, 0.02], [-0.18, 0.3, 0.28], cor, { faces: 'ftde', tapa: false });
  m.mat('liso');
  m.miudo(0, 0.8, 0, [0, 1, 0], () => {
    for (let i = 0; i < 5; i++) m.em(-w / 2 + 0.3 + (i % 3) * 0.26, 0.757 + (i % 2) * 0.006, -0.12 + Math.floor(i / 3) * 0.26, (i - 2) * 0.14, () => m.bloco([0.21, 0.006 + (i % 2) * 0.02, 0.29], [0, 0, 0], i % 2 ? '#e8dcc0' : '#fbfaf4', { faces: 'ftdec', tapa: false }));
    m.cilindro(0.035, 0.035, 0.1, [w / 2 - 0.2, 0.757, 0.15], '#2c63b8', { lados: 8, tapa: false });
  });
}

// ------------------------------------------------------------------ oficina, material e fábrica

/** Pilha de pneus. */
export function pneus(m: M, n: number, r = 0.31, tortos = 0.03): void {
  m.mat('borracha');
  for (let i = 0; i < n; i++) {
    const [x, z] = [Math.sin(i * 2.4) * tortos, Math.cos(i * 1.7) * tortos];
    m.torno([[r * 0.6, 0.015], [r * 0.92, 0], [r, 0.04], [r, 0.14], [r * 0.92, 0.18], [r * 0.6, 0.165], [r * 0.56, 0.09]], [x, i * 0.182, z], '#2b2b2e', 16);
  }
  m.tapa(-r * 0.75, 0, -r * 0.75, r * 0.75, n * 0.182, r * 0.75);
}

/** Pneu em pé, encostado (o eixo ao longo de z). */
export function pneuEmPe(m: M, r = 0.31): void {
  m.em(0, r, 0, 0, () => {
    m.mat('borracha');
    m.torno([[r * 0.6, -0.075], [r * 0.92, -0.09], [r, -0.05], [r, 0.05], [r * 0.92, 0.09], [r * 0.6, 0.075], [r * 0.56, 0]], [0, 0, 0], '#2b2b2e', 16);
  }, Math.PI / 2 - 0.12);
}

/** Compressor de ar vermelho. */
export function compressor(m: M): void {
  m.mat('liso', 0, { brilho: 0.4 });
  m.em(0, 0.42, 0, 0, () => m.torno([[0.02, -0.6], [0.2, -0.55], [0.24, -0.4], [0.24, 0.4], [0.2, 0.55], [0.02, 0.6]], [0, 0, 0], '#b3201e', 14), 0, Math.PI / 2);
  m.tapa(-0.5, 0.2, -0.2, 0.5, 0.62, 0.2);
  m.bloco([0.34, 0.24, 0.26], [0.12, 0.66, 0], '#3a3f45');
  m.cilindro(0.17, 0.17, 0.05, [-0.24, 0.68, 0], PRETO, { lados: 14, tapa: false });
  for (const [x, z] of [[-0.4, 0.16], [-0.4, -0.16], [0.42, 0]]) m.cilindro(0.05, 0.05, 0.2, [x, 0, z], PRETO, { lados: 8, tapa: false });
}

/** Bancada de oficina com ferramentas e o painel atrás (fundo em -z). */
export function bancadaDeOficina(m: M, w: number): void {
  m.mat('madeira', 0, { gira: true });
  m.bloco([w, 0.06, 0.62], [0, 0.84, 0], '#7a5a3a', { faces: 'ftdecb' });
  m.bloco([w - 0.1, 0.04, 0.5], [0, 0.22, 0], '#7a5a3a', { faces: 'ftdecb', tapa: false });
  m.mat('madeira');
  for (const x of [-w / 2 + 0.06, w / 2 - 0.06]) for (const z of [-0.24, 0.24]) m.bloco([0.09, 0.84, 0.09], [x, 0, z], '#6a4c30', { faces: 'ftde', tapa: false });
  m.mat('compensado');
  m.quad([-w / 2, 1.05, -0.3], [w / 2, 1.05, -0.3], [w / 2, 1.95, -0.3], [-w / 2, 1.95, -0.3], '#c9a878');
  m.mat('liso', 0, { brilho: 0.5 });
  const n = Math.floor(w / 0.16);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.1 + i * 0.16;
    const c = 0.2 + ((i * 7) % 5) * 0.07;
    m.miudo(x, 1.5, -0.28, [0, 0, 1], () => {
      m.bloco([0.022, c, 0.012], [x, 1.78 - c, -0.29], i % 4 === 3 ? '#c0392b' : '#b9bfc4', { faces: 'fde', tapa: false });
      m.bloco([0.055, 0.045, 0.014], [x, 1.78, -0.29], i % 4 === 3 ? '#c0392b' : '#b9bfc4', { faces: 'fdecb', tapa: false });
    });
  }
  // morsa e latas de óleo
  m.bloco([0.16, 0.14, 0.26], [w / 2 - 0.3, 0.9, 0.12], '#3f5a78');
  m.miudo(-w / 2 + 0.4, 1.0, 0, [0, 1, 0], () => {
    for (let i = 0; i < 4; i++) m.cilindro(0.05, 0.05, 0.2, [-w / 2 + 0.25 + i * 0.13, 0.9, -0.12 + (i % 2) * 0.08], ['#f2b705', '#1f4fa8', '#c0392b', '#f2b705'][i], { lados: 8, tapa: false });
    m.bloco([0.34, 0.12, 0.2], [0, 0.9, 0.05], '#b3201e', { tapa: false });
  });
}

/** Tambor de óleo de 200 litros. */
export function tambor(m: M, cor: Cor): void {
  m.mat('liso', 0, { brilho: 0.25 });
  m.torno([[0.28, 0], [0.29, 0.02], [0.28, 0.28], [0.295, 0.3], [0.28, 0.32], [0.28, 0.56], [0.295, 0.58], [0.28, 0.6], [0.29, 0.86], [0.27, 0.87]], [0, 0, 0], cor, 14);
  m.disco(0.27, [0, 0.85, 0], cor, 14);
  m.tapa(-0.2, 0, -0.2, 0.2, 0.84, 0.2);
}

/** Pilha de tijolos furados. */
export function tijolos(m: M, nx: number, ny: number, nz: number): void {
  m.mat('ceramica');
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    if (j === ny - 1 && (i * 3 + j) % 4 === 1) continue;
    m.bloco([0.19, 0.088, nz * 0.1], [(i - (nx - 1) / 2) * 0.195, j * 0.092, 0], (i + j) % 3 ? '#c8683e' : '#b85a34', { faces: 'ftdec', tapa: false });
  }
  m.tapa((-nx * 0.19) / 2, 0, (-nz * 0.1) / 2, (nx * 0.19) / 2, ny * 0.09, (nz * 0.1) / 2);
}

/** Canos e vergalhões em pé, num suporte (fundo em -z). */
export function canos(m: M, w: number, h: number): void {
  m.mat('liso', 0, { brilho: 0.3 });
  for (const y of [0.5, 1.5]) m.bloco([w, 0.05, 0.05], [0, y, 0.12], '#5a5f64', { faces: 'ftdecb', tapa: false });
  const n = Math.floor(w / 0.075);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.05 + i * 0.075;
    const k = (i * 5) % 7;
    m.cano([[x, 0, 0.04], [x + 0.02 * (k - 3) * 0.2, h - k * 0.09, -0.1]], k < 3 ? 0.026 : 0.016, k < 3 ? '#e9ecee' : k < 5 ? '#8a4a2a' : '#6a4a34', 5);
  }
  m.tapa(-w / 2, 0, -0.1, w / 2, h * 0.9, 0.05);
}

/** Estante de aço de depósito, com caixas de papelão. */
export function estanteDeDeposito(m: M, w: number, d: number, h: number, andares: number, semente = 0): void {
  m.mat('liso', 0, { brilho: 0.25 });
  for (const x of [-w / 2 + 0.04, w / 2 - 0.04]) for (const z of [-d / 2 + 0.04, d / 2 - 0.04]) m.bloco([0.07, h, 0.07], [x, 0, z], '#2c5a9a', { faces: 'ftde', tapa: false });
  const papelao = ['#c69a63', '#b98a52', '#d2ab78', '#bd9058'];
  for (let a = 0; a < andares; a++) {
    const y = 0.12 + (a * (h - 0.2)) / andares;
    m.mat('liso', 0, { brilho: 0.25 });
    m.bloco([w, 0.08, d], [0, y - 0.08, 0], '#e07b1f', { faces: 'ftcb' });
    m.mat('compensado');
    let x = -w / 2 + 0.12;
    for (let i = 0; x < w / 2 - 0.4; i++) {
      const k = (i * 7 + a * 5 + semente) % 9;
      const cw = 0.36 + (k % 4) * 0.09;
      const ch = Math.min(0.28 + (k % 3) * 0.12, (h - 0.2) / andares - 0.14);
      if (k !== 4) m.bloco([cw, ch, d * 0.72], [x + cw / 2, y, 0], papelao[(i + a) % 4], { faces: 'ftdec' });
      x += cw + 0.05;
    }
  }
}

/** Palete de madeira com sacos ou caixas em cima. */
export function palete(m: M, camadas: number, cor: Cor, sacos: boolean): void {
  m.mat('madeira', 0, { gira: true });
  for (let i = 0; i < 6; i++) m.bloco([1.1, 0.02, 0.1], [0, 0.11, -0.42 + i * 0.17], '#b08a5a', { faces: 'ftdec', tapa: false });
  for (const x of [-0.48, 0, 0.48]) m.bloco([0.09, 0.11, 0.96], [x, 0, 0], '#9a7446', { faces: 'ftde', tapa: false });
  for (let c = 0; c < camadas; c++) {
    if (sacos) {
      m.mat('tecido');
      for (const [x, z] of c % 2 ? [[-0.27, -0.24], [0.27, -0.24], [-0.27, 0.24], [0.27, 0.24]] : [[-0.27, -0.25], [0.27, -0.25], [-0.27, 0.25], [0.27, 0.25]]) m.fofo([0.54, 0.15, 0.46], [x, 0.13 + c * 0.135, z], cor, { m: 3, quina: 3.4, tapa: false });
    } else {
      m.mat('compensado');
      for (const [x, z] of [[-0.26, -0.24], [0.26, -0.24], [-0.26, 0.24], [0.26, 0.24]]) m.bloco([0.5, 0.33, 0.45], [x, 0.13 + c * 0.335, z], (x > 0) === (z > 0) ? cor : '#c69a63', { faces: 'ftdec', tapa: false });
    }
  }
  m.tapa(-0.5, 0.1, -0.45, 0.5, 0.13 + camadas * (sacos ? 0.135 : 0.335), 0.45);
}

/** Máquina de fábrica: corpo de aço, painel com luzes e o rolo ou a boca na frente. */
export function maquina(m: M, w: number, cor: Cor, tipo: number): void {
  m.mat('liso', 0, { brilho: 0.3 });
  m.bloco([w, 0.9, 1.1], [0, 0, 0], cor);
  m.bloco([w * 0.55, 0.75, 0.8], [-w * 0.2, 0.9, -0.1], cor);
  m.bloco([w + 0.04, 0.07, 1.14], [0, 0.42, 0], '#f2c12e', { faces: 'ftde', tapa: false });
  m.bloco([w * 0.3, 0.34, 0.05], [w * 0.28, 0.95, 0.36], '#2b2f36', { tapa: false });
  m.aceso(VITRINE, () => {
    for (let i = 0; i < 3; i++) m.bloco([0.035, 0.035, 0.01], [w * 0.2 + i * 0.09, 1.16, 0.388], ['#3adf6a', '#ffb52a', '#ff4a3a'][i], { faces: 'f', tapa: false });
  });
  m.mat('inox');
  if (tipo === 0) for (const y of [1.0, 1.24]) m.em(-w * 0.2, y, 0.42, 0, () => m.cilindro(0.1, 0.1, w * 0.5, [0, -w * 0.25, 0], INOX, { lados: 12, tapa: false }), 0, Math.PI / 2);
  else if (tipo === 1) {
    m.torno([[0.12, 0], [0.42, 0.42], [0.44, 0.46]], [-w * 0.2, 1.65, -0.1], INOX, 14);
    m.cano([[w * 0.3, 0.9, -0.3], [w * 0.3, 2.3, -0.3], [w * 0.3, 2.6, -0.7]], 0.09, '#b9bfc4', 8);
  } else {
    m.bloco([0.16, 0.8, 0.16], [w * 0.05, 0.9, 0.2], INOX, { tapa: false });
    m.bloco([0.5, 0.1, 0.3], [w * 0.05, 1.5, 0.3], '#3a3f45', { tapa: false });
  }
}

/** Esteira de rolos ao longo de x, com o que passa em cima. */
export function esteira(m: M, w: number, carga: Cor[]): void {
  m.mat('liso', 0, { brilho: 0.25 });
  for (const s of [-1, 1]) m.bloco([w, 0.1, 0.05], [0, 0.72, s * 0.33], '#2c5a9a', { faces: 'ftdecb', tapa: false });
  for (let x = -w / 2 + 0.2; x < w / 2; x += Math.max(0.8, w / 4 - 0.1)) for (const s of [-1, 1]) m.bloco([0.06, 0.72, 0.06], [x, 0, s * 0.31], '#2c5a9a', { faces: 'ftde', tapa: false });
  m.mat('borracha');
  m.bloco([w, 0.05, 0.6], [0, 0.75, 0], '#33353a', { faces: 'dec' });
  m.mat('compensado');
  carga.forEach((c, i) => m.em(-w / 2 + (i + 0.6) * (w / carga.length), 0.8, 0, (i % 3) * 0.1 - 0.1, () => m.bloco([0.32, 0.24, 0.28], [0, 0, 0], c, { faces: 'ftdec' })));
}

/** Armário de aço de vestiário, com `n` portas. */
export function armarios(m: M, n: number, cor: Cor): void {
  m.mat('liso', 0, { brilho: 0.3 });
  m.bloco([n * 0.38, 1.85, 0.45], [0, 0, 0], cor);
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.38;
    m.bloco([0.35, 1.75, 0.012], [x, 0.06, 0.23], cor, { faces: 'fdecb', tapa: false });
    for (let j = 0; j < 4; j++) m.bloco([0.2, 0.012, 0.004], [x, 1.55 + j * 0.04, 0.238], '#3a3f45', { faces: 'f', tapa: false });
    m.bloco([0.02, 0.07, 0.02], [x + 0.13, 0.95, 0.245], '#d5dade', { faces: 'fdecb', tapa: false });
  }
}

// ------------------------------------------------------------------ outros

/** Guichê: balcão alto com o vidro e o vão de passar dinheiro. */
export function guiche(m: M, vidro: M, w: number, cor: Cor): void {
  m.mat('compensado');
  m.bloco([w, 1.02, 0.5], [0, 0, 0], cor);
  m.mat('granito', 0, { gira: true });
  m.bloco([w + 0.04, 0.04, 0.62], [0, 1.02, 0.03], '#dcd6c8', { faces: 'ftdecb', tapa: false });
  m.mat('inox');
  for (const s of [-1, 1]) m.bloco([0.04, 1.0, 0.04], [s * (w / 2 - 0.02), 1.06, 0.1], INOX, { faces: 'ftde', tapa: false });
  m.bloco([w, 0.05, 0.05], [0, 2.05, 0.1], INOX, { faces: 'ftdecb', tapa: false });
  vidro.quad([-w / 2 + 0.04, 1.2, 0.1], [w / 2 - 0.04, 1.2, 0.1], [w / 2 - 0.04, 2.05, 0.1], [-w / 2 + 0.04, 2.05, 0.1], '#ffffff');
}

/** Quadro de chaves do hotel (na parede, meio na origem). */
export function quadroDeChaves(m: M): void {
  m.mat('madeira');
  m.bloco([0.9, 0.66, 0.04], [0, -0.33, 0.02], '#6a4428', { faces: 'fdecb', tapa: false });
  m.mat('liso', 0, { brilho: 0.6 });
  for (let i = 0; i < 18; i++) {
    const [x, y] = [-0.36 + (i % 6) * 0.145, 0.2 - Math.floor(i / 6) * 0.2];
    if ((i * 5) % 7 === 2) continue;
    m.miudo(x, y, 0.06, [0, 0, 1], () => {
      m.bloco([0.02, 0.06, 0.008], [x, y - 0.06, 0.045], '#d9b14a', { faces: 'fde', tapa: false });
      m.bloco([0.045, 0.07, 0.01], [x, y - 0.14, 0.045], '#a3271b', { faces: 'fde', tapa: false });
    });
  }
}

/** Palco baixo com caixas de som e a luz colorida em cima (fundo em -z). */
export function palco(m: M, w: number, d: number, y1: number): void {
  m.mat('madeira', 0, { gira: true });
  m.bloco([w, 0.55, d], [0, 0, 0], '#4a3020', { topo: ['madeira', '#6a4a30'] });
  m.mat('tecido');
  m.quad([-w / 2, 0.55, -d / 2 + 0.05], [w / 2, 0.55, -d / 2 + 0.05], [w / 2, y1, -d / 2 + 0.05], [-w / 2, y1, -d / 2 + 0.05], '#7a1420');
  // microfone, bateria e sanfona descansando no banco
  m.mat('liso', 0, { brilho: 0.5 });
  m.cano([[0, 0.56, d / 2 - 0.5], [0, 2.0, d / 2 - 0.5]], 0.012, '#c9ced2', 5);
  m.fofo([0.06, 0.07, 0.06], [0, 2.0, d / 2 - 0.5], PRETO, { m: 2, tapa: false });
  for (const [x, z, r, h, c] of [[0.0, -0.5, 0.3, 0.46, '#b3201e'], [-0.5, -0.35, 0.2, 0.55, '#b3201e'], [0.5, -0.35, 0.2, 0.5, '#b3201e']] as [number, number, number, number, string][]) {
    m.cilindro(r, r, h, [x, 0.56, z], c, { lados: 14, corTampa: '#f4f1ea' });
  }
  for (const [x, y] of [[-0.75, 1.5], [0.78, 1.58]]) {
    m.cano([[x, 0.56, -0.55], [x, y, -0.55]], 0.01, '#c9ced2', 4);
    m.disco(0.2, [x, y, -0.55], '#d9b14a', 14);
  }
}

/** Refletores coloridos num cano no teto (ao longo de x). */
export function refletores(m: M, w: number, y: number): void {
  m.mat('liso', 0, { brilho: 0.4 });
  m.cano([[-w / 2, y, 0], [w / 2, y, 0]], 0.025, PRETO, 6);
  const cores = ['#ff3a3a', '#3a8aff', '#ffd23a', '#4adf6a', '#d84aff', '#ff8a2a'];
  for (let i = 0; i * 0.75 < w - 0.3; i++) {
    const x = -w / 2 + 0.3 + i * 0.75;
    m.em(x, y - 0.12, 0.06, 0, () => {
      m.mat('liso');
      m.cilindro(0.09, 0.07, 0.2, [0, -0.1, 0], PRETO, { lados: 10, tapa: false });
      m.aceso(VITRINE, () => m.disco(0.085, [0, -0.102, 0], cores[i % 6], 10, true));
    }, 0.5);
  }
}

/** Cocho ou caixote de feira com fruta (uma camada de bolas da cor dada). */
export function caixoteDeFruta(m: M, w: number, d: number, h: number, frutas: Cor[], r: number): void {
  m.mat('madeira', 0, { gira: true });
  m.bloco([w, h, d], [0, 0, 0], '#b08a5a', { faces: 'ftde' });
  m.quad([-w / 2, h - 0.03, d / 2], [w / 2, h - 0.03, d / 2], [w / 2, h - 0.03, -d / 2], [-w / 2, h - 0.03, -d / 2], '#5a4028');
  m.mat('liso', 0, { brilho: 0.2 });
  let k = 0;
  for (let z = -d / 2 + r; z <= d / 2 - r * 0.8; z += r * 1.85) for (let x = -w / 2 + r; x <= w / 2 - r * 0.8; x += r * 1.95) {
    const p: V3 = [x + Math.sin(k * 2.1) * r * 0.15, h - 0.05 + Math.abs(Math.sin(k * 1.3)) * r * 0.5, z];
    m.miudo(p[0], p[1] + r, p[2], [0, 1, 0], () => m.torno([[r * 0.35, 0.1 * r], [r * 0.95, r * 0.7], [r * 0.9, r * 1.35], [r * 0.3, r * 1.85], [0.001, r * 1.85]], p, frutas[k % frutas.length], 7));
    k++;
  }
}
