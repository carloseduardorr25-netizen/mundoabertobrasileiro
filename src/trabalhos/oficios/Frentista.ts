import * as THREE from 'three';
import { brl } from '../../economy/Wallet';
import type { Interactable } from '../../interaction/Interaction';
import { TANQUES } from '../../vehicles/oficina/tanque';
import type { NomeFeito } from '../../vehicles/oficina';
import { sorteia } from '../../world/comercio/util';
import { BOMBAS, doMundo, ILHA, noPosto, postoDoServico, type Posto } from '../../world/postos/dados';
import { giroDoBico, lugarDoBico, MangueiraEmUso, type Bico } from '../../world/postos/mangueira';
import type { Passo } from '../Licao';
import { acima, Clientes, pelaEspera, type Cliente } from './Clientes';
import * as desenho from './desenhos';
import type { Dia, EmpregoOficios, Tarefa } from './Oficios';
import type { Vaga } from './Visitante';

type Combustivel = 'gasolina' | 'alcool' | 'diesel';
const NOME: Record<Combustivel, string> = { gasolina: 'gasolina', alcool: 'álcool', diesel: 'diesel' };
const COR: Record<Combustivel, string> = { gasolina: '#c8281e', alcool: '#2f8f3a', diesel: '#e0a21a' };
const TODOS: Combustivel[] = ['gasolina', 'alcool', 'diesel'];
type Fase = 'vem' | 'espera' | 'pediu' | 'bico' | 'paga' | 'pagando';

interface Freguesia extends Cliente {
  fase: Fase;
  quer: Combustivel;
  alvo: number;
  cheio: boolean;
  vidro: boolean;
  pneu: boolean;
  pedidos: number;
  extras: number;
  erros: number;
  nota: number;
  bico: Bico;
  itens: Interactable[];
}
const EIXO = new THREE.Vector3(0, 1, 0);

/** O turno no posto: os veículos chegam da rua e o jogador faz tudo, da janela ao troco. */
export class DiaDeFrentista implements Dia {
  private fila: Clientes<Freguesia>;
  /** De quem é o bico que está na mão. */
  private mao: Freguesia | null = null;
  private mangueira: MangueiraEmUso | null = null;
  private enchendo = false;

  static novo(e: EmpregoOficios): DiaDeFrentista | null {
    const p = postoDoServico(e.turno!.l.s!.id);
    if (!p) return null;
    const d = new DiaDeFrentista(e, p);
    return d.fila.vagas ? d : null;
  }

  private constructor(
    private e: EmpregoOficios,
    private p: Posto,
  ) {
    // do lado de cada ilha, com o tanque (que fica à direita) virado para a bomba
    const vagas = p.ilhas.flatMap((v) => [1, -1].map((l): Vaga => {
      const [x, z] = noPosto(p, l * (ILHA.u + 0.62 + 0.82), v + l * 0.9);
      return { x, z, rumo: -p.ang + (l > 0 ? 0 : Math.PI) };
    }));
    const n = () => e.nivel;
    this.fila = new Clientes<Freguesia>(e, vagas, false, {
      quantos: () => (n() >= 4 ? 3 : n() >= 2 ? 2 : 1),
      intervalo: () => (n() >= 4 ? 5 : n() >= 2 ? 7 : 3),
      modelos: (): [NomeFeito, number][] => [['unico', 4], ['golaco', 4], ['fusca', 3], ['opalino', 2], ['kombosa', 2], ['ht100', 2], ['titania125', 3], ['popinha', 2], ['titania150', 2]],
      quase: (c) => c.fase === 'paga' || c.fase === 'pagando',
      novo: (c) => this.novo(c),
      chegou: (c) => {
        c.fase = 'espera';
        e.ctx.audio.oneShot(c.v.moto ? 'horn2' : 'horn', c.v.group.position);
        if (!e.aula) e.ctx.hud.toast(`${c.nome} encostou${this.fila.aqui.length > 1 ? ' também' : ''}.`, 2.5);
        this.abre(c);
      },
      desistiu: (c) => {
        e.perdeu(`${c.nome}: "Cansei de esperar! Vou abastecer noutro posto."`);
        if (this.mao === c) this.guarda();
      },
      foi: (c) => {
        for (const i of c.itens) e.tira(i);
        if (this.mao === c) this.guarda();
      },
    });
  }

