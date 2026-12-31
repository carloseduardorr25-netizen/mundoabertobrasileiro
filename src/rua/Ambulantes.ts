import * as THREE from 'three';
import { bola, cil, cx, junta } from '../amizade/coisas';
import type { Interactable } from '../interaction/Interaction';
import { itemName } from '../economy/Items';
import { ocupado, sorteia } from '../world/comercio/util';
import { comenta } from '../radio/povo';
import { achaCalcada, Figurante, foraDaVista, meioDaCalcada, naVia, pisoDe, type JeitoDaRua, type LugarDaRua, type MundoDaRua } from './gente';
import type { Outfit } from '../player/CharacterModel';

type Tipo = 'picole' | 'pamonha' | 'coco' | 'algodao';
type Peca = [THREE.BufferGeometry, string];
const roda = (r: number, x: number, y: number, z: number): Peca[] => [
  [new THREE.TorusGeometry(r, 0.022, 6, 18).rotateY(Math.PI / 2).translate(x, y, z), '#26282a'],
  [new THREE.CylinderGeometry(0.035, 0.035, 0.05, 8).rotateZ(Math.PI / 2).translate(x, y, z), '#9aa0a4'],
  ...[0, 1, 2, 3].map((k): Peca => [new THREE.BoxGeometry(0.012, r * 1.95, 0.012).rotateX((k * Math.PI) / 4).translate(x, y, z), '#b8bcc0']),
];
/** Alças de empurrar, do carrinho até as mãos de quem vem atrás. */
const alcas = (z: number, y = 0.98): Peca[] => [-0.24, 0.24].map((x): Peca => [new THREE.CylinderGeometry(0.014, 0.014, 0.5, 6).rotateX(Math.PI / 2 + 0.12).translate(x, y - 0.02, z - 0.2), '#8a8f92']);
const guardaSol = (a: string, b: string, y: number, z: number): Peca[] => {
  const l: Peca[] = [[cil(0.018, 0.018, y - 0.6, 0, 0.6, z, 8), '#c9ccd0']];
  for (let k = 0; k < 8; k++) l.push([new THREE.ConeGeometry(0.95, 0.34, 2, 1, true, (k * Math.PI) / 4, Math.PI / 4).translate(0, y + 0.1, z), k % 2 ? a : b]);
  return l;
};

