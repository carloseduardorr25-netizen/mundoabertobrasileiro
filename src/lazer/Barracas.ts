import * as THREE from 'three';
import type { Casa } from '../comer/Comer';
import type { LoopSound } from '../core/Audio';
import { itemName } from '../economy/Items';
import { GENTE_DA_RUA } from '../amizade/jadeRenata';
import { lookDe } from '../escola/elenco';
import { seat, type PropCtx } from '../interaction/props';
import type { CharacterModel, Outfit } from '../player/CharacterModel';
import type { PoseAnchor } from '../player/Player';
import type { MapServico } from '../ui/BigMap';
import { banho } from '../world/casa/rotina';
import type { CityData } from '../world/city/CityData';
import { LUZ } from '../world/city/luz';
import { freguesLook, Pessoa } from '../world/comercio/gente';
import { conversa, ocupado, paga, passaTempo } from '../world/comercio/util';
import { Montagem } from '../world/servicos/Montagem';
import type { CtxServico } from '../world/servicos/Planta';
import { cadeira, Cenario, danca, dancar, deita, lampada, letreiro, mesa, palha, posta, Respingo, tablado, tabua, telhado, varal } from './pecas';
import { BARRACAS, type LugarDaBarraca } from './terreno';

const PI = Math.PI;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
type P3 = [number, number, number];
const ABRE = 8;
const FECHA = 23;

interface Jeito {
  dono: string;
  jeitoDoDono: 'senhora' | 'senhor';
  falas: string[];
  garcom: { nome: string; jeito: 'moça' | 'rapaz'; falas: string[]; roupa: Partial<Outfit> };
  plastico: [string, string];
  pintada: string;
  beira: string;
  som: 'radio' | 'reggae';
  produtos: [string, number][];
}
export const JEITO: Record<LugarDaBarraca['id'], Jeito> = {
  caju: {
    dono: 'Dona Zenaide', jeitoDoDono: 'senhora', plastico: ['#f2c12e', '#f4f1e8'], pintada: '#e8792a', beira: '#2f8f5a', som: 'radio',
    falas: ['Comecei com um isopor e duas cadeiras, meu filho. Olha agora!', 'O caju do telhado tem três metros. Dá para ver do mar!', 'Sábado e domingo tem forró com o trio. Traz alguém!', 'Peixe aqui é de hoje. De ontem, eu dou pro gato.'],
    garcom: { nome: 'Jade', jeito: 'moça', roupa: { shirt: '#f2c12e', stripe: '#2f8f5a', shorts: '#2f8f5a', estampa: 'faixa', saia: false }, falas: ['Bem-vindo à Caju de Ouro! Mesa na sombra ou no sol?', 'Cada gorjeta vai pro meu cofrinho. Um dia eu rodo esse mundo todo!', 'Se o siri falasse, ele pedia o nosso molho.'] },
    produtos: [['peixe_frito', 1200], ['peixada', 1500], ['tiragosto', 500], ['pastel', 250], ['espetinho', 300], ['melancia', 150], ['coco', 200], ['suco', 200], ['refri_lata', 180], ['agua', 120], ['cerveja', 300]],
  },
  onda: {
    dono: 'Seu Netuno', jeitoDoDono: 'senhor', plastico: ['#2f8fc4', '#f4f1e8'], pintada: '#1f8fa8', beira: '#f2f0e8', som: 'reggae',
    falas: ['O balcão é a minha jangada velha. Aposentou, mas não para de trabalhar.', 'O toboágua foi ideia do meu neto. O boleto ficou comigo.', 'Essas pranchas são dos campeões daqui. A quebrada é a minha.', 'O mar hoje tá para surfista. Para turista, tá para foto.'],
    garcom: { nome: 'Marola', jeito: 'rapaz', roupa: { shirt: '#1f8fa8', stripe: '#f4f1e8', shorts: '#23345a', estampa: 'surfe', cap: '#f2c12e' }, falas: ['Opa! Açaí, peixe ou os dois?', 'Já desceu no toboágua? Eu desço todo dia, na hora do almoço.', 'Protetor solar, hein! Eu aprendi do jeito vermelho.'] },
    produtos: [['peixe_frito', 1300], ['acai', 450], ['salgado', 200], ['pastel', 250], ['pizza', 300], ['sorvete', 250], ['coco', 200], ['suco', 200], ['caldo_cana', 200], ['refri_lata', 180], ['agua', 120], ['cerveja', 320]],
  },
};
const FREGUES: [string, 'senhora' | 'senhor' | 'moça' | 'rapaz'][] = [['Neuma', 'senhora'], ['Valdir', 'senhor'], ['Aline', 'moça'], ['Beto', 'rapaz'], ['Cida', 'senhora'], ['Ricardo', 'rapaz'], ['Joana', 'moça'], ['Osmar', 'senhor']];

/** Uma barraca grande de praia: palhoça, mesas, cozinha, chuveirão, música e as três coisas só dela. */
export class Barraca {
  readonly cena: Cenario;
  readonly casa: Casa;
  readonly j: Jeito;
  readonly t: Montagem;
  private luz = lampada();
  private som: LoopSound;
  private gotas: THREE.LineSegments | null = null;
  private banhando = false;
  readonly abre: () => void;
  /** Quem dança quando o trio toca. */
  readonly y: number;
  descendo: Toboagua | null = null;
  readonly garcom: Pessoa;

