import * as THREE from 'three';
import { GOLPES, poseDeBriga } from '../crime/armas/golpes';
import { inteiro, lista, type Dados } from '../core/Salvo';
import { vibra } from '../core/Vibra';
import { SENTADO, type CharacterModel } from '../player/CharacterModel';
import type { PoseAnchor } from '../player/Player';
import { TelaDoEsporte, type BotaoDoJogo } from '../ui/Esporte';
import { ocupado, paga } from '../world/comercio/util';
import type { Planta } from '../world/servicos/Planta';
import { ACADEMIA, APARELHOS, DIA, DIAS_DO_MES, GOLPES_NOVOS, MES, SERIES, type Aparelho } from './dados';
import type { Corpo } from './Corpo';
import type { PropCtx } from '../interaction/props';
import { brl } from '../economy/Wallet';

const { clamp, lerp } = THREE.MathUtils;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const onda = (k: number) => 0.5 - 0.5 * Math.cos(clamp(k, 0, 1) * Math.PI * 2);

/** Um aparelho pronto para usar (tudo já nas medidas do jogo). */
export interface Estacao {
  aparelho: Aparelho;
  p: Planta;
  /** Banco (altura do assento), lona da esteira ou onde os pés ficam, e para onde se olha. */
  pos: THREE.Vector3;
  yaw: number;
  sai: THREE.Vector3;
  /** De onde a câmera vê o treino. */
  olho: THREE.Vector3;
  alvo: THREE.Vector3;
  /** A barra que vai na mão, ou o saco pendurado. */
  coisa?: THREE.Object3D;
}

const RITMO = 24;
const PES: BotaoDoJogo[] = [
  { id: 'e', nome: 'Esquerda', teclas: ['KeyA', 'ArrowLeft'], letra: 'A', grande: true },
  { id: 'd', nome: 'Direita', teclas: ['KeyD', 'ArrowRight'], letra: 'D', grande: true },
];
const SOCOS: BotaoDoJogo[] = [
  { id: 's0', nome: 'Direto', teclas: ['Digit1', 'KeyJ'], letra: '1' },
  { id: 's1', nome: 'Cruzado', teclas: ['Digit2', 'KeyK'], letra: '2' },
  { id: 's2', nome: 'Gancho', teclas: ['Digit3', 'KeyL'], letra: '3' },
  { id: 's4', nome: 'Chute', teclas: ['Digit4', 'KeyI'], letra: '4' },
];

/** O treino em andamento na academia: os três jeitos de treinar, a pose, a câmera e a matrícula. */
export class Treino {
  readonly tela: TelaDoEsporte;
  e: Estacao | null = null;
  private ancora: PoseAnchor | null = null;
  private t = 0;
  private olho = V();
  private alvo = V();
  private corta = true;
  private lente = 0;
  private fimT = -1;
  /** Matrícula: já fez a aula de graça, o dia pago e até que dia vale o mês. */
  gratis = false;
  diaPago = -1;
  mesAte = -1;
  private viu = new Set<string>();

  // levantar peso
  private marca = 0;
  faixa: [number, number] = [0.4, 0.64];
  private feitas = 0;
  private erros = 0;
  private rep = 1;
  private treme = 0;
  // correr e pedalar
  private v = 0;
  private quer = '';
  private naZona = 0;
  private giro = 0;
  // saco
  private seq: number[] = [];
  private fase: 'mostra' | 'faz' | 'espera' = 'espera';
  private i = 0;
  private rodada = 0;
  private faseT = 0;
  private golpe = -1;
  private golpeK = 0;
  private bateu = false;
  private balanco = V();
  private vBalanco = V();


  constructor(private pega: () => PropCtx, private corpo: Corpo, touch: boolean) {
    this.tela = new TelaDoEsporte(touch);
  }
  get ctx(): PropCtx {
    return this.pega();
  }
  get ativo(): boolean {
    return !!this.e;
  }

  // ------------------------------------------------------------ matrícula

