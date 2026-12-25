import type { Molde } from '../../world/dentro/molde';

/** Aparelhos das cozinhas de trabalho. Nascem em cima do balcão (y = 0 no tampo), com a frente para +z. */
type M = Molde;

/** Chapa de ferro com o fogo embaixo. */
export function chapa(m: M, w: number, d = 0.5): void {
  m.mat('inox');
  m.bloco([w, 0.13, d], [0, 0, 0], '#c4cbd0', { faces: 'ftde', tapa: false });
  m.mat('liso', 0, { brilho: 0.5 });
  m.bloco([w - 0.05, 0.022, d - 0.06], [0, 0.13, 0.01], '#2e3135', { faces: 'ftdec', tapa: false });
  m.mat('inox');
  m.bloco([w, 0.12, 0.02], [0, 0.13, -d / 2 + 0.01], '#c4cbd0', { tapa: false });
  m.mat('liso');
  const n = Math.max(2, Math.round(w / 0.35));
  for (let i = 0; i < n; i++) m.bloco([0.045, 0.045, 0.03], [-w / 2 + (w / n) * (i + 0.5), 0.045, d / 2 + 0.012], '#b3201e', { tapa: false });
}

/** Cubas de ingredientes em fila, com a tábua na frente. */
export function cubas(m: M, w: number, comidas: [comida: number | null, cor: string][], tabua = true): void {
  const n = comidas.length;
  const passo = w / n;
  m.mat('inox');
  m.bloco([w + 0.04, 0.1, 0.2], [0, 0, -0.17], '#c9d0d4', { faces: 'ftde', tapa: false });
  comidas.forEach(([c, cor], i) => {
    const x = -w / 2 + passo * (i + 0.5);
    if (c === null) m.mat('liso');
    else m.mat('comida', c);
    m.fofo([passo * 0.84, 0.05, 0.155], [x, 0.082, -0.17], cor, { m: 2, quina: 3, tapa: false });
  });
  if (!tabua) return;
  m.mat('madeira', 0, { gira: true });
  m.bloco([Math.min(0.62, w), 0.022, 0.3], [0, 0, 0.11], '#c99a62', { tapa: false });
}
/** Tábua redonda de cortar pizza, com o cortador. */
export function tabuaDePizza(m: M): void {
  m.mat('madeira', 0, { gira: true });
  m.cilindro(0.24, 0.24, 0.022, [0, 0, 0], '#c99a62', { lados: 18, tapa: false });
  m.bloco([0.16, 0.02, 0.07], [0.3, 0, 0], '#c99a62', { tapa: false });
  m.mat('inox');
  m.bloco([0.09, 0.09, 0.006], [-0.33, 0.01, 0.06], '#e4e9ec', { tapa: false });
  m.mat('liso');
  m.bloco([0.03, 0.02, 0.14], [-0.33, 0.02, 0.16], '#22242a', { tapa: false });
}

/** Torneira de chope: coluna cromada com duas alavancas. */
export function chopeira(m: M): void {
  m.mat('inox');
  m.bloco([0.44, 0.02, 0.26], [0, 0, 0.02], '#aeb6bb', { tapa: false });
  m.cilindro(0.045, 0.04, 0.34, [0, 0.02, -0.03], '#dfe5e8', { lados: 12, tapa: false });
  m.cano([[-0.16, 0.36, -0.03], [0.16, 0.36, -0.03]], 0.045, '#dfe5e8', 10);
  for (const x of [-0.11, 0.11]) {
    m.cano([[x, 0.35, 0], [x, 0.34, 0.09], [x, 0.27, 0.1]], 0.013, '#c9ced2', 6);
    m.mat('liso', 0, { brilho: 0.5 });
    m.torno([[0.012, 0], [0.022, 0.05], [0.024, 0.13], [0.004, 0.15]], [x, 0.39, 0.03], x < 0 ? '#f2b705' : '#1d1d1f', 8);
    m.mat('inox');
  }
}

/** Limões, açúcar e a coqueteleira do canto dos drinques. */
export function cantoDosDrinques(m: M): void {
  m.mat('madeira', 0, { gira: true });
  m.bloco([0.34, 0.022, 0.22], [-0.05, 0, 0.02], '#c99a62', { tapa: false });
  m.mat('liso', 0, { brilho: 0.25 });
  for (const [x, z] of [[-0.14, 0], [-0.06, 0.05], [-0.12, 0.08], [0.02, -0.02]]) m.fofo([0.06, 0.055, 0.06], [x, 0.048, z], '#6faa2e', { m: 2, quina: 2, tapa: false });
  m.mat('inox');
  m.torno([[0.04, 0], [0.05, 0.12], [0.034, 0.17], [0.03, 0.21], [0.006, 0.225]], [0.22, 0, 0.0], '#dfe5e8', 12);
  m.mat('azulejo');
  m.cilindro(0.055, 0.045, 0.07, [0.36, 0, 0.02], '#ffffff', { lados: 12, corTampa: '#fbf8f0', tapa: false });
}
