import * as THREE from 'three';
import type { BracoDoSinal, Rede } from './Rede';
import { COL, Frame, type HeightFn, type PB, type PropColliders, type V3 } from './malha';

/**
 * Semáforos da cidade: o poste de ferro na beira da rua com o braço por cima da pista e a caixa com as
 * três lentes, e outra caixa baixa no próprio poste. Entram na malha das casas do bloco (nenhum desenho
 * a mais); só a lente acesa é desenhada à parte.
 */

const cor = (h: string) => new THREE.Color(h);
const FERRO = cor('#83888a');
const CAIXA = cor('#191b1d');
const ANTEPARO = cor('#0d0e0f');
const APAGADA = [cor('#3a0d0b'), cor('#3a2a08'), cor('#0a2c14')];

/** Altura do braço (fundo da caixa pendurada) e da caixa baixa. */
const ALTO = 5.05;
const BAIXO = 2.55;
const PASSO = 0.36;
/** Raio da lente. */
export const LENTE = 0.135;

/** Quanto o braço avança por cima da pista. */
const braco = (b: BracoDoSinal) => b.meia / 2 + 0.55;

/** Centro de cada lente de um semáforo: duas caixas, cada uma com vermelho, amarelo e verde de cima para baixo. */
export function lentes(b: BracoDoSinal, chao: number): V3[] {
  const f = new Frame(b.x, b.z, b.ang);
  const o: V3[] = [];
  for (const [v, y] of [[braco(b), ALTO], [0, BAIXO]]) for (let k = 0; k < 3; k++) o.push(f.P(v ? 0.19 : 0.27, v, chao + y + 0.24 + (2 - k) * PASSO));
  return o;
}

function tubo(b: PB, a: V3, c: V3, r0: number, r1: number, lados: number, col: THREE.Color): void {
  const d = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize();
  const u = new THREE.Vector3(0, 1, 0);
  if (Math.abs(d.y) > 0.9) u.set(1, 0, 0);
  const s = new THREE.Vector3().crossVectors(d, u).normalize();
  u.crossVectors(s, d);
  const em = (p: V3, r: number, t: number): V3 => [0, 1, 2].map((k) => p[k] + (s.getComponent(k) * Math.cos(t) + u.getComponent(k) * Math.sin(t)) * r) as unknown as V3;
  for (let k = 0; k < lados; k++) {
    const [t0, t1] = [(k / lados) * Math.PI * 2, ((k + 1) / lados) * Math.PI * 2];
    const m = (t0 + t1) / 2;
    const fora: V3 = [0, 1, 2].map((q) => s.getComponent(q) * Math.cos(m) + u.getComponent(q) * Math.sin(m)) as unknown as V3;
    b.quad(em(a, r0, t0), em(a, r0, t1), em(c, r1, t1), em(c, r1, t0), col, 0, fora);
  }
}

