import type { CityData } from '../city/CityData';
import type { BlocoDoMapa } from '../marcos/dados';
import type { Caixa } from '../postos/caminho';
import { limpaPiso } from '../postos/dados';
import type { Vehicle } from '../../vehicles/Vehicle';
import { twoWheels } from '../../vehicles/catalogo';

/**
 * A oficina de pintura (nova, na Rua da Oficina) e o pátio da Motor Forte. Como os postos, entram por
 * cima do mapa: o arquivo da cidade continua o mesmo. `u` corre para a rua e `v` para o lado.
 */
export const PINTURA = {
  id: 143, nome: 'Funilaria e Pintura Arco-Íris', regiao: 'industrial', bloco: '1,3', x: -319, z: 166,
  /** Piso de concreto e o galpão aberto na frente (u0, u1, v0, v1). */
  piso: [-8.4, 10.6, -9, 9] as [number, number, number, number],
  galpao: [-7.6, 3.2, -7.4, 7.4] as [number, number, number, number],
  /** Parede baixa entre a cabine de pintura e o depósito das tintas. */
  meio: 1.2,
  alto: 4.6,
};
/** Piso de cimento na frente da porta da Motor Forte e o portão dos carros no muro dela (x0, x1, z0, z1). */
export const PATIO = { bloco: '1,4', x: -340.2, z: 215.7, piso: [0.4, 9.4, -4.6, 4.6] as [number, number, number, number], portao: [-310.5, -307.5, 210.5, 217] };

const REC = 7;

export function aplicaOficinas(blocos: Record<string, BlocoDoMapa>, bloco: number, ox: number, oz: number): void {
  const b = PINTURA.bloco.split(',').map(Number);
  const [u0, u1, v0, v1] = PINTURA.piso;
  // (a calçada na frente também: ali entram os carros)
  limpaPiso(blocos, bloco, ox, oz, b, (x, z, f) => x - PINTURA.x > u0 - f && x - PINTURA.x < u1 + 4 + f && z - PINTURA.z > v0 - f && z - PINTURA.z < v1 + f);
  const [x0, x1, z0, z1] = PATIO.portao;
  limpaPiso(blocos, bloco, ox, oz, PATIO.bloco.split(',').map(Number), (x, z) => x > x0 && x < x1 && z > z0 && z < z1);
}

/** Os muros em volta de um lugar, para quem anda desviar deles. */
export function murosPerto(data: CityData, x: number, z: number, raio: number): Caixa[] {
  const out: Caixa[] = [];
  for (const [ch, b] of data.blocks) {
    const ms = b.props?.muros;
    if (!ms) continue;
    const [ox, oz] = data.blockOrigin(...(ch.split(',').map(Number) as [number, number]));
    if (x < ox - raio || z < oz - raio || x > ox + data.blockSize + raio || z > oz + data.blockSize + raio) continue;
    for (let k = 0; k + REC <= ms.length; k += REC) {
      const [ax, az, bx, bz] = [ox + ms[k] / 10, oz + ms[k + 1] / 10, ox + ms[k + 2] / 10, oz + ms[k + 3] / 10];
      const L2 = (bx - ax) ** 2 + (bz - az) ** 2;
      const t = L2 ? Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L2)) : 0;
      if (Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z) > raio) continue;
      out.push({ x: (ax + bx) / 2, z: (az + bz) / 2, rumo: Math.atan2(bx - ax, bz - az), hx: 0.12, hz: Math.sqrt(L2) / 2 });
    }
  }
  return out;
}

/** Preço cheio (centavos): consertar tudo de um veículo acabado, e pintar. */
export function tabela(v: Vehicle): { conserto: number; pintura: number } {
  if (v.spec.eixos) return { conserto: 22000, pintura: 18000 };
  if (v.kind === 'car') return { conserto: 12000, pintura: 9000 };
  if (v.kind === 'moto') return { conserto: 6000, pintura: 4500 };
  return { conserto: 2500, pintura: 2000 };
}
const redondo = (c: number, minimo: number) => Math.max(minimo, Math.round(c / 100) * 100);
/** O conserto pelo tamanho do estrago (o motor pesa mais que a lataria). */
export const precoDoConserto = (v: Vehicle): number => redondo(tabela(v).conserto * (v.dano * 0.75 + Math.max(v.risco, Math.min(1, v.batidas.reduce((s, b) => s + b.d, 0))) * 0.25), 300);
/** Só o bastante para o motor voltar a puxar. */
export const MEIO = 0.36;
export const precoDoMotor = (v: Vehicle): number => redondo(tabela(v).conserto * (v.dano - MEIO) * 0.6, 300);

/** Carro de serviço tem a cor certa por lei: não se pinta. Barco e helicóptero não vêm aqui. */
const DE_SERVICO = ['viatura', 'ambulancia', 'bombeiros', 'santino', 'escolar'];
export const pintavel = (v: Vehicle): boolean => !DE_SERVICO.includes(v.feito.nome);
export const naRua = (v: Vehicle): boolean => v.kind === 'car' || twoWheels(v.kind);

export const CORES: [string, string][] = [
  ['Branco leite', '#eeece2'], ['Prata', '#a9afb5'], ['Cinza chumbo', '#555b61'], ['Preto', '#141518'],
  ['Vermelho', '#c8262b'], ['Vinho', '#6e1520'], ['Laranja', '#d9601a'], ['Amarelo ovo', '#e8b01c'],
  ['Creme', '#dccb9b'], ['Bege', '#b59a72'], ['Marrom', '#5a3826'], ['Cobre', '#9c5230'],
  ['Verde bandeira', '#167a3c'], ['Verde musgo', '#46562c'], ['Verde água', '#6fb8a0'], ['Verde limão', '#93b824'],
  ['Azul marinho', '#17294f'], ['Azul royal', '#1f4fa8'], ['Azul calcinha', '#8fc0dc'], ['Turquesa', '#1b8f9c'],
  ['Roxo', '#5a2b86'], ['Lilás', '#a58cc4'], ['Rosa', '#e07fa4'], ['Rosa choque', '#cf2674'],
];
