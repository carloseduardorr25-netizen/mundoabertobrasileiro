import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { seat } from '../../interaction/props';
import type { Action, Interactable } from '../../interaction/Interaction';
import { itemName } from '../../economy/Items';
import type { PlaceHours } from '../../economy/Schedule';
import type { MapOnibus } from '../../ui/BigMap';
import { greeting } from '../Bodega';
import type { CityData } from '../city/CityData';
import { freguesLook, Pessoa } from '../comercio/gente';
import { conversa, ocupado, passaTempo, sorteia } from '../comercio/util';
import type { Campo } from '../moradores/Racha';
import { Montagem } from './Montagem';
import { atende, type JeitoDeGente, type ProdutoCurto, type Servico } from './dados';
import type { CtxServico } from './Planta';
import { FARDA } from './usos';
import { noPosto, postoDoServico } from '../postos/dados';
import { pisoDaLoja } from '../postos/desenho';

const PI = Math.PI;
/** Até que distância cada lugar é desenhado. */
const LONGE = 190;

interface Lugar {
  x: number;
  z: number;
  malhas: THREE.Object3D[];
  corpos: RAPIER.Collider[];
  quando?: () => boolean;
}

/** Onde ficam os campos e as quadras (o comprido é o x local). */
const CAMPOS: Record<number, Omit<Campo, 'nome' | 'tem'> & { chao: 'nada' | 'quadra' | 'cal' }> = {
  9: { x: -69.5, z: 54.5, giro: PI / 2, comprido: 35, largo: 20, gol: 4.8, chao: 'nada' },
  38: { x: 1246.4, z: 241.2, giro: 0, comprido: 34, largo: 18, gol: 3.2, chao: 'quadra' },
  69: { x: -100.5, z: 457.6, giro: 0, comprido: 26, largo: 14, gol: 3, chao: 'quadra' },
  96: { x: -3, z: 759.8, giro: 0, comprido: 54, largo: 34, gol: 6, chao: 'cal' },
};

/** Barracas da feira: o que vendem e a cor da lona. */
const BARRACAS: { nome: string; lona: string; vende: string[] | null; monte: string[]; falas: string[] }[] = [
  { nome: 'Barraca de frutas', lona: '#d8352a', vende: ['caju', 'manga', 'banana', 'melancia'], monte: ['#e8a020', '#d9402a', '#f0c62a', '#5f9a35', '#e8702a', '#c9b02a'], falas: ['Olha a fruta, freguês! Doce que nem mel!', 'Três é um real, três é um real!', 'Prova esse caju, prova!'] },
  { nome: 'Queijo e castanha', lona: '#2467b8', vende: ['queijo', 'castanha', 'rapadura', 'farinha'], monte: ['#f0dca0', '#c99a5a', '#8a5426', '#f3efe2', '#e8cf8a', '#b5803a'], falas: ['Queijo coalho do sertão, pode provar!', 'Castanha torrada hoje cedo.', 'Rapadura do Cariri, da boa!'] },
  { nome: 'Pastel e caldo de cana', lona: '#e8a800', vende: ['pastel', 'caldo_cana'], monte: ['#d9a03a', '#cf8f2a', '#dba848', '#c98a2a', '#a8c060', '#9ab850'], falas: ['Pastel saindo na hora!', 'Caldo de cana geladinho, com limão ou sem?', 'No fim da feira fica mais barato.'] },
  { nome: 'Barraca de verduras', lona: '#2f8f3a', vende: ['verdura'], monte: ['#3f8a35', '#d9402a', '#e8702a', '#5fa83f', '#f1efe0', '#7a3a7a'], falas: ['Leva o coentro que eu dou o cheiro-verde.', 'Tomate, cebola, pimentão... tudo fresquinho!', 'Só vendo pra quem vai fazer panelada, viu?'] },
  { nome: 'Tapioca e beiju', lona: '#f1efe6', vende: ['tapioca', 'beiju', 'farinha'], monte: ['#fbf8ee', '#f1e6c8', '#fbf8ee', '#e8d9b0', '#f6efdc', '#fbf8ee'], falas: ['Goma peneirada hoje!', 'Beiju crocante, faz barulho na boca!', 'Tapioca boa não gruda no dente.'] },
  { nome: 'Barraca de redes', lona: '#7a3a8a', vende: ['rede'], monte: ['#c9403a', '#3a6ab0', '#e8b02a', '#3a9a6a', '#e87a9a', '#f1efe6'], falas: ['Rede de casal, de solteiro e de quem brigou!', 'Pode deitar pra testar. Só não pode dormir.', 'Essa aqui aguenta até o sogro!'] },
  { nome: 'Coco e melancia', lona: '#e8702a', vende: ['coco', 'melancia'], monte: ['#5f9a35', '#5f9a35', '#6fa83f', '#3f7a35', '#4f8a35', '#3f7a35'], falas: ['Melancia doce ou seu dinheiro de volta!', 'Coco gelado, freguesia!', 'Bate nela e escuta: tá madura!'] },
  { nome: 'Barraca de panelas', lona: '#1f8f8a', vende: ['panela'], monte: ['#a8552a', '#8a4220', '#b5653a', '#9aa0a4', '#c0c6ca', '#7a3a1c'], falas: ['Panela de barro, comida com gosto de vó!', 'Alumínio batido, dura três casamentos!', 'Essa não gruda nem fofoca!'] },
  { nome: 'Carne de sol', lona: '#a8322a', vende: ['carne', 'linguica'], monte: ['#8a2f26', '#a84432', '#8a2f26', '#b0503a', '#9a3a2c', '#a84432'], falas: ['Carne de sol sequinha, do sertão!', 'Linguiça caseira, eu mesmo faço!', 'Pro baião ficar completo!'] },
  { nome: 'Brinquedos e pipas', lona: '#f4c62a', vende: ['pipa', 'bola', 'gibi'], monte: ['#e8483c', '#3a8fd0', '#58b04a', '#f4c62a', '#e87ab0', '#f7f3ea'], falas: ['Pipa que voa sozinha!', 'Leva a bola, que a pelada é hoje!', 'Gibi usado, história nova!'] },
  { nome: 'Barraca de grãos', lona: '#2467b8', vende: ['arroz', 'feijao', 'farinha', 'cafe'], monte: ['#f6f1df', '#7a3a24', '#e8d9a8', '#4a2f1c', '#c9a050', '#2a2420'], falas: ['Feijão novo, cozinha rapidinho!', 'Farinha fininha de Quixelô!', 'Pesa certo, pode conferir!'] },
  { nome: 'Café e bolo', lona: '#8a5a34', vende: ['cafe_leite', 'bolo', 'paodoce'], monte: ['#e8b840', '#d99a3a', '#f4d27a', '#c9803a', '#e8b840', '#d99a3a'], falas: ['Cafezinho pra acordar a feira!', 'Bolo de milho quentinho!', 'Senta que o café é passado agora!'] },
  { nome: 'Fitas e radinhos', lona: '#3a3f7a', vende: ['radinho', 'cruzadinha', 'vela'], monte: ['#2a2d31', '#c9402a', '#3a6ab0', '#2a2d31', '#d8dadb', '#58b04a'], falas: ['Fita do forró original, quase!', 'Radinho pega até rádio de fora!', 'Com pilha e tudo, freguês!'] },
  { nome: 'Caldo e pamonha', lona: '#58a03a', vende: ['caldo', 'pamonha'], monte: ['#c4cf6a', '#a9bd52', '#c4cf6a', '#b8c45a', '#a9bd52', '#d2d97a'], falas: ['Caldo de mocotó levanta até defunto!', 'Pamonha de milho verde, saiu agora!', 'Quem toma meu caldo não falta serviço!'] },
];

