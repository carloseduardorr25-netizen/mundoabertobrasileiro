import type { NomeFeito } from '../../vehicles/oficina';
import * as THREE from 'three';
import type { Input } from '../../core/Input';
import { inteiro, num, type Dados } from '../../core/Salvo';
import { faltaParaFechar, quaseFechando } from '../../economy/Schedule';
import { brl } from '../../economy/Wallet';
import type { Interactable } from '../../interaction/Interaction';
import { CharacterModel, ROUPAS, type Outfit } from '../../player/CharacterModel';
import { relogio, TelaDaCarga, TelaDaRota } from '../../ui/Entregas';
import type { Opcao } from '../../ui/Escolha';
import type { Icone } from '../../ui/icones';
import { TelaDaNota, TelaDoCaixa } from '../../ui/Mercado';
import type { Minimap } from '../../ui/Minimap';
import type { BigMap } from '../../ui/BigMap';
import { CartaoDaLicao, PainelDoTurno, Placar } from '../../ui/Trabalho';
import type { Garage, Vehicle } from '../../vehicles/Vehicle';
import type { City } from '../../world/city/City';
import { casasComPorta, frenteDaCasa } from '../../world/city/portas';
import { freguesLook } from '../../world/comercio/gente';
import { ocupado, sorteia } from '../../world/comercio/util';
import { metros, type Guia } from '../../world/servicos/Bicos';
import type { Servico } from '../../world/servicos/dados';
import type { CtxServico, Planta } from '../../world/servicos/Planta';
import { Licao, type Passo } from '../Licao';
import { pagamento } from '../mercado/Caixa';
import { estrelas } from '../mercado/dados';
import { dataMais } from '../mercado/Entrega';
import { Seta } from '../Seta';
import type { Volume } from './Carga';
import { CORES, FIRMAS, LINHAS, TURNO, TURNO_CURTO, VIZINHOS, nivelDe, sorteiaCarga, type DefDaLinha, type Firma, type Linha, type Nivel } from './dados';
import { bauDaPizza, RECUSA, sorteiaVasilhames, volumeNaMao } from './objetos';
import { ordens, Rotas, type Caminho, type P2 } from './Rota';
import { Trilha } from './Trilha';

/** Até onde do veículo dá para levar as coisas a pé (m). */
const PERTO = 36;

interface Pedido {
  /** Onde se fica para entregar, onde a pessoa aparece e para onde ela olha. */
  porta: THREE.Vector3;
  gente: THREE.Vector3;
  olha: number;
  /** O ponto da rua onde se para. */
  rua: P2;
  nome: string;
  jeito: (typeof VIZINHOS)[number][1];
  endereco: string;
  oque: string;
  prazo: number;
  urgente: boolean;
  volumes: Volume[];
  /** Quantos volumes estão na frente deste pedido na carga. */
  preso: number;
  /** Como a carga dele está (1 inteira). */
  cond: number;
  /** Defeito de um botijão ou garrafão que passou na conferência. */
  defeito: string;
  total: number;
  recebe: number;
  entregues: number;
  fase: 'indo' | 'chamou' | 'aberta' | 'troco' | 'vazio' | 'fim';
  toques: number;
  espera: number;
  erros: number;
  chegou: number;
}

/** Uma saída da firma: os pedidos na ordem escolhida. */
interface Saida {
  pedidos: Pedido[];
  i: number;
  /** Segundos desde que saiu. */
  t: number;
  firmeza: number;
}

interface Turno {
  f: Firma;
  def: DefDaLinha;
  s: Servico;
  v: Vehicle;
  nivel: number;
  passou: number;
  dura: number;
  treino: boolean;
  saida: Saida | null;
  saidas: number;
  notas: number[];
  feitas: number;
  perdidas: number;
  gorjetas: number;
  faltou: number;
  acertos: number;
  rotas: number;
  antes: { dano: number; risco: number };
  avisos: Set<string>;
}

/** De onde o veículo da firma veio, para voltar ao lugar no fim. */
interface Casa {
  id: string;
  x: number;
  y: number;
  z: number;
  rumo: number;
  litros: number;
  dano: number;
  risco: number;
}

interface Carreira {
  contratado: boolean;
  xp: number;
  ultimo: number;
  turnos: number;
  aula: boolean;
  melhor: number;
}
const nova = (): Carreira => ({ contratado: false, xp: 0, ultimo: -1, turnos: 0, aula: false, melhor: 0 });
const TODAS = Object.keys(LINHAS) as Linha[];

interface Tarefa {
  texto: string;
  icone: Icone;
  urgente?: boolean;
  barra?: number;
  alvo?: { pos: THREE.Vector3; alto?: number; raio?: number };
}

export interface MundoDasEntregas {
  city: City;
  garage: Garage;
  guia: Guia;
  minimap: Minimap;
  bigMap: BigMap;
  lista: Servico[];
  dentro: () => Planta | null;
  /** Já está em outro trabalho? */
  outro: () => string;
}

/**
 * Os empregos de entregador (pizza, gás, água e frete): montar a rota, arrumar a carga, dirigir sem
 * estragar nada, tocar a campainha, receber e voltar para buscar mais, com aula, turno e carreira.
 */
export class EmpregoEntregas {
  readonly carreiras: Record<Linha, Carreira> = { pizza: nova(), gas: nova(), agua: nova(), frete: nova() };
  turno: Turno | null = null;
  licao: Licao | null = null;
  readonly rota = new TelaDaRota();
  readonly carga = new TelaDaCarga();
  readonly nota = new TelaDaNota();
  readonly placar = new Placar();
  readonly troco: TelaDoCaixa;
  readonly rotas: Rotas;
  readonly trilha: Trilha;
  /** O que está nos braços: um volume do pedido ou o vasilhame vazio. */
  mao: 'cheio' | 'vazio' | null = null;
  private cartao: CartaoDaLicao;
  private painel = new PainelDoTurno();
  private seta = new Seta();
  private levando = new THREE.Group();
  private bau: THREE.Group | null = null;
  private roupa: Outfit | null = null;
  private casa: Casa | null = null;
  private devolver = false;
  private despachante: CharacterModel | null = null;
  private postoDele = new THREE.Vector3();
  private freguesia: CharacterModel | null = null;
  private despede = 0;
  private itens: Record<'despacho' | 'traseira' | 'porta', Interactable>;
  private fazendo: { t: number; de: number; texto: string; onde: THREE.Vector3; fim: () => void } | null = null;
  private pernas = new Map<string, Caminho | null>();
  private vel = { v: 0, rumo: 0, susto: 0, soma: 0 };
  private relogio = 0;
  private alvoT = 0;
  private prendeu = false;
  private t = 0;
  private xpAntes = 0;

  constructor(
    private ctx: CtxServico,
    private m: MundoDasEntregas,
    private o: { touch: boolean; input: Input; canvas: HTMLElement; extra: () => number },
  ) {
    this.cartao = new CartaoDaLicao(o.touch, () => this.licao?.pula());
    this.troco = new TelaDoCaixa({ toca: () => undefined, fruta: () => undefined, troco: (v) => this.daTroco(v), sai: () => undefined }, o.touch, true);
    this.rotas = new Rotas(m.city.data, m.city.rede);
    this.trilha = new Trilha(m.city.data, this.rotas, m);
    ctx.b.scene.add(this.trilha.malha);
    this.levando.name = 'na mão';
    this.seta.grupo.userData.dentro = true;
    const longe = () => new THREE.Vector3(0, -1e4, 0);
    const livre = () => !!this.turno && !ocupado() && !this.escolhendo && !this.fazendo && !ctx.player.anchor;
    this.itens = {
      despacho: { name: 'Expedição', pos: longe(), radius: 2, actions: () => (livre() ? this.noDespacho() : []) },
      traseira: { name: 'Carga', pos: longe(), radius: 1.5, actions: () => (livre() ? this.naTraseira() : []) },
      porta: { name: 'Entrega', pos: longe(), radius: 2, actions: () => (livre() ? this.naPorta() : []) },
    };
  }

  // ------------------------------------------------------------------ jogo salvo

