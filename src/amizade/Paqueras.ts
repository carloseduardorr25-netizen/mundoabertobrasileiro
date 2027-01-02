import * as THREE from 'three';
import { dados as objetoDe, inteiro, lista, type Dados } from '../core/Salvo';
import { APARELHOS, type Aparelho } from '../corpo/dados';
import { brl } from '../economy/Wallet';
import type { Chao } from '../escola/historia/Cena';
import type { Historia } from '../escola/historia/Historia';
import { COR_DO_AMOR, ENCONTROS, NOME, daRua, type Amor } from '../escola/historia/namoro';

import type { Barraca } from '../lazer/Barracas';
import type { Anotacao } from '../ui/Caderno';
import type { Opcao } from '../ui/Escolha';
import { ocupado, sorteia } from '../world/comercio/util';
import type { CtxServico, Planta } from '../world/servicos/Planta';
import type { Amizade } from './Amizade';
import { COFRE_DIZ, COMO_DA_RUA, DA_RUA, ONDE, PAPOS, type Rua } from './jadeRenata';
import type { Policial } from '../policia/Policial';
import { HELENA } from './helena';
import type { Racha } from '../noite/racha/Racha';
import { noiteDe } from '../noite/mundo';
import { COBRA } from './yara';
import { DO_CASAL } from './namoroFora';

/** Quantos dias a Jade passa em Jericoacoara. */
const VIAGEM = 2;
/** De quanto de acerto é feita a aposta da Renata. */
const MARCA = 0.6;

/** Jade, Renata, Yara e Helena no lugar delas: as primeiras conversas, a gorjeta, a aposta do dia, a viagem, a palavra, a mentira e a dupla. */
export class Paqueras {
  papo: Record<Rua, number> = { jade: 0, renata: 0, yara: 0, helena: 0 };
  private papoDia: Record<Rua, number> = { jade: -1, renata: -1, yara: -1, helena: -1 };
  /** Gorjetas no caju de barro, em centavos. */
  cofre = 0;
  private gorjeta = -1;
  aposta: { dia: number; aparelho: Aparelho | ''; feita: boolean } = { dia: -1, aparelho: '', feita: false };
  ganhas = 0;
  /** O dia em que ela volta de viagem. */
  volta1 = -1;
  private avisou = true;
  private viu = false;
  private sala: Planta | null = null;
  private caju: Barraca;
  private racha: Racha | null = null;
  /** A mentira que a Yara ainda vai descobrir (ou já descobriu) e o dia em que foi dita. */
  mentira: { oque: string; dia: number } | null = null;
  /** A palavra dada na noite: ganhar uma corrida, ou só correr. */
  palavra: { noite: number; qual: 'ganhar' | 'correr' } | null = null;
  private deuPalavra = -1;
  cumpridas = 0;

  constructor(private c: () => CtxServico, private am: Amizade, private h: Historia, barraca: Barraca) {
    this.caju = barraca;
    barraca.garcom.o.quando = () => this.aqui('jade');
    barraca.acoesDoGarcom = () => [{ label: 'Pedir', run: barraca.abre }, ...this.acoes('jade')];
    h.rua = this;
  }

  // ------------------------------------------------------------ onde elas estão

  /** O racha abriu: a conversa da Yara na mesa das apostas passa a ser a da história. */
  noRacha(r: Racha): void {
    this.racha = r;
    r.semYara = () => !this.livre('yara');
    r.papo = () => this.acoes('yara');
    r.aoCorrer = (ganhou) => this.correu(ganhou);
  }
  // ------------------------------------------------------------ a Helena: dupla na patrulha, e longe do crime

