import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { City } from './City';
import type { Sujeira } from './Sujeira';
import { H_ALTA } from './trecho';

/**
 * Três detalhes que só existem num lugar: os nomes riscados no cimento perto de casa, o buraco famoso
 * da Av. Quinze de Novembro (com o galho e o cone que os moradores puseram) e o muro do "não jogue lixo", cheio de
 * lixo na frente.
 */

/** Muro do recado: na avenida do começo do jogo, virado para o norte. */
export const MURO = { x: 67, z: 9 };
/** Buraco: na Av. Quinze, entre as duas faixas de um lado. */
const BURACO = { via: 'av_quinze', x: 14, z: 102, o: 3 };

const COR = (h: string) => new THREE.Color(h);

function peca(g: THREE.BufferGeometry, cor: string, x: number, y: number, z: number, giro: [number, number, number] = [0, 0, 0], esc: [number, number, number] = [1, 1, 1]): THREE.BufferGeometry {
  const q = g.index ? g.toNonIndexed() : g;
  q.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...giro)), new THREE.Vector3(...esc)));
  q.computeVertexNormals();
  const n = q.attributes.position.count;
  const c = COR(cor);
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  q.setAttribute('color', new THREE.BufferAttribute(a, 3));
  q.deleteAttribute('uv');
  return q;
}

/** Saco de lixo amarrado: bojudo, amassado e com a ponta torcida. */
function saco(cor: string, x: number, y: number, z: number, t: number, sem: number): THREE.BufferGeometry[] {
  const g = new THREE.IcosahedronGeometry(t, 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [a, b, c] = [p.getX(i) / t, p.getY(i) / t, p.getZ(i) / t];
    const k = 1 + 0.11 * Math.sin(a * 7 + sem) * Math.sin(c * 6 + sem * 2) + 0.06 * Math.sin(b * 13 + a * 9 + sem);
    // achata embaixo e afina para o nó
    const fino = b > 0.3 ? 1 - (b - 0.3) * 0.55 : 1;
    p.setXYZ(i, a * t * k * fino, Math.max(b, -0.62) * t * 0.95, c * t * k * fino);
  }
  return [peca(g, cor, x, y + t * 0.59, z, [0, sem, 0]), peca(new THREE.ConeGeometry(t * 0.2, t * 0.5, 7), cor, x, y + t * 1.62, z, [Math.PI + 0.25, sem, 0.2])];
}

