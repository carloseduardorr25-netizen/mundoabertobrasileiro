import * as THREE from 'three';
import { OSSO as O, Malha, PESCOCO_FINO, cabeleira, chapeu, montaGente, sobreA, type Forma } from './corpo';
import { braco, dobrada, perna, quadril, saia, tronco } from './classico';
import { cabelo } from './cabelo';
import { bone } from './bone';
import { enxuga } from './enxuga';
import { X } from './esqueleto';
import { montaCabeca, peleVirada, remapa } from './rosto';
import { G, Modelo, V, clamp, entre, lerp, smoothstep, type Pesos } from './quadros';

/**
 * Os moradores: a mesma malha de quem joga (sem os enfeites dele), que muda de forma para cada um: homem ou
 * mulher, magro, forte, gordo, velho, e o desenho do rosto. As versões leves saem dela uma vez por tipo de roupa.
 */

/** Triângulos do corpo (sem cabelo nem chapéu) em cada versão: quem conversa, e a rua de perto, no meio e longe. */
const TETO = [9999, 1900, 850, 400];

/** Só o que muda a malha: a forma do corpo e do rosto vem depois. */
function base(f: Forma): Modelo {
  const m = new Modelo();
  const { base: gola } = montaCabeca(m);
  const camisa = !!f.manga;
  const { furos } = tronco(m, camisa ? 'camisa' : f.nu ? 'nu' : 'regata', gola, 0.011);
  for (const s of [-1, 1]) {
    braco(m, s, furos[s < 0 ? 0 : 1], camisa, true);
    perna(m, s, f);
  }
  if (f.saia) saia(m, !!f.gente?.velho);
  else quadril(m, !!f.calca, !!f.nu, !!f.curta);
  if (f.gola) dobrada(m);
  // sem os ossos da mão: ela vai com o antebraço
  m.w = m.w.map((w) => w.map(([b, q]) => [b === X.maoL || b === X.torceL ? O.antebracoL : b === X.maoR || b === X.torceR ? O.antebracoR : b >= X.claviculaL ? (dedoEsquerdo(b) ? O.antebracoL : O.antebracoR) : b, q]));
  return m;
}
const dedoEsquerdo = (b: number) => b < X.pontaR + 1 + 15;

const bases = new Map<string, Modelo[]>();
function leve(f: Forma, n: number): Modelo {
  const chave = [f.manga, f.nu, f.saia ? (f.gente?.velho ? 2 : 1) : 0, f.curta, f.calca, f.tenis, f.aberto, f.meia, f.gola].map((q) => +(q ?? 0)).join('');
  let l = bases.get(chave);
  if (!l) bases.set(chave, (l = [base(f)]));
  while (l.length <= n) {
    const de = l[l.length - 1];
    // o rosto e a ponta dos pés seguram mais tempo a forma
    l.push(enxuga(de, TETO[l.length], (v) => (de.p[v].y > 1.54 && de.p[v].z > 0.02 ? 7 : de.p[v].y > 1.54 ? 1.6 : 1)));
  }
  return l[n];
}

// ------------------------------------------------------------------ a forma de cada um

type Linha = number[];
/** Altura, largura, frente, fundo. */
const MULHER: Linha[] = [[0.76, 1.0, 1.0, 1.05], [0.86, 1.02, 1.0, 1.12], [0.94, 0.95, 0.94, 1.02], [1.02, 0.85, 0.88, 0.88], [1.09, 0.8, 0.86, 0.84], [1.18, 0.82, 0.88, 0.85], [1.26, 0.855, 0.92, 0.86], [1.34, 0.865, 0.92, 0.87], [1.41, 0.85, 0.88, 0.88], [1.47, 0.76, 0.8, 0.8], [1.56, 0.78, 0.84, 0.82]];
const PERNA_DELA: Linha[] = [[0.03, 0.9], [0.1, 0.86], [0.3, 0.94], [0.47, 0.9], [0.62, 1.0], [0.76, 1.05]];
/** Rostos: mandíbula, comprido, nariz largo, nariz para a frente (mm), boca (mm), maçã (mm), testa (mm), queixo (mm). */
const ROSTOS: number[][] = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [-0.09, 0.05, -0.12, 2.6, -0.8, 1.6, -1, 1.5],
  [0.07, -0.03, 0.22, -1.6, 2.2, 1, 1.4, -1],
  [0.03, 0.045, 0.1, 3.4, 0.6, -1, 2, 2.4],
  [-0.05, -0.04, 0.16, -2.4, 1.6, 2.6, -1.6, -1.4],
  [-0.02, 0.025, -0.06, 1, -0.4, 3, 0.6, -2.4],
];