/** Constrói os semáforos do bloco (`dentro` diz quais são dele). */
export function semaforosDoBloco(rede: Rede, dentro: (x: number, z: number) => boolean, heightAt: HeightFn, onde: (x: number, z: number) => { b: PB; coll: PropColliders }): void {
  for (const s of rede.semaforos) {
    for (const q of s.bracos) {
      if (!dentro(q.x, q.z)) continue;
      const { b, coll } = onde(q.x, q.z);
      const y = heightAt(q.x, q.z);
      const f = new Frame(q.x, q.z, q.ang);
      const L = braco(q);
      b.mat('liso');
      b.origin(q.x, y, q.z, f.vx, f.vz);
      // sapata, poste que afina e o braço com a escora
      f.box(b, -0.17, 0.17, -0.17, 0.17, y - 0.2, y + 0.06, COL.concreto, COL.concreto);
      const alto = ALTO + 0.62;
      tubo(b, f.P(0, 0, y), f.P(0, 0, y + alto + 0.35), 0.1, 0.075, 7, FERRO);
      tubo(b, f.P(0, 0, y + alto), f.P(0, L + 0.12, y + alto + 0.1), 0.06, 0.045, 6, FERRO);
      b.soPerto(() => tubo(b, f.P(0, 0, y + alto - 0.75), f.P(0, Math.min(1.1, L * 0.5), y + alto + 0.02), 0.028, 0.028, 5, FERRO));
      for (const [v, base, u] of [[L, ALTO, 0], [0, BAIXO, 0.09]]) {
        const [a, c] = [y + base, y + base + PASSO * 3 + 0.12];
        // anteparo atrás e a caixa
        if (u === 0) f.box(b, -0.03, 0.0, v - 0.32, v + 0.32, a - 0.14, c + 0.14, ANTEPARO, ANTEPARO);
        f.box(b, u, u + 0.17, v - 0.18, v + 0.18, a, c, CAIXA, CAIXA);
        for (let k = 0; k < 3; k++) {
          const yl = y + base + 0.24 + (2 - k) * PASSO;
          // lente apagada
          const n = 8;
          for (let i = 1; i < n - 1; i += 2) {
            const p = (j: number) => f.P(u + 0.175, v + Math.cos((j / n) * Math.PI * 2) * LENTE, yl + Math.sin((j / n) * Math.PI * 2) * LENTE);
            b.quad(p(0), p(i), p(i + 1), p(Math.min(n - 1, i + 2)), APAGADA[k], 0, f.D(1, 0, 0));
          }
          // aba que faz sombra na lente
          b.soPerto(() => {
            for (let i = 0; i < 4; i++) {
              const t = (j: number) => Math.PI * (0.02 + (j / 4) * 0.96);
              const [t0, t1] = [t(i), t(i + 1)];
              const R = LENTE + 0.02;
              const P = (t2: number, uu: number) => f.P(uu, v + Math.cos(t2) * R, yl + Math.sin(t2) * R);
              const m = (t0 + t1) / 2;
              const fora = f.D(0, Math.cos(m), Math.sin(m));
              const [d0, d1] = [u + 0.17, u + 0.37];
              b.quad(P(t0, d0), P(t1, d0), P(t1, d1), P(t0, d1), CAIXA, 0, fora);
              b.quad(P(t1, d0), P(t0, d0), P(t0, d1), P(t1, d1), CAIXA, 0, [-fora[0], -fora[1], -fora[2]]);
            }
          });
        }
      }
      coll.cyl.push(q.x, y + 2.5, q.z, 0.12, 2.5);
    }
  }
}

/** Uma faixa pintada: rua, posições ao longo dela e deslocamentos do eixo (para a esquerda de quem anda no rumo da rua). */
export interface Pintura {
  vi: number;
  s0: number;
  s1: number;
  o0: number;
  o1: number;
  cor: 'branco' | 'amarelo';
}

/** Linhas de parada, faixas de pedestre e as vagas pintadas dos pontos de ônibus. */
export function pinturaDoTransito(rede: Rede): Pintura[] {
  const o: Pintura[] = [];
  for (const { bracos } of rede.semaforos) {
    for (const b of bracos) {
      const t = rede.trechos[b.trecho];
      // quem chega na ponta s1 anda no rumo da rua: a direita dele é o lado negativo
      const lado = b.fim ? -1 : 1;
      const m = b.meia;
      const faixa = (s: number, w: number, a: number, c: number, cor: Pintura['cor'] = 'branco') => o.push({ vi: t.vi, s0: s - w / 2, s1: s + w / 2, o0: Math.min(a, c), o1: Math.max(a, c), cor });
      if (!b.zebra && t.via.piso === 'asfalto' && Math.hypot(b.linha.x, b.linha.z) > 20) faixa(b.s, 0.35, lado * 0.25, lado * (m - 0.2));
      if (!b.zebra) continue;
      faixa(b.s, 0.35, lado * 0.25, lado * (m - 0.2));
      const fora = b.fim ? 1 : -1;
      const meio = b.s + fora * 2.35;
      const n = Math.floor((2 * m - 0.6) / 0.95);
      const ini = (-(n - 1) * 0.95) / 2;
      for (let k = 0; k < n; k++) faixa(meio, 2.7, ini + k * 0.95 - 0.23, ini + k * 0.95 + 0.23);
    }
  }
  for (const p of rede.pontos) {
    const t = rede.trechos[p.sentido >> 1];
    if (t.via.piso !== 'asfalto') continue;
    const frente = p.sentido & 1;
    const lado = frente ? -1 : 1;
    const m = t.via.pista / 2;
    // vaga do ônibus: tracejado amarelo no chão, com a porta da frente em `s`
    const [a, b] = frente ? [p.s - 10.4, p.s + 1.7] : [p.s - 1.7, p.s + 10.4];
    const dentro = m - 2.85;
    const poe = (s0: number, s1: number, o0: number, o1: number) => o.push({ vi: t.vi, s0, s1, o0: Math.min(lado * o0, lado * o1), o1: Math.max(lado * o0, lado * o1), cor: 'amarelo' });
    for (let s = a; s < b - 0.4; s += 1.2) poe(s, Math.min(b, s + 0.7), dentro, dentro + 0.12);
    for (const s of [a, b - 0.12]) poe(s, s + 0.12, dentro, m - 0.12);
  }
  return o;
}