  private novo(c: Cliente): Freguesia {
    const { e } = this;
    const n = e.nivel;
    const t = TANQUES[c.v.modelo];
    const quer: Combustivel = t.diesel ? 'diesel' : !c.v.moto && Math.random() < 0.4 ? 'alcool' : 'gasolina';
    const cheio = !e.aula && !c.v.moto && Math.random() < 0.22;
    const preco = this.p[quer];
    const alvo = cheio ? Math.round((t.litros * (0.35 + Math.random() * 0.25) * preco) / 5) * 5 : c.v.moto ? sorteia([300, 400, 500, 600]) : e.aula ? 1000 : sorteia([1000, 1500, 2000, 2500, 3000]);
    const vidro = !c.v.moto && (e.aula || (n >= 2 && Math.random() < 0.5));
    const pneu = !e.aula && n >= 3 && Math.random() < 0.4;
    return { ...c, aguenta: [115, 105, 98, 88, 82][n - 1], fase: 'vem', quer, cheio, alvo, vidro, pneu, pedidos: Number(vidro) + Number(pneu), extras: 0, erros: 0, nota: 5, bico: { ilha: 0, bomba: 0, lado: 1 }, itens: [] };
  }

  private pedido(c: Freguesia): string {
    const mais = [...(c.vidro ? ['dá uma limpada no vidro'] : []), ...(c.pneu ? ['calibra os pneus'] : [])];
    return `${c.cheio ? `Completa de ${NOME[c.quer]}` : `Bota ${brl(c.alvo)} de ${NOME[c.quer]}`}${mais.length ? `, e ${mais.join(' e ')}` : ''}, por favor!`;
  }

  /** Os lugares de usar de quem acabou de parar. */
  private abre(c: Freguesia): void {
    const { e, p } = this;
    const { v } = c;
    const boca = v.boca();
    // a bomba mais perto do tanque
    const [, w] = doMundo(p, boca.pos.x, boca.pos.z);
    const [cu] = doMundo(p, v.group.position.x, v.group.position.z);
    const ilha = p.ilhas.reduce((a, q, i) => (Math.abs(q - w) < Math.abs(p.ilhas[a] - w) ? i : a), 0);
    const bomba = Math.abs(p.ilhas[ilha] + BOMBAS[0] - w) < Math.abs(p.ilhas[ilha] + BOMBAS[1] - w) ? 0 : 1;
    c.bico = { ilha, bomba, lado: cu > 0 ? 1 : -1 };
    const poe = (name: string, pos: THREE.Vector3, radius: number, a: () => [string, () => void] | null) => c.itens.push(e.poe({ name, pos: acima(pos), radius, actions: () => {
      const q = c.indo ? null : a();
      return q ? [{ label: q[0], run: q[1] }] : [];
    } }));
    poe(c.nome, v.janela(), 1.5, () => (this.mao ? null : c.fase === 'espera' ? ['Atender', () => this.atende(c)] : c.fase === 'paga' ? ['Receber', () => this.recebe(c)] : c.fase === 'pediu' ? ['Repetir o pedido', () => this.fala(c)] : null));
    poe('Bomba', this.naBomba(c), 1.3, () => (this.mao === c && this.longeDoTanque(boca.pe) ? ['Devolver o bico', () => (this.guarda(), (c.fase = 'pediu'))] : c.fase === 'pediu' && !this.mao ? ['Pegar o bico', () => this.escolhe(c)] : null));
    poe('Tanque', boca.pe, 1.2, () => (this.mao === c ? ['Pôr no tanque', () => this.enche(c)] : null));
    if (c.vidro) poe('Vidro', v.aoLado(v.meia[1] * 0.55, v.meia[0] + 0.55), 1.15, () => (c.vidro && !this.mao && c.fase !== 'espera' ? ['Limpar o vidro', () => this.limpa(c)] : null));
    if (c.pneu) poe('Pneu', v.aoLado(-v.meia[1] * 0.62, v.meia[0] + 0.5), 1.1, () => (c.pneu && !this.mao && c.fase !== 'espera' ? ['Calibrar os pneus', () => this.calibra(c)] : null));
  }

