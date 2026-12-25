import type { V3 } from '../world/city/malha';
import type { Cor, Molde } from '../world/dentro/molde';

type M = Molde;
const PRETO = '#2a2d31';
const ACO = '#cfd5d8';

/** Mesa comprida de refeitório com os dois bancos presos (ao longo de x). Assento a 0,45 m. */
export function mesaDeRefeitorio(m: M, w: number, cor: Cor): void {
  m.mat('liso', 0, { brilho: 0.35 });
  m.bloco([w, 0.04, 0.72], [0, 0.72, 0], cor, { faces: 'ftdecb' });
  for (const s of [-1, 1]) {
    m.bloco([w, 0.035, 0.28], [0, 0.42, s * 0.66], cor, { faces: 'ftdecb' });
    const x = s * (w / 2 - 0.35);
    m.cano([[x, 0, -0.72], [x, 0.4, -0.66], [x, 0.4, 0.66], [x, 0, 0.72]], 0.02, '#5a6a72', 5);
    m.cano([[x, 0.4, -0.18], [x, 0.72, -0.18]], 0.02, '#5a6a72', 5);
    m.cano([[x, 0.4, 0.18], [x, 0.72, 0.18]], 0.02, '#5a6a72', 5);
  }
}

/** Banco de praça de concreto e ripas. Assento a 0,45 m; olha para +z. */
export function bancoDePatio(m: M, w: number): void {
  m.mat('granito');
  for (const s of [-1, 1]) m.bloco([0.12, 0.42, 0.42], [s * (w / 2 - 0.22), 0, 0], '#d8d2c4');
  m.mat('madeira', 0, { gira: true });
  for (let i = 0; i < 4; i++) m.bloco([w, 0.035, 0.09], [0, 0.42, -0.16 + i * 0.11], '#9a5f34', { faces: 'ftdecb', tapa: false });
  for (let i = 0; i < 2; i++) m.bloco([w, 0.09, 0.03], [0, 0.6 + i * 0.14, -0.24], '#9a5f34', { faces: 'ftdecb', tapa: false });
  m.mat('liso');
  for (const s of [-1, 1]) m.bloco([0.05, 0.42, 0.03], [s * (w / 2 - 0.22), 0.42, -0.26], PRETO, { tapa: false });
  m.tapa(-w / 2, 0.42, -0.2, w / 2, 0.45, 0.2);
}

/** Arquibancada de cimento com `n` degraus, ao longo de x; desce para +z. */
export function arquibancada(m: M, w: number, n: number, cores: Cor[]): void {
  m.mat('granito', 0, { gira: true });
  for (let i = 0; i < n; i++) m.bloco([w, 0.42 * (n - i), 0.8], [0, 0, i * 0.8 - (n - 1) * 0.4], cores[i % cores.length]);
}

/** Tabela de basquete; o aro sai para +z, a 3,05 m. */
export function cesta(m: M): void {
  m.mat('liso', 0, { brilho: 0.3 });
  m.cano([[0, 0, -1.1], [0, 3.0, -1.1], [0, 3.5, -0.25]], 0.07, '#2f5f9a', 8);
  m.bloco([1.8, 1.05, 0.04], [0, 2.9, 0], '#f6f6f2', { faces: 'ftdecb', tapa: false });
  m.bloco([0.6, 0.04, 0.005], [0, 3.5, 0.023], '#c0392b', { faces: 'f', tapa: false });
  m.bloco([0.6, 0.04, 0.005], [0, 3.08, 0.023], '#c0392b', { faces: 'f', tapa: false });
  for (const s of [-1, 1]) m.bloco([0.04, 0.46, 0.005], [s * 0.28, 3.08, 0.023], '#c0392b', { faces: 'f', tapa: false });
  const R = 0.23;
  m.cano(Array.from({ length: 13 }, (_, i): V3 => [Math.sin((i / 12) * 6.283) * R, 3.05, 0.02 + R + 0.12 + Math.cos((i / 12) * 6.283) * R]), 0.012, '#e0602a', 4);
  m.soPerto(() => {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * 6.283;
      const b = a + 0.5;
      m.cano([[Math.sin(a) * R, 3.05, 0.37 + Math.cos(a) * R], [Math.sin(b) * R * 0.6, 2.65, 0.37 + Math.cos(b) * R * 0.6]], 0.006, '#f4f4ee', 3);
    }
  });
}

