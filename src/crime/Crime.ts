import * as THREE from 'three';
import { dados, inteiro, lista, num, type Dados } from '../core/Salvo';
import { brl } from '../economy/Wallet';
import { FOOT_OFFSET } from '../player/Player';
import { Placar } from '../ui/Trabalho';
import { MODELOS } from '../vehicles/catalogo';
import type { NomeFeito } from '../vehicles/oficina';
import type { Garage, Vehicle } from '../vehicles/Vehicle';
import type { Input } from '../core/Input';
import type { BigMap } from '../ui/BigMap';
import type { Minimap } from '../ui/Minimap';
import type { ThirdPersonCamera } from '../player/ThirdPersonCamera';
import { FERRO_VELHO } from '../world/marcos/dados';
import type { Bichos } from '../world/bichos/Bichos';
import type { Moradores } from '../world/moradores/Moradores';
import type { Servico } from '../world/servicos/dados';
import type { Interiores } from '../world/servicos/Interiores';
import type { CtxServico, Planta } from '../world/servicos/Planta';
import type { Storefront } from '../world/Storefront';
import { PERTO_DO_MORRO, PONTO } from './faccao/dados';
import type { Action, Interactable } from '../interaction/Interaction';
import { ocupa, ocupado } from '../world/comercio/util';
import { ADVOGADA, DESMANCHE_POR_DIA, FIANCA, PENA, PRECO_DA_CHAVE, REPUTACAO, SOME_EM, fama } from './dados';
import { Arsenal } from './armas/Arsenal';
import { Atropelamento } from './Atropela';
import { AssaltoLoja } from './AssaltoLoja';
import { Bonde } from './faccao/Bonde';
import { PM } from './armas/dados';
import { CenaDoHospital } from './Hospital';
import { TelaDaFechadura } from './Fechadura';
import { Policia, farda, type Oficial } from './Policia';
import { CenaDaPrisao, type MundoDaPrisao } from './Prisao';
import { Roubo, alvoDe } from './Roubo';

const DELEGACIA = 34;
/** Veículo roubado e largado some a esta distância (m). */
const LONGE_DO_ROUBADO = 160;

export interface MundoDoCrime extends MundoDaPrisao {
  garage: Garage;
  moradores: Moradores | null;
  bichos?: Bichos;
  servicos: Servico[];
  /** As lojas da avenida, abertas para a rua. */
  lojas: Storefront[];
  interiores: Interiores;
  cam: ThirdPersonCamera;
  input: Input;
  minimap: Minimap;
  bigMap: BigMap;
  /** Onde o jogo é desenhado (para prender o mouse de novo). */
  tela: HTMLElement;
  /** Marca um lugar no mapa. */
  marca: (x: number, z: number) => void;
  /** Está no turno de algum emprego, no ônibus, numa cena...: aqui não se rouba nada. */
  ocupado: () => boolean;
  /** O relógio pulou: as necessidades não contam essas horas. */
  pulou: () => void;
}
export type Feito = 'roubo' | 'furto' | 'viatura' | 'agressao' | 'tiro' | 'assalto' | 'baleou' | 'atropelou';
interface Denuncia {
  onde: THREE.Vector3;
  /** Com quantas estrelas a polícia vem. */
  nivel: number;
  em: number;
  /** Quanto falta para avisar quem joga (a fala da vítima vem antes). */
  avisa: number;
}

/** A vida fora da lei: o que quem joga fez, quem viu, quanto a polícia o quer, a cadeia e a fama no bairro. */
export class Crime {
  nivel = 0;
  reputacao = REPUTACAO.comeco;
  /** Passagens na polícia que ainda sujam a ficha. */
  ficha = 0;
  /** Nível em que foi preso (0 = solto). */
  preso = 0;
  sabeAChave = false;
  private explicou = false;
  private ensinou = false;
  /** Veículos roubados que ainda existem, se a polícia procura por eles e a cor que tinham. */
  readonly roubados = new Map<Vehicle, { quente: boolean; cor: string }>();
  readonly policia: Policia;
  readonly roubo: Roubo;
  readonly tela: TelaDaFechadura;
  readonly placar = new Placar();
  readonly arsenal: Arsenal;
  readonly loja: AssaltoLoja;
  readonly bonde: Bonde;
  readonly atropela: Atropelamento;
  /** Guerra entre facções: por enquanto ninguém chama a polícia. */
  calmo = false;
  /** Quem joga é da polícia e isto foi trabalho: não é crime. */
  naLei: ((que: Feito, onde: THREE.Vector3) => boolean) | null = null;
  /** Operação: as estrelas não saem deste número (0 = normal). */
  fixo = 0;
  visto = false;
  /** Há quantos segundos ninguém o vê. */
  sumido = 0;
  private radio = 0;
  /** No começo o povo aponta para onde ele foi (s): a polícia ainda acha quem já saiu dali. */
  private apontam = 0;
  private ultimo = new THREE.Vector3();
  private denuncias: Denuncia[] = [];
  private fugindo = 0;
  private reconhece = 0;
  private bateuEm = 0;
  private dia: number;
  private vendas = { dia: -1, n: 0 };
  private relogio: number;
  /** Celas que já têm o ponto de falar com o escrivão. */
  private celas = new WeakSet<Planta>();
  private barraEm = 0;
  private oficialPerto: Oficial | null = null;