  guarda(): Dados {
    return { ...Object.fromEntries(TODAS.map((l) => [l, { ...this.carreiras[l] }])), roupa: this.roupa?.name ?? '', casa: this.casa ? { ...this.casa } : null } as unknown as Dados;
  }
  volta(d: Dados): void {
    this.larga();
    this.devolve();
    for (const l of TODAS) {
      const q = (d[l] ?? {}) as Dados;
      const c = this.carreiras[l];
      c.contratado = q.contratado === true;
      c.xp = inteiro(q.xp, 0, 0, 99999);
      c.ultimo = inteiro(q.ultimo, -1, -1);
      c.turnos = inteiro(q.turnos, 0, 0);
      c.aula = q.aula === true;
      c.melhor = inteiro(q.melhor, 0, 0, 3);
    }
    // (salvou no meio do turno: volta com a roupa dele, e o veículo da firma para o lugar)
    const r = ROUPAS.find((q) => q.name === d.roupa);
    if (r) this.ctx.player.look.setOutfit(r);
    const c = d.casa as unknown as Casa | null | undefined;
    const v = c && this.m.garage.list.find((q) => q.id === c.id);
    this.casa = c && v && [c.x, c.y, c.z, c.rumo].every(Number.isFinite) ? { id: c.id, x: c.x, y: c.y, z: c.z, rumo: c.rumo, litros: num(c.litros, v.litros, 0, v.tanque?.litros ?? 0), dano: num(c.dano, 0, 0, 1), risco: num(c.risco, 0, 0, 1) } : null;
    this.devolver = !!this.casa;
  }

  // ------------------------------------------------------------------ para o resto do jogo

  /** Está com uma tela do trabalho aberta (o mouse fica solto e o personagem parado)? */
  get escolhendo(): boolean {
    return this.rota.aberta || this.carga.aberta || this.nota.aberta || this.placar.aberto || this.troco.aberta;
  }
  get trabalhando(): boolean {
    return !!this.turno;
  }
  tem(s: Servico): boolean {
    return FIRMAS.some((f) => f.s === s.id);
  }

  /** O que o dono oferece na conversa. */
  opcoes(s: Servico): Opcao[] {
    if (this.turno) return this.turno.s === s ? [{ nome: 'O que eu faço agora?', detalhe: this.licao?.passo?.titulo ?? this.tarefa().texto, cor: '#ffc72e', botao: 'Perguntar', faz: () => this.diz(`${this.licao?.passo?.titulo ?? this.tarefa().texto}!`) }] : [];
    return FIRMAS.filter((f) => f.s === s.id).flatMap((f): Opcao[] => {
      const def = LINHAS[f.linha];
      const c = this.carreiras[f.linha];
      const n = nivelDe(f.linha, c.xp);
      if (f.nivel && n < f.nivel) return [{ nome: def.emprego, detalhe: `Só com experiência: chegue a ${def.niveis[f.nivel - 1].nome} fazendo frete nas lojas de construção`, cor: '#8a8f96', botao: 'Entendi', faz: () => undefined }];
      if (!c.contratado) return [{ nome: `${def.emprego} (vaga aberta)`, detalhe: `Diária de ${brl(def.niveis[0].diaria)} + ${brl(def.porEntrega)} por entrega, com ${f.chama} da firma`, cor: '#ffc72e', botao: 'Quero', faz: () => this.pede(f, s) }];
      const nao = this.porque(f, s);
      const nivel = def.niveis[n - 1];
      const prox = def.niveis[n];
      return [
        { nome: `${def.emprego}: começar o turno`, detalhe: nao || `${nivel.nome} · diária de ${brl(nivel.diaria)} + ${brl(def.porEntrega)} por entrega`, cor: nao ? '#8a8f96' : '#ffc72e', botao: nao ? 'Entendi' : 'Começar', faz: () => (nao ? this.ctx.hud.toast(`${s.dono}: "${nao}"`, 5) : this.comeca(f, s, !c.aula)) },
        { nome: `Ver a aula de ${def.emprego.toLowerCase()} de novo`, detalhe: nao ? 'Um treino, sem valer dinheiro' : 'Passo a passo, e depois o turno segue valendo', cor: '#3aa6a0', botao: 'Treinar', faz: () => (this.semVez() ? this.ctx.hud.toast(`${s.dono}: "${this.semVez()}"`, 5) : this.comeca(f, s, true, !!nao)) },
        ...(prox ? [{ nome: `${nivel.nome} (nível ${n} de ${def.niveis.length})`, detalhe: `Faltam ${prox.xp - c.xp} pontos para ${prox.nome}`, cor: '#8a5a8a', botao: 'Entendi', faz: () => undefined }] : []),
      ];
    });
  }

  /** O quadro de vagas ao lado da porta, dentro da firma. */
  quadro(p: Planta): void {
    if (!this.tem(p.s)) return;
    const x = p.o.porta[0] / 2 + 0.95;
    const nomes = FIRMAS.filter((f) => f.s === p.s.id).map((f) => LINHAS[f.linha].emprego.toUpperCase());
    p.placa(['PRECISA-SE', ...nomes], 1.3, 0.24 + nomes.length * 0.22, x, 1.7, -0.02, Math.PI, '#f2c12e', '#1d1d1f');
    p.ponto('Quadro de vagas', x, 1.4, -0.4, 1.3, () => (ocupado() || this.escolhendo ? [] : [{ label: 'Ver o trabalho de entregas', run: () => this.ctx.escolha.open('Trabalho de entregas', `${p.s.dono}: "Aqui quem trabalha direito cresce."`, this.opcoes(p.s)) }]));
  }

  // ------------------------------------------------------------------ contratar e começar

  private semVez(): string {
    return this.turno ? 'Tu já tá no meio de um turno!' : this.m.outro();
  }

  /** Por que não dá para começar agora (vazio: dá). */
  private porque(f: Firma, s: Servico): string {
    const nunca = this.ctx.crime?.expulsou(s.id);
    if (nunca) return nunca;
    if (this.carreiras[f.linha].ultimo === this.ctx.clock.day) return 'Por hoje tu já trabalhou. Descansa e volta amanhã!';
    return this.semVez() || (this.duracao(s) < TURNO_CURTO ? quaseFechando(s.horario!, this.ctx.clock) : '');
  }

  /** Quantos minutos do jogo cabem até fechar (no máximo um turno inteiro). */
  private duracao(s: Servico): number {
    const { clock } = this.ctx;
    if (!s.horario) return TURNO;
    return Math.min(TURNO, Math.round(faltaParaFechar(s.horario, clock) * 60) - 15);
  }

  private pede(f: Firma, s: Servico): void {
    const naoDa = this.ctx.crime?.semEmprego(s);
    if (naoDa) return this.ctx.hud.toast(`${s.dono}: ${naoDa}`, 6);
    const def = LINHAS[f.linha];
    this.abreMouse();
    this.placar.abre(
      {
        titulo: def.titulo,
        estrelas: null,
        fala: `${s.dono}: "18 anos feitos e carteira na mão? Então ${f.chama} é tua no horário do serviço!"`,
        linhas: [['Turno', 'Até 4 horas do jogo, uma vez por dia'], this.o.extra() ? [`Com o diploma já entra como ${def.niveis[1].nome}`, brl(def.niveis[1].diaria)] : ['Diária de novato', brl(def.niveis[0].diaria)], ['Por entrega feita', `+ ${brl(def.porEntrega)}`], ['Gorjeta', 'Para quem chega no prazo com tudo inteiro'], ['O que se faz', f.linha === 'gas' || f.linha === 'agua' ? 'Conferir a carga, montar a rota e entregar' : 'Montar a rota, arrumar a carga e entregar']],
        botao: 'Aceitar o emprego',
      },
      () => {
        const c = this.carreiras[f.linha];
        c.contratado = true;
        if (this.o.extra()) c.xp = Math.max(c.xp, def.niveis[1].xp);
        this.fechaMouse();
        const nao = this.porque(f, s);
        if (nao) this.ctx.hud.toast(`${s.dono}: "Contratado! ${nao}"`, 7);
        else this.comeca(f, s, true);
      },
    );
  }

