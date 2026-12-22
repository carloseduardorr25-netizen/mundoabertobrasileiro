import type { V3 } from '../city/malha';
import { COMIDA, PAINEL, TELA } from './figuras';
import { LUMINARIA, type Cor, type Molde } from './molde';
import { sorteio } from './texturas';

/** Peças de padaria e de cozinha: pães, bolos, forno, máquina de café, pia, fogão, panelas. */

type M = Molde;
const ACO = '#dfe3e6';

/** Pão francês (com a pestana em cima). */
export function paoFrances(m: M, x: number, y: number, z: number, ry: number, k = 1, tom: Cor = '#ffffff'): void {
  m.miudo(x, y + 0.03, z, [0, 1, 0.2], () => {
    m.em(x, y, z, ry, () => {
      m.mat('comida', COMIDA.pao, { brilho: 0.1 });
      m.fofo([0.15 * k, 0.062 * k, 0.07 * k], [0, 0, 0], tom, { m: 3, quina: 2.6, tapa: false });
    });
  });
}

/** Cesto de vime ou de madeira cheio de pão, um pouco inclinado para a frente. */
export function cestoDePaes(m: M, w: number, d: number, n: number, semente = 3): void {
  m.mat('palha');
  m.bloco([w, 0.012, d], [0, 0.01, 0], '#d2a868', { faces: 'c', tapa: false });
  for (const [bx, bz, bw, bd] of [[0, d / 2, w, 0.02], [0, -d / 2, w, 0.02], [w / 2, 0, 0.02, d], [-w / 2, 0, 0.02, d]]) m.bloco([bw, 0.13, bd], [bx, 0, bz], '#d8b070', { faces: 'ftdec', tapa: false });
  const r = sorteio(semente);
  for (let i = 0; i < n; i++) {
    const camada = i < n * 0.65 ? 0 : 1;
    paoFrances(m, (r() - 0.5) * (w - 0.17 - camada * 0.1), 0.04 + camada * 0.05, (r() - 0.5) * (d - 0.12 - camada * 0.08), (r() - 0.5) * 1.4, 0.95 + r() * 0.15, r() < 0.3 ? '#f2ddc0' : '#ffffff');
  }
}

/** Bolo inteiro ou com uma fatia a menos, no prato de pé. */
export function bolo(m: M, x: number, y: number, z: number, r: number, h: number, massa: number, cobertura: Cor = '#ffffff'): void {
  m.mat('azulejo', 0, { brilho: 0.6 });
  m.torno([[r * 0.55, 0], [r * 0.2, 0.02], [r * 0.2, 0.045], [r * 1.18, 0.055], [r * 1.18, 0.062]], [x, y, z], '#f6f4ee', 14);
  m.disco(r * 1.17, [x, y + 0.06, z], '#ffffff', 14);
  m.mat('comida', massa, { brilho: 0.15 });
  m.torno([[r, 0.06], [r * 1.01, 0.06 + h * 0.8], [r * 0.94, 0.06 + h]], [x, y, z], cobertura, 14);
  m.disco(r * 0.95, [x, y + 0.06 + h, z], cobertura, 14);
}

/** Travessa de inox com o que tiver em cima. */
export function bandeja(m: M, w: number, d: number): void {
  m.mat('inox');
  m.bloco([w, 0.008, d], [0, 0, 0], ACO, { faces: 'ftdec', tapa: false });
  for (const s of [-1, 1]) {
    m.bloco([w, 0.022, 0.008], [0, 0, (s * d) / 2], ACO, { faces: 'ftc', tapa: false });
    m.bloco([0.008, 0.022, d], [(s * w) / 2, 0, 0], ACO, { faces: 'dec', tapa: false });
  }
}

/** Pão doce de coco. */
export function paoDoce(m: M, x: number, y: number, z: number, ry = 0): void {
  m.miudo(x, y + 0.04, z, [0, 1, 0.2], () => m.em(x, y, z, ry, () => {
    m.mat('comida', COMIDA.paoDoce, { brilho: 0.25 });
    m.fofo([0.14, 0.06, 0.1], [0, 0, 0], '#ffffff', { m: 3, quina: 2.6, tapa: false });
  }));
}

