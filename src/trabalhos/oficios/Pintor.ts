import * as THREE from 'three';
import { brl } from '../../economy/Wallet';
import type { Interactable } from '../../interaction/Interaction';
import type { NomeFeito } from '../../vehicles/oficina';
import { sorteia } from '../../world/comercio/util';
import { PINTURA } from '../../world/oficinas/dados';
import type { Passo } from '../Licao';
import { acima, Clientes, pelaEspera, type Cliente } from './Clientes';
import * as desenho from './desenhos';
import { naOficina } from './Mecanico';
import type { Dia, EmpregoOficios, Tarefa } from './Oficios';

const TINTAS = {
  branco: { nome: 'Branco', cor: '#f7f5ee' },
  preto: { nome: 'Preto', cor: '#1b1c20' },
  vermelho: { nome: 'Vermelho', cor: '#d8242a' },
  amarelo: { nome: 'Amarelo', cor: '#f7c81e' },
  azul: { nome: 'Azul', cor: '#1c5fc0' },
};
type Tinta = keyof typeof TINTAS;
/** O nome que o freguês dá e quantas gotas de cada tinta ela leva. `n`: de que nível em diante. */
const CORES: { nome: string; n: number; leva: Partial<Record<Tinta, number>> }[] = [
  { nome: 'laranja', n: 1, leva: { vermelho: 2, amarelo: 2 } }, { nome: 'verde bandeira', n: 1, leva: { amarelo: 2, azul: 3 } }, { nome: 'azul-céu', n: 1, leva: { azul: 1, branco: 4 } }, { nome: 'rosa', n: 1, leva: { vermelho: 1, branco: 3 } }, { nome: 'vinho', n: 1, leva: { vermelho: 4, preto: 1 } },
  { nome: 'verde-limão', n: 2, leva: { amarelo: 5, azul: 1, branco: 1 } }, { nome: 'azul-marinho', n: 2, leva: { azul: 4, preto: 1 } }, { nome: 'creme', n: 2, leva: { branco: 5, amarelo: 1 } }, { nome: 'verde-água', n: 2, leva: { azul: 1, amarelo: 1, branco: 4 } }, { nome: 'lilás', n: 2, leva: { azul: 1, vermelho: 1, branco: 5 } },
  { nome: 'caramelo', n: 3, leva: { amarelo: 4, vermelho: 1, preto: 1 } }, { nome: 'salmão', n: 3, leva: { branco: 5, vermelho: 1, amarelo: 1 } }, { nome: 'grafite', n: 3, leva: { preto: 2, branco: 3, azul: 1 } },
  { nome: 'verde-musgo', n: 4, leva: { amarelo: 4, azul: 2, preto: 1, vermelho: 1 } }, { nome: 'rosa antigo', n: 4, leva: { branco: 5, vermelho: 2, amarelo: 1, preto: 1 } },
];
const PRECO = 9000;

type Fase = 'vem' | 'espera' | 'lixa' | 'mistura' | 'pinta' | 'seca' | 'paga' | 'pagando';
interface Pintado extends Cliente {
  fase: Fase;
  cor: (typeof CORES)[number];
  tinta: string;
  passou: number;
  nota: number;
  itens: Interactable[];
}

/** O turno na Arco-Íris: lixar, misturar até acertar a cor e pintar sem deixar escorrer. */
export class DiaDePintor implements Dia {
  private fila: Clientes<Pintado>;
  private bancada: THREE.Vector3;
  private lata: string | null = null;

  static novo(e: EmpregoOficios): DiaDePintor | null {
    const d = new DiaDePintor(e);
    return d.fila.vagas ? d : null;
  }

