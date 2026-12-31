import type { V3 } from '../city/malha';
import { COMIDA, PAINEL, PANO, QUADRO, TELA } from './figuras';
import { LUMINARIA, type Cor, type Molde } from './molde';

/** Peças da casa: sala, quarto, cozinha e banheiro. No chão, com o meio na origem e a frente para +z. */

type M = Molde;
const ACO = '#dfe3e6';
const LOUCA = '#f7f6f1';

// ------------------------------------------------------------------ sala

/** Sofá de três lugares com capa, almofadas e um pano de crochê no encosto. */
export function sofa(m: M, w: number, d: number, [c1, c2, c3]: [Cor, Cor, Cor] = ['#7a4b36', '#8f5a42', '#85523b'], enfeite = true): void {
  const z = d / 2;
  m.mat('liso');
  for (const x of [-1, 1]) for (const s of [-1, 1]) m.bloco([0.05, 0.08, 0.05], [x * (w / 2 - 0.12), 0, s * (z - 0.1)], '#3a2618', { faces: 'ftde', tapa: false });
  m.mat('tecido', 0, { brilho: 0.05 });
  m.bloco([w - 0.04, 0.26, d - 0.06], [0, 0.07, 0], c1, { faces: 'fdec' });
  const n = 3;
  const lw = (w - 0.4) / n;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.2 + lw * (i + 0.5);
    m.fofo([lw - 0.012, 0.17, d - 0.24], [x, 0.31, 0.1], c2, { m: 4, quina: 5 });
    m.em(x, 0.44, -z + 0.2, 0, () => m.fofo([lw - 0.014, 0.44, 0.2], [0, 0, 0], c3, { m: 4, quina: 4 }), -0.16);
  }
  for (const s of [-1, 1]) m.fofo([0.23, 0.36, d - 0.02], [s * (w / 2 - 0.115), 0.27, 0], c3, { m: 4, quina: 3.6 });
  m.bloco([w - 0.1, 0.72, 0.1], [0, 0.07, -z + 0.06], c1, { faces: 'tdec' });
  if (!enfeite) return;
  // paninho de crochê no encosto e uma almofada de retalho
  m.mat('panos', PANO.croche, { brilho: 0 });
  m.quad([-0.34, 0.63, -z + 0.322], [0.34, 0.63, -z + 0.322], [0.34, 0.885, -z + 0.245], [-0.34, 0.885, -z + 0.245], '#ffffff');
  m.quad([-0.34, 0.885, -z + 0.245], [0.34, 0.885, -z + 0.245], [0.34, 0.875, -z + 0.06], [-0.34, 0.875, -z + 0.06], '#ffffff');
  m.mat('panos', PANO.colcha, { brilho: 0 });
  m.em(w / 2 - 0.42, 0.5, 0.02, -0.5, () => m.fofo([0.38, 0.36, 0.13], [0, 0, 0], '#ffffff', { m: 4, quina: 3, tapa: false }), -0.35);
}

/** Estante baixa de TV, com videocassete, fitas e porta. */
export function rackDeTv(m: M, w: number, d: number, h: number, cor: Cor): void {
  m.mat('compensado', 0, { gira: true });
  m.bloco([w, 0.03, d], [0, h - 0.03, 0], cor, { faces: 'ftdecb' });
  m.bloco([w - 0.04, 0.025, d - 0.02], [0, 0.06, 0], cor, { faces: 'fc' });
  m.bloco([w * 0.62, 0.02, d - 0.03], [-w * 0.18, h * 0.52, 0], cor, { faces: 'fcb' });
  m.mat('compensado');
  for (const x of [-w / 2 + 0.0125, w * 0.13, w / 2 - 0.0125]) m.bloco([0.025, h - 0.03, d], [x, 0, 0], cor, { faces: 'ftde' });
  m.quad([-w / 2, 0, -d / 2 + 0.01], [w / 2, 0, -d / 2 + 0.01], [w / 2, h, -d / 2 + 0.01], [-w / 2, h, -d / 2 + 0.01], '#4a3020', 0.8);
  // porta com puxador
  m.bloco([w * 0.35, h - 0.1, 0.018], [w * 0.31, 0.07, d / 2 - 0.004], cor, { faces: 'fdec', tapa: false });
  m.mat('inox');
  m.cilindro(0.012, 0.012, 0.05, [w * 0.17, h * 0.5, d / 2 + 0.012], ACO, { lados: 5, tapa: false });
  // videocassete com o relógio piscando
  m.mat('liso', 0, { brilho: 0.4 });
  m.bloco([0.4, 0.085, 0.3], [-w * 0.18, h * 0.52 + 0.02, 0.03], '#26282c', { faces: 'fdec' });
  m.bloco([0.17, 0.03, 0.004], [-w * 0.18 - 0.08, h * 0.52 + 0.055, 0.183], '#0c0d0f', { faces: 'f', tapa: false });
  m.aceso(2, () => {
    m.mat('telas', TELA.visor);
    m.quad([-w * 0.18 + 0.05, h * 0.52 + 0.05, 0.182], [-w * 0.18 + 0.13, h * 0.52 + 0.05, 0.182], [-w * 0.18 + 0.13, h * 0.52 + 0.08, 0.182], [-w * 0.18 + 0.05, h * 0.52 + 0.08, 0.182], '#ffffff');
  });
  m.soPerto(() => {
    for (let i = 0; i < 9; i++) {
      const x = -w / 2 + 0.07 + i * 0.03;
      m.miudo(x, 0.2, 0.15, [0, 0.2, 1], () => {
        m.mat('capas', (i * 7) % 48);
        m.bloco([0.026, 0.19, 0.11], [x, 0.085, 0.06], '#ffffff', { faces: 'fce', tapa: false });
      });
    }
  });
}

