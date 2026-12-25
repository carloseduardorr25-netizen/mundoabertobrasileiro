import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { inteiro } from '../../core/Salvo';
import { CharacterModel } from '../../player/CharacterModel';
import type { Opcao } from '../../ui/Escolha';
import { freguesLook } from '../../world/comercio/gente';
import { conversa, ocupado } from '../../world/comercio/util';
import { isOpen, type PlaceHours } from '../../economy/Schedule';
import type { Servico } from '../../world/servicos/dados';
import { volumeNaMao } from '../entregas/objetos';
import type { Passo } from '../Licao';
import { CANTEIRO, desenhaCanteiro, desenhaCasa, etapaDe, ETAPAS, MEIA, PAREDES, TOTAL, type Etapa } from './casa';
import * as desenho from './desenhos';
import { OFICIOS } from './dados';
import type { Dia, EmpregoOficios, Local, Tarefa } from './Oficios';

/** Os lotes vazios (o meio de cada um): a rua fica do lado de +x. */
const LOTES: [x: number, z: number][] = [[195, 184], [24, 160], [-322, 194]];
const LONGE = 240;
const MESTRE = 'Mestre Zé Prego';
const HORARIO: PlaceHours = { nome: 'Obra', horarios: [{ dias: [1, 2, 3, 4, 5, 6], faixas: [[6.5, 17.5]] }] };

/** As casas que o jogador levanta: ficam de pé para sempre, uma em cada lote. */
export class Obra {
  readonly feitos = LOTES.map(() => 0);
  private casas: ({ grupo: THREE.Group; corpos: RAPIER.Collider[]; n: number } | null)[] = LOTES.map(() => null);
  private canteiro: THREE.Group;
  private corpos: RAPIER.Collider[] = [];
  private onde = -1;
  private mestre: CharacterModel | null = null;
  private t = 0;
  private pos = new THREE.Vector3(0, -1e4, 0);
  /** Casa que acabou de ficar pronta: o canteiro só muda de lote quando o turno termina. */
  preso: number | null = null;
  /** Quanto a betoneira ainda gira (s). */
  gira = 0;

  constructor(private e: EmpregoOficios) {
    const { ctx } = e;
    this.canteiro = desenhaCanteiro();
    const papo = conversa(ctx, MESTRE, ['Parede torta é igual mentira: uma hora cai.', 'Já levantei metade desse bairro, macho.', 'Massa boa é nem mole, nem dura.']);
    const local: Local = { s: { id: -1, nome: 'Obra', dono: MESTRE, horario: HORARIO } as unknown as Servico, chefe: MESTRE, onde: () => this.pos };
    ctx.ix.add({ name: MESTRE, pos: this.pos, radius: 2, actions: () => (ocupado() || e.escolhendo || !this.mestre?.group.visible ? [] : [{ label: 'Conversar / trabalho', run: () => e.conversa('obra', local, 'Obra da casa própria', papo) }]) });
  }

  guarda(): number[] {
    return [...this.feitos];
  }
  volta(d: unknown): void {
    const l = Array.isArray(d) ? d : [];
    LOTES.forEach((_, i) => (this.feitos[i] = inteiro(l[i], 0, 0, TOTAL)));
  }

