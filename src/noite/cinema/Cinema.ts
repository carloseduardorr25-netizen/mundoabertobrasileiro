import * as THREE from 'three';
import { dados, type Dados } from '../../core/Salvo';
import { vibra } from '../../core/Vibra';
import { brl } from '../../economy/Wallet';
import { Cenario, lampada, letreiro } from '../../lazer/pecas';
import { lookDe } from '../../escola/elenco';
import { quemE } from '../../escola/historia/Cena';
import type { PoseAnchor } from '../../player/Player';
import type { Anotacao } from '../../ui/Caderno';
import type { Opcao } from '../../ui/Escolha';
import { TelaDoEsporte, type BotaoDoJogo } from '../../ui/Esporte';
import type { CityData } from '../../world/city/CityData';
import type { Lampada } from '../../world/city/luz';
import { Montagem } from '../../world/servicos/Montagem';
import type { Pessoa } from '../../world/comercio/gente';
import { ocupa, ocupado, sorteia } from '../../world/comercio/util';
import type { Planta } from '../../world/servicos/Planta';
import type { Servico } from '../../world/servicos/dados';
import { ciume, corDe, eAmor, nomeDe, quemVem, vale, type Quem } from '../companhia';
import { CINEMA } from '../dados';
import type { Mundo } from '../mundo';
import { FILMES, filmeDe } from './filmes';
import { GOSTO } from './gosto';
import { Projetor, TELA, type Filme } from './Projetor';

const PI = Math.PI;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** O meio da fachada, na calçada (a porta olha para +x). */
const FACHADA = { x: 769.9, z: 13 };
export function luzesDoCinema(data: CityData): Lampada[] {
  return [-4, 4].map((z) => ({ x: FACHADA.x + 2.4, z: FACHADA.z + z, r: 11, k: 0.95, cor: [1, 0.86, 0.58] as [number, number, number], y: data.heightAt(FACHADA.x + 2.4, FACHADA.z + z) + 3.2 }));
}
/** O balcão da pipoca (centavos). */
export const LANCHES = [
  { id: 'pipoca', nome: 'Pipoca no saquinho', detalhe: 'Salgada, para comer durante o filme', preco: 250, cor: '#f2c12e' },
  { id: 'dupla', nome: 'Pipoca de balde', detalhe: 'Dá para dois: quem vai com você adora', preco: 450, cor: '#e0702a' },
  { id: 'guarana', nome: 'Guaraná no copo', detalhe: 'Mata a sede', preco: 200, cor: '#3fa05a' },
] as const;

/** A sala montada agora. */
export interface Salao {
  p: Planta;
  tela: THREE.MeshBasicMaterial;
  /** Assento de quem joga e de quem vai junto, e por onde se levanta. */
  lugar: [THREE.Vector3, THREE.Vector3, THREE.Vector3];
  olha: number;
  /** O meio da tela e o tamanho dela (m). */
  meio: THREE.Vector3;
  larg: number;
  feixe: THREE.Object3D;
  /** O susto e a risada da plateia (s que faltam). */
  susto: number;
  riso: number;
  junto: Pessoa | null;
}

const BOTAO: Record<'pipoca' | 'cochicha' | 'mao', BotaoDoJogo> = {
  pipoca: { id: 'pipoca', nome: 'Pipoca', teclas: ['KeyE', 'Digit1'], letra: 'E', grande: true },
  cochicha: { id: 'cochicha', nome: 'Cochichar', teclas: ['KeyR', 'Digit2'], letra: 'R' },
  mao: { id: 'mao', nome: 'Dar a mão', teclas: ['KeyF', 'Digit3'], letra: 'F' },
};

/** O Cine Jangada: o bilhete, a pipoca, a sala escura e os três filmes. */
export class Cinema {
  /** O ingresso na mão: que filme e com quem. */
  bilhete: { filme: Filme['id']; com: Quem | null; visto?: boolean } | null = null;
  pipoca: 0 | 1 | 2 = 0;
  readonly vistos = new Set<Filme['id']>();
  private viu = false;
  salao: Salao | null = null;
  projetor: Projetor | null = null;
  private ancora: PoseAnchor | null = null;
  private readonly tela: TelaDoEsporte;
  private abre = 0;
  private luz = 1;
  private bocado = 0;
  private mordidas = 0;
  private falou = 0;
  private bronca = 0;
  private deuMao = false;
  private respostaT = 0;
  private ganho = 0;
  private escrita = '';

