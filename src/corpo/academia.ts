import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CharacterModel } from '../player/CharacterModel';
import { freguesLook } from '../world/comercio/gente';
import { cabecaDeVentilador, helice, peDeVentilador, torreDeSom } from '../world/dentro/casa';
import { balancaDeColuna, bebedouro } from '../world/dentro/comercio';
import type { Cor, Molde } from '../world/dentro/molde';
import { QUADRO, balcao, quadro, radioVelho } from '../world/dentro/moveis';
import { armarios, pneus } from '../world/dentro/servicos';
import type { Planta } from '../world/servicos/Planta';
import type { Tipo } from '../world/servicos/plantas';
import { dono, fala } from '../world/servicos/usos';
import { corda } from '../amizade/Paqueras';
import { GENTE_DA_RUA } from '../amizade/jadeRenata';
import { lookDe } from '../escola/elenco';
import type { Aparelho } from './dados';
import type { Estacao } from './Treino';

const PI = Math.PI;
const FERRO = '#3a3d42';
const [VERMELHO, AMARELO] = ['#a3271b', '#f2c12e'];
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ------------------------------------------------------------------ anilhas pintadas à mão

/** Quilos: raio (m), grossura, cor da tinta. */
const ANILHA: Record<number, [number, number, string]> = { 5: [0.115, 0.028, '#e8e2d2'], 10: [0.155, 0.034, '#2f7a45'], 15: [0.19, 0.038, '#d9a01f'], 20: [0.225, 0.042, '#a3271b'] };
const QUILOS = [5, 10, 15, 20];
let tinta: THREE.MeshLambertMaterial | null = null;
/** A folha com as quatro anilhas: número pintado de pincel, tinta escorrida e ferro aparecendo na beira. */
function pintadas(): THREE.MeshLambertMaterial {
  if (tinta) return tinta;
  const c = document.createElement('canvas');
  [c.width, c.height] = [512, 128];
  const g = c.getContext('2d')!;
  QUILOS.forEach((kg, i) => {
    const cor = ANILHA[kg][2];
    const x = i * 128 + 64;
    g.fillStyle = cor;
    g.fillRect(i * 128, 0, 128, 128);
    g.strokeStyle = 'rgba(0,0,0,0.35)';
    g.lineWidth = 3;
    for (const r of [60, 40, 15]) (g.beginPath(), g.arc(x, 64, r, 0, 7), g.stroke());
    // lascado
    for (let k = 0; k < 26; k++) {
      const a = Math.sin(k * 12.9 + i) * 40;
      const r = 48 + ((k * 7) % 13);
      g.fillStyle = k % 3 ? 'rgba(40,38,36,0.55)' : 'rgba(120,70,40,0.6)';
      g.beginPath();
      g.arc(x + Math.cos(a) * r, 64 + Math.sin(a) * r, 1 + (k % 4), 0, 7);
      g.fill();
    }
    const letra = kg === 5 ? '#2a2622' : '#f6f0de';
    g.fillStyle = letra;
    g.font = 'bold 27px "Comic Sans MS", "Arial Rounded MT Bold", Arial, sans-serif';
    g.textAlign = 'center';
    for (const [t, y, a] of [[String(kg), 34, -0.06], ['kg', 108, 0.05]] as [string, number, number][]) (g.save(), g.translate(x, y), g.rotate(a), g.fillText(t, 0, 0), g.restore());
    g.fillRect(x - 9, 36, 2, 9 + i * 3);
    g.fillRect(x + 7, 36, 2, 6 + ((i * 5) % 9));
    g.fillStyle = '#17181a';
    g.beginPath();
    g.arc(x, 64, 13, 0, 7);
    g.fill();
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return (tinta = new THREE.MeshLambertMaterial({ map: t }));
}
/** Uma malha só com várias anilhas: lugar do meio, direção do furo e quilos. */
function anilhas(quais: [x: number, y: number, z: number, eixo: 'x' | 'y' | 'z', kg: number][]): THREE.Mesh {
  const partes = quais.map(([x, y, z, eixo, kg], n) => {
    const [r, e] = ANILHA[kg];
    const g = new THREE.CylinderGeometry(r, r, e, 20, 1);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    const nor = g.attributes.normal;
    const i = QUILOS.indexOf(kg);
    for (let k = 0; k < uv.count; k++) {
      const lado = Math.abs(nor.getY(k)) < 0.5;
      uv.setXY(k, (i + (lado ? 0.5 : 0.5 + (uv.getX(k) - 0.5) * 0.96)) / 4, lado ? 0.66 : 0.5 + (uv.getY(k) - 0.5) * 0.96);
    }
    g.rotateY(n * 1.3);
    if (eixo === 'x') g.rotateZ(PI / 2);
    else if (eixo === 'z') g.rotateX(PI / 2);
    return g.translate(x, y, z);
  });
  const m = new THREE.Mesh(mergeGeometries(partes), pintadas());
  m.castShadow = false;
  return m;
}

/** Barra comprida (em x) com as anilhas dos dois lados. */
function barra(p: Planta, x: number, y: number, z: number, comp: number, kgs: number[], torta = false): THREE.Object3D {
  const lugar = p.em(x, y, z);
  const b = p.sala.movel([lugar.x, lugar.y, lugar.z], (m) => {
    m.mat('inox');
    const h = comp / 2;
    if (torta) m.cano([[-h, 0, 0], [-0.32, 0, 0], [-0.24, 0.035, 0], [-0.14, -0.01, 0], [0, 0.02, 0], [0.14, -0.01, 0], [0.24, 0.035, 0], [0.32, 0, 0], [h, 0, 0]], 0.014, '#b9bfc4', 6);
    else m.cano([[-h, 0, 0], [h, 0, 0]], 0.015, '#b9bfc4', 6);
    m.mat('liso', 0, { brilho: 0.4 });
    for (const s of [-1, 1]) m.em(s * (h - 0.26), 0, 0, 0, () => m.cilindro(0.026, 0.026, 0.03, [0, -0.015, 0], '#6d7278', { lados: 8, tapa: false }), 0, PI / 2);
  });
  let q = comp / 2 - 0.22;
  const l: Parameters<typeof anilhas>[0] = [];
  for (const kg of kgs) {
    l.push([q, 0, 0, 'x', kg], [-q, 0, 0, 'x', kg]);
    q += ANILHA[kg][1] + 0.004;
  }
  b.add(anilhas(l));
  p.alvo.add(b);
  b.userData.casa = { p: b.position.clone(), q: b.quaternion.clone() };
  return b;
}
const HALTER = new THREE.CylinderGeometry(0.052, 0.052, 0.075, 6);
/** Halter sextavado (em x). */
function halter(cor: string): THREE.Mesh {
  const g = mergeGeometries([HALTER.clone().rotateZ(PI / 2).translate(-0.1, 0, 0), HALTER.clone().rotateZ(PI / 2).translate(0.1, 0, 0), new THREE.CylinderGeometry(0.014, 0.014, 0.16, 6).rotateZ(PI / 2)]);
  return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: cor }));
}