/** Trave de futsal com rede (3 × 2 m); a boca olha para +z. */
export function trave(m: M): void {
  m.mat('liso', 0, { brilho: 0.3 });
  const p: V3[] = [[-1.5, 0, 0], [-1.5, 2, 0], [1.5, 2, 0], [1.5, 0, 0]];
  m.cano(p, 0.045, '#f6f6f2', 7);
  for (const s of [-1, 1]) m.cano([[s * 1.5, 2, 0], [s * 1.5, 1.9, -0.5], [s * 1.5, 0.03, -1], [s * 1.5, 0.03, 0]], 0.02, '#f6f6f2', 4);
  m.cano([[-1.5, 0.03, -1], [1.5, 0.03, -1]], 0.02, '#f6f6f2', 4);
  const fio = 0.007;
  for (let i = 1; i < 12; i++) {
    const x = -1.5 + i * 0.25;
    m.cano([[x, 2, 0], [x, 1.9, -0.5], [x, 0.03, -1]], fio, '#e9ebe6', 3);
  }
  for (let i = 1; i < 7; i++) {
    const t = i / 7;
    const [y, z] = [1.9 - 1.87 * t, -0.5 - 0.5 * t];
    m.cano([[-1.5, y, 0], [-1.5, y, z], [1.5, y, z], [1.5, y, 0]], fio, '#e9ebe6', 3);
  }
}

/** Uma faixa pintada no chão, reta ou em arco. */
export function linha(m: M, x0: number, z0: number, x1: number, z1: number, cor: Cor, g = 0.06): void {
  const d = Math.hypot(x1 - x0, z1 - z0) || 1;
  const [nx, nz] = [((z1 - z0) / d) * (g / 2), (-(x1 - x0) / d) * (g / 2)];
  m.quad([x0 + nx, 0.006, z0 + nz], [x0 - nx, 0.006, z0 - nz], [x1 - nx, 0.006, z1 - nz], [x1 + nx, 0.006, z1 + nz], cor);
}
export function arco(m: M, x: number, z: number, r: number, a0: number, a1: number, cor: Cor, g = 0.06): void {
  const n = Math.max(6, Math.round(Math.abs(a1 - a0) * r * 1.6));
  m.curva(n, 1, (s, t) => {
    const a = a1 + (a0 - a1) * s;
    const q = r - g / 2 + g * t;
    return [[x + Math.sin(a) * q, 0.006, z + Math.cos(a) * q], [0, 1, 0]];
  }, 1, 1, cor);
}

/** Tatame: placas de borracha de duas cores. */
export function tatame(m: M, w: number, d: number, dentro: Cor, fora: Cor): void {
  m.mat('borracha');
  const [nx, nz] = [Math.round(w), Math.round(d)];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const beira = i === 0 || j === 0 || i === nx - 1 || j === nz - 1;
    m.bloco([w / nx - 0.012, 0.035, d / nz - 0.012], [-w / 2 + ((i + 0.5) * w) / nx, 0, -d / 2 + ((j + 0.5) * d) / nz], beira ? fora : dentro, { faces: beira ? 'ftdec' : 'c', tapa: false });
  }
}

/** Saco de pancada pendurado na corrente. */
export function saco(m: M, teto: number, cor: Cor): void {
  m.mat('liso');
  m.cano([[0, teto, 0], [0, 1.85, 0]], 0.012, '#8a9096', 4);
  m.mat('tecido', 0, { brilho: 0.15 });
  m.torno([[0.02, 0], [0.17, 0.02], [0.18, 0.1], [0.18, 1.0], [0.15, 1.08], [0.02, 1.1]], [0, 0.75, 0], cor, 12);
  m.mat('liso');
  m.cilindro(0.184, 0.184, 0.05, [0, 1.35, 0], '#f2f2ee', { lados: 12, tampa: false, tapa: false });
}

