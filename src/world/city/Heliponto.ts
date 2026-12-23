import * as THREE from 'three';
import type { Builder } from '../Builder';
import { Kit } from '../Kit';
import { signTexture } from '../textures';
import type { City } from './City';
import type { Lampada } from './luz';
import { COL, cor, type V3 } from './malha';

/**
 * Os dois helipontos: o do alto do hospital, com um elevador na avenida para subir e descer, e o
 * da ilha, uma laje no gramado atrás do restaurante.
 */

/** Até onde cada um aparece (m). */
const LONGE = 340;

/** Laje do hospital: altura, e o pedaço cercado (x0, x1, z0, z1). */
const LAJE = 10.89;
const CERCA = [499, 533, 171.3, 208.6] as const;
/** Meio da pista do hospital e do elevador. */
const PISTA = { x: 513, z: 192.5, r: 7.6 };
const TORRE = { x: 524, z0: 164.35, z1: 172.4, w: 3.4 };
const ILHA = { x: 580, z: 624, r: 5.8 };

const PRETO = cor('#4b4f52');
const AMARELO = cor('#e9b820');
const VERMELHO = cor('#c23a26');
const BRANCO = COL.branco;
const VERDE_LUZ = cor('#a8f0b0');

export interface ItemHeliponto {
  id: string;
  titulo: string;
  acao: string;
  pos: THREE.Vector3;
  /** Para onde vai, para onde fica olhando e o texto da tela escura. */
  vai: THREE.Vector3;
  olha: number;
  texto: string;
}

export class Heliponto {
  /** Lâmpadas para o mapa de luz da cidade (só as do chão: o mapa não sabe de lajes). */
  readonly lampadas: Lampada[] = [];
  /** Onde o helicóptero espera e para que lado aponta. */
  readonly vaga = new THREE.Vector3(PISTA.x, LAJE + 0.16, PISTA.z);
  readonly rumo = Math.PI / 2;
  readonly itens: ItemHeliponto[] = [];
  private malhas: { m: THREE.Mesh; x: number; z: number }[] = [];
  private biruta: THREE.Mesh;

