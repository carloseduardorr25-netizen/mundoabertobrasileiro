import * as THREE from 'three';
import { dados, inteiro, num, type Dados } from '../../core/Salvo';
import type { LoopSound } from '../../core/Audio';
import { cara } from '../../crime/faccao/Bonde';
import { brl } from '../../economy/Wallet';
import { DE_FORA } from '../../escola/historia/Cena';
import type { Anotacao } from '../../ui/Caderno';
import type { Opcao } from '../../ui/Escolha';
import { peca, pecasDe } from '../../visual/pecas';
import { Cenario, lampada, letreiro } from '../../lazer/pecas';
import type { CityData } from '../../world/city/CityData';
import type { Lampada } from '../../world/city/luz';
import { Montagem } from '../../world/servicos/Montagem';
import { Pessoa } from '../../world/comercio/gente';
import { conversa, ocupado, sorteia } from '../../world/comercio/util';
import type { Planta } from '../../world/servicos/Planta';
import type { PortaDaRua, Servico } from '../../world/servicos/dados';
import { atende } from '../../world/servicos/dados';
import type { Danca, FimDaDanca } from '../Danca';
import { BALADA } from '../dados';
import { noiteDe, type Mundo } from '../mundo';

const PI = Math.PI;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

DE_FORA.push(
  { id: 'jamanta', nome: 'Jamanta', jeito: 'rapaz', turma: 0, look: { skin: '#6b4430', hair: '#0f0c0a', corpo: 'forte', rosto: 5, barba: 'cavanhaque' }, roupa: { shirt: '#17181c', stripe: '#c9a23a', estampa: 'botoes', shorts: '#1d1f24', calca: true, cap: null } },
  { id: 'selene', nome: 'DJ Selene', jeito: 'moça', turma: 0, look: { skin: '#b07a52', hair: '#c9d2ea', corpo: 'magro', rosto: 1, mulher: true, solto: true }, roupa: { shirt: '#2a2350', stripe: '#c9d2ea', estampa: 'faixa', shorts: '#1b1b24', calca: true, cap: null } },
);

/** O meio da fachada, na calçada (a porta olha para +x). */
const FACHADA = { x: 769.9, z: -9 };
export function luzesDaBalada(data: CityData): Lampada[] {
  return [-4, 4].map((z) => ({ x: FACHADA.x + 2.6, z: FACHADA.z + z, r: 11, k: 0.9, cor: [0.86, 0.62, 1] as [number, number, number], y: data.heightAt(FACHADA.x + 2.6, FACHADA.z + z) + 3.4 }));
}

/** O que o bar serve: preço, quanto deixa a pessoa tonta e o que mata de sede. */
export const DRINQUES: { id: string; nome: string; detalhe: string; preco: number; sobe: number; sede: number; cor: string; gesto: string }[] = [
  { id: 'agua', nome: 'Água com gelo e limão', detalhe: 'Ajuda a passar a tontura', preco: 200, sobe: -0.14, sede: 30, cor: '#8fc8e0', gesto: 'agua' },
  { id: 'guarana', nome: 'Guaraná na taça', detalhe: 'Sem álcool', preco: 300, sobe: 0, sede: 22, cor: '#c8501e', gesto: 'refri_lata' },
  { id: 'cerveja', nome: 'Cerveja Sertã', detalhe: 'Tem álcool', preco: 500, sobe: 0.17, sede: 8, cor: '#e0a51c', gesto: 'cerveja' },
  { id: 'luacheia', nome: 'Lua Cheia', detalhe: 'O drinque da casa: coco, abacaxi e uma dose forte', preco: 900, sobe: 0.3, sede: 6, cor: '#8f7bff', gesto: 'suco' },
];
const DEMAIS = 1;

/** O Clube Lua Nova: a fila e a revista na porta, o bar, a pista, o camarote e a confusão que o segurança resolve. */
export class Balada {
  /** Noite em que já passou pela revista, em que pagou o camarote, em que foi posto para fora e em que a fama subiu. */
  liberou = -1;
  vip = -1;
  barrado = -1;
  private fama = -1;
  recorde = 0;
  private viu = false;
  /** De 0 (sóbrio) a 1 (o segurança leva embora). */
  tonto = 0;
  private sente = 0;
  private t = 0;
  private minutos: number;
  private dentroT = 0;
  private confusao = -1;
  /** O salão montado agora: quem está nele reage à música. */
  salao: { p: Planta; som: LoopSound; humor: number; corda?: (abre: boolean) => void; cara?: { provoca: boolean } } | null = null;
  readonly seguranca: Pessoa;