/** Bancada de laboratório com pia, vidros e bico de gás; tampo a 0,88 m. */
export function bancadaDeLab(m: M, w: number, d: number, semente: number): void {
  m.mat('liso', 0, { brilho: 0.2 });
  m.bloco([w - 0.5, 0.84, d - 0.5], [0, 0, 0], '#e8ebe6');
  m.mat('granito', 0, { gira: true });
  m.bloco([w, 0.05, d], [0, 0.84, 0], '#4a4f55', { faces: 'ftdecb' });
  m.mat('inox');
  m.bloco([0.42, 0.012, 0.34], [w / 2 - 0.34, 0.888, 0], '#aeb6ba', { faces: 'ftdec', tapa: false });
  m.cano([[w / 2 - 0.34, 0.89, -0.14], [w / 2 - 0.34, 1.16, -0.14], [w / 2 - 0.34, 1.18, 0], [w / 2 - 0.34, 1.12, 0.02]], 0.014, ACO, 5);
  m.mat('liso', 0, { brilho: 0.8 });
  const L = ['#5aa9e0', '#7ac45a', '#e0813a', '#c04a8a', '#f2d24a'];
  for (let i = 0; i < 4; i++) {
    const x = -w / 2 + 0.3 + i * 0.36;
    const z = ((i * 5 + semente) % 3) * 0.16 - 0.16;
    const c = L[(i + semente) % L.length];
    // erlenmeyer, béquer ou tubos na grade
    if ((i + semente) % 3 === 0) m.torno([[0.075, 0], [0.08, 0.02], [0.025, 0.13], [0.025, 0.19], [0.035, 0.2]], [x, 0.89, z], c, 10);
    else if ((i + semente) % 3 === 1) m.cilindro(0.055, 0.055, 0.13, [x, 0.89, z], c, { lados: 10, tapa: false });
    else {
      m.bloco([0.24, 0.02, 0.07], [x, 0.96, z], '#c9a878', { faces: 'ftdecb', tapa: false });
      m.bloco([0.24, 0.02, 0.07], [x, 0.89, z], '#c9a878', { faces: 'ftdec', tapa: false });
      for (let k = 0; k < 5; k++) m.cilindro(0.013, 0.013, 0.14, [x - 0.09 + k * 0.045, 0.9, z], L[(k + i) % 5], { lados: 6, tapa: false });
    }
  }
}

/** Microscópio (0,36 m). */
export function microscopio(m: M): void {
  m.mat('liso', 0, { brilho: 0.4 });
  m.bloco([0.16, 0.03, 0.2], [0, 0, 0], PRETO, { tapa: false });
  m.cano([[0, 0.03, -0.07], [0, 0.2, -0.09], [0, 0.28, -0.03]], 0.018, '#e8e8e2', 6);
  m.bloco([0.11, 0.012, 0.11], [0, 0.12, 0.01], PRETO, { faces: 'ftdecb', tapa: false });
  m.em(0, 0.17, 0.02, 0, () => m.cilindro(0.02, 0.024, 0.18, [0, 0, 0], '#e8e8e2', { lados: 8, tapa: false }), -0.35);
}

