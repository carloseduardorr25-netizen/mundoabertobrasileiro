import * as THREE from 'three';
import { arCondicionado, gondola } from '../../world/dentro/comercio';
import type { Molde } from '../../world/dentro/molde';
import { QUADRO, balanca, balcao, caixaRegistradora, estante, etiquetas, lixeira, quadro } from '../../world/dentro/moveis';
import { SORTIMENTO, enche, pacote, pet } from '../../world/dentro/produtos';
import { armarios, balcaoRefrigerado, carnes, caixoteDeFruta, palete } from '../../world/dentro/servicos';
import type { Planta } from '../../world/servicos/Planta';
import { FARDA, dono, fala, vende } from '../../world/servicos/usos';
import type { Pessoa } from '../../world/comercio/gente';
import { freguesLook } from '../../world/comercio/gente';
import { BALDE, CAIXAS, CHEIA, CORREDORES, DIVISA, FILEIRA, FRUTAS, GERENTE, GONDOLAS, GONDOLA_Z, LUGARES, MEIA, PALETE, PILHA, PONTO, PRODUTOS, VAGA_Z, frente, vagaX, type Produto } from './dados';

const PI = Math.PI;
const YS = [0.14, 0.5, 0.86, 1.22];
const PAPELAO = ['#c69a63', '#b98a52', '#d2ab78'];

/** Uma unidade de um produto, em pé, com a frente em +z. */
function unidade(m: Molde, p: Produto, x: number, y: number, z: number, inteira = false): void {
  if (p.tipo === 'pet') pet(m, p.rotulo, x, y, z, p.h, p.liquido, inteira);
  else if (!inteira) pacote(m, p.rotulo, x, y, z, p.w, p.h, p.d);
  else for (const l of [0, 1]) m.em(x, y, z, l * PI, () => pacote(m, p.rotulo, 0, 0, 0, p.w, p.h, p.d));
}

/** Caixa de papelão com o rótulo do produto na frente e em cima (sempre com o mesmo número de pedaços). */
export function caixaDe(m: Molde, p: Produto, x: number, y: number, z: number, i = 0): void {
  const [w, h, d] = [0.44, 0.31, 0.36];
  m.mat('compensado');
  m.bloco([w, h, d], [x, y, z], PAPELAO[i % 3], { faces: 'ftdec', tapa: false });
  m.mat('pacotes', p.rotulo);
  const f = z + d / 2 + 0.004;
  m.quad([x - 0.075, y + 0.02, f], [x + 0.075, y + 0.02, f], [x + 0.075, y + h - 0.02, f], [x - 0.075, y + h - 0.02, f], '#ffffff');
  const c = y + h + 0.004;
  m.quad([x - 0.07, c, z + 0.14], [x + 0.07, c, z + 0.14], [x + 0.07, c, z - 0.14], [x - 0.07, c, z - 0.14], '#ffffff');
}

/** Punhado de fruta num saquinho, para a balança. */
function fruta(m: Molde, k: number): void {
  const { id, cor } = FRUTAS[k];
  m.mat('liso', 0, { brilho: 0.3 });
  if (id === 'banana') {
    for (let i = 0; i < 5; i++) m.em(0, 0, (i - 2) * 0.035, (i - 2) * 0.1, () => m.cano([[-0.11, 0.03, 0], [-0.05, 0.075, 0], [0.03, 0.08, 0], [0.11, 0.04, 0]], 0.02, cor, 6));
    return;
  }
  const r = id === 'batata' ? 0.042 : 0.046;
  for (const [x, y, z] of [[-0.05, 0, -0.045], [0.05, 0, -0.045], [0, 0, 0.045], [0.09, 0, 0.04], [-0.08, 0, 0.045], [0.01, 0.07, 0]]) m.torno([[r * 0.35, 0.1 * r], [r * 0.95, r * 0.7], [r * 0.9, r * 1.35], [r * 0.3, r * 1.85], [0.001, r * 1.85]], [x, y, z], cor, 9);
}

