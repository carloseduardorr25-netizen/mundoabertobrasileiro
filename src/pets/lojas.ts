import * as THREE from 'three';
import { aquario } from '../hotel/hotel';
import { PACOTE } from '../world/dentro/embalagens';
import type { Molde } from '../world/dentro/molde';
import { COMIDA, PANO, QUADRO } from '../world/dentro/figuras';
import { balanca, balcao, estante, quadro, radioVelho, sacoAberto, sacoDeitado } from '../world/dentro/moveis';
import { pacote } from '../world/dentro/produtos';
import { palete } from '../world/dentro/servicos';
import type { Planta } from '../world/servicos/Planta';
import type { Tipo } from '../world/servicos/plantas';
import { dono, fala } from '../world/servicos/usos';
import { brl } from '../economy/Wallet';
import { bacia, caminha, coleira, potes } from './coisas';
import { A_VENDA, COLEIRAS, LAR, PRECO_DA_COLEIRA, RACAO } from './dados';

const PI = Math.PI;
const PRECO = (id: string) => brl(A_VENDA.find((q) => q.id === id)!.preco);

/** Folha desenhada à mão (o desenho de criança, o mural): uma por loja. */
function folha(p: Planta, w: number, h: number, x: number, y: number, z: number, ry: number, px: [number, number], pinta: (g: CanvasRenderingContext2D, w: number, h: number) => void): void {
  const c = document.createElement('canvas');
  [c.width, c.height] = px;
  pinta(c.getContext('2d')!, px[0], px[1]);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: t }));
  m.position.copy(p.em(x, y, z));
  m.rotation.y = p.e * ry;
  p.alvo.add(m);
}
const bola = (g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, cor: string) => ((g.fillStyle = cor), g.beginPath(), g.ellipse(x, y, rx, ry, 0, 0, 7), g.fill());
/** Retrato simples de um bicho, para as fotos do mural. */
function retrato(g: CanvasRenderingContext2D, x: number, y: number, e: number, gato: boolean, cor: string, claro: string): void {
  bola(g, x, y + 26 * e, 20 * e, 17 * e, cor);
  if (gato) for (const s of [-1, 1]) (g.beginPath(), (g.fillStyle = cor), g.moveTo(x + s * 17 * e, y - 2 * e), g.lineTo(x + s * 15 * e, y - 22 * e), g.lineTo(x + s * 4 * e, y - 13 * e), g.fill());
  else for (const s of [-1, 1]) bola(g, x + s * 17 * e, y + 2 * e, 6 * e, 13 * e, claro);
  bola(g, x, y, 17 * e, 16 * e, cor);
  bola(g, x, y + 7 * e, 8 * e, 6.5 * e, claro);
  for (const s of [-1, 1]) (bola(g, x + s * 6.5 * e, y - 3 * e, 2.6 * e, 3 * e, '#16110e'), bola(g, x + s * 6.5 * e + e, y - 4 * e, 0.9 * e, 0.9 * e, '#ffffff'));
  bola(g, x, y + 4 * e, 2.6 * e, 2 * e, '#2a1a16');
}
const FOTOS: [string, boolean, string, string][] = [['Bidu', false, '#b9793a', '#e6c08a'], ['Mimi', true, '#8a7860', '#d8cbb4'], ['Trovão', false, '#2a2522', '#8a5a34'], ['Nega', true, '#211d1e', '#3a3435'], ['Chiclete', false, '#e8e0d4', '#8f5a30'], ['Fofinha', true, '#cd8643', '#f2dcb8'], ['Sansão', false, '#a8682e', '#dcb078'], ['Lua', true, '#d9d4cc', '#f4f0ea'], ['Bob', false, '#3a2f2a', '#b08050'], ['Garfo', true, '#c98240', '#f0d8b4']];

