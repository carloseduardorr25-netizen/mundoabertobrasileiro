import * as THREE from 'three';
import type { V3 } from './oficina/conta';
import { FICHAS, type NomeFeito } from './oficina';

/** Família do veículo: decide a física, a câmera, os avisos e a cena de entrar. */
export type VehicleKind = 'bike' | 'car' | 'moto' | 'barco' | 'heli';
/** Duas rodas (inclina na curva, desce pelo lado). */
export const twoWheels = (k: VehicleKind) => k === 'bike' || k === 'moto';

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
  /** Só nos barcos. */
  barco?: Navega;
}

/** Como o barco anda na água. */
export interface Navega {
  /** Quanto ele precisa de fundo (m). */
  calado: number;
  /** Giro mais rápido (rad/s) e a força para o lado que ele aguenta na curva (m/s²). */
  giro: number;
  curva: number;
  /** Quanto a água segura o barco de lado (1/s): pouco = escorrega na curva. */
  quilha: number;
  /** Quanto ele levanta o bico arrancando (rad) e sobe na água correndo (m). */
  bico: number;
  plana: number;
  /** Quanto balança parado. */
  balanco: number;
  /** De onde sai a espuma: meia largura e lugar (z). */
  popa: [number, number];
}

/**
 * Como a pessoa entra: pela porta, subindo os degraus da cabine alta, pela porta do ônibus, passando a perna por dentro,
 * por cima do banco ou por trás do selim; nos barcos, por cima da beirada (`dentro` = por onde anda, vindo da esquerda e da
 * direita) ou montando no jet ski.
 */
export type Entrada = { jeito: 'porta' | 'cabine' | 'onibus' } | { jeito: 'dentro'; alto: number } | { jeito: 'cima'; perna: [V3, V3, V3] } | { jeito: 'selim' }
  /** `vagas` = em que lugares do casco (z) dá para subir e descer. */
  | { jeito: 'barco'; borda: number; vagas: number[]; dentro: [V3[], V3[]] }
  | { jeito: 'jet'; poco: number; vagas: number[] };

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
  buzina?: 'horn' | 'horn2' | 'horn3' | 'bell';
  /** Palavras dos botões de entrar e de sair (sem elas, as do carro). */
  fala?: [string, string];
}

const lugar = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** A perna passa por trás, por cima do banco do carona. */
const POR_TRAS = (y: number): Entrada => ({ jeito: 'cima', perna: [[0.36, 0.6, -0.52], [0.1, y, -0.5], [-0.22, y - 0.18, -0.3]] });
/** A perna passa entre o tanque e a carga. */
const ENTRE: Entrada = { jeito: 'cima', perna: [[0.33, 0.62, 0.02], [0.06, 1.0, -0.1], [-0.22, 0.78, -0.06]] };