  constructor(
    readonly ctx: CtxServico,
    readonly m: MundoDoCrime,
  ) {
    this.policia = new Policia(ctx, m);
    this.tela = new TelaDaFechadura(m.celular);
    this.roubo = new Roubo(this);
    this.arsenal = new Arsenal(this, m.cam, m.input);
    this.policia.fumaca = (p) => this.arsenal.efeitos.motor(p);
    this.policia.tapa = (a, b) => this.arsenal.tapa(a, b);
    this.loja = new AssaltoLoja(this);
    this.bonde = new Bonde(this);
    this.atropela = new Atropelamento(this);
    this.policia.dispara = (o) => this.bonde.desvia(o, PM.dano * 2) || this.arsenal.atiraEm(o.arma!, PM.dano, PM.mira[0], !!m.garage.driving);
    if (m.moradores) m.moradores.aoLado = (p) => (this.arsenal.podeAssaltar(p) && this.livre() ? [{ label: 'Assaltar', run: () => this.arsenal.assalta(p) }] : []);
    this.dia = ctx.clock.day;
    this.relogio = ctx.clock.minutes;
    const antes = m.garage.extra;
    m.garage.extra = (v) => this.noDesmanche(v) ?? antes?.(v) ?? null;
    const it: Interactable = ctx.ix.add({ name: 'Policial', pos: new THREE.Vector3(0, -99, 0), radius: 1.5, actions: () => {
      const o = this.oficialPerto;
      return o && this.roubo.pode() ? [{ label: 'Empurrar', run: () => this.empurraOficial(o) }] : [];
    } });
    ctx.ix.onUpdate(() => {
      const eu = ctx.player.feet();
      const o = (this.oficialPerto = this.policia.oficiais.find((q) => !q.volta && q.q.longe(eu) < 1.6) ?? null);
      if (o) it.pos.set(o.q.x, o.q.y + 1.1, o.q.z);
      else it.pos.y = -99;
    });
    const viat: Interactable = ctx.ix.add({ name: 'Viatura de portas abertas', pos: new THREE.Vector3(0, -99, 0), radius: 1.4, actions: () => {
      const v = this.aberta();
      return v && this.roubo.pode() ? [{ label: 'Levar a viatura', run: () => this.levaViatura(v) }] : [];
    } });
    ctx.ix.onUpdate(() => {
      const v = this.aberta();
      if (v) viat.pos.copy(v.em(MODELOS.viatura.spec.half[0] + 0.3, 0.2)).setY(v.y + 1.1);
      else viat.pos.y = -99;
    });
  }

  private aberta() {
    const eu = this.ctx.player.feet();
    return this.policia.viaturas.find((v) => v.fora.length > 0 && v.v < 0.5 && Math.hypot(v.x - eu.x, v.z - eu.z) < 4) ?? null;
  }
  private levaViatura(q: NonNullable<ReturnType<Crime['aberta']>>): void {
    if (!this.roubo.pode()) return;
    for (const o of q.fora) o.viatura = null;
    q.fora = [];
    const [pos, rumo] = [new THREE.Vector3(q.x, q.y, q.z), q.rumo];
    this.policia.solta(q);
    this.roubo.nasce('viatura', '#e8e5dc', pos, rumo, true).entra();
    this.fez('viatura', pos, 1);
  }

  /** Dá para fazer coisa errada aqui e agora? */
  livre(): boolean {
    return !this.preso && !this.cena && !this.m.interiores.dentro && !ocupado() && !this.m.ocupado() && !this.escolhendo;
  }
  /** Tela da fechadura: os botões do jogo não valem. */
  get escolhendo(): boolean {
    return this.tela.aberta || this.bonde.escolhendo;
  }
  /** Quadro de explicação: o jogo para. */
  get lendo(): boolean {
    return this.placar.aberto;
  }

  // ------------------------------------------------------------ explicação

  /** Antes do primeiro roubo, como tudo funciona. */
  explica(faz: () => void): void {
    if (this.explicou) return faz();
    this.explicou = true;
    this.placar.abre(
      {
        explica: true,
        titulo: 'ROUBAR UM VEÍCULO',
        estrelas: null,
        fala: 'Antes de começar, saiba como funciona. Quem rouba ganha rápido e perde rápido.',
        linhas: [
          ['Com gente', 'Chegue na porta com o carro parado. O dono corre, se rende ou briga'],
          ['Estacionado', 'Vidro faz barulho. Chave mestra não faz: o Seu Biu vende'],
          ['Quem viu', 'Liga pra polícia. Saia dali logo'],
          ['Estrelas', 'De 1 a 5: mais estrelas, mais viaturas'],
          ['Fugir', 'Suma da vista até as estrelas apagarem'],
          ['Se for preso', 'Fiança ou pena, e perde o veículo'],
          ['Depois', 'Fique com ele, pinte ou venda no ferro-velho'],
        ],
        botao: 'Entendi',
      },
      () => faz(),
    );
  }

  // ------------------------------------------------------------ o que fez e quem viu