/** Barraca do mirante: todo dia, até o povo ir embora depois do pôr do sol. */
const HORAS_DA_BARRACA: PlaceHours = { nome: 'Lanche do Mirante', horarios: [{ dias: [0, 1, 2, 3, 4, 5, 6], faixas: [[8, 21]] }] };

export interface MundoAoAr {
  data: CityData;
  scene: THREE.Scene;
  lista: Servico[];
  onibus: () => MapOnibus | null;
  /** Abre o mapa grande mostrando as linhas de ônibus. */
  verLinhas: () => void;
  /** Beira do terraço do mirante (natureza/Serra.ts). */
  vista: THREE.Vector3;
}

/** Os serviços sem prédio: postos, feira, campos, praças, terminal, mirante e cemitério. */
export class AoAr {
  readonly campos: Campo[] = [];
  private lugares: Lugar[] = [];
  private relogio = 0;
  private arvores: [number, number][] = [];

  constructor(
    private ctx: CtxServico,
    private m: MundoAoAr,
  ) {
    for (const [k, b] of m.data.blocks) {
      const a = b.props?.arvores;
      if (!a) continue;
      const [ox, oz] = m.data.blockOrigin(...(k.split(',').map(Number) as [number, number]));
      for (let i = 0; i + 4 <= a.length; i += 4) this.arvores.push([ox + a[i] / 10, oz + a[i + 1] / 10]);
    }
    for (const s of m.lista) {
      if (s.tipo === 'posto') this.posto(s);
      else if (s.tipo === 'feira') this.feira(s);
      else if (CAMPOS[s.id]) this.campo(s);
      else if (s.tipo === 'praca') this.praca(s);
      else if (s.tipo === 'terminal') this.terminal(s);
      else if (s.tipo === 'mirante') this.mirante(s);
      else if (s.tipo === 'cemiterio') this.cemiterio(s);
      else if (s.tipo === 'shopping') this.shopping(s);
    }
    this.confere();
  }

  // ------------------------------------------------------------ ajudantes

  private chao(x: number, z: number): number {
    return this.m.data.heightAt(x, z) + 0.05;
  }

  private poe(l: Omit<Lugar, 'corpos'>, faz?: () => void): Lugar {
    for (const q of l.malhas) this.m.scene.add(q);
    const F = this.ctx.b.physics;
    const antes = F.coleta;
    F.coleta = [];
    faz?.();
    const lugar: Lugar = { ...l, corpos: F.coleta };
    F.coleta = antes;
    this.lugares.push(lugar);
    return lugar;
  }

  private bate(t: Montagem, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0): void {
    const p = t.em(x, y + h / 2, z);
    this.ctx.b.physics.addStaticBox([w, h, d], [p.x, p.y, p.z], t.giro + ry);
  }

  private ponto(name: string, pos: THREE.Vector3, radius: number, actions: () => Action[]): Interactable {
    return this.ctx.ix.add({ name, pos, radius, actions: () => (ocupado() || this.ctx.player.carregando ? [] : actions()) });
  }

  /** Quem vende ao ar livre: a pessoa, o ponto de falar e a lista de preços. */
  private vendedor(s: Servico, nome: string, jeito: JeitoDeGente, pe: THREE.Vector3, yaw: number, ponto: THREE.Vector3, titulo: string, produtos: ProdutoCurto[], falas: string[], roupa: object, daFeira = false): void {
    const { ctx } = this;
    const loja = { get open() { return atende(s, ctx.clock); } };
    const p = new Pessoa(ctx, loja, {
      look: () => {
        const l = freguesLook({ nome: `${nome} ${s.id}`, jeito: jeito === 'moço' ? 'rapaz' : jeito });
        l.outfit = { ...l.outfit, ...roupa };
        return l;
      },
      pos: pe, yaw, jeito: 'atende',
    });
    const papo = conversa(ctx, nome, falas);
    const itens = produtos.map(([id, preco]) => ({ id, nome: itemName(id), preco }));
    const trato = () => { const q = this.tratos.get(nome); return q?.dia === ctx.clock.day ? q : null; };
    const compra = () =>
      ctx.panel.open({
        title: titulo.toUpperCase(), seller: nome, greeting: (trato()?.paga ?? 1) < 1 ? 'Trato é trato! O preço já tá com desconto.' : `${greeting(ctx.clock.hour)}! Vai querer o quê?`, placeId: `servico${s.id}`, products: itens.map((q) => ({ ...q, preco: Math.max(5, Math.round((q.preco * (trato()?.paga ?? 1)) / 5) * 5) })), wallet: ctx.wallet, fiadoLimit: 0,
        names: Object.fromEntries(itens.map((q) => [q.id, q.nome])),
        onBuy: () => ctx.audio.oneShot('click', pe),
      });
    this.ponto(nome, ponto, 1.8, () => (!p.aqui ? [] : [...(itens.length ? [{ label: 'Comprar', run: compra }] : []), daFeira && !trato() ? { label: 'Pechinchar', run: () => this.pechincha(nome) } : { label: 'Conversar', run: papo }]));
  }

  /** Banco de praça, de ripas com pés de ferro. */
  private banco(t: Montagem, x: number, z: number, ry: number): void {
    const [c, s] = [Math.cos(ry), Math.sin(ry)];
    const P = (u: number, w: number): [number, number] => [x + c * u + s * w, z - s * u + c * w];
    const y = this.chao(t.em(x, 0, z).x, t.em(x, 0, z).z) - t.pos.y;
    for (let i = 0; i < 4; i++) t.caixa(1.7, 0.04, 0.1, ...this.xyz(P(0, -0.18 + i * 0.125), y + 0.42), '#8a5a30', ry);
    for (let i = 0; i < 3; i++) t.caixa(1.7, 0.09, 0.03, ...this.xyz(P(0, -0.27 - i * 0.02), y + 0.53 + i * 0.13), '#8a5a30', ry);
    for (const u of [-0.7, 0.7]) {
      t.caixa(0.06, 0.42, 0.42, ...this.xyz(P(u, 0), y), '#24332c', ry);
      t.caixa(0.05, 0.5, 0.05, ...this.xyz(P(u, -0.29), y + 0.4), '#24332c', ry);
    }
    this.bate(t, 1.7, 0.44, 0.5, x, y, z, ry);
    for (const u of [-0.42, 0.42]) {
      const [bx, bz] = P(u, 0.02);
      seat(this.ctx, 'Banco', t.em(bx, y + 0.47, bz), t.giro + ry, () => []);
    }
  }
  private xyz([x, z]: [number, number], y: number): [number, number, number] {
    return [x, y, z];
  }

  // ------------------------------------------------------------ cada lugar