/** Globo terrestre de mesa. */
export function globo(m: M): void {
  m.mat('liso', 0, { brilho: 0.5 });
  m.cilindro(0.09, 0.07, 0.03, [0, 0, 0], '#6b4526', { lados: 10, tapa: false });
  m.cano([[0, 0.03, 0], [-0.15, 0.1, 0], [-0.17, 0.22, 0], [-0.08, 0.36, 0]], 0.009, '#c9a24a', 4);
  m.torno([[0.002, 0], [0.09, 0.04], [0.135, 0.135], [0.09, 0.23], [0.002, 0.27]], [0, 0.07, 0], '#3f86c4', 12);
  for (const [a, y, s] of [[0.3, 0.2, 0.07], [1.6, 0.17, 0.05], [2.9, 0.22, 0.09], [4.3, 0.16, 0.06]] as const) m.fofo([s, s, 0.02], [Math.sin(a) * 0.12, y, Math.cos(a) * 0.12], '#5f9a4a', { m: 2, tapa: false });
}

const LIVROS = ['#7a1f1a', '#1f3f6a', '#2f6a3a', '#c79a3a', '#5a2f6a', '#d8d0ba', '#b5532c'];
/** Estante de livros dos dois lados (ou só na frente), de aço. */
export function estanteDeLivros(m: M, w: number, h: number, dupla: boolean, semente: number): void {
  const d = dupla ? 0.56 : 0.3;
  m.mat('compensado');
  for (const s of [-1, 1]) m.bloco([0.03, h, d], [s * (w / 2 - 0.015), 0, 0], '#8a5f38');
  m.bloco([w, h, 0.02], [0, 0, dupla ? 0 : -d / 2 + 0.01], '#9a6f48', { faces: 'ftc' });
  const n = Math.round(h / 0.38);
  for (let a = 0; a < n; a++) {
    const y = 0.08 + (a * (h - 0.1)) / n;
    m.mat('compensado', 0, { gira: true });
    m.bloco([w - 0.06, 0.022, d], [0, y, 0], '#9a6f48', { faces: 'ftcb', tapa: false });
    m.mat('liso', 0, { brilho: 0.15 });
    for (const lado of dupla ? [1, -1] : [1]) {
      let x = -w / 2 + 0.05;
      for (let i = 0; x < w / 2 - 0.1; i++) {
        const k = (i * 7 + a * 5 + semente * 3 + (lado > 0 ? 0 : 4)) % 11;
        // blocos de livros da mesma coleção, e de vez em quando um vão
        const g = 0.09 + (k % 4) * 0.045;
        if (k !== 9 && x + g < w / 2 - 0.04) {
          const alt = 0.2 + (k % 3) * 0.035;
          m.bloco([g - 0.006, alt, 0.17], [x + g / 2, y + 0.022, lado * (d / 2 - 0.1)], LIVROS[k % LIVROS.length], { faces: lado > 0 ? 'fdec' : 'tdec', tapa: false });
          m.soPerto(() => {
            const z = lado * (d / 2 - 0.0145);
            const [e, f] = lado > 0 ? [x + 0.006, x + g - 0.008] : [x + g - 0.008, x + 0.006];
            m.quad([e, y + 0.022 + alt * 0.62, z], [f, y + 0.022 + alt * 0.62, z], [f, y + 0.022 + alt * 0.72, z], [e, y + 0.022 + alt * 0.72, z], '#ead9a0');
          });
        }
        x += g;
      }
    }
  }
}

/** Árvore de sombra do pátio (o tronco sai do canteiro). */
export function arvore(m: M, alt: number, raio: number, semente: number): void {
  m.mat('madeira');
  m.torno([[0.34, 0], [0.24, 0.35], [0.19, alt * 0.55], [0.13, alt * 0.8]], [0, 0, 0], '#7a5c40', 9);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.257 + semente;
    m.cano([[0, alt * 0.52, 0], [Math.sin(a) * raio * 0.35, alt * 0.75, Math.cos(a) * raio * 0.35], [Math.sin(a) * raio * 0.65, alt * 0.92, Math.cos(a) * raio * 0.65]], 0.06, '#7a5c40', 5);
  }
  m.mat('tecido');
  const V = ['#3f7a34', '#4f8f3a', '#5c9c42', '#35692d'];
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4 + semente;
    const r = raio * Math.sqrt((i + 0.3) / 13);
    const s = raio * (0.62 - (0.2 * r) / raio);
    m.fofo([s * 1.7, s * 0.95, s * 1.7], [Math.sin(a) * r * 0.8, alt * 0.72 + (1 - r / raio) * raio * 0.5 + ((i * 3) % 4) * 0.14, Math.cos(a) * r * 0.8], V[i % 4], { m: 4, quina: 2.3, tapa: true });
  }
}

