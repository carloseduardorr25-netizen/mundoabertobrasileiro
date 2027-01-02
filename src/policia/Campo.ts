import * as THREE from 'three';
import { Cenario, lampada, letreiro } from '../lazer/pecas';
import { Montagem } from '../world/servicos/Montagem';
import type { Mundo } from '../noite/mundo';
import { CAMPO } from './lugar';

const PI = Math.PI;
const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const P = new THREE.Vector3();
const UM = new THREE.Vector3(1, 1, 1);

/** Medidas do campo (u para o leste, w para o sul), usadas pelo desenho e pelos treinos. */
export const LARGADA_DO_CARRO = { u: -29.5, w: -15 };
export const SLALOM = [-7, 1, 9, 17].map((w) => ({ u: -29.5, w }));
export const CORREDOR = { u: -14.5, meia: 1.75, ws: [14, 11, 8, 5, 2] };
export const VAGA = { u: -14.5, w: -12, mu: 1.75, mw: 3.3 };
export const MURETAS = [-15, -9, -3].map((w) => ({ u: 16, w }));
export const POSTES = [5, 10, 15, 20].map((w) => ({ u: 16, w }));
export const PONTE = { u: 29, w0: 12, w1: 3 };
export const TIRO = { u: 1.5, w: 1.3 };
export const ALVOS = [[-4.5, 13], [-1.8, 17], [0.8, 12], [2.6, 21], [4.6, 15], [6.8, 19], [-3.4, 22], [7.6, 12.5]].map(([u, w]) => ({ u, w }));
export const ABORDA = { marca: { u: 2, w: -12.2 }, suspeito: { u: 2, w: -8.4 } };
export const BARRA = { u: -6.5, w: -23, alto: 2.42 };
export const MURETA = 0.62;
export const ALTO_DA_PONTE = 0.6;

