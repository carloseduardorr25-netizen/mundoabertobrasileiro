import * as THREE from 'three';
import { JUNTA as J, OSSO as O } from './corpo';

/**
 * O esqueleto completo de quem fica perto da câmera. Os 13 ossos de sempre (corpo.ts) mandam nas poses;
 * estes vêm depois e se arrumam sozinhos: metade do giro em cada dobra (para o braço não murchar),
 * torção do antebraço, clavícula, mãos com 15 juntas cada, ponta do pé e os ossos do rosto.
 */

const B = O.peR + 1;
export const X = {
  // (rosto e pescoço primeiro: é só o que as outras pessoas têm)
  pescoco: B, queixo: B + 1, olhoL: B + 2, olhoR: B + 3, cimaL: B + 4, cimaR: B + 5, baixoL: B + 6, baixoR: B + 7,
  sobrancelhaL: B + 8, sobrancelhaR: B + 9, cantoL: B + 10, cantoR: B + 11,
  claviculaL: B + 12, claviculaR: B + 13, maoL: B + 14, maoR: B + 15, torceL: B + 16, torceR: B + 17,
  cotoveloL: B + 18, cotoveloR: B + 19, joelhoL: B + 20, joelhoR: B + 21, virilhaL: B + 22, virilhaR: B + 23, ombroL: B + 24, ombroR: B + 25,
  pontaL: B + 26, pontaR: B + 27,
} as const;
/** Dedo `d` (0 indicador ... 3 mínimo, 4 polegar), junta `k` (0 a 2), da mão de x negativo (0) ou positivo (1). */
export const ossoDoDedo = (lado: 0 | 1, d: number, k: number): number => B + 28 + lado * 15 + d * 3 + k;

type T3 = [number, number, number];
/** Meio da mão (z) e lugar do pulso. */
export const PULSO = 0.866;
export const MAO_Z = 0.012;
/** Cada dedo: de onde sai (a partir do meio da mão), para onde vai, para onde dobra, comprimento, grossura e quanto cada junta dobra solta e fechada. */
export interface Dedo {
  base: T3;
  dir: T3;
  palma: T3;
  comp: number;
  r: number;
  solta: T3;
  fechada: T3;
}
/** Parte de cada osso no comprimento do dedo. */
export const FALANGE = [0.45, 0.3, 0.25];
export function dedos(s: number): Dedo[] {
  const x = s * (J.ombroX + 0.006);
  const L: [number, number, number, number, number][] = [[0.0292, 0.076, 0.0089, 0.05, 0.794], [0.0098, 0.0845, 0.0092, 0.012, 0.79], [-0.0096, 0.079, 0.0087, -0.025, 0.7925], [-0.0276, 0.0625, 0.0077, -0.075, 0.8]];
  return [
    ...L.map(([z, comp, r, abre, y], n): Dedo => ({ base: [x, y, MAO_Z + z], dir: [0, -1, abre], palma: [-s, 0, 0], comp, r, solta: [0.2 + n * 0.055, 0.3 + n * 0.05, 0.2], fechada: [1.35, 1.75, 1.05] })),
    { base: [x - s * 0.007, 0.842, MAO_Z + 0.021], dir: [-s * 0.3, -0.74, 0.6], palma: [-s * 0.72, -0.1, -0.62], comp: 0.069, r: 0.0106, solta: [0.04, 0.16, 0.2], fechada: [0.5, 0.75, 0.75] },
  ];
}
/** O eixo em que o dedo dobra e o lado da palma, já a prumo com ele. */
export function eixos(d: Dedo): { D: THREE.Vector3; eixo: THREE.Vector3; F: THREE.Vector3 } {
  const D = new THREE.Vector3(...d.dir).normalize();
  const eixo = D.clone().cross(new THREE.Vector3(...d.palma)).normalize();
  return { D, eixo, F: eixo.clone().cross(D).normalize() };
}
/** Onde fica a junta `k` do dedo na pose solta, e o giro somado até ela. */
export function junta(d: Dedo, k: number): [THREE.Vector3, number] {
  const { D, F } = eixos(d);
  const p = new THREE.Vector3(...d.base);
  let a = 0;
  for (let i = 0; i < k; i++) {
    a += d.solta[i];
    p.addScaledVector(D, Math.cos(a) * FALANGE[i] * d.comp).addScaledVector(F, Math.sin(a) * FALANGE[i] * d.comp);
  }
  return [p, a];
}