  get pago(): boolean {
    const { day } = this.ctx.clock;
    return this.diaPago === day || day <= this.mesAte;
  }
  /** Conversa com o Mestre: explica, matricula e diz como o corpo está. */
  mestre(): void {
    const { ctx, corpo } = this;
    const { day } = ctx.clock;
    const fala = (t: string) => ctx.hud.toast(`${ACADEMIA.dono}: "${t}"`, 6);
    const compra = (preco: number, faz: () => void, t: string) => () => {
      if (!paga(ctx, ACADEMIA.dono, preco)) return;
      faz();
      ctx.audio.oneShot('moeda', ctx.player.feet());
      fala(t);
    };
    if (!this.gratis) {
      return ctx.escolha!.open(ACADEMIA.nome, `${ACADEMIA.dono}: "Opa! Primeira vez aqui? Funciona assim: peso faz músculo e deixa o soco mais forte. Esteira e bicicleta dão fôlego e queimam gordura. No saco, eu ensino golpe. O corpo aguenta ${SERIES} séries por dia; depois, só amanhã. E coma direito: sem comida o músculo vai embora, e comida demais vira barriga."`, [
        { nome: 'Fazer a primeira aula', detalhe: 'De graça, hoje o dia todo', cor: '#2f9a55', botao: 'Bora!', faz: () => {
          this.gratis = true;
          this.diaPago = day;
          fala('Isso! Escolha qualquer aparelho e chegue perto. Eu explico na hora.');
        } },
      ]);
    }
    const quanto = corpo.cansado ? 'Hoje já deu, o músculo cresce é descansando.' : `Ainda aguenta ${SERIES - corpo.series} ${SERIES - corpo.series === 1 ? 'série' : 'séries'} hoje.`;
    const ate = this.mesAte - day;
    ctx.escolha!.open(ACADEMIA.nome, `${ACADEMIA.dono}: "${this.pago ? quanto : 'Quem treina todo dia sai mais barato no mês!'}"${ate >= 0 ? ` (mensalidade: ${ate ? `faltam ${ate + 1} dias` : 'último dia'})` : ''}`, [
      ...(this.pago ? [] : [{ nome: 'Pagar o dia', detalhe: brl(DIA), cor: '#e0a02a', botao: 'Pagar', faz: compra(DIA, () => (this.diaPago = day), 'Pode usar tudo hoje. Bora crescer!') }]),
      ...(day <= this.mesAte ? [] : [{ nome: 'Pagar o mês', detalhe: `${brl(MES)}, vale ${DIAS_DO_MES} dias`, cor: '#2f9a55', botao: 'Pagar', faz: compra(MES, () => (this.mesAte = day + DIAS_DO_MES - 1), 'Matriculado! Agora não tem desculpa pra faltar.') }]),
      { nome: 'Como está o meu corpo?', detalhe: 'Peso, músculo, fôlego e golpes', cor: '#2c63b8', botao: 'Ver', faz: () => this.ficha() },
    ]);
  }
  /** O que falta para o próximo golpe. */
  private get proximo(): string {
    const g = GOLPES_NOVOS[this.corpo.golpes];
    if (!g) return 'Já sabe todos os golpes.';
    const n = g.treinos - this.corpo.noSaco;
    return `Próximo: ${g.nome} (${n === 1 ? 'falta 1 treino bom' : `faltam ${n} treinos bons`} no saco).`;
  }
  ficha(): void {
    const { corpo: c, ctx } = this;
    const barra = (v: number) => `${'●'.repeat(Math.round(v / 10))}${'○'.repeat(10 - Math.round(v / 10))}`;
    const diz = { magro: 'Tá magrinho! Come mais e pega peso.', normal: 'Corpo de quem trabalha. Dá pra melhorar!', forte: 'Olha o tamanho desse braço!', gordo: 'Bora pra esteira gastar essa barriga.' }[c.fisico];
    const linha = (nome: string, detalhe: string, cor: string) => ({ nome, detalhe, cor, botao: 'Ok', faz: () => undefined });
    ctx.escolha!.open('Meu corpo', `${c.peso.toFixed(1).replace('.', ',')} kg, corpo ${c.fisico}. ${ACADEMIA.dono}: "${diz}"`, [
      linha('Músculo', barra(c.musculo), '#c8501e'),
      linha('Gordura', barra(c.gordura), '#e0a02a'),
      linha('Fôlego', barra(c.folego), '#2f8fc8'),
      linha(`Golpes novos: ${c.golpes} de 3`, this.proximo, '#7a3fb0'),
    ]);
  }

