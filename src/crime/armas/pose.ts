import * as THREE from 'three';
import type { CharacterModel } from '../../player/CharacterModel';
import { ARMA } from './dados';
import { type ArmaFeita, MEDIDA } from './modelos';

type V3 = [number, number, number];
/** Onde fica a mão direita (metros dos pés: esquerda, cima, frente) e o giro da arma (sobe, vira para a esquerda, tomba). */
interface Lugar {
  mao: V3;
  giro: V3;
  /** Quanto o tronco vira (a perna da frente é a esquerda), e se a mão esquerda também segura. */
  tronco: number;
  duas: number;
}
const LUGAR: Record<'mao' | 'longa' | 'joga', { baixa: Lugar; mira: Lugar }> = {
  mao: {
    baixa: { mao: [-0.25, 0.9, 0.2], giro: [-1.05, 0.05, 0], tronco: 0, duas: 0 },
    mira: { mao: [-0.045, 1.43, 0.5], giro: [0, 0, 0], tronco: -0.12, duas: 1 },
  },
  longa: {
    baixa: { mao: [-0.17, 1.02, 0.2], giro: [-0.42, 0.62, 0.12], tronco: -0.22, duas: 1 },
    mira: { mao: [-0.115, 1.385, 0.36], giro: [0, 0, 0], tronco: -0.68, duas: 1 },
  },
  joga: {
    baixa: { mao: [-0.27, 0.93, 0.2], giro: [0, 0, 0], tronco: 0, duas: 0 },
    mira: { mao: [-0.33, 1.66, -0.16], giro: [0.5, 0, 0], tronco: 0.35, duas: 0 },
  },
};
/** Onde a mão esquerda busca o pente novo. */
const CINTURA: V3 = [0.2, 0.93, 0.08];
const OMBRO = 1.38;

/** Como a arma está sendo usada agora. */
export interface Posse {
  /** 0 = arma baixa, 1 = apontando. */
  mira: number;
  /** Inclinação da vista (rad, para cima positivo). */
  alto: number;
  /** Coice de agora (0 a 1) e quanto o dedo aperta. */
  coice: number;
  aperta: number;
  /** Trocando o pente, puxando o ferrolho ou jogando: de 0 a 1; −1 = não está. */
  troca: number;
  ferrolho: number;
  joga: number;
  /** Acabou de sacar (0) até pronta (1). */
  saca: number;
}
export const novaPosse = (): Posse => ({ mira: 0, alto: 0, coice: 0, aperta: 0, troca: -1, ferrolho: -1, joga: -1, saca: 1 });

const suave = (t: number) => THREE.MathUtils.smoothstep(t, 0, 1);
const faixa = (t: number, a: number, b: number) => suave(THREE.MathUtils.clamp((t - a) / (b - a), 0, 1));
const { lerp } = THREE.MathUtils;
const mix = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const E = new THREE.Euler(0, 0, 0, 'YXZ');
const P = new THREE.Vector3();

/**
 * Põe a arma nas mãos por cima da pose que o corpo já tem (parado, andando, correndo). A arma vira
 * filha do corpo; as mãos vão até ela.
 */