/** TV de tubo de 20 polegadas, com antena e palha de aço na ponta. A tela fica em z = 0,222. */
export function tvDeTubo(m: M): void {
  const cor = '#34353a';
  const z = 0.225;
  m.mat('liso', 0, { brilho: 0.35 });
  // moldura em volta da tela
  const [x0, x1, y0, y1] = [-0.31, 0.23, 0.105, 0.515];
  for (const [a, b, c, d] of [[-0.36, 0.36, 0.02, y0], [-0.36, 0.36, y1, 0.58], [-0.36, x0, y0, y1], [x1, 0.36, y0, y1]]) m.quad([a, c, z], [b, c, z], [b, d, z], [a, d, z], cor);
  // caixa que afina para trás
  const f: V3[] = [[-0.36, 0.02, z], [0.36, 0.02, z], [0.36, 0.58, z], [-0.36, 0.58, z]];
  const g: V3[] = [[-0.36, 0.02, -0.02], [0.36, 0.02, -0.02], [0.36, 0.58, -0.02], [-0.36, 0.58, -0.02]];
  const t: V3[] = [[-0.22, 0.05, -0.33], [0.22, 0.05, -0.33], [0.22, 0.44, -0.33], [-0.22, 0.44, -0.33]];
  for (const [p, q] of [[f, g], [g, t]]) {
    m.quad(p[1], q[1], q[2], p[2], cor, 0.95);
    m.quad(q[0], p[0], p[3], q[3], cor, 0.95);
    m.quad(p[3], p[2], q[2], q[3], cor);
  }
  m.quad(t[1], t[0], t[3], t[2], cor, 0.8);
  m.tapa(-0.34, 0.02, -0.25, 0.34, 0.56, 0.21);
  // tubo apagado, estufado
  m.mat('telas', TELA.apagada, { brilho: 0.7 });
  m.curva(4, 4, (s, q) => {
    const [a, b] = [2 * s - 1, 2 * q - 1];
    return [[x0 + (x1 - x0) * s, y0 + (y1 - y0) * q, z - 0.022 + 0.018 * (1 - 0.5 * (a * a + b * b))], [a * 0.12, b * 0.12, 0.98]];
  }, 0.54, 0.41, '#9fb0a8');
  // botões, alto-falante e a marca
  m.mat('inox');
  for (const y of [0.45, 0.37]) m.em(0.295, y, z, 0, () => m.cilindro(0.027, 0.024, 0.02, [0, 0, 0], '#c9c9c4', { lados: 10, tapa: false }), Math.PI / 2);
  m.mat('paineis', PAINEL.grade);
  m.quad([0.25, 0.12, z + 0.002], [0.34, 0.12, z + 0.002], [0.34, 0.31, z + 0.002], [0.25, 0.31, z + 0.002], '#6a6a6e');
  // antena chifre de boi
  m.mat('inox');
  m.torno([[0.05, 0], [0.045, 0.03], [0.015, 0.045]], [0, 0.58, -0.12], '#2a2a2c', 8);
  for (const s of [-1, 1]) m.cano([[0, 0.61, -0.12], [s * 0.3, 1.1, -0.16]], 0.004, '#d5d8da', 4);
  m.mat('tecido', 0, { brilho: 0.5 });
  m.fofo([0.07, 0.06, 0.07], [-0.3, 1.06, -0.16], '#b9b9b2', { m: 2, quina: 2, tapa: false });
  // paninho com um bibelô em cima
  m.mat('panos', PANO.croche);
  m.quad([0.1, 0.583, 0.17], [0.34, 0.583, 0.17], [0.34, 0.583, 0.02], [0.1, 0.583, 0.02], '#ffffff');
  m.mat('azulejo', 0, { brilho: 0.6 });
  m.torno([[0.035, 0], [0.04, 0.03], [0.018, 0.08], [0.026, 0.11], [0.02, 0.14], [0.001, 0.15]], [0.22, 0.584, 0.1], '#f6e3da', 8);
}

/** Telona de tubo de 34 polegadas, no móvel dela. A tela fica em z = 0,31, com o meio a 0,86 m do chão. */
export function telona(m: M): void {
  const cor = '#9aa0a6';
  m.mat('liso', 0, { brilho: 0.45 });
  m.bloco([1.16, 0.34, 0.6], [0, 0, 0], '#5d6267', { faces: 'ftdec' });
  for (const s of [-1, 1]) m.bloco([0.5, 0.26, 0.02], [s * 0.28, 0.04, 0.305], '#23262a', { faces: 'fdec', tapa: false });
  for (const [a, b, c, d] of [[-0.55, 0.55, 0.36, 0.46], [-0.55, 0.55, 1.26, 1.32], [-0.55, -0.46, 0.46, 1.26], [0.46, 0.55, 0.46, 1.26]]) m.quad([a, c, 0.31], [b, c, 0.31], [b, d, 0.31], [a, d, 0.31], cor);
  m.bloco([1.1, 0.96, 0.2], [0, 0.36, 0.2], cor, { faces: 'dec' });
  m.bloco([0.8, 0.8, 0.4], [0, 0.4, -0.1], '#6f757b', { faces: 'dec' });
  m.mat('telas', TELA.apagada, { brilho: 0.7 });
  m.quad([-0.46, 0.46, 0.295], [0.46, 0.46, 0.295], [0.46, 1.26, 0.295], [-0.46, 1.26, 0.295], '#9fb0a8');
  for (const s of [-1, 1]) {
    m.mat('liso', 0, { brilho: 0.4 });
    m.bloco([0.16, 1.05, 0.22], [s * 0.72, 0, 0.12], '#6f757b');
    m.mat('paineis', PAINEL.caixaDeSom);
    m.quad([s * 0.72 - 0.07, 0.5, 0.232], [s * 0.72 + 0.07, 0.5, 0.232], [s * 0.72 + 0.07, 1.0, 0.232], [s * 0.72 - 0.07, 1.0, 0.232], '#ffffff');
  }
}

/** Torre de som: módulos empilhados e duas caixas altas. */
export function torreDeSom(m: M): void {
  m.mat('liso', 0, { brilho: 0.45 });
  m.bloco([0.44, 0.7, 0.34], [0, 0, 0], '#1d1f24');
  for (let i = 0; i < 4; i++) {
    m.bloco([0.4, 0.13, 0.01], [0, 0.05 + i * 0.16, 0.172], i % 2 ? '#8f959b' : '#3a3e45', { faces: 'fdec', tapa: false });
    m.cilindro(0.022, 0.022, 0.012, [0.14, 0.11 + i * 0.16, 0.18], '#d5d8da', { lados: 8, tapa: false });
  }
  for (const s of [-1, 1]) {
    m.mat('compensado');
    m.bloco([0.3, 1.05, 0.32], [s * 0.42, 0, 0], '#24262b');
    m.mat('paineis', PAINEL.caixaDeSom);
    for (const y of [0.05, 0.55]) m.quad([s * 0.42 - 0.13, y, 0.163], [s * 0.42 + 0.13, y, 0.163], [s * 0.42 + 0.13, y + 0.45, 0.163], [s * 0.42 - 0.13, y + 0.45, 0.163], '#ffffff');
  }
}

/** Aparelho de som: corpo com toca-fitas e duas caixas. */
export function som(m: M): void {
  m.mat('liso', 0, { brilho: 0.4 });
  m.bloco([0.42, 0.27, 0.27], [0, 0, 0], '#2a2b30');
  m.bloco([0.38, 0.09, 0.006], [0, 0.03, 0.137], '#18191c', { faces: 'fc', tapa: false });
  for (const x of [-0.1, 0.1]) {
    m.bloco([0.14, 0.066, 0.006], [x, 0.042, 0.142], '#4a4c52', { faces: 'fdec', tapa: false });
    m.quad([x - 0.045, 0.06, 0.1455], [x + 0.045, 0.06, 0.1455], [x + 0.045, 0.09, 0.1455], [x - 0.045, 0.09, 0.1455], '#0d0e10');
  }
  m.mat('inox');
  m.em(0.15, 0.2, 0.135, 0, () => m.cilindro(0.032, 0.03, 0.022, [0, 0, 0], '#b9bcc0', { lados: 12, tapa: false }), Math.PI / 2);
  for (let i = 0; i < 5; i++) m.bloco([0.022, 0.012, 0.008], [-0.17 + i * 0.03, 0.135, 0.138], '#aeb1b5', { faces: 'fc', tapa: false });
  m.mat('liso');
  m.quad([-0.1, 0.17, 0.1365], [0.1, 0.17, 0.1365], [0.1, 0.23, 0.1365], [-0.1, 0.23, 0.1365], '#0e160f');
  for (const x of [-0.355, 0.355]) {
    m.mat('compensado');
    m.bloco([0.24, 0.34, 0.23], [x, 0, 0], '#3a2c22');
    m.mat('paineis', PAINEL.caixaDeSom);
    m.quad([x - 0.11, 0.01, 0.119], [x + 0.11, 0.01, 0.119], [x + 0.11, 0.33, 0.119], [x - 0.11, 0.33, 0.119], '#ffffff');
  }
}