// ------------------------------------------------------------------ aparelhos

/** Banco de supino com o cavalete soldado (cabeça para −z). */
function bancoDeSupino(m: Molde, pano: Cor): void {
  m.mat('liso', 0, { brilho: 0.35 });
  m.bloco([0.06, 0.06, 1.35], [0, 0.3, 0.05], FERRO, { tapa: false });
  for (const [z, w] of [[0.62, 0.42], [-0.45, 0.42]]) {
    m.bloco([w, 0.05, 0.06], [0, 0, z], FERRO, { tapa: false });
    m.bloco([0.06, 0.32, 0.06], [0, 0, z], FERRO, { tapa: false });
  }
  m.mat('tecido');
  m.fofo([0.29, 0.1, 1.3], [0, 0.36, 0.08], pano);
  // remendo de fita
  m.mat('liso', 0, { brilho: 0.4 });
  m.quad([-0.147, 0.465, 0.5], [0.147, 0.465, 0.46], [0.147, 0.465, 0.38], [-0.147, 0.465, 0.42], '#9aa0a4');
  for (const s of [-1, 1]) {
    m.bloco([0.06, 1.12, 0.06], [s * 0.56, 0, -0.62], AMARELO, {});
    m.bloco([0.06, 0.05, 0.6], [s * 0.56, 0, -0.5], FERRO, { tapa: false });
    m.bloco([0.05, 0.03, 0.12], [s * 0.56, 1.05, -0.56], FERRO, { tapa: false });
    m.bloco([0.05, 0.08, 0.025], [s * 0.56, 1.06, -0.51], FERRO, { tapa: false });
  }
  m.bloco([1.12, 0.05, 0.05], [0, 0.25, -0.62], FERRO, { tapa: false });
}
/** Cavalete baixo da barra de rosca. */
function cavalete(m: Molde): void {
  m.mat('liso', 0, { brilho: 0.35 });
  for (const s of [-1, 1]) {
    m.bloco([0.05, 0.86, 0.05], [s * 0.42, 0, 0], AMARELO, {});
    m.bloco([0.05, 0.05, 0.5], [s * 0.42, 0, 0], FERRO, { tapa: false });
    m.bloco([0.05, 0.09, 0.02], [s * 0.42, 0.86, 0.045], FERRO, { tapa: false });
    m.bloco([0.05, 0.09, 0.02], [s * 0.42, 0.86, -0.045], FERRO, { tapa: false });
  }
  m.bloco([0.84, 0.05, 0.05], [0, 0.3, 0], FERRO, { tapa: false });
}
/** Esteira antiga: quem corre olha para +z. */
function esteira(m: Molde): void {
  m.mat('liso', 0, { brilho: 0.4 });
  m.bloco([0.82, 0.13, 1.75], [0, 0.02, 0], '#d9d4c4');
  m.bloco([0.8, 0.2, 0.32], [0, 0.02, 0.86], '#8a1f17');
  m.mat('borracha');
  m.bloco([0.52, 0.006, 1.5], [0, 0.152, -0.06], '#232427', { faces: 'c', tapa: false });
  m.mat('inox');
  for (const s of [-1, 1]) {
    m.cano([[s * 0.38, 0.15, 0.8], [s * 0.38, 1.02, 0.92], [s * 0.38, 1.02, 0.35]], 0.022, '#c3c8cc', 6);
    m.mat('borracha');
    m.cano([[s * 0.38, 1.02, 0.6], [s * 0.38, 1.02, 0.34]], 0.028, '#1d1e20', 6);
    m.mat('inox');
  }
  m.mat('liso', 0, { brilho: 0.3 });
  m.em(0, 1.02, 0.94, PI, () => {
    m.bloco([0.86, 0.3, 0.12], [0, 0, 0], '#d9d4c4', { tapa: false });
    m.aceso(2, () => m.quad([-0.16, 0.12, 0.066], [0.16, 0.12, 0.066], [0.16, 0.24, 0.066], [-0.16, 0.24, 0.066], '#8fe08a'));
    for (let i = 0; i < 4; i++) m.bloco([0.045, 0.03, 0.02], [-0.12 + i * 0.08, 0.05, 0.065], ['#a3271b', '#2f7a45', '#e0a02a', '#e0a02a'][i], { tapa: false });
  }, 0.3);
}
/** Bicicleta parada, de roda pesada: quem pedala olha para +z. */
function bicicleta(m: Molde): void {
  m.mat('liso', 0, { brilho: 0.4 });
  for (const z of [-0.42, 0.62]) m.bloco([0.52, 0.05, 0.07], [0, 0, z], FERRO, { tapa: false });
  m.cano([[0, 0.05, -0.42], [0, 0.24, 0.1], [0, 0.3, 0.55], [0, 0.05, 0.62]], 0.035, '#2c63b8', 6);
  m.cano([[0, 0.24, 0.12], [0, 0.84, -0.04]], 0.028, '#2c63b8', 6);
  m.cano([[0, 0.3, 0.5], [0, 1.12, 0.38], [0, 1.2, 0.48]], 0.028, '#2c63b8', 6);
  m.cano([[-0.22, 1.24, 0.42], [-0.2, 1.2, 0.5], [0.2, 1.2, 0.5], [0.22, 1.24, 0.42]], 0.017, '#c3c8cc', 6);
  // roda de ferro e a correia
  m.em(0, 0.34, 0.62, PI / 2, () => m.torno([[0.02, -0.04], [0.24, -0.04], [0.25, 0], [0.24, 0.04], [0.02, 0.04]], [0, 0, 0], '#5a5e64', 20), PI / 2);
  m.mat('tecido');
  m.fofo([0.25, 0.09, 0.27], [0, 0.82, -0.06], '#1d1d20');
  m.mat('liso', 0, { brilho: 0.3 });
  m.bloco([0.16, 0.1, 0.05], [0, 1.18, 0.42], '#1d1d20', { tapa: false });
}
function pedais(m: Molde): void {
  m.mat('inox');
  m.em(0, 0, 0, 0, () => m.cilindro(0.09, 0.09, 0.012, [0, 0, 0], '#8d9398', { lados: 14, tapa: false }), 0, PI / 2);
  for (const s of [1, -1]) {
    m.cano([[s * 0.03, 0, 0], [s * 0.05, -s * 0.16, 0], [s * 0.08, -s * 0.16, 0]], 0.012, '#8d9398', 5);
    m.bloco([0.1, 0.02, 0.09], [s * 0.12, -s * 0.16 - 0.01, 0], '#1d1e20', { tapa: false });
  }
}
/** Saco de pancada, pendurado: a origem é o gancho no teto. */
function saco(m: Molde, alto: number): void {
  const topo = -(alto - 1.88);
  m.mat('inox');
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * PI * 2 + 0.6;
    m.cano([[0, topo + 0.45, 0], [Math.sin(a) * 0.15, topo, Math.cos(a) * 0.15]], 0.008, '#9aa0a5', 4);
  }
  for (let y = 0; y > topo + 0.47; y -= 0.07) m.bloco([0.03, 0.05, 0.012], [0, y - 0.05, 0], '#9aa0a5', { tapa: false });
  m.mat('tecido');
  m.torno([[0.02, 0], [0.155, 0.02], [0.18, 0.12], [0.185, 0.6], [0.178, 1.0], [0.16, 1.12], [0.02, 1.14]], [0, topo - 1.14, 0], VERMELHO, 16);
  m.mat('liso', 0, { brilho: 0.35 });
  for (const y of [0.42, 0.52]) m.cilindro(0.188, 0.188, 0.07, [0, topo - 1.14 + y, 0], '#a9aeb2', { lados: 16, tapa: false });
}

