import * as THREE from 'three';
import type { Apoio } from '../player/CharacterModel';
import { MODELOS } from './catalogo';
import { FICHAS, type NomeFeito } from './oficina';
import type { V3 } from './oficina/conta';
import { FECHADO, type Ficha } from './oficina/ficha';
import { Forja, type Tinta } from './oficina/forja';
import type { Boneco } from './oficina/frota';

/**
 * Quem dirige os carros e pilota as motos do trânsito: bonecos simples, já sentados no lugar de cada
 * veículo. A camisa (e o capacete) pega a cor sorteada; o resto é igual para todos.
 */
const CAMISA: Tinta = { cor: '#ffffff', rug: 0.85, lataria: 1 };
const MORENA: Tinta = { cor: '#8a5b3e', rug: 0.7 };
const CABELO: Tinta = { cor: '#17110d', rug: 0.9 };
const JEANS: Tinta = { cor: '#2b3345', rug: 0.9 };
const SAPATO: Tinta = { cor: '#1a1816', rug: 0.7 };
const OLHO: Tinta = { cor: '#ece9e2', rug: 0.4 };
const BOCA: Tinta = { cor: '#6b2f28', rug: 0.7 };
const VISEIRA: Tinta = { cor: '#0d1013', rug: 0.12, metal: 0.3 };

const CAMISAS = ['#c94f3d', '#e6e2d6', '#3f6fa8', '#d9b64a', '#4d7f5a', '#8fa7b8', '#7a4f8a'];
const PELES = ['#8a5b3e', '#6b4129', '#b07c56', '#a06a45'];
const CALCAS = ['#2b3345', '#4a4038', '#5c6b7a', '#7a2f3a'];

const v = (p: V3) => new THREE.Vector3(...p);
const a3 = (p: THREE.Vector3): V3 => [p.x, p.y, p.z];

/** Dobra do joelho ou do cotovelo: dois ossos de comprimentos `a` e `b` entre `de` e `ate`, com a junta para o lado `para`. */
function junta(de: THREE.Vector3, ate: THREE.Vector3, a: number, b: number, para: THREE.Vector3): THREE.Vector3 {
  const d = ate.clone().sub(de);
  const l = Math.min(d.length(), a + b - 0.005);
  d.normalize();
  const c = (a * a + l * l - b * b) / (2 * l);
  const h = Math.sqrt(Math.max(0, a * a - c * c));
  const lado = para.clone().addScaledVector(d, -para.dot(d)).normalize();
  return de.clone().addScaledVector(d, c).addScaledVector(lado, h);
}