  constructor(private w: Mundo, private danca: Danca) {
    const { ctx } = w;
    this.minutos = ctx.clock.minutes;
    const s = this.servico;
    const porta = s.portas[0];
    // o segurança fica entre as duas portas, de costas para a parede
    const meio = s.portas.reduce((a, q) => a.add(V(q.x, q.y, q.z).divideScalar(s.portas.length)), V());
    const pe = V(meio.x + Math.cos(porta.ang) * 0.75, 0, meio.z + Math.sin(porta.ang) * 0.75);
    pe.y = w.city.data.pisoEm(pe.x, pe.z);
    const g = (this.seguranca = new Pessoa(ctx, { open: true }, { look: () => cara('jamanta'), pos: pe, yaw: PI / 2 - porta.ang, jeito: 'atende', quando: () => this.aberta }));
    this.fachada(meio, porta.ang);
    const papo = conversa(ctx, 'Jamanta', ['Já fui entregador de gelo. Daí o apelido: eu carregava o caminhão inteiro.', 'Meu trabalho é todo mundo voltar inteiro pra casa.', 'Briga aqui dura três segundos: um, dois e rua.']);
    ctx.ix.add({ name: 'Jamanta, segurança do Lua Nova', pos: pe.clone().setY(pe.y + 1.3), radius: 2.5, actions: () => (!g.aqui || ocupado() || ctx.player.anchor || ctx.player.carregando ? [] : [
      ...(this.pode ? [{ label: 'Entrar na balada', run: () => this.entra(porta) }] : [{ label: 'Mostrar a identidade', run: () => this.revista() }]), { label: 'Conversar', run: papo },
    ]) });
  }
  /** A frente da casa: o luminoso com a lua, o tapete vermelho e a fila com corda. */
  private fachada(meio: THREE.Vector3, ang: number): void {
    const { ctx, city } = this.w;
    const t = new Montagem(V(meio.x, meio.y, meio.z), PI / 2 - ang);
    const cena = new Cenario(ctx.b.scene, ctx.ix, () => this.w.garage.driving?.position ?? ctx.player.position, t.pos, 140, 'frente da balada');
    const [m, luz] = [new Montagem(t.pos, PI / 2 - ang), new Montagem(t.pos, PI / 2 - ang)];
    const y = (x: number, z: number) => { const p = t.em(x, 0, z); return city.data.pisoEm(p.x, p.z) - t.pos.y; };
    const nome = letreiro(8.6, 1.5, (g, w, h) => {
      g.fillStyle = '#150d2c';
      g.fillRect(0, 0, w, h);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `italic 900 ${h * 0.66}px Georgia, serif`;
      for (const [cor, larg] of [['#5a2a9a', 0.14], ['#ff4fa0', 0.05]] as const) (g.strokeStyle = cor), (g.lineWidth = h * larg), g.strokeText('Lua Nova', w * 0.54, h * 0.42, w * 0.72);
      g.fillStyle = '#ffd9ee';
      g.fillText('Lua Nova', w * 0.54, h * 0.42, w * 0.72);
      g.fillStyle = '#b9a0ff';
      g.font = `700 ${h * 0.17}px Arial`;
      g.fillText('SEXTA E SÁBADO · 18 ANOS OU MAIS', w * 0.54, h * 0.85, w * 0.7);
      // a lua fininha
      g.fillStyle = '#ffe9a0';
      g.beginPath();
      g.arc(h * 0.62, h * 0.5, h * 0.36, 0, 7);
      g.fill();
      g.fillStyle = '#150d2c';
      g.beginPath();
      g.arc(h * 0.77, h * 0.43, h * 0.32, 0, 7);
      g.fill();
    }, 90);
    nome.position.copy(t.em(0, 3.6, 1.46));
    nome.rotation.y = PI / 2 - ang;
    for (const [a, b] of [[[-4.4, 2.8], [4.4, 2.8]], [[-4.4, 4.4], [4.4, 4.4]], [[-4.4, 2.8], [-4.4, 4.4]], [[4.4, 2.8], [4.4, 4.4]]]) luz.haste([a[0], a[1], 1.5], [b[0], b[1], 1.5], 0.03, '#ff6ab4', 5);
    // tapete e a fila
    const lado = 3.2;
    const chao = y(lado, 1.6);
    m.caixa(1.7, 0.03, 2.5, lado, chao, 1.45, '#8a1f3a');
    for (const x of [lado - 1, lado + 1]) {
      let antes: [number, number, number] | null = null;
      for (const z of [0.5, 1.6, 2.7]) {
        const c = y(x, z);
        m.haste([x, c, z], [x, c + 0.95, z], 0.03, '#d8b24a', 8).bola(0.05, x, c + 0.99, z, '#e8c860').haste([x, c, z], [x, c + 0.04, z], 0.15, '#b8923a', 12);
        if (antes) for (let i = 0; i < 6; i++) {
          const P = (k: number): [number, number, number] => [x, antes![1] + (c + 0.88 - antes![1]) * k - Math.sin(k * PI) * 0.18, antes![2] + (z - antes![2]) * k];
          m.haste(P(i / 6), P((i + 1) / 6), 0.025, '#b02a4c', 5);
        }
        antes = [x, c + 0.88, z];
      }
    }
    const g = new THREE.Group();
    const acesas = luz.malha('luminoso', false);
    (acesas.material as THREE.Material).dispose();
    acesas.material = lampada();
    g.add(nome, m.malha('frente da balada'), acesas);
    cena.poe(g);
  }
  get servico(): Servico {
    return this.w.crime.m.servicos.find((s) => s.id === BALADA.servico)!;
  }
  get aberta(): boolean {
    return atende(this.servico, this.w.ctx.clock);
  }
  private get noite(): number {
    return noiteDe(this.w.ctx.clock).dia;
  }
  get celular(): boolean {
    return this.w.celular;
  }
  get noCamarote(): boolean {
    return this.vip === this.noite;
  }
  get pode(): boolean {
    return this.liberou === this.noite && this.barrado !== this.noite;
  }
  private get interiores() {
    return this.w.crime.m.interiores;
  }
  get dentro(): boolean {
    return this.interiores.dentro?.s.id === BALADA.servico;
  }
  tranca(s: Servico): string {
    if (s.id !== BALADA.servico || this.pode) return '';
    return this.barrado === this.noite ? 'Jamanta: "Hoje não. Você já deu trabalho demais. Volta outra noite."' : 'Jamanta: "Calma aí! Primeiro passa por mim. Identidade na mão."';
  }