// ------------------------------------------------------------------ a sala

/** Academia Ferro Bruto: ferro pintado à mão, espelho na parede inteira, ventilador velho e rádio alto. */
export const academia: Tipo = {
  medida: () => ({
    W: 13, D: 10, H: 3.9, piso: ['vermelhao', '#a8584a'], paredes: [{ ate: 1.25, mat: 'tinta', cor: '#7d231b' }, { ate: 1.33, mat: 'tinta', cor: AMARELO }, { mat: 'tinta', cor: '#e6ddc8' }],
    teto: ['compensado', '#9d9a92'], luzes: [[-3.6, -2.6], [3.6, -2.6], [-3.6, -7.2], [3.6, -7.2]], lampada: '#fff0d6', forca: 1.9, som: ['radio', 0.5, 4.6, -1.9], fresco: true,
  }),
  monta: (p) => {
    const { m, ctx } = p;
    const { W, D, H } = p.o;
    const treino = ctx.treino!;
    const forca = ctx.corpo?.musculo ?? 20;
    const estacao = (aparelho: Aparelho, nome: string, pos: [number, number, number], ry: number, sai: [number, number], olho: [number, number, number], alvo: [number, number, number], coisa?: THREE.Object3D, ponto?: [number, number]): void => {
      const e: Estacao = { aparelho, p, pos: p.em(...pos), yaw: p.e * ry, sai: p.em(sai[0], 0, sai[1]), olho: p.em(...olho), alvo: p.em(...alvo), coisa };
      const [x, z] = ponto ?? [pos[0], pos[2]];
      p.ponto(nome, x, 0.95, z, 1.5, () => treino.acoes(e));
    };

    // tatame de borracha debaixo dos pesos
    m.mat('borracha');
    for (const [x, z, w, d] of [[-3.7, -6.3, 4.4, 2.6], [0.7, -8.4, 4.6, 1.9], [-4.3, -2.7, 3, 2.4]]) p.poe(x, z, 0, () => m.bloco([w, 0.012, d], [0, 0, 0], '#26272a', { faces: 'c', tapa: false }));

    // espelhos: a parede do fundo, com a moldura de alumínio e uma trinca remendada
    const painel = 2.3;
    const placas = [-1.75, 0.65, 3.05];
    for (const x of placas) p.poe(x, -D + 0.012, 0, () => {
      m.mat('inox');
      for (const s of [-1, 1]) m.bloco([0.04, 2.24, 0.03], [s * (painel / 2 + 0.01), 0.33, 0], '#b9bfc4', { faces: 'ftde', tapa: false });
      for (const y of [0.3, 2.53]) m.bloco([painel + 0.06, 0.04, 0.03], [0, y, 0], '#b9bfc4', { faces: 'ftdecb', tapa: false });
    });
    const vidro = mergeGeometries(placas.map((x) => new THREE.PlaneGeometry(painel, 2.2).translate(p.e * (x - placas[1]), 0, 0)));
    const espelho = new Reflector(vidro, { textureWidth: 768, textureHeight: 512, color: 0x949a98, multisample: 0, clipBias: 0.002 });
    espelho.position.copy(p.em(placas[1], 1.43, -D + 0.03));
    espelho.name = 'espelho';
    p.alvo.add(espelho);
    p.aoSair.push(() => espelho.dispose());
    p.poe(3.7, -D + 0.034, 0, () => {
      m.mat('liso', 0, { brilho: 0.5 });
      m.cano([[0.4, 2.45, 0], [0.18, 2.1, 0], [0.26, 1.85, 0], [0.02, 1.5, 0]], 0.003, '#e8eef0', 3);
      for (const [x, y, a] of [[0.2, 2.1, 0.6], [0.12, 1.68, -0.5]]) m.em(x, y, 0.002, 0, () => m.quad([-0.14, -0.022, 0], [0.14, -0.022, 0], [0.14, 0.022, 0], [-0.14, 0.022, 0], '#d8c48a'), 0, a);
    });

    // supino: um livre e um com aluno
    const kg = forca < 38 ? [10, 5] : forca < 65 ? [15, 10] : [20, 15];
    for (const [i, x] of [-2.8, -4.9].entries()) p.movel(x, -6.4, 0, [0.5, 0.46, 1.3], () => bancoDeSupino(m, i ? '#2c4f8a' : VERMELHO));
    const b1 = barra(p, -2.8, 1.1, -6.96, 1.75, kg);
    estacao('supino', 'Banco de supino', [-2.8, 0.46, -6.35], 0, [-2.0, -5.6], [-1.1, 1.75, -4.9], [-2.85, 0.85, -6.75], b1, [-2.8, -6.1]);
    const b2 = barra(p, -4.9, 1.1, -6.96, 1.75, [15, 10]);
    // rosca, de frente para o espelho
    p.movel(1.7, -9.35, 0, [0.9, 0.9, 0.3], () => cavalete(m));
    const b3 = barra(p, 1.7, 0.93, -9.35, 1.25, forca < 38 ? [5] : forca < 65 ? [10] : [15], true);
    estacao('rosca', 'Barra de rosca', [1.7, 0.012, -8.45], PI, [1.7, -7.9], [3.55, 1.6, -9.55], [1.65, 1.1, -8.45], b3);
    // esteira e bicicleta
    p.movel(5.3, -7.9, PI, [0.85, 0.18, 1.8], () => esteira(m));
    estacao('esteira', 'Esteira', [5.3, 0.155, -7.85], PI, [4.4, -7.6], [3.4, 1.55, -9.4], [5.3, 1.05, -7.95]);
    p.movel(5.2, -5.2, -PI / 2, [0.5, 0.9, 1.1], () => bicicleta(m));
    const eixo = p.em(5.2 - 0.14, 0.26, -5.2);
    const ped = p.sala.movel([eixo.x, eixo.y, eixo.z], pedais);
    ped.rotation.order = 'YXZ';
    ped.rotation.y = p.e * (-PI / 2);
    p.alvo.add(ped);
    estacao('bicicleta', 'Bicicleta parada', [5.2, 0.88, -5.2], -PI / 2, [5.2, -4.3], [2.9, 1.5, -3.7], [5.1, 0.95, -5.2], ped);
    // saco pendurado na viga
    p.poe(-5.0, -2.7, 0, () => { m.mat('liso', 0, { brilho: 0.3 }); m.bloco([2.4, 0.16, 0.12], [0, H - 0.17, 0], FERRO, { tapa: false }); });
    const gancho = p.em(-5.0, H - 0.18, -2.7);
    const s = p.sala.movel([gancho.x, gancho.y, gancho.z], (q) => saco(q, H - 0.18));
    p.alvo.add(s);
    p.coluna(0.2, 1.9, -5.0, -2.7);
    p.cena.cada.push((dt) => treino.balanca(s, dt));
    estacao('saco', 'Saco de pancada', [-4.28, 0.012, -2.7], -PI / 2, [-3.6, -2.7], [-3.3, 1.5, -0.75], [-4.65, 1.15, -2.75], s, [-4.4, -2.7]);

    // estante de halteres e a árvore das anilhas
    p.movel(-W / 2 + 0.35, -4.9, PI / 2, [1.9, 0.9, 0.45], () => {
      m.mat('liso', 0, { brilho: 0.35 });
      for (const x of [-0.9, 0.9]) (m.bloco([0.06, 0.95, 0.06], [x, 0, -0.14], FERRO), m.bloco([0.06, 0.05, 0.45], [x, 0, 0], FERRO, { tapa: false }));
      for (const [y, z] of [[0.36, 0.06], [0.76, -0.06]]) {
        m.em(0, y, z, 0, () => m.bloco([1.86, 0.03, 0.26], [0, 0, 0], AMARELO, { tapa: false }), 0.3);
        for (let i = 0; i < 9; i++) for (const q of [-0.075, 0.075]) m.em(-0.8 + i * 0.2, y + 0.075, z + q, 0, () => m.cilindro(0.05, 0.05, 0.08, [0, -0.04, 0], i % 3 ? '#2a2c30' : '#4a3a30', { lados: 6, tapa: false, fundo: true }), PI / 2);
      }
    });
    const arv: [number, number] = [-0.5, -5.6];
    p.movel(arv[0], arv[1], 0, [0.5, 1.1, 0.5], () => {
      m.mat('liso', 0, { brilho: 0.35 });
      m.bloco([0.5, 0.05, 0.5], [0, 0, 0], FERRO);
      m.bloco([0.07, 1.15, 0.07], [0, 0, 0], AMARELO);
      for (const y of [0.32, 0.68, 1.0]) m.cano([[-0.22, y, 0], [0.22, y, 0]], 0.018, FERRO, 5);
    });
    const base = p.em(arv[0], 0, arv[1]);
    const soltas = anilhas([
      [0.07, 0.32, 0, 'x', 20], [0.115, 0.32, 0, 'x', 20], [-0.07, 0.32, 0, 'x', 20], [0.07, 0.68, 0, 'x', 15], [-0.07, 0.68, 0, 'x', 15], [-0.112, 0.68, 0, 'x', 10], [0.07, 1.0, 0, 'x', 10], [-0.07, 1.0, 0, 'x', 5], [-0.1, 1.0, 0, 'x', 5],
      [0.75, 0.034, 0.2, 'y', 20], [0.78, 0.072, 0.17, 'y', 15],
    ]);
    soltas.position.copy(base);
    p.alvo.add(soltas);
    // e as encostadas no pé do espelho
    const enc = anilhas([[0, 0.23, 0, 'z', 20], [0.36, 0.2, 0, 'z', 15], [-0.34, 0.165, 0.02, 'z', 10], [0.62, 0.125, 0.02, 'z', 5]]);
    enc.position.copy(p.em(-1.2, 0, -D + 0.16));
    enc.rotation.x = -0.14;
    p.alvo.add(enc);

    // o balcão do Mestre: rádio velho, garrafa de água e o caderno dos alunos
    p.movel(4.5, -1.9, -PI / 2, [2.2, 1.0, 0.6], () => balcao(m, 2.2, 0.6, 1.0, ['madeira', '#7a4a26'], ['madeira', '#a8703c'], { almofadas: true }));
    p.poe(4.55, -1.25, -PI / 2, () => radioVelho(m, '#8a4a2a'), 1.02);
    p.poe(4.45, -2.1, -PI / 2 + 0.2, () => {
      m.mat('liso', 0, { brilho: 0.2 });
      m.bloco([0.34, 0.015, 0.24], [0, 0, 0], '#f4efe0', { tapa: false });
      for (let i = 0; i < 5; i++) m.quad([-0.14, 0.017, 0.08 - i * 0.04], [0.12 - (i % 3) * 0.03, 0.017, 0.08 - i * 0.04], [0.12 - (i % 3) * 0.03, 0.017, 0.074 - i * 0.04], [-0.14, 0.017, 0.074 - i * 0.04], '#2c4f8a');
      m.torno([[0.06, 0], [0.065, 0.2], [0.03, 0.25], [0.035, 0.3]], [0.36, 0, 0], '#7fb4d0', 10);
    }, 1.02);
    p.poe(W / 2 - 0.3, -0.45, -PI / 2, () => torreDeSom(m));
    p.coluna(0.25, 0.8, W / 2 - 0.3, -0.45);
    p.movel(W / 2 - 0.45, -3.55, -PI / 2, [0.44, 1.6, 0.6], () => balancaDeColuna(m));
    p.ponto('Balança', W / 2 - 0.8, 1.2, -3.55, 1.0, () => [{ label: 'Subir na balança', run: () => treino.ficha() }]);

    // armários, bebedouro, ventilador de pé e o de teto
    p.movel(-3.4, -0.32, PI, [5 * 0.38, 1.85, 0.45], () => armarios(m, 5, '#4a6a78'));
    p.movel(-W / 2 + 0.3, -0.6, PI / 2, [0.34, 1.0, 0.34], () => bebedouro(m));
    p.ponto('Bebedouro', -W / 2 + 0.7, 1, -0.6, 1.0, () => [{ label: 'Beber água', run: () => {
      ctx.needs?.add('sede', 30);
      ctx.audio.oneShot('drink', p.em(-W / 2 + 0.5, 1, -0.6));
      ctx.hud.toast('Água geladinha, com gosto de cano.', 2.5);
    } }]);
    const [vx, vz] = [-W / 2 + 0.55, -9.4];
    p.poe(vx, vz, 0.7, () => peDeVentilador(m));
    p.coluna(0.2, 1.2, vx, vz);
    const cab = p.em(vx, 1.2, vz);
    const cabeca = p.sala.movel([cab.x, cab.y, cab.z], cabecaDeVentilador);
    const pas = p.sala.movel([cab.x, cab.y, cab.z], (q) => helice(q, '#2f6fb5'));
    pas.position.set(0, 0, 0.04);
    cabeca.add(pas);
    p.alvo.add(cabeca);
    let tv = 0;
    p.cena.cada.push((dt) => {
      tv += dt;
      pas.rotation.z -= dt * 17;
      // (é velho: treme e às vezes agarra no meio da volta)
      cabeca.rotation.y = p.e * (0.75 + Math.sin(tv * 0.5) * 0.55) + Math.sin(tv * 47) * 0.004;
    });
    p.ventilador(1.0, -4.6);

    // banco de madeira na entrada, pneu de carreta e o que está escrito na parede
    p.movel(2.6, -0.4, PI, [1.5, 0.45, 0.32], () => { m.mat('madeira'); m.bloco([1.5, 0.05, 0.32], [0, 0.4, 0], '#8a5a34'); for (const x of [-0.6, 0.6]) m.bloco([0.06, 0.4, 0.28], [x, 0, 0], '#6a4428'); });
    for (const x of [2.25, 2.95]) p.assento('Banco', x, 0.46, -0.4, PI, () => []);
    p.poe(-1.55, -3.7, 0, () => pneus(m, 2));
    p.coluna(0.32, 0.4, -1.55, -3.7);
    p.placa(['FERRO BRUTO', 'AQUI SE FAZ FORÇA'], 3.4, 0.75, -W / 2 + 0.02, 2.75, -4.9, PI / 2, '#7d231b', '#f6e7b8');
    p.placa(['GUARDE O PESO', 'SUA MÃE NÃO TREINA AQUI'], 1.9, 0.6, W / 2 - 0.02, 2.5, -7.9, -PI / 2, '#f2c12e', '#2a1a12');
    p.placa(['DIA R$ 5,00  •  MÊS R$ 40,00', '1ª AULA DE GRAÇA'], 2.2, 0.6, W / 2 - 0.02, 2.4, -1.9, -PI / 2, '#fff7df', '#7a1f12');
    p.placa(['NÃO CHUTE O SACO DE CHINELO'], 1.7, 0.3, -W / 2 + 0.02, 2.05, -2.2, PI / 2, '#e6ddc8', '#7d231b');
    p.poe(W / 2 - 0.01, -5.6, -PI / 2, () => quadro(m, QUADRO.calendario, 0.5, 0.64), 1.85);
    p.poe(W / 2 - 0.01, -3.1, -PI / 2, () => quadro(m, QUADRO.relogio, 0.36, 0.36), 2.6);

    // o Mestre e a turma
    const mestre = dono(p, 5.5, -1.9, { estampa: 'regata', shirt: '#f2f2ee', stripe: VERMELHO, shorts: '#2a2f38', cap: VERMELHO, sandal: '#1d1d1d', calca: false, saia: false }, -PI / 2);
    fala(p, 4.1, -1.9, () => (mestre.aqui ? [{ label: treino.gratis ? 'Falar do treino' : 'Quero treinar!', run: () => treino.mestre() }] : []), 1.8);
    turma(p, b2);
    renata(p);
    p.pega.push(p.em(5.4, 0, -2.9));
    p.entrega.push(p.em(0.5, 0, -3.4), p.em(3.6, 0, -4.4));
  },
};