/** Assento desenhado na ficha do carro. */
const banco = (n: 'unico' | 'kombosa' | 'opalino' | 'golaco' | 'santino' | 'viatura' | 'ambulancia' | 'bombeiros' | 'ht100' | 'ht1600' | 'escolar' | 'circular' | 'carreta' | 'pedalinho' | 'barquinho' | 'lancha' | 'jetski' | 'helicoptero') => lugar(...FICHAS[n].assento);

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
    kind: 'car', nome: 'Carreta Vendaval', sigla: 'V', entrada: { jeito: 'cabine' }, motor: [0.5, 65, 23], camera: 15, mira: [2.8, -2], fala: ['Entrar na carreta', 'Sair da carreta'],
    spec: { half: [1.2, 1.3, 2.62], max: 18, reverse: 3.2, accel: 2.4, brake: 8, wheelBase: 3.52, steer: 0.7, seat: banco('carreta'), step: 0.36, eixos: [3.22, -0.3], centro: 1.64 },
  },
  // ---- água e ar
  pedalinho: {
    kind: 'barco', nome: 'Pedalinho Cisne', sigla: 'P', fala: ['Entrar no pedalinho', 'Sair do pedalinho'], camera: 5.6, buzina: 'bell',
    entrada: { jeito: 'barco', borda: 0.58, vagas: [0.12, 0.5, -0.4], dentro: [[[0.42, 0.06, 0.24], [0.32, 0.06, 0.25]], [[-0.42, 0.06, 0.24], [-0.08, 0.06, 0.32], [0.3, 0.06, 0.26]]] },
    spec: { half: [0.9, 0.62, 1.42], max: 2.3, reverse: 1, accel: 0.8, brake: 1.4, wheelBase: 2, steer: 0.55, seat: banco('pedalinho'), step: 0, barco: { calado: 0.3, giro: 0.75, curva: 1.2, quilha: 1.6, bico: 0.02, plana: 0, balanco: 1, popa: [0.35, -1.4] } },
  },
  barquinho: {
    kind: 'barco', nome: 'Barquinho', sigla: 'B', fala: ['Entrar no barquinho', 'Sair do barquinho'], motor: [0.2, 40, 66], camera: 6.4, buzina: 'horn2',
    entrada: { jeito: 'barco', borda: 0.42, vagas: [-0.85, -0.3, 0.4, 1], dentro: [[[0.34, 0.045, -0.82], [0, 0.045, -0.82]], [[-0.34, 0.045, -0.82], [-0.14, 0.045, -0.82]]] },
    spec: { half: [0.78, 0.6, 2.12], max: 6.2, reverse: 1.8, accel: 1.5, brake: 2.2, wheelBase: 3, steer: 0.6, seat: banco('barquinho'), step: 0, barco: { calado: 0.32, giro: 0.85, curva: 2.6, quilha: 1.3, bico: 0.06, plana: 0.03, balanco: 1.1, popa: [0.4, -2.0] } },
  },
  lancha: {
    kind: 'barco', nome: 'Lancha Foquinha', sigla: 'L', fala: ['Entrar na lancha', 'Sair da lancha'], motor: [0.27, 65, 50], camera: 8, mira: [1.3, -0.4], buzina: 'horn',
    entrada: { jeito: 'barco', borda: 0.7, vagas: [-1.1, -0.4, 0.4, 1.2], dentro: [[[0.58, 0.1, -1.02], [0.06, 0.1, -0.9], [0.02, 0.1, -0.16]], [[-0.58, 0.1, -1.02], [-0.06, 0.1, -0.9], [0.02, 0.1, -0.16]]] },
    spec: { half: [1.06, 0.65, 2.72], max: 17, reverse: 3, accel: 3.6, brake: 3.4, wheelBase: 4, steer: 0.5, seat: banco('lancha'), step: 0, barco: { calado: 0.5, giro: 0.95, curva: 6, quilha: 1.5, bico: 0.13, plana: 0.12, balanco: 0.7, popa: [0.75, -2.5] } },
  },
  jetski: {
    kind: 'barco', nome: 'Jet ski Siri-Dú', sigla: 'J', fala: ['Subir no jet ski', 'Descer do jet ski'], motor: [0.24, 55, 78], camera: 5.6, buzina: 'horn2',
    entrada: { jeito: 'jet', poco: 0.15, vagas: [-0.12, 0.25, -0.5] },
    spec: { half: [0.6, 0.65, 1.52], max: 19, reverse: 2, accel: 5.2, brake: 4.5, wheelBase: 2, steer: 0.62, seat: banco('jetski'), step: 0, barco: { calado: 0.3, giro: 1.55, curva: 9, quilha: 1.9, bico: 0.12, plana: 0.12, balanco: 1.2, popa: [0.38, -1.45] } },
  },
  helicoptero: {
    kind: 'heli', nome: 'Helicóptero Esquilinho', sigla: 'H', fala: ['Entrar no helicóptero', 'Sair do helicóptero'], motor: [0.16, 130, 118], camera: 12, mira: [2, -1.6],
    entrada: { jeito: 'cabine' },
    spec: { half: [1.05, 1.42, 4.4], max: 30, reverse: 9, accel: 6, brake: 8, wheelBase: 4, steer: 0.4, seat: banco('helicoptero'), step: 0.3, centro: -2.0 },
  },
};