  /** Fez uma coisa errada. `barulho`: 1 = todo mundo por perto nota; perto de 0 = só quem está do lado. */
  fez(que: Feito, onde: THREE.Vector3, barulho: number): void {
    const { hud } = this.ctx;
    if (this.naLei?.(que, onde)) return void this.m.moradores?.assusta(onde.x, onde.z, 5 + 17 * barulho);
    this.m.moradores?.assusta(onde.x, onde.z, 5 + 17 * barulho);
    this.m.bichos?.assusta(onde.x, onde.z, 4 + 40 * barulho);
    if (this.calmo) return;
    if (que !== 'atropelou') this.acidente = false;
    if (que === 'roubo') this.ctx.radio?.conta('roubo', onde);
    if (que === 'baleou' || que === 'tiro') this.ctx.radio?.conta('tiro', onde);
    const eu = this.eu();
    if (que === 'tiro') {
      // tiro ao ar: com muitas estrelas não muda nada
      if (this.nivel >= 3) return;
      this.fama(-1);
      if (this.nivel) return this.visto ? this.sobe(this.nivel + 1, onde) : undefined;
      const viu = this.policia.quemPassa({ ...eu, dirige: !!eu.dirige });
      if (viu) {
        this.policia.assume(viu);
        return this.sobe(2, onde);
      }
      return this.denuncia(onde, 9);
    }
    if (que === 'baleou') {
      this.fama(REPUTACAO.crime * 2);
      if (this.nivel) return this.visto ? this.sobe(Math.min(4, this.nivel + 1), onde) : void this.denuncia(onde, 4);
    }
    if (que === 'viatura') {
      this.fama(REPUTACAO.crime * 2);
      return this.sobe(Math.max(3, this.nivel + 1), onde);
    }
    if (this.nivel) {
      this.fama(REPUTACAO.crime);
      return this.visto ? this.sobe(this.nivel + 1, onde) : void this.denuncia(onde, 5);
    }
    const quem = this.policia.quemPassa({ ...eu, dirige: !!eu.dirige });
    if (quem) {
      this.policia.assume(quem);
      this.fama(REPUTACAO.crime);
      hud.toast('A polícia viu tudo!', 3);
      return this.sobe(que === 'baleou' ? 3 : que === 'roubo' || que === 'assalto' ? 2 : 1, onde);
    }
    if (que === 'roubo' || que === 'assalto' || que === 'baleou') {
      // a própria vítima procura um orelhão
      this.fama(REPUTACAO.crime);
      this.denuncia(onde, que === 'baleou' ? 7 : 12, true, que === 'baleou' ? 2 : 1);
    } else if (this.testemunhas(onde, 6 + 20 * barulho)) {
      this.fama(REPUTACAO.crime);
      this.denuncia(onde, 10, true);
    } else hud.toast('Ninguém viu. Por enquanto.', 3.5);
  }

  /** Começou só com um atropelamento: quem para e ajuda não é perseguido. */
  private acidente = false;
  atropelou(onde: THREE.Vector3, forte: boolean): void {
    const limpo = !this.nivel && !this.denuncias.length;
    this.ctx.radio?.conta('atropelou', onde);
    this.fez('atropelou', onde, 0.7);
    if (forte) for (const d of this.denuncias) if (d.onde.distanceTo(onde) < 30) d.nivel = Math.max(d.nivel, 2);
    if (limpo) this.acidente = true;
  }
  /** Parou e ajudou quem machucou. */
  ajudou(): void {
    const { hud, audio, player } = this.ctx;
    this.fama(2);
    this.ctx.radio?.conta('ajudou', player.position);
    audio.oneShot('estrela', player.position);
    const devia = this.nivel > 0 || this.denuncias.length > 0;
    if (this.acidente && this.nivel <= 2) {
      this.acalma();
      hud.toast(devia ? 'Você parou e ajudou. A polícia anotou como acidente e não vai atrás de você. A ambulância já está vindo.' : 'Você ajudou. A ambulância já está vindo.', 6);
    } else {
      if (this.nivel > 1 && !this.fixo) this.nivel--;
      hud.toast(devia ? 'Você ajudou, e isso conta: uma estrela a menos. A ambulância já está vindo.' : 'Você ajudou. A ambulância já está vindo.', 6);
    }
    this.acidente = false;
  }

  private testemunhas(p: THREE.Vector3, raio: number): number {
    return this.m.moradores?.lista.filter((q) => Math.hypot(q.x - p.x, q.z - p.z) < raio).length ?? 0;
  }

  /** Alguém vai ligar para a polícia daqui a `em` segundos (mal falado: mais depressa). */
  denuncia(onde: THREE.Vector3, em: number, certo = false, nivel = 1): void {
    if (this.calmo || (!certo && !this.testemunhas(onde, 24))) return;
    const ja = this.denuncias.find((d) => d.onde.distanceTo(onde) < 30);
    const t = em * (0.75 + this.reputacao / 200) * (0.85 + Math.random() * 0.3);
    if (ja) return void ([ja.em, ja.nivel] = [Math.min(ja.em, t), Math.max(ja.nivel, nivel)]);
    this.denuncias.push({ onde: onde.clone(), em: t, nivel, avisa: this.nivel ? 1e9 : 2.6 });
  }
  /** Quem brigou desistiu, mas vai dar queixa. */
  atualizaQueixa(): void {
    this.denuncia(this.ctx.player.position.clone(), 8, true);
  }

