import type { V3 } from '../city/malha';
import { LATA, PACOTE } from './embalagens';
import { COMIDA, PAINEL, PANO, QUADRO, TELA } from './figuras';
import { LUMINARIA, OPACO, TELA_ACESA, VITRINE, type Cor, type Molde } from './molde';
import type { Material } from './texturas';

/**
 * Móveis e aparelhos dos interiores. Todos nascem no chão, com o meio na origem e a frente para +z:
 * use `m.em(x, y, z, giro, ...)` para pôr no lugar.
 */

type M = Molde;
const INOX = '#dfe3e6';
const PRETO = '#22242a';

// ------------------------------------------------------------------ balcões e prateleiras

/** Balcão: base recuada, corpo com almofadas de madeira (ou lisa, de azulejo) e tampo com beirada. */
export function balcao(m: M, w: number, d: number, h: number, corpo: [Material, Cor], tampo: [Material, Cor], o: { almofadas?: boolean; friso?: Cor; costas?: boolean } = {}): void {
  m.mat('liso');
  m.bloco([w - 0.06, 0.09, d - 0.1], [0, 0, -0.01], '#2d2723', { faces: 'fde', tapa: false });
  m.mat(corpo[0]);
  m.bloco([w, h - 0.13, d], [0, 0.09, 0], corpo[1], { faces: o.costas === false ? 'fde' : 'fdet' });
  if (o.almofadas) {
    const n = Math.max(1, Math.round(w / 0.7));
    const p = w / n;
    m.mat(corpo[0]);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + p * (i + 0.5);
      const [a, b] = [p - 0.14, h - 0.42];
      // moldura em volta de cada painel
      for (const [mx, my, mw, mh] of [[0, b / 2 + 0.03, a, 0.05], [0, -b / 2 - 0.03, a, 0.05], [-a / 2, 0, 0.05, b + 0.1], [a / 2, 0, 0.05, b + 0.1]]) {
        m.bloco([mw, mh, 0.018], [x + mx, 0.09 + (h - 0.13) / 2 + my - mh / 2, d / 2 + 0.009], corpo[1], { faces: 'fcdeb', tapa: false });
      }
    }
  }
  m.mat(tampo[0], 0, { gira: true });
  m.bloco([w + 0.06, 0.04, d + 0.1], [0, h - 0.04, 0.01], tampo[1], { faces: 'ftdecb', tapa: false });
  if (o.friso) {
    m.mat('inox');
    m.bloco([w + 0.066, 0.026, 0.006], [0, h - 0.034, d / 2 + 0.062], o.friso, { faces: 'f', tapa: false });
  }
}

/** Estante encostada na parede (fundo em -z): laterais, fundo e tábuas nas alturas `ys`. */
export function estante(m: M, w: number, d: number, h: number, ys: number[], mat: Material, cor: Cor, o: { fundo?: Cor | null; divisorias?: number } = {}): void {
  m.mat(mat);
  m.bloco([0.035, h, d], [-w / 2 + 0.0175, 0, 0], cor);
  m.bloco([0.035, h, d], [w / 2 - 0.0175, 0, 0], cor);
  for (let i = 1; i <= (o.divisorias ?? 0); i++) m.bloco([0.03, h, d - 0.01], [-w / 2 + (w * i) / ((o.divisorias ?? 0) + 1), 0, -0.005], cor);
  if (o.fundo !== null) m.quad([-w / 2, 0, -d / 2 + 0.012], [w / 2, 0, -d / 2 + 0.012], [w / 2, h, -d / 2 + 0.012], [-w / 2, h, -d / 2 + 0.012], o.fundo ?? cor, 0.85);
  m.mat(mat, 0, { gira: true });
  for (const y of ys) {
    m.bloco([w - 0.07, 0.025, d - 0.02], [0, y, 0], cor, { faces: 'fcb', tapa: false });
    m.tapa(-w / 2 + 0.04, y + 0.004, -d / 2, w / 2 - 0.04, y + 0.021, d / 2 - 0.03);
  }
}

/** Etiquetas de preço na beirada da tábua. */
export function etiquetas(m: M, x0: number, x1: number, y: number, z: number, n: number): void {
  m.mat('liso');
  m.soPerto(() => {
    for (let i = 0; i < n; i++) {
      const x = x0 + ((x1 - x0) * (i + 0.5)) / n;
      m.miudo(x, y, z, [0, 0.2, 1], () => m.quad([x - 0.032, y - 0.018, z], [x + 0.032, y - 0.018, z], [x + 0.032, y + 0.018, z], [x - 0.032, y + 0.018, z], i % 4 === 1 ? '#f7dd4a' : '#fbfaf3'));
    }
  });
}