const DESENHO: Record<Tipo, () => THREE.Mesh> = {
  picole: () => junta([
    [cx(0.62, 0.56, 0.86, 0, 0.42, 0), '#f4f7f8'], [cx(0.64, 0.16, 0.88, 0, 0.5, 0), '#2a7fc4'], [cx(0.64, 0.05, 0.88, 0, 0.74, 0), '#e23b34'],
    [cx(0.56, 0.05, 0.8, 0, 0.98, 0), '#dfe5e8'], [cil(0.12, 0.12, 0.04, 0, 1.03, 0.16, 16), '#2a7fc4'], [cil(0.12, 0.12, 0.04, 0, 1.03, -0.18, 16), '#2a7fc4'],
    // picolé pintado do lado
    ...[-1, 1].flatMap((k): Peca[] => [[cx(0.012, 0.2, 0.1, k * 0.325, 0.62, 0.16), '#f7a92c'], [cx(0.012, 0.08, 0.03, k * 0.325, 0.54, 0.16), '#e0bd84'], [cx(0.012, 0.2, 0.1, k * 0.325, 0.62, -0.1), '#e2487a'], [cx(0.012, 0.08, 0.03, k * 0.325, 0.54, -0.1), '#e0bd84']]),
    [cil(0.035, 0.055, 0.06, 0.2, 1.03, -0.36, 10), '#d8a83a'], ...roda(0.24, -0.36, 0.24, 0.1), ...roda(0.24, 0.36, 0.24, 0.1), ...alcas(-0.44),
  ]),
  coco: () => junta([
    [cx(0.8, 0.4, 0.95, 0, 0.5, 0), '#2f8f4a'], [cx(0.84, 0.05, 1.0, 0, 0.9, 0), '#f2efe2'], [cx(0.82, 0.1, 0.97, 0, 0.62, 0), '#f4d23a'],
    ...Array.from({ length: 14 }, (_, i): Peca => [bola(0.105, -0.27 + (i % 4) * 0.18 + (i > 9 ? 0.09 : 0), 1.03 + (i > 11 ? 0.16 : 0), -0.28 + (Math.floor(i / 4) % 3) * 0.2, 9), i % 3 ? '#5f9a3a' : '#7aa83f']),
    [cil(0.05, 0.05, 0.22, 0.32, 0.95, 0.38, 10), '#e8483c'], ...guardaSol('#f4d23a', '#2f8f4a', 2.15, 0), ...roda(0.28, -0.46, 0.28, 0.05), ...roda(0.28, 0.46, 0.28, 0.05), ...alcas(-0.48),
  ]),
  pamonha: () => junta([
    [cx(0.62, 0.34, 0.8, 0, 0.5, 0), '#e8b02a'], [cx(0.64, 0.07, 0.82, 0, 0.62, 0), '#3f8a35'], [cx(0.66, 0.04, 0.84, 0, 0.84, 0), '#f2efe2'],
    [cil(0.22, 0.2, 0.3, 0, 0.88, 0.12, 18), '#b9bec2'], [cil(0.23, 0.23, 0.02, 0.05, 1.17, 0.12, 18), '#d4d8db'], [bola(0.03, 0.05, 1.21, 0.12, 8), '#2a2a2a'],
    ...[0, 1, 2, 3, 4].map((i): Peca => [new THREE.CapsuleGeometry(0.045, 0.1, 3, 8).rotateZ(Math.PI / 2).translate(-0.12 + (i % 3) * 0.12, 0.92 + (i > 2 ? 0.07 : 0), -0.24 + (i > 2 ? 0.02 : 0)), i % 2 ? '#a9bd52' : '#c4cf6a']),
    ...guardaSol('#e8b02a', '#f6f1df', 2.1, -0.05), ...roda(0.26, -0.36, 0.26, 0.05), ...roda(0.26, 0.36, 0.26, 0.05), ...alcas(-0.4),
  ]),
  // a vara no ombro, cheia de saquinhos
  algodao: () => junta([
    [cil(0.016, 0.018, 1.7, 0, 0.75, 0, 8), '#a87a48'], [cx(0.7, 0.025, 0.025, 0, 2.2, 0), '#a87a48'], [cx(0.6, 0.025, 0.025, 0, 1.85, 0), '#a87a48'],
    ...Array.from({ length: 12 }, (_, i): Peca => {
      const r = i % 2;
      return [new THREE.SphereGeometry(0.115, 8, 7).scale(1, 1.35, 0.9).translate(-0.3 + (i % 6) * 0.12, (i < 6 ? 2.14 : 1.8) - r * 0.06, (r ? 0.1 : -0.1)), ['#f59ac4', '#8fd0f2', '#f7f3f6', '#f7b0d2'][(i * 3) % 4]];
    }),
  ]),
};
interface Ficha {
  nome: string;
  quem: string;
  jeito: JeitoDaRua;
  roupa: Partial<Outfit>;
  vende: [string, number][];
  gritos: string[];
  papo: string[];
  sino: 'bell' | 'apito' | 'bip' | null;
}
const FICHA: Record<Tipo, Ficha> = {
  picole: {
    nome: 'Picolezeiro', quem: 'Seu Neném do Picolé', jeito: 'senhor', roupa: { shirt: '#f4f7f8', estampa: 'botoes', cap: '#2a7fc4' }, vende: [['picole', 50], ['sorvete', 180]], sino: 'bell',
    gritos: ['Olha o picoléééé!', 'Picolé de cajá, de coco e de amendoim!', 'Chora, menino, que a mãe compra!'],
    papo: ['Ando dez quilômetros por dia. O picolé derrete, eu não.', 'O de cajá acaba primeiro, todo dia.', 'Quando chove, eu vendo três. Dois sou eu que chupo.'],
  },
  pamonha: {
    nome: 'Vendedora de pamonha', quem: 'Dona Bastinha', jeito: 'senhora', roupa: { shirt: '#e8b02a', estampa: 'flores' }, vende: [['pamonha', 150], ['bolo', 120], ['cafe_leite', 80]], sino: 'bip',
    gritos: ['Olha a pamonha quentinha!', 'Pamonha! É de milho verde!', 'Tem doce e tem de sal!'],
    papo: ['Ralo trinta espigas antes do sol nascer.', 'O segredo é não ter pressa. E a palha bem amarrada.', 'Teve um que comeu seis. Voltou no outro dia pra pedir desculpa e mais três.'],
  },
  coco: {
    nome: 'Vendedor de coco', quem: 'Zé do Coco', jeito: 'rapaz', roupa: { shirt: '#2f8f4a', estampa: 'regata', cap: '#f4d23a' }, vende: [['coco', 120], ['agua', 80]], sino: null,
    gritos: ['Água de coco geladinha!', 'Olha o coco verde, freguês!', 'Coco gelado, coco gelado!'],
    papo: ['Abro um coco com três golpes. Já foi com quatro, tô melhorando.', 'Domingo de sol é meu Natal.', 'Não tem remédio melhor pra calor do que esse aqui.'],
  },
  algodao: {
    nome: 'Vendedor de algodão-doce', quem: 'Pingo do Algodão', jeito: 'rapaz', roupa: { shirt: '#f59ac4', estampa: 'listras', cap: '#8fd0f2' }, vende: [['algodao_doce', 60]], sino: 'apito',
    gritos: ['Algodão-doce! Rosa e azul!', 'Olha a nuvem de açúcar!', 'Quem não comer hoje, sonha amanhã!'],
    papo: ['O azul e o rosa têm o mesmo gosto. Mas não espalha.', 'Vento forte é meu maior inimigo.', 'Criança chora, mãe compra, pai come.'],
  },
};
/** Há quanto tempo ele espera por quem chamou (s). */
const PACIENCIA = 14;