  private policia: Policial | null = null;
  /** Ela já rompeu por causa do crime, e o nome de quem joga ainda não está limpo. */
  rompeu = false;
  private falta = false;
  /** Vai junto na viatura. */
  dupla = false;
  /** Patrulhas e blitz feitas com ela. */
  juntas = 0;
  /** O curso da polícia abriu: a Helena está no campo, e pode virar a parceira da viatura. */
  noCurso(p: Policial): void {
    this.policia = p;
    p.temHelena = () => this.aqui('helena');
    p.comHelena = () => this.acoes('helena');
    p.aoPerder = () => {
      this.dupla = false;
      if (this.papo.helena && !this.rompeu && !p.sujo) (this.h.vale('helena', -12), this.recado('helena', HELENA.perdeu));
    };
    const quem = p.patrulha.quem;
    p.patrulha.quem = () => (this.vaiJunto ? { nome: 'Helena', look: p.lookDaHelena(true) } : quem());
    p.aoServir = (bem) => {
      if (!this.vaiJunto) return;
      this.juntas++;
      this.h.vale('helena', bem ? 7 : 2);
      setTimeout(() => this.diz('helena', bem ? sorteia(['Bom serviço. Anotei tudo, e não achei nada para reclamar.', 'Ninguém se machucou e a rua está dormindo. É isso.']) : 'Dava para fazer melhor. Amanhã a gente faz.'), 3500);
    };
  }
  private get vaiJunto(): boolean {
    const e = this.h.lacos.helena.estado;
    return this.dupla && !this.rompeu && (e === 'amiga' || e === 'namoro');
  }
  /** Ela descobre que quem joga foi para o lado do crime: acaba na hora. */
  private vigiaCrime(): void {
    const p = this.policia;
    if (!p || !this.papo.helena) return;
    const { crime } = this.c();
    if (!this.rompeu) {
      if (!p.sujo) return;
      this.rompeu = this.falta = true;
      this.dupla = false;
      this.am.desmarca('helena');
      this.h.magoa('helena', 0);
    } else if (this.falta) {
      // (o recado espera a confusão passar)
      if (crime?.nivel || crime?.filmando || crime?.bonde.missao || crime?.preso) return;
      this.falta = false;
      this.recado('helena', HELENA.crime);
    } else if (!p.sujo && p.fase !== 'fora') {
      this.rompeu = false;
      this.recado('helena', 'Vi o teu nome na lista do concurso. Limpo. Passa no campo. Eu escuto.');
    }
  }
  private recado(id: Rua, t: string): void {
    const { celular, hud } = this.c() as CtxServico & { celular?: { recebe(id: string, nome: string, t: string): boolean } };
    if (!celular?.recebe(id, NOME[id], t)) hud.toast(`Recado da ${NOME[id]}: "${t}"`, 9);
  }

  private livre(id: Rua): boolean {
    const { clock } = this.c();
    const e = this.am.marcado(id);
    return !(e && e.dia === clock.day && clock.hour > e.hora - 0.6) && !this.h.cena?.de(id);
  }

  /** A academia abriu: guarda o salão onde a Renata treina. */
  naAcademia(p: Planta): void {
    this.sala = p;
    p.aoSair.push(() => this.sala === p && (this.sala = null));
  }
  get viajando(): boolean {
    return this.c().clock.day < this.volta1;
  }
  /** Está no lugar de sempre agora? (quem marcou de sair já foi se arrumar) */
  aqui(id: Rua): boolean {
    const { clock } = this.c();
    if (!this.livre(id)) return false;
    if (id === 'yara') return !!this.racha?.comYara;
    if (id === 'jade') return !this.viajando;
    if (id === 'helena') return !!this.policia?.aberto && (this.policia.fase !== 'fora' || this.papo.helena > 0) && !this.policia.plantao.ativo;
    const h = clock.hour;
    return (h >= 6 && h < 11) || (h >= 16 && h < 21);
  }
  /** O chão da conversa, no lugar dela. */
  chao(id: Rua): Chao {
    if (id === 'yara' && this.racha) return this.racha.chaoDaYara;
    if (id === 'helena' && this.policia) return this.policia.chaoDaHelena;
    if (id === 'renata' && this.sala) return { meio: this.sala.em(1.7, 0, -3.1), ry: 0, raiz: this.sala.raiz, longe: 2.5 };
    const { t } = this.caju;
    return { meio: t.em(3.4, 0.13, 5.2), ry: t.giro, raiz: this.c().b.scene, longe: 3.1 };
  }

  // ------------------------------------------------------------ conversar

