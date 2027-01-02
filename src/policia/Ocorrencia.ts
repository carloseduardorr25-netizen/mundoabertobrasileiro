import * as THREE from 'three';
import type { Corpo } from '../crime/armas/Arsenal';
import { SENSIVEIS } from '../crime/armas/dados';
import { pontoLivre } from '../crime/faccao/lugar';
import { Membro, type Rival } from '../crime/faccao/Membro';
import type { Mundo } from '../noite/mundo';
import { meioDaCalcada, naVia, trechoLimpo } from '../rua/gente';
import { freguesLook } from '../world/comercio/gente';
import { ocupado, sorteia } from '../world/comercio/util';
import { Bandido, visualDeBandido, type P2 } from './Bandido';
import { SE_ENTREGA } from './dados';

/** O que a ocorrência precisa de quem comanda o serviço. */
export interface Comando {
  w: Mundo;
  cargo: number;
  /** Errou o procedimento: advertência. */
  adverte(motivo: string): void;
  /** Quem está do lado da polícia e pode levar tiro (o parceiro). */
  aliados(): Rival[];
}
export type Fim = 'ok' | 'ruim';
const NOMES_DELA = ['Dona Zefinha', 'Dona Marluce', 'Seu Abelardo', 'Dona Creusa', 'Seu Ribamar', 'Dona Lourdes'];

/** Onde está quem joga (a pé ou na direção). */
export const ondeEstou = (w: Mundo): THREE.Vector3 => w.garage.driving?.position ?? w.ctx.player.position;

/** Um lugar na calçada entre `de` e `ate` metros, longe de escola, igreja e hospital. */
export function achaLugar(w: Mundo, de: number, ate: number): P2 | null {
  const { data } = w.city;
  const e = ondeEstou(w);
  const ruins = w.crime.m.servicos.filter((s) => SENSIVEIS.has(s.tipo));
  for (let n = 0; n < 400; n++) {
    const a = Math.random() * Math.PI * 2;
    const r = de + Math.random() * (ate - de);
    const h = data.viaAt(e.x + Math.sin(a) * r, e.z + Math.cos(a) * r);
    if (!h || !trechoLimpo(h.via, h.s, 9)) continue;
    const p = naVia(h.via, h.s, (Math.random() < 0.5 ? 1 : -1) * meioDaCalcada(h.via));
    const d = Math.hypot(p.x - e.x, p.z - e.z);
    if (d < de * 0.85 || d > ate * 1.1 || Math.abs(data.pisoEm(p.x, p.z) - e.y) > 25) continue;
    if (ruins.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < (s.tipo === 'escola' ? 130 : 48))) continue;
    return { x: p.x, z: p.z };
  }
  return null;
}

/** Uma ocorrência: primeiro é só um ponto no mapa; de perto, vira gente de verdade. */
export abstract class Ocorrencia {
  abstract readonly nome: string;
  /** O que o rádio diz. */
  abstract readonly radio: string;
  fim: Fim | null = null;
  /** De 1 a 3. */
  nota = 3;
  texto = 'Vá até o local';
  final = '';
  urgente = false;
  nasceu = false;
  t = 0;
  /** Para onde a seta aponta. */
  alvo: P2 | null;
  readonly bandidos: Bandido[] = [];
  protected vitima: Membro | null = null;
  private itens: { ponto: ReturnType<Mundo['ctx']['ix']['add']>; em: () => P2 | null }[] = [];

  constructor(protected c: Comando, public onde: P2) {
    this.alvo = onde;
  }
  protected get w(): Mundo {
    return this.c.w;
  }
  protected abstract monta(): void;
  protected abstract passo(dt: number): void;
  /** De quão longe as pessoas aparecem (m). */
  protected aparece = 62;