/** Uma seção da gôndola: quantas unidades tem agora. */
export class Secao {
  private n = CHEIA;
  constructor(
    readonly p: Produto,
    readonly i: number,
    readonly malha: THREE.Mesh,
  ) {}
  get tem(): number {
    return this.n;
  }
  set tem(n: number) {
    this.n = THREE.MathUtils.clamp(Math.round(n), 0, CHEIA);
    const g = this.malha.geometry;
    g.setDrawRange(0, ((g.index?.count ?? 0) / CHEIA) * this.n);
    this.malha.visible = this.n > 0;
  }
}

/** Placas da loja numa figura só (uma malha para todas). */
function placas(p: Planta, lista: { t: string; s?: string; x: number; y: number; z: number; ry: number; w: number; h: number; fundo: string; letra: string }[]): THREE.Mesh {
  const [cw, ch] = [256, 64];
  const c = document.createElement('canvas');
  c.width = cw * 4;
  c.height = ch * Math.ceil(lista.length / 4);
  const g = c.getContext('2d')!;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  lista.forEach((q, i) => {
    const [x, y] = [(i % 4) * cw, Math.floor(i / 4) * ch];
    g.fillStyle = q.fundo;
    g.fillRect(x, y, cw, ch);
    g.strokeStyle = q.letra;
    g.lineWidth = 3;
    g.strokeRect(x + 4, y + 4, cw - 8, ch - 8);
    g.fillStyle = q.letra;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `bold ${q.s ? 30 : 34}px 'Arial Narrow', Arial, sans-serif`;
    g.fillText(q.t, x + cw / 2, y + (q.s ? 24 : ch / 2 + 2), cw - 20);
    if (q.s) {
      g.font = 'bold 19px Arial, sans-serif';
      g.fillText(q.s, x + cw / 2, y + 48, cw - 20);
    }
    const o = p.em(q.x, q.y, q.z);
    const a = p.e * q.ry;
    const [cx, sx] = [Math.cos(a), -Math.sin(a)];
    const k = pos.length / 3;
    for (const [u, v] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) {
      pos.push(o.x + u * q.w * cx, o.y + v * q.h, o.z + u * q.w * sx);
      uv.push((x + (u + 0.5) * cw) / c.width, 1 - (y + (0.5 - v) * ch) / c.height);
    }
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const malha = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: t }));
  p.raiz.add(malha);
  return malha;
}

/**
 * O supermercado por dentro: a loja na frente, o estoque no fundo. As 12 seções do meio têm produto
 * de verdade, que o freguês leva e o funcionário repõe.
 */
export class Loja {
  readonly secoes: Secao[] = [];
  /** Caixas guardadas de cada produto. */
  private pilhas: THREE.Mesh[] = [];
  readonly estoque: number[] = PRODUTOS.map(() => PILHA);
  /** Uma caixa de cada produto, para levar nos braços. */
  readonly naMao: THREE.Mesh[] = [];
  /** Uma unidade de cada produto e de cada fruta, para a esteira do caixa. */
  readonly soltos: THREE.Mesh[] = [];
  readonly frutas: THREE.Mesh[] = [];
  readonly entrega: THREE.Mesh;
  readonly poca: THREE.Mesh;
  readonly rodo: THREE.Mesh;
  /** Cestinha de compras (o meio dela é a alça). */
  readonly cesta: THREE.Mesh;
  readonly moca: Pessoa;
  readonly gerente: { nome: string };
  /** Em turno: some quem só enfeita a loja. */
  emTurno = false;

