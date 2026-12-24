import type { CityData } from './CityData';
import { MURO_REC } from './muros';

/** Uma casa da cidade e a porta dela (coordenadas do jogo). */
export interface CasaComPorta {
  x: number;
  z: number;
  /** Direção da casa para a rua (rad). */
  ang: number;
  largura: number;
  fundo: number;
  /** Altura do piso (y do jogo). */
  piso: number;
  porta: { x: number; z: number };
  /** O tipo da frente ('casa', 'garagem', 'portao', 'comercio'...). */
  fachada: string;
}

const REC = 18;

/** Casas com o centro no retângulo dado, com a posição da porta (mesma conta do gerador, `entradas` em casas.py). */
export function casasComPorta(data: CityData, x0: number, z0: number, x1: number, z1: number): CasaComPorta[] {
  const out: CasaComPorta[] = [];
  const nomes = data.propTable?.fachadas ?? [];
  for (const [key, b] of data.blocks) {
    const cs = b.props?.casas;
    if (!cs) continue;
    const [bx, bz] = key.split(',').map(Number);
    const [ox, oz] = data.blockOrigin(bx, bz);
    if (ox > x1 || oz > z1 || ox + data.blockSize < x0 || oz + data.blockSize < z0) continue;
    for (let k = 0; k + REC <= cs.length; k += REC) {
      if (!cs[k + 3]) continue;
      const x = ox + cs[k] / 10;
      const z = oz + cs[k + 1] / 10;
      if (x < x0 || x > x1 || z < z0 || z > z1) continue;
      const ang = cs[k + 2] / 1000;
      const w = cs[k + 3] / 10;
      const d = cs[k + 4] / 10;
      const lado = cs[k + 16] & 32 ? 1 : -1;
      const v = vaoDaPorta(nomes[cs[k + 14]], w, lado);
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      out.push({ x, z, ang, fachada: nomes[cs[k + 14]] ?? '', largura: w, fundo: d, piso: cs[k + 5] / 100 - data.y0, porta: { x: x + (c * d) / 2 - s * v, z: z + (s * d) / 2 + c * v } });
    }
  }
  return out;
}

/** Quanto a porta fica para o lado do meio da fachada (m). */
export function vaoDaPorta(fachada: string, w: number, lado: number): number {
  const hv = w / 2;
  switch (fachada) {
    case 'casa':
      return w >= 4.2 ? lado * w * 0.25 : 0;
    case 'garagem':
      return w >= 5.5 ? -lado * (hv - 1.3) : lado * (hv - 0.4 - Math.min(2.8, w - 1.6) / 2);
    case 'portao':
      return lado * (hv - 0.3 - Math.min(2.6, w * 0.45) / 2);
    case 'comercio':
      return w >= 8 ? (lado * w) / 4 : 0;
    default:
      return 0;
  }
}

/** A frente de uma casa vista da rua: na porta, ou do lado de fora do portão quando há muro no caminho. */
export function frenteDaCasa(data: CityData, c: Pick<CasaComPorta, 'x' | 'z' | 'ang' | 'piso' | 'porta'>): { x: number; y: number; z: number; sai: number } | null {
  const [n, s] = [Math.cos(c.ang), Math.sin(c.ang)];
  let sai = 0.9;
  const bx = Math.floor((c.x + data.ox) / data.blockSize);
  const bz = Math.floor((c.z + data.oz) / data.blockSize);
  const [ox, oz] = data.blockOrigin(bx, bz);
  const muros = data.blocks.get(`${bx},${bz}`)?.props?.muros ?? [];
  for (let k = 0; k + MURO_REC <= muros.length; k += MURO_REC) {
    const [ax, az, dx, dz] = [ox + muros[k] / 10, oz + muros[k + 1] / 10, (muros[k + 2] - muros[k]) / 10, (muros[k + 3] - muros[k + 1]) / 10];
    // cruza a linha que sai da porta?
    const det = n * -dz + s * dx;
    if (Math.abs(det) < 1e-6) continue;
    const [ex, ez] = [ax - c.porta.x, az - c.porta.z];
    const t = (ex * -dz + ez * dx) / det;
    const u = (n * ez - s * ex) / det;
    if (t > 0 && t < 9 && u > -0.05 && u < 1.05) sai = Math.max(sai, t + 0.9);
  }
  const [x, z] = [c.porta.x + n * sai, c.porta.z + s * sai];
  if (data.outside(x, z, 6) || data.waterLevelAt(x, z) !== null) return null;
  // tem de ter rua ou calçada ali na frente
  let rua = false;
  for (let k = 0; k <= 7 && !rua; k++) rua = !!data.viaAt(x + n * k, z + s * k);
  if (!rua) return null;
  const chao = data.pisoEm(x, z);
  if (sai < 1.2 && Math.abs(c.piso - chao) > 0.9) return null;
  return { x, y: sai < 1.2 ? Math.max(c.piso, chao) : chao, z, sai };
}
