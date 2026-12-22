import type { V3 } from '../city/malha';
import { COMIDA, PAINEL, QUADRO, TELA } from './figuras';
import { LUMINARIA, TELA_ACESA, VITRINE, type Cor, type Molde } from './molde';
import { tvDeTubo } from './casa';
import { capa } from './produtos';

/**
 * Móveis e máquinas das lojas da avenida: fliperama, sinuca, computador, cadeira de salão, bufê,
 * estante de fitas... Todos nascem no chão, com o meio na origem e a frente para +z.
 */

type M = Molde;
const INOX = '#dfe3e6';
const PRETO = '#22242a';

/** Corpo com os lados recortados: cada nível diz a altura, o z de trás e o z da frente. Faz os dois lados. */
function lados(m: M, w: number, niveis: [y: number, zt: number, zf: number][], cor: Cor): void {
  const x = w / 2;
  for (let i = 0; i + 1 < niveis.length; i++) {
    const [y0, t0, f0] = niveis[i];
    const [y1, t1, f1] = niveis[i + 1];
    m.quad([x, y0, f0], [x, y0, t0], [x, y1, t1], [x, y1, f1], cor, 0.95);
    m.quad([-x, y0, t0], [-x, y0, f0], [-x, y1, f1], [-x, y1, t1], cor, 0.95);
  }
}

/** Faixa de frente entre dois pontos do perfil (z, y), na largura toda. */
function frente(m: M, w: number, a: [z: number, y: number], b: [z: number, y: number], cor: Cor, k = 1): void {
  const x = w / 2;
  m.quad([-x, a[1], a[0]], [x, a[1], a[0]], [x, b[1], b[0]], [-x, b[1], b[0]], cor, k);
}

// ------------------------------------------------------------------ fliperama

/** Máquina de fliperama: letreiro aceso, tela inclinada, painel com manche e botões e a portinha das fichas. */
export function fliperama(m: M, jogo: number, tela: number, cor: Cor): void {
  const w = 0.68;
  m.mat('liso', 0, { brilho: 0.25 });
  lados(m, w, [[0, -0.4, 0.27], [0.74, -0.4, 0.27], [0.86, -0.4, 0.42], [0.95, -0.4, 0.42], [1.03, -0.4, 0.26], [1.46, -0.34, 0.2], [1.52, -0.32, 0.28], [1.82, -0.3, 0.3]], cor);
  // relâmpago pintado nos dois lados
  m.mat('paineis', PAINEL.lateral);
  const e = w / 2 + 0.003;
  m.quad([e, 0.12, 0.2], [e, 0.12, -0.34], [e, 0.8, -0.34], [e, 0.8, 0.2], '#ffffff');
  m.quad([-e, 0.12, -0.34], [-e, 0.12, 0.2], [-e, 0.8, 0.2], [-e, 0.8, -0.34], '#ffffff');
  const d = w - 0.03;
  m.mat('liso', 0, { brilho: 0.15 });
  frente(m, d, [0.26, 0], [0.26, 0.76], '#16171c');
  frente(m, d, [0.26, 0.74], [0.41, 0.87], '#101116', 0.8);
  frente(m, d, [0.41, 0.86], [0.41, 0.94], '#1c1e26');
  frente(m, d, [0.41, 0.94], [0.22, 1.02], '#23262f');
  frente(m, d, [0.22, 1.02], [0.16, 1.06], '#0c0d10');
  // moldura e tela
  frente(m, d, [0.16, 1.06], [0.02, 1.46], '#0c0d10');
  m.aceso(TELA_ACESA, () => {
    m.mat('telas', tela);
    m.quad([-0.25, 1.085, 0.154], [0.25, 1.085, 0.154], [0.25, 1.435, 0.032], [-0.25, 1.435, 0.032], '#ffffff');
  });
  m.mat('liso');
  frente(m, d, [0.02, 1.46], [0.26, 1.52], '#0c0d10', 0.7);
  m.aceso(VITRINE, () => {
    m.mat('paineis', jogo);
    frente(m, d, [0.27, 1.53], [0.29, 1.8], '#ffffff');
  });
  m.mat('liso', 0, { brilho: 0.25 });
  m.quad([-w / 2, 1.82, 0.3], [w / 2, 1.82, 0.3], [w / 2, 1.82, -0.3], [-w / 2, 1.82, -0.3], cor);
  m.mat('paineis', PAINEL.moeda);
  m.quad([-0.17, 0.2, 0.264], [0.17, 0.2, 0.264], [0.17, 0.62, 0.264], [-0.17, 0.62, 0.264], '#ffffff');
  // manches e botões
  m.em(0, 0.98, 0.315, 0, () => {
    for (const s of [-1, 1]) {
      m.miudo(s * 0.2, 0.03, 0, [0, 1, 0.3], () => {
        m.mat('liso', 0, { brilho: 0.6 });
        m.cano([[s * 0.17 - 0.06, 0, 0], [s * 0.17 - 0.06, 0.075, 0]], 0.007, '#c9ced2', 4);
        m.torno([[0.004, 0.07], [0.02, 0.078], [0.023, 0.092], [0.014, 0.108], [0.002, 0.112]], [s * 0.17 - 0.06, 0, 0], s < 0 ? '#e02a22' : '#2a6ae0', 6);
        for (let i = 0; i < 4; i++) m.cilindro(0.015, 0.014, 0.014, [s * 0.17 + 0.02 + (i % 2) * 0.042, 0, 0.03 - Math.floor(i / 2) * 0.045], ['#f2c62a', '#e02a22', '#2f9a4a', '#f4f2ea'][i], { lados: 6, tapa: false });
      });
    }
  }, 0.4);
  m.tapa(-w / 2 + 0.01, 0, -0.38, w / 2 - 0.01, 1.8, 0.2);
}