  constructor(private c: () => CtxServico, data: CityData, readonly l: LugarDaBarraca) {
    const ctx = c();
    const j = (this.j = JEITO[l.id]);
    const y = (this.y = data.heightAt(l.x, l.z));
    const t = (this.t = new Montagem(V(l.x, y, l.z), l.giro));
    this.cena = new Cenario(ctx.b.scene, ctx.ix, () => ctx.player.position, t.pos, 260, l.nome);
    const [mx, mz] = [26, 26];
    this.casa = { raiz: ctx.b.scene, chao: y + 0.12, area: [l.x - mx, l.z - mz, l.x + mx, l.z + mz], balcao: t.em(0, 0.12, -2.9), quem: j.garcom.nome, roupa: j.garcom.roupa, cadeiras: [] };
    const nomes = Object.fromEntries(j.produtos.map(([id]) => [id, itemName(id)]));
    this.abre = () => ctx.panel.open({
      title: l.nome.toUpperCase(), seller: j.dono, greeting: 'Pode escolher, que a cozinha é ligeira!', placeId: `barraca_${l.id}`,
      products: j.produtos.map(([id, preco]) => ({ id, nome: nomes[id], preco })), wallet: ctx.wallet, fiadoLimit: 0, names: nomes, mesa: ctx.comer.mesa(this.casa, true),
    });
    this.estrutura();
    this.cozinha();
    this.mesas();
    this.chuveirao();
    if (l.id === 'caju') this.caju();
    else this.onda();
    this.cena.poe(t.malha(l.nome));
    this.som = ctx.audio.loop(j.som, t.em(-8.8, 1.6, -4.6), 0.5, 34);

    // quem trabalha
    const loja = this.loja;
    const dono = new Pessoa(ctx, loja, { look: () => { const q = freguesLook({ nome: j.dono, jeito: j.jeitoDoDono }); return { ...q, outfit: { ...q.outfit, cap: '#f4f1e8', shirt: j.pintada, avental: '#f4f1e8' } as Outfit }; }, pos: t.em(0.6, 0.12, -4.9), yaw: l.giro, jeito: 'atende' });
    const papo = conversa(ctx, j.dono, j.falas);
    this.ponto(j.dono, 0.6, 1.3, -3.6, 1.7, () => (dono.aqui ? [{ label: 'Pedir', run: this.abre }, { label: 'Conversar', run: papo }] : []));
    this.garcom = new Pessoa(ctx, loja, { look: () => this.lookDoGarcom(), pos: t.em(3.4, 0.12, 6.2), yaw: l.giro + 0.3, jeito: 'atende' });
    const papo2 = conversa(ctx, j.garcom.nome, j.garcom.falas);
    this.ponto(j.garcom.nome, 3.4, 1.3, 6.2, 1.6, () => (this.garcom.aqui ? this.acoesDoGarcom?.() ?? [{ label: 'Pedir', run: this.abre }, { label: 'Conversar', run: papo2 }] : []));
    ctx.ix.onUpdate((dt) => this.update(dt));
  }
  /** Outra parte do jogo pode cuidar da conversa de quem serve as mesas. */
  acoesDoGarcom: (() => { label: string; run: () => void }[]) | null = null;
  lookDoGarcom() {
    if (this.l.id === 'caju') return lookDe(GENTE_DA_RUA[0]);
    const { garcom } = this.j;
    const q = freguesLook(garcom);
    return { ...q, outfit: { ...q.outfit, cap: null, ...garcom.roupa } };
  }

  get aberta(): boolean {
    const h = this.c().clock.hour;
    return h >= ABRE && h < FECHA;
  }
  readonly loja = ((b: Barraca) => ({ get open() { return b.aberta; } }))(this);
  /** O trio toca sábado e domingo de tarde, e toda noite de sexta. */
  get trio(): boolean {
    const { hour: h, weekday: d } = this.c().clock;
    return this.l.id === 'caju' && ((d === 0 || d === 6 ? h >= 12 && h < 21 : false) || (d === 5 && h >= 18 && h < 22.5));
  }