  fama(n: number): void {
    const antes = fama(this.reputacao);
    this.reputacao = THREE.MathUtils.clamp(this.reputacao + n, 0, 100);
    const agora = fama(this.reputacao);
    if (n < 0 && agora !== antes) this.ctx.hud.toast(`O bairro tá comentando de você. Fama agora: ${agora.toLowerCase()}.`, 5);
  }

  sobe(n: number, onde?: THREE.Vector3): void {
    if (this.preso) return;
    const antes = this.nivel;
    this.nivel = Math.min(5, Math.max(this.nivel, n));
    if (this.nivel === antes) return;
    if (onde) this.ultimo.copy(onde);
    this.sumido = this.fugindo = 0;
    this.policia.apressa();
    const { hud, audio, player } = this.ctx;
    audio.oneShot('apito', player.position);
    if (!antes) this.apontam = this.m.garage.driving ? 26 : 14;
    if (!antes) hud.toast(this.ensinou ? 'A polícia está atrás de você!' : 'A polícia está atrás de você! Os pontos azuis no mapa são as viaturas. Saia da vista delas e espere as estrelas apagarem.', this.ensinou ? 3 : 8);
    this.ensinou = true;
  }

  private empurraOficial(o: Oficial): void {
    if (!this.roubo.pode()) return;
    this.roubo.empurra(null, () => this.policia.empurrado(o));
    this.ctx.audio.oneShot('pancada', o.q.pos);
    this.sobe(this.nivel + 1);
  }

  // ------------------------------------------------------------ lugares fechados e pessoas

  /** A porta de um serviço: com a polícia olhando, ninguém abre. Devolve o recado, ou vazio. */
  barra(): string {
    if (this.nivel && this.visto) return 'Com a polícia na sua cola, ninguém abre a porta.';
    if (this.nivel && this.ctx.clock.minutes < this.barraEm) return 'Trancaram a porta com medo da confusão.';
    return '';
  }
  /** O dono não vende fiado para quem tem fama ruim. */
  get semFiado(): string {
    return this.reputacao < REPUTACAO.fiado ? '"Fiado pra tu, não. O povo anda falando umas coisas... Só no dinheiro."' : '';
  }
  /** Loja que você assaltou não quer mais saber de você (vazio = nada contra). */
  expulsou(id: number | string): string {
    return this.loja.roubadas.has(id) ? 'Tu assaltou a minha loja! Aqui tu não trabalha nunca mais.' : '';
  }
  /** Emprego novo: loja assaltada nunca contrata; depois da quinta missão, perto do morro também não. */
  semEmprego(q: { id: number | string; x: number; z: number }): string {
    const nunca = this.expulsou(q.id);
    if (nunca) return `"${nunca}"`;
    return this.bonde.famoso && Math.hypot(q.x - PONTO.x, q.z - PONTO.z) < PERTO_DO_MORRO ? '"Aqui perto do morro todo mundo sabe quem tu é agora. Vai procurar serviço mais longe daqui."' : '';
  }

  /** O que o Seu Biu vende por baixo do balcão. */
  doBiu(): Action[] {
    const { wallet, hud, audio, player } = this.ctx;
    return [{
      label: `Chave mestra · ${brl(PRECO_DA_CHAVE)}`,
      run: () => {
        if (wallet.count('chave_mestra') >= 3) return hud.toast('Seu Biu: "Três já tá bom demais. Vai chamar atenção!"', 4);
        if (!wallet.pay(PRECO_DA_CHAVE)) return hud.toast('Seu Biu: "Sem dinheiro, sem chave. Aqui não tem fiado."', 4);
        wallet.addItem('chave_mestra');
        audio.oneShot('moeda', player.position);
        hud.toast('Seu Biu: "Eu não te vendi nada, viu? Abre porta de carro sem barulho, mas às vezes quebra."', 6);
      },
    }];
  }

  private noDesmanche(v: Vehicle): Action | null {
    const r = this.roubados.get(v);
    if (!r) return null;
    const { x, z } = v.position;
    const F = FERRO_VELHO;
    if (x < F.x0 - 9 || x > F.x1 || z < F.z0 - 2 || z > F.z1 + 2 || Math.abs(v.speed) > 1.5) return null;
    const { clock, hud, wallet, audio, player } = this.ctx;
    const preco = alvoDe(v.modeloId).desmanche;
    const aberto = clock.weekday !== 0 && clock.hour >= 7 && clock.hour < 18;
    const nao = this.bonde.usa(v) ? 'Seu Biu: "Esse aí é do Corisco! Quer me arrumar problema? Leva embora!"' : !aberto ? 'O desmanche só compra de segunda a sábado, das 7h às 18h.'
      : this.nivel ? 'Seu Biu: "Com a polícia atrás de tu? Some daqui com isso!"'
        : !preco ? 'Seu Biu: "Viatura? Tá maluco? Tira isso da minha frente!"'
          : this.vendas.dia === clock.day && this.vendas.n >= DESMANCHE_POR_DIA ? 'Seu Biu: "Por hoje chega. Amanhã eu compro mais."' : '';
    const valor = Math.round(((preco ?? 0) * (1 - v.dano * 0.4 - v.risco * 0.2)) / 100) * 100;
    return {
      label: preco ? `Vender no desmanche · ${brl(valor)}` : 'Vender no desmanche',
      run: () => {
        if (nao) return hud.toast(nao, 5);
        if (ocupado()) return;
        ocupa();
        this.vendas = { dia: clock.day, n: (this.vendas.dia === clock.day ? this.vendas.n : 0) + 1 };
        hud.fade('O Seu Biu olha o carro por todos os lados...', () => {
          this.some(v);
          wallet.earn(valor);
          clock.advance(20);
          audio.oneShot('gaveta', player.position);
          hud.toast(`Seu Biu: "Amanhã isso já é peça." Você recebeu ${brl(valor)}.`, 6);
        });
      },
    };
  }

