import { limpoDoLazer } from '../../lazer/terreno';
import type { CityData } from '../city/CityData';
import { ruido3 } from './pedra';

/**
 * A mata em volta da cidade: árvores, arbustos e pedras sorteados pelo lugar (sempre os mesmos),
 * postos nas listas dos blocos antes de a cidade ser montada. É fechada perto de onde dá para passar
 * (anel, trilhas, estrada da serra e cachoeiras) e rala no fundo, que só se vê de longe ou de cima.
 */

/** Distância entre as árvores da mata fechada (m) e entre os arbustos da beira. */
const PASSO = 8;
const PASSO_BEIRA = 4.6;
/** Até quantos metros de um caminho a mata é fechada. */
const PERTO = 62;

/** Terraço do mirante da serra: o meio dele e para onde se olha (sudeste, a cidade inteira). */
export const DECK = { x: -281.1, z: -377.1, ang: 0.868 };
/** Torre de antena e casa do vigia, na crista. */
export const ANTENA = { x: -291, z: -446 };
export const VIGIA = { x: -304, z: -432.5, ang: 1.25 };
/** Lugares sem árvore (x, z, raio): o miolo do mirante, a torre, a casa e o terraço. */
const LIMPOS: [number, number, number][] = [[-295, -403, 12], [ANTENA.x, ANTENA.z, 9.5], [VIGIA.x, VIGIA.z, 6], [DECK.x, DECK.z, 10]];