  private ponto(nome: string, x: number, y: number, z: number, raio: number, acoes: () => { label: string; run: () => void }[]): void {
    this.c().ix.add({ name: nome, pos: this.t.em(x, y, z), radius: raio, actions: () => (ocupado() || this.descendo || this.c().player.carregando ? [] : acoes()) });
  }
  private bate(w: number, h: number, d: number, x: number, y: number, z: number, ry = 0): void {
    const p = this.t.em(x, y + h / 2, z);
    this.c().b.physics.addStaticBox([w, h, d], [p.x, p.y, p.z], this.l.giro + ry);
  }
  private malha(g: THREE.BufferGeometry, m: THREE.Material, nome: string): THREE.Mesh {
    const o = new THREE.Mesh(g, m);
    o.name = nome;
    o.position.copy(this.t.pos);
    o.rotation.y = this.l.giro;
    o.castShadow = true;
    this.cena.poe(o);
    return o;
  }
  private junta(gs: THREE.BufferGeometry[]): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    for (const [n, k] of [['position', 3], ['normal', 3], ['uv', 2]] as const) {
      const a: number[] = [];
      for (const q of gs) for (const x of q.attributes[n].array) a.push(x);
      g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
    }
    return g;
  }

  /** O tablado, as colunas de coqueiro, o telhado de palha, o varal e o nome. */
  private estrutura(): void {
    const { t, j } = this;
    this.malha(this.junta([tablado(23, 0.3, 14, 0, -0.18, 0.4), tablado(4, 0.14, 0.5, 0, -0.1, 7.6), tablado(4, 0.14, 0.5, 9, -0.1, 7.6)]), tabua(), 'tablado');
    this.bate(23, 0.3, 14, 0, -0.18, 0.4);
    for (const x of [-10.8, -5.4, 0, 5.4, 10.8]) for (const z of [-5.9, 1, 6.8]) {
      if (z < 5 && x === 0) continue;
      t.haste([x, 0, z], [x, 3.0, z], 0.13, '#7a5a3a', 8);
      for (const q of [0.5, 1.1, 1.7, 2.3]) t.haste([x, q, z], [x, q + 0.05, z], 0.142, '#5f4328', 8);
      // mão francesa
      if (z > 5) t.haste([x, 2.2, z], [x, 2.9, z + 0.8], 0.05, '#7a5a3a').haste([x, 2.2, z], [x + 0.7, 2.95, z], 0.05, '#7a5a3a');
      const p = t.em(x, 1.5, z);
      this.c().b.physics.addStaticCylinder(0.14, 3, [p.x, p.y, p.z]);
    }
    for (const z of [-5.9, 1, 6.8]) t.haste([-11.4, 2.98, z], [11.4, 2.98, z], 0.09, '#6a4a2e', 6);
    for (const x of [-10.8, -5.4, 0, 5.4, 10.8]) { const X = Math.max(-6.9, Math.min(6.9, x)); t.haste([x, 2.95, -6.4], [X, 5.4, 0.4], 0.055, '#6a4a2e').haste([x, 2.95, 7.2], [X, 5.4, 0.4], 0.055, '#6a4a2e'); }
    this.malha(this.junta([telhado(12.9, 8.1, 7, 2.95, 5.7, 0, 0.4)]), palha(), 'telhado de palha');
    // a beira pintada
    for (const [x0, x1] of [[-11.4, -2.2], [2.2, 6.8]] as const) {
      for (let x = x0; x <= x1; x += 1.15) t.haste([x, 0.1, 7.25], [x, 0.85, 7.25], 0.03, j.beira);
      t.caixa(x1 - x0, 0.06, 0.1, (x0 + x1) / 2, 0.85, 7.25, j.pintada);
      this.bate(x1 - x0, 0.9, 0.08, (x0 + x1) / 2, 0, 7.25);
    }
    // varal de lâmpadas
    const luz = new Montagem(t.pos, t.giro);
    const cores = ['#ffd27a', '#ff9a5a', '#ffe9a8', '#8fe0b0', '#ffd27a', '#ff8a8a'];
    for (let i = 0; i < 4; i++) varal(t, luz, [-10.8 + i * 5.4, 2.85, 6.8], [-5.4 + i * 5.4, 2.85, 6.8], 8, cores), varal(t, luz, [-10.8 + i * 5.4, 2.85, 1], [-5.4 + i * 5.4, 2.85, 1], 7, cores);
    const ml = luz.malha('lâmpadas', false);
    ml.material = this.luz;
    this.cena.poe(ml);
    // o nome em cima da entrada
    const s = letreiro(6.4, 1.25, (g, w, h) => {
      g.fillStyle = this.l.id === 'caju' ? '#7a3f1c' : '#14506a';
      g.fillRect(0, 0, w, h);
      g.fillStyle = this.l.id === 'caju' ? '#f6c33a' : '#f4f1e4';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `900 ${h * 0.6}px Georgia`;
      g.fillText(this.l.id === 'caju' ? 'Caju de Ouro' : 'Onda Boa', w / 2, h * 0.42, w * 0.92);
      g.font = `700 ${h * 0.2}px Arial`;
      g.fillStyle = '#ffffff';
      g.fillText(this.l.id === 'caju' ? 'PEIXE · FORRÓ · REDE NA SOMBRA' : 'PEIXE · AÇAÍ · TOBOÁGUA', w / 2, h * 0.84, w * 0.9);
      g.strokeStyle = j.pintada;
      g.lineWidth = h * 0.06;
      g.strokeRect(3, 3, w - 6, h - 6);
    });
    for (const [z, r] of [[8.62, 0], [8.56, PI]] as const) {
      const q = r ? s.clone() : s;
      q.position.copy(t.em(0, 3.55, z));
      q.rotation.y = t.giro + r;
      this.cena.poe(q);
    }
    for (const x of [-2.9, 2.9]) t.haste([x, 2.95, 6.8], [x, 4.15, 8.58], 0.04, '#5f4328');
  }

  private cozinha(): void {
    const { t, j } = this;
    const [L, F] = ['#f0e8d6', '#8a5a34'];
    t.caixa(9, 2.9, 0.14, 0, 0.1, -6.4, L);
    for (const s of [-1, 1]) t.caixa(0.14, 2.9, 2.7, s * 4.5, 0.1, -5.05, L), this.bate(0.16, 2.9, 2.7, s * 4.5, 0, -5.05);
    this.bate(9, 2.9, 0.16, 0, 0, -6.4);
    // (azulejo até o meio, só na parede do fundo)
    for (let i = 0; i < 22; i++) for (let k = 0; k < 3; k++) if ((i + k) % 2) t.caixa(0.4, 0.4, 0.02, -4.2 + i * 0.4, 1.0 + k * 0.4, -6.32, j.pintada);
    if (this.l.id === 'caju') {
      t.caixa(9, 0.95, 0.5, 0, 0.1, -3.7, j.pintada).caixa(9.2, 0.07, 0.7, 0, 1.05, -3.7, F);
      for (let i = 0; i < 9; i++) t.caixa(0.5, 0.6, 0.03, -4 + i, 0.25, -3.44, i % 2 ? '#f6c33a' : '#f4ead0');
    } else {
      // o balcão é uma jangada velha, de lado
      t.caixa(8.2, 0.55, 0.62, 0, 0.3, -3.7, '#f4f1e4').caixa(8.4, 0.13, 0.66, 0, 0.72, -3.7, '#c9493a').caixa(8.7, 0.07, 0.8, 0, 1.0, -3.7, F);
      for (const s of [-1, 1]) t.pano([s * 4.1, 0.3, -3.4], [s * 4.75, 0.98, -3.68], [s * 4.75, 0.98, -3.72], [s * 4.1, 0.3, -4.0], '#f4f1e4').pano([s * 4.1, 0.85, -3.38], [s * 4.8, 1.02, -3.69], [s * 4.8, 1.02, -3.71], [s * 4.1, 0.85, -4.02], '#c9493a');
      for (const x of [-2.6, 2.6]) t.haste([x, 0.1, -4.4], [x, 0.2, -3.1], 0.11, F, 8);
      t.haste([3.6, 1.05, -3.7], [3.2, 3.0, -3.7], 0.05, F);
      t.pano([3.55, 1.25, -3.68], [1.1, 1.5, -3.6], [2.0, 2.1, -3.64], [3.3, 2.8, -3.68], '#f0e6cc');
    }
    this.bate(9, 1.05, 0.6, 0, 0, -3.7);
    // fogão, geladeira, pia, prateleira e panelas
    t.caixa(1.5, 0.85, 0.6, -2.9, 0.1, -6.0, '#c9ced2').caixa(1.5, 0.04, 0.6, -2.9, 0.95, -6.0, '#2a2d31');
    for (const [x, r, c] of [[-3.3, 0.17, '#9aa0a4'], [-2.5, 0.2, '#8a4a26']] as const) t.haste([x, 1.0, -6], [x, 1.24, -6], r, c, 12).haste([x, 1.24, -6], [x, 1.26, -6], r * 1.05, '#6a7074', 12);
    t.caixa(0.9, 1.9, 0.65, 3.7, 0.1, -5.98, '#d8352a').caixa(0.78, 1.3, 0.02, 3.7, 0.6, -5.65, '#cfe4ea');
    for (let k = 0; k < 3; k++) for (let i = 0; i < 6; i++) t.haste([3.42 + i * 0.11, 0.72 + k * 0.42, -5.62], [3.42 + i * 0.11, 0.98 + k * 0.42, -5.62], 0.035, ['#2f6b3a', '#e8792a', '#5a3212', '#d9c04a'][(i + k) % 4], 6);
    t.caixa(2, 0.9, 0.55, 0.6, 0.1, -6.02, '#e2ddd0').caixa(2, 0.05, 0.58, 0.6, 1.0, -6.02, '#8a8f94');
    t.caixa(4.4, 0.05, 0.28, -0.6, 2.3, -6.2, F);
    for (let i = 0; i < 12; i++) t.haste([-2.6 + i * 0.36, 2.35, -6.2], [-2.6 + i * 0.36, 2.62 + (i % 3) * 0.03, -6.2], 0.045, ['#c9493a', '#f2c12e', '#2f8f5a', '#e8e4da', '#5a3212'][i % 5], 7);
    // em cima do balcão: coco gelado, limão e o pote
    for (let i = 0; i < 5; i++) t.bola(0.13, -3.9 + i * 0.27, 1.24, -3.65 - (i % 2) * 0.1, i % 2 ? '#5f9a35' : '#4f8a35', 1.1, 1);
    t.haste([2.4, 1.1, -3.7], [2.4, 1.36, -3.7], 0.09, '#e6f0f2', 10).haste([2.4, 1.36, -3.7], [2.4, 1.4, -3.7], 0.095, '#c8262b', 10);
    // a lousa do dia
    const s = letreiro(1.5, 1.0, (g, w, h) => {
      g.fillStyle = '#23382c';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#8a5a34';
      g.lineWidth = 12;
      g.strokeRect(0, 0, w, h);
      g.fillStyle = '#f4f1e4';
      g.textAlign = 'center';
      g.font = `700 ${h * 0.15}px Georgia`;
      g.fillText('HOJE TEM', w / 2, h * 0.22);
      g.font = `600 ${h * 0.115}px Arial`;
      g.textAlign = 'left';
      j.produtos.slice(0, 4).forEach(([id, p], i) => {
        g.fillStyle = i % 2 ? '#f6d98a' : '#f4f1e4';
        g.fillText(itemName(id), w * 0.08, h * (0.42 + i * 0.15), w * 0.62);
        g.fillText((p / 100).toFixed(2).replace('.', ','), w * 0.74, h * (0.42 + i * 0.15), w * 0.2);
      });
    });
    s.position.copy(t.em(-5.35, 1.75, -3.62));
    s.rotation.y = t.giro;
    this.cena.poe(s);
    t.caixa(1.56, 1.06, 0.05, -5.35, 1.22, -3.66, F).haste([-5.95, 0, -3.66], [-5.95, 1.3, -3.66], 0.03, F).haste([-4.75, 0, -3.66], [-4.75, 1.3, -3.66], 0.03, F);
    // as caixas de som
    for (const x of [-9.6, -8.0]) {
      t.caixa(0.62, 1.15, 0.5, x, 0.12, -5.1, '#1d1f22');
      for (const [yy, r] of [[0.45, 0.22], [0.95, 0.13]]) t.haste([x, yy + 0.12, -4.86], [x, yy + 0.12, -4.83], r, '#3a3f45', 14).haste([x, yy + 0.12, -4.84], [x, yy + 0.12, -4.815], r * 0.4, '#9aa0a4', 10);
      this.bate(0.62, 1.2, 0.5, x, 0, -5.1);
    }
  }

  private mesas(): void {
    const { t, j } = this;
    const ctx = this.c();
    const come = () => (ocupado() ? [] : [...(this.aberta ? [{ label: 'Pedir o cardápio', run: this.abre }] : []), { label: 'Comer da sacola', run: () => ctx.openBag?.() }]);
    let i = 0;
    for (const z of [-0.9, 3.9]) for (const x of [-8.4, -4.2, 0, 4.2, 8.4]) {
      if (this.l.id === 'caju' && z < 0 && x < -8) continue;
      const k = i++;
      mesa(t, x, z, j.plastico[1], 0.12);
      this.bate(0.84, 0.76, 0.84, x, 0.12, z);
      const gente = k % 3 === 1;
      if (gente || k % 4 === 0) posta(t, x, z, k, 0.12);
      for (let q = 0; q < 4; q++) {
        const a = (q * PI) / 2;
        const [u, v, ry] = [Math.sin(a) * 0.78, Math.cos(a) * 0.78, a + PI];
        cadeira(t, x + u, z + v, ry, j.plastico[0], 0.12);
        const onde = t.em(x + u, 0.12 + 0.46, z + v);
        if (gente && q % 2 === 0) {
          const [nome, jeito] = FREGUES[(k + q / 2 + (this.l.id === 'onda' ? 3 : 0)) % FREGUES.length];
          new Pessoa(ctx, this.loja, { look: () => freguesLook({ nome: `${nome} da praia`, jeito }), pos: onde, yaw: t.giro + ry, jeito: q ? 'come' : 'sentado', quando: () => ctx.clock.hour < 21.5 });
          continue;
        }
        this.casa.cadeiras.push({ pos: onde, yaw: t.giro + ry, alto: this.y + 0.12 + 0.76, longe: 0.48 });
        seat(ctx, 'Cadeira da barraca', onde, t.giro + ry, come, 'Sentar à mesa', -0.66);
      }
    }
  }

  /** O chuveirão: duas duchas num muro baixo, com ralo de pedra. */
  private chuveirao(): void {
    const { t, j } = this;
    const ctx = this.c();
    const [X, Z] = [14.6, 2];
    t.caixa(3, 0.08, 2.4, X, -0.02, Z, '#b8b2a4').caixa(3, 2.2, 0.16, X, 0.05, Z - 1.1, j.pintada).caixa(3.1, 0.1, 0.24, X, 2.25, Z - 1.1, j.beira);
    for (let i = 0; i < 7; i++) for (let k = 0; k < 4; k++) if ((i + k) % 2) t.caixa(0.4, 0.4, 0.02, X - 1.2 + i * 0.4, 0.35 + k * 0.4, Z - 1.01, '#f4f1e8');
    this.bate(3, 2.3, 0.18, X, 0, Z - 1.1);
    for (const s of [-0.75, 0.75]) {
      t.haste([X + s, 0.05, Z - 0.98], [X + s, 2.5, Z - 0.98], 0.03, '#c9ced2').haste([X + s, 2.5, Z - 0.98], [X + s, 2.5, Z - 0.35], 0.03, '#c9ced2').haste([X + s, 2.5, Z - 0.35], [X + s, 2.42, Z - 0.35], 0.12, '#aab0b4', 12);
      t.haste([X + s - 0.07, 1.15, Z - 0.93], [X + s + 0.07, 1.15, Z - 0.93], 0.02, '#c8262b');
    }
    const n = 46;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    this.gotas = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#dff2fa', transparent: true, opacity: 0.75 }));
    this.gotas.position.copy(t.em(X - 0.75, 0, Z - 0.35));
    this.gotas.visible = this.gotas.frustumCulled = false;
    this.cena.raiz.add(this.gotas);
    this.ponto('Chuveirão', X - 0.75, 1.2, Z - 0.2, 1.5, () => (ctx.player.anchor ? [] : [{ label: 'Tomar uma chuveirada', run: () => {
      const pe = t.em(X - 0.75, 0.07, Z - 0.42);
      banho(ctx, pe, t.giro, t.em(X - 0.75, 0.05, Z + 1.3), (liga) => (this.banhando = liga), () => {
        ctx.needs?.add('higiene', 30);
        ctx.needs?.add('calor', -45);
        ctx.needs?.add('diversao', 4);
        ctx.hud.toast('Chuveirada gelada! Tirou o sal e a areia. Para ficar cheiroso de verdade, só o banho de casa.', 5);
      });
    } }]));
  }

  // ------------------------------------------------------------ só da Caju de Ouro

  private caju(): void {
    const { t } = this;
    const ctx = this.c();
    // 1) o caju gigante em cima do telhado
    const perfil: [number, number][] = [[0, 0], [0.55, 0.04], [0.95, 0.35], [1.06, 0.85], [0.98, 1.4], [0.72, 1.95], [0.5, 2.15], [0, 2.2]];
    const fruta = new THREE.LatheGeometry(perfil.map(([r, y]) => new THREE.Vector2(r, y)), 20);
    const cor: number[] = [];
    const [a, b] = [new THREE.Color('#e0442a'), new THREE.Color('#f6b52a')];
    for (let i = 0; i < fruta.attributes.position.count; i++) a.clone().lerp(b, THREE.MathUtils.smoothstep(fruta.attributes.position.getY(i), 0.3, 1.9)).toArray(cor, i * 3);
    fruta.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
    const grupo = new THREE.Group();
    const c = new THREE.Mesh(fruta, new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: '#7a5a3a' }));
    // (a castanha é um rim: um arco grosso que afina nas pontas)
    const arco = new THREE.TorusGeometry(0.34, 0.25, 10, 16, PI * 1.05);
    const castanha = new THREE.Mesh(arco, new THREE.MeshPhongMaterial({ color: '#8a8266', shininess: 40 }));
    castanha.scale.set(1.15, 1, 0.9);
    castanha.rotation.z = -0.25;
    castanha.position.y = 2.42;
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), castanha.material); p.position.set(s * 0.34, 0, 0); castanha.add(p); }
    grupo.add(c, castanha);
    grupo.position.copy(t.em(0, 5.45, 0.4));
    grupo.rotation.set(0, t.giro, 0.12);
    grupo.traverse((q) => (q.castShadow = true));
    this.cena.poe(grupo);

    // 2) o palco do trio pé de serra
    const X = -8.9;
    this.malha(this.junta([tablado(3.6, 0.28, 2.3, X, 0.12, -2.6)]), tabua(), 'palquinho');
    this.bate(3.6, 0.4, 2.3, X, 0, -2.6);
    const trio: { nome: string; jeito: string; x: number; toca: (m: CharacterModel, tt: number) => void; coisa: THREE.Object3D; cap: string }[] = [
      { nome: 'Gonzaguinha da Sanfona', jeito: 'senhor', x: 0, coisa: sanfona(), cap: '#8a5a2e', toca: (m, tt) => { const f = 0.08 + Math.sin(tt * 3.7) * 0.07; m.pega([0.3 + f, 1.2, 0.3], [-0.24, 1.2, 0.3]); } },
      { nome: 'Mestre Zabumba', jeito: 'rapaz', x: -1.15, coisa: zabumba(), cap: '#8a5a2e', toca: (m, tt) => { const k = Math.max(0, Math.sin(tt * 7.4)); m.pega([0.24, 1.1 + Math.max(0, Math.sin(tt * 14.8)) * 0.06, 0.34], [-0.14, 1.26 + k * 0.1, 0.42]); } },
      { nome: 'Tonha do Triângulo', jeito: 'moça', x: 1.15, coisa: triangulo(), cap: '#8a5a2e', toca: (m, tt) => m.pega([0.1, 1.42, 0.34], [-0.05 - Math.abs(Math.sin(tt * 14.8)) * 0.05, 1.27, 0.36]) },
    ];
    for (const q of trio) {
      const pos = t.em(X + q.x, 0.4, -2.7);
      const p = new Pessoa(ctx, this.loja, { look: () => { const l = freguesLook({ nome: q.nome, jeito: q.jeito }); return { ...l, outfit: { ...l.outfit, estampa: 'botoes', shirt: '#b5522a', stripe: '#f6c33a', shorts: '#4a3a2a', saia: false, cap: q.cap } }; }, pos, yaw: t.giro + 0.25, jeito: 'atende', quando: () => this.trio });
      q.coisa.position.copy(pos);
      q.coisa.rotation.y = t.giro + 0.25;
      this.cena.poe(q.coisa);
      let tt = 0;
      p.manda = (m, dt) => {
        tt += dt;
        m.idle(tt);
        const s = Math.sin(tt * 3.7);
        m.spine.rotation.z = s * 0.05;
        m.kneeL.rotation.x = Math.max(0, s) * 0.3;
        m.legL.rotation.x = -Math.max(0, s) * 0.15;
        q.toca(m, tt);
        q.coisa.userData.toca?.(tt);
      };
      ctx.ix.onUpdate(() => (q.coisa.visible = p.aqui));
    }
    // quem dança na frente
    for (let i = 0; i < 4; i++) {
      const [nome, jeito] = FREGUES[(i * 3 + 2) % 8];
      const p = new Pessoa(ctx, this.loja, { look: () => freguesLook({ nome: `${nome} do forró`, jeito }), pos: t.em(-10 + (i >> 1) * 1.9, 0.12, i % 2 ? 0.55 : 1.35), yaw: t.giro + (i % 2 ? 0 : PI), jeito: 'olha', quando: () => this.trio });
      let tt = i >> 1;
      p.manda = (m, dt) => danca(m, (tt += dt), (i >> 1) * 1.7);
    }
    this.ponto('Forró do trio', -8.6, 1.2, -0.7, 2, () => (this.trio && !ctx.player.anchor ? [{ label: 'Dançar um forró', run: () => dancar(ctx, t.em(-8.1, 0.12, 0.9), t.giro + PI, 'Suou a camisa! O sanfoneiro até piscou para você.') }] : []));

    // 3) o redário entre os coqueiros, do lado da sombra
    const RX = -15.4;
    for (const [i, z] of [-4.2, -1.2, 1.8, 4.8].entries()) {
      for (const s of [-1, 1]) {
        t.haste([RX + s * 1.75, -0.2, z], [RX + s * 1.75, 2.35, z], 0.085, '#7a5a3a', 8);
        const p = t.em(RX + s * 1.75, 1.1, z);
        ctx.b.physics.addStaticCylinder(0.1, 2.3, [p.x, p.y, p.z]);
      }
      const [A, B] = [['#c9403a', '#f4ead0'], ['#3a6ab0', '#f4ead0'], ['#e8b02a', '#c9403a'], ['#3a9a6a', '#f4ead0']][i];
      const N = 12;
      const em = (k: number, v: number): P3 => { const q = k * 2 - 1; const aberta = 1 - Math.abs(q) ** 3; return [RX + q * 1.3, 0.55 + 0.95 * q * q + Math.abs(v) * 0.24 * aberta, z + v * 0.42 * aberta]; };
      for (let k = 0; k < N; k++) for (const [v0, v1] of [[-1, -0.4], [-0.4, 0.4], [0.4, 1]]) t.pano(em(k / N, v0), em((k + 1) / N, v0), em((k + 1) / N, v1), em(k / N, v1), k % 2 ? A : B);
      for (const s of [-1, 1]) for (const v of [-0.6, 0, 0.6]) t.haste(em(s < 0 ? 0 : 1, v), [RX + s * 1.72, 1.95, z], 0.008, '#efe6d0', 3);
      const meio = t.em(RX, 0.62, z);
      deita(ctx, 'Rede da barraca', meio, t.giro + PI / 2, t.em(RX, 0.02, z + 0.95), () => (ocupado() ? [] : [{ label: 'Cochilar na sombra', run: () => passaTempo(ctx, 'O vento balança a rede...', 60, 12, () => (ctx.needs?.add('energia', 16), ctx.needs?.add('calor', -12), 'Que sono bom! O barulho do mar faz milagre.')) }]));
    }
    // o teto do redário
    this.malha(this.junta([telhado(2.5, 6.4, 0.2, 2.3, 3.5, RX, 0.3, 0.25)]), palha(), 'teto do redário');
  }

  // ------------------------------------------------------------ só da Onda Boa

  private onda(): void {
    const { t } = this;
    const ctx = this.c();
    // 1) o toboágua com a piscininha
    const tobo = new Toboagua(ctx, this);
    this.ponto('Toboágua', tobo.entra.x, tobo.entra.y, tobo.entra.z, 1.9, () => (this.aberta && !ctx.player.anchor ? [{ label: 'Descer no toboágua (R$ 2,00)', run: () => paga(ctx, 'Seu Netuno', 200) && tobo.comeca() }] : []));

    // 2) o muro das pranchas
    const X = -14.6;
    t.caixa(5.2, 0.1, 0.1, X, 0.55, -4.2, '#8a5a34').caixa(5.2, 0.1, 0.1, X, 1.5, -4.2, '#8a5a34');
    for (const s of [-2.5, 0, 2.5]) t.haste([X + s, -0.1, -4.3], [X + s, 1.8, -4.3], 0.06, '#7a5a3a');
    this.bate(5.2, 1.7, 0.3, X, 0, -4.25);
    const pranchas: [string, string][] = [['#f2c12e', '#c9493a'], ['#f4f1e8', '#1f8fa8'], ['#2f8f5a', '#f4f1e8'], ['#e8792a', '#f4f1e8'], ['#f4f1e8', '#c9493a'], ['#1f5fae', '#f2c12e']];
    pranchas.forEach(([c1, c2], i) => {
      const x = X - 2.1 + i * 0.84;
      const meia = (k: number) => 0.27 * Math.sin(Math.min(1, k * 1.12 + 0.05) * PI) ** 0.6;
      const H = i === 4 ? 1.35 : 2.15 + (i % 3) * 0.14;
      for (let k = 0; k < 10; k++) {
        const [k0, k1] = [k / 10, (k + 1) / 10];
        const [w0, w1] = [meia(k0), meia(k1)];
        const P = (u: number, kk: number, f: number): P3 => [x + u, 0.02 + kk * H, -4.02 - kk * 0.12 + f];
        for (const [f, c0] of [[0.03, c1], [-0.03, c1]] as const) {
          t.pano(P(-w0, k0, f), P(-0.045, k0, f), P(-0.045, k1, f), P(-w1, k1, f), c0).pano(P(0.045, k0, f), P(w0, k0, f), P(w1, k1, f), P(0.045, k1, f), c0);
          t.pano(P(-0.045, k0, f), P(0.045, k0, f), P(0.045, k1, f), P(-0.045, k1, f), c2);
        }
        t.pano(P(w0, k0, 0.03), P(w0, k0, -0.03), P(w1, k1, -0.03), P(w1, k1, 0.03), c2).pano(P(-w0, k0, 0.03), P(-w0, k0, -0.03), P(-w1, k1, -0.03), P(-w1, k1, 0.03), c2);
      }
    });
    this.ponto('Pranchas dos campeões', X, 1.2, -3.6, 1.8, () => [{ label: 'Olhar', run: () => ctx.hud.toast('Cada prancha tem um nome e um ano. A quebrada diz: "Netuno, 1979. A onda ganhou."', 5) }]);

    // 3) as espreguiçadeiras na areia, com guarda-sol
    for (let i = 0; i < 4; i++) {
      const [x, z] = [-15 + (i % 2) * 2.6, 2.4 + (i >> 1) * 4.4];
      const c0 = ['#1f8fa8', '#e8792a', '#f2c12e', '#c9493a'][i];
      for (const u of [-0.3, 0.3]) for (const v of [-0.85, 0.05, 0.85]) t.caixa(0.05, 0.3, 0.05, x + u, 0, z + v, '#f4f1e8');
      for (const u of [-0.3, 0.3]) t.caixa(0.05, 0.05, 1.3, x + u, 0.28, z + 0.3, '#f4f1e8');
      t.pano([x - 0.28, 0.33, z - 0.34], [x + 0.28, 0.33, z - 0.34], [x + 0.28, 0.33, z + 0.95], [x - 0.28, 0.33, z + 0.95], c0);
      t.pano([x - 0.28, 0.33, z - 0.34], [x + 0.28, 0.33, z - 0.34], [x + 0.28, 0.42, z - 0.98], [x - 0.28, 0.42, z - 0.98], c0);
      deita(ctx, 'Espreguiçadeira', t.em(x, 0.34, z), t.giro, t.em(x + 0.8, 0.02, z), () => (ocupado() || ctx.clock.hour > 17 || ctx.clock.hour < 6 ? [] : [{ label: 'Tomar sol', run: () => passaTempo(ctx, 'Solzinho no rosto...', 45, 16, () => (ctx.needs?.add('calor', 14), ctx.needs?.add('energia', 6), 'Ficou com a marca da bermuda. Agora pede um coco!')) }]));
      if (i % 2) continue;
      t.haste([x + 1.3, -0.3, z - 0.4], [x + 1.3, 2.35, z - 0.4], 0.03, '#f4f1e8');
      for (let k = 0; k < 8; k++) {
        const [a0, a1] = [(k / 8) * PI * 2, ((k + 1) / 8) * PI * 2];
        const p = (a: number): P3 => [x + 1.3 + Math.cos(a) * 1.35, 2.05, z - 0.4 + Math.sin(a) * 1.35];
        const cume: P3 = [x + 1.3, 2.5, z - 0.4];
        t.pano(p(a0), p(a1), cume, cume, k % 2 ? c0 : '#f4f1e8');
      }
      const q = t.em(x + 1.3, 1, z - 0.4);
      ctx.b.physics.addStaticCylinder(0.05, 2, [q.x, q.y, q.z]);
    }
  }

  private update(dt: number): void {
    const ctx = this.c();
    const d = this.cena.distancia;
    const toca = this.aberta && d < 60;
    ctx.audio.setOn(this.som, toca);
    if (d > this.cena.longe) return;
    // de dia a lâmpada fica quase branca; de noite acende
    const k = LUZ.lamp.value;
    this.luz.color.setScalar(0.55 + 0.75 * k);
    const g = this.gotas!;
    g.visible = this.banhando;
    if (g.visible && dt > 0) {
      const a = g.geometry.attributes.position as THREE.BufferAttribute;
      const tt = performance.now() / 1000;
      for (let i = 0; i < a.count / 2; i++) {
        const f = (tt * 1.9 + i * 0.137) % 1;
        const [x, z] = [Math.cos(i * 2.4) * 0.1 * (0.6 + f), Math.sin(i * 2.4) * 0.1 * (0.6 + f)];
        a.setXYZ(i * 2, x, 2.42 - f * 2.35, z);
        a.setXYZ(i * 2 + 1, x, 2.42 - f * 2.35 - 0.13, z);
      }
      a.needsUpdate = true;
    }
    this.descendo?.update(dt);
  }
}