  private constructor(private e: EmpregoOficios) {
    const { data } = e.m.city;
    const p = { x: PINTURA.x, z: PINTURA.z, ang: 0 };
    const vagas = [-3.1, -2.8, -3.5].map((w) => {
      const [x, z] = naOficina(p, -4.2, w);
      return { x, z, rumo: -Math.PI / 2 };
    });
    const [bx, bz] = naOficina(p, -3.4, 5.5);
    this.bancada = new THREE.Vector3(bx, data.pisoEm(bx, bz), bz);
    e.poe({ name: 'Bancada das tintas', pos: acima(this.bancada), radius: 1.9, actions: () => {
      const c = this.vez;
      return c?.fase === 'mistura' && !this.lata ? [{ label: 'Misturar a tinta', run: () => this.mistura(c) }] : [];
    } });
    const n = () => e.nivel;
    this.fila = new Clientes<Pintado>(e, vagas, true, {
      quantos: () => 1,
      intervalo: () => 4,
      modelos: (): [NomeFeito, number][] => [['fusca', 4], ['unico', 3], ['golaco', 3], ['opalino', 3], ['kombosa', 2]],
      novo: (c) => ({ ...c, aguenta: [240, 230, 215, 200, 185][n() - 1], fase: 'vem', cor: e.aula ? CORES[0] : sorteia(CORES.filter((q) => q.n <= n() && q.n >= n() - 2)), tinta: '', passou: 0, nota: 5, itens: [] }),
      chegou: (c) => {
        c.fase = 'espera';
        c.v.desce();
        this.abre(c);
      },
      desistiu: (c) => {
        e.perdeu(`${c.nome}: "Esperei demais! Vai arranhado mesmo."`);
        this.solta();
      },
      foi: (c) => c.itens.forEach((i) => e.tira(i)),
    });
  }

  private abre(c: Pintado): void {
    const { e } = this;
    c.v.feito.pintura.gasto.value = 0.85;
    const poe = (name: string, pos: THREE.Vector3, radius: number, a: () => [string, () => void] | null) => c.itens.push(e.poe({ name, pos: acima(pos), radius, actions: () => {
      const q = c.indo ? null : a();
      return q ? [{ label: q[0], run: q[1] }] : [];
    } }));
    poe(c.nome, c.v.janela(), 1.5, () => (c.fase === 'espera' ? ['Escutar o pedido', () => this.escuta(c)] : c.fase === 'paga' ? ['Receber', () => this.recebe(c)] : ['Repetir o pedido', () => this.fala(c)]));
    // dos dois lados do carro
    for (const l of [1, -1]) poe('Lataria', c.v.aoLado(-0.7, l * (c.v.meia[0] + 0.6)), 1.5, () => (c.fase === 'lixa' ? ['Lixar a lataria', () => this.lixa(c)] : c.fase === 'pinta' && this.lata ? ['Pintar o carro', () => this.pinta(c)] : null));
  }

  private fala(c: Pintado): void {
    this.e.ctx.hud.toast(`${c.nome}: "Quero ele todinho ${c.cor.nome}!"`, 5);
  }
  private escuta(c: Pintado): void {
    c.nota -= pelaEspera(c.paciencia);
    c.paciencia = Math.min(1, c.paciencia + 0.25);
    c.fase = 'lixa';
    this.fala(c);
  }

  private lixa(c: Pintado): void {
    const { e } = this;
    e.tela.esfrega({ titulo: 'Lixar a lataria', dica: `${e.o.touch ? 'Passe o dedo' : 'Segure o botão do mouse e passe'} na lata até sumir todo arranhão. Vidro e roda não precisa.`, w: 640, h: 230, raio: 32, fundo: (g) => (desenho.lateral(g, '#c9c4b8'), desenho.vidrosERodas(g)), cima: desenho.arranhoes, dentro: desenho.naLata, som: () => e.ctx.audio.oneShot('click', e.ctx.player.position) }, (q) => {
      if (q === null || c.indo) return;
      c.nota -= Math.max(0, 0.95 - q) * 2.4;
      c.v.feito.pintura.gasto.value = q > 0.9 ? 0 : 0.25;
      c.fase = 'mistura';
      e.ctx.hud.toast(q > 0.9 ? 'Lisinho! Agora a tinta.' : 'Ainda ficou uns riscos, mas vai.', 3);
    });
  }

