import * as THREE from 'three';
import type { Apoio } from '../../player/CharacterModel';
import type { V3 } from './conta';
import type { Forja, Nivel } from './forja';

/** Lente de farol ou lanterna: lugar (x, y, z), meio tamanho (largura, altura) e a peça em que está presa. */
export interface Luz {
  p: V3;
  r: [number, number];
  peca?: number;
}

/** Como o veículo está agora (o que mexe as peças dele). */
export interface Estado {
  /** Quanto o guidão está virado (rad, positivo = direita). */
  vira: number;
  /** Quanto as rodas já rodaram (rad). */
  roda: number;
  /** Volta do pedal (rad). */
  pedal: number;
  /** Quanto está apoiado no pezinho (0 a 1). */
  parado: number;
  /** Quanto está tombado de lado (rad). */
  tomba: number;
  /** Portas (esquerda e direita), porta-malas e tampa do motor: 0 fechado, 1 aberto. */
  portaE: number;
  portaD: number;
  capo: number;
  tampa: number;
  /** Portas de trás (na Kombosa a da direita é a de correr). */
  atrasE: number;
  atrasD: number;
  /** Reboque da carreta: quanto ele dobra para o lado e quanto empina, a partir do cavalo (rad). */
  dobra: number;
  empina: number;
  /** Hélices do helicóptero: quanto já giraram (rad) e a força delas (0 parada, 1 rotação cheia). */
  helice: number;
  forca: number;
}
export const FECHADO: Estado = { vira: 0, roda: 0, pedal: 0, parado: 1, tomba: 0, portaE: 0, portaD: 0, capo: 0, tampa: 0, atrasE: 0, atrasD: 0, dobra: 0, empina: 0, helice: 0, forca: 0 };

/** Uma tampa ou porta que se abre de fora, a pé. */
export interface Abre {
  qual: 'capo' | 'tampa' | 'atrasE' | 'atrasD';
  /** Como ela se chama na tela ("Porta-malas") e no botão ("o porta-malas"). */
  nome: string;
  artigo: string;
  peca: number;
  /** A outra folha, nas portas que abrem em duas (uma mão em cada). */
  folha?: number;
  /** Onde as mãos pegam (x = distância do meio, nas tampas). */
  ponta: V3;
  /** Onde a pessoa fica: x e z em volta do veículo. */
  lugar: [number, number];
  /** Quanto ela chega mais perto para pegar (m). */
  chega: number;
  /** Hora da cena em que as mãos soltam a tampa, se ela sobe mais do que o braço alcança. */
  solta?: number;
  /** Porta de correr: quanto ela anda para trás (m). */
  corre?: number;
  /** Quanto ela se abaixa para pegar (m). */
  abaixa: number;
}

/** Medidas das portas da frente, para a cena de entrar. */
export interface Portas {
  porta: readonly [number, number];
  macaneta: readonly number[];
  quina: readonly number[];
  alca: readonly number[];
  /** Beirada de trás do vão da porta (z), altura da soleira e do assoalho, e meia largura na soleira. */
  tras: number;
  soleira: number;
  piso: number;
  meia: number;
  /** Tampo do painel (y, z), onde a mão se apoia. */
  painel: readonly [number, number];
  /** Cabine alta: degraus para subir ([x, y, z] de cada um, de baixo para cima). */
  degraus?: V3[];
  /** Ônibus: a porta é só do lado direito. Caminho dos pés, da calçada até o banco de quem dirige. */
  corredor?: V3[];
}

/** Tudo que o jogo precisa saber de um veículo feito em código. */
export interface Ficha {
  /** Lataria, vidros e o que só aparece com alguma porta ou tampa aberta. */
  faz(nivel: Nivel): { chapa: Forja; vidro: Forja | null; aberto?: Forja };
  /** Raio da roda (m); nos barcos, quantos metros o barco anda para a hélice girar um radiano. */
  raio: number;
  /** Só nos barcos abertos: beirada da boca, em pares (esquerda e direita) da popa à proa. A água não aparece dentro dela. */
  boca?: [V3, V3][];
  farois: Luz[];
  lanternas: Luz[];
  /** Tem letreiro no teto (acende de noite)? Tem sirene? */
  letreiro?: boolean;
  sirene?: boolean;
  /** Tem som e luzinhas de festa? */
  festa?: boolean;
  /** Reboque engatado: onde fica o pino (z, a partir da origem), a distância dele até os eixos de trás e a caixa de bater (meia largura, altura do chão, altura, de onde até onde em z). */
  reboque?: { pino: number; comp: number; caixa: { x: number; y: [number, number]; z: [number, number] } };
  /** Só nos carros: portas da frente e tudo que se abre de fora. */
  portas?: Portas;
  abre?: Abre[];
  /** Põe cada peça que se mexe no lugar (a 0 é o corpo e não muda). */
  mexe(m: THREE.Matrix4[], e: Estado): void;
  /** Onde o piloto põe os pés e as mãos, a partir do assento. */
  apoio(m: THREE.Matrix4[], assento: THREE.Vector3): Apoio;
}

/** Peça do chão: a sombra macia, que não tomba junto com a moto. */
export const CHAO = 9;

const A = new THREE.Matrix4();
const E = new THREE.Vector3();

/** `m` = gira em volta de um eixo que passa por `p`. */
export function giraEm(m: THREE.Matrix4, p: V3, eixo: V3, ang: number): THREE.Matrix4 {
  m.makeRotationAxis(E.set(...eixo), ang);
  // (o ponto `p` fica parado)
  E.set(...p).applyMatrix4(m);
  return m.setPosition(p[0] - E.x, p[1] - E.y, p[2] - E.z);
}

/** Roda que gira no eixo dela, dentro de outra peça (o garfo) quando houver. */
export function rodando(m: THREE.Matrix4, eixo: V3, ang: number, dentro?: THREE.Matrix4): void {
  giraEm(m, eixo, [1, 0, 0], ang);
  if (dentro) m.copy(A.multiplyMatrices(dentro, m));
}

const G = new THREE.Vector3();
/** Lugar de um ponto da peça, visto do assento. */
export function doAssento(m: THREE.Matrix4, p: V3, assento: THREE.Vector3): V3 {
  G.set(...p).applyMatrix4(m);
  return [G.x - assento.x, G.y - assento.y, G.z - assento.z];
}