/** Cercado baixo de ripa pintada, com a casinha, o pote e o paninho do bicho. */
function cercado(p: Planta, x0: number, z0: number, x1: number, z1: number, cor: string): void {
  const { m } = p;
  const lado = x0 < 0 ? 1 : -1;
  // (o lado do corredor é `xc`; a parede fica atrás)
  const xc = lado > 0 ? x1 : x0;
  const ripas = (xa: number, za: number, xb: number, zb: number) => {
    const d = Math.hypot(xb - xa, zb - za);
    const n = Math.round(d / 0.14);
    p.poe((xa + xb) / 2, (za + zb) / 2, Math.atan2(-(zb - za), xb - xa), () => {
      m.mat('madeira');
      for (const y of [0.16, 0.52]) m.bloco([d, 0.06, 0.03], [0, y, -0.02], cor, { tapa: false });
      for (let i = 0; i <= n; i++) m.bloco([0.07, 0.72 + (i % 2) * 0.05, 0.022], [-d / 2 + (i * d) / n, 0, 0.008], '#f4eede', { tapa: false });
    });
    p.solido(d, 0.8, 0.06, (xa + xb) / 2, (za + zb) / 2, Math.atan2(-(zb - za), xb - xa));
  };
  ripas(xc, z0, xc, z1);
  ripas(x0, z1, x1, z1);
  // a casinha de madeira pintada, no canto de trás
  const hx = lado > 0 ? x0 + 0.42 : x1 - 0.42;
  p.poe(hx, z0 + 0.52, (lado * PI) / 2, () => {
    m.mat('madeira');
    m.bloco([0.72, 0.5, 0.6], [0, 0, 0], cor);
    m.quad([-0.4, 0.5, 0.34], [0, 0.82, 0.34], [0, 0.82, -0.34], [-0.4, 0.5, -0.34], '#8a3a26');
    m.quad([0, 0.82, 0.34], [0.4, 0.5, 0.34], [0.4, 0.5, -0.34], [0, 0.82, -0.34], '#a34a30');
    m.mat('liso');
    m.quad([-0.36, 0.5, 0.302], [0.36, 0.5, 0.302], [0.001, 0.79, 0.302], [-0.001, 0.79, 0.302], cor);
    m.bloco([0.34, 0.26, 0.006], [0, 0.02, 0.302], '#1c1410', { tapa: false });
    m.em(0, 0.28, 0.305, 0, () => m.disco2(0.17, [0, 0, 0], '#1c1410'));
  });
  p.solido(0.72, 0.8, 0.6, hx, z0 + 0.52, PI / 2);
}