/** Um painel do estande: bandido armado ou morador, desenhado à mão. */
function figura(bandido: boolean, n: number): (g: CanvasRenderingContext2D, w: number, h: number) => void {
  return (g, w, h) => {
    const [pele, camisa, calca] = bandido
      ? [['#8a5a3b', '#1c1d21', '#3a4250'], ['#c08a5e', '#7a1f1f', '#23262b'], ['#6b4430', '#2e3a2a', '#4a3a2a']][n % 3]
      : [['#c08a5e', '#f0b43a', '#2f5fa8'], ['#8a5a3b', '#f28ab0', '#f4efe2'], ['#d9a37a', '#3aa6a0', '#5a4a3a']][n % 3];
    g.fillStyle = '#e9e2cc';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = bandido ? '#b3261e' : '#2f6fb3';
    g.lineWidth = w * 0.035;
    g.strokeRect(w * 0.03, w * 0.03, w * 0.94, h - w * 0.06);
    const X = (a: number) => a * w;
    const Y = (a: number) => a * h;
    const forma = (cor: string, pts: number[][]) => {
      g.fillStyle = cor;
      g.beginPath();
      pts.forEach(([a, b], i) => (i ? g.lineTo(X(a), Y(b)) : g.moveTo(X(a), Y(b))));
      g.closePath();
      g.fill();
    };
    // pernas, tronco, pescoço e cabeça
    forma(calca, [[0.33, 0.58], [0.67, 0.58], [0.69, 0.97], [0.54, 0.97], [0.5, 0.68], [0.46, 0.97], [0.31, 0.97]]);
    forma(camisa, [[0.27, 0.27], [0.42, 0.235], [0.58, 0.235], [0.73, 0.27], [0.68, 0.6], [0.32, 0.6]]);
    forma(pele, [[0.44, 0.19], [0.56, 0.19], [0.57, 0.25], [0.43, 0.25]]);
    g.fillStyle = pele;
    g.beginPath();
    g.ellipse(X(0.5), Y(0.135), X(0.115), Y(0.072), 0, 0, 7);
    g.fill();
    g.fillStyle = '#16120f';
    if (bandido) {
      // gorro, máscara de pano e a arma apontada
      g.beginPath();
      g.ellipse(X(0.5), Y(0.112), X(0.125), Y(0.062), 0, PI, 0);
      g.fill();
      forma('#5a1414', [[0.39, 0.15], [0.61, 0.15], [0.57, 0.205], [0.43, 0.205]]);
      forma(camisa, [[0.27, 0.27], [0.36, 0.3], [0.5, 0.42], [0.44, 0.47], [0.24, 0.38]]);
      forma(camisa, [[0.73, 0.27], [0.64, 0.3], [0.54, 0.42], [0.58, 0.47], [0.76, 0.38]]);
      g.fillStyle = pele;
      g.beginPath();
      g.arc(X(0.5), Y(0.445), X(0.07), 0, 7);
      g.fill();
      forma('#0c0c0e', [[0.44, 0.375], [0.56, 0.375], [0.56, 0.43], [0.44, 0.43]]);
      g.fillStyle = '#54575e';
      g.beginPath();
      g.arc(X(0.5), Y(0.4), X(0.032), 0, 7);
      g.fill();
    } else {
      // cabelo, sorriso e sacola de pão (ou a mão acenando)
      g.beginPath();
      g.ellipse(X(0.5), Y(0.1), X(0.13), Y(0.05), 0, PI, 0);
      g.fill();
      if (n % 3 === 1) g.fillRect(X(0.375), Y(0.1), X(0.05), Y(0.13)), g.fillRect(X(0.575), Y(0.1), X(0.05), Y(0.13));
      g.strokeStyle = '#5a2414';
      g.lineWidth = w * 0.014;
      g.beginPath();
      g.arc(X(0.5), Y(0.145), X(0.045), 0.3, PI - 0.3);
      g.stroke();
      forma(pele, [[0.27, 0.28], [0.33, 0.3], [0.28, 0.56], [0.2, 0.56]]);
      if (n % 2) {
        forma(pele, [[0.73, 0.28], [0.67, 0.31], [0.79, 0.14], [0.87, 0.11], [0.86, 0.17]]);
      } else forma(pele, [[0.73, 0.28], [0.67, 0.3], [0.72, 0.56], [0.8, 0.56]]);
      forma('#c99a5a', [[0.14, 0.55], [0.32, 0.55], [0.31, 0.74], [0.15, 0.74]]);
      forma('#e6c48a', [[0.17, 0.5], [0.2, 0.5], [0.21, 0.56], [0.17, 0.56]]);
      forma('#e6c48a', [[0.24, 0.48], [0.28, 0.48], [0.28, 0.56], [0.24, 0.56]]);
    }
  };
}

export interface Painel {
  bandido: boolean;
  malha: THREE.Object3D;
  /** 0 deitado, 1 em pé. */
  k: number;
  quer: number;
}
export interface Cone {
  u: number;
  w: number;
  /** Derrubado: para que lado (rad), e quanto já caiu. */
  cai: number | null;
  k: number;
}

/** O desenho do Centro de Treinamento: cerca, pista de carro, obstáculos, estande de tiro e barra. */
export class Campo {
  readonly cena: Cenario;
  readonly y: number;
  readonly cones: Cone[] = [];
  readonly paineis: { bandido: Painel; morador: Painel }[] = [];
  private malhaDosCones: THREE.InstancedMesh;
  private luzes = lampada();
  private sujoCone = true;

