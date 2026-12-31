import * as THREE from 'three';
import { bola, cil, cx, junta } from '../amizade/coisas';
import { inteiro, num, type Dados } from '../core/Salvo';
import type { Nota } from '../core/Audio';
import { brl } from '../economy/Wallet';
import type { Action, Interactable } from '../interaction/Interaction';
import type { Parado } from '../vehicles/Transito';
import { ocupado, passaTempo, sorteia } from '../world/comercio/util';
import { achaCalcada, Figurante, foraDaVista, naVia, pisoDe, type LugarDaRua, type MundoDaRua } from './gente';

export type Surpresa = 'pelada' | 'aniversario' | 'carro' | 'carteira' | 'briga';
/** Quando cada surpresa pode aparecer (horas) e o espaço que pede na calçada (meia medida). */
const QUANDO: Record<Surpresa, { h: [number, number]; caixa: [number, number] }> = {
  pelada: { h: [15, 18.3], caixa: [1, 0.4] },
  aniversario: { h: [16, 21], caixa: [2, 0.45] },
  carro: { h: [7, 20], caixa: [2.4, 0.4] },
  carteira: { h: [7, 19], caixa: [0.6, 0.4] },
  briga: { h: [8, 20], caixa: [1.6, 0.4] },
};
const PARABENS: Nota[] = [[392, 0], [440, 0.28], [523, 0.56], [440, 0.9], [523, 1.2], [659, 1.5], [587, 1.9], [523, 2.2], [659, 2.5], [784, 2.85]].map(([f, t]) => [f, t, 0.3, 0.06, 'triangle'] as Nota);

const BRIGAS = [
  {
    a: ['Teu galo canta às três da manhã!', 'Três da manhã! Todo dia!', 'Vou fazer uma canja!'], b: ['Galo canta quando quer!', 'Ele é pontual, só isso!', 'Encosta no meu galo pra tu ver!'],
    certo: ['Que tal o galo dormir no quarto dos fundos?', 'Boa ideia! Lá é escuro, ele só canta quando clarear.'], errado: ['Compra um galo também, que empata.', 'Aí são dois galos! Tu é doido?'],
  },
  {
    a: ['A tua mangueira suja minha calçada!', 'Varro três vezes por dia!', 'Chove manga na minha roupa!'], b: ['E as mangas que tu come?', 'Árvore não tem vergonha, não!', 'Pede pra ela parar, então!'],
    certo: ['Um varre, o outro divide a manga.', 'Fechado! Mas as maiores são minhas. Tá, metade.'], errado: ['Derruba logo a árvore.', 'Derrubar? Tá maluco! É do tempo da minha avó!'],
  },
  {
    a: ['Devolve minha escada!', 'Emprestei em 1998!', 'Era pra ser só um dia!'], b: ['Que escada? Ah... aquela?', 'Achei que era presente!', 'Eu ia devolver semana que vem!'],
    certo: ['Devolve hoje e leva um café junto.', 'Justo. O café eu passo agora mesmo!'], errado: ['Escada boa é escada dos outros.', 'Tá do lado de quem, afinal?'],
  },
];
const DONOS: [string, 'senhora' | 'senhor'][] = [['Seu Abelardo', 'senhor'], ['Dona Marluce', 'senhora'], ['Seu Ribamar', 'senhor'], ['Dona Creusa', 'senhora']];

interface Cenario {
  que: Surpresa;
  l: LugarDaRua;
  gente: Figurante[];
  coisas: THREE.Object3D[];
  pontos: Interactable[];
  carro: Parado | null;
  /** Já foi resolvido: pode sumir quando ninguém olhar. */
  feito: boolean;
  t: number;
  cada: (dt: number, d: number) => void;
}

/** Surpresas de rua: aparecem perto de quem anda pelo bairro, uma de cada vez. */
export class Acontecimentos {
  atual: Cenario | null = null;
  /** A carteira que você achou e ainda não devolveu. */
  carteira: { valor: number; x: number; z: number; quem: number; ate: number } | null = null;
  private dono: { f: Figurante; ponto: Interactable } | null = null;
  private falta = 100;
  private ultimas: Surpresa[] = [];

  constructor(private w: MundoDaRua) {}

  // ------------------------------------------------------------ montar e desmontar