// ------------------------------------------------------------------ mesas e assentos

/** Cadeira de plástico de bar, com braço e encosto vazado. O assento fica a 0,44 m. */
export function cadeiraPlastica(m: M, cor: Cor): void {
  m.mat('liso', 0, { brilho: 0.3 });
  // assento levemente fundo
  m.curva(3, 3, (s, t) => {
    const x = (s - 0.5) * 0.46;
    const z = (0.5 - t) * 0.44;
    return [[x, 0.44 - 0.02 * Math.cos(x * 6) - (t < 0.1 ? 0.012 : 0), z], [x * 0.5, 0.97, 0.05]];
  }, 0.46, 0.44, cor);
  m.quad([0.23, 0.425, 0.22], [-0.23, 0.425, 0.22], [-0.23, 0.425, -0.22], [0.23, 0.425, -0.22], cor, 0.7);
  // encosto: arco e ripas
  const enc = (x: number, y: number): V3 => [x, y, -0.2 - (y - 0.44) * 0.22 - 0.05 * (1 - (x / 0.24) ** 2)];
  const faixa = (xa: number, xb: number, y0: number, y1: number) => {
    const [a, b, c, d] = [enc(xa, y0), enc(xb, y0), enc(xb, y1), enc(xa, y1)];
    m.quad(a, b, c, d, cor);
    m.quad([b[0], b[1], b[2] - 0.012], [a[0], a[1], a[2] - 0.012], [d[0], d[1], d[2] - 0.012], [c[0], c[1], c[2] - 0.012], cor, 0.86);
  };
  for (let i = 0; i < 5; i++) faixa(-0.2 + i * 0.084, -0.2 + i * 0.084 + 0.056, 0.46, 0.78);
  for (let i = 0; i < 4; i++) faixa(-0.225 + i * 0.1125, -0.225 + (i + 1) * 0.1125, 0.77, 0.86);
  for (const s of [-1, 1]) {
    // braço e pernas
    m.cano([[s * 0.24, 0.8, -0.27], [s * 0.265, 0.66, -0.2], [s * 0.27, 0.64, 0.1], [s * 0.255, 0.6, 0.2], [s * 0.245, 0.42, 0.2]], 0.017, cor, 4);
    m.cano([[s * 0.225, 0.43, 0.19], [s * 0.25, 0, 0.23]], 0.02, cor, 4);
    m.cano([[s * 0.225, 0.45, -0.19], [s * 0.25, 0, -0.27]], 0.02, cor, 4);
  }
  m.tapa(-0.2, 0.41, -0.2, 0.2, 0.43, 0.2);
}

/** Mesa de plástico quadrada, com o pé em x. Tampo a 0,72 m. */
export function mesaPlastica(m: M, cor: Cor, w = 0.72): void {
  m.mat('liso', 0, { brilho: 0.35 });
  m.bloco([w, 0.035, w], [0, 0.685, 0], cor, { faces: 'ftdecb' });
  const p = w / 2 - 0.06;
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) m.cano([[x * p, 0.69, z * p], [x * (p + 0.03), 0, z * (p + 0.03)]], 0.024, cor, 4);
}

/** Cadeira de madeira com assento de palha. Assento a 0,45 m. */
export function cadeiraMadeira(m: M, cor: Cor, palha = true): void {
  m.mat('madeira');
  for (const s of [-1, 1]) {
    m.cano([[s * 0.19, 0, 0.18], [s * 0.185, 0.44, 0.17]], 0.019, cor, 4);
    m.cano([[s * 0.19, 0, -0.2], [s * 0.185, 0.45, -0.18], [s * 0.18, 0.92, -0.25]], 0.019, cor, 4);
    m.cano([[s * 0.187, 0.2, 0.17], [s * 0.187, 0.2, -0.18]], 0.011, cor, 4);
  }
  m.cano([[-0.187, 0.27, 0.17], [0.187, 0.27, 0.17]], 0.011, cor, 4);
  m.mat('madeira', 0, { gira: true });
  for (const [y, h] of [[0.6, 0.06], [0.73, 0.06], [0.85, 0.08]]) {
    const z = -0.18 - (y - 0.45) * 0.15;
    m.bloco([0.36, h, 0.018], [0, y, z], cor, { faces: 'ftcb', tapa: false });
  }
  m.mat(palha ? 'palha' : 'madeira');
  m.bloco([0.41, 0.03, 0.4], [0, 0.43, 0], palha ? '#e6d2a4' : cor, { faces: 'ftdecb' });
}

