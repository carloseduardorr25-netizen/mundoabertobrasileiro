import * as THREE from 'three';
import type { Planta } from '../../world/servicos/Planta';
import { sorteia } from '../../world/comercio/util';
import { volumeNaMao } from '../entregas/objetos';
import type { Passo } from '../Licao';
import * as desenho from './desenhos';
import { PALETES } from './paletes';
import type { Dia, EmpregoOficios, Tarefa } from './Oficios';

/** O que cada fábrica faz: como se chama a peça e o que vai na caixa. */
const FAZ: Record<number, { oque: string; caixa: string[] }> = {
  83: { oque: 'redes', caixa: ['Rede coral', 'Rede amarela', 'Rede verde', 'Rede azul'] },
  84: { oque: 'pacotes de castanha', caixa: ['Castanha torrada', 'Castanha crua', 'Castanha doce', 'Farinha de castanha'] },
  85: { oque: 'sapatos', caixa: ['Tênis coral', 'Tênis amarelo', 'Tênis verde', 'Tênis azul'] },
  86: { oque: 'encomendas', caixa: ['Caixa pequena', 'Caixa média', 'Pacote', 'Envelope'] },
  87: { oque: 'fardos', caixa: ['Fardo de garrafa', 'Fardo de lata', 'Fardo de papel', 'Fardo de vidro'] },
  88: { oque: 'garrafas', caixa: ['Refrigerante', 'Guaraná', 'Cajuína', 'Água'] },
};

type Fase = 'esteira' | 'embala' | 'leva' | 'troca';

/** O turno na fábrica: conferir a esteira, embalar o pedido e pôr a caixa no palete da cidade certa. */
export class DiaDeFabrica implements Dia {
  private fase: Fase = 'esteira';
  private nota = 5;
  private vai = 0;
  private prazo = 0;
  private t = 0;
  private espera = 0;
  private perfeitos = 0;
  private lote = 0;
  private faz;
  private id;
  private pe: { esteira: THREE.Vector3; mesa: THREE.Vector3; paletes: THREE.Vector3[] };

  static novo(e: EmpregoOficios): DiaDeFabrica | null {
    const p = e.m.dentro();
    return p ? new DiaDeFabrica(e, p) : null;
  }

  private constructor(
    private e: EmpregoOficios,
    private p: Planta,
  ) {
    this.id = p.s.id;
    this.faz = FAZ[p.s.id] ?? FAZ[86];
    this.pe = { esteira: p.em(-3.4, 0, -3.95), mesa: p.em(0.4, 0, -3.95), paletes: PALETES.map((q) => p.em(q.pe[0], 0, q.pe[1])) };
    const ponto = (name: string, pos: THREE.Vector3, a: () => [string, () => void] | null) => {
      const i = { name, pos: pos.clone().setY(pos.y + 1.1), radius: 1.35, actions: () => {
        const q = e.livre ? a() : null;
        return q ? [{ label: q[0], run: q[1] }] : [];
      } };
      // (aqui dentro só vale o que é deste galpão)
      p.cena.itens.push(i);
      return i;
    };
    this.itens = [
      ponto('Esteira', this.pe.esteira, () => (this.fase === 'esteira' ? ['Conferir a esteira', () => this.esteira()] : null)),
      ponto('Embalagem', this.pe.mesa, () => (this.fase === 'embala' ? ['Embalar o pedido', () => this.embala()] : null)),
      ...PALETES.map((q, i) => ponto(`Caminhão de ${q.cidade[0]}${q.cidade.slice(1).toLowerCase()}`, this.pe.paletes[i], () => (this.fase === 'leva' && e.levando ? ['Pôr no palete', () => this.poe(i)] : null))),
    ];
    this.novo();
  }
  private itens;

  private novo(): void {
    const n = this.e.nivel;
    this.fase = 'esteira';
    this.nota = 5;
    this.t = 0;
    this.lote++;
    this.vai = Math.floor(Math.random() * PALETES.length);
    this.prazo = [105, 98, 90, 82, 76][n - 1];
  }

  private esteira(): void {
    const { e } = this;
    const n = e.nivel;
    e.tela.esteira(
      {
        titulo: 'Conferir a esteira', dica: `${e.o.touch ? 'Toque' : 'Clique'} em ${this.faz.oque} com defeito: manchado, rasgado ou torto. O que está bom deixa passar.`,
        total: e.aula ? 8 : 9 + n, ruins: e.aula ? 2 : 2 + Math.ceil(n / 2), vel: e.aula ? 92 : 118 + n * 16,
        pinta: (g, k, ruim) => desenho.produto(g, this.id, k, ruim), som: (bom) => e.ctx.audio.oneShot(bom ? 'bip' : 'erro', e.ctx.player.position),
      },
      (r) => {
        if (!r || e.turno?.dia !== this) return;
        this.nota -= (r.ruins - r.pegou) * 0.8 + r.errou * 0.5;
        this.fase = 'embala';
        e.ctx.hud.toast(r.pegou === r.ruins && !r.errou ? 'Olho de águia! Nenhum defeito passou.' : `Tirou ${r.pegou} de ${r.ruins} com defeito${r.errou ? `, e ${r.errou} que estava bom` : ''}.`, 3.5);
      },
    );
  }