  nasce(qual?: Surpresa, onde?: LugarDaRua | null): boolean {
    const h = this.w.ctx.clock.hour;
    const ops = (Object.keys(QUANDO) as Surpresa[]).filter((q) => h >= QUANDO[q].h[0] && h < QUANDO[q].h[1] && !this.ultimas.includes(q) && (q !== 'carteira' || !this.carteira));
    const que = qual ?? (ops.length ? sorteia(ops) : null);
    if (!que) return false;
    const l = onde ?? achaCalcada(this.w, que === 'carteira' ? 12 : 26, que === 'carteira' ? 26 : 52, QUANDO[que].caixa, que === 'pelada' ? (v) => v.pista < 8.5 && !/avenida/.test(v.tipo) : undefined);
    if (!l) return false;
    this.tira();
    const c: Cenario = (this.atual = { que, l, gente: [], coisas: [], pontos: [], carro: null, feito: false, t: 0, cada: () => undefined });
    ({ pelada: () => this.pelada(c), aniversario: () => this.aniversario(c), carro: () => this.quebrado(c), carteira: () => this.perdida(c), briga: () => this.briga(c) })[que]();
    if (this.atual !== c) return false;
    this.ultimas = [que, ...this.ultimas].slice(0, 2);
    return true;
  }
  tira(): void {
    const c = this.atual;
    if (!c) return;
    c.gente.forEach((f) => f.some());
    c.coisas.forEach((o) => (o.removeFromParent(), o.traverse((q) => { const m = q as THREE.Mesh; if (m.isMesh) m.geometry.dispose(), (m.material as THREE.Material).dispose(); })));
    c.pontos.forEach((p) => this.w.ctx.ix.tira(p));
    if (c.carro) this.w.transito.tiraParado(c.carro);
    this.atual = null;
  }
  private pessoa(c: Cenario, nome: string, jeito: 'senhora' | 'senhor' | 'moça' | 'rapaz', ao: number, at: number, olha: number, base?: Figurante['base'], roupa?: object): Figurante {
    const p = this.em(c.l, ao, at);
    const f = new Figurante(this.w, nome, jeito, p.x, p.z, olha, base, roupa);
    c.gente.push(f);
    return f;
  }
  /** Um ponto do lugar: `ao` metros seguindo a rua, `at` metros para longe da pista. */
  private em(l: LugarDaRua, ao: number, at: number): { x: number; z: number } {
    return { x: l.x + l.dx * ao - l.dz * at * l.lado, z: l.z + l.dz * ao + l.dx * at * l.lado };
  }
  /** Olhando para a pista. */
  private praRua(l: LugarDaRua): number {
    return Math.atan2(l.dz * l.lado, -l.dx * l.lado);
  }
  private poe(c: Cenario, o: THREE.Object3D, ao: number, at: number, ry = this.praRua(c.l)): THREE.Object3D {
    const p = this.em(c.l, ao, at);
    o.position.set(p.x, pisoDe(this.w, p.x, p.z), p.z);
    o.rotation.y = ry;
    this.w.ctx.b.scene.add(o);
    c.coisas.push(o);
    return o;
  }
  private ponto(c: Cenario, nome: string, p: { x: number; z: number }, raio: number, acoes: () => Action[]): Interactable {
    const { ctx } = this.w;
    const i = ctx.ix.add({ name: nome, pos: new THREE.Vector3(p.x, pisoDe(this.w, p.x, p.z) + 1.1, p.z), radius: raio, corpo: 1, passagem: 0.3, actions: () => (c.feito || ocupado() || ctx.player.anchor || ctx.crime?.nivel ? [] : acoes()) });
    c.pontos.push(i);
    return i;
  }
  private bom(que: 'carteira' | 'conserto' | 'briga', fama: number): void {
    const { ctx } = this.w;
    ctx.radio?.conta(que, ctx.player.position);
    ctx.crime?.fama(fama);
    ctx.audio.oneShot('estrela', ctx.player.position);
  }

  // ------------------------------------------------------------ cada surpresa