const mola = (t: number, v: number) => 0.5 - 0.5 * Math.cos(t * v);
/** Alunos treinando: um no supino, um na rosca alternada e um descansando. */
function turma(p: Planta, bar: THREE.Object3D): void {
  const regata = (nome: string, cor: string, extra: object = {}) => () => {
    const l = freguesLook({ nome, jeito: 'rapaz' });
    l.belly = false;
    l.outfit = { ...l.outfit, estampa: 'regata', shirt: cor, cap: null, ...extra };
    return l;
  };
  const horas = () => p.ctx.clock.hour;
  const segura = (o: THREE.Object3D, m: CharacterModel) => {
    const [a, b] = [m.palma('esquerda'), m.palma('direita')];
    o.position.copy(a).lerp(b, 0.5);
    o.quaternion.setFromUnitVectors(V(1, 0, 0), a.sub(b).normalize());
  };
  let t = 0;
  const deitado = p.pessoa(regata('Wellington', '#1d1d1d'), -4.9, -6.35, 0, 'olha', 0.46, () => horas() < 21.5);
  deitado.manda = (m, dt) => {
    t += dt;
    m.group.rotation.order = 'YXZ';
    m.group.rotation.set(-PI / 2, 0, 0);
    m.group.position.copy(deitado.o.pos).add(V(0, 0.13, 0.95));
    m.deita();
    m.legL.rotation.set(0.12, 0, -0.3);
    m.legR.rotation.set(0.12, 0, 0.3);
    m.kneeL.rotation.x = m.kneeR.rotation.x = 1.42;
    m.footL.rotation.x = m.footR.rotation.x = 0;
    // dez levantadas, um descanso com a barra no cavalete
    const f = t % 30;
    const casa = bar.userData.casa as { p: THREE.Vector3; q: THREE.Quaternion };
    if (f < 22) {
      const z = THREE.MathUtils.lerp(0.52, 0.2, mola(f, (PI * 2 * 9) / 22));
      m.pega([0.31, 1.28, z], [-0.31, 1.28, z]);
      m.group.updateMatrixWorld(true);
      segura(bar, m);
    } else {
      (bar.position.copy(casa.p), bar.quaternion.copy(casa.q));
      m.pega([0.12, 1.12, 0.17], [-0.12, 1.1, 0.17]);
    }
  };
  const [h1, h2] = [halter('#2a2c30'), halter('#2a2c30')];
  h1.visible = h2.visible = false;
  p.alvo.add(h1, h2);
  const emPe = p.pessoa(regata('Cleiton', '#e0a02a'), -0.6, -8.4, PI, 'olha', 0.012, () => horas() > 6.5);
  let u = 0;
  emPe.manda = (m, dt) => {
    u += dt;
    m.solta();
    m.legL.rotation.z = -0.1;
    m.legR.rotation.z = 0.1;
    m.head.rotation.set(0.05, Math.sin(u * 0.3) * 0.15, 0);
    const [a, b] = [0.2 + 1.9 * Math.max(0, Math.sin(u * 1.9)), 0.2 + 1.9 * Math.max(0, -Math.sin(u * 1.9))];
    m.pega([0.24, 1.1 - 0.3 * Math.cos(a), 0.04 + 0.3 * Math.sin(a)], [-0.24, 1.1 - 0.3 * Math.cos(b), 0.04 + 0.3 * Math.sin(b)]);
    m.group.updateMatrixWorld(true);
    h1.visible = h2.visible = true;
    h1.position.copy(m.palma('esquerda'));
    h2.position.copy(m.palma('direita'));
    h1.rotation.y = h2.rotation.y = m.group.rotation.y;
  };
  p.pessoa(regata('Jeferson', '#2c63b8', { cap: '#1d1d1d' }), 1.6, -6.0, 2.6, 'atende', 0, () => horas() > 15);
}