  protected longe(p: P2 = this.onde): number {
    const e = ondeEstou(this.w);
    return Math.hypot(p.x - e.x, p.z - e.z);
  }
  protected livre(p: P2, ate = 7): P2 {
    return pontoLivre(this.w.crime, p, 0, ate, true) ?? p;
  }
  /** Os alvos de quem atira: quem joga e o parceiro. */
  readonly rivais = (): Rival[] => {
    const { crime, ctx } = this.w;
    const f = ctx.player.feet();
    const eu: Rival = { x: f.x, y: f.y, z: f.z, alto: 1.75, raio: 0.3, eu: true, leva: () => undefined };
    return [...(crime.arsenal.vida.caiu ? [] : [eu]), ...this.c.aliados()];
  };
  protected bandido(nome: string, p: P2, rumo: number, vida?: number): Bandido {
    const b = new Bandido(this.w, nome, visualDeBandido(Math.floor(Math.random() * 15)), p, rumo, (q, armado) => {
      if (!armado) {
        this.nota = 1;
        this.c.adverte(q.rendido ? 'Atirou em alguém que já tinha se rendido.' : 'Atirou em alguém desarmado. Contra quem não tem arma, é na mão.');
      }
    }, this.rivais, vida);
    this.bandidos.push(b);
    return b;
  }
  protected ponto(nome: string, acao: string, raio: number, em: () => P2 | null, faz: () => void): void {
    const { ix } = this.w.ctx;
    const ponto = ix.add({ name: nome, pos: new THREE.Vector3(0, -99, 0), radius: raio, actions: () => (em() && !ocupado() && !this.w.ctx.player.anchor ? [{ label: acao, run: faz }] : []) });
    this.itens.push({ ponto, em });
  }
  /** O ponto de algemar em cima de cada rendido. */
  protected comAlgema(b: Bandido): void {
    this.ponto(b.nome, 'Algemar', 1.9, () => (b.rendido && !b.preso && !b.caiu ? b : null), () => {
      b.algema();
      this.w.ctx.player.facing = Math.atan2(b.x - this.w.ctx.player.position.x, b.z - this.w.ctx.player.position.z);
      b.diz(sorteia(['"Ai, tá apertado!"', '"Eu já ia parar com isso..."', '"Chama meu advogado!"']));
    });
  }
  corpos(): Corpo[] {
    const l = this.bandidos.filter((b) => !b.fora && !b.caiu && !b.preso && b.m.como !== 'carro').map((b) => b.corpo);
    const v = this.vitima;
    if (v && !v.caiu) l.push({ ...v.corpo, leva: (n, de, _p, mao) => {
      this.c.adverte(mao ? 'Bateu em quem devia proteger.' : 'Atirou na vítima!');
      if (!mao) this.nota = 1;
      v.leva(n, de, true, mao);
    } });
    return l;
  }
  /** Tem alguém armado ameaçando agora? */
  get ameaca(): boolean {
    return this.bandidos.some((b) => b.armado);
  }

  update(dt: number): void {
    this.t += dt;
    if (!this.nasceu) {
      if (this.longe() < this.aparece) {
        this.nasceu = true;
        this.monta();
      }
      return;
    }
    for (const b of this.bandidos) b.update(dt);
    if (this.vitima && !this.vitima.caiu) this.vitima.update(dt);
    for (const { ponto, em } of this.itens) {
      const p = em();
      if (p) ponto.pos.set(p.x, this.w.city.data.pisoEm(p.x, p.z) + 1.1, p.z);
      else ponto.pos.y = -99;
    }
    if (!this.fim) this.passo(dt);
  }
  /** Barra que aparece no painel do serviço. */
  get barra(): number | null {
    return null;
  }
  /** Já pode desfazer tudo sem ninguém ver? */
  get sumiu(): boolean {
    return this.sumiuAPe(this.w);
  }
  protected sumiuAPe(_w: Mundo): boolean {
    return this.bandidos.every((b) => b.fora) && (!this.vitima || this.longe(this.vitima.q) > 45);
  }
  protected acaba(f: Fim, nota: number, final: string): void {
    this.fim = f;
    this.nota = Math.min(this.nota, nota);
    this.final = final;
    this.alvo = null;
    for (const i of this.itens.splice(0)) this.w.ctx.ix.tira(i.ponto);
    this.vitima?.vai({ x: this.vitima.q.x + (Math.random() - 0.5) * 50, z: this.vitima.q.z + (Math.random() - 0.5) * 50 }, 1.5);
  }
  larga(): void {
    for (const i of this.itens.splice(0)) this.w.ctx.ix.tira(i.ponto);
    for (const b of this.bandidos) b.fim();
    this.vitima?.fim();
    this.vitima = null;
  }
}

/** Assalto na calçada: desarmado (puxa a bolsa e corre, ou parte para a briga) ou com arma na mão. */
export class Assalto extends Ocorrencia {
  readonly nome: string;
  readonly radio: string;
  private fase: 'rola' | 'voz' | 'solto' = 'rola';
  private voz = 0;
  private sumido = 0;
  private dela = sorteia(NOMES_DELA);