/** Mastro com bandeira parada: verde, amarelo e azul, ou as cores dadas. */
export function mastro(m: M, h: number, cores: [Cor, Cor, Cor]): void {
  m.mat('inox');
  m.cano([[0, 0, 0], [0, h, 0]], 0.03, ACO, 7);
  m.mat('tecido');
  const y = h - 0.75;
  const onda = (x: number) => Math.sin(x * 5) * 0.05;
  for (const lado of [1, -1]) {
    m.curva(8, 1, (s, t) => {
      const x = lado > 0 ? s : 1 - s;
      return [[0.03 + x * 1.0, y + t * 0.7 - x * 0.06, onda(x) + lado * 0.004], [0, 0, lado]];
    }, 1, 0.7, cores[0]);
    m.curva(4, 2, (s, t) => {
      const q = lado > 0 ? s : 1 - s;
      const l = 1 - Math.abs(t * 2 - 1);
      const x = 0.5 + (q - 0.5) * 0.84 * l;
      return [[0.03 + x, y + 0.06 + t * 0.58 - x * 0.06, onda(x) + lado * 0.009], [0, 0, lado]];
    }, 1, 0.7, cores[1]);
    m.curva(8, 1, (s, t) => {
      const a = -lado * s * 6.283;
      const x = 0.5 + Math.sin(a) * 0.15 * t;
      return [[0.03 + x, y + 0.35 + Math.cos(a) * 0.15 * t - x * 0.06, onda(x) + lado * 0.014], [0, 0, lado]];
    }, 1, 0.3, cores[2]);
  }
}

/** Grade baixa de ferro (1 m), ao longo de x. */
export function grade(m: M, w: number, cor: Cor): void {
  m.mat('liso', 0, { brilho: 0.3 });
  for (const y of [0.98, 0.12]) m.cano([[-w / 2, y, 0], [w / 2, y, 0]], 0.024, cor, 6);
  const n = Math.max(2, Math.round(w / 0.2));
  for (let i = 0; i <= n; i++) m.cano([[-w / 2 + (i * w) / n, i % 8 ? 0.12 : 0, 0], [-w / 2 + (i * w) / n, 0.98, 0]], i % 8 ? 0.009 : 0.024, cor, i % 8 ? 3 : 6);
}

/** Bloco de saída da piscina, com o número da raia. */
export function blocoDeSaida(m: M): void {
  m.mat('liso', 0, { brilho: 0.3 });
  m.bloco([0.55, 0.38, 0.5], [0, 0, 0], '#f0f2ee');
  m.mat('borracha');
  m.em(0, 0.38, 0, 0, () => m.bloco([0.55, 0.04, 0.56], [0, 0, 0], '#2f6fa8', { faces: 'ftdec' }), 0.09);
}

/** Bebedouro de inox comprido, com `n` torneiras; encosta em -z. */
export function bebedouroComprido(m: M, n: number): void {
  const w = n * 0.5;
  m.mat('inox');
  m.bloco([w, 0.85, 0.42], [0, 0, 0], ACO);
  m.bloco([w, 0.4, 0.06], [0, 0.85, -0.18], ACO, { faces: 'fdec', tapa: false });
  m.bloco([w - 0.08, 0.004, 0.28], [0, 0.85, 0.03], '#8f999e', { faces: 'c', tapa: false });
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.5;
    m.cano([[x, 1.05, -0.15], [x, 1.08, -0.04], [x, 1.0, 0]], 0.014, '#e8ecee', 5);
    m.bloco([0.05, 0.03, 0.03], [x, 1.1, -0.1], '#2f6fb5', { faces: 'ftdec', tapa: false });
  }
}