export const lar_bichos: Tipo = {
  medida: () => ({
    W: 10.4, D: 9.6, H: 3.2, piso: ['ceramica', '#e9dcc0'], paredes: [{ ate: 1.0, mat: 'tinta', cor: '#4f9a72' }, { ate: 1.07, mat: 'tinta', cor: '#f4eede' }, { mat: 'tinta', cor: '#fbe9b8' }],
    teto: ['forro', '#fffaf0'], luzes: [[-3, -2.6], [3, -2.6], [-3, -6.8], [3, -6.8]], lampada: '#fff2d8', forca: 2.4, som: ['radio', 0.2, 1.5, -8.2], fresco: true,
  }),
  monta: (p) => {
    const { m, o: { W, D }, ctx } = p;
    const cores = ['#3f8fb8', '#d9742a', '#8a5aa0', '#c8483a', '#4f9a52', '#d9a01f'];
    const cercas: [number, number, number, number][] = [];
    for (let i = 0; i < 6; i++) {
      const esq = i % 2 === 0;
      const z0 = -0.75 - Math.floor(i / 2) * 2.15;
      const [x0, x1] = esq ? [-W / 2 + 0.1, -W / 2 + 2.45] : [W / 2 - 2.45, W / 2 - 0.1];
      // (da frente para o fundo: z diminui)
      cercado(p, x0, z0 - 2.1, x1, z0, cores[i]);
      const c = potes();
      c.o.position.copy(p.em(esq ? x1 - 0.55 : x0 + 0.55, 0.012, z0 - 1.8));
      c.cheio(0.8);
      p.alvo.add(c.o);
      const [a, b] = [p.em(x0 + 0.5 + (esq ? 0.35 : 0), 0, z0 - 1.5), p.em(x1 - 0.5 - (esq ? 0 : 0.35), 0, z0 - 0.45)];
      cercas.push([Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z)]);
      p.ponto('Cercado', esq ? x1 : x0, 0.8, z0 - 1.05, 1.45, () => ctx.pets?.noCercadinho(i) ?? []);
    }
    ctx.pets?.noLar(p, cercas);

    // o balcão da Dona Cidinha, com as fichas e a cestinha de doação
    p.movel(0.2, -7.5, 0, [2.6, 0.95, 0.6], () => {
      balcao(m, 2.6, 0.6, 0.95, ['tinta', '#4f9a72'], ['madeira', '#b98a55'], { almofadas: true });
      m.mat('compensado');
      for (let k = 0; k < 4; k++) m.bloco([0.24, 0.012, 0.32], [-0.9, 0.95 + k * 0.012, 0.02 + k * 0.006], ['#e8c878', '#d8b0a0', '#a8c8b0', '#f4eede'][k], { tapa: false });
      m.mat('tecido');
      m.torno([[0.12, 0], [0.16, 0.12], [0.165, 0.14], [0.15, 0.13], [0.11, 0.02]], [0.9, 0.95, 0], '#b98a4a', 12);
    });
    p.placa(['ADOTAR É DE GRAÇA', 'AQUI NINGUÉM COMPRA AMOR'], 3.2, 0.8, 0.2, 2.55, -D + 0.02, 0, '#4f9a72', '#fff7df');
    const ela = dono(p, 0.2, -8.25, { shirt: '#e88aa8', stripe: '#fff2e0', cap: null, sandal: '#7a4a3a' });
    fala(p, 0.2, -6.7, () => (ela.aqui ? [{ label: 'Como funciona a adoção?', run: () => ctx.escolha.open(LAR.nome.toUpperCase(), `${LAR.dona}: "É simples, meu bem."`, [
      { nome: '1. Chegue perto de um cercado', detalhe: 'Conheça o jeito e a história de cada um. A turma muda a cada três dias.', botao: 'Certo', faz: () => {} },
      { nome: '2. Dê um nome e vá para casa', detalhe: 'Ele segue você a pé, ou vai junto no carro.', botao: 'Certo', faz: () => {} },
      { nome: '3. Cuide todo dia', detalhe: `Ração no pote, carinho, banho e passeio. Tudo vende na ${RACAO.nome}.`, botao: 'Certo', faz: () => {} },
      { nome: '4. Na rua também tem', detalhe: 'Chegue andando, dê comida e carinho por três dias, e ele confia em você.', botao: 'Certo', faz: () => {} },
    ]) }] : []), 1.7);

    // o mural de quem já ganhou casa
    folha(p, 2.5, 1.5, -3.55, 1.75, -D + 0.03, 0, [640, 384], (g, w, h) => {
      g.fillStyle = '#b98a55';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) (g.fillStyle = i % 2 ? 'rgba(90,55,25,0.25)' : 'rgba(230,190,140,0.3)'), g.fillRect((i * 97) % w, (i * 61) % h, 3, 2);
      g.strokeStyle = '#6a4424';
      g.lineWidth = 14;
      g.strokeRect(0, 0, w, h);
      g.fillStyle = '#fff7df';
      g.fillRect(150, 16, 340, 40);
      g.fillStyle = '#b8322a';
      g.font = 'bold 27px Georgia, serif';
      g.textAlign = 'center';
      g.fillText('JÁ GANHARAM CASA!', 320, 46);
      FOTOS.forEach(([nome, gato, cor, claro], i) => {
        g.save();
        g.translate(76 + (i % 5) * 122, 138 + Math.floor(i / 5) * 148);
        g.rotate(Math.sin(i * 5.3) * 0.09);
        g.fillStyle = '#fbf8f0';
        g.fillRect(-48, -62, 96, 128);
        g.fillStyle = ['#9cc4d8', '#c8d8a0', '#e8c8a0'][i % 3];
        g.fillRect(-41, -55, 82, 84);
        g.beginPath();
        g.rect(-41, -55, 82, 84);
        g.save();
        g.clip();
        retrato(g, 0, -12, 1.25, gato, cor, claro);
        g.restore();
        g.fillStyle = '#2a3a6a';
        g.font = 'italic 20px Georgia, serif';
        g.fillText(nome, 0, 53);
        bola(g, 0, -59, 5, 5, i % 2 ? '#c8281f' : '#2458b8');
        g.restore();
      });
    });
    // o desenho que uma criança mandou
    folha(p, 0.62, 0.46, 3.3, 1.85, -D + 0.03, 0, [256, 190], (g, w, h) => {
      g.fillStyle = '#fdfbf2';
      g.fillRect(0, 0, w, h);
      g.lineWidth = 4;
      g.lineCap = 'round';
      const traco = (cor: string, l: number[][]) => ((g.strokeStyle = cor), g.beginPath(), l.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))), g.stroke());
      for (let i = 0; i < 30; i++) traco('#4f9a3a', [[i * 9, 168], [i * 9 + 4, 150 + (i % 3) * 5]]);
      bola(g, 218, 32, 18, 18, '#f2c12e');
      for (let a = 0; a < 7; a += 0.8) traco('#f2c12e', [[218 + Math.cos(a) * 24, 32 + Math.sin(a) * 24], [218 + Math.cos(a) * 34, 32 + Math.sin(a) * 34]]);
      // eu
      g.strokeStyle = '#1d1d1d';
      g.beginPath();
      g.arc(70, 72, 16, 0, 7);
      g.stroke();
      traco('#1d1d1d', [[70, 88], [70, 128], [56, 158]]);
      traco('#1d1d1d', [[70, 128], [84, 158]]);
      traco('#1d1d1d', [[50, 104], [70, 98], [112, 112]]);
      // e o cachorro
      traco('#8a4a20', [[128, 158], [130, 128], [178, 126], [180, 158]]);
      traco('#8a4a20', [[178, 126], [190, 104]]);
      traco('#8a4a20', [[130, 128], [118, 112], [104, 118], [112, 130], [130, 128]]);
      traco('#8a4a20', [[118, 112], [122, 100]]);
      traco('#c8281f', [[112, 112], [120, 126]]);
      g.fillStyle = '#c8281f';
      g.font = '20px "Comic Sans MS", cursive';
      g.textAlign = 'left';
      g.fillText('eu e a PIPOCA', 20, 28);
    });
    // o canto do banho, com a bacia e as toalhas
    const b = bacia();
    b.o.position.copy(p.em(3.7, 0.5, -8.6));
    p.alvo.add(b.o);
    let t = 0;
    p.cena.cada.push((dt) => b.mexe((t = (t + dt) % 0.5), dt));
    p.movel(3.7, -8.6, 0, [1.1, 0.5, 1.0], () => { m.mat('azulejo'); m.bloco([1.1, 0.5, 1.0], [0, 0, 0], '#bfe0e8'); });
    p.poe(W / 2 - 0.02, -8.6, -PI / 2, () => {
      m.mat('inox');
      m.cano([[0, 1.55, 0.02], [0, 1.55, 0.3], [0, 1.45, 0.36]], 0.014, '#b9bfc4', 6);
      m.mat('panos', PANO.banho, { brilho: 0 });
      m.quad([0.35, 1.0, 0.05], [0.7, 1.0, 0.05], [0.7, 1.6, 0.03], [0.35, 1.6, 0.03], '#ffffff');
      m.quad([-0.7, 1.05, 0.05], [-0.38, 1.05, 0.05], [-0.38, 1.6, 0.03], [-0.7, 1.6, 0.03], '#9ad0e8');
    });
    p.placa(['BANHO TODO SÁBADO'], 1.1, 0.24, W / 2 - 0.02, 2.05, -8.6, -PI / 2, '#3f8fb8', '#ffffff');
    // sacos de ração doados e o rádio
    p.poe(-2.2, -9.1, 0.2, () => (sacoDeitado(m, 0.75, 0.2, 0.45, '#d8b070', PACOTE.racao), m.em(0.05, 0.19, 0, 0.3, () => sacoDeitado(m, 0.72, 0.19, 0.44, '#c89a5a', PACOTE.racao))));
    p.solido(0.8, 0.4, 0.5, -2.2, -9.1);
    p.poe(1.3, -7.55, -0.3, () => radioVelho(m, '#7a3a2a'), 0.95);
    p.poe(-0.95, -D + 0.01, 0, () => quadro(m, QUADRO.calendario, 0.42, 0.54), 1.55);
    p.ventilador(0, -4.2);
    p.pega.push(p.em(0.2, 0, -8.5));
    p.entrega.push(p.em(0.2, 0, -6.6));
  },
};