/** Mesa de sinuca de bar: tabelas de madeira, pano verde, seis caçapas e as bolas. */
export function sinuca(m: M, w = 2.2, d = 1.24): void {
  const h = 0.82;
  m.mat('madeira', 0, { gira: true });
  m.bloco([w, 0.2, d], [0, h - 0.24, 0], '#6a3a20', { faces: 'ftdeb' });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.bloco([0.13, h - 0.24, 0.13], [sx * (w / 2 - 0.16), 0, sz * (d / 2 - 0.14)], '#5a3019', { faces: 'ftde' });
  const t = 0.11;
  // tabelas (a borda) e a borracha inclinada
  for (const s of [-1, 1]) {
    m.mat('madeira', 0, { gira: true, brilho: 0.4 });
    m.bloco([w + 0.04, 0.05, t], [0, h - 0.04, s * (d / 2 - t / 2 + 0.02)], '#7d4526', { faces: 'ftdec', tapa: false });
    m.bloco([t, 0.05, d - 2 * t + 0.04], [s * (w / 2 - t / 2 + 0.02), h - 0.04, 0], '#7d4526', { faces: 'ftdec', tapa: false });
  }
  const [a, c] = [w / 2 - t + 0.02, d / 2 - t + 0.02];
  m.mat('tecido', 0, { brilho: 0.03 });
  const y = h - 0.035;
  m.quad([-a, y, c], [a, y, c], [a, y, -c], [-a, y, -c], '#1f7a45');
  const b = 0.045;
  m.quad([a, y, c], [-a, y, c], [-a, h + 0.005, c], [a, h + 0.005, c], '#186238');
  m.quad([-a, y, c - b], [a, y, c - b], [a, h, c], [-a, h, c], '#23894e', 0.9);
  m.quad([a, y, -c + b], [-a, y, -c + b], [-a, h, -c], [a, h, -c], '#23894e');
  m.quad([a - b, y, c], [a - b, y, -c], [a, h, -c], [a, h, c], '#23894e');
  m.quad([-a + b, y, -c], [-a + b, y, c], [-a, h, c], [-a, h, -c], '#23894e');
  m.mat('liso');
  for (const x of [-a + 0.02, 0, a - 0.02]) for (const s of [-1, 1]) m.disco(0.056, [x, h + 0.0125, s * (c + (x ? -0.02 : 0.012))], '#0b0b0c', 9);
  // bolas espalhadas no meio do jogo e um taco largado em cima
  const bolas: [number, number, string][] = [[-0.62, 0.1, '#f7f4ea'], [0.35, -0.05, '#e02a22'], [0.48, 0.12, '#f2c62a'], [0.1, -0.24, '#2a6ae0'], [0.66, -0.22, '#1d1d1f'], [-0.12, 0.26, '#2f9a4a'], [0.74, 0.08, '#e8821f'], [-0.4, -0.27, '#7a2f8a'], [0.22, 0.2, '#8a4a22']];
  m.mat('liso', 0, { brilho: 0.75 });
  for (const [x, z, cor] of bolas) {
    m.miudo(x, y + 0.05, z, [0, 1, 0], () => m.torno([[0.004, 0], [0.019, 0.008], [0.026, 0.026], [0.019, 0.044], [0.003, 0.052]], [x, y, z], cor, 8));
  }
  taco(m, [-0.95, h + 0.03, 0.42], [0.42, h + 0.04, 0.5]);
}