/** Vendedor que passa empurrando o carrinho e gritando: você chama e ele vem. */
export class Ambulantes {
  atual: { tipo: Tipo; f: Figurante; m: THREE.Mesh; l: LugarDaRua; dir: 1 | -1; modo: 'passa' | 'vem' | 'espera' | 'volta'; t: number; grita: number } | null = null;
  private falta = 25;
  private ultimo: Tipo | null = null;
  private item: Interactable;
  private malhas = new Map<Tipo, THREE.Mesh>();
  private papo = 0;

  constructor(private w: MundoDaRua) {
    this.item = w.ctx.ix.add({ name: 'Vendedor', pos: new THREE.Vector3(0, -99, 0), radius: 15, passagem: 6, corpo: 1.6, actions: () => this.acoes() });
  }
  private dist(): number {
    const p = this.w.ctx.player.position;
    return this.atual ? Math.hypot(this.atual.f.x - p.x, this.atual.f.z - p.z) : 999;
  }
  private acoes(): { label: string; run: () => void }[] {
    const q = this.atual;
    const { ctx } = this.w;
    if (!q || ocupado() || ctx.player.anchor || ctx.player.carregando || ctx.crime?.nivel) return [];
    const F = FICHA[q.tipo];
    if (this.dist() > 2.7) {
      if (q.modo === 'vem') return [];
      return [{ label: `Chamar: ${F.nome.toLowerCase()}`, run: () => {
        q.modo = 'vem';
        q.t = 0;
        q.f.diz(sorteia(['Opa! Já tô indo!', 'Chamou, chegou!', 'Peraí, freguês!']), 2.5);
      } }];
    }
    return [
      { label: 'Comprar', run: () => {
        q.modo = 'espera';
        q.t = 0;
        ctx.panel.open({
          title: F.nome.toUpperCase(), seller: F.quem, greeting: 'Diga lá, freguês! Vai querer o quê?', placeId: `ambulante-${q.tipo}`, products: F.vende.map(([id, preco]) => ({ id, nome: itemName(id), preco })), wallet: ctx.wallet, fiadoLimit: 0,
          names: Object.fromEntries(F.vende.map(([id]) => [id, itemName(id)])), onBuy: () => ctx.audio.oneShot('moeda', q.f.m.group.position),
        });
      } },
      { label: 'Conversar', run: () => {
        q.modo = 'espera';
        q.t = 0;
        ctx.needs?.add('diversao', 2);
        ctx.hud.toast(`${F.quem}: "${comenta(ctx, 'loja', 0.35) ?? F.papo[this.papo++ % F.papo.length]}"`, 5);
      } },
    ];
  }

  /** Quem passa por aqui nesta hora. */
  private quem(l: LugarDaRua): Tipo {
    const h = this.w.ctx.clock.hour;
    const n = `${this.w.city.data.regionAt(l.x, l.z)?.nome} ${l.via.nome}`;
    const ops: Tipo[] = /Praia|Orla|Beira/.test(n) ? ['coco', 'coco', 'picole', 'algodao'] : h < 11 ? ['pamonha', 'picole', 'coco'] : h < 15.5 ? ['picole', 'picole', 'coco'] : ['pamonha', 'algodao', 'picole'];
    return sorteia(ops.filter((q) => q !== this.ultimo));
  }
  /** Põe um vendedor na rua (o tipo e o lugar podem vir prontos, nos testes). */
  nasce(tipo?: Tipo, onde?: LugarDaRua | null): boolean {
    const l = onde ?? achaCalcada(this.w, 24, 50, [0.8, 0.4]);
    if (!l) return false;
    this.tira();
    const t = tipo ?? this.quem(l);
    const eu = this.w.ctx.player.position;
    const dir = (eu.x - l.x) * l.dx + (eu.z - l.z) * l.dz > 0 ? 1 : -1;
    const F = FICHA[t];
    const f = new Figurante(this.w, F.quem, F.jeito, l.x, l.z, Math.atan2(l.dx * dir, l.dz * dir), 'parado', F.roupa);
    let m = this.malhas.get(t);
    if (!m) {
      this.malhas.set(t, (m = DESENHO[t]()));
      m.name = F.nome;
    }
    this.w.ctx.b.scene.add(m);
    this.atual = { tipo: t, f, m, l, dir, modo: 'passa', t: 0, grita: 2 };
    this.ultimo = t;
    this.item.name = F.nome;
    return true;
  }
  tira(): void {
    if (!this.atual) return;
    this.atual.f.some();
    this.atual.m.removeFromParent();
    this.atual = null;
    this.item.pos.set(0, -99, 0);
  }