  private aniversario(c: Cenario): void {
    const { ctx } = this.w;
    const cores = ['#e8483c', '#f4c62a', '#3a8fd0', '#58b04a', '#e87ab0'];
    this.poe(c, junta([
      [cx(1.5, 0.04, 0.66, 0, 0.72, 0), '#f7f3ea'], [cx(1.52, 0.2, 0.68, 0, 0.54, 0), '#e87ab0'], ...[-0.66, 0.66].flatMap((x) => [-0.26, 0.26].map((z): [THREE.BufferGeometry, string] => [cx(0.04, 0.72, 0.04, x, 0, z), '#d4d0c4'])),
      [cil(0.2, 0.2, 0.12, 0, 0.76, 0, 22), '#fbf4ea'], [cil(0.205, 0.205, 0.03, 0, 0.8, 0, 22), '#e8483c'], ...[0, 1, 2, 3, 4].flatMap((i): [THREE.BufferGeometry, string][] => { const [x, z] = [Math.sin(i * 1.257) * 0.12, Math.cos(i * 1.257) * 0.12]; return [[cil(0.008, 0.008, 0.07, x, 0.88, z, 6), cores[i]], [bola(0.012, x, 0.965, z, 6), '#ffd27a']]; }),
      ...[-0.5, -0.36, 0.36, 0.5].flatMap((x, i): [THREE.BufferGeometry, string][] => [[cil(0.035, 0.028, 0.1, x, 0.76, 0.16, 10), '#c8782a'], [cil(0.07, 0.05, 0.02, x, 0.76, -0.14, 12), cores[i]], [bola(0.028, x, 0.795, -0.14, 6), '#5a2e18']]),
    ]), 0, 0.12);
    // varal de balões
    const b: [THREE.BufferGeometry, string][] = [[cil(0.025, 0.025, 2.3, -1.7, 0, 0, 8), '#a87a48'], [cil(0.025, 0.025, 2.3, 1.7, 0, 0, 8), '#a87a48']];
    for (let i = 0; i < 13; i++) {
      const k = i / 12;
      const y = 2.24 - Math.sin(k * Math.PI) * 0.22;
      b.push([new THREE.SphereGeometry(0.115, 10, 8).scale(1, 1.2, 1).translate(-1.7 + k * 3.4, y - 0.12, 0), cores[i % 5]]);
    }
    b.push([new THREE.CylinderGeometry(0.008, 0.008, 3.4, 5).rotateZ(Math.PI / 2).translate(0, 2.14, 0), '#f2efe6']);
    this.poe(c, junta(b), 0, 0.42);
    const olha = this.praRua(c.l);
    const quem = this.pessoa(c, 'Dona Nazaré', 'senhora', 0, 0.62, olha, 'fala', { shirt: '#e87ab0' });
    this.pessoa(c, 'moço da festa', 'rapaz', -1.05, 0.3, olha + 0.9);
    this.pessoa(c, 'moça da festa', 'moça', 1.05, 0.35, olha - 0.9);
    this.pessoa(c, 'tio da festa', 'senhor', 1.5, -0.35, olha - 1.9, 'cruza');
    let grita = 1;
    let canta = 0;
    this.ponto(c, 'Aniversário na calçada', this.em(c.l, 0, -0.35), 2.6, () => canta > 0 ? [] : [
      { label: 'Cantar parabéns', run: () => {
        canta = 5;
        ctx.audio.canta(PARABENS, 1);
        c.gente.forEach((f) => f.a.faz('festeja'));
        c.gente.forEach((f, i) => f.diz(['Obrigada, meu povo!', 'Parabéns pra tu!', 'Muita saúde!', 'E o bolo, sai quando?'][i], 4));
        setTimeout(() => {
          c.feito = true;
          ctx.wallet.addItem('bolo');
          ctx.needs?.add('diversao', 22);
          ctx.crime?.fama(1);
          ctx.hud.toast('Dona Nazaré: "Setenta anos hoje! Leva uma fatia de bolo, meu filho." O bolo está na sacola.', 6);
        }, 4200);
      } },
      { label: `Dar um presente (${brl(500)})`, run: () => {
        if (!ctx.wallet.pay(500)) return ctx.hud.toast('Tá faltando dinheiro para o presente.', 3);
        c.feito = true;
        ctx.wallet.addItem('bolo', 2);
        ctx.needs?.add('diversao', 14);
        quem.a.faz('festeja');
        ctx.crime?.fama(3);
        ctx.audio.oneShot('estrela', ctx.player.position);
        ctx.hud.toast('Dona Nazaré: "Um presente? Pra mim? Nunca vi rapaz tão educado! Leva dois pedaços de bolo."', 6);
      } },
    ]);
    c.cada = (dt, d) => {
      canta -= dt;
      if ((grita -= dt) > 0 || d > 30 || canta > 0) return;
      grita = 7 + Math.random() * 4;
      sorteia(c.gente).diz(sorteia(['Olha o bolo!', 'Chega mais, vizinho!', 'Setenta aninhos, minha gente!', 'Quem vai puxar o parabéns?', 'Guarda um brigadeiro pra mim!']));
    };
  }

