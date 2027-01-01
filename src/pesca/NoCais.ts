import * as THREE from 'three';
import { freguesLook, Pessoa } from '../world/comercio/gente';
import { ocupado } from '../world/comercio/util';
import { Montagem } from '../world/servicos/Montagem';
import type { CtxServico } from '../world/servicos/Planta';
import { NO_PIER, PEIXE, TORNEIO, Y_DO_CAIS } from './dados';
import type { Pesca } from './Pesca';
import { emPier } from '../world/marcos/pier';
import { PIER } from '../world/marcos/dados';

const PI = Math.PI;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const LONGE = 90;
/** Onde o Seu Raimundo fica, na ponta do Cais da Lagoa. */
const DELE = { x: 751.5, z: 508.5 };
/** Os rivais do domingo, no corredor do cais: lugar e para onde olham. */
const RIVAIS: [number, number, number][] = [[750.35, 502, PI / 2], [748.25, 498, -PI / 2], [750.35, 493.5, PI / 2], [748.25, 489, -PI / 2]];

/** O canto do Seu Raimundo no cais: o banquinho, a tarrafa secando, a tábua dos recordes, e o povo do campeonato. */
export class NoCais {
  private raiz = new THREE.Group();
  private placa: THREE.Mesh;
  private tela = document.createElement('canvas');
  private faixa: THREE.Mesh;
  private varas: THREE.Mesh;
  private escrito = '';

