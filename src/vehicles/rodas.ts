import * as THREE from 'three';
import { alturaVista } from '../world/Terrain';
import { MODELOS, twoWheels } from './catalogo';
import { FICHAS, malha, type NomeFeito } from './oficina';
import { CHAO, type Ficha } from './oficina/ficha';

/**
 * As rodas no chão: onde cada pneu encosta, tirado do próprio desenho do veículo, e o molejo, que
 * sobe ou desce cada roda um tiquinho para ela acompanhar o chão enquanto a carroceria balança.
 */

export interface Roda {
  peca: number;
  /** Meio da roda: para o lado (0 nas de duas rodas) e para a frente. */
  x: number;
  z: number;
  raio: number;
  /** Meia largura do pneu que pisa. */
  meio: number;
}
export interface Rodado {
  rodas: Roda[];
  /** Eixo da frente e meio dos de trás (z), e meia distância entre as rodas dos dois lados. */
  frente: number;
  tras: number;
  meia: number;
  /** Medidas do pneu, para achar o chão dele. */
  raio: number;
  meio: number;
  /** Quanto cada roda sobe ou desce na mola (m). */
  curso: number;
}

const prontos = new Map<NomeFeito, Rodado | null>();

/** As rodas de um modelo (null para o que não anda no chão). */
export function rodado(nome: NomeFeito): Rodado | null {
  let r = prontos.get(nome);
  if (r === undefined) prontos.set(nome, (r = acha(nome)));
  return r;
}

function acha(nome: NomeFeito): Rodado | null {
  const { kind, spec } = MODELOS[nome];
  if (kind === 'barco' || kind === 'heli') return null;
  const { chapa } = malha(nome, 1);
  const pos = chapa.attributes.position;
  const acab = chapa.attributes.acab.array;
  const caixas = Array.from({ length: 16 }, () => new THREE.Box3());
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) caixas[acab[i * 4 + 3] & 15].expandByPoint(p.fromBufferAttribute(pos, i));
  const rodas: Roda[] = [];
  caixas.forEach((c, peca) => {
    if (!peca || peca === CHAO || c.isEmpty() || c.min.y > 0.012) return;
    // redonda: tão alta quanto comprida (o descanso também encosta no chão, mas não é)
    if (Math.abs(c.max.y - (c.max.z - c.min.z)) > 0.2 * c.max.y) return;
    const [z, raio] = [(c.min.z + c.max.z) / 2, c.max.y / 2];
    if (twoWheels(kind)) rodas.push({ peca, x: 0, z, raio, meio: 0 });
    else {
      // só o que pisa no chão (as de trás são uma peça só, com os dois lados)
      for (const lado of [1, -1]) {
        const [a, b] = pisa(pos, acab, peca, lado);
        if (b > a) rodas.push({ peca, x: (lado * (a + b)) / 2, z, raio, meio: (b - a) / 2 });
      }
    }
  });
  const { reboque } = FICHAS[nome] as Ficha;
  // (as do reboque têm o chão delas)
  const dele = rodas.filter((q) => !reboque || q.z > reboque.pino - 1);
  const frente = Math.max(...dele.map((q) => q.z));
  const outras = dele.filter((q) => q.z < frente - 0.2);
  return {
    rodas,
    frente,
    tras: outras.reduce((s, q) => s + q.z, 0) / outras.length,
    meia: twoWheels(kind) ? 0 : dele.reduce((s, q) => s + Math.abs(q.x), 0) / dele.length,
    raio: dele[0].raio,
    meio: dele[0].meio,
    curso: twoWheels(kind) ? 0.05 : spec.eixos ? 0.16 : 0.1,
  };
}

/** De onde até onde (para o lado) vai o pedaço do pneu que encosta no chão. */
function pisa(pos: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, acab: ArrayLike<number>, peca: number, lado: number): [number, number] {
  let [a, b] = [Infinity, -Infinity];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) * lado;
    if (x <= 0 || pos.getY(i) > 0.02 || (acab[i * 4 + 3] & 15) !== peca) continue;
    a = Math.min(a, x);
    b = Math.max(b, x);
  }
  return [a, b];
}

/** Lugares do pneu que podem encostar primeiro: quanto para a frente do meio dele (em raios) e quanto ele já sobe ali. */
const VOLTA = [-0.62, -0.35, -0.16, 0.16, 0.35, 0.62].map((k) => [k, 1 - Math.sqrt(1 - k * k)] as const);