  // ------------------------------------------------------------------ na porta

  /** O que falta na roupa (vazio = está bom). */
  private roupa(): string {
    const { look } = this.w.ctx.player;
    const p = pecasDe(look.outfit, look.aparencia.calcado);
    const falta: string[] = [];
    if (/^(sem|regata|basquete)/.test(p.topo)) falta.push('uma camisa com manga');
    if (/^(bermuda_azul|tactel|bermuda_florida)/.test(p.baixo)) falta.push('uma calça ou uma bermuda jeans, sem ser de praia ou de jogo');
    // (a roupa pronta de calça já vem com sapato)
    const o = look.outfit;
    if (/^chinelo/.test(p.pe) && !o.tenis && !(o.calca && !o.pecas)) falta.push('um calçado que não seja chinelo');
    return falta.length > 1 ? `${falta.slice(0, -1).join(', ')} e ${falta[falta.length - 1]}` : (falta[0] ?? '');
  }
  revista(): void {
    const { ctx, crime } = this.w;
    if (!this.w.livre()) return;
    const diz = (t: string) => `Jamanta: "${t}"`;
    if (this.barrado === this.noite) return ctx.hud.toast(this.tranca(this.servico), 5);
    if (crime.nivel) return ctx.hud.toast(diz('Com a polícia atrás de você? Nem pensar.'), 5);
    if (!this.viu) return this.explica(() => this.revista());
    const falta = this.roupa();
    const sujo = this.w.sujo() || (ctx.needs?.higiene ?? 100) < 22;
    if (falta || sujo) {
      const op: Opcao[] = [{ nome: 'Entendi', detalhe: 'Volto arrumado', cor: '#8a8f94', botao: 'Ok', faz: () => undefined }];
      if (falta) op.unshift({ nome: 'Onde eu compro?', detalhe: 'As lojas de roupa e de calçado', cor: '#2c63b8', botao: 'Ver no mapa', faz: () => this.loja() });
      return ctx.escolha!.open('A REVISTA DO JAMANTA', diz(`Identidade certa, 18 anos feitos. Mas ${falta ? `falta ${falta}` : 'esse cheiro e essa roupa suja não passam'}. ${falta ? 'Aqui tem regra de roupa.' : 'Toma um banho e põe roupa limpa.'}`), op);
    }
    const armado = crime.arsenal.tem.size ? ' A arma fica guardada comigo até você sair.' : '';
    ctx.escolha!.open('A REVISTA DO JAMANTA', diz(`Identidade certa, 18 anos feitos. Roupa boa.${armado} A entrada é ${brl(BALADA.entrada)}.`), [
      { nome: `Pagar e entrar · ${brl(BALADA.entrada)}`, detalhe: 'Vale a noite toda, pode sair e voltar', cor: '#8f5bff', botao: 'Entrar', faz: () => {
        if (!ctx.wallet.pay(BALADA.entrada)) return ctx.hud.toast(diz('Sem o da entrada não tem conversa.'), 4);
        this.liberou = this.noite;
        ctx.audio.oneShot('moeda', ctx.player.feet());
        this.entra(this.servico.portas[0]);
      } },
      { nome: 'Como funciona aqui?', detalhe: 'As regras da casa', cor: '#2c63b8', botao: 'Ouvir', faz: () => this.explica(() => this.revista()) },
      { nome: 'Agora não', cor: '#8a8f94', botao: 'Sair', faz: () => undefined },
    ]);
  }
  private loja(): void {
    const { ctx, crime } = this.w;
    const p = ctx.player.position;
    const { look } = ctx.player;
    const q = pecasDe(look.outfit, look.aparencia.calcado);
    const tipo = /^chinelo/.test(q.pe) ? 'calcados' : 'roupas';
    const s = crime.m.servicos.filter((k) => k.tipo === tipo).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (s) this.w.marca(s, `${s.nome} está no mapa. Lá tem ${tipo === 'calcados' ? 'sapato e tênis' : 'camisa e calça'}. ${peca('pe', q.pe).nome} não entra na balada.`);
  }
  private explica(depois: () => void): void {
    this.w.ctx.escolha!.open('COMO FUNCIONA O LUA NOVA', `1) Só entra maior de 18, com roupa arrumada: nada de chinelo, regata ou bermuda de praia. 2) Arma não entra. 3) No bar tem bebida com e sem álcool. Álcool demais faz a tela balançar, e quem passa do ponto vai embora: beba água para melhorar. 4) Na pista você dança no ritmo. 5) No camarote (${brl(BALADA.camarote)}) tem sofá e bebida sem álcool à vontade. 6) Arrumou briga, rua!`, [{ nome: 'Entendi!', cor: '#2f9a55', botao: 'Ok', faz: () => {
      this.viu = true;
      depois();
    } }]);
  }
  private entra(porta: PortaDaRua): void {
    this.interiores.entra(this.servico, porta);
  }