  constructor(readonly p: Planta) {
    const { m, vidro } = p;
    const { W, H } = p.o;
    const { sala } = p;
    const calma = () => !this.emTurno;
    const movel = (x: number, y: number, z: number, ry: number, fn: (t: Molde) => void): THREE.Mesh => {
      const o = p.em(x, y, z);
      const q = sala.movel([o.x, o.y, o.z], (t) => t.em(0, 0, 0, p.e * ry, () => fn(t)));
      p.raiz.add(q);
      return q;
    };

    // ---------- caixas na frente: esteira, leitor e a banca das sacolas
    const abre = vende(p, p.em(-2, 1, -2.6));
    for (const [i, x] of CAIXAS.x.entries()) {
      p.movel(x, CAIXAS.z, PI / 2, [CAIXAS.comp, 0.92, 0.75], () => {
        balcao(m, CAIXAS.comp, 0.75, 0.88, ['compensado', '#e8e4da'], ['liso', '#5a5e64'], { friso: '#d6322a' });
        // (a planta pode estar espelhada: a esteira fica sempre para o fundo da loja)
        const q = -0.17 * p.e;
        m.mat('borracha');
        m.bloco([1.36, 0.012, 0.5], [0.7 * p.e, 0.88, 0.06], '#24262a', { faces: 'fdec', tapa: false });
        m.mat('inox');
        m.bloco([0.34, 0.016, 0.5], [q, 0.88, 0.06], '#dfe3e6', { faces: 'fdec', tapa: false });
        m.mat('liso', 0, { brilho: 0.6 });
        m.bloco([0.2, 0.004, 0.2], [q, 0.896, 0.06], '#14181c', { faces: 'c', tapa: false });
        for (const s of [-1, 1]) m.quad([q + s * 0.06 - 0.008, 0.901, 0.13], [q + s * 0.06 + 0.008, 0.901, 0.13], [q + s * 0.06 + 0.008, 0.901, -0.01], [q + s * 0.06 - 0.008, 0.901, -0.01], '#d8322a');
        m.em(-0.56 * p.e, 0.88, -0.2, PI, () => caixaRegistradora(m));
      });
      if (i === 1) p.poe(x - 0.16, CAIXAS.z + 0.95, -PI / 2, () => balanca(m, '#d9dde0'), 0.88);
    }
    this.moca = dono(p, -4.15, -2.6, FARDA('#ffffff', '#d6322a'), PI / 2);
    p.fregues(CAIXAS.x[1] - 0.85, -2.7, PI / 2, 'olha', 0, calma);
    fala(p, -3.1, -2.6, () => (this.moca.aqui ? [{ label: 'Comprar', run: abre }] : []), 1.7);

    // ---------- gôndolas: as seções de trabalho ficam nos três corredores do meio
    for (const [i, x] of GONDOLAS.entries()) {
      p.movel(x, GONDOLA_Z, PI / 2, [MEIA * 2, 1.6, 0.72], () =>
        gondola(m, MEIA * 2, 1.6, (l) => {
          estante(m, MEIA * 2, 0.34, 1.58, YS, 'liso', '#eef0ee', { divisorias: 1 });
          const trabalha = LUGARES.some((q) => q.g === i && q.lado === (l ? -1 : 1));
          YS.forEach((y, k) => {
            if (!trabalha) enche(m, SORTIMENTO[(['perfumaria', 'mercearia', 'limpeza', 'refris'] as const)[(i + k) % 4]], -2.32, 2.32, y + 0.026, 0.04, 90 + i * 11 + l * 5 + k, 0.05);
            etiquetas(m, -2.3, 2.3, y + 0.012, 0.163, trabalha ? 16 : 9);
          });
        }),
      );
    }
    for (const [i, prod] of PRODUTOS.entries()) {
      const l = LUGARES[i];
      const malha = movel(GONDOLAS[l.g], 0, GONDOLA_Z + l.meia * 1.18, (l.lado * PI) / 2, (t) => {
        for (const y of YS) for (let c = 0; c < FILEIRA; c++) unidade(t, prod, -0.93 + c * 0.266, y + 0.026, 0.2);
      });
      malha.name = `seção ${prod.id}`;
      this.secoes.push(new Secao(prod, i, malha));
    }

    // ---------- frios no fundo da loja e a horta do lado
    for (let i = 0; i < 6; i++) this.geladeira(-6.2 + i * 1.3, DIVISA.z + 0.46);
    p.movel(3.35, DIVISA.z + 0.55, 0, [2.6, 1.2, 0.8], () => balcaoRefrigerado(m, vidro, 2.6, () => carnes(m, 2.4)), true);
    for (const [i, f] of [['#f2d03a', '#e8c22a'], ['#ee8a24', '#d9742a'], ['#cf2f22', '#d94a2a'], ['#b98f55', '#a87f48'], ['#5a9a3a', '#7ab04a']].entries()) {
      const z = -5.4 - i * 1.25;
      p.movel(-W / 2 + 0.5, z, PI / 2, [1.1, 0.85, 0.8], () => m.em(0, 0.35, 0, 0, () => caixoteDeFruta(m, 1.1, 0.8, 0.42, f, 0.055)));
      p.poe(-W / 2 + 0.5, z, PI / 2, () => { m.mat('madeira'); m.bloco([1.0, 0.35, 0.7], [0, 0, 0], '#8a6238', { faces: 'ftde' }); });
    }
    for (let i = 0; i < 3; i++) p.fregues([-2.8, 0.1, 5.5][i], [-6.9, -9.0, -7.8][i], [PI / 2, -PI / 2, PI / 2][i], 'olha', 0, calma);
    p.poe(-W / 2 + 0.01, -3.0, PI / 2, () => arCondicionado(m), 2.7);

    // ---------- gerente na mesinha da entrada
    p.movel(GERENTE.x, GERENTE.z - 0.75, 0, [1.1, 0.95, 0.5], () => balcao(m, 1.1, 0.5, 0.95, ['compensado', '#e8e4da'], ['liso', '#d6322a']));
    p.poe(W / 2 - 0.012, GERENTE.z, -PI / 2, () => quadro(m, QUADRO.relogio, 0.5, 0.5), 2.0);
    const homem = p.s.id % 2 === 1;
    this.gerente = { nome: homem ? 'Seu Arnaldo' : 'Dona Marlene' };
    p.pessoa(() => {
      const l = freguesLook({ nome: this.gerente.nome, jeito: homem ? 'senhor' : 'senhora' });
      l.outfit = { ...l.outfit, ...FARDA('#f2f2ee', '#1f4f94'), cap: null };
      return l;
    }, GERENTE.x - 0.2, GERENTE.z - 1.25, 0, 'atende');

    // ---------- parede do estoque, com a passagem de tiras de plástico
    const parede = (x0: number, x1: number, y0 = 0) => p.movel((x0 + x1) / 2, DIVISA.z, 0, [x1 - x0, H - y0, 0.2], () => {
      m.mat('tinta');
      if (y0) m.bloco([x1 - x0, H - y0, 0.2], [0, y0, 0], '#f7f6f0', { faces: 'ftb' });
      else {
        m.bloco([x1 - x0, 2.3, 0.2], [0, 0, 0], '#ffffff', { faces: 'ftde' });
        m.bloco([x1 - x0, H - 2.3, 0.2], [0, 2.3, 0], '#f7f6f0', { faces: 'ftde' });
      }
    });
    parede(-W / 2, DIVISA.porta0);
    parede(DIVISA.porta1, W / 2);
    p.poe((DIVISA.porta0 + DIVISA.porta1) / 2, DIVISA.z, 0, () => {
      m.mat('tinta');
      m.bloco([DIVISA.porta1 - DIVISA.porta0, H - 2.35, 0.2], [0, 2.35, 0], '#f7f6f0', { faces: 'ftb' });
      m.mat('liso', 0, { brilho: 0.4 });
      // (as tiras do meio ficam puxadas para o lado: dá para ver que é passagem)
      for (const x of [-0.7, -0.6, -0.5, 0.5, 0.6, 0.7]) m.bloco([0.09, 2.2, 0.01], [x, 0.14, 0], '#cfdfe2', { faces: 'ft', tapa: false });
    });
    p.solido(DIVISA.porta1 - DIVISA.porta0, H - 2.35, 0.2, (DIVISA.porta0 + DIVISA.porta1) / 2, DIVISA.z, 0, 2.35);

    // ---------- estoque
    for (let i = 0; i < 4; i++) {
      const x = vagaX(1 + i * 3);
      p.movel(x, VAGA_Z, 0, [2.94, 2.1, 0.5], () => {
        m.mat('liso', 0, { brilho: 0.25 });
        for (const q of [-1.45, -0.5, 0.5, 1.45]) for (const z of [-0.21, 0.21]) m.bloco([0.05, 2.1, 0.05], [q, 0, z], '#2c5a9a', { faces: 'ftde', tapa: false });
        for (const y of [0.1, 1.12, 2.02]) m.bloco([2.94, 0.05, 0.48], [0, y, 0], '#e07b1f', { faces: 'ftcb' });
      });
    }
    for (const [i, prod] of PRODUTOS.entries()) {
      const malha = movel(vagaX(i), 0, VAGA_Z, 0, (t) => {
        for (let k = 0; k < PILHA; k++) caixaDe(t, prod, (k % 2 ? 0.232 : -0.232), k < 4 ? 0.16 + Math.floor(k / 2) * 0.32 : 1.18, 0.0, k + i);
      });
      malha.name = `estoque ${prod.id}`;
      this.pilhas.push(malha);
    }
    p.movel(PALETE.x, PALETE.z, 0, [1.1, 0.13, 0.95], () => palete(m, 0, '#b98a52', false));
    this.entrega = movel(PALETE.x, 0.13, PALETE.z, 0, (t) => {
      for (const [k, [x, y, z, i]] of [[-0.26, 0, -0.2, 0], [0.26, 0, -0.2, 6], [-0.26, 0, 0.22, 8], [0.26, 0, 0.22, 4], [-0.1, 0.32, 0.0, 10]].entries()) caixaDe(t, PRODUTOS[i], x, y, z, k);
    });
    this.entrega.visible = false;
    // o portão da carga, na parede do lado
    p.poe(W / 2 - 0.02, PALETE.z, -PI / 2, () => {
      m.mat('liso', 0, { brilho: 0.3 });
      for (let k = 0; k < 11; k++) m.bloco([2.2, 0.23, 0.03 + (k % 2) * 0.012], [0, 0.02 + k * 0.24, 0], k % 2 ? '#9aa3a8' : '#8b949a', { faces: 'fcb', tapa: false });
    });
    p.movel(-W / 2 + 0.3, -16.2, PI / 2, [1.5, 1.85, 0.45], () => armarios(m, 4, '#7d929c'));
    p.poe(-3.2, DIVISA.z - 0.5, 0, () => lixeira(m, '#4a4f55', 0.22, 0.6));
    // relógio de ponto e o quadro dos cartões
    p.poe(PONTO.x, DIVISA.z - 0.11, PI, () => {
      m.mat('liso', 0, { brilho: 0.35 });
      m.bloco([0.3, 0.42, 0.16], [0, 1.2, 0.08], '#6d7a80', { faces: 'fdetcb', tapa: false });
      m.bloco([0.2, 0.03, 0.05], [0, 1.18, 0.18], '#24282c', { faces: 'fdec', tapa: false });
      m.mat('quadros', QUADRO.relogio);
      m.disco2(0.1, [0, 1.46, 0.166], '#ffffff');
      m.mat('compensado');
      m.bloco([0.46, 0.7, 0.03], [-0.55, 1.05, 0.02], '#8a5f38', { faces: 'fdetc', tapa: false });
      m.mat('liso');
      for (let k = 0; k < 9; k++) m.bloco([0.1, 0.15, 0.012], [-0.7 + (k % 3) * 0.15, 1.1 + Math.floor(k / 3) * 0.2, 0.04], k % 4 ? '#f4ecd2' : '#f0c9a0', { faces: 'fdec', tapa: false });
    });
    // balde e rodo
    p.poe(BALDE.x, BALDE.z, 0.4, () => { m.mat('liso', 0, { brilho: 0.4 }); m.torno([[0.12, 0], [0.17, 0.28], [0.165, 0.28], [0.12, 0.05]], [0, 0, 0], '#2f7fc4', 12); });
    this.rodo = movel(BALDE.x, 0, BALDE.z, 0, (t) => {
      t.mat('madeira');
      t.cano([[0, 0.06, 0], [0, 1.35, 0]], 0.014, '#c9a06a', 6);
      t.mat('liso');
      t.bloco([0.42, 0.05, 0.04], [0, 0.03, 0], '#c62828', { tapa: false });
      t.bloco([0.4, 0.04, 0.01], [0, 0, 0], '#1d1f22', { tapa: false });
    });
    this.poca = movel(0, 0.012, -7, 0, (t) => {
      t.mat('liso', 0, { brilho: 0.9 });
      t.disco(0.42, [0, 0, 0], '#c99a2a', 16);
      t.disco(0.22, [0.42, 0.001, 0.12], '#c99a2a', 12);
      t.disco(0.17, [-0.36, 0.002, -0.26], '#d2a53a', 12);
      t.disco(0.09, [0.1, 0.003, 0.5], '#c99a2a', 9);
    });
    this.poca.visible = false;
    this.cesta = movel(-2.8, 0.6, -5, 0, (t) => {
      t.mat('liso', 0, { brilho: 0.3 });
      t.bloco([0.34, 0.16, 0.22], [0, -0.3, 0], '#d6322a', { faces: 'ftdec', tapa: false });
      t.bloco([0.3, 0.01, 0.18], [0, -0.138, 0], '#8f1d17', { faces: 'c', tapa: false });
      t.cano([[-0.16, -0.14, 0], [-0.1, 0, 0], [0.1, 0, 0], [0.16, -0.14, 0]], 0.009, '#2a2d31', 5);
    });
    this.cesta.removeFromParent();

    // ---------- o que anda na mão e na esteira
    for (const [i, prod] of PRODUTOS.entries()) {
      const c = movel(0, 1.1, -11.4, 0, (t) => caixaDe(t, prod, 0, 0, 0, i));
      const u = movel(CAIXAS.x[1], 0.9, CAIXAS.z, 0, (t) => unidade(t, prod, 0, 0, 0, true));
      c.removeFromParent();
      u.removeFromParent();
      this.naMao.push(c);
      this.soltos.push(u);
    }
    for (let k = 0; k < FRUTAS.length; k++) {
      const u = movel(CAIXAS.x[1], 0.9, CAIXAS.z, 0, (t) => fruta(t, k));
      u.removeFromParent();
      this.frutas.push(u);
    }

    // ---------- placas
    const faixa = (x: number, z: number, t: string, s?: string, ry = 0) => ({ t, s, x, y: 2.75, z, ry, w: 1.9, h: 0.475, fundo: '#1f4f94', letra: '#ffffff' });
    placas(p, [
      ...[-2.8, 0, 2.8].flatMap((x, i) => {
        const nomes = PRODUTOS.filter((_, k) => LUGARES[k].corredor === i).map((q) => q.nome.replace(' em pó', '').replace(' higiênico', '').toUpperCase()).join(' · ');
        return [faixa(x, GONDOLA_Z + MEIA + 0.1, CORREDORES[i].toUpperCase(), nomes), faixa(x, GONDOLA_Z - MEIA - 0.1, CORREDORES[i].toUpperCase(), nomes, PI)];
      }),
      ...PRODUTOS.map((q, i) => {
        const l = LUGARES[i];
        return { t: q.nome.toUpperCase(), x: GONDOLAS[l.g] + l.lado * 0.345, y: 1.71, z: GONDOLA_Z + l.meia * 1.18, ry: (l.lado * PI) / 2, w: 0.92, h: 0.2, fundo: '#ffd21f', letra: '#1d1a0c' };
      }),
      ...PRODUTOS.map((q, i) => ({ t: q.nome.toUpperCase(), x: vagaX(i), y: 2.0, z: VAGA_Z + 0.265, ry: 0, w: 0.86, h: 0.17, fundo: '#f7f3e4', letra: '#22303a' })),
      ...[1, 2].map((n) => ({ t: `CAIXA ${n}`, x: CAIXAS.x[n - 1], y: 2.5, z: -2.9, ry: 0, w: 0.95, h: 0.24, fundo: '#d6322a', letra: '#ffffff' })),
      { t: 'ESTOQUE', s: 'SÓ FUNCIONÁRIOS', x: 6.1, y: 2.75, z: DIVISA.z + 0.115, ry: 0, w: 1.3, h: 0.325, fundo: '#ffd21f', letra: '#1d1a0c' },
      { t: 'AÇOUGUE', x: 3.35, y: 2.75, z: DIVISA.z + 0.115, ry: 0, w: 1.6, h: 0.4, fundo: '#a3271b', letra: '#ffffff' },
      { t: 'HORTIFRUTI', x: -W / 2 + 0.02, y: 2.5, z: -7.9, ry: PI / 2, w: 2.0, h: 0.5, fundo: '#2f8f3a', letra: '#ffffff' },
      // ofertas na parede da frente e avisos no estoque
      ...([['ARROZ', 'OFERTA', -5.4], ['CAFÉ', 'LEVE 2', -3.2], ['GUARANÁ', 'GELADINHO', 3.2]] as const).map(([t, o, x], i) => ({ t: `${t} ${(PRODUTOS[[0, 4, 10][i]].preco / 100).toFixed(2).replace('.', ',')}`, s: `${o}!`, x, y: 1.65, z: -0.02, ry: PI, w: 1.5, h: 0.62, fundo: '#ffd21f', letra: '#b3140c' })),
      { t: 'VENCEU? DEVOLVA!', s: 'CONFIRA A DATA E A CAIXA', x: 2.2, y: 1.75, z: DIVISA.z - 0.115, ry: PI, w: 2.0, h: 0.5, fundo: '#ffffff', letra: '#1f4f94' },
      { t: 'CAIXA PESADA?', s: 'DOBRE O JOELHO, NÃO A COLUNA', x: -1.0, y: 1.75, z: DIVISA.z - 0.115, ry: PI, w: 2.0, h: 0.5, fundo: '#ffffff', letra: '#2f8f3a' },
      { t: 'ENTREGAS', s: 'PORTÃO 1', x: W / 2 - 0.02, y: 2.95, z: PALETE.z, ry: -PI / 2, w: 1.3, h: 0.325, fundo: '#ffd21f', letra: '#1d1a0c' },
      { t: 'GERÊNCIA', s: 'VAGAS: FALE AQUI', x: W / 2 - 0.02, y: 2.55, z: GERENTE.z - 1.2, ry: -PI / 2, w: 1.3, h: 0.325, fundo: '#1f4f94', letra: '#ffffff' },
    ]);
    for (const x of [-2.8, 0, 2.8]) for (const z of [GONDOLA_Z + MEIA + 0.1, GONDOLA_Z - MEIA - 0.1]) p.poe(x, z, 0, () => { m.mat('liso'); for (const s of [-0.8, 0.8]) m.bloco([0.012, H - 2.98, 0.012], [s, 2.98, 0], '#8a8f94', { faces: 'ftde', tapa: false }); });

    // compras fora do trabalho: pega na prateleira e paga no caixa
    for (let i = 0; i < PRODUTOS.length; i++) {
      const f = frente(i, 0.75);
      p.ponto('Prateleira', f.x, 1, f.z, 1.15, () => (this.emTurno ? [] : [{ label: 'Pegar e passar no caixa', run: abre }]));
    }
  }

