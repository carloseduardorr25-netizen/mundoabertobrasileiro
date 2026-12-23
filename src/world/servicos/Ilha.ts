import * as THREE from 'three';
import { seat } from '../../interaction/props';
import { brl } from '../../economy/Wallet';
import { lista, num, type Dados } from '../../core/Salvo';
import type { Action } from '../../interaction/Interaction';
import type { Garage, Vehicle } from '../../vehicles/Vehicle';
import { freguesLook, Pessoa } from '../comercio/gente';
import { conversa, ocupado, sorteia } from '../comercio/util';
import type { CityData, Lagoa } from '../city/CityData';
import type { CtxServico } from './Planta';
import { atende, ILHA, type Servico } from './dados';
import { AVENTAL, Refeicao } from './usos';

const PI = Math.PI;

/** Prato feito com três montinhos de comida, para as mesas de fora. */
function pratoPronto(): THREE.Object3D {
  const g = new THREE.Group();
  const bota = (geo: THREE.BufferGeometry, cor: string, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: cor }));
    m.position.set(x, y, z);
    g.add(m);
  };
  bota(new THREE.CylinderGeometry(0.135, 0.09, 0.022, 20), '#f7f5ee', 0, 0.011, 0);
  const monte = (r: number, a: number) => new THREE.SphereGeometry(r, 10, 5, 0, PI * 2, 0, PI / 2).scale(1, a, 1);
  bota(monte(0.055, 0.6), '#e9d9ae', -0.04, 0.02, -0.03);
  bota(monte(0.05, 0.5), '#6f3f1e', 0.05, 0.02, -0.02);
  bota(monte(0.045, 0.55), '#4f9a3a', 0.0, 0.02, 0.055);
  // o peixe frito atravessado no prato
  bota(new THREE.SphereGeometry(0.05, 10, 6).scale(1.75, 0.45, 0.72), '#c98a3c', 0.005, 0.052, 0.0);
  bota(new THREE.ConeGeometry(0.035, 0.05, 4).rotateZ(PI / 2).scale(1, 0.35, 1), '#b5752c', -0.1, 0.052, 0.0);
  return g;
}

/** As mesas da varanda do restaurante da ilha, a garçonete e quem está almoçando. */
export class VarandaDaIlha {
  constructor(ctx: CtxServico, lagoa: Lagoa, s: Servico) {
    const { x, z, w, d, varanda: V, y } = lagoa.restaurante;
    const [hw, hd] = [w / 2, d / 2];
    const loja = { get open() { return atende(s, ctx.clock); } };
    const prato = pratoPronto();
    ctx.b.scene.add(prato);
    const refeicao = new Refeicao(ctx, s, prato, y + 0.77);
    ctx.ix.onUpdate(() => refeicao.atualiza());

    // as mesmas mesas do cenário (Lagoa.ts)
    const mesas: [number, number][] = [];
    for (let i = 0; i < 4; i++) for (const lado of [1, -1]) mesas.push([-hw + 1.6 + i * 4.9, lado * (hd + V / 2)]);
    for (const lado of [-1, 1]) mesas.push([hw + V / 2, lado * 4.6]);
    mesas.forEach(([mx, mz], i) => {
      for (let q = 0; q < 4; q++) {
        const a = (q * PI) / 2;
        const onde = new THREE.Vector3(x + mx + Math.cos(a) * 0.82, y + 0.48, z + mz + Math.sin(a) * 0.82);
        const olha = Math.atan2(-Math.cos(a), -Math.sin(a));
        // três mesas já têm gente
        if ((i === 1 || i === 5 || i === 8) && q % 2 === 0) {
          const f = { nome: `${['Neide', 'Valdir', 'Ivone', 'Chico', 'Aline', 'Beto'][(i + q) % 6]} da ilha`, jeito: (['senhora', 'senhor', 'moça', 'rapaz'] as const)[(i + q) % 4] };
          new Pessoa(ctx, loja, { look: () => freguesLook(f), pos: onde, yaw: olha, jeito: q ? 'come' : 'sentado' });
          continue;
        }
        refeicao.marca(onde, olha);
        seat(ctx, 'Cadeira', onde, olha, refeicao.come, 'Sentar à mesa', -0.68);
      }
    });

    // a garçonete na entrada, com o cardápio
    const nome = 'Rosinha';
    const pe = new THREE.Vector3(x + hw + 0.75, y, z + 1.75);
    const look = () => {
      const l = freguesLook({ nome, jeito: 'moça' });
      l.outfit = { ...l.outfit, cap: null, ...AVENTAL('#b5532a') };
      return l;
    };
    const ela = new Pessoa(ctx, loja, { look, pos: pe, yaw: PI / 2, jeito: 'atende' });
    const papo = conversa(ctx, nome, [
      'Pode escolher a mesa! Aqui fora corre um vento bom.',
      'O peixe é da lagoa, pescado hoje cedo pelo Seu Messias.',
      'De noitinha a vista daqui é a coisa mais linda.',
      'Se perder a hora do barco, seu Zequinha vem buscar.',
    ]);
    ctx.ix.add({
      name: nome,
      pos: pe.clone().setY(y + 1.3),
      radius: 1.7,
      actions: () => (!ela.aqui || ocupado() ? [] : [{ label: 'Pedir um prato', run: () => refeicao.cardapio() }, { label: 'Conversar', run: papo }]),
    });
  }
}