function taco(m: M, a: V3, b: V3): void {
  const p = (t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  m.mat('liso', 0, { brilho: 0.5 });
  m.miudo(...p(0.5), [0, 0.6, 0.8], () => {
    m.cano([p(0), p(0.35)], 0.015, '#3a1a10', 5);
    m.cano([p(0.35), p(0.98)], 0.011, '#d9ab6a', 5);
    m.cano([p(0.98), p(1)], 0.008, '#2f6cb5', 4);
  });
}

/** Porta-tacos na parede, com o giz e a contagem dos pontos. */
export function portaTacos(m: M): void {
  m.mat('madeira', 0, { gira: true });
  for (const y of [0.45, 1.5]) m.bloco([0.72, 0.07, 0.05], [0, y, 0.025], '#5a3019', { faces: 'ftdecb', tapa: false });
  for (let i = 0; i < 5; i++) if (i !== 2) taco(m, [-0.28 + i * 0.14, 0.35, 0.06], [-0.28 + i * 0.14, 1.75, 0.05]);
  m.miudo(0, 1.2, 0.03, [0, 0, 1], () => {
    m.cano([[-0.34, 1.86, 0.03], [0.34, 1.86, 0.03]], 0.004, '#c9ced2', 4);
    for (let i = 0; i < 12; i++) m.cilindro(0.014, 0.014, 0.022, [-0.3 + i * 0.026 + (i > 6 ? 0.26 : 0), 1.849, 0.03], i % 5 === 4 ? '#e02a22' : '#e8d2a0', { lados: 5, tapa: false });
  });
}

/** Radiola de ficha: o painel com as músicas aceso e tubos coloridos em volta. */
export function radiola(m: M): void {
  const [w, d, h] = [0.82, 0.5, 1.45];
  m.mat('madeira', 0, { brilho: 0.4 });
  m.bloco([w, h, d], [0, 0, 0], '#6a2a18', { faces: 'tdec' });
  m.mat('liso', 0, { brilho: 0.4 });
  m.quad([-w / 2, 0, d / 2], [w / 2, 0, d / 2], [w / 2, h, d / 2], [-w / 2, h, d / 2], '#2a1410');
  m.aceso(VITRINE, () => {
    m.mat('paineis', PAINEL.juke);
    m.quad([-0.33, 0.1, d / 2 + 0.006], [0.33, 0.1, d / 2 + 0.006], [0.33, h - 0.1, d / 2 + 0.006], [-0.33, h - 0.1, d / 2 + 0.006], '#ffffff');
    m.mat('liso');
    for (const [r, cor] of [[0.385, '#ff9a2a'], [0.36, '#ff3f7a']] as [number, string][]) {
      m.cano([[-r, 0.06, d / 2 + 0.02], [-r, h - 0.2, d / 2 + 0.02], [-r * 0.72, h - 0.07, d / 2 + 0.02], [r * 0.72, h - 0.07, d / 2 + 0.02], [r, h - 0.2, d / 2 + 0.02], [r, 0.06, d / 2 + 0.02]], 0.011, cor, 4);
    }
  });
}

/** Alvo de dardos com os dardos fincados. */
export function alvo(m: M): void {
  m.mat('madeira');
  m.bloco([0.66, 0.66, 0.02], [0, -0.33, 0.01], '#4a2a18', { faces: 'fdecb', tapa: false });
  m.mat('paineis', PAINEL.dardo);
  m.disco2(0.27, [0, 0, 0.03], '#ffffff', 20);
  m.mat('liso');
  for (const [x, y, cor] of [[0.05, 0.08, '#e02a22'], [-0.09, -0.02, '#2a6ae0'], [0.02, -0.12, '#f2c62a']] as [number, number, string][]) {
    m.miudo(x, y, 0.1, [0, 0, 1], () => {
      m.cano([[x, y, 0.03], [x, y + 0.004, 0.13]], 0.004, '#c9ced2', 3);
      m.bloco([0.03, 0.002, 0.035], [x, y + 0.004, 0.13], cor, { faces: 'cb', tapa: false });
      m.bloco([0.002, 0.03, 0.035], [x, y - 0.01, 0.13], cor, { faces: 'de', tapa: false });
    });
  }
}

/** Mesinha de fliperama de sentar (a tela fica no tampo, debaixo do vidro). */
export function totoTampo(m: M): void {
  // totó: o campo com as barras e os bonecos
  const [w, d, h] = [1.36, 0.74, 0.9];
  m.mat('madeira', 0, { gira: true });
  for (const s of [-1, 1]) {
    m.bloco([w, 0.26, 0.04], [0, h - 0.26, s * (d / 2)], '#2f6cb5', { faces: 'ftdec', tapa: false });
    m.bloco([0.04, 0.26, d], [s * (w / 2), h - 0.26, 0], '#2f6cb5', { faces: 'ftdec', tapa: false });
    for (const sz of [-1, 1]) m.bloco([0.08, h - 0.26, 0.08], [s * (w / 2 - 0.06), 0, sz * (d / 2 - 0.05)], '#3a3f47', { faces: 'ftde', tapa: false });
  }
  m.mat('liso', 0, { brilho: 0.3 });
  const y = h - 0.16;
  m.quad([-w / 2, y, d / 2], [w / 2, y, d / 2], [w / 2, y, -d / 2], [-w / 2, y, -d / 2], '#2c9a4c');
  m.quad([-w / 2, h - 0.26, -d / 2], [w / 2, h - 0.26, -d / 2], [w / 2, h - 0.26, d / 2], [-w / 2, h - 0.26, d / 2], '#22303a');
  m.quad([-0.006, y + 0.002, d / 2], [0.006, y + 0.002, d / 2], [0.006, y + 0.002, -d / 2], [-0.006, y + 0.002, -d / 2], '#ffffff');
  const barras: [number, number][] = [[-0.56, 1], [-0.4, 2], [-0.24, 3], [-0.08, 4], [0.08, 4], [0.24, 3], [0.4, 2], [0.56, 1]];
  barras.forEach(([x, n], i) => {
    const time = [0, 0, 1, 0, 1, 0, 1, 1][i];
    m.miudo(x, h - 0.04, 0, [0, 1, 0], () => {
      m.mat('liso', 0, { brilho: 0.7 });
      m.cano([[x, h - 0.05, -d / 2 - 0.12], [x, h - 0.05, d / 2 + 0.12]], 0.008, '#c9ced2', 4);
      const s = time ? -1 : 1;
      m.cano([[x, h - 0.05, s * (d / 2 + 0.12)], [x, h - 0.05, s * (d / 2 + 0.24)]], 0.016, '#1d1d1f', 5);
      for (let k = 0; k < n; k++) {
        const z = ((k + 0.5) / n - 0.5) * (d - 0.14);
        m.bloco([0.022, 0.1, 0.03], [x, h - 0.145, z], time ? '#d8281f' : '#f4f2ea', { faces: 'ftdec', tapa: false });
        m.bloco([0.026, 0.03, 0.026], [x, h - 0.04, z], '#b0784e', { faces: 'ftdec', tapa: false });
      }
    });
  });
  m.tapa(-w / 2, h - 0.26, -d / 2, w / 2, h - 0.17, d / 2);
}

// ------------------------------------------------------------------ lan house e escritório

/** Computador de mesa de 2004: monitor de tubo, teclado e mouse em cima, o gabinete embaixo ou ao lado. */
export function computador(m: M, tela: number, h: number, gabinete: [x: number, y: number, z: number] | null = [0.36, 0, 0]): void {
  const bege = '#ddd8c8';
  m.em(0, h, 0, 0, () => {
    m.mat('liso', 0, { brilho: 0.2 });
    // pé, moldura da frente e a parte de trás que afina
    m.cilindro(0.12, 0.1, 0.03, [0, 0, -0.1], bege, { lados: 8, tapa: false });
    m.bloco([0.41, 0.37, 0.07], [0, 0.035, 0.02], bege, { faces: 'ftdecb', tapa: false });
    lados(m, 0.36, [[0.06, -0.3, -0.015], [0.32, -0.27, -0.015]], '#cfcaba');
    m.quad([0.13, 0.08, -0.31], [-0.13, 0.08, -0.31], [-0.13, 0.3, -0.29], [0.13, 0.3, -0.29], '#c4bfae');
    m.quad([-0.18, 0.36, -0.015], [0.18, 0.36, -0.015], [0.13, 0.3, -0.29], [-0.13, 0.3, -0.29], '#cfcaba');
    m.mat('liso', 0, { brilho: 0.6 });
    m.quad([-0.172, 0.082, 0.057], [0.172, 0.082, 0.057], [0.172, 0.348, 0.057], [-0.172, 0.348, 0.057], '#15171b');
    m.aceso(TELA_ACESA, () => {
      m.mat('telas', tela);
      m.quad([-0.16, 0.094, 0.06], [0.16, 0.094, 0.06], [0.16, 0.336, 0.06], [-0.16, 0.336, 0.06], '#ffffff');
      m.mat('liso');
      m.quad([0.14, 0.05, 0.057], [0.15, 0.05, 0.057], [0.15, 0.06, 0.057], [0.14, 0.06, 0.057], '#5aff6a');
    });
    // teclado, almofada e mouse
    m.mat('liso', 0, { brilho: 0.2 });
    m.bloco([0.42, 0.018, 0.15], [-0.03, 0, 0.24], bege, { faces: 'ftde', tapa: false });
    m.mat('paineis', PAINEL.teclado);
    m.quad([-0.23, 0.019, 0.305], [0.17, 0.019, 0.305], [0.17, 0.022, 0.175], [-0.23, 0.022, 0.175], '#ffffff');
    m.mat('borracha');
    m.bloco([0.18, 0.004, 0.2], [0.3, 0, 0.22], '#24406a', { faces: 'c', tapa: false });
    m.mat('liso', 0, { brilho: 0.4 });
    m.miudo(0.3, 0.03, 0.22, [0, 1, 0], () => m.fofo([0.055, 0.032, 0.1], [0.3, 0.004, 0.22], bege, { m: 2, quina: 3, tapa: false }));
  });
  if (!gabinete) return;
  const [x, y, z] = gabinete;
  m.mat('liso', 0, { brilho: 0.2 });
  m.bloco([0.19, 0.42, 0.42], [x, y, z], '#d6d1c0', { faces: 'tdec' });
  m.mat('paineis', PAINEL.gabinete);
  m.quad([x - 0.095, y, z + 0.21], [x + 0.095, y, z + 0.21], [x + 0.095, y + 0.42, z + 0.21], [x - 0.095, y + 0.42, z + 0.21], '#ffffff');
}

/** Bancada de lan house encostada na parede (fundo em -z), com `n` lugares separados por divisórias. */
export function bancadaDeLan(m: M, n: number, passo: number, telas: number[], cor: Cor): void {
  const w = n * passo;
  const d = 0.66;
  m.mat('compensado', 0, { gira: true });
  m.bloco([w, 0.03, d], [0, 0.72, 0], cor, { faces: 'ftdecb' });
  m.quad([-w / 2, 0.3, -d / 2 + 0.05], [w / 2, 0.3, -d / 2 + 0.05], [w / 2, 0.72, -d / 2 + 0.05], [-w / 2, 0.72, -d / 2 + 0.05], cor, 0.8);
  m.mat('compensado');
  for (let i = 0; i <= n; i++) {
    const x = -w / 2 + i * passo;
    m.bloco([0.025, 1.22, d - 0.06], [x, 0, -0.03], cor, { faces: 'ftdec' });
  }
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * passo;
    m.em(x - 0.05, 0, -0.02, 0, () => computador(m, telas[i % telas.length], 0.75, [0.34, 0.02, -0.06]));
    // fone de ouvido pendurado na divisória
    const xf = -w / 2 + i * passo + 0.03;
    m.mat('liso');
    m.miudo(xf, 1.0, 0.12, [1, 0, 0], () => {
      m.cano([[xf, 0.94, 0.05], [xf + 0.01, 1.04, 0.07], [xf + 0.01, 1.07, 0.12], [xf + 0.01, 1.04, 0.17], [xf, 0.94, 0.19]], 0.007, PRETO, 4);
      for (const z of [0.05, 0.19]) m.cilindro(0.03, 0.03, 0.05, [xf + 0.02, 0.9, z], PRETO, { lados: 6, tapa: false });
    });
  }
}

