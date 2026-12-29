import * as THREE from 'three';
import { brl } from '../../economy/Wallet';
import { COR_DE_FABRICA } from '../../vehicles/teste';
import { MODELOS, twoWheels } from '../../vehicles/catalogo';
import type { Meus } from '../../vehicles/Meus';
import { Feito } from '../../vehicles/oficina';
import type { Garage } from '../../vehicles/Vehicle';
import type { CityData } from '../city/CityData';
import { freguesLook } from '../comercio/gente';
import { conversa, ocupado } from '../comercio/util';
import { Atendente } from '../oficinas/Atendente';
import type { CtxServico } from '../servicos/Planta';
import { atende, quandoAbre, type Servico } from '../servicos/dados';
import { FARDA } from '../servicos/usos';
import { CORES_DA_LOJA, GALPAO, LOJAS, MESA, naLoja, rumoNaLoja, vagasDaLoja, type LojaDeVeiculos, type Venda } from './dados';
import { placasDasLojas } from './desenho';

const PLACA = 230;
const PERTO = 75;
const GENTE = 45;

interface Uma {
  l: LojaDeVeiculos;
  s: Servico;
  f: Atendente;
  mostra: THREE.Group;
  feitos: Feito[];
  placa: ReturnType<typeof placasDasLojas>[number];
}

/** As lojas de bicicletas, motos e carros: quem vende, o que está exposto e a compra. */
export class Lojas {
  private todas: Uma[];

  constructor(
    private ctx: CtxServico,
    private m: { data: CityData; scene: THREE.Scene; garage: Garage; lista: Servico[] },
    private meus: Meus,
  ) {
    const placas = placasDasLojas(m.data);
    m.scene.add(...placas);
    this.todas = LOJAS.map((l, i) => {
      const s = m.lista.find((q) => q.id === l.id)!;
      const [cu, cv] = [Math.cos(l.ang), Math.sin(l.ang)];
      const caixa = (u0: number, u1: number, v0: number, v1: number) => {
        const [x, z] = naLoja(l, (u0 + u1) / 2, (v0 + v1) / 2);
        return { x, z, rumo: -l.ang, hx: (u1 - u0) / 2, hz: (v1 - v0) / 2 };
      };
      const [u0, u1, v0, v1] = GALPAO;
      const f = new Atendente(
        l.vendedor,
        [...naLoja(l, MESA[0] - 0.75, MESA[1]), Math.atan2(cu, cv)],
        [caixa(u0, u0 + 0.16, v0, v1), caixa(u0, u1, v0, v0 + 0.16), caixa(u0, u1, v1 - 0.16, v1), caixa(MESA[0] - 0.4, MESA[0] + 0.4, MESA[1] - 0.7, MESA[1] + 0.7)],
        () => {
          const q = freguesLook({ nome: l.vendedor, jeito: l.jeito });
          q.outfit = { ...q.outfit, ...FARDA(...l.camisa), cap: null };
          return q;
        },
        m,
      );
      const papo = conversa(ctx, l.vendedor, s.dados!.falas);
      const item = ctx.ix.add({
        name: `${l.vendedor}, ${l.nome}`,
        pos: new THREE.Vector3(),
        radius: 2.6,
        actions: () => (!f.modelo?.group.visible || !this.livre() ? [] : [{ label: 'Ver o que tem à venda', run: () => this.lista(l, s) }, { label: 'Conversar', run: papo }]),
      });
      ctx.ix.onUpdate(() => item.pos.copy(f.pos).setY(f.pos.y + 1.2));
      const mostra = new THREE.Group();
      mostra.visible = false;
      m.scene.add(mostra);
      for (const q of l.vendas) {
        const [u, v] = q.onde;
        const [x, z] = naLoja(l, u, v);
        const y = m.data.heightAt(x, z);
        const M = MODELOS[q.modelo];
        // (carro: o ponto fica no meio dele, e dá para chegar também pela frente)
        const meio = Math.max(...M.spec.half);
        ctx.ix.add({
          name: MODELOS[q.modelo].nome,
          pos: new THREE.Vector3(x, y + 0.9, z),
          radius: twoWheels(M.kind) ? 1.35 : meio + 0.8,
          corpo: twoWheels(M.kind) ? undefined : meio + 0.4,
          actions: () => (this.livre() ? [{ label: `Comprar: ${MODELOS[q.modelo].nome} · ${brl(q.preco)}`, run: () => this.quer(l, s, q) }] : []),
        });
      }
      return { l, s, f, mostra, feitos: [], placa: placas[i] };
    });
  }

  private livre(): boolean {
    return !ocupado() && !this.ctx.player.anchor && !this.ctx.player.carregando && !this.m.garage.driving;
  }