/** Leva um ponto da malha base para o corpo desta pessoa. `b` e `h`: quanto ele é do braço e da cabeça. */
function molda(f: Forma): (p: THREE.Vector3, b: number, h: number) => THREE.Vector3 {
  const { corpo, rosto, velho } = f.gente!;
  const M = f.mulher ? 1 : 0;
  const g = corpo === 'gordo' ? 1 : velho && corpo === 'normal' ? 0.22 : 0;
  const mg = corpo === 'magro' ? 1 : 0;
  const fo = corpo === 'forte' ? 1 : 0;
  const R = ROSTOS[rosto % ROSTOS.length].map((v, i) => (i > 2 ? v / 1000 : v) * (M ? 0.9 : 1.35));
  const UM = [1, 1, 1];
  const largoB = (1 - 0.19 * M) * (1 + 0.16 * g + 0.2 * fo * (1 - 0.6 * M) - 0.13 * mg - (velho ? 0.07 : 0));
  const vaiB = -0.025 * M + 0.013 * fo * (1 - M) - 0.004 * mg;
  return (p, b, h) => {
    const [x, y, z] = [p.x, p.y, p.z];
    const s = Math.sign(x) || 1;
    const ax = Math.abs(x);
    const r = V(0, 0, 0);
    const q = Math.max(0, 1 - b - h);
    if (q > 0.001) {
      const [mx, mf, mb] = M ? entre(MULHER, y) : UM;
      const kx = mx * (1 + g * (0.27 * G(y - 1.03, 0.17) + 0.1 * G(y - 0.84, 0.12) + 0.09 * G(y - 1.32, 0.13)) + fo * 0.08 * G(y - 1.3, 0.13) - mg * 0.075);
      let zz = z * (z > 0 ? mf : mb) * (1 + fo * 0.05 * G(y - 1.27, 0.1) - mg * 0.09);
      const meio = Math.sqrt(clamp(1 - (ax / 0.19) ** 2, 0, 1));
      // barriga por cima do cós, e as costas largas
      if (z > 0) zz += g * meio * (0.098 * G(y - 1.02, 0.135) + 0.03 * G(y - 1.24, 0.1));
      else zz -= g * meio * (0.03 * G(y - 1.05, 0.2) + 0.016 * G(y - 0.86, 0.1));
      // busto
      if (M && z > 0) zz += (0.03 + 0.012 * g - 0.008 * mg) * Math.exp(-(((ax - 0.064) / 0.05) ** 2) - ((y - (velho ? 1.215 : 1.243)) / 0.052) ** 2);
      const corpoTodo = V(x * kx, y, zz);
      const kp = (M ? entre(PERNA_DELA, y)[0] : 1) * (1 + 0.13 * g + 0.07 * fo - 0.1 * mg - (velho ? 0.05 : 0)) * (y < 0.1 ? lerp(1, 0.93, M) : 1);
      const eixo = 0.095;
      const t = f.saia && ax < 0.3 && y > 0.36 && q > 0.99 && Math.hypot(x, z) > 0.1 && naSaia(p) ? 1 : smoothstep(y, 0.72, 0.85);
      const zp = y < 0.12 ? 0.05 : 0;
      const daPerna = V(s * Math.max(0, eixo + (ax - eixo) * kp * (ax < 0.02 && y > 0.72 ? 1 / kp : 1)), y, zp + (z - zp) * (y < 0.12 ? lerp(1, 0.92, M) : kp));
      r.addScaledVector(daPerna.lerp(corpoTodo, t), q);
    }
    if (b > 0.001) {
      const e = 0.2;
      const abre = g * (0.02 + 0.022 * smoothstep(1.36 - y, 0, 0.3));
      r.addScaledVector(V(s * (e + vaiB + abre + (ax - e) * largoB), y, z * largoB), b);
    }
    if (h > 0.001) {
      let [hx, hy, hz] = [x, y, z];
      const baixo = 1 - smoothstep(y, 1.565, 1.645);
      const fr = smoothstep(z, 0.02, 0.07);
      hx *= 1 + (R[0] + 0.1 * g - 0.05 * mg + 0.03 * fo) * baixo;
      hx *= 1 + R[2] * G(ax - 0.015, 0.013) * G(y - 1.616, 0.015) * smoothstep(z, 0.085, 0.1);
      hx += s * (R[5] + 0.004 * g - 0.0022 * mg) * G(y - (1.628 - 0.012 * g), 0.022) * G(ax - 0.054, 0.02);
      hz += fr * ((R[3] - 0.0035 * M) * G(x, 0.015) * G(y - 1.622, 0.017) + (R[4] + 0.0016 * M) * G(x, 0.024) * G(y - 1.591, 0.011) + (R[6] - 0.0032 * M) * G(y - 1.69, 0.016) + (R[7] - 0.002 * M) * G(x, 0.026) * G(y - 1.556, 0.018));
      hz += fr * (R[5] * 0.6 + 0.003 * g) * G(ax - 0.045, 0.02) * G(y - 1.62, 0.02);
      // papada
      hz += g * 0.017 * smoothstep(z, 0, 0.05) * G(y - 1.527, 0.02);
      if (velho) hy -= 0.003 * fr * G(ax - 0.043, 0.02) * G(y - 1.575, 0.025), (hz += 0.0016 * G(ax - 0.012, 0.012) * G(y - 1.608, 0.01) * fr);
      if (hy < 1.66) hy = 1.66 + (hy - 1.66) * (1 + R[1] * smoothstep(1.66 - hy, 0, 0.05));
      if (M) {
        // olhos maiores, nariz pequeno, mandíbula e queixo estreitos
        const olho = fr * G(ax - 0.0318, 0.017) * G(y - 1.664, 0.015);
        hx += (ax - 0.0318) * s * 0.13 * olho;
        hy += (y - 1.663) * 0.3 * olho;
        hx *= 1 - 0.2 * G(ax, 0.02) * G(y - 1.62, 0.025) * smoothstep(z, 0.08, 0.095);
        hx *= lerp(0.945, 0.9, baixo) * (1 - 0.13 * (1 - smoothstep(y, 1.53, 1.585)) * smoothstep(z, 0.0, 0.05));
        hx *= 1 - 0.15 * (1 - smoothstep(y, 1.5, 1.555));
        hz = -0.006 + (hz + 0.006) * 0.955;
        hy = 1.5 + (hy - 1.5) * 0.985;
      }
      r.addScaledVector(V(hx, hy, hz), h);
    }
    return r;
  };
}
/** O ponto é do pano da saia, e não da perna que está por dentro. */
const naSaia = (p: THREE.Vector3) => (p.x / 0.17) ** 2 + (p.z / 0.112) ** 2 > 0.98;