  update(dt: number, naRua: boolean): void {
    const { ctx } = this.w;
    const q = this.atual;
    const h = ctx.clock.hour;
    if (!dt) return;
    if (!q) {
      if (!naRua || h < 7 || h >= 19 || ctx.crime?.nivel || (this.falta -= dt) > 0) return;
      this.falta = this.nasce() ? 70 : 6;
      return;
    }
    const d = this.dist();
    if (!naRua || d > 80 || ((h >= 20 || q.t > 200) && foraDaVista(this.w, q.f.x, q.f.z))) return this.tira();
    const eu = ctx.player.position;
    const f = q.f;
    q.t += dt;
    // grita de tempos em tempos
    if ((q.grita -= dt) <= 0) {
      q.grita = 9 + Math.random() * 6;
      if (q.modo === 'passa' && d < 34) {
        f.diz(sorteia(FICHA[q.tipo].gritos));
        const s = FICHA[q.tipo].sino;
        if (s) ctx.audio.oneShot(s, f.m.group.position);
      }
    }
    if (q.modo === 'passa' || q.modo === 'volta') {
      if (q.modo === 'volta' && Math.hypot(q.l.x - f.x, q.l.z - f.z) < 0.6) q.modo = 'passa';
      if (q.modo === 'passa') {
        const s = q.l.s + q.dir * 1.6;
        // fim da rua ou ponte: dá meia-volta
        const { via } = q.l;
        if (s < 3 || s > via.s[via.s.length - 1] - 3 || via.bridges.some((b) => s > b.s0 - 3 && s < b.s1 + 3)) q.dir = q.dir === 1 ? -1 : 1;
        const p = naVia(q.l.via, q.l.s + q.dir * Math.min(1.6, 0.4 + dt * 40), q.l.lado * meioDaCalcada(q.l.via));
        const perto = Math.hypot(p.x - f.x, p.z - f.z);
        const barra = Math.hypot(eu.x - f.x, eu.z - f.z) < 1.5 && (eu.x - f.x) * p.dx * q.dir + (eu.z - f.z) * p.dz * q.dir > 0;
        if (barra) f.para();
        else {
          f.vai(p.x + p.dx * q.dir * 1.2, p.z + p.dz * q.dir * 1.2, 1.05);
          if (perto < 1.6) q.l = { ...q.l, ...p, s: q.l.s + q.dir * 1.05 * dt };
        }
      } else f.vai(q.l.x, q.l.z, 1.2);
    } else if (q.modo === 'vem') {
      if (d < 1.9) {
        f.para();
        q.modo = 'espera';
        q.t = 0;
        f.diz('Pronto! Vai querer?', 3);
      } else if (q.t > 16) q.modo = 'volta';
      else f.vai(eu.x, eu.z, 1.9);
    } else {
      f.para();
      f.olhaPara(eu);
      if (q.t > PACIENCIA || d > 7) (q.modo = 'volta'), (q.t = 0);
    }
    f.update(dt);
    // o carrinho vai na frente; a vara, na mão
    const y = f.a.yaw;
    const vara = q.tipo === 'algodao';
    const [a, b] = vara ? [0.16, -0.26] : [0.86, 0];
    const [x, z] = [f.x + Math.sin(y) * a + Math.cos(y) * b, f.z + Math.cos(y) * a - Math.sin(y) * b];
    q.m.position.set(x, vara ? f.a.y - 0.1 : pisoDe(this.w, x, z, f.a.y), z);
    q.m.rotation.set(vara ? 0.06 : 0, y, 0);
    if (vara) (f.m.armR.rotation.x = -0.75), (f.m.elbowR.rotation.x = -1.0);
    else (f.m.armL.rotation.x = f.m.armR.rotation.x = -0.62), (f.m.elbowL.rotation.x = f.m.elbowR.rotation.x = -0.42);
    this.item.pos.set(f.x, f.a.y + 1.2, f.z);
  }
}
