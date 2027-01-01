import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { dados, inteiro, type Dados } from '../../core/Salvo';
import type { LoopSound } from '../../core/Audio';
import { cara } from '../../crime/faccao/Bonde';
import { itemName } from '../../economy/Items';
import { brl } from '../../economy/Wallet';
import { DE_FORA } from '../../escola/historia/Cena';
import { Cenario, danca, lampada, letreiro, mesa, varal } from '../../lazer/pecas';
import type { MapServico } from '../../ui/BigMap';
import type { Anotacao } from '../../ui/Caderno';
import type { Opcao } from '../../ui/Escolha';
import type { CityData } from '../../world/city/CityData';
import type { Lampada } from '../../world/city/luz';
import { freguesLook, Pessoa } from '../../world/comercio/gente';
import { conversa, ocupado, sorteia } from '../../world/comercio/util';
import { Montagem } from '../../world/servicos/Montagem';
import type { Danca, FimDaDanca } from '../Danca';
import { passo, type PassoDeDanca } from '../Danca';
import { noiteDe, type Mundo } from '../mundo';

const PI = Math.PI;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** O meio da Quadra das Palmeiras. A rua fica do lado −z; o paredão, no fundo. */
const MEIO = { x: -100.5, z: 457.6 };
const ABRE = 21;
const FECHA = 28;
const NEON = ['#ff3f8e', '#3fd0ff', '#ffd23a', '#8f5bff', '#4fe08a'];
/** Prêmio da batalha de passinho, conforme quantas já ganhou. */
const PREMIO = [5000, 7000, 10000];
type Modo = 'boa' | 'passinho' | 'batalha';

DE_FORA.push(
  { id: 'moringa', nome: 'DJ Moringa', jeito: 'rapaz', turma: 0, look: { skin: '#5a3722', hair: '#15110e', corpo: 'forte', rosto: 4 }, roupa: { shirt: '#1b1b1e', stripe: '#3fd0ff', estampa: 'faixa', shorts: '#2b3038', calca: true, tenis: true, cap: '#ffd23a', chapeu: 'tras' } },
  { id: 'kelsinho', nome: 'Kelsinho do Passinho', jeito: 'rapaz', turma: 0, look: { skin: '#8a5a3b', hair: '#e8c05a', corpo: 'magro', rosto: 2 }, roupa: { shirt: '#ff5fa2', stripe: '#f4f1e8', estampa: 'listras', numero: '8', shorts: '#f2f2ee', pano: 'tactel', tenis: true, cap: null } },
);

/** Os dois refletores da quadra, em postes dos lados. */
export function luzesDoBaile(data: CityData): Lampada[] {
  return [[-9, -3], [0, 0], [9, -3]].map(([x, z]) => ({ x: MEIO.x + x, z: MEIO.z + z, r: 17, k: 0.95, cor: [1, 0.86, 0.72] as [number, number, number], y: data.heightAt(MEIO.x + x, MEIO.z + z) + 4 }));
}

/** O baile funk do sábado: o paredão que pisca na batida, o DJ, as barraquinhas e a roda de dança. */
export class Baile {
  readonly noMapa: MapServico;
  readonly som: LoopSound;
  /** Batalhas ganhas, recorde e a última noite em que o bairro te viu dançar bem. */
  ganhas = 0;
  recorde = 0;
  private foi = { passinho: -1, batalha: -1 };
  private viu = false;
  private cena: Cenario;
  private t: Montagem;
  private festa = new THREE.Group();
  private cones!: THREE.InstancedMesh;
  private luzinhas!: THREE.InstancedMesh;
  private fachos: THREE.Mesh[] = [];
  private corpos: RAPIER.Collider[] = [];
  private humor = 0;
  private relogio = 0;
  private batalha = false;
  private acesa = -1;

  constructor(private w: Mundo, private danca: Danca) {
    const { ctx, city } = w;
    this.t = new Montagem(V(MEIO.x, city.data.pisoEm(MEIO.x, MEIO.z), MEIO.z));
    this.cena = new Cenario(ctx.b.scene, ctx.ix, () => w.garage.driving?.position ?? ctx.player.position, this.t.pos, 170, 'baile');
    this.som = ctx.audio.loop('funk', this.em(0, 2, 5), 0.55, 85);
    this.arruma();
    this.luzes();
    this.gente();
    this.noMapa = { x: MEIO.x, z: MEIO.z, nome: 'Baile do Treme-Terra', cor: '#ff3f8e', aberto: () => this.aberto, hora: () => 'Sábado, das 21h às 4h' };
    ctx.ix.onUpdate((dt) => this.emVolta(dt));
  }
  private em(x: number, h: number, z: number): THREE.Vector3 {
    return V(MEIO.x + x, this.w.city.data.pisoEm(MEIO.x + x, MEIO.z + z) + h, MEIO.z + z);
  }
  private alto(x: number, z: number): number {
    return this.em(x, 0, z).y - this.t.pos.y;
  }
  get aberto(): boolean {
    const n = noiteDe(this.w.ctx.clock);
    return n.h >= ABRE && n.h < FECHA && n.semana === 6;
  }
  /** Está no meio do baile: arma não sai da cintura. */
  get dentro(): boolean {
    const p = this.w.ctx.player.position;
    return this.aberto && Math.abs(p.x - MEIO.x) < 17 && Math.abs(p.z - MEIO.z) < 12;
  }