  /** O que a loja mostra só existe perto dela. */
  private expoe(o: Uma, sim: boolean): void {
    o.mostra.visible = sim;
    if (!sim || o.feitos.length) return;
    for (const { modelo, onde: [u, v, giro] } of o.l.vendas) {
      const g = new THREE.Group();
      const [x, z] = naLoja(o.l, u, v);
      g.position.set(x, this.m.data.heightAt(x, z) + 0.06, z);
      g.rotation.y = rumoNaLoja(o.l, giro);
      o.mostra.add(g);
      o.feitos.push(new Feito(g, modelo, COR_DE_FABRICA[modelo]));
    }
    o.mostra.updateMatrixWorld(true);
  }

  private lista(l: LojaDeVeiculos, s: Servico): void {
    const { ctx } = this;
    ctx.escolha.open(l.nome.toUpperCase(), `${l.vendedor}: "Pode olhar à vontade! É à vista e sai rodando." Você tem ${brl(ctx.wallet.cents)}.`, l.vendas.map((q) => {
      const M = MODELOS[q.modelo];
      const tem = !!this.meus.tem(q.modelo);
      return {
        nome: `${M.nome} · ${brl(q.preco)}`,
        detalhe: tem ? 'Você já tem um desse' : `${q.fala} · chega a ${Math.round(M.spec.max * 3.6)} km/h`,
        cor: COR_DE_FABRICA[q.modelo],
        apagada: tem || !ctx.wallet.canPay(q.preco),
        botao: tem ? 'Já é seu' : 'Comprar',
        faz: () => this.quer(l, s, q),
      };
    }));
  }

  private quer(l: LojaDeVeiculos, s: Servico, q: Venda): void {
    const { ctx } = this;
    const { hud, wallet } = ctx;
    const nome = MODELOS[q.modelo].nome;
    if (!atende(s, ctx.clock)) return hud.toast(`${l.nome}. ${quandoAbre(s, ctx.clock)}`, 6);
    if (this.meus.tem(q.modelo)) return hud.toast(`${l.vendedor}: "${nome} tu já tem! Está no teu caderninho onde ficou."`, 5);
    if (!wallet.canPay(q.preco)) return hud.toast(`${l.vendedor}: "${nome} é ${brl(q.preco)}. Faltam ${brl(q.preco - wallet.cents)}. Junta mais um pouco que eu guardo pra tu!"`, 6);
    ctx.escolha.open(nome.toUpperCase(), `${brl(q.preco)} à vista. Qual cor você quer?`, CORES_DA_LOJA.map(([cor, c]) => ({
      nome: cor, cor: c || COR_DE_FABRICA[q.modelo], botao: 'Comprar', faz: () => this.vende(l, q, c || COR_DE_FABRICA[q.modelo]),
    })));
  }

  private vende(l: LojaDeVeiculos, q: Venda, cor: string): void {
    const { ctx, m } = this;
    if (this.meus.tem(q.modelo) || !ctx.wallet.pay(q.preco)) return;
    const em = ([u, v]: [number, number]) => { const [x, z] = naLoja(l, u, v); return new THREE.Vector3(x, m.data.heightAt(x, z) + 0.08, z); };
    const vagas = vagasDaLoja(l);
    const rumo = rumoNaLoja(l);
    const v = this.meus.nasce(q.modelo, cor, em(vagas[0]), rumo);
    const outros = m.garage.list.filter((w) => w !== v);
    const eu = ctx.player.position;
    const cabe = (p: THREE.Vector3) => Math.hypot(eu.x - p.x, eu.z - p.z) > v.spec.half[0] + 0.6 && outros.every((w) => Math.hypot(w.position.x - p.x, w.position.z - p.z) > v.spec.half[0] + w.spec.half[0] + 0.5);
    v.place(em(vagas.find((w) => cabe(em(w))) ?? vagas[vagas.length - 1]), rumo);
    v.syncVisual(0);
    ctx.audio.oneShot('gaveta', eu);
    ctx.hud.toast(`${l.vendedor}: "Negócio fechado! ${v.name} ali na frente${v.tanque ? ', de tanque cheio' : ''}." Onde você largar, fica: o caderninho mostra o lugar.`, 7);
  }

  update(dt: number): void {
    const { ctx, m } = this;
    const p = ctx.player.root.position;
    const h = ctx.clock.hour;
    for (const o of this.todas) {
      const d = Math.hypot(p.x - o.l.x, p.z - o.l.z);
      o.placa.visible = d < PLACA;
      o.placa.material.emissiveIntensity = h < 5.6 || h > 17.7 ? 0.5 : 0.04;
      if (d > PLACA && !o.mostra.visible) continue;
      this.expoe(o, d < PERTO);
      o.f.mostra(d < GENTE && atende(o.s, ctx.clock));
      if (!o.f.modelo?.group.visible) continue;
      // quem entra é recebido: ele vira para o freguês
      if (d < 7 && !m.garage.driving) o.f.olha(Math.atan2(p.x - o.f.pos.x, p.z - o.f.pos.z));
      o.f.update(dt);
    }
  }
}