/** Mesinha ou criado-mudo com gaveta e prateleira embaixo. */
export function mesinha(m: M, w: number, d: number, h: number, cor: Cor): void {
  m.mat('madeira', 0, { gira: true });
  m.bloco([w, 0.03, d], [0, h - 0.03, 0], cor, { faces: 'ftdecb' });
  m.bloco([w - 0.04, 0.14, d - 0.04], [0, h - 0.17, 0], cor, { faces: 'ftdeb' });
  m.bloco([w - 0.06, 0.02, d - 0.05], [0, 0.16, 0], cor, { faces: 'fcdeb' });
  m.bloco([w - 0.12, 0.1, 0.014], [0, h - 0.15, d / 2 - 0.016], cor, { faces: 'fdecb', tapa: false });
  m.mat('madeira');
  for (const x of [-1, 1]) for (const z of [-1, 1]) m.bloco([0.045, h - 0.03, 0.045], [x * (w / 2 - 0.035), 0, z * (d / 2 - 0.035)], cor, { faces: 'ftde', tapa: false });
  m.mat('inox');
  m.em(0, h - 0.1, d / 2 - 0.01, 0, () => m.cilindro(0.014, 0.01, 0.022, [0, 0, 0], '#c9a646', { lados: 7, tapa: false }), Math.PI / 2);
}

/** Pé do ventilador (a cabeça se mexe: ver `cabecaDeVentilador`). */
export function peDeVentilador(m: M): void {
  m.mat('liso', 0, { brilho: 0.4 });
  m.torno([[0.23, 0], [0.24, 0.02], [0.19, 0.045], [0.05, 0.07], [0.035, 0.12]], [0, 0, 0], '#e8e6df', 16);
  m.cilindro(0.016, 0.016, 1.05, [0, 0.1, 0], '#d8dbdd', { lados: 7 });
  m.cilindro(0.026, 0.024, 0.1, [0, 0.62, 0], '#2f6fb5', { lados: 8 });
}

export function cabecaDeVentilador(m: M): void {
  m.mat('liso', 0, { brilho: 0.4 });
  m.em(0, 0, -0.17, 0, () => m.torno([[0.02, 0], [0.065, 0.02], [0.078, 0.08], [0.07, 0.15], [0.02, 0.16]], [0, 0, 0], '#e8e6df', 10), Math.PI / 2);
  m.bloco([0.05, 0.1, 0.06], [0, -0.12, -0.08], '#e8e6df', { faces: 'ftde', tapa: false });
  // grade: aros e raios
  const aro = (r: number, z: number) => m.cano(Array.from({ length: 19 }, (_, i): V3 => [Math.sin((i / 18) * 6.2832) * r, Math.cos((i / 18) * 6.2832) * r, z]), 0.004, '#dcdedc', 3);
  aro(0.225, 0.02);
  aro(0.225, 0.055);
  aro(0.14, 0.085);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 6.2832;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    m.cano([[s * 0.04, c * 0.04, 0.095], [s * 0.14, c * 0.14, 0.085], [s * 0.225, c * 0.225, 0.04], [s * 0.08, c * 0.08, -0.01]], 0.0018, '#d3d6d5', 3);
  }
  m.em(0, 0, 0.09, 0, () => m.cilindro(0.042, 0.038, 0.014, [0, 0, 0], '#2f6fb5', { lados: 10, tapa: false }), Math.PI / 2);
}

export function helice(m: M, cor: Cor): void {
  m.mat('liso', 0, { brilho: 0.5 });
  m.em(0, 0, 0, 0, () => m.cilindro(0.032, 0.03, 0.03, [0, -0.01, 0], cor, { lados: 8, tapa: false }), Math.PI / 2);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * 6.2832;
    for (const v of [1, -1]) {
      m.curva(3, 2, (s, t) => {
        const r = 0.025 + t * 0.175;
        const b = a + (s - 0.5) * v * (0.5 + 0.75 * t);
        return [[Math.sin(b) * r, Math.cos(b) * r, (s - 0.5) * v * 0.045], [0.2 * v, 0, v]];
      }, 0.1, 0.18, cor);
    }
  }
}

/** Cadeira de balanço de ferro com fio de plástico (a de toda calçada de Fortaleza). */
export function cadeiraDeBalanco(m: M, fio: Cor): void {
  m.mat('liso', 0, { brilho: 0.5 });
  const ferro = '#26272b';
  for (const s of [-1, 1]) {
    const x = s * 0.27;
    m.cano([[x, 0.09, -0.5], [x, 0.025, -0.25], [x, 0.008, 0.02], [x, 0.025, 0.28], [x, 0.09, 0.48]], 0.014, ferro, 5);
    m.cano([[x, 0.02, 0.22], [x, 0.42, 0.26], [x, 0.64, 0.24], [x, 0.66, 0.1], [x, 0.64, -0.24]], 0.013, ferro, 5);
    m.cano([[x, 0.02, -0.22], [x, 0.4, -0.2]], 0.013, ferro, 5);
  }
  // moldura do encosto e do assento
  m.cano([[-0.25, 0.42, 0.26], [-0.25, 0.4, -0.18], [-0.25, 0.78, -0.3], [-0.24, 1.08, -0.4], [-0.15, 1.16, -0.43], [0.15, 1.16, -0.43], [0.24, 1.08, -0.4], [0.25, 0.78, -0.3], [0.25, 0.4, -0.18], [0.25, 0.42, 0.26], [-0.25, 0.42, 0.26]], 0.013, ferro, 5);
  // fios atravessados, lado a lado
  m.mat('liso', 0, { brilho: 0.4 });
  const linha = (y: number, z: number, ny: number, nz: number, meia: number) => {
    const e = 0.0085;
    const [dy, dz] = [nz * e, -ny * e];
    m.quad([-meia, y - dy, z - dz], [meia, y - dy, z - dz], [meia, y + dy, z + dz], [-meia, y + dy, z + dz], fio);
    m.quad([meia, y - dy, z - dz], [-meia, y - dy, z - dz], [-meia, y + dy, z + dz], [meia, y + dy, z + dz], fio, 0.85);
  };
  for (let i = 0; i < 17; i++) linha(0.415 - 0.012 * Math.sin((i / 16) * 3.14), 0.25 - i * 0.026, 1, 0, 0.25);
  for (let i = 0; i < 27; i++) {
    const t = i / 26;
    const y = 0.43 + t * 0.71;
    linha(y, -0.19 - (y - 0.4) * 0.315, 0.3, 0.95, t > 0.9 ? 0.25 - (t - 0.9) * 0.9 : 0.25);
  }
  m.tapa(-0.22, 0.4, -0.16, 0.22, 0.42, 0.24);
}

/** Tapete no chão. */
export function tapete(m: M, w: number, d: number, pano: number): void {
  m.mat('panos', pano, { brilho: 0 });
  m.quad([-w / 2, 0.007, d / 2], [w / 2, 0.007, d / 2], [w / 2, 0.007, -d / 2], [-w / 2, 0.007, -d / 2], '#ffffff');
}

/**
 * Cortina de pano no varão, aberta no meio. A origem é o centro da janela, no plano da parede;
 * +z é para dentro do cômodo.
 */
