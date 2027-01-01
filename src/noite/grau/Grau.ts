import * as THREE from 'three';
import { dados, inteiro, type Dados } from '../../core/Salvo';
import { vibra } from '../../core/Vibra';
import { cara } from '../../crime/faccao/Bonde';
import { brl } from '../../economy/Wallet';
import { DE_FORA } from '../../escola/historia/Cena';
import { Cenario, lampada, letreiro, varal } from '../../lazer/pecas';
import { CharacterModel, SENTADO } from '../../player/CharacterModel';
import type { MapServico } from '../../ui/BigMap';
import type { Anotacao } from '../../ui/Caderno';
import type { Opcao } from '../../ui/Escolha';
import { TelaDoEsporte } from '../../ui/Esporte';
import { MODELOS } from '../../vehicles/catalogo';
import { novoVeiculo } from '../../vehicles/novo';
import type { NomeFeito } from '../../vehicles/oficina';
import type { Vehicle } from '../../vehicles/Vehicle';
import type { CityData } from '../../world/city/CityData';
import type { Lampada } from '../../world/city/luz';
import { freguesLook, Pessoa } from '../../world/comercio/gente';
import { conversa, ocupa, ocupado } from '../../world/comercio/util';
import { Montagem } from '../../world/servicos/Montagem';
import { noiteDe, type Mundo } from '../mundo';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const entre = THREE.MathUtils.clamp;
const PI = Math.PI;
/** O meio da festa, na Rua da Oficina, e o trecho que vale ponto (z). */
const MEIO = { x: -300, z: 214 };
const PISTA: [number, number] = [142, 292];
/** Onde a pessoa espera o apito, antes do trecho. */
const RECUO = 15;
const ABRE = 19;
const FECHA = 23;
const RODADAS = 3;
const INSCRICAO = 500;
const PREMIOS = [[6000, 3000, 1500], [8000, 4000, 2000], [11000, 5500, 2500]];

export type Roda = 'bike' | 'moto';
const DAQUI: Record<Roda, { modelo: NomeFeito; cor: string; preco: number; topo: number; nome: string }> = {
  bike: { modelo: 'bicicleta', cor: '#e0443a', preco: 300, topo: 1, nome: 'bicicleta' },
  moto: { modelo: 'titania150', cor: '#2c63b8', preco: 800, topo: 0.5, nome: 'moto' },
};
/** Quem mais disputa, e quantos pontos costuma fazer. */
const RIVAIS: Record<Roda, [string, number][]> = {
  bike: [['Nico Rodinha', 1100], ['Duda Pedal', 1700], ['Gabiru', 2300], ['Tetê sem Freio', 2900]],
  moto: [['Juca Empina', 1200], ['Lua Cheia', 1800], ['Baixinho do Morro', 2400], ['Vento Sul', 3000]],
};
type Passo = 'pronto' | 'corre' | 'caiu' | 'fim' | 'troca' | 'nota';
interface Prova {
  roda: Roda;
  v: Vehicle;
  emprestado: boolean;
  rodada: number;
  passo: Passo;
  t: number;
  /** Ida (+z) ou volta (−z). */
  sentido: 1 | -1;
  /** Pontos desta rodada, de todas e a melhor sequência no equilíbrio (s). */
  pontos: number;
  total: number;
  seguida: number;
  melhor: number;
  caiu: boolean;
  z: number;
  /** Última vez que a torcida fez barulho. */
  grito: number;
  rivais: { nome: string; partes: number[] }[];
}

DE_FORA.push({ id: 'zoio', nome: 'Mestre Zóio', jeito: 'senhor', turma: 0, look: { skin: '#7a4a2e', hair: '#8a8a88', corpo: 'magro', rosto: 6, mustache: true }, roupa: { shirt: '#e0ab2c', stripe: '#1d1f24', estampa: 'faixa', shorts: '#2b3038', calca: true, cap: '#c62828', sandal: '#1d1d1d', tenis: true } });

export function luzesDoGrau(data: CityData): Lampada[] {
  return [[-7, -22], [7, 0], [-7, 22]].map(([x, z]) => ({ x: MEIO.x + x, z: MEIO.z + z, r: 17, k: 0.95, cor: [1, 0.8, 0.52] as [number, number, number], y: data.heightAt(MEIO.x + x, MEIO.z + z) + 3 }));
}

/** A Noite do Grau: pontos por andar numa roda só, com jurados de placa e plateia que grita e vaia. */
export class Grau {
  readonly tela: TelaDoEsporte;
  readonly noMapa: MapServico;
  /** Campeonatos ganhos em cada categoria e o recorde. */
  readonly ganhou: Record<Roda, number> = { bike: 0, moto: 0 };
  readonly recorde: Record<Roda, number> = { bike: 0, moto: 0 };
  /** Última noite em que disputou cada categoria. */
  private foi: Record<Roda, number> = { bike: -1, moto: -1 };
  private viu = false;
  prova: Prova | null = null;
  private humor: { bom: boolean; t: number } = { bom: true, t: 0 };
  private cena: Cenario;
  private t: Montagem;
  private festa = new THREE.Group();
  private placas: { m: THREE.Mesh; de: number }[] = [];
  private densidade = 1;
  private mostra: { v: Vehicle; m: CharacterModel; lado: number } | null = null;
  private som;