  /** O lote em que se trabalha agora. */
  get lote(): number {
    if (this.preso !== null) return this.preso;
    const i = this.feitos.findIndex((n) => n < TOTAL);
    return i < 0 ? LOTES.length - 1 : i;
  }
  no(x: number, z: number): THREE.Vector3 {
    const [X, Z] = LOTES[this.lote];
    const p = new THREE.Vector3(X + x, 0, Z + z);
    return p.setY(this.e.m.city.data.heightAt(p.x, p.z) + 0.04);
  }
  /** Altura do pé da casa: o ponto mais alto do lote. */
  private base(i: number): number {
    const [X, Z] = LOTES[i];
    const { data } = this.e.m.city;
    return Math.max(...[-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => data.heightAt(X + a * MEIA.x, Z + b * MEIA.z))));
  }

  /** Nas lojas de material: quem procura serviço vai para a obra. */
  convite(): Opcao[] {
    const e = this.e;
    if (e.trabalhando) return [];
    const { bigMap } = e.m;
    const [x, z] = LOTES[this.lote];
    return [{ nome: 'Vaga na obra', detalhe: `${MESTRE} está levantando uma casa e precisa de ajudante. Fale com ele no lote`, cor: '#ffc72e', botao: 'Marcar no mapa', faz: () => {
      bigMap.mark = { x, z };
      bigMap.onMark?.(bigMap.mark);
      e.ctx.hud.toast('A obra está marcada no mapa. Siga o ponto até lá!', 5);
    } }];
  }

  /** Mais um serviço pronto na casa. Devolve se ela acabou. */
  fez(): boolean {
    const i = this.lote;
    this.feitos[i]++;
    this.refaz(i);
    return this.feitos[i] >= TOTAL;
  }
  /** Todas prontas: o último lote ganha uma casa nova. */
  comecaOutra(): void {
    if (this.feitos.every((n) => n >= TOTAL)) this.feitos[LOTES.length - 1] = 0;
  }

  private tira(i: number): void {
    const c = this.casas[i];
    if (!c) return;
    c.grupo.removeFromParent();
    for (const m of c.grupo.children as THREE.Mesh[]) m.geometry.dispose();
    for (const q of c.corpos) this.e.ctx.b.physics.world.removeCollider(q, false);
    this.casas[i] = null;
  }
  private refaz(i: number): void {
    this.tira(i);
    const { b } = this.e.ctx;
    const [X, Z] = LOTES[i];
    const y = this.base(i);
    const { grupo, solidos } = desenhaCasa(this.feitos[i], i);
    grupo.position.set(X, y, Z);
    b.scene.add(grupo);
    this.casas[i] = { grupo, n: this.feitos[i], corpos: solidos.map((s) => b.physics.addStaticBox([s.h[0] * 2, s.h[1] * 2, s.h[2] * 2], [X + s.c[0], y + s.c[1], Z + s.c[2]])) };
  }
  private mudaCanteiro(i: number): void {
    const { b } = this.e.ctx;
    for (const c of this.corpos) b.physics.world.removeCollider(c, false);
    this.corpos = [];
    this.onde = i;
    this.canteiro.removeFromParent();
    if (i < 0) return this.pos.setY(-1e4), undefined;
    const [X, Z] = LOTES[i];
    const y = this.no(6.5, 0).y - 0.03;
    this.canteiro.position.set(X, y, Z);
    b.scene.add(this.canteiro);
    for (const [q, w, h, d] of [[CANTEIRO.betoneira, 0.9, 1.4, 1.3], [CANTEIRO.areia, 1.4, 0.5, 1.4], [CANTEIRO.tijolos, 1.2, 0.8, 1.6], [CANTEIRO.telhas, 1.2, 0.5, 1.2], [CANTEIRO.placa, 0.12, 2, 1.5]] as const) this.corpos.push(b.physics.addStaticBox([w, h, d], [X + q[0], y + h / 2, Z + q[1]]));
    const p = this.no(...CANTEIRO.mestre);
    this.pos.copy(p).setY(p.y + 1.2);
    this.mestre?.group.position.copy(p);
  }

  update(dt: number): void {
    const { ctx } = this.e;
    const p = ctx.player.position;
    LOTES.forEach(([x, z], i) => {
      const perto = Math.hypot(p.x - x, p.z - z) < LONGE;
      const c = this.casas[i];
      if (!perto) return void (c && this.tira(i));
      // (o alicerce marcado no chão só existe no lote da vez)
      if ((this.feitos[i] || i === this.lote) && c?.n !== this.feitos[i]) this.refaz(i);
      else if (c && !this.feitos[i] && i !== this.lote) this.tira(i);
    });
    const i = this.lote;
    const [x, z] = LOTES[i];
    const d = Math.hypot(p.x - x, p.z - z);
    const quer = d < LONGE ? i : -1;
    if (quer !== this.onde) this.mudaCanteiro(quer);
    if (quer < 0) return void (this.mestre && (this.mestre.group.visible = false));
    this.gira = Math.max(0, this.gira - dt);
    if (this.gira > 0) this.canteiro.getObjectByName('tambor')!.rotateY(dt * 4);
    const { clock } = ctx;
    const aqui = d < 50 && (this.e.turno?.o === 'obra' || isOpen(HORARIO, clock.weekday, clock.hour));
    if (!this.mestre) {
      if (!aqui) return;
      const look = freguesLook({ nome: MESTRE, jeito: 'senhor' });
      look.outfit = { ...OFICIOS.obra.roupa, shirt: '#f4efe2', cap: '#e0701f' };
      this.mestre = new CharacterModel(look);
      this.mestre.group.position.copy(this.no(...CANTEIRO.mestre));
      this.mestre.group.rotation.y = Math.PI / 2;
      ctx.b.scene.add(this.mestre.group);
    }
    this.mestre.group.visible = aqui;
    if (aqui && d < 30) this.mestre.idle((this.t += dt));
  }
}