  constructor(private w: Mundo) {
    const { ctx, city } = w;
    this.y = city.data.heightAt(CAMPO.x, CAMPO.z);
    const pos = new THREE.Vector3(CAMPO.x, this.y, CAMPO.z);
    this.cena = new Cenario(ctx.b.scene, ctx.ix, () => w.garage.driving?.position ?? ctx.player.position, pos, 190, 'campo da polícia');
    this.cerca();
    this.chao();
    this.pecas();
    for (const q of ALVOS) this.paineis.push({ bandido: this.painel(true, q), morador: this.painel(false, q) });

    // cones: a saia quadrada, o corpo laranja e a faixa branca
    for (const q of SLALOM) this.cones.push({ ...q, cai: null, k: 0 });
    for (const w of CORREDOR.ws) for (const l of [-1, 1]) this.cones.push({ u: CORREDOR.u + l * CORREDOR.meia, w, cai: null, k: 0 });
    for (const [a, b] of [[-1, 1], [1, 1], [-1, 0], [1, 0], [-1, -1], [0, -1], [1, -1]]) this.cones.push({ u: VAGA.u + a * VAGA.mu, w: VAGA.w + b * VAGA.mw, cai: null, k: 0 });
    for (const w of [-4, 8, 22]) this.cones.push({ u: -22, w, cai: null, k: 0 });
    const c = new Montagem(new THREE.Vector3());
    c.caixa(0.36, 0.035, 0.36, 0, 0, 0, '#d9481c');
    for (const [a, b, h0, h1, cor] of [[0.15, 0.105, 0.035, 0.28, '#f0641e'], [0.105, 0.075, 0.28, 0.45, '#f4f1e8'], [0.075, 0.03, 0.45, 0.72, '#f0641e']] as const) {
      for (let i = 0; i < 10; i++) {
        const [s, t] = [(i / 10) * PI * 2, ((i + 1) / 10) * PI * 2];
        c.pano([Math.sin(s) * a, h0, Math.cos(s) * a], [Math.sin(t) * a, h0, Math.cos(t) * a], [Math.sin(t) * b, h1, Math.cos(t) * b], [Math.sin(s) * b, h1, Math.cos(s) * b], cor, 1);
      }
    }
    const m = c.malha('cones');
    this.malhaDosCones = new THREE.InstancedMesh(m.geometry, m.material, this.cones.length);
    this.malhaDosCones.castShadow = true;
    this.malhaDosCones.frustumCulled = false;
    this.malhaDosCones.position.copy(pos);
    this.cena.poe(this.malhaDosCones);
    ctx.ix.onUpdate((dt) => this.update(dt));
  }
  em(u: number, h: number, w: number): THREE.Vector3 {
    return new THREE.Vector3(CAMPO.x + u, this.y + h, CAMPO.z + w);
  }
  private solido(w: number, h: number, d: number, u: number, v: number, y = 0): void {
    this.w.ctx.b.physics.addStaticBox([w, h, d], [CAMPO.x + u, this.y + y + h / 2, CAMPO.z + v]);
  }