  constructor(c: Comando, onde: P2, private armado: boolean, aparece = 62) {
    super(c, onde);
    this.aparece = aparece;
    this.nome = armado ? 'Assalto à mão armada' : 'Roubo de bolsa';
    this.radio = armado ? 'Assalto com ARMA DE FOGO em andamento. Cuidado!' : 'Estão puxando a bolsa de uma pessoa. O suspeito está SEM arma.';
  }
  private get b(): Bandido {
    return this.bandidos[0];
  }
  protected monta(): void {
    const { w } = this;
    const p = this.livre(this.onde);
    const q = pontoLivre(w.crime, p, 1.3, 3, true) ?? { x: p.x + 1.3, z: p.z };
    const r = Math.atan2(q.x - p.x, q.z - p.z);
    this.vitima = new Membro(w.crime, this.dela, 'rua', freguesLook({ nome: this.dela, jeito: this.dela.startsWith('Seu') ? 'senhor' : 'senhora' }), p.x, p.z, r, () => []);
    this.vitima.para(r);
    this.vitima.rende();
    const b = this.bandido('Suspeito', q, r + Math.PI);
    if (this.armado) b.m.pega('pistola');
    b.m.para(r + Math.PI);
    this.comAlgema(b);
    const v = this.vitima;
    w.ctx.baloes?.diz(v, sorteia(['"Socorro! Ladrão!"', '"Pega ladrão!"', '"Alguém me ajuda!"']), () => ({ x: v.q.x, y: v.q.y + 1.7, z: v.q.z }), 6);
  }
  protected passo(dt: number): void {
    const { b, w } = this;
    const { player, hud, audio } = w.ctx;
    this.alvo = b;
    const d = this.longe(b);
    const arma = b.m.arma;
    // (acertado de longe, antes da voz de prisão)
    if (this.fase !== 'solto' && (b.caiu || b.rendido || b.m.vida < 55)) {
      this.fase = 'solto';
      if (!this.vitima!.caiu) this.vitima!.corre();
      if (!b.caiu && !b.rendido) this.armado ? b.atira() : b.foge();
    }
    if (this.fase === 'rola') {
      this.texto = this.armado ? 'Ele está armado. Chegue com cuidado' : 'Ele está desarmado. Prenda na mão';
      if (arma) arma.mira = true;
      const e = player.feet();
      const ve = w.crime.policia.livre(b.x, b.m.q.y + 1.4, b.z, e.x, e.y + 1.3, e.z);
      if ((d < (this.armado ? 15 : 11) && ve) || d < 5) {
        this.fase = 'voz';
        this.voz = 1.1;
        hud.toast(this.armado ? 'Você: "POLÍCIA! Larga a arma!"' : 'Você: "POLÍCIA! Parado aí!"', 2.6);
        audio.oneShot('apito', player.position);
      } else if (this.t > 150) {
        b.foge();
        this.acaba('ruim', 1, 'Demorou demais. Ele levou tudo e sumiu.');
      }
      return;
    }
    if (this.fase === 'voz') {
      if (arma) arma.mira = true;
      b.m.q.olhaPara(player.position);
      if ((this.voz -= dt) > 0) return;
      this.fase = 'solto';
      const v = this.vitima!;
      if (!v.caiu) v.corre();
      if (this.armado) Math.random() < SE_ENTREGA[this.c.cargo] ? b.rende() : b.atira();
      else if (Math.random() < 0.3) (b.briga(), b.diz('"Vem me prender então!"'));
      else (b.foge(), b.diz('"Sujou!"'));
      return;
    }
    if (b.preso) return this.acaba('ok', 3, `${this.dela} agradece. Suspeito preso.`);
    if (b.caiu) return this.acaba('ok', this.armado ? 2 : 1, this.armado ? 'Ele atirou e foi ferido. A ambulância já vem.' : 'O suspeito foi ferido.');
    this.texto = b.rendido ? 'Chegue perto e algeme' : b.armado ? 'Ele está atirando! Proteja-se e atire' : b.m.como === 'maos' ? 'Vença na mão. Não atire!' : 'Corra atrás e pegue na mão!';
    this.urgente = b.armado;
    // (a vítima já foi embora)
    this.sumido = d > 62 ? this.sumido + dt : 0;
    if (this.sumido > 3.5) {
      b.fim();
      this.acaba('ruim', 1, 'Ele correu mais e fugiu.');
    }
  }
}