  pronta(id: Rua): boolean {
    return this.papo[id] >= PAPOS[id].length;
  }
  get ajudou(): boolean {
    return this.cofre >= 1000;
  }
  acoes(id: Rua): { label: string; run: () => void }[] {
    if (this.h.jogando || ocupado()) return [];
    const l = this.h.lacos[id];
    return [{ label: l.estado === 'magoada' ? 'Pedir desculpa' : this.pronta(id) ? `Eu e a ${NOME[id]}` : 'Conversar', run: () => this.explica(() => this.abre(id)) }];
  }
  private explica(faz: () => void): void {
    if (this.viu) return faz();
    this.h.ensina({ titulo: 'Paquera fora da escola', prof: 'Dica do Cadim', cor: '#c0506a', folhas: COMO_DA_RUA, botao: 'Entendi' }, () => {
      this.viu = true;
      faz();
    });
  }
  private abre(id: Rua): void {
    if (id === 'helena' && this.rompeu) return this.diz(id, HELENA.suja);
    if (id === 'yara' && this.mentira && this.mentira.dia < this.c().clock.day && this.h.lacos.yara.estado !== 'magoada') return this.cobra();
    if (this.pronta(id)) return this.h.menu(id, null);
    const { clock, escolha } = this.c();
    const ja = this.papoDia[id] === clock.day;
    const n = this.papo[id];
    if (!n) return this.conversa(id);
    escolha.open(NOME[id].toUpperCase(), ja ? 'Vocês já conversaram hoje. Amanhã tem mais.' : `Conversas: ${n} de 3.`, [
      { nome: 'Conversar', detalhe: ja ? 'Hoje já foi' : 'Uma por dia', cor: COR_DO_AMOR[id], botao: 'Conversar', apagada: ja, faz: () => (ja ? undefined : this.conversa(id)) },
      ...this.extra(id),
    ]);
  }
  private conversa(id: Rua): void {
    const { clock, hud } = this.c();
    const p = PAPOS[id][this.papo[id]];
    const antes = this.papoDia[id];
    this.papoDia[id] = clock.day;
    this.h.papo(id, p.fala, p.opcoes.map((o) => ({ diz: o.diz, volta: o.volta, faz: () => (this.h.vale(id, o.vale), o.mente && this.mentiu(o.mente)) })), () => {
      this.papo[id]++;
      if (this.pronta(id)) {
        const l = this.h.lacos[id];
        Object.assign(l, { estado: 'amiga', v: Math.max(l.v, 30) });
        this.h.toca('estrela');
        hud.toast(`${NOME[id]} anotou o número dela na sua mão. Agora dá para ligar e convidar para sair.`, 7);
      } else hud.toast(this.papo[id] === 1 ? `Você conheceu a ${NOME[id]}. Volte amanhã para conversar mais (1 de 3).` : `Conversas com a ${NOME[id]}: 2 de 3.`, 5);
    }, () => (this.papoDia[id] = antes));
  }

  // ------------------------------------------------------------ a Yara: mentira e palavra

  mentiu(oque: string): void {
    this.mentira = { oque, dia: this.c().clock.day };
  }
  /** Ela conferiu. Assumir vale mais do que nunca ter mentido; insistir custa caro. */
  private cobra(): void {
    const { oque } = this.mentira!;
    const outras = this.h.namoradas.filter((q) => q !== 'yara');
    // (mentiu sobre outra namorada, e ela continua: aí não é conversa, é flagrante)
    if (oque === 'outra' && outras.length && this.h.lacos.yara.estado === 'namoro') {
      this.mentira = null;
      this.h.lacos.yara.susp = 100;
      return this.h.menu('yara', null);
    }
    const acaba = () => (this.mentira = null);
    this.h.papo('yara', COBRA[oque] ?? COBRA.medo, [
      { diz: '"Menti. Queria que tu gostasse de mim. Desculpa."', volta: 'Eu ia gostar mais sem a mentira. ...Mas assumir, na cara, pouca gente faz. Passou.', faz: () => (acaba(), this.h.vale('yara', 6)) },
      { diz: '"Foi brincadeira!"', volta: 'Brincadeira é quando os dois riem. Eu não ri.', faz: () => (acaba(), this.h.vale('yara', -8)) },
      { diz: '"Não menti, não!"', volta: 'De novo? Na minha frente? Some da minha vista uns dias.', faz: () => (acaba(), this.pronta('yara') ? this.h.magoa('yara') : this.h.vale('yara', -15)) },
    ]);
  }
  private correu(ganhou: boolean): void {
    const p = this.palavra;
    if (!p || p.noite !== noiteDe(this.c().clock).dia || (p.qual === 'ganhar' && !ganhou)) return;
    this.palavra = null;
    this.cumpridas++;
    this.h.vale('yara', p.qual === 'ganhar' ? 8 : 4);
    setTimeout(() => this.diz('yara', p.qual === 'ganhar' ? 'Disse que ganhava e ganhou. Palavra cumprida: é disso que eu gosto.' : 'Disse que corria e correu. Ganhar é detalhe. Cumprir, não.'), 5200);
  }

  // ------------------------------------------------------------ o jeito de cada uma