  constructor(private w: Mundo) {
    this.tela = new TelaDoEsporte(w.celular);
    this.fachada();
  }
  get servico(): Servico {
    return this.w.crime.m.servicos.find((s) => s.id === CINEMA.servico)!;
  }
  get celular(): boolean {
    return this.w.celular;
  }
  private get interiores() {
    return this.w.crime.m.interiores;
  }
  get dentro(): boolean {
    return this.interiores.dentro?.s.id === CINEMA.servico;
  }
  get ativo(): boolean {
    return !!this.projetor;
  }

  /** A marquise acesa, as letras do dia e os três cartazes na parede. */
  private fachada(): void {
    const { ctx, city } = this.w;
    const s = this.servico;
    const { ang } = s.portas[0];
    const meio = s.portas.reduce((a, q) => a.add(V(q.x, q.y, q.z).divideScalar(s.portas.length)), V());
    const giro = PI / 2 - ang;
    const cena = new Cenario(ctx.b.scene, ctx.ix, () => this.w.garage.driving?.position ?? ctx.player.position, meio, 140, 'frente do cinema');
    const [m, luz] = [new Montagem(meio, giro), new Montagem(meio, giro)];
    const g = new THREE.Group();
    const poe = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => (o.position.copy(m.em(x, y, z)), (o.rotation.y = giro + ry), g.add(o));
    // a marquise avança sobre a calçada, com lâmpadas na beirada
    m.caixa(11.6, 0.66, 2.1, 0, 2.95, 1.1, '#7a1420').caixa(11.8, 0.08, 2.3, 0, 2.9, 1.1, '#e8c860').caixa(11.8, 0.08, 2.3, 0, 3.61, 1.1, '#e8c860');
    for (let i = 0; i <= 28; i++) luz.bola(0.055, -5.7 + i * 0.407, 2.87, 2.18, '#ffe9a8', 1, 1);
    for (const x of [-5.85, 5.85]) for (let i = 0; i < 5; i++) luz.bola(0.055, x, 2.87, 0.3 + i * 0.42, '#ffe9a8', 1, 1);
    for (let i = 0; i < 4; i++) for (const z of [0.7, 1.6]) luz.caixa(0.5, 0.02, 0.5, -4.2 + i * 2.8, 2.87, z, '#fff0c4');
    const letras = letreiro(9.6, 0.46, (c, w, h) => {
      c.fillStyle = '#fdf6e0';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#1b1a1c';
      c.font = `900 ${h * 0.68}px Arial Black, Arial`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('HOJE: FUGA NA LADEIRA · A SOMBRA DO CAJUEIRO · O NOIVO ERROU DE IGREJA', w / 2, h * 0.54, w * 0.97);
      c.strokeStyle = 'rgba(0,0,0,.16)';
      for (const k of [0.04, 0.96]) (c.beginPath(), c.moveTo(0, h * k), c.lineTo(w, h * k), c.stroke());
    }, 110);
    poe(letras, 0, 3.28, 2.17);
    // os cartazes em vitrines com moldura dourada e luz em cima
    FILMES.forEach((f, i) => {
      const q = letreiro(1.1, 1.62, f.cartaz, 260);
      const x = [-5.1, 3.75, 5.2][i];
      m.caixa(1.3, 1.84, 0.1, x, 0.72, 0.36, '#c9a23a').caixa(1.18, 1.7, 0.04, x, 0.79, 0.41, '#1a1416');
      luz.caixa(1.0, 0.05, 0.1, x, 2.6, 0.46, '#fff0c4');
      poe(q, x, 1.64, 0.44);
    });
    // a jangada de lâmpadas em cima da marquise
    const B: [number, number][] = [[-1.3, 5.42], [1.3, 5.42], [1.55, 5.7], [-1.5, 5.64], [-1.3, 5.42]];
    for (let i = 1; i < B.length; i++) luz.haste([B[i - 1][0], B[i - 1][1], 1.5], [B[i][0], B[i][1], 1.5], 0.03, '#ff9a4a', 5);
    const vela: [number, number][] = [[0.1, 5.7], [0.1, 7.2], [1.25, 5.95], [0.1, 5.8]];
    for (let i = 1; i < vela.length; i++) luz.haste([vela[i - 1][0], vela[i - 1][1], 1.5], [vela[i][0], vela[i][1], 1.5], 0.03, '#ffe9a8', 5);
    for (const x of [-4.2, 4.2]) m.haste([x, 3.6, 1.3], [x, 4.0, 1.3], 0.05, '#4a3a2c');
    // o tapete até a porta
    const p = m.em(0, 0, 1.2);
    m.caixa(2.4, 0.03, 2.2, 0, city.data.pisoEm(p.x, p.z) - meio.y, 1.3, '#8a1f2a');
    const acesas = luz.malha('lâmpadas da marquise', false);
    (acesas.material as THREE.Material).dispose();
    acesas.material = lampada();
    g.add(m.malha('frente do cinema'), acesas);
    cena.poe(g);
  }