  private naBomba(c: Freguesia): THREE.Vector3 {
    const { data } = this.e.m.city;
    const l = lugarDoBico(this.p, c.bico, 0);
    const [x, z] = noPosto(this.p, ...l.pe);
    return new THREE.Vector3(x, data.heightAt(x, z) + 0.05, z);
  }
  /** Mais perto da bomba do que do tanque (os dois ficam a um passo um do outro). */
  private longeDoTanque(pe: THREE.Vector3): boolean {
    const p = this.e.ctx.player.position;
    return Math.hypot(p.x - pe.x, p.z - pe.z) > 1.35;
  }
  private fala(c: Freguesia): void {
    this.e.ctx.hud.toast(`${c.nome}: "${this.pedido(c)}"`, 6);
  }
  private atende(c: Freguesia): void {
    c.nota -= pelaEspera(c.paciencia);
    // (foi atendido: respira e espera mais um pouco)
    c.paciencia = Math.min(1, c.paciencia + 0.35);
    c.fase = 'pediu';
    this.fala(c);
    this.e.ctx.audio.oneShot('click', c.v.group.position);
  }

  // ------------------------------------------------------------------ o bico

  private escolhe(c: Freguesia): void {
    const { e, p } = this;
    e.tela.cartoes('Qual bico?', `${c.nome} pediu: ${c.cheio ? 'completar' : brl(c.alvo)}${e.mostra ? ` de ${NOME[c.quer].toUpperCase()}` : '. Lembra de quê?'}`, TODOS.map((q) => ({ nome: NOME[q][0].toUpperCase() + NOME[q].slice(1), detalhe: `${brl(p[q])} o litro`, cor: COR[q], pinta: desenho.bico(COR[q]), vale: e.mostra && q === c.quer, certa: q === c.quer })), (i) => {
      if (i === null || c.indo) return;
      if (TODOS[i] !== c.quer) {
        c.nota -= 1.2;
        e.ctx.audio.oneShot('erro', c.v.group.position);
        e.ctx.hud.toast(`${c.nome}: "Ei, esse não! O meu é ${NOME[c.quer]}!"`, 4);
        return;
      }
      this.mao = c;
      c.fase = 'bico';
      this.mangueira = new MangueiraEmUso(COR[c.quer]);
      this.mangueira.poe(e.ctx.b.scene as THREE.Scene);
      e.ctx.audio.oneShot('click', e.ctx.player.position);
    });
  }

  private guarda(): void {
    this.mangueira?.tira();
    this.mangueira = null;
    this.mao = null;
    this.enchendo = false;
  }

  private enche(c: Freguesia): void {
    const { e, p } = this;
    const preco = p[c.quer];
    this.enchendo = true;
    e.tela.bomba(
      {
        titulo: c.cheio ? 'Completar o tanque' : `Parar em ${brl(c.alvo)}`,
        dica: c.cheio ? 'Segure até o bico desarmar sozinho.' : `${e.o.touch ? 'Segure o botão' : 'Segure Espaço'} e solte quando o visor chegar em ${brl(c.alvo)}. Perto do valor, dê toques curtos.`,
        preco, alvo: c.alvo, cheio: c.cheio, mostra: e.mostra, vel: c.alvo / (e.nivel >= 3 ? 4.2 : 5.5),
        som: (liga) => e.chia(liga),
      },
      (v) => {
        this.guarda();
        if (v === null || c.indo) return;
        c.fase = 'paga';
        const erro = v - c.alvo;
        if (erro > 10) {
          // o que passa do pedido sai do bolso de quem abasteceu
          this.e.turno!.faltou += erro;
          e.ctx.hud.toast(`Passou ${brl(erro)} do pedido: isso sai do seu bolso.`, 4);
        } else if (erro < -10) {
          c.alvo = v;
          e.ctx.hud.toast(`${c.nome}: "Ué, botou só ${brl(v)}?"`, 4);
        } else e.ctx.hud.toast('Na conta certa!', 2);
        c.nota -= Math.min(2.4, (Math.max(0, Math.abs(erro) - 10) / c.alvo) * 9);
      },
    );
  }

  // ------------------------------------------------------------------ os agrados