  comeca(f: Firma, s: Servico, aula: boolean, treino = false): void {
    if (this.turno) return;
    const { ctx, m } = this;
    if (this.casa && this.casa.id !== f.veiculo) this.devolve();
    const v = m.garage.list.find((q) => q.id === f.veiculo) ?? this.traz(f.veiculo);
    const porta = s.portas[0];
    if (!v || !porta) return;
    const def = LINHAS[f.linha];
    const c = this.carreiras[f.linha];
    // o veículo vem para a frente da firma, de tanque cheio e revisado; no fim ele volta para onde estava
    const p = v.position;
    if (!this.casa || this.casa.id !== v.id) {
      if (this.casa) this.devolve();
      this.casa = { id: v.id, x: p.x, y: p.y, z: p.z, rumo: v.heading, litros: v.litros, dano: v.dano, risco: v.risco };
    }
    this.devolver = false;
    if (v.tanque) v.litros = v.tanque.litros;
    v.dano = 0;
    this.estaciona(v, porta);
    if (f.linha === 'pizza') {
      this.bau = bauDaPizza(s.nome);
      this.bau.position.set(0, 0.8, -0.62);
      v.group.add(this.bau);
    }
    this.turno = {
      f, def, s, v, nivel: nivelDe(f.linha, c.xp), passou: 0, dura: treino ? TURNO : Math.max(TURNO_CURTO, this.duracao(s)), treino, saida: null, saidas: 0, notas: [], feitas: 0, perdidas: 0,
      gorjetas: 0, faltou: 0, acertos: 0, rotas: 0, antes: { dano: 0, risco: v.risco }, avisos: new Set(),
    };
    this.pernas.clear();
    this.relogio = ctx.clock.minutes;
    this.roupa = ctx.player.look.outfit;
    ctx.player.look.setOutfit(def.roupa);
    // quem despacha os pedidos fica na calçada, ao lado da porta
    const n = new THREE.Vector3(Math.cos(porta.ang), 0, Math.sin(porta.ang));
    const lado = new THREE.Vector3(-n.z, 0, n.x);
    this.postoDele.set(porta.x, porta.y, porta.z).addScaledVector(n, 0.95).addScaledVector(lado, porta.largura / 2 + 0.75);
    const look = freguesLook({ nome: `${f.despacha} ${s.id}`, jeito: f.jeito });
    look.outfit = { ...def.roupa, cap: null };
    this.despachante = new CharacterModel(look);
    this.despachante.group.position.copy(this.postoDele);
    this.despachante.group.rotation.y = Math.atan2(n.x, n.z);
    ctx.b.scene.add(this.despachante.group, this.seta.grupo);
    this.itens.despacho.pos.copy(this.postoDele).addScaledVector(n, 0.4).setY(porta.y + 1.2);
    this.itens.despacho.name = f.despacha;
    for (const i of Object.values(this.itens)) ctx.ix.add(i);
    ctx.audio.oneShot('click', ctx.player.position);
    if (aula) this.ensina();
    else this.diz(this.novidade(f.linha) || sorteia(['Os pedidos já tão saindo. Fala comigo aqui na calçada!', 'Hoje tem serviço! Vem pegar a primeira leva.', 'Bora que o povo tá esperando!']), 6);
  }

  /** O veículo da firma só fica na rua durante o turno. */
  private traz(id: NomeFeito): Vehicle | null {
    const v = this.m.garage.daFirma?.(id);
    if (!v) return null;
    v.avulso = true;
    v.tranca = () => (this.turno?.v === v ? null : [{ label: 'É da firma', run: () => this.ctx.hud.toast('O turno acabou: este veículo é da firma.') }]);
    return this.m.garage.add(v);
  }

  /** Conta uma vez só o que muda ao subir de cargo. */
  private novidade(l: Linha): string {
    const c = this.carreiras[l];
    const n = nivelDe(l, c.xp);
    const q = LINHAS[l].niveis[n - 1];
    return c.turnos && n > 1 && this.xpAntes < q.xp && this.xpAntes > 0 ? `Agora tu é ${q.nome}! ${q.novidade}` : '';
  }

  /** Para o veículo na beira da rua mais perto da porta, no sentido da mão. */
  private estaciona(v: Vehicle, porta: P2): void {
    const { rede, data } = this.m.city;
    const r = this.rotas.perto(porta.x, porta.z);
    const t = rede.trechos[r.t];
    const l = { x: 0, z: 0, hx: 0, hz: 0 };
    const outros = this.m.garage.list.filter((q) => q !== v).map((q) => q.position);
    const fora = Math.max(0.4, t.via.pista / 2 - v.spec.half[0] - 0.25);
    let melhor: [THREE.Vector3, number] | null = null;
    for (const e of [0, 5, -5, 10, -10, 15, -15, 21, -21, 28, -28]) {
      const d = r.d + e;
      if (d < 4 || d > t.comp - 4) continue;
      rede.em(t.id * 2 + 1, d, 0, l);
      const s = (porta.x - l.x) * -l.hz + (porta.z - l.z) * l.hx > 0 ? 1 : -1;
      const [x, z] = [l.x - l.hz * fora * s, l.z + l.hx * fora * s];
      const rumo = Math.atan2(l.hx * s, l.hz * s);
      const lugar = new THREE.Vector3(x, data.heightAt(x, z) + 0.06, z);
      melhor ??= [lugar, rumo];
      if (outros.some((q) => Math.hypot(q.x - x, q.z - z) < v.spec.half[2] + 3)) continue;
      v.place(lugar, rumo);
      if (!v.batendo) return;
    }
    if (!melhor) {
      const [x, z] = [r.x, r.z];
      melhor = [new THREE.Vector3(x, data.heightAt(x, z) + 0.06, z), 0];
    }
    v.place(...melhor);
  }

  private diz(t: string, s = 5): void {
    const q = this.turno;
    this.ctx.hud.toast(`${q?.f.despacha ?? 'Chefe'}: "${t}"`, s);
  }
  private get tecla(): string {
    return this.o.touch ? 'toque no botão' : 'aperte E';
  }

  // ------------------------------------------------------------------ a aula

  private ensina(): void {
    const t = this.turno!;
    const { def, f } = t;
    const gas = def.volta !== undefined;
    let certeza = 0;
    const p = () => t.saida?.pedidos[0] ?? null;
    const veic = f.chama.replace(/^[ao] /, '');
    const art = f.chama[0];
    const passos: Passo[] = [
      { titulo: 'Fale com quem despacha', texto: () => (this.m.dentro() ? `Saia para a calçada. ${f.despacha} fica do lado de fora, ao lado da porta, com os pedidos.` : `${f.despacha} está ao lado da porta, embaixo da seta amarela. Chegue perto e ${this.tecla} para pegar os pedidos.`), feito: () => this.rota.aberta || !!t.saida },
      { titulo: 'Monte a rota', texto: 'Escolha a ordem das paradas no mapa.', feito: () => !this.rota.aberta && !!t.saida && (this.carga.aberta || this.nota.aberta || t.saida.t >= 0) },
      { titulo: gas ? 'Confira a carga' : 'Arrume a carga', texto: gas ? 'Deixe de lado o que estiver com defeito.' : 'O pesado embaixo, o frágil em cima.', feito: () => !this.carga.aberta && !this.nota.aberta && (t.saida?.t ?? -1) >= 0 },
      { titulo: `Suba n${art} ${veic}`, texto: `${art === 'a' ? 'Ela' : 'Ele'} está na beira da rua, com a carga pronta. Chegue do lado e ${this.tecla}.`, feito: () => this.m.garage.driving === t.v || !!this.mao },
      { titulo: 'Siga as setas no chão', texto: 'O caminho está pintado de amarelo na rua e também no mapinha. Vá com calma: curva fechada, freada forte e batida estragam a carga.', feito: () => !!this.mao || this.naVaga() },
      { titulo: 'Pare aqui e desça', texto: () => (this.m.garage.driving === t.v ? `Encoste na beira da rua e ${this.o.touch ? 'toque no botão de descer' : 'aperte E para descer'}.` : `Vá até a traseira d${art} ${veic} e ${this.tecla} para pegar ${def.oque}.`), feito: () => !!this.mao },
      { titulo: 'Toque a campainha', texto: `Leve até a porta com a seta amarela e ${this.tecla}. Se ninguém atender, toque de novo.`, feito: () => !!p() && p()!.fase !== 'indo' && p()!.fase !== 'chamou' },
      {
        titulo: t.def.preco[1] ? 'Receba o dinheiro' : 'Descarregue tudo',
        texto: () => (p()?.fase === 'troco' ? 'O troco certo aparece em verde. Toque nas notas e moedas até "Na sua mão" ficar igual, e então em Dar o troco.' : p()?.fase === 'vazio' ? `Leve ${def.volta} de volta e guarde na traseira d${art} ${veic}.` : this.mao ? 'Leve até a porta e entregue.' : `Busque o resto na traseira d${art} ${veic}.`),
        feito: () => p()?.fase === 'fim' || (t.saida?.i ?? 1) > 0,
      },
      { titulo: 'Agora é com você!', texto: () => `${t.treino ? 'Treino terminado.' : 'O turno começa a valer.'} ${t.saida && t.saida.i < t.saida.pedidos.length ? 'Siga para a próxima parada:' : 'Volte para a firma e pegue mais pedidos:'} o painel no alto mostra o prazo e como está a carga.`, comeca: () => void (certeza = this.t), feito: () => this.t - certeza > 7 },
    ];
    this.licao = new Licao(passos, this.cartao, (pulou) => {
      this.licao = null;
      if (t.treino) return this.encerra('treino');
      this.carreiras[f.linha].aula = true;
      if (pulou) this.diz('Tá bom, já vi que tu sabe. Qualquer dúvida, fala comigo!');
    });
  }