/** Lugares dos ossos do rosto (o olho direito e o esquerdo são espelhados). */
export const FACE = { olho: [0.0318, 1.664, 0.0676] as T3, queixo: [0, 1.64, 0.004] as T3, sobrancelha: [0.03, 1.685, 0.08] as T3, canto: [0.026, 1.592, 0.076] as T3 };

/** Como o rosto está (0 a 1, ou -1 a 1 onde faz sentido). */
export interface Cara {
  /** Boca aberta. */
  abre: number;
  /** Cantos da boca: 1 sorriso, -1 triste. */
  sorri: number;
  /** Sobrancelhas: 1 levantadas, -1 franzidas. */
  testa: number;
  /** Pálpebra mais fechada (0 normal, 1 fechada; negativo arregala). */
  aperta: number;
}

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const EU = new THREE.Quaternion();

export class Esqueleto {
  readonly ossos: THREE.Bone[] = [];
  /** Quanto cada mão está fechada e virada (x negativo, x positivo). */
  readonly fecha = [0.1, 0.1];
  readonly vira = [0, 0];
  readonly cara: Cara = { abre: 0, sorri: 0, testa: 0, aperta: 0 };
  /** Para onde os olhos vão (lado, cima) em radianos. */
  readonly olhar = [0, 0];
  pisca = 0;
  private dobras: { b: THREE.Bone; eixo: THREE.Vector3; falta: number; lado: number }[] = [];

  /** `base`: os 13 ossos de sempre, na ordem. `desce`: quanto a cabeça foi encaixada nos ombros. `completo`: corpo e dedos também, e não só o rosto. */
  constructor(private base: THREE.Bone[], onde: (i: number) => THREE.Vector3, desce: number, private completo = true) {
    const novo = (pai: THREE.Bone, paiEm: THREE.Vector3, em: THREE.Vector3): THREE.Bone => {
      const b = new THREE.Bone();
      b.position.copy(em).sub(paiEm);
      pai.add(b);
      this.ossos.push(b);
      return b;
    };
    const filho = (i: number, em: THREE.Vector3) => novo(base[i], onde(i), em);
    const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const lados = (f: (s: 1 | -1) => void) => (f(-1), f(1));
    filho(O.tronco, onde(O.cabeca));
    const rosto = (q: T3, s = 1) => filho(O.cabeca, v(q[0] * s, q[1] - desce, q[2]));
    rosto(FACE.queixo);
    for (const q of [FACE.olho, FACE.olho, FACE.olho, FACE.sobrancelha, FACE.canto]) lados((s) => rosto(q, s));
    if (!completo) return;
    lados((s) => filho(O.tronco, v(s * 0.025, 1.405, 0.01)));
    lados((s) => filho(s < 0 ? O.antebracoL : O.antebracoR, v(s * (J.ombroX + 0.006), PULSO, MAO_Z)));
    lados((s) => filho(s < 0 ? O.antebracoL : O.antebracoR, v(s * (J.ombroX + 0.006), 0.95, 0.006)));
    lados((s) => filho(s < 0 ? O.bracoL : O.bracoR, onde(s < 0 ? O.antebracoL : O.antebracoR)));
    lados((s) => filho(s < 0 ? O.coxaL : O.coxaR, onde(s < 0 ? O.canelaL : O.canelaR)));
    lados((s) => filho(O.quadril, onde(s < 0 ? O.coxaL : O.coxaR)));
    lados((s) => filho(O.tronco, onde(s < 0 ? O.bracoL : O.bracoR)));
    lados((s) => filho(s < 0 ? O.peL : O.peR, v(s * J.pernaX, 0.022, 0.112)));
    for (const lado of [0, 1] as const) {
      const s = lado ? 1 : -1;
      const mao = this.ossos[X.maoL - B + lado];
      const pulso = v(s * (J.ombroX + 0.006), PULSO, MAO_Z);
      for (const d of dedos(s)) {
        const { eixo } = eixos(d);
        let [pai, em] = [mao, pulso];
        for (let k = 0; k < 3; k++) {
          const [p] = junta(d, k);
          pai = novo(pai, em, p);
          em = p;
          this.dobras.push({ b: pai, eixo, falta: d.fechada[k] - d.solta[k], lado });
        }
      }
    }
  }