  /** O que dá para fazer na frente de um aparelho. */
  acoes(e: Estacao): { label: string; run: () => void }[] {
    if (ocupado() || this.e) return [];
    return [{ label: APARELHOS[e.aparelho].acao, run: () => this.tenta(e) }];
  }
  private tenta(e: Estacao): void {
    const { ctx, corpo } = this;
    const fala = (t: string) => ctx.hud.toast(`${ACADEMIA.dono}: "${t}"`, 5);
    if (!this.pago) return this.gratis ? fala(`Epa! Primeiro acerta comigo: ${brl(DIA)} o dia ou ${brl(MES)} o mês.`) : this.mestre();
    if (corpo.cansado && !corpo.imortal) return fala('Chega por hoje! Músculo cresce é descansando. Volte amanhã.');
    if (ctx.needs && (ctx.needs.energia < 12 || ctx.needs.fome < 8)) return fala('Desse jeito tu desmaia! Vai comer e descansar primeiro.');
    const d = APARELHOS[e.aparelho];
    if (this.viu.has(e.aparelho)) return this.comeca(e);
    ctx.escolha!.open(d.nome, `${ACADEMIA.dono}: "${d.ensina}"`, [{ nome: 'Entendi, vamos!', cor: '#2f9a55', botao: 'Começar', faz: () => {
      this.viu.add(e.aparelho);
      this.comeca(e);
    } }]);
  }

  // ------------------------------------------------------------ a série

  comeca(e: Estacao): void {
    const { ctx } = this;
    this.e = e;
    this.t = this.marca = this.feitas = this.erros = this.treme = this.v = this.naZona = this.giro = this.rodada = 0;
    this.rep = 1;
    this.quer = '';
    this.golpe = this.fimT = -1;
    this.corta = true;
    this.ancora = { kind: e.aparelho === 'supino' ? 'lie' : 'sit', pos: e.pos.clone(), yaw: e.yaw, exit: e.sai.clone(), locked: true, cena: () => (this.e ? { poe: (r, m, l, dt) => this.poe(r, m, l, dt), mira: () => e.alvo.clone() } : null), onExit: () => (ctx.ix.locked = null) };
    ctx.player.takePose(this.ancora);
    const peso = e.aparelho === 'supino' || e.aparelho === 'rosca';
    this.tela.abre({
      modo: e.aparelho === 'esteira' || e.aparelho === 'bicicleta' ? 'ritmo' : 'treino', times: null, sair: () => this.acaba(true),
      botoes: peso ? [{ id: 'a', nome: e.aparelho === 'supino' ? 'Levantar' : 'Puxar', teclas: ['Space', 'Enter', 'KeyE'], letra: 'Espaço', grande: true }] : e.aparelho === 'saco' ? SOCOS : PES,
    });
    if (peso) this.sorteia();
    if (e.aparelho === 'saco') {
      this.fase = 'espera';
      this.faseT = 1;

    }
    this.tela.grita('Valendo!');
  }
  private sorteia(): void {
    const larga = lerp(0.27, 0.19, this.corpo.musculo / 100);
    const a = 0.26 + Math.random() * (0.6 - larga);
    this.faixa = [a, a + larga];
  }
  private som(s: 'bump' | 'bip' | 'estrela' | 'erro' | 'click'): void {
    this.ctx.audio.oneShot(s, this.e!.pos);
  }

  update(dt: number): void {
    const { e, tela } = this;
    if (!e) return;
    // levaram o personagem daqui (desmaiou, foi preso)
    if (this.ctx.player.anchor !== this.ancora) return this.fecha();
    if (!dt) return;
    this.t += dt;
    tela.update(dt);
    if (this.fimT >= 0) {
      if ((this.fimT -= dt) <= 0) this.fecha();
    } else if (e.aparelho === 'saco') this.noSaco(dt);
    else if (e.aparelho === 'supino' || e.aparelho === 'rosca') this.noPeso(dt);
    else this.noRitmo(dt);
    tela.limpa();
  }

  private noPeso(dt: number): void {
    const { tela } = this;
    this.rep = Math.min(1, this.rep + dt / 0.95);
    this.treme = Math.max(0, this.treme - dt * 1.6);
    // a marca vai e volta, mais depressa a cada levantada
    this.marca += dt / (0.98 - this.feitas * 0.028);
    const m = this.marca % 2;
    const f = m < 1 ? m : 2 - m;
    tela.regua({ nome: `${this.feitas + this.erros} de 10`, f, faixas: [this.faixa] });
    tela.barras([{ nome: 'Certas', f: this.feitas / 10, cor: '#3fc06a' }, { nome: 'Erros', f: this.erros / 4, cor: '#ff6a4a' }]);
    tela.dica('Aperte quando a marca passar no verde.');
    if (!tela.apertou('a') || this.rep < 0.55) return;
    if (f >= this.faixa[0] - 0.015 && f <= this.faixa[1] + 0.015) {
      this.feitas++;
      this.rep = 0;
      this.som('bip');
      vibra(0.25, 40);
    } else {
      this.erros++;
      this.treme = 1;
      this.rep = 0.3;
      this.som('bump');
      tela.grita(['Tremeu!', 'Quase!', 'Calma!'][this.erros % 3], '#ff8a5a');
    }
    this.sorteia();
    if (this.erros >= 4 || this.feitas + this.erros >= 10) this.acaba(false, this.feitas / 10);
  }