export function cortina(m: M, w: number, h: number, pano: number, abre = 0.42): void {
  const y1 = h / 2 + 0.13;
  m.mat('madeira', 0, { gira: true });
  m.cano([[-w / 2 - 0.2, y1, 0.075], [w / 2 + 0.2, y1, 0.075]], 0.011, '#7a4e2e', 6);
  for (const s of [-1, 1]) m.fofo([0.045, 0.045, 0.045], [s * (w / 2 + 0.21), y1 - 0.022, 0.075], '#7a4e2e', { m: 2, quina: 2, tapa: false });
  const larg = (w * (1 - abre)) / 2 + 0.14;
  m.mat('panos', pano, { brilho: 0 });
  for (const s of [-1, 1]) {
    for (const lado of [1, -1]) {
      m.curva(12, 3, (p, t) => {
        const q = lado > 0 ? p : 1 - p;
        const x = s * (w / 2 + 0.16) - s * larg * (s > 0 ? 1 - q : q);
        const onda = Math.cos(q * 6 * Math.PI);
        const y = y1 - 0.01 - (1 - t) * (h + 0.32);
        return [[x, y, 0.075 + lado * 0.002 + onda * 0.026 * (0.5 + 0.5 * (1 - t))], [Math.sin(q * 6 * Math.PI) * 0.55 * lado, 0, lado]];
      }, larg * 1.5, h, '#ffffff', (p) => 0.86 + 0.14 * Math.cos((lado > 0 ? p : 1 - p) * 6 * Math.PI) * lado);
    }
  }
}

/** Caixilho da janela por dentro: moldura de madeira pintada em volta do vão. */
export function molduraDeVao(m: M, w: number, h: number, cor: Cor, porta = false): void {
  m.mat('madeira');
  const e = 0.055;
  for (const s of [-1, 1]) m.bloco([e, h + e, 0.018], [s * (w / 2 + e / 2), -h / 2 - (porta ? 0 : 0), 0.009], cor, { faces: 'fdec', tapa: false });
  m.mat('madeira', 0, { gira: true });
  m.bloco([w, e, 0.018], [0, h / 2, 0.009], cor, { faces: 'fcb', tapa: false });
  if (!porta) m.bloco([w + 0.2, 0.035, 0.07], [0, -h / 2 - 0.035, 0.035], cor, { faces: 'fdecb', tapa: false });
}

// ------------------------------------------------------------------ quarto

/** Cama de casal com cabeceira (em -z), colchão, lençol e colcha caindo dos lados. Colchão a 0,51 m. */
export function cama(m: M, w: number, l: number, cor: Cor, colcha: number = PANO.colcha): void {
  const z = l / 2;
  m.mat('madeira', 0, { gira: true });
  for (const s of [-1, 1]) m.bloco([0.03, 0.16, l - 0.06], [s * (w / 2 - 0.02), 0.17, 0.02], cor, { faces: 'deftcb', tapa: false });
  m.bloco([w, 0.2, 0.035], [0, 0.15, z - 0.02], cor, { faces: 'ftdecb' });
  // cabeceira com ripas
  m.bloco([w, 0.09, 0.045], [0, 0.88, -z + 0.03], cor, { faces: 'ftdecb' });
  m.bloco([w, 0.05, 0.035], [0, 0.55, -z + 0.03], cor, { faces: 'ftdecb', tapa: false });
  m.mat('madeira');
  for (const s of [-1, 1]) {
    m.bloco([0.06, 0.94, 0.06], [s * (w / 2 - 0.03), 0, -z + 0.03], cor, { tapa: false });
    m.bloco([0.055, 0.36, 0.055], [s * (w / 2 - 0.03), 0, z - 0.03], cor, { tapa: false });
  }
  for (let i = 0; i < 9; i++) m.bloco([0.04, 0.3, 0.015], [-w / 2 + 0.16 + (i * (w - 0.32)) / 8, 0.59, -z + 0.03], cor, { faces: 'ftde', tapa: false });
  m.mat('panos', PANO.lencol, { brilho: 0 });
  m.fofo([w - 0.07, 0.19, l - 0.12], [0, 0.32, 0.03], '#ffffff', { m: 5, quina: 9 });
  // colcha cobrindo os pés da cama
  m.mat('panos', colcha, { brilho: 0 });
  const [a, b] = [-l * 0.16, z - 0.01];
  const x = w / 2 - 0.02;
  m.quad([-x, 0.518, b], [x, 0.518, b], [x, 0.518, a], [-x, 0.518, a], '#ffffff');
  m.quad([x + 0.02, 0.24, b], [x + 0.02, 0.24, a], [x, 0.518, a], [x, 0.518, b], '#ffffff', 0.92);
  m.quad([-x - 0.02, 0.24, a], [-x - 0.02, 0.24, b], [-x, 0.518, b], [-x, 0.518, a], '#ffffff', 0.92);
  m.quad([-x, 0.26, b + 0.014], [x, 0.26, b + 0.014], [x, 0.518, b], [-x, 0.518, b], '#ffffff', 0.95);
  // travesseiros
  m.mat('panos', PANO.azul, { brilho: 0 });
  for (const s of [-1, 1]) m.em(s * w * 0.23, 0.5, -z + 0.3, s * 0.04, () => m.fofo([w * 0.42, 0.13, 0.36], [0, 0, 0], '#ffffff', { m: 4, quina: 3, tapa: false }), 0.1);
}

/** Guarda-roupa sem as portas: caixa oca, varão, gavetas e prateleira com roupa dobrada. */
export function guardaRoupa(m: M, w: number, h: number, d: number, cor: Cor): void {
  m.mat('compensado');
  for (const s of [-1, 1]) m.bloco([0.03, h, d], [s * (w / 2 - 0.015), 0, 0], cor);
  m.quad([-w / 2, 0.08, -d / 2 + 0.02], [w / 2, 0.08, -d / 2 + 0.02], [w / 2, h, -d / 2 + 0.02], [-w / 2, h, -d / 2 + 0.02], '#8a6038', 0.8);
  m.mat('compensado', 0, { gira: true });
  m.bloco([w + 0.04, 0.05, d + 0.03], [0, h - 0.05, 0], cor, { faces: 'ftdecb' });
  m.bloco([w - 0.06, 0.1, d - 0.02], [0, 0, 0], cor, { faces: 'fc' });
  m.bloco([w - 0.06, 0.02, d - 0.06], [0, h - 0.24, -0.01], cor, { faces: 'fcb' });
  m.mat('inox');
  m.cano([[-w / 2 + 0.03, h - 0.3, 0], [w / 2 - 0.03, h - 0.3, 0]], 0.01, ACO, 6);
  // lençóis dobrados em cima, caixa de sapato e chinelo embaixo
  const dobras: [number, Cor][] = [[PANO.azul, '#ffffff'], [PANO.lencol, '#ffffff'], [PANO.banho, '#f2c8d2'], [PANO.chita, '#ffffff'], [PANO.croche, '#ffffff']];
  dobras.forEach(([p, c], i) => {
    m.mat('panos', p, { brilho: 0 });
    m.fofo([0.32, 0.055, 0.34], [i < 3 ? -0.4 : 0.1, h - 0.22 + (i < 3 ? i : i - 3) * 0.052, 0], c, { m: 3, quina: 6, tapa: false });
  });
  m.mat('compensado');
  m.bloco([0.3, 0.11, 0.2], [-0.42, 0.1, 0.05], '#c8b088', { tapa: false });
  m.bloco([0.31, 0.03, 0.21], [-0.42, 0.21, 0.05], '#b8402f', { tapa: false });
}