/** Banquinho redondo de madeira ou de ferro com assento estofado. */
export function tamborete(m: M, h: number, assento: [Material, Cor], pe: Cor, r = 0.16): void {
  m.mat('liso', 0, { brilho: 0.5 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.78;
    m.cano([[Math.sin(a) * r * 0.75, h - 0.03, Math.cos(a) * r * 0.75], [Math.sin(a) * r * 1.2, 0, Math.cos(a) * r * 1.2]], 0.013, pe, 4);
  }
  const arg = Array.from({ length: 9 }, (_, i): V3 => [Math.sin((i / 8) * 6.283) * r * 1.02, h * 0.35, Math.cos((i / 8) * 6.283) * r * 1.02]);
  m.cano(arg, 0.008, pe, 4);
  m.mat(assento[0]);
  m.cilindro(r, r * 0.97, 0.05, [0, h - 0.05, 0], assento[1], { lados: 12, fundo: true });
}

/** Mesa de madeira com quatro pés e saia. Tampo na altura `h`. */
export function mesaMadeira(m: M, w: number, d: number, h: number, cor: Cor, toalha: number | null = null): void {
  m.mat('madeira', 0, { gira: true });
  m.bloco([w, 0.035, d], [0, h - 0.035, 0], cor, { faces: 'ftdecb' });
  m.bloco([w - 0.12, 0.08, d - 0.12], [0, h - 0.115, 0], cor, { faces: 'ftde', tapa: false });
  m.mat('madeira');
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) m.bloco([0.055, h - 0.035, 0.055], [x * (w / 2 - 0.07), 0, z * (d / 2 - 0.07)], cor, { faces: 'ftde', tapa: false });
  if (toalha !== null) toalhaDeMesa(m, w, d, h, toalha);
}

/** Toalha caindo nas beiradas. */
export function toalhaDeMesa(m: M, w: number, d: number, h: number, pano: number, cai = 0.16): void {
  m.mat('panos', pano, { brilho: 0 });
  const [x, z] = [w / 2 + 0.012, d / 2 + 0.012];
  const y = h + 0.004;
  m.quad([-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z], '#ffffff');
  m.barra(cai / (w + d) * 2, () => {
    for (const [a, b] of [[[-x, z], [x, z]], [[x, z], [x, -z]], [[x, -z], [-x, -z]], [[-x, -z], [-x, z]]]) {
      m.quad([a[0] * 1.02, y - cai, a[1] * 1.02], [b[0] * 1.02, y - cai, b[1] * 1.02], [b[0], y, b[1]], [a[0], y, a[1]], '#ffffff', 0.92);
    }
  });
}

// ------------------------------------------------------------------ eletrodomésticos

/** Freezer horizontal (sem a tampa, que se mexe): paredes, borda e o adesivo na frente. */
export function freezer(m: M, w: number, d: number, h: number, cor: Cor, adesivo = PAINEL.picole): void {
  m.mat('liso', 0, { brilho: 0.35 });
  m.bloco([w - 0.08, 0.06, d - 0.08], [0, 0, 0], '#2b2b2e', { faces: 'ftde', tapa: false });
  m.bloco([w, h - 0.06, d], [0, 0.06, 0], cor, { faces: 'ftde' });
  // borda e o buraco de dentro
  const e = 0.05;
  const [x, z] = [w / 2, d / 2];
  for (const [a, b, c, f] of [[-x, x, z - e, z], [-x, x, -z, -z + e], [-x, -x + e, -z + e, z - e], [x - e, x, -z + e, z - e]]) m.quad([a, h, f], [b, h, f], [b, h, c], [a, h, c], '#d5d8d8');
  const fundo = h - 0.3;
  m.quad([-x + e, fundo, z - e], [x - e, fundo, z - e], [x - e, fundo, -z + e], [-x + e, fundo, -z + e], '#dfe9ee');
  m.quad([x - e, fundo, -z + e], [x - e, h, -z + e], [x - e, h, z - e], [x - e, fundo, z - e], '#e8f0f4');
  m.quad([-x + e, fundo, z - e], [-x + e, h, z - e], [-x + e, h, -z + e], [-x + e, fundo, -z + e], '#e8f0f4');
  m.quad([-x + e, fundo, -z + e], [x - e, fundo, -z + e], [x - e, h, -z + e], [-x + e, h, -z + e], '#e8f0f4');
  m.quad([x - e, fundo, z - e], [-x + e, fundo, z - e], [-x + e, h, z - e], [x - e, h, z - e], '#e8f0f4');
  m.mat('paineis', adesivo);
  const q = Math.min(w * 0.72, 1.1);
  m.quad([-q / 2, h * 0.28, z + 0.003], [q / 2, h * 0.28, z + 0.003], [q / 2, h * 0.86, z + 0.003], [-q / 2, h * 0.86, z + 0.003], '#ffffff');
  m.mat('paineis', PAINEL.grade);
  m.quad([x - 0.3, 0.1, z + 0.003], [x - 0.06, 0.1, z + 0.003], [x - 0.06, 0.22, z + 0.003], [x - 0.3, 0.22, z + 0.003], '#c9c9c6');
}

