import type { Kit } from './carro';
import { type V2, type V3, linha, passos } from './conta';
import type { NomeFigura } from './figuras';
import type { Forja, Nivel, Tinta } from './forja';
import { ACO, BORRACHA, CROMO, ESCURO, PRETO } from './roda';

/** Peças que os veículos grandes têm em comum: roda de caminhão, sirene, chassi, tanque, lanternas e faixas. */

export const FERRO: Tinta = { cor: '#232425', rug: 0.72, metal: 0.2 };
export const BRANCO: Tinta = { cor: '#f1f0ea', rug: 0.2 };
export const ALUMINIO: Tinta = { cor: '#b9bdc0', rug: 0.42, metal: 0.7 };
/** Tinta das figuras que já vêm com cor. */
export const NEUTRA: Tinta = { cor: '#ffffff', rug: 0.96 };

/**
 * Roda de caminhão e ônibus: aro largo com furos de ventilação, cubo saltado e porcas. De pé no
 * plano (y, z), com o lado de fora em +x. `dupla` = duas rodas juntas, com o aro fundo.
 */
export function rodaDeCaminhao(f: Forja, nivel: Nivel, o: { raio: number; largura: number; aro: number; tinta: Tinta; dupla?: boolean; calota?: Tinta }): void {
  const { raio: R, largura: w, aro: a } = o;
  const h = w / 2;
  const seg = [32, o.dupla ? 18 : 26, 14, 9][nivel];
  const antes = f.capricho;
  f.capricho = 1;
  const pneu = (x: number, frente: boolean) => {
    const k = (l: V2[]): V2[] => l.map(([r, q]) => [r, q + x]);
    f.tinta(BORRACHA);
    if (nivel === 3) {
      f.torno(k([[a, h * 0.8], [R, h * 0.8], [R, -h * 0.8]]), seg);
      return;
    }
    if (frente) f.torno(k(nivel > 0 ? [[R * 0.985, h * 0.8], [(R + a) / 2, h], [a - 0.004, h * 0.8]] : [[R * 0.985, h * 0.8], [R * 0.96, h * 0.95], [(R + a) / 2, h], [a + 0.015, h * 0.88], [a - 0.004, h * 0.8]]), seg, { figura: 'lateralPneu' });
    f.torno(k([[R * 0.985, -h * 0.8], [R, -h * 0.5], [R, h * 0.5], [R * 0.985, h * 0.8]].filter((_, i) => nivel === 0 || i !== 1) as V2[]), seg, { figura: 'piso' });
    f.torno(k([[R * 0.985, -h * 0.8], [a, -h * 0.9]]), nivel > 1 ? 8 : 16, { vira: true });
  };
  pneu(0, true);
  if (o.dupla) pneu(-w * 1.12, nivel === 0);
  // disco: na dupla ele é fundo; na da frente, o cubo salta para fora
  const x = o.dupla ? -h * 0.55 : h * 0.55;
  f.tinta(o.tinta);
  if (nivel === 3) {
    f.torno([[a, h * 0.8], [a * 0.92, x], [0, x + 0.05]], seg);
    f.capricho = antes;
    return;
  }
  f.torno([[a, h * 0.82], [a + 0.008, h * 0.92], [a - 0.008, h * 0.94], [a - 0.02, h * 0.7], [a - 0.03, x + 0.01], [a * 0.72, x - 0.012], [a * 0.5, x + 0.03], [a * 0.44, x + 0.03]].filter((_, i) => nivel < 2 || i % 2 === 0 || i === 7) as V2[], seg);
  f.tinta(o.calota ?? { cor: '#7f8385', metal: 0.6, rug: 0.5 });
  f.torno([[a * 0.46, x + 0.03], [a * 0.44, x + 0.05], [a * 0.3, x + 0.06], [a * 0.27, x + 0.12], [a * 0.2, x + 0.135], [0, x + 0.138]].filter((_, i) => nivel < 2 || i % 2 === 1) as V2[], nivel > 1 ? 8 : 16);
  // furos de ventilação e porcas
  const n = 8;
  f.tinta(ESCURO);
  for (let k = 0; k < n; k++) {
    const g = ((k + 0.5) / n) * Math.PI * 2;
    const [r0, r1] = [a * 0.64, a * 0.84];
    const q = ([[r0, -0.16], [r1, -0.13], [r1, 0.13], [r0, 0.16]] as V2[]).map(([r, d]) => f.v([x + (r > a * 0.72 ? 0.008 : 0.004), r * Math.cos(g + d), r * Math.sin(g + d)], [1, 0, 0]));
    f.quad(q[0], q[1], q[2], q[3]);
  }
  f.capricho = antes;
  if (nivel > (o.dupla ? 0 : 1)) return;
  f.tinta(ACO);
  for (let k = 0; k < 10; k++) {
    const g = (k / 10) * Math.PI * 2;
    f.em([x + 0.045, Math.cos(g) * a * 0.39, Math.sin(g) * a * 0.39], [0, 0, 0], () => f.caixa(0.03, 0.026, 0.026, 0));
  }
}

