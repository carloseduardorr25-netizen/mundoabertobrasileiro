import * as THREE from 'three';
import type { V3 } from './oficina/conta';
import { FICHAS, type NomeFeito } from './oficina';

/** Família do veículo: decide a física, a câmera, os avisos e a cena de entrar. */
export type VehicleKind = 'bike' | 'car' | 'moto';
/** Duas rodas (inclina na curva, desce pelo lado). */
export const twoWheels = (k: VehicleKind) => k !== 'car';

export interface Spec {
  /** Meias-medidas do colisor (largura, altura, comprimento). */
  half: [number, number, number];
  /** Velocidade máxima no asfalto (m/s). */
  max: number;
  reverse: number;
  accel: number;
  brake: number;
  wheelBase: number;
  steer: number;
  /** Assento do motorista (local, altura do assento). */
  seat: THREE.Vector3;
  step: number;
  /** Nos compridos: onde ficam os eixos da frente e de trás (z). O chão é sentido embaixo deles, e a curva gira em volta do de trás. */
  eixos?: [number, number];
  /** Meio do colisor (z), quando não é a origem do veículo. */
  centro?: number;
}

/** Como a pessoa entra: pela porta, subindo os degraus da cabine alta, pela porta do ônibus, passando a perna por dentro, por cima do banco ou por trás do selim. */
export type Entrada = { jeito: 'porta' | 'cabine' | 'onibus' } | { jeito: 'dentro'; alto: number } | { jeito: 'cima'; perna: [V3, V3, V3] } | { jeito: 'selim' };

/** O que muda de um veículo para outro no jogo (o desenho fica na oficina). */
export interface Modelo {
  kind: VehicleKind;
  /** Nome curto e a letra dele no mapa. */
  nome: string;
  sigla: string;
  spec: Spec;
  /** Som do motor: volume, até onde se ouve (m) e o grave da marcha lenta (Hz). Sem ele, é no pedal. */
  motor?: [number, number, number];
  entrada: Entrada;
  /** A que distância a câmera acompanha (m), nos maiores. */
  camera?: number;
  /** Nos compridos a câmera acompanha o meio do veículo: altura e lugar (z). */
  mira?: [number, number];
  /** Palavras dos botões de entrar e de sair (sem elas, as do carro). */
  fala?: [string, string];
}

const lugar = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** A perna passa por trás, por cima do banco do carona. */
const POR_TRAS = (y: number): Entrada => ({ jeito: 'cima', perna: [[0.36, 0.6, -0.52], [0.1, y, -0.5], [-0.22, y - 0.18, -0.3]] });
/** A perna passa entre o tanque e a carga. */
const ENTRE: Entrada = { jeito: 'cima', perna: [[0.33, 0.62, 0.02], [0.06, 1.0, -0.1], [-0.22, 0.78, -0.06]] };

/** Assento desenhado na ficha do carro. */
const banco = (n: 'unico' | 'kombosa' | 'opalino' | 'golaco' | 'santino' | 'viatura' | 'ambulancia' | 'bombeiros' | 'ht100' | 'ht1600' | 'escolar' | 'circular' | 'carreta') => lugar(...FICHAS[n].assento);

const CAMINHAO: [string, string] = ['Entrar no caminhão', 'Sair do caminhão'];
const ONIBUS: [string, string] = ['Entrar no ônibus', 'Sair do ônibus'];