interface Preco {
  o: string;
  nome: string;
  detalhe: string;
  cor: string;
  /** Três horas de aluguel, e o barco para sempre (centavos). */
  aluga: number;
  compra: number;
}
export const BARCOS_DE_ALUGUEL: Record<string, Preco> = {
  pedalinho: { o: 'o pedalinho', nome: 'Pedalinho', detalhe: 'devagar e sempre, na força da perna', cor: '#2467b8', aluga: 300, compra: 18000 },
  barquinho: { o: 'o barquinho', nome: 'Barquinho a remo', detalhe: 'cabe a família', cor: '#1f6db0', aluga: 400, compra: 26000 },
  jetski: { o: 'o jet ski', nome: 'Jet ski', detalhe: 'o mais ligeiro da lagoa', cor: '#d9a800', aluga: 1200, compra: 180000 },
  lancha: { o: 'a lancha', nome: 'Lancha', detalhe: 'motor forte e banco macio', cor: '#c0202a', aluga: 1500, compra: 320000 },
};
const HORAS = 3;
const BARQUEIRO = 'Seu Zequinha';
/** O barqueiro fica no cais das 6h às 22h. */
const ABRE = 6;
const FECHA = 22;

/**
 * Os barcos do Cais da Lagoa: aluga por três horas ou compra. Quem está na água ou na ilha quando o
 * tempo acaba continua, pagando por hora; ninguém fica preso na ilha.
 */
export class AluguelDeBarcos {
  private meus = new Set<string>();
  private aluguel: { id: string; ate: number } | null = null;
  private casa = new Map<string, { pos: THREE.Vector3; rumo: number }>();
  private avisou = false;

  constructor(
    private ctx: CtxServico,
    data: CityData,
    private garage: Garage,
  ) {
    for (const v of garage.list) {
      if (!BARCOS_DE_ALUGUEL[v.id]) continue;
      this.casa.set(v.id, { pos: v.position.clone(), rumo: v.heading });
      v.tranca = () => this.preso(v);
    }
    const cais = data.lagoa?.pieres.find((p) => p.id === 'cais');
    if (!cais) return;
    const [nx, nz] = [-cais.dz, cais.dx];
    const lado = -(cais.larg / 2 + 1.15);
    const pe = new THREE.Vector3(cais.x - cais.dx * 1.5 + nx * lado, 0, cais.z - cais.dz * 1.5 + nz * lado);
    pe.y = data.heightAt(pe.x, pe.z) + 0.04;
    const loja = { get open() { return ctx.clock.hour >= ABRE && ctx.clock.hour < FECHA; } };
    const look = () => {
      const l = freguesLook({ nome: BARQUEIRO, jeito: 'senhor' });
      l.outfit = { ...l.outfit, shirt: '#e8dcc0', stripe: '#2467b8', estampa: 'listras', shorts: '#2f4f86', cap: '#e9d9a6' };
      return l;
    };
    const ele = new Pessoa(ctx, loja, { look, pos: pe, yaw: Math.atan2(-cais.dx, -cais.dz), jeito: 'atende' });
    ctx.ix.add({
      name: BARQUEIRO,
      pos: pe.clone().setY(pe.y + 1.3),
      radius: 2.1,
      actions: () => (!ele.aqui || ocupado() ? [] : [{ label: 'Alugar um barco', run: () => this.mostra('aluga') }, { label: 'Comprar um barco', run: () => this.mostra('compra') }]),
    });
  }

  private barco(id: string): Vehicle {
    return this.garage.list.find((v) => v.id === id)!;
  }

  private longeDeCasa(v: Vehicle): number {
    const c = this.casa.get(v.id)!.pos;
    return Math.hypot(v.position.x - c.x, v.position.z - c.z);
  }

  /** O que se pode fazer num barco que não é do jogador. */
  private preso(v: Vehicle): Action[] | null {
    if (this.meus.has(v.id) || this.aluguel?.id === v.id) return null;
    const p = BARCOS_DE_ALUGUEL[v.id];
    // ficou longe do cais (jogo salvo antigo, ou o tempo acabou): volta de graça
    if (this.longeDeCasa(v) > 40) return [{ label: `Levar ${p.o} de volta`, run: () => this.comeca(v.id, 1) }];
    const h = this.ctx.clock.hour;
    if (h < ABRE || h >= FECHA) return [{ label: 'Alugar', run: () => this.ctx.hud.toast(`O barqueiro só chega às ${ABRE}h.`) }];
    return [
      { label: `Alugar por ${HORAS}h (${brl(p.aluga)})`, run: () => this.aluga(v.id) },
      { label: `Comprar (${brl(p.compra)})`, run: () => this.mostra('compra') },
    ];
  }