/** Cadeira giratória de escritório: estrela, pistão, assento e encosto de tecido. */
export function cadeiraGiratoria(m: M, cor: Cor, h = 0.46): void {
  m.mat('liso', 0, { brilho: 0.3 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const [x, z] = [Math.sin(a) * 0.27, Math.cos(a) * 0.27];
    m.cano([[0, 0.1, 0], [x, 0.065, z]], 0.018, PRETO, 4);
    m.cilindro(0.026, 0.026, 0.05, [x, 0, z], '#121316', { lados: 6, tapa: false });
  }
  m.cilindro(0.028, 0.028, h - 0.15, [0, 0.08, 0], '#3a3d44', { lados: 6, tampa: false, tapa: false });
  m.mat('tecido', 0, { brilho: 0.02 });
  m.fofo([0.46, 0.09, 0.44], [0, h - 0.07, 0], cor, { m: 3, tapa: false });
  m.em(0, h + 0.16, -0.21, 0, () => m.fofo([0.42, 0.42, 0.08], [0, 0, 0], cor, { m: 3, tapa: false }), -0.12);
  m.mat('liso');
  m.cano([[0, h - 0.05, -0.12], [0, h - 0.04, -0.26], [0, h + 0.24, -0.27]], 0.017, PRETO, 4);
  m.tapa(-0.2, h - 0.06, -0.2, 0.2, h, 0.2);
}

/** Ar-condicionado de parede, daqueles de janela, com a caixa saindo da parede (fundo em z = 0). */
export function arCondicionado(m: M): void {
  m.mat('liso', 0, { brilho: 0.2 });
  m.bloco([0.68, 0.44, 0.24], [0, 0, 0.12], '#e2ddcf', { faces: 'fdecb', tapa: false });
  m.mat('paineis', PAINEL.grade);
  m.quad([-0.3, 0.05, 0.243], [0.14, 0.05, 0.243], [0.14, 0.39, 0.243], [-0.3, 0.39, 0.243], '#ffffff');
  m.mat('liso', 0, { brilho: 0.4 });
  m.quad([0.17, 0.05, 0.243], [0.31, 0.05, 0.243], [0.31, 0.39, 0.243], [0.17, 0.39, 0.243], '#4a463e');
  for (const y of [0.13, 0.27]) m.em(0.24, y, 0.243, 0, () => m.cilindro(0.03, 0.026, 0.02, [0, 0, 0], '#d9d4c6', { lados: 8, tapa: false }), Math.PI / 2);
}

/** Balcão pequeno de recepção com tampo mais alto na frente. */
export function recepcao(m: M, w: number, cor: Cor, tampo: Cor): void {
  m.mat('compensado');
  m.bloco([w, 1.08, 0.05], [0, 0, 0.28], cor, { faces: 'ftde' });
  for (const s of [-1, 1]) m.bloco([0.05, 1.08, 0.55], [s * (w / 2 - 0.025), 0, 0], cor, { faces: 'ftde' });
  m.mat('compensado', 0, { gira: true });
  m.bloco([w - 0.1, 0.03, 0.5], [0, 0.74, 0], tampo, { faces: 'ftcb' });
  m.bloco([w + 0.06, 0.035, 0.28], [0, 1.08, 0.24], tampo, { faces: 'ftdecb' });
}

// ------------------------------------------------------------------ salão

/** Cadeira de cabeleireiro: base redonda cromada, pistão, assento e encosto estofados e apoio dos pés. */
export function cadeiraDeSalao(m: M, cor: Cor): void {
  m.mat('inox');
  m.torno([[0.29, 0], [0.29, 0.02], [0.2, 0.05], [0.05, 0.07]], [0, 0, 0], INOX, 14);
  m.cilindro(0.045, 0.045, 0.3, [0, 0.05, 0], INOX, { lados: 8, tampa: false, tapa: false });
  m.cano([[-0.17, 0.4, 0.2], [-0.17, 0.2, 0.42], [0.17, 0.2, 0.42], [0.17, 0.4, 0.2]], 0.014, INOX, 5);
  m.bloco([0.34, 0.015, 0.13], [0, 0.19, 0.42], '#3a3d44', { tapa: false, faces: 'ftdecb' });
  m.mat('liso', 0, { brilho: 0.45 });
  m.fofo([0.52, 0.13, 0.5], [0, 0.38, 0], cor, { m: 4 });
  m.em(0, 0.52, -0.22, 0, () => m.fofo([0.48, 0.5, 0.1], [0, 0, 0], cor, { m: 4, tapa: false }), -0.16);
  for (const s of [-1, 1]) {
    m.mat('inox');
    m.cano([[s * 0.28, 0.44, -0.16], [s * 0.29, 0.66, -0.14], [s * 0.29, 0.68, 0.16], [s * 0.28, 0.44, 0.18]], 0.013, INOX, 5);
    m.mat('liso', 0, { brilho: 0.45 });
    m.fofo([0.07, 0.04, 0.32], [s * 0.29, 0.68, 0.01], cor, { m: 2, tapa: false });
  }
}

/** Bancada de penteado na parede: espelho com lâmpadas, prateleira e os produtos (fundo em z = 0). */
export function penteadeira(m: M, w: number, cor: Cor): void {
  m.mat('compensado', 0, { gira: true });
  m.bloco([w, 0.035, 0.36], [0, 0.82, 0.18], cor, { faces: 'ftdecb' });
  m.bloco([w - 0.1, 0.16, 0.32], [0, 0.66, 0.17], cor, { faces: 'fdeb' });
  m.mat('inox');
  m.bloco([0.12, 0.015, 0.02], [0, 0.73, 0.335], INOX, { faces: 'fdecb', tapa: false });
  // espelho e a moldura
  const [ew, eh, y] = [w - 0.16, 1.05, 0.98];
  m.mat('madeira');
  m.bloco([ew + 0.12, eh + 0.12, 0.03], [0, y - 0.06, 0.015], '#f3ede4', { faces: 'fdecb', tapa: false });
  m.mat('quadros', QUADRO.espelho, { brilho: 0.6 });
  m.quad([-ew / 2, y, 0.033], [ew / 2, y, 0.033], [ew / 2, y + eh, 0.033], [-ew / 2, y + eh, 0.033], '#ffffff');
  m.aceso(LUMINARIA, () => {
    m.mat('liso');
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) m.torno([[0.022, 0], [0.03, 0.02], [0.02, 0.042], [0.002, 0.05]], [s * (ew / 2 + 0.03), y + 0.1 + i * 0.21, 0.045], '#fff3d8', 6);
  });
  // potes, escovas e o secador
  const cores = ['#e85a9a', '#7a3fb0', '#f2c62a', '#2fa8a0', '#f4f1ea', '#e0443a'];
  for (let i = 0; i < 6; i++) {
    const x = -w / 2 + 0.12 + i * 0.09;
    const h = 0.1 + ((i * 5) % 4) * 0.03;
    m.miudo(x, 0.9, 0.12, [0, 0.4, 1], () => {
      m.mat('liso', 0, { brilho: 0.5 });
      m.cilindro(0.026, 0.026, h, [x, 0.855, 0.1], cores[i], { lados: 7, tapa: false, tampa: false });
      m.cilindro(0.028, 0.02, 0.03, [x, 0.855 + h, 0.1], '#f4f1ea', { lados: 7, tapa: false });
    });
  }
  m.miudo(w / 2 - 0.2, 0.9, 0.2, [0, 1, 0.2], () => {
    const x = w / 2 - 0.22;
    m.mat('liso', 0, { brilho: 0.5 });
    m.cano([[x - 0.09, 0.9, 0.2], [x + 0.03, 0.9, 0.2]], 0.036, '#d0326a', 7);
    m.cano([[x - 0.15, 0.9, 0.2], [x - 0.09, 0.9, 0.2]], 0.024, PRETO, 6);
    m.cano([[x, 0.88, 0.2], [x + 0.03, 0.865, 0.3]], 0.016, '#d0326a', 5);
  });
}