const ACHADOS: { acha: string; culpado: boolean; conta: string }[] = [
  { acha: 'Uma carteira com o documento dele e um terço.', culpado: false, conta: 'Ele só esperava o ônibus.' },
  { acha: 'Marmita, crachá da fábrica e um vale transporte.', culpado: false, conta: 'Trabalhador voltando para casa.' },
  { acha: 'Três celulares, um deles com foto de outra família.', culpado: true, conta: 'Celulares roubados na avenida.' },
  { acha: 'Uma faca escondida na meia e a carteira de outra pessoa.', culpado: true, conta: 'A carteira era de um roubo de ontem.' },
  { acha: 'Uma chave de fenda torta e o som de um carro ainda com os fios.', culpado: true, conta: 'Ele arrombava carros.' },
  { acha: 'Um saco de pão e o troco da bodega.', culpado: false, conta: 'A descrição era parecida, mas não era ele.' },
];
/** Alguém parecido com a descrição: abordar do jeito certo, revistar e decidir. */
export class Suspeito extends Ocorrencia {
  readonly nome = 'Atitude suspeita';
  readonly radio = 'Morador viu uma pessoa parecida com a descrição de um roubo. Aborde e confira.';
  private q = sorteia(ACHADOS);
  private corre = false;
  private falando = false;

  protected monta(): void {
    const p = this.livre(this.onde);
    const b = this.bandido('Suspeito', p, Math.random() * 6.28, 45);
    b.m.para(Math.random() * 6.28);
    this.comAlgema(b);
    this.ponto('Suspeito', 'Abordar', 3.4, () => (!b.rendido && !this.corre && !b.caiu && !this.falando ? b : null), () => this.aborda());
  }
  private aborda(): void {
    const b = this.bandidos[0];
    const { ctx } = this.w;
    this.falando = true;
    b.m.q.olhaPara(ctx.player.position);
    b.m.para(Math.atan2(ctx.player.position.x - b.x, ctx.player.position.z - b.z));
    const sai = () => (this.falando = false);
    ctx.escolha.open('ABORDAGEM', 'Ele percebeu você. Como você chega?', [
      { nome: '"Polícia! Mãos onde eu possa ver."', detalhe: 'Com calma e a uma certa distância', cor: '#2c63b8', botao: 'Falar', faz: () => this.revista(b) },
      { nome: 'Agarrar pelo braço', detalhe: 'Sem avisar nada', cor: '#c8501e', botao: 'Agarrar', faz: () => {
        sai();
        this.nota = 2;
        this.corre = true;
        b.diz('"Que é isso?! Socorro!"');
        b.foge(4.8);
        ctx.hud.toast('Sem aviso, ele se assustou e correu!', 4);
      } },
    ], sai);
  }
  private revista(b: Bandido): void {
    const { ctx } = this.w;
    b.m.rende();
    b.diz(sorteia(['"Tá bom, doutor."', '"Eu não fiz nada!"', '"Pode olhar."']));
    const fecha = () => (this.falando = false);
    const decide = (prende: boolean) => () => {
      fecha();
      const certo = prende === this.q.culpado;
      if (prende) b.rendido = true, b.algema();
      else {
        b.diz(certo ? '"Obrigado. Bom trabalho pra vocês."' : '"Valeu, otário!"');
        b.m.vai({ x: b.x + 40, z: b.z + 25 }, certo ? 1.5 : 5);
        window.setTimeout(() => b.fim(), 15000);
      }
      if (!certo && prende) this.c.adverte('Prendeu alguém sem prova nenhuma.');
      this.acaba(certo ? 'ok' : 'ruim', certo ? 3 : 1, `${this.q.conta} ${certo ? 'Boa decisão.' : 'Decisão errada.'}`);
    };
    window.setTimeout(() => ctx.escolha.open('REVISTA', `Você revistou com cuidado e achou: ${this.q.acha}`, [
      { nome: 'Agradecer e liberar', detalhe: 'Não há nada de errado', cor: '#2f9a55', botao: 'Liberar', faz: decide(false) },
      { nome: 'Algemar', detalhe: 'Há prova de crime', cor: '#b3261e', botao: 'Prender', faz: decide(true) },
    ], fecha), 450);
  }
  protected passo(dt: number): void {
    const b = this.bandidos[0];
    this.alvo = b;
    this.texto = b.rendido ? 'Chegue perto e algeme' : this.corre ? 'Pegue na mão. Não atire!' : 'Chegue perto e aborde';
    if (b.caiu) return this.acaba('ruim', 1, 'A pessoa foi ferida sem motivo.');
    if (this.corre && b.preso) return this.acaba('ok', 2, `${this.q.culpado ? this.q.conta : 'Ele não devia nada. Foi liberado na delegacia.'}`);
    if (this.longe(b) > 75 && this.corre) (b.fim(), this.acaba('ruim', 1, 'Ele fugiu.'));
    void dt;
  }
}