  private mostra(jeito: 'aluga' | 'compra'): void {
    const { ctx } = this;
    ctx.escolha.open(
      jeito === 'aluga' ? 'BARCOS DE ALUGUEL' : 'BARCOS À VENDA',
      jeito === 'aluga' ? `${BARQUEIRO}: "São ${HORAS} horas de água. A ilha fica ali em frente, uns dois minutinhos."` : `${BARQUEIRO}: "${sorteia(['Vendo todos! Tô querendo descansar.', 'Comprou, é teu pra sempre. Fica guardado aqui no cais.'])}"`,
      Object.entries(BARCOS_DE_ALUGUEL).map(([id, p]) => {
        const meu = this.meus.has(id);
        const comigo = this.aluguel?.id === id;
        return {
          nome: p.nome,
          detalhe: meu ? 'Já é teu!' : comigo && jeito === 'aluga' ? `Está contigo até as ${horaDe(this.aluguel!.ate)}` : `${p.detalhe} · ${brl(jeito === 'aluga' ? p.aluga : p.compra)}`,
          cor: p.cor,
          botao: meu ? 'Teu' : comigo && jeito === 'aluga' ? 'Alugado' : jeito === 'aluga' ? 'Alugar' : 'Comprar',
          faz: () => (meu || (comigo && jeito === 'aluga') ? undefined : jeito === 'aluga' ? this.aluga(id) : this.compra(id)),
        };
      }),
    );
  }

  private comeca(id: string, horas: number): void {
    this.aluguel = { id, ate: this.ctx.clock.minutes + horas * 60 };
    this.avisou = false;
  }

  private aluga(id: string): void {
    const { ctx } = this;
    const p = BARCOS_DE_ALUGUEL[id];
    if (this.garage.driving) return;
    if (!ctx.wallet.pay(p.aluga)) return ctx.hud.toast(`${BARQUEIRO}: "Tá faltando dinheiro, meu filho. ${p.nome} é ${brl(p.aluga)}."`);
    if (this.aluguel) this.devolve(this.aluguel.id);
    this.comeca(id, HORAS);
    ctx.hud.toast(`${BARQUEIRO}: "Pode levar ${p.o}! É teu até as ${horaDe(this.aluguel!.ate)}. Tá amarrado na ponta do cais."`, 6);
  }

  private compra(id: string): void {
    const { ctx } = this;
    const p = BARCOS_DE_ALUGUEL[id];
    if (!ctx.wallet.pay(p.compra)) return ctx.hud.toast(`${BARQUEIRO}: "${p.nome} é ${brl(p.compra)}. Junta mais um pouco e volta aqui!"`);
    this.meus.add(id);
    if (this.aluguel?.id === id) this.aluguel = null;
    ctx.hud.toast(`${BARQUEIRO}: "Negócio fechado! ${p.nome} é teu. Cuida bem dele, visse?"`, 6);
  }

  private devolve(id: string): void {
    const v = this.barco(id);
    const c = this.casa.get(id)!;
    if (this.garage.driving === v) return;
    if (this.longeDeCasa(v) > 1) v.place(c.pos.clone(), c.rumo);
  }

  update(): void {
    const a = this.aluguel;
    if (!a) return;
    const { ctx } = this;
    const falta = a.ate - ctx.clock.minutes;
    const v = this.barco(a.id);
    const p = BARCOS_DE_ALUGUEL[a.id];
    if (falta < 25 && !this.avisou && falta > 0) {
      this.avisou = true;
      ctx.hud.toast(`O aluguel d${p.o} acaba às ${horaDe(a.ate)}.`, 4);
    }
    if (falta > 0) return;
    const eu = ctx.player.position;
    const usando = this.garage.driving === v || (this.longeDeCasa(v) > 40 && Math.hypot(eu.x - v.position.x, eu.z - v.position.z) < 160);
    if (usando) {
      const hora = Math.round(p.aluga / HORAS / 5) * 5;
      a.ate = ctx.clock.minutes + 60;
      this.avisou = true;
      ctx.hud.toast(ctx.wallet.pay(hora) ? `Passou da hora: mais uma hora d${p.o}, ${brl(hora)}.` : `Passou da hora, mas ${BARQUEIRO} deixa tu voltar sem pagar.`, 5);
      return;
    }
    this.aluguel = null;
    this.devolve(a.id);
    ctx.hud.toast(`O aluguel d${p.o} acabou.`, 4);
  }

  guarda(): Dados {
    return { meus: [...this.meus], alugado: this.aluguel?.id ?? null, ate: this.aluguel?.ate ?? 0 };
  }

  volta(d: Dados): void {
    this.meus = new Set(lista(d.meus).map(String).filter((id) => BARCOS_DE_ALUGUEL[id]));
    const id = String(d.alugado ?? '');
    const ate = num(d.ate, 0, 0, 1e9);
    this.aluguel = BARCOS_DE_ALUGUEL[id] && ate ? { id, ate: Math.min(ate, this.ctx.clock.minutes + HORAS * 60) } : null;
    this.avisou = false;
  }
}

const horaDe = (min: number): string => {
  const m = Math.floor(min) % 1440;
  return `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`;
};

export const servicoDaIlha = (l: Servico[]): Servico | undefined => l.find((s) => s.id === ILHA);