  private posto(s: Servico): void {
    const p = postoDoServico(s.id);
    if (!p) return;
    // quem vende o lanche: atrás do balcão da lojinha, ou no guichê do escritório (as bombas são de world/postos)
    const { loja, ang } = p;
    const y = pisoDaLoja(this.m.data, p);
    const P = (u: number, v: number) => {
      const [x, z] = noPosto(p, u, v);
      return new THREE.Vector3(x, y, z);
    };
    const v = loja.grande ? loja.v + loja.w / 2 - 1.05 : loja.v - loja.w / 2 + 1.2;
    const pe = P(loja.u + (loja.grande ? 0 : 0.55), v);
    const ponto = P(loja.grande ? loja.u : loja.u + loja.d / 2 + 0.3, loja.grande ? v - 0.9 : v);
    const yaw = Math.atan2(Math.cos(ang), Math.sin(ang)) + (loja.grande ? Math.PI / 2 : 0);
    this.vendedor(s, 'Balconista', 'moço', pe, yaw, ponto.setY(y + 1.2), s.nome, s.dados?.produtos ?? [], s.dados?.falas ?? [], { ...FARDA(p.faixa, p.cor), cap: null });
  }

  /** A cobertura (posto ou terminal) deste serviço. */
  private cobertura(s: Servico): { x: number; z: number; ang: number; w: number; d: number; piso: number } | null {
    const { data } = this.m;
    let melhor: ReturnType<AoAr['cobertura']> = null;
    let perto = 25;
    for (const [k, b] of data.blocks) {
      const cs = b.props?.casas;
      if (!cs) continue;
      const [ox, oz] = data.blockOrigin(...(k.split(',').map(Number) as [number, number]));
      if (s.x < ox - 30 || s.z < oz - 30 || s.x > ox + 280 || s.z > oz + 280) continue;
      for (let i = 0; i + 18 <= cs.length; i += 18) {
        if (cs[i + 14] !== 9) continue;
        const [x, z] = [ox + cs[i] / 10, oz + cs[i + 1] / 10];
        const d = Math.hypot(x - s.x, z - s.z);
        if (d < perto) {
          perto = d;
          melhor = { x, z, ang: cs[i + 2] / 1000, w: cs[i + 3] / 10, d: cs[i + 4] / 10, piso: cs[i + 5] / 100 - data.y0 };
        }
      }
    }
    return melhor;
  }

  private feira(s: Servico): void {
    const { ctx } = this;
    const aberta = () => atende(s, ctx.clock);
    const t = new Montagem(new THREE.Vector3(s.x, this.chao(s.x, s.z), s.z));
    const r = (i: number) => { const q = Math.sin(i * 12.9898) * 43758.5453; return q - Math.floor(q); };
    const bancas: { x: number; z: number; y: number; ry: number }[] = [];
    BARRACAS.forEach((q, i) => {
      const lado = i % 2 ? 1 : -1;
      const x = -15.6 + Math.floor(i / 2) * 5.2;
      const z = lado * 3.5;
      const p = t.em(x, 0, z);
      const y = this.chao(p.x, p.z) - t.pos.y;
      const ry = lado > 0 ? PI : 0;
      bancas.push({ x, z, y, ry });
      const f = -lado; // para que lado fica o freguês
      // armação e lona listrada
      for (const u of [-1.35, 1.35]) for (const w of [-1.1, 1.1]) t.haste([x + u, y - 0.05, z + w], [x + u, y + 2.05, z + w], 0.028, '#8a8f92');
      const faixas = 6;
      for (let k = 0; k < faixas; k++) {
        const [a, b] = [x - 1.55 + (k * 3.1) / faixas, x - 1.55 + ((k + 1) * 3.1) / faixas];
        const cor = k % 2 ? '#f4efe2' : q.lona;
        t.pano([a, y + 2.0, z + 1.35], [b, y + 2.0, z + 1.35], [b, y + 2.55, z], [a, y + 2.55, z], cor);
        t.pano([a, y + 2.55, z], [b, y + 2.55, z], [b, y + 2.0, z - 1.35], [a, y + 2.0, z - 1.35], cor);
        const zf = z + f * 1.35;
        t.pano([a, y + 1.78, zf], [b, y + 1.78, zf], [b, y + 2.0, zf], [a, y + 2.0, zf], cor);
      }
      // a banca, com o pano na frente, e as caixas inclinadas
      t.caixa(2.6, 0.05, 1.0, x, y + 0.78, z + f * 0.55, '#a87a48');
      t.pano([x - 1.3, y + 0.2, z + f * 1.06], [x + 1.3, y + 0.2, z + f * 1.06], [x + 1.3, y + 0.82, z + f * 1.06], [x - 1.3, y + 0.82, z + f * 1.06], q.lona);
      for (const u of [-1.2, 1.2]) for (const w of [0.12, 1.0]) t.caixa(0.05, 0.78, 0.05, x + u, y, z + f * w, '#6a4a2a');
      q.monte.forEach((cor, k) => {
        const [cx, cz] = [x - 0.86 + (k % 3) * 0.86, z + f * (k < 3 ? 0.82 : 0.34)];
        const cy = y + 0.83 + (k < 3 ? 0 : 0.09);
        t.caixa(0.8, 0.08, 0.44, cx, cy, cz, '#b98a52');
        if (/redes/.test(q.nome)) {
          for (let j = 0; j < 3; j++) t.caixa(0.7, 0.07, 0.36, cx, cy + 0.06 + j * 0.07, cz, j % 2 ? '#f1efe6' : cor);
          return;
        }
        if (/panelas/.test(q.nome)) {
          for (const u of [-0.2, 0.2]) t.haste([cx + u, cy + 0.06, cz], [cx + u, cy + 0.26, cz], 0.16, cor, 10);
          return;
        }
        const pastel = /Pastel/.test(q.nome);
        const g = /melancia/.test((q.vende ?? []).join()) && k === 3 ? 0.13 : pastel ? 0.075 : 0.066;
        for (let a = 0; a < 5; a++) for (let b = 0; b < 3; b++) {
          const n = i * 100 + k * 20 + a * 3 + b;
          t.bola(g * (0.85 + r(n) * 0.3), cx - 0.31 + a * 0.155 + (r(n + 7) - 0.5) * 0.04, cy + 0.11 + r(n + 3) * 0.05, cz - 0.14 + b * 0.14, cor, pastel ? 0.4 : 0.9);
        }
      });
      // sacos e caixotes atrás
      t.caixa(0.6, 0.4, 0.4, x - 0.9, y, z - f * 0.8, '#a87a48', 0.2);
      t.caixa(0.6, 0.4, 0.4, x - 0.85, y + 0.4, z - f * 0.8, '#b98a52', -0.1);
      t.bola(0.28, x + 0.9, y + 0.22, z - f * 0.8, '#d8cba8', 1.1, 1);
    });
    this.poe({ x: s.x, z: s.z, malhas: [t.malha('feira de sábado')], quando: aberta }, () => {
      for (const { x, y, z, ry } of bancas) this.bate(t, 2.6, 0.95, 1.05, x, y, z + (ry ? -0.55 : 0.55));
    });
    const nomes: [string, JeitoDeGente][] = [
      ['Dona Lindalva', 'senhora'], ['Seu Expedito', 'senhor'], ['Dona Zuleide', 'senhora'], ['Seu Raimundo', 'senhor'], ['Dona Mundica', 'senhora'], ['Seu Tarcísio', 'senhor'], ['Zeca Melancia', 'moço'],
      ['Dona Filomena', 'senhora'], ['Seu Jurandir', 'senhor'], ['Naldinho', 'moço'], ['Seu Evaristo', 'senhor'], ['Dona Carminha', 'senhora'], ['Beto das Fitas', 'moço'], ['Dona Toinha', 'senhora'],
    ];
    const gritam: { nome: string; pos: THREE.Vector3; falas: string[] }[] = [];
    const preco = new Map(s.dados?.produtos ?? []);
    nomes.forEach(([nome, jeito], i) => {
      const q = BARRACAS[i];
      const b = bancas[i];
      const f = b.ry ? -1 : 1;
      this.vendedor(s, nome, jeito, t.em(b.x + 0.1, b.y, b.z - f * 0.35), b.ry, t.em(b.x, b.y + 1.05, b.z + f * 0.95), q.nome, (q.vende ?? []).map((id) => [id, preco.get(id) ?? 100]), q.falas, { cap: i % 5 === 1 ? '#d9cba0' : null }, true);
      gritam.push({ nome, pos: t.em(b.x + 0.1, b.y + 1.75, b.z - f * 0.35), falas: q.falas });
    });
    // fregueses escolhendo
    const loja = { get open() { return aberta(); } };
    ([[4, 1.0, 'senhora'], [5, 0.9, 'moça'], [6, 1.0, 'rapaz'], [1, 1.45, 'senhor'], [2, 1.2, 'rapaz'], [9, 1.0, 'moça'], [11, 1.1, 'senhor'], [12, 1.0, 'rapaz'], [13, 1.2, 'senhora']] as const).forEach(([i, w, jeito], k) => {
      const b = bancas[i];
      const f = b.ry ? -1 : 1;
      const p = t.em(b.x + (k % 2 ? 0.5 : -0.45), 0, b.z + f * (w + 0.75));
      p.y = this.chao(p.x, p.z);
      new Pessoa(ctx, loja, { look: () => freguesLook({ nome: `freguês da feira ${k * 7}`, jeito }), pos: p, yaw: b.ry + PI, jeito: 'olha' });
    });
    // os feirantes gritam o que vendem, cada um na sua vez
    let falta = 1;
    ctx.ix.onUpdate((dt) => {
      if ((falta -= dt) > 0) return;
      falta = 2.6 + Math.random() * 1.6;
      const eu = ctx.player.position;
      if (!aberta() || Math.hypot(eu.x - s.x, eu.z - s.z) > 40) return;
      const perto = gritam.filter((q) => q.pos.distanceTo(eu) < 17 && !ctx.baloes?.fala(q));
      if (!perto.length) return;
      const q = sorteia(perto);
      ctx.baloes?.diz(q, sorteia(q.falas), () => q.pos);
    });
  }