/** Caixa reta entre dois cantos. */
export function bloco(f: Forja, a: V3, b: V3, r = 0): void {
  f.em([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [0, 0, 0], () => f.caixa(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]), r));
}

/** Barra de sirene no teto: base preta, lentes que piscam em duas turmas e o alto-falante no meio. */
export function giroflex(k: Kit, y: number, z: number, larg: number, cores: [string, string]): void {
  const { f, g, perto, nivel } = k;
  const q = nivel < 2 ? 1 : 0;
  f.tinta(PRETO);
  f.em([0, y + 0.03, z], [0, 0, 0], () => f.caixa(larg, 0.035, 0.28, 0.01 * q));
  f.em([0, y + 0.075, z], [0, 0, 0], () => f.caixa(larg * 0.2, 0.08, 0.25, 0.02 * q));
  const w = larg * 0.385;
  for (const [s, cor] of [[1, cores[0]], [-1, cores[1]]] as const) {
    const x = s * larg * 0.302;
    const h = perto ? g : f;
    if (perto) {
      f.tinta({ cor: '#d5d8da', metal: 1, rug: 0.12 });
      for (const e of [-0.26, 0.2]) f.em([x + e * w, y + 0.075, z], [0, 0.6, 0], () => f.caixa(0.012, 0.06, 0.12, 0));
    }
    h.tinta({ cor, rug: 0.06 }, perto ? 0.78 : 1);
    h.luz = s > 0 ? 2 : 3;
    h.em([x, y + 0.08, z], [0, 0, 0], () => h.caixa(w, 0.09, 0.24, 0.03 * q, 1));
    h.luz = 0;
  }
  if (nivel === 3) return;
  f.tinta(PRETO);
  for (const s of [1, -1]) f.em([s * larg * 0.44, y - 0.005, z], [0, 0, 0], () => f.caixa(0.05, 0.06, 0.2, 0.006 * q));
}

/** Luzinha que pisca com a sirene, colada numa parede (turma 2 ou 3). */
export function pisca(k: Kit, p: V3, n: V3, w: number, h: number, cor: string, turma: 2 | 3): void {
  const { f, nivel } = k;
  const giro = Math.atan2(n[0], n[2]);
  f.tinta(PRETO);
  if (nivel < 2) f.em(p, [0, giro, 0], () => f.caixa(w + 0.03, h + 0.03, 0.03, 0.006));
  f.tinta({ cor, rug: 0.1 });
  f.luz = turma;
  f.em([p[0] + n[0] * 0.02, p[1], p[2] + n[2] * 0.02], [0, giro, 0], () => f.caixa(w, h, 0.03, nivel < 2 ? 0.01 : 0));
  f.luz = 0;
}

/** Duas longarinas de ferro com travessas, de `z0` até `z1`, embaixo da carga. */
export function chassi(f: Forja, nivel: Nivel, o: { z0: number; z1: number; y: number; meia: number; alto?: number }): void {
  const h = o.alto ?? 0.2;
  const [l, z] = [Math.abs(o.z0 - o.z1), (o.z0 + o.z1) / 2];
  f.tinta(FERRO);
  f.dosDois(() => f.em([o.meia, o.y, z], [0, 0, 0], () => f.caixa(0.07, h, l, 0)));
  if (nivel === 3) return;
  const n = nivel < 2 ? Math.round(l / 0.9) : 2;
  for (const q of passos(n)) f.em([0, o.y, o.z0 + (o.z1 - o.z0) * (q * 0.96 + 0.02)], [0, 0, 0], () => f.caixa(o.meia * 2, h * 0.6, 0.08, 0));
}

/** Eixo com o diferencial no meio (não gira) e os feixes de mola. */
export function eixo(f: Forja, nivel: Nivel, z: number, raio: number, meia: number, molas = 0): void {
  if (nivel === 3) return;
  f.tinta(FERRO);
  f.tubo([[-meia, raio, z], [meia, raio, z]], 0.06, nivel < 2 ? 8 : 5);
  f.bola([0, raio, z], [0.16, 0.18, 0.2], 10, 6);
  if (!molas) return;
  f.dosDois(() => {
    for (const q of nivel < 2 ? passos(3) : [0]) {
      const l = 0.62 * (1 - q * 0.6);
      f.tubo(linha([[molas, raio + 0.17 - q * 0.05, z + l], [molas, raio + 0.08 - q * 0.05, z], [molas, raio + 0.17 - q * 0.05, z - l]], nivel < 2 ? 6 : 2), 0.03, 4);
    }
  });
}

