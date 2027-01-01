import * as THREE from 'three';
import { dados, inteiro, lista, type Dados } from '../../core/Salvo';
import { vibra } from '../../core/Vibra';
import { brl } from '../../economy/Wallet';
import { cara } from '../../crime/faccao/Bonde';
import { Cenario, danca, letreiro, varal, lampada } from '../../lazer/pecas';
import type { CharacterModel } from '../../player/CharacterModel';
import { Trilha } from '../../trabalhos/entregas/Trilha';
import type { MapServico } from '../../ui/BigMap';
import type { Anotacao } from '../../ui/Caderno';
import type { Opcao } from '../../ui/Escolha';
import { TelaDoEsporte } from '../../ui/Esporte';
import { twoWheels, MODELOS } from '../../vehicles/catalogo';
import { novoVeiculo } from '../../vehicles/novo';
import type { NomeFeito } from '../../vehicles/oficina';
import type { Parado } from '../../vehicles/Transito';
import type { Vehicle } from '../../vehicles/Vehicle';
import type { Lampada } from '../../world/city/luz';
import type { CityData } from '../../world/city/CityData';
import { freguesLook, Pessoa } from '../../world/comercio/gente';
import { conversa, ocupa, ocupado } from '../../world/comercio/util';
import { Montagem } from '../../world/servicos/Montagem';
import { noiteDe, type Mundo } from '../mundo';
import { Corredor } from './Corredor';
import { DE_ENCHER, EMPRESTA, LISTA, type Classe } from './dados';
import { FAIXA, LARGADA, RETA, RUA, TRAJETO, noTrajeto, progride, type Tipo } from './pista';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const entre = THREE.MathUtils.clamp;
/** Hora em que a turma chega e em que vai embora (3h da manhã). */
const ABRE = 20;
const FECHA = 27;
const CLASSES: Classe[] = ['carro', 'moto'];
/** Até que parte da velocidade vai cada marcha, e onde fica o verde no conta-giros. */
const MARCHAS = [0.3, 0.54, 0.74, 0.9];
const VERDE: [number, number] = [0.7, 0.9];
const VERDE_DA_LARGADA: [number, number] = [0.58, 0.82];
const Y_MESA = 0.74;

interface Corrida {
  classe: Classe;
  tipo: Tipo;
  quem: number;
  aposta: number;
  v: Vehicle;
  rivais: Corredor[];
  /** Segundos desde que a turma alinhou, e desde o "vai". */
  espera: number;
  t: number;
  vai: boolean;
  s: number;
  giro: number;
  marcha: number;
  /** Empurrão (ou castigo) da última troca: quanto e por quanto tempo. */
  turbo: number;
  turboT: number;
  lugar: number;
  acabou: number;
  /** A polícia chega neste metro (0 = não vem). */
  sirene: number;
  perdido: number;
}
type Fim = { ganhou: boolean; lugar: number };

/** Línguas de fogo: amarelo embaixo, vermelho e transparente na ponta. */
function fogueira(): THREE.Mesh {
  const p: number[] = [];
  const c: number[] = [];
  const CORES = [[1, 0.86, 0.36, 0.95], [1, 0.5, 0.12, 0.8], [0.8, 0.14, 0.04, 0]];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const r = i < 3 ? 0.04 : 0.15;
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    const alto = (i < 3 ? 0.8 : 0.5) * (0.8 + ((i * 7) % 5) * 0.09);
    const [dx, dz] = [Math.cos(a * 1.7) * 0.12, Math.sin(a * 1.7) * 0.12];
    const A = [[x - dx * 0.7, 0, z - dz * 0.7], [x + dx * 0.7, 0, z + dz * 0.7]];
    const B = [[x - dx, alto * 0.4, z - dz], [x + dx, alto * 0.4, z + dz]];
    const T = [x * 0.5, alto, z * 0.5];
    for (const [q, k] of [[A[0], 0], [A[1], 0], [B[1], 1], [A[0], 0], [B[1], 1], [B[0], 1], [B[0], 1], [B[1], 1], [T, 2]] as [number[], number][]) p.push(...q), c.push(...CORES[k]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4));
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
}

/** As luzes da noite em volta da largada. */
export function luzesDoRacha(data: CityData): Lampada[] {
  const y = (x: number) => data.heightAt(x, RUA) + 3;
  return [[-16, -7.4], [0, 7.4], [14, -7.4]].map(([x, z]) => ({ x: LARGADA + x, z: RUA + z, r: 15, k: 0.9, cor: [1, 0.72, 0.42] as [number, number, number], y: y(LARGADA + x) }));
}

/** O racha da Zona Industrial: a turma na Rua dos Silos, a lista de rivais, a arrancada, a volta no bairro e a polícia. */
export class Racha {
  readonly tela: TelaDoEsporte;
  readonly noMapa: MapServico;
  /** Quantos já venceu em cada lista (5 = é o Rei) e o que já ganhou do Rei. */
  readonly degrau: Record<Classe, number> = { carro: 0, moto: 0 };
  readonly doRei: Record<Classe, Record<Tipo, boolean>> = { carro: { reta: false, volta: false }, moto: { reta: false, volta: false } };
  vitorias = 0;
  /** O quanto a Yara confia em quem joga (ganhar, não fugir do combinado, escapar da polícia). */
  moral = 0;
  private viu = false;
  /** A noite em que a polícia acabou com tudo. */
  private suja = -1;
  private hoje = { dia: -1, n: 0 };
  /** Chance de a polícia aparecer em cada corrida, a partir da segunda da noite. */
  chance = 0.24;
  corrida: Corrida | null = null;
  emprestado: Vehicle | null = null;
  private fugindo = false;
  private gritaria = 0;
  private corre = 0;
  private cena: Cenario;
  private t: Montagem;
  private festa = new THREE.Group();
  private fogo: THREE.Mesh;
  private lona: THREE.Mesh;
  private trilha: Trilha;
  private parados: Parado[] = [];
  private som;
  private yara!: Pessoa;
  private densidade = 1;
  onResultado: ((f: Fim) => void) | null = null;
  /** O mesmo, para a história da Yara. */
  aoCorrer: ((ganhou: boolean) => void) | null = null;
  /** A Yara está numa cena (ou saiu com quem joga): não fica na mesa também. */
  semYara: () => boolean = () => false;