const DA_CABECA = new Set<number>([O.cabeca, X.queixo, X.olhoL, X.olhoR, X.cimaL, X.cimaR, X.baixoL, X.baixoR, X.sobrancelhaL, X.sobrancelhaR, X.cantoL, X.cantoR]);
const DO_BRACO = new Set<number>([O.bracoL, O.bracoR, O.antebracoL, O.antebracoR]);
const partes = (w: Pesos): [number, number] => {
  let [b, h, t] = [0, 0, 0];
  for (const [o, q] of w) (t += q), DO_BRACO.has(o) ? (b += q) : DA_CABECA.has(o) ? (h += q) : o === X.pescoco && (h += q * 0.5);
  return t ? [b / t, h / t] : [0, 0];
};
/** Junta os ossos do rosto na cabeça (na rua são só os 13 de sempre, três por ponto). */
function dobra(w: Pesos): Pesos {
  const s = new Map<number, number>();
  const poe = (o: number, q: number) => s.set(o, (s.get(o) ?? 0) + q);
  for (const [o, q] of w) if (o === X.pescoco) poe(O.cabeca, q / 2), poe(O.tronco, q / 2);
  else poe(DA_CABECA.has(o) ? O.cabeca : o, q);
  return [...s].sort((a, b) => b[1] - a[1]).slice(0, 3);
}