/** Balança antiga de dois pratos. */
function balancaDePratos(m: Molde): void {
  m.mat('madeira');
  m.bloco([0.46, 0.07, 0.2], [0, 0, 0], '#5a3820');
  m.mat('liso', 0, { brilho: 0.7 });
  m.torno([[0.035, 0], [0.022, 0.05], [0.018, 0.3], [0.03, 0.32], [0.001, 0.36]], [0, 0.07, 0], '#c8a040', 10);
  m.cano([[-0.24, 0.34, 0], [0, 0.37, 0], [0.24, 0.39, 0]], 0.011, '#c8a040', 6);
  for (const [x, y] of [[-0.24, 0.34], [0.24, 0.39]]) {
    for (const a of [0, 2.1, 4.2]) m.cano([[x, y, 0], [x + Math.cos(a) * 0.1, y - 0.2, Math.sin(a) * 0.1]], 0.003, '#a88830', 4);
    m.torno([[0.001, 0], [0.09, 0.012], [0.12, 0.035], [0.11, 0.035], [0.001, 0.015]], [x, y - 0.235, 0], '#d8b450', 14);
  }
  for (let i = 0; i < 4; i++) m.cilindro(0.016 + i * 0.005, 0.016 + i * 0.005, 0.03 + i * 0.012, [-0.15 + i * 0.1, 0.07, 0.07], '#a88830', { lados: 8, tapa: false });
}