  constructor(private w: Mundo) {
    const { ctx, city } = w;
    const y = city.data.pisoEm(LARGADA, RUA);
    this.tela = new TelaDoEsporte(w.celular);
    this.t = new Montagem(V(LARGADA, y, RUA));
    this.cena = new Cenario(ctx.b.scene, ctx.ix, () => w.garage.driving?.position ?? ctx.player.position, this.t.pos, 130, 'racha');
    this.trilha = new Trilha(city.data, w.rotas, w.mapas);
    ctx.b.scene.add(this.trilha.malha);
    this.lona = letreiro(3, 2, () => undefined);
    this.fogo = fogueira();
    this.som = ctx.audio.loop('festa', this.em(15, 1, -5.4), 0.34, 46);
    this.arruma();
    this.gente();
    this.noMapa = { x: LARGADA, z: RUA, nome: 'Racha da Rua dos Silos', cor: '#c62828', aberto: () => this.aberto, hora: () => 'Toda noite, menos quarta e domingo, das 20h às 3h' };
    ctx.ix.onUpdate((dt) => this.emVolta(dt));
  }

  /** Um lugar da rua, medido da largada: a rua desce, e o chão é o de verdade. */
  private em(x: number, h: number, z: number): THREE.Vector3 {
    return V(LARGADA + x, this.w.city.data.pisoEm(LARGADA + x, RUA + z) + h, RUA + z);
  }
  private alto(x: number, z: number): number {
    return this.em(x, 0, z).y - this.t.pos.y;
  }
  get aberto(): boolean {
    const n = noiteDe(this.w.ctx.clock);
    return n.h >= ABRE && n.h < FECHA && n.semana !== 0 && n.semana !== 3 && this.suja !== n.dia;
  }
  get ativo(): boolean {
    return !!this.corrida;
  }
  rei(c: Classe): boolean {
    return this.degrau[c] >= LISTA[c].length;
  }

  // ------------------------------------------------------------------ o ponto de encontro

  private arruma(): void {
    const { t, festa } = this;
    const m = new Montagem(t.pos);
    const luz = new Montagem(t.pos);
    const C = (x: number, z: number) => this.alto(x, z);
    // a linha de largada, quadriculada
    for (let i = 0; i < 18; i++) for (let k = 0; k < 2; k++) m.caixa(0.55, 0.012, 0.55, -0.27 + k * 0.55, C(0, 0) + 0.012, -4.7 + i * 0.55, (i + k) % 2 ? '#f4f1e8' : '#1a1a1c');
    // e a da chegada da arrancada
    for (let i = 0; i < 18; i++) m.caixa(0.5, 0.012, 0.28, RETA, C(RETA, 0) + 0.012, -4.7 + i * 0.55, i % 2 ? '#f4f1e8' : '#c62828');
    // o tambor com fogo e a lenha do lado
    const T: [number, number] = [-9, -6.8];
    const y0 = C(...T);
    m.haste([T[0], y0, T[1]], [T[0], y0 + 0.86, T[1]], 0.29, '#7a3a22', 14);
    for (const h of [0.02, 0.3, 0.58, 0.84]) m.haste([T[0], y0 + h, T[1]], [T[0], y0 + h + 0.03, T[1]], 0.305, '#4a2416', 14);
    for (let i = 0; i < 5; i++) m.haste([T[0] + 0.7 + (i % 3) * 0.14, y0 + 0.07 + (i > 2 ? 0.13 : 0), T[1] - 0.35], [T[0] + 0.7 + (i % 3) * 0.14, y0 + 0.07 + (i > 2 ? 0.13 : 0), T[1] + 0.4], 0.065, i % 2 ? '#8a6038' : '#6a4526');
    luz.haste([T[0], y0 + 0.8, T[1]], [T[0], y0 + 0.82, T[1]], 0.25, '#ff7a1e', 12);
    this.fogo.position.copy(this.em(T[0], 0.78, T[1]));
    festa.add(this.fogo);
    // a lona com a lista, em dois paus
    const L: [number, number] = [-4, -7.3];
    const yl = C(...L);
    for (const s of [-1.6, 1.6]) m.haste([L[0] + s, yl, L[1]], [L[0] + s, yl + 2.9, L[1]], 0.045, '#8a6a44');
    m.caixa(3.1, 2.1, 0.03, L[0], yl + 0.7, L[1] - 0.03, '#2a2c33');
    this.lona.position.copy(t.em(L[0], yl + 1.75, L[1]));
    festa.add(this.lona);
    // pilhas de pneus pintados marcando o lugar de alinhar
    for (const [x, z] of [[1.6, -5.3], [1.6, 5.3], [-7, 5.5], [5, -5.6]]) {
      const y = C(x, z);
      for (let i = 0; i < 3; i++) m.haste([x, y + i * 0.2, z], [x, y + i * 0.2 + 0.18, z], 0.3, i % 2 ? '#f2f2ee' : '#c62828', 14), m.haste([x, y + i * 0.2 + 0.181, z], [x, y + i * 0.2 + 0.186, z], 0.16, '#141416', 10);
    }
    // a caixa térmica e a mesinha da Yara, com o caderno e o dinheiro das apostas
    const M: [number, number] = [-1.3, -6.5];
    const ym = C(...M);
    m.caixa(1.2, 0.04, 0.6, M[0], ym + Y_MESA - 0.04, M[1], '#c9ccd0');
    for (const a of [-0.52, 0.52]) for (const b of [-0.24, 0.24]) m.caixa(0.035, Y_MESA - 0.04, 0.035, M[0] + a, ym, M[1] + b, '#7a7f86');
    m.caixa(0.3, 0.025, 0.22, M[0] - 0.25, ym + Y_MESA, M[1], '#2c63b8', 0.2).caixa(0.1, 0.03, 0.17, M[0] + 0.1, ym + Y_MESA, M[1] + 0.05, '#6fae7a', -0.3).caixa(0.1, 0.025, 0.17, M[0] + 0.22, ym + Y_MESA, M[1] - 0.05, '#c9a05a', 0.2);
    m.haste([M[0] + 0.45, ym + Y_MESA, M[1] + 0.1], [M[0] + 0.45, ym + Y_MESA + 0.18, M[1] + 0.1], 0.07, '#e0443a', 10);
    const X: [number, number] = [9.2, -7.1];
    // luz roxa embaixo do carro do som
    luz.caixa(3.1, 0.015, 1.3, 13.2, C(13.2, -5.5) + 0.05, -5.5, '#a03aff');
    m.caixa(0.8, 0.42, 0.46, X[0], C(...X), X[1], '#2c63b8').caixa(0.84, 0.07, 0.5, X[0], C(...X) + 0.42, X[1], '#f4f1e8');
    // as caixas de som em cima do engradado
    for (const [x, z] of [[16.2, -7.2], [17.4, -7.2]]) {
      const y = C(x, z);
      m.caixa(0.95, 1.5, 0.6, x, y, z, '#1b1c20');
      for (const [h, r] of [[0.42, 0.33], [1.08, 0.24]]) m.haste([x, y + h, z + 0.3], [x, y + h, z + 0.325], r, '#3a3d44', 16), m.haste([x, y + h, z + 0.325], [x, y + h, z + 0.35], r * 0.4, '#c9a13a', 12);
    }
    // o varal de lâmpadas cruzando a rua, bem alto
    const P: [number, number][] = [[-12, -7.4], [-12, 7.4], [14, -7.4], [14, 7.4]];
    for (const [x, z] of P) m.haste([x, C(x, z), z], [x, C(x, z) + 5.6, z], 0.055, '#6a5036');
    const cores = ['#ffd27a', '#ff8a5a', '#9ad8ff', '#ffe9b0'];
    const alto = ([x, z]: [number, number]): [number, number, number] => [x, C(x, z) + 5.5, z];
    for (const [a, b] of [[0, 1], [2, 3], [0, 2], [1, 3]]) varal(m, luz, alto(P[a]), alto(P[b]), 16, cores, 0.55);
    // as setas de cada esquina da volta, em pilhas de pneu
    festa.add(m.malha('racha'));
    const acesas = luz.malha('luzes do racha', false);
    (acesas.material as THREE.Material).dispose();
    acesas.material = lampada();
    festa.add(acesas);
    festa.traverse((o) => (o.userData.sempre = true));
    this.cena.poe(festa);
    this.pinta();
  }