  // ------------------------------------------------------------------ a bilheteria e a pipoca

  private diz(t: string): string {
    return `${CINEMA.dono}: "${t}"`;
  }
  private explica(depois: () => void): void {
    this.w.ctx.escolha!.open('COMO FUNCIONA O CINE JANGADA', `1) Escolha o filme e com quem você vai: sozinho, com um amigo ou com a namorada. O ingresso é ${brl(CINEMA.entrada)} por pessoa. 2) Compre pipoca no balcão do lado. 3) Passe pela cortina e sente na poltrona marcada. 4) No escuro você pode comer pipoca e cochichar com quem está do lado, mas só nas partes calmas, senão a sala reclama. 5) Na saída, conversem sobre o filme: cada um tem o seu gosto!`, [{ nome: 'Entendi!', cor: '#2f9a55', botao: 'Ok', faz: () => {
      this.viu = true;
      depois();
    } }]);
  }
  bilheteria(): void {
    const { ctx } = this.w;
    if (ocupado() || this.ativo) return;
    if (!this.viu) return this.explica(() => this.bilheteria());
    if (this.bilhete && !this.bilhete.visto) return ctx.hud.toast(this.diz(`Seu ingresso é para "${filmeDe(this.bilhete.filme).nome}". A sala é passando a cortina!`), 4);
    ctx.escolha!.open('CINE JANGADA', this.diz(sorteia(['Qual vai ser hoje?', 'Três filmes, uma tela e muita pipoca.', 'Escolhe com carinho, que o escuro é o mesmo.'])), [
      ...FILMES.map((f): Opcao => ({ nome: `${f.nome} · ${f.genero}`, detalhe: `${f.frase}${this.vistos.has(f.id) ? ' (você já viu)' : ''}`, cor: f.cor, botao: 'Escolher', faz: () => this.comQuem(f) })),
      { nome: 'Como funciona aqui?', detalhe: 'Ingresso, pipoca e sala escura', cor: '#2c63b8', botao: 'Ouvir', faz: () => this.explica(() => this.bilheteria()) },
    ]);
  }
  private comQuem(f: Filme): void {
    const { ctx } = this.w;
    const l = quemVem(ctx);
    ctx.escolha!.open(f.nome.toUpperCase(), this.diz(l.length ? 'Um ingresso ou dois?' : 'Um ingresso, então? Quando tiver amizade firme (40 pontos), dá para chamar alguém.'), [
      { nome: `Ir só · ${brl(CINEMA.entrada)}`, detalhe: 'Você e o filme', cor: '#4a5a6a', botao: 'Comprar', faz: () => this.compra(f, null) },
      ...l.map((id): Opcao => ({ nome: `Com ${nomeDe(id)} · ${brl(CINEMA.entrada * 2)}`, detalhe: eAmor(id) ? 'Um encontro no escurinho' : 'Sessão entre amigos', cor: corDe(id), botao: 'Chamar', faz: () => this.compra(f, id) })),
    ]);
  }
  compra(f: Filme, com: Quem | null): void {
    const { ctx } = this.w;
    if (!ctx.wallet.pay(CINEMA.entrada * (com ? 2 : 1))) return ctx.hud.toast(this.diz('Ih, faltou dinheiro para o ingresso.'), 3);
    ctx.audio.oneShot('moeda', ctx.player.feet());
    this.bilhete = { filme: f.id, com };
    if (!com) return ctx.hud.toast(this.diz(`Um para "${f.nome}". Passe pela cortina e sente na poltrona marcada!`), 5);
    ocupa();
    ctx.hud.fade(`${nomeDe(com)} está chegando...`, () => {
      ctx.clock.advance(20);
      this.chama();
      ciume(ctx, com);
      ctx.audio.oneShot('door', ctx.player.feet());
      ctx.hud.toast(`${nomeDe(com)}: "${GOSTO[com]?.ama === f.id ? `${f.nome}? Era o que eu mais queria ver!` : GOSTO[com]?.foge === f.id ? 'Esse? ...Tá bom. Mas tu segura a minha mão se precisar.' : 'Cheguei! Bora pegar lugar bom.'}"`, 6);
    }, 700);
  }
  /** Quem vem junto aparece na entrada e, depois, na poltrona do lado. */
  chama(): void {
    const { salao } = this;
    const com = this.bilhete?.com;
    if (!salao || !com) return;
    const { p } = salao;
    const b = this.bilhete;
    const look = () => lookDe(quemE(com)!);
    p.pessoa(look, -1.5, -4.4, 0.4, 'atende', 0, () => this.bilhete === b && !this.projetor);
    const q = (salao.junto = p.pessoa(look, 0, 0, PI, 'sentado', 0, () => this.bilhete === b && !!this.projetor));
    q.o.pos.copy(salao.lugar[1]);
  }
  lanche(): void {
    const { ctx } = this.w;
    if (ocupado()) return;
    ctx.escolha!.open('O BALCÃO DA PIPOCA', 'Quentinha, estourada agora. Sem ela o filme não tem graça!', LANCHES.map((l): Opcao => {
      const ja = l.id !== 'guarana' && this.pipoca > 0;
      return { nome: `${l.nome} · ${brl(l.preco)}`, detalhe: ja ? 'Você já tem pipoca' : l.detalhe, cor: l.cor, apagada: ja, botao: 'Comprar', faz: () => {
        if (!ctx.wallet.pay(l.preco)) return ctx.hud.toast('"Faltou uns trocados, meu bem."', 3);
        ctx.audio.oneShot('moeda', ctx.player.feet());
        if (l.id === 'guarana') {
          if (!ctx.comer?.mostra('refri_lata')) ctx.audio.oneShot('drink', ctx.player.position);
          return void ctx.needs?.add('sede', 22);
        }
        this.pipoca = l.id === 'dupla' ? 2 : 1;
        ctx.hud.toast(l.id === 'dupla' ? 'Um balde de pipoca! Leva para a sala.' : 'Saquinho de pipoca na mão. Leva para a sala.', 4);
      } };
    }));
  }