  // ------------------------------------------------------------------ o lugar

  private bloco(w: number, h: number, d: number, x: number, z: number): void {
    const p = this.em(x, h / 2, z);
    this.corpos.push(this.w.ctx.b.physics.addStaticBox([w, h, d], [p.x, p.y, p.z]));
  }

  private arruma(): void {
    const { t, festa } = this;
    const m = new Montagem(t.pos);
    const luz = new Montagem(t.pos);
    const C = (x: number, z: number) => this.alto(x, z);
    const y = C(0, 6.2);

    // ---- o paredão: cinco colunas de caixas, com cornetas em cima
    const Z = 6.5;
    for (let c = 0; c < 5; c++) {
      const x = -4.6 + c * 2.3;
      for (let l = 0; l < 3; l++) {
        m.caixa(2.22, 1.22, 1.15, x, y + 0.14 + l * 1.26, Z, l % 2 ? '#17181c' : '#1f2026');
        // cantoneiras de metal e a borda pintada
        for (const a of [-1.06, 1.06]) for (const b of [0.06, 1.08]) m.caixa(0.1, 0.1, 0.05, x + a, y + 0.14 + l * 1.26 + b, Z - 0.58, '#aeb3ba');
        m.caixa(2.0, 0.03, 0.03, x, y + 0.2 + l * 1.26, Z - 0.585, NEON[(c + l) % 5]);
      }
      // cornetas
      for (const a of [-0.55, 0.55]) {
        const h = y + 4.28;
        m.caixa(0.86, 0.5, 0.8, x + a, y + 3.94, Z, '#2a2c33');
        m.haste([x + a, h - 0.08, Z - 0.2], [x + a, h - 0.08, Z - 0.44], 0.15, '#c9ccd0', 10).haste([x + a, h - 0.08, Z - 0.44], [x + a, h - 0.08, Z - 0.47], 0.2, '#e2e5ea', 12);
      }
    }
    m.caixa(12, 0.14, 1.5, 0, y, Z, '#4a3524');
    for (const x of [-5.9, 5.9]) m.haste([x, y, Z], [x, y + 6.6, Z], 0.07, '#8f959c', 8);
    for (const h of [5.05, 6.6]) m.haste([-5.9, y + h, Z], [5.9, y + h, Z], 0.05, '#8f959c', 8);
    for (let i = 0; i < 12; i++) m.haste([-5.9 + i, y + (i % 2 ? 6.6 : 5.05), Z], [-4.9 + i, y + (i % 2 ? 5.05 : 6.6), Z], 0.025, '#8f959c', 4);
    this.bloco(12, 4.6, 1.4, 0, Z);
    const nome = letreiro(8.4, 1.3, (g, w, h) => {
      g.fillStyle = '#121216';
      g.fillRect(0, 0, w, h);
      // rachaduras saindo das letras, como se o som quebrasse o chão
      for (let i = 0; i < 34; i++) {
        g.strokeStyle = NEON[i % 5];
        g.globalAlpha = 0.6;
        g.lineWidth = 2.5;
        g.beginPath();
        let [a, b] = [w * (0.05 + (i / 34) * 0.9), h * 0.5];
        g.moveTo(a, b);
        for (let k = 0; k < 4; k++) (a += ((i * 37 + k * 53) % 44) - 22), (b += (i % 2 ? 1 : -1) * h * 0.15), g.lineTo(a, b);
        g.stroke();
      }
      g.globalAlpha = 1;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `italic 900 ${h * 0.74}px Impact, "Arial Black", sans-serif`;
      g.lineWidth = h * 0.11;
      g.strokeStyle = '#7a1446';
      g.strokeText('TREME-TERRA', w / 2, h * 0.54, w * 0.94);
      const q = g.createLinearGradient(0, h * 0.15, 0, h * 0.9);
      q.addColorStop(0, '#fff3c0');
      q.addColorStop(0.5, '#ffd23a');
      q.addColorStop(1, '#ff3f8e');
      g.fillStyle = q;
      g.fillText('TREME-TERRA', w / 2, h * 0.54, w * 0.94);
    }, 80);
    nome.position.copy(t.em(0, y + 5.82, Z - 0.1));
    nome.rotation.y = PI;
    festa.add(nome);

    // ---- a mesa do DJ: tablado de pallets, toca-discos, caixa de discos e o ventilador
    const D = 4.35;
    const yd = C(0, D);
    for (let i = 0; i < 8; i++) m.caixa(0.44, 0.06, 1.9, -1.58 + i * 0.45, yd + 0.38, D + 0.1, i % 2 ? '#a3794a' : '#b58a55');
    for (const x of [-1.6, 0, 1.6]) m.caixa(0.12, 0.38, 1.8, x, yd, D + 0.1, '#6f5030');
    const T = yd + 0.44;
    m.caixa(2.6, 0.06, 0.7, 0, T + 0.86, D - 0.45, '#23252b').caixa(2.6, 0.84, 0.05, 0, T, D - 0.78, '#16171b');
    for (const x of [-1.22, 1.22]) m.caixa(0.08, 0.86, 0.6, x, T, D - 0.45, '#3a3d44');
    for (const x of [-0.82, 0.82]) {
      m.caixa(0.5, 0.09, 0.42, x, T + 0.92, D - 0.45, '#c9ccd0');
      m.haste([x - 0.04, T + 1.01, D - 0.45], [x - 0.04, T + 1.025, D - 0.45], 0.17, '#101013', 20).haste([x - 0.04, T + 1.025, D - 0.45], [x - 0.04, T + 1.03, D - 0.45], 0.055, x < 0 ? '#ff3f8e' : '#3fd0ff', 12);
      m.haste([x + 0.19, T + 1.05, D - 0.6], [x + 0.06, T + 1.045, D - 0.4], 0.008, '#e8eaee', 4);
    }
    m.caixa(0.42, 0.1, 0.36, 0, T + 0.92, D - 0.45, '#2c2e35');
    for (let i = 0; i < 4; i++) m.caixa(0.03, 0.03, 0.05, -0.14 + i * 0.09, T + 1.02, D - 0.4 - (i % 2) * 0.08, NEON[i]);
    m.caixa(0.5, 0.34, 0.4, 1.5, T, D + 0.5, '#8a5a30');
    for (let i = 0; i < 9; i++) m.caixa(0.035, 0.34, 0.34, 1.32 + i * 0.045, T + 0.05, D + 0.5, ['#c62828', '#f4f1e8', '#2c63b8', '#1f8f5a', '#e0ab2c'][i % 5]);
    m.haste([-1.55, T, D + 0.5], [-1.55, T + 1.1, D + 0.5], 0.025, '#c9ccd0').haste([-1.55, T + 1.2, D + 0.42], [-1.55, T + 1.2, D + 0.5], 0.24, '#8fb8d0', 14);
    this.bloco(3.7, 1.3, 1.9, 0, D + 0.05);
    const frente = letreiro(2.5, 0.7, (g, w, h) => {
      g.fillStyle = '#16171b';
      g.fillRect(0, 0, w, h);
      // a moringa com fones de ouvido
      g.fillStyle = '#c9743a';
      g.beginPath();
      g.ellipse(h * 0.62, h * 0.62, h * 0.24, h * 0.27, 0, 0, 7);
      g.fill();
      g.fillRect(h * 0.55, h * 0.18, h * 0.14, h * 0.24);
      g.strokeStyle = '#3fd0ff';
      g.lineWidth = h * 0.06;
      g.beginPath();
      g.arc(h * 0.62, h * 0.5, h * 0.34, PI * 1.02, PI * 1.98);
      g.stroke();
      g.fillStyle = '#3fd0ff';
      for (const q of [-1, 1]) g.fillRect(h * 0.62 + q * h * 0.34 - h * 0.07, h * 0.46, h * 0.14, h * 0.26);
      g.fillStyle = '#ffd23a';
      g.font = `900 ${h * 0.52}px "Arial Black", Arial`;
      g.textBaseline = 'middle';
      g.fillText('DJ MORINGA', h * 1.15, h * 0.54, w - h * 1.35);
    }, 150);
    frente.position.copy(t.em(0, T + 0.46, D - 0.815));
    frente.rotation.y = PI;
    festa.add(frente);

    // ---- três barraquinhas: espetinho, geladinho e batida de fruta
    for (const [i, b] of BARRACAS.entries()) {
      const [x, z] = b.em;
      const yb = C(x, z);
      const s = x < 0 ? 1 : -1;
      m.caixa(0.7, 0.95, 2.5, x + s * 0.9, yb, z, b.cor).caixa(0.8, 0.05, 2.6, x + s * 0.9, yb + 0.95, z, '#f4f1e8');
      for (const a of [-1.3, 1.3]) for (const e of [-0.9, 1.1]) m.haste([x + s * e, yb, z + a], [x + s * e, yb + (e > 0 ? 2.25 : 2.6), z + a], 0.03, '#b9bdc4');
      for (let k = 0; k < 6; k++) {
        const [a0, a1] = [-1.4 + (k * 2.8) / 6, -1.4 + ((k + 1) * 2.8) / 6];
        m.pano([x - s * 1, yb + 2.66, z + a0], [x - s * 1, yb + 2.66, z + a1], [x + s * 1.4, yb + 2.24, z + a1], [x + s * 1.4, yb + 2.24, z + a0], k % 2 ? b.cor : '#f4f1e8');
      }
      this.bloco(0.8, 1, 2.6, x + s * 0.9, z);
      const q = letreiro(2.3, 0.42, (g, w, h) => {
        g.fillStyle = b.cor;
        g.fillRect(0, 0, w, h);
        g.fillStyle = '#fff6dc';
        g.font = `900 ${h * 0.68}px "Arial Black", Arial`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(b.nome.toUpperCase(), w / 2, h * 0.56, w * 0.94);
      }, 130);
      q.position.copy(t.em(x + s * 1.42, yb + 2.02, z));
      q.rotation.y = (s * PI) / 2;
      festa.add(q);
      if (i === 0) {
        // a grelha com brasa e os espetos
        m.caixa(0.5, 0.16, 1.2, x + s * 0.9, yb + 1, z - 0.5, '#3a3d44');
        luz.caixa(0.42, 0.03, 1.1, x + s * 0.9, yb + 1.13, z - 0.5, '#ff6a1e');
        for (let k = 0; k < 7; k++) m.haste([x + s * 1.2, yb + 1.21, z - 1 + k * 0.16], [x + s * 0.62, yb + 1.21, z - 1 + k * 0.16], 0.008, '#d8c090', 3).caixa(0.3, 0.045, 0.06, x + s * 0.88, yb + 1.19, z - 1 + k * 0.16, k % 3 ? '#8a4a24' : '#b0662e');
      } else if (i === 1) {
        // caixa de isopor com os geladinhos coloridos em cima do gelo
        m.caixa(0.5, 0.34, 1, x + s * 0.9, yb + 1, z - 0.4, '#f2f5f7').caixa(0.42, 0.02, 0.92, x + s * 0.9, yb + 1.335, z - 0.4, '#cfe8f2');
        for (let k = 0; k < 14; k++) m.haste([x + s * (0.75 + (k % 2) * 0.24), yb + 1.38, z - 0.8 + (k >> 1) * 0.13], [x + s * (0.9 + (k % 2) * 0.16), yb + 1.4, z - 0.77 + (k >> 1) * 0.13], 0.026, ['#ff5fa2', '#ffd23a', '#7fd060', '#a060e0', '#ff8a3a'][k % 5], 5);
      } else {
        // as jarras de fruta e o liquidificador
        for (let k = 0; k < 4; k++) {
          const cor = ['#ffb03a', '#e0345a', '#8fd060', '#f7e9c0'][k];
          m.haste([x + s * 0.9, yb + 1, z - 0.95 + k * 0.34], [x + s * 0.9, yb + 1.3, z - 0.95 + k * 0.34], 0.1, cor, 12).haste([x + s * 0.9, yb + 1.3, z - 0.95 + k * 0.34], [x + s * 0.9, yb + 1.33, z - 0.95 + k * 0.34], 0.11, '#f4f1e8', 12);
        }
        m.caixa(0.2, 0.16, 0.2, x + s * 0.9, yb + 1, z + 0.6, '#d8dade').haste([x + s * 0.9, yb + 1.16, z + 0.6], [x + s * 0.9, yb + 1.44, z + 0.6], 0.08, '#ffb03a', 10);
      }
    }
    for (const [x, z, cor] of [[-6.2, -5.1, '#ffd23a'], [6.4, -5.2, '#e0443a']] as const) mesa(m, x, z, cor, C(x, z));

    // ---- varais de lâmpadas cruzando a quadra e a faixa da entrada
    const cores = ['#ff8ac0', '#8fe0ff', '#ffe08a', '#b99aff', '#9af0b8'];
    for (const x of [-10, -3.5, 3.5, 10]) {
      const [a, b] = [C(x, -7), C(x, 7)];
      m.haste([x, a, -7.6], [x, a + 4.6, -7.6], 0.05, '#6a5036');
      if (Math.abs(x) > 6) m.haste([x, b, 7.2], [x, b + 4.6, 7.2], 0.05, '#6a5036');
      varal(m, luz, [x, a + 4.55, -7.6], [x * 0.92, Math.abs(x) > 6 ? b + 4.55 : y + 5.05, 7.0], 13, cores, 0.7);
    }
    festa.add(m.malha('baile'));
    const acesas = luz.malha('luzes do baile', false);
    (acesas.material as THREE.Material).dispose();
    acesas.material = lampada();
    festa.add(acesas);
  }