  // ------------------------------------------------------------------ lá dentro

  bar(): void {
    const { ctx } = this.w;
    const vip = this.vip === this.noite;
    ctx.escolha!.open('O BAR DO LUA NOVA', `${BALADA.dono}: "${this.tonto > 0.6 ? 'Ei, vai com calma. Aceita uma água?' : sorteia(['Manda o pedido, que eu faço dançando.', 'Hoje a lua tá boa pra um drinque!', 'Com ou sem álcool? Os dois são gostosos.'])}"`, DRINQUES.map((d) => {
      const preco = vip && d.sobe <= 0 ? 0 : d.preco;
      return { nome: `${d.nome} · ${preco ? brl(preco) : 'de graça no camarote'}`, detalhe: d.detalhe, cor: d.cor, botao: 'Pedir', faz: () => this.serve(d, preco) };
    }));
  }
  private serve(d: (typeof DRINQUES)[number], preco: number): void {
    const { ctx } = this.w;
    if (d.sobe > 0 && this.tonto > 0.8) return ctx.hud.toast(`${BALADA.dono}: "Pra você, só água agora. Ordem da casa."`, 4);
    if (preco && !ctx.wallet.pay(preco)) return ctx.hud.toast(`${BALADA.dono}: "Faltou dinheiro, meu bem."`, 3);
    if (!ctx.comer?.mostra(d.gesto)) ctx.audio.oneShot('drink', ctx.player.position);
    ctx.needs?.add('sede', d.sede);
    ctx.needs?.add('calor', -8);
    ctx.needs?.add('diversao', d.sobe > 0 ? 7 : 4);
    // (a cerveja já conta no gesto de beber)
    if (d.gesto !== 'cerveja') this.bebe(d.sobe);
    if (d.sobe > 0 && this.tonto > 0.5) ctx.hud.toast('Tudo começou a girar... Água ajuda. E nada de dirigir!', 4);
  }
  /** Um gole com (ou sem) álcool, aqui ou em qualquer lugar. */
  bebe(n: number): void {
    this.tonto = THREE.MathUtils.clamp(this.tonto + n, 0, DEMAIS);
  }