  private noRitmo(dt: number): void {
    const { tela } = this;
    for (const q of ['e', 'd']) {
      if (!tela.apertou(q)) continue;
      if (this.quer && this.quer !== q) this.v = Math.max(0, this.v - 0.09);
      else this.v += 0.145;
      this.quer = q === 'e' ? 'd' : 'e';
    }
    if (this.v > 1) {
      this.v = 0.3;
      this.som('erro');
      tela.grita(this.e!.aparelho === 'esteira' ? 'Tropeçou!' : 'Escapou o pé!', '#ff8a5a');
    }
    this.v = Math.max(0, this.v - dt * 0.4);
    const [a, b] = [0.42, 0.78];
    if (this.v >= a && this.v <= b) this.naZona += dt;
    this.giro += this.v * dt * 11;
    tela.regua({ nome: 'Ritmo', f: this.v, faixas: [[a, b]] });
    tela.barras([{ nome: 'Bem feito', f: this.naZona / 17, cor: '#3fc06a' }]);
    tela.tempo(`${Math.max(0, Math.ceil(RITMO - this.t))} s`);
    tela.brilha(this.quer || 'e');
    tela.dica('Esquerda, direita, esquerda, direita... no ritmo, sem parar.');
    if (this.t >= RITMO) this.acaba(false, Math.min(1, this.naZona / 17));
  }

  private noSaco(dt: number): void {
    const { tela, e } = this;
    this.faseT -= dt;
    if (this.golpe >= 0) {
      this.golpeK += dt / (GOLPES[this.golpe].dura * 1.15);
      if (!this.bateu && this.golpeK >= 0.42) {
        this.bateu = true;
        this.ctx.audio.arma('soco', e!.pos);
        vibra(0.4, 50);
        const s = Math.sin(e!.yaw);
        const c = Math.cos(e!.yaw);
        const f = this.golpe === 4 ? 3.4 : 1.6 + this.golpe * 0.5;
        this.vBalanco.x += c * f;
        this.vBalanco.z -= s * f;
      }
      if (this.golpeK >= 1) this.golpe = -1;
    }
    const n = this.seq.length;
    tela.barras([{ nome: `Sequência ${Math.min(3, this.rodada + 1)} de 3`, f: this.rodada / 3, cor: '#3fc06a' }, { nome: 'Erros', f: this.erros / 3, cor: '#ff6a4a' }]);
    if (this.fase === 'espera') {
      tela.dica('Olhe os botões que acendem...');
      tela.brilha(null);
      if (this.faseT > 0) return;
      if (this.rodada >= 3) return this.acaba(false, 1 - this.erros * 0.08);
      const alvo = 3 + this.rodada + (this.corpo.golpes >= 2 ? 1 : 0);
      if (!n) this.seq = Array.from({ length: alvo }, () => Math.floor(Math.random() * 4));
      [this.fase, this.i, this.faseT] = ['mostra', 0, 0];
      return;
    }
    if (this.fase === 'mostra') {
      if (this.faseT > 0) return void (this.faseT < 0.18 && tela.brilha(null));
      if (this.i < n) {
        const b = SOCOS[this.seq[this.i++]];
        tela.brilha(b.id);
        tela.dica(`${ACADEMIA.dono}: "${b.nome}!"`);
        this.som('click');
        this.faseT = 0.72;
        return;
      }
      [this.fase, this.i] = ['faz', 0];
      tela.grita('Sua vez!');
      return;
    }
    tela.dica(`Repita na mesma ordem: ${this.i} de ${n}`);
    const k = SOCOS.findIndex((b) => tela.apertou(b.id));
    if (k < 0) return;
    this.golpe = Number(SOCOS[k].id[1]);
    this.golpeK = 0;
    this.bateu = false;
    if (k === this.seq[this.i]) {
      this.i++;
      if (this.i < n) return;
      this.rodada++;
      this.seq = [];
      this.som('estrela');
      tela.grita(this.rodada < 3 ? 'Boa!' : 'Arrasou!');
      [this.fase, this.faseT] = ['espera', 1.3];
    } else {
      this.erros++;
      this.som('erro');
      tela.grita('Errou a ordem!', '#ff8a5a');
      if (this.erros >= 3) return this.acaba(false, this.rodada / 3);
      [this.fase, this.faseT] = ['espera', 1.4];
    }
  }

