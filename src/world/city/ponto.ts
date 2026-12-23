import * as THREE from 'three';
import type { Ponto, Rede } from './Rede';
import { COL, Frame, type HeightFn, type PB, type PropColliders, type V3 } from './malha';

/** Pontos de ônibus: a placa no poste e, onde cabe, o abrigo com banco. Entram na malha do bloco. */

const cor = (h: string) => new THREE.Color(h);
const FERRO = cor('#c9cdcf');
const TELHA = cor('#2f669f');
const TELHA_BAIXO = cor('#6d8daa');
const PLACA = cor('#1b4f8f');
const PRETO = cor('#1c1e20');
const BANCO = cor('#b9b4a9');
const LISTRA = cor('#e0b62b');

/** O abrigo vai de `V0` a `V1` ao longo da calçada (a porta da frente do ônibus fica em 0). */
const V0 = -4.7;
const V1 = -1.35;
/** Fundo e frente do abrigo, a partir do poste (positivo = para a rua). */
const U0 = -1.35;
const U1 = 0.0;

/** Altura do piso onde se espera o ônibus. */
export const pisoDoPonto = (p: Ponto, heightAt: HeightFn): number => heightAt(p.x, p.z) + 0.15;

/** Onde quem espera fica de pé e onde se senta (lugar e altura do assento). */
export function lugaresDoPonto(p: Ponto): { espera: V3; banco: V3 | null } {
  const f = new Frame(p.x, p.z, p.ang);
  return { espera: f.P(-0.35, 0.15, 0), banco: p.abrigo ? f.P(U0 + 0.52, (V0 + V1) / 2, 0.62) : null };
}