export class DetalhesDaRua {
  constructor(scene: THREE.Scene, city: City, sujeira: Sujeira) {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const poe = (l: THREE.BufferGeometry[], nome: string) => {
      const m = new THREE.Mesh(mergeGeometries(l)!, mat);
      m.name = nome;
      m.castShadow = m.receiveShadow = true;
      scene.add(m);
    };

    // os nomes no cimento: na calçada alta, perto da porta de casa (lê quem vem da rua)
    sujeira.poe('nomes', [-5.25, H_ALTA + 0.008, 16.4], [0, 0, -1], [-1, 0, 0]);

    // o recado no muro e o lixo
    const { x, z } = MURO;
    sujeira.poe('lixoNao', [x, 1.22, z - 0.095], [-1, 0, 0], [0, 1, 0]);
    const y = 0.15;
    const l = [
      ...saco('#17181a', x - 1.1, y, z - 0.55, 0.36, 1),
      ...saco('#17181a', x - 0.45, y, z - 0.5, 0.3, 2.3),
      ...saco('#2d4a7a', x + 0.2, y, z - 0.62, 0.33, 3.1),
      ...saco('#17181a', x - 0.75, y + 0.34, z - 0.42, 0.27, 4.2),
      ...saco('#e4e4e0', x + 0.75, y, z - 0.48, 0.22, 5.4),
      ...saco('#17181a', x + 1.5, y, z - 0.52, 0.31, 6.6),
      peca(new THREE.BoxGeometry(0.62, 0.42, 0.44), '#a9824f', x + 1.05, y + 0.2, z - 0.95, [0, 0.5, 0.06]),
      peca(new THREE.BoxGeometry(0.3, 0.015, 0.42), '#b99260', x + 1.32, y + 0.44, z - 1.02, [0, 0.5, 0.7]),
      peca(new THREE.TorusGeometry(0.27, 0.1, 8, 18), '#1f1f20', x - 1.75, y + 0.33, z - 0.2, [0.28, 0, 0]),
      // uma cadeira de plástico quebrada
      peca(new THREE.BoxGeometry(0.42, 0.04, 0.42), '#e9e9e4', x + 2.2, y + 0.28, z - 0.55, [0.5, 0.4, 0.2]),
      peca(new THREE.BoxGeometry(0.4, 0.44, 0.03), '#e9e9e4', x + 2.32, y + 0.46, z - 0.32, [0.9, 0.4, 0.2]),
      ...[-1, 1].map((s) => peca(new THREE.CylinderGeometry(0.018, 0.022, 0.42, 6), '#dcdcd6', x + 2.2 + s * 0.16, y + 0.16, z - 0.66, [0.4 * s, 0, 0.3])),
    ];
    poe(l, 'lixo do muro');
    for (const [dx, dz, f] of [[-1.5, -1.5, 'lixo'], [0.3, -1.7, 'papel'], [1.9, -1.45, 'lixo'], [-0.4, -1.25, 'agua']] as const) sujeira.poe(f, [x + dx, y + 0.012, z + dz], [0.8, 0, 0.6], [0.6, 0, -0.8]);

    // o buraco famoso
    const d = city.data;
    const vi = d.vias.findIndex((v) => v.id === BURACO.via);
    const v = d.vias[vi];
    let i = 0;
    for (let k = 1; k < v.x.length; k++) if (Math.hypot(v.x[k] - BURACO.x, v.z[k] - BURACO.z) < Math.hypot(v.x[i] - BURACO.x, v.z[i] - BURACO.z)) i = k;
    const [ux, uz, o] = [v.dx[i], v.dz[i], BURACO.o];
    const [bx, bz] = [v.x[i] + uz * o, v.z[i] - ux * o];
    const by = city.alturaDaRua(vi, v.s[i], o);
    sujeira.poe('buraco', [bx, by + 0.012, bz], [ux, 0, uz], [uz, 0, -ux]);
    const g: THREE.BufferGeometry[] = [];
    // cone tombado de leve, dentro do buraco
    const cone = (h0: number, h1: number, r0: number, r1: number, c: string) => peca(new THREE.CylinderGeometry(r1, r0, h1 - h0, 14, 1, true), c, bx - ux * 0.18, by + (h0 + h1) / 2, bz - uz * 0.18);
    g.push(peca(new THREE.BoxGeometry(0.34, 0.03, 0.34), '#c9501c', bx - ux * 0.18, by + 0.015, bz - uz * 0.18));
    g.push(cone(0.03, 0.2, 0.13, 0.102, '#d9591f'), cone(0.2, 0.31, 0.102, 0.083, '#e9e6de'), cone(0.31, 0.46, 0.083, 0.058, '#d9591f'), cone(0.46, 0.54, 0.058, 0.045, '#e9e6de'), cone(0.54, 0.68, 0.045, 0.02, '#d9591f'));
    // galho fincado, com folhas e um pano amarrado
    const [gx, gz] = [bx + ux * 0.2, bz + uz * 0.2];
    g.push(peca(new THREE.CylinderGeometry(0.014, 0.026, 1.15, 6), '#5f4630', gx, by + 0.55, gz, [0.1, 0, 0.12]));
    for (let k = 0; k < 5; k++) {
      const a = k * 2.4;
      const h = 0.55 + k * 0.12;
      const c = 0.34 - k * 0.03;
      g.push(peca(new THREE.CylinderGeometry(0.006, 0.011, c, 5), '#6b5036', gx - 0.06 + (Math.cos(a) * c) / 2.4, by + h + c * 0.36, gz + (Math.sin(a) * c) / 2.4, [Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8]));
      for (let f = 0; f < 7; f++) {
        const t = 0.35 + f * 0.11;
        const b = a + (f % 2 ? 0.5 : -0.5);
        g.push(peca(new THREE.OctahedronGeometry(0.06), ['#5f8a3a', '#4c7230', '#7c9a45'][f % 3], gx - 0.06 + Math.cos(b) * c * t * 0.9, by + h + c * t * 0.75, gz + Math.sin(b) * c * t * 0.9, [f, b, k], [1, 0.16, 0.5]));
      }
    }
    g.push(peca(new THREE.BoxGeometry(0.2, 0.13, 0.012), '#c7262d', gx - 0.02, by + 0.86, gz + 0.02, [0.2, 0.6, 0.25]));
    poe(g, 'buraco famoso');
  }
}