  /** Já parou o veículo perto da parada? */
  private naVaga(): boolean {
    const t = this.turno;
    const p = this.pedido;
    if (!t || !p) return false;
    const v = t.v.position;
    return Math.hypot(v.x - p.rua.x, v.z - p.rua.z) < 16 || Math.hypot(v.x - p.porta.x, v.z - p.porta.z) < 14;
  }

  // ------------------------------------------------------------------ os pedidos

  /** O pedido da vez. */
  get pedido(): Pedido | null {
    const s = this.turno?.saida;
    return s ? (s.pedidos[s.i] ?? null) : null;
  }

  private perna(chave: string, a: P2, b: P2): Caminho | null {
    let c = this.pernas.get(chave);
    if (c === undefined) this.pernas.set(chave, (c = this.rotas.entre(this.rotas.perto(a.x, a.z), this.rotas.perto(b.x, b.z))));
    return c;
  }

  /** Sorteia onde entregar: casas (ou comércios) com rua de carro perto. */
  private lugares(t: Turno, n: number): Pick<Pedido, 'porta' | 'gente' | 'olha' | 'rua' | 'endereco' | 'nome'>[] {
    const { data } = this.m.city;
    const [r0, r1] = t.def.raio;
    const de = t.s.portas[0];
    const out: ReturnType<EmpregoEntregas['lugares']> = [];
    const poe = (x: number, y: number, z: number, ang: number, recuo: number, nome: string): boolean => {
      const rua = this.rotas.perto(x, z);
      if (rua.longe > 19 || out.some((q) => Math.hypot(q.porta.x - x, q.porta.z - z) < 55)) return false;
      const c = this.rotas.entre(this.rotas.perto(t.v.position.x, t.v.position.z), rua);
      if (!c || c.comp > r1 * 2.3 || c.comp < 60) return false;
      const via = this.rotas.rua(x, z);
      out.push({
        porta: new THREE.Vector3(x, y, z), gente: new THREE.Vector3(x - Math.cos(ang) * recuo, y, z - Math.sin(ang) * recuo), olha: Math.atan2(Math.cos(ang), Math.sin(ang)),
        rua: { x: rua.x, z: rua.z }, endereco: `${via}, ${10 + ((Math.abs(Math.round(x * 7 + z * 13)) % 97) + 1) * 4}`, nome,
      });
      return true;
    };
    if (t.f.comercio) {
      const lojas = this.m.lista.filter((q) => q.portas.length && q !== t.s && ['material', 'deposito', 'supermercado', 'oficina', 'bodega', 'fabrica', 'variedades', 'bar'].includes(q.tipo));
      lojas.sort((a, b) => Math.hypot(a.x - de.x, a.z - de.z) - Math.hypot(b.x - de.x, b.z - de.z));
      for (const alcance of [14, 40]) {
        for (const q of lojas.slice(0, alcance).sort(() => Math.random() - 0.5)) {
          if (out.length >= n) break;
          const p = q.portas[0];
          poe(p.x + Math.cos(p.ang) * 1.2, p.y, p.z + Math.sin(p.ang) * 1.2, p.ang, 0.75, q.nome);
        }
      }
      return out;
    }
    for (const alarga of [1, 1.5, 2.2]) {
      const R = r1 * alarga;
      const casas = casasComPorta(data, de.x - R, de.z - R, de.x + R, de.z + R).filter((c) => {
        const d = Math.hypot(c.x - de.x, c.z - de.z);
        return d > r0 && d < R && c.largura < 14 && ['casa', 'garagem', 'portao'].includes(c.fachada);
      });
      for (let q = 0; q < 90 && out.length < n && casas.length; q++) {
        const c = casas.splice(Math.floor(Math.random() * casas.length), 1)[0];
        const f = frenteDaCasa(data, c);
        if (f && Math.abs(f.y - data.heightAt(f.x, f.z)) < 1.2) poe(f.x, f.y, f.z, c.ang, 0.4, '');
      }
      if (out.length >= n) break;
    }
    return out;
  }

  /** Pega uma leva de pedidos: primeiro a rota, depois a carga. */
  novaSaida(): void {
    const t = this.turno;
    if (!t || t.saida || this.escolhendo) return;
    const { def } = t;
    const nivel: Nivel = def.niveis[t.nivel - 1];
    const n = this.licao ? Math.min(2, nivel.pedidos) : nivel.pedidos;
    const lugares = this.lugares(t, n);
    if (!lugares.length) return this.diz('Agora não tem pedido. Espera um pouquinho.');
    t.saidas++;
    this.pernas.clear();
    const { volumes } = def.linha === 'pizza' || def.linha === 'frete' ? sorteiaCarga(t.f, t.nivel, lugares.length) : { volumes: [] };
    const gente = [...VIZINHOS].sort(() => Math.random() - 0.5);
    const base = { x: t.v.position.x, z: t.v.position.z };
    const pedidos = lugares.map((l, k): Pedido => {
      const [nome, jeito] = gente[k];
      const vs = volumes.filter((q) => q.parada === k);
      const [a, b] = def.preco;
      const total = b ? Math.round((a + Math.random() * (b - a)) / 50) * 50 : 0;
      const nomes = [...new Set(vs.map((q) => q.nome.toLowerCase()))].map((q) => (vs.filter((w) => w.nome.toLowerCase() === q).length > 1 ? `${vs.filter((w) => w.nome.toLowerCase() === q).length} ${q}` : q));
      return {
        ...l, nome: l.nome || nome, jeito, oque: nomes.length ? nomes.join(' + ') : def.linha === 'gas' ? '1 botijão' : '1 garrafão', prazo: 0, urgente: false, volumes: vs, preso: 0, cond: 1, defeito: '',
        // (na aula sempre tem troco; depois, metade já paga certinho)
        total, recebe: total && (this.licao || Math.random() < 0.55) ? pagamento(total) : total, entregues: 0, fase: 'indo', toques: 0, espera: 0, erros: 0, chegou: 0,
      };
    });
    const perna = (a: number, b: number) => this.perna(`${a}>${b}`, a < 0 ? base : pedidos[a].rua, pedidos[b].rua);
    const chega = (o: number[]) => {
      let c = 0;
      return o.map((k, i) => (c += perna(i ? o[i - 1] : -1, k)?.comp ?? 3000) / def.ritmo + i * def.porta);
    };
    const comp = (o: number[]) => o.reduce((s, k, i) => s + (perna(i ? o[i - 1] : -1, k)?.comp ?? 3000), 0);
    const todas = ordens(n > pedidos.length ? pedidos.length : n).sort((a, b) => comp(a) - comp(b));
    const cinco = (s: number) => Math.ceil(s / 5) * 5;
    chega(todas[0]).forEach((s, i) => (pedidos[todas[0][i]].prazo = cinco(s * nivel.folga + 25)));
    // um pedido com pressa muda a melhor ordem (e sempre existe uma ordem que atende todo mundo)
    if (!this.licao && t.nivel >= 2 && pedidos.length > 1 && Math.random() < 0.45) {
      const u = todas[0][todas[0].length - 1];
      const antes = pedidos[u].prazo;
      pedidos[u].prazo = cinco(((perna(-1, u)?.comp ?? 0) / def.ritmo) * nivel.folga + 25);
      const cabe = todas.some((o) => chega(o).every((s, i) => s * 1.12 < pedidos[o[i]].prazo));
      if (cabe && pedidos[u].prazo < antes) pedidos[u].urgente = true;
      else pedidos[u].prazo = antes;
    }
    const daTempo = todas.filter((o) => chega(o).every((s, i) => s < pedidos[o[i]].prazo));
    const melhor = comp((daTempo.length ? daTempo : todas)[0]);
    this.abreMouse();
    this.rota.abre({
      paradas: pedidos.map((p) => ({ x: p.rua.x, z: p.rua.z, nome: p.nome, rua: p.endereco, oque: p.oque, prazo: p.prazo, urgente: p.urgente })),
      base, perna, ritmo: def.ritmo, porta: def.porta,
      mapa: { base: this.m.minimap.base, ox: this.m.city.data.ox, oz: this.m.city.data.oz },
      dica: this.licao || t.saidas === 1 ? `${this.o.touch ? 'Toque' : 'Clique'} nas paradas na ordem de entregar. O quadrado amarelo com F é a firma. Quanto mais curto o caminho, melhor.` : pedidos.some((p) => p.urgente) ? 'Tem pedido URGENTE! Olhe o prazo dele antes de escolher a ordem.' : 'Escolha a ordem das paradas.',
      fim: (o) => {
        const boa = comp(o) <= melhor * 1.04;
        if (boa && pedidos.length > 1) t.rotas++;
        this.vaiCarregar(o.map((k) => pedidos[k]), boa && pedidos.length > 1);
      },
    });
  }