// ------------------------------------------------------------------ instrumentos

function sanfona(): THREE.Group {
  const g = new THREE.Group();
  const m = (c: string) => new THREE.MeshLambertMaterial({ color: c });
  const dir = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.4, 0.2), m('#a8221a'));
  const teclas = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.34, 0.06), m('#f4f1e8'));
  teclas.position.set(-0.06, 0, 0.1);
  dir.add(teclas);
  const esq = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.38, 0.19), m('#a8221a'));
  const fole = new THREE.Group();
  for (let i = 0; i < 9; i++) { const q = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.37 - (i % 2) * 0.03, 0.18 - (i % 2) * 0.03), m(i % 2 ? '#2a2420' : '#d8c8a0')); q.position.x = (i + 0.5) / 9; fole.add(q); }
  g.add(dir, esq, fole);
  const poe = (f: number) => {
    dir.position.set(-0.17, 1.18, 0.26);
    esq.position.set(0.2 + f, 1.18, 0.26);
    fole.position.set(-0.13, 1.18, 0.26);
    fole.scale.x = 0.3 + f;
  };
  poe(0.08);
  g.userData.toca = (t: number) => poe(0.08 + Math.sin(t * 3.7) * 0.07);
  return g;
}
function zabumba(): THREE.Group {
  const t = new Montagem(V(), 0);
  t.haste([0, 0.98, 0.2], [0, 0.98, 0.46], 0.25, '#b5652a', 18).haste([0, 0.98, 0.455], [0, 0.98, 0.47], 0.235, '#f0e4c8', 18);
  for (const z of [0.21, 0.45]) t.haste([0, 0.98, z - 0.012], [0, 0.98, z + 0.012], 0.262, '#4a2a14', 18);
  t.haste([-0.14, 1.28, 0.44], [-0.03, 1.06, 0.5], 0.014, '#8a5a34').bola(0.045, -0.03, 1.06, 0.5, '#e8dcc0');
  const g = new THREE.Group();
  g.add(t.malha('zabumba'));
  return g;
}
function triangulo(): THREE.Group {
  const t = new Montagem(V(), 0);
  const [a, b, c]: P3[] = [[0.1, 1.38, 0.38], [0.2, 1.2, 0.38], [0.0, 1.2, 0.38]];
  t.haste(a, b, 0.01, '#d0d4d8').haste(b, c, 0.01, '#d0d4d8').haste(c, a, 0.01, '#d0d4d8').haste([-0.07, 1.25, 0.37], [0.06, 1.28, 0.38], 0.007, '#d0d4d8');
  const g = new THREE.Group();
  g.add(t.malha('triângulo'));
  return g;
}

