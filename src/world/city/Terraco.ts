import * as THREE from 'three';
import type { Builder } from '../Builder';
import { Kit } from '../Kit';
import { signTexture } from '../textures';
import type { City } from './City';
import type { ItemHeliponto } from './Heliponto';
import type { Lampada } from './luz';
import { COL, cor } from './malha';

/**
 * O terraço do Hotel Central: um elevador de fora, na avenida, sobe até a laje do sétimo andar, de
 * frente para a Praça da Matriz. O hotel já existe no mapa; aqui entram as portas, a mureta e os móveis.
 */

/** O prédio (x0, x1, z0, z1), a altura da laje e a casa de máquinas no meio dela. */
const HOTEL = [534.45, 562.55, -56.4, -40.4] as const;
export const LAJE_DO_HOTEL = 17.89;
const MAQUINAS = { x: 548.5, z: -48.4, u: 3, v: 3.2, h: 2.6 };
/** Onde fica a porta do elevador na rua e a do alto. */
export const ELEVADOR = { x: 541, z: -57.9 };
export const ELEVADOR_NO_ALTO = { x: 552.6, z: -48.4 };
/** A beira de onde se vê a praça inteira. */
export const BEIRA = { x: 561.3, z: -49.4 };

const LONGE = 260;
const PRETO = cor('#3f4346');
const ACO = cor('#b9c0c4');
const CREME = cor('#e6dcc6');
const VERDE_LUZ = cor('#a8f0b0');
const AMARELA = cor('#ffcf6b');

export class Terraco {
  readonly lampadas: Lampada[] = [];
  readonly itens: ItemHeliponto[] = [];
  private malhas: THREE.Mesh[] = [];