/** Uma roupa no cabide, vista de lado (o varão corre em x). */
export function roupaNoCabide(m: M, x: number, y: number, cor: Cor, pano: number | null = null): void {
  m.miudo(x, y - 0.3, 0.05, [0, 0, 1], () => {
    m.mat('inox');
    m.cano([[x, y + 0.02, 0], [x, y - 0.05, 0], [x, y - 0.09, 0.2]], 0.003, ACO, 3);
    m.cano([[x, y - 0.05, 0], [x, y - 0.09, -0.2]], 0.003, ACO, 3);
  });
  if (pano === null) m.mat('tecido');
  else m.mat('panos', pano, { brilho: 0 });
  for (const s of [-1, 1]) {
    m.curva(4, 3, (p, t) => {
      const q = s > 0 ? 1 - p : p;
      const z = (q - 0.5) * (0.42 + 0.03 * (1 - t));
      const yy = y - 0.05 - Math.abs(q - 0.5) * 0.14 - (1 - t) * 0.68;
      return [[x + s * (0.012 + 0.016 * Math.sin(q * 9 + t * 2) * (1 - t) + 0.01 * (1 - t)), yy, z], [s, 0, 0.2 * Math.cos(q * 9)]];
    }, 0.42, 0.7, cor);
  }
}

/** Folha de porta de armário: a dobradiça na origem, a folha para o lado `s` (1 = +x), a frente em +z. */
export function folhaDeArmario(m: M, w: number, h: number, s: 1 | -1, cor: Cor, espelho: boolean): void {
  const x = (s * w) / 2;
  m.mat('compensado');
  m.bloco([w - 0.006, h, 0.022], [x, 0, 0.011], cor, { faces: 'ftdecb', tapa: false });
  for (const [mx, my, mw, mh] of [[0, 0.08, w - 0.14, 0.035], [0, h - 0.115, w - 0.14, 0.035], [-(w / 2 - 0.09), 0.08, 0.035, h - 0.16], [w / 2 - 0.09, 0.08, 0.035, h - 0.16]]) m.bloco([mw, mh, 0.012], [x + mx, my, 0.028], cor, { faces: 'fdecb', tapa: false });
  m.mat('inox');
  m.bloco([0.016, 0.14, 0.03], [s * (w - 0.045), h * 0.47, 0.037], '#c9a646', { faces: 'fdecb', tapa: false });
  if (!espelho) return;
  m.mat('quadros', QUADRO.espelho, { brilho: 0.9 });
  m.quad([x - 0.17, 0.42, 0.0345], [x + 0.17, 0.42, 0.0345], [x + 0.17, h - 0.18, 0.0345], [x - 0.17, h - 0.18, 0.0345], '#ffffff');
}

/** Rede de dormir listrada com varandas de crochê. A origem é o meio, na altura dos armadores. */
export function rede(m: M, vao: number, fundo: number, pano: number): void {
  const l = 2.5;
  const forma = (u: number, a: number): V3 => {
    const s = fundo * (1 - 0.55 * u * u) - 0.05;
    return [(u * l) / 2, -s + 0.2 * a * a, a * 0.42 * (1 - 0.45 * u * u * u * u)];
  };
  for (const lado of [1, -1]) {
    m.mat('panos', pano, { brilho: 0, gira: false });
    m.curva(18, 6, (p, t) => {
      const u = 2 * p - 1;
      const a = (1 - 2 * t) * lado;
      const [q, r, w] = [forma(u, a), forma(u + 0.02, a), forma(u, a + 0.02 * -lado)];
      const e: V3 = [r[0] - q[0], r[1] - q[1], r[2] - q[2]];
      const f: V3 = [w[0] - q[0], w[1] - q[1], w[2] - q[2]];
      let n: V3 = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
      const k = Math.hypot(...n) || 1;
      n = [n[0] / k, n[1] / k, n[2] / k];
      return [[q[0] + n[0] * 0.002, q[1] + n[1] * 0.002, q[2] + n[2] * 0.002], n];
    }, l, 0.9, '#ffffff');
  }
  // varandas (a renda que cai dos lados)
  m.mat('panos', PANO.croche, { brilho: 0 });
  for (const s of [-1, 1]) for (const v of [1, -1]) for (let i = 0; i < 9; i++) {
    m.curva(2, 1, (p, t) => {
      const u = ((2 * (i + p)) / 9 - 1) * 0.86 * s * v;
      const q = forma(u, s);
      return [[q[0], q[1] - (1 - t) * (0.16 + 0.035 * Math.sin(p * Math.PI)), q[2] + s * 0.02 * (1 - t)], [0, 0, s * v]];
    }, 0.25, 0.2, '#fdf8ea');
  }
  // cordas até os armadores
  m.mat('palha');
  for (const s of [-1, 1]) for (const a of [-0.8, -0.4, 0, 0.4, 0.8]) m.cano([forma(s, a), [s * (vao / 2 - 0.07), -0.03, a * 0.02], [s * (vao / 2 - 0.01), 0, 0]], 0.005, '#efe6cf', 3);
}

/** Armador de rede: gancho de ferro chumbado na parede (a parede em -z). */
export function armador(m: M): void {
  m.mat('inox');
  m.bloco([0.05, 0.1, 0.012], [0, -0.05, 0.006], '#6a6c70', { faces: 'fdecb', tapa: false });
  m.cano([[0, 0.02, 0.01], [0, -0.03, 0.05], [0, -0.01, 0.075], [0, 0.03, 0.07]], 0.009, '#6a6c70', 5);
}

/** Abajur pequeno. */
export function abajur(m: M, y: number, cupula: Cor): void {
  m.mat('azulejo', 0, { brilho: 0.6 });
  m.torno([[0.05, 0], [0.055, 0.015], [0.03, 0.05], [0.045, 0.1], [0.012, 0.16], [0.01, 0.2]], [0, y, 0], '#dfe8ee', 10);
  m.mat('tecido');
  m.torno([[0.115, 0], [0.07, 0.15]], [0, y + 0.18, 0], cupula, 12);
}

// ------------------------------------------------------------------ cozinha

/** Fogão de quatro bocas, com a tampa levantada atrás. Mesa a 0,86 m. */
export function fogao(m: M): void {
  m.mat('liso', 0, { brilho: 0.45 });
  m.bloco([0.56, 0.07, 0.54], [0, 0, 0], '#1d1d1f', { faces: 'ftde', tapa: false });
  m.bloco([0.58, 0.79, 0.58], [0, 0.07, 0], '#f1f0ea', { faces: 'ftde' });
  m.mat('inox');
  m.bloco([0.58, 0.012, 0.58], [0, 0.855, 0], '#e4e7e8', { faces: 'ftdec', tapa: false });
  m.mat('paineis', PAINEL.fogao);
  m.quad([-0.288, 0.075, 0.293], [0.288, 0.075, 0.293], [0.288, 0.85, 0.293], [-0.288, 0.85, 0.293], '#ffffff');
  m.mat('inox');
  m.cano([[-0.21, 0.6, 0.29], [-0.21, 0.6, 0.325], [0.21, 0.6, 0.325], [0.21, 0.6, 0.29]], 0.009, ACO, 5);
  for (let i = 0; i < 5; i++) m.em(-0.2 + i * 0.1, 0.77, 0.293, 0, () => m.cilindro(0.021, 0.018, 0.022, [0, 0, 0], '#2a2a2c', { lados: 8, tapa: false }), Math.PI / 2);
  // tampa de vidro
  m.mat('telas', TELA.apagada, { brilho: 0.8 });
  m.em(0, 0.87, -0.27, 0, () => m.bloco([0.56, 0.46, 0.008], [0, 0, 0], '#c9d6d4', { faces: 'ftdec' }), -0.08);
  m.mat('liso', 0, { brilho: 0.3 });
  for (const x of [-0.14, 0.14]) for (const z of [-0.14, 0.14]) {
    m.torno([[0.062, 0], [0.056, 0.012], [0.03, 0.016]], [x, 0.867, z], '#3a3b3e', 10);
    m.disco(0.034, [x, 0.884, z], '#1d1d1f', 8);
  }
  // trempes
  for (const x of [-0.14, 0.14]) {
    m.cano([[x - 0.12, 0.885, 0.25], [x - 0.12, 0.89, -0.23]], 0.005, '#2a2a2c', 4);
    m.cano([[x + 0.12, 0.885, 0.25], [x + 0.12, 0.89, -0.23]], 0.005, '#2a2a2c', 4);
    for (const z of [-0.14, 0.14]) {
      m.cano([[x - 0.12, 0.89, z], [x + 0.12, 0.89, z]], 0.0045, '#2a2a2c', 4);
      m.cano([[x, 0.89, z - 0.1], [x, 0.89, z + 0.1]], 0.0045, '#2a2a2c', 4);
    }
  }
}