  constructor(private c: () => CtxServico, private p: Pesca) {
    const ctx = c();
    const Y = Y_DO_CAIS;
    this.raiz.name = 'canto do pescador';
    ctx.b.scene.add(this.raiz);
    const raimundo = new Pessoa(ctx, { get open() { const h = ctx.clock.hour; return h >= 4 && h < 21; } }, {
      look: () => {
        const l = freguesLook({ nome: 'Seu Raimundo da Lagoa', jeito: 'senhor' });
        return { ...l, skin: '#7a4c30', hair: '#e2e0da', mustache: true, belly: true, outfit: { ...l.outfit, shirt: '#3f7f8a', estampa: 'botoes', shorts: '#8a7a5a', cap: '#d8c08a', sandal: '#3b2616' } };
      },
      pos: V(DELE.x, Y, DELE.z), yaw: PI + 0.35, jeito: 'atende',
    });
    ctx.ix.add({ name: 'Seu Raimundo', pos: V(DELE.x, Y + 1.3, DELE.z), radius: 2.1, actions: () => (raimundo.aqui && !p.ativo && !ocupado() && !ctx.player.anchor ? [{ label: p.vara ? 'Falar com Seu Raimundo' : 'Aprender a pescar', run: () => p.raimundo() }] : []) });
    this.ta0 = () => raimundo.aqui;
    for (const [u, v, r] of NO_PIER) {
      const q = emPier(u, v);
      const a = Math.atan2(PIER.dz, PIER.dx) + r;
      p.ponto({ nome: 'Guarda-corpo do píer', agua: 'pier', x: q.x, z: q.z, olha: Math.atan2(Math.cos(a), Math.sin(a)) });
    }

    // ---- o canto dele
    const m = new Montagem(V(752.9, Y, 508), 0);
    const [MAD, ESC, BR] = ['#9a7046', '#6a4a2c', '#f2f0e8'];
    // banquinho
    m.caixa(0.36, 0.05, 0.3, 0, 0.4, 0.1, MAD);
    for (const [x, z] of [[-0.14, -0.1], [0.14, -0.1], [-0.14, 0.1], [0.14, 0.1]]) m.haste([x, 0, z + 0.1], [x * 0.8, 0.41, z * 0.8 + 0.1], 0.016, ESC);
    // isopor com o gelo aparecendo e o rabo de um peixe para fora
    m.caixa(0.62, 0.36, 0.4, 0.75, 0, 0.15, BR).caixa(0.56, 0.02, 0.34, 0.75, 0.355, 0.15, '#cfe4ea').caixa(0.62, 0.05, 0.4, 0.75, 0.34, -0.22, BR, 0, -1.1);
    m.pano([0.88, 0.37, 0.15], [1.02, 0.56, 0.1], [1.1, 0.47, 0.15], [0.98, 0.37, 0.17], '#8a969a');
    m.bola(0.05, 0.6, 0.37, 0.1, '#e6f2f4').bola(0.04, 0.7, 0.37, 0.24, '#dcecf0');
    // balde de minhoca
    m.haste([0.1, 0, 0.72], [0.1, 0.24, 0.72], 0.12, '#2f6fa8', 10).haste([0.1, 0.235, 0.72], [0.1, 0.25, 0.72], 0.105, '#3a2818', 10);
    for (const [x, z] of [[0.05, 0.7], [0.14, 0.76], [0.1, 0.66]]) m.haste([x, 0.25, z], [x + 0.05, 0.262, z + 0.02], 0.007, '#c8705a', 4);
    // a tarrafa secando no varal
    for (const x of [1.55, 3.35]) m.haste([x, 0, -0.45], [x, 1.95, -0.45], 0.035, ESC);
    m.haste([1.5, 1.9, -0.45], [3.4, 1.9, -0.45], 0.02, MAD);
    for (let i = 0; i <= 12; i++) {
      const x = 1.65 + i * 0.133;
      m.haste([x, 1.9, -0.45], [x + Math.sin(i * 2.1) * 0.06, 0.62 + Math.sin(i * 1.3) * 0.1, -0.45 + Math.cos(i) * 0.04], 0.005, '#cfd8c8', 3);
    }
    for (let i = 0; i < 8; i++) m.haste([1.65, 1.78 - i * 0.15, -0.45], [3.25, 1.76 - i * 0.15 + Math.sin(i) * 0.04, -0.45], 0.005, '#cfd8c8', 3);
    for (let i = 0; i < 7; i++) m.bola(0.035, 1.7 + i * 0.25, 0.6 + Math.sin(i * 2.4) * 0.07, -0.45, i % 2 ? '#e8641e' : '#f2c21a');
    // radinho de pilha e a garrafa de café
    m.caixa(0.2, 0.13, 0.07, 0.72, 0.38, 0.3, '#2a2d31').haste([0.8, 0.5, 0.3], [0.92, 0.78, 0.3], 0.004, '#c8ccd0', 3);
    m.haste([0.42, 0, 0.5], [0.42, 0.24, 0.5], 0.05, '#b8322a', 8).haste([0.42, 0.24, 0.5], [0.42, 0.3, 0.5], 0.035, '#e8e4da', 8);
    // as pernas da tábua dos recordes
    const [tx, tz] = [746.75 - 752.9, 511.05 - 508];
    for (const s of [-0.42, 0.42]) m.haste([tx + s, 0, tz], [tx + s, 1.72, tz], 0.026, ESC);
    m.caixa(0.98, 0.74, 0.04, tx, 0.93, tz + 0.01, ESC);
    this.raiz.add(m.malha('canto do Seu Raimundo'));
    const b = ctx.b.physics;
    b.addStaticBox([0.62, 0.4, 0.42], [753.65, Y + 0.2, 508.15]);
    b.addStaticBox([1.9, 1.9, 0.08], [755.35, Y + 0.95, 507.55]);
    b.addStaticBox([0.98, 1.7, 0.08], [746.75, Y + 0.85, 511.06]);

    this.tela.width = 512;
    this.tela.height = 384;
    const tex = new THREE.CanvasTexture(this.tela);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    this.placa = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.69), new THREE.MeshLambertMaterial({ map: tex }));
    this.placa.position.set(746.75, Y + 1.3, 511.035);
    this.placa.rotation.y = PI;
    this.raiz.add(this.placa);
    ctx.ix.add({ name: 'Tábua dos recordes', pos: V(746.75, Y + 1.2, 510.9), radius: 1.4, actions: () => [{ label: 'Ler', run: () => ctx.hud.toast(this.maior ? `O maior peixe da sua história: ${this.maior}. O resto está no seu caderninho, na página Pesca.` : 'A tábua está esperando o seu nome. Pegue um peixe para estrear!', 5) }] });

    // ---- domingo: a faixa do campeonato e as varas dos rivais
    const f = new Montagem(V(749.3, Y, 480.6), 0);
    for (const s of [-1.75, 1.75]) f.haste([s, -0.6, 0], [s, 3.3, 0], 0.04, ESC);
    this.raiz.add((this.faixa = f.malha('mastros')));
    const t = document.createElement('canvas');
    t.width = 1024;
    t.height = 192;
    const g = t.getContext('2d')!;
    g.fillStyle = '#1f6f9a';
    g.fillRect(0, 0, 1024, 192);
    g.fillStyle = '#f2c21a';
    g.fillRect(0, 0, 1024, 14);
    g.fillRect(0, 178, 1024, 14);
    g.fillStyle = '#fff8e4';
    g.textAlign = 'center';
    g.font = '900 78px Arial';
    g.fillText('CAMPEONATO DE PESCA', 512, 96, 980);
    g.font = '700 46px Arial';
    g.fillText('todo domingo · Cais da Lagoa', 512, 154);
    const ft = new THREE.CanvasTexture(t);
    ft.colorSpace = THREE.SRGBColorSpace;
    for (const r of [PI, 0]) {
      const q = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 0.66), new THREE.MeshLambertMaterial({ map: ft }));
      q.position.set(0, 2.9, r ? -0.02 : 0.02);
      q.rotation.y = r;
      this.faixa.add(q);
    }
    const vs = new Montagem(V(749.3, Y, 496), 0);
    RIVAIS.forEach(([x, z, r], i) => {
      const [dx, px, pz] = [Math.sin(r), x - 749.3, z - 496];
      const fim: [number, number, number] = [px + dx * 2.3, 2.1, pz + 0.2];
      vs.haste([px + dx * 0.25, 0.95, pz], fim, 0.011, ['#c8a050', '#2f5f8a', '#8a1f1a', '#3a6a3a'][i], 5);
      vs.haste(fim, [px + dx * 4.6, -0.68, pz + 0.5], 0.004, '#f0f2ee', 3).bola(0.07, px + dx * 4.6, -0.68, pz + 0.5, '#e8321e');
      vs.haste([px - dx * 0.1, 0, pz + 0.5], [px - dx * 0.1, 0.22, pz + 0.5], 0.11, ['#d8dadb', '#2f6fa8', '#e8b02a', '#3a9a6a'][i], 8);
    });
    this.raiz.add((this.varas = vs.malha('varas dos rivais')));
    const tem = { get open() { return torneio(); } };
    const torneio = () => !ctx.clock.weekday && ctx.clock.hour >= TORNEIO.abre - 1 && ctx.clock.hour < TORNEIO.fecha + 1;
    this.torneio = torneio;
    TORNEIO.rivais.forEach((r, i) => {
      const [x, z, yaw] = RIVAIS[i];
      const q = new Pessoa(ctx, tem, { look: () => freguesLook(r), pos: V(x, Y, z), yaw, jeito: 'olha' });
      const falas = ['Hoje o troféu dorme lá em casa.', 'Shhh! Tá espantando o peixe.', 'Ano passado eu ganhei... quase.', 'Minha isca é segredo de família.'];
      ctx.ix.add({ name: r.nome, pos: V(x, Y + 1.3, z), radius: 1.3, actions: () => (q.aqui ? [{ label: 'Conversar', run: () => ctx.hud.toast(`${r.nome}: "${falas[(i + ctx.clock.day) % 4]}"`, 4) }] : []) });
    });
    this.refaz();
  }
  private ta0: () => boolean;
  private torneio: () => boolean;
  get ta(): boolean {
    return this.ta0();
  }
  private get maior(): string {
    const [id, r] = Object.entries(this.p.recordes ?? {}).sort((a, b) => b[1].kg - a[1].kg)[0] ?? [];
    return id ? `${r!.kg.toFixed(1).replace('.', ',')} kg, ${PEIXE[id].nome.toLowerCase()}` : '';
  }
  /** Repinta a tábua dos recordes. */
  refaz(): void {
    const t = `${this.maior}|${this.p.vitorias ?? 0}`;
    if (t === this.escrito) return;
    this.escrito = t;
    const g = this.tela.getContext('2d')!;
    g.fillStyle = '#efe2c0';
    g.fillRect(0, 0, 512, 384);
    g.strokeStyle = '#2f7fa8';
    g.lineWidth = 10;
    g.strokeRect(10, 10, 492, 364);
    g.textAlign = 'center';
    g.fillStyle = '#1c3f5e';
    g.font = '900 46px Arial';
    g.fillText('O MAIOR DO CAIS', 256, 72, 460);
    g.font = '700 31px Arial';
    const linhas: [string, string][] = [['Seu Raimundo', '62 kg, pirarucu'], ['Você', this.maior || 'ainda nada...'], ['Seu Tião', '50 kg (ele diz)'], ['Campeonatos seus', String(this.p.vitorias ?? 0)]];
    linhas.forEach(([a, b], i) => {
      const y = 134 + i * 62;
      g.textAlign = 'left';
      g.fillStyle = i === 1 ? '#b8321e' : '#3a2a1a';
      g.fillText(a, 36, y, 205);
      g.textAlign = 'right';
      g.fillText(b, 476, y, 222);
      g.fillStyle = '#c9b88a';
      g.fillRect(32, y + 16, 448, 3);
    });
    ((this.placa.material as THREE.MeshLambertMaterial).map as THREE.Texture).needsUpdate = true;
  }
  update(): void {
    const f = this.c().player.feet();
    this.raiz.visible = Math.hypot(f.x - 749, f.z - 500) < LONGE;
    if (!this.raiz.visible) return;
    this.faixa.visible = this.varas.visible = this.torneio();
  }
}