  /** Pechincha: uma tentativa por barraca em cada dia de feira. Guarda o dia e quanto se paga (0 a 1). */
  private tratos = new Map<string, { dia: number; paga: number }>();
  private pechincha(nome: string): void {
    const { ctx } = this;
    const { clock, hud } = ctx;
    // no fim da feira ninguém quer levar mercadoria de volta
    const fim = clock.hour >= 11 ? 0.25 : 0;
    const fama = ((ctx.crime?.reputacao ?? 50) - 50) / 200;
    const tenta = (chance: number, off: number, sim: string, nao: string) => () => {
      const deu = Math.random() < chance + fim + fama;
      this.tratos.set(nome, { dia: clock.day, paga: deu ? 1 - off / 100 : 1 });
      if (deu) ctx.audio.oneShot('moeda', ctx.player.position);
      ctx.needs?.add('diversao', deu ? 5 : 1);
      hud.toast(`${nome}: "${deu ? `${sim} ${off}% a menos pra tu.` : nao}"`, 5);
    };
    ctx.escolha.open('Pechinchar', `${nome}: "${fim ? 'Fim de feira, né? Diga sua conversa.' : 'O preço é bom, mas diga lá...'}" Só dá para tentar uma vez por dia.`, [
      { nome: '"Que banca mais bonita!"', detalhe: 'Desconto pequeno, quase sempre cola', cor: '#58a03a', botao: 'Elogiar', faz: tenta(0.75, 10, 'Eita, obrigado! Assim eu dou desconto.', 'Bonita e cara. É esse o preço.') },
      { nome: '"Faz um precinho pra mim?"', detalhe: 'Desconto médio', cor: '#d8a21b', botao: 'Pedir', faz: tenta(0.5, 20, 'Tá bom, tá bom. Só porque é tu.', 'Se eu fizer pra tu, tenho que fazer pra todo mundo.') },
      { nome: '"Ali na frente tá mais barato..."', detalhe: 'Desconto grande, mas arriscado', cor: '#c23a34', botao: 'Ir embora', faz: tenta(0.28, 35, 'Volta aqui, criatura! Fechado.', 'Pois vá com Deus, e boa caminhada!') },
    ]);
  }