  constructor(b: Builder, city: City) {
    const alto = new Kit(b.physics);
    this.hospital(b, alto, city);
    this.junta(b, city, alto, PISTA.x, PISTA.z);
    const ilha = new Kit(b.physics);
    const y = city.data.heightAt(ILHA.x, ILHA.z) + 0.16;
    ilha.caixa('concreto', [ILHA.r * 2, 1, ILHA.r * 2], [ILHA.x, y - 1, ILHA.z], COL.concreto, { topo: ['laje', cor('#b9b8b0')] });
    this.pintura(ilha, ILHA.x, y, ILHA.z, ILHA.r);
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) this.balizador(ilha, ILHA.x + sx * (ILHA.r + 0.3), y - 0.2, ILHA.z + sz * (ILHA.r + 0.3), 0.5);
    this.lampadas.push({ x: ILHA.x, z: ILHA.z, r: 11, k: 0.55 });
    this.junta(b, city, ilha, ILHA.x, ILHA.z);
    this.biruta = this.saco();
    b.scene.add(this.biruta);
  }

  /** Lugares para o mapa grande. */
  get lugares(): { nome: string; x: number; z: number }[] {
    return [{ nome: 'Heliponto do Hospital', x: PISTA.x, z: PISTA.z }, { nome: 'Heliponto da Ilha', x: ILHA.x, z: ILHA.z }];
  }

  update(cam: THREE.Vector3): void {
    for (const { m, x, z } of this.malhas) m.visible = Math.hypot(cam.x - x, cam.z - z) < LONGE;
    this.biruta.visible = Math.hypot(cam.x - PISTA.x, cam.z - PISTA.z) < 160;
    if (this.biruta.visible) {
      const t = performance.now() / 1000;
      this.biruta.rotation.set(0, -0.6 + 0.25 * Math.sin(t * 0.7), -0.16 + 0.07 * Math.sin(t * 2.3), 'YXZ');
    }
  }

  private junta(b: Builder, city: City, k: Kit, x: number, z: number): void {
    const m = new THREE.Mesh(k.pb.geometry()!, city.nearMat);
    m.name = 'cenario';
    m.castShadow = m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    b.scene.add(m);
    this.malhas.push({ m, x, z });
  }

  /** O círculo amarelo, a beira branca e o H, com tinta que ainda aparece de noite. */
  private pintura(k: Kit, x: number, y: number, z: number, r: number, brilho = 0.22): void {
    const pb = k.pb;
    pb.mat('laje');
    pb.origin(x, y, z, 1, 0);
    const anel = (r0: number, r1: number, c: THREE.Color, h: number) => {
      const N = 40;
      for (let i = 0; i < N; i++) {
        const p = (raio: number, j: number): V3 => [x + Math.cos((j * 2 * Math.PI) / N) * raio, y + h, z + Math.sin((j * 2 * Math.PI) / N) * raio];
        pb.quad(p(r0, i), p(r1, i), p(r1, i + 1), p(r0, i + 1), c, brilho, [0, 1, 0]);
      }
    };
    anel(r * 0.8, r * 0.88, AMARELO, 0.03);
    const e = r - 0.12;
    const w = 0.22;
    k.laje('laje', x - e, z - e, x + e, z - e + w, y + 0.03, BRANCO, true, brilho);
    k.laje('laje', x - e, z + e - w, x + e, z + e, y + 0.03, BRANCO, true, brilho);
    k.laje('laje', x - e, z - e + w, x - e + w, z + e - w, y + 0.03, BRANCO, true, brilho);
    k.laje('laje', x + e - w, z - e + w, x + e, z + e - w, y + 0.03, BRANCO, true, brilho);
    // H
    const hw = r * 0.24;
    const hh = r * 0.4;
    const t = r * 0.105;
    for (const s of [-1, 1]) k.laje('laje', x + s * hw - t, z - hh, x + s * hw + t, z + hh, y + 0.035, BRANCO, true, brilho);
    k.laje('laje', x - hw + t, z - t, x + hw - t, z + t, y + 0.035, BRANCO, true, brilho);
  }

  /** Luzinha verde baixa na beira da pista. */
  private balizador(k: Kit, x: number, y: number, z: number, h: number): void {
    k.caixa('liso', [0.16, h, 0.16], [x, y, z], PRETO, { colide: false });
    k.caixa('liso', [0.24, 0.14, 0.24], [x, y + h, z], VERDE_LUZ, { colide: false, glow: 1 });
  }

  private hospital(b: Builder, k: Kit, city: City): void {
    const { x, z, r } = PISTA;
    const pista = LAJE + 0.16;
    // a pista: placa de concreto um dedo mais alta que a laje
    k.caixa('concreto', [r * 2, 0.36, r * 2], [x, pista - 0.36, z], COL.concreto, { topo: ['laje', cor('#8f9296')] });
    this.pintura(k, x, pista, z, r);
    for (const sx of [-1, 0, 1]) for (const sz of [-1, 0, 1]) if (sx || sz) this.balizador(k, x + sx * (r + 0.3), LAJE, z + sz * (r + 0.3), 0.14);

    // cerca em volta, para ninguém cair
    const [x0, x1, z0, z1] = CERCA;
    const grade = (ax: number, az: number, bx: number, bz: number) => {
      const comp = Math.hypot(bx - ax, bz - az);
      const n = Math.round(comp / 2.2);
      for (let i = 0; i <= n; i++) {
        const [px, pz] = [ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n];
        k.haste('liso', [px, LAJE, pz], [px, LAJE + 1.08, pz], 0.03, i % 2 ? BRANCO : VERMELHO);
      }
      for (const h of [0.4, 0.74, 1.08]) k.haste('liso', [ax, LAJE + h, az], [bx, LAJE + h, bz], 0.024, cor('#c9cfd2'));
      b.physics.addStaticBox([Math.abs(bx - ax) || 0.1, 1.3, Math.abs(bz - az) || 0.1], [(ax + bx) / 2, LAJE + 0.65, (az + bz) / 2]);
    };
    const [tx, tw] = [TORRE.x, TORRE.w / 2];
    grade(x0, z0, tx - tw, z0);
    grade(tx + tw, z0, x1, z0);
    grade(x1, z0, x1, z1);
    grade(x0, z1, x1, z1);
    grade(x0, z0, x0, z1);

    // torre do elevador: da calçada da avenida até a laje
    const rua = city.data.heightAt(tx, TORRE.z0 - 0.6);
    const topo = LAJE + 3.1;
    const fundo = TORRE.z1 - TORRE.z0;
    k.caixa('reboco', [TORRE.w, topo - rua + 0.6, fundo], [tx, rua - 0.6, (TORRE.z0 + TORRE.z1) / 2], cor('#dfe3e2'), { topo: ['laje', cor('#a5a8a6')] });
    k.caixa('liso', [TORRE.w + 0.3, 0.22, fundo + 0.3], [tx, topo, (TORRE.z0 + TORRE.z1) / 2], VERMELHO, { colide: false, baixo: true });
    // faixa de vidro escuro subindo pela frente e a listra vermelha dos lados
    const D = 0.03;
    const f = TORRE.z0 - D;
    for (let y = rua + 3.35; y < topo - 1.4; y += 1.62) k.parede('janela_alum', '-z', f, tx - 0.95, tx + 0.95, y, y + 1.5, BRANCO, 2);
    for (const s of [-1, 1]) k.parede('liso', '-z', f, tx + s * (tw - 0.2) - 0.14, tx + s * (tw - 0.2) + 0.14, rua, topo, VERMELHO);
    // porta de cada andar: duas folhas de aço, a moldura e o botão com luz
    const porta = (lado: '-z' | '+z', p: number, y: number) => {
      const s = lado === '-z' ? -1 : 1;
      k.parede('liso', lado, p + s * D, tx - 0.86, tx + 0.86, y, y + 2.32, PRETO);
      for (const m of [-1, 1]) k.parede('liso', lado, p + s * D * 2, m < 0 ? tx - 0.74 : tx + 0.012, m < 0 ? tx - 0.012 : tx + 0.74, y + 0.04, y + 2.2, cor('#b9c0c4'));
      k.parede('liso', lado, p + s * D * 2, tx - 0.32, tx + 0.32, y + 2.38, y + 2.56, cor('#ffcf6b'), 1);
      k.caixa('liso', [0.12, 0.22, 0.03], [tx + 1.12, y + 1.05, p + s * 0.02], cor('#8d9498'), { colide: false });
      k.caixa('liso', [0.06, 0.06, 0.05], [tx + 1.12, y + 1.13, p + s * 0.03], VERDE_LUZ, { colide: false, glow: 1 });
    };
    porta('-z', TORRE.z0, rua);
    porta('+z', TORRE.z1, LAJE);
    // marquise com lâmpada por cima da porta da rua
    k.caixa('concreto', [TORRE.w, 0.14, 1.1], [tx, rua + 2.72, TORRE.z0 - 0.55], COL.concreto, { baixo: true, colide: false });
    k.caixa('liso', [0.9, 0.07, 0.2], [tx, rua + 2.65, TORRE.z0 - 0.6], COL.lampada, { baixo: true, colide: false, glow: 1 });
    k.caixa('liso', [0.6, 0.12, 0.12], [tx, LAJE + 2.72, TORRE.z1 + 0.08], COL.lampada, { baixo: true, colide: false, glow: 1 });
    this.lampadas.push({ x: tx, z: TORRE.z0 - 1, r: 9, k: 0.9 });
    b.plane(TORRE.w - 0.7, 0.62, [tx, rua + 3.12, TORRE.z0 - 0.62], signTexture('HELIPONTO', '#a3271b', '#ffffff', 'ELEVADOR'), undefined, Math.PI);
    k.caixa('liso', [TORRE.w - 0.6, 0.72, 0.06], [tx, rua + 2.76, TORRE.z0 - 0.58], PRETO, { colide: false });

    // mastro da biruta, com luz vermelha na ponta
    k.haste('liso', [x0 + 1.2, LAJE, z1 - 1.2], [x0 + 1.2, LAJE + 4.6, z1 - 1.2], 0.05, BRANCO);
    k.caixa('liso', [0.2, 0.2, 0.2], [x0 + 1.2, LAJE + 4.6, z1 - 1.2], cor('#ff5a3c'), { colide: false, glow: 1 });
    // caixa do extintor encostada na torre
    k.caixa('liso', [0.5, 0.85, 0.3], [tx - 1.25, LAJE, TORRE.z1 + 0.2], VERMELHO);

    this.itens.push(
      { id: 'elevador-sobe', titulo: 'Elevador do heliponto', acao: 'Subir ao heliponto', pos: new THREE.Vector3(tx, rua + 1.15, TORRE.z0 - 0.12), vai: new THREE.Vector3(tx, LAJE + 0.02, TORRE.z1 + 0.9), olha: -0.55, texto: 'Subindo ao heliponto...' },
      { id: 'elevador-desce', titulo: 'Elevador do heliponto', acao: 'Descer para a rua', pos: new THREE.Vector3(tx, LAJE + 1.15, TORRE.z1 + 0.12), vai: new THREE.Vector3(tx, rua + 0.02, TORRE.z0 - 0.95), olha: Math.PI, texto: 'Descendo para a rua...' },
    );
  }

  /** O saco de pano listrado que mostra o vento. */
  private saco(): THREE.Mesh {
    const g = new THREE.CylinderGeometry(0.34, 0.15, 2.1, 14, 10, true);
    g.rotateZ(Math.PI / 2);
    g.translate(-1.1, 0, 0);
    const p = g.attributes.position;
    const c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const u = (-p.getX(i) - 0.05) / 2.1;
      p.setY(i, p.getY(i) - u * u * 0.35);
      const l = Math.floor(u * 4.99) % 2 ? [0.93, 0.91, 0.86] : [0.95, 0.3, 0.06];
      c.set(l, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    m.name = 'biruta';
    m.position.set(CERCA[0] + 1.2, LAJE + 4.3, CERCA[3] - 1.2);
    return m;
  }
}