  private embala(): void {
    const { e } = this;
    const n = e.nivel;
    const quantos = e.aula || n === 1 ? 2 : n >= 4 ? 4 : 3;
    const ids = [0, 1, 2, 3].sort(() => Math.random() - 0.5).slice(0, quantos).sort();
    const itens = ids.map((i) => ({ nome: this.faz.caixa[i], quer: 1 + Math.floor(Math.random() * (n >= 3 ? 4 : 3)), pinta: (g: CanvasRenderingContext2D) => (g.translate(50, 50), g.scale(1.35, 1.35), desenho.produto(g, this.id, i, 0)) }));
    const pedido = itens.map((q) => `${q.quer} × ${q.nome.toLowerCase()}`).join(', ');
    e.tela.conta({ titulo: `Pedido para ${PALETES[this.vai].cidade}`, dica: `Na nota: ${pedido}.`, itens, mostra: e.mostra, botao: 'Fechar a caixa', som: () => e.ctx.audio.oneShot('click', e.ctx.player.position) }, (q) => {
      if (q === null || e.turno?.dia !== this) return;
      this.nota -= (1 - q) * 2.6;
      this.fase = 'leva';
      const g = volumeNaMao('caixa');
      e.leva(g);
      e.ctx.hud.toast(`Caixa fechada! Etiqueta: ${PALETES[this.vai].cidade}.`, 4);
    });
  }

  private poe(i: number): void {
    const { e } = this;
    if (i !== this.vai) {
      this.nota -= 0.8;
      e.ctx.audio.oneShot('erro', e.ctx.player.position);
      return e.ctx.hud.toast(`Esse palete vai para ${PALETES[i].cidade}. A etiqueta diz ${PALETES[this.vai].cidade}!`, 4);
    }
    e.leva(null);
    e.ctx.audio.oneShot('bump', e.ctx.player.position);
    const atraso = !e.aula && this.t > this.prazo;
    const nota = this.nota - (atraso ? 1.4 : 0);
    if (nota >= 4.8) this.perfeitos++;
    e.conclui({ nota, nome: 'Encarregado', fala: atraso ? 'O caminhão quase saiu sem essa!' : nota >= 4.8 ? sorteia(['Lote perfeito! Prêmio garantido.', 'Assim que eu gosto!']) : nota >= 3 ? 'Boa! Manda o próximo.' : 'Esse lote veio cheio de erro...' });
    this.fase = 'troca';
    this.espera = 2;
  }

  get ocupado(): boolean {
    return this.fase === 'embala' || this.fase === 'leva';
  }

  tarefa(): Tarefa {
    const resta = this.prazo - this.t;
    const p = this.e.aula ? {} : { barra: Math.max(0, resta / this.prazo), urgente: resta < 18 };
    switch (this.fase) {
      case 'esteira': return { texto: `Lote ${this.lote}: confira a esteira`, icone: 'olhar', ...p, alvo: { pos: this.pe.esteira, alto: 2 } };
      case 'embala': return { texto: 'Embale o pedido na ponta da esteira', icone: 'caixote', ...p, alvo: { pos: this.pe.mesa, alto: 2 } };
      case 'leva': return { texto: `Leve para o palete de ${PALETES[this.vai].cidade}`, icone: 'caixote', ...p, alvo: this.e.nivel < 4 ? { pos: this.pe.paletes[this.vai], alto: 2.4 } : undefined };
      default: return { texto: 'Vem outro lote na esteira', icone: 'relogio' };
    }
  }

  passos(): Passo[] {
    const { e } = this;
    const f = (...l: Fase[]) => l.includes(this.fase);
    return [
      { titulo: 'Vá para a esteira', texto: `Siga a seta amarela até a esteira da frente e ${e.tecla}.`, feito: () => e.tela.aberta || !f('esteira') },
      { titulo: 'Tire o que tem defeito', texto: `${e.o.touch ? 'Toque' : 'Clique'} no que vier manchado, rasgado ou torto, antes que passe. O que está bom deixa ir.`, feito: () => !f('esteira') },
      { titulo: 'Embale o pedido', texto: () => (e.tela.aberta ? 'Toque nas peças até cada uma ficar com o número certo, e então em Fechar a caixa.' : `Vá até a ponta da esteira e ${e.tecla}.`), feito: () => !f('esteira', 'embala') },
      { titulo: 'Leve para o caminhão certo', texto: () => `A etiqueta diz ${PALETES[this.vai].cidade}. Leve a caixa até o palete com essa placa e ${e.tecla}.`, feito: () => f('troca') || !!e.turno?.feitas },
    ];
  }

  premio(): number {
    return this.perfeitos * 60;
  }
  resumo(): [string, string][] {
    return this.perfeitos ? [[`Lotes perfeitos: ${this.perfeitos}`, 'no prêmio']] : [];
  }

  update(dt: number): void {
    if (this.fase === 'troca') {
      if ((this.espera -= dt) <= 0 && this.e.cabeMais) this.novo();
      return;
    }
    if (!this.e.aula) this.t += dt;
  }

  larga(): void {
    const { itens } = this.p.cena;
    for (const i of this.itens) {
      const k = itens.indexOf(i);
      if (k >= 0) itens.splice(k, 1);
    }
  }
}