  private campo(s: Servico): void {
    const { ctx } = this;
    const c = CAMPOS[s.id];
    const rural = s.id === 96;
    const tem = (): boolean => {
      const { hour: h, weekday: d } = ctx.clock;
      if (d === 0 || d === 6) return (h >= 8 && h < 11.5) || (h >= 15.5 && h < 18.5);
      return !rural && h >= 16.5 && h < (c.chao === 'quadra' ? 21.5 : 18.8);
    };
    this.campos.push({ ...c, nome: s.nome, tem });
    const t = new Montagem(new THREE.Vector3(c.x, this.chao(c.x, c.z), c.z), c.giro);
    const [hx, hz] = [c.comprido / 2, c.largo / 2];
    const y = (x: number, z: number) => { const p = t.em(x, 0, z); return this.chao(p.x, p.z) - t.pos.y; };
    const malhas: THREE.Object3D[] = [];
    const corpos: (() => void)[] = [];
    if (c.chao !== 'nada') {
      malhas.push(this.piso(t, c, c.chao === 'quadra' ? 1.6 : 0.6));
      for (const l of [-1, 1]) {
        // traves com rede
        const x = l * hx;
        const g = c.gol / 2;
        const alto = c.chao === 'quadra' ? 2 : 2.3;
        const b = y(x, 0);
        const cor = rural ? '#c9b48a' : '#f4f4ee';
        const r = rural ? 0.06 : 0.045;
        for (const q of [-g, g]) {
          t.haste([x, b - 0.2, q], [x, b + alto, q], r, cor);
          if (!rural) t.haste([x + l * 0.9, b, q], [x, b + alto, q], 0.02, '#c9ccc8', 4);
          corpos.push(() => this.bate(t, 0.12, alto, 0.12, x, b, q));
        }
        t.haste([x, b + alto, -g], [x, b + alto, g], r, cor);
        if (!rural) {
          for (let q = -g; q <= g + 0.01; q += c.gol / 8) t.haste([x + l * 0.9, b, q], [x, b + alto, q], 0.007, '#e6e6e0', 3);
          for (let k = 0; k < 5; k++) t.haste([x + l * 0.9 * (1 - k / 5), b + (alto * k) / 5, -g], [x + l * 0.9 * (1 - k / 5), b + (alto * k) / 5, g], 0.007, '#e6e6e0', 3);
        }
        if (c.chao === 'quadra') {
          // tabela de basquete atrás do gol
          const px = x + l * 1.35;
          t.haste([px, b - 0.2, 0], [px, b + 3.1, 0], 0.07, '#3a5a8a');
          t.haste([px, b + 3.0, 0], [px - l * 1.1, b + 3.2, 0], 0.045, '#3a5a8a');
          t.caixa(0.05, 1.0, 1.6, px - l * 1.15, b + 2.8, 0, '#f4f4ee');
          t.caixa(0.06, 0.42, 0.56, px - l * 1.17, b + 2.95, 0, '#c9402a');
          for (let k = 0; k < 10; k++) {
            const [a, e] = [(k / 10) * PI * 2, ((k + 1) / 10) * PI * 2];
            const R = (q: number): [number, number, number] => [px - l * 1.42 + Math.cos(q) * 0.23, b + 3.05, Math.sin(q) * 0.23];
            t.haste(R(a), R(e), 0.012, '#d9602a', 3);
          }
          corpos.push(() => this.bate(t, 0.2, 3, 0.2, px, b, 0));
        }
      }
    }
    if (s.id === 38) this.ginasio(t, hx, hz, y, corpos);
    if (s.id === 69) {
      // alambrado em volta, com a entrada no lado da rua
      const [ax, az] = [hx + 2.2, hz + 1.5];
      malhas.push(this.alambrado(t, ax, az, 3, y, corpos));
    }
    malhas.push(t.malha(s.nome));
    this.poe({ x: c.x, z: c.z, malhas }, () => corpos.forEach((f) => f()));
    // o ponto de jogar fica na beira do meio de campo
    const lado = s.id === 9 ? 1 : -1;
    const p = t.em(0, 0, lado * (hz - 1));
    p.y = this.chao(p.x, p.z) + 1;
    this.ponto(s.nome, p, 3.4, () => {
      const { needs, clock } = ctx;
      const racha = tem();
      if (!racha && (clock.hour < 5 || clock.hour >= 22)) return [];
      const bola = ctx.wallet.count('bola') > 0;
      if (!racha && !bola) return [{ label: 'Jogar bola', run: () => ctx.hud.toast(`Não tem ninguém jogando agora. ${rural ? 'Aqui o jogo é no fim de semana' : 'O racha é no fim da tarde'}. Com uma bola tu treina sozinho a qualquer hora.`, 6) }];
      return [{
        label: racha ? 'Entrar no racha' : 'Bater uma bola',
        run: () => {
          if ((needs?.energia ?? 100) < 15) return void ctx.hud.toast('Tu tá cansado demais pra correr. Descansa primeiro.', 4);
          passaTempo(ctx, racha ? 'No racha...' : 'Batendo bola...', racha ? 50 : 30, racha ? 34 : 18, () => {
            for (const [k, n] of [['energia', -16], ['sede', -22], ['higiene', -20], ['calor', 14]] as const) needs?.add(k, racha ? n : n / 2);
            if (!racha) return sorteia(['Trinta embaixadinhas seguidas! Quase.', 'Treinou falta até acertar a gaveta.', 'Bola na trave de novo... mas foi bom.']);
            return sorteia(['Teu time ganhou de cinco a três. Fez um golaço!', 'Perderam de lavada, mas a resenha foi boa.', 'Empate no último lance! Que jogo!', 'Tu deu uma caneta que o povo vai comentar a semana toda.']);
          });
        },
      }];
    });
  }