  /** A lona com a lista: quem já foi vencido fica riscado. */
  private pinta(): void {
    const tex = (this.lona.material as THREE.MeshLambertMaterial).map as THREE.CanvasTexture;
    const q = tex.image as HTMLCanvasElement;
    const g = q.getContext('2d')!;
    const [w, h] = [q.width, q.height];
    g.fillStyle = '#16171b';
    g.fillRect(0, 0, w, h);
    g.textBaseline = 'middle';
    const diz = (s: string, x: number, y: number, tam: number, cor: string, larg: number, al: CanvasTextAlign = 'left') => { g.fillStyle = cor; g.textAlign = al; g.font = `700 ${h * tam}px Georgia`; g.fillText(s, x * w, y * h, larg * w); };
    diz('A LISTA', 0.5, 0.1, 0.14, '#e0443a', 0.9, 'center');
    CLASSES.forEach((c, k) => {
      const x = k ? 0.53 : 0.05;
      diz(c === 'carro' ? 'CARRO' : 'MOTO', x, 0.25, 0.085, '#e0ab2c', 0.4);
      LISTA[c].forEach((r, i) => {
        const n = LISTA[c].length - 1 - i;
        const y = 0.37 + n * 0.125;
        const caiu = i < this.degrau[c];
        diz(`${n + 1}. ${r.nome}`, x, y, 0.082, caiu ? '#6a6d75' : i === this.degrau[c] ? '#ffffff' : '#c9ccd0', 0.42);
        if (!caiu) return;
        g.strokeStyle = '#e0443a';
        g.lineWidth = h * 0.012;
        g.beginPath();
        g.moveTo(x * w, y * h + 2);
        g.lineTo((x + 0.4) * w, y * h - 3);
        g.stroke();
      });
    });
    tex.needsUpdate = true;
  }

