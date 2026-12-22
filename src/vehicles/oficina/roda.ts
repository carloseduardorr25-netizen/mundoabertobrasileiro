import type { V2 } from './conta';
import type { Forja, Tinta } from './forja';

export const BORRACHA: Tinta = { cor: '#1d1d1e', rug: 0.86 };
export const CROMO: Tinta = { cor: '#d9dcde', metal: 1, rug: 0.1 };
export const ACO: Tinta = { cor: '#9b9fa1', metal: 1, rug: 0.38 };
export const PRETO: Tinta = { cor: '#141415', rug: 0.55 };
export const ESCURO: Tinta = { cor: '#0b0b0c', rug: 1 };
/** Fitinha colorida do punho da bicicleta. */
export const FITA: Tinta = { cor: '#f2c21a', rug: 0.5 };

/** Roda de carro de aço estampado, com calota. Fica de pé no plano (y, z), com o lado de fora em +x. */
export function rodaDeCarro(f: Forja, nivel: number, o: { raio: number; largura: number; aro: number; roda: Tinta; calota: number }): void {
  const { raio: R, largura: w, aro: a } = o;
  const h = w / 2;
  const seg = [30, 30, 14, 9][nivel];
  const capricho = f.capricho;
  if (nivel === 1) f.capricho = 0.75;
  // pneu
  f.tinta(BORRACHA);
  if (nivel === 3) {
    f.torno([[R, -h * 0.8], [R, h * 0.8], [a, h * 0.8]].reverse() as V2[], seg, { vira: true });
  } else {
    f.torno(nivel > 0 ? [[R * 0.985, h * 0.76], [(R + a) / 2, h], [a - 0.004, h * 0.8]] : [[R * 0.985, h * 0.76], [R * 0.955, h * 0.93], [(R + a) / 2, h], [a + 0.012, h * 0.86], [a - 0.004, h * 0.8]], seg, { figura: 'lateralPneu' });
    f.torno(nivel > 0 ? [[R * 0.985, -h * 0.76], [R + 0.001, 0], [R * 0.985, h * 0.76]] : [[R * 0.985, -h * 0.76], [R, -h * 0.5], [R, h * 0.5], [R * 0.985, h * 0.76]], seg, { figura: 'piso', vira: false });
    f.torno([[R * 0.985, -h * 0.76], [(R + a) / 2, -h], [a, -h * 0.8]], nivel > 1 ? 7 : 20, { vira: true });
  }
  // aro e disco
  f.tinta(o.roda);
  if (nivel === 3) f.torno([[a, h * 0.7], [a * 0.7, h * 0.3], [0, h * 0.62]], seg);
  else {
    if (nivel > 1) f.torno([[a + 0.002, h * 0.86], [a - 0.014, h * 0.82], [a - 0.034, h * 0.12], [a * 0.62, h * 0.42], [o.calota * 0.9, h * 0.45]], seg);
    else f.torno([[a - 0.002, h * 0.78], [a + 0.004, h * 0.9], [a - 0.006, h * 0.92], [a - 0.016, h * 0.8], [a - 0.026, h * 0.35], [a - 0.036, h * 0.12], [a - 0.048, h * 0.16], [a * 0.62, h * 0.42], [o.calota * 0.96, h * 0.5], [o.calota * 0.9, h * 0.4]], seg);
    // costas da roda
    f.tinta({ cor: '#2a2a2b', rug: 0.8 });
    f.torno([[a, -h * 0.8], [a * 0.9, -h * 0.2], [0.03, -h * 0.1]], nivel > 1 ? 6 : 14, { vira: true });
    // janelas de ventilação
    f.tinta(ESCURO);
    const n = 8;
    for (let k = 0; k < n; k++) {
      const g = ((k + 0.5) / n) * Math.PI * 2;
      f.em([0, 0, 0], [0, 0, 0], () => {
        const [r0, r1] = [a * 0.7, a * 0.8];
        const dg = 0.13;
        const x = (r: number) => h * (r > a * 0.75 ? 0.25 : 0.34) + 0.0025;
        const q = ([[r0, -dg], [r1, -dg * 0.8], [r1, dg * 0.8], [r0, dg]] as V2[]).map(([r, d]) => f.v([x(r), r * Math.cos(g + d), r * Math.sin(g + d)], [1, 0, 0]));
        f.quad(q[0], q[1], q[2], q[3]);
      });
    }
  }
  f.capricho = capricho;
  if (o.calota > 0 && nivel < 3) {
    const c = o.calota;
    f.tinta(CROMO);
    if (nivel > 1) f.torno([[c, h * 0.44], [c * 0.93, h * 0.66], [c * 0.62, h * 0.86], [0, h]], 12);
    else f.torno([[c, h * 0.44], [c, h * 0.56], [c * 0.93, h * 0.66], [c * 0.8, h * 0.7], [c * 0.62, h * 0.86], [c * 0.3, h * 0.98], [0, h]], 24);
  }
}