  /** Alambrado em volta, com o portão no norte. */
  private cerca(): void {
    const { hu, hw } = CAMPO;
    const m = new Montagem(this.cena.centro);
    const H = 2.6;
    const lados: [number, number, number, number][] = [[-hu, -hw, -4, -hw], [4, -hw, hu, -hw], [hu, -hw, hu, hw], [hu, hw, -hu, hw], [-hu, hw, -hu, -hw]];
    const rede = new THREE.CanvasTexture(Object.assign(document.createElement('canvas'), { width: 64, height: 64 }));
    const g = (rede.image as HTMLCanvasElement).getContext('2d')!;
    g.strokeStyle = '#d2d6d8';
    g.lineWidth = 3.4;
    for (const a of [-64, 0, 64]) {
      g.beginPath();
      g.moveTo(a, 0);
      g.lineTo(a + 64, 64);
      g.moveTo(a + 64, 0);
      g.lineTo(a, 64);
      g.stroke();
    }
    rede.wrapS = rede.wrapT = THREE.RepeatWrapping;
    rede.anisotropy = 8;
    const [ps, uv, ns]: number[][] = [[], [], []];
    for (const [a, b, c, d] of lados) {
      const comp = Math.hypot(c - a, d - b);
      const n = Math.round(comp / 3.2);
      for (let i = 0; i <= n; i++) {
        const [u, w] = [a + ((c - a) * i) / n, b + ((d - b) * i) / n];
        m.haste([u, 0, w], [u, H + 0.1, w], 0.04, '#8f979b', 6);
      }
      for (const y of [0.12, H]) m.haste([a, y, b], [c, y, d], 0.028, '#8f979b', 5);
      // mureta de bloco embaixo
      m.caixa(Math.abs(c - a) || 0.16, 0.34, Math.abs(d - b) || 0.16, (a + c) / 2, 0, (b + d) / 2, '#b9b4a6');
      const k = comp / 0.32;
      for (const [x, y, z, s, t] of [[a, 0.3, b, 0, 0], [c, 0.3, d, k, 0], [c, H, d, k, 7], [a, 0.3, b, 0, 0], [c, H, d, k, 7], [a, H, b, 0, 7]]) (ps.push(x, y, z), uv.push(s, t), ns.push(0, 1, 0));
      this.solido(Math.abs(c - a) || 0.18, H, Math.abs(d - b) || 0.18, (a + c) / 2, (b + d) / 2);
    }
    this.cena.poe(m.malha('cerca'));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(ns, 3));
    const tela = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: rede, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    tela.name = 'alambrado';
    tela.position.copy(this.cena.centro);
    this.cena.poe(tela);
  }

  /** O asfalto da direção, a areia dos obstáculos, o barro do tiro e as linhas pintadas. */
  private chao(): void {
    const m = new Montagem(this.cena.centro);
    const faixa = (w: number, d: number, u: number, v: number, cor: string, y = 0.02, ry = 0) => m.caixa(w, 0.012, d, u, y, v, cor, ry);
    faixa(7.6, 12, 0, -26, '#b8b2a4', 0.012);
    faixa(25, 47.5, -22, 2.5, '#4d4f52');
    faixa(21, 50, 23, -0.5, '#c9a878', 0.014);
    faixa(17.5, 24.5, 1.5, 14, '#a8835a', 0.014);
    faixa(11, 9.5, 2, -10.5, '#b8b2a4', 0.014);
    // a beira do asfalto e o caminho pontilhado
    for (const u of [-34.2, -9.8]) faixa(0.12, 46.6, u, 2.5, '#e9e6da', 0.034);
    for (const w of [-20.9, 25.9]) faixa(24.4, 0.12, -22, w, '#e9e6da', 0.034);
    for (let w = -18; w < 24; w += 3) if (w < -14 || w > 18) faixa(0.14, 1.4, -22, w, '#e0b23a', 0.034);
    // largada e vaga
    for (let i = 0; i < 8; i++) faixa(0.45, 0.35, -31.1 + i * 0.45, -12.2 + (i % 2) * 0.35, '#f4f1e8', 0.034), faixa(0.45, 0.35, -31.1 + i * 0.45, -12.2 + ((i + 1) % 2) * 0.35, '#26282b', 0.034);
    for (const l of [-1, 1]) faixa(0.14, VAGA.mw * 2, VAGA.u + l * VAGA.mu, VAGA.w, '#ffcf3a', 0.034);
    faixa(VAGA.mu * 2, 0.14, VAGA.u, VAGA.w - VAGA.mw, '#ffcf3a', 0.034);
    // as marcas da abordagem: a do policial (azul) e a do suspeito (amarela)
    for (const [q, cor] of [[ABORDA.marca, '#2c63b8'], [ABORDA.suspeito, '#ffcf3a']] as const) for (let i = 0; i < 4; i++) faixa(1.3, 0.12, q.u + (i % 2 ? 0 : i ? 0.6 : -0.6), q.w + (i % 2 ? (i - 2) * 0.6 : 0), cor, 0.03, i % 2 ? 0 : PI / 2);
    // as raias da pista de obstáculos
    for (const u of [13.4, 18.6, 26.4, 31.6]) faixa(0.1, 48, u, -0.5, '#f4f1e8', 0.03);
    m.caixa(5.2, 0.012, 0.4, 16, 0.03, -21, '#f4f1e8').caixa(5.2, 0.012, 0.4, 29, 0.03, -21, '#f4f1e8');
    this.cena.poe(m.malha('chão do campo', false));
  }

  private pecas(): void {
    const c = this.cena.centro;
    const m = new Montagem(c);
    const luz = new Montagem(c);
    // o portal da entrada
    for (const u of [-4.3, 4.3]) {
      m.caixa(0.6, 4.4, 0.6, u, 0, -32, '#e6e3d8').caixa(0.64, 0.9, 0.64, u, 0, -32, '#1d2b4a');
      this.solido(0.6, 4.4, 0.6, u, -32);
    }
    m.caixa(9.2, 1.15, 0.34, 0, 4.1, -32, '#1d2b4a').caixa(9.4, 0.1, 0.5, 0, 5.25, -32, '#e6e3d8');
    for (const ry of [0, PI]) {
      const p = letreiro(8.6, 0.95, (g, w, h) => {
        g.fillStyle = '#1d2b4a';
        g.fillRect(0, 0, w, h);
        g.fillStyle = '#ffffff';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = `800 ${h * 0.46}px Arial`;
        g.fillText('CENTRO DE TREINAMENTO', w / 2, h * 0.34, w * 0.94);
        g.fillStyle = '#ffcf3a';
        g.font = `700 ${h * 0.3}px Arial`;
        g.fillText('POLÍCIA DO BAIRRO', w / 2, h * 0.77, w * 0.9);
      }, 90);
      p.position.copy(this.em(0, 4.68, -32 + (ry ? -0.18 : 0.18)));
      p.rotation.y = ry;
      this.cena.poe(p);
    }
    // três mastros com as bandeiras do curso (desenho inventado)
    for (const [i, cor] of ['#2f6fb3', '#f4f1e8', '#c9a227'].entries()) {
      const u = 7 + i * 1.5;
      m.haste([u, 0, -29.3], [u, 6.4, -29.3], 0.045, '#d5d8da', 7).bola(0.08, u, 6.45, -29.3, '#c9a227');
      m.pano([u, 6.3, -29.3], [u, 5.4, -29.3], [u + 0.7, 5.3, -29.15], [u + 0.7, 6.22, -29.15], cor).pano([u + 0.7, 6.22, -29.15], [u + 0.7, 5.3, -29.15], [u + 1.3, 5.42, -29.35], [u + 1.3, 6.3, -29.35], cor);
    }
    m.caixa(5, 0.22, 1, 8.6, 0, -29.3, '#d8d4c6');
    // a sala de instrução: telhado de telha, porta, janelas e o banco na sombra
    const [su, sw] = [-20, -26.6];
    m.caixa(9, 2.9, 4, su, 0, sw, '#eceadf').caixa(9.06, 0.8, 4.06, su, 0, sw, '#1d2b4a').caixa(10, 0.14, 5.6, su, 2.9, sw + 0.6, '#9a4a2c');
    m.caixa(10, 0.5, 0.12, su, 2.72, sw + 3.36, '#7d3a22');
    for (const u of [-4.7, 4.7]) m.haste([su + u, 0, sw + 3.2], [su + u, 2.9, sw + 3.2], 0.06, '#8f979b', 8);
    m.caixa(0.95, 2.1, 0.06, su + 2.6, 0, sw + 2.02, '#3a5a86').bola(0.04, su + 2.25, 1.02, sw + 2.08, '#d8dade');
    for (const u of [-2.8, 0]) m.caixa(1.6, 1, 0.05, su + u, 1.15, sw + 2.02, '#f4f1e8').caixa(1.44, 0.84, 0.05, su + u, 1.23, sw + 2.03, '#6f93a8').caixa(0.05, 0.84, 0.06, su + u, 1.23, sw + 2.04, '#f4f1e8');
    m.caixa(3.4, 0.06, 0.4, su - 1.4, 0.43, sw + 2.5, '#a3794a').caixa(0.08, 0.43, 0.34, su - 2.9, 0, sw + 2.5, '#6b6f74').caixa(0.08, 0.43, 0.34, su + 0.1, 0, sw + 2.5, '#6b6f74');
    this.solido(9, 2.9, 4, su, sw);
    // quadro de avisos
    const aviso = letreiro(1.5, 1, (g, w, h) => {
      g.fillStyle = '#1f5a3a';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#f4f1e8';
      g.font = `700 ${h * 0.13}px Arial`;
      g.fillText('CURSO DE SOLDADO', w * 0.07, h * 0.19, w * 0.86);
      g.font = `${h * 0.105}px Arial`;
      ['1. Obstáculos', '2. Tiro', '3. Abordagem', '4. Direção'].forEach((t, i) => g.fillText(t, w * 0.09, h * (0.37 + i * 0.16)));
    }, 150);
    aviso.position.copy(this.em(su + 4.1, 1.55, sw + 2.03));
    aviso.scale.setScalar(0.72);
    this.cena.poe(aviso);

    // a barra fixa: duas alturas
    for (const [i, h] of [BARRA.alto, BARRA.alto - 0.35].entries()) {
      const u = BARRA.u + i * 2;
      for (const l of [-0.85, 0.85]) m.haste([u + l, 0, BARRA.w], [u + l, h + 0.05, BARRA.w], 0.05, '#2c63b8', 8);
      m.haste([u - 0.85, h, BARRA.w], [u + 0.85, h, BARRA.w], 0.02, '#c9ccd0', 8);
      for (const l of [-0.85, 0.85]) this.solido(0.12, 2.3, 0.12, u + l, BARRA.w);
    }
    m.caixa(4.6, 0.05, 2, BARRA.u + 1, 0.01, BARRA.w + 0.1, '#c9a878');

    // obstáculos: as três muretas, os postes e a ponte estreita
    for (const q of MURETAS) {
      m.caixa(5, MURETA, 0.3, q.u, 0, q.w, '#c9c4b6').caixa(5.04, 0.1, 0.36, q.u, MURETA - 0.06, q.w, '#c8501e');
      this.solido(5, MURETA, 0.34, q.u, q.w);
    }
    for (const [i, q] of POSTES.entries()) {
      for (let k = 0; k < 6; k++) m.haste([q.u, k * 0.35, q.w], [q.u, (k + 1) * 0.35, q.w], 0.05, (k + i) % 2 ? '#f4f1e8' : '#c62828', 8);
      this.solido(0.14, 2.1, 0.14, q.u, q.w);
    }
    const { u, w0, w1 } = PONTE;
    m.caixa(0.5, 0.14, w0 - w1, u, ALTO_DA_PONTE - 0.14, (w0 + w1) / 2, '#b08552');
    for (let w = w1 + 0.6; w < w0; w += 2.6) m.caixa(0.4, ALTO_DA_PONTE - 0.14, 0.16, u, 0, w, '#7d5a34');
    this.solido(0.5, ALTO_DA_PONTE, w0 - w1, u, (w0 + w1) / 2);
    for (const [w, h] of [[w0 + 0.3, 0.3], [w1 - 0.3, 0.3]]) {
      m.caixa(1.1, h, 0.6, u, 0, w, '#8a6a44');
      this.solido(1.1, h, 0.6, u, w);
    }
    // pneus deitados nas beiradas da pista
    for (let i = 0; i < 12; i++) {
      const [pu, pw] = [12.6 + (i % 2) * 20, -18 + Math.floor(i / 2) * 7.6];
      for (const [y, cor] of [[0, '#1d1e20'], [0.2, i % 4 < 2 ? '#f4f1e8' : '#c62828'], [0.4, '#1d1e20']] as const) {
        m.haste([pu, y, pw], [pu, y + 0.19, pw], 0.31, cor, 12).haste([pu, y + 0.19, pw], [pu, y + 0.195, pw], 0.17, '#0c0c0d', 10);
      }
      this.solido(0.5, 0.6, 0.5, pu, pw);
    }

    // o estande: balcão, cobertura, divisórias e o barranco que segura os tiros
    const T = TIRO;
    m.caixa(9, 0.08, 0.6, T.u, 0.95, T.w + 0.95, '#a3794a').caixa(9, 0.95, 0.08, T.u, 0, T.w + 1.15, '#6b7a5a');
    this.solido(9, 1, 0.5, T.u, T.w + 0.98);
    m.caixa(11, 0.1, 4, T.u, 2.95, T.w, '#7c868c');
    for (const a of [-5.2, 5.2]) for (const b of [-1.8, 1.8]) {
      m.haste([T.u + a, 0, T.w + b], [T.u + a, 2.95, T.w + b], 0.07, '#4a5a6a', 8);
      this.solido(0.14, 2.9, 0.14, T.u + a, T.w + b);
    }
    for (const a of [-3, 3]) m.caixa(0.06, 1.5, 0.9, T.u + a, 0.95, T.w + 0.95, '#c9a878');
    for (let i = 0; i < 4; i++) m.caixa(0.2, 0.09, 0.13, T.u - 4 + i * 0.3, 1.03, T.w + 0.95, ['#5a6a3a', '#8a6a3a'][i % 2], i * 0.5);
    for (let k = 0; k < 4; k++) m.caixa(18 - k * 1.2, 0.75, 2.8 - k * 0.62, T.u, k * 0.72, 25.2, ['#8a6a44', '#947249', '#8f6e47', '#9b7a50'][k]);
    this.solido(18, 2.9, 2.6, T.u, 25.2);
    for (const q of ALVOS) m.caixa(1, 0.3, 0.14, q.u, 0, q.w - 0.16, '#5a5f66').caixa(1.02, 0.06, 0.4, q.u, 0, q.w, '#3a3e44');

    // refletores
    for (const [a, b] of [[-37, -30], [37, -30], [-37, 30], [37, 30], [11.3, 1]]) {
      m.haste([a, 0, b], [a, 7, b], 0.09, '#8f979b', 8).caixa(1.5, 0.1, 0.1, a, 7, b, '#8f979b');
      for (const l of [-0.45, 0.45]) m.caixa(0.5, 0.36, 0.2, a + l, 7.05, b, '#3a3e44'), luz.caixa(0.42, 0.28, 0.05, a + l, 7.09, b + (b > 0 ? -0.12 : 0.12), '#fff6dc');
      this.solido(0.2, 7, 0.2, a, b);
    }
    this.cena.poe(m.malha('centro de treinamento'));
    const l = luz.malha('refletores', false);
    l.material = this.luzes;
    this.cena.poe(l);
  }

  private painel(bandido: boolean, q: { u: number; w: number }): Painel {
    const g = new THREE.Group();
    const f = letreiro(0.82, 1.72, figura(bandido, ALVOS.indexOf(q)), 150);
    f.position.set(0, 0.92, -0.03);
    f.rotation.y = PI;
    const atras = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.74, 0.04), new THREE.MeshLambertMaterial({ color: '#8a6a44' }));
    atras.position.y = 0.92;
    atras.castShadow = true;
    g.add(f, atras);
    g.position.copy(this.em(q.u, 0.04, q.w));
    g.visible = false;
    this.cena.raiz.add(g);
    return { bandido, malha: g, k: 0, quer: 0 };
  }

  /** Todos os cones de pé. */
  arruma(): void {
    for (const c of this.cones) (c.cai = null), (c.k = 0);
    this.sujoCone = true;
  }
  derruba(c: Cone, rumo: number): void {
    c.cai = rumo;
    this.sujoCone = true;
  }

  private update(dt: number): void {
    if (!this.cena.raiz.visible) return;
    const noite = this.w.ctx.clock.hour < 6 || this.w.ctx.clock.hour >= 18;
    this.luzes.color.setScalar(noite ? 1 : 0.55);
    for (const { bandido, morador } of this.paineis) for (const p of [bandido, morador]) {
      p.k += (p.quer - p.k) * Math.min(1, dt * 13);
      if (Math.abs(p.k - p.quer) < 0.01) p.k = p.quer;
      p.malha.visible = p.k > 0.02;
      p.malha.rotation.x = (1 - p.k) * 1.5;
    }
    if (!this.sujoCone) return;
    this.sujoCone = false;
    this.cones.forEach((c, i) => {
      if (c.cai !== null && c.k < 1) (c.k = Math.min(1, c.k + dt * 4)), (this.sujoCone = true);
      E.set(c.k * 1.42, c.cai ?? 0, 0, 'YXZ');
      const a = c.cai ?? 0;
      P.set(c.u + Math.sin(a) * c.k * 0.5, 0.03 + c.k * 0.1, c.w + Math.cos(a) * c.k * 0.5);
      this.malhaDosCones.setMatrixAt(i, M.compose(P, Q.setFromEuler(E), UM));
    });
    this.malhaDosCones.instanceMatrix.needsUpdate = true;
  }
}