  // ------------------------------------------------------------------ a sessão

  sentar(): void {
    const { ctx } = this.w;
    const s = this.salao;
    if (!s || !this.bilhete || this.bilhete.visto || this.ativo || !this.w.livre()) return;
    ocupa();
    ctx.hud.fade('As luzes estão se apagando...', () => this.comeca(), 700);
  }
  comeca(): void {
    const s = this.salao;
    const b = this.bilhete;
    if (!s || !b) return;
    const { ctx } = this.w;
    this.projetor = new Projetor(this.w.renderer, ctx.audio, s.meio.clone(), filmeDe(b.filme), s.tela, this.celular);
    // (o som da tela enche a sala: ouve-se de perto)
    this.projetor.aoSusto = () => {
      s.susto = 1.1;
      vibra(0.8, 260);
      if (b.com && this.mordidas && Math.random() < 0.5) this.responde(`${nomeDe(b.com)} derrubou metade da pipoca!`);
    };
    this.projetor.aoRiso = () => {
      s.riso = 2;
      ctx.audio.multidao(s.meio, true);
    };
    [this.abre, this.bocado, this.falou, this.bronca, this.respostaT, this.ganho, this.escrita] = [0, 0, 0, 0, 0, 0, ''];
    this.mordidas = 0;
    this.deuMao = false;
    const pipoca = new THREE.Group();
    if (this.pipoca) {
      const k = this.pipoca === 2 ? 1.45 : 1;
      const copo = new THREE.Mesh(new THREE.CylinderGeometry(0.075 * k, 0.055 * k, 0.15 * k, 12), new THREE.MeshLambertMaterial({ color: '#d8302a' }));
      const monte = new THREE.Mesh(new THREE.IcosahedronGeometry(0.075 * k, 1), new THREE.MeshLambertMaterial({ color: '#fff0b8', flatShading: true }));
      monte.position.y = 0.08 * k;
      monte.scale.y = 0.6;
      pipoca.add(copo, monte);
      s.p.alvo.add(pipoca);
    }
    const [lugar, , sai] = s.lugar;
    this.ancora = {
      kind: 'sit', pos: lugar.clone(), yaw: s.olha, exit: sai.clone(), locked: true,
      cena: () => (this.projetor ? { poe: (root, modelo, m, dt) => {
        root.position.copy(lugar);
        modelo.position.set(0, -0.8, 0);
        modelo.rotation.set(0, s.olha, 0);
        m.pose('cinema', dt, () => {
          m.senta();
          m.armL.rotation.set(-0.45, 0, 0.1);
          m.elbowL.rotation.x = -1.15;
          const k = this.bocado > 0 ? Math.sin(this.bocado * PI) : 0;
          m.armR.rotation.set(-0.5 - k * 0.75, 0, k * 0.25);
          m.elbowR.rotation.x = -1.1 - k * 1.05;
          m.head.rotation.set(-0.08 + k * 0.1, this.respostaT > 0 && this.bilhete?.com ? 0.35 * s.p.e : 0, 0);
          if (s.susto > 0) (m.armL.rotation.x -= s.susto * 1.2), (m.armR.rotation.x -= s.susto * 1.2), (m.spine.rotation.x = -0.12 * s.susto);
        });
        const f = V(Math.sin(s.olha), 0, Math.cos(s.olha));
        pipoca.position.copy(lugar).addScaledVector(f, 0.3).setY(lugar.y + 0.2);
      }, mira: () => lugar.clone().setY(lugar.y + 0.6) } : null),
      onExit: () => pipoca.removeFromParent(),
    };
    ctx.player.takePose(this.ancora);
    const namora = b.com && eAmor(b.com) && ctx.escola?.historia.namoradas.includes(b.com);
    this.tela.abre({ modo: 'cinema', times: null, botoes: [...(this.pipoca ? [BOTAO.pipoca] : []), ...(b.com ? [BOTAO.cochicha] : []), ...(namora ? [BOTAO.mao] : [])], sair: () => this.acaba(true) });
  }
  private responde(t: string): void {
    this.respostaT = 3.2;
    this.tela.tempo(t);
  }
  private aperta(): void {
    const { tela, bilhete, projetor } = this;
    const s = this.salao!;
    const { ctx } = this.w;
    const com = bilhete?.com;
    if (tela.apertou('pipoca') && this.bocado <= 0) {
      this.bocado = 1;
      this.mordidas++;
      ctx.audio.canta([[2600, 0, 0.03, 0.05, 'square'], [1900, 0.07, 0.03, 0.05, 'square'], [2300, 0.14, 0.03, 0.04, 'square']]);
      if (this.mordidas <= 6) (ctx.needs?.add('fome', 3), ctx.needs?.add('sede', -1));
      if (this.mordidas === 3 && com && this.pipoca === 2) (this.ganho += 2), this.responde(`${nomeDe(com)} pegou um punhado do balde.`);
    }
    if (!com) return;
    if (tela.apertou('cochicha') && this.respostaT <= 0) {
      if (projetor!.tomada?.calma) {
        const f = GOSTO[com]?.cochicha ?? ['Tô gostando!', 'Shh, olha agora!'];
        this.responde(`${nomeDe(com)}, baixinho: "${f[this.falou % 2]}"`);
        if (this.falou++ < 2) this.ganho += 2;
      } else {
        this.responde(sorteia(['"Shhhh!" Alguém reclamou lá de trás.', '"Ô do celular! Silêncio!"', 'Dona Zuleide apontou a lanterna para você.']));
        if (++this.bronca === 2) (this.ganho -= 3), ctx.audio.multidao(s.meio, false);
      }
    }
    if (tela.apertou('mao') && !this.deuMao) {
      this.deuMao = true;
      this.ganho += 3;
      tela.botao('mao', 'De mãos dadas', false);
      this.responde(`${nomeDe(com)} entrelaçou os dedos nos seus.`);
    }
  }