/** Botijão de gás de 13 kg com registro e mangueira. */
export function botijao(m: M, cor: Cor): void {
  m.mat('liso', 0, { brilho: 0.3 });
  m.torno([[0.13, 0], [0.13, 0.03], [0.155, 0.05], [0.18, 0.1], [0.18, 0.28], [0.155, 0.36], [0.06, 0.4]], [0, 0, 0], cor, 14);
  m.torno([[0.095, 0.38], [0.1, 0.47], [0.106, 0.48]], [0, 0, 0], cor, 12);
  m.torno([[0.1, 0.48], [0.09, 0.38]], [0, 0, 0], cor, 12);
  m.mat('inox');
  m.cilindro(0.02, 0.02, 0.05, [0, 0.4, 0], '#c9a646', { lados: 7, tapa: false });
  m.mat('liso');
  m.bloco([0.06, 0.05, 0.05], [0, 0.45, 0.01], '#2a4f9a', { tapa: false });
  m.tapa(-0.14, 0, -0.14, 0.14, 0.4, 0.14);
}

/** Corpo da geladeira branca, com o que tem dentro (a porta se mexe). */
export function geladeira(m: M, cor: Cor = '#f4f3ee'): void {
  const [w, h, z0, z1] = [0.7, 1.7, -0.35, 0.31];
  m.mat('liso', 0, { brilho: 0.4 });
  const d = z1 - z0;
  const zc = (z0 + z1) / 2;
  m.bloco([0.05, h - 0.06, d], [-w / 2 + 0.025, 0.06, zc], cor, { faces: 'fdet' });
  m.bloco([0.05, h - 0.06, d], [w / 2 - 0.025, 0.06, zc], cor, { faces: 'fdet' });
  m.bloco([w, 0.05, d], [0, h - 0.05, zc], cor, { faces: 'fdectb' });
  m.bloco([w - 0.1, 0.06, d], [0, 0.06, zc], cor, { faces: 'fc' });
  m.bloco([w - 0.1, h - 0.1, 0.05], [0, 0.08, z0 + 0.025], '#e6eef0', { faces: 'f' });
  m.bloco([w - 0.06, 0.06, d - 0.06], [0, 0, zc], '#1d1d1f', { faces: 'fde', tapa: false });
  // congelador, grades e gaveta
  m.bloco([w - 0.12, 0.28, d - 0.1], [0, h - 0.35, zc - 0.03], '#dfeaf0', { faces: 'fb' });
  m.mat('inox');
  m.bloco([0.12, 0.02, 0.012], [0, h - 0.23, z1 - 0.075], ACO, { faces: 'fcb', tapa: false });
  for (const y of [0.42, 0.74, 1.06]) m.bloco([w - 0.1, 0.01, d - 0.1], [0, y, zc - 0.02], '#cfe0e6', { faces: 'fcb', tapa: false });
  m.mat('liso', 0, { brilho: 0.5 });
  m.bloco([w - 0.14, 0.2, d - 0.12], [0, 0.13, zc - 0.02], '#cfe6ea', { faces: 'fc' });
  // tomate, cheiro-verde, ovos, panela, manteiga e o resto do almoço
  m.soPerto(() => {
    m.mat('comida', COMIDA.vinagrete);
    m.quad([-0.26, 0.34, 0.2], [0.26, 0.34, 0.2], [0.26, 0.34, -0.2], [-0.26, 0.34, -0.2], '#ffffff');
    m.mat('liso', 0, { brilho: 0.4 });
    for (let i = 0; i < 8; i++) m.miudo(-0.24 + (i % 4) * 0.055, 1.1, 0.16 - Math.floor(i / 4) * 0.055, [0, 1, 0.5], () => m.fofo([0.042, 0.055, 0.042], [-0.24 + (i % 4) * 0.055, 1.072, 0.16 - Math.floor(i / 4) * 0.055], '#f0d9c0', { m: 2, quina: 2.2, tapa: false }));
    m.bloco([0.13, 0.05, 0.08], [0.2, 1.07, 0.12], '#f6e08a', { tapa: false });
    m.mat('inox');
    m.torno([[0.095, 0], [0.1, 0.11], [0.104, 0.11]], [-0.2, 0.43, 0.05], '#c9ced2', 10);
    m.mat('comida', COMIDA.feijao);
    m.disco(0.096, [-0.2, 0.52, 0.05], '#ffffff', 10);
  });
}

/** Porta da geladeira com puxador, ímãs e um recado. A dobradiça fica na origem e a folha vai para +x. */
export function portaDaGeladeira(m: M, cor: Cor = '#f4f3ee'): void {
  m.mat('liso', 0, { brilho: 0.45 });
  m.bloco([0.7, 1.6, 0.05], [0.35, 0.07, 0.027], cor, { faces: 'ftdecb', tapa: false });
  m.bloco([0.62, 0.03, 0.09], [0.35, 0.4, -0.04], '#dbe9ee', { faces: 'ftdecb', tapa: false });
  m.bloco([0.62, 0.03, 0.09], [0.35, 0.85, -0.04], '#dbe9ee', { faces: 'ftdecb', tapa: false });
  m.mat('inox');
  m.cano([[0.64, 0.95, 0.055], [0.64, 0.97, 0.095], [0.64, 1.27, 0.095], [0.64, 1.29, 0.055]], 0.011, ACO, 6);
  m.bloco([0.13, 0.03, 0.006], [0.35, 1.54, 0.053], '#9aa0a6', { faces: 'fcb', tapa: false });
  m.mat('liso');
  m.bloco([0.11, 0.14, 0.003], [0.25, 1.2, 0.053], '#fbf3c0', { faces: 'f', tapa: false });
  const ims: [number, number, Cor][] = [[0.25, 1.33, '#e0443a'], [0.42, 1.26, '#f2c12e'], [0.47, 1.36, '#2f8f3a'], [0.36, 1.08, '#2c63b8']];
  for (const [x, y, c] of ims) m.em(x, y, 0.053, 0, () => m.cilindro(0.02, 0.018, 0.01, [0, 0, 0], c, { lados: 7, tapa: false }), Math.PI / 2);
}