  private vaiCarregar(pedidos: Pedido[], boa: boolean): void {
    const t = this.turno!;
    const { def, f } = t;
    pedidos.forEach((p, i) => (p.volumes = p.volumes.map((v) => ({ ...v, parada: i }))));
    // (t negativo: ainda não saiu, o prazo não corre)
    const s: Saida = (t.saida = { pedidos, i: 0, t: -1, firmeza: 0.85 });
    if (def.volta) {
      const gas = def.linha === 'gas';
      const ruins = this.licao ? 1 : t.nivel >= 4 ? 3 : 2;
      const hoje = this.ctx.clock.date();
      const lista = sorteiaVasilhames(gas, pedidos.length + (this.licao ? 0 : 1), ruins, (d) => dataMais(hoje, d));
      const boas: string[] = [];
      this.nota.abre({
        titulo: gas ? 'CONFIRA OS BOTIJÕES' : 'CONFIRA OS GARRAFÕES', conta: gas ? 'Botijão' : 'Garrafão', hoje: dataMais(hoje, 0),
        explica: gas ? `Vão ${pedidos.length} na moto. Deixe de lado o que tem lacre rompido, casco enferrujado ou bolha na espuma (está vazando).` : `Vão ${pedidos.length} na moto. Deixe de lado o vencido, o de água esverdeada e o de tampa aberta.`,
        caixas: lista,
        botoes: ['Deixar', 'Carregar'],
        decide: (k, aceita) => {
          const q = lista[k];
          const certo = aceita === !q.defeito;
          this.ctx.audio.oneShot(certo ? 'bip' : 'erro', this.ctx.player.position);
          if (certo) t.acertos++;
          if (aceita) boas.push(q.defeito);
          return { certo, porque: certo ? (aceita ? 'Certo! Esse vai na moto.' : `Certo! ${q.defeito}`) : aceita ? `${q.defeito} Cuidado!` : 'Esse estava bom.' };
        },
        fim: () => {
          // os que passaram com defeito vão junto, e o freguês descobre
          const vai = [...boas].sort((a, b) => Number(!!b) - Number(!!a)).slice(0, pedidos.length);
          // (deixou de fora mais do que devia: completa com o que tiver, sem conferir)
          pedidos.forEach((p, i) => (p.defeito = vai[i] ?? (Math.random() < 0.4 ? sorteia(lista.filter((q) => q.defeito)).defeito : '')));
          s.firmeza = boas.some((q) => q) ? 0.7 : 0.9;
          this.saiu(boa);
        },
      });
      return;
    }
    const { grade } = sorteiaCarga(f, t.nivel, 0);
    const volumes = pedidos.flatMap((p) => p.volumes);
    this.carga.abre({
      titulo: def.linha === 'pizza' ? 'ARRUME O BAÚ' : 'ARRUME A CARGA', grade, volumes,
      dica: def.linha === 'pizza' ? 'Toque onde a coisa vai cair. Pesado embaixo, pizza sem peso em cima, e o pedido 1 por cima, que sai primeiro.' : 'Toque onde a coisa vai cair. Pesado embaixo, frágil por cima, e o que desce primeiro perto da porta.',
      fim: (r) => {
        s.firmeza = r.firmeza;
        let k = 0;
        for (const p of pedidos) for (let q = 0; q < p.volumes.length; q++) p.preso += r.enterrado[k++];
        this.saiu(boa);
      },
    });
  }

  /** Carga pronta: o prazo começa a correr. */
  private saiu(boa: boolean): void {
    const t = this.turno!;
    const s = t.saida!;
    s.t = 0;
    this.fechaMouse();
    this.ctx.audio.oneShot('door', t.v.position);
    this.proxima();
    const firme = s.firmeza > 0.8 ? 'A carga tá firme.' : s.firmeza > 0.55 ? 'A carga tá meio solta: vá com calma.' : 'Essa carga tá solta! Cuidado nas curvas.';
    if (!this.licao) this.ctx.hud.toast(`${boa ? 'Rota perfeita! ' : ''}${firme}`, 4);
  }

  /** Aponta o caminho para a parada da vez, ou de volta para a firma. */
  private proxima(): void {
    const t = this.turno!;
    const p = this.pedido;
    const v = t.v.position;
    const olha = t.v.forward();
    this.trilha.vai(v, p ? p.rua : t.s.portas[0], olha);
    const s = t.saida!;
    const marcas = s.pedidos.map((q, i) => ({ x: q.porta.x, z: q.porta.z, n: String(i + 1), cor: CORES[i % CORES.length], feita: i < s.i })).filter((q) => !q.feita);
    this.m.minimap.paradas = marcas;
    this.m.bigMap.paradas = marcas;
    this.itens.porta.pos.set(0, -1e4, 0);
    if (p) this.itens.porta.pos.copy(p.porta).setY(p.porta.y + 1.1);
    this.alvoT = 0;
  }

  // ------------------------------------------------------------------ o que dá para fazer em cada lugar

  private noDespacho(): { label: string; run: () => void }[] {
    const t = this.turno!;
    const s = t.saida;
    // (dá para largar no meio, se o veículo quebrou longe, por exemplo)
    const sai = this.licao ? [] : [{ label: 'Sair mais cedo', run: () => this.maisCedo() }];
    if (s && s.i < s.pedidos.length) return [{ label: 'O que eu faço agora?', run: () => this.diz(this.licao?.passo ? `${this.licao.passo.titulo}. Olha o cartão amarelo!` : `${this.tarefa().texto}.`) }, ...sai];
    const v = t.v.position;
    const longe = Math.hypot(v.x - this.postoDele.x, v.z - this.postoDele.z) > 45;
    if (longe) return [{ label: 'Prestar contas', run: () => this.diz(`Cadê ${t.f.chama}? Traz de volta aqui pra frente!`) }, ...sai];
    if (this.acabou(t)) return [{ label: 'Encerrar o turno', run: () => this.encerra('fim') }];
    const pega = { label: s ? 'Pegar mais pedidos' : 'Pegar os pedidos', run: () => ((t.saida = null), this.trilha.some(), this.novaSaida()) };
    return [pega, ...sai];
  }

  private acabou(t: Turno): boolean {
    return !this.licao && t.dura - t.passou < 45;
  }

  private maisCedo(): void {
    this.ctx.escolha.open('Sair mais cedo?', `${this.turno!.f.despacha}: "Já vai? A diária fica só pelo tempo trabalhado."`, [{ nome: 'Encerrar o turno agora', cor: '#d6322a', botao: 'Encerrar', faz: () => this.encerra('cedo') }]);
  }

  private naTraseira(): { label: string; run: () => void }[] {
    const t = this.turno!;
    const p = this.pedido;
    if (!p || t.saida!.t < 0) return [];
    if (this.mao === 'vazio') return [{ label: `Guardar ${t.def.volta}`, run: () => this.conclui(p) }];
    if (this.mao || p.fase === 'vazio' || p.fase === 'fim' || p.fase === 'troco') return [];
    const v = t.v.position;
    if (Math.hypot(v.x - p.porta.x, v.z - p.porta.z) > PERTO) return [];
    const q = p.volumes[p.entregues];
    const nome = t.def.linha === 'pizza' ? 'o pedido' : q ? q.nome.toLowerCase() : t.def.oque;
    return [{ label: `Pegar ${nome}`, run: () => this.pega(p) }];
  }

  private pega(p: Pedido): void {
    const t = this.turno!;
    const tampa = t.v.tampas.tampa;
    if (t.v.feito.ficha.abre?.length) tampa.alvo = 1;
    // o que ficou atrás de outros leva mais tempo para tirar
    const demora = 0.7 + Math.min(3, p.preso) * 2.2;
    this.faz(demora, p.preso ? 'Tirando o que está na frente' : 'Pegando', () => {
      p.preso = 0;
      this.mao = 'cheio';
      this.ergue();
    });
  }

  /** Mostra nos braços o que ele leva. */
  private ergue(): void {
    const t = this.turno!;
    const p = this.pedido;
    this.levando.clear();
    this.levando.removeFromParent();
    this.ctx.player.carregando = !!this.mao;
    if (!this.mao || !p) return;
    const q = p.volumes[p.entregues];
    const { linha } = t.def;
    const v = linha === 'gas' ? volumeNaMao('botijao') : linha === 'agua' ? volumeNaMao('garrafao') : volumeNaMao(q?.fig ?? 'caixa', linha === 'pizza' ? p.volumes.length : 1);
    v.position.set(0, linha === 'pizza' ? 1.12 : 1.08, 0.38);
    this.levando.add(v);
    this.ctx.player.look.group.add(this.levando);
    this.ctx.audio.oneShot('click', this.ctx.player.position);
  }