  update(dt: number): void {
    const { salao: s, projetor: q } = this;
    const { ctx } = this.w;
    if (!this.dentro) {
      if (q) this.fecha();
      // foi embora sem ver o filme: quem veio junto fica chateado
      const b = this.bilhete;
      if (b?.com && !b.visto) {
        vale(ctx, b.com, -4);
        ctx.hud.toast(`${nomeDe(b.com)}: "Ué, e o filme? Me fez vir até aqui à toa."`, 5);
      }
      this.bilhete = null;
      this.pipoca = 0;
      return;
    }
    if (!s || !dt) return;
    s.susto = Math.max(0, s.susto - dt);
    s.riso = Math.max(0, s.riso - dt);
    const alvo = q ? 0.15 : 1;
    if (Math.abs(this.luz - alvo) > 0.002) this.interiores.penumbra((this.luz += (alvo - this.luz) * Math.min(1, dt * 1.6)));
    s.feixe.visible = !!q;
    if (!q) return;
    if (ctx.player.anchor !== this.ancora) return this.fecha();
    this.abre += dt;
    this.bocado = Math.max(0, this.bocado - dt / 0.85);
    this.tela.update(dt);
    this.aperta();
    this.tela.limpa();
    q.update(dt);
    // (a claridade do filme treme na tela)
    s.tela.color.setScalar( Math.min(1, this.abre / 1.2));
    if (q.legenda !== this.escrita) this.tela.dica((this.escrita = q.legenda));
    if (this.respostaT > 0 && (this.respostaT -= dt) <= 0) this.tela.tempo('');
    if (q.acabou) this.acaba(false);
  }