/** O material de cada etapa: o que se carrega, de onde e se gasta massa. */
const MATERIAL: Record<Etapa, { pega: string; nome: string; fig: 'cimento' | 'tijolo' | 'telha' | 'vidro' | 'tinta' | 'balde'; onde: keyof typeof CANTEIRO; massa: boolean }> = {
  alicerce: { pega: 'Pegar o balde de concreto', nome: 'o balde', fig: 'balde', onde: 'betoneira', massa: true },
  paredes: { pega: 'Pegar tijolos', nome: 'tijolos', fig: 'tijolo', onde: 'tijolos', massa: true },
  telhado: { pega: 'Pegar telhas', nome: 'telhas', fig: 'telha', onde: 'telhas', massa: false },
  esquadria: { pega: 'Pegar a esquadria', nome: 'a porta e as janelas', fig: 'vidro', onde: 'entulho', massa: false },
  reboco: { pega: 'Pegar o balde de massa', nome: 'o balde', fig: 'balde', onde: 'betoneira', massa: true },
  pintura: { pega: 'Pegar a lata de tinta', nome: 'a tinta', fig: 'tinta', onde: 'entulho', massa: false },
};
const FAZ: Record<Etapa, string> = { alicerce: 'Despejar o concreto', paredes: 'Assentar os tijolos', telhado: 'Pôr as telhas', esquadria: 'Encaixar', reboco: 'Passar o reboco', pintura: 'Pintar a parede' };
const LADO = ['da frente', 'do fundo', 'do lado direito', 'do lado esquerdo'];

function balde(cor: string): THREE.Group {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.26, 14, 1, true), new THREE.MeshLambertMaterial({ color: '#23272a', side: THREE.DoubleSide }));
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.13, 0.04, 14), new THREE.MeshLambertMaterial({ color: cor }));
  m.position.y = 0.08;
  b.castShadow = true;
  g.add(b, m);
  return g;
}

/** O turno na obra: fazer a massa, carregar e levantar a casa, que fica de pé. */
export class DiaDeObra implements Dia {
  /** Quantos serviços a massa pronta ainda dá, e se ela ficou boa. */
  private massa = 0;
  private boa = 1;
  /** Quantos serviços o que está nos braços ainda dá. */
  private carga = 0;
  private quando = 0;
  private prontas = 0;
  private admira = 7;