  private naPorta(): { label: string; run: () => void }[] {
    const p = this.pedido;
    if (!p || this.mao !== 'cheio') return [];
    if (p.fase === 'indo') return [{ label: p.toques ? 'Tocar de novo a campainha' : 'Tocar a campainha', run: () => this.toca(p) }];
    if (p.fase === 'aberta') return [{ label: 'Entregar', run: () => this.entrega(p) }];
    return [];
  }

  private toca(p: Pedido): void {
    p.toques++;
    p.fase = 'chamou';
    this.ctx.audio.oneShot('bell', p.porta);
    // às vezes ninguém ouve a primeira
    const surdo = p.toques === 1 && !this.licao && Math.random() < 0.25;
    p.espera = surdo ? -4.5 : 1.2 + Math.random() * 1.6;
    if (!surdo && Math.random() < 0.6) this.ctx.hud.toast(`${p.nome}: "${sorteia(['Já vai!', 'Quem é?', 'Péra aí que eu tô indo!'])}"`, 2);
  }

  /** A pessoa aparece na porta. */
  private atende(p: Pedido): void {
    p.fase = 'aberta';
    p.chegou = this.turno!.saida!.t;
    const look = freguesLook({ nome: `${p.nome} ${Math.floor(Math.random() * 99)}`, jeito: p.jeito });
    if (this.freguesia) this.freguesia.vira(look);
    else this.freguesia = new CharacterModel(look);
    const { group } = this.freguesia;
    group.position.copy(p.gente);
    group.rotation.y = p.olha;
    group.visible = true;
    this.ctx.b.scene.add(group);
    this.despede = 0;
    this.ctx.audio.oneShot('door', p.gente);
    if (this.mao === 'cheio') this.entrega(p);
  }

  private entrega(p: Pedido): void {
    const t = this.turno!;
    const { hud, audio } = this.ctx;
    const tudo = t.def.linha === 'pizza';
    p.entregues = tudo ? Math.max(1, p.volumes.length) : p.entregues + 1;
    this.mao = null;
    this.ergue();
    audio.oneShot('bump', p.porta);
    this.ctx.needs?.add('energia', t.def.linha === 'pizza' ? -0.4 : -1);
    const n = Math.max(1, p.volumes.length);
    if (p.entregues < n) {
      if (p.entregues === 1) hud.toast(`${p.nome}: "Pode ir botando aqui. ${n - p.entregues === 1 ? 'Falta 1!' : `Faltam ${n - p.entregues}.`}"`, 3);
      return;
    }
    // recusa: chegou destruído, ou com defeito que passou na conferência
    if (p.cond < 0.3 || p.defeito) {
      hud.toast(`${p.nome}: "${p.defeito ? `${p.defeito} Leva de volta!` : RECUSA[t.def.linha]}"`, 5);
      audio.oneShot('erro', p.porta);
      p.erros += 9;
      return this.conclui(p);
    }
    if (p.recebe > p.total) {
      p.fase = 'troco';
      this.abreMouse();
      this.troco.abre();
      this.troco.fala(p.nome, sorteia(['Tem troco?', 'Tá aqui, ó.', 'Só tenho essa.']));
      this.troco.troco(p.total, p.recebe, t.nivel < 3 || !!this.licao);
      return;
    }
    this.pagou(p);
  }

  private daTroco(valor: number): void {
    const p = this.pedido;
    const t = this.turno;
    if (!t || p?.fase !== 'troco') return;
    const certo = p.recebe - p.total;
    if (valor < certo && p.erros < 2) {
      p.erros++;
      this.ctx.audio.oneShot('erro', p.porta);
      this.troco.fala(p.nome, `Tá faltando ${brl(certo - valor)}, viu?`);
      return;
    }
    t.faltou += Math.max(0, valor - certo);
    this.troco.fechaGaveta();
    this.troco.fecha();
    this.fechaMouse();
    this.ctx.audio.oneShot('moeda', p.porta);
    this.pagou(p);
  }

  private pagou(p: Pedido): void {
    const t = this.turno!;
    if (t.def.volta) {
      p.fase = 'vazio';
      this.ctx.hud.toast(`${p.nome}: "Toma, leva ${t.def.volta}."`, 3);
      this.mao = 'vazio';
      this.ergue();
      return;
    }
    this.conclui(p);
  }

  /** De 0 a 5: o que o freguês achou. */
  private opiniao(p: Pedido): number {
    if (p.erros >= 9) return 0.5;
    const atraso = this.licao ? 0 : Math.max(0, p.chegou - p.prazo);
    return THREE.MathUtils.clamp(5 - (atraso ? 1 + Math.min(2.5, (atraso / p.prazo) * 4) : 0) - (1 - p.cond) * 4 - p.erros * 0.7, 0, 5);
  }

  private conclui(p: Pedido): void {
    const t = this.turno!;
    const s = t.saida!;
    const nota = this.opiniao(p);
    const recusou = p.erros >= 9;
    p.fase = 'fim';
    this.mao = null;
    this.ergue();
    this.despede = 2.5;
    t.notas.push(nota);
    if (recusou) t.perdidas++;
    else {
      t.feitas++;
      const cedo = !this.licao && p.chegou < p.prazo * 0.8;
      const g = nota >= 4.3 && (p.urgente || (cedo && Math.random() < 0.6)) ? Math.round((sorteia([25, 50, 50, 100]) * (1 + t.nivel * 0.2) * (p.urgente ? 1.8 : 1) * (t.def.linha === 'frete' ? 2 : 1)) / 5) * 5 : 0;
      t.gorjetas += g;
      const fala = nota >= 4.3 ? sorteia(['Chegou bem na hora!', 'Eita, que rapidez!', 'Tudo certinho, obrigado!', 'Deus te acompanhe!']) : nota >= 3 ? sorteia(['Tá bom, obrigado.', 'Demorou um pouquinho, né?', 'Valeu.']) : p.cond < 0.6 ? 'Chegou meio estragado, viu?' : 'Demorou demais! Vou reclamar com o teu chefe.';
      if (!t.def.volta || g) this.ctx.hud.toast(`${p.nome}: "${fala}"${g ? ` Gorjeta de ${brl(g)}!` : ''}`, 4);
      this.ctx.audio.oneShot(g ? 'moeda' : 'bip', p.porta);
    }
    s.i++;
    if (s.i >= s.pedidos.length) {
      const tampa = t.v.tampas.tampa;
      if (t.v.feito.ficha.abre?.length) tampa.alvo = 0;
    }
    this.proxima();
  }

  /** Uma coisa que leva um tempinho, sem sair do lugar. */
  private faz(de: number, texto: string, fim: () => void): void {
    this.fazendo = { t: 0, de, texto, onde: this.ctx.player.position.clone(), fim };
  }

  // ------------------------------------------------------------------ a carga na estrada

  /** Quanto a dirigida sacudiu a carga neste quadro. */
  private sacode(dt: number): void {
    const t = this.turno!;
    const s = t.saida;
    const { v } = t;
    const q = this.vel;
    const dv = v.speed - q.v;
    const giro = Math.atan2(Math.sin(v.heading - q.rumo), Math.cos(v.heading - q.rumo)) / dt;
    q.v = v.speed;
    q.rumo = v.heading;
    if (!s || s.t < 0 || s.i >= s.pedidos.length || this.m.garage.driving !== v) return void (q.soma = 0);
    const solto = 1.55 - s.firmeza;
    let d = 0;
    if (Math.abs(dv) > Math.max(1.2, 22 * dt)) d += Math.min(0.3, Math.abs(dv) * 0.02) * solto;
    else {
      const a = Math.abs(dv) / dt;
      if (a > 6.5) d += (a - 6.5) * 0.02 * solto * dt;
      const lado = Math.abs(v.speed * giro);
      if (lado > 6.5) d += Math.min(8, lado - 6.5) * 0.018 * solto * dt;
    }
    if (!d) return;
    d *= t.def.linha === 'gas' ? 0.6 : 1;
    for (let i = s.i; i < s.pedidos.length; i++) {
      const p = s.pedidos[i];
      p.cond = Math.max(0, p.cond - d * (p.volumes.some((w) => w.fragil) ? 1.15 : 0.8));
    }
    q.soma += d;
    q.susto -= dt;
    if (q.soma > 0.05 && q.susto <= 0) {
      q.soma = 0;
      q.susto = 5;
      this.ctx.hud.toast(sorteia(['A carga escorregou! Vá com mais calma.', 'Opa! Balançou tudo lá atrás.', 'Cuidado! Assim chega estragado.']), 2.5);
    }
  }