  private fecha(): void {
    const { ctx } = this.w;
    this.projetor?.descarta();
    this.projetor = null;
    this.tela.fecha();
    if (ctx.player.anchor === this.ancora) ctx.player.standUp();
    this.ancora = null;
    if (this.salao) (this.salao.tela.color.set('#e9e6df'), this.salao.tela.color.multiplyScalar(0.5));
  }
  private acaba(parou: boolean): void {
    const b = this.bilhete;
    const { ctx } = this.w;
    const { ganho } = this;
    this.fecha();
    if (!b) return;
    this.pipoca = 0;
    if (parou) {
      this.bilhete = null;
      if (b.com) vale(ctx, b.com, -2);
      return ctx.hud.toast(b.com ? `Você saiu no meio do filme. ${nomeDe(b.com)} saiu atrás, sem entender.` : 'Você saiu no meio do filme.', 4);
    }
    const nova = !this.vistos.has(b.filme);
    this.vistos.add(b.filme);
    ctx.clock.advance(55);
    ctx.needs?.add('diversao', nova ? 38 : 20);
    ctx.needs?.add('energia', 4);
    if (!b.com) {
      this.bilhete = null;
      return ctx.hud.toast(this.vistos.size === FILMES.length && nova ? 'Você viu os três filmes do Cine Jangada! Dona Zuleide te chamou de cinéfilo.' : sorteia(['As luzes se acenderam. Que sessão boa!', 'Fim. A rua lá fora parece até outra.']), 5);
    }
    b.visto = true;
    this.conversa(b.com, b.filme, ganho);
  }
  /** Na saída: o que cada um achou. */
  private conversa(com: Quem, filme: Filme['id'], ganho: number): void {
    const { ctx } = this.w;
    const g = GOSTO[com];
    const amou = g?.ama === filme;
    const total = ganho + (amou ? 6 : g?.foge === filme ? 1 : 4);
    const fim = (n: number, t: string) => () => {
      vale(ctx, com, Math.max(-6, Math.min(16, total + n)));
      ctx.hud.toast(`${nomeDe(com)}: "${t}"`, 6);
    };
    const imita = { acao: '"Homem sério não olha para trás!"', terror: '(Fazer a voz do cajueiro)', comedia: '"Mééééé!"' }[filme];
    const op: Opcao[] = [
      { nome: amou ? '"Foi bom demais! Vejo de novo contigo."' : '"E tu, gostou? Da próxima escolhe tu."', detalhe: 'Ligar para o que a pessoa achou', cor: '#c0506a', botao: 'Dizer', faz: fim(4, amou ? 'Fechado! A próxima eu pago a pipoca.' : 'Assim eu aceito. Vou escolher um que tu vai adorar.') },
      { nome: imita, detalhe: 'Imitar a melhor cena', cor: '#c9962a', botao: 'Imitar', faz: fim(g?.foge === filme ? 0 : 3, g?.foge === filme ? 'Para com isso que eu já ia esquecendo!' : 'KKKK! Tu é besta demais. Faz de novo!') },
      { nome: '"Dormi na metade."', detalhe: 'Sinceridade demais', cor: '#8a8f94', botao: 'Dizer', faz: fim(-5, 'Eu ouvi. O roncado atrapalhou o filme.') },
    ];
    ctx.escolha!.open('NA SAÍDA DO CINEMA', `${nomeDe(com)}: "${amou ? g!.amou : (g?.nemTanto ?? 'Gostei de vir!')}" O que você diz?`, amou ? op : [op[1], op[0], op[2]]);
  }