/** Tanque de combustível deitado ao lado do chassi. */
export function tanque(f: Forja, nivel: Nivel, p: V3, raio: number, comp: number, tinta: Tinta = ALUMINIO): void {
  f.tinta(tinta);
  f.em(p, [0, -Math.PI / 2, 0], () => f.torno([[0, -comp / 2], [raio * 0.92, -comp / 2], [raio, -comp / 2 + 0.03], [raio, comp / 2 - 0.03], [raio * 0.92, comp / 2], [0, comp / 2]].reverse() as V2[], nivel < 2 ? 16 : 8));
  if (nivel > 1) return;
  f.tinta(PRETO);
  for (const s of [-0.3, 0.3]) f.em([p[0], p[1], p[2] + s * comp], [0, -Math.PI / 2, 0], () => f.torno([[raio + 0.006, 0.03], [raio + 0.006, -0.03]], 16));
  f.tinta(CROMO);
  f.em([p[0] + raio * 0.5, p[1] + raio * 0.86, p[2] + comp * 0.32], [0, 0, 0], () => f.caixa(0.09, 0.05, 0.09, 0.012));
}

/** Lanternas de trás de caminhão: régua com vermelho, âmbar e branco. */
export function lanternasDeTras(k: Kit, x: number, y: number, z: number, larg = 0.36): void {
  const { f, nivel } = k;
  k.dois(() => {
    f.tinta(PRETO);
    f.em([x, y, z + 0.02], [0, 0, 0], () => f.caixa(larg + 0.03, 0.15, 0.05, nivel < 2 ? 0.008 : 0));
    for (const [d, cor] of [[0.34, '#df8213'], [0, '#a8120d'], [-0.34, '#dcd9d2']] as const) {
      f.tinta({ cor, rug: 0.16 });
      f.em([x + d * larg, y, z - 0.012], [0, 0, 0], () => f.caixa(larg * 0.31, 0.115, 0.03, nivel < 2 ? 0.008 : 0));
    }
  });
}

/** Para-barro de borracha atrás da roda. */
export function paraBarro(f: Forja, x: number, y: number, z: number, w: number, h: number): void {
  f.tinta(BORRACHA);
  f.em([x, y, z], [0.05, 0, 0], () => f.caixa(w, h, 0.012, 0));
}

/** Para-lama preto em arco em cima de uma roda (meio carro). */
export function paraLama(f: Forja, nivel: Nivel, x: number, larg: number, y: number, z: number, raio: number, de = 12, ate = 168, tinta: Tinta = PRETO): void {
  const n = [14, 10, 6, 4][nivel];
  const arco = (r: number) => (g: number, t: number): V3 => {
    const a = ((de + (ate - de) * g) * Math.PI) / 180;
    return [x + (t - 0.5) * larg, y + Math.sin(a) * r, z + Math.cos(a) * r];
  };
  f.tinta(tinta);
  f.superficie(passos(n), [0, 1], arco(raio), { vira: true });
  f.superficie(passos(n), [0, 1], arco(raio - 0.012));
  // beirada
  f.superficie(passos(n), [0, 1], (g, t) => {
    const p = arco(raio - t * 0.05)(g, 1);
    return p;
  }, { vira: true });
}

/** Faixa refletiva (vermelho e branco) em pedaços, ao longo de uma parede. */
export function refletivas(f: Forja, de: V3, ate: V3, n: V3, h: number, pedacos: number): void {
  f.tinta({ cor: '#ffffff', rug: 0.4 });
  const d: V3 = [ate[0] - de[0], ate[1] - de[1], ate[2] - de[2]];
  const l = Math.hypot(...d);
  for (let i = 0; i < pedacos; i++) {
    const t = (i + 0.5) / pedacos;
    f.adesivo([de[0] + d[0] * t + n[0] * 0.004, de[1] + d[1] * t, de[2] + d[2] * t + n[2] * 0.004], (l / pedacos) * 0.62, h, n, [0, 1, 0], 'refletiva');
  }
}

/** Figura colada numa parede reta: lugar, tamanho e para onde ela olha. */
export function cola(k: Kit, p: V3, w: number, h: number, n: V3, figura: NomeFigura, tinta: Tinta = NEUTRA, sai = 0.012): void {
  const { g } = k;
  g.tinta(tinta, 1);
  g.adesivo([p[0] + n[0] * sai, p[1] + n[1] * sai, p[2] + n[2] * sai], w, h, n, [0, 1, 0], figura);
}