  /** Largou o roubado e foi embora: alguém leva (só o comprado e o ganhado ficam onde você deixa). */
  private largado(eu: { x: number; z: number }): void {
    if (this.m.interiores.dentro) return;
    for (const v of this.roubados.keys()) {
      if (v.driven || this.bonde.usa(v) || Math.hypot(v.position.x - eu.x, v.position.z - eu.z) < LONGE_DO_ROUBADO) continue;
      this.some(v);
      this.ctx.hud.toast('O veículo roubado que você largou já não está mais lá.', 4);
      return;
    }
  }

  /** Um veículo roubado deixa de existir. (Antes, quem ainda conta com ele o larga: depois disto não dá nem para saber onde ele estava.) */
  some(v: Vehicle): void {
    this.bonde.semCarro(v);
    this.roubo.esquece(v);
    if (v.driven) this.ctx.player.standUp();
    this.roubados.delete(v);
    this.m.garage.tira(v);
  }

  // ------------------------------------------------------------ cadeia

  private eu(): { x: number; y: number; z: number; dirige: Vehicle | null; some: boolean } {
    const { player } = this.ctx;
    const v = this.m.garage.driving;
    const p = v && !player.emCena ? v.position : player.feet();
    return { x: p.x, y: p.y, z: p.z, dirige: player.emCena ? null : v, some: !!this.m.interiores.dentro };
  }

  private prende(): void {
    const { ctx, m } = this;
    if (this.preso || this.cena || ocupado()) return;
    const nivel = Math.max(1, this.nivel);
    const eu = ctx.player.position.clone();
    const v = m.garage.driving;
    const levado = v && this.roubados.has(v) ? v : [...this.roubados.keys()].find((q) => this.roubados.get(q)!.quente && q.position.distanceTo(eu) < 40);
    if (ctx.player.anchor) ctx.player.standUp();
    this.roubo.larga();
    const nome = levado?.modelo.nome;
    if (levado) this.some(levado);
    this.fama(REPUTACAO.preso);
    ctx.radio?.conta('prisao', eu);
    const perto = this.policia.viaturas.filter((q) => q.longe(eu) < 45).sort((a, b) => a.longe(eu) - b.longe(eu))[0];
    const onde = perto ? { x: perto.x, z: perto.z, rumo: perto.rumo } : null;
    this.solta();
    // (daqui em diante já está preso: pular a cena ou fechar o jogo não livra ninguém)
    this.preso = nivel;
    const tomou = this.arsenal.apreende();
    this.arsenal.limpa();
    this.atropela.limpa();
    this.lente = { fov: m.camera.fov, near: m.camera.near };
    this.cena = new CenaDaPrisao(ctx, m, farda, onde, () => {
      ctx.clock.advance(40);
      m.pulou();
      this.praCela(nivel);
      return m.interiores.dentro!;
    }, () => {
      this.cena = null;
      const { W, D } = m.interiores.dentro!.o;
      this.naFrenteDaGrade(m.interiores.dentro!, W, D);
      this.menuEm = 0.7;
      if (nome || tomou) ctx.hud.toast(`${nome ? `O ${nome} foi apreendido e devolvido ao dono. ` : ''}${tomou ? 'A polícia ficou com a sua munição.' : ''}`, 5);
    });
  }
  /** Acabou a vida: "SE LASCOU", a ambulância, e acorda no hospital. */
  lascou(de: THREE.Vector3 | null): void {
    const { ctx, m } = this;
    if (this.preso || this.cena) return;
    if (ctx.player.anchor) ctx.player.standUp();
    this.roubo.larga();
    this.arsenal.limpa();
    this.atropela.limpa();
    this.lente = { fov: m.camera.fov, near: m.camera.near };
    this.solta();
    this.cena = new CenaDoHospital(ctx, m, de, () => (this.cena = null), () => this.arsenal.vida.enche());
  }
  cena: CenaDaPrisao | CenaDoHospital | null = null;
  private lente = { fov: 0, near: 0.1 };