/** Forno de lastro de padaria: chapa, vidro, puxadores, termostato e chaminé até o teto. */
export function fornoDePadaria(m: M, w: number, d: number, h: number, teto: number): void {
  m.mat('liso');
  m.bloco([w - 0.1, 0.18, d - 0.1], [0, 0, 0], '#2a2a2c', { faces: 'fde', tapa: false });
  m.mat('inox');
  m.bloco([w, h - 0.18, d], [0, 0.18, 0], '#c9ced2');
  const z = d / 2;
  for (const y of [0.32, 0.92]) {
    m.mat('liso');
    m.bloco([w - 0.3, 0.52, 0.03], [-0.08, y, z + 0.015], '#6e7478', { faces: 'fdecb', tapa: false });
    m.mat('telas', TELA.apagada);
    m.quad([-w / 2 + 0.2, y + 0.1, z + 0.034], [w / 2 - 0.36, y + 0.1, z + 0.034], [w / 2 - 0.36, y + 0.42, z + 0.034], [-w / 2 + 0.2, y + 0.42, z + 0.034], '#c9b8a8');
    m.mat('inox');
    m.cano([[-w / 2 + 0.2, y + 0.47, z + 0.03], [-w / 2 + 0.2, y + 0.47, z + 0.08], [w / 2 - 0.36, y + 0.47, z + 0.08], [w / 2 - 0.36, y + 0.47, z + 0.03]], 0.012, ACO, 5);
  }
  m.mat('liso', 0, { brilho: 0.4 });
  for (let i = 0; i < 4; i++) m.em(w / 2 - 0.13, 0.5 + i * 0.24, z, 0, () => m.cilindro(0.032, 0.028, 0.025, [0, 0, 0], i === 3 ? '#c8281f' : '#1d1d20', { lados: 10, tapa: false }), Math.PI / 2);
  m.mat('inox');
  m.cilindro(0.13, 0.13, teto - h, [-w * 0.2, h, -d * 0.2], '#aeb4b8', { lados: 12, tampa: false });
}

/** Carrinho de assadeiras com pão assado. */
export function carrinhoDeAssadeiras(m: M, w: number, d: number, h: number, n: number): void {
  m.mat('inox');
  for (const x of [-1, 1]) for (const z of [-1, 1]) m.bloco([0.025, h, 0.025], [(x * w) / 2, 0.06, (z * d) / 2], '#b9bfc3', { faces: 'ftde', tapa: false });
  for (let i = 0; i < n; i++) {
    const y = 0.16 + (i * (h - 0.2)) / n;
    m.em(0, y, 0, 0, () => {
      bandeja(m, w - 0.03, d);
      if (i % 3 !== 1) for (let k = 0; k < 6; k++) paoFrances(m, -w / 2 + 0.11 + (k % 3) * ((w - 0.18) / 2), 0.012, -d * 0.24 + Math.floor(k / 3) * d * 0.46, Math.PI / 2, 0.95);
    });
  }
  m.tapa(-w / 2, 0.12, -d / 2, w / 2, h, d / 2);
}