  /** Terminou (ou parou no meio, sem ganhar nada). */
  private acaba(parou: boolean, bem = 0): void {
    const { e, tela, ctx, corpo } = this;
    if (!e || this.fimT >= 0) return;
    if (parou) return this.fecha();
    tela.regua(null);
    tela.brilha(null);
    tela.dica('');
    const { texto, golpe } = corpo.treinou(e.aparelho, e.aparelho === 'saco' && this.rodada >= 3 ? Math.max(bem, 0.7) : bem, this.rodada >= 3);
    const n = ctx.needs;
    if (n) (n.add('energia', -7), n.add('sede', -11), n.add('fome', -5), n.add('higiene', -11), n.add('calor', 8), n.add('diversao', 5));
    ctx.clock.advance(15);
    ctx.paqueras?.treinou(e.aparelho, bem);
    this.som(bem >= 0.7 ? 'estrela' : 'bip');
    tela.grita(golpe ? `Golpe novo: ${golpe}!` : bem >= 0.9 ? 'Perfeito!' : bem >= 0.6 ? 'Muito bom!' : bem >= 0.3 ? 'Boa!' : 'Valeu o esforço');
    ctx.hud.toast(golpe ? `${ACADEMIA.dono}: "Aprendeu ${golpe}! Na rua, continue apertando o soco que ele sai no fim." ${texto}.` : `${texto}. ${corpo.cansado ? 'Cansou: agora só amanhã.' : `Série ${corpo.series} de ${SERIES} hoje.`}`, 7);
    this.fimT = 2.2;
  }
  private fecha(): void {
    const { e, ctx } = this;
    this.tela.fecha();
    this.e = null;
    if (!e) return;
    ctx.player.look.aperta = null;
    if (ctx.player.anchor === this.ancora) ctx.player.standUp();
    this.ancora = null;
    this.descansa(e);
  }
  /** A barra volta para o suporte. */
  private descansa(e: Estacao): void {
    const c = e.coisa;
    const q = c?.userData.casa as { p: THREE.Vector3; q: THREE.Quaternion } | undefined;
    if (c && q) (c.position.copy(q.p), c.quaternion.copy(q.q));
  }

  /** O saco balança e para, com ou sem treino. */
  balanca(saco: THREE.Object3D, dt: number): void {
    const { balanco: b, vBalanco: v } = this;
    if (b.lengthSq() + v.lengthSq() < 1e-6) return;
    const k = Math.min(dt, 0.05);
    v.addScaledVector(b, -14 * k).multiplyScalar(Math.exp(-1.5 * k));
    b.addScaledVector(v, k).clampLength(0, 0.55);
    saco.rotation.set(-b.x, 0, -b.z);
  }

  // ------------------------------------------------------------ a pose