  /** O chão da quadra (ou só as linhas de cal), acompanhando o terreno. */
  private piso(t: Montagem, c: (typeof CAMPOS)[number], sobra: number): THREE.Mesh {
    const quadra = c.chao === 'quadra';
    const [W, D] = [c.comprido + sobra * 2, c.largo + sobra * 2];
    const px = quadra ? 34 : 20;
    const tela = document.createElement('canvas');
    tela.width = Math.min(1024, Math.round(W * px));
    const k = tela.width / W;
    tela.height = Math.round(D * k);
    const g = tela.getContext('2d')!;
    if (quadra) {
      g.fillStyle = '#7f8f86';
      g.fillRect(0, 0, tela.width, tela.height);
      g.fillStyle = '#3f7a5a';
      g.fillRect(sobra * k, sobra * k, c.comprido * k, c.largo * k);
      // cimento gasto
      for (let i = 0; i < 500; i++) {
        g.fillStyle = `rgba(${Math.random() < 0.5 ? '30,40,34' : '210,214,200'},${0.03 + Math.random() * 0.07})`;
        g.beginPath();
        g.ellipse(Math.random() * tela.width, Math.random() * tela.height, 4 + Math.random() * 30, 3 + Math.random() * 14, Math.random() * 3, 0, PI * 2);
        g.fill();
      }
    }
    g.strokeStyle = quadra ? '#f1efe2' : 'rgba(250,248,238,0.85)';
    g.lineWidth = (quadra ? 0.09 : 0.14) * k;
    const [x0, z0, L, A] = [sobra * k, sobra * k, c.comprido * k, c.largo * k];
    g.strokeRect(x0, z0, L, A);
    g.beginPath();
    g.moveTo(x0 + L / 2, z0);
    g.lineTo(x0 + L / 2, z0 + A);
    g.stroke();
    g.beginPath();
    g.arc(x0 + L / 2, z0 + A / 2, (quadra ? 2.6 : 5) * k, 0, PI * 2);
    g.stroke();
    for (const l of [0, 1]) {
      const x = x0 + l * L;
      if (quadra) {
        g.beginPath();
        g.arc(x, z0 + A / 2, 5 * k, l ? PI / 2 : -PI / 2, l ? PI * 1.5 : PI / 2);
        g.stroke();
      } else g.strokeRect(l ? x - 8 * k : x, z0 + A / 2 - 9 * k, 8 * k, 18 * k);
    }
    if (!quadra) {
      // cal falhada
      g.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 900; i++) {
        g.fillStyle = `rgba(0,0,0,${Math.random() * 0.8})`;
        g.fillRect(Math.random() * tela.width, Math.random() * tela.height, 3 + Math.random() * 16, 2 + Math.random() * 8);
      }
      g.globalCompositeOperation = 'source-over';
    }
    const tex = new THREE.CanvasTexture(tela);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const geo = new THREE.PlaneGeometry(W, D, Math.round(W / 2.5), Math.round(D / 2.5)).rotateX(-PI / 2);
    const a = geo.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const p = t.em(a.getX(i), 0, a.getZ(i));
      a.setY(i, this.chao(p.x, p.z) - t.pos.y - 0.022);
    }
    geo.computeVertexNormals();
    const mat = new THREE.MeshLambertMaterial({ map: tex, transparent: !quadra, depthWrite: quadra, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(t.pos);
    m.rotation.y = t.giro;
    m.receiveShadow = true;
    m.name = 'chão da quadra';
    return m;
  }

  /** Cobertura de zinco em arco, com arquibancada dos dois lados. */
  private ginasio(t: Montagem, hx: number, hz: number, y: (x: number, z: number) => number, corpos: (() => void)[]): void {
    const [ax, az] = [hx + 3.2, hz + 4.2];
    const [beira, flecha] = [6.2, 3.4];
    const n = 5;
    const arco = (k: number): [number, number] => { const a = PI * (k / 10); return [-Math.cos(a) * (az + 0.6), beira + Math.sin(a) * flecha]; };
    for (let i = 0; i < n; i++) {
      const x = -ax + (i * 2 * ax) / (n - 1);
      for (const l of [-1, 1]) {
        const b = y(x, l * az);
        t.caixa(0.35, beira - b + 0.4, 0.35, x, b - 0.4, l * az, '#d9d6cc');
        corpos.push(() => this.bate(t, 0.35, beira, 0.35, x, b, l * az));
      }
      // tesoura de ferro em arco
      for (let k = 0; k < 10; k++) {
        const [[z0, y0], [z1, y1]] = [arco(k), arco(k + 1)];
        t.haste([x, y0 - 0.12, z0], [x, y1 - 0.12, z1], 0.06, '#3a5a8a', 4);
      }
      t.haste([x, beira, -az], [x, beira, az], 0.05, '#3a5a8a', 4);
    }
    const lx = ax + 1;
    const partes = 8;
    for (let k = 0; k < 10; k++) {
      const [[z0, y0], [z1, y1]] = [arco(k), arco(k + 1)];
      for (let i = 0; i < partes; i++) {
        const [x0, x1] = [-lx + (i * 2 * lx) / partes, -lx + ((i + 1) * 2 * lx) / partes];
        // (uma telha clara de vez em quando, para entrar luz)
        const clara = (i === 2 || i === 5) && k > 2 && k < 7;
        t.pano([x0, y0, z0], [x0, y1, z1], [x1, y1, z1], [x1, y0, z0], clara ? '#eef3ee' : (i + k) % 2 ? '#aeb6ba' : '#b8c0c4', clara ? 1.1 : 0.5);
      }
    }
    for (const l of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const z = l * (hz + 1.4 + k * 0.8);
        const b = y(0, z);
        t.caixa(2 * hx - 4, 0.42 * (k + 1) + 0.3, 0.8, 0, b - 0.3, z, k % 2 ? '#c9c4b4' : '#d2cdbd');
        corpos.push(() => this.bate(t, 2 * hx - 4, 0.42 * (k + 1), 0.8, 0, b, z));
      }
      for (const u of [-6, -1.5, 3, 7.5]) seat(this.ctx, 'Arquibancada', t.em(u, y(0, l * (hz + 1.4)) + 0.46, l * (hz + 1.3)), l > 0 ? PI : 0, () => []);
    }
  }

  private alambrado(t: Montagem, ax: number, az: number, alto: number, y: (x: number, z: number) => number, corpos: (() => void)[]): THREE.Mesh {
    const tela = document.createElement('canvas');
    tela.width = tela.height = 64;
    const g = tela.getContext('2d')!;
    g.strokeStyle = 'rgba(206,214,212,0.95)';
    g.lineWidth = 3;
    for (const [a, b, c, d] of [[0, 32, 32, 0], [32, 0, 64, 32], [64, 32, 32, 64], [32, 64, 0, 32]]) {
      g.beginPath();
      g.moveTo(a, b);
      g.lineTo(c, d);
      g.stroke();
    }
    const tex = new THREE.CanvasTexture(tela);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    const pos: number[] = [];
    const uv: number[] = [];
    // dois lados inteiros, um fundo e a frente (−z) com um vão de 2,4 m no meio
    const trechos: [number, number, number, number][] = [[-ax, az, ax, az], [-ax, -az, -ax, az], [ax, az, ax, -az], [-ax, -az, -1.2, -az], [1.2, -az, ax, -az]];
    for (const [x0, z0, x1, z1] of trechos) {
      const L = Math.hypot(x1 - x0, z1 - z0);
      const n = Math.max(1, Math.round(L / 3));
      for (let i = 0; i <= n; i++) {
        const [x, z] = [x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n];
        t.haste([x, y(x, z) - 0.2, z], [x, y(x, z) + alto, z], 0.035, '#8f9a98');
        if (i === n) continue;
        const [X, Z] = [x0 + ((x1 - x0) * (i + 1)) / n, z0 + ((z1 - z0) * (i + 1)) / n];
        const [a, b] = [y(x, z), y(X, Z)];
        t.haste([x, a + alto, z], [X, b + alto, Z], 0.03, '#8f9a98');
        const u = L / n / 0.16;
        const q: [number, number, number, number, number][] = [[x, a, z, 0, 0], [X, b, Z, u, 0], [X, b + alto, Z, u, alto / 0.16], [x, a + alto, z, 0, alto / 0.16]];
        for (const k of [0, 1, 2, 0, 2, 3]) {
          pos.push(q[k][0], q[k][1], q[k][2]);
          uv.push(q[k][3], q[k][4]);
        }
      }
      corpos.push(() => this.bate(t, Math.abs(x1 - x0) + 0.08, alto + 0.6, Math.abs(z1 - z0) + 0.08, (x0 + x1) / 2, y((x0 + x1) / 2, (z0 + z1) / 2) - 0.3, (z0 + z1) / 2));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    m.name = 'alambrado';
    m.position.copy(t.pos);
    m.rotation.y = t.giro;
    return m;
  }

  /** Bancos nas sombras da praça, virados para o meio. */
  private praca(s: Servico): void {
    const { data } = this.m;
    const t = new Montagem(new THREE.Vector3(s.x, this.chao(s.x, s.z), s.z));
    const feitos: [number, number][] = [];
    const max = s.id === 12 ? 10 : 6;
    // (a feira ocupa um canto da Praça da Matriz)
    const feira = this.m.lista.find((q) => q.tipo === 'feira');
    for (let k = 0; k < 400 && feitos.length < max; k++) {
      const a = k * 2.39996;
      const r = 5 + (k / 400) * (s.id === 12 ? 26 : 16);
      const [x, z] = [s.x + Math.cos(a) * r, s.z + Math.sin(a) * r];
      if (feira && Math.abs(x - feira.x) < 13 && Math.abs(z - feira.z) < 8) continue;
      const arv = Math.min(...this.arvores.map(([X, Z]) => Math.hypot(X - x, Z - z)));
      if (arv < 1.7 || arv > 4.5) continue;
      if (feitos.some(([X, Z]) => Math.hypot(X - x, Z - z) < 6) || data.viaAt(x, z, 1.5) || Math.abs(data.heightAt(x + 1, z) - data.heightAt(x - 1, z)) > 0.12) continue;
      feitos.push([x, z]);
      this.banco(t, x - s.x, z - s.z, Math.atan2(s.x - x, s.z - z));
    }
    if (!feitos.length) return;
    this.poe({ x: s.x, z: s.z, malhas: [t.malha('bancos da praça')] });
  }

  /** O terminal: plataformas com bancos embaixo da cobertura e o painel das linhas. */
  private terminal(s: Servico): void {
    const c = this.cobertura(s);
    if (!c) return;
    const { ctx } = this;
    const t = new Montagem(new THREE.Vector3(c.x, this.chao(c.x, c.z), c.z), -c.ang);
    const y = (x: number, z: number) => { const p = t.em(x, 0, z); return this.chao(p.x, p.z) - t.pos.y; };
    const corpos: (() => void)[] = [];
    const cores = ['#c62828', '#2467b8', '#2f8f3a', '#e8a800'];
    const Lz = c.w / 2 - 7;
    [-16.5, -5.5, 5.5, 16.5].forEach((x, i) => {
      const [y0, y1] = [y(x, -Lz), y(x, Lz)];
      const b = Math.max(y0, y1, y(x, 0));
      // calçadão da plataforma com faixa amarela na beira
      t.caixa(3.6, 0.5, Lz * 2, x, b - 0.34, 0, '#b9b5aa');
      for (const l of [-1.7, 1.7]) t.caixa(0.18, 0.01, Lz * 2, x + l, b + 0.16, 0, '#e8b81a');
      corpos.push(() => this.bate(t, 3.6, 0.5, Lz * 2, x, b - 0.34, 0));
      for (let k = -2; k <= 2; k++) {
        const z = (k * Lz) / 2.4;
        // coluna com a cor da linha
        t.haste([x, b + 0.1, z], [x, 5.2, z], 0.16, '#d9d6cc', 8);
        t.haste([x, b + 1.7, z], [x, b + 2.6, z], 0.18, cores[i], 8);
        corpos.push(() => this.bate(t, 0.34, 4, 0.34, x, b, z));
        if (k === 2) continue;
        const zb = z + Lz / 4.8;
        for (const l of [-1, 1]) {
          t.caixa(0.42, 0.06, 3.4, x + l * 0.32, b + 0.58, zb, '#c9c4b4');
          for (const q of [-1.3, 0, 1.3]) t.caixa(0.34, 0.42, 0.14, x + l * 0.32, b + 0.16, zb + q, '#a8a498');
          for (const q of [-0.8, 0.8]) seat(ctx, 'Banco', t.em(x + l * 0.34, b + 0.67, zb + q), t.giro + (l * PI) / 2, () => []);
        }
        corpos.push(() => this.bate(t, 1.1, 0.5, 3.4, x, b + 0.14, zb));
      }
    });
    // painel das linhas, na entrada do lado da avenida e do outro lado
    for (const l of [-1, 1]) {
      const [px, pz] = [0, l * (Lz + 2)];
      const b = y(px, pz);
      for (const u of [-1.2, 1.2]) t.haste([px + u, b - 0.1, pz], [px + u, b + 2.5, pz], 0.05, '#3a4a5a');
      t.caixa(2.5, 1.5, 0.1, px, b + 0.95, pz, '#f4f1e6');
      t.caixa(2.5, 0.3, 0.12, px, b + 2.2, pz, '#1f4f8a');
      cores.forEach((cor, k) => {
        for (const f of [-1, 1]) {
          t.caixa(0.34, 0.2, 0.02, px - f * 0.95, b + 1.95 - k * 0.27, pz + f * 0.06, cor);
          t.caixa(1.6, 0.04, 0.02, px + f * 0.2, b + 2.07 - k * 0.27, pz + f * 0.055, '#5a6068');
          t.caixa(1.1, 0.03, 0.02, px - f * 0.05, b + 1.99 - k * 0.27, pz + f * 0.055, '#9aa0a6');
        }
      });
      corpos.push(() => this.bate(t, 2.5, 2.4, 0.14, px, b, pz));
      this.ponto('Painel das linhas', t.em(px, b + 1.4, pz + l * 0.2), 2.4, () => [{ label: 'Ver as linhas', run: () => this.linhas(s) }]);
    }
    this.poe({ x: c.x, z: c.z, malhas: [t.malha('terminal de ônibus')] }, () => corpos.forEach((f) => f()));
  }

  private linhas(s: Servico): void {
    const on = this.m.onibus();
    if (!on) return;
    this.ctx.escolha.open(s.nome, 'As linhas que passam na cidade. O ponto fica na calçada, em volta do terminal.', on.linhas.map((l) => {
      const pontos = on.pontos.filter((p) => p.linhas.includes(l.codigo));
      return { nome: `Linha ${l.codigo}`, detalhe: `${pontos.length} pontos: ${pontos.slice(0, 3).map((p) => p.nome).join(', ')}...`, cor: l.cor, botao: 'Ver no mapa', faz: () => this.m.verLinhas() };
    }));
  }

  private mirante(s: Servico): void {
    const t = new Montagem(new THREE.Vector3(s.x, this.chao(s.x, s.z), s.z));
    const olha = Math.atan2(850, 420);
    const { ctx } = this;
    for (const l of [-1, 1]) this.banco(t, 3 + l * 1.2 * Math.cos(olha), 2.4 - l * 1.2 * Math.sin(olha), olha);
    // a barraca de lanche, de costas para a mata e de frente para o terraço
    const b = { x: -3.4, z: -2.2, ry: olha };
    const [c, q] = [Math.cos(b.ry), Math.sin(b.ry)];
    /** Ponto da barraca: `u` para o lado, `w` para a frente. */
    const P = (u: number, w: number): [number, number] => [b.x + c * u + q * w, b.z - q * u + c * w];
    const y = Math.max(...[[-1.6, -1.2], [1.6, 1.2], [-1.6, 1.2], [1.6, -1.2]].map(([u, w]) => { const g = t.em(...this.xyz(P(u, w), 0)); return this.chao(g.x, g.z) - t.pos.y; }));
    for (const u of [-1.55, 1.55]) for (const w of [-1.15, 1.15]) t.caixa(0.1, 2.5, 0.1, ...this.xyz(P(u, w), y - 0.3), '#5a3f28', b.ry);
    for (let k = 0; k < 7; k++) {
      // cobertura de palha em camadas
      const w = 1.55 - k * 0.5;
      const [a0, a1] = [P(-2.0, w), P(2.0, w)];
      const [e0, e1] = [P(-2.0, w - 0.62), P(2.0, w - 0.62)];
      const h = y + 2.02 + k * 0.09;
      t.pano([a0[0], h, a0[1]], [a1[0], h, a1[1]], [e1[0], h + 0.16, e1[1]], [e0[0], h + 0.16, e0[1]], k % 2 ? '#b49a62' : '#a08650');
    }
    t.caixa(3.1, 1.0, 0.08, ...this.xyz(P(0, 1.0), y - 0.1), '#2f7a5a', b.ry).caixa(3.3, 0.06, 0.62, ...this.xyz(P(0, 0.85), y + 0.92), '#c9a878', b.ry);
    t.caixa(2.9, 0.24, 0.05, ...this.xyz(P(0, 1.62), y + 1.92), '#e8b418', b.ry);
    for (const u of [-1.55, 1.55]) t.caixa(0.06, 1.0, 1.9, ...this.xyz(P(u, 0), y - 0.1), '#2f7a5a', b.ry);
    // estufa de pastel, moenda de cana, cocos e a caixa de isopor
    t.caixa(0.7, 0.4, 0.4, ...this.xyz(P(-0.95, 0.85), y + 0.98), '#dfe6ea', b.ry);
    for (let k = 0; k < 6; k++) t.bola(0.07, P(-1.18 + (k % 3) * 0.22, 0)[0], y + 1.42, P(-1.18 + (k % 3) * 0.22, 0.76 + (k > 2 ? 0.18 : 0))[1], '#d9a03a', 0.5);
    t.caixa(0.5, 0.62, 0.42, ...this.xyz(P(1.1, 0.8), y + 0.98), '#8a8f92', b.ry);
    for (let k = 0; k < 5; k++) t.bola(0.13, ...this.xyz(P(-0.1 + (k % 3) * 0.27, 0.78 + (k > 2 ? 0.2 : 0)), y + 1.1), k % 2 ? '#5f8a3a' : '#7a9a42', 1.05, 1);
    t.caixa(0.7, 0.45, 0.5, ...this.xyz(P(-0.8, -0.8), y), '#f2f2ee', b.ry);
    // duas mesinhas de plástico com cadeiras
    const mesas: [number, number][] = [[-1.7, 4.0], [2.1, 4.4]];
    for (const [u, w] of mesas) {
      const [mx, mz] = P(u, w);
      const g = t.em(mx, 0, mz);
      const my = this.chao(g.x, g.z) - t.pos.y;
      t.caixa(0.8, 0.04, 0.8, mx, my + 0.7, mz, '#f1efe8', b.ry);
      for (const [a, e] of [[-0.32, -0.32], [0.32, -0.32], [-0.32, 0.32], [0.32, 0.32]]) t.caixa(0.05, 0.7, 0.05, ...this.xyz(P(u + a, w + e), my), '#e2dfd6', b.ry);
      for (const l of [-1, 1]) {
        const [cx, cz] = P(u + l * 0.78, w);
        const cy = this.chao(t.em(cx, 0, cz).x, t.em(cx, 0, cz).z) - t.pos.y;
        t.caixa(0.44, 0.04, 0.44, cx, cy + 0.43, cz, '#d8352a', b.ry);
        t.caixa(0.04, 0.46, 0.44, ...this.xyz(P(u + l * 0.98, w), cy + 0.45), '#d8352a', b.ry);
        for (const [a, e] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) t.caixa(0.04, 0.43, 0.04, ...this.xyz(P(u + l * 0.78 + a, w + e), cy), '#d8352a', b.ry);
        seat(ctx, 'Cadeira', t.em(cx, cy + 0.48, cz), t.giro + b.ry - (l * PI) / 2, () => []);
      }
    }
    this.poe({ x: s.x, z: s.z, malhas: [t.malha('barraca e bancos do mirante')] }, () => {
      this.bate(t, 3.2, 1, 0.7, ...this.xyz(P(0, 0.85), y), b.ry);
      for (const u of [-1.55, 1.55]) this.bate(t, 0.12, 2.4, 2.4, ...this.xyz(P(u, 0), y), b.ry);
      for (const [u, w] of mesas) this.bate(t, 0.8, 0.74, 0.8, ...this.xyz(P(u, w), y - 0.1), b.ry);
    });
    this.vendedor(
      { ...s, id: 9700, horario: HORAS_DA_BARRACA }, 'Dona Neuza', 'senhora', t.em(...this.xyz(P(0.1, 0.1), y)), b.ry, t.em(...this.xyz(P(0, 1.35), y + 1.05)), 'Lanche do Mirante',
      [['pastel', 150], ['caldo_cana', 100], ['coco', 120], ['tapioca', 150]],
      ['Subiu isso tudo? Merece um caldo de cana!', 'De noite a cidade parece um presépio lá embaixo.', 'O vigia diz que a antena canta quando venta forte.', 'Cuidado na descida, meu filho. A curva de cima já levou muito retrovisor.'],
      { cap: null },
    );
    this.ponto('Mirante', this.m.vista.clone().setY(this.m.vista.y + 1.2), 2.6, () => [{
      label: 'Olhar a vista',
      run: () => void passaTempo(ctx, 'Olhando a cidade lá embaixo...', 20, 16, () => {
        ctx.needs?.add('calor', -8);
        const h = ctx.clock.hour;
        return h > 16.8 && h < 18.3 ? 'Que pôr do sol! A cidade toda ficou dourada.' : h >= 18.3 || h < 5 ? 'As luzes da cidade parecem um céu caído no chão.' : 'Dá pra ver a lagoa, o Centro e o mar lá no fundo.';
      }),
    }]);
  }

  private cemiterio(s: Servico): void {
    const t = new Montagem(new THREE.Vector3(s.x, this.chao(s.x, s.z), s.z));
    const corpos: (() => void)[] = [];
    const tons = ['#e9e6dc', '#d8d4c6', '#cfe0e4', '#e6dccb', '#dfe6dc'];
    let i = 0;
    for (let l = 0; l < 4; l++) {
      for (let k = 0; k < 9; k++) {
        const x = -13 + k * 3.4 + (k > 3 ? 1.6 : 0);
        const z = -4.5 - l * 3.9;
        i++;
        if ((i * 7) % 11 === 3) continue;
        const p = t.em(x, 0, z);
        const y = this.chao(p.x, p.z) - t.pos.y;
        const cor = tons[(i * 3) % 5];
        const h = 0.45 + ((i * 5) % 3) * 0.12;
        t.caixa(1.0, h, 2.1, x, y - 0.1, z, cor);
        t.caixa(1.1, 0.07, 2.2, x, y - 0.1 + h, z, '#f1efe8');
        t.caixa(0.8, 0.62, 0.14, x, y + h - 0.03, z - 0.98, cor);
        t.caixa(0.09, 0.75, 0.08, x, y + h + 0.55, z - 0.98, '#8a8f92');
        t.caixa(0.42, 0.09, 0.08, x, y + h + 0.98, z - 0.98, '#8a8f92');
        if (i % 2) for (const u of [-0.12, 0.05, 0.16]) t.bola(0.07, x + u, y + h + 0.03, z + 0.7 + u, ['#e8406a', '#f2c12e', '#f4f4ee'][i % 3]);
        corpos.push(() => this.bate(t, 1.0, h, 2.1, x, y - 0.1, z));
      }
    }
    // o cruzeiro no fundo do corredor
    const p = t.em(0.2, 0, -19.5);
    const y = this.chao(p.x, p.z) - t.pos.y;
    t.caixa(1.8, 0.35, 1.8, 0.2, y - 0.1, -19.5, '#d8d4c6').caixa(1.2, 0.35, 1.2, 0.2, y + 0.25, -19.5, '#e9e6dc');
    t.caixa(0.24, 3.4, 0.2, 0.2, y + 0.6, -19.5, '#5a3a20').caixa(1.7, 0.24, 0.2, 0.2, y + 2.8, -19.5, '#5a3a20');
    corpos.push(() => this.bate(t, 1.8, 0.7, 1.8, 0.2, y - 0.1, -19.5));
    this.poe({ x: s.x, z: s.z - 10, malhas: [t.malha('cemitério')] }, () => corpos.forEach((f) => f()));
    const { ctx } = this;
    this.ponto('Cruzeiro', t.em(0.2, y + 1.3, -18.3), 2.2, () => [{ label: 'Fazer uma oração', run: () => void passaTempo(ctx, 'Em silêncio...', 10, 5, () => sorteia(['Um vento bom passou. Ficou mais leve.', 'Alguém deixou flores frescas hoje.', 'Só se ouve o canto do bem-te-vi.'])) }]);
  }

  private shopping(s: Servico): void {
    const p = s.portas[0];
    if (!p) return;
    this.ponto(s.nome, new THREE.Vector3(p.x + Math.cos(p.ang) * 0.6, p.y + 1.2, p.z + Math.sin(p.ang) * 0.6), 2.6, () => [
      { label: 'Ler o cartaz', run: () => this.ctx.hud.toast(sorteia(['"EM BREVE: grande inauguração! 80 lojas, cinema e praça de alimentação."', '"Estamos contratando! Deixe seu currículo na portaria." ...a portaria tá fechada.', 'Pelo vidro dá pra ver a escada rolante ainda no plástico.']), 5) },
    ]);
  }

  // ------------------------------------------------------------ cada quadro

  private confere(): void {
    const { x, z } = this.ctx.player.position;
    for (const l of this.lugares) {
      const tem = l.quando?.() ?? true;
      const ve = tem && Math.hypot(l.x - x, l.z - z) < LONGE;
      for (const m of l.malhas) m.visible = ve;
      if (l.quando) for (const c of l.corpos) if (c.isEnabled() !== tem) c.setEnabled(tem);
    }
  }

  update(dt: number): void {
    this.relogio -= dt;
    if (this.relogio > 0) return;
    this.relogio = 0.5;
    this.confere();
  }
}