export const racao: Tipo = {
  medida: () => ({
    W: 9.4, D: 8.8, H: 3.3, piso: ['granilite', '#b9aa94'], paredes: [{ ate: 1.15, mat: 'tinta', cor: '#a8552c' }, { ate: 1.22, mat: 'tinta', cor: '#f2c12e' }, { mat: 'tinta', cor: '#f6e7c4' }],
    teto: ['madeira', '#b08a5a'], luzes: [[-2.4, -2.4], [2.4, -2.4], [-2.4, -6.2], [2.4, -6.2]], lampada: '#ffe9c4', forca: 2.2, som: ['radio', 0.35, 2.4, -6.6], fresco: true,
  }),
  monta: (p) => {
    const { m, o: { W, D }, ctx } = p;
    // a fileira de sacos abertos, com o preço escrito no papelão
    ([[-3.9, '#d9c49a', COMIDA.farofa, 'FARELO'], [-3.05, '#c8b080', COMIDA.feijao, 'MILHO'], [-2.2, '#e0cfa8', COMIDA.arroz, 'XERÉM']] as [number, string, number, string][]).forEach(([x, pano, graos, nome], i) => {
      p.poe(x, -0.95, 0.3 * i, () => sacoAberto(m, 0.31, 0.62, pano, graos));
      p.coluna(0.33, 0.7, x, -0.95);
      p.placa([nome, ['R$ 1,20 O QUILO', 'R$ 0,90 O QUILO', 'R$ 1,40 O QUILO'][i]], 0.4, 0.2, x, 0.83, -1.02, 0.05 - 0.05 * i, '#d2a870', '#2a1a12');
    });
    // a pilha de ração onde o gato dorme
    p.movel(-3.5, -3.6, PI / 2, [1.15, 0.95, 1.0], () => palete(m, 6, '#c89a5a', true));
    p.poe(-3.02, -3.6, PI / 2, () => { m.mat('pacotes', PACOTE.racao); for (const z of [-0.26, 0.26]) m.quad([z - 0.16, 0.35, 0.012], [z + 0.16, 0.35, 0.012], [z + 0.16, 0.75, 0.012], [z - 0.16, 0.75, 0.012], '#ffffff'); });
    const g = p.em(-3.5, 0.965, -3.6);
    ctx.pets?.naLoja(p, g.x, g.y, g.z);
    p.placa(['ESTE GATO NÃO ESTÁ À VENDA', 'ELE É O GERENTE'], 1.15, 0.34, -W / 2 + 0.02, 1.95, -3.6, PI / 2, '#fff7df', '#7a2a12');
    // as estantes de ração e areia
    for (const z of [-5.4, -7.0]) p.movel(-W / 2 + 0.24, z, PI / 2, [1.5, 1.95, 0.42], () => {
      estante(m, 1.5, 0.42, 1.95, [0.12, 0.72, 1.28], 'madeira', '#8a5a34', { fundo: '#5a3820' });
      for (const y of [0.15, 0.75, 1.31]) for (let i = 0; i < 4; i++) pacote(m, PACOTE.racao, -0.54 + i * 0.36, y, 0.02, 0.31, 0.46, 0.2);
    });
    // o balcão do Seu Abdias, com a balança de dois pratos
    p.movel(1.2, -6.6, 0, [3.4, 1.0, 0.65], () => {
      balcao(m, 3.4, 0.65, 1.0, ['madeira', '#8a5a34'], ['madeira', '#c69a63'], { almofadas: true });
      m.em(-0.75, 1.0, 0, 0.1, () => balancaDePratos(m));
      m.em(0.15, 1.0, -0.05, 0, () => balanca(m, '#3f7a4a'));
      m.em(1.2, 1.0, -0.05, -0.3, () => radioVelho(m, '#3a4a5a'));
    });
    p.poe(1.2, -D + 0.24, 0, () => {
      estante(m, 3.6, 0.42, 2.1, [0.1, 0.7, 1.25, 1.7], 'madeira', '#8a5a34', { fundo: '#5a3820', divisorias: 2 });
      for (let i = 0; i < 9; i++) for (const y of [0.13, 0.73]) pacote(m, PACOTE.racao, -1.6 + i * 0.4, y, 0.02, 0.32, 0.46, 0.2);
      // bolinhas, latas e remédio
      m.mat('liso', 0, { brilho: 0.3 });
      for (let i = 0; i < 14; i++) m.cilindro(0.045, 0.045, 0.14, [-1.62 + i * 0.25, 1.28, 0.05], ['#c8281f', '#2458b8', '#3f9a4a', '#d9a01f'][i % 4], { lados: 9, tapa: false });
      for (let i = 0; i < 14; i++) m.fofo([0.09, 0.09, 0.09], [-1.62 + i * 0.25, 1.73, 0.05], ['#e8452c', '#3f8fd8', '#f2c12e'][i % 3], { m: 4, quina: 2, tapa: false });
    });
    p.solido(3.6, 2.1, 0.42, 1.2, -D + 0.24);
    p.placa(['RAÇÃO DO SERTÃO', 'DESDE 1971  •  FIADO SÓ PRO GATO'], 3.2, 0.66, 1.2, 2.72, -D + 0.02, 0, '#a8552c', '#fff0c8');

    // o painel das coleiras: as seis cores penduradas
    p.movel(W / 2 - 0.06, -3.5, -PI / 2, [1.7, 0.02, 0.05], () => { m.mat('compensado'); m.bloco([1.7, 0.95, 0.03], [0, 1.15, 0], '#d8b888', { tapa: false }); m.mat('inox'); for (let i = 0; i < 6; i++) m.bloco([0.012, 0.012, 0.09], [-0.68 + i * 0.272, 1.86, 0.05], '#9aa0a4', { tapa: false }); });
    COLEIRAS.forEach(([, cor], i) => {
      const c = coleira('cachorro', cor);
      c.geometry.computeBoundingBox();
      c.geometry.center();
      c.matrixAutoUpdate = true;
      c.scale.setScalar(1.25);
      c.rotation.set(0, -p.e * (PI / 2) + 0.5, 0);
      c.position.copy(p.em(W / 2 - 0.15, 1.72, -3.5 - 0.68 + i * 0.272));
      p.alvo.add(c);
    });
    p.placa([`COLEIRA ${brl(PRECO_DA_COLEIRA)}`], 0.9, 0.22, W / 2 - 0.02, 1.36, -3.5, -PI / 2, '#fff7df', '#2a1a12');
    // as caminhas em exposição
    ['#a8442e', '#2f6f7a', '#b8862a'].forEach((cor, i) => {
      const k = caminha(cor);
      k.position.copy(p.em(W / 2 - 0.6, 0.02 + i * 0.16, -5.15));
      k.rotation.set(0, i * 0.5, 0);
      p.alvo.add(k);
    });
    p.coluna(0.4, 0.5, W / 2 - 0.6, -5.15);
    p.placa([`CAMINHA ${PRECO('cama')}`], 0.62, 0.17, W / 2 - 0.02, 0.85, -5.15, -PI / 2, '#d2a870', '#2a1a12');
    aquario(p, W / 2 - 0.35, -1.5);
    p.placa(['NÃO BATA NO VIDRO', 'OS PEIXES SÃO NERVOSOS'], 0.9, 0.26, W / 2 - 0.02, 1.85, -1.5, -PI / 2, '#3f8fb8', '#ffffff');

    const ele = dono(p, 1.2, -7.35, { shirt: '#e8dcc0', stripe: '#8a5a34', cap: '#8a6a3a' });
    fala(p, 1.2, -5.8, () => (ele.aqui ? [{ label: 'Comprar para o bicho', run: () => ctx.pets?.compra() }] : []), 2);
    p.poe(-1.5, -D + 0.01, 0, () => quadro(m, QUADRO.calendario, 0.42, 0.54), 1.6);
    p.ventilador(0.4, -3.6);
    p.pega.push(p.em(2.4, 0, -7.5));
    p.entrega.push(p.em(1.2, 0, -5.7));
  },
};