  private limpa(c: Freguesia): void {
    const { e } = this;
    e.tela.esfrega({ titulo: 'Limpar o vidro', dica: `${e.o.touch ? 'Passe o dedo' : 'Segure o botão do mouse e passe'} até sumir a poeira.`, w: 640, h: 230, raio: 46, fundo: desenho.parabrisa, cima: desenho.sujeira, dentro: (x, y) => y > 18 && y < 212 && x > 62 && x < 578, som: () => e.ctx.audio.oneShot('click', e.ctx.player.position) }, (q) => {
      if (q === null || c.indo) return;
      c.vidro = false;
      if (q > 0.8) c.extras++;
      e.ctx.hud.toast(`${c.nome}: "${q > 0.8 ? 'Agora sim eu enxergo a rua!' : 'Ficou meio embaçado...'}"`, 3);
    });
  }
  private calibra(c: Freguesia): void {
    const { e } = this;
    e.tela.toque({ titulo: 'Calibrar os pneus', dica: 'Pare o ponteiro no verde: nem murcho, nem cheio demais.', botao: 'Travar', golpes: c.v.moto ? 2 : 4, vel: 0.75 + e.nivel * 0.06, meia: 0.1, pinta: (g) => desenho.PECAS.pneu(g), som: (bom) => e.ctx.audio.oneShot(bom ? 'bip' : 'erro', e.ctx.player.position) }, (q) => {
      if (q === null || c.indo) return;
      c.pneu = false;
      if (q > 0.6) c.extras++;
    });
  }

  private recebe(c: Freguesia): void {
    const { e } = this;
    c.fase = 'pagando';
    e.cobra(c.nome, c.alvo, (erros) => {
      const faltou = Number(c.vidro) + Number(c.pneu);
      e.conclui({ nome: c.nome, nota: c.nota - erros * 0.7 - faltou * 0.7, gorjeta: c.extras * sorteia([25, 50, 50, 100]) * (1 + e.nivel * 0.15) });
      this.fila.vaiEmbora(c);
    });
  }

  // ------------------------------------------------------------------ o dia

  /** Onde esperar sem ficar no caminho dos carros: a ponta da ilha das bombas. */
  private get canto(): THREE.Vector3 {
    const [x, z] = noPosto(this.p, 0, this.p.ilhas[0] - 2.5);
    return new THREE.Vector3(x, this.e.m.city.data.heightAt(x, z) + 0.05, z);
  }

  get ocupado(): boolean {
    return this.fila.aqui.some((c) => c.chegou);
  }
  /** Quem atender agora: o que já se começou, ou o mais impaciente. */
  private get vez(): Freguesia | null {
    if (this.mao) return this.mao;
    const l = this.fila.aqui.filter((c) => c.chegou);
    return l.find((c) => c.fase !== 'espera' && c.paciencia > 0.3) && !l.some((c) => c.fase === 'espera' && c.paciencia < 0.35) ? l.find((c) => c.fase !== 'espera')! : (l.sort((a, b) => a.paciencia - b.paciencia)[0] ?? null);
  }

  tarefa(): Tarefa {
    const c = this.vez;
    if (!c) return { texto: this.fila.aqui.length ? 'Vem um veículo chegando: espere na bomba' : 'Espere o próximo veículo', icone: 'olhar', alvo: { pos: this.canto, alto: 2 } };
    const p = this.e.aula ? {} : { barra: Math.max(0, c.paciencia), urgente: c.paciencia < 0.3 };
    const b = c.v.boca();
    if (this.mao === c) return { texto: `Ponha a ${NOME[c.quer]} no tanque · ${c.cheio ? 'completar' : brl(c.alvo)}`.replace('a álcool', 'o álcool').replace('a diesel', 'o diesel'), icone: 'bomba', ...p, alvo: { pos: b.pe, alto: 1.8 } };
    if (c.fase === 'espera') return { texto: `Atenda ${c.nome} na janela`, icone: 'falar', ...p, alvo: { pos: c.v.janela(), alto: 2.1 } };
    if (c.fase === 'pediu') return { texto: `Pegue o bico: ${c.cheio ? 'completar' : brl(c.alvo)}${this.e.nivel < 4 ? ` de ${NOME[c.quer]}` : ''}`, icone: 'bomba', ...p, alvo: { pos: this.naBomba(c), alto: 2.3 } };
    if (c.vidro) return { texto: 'Limpe o vidro (vale gorjeta)', icone: 'limpar', ...p, alvo: { pos: c.v.aoLado(c.v.meia[1] * 0.55, c.v.meia[0] + 0.55), alto: 2 } };
    if (c.pneu) return { texto: 'Calibre os pneus (vale gorjeta)', icone: 'rodas', ...p, alvo: { pos: c.v.aoLado(-c.v.meia[1] * 0.62, c.v.meia[0] + 0.5), alto: 1.6 } };
    return { texto: `Receba ${brl(c.alvo)} de ${c.nome}`, icone: 'dinheiro', ...p, alvo: { pos: c.v.janela(), alto: 2.1 } };
  }