/** Lavatório de salão: poltrona baixa com a cuba atrás da cabeça (a pessoa olha para +z). */
export function lavaCabelo(m: M, cor: Cor): void {
  m.mat('liso', 0, { brilho: 0.45 });
  m.fofo([0.56, 0.2, 0.62], [0, 0.24, 0.12], cor, { m: 4 });
  m.em(0, 0.4, -0.2, 0, () => m.fofo([0.54, 0.56, 0.14], [0, 0, 0], cor, { m: 4, tapa: false }), -0.35);
  for (const s of [-1, 1]) m.fofo([0.09, 0.4, 0.62], [s * 0.31, 0.12, 0.1], cor, { m: 3, tapa: false });
  m.mat('liso');
  m.bloco([0.5, 0.24, 0.5], [0, 0, 0.1], PRETO, { faces: 'ftde', tapa: false });
  // cuba preta com o pé e a torneira de chuveirinho
  m.mat('azulejo', 0, { brilho: 0.7 });
  m.bloco([0.3, 0.72, 0.24], [0, 0, -0.62], '#f1efe9', { faces: 'ftde' });
  m.mat('liso', 0, { brilho: 0.7 });
  m.torno([[0.12, 0.72], [0.24, 0.8], [0.27, 0.94], [0.25, 0.95], [0.2, 0.84], [0.02, 0.8]], [0, 0, -0.56], '#1d1f24', 14);
  m.mat('inox');
  m.cano([[0.1, 0.94, -0.78], [0.1, 1.06, -0.76], [0.04, 1.08, -0.66], [0.02, 1.03, -0.6]], 0.012, INOX, 5);
}

/** Secador de pé: capacete numa haste com rodinhas, em cima de quem está sentado em (0, 0). */
export function secadorDePe(m: M, cor: Cor): void {
  m.mat('inox');
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.78;
    m.cano([[0, 0.08, 0], [Math.sin(a) * 0.24, 0.03, Math.cos(a) * 0.24]], 0.014, INOX, 4);
  }
  m.cano([[0, 0.06, 0], [0, 1.45, 0], [0, 1.52, 0.1]], 0.016, INOX, 6);
  m.mat('liso', 0, { brilho: 0.6 });
  m.torno([[0.2, 0], [0.225, 0.06], [0.215, 0.18], [0.15, 0.28], [0.04, 0.32], [0.002, 0.325]], [0, 1.24, 0.27], cor, 14);
  m.torno([[0.002, 0.2], [0.14, 0.17], [0.19, 0.1], [0.198, 0.0]].reverse() as [number, number][], [0, 1.238, 0.27], '#3a3d44', 14, () => 0.6);
}

/** Mesinha de manicure com a luminária, a bacia e os esmaltes. */
export function mesaDeUnha(m: M, cor: Cor): void {
  m.mat('compensado', 0, { gira: true });
  m.bloco([0.8, 0.03, 0.42], [0, 0.7, 0], cor, { faces: 'ftdecb' });
  m.mat('inox');
  for (const x of [-0.36, 0.36]) for (const z of [-0.17, 0.17]) m.cano([[x, 0.7, z], [x, 0, z]], 0.012, INOX, 4);
  m.mat('tecido');
  m.miudo(0, 0.75, 0.05, [0, 1, 0], () => m.fofo([0.26, 0.06, 0.12], [0, 0.73, 0.1], '#ffffff', { m: 2, tapa: false }));
  const cores = ['#c2185b', '#e0443a', '#f28ab0', '#7a1f3a', '#ffffff', '#6a3fa0', '#e8821f', '#f2c9b0'];
  cores.forEach((c, i) => {
    const [x, z] = [-0.34 + (i % 4) * 0.045, -0.14 + Math.floor(i / 4) * 0.05];
    m.miudo(x, 0.76, z, [0, 0.6, 0.8], () => {
      m.mat('liso', 0, { brilho: 0.7 });
      m.cilindro(0.014, 0.014, 0.03, [x, 0.73, z], c, { lados: 6, tapa: false });
      m.cilindro(0.008, 0.006, 0.035, [x, 0.76, z], '#1d1d1f', { lados: 5, tapa: false });
    });
  });
}