/** Ponta da cobertura do corredor vista do pátio: beiral de telha que sobe para longe. `w` ao longo de x; o pátio é +z. */
export function beiral(m: M, w: number): void {
  m.mat('liso', 0, { brilho: 0.1 });
  const n = Math.round(w / 0.26);
  // a telha: ondas de barro subindo para trás
  m.curva(n * 4, 3, (s, t) => {
    const x = -w / 2 + s * w;
    const o = Math.cos(s * n * 6.283);
    return [[x, 0.12 + t * 1.35 + o * 0.045, 0.55 - t * 4.2], [Math.sin(s * n * 6.283) * 0.6, 0.76, 0.24]];
  }, w, 4.4, '#b5613a', (s, t) => 0.82 + 0.18 * Math.cos(s * n * 6.283) + 0.05 * Math.sin(t * 40));
  m.mat('madeira', 0, { gira: true });
  m.bloco([w, 0.14, 0.05], [0, -0.04, 0.45], '#7a5236', { faces: 'ftb', tapa: false });
  m.bloco([w, 0.03, 0.5], [0, 0.0, 0.2], '#8a6242', { faces: 'b', tapa: false });
}

/** Cavalete de pintura com uma tela (as cores são as do quadro). */
export function cavalete(m: M, cores: Cor[]): void {
  m.mat('madeira');
  for (const s of [-1, 1]) m.cano([[s * 0.3, 0, 0.18], [s * 0.05, 1.7, -0.05]], 0.017, '#a87a4e', 4);
  m.cano([[0, 0, -0.45], [0, 1.6, -0.07]], 0.017, '#a87a4e', 4);
  m.bloco([0.6, 0.03, 0.08], [0, 0.78, 0.1], '#a87a4e', { tapa: false });
  m.em(0, 0.81, 0.09, 0, () => {
    m.mat('tecido');
    m.bloco([0.62, 0.5, 0.025], [0, 0, 0], '#faf7ee', { faces: 'ftdec' });
    m.mat('liso');
    cores.forEach((c, i) => m.quad([-0.27, 0.04 + (i * 0.42) / cores.length, 0.0135], [0.27, 0.04 + (i * 0.42) / cores.length, 0.0135], [0.27, 0.04 + ((i + 1) * 0.42) / cores.length, 0.0135], [-0.27, 0.04 + ((i + 1) * 0.42) / cores.length, 0.0135], c));
  }, -0.12);
}

/** Bandeja da merenda: prato, copo e fruta (0,36 m). */
export function bandejaDaMerenda(m: M): void {
  m.mat('liso', 0, { brilho: 0.4 });
  m.bloco([0.4, 0.02, 0.28], [0, 0, 0], '#e0a030', { tapa: false });
  m.cilindro(0.1, 0.11, 0.02, [-0.06, 0.02, 0], '#f6f4ec', { lados: 14, tapa: false });
  m.cilindro(0.075, 0.05, 0.03, [-0.08, 0.035, 0.01], '#8a4a2a', { lados: 10, tapa: false });
  m.cilindro(0.045, 0.03, 0.03, [-0.02, 0.035, -0.03], '#f6efdc', { lados: 8, tapa: false });
  m.cilindro(0.03, 0.035, 0.1, [0.13, 0.02, -0.06], '#e8b03a', { lados: 8, tapa: false });
  m.fofo([0.06, 0.06, 0.06], [0.13, 0.02, 0.07], '#c0392b', { m: 3, quina: 2.4, tapa: false });
}