  constructor(private e: EmpregoOficios) {
    const o = e.obra;
    o.comecaOutra();
    const ponto = (name: string, onde: () => THREE.Vector3, raio: number, a: () => [string, () => void] | null) => {
      const i = e.poe({ name, pos: onde().setY(onde().y + 1), radius: raio, actions: () => {
        const q = a();
        return q ? [{ label: q[0], run: q[1] }] : [];
      } });
      this.pontos.push({ i, onde });
    };
    ponto('Betoneira', () => this.aqui('betoneira'), 1.9, () => (this.falta('massa') ? ['Fazer a massa', () => this.traco()] : this.mat?.onde === 'betoneira' && this.falta('material') ? [this.mat.pega, () => this.pega()] : null));
    for (const k of ['tijolos', 'telhas', 'entulho'] as const) ponto(k === 'entulho' ? 'Material' : k, () => this.aqui(k), 1.8, () => (this.mat?.onde === k && this.falta('material') ? [this.mat.pega, () => this.pega()] : null));
    ponto('Serviço', () => this.alvo(), 1.7, () => (this.carga && !this.falta('massa') ? [FAZ[this.agora!.e.id], () => this.faz()] : null));
  }
  private pontos: { i: { pos: THREE.Vector3 }; onde: () => THREE.Vector3 }[] = [];

  private get agora() {
    return etapaDe(this.e.obra.feitos[this.e.obra.lote]);
  }
  private get mat() {
    const a = this.agora;
    return a && MATERIAL[a.e.id];
  }
  /** O que falta para o próximo serviço. */
  private falta(q: 'massa' | 'material'): boolean {
    const m = this.mat;
    if (!m) return false;
    const massa = m.massa && this.massa <= 0;
    return q === 'massa' ? massa : !massa && !this.carga;
  }
  private aqui(k: keyof typeof CANTEIRO): THREE.Vector3 {
    const [x, z] = CANTEIRO[k];
    // (fica-se do lado da casa)
    return k === 'entulho' ? this.e.obra.no(x + 0.9, z) : this.e.obra.no(x - 1.05, z);
  }
  /** Onde se fica para fazer o serviço da vez. */
  private alvo(): THREE.Vector3 {
    const { obra } = this.e;
    const a = this.agora;
    if (!a) return obra.no(0, 0);
    const fora = 0.85;
    if (a.e.id === 'telhado') return obra.no((a.i % 2 ? -1 : 1) * (MEIA.x + 1.1), (Math.floor(a.i / 2) - 1) * 2);
    if (a.e.id === 'esquadria') return obra.no(MEIA.x + fora, a.i ? -1.35 : 1.18);
    const p = PAREDES[a.i % 4];
    const em = p.em + Math.sign(p.em) * fora;
    return p.fixo === 'x' ? obra.no(em, a.i % 4 ? 0 : -0.2) : obra.no(0, em);
  }

  // ------------------------------------------------------------------ os serviços

  private traco(): void {
    const { e } = this;
    const som = () => e.ctx.audio.oneShot('bump', e.ctx.player.position);
    const reboco = this.agora?.e.id === 'reboco';
    const quer = reboco ? { cimento: 1, areia: 4, agua: 2 } : { cimento: 1, areia: 3, agua: 2 };
    e.tela.conta({ titulo: reboco ? 'Massa de reboco' : 'Traço da massa', dica: `Ponha na betoneira: ${quer.cimento} saco de cimento, ${quer.areia} baldes de areia e ${quer.agua} de água.`, itens: (['cimento', 'areia', 'agua'] as const).map((k) => ({ nome: { cimento: 'Cimento', areia: 'Areia', agua: 'Água' }[k], quer: quer[k], pinta: desenho.OBRA[k] })), mostra: e.mostra, botao: 'Ligar a betoneira', som }, (q) => {
      if (q === null) return;
      e.obra.gira = 4;
      e.ctx.audio.oneShot('ignite', e.ctx.player.position);
      e.faz(1.6, 'Batendo a massa', () => {
        this.massa = 4;
        this.boa = q;
        e.ctx.hud.toast(q > 0.95 ? 'Massa no ponto! Dá para quatro serviços.' : 'Essa massa ficou meio fraca, mas dá.', 3);
      });
    });
  }