export const MODELOS: Record<NomeFeito, Modelo> = {
  bicicleta: {
    kind: 'bike', nome: 'Magrela', sigla: 'B', entrada: { jeito: 'selim' },
    spec: { half: [0.26, 0.5, 0.85], max: 8.5, reverse: 1.1, accel: 2.4, brake: 7, wheelBase: 1.05, steer: 0.45, seat: lugar(0, 0.955, -0.221), step: 0.36 },
  },
  // 18 marchas: mais leve e mais rápida que a Magrela
  magrela18: {
    kind: 'bike', nome: 'Magrela 18', sigla: 'B', entrada: { jeito: 'selim' },
    spec: { half: [0.27, 0.5, 0.88], max: 10.8, reverse: 1.1, accel: 3, brake: 8.5, wheelBase: 1.08, steer: 0.46, seat: lugar(0, 0.957, -0.235), step: 0.36 },
  },
  magrelaMotor: {
    kind: 'bike', nome: 'Magrela Motor', sigla: 'B', entrada: { jeito: 'selim' }, motor: [0.17, 24, 92],
    spec: { half: [0.27, 0.5, 0.88], max: 10.5, reverse: 1.1, accel: 2.6, brake: 7, wheelBase: 1.08, steer: 0.45, seat: lugar(0, 0.955, -0.24), step: 0.36 },
  },
  // cinquentinha 50cc: uns 55 km/h no asfalto, sobe meio-fio, empurra para trás
  cinquentinha: {
    kind: 'moto', nome: 'Cinquentinha', sigla: 'M', entrada: { jeito: 'dentro', alto: 0.66 }, motor: [0.22, 28, 72],
    spec: { half: [0.3, 0.55, 0.92], max: 15.5, reverse: 0.9, accel: 3.4, brake: 8.5, wheelBase: 1.22, steer: 0.5, seat: lugar(0, 0.76, -0.25), step: 0.3 },
  },
  popinha: {
    kind: 'moto', nome: 'Popinha 100', sigla: 'M', entrada: { jeito: 'dentro', alto: 0.76 }, motor: [0.23, 29, 66],
    spec: { half: [0.3, 0.55, 0.94], max: 18, reverse: 0.9, accel: 3.9, brake: 9, wheelBase: 1.21, steer: 0.5, seat: lugar(0, 0.768, -0.25), step: 0.3 },
  },
  titania125: {
    kind: 'moto', nome: 'Titânia 125', sigla: 'M', entrada: POR_TRAS(1.02), motor: [0.26, 32, 58],
    spec: { half: [0.32, 0.55, 1.0], max: 20.5, reverse: 0.9, accel: 4.4, brake: 9.5, wheelBase: 1.32, steer: 0.48, seat: lugar(0, 0.782, -0.265), step: 0.3 },
  },
  titania150: {
    kind: 'moto', nome: 'Titânia 150', sigla: 'M', entrada: POR_TRAS(1.02), motor: [0.27, 33, 55],
    spec: { half: [0.32, 0.55, 1.0], max: 22, reverse: 0.9, accel: 4.9, brake: 10.5, wheelBase: 1.32, steer: 0.48, seat: lugar(0, 0.782, -0.265), step: 0.3 },
  },
  trovao: {
    kind: 'moto', nome: 'Trovão 300', sigla: 'M', entrada: POR_TRAS(1.09), motor: [0.34, 42, 43],
    spec: { half: [0.33, 0.55, 1.03], max: 27, reverse: 0.9, accel: 6.6, brake: 12, wheelBase: 1.38, steer: 0.46, seat: lugar(0, 0.797, -0.28), step: 0.3 },
  },
  // carregadas: mais lentas (a caixa de bater não conta a carga, senão a pessoa não cabe do lado)
  motoGas: {
    kind: 'moto', nome: 'Moto do Gás', sigla: 'M', entrada: ENTRE, motor: [0.26, 32, 58],
    spec: { half: [0.34, 0.58, 1.0], max: 17, reverse: 0.8, accel: 3.3, brake: 8, wheelBase: 1.32, steer: 0.46, seat: lugar(0, 0.79, -0.235), step: 0.3 },
  },
  motoAgua: {
    kind: 'moto', nome: 'Moto da Água', sigla: 'M', entrada: ENTRE, motor: [0.26, 32, 58],
    spec: { half: [0.34, 0.58, 1.0], max: 17, reverse: 0.8, accel: 3.3, brake: 8, wheelBase: 1.32, steer: 0.46, seat: lugar(0, 0.79, -0.235), step: 0.3 },
  },
  fusca: {
    kind: 'car', nome: 'Fusquete', sigla: 'F', entrada: { jeito: 'porta' }, motor: [0.3, 35, 38],
    spec: { half: [0.8, 0.6, 1.98], max: 17.5, reverse: 4.5, accel: 4.2, brake: 10, wheelBase: 2.45, steer: 0.62, seat: lugar(0.36, 0.43, -0.17), step: 0.28 },
  },
  unico: {
    kind: 'car', nome: 'Unico', sigla: 'U', entrada: { jeito: 'porta' }, motor: [0.28, 35, 46],
    spec: { half: [0.78, 0.6, 1.86], max: 20.5, reverse: 4.8, accel: 4.6, brake: 11, wheelBase: 2.36, steer: 0.62, seat: banco('unico'), step: 0.28 },
  },
  // carrega muito: arranca devagar
  kombosa: {
    kind: 'car', nome: 'Kombosa', sigla: 'K', entrada: { jeito: 'porta' }, motor: [0.33, 40, 36], camera: 7.8,
    spec: { half: [0.86, 0.88, 2.26], max: 18, reverse: 4.3, accel: 3.5, brake: 9.5, wheelBase: 2.4, steer: 0.62, seat: banco('kombosa'), step: 0.28 },
  },
  opalino: {
    kind: 'car', nome: 'Opalino 67', sigla: 'O', entrada: { jeito: 'porta' }, motor: [0.36, 46, 30], camera: 7.2,
    spec: { half: [0.88, 0.6, 2.32], max: 26, reverse: 5, accel: 5.4, brake: 10.5, wheelBase: 2.67, steer: 0.6, seat: banco('opalino'), step: 0.28 },
  },
  golaco: {
    kind: 'car', nome: 'Golaço Bolinha', sigla: 'G', entrada: { jeito: 'porta' }, motor: [0.29, 36, 43],
    spec: { half: [0.82, 0.6, 1.9], max: 25, reverse: 5, accel: 5.6, brake: 12, wheelBase: 2.47, steer: 0.62, seat: banco('golaco'), step: 0.28 },
  },
  santino: {
    kind: 'car', nome: 'Táxi Santino', sigla: 'T', entrada: { jeito: 'porta' }, motor: [0.29, 36, 40], camera: 7.2,
    spec: { half: [0.86, 0.6, 2.28], max: 23, reverse: 5, accel: 4.9, brake: 11, wheelBase: 2.55, steer: 0.62, seat: banco('santino'), step: 0.28 },
  },
  viatura: {
    kind: 'car', nome: 'Viatura', sigla: 'V', entrada: { jeito: 'porta' }, motor: [0.36, 45, 34], camera: 7.4,
    spec: { half: [0.88, 0.75, 2.26], max: 28, reverse: 5.5, accel: 6.2, brake: 12, wheelBase: 2.72, steer: 0.6, seat: banco('viatura'), step: 0.32 },
  },
  ambulancia: {
    kind: 'car', nome: 'Ambulância', sigla: 'A', entrada: { jeito: 'porta' }, motor: [0.36, 45, 32], camera: 8.4, fala: ['Entrar na ambulância', 'Sair da ambulância'],
    spec: { half: [0.96, 1.22, 2.6], max: 27, reverse: 5, accel: 4.6, brake: 11, wheelBase: 3.1, steer: 0.62, seat: banco('ambulancia'), step: 0.3 },
  },
  ht100: {
    kind: 'car', nome: 'HT 100', sigla: 'H', entrada: { jeito: 'porta' }, motor: [0.38, 46, 31], camera: 8.8, fala: CAMINHAO,
    spec: { half: [0.99, 1.38, 2.62], max: 22, reverse: 4.5, accel: 3.6, brake: 9.5, wheelBase: 2.9, steer: 0.62, seat: banco('ht100'), step: 0.3 },
  },
  // os compridos: pesados para sair e para parar, e a traseira corta a curva por dentro
  bombeiros: {
    kind: 'car', nome: 'Bombeiros', sigla: 'B', entrada: { jeito: 'cabine' }, motor: [0.46, 60, 26], camera: 11, mira: [2.4, 0.4], fala: CAMINHAO,
    spec: { half: [1.2, 1.55, 4.18], max: 23, reverse: 4, accel: 3.4, brake: 9, wheelBase: 4.64, steer: 0.68, seat: banco('bombeiros'), step: 0.36, eixos: [2.62, -2.02] },
  },
  ht1600: {
    kind: 'car', nome: 'HT 1600', sigla: 'H', entrada: { jeito: 'cabine' }, motor: [0.46, 60, 25], camera: 11, mira: [2.1, 0.3], fala: CAMINHAO,
    spec: { half: [1.2, 1.3, 4.3], max: 21, reverse: 4, accel: 2.8, brake: 8.5, wheelBase: 5.62, steer: 0.7, seat: banco('ht1600'), step: 0.36, eixos: [3.22, -2.4] },
  },
  escolar: {
    kind: 'car', nome: 'Escolar', sigla: 'E', entrada: { jeito: 'onibus' }, motor: [0.42, 55, 28], camera: 10.5, mira: [2.3, 0.2], fala: ONIBUS,
    spec: { half: [1.08, 1.4, 3.6], max: 21, reverse: 4, accel: 3, brake: 9, wheelBase: 3.44, steer: 0.62, seat: banco('escolar'), step: 0.34, eixos: [1.72, -1.72] },
  },
  circular: {
    kind: 'car', nome: 'Circular', sigla: 'C', entrada: { jeito: 'onibus' }, motor: [0.46, 60, 24], camera: 13, mira: [2.6, 0], fala: ONIBUS,
    spec: { half: [1.23, 1.52, 5.46], max: 20, reverse: 4, accel: 2.6, brake: 8.5, wheelBase: 5.14, steer: 0.72, seat: banco('circular'), step: 0.34, eixos: [2.72, -2.42] },
  },
  // (o colisor é só do cavalo; o reboque tem o dele)
  carreta: {
    kind: 'car', nome: 'Carreta Vendaval', sigla: 'V', entrada: { jeito: 'cabine' }, motor: [0.5, 65, 23], camera: 14, mira: [2.8, -1.6], fala: ['Entrar na carreta', 'Sair da carreta'],
    spec: { half: [1.2, 1.3, 2.62], max: 18, reverse: 3.2, accel: 2.4, brake: 8, wheelBase: 3.52, steer: 0.7, seat: banco('carreta'), step: 0.36, eixos: [3.22, -0.3], centro: 1.64 },
  },
};