  /** Atrás da poltrona, com a plateia no escuro; depois a tela enche a vista. */
  camera(c: THREE.PerspectiveCamera): boolean {
    const { salao: s, projetor: q } = this;
    if (!s || !q) return false;
    const k = THREE.MathUtils.smoothstep(this.abre, 2.2, 5.5);
    const de = V(Math.sin(s.olha), 0, Math.cos(s.olha));
    const alto = this.w.celular && c.aspect < 1;
    const longe = THREE.MathUtils.lerp(13.2, alto ? 12 : 9.6, k);
    c.position.copy(s.meio).addScaledVector(de, -longe);
    c.position.y = s.p.origem.y + THREE.MathUtils.lerp(2.15, 2.5, k);
    // a tela cabe inteira, de lado a lado e de cima a baixo
    const cabe = THREE.MathUtils.lerp(0.56, 0.93, k);
    const larg = s.larg / 2 / cabe;
    const altura = s.larg / TELA / 2 / (cabe * 0.9);
    const fov = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.max(larg / c.aspect, altura) / longe));
    c.lookAt(s.meio.x, s.meio.y - THREE.MathUtils.lerp(0.55, 0.12, k), s.meio.z);
    if (Math.abs(c.fov - fov) > 0.01) (c.fov = Math.min(95, fov)), c.updateProjectionMatrix();
    return true;
  }

  linhas(marca: (p: { x: number; z: number }, texto: string) => void): Anotacao[] {
    return [{
      titulo: CINEMA.nome, feito: this.vistos.size === FILMES.length,
      detalhe: `Filmes vistos: ${this.vistos.size} de ${FILMES.length}. Todo dia à tarde e à noite, no Centro, do lado do Lua Nova. Ingresso: ${brl(CINEMA.entrada)}. Dá para ir só, com amigo ou em encontro.`,
      botao: 'Me leva lá', faz: () => marca(this.servico.portas[0], `O ${CINEMA.nome} está no mapa.`),
    }];
  }
  guarda(): Dados {
    return { vistos: [...this.vistos], viu: this.viu };
  }
  volta(d: Dados): void {
    d = dados(d);
    this.vistos.clear();
    for (const q of Array.isArray(d.vistos) ? d.vistos : []) if (FILMES.some((f) => f.id === q)) this.vistos.add(q as Filme['id']);
    this.viu = d.viu === true;
    this.bilhete = null;
    this.pipoca = 0;
  }
}