  private pega(): void {
    const a = this.agora!;
    const { e } = this;
    const m = this.mat!;
    // com experiência, carrega mais de uma vez só
    const porVez = e.nivel >= 5 ? 3 : e.nivel >= 2 ? 2 : 1;
    this.carga = Math.min(porVez, a.e.n - a.i);
    e.leva(m.fig === 'balde' ? balde(a.e.id === 'alicerce' ? '#8f8c84' : '#b5ab98') : volumeNaMao(m.fig, this.carga));
  }

  private faz(): void {
    const { e } = this;
    const a = this.agora!;
    const n = e.nivel;
    this.quando = this.quando || e.t;
    const som = (bom: boolean) => e.ctx.audio.oneShot(bom ? 'bump' : 'erro', e.ctx.player.position);
    const fim = (q: number | null) => {
      if (q === null || e.turno?.dia !== this) return;
      const nota = 5 - (1 - q) * 2.6 - (this.mat?.massa ? (1 - this.boa) * 2 : 0);
      if (this.mat?.massa) this.massa--;
      if (--this.carga <= 0) e.leva(null);
      const { obra } = e;
      const { lote } = obra;
      const pronta = obra.fez();
      e.conclui({ nota });
      const b = this.agora;
      if (pronta) {
        this.prontas++;
        obra.preso = lote;
        e.ctx.audio.oneShot('estrela', e.ctx.player.position);
        e.diz('CASA PRONTA! Olha que beleza: fui eu e tu que fizemos. Tem prêmio no fim do turno!', 7);
        this.massa = 0;
      } else if (b && b.i === 0) {
        this.massa = 0;
        this.carga = 0;
        e.leva(null);
        e.diz(`${a.e.nome} no jeito! Agora é ${b.e.nome.toLowerCase()}.`, 5);
      }
      for (const q of this.pontos) q.i.pos.copy(q.onde()).y += 1;
    };
    switch (a.e.id) {
      case 'alicerce': return e.faz(1.8, 'Despejando o concreto', () => fim(1));
      case 'esquadria': return e.faz(2.2, 'Encaixando', () => fim(1));
      case 'paredes': return e.tela.toque({ titulo: 'Assentar no nível', dica: 'Bata com a colher quando a bolha passar pelo verde: parede no nível não cai.', botao: 'Bater', golpes: 2, vel: 0.68 + n * 0.07, meia: 0.11 - n * 0.008, pinta: desenho.prumo, som }, fim);
      case 'telhado': return e.tela.toque({ titulo: 'Encaixar as telhas', dica: 'Encaixe cada fileira no verde: telha torta dá goteira.', botao: 'Encaixar', golpes: 2, vel: 0.75 + n * 0.07, meia: 0.11 - n * 0.008, pinta: telhas, som }, fim);
      case 'reboco': return e.tela.esfrega({ titulo: `Rebocar a parede ${LADO[a.i]}`, dica: 'Espalhe a massa até cobrir todo o tijolo.', w: 640, h: 230, raio: 44, fundo: (g) => fundoLiso(g, '#bdb7aa'), cima: parede, som: () => som(true) }, fim);
      case 'pintura': return e.tela.esfrega({ titulo: `Pintar a parede ${LADO[a.i]}`, dica: 'Passe o rolo na parede toda, sem parar no mesmo lugar: tinta demais escorre.', w: 640, h: 230, raio: 44, tinta: ['#e8b64a', '#6fb8a0', '#d98a6a'][e.obra.lote], escorre: 7, fundo: (g) => fundoLiso(g, '#bdb7aa'), cima: () => undefined, som: () => som(true) }, fim);
    }
  }

  // ------------------------------------------------------------------ o dia

  get ocupado(): boolean {
    return this.carga > 0;
  }

