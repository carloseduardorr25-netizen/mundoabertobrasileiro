import * as THREE from 'three';
import { brl } from '../economy/Wallet';
import { itemName } from '../economy/Items';
import type { Builder } from '../world/Builder';
import { greeting } from '../world/Bodega';
import { Kit } from '../world/Kit';
import type { City } from '../world/city/City';
import { cor } from '../world/city/malha';
import { Pessoa, freguesLook } from '../world/comercio/gente';
import { conversa, ocupado, sorteia } from '../world/comercio/util';
import { atende, quandoAbre } from '../world/servicos/dados';
import { signTexture } from '../world/textures';
import { ACADEMIA } from '../corpo/dados';
import { LAR, RACAO } from '../pets/dados';
import { BALADA, CINEMA } from '../noite/dados';
import { letreiroDaLoja } from './fachada';
import { BANCA, LAVAJATO, RAMOS, ramoDe } from './dados';
import type { Negocios } from './Negocios';

const LONGE = 110;
/** Capas de mentira: título, fundo, cor do título e desenho. */
const CAPAS: [string, string, string, number][] = [
  ['BOLA NA REDE', '#1f7a3b', '#ffd21f', 0], ['NOVELEIRA', '#d8487a', '#ffffff', 1], ['DUAS RODAS', '#c8372d', '#ffffff', 2], ['CALANGO', '#f2c12e', '#1f5fa8', 3],
  ['PANELA CHEIA', '#f4efe2', '#c8372d', 4], ['ASTROS DO MÊS', '#3a2a6a', '#ffd84a', 5], ['CRUZADÃO', '#ffffff', '#1d1d1f', 6], ['PESCA & SERRA', '#2f86a8', '#ffffff', 7],
];
function folhaDeCapas(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  [c.width, c.height] = [1024, 512];
  const g = c.getContext('2d')!;
  g.fillStyle = '#3a2c20';
  g.fillRect(0, 0, 1024, 512);
  const [cols, lins] = [8, 3];
  for (let l = 0; l < lins; l++) for (let k = 0; k < cols; k++) {
    const [nome, fundo, letra, des] = CAPAS[(k + l * 3) % CAPAS.length];
    const [x, y, w, h] = [k * 128 + 8, l * 170 + 8, 112, 150];
    g.fillStyle = fundo;
    g.fillRect(x, y, w, h);
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.translate(x + w / 2, y + 95);
    const bola = (px: number, py: number, r: number, q: string) => { g.fillStyle = q; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill(); };
    const cx = (px: number, py: number, a: number, b: number, q: string) => { g.fillStyle = q; g.fillRect(px, py, a, b); };
    if (des === 0) { bola(0, 0, 30, '#ffffff'); for (let i = 0; i < 5; i++) bola(Math.sin(i * 1.26) * 20, Math.cos(i * 1.26) * 20, 6, '#1d1d1f'); bola(0, 0, 8, '#1d1d1f'); }
    else if (des === 1 || des === 5) { for (const s of des === 1 ? [-1, 1] : [0]) { bola(s * 22, 0, 19, ['#a8683f', '#7a4528'][s > 0 ? 1 : 0]); bola(s * 22, -10, 19, '#2a1610'); cx(s * 22 - 15, -8, 30, 20, ['#a8683f', '#7a4528'][s > 0 ? 1 : 0]); cx(s * 22 - 24, 22, 48, 40, s > 0 ? '#ffffff' : '#ffd84a'); } if (des === 5) for (let i = 0; i < 9; i++) bola(Math.sin(i * 2.4) * 46, Math.cos(i * 2.4) * 40, 3, '#ffd84a'); }
    else if (des === 2) { bola(-24, 16, 17, '#1d1d1f'); bola(26, 16, 17, '#1d1d1f'); bola(-24, 16, 9, '#c9ced2'); bola(26, 16, 9, '#c9ced2'); cx(-24, -10, 46, 14, '#ffd21f'); cx(16, -26, 6, 30, '#c9ced2'); }
    else if (des === 3) { bola(0, 0, 26, '#4f9a3a'); bola(-10, -8, 7, '#ffffff'); bola(12, -8, 7, '#ffffff'); bola(-9, -8, 3, '#000000'); bola(13, -8, 3, '#000000'); cx(-12, 8, 24, 4, '#1d3a14'); }
    else if (des === 4) { bola(0, 8, 32, '#ffffff'); bola(0, 8, 25, '#c98a3a'); for (let i = 0; i < 7; i++) bola(Math.sin(i * 2) * 14, 8 + Math.cos(i * 3) * 14, 5, ['#4f9a3a', '#c8372d', '#f4efe2'][i % 3]); }
    else if (des === 6) { for (let a = 0; a < 7; a++) for (let b = 0; b < 7; b++) cx(-42 + a * 12, -36 + b * 12, 11, 11, (a * 3 + b * 5) % 4 ? '#e8e4d8' : '#1d1d1f'); }
    else { cx(-60, 8, 120, 50, '#1f5f7a'); bola(0, 6, 16, '#d9b45a'); cx(14, 0, 18, 12, '#d9b45a'); g.fillStyle = '#4f8f3a'; g.beginPath(); g.moveTo(-60, 8); g.lineTo(-20, -30); g.lineTo(20, 8); g.fill(); }
    g.restore();
    g.fillStyle = letra;
    g.font = `bold ${nome.length > 10 ? 14 : 17}px Arial, sans-serif`;
    g.textAlign = 'center';
    g.fillText(nome, x + w / 2, y + 24);
    g.font = '10px Arial, sans-serif';
    g.fillText('MARÇO 2004', x + w / 2, y + 38);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** O que os negócios têm na rua: a banca da praça inteira e o letreiro do lava-jato. */
export class NaRuaDosNegocios {
  private fixos: { o: THREE.Object3D; x: number; z: number }[] = [];
  private placa: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshLambertMaterial>;
  private porta: THREE.Object3D;
  private aberta = true;

  constructor(private neg: Negocios, b: Builder, city: City) {
    const { ctx } = neg;
    const s = neg.m.lista.find((q) => q.id === BANCA.servico)!;
    const { x, z, ang } = BANCA;
    const y = city.data.pisoEm(x, z);
    const [c, n] = [Math.cos(ang), Math.sin(ang)];
    // u: para a frente do balcão; v: para o lado
    const em = (u: number, v: number, h = 0) => new THREE.Vector3(x + c * u - n * v, y + h, z + n * u + c * v);
    const k = new Kit(b.physics);
    const cx = (mat: Parameters<Kit['caixa']>[0], t: [number, number, number], u: number, v: number, h: number, cr: string, colide = false, glow = 0) => k.caixa(mat, t, em(u, v, h).toArray(), cor(cr), { ang, colide, baixo: h > 0.3, glow });
    const [azul, claro, aro] = ['#24508a', '#3f74b4', '#ffd84a'];
    cx('concreto', [4.1, 0.1, 2.7], 0.1, 0, -0.03, '#b9b4aa');
    cx('liso', [3.6, 2.45, 0.08], -0.96, 0, 0.05, azul, true);
    for (const v of [-1.78, 1.78]) cx('liso', [0.08, 2.45, 1.95], 0, v, 0.05, azul, true);
    cx('liso', [3.9, 0.12, 2.5], 0.15, 0, 2.5, '#e8ecef');
    cx('liso', [3.94, 0.3, 0.06], 1.42, 0, 2.38, azul);
    cx('liso', [3.94, 0.05, 0.08], 1.44, 0, 2.36, aro);
    cx('liso', [2.6, 0.95, 0.5], 0.72, 0.0, 0.05, claro, true);
    cx('liso', [2.7, 0.05, 0.62], 0.75, 0.0, 1.0, '#d9dde0');
    cx('liso', [1.5, 0.05, 0.12], 0, 0, 2.42, '#ffffff', false, 1);
    // pilhas de jornal, pote de bala e o radinho no balcão
    for (let i = 0; i < 3; i++) cx('liso', [0.34, 0.09 + i * 0.03, 0.42], 0.78, -1.0 + i * 0.4, 1.05, i % 2 ? '#e4e0d4' : '#f2efe6');
    for (let i = 0; i < 3; i++) cx('liso', [0.24, 0.012, 0.05], 0.68, -1.0 + i * 0.4, 1.145 + i * 0.03, '#2a2a2a');
    for (const [i, q] of ['#e0443a', '#f2c12e', '#4f9a3a'].entries()) (cx('liso', [0.13, 0.2, 0.13], 0.75, 0.45 + i * 0.2, 1.05, q), cx('liso', [0.14, 0.03, 0.14], 0.75, 0.45 + i * 0.2, 1.25, '#f4f4f0'));
    cx('liso', [0.26, 0.17, 0.1], 0.6, 1.12, 1.05, '#8a4a2a');
    k.haste('liso', em(0.6, 1.2, 1.22).toArray(), em(0.6, 1.36, 1.62).toArray(), 0.006, cor('#c9ced2'));
    // geladeirinha do lado e o banco de esperar
    cx('liso', [0.62, 1.25, 0.6], 0.55, 2.18, 0.03, '#c8372d', true);
    cx('liso', [0.5, 0.8, 0.02], 0.86, 2.18, 0.36, '#bfe0ea', false, 0.4);
    cx('tabua', [0.42, 0.06, 1.1], 0.2, -2.3, 0.42, '#8a5a34', true);
    for (const u of [-0.25, 0.65]) cx('liso', [0.36, 0.42, 0.06], u, -2.3, 0, '#3a3f45');
    const malha = new THREE.Mesh(k.pb.geometry()!, city.nearMat);
    malha.name = 'cenario';
    malha.castShadow = malha.receiveShadow = true;
    b.scene.add(malha);
    this.fixos.push({ o: malha, x, z });
    // as revistas: a parede do fundo, as abas da frente e os lados
    const capas = new THREE.MeshLambertMaterial({ map: folhaDeCapas() });
    const revistas = (w: number, h: number, p: THREE.Vector3, giro: number, u0: number, u1: number, v0: number, v1: number) => {
      const g = new THREE.PlaneGeometry(w, h);
      const uv = g.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < 4; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
      const m = new THREE.Mesh(g, capas);
      m.position.copy(p);
      m.rotation.y = Math.PI / 2 - ang + giro;
      b.scene.add(m);
      this.fixos.push({ o: m, x, z });
    };
    revistas(3.3, 1.3, em(-0.9, 0, 1.62), 0, 0, 1, 0, 1);
    for (const v of [-1, 1]) {
      revistas(1.6, 1.5, em(0, v * 1.83, 1.45), (-v * Math.PI) / 2, v > 0 ? 0.5 : 0, v > 0 ? 1 : 0.5, 0, 1);
      revistas(0.42, 0.85, em(0.99, v * 1.0, 0.55), 0, v > 0 ? 0.25 : 0.625, v > 0 ? 0.5 : 0.875, 0.34, 1);
    }
    const letreiro = (w: number, h: number, p: THREE.Vector3, tex: THREE.Texture) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tex }));
      m.position.copy(p);
      m.rotation.y = Math.PI / 2 - ang;
      b.scene.add(m);
      this.fixos.push({ o: m, x, z });
      return m;
    };
    letreiro(2.6, 0.62, em(1.44, 0, 2.93), signTexture('BANCA DA MATRIZ', azul, aro, 'JORNAIS · REVISTAS · CARTÃO DE CELULAR'));
    cx('liso', [0.01, 0.01, 0.01], 0, 0, 0, azul);
    this.placa = letreiro(1.1, 0.3, em(0.985, 0, 0.6), signTexture('PASSA-SE O PONTO', '#f2c12e', '#8a1c18'));
    // a porta de enrolar, fechada de noite
    this.porta = new THREE.Mesh(new THREE.BoxGeometry(3.48, 1.42, 0.05), new THREE.MeshLambertMaterial({ color: '#8f9aa4' }));
    this.porta.position.copy(em(1.02, 0, 1.72));
    this.porta.rotation.y = Math.PI / 2 - ang;
    for (let i = 0; i < 9; i++) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(3.48, 0.03, 0.02), new THREE.MeshLambertMaterial({ color: '#6f7a84' }));
      f.position.set(0, -0.62 + i * 0.155, 0.03);
      this.porta.add(f);
    }
    b.scene.add(this.porta);

    // quem atende, a venda e a prosa
    const aberta = () => atende(s, ctx.clock) && !neg.faltou(s.id) && !neg.meus.get('banca')?.fechado;
    const loja = { get open() { return aberta(); } };
    new Pessoa(ctx, loja, { look: () => { const l = freguesLook({ nome: BANCA.dono, jeito: 'senhor' }); l.outfit = { ...l.outfit, cap: '#24508a', shirt: '#e8dcc0', stripe: '#24508a', estampa: 'botoes' }; return l; }, pos: em(0.05, 0.1, 0.02), yaw: Math.atan2(c, n), jeito: 'atende' });
    const papo = conversa(ctx, BANCA.dono, s.dados?.falas ?? ['Opa!']);
    const compra = () => {
      const produtos = (s.dados?.produtos ?? []).map(([id, preco]) => ({ id, nome: itemName(id), preco }));
      ctx.panel.open({ title: BANCA.nome.toUpperCase(), seller: BANCA.dono, greeting: `${greeting(ctx.clock.hour)}! Chegou coisa nova.`, placeId: `servico${s.id}`, products: produtos, wallet: ctx.wallet, fiadoLimit: 0, names: Object.fromEntries(produtos.map((q) => [q.id, q.nome])), onBuy: () => ctx.audio.oneShot('click', em(0.7, 0, 1)) });
    };
    ctx.ix.add({ name: BANCA.dono, pos: em(0.9, -0.3, 1.3), radius: 1.7, actions: () => (ocupado() ? [] : aberta() ? [{ label: 'Comprar', run: compra }, { label: 'Conversar', run: papo }] : [{ label: 'Ler o horário', run: () => ctx.hud.toast(neg.faltou(s.id) ? 'Seu Hélio não veio hoje.' : quandoAbre(s, ctx.clock), 5) }]) });
    ctx.ix.add({ name: 'Caixa do negócio', pos: em(0.9, 1.35, 1.2), radius: 1.3, actions: () => neg.acoes(ramoDe('banca')) });
    ctx.ix.add({ name: 'Manchetes', pos: em(0.1, -2.0, 1.4), radius: 1.2, actions: () => (ocupado() ? [] : [{ label: 'Ler as manchetes', run: () => {
      ctx.needs?.add('diversao', 3);
      ctx.hud.toast(`Jornal do Bairro: "${sorteia(['Verdão vence de virada e torcida invade a praça', 'Calor de rachar: sorveterias comemoram', 'Bode foge da feira e passeia de ônibus', 'Prefeitura promete tapar buraco. De novo', 'Moradora acha dente de ouro no cuscuz', 'Pescador jura que o peixe era deste tamanho'])}"`, 6);
    } }]) });
    ctx.ix.add({ name: 'Geladeira da banca', pos: em(0.9, 2.2, 1.0), radius: 0.9, actions: () => (ocupado() || !aberta() ? [] : [{ label: `Pegar um guaraná (${brl(150)})`, run: () => {
      if (!neg.tem(s.id) && !ctx.wallet.pay(150)) return ctx.hud.toast(`${BANCA.dono}: "Guaraná é um e cinquenta."`, 3);
      ctx.wallet.addItem('refri_lata');
      ctx.audio.oneShot('click', em(0.9, 2.2, 1));
      ctx.hud.toast(neg.tem(s.id) ? 'Geladinho, por conta da casa.' : 'Geladinho, na sacola.', 3);
    } }]) });

    // os letreiros do lava-jato, da academia e das lojas de bicho
    const l = neg.m.lista.find((q) => q.id === LAVAJATO.servico)!;
    for (const f of [
      ...letreiroDaLoja(l, ['LAVA-JATO ESPUMA', '#1f86b8', '#ffffff', 'LAVAGEM · CERA · POLIMENTO'], '#e8f4f8'),
      ...letreiroDaLoja(neg.m.lista.find((q) => q.id === ACADEMIA.servico)!, ['FERRO BRUTO', '#7d231b', '#f6e7b8', 'ACADEMIA DO MESTRE HAROLDO'], '#7d231b', { larg: 17.6, sai: 1.34, sobe: 0.9, desce: 0.46, lado: 3.6 }),
      ...letreiroDaLoja(neg.m.lista.find((q) => q.id === BALADA.servico)!, ['CLUBE LUA NOVA', '#1b1236', '#ff8ac8', 'SEXTA E SÁBADO · 18 ANOS OU MAIS'], '#2a1a5a', { larg: 13.2, sai: 1.34, sobe: 0.9, desce: 0.46 }),
      ...letreiroDaLoja(neg.m.lista.find((q) => q.id === CINEMA.servico)!, ['CINE JANGADA', '#7a1420', '#ffe08a', 'AÇÃO · TERROR · COMÉDIA'], '#5a1018', { larg: 9.4, sai: 1.5, sobe: 1.86, desce: 0 }),
      ...([[LAR.servico, 'LAR DOS BICHOS', '#3f8a62', '#fff7df', 'ADOÇÃO DE CÃES E GATOS'], [RACAO.servico, 'RAÇÃO DO SERTÃO', '#a8552c', '#fff0c8', 'TUDO PARA O SEU BICHO']] as const).flatMap(([id, nome, fundo, letra, embaixo]) => {
        const s = neg.m.lista.find((q) => q.id === id)!;
        return letreiroDaLoja(s, [nome, fundo, letra, embaixo], fundo, { larg: (s.predio?.largura ?? 8) - 0.1, sai: 1.34, sobe: 0.9, desce: 0.46 });
      }),
    ]) {
      b.scene.add(f.o);
      this.fixos.push(f);
    }
    this.refaz();
  }
  refaz(): void {
    const meu = this.neg.tem(BANCA.servico);
    this.placa.material.map = meu ? signTexture('SOB NOVA DIREÇÃO', '#1f6b3a', '#ffffff') : signTexture('PASSA-SE O PONTO', '#f2c12e', '#8a1c18', brl(RAMOS[0].preco));
  }
  update(cam: THREE.Vector3): void {
    for (const f of this.fixos) f.o.visible = Math.hypot(cam.x - f.x, cam.z - f.z) < LONGE;
    const { ctx, meus } = this.neg;
    const b = meus.get('banca');
    this.aberta = atende(this.neg.m.lista.find((q) => q.id === BANCA.servico)!, ctx.clock) && !b?.fechado && b?.problema?.que !== 'faltou';
    this.porta.visible = !this.aberta && this.fixos[0].o.visible;
  }
}