  dancar(pe: THREE.Vector3, olha: number): void {
    const { ctx } = this.w;
    const s = this.salao;
    if (!s || !this.w.livre()) return;
    const comeca = (nivel: 1 | 2) => this.danca.comeca({ pe, olha, som: s.som, nivel, reage: (bom) => {
      s.humor = bom ? 3 : 0;
      ctx.audio.multidao(pe, bom);
    }, fim: (r) => this.dancou(r, nivel) });
    ctx.escolha!.open('A PISTA', `As setas correm na fita, no ritmo da música. Aperte ${this.w.celular ? 'o botão da seta' : 'a mesma seta do teclado'} quando ela entrar na argola branca.${this.recorde ? ` Seu recorde: ${this.recorde} pontos.` : ''}`, [
      { nome: 'Dançar de leve', detalhe: 'Setas calmas', cor: '#58a03a', botao: 'Dançar', faz: () => comeca(1) },
      { nome: 'Ir para debaixo da lua', detalhe: 'Mais rápido: quem brilha aqui ganha fama', cor: '#8f5bff', botao: 'Dançar', faz: () => comeca(2) },
    ]);
  }
  private dancou(r: FimDaDanca, nivel: 1 | 2): void {
    const { ctx, crime } = this.w;
    if (r.parou) return;
    const n = ctx.needs;
    n?.add('diversao', 12 + Math.round(r.nota / 5));
    n?.add('energia', -7);
    n?.add('sede', -9);
    this.bebe(-0.08);
    ctx.clock.advance(6);
    this.recorde = Math.max(this.recorde, r.nota);
    const conta = `${r.nota} pontos, ${r.sequencia} seguidas.`;
    if (nivel === 2 && r.nota >= 75 && this.fama !== this.noite) {
      this.fama = this.noite;
      crime.fama(3);
      return ctx.hud.toast(`${conta} A DJ Selene virou a luz da lua para você: destaque da noite! A fama subiu.`, 6);
    }
    ctx.hud.toast(`${conta} ${r.nota >= 60 ? 'Mandou bem na pista!' : 'O bumbo marca a batida: siga ele.'}`, 4);
  }

  camarote(): void {
    const { ctx } = this.w;
    if (this.vip === this.noite) return ctx.hud.toast('Tonha do Camarote: "Pode subir, a casa é sua!"', 3);
    ctx.escolha!.open('O CAMAROTE', 'Tonha: "Sofá macio, vista da pista e água, guaraná e petisco à vontade. Vale a noite toda."', [
      { nome: `Pagar o camarote · ${brl(BALADA.camarote)}`, detalhe: 'A corda abre na hora', cor: '#c9a23a', botao: 'Pagar', faz: () => {
        if (!ctx.wallet.pay(BALADA.camarote)) return ctx.hud.toast('Tonha: "Ih, faltou. Mas a pista também é boa!"', 3);
        this.vip = this.noite;
        this.salao?.corda?.(true);
        ctx.audio.oneShot('estrela', ctx.player.position);
        ctx.hud.toast('Tonha: "Seja muito bem-vindo ao camarote!"', 4);
      } },
      { nome: 'Agora não', cor: '#8a8f94', botao: 'Sair', faz: () => undefined },
    ]);
  }

  /** Alguém esbarra de propósito: dá para resolver na conversa ou no empurrão. */
  provoca(): void {
    const { ctx, crime } = this.w;
    this.confusao = 1;
    const diz = (t: string, s = 5) => ctx.hud.toast(t, s);
    ctx.escolha!.open('ESBARRARAM EM VOCÊ', 'Um cara de camisa vermelha derruba bebida no seu braço. "Tá olhando o quê? Não gostou?" E agora?', [
      { nome: 'Deixar para lá', detalhe: 'Sorrir e sair de perto', cor: '#58a03a', botao: 'Sair', faz: () => {
        crime.fama(1);
        diz('Você riu e seguiu dançando. Quem viu achou bonito: a fama subiu um pouco.');
      } },
      { nome: '"Acontece! Foi sem querer?"', detalhe: 'Falar numa boa', cor: '#2c63b8', botao: 'Falar', faz: () => {
        if (Math.random() < 0.7) {
          ctx.needs?.add('sede', 22);
          ctx.needs?.add('diversao', 6);
          return diz('Ele ficou sem graça: "Foi mal, macho. Tô de cabeça quente." E pagou um guaraná para você.');
        }
        diz('Ele resmungou e foi embora. Melhor assim.');
      } },
      { nome: 'Empurrar de volta', detalhe: 'O Jamanta não gosta disso', cor: '#c23a34', botao: 'Empurrar', faz: () => {
        ctx.audio.arma('soco', ctx.player.position);
        this.fora('O Jamanta te pegou pela gola e te pôs na calçada. "Briga aqui, não. Volta outra noite."');
        crime.fama(-2);
      } },
    ]);
  }
  /** O segurança leva para a calçada, e hoje não entra mais. */
  fora(texto: string): void {
    this.barrado = this.noite;
    this.interiores.sai(texto);
  }