/** Pilha de revistas com a de cima aberta na capa. */
export function revistas(m: M, n: number, semente = 0): void {
  for (let i = 0; i < n; i++) m.em(0, i * 0.008, 0, ((i * 37 + semente * 11) % 9) * 0.09 - 0.35, () => {
    m.mat('capas', (i * 7 + semente) % 48);
    m.miudo(0, 0.02, 0, [0, 1, 0], () => m.bloco([0.2, 0.007, 0.27], [0, 0, 0], '#ffffff', { faces: i === n - 1 ? 'fdec' : 'fde', tapa: false }));
  });
}

// ------------------------------------------------------------------ farmácia

/** Balança de farmácia, de coluna, com o mostrador redondo. */
export function balancaDeColuna(m: M): void {
  m.mat('liso', 0, { brilho: 0.5 });
  m.bloco([0.44, 0.09, 0.56], [0, 0, 0.06], '#1f7a3b', { faces: 'ftdec' });
  m.mat('borracha');
  m.bloco([0.34, 0.012, 0.34], [0, 0.09, 0.13], '#2a2c30', { faces: 'ftdec', tapa: false });
  m.mat('liso', 0, { brilho: 0.5 });
  m.bloco([0.14, 1.25, 0.1], [0, 0.09, -0.16], '#1f7a3b', { faces: 'ftde' });
  m.em(0, 1.52, -0.17, 0, () => {
    m.em(0, 0, 0, 0, () => m.cilindro(0.24, 0.24, 0.12, [0, 0, 0], '#1f7a3b', { lados: 18, tapa: false }), Math.PI / 2);
    m.mat('telas', TELA.relogio, { brilho: 0.6 });
    m.disco2(0.215, [0, 0, 0.124], '#ffffff', 18);
  });
}

/** Cruz verde acesa na parede (fundo em z = 0). */
export function cruz(m: M, r = 0.26): void {
  m.mat('liso');
  m.bloco([r * 2.3, r * 2.3, 0.03], [0, -r * 1.15, 0.015], '#f4f6f2', { faces: 'fdecb', tapa: false });
  m.aceso(VITRINE, () => {
    m.bloco([r * 0.66, r * 1.9, 0.03], [0, -r * 0.95, 0.045], '#2fd05a', { faces: 'fdecb', tapa: false });
    m.bloco([r * 1.9, r * 0.66, 0.031], [0, -r * 0.33, 0.045], '#2fd05a', { faces: 'fdecb', tapa: false });
  });
}

/** Bebedouro com garrafão. */
export function bebedouro(m: M): void {
  m.mat('liso', 0, { brilho: 0.3 });
  m.bloco([0.32, 0.92, 0.32], [0, 0, 0], '#eef0ee', {});
  m.quad([-0.12, 0.6, 0.162], [0.12, 0.6, 0.162], [0.12, 0.82, 0.162], [-0.12, 0.82, 0.162], '#5a6068');
  for (const [x, c] of [[-0.05, '#2a6ae0'], [0.05, '#e02a22']] as [number, string][]) m.bloco([0.03, 0.04, 0.05], [x, 0.74, 0.185], c, { faces: 'fdecb', tapa: false });
  m.mat('liso', 0, { brilho: 0.8 });
  m.torno([[0.05, 0], [0.06, 0.05], [0.135, 0.1], [0.14, 0.2], [0.13, 0.23], [0.14, 0.26], [0.14, 0.4], [0.1, 0.44], [0.002, 0.445]], [0, 0.92, 0], '#8cc4e8', 12);
}

/** Aparelho de medir pressão em cima da mesa. */
export function aparelhoDePressao(m: M): void {
  m.mat('liso', 0, { brilho: 0.4 });
  m.bloco([0.2, 0.05, 0.14], [0, 0, 0], '#d5dade', { tapa: false });
  m.mat('telas', TELA.relogio);
  m.em(0, 0.13, -0.02, 0, () => m.disco2(0.055, [0, 0, 0.022], '#ffffff', 12), -0.35);
  m.mat('tecido');
  m.miudo(0.24, 0.03, 0.02, [0, 1, 0], () => m.fofo([0.2, 0.06, 0.13], [0.24, 0, 0.02], '#24508a', { m: 2, tapa: false }));
  m.mat('liso');
  m.cano([[0.08, 0.04, 0.02], [0.12, 0.09, 0.06], [0.18, 0.04, 0.03]], 0.006, PRETO, 4);
}

// ------------------------------------------------------------------ restaurante e bar

