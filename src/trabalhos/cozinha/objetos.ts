import * as THREE from 'three';
import { PRATOS } from './dados';
import { pintaNoFogo, pintaPrato, pintaPratoSujo, tela } from './desenhos';

const lisos = new Map<string, THREE.MeshLambertMaterial>();
const liso = (cor: string, vidro = false) => {
  const k = cor + vidro;
  let m = lisos.get(k);
  if (!m) lisos.set(k, (m = new THREE.MeshLambertMaterial({ color: cor, ...(vidro ? { transparent: true, opacity: 0.42, depthWrite: false } : {}) })));
  return m;
};
const folhas = new Map<string, THREE.MeshLambertMaterial>();
function folha(k: string, pinta: (g: CanvasRenderingContext2D) => void): THREE.MeshLambertMaterial {
  let m = folhas.get(k);
  if (!m) {
    const t = new THREE.CanvasTexture(tela(128, pinta));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    folhas.set(k, (m = new THREE.MeshLambertMaterial({ map: t, alphaTest: 0.45 })));
  }
  return m;
}
const geos = new Map<string, THREE.BufferGeometry>();
const geo = (k: string, faz: () => THREE.BufferGeometry) => geos.get(k) ?? (geos.set(k, faz()), geos.get(k)!);
const plano = () => geo('plano', () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
const cil = (a: number, b: number, h: number, n = 14, aberto = false) => geo(`c${a},${b},${h},${n},${aberto}`, () => new THREE.CylinderGeometry(a, b, h, n, 1, aberto).translate(0, h / 2, 0));

function deitado(m: THREE.Material, lado: number, y: number): THREE.Mesh {
  const o = new THREE.Mesh(plano(), m);
  o.scale.set(lado, 1, lado);
  o.position.y = y;
  return o;
}

/** Um prato, copo ou pão pronto, com o pé em y = 0. */
export function objeto(id: string): THREE.Group {
  const g = new THREE.Group();
  const p = PRATOS[id];
  const bota = (ge: THREE.BufferGeometry, m: THREE.Material, y = 0) => {
    const o = new THREE.Mesh(ge, m);
    o.position.y = y;
    g.add(o);
    return o;
  };
  if (id === 'sujo') {
    g.add(deitado(folha('sujo', pintaPratoSujo), 0.27, 0.014));
    bota(cil(0.11, 0.07, 0.012), liso('#e9e7e0'));
  } else if (p.corpo === 'pizza') {
    bota(cil(0.215, 0.215, 0.008, 20), liso('#aab2b8'));
    bota(cil(0.196, 0.2, 0.018, 20), liso('#d9a55e'), 0.008);
    g.add(deitado(folha(id, (c) => pintaPrato(c, id)), 0.42, 0.029));
  } else if (p.corpo === 'copo') {
    bota(cil(0.034, 0.028, id === 'cerveja' ? 0.09 : 0.105), liso(p.cor!), 0.006);
    if (id === 'cerveja') bota(cil(0.036, 0.034, 0.022), liso('#fffaea'), 0.096);
    bota(cil(0.038, 0.031, 0.125, 14, true), liso('#e4f2f6', true));
  } else if (p.corpo === 'taca') {
    bota(cil(0.042, 0.034, 0.07), liso(p.cor!), 0.005);
    bota(geo('cubo', () => new THREE.BoxGeometry(0.03, 0.03, 0.03)), liso('#f2fbff'), 0.078).rotation.set(0.4, 0.5, 0.2);
    bota(cil(0.046, 0.037, 0.095, 14, true), liso('#e4f2f6', true));
    const r = bota(cil(0.024, 0.024, 0.006), liso(id === 'coco' ? '#ffffff' : id === 'maracuja' ? '#f4c02a' : '#8fc046'), 0.09);
    r.position.x = 0.044;
    r.rotation.z = 1.4;
  } else if (p.corpo === 'garrafa') {
    bota(cil(0.033, 0.033, 0.15), liso(p.cor!));
    bota(cil(0.013, 0.033, 0.055), liso(p.cor!), 0.15);
    bota(cil(0.015, 0.015, 0.016), liso('#c9ced2'), 0.205);
    bota(cil(0.0345, 0.0345, 0.045), liso('#f4f1e6'), 0.06);
  } else if (p.corpo === 'xicara') {
    bota(cil(0.062, 0.045, 0.008), liso('#ffffff'));
    bota(cil(0.042, 0.03, 0.062), liso('#fdfdfb'), 0.008);
    bota(cil(0.037, 0.037, 0.003), liso(p.cor!), 0.0685);
  } else if (p.corpo === 'caixinha') bota(geo('leite', () => new THREE.BoxGeometry(0.12, 0.19, 0.075).translate(0, 0.095, 0)), liso('#f4f8ff')), bota(geo('faixa', () => new THREE.BoxGeometry(0.122, 0.06, 0.077).translate(0, 0.03, 0)), liso('#2c63b8'), 0.07);
  else if (p.corpo === 'pao') {
    // saco de papel com os pães aparecendo
    bota(geo('saco', () => new THREE.BoxGeometry(0.2, 0.2, 0.13).translate(0, 0.1, 0)), liso('#c9a06a'));
    for (const [x, r] of [[-0.05, 0.25], [0.045, -0.2]]) {
      const o = bota(geo('paozinho', () => new THREE.SphereGeometry(1, 10, 7).scale(0.035, 0.085, 0.035)), liso('#dc9a44'), 0.2);
      o.position.x = x;
      o.rotation.z = r;
    }
  } else {
    bota(cil(0.135, 0.085, 0.014, 18), liso('#f4f2ec'));
    g.add(deitado(folha(id, (c) => pintaPrato(c, id)), 0.29, 0.0165));
  }
  return g;
}

/** A bandeja que vai na mão com mais de uma coisa. */
export const bandejaDeMao = (): THREE.Mesh => new THREE.Mesh(cil(0.24, 0.225, 0.014, 22), liso('#9aa3a8'));

const CRU = new THREE.Color('#ffc4b4');
const MASSA = new THREE.Color('#fff4e2');
const PRONTO = new THREE.Color('#ffffff');
const PRETO = new THREE.Color('#2a1d17');
/** Uma coisa no fogo: muda de cor conforme assa. */
export class NaBrasa {
  readonly malha: THREE.Mesh;
  private m: THREE.MeshLambertMaterial;
  private cru: THREE.Color;

  constructor(id: string) {
    const p = PRATOS[id];
    this.m = folha(`fogo ${id}`, (g) => pintaNoFogo(g, id)).clone();
    this.cru = p.corpo === 'pizza' || p.casa === 'padaria' ? MASSA : CRU;
    this.malha = deitado(this.m, p.corpo === 'pizza' ? 0.4 : id === 'fornada' ? 0.6 : p.fogo === 'brasa' ? 0.3 : 0.25, 0);
  }
  /** `f`: 0 cru, 1 no ponto, 2 queimado. */
  cor(f: number): void {
    if (f < 1) this.m.color.lerpColors(this.cru, PRONTO, f);
    else this.m.color.lerpColors(PRONTO, PRETO, Math.min(1, f - 1));
  }
  descarta(): void {
    this.malha.removeFromParent();
    this.m.dispose();
  }
}

/** O relógio em cima do fogo: enche até o verde, e do verde passa para o vermelho. */
export class Anel {
  readonly sprite: THREE.Sprite;
  private c = document.createElement('canvas');
  private t: THREE.CanvasTexture;
  private antes = -1;

  constructor() {
    this.c.width = this.c.height = 72;
    this.t = new THREE.CanvasTexture(this.c);
    this.t.colorSpace = THREE.SRGBColorSpace;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.t, depthTest: false, transparent: true }));
    this.sprite.scale.setScalar(0.27);
    this.sprite.renderOrder = 6;
  }
  /** `f`: 0 a 1 assando, 1 a 2 no ponto e passando (`p`: até onde vai o ponto, nessa escala). */
  mostra(f: number, p: number): void {
    const k = Math.round(f * 40);
    if (k === this.antes) return;
    this.antes = k;
    const g = this.c.getContext('2d')!;
    g.clearRect(0, 0, 72, 72);
    g.fillStyle = '#1d1f22';
    g.beginPath();
    g.arc(36, 36, 34, 0, 7);
    g.fill();
    const arco = (de: number, ate: number, cor: string, l = 10) => {
      g.strokeStyle = cor;
      g.lineWidth = l;
      g.beginPath();
      g.arc(36, 36, 25, de * Math.PI * 2 - Math.PI / 2, ate * Math.PI * 2 - Math.PI / 2);
      g.stroke();
    };
    if (f < 1) {
      arco(0, 1, '#4a4e54');
      arco(0, Math.max(0.01, f), '#ffc72e');
    } else {
      const bom = f < p;
      arco(0, 1, bom ? '#5fd35a' : '#ff5a45');
      g.fillStyle = bom ? '#5fd35a' : '#ff5a45';
      g.font = '900 34px Arial';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(bom ? '✓' : '!', 36, 38);
    }
    this.t.needsUpdate = true;
  }
  descarta(): void {
    this.sprite.removeFromParent();
    this.sprite.material.dispose();
    this.t.dispose();
  }
}