/** Geladeira de bebidas com porta de vidro (o vidro vai em `vidro`): prateleiras, garrafas e o letreiro aceso. */
export function geladeiraDeVidro(m: M, vidro: M, w: number, d: number, h: number, bebidas: (m: M, x0: number, x1: number, y: number, z: number, i: number) => void, porta = true): void {
  m.mat('liso', 0, { brilho: 0.35 });
  const z = d / 2;
  const cor = '#e9ecec';
  m.bloco([w, h, 0.05], [0, 0, -z + 0.025], cor, { faces: 'f' });
  m.bloco([0.05, h, d], [-w / 2 + 0.025, 0, 0], cor, { faces: 'fde' });
  m.bloco([0.05, h, d], [w / 2 - 0.025, 0, 0], cor, { faces: 'fde' });
  m.bloco([w - 0.1, 0.22, d], [0, 0, 0], '#2f3338', { faces: 'fc' });
  m.bloco([w, 0.03, d], [0, h - 0.03, 0], cor, { faces: 'ftdec' });
  m.aceso(VITRINE, () => {
    m.mat('paineis', PAINEL.geladeira);
    m.quad([-w / 2, h - 0.3, z + 0.012], [w / 2, h - 0.3, z + 0.012], [w / 2, h, z + 0.012], [-w / 2, h, z + 0.012], '#ffffff');
    m.mat('liso');
    m.bloco([0.03, h - 0.62, 0.03], [-w / 2 + 0.07, 0.26, z - 0.09], '#f4fbff', { faces: 'fdt', tapa: false });
  });
  m.mat('paineis', PAINEL.grade);
  m.quad([-w / 2 + 0.04, 0.03, z + 0.004], [w / 2 - 0.04, 0.03, z + 0.004], [w / 2 - 0.04, 0.19, z + 0.004], [-w / 2 + 0.04, 0.19, z + 0.004], '#8f9294');
  const n = Math.floor((h - 0.55) / 0.37);
  for (let i = 0; i < n; i++) {
    const y = 0.24 + i * 0.37;
    m.mat('inox');
    m.bloco([w - 0.1, 0.012, d - 0.14], [0, y, -0.02], '#c6ccd0', { faces: 'fcb', tapa: false });
    bebidas(m, -w / 2 + 0.08, w / 2 - 0.08, y + 0.012, z - 0.17, i);
  }
  if (!porta) return;
  vidro.em(0, 0.22, z + 0.02, 0, () => vidro.em(-w / 2 + 0.02, (h - 0.52) / 2, 0, -Math.PI / 2, () => portaDeVidro(vidro, w - 0.04, h - 0.54)));
}

/** Porta de vidro com moldura: a dobradiça fica na origem e a folha vai para +z; a frente é -x. */
export function portaDeVidro(m: M, w: number, h: number): void {
  const e = 0.03;
  m.mat('liso', 0, { brilho: 0.9 });
  m.quad([-0.004, -h / 2, e], [-0.004, -h / 2, w - e], [-0.004, h / 2, w - e], [-0.004, h / 2, e], '#dff0f4');
  // (moldura e puxador: opacos, na mesma malha)
  m.aceso(OPACO, () => {
    m.mat('liso', 0, { brilho: 0.4 });
    for (const [y, a, l, c] of [[-h / 2, h, e, 0], [-h / 2, h, e, w - e], [-h / 2, e, w, 0], [h / 2 - e, e, w, 0]]) m.bloco([0.022, a, l], [0, y, c + l / 2], '#c9cdcf', { faces: 'ftdecb', tapa: false });
    m.bloco([0.03, 0.3, 0.02], [-0.03, -0.15, w - 0.05], '#2a2c30', { faces: 'ftdecb', tapa: false });
  });
}