function monta(f: Forma, n: number): THREE.BufferGeometry {
  const forma = molda(f);
  const malha = new Malha();
  const poe = (m: Modelo) => {
    const c = new Modelo();
    const usados = new Uint8Array(m.p.length);
    for (const q of m.f) for (const i of q.i) usados[i] = 1;
    c.w = n ? m.w.map((w, i) => (usados[i] ? dobra(w) : w)) : m.w;
    c.p = m.p.map((p, i) => (usados[i] ? forma(p, ...partes(m.w[i])) : p));
    c.k = m.k;
    c.f = m.f;
    // de perto na rua, a pálpebra e o queixo vão marcados no quarto osso (ver Multidao.ts)
    c.entra(malha, n !== 1 ? undefined : (v, i) => {
      for (const [o, q] of m.w[i]) {
        const marca = o === X.cimaL || o === X.cimaR ? 1 : o === X.queixo ? 2 : 0;
        if (marca && q > 0.3) (malha.si[v * 4 + 3] = marca), (malha.sw[v * 4 + 3] = q);
      }
    });
  };
  poe(leve(f, n));
  const fio = f.gente!.cabelo;
  const semChapeu = f.cabeca !== 'bone' && f.cabeca !== 'tras' && f.cabeca !== 'balde' && f.cabeca !== 'touca';
  const solta = new Modelo();
  if (semChapeu && fio && fio !== 'curto') cabelo(solta, fio, n);
  if (f.cabeca === 'bone' || f.cabeca === 'tras') {
    const b = new Modelo();
    bone(b, f.cabeca === 'tras');
    const l = n ? enxuga(b, [0, 260, 120, 56][n]) : b;
    poe(l);
  }
  if (solta.f.length) poe(solta);
  // o que ainda é montado peça por peça também acompanha o rosto
  const de = malha.pos.length / 3;
  if (f.cabeca === 'balde' || f.cabeca === 'touca') {
    chapeu(malha, f.cabeca);
    for (let i = de * 3; i < malha.pos.length; i += 3) (malha.pos[i] *= 0.95), (malha.pos[i + 1] = remapa(malha.pos[i + 1]) + 0.004), (malha.pos[i + 2] = (malha.pos[i + 2] + 0.006) * 0.96 - 0.0065);
  }
  if (semChapeu && !f.rente && (!f.mulher || fio === 'curto')) sobreA(peleVirada, remapa, () => cabeleira(malha, fio === 'curto' ? 'cacheado' : f.corte, [1, 0.75, 0.5, 0.34][n]));
  const P = V(0, 0, 0);
  for (let v = de; v < malha.pos.length / 3; v++) forma(P.fromArray(malha.pos, v * 3), 0, 1).toArray(malha.pos, v * 3);
  // a cabeça desce um pouco para dentro dos ombros
  for (let v = 0; v < malha.pos.length / 3; v++) {
    let c = 0;
    // (de perto na rua, o quarto osso é só a marca da boca e da pálpebra)
    for (let k = 0; k < (n === 1 ? 3 : 4); k++) if (DA_CABECA.has(malha.si[v * 4 + k])) c += malha.sw[v * 4 + k];
    else if (malha.si[v * 4 + k] === X.pescoco) c += malha.sw[v * 4 + k] * 0.5;
    malha.pos[v * 3 + 1] -= PESCOCO_FINO * c;
  }
  return malha.geometria();
}
montaGente(monta);
