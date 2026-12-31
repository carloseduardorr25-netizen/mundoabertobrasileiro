import * as THREE from 'three';
import type { CharacterModel } from '../../player/CharacterModel';

type V3 = [number, number, number];
/** Quanto dura cada golpe (s), quanto tira de vida (de 100) e até onde alcança (m). Os três últimos se aprendem na academia. */
export const GOLPES = [
  { nome: 'direto', dura: 0.34, dano: 13, alcance: 1.5 },
  { nome: 'cruzado', dura: 0.4, dano: 16, alcance: 1.5 },
  { nome: 'gancho', dura: 0.46, dano: 22, alcance: 1.5 },
  { nome: 'joelhada', dura: 0.5, dano: 25, alcance: 1.45 },
  { nome: 'chute no peito', dura: 0.56, dano: 28, alcance: 1.75 },
  { nome: 'chute giratório', dura: 0.7, dano: 34, alcance: 1.8 },
] as const;
/** Em que parte do golpe a mão (ou o pé) chega. */
export const CHEGA = 0.42;

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const suave = (t: number) => smoothstep(t, 0, 1);
const mix = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

/**
 * Por cima da pose de andar: mãos na altura do queixo (`w`: quanto) e o golpe `g` que está saindo
 * (−1: nenhum), na parte `k` dele. `veloz`: andando, as pernas não entram na guarda.
 */
export function poseDeBriga(m: CharacterModel, g: number, k: number, w: number, veloz: number): void {
  let e: V3 = [0.13, 1.37, 0.31];
  let d: V3 = [-0.13, 1.35, 0.22];
  let tronco = -0.18;
  let frente = 0.08;
  let perna = 0;
  // arma, estica depressa e recolhe
  const arma = suave(clamp(k / 0.18, 0, 1)) * (1 - suave(clamp((k - 0.18) / 0.2, 0, 1)));
  const vai = suave(clamp((k - 0.16) / 0.26, 0, 1)) * (1 - suave(clamp((k - 0.52) / 0.48, 0, 1)));
  if (g >= 0) {
    if (g === 0) {
      e = mix(mix(e, [0.17, 1.34, 0.16], arma), [0.0, 1.46, 0.7], vai);
      tronco += 0.2 * arma - 0.42 * vai;
    } else if (g === 1) {
      d = mix(mix(d, [-0.2, 1.33, 0.08], arma), [0.02, 1.46, 0.72], vai);
      tronco += -0.3 * arma + 0.85 * vai;
    } else if (g === 2) {
      // o gancho vem de baixo e de lado
      const lado: V3 = [0.42, 1.24, 0.28];
      e = mix(mix(e, [0.32, 1.12, 0.06], arma), vai < 0.5 ? lado : mix(lado, [-0.05, 1.5, 0.56], (vai - 0.5) * 2), Math.min(1, vai * 2));
      tronco += 0.42 * arma - 0.75 * vai;
    } else if (g === 3) {
      // as mãos puxam para baixo e o joelho sobe
      e = mix(mix(e, [0.12, 1.5, 0.5], arma), [0.2, 1.08, 0.2], vai);
      d = mix(mix(d, [-0.12, 1.5, 0.5], arma), [-0.2, 1.08, 0.2], vai);
      frente += 0.2 * arma - 0.22 * vai;
      perna = vai;
    } else {
      e = mix(e, [0.24, 1.32, 0.18], vai);
      d = mix(d, [-0.3, 1.2, 0.02], vai);
      if (g === 4) frente -= 0.42 * vai;
      perna = vai;
    }
    if (g < 3) frente += 0.12 * vai;
  }
  m.hips.rotation.y += tronco * 0.4 * w;
  m.spine.rotation.y += tronco * 0.6 * w;
  m.spine.rotation.x += frente * w;
  m.head.rotation.y -= tronco * 0.9 * w;
  // parado, um pé fica na frente do outro e os joelhos dobram um pouco
  const p = w * clamp(1 - veloz / 1.2, 0, 1);
  m.legR.rotation.x -= 0.3 * p;
  m.kneeR.rotation.x += 0.3 * p;
  m.legL.rotation.x += 0.16 * p;
  m.kneeL.rotation.x += 0.24 * p;
  m.hips.position.y -= 0.035 * p;
  if (g >= 3) {
    // a perna do golpe sai do chão; a outra fica firme
    const sobe = Math.max(arma, perna) * w;
    m.legR.rotation.x = lerp(m.legR.rotation.x, 0.02, sobe);
    m.kneeR.rotation.x = lerp(m.kneeR.rotation.x, 0.12, sobe);
    if (g === 3) {
      m.legL.rotation.x = lerp(m.legL.rotation.x, 0.45 * arma - 1.75 * perna, sobe);
      m.kneeL.rotation.x = lerp(m.kneeL.rotation.x, 0.6 * arma + 1.95 * perna, sobe);
    } else if (g === 4) {
      // encolhe, e o pé vai reto no peito
      const rec = suave(clamp(k / 0.28, 0, 1)) * (1 - suave(clamp((k - 0.28) / 0.14, 0, 1)));
      m.legL.rotation.x = lerp(m.legL.rotation.x, -1.66 * Math.max(rec, perna), sobe);
      m.kneeL.rotation.x = lerp(m.kneeL.rotation.x, 0.06 + 1.7 * rec * (1 - perna * 0.8), sobe);
      m.footL.rotation.x = -0.35 * perna;
    } else {
      // o corpo inteiro dá a volta com a perna aberta
      m.hips.rotation.y += Math.PI * 2 * suave(clamp((k - 0.06) / 0.8, 0, 1)) * w;
      m.hips.rotation.z -= 0.34 * perna * w;
      m.legL.rotation.x = lerp(m.legL.rotation.x, -0.9 * perna, sobe);
      m.legL.rotation.z = -1.0 * perna * w;
      m.kneeL.rotation.x = lerp(m.kneeL.rotation.x, 0.9 * arma + 0.1, sobe);
    }
  }
  m.pega(e, d, w);
}