  constructor(b: Builder, city: City) {
    const k = new Kit(b.physics);
    const L = LAJE_DO_HOTEL;
    const [x0, x1, z0, z1] = HOTEL;
    // mureta em volta (na frente, atrás do letreiro), com a tampa de cimento
    const mureta = (w: number, d: number, x: number, z: number) => {
      k.caixa('reboco', [w, 0.92, d], [x, L, z], CREME, { topo: ['laje', cor('#a9aba6')] });
      k.caixa('laje', [w + 0.08, 0.07, d + 0.08], [x, L + 0.92, z], COL.concreto, { colide: false, baixo: true });
    };
    const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    for (const z of [z0 + 0.12, z1 - 0.12]) mureta(x1 - x0, 0.2, cx, z);
    for (const x of [x0 + 0.12, x1 - 0.14]) mureta(0.2, z1 - z0 - 0.5, x, cz);

    // a porta do elevador: duas folhas de aço, a moldura, a luz e o botão
    const folhas = (lado: '-z' | '+x', p: number, c: number, y: number) => {
      const s = lado === '-z' ? -1 : 1;
      const bota = (a: number, h: number, w: number, alt: number, fora: number, cr: THREE.Color, glow = 0) =>
        k.caixa('liso', lado === '-z' ? [w, alt, 0.05] : [0.05, alt, w], lado === '-z' ? [c + a, y + h, p + s * fora] : [p + s * fora, y + h, c + a], cr, { colide: false, glow });
      bota(0, 0, 1.8, 2.36, 0.02, PRETO);
      for (const m of [-1, 1]) bota(m * 0.375, 0.04, 0.73, 2.18, 0.05, ACO);
      bota(0, 2.24, 0.5, 0.1, 0.06, AMARELA, 1);
      bota(1.14, 1.02, 0.14, 0.26, 0.02, cor('#8d9498'));
      bota(1.14, 1.12, 0.06, 0.06, 0.05, VERDE_LUZ, 1);
    };
    // em cima: na casa de máquinas, que passa a ser sólida
    const M = MAQUINAS;
    b.physics.addStaticBox([M.u * 2, M.h, M.v * 2], [M.x, L + M.h / 2, M.z]);
    folhas('+x', M.x + M.u + 0.02, M.z, L + 0.02);
    k.caixa('concreto', [1.1, 0.12, 2.6], [M.x + M.u + 0.55, L + 2.42, M.z], COL.concreto, { baixo: true, colide: false });
    k.caixa('liso', [0.2, 0.06, 0.8], [M.x + M.u + 0.6, L + 2.36, M.z], COL.lampada, { baixo: true, colide: false, glow: 1 });

    // na rua: a torre fina encostada na parede do lado
    const E = ELEVADOR;
    const rua = city.data.pisoEm(E.x, E.z);
    const f = z0 - 0.7;
    k.caixa('reboco', [2.9, 3.5, 0.8], [E.x, rua - 0.3, z0 - 0.3], CREME, { topo: ['laje', COL.concreto] });
    folhas('-z', f, E.x, rua + 0.02);
    k.caixa('concreto', [3.2, 0.13, 1.1], [E.x, rua + 2.5, f - 0.5], COL.concreto, { baixo: true, colide: false });
    k.caixa('liso', [0.9, 0.06, 0.2], [E.x, rua + 2.44, f - 0.55], COL.lampada, { baixo: true, colide: false, glow: 1 });
    this.lampadas.push({ x: E.x, z: f - 1, r: 8, k: 0.8 });
    b.plane(2.7, 0.56, [E.x, rua + 2.9, f - 0.02], signTexture('TERRAÇO', '#1f3f5f', '#ffffff', 'ELEVADOR · HOTEL CENTRAL'), undefined, Math.PI);

    // o que tem lá em cima: mesas do café, vasos, varal e a escada da caixa d'água
    const madeira = cor('#8a5a34');
    for (const [x, z] of [[557.4, -53.6], [557.6, -43.4]] as const) {
      k.haste('liso', [x, L, z], [x, L + 0.72, z], 0.05, PRETO);
      k.caixa('liso', [0.9, 0.05, 0.9], [x, L + 0.72, z], cor('#e9e6dc'), { baixo: true, colide: false });
      b.physics.addStaticBox([0.8, 0.8, 0.8], [x, L + 0.4, z]);
      for (const s of [-1, 1]) {
        k.caixa('tabua', [0.44, 0.06, 0.44], [x, L + 0.42, z + s * 0.85], madeira, { baixo: true });
        k.caixa('tabua', [0.44, 0.5, 0.05], [x, L + 0.48, z + s * 1.06], madeira, { colide: false });
        for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.haste('liso', [x + a * 0.19, L, z + s * 0.85 + c * 0.19], [x + a * 0.19, L + 0.42, z + s * 0.85 + c * 0.19], 0.02, PRETO);
      }
    }
    for (const [x, z] of [[561.6, -55.6], [561.6, -41.2], [553.2, -44.6], [553.2, -52.2]] as const) {
      k.caixa('concreto', [0.5, 0.5, 0.5], [x, L, z], cor('#b4603c'));
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4;
        k.haste('liso', [x, L + 0.45, z], [x + Math.cos(a) * 0.42, L + 1 + (i % 3) * 0.16, z + Math.sin(a) * 0.42], 0.045, i % 2 ? cor('#3f7d35') : cor('#2f6a2c'));
      }
    }
    for (const z of [-54.8, -42]) k.haste('liso', [538, L, z], [538, L + 1.9, z], 0.035, ACO);
    k.haste('liso', [538, L + 1.8, -54.8], [538, L + 1.8, -42], 0.01, PRETO);
    for (const [i, c] of ['#f2efe6', '#7fb0d8', '#f2efe6', '#e6b7a0', '#f2efe6'].entries()) k.caixa('liso', [0.03, 1.15, 1.7], [538, L + 0.66, -53.4 + i * 2.35], cor(c), { colide: false });

    const m = new THREE.Mesh(k.pb.geometry()!, city.nearMat);
    m.name = 'cenario';
    m.castShadow = m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    b.scene.add(m);
    this.malhas.push(m);

    const A = ELEVADOR_NO_ALTO;
    this.itens.push(
      { id: 'hotel-sobe', titulo: 'Elevador do Hotel Central', acao: 'Subir ao terraço', pos: new THREE.Vector3(E.x, rua + 1.15, f - 0.1), vai: new THREE.Vector3(A.x, L + 0.02, A.z), olha: Math.PI / 2, texto: 'Subindo ao terraço, 7º andar...' },
      { id: 'hotel-desce', titulo: 'Elevador do Hotel Central', acao: 'Descer para a rua', pos: new THREE.Vector3(M.x + M.u + 0.1, L + 1.15, M.z), vai: new THREE.Vector3(E.x, rua + 0.02, f - 0.75), olha: Math.PI, texto: 'Descendo para a rua...' },
    );
  }

  update(cam: THREE.Vector3): void {
    for (const m of this.malhas) m.visible = Math.hypot(cam.x - 548, cam.z + 48) < LONGE;
  }
}