/** Caixa registradora com o visor para o freguês. */
export function caixaRegistradora(m: M): void {
  m.mat('liso', 0, { brilho: 0.25 });
  m.bloco([0.4, 0.11, 0.42], [0, 0, 0], '#5a5f66', { faces: 'ftdec' });
  m.bloco([0.36, 0.014, 0.01], [0, 0.03, 0.215], '#2a2c30', { faces: 'f', tapa: false });
  m.em(0, 0.11, -0.02, 0, () => {
    m.quad([-0.17, 0, 0.17], [0.17, 0, 0.17], [0.17, 0.12, -0.08], [-0.17, 0.12, -0.08], '#c9c6ba');
    m.quad([0.17, 0, 0.17], [0.17, 0, -0.08], [0.17, 0.12, -0.08], [0.17, 0.12, -0.08], '#b9b6aa');
    m.quad([-0.17, 0, -0.08], [-0.17, 0, 0.17], [-0.17, 0.12, -0.08], [-0.17, 0.12, -0.08], '#b9b6aa');
    m.mat('paineis', PAINEL.teclado);
    m.quad([-0.13, 0.03, 0.115], [0.05, 0.03, 0.115], [0.05, 0.105, -0.04], [-0.13, 0.105, -0.04], '#ffffff');
  });
  m.mat('liso');
  m.bloco([0.05, 0.2, 0.05], [0.08, 0.2, -0.12], '#8f8c82', { faces: 'ftde', tapa: false });
  m.bloco([0.2, 0.09, 0.06], [0.08, 0.38, -0.12], '#3a3d42', { faces: 'ftdec', tapa: false });
  m.aceso(TELA_ACESA, () => {
    m.mat('telas', TELA.visor);
    m.quad([0.17, 0.395, -0.152], [-0.01, 0.395, -0.152], [-0.01, 0.455, -0.152], [0.17, 0.455, -0.152], '#ffffff');
  });
}

/** Balança de balcão com ponteiro. */
export function balanca(m: M, cor: Cor): void {
  m.mat('liso', 0, { brilho: 0.45 });
  m.bloco([0.3, 0.09, 0.26], [0, 0, 0], cor, { faces: 'ftdec' });
  m.bloco([0.26, 0.27, 0.07], [0, 0.09, -0.08], cor, { faces: 'ftdec', tapa: false });
  m.mat('quadros', QUADRO.relogio);
  m.disco2(0.105, [0, 0.235, -0.042], '#ffffff');
  m.mat('inox');
  m.bloco([0.05, 0.05, 0.05], [0, 0.09, 0.05], INOX, { faces: 'ftde', tapa: false });
  m.torno([[0.02, 0], [0.13, 0.012], [0.165, 0.03]], [0, 0.135, 0.05], INOX, 12);
}

/** Ventilador de teto, sem as pás. */
export function hasteDeVentilador(m: M, h: number): void {
  m.mat('liso', 0, { brilho: 0.4 });
  m.cilindro(0.012, 0.012, h, [0, 0, 0], '#d9d6cc', { lados: 6, tampa: false });
  m.cilindro(0.06, 0.03, 0.05, [0, h - 0.05, 0], '#d9d6cc', { lados: 8, tampa: false });
  m.torno([[0.02, -0.06], [0.1, -0.05], [0.115, 0], [0.08, 0.05], [0.02, 0.06]], [0, 0, 0], '#d9d6cc', 10);
}

export function pasDeVentilador(m: M, cor: Cor): void {
  for (let i = 0; i < 3; i++) {
    m.em(0, -0.03, 0, (i * Math.PI * 2) / 3, () => {
      m.mat('liso', 0, { brilho: 0.4 });
      m.bloco([0.2, 0.012, 0.035], [0.18, 0, 0], '#d9d6cc', { faces: 'ftcb', tapa: false });
      m.mat('madeira', 0, { gira: true });
      m.em(0.45, 0.008, 0, 0, () => m.bloco([0.42, 0.01, 0.13], [0, 0, 0], cor, { faces: 'ftdecb', tapa: false }), 0.16);
    });
  }
}