export function empunha(m: CharacterModel, a: ArmaFeita, p: Posse): void {
  const { jeito } = ARMA[a.nome];
  const med = MEDIDA[a.nome];
  const L = LUGAR[jeito];
  if (a.raiz.parent !== m.group) m.group.add(a.raiz);
  const k = jeito === 'joga' && p.joga >= 0 ? 1 : suave(p.mira);
  let mao = mix(L.baixa.mao, L.mira.mao, k);
  const giro = mix(L.baixa.giro, L.mira.giro, k);
  const tronco = lerp(L.baixa.tronco, L.mira.tronco, k);
  let duas = lerp(L.baixa.duas, L.mira.duas, k);
  const alto = p.alto * k;

  if (jeito === 'longa' && !med.coronha) duas = k;
  // o tronco vira e acompanha a altura da mira; a cabeça continua no alvo
  // (mirando, a perna acompanha: um pé na frente do outro)
  m.hips.rotation.y += tronco * 0.6 * k;
  m.spine.rotation.y += tronco * (1 - 0.6 * k);
  m.spine.rotation.x += -alto * 0.22 + (jeito === 'longa' ? 0.05 * k : 0);
  m.head.rotation.y += -tronco * (0.5 + 0.5 * k);
  if (k > 0.02) {
    m.head.rotation.x = lerp(m.head.rotation.x, -alto * 0.7 + (jeito === 'longa' ? 0.13 : 0.03), k);
    if (jeito === 'longa') m.head.rotation.z += -0.1 * k;
  }

  if (jeito === 'joga') {
    // o braço passa por cima da cabeça e solta na frente
    if (p.joga >= 0) {
      const t = p.joga;
      const atras: V3 = [-0.34, 1.62, -0.2];
      const cima: V3 = [-0.24, 1.93, 0.12];
      const frente: V3 = [-0.12, 1.5, 0.52];
      const solto: V3 = [-0.02, 1.06, 0.36];
      mao = t < 0.3 ? mix(atras, cima, suave(t / 0.3)) : t < 0.5 ? mix(cima, frente, suave((t - 0.3) / 0.2)) : mix(frente, solto, suave((t - 0.5) / 0.5));
      m.spine.rotation.y += 0.3 - 0.75 * faixa(t, 0.1, 0.55);
      m.spine.rotation.x += 0.26 * faixa(t, 0.2, 0.5) * (1 - faixa(t, 0.7, 1));
    }
  } else {
    // a mira sobe e desce em volta do ombro
    const [y, z] = [mao[1] - OMBRO, mao[2]];
    const [s, c] = [Math.sin(alto), Math.cos(alto)];
    mao = [mao[0], OMBRO + y * c + z * s, z * c - y * s];
    giro[0] += alto;
    // coice: a arma vem para trás e o cano sobe
    mao[2] -= p.coice * (jeito === 'longa' ? 0.026 : 0.042);
    giro[0] += p.coice * (jeito === 'longa' ? 0.045 : 0.15);
    mao[1] += p.coice * 0.012;
  }
  // sai da cintura (ou das costas) ao ser sacada
  if (p.saca < 1) {
    const q = 1 - suave(p.saca);
    mao = mix(mao, [-0.27, 0.86, 0.02], q);
    giro[0] += -0.7 * q;
  }

  let esquerda: V3 | null = null;
  let segura = duas;
  let pente = 0;
  let puxado = 0;
  if (p.troca >= 0) {
    // tomba a arma, tira o pente, busca outro na cintura, encaixa e puxa o ferrolho
    const t = p.troca;
    const q = faixa(t, 0, 0.12) * (1 - faixa(t, 0.88, 1));
    giro[0] += 0.34 * q * (1 - k * 0.3);
    giro[2] += (jeito === 'mao' ? -0.35 : -0.5) * q;
    if (jeito === 'mao') mao = mix(mao, [-0.1, 1.28, 0.36], q);
    else mao = mix(mao, [-0.13, 1.24, 0.3], q);
    E.set(-giro[0], giro[1], giro[2]);
    const em = (v: readonly number[]): V3 => {
      P.set(v[0], v[1], v[2]).applyEuler(E);
      return [mao[0] + P.x, mao[1] + P.y, mao[2] + P.z];
    };
    const noPente = em(med.pente);
    const fora = em([med.pente[0], med.pente[1] - 0.13, med.pente[2]]);
    const alca = em([0.012, med.janela[1] + 0.02, med.janela[2] + 0.01]);
    const descanso = em(med.frente);
    if (t < 0.14) esquerda = mix(descanso, noPente, suave(t / 0.14));
    else if (t < 0.26) esquerda = mix(noPente, fora, suave((t - 0.14) / 0.12));
    else if (t < 0.4) esquerda = mix(fora, CINTURA, suave((t - 0.26) / 0.14));
    else if (t < 0.56) esquerda = mix(CINTURA, fora, suave((t - 0.4) / 0.16));
    else if (t < 0.66) esquerda = mix(fora, noPente, suave((t - 0.56) / 0.1));
    else if (t < 0.76) esquerda = mix(noPente, alca, suave((t - 0.66) / 0.1));
    else if (t < 0.88) esquerda = alca;
    else esquerda = mix(alca, descanso, suave((t - 0.88) / 0.12));
    pente = t < 0.14 ? 0 : t < 0.26 ? (t - 0.14) / 0.12 : t < 0.4 ? 2 : t < 0.56 ? 1 : t < 0.66 ? 1 - (t - 0.56) / 0.1 : 0;
    puxado = t < 0.76 ? 0 : t < 0.83 ? (t - 0.76) / 0.07 : Math.max(0, 1 - (t - 0.83) / 0.03);
    if (t > 0.76 && t < 0.83) esquerda[2] -= puxado * med.curso * 0.9;
    segura = 1;
  }
  let direita = mao;
  if (p.ferrolho >= 0 && a.nome === 'precisao') {
    // a mão direita larga a empunhadura, levanta a bolota, puxa, empurra e abaixa
    const t = p.ferrolho;
    puxado = t < 0.3 ? 0 : t < 0.52 ? (t - 0.3) / 0.22 : t < 0.76 ? 1 - (t - 0.52) / 0.24 : 0;
    E.set(-giro[0], giro[1], giro[2]);
    P.set(-0.055, 0.055, -0.04 - med.curso * puxado).applyEuler(E);
    const bolota: V3 = [mao[0] + P.x, mao[1] + P.y, mao[2] + P.z];
    direita = mix(mao, bolota, faixa(t, 0.12, 0.28) * (1 - faixa(t, 0.8, 0.95)));
  } else if (p.coice > 0.3 && med.curso) puxado = Math.max(puxado, (p.coice - 0.3) / 0.7);

  E.set(-giro[0], giro[1], giro[2]);
  a.raiz.position.set(...mao);
  a.raiz.rotation.copy(E);
  a.mexe(puxado, p.aperta, pente, puxado);
  if (!esquerda && segura > 0.01) {
    P.set(...med.frente).applyEuler(E);
    esquerda = [mao[0] + P.x, mao[1] + P.y, mao[2] + P.z];
  }
  m.pega(null, direita);
  if (esquerda) m.pega(esquerda, null, segura);
  else if (jeito === 'joga' && (p.mira > 0.05 || p.joga >= 0)) m.pega([0.16, 1.42 + alto * 0.3, 0.5], null, p.joga >= 0 ? 1 - faixa(p.joga, 0.2, 0.7) : k);
}