/** Degrau de cabine: estribo de chapa com a face antiderrapante. */
export function estribo(f: Forja, nivel: Nivel, p: V3, comp: number, fundo = 0.22): void {
  f.tinta(PRETO);
  f.em(p, [0, 0, 0], () => f.caixa(fundo, 0.04, comp, nivel < 2 ? 0.008 : 0));
  if (nivel > 1) return;
  f.tinta(ALUMINIO);
  f.em([p[0], p[1] + 0.022, p[2]], [0, 0, 0], () => f.caixa(fundo * 0.8, 0.006, comp * 0.9, 0));
}

/** Medidas de um baú fechado: meia largura, chão e teto (y), frente e fundo (z). */
export interface Bau {
  x: number;
  y: V2;
  z: V2;
  tinta: Tinta;
  /** Peças das duas portas de trás. */
  portas: [number, number];
}

/** Baú de chapa com nervuras, cantoneiras de alumínio e duas portas atrás, com as travas. */
export function bau(k: Kit, o: Bau): void {
  const { f, nivel } = k;
  const { x, y: [y0, y1], z: [z0, z1], tinta, portas } = o;
  const e = 0.035;
  f.tinta(tinta);
  for (const s of [1, -1]) bloco(f, [s * x, y0, z0], [s * (x - e), y1, z1]);
  bloco(f, [-x, y1 - e, z0], [x, y1, z1]);
  bloco(f, [-x, y0, z0], [x, y1, z0 - e]);
  // longarinas e quinas
  f.tinta(ALUMINIO);
  const q = 0.05;
  for (const s of [1, -1]) {
    bloco(f, [s * (x + 0.012), y0 - 0.02, z0 + 0.01], [s * (x - q), y0 + 0.07, z1]);
    bloco(f, [s * (x + 0.012), y1 - 0.05, z0 + 0.01], [s * (x - q), y1 + 0.012, z1]);
    bloco(f, [s * (x + 0.012), y0, z1], [s * (x - q), y1 + 0.012, z1 - 0.03]);
    if (nivel < 3) bloco(f, [s * (x + 0.012), y0, z0 + 0.012], [s * (x - q), y1 + 0.012, z0 - q]);
  }
  bloco(f, [-x, y0 - 0.02, z1 + 0.02], [x, y0 + 0.05, z1 - 0.03]);
  bloco(f, [-x, y1 - 0.05, z1 + 0.02], [x, y1 + 0.012, z1 - 0.03]);
  // nervuras da chapa
  if (nivel < 3) {
    f.tinta(tinta);
    const n = nivel < 2 ? Math.round((z0 - z1) / 0.32) : 5;
    for (const t of passos(n).slice(1, -1)) for (const s of [1, -1]) f.em([s * (x + 0.004), (y0 + y1) / 2, z0 + (z1 - z0) * t], [0, 0, 0], () => f.caixa(0.018, y1 - y0 - 0.14, 0.05, 0));
  }
  // portas
  f.dosDois(() => {
    f.peca = portas[0];
    f.tinta(tinta);
    bloco(f, [0.006, y0 + 0.055, z1 - 0.004], [x - 0.055, y1 - 0.055, z1 - 0.036]);
    if (nivel < 3) {
      f.tinta(ALUMINIO);
      for (const w of [0.12, x * 0.55]) f.tubo([[w, y0 + 0.02, z1 - 0.056], [w, y1 - 0.02, z1 - 0.056]], 0.014, nivel < 2 ? 6 : 3);
      f.tinta(ACO);
      for (const w of [0.12, x * 0.55]) bloco(f, [w - 0.02, y0 + 0.62, z1 - 0.05], [w + 0.2, y0 + 0.66, z1 - 0.075]);
      for (const t of [0.12, 0.5, 0.88]) bloco(f, [x - 0.1, y0 + (y1 - y0) * t, z1 - 0.03], [x - 0.01, y0 + (y1 - y0) * t + 0.1, z1 - 0.045]);
    }
    f.peca = 0;
  }, { [portas[0]]: portas[1] });
}

/** Baú por dentro: paredes de madeira e o assoalho. */
export function dentroDoBau(h: Forja, o: Bau): void {
  const { x, y: [y0, y1], z: [z0, z1] } = o;
  h.tinta({ cor: '#a98a5e', rug: 0.9 });
  for (const s of [1, -1]) h.superficie([z0 - 0.04, z1], [y0, y0 + (y1 - y0) * 0.55], (z, y) => [s * (x - 0.042), y, z], { vira: s < 0 });
  h.superficie([-x + 0.04, x - 0.04], [y0, y1 - 0.05], (a, y) => [a, y, z0 - 0.042], { vira: true });
  h.tinta({ cor: '#7a6040', rug: 0.95 });
  bloco(h, [-x + 0.04, y0, z0 - 0.04], [x - 0.04, y0 + 0.03, z1]);
}