/** Latão de lixo de 200 litros, amassado, com sacos saindo por cima. */
export function latao(m: M, cor: Cor, cheio = true): void {
  m.mat('liso', 0, { brilho: 0.25 });
  m.torno([[0.27, 0], [0.29, 0.03], [0.285, 0.28], [0.3, 0.3], [0.285, 0.32], [0.285, 0.58], [0.3, 0.6], [0.285, 0.62], [0.29, 0.88], [0.3, 0.9], [0.27, 0.9], [0.265, 0.7]], [0, 0, 0], cor, 14);
  m.disco(0.27, [0, 0.72, 0], '#1a1a1e', 12);
  if (cheio) for (let i = 0; i < 3; i++) m.fofo([0.3, 0.3, 0.3], [Math.sin(i * 2.1) * 0.1, 0.72, Math.cos(i * 2.1) * 0.1], ['#1d1d1f', '#2a2a30', '#2c4a7a'][i], { m: 3, quina: 2.2, tapa: false });
  m.tapa(-0.24, 0, -0.24, 0.24, 0.85, 0.24);
}

/** Caçamba de lixo de ferro com tampa, da altura do peito: dá para se esconder atrás. */
export function cacamba(m: M, cor: Cor): void {
  m.mat('liso', 0, { brilho: 0.2 });
  m.bloco([1.9, 0.95, 1.0], [0, 0.18, 0], cor);
  for (const x of [-0.7, -0.23, 0.23, 0.7]) m.bloco([0.06, 0.85, 0.05], [x, 0.22, 0.51], cor, { faces: 'ftdec', tapa: false });
  m.bloco([2.0, 0.08, 1.1], [0, 1.1, 0], '#2b2e31');
  m.em(0, 1.18, -0.45, 0, () => m.bloco([1.94, 0.05, 1.05], [0, 0, 0.5], '#33383c'), -0.22);
  for (const s of [-1, 1]) for (const z of [-0.38, 0.38]) m.cilindro(0.09, 0.09, 0.16, [s * 0.8, 0.01, z], '#141414', { lados: 10, tapa: false });
}

/** Bicicletário com `n` vagas e algumas bicicletas paradas. */
export function bicicletario(m: M, n: number): void {
  m.mat('inox');
  const w = n * 0.42;
  m.cano([[-w / 2, 0.05, 0], [w / 2, 0.05, 0]], 0.02, ACO, 5);
  m.cano([[-w / 2, 0.05, 0.45], [w / 2, 0.05, 0.45]], 0.02, ACO, 5);
  for (let i = 0; i <= n; i++) m.cano([[-w / 2 + i * 0.42, 0.05, 0.45], [-w / 2 + i * 0.42, 0.42, 0.3], [-w / 2 + i * 0.42, 0.42, 0.12], [-w / 2 + i * 0.42, 0.05, 0]], 0.012, ACO, 4);
  const C = ['#c0392b', '#2c63b8', '#1d1d1f', '#2f8f3a'];
  for (let i = 0; i < n; i++) {
    if (i % 3 === 2) continue;
    const x = -w / 2 + (i + 0.5) * 0.42;
    const roda = (z: number) => m.cano(Array.from({ length: 15 }, (_, k) => [x, 0.33 + Math.sin(k * 0.4488) * 0.31, z + Math.cos(k * 0.4488) * 0.31] as [number, number, number]), 0.018, '#17181a', 4);
    roda(0.25);
    roda(1.28);
    const c = C[i % 4];
    m.mat('liso', 0, { brilho: 0.4 });
    m.cano([[x, 0.33, 1.28], [x, 0.78, 1.05], [x, 0.8, 0.48], [x, 0.33, 0.85], [x, 0.78, 1.05]], 0.017, c, 5);
    m.cano([[x, 0.33, 1.28], [x, 0.33, 0.85]], 0.012, c, 4);
    m.cano([[x, 0.33, 0.25], [x, 0.95, 0.5]], 0.016, c, 5);
    m.cano([[x - 0.25, 1.0, 0.56], [x, 0.95, 0.5], [x + 0.25, 1.0, 0.56]], 0.013, ACO, 5);
    m.bloco([0.14, 0.05, 0.24], [x, 0.86, 1.1], '#1d1d1f', { tapa: false });
    m.mat('inox');
  }
}