  extra(id: Rua): Opcao[] {
    const { clock, escolha, wallet, audio, player } = this.c();
    const { day } = clock;
    if (id === 'jade') {
      if (this.gorjeta === day) return [];
      return [{ nome: 'Pôr uma gorjeta no caju', detalhe: this.cofre ? `Suas gorjetas: ${brl(this.cofre)}` : 'O cofre de barro da viagem dela', cor: '#e8792a', botao: 'Escolher', faz: () => escolha.open('O CAJU DE BARRO', `Uma gorjeta por dia. ${this.cofre ? `Você já pôs ${brl(this.cofre)}.` : 'Cada moeda é um pedaço da estrada.'}`, ([[100, 2], [200, 3], [500, 5]] as const).map(([c, v]) => ({
        nome: brl(c), cor: '#e8792a', botao: 'Pôr', faz: () => {
          if (!wallet.pay(c)) return this.diz(id, 'Guarda o teu, que tu também precisa. O que vale é a intenção.');
          this.gorjeta = day;
          this.cofre += c;
          this.h.vale(id, v);
          audio.oneShot('moeda', player.position);
          this.diz(id, c === 500 ? 'Cinco? CINCO?! Com isso eu já atravesso a ponte!' : sorteia(COFRE_DIZ));
        },
      }))) }];
    }
    if (id === 'helena') {
      if (!this.policia?.soldado || !this.pronta(id)) return [];
      return [{ nome: this.dupla ? 'Desfazer a dupla na viatura' : 'Fazer dupla na viatura e na blitz', detalhe: this.dupla ? 'Ela volta para o campo' : 'Ela vira a sua parceira no serviço, e vocês se aproximam', cor: '#2f5f8a', botao: this.dupla ? 'Desfazer' : 'Bora', faz: () => {
        this.dupla = !this.dupla;
        this.diz(id, this.dupla ? 'Aceito. Tu dirige, eu anoto. E cinto, antes de ligar.' : 'Sem problema. Dupla boa também descansa.');
      } }];
    }
    if (id === 'yara') {
      const noite = noiteDe(clock).dia;
      if (this.deuPalavra === noite || !this.racha?.aberto) return [];
      const da = (qual: 'ganhar' | 'correr', t: string) => () => {
        this.palavra = { noite, qual };
        this.deuPalavra = noite;
        this.diz(id, t);
      };
      return [{ nome: 'Dar a sua palavra', detalhe: 'Prometa uma coisa para esta noite. E cumpra!', cor: '#8a2f4a', botao: 'Prometer', faz: () => escolha.open('A PALAVRA DA NOITE', 'Yara: "Só promete o que tu vai fazer." Se cumprir, ela confia mais em você. Se não cumprir, ela não esquece.', [
        { nome: '"Hoje eu ganho uma corrida."', detalhe: 'Vale mais', cor: '#c62828', botao: 'Prometer', faz: da('ganhar', 'Anotado. Com caneta, não com lápis.') },
        { nome: '"Hoje eu corro, ganhando ou perdendo."', detalhe: 'Vale menos, mas só depende de você', cor: '#2c63b8', botao: 'Prometer', faz: da('correr', 'Justo. Quem promete pouco e cumpre vale mais que quem promete a lua.') },
      ]) }];
    }
    this.novaAposta();
    const a = APARELHOS[this.aposta.aparelho as Aparelho];
    if (this.aposta.feita) return [];
    return [{ nome: `Aposta de hoje: ${a.nome.toLowerCase()}`, detalhe: 'Faça uma série bem feita, com ela olhando', cor: '#2f9a55', botao: 'Topo!', faz: () => this.diz(id, `Quero ver ${a.acao.toLowerCase()} sem errar quase nada! Se tu conseguir, a vitamina é por minha conta.`) }];
  }
  private novaAposta(): void {
    const { day } = this.c().clock;
    if (this.aposta.dia === day) return;
    this.aposta = { dia: day, aparelho: (Object.keys(APARELHOS) as Aparelho[])[(day * 3 + 1) % 5], feita: false };
  }
  /** Terminou uma série na academia. Ela está olhando? */
  treinou(a: Aparelho, bem: number): void {
    this.novaAposta();
    const q = this.aposta;
    if (q.feita || q.aparelho !== a || !this.sala || !this.papo.renata || !this.aqui('renata') || this.h.lacos.renata.estado === 'magoada') return;
    const ganhou = bem >= MARCA;
    if (ganhou) (q.feita = true), this.ganhas++, this.h.vale('renata', 7), this.c().needs?.add('sede', 20), this.c().needs?.add('fome', 12);
    setTimeout(() => this.diz('renata', ganhou ? sorteia(['Aposta é aposta! Toma a tua vitamina. Amanhã eu escolho uma pior.', 'Ganhou. Ganhou bonito. Não acostuma!']) : 'Quase! "Quase" eu conheço bem. Tenta de novo.'), 3200);
  }
  private diz(id: Rua, t: string): void {
    this.c().hud.toast(`${NOME[id]}: "${t}"`, 6);
  }