  // ------------------------------------------------------------------ o que fazer agora

  /** Onde se pega e se guarda a carga: atrás do veículo. */
  private atras(): THREE.Vector3 {
    const { v } = this.turno!;
    const abre = v.feito.ficha.abre?.[0]?.lugar[1];
    const z = abre ? abre * 0.86 : -v.spec.half[2] - 0.45;
    const p = v.position.addScaledVector(v.forward(), z);
    return p.setY(this.m.city.data.pisoEm(p.x, p.z));
  }

  tarefa(): Tarefa {
    const t = this.turno!;
    const { def, f, v } = t;
    const s = t.saida;
    const dentro = this.m.dentro();
    if (dentro) return { texto: 'Saia para a rua', icone: 'porta', alvo: { pos: dentro.em(0, 0, -0.45) } };
    const feet = this.ctx.player.feet();
    const vp = v.position;
    const dirige = this.m.garage.driving === v;
    const longeDoVeiculo = Math.hypot(vp.x - feet.x, vp.z - feet.z);
    const noVeiculo = { pos: v.item.pos.clone().setY(this.m.city.data.pisoEm(v.item.pos.x, v.item.pos.z)), alto: v.kind === 'car' ? 2.9 : 1.9 };
    const p = this.pedido;
    if (!p) {
      const longe = Math.hypot(vp.x - this.postoDele.x, vp.z - this.postoDele.z) > 45;
      const oque = this.acabou(t) ? 'encerrar o turno' : 'pegar mais pedidos';
      if (longe && dirige) return { texto: `Volte para a firma e fale com ${f.despacha} · ${metros(this.trilha.falta)}`, icone: 'volante', alvo: this.noFim() };
      if (longe) return { texto: `Volte para ${f.chama}`, icone: 'volante', alvo: noVeiculo };
      return { texto: `Fale com ${f.despacha} para ${s || this.acabou(t) ? oque : 'pegar os pedidos'}`, icone: 'falar', alvo: { pos: this.postoDele, alto: 2.25 } };
    }
    const resta = p.prazo - s!.t;
    const prazo = this.licao ? {} : { barra: Math.max(0, resta / p.prazo), urgente: resta < p.prazo * 0.25 };
    const falta = resta >= 0 ? `prazo ${relogio(resta)}` : `atrasado ${relogio(-resta)}`;
    const atras = { pos: this.atras(), alto: 1.7 };
    if (this.mao === 'vazio') return { texto: `Guarde ${def.volta} n${f.chama[0]} ${f.chama.slice(2)}`, icone: 'caixote', alvo: atras };
    if (this.mao) return p.fase === 'chamou' ? { texto: 'Espere atenderem a porta', icone: 'falar', ...prazo } : { texto: p.fase === 'aberta' ? 'Entregue na porta' : p.toques ? 'Ninguém atendeu: toque de novo' : `Leve até a porta de ${p.nome}`, icone: 'porta', ...prazo, alvo: { pos: p.porta, alto: 2.3 } };
    if (dirige) {
      const k = `${s!.i + 1}ª parada`;
      return this.naVaga() ? { texto: `É aqui! Encoste e desça · ${falta}`, icone: 'freio', ...prazo, alvo: this.noFim() } : { texto: `${k}: ${p.endereco} · ${metros(this.trilha.falta)} · ${falta}`, icone: 'volante', ...prazo, alvo: this.noFim() };
    }
    if (Math.hypot(vp.x - p.porta.x, vp.z - p.porta.z) > PERTO) return { texto: `${longeDoVeiculo > 25 ? 'Volte para' : v.kind === 'car' ? 'Entre n' : 'Suba n'}${longeDoVeiculo > 25 ? ` ${f.chama}` : `${f.chama[0]} ${f.chama.slice(2)}`} · ${falta}`, icone: 'volante', ...prazo, alvo: noVeiculo };
    const q = p.volumes[p.entregues];
    return { texto: `Pegue ${def.linha === 'pizza' || !q ? def.oque : q.nome.toLowerCase()} na traseira${p.volumes.length > 1 && def.linha === 'frete' ? ` (${p.entregues + 1} de ${p.volumes.length})` : ''}`, icone: 'caixote', ...prazo, alvo: atras };
  }

  /** O fim do caminho pintado na rua. */
  private noFim(): Tarefa['alvo'] {
    const c = this.trilha.caminho;
    const u = c?.pts[c.pts.length - 1];
    return u ? { pos: new THREE.Vector3(u.x, this.m.city.data.heightAt(u.x, u.z) + 0.06, u.z), alto: 3.4, raio: 2.6 } : undefined;
  }

  private aponta(dt: number): void {
    if ((this.alvoT -= dt) > 0) return;
    this.alvoT = 0.2;
    const { guia } = this.m;
    const alvo = this.escolhendo ? undefined : this.tarefa().alvo;
    if (!alvo) {
      guia.aponta(null);
      return this.seta.aponta(null);
    }
    guia.aponta(alvo.pos.clone(), alvo.raio ?? 1);
    // a pé e de perto basta a seta: a coluna de luz taparia a porta
    const p = this.ctx.player.position;
    const longe = Math.hypot(p.x - alvo.pos.x, p.z - alvo.pos.z);
    if (longe < 26 && !alvo.raio) guia.grupo.visible = false;
    this.seta.aponta(longe < 60 ? alvo.pos : null, alvo.alto);
  }

  // ------------------------------------------------------------------ fim do turno

  private encerra(como: 'fim' | 'cedo' | 'fora' | 'treino'): void {
    const t = this.turno;
    if (!t) return;
    const { ctx } = this;
    const { def, f } = t;
    const c = this.carreiras[f.linha];
    const n = def.niveis[t.nivel - 1];
    const media = t.notas.length ? t.notas.reduce((a, b) => a + b, 0) / t.notas.length : 0;
    const est = como === 'fim' ? estrelas(media, t.feitas) : 0;
    const estrago = Math.max(0, t.v.dano - t.antes.dano) * 1200 + Math.max(0, t.v.risco - t.antes.risco) * 1500;
    const cortada = !!this.licao && !t.feitas;
    this.larga();
    if (como === 'treino' || cortada) {
      if (como === 'treino') ctx.hud.toast(`${f.despacha}: "É isso! No próximo turno vale dinheiro."`, 5);
      return;
    }
    // (o turno mais curto, perto de fechar, paga na proporção)
    const fez = Math.min(1, (como === 'fim' ? t.dura : t.passou) / TURNO);
    const diaria = Math.round((n.diaria * fez) / 5) * 5;
    const porGente = t.feitas * def.porEntrega;
    const bonus = est === 3 ? Math.round((n.diaria * 0.3) / 5) * 5 : est === 2 ? Math.round((n.diaria * 0.12) / 5) * 5 : 0;
    const conserto = Math.round(Math.min(diaria * 0.4, estrago) / 5) * 5;
    const desconto = Math.min(diaria + porGente, t.faltou + conserto);
    const estudo = Math.round(((diaria + porGente + bonus) * this.o.extra()) / 5) * 5;
    const total = diaria + porGente + bonus + estudo + t.gorjetas - desconto;
    const antes = c.xp;
    const ganhou = Math.round(t.notas.reduce((a, b) => a + 6 + b * 3.2, 0) * (f.linha === 'frete' ? 1.6 : 1) + t.rotas * 8 + t.acertos + est * 25);
    this.xpAntes = antes;
    c.xp += ganhou;
    c.ultimo = ctx.clock.day;
    c.turnos++;
    c.melhor = Math.max(c.melhor, est);
    ctx.wallet.earn(total);
    ctx.needs?.add('diversao', est * 4);
    if (como === 'fora') return ctx.hud.toast(`O turno terminou sem você voltar para a firma. Recebeu ${brl(total)} pelo tempo trabalhado.`, 6);
    const [a, b] = [nivelDe(f.linha, antes), nivelDe(f.linha, c.xp)];
    const deste = def.niveis[b - 1];
    const prox = def.niveis[b];
    const fr = (xp: number) => (prox ? THREE.MathUtils.clamp((xp - deste.xp) / (prox.xp - deste.xp), 0, 1) : 1);
    this.abreMouse();
    ctx.audio.oneShot('estrela', ctx.player.position);
    this.placar.abre(
      {
        titulo: 'FIM DO TURNO',
        estrelas: est,
        fala: `${f.despacha}: "${como === 'cedo' ? 'Foi cedo hoje, hein?' : ['Hoje teve muita reclamação. Amanhã a gente melhora.', 'Deu pro gasto. Cuidado com o prazo!', 'Bom trabalho! O povo tá gostando.', 'Eita, que turno! Choveu elogio no telefone.'][est]}"`,
        linhas: [
          [`Diária (${n.nome})`, brl(diaria)],
          [`Entregas feitas: ${t.feitas}`, `+ ${brl(porGente)}`],
          ...(t.gorjetas ? [['Gorjetas', `+ ${brl(t.gorjetas)}`] as [string, string]] : []),
          ...(bonus ? [['Prêmio pelas estrelas', `+ ${brl(bonus)}`] as [string, string]] : []),
          ...(estudo ? [['Adicional de estudo', `+ ${brl(estudo)}`] as [string, string]] : []),
          ...(desconto ? [[conserto ? (t.faltou ? 'Desconto (batidas e troco a mais)' : 'Desconto (batidas)') : 'Desconto (troco a mais)', `- ${brl(desconto)}`] as [string, string]] : []),
          [`Satisfação ${media.toFixed(1).replace('.', ',')} de 5 · recusadas: ${t.perdidas}`, `${t.rotas} ${t.rotas === 1 ? 'rota perfeita' : 'rotas perfeitas'}`],
        ],
        total: ['Você recebeu', brl(total)],
        nivel: { nome: `${deste.nome} · nível ${b}`, de: b > a ? 0 : fr(antes), ate: fr(c.xp), falta: prox ? `+${ganhou} pontos · faltam ${prox.xp - c.xp}` : `+${ganhou} pontos`, subiu: b > a ? `Subiu de cargo! ${deste.novidade}` : undefined },
        botao: 'Receber',
      },
      () => {
        this.fechaMouse();
        ctx.audio.oneShot('moeda', ctx.player.position);
      },
    );
  }