  /** Está passando a cena da prisão? */
  get filmando(): boolean {
    return !!this.cena;
  }
  /** Durante a cena, a câmera é dela. Devolve se foi. */
  camera(dt: number): boolean {
    if (this.cena) {
      this.cena.camera(dt);
      return true;
    }
    if (this.bonde.camera(dt)) return true;
    if (!this.lente.fov) return false;
    const c = this.m.camera;
    [c.fov, c.near] = [this.lente.fov, this.lente.near];
    c.updateProjectionMatrix();
    this.lente.fov = 0;
    return true;
  }
  pulaCena(): void {
    this.cena?.pula();
  }

  /** A polícia desiste e vai embora por conta própria. */
  acalma(): void {
    this.nivel = this.fixo = 0;
    this.sumido = 0;
    this.denuncias = [];
  }
  /** Zera a perseguição (sem prender). */
  private solta(): void {
    this.nivel = 0;
    this.visto = false;
    this.denuncias = [];
    this.policia.limpa();
  }

  /** Põe na cela da delegacia e pergunta o que fazer. */
  praCela(nivel: number): void {
    const { ctx, m } = this;
    this.preso = nivel;
    const s = m.servicos.find((q) => q.id === DELEGACIA)!;
    m.interiores.poe(s, s.portas[0]);
    const p: Planta = m.interiores.dentro!;
    ctx.b.physics.step();
    this.naFrenteDaGrade(p, p.o.W, p.o.D);
    this.menuEm = 1.6;
  }
  private naFrenteDaGrade(p: Planta, W: number, D: number): void {
    const onde = p.em(W / 2 - 2.0, 0.03, -D + 1.75);
    this.ctx.player.teleport(onde.setY(onde.y + FOOT_OFFSET));
    this.ctx.player.facing = 0;
    this.m.interiores.vira(0);
  }
  private menuEm = 0;

  get fianca(): number {
    return Math.round((FIANCA[this.preso] * (1 + 0.25 * Math.min(4, this.ficha))) / 100) * 100;
  }

  /** O que fazer atrás das grades. */
  menu(): void {
    const { ctx } = this;
    const { wallet, hud } = ctx;
    const horas = PENA[this.preso];
    const f = this.fianca;
    ctx.escolha.open('NA CELA', `Você foi preso. Dinheiro no bolso: ${brl(wallet.cents)}.`, [
      {
        nome: `Pagar a fiança: ${brl(f)}`,
        detalhe: wallet.cents >= f ? 'Sai agora, mas a ficha fica suja' : 'Você não tem esse dinheiro',
        cor: wallet.cents >= f ? '#2f8f3a' : '#8a8f96',
        botao: 'Pagar',
        faz: () => {
          if (!wallet.pay(f)) return hud.toast('Escrivão: "Sem o dinheiro todo, não tem conversa."', 4);
          this.ficha++;
          this.sai('Você pagou a fiança', `Livre, mas com a ficha suja (${this.ficha} ${this.ficha > 1 ? 'passagens' : 'passagem'}). A Doutora Salete, na delegacia, limpa. Concurso da polícia só com a ficha limpa.`);
        },
      },
      {
        nome: `Cumprir a pena: ${horas} horas`,
        detalhe: 'O tempo passa e você sai com a ficha limpa',
        cor: '#1f6f8f',
        botao: 'Cumprir',
        faz: () => {
          ctx.clock.advance(horas * 60);
          const { needs } = ctx;
          if (needs) {
            needs.fome = Math.max(40, Math.min(70, needs.fome));
            needs.sede = Math.max(50, Math.min(75, needs.sede));
            needs.energia = Math.max(needs.energia, 70);
            needs.add('higiene', -horas);
            needs.add('diversao', -horas);
          }
          this.ficha = 0;
          this.fama(REPUTACAO.pena);
          this.m.pulou();
          this.sai(`Você cumpriu ${horas} horas de pena...`, 'Pena cumprida: sua ficha está limpa. Vida nova!');
        },
      },
      { nome: 'Ficar aqui pensando', detalhe: 'As grades abrem este quadro de novo', cor: '#8a5a8a', botao: 'Esperar', faz: () => undefined },
    ]);
  }

  private sai(texto: string, aviso: string): void {
    this.preso = 0;
    this.barraEm = 0;
    this.m.interiores.sai(texto);
    window.setTimeout(() => this.ctx.hud.toast(aviso, 7), 1500);
  }

  /** No balcão da delegacia: ver a ficha e, se estiver suja, chamar a advogada. */
  noBalcao(): Action[] {
    const { ctx } = this;
    return [{
      label: 'Minha ficha',
      run: () => {
        const custa = this.ficha ? ADVOGADA[0] + ADVOGADA[1] * (this.ficha - 1) : 0;
        ctx.escolha.open('MINHA FICHA', this.ficha ? `Ficha suja: ${this.ficha} ${this.ficha > 1 ? 'passagens' : 'passagem'}. Fama no bairro: ${fama(this.reputacao).toLowerCase()}.` : `Ficha limpa. Fama no bairro: ${fama(this.reputacao).toLowerCase()}.`, [
          this.ficha
            ? {
                nome: `Doutora Salete, advogada: ${brl(custa)}`, detalhe: 'Limpa a ficha agora. (Cumprir uma pena também limpa.)', cor: '#2f8f3a', botao: 'Contratar',
                faz: () => {
                  if (!ctx.wallet.pay(custa)) return ctx.hud.toast('Doutora Salete: "Junta o dinheiro e me procura aqui mesmo."', 4);
                  this.ficha = 0;
                  this.fama(REPUTACAO.advogada);
                  ctx.audio.oneShot('estrela', ctx.player.position);
                  ctx.hud.toast('Doutora Salete: "Pronto, ficha limpa. Agora vê se não volta aqui, hein?"', 6);
                },
              }
            : { nome: 'Nada consta', detalhe: 'Com a ficha limpa, qualquer emprego está aberto', cor: '#2f8f3a', botao: 'Ótimo', faz: () => undefined },
        ]);
      },
    }];
  }