// ------------------------------------------------------------------ o toboágua

/** A torre, a calha em curva, a piscininha e a descida (sentado, com respingo no fim). */
class Toboagua {
  private curva: THREE.CatmullRomCurve3;
  readonly entra = V(17.1, 1.2, -8.1);
  private k = 0;
  private v = 0;
  private fase: 'sobe' | 'desce' | 'agua' = 'sobe';
  private ancora: PoseAnchor | null = null;
  private respingo: Respingo;

  constructor(private ctx: PropCtx, private b: Barraca) {
    const { t } = b;
    const P = (x: number, y: number, z: number) => V(x, y, z);
    this.curva = new THREE.CatmullRomCurve3([P(16.3, 4.35, -9.6), P(16.3, 4.15, -8.2), P(16.0, 3.3, -6.2), P(14.9, 2.55, -4.9), P(13.6, 2.0, -5.6), P(13.4, 1.55, -7.6), P(14.4, 1.1, -9.4), P(14.9, 0.95, -10.4), P(14.9, 0.85, -11.6)], false, 'catmullrom', 0.5);
    const AZ = '#1f9fd0';
    // a calha: fundo redondo e as duas beiras
    const N = 46;
    const M = 8;
    const ponto = (i: number, j: number): P3 => {
      const c = this.curva.getPointAt(i / N);
      const d = this.curva.getTangentAt(i / N);
      const l = V(d.z, 0, -d.x).normalize();
      const a = PI + (j / M) * PI;
      return [c.x + l.x * Math.cos(a) * 0.5, c.y + Math.sin(a) * 0.34 + 0.3, c.z + l.z * Math.cos(a) * 0.5];
    };
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) t.pano(ponto(i, j), ponto(i + 1, j), ponto(i + 1, j + 1), ponto(i, j + 1), j === 3 || j === 4 ? '#8fdcf2' : AZ);
    for (let i = 0; i < N; i++) for (const j of [0, M]) t.haste(ponto(i, j), ponto(i + 1, j), 0.045, '#f2c12e', 5);
    // pés da calha
    for (const k of [0.3, 0.45, 0.62, 0.78, 0.92]) {
      const c = this.curva.getPointAt(k);
      t.haste([c.x, -0.2, c.z], [c.x, c.y - 0.03, c.z], 0.06, '#f4f1e8', 8);
      const q = t.em(c.x, c.y / 2, c.z);
      ctx.b.physics.addStaticCylinder(0.08, c.y, [q.x, q.y, q.z]);
    }
    // a torre com escada
    for (const x of [15.6, 17.0]) for (const z of [-10.6, -9.2]) t.haste([x, -0.2, z], [x, 5.3, z], 0.07, '#7a5a3a', 8);
    t.caixa(1.7, 0.1, 1.7, 16.3, 4.15, -9.9, '#a97b4b');
    for (const z of [-10.7]) for (const y of [4.7, 5.1]) t.haste([15.6, y, z], [17, y, z], 0.03, '#f2c12e');
    for (const x of [15.55, 17.05]) for (const y of [4.7, 5.1]) t.haste([x, y, -10.6], [x, y, -9.2], 0.03, '#f2c12e');
    for (let i = 0; i < 12; i++) t.caixa(0.7, 0.05, 0.24, 17.75, 0.3 + i * 0.35, -7.0 - i * 0.24, '#a97b4b');
    for (const s of [-0.38, 0.38]) t.haste([17.75 + s, 0.05, -6.8], [17.75 + s, 4.25, -9.75], 0.05, '#7a5a3a').haste([17.75 + s, 1.0, -6.8], [17.75 + s, 5.15, -9.75], 0.03, '#f2c12e');
    const q = t.em(16.7, 2.1, -9.3);
    ctx.b.physics.addStaticBox([2.9, 4.2, 3], [q.x, q.y, q.z], t.giro);
    // a piscininha
    const [px, pz] = [14.9, -13.3];
    for (let i = 0; i < 22; i++) {
      const [a0, a1] = [(i / 22) * PI * 2, ((i + 1) / 22) * PI * 2];
      const p = (a: number, r: number, y: number): P3 => [px + Math.cos(a) * r, y, pz + Math.sin(a) * r];
      const cor = i % 2 ? '#2f8fc4' : '#f4f1e8';
      t.pano(p(a0, 2.35, -0.1), p(a1, 2.35, -0.1), p(a1, 2.3, 0.62), p(a0, 2.3, 0.62), cor).pano(p(a0, 2.1, 0.1), p(a1, 2.1, 0.1), p(a1, 2.14, 0.62), p(a0, 2.14, 0.62), '#8fd0ea').pano(p(a0, 2.3, 0.62), p(a1, 2.3, 0.62), p(a1, 2.14, 0.62), p(a0, 2.14, 0.62), '#f2c12e');
    }
    const w = t.em(px, 0.3, pz);
    ctx.b.physics.addStaticCylinder(2.34, 0.7, [w.x, w.y, w.z]);
    const agua = new THREE.Mesh(new THREE.CircleGeometry(2.12, 24).rotateX(-PI / 2), new THREE.MeshPhongMaterial({ color: '#3fb4d8', transparent: true, opacity: 0.86, shininess: 120, specular: '#ffffff' }));
    agua.position.copy(t.em(px, 0.5, pz));
    b.cena.poe(agua);
    this.respingo = new Respingo(b.cena.raiz);
  }

  comeca(): void {
    const { ctx, b } = this;
    const { t } = b;
    b.descendo = this;
    this.fase = 'sobe';
    this.k = this.v = 0;
    ctx.audio.oneShot('moeda', ctx.player.feet());
    const cena = {
      poe: (raiz: THREE.Object3D, modelo: THREE.Object3D, look: CharacterModel, dt: number) => {
        const p = V();
        let yaw = t.giro;
        let tomba = 0;
        if (this.fase === 'sobe') {
          // a escada
          const k = Math.min(1, this.k);
          p.set(17.75, 0.15 + k * 4.15, -6.9 - k * 2.85);
          yaw += PI;
          look.walk(this.k * 26);
        } else if (this.fase === 'desce') {
          const c = this.curva.getPointAt(Math.min(1, this.k));
          const d = this.curva.getTangentAt(Math.min(1, this.k));
          p.copy(c);
          p.y += 0.06;
          yaw += Math.atan2(d.x, d.z);
          tomba = -0.28 + Math.asin(THREE.MathUtils.clamp(-d.y, -1, 1)) * 0.8;
          look.senta();
          look.legL.rotation.x = look.legR.rotation.x = -1.5;
          look.kneeL.rotation.x = look.kneeR.rotation.x = 0.1;
          look.armL.rotation.set(-2.7, 0, 0.35);
          look.armR.rotation.set(-2.7, 0, -0.35);
          p.y -= 0.42;
        } else {
          p.set(14.9, -0.12 - Math.max(0, 0.5 - this.k) * 0.9, -13.2);
          yaw += PI;
          look.idle(this.k * 3);
          look.armL.rotation.x = look.armR.rotation.x = -2.6;
        }
        raiz.position.copy(t.em(p.x, p.y, p.z));
        modelo.rotation.set(tomba, yaw, 0, 'YXZ');
        void dt;
      },
      mira: () => { const c = this.fase === 'sobe' ? V(17.2, 2.4, -8.5) : this.fase === 'desce' ? this.curva.getPointAt(Math.min(1, this.k)) : V(14.9, 1, -13.2); return t.em(c.x, c.y + 0.6, c.z); },
    };
    this.ancora = { kind: 'sit', pos: t.em(16.3, 4.3, -9), yaw: t.giro, exit: t.em(11.9, 0.03, -12.2), locked: true, cena: () => cena as never };
    ctx.player.takePose(this.ancora);
  }
  update(dt: number): void {
    const { ctx, b } = this;
    if (!dt) return;
    this.respingo.update(dt);
    if (this.fase === 'sobe') {
      this.k += dt / 2.2;
      if (this.k >= 1.05) (this.fase = 'desce'), (this.k = 0), (this.v = 0.12), ctx.audio.oneShot('apito', ctx.player.feet());
    } else if (this.fase === 'desce') {
      this.v = Math.min(0.42, this.v + dt * 0.16);
      this.k += this.v * dt;
      if (this.k >= 1) {
        this.fase = 'agua';
        this.k = 0;
        this.respingo.solta(b.t.em(14.9, 0.5, -13.2));
        ctx.audio.oneShot('bump', ctx.player.feet());
        ctx.audio.oneShot('flush', ctx.player.feet());
      }
    } else if ((this.k += dt) > 1.7) {
      b.descendo = null;
      ctx.player.standUp();
      ctx.needs?.add('diversao', 14);
      ctx.needs?.add('calor', -30);
      ctx.needs?.add('energia', -3);
      ctx.hud.toast('UHUUU! De novo! De novo!', 4);
      return;
    }
  }
}

/** As duas barracas e o lugar delas no mapa. */
export class Barracas {
  readonly lista: Barraca[];
  readonly noMapa: MapServico[];
  constructor(c: () => CtxServico, data: CityData) {
    this.lista = BARRACAS.map((l) => new Barraca(c, data, l));
    this.noMapa = this.lista.map((b) => { const p = b.t.em(0, 0, 9.5); return { x: p.x, z: p.z, nome: b.l.nome, cor: b.j.pintada, aberto: () => b.aberta, hora: () => 'Todo dia, das 8h às 23h' }; });
  }
  get ativo(): boolean {
    return this.lista.some((b) => b.descendo);
  }
}