/** Bufê de comida: cubas de inox cheias, vidro na frente e a lâmpada que esquenta. A pessoa se serve pelo lado +z. */
export function bufe(m: M, vidro: M, comidas: number[], cor: Cor): void {
  const p = 0.42;
  const w = comidas.length * p + 0.16;
  const [d, h] = [0.72, 0.88];
  m.mat('madeira');
  m.bloco([w, h - 0.06, d], [0, 0.06, 0], cor, { faces: 'ftde' });
  m.mat('liso');
  m.bloco([w - 0.1, 0.06, d - 0.1], [0, 0, 0], PRETO, { faces: 'ftde', tapa: false });
  m.mat('inox');
  // tampo com os buracos: a moldura em volta de cada cuba
  const [a, z0, z1] = [w / 2, -0.24, 0.2];
  m.quad([-a, h, d / 2], [a, h, d / 2], [a, h, z1], [-a, h, z1], INOX);
  m.quad([-a, h, z0], [a, h, z0], [a, h, -d / 2], [-a, h, -d / 2], INOX);
  for (let i = 0; i <= comidas.length; i++) {
    const x = -w / 2 + 0.08 + i * p;
    const e = i === 0 || i === comidas.length ? 0.08 : 0.03;
    m.quad([x - e, h, z1], [x + e, h, z1], [x + e, h, z0], [x - e, h, z0], INOX);
  }
  // corrimão da bandeja
  for (const z of [0.42, 0.52]) m.cano([[-a, h - 0.06, z], [a, h - 0.06, z]], 0.012, INOX, 5);
  for (const x of [-a + 0.05, 0, a - 0.05]) m.cano([[x, h - 0.1, d / 2], [x, h - 0.075, 0.53]], 0.01, INOX, 4);
  comidas.forEach((c, i) => {
    const x = -w / 2 + 0.08 + (i + 0.5) * p;
    const [q, zc, l] = [p / 2 - 0.03, (z0 + z1) / 2, (z1 - z0) / 2];
    // a comida, amontoada no meio da cuba
    m.mat('comida', c, { brilho: 0.22 });
    m.curva(4, 4, (s, t) => {
      const [u, v] = [2 * s - 1, 2 * t - 1];
      const y = h - 0.06 + 0.075 * (1 - u * u) * (1 - v * v) + 0.008 * Math.sin(u * 7 + i) * Math.cos(v * 6);
      return [[x + u * q, y, zc - v * l], [u * 0.3, 0.95, -v * 0.3]];
    }, q * 2, l * 2, '#ffffff');
    m.mat('inox');
    for (const s of [-1, 1]) {
      m.quad([x + s * q, h - 0.07, zc - s * l], [x + s * q, h - 0.07, zc + s * l], [x + s * q, h, zc + s * l], [x + s * q, h, zc - s * l], INOX, 0.7);
      m.quad([x + s * q, h - 0.07, zc - s * l], [x - s * q, h - 0.07, zc - s * l], [x - s * q, h, zc - s * l], [x + s * q, h, zc - s * l], INOX, 0.7);
    }
    // colher
    m.miudo(x, h, z1, [0, 1, 0], () => m.cano([[x + 0.05, h + 0.012, zc], [x + 0.09, h + 0.05, z1 + 0.04]], 0.008, INOX, 4));
  });
  // proteção de vidro e a lâmpada amarela
  for (const x of [-a + 0.04, a - 0.04]) m.cano([[x, h, -d / 2 + 0.05], [x, h + 0.5, -d / 2 + 0.05], [x, h + 0.52, 0]], 0.012, INOX, 5);
  m.bloco([w - 0.04, 0.035, 0.34], [0, h + 0.51, -0.14], INOX, { faces: 'ftdec', tapa: false });
  m.aceso(VITRINE, () => {
    m.mat('liso');
    m.bloco([w - 0.1, 0.01, 0.28], [0, h + 0.499, -0.14], '#ffd9a0', { faces: 'b', tapa: false });
  });
  vidro.mat('liso', 0, { brilho: 0.9 });
  vidro.quad([-a + 0.04, h + 0.2, 0.24], [a - 0.04, h + 0.2, 0.24], [a - 0.04, h + 0.51, 0.03], [-a + 0.04, h + 0.51, 0.03], '#dcecf0');
}

/** Pilha de pratos. */
export function pilhaDePratos(m: M, x: number, y: number, z: number, n: number): void {
  m.mat('azulejo', 0, { brilho: 0.6 });
  m.miudo(x, y + n * 0.012, z, [0, 0.7, 0.7], () => {
    m.torno([[0.08, 0], [0.12, 0.012], [0.122, n * 0.012], [0.09, n * 0.012 - 0.008], [0.002, n * 0.012 - 0.01]], [x, y, z], '#f6f4ee', 14);
  });
}

/** Porta-guardanapo, saleiro, paliteiro e a pimenta, juntos no meio da mesa. */
export function temperos(m: M, y: number): void {
  m.miudo(0, y + 0.06, 0, [0, 0.8, 0.6], () => {
    m.mat('inox');
    m.bloco([0.12, 0.09, 0.05], [0, y, 0], INOX, { faces: 'ftde', tapa: false });
    m.mat('liso');
    m.bloco([0.1, 0.1, 0.034], [0, y + 0.004, 0], '#fdfcf6', { faces: 'c', tapa: false });
    m.mat('liso', 0, { brilho: 0.6 });
    m.cilindro(0.02, 0.018, 0.06, [0.1, y, 0.01], '#f4f6f6', { lados: 6, tapa: false, corTampa: '#9aa0a4' });
    m.cilindro(0.018, 0.018, 0.05, [-0.1, y, 0.02], '#e8c23a', { lados: 6, tapa: false, corTampa: '#d9b45a' });
    m.torno([[0.022, 0], [0.022, 0.08], [0.008, 0.11], [0.009, 0.135]], [-0.1, y, -0.05], '#c22a1a', 7);
  });
}

/** Suqueira de dois tanques: o suco vai em `vidro` por fora e a cor do suco por dentro. */
export function suqueira(m: M, vidro: M, cores: Cor[]): void {
  const w = cores.length * 0.22;
  m.mat('inox');
  m.bloco([w, 0.24, 0.36], [0, 0, 0], INOX, { tapa: false });
  cores.forEach((c, i) => {
    const x = -w / 2 + 0.11 + i * 0.22;
    m.mat('liso', 0, { brilho: 0.7 });
    m.bloco([0.17, 0.24, 0.27], [x, 0.25, 0], c, { tapa: false });
    m.mat('liso');
    m.bloco([0.19, 0.03, 0.3], [x, 0.58, 0], '#f4f6f6', { faces: 'ftdec', tapa: false });
    m.bloco([0.03, 0.06, 0.05], [x, 0.18, 0.2], PRETO, { faces: 'fdecb', tapa: false });
    vidro.mat('liso', 0, { brilho: 0.9 });
    vidro.bloco([0.19, 0.33, 0.3], [x, 0.25, 0], '#e8f4f6', { faces: 'fde', tapa: false });
  });
}

/** Churrasqueira de espetinho: caixa de ferro com a brasa e os espetos. */
export function churrasqueira(m: M): void {
  m.mat('liso', 0, { brilho: 0.1 });
  for (const x of [-0.42, 0.42]) for (const z of [-0.16, 0.16]) m.cano([[x, 0.72, z], [x * 1.05, 0, z * 1.15]], 0.016, '#2a2624', 4);
  m.bloco([0.96, 0.18, 0.4], [0, 0.7, 0], '#3a3230', { faces: 'ftdeb' });
  m.quad([-0.46, 0.82, 0.18], [0.46, 0.82, 0.18], [0.46, 0.82, -0.18], [-0.46, 0.82, -0.18], '#2a1a14');
  m.aceso(VITRINE, () => {
    for (let i = 0; i < 16; i++) {
      const [x, z] = [-0.42 + ((i * 7) % 16) * 0.055, -0.13 + ((i * 5) % 4) * 0.08];
      m.miudo(x, 0.84, z, [0, 1, 0], () => m.bloco([0.05, 0.02, 0.04], [x, 0.822, z], i % 3 ? '#ff5a1a' : '#8a2a10', { faces: 'c', tapa: false }));
    }
  });
  for (let i = 0; i < 7; i++) {
    const x = -0.36 + i * 0.12;
    m.miudo(x, 0.92, 0, [0, 1, 0], () => {
      m.mat('madeira');
      m.cano([[x, 0.9, -0.2], [x, 0.9, 0.32]], 0.004, '#e2c690', 3);
      m.mat('comida', i % 3 ? COMIDA.carne : COMIDA.frango, { brilho: 0.25 });
      m.fofo([0.04, 0.035, 0.26], [x, 0.885, 0], '#ffffff', { m: 2, quina: 4, tapa: false });
    });
  }
}