/** Filtro de barro com a torneirinha na frente e o caneco de alumínio do lado. Nasce em cima do banquinho. */
export function filtroDeBarro(m: M): void {
  m.mat('tinta');
  const barro = '#b8683f';
  m.torno([[0.13, 0], [0.165, 0.03], [0.175, 0.17], [0.165, 0.32], [0.15, 0.345]], [0, 0, 0], barro, 16);
  m.torno([[0.15, 0], [0.165, 0.015], [0.172, 0.16], [0.16, 0.3], [0.15, 0.315]], [0, 0.35, 0], barro, 16);
  m.torno([[0.17, 0], [0.165, 0.02], [0.09, 0.055], [0.03, 0.065], [0.03, 0.085], [0.001, 0.095]], [0, 0.665, 0], barro, 16);
  m.torno([[0.178, 0.165], [0.18, 0.17], [0.178, 0.18]], [0, 0, 0], '#e8d2b0', 16);
  m.mat('liso', 0, { brilho: 0.5 });
  m.cano([[0, 0.075, 0.15], [0, 0.075, 0.215], [0, 0.05, 0.22]], 0.012, '#f0f0ec', 6);
  m.bloco([0.012, 0.03, 0.03], [0, 0.085, 0.195], '#2c63b8', { tapa: false });
  m.mat('inox');
  m.torno([[0.036, 0], [0.04, 0.085], [0.042, 0.085]], [0.21, 0, 0.06], '#d8dcdf', 10);
  m.cano([[0.25, 0.07, 0.06], [0.285, 0.06, 0.06], [0.285, 0.03, 0.06], [0.25, 0.02, 0.06]], 0.004, '#d8dcdf', 4);
  m.tapa(-0.13, 0, -0.13, 0.13, 0.7, 0.13);
}

/** Escorredor com pratos em pé. */
export function escorredor(m: M): void {
  m.mat('inox');
  for (const z of [-0.12, 0.12]) m.cano([[-0.19, 0.02, z], [0.19, 0.02, z]], 0.005, ACO, 4);
  for (let i = 0; i < 9; i++) m.cano([[-0.18 + i * 0.045, 0.02, -0.12], [-0.18 + i * 0.045, 0.09, -0.1], [-0.18 + i * 0.045, 0.02, 0], [-0.18 + i * 0.045, 0.02, 0.12]], 0.003, ACO, 3);
  m.mat('azulejo', 0, { brilho: 0.6 });
  for (let i = 0; i < 4; i++) m.em(-0.14 + i * 0.045, 0.125, -0.02, Math.PI / 2, () => {
    m.disco2(0.105, [0, 0, 0.004], i === 1 ? '#cfe3f0' : LOUCA, 12);
    m.em(0, 0, 0, Math.PI, () => m.disco2(0.105, [0, 0, 0.002], LOUCA, 12));
  }, 0.12);
  for (const x of [0.09, 0.15]) m.torno([[0.028, 0], [0.034, 0.09]], [x, 0.025, 0.03], '#dfeaec', 8);
}

/** Garrafa térmica. */
export function garrafaTermica(m: M, cor: Cor): void {
  m.mat('liso', 0, { brilho: 0.5 });
  m.torno([[0.055, 0], [0.058, 0.02], [0.058, 0.2], [0.04, 0.25]], [0, 0, 0], cor, 12);
  m.torno([[0.04, 0.25], [0.042, 0.3], [0.02, 0.32], [0.001, 0.32]], [0, 0, 0], '#f1efe6', 10);
  m.cano([[0.05, 0.22, 0], [0.09, 0.2, 0], [0.09, 0.09, 0], [0.055, 0.07, 0]], 0.008, '#2a2a2c', 5);
}

/** Fruteira com banana, laranja e manga. */
export function fruteira(m: M): void {
  m.mat('palha');
  m.torno([[0.08, 0], [0.15, 0.05], [0.165, 0.055], [0.14, 0.045], [0.02, 0.02]], [0, 0, 0], '#c99a5a', 14);
  m.mat('tinta', 0, { brilho: 0.25 });
  const fr: [number, number, number, Cor, number][] = [[-0.05, 0.04, 0.04, '#f08a24', 0.075], [0.04, 0.04, 0.06, '#f08a24', 0.07], [0.05, 0.04, -0.03, '#e8b23a', 0.085], [-0.04, 0.045, -0.04, '#d9562e', 0.08]];
  for (const [x, y, z, c, r] of fr) m.miudo(x, y + r, z, [0, 1, 0.2], () => m.fofo([r, r, r], [x, y, z], c, { m: 3, quina: 2, tapa: false }));
  for (let i = 0; i < 3; i++) m.cano([[-0.08 + i * 0.035, 0.1, 0.07 - i * 0.01], [-0.03 + i * 0.03, 0.135, 0.05], [0.03 + i * 0.02, 0.14, 0], [0.06, 0.12, -0.05]], 0.016, '#f2cf3a', 6);
}

// ------------------------------------------------------------------ banheiro

/** Vaso sanitário com caixa acoplada e tampa levantada. O assento fica a 0,42 m. */
export function vasoSanitario(m: M): void {
  m.mat('azulejo', 0, { brilho: 0.7 });
  // bacia oval que afina para o pé
  const oval = (r: number, y: number, z: number, a: number): V3 => [Math.sin(a) * r * 0.78, y, z + Math.cos(a) * r];
  const niveis: [number, number, number][] = [[0.14, 0, -0.02], [0.13, 0.05, -0.02], [0.12, 0.16, -0.01], [0.2, 0.3, 0.02], [0.235, 0.39, 0.03], [0.235, 0.405, 0.03]];
  m.curva(16, niveis.length - 1, (s, t) => {
    const i = Math.round(t * (niveis.length - 1));
    const [r, y, z] = niveis[i];
    const a = s * 6.2832;
    return [oval(r, y, z, a), [Math.sin(a) * 0.95, i > 2 && i < 5 ? -0.45 : 0, Math.cos(a)]];
  }, 1.2, 0.5, LOUCA);
  // assento, borda de dentro e a água
  m.mat('liso', 0, { brilho: 0.4 });
  for (const [r0, r1, y0, y1, k] of [[0.245, 0.15, 0.418, 0.418, 1], [0.15, 0.08, 0.41, 0.27, 0.8], [0.08, 0.001, 0.27, 0.265, 0.9]]) {
    m.curva(16, 1, (s, t) => {
      const a = s * 6.2832;
      const r = r0 + (r1 - r0) * t;
      return [oval(r, y0 + (y1 - y0) * t, 0.03, a), y0 === y1 ? [0, 1, 0] : [-Math.sin(a) * 0.8, 0.6, -Math.cos(a) * 0.8]];
    }, 1, 0.1, r0 < 0.1 ? '#b9d3da' : r0 < 0.2 ? LOUCA : '#efe9dc', k);
  }
  m.em(0, 0.42, -0.2, 0, () => {
    m.curva(12, 1, (s, t) => {
      const a = (s - 0.5) * 3.1416;
      const p: V3 = t < 0.5 ? [Math.sin(a) * 0.19, 0, 0] : [Math.sin(a) * 0.19, 0.12 + Math.cos(a) * 0.3, 0];
      return [p, [0, 0, 1]];
    }, 0.4, 0.4, '#efe9dc');
  }, -0.13);
  // caixa acoplada
  m.mat('azulejo', 0, { brilho: 0.7 });
  m.fofo([0.42, 0.36, 0.17], [0, 0.4, -0.29], LOUCA, { m: 4, quina: 9 });
  m.fofo([0.44, 0.045, 0.19], [0, 0.75, -0.29], LOUCA, { m: 3, quina: 7, tapa: false });
  m.mat('inox');
  m.cilindro(0.02, 0.018, 0.012, [0, 0.795, -0.29], ACO, { lados: 8, tapa: false });
  m.tapa(-0.17, 0, -0.2, 0.17, 0.4, 0.24);
}