  // ------------------------------------------------------------ cada quadro

  update(dt: number): void {
    const { ctx, m } = this;
    this.tela.update(dt);
    if (dt <= 0) return;
    this.policia.armado = this.arsenal.sacada;
    this.arsenal.update(dt, !this.cena && !this.preso && !this.escolhendo && !this.lendo);
    this.roubo.update(dt);
    this.bonde.update(dt);
    this.loja.update(dt);
    if (!m.interiores.dentro) this.atropela.update(dt);
    if (!this.bonde.missao) this.bonde.painel.mostra(this.loja.tela);
    const { clock } = ctx;
    // o tempo pulou (dormiu, viajou): a polícia cansou de procurar
    const passou = clock.minutes - this.relogio;
    this.relogio = clock.minutes;
    if (passou > 45 && this.nivel && !this.cena && !ocupado()) this.solta();
    if (clock.day !== this.dia) {
      if (clock.day > this.dia && !this.nivel) this.reputacao = Math.min(Math.max(REPUTACAO.comeco, this.reputacao), this.reputacao + REPUTACAO.porDia * (clock.day - this.dia));
      this.dia = clock.day;
    }
    if (this.cena) return this.cena.update(dt);
    if (this.preso) return this.naCela(dt);

    const eu = this.eu();
    this.largado(eu);
    for (const d of [...this.denuncias]) {
      d.em -= dt;
      if ((d.avisa -= dt) <= 0 && !this.nivel) {
        d.avisa = 1e9;
        ctx.hud.toast('Foram ligar pra polícia no orelhão. Suma daqui!', 4);
      }
      if (d.em > 0) continue;
      this.denuncias.splice(this.denuncias.indexOf(d), 1);
      this.sobe(this.nivel ? this.nivel : d.nivel, d.onde);
    }
    // pintou de outra cor: ninguém reconhece mais
    for (const [v, r] of this.roubados) if (r.quente && v.cor !== r.cor) {
      r.quente = false;
      ctx.hud.toast('De cor nova, a polícia não reconhece mais esse carro.', 5);
    }
    if (!this.nivel && !this.calmo) this.passeando(dt, eu);
    if (this.fixo) {
      this.nivel = this.fixo;
      this.sumido = 0;
      this.ultimo.set(eu.x, eu.y, eu.z);
    }
    if (eu.some) {
      // lá dentro ninguém o vê, e a rua não existe
      this.visto = false;
      if (this.nivel) this.despista(dt * 1.4);
      return;
    }
    if (!this.nivel && !this.policia.viaturas.length && !this.policia.oficiais.length) return void (this.visto = false);
    const { visto, pegou } = this.policia.update(dt, this.nivel, eu, this.ultimo);
    if (!this.nivel) return void (this.visto = false);
    this.visto = visto;
    if (visto) {
      this.ultimo.set(eu.x, eu.y, eu.z);
      this.sumido = this.apontam = 0;
      this.barraEm = clock.minutes + 4;
      // quanto mais tempo foge na cara deles, mais gente vem (até três estrelas)
      this.fugindo += dt;
      if (this.nivel < 3 && this.fugindo > 45) this.sobe(this.nivel + 1);
      // bateu na viatura
      const v = eu.dirige;
      if (v && performance.now() - this.bateuEm > 7000 && Math.abs(v.speed) > 5 && this.policia.viaturas.some((q) => q.longe(eu) < v.spec.half[2] + 2.5)) {
        this.bateuEm = performance.now();
        this.sobe(this.nivel + 1);
      }
    } else if ((this.apontam -= dt) > 0) this.ultimo.set(eu.x, eu.y, eu.z);
    else {
      // correndo de carro com três estrelas, o rádio avisa para que lado ele vai (as estrelas continuam apagando)
      const v = eu.dirige;
      if (v && this.nivel >= 3 && v.speed > 6 && (this.radio -= dt) <= 0) {
        this.radio = 3.5;
        this.ultimo.set(eu.x + Math.sin(v.heading) * v.speed * 2.5, eu.y, eu.z + Math.cos(v.heading) * v.speed * 2.5);
      }
      this.despista(dt);
    }
    if (pegou && !this.cena && (!ctx.player.anchor || m.garage.driving)) this.prende();
  }