/** Luminária tubular. */
export function tubo(m: M): void {
  m.mat('liso');
  m.miudo(0, -0.7, 0, [0, 1, 0], () => m.bloco([1.28, 0.05, 0.1], [0, 0.01, 0], '#eceae2', { faces: 'ftdeb', tapa: false }));
  m.aceso(LUMINARIA, () => m.cano([[-0.58, -0.025, 0], [0.58, -0.025, 0]], 0.018, '#ffffff', 6));
}

// ------------------------------------------------------------------ miudezas

/** Quadro, cartaz ou calendário na parede (o meio na origem, virado para +z). */
export function quadro(m: M, id: number, w: number, h: number, folha: Material = 'quadros'): void {
  m.mat(folha, id);
  m.quad([-w / 2, -h / 2, 0.012], [w / 2, -h / 2, 0.012], [w / 2, h / 2, 0.012], [-w / 2, h / 2, 0.012], '#ffffff');
  m.mat('liso');
  m.bloco([w, h, 0.011], [0, -h / 2, 0.0055], '#d9d4c6', { faces: 'cdeb', tapa: false });
}

/** Saco grande de mercadoria, com a boca aberta mostrando os grãos. */
export function sacoAberto(m: M, r: number, h: number, pano: Cor, graos: number): void {
  m.mat('tecido');
  m.torno([[r * 0.86, 0], [r * 1.04, h * 0.25], [r, h * 0.62], [r * 0.94, h * 0.86], [r * 1.06, h * 0.92], [r * 1.02, h]], [0, 0, 0], pano, 12);
  m.mat('comida', graos, { brilho: 0 });
  m.torno([[r * 0.98, h * 0.9], [r * 0.5, h * 0.99], [0.001, h * 1.05]], [0, 0, 0], '#ffffff', 12);
  m.tapa(-r * 0.8, 0, -r * 0.8, r * 0.8, h * 0.9, r * 0.8);
}

/** Fardo ou saco deitado. */
export function sacoDeitado(m: M, w: number, h: number, d: number, cor: Cor, rotulo: number): void {
  m.mat('tecido');
  m.fofo([w, h, d], [0, 0, 0], cor, { m: 4, quina: 3.4 });
  m.mat('pacotes', rotulo);
  m.quad([-w * 0.3, h * 0.24, d / 2 + 0.002], [w * 0.3, h * 0.24, d / 2 + 0.002], [w * 0.3, h * 0.8, d / 2 - 0.012], [-w * 0.3, h * 0.8, d / 2 - 0.012], '#ffffff');
}

/** Garrafão de água de 20 litros. */
export function garrafao(m: M): void {
  m.mat('liso', 0, { brilho: 0.6 });
  m.torno([[0.12, 0], [0.135, 0.02], [0.135, 0.1], [0.127, 0.115], [0.135, 0.13], [0.135, 0.23], [0.127, 0.245], [0.135, 0.26], [0.13, 0.33], [0.06, 0.4], [0.034, 0.42]], [0, 0, 0], '#6fb4dc', 12);
  m.cilindro(0.036, 0.036, 0.04, [0, 0.42, 0], '#1f63b5', { lados: 8 });
  m.tapa(-0.1, 0, -0.1, 0.1, 0.35, 0.1);
}