  private mistura(c: Pintado): void {
    const { e } = this;
    const usa = Object.keys(c.cor.leva) as Tinta[];
    // (quem está começando só vê os potes que usa; depois, todos)
    const ids = (Object.keys(TINTAS) as Tinta[]).filter((t) => e.nivel >= 3 || usa.includes(t) || (!e.aula && t === 'branco'));
    const potes = ids.map((t) => TINTAS[t]);
    const certa = ids.map((t) => c.cor.leva[t] ?? 0);
    e.tela.mistura({ titulo: `Misturar: ${c.cor.nome}`, dicaTexto: e.aula ? 'Toque nos potes até a sua mistura ficar igual à cor pedida. Os números mostram a receita.' : 'Toque nos potes até ficar igual à cor pedida.', potes, certa, dica: e.aula || (e.nivel < 2 && !e.turno!.feitas), som: () => e.ctx.audio.oneShot('drink', e.ctx.player.position) }, (r) => {
      if (r === null || c.indo) return;
      c.tinta = r.cor;
      c.nota -= Math.min(2.2, Math.max(0, 0.93 - r.q) * 7);
      c.fase = 'pinta';
      this.lata = r.cor;
      const g = new THREE.Group();
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.26, 16), [new THREE.MeshLambertMaterial({ color: '#c9ced2' }), new THREE.MeshLambertMaterial({ color: r.cor }), new THREE.MeshLambertMaterial({ color: '#8a9094' })]);
      m.castShadow = true;
      const faixa = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.122, 0.12, 16), new THREE.MeshLambertMaterial({ color: r.cor }));
      g.add(m, faixa);
      e.leva(g);
      e.ctx.hud.toast(r.q > 0.93 ? 'Cor igualzinha!' : r.q > 0.75 ? 'Parecida. O dono talvez note.' : 'Essa cor ficou longe...', 3);
    });
  }
  private solta(): void {
    this.lata = null;
    this.e.leva(null);
  }

  private pinta(c: Pintado): void {
    const { e } = this;
    const cor = c.tinta;
    e.tela.esfrega({ titulo: 'Pintar sem escorrer', dica: 'Passe a pistola em faixas, sem parar no mesmo lugar: tinta demais escorre!', w: 640, h: 230, raio: 40, tinta: cor, escorre: 6.4 - e.nivel * 0.2, fundo: (g) => desenho.lateral(g, '#c9c4b8'), cima: desenho.vidrosERodas, dentro: desenho.naLata, alvo: 0.94, som: () => e.chia(true) }, (q) => {
      e.chia(false);
      if (q === null || c.indo) return;
      c.nota -= Math.max(0, 0.95 - q) * 3;
      this.solta();
      c.fase = 'seca';
      const k = new THREE.Color(cor);
      c.passou = 0;
      c.v.feito.pintura.nova.value.set(k.r, k.g, k.b, 9);
    });
  }

  private recebe(c: Pintado): void {
    const { e } = this;
    c.fase = 'pagando';
    e.cobra(c.nome, PRECO, (erros) => {
      e.conclui({ nome: c.nome, nota: c.nota - erros * 0.7, gorjeta: sorteia([100, 200, 200, 500]) });
      this.fila.vaiEmbora(c);
    });
  }

  get ocupado(): boolean {
    return this.fila.aqui.some((c) => c.chegou);
  }
  private get vez(): Pintado | null {
    return this.fila.aqui.find((c) => c.chegou) ?? null;
  }

  tarefa(): Tarefa {
    const c = this.vez;
    if (!c) return { texto: this.fila.aqui.length ? 'Vem um carro entrando: saia da frente' : 'Espere o próximo carro', icone: 'olhar', alvo: { pos: this.bancada, alto: 2 } };
    const p = this.e.aula ? {} : { barra: Math.max(0, c.paciencia), urgente: c.paciencia < 0.25 };
    const eu = this.e.ctx.player.position;
    const lados = [1, -1].map((l) => c.v.aoLado(-0.7, l * (c.v.meia[0] + 0.6))).sort((a, b) => a.distanceTo(eu) - b.distanceTo(eu));
    const lata = { pos: lados[0], alto: 2 };
    const gente = { pos: c.v.janela(), alto: 2.2 };
    switch (c.fase) {
      case 'espera': return { texto: `Escute o pedido de ${c.nome}`, icone: 'falar', ...p, alvo: gente };
      case 'lixa': return { texto: 'Lixe a lataria', icone: 'limpar', ...p, alvo: lata };
      case 'mistura': return { texto: `Misture a tinta: ${c.cor.nome}`, icone: 'pincel', ...p, alvo: { pos: this.bancada, alto: 2 } };
      case 'pinta': return { texto: `Pinte o carro de ${c.cor.nome}`, icone: 'pincel', ...p, alvo: lata };
      case 'seca': return { texto: 'A tinta está pegando...', icone: 'relogio' };
      default: return { texto: `Receba ${brl(PRECO)} de ${c.nome}`, icone: 'dinheiro', ...p, alvo: gente };
    }
  }

  passos(): Passo[] {
    const { e } = this;
    const c = () => this.vez;
    const depois = (f: Fase) => {
      const l: Fase[] = ['vem', 'espera', 'lixa', 'mistura', 'pinta', 'seca', 'paga', 'pagando'];
      return !!e.turno?.feitas || (!!c() && l.indexOf(c()!.fase) > l.indexOf(f));
    };
    return [
      { titulo: 'Lá vem um carro', texto: 'Ele vai entrar na cabine de pintura. Fique do lado das tintas.', feito: () => !!c() },
      { titulo: 'Escute o pedido', texto: `Fale com quem desceu do carro (${e.tecla}) para saber a cor.`, feito: () => depois('espera') },
      { titulo: 'Lixe a lataria', texto: () => (e.tela.aberta ? 'Esfregue até sumir todo arranhão da lata. Quando a barra encher, toque em Pronto.' : `Tinta não pega em cima de arranhão! Chegue do lado do carro e ${e.tecla}.`), feito: () => depois('lixa') },
      { titulo: 'Misture a tinta', texto: () => (e.tela.aberta ? 'Toque nos potes: a sua mistura tem de ficar igual à cor pedida. Vermelho com amarelo dá laranja!' : `Vá até a bancada das tintas, do outro lado da parede baixa, e ${e.tecla}.`), feito: () => depois('mistura') },
      { titulo: 'Pinte o carro', texto: () => (e.tela.aberta ? 'Passe em faixas compridas, sem parar. Se ficar no mesmo lugar, a tinta escorre.' : `Leve a lata até o carro e ${e.tecla}.`), feito: () => depois('pinta') },
      { titulo: 'Receba e dê o troco', texto: () => (e.troco.aberta ? 'O troco certo aparece em verde. Toque nas notas e moedas até "Na sua mão" ficar igual, e então em Dar o troco.' : 'Espere a tinta pegar e receba do dono.'), feito: () => depois('pagando') },
    ];
  }

  update(dt: number): void {
    this.fila.update(dt, (c) => (c.fase === 'espera' ? 1 : c.fase === 'pagando' || c.fase === 'seca' ? 0 : this.e.tela.aberta ? 0.4 : 0.6));
    const c = this.vez;
    if (c?.fase !== 'seca') return;
    // a cor chega da frente para trás, com a névoa da pistola
    c.passou += dt / 3.2;
    const { nova, tinta } = c.v.feito.pintura;
    const [z0, z1] = c.v.feito.pontas;
    const z = z1 + 0.3 - (z1 - z0 + 0.6) * Math.min(1, c.passou);
    nova.value.w = z;
    const lado = Math.floor(c.passou * 8) % 2 ? 1 : -1;
    const p = c.v.aoLado(z, lado * (c.v.meia[0] + 0.12));
    this.e.fumaca.solta(p.setY(p.y + 0.6 + Math.random() * 0.5), new THREE.Vector3(0, 0.25, 0), { de: 0.1, ate: 0.8, vida: 0.8, cor: c.tinta, alfa: 0.3 });
    if (c.passou < 1) return;
    tinta.value.set(c.tinta);
    nova.value.w = 1e4;
    c.fase = 'paga';
    this.e.ctx.audio.oneShot('bip', c.v.group.position);
  }

  larga(): void {
    this.solta();
    this.fila.larga();
  }
}