/** Um corpo sentado com os pés e as mãos no apoio (medidas a partir do assento). */
function corpo(f: Forja, ap: Apoio, capacete: boolean, simples: boolean, [ROUPA, PELE, CALCA]: [Tinta, Tinta, Tinta] = [CAMISA, MORENA, JEANS]): void {
  const n = simples ? 5 : 8;
  const quadril = new THREE.Vector3(0, 0.1, 0);
  const t = ap.tronco;
  const sobe = (h: number, x = 0) => new THREE.Vector3(x, quadril.y + Math.cos(t) * h, Math.sin(t) * h);
  const ombro = sobe(0.47);
  f.tinta(ROUPA);
  f.em(a3(sobe(0.25)), [t, 0, 0], () => f.bola([0, 0, 0], [0.19, 0.29, 0.125], n + 2, simples ? 4 : 6));
  if (!simples) f.em(a3(sobe(0.44)), [t, 0, 0], () => f.bola([0, 0, 0], [0.225, 0.09, 0.1], 8, 4));
  for (const [i, s] of [[0, 1], [1, -1]] as const) {
    const mao = v(ap.maos[i]);
    const om = ombro.clone().add(new THREE.Vector3(0.2 * s, -0.03, 0));
    const cot = junta(om, mao, 0.29, 0.27, new THREE.Vector3(0.7 * s, -0.8, -0.2));
    f.tinta(ROUPA);
    f.tubo([a3(om), a3(om.clone().lerp(cot, simples ? 1 : 0.62))], simples ? 0.05 : 0.056, simples ? 4 : 6);
    f.tinta(PELE);
    if (!simples) f.tubo([a3(om.clone().lerp(cot, 0.55)), a3(cot)], 0.043, 6);
    f.tubo([a3(cot), a3(mao)], 0.038, simples ? 4 : 6);
    if (!simples) f.bola(ap.maos[i], 0.05, 6, 4);
    const coxa = quadril.clone().add(new THREE.Vector3(0.1 * s, -0.02, 0.02));
    const pe = v(ap.pes[i]).add(new THREE.Vector3(0, 0.09, -0.04));
    const joelho = junta(coxa, pe, 0.44, 0.42, new THREE.Vector3(0.25 * s, 0.6, 0.9));
    f.tinta(CALCA);
    f.tubo([a3(coxa), a3(joelho), a3(joelho.clone().lerp(pe, 0.04))], (q) => 0.082 - 0.022 * q, simples ? 4 : 7);
    f.tubo([a3(joelho), a3(pe)], (q) => 0.062 - 0.018 * q, simples ? 4 : 6);
    if (simples) continue;
    f.tinta(SAPATO);
    f.em([ap.pes[i][0], ap.pes[i][1] + 0.045, ap.pes[i][2] + 0.05], [0, 0, 0], () => f.caixa(0.085, 0.08, 0.25, 0.02));
  }
  const cabeca = ombro.clone().add(new THREE.Vector3(0, 0.2, 0.03));
  f.tinta(PELE);
  if (!simples) f.tubo([a3(ombro), a3(cabeca)], 0.052, 6);
  if (capacete) {
    f.tinta({ ...ROUPA, rug: 0.25 });
    f.bola([cabeca.x, cabeca.y + 0.03, cabeca.z], [0.138, 0.15, 0.16], simples ? 6 : 12, simples ? 4 : 8);
    f.tinta(VISEIRA);
    f.bola([cabeca.x, cabeca.y + 0.03, cabeca.z + 0.045], [0.118, 0.065, 0.126], simples ? 6 : 10, simples ? 3 : 5);
  } else {
    f.bola([cabeca.x, cabeca.y + 0.01, cabeca.z], [0.088, 0.118, 0.1], 9, 7);
    f.tinta(CABELO);
    f.bola([cabeca.x, cabeca.y + 0.035, cabeca.z - 0.018], [0.096, 0.112, 0.102], 9, 6, 0, 1.75);
    // rosto: olhos, sobrancelhas, nariz e boca
    const [x, y, z] = [cabeca.x, cabeca.y, cabeca.z];
    for (const s of [1, -1]) {
      f.tinta(OLHO);
      f.bola([x + 0.034 * s, y + 0.022, z + 0.087], [0.014, 0.009, 0.009], 6, 4);
      f.tinta(CABELO);
      f.bola([x + 0.034 * s, y + 0.022, z + 0.0935], [0.0062, 0.0075, 0.005], 5, 3);
      f.em([x + 0.035 * s, y + 0.045, z + 0.09], [0, 0.3 * s, 0], () => f.caixa(0.036, 0.007, 0.012, 0));
    }
    f.tinta(PELE);
    f.bola([x, y - 0.008, z + 0.1], [0.014, 0.024, 0.018], 6, 4);
    f.tinta(BOCA);
    f.em([x, y - 0.052, z + 0.089], [0.2, 0, 0], () => f.caixa(0.044, 0.01, 0.012, 0));
  }
}

/** Pés e mãos de quem vai sentado no banco do ônibus (a partir do assento). */
export const PASSAGEIRO: Apoio = { pes: [[0.1, -0.455, 0.36], [-0.1, -0.455, 0.36]], maos: [[0.12, 0.13, 0.33], [-0.12, 0.13, 0.33]], tronco: -0.07 };
/** Lugares ocupados em cada lotação: [x, z] (o do jogador fica sempre livre). */
const LOTACOES: [number, number][][] = [
  [[0.95, 1.9], [-0.95, 0.26], [0.53, -1.38], [-0.53, -2.2], [0.95, -3.02]],
  [[0.53, 1.08], [-0.95, -0.56], [-0.53, -0.56], [0.95, -2.2], [-0.95, -3.02], [0.4, -4.98]],
  [[0.95, 2.72], [-0.53, 1.08], [0.95, -1.38], [-0.95, -1.38]],
];
export const QUANTAS_LOTACOES = LOTACOES.length;