  /** Arruma os ossos de ajuda para a pose que o corpo está fazendo agora. */
  ajusta(): void {
    const { base, ossos, cara } = this;
    const o = (i: number) => ossos[i - B];
    o(X.pescoco).quaternion.slerpQuaternions(EU, base[O.cabeca].quaternion, 0.5);
    if (this.completo) for (const lado of [0, 1]) {
      const s = lado ? 1 : -1;
      const braco = base[lado ? O.bracoR : O.bracoL];
      const ante = base[lado ? O.antebracoR : O.antebracoL];
      // metade do giro em cada dobra; o lado de fora do cotovelo e do joelho cresce um pouco
      o(X.ombroL + lado).quaternion.slerpQuaternions(EU, braco.quaternion, 0.5);
      const c = o(X.cotoveloL + lado);
      c.rotation.x = ante.rotation.x * 0.5;
      const e = Math.sin(clamp(-ante.rotation.x, 0, 2.6) / 2);
      c.position.set(ante.position.x, ante.position.y - 0.005 * e, ante.position.z - 0.009 * e);
      const coxa = base[lado ? O.coxaR : O.coxaL];
      const canela = base[lado ? O.canelaR : O.canelaL];
      o(X.virilhaL + lado).quaternion.slerpQuaternions(EU, coxa.quaternion, 0.5);
      const j = o(X.joelhoL + lado);
      j.rotation.x = canela.rotation.x * 0.5;
      const f = Math.sin(clamp(canela.rotation.x, 0, 2.6) / 2);
      j.position.set(canela.position.x, canela.position.y - 0.004 * f, canela.position.z + 0.012 * f);
      // braço subindo leva a clavícula junto
      const sobe = Math.acos(clamp(EIXO.set(0, -1, 0).applyQuaternion(braco.quaternion).dot(BAIXO), -1, 1));
      o(X.claviculaL + lado).rotation.set(0, 0, s * 0.3 * smoothstep(sobe, 0.5, 2.6));
      // punho: a mão vira, e o meio do antebraço vai pela metade
      const g = this.vira[lado];
      o(X.maoL + lado).rotation.y = g;
      o(X.torceL + lado).rotation.y = g * 0.5;
      // calcanhar no ar: os dedos ficam no chão
      const pe = base[lado ? O.peR : O.peL];
      const sola = coxa.rotation.x + canela.rotation.x + pe.rotation.x;
      o(X.pontaL + lado).rotation.x = -clamp(sola, 0, 0.65) * 0.9;
    }
    for (const lado of [0, 1]) {
      const s = lado ? 1 : -1;
      // rosto
      const fechado = clamp(this.pisca + Math.max(0, cara.aperta) * (1 - this.pisca), 0, 1);
      const [ox, oy] = this.olhar;
      o(X.olhoL + lado).rotation.set(-oy, ox, 0);
      o(X.cimaL + lado).rotation.x = lerp(-oy * 0.6 + Math.min(0, cara.aperta) * 0.18, 0.5, fechado);
      // (a pele no meio do caminho encolhe um pouco: a pálpebra vai para a frente para não encostar no olho)
      o(X.cimaL + lado).position.z = this.casa(X.cimaL + lado).z + 0.0017 * fechado;
      o(X.baixoL + lado).rotation.x = -0.1 * fechado - 0.05 * Math.max(0, cara.sorri) - oy * 0.15;
      const sb = o(X.sobrancelhaL + lado);
      sb.position.set(s * (FACE.sobrancelha[0] + Math.min(0, cara.testa) * 0.0025), this.casa(X.sobrancelhaL + lado).y + cara.testa * (cara.testa > 0 ? 0.006 : 0.0045), sb.position.z);
      sb.rotation.z = s * Math.min(0, cara.testa) * -0.16;
      const ct = o(X.cantoL + lado);
      const k = this.casa(X.cantoL + lado);
      ct.position.set(k.x + s * Math.max(0, cara.sorri) * 0.0045, k.y + cara.sorri * 0.0055 - cara.abre * 0.004, k.z - Math.max(0, cara.sorri) * 0.003);
    }
    o(X.queixo).rotation.x = cara.abre * 0.24;
    for (const d of this.dobras) d.b.quaternion.setFromAxisAngle(d.eixo, d.falta * this.fecha[d.lado]);
  }

  private casas = new Map<number, THREE.Vector3>();
  /** O lugar do osso com o rosto neutro. */
  private casa(i: number): THREE.Vector3 {
    let p = this.casas.get(i);
    if (!p) this.casas.set(i, (p = this.ossos[i - B].position.clone()));
    return p;
  }
}
const EIXO = new THREE.Vector3();
const BAIXO = new THREE.Vector3(0, -1, 0);