/**
 * Altura em que o pneu para no chão desenhado, com a roda em (x, z) indo para (fx, fz): na quina do
 * meio-fio ele encosta de frente ou de lado antes de o meio dele chegar lá. `sobeF` e `sobeL`: quanto o
 * veículo já está inclinado (metros por metro) para a frente e para a esquerda.
 */
export function chaoDoPneu(q: { raio: number; meio: number }, x: number, z: number, fx: number, fz: number, teto: number, sobeF = 0, sobeL = 0): number {
  let h = alturaVista(x, z, teto);
  for (const [k, sobe] of VOLTA) h = Math.max(h, alturaVista(x + fx * k * q.raio, z + fz * k * q.raio, teto) - (sobe + sobeF * k) * q.raio);
  if (q.meio) for (const k of [-q.meio, q.meio]) h = Math.max(h, alturaVista(x + fz * k, z - fx * k, teto) - sobeL * k);
  return h;
}

const C = new THREE.Vector3();
const CIMA = new THREE.Vector3();
const LADO = new THREE.Vector3();
const FRENTE = new THREE.Vector3();
const M = new THREE.Matrix4();
const S = new THREE.Matrix4();
const sobe: number[] = [];

/**
 * Molejo: com a carroceria já no lugar (`mundo`) e as peças mexidas, sobe ou desce cada roda até ela
 * encostar no chão, no máximo o curso da mola.
 */
export function molejo(r: Rodado, mundo: THREE.Matrix4, pecas: THREE.Matrix4[], chao: (x: number, z: number, teto: number) => number | null = alturaVista): void {
  CIMA.setFromMatrixColumn(mundo, 1);
  const { rodas, curso } = r;
  for (const [i, q] of rodas.entries()) {
    M.multiplyMatrices(mundo, pecas[q.peca]);
    // (a roda gira em volta do meio dela, que não sai do lugar)
    // o eixo da roda aponta para o lado; a frente é o perpendicular dele no plano da carroceria
    LADO.setFromMatrixColumn(M, 0);
    FRENTE.crossVectors(LADO, CIMA);
    const [f, l] = [Math.hypot(FRENTE.x, FRENTE.z) || 1, Math.hypot(LADO.x, LADO.z) || 1];
    C.set(q.x, q.raio, q.z).applyMatrix4(M).addScaledVector(CIMA, -q.raio);
    const fisico = chao(C.x, C.z, C.y + 0.45);
    const h = fisico === null ? null : Math.max(fisico, chaoDoPneu(q, C.x, C.z, FRENTE.x / f, FRENTE.z / f, C.y + 0.45, FRENTE.y / f, LADO.y / l));
    sobe[i] = h === null ? -curso : THREE.MathUtils.clamp(h - C.y, -curso, curso);
  }
  for (let i = 0; i < rodas.length; i++) {
    const q = rodas[i];
    const outra = rodas[i + 1]?.peca === q.peca ? i + 1 : i;
    const [a, b] = [(sobe[i] + sobe[outra]) / 2, outra === i ? 0 : (sobe[i] - sobe[outra]) / (q.x - rodas[outra].x)];
    // um lado mais alto que o outro: o eixo inclina
    S.set(1, 0, 0, 0, b, 1, 0, a, 0, 0, 1, 0, 0, 0, 0, 1);
    pecas[q.peca].premultiply(S);
    i = outra;
  }
}

/** Veículo no chão desenhado em (x, z), virado para `rumo`: altura da origem dele e as duas inclinações. */
export function assentado(r: Rodado, x: number, z: number, rumo: number, teto = Infinity): { y: number; pitch: number; roll: number } {
  const [s, c] = [Math.sin(rumo), Math.cos(rumo)];
  const em = (l: number, f: number) => chaoDoPneu(r, x + c * l + s * f, z - s * l + c * f, s, c, teto);
  const m = r.meia;
  const [fe, te] = [em(m, r.frente), em(m, r.tras)];
  const [fd, td] = m ? [em(-m, r.frente), em(-m, r.tras)] : [fe, te];
  return plano(r, fe, fd, te, td);
}

/** O plano que passa (o melhor que dá) pelas quatro rodas. */
export function plano(r: Rodado, fe: number, fd: number, te: number, td: number): { y: number; pitch: number; roll: number } {
  const [f, t] = [(fe + fd) / 2, (te + td) / 2];
  const entre = r.frente - r.tras;
  return {
    y: t - ((f - t) * r.tras) / entre,
    pitch: THREE.MathUtils.clamp(Math.atan2(f - t, entre), -0.6, 0.6),
    roll: r.meia ? THREE.MathUtils.clamp(Math.atan2((fe + te - fd - td) / 2, 2 * r.meia), -0.45, 0.45) : 0,
  };
}