  passos(): Passo[] {
    const { e } = this;
    const c = () => this.fila.todos[0] ?? null;
    const f = (...l: Fase[]) => !!c() && l.includes(c()!.fase);
    return [
      { titulo: 'Olhe para a rua', texto: 'Lá vem um veículo! Fique fora do caminho dele, perto da bomba.', feito: () => !!c()?.chegou },
      { titulo: 'Atenda na janela', texto: `Vá até a janela de quem dirige, embaixo da seta amarela, e ${e.tecla}. Ele vai dizer o combustível e o valor.`, feito: () => !!c() && !f('vem', 'espera') },
      { titulo: 'Pegue o bico certo', texto: () => `Na bomba, ${e.tecla} e escolha o que ele pediu: ${NOME[c()?.quer ?? 'gasolina']}. Vermelho é gasolina, verde é álcool e amarelo é diesel. Trocar estraga o motor!`, feito: () => f('bico', 'paga', 'pagando') },
      { titulo: 'Ponha no tanque', texto: () => (this.enchendo ? `Segure para abastecer e solte em ${brl(c()?.alvo ?? 0)}. O que passar sai do seu bolso. Depois toque em Tirar o bico.` : `Leve o bico até a boca do tanque e ${e.tecla}.`), feito: () => f('paga', 'pagando') },
      { titulo: 'Limpe o vidro', texto: `Quem limpa o vidro ganha gorjeta. Vá para a frente do carro e ${e.tecla}. Passe o pano até ficar tudo claro.`, feito: () => !c()?.vidro || !this.fila.aqui.length },
      { titulo: 'Receba e dê o troco', texto: () => (e.troco.aberta ? 'O troco certo aparece em verde. Toque nas notas e moedas até "Na sua mão" ficar igual, e então em Dar o troco.' : `Volte para a janela e ${e.tecla} para receber.`), feito: () => !this.fila.aqui.length || !!e.turno?.feitas },
    ];
  }

  update(dt: number): void {
    const { e } = this;
    this.fila.update(dt, (c) => (c.fase === 'espera' ? 1 : c.fase === 'pagando' || this.enchendo ? 0.15 : 0.55));
    const { mangueira: m, mao: c } = this;
    if (!m || !c) return;
    const { look, facing } = e.ctx.player;
    const { data } = e.m.city;
    const l = lugarDoBico(this.p, c.bico, data.heightAt(...noPosto(this.p, 0, this.p.ilhas[c.bico.ilha])) + ILHA.alto);
    if (this.enchendo) {
      const b = c.v.boca();
      m.bico.position.copy(b.pos);
      m.bico.quaternion.copy(giroDoBico(b.fora, EIXO));
    } else {
      // na mão direita, apontado para a frente
      const f = new THREE.Vector3(Math.sin(facing), 0, Math.cos(facing));
      look.armR.rotation.set(-0.75, 0, 0);
      look.elbowR.rotation.x = -0.5;
      look.group.updateMatrixWorld(true);
      m.bico.quaternion.copy(giroDoBico(f.clone().negate().setY(0.25), EIXO));
      m.bico.position.copy(look.palma('direita')).add(new THREE.Vector3(0, 0, -0.2).applyQuaternion(m.bico.quaternion));
    }
    m.estica(l.saida, l.fora, [], (x, z) => data.heightAt(x, z) + 0.05);
    // a mangueira não estica para sempre
    const g = e.ctx.player.position;
    if (!this.enchendo && Math.hypot(g.x - l.saida.x, g.z - l.saida.z) > 6.5) {
      this.guarda();
      c.fase = 'pediu';
      e.ctx.hud.toast('A mangueira não chega até aí: o bico voltou para a bomba.', 4);
    }
  }

  larga(): void {
    this.guarda();
    this.fila.larga();
  }
}