/** Dominó no meio da partida: as pedras na mesa e a mão de cada um em pé. */
export function domino(m: M, y: number): void {
  const pedra = (x: number, z: number, ry: number, k: number, emPe = false) => m.em(x, y, z, ry, () => {
    m.miudo(0, 0.02, 0, [0, 1, 0], () => {
      m.mat('liso', 0, { brilho: 0.5 });
      if (emPe) {
        m.bloco([0.026, 0.05, 0.009], [0, 0, 0], '#f6f2e4', { tapa: false });
        return;
      }
      m.bloco([0.026, 0.009, 0.05], [0, 0, 0], '#f6f2e4', { tapa: false });
      m.bloco([0.024, 0.0005, 0.002], [0, 0.0092, 0], '#1d1d1f', { faces: 'c', tapa: false });
      for (let i = 0; i < 1 + (k % 4); i++) m.bloco([0.005, 0.0005, 0.005], [-0.006 + (i % 2) * 0.012, 0.0094, -0.018 + Math.floor(i / 2) * 0.01 + (k % 2) * 0.03], '#1d1d1f', { faces: 'c', tapa: false });
    });
  });
  for (let i = 0; i < 6; i++) pedra(-0.12 + i * 0.052, 0.01 + (i > 3 ? 0.02 * (i - 3) : 0), Math.PI / 2, i);
  for (let i = 0; i < 3; i++) pedra(0.17, 0.09 + i * 0.053, 0, i + 2);
  for (const [cx, cz, a] of [[0, -0.27, 0], [0, 0.29, Math.PI], [-0.28, 0, Math.PI / 2]]) for (let i = 0; i < 4; i++) {
    const t = -0.045 + i * 0.03;
    pedra(cx + Math.cos(a) * t, cz - Math.sin(a) * t, a, i, true);
  }
}

// ------------------------------------------------------------------ locadora

/** Estante de fitas encostada na parede (fundo em -z): as capas de frente, um pouco inclinadas. */
export function estanteDeFitas(m: M, w: number, h: number, semente: number, cor: Cor, larga = 0.135): void {
  const d = 0.3;
  m.mat('compensado');
  for (const s of [-1, 1]) m.bloco([0.03, h, d], [s * (w / 2 - 0.015), 0, 0], cor);
  m.quad([-w / 2, 0, -d / 2 + 0.02], [w / 2, 0, -d / 2 + 0.02], [w / 2, h, -d / 2 + 0.02], [-w / 2, h, -d / 2 + 0.02], cor, 0.8);
  m.mat('compensado', 0, { gira: true });
  m.bloco([w, 0.03, d], [0, h, 0], cor, { faces: 'ftdec', tapa: false });
  const filas = Math.floor((h - 0.2) / 0.29);
  const n = Math.floor((w - 0.1) / larga);
  for (let f = 0; f < filas; f++) {
    const y = 0.18 + f * 0.29;
    m.mat('compensado', 0, { gira: true });
    m.bloco([w - 0.06, 0.02, d - 0.03], [0, y, 0], cor, { faces: 'fcb', tapa: false });
    m.bloco([w - 0.06, 0.035, 0.01], [0, y, d / 2 - 0.01], '#f2c62a', { faces: 'fc', tapa: false });
    m.em(0, y + 0.022, 0.04, 0, () => {
      for (let i = 0; i < n; i++) {
        const k = (semente * 17 + f * 23 + Math.floor(i / 1.4) * 5) % 48;
        if ((semente * 5 + f * 3 + i * 7) % 19 === 0) continue;
        capa(m, k, -w / 2 + 0.05 + larga * (i + 0.5), 0, 0, larga * 0.92, 0.215);
      }
    }, -0.16);
  }
  m.tapa(-w / 2, 0.05, -d / 2, w / 2, h, 0);
}

/** Gôndola de dois lados, no meio da loja, com a placa em cima (a placa entra por fora). */
export function gondola(m: M, w: number, h: number, faz: (lado: number) => void): void {
  for (const l of [0, 1]) m.em(0, 0, 0, l * Math.PI, () => m.em(0, 0, 0.16, 0, () => faz(l)));
  m.mat('liso');
  m.bloco([w - 0.1, 0.05, 0.5], [0, 0, 0], PRETO, { faces: 'ftde', tapa: false });
  m.tapa(-w / 2, 0.02, -0.1, w / 2, h, 0.1);
}

/** Vídeo ou DVD em cima do balcão, com o relógio aceso. */
export function videocassete(m: M): void {
  m.mat('liso', 0, { brilho: 0.35 });
  m.bloco([0.4, 0.085, 0.27], [0, 0.008, 0], PRETO, { tapa: false });
  m.quad([-0.17, 0.05, 0.137], [0.0, 0.05, 0.137], [0.0, 0.078, 0.137], [-0.17, 0.078, 0.137], '#0c0d10');
  m.aceso(TELA_ACESA, () => m.quad([0.05, 0.05, 0.137], [0.12, 0.05, 0.137], [0.12, 0.07, 0.137], [0.05, 0.07, 0.137], '#2fd0a0'));
}

/** Suporte de ferro na parede, para a TV no alto (fundo em z = 0; a prateleira fica em y = 0). */
export function suporteDeTv(m: M): void {
  m.mat('liso', 0, { brilho: 0.3 });
  m.bloco([0.62, 0.02, 0.46], [0, -0.02, 0.26], PRETO, { faces: 'ftdecb', tapa: false });
  for (const s of [-1, 1]) m.cano([[s * 0.24, -0.02, 0.46], [s * 0.24, -0.32, 0.02]], 0.014, PRETO, 4);
  m.bloco([0.56, 0.05, 0.02], [0, -0.33, 0.01], PRETO, { faces: 'fdecb', tapa: false });
}

/** TV de tubo ligada (a da loja fica sempre no mesmo canal). */
export function tvLigada(m: M, tela: number): void {
  tvDeTubo(m);
  m.aceso(TELA_ACESA, () => {
    m.mat('telas', tela);
    m.quad([-0.305, 0.11, 0.227], [0.225, 0.11, 0.227], [0.225, 0.51, 0.227], [-0.305, 0.51, 0.227], '#ffffff');
  });
}

/** Tubo de neon na parede: uma linha reta com a cor dada. */
export function neon(m: M, a: V3, b: V3, cor: Cor): void {
  m.aceso(VITRINE, () => {
    m.mat('liso');
    m.cano([a, b], 0.018, cor, 5);
  });
}