  /** O que se mexe na batida: os cones das caixas, a parede de luzinhas e os fachos coloridos. */
  private luzes(): void {
    const { festa, t } = this;
    const y = this.alto(0, 6.2);
    // um alto-falante: o anel, o cone e a bolinha do meio
    const perfil = [[0.5, 0], [0.5, 0.07], [0.43, 0.085], [0.38, 0.03], [0.16, -0.12], [0.14, -0.04], [0.001, 0.0]].map(([r, h]) => new THREE.Vector2(r, h));
    const g = new THREE.LatheGeometry(perfil, 20).rotateX(-PI / 2);
    const cor: number[] = [];
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const r = Math.hypot(p.getX(i), p.getY(i));
      const c = new THREE.Color(r > 0.4 ? '#ffffff' : r > 0.15 ? '#26272d' : '#54585f');
      cor.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
    this.cones = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: '#1a1a20' }), 30);
    for (let i = 0; i < 30; i++) this.cones.setColorAt(i, new THREE.Color(NEON[((i % 10 >> 1) + Math.floor(i / 10)) % 5]));
    this.cones.position.copy(t.em(0, y, 5.9));
    // a tela de luzinhas em cima da mesa do DJ: sobe e desce com o som
    this.luzinhas = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.1, 0.03), new THREE.MeshBasicMaterial(), 16 * 5);
    const o = new THREE.Object3D();
    for (let c = 0; c < 16; c++) for (let l = 0; l < 5; l++) {
      o.position.set(-4.6 + c * 0.613, l * 0.145, 0);
      o.updateMatrix();
      this.luzinhas.setMatrixAt(c * 5 + l, o.matrix);
      this.luzinhas.setColorAt(c * 5 + l, new THREE.Color('#111'));
    }
    this.luzinhas.position.copy(t.em(0, y + 4.46, 6.0));
    festa.add(this.cones, this.luzinhas);
    // os fachos: cones de luz que varrem a quadra
    const facho = new THREE.ConeGeometry(1.15, 9, 18, 1, true).translate(0, -4.5, 0);
    const alfa = document.createElement('canvas');
    [alfa.width, alfa.height] = [4, 64];
    const k = alfa.getContext('2d')!;
    const d = k.createLinearGradient(0, 0, 0, 64);
    d.addColorStop(0, '#8a8a8a');
    d.addColorStop(0.45, '#2c2c2c');
    d.addColorStop(1, '#000');
    k.fillStyle = d;
    k.fillRect(0, 0, 4, 64);
    const mapa = new THREE.CanvasTexture(alfa);
    [-5.2, -1.9, 1.9, 5.2].forEach((x, i) => {
      const f = new THREE.Mesh(facho, new THREE.MeshBasicMaterial({ color: NEON[i], map: mapa, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      f.position.copy(t.em(x, y + 6.5, 6.3));
      f.renderOrder = 5;
      this.fachos.push(f);
      festa.add(f);
    });
    festa.traverse((q) => (q.userData.sempre = true));
    this.cena.poe(festa);
    for (const f of this.fachos) f.receiveShadow = false;
    this.pulsa(0);
  }

  private pulsa(b: number): void {
    const o = new THREE.Object3D();
    const forte = Math.exp(-(b % 1) * 5);
    for (let i = 0; i < 30; i++) {
      const [c, l] = [i % 10, Math.floor(i / 10)];
      o.position.set(-5.15 + (c >> 1) * 2.3 + (c % 2) * 1.1, 0.75 + l * 1.26, 0);
      const k = 1 + 0.07 * (l === 1 ? Math.exp(-((b + 0.5) % 1) * 5) : forte);
      o.scale.set(k, k, 1 + (k - 1) * 9);
      o.updateMatrix();
      this.cones.setMatrixAt(i, o.matrix);
    }
    this.cones.instanceMatrix.needsUpdate = true;
    // (as luzinhas só mudam doze vezes por segundo)
    const quadro = Math.floor(b * 6);
    if (quadro !== this.acesa) {
      this.acesa = quadro;
      const q = new THREE.Color();
      for (let c = 0; c < 16; c++) {
        const alto = 5 * Math.min(1, (0.25 + 0.75 * forte) * (0.45 + 0.55 * Math.abs(Math.sin(c * 1.7 + quadro * 0.9))) + this.humor * 0.3);
        for (let l = 0; l < 5; l++) this.luzinhas.setColorAt(c * 5 + l, q.set(l < alto ? (l > 3 ? '#ff3050' : l > 2 ? '#ffc030' : NEON[(Math.floor(b / 8) + (c >> 2)) % 5]) : '#15161a'));
      }
      this.luzinhas.instanceColor!.needsUpdate = true;
    }
    this.fachos.forEach((f, i) => {
      f.rotation.set(0.95 + Math.sin(b * 0.4 + i) * 0.22, 0, Math.sin(b * 0.55 + i * 1.7) * 0.55);
      (f.material as THREE.MeshBasicMaterial).opacity = 0.24 + 0.3 * forte;
      f.updateMatrix();
    });
  }

  // ------------------------------------------------------------------ o povo

  private gente(): void {
    const { ctx } = this.w;
    const loja = { open: true };
    const tem = () => this.aberto && this.cena.distancia < 130;
    const JE = ['moça', 'rapaz', 'moça', 'rapaz', 'rapaz', 'moça'] as const;
    // a turma dançando, com a roda vazia no meio
    const onde: [number, number][] = [[-3.4, 1.6], [3.3, 1.9], [-4.6, -0.6], [4.5, -0.4], [-3.2, -2.6], [3.5, -2.9], [0.4, -4], [-1.8, -4.4], [-6.3, 2.6], [6.4, 2.9], [-6.6, 0.4], [6.7, 0.2], [2.2, -5], [-5, -3.9], [5.4, -3.4], [-7.6, -1.8], [7.7, -1.9], [-2.6, 3], [2.7, 3.2]];
    onde.slice(0, this.w.celular ? 11 : 19).forEach(([x, z], i) => {
      const yaw = Math.atan2(-x, (i % 3 ? 4.3 : -1) - z);
      const p = new Pessoa(ctx, loja, { look: () => freguesLook({ nome: `Turma do baile ${i}`, jeito: JE[i % 6] }), pos: this.em(x, 0, z), yaw, jeito: 'olha', quando: tem });
      const j = (i * 1.37) % 3;
      p.manda = (m) => {
        danca(m, this.emDanca, j);
        // de vez em quando alguém solta um passo; quem ganha a torcida vê todo mundo pular
        const b = Math.floor(this.relogio / 8 + i * 0.37);
        const k = (this.relogio / 8 + i * 0.37) % 1;
        if (this.humor > 0) passo(m, 'c', ((this.relogio * 1 + i * 0.3) % 1));
        else if ((b + i) % 3 === 0 && k < 0.5) passo(m, (['b', 'e', 'd', 'c'] as PassoDeDanca[])[(b + i) % 4], (k * 8) % 1);
      };
    });
    // o DJ: uma mão no disco, a outra no fone
    const D = this.em(0, 0.44, 4.35 + 0.15);
    const dj = new Pessoa(ctx, loja, { look: () => cara('moringa'), pos: D, yaw: PI, jeito: 'olha', quando: tem });
    dj.manda = (m) => {
      const b = this.relogio * PI;
      m.idle(b * 0.2);
      m.spine.rotation.x = 0.16 + Math.abs(Math.sin(b)) * 0.06;
      m.head.rotation.set(0.12 + Math.abs(Math.sin(b)) * 0.16, 0.2, 0);
      const alto = this.humor > 0 || Math.floor(this.relogio / 16) % 4 === 3;
      m.pega([0.34, alto ? 1.95 + Math.sin(b * 2) * 0.05 : 1.02, alto ? 0.12 : 0.44], [-0.3 + Math.sin(b * 2) * 0.05, 1.02, 0.46 + Math.cos(b * 2) * 0.04]);
    };
    const papo = conversa(ctx, 'DJ Moringa', ['O paredão é feito em casa: cada caixa eu serrei com meu pai.', 'Sexta eu entrego gás, sábado eu entrego grave.', 'Respeita a vizinhança: quatro da manhã eu desligo na hora.', 'Não toco música dos outros. Essas batidas fui eu que fiz, no quarto.']);
    ctx.ix.add({ name: 'DJ Moringa', pos: this.em(0, 1.3, 2.9), radius: 2.1, actions: () => (!tem() || this.ocupadoAqui ? [] : [{ label: 'Falar com o DJ', run: () => this.mesaDoDj(papo) }]) });
    ctx.ix.add({ name: 'A roda de dança', pos: this.em(0, 1.1, -0.6), radius: 2.4, actions: () => (!tem() || this.ocupadoAqui ? [] : [{ label: 'Entrar na roda', run: () => this.roda() }]) });
    // Kelsinho, o melhor do passinho: na batalha ele entra na roda
    const K = this.em(2.5, 0, 0.4);
    const kel = new Pessoa(ctx, loja, { look: () => cara('kelsinho'), pos: K, yaw: -PI / 2, jeito: 'olha', quando: tem });
    kel.manda = (m) => {
      danca(m, this.emDanca * 1.02, 2.2);
      if (!this.batalha && this.relogio % 16 > 6) return;
      const b = Math.floor(this.relogio);
      passo(m, (['e', 'd', 'b', 'c'] as PassoDeDanca[])[(b * 7) % 4], this.relogio % 1);
    };
    // quem vende
    for (const b of BARRACAS) {
      const [x, z] = b.em;
      const s = x < 0 ? 1 : -1;
      const quem = new Pessoa(ctx, loja, { look: () => { const q = freguesLook({ nome: b.dono, jeito: b.jeito }); return { ...q, outfit: { ...q.outfit, shirt: '#f7f7f2', stripe: b.cor, estampa: 'avental', cap: b.cor } }; }, pos: this.em(x, 0, z), yaw: (s * PI) / 2, jeito: 'atende', quando: tem });
      const nomes = Object.fromEntries(b.vende.map(([id]) => [id, itemName(id)]));
      ctx.ix.add({ name: `${b.nome} · ${b.dono}`, pos: this.em(x + s * 1, 1.2, z), radius: 2.1, actions: () => (!quem.aqui || this.ocupadoAqui ? [] : [{ label: 'Comprar', run: () => ctx.panel.open({
        title: b.nome.toUpperCase(), seller: b.dono, greeting: sorteia(b.falas), placeId: `baile_${b.id}`, products: b.vende.map(([id, preco]) => ({ id, nome: nomes[id], preco })), wallet: ctx.wallet, fiadoLimit: 0, names: nomes,
      }) }]) });
    }
  }
  private get ocupadoAqui(): boolean {
    const { player } = this.w.ctx;
    return ocupado() || this.danca.ativa || !!player.anchor || player.carregando;
  }
  private get emDanca(): number {
    return (this.relogio * PI) / 7.4;
  }

  // ------------------------------------------------------------------ conversa e dança

  private mesaDoDj(papo: () => void): void {
    const { ctx } = this.w;
    const outra = this.som.kind === 'funk' ? 'funk2' : 'funk';
    ctx.escolha!.open('DJ MORINGA', `DJ Moringa: "${this.ganhas ? 'Chegou quem manda na roda! Vai querer o quê?' : 'Salve, salve! Aqui é paz e grave no peito. Vai querer o quê?'}"`, [
      { nome: 'Pedir outra música', detalhe: outra === 'funk2' ? 'Um funk mais cantado, de melodia' : 'O pancadão seco do paredão', cor: '#ff3f8e', botao: 'Pedir', faz: () => {
        this.toca(outra);
        ctx.hud.toast('DJ Moringa: "Segura essa, Palmeiras!"', 4);
      } },
      { nome: 'Como funciona a roda?', detalhe: 'Como dançar e o que se ganha', cor: '#2c63b8', botao: 'Ouvir', faz: () => this.explica(() => undefined) },
      { nome: 'Jogar conversa fora', detalhe: 'No intervalo da batida', cor: '#58a03a', botao: 'Falar', faz: papo },
    ]);
  }
  private toca(qual: 'funk' | 'funk2'): void {
    this.w.ctx.audio.trocaLoop(this.som, qual);
  }
  private explica(depois: () => void): void {
    this.w.ctx.escolha!.open('COMO FUNCIONA A RODA', `1) As setas correm na fita, no ritmo da música. 2) Quando a seta entrar na argola branca, aperte ${this.w.celular ? 'o botão dela' : 'a mesma seta do teclado (ou A, S, W, D)'}. 3) Na batida certa vale ponto cheio; quase na batida, vale menos. 4) Acertando várias seguidas, a turma grita. Dançar bem dá diversão, fama no bairro e respeito. Na batalha, é você contra o Kelsinho, valendo dinheiro!`, [{ nome: 'Entendi!', cor: '#2f9a55', botao: 'Ok', faz: () => {
      this.viu = true;
      depois();
    } }]);
  }
  roda(): void {
    const { ctx } = this.w;
    if (!this.w.livre() || this.ocupadoAqui) return;
    if (!this.viu) return this.explica(() => this.roda());
    if ((ctx.needs?.energia ?? 100) < 12) return ctx.hud.toast('Suas pernas não aguentam mais. Coma alguma coisa e descanse um pouco.', 4);
    const noite = noiteDe(ctx.clock).dia;
    const jaFoi = this.foi.batalha === noite;
    const op: Opcao[] = [
      { nome: 'Dançar de boa', detalhe: 'Setas calmas, só pela diversão', cor: '#58a03a', botao: 'Dançar', faz: () => this.comeca('boa') },
      { nome: 'Mostrar o passinho', detalhe: this.foi.passinho === noite ? 'Mais rápido. A fama de hoje você já ganhou' : 'Mais rápido: quem manda bem ganha fama e respeito', cor: '#e98d2f', botao: 'Dançar', faz: () => this.comeca('passinho') },
      { nome: `Batalha com o Kelsinho · ${brl(PREMIO[Math.min(2, this.ganhas)])}`, detalhe: jaFoi ? 'Ele já te enfrentou hoje. Volte no próximo sábado' : 'O mais difícil. Faça mais pontos que ele', cor: '#ff3f8e', botao: 'Desafiar', apagada: jaFoi, faz: () => this.comeca('batalha') },
    ];
    ctx.escolha!.open('A RODA ABRIU', `A turma abre espaço e bate palma.${this.recorde ? ` Seu recorde: ${this.recorde} pontos.` : ''} Vai como?`, op);
  }
  /** A nota do Kelsinho sobe a cada derrota dele. */
  private get doKelsinho(): number {
    return Math.min(92, 58 + this.ganhas * 9 + Math.round(Math.random() * 6));
  }
  comeca(modo: Modo): void {
    this.batalha = modo === 'batalha';
    this.danca.comeca({
      pe: this.em(-0.3, 0, -0.5), olha: PI, som: this.som, nivel: modo === 'boa' ? 1 : modo === 'passinho' ? 2 : 3,
      rival: this.batalha ? { nome: 'Kelsinho', nota: this.doKelsinho } : undefined,
      reage: (bom) => this.reage(bom),
      fim: (r) => this.acabou(modo, r),
    });
  }
  private reage(bom: boolean): void {
    this.humor = bom ? 3 : 0;
    this.w.ctx.audio.multidao(this.em(0, 1.4, -2), bom);
  }
  private acabou(modo: Modo, r: FimDaDanca): void {
    const { ctx } = this.w;
    this.batalha = false;
    if (r.parou) return ctx.hud.toast('Você saiu da roda.', 2.5);
    const noite = noiteDe(ctx.clock).dia;
    const n = ctx.needs;
    n?.add('diversao', 10 + Math.round(r.nota / 5));
    n?.add('energia', -7);
    n?.add('sede', -9);
    ctx.clock.advance(6);
    this.recorde = Math.max(this.recorde, r.nota);
    const conta = `${r.nota} pontos, ${r.certas} de ${r.total} na batida, ${r.sequencia} seguidas.`;
    if (modo === 'batalha') {
      this.foi.batalha = noite;
      if (r.nota <= r.rival) return ctx.hud.toast(`${conta} Kelsinho fez ${r.rival} e levou: "Dançou bem! Sábado tem revanche."`, 7);
      const ganhou = PREMIO[Math.min(2, this.ganhas)];
      this.ganhas++;
      ctx.wallet.earn(ganhou);
      this.sobe(4);
      ctx.radio?.conta('baile', ctx.player.position);
      if (this.ganhas === 1) ctx.trofeus?.ganha('baile');
      return ctx.hud.toast(`${conta} Você ganhou do Kelsinho e levou ${brl(ganhou)}! O baile inteiro gritou seu nome.`, 7);
    }
    if (modo === 'passinho' && r.nota >= 60 && this.foi.passinho !== noite) {
      this.foi.passinho = noite;
      this.sobe(r.nota >= 85 ? 3 : 2);
      if (r.nota >= 85) ctx.radio?.conta('baile', ctx.player.position);
      return ctx.hud.toast(`${conta} O bairro vai falar de você: a fama e o respeito subiram.`, 6);
    }
    ctx.hud.toast(`${conta} ${r.nota >= 60 ? 'A turma bateu palma!' : 'Escute o bumbo: a seta cai junto com ele.'}`, 5);

  }
  /** Dançar bem dá fama no bairro e, para quem é do Bonde, respeito. */
  private sobe(k: number): void {
    const { crime } = this.w;
    crime.fama(k);
    if (crime.bonde.entrou) crime.bonde.respeito += Math.ceil(k / 2);
  }

  // ------------------------------------------------------------------

  private emVolta(dt: number): void {
    const tem = this.aberto;
    const perto = this.cena.distancia;
    this.festa.visible = tem;
    this.w.ctx.audio.setOn(this.som, tem);
    for (const c of this.corpos) if (c.isEnabled() !== tem) c.setEnabled(tem);
    if (!tem || perto > 170 || !dt) return;
    this.humor = Math.max(0, this.humor - dt);
    const batida = 60 / 130;
    const fase = this.w.ctx.audio.fase(this.som);
    // (parado no mesmo ponto da música que se ouve; sem som, o relógio do jogo)
    this.relogio = fase !== null ? fase / batida : this.relogio + dt / batida;
    if (perto < 110) this.pulsa(this.relogio);
  }

  linhas(marca: (p: { x: number; z: number }, texto: string) => void): Anotacao[] {
    return [{
      titulo: 'Baile do Treme-Terra', feito: this.ganhas > 0,
      detalhe: `${this.ganhas ? `Batalhas ganhas do Kelsinho: ${this.ganhas}.` : 'Entre na roda, treine o passinho e desafie o Kelsinho.'}${this.recorde ? ` Recorde: ${this.recorde} pontos.` : ''} Sábado, das 21h às 4h, na Quadra das Palmeiras.`,
      botao: 'Me leva lá', faz: () => marca(this.noMapa, 'O baile está no mapa. Entre pela rua e chegue no meio da quadra.'),
    }];
  }
  guarda(): Dados {
    return { ganhas: this.ganhas, recorde: this.recorde, foi: { ...this.foi }, viu: this.viu };
  }
  volta(d: Dados): void {
    d = dados(d);
    const f = dados(d.foi);
    this.ganhas = inteiro(d.ganhas, 0, 0, 1e6);
    this.recorde = inteiro(d.recorde, 0, 0, 100);
    this.foi = { passinho: inteiro(f.passinho, -1, -1, 1e6), batalha: inteiro(f.batalha, -1, -1, 1e6) };
    this.viu = d.viu === true;
  }
}

const BARRACAS: { id: string; nome: string; dono: string; jeito: 'senhor' | 'senhora' | 'moça'; cor: string; em: [number, number]; vende: [string, number][]; falas: string[] }[] = [
  { id: 'espeto', nome: 'Espetinho do Bigode', dono: 'Seu Bigode', jeito: 'senhor', cor: '#c62828', em: [-11, 0.4], vende: [['espetinho', 200], ['salgado', 120], ['tiragosto', 300]], falas: ['Saiu agora da brasa! Com farofa ou com mais farofa?', 'Dançar de barriga vazia dá fraqueza, macho.'] },
  { id: 'geladinho', nome: 'Geladinho da Vó Nena', dono: 'Vó Nena', jeito: 'senhora', cor: '#1f86b8', em: [11, 1.4], vende: [['picole', 100], ['algodao_doce', 150], ['agua', 120]], falas: ['Tem de coco, maracujá e tamarindo, meu filho.', 'Essa música estremece até minha dentadura!'] },
  { id: 'batida', nome: 'Sucos da Flor', dono: 'Flor', jeito: 'moça', cor: '#2f8f3a', em: [11, -3.6], vende: [['suco', 150], ['refri_lata', 180], ['caldo_cana', 150], ['cerveja', 300]], falas: ['Cerveja só com a identidade na mão, viu?', 'O de cajá tá docinho e geladinho.'] },
];