/** Calotão de plástico que cobre a roda inteira, com `n` rasgos. */
export function calotao(f: Forja, nivel: number, aro: number, largura: number, n: number, tinta: Tinta = { cor: '#b3b7ba', rug: 0.34, metal: 0.35 }): void {
  const h = largura / 2;
  const a = aro + 0.004;
  f.tinta(tinta);
  f.torno(nivel > 1 ? [[a, h * 0.84], [a - 0.014, h * 1.02], [0, h * 1.12]] : [[a, h * 0.84], [a - 0.004, h * 0.98], [a - 0.018, h * 1.03], [a * 0.5, h * 1.1], [a * 0.26, h * 1.16], [0, h * 1.18]], [30, 24, 14, 8][nivel]);
  if (nivel > 2) return;
  f.tinta(ESCURO);
  for (let k = 0; k < n; k++) {
    const g = (k / n) * Math.PI * 2;
    const q = ([[0.5, 0.1], [0.84, 0.21], [0.84, -0.21], [0.5, -0.1]] as V2[]).map(([r, d]) => {
      const dg = d * (7 / n);
      return f.v([h * (1.1 - (r - 0.5) * 0.18) + 0.0035, Math.cos(g + dg) * a * r, Math.sin(g + dg) * a * r], [1, 0, 0]);
    });
    f.quad(q[3], q[2], q[1], q[0]);
  }
  if (nivel > 1) return;
  f.tinta(CROMO);
  f.em([h * 1.17, 0, 0], [0, Math.PI / 2, 0], () => f.disco(a * 0.2, 14, undefined, 0.005));
}

/** Roda de raios (moto e bicicleta), de pé no plano (y, z), com o centro na origem. */
export function rodaDeRaios(
  f: Forja,
  nivel: number,
  o: { raio: number; largura: number; aro: number; raios: number; fio: number; cubo: number; cuboL: number; tambor?: boolean; piso?: boolean; aroTinta?: Tinta },
): void {
  const { raio: R, aro: a } = o;
  const h = o.largura / 2;
  const seg = [32, 32, 18, 12][nivel];
  // o redondo da roda aparece muito: aqui o celular ganha mais gomos
  const capricho = f.capricho;
  if (nivel === 1) f.capricho = 0.82;
  f.tinta(BORRACHA);
  if (nivel === 3) f.torno([[a, -h * 0.7], [R, 0], [a, h * 0.7]], seg);
  else {
    const m = (R + a) / 2;
    f.torno(nivel > 0 ? [[a, -h * 0.7], [m, -h], [R * 0.985, -h * 0.55]] : [[a, -h * 0.7], [m - 0.006, -h], [m + 0.01, -h * 0.97], [R * 0.985, -h * 0.55]], seg);
    f.torno([[R * 0.985, -h * 0.55], [R, 0], [R * 0.985, h * 0.55]], seg, o.piso ? { figura: 'pisoMoto' } : {});
    f.torno((nivel > 0 ? [[a, h * 0.7], [m, h], [R * 0.985, h * 0.55]] : [[a, h * 0.7], [m - 0.006, h], [m + 0.01, h * 0.97], [R * 0.985, h * 0.55]]).reverse() as V2[], seg);
  }
  f.tinta(o.aroTinta ?? CROMO);
  if (nivel === 3) f.torno([[a, h * 0.7], [a - 0.014, 0], [a, -h * 0.7]], seg);
  else f.torno([[a + 0.003, h * 0.72], [a - 0.004, h * 0.74], [a - 0.008, h * 0.45], [a - 0.016, h * 0.2], [a - 0.016, -h * 0.2], [a - 0.008, -h * 0.45], [a - 0.004, -h * 0.74], [a + 0.003, -h * 0.72]], seg);
  f.capricho = capricho;
  // cubo (com tambor de freio na moto)
  const [c, l] = [o.cubo, o.cuboL / 2];
  f.tinta(o.tambor ? { cor: '#a3a6a8', metal: 0.85, rug: 0.42 } : CROMO);
  const cs = [20, 20, 10, 6][nivel];
  if (o.tambor && nivel < 3) f.torno([[c * 0.25, -l * 1.1], [c * 0.8, -l], [c, -l * 0.86], [c, -l * 0.7], [c * 0.9, -l * 0.6], [c * 0.9, l * 0.6], [c, l * 0.7], [c, l * 0.86], [c * 0.8, l], [c * 0.25, l * 1.1]], cs);
  else f.torno([[0, -l], [c, -l], [c, -l * 0.86], [c * 0.55, -l * 0.7], [c * 0.55, l * 0.7], [c, l * 0.86], [c, l], [0, l]], cs);
  if (nivel === 3) return;
  // raios cruzados, presos ora de um lado, ora do outro
  f.tinta({ cor: '#c7cbce', metal: 1, rug: 0.22 });
  const n = nivel > 1 ? Math.round(o.raios / 2) : o.raios;
  for (let k = 0; k < n; k++) {
    const g = (k / n) * Math.PI * 2;
    const lado = k % 2 ? 1 : -1;
    const g0 = g + (k % 4 < 2 ? 0.55 : -0.55);
    f.tubo([[lado * l * 0.8, Math.cos(g0) * c * 0.95, Math.sin(g0) * c * 0.95], [lado * 0.002, Math.cos(g) * (a - 0.014), Math.sin(g) * (a - 0.014)]], nivel > 1 ? o.fio * 1.4 : o.fio, 3);
  }
}