  constructor(private w: Mundo) {
    const { ctx, city } = w;
    this.tela = new TelaDoEsporte(w.celular);
    this.t = new Montagem(V(MEIO.x, city.data.pisoEm(MEIO.x, MEIO.z), MEIO.z));
    this.cena = new Cenario(ctx.b.scene, ctx.ix, () => w.garage.driving?.position ?? ctx.player.position, this.t.pos, 150, 'noite do grau');
    this.som = ctx.audio.loop('brega', this.em(6.4, 1, 9), 0.3, 42);
    this.arruma();
    this.gente();
    this.noMapa = { x: MEIO.x, z: MEIO.z, nome: 'Noite do Grau', cor: '#e0ab2c', aberto: () => this.aberto, hora: () => 'Quarta e domingo, das 19h às 23h' };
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
    return n.h >= ABRE && n.h < FECHA && (n.semana === 0 || n.semana === 3);
  }
  get ativo(): boolean {
    return !!this.prova;
  }

  // ------------------------------------------------------------------ a rua enfeitada

  private arruma(): void {
    const { t, festa } = this;
    const m = new Montagem(t.pos);
    const luz = new Montagem(t.pos);
    const C = (x: number, z: number) => this.alto(x, z);
    // a faixa atravessada na rua, presa em dois mastros com rodas de bicicleta na ponta
    for (const x of [-5.9, 5.9]) {
      const y = C(x, 0);
      m.haste([x, y, 0], [x, y + 6, 0], 0.07, '#c9ccd0', 8);
      for (let i = 0; i < 18; i++) {
        const [a, b] = [(i / 18) * PI * 2, ((i + 1) / 18) * PI * 2];
        m.haste([x + Math.cos(a) * 0.36, y + 6.36 + Math.sin(a) * 0.36, 0], [x + Math.cos(b) * 0.36, y + 6.36 + Math.sin(b) * 0.36, 0], 0.03, '#23262a', 5);
        if (i % 3 === 0) m.haste([x, y + 6.36, 0], [x + Math.cos(a) * 0.34, y + 6.36 + Math.sin(a) * 0.34, 0], 0.008, '#d8dade', 3);
      }
    }
    const faixa = (rumo: number) => {
      const q = letreiro(9.6, 1.1, (g, w, h) => {
        g.fillStyle = '#16171b';
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 24; i++) (g.fillStyle = i % 2 ? '#e0ab2c' : '#f4f1e8'), g.fillRect((i * w) / 24, 0, w / 24, h * 0.1), g.fillRect((i * w) / 24, h * 0.9, w / 24, h * 0.1);
        g.fillStyle = '#ffcf3a';
        g.font = `900 ${h * 0.62}px Georgia`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('NOITE DO GRAU', w / 2, h * 0.53, w * 0.9);
      }, 72);
      q.position.set(0, C(0, 0) + 5.2, rumo ? -0.02 : 0.02);
      q.position.add(t.pos);
      q.rotation.y = rumo;
      return q;
    };
    festa.add(faixa(0), faixa(PI));
    // metros riscados de giz no chão, para contar o grau
    for (let z = PISTA[0]; z <= PISTA[1]; z += 10) {
      const k = z - MEIO.z;
      const ponta = z === PISTA[0] || z === PISTA[1] - ((PISTA[1] - PISTA[0]) % 10);
      for (const x of ponta ? [-2.4, 0, 2.4] : [-3.6, 3.6]) m.caixa(ponta ? 2.35 : 0.7, 0.012, ponta ? 0.35 : 0.1, x, C(x, k) + 0.012, k, ponta ? '#ffcf3a' : '#eceae2');
    }
    // a arquibancada de paletes: três degraus
    for (let d = 0; d < 3; d++) {
      const x = -6.3 - d * 0.62;
      const y = C(-6.5, -9);
      for (let i = 0; i < 5; i++) {
        const z = -13 + i * 2.05;
        m.caixa(0.6, 0.04, 1.95, x, y + 0.38 + d * 0.4, z, ['#b08552', '#a3794a', '#bb9160'][(i + d) % 3]);
        for (const a of [-0.8, 0, 0.8]) m.caixa(0.5, 0.36 + d * 0.4, 0.1, x, y, z + a, '#7d5a34');
      }
    }
    // a mesa dos jurados, com toalha, e a placa de cada um
    const J: [number, number] = [6.5, -2];
    const yj = C(...J);
    m.caixa(0.7, 0.05, 3.4, J[0], yj + 0.72, J[1], '#f4f1e8').caixa(0.02, 0.6, 3.4, J[0] - 0.36, yj + 0.15, J[1], '#c62828');
    for (const z of [-1.55, 1.55]) m.caixa(0.6, 0.72, 0.06, J[0], yj, J[1] + z, '#8a6a44');
    for (let i = 0; i < 3; i++) {
      const z = J[1] - 1.1 + i * 1.1;
      m.caixa(0.42, 0.06, 0.42, J[0] + 0.78, yj + 0.42, z, '#e0e0dc').caixa(0.05, 0.4, 0.4, J[0] + 1, yj + 0.48, z, '#e0e0dc');
      for (const a of [-0.17, 0.17]) for (const b of [-0.17, 0.17]) m.caixa(0.03, 0.42, 0.03, J[0] + 0.78 + a, yj, z + b, '#c9c9c4');
      m.haste([J[0] + 0.1, yj + 0.77, z + 0.3], [J[0] + 0.1, yj + 0.95, z + 0.3], 0.03, '#9ad0e6', 8);
      const p = letreiro(0.42, 0.42, () => undefined, 160);
      const atras = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.44, 0.44), new THREE.MeshLambertMaterial({ color: '#8a6a44' }));
      p.rotation.y = -PI / 2;
      p.position.set(-0.012, 0, 0);
      const g = new THREE.Group() as unknown as THREE.Mesh;
      g.add(p, atras);
      g.position.copy(t.em(J[0] + 0.25, yj + 1.12, z));
      g.userData.cara = p;
      this.placas.push({ m: g, de: g.position.y });
      festa.add(g);
    }
    // a bicicleta de ponta-cabeça no conserto, com a caixa de ferramentas
    const B: [number, number] = [6.9, 15];
    const yb = C(...B);
    m.caixa(0.5, 0.2, 0.24, B[0] + 0.1, yb, B[1] + 1.3, '#c62828').haste([B[0] - 0.1, yb + 0.28, B[1] + 1.3], [B[0] + 0.3, yb + 0.28, B[1] + 1.3], 0.014, '#23262a');
    for (const z of [-0.52, 0.52]) for (let i = 0; i < 14; i++) {
      const [a, b] = [(i / 14) * PI * 2, ((i + 1) / 14) * PI * 2];
      m.haste([B[0], yb + 0.72 + Math.sin(a) * 0.31, B[1] + z + Math.cos(a) * 0.31], [B[0], yb + 0.72 + Math.sin(b) * 0.31, B[1] + z + Math.cos(b) * 0.31], 0.018, '#1c1d20', 5);
      if (i % 2 === 0) m.haste([B[0], yb + 0.72, B[1] + z], [B[0], yb + 0.72 + Math.sin(a) * 0.3, B[1] + z + Math.cos(a) * 0.3], 0.004, '#d0d2d6', 3);
    }
    for (const [a, b] of [[[0.72, -0.52], [0.3, -0.18]], [[0.72, -0.52], [0.72, -0.05]], [[0.3, -0.18], [0.72, -0.05]], [[0.72, -0.05], [0.28, 0.34]], [[0.3, -0.18], [0.28, 0.34]], [[0.72, 0.52], [0.16, 0.34]], [[0.3, -0.18], [0.06, -0.22]]]) m.haste([B[0], yb + a[0], B[1] + a[1]], [B[0], yb + b[0], B[1] + b[1]], 0.018, '#1f8f5a', 6);
    m.caixa(0.14, 0.05, 0.26, B[0], yb + 0.02, B[1] - 0.22, '#23262a').haste([B[0] - 0.28, yb + 0.1, B[1] + 0.34], [B[0] + 0.28, yb + 0.1, B[1] + 0.34], 0.016, '#23262a');
    // a caixa de som e a barraquinha de churros (o tacho e o guarda-sol)
    const S: [number, number] = [6.9, 9];
    m.caixa(0.6, 1.5, 0.9, S[0], C(...S), S[1], '#1b1c20');
    for (const [h, r] of [[0.44, 0.33], [1.08, 0.22]]) m.haste([S[0] - 0.3, C(...S) + h, S[1]], [S[0] - 0.33, C(...S) + h, S[1]], r, '#3a3d44', 16);
    const U: [number, number] = [6.7, -12];
    const yu = C(...U);
    m.caixa(0.8, 0.9, 1.5, U[0], yu, U[1], '#f2c12e').caixa(0.86, 0.05, 1.56, U[0], yu + 0.9, U[1], '#f4f1e8');
    m.haste([U[0], yu + 0.95, U[1] + 0.3], [U[0], yu + 1.12, U[1] + 0.3], 0.24, '#9aa0a6', 14).haste([U[0], yu + 1.1, U[1] + 0.3], [U[0], yu + 1.11, U[1] + 0.3], 0.21, '#d9a441', 14);
    for (let i = 0; i < 5; i++) m.haste([U[0] - 0.2, yu + 0.98 + (i % 2) * 0.04, U[1] - 0.6 + i * 0.09], [U[0] + 0.15, yu + 0.98 + (i % 2) * 0.04, U[1] - 0.6 + i * 0.09], 0.022, '#c98a3e', 6);
    m.haste([U[0] + 0.3, yu, U[1]], [U[0] + 0.3, yu + 2.5, U[1]], 0.03, '#c9ccd0');
    for (let i = 0; i < 8; i++) {
      const [a, b] = [(i / 8) * PI * 2, ((i + 1) / 8) * PI * 2];
      const P = (q: number): [number, number, number] => [U[0] + 0.3 + Math.cos(q) * 1.3, yu + 2.15, U[1] + Math.sin(q) * 1.3];
      m.pano([U[0] + 0.3, yu + 2.55, U[1]], P(a), P(b), [U[0] + 0.3, yu + 2.55, U[1]], i % 2 ? '#e0443a' : '#f4f1e8');
    }
    // lâmpadas ao longo das duas calçadas
    const cores = ['#ffe2a0', '#ffd27a', '#fff1cc'];
    for (const x of [-5.9, 5.9]) {
      let antes: [number, number, number] | null = null;
      for (const z of [-26, -13, 0, 13, 26]) {
        const y = C(x, z);
        if (z) m.haste([x, y, z], [x, y + 3.9, z], 0.05, '#6a5036');
        const p: [number, number, number] = [x, y + 3.85, z];
        if (antes) varal(m, luz, antes, p, 11, cores, 0.4);
        antes = p;
      }
    }
    festa.add(m.malha('noite do grau'));
    const acesas = luz.malha('luzes do grau', false);
    (acesas.material as THREE.Material).dispose();
    acesas.material = lampada();
    festa.add(acesas);
    festa.traverse((o) => (o.userData.sempre = true));
    this.cena.poe(festa);
    this.nota([null, null, null]);
  }

  /** O que está escrito em cada placa (e, levantada, ela sobe). */
  private nota(n: (number | null)[]): void {
    this.placas.forEach(({ m, de }, i) => {
      const k = n[i];
      const q = ((m.userData.cara as THREE.Mesh).material as THREE.MeshLambertMaterial).map as THREE.CanvasTexture;
      const c = q.image as HTMLCanvasElement;
      const g = c.getContext('2d')!;
      g.fillStyle = '#f4f1e8';
      g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = k === null ? '#b9b4a4' : k >= 8 ? '#1f8f5a' : k >= 5 ? '#c77a00' : '#c62828';
      g.font = `900 ${c.height * (k === 10 ? 0.66 : 0.8)}px Georgia`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(k === null ? '?' : String(k), c.width / 2, c.height * 0.55);
      q.needsUpdate = true;
      m.position.y = de + (k === null ? -0.12 : 0.56);
      m.updateMatrix();
    });
  }

  private gente(): void {
    const { ctx } = this.w;
    const loja = { open: true };
    const tem = () => this.aberto && this.cena.distancia < 130;
    const JE = ['rapaz', 'moça', 'rapaz', 'senhora', 'moça', 'senhor'] as const;
    // [x, z, altura do assento (0 = de pé)]
    const onde: [number, number, number][] = [[-6.3, -12.6, 0.42], [-6.92, -10.6, 0.82], [-6.3, -9.2, 0.42], [-7.54, -8, 1.22], [-6.92, -6.4, 0.82], [-6.3, -5.2, 0.42], [-6.2, 2.6, 0], [-6.4, 4.4, 0], [6.2, 5, 0], [6.3, -6.6, 0], [-6.3, 9.5, 0], [6.4, 20, 0], [-6.2, 16, 0]];
    onde.slice(0, this.w.celular ? 9 : 13).forEach(([x, z, h], i) => {
      const yaw = x < 0 ? PI / 2 : -PI / 2;
      const p = new Pessoa(ctx, loja, { look: () => freguesLook({ nome: `Plateia do grau ${i}`, jeito: JE[i % 6] }), pos: h ? this.em(x, 0, z).setY(this.em(-6.5, h, -9).y + 0.02) : this.em(x, 0, z), yaw, jeito: h ? 'sentado' : 'olha', quando: tem });
      let t = i * 1.7;
      p.manda = (m, dt) => {
        t += dt;
        if (h) m.senta();
        else m.idle(t);
        if (this.humor.t > 0 && this.humor.bom) {
          const k = Math.abs(Math.sin(t * 8.5));
          m.armL.rotation.set(-2.6 + k * 0.3, 0, 0.3);
          m.armR.rotation.set(-2.6 + k * 0.3, 0, -0.3);
          if (!h) m.hips.position.y += k * 0.05;
        } else if (this.humor.t > 0) {
          // vaia: a mão em concha na boca e o polegar para baixo
          m.armL.rotation.set(-1.35, 0, 0.2);
          m.armR.rotation.set(-2.1, 0, 0.5);
          m.elbowR.rotation.x = -1.6;
        }
        const alvo = this.prova?.v.position;
        if (alvo) m.head.rotation.y = entre(Math.atan2(Math.sin(Math.atan2(alvo.x - p.o.pos.x, alvo.z - p.o.pos.z) - yaw), Math.cos(Math.atan2(alvo.x - p.o.pos.x, alvo.z - p.o.pos.z) - yaw)), -1.1, 1.1);
      };
    });
    // os três jurados sentados atrás da mesa; na nota, levantam a placa
    (['senhora', 'rapaz', 'senhor'] as const).forEach((jeito, i) => {
      const z = -3.1 + i * 1.1;
      const p = new Pessoa(ctx, loja, { look: () => { const q = freguesLook({ nome: `Jurado do grau ${i}`, jeito }); return { ...q, outfit: { ...q.outfit, shirt: '#f4f1e8', cap: i === 1 ? '#c62828' : null } }; }, pos: this.em(7.28, 0.5, z), yaw: -PI / 2, jeito: 'sentado', quando: tem });
      p.manda = (m) => {
        m.senta();
        if (this.prova?.passo !== 'nota') return;
        m.armL.rotation.set(-2.1, 0, -0.25);
        m.armR.rotation.set(-2.1, 0, 0.25);
      };
    });
    const Z = this.em(-5.9, 0, 1);
    const mestre = new Pessoa(ctx, loja, { look: () => cara('zoio'), pos: Z, yaw: PI / 2, jeito: 'atende', quando: tem });
    const papo = conversa(ctx, 'Mestre Zóio', ['O segredo é não ter pressa. Solta, segura, solta, segura.', 'Já empinei bicicleta de carga com três botijões. Hoje a coluna cobra.', 'Capacete na cabeça e coração no lugar.', 'Quem cai e levanta pontua comigo para sempre.']);
    ctx.ix.add({ name: 'Mestre Zóio, da Noite do Grau', pos: Z.clone().setY(Z.y + 1.2), radius: 2.3, actions: () => (!mestre.aqui || this.prova || ocupado() || ctx.player.anchor || ctx.player.carregando ? [] : [{ label: 'Entrar na disputa', run: () => this.mesa() }, { label: 'Conversar', run: papo }]) });
  }

  // ------------------------------------------------------------------ inscrição

  mesa(): void {
    const { ctx, crime } = this.w;
    if (!this.w.livre()) return;
    const diz = (s: string) => `Mestre Zóio: "${s}"`;
    if (crime.nivel) return ctx.hud.toast(diz('Resolve tua vida com a polícia primeiro. Aqui é festa de família.'), 5);
    if (!this.viu) return this.explica(() => this.mesa());
    const noite = noiteDe(ctx.clock).dia;
    const linha = (r: Roda): Opcao => {
      const ja = this.foi[r] === noite;
      return { nome: `${r === 'bike' ? 'Bicicleta' : 'Moto'} · inscrição ${brl(INSCRICAO)}`, detalhe: ja ? 'Você já disputou esta hoje. Volte na próxima noite' : `Primeiro lugar: ${brl(this.premio(r, 0))}${this.recorde[r] ? ` · seu recorde: ${this.recorde[r]}` : ''}`, cor: r === 'bike' ? '#e0443a' : '#2c63b8', apagada: ja, botao: 'Entrar', faz: () => (ja ? this.mesa() : this.comQual(r)) };
    };
    ctx.escolha!.open('NOITE DO GRAU', diz(this.ganhou.bike + this.ganhou.moto ? 'Olha quem chegou! A turma treinou para te alcançar.' : 'Três passadas, três jurados e uma roda só no chão. Vai de quê?'), [linha('bike'), linha('moto'), { nome: 'Como funciona', detalhe: 'Equilíbrio, pontos e queda', cor: '#8a5ac0', botao: 'Ler', faz: () => this.explica(() => this.mesa()) }, { nome: 'Só olhar', cor: '#8a8f94', botao: 'Sair', faz: () => undefined }]);
  }
  private premio(r: Roda, lugar: number): number {
    return PREMIOS[Math.min(PREMIOS.length - 1, this.ganhou[r])][lugar] ?? 0;
  }
  private explica(depois: () => void): void {
    const tc = this.w.celular;
    this.w.ctx.escolha!.open('COMO FUNCIONA O GRAU', `1) São ${RODADAS} passadas pela rua, indo e voltando. 2) Acelere e ${tc ? 'segure o botão Grau' : 'segure G'} para levantar a roda da frente. 3) Vá apertando e soltando: o ponteiro tem que ficar no VERDE. 4) Só vale ponto com a roda no ar, e quanto mais tempo sem encostar, mais vale: a sequência multiplica. 5) Segurou demais, cai! A passada acaba e perde metade dos pontos dela. 6) No fim de cada passada os jurados levantam as placas. Quem somar mais, leva.`, [{ nome: 'Entendi!', cor: '#1f8f5a', botao: 'Continuar', faz: () => {
      this.viu = true;
      depois();
    } }]);
  }
  private comQual(r: Roda): void {
    const { ctx, garage } = this.w;
    const e = DAQUI[r];
    if (ctx.wallet.cents < INSCRICAO) return ctx.hud.toast('Mestre Zóio: "Faltou o da inscrição. É para o prêmio, não é para mim!"', 4);
    const meus = garage.list.filter((v) => this.w.meu(v) && !v.guardado && !v.parou && v.empina && (r === 'moto') === (v.kind === 'moto') && Math.hypot(v.position.x - MEIO.x, v.position.z - MEIO.z) < 90);
    ctx.escolha!.open('VAI COM QUAL?', `Só ${r === 'bike' ? 'a Magrela' : 'a Titânia 150'} levanta a roda da frente do jeito certo.`, [
      ...meus.map((v) => ({ nome: v.name, detalhe: 'Sua, e já sabe o caminho', cor: v.cor, botao: 'Essa', faz: () => this.inscreve(r, v) })),
      { nome: `${MODELOS[e.modelo].nome} do Mestre · ${brl(e.preco)}`, detalhe: 'Emprestada só para a disputa', cor: e.cor, botao: 'Pegar', faz: () => {
        if (ctx.wallet.cents < INSCRICAO + e.preco) return ctx.hud.toast('Mestre Zóio: "Falta para a inscrição e o empréstimo juntos."', 4);
        ctx.wallet.pay(e.preco);
        this.inscreve(r, null);
      } },
      { nome: 'Desistir', cor: '#8a8f94', botao: 'Voltar', faz: () => this.mesa() },
    ]);
  }
  private inscreve(r: Roda, meu: Vehicle | null): void {
    const { ctx } = this.w;
    if (ocupado() || !ctx.wallet.pay(INSCRICAO)) return;
    ocupa(2600);
    ctx.hud.fade('A rua abre passagem...', () => this.comeca(r, meu));
  }

  private novo(modelo: NomeFeito, cor: string, id: string): Vehicle {
    const v = novoVeiculo(this.w.ctx, { id, modelo, name: MODELOS[modelo].nome, color: cor, pos: this.em(0, 0.05, -70), heading: 0 });
    v.avulso = true;
    this.w.garage.add(v);
    return v;
  }

  // ------------------------------------------------------------------ a disputa

  comeca(roda: Roda, meu: Vehicle | null): void {
    const { ctx, transito } = this.w;
    this.someMostra();
    const e = DAQUI[roda];
    const v = meu ?? this.novo(e.modelo, e.cor, 'do-mestre');
    this.densidade = transito.densidade;
    transito.densidade = 0;
    transito.abreEspaco(MEIO.x, MEIO.z, 110);
    this.foi[roda] = noiteDe(ctx.clock).dia;
    const nivel = 1 + Math.min(5, this.ganhou[roda]) * 0.2;
    const rivais = RIVAIS[roda].map(([nome, n]) => ({ nome, partes: [0.9, 1, 1.1].map((k) => Math.round(((n * nivel) / RODADAS) * k * (0.9 + Math.random() * 0.2))) }));
    this.prova = { roda, v, emprestado: !meu, rodada: 0, passo: 'pronto', t: 0, sentido: 1, pontos: 0, total: 0, seguida: 0, melhor: 0, caiu: false, z: 0, grito: 0, rivais };
    this.tela.abre({ modo: 'grau', times: null, solta: true, botoes: [], sair: () => this.acaba(true) });
    this.posta();
  }
  /** Põe a pessoa montada no começo da passada. */
  private posta(): void {
    const p = this.prova!;
    const { ctx, garage, cam } = this.w;
    const z = p.sentido > 0 ? PISTA[0] - RECUO : PISTA[1] + RECUO;
    const rumo = p.sentido > 0 ? 0 : PI;
    if (garage.driving !== p.v) ctx.player.standUp();
    p.v.place(this.em(0, 0.05, z - MEIO.z), rumo);
    p.v.speed = 0;
    if (garage.driving !== p.v) p.v.enter();
    p.v.racha = { forca: 1, topo: DAQUI[p.roda].topo };
    p.v.preso = true;
    document.body.classList.remove('no-jogo');
    Object.assign(p, { passo: 'pronto', t: 0, pontos: 0, seguida: 0, melhor: 0, caiu: false, z: p.v.position.z });
    this.nota([null, null, null]);
    cam.yaw = rumo + PI;
    cam.pitch = -0.2;
    cam.snap();
  }

  update(dt: number): void {
    this.humor.t = Math.max(0, this.humor.t - dt);
    const p = this.prova;
    if (!p || !dt) return;
    const { ctx, garage } = this.w;
    const { v } = p;
    this.tela.update(dt);
    p.t += dt;
    const fora = garage.driving !== v;
    if (fora && v.caiu && p.passo === 'corre') return this.queda(p);
    if (fora && (p.passo === 'pronto' || p.passo === 'corre' || p.passo === 'fim')) return this.acaba(true);
    this.tela.tempo(`Passada ${p.rodada + 1} de ${RODADAS} · ${p.total + Math.round(p.pontos)} pontos`);
    if (p.passo === 'pronto') {
      this.tela.dica(this.w.celular ? 'Acelere e segure o botão Grau no apito' : 'No apito: W para acelerar e G para levantar');
      if (p.t < 1.8) return;
      v.preso = false;
      p.passo = 'corre';
      p.t = 0;
      this.tela.grita('VAI!', '#ffcf3a');
      ctx.audio.oneShot('apito', v.position);
      return;
    }
    if (p.passo === 'corre') return this.pontua(p, dt);
    if ((p.passo === 'caiu' || p.passo === 'fim') && p.t > (p.passo === 'caiu' ? 2.1 : 1.4)) {
      p.passo = 'troca';
      p.t = 0;
      ctx.hud.fade('Os jurados estão pensando...', () => this.prova === p && this.julga(p), 700);
      return;
    }
    if (p.passo === 'nota' && p.t > 3.4) {
      p.rodada++;
      if (p.rodada >= RODADAS) return this.acaba(false);
      p.sentido = p.sentido > 0 ? -1 : 1;
      this.posta();
    }
  }

  private pontua(p: Prova, dt: number): void {
    const { v } = p;
    const z = v.position.z;
    const andou = Math.max(0, (z - p.z) * p.sentido);
    p.z = z;
    const { ponto, cai } = v.pontoDoGrau;
    const vale = z > PISTA[0] && z < PISTA[1];
    const erro = Math.abs(v.grau - ponto) / (ponto * 0.5);
    this.tela.regua({ nome: 'EQUILÍBRIO', f: entre(v.grau / cai, 0, 1), faixas: [[(ponto * 0.84) / cai, (ponto * 1.14) / cai]] });
    if (v.grau > 0.25) {
      p.seguida += dt;
      p.melhor = Math.max(p.melhor, p.seguida);
    } else p.seguida = 0;
    const vezes = p.seguida > 6 ? 3 : p.seguida > 3 ? 2 : 1;
    if (vale && v.grau > 0.25) p.pontos += andou * 5 * entre(1.15 - erro, 0.25, 1) * vezes;
    this.tela.dica(v.grau > 0.25 ? `${p.seguida.toFixed(1).replace('.', ',')} s no grau${vezes > 1 ? ` · vale ${vezes} vezes` : ''}` : vale ? 'Levanta a roda!' : 'Pegue embalo');
    if (vezes > 1 && p.t - p.grito > 3.2) {
      p.grito = p.t;
      this.torcida(true);
      if (Math.abs(p.seguida - (vezes === 3 ? 6 : 3)) < 0.1) this.tela.grita(vezes === 3 ? 'VALE 3!' : 'VALE 2!', '#7ce08a');
    }
    const passou = p.sentido > 0 ? z > PISTA[1] : z < PISTA[0];
    // parado no meio da rua: a passada acaba sozinha
    if (!passou && p.t < 75) return;
    p.passo = 'fim';
    p.t = 0;
    p.grito = 0;
    v.preso = true;
    this.tela.regua(null);
    this.tela.grita(`${Math.round(p.pontos)} PONTOS`, '#ffcf3a');
  }
  private queda(p: Prova): void {
    p.passo = 'caiu';
    p.t = 0;
    p.caiu = true;
    p.pontos /= 2;
    this.tela.regua(null);
    this.tela.dica('Metade dos pontos desta passada foi embora');
    this.tela.grita('CAIU!', '#ff8a6a');
    this.torcida(false);
    vibra(0.9, 400);
  }
  private torcida(bom: boolean): void {
    this.humor = { bom, t: bom ? 2.6 : 3.4 };
    this.w.ctx.audio.multidao(this.t.pos, bom);
  }
  private julga(p: Prova): void {
    const n = Math.round(p.pontos);
    p.total += n;
    p.passo = 'nota';
    document.body.classList.add('no-jogo');
    p.t = 0;
    const base = entre(n / 165, 0, 10);
    const notas = [-0.5, 0.2, 0.5].map((k) => Math.round(entre(base + k, p.caiu ? 0 : 1, 10)));
    this.nota(notas);
    // todo mundo na frente da mesa, atrás da câmera
    const { garage, ctx } = this.w;
    p.v.place(this.em(-1.5, 0.05, -2), 0);
    p.v.speed = 0;
    if (garage.driving === p.v) p.v.preso = true;
    else ctx.player.standUp(), ctx.player.teleport(this.em(-3, 1, -2));
    this.torcida(base > 4);
    const lugar = this.lugar(p, p.rodada + 1);
    this.tela.tempo(`${n} pontos nesta passada · ${p.total} no total`);
    this.tela.dica(`Você está em ${lugar}º lugar`);
    this.w.ctx.audio.oneShot(base > 4 ? 'estrela' : 'erro', this.w.camera.position);
  }
  private lugar(p: Prova, ate: number): number {
    return 1 + p.rivais.filter((r) => r.partes.slice(0, ate).reduce((a, b) => a + b, 0) > p.total).length;
  }
  /** Nas notas, a câmera olha para a mesa dos jurados. */
  camera(c: THREE.PerspectiveCamera): boolean {
    const p = this.prova;
    if (p?.passo !== 'nota') return false;
    c.position.copy(this.em(3.3 - p.t * 0.12, 1.65, -2.9 + p.t * 0.2));
    c.lookAt(this.em(7, 1.25, -2));
    const f = c.aspect < 1 ? 74 : 54;
    if (c.fov !== f) (c.fov = f), c.updateProjectionMatrix();
    c.updateMatrixWorld();
    return true;
  }

  private desmonta(): Prova | null {
    const p = this.prova;
    if (!p) return null;
    this.prova = null;
    this.tela.fecha();
    p.v.racha = null;
    p.v.preso = false;
    this.w.transito.densidade = this.densidade;
    this.nota([null, null, null]);
    if (p.emprestado) {
      if (this.w.garage.driving === p.v) this.w.ctx.player.standUp();
      this.w.garage.tira(p.v);
    }
    return p;
  }
  private acaba(desistiu: boolean): void {
    const { ctx, garage, crime } = this.w;
    const p = this.desmonta();
    if (!p || crime.filmando || crime.preso) return;
    if (garage.driving === p.v || !p.emprestado) {
      if (garage.driving === p.v) ctx.player.standUp();
      p.v.place(this.em(-3.6, 0.05, 4), 0);
    }
    ctx.player.standUp();
    ctx.player.teleport(this.em(-4.3, 1, 1));
    ctx.player.facing = -PI / 2;
    this.w.cam.yaw = PI / 2;
    this.w.cam.snap();
    if (desistiu) return ctx.hud.toast('Mestre Zóio: "Já vai? A inscrição fica para o prêmio do povo."', 5);
    this.resultado(p);
  }
  private resultado(p: Prova): void {
    const { ctx } = this.w;
    const { roda } = p;
    const lista = [{ nome: 'Você', n: p.total }, ...p.rivais.map((r) => ({ nome: r.nome, n: r.partes.reduce((a, b) => a + b, 0) }))].sort((a, b) => b.n - a.n || (a.nome === 'Você' ? -1 : 1));
    const lugar = lista.findIndex((q) => q.nome === 'Você');
    const premio = this.premio(roda, lugar);
    ctx.needs?.add('diversao', lugar ? 16 : 28);
    ctx.needs?.add('energia', -8);
    const novo = p.total > this.recorde[roda];
    this.recorde[roda] = Math.max(p.total, this.recorde[roda]);
    if (premio) ctx.wallet.earn(premio), ctx.audio.oneShot('moeda', ctx.player.position);
    if (!lugar) {
      this.ganhou[roda]++;
      ctx.trofeus?.ganha('grau');
      ctx.radio?.conta('grau', ctx.player.position);
      this.torcida(true);
      this.humor.t = 9;
    }
    const fala = !lugar ? 'Ouviu esse grito? É teu. O troféu já está na tua prateleira!' : lugar < 3 ? 'Subiu no pódio! Mais um pouco de equilíbrio e o troféu é teu.' : 'O chão também ensina. Treina na rua vazia e volta.';
    ctx.escolha!.open(`${lugar + 1}º LUGAR`, `Mestre Zóio: "${fala}"${premio ? ` Prêmio: ${brl(premio)}.` : ''}${novo ? ' É o seu novo recorde!' : ''} ${lista.map((q, i) => `${i + 1}º ${q.nome}: ${q.n}`).join(' · ')}`, [{ nome: 'Valeu, Mestre!', cor: '#e0ab2c', botao: 'Continuar', faz: () => undefined }]);
  }

  // ------------------------------------------------------------------ em volta

  /** Enquanto ninguém disputa, um menino da turma passa empinando de um lado para o outro. */
  private exibe(): void {
    const q = this.mostra;
    if (!q) {
      const v = this.novo('bicicleta', '#1f8f5a', 'exibido');
      v.tranca = () => [];
      const m = new CharacterModel(freguesLook({ nome: 'Nico Rodinha', jeito: 'rapaz' }));
      const { seat } = v.spec;
      m.group.position.set(seat.x, seat.y - SENTADO, seat.z);
      v.group.add(m.group);
      m.pose('monta', 1, () => m.monta(v.feito.apoio(seat)));
      m.fazSombra(false);
      v.place(this.em(2.2, 0.05, -40), 0);
      this.mostra = { v, m, lado: 1 };
      return;
    }
    const { v } = q;
    const z = v.position.z - MEIO.z;
    const x = v.position.x - MEIO.x;
    if (z * q.lado > 44) q.lado = -q.lado;
    // (indo por uma faixa e voltando pela outra, a curva sai sozinha)
    const [ax, az] = [2.3 * q.lado, z + 5 * q.lado];
    const d = Math.atan2(ax - x, az - z) - v.heading;
    const dr = Math.atan2(Math.sin(d), Math.cos(d));
    const virando = Math.abs(dr) > 0.5;
    const eu = this.w.garage.driving?.position ?? this.w.ctx.player.position;
    const [ex, ez] = [eu.x - v.position.x, eu.z - v.position.z];
    const frente = ex * Math.sin(v.heading) + ez * Math.cos(v.heading);
    const tranca = frente > 0 && frente < 6 && Math.abs(ex * Math.cos(v.heading) - ez * Math.sin(v.heading)) < 1.3;
    v.grauFixo = !virando && !tranca && v.speed > 3 && Math.abs(z) < 34 ? v.pontoDoGrau.ponto * 0.95 : 0;
    const quer = tranca ? 0 : virando ? 2.2 : 5.2;
    v.piloto = { x: entre((-dr * 1.5) / v.spec.steer, -1, 1), y: quer < 0.1 && v.speed < 0.4 ? 0 : entre(quer - v.speed, -1, 1), hand: tranca };
    q.m.pose('monta', 1, () => q.m.monta(v.feito.apoio(v.spec.seat)));
  }
  private someMostra(): void {
    const q = this.mostra;
    this.mostra = null;
    if (!q) return;
    q.m.descarta();
    q.m.group.removeFromParent();
    this.w.garage.tira(q.v);
  }
  private emVolta(dt: number): void {
    const tem = this.aberto && this.cena.distancia < 130;
    this.festa.visible = this.aberto || !!this.prova;
    this.w.ctx.audio.setOn(this.som, tem);
    if (tem && !this.prova && this.cena.distancia < 75 && dt) this.exibe();
    else if (this.mostra && (!tem || this.prova || this.cena.distancia > 90)) this.someMostra();
  }

  linhas(marca: (p: { x: number; z: number }, texto: string) => void): Anotacao[] {
    return [{
      titulo: 'Noite do Grau', feito: this.ganhou.bike > 0 && this.ganhou.moto > 0,
      detalhe: `${(['bike', 'moto'] as Roda[]).map((r) => `${r === 'bike' ? 'Bicicleta' : 'Moto'}: ${this.ganhou[r] ? `${this.ganhou[r]} ${this.ganhou[r] > 1 ? 'vitórias' : 'vitória'}` : 'ainda sem vitória'}${this.recorde[r] ? `, recorde ${this.recorde[r]}` : ''}`).join('. ')}. Quarta e domingo, das 19h às 23h, na Rua da Oficina.`,
      botao: 'Me leva lá', faz: () => marca(this.noMapa, 'A Noite do Grau está no mapa. Fale com o Mestre Zóio, de boné vermelho.'),
    }];
  }
  guarda(): Dados {
    return { ganhou: { ...this.ganhou }, recorde: { ...this.recorde }, foi: { ...this.foi }, viu: this.viu };
  }
  volta(d: Dados): void {
    d = dados(d);
    this.desmonta();
    const [g, r, f] = [dados(d.ganhou), dados(d.recorde), dados(d.foi)];
    for (const k of ['bike', 'moto'] as Roda[]) {
      this.ganhou[k] = inteiro(g[k], 0, 0, 1e6);
      this.recorde[k] = inteiro(r[k], 0, 0, 1e6);
      this.foi[k] = inteiro(f[k], -1, -1, 1e6);
    }
    this.viu = d.viu === true;
  }
}
