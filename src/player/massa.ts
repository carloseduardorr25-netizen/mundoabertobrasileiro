import * as THREE from 'three';
import { OSSO as O } from './corpo';
import { X } from './esqueleto';
import { G, V, clamp, smoothstep, type Modelo, type Pesos } from './quadros';

/**
 * O corpo de quem joga muda com o treino e a comida: a mesma malha, levada para fora onde entra músculo
 * ou gordura. Vai antes dos ossos de ajuda, então serve para qualquer roupa.
 */

const DA_CABECA = new Set<number>([O.cabeca, X.queixo, X.olhoL, X.olhoR, X.cimaL, X.cimaR, X.baixoL, X.baixoR, X.sobrancelhaL, X.sobrancelhaR, X.cantoL, X.cantoR]);
const DO_BRACO = new Set<number>([O.bracoL, O.bracoR, O.antebracoL, O.antebracoR]);
const partes = (w: Pesos): [number, number] => {
  let [b, h, t] = [0, 0, 0];
  for (const [o, q] of w) {
    t += q;
    if (DO_BRACO.has(o) || o > 12 && !DA_CABECA.has(o) && o !== X.pescoco) b += q;
    else if (DA_CABECA.has(o)) h += q;
    else if (o === X.pescoco) h += q * 0.5;
  }
  return t ? [b / t, h / t] : [0, 0];
};

/** A barriga cai em cima do cós: em cima vai se perdendo, embaixo some depressa (a barra da camisa não afunda na bermuda). */
const barriga = (y: number, meio: number, cima: number, baixo: number): number => G(y - meio, y > meio ? cima : baixo);

/** `mu` e `go`: músculo e gordura a mais (ou a menos) que o corpo de começo, em décimos (−3 a 10). */
export function encorpa(m: Modelo, [mu10, go10]: [number, number]): void {
  const [mu, go] = [mu10 / 10, go10 / 10];
  if (!mu && !go) return;
  m.p.forEach((p, i) => {
    const [b, h] = partes(m.w[i]);
    const q = Math.max(0, 1 - b - h);
    const [x, y, z] = [p.x, p.y, p.z];
    const s = Math.sign(x) || 1;
    const ax = Math.abs(x);
    const r = V(0, 0, 0);
    if (q > 0.001) {
      const kx = 1 + go * (0.25 * barriga(y, 1.05, 0.16, 0.1) + 0.1 * G(y - 0.84, 0.12) + 0.09 * G(y - 1.32, 0.13)) + mu * (0.135 * G(y - 1.3, 0.12) + 0.03 * G(y - 1.12, 0.09));
      const meio = Math.sqrt(clamp(1 - (ax / 0.19) ** 2, 0, 1));
      let zz = z;
      if (z > 0) {
        zz += go * meio * (0.105 * barriga(y, 1.06, 0.12, 0.085) + 0.03 * G(y - 1.24, 0.1));
        // peito
        zz += mu * 0.034 * Math.exp(-(((ax - 0.072) / 0.062) ** 2) - ((y - 1.288) / 0.06) ** 2);
      } else zz -= go * meio * (0.03 * G(y - 1.05, 0.2) + 0.016 * G(y - 0.86, 0.1)) + mu * 0.028 * G(y - 1.27, 0.11) * G(ax - 0.08, 0.09);
      const yy = y + mu * 0.022 * G(ax - 0.085, 0.045) * G(y - 1.425, 0.035);
      const kp = (1 + 0.13 * go + 0.11 * mu * (0.4 + G(y - 0.7, 0.16) + 0.7 * G(y - 0.34, 0.09))) * (y < 0.12 ? 0 : 1) + (y < 0.12 ? 1 : 0);
      const e = 0.095;
      const perna = V(s * Math.max(0, e + (ax - e) * (ax < 0.02 && y > 0.72 ? 1 : kp)), y, z * kp);
      r.addScaledVector(perna.lerp(V(x * kx, yy, zz), smoothstep(y, 0.72, 0.86)), q);
    }
    if (b > 0.001) {
      const e = 0.2;
      const some = smoothstep(y, 0.855, 0.92);
      const k = 1 + some * (0.17 * go + mu * (0.54 * G(y - 1.245, 0.085) + 0.32 * G(y - 1.03, 0.06) + 0.38 * G(y - 1.355, 0.06)));
      const abre = mu * 0.024 + Math.max(0, go) * (0.02 + 0.022 * smoothstep(1.36 - y, 0, 0.3));
      r.addScaledVector(V(s * (e + abre + (ax - e) * k), y, z * k), b);
    }
    if (h > 0.001) {
      let [hx, hz] = [x, z];
      const pescoco = 1 - smoothstep(y, 1.5, 1.56);
      const baixo = 1 - smoothstep(y, 1.565, 1.645);
      hx *= 1 + (0.17 * mu + 0.1 * go) * pescoco + 0.09 * go * baixo * (1 - pescoco);
      hz *= 1 + (0.1 * mu + 0.08 * go) * pescoco;
      const fr = smoothstep(z, 0.02, 0.07);
      hx += s * 0.004 * go * G(y - 1.62, 0.022) * G(ax - 0.054, 0.02);
      hz += fr * 0.002 * go * G(ax - 0.045, 0.02) * G(y - 1.62, 0.02) + Math.max(0, go) * 0.015 * smoothstep(z, 0, 0.05) * G(y - 1.527, 0.02);
      r.addScaledVector(V(hx, y, hz), h);
    }
    p.copy(r as THREE.Vector3);
  });
}