  /** Desfaz tudo que é do turno, na hora. O veículo volta para o lugar dele quando ninguém está olhando. */
  larga(): void {
    const t = this.turno;
    this.licao?.larga();
    this.licao = null;
    this.rota.fecha();
    this.carga.fecha();
    this.nota.fecha();
    if (this.troco.aberta) this.troco.fechaGaveta(), this.troco.fecha();
    if (!t) return;
    this.turno = null;
    this.fazendo = null;
    this.mao = null;
    this.levando.clear();
    this.levando.removeFromParent();
    this.ctx.player.carregando = false;
    this.trilha.some();
    this.m.minimap.paradas = [];
    this.m.bigMap.paradas = [];
    this.m.guia.aponta(null);
    this.seta.some();
    this.painel.mostra(null);
    for (const i of Object.values(this.itens)) this.ctx.ix.tira(i);
    this.despachante?.group.removeFromParent();
    this.despachante?.descarta();
    this.despachante = null;
    this.freguesia?.group.removeFromParent();
    this.freguesia?.descarta();
    this.freguesia = null;
    this.bau?.removeFromParent();
    (this.bau?.userData.descarta as (() => void) | undefined)?.();
    this.bau = null;
    if (t.v.feito.ficha.abre?.length) t.v.tampas.tampa.alvo = 0;
    if (this.roupa) this.ctx.player.look.setOutfit(this.roupa);
    this.roupa = null;
    this.devolver = !!this.casa;
  }

  private devolve(): void {
    const c = this.casa;
    this.casa = null;
    this.devolver = false;
    const v = c && this.m.garage.list.find((q) => q.id === c.id);
    if (!c || !v) return;
    this.m.garage.tira(v);
  }

  // ------------------------------------------------------------------ mouse solto nas telas

  private abreMouse(): void {
    this.prendeu ||= this.o.input.pointerLocked;
    if (document.pointerLockElement) document.exitPointerLock();
  }
  private fechaMouse(): void {
    if (this.prendeu && !this.o.touch && !this.escolhendo) this.o.input.lockPointer(this.o.canvas);
    this.prendeu = false;
  }

  // ------------------------------------------------------------------ a cada quadro

  update(dt: number, camera: THREE.PerspectiveCamera): void {
    const { input } = this.o;
    if (this.escolhendo && (input.apertou('Enter') || input.apertou('Space'))) {
      if (this.placar.aberto) this.placar.tecla();
      else if (this.rota.aberta) this.rota.vai();
      else if (this.carga.aberta) this.carga.pronto();
      else if (this.troco.aberta) this.troco.entrega();
    }
    if (this.devolver && this.casa && !this.turno) {
      const v = this.m.garage.list.find((q) => q.id === this.casa!.id);
      const p = this.ctx.player.position;
      if (!v || (this.m.garage.driving !== v && (this.m.dentro() || Math.hypot(v.position.x - p.x, v.position.z - p.z) > 40))) this.devolve();
    }
    const t = this.turno;
    if (!t) return;
    if (this.licao && input.apertou('KeyP')) this.licao.pula();
    // pulou o tempo (dormiu, desmaiou, viajou): a firma fechou sem ele
    const { clock, player, needs } = this.ctx;
    const pulo = clock.minutes - this.relogio;
    this.relogio = clock.minutes;
    if (dt <= 0 && pulo <= 40) return;
    this.t += dt;
    if (pulo > 40 || t.passou > t.dura + 150) return this.encerra('fora');
    this.licao?.update();
    if (!this.turno) return;
    if (this.escolhendo) {
      this.painel.mostra(null);
      this.trilha.malha.visible = false;
      this.aponta(dt);
      return;
    }
    if (!this.licao) {
      t.passou += dt * 0.5;
      needs?.add('energia', (-2.5 * dt) / 120);
      const s = t.saida;
      if (s && s.t >= 0 && s.i < s.pedidos.length) s.t += dt;
      if (t.dura - t.passou < 45 && !t.avisos.has('fim')) t.avisos.add('fim'), this.diz(s && s.i < s.pedidos.length ? 'Termina essas entregas e volta pra encerrar!' : 'Deu a hora! Vem encerrar o turno.', 5);
      const p = this.pedido;
      if (p && s && s.t > p.prazo && p.fase === 'indo' && !t.avisos.has(`a${t.saidas}-${s.i}`)) t.avisos.add(`a${t.saidas}-${s.i}`), this.ctx.hud.toast(`Passou do prazo! ${p.nome} já ligou reclamando.`, 3.5);
    }
    if (this.mao) player.speedMul *= t.def.linha === 'pizza' ? 0.95 : t.def.linha === 'gas' ? 0.78 : 0.84;
    this.sacode(dt);
    this.esperaNaPorta(dt);
    const f = this.fazendo;
    if (f) {
      f.t += dt;
      if (player.position.distanceTo(f.onde) > 1.4) this.fazendo = null;
      else if (f.t >= f.de) (this.fazendo = null), f.fim();
    }
    const atras = this.atras();
    this.itens.traseira.pos.copy(atras).setY(atras.y + 0.9);
    this.despachante?.idle(this.t);
    const g = this.freguesia;
    if (g?.group.visible) {
      g.idle(this.t + 3);
      if (this.despede > 0 && (this.despede -= dt) <= 0) g.group.visible = false;
    }
    const dirige = this.m.garage.driving === t.v;
    const pos = dirige ? t.v.position : player.position;
    this.trilha.update(dt, t.v.position, t.v.forward(), dirige || (!this.mao && !this.m.dentro() && !!this.trilha.caminho && Math.hypot(pos.x - t.v.position.x, pos.z - t.v.position.z) < 30));
    this.aponta(dt);
    this.seta.update(dt, camera);
    this.mostraPainel(t);
  }

  private esperaNaPorta(dt: number): void {
    const p = this.pedido;
    if (p?.fase !== 'chamou') return;
    if (p.espera > 0) {
      if ((p.espera -= dt) <= 0) this.atende(p);
    } else if ((p.espera += dt) >= 0) {
      p.fase = 'indo';
      this.ctx.hud.toast('Ninguém atendeu. Toque de novo.', 3);
    }
  }

  private mostraPainel(t: Turno): void {
    if (this.licao) return this.painel.mostra(null);
    const q = this.tarefa();
    const s = t.saida;
    const p = this.pedido;
    const resta = Math.max(0, t.dura - t.passou);
    const f = this.fazendo;
    this.painel.mostra({
      f: t.passou / t.dura, resta: resta ? relogio(Math.ceil(resta * 2)) : 'Fim', nota: t.notas.length ? t.notas.reduce((a, b) => a + b, 0) / t.notas.length : null, fila: 0,
      feitas: s ? `${s.i}/${s.pedidos.length}` : String(t.feitas), ganho: brl(t.feitas * t.def.porEntrega + t.gorjetas), tarefa: f ? `${f.texto}...` : q.texto, icone: q.icone, urgente: !!q.urgente,
      barra: f ? f.t / f.de : (q.barra ?? null), carga: p && s!.t >= 0 && p.fase !== 'vazio' ? p.cond : null,
    });
  }
}