  // ------------------------------------------------------------ convidar

  /** O encontro da história que vem agora, se já dá. */
  daVez(id: Amor) {
    const l = this.h.lacos[id];
    return daRua(id) && this.pronta(id) && l.enc < 3 && (l.estado === 'namoro' || !l.enc) ? ENCONTROS[id][l.enc] : null;
  }
  convites(id: Rua): Opcao[] {
    const { clock, escolha } = this.c();
    const e = this.am.marcado(id);
    if (e) return [{ nome: 'Vocês já marcaram', detalhe: this.am.quando(e), cor: '#7a8088', apagada: true, botao: 'Certo', faz: () => undefined }];
    if (this.h.lacos[id].saiu === clock.day) return [];
    const diz = (t: string) => this.diz(id, t);
    const q = this.daVez(id);
    return [
      ...(q ? [{ ...this.am.opcaoDeSair(id, q.lugar as never, diz), nome: `Convidar: ${q.aonde}`, botao: 'Convidar' }] : []),
      { nome: q ? 'Outro passeio' : 'Chamar para sair hoje', detalhe: 'Praia, lagoa, jantar ou moto', cor: '#2f7fb0', botao: 'Escolher', faz: () => escolha.open(NOME[id].toUpperCase(), 'Aonde vocês vão?', DO_CASAL.filter((l) => l !== q?.lugar).map((l) => this.am.opcaoDeSair(id, l, diz))) },
    ];
  }
  /** Terminou um encontro da história dela. */
  saiu(id: Rua): void {
    const l = this.h.lacos[id];
    l.enc = Math.min(3, l.enc + 1);
    if (id !== 'jade' || l.enc < 3) return;
    this.volta1 = this.c().clock.day + VIAGEM;
    this.avisou = false;
  }

  // ------------------------------------------------------------ cada quadro e caderninho

  /** Depois da história dela, tem gente olhando em cada esquina: a polícia quase não pega mais ninguém. */
  private olheiros(): void {
    const tem = this.h.lacos.yara.enc >= 3;
    if (!this.racha || tem === this.olham) return;
    this.olham = tem;
    this.racha.chance = tem ? 0.08 : 0.24;
  }
  private olham = false;
  update(): void {
    this.olheiros();
    this.vigiaCrime();
    const p = this.palavra;
    if (p && noiteDe(this.c().clock).dia > p.noite) {
      this.palavra = null;
      this.h.vale('yara', -9);
      this.diz('yara', 'A noite acabou, e a tua palavra ficou lá no meio da rua. Eu esperei.');
    }
    const { clock, celular } = this.c() as CtxServico & { celular?: { recebe(id: string, nome: string, t: string, pede?: string): boolean } };
    if (this.avisou || clock.day < this.volta1 || clock.hour < 9) return;
    this.avisou = true;
    const t = this.h.tem('jade-postal') ? 'Voltei! Com areia no sapato, e é OUTRA areia! Passa na barraca: teu cartão-postal está comigo.' : 'Voltei! Com areia no sapato, e é OUTRA areia! Passa na barraca, que eu tenho muita coisa para contar.';
    if (!celular?.recebe('jade', 'Jade', t)) this.c().hud.toast(`Recado da Jade: "${t}"`, 8);
    this.h.vale('jade', 5);
  }
  linhas(): Anotacao[] {
    const titulo: Record<Rua, string> = { jade: 'A garçonete da Caju de Ouro', renata: 'A aluna que não para quieta', yara: 'A organizadora do racha', helena: 'A colega do curso da polícia' };
    return DA_RUA.map((id) => {
      const l = this.h.lacos[id];
      if (!this.papo[id]) return { titulo: titulo[id], trancado: true, detalhe: `Vocês ainda não se conhecem. Ela fica ${ONDE[id]}.` };
      const estado = { nada: 'Conhecida', amiga: 'Amiga', namoro: 'Namorada', magoada: 'Magoada' }[l.estado];
      const q = this.daVez(id);
      const agora = id === 'jade' && this.viajando ? 'Está viajando e volta logo.' : l.estado === 'magoada' ? 'Peça desculpa daqui a uns dias.' : !this.pronta(id) ? `Conversas: ${this.papo[id]} de 3, uma por dia.` : q ? `Próximo encontro: ${q.aonde}.` : l.enc < 3 ? 'Para continuar a história, só namorando.' : 'A história de vocês está completa.';
      const dela = id === 'helena' ? `${this.rompeu ? ' Ela não fala com quem está do lado do crime: limpe a ficha e preste o concurso de novo.' : ''}${this.dupla ? ' Vocês são dupla na viatura.' : ''}${this.juntas ? ` Serviços juntos: ${this.juntas}.` : ''}` : id === 'jade' ? ` Suas gorjetas no caju: ${brl(this.cofre)}.` : id === 'yara' ? `${this.palavra ? ` Você deu a sua palavra: ${this.palavra.qual === 'ganhar' ? 'ganhar uma corrida' : 'correr'} ainda esta noite.` : ''} Palavras cumpridas: ${this.cumpridas}.` : ` Apostas ganhas: ${this.ganhas}.`;
      return { titulo: `${NOME[id]} · ${estado} ${'♥'.repeat(Math.round(l.v / 20))}`, grave: l.estado === 'namoro' && l.susp >= 60, detalhe: `Fica ${ONDE[id]}. ${agora}${dela}${l.estado === 'namoro' && l.susp >= 40 ? ' Ela anda desconfiada...' : ''}` };
    });
  }

