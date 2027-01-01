import type { CityData } from '../world/city/CityData';
import type { Lampada } from '../world/city/luz';

/**
 * O chão dos lugares de lazer: a areia fica plana embaixo das duas barracas da praia, e no meio da
 * mata, ao lado do Anel Rodoviário, aparece a Lagoa da Floresta. É feito na carga do mapa, antes da
 * física e do desenho: o arquivo do mapa não muda e o jogo salvo continua valendo.
 */
export interface LugarDaBarraca {
  id: 'caju' | 'onda';
  nome: string;
  x: number;
  z: number;
  /** A frente (z local) olha para o mar. */
  giro: number;
}
export const BARRACAS: LugarDaBarraca[] = [
  { id: 'caju', nome: 'Barraca Caju de Ouro', x: 1752, z: -160, giro: 1.9 },
  { id: 'onda', nome: 'Barraca Onda Boa', x: 1684, z: -386, giro: 1.88 },
];
/** Meio lado do pedaço plano de cada barraca. */
const PLANO = { u: 20, w: 15 };

/** Rasa de propósito: dá pé em toda ela (o protagonista não sabe nadar). */
export const LAGOA = { nome: 'Lagoa da Floresta', x: 960, z: 872, ru: 27, rw: 19, fundo: 1.05 };
/** O caminho de barro do Anel até a clareira: pontos e meia largura. Preenchido na carga. */
export const CAMINHO: { x: number; z: number }[] = [];
/** A clareira (norte da água): meio e raio. */
export const CLAREIRA = { x: LAGOA.x, z: LAGOA.z - 30, r: 21 };

/** Raio da margem na direção `a`: uma lagoa torta, de beira macia. */
const beira = (a: number): number => {
  const e = 1 / Math.hypot(Math.cos(a) / LAGOA.ru, Math.sin(a) / LAGOA.rw);
  return e * (1 + 0.09 * Math.sin(a * 3 + 0.7) + 0.05 * Math.sin(a * 5 + 2.1));
};
/** Quantos metros para fora da margem (negativo: dentro d'água). */
export function foraDaLagoa(x: number, z: number): number {
  const [dx, dz] = [x - LAGOA.x, z - LAGOA.z];
  return Math.hypot(dx, dz) - beira(Math.atan2(dz, dx));
}
export const nivelDaLagoa = (data: CityData): number => data.waters.find((w) => w.nome === LAGOA.nome)?.level ?? 0;

/** Um ponto na margem, na direção `a` (-PI/2 é o norte, onde fica a clareira), `fora` metros para o seco. */
export function margem(a: number, fora: number): { x: number; z: number } {
  const r = beira(a) + fora;
  return { x: LAGOA.x + Math.cos(a) * r, z: LAGOA.z + Math.sin(a) * r };
}
const macio = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function longeDoCaminho(x: number, z: number): number {
  let r = Infinity;
  for (let i = 0; i + 1 < CAMINHO.length; i++) {
    const [a, b] = [CAMINHO[i], CAMINHO[i + 1]];
    const [ex, ez] = [b.x - a.x, b.z - a.z];
    const t = Math.min(1, Math.max(0, ((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez || 1)));
    r = Math.min(r, Math.hypot(a.x + ex * t - x, a.z + ez * t - z));
  }
  return r;
}
/** Aqui não nasce árvore da mata. */
export const limpoDoLazer = (x: number, z: number): boolean => {
  if (Math.hypot(x - LAGOA.x, z - LAGOA.z) > 140) return false;
  return foraDaLagoa(x, z) < 3.5 || Math.hypot(x - CLAREIRA.x, z - CLAREIRA.z) < CLAREIRA.r || longeDoCaminho(x, z) < 4.5;
};

/** Passa por cada ponto da grade num retângulo do mapa. */
function grade(data: CityData, x0: number, z0: number, x1: number, z1: number, faz: (k: number, x: number, z: number) => void): void {
  const { step, ox, oz, nx, nz } = data;
  for (let i = Math.max(0, Math.floor((z0 + oz) / step)); i <= Math.min(nz - 1, Math.ceil((z1 + oz) / step)); i++) {
    for (let j = Math.max(0, Math.floor((x0 + ox) / step)); j <= Math.min(nx - 1, Math.ceil((x1 + ox) / step)); j++) faz(i * nx + j, j * step - ox, i * step - oz);
  }
}

/** Antes das ruas e da mata: só mexe no relevo e no tipo de chão. */
export function preparaLazer(data: CityData): void {
  const { heights: H, ground } = data;
  const pinta = (k: number, t: number) => (ground[k] = (ground[k] & ~7) | t);
  for (const b of BARRACAS) {
    const y = data.heightAt(b.x, b.z) + 0.1;
    const [c, s] = [Math.cos(b.giro), Math.sin(b.giro)];
    const R = 42;
    grade(data, b.x - R, b.z - R, b.x + R, b.z + R, (k, x, z) => {
      const [dx, dz] = [x - b.x, z - b.z];
      const fora = Math.hypot(Math.max(0, Math.abs(c * dx - s * dz) - PLANO.u), Math.max(0, Math.abs(s * dx + c * dz) - PLANO.w));
      H[k] += (y - H[k]) * (1 - macio(0, 12, fora));
    });
  }

  // a lagoa no meio da mata
  const y = data.heightAt(LAGOA.x, LAGOA.z);
  const nivel = y - 0.55;
  // o caminho: da clareira até a beira do asfalto mais perto
  CAMINHO.length = 0;
  let perto = Infinity;
  let fim = { x: CLAREIRA.x, z: CLAREIRA.z - 60 };
  for (const v of data.vias) {
    for (let i = 0; i < v.x.length; i++) {
      const d = Math.hypot(v.x[i] - CLAREIRA.x, v.z[i] - CLAREIRA.z);
      if (d < perto) (perto = d), (fim = { x: v.x[i], z: v.z[i] });
    }
  }
  const m = { x: (CLAREIRA.x + fim.x) / 2 + 7, z: (CLAREIRA.z + fim.z) / 2 };
  CAMINHO.push({ x: CLAREIRA.x, z: CLAREIRA.z }, { x: (CLAREIRA.x + m.x) / 2 + 2, z: (CLAREIRA.z + m.z) / 2 }, m, { x: (fim.x + m.x) / 2 + 2, z: (fim.z + m.z) / 2 }, fim);
  const R = 62;
  grade(data, LAGOA.x - R, LAGOA.z - R - 10, LAGOA.x + R, LAGOA.z + R, (k, x, z) => {
    const f = foraDaLagoa(x, z);
    // tudo plano em volta; depois a margem desce devagar e o fundo é uma bacia
    H[k] += (y - H[k]) * (1 - macio(16, 32, f));
    if (f < 3.5) H[k] = y - (0.55 + LAGOA.fundo) * macio(3.5, -9, f);
    if (f < -0.6) pinta(k, 7);
    else if (f < 5 && z < LAGOA.z - 4) pinta(k, 0);
    else if (f < 2) pinta(k, 2);
    else if (Math.hypot(x - CLAREIRA.x, z - CLAREIRA.z) < CLAREIRA.r - 3) pinta(k, 2);
  });
  const caixa = [Math.min(...CAMINHO.map((p) => p.x)) - 4, Math.min(...CAMINHO.map((p) => p.z)) - 4, Math.max(...CAMINHO.map((p) => p.x)) + 4, Math.max(...CAMINHO.map((p) => p.z)) + 4];
  grade(data, caixa[0], caixa[1], caixa[2], caixa[3], (k, x, z) => {
    if (longeDoCaminho(x, z) < 3.8 && (ground[k] & 7) === 3) pinta(k, 2);
  });
  const anel: number[] = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const r = beira(a) + 2.2;
    anel.push(LAGOA.x + Math.cos(a) * r, LAGOA.z + Math.sin(a) * r);
  }
  data.waters.push({ nome: LAGOA.nome, level: nivel, polys: [[Float32Array.from(anel)]] });
}