/** Máquina de café de balcão: corpo de inox, caldeira, bicos e o visor. */
export function maquinaDeCafe(m: M, cor: Cor): void {
  m.mat('liso', 0, { brilho: 0.55 });
  m.bloco([0.48, 0.1, 0.4], [0, 0, 0], '#2a2c30');
  m.bloco([0.44, 0.38, 0.22], [0, 0.1, -0.08], cor);
  m.mat('inox');
  m.bloco([0.48, 0.16, 0.38], [0, 0.44, -0.01], ACO, { faces: 'ftdecb' });
  m.bloco([0.42, 0.012, 0.16], [0, 0.1, 0.11], '#8f9598', { faces: 'fc', tapa: false });
  for (const x of [-0.12, 0.12]) {
    m.cilindro(0.026, 0.02, 0.07, [x, 0.37, 0.11], '#c9ced2', { lados: 8, tapa: false, fundo: true });
    m.cano([[x, 0.4, 0.12], [x, 0.385, 0.24]], 0.014, '#1d1d1f', 5);
  }
  m.cano([[0.21, 0.46, 0.14], [0.24, 0.38, 0.18], [0.24, 0.24, 0.2]], 0.008, '#c9ced2', 5);
  m.mat('liso');
  m.cilindro(0.03, 0.03, 0.02, [-0.18, 0.6, 0.05], '#c8281f', { lados: 8, tapa: false });
  for (let i = 0; i < 8; i++) {
    const [x, z] = [-0.16 + (i % 4) * 0.105, -0.1 + Math.floor(i / 4) * 0.11];
    m.miudo(x, 0.62, z, [0, 1, 0.4], () => {
      m.mat('azulejo', 0, { brilho: 0.6 });
      m.cilindro(0.028, 0.036, 0.055, [x, 0.6, z], '#f7f6f0', { lados: 8, tampa: false, tapa: false });
      m.disco(0.034, [x, 0.65, z], '#d8d4c8', 8);
    });
  }
}

/** Cuba de inox embutida com torneira. */
export function cuba(m: M, w: number, d: number, comTorneira = true): void {
  m.mat('inox');
  const f = 0.13;
  const [x, z] = [w / 2, d / 2];
  const t: V3[] = [[-x, 0.004, z], [x, 0.004, z], [x, 0.004, -z], [-x, 0.004, -z]];
  const b: V3[] = t.map(([a, , c]) => [a * 0.86, -f, c * 0.86]);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    m.quad(b[j], b[i], t[i], t[j], '#b9c0c4', 0.9);
  }
  m.quad(b[0], b[1], b[2], b[3], '#9ea6aa', 0.8);
  // aba em volta, por cima da bancada
  for (const [a0, a1, c0, c1] of [[-x - 0.03, x + 0.03, z, z + 0.03], [-x - 0.03, x + 0.03, -z - 0.03, -z], [-x - 0.03, -x, -z, z], [x, x + 0.03, -z, z]]) m.quad([a0, 0.006, c1], [a1, 0.006, c1], [a1, 0.006, c0], [a0, 0.006, c0], ACO);
  if (comTorneira) torneira(m, 0, 0, -z - 0.03);
}

export function torneira(m: M, x: number, y: number, z: number, cor: Cor = ACO, vai = 0.14): void {
  m.mat('inox');
  m.cano([[x, y, z], [x, y + 0.2, z], [x, y + 0.25, z + 0.03], [x, y + 0.255, z + vai - 0.05], [x, y + 0.22, z + vai]], 0.012, cor, 6);
  m.cilindro(0.02, 0.02, 0.03, [x, y, z], cor, { lados: 8, tapa: false });
  m.cano([[x - 0.035, y + 0.1, z], [x + 0.035, y + 0.1, z]], 0.007, cor, 4);
}

/** Relógio de ponto com as fichas do lado. */
export function relogioDePonto(m: M): void {
  m.mat('liso', 0, { brilho: 0.3 });
  m.bloco([0.3, 0.4, 0.12], [0, -0.2, 0.06], '#c7c2b4', { faces: 'ftdecb', tapa: false });
  m.mat('telas', TELA.relogio);
  m.disco2(0.1, [0, 0.07, 0.124], '#ffffff', 16);
  m.mat('liso');
  m.bloco([0.2, 0.02, 0.01], [0, -0.1, 0.12], '#1d1d1f', { faces: 'f', tapa: false });
  m.bloco([0.2, 0.42, 0.05], [0.32, -0.22, 0.025], '#7a5030', { faces: 'fdecb', tapa: false });
  for (let i = 0; i < 6; i++) m.quad([0.24, -0.18 + i * 0.062, 0.053], [0.4, -0.18 + i * 0.062, 0.053], [0.4, -0.135 + i * 0.062, 0.053], [0.24, -0.135 + i * 0.062, 0.053], i % 2 ? '#f6f1de' : '#e9dfbe');
}