  private poe(root: THREE.Object3D, modelo: THREE.Object3D, m: CharacterModel, dt: number): void {
    const e = this.e!;
    const { pos, yaw } = e;
    // 0 a 1 a cada levantada: desce e sobe
    const k = onda(this.rep) * (1 - this.treme * 0.4);
    const tr = this.treme * Math.sin(this.t * 38) * 0.018;
    m.aperta = [1, 1];
    if (e.aparelho === 'supino') {
      root.position.set(pos.x + Math.sin(yaw) * 0.95, pos.y + 0.13, pos.z + Math.cos(yaw) * 0.95);
      modelo.rotation.set(-Math.PI / 2, yaw, 0);
      m.pose('supino', dt, () => {
        m.deita();
        m.legL.rotation.set(0.12, 0, -0.3);
        m.legR.rotation.set(0.12, 0, 0.3);
        m.kneeL.rotation.x = m.kneeR.rotation.x = 1.42;
        m.footL.rotation.x = m.footR.rotation.x = 0;
        m.head.rotation.x = 0.1;
        const z = lerp(0.53, 0.2, k) + tr;
        m.pega([0.31, 1.28, z], [-0.31, 1.28, z + tr * 2]);
      });
      this.segura(m, root);
    } else if (e.aparelho === 'rosca') {
      root.position.copy(pos);
      modelo.rotation.set(0, yaw, 0);
      m.pose('rosca', dt, () => {
        m.solta();
        m.legL.rotation.z = -0.12;
        m.legR.rotation.z = 0.12;
        m.footL.rotation.z = 0.12;
        m.footR.rotation.z = -0.12;
        m.spine.rotation.x = -0.05 - this.treme * 0.12;
        m.head.rotation.x = 0.06;
        const a = 0.25 + k * 1.95;
        m.pega([0.2, 1.1 - 0.3 * Math.cos(a), 0.05 + 0.3 * Math.sin(a) + tr], [-0.2, 1.1 - 0.3 * Math.cos(a) + tr, 0.05 + 0.3 * Math.sin(a)]);
      });
      this.segura(m, root);
    } else if (e.aparelho === 'esteira') {
      root.position.copy(pos);
      modelo.rotation.set(0, yaw, 0);
      const v = this.v * 5.4;
      m.aperta = null;
      m.pose(v > 0.4 ? 'esteira' : 'parado', dt, () => (v > 0.4 ? m.anda(v * dt, v) : m.idle(this.t)));
    } else if (e.aparelho === 'bicicleta') {
      root.position.set(pos.x, pos.y - SENTADO, pos.z);
      modelo.rotation.set(0, yaw, 0);
      const a = this.giro * 0.8;
      const pe = (q: number): [number, number] => [-0.62 - Math.cos(q) * 0.16, 0.14 + Math.sin(q) * 0.16];
      const [l, r] = [pe(a), pe(a + Math.PI)];
      m.pose('bicicleta', dt, () => m.monta({ pes: [[0.11, l[0], l[1]], [-0.11, r[0], r[1]]], maos: [[0.2, 0.36, 0.5], [-0.2, 0.36, 0.5]], tronco: 0.26 }));
      const ped = e.coisa;
      if (ped) ped.rotation.x = -a;
    } else {
      root.position.copy(pos);
      modelo.rotation.set(0, yaw, 0);
      m.pose('saco', dt, () => {
        m.idle(this.t);
        poseDeBriga(m, this.golpe, this.golpeK, 1, 0);
      });
    }
  }
  /** A barra fica no meio das duas mãos. */
  private segura(m: CharacterModel, root: THREE.Object3D): void {
    const c = this.e!.coisa;
    if (!c) return;
    root.updateMatrixWorld(true);
    const [a, b] = [m.palma('esquerda'), m.palma('direita')];
    c.position.copy(a).lerp(b, 0.5);
    c.quaternion.setFromUnitVectors(V(1, 0, 0), a.sub(b).normalize());
  }

  /** Depois da câmera do jogo. Diz se largou dela agora (volta de uma vez para trás do personagem). */
  camera(c: THREE.PerspectiveCamera, dt: number): boolean {
    const { e } = this;
    if (!e) {
      if (!this.lente) return false;
      c.fov = this.lente;
      this.lente = 0;
      c.updateProjectionMatrix();
      return true;
    }
    this.lente ||= c.fov;
    const vai = V(Math.sin(this.t * 0.25) * 0.12, Math.sin(this.t * 0.4) * 0.03, 0);
    const k = this.corta ? 1 : Math.min(1, dt * 4);
    this.corta = false;
    // (tela em pé: mais longe, para caber)
    const longe = c.aspect < 1 ? 1.12 : 1;
    this.olho.lerp(e.olho.clone().sub(e.alvo).multiplyScalar(longe).add(e.alvo).add(vai), k);
    this.alvo.lerp(e.alvo, k);
    c.position.copy(this.olho);
    c.lookAt(this.alvo);
    c.fov = c.aspect < 1 ? 74 : 50;
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    return false;
  }

  guarda(): Dados {
    return { gratis: this.gratis, diaPago: this.diaPago, mesAte: this.mesAte, viu: [...this.viu] };
  }
  volta(d: Dados): void {
    if (this.e) this.fecha();
    this.gratis = d.gratis === true;
    this.diaPago = inteiro(d.diaPago, -1, -1);
    this.mesAte = inteiro(d.mesAte, -1, -1);
    this.viu = new Set(lista(d.viu).filter((q): q is string => typeof q === 'string' && q in APARELHOS));
  }
}