/** A porta do cinema, no Centro: a árvore da calçada tapava os cartazes. */
const FRENTE_DO_CINEMA = { x: 772, z: 13, giro: 0, meia: [5, 6.5] };

/** Tira as árvores do lugar das barracas e da frente do cinema (as listas de árvores dos blocos). */
export function abreEspaco(data: CityData): void {
  const B = data.blockSize;
  for (const b of [...BARRACAS.map((q) => ({ ...q, meia: [21, 14] })), FRENTE_DO_CINEMA]) {
    const [c, s] = [Math.cos(b.giro), Math.sin(b.giro)];
    for (let bx = Math.floor((b.x - 30 + data.ox) / B); bx <= Math.floor((b.x + 30 + data.ox) / B); bx++) {
      for (let bz = Math.floor((b.z - 30 + data.oz) / B); bz <= Math.floor((b.z + 30 + data.oz) / B); bz++) {
        const p = data.blocks.get(`${bx},${bz}`)?.props as { arvores?: number[] } | null | undefined;
        if (!p?.arvores) continue;
        const [x0, z0] = data.blockOrigin(bx, bz);
        const novo: number[] = [];
        for (let i = 0; i < p.arvores.length; i += 4) {
          const [dx, dz] = [x0 + p.arvores[i] / 10 - b.x, z0 + p.arvores[i + 1] / 10 - b.z];
          if (Math.abs(c * dx - s * dz) < b.meia[0] && Math.abs(s * dx + c * dz) < b.meia[1]) continue;
          novo.push(...p.arvores.slice(i, i + 4));
        }
        p.arvores = novo;
      }
    }
  }
}

/** As luzes da noite: os varais das barracas e os postes da clareira. */
export function luzesDoLazer(data: CityData): Lampada[] {
  const l: Lampada[] = [];
  for (const b of BARRACAS) {
    const [c, s] = [Math.cos(b.giro), Math.sin(b.giro)];
    const y = data.heightAt(b.x, b.z) + 2.7;
    for (const u of [-9, 0, 9]) for (const w of [-3, 6]) l.push({ x: b.x + c * u + s * w, z: b.z - s * u + c * w, r: 11, k: 0.8, cor: [1, 0.72, 0.4], y });
  }
  const y = data.heightAt(CLAREIRA.x, CLAREIRA.z) + 4;
  for (const [dx, dz] of [[-5, 2.5], [10, 1], [0, -11]]) l.push({ x: CLAREIRA.x + dx, z: CLAREIRA.z + dz, r: 14, k: 0.85, cor: [1, 0.74, 0.44], y });
  return l;
}