  private gente(): void {
    const { ctx } = this.w;
    const loja = { open: true };
    const tem = () => (this.aberto || this.corre > 0) && this.cena.distancia < 130;
    // (no celular vem menos gente)
    const turma: [number, number, 'moça' | 'rapaz'][] = [[-10.3, -7, 'rapaz'], [-8.1, -7.6, 'moça'], [6.6, -7.2, 'rapaz'], [7.7, -6.8, 'moça'], [-3.4, 7, 'rapaz'], [3.6, 6.9, 'moça'], [4.7, 7.3, 'rapaz'], [-9.2, 6.9, 'moça'], [11.6, 7, 'rapaz'], [-5.6, 7.4, 'rapaz']];
    const roupas = ['#1d1d1d', '#e0443a', '#f2c12e', '#2c63b8', '#f4efe2', '#6a3fa0'];
    turma.slice(0, this.w.celular ? 7 : 10).forEach(([x, z, jeito], i) => {
      const yaw = z < 0 ? 0 : Math.PI;
      const p = new Pessoa(ctx, loja, { look: () => { const q = freguesLook({ nome: `Turma do racha ${i}`, jeito }); return { ...q, outfit: { ...q.outfit, shirt: roupas[i % 6], saia: false, calca: i % 2 === 0, tenis: true, cap: i % 3 === 1 ? roupas[(i + 2) % 6] : null } }; }, pos: this.em(x, 0, z), yaw, jeito: 'olha', quando: tem });
      let t = i * 1.3;
      p.manda = (m, dt) => {
        t += dt;
        if (this.foge(m, p, dt)) return;
        const c = this.corrida;
        const alvo = c ? c.v.position : null;
        if (this.gritaria > 0) {
          m.idle(t);
          const k = Math.abs(Math.sin(t * 8));
          m.armL.rotation.set(-2.7 + k * 0.25, 0, 0.3);
          m.armR.rotation.set(-2.7 + k * 0.25, 0, -0.3);
          m.hips.position.y += k * 0.05;
        } else if (i % 3 === 0 && !c) danca(m, t, i);
        else m.idle(t);
        if (alvo) m.head.rotation.y = entre(THREE.MathUtils.euclideanModulo(Math.atan2(alvo.x - p.o.pos.x, alvo.z - p.o.pos.z) - yaw + Math.PI, Math.PI * 2) - Math.PI, -1, 1);
      };
    });
    // a Yara na mesa; na largada ela vai para o meio da rua com o lenço
    const Y = this.em(-1.3, 0, -7.1);
    this.yara = new Pessoa(ctx, loja, { look: () => cara('yara'), pos: Y, yaw: 0, jeito: 'atende', quando: () => tem() && (!!this.corrida || !this.semYara()) });
    const meio = this.em(7.5, 0, 0);
    const lenco = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.42).translate(0, -0.21, 0), new THREE.MeshLambertMaterial({ color: '#e0443a', side: THREE.DoubleSide }));
    let t = 0;
    this.yara.manda = (m, dt) => {
      t += dt;
      const c = this.corrida;
      const larga = !!c && c.t < 1.6;
      lenco.visible = larga;
      if (larga) {
        if (!lenco.parent) m.elbowL.add(lenco), lenco.position.set(0, -0.27, 0);
        m.group.position.copy(meio);
        m.group.rotation.y = -Math.PI / 2;
        m.idle(t);
        // braço para cima na contagem; no "vai", ele desce
        const alto = c.vai ? Math.max(0, 1 - c.t * 5) : Math.min(1, c.espera / 0.8);
        m.armL.rotation.set(-2.95 * alto, 0, 0.1);
        m.armR.rotation.set(-0.5, 0, -0.5);
        m.elbowR.rotation.x = -1.5;
        return;
      }
      if (this.foge(m, this.yara, dt)) return;
      m.group.position.copy(Y);
      const eu = ctx.player.feet();
      const d = Math.hypot(eu.x - Y.x, eu.z - Y.z);
      m.idle(t);
      const alvo = d < 6 ? entre(Math.atan2(eu.x - Y.x, eu.z - Y.z), -1.2, 1.2) : 0;
      m.group.rotation.y += (alvo - m.group.rotation.y) * Math.min(1, dt * 4);
      if (d > 3) m.pega([0.12, 1.02, 0.3], null, 0.9);
    };
    const papo = conversa(ctx, 'Yara', ['Aqui só tem uma regra: palavra dada é palavra cumprida.', 'Rua vazia, noite fresca e motor quente. Quer mais o quê?', 'Quem bebe não larga. Nem discute.', 'Meu pai consertava caminhão ali na Rua da Oficina. Cresci no cheiro de graxa.', 'Se ouvir sirene, não pensa: some.']);
    ctx.ix.add({ name: 'Yara, a dona do racha', pos: this.em(-1.3, 1.2, -6.6), radius: 2.2, actions: () => (!this.yara.aqui || this.corre > 0 || this.corrida || ocupado() || ctx.player.anchor || ctx.player.carregando ? [] : [{ label: 'Correr no racha', run: () => this.mesa() }, ...(this.papo?.() ?? [{ label: 'Conversar', run: papo }])]) });
    const rei = new Pessoa(ctx, loja, { look: () => cara('trovoada'), pos: this.em(6.2, 0, 7.2), yaw: Math.PI, jeito: 'atende', quando: () => tem() && !this.corrida?.rivais.some((r) => r.v.cor === '#15161a') });
    let tr = 0;
    rei.manda = (m, dt) => {
      tr += dt;
      if (this.foge(m, rei, dt)) return;
      // de braços cruzados, encostado no carro dele
      m.idle(tr);
      m.pega([-0.1, 1.17, 0.2], [0.1, 1.12, 0.21]);
    };
    ctx.ix.add({ name: 'Zeca Trovoada, o Rei do racha', pos: this.em(6.2, 1.2, 6.7), radius: 1.9, actions: () => (!rei.aqui || this.corre > 0 || this.corrida || ctx.player.anchor ? [] : [{ label: 'Desafiar o Rei', run: () => this.desafia() }]) });
  }
  /** Conversa da história da Yara (posta pela paquera). */
  papo: (() => { label: string; run: () => void }[]) | null = null;
  get comYara(): boolean {
    return this.aberto && !this.corrida;
  }
  /** O chão da conversa: na frente da mesa. */
  get chaoDaYara(): { meio: THREE.Vector3; ry: number; raiz: THREE.Object3D; longe: number } {
    return { meio: this.em(-1.3, 0, -5), ry: 0, raiz: this.w.ctx.b.scene, longe: 3.1 };
  }

  private desafia(): void {
    const { hud } = this.w.ctx;
    const falta = (c: Classe) => LISTA[c].length - 1 - this.degrau[c];
    if (CLASSES.every((c) => this.rei(c))) return hud.toast('Zeca Trovoada: "Sem carro e sem moto, tu me passou nos dois. Agora eu que venho te pedir corrida."', 6);
    const pode = CLASSES.find((c) => falta(c) === 0);
    if (pode) return hud.toast(`Zeca Trovoada: "Limpou a lista de ${pode}? Então fala com a Yara. Comigo são duas: a arrancada e a volta."`, 6);
    hud.toast(`Zeca Trovoada: "Primeiro passa por quem está na lista. Falta${Math.min(falta('carro'), falta('moto')) > 1 ? 'm' : ''} ${Math.min(falta('carro'), falta('moto'))}. Eu espero sentado."`, 5);
  }

  /** Com a polícia chegando, todo mundo corre para o escuro. */
  private foge(m: CharacterModel, p: Pessoa, dt: number): boolean {
    if (this.corre <= 0) return false;
    const q = 9 - this.corre;
    const lado = p.o.pos.x < LARGADA ? -1 : 1;
    m.group.rotation.y = (lado * Math.PI) / 2;
    m.group.position.copy(p.o.pos);
    m.group.position.x += lado * Math.max(0, q - 0.4) * 5.2;
    m.group.position.y = this.w.city.data.pisoEm(m.group.position.x, m.group.position.z);
    m.anda(5.2 * dt, 5.2);
    return true;
  }

  // ------------------------------------------------------------------ a mesa da Yara

  mesa(): void {
    const { ctx, crime } = this.w;
    const diz = (s: string) => `Yara: "${s}"`;
    if (!this.w.livre()) return;
    if (crime.nivel) return ctx.hud.toast(diz('Com a polícia na tua cola? Some daqui antes que suje para todo mundo!'), 5);
    if (!this.viu) return this.explica(() => this.mesa());
    if (this.hoje.dia === noiteDe(ctx.clock).dia && this.hoje.n >= 5) return ctx.hud.toast(diz('Cinco corridas numa noite? O motor e a vizinhança pedem descanso. Amanhã tem mais.'), 5);
    const sai: Opcao = { nome: 'Agora não', cor: '#8a8f94', botao: 'Sair', faz: () => undefined };
    const linha = (c: Classe): Opcao => {
      const i = Math.min(this.degrau[c], LISTA[c].length - 1);
      const r = LISTA[c][i];
      const nome = c === 'carro' ? 'Racha de carro' : 'Racha de moto';
      return this.rei(c)
        ? { nome, detalhe: 'Você é o Rei! Corra pela honra contra quem quiser a coroa.', cor: '#e0ab2c', botao: 'Ver', faz: () => this.escolhe(c, Math.floor(Math.random() * LISTA[c].length)) }
        : { nome, detalhe: `${r.rei ? 'O REI' : `Número ${LISTA[c].length - i} da lista`}: ${r.nome}, de ${MODELOS[r.modelo].nome}`, cor: r.cor, botao: 'Ver', faz: () => this.escolhe(c, i) };
    };
    ctx.escolha!.open('RACHA DA RUA DOS SILOS', diz(this.degrau.carro + this.degrau.moto ? 'Voltou! A lona está ali: quem tu já passou fica riscado. Vai de quê hoje?' : 'Carne nova! A lista está na lona. Começa de baixo e sobe até o Rei. Vai de quê?'), [linha('carro'), linha('moto'), { nome: 'Como funciona', detalhe: 'Largada, marchas, volta no bairro e polícia', cor: '#2c63b8', botao: 'Ler', faz: () => this.explica(() => this.mesa()) }, sai]);
  }
  private explica(depois: () => void): void {
    const tc = this.w.celular;
    this.w.ctx.escolha!.open('COMO FUNCIONA O RACHA', `1) Escolha carro ou moto, a corrida e a aposta. Ganhou, recebe em dobro e sobe na lista. 2) LARGADA: a Yara levanta o lenço. Segure ${tc ? 'o direcional para a frente' : 'W'} e deixe o ponteiro no VERDE quando ela baixar o braço. 3) ARRANCADA: linha reta. Aperte ${tc ? 'o botão MARCHA' : 'Shift'} quando o ponteiro entrar no verde. Cedo demais ou tarde demais, o carro perde força. 4) VOLTA NO BAIRRO: siga as setas do chão, quatro esquinas para a direita. Freie antes da curva! 5) Bater amassa de verdade. 6) Se a polícia aparecer, acabou a festa: fuja ou vai preso.`, [{ nome: 'Entendi!', cor: '#1f8f5a', botao: 'Continuar', faz: () => {
      this.viu = true;
      depois();
    } }]);
  }

  /** Os veículos de quem joga que servem e estão por perto. */
  private servem(c: Classe): Vehicle[] {
    const p = this.t.pos;
    return this.w.garage.list.filter((v) => this.w.meu(v) && !v.guardado && v !== this.emprestado && (c === 'moto' ? v.kind === 'moto' : v.kind === 'car' && !v.spec.eixos) && Math.hypot(v.position.x - p.x, v.position.z - p.z) < 75);
  }
  private escolhe(c: Classe, i: number): void {
    const { ctx } = this.w;
    const r = LISTA[c][i];
    const ja = this.doRei[c];
    const opcao = (tipo: Tipo, vezes: number): Opcao => ({
      nome: `${tipo === 'reta' ? 'Arrancada' : 'Volta no bairro'} · ${brl(r.aposta * vezes)}`,
      detalhe: r.rei && !this.rei(c) && ja[tipo] ? 'Essa você já ganhou do Rei. Falta a outra!' : tipo === 'reta' ? `${RETA} metros em linha reta, só você e ${r.nome.split(' ')[0]}` : 'Um quarteirão inteiro, três na pista. Só o primeiro leva',
      cor: tipo === 'reta' ? '#e0443a' : '#2c63b8', botao: 'Apostar', faz: () => this.comQual(c, tipo, i, r.aposta * vezes),
    });
    ctx.escolha!.open(r.nome.toUpperCase(), `${r.nome}: "${r.fala}"${r.rei && !this.rei(c) ? ' (Para tomar a coroa é preciso ganhar as duas: a arrancada e a volta.)' : ''}`, [opcao('reta', 1), opcao('volta', 1), opcao('reta', 3), opcao('volta', 3), { nome: 'Voltar', cor: '#8a8f94', botao: 'Voltar', faz: () => this.mesa() }]);
  }
  private comQual(c: Classe, tipo: Tipo, i: number, aposta: number): void {
    const { ctx } = this.w;
    if (ctx.wallet.cents < aposta) return ctx.hud.toast('Yara: "Aposta é com o dinheiro na mesa. Junta e volta."', 4);
    const e = EMPRESTA[c];
    const meus = this.servem(c);
    const conta = (v: Vehicle) => (v.quebrado ? 'O motor está quebrado' : v.seco ? 'Está sem gasolina' : v.dano > 0.4 ? 'O motor está cansado: vai correr menos' : 'O seu. Se bater, amassa de verdade');
    ctx.escolha!.open('VAI COM QUAL?', meus.length ? 'O rival sempre corre no nível do seu veículo. Largada e marcha decidem.' : `Você não trouxe ${c === 'carro' ? 'carro' : 'moto'}. Deixe ${c === 'carro' ? 'o seu' : 'a sua'} aqui perto da turma, ou pegue emprestado.`, [
      ...meus.map((v) => ({ nome: v.name, detalhe: conta(v), cor: v.cor, apagada: v.parou, botao: 'Esse', faz: () => (v.parou ? this.comQual(c, tipo, i, aposta) : this.alinha(c, tipo, i, aposta, v)) })),
      { nome: `${MODELOS[e.modelo].nome} da Yara · ${brl(e.preco)}`, detalhe: 'Emprestado só para esta corrida. Se amassar, é por conta dela', cor: e.cor, botao: 'Pegar', faz: () => {
        if (ctx.wallet.cents < aposta + e.preco) return ctx.hud.toast('Yara: "Falta para a aposta e o empréstimo juntos."', 4);
        ctx.wallet.pay(e.preco);
        this.alinha(c, tipo, i, aposta, null);
      } },
      { nome: 'Desistir', cor: '#8a8f94', botao: 'Voltar', faz: () => this.mesa() },
    ]);
  }

  // ------------------------------------------------------------------ a corrida

  private novo(modelo: NomeFeito, cor: string, id: string): Vehicle {
    const { ctx, garage } = this.w;
    const v = novoVeiculo(ctx, { id, modelo, name: MODELOS[modelo].nome, color: cor, pos: this.em(-14, 0.05, 0), heading: Math.PI / 2 });
    v.avulso = true;
    garage.add(v);
    v.tranca = () => [];
    return v;
  }
  private alinha(classe: Classe, tipo: Tipo, quem: number, aposta: number, meu: Vehicle | null): void {
    const { ctx } = this.w;
    if (!ctx.wallet.pay(aposta) || ocupado()) return;
    ocupa(2600);
    ctx.hud.fade('A turma abre a rua...', () => this.comeca(classe, tipo, quem, aposta, meu));
  }
  comeca(classe: Classe, tipo: Tipo, quem: number, aposta: number, meu: Vehicle | null): void {
    const { w } = this;
    const { ctx, garage, transito } = w;
    this.devolve();
    const t = TRAJETO[tipo];
    const r = LISTA[classe][quem];
    let v = meu;
    if (!v) {
      const e = EMPRESTA[classe];
      v = this.emprestado = this.novo(e.modelo, e.cor, 'da-yara');
      v.tranca = null;
    }
    if (garage.driving !== v) ctx.player.standUp();
    this.densidade = transito.densidade;
    transito.densidade = 0;
    transito.abreEspaco(1486, 624, 330);
    const q = noTrajeto(t.c, t.de - v.spec.half[2] - 0.6, FAIXA);
    v.place(V(q.x, w.city.data.pisoEm(q.x, q.z) + 0.05, q.z), q.rumo);
    if (garage.driving !== v) v.enter();
    v.racha = { forca: 1, topo: 1 };
    v.preso = true;
    const topo = v.spec.max * v.vigor;
    const faz = (modelo: NomeFeito, cor: string, look: ReturnType<typeof cara>, lado: number, atras: number, pe: number, n: number) => {
      const c = this.novo(modelo, cor, `rival-${n}`);
      return new Corredor(w, c, t, look, lado, atras + c.spec.half[2] + 0.6, topo * pe, pe, entre((v!.spec.accel * (0.9 + pe * 0.12)) / c.spec.accel, 0.55, 1.7));
    };
    const look = r.rei ? cara('trovoada') : freguesLook({ nome: r.nome, jeito: r.jeito });
    const rivais = [faz(r.modelo, r.cor, look, -FAIXA, 0, r.pe, 0)];
    if (tipo === 'volta') {
      const o = DE_ENCHER[classe][quem % 2];
      rivais.push(faz(o.modelo, o.cor, freguesLook({ nome: `De encher ${quem}`, jeito: 'rapaz' }), 0, twoWheels(v.kind) ? 3.4 : 6.2, r.pe - 0.05, 1));
    }
    const noite = noiteDe(ctx.clock).dia;
    if (this.hoje.dia !== noite) this.hoje = { dia: noite, n: 0 };
    this.hoje.n++;
    const vem = this.hoje.n > 1 && Math.random() < this.chance;
    this.corrida = { classe, tipo, quem, aposta, v, rivais, espera: 0, t: 0, vai: false, s: t.de, giro: 0, marcha: 0, turbo: 1, turboT: 0, lugar: 1, acabou: 0, sirene: vem ? (t.ate - t.de) * (0.35 + Math.random() * 0.4) : 0, perdido: 0 };
    this.tela.abre({ modo: 'racha', times: null, solta: true, botoes: tipo === 'reta' ? [{ id: 'marcha', nome: 'Marcha', teclas: ['ShiftLeft', 'ShiftRight'], letra: 'Shift', grande: true }] : [], sair: () => this.larga() });
    if (tipo === 'volta') {
      this.trilha.caminho = t.c;
      this.trilha.andou = t.de;
      w.mapas.minimap.rota = w.mapas.bigMap.rota = t.c.pts.filter((_, i) => t.c.l[i] <= t.ate);
    }
    w.cam.yaw = q.rumo + Math.PI;
    w.cam.pitch = -0.2;
    w.cam.snap();
  }
  /** Desistiu no meio (botão Parar). */
  private larga(): void {
    const c = this.corrida;
    if (!c || c.acabou) return;
    this.termina(false, 'Você parou no meio. A aposta ficou na mesa.');
  }

  update(dt: number): void {
    const { ctx, garage } = this.w;
    this.gritaria = Math.max(0, this.gritaria - dt);
    if (this.corre > 0) this.corre = Math.max(0, this.corre - dt);
    this.daFuga();
    const c = this.corrida;
    if (!c || !dt) return;
    this.tela.update(dt);
    if (garage.driving !== c.v) return this.termina(false, '');
    const t = TRAJETO[c.tipo];
    if (!c.vai) return this.contagem(c, dt);
    c.t += dt;
    const g = progride(t.c, c.s, c.v.position);
    c.s = Math.max(c.s, g.s);
    for (const r of c.rivais) {
      if (r.chegou || !r.espera) r.update(dt, c.s);
      else if ((r.espera = c.t < 0.12)) continue;
      r.v.ronco = null;
    }
    this.trilha.andou = c.s;
    this.trilha.update(dt, c.v.position, null, c.tipo === 'volta');
    const frente = c.rivais.filter((r) => r.s + r.v.spec.half[2] > c.s + c.v.spec.half[2]).length;
    if (!c.acabou) c.lugar = 1 + (c.s >= t.ate ? c.rivais.filter((r) => r.chegou).length : frente);
    const total = c.rivais.length + 1;
    this.tela.tempo(`${c.lugar}º de ${total} · ${c.t.toFixed(1).replace('.', ',')} s`);
    c.perdido = g.longe > 16 && !c.acabou ? c.perdido + dt : 0;
    if (!c.acabou) this.tela.dica(c.perdido > 1.5 ? 'Você saiu da rua da corrida! Volte para as setas' : `Faltam ${Math.max(0, Math.round(t.ate - c.s))} m`);
    if (c.perdido > 12) return this.termina(false, 'Você se perdeu no caminho. A aposta ficou na mesa.');
    this.motor(c, dt);
    if (c.sirene && c.s - t.de > c.sirene) return this.sujou();
    if (c.acabou) {
      if ((c.acabou += dt) > 3) this.termina(c.lugar === 1, '');
      return;
    }
    const minha = c.s + c.v.spec.half[2] >= t.ate;
    const perdeu = c.rivais.some((r) => r.s > t.ate + 110);
    if (!minha && !perdeu) return;
    c.acabou = 0.01;
    if (perdeu) c.lugar = total;
    this.gritaria = 4;
    this.tela.regua(null);
    this.tela.dica('Pode frear!');
    this.tela.grita(c.lugar === 1 ? 'PRIMEIRO!' : perdeu ? 'FICOU PARA TRÁS' : `${c.lugar}º LUGAR`, c.lugar === 1 ? '#ffcf3a' : '#ff8a6a');
    ctx.audio.oneShot(c.lugar === 1 ? 'estrela' : 'erro', c.v.position);
    if (c.lugar === 1) vibra(0.7, 300);
  }

  private contagem(c: Corrida, dt: number): void {
    const { ctx, move } = this.w;
    const antes = c.espera;
    c.espera += dt;
    const pe = move().y > 0.3;
    c.giro = entre(c.giro + (pe ? 0.62 : -0.5) * dt, 0, 1);
    c.v.ronco = 0.1 + c.giro * 0.9;
    for (const [i, r] of c.rivais.entries()) r.v.ronco = 0.35 + 0.3 * Math.abs(Math.sin(c.espera * 3.1 + i));
    this.tela.tempo(c.tipo === 'reta' ? `Arrancada · ${RETA} m` : 'Volta no bairro');
    this.tela.dica(this.w.celular ? 'Empurre para a frente e deixe o ponteiro no verde' : 'Segure W e deixe o ponteiro no verde');
    this.tela.regua({ nome: 'GIRO DO MOTOR', f: c.giro, faixas: [VERDE_DA_LARGADA] });
    for (const [s, n] of [[1.4, '3'], [2.4, '2'], [3.4, '1']] as const) if (antes < s && c.espera >= s) this.tela.grita(n, '#ffffff'), ctx.audio.oneShot('bip', c.v.position);
    if (c.espera < 4.4) return;
    c.vai = true;
    c.v.preso = false;
    c.v.ronco = null;
    for (const r of c.rivais) r.v.ronco = null;
    const [a, b] = VERDE_DA_LARGADA;
    const boa = c.giro >= a && c.giro <= b;
    [c.turbo, c.turboT] = boa ? [1.45, 1.7] : c.giro > b ? [0.5, 1.1] : [0.85, 0.9];
    this.tela.grita(boa ? 'VAI! Largada perfeita' : c.giro > b ? 'VAI! Patinou...' : 'VAI!', boa ? '#7ce08a' : '#ffcf3a');
    ctx.audio.oneShot('apito', c.v.position);
    vibra(0.6, 250);
    this.gritaria = 3;
    this.tela.regua(null);
  }

  /** As marchas da arrancada e o empurrão que cada troca dá. */
  private motor(c: Corrida, dt: number): void {
    const { v } = c;
    c.turboT = Math.max(0, c.turboT - dt);
    let forca = c.turboT > 0 ? c.turbo : 1;
    let topo = c.turboT > 0 && c.turbo > 1 ? 1.06 : 1;
    if (c.tipo === 'reta' && !c.acabou) {
      const n = c.marcha;
      const [de, ate] = [n ? MARCHAS[n - 1] : 0, MARCHAS[n] ?? 1.3];
      const f = entre((v.speed / (v.spec.max * v.vigor) - de) / (ate - de), 0, 1.15);
      const giro = n < MARCHAS.length ? 0.15 + f * 0.7 : 0.15 + f * 0.6;
      v.ronco = Math.min(1, giro);
      if (n < MARCHAS.length) {
        this.tela.regua({ nome: `${n + 1}ª MARCHA`, f: giro, faixas: [VERDE] });
        this.tela.brilha(giro >= VERDE[0] ? 'marcha' : null);
        // passou do verde: o motor corta
        if (giro > VERDE[1]) (forca *= 0.25), (topo = 1);
        if (this.tela.apertou('marcha') || this.w.apertou('KeyG')) {
          const boa = giro >= VERDE[0] && giro <= VERDE[1];
          c.marcha++;
          [c.turbo, c.turboT] = boa ? [1.35, 1.3] : giro < VERDE[0] ? [0.45, 0.9] : [0.8, 0.5];
          this.tela.grita(boa ? 'BOA!' : giro < VERDE[0] ? 'Cedo!' : 'Tarde!', boa ? '#7ce08a' : '#ff8a6a');
          this.w.ctx.audio.oneShot('click', v.position);
        }
      } else this.tela.regua(null), this.tela.botao('marcha', 'Marcha', false), this.tela.brilha(null);
    }
    this.tela.limpa();
    v.racha = { forca, topo };
  }

  // ------------------------------------------------------------------ o fim

  /** Solta tudo que a corrida prendeu. */
  private desmonta(): Corrida | null {
    const c = this.corrida;
    if (!c) return null;
    this.corrida = null;
    this.tela.fecha();
    c.v.racha = null;
    c.v.ronco = null;
    c.v.preso = false;
    for (const r of c.rivais) r.fim();
    this.trilha.caminho = null;
    this.trilha.malha.visible = false;
    this.w.mapas.minimap.rota = this.w.mapas.bigMap.rota = null;
    this.w.transito.densidade = this.densidade;
    return c;
  }
  private devolve(): void {
    const v = this.emprestado;
    this.emprestado = null;
    if (!v) return;
    if (this.w.garage.driving === v) this.w.ctx.player.standUp();
    this.w.garage.tira(v);
  }

  private termina(ganhou: boolean, recado: string): void {
    const { ctx, garage } = this.w;
    const c = this.corrida;
    if (!c) return;
    // (preso, no hospital ou fora do veículo: só desmonta)
    if (garage.driving !== c.v || this.w.crime.filmando) {
      this.desmonta();
      return;
    }
    const lugar = c.lugar;
    c.v.speed = Math.min(c.v.speed, 4);
    ocupa(2400);
    // (parado de olhar: a corrida acabou, falta voltar para a turma)
    this.corrida = { ...c, acabou: 99 };
    const fica = this.corrida;
    ctx.hud.fade('De volta para a turma...', () => {
      if (this.corrida !== fica) return;
      this.desmonta();
      const p = this.em(-16, 0.05, 2.6);
      if (garage.driving === c.v) {
        c.v.speed = 0;
        c.v.place(p, Math.PI / 2);
        ctx.player.anchor!.exit = this.em(-1.2, 0, -5.4);
        ctx.player.facing = Math.PI;
        ctx.player.standUp();
      }
      this.devolve();
      this.resultado(c, ganhou, lugar, recado);
      this.onResultado?.({ ganhou, lugar });
      this.aoCorrer?.(ganhou);
    }, 900);
  }

  private resultado(c: Corrida, ganhou: boolean, lugar: number, recado: string): void {
    const { ctx } = this.w;
    const { wallet, hud, needs, audio, player, trofeus } = ctx;
    const r = LISTA[c.classe][c.quem];
    needs?.add('diversao', ganhou ? 26 : 12);
    needs?.add('energia', -5);
    if (!ganhou) return hud.toast(recado || `${r.nome}: "${r.ganha}" Você chegou em ${lugar}º e perdeu ${brl(c.aposta)}.`, 7);
    this.vitorias++;
    this.moral = Math.min(99, this.moral + 1);
    wallet.earn(c.aposta * 2);
    audio.oneShot('moeda', player.position);
    let mais = '';
    const naVez = c.quem === this.degrau[c.classe];
    if (r.rei && !this.rei(c.classe)) {
      this.doRei[c.classe][c.tipo] = true;
      const { reta, volta } = this.doRei[c.classe];
      if (reta && volta) {
        this.degrau[c.classe]++;
        trofeus?.ganha('racha');
        this.gritaria = 12;
        ctx.radio?.conta('racha', player.position);
        mais = ` Você é o novo REI DO RACHA de ${c.classe}! A coroa já está na prateleira da sua casa.`;
      } else mais = ` Falta ganhar ${reta ? 'a volta no bairro' : 'a arrancada'} para tomar a coroa.`;
    } else if (naVez) {
      this.degrau[c.classe]++;
      mais = ` O nome foi riscado da lista! Próximo: ${LISTA[c.classe][this.degrau[c.classe]].nome}.`;
    }
    this.pinta();
    hud.toast(`${r.nome}: "${r.perde}" Você ganhou ${brl(c.aposta * 2)}.${mais}`, 9);
  }

  /** A polícia chegou: acabou a festa por hoje. */
  sujou(): void {
    const { ctx, crime } = this.w;
    const c = this.desmonta();
    this.suja = noiteDe(ctx.clock).dia;
    this.corre = 9;
    this.fugindo = true;
    const p = this.w.garage.driving?.position ?? ctx.player.position;
    if (c) ctx.wallet.earn(c.aposta);
    ctx.audio.oneShot('sirene', p);
    vibra(1, 500);
    crime.sobe(2, p.clone());
    ctx.hud.toast(`Yara: "SUJOU! Todo mundo vazando!" A polícia acabou com o racha.${c ? ' A sua aposta voltou para o bolso.' : ''} Fuja, ou vai preso!`, 7);
  }
  private daFuga(): void {
    const { crime, garage, ctx } = this.w;
    if (this.fugindo && !crime.nivel) {
      this.fugindo = false;
      if (!crime.preso && !crime.filmando) {
        this.moral = Math.min(99, this.moral + 2);
        setTimeout(() => ctx.hud.toast('Recado da Yara: "Escapou bonito! Amanhã a gente se junta de novo no mesmo lugar."', 6), 4500);
      }
    }
    // o emprestado fica com quem fugiu nele até descer e se afastar
    const v = this.emprestado;
    if (v && !this.corrida && garage.driving !== v && Math.hypot(v.position.x - ctx.player.position.x, v.position.z - ctx.player.position.z) > 25) this.devolve();
  }

  /** O que só existe enquanto a turma está lá. */
  private emVolta(dt: number): void {
    const tem = this.aberto && this.cena.distancia < 130;
    this.festa.visible = (this.aberto || this.corre > 0) && this.cena.raiz.visible;
    this.w.ctx.audio.setOn(this.som, tem);
    if (tem) {
      this.tf += dt;
      const k = 1 + Math.sin(this.tf * 13) * 0.12 + Math.sin(this.tf * 7.3) * 0.1;
      this.fogo.scale.set(k, 0.85 + Math.sin(this.tf * 9.7) * 0.2, k);
      this.fogo.rotation.y = this.tf * 2.1;
    }
    if (tem === this.parados.length > 0) return;
    const { transito } = this.w;
    if (!tem) {
      if (this.cena.distancia > 60 || this.corre <= 0) for (const p of this.parados.splice(0)) transito.tiraParado(p);
      return;
    }
    // os carros da turma, com o porta-malas aberto
    for (const [n, cor, x, z, rumo, abre] of [['golaco', '#1f8f5a', 13.2, -5.55, Math.PI / 2, 1], ['unico', '#f2c12e', -13.5, 5.5, -Math.PI / 2, 0], ['opalino', '#4a1420', 7.5, 5.4, Math.PI / 2, 0]] as [NomeFeito, string, number, number, number, number][]) {
      const p = transito.poeParado(n, cor, LARGADA + x, RUA + z, rumo, abre ? { tampa: 1 } : {});
      if (p) this.parados.push(p);
    }
  }
  private tf = 0;

  // ------------------------------------------------------------------ o resto do jogo

  linhas(marca: (p: { x: number; z: number }, texto: string) => void): Anotacao[] {
    return [{
      titulo: 'Racha da Rua dos Silos', feito: CLASSES.every((c) => this.rei(c)),
      detalhe: `${CLASSES.map((c) => `${c === 'carro' ? 'Carro' : 'Moto'}: ${this.rei(c) ? 'você é o Rei' : `próximo é ${LISTA[c][this.degrau[c]].nome}`}`).join('. ')}. Toda noite, menos quarta e domingo, das 20h às 3h, na Zona Industrial.`,
      botao: 'Me leva lá', faz: () => marca(this.noMapa, 'O racha está no mapa. Fale com a Yara, na mesa perto da lona.'),
    }];
  }
  guarda(): Dados {
    return { carro: this.degrau.carro, moto: this.degrau.moto, rei: CLASSES.flatMap((c) => [this.doRei[c].reta, this.doRei[c].volta]), vitorias: this.vitorias, moral: this.moral, viu: this.viu, suja: this.suja, noite: this.hoje.dia, corridas: this.hoje.n };
  }
  volta(d: Dados): void {
    d = dados(d);
    this.desmonta();
    this.devolve();
    this.fugindo = false;
    for (const c of CLASSES) this.degrau[c] = inteiro(d[c], 0, 0, LISTA[c].length);
    const r = lista(d.rei);
    CLASSES.forEach((c, i) => (this.doRei[c] = { reta: r[i * 2] === true, volta: r[i * 2 + 1] === true }));
    this.vitorias = inteiro(d.vitorias, 0, 0, 1e6);
    this.moral = inteiro(d.moral, 0, 0, 99);
    this.viu = d.viu === true;
    this.hoje = { dia: inteiro(d.noite, -1, -1, 1e6), n: inteiro(d.corridas, 0, 0, 99) };
    this.suja = inteiro(d.suja, -1, -1, 1e6);
    this.pinta();
  }
}