function sorte(a: number, b: number, c: number): number {
  let h = Math.imul(a + 7, 374761393) ^ Math.imul(b + 13, 668265263) ^ Math.imul(c + 1, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Distância até a rua ou trilha mais perto, com as amostras guardadas em quadros de 20 m. */
class Caminhos {
  private quadros = new Map<number, number[]>();

  constructor(private data: CityData) {
    for (const v of data.vias) {
      for (let i = 0; i + 1 < v.x.length; i++) this.poe(v.x[i], v.z[i], v.x[i + 1], v.z[i + 1], v.largura / 2);
    }
  }

  private chave(x: number, z: number): number {
    return Math.floor((x + this.data.ox) / 20) * 4096 + Math.floor((z + this.data.oz) / 20);
  }

  private poe(x0: number, z0: number, x1: number, z1: number, meia: number): void {
    const k = this.chave((x0 + x1) / 2, (z0 + z1) / 2);
    const l = this.quadros.get(k);
    if (l) l.push(x0, z0, x1, z1, meia);
    else this.quadros.set(k, [x0, z0, x1, z1, meia]);
  }

  /** Metros até a beira do caminho mais perto (até `max`). */
  beira(x: number, z: number, max: number): number {
    let r = max;
    const n = Math.ceil((max + 10) / 20);
    for (let i = -n; i <= n; i++) {
      for (let j = -n; j <= n; j++) {
        const l = this.quadros.get(this.chave(x + i * 20, z + j * 20));
        if (!l) continue;
        for (let k = 0; k < l.length; k += 5) {
          const [ex, ez] = [l[k + 2] - l[k], l[k + 3] - l[k + 1]];
          const t = Math.max(0, Math.min(1, ((x - l[k]) * ex + (z - l[k + 1]) * ez) / (ex * ex + ez * ez || 1)));
          r = Math.min(r, Math.hypot(l[k] + ex * t - x, l[k + 1] + ez * t - z) - l[k + 4]);
        }
      }
    }
    return r;
  }
}

/** O pedaço de chão é da mata? (mato ou pedra, fora da cidade e da praia) */
function daMata(data: CityData, x: number, z: number): 'mato' | 'pedra' | null {
  const t = data.groundType(x, z);
  if (t !== 'mato' && t !== 'pedra' && t !== 'terra') return null;
  const r = data.regionAt(x, z);
  if (r && r.id !== 'mata') return null;
  return t === 'pedra' ? 'pedra' : t === 'mato' ? 'mato' : null;
}

export interface MataPosta {
  arvores: number;
  pedras: number;
}

/** Planta a mata nas listas dos blocos (chamar uma vez, antes de a cidade ser montada). */
export function plantaMata(data: CityData): MataPosta {
  const tab = data.propTable;
  const conta: MataPosta = { arvores: 0, pedras: 0 };
  if (!tab) return conta;
  const id = (nome: string): number => {
    const k = tab.especies.indexOf(nome);
    return k >= 0 ? k : tab.especies.push(nome) - 1;
  };
  const E = {
    alta: id('mata_alta'),
    media: id('mata_media'),
    rala: id('mata_rala'),
    arbusto: id('arbusto'),
    ipeA: id('ipe_amarelo'),
    ipeR: id('ipe_rosa'),
    palmeira: id('palmeira'),
    carnauba: id('carnauba'),
    cajueiro: id('cajueiro'),
  };
  const caminhos = new Caminhos(data);
  const B = data.blockSize;
  const bloco = (x: number, z: number): { props: { arvores: number[]; pedras: number[] }; x0: number; z0: number } | null => {
    const bx = Math.floor((x + data.ox) / B);
    const bz = Math.floor((z + data.oz) / B);
    if (bx < 0 || bz < 0 || bx >= data.nbx || bz >= data.nbz) return null;
    const k = `${bx},${bz}`;
    let b = data.blocks.get(k);
    if (!b) data.blocks.set(k, (b = { sidewalks: [], plates: [], rampas: [], props: null }));
    b.props ??= {};
    b.props.arvores ??= [];
    b.props.pedras ??= [];
    const [x0, z0] = data.blockOrigin(bx, bz);
    return { props: b.props as { arvores: number[]; pedras: number[] }, x0, z0 };
  };
  const planta = (x: number, z: number, sp: number, h: number): void => {
    const b = bloco(x, z);
    if (!b) return;
    b.props.arvores.push(Math.round((x - b.x0) * 10), Math.round((z - b.z0) * 10), sp, Math.round(h * 10));
    conta.arvores++;
  };
  const poePedra = (x: number, z: number, r: number): void => {
    const b = bloco(x, z);
    if (!b) return;
    b.props.pedras.push(Math.round((x - b.x0) * 10), Math.round((z - b.z0) * 10), Math.round(r * 100));
    conta.pedras++;
  };
  const inclina = (x: number, z: number) => Math.hypot(data.heightAt(x + 2.5, z) - data.heightAt(x - 2.5, z), data.heightAt(x, z + 2.5) - data.heightAt(x, z - 2.5)) / 5;
  const limpo = (x: number, z: number) => limpoDoLazer(x, z) || LIMPOS.some(([a, b, r]) => Math.hypot(x - a, z - b) < r);
  const rios = data.rivers.map((r) => ({ r, lim: r.largura / 2 + 2.2 }));
  /** Perto de água corrente, do poço ou do paredão de uma cachoeira não nasce árvore. */
  const molhado = (x: number, z: number, folga: number): boolean => {
    if (limpo(x, z)) return true;
    for (const { r, lim } of rios) {
      for (let i = 0; i + 1 < r.x.length; i++) {
        if (Math.abs(r.x[i] - x) > 22 || Math.abs(r.z[i] - z) > 22) continue;
        const [ex, ez] = [r.x[i + 1] - r.x[i], r.z[i + 1] - r.z[i]];
        const t = Math.max(0, Math.min(1, ((x - r.x[i]) * ex + (z - r.z[i]) * ez) / (ex * ex + ez * ez || 1)));
        if (Math.hypot(r.x[i] + ex * t - x, r.z[i] + ez * t - z) < lim + folga) return true;
      }
    }
    for (const c of data.cachoeiras) {
      const [dx, dz] = [x - c.x, z - c.z];
      const s = dx * c.dx + dz * c.dz;
      const t = dx * c.nx + dz * c.nz;
      if (Math.hypot((s - c.poco.s) / (c.poco.rs + 5 + folga), t / (c.poco.rt + 5 + folga)) < 1) return true;
      if (Math.hypot(x - c.chegada.x, z - c.chegada.z) < 7 + folga) return true;
    }
    return false;
  };
  const yMir = data.heightAt(DECK.x, DECK.z);
  /** Altura que a árvore pode ter sem tapar a vista do mirante. */
  const teto = (x: number, z: number, y: number): number => {
    const [dx, dz] = [x - DECK.x, z - DECK.z];
    const d = Math.hypot(dx, dz);
    if (d > 170 || dx + dz < -d * 0.25) return 99;
    return yMir + 1.5 - d * 0.25 - y;
  };
  const quedaPerto = (x: number, z: number) => Math.min(...data.cachoeiras.map((c) => Math.hypot(x - c.x, z - c.z)), 999);

  const [X0, Z0, X1, Z1] = [-data.ox + 3, -data.oz + 3, data.width - data.ox - 3, data.depth - data.oz - 3];
  // árvores
  for (let i = 0, z = Z0; z < Z1; z += PASSO, i++) {
    for (let j = 0, x = X0; x < X1; x += PASSO, j++) {
      const px = x + (sorte(i, j, 0) - 0.5) * PASSO * 0.95;
      const pz = z + (sorte(i, j, 1) - 0.5) * PASSO * 0.95;
      const tipo = daMata(data, px, pz);
      if (!tipo) continue;
      const d = caminhos.beira(px, pz, PERTO + 20);
      if (d < 3) continue;
      const perto = Math.max(1 - Math.max(0, d - PERTO + 20) / 40, quedaPerto(px, pz) < 110 ? 1 : 0);
      // clareiras e manchas mais fechadas
      const mancha = ruido3(px / 46, 0.5, pz / 46);
      const chance = (perto > 0.2 ? 0.5 + 0.45 * perto : 0.34) * (0.55 + 0.75 * mancha) * (tipo === 'pedra' ? 0.35 : 1);
      if (sorte(i, j, 2) > chance || molhado(px, pz, 0) || inclina(px, pz) > 1.15) continue;
      const q = sorte(i, j, 3);
      const y = data.heightAt(px, pz);
      let sp = q < 0.4 ? E.alta : q < 0.78 ? E.media : q < 0.9 ? E.rala : q < 0.935 ? E.palmeira : q < 0.955 ? E.ipeA : q < 0.966 ? E.ipeR : E.media;
      let h = { [E.alta]: 9.5, [E.media]: 7, [E.rala]: 5.6, [E.palmeira]: 9, [E.ipeA]: 7.5, [E.ipeR]: 7.5 }[sp]! * (0.8 + sorte(i, j, 4) * 0.5);
      // no sul a mata é mais baixa e seca, com carnaúbas e cajueiros
      if (pz > 700 && q > 0.86) [sp, h] = q > 0.95 ? [E.cajueiro, 5.5] : [E.carnauba, 8.5 + sorte(i, j, 4) * 3];
      const lim = Math.min(teto(px, pz, y), d < 5 ? 7.5 : 99);
      if (h > lim) {
        if (lim < 1.1) continue;
        h = lim;
        if (h < 4) [sp, h] = [E.arbusto, Math.min(h, 2.4)];
      }
      planta(px, pz, sp, h);
    }
  }
  // arbustos na beira dos caminhos e em volta das cachoeiras
  for (let i = 0, z = Z0; z < Z1; z += PASSO_BEIRA, i++) {
    for (let j = 0, x = X0; x < X1; x += PASSO_BEIRA, j++) {
      const px = x + (sorte(i, j, 5) - 0.5) * PASSO_BEIRA;
      const pz = z + (sorte(i, j, 6) - 0.5) * PASSO_BEIRA;
      if (sorte(i, j, 7) > 0.62) continue;
      const tipo = daMata(data, px, pz);
      if (!tipo) continue;
      const cq = quedaPerto(px, pz);
      const d = caminhos.beira(px, pz, 26);
      if (d < 1.1 || (d > 24 && cq > 70)) continue;
      // no anel só a fileira da frente; nas trilhas e na serra, mais fundo
      if (sorte(i, j, 8) < d / 34 && cq > 70) continue;
      if (molhado(px, pz, -1.2) || inclina(px, pz) > 1.2) continue;
      const h = 0.7 + sorte(i, j, 9) ** 1.6 * 2.1;
      if (teto(px, pz, data.heightAt(px, pz)) < h) continue;
      planta(px, pz, E.arbusto, h);
    }
  }
  // pedras: muitas na serra e na encosta de pedra, poucas no resto
  for (let i = 0, z = Z0; z < Z1; z += 11, i++) {
    for (let j = 0, x = X0; x < X1; x += 11, j++) {
      const px = x + (sorte(i, j, 10) - 0.5) * 11;
      const pz = z + (sorte(i, j, 11) - 0.5) * 11;
      const tipo = daMata(data, px, pz);
      if (!tipo) continue;
      const alto = data.heightAt(px, pz) > 22;
      if (sorte(i, j, 12) > (tipo === 'pedra' ? 0.85 : alto ? 0.34 : 0.07)) continue;
      const r = 0.3 + sorte(i, j, 13) ** 2.4 * (tipo === 'pedra' ? 2.4 : 1.5);
      if (caminhos.beira(px, pz, 12) < r * 1.2 + 1.2 || molhado(px, pz, 0)) continue;
      poePedra(px, pz, r);
    }
  }
  return conta;
}