/** Quem vai no circular: o motorista e alguns passageiros, num desenho só. */
function lotacao(n: number, assento: THREE.Vector3): THREE.BufferGeometry {
  const f = new Forja();
  const ficha = FICHAS.circular as Ficha;
  const m = Array.from({ length: 16 }, () => new THREE.Matrix4());
  ficha.mexe(m, { ...FECHADO, parado: 0 });
  const de = (k: number): [Tinta, Tinta, Tinta] => [
    { cor: CAMISAS[(k * 3 + n) % CAMISAS.length], rug: 0.85 },
    { cor: PELES[(k + n) % PELES.length], rug: 0.7 },
    { cor: CALCAS[(k * 2 + n) % CALCAS.length], rug: 0.9 },
  ];
  f.em(a3(assento), [0, 0, 0], () => corpo(f, ficha.apoio(m, assento), false, false, [{ cor: '#9fc0d8', rug: 0.85 }, de(1)[1], JEANS]));
  LOTACOES[n].forEach(([x, z], k) => f.em([x, z < -4.5 ? 1.635 : 1.435, z], [0, 0, 0], () => corpo(f, PASSAGEIRO, false, false, de(k + 2))));
  return f.pronta();
}

/** Lugares dos alunos no ônibus escolar: [x, z] (o do jogador fica sempre livre). */
const TURMA: [number, number][] = [[0.79, 1.2], [-0.44, 1.2], [-0.79, 0.44], [0.79, -0.32], [-0.79, -1.08], [-0.44, -1.08], [0.44, -1.84]];
/** O motorista e os alunos de farda, num desenho só. */
function turmaSentada(): THREE.BufferGeometry {
  const f = new Forja();
  const ficha = FICHAS.escolar as Ficha;
  const m = Array.from({ length: 16 }, () => new THREE.Matrix4());
  ficha.mexe(m, { ...FECHADO, parado: 0 });
  const assento = MODELOS.escolar.spec.seat;
  f.em(a3(assento), [0, 0, 0], () => corpo(f, ficha.apoio(m, assento), false, false, [{ cor: '#9fc0d8', rug: 0.85 }, { cor: PELES[2], rug: 0.7 }, JEANS]));
  TURMA.forEach(([x, z], k) => f.em([x, 1.315, z], [0, 0, 0], () => corpo(f, PASSAGEIRO, false, false, [{ cor: '#eef1ec', rug: 0.85 }, { cor: PELES[(k * 2) % PELES.length], rug: 0.7 }, { cor: '#24304f', rug: 0.9 }])));
  return f.pronta();
}

/** Os bonecos de que o trânsito precisa: quem dirige carro e quem pilota cada moto (de perto e de longe). */
export function bonecos(motos: NomeFeito[]): [Boneco, THREE.BufferGeometry][] {
  const o: [Boneco, THREE.BufferGeometry][] = [];
  const f = new Forja();
  corpo(f, { pes: [[0.12, -0.24, 0.62], [-0.12, -0.24, 0.62]], maos: [[0.17, 0.33, 0.42], [-0.17, 0.33, 0.42]], tronco: -0.16 }, false, false);
  o.push(['motorista', f.pronta()]);
  LOTACOES.forEach((_, n) => o.push([`lotacao:${n}`, lotacao(n, MODELOS.circular.spec.seat)]));
  o.push(['turma', turmaSentada()]);
  for (const n of motos) {
    const ficha = FICHAS[n] as Ficha;
    const m = Array.from({ length: 16 }, () => new THREE.Matrix4());
    ficha.mexe(m, { ...FECHADO, parado: 0 });
    const ap = ficha.apoio(m, MODELOS[n].spec.seat);
    for (const simples of [false, true]) {
      const g = new Forja();
      corpo(g, ap, true, simples);
      o.push([`${simples ? 'piloto-longe' : 'piloto'}:${n}`, g.pronta()]);
    }
  }
  return o;
}