  private briga(c: Cenario): void {
    const { ctx } = this.w;
    const B = sorteia(BRIGAS);
    const ao = Math.atan2(c.l.dx, c.l.dz);
    const a = this.pessoa(c, 'Dona Zefinha', 'senhora', -0.75, 0, ao, 'fala');
    const b = this.pessoa(c, 'Seu Otacílio', 'senhor', 0.75, 0, ao + Math.PI, 'fala');
    this.pessoa(c, 'curiosa da briga', 'moça', 0.3, 0.75, this.praRua(c.l), 'cruza');
    let vez = 0;
    let fala = 0.5;
    let errou = false;
    const acaba = (texto: string) => {
      c.feito = true;
      a.a.base = b.a.base = 'parado';
      ctx.hud.toast(texto, 6);
    };
    this.ponto(c, 'Briga de vizinho', this.em(c.l, 0, -0.2), 2.6, () => [{ label: 'Apartar a briga', run: () => {
      const ops = [
        { nome: B.certo[0], cor: '#3a8fd0', botao: 'Dizer', faz: () => {
          b.diz(B.certo[1], 5);
          a.a.faz('cumprimenta');
          b.a.faz('cumprimenta');
          this.bom('briga', 4);
          ctx.needs?.add('diversao', 8);
          acaba('Os dois apertaram as mãos. Dona Zefinha: "Esse rapaz tem juízo! Entra pra tomar um café qualquer dia."');
        } },
        { nome: B.errado[0], cor: '#d8a21b', botao: 'Dizer', faz: () => {
          a.diz(B.errado[1], 4);
          if (errou) acaba('Os dois ficaram com raiva de você e foram para casa. Pelo menos concordaram em alguma coisa.');
          else ctx.hud.toast('Piorou. Pense melhor e tente mais uma vez.', 4);
          errou = true;
        } },
        { nome: 'Briga! Briga! Briga!', detalhe: 'Botar lenha na fogueira', cor: '#c23a34', botao: 'Gritar', faz: () => {
          c.gente[2].diz('Que coisa feia!', 3);
          ctx.crime?.fama(-2);
          ctx.needs?.add('diversao', 8);
          acaba('A gritaria durou mais dez minutos e o bairro inteiro saiu na janela. Pegou mal para você.');
        } },
      ];
      ctx.escolha.open('Briga de vizinho', `Dona Zefinha: "${B.a[0]}" Seu Otacílio: "${B.b[0]}" O que você diz?`, Math.random() < 0.5 ? ops : [ops[1], ops[0], ops[2]]);
    } }]);
    c.cada = (dt, d) => {
      if (c.feito || (fala -= dt) > 0 || d > 32) return;
      fala = 2.8;
      const n = Math.floor(vez / 2) % 3;
      const q = vez++ % 2 ? b : a;
      q.diz((q === a ? B.a : B.b)[n], 2.7);
      q.a.faz('empurra');
    };
  }