const RIXAS = [
  { de: 'A bola quebrou a janela dele.', certo: '"Ele paga o vidro em duas vezes, e a bola fica com você até lá."', errado: ['"Quebra a janela dele também."', '"Cada um pro seu lado e pronto!"'] },
  { de: 'O som alto não deixa a mãe doente dormir.', certo: '"Som só até as dez, e a caixa virada para dentro."', errado: ['"Aumenta o teu som também."', '"Vou levar os dois presos!"'] },
  { de: 'Um estacionou na frente do portão do outro.', certo: '"Tira o carro agora e pede desculpa. Portão não é vaga."', errado: ['"Empurra o carro dele."', '"Quem mandou morar aí?"'] },
];
/** Dois vizinhos quase se pegando: resolver na conversa. Falou errado, um deles parte para cima. */
export class Rixa extends Ocorrencia {
  readonly nome = 'Briga de vizinhos';
  readonly radio = 'Dois vizinhos brigando na calçada. Ninguém está armado.';
  private q = sorteia(RIXAS);
  private bravo = false;
  private papo = 2;
  private falando = false;

  protected monta(): void {
    const p = this.livre(this.onde);
    const q = pontoLivre(this.w.crime, p, 1.1, 3, true) ?? { x: p.x + 1.1, z: p.z };
    const r = Math.atan2(q.x - p.x, q.z - p.z);
    const a = this.bandido('Vizinho bravo', p, r, 50);
    const b = this.bandido('Vizinho nervoso', q, r + Math.PI, 50);
    a.m.para(r);
    b.m.para(r + Math.PI);
    this.comAlgema(a);
    this.ponto('Briga', 'Separar', 3, () => (!this.bravo && !this.falando ? { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 } : null), () => this.separa());
  }
  private separa(): void {
    this.falando = true;
    const ops = [
      { nome: this.q.certo, cor: '#2c63b8', botao: 'Falar', faz: () => {
        this.falando = false;
        const [a, b] = this.bandidos;
        a.diz('"Tá certo. Foi mal, vizinho."');
        b.diz('"Tudo bem. Aceita um café?"');
        this.vai();
        this.acaba('ok', 3, 'Os dois apertaram as mãos. Ninguém precisou ser preso.');
      } },
      ...this.q.errado.map((nome) => ({ nome, cor: '#2c63b8', botao: 'Falar', faz: () => {
        this.falando = false;
        this.bravo = true;
        this.nota = 2;
        this.bandidos[0].diz('"Ah é? Então sobra pra você!"');
        this.bandidos[0].briga();
      } })),
    ].sort(() => Math.random() - 0.5);
    this.w.ctx.escolha.open('BRIGA DE VIZINHOS', `${this.q.de} O que você diz?`, ops, () => (this.falando = false));
  }
  private vai(): void {
    for (const [i, b] of this.bandidos.entries()) if (!b.preso && !b.caiu) {
      b.m.vai({ x: b.x + (i ? 35 : -35), z: b.z + 20 }, 1.4);
      window.setTimeout(() => b.fim(), 18000);
    }
  }
  protected passo(dt: number): void {
    const [a, b] = this.bandidos;
    this.alvo = a;
    if (this.bandidos.some((q) => q.caiu)) return this.acaba('ruim', 1, 'Alguém saiu ferido.');
    if (this.bravo) {
      this.texto = a.rendido ? 'Chegue perto e algeme' : 'Ele partiu para cima! Só na mão';
      if (a.preso) (this.vai(), this.acaba('ok', 2, 'Agressor detido. Podia ter acabado em conversa.'));
      else if (this.longe(a) > 70) (this.vai(), this.acaba('ruim', 1, 'Você foi embora no meio da briga.'));
      return;
    }
    this.texto = 'Chegue perto e separe os dois';
    for (const [q, o] of [[a, b], [b, a]]) q.m.q.olhaPara(o);
    if ((this.papo -= dt) < 0 && this.longe(a) < 30) {
      this.papo = 3.5;
      const i = Math.random() < 0.5 ? a : b;
      i.diz(sorteia(['"Você vai ver só!"', '"Isso não fica assim!"', '"Sai da minha calçada!"', '"Fala mais alto que eu não ouvi!"']), 2.6);
      i.m.q.a.faz('soco');
    }
  }
}