/** Engradado de plástico com as garrafas (só os gargalos aparecem). */
export function engradado(m: M, cor: Cor, garrafas = true): void {
  m.mat('liso', 0, { brilho: 0.2 });
  const [w, d, h] = [0.36, 0.5, 0.29];
  m.bloco([w, h, d], [0, 0, 0], cor, { faces: 'ftde' });
  // rasgos nas laterais e frisos
  const furo = '#2c1410';
  for (const [y0, y1] of [[0.05, 0.1], [0.12, 0.17]]) for (let i = 0; i < 4; i++) {
    const z = -d / 2 + 0.07 + i * 0.12;
    for (const s of [1, -1]) m.quad([s * (w / 2 + 0.002), y0, z + (s > 0 ? 0.08 : 0)], [s * (w / 2 + 0.002), y0, z + (s > 0 ? 0 : 0.08)], [s * (w / 2 + 0.002), y1, z + (s > 0 ? 0 : 0.08)], [s * (w / 2 + 0.002), y1, z + (s > 0 ? 0.08 : 0)], furo);
  }
  for (const s of [1, -1]) {
    m.quad([-0.07 * s, 0.2, s * (d / 2 + 0.002)], [0.07 * s, 0.2, s * (d / 2 + 0.002)], [0.07 * s, 0.25, s * (d / 2 + 0.002)], [-0.07 * s, 0.25, s * (d / 2 + 0.002)], furo);
    for (const x of [-0.1, 0.02]) m.quad([(x + 0) * s, 0.06, s * (d / 2 + 0.002)], [(x + 0.08) * s, 0.06, s * (d / 2 + 0.002)], [(x + 0.08) * s, 0.16, s * (d / 2 + 0.002)], [x * s, 0.16, s * (d / 2 + 0.002)], furo);
  }
  m.quad([-w / 2, h - 0.05, d / 2], [w / 2, h - 0.05, d / 2], [w / 2, h - 0.05, -d / 2], [-w / 2, h - 0.05, -d / 2], '#2a1a14');
  m.quad([-w / 2, h, d / 2], [w / 2, h, d / 2], [w / 2, h - 0.001, d / 2 - 0.02], [-w / 2, h - 0.001, d / 2 - 0.02], cor);
  if (!garrafas) return;
  m.mat('liso', 0, { brilho: 0.7 });
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 6; j++) {
      const [x, z] = [-w / 2 + 0.05 + i * 0.087, -d / 2 + 0.05 + j * 0.08];
      m.miudo(x, h + 0.05, z, [0, 1, 0], () => {
        m.cilindro(0.024, 0.013, 0.07, [x, h - 0.05, z], '#5a3312', { lados: 5, tampa: false, tapa: false });
        m.disco(0.015, [x, h + 0.021, z], '#d8b23a', 5);
      });
    }
  }
}

/** Lixeira de plástico com saco. */
export function lixeira(m: M, cor: Cor, r = 0.17, h = 0.42): void {
  m.mat('liso', 0, { brilho: 0.2 });
  m.torno([[r * 0.8, 0], [r, h], [r * 1.05, h], [r * 1.05, h - 0.03]], [0, 0, 0], cor, 12);
  m.disco(r * 0.96, [0, h - 0.08, 0], '#1a1a1e', 12);
  m.tapa(-r * 0.7, 0, -r * 0.7, r * 0.7, h - 0.1, r * 0.7);
}

/** Vaso com planta de folha comprida (espada-de-são-jorge). */
export function planta(m: M, h = 0.7): void {
  m.mat('caquinho');
  m.torno([[0.1, 0], [0.15, 0.22], [0.165, 0.24], [0.165, 0.27], [0.14, 0.27]], [0, 0, 0], '#e8a07a', 10);
  m.mat('tecido');
  m.disco(0.14, [0, 0.25, 0], '#4a3222', 8);
  m.mat('compensado');
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4;
    const r = 0.02 + (i % 4) * 0.022;
    const [cx, cz] = [Math.sin(a) * r, Math.cos(a) * r];
    const alt = h * (0.6 + 0.4 * ((i * 0.618) % 1));
    const [ox, oz] = [Math.sin(a) * alt * 0.22, Math.cos(a) * alt * 0.22];
    const [px, pz] = [Math.cos(a) * 0.024, -Math.sin(a) * 0.024];
    m.miudo(cx + ox, 0.25 + alt * 0.6, cz + oz, [Math.sin(a), 0.4, Math.cos(a)], () => {
      for (const v of [1, -1]) {
        m.quad([cx - px * v, 0.24, cz - pz * v], [cx + px * v, 0.24, cz + pz * v], [cx + ox * 0.5 + px * 1.3 * v, 0.24 + alt * 0.6, cz + oz * 0.5 + pz * 1.3 * v], [cx + ox * 0.5 - px * 1.3 * v, 0.24 + alt * 0.6, cz + oz * 0.5 - pz * 1.3 * v], i % 3 ? '#4f7a3a' : '#6f9444', v > 0 ? 1 : 0.75);
        m.quad([cx + ox * 0.5 - px * 1.3 * v, 0.24 + alt * 0.6, cz + oz * 0.5 - pz * 1.3 * v], [cx + ox * 0.5 + px * 1.3 * v, 0.24 + alt * 0.6, cz + oz * 0.5 + pz * 1.3 * v], [cx + ox + px * 0.1 * v, 0.24 + alt, cz + oz + pz * 0.1 * v], [cx + ox - px * 0.1 * v, 0.24 + alt, cz + oz - pz * 0.1 * v], i % 3 ? '#5f8a42' : '#86a850', v > 0 ? 1 : 0.75);
      }
    });
  }
}

