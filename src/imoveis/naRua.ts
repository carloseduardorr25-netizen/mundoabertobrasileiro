import * as THREE from 'three';
import type { Builder } from '../world/Builder';
import { Kit } from '../world/Kit';
import type { City } from '../world/city/City';
import { COL, cor } from '../world/city/malha';
import { seat } from '../interaction/props';
import { ocupa, ocupado } from '../world/comercio/util';
import { signTexture } from '../world/textures';
import type { CtxServico } from '../world/servicos/Planta';
import type { Servico } from '../world/servicos/dados';
import { CASAS, CORRETORA, casaDe, type IdCasa } from './dados';
import type { Imoveis } from './Imoveis';

/** Onde vai a placa de cada casa: quanto sai da parede da frente, quanto vai para o lado, altura do meio e largura. */
const PLACA: Record<IdCasa, [number, number, number, number]> = { quitinete: [0.14, 0, 2.62, 1.7], morro: [0.12, 0, 3.05, 1.9], quintal: [0, 1.9, 1.3, 1.9], praia: [0, 0.8, 1.25, 1.9], luxo: [0, -7.6, 1.5, 2.2] };
/** Quanto a cerca da frente fica longe da casa (as que têm cerca, contado da fachada). */
const CERCA: Partial<Record<IdCasa, number>> = { quintal: 3.42, praia: 4.24, luxo: 7.66 };
const LONGE = 130;

/** O alto da casa do morro: o meio dela, com a frente (u) para a rua. */
const LAJE = { x: 243.5, z: -292, ang: 1.43, y: 23.13, u: 4, v: 3.15 };

/** O que as casas à venda têm na rua: placa de "vende-se", a porta da quitinete, o letreiro da corretora e a laje do morro. */
export class NaRua {
  private placas = new Map<IdCasa, THREE.Mesh<THREE.PlaneGeometry, THREE.MeshLambertMaterial>>();
  private laje: THREE.Mesh;
  private fixos: { m: THREE.Object3D; x: number; z: number }[] = [];
  /** Por onde se chega na laje, para os pés, e para onde se olha. */
  readonly chegada: { pos: THREE.Vector3; olha: number };