  private quebrado(c: Cenario): void {
    const { ctx, transito } = this.w;
    // na beira da pista, com o capô aberto e fumaça
    const beira = naVia(c.l.via, c.l.s, c.l.lado * (c.l.via.pista / 2 - 0.55));
    const rumo = Math.atan2(c.l.dx * c.l.lado, c.l.dz * c.l.lado);
    const nome = sorteia(['fusca', 'unico', 'golaco'] as const);
    if (!transito.vago(beira.x, beira.z, 7)) return this.tira();
    c.carro = transito.poeParado(nome, sorteia(['#c9a43a', '#7a8f9a', '#a8452f', '#e8e4d8']), beira.x, beira.z, rumo, nome === 'fusca' ? { tampa: 1 } : { capo: 1 });
    if (!c.carro) return this.tira();
    const f = this.pessoa(c, sorteia(['Seu Valmir', 'Seu Adauto']), 'senhor', 0.4 * c.l.lado, 0.1, this.praRua(c.l), 'maos');
    const frente = nome === 'fusca' ? -1 : 1;
    const fumaca = new THREE.Group();
    const mat = new THREE.MeshLambertMaterial({ color: '#d8dadb', transparent: true, opacity: 0.4, depthWrite: false });
    for (let i = 0; i < 6; i++) fumaca.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 1), mat));
    fumaca.position.set(beira.x + Math.sin(rumo) * 1.55 * frente, c.carro.onde.y + 0.85, beira.z + Math.cos(rumo) * 1.55 * frente);
    ctx.b.scene.add(fumaca);
    c.coisas.push(fumaca);
    let grita = 1;
    let sai = false;
    let olhou = false;
    const fim = (texto: string) => {
      sai = true;
      c.feito = true;
      transito.tiraParado(c.carro!);
      c.carro = null;
      fumaca.visible = false;
      f.m.group.visible = false;
      ctx.audio.oneShot('ignite', f.m.group.position);
      setTimeout(() => ctx.audio.oneShot('horn', f.m.group.position), 1500);
      ctx.wallet.earn(1000);
      this.bom('conserto', 4);
      return texto;
    };
    this.ponto(c, 'Carro quebrado', this.em(c.l, 0, 0), 2.9, () => [{ label: `Ajudar ${f.nome}`, run: () => {
      ctx.escolha.open('Carro quebrado', `${f.nome}: "Morreu do nada, rapaz! Tô atrasado pro batizado da minha neta. Me dá uma mão?"`, [
        { nome: 'Empurrar até pegar no tranco', detalhe: 'Cansa, mas sempre dá certo', cor: '#3a8fd0', botao: 'Empurrar', faz: () => {
          if ((ctx.needs?.energia ?? 100) < 14) return ctx.hud.toast('Você está cansado demais para empurrar um carro. Descanse e volte.', 4);
          ctx.needs?.add('energia', -12);
          ctx.needs?.add('higiene', -8);
          passaTempo(ctx, 'Empurrando...', 12, 0, () => fim(`O carro pegou! ${f.nome}: "Deus lhe pague! E eu também: toma dez reais."`));
        } },
        { nome: 'Olhar o motor', detalhe: olhou ? 'Você já tentou' : 'Pode dar certo ou não', cor: '#d8a21b', apagada: olhou, botao: 'Olhar', faz: () => {
          olhou = true;
          if (Math.random() < 0.55) return void passaTempo(ctx, 'Mexendo no motor...', 6, 4, () => fim(`Era um cabo solto da vela. ${f.nome}: "Tu é mecânico? Toma dez reais, por favor!"`));
          f.diz('Agora faz um barulho diferente...', 4);
          ctx.needs?.add('higiene', -10);
          ctx.hud.toast('Você apertou, bateu, soprou... e só ganhou graxa na mão. Melhor empurrar.', 5);
        } },
      ]);
    } }]);
    c.cada = (dt, d) => {
      if (sai) return;
      fumaca.children.forEach((m, i) => {
        const k = (c.t * 0.35 + i / 6) % 1;
        m.position.set(Math.sin(i * 2 + c.t) * 0.12 * k, k * 1.5, Math.cos(i * 3 + c.t * 0.8) * 0.12 * k);
        m.scale.setScalar((0.5 + k * 1.6) * (k > 0.8 ? (1 - k) * 5 : 1));
      });
      const eu = ctx.player.position;
      if (d < 12) f.olhaPara(eu);
      if ((grita -= dt) > 0 || d > 34) return;
      grita = 7 + Math.random() * 3;
      f.a.faz('cumprimenta');
      f.diz(sorteia(['Ô, amigo! Dá uma força aqui?', 'Logo hoje, meu Deus!', 'Alguém entende de motor?', 'Só preciso de um empurrãozinho!']));
    };
  }

  private perdida(c: Cenario): void {
    const { ctx } = this.w;
    const m = this.poe(c, junta([[cx(0.15, 0.028, 0.11, 0, 0, 0), '#6a3a1c'], [cx(0.152, 0.008, 0.112, 0, 0.028, 0), '#8a5228'], [cx(0.1, 0.006, 0.05, 0.02, 0.022, 0.05), '#7aa86a'], [cil(0.012, 0.012, 0.006, 0, 0.036, 0.03, 8), '#d8b04a']]), 0, 0, 0.6);
    m.position.y += 0.004;
    m.scale.setScalar(1.25);
    // um brilho, para dar para achar
    const brilho = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), new THREE.MeshBasicMaterial({ color: '#ffe27a' }));
    this.poe(c, brilho, 0, 0);
    const y = brilho.position.y;
    c.cada = () => {
      brilho.position.y = y + 0.5 + Math.sin(c.t * 2.4) * 0.07;
      brilho.rotation.y = c.t * 2;
      brilho.scale.set(0.7, 1.3, 0.7);
    };
    const i = this.ponto(c, 'Carteira', m.position, 1.9, () => [{ label: 'Pegar a carteira', run: () => {
      const valor = (25 + Math.floor(Math.random() * 36)) * 100;
      const quem = Math.floor(Math.random() * DONOS.length);
      const [nome] = DONOS[quem];
      const some = () => ((c.feito = true), (m.visible = brilho.visible = false));
      ctx.audio.oneShot('gaveta', ctx.player.position);
      ctx.escolha.open('Carteira perdida', `Tem ${brl(valor)}, um retrato de família e o documento de ${nome}. O que você faz?`, [
        { nome: `Procurar ${nome}`, detalhe: 'O lugar fica marcado no mapa', cor: '#3a8fd0', botao: 'Procurar', faz: () => {
          some();
          const p = achaCalcada(this.w, 70, 130, [0.6, 0.35]) ?? achaCalcada(this.w, 34, 90, [0.6, 0.35]);
          const q = p ?? this.em(c.l, 14, 0);
          this.carteira = { valor, x: q.x, z: q.z, quem, ate: ctx.clock.minutes + 24 * 60 };
          this.w.marca(q, `${nome} mora ali. Leve a carteira: está marcado no mapa.`);
        } },
        { nome: 'Ficar com o dinheiro', detalhe: `Mais ${brl(valor)}, mas alguém pode ter visto`, cor: '#c23a34', botao: 'Ficar', faz: () => {
          some();
          ctx.wallet.earn(valor);
          ctx.crime?.fama(-5);
          ctx.hud.toast(`Você ficou com ${brl(valor)}. Uma vizinha viu da janela, e a notícia corre.`, 6);
        } },
      ]);
    } }]);
    i.pos.y -= 0.8;
  }

  /** Quem perdeu a carteira espera no lugar marcado. */
  private devolve(dt: number, naRua: boolean): void {
    const q = this.carteira;
    const { ctx } = this.w;
    const eu = ctx.player.position;
    const d = q ? Math.hypot(q.x - eu.x, q.z - eu.z) : 999;
    if (q && ctx.clock.minutes > q.ate) {
      this.carteira = null;
      ctx.wallet.earn(q.valor);
      ctx.crime?.fama(-5);
      ctx.hud.toast(`Passou um dia e você não devolveu a carteira de ${DONOS[q.quem][0]}. O dinheiro ficou com você, e a fama também.`, 7);
    }
    if (this.dono && (!this.carteira ? d > 45 && foraDaVista(this.w, this.dono.f.x, this.dono.f.z) : d > 75 || !naRua)) {
      ctx.ix.tira(this.dono.ponto);
      this.dono.f.some();
      this.dono = null;
    }
    if (q && !this.dono && naRua && d < 60) {
      const [nome, jeito] = DONOS[q.quem];
      const f = new Figurante(this.w, nome, jeito, q.x, q.z, Math.random() * 6, 'cabisbaixo');
      const ponto = ctx.ix.add({ name: nome, pos: new THREE.Vector3(q.x, f.a.chao + 1.2, q.z), radius: 2.4, actions: () => (!this.carteira || ocupado() || ctx.player.anchor || ctx.crime?.nivel ? [] : [{ label: 'Devolver a carteira', run: () => {
        this.carteira = null;
        f.olhaPara(ctx.player.position);
        f.a.base = 'parado';
        f.a.faz('festeja');
        f.diz('Meu Deus, a minha carteira!', 4);
        ctx.wallet.earn(1200);
        this.bom('carteira', 6);
        ctx.hud.toast(`${nome}: "Com tudo dentro! Ainda tem gente boa nesse mundo. Toma doze reais, e não aceito não."`, 7);
      } }]) });
      this.dono = { f, ponto };
    }
    this.dono?.f.update(dt);
  }

  // ------------------------------------------------------------ pelada na rua

  private pelada(c: Cenario): void {
    const { ctx, city, transito } = this.w;
    const v = c.l.via;
    const COMP = 8;
    const meia = v.pista / 2 - 0.5;
    /** Do campo (u ao longo da rua, w atravessado) para a cidade. */
    const P = (u: number, w: number) => naVia(v, c.l.s + u, w);
    const traves = junta([-COMP, COMP].flatMap((u) => [-0.9, 0.9].flatMap((w): [THREE.BufferGeometry, string][] => {
      const p = P(u, w);
      const y = city.data.heightAt(p.x, p.z);
      return [[cx(0.11, 0.025, 0.26, p.x - c.l.x, y + 0.02, p.z - c.l.z), u < 0 ? '#e8483c' : '#2f7fe0'], [cx(0.1, 0.02, 0.24, p.x - c.l.x + 0.13, y + 0.02, p.z - c.l.z + 0.03), u < 0 ? '#e8483c' : '#2f7fe0']];
    })));
    traves.position.set(c.l.x, 0, c.l.z);
    ctx.b.scene.add(traves);
    c.coisas.push(traves);
    const geo = new THREE.IcosahedronGeometry(0.11, 1).toNonIndexed();
    const cor: number[] = [];
    for (let i = 0; i < geo.attributes.position.count / 3; i++) for (let q = 0; q < 9; q++) cor.push(i % 7 ? 0.95 : 0.1);
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
    const bolaM = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
    bolaM.castShadow = true;
    ctx.b.scene.add(bolaM);
    c.coisas.push(bolaM);
    const B = { u: 0, w: 0, vu: 0, vw: 0, solta: 0 };
    const nomes = ['Juninho', 'Bolota', 'Pinga-Fogo', 'Magrão'];
    const time = nomes.map((n, i) => {
      const p = P(i < 2 ? -3 - i * 2.5 : 3 + (i - 2) * 2.5, i % 2 ? 1 : -1);
      const f = new Figurante(this.w, `${n} da rua`, 'rapaz', p.x, p.z, 0, 'pronto', i < 2 ? { shirt: '#e8c62a', estampa: 'regata', cap: null } : { shirt: '#b8693f', estampa: 'regata', cap: null });
      c.gente.push(f);
      return { f, n, lado: i < 2 ? 1 : -1, espera: 0 };
    });
    const placar = [0, 0];
    let jogando = false;
    let carro = false;
    let papo = 2;
    let gol = 0;
    const local = (x: number, z: number) => {
      const o = P(0, 0);
      return { u: (x - o.x) * o.dx + (z - o.z) * o.dz, w: -(x - o.x) * o.dz + (z - o.z) * o.dx };
    };
    const chuta = (u: number, w: number, forca: number) => {
      const d = Math.hypot(u - B.u, w - B.w) || 1;
      B.vu = ((u - B.u) / d) * forca;
      B.vw = ((w - B.w) / d) * forca;
      B.solta = 0.35;
      ctx.audio.oneShot('bump', bolaM.position);
    };
    const centro = this.em(c.l, 0, 0);
    this.ponto(c, 'Pelada na rua', centro, 5, () => jogando ? [] : [{ label: 'Entrar na pelada', run: () => {
      if ((ctx.needs?.energia ?? 100) < 12) return ctx.hud.toast('Você está cansado demais para jogar.', 3);
      jogando = true;
      placar[0] = placar[1] = 0;
      ctx.hud.toast('Você joga com o time de amarelo. Encoste na bola para chutar para a frente e faça gol entre os chinelos azuis. Quem fizer 3 ganha!', 8);
      time[0].f.diz('Vem, tá faltando um no nosso!', 3);
    } }]);
    const acaba = (texto: string) => {
      jogando = false;
      c.feito = true;
      ctx.needs?.add('energia', -12);
      ctx.needs?.add('higiene', -14);
      ctx.needs?.add('sede', -12);
      ctx.hud.toast(texto, 6);
    };
    c.cada = (dt, d) => {
      const eu = local(ctx.player.position.x, ctx.player.position.z);
      // "olha o carro!": todo mundo corre para a calçada, e o jogo para
      const vem = transito.cars.some((q) => { const p = local(q.group.position.x, q.group.position.z); return Math.abs(p.u) < 24 && Math.abs(p.w) < 6; });
      if (vem !== carro) {
        carro = vem;
        if (vem) (sorteia(time).f.diz('Olha o carro!', 2.5), ctx.audio.oneShot('apito', bolaM.position));
        else time[1].f.diz('Valendo!', 2);
      }
      papo -= dt;
      if (papo < 0 && d < 32) (papo = 5 + Math.random() * 4), sorteia(time).f.diz(sorteia(carro ? ['Passa logo, motorista!', 'Cuidado com a bola!'] : ['Toca, toca!', 'Tô livre!', 'Foi falta!', 'Chuta daí!', 'Olha a janela da Dona Zefa!']));
      if (gol > 0 && (gol -= dt) <= 0) (B.u = B.w = B.vu = B.vw = 0);
      if (carro) {
        // alguém leva a bola junto para a calçada
        const w = c.l.lado * (v.pista / 2 + 0.7);
        B.vu = B.vw = 0;
        B.w += (w - B.w) * Math.min(1, dt * 3);
        time.forEach((q, i) => { const p = P(-3 + i * 2, w); q.f.vai(p.x, p.z, 3.6); });
      } else {
        const perto = time.map((q) => { const p = local(q.f.x, q.f.z); return { q, p, d: Math.hypot(p.u - B.u, p.w - B.w) }; });
        for (const lado of [1, -1]) {
          const meu = perto.filter((q) => q.q.lado === lado).sort((a, b) => a.d - b.d);
          meu.forEach(({ q, p, d: dist }, k) => {
            q.espera -= dt;
            if (k === 0) {
              const alvo = P(B.u - lado * 0.3, B.w);
              q.f.vai(alvo.x, alvo.z, 3.1);
              if (dist < 0.75 && q.espera <= 0 && B.solta <= 0 && gol <= 0) {
                q.f.a.faz('chuta');
                q.espera = 1.1;
                const outro = meu[1];
                if (lado * p.u > 2.5 || Math.random() < 0.45) chuta(lado * (COMP + 1), (Math.random() - 0.5) * 2.6, 6.5);
                else chuta(outro.p.u + lado * 1.2, outro.p.w, 5);
              }
            } else {
              const a = P(THREE.MathUtils.clamp(B.u - lado * 3.2, -COMP + 0.7, COMP - 0.7), THREE.MathUtils.clamp(-B.w * 0.6, -meia, meia));
              q.f.vai(a.x, a.z, 2.3);
            }
          });
        }
        B.solta -= dt;
        // você também chuta: é só encostar correndo
        const de = Math.hypot(eu.u - B.u, eu.w - B.w);
        if (de < 0.75 && B.solta <= 0 && gol <= 0 && !ctx.player.anchor) {
          const y = ctx.player.facing;
          const o = P(0, 0);
          const [fu, fw] = [Math.sin(y) * o.dx + Math.cos(y) * o.dz, -Math.sin(y) * o.dz + Math.cos(y) * o.dx];
          chuta(B.u + fu * 5, B.w + fw * 5, 7);
          if (!jogando && papo < 3) (sorteia(time).f.diz('Ei! Quer jogar? Então entra!', 2.5), (papo = 4));
        }
        B.u += B.vu * dt;
        B.w += B.vw * dt;
        const atrito = Math.exp(-dt * 0.9);
        B.vu *= atrito;
        B.vw *= atrito;
        // o meio-fio devolve a bola
        if (Math.abs(B.w) > meia) (B.w = Math.sign(B.w) * meia), (B.vw *= -0.6);
        if (gol <= 0 && Math.abs(B.u) > COMP) {
          if (Math.abs(B.w) < 0.95) {
            const nosso = B.u > 0;
            gol = 1.8;
            time.filter((q) => (q.lado > 0) === nosso).forEach((q) => q.f.a.faz('festeja'));
            time[nosso ? 0 : 2].f.diz('Goool!', 2);
            if (jogando) {
              placar[nosso ? 0 : 1]++;
              ctx.hud.toast(`${nosso ? 'Gol do seu time!' : 'Gol deles.'} ${placar[0]} a ${placar[1]}`, 2.5);
              if (placar[0] >= 3) (ctx.needs?.add('diversao', 30), ctx.crime?.fama(1), ctx.audio.oneShot('estrela', ctx.player.position), acaba('Vitória! O povo da rua vai lembrar desse jogo a semana toda.'));
              else if (placar[1] >= 3) (ctx.needs?.add('diversao', 18), acaba('Perderam, mas foi divertido. Amanhã tem revanche!'));
            }
          } else (B.vu *= -0.5), (B.u = Math.sign(B.u) * COMP);
        }
        if (jogando && Math.hypot(eu.u, eu.w) > 24) acaba('Você saiu no meio do jogo. O time ficou com um a menos.');
      }
      const p = P(B.u, B.w);
      const y = pisoDe(this.w, p.x, p.z) + 0.12;
      bolaM.rotation.x += Math.hypot(B.vu, B.vw) * dt * 5;
      bolaM.position.set(p.x, y, p.z);
    };
  }

  // ------------------------------------------------------------ o tempo

  update(dt: number, naRua: boolean): void {
    if (!dt) return;
    const { ctx } = this.w;
    this.devolve(dt, naRua);
    const c = this.atual;
    if (!c) {
      const devagar = !ctx.player.anchor || ctx.player.montaria;
      if (!naRua || !devagar || !this.w.livre() || ctx.crime?.nivel || (this.falta -= dt) > 0) return;
      this.falta = this.nasce() ? 170 + Math.random() * 110 : 6;
      return;
    }
    const p = ctx.player.position;
    const d = Math.hypot(c.l.x - p.x, c.l.z - p.z);
    c.t += dt;
    if (d > 95 || (!naRua && c.t > 5) || ((c.feito || c.t > 260) && d > 14 && foraDaVista(this.w, c.l.x, c.l.z))) return this.tira();
    for (const f of c.gente) if (f.m.group.visible) f.update(dt);
    c.cada(dt, d);
  }

  guarda(): Dados {
    return { ...this.carteira };
  }
  volta(o: Dados): void {
    this.tira();
    const v = inteiro(o.valor, 0);
    this.carteira = v > 0 && v < 20000 ? { valor: v, x: num(o.x, 0), z: num(o.z, 0), quem: inteiro(o.quem, 0) % DONOS.length, ate: num(o.ate, 0) } : null;
  }
}