  private geladeira(x: number, z: number): void {
    const { p } = this;
    p.movel(x, z, 0, [1.2, 1.95, 0.66], () => {
      const { m } = p;
      m.mat('liso', 0, { brilho: 0.35 });
      m.bloco([1.2, 1.95, 0.03], [0, 0, -0.31], '#eef2f4', { faces: 'f' });
      for (const s of [-1, 1]) m.bloco([0.04, 1.95, 0.64], [s * 0.58, 0, 0], '#e3e8ea', { faces: 'ftde' });
      m.bloco([1.2, 0.14, 0.64], [0, 0, 0], '#30343a', { faces: 'fc' });
      m.bloco([1.2, 0.2, 0.66], [0, 1.75, 0], '#d6322a', { faces: 'fdecb' });
      for (const [k, y] of [0.3, 0.68, 1.06, 1.42].entries()) {
        m.mat('liso');
        m.bloco([1.12, 0.02, 0.5], [0, y - 0.02, -0.04], '#dfe6ea', { faces: 'fcb', tapa: false });
        enche(m, SORTIMENTO[k % 2 ? 'refris' : 'bebidas'], -0.52, 0.52, y, 0.06, p.s.id * 3 + k + Math.round(x * 10), 0.05);
      }
    });
  }

  /** Quantas caixas há de um produto no estoque. */
  guardaCaixas(i: number, n: number): void {
    this.estoque[i] = THREE.MathUtils.clamp(n, 0, PILHA);
    const g = this.pilhas[i].geometry;
    g.setDrawRange(0, ((g.index?.count ?? 0) / PILHA) * this.estoque[i]);
    this.pilhas[i].visible = this.estoque[i] > 0;
  }

  /** Tudo cheio e no lugar, como fica sem ninguém trabalhando. */
  arruma(): void {
    this.emTurno = false;
    for (const s of this.secoes) s.tem = CHEIA;
    for (let i = 0; i < PRODUTOS.length; i++) this.guardaCaixas(i, PILHA);
    this.entrega.visible = this.poca.visible = false;
    this.rodo.position.copy(this.p.em(BALDE.x, 0, BALDE.z));
    this.rodo.rotation.set(0, 0, 0);
  }
}