  tarefa(): Tarefa {
    const a = this.agora;
    if (!a) return { texto: 'Casa pronta! Descanse um pouco', icone: 'relogio' };
    const conta = `${a.e.nome} ${a.i + 1} de ${a.e.n}`;
    if (this.falta('massa')) return { texto: 'Faça a massa na betoneira', icone: 'caixote', alvo: { pos: this.aqui('betoneira'), alto: 2.1 } };
    if (!this.carga) return { texto: `${conta}: pegue ${this.mat!.nome}`, icone: 'caixote', alvo: { pos: this.aqui(this.mat!.onde), alto: 1.9 } };
    return { texto: `${conta}: ${FAZ[a.e.id].toLowerCase()}`, icone: 'caixote', alvo: { pos: this.alvo(), alto: a.e.id === 'telhado' ? 2.6 : 2 } };
  }

  passos(): Passo[] {
    const { e } = this;
    const feitas = () => e.turno?.feitas ?? 0;
    // (se a etapa de hoje não usa massa, a aula começa no material)
    const usa = !!this.mat?.massa;
    return [
      ...(usa ? [{ titulo: 'Faça a massa', texto: () => (e.tela.aberta ? 'Toque nos materiais até cada um ficar com o número certo, e então ligue a betoneira.' : `Vá até a betoneira laranja, embaixo da seta, e ${e.tecla}.`), feito: () => this.massa > 0 || !!feitas() }] : []),
      { titulo: 'Pegue o material', texto: () => `Agora pegue ${this.mat?.nome ?? 'o material'}: siga a seta e ${e.tecla}.`, feito: () => this.carga > 0 || !!feitas() },
      { titulo: 'Leve até a casa', texto: () => (e.tela.aberta ? 'Capriche! Quanto melhor o serviço, maior o prêmio.' : `Siga a seta até o lugar do serviço e ${e.tecla}. Fique parado enquanto trabalha.`), feito: () => feitas() >= 1 },
      { titulo: 'Repita até subir a casa', texto: 'Cada serviço faz a casa crescer de verdade, e ela fica de pé para sempre. Faça mais um!', feito: () => feitas() >= 2 },
    ];
  }

  premio(): number {
    return this.prontas * 2500;
  }
  resumo(): [string, string][] {
    const { obra } = this.e;
    const n = this.prontas ? TOTAL : obra.feitos[obra.lote];
    return [this.prontas ? ['Casa pronta!', 'prêmio de R$ 25,00'] : ['A casa', `${Math.round((n / TOTAL) * 100)}% pronta · ${etapaDe(n)?.e.nome ?? ETAPAS[0].nome}`]];
  }

  update(dt: number): void {
    // casa pronta: um instante para admirar, e o turno termina
    if (this.prontas && (this.admira -= dt) < 0 && this.e.livre) this.e.encerra('fim');
  }
  larga(): void {
    this.e.obra.preso = null;
    this.carga = 0;
  }
}

function fundoLiso(g: CanvasRenderingContext2D, cor: string): void {
  g.fillStyle = cor;
  g.fillRect(0, 0, 640, 230);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = i % 2 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.14)';
    g.fillRect((i * 97) % 640, (i * 53) % 230, 9, 3);
  }
}
function parede(g: CanvasRenderingContext2D): void {
  g.fillStyle = '#9d968a';
  g.fillRect(0, 0, 640, 230);
  for (let y = 0; y < 6; y++) for (let x = -1; x < 14; x++) {
    g.fillStyle = ['#b9602f', '#c46b38', '#ad5529'][(x + y + 3) % 3];
    g.fillRect(x * 50 + (y % 2 ? 25 : 0) + 2, y * 40 + 2, 46, 36);
  }
}
function telhas(g: CanvasRenderingContext2D, k: number): void {
  g.fillStyle = '#8fc4e0';
  g.fillRect(0, 0, 100, 100);
  for (let y = 0; y < 3 + k; y++) for (let x = 0; x < 6; x++) {
    g.fillStyle = (x + y) % 2 ? '#c4683a' : '#b0562e';
    g.beginPath();
    g.roundRect(x * 17, 76 - y * 17, 16, 24, [8, 8, 2, 2]);
    g.fill();
  }
}