  constructor(ctx: CtxServico, private im: Imoveis, b: Builder, city: City) {
    const tabua = new THREE.MeshLambertMaterial({ color: '#7a5a38' });
    const painel = (w: number, x: number, y: number, z: number, ang: number, tex: THREE.Texture) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshLambertMaterial({ map: tex }));
      m.position.set(x, y, z);
      m.rotation.y = Math.PI / 2 - ang;
      // (por trás, a tábua)
      const tras = new THREE.Mesh(m.geometry, tabua);
      tras.rotation.y = Math.PI;
      tras.position.z = -0.01;
      m.add(tras);
      b.scene.add(m);
      this.fixos.push({ m, x, z });
      return m;
    };
    const lugar = (s: Servico, u: number, v: number): [number, number, number, number] => {
      // (medido do meio da fachada, e não da porta)
      const q = s.portas[0];
      const [c, n] = [Math.cos(q.ang), Math.sin(q.ang)];
      const meio = this.meio(s);
      return [meio.x + c * (s.predio!.fundo / 2 + u) - n * v, q.y, meio.z + n * (s.predio!.fundo / 2 + u) + c * v, q.ang];
    };
    const k = new Kit(b.physics);
    for (const c of CASAS) {
      const s = im.servico(c.id);
      const [u, v, y, w] = PLACA[c.id];
      const cerca = CERCA[c.id];
      const [x, py, z, ang] = lugar(s, cerca ? cerca : u, v);
      this.placas.set(c.id, painel(w, x, py + y, z, ang, signTexture('VENDE-SE', '#f2c12e', '#b3201c', CORRETORA.nome)));
    }
    // a porta da quitinete, ao lado da loja
    {
      const p = im.servico('quitinete').portas[0];
      const [c, n] = [Math.cos(p.ang), Math.sin(p.ang)];
      const em = (u: number, v: number): [number, number] => [p.x + c * u - n * v, p.z + n * u + c * v];
      const bota = (u: number, v: number, y: number, t: [number, number, number], cr: THREE.Color) => {
        const [x, z] = em(u, v);
        k.caixa('liso', t, [x, p.y + y, z], cr, { ang: p.ang, colide: false });
      };
      const [quadro, folha, fundo] = [cor('#e8e0cc'), cor('#7a4a2a'), cor('#925c36')];
      for (const s of [-1, 1]) bota(0.03, s * 0.53, 0, [0.12, 2.32, 0.12], quadro);
      bota(0.03, 0, 2.2, [1.18, 0.12, 0.12], quadro);
      bota(0.02, 0, 0, [0.94, 2.2, 0.06], folha);
      for (const y of [0.18, 1.18]) for (const s of [-1, 1]) bota(0.055, s * 0.21, y, [0.33, 0.84, 0.02], fundo);
      bota(0.08, 0.38, 1.02, [0.05, 0.14, 0.05], cor('#d8b04a'));
      bota(0.3, 0, -0.02, [1.2, 0.06, 0.6], COL.concreto);
    }
    // letreiro da corretora
    {
      const s = im.corretora;
      const [x, y, z, ang] = lugar(s, 0.2, 0);
      painel(6.4, x, y + 3.35, z, ang, signTexture('CHAVE CERTA', '#1f4f8a', '#ffd84a', 'IMÓVEIS · COMPRA E VENDA DE CASAS'));
    }

    this.frenteDeLuxo(lugar(im.servico('luxo'), 0, 0), b, city);

    // ---------- a laje do morro ----------
    const L = LAJE;
    const [c, n] = [Math.cos(L.ang), Math.sin(L.ang)];
    const em = (u: number, v: number, y = 0): [number, number, number] => [L.x + c * u - n * v, L.y + y, L.z + n * u + c * v];
    const cx = (mat: Parameters<Kit['caixa']>[0], t: [number, number, number], u: number, v: number, y: number, cr: THREE.Color, colide = true, topo?: THREE.Color) => k.caixa(mat, t, em(u, v, y), cr, { ang: L.ang, colide, topo: topo ? ['laje', topo] : undefined, baixo: y > 0.3 });
    const [rosa, tampa, tijolo] = [cor('#d98a5a'), cor('#b9b4aa'), cor('#ffffff')];
    for (const s of [-1, 1]) {
      cx('reboco', [L.v * 2, 0.86, 0.12], s * (L.u - 0.08), 0, 0, rosa, true, tampa);
      cx('reboco', [0.12, 0.86, L.u * 2 - 0.3], 0, s * (L.v - 0.08), 0, rosa, true, tampa);
    }
    cx('laje', [L.v * 2 - 0.3, 0.03, L.u * 2 - 0.3], 0, 0, 0, cor('#c98a6a'), false);
    // o alçapão da escada
    cx('reboco', [1.0, 0.42, 1.0], -3.1, 2.35, 0, rosa, true, tampa);
    cx('tabua', [0.84, 0.05, 0.84], -3.1, 2.35, 0.42, cor('#7a4a2a'), false);
    // churrasqueira de tijolo com a chaminé
    cx('tijolo', [1.3, 0.86, 0.6], -3.3, -1.6, 0, tijolo, true, tampa);
    cx('liso', [0.86, 0.04, 0.42], -3.28, -1.6, 0.87, cor('#2a2320'), false);
    for (let i = 0; i < 5; i++) k.haste('liso', em(-3.45 + i * 0.09, -2.0, 0.97), em(-3.45 + i * 0.09, -1.2, 0.97), 0.008, cor('#9aa0a2'));
    cx('tijolo', [1.3, 0.75, 0.12], -3.62, -1.6, 0.86, tijolo, false);
    cx('tijolo', [0.42, 1.0, 0.36], -3.5, -1.6, 1.6, tijolo, false, tampa);
    // varal com roupa
    for (const s of [-1, 1]) k.haste('tabua', em(-0.9 + s * 1.9, 2.55), em(-0.9 + s * 1.9, 2.55, 1.95), 0.035, cor('#8a5a34'));
    k.haste('liso', em(-2.8, 2.55, 1.88), em(1.0, 2.55, 1.88), 0.007, COL.branco);
    for (const [i, t] of ['#f2efe6', '#3f78aa', '#e0443a', '#f2c12e', '#f2efe6'].entries()) cx('liso', [0.02, i % 2 ? 0.62 : 0.95, i % 2 ? 0.46 : 0.62], -2.3 + i * 0.72, 2.55, i % 2 ? 1.24 : 0.92, cor(t), false);
    // caixa d'água azul e a antena
    cx('tijolo', [1.1, 0.5, 1.1], -3.2, 0.35, 0, tijolo, true, tampa);
    for (const a of [0, Math.PI / 6, Math.PI / 3]) k.caixa('liso', [0.84, 0.72, 0.84], em(-3.2, 0.35, 0.5 + a * 0.001), cor('#2f6fb8'), { ang: L.ang + a, colide: !a });
    for (const a of [0, Math.PI / 4]) k.caixa('liso', [0.62, 0.1, 0.62], em(-3.2, 0.35, 1.22 + a * 0.001), cor('#3a7cc8'), { ang: L.ang + a, colide: false });
    k.haste('liso', em(-3.7, 0.95, 0), em(-3.7, 0.95, 2.9), 0.02, cor('#aeb4b8'));
    for (let i = 0; i < 4; i++) k.haste('liso', em(-3.7, 0.55 + i * 0.06, 2.35 + i * 0.15), em(-3.7, 1.35 - i * 0.06, 2.35 + i * 0.15), 0.009, cor('#aeb4b8'));
    // mesa com bancos e os vasos na beira
    cx('liso', [0.9, 0.05, 0.9], 1.6, -0.5, 0.72, cor('#f4f4f0'), false);
    cx('liso', [0.12, 0.72, 0.12], 1.6, -0.5, 0, cor('#e4e4de'), true);
    for (const s of [-1, 1]) {
      const [x, y, z] = em(1.6, -0.5 + s * 0.85);
      cx('liso', [0.44, 0.05, 0.44], 1.6, -0.5 + s * 0.85, 0.42, cor('#e8b02a'), false);
      cx('liso', [0.05, 0.45, 0.42], 1.6, -0.5 + s * 1.05, 0.45, cor('#e8b02a'), false);
      for (const a of [-1, 1]) for (const d of [-1, 1]) k.haste('liso', em(1.6 + a * 0.18, -0.5 + s * 0.85 + d * 0.17), em(1.6 + a * 0.18, -0.5 + s * 0.85 + d * 0.17, 0.42), 0.018, cor('#d8a020'));
      seat(ctx, 'Cadeira da laje', new THREE.Vector3(x, y + 0.45, z), Math.atan2(c, n), () => [], 'Sentar');
    }
    for (const [i, v] of [-2.4, -1.2, 1.3, 2.4].entries()) {
      cx('concreto', [0.32, 0.3, 0.32], 3.55, v, 0, cor('#b4603c'), false);
      for (let j = 0; j < 6; j++) {
        const a = j * 1.05 + i;
        k.haste('liso', em(3.55, v, 0.28), em(3.55 + Math.cos(a) * 0.24, v + Math.sin(a) * 0.24, 0.62 + (j % 3) * 0.12), 0.03, j % 2 ? cor('#3f7d35') : cor('#5a9a45'));
      }
    }
    this.laje = new THREE.Mesh(k.pb.geometry()!, city.nearMat);
    this.laje.name = 'cenario';
    this.laje.castShadow = this.laje.receiveShadow = true;
    this.laje.matrixAutoUpdate = false;
    b.scene.add(this.laje);

    const [x, y, z] = em(-1.9, 1.3, 0.03);
    this.chegada = { pos: new THREE.Vector3(x, y, z), olha: Math.atan2(c, n) };
    const [ax, ay, az] = em(-2.7, 2.2, 0.8);
    ctx.ix.add({ name: 'Alçapão da laje', pos: new THREE.Vector3(ax, ay, az), radius: 1.5, actions: () => (ocupado() ? [] : [{ label: 'Descer', run: () => im.desceDaLaje() }]) });
    const [bx, by, bz] = em(-2.8, -1.6, 1.0);
    ctx.ix.add({ name: 'Churrasqueira', pos: new THREE.Vector3(bx, by, bz), radius: 1.5, actions: () => (ocupado() || !im.minha('morro') ? [] : im.acoesDoChurrasco()) });
    const [vx, vy, vz] = em(3.6, 0, 1.1);
    ctx.ix.add({ name: 'Vista da laje', pos: new THREE.Vector3(vx, vy, vz), radius: 1.6, actions: () => (ocupado() ? [] : [{ label: 'Olhar a cidade', run: () => {
      ocupa(900);
      ctx.needs?.add('diversao', 6);
      ctx.hud.toast(ctx.clock.hour > 18 || ctx.clock.hour < 5.5 ? 'De noite a cidade vira um presépio de luzinhas.' : 'Dá para ver o mar lá longe, e o Centro inteiro.', 5);
    } }]) });
    this.refaz();
  }
  /** A frente da casa do Bairro Alto: reboco claro, janelões, varanda e a entrada com colunas. */
  private frenteDeLuxo([x, y, z, ang]: [number, number, number, number], b: Builder, city: City): void {
    const k = new Kit(b.physics);
    const [c, n] = [Math.cos(ang), Math.sin(ang)];
    const cx = (mat: Parameters<Kit['caixa']>[0], t: [number, number, number], u: number, v: number, yy: number, cr: THREE.Color, colide = false, glow = 0) => k.caixa(mat, t, [x + c * u - n * v, y + yy, z + n * u + c * v], cr, { ang, colide, baixo: yy > 0.3, glow });
    const [creme, branco, pedra, madeira, vidro, ferro] = ['#f0e6d0', '#fbfaf4', '#a8927a', '#8a5230', '#ffffff', '#2a2d2f'].map(cor);
    // o reboco novo por cima do velho, com a pedra no pé e a porta e a garagem livres
    cx('liso', [19.6, 6.0, 0.1], 0.05, -0.4, 0, creme);
    cx('liso', [3.3, 3.4, 0.1], 0.05, 11.05, 2.6, creme);
    cx('liso', [2.5, 3.6, 0.1], 0.05, -11.45, 2.4, creme);
    for (const [v, w] of [[-0.4, 19.6]] as const) cx('rocha', [w, 0.7, 0.16], 0.08, v, 0, pedra);
    cx('liso', [25.5, 0.22, 0.4], 0.2, 0, 5.9, branco);
    cx('liso', [25.4, 0.16, 0.24], 0.12, 0, 2.95, branco);
    // faixa de pedra do chão ao telhado
    cx('rocha', [1.7, 5.9, 0.22], 0.11, -8.6, 0, pedra);
    const janela = (v: number, yy: number, w: number, h: number) => {
      cx('liso', [w + 0.24, h + 0.24, 0.14], 0.08, v, yy - 0.12, branco);
      cx('vitrine', [w, h, 0.16], 0.09, v, yy, vidro);
    };
    for (const v of [-4.9, 0.2, 5.6]) (janela(v, 0.85, 3.4, 1.75), janela(v, 3.35, 3.4, 2.2));
    // varanda corrida com guarda-corpo
    cx('liso', [10.4, 0.18, 1.3], 0.7, 2.9, 3.02, branco);
    for (let i = 0; i <= 26; i++) cx('liso', [0.03, 0.9, 0.03], 1.28, -2.24 + i * 0.395, 3.2, ferro);
    cx('liso', [10.4, 0.06, 0.07], 1.28, 2.9, 4.08, madeira);
    for (const v of [-2.25, 8.05]) cx('liso', [0.05, 0.94, 1.2], 0.68, v, 3.2, branco);
    // entrada: colunas, laje e o degrau de pedra
    for (const v of [-12.5, -10.1]) {
      cx('liso', [0.34, 2.75, 0.34], 2.0, v, 0, branco, true);
      cx('rocha', [0.44, 0.5, 0.44], 2.0, v, 0, pedra);
    }
    cx('liso', [3.2, 0.26, 2.4], 1.25, -11.3, 2.7, branco);
    cx('concreto', [2.6, 0.05, 2.2], 1.15, -11.3, -0.02, cor('#d9d2c4'));
    for (const v of [-10.0, 7.9]) cx('liso', [0.14, 0.26, 0.14], 0.2, v, 2.2, cor('#ffe9b0'), false, 1);
    // jardineira na frente das janelas
    cx('tijolo', [15.6, 0.42, 0.7], 0.55, 0.3, -0.05, cor('#ffffff'));
    const folha = [cor('#3f7d35'), cor('#5a9a45'), cor('#d8486a')];
    for (let i = 0; i < 38; i++) cx('liso', [0.34, 0.28 + (i % 3) * 0.09, 0.4], 0.55 + (i % 2) * 0.12, -7.2 + i * 0.405, 0.32, folha[i % 7 === 3 ? 2 : i % 2]);
    const m = new THREE.Mesh(k.pb.geometry()!, city.nearMat);
    m.name = 'cenario';
    m.castShadow = m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    b.scene.add(m);
    this.fixos.push({ m, x, z });
  }
  /** O meio do prédio deste serviço. */
  private meio(s: Servico): { x: number; z: number } {
    const c = CASAS.find((q) => q.servico === s.id) ?? CORRETORA;
    return this.im.meioDoPredio(c.bloco, c.indice);
  }
  /** Mudou de dono: troca a placa. */
  refaz(): void {
    for (const [id, m] of this.placas) {
      const q = this.im.minha(id);
      m.material.map = q ? signTexture('VENDIDO', '#b3201c', '#ffffff', CORRETORA.nome) : signTexture('VENDE-SE', '#f2c12e', '#b3201c', CORRETORA.nome);
    }
  }
  noAlto(p: THREE.Vector3): boolean {
    return Math.hypot(p.x - LAJE.x, p.z - LAJE.z) < 9 && Math.abs(p.y - LAJE.y) < 4;
  }
  update(cam: THREE.Vector3): void {
    for (const q of this.fixos) q.m.visible = Math.hypot(cam.x - q.x, cam.z - q.z) < LONGE;
    this.laje.visible = Math.hypot(cam.x - LAJE.x, cam.z - LAJE.z) < 190 || Math.hypot(cam.x - 226, cam.z - 119) < LONGE;
  }
}
export const nomeDaCasa = (id: IdCasa): string => casaDe(id).nome;