/** Copo de vidro (americano), pequeno. */
export function copo(m: M, x: number, y: number, z: number, dentro: Cor = '#dfe8ea'): void {
  m.mat('liso', 0, { brilho: 0.8 });
  m.miudo(x, y + 0.05, z, [0, 1, 0.3], () => m.cilindro(0.024, 0.032, 0.095, [x, y, z], dentro, { lados: 7, tapa: false }));
}

/** Vassoura em pé, encostada um pouco para trás. */
export function vassoura(m: M, cabo: Cor, palha: Cor): void {
  m.em(0, 0, 0, 0, () => {
    m.mat('madeira');
    m.cano([[0, 0.22, 0], [0, 1.38, 0]], 0.012, cabo, 5);
    m.mat('palha');
    m.torno([[0.1, 0], [0.075, 0.12], [0.03, 0.24]], [0, 0.01, 0], palha, 8);
  }, -0.09, 0.05);
}

/** Caixa de som de bar. */
export function caixaDeSom(m: M, w = 0.4, h = 0.62, d = 0.36): void {
  m.mat('tecido');
  m.bloco([w, h, d], [0, 0, 0], PRETO);
  m.mat('paineis', PAINEL.caixaDeSom);
  m.quad([-w * 0.46, h * 0.04, d / 2 + 0.004], [w * 0.46, h * 0.04, d / 2 + 0.004], [w * 0.46, h * 0.96, d / 2 + 0.004], [-w * 0.46, h * 0.96, d / 2 + 0.004], '#ffffff');
}

/** Rádio velho de madeira, com o dial aceso. */
export function radioVelho(m: M, cor: Cor): void {
  m.mat('compensado', 0, { gira: true });
  m.bloco([0.44, 0.24, 0.16], [0, 0, 0], cor);
  m.mat('palha');
  m.quad([-0.2, 0.03, 0.082], [0.02, 0.03, 0.082], [0.02, 0.21, 0.082], [-0.2, 0.21, 0.082], '#d8bd86');
  m.aceso(TELA_ACESA, () => {
    m.mat('liso');
    m.quad([0.045, 0.13, 0.082], [0.2, 0.13, 0.082], [0.2, 0.2, 0.082], [0.045, 0.2, 0.082], '#f2d68a');
  });
  m.mat('liso', 0, { brilho: 0.5 });
  m.em(0.08, 0.07, 0.08, 0, () => m.cilindro(0.028, 0.024, 0.02, [0, 0, 0], '#e8dcc0', { lados: 8, tapa: false }), Math.PI / 2);
  m.em(0.165, 0.07, 0.08, 0, () => m.cilindro(0.028, 0.024, 0.02, [0, 0, 0], '#e8dcc0', { lados: 8, tapa: false }), Math.PI / 2);
  m.cano([[0.2, 0.24, -0.05], [0.3, 0.62, -0.08]], 0.003, '#c9ccce', 3);
}

/** Prato fundo com comida. */
export function prato(m: M, x: number, y: number, z: number, comidas: number[], r = 0.115): void {
  m.mat('azulejo', 0, { brilho: 0.6 });
  m.miudo(x, y + 0.03, z, [0, 1, 0.1], () => {
    m.torno([[r * 0.55, 0], [r, 0.02]], [x, y, z], '#f7f6f0', 12);
    m.torno([[r, 0.02], [r * 0.7, 0.012]], [x, y, z], '#ffffff', 12);
    comidas.forEach((c, i) => {
      const a = (i / comidas.length) * 6.283;
      const k = comidas.length > 1 ? r * 0.36 : 0;
      m.mat('comida', c, { brilho: 0.1 });
      m.torno([[r * (comidas.length > 1 ? 0.42 : 0.7), 0.012], [r * 0.26, 0.032], [0.001, 0.038]], [x + Math.sin(a) * k, y, z + Math.cos(a) * k], '#ffffff', 7);
    });
  });
}

export { COMIDA, LATA, PACOTE, PAINEL, PANO, QUADRO, TELA };