/** Lavatório de coluna. Borda a 0,86 m; a torneira fica no fundo (-z). */
export function lavatorio(m: M): void {
  m.mat('azulejo', 0, { brilho: 0.7 });
  m.torno([[0.12, 0], [0.11, 0.03], [0.075, 0.12], [0.07, 0.5], [0.11, 0.7]], [0, 0, -0.03], LOUCA, 12);
  const oval = (r: number, a: number): [number, number] => {
    const c = Math.cos(a);
    return [Math.sin(a) * r, c > 0 ? c * r * 0.78 : c * r * 0.66];
  };
  const anel = (r0: number, y0: number, r1: number, y1: number, dentro: boolean, k = 1) =>
    m.curva(18, 1, (s, t) => {
      const a = s * 6.2832;
      const [x, z] = oval(r0 + (r1 - r0) * t, a);
      const chato = Math.abs(y0 - y1) < 0.012;
      return [[x, y0 + (y1 - y0) * t, z], chato ? [0, 1, 0] : dentro ? [-Math.sin(a) * 0.7, 0.7, -Math.cos(a) * 0.7] : [Math.sin(a) * 0.85, -0.5, Math.cos(a) * 0.85]];
    }, 1.4, 0.15, LOUCA, k);
  anel(0.11, 0.7, 0.26, 0.82, false, 0.95);
  anel(0.26, 0.82, 0.265, 0.86, false);
  anel(0.265, 0.86, 0.2, 0.862, true);
  anel(0.2, 0.862, 0.14, 0.77, true, 0.9);
  anel(0.14, 0.77, 0.001, 0.745, true, 0.85);
  m.mat('inox');
  m.cilindro(0.016, 0.016, 0.004, [0, 0.748, 0], '#8f9598', { lados: 8, tapa: false });
  m.tapa(-0.2, 0.7, -0.14, 0.2, 0.85, 0.17);
}

/** Chuveiro elétrico: ducha, cano na parede (em -z) e o fio à mostra até o disjuntor. */
export function chuveiro(m: M, ateParede: number): void {
  m.mat('liso', 0, { brilho: 0.5 });
  m.torno([[0.098, 0], [0.105, 0.012], [0.085, 0.07], [0.05, 0.12], [0.02, 0.14]], [0, -0.08, 0], '#f4f3ee', 14);
  m.disco(0.096, [0, -0.079, 0], '#9aa0a4', 14, true);
  m.cano([[0, 0.04, 0], [0, 0.085, -0.02], [0, 0.09, -ateParede]], 0.012, '#e6e4dc', 6);
  m.cano([[0.03, 0.05, -0.02], [0.05, 0.12, -0.06], [0.04, 0.22, -ateParede + 0.05], [0.04, 0.42, -ateParede + 0.012]], 0.004, '#c8281f', 4);
  m.cano([[0.04, 0.05, -0.02], [0.07, 0.11, -0.07], [0.055, 0.2, -ateParede + 0.05], [0.055, 0.42, -ateParede + 0.012]], 0.004, '#1d1d1f', 4);
  m.bloco([0.09, 0.09, 0.03], [0.05, 0.42, -ateParede + 0.015], '#efece2', { faces: 'fdecb', tapa: false });
  // registro de água
  m.mat('inox');
  m.em(0, -0.95, -ateParede, 0, () => {
    m.cilindro(0.035, 0.03, 0.02, [0, 0, 0], ACO, { lados: 10, tapa: false });
    m.cilindro(0.014, 0.014, 0.05, [0, 0, 0], ACO, { lados: 6, tapa: false });
    for (const a of [0, 1.57]) m.em(0, 0.05, 0, a, () => m.bloco([0.075, 0.014, 0.016], [0, 0, 0], ACO, { tapa: false }));
  }, Math.PI / 2);
}

/** Cortina de plástico do boxe, meio recolhida, pendurada de x0 a x1 na altura `y`. */
export function cortinaDeBoxe(m: M, x0: number, x1: number, varao: number, y: number, h: number, pano: number): void {
  m.mat('inox');
  m.cano([[x0, y, 0], [varao, y, 0]], 0.011, ACO, 6);
  m.mat('panos', pano, { brilho: 0.35 });
  for (const s of [1, -1]) {
    m.curva(20, 3, (p, t) => {
      const q = s > 0 ? p : 1 - p;
      return [[x0 + (x1 - x0) * q, y - 0.03 - (1 - t) * h, Math.cos(q * 26) * 0.03 + s * 0.002], [Math.sin(q * 26) * 0.6 * s, 0, s]];
    }, (x1 - x0) * 1.6, h, '#ffffff', (p) => 0.85 + 0.15 * Math.cos((s > 0 ? p : 1 - p) * 26) * s);
  }
}

/** Toalha dobrada no porta-toalha (a parede em -z). */
export function toalhaNoVarao(m: M, w: number, h: number, pano: number, cor: Cor = '#ffffff'): void {
  m.mat('inox');
  m.cano([[-w / 2 - 0.05, 0, 0.005], [-w / 2 - 0.05, 0, 0.06], [w / 2 + 0.05, 0, 0.06], [w / 2 + 0.05, 0, 0.005]], 0.008, ACO, 5);
  m.mat('panos', pano, { brilho: 0 });
  m.curva(4, 3, (s, t) => [[(s - 0.5) * w, 0.012 - (1 - t) * h, 0.074 + 0.006 * Math.cos(s * 9) * (1 - t)], [0.1 * Math.sin(s * 9), 0, 1]], w, h, cor);
  m.quad([-w / 2, 0.012, 0.074], [w / 2, 0.012, 0.074], [w / 2, 0.012, 0.046], [-w / 2, 0.012, 0.046], cor);
  m.quad([w / 2, -h * 0.8, 0.044], [-w / 2, -h * 0.8, 0.044], [-w / 2, 0.012, 0.046], [w / 2, 0.012, 0.046], cor, 0.8);
}

/** Interruptor ou tomada na parede, com a canaleta que sobe até o teto (`sobe` metros). */
export function placaDeLuz(m: M, sobe: number): void {
  m.mat('liso', 0, { brilho: 0.3 });
  m.bloco([0.08, 0.12, 0.012], [0, -0.06, 0.006], '#f3efe2', { faces: 'fdecb', tapa: false });
  if (sobe > 0) m.bloco([0.02, sobe, 0.011], [0, 0.06, 0.0055], '#ece8da', { faces: 'fde', tapa: false });
}

/** Lâmpada incandescente num bocal pendurado. */
export function bocal(m: M, desce: number): void {
  m.mat('liso');
  m.cano([[0, 0, 0], [0, -desce, 0]], 0.004, '#1d1d1f', 4);
  m.cilindro(0.018, 0.018, 0.05, [0, -desce - 0.05, 0], '#efe9da', { lados: 7, tapa: false });
  m.aceso(LUMINARIA, () => m.fofo([0.06, 0.075, 0.06], [0, -desce - 0.12, 0], '#fff2cf', { m: 3, quina: 2, tapa: false }));
}

/** Par de sandálias no chão. */
export function sandalias(m: M, cor: Cor): void {
  m.mat('borracha');
  for (const s of [-1, 1]) m.em(s * 0.065, 0.002, s * 0.02, s * 0.1, () => {
    m.fofo([0.09, 0.022, 0.26], [0, 0, 0], cor, { m: 3, quina: 3, tapa: false });
    m.cano([[-0.035, 0.018, 0.02], [0, 0.045, 0.07], [0.035, 0.018, 0.02]], 0.006, '#f1efe6', 4);
  });
}