/** Renata: pula corda sem parar, descansa (pouco) e topa conversa. */
function renata(p: Planta): void {
  const { paqueras } = p.ctx;
  if (!paqueras) return;
  paqueras.naAcademia(p);
  const q = p.pessoa(() => lookDe(GENTE_DA_RUA[1]), 1.7, -3.1, 0.35, 'atende', 0, () => paqueras.aqui('renata'));
  const fio = corda();
  fio.visible = false;
  p.alvo.add(fio);
  let t = 4;
  q.manda = (m, dt) => {
    t += dt;
    const pe = p.ctx.player.feet();
    const perto = Math.hypot(pe.x - q.o.pos.x, pe.z - q.o.pos.z) < 2.4;
    // parou para conversar, ou está tomando fôlego
    const f = t % 20;
    const pula = !perto && f < 14;
    fio.visible = pula;
    m.solta();
    m.group.position.copy(q.o.pos);
    if (!pula) {
      m.idle(t);
      const a = perto ? Math.atan2(pe.x - q.o.pos.x, pe.z - q.o.pos.z) : q.o.yaw;
      m.group.rotation.y += Math.atan2(Math.sin(a - m.group.rotation.y), Math.cos(a - m.group.rotation.y)) * Math.min(1, dt * 5);
      return;
    }
    m.group.rotation.y = q.o.yaw;
    const giro = t * PI * 2 * 1.9;
    // a corda passa embaixo quando o pé está no alto
    const alto = Math.max(0, Math.cos(giro)) * 0.085;
    m.idle(0);
    m.group.position.y += alto;
    for (const [perna, joelho] of [[m.legL, m.kneeL], [m.legR, m.kneeR]] as const) (perna.rotation.x = -0.12 - (0.085 - alto) * 1.6, joelho.rotation.x = 0.24 + (0.085 - alto) * 3.2);
    m.head.rotation.set(0, 0, 0);
    const [s, c] = [Math.sin(giro) * 0.05, Math.cos(giro) * 0.05];
    m.pega([0.4, 0.98 - c, 0.12 + s], [-0.4, 0.98 - c, 0.12 + s]);
    m.group.updateMatrixWorld(true);
    const [a, b] = [m.palma('esquerda'), m.palma('direita')];
    fio.position.copy(a).lerp(b, 0.5);
    fio.rotation.set(giro, q.o.yaw, 0, 'YXZ');
  };
  p.aoSair.push(() => (fio.geometry.dispose(), (fio.material as THREE.Material).dispose()));
  p.ponto('Renata', 1.7, 1.3, -3.1, 1.7, () => (paqueras.aqui('renata') ? paqueras.acoes('renata') : []));
}