  private despista(dt: number): void {
    this.sumido += dt;
    if (this.sumido < SOME_EM[this.nivel]) return;
    if (this.nivel > 1) this.ctx.radio?.conta('fuga', this.ultimo);
    this.nivel = 0;
    this.sumido = 0;
    this.ctx.hud.toast(this.arsenal.tem.size ? 'Você despistou a polícia!' : 'Você despistou a polícia! O povo fala que na Vila do Morro tem serviço para quem dirige assim. O Cadim, seu vizinho, conhece alguém lá.', this.arsenal.tem.size ? 4 : 8);
    this.ctx.audio.oneShot('estrela', this.ctx.player.position);
  }

  /** Rodando num carro roubado: a viatura que passa pode reconhecer. */
  private passeando(dt: number, eu: ReturnType<Crime['eu']>): void {
    const v = eu.dirige;
    if (!v || !this.roubados.get(v)?.quente || (this.reconhece -= dt) > 0) return;
    this.reconhece = 1.2;
    const quem = this.policia.quemPassa({ ...eu, dirige: false });
    if (!quem || Math.hypot(quem.group.position.x - eu.x, quem.group.position.z - eu.z) > 26 || Math.random() > 0.45) return;
    this.policia.assume(quem);
    this.ctx.hud.toast('A viatura reconheceu o carro roubado!', 4);
    this.sobe(v.modeloId === 'viatura' ? 3 : 1, new THREE.Vector3(eu.x, eu.y, eu.z));
  }

  private naCela(dt: number): void {
    const { m, ctx } = this;
    const p = m.interiores.dentro;
    // (o jogo salvo não guarda quem está dentro de um prédio: volta para a cela)
    if (!p) {
      if (!ocupado()) this.praCela(this.preso);
      return;
    }
    if (!this.celas.has(p)) {
      this.celas.add(p);
      const { W, D } = p.o;
      p.ponto('Grades', W / 2 - 1.5, 1.1, -D + 2.6, 1.6, () => (this.preso ? [{ label: 'Falar com o escrivão', run: () => this.menu() }] : []));
    }
    if (this.menuEm > 0 && (this.menuEm -= dt) <= 0 && !ctx.escolha.isOpen) this.menu();
  }

  // ------------------------------------------------------------ tela e jogo salvo

  /** Para a tela: estrelas acesas e se estão piscando (ninguém está vendo). */
  get estrelas(): { n: number; some: boolean } {
    return { n: this.nivel, some: this.nivel > 0 && !this.visto };
  }
  /** Linhas da tela de pausa. */
  contas(): { texto: string; grave: boolean }[] {
    const b = this.bonde;
    const dele = b.entrou ? [{ texto: `Bonde do Mirante: ${b.cargo}, respeito ${b.respeito}`, grave: false }] : [];
    if (!this.ficha && this.reputacao === REPUTACAO.comeco) return dele;
    return [...dele, { texto: `Fama no bairro: ${fama(this.reputacao).toLowerCase()}`, grave: this.reputacao < REPUTACAO.fiado }, ...(this.ficha ? [{ texto: 'Ficha suja na polícia', grave: true }] : [])];
  }

  /** Os veículos roubados: precisa voltar antes da parte dos veículos, que põe cada um no lugar. */
  readonly carros = {
    guarda: (): Dados => ({ lista: [...this.roubados].map(([v, r]) => [v.id, v.modeloId, r.cor, r.quente]) }),
    volta: (d: Dados): void => {
      this.roubo.larga();
      for (const v of [...this.roubados.keys()]) this.some(v);
      for (const q of lista(d.lista).slice(0, 3)) {
        const [id, modelo, cor, quente] = lista(q);
        if (typeof id !== 'string' || !/^roubado\d$/.test(id) || typeof modelo !== 'string' || !Object.hasOwn(MODELOS, modelo) || typeof cor !== 'string' || !/^#[0-9a-f]{6}$/i.test(cor) || this.m.garage.list.some((v) => v.id === id)) continue;
        this.roubo.nasce(modelo as NomeFeito, cor, new THREE.Vector3(-2.4, 0.3, 40), 0, quente === true, id);
      }
    },
  };

  guarda(): Dados {
    return { fama: Math.round(this.reputacao * 10) / 10, ficha: this.ficha, preso: this.preso, chave: this.sabeAChave, leu: this.explicou, vendas: [this.vendas.dia, this.vendas.n], armas: this.arsenal.guarda(), bonde: this.bonde.guarda(), lojas: this.loja.guarda() };
  }
  volta(d: Dados): void {
    this.solta();
    this.atropela.limpa();
    this.cena?.larga();
    this.cena = null;
    this.reputacao = num(d.fama, REPUTACAO.comeco, 0, 100);
    this.ficha = inteiro(d.ficha, 0, 0, 99);
    this.preso = inteiro(d.preso, 0, 0, 5);
    this.sabeAChave = d.chave === true;
    this.explicou = this.ensinou = d.leu === true;
    const [dia, n] = lista(d.vendas);
    this.vendas = { dia: inteiro(dia, -1), n: inteiro(n, 0, 0, 9) };
    this.dia = this.ctx.clock.day;
    this.relogio = this.ctx.clock.minutes;
    this.menuEm = 1.6;
    this.bonde.volta(dados(d.bonde));
    this.loja.volta(dados(d.lojas));
    this.arsenal.volta(typeof d.armas === 'object' && d.armas ? (d.armas as Dados) : undefined);
  }
}