export function pontosDoBloco(rede: Rede, dentro: (x: number, z: number) => boolean, heightAt: HeightFn, onde: (x: number, z: number) => { b: PB; d: PB; coll: PropColliders; sombra: { caixas: number[] } }): void {
  for (const p of rede.pontos) {
    if (!dentro(p.x, p.z)) continue;
    const { d, coll, sombra } = onde(p.x, p.z);
    const f = new Frame(p.x, p.z, p.ang);
    d.mat('liso');
    d.origin(p.x, heightAt(p.x, p.z), p.z, f.vx, f.vz);
    const alt = (u: number, v: number) => {
      const [x, , z] = f.P(u, v, 0);
      return heightAt(x, z);
    };
    let y = heightAt(p.x, p.z);
    if (p.abrigo === 2) {
      // plataforma de concreto na beira da avenida sem calçada
      const [a, b, c, e] = [U0 - 0.45, 0.42, V0 - 0.5, 1.5];
      y = Math.max(alt(a, c), alt(b, c), alt(a, e), alt(b, e), alt((a + b) / 2, (c + e) / 2));
      f.box(d, a, b, c, e, y - 0.6, y + 0.15, COL.concreto, COL.concreto);
      f.box(d, b - 0.14, b + 0.004, c, e, y + 0.1, y + 0.156, LISTRA, LISTRA);
      const [x, , z] = f.P((a + b) / 2, (c + e) / 2, 0);
      coll.boxes.push(x, y - 0.225, z, (b - a) / 2, 0.375, (e - c) / 2, p.ang);
    }
    // poste com a placa (o ônibus desenhado em branco no azul)
    f.box(d, -0.035, 0.035, -0.035, 0.035, y - 0.3, y + 2.75, FERRO, FERRO);
    coll.cyl.push(p.x, y + 1.3, p.z, 0.06, 1.3);
    const [pa, pb] = [y + 2.0, y + 2.72];
    // (a placa fica de frente para quem vem pela rua, dos dois lados)
    f.box(d, -0.62, 0.0, -0.012, 0.012, pa, pb, PLACA, PLACA);
    for (const s of [-1, 1]) {
      const v = s * 0.016;
      const fora = f.D(0, s, 0);
      const q = (u0: number, u1: number, y0: number, y1: number, c: THREE.Color, sai = 0) => d.quad(f.P(u0, v + s * sai, y0), f.P(u1, v + s * sai, y0), f.P(u1, v + s * sai, y1), f.P(u0, v + s * sai, y1), c, 0, fora);
      d.soPerto(() => {
        q(-0.55, -0.07, pa + 0.24, pa + 0.62, COL.branco);
        for (let k = 0; k < 4; k++) q(-0.52 + k * 0.112, -0.43 + k * 0.112, pa + 0.42, pa + 0.56, PLACA, 0.002);
        for (const u of [-0.47, -0.22]) q(u, u + 0.09, pa + 0.17, pa + 0.25, COL.branco);
        for (let k = 0; k < Math.min(3, p.linhas.length); k++) q(-0.55 + k * 0.17, -0.41 + k * 0.17, pa + 0.05, pa + 0.12, LISTRA);
      });
    }
    if (!p.abrigo) continue;
    const yb = p.abrigo === 2 ? y : Math.max(alt(U0, V0), alt(U0, V1), alt(U1, (V0 + V1) / 2));
    const piso = yb + 0.15;
    for (const v of [V0 + 0.12, V1 - 0.12]) {
      f.box(d, U0, U0 + 0.09, v - 0.045, v + 0.045, yb - 0.4, piso + 2.38, FERRO, FERRO);
      const [x, , z] = f.P(U0 + 0.045, v, 0);
      coll.cyl.push(x, piso + 1.1, z, 0.07, 1.2);
      // braço que segura a telha
      f.box(d, U0, U1 + 0.1, v - 0.03, v + 0.03, piso + 2.3, piso + 2.38, FERRO, FERRO);
    }
    // telha arqueada, clara por baixo
    const arco: [number, number][] = [[U0 - 0.12, 2.36], [U0 + 0.35, 2.47], [U0 + 0.9, 2.5], [U1 + 0.35, 2.42]];
    for (let k = 0; k < 3; k++) {
      const [[a, ya], [b, yc]] = [arco[k], arco[k + 1]];
      const t = (u: number, yy: number, v: number) => f.P(u, v, piso + yy);
      const nu = -(yc - ya);
      d.quad(t(a, ya, V0), t(b, yc, V0), t(b, yc, V1), t(a, ya, V1), TELHA, 0, f.D(nu, 0, b - a));
      d.quad(t(a, ya - 0.03, V0), t(b, yc - 0.03, V0), t(b, yc - 0.03, V1), t(a, ya - 0.03, V1), TELHA_BAIXO, 0, f.D(-nu, 0, -(b - a)), 0.7);
    }
    f.box(d, U1 + 0.33, U1 + 0.37, V0, V1, piso + 2.3, piso + 2.43, TELHA, TELHA);
    // banco de concreto e a faixa de encosto
    f.box(d, U0 + 0.14, U0 + 0.58, V0 + 0.3, V1 - 0.3, piso + 0.38, piso + 0.47, BANCO, BANCO);
    for (const v of [V0 + 0.6, V1 - 0.6]) f.box(d, U0 + 0.22, U0 + 0.5, v - 0.08, v + 0.08, yb - 0.2, piso + 0.38, BANCO, BANCO);
    f.box(d, U0 + 0.03, U0 + 0.07, V0 + 0.15, V1 - 0.15, piso + 0.75, piso + 1.55, TELHA_BAIXO, TELHA_BAIXO);
    d.soPerto(() => f.box(d, U0 + 0.07, U0 + 0.075, V0 + 0.4, V1 - 0.4, piso + 0.85, piso + 1.45, COL.branco, PRETO));
    const [bx, , bz] = f.P(U0 + 0.36, (V0 + V1) / 2, 0);
    coll.boxes.push(bx, piso + 0.235, bz, 0.22, 0.235, (V1 - V0) / 2 - 0.3, p.ang);
    const [tx, , tz] = f.P((U0 + U1) / 2, (V0 + V1) / 2, 0);
    sombra.caixas.push(tx, piso + 2.38, piso + 2.48, tz, (U1 - U0) / 2 + 0.2, (V1 - V0) / 2, p.ang);
  }
}