  guarda(): Dados {
    return { papo: { ...this.papo }, papoDia: { ...this.papoDia }, cofre: this.cofre, gorjeta: this.gorjeta, aposta: { ...this.aposta }, ganhas: this.ganhas, volta: this.volta1, avisou: this.avisou, viu: this.viu, mentira: this.mentira && { ...this.mentira }, palavra: this.palavra && { ...this.palavra }, deuPalavra: this.deuPalavra, cumpridas: this.cumpridas, rompeu: this.rompeu, dupla: this.dupla, juntas: this.juntas };
  }
  volta(d: Dados): void {
    const [p, q, a] = [objetoDe(d.papo), objetoDe(d.papoDia), objetoDe(d.aposta)];
    for (const id of DA_RUA) (this.papo[id] = inteiro(p[id], 0, 0, 3)), (this.papoDia[id] = inteiro(q[id], -1, -1));
    this.cofre = inteiro(d.cofre, 0, 0, 1e7);
    this.gorjeta = inteiro(d.gorjeta, -1, -1);
    const ap = lista(Object.keys(APARELHOS)).find((k) => k === a.aparelho) as Aparelho | undefined;
    this.aposta = ap ? { dia: inteiro(a.dia, -1, -1), aparelho: ap, feita: a.feita === true } : { dia: -1, aparelho: '', feita: false };
    this.ganhas = inteiro(d.ganhas, 0, 0, 9999);
    this.volta1 = inteiro(d.volta, -1, -1);
    this.avisou = d.avisou !== false;
    this.viu = d.viu === true;
    const [m, w] = [objetoDe(d.mentira), objetoDe(d.palavra)];
    this.mentira = typeof m.oque === 'string' && m.oque in COBRA ? { oque: m.oque, dia: inteiro(m.dia, 0, 0) } : null;
    this.palavra = w.qual === 'ganhar' || w.qual === 'correr' ? { noite: inteiro(w.noite, 0, 0), qual: w.qual } : null;
    this.deuPalavra = inteiro(d.deuPalavra, -1, -1);
    this.cumpridas = inteiro(d.cumpridas, 0, 0, 9999);
    this.rompeu = d.rompeu === true;
    this.dupla = d.dupla === true;
    this.juntas = inteiro(d.juntas, 0, 0, 9999);
  }
}

/** A corda de pular da Renata: um arco que gira na frente e atrás dela. */
export function corda(): THREE.Mesh {
  const c = new THREE.CatmullRomCurve3([[-0.42, 0, 0], [-0.5, -0.45, 0], [-0.36, -0.86, 0], [0, -1.02, 0], [0.36, -0.86, 0], [0.5, -0.45, 0], [0.42, 0, 0]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  return new THREE.Mesh(new THREE.TubeGeometry(c, 20, 0.008, 4), new THREE.MeshLambertMaterial({ color: '#f2c12e' }));
}