/** Panela de alumínio com alça e, se quiser, a tampa. */
export function panela(m: M, x: number, y: number, z: number, r: number, h: number, cor: Cor = '#cfd4d8', tampa = true): void {
  m.mat('inox');
  m.torno([[r * 0.92, 0], [r, h * 0.12], [r, h], [r * 1.05, h]], [x, y, z], cor, 12);
  if (tampa) {
    m.torno([[r * 1.03, 0], [r * 0.6, h * 0.16], [0.001, h * 0.2]], [x, y + h, z], cor, 12);
    m.mat('liso');
    m.cilindro(0.016, 0.022, 0.022, [x, y + h * 1.2, z], '#1d1d1f', { lados: 6, tapa: false });
  } else m.disco(r * 0.97, [x, y + h * 0.8, z], '#8f969a', 12);
  m.mat('liso');
  for (const s of [-1, 1]) m.cano([[x + s * r, y + h * 0.75, z - 0.03], [x + s * (r + 0.035), y + h * 0.78, z - 0.03], [x + s * (r + 0.035), y + h * 0.78, z + 0.03], [x + s * r, y + h * 0.75, z + 0.03]], 0.006, '#2a2a2c', 4);
}

/** Mesa redonda de tampo de pedra e pé de ferro, com porta-guardanapo e açucareiro. Tampo a 0,75 m. */
export function mesaRedonda(m: M, r: number, tampo: Cor, enfeite = true): void {
  m.mat('granito');
  m.cilindro(r, r, 0.03, [0, 0.72, 0], tampo, { lados: 20, fundo: true });
  m.tapa(-r * 0.75, 0.72, -r * 0.75, r * 0.75, 0.75, r * 0.75);
  m.mat('liso', 0, { brilho: 0.45 });
  m.torno([[0.22, 0], [0.21, 0.02], [0.06, 0.06], [0.032, 0.12], [0.032, 0.66], [0.12, 0.72]], [0, 0, 0], '#2b2d31', 12);
  if (!enfeite) return;
  m.mat('inox');
  m.bloco([0.1, 0.09, 0.035], [0.02, 0.75, -0.1], '#c9ced2', { tapa: false });
  m.mat('liso');
  m.bloco([0.09, 0.02, 0.028], [0.02, 0.835, -0.1], '#ffffff', { faces: 'ftdec', tapa: false });
  m.miudo(-0.1, 0.8, -0.06, [0, 0.6, 0.8], () => {
    m.mat('liso', 0, { brilho: 0.7 });
    m.cilindro(0.028, 0.028, 0.08, [-0.1, 0.75, -0.06], '#f4f2ec', { lados: 8, tapa: false });
    m.mat('inox');
    m.torno([[0.029, 0], [0.012, 0.025]], [-0.1, 0.83, -0.06], ACO, 8);
  });
}

/** Coifa sobre o fogão, com o duto. */
export function coifa(m: M, w: number, d: number, teto: number): void {
  m.mat('inox');
  const [x, z] = [w / 2, d / 2];
  const h = 0.4;
  const e = 0.16;
  m.quad([-x, 0, z], [x, 0, z], [e, h, -z + 0.34], [-e, h, -z + 0.34], ACO);
  m.quad([x, 0, z], [x, 0, -z], [e, h, -z], [e, h, -z + 0.34], ACO, 0.92);
  m.quad([-x, 0, -z], [-x, 0, z], [-e, h, -z + 0.34], [-e, h, -z], ACO, 0.92);
  m.bloco([w, 0.05, d], [0, -0.05, 0], ACO, { faces: 'fdeb' });
  m.bloco([e * 2, teto - h, 0.34], [0, h, -z + 0.17], '#c4cace', { faces: 'fde', tapa: false });
  m.aceso(LUMINARIA, () => {
    m.mat('liso');
    m.quad([-0.12, -0.052, -0.05], [0.12, -0.052, -0.05], [0.12, -0.052, 0.05], [-0.12, -0.052, 0.05], '#fff2d0');
  });
}

export { COMIDA, PAINEL };