  // ------------------------------------------------------------------

  update(dt: number): void {
    const { ctx } = this.w;
    // passa com o tempo: umas quatro horas do máximo até nada
    const agora = ctx.clock.minutes;
    const passou = agora - this.minutos;
    this.minutos = agora;
    if (passou > 0) this.tonto = Math.max(0, this.tonto - passou / 240);
    if (!dt) return;
    this.sente += (this.tonto - this.sente) * Math.min(1, dt * 0.8);
    if (this.salao) this.salao.humor = Math.max(0, this.salao.humor - dt);
    if (!this.dentro) {
      this.dentroT = 0;
      this.confusao = -1;
      return;
    }
    // (o salão fica guardado entre uma visita e outra: a corda é que muda com a noite)
    if (!this.dentroT) this.salao?.corda?.(this.noCamarote);
    if (ocupado() || this.danca.ativa || !this.w.livre()) return;
    this.dentroT += dt;
    if (this.tonto >= 0.97) {
      this.tonto = 0.7;
      this.fora('Você passou do ponto. O Jamanta te segurou pelo braço e te pôs na calçada, com uma garrafa de água.');
      ctx.needs?.add('sede', 15);
      ctx.needs?.add('energia', -20);
      return;
    }
    // (uma vez por visita, depois de um tempo, e nem sempre)
    if (this.confusao < 0 && this.dentroT > 75) {
      this.confusao = 0;
      if (Math.random() < 0.6 && !ctx.player.anchor) this.provoca();
    }
  }
  /** A tontura na câmera: a vista balança, entorta e respira. */
  balanca(c: THREE.PerspectiveCamera, dt: number): void {
    const k = THREE.MathUtils.smoothstep(this.sente, 0.22, 1);
    if (k <= 0.001) return;
    this.t += dt;
    const t = this.t;
    const lado = V(1, 0, 0).applyQuaternion(c.quaternion);
    c.position.addScaledVector(lado, Math.sin(t * 0.9) * 0.28 * k);
    c.position.y += Math.sin(t * 1.3 + 1) * 0.1 * k;
    c.rotateZ((Math.sin(t * 0.8) * 0.16 + Math.sin(t * 1.9) * 0.05) * k);
    c.rotateY(Math.sin(t * 0.63) * 0.09 * k);
    c.rotateX(Math.sin(t * 1.1) * 0.045 * k);
    c.updateMatrixWorld();
  }

  linhas(marca: (p: { x: number; z: number }, texto: string) => void): Anotacao[] {
    return [{
      titulo: BALADA.nome, feito: this.recorde >= 75,
      detalhe: `${this.recorde ? `Recorde na pista: ${this.recorde} pontos. ` : ''}Sexta e sábado, das 22h às 4h, no Centro. Só maiores de 18, de calçado fechado e sem roupa de praia. Entrada: ${brl(BALADA.entrada)}.`,
      botao: 'Me leva lá', faz: () => marca(this.servico.portas[0], 'O Clube Lua Nova está no mapa. Fale com o Jamanta, na porta.'),
    }];
  }
  guarda(): Dados {
    return { liberou: this.liberou, vip: this.vip, barrado: this.barrado, fama: this.fama, recorde: this.recorde, viu: this.viu, tonto: this.tonto };
  }
  volta(d: Dados): void {
    d = dados(d);
    const dia = (x: unknown) => inteiro(x, -1, -1, 1e6);
    [this.liberou, this.vip, this.barrado, this.fama] = [dia(d.liberou), dia(d.vip), dia(d.barrado), dia(d.fama)];
    this.recorde = inteiro(d.recorde, 0, 0, 100);
    this.tonto = this.sente = num(d.tonto, 0, 0, 1);
    this.viu = d.viu === true;
    this.minutos = this.w.ctx.clock.minutes;
  }
}
