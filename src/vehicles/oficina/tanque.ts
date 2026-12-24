import * as THREE from 'three';
import type { V3 } from './conta';
import type { Forja } from './forja';

/** O tanque de um veículo: onde fica a boca, para onde ela olha e quanto cabe. */
export interface Tanque {
  p: V3;
  n: V3;
  /** Litros e quantos quilômetros ele anda com o tanque cheio. */
  litros: number;
  km: number;
  /** Cor da portinhola, quando não é a da lataria. */
  corDaTampa?: string;
  diesel?: boolean;
  /** Portinhola na lata (carros) ou tampa de rosca cromada (motos) ou preta (caminhões). */
  tampa: 'porta' | 'rosca' | 'preta';
}

const LADO = (x: number, y: number, z: number, n: V3, litros: number, km: number): Tanque => ({ p: [x, y, z], n, litros, km, tampa: 'porta' });
const MOTO = (y: number, z: number, litros: number, km: number): Tanque => ({ p: [0, y, z], n: [0, 0.95, 0.3], litros, km, tampa: 'rosca' });
const PESADO = (x: number, y: number, z: number, litros: number): Tanque => ({ p: [x, y, z], n: [-1, 0, 0], litros, km: 34, diesel: true, tampa: 'preta' });

/**
 * Só quem usa gasolina ou diesel na rua (bicicleta não tem; barco e helicóptero ficam para depois). O
 * tanque dura bastante de propósito: enche-se de vez em quando.
 */
export const TANQUES: Record<string, Tanque> = {
  fusca: LADO(-0.571, 0.8, 1.0, [-0.9, 0.25, 0.35], 40, 36),
  unico: LADO(-0.739, 0.8, -1.55, [-1, 0.06, -0.08], 47, 42),
  kombosa: LADO(-0.858, 0.8, -0.75, [-1, 0.01, 0], 45, 34),
  opalino: LADO(-0.832, 0.75, -1.95, [-0.98, 0.1, -0.16], 54, 34),
  golaco: LADO(-0.759, 0.8, -1.62, [-0.95, 0.11, -0.28], 47, 42),
  santino: LADO(-0.823, 0.75, -1.95, [-0.99, 0.11, -0.1], 50, 44),
  viatura: LADO(-0.845, 0.95, -1.85, [-0.99, 0.08, -0.07], 60, 40),
  ambulancia: { ...LADO(0.991, 1.0, -0.3, [1, 0.03, 0], 70, 38), diesel: true, corDaTampa: '#a8161c' },
  ht100: PESADO(-0.79, 0.6, -0.3, 65),
  bombeiros: PESADO(-1.184, 0.7, 0.4, 150),
  ht1600: PESADO(-1.1, 0.6, 0.6, 150),
  escolar: PESADO(-1.1, 0.8, -0.8, 120),
  circular: PESADO(-1.25, 0.7, -1.0, 150),
  carreta: PESADO(-1.1, 0.7, 0.9, 200),
  cinquentinha: { p: [-0.116, 0.66, -0.45], n: [-0.99, 0.12, 0.05], litros: 4, km: 40, tampa: 'rosca' },
  popinha: { p: [-0.112, 0.67, -0.45], n: [-0.99, 0.1, -0.09], litros: 5, km: 46, tampa: 'rosca' },
  titania125: MOTO(0.955, 0.2, 13, 60),
  titania150: MOTO(0.964, 0.2, 14, 60),
  trovao: MOTO(0.975, 0.22, 16, 55),
  motoGas: MOTO(0.955, 0.2, 13, 52),
  motoAgua: MOTO(0.955, 0.2, 13, 52),
  magrelaMotor: { p: [0, 0.907, 0.12], n: [0, 1, 0.06], litros: 2, km: 38, tampa: 'rosca' },
};

/** Tamanho da portinhola e da boca (m). */
export const PORTINHOLA = 0.075;
export const raioDaBoca = (t: Tanque): number => (t.tampa === 'porta' ? 0.066 : t.tampa === 'rosca' ? 0.03 : 0.05);

const EIXO = new THREE.Vector3(0, 0, 1);
/** Giro que leva o +z para fora da boca do tanque. */
export const giroDaBoca = (t: Tanque): THREE.Quaternion => new THREE.Quaternion().setFromUnitVectors(EIXO, new THREE.Vector3(...t.n).normalize());

/** Desenha a tampa do tanque na lataria (`lata` = quem ganha a cor do veículo). */
export function poeTampa(f: Forja, t: Tanque): void {
  const g = new THREE.Euler().setFromQuaternion(giroDaBoca(t), 'YXZ');
  const n = new THREE.Vector3(...t.n).normalize();
  const em = (sai: number, fn: () => void) => f.em([t.p[0] + n.x * sai, t.p[1] + n.y * sai, t.p[2] + n.z * sai], [g.x, g.y, g.z], fn);
  const R = raioDaBoca(t);
  if (t.tampa === 'porta') {
    em(0.004, () => f.tinta({ cor: '#17181a', rug: 0.8 }).disco(PORTINHOLA, 14));
    em(0.007, () => f.tinta({ cor: '#ffffff', rug: 0.35, lataria: 1 }).disco(R, 14, undefined, 0.004));
    return;
  }
  const cor = t.tampa === 'rosca' ? { cor: '#d9dde0', metal: 1, rug: 0.22 } : { cor: '#1b1c1e', rug: 0.6 };
  em(-0.01, () => f.tinta(cor).torno([[0, 0.032], [R * 0.8, 0.032], [R, 0.024], [R, 0]].map(([r, h]) => [r, h] as [number, number]), 12));
}
