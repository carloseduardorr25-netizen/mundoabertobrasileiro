import * as THREE from 'three';
import { dados, inteiro, lista, num, type Dados } from '../core/Salvo';
import { DE_ALUGUEL, type Moradia } from '../imoveis/dados';
import type { Action, Interactable } from '../interaction/Interaction';
import type { CharacterModel } from '../player/CharacterModel';
import type { Opcao } from '../ui/Escolha';
import type { Garage } from '../vehicles/Vehicle';
import { FICHAS, passada, type Bando, type Gesto } from '../world/bichos/Bando';
import { DE_QUATRO } from '../world/bichos/medidas';
import type { CityData } from '../world/city/CityData';
import { ocupado, sorteia } from '../world/comercio/util';
import { casaDoServico } from '../imoveis/dados';
import type { Interiores } from '../world/servicos/Interiores';
import type { CtxServico, Planta } from '../world/servicos/Planta';
import { Guia, bacia, bolinha, caminha, coleira, noPescoco, potes, ratinho, type Especie4 } from './coisas';
import { A_VENDA, CABEM, CANTO, COLEIRAS, DE_RUA, DIAS_PARA_CONFIAR, GENIO, GENIOS, LAR, LETRAS, NOMES, PELOS, PELO_DE_FILHOTE, PRECO_DA_COLEIRA, RACAO, esperando, type Coisa, type DeRua, type Esperando, type Genio, type Tipo } from './dados';
import { brl } from '../economy/Wallet';

/** Um bicho que mora com o jogador. */
export interface Pet {
  id: number;
  nome: string;
  tipo: Tipo;
  filhote: boolean;
  pelo: number;
  genio: Genio;
  /** De 0 a 100. */
  fome: number;
  limpo: number;
  alegre: number;
  /** De 0 (bem) a 1 (magrinho de dar dó): sem comida emagrece, comendo volta. */
  magro: number;
  dias: number;
  /** A coleira que está usando (número em COLEIRAS) ou -1. */
  coleira: number;
  pulga: boolean;
  /** Dias de proteção do remédio. */
  protegido: number;
}

/** Quem está aparecendo agora: em casa, no passeio, no Lar ou na rua. */
interface Vivo {
  chave: string;
  pet: Pet | null;
  rua: DeRua | null;
  espera: Esperando | null;
  especie: Especie4;
  pelo: number;
  tam: number;
  vaga: number;
  modo: 'casa' | 'passeio' | 'cercado' | 'rua' | 'enfeite';
  /** O cercado: x0, z0, x1, z1. */
  cerca: [number, number, number, number] | null;
  casaX: number;
  casaZ: number;
  x: number;
  y: number;
  z: number;
  rumo: number;
  gesto: Gesto;
  fase: number;
  v: number;
  t: number;
  alvo: { x: number; z: number } | null;
  caminho: { x: number; z: number }[];
  quer: 'pote' | 'cama' | null;
  segue: number;
  medo: number;
  olhaT: number;
  /** Até procurar caminho de novo; há quanto tempo está sem caminho. */
  buscaT: number;
  perdido: number;
  chaoT: number;
  chao: number;
  cena: boolean;
  aro: THREE.Mesh | null;
  aroCor: number;
}

interface Mundo {
  bando: Bando;
  data: CityData;
  interiores: Interiores;
  garage: Garage;
  camera: THREE.Camera;
}

const TAU = Math.PI * 2;
const clamp = THREE.MathUtils.clamp;
const suave = THREE.MathUtils.smoothstep;
const entre = (a: number, b: number) => a + Math.random() * (b - a);
const difere = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const GAIOLA = new THREE.Matrix4();
const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler(0, 0, 0, 'YXZ');
const P = new THREE.Vector3();
const S = new THREE.Vector3();
/** Segundos de uma volta de cada movimento parado. */
const DURA: Partial<Record<Gesto, number>> = { parado: 6, come: 3.2, deita: 7, dorme: 4.5, senta: 7, voz: 1.5, feliz: 1.6 };
/** Por dentro das paredes da casa de aluguel. */
const ALUGADA = [-16.2, 13.3, -6.8, 27];
/** Dias até o filhote virar adulto. */
const CRESCE = 12;
const REMEDIO = 7;
/** Por hora do jogo: quanto a fome aumenta, a sujeira junta e a saudade aperta. */
const GASTA = { fome: 2.6, limpo: 0.75, alegre: 1.1 };
const POTE = 6;

export class Pets {
  readonly meus: Pet[] = [];
  readonly coisas: Record<Coisa, number> = { racao: 0, petisco: 0, remedio: 0, cama: 0, bolinha: 0, ratinho: 0 };
  /** Coleiras compradas, por cor. */
  coleiras: number[] = COLEIRAS.map(() => 0);
  /** Porções de ração no pote de casa. */
  pote = 0;
  /** Quem está passeando com o jogador. */
  passeio: number | null = null;
  /** Os de rua: dias de confiança, último dia e se já foi para casa. */
  readonly rua: Record<string, { c: number; dia: number; comeu: number; foi: boolean }> = {};
  /** Quem já saiu do Lar. */
  private levados = new Set<string>();
  private prox = 1;
  private dia = -1;
  private andou = 0;
  readonly vivos: Vivo[] = [];
  private raiz = new THREE.Group();
  private canto: { chave: string; o: THREE.Group; pote: ReturnType<typeof potes> } | null = null;
  private guia = new Guia();
  private item: Interactable;
  private itemPote: Interactable;
  private perto: Vivo | null = null;
  /** Por onde o jogador passou: é por aqui que os bichos acham o caminho. */
  private trilha: { x: number; y: number; z: number }[] = [];
  private naCena: { ate: number; t: number } | null = null;
  private onde = '';
  private brinquedo: { o: THREE.Object3D; v: Vivo; fase: 'voa' | 'chao' | 'boca' | 'volta'; t: number; de: THREE.Vector3; para: THREE.Vector3; n: number } | null = null;
  /** Os cercados do Lar enquanto o jogador está lá. */
  private lar: { p: Planta; cercas: [number, number, number, number][] } | null = null;
  private enfeite: { p: Planta; x: number; y: number; z: number } | null = null;

  constructor(
    private c: () => CtxServico,
    private m: Mundo,
  ) {
    const ctx = c();
    for (const q of DE_RUA) this.rua[q.id] = { c: 0, dia: -1, comeu: -1, foi: false };
    this.raiz.userData.dentro = true;
    this.raiz.userData.sempre = true;
    this.raiz.name = 'bichos de casa';
    m.bando.corpos.userData.dentro = m.bando.sombras.userData.dentro = true;
    this.raiz.add(this.guia.o);
    ctx.b.scene.add(this.raiz);
    this.item = ctx.ix.add({ name: 'Bicho', pos: new THREE.Vector3(0, -1e4, 0), radius: 2.1, passagem: 0.35, corpo: 0.3, actions: () => (this.perto ? this.acoes(this.perto) : []) });
    this.itemPote = ctx.ix.add({ name: 'Potes', pos: new THREE.Vector3(0, -1e4, 0), radius: 1.3, passagem: 0.1, corpo: 0.6, actions: () => this.noPote() });
  }

  // ------------------------------------------------------------ onde estamos

  get moradia(): Moradia {
    return this.c().imoveis?.moro ?? DE_ALUGUEL;
  }
  /** Dentro (ou na porta) da casa onde o jogador mora: devolve onde fica o zero da planta. */
  private emCasa(): THREE.Vector3 | null {
    const { player } = this.c();
    const p = this.m.interiores.dentro;
    if (this.moradia === DE_ALUGUEL) {
      if (p || player.flying) return null;
      const f = player.feet();
      const [x0, z0, x1, z1] = ALUGADA;
      return f.x > x0 - 4 && f.x < x1 + 7 && f.z > z0 - 4 && f.z < z1 + 4 && f.y < 3 ? P.set(0, 0, 0).clone() : null;
    }
    return p && casaDoServico(p.s.id)?.id === this.moradia ? p.origem.clone() : null;
  }
  private dentroDeCasa(): boolean {
    if (this.moradia !== DE_ALUGUEL) return !!this.emCasa();
    const f = this.c().player.feet();
    const [x0, z0, x1, z1] = ALUGADA;
    return !this.m.interiores.dentro && f.x > x0 && f.x < x1 && f.z > z0 && f.z < z1 && f.y < 3;
  }
  get cabe(): number {
    return CABEM[this.moradia] - this.meus.length;
  }
  private semLugar(): string {
    return `Na sua casa cabem ${CABEM[this.moradia]} bichos, e já está cheio. Numa casa maior cabem mais.`;
  }

  // ------------------------------------------------------------ o tempo passa

  private passa(b: Pet, h: number): void {
    const g = GENIO[b.genio];
    b.fome = Math.max(0, b.fome - GASTA.fome * g.fome * (b.filhote ? 1.15 : 1) * h);
    if (b.fome < 45 && this.pote > 0 && !this.vivos.some((v) => v.pet === b && v.modo === 'casa')) this.comeu(b);
    b.limpo = Math.max(0, b.limpo - GASTA.limpo * h);
    const mal = (b.fome < 15 ? 1.6 : 0) + (b.limpo < 15 ? 0.6 : 0) + (b.pulga ? 1.2 : 0);
    b.alegre = Math.max(0, b.alegre - (GASTA.alegre * g.tedio + mal) * h);
    if (b.fome <= 0) b.magro = Math.min(1, b.magro + h / 60);
    else if (b.fome > 25) b.magro = Math.max(0, b.magro - h / 48);
  }
  private comeu(b: Pet): void {
    this.pote--;
    b.fome = Math.min(100, b.fome + 50);
    b.alegre = Math.min(100, b.alegre + 4);
  }
  private novoDia(): void {
    const { hud } = this.c();
    let camas = this.coisas.cama;
    for (const b of this.meus) {
      b.dias++;
      b.protegido = Math.max(0, b.protegido - 1);
      if (camas-- > 0) b.alegre = Math.min(100, b.alegre + 8);
      if (!b.protegido && !b.pulga && Math.random() < 0.1) (b.pulga = true), hud.toast(`${b.nome} está se coçando sem parar. Tem pulga! O remédio vende na ${RACAO.nome}.`, 7);
      if (b.filhote && b.dias >= CRESCE) (b.filhote = false), hud.toast(`${b.nome} cresceu! Já é ${b.tipo === 'gato' ? 'um gato' : 'um cachorro'} adulto.`, 7);
    }
  }
  /** Aviso pequeno no alto da tela. */
  avisos(): { texto: string; grave: boolean }[] {
    const f = this.meus.filter((b) => b.fome < 20);
    if (!f.length || this.pote > 0) return [];
    return [{ texto: `${f.map((b) => b.nome).join(' e ')} com fome: ponha ração no pote`, grave: f.some((b) => b.fome <= 0) }];
  }

  // ------------------------------------------------------------ chegou mais um

  chega(o: { tipo: Tipo; filhote: boolean; pelo: number; genio: Genio }, nome: string): Pet {
    const b: Pet = { id: this.prox++, nome: nome.trim().slice(0, LETRAS) || 'Pipoca', tipo: o.tipo, filhote: o.filhote, pelo: o.pelo, genio: o.genio, fome: 60, limpo: 80, alegre: 75, magro: 0, dias: 0, coleira: -1, pulga: false, protegido: 3 };
    this.meus.push(b);
    if (this.meus.length === 1) this.coisas.racao = Math.max(this.coisas.racao, 4);
    this.passeio = b.id;
    this.andou = 0;
    return b;
  }
  /** Pergunta o nome (dá para escrever ou sortear). */
  batiza(recado: string, faz: (nome: string) => void, valor = sorteia(NOMES.filter((n) => !this.meus.some((b) => b.nome === n)))): void {
    const { escolha } = this.c();
    escolha.open('QUAL VAI SER O NOME?', recado, [
      { nome: 'Pronto, é esse', detalhe: 'O que está escrito aí em cima', botao: 'Confirmar', faz: () => faz(escolha.texto) },
      { nome: 'Sugerir outro', botao: 'Sortear', faz: () => this.batiza(recado, faz) },
    ], undefined, { valor, max: LETRAS, rotulo: 'Nome do bicho' });
  }

  // ------------------------------------------------------------ o que dá para fazer

  private estado(b: Pet): string {
    const g = GENIO[b.genio];
    return [
      b.fome < 15 ? 'Morrendo de fome' : b.fome < 45 ? 'Com fome' : 'De barriga cheia',
      b.limpo < 20 ? 'fedendo' : b.limpo < 50 ? 'meio sujo' : 'limpinho',
      b.alegre < 20 ? 'muito triste' : b.alegre < 45 ? 'tristonho' : b.alegre < 75 ? 'bem' : 'feliz da vida',
      ...(b.magro > 0.35 ? ['magrinho'] : []), ...(b.pulga ? ['com pulga'] : []), g.nome,
    ].join(' · ');
  }
  private acoes(v: Vivo): Action[] {
    const ctx = this.c();
    const { player } = ctx;
    if (ocupado() || player.anchor || player.carregando || v.cena || v.medo > 0) return [];
    if (v.espera) return [];
    if (v.rua) return this.acoesNaRua(v, v.rua);
    if (!v.pet) return v.modo === 'enfeite' ? [{ label: 'Fazer carinho', run: () => this.carinho(v) }] : [];
    const b = v.pet;
    const q = this.brinquedo;
    if (q) return [];
    return [{ label: `Fazer carinho em ${b.nome}`, run: () => this.carinho(v) }, { label: 'Cuidar', run: () => this.cuidar(v) }];
  }
  private cuidar(v: Vivo): void {
    const b = v.pet!;
    const ctx = this.c();
    const { coisas } = this;
    const casa = v.modo === 'casa';
    const falta = (o: string) => () => ctx.hud.toast(`Falta ${o}. Vende na ${RACAO.nome}, na Avenida Quinze de Novembro.`, 5);
    const brinca: Coisa = b.tipo === 'gato' ? 'ratinho' : 'bolinha';
    const l: Opcao[] = [
      { nome: brinca === 'ratinho' ? 'Brincar com o ratinho' : 'Jogar a bolinha', detalhe: coisas[brinca] ? 'Você joga, e lá vai ele' : 'Você ainda não comprou', apagada: !coisas[brinca], botao: 'Brincar', faz: coisas[brinca] ? () => this.joga(v) : falta(brinca === 'ratinho' ? 'o ratinho de pano' : 'a bolinha') },
      { nome: 'Dar petisco', detalhe: coisas.petisco ? `Você tem ${coisas.petisco}` : 'Acabou', apagada: !coisas.petisco, botao: 'Dar', faz: coisas.petisco ? () => this.petisco(v) : falta('petisco') },
      { nome: 'Dar banho', detalhe: b.limpo > 85 ? 'Já está limpinho' : 'Bacia, sabão e paciência', apagada: !casa || b.limpo > 85, botao: 'Lavar', faz: () => (!casa ? ctx.hud.toast('Banho só em casa, na bacia.', 4) : b.limpo > 85 ? ctx.hud.toast(`${b.nome} já está limpinho.`, 3) : this.banho(v)) },
      this.passeio === b.id
        ? { nome: 'Encerrar o passeio', detalhe: 'Vai para casa sozinho, sabe o caminho', botao: 'Voltar', faz: () => ((this.passeio = null), ctx.hud.toast(`${b.nome} foi para casa.`, 4)) }
        : { nome: 'Levar para passear', detalhe: this.passeio !== null ? 'Um de cada vez' : 'Vai com você pela rua', apagada: this.passeio !== null, botao: 'Passear', faz: () => this.passear(b) },
      ...(b.pulga || coisas.remedio ? [{ nome: 'Remédio de pulga', detalhe: coisas.remedio ? (b.protegido ? `Protegido por ${b.protegido} dias` : 'Acaba com a coceira') : 'Você não tem', apagada: !coisas.remedio, botao: 'Passar', faz: coisas.remedio ? () => this.remedio(v) : falta('o remédio de pulga') }] : []),
      { nome: 'Coleira', detalhe: b.coleira < 0 ? 'Está sem' : `Usa a ${COLEIRAS[b.coleira][0]}`, botao: 'Trocar', faz: () => this.trocaColeira(b) },
      { nome: 'Mudar o nome', botao: 'Mudar', faz: () => this.batiza(`Hoje se chama ${b.nome}.`, (n) => (b.nome = n.trim() || b.nome), b.nome) },
    ];
    ctx.escolha.open(b.nome.toUpperCase(), `${this.estado(b)}. ${b.dias < 1 ? 'Chegou hoje.' : b.dias === 1 ? 'Há 1 dia com você.' : `Há ${b.dias} dias com você.`}`, l);
  }
  private trocaColeira(b: Pet): void {
    const { escolha, hud } = this.c();
    const l: Opcao[] = this.coleiras.flatMap((n, i) => (n > 0 && i !== b.coleira ? [{ nome: `Coleira ${COLEIRAS[i][0]}`, cor: COLEIRAS[i][1], botao: 'Pôr', faz: () => {
      if (b.coleira >= 0) this.coleiras[b.coleira]++;
      this.coleiras[i]--;
      b.coleira = i;
      hud.toast(`${b.nome} ficou uma beleza de coleira ${COLEIRAS[i][0]}.`, 4);
    } }] : []));
    if (b.coleira >= 0) l.push({ nome: 'Tirar a coleira', botao: 'Tirar', faz: () => (this.coleiras[b.coleira]++, (b.coleira = -1)) });
    if (!l.length) return hud.toast(`Você não tem coleira. Na ${RACAO.nome} tem de seis cores.`, 5);
    escolha.open('COLEIRA', `Qual fica melhor em ${b.nome}?`, l);
  }
  private passear(b: Pet): void {
    this.passeio = b.id;
    this.andou = 0;
    const v = this.vivos.find((q) => q.pet === b);
    if (v) (v.modo = 'passeio'), (v.quer = null), (v.caminho = []), (v.alvo = null);
    this.c().hud.toast(`${b.nome} já está na porta! ${b.tipo === 'cachorro' ? 'Guia na mão, é só andar.' : 'Gato não usa guia: vai do lado, do jeito dele.'}`, 5);
  }
  /** Soma na alegria, conforme o jeito de cada um. */
  private anima(b: Pet, n: number): void {
    b.alegre = clamp(b.alegre + n, 0, 100);
  }

  private carinho(v: Vivo): void {
    this.cena(v, 'carinho', 2.95, () => {
      if (v.pet) this.anima(v.pet, 9);
      this.c().needs?.add('diversao', 4);
      v.segue = v.pet ? 25 : 0;
    });
    this.c().hud.toast(v.pet ? `${v.pet.nome} ${v.pet.tipo === 'gato' ? 'ronronou e fechou os olhos.' : 'abanou o rabo inteiro.'}` : 'Ronronou sem nem abrir o olho.', 3.5);
  }
  private petisco(v: Vivo): void {
    if (this.coisas.petisco < 1) return;
    this.coisas.petisco--;
    this.cena(v, 'petisco', 2.7, () => {
      const b = v.pet!;
      this.anima(b, 14);
      b.fome = Math.min(100, b.fome + 8);
      this.c().hud.toast(`${b.nome} engoliu sem mastigar e quer mais.`, 3.5);
    });
  }
  private remedio(v: Vivo): void {
    if (this.coisas.remedio < 1) return;
    this.coisas.remedio--;
    this.cena(v, 'carinho', 2.95, () => {
      const b = v.pet!;
      b.pulga = false;
      b.protegido = REMEDIO;
      this.c().hud.toast(`Adeus, pulgas! ${b.nome} está protegido por ${REMEDIO} dias.`, 4);
    });
  }
  private banho(v: Vivo): void {
    const b = bacia();
    this.raiz.add(b.o);
    this.cena(v, 'banho', 6.4, () => {
      b.o.removeFromParent();
      const q = v.pet!;
      q.limpo = 100;
      this.anima(q, q.tipo === 'gato' ? -4 : 8);
      this.c().clock.advance(15);
      this.c().hud.toast(q.tipo === 'gato' ? `${q.nome} ficou cheiroso, e com cara de quem não vai esquecer isso.` : `${q.nome} se sacudiu todo e molhou você inteiro!`, 5);
    }, (t, dt) => {
      b.o.position.set(v.x, v.y - 0.02, v.z);
      const e = { gato: 0.9, gatinho: 0.75, filhote: 0.95, cachorro: 1.3 }[v.especie];
      const { corpo } = DE_QUATRO[v.especie].medidas;
      const k = this.escala(v) / e;
      b.o.scale.setScalar(e);
      b.o.rotation.y = v.rumo;
      b.mexe(t, dt, (corpo[3][1] + corpo[3][3]) * k, (corpo[corpo.length - 1][0] - corpo[0][0]) * 0.8 * k);
      const f = suave(t, 0.4, 0.9);
      v.fase += dt * 0.4;
      v.gesto = t > 5.4 ? 'feliz' : f > 0.5 ? 'parado' : 'senta';
    });
  }

  /** Quem joga agachado na frente do bicho, com a mão nele. */
  private cena(v: Vivo, que: 'carinho' | 'petisco' | 'banho', ate: number, fim: () => void, durante?: (t: number, dt: number) => void): void {
    const { player, ix, audio } = this.c();
    const pe = player.feet();
    const de = { x: v.x, z: v.z, rumo: v.rumo };
    const olha = Math.atan2(v.x - pe.x, v.z - pe.z);
    const gato = v.especie.startsWith('gat');
    const f = this.escala(v) * (gato ? 0.3 : 0.5);
    const longe = que === 'banho' ? 0.82 : 0.58 + f * 0.7;
    v.cena = true;
    // (os outros dão licença)
    for (const o of this.vivos) if (o !== v && !o.cena && o.modo === 'casa' && Math.hypot(o.x - v.x, o.z - v.z) < 1.4) (o.segue = 0), (o.quer = null), (o.caminho = []), this.passeia(o);
    v.alvo = null;
    v.caminho = [];
    v.v = 0;
    v.gesto = gato ? 'senta' : que === 'petisco' ? 'senta' : 'feliz';
    v.fase = 0;
    let t = 0;
    let falou = false;
    player.takePose({
      kind: 'sit', pos: pe.clone().setY(pe.y + 0.45), yaw: olha, exit: pe.clone(), locked: true,
      cena: () => ({
        poe: (root, modelo, look: CharacterModel, dt) => {
          t += dt;
          root.position.copy(pe);
          modelo.rotation.set(0, olha, 0);
          const baixa = suave(t, 0.15, 0.65) * suave(ate, t + 0.05, t + 0.5);
          look.pose('carinho', dt, () => {
            look.solta();
            look.legL.rotation.x = -1.5 * baixa;
            look.kneeL.rotation.x = 2.1 * baixa;
            look.legR.rotation.x = -1.2 * baixa;
            look.kneeR.rotation.x = 2 * baixa;
            look.hips.position.y -= 0.42 * baixa;
            look.spine.rotation.x = 0.32 * baixa;
            look.head.rotation.x = 0.2 * baixa;
            const s = Math.sin(t * (que === 'banho' ? 9 : 6.5));
            const y = Math.max(0.36, f * 1.32) + 0.02 * s;
            const k = suave(t, 0.4, 0.8) * suave(ate, t + 0.1, t + 0.5);
            if (que === 'banho') look.pega([0.14 + 0.05 * s, y * 0.95, 0.74], [-0.14 + 0.05 * s, y * 0.95 + 0.04 * Math.cos(t * 9), 0.74 + 0.08 * s], k);
            else if (que === 'petisco') look.pega(null, [-0.02, Math.max(0.3, f * 1.15), 0.44], k);
            else look.pega(null, [-0.03 + 0.05 * s, y, 0.42 + 0.06 * s], k);
          });
          const g = suave(t, 0, 0.45);
          v.x = de.x + (pe.x + Math.sin(olha) * longe - de.x) * g;
          v.z = de.z + (pe.z + Math.cos(olha) * longe - de.z) * g;
          v.rumo = de.rumo + difere(olha + (que === 'banho' ? Math.PI / 2 : Math.PI + 0.35), de.rumo) * g;
          if (que !== 'banho') v.fase += dt / (DURA[v.gesto] ?? 2);
          durante?.(t, dt);
          if (t > 0.9 && !falou) (falou = true), audio.bicho(this.voz(v), P.set(v.x, v.y + 0.3, v.z), 16);
        },
        mira: () => pe.clone().setY(pe.y + 0.75),
      }),
      onExit: () => {
        v.cena = false;
        v.t = 1.5;
        if (this.naCena) (this.naCena = null), (ix.locked = null);
        fim();
      },
    });
    ix.locked = { name: '', pos: pe, actions: () => [] };
    this.naCena = { ate, t: 0 };
  }
  private voz(v: Vivo) {
    return v.especie.startsWith('gat') ? ('mia' as const) : v.especie === 'filhote' ? ('gane' as const) : ('late' as const);
  }

  // ------------------------------------------------------------ brincar

  private joga(v: Vivo): void {
    const { player } = this.c();
    const o = v.pet!.tipo === 'gato' ? ratinho() : bolinha();
    this.raiz.add(o);
    const pe = player.feet();
    // para o lado mais livre na frente de quem joga
    let [melhor, longe] = [player.facing, 0];
    for (const a of [0, 0.35, -0.35, 0.8, -0.8, 1.4, -1.4]) {
      const d = this.livreAte(pe.x, pe.y + 0.35, pe.z, player.facing + a, 6.5);
      if (d > longe + 0.6) [melhor, longe] = [player.facing + a, d];
    }
    const d = Math.max(0.7, longe - 0.45);
    const alvo = new THREE.Vector3(pe.x + Math.sin(melhor) * d, pe.y, pe.z + Math.cos(melhor) * d);
    alvo.y = this.chaoEm(alvo.x, pe.y, alvo.z) + 0.036;
    this.brinquedo = { o, v, fase: 'voa', t: -0.35, de: pe.clone().setY(pe.y + 1.45), para: alvo, n: 1 };
    v.quer = null;
    v.caminho = [];
    v.alvo = null;
    this.arremessa(melhor);
  }
  /** O braço de quem joga: para trás e para a frente. */
  private arremessa(rumo: number): void {
    const { player, ix } = this.c();
    const pe = player.feet();
    let t = 0;
    player.takePose({
      kind: 'sit', pos: pe.clone().setY(pe.y + 0.45), yaw: rumo, exit: pe.clone(), locked: true,
      cena: () => ({
        poe: (root, modelo, look: CharacterModel, dt) => {
          t += dt;
          root.position.copy(pe);
          modelo.rotation.set(0, rumo, 0);
          look.pose('joga', dt, () => {
            look.solta();
            const k = suave(t, 0, 0.3);
            const q = suave(t, 0.3, 0.5);
            look.pega(null, [-0.26, 1.35 + 0.25 * k - 0.45 * q, -0.22 * k + 0.75 * q], suave(t, 0, 0.12) * suave(0.95, t, t + 0.25));
            look.spine.rotation.y = -0.25 * k + 0.5 * q;
          });
        },
        mira: () => pe.clone().setY(pe.y + 1.2),
      }),
      onExit: () => (this.naCena = null, (ix.locked = null)),
    });
    ix.locked = { name: '', pos: pe, actions: () => [] };
    this.naCena = { ate: 0.95, t: 0 };
  }
  private brincando(dt: number): void {
    const q = this.brinquedo;
    if (!q) return;
    const { player, audio, hud } = this.c();
    const { v, o } = q;
    const b = v.pet!;
    if (!this.vivos.includes(v) || q.t > 25) return this.guardaBrinquedo();
    q.t += dt;
    const pe = player.feet();
    const vel = b.genio === 'preguicoso' ? 1.1 : b.genio === 'brincalhao' ? 4.6 : 3.4;
    if (q.fase === 'voa') {
      const k = clamp(q.t / 0.75, 0, 1);
      o.visible = q.t > 0;
      o.position.lerpVectors(q.de, q.para, k);
      o.position.y += Math.sin(k * Math.PI) * 0.55 + (k > 0.82 ? Math.abs(Math.sin((k - 0.82) * 17)) * 0.12 : 0);
      o.rotation.x += dt * 9;
      if (q.t > 0.25) v.alvo ??= { x: q.para.x, z: q.para.z };
      if (k >= 1) (q.fase = 'chao'), audio.oneShot('bump', q.para);
    } else if (q.fase === 'chao') o.position.copy(q.para);
    if (q.fase === 'voa' || q.fase === 'chao') {
      const d = Math.hypot(v.x - q.para.x, v.z - q.para.z);
      if (v.alvo) this.anda(v, vel, dt, 0.32);
      else if (q.fase === 'chao' && d > 0.6) this.vaiPara(v, q.para.x, q.para.z);
      else (v.gesto = 'parado'), (v.v = 0);
      if (q.fase === 'chao' && (d < 0.55 || q.t > 9)) (q.fase = 'boca'), (q.t = 10), (v.caminho = []), (v.alvo = null), audio.bicho(this.voz(v), P.set(v.x, v.y + 0.3, v.z), 18);
    } else {
      // na boca, de volta para quem jogou
      const k = this.escala(v);
      const [y, z] = v.especie.startsWith('gat') ? [0.27, 0.25] : [0.6, 0.6];
      o.position.set(v.x + Math.sin(v.rumo) * z * k, v.y + y * k, v.z + Math.cos(v.rumo) * z * k);
      const d = Math.hypot(v.x - pe.x, v.z - pe.z);
      if (d > 1.15) {
        if (!v.alvo) this.vaiPara(v, pe.x, pe.z, true);
        if (v.alvo) this.anda(v, vel * 0.8, dt, 0.9);
      } else {
        this.guardaBrinquedo();
        this.anima(b, 11 * GENIO[b.genio].brinca);
        this.c().needs?.add('diversao', 4);
        v.segue = 12;
        v.gesto = 'feliz';
        hud.toast(sorteia([`${b.nome} trouxe de volta, todo orgulhoso.`, `${b.nome} largou na sua mão e já quer de novo!`, `Boa, ${b.nome}! Mais uma?`]), 3.5);
      }
    }
  }
  private guardaBrinquedo(): void {
    this.brinquedo?.o.removeFromParent();
    this.brinquedo = null;
  }

  // ------------------------------------------------------------ o pote

  private noPote(): Action[] {
    if (ocupado() || this.c().player.anchor) return [];
    const { hud, audio } = this.c();
    if (this.pote >= POTE) return [];
    return [{ label: this.pote ? `Completar a ração (${this.pote} de ${POTE})` : 'Pôr ração e água', run: () => {
      const n = Math.min(POTE - this.pote, this.coisas.racao);
      if (n <= 0) return hud.toast(`Acabou a ração. Vende na ${RACAO.nome}, na Avenida Quinze de Novembro.`, 5);
      this.coisas.racao -= n;
      this.pote += n;
      audio.oneShot('click', this.itemPote.pos);
      hud.toast(`Pote com ${this.pote} porções e água fresca. Ainda tem ${this.coisas.racao} no saco.`, 4);
      // (o barulho da ração chama a turma toda)
      for (const v of this.vivos) if (v.modo === 'casa' && v.pet!.fome < 85) (v.quer = 'pote'), (v.t = 0), (v.segue = 0), (v.caminho = []);
    } }];
  }
  private arrumaCanto(base: THREE.Vector3 | null): void {
    const chave = base && this.meus.length ? `${this.moradia} ${this.meus.length} ${this.coisas.cama} ${base.x.toFixed(1)} ${base.z.toFixed(1)}` : '';
    if ((this.canto?.chave ?? '') !== chave) {
      this.canto?.o.removeFromParent();
      this.canto?.o.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      this.canto = null;
      if (chave) {
        const c = CANTO[this.moradia];
        const o = new THREE.Group();
        const pote = potes();
        pote.o.position.set(...c.potes);
        o.add(pote.o);
        const cores = ['#a8442e', '#2f6f7a', '#7a5a9a', '#b8862a', '#3f7a4a'];
        this.meus.forEach((_, i) => {
          const k = caminha(cores[i % 5], i >= this.coisas.cama);
          k.position.set(...c.camas[i % c.camas.length]);
          o.add(k);
        });
        o.position.copy(base!);
        this.raiz.add(o);
        this.canto = { chave, o, pote };
      }
    }
    if (this.canto) {
      this.canto.pote.cheio(this.pote / POTE);
      this.itemPote.pos.copy(this.canto.pote.o.position).add(this.canto.o.position);
    } else this.itemPote.pos.y = -1e4;
  }

  // ------------------------------------------------------------ bicho de rua

  private acoesNaRua(v: Vivo, r: DeRua): Action[] {
    const q = this.rua[r.id];
    const { clock, hud } = this.c();
    const hoje = clock.day;
    if (q.comeu !== hoje) return [{ label: 'Oferecer comida', run: () => this.daComida(v, r) }];
    if (v.gesto === 'come') return [];
    if (q.dia !== hoje) return [{ label: 'Fazer carinho devagar', run: () => this.cena(v, 'carinho', 2.95, () => {
      q.dia = hoje;
      q.c = Math.min(DIAS_PARA_CONFIAR, q.c + 1);
      this.c().needs?.add('diversao', 4);
      hud.toast(q.c >= DIAS_PARA_CONFIAR ? 'Encostou a cabeça na sua mão e não quer mais largar. Dá para levar para casa!' : q.c === 1 ? 'Tremeu um pouco, mas deixou. Volte amanhã com comida: ele vai lembrar.' : 'Hoje já chegou abanando o rabo. Mais um dia e ele confia de vez.', 6.5);
    }) }];
    if (q.c >= DIAS_PARA_CONFIAR) return [{ label: 'Levar para casa', run: () => this.levaDaRua(v, r) }];
    return [];
  }
  private daComida(v: Vivo, r: DeRua): void {
    const { wallet, hud, clock } = this.c();
    const { coisas } = this;
    const q = this.rua[r.id];
    if (coisas.petisco) coisas.petisco--;
    else if (coisas.racao) coisas.racao--;
    else {
      const b = ['pao', 'biscoito', 'salgado', 'coxinha'].find((i) => wallet.count(i) > 0);
      if (!b) return hud.toast(`Ele olhou para a sua mão vazia. Traga petisco ou ração da ${RACAO.nome}, ou um pão da sacola.`, 6);
      wallet.removeItem(b);
    }
    q.comeu = clock.day;
    v.gesto = 'come';
    v.fase = 0;
    v.t = 5;
    v.alvo = null;
    hud.toast(q.c ? 'Comeu do seu lado, sem medo.' : 'Cheirou, olhou para você... e comeu tudo. Espere ele acabar para fazer carinho.', 5);
  }
  private levaDaRua(v: Vivo, r: DeRua): void {
    const { hud } = this.c();
    if (this.cabe <= 0) return hud.toast(this.semLugar(), 6);
    this.batiza(`${r.tipo === 'gato' ? 'Gato' : 'Cachorro'} ${PELOS[r.tipo][r.pelo]}, ${GENIO[r.genio].nome}. ${GENIO[r.genio].conta}`, (nome) => {
      if (this.rua[r.id].foi || this.cabe <= 0) return;
      this.rua[r.id].foi = true;
      const b = this.chega(r, nome);
      const n = { ...v };
      this.tira(v);
      const novo = this.poeVivo({ chave: `p${b.id}`, pet: b, modo: 'passeio', x: n.x, y: n.y, z: n.z });
      if (novo) novo.rumo = n.rumo;
      hud.toast(`${b.nome} agora é seu! Vá andando para casa que ele acompanha.`, 7);
    });
  }
  private viveNaRua(v: Vivo, r: DeRua, dt: number): void {
    const { player } = this.c();
    const f = player.feet();
    const de = Math.hypot(f.x - v.x, f.z - v.z);
    const q = this.rua[r.id];
    if (v.medo > 0) {
      if (v.alvo) return void this.anda(v, 5.5, dt);
      v.medo -= dt;
      v.gesto = 'parado';
      return;
    }
    // correndo, ele não espera: tem que chegar andando
    if (player.running && !player.anchor && player.speed > 3 && de < 7 && q.c < DIAS_PARA_CONFIAR) {
      const a = Math.atan2(v.x - f.x, v.z - f.z);
      v.medo = 3;
      v.t = 0;
      v.alvo = null;
      for (const g of [0, 0.6, -0.6, 1.2, -1.2, 2, -2]) {
        const d = this.livreAte(v.x, v.y + 0.25, v.z, a + g, 7);
        const p = { x: v.x + Math.sin(a + g) * (d - 0.5), z: v.z + Math.cos(a + g) * (d - 0.5) };
        if (d > 3 && !this.m.data.onCarriageway(p.x, p.z) && Math.hypot(p.x - v.casaX, p.z - v.casaZ) < 16) { v.alvo = p; break; }
      }
      return this.c().hud.toast('Ele se assustou! Chegue andando, sem correr.', 4);
    }
    if (v.gesto === 'come' && (v.t -= dt) > 0) return;
    if (v.alvo) return void this.anda(v, 0.9, dt);
    v.v = 0;
    if (de < 6 && !player.anchor) {
      v.rumo += difere(Math.atan2(f.x - v.x, f.z - v.z), v.rumo) * Math.min(1, dt * 4);
      v.gesto = q.c >= 2 || (q.c && de < 3) ? 'feliz' : de < 3.4 ? 'senta' : 'parado';
      return;
    }
    if ((v.t -= dt) > 0) return;
    v.t = entre(6, 16);
    v.gesto = sorteia(['deita', 'senta', 'dorme', 'parado'] as const);
    if (Math.hypot(v.x - v.casaX, v.z - v.casaZ) > 2.5) v.alvo = { x: v.casaX, z: v.casaZ };
  }

  // ------------------------------------------------------------ em casa e no passeio

  private acompanha(v: Vivo, dt: number, perto: number): boolean {
    const { player } = this.c();
    const f = player.feet();
    const d = Math.hypot(f.x - v.x, f.z - v.z);
    if (d < perto && Math.abs(f.y - v.y) < 0.8) {
      v.alvo = null;
      v.caminho = [];
      return false;
    }
    if ((v.olhaT -= dt) <= 0 || !v.alvo) {
      v.olhaT = 0.3;
      v.caminho = [];
      v.alvo = null;
      this.vaiPara(v, f.x, f.z, true);
    }
    if (!v.alvo) {
      // (não achou por onde: reaparece atrás de quem está andando)
      if (v.modo === 'passeio' && (v.perdido += dt) > 2.5) {
        const a = player.facing + Math.PI;
        const r = Math.max(0.2, Math.min(1.6, this.livreAte(f.x, f.y + 0.3, f.z, a, 2) - 0.35));
        [v.x, v.y, v.z, v.chao, v.perdido] = [f.x + Math.sin(a) * r, f.y, f.z + Math.cos(a) * r, f.y, 0];
      }
      return false;
    }
    v.perdido = 0;
    this.anda(v, clamp((d - perto * 0.6) * 1.5, 0.8, 7), dt, perto * 0.8);
    return true;
  }
  private viveEmCasa(v: Vivo, dt: number): void {
    const b = v.pet!;
    const { player, clock } = this.c();
    const f = player.feet();
    if (v.modo === 'passeio') {
      if (this.acompanha(v, dt, 1.25)) return;
      v.v = 0;
      v.gesto = player.speed > 0.3 ? 'anda' : b.alegre > 45 ? 'feliz' : 'senta';
      v.rumo += difere(Math.atan2(f.x - v.x, f.z - v.z), v.rumo) * Math.min(1, dt * 4);
      return;
    }
    if (v.segue > 0) {
      v.segue -= dt;
      if (this.acompanha(v, dt, 1.4)) return;
      v.v = 0;
      v.gesto = 'feliz';
      v.rumo += difere(Math.atan2(f.x - v.x, f.z - v.z), v.rumo) * Math.min(1, dt * 4);
      return;
    }
    const c = CANTO[this.moradia];
    const base = this.canto?.o.position ?? P.set(0, 0, 0);
    const i = this.meus.indexOf(b);
    const cama = c.camas[i % c.camas.length];
    if (v.quer) {
      const [x, z] = v.quer === 'pote' ? [base.x + c.potes[0] + c.lado[0] * 0.42 + (i % 2 ? 0.2 : -0.16), base.z + c.potes[2] + c.lado[1] * 0.42] : [base.x + cama[0], base.z + cama[2]];
      const d = Math.hypot(v.x - x, v.z - z);
      if (d > (v.quer === 'pote' ? 0.3 : 0.12)) {
        if (!v.alvo && !this.vaiPara(v, x, z)) return void ((v.quer = null), (v.t = 1), b.fome < 45 && this.pote > 0 && this.comeu(b));
        return void this.anda(v, v.quer === 'pote' ? 1.6 : 0.7, dt, 0.08);
      }
      if (v.quer === 'pote') {
        v.rumo += difere(Math.atan2(base.x + c.potes[0] - v.x, base.z + c.potes[2] - v.z), v.rumo) * Math.min(1, dt * 8);
        if (v.gesto !== 'come') (v.gesto = 'come'), (v.t = 6), (v.fase = 0), (v.v = 0);
        if ((v.t -= dt) > 0) return;
        if (this.pote > 0) this.comeu(b);
        v.quer = null;
        v.gesto = 'senta';
        v.t = 4;
        return;
      }
      v.v = 0;
      v.gesto = 'dorme';
      v.quer = null;
      v.t = entre(20, 45);
      return;
    }
    if (v.alvo) return void this.anda(v, b.alegre < 25 ? 0.45 : v.especie === 'filhote' || v.especie === 'gatinho' ? 0.8 : 0.9, dt);
    v.v = 0;
    // com fome, para na frente do pote e reclama
    if ((v.t -= dt) > 0) return;
    if (b.fome < 45 && this.pote > 0) return void (v.quer = 'pote');
    const h = clock.hour;
    const noite = h < 6 || h >= 22;
    const r = Math.random();
    const sono = noite ? 0.95 : b.genio === 'preguicoso' ? 0.5 : b.alegre < 25 ? 0.45 : 0.15;
    v.fase = 0;
    if (r < sono) return void (v.quer = 'cama');
    if (b.fome < 25 || b.alegre < 20) {
      (v.gesto = r < 0.75 ? 'deita' : 'voz'), (v.t = v.gesto === 'voz' ? 1.6 : 8);
      if (v.gesto === 'voz') this.c().audio.bicho(this.voz(v), P.set(v.x, v.y + 0.3, v.z), 14);
      return;
    }
    if (b.genio === 'brincalhao' && r > 0.75 && Math.hypot(f.x - v.x, f.z - v.z) < 7) return void (v.segue = 8);
    if (r < sono + 0.2) (v.gesto = 'senta'), (v.t = entre(4, 9));
    else if (r < sono + 0.32) (v.gesto = 'deita'), (v.t = entre(6, 14));
    else if (r < sono + 0.38) (v.gesto = 'voz'), (v.t = 1.5), this.c().audio.bicho(this.voz(v), P.set(v.x, v.y + 0.3, v.z), 14);
    else this.passeia(v);
  }
  private passeia(v: Vivo): void {
    for (let k = 0; k < 8; k++) {
      const a = Math.random() * TAU;
      const d = Math.min(entre(1, 3.5), this.livreAte(v.x, v.y + 0.18, v.z, a, 4) - 0.45);
      if (d < 0.6) continue;
      const [x, z] = [v.x + Math.sin(a) * d, v.z + Math.cos(a) * d];
      if (v.cerca && (x < v.cerca[0] || z < v.cerca[1] || x > v.cerca[2] || z > v.cerca[3])) continue;
      if (v.modo === 'casa' && this.moradia === DE_ALUGUEL && (x < ALUGADA[0] || z < ALUGADA[1] || x > ALUGADA[2] || z > ALUGADA[3])) continue;
      if (this.vivos.some((o) => o !== v && Math.hypot(o.x - x, o.z - z) < 0.5)) continue;
      v.alvo = { x, z };
      return;
    }
    v.gesto = 'senta';
    v.t = 3;
  }
  private noCercado(v: Vivo, dt: number): void {
    const f = this.c().player.feet();
    const de = Math.hypot(f.x - v.x, f.z - v.z);
    const { genio } = v.espera!;
    if (de < 2.6) {
      // chegou gente: cada um recebe do seu jeito
      v.alvo = null;
      v.v = 0;
      v.rumo += difere(Math.atan2(f.x - v.x, f.z - v.z), v.rumo) * Math.min(1, dt * 4);
      v.gesto = genio === 'brincalhao' ? 'feliz' : genio === 'medroso' ? 'senta' : 'deita';
      v.t = 1;
      return;
    }
    if (v.alvo) return void this.anda(v, 0.55, dt);
    if ((v.t -= dt) > 0) return;
    const r = Math.random();
    v.fase = 0;
    if (r < 0.35) return this.passeia(v);
    v.gesto = r < 0.6 ? 'senta' : genio === 'preguicoso' || r < 0.8 ? 'dorme' : 'deita';
    v.t = entre(4, 12);
  }

  // ------------------------------------------------------------ andar

  private raio(x: number, y: number, z: number, dx: number, dy: number, dz: number, ate: number): number {
    const { physics } = this.c().b;
    const F = physics.R.QueryFilterFlags;
    const eu = this.c().player.collider.handle;
    const h = physics.world.castRay(new physics.R.Ray({ x, y, z }, { x: dx, y: dy, z: dz }), ate, true, F.EXCLUDE_SENSORS, undefined, undefined, undefined, (c) => c.isEnabled() && c.handle !== eu);
    return h ? h.timeOfImpact : ate;
  }
  private livreAte(x: number, y: number, z: number, rumo: number, ate: number): number {
    return this.raio(x, y, z, Math.sin(rumo), 0, Math.cos(rumo), ate);
  }
  private ve(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }): boolean {
    const [dx, dy, dz] = [b.x - a.x, b.y - a.y, b.z - a.z];
    const l = Math.hypot(dx, dy, dz);
    if (l < 0.05) return true;
    // (as laterais também: o corpo passa, e não só a linha do meio)
    const [px, pz] = [(-dz / l) * 0.11, (dx / l) * 0.11];
    return [1, -1].every((s) => this.raio(a.x + px * s, a.y + 0.2, a.z + pz * s, dx / l, dy / l, dz / l, l) > l - 0.02);
  }
  private chaoEm(x: number, y: number, z: number): number {
    if (!this.m.interiores.dentro) {
      const gy = this.m.data.pisoEm(x, z);
      const d = this.raio(x, y + 0.6, z, 0, -1, 0, 1.4);
      return d < 1.4 ? Math.max(gy, y + 0.6 - d) : Math.max(gy, y - 0.8);
    }
    const d = this.raio(x, y + 0.6, z, 0, -1, 0, 3);
    return d < 3 ? y + 0.6 - d : y;
  }
  /** Traça o caminho: direto, ou por onde o jogador já passou. */
  private vaiPara(v: Vivo, x: number, z: number, atras = false): boolean {
    const f = this.c().player.feet();
    const eu = { x: v.x, y: v.y, z: v.z };
    const alvo = { x, y: atras ? f.y : v.y, z };
    if (this.ve(eu, alvo)) return (v.alvo = { x, z }), (v.caminho = []), true;
    const T = this.trilha;
    let i = -1;
    for (let k = T.length - 1; k >= 0; k--) if (Math.hypot(T[k].x - v.x, T[k].z - v.z) < 9 && this.ve(eu, T[k])) { i = k; break; }
    if (i < 0) return this.procura(v, x, z);
    let j = T.length - 1;
    if (!atras) for (j = T.length - 1; j >= 0; j--) if (Math.hypot(T[j].x - x, T[j].z - z) < 9 && this.ve(T[j], { x, y: T[j].y, z })) break;
    if (j < 0) return this.procura(v, x, z);
    const l = [];
    for (let k = i; k !== j; k += Math.sign(j - i)) l.push({ x: T[k].x, z: T[k].z });
    l.push({ x: T[j].x, z: T[j].z }, { x, z });
    v.alvo = l.shift()!;
    v.caminho = l;
    return true;
  }
  /** Sem linha livre: acha a volta em roda dos móveis, de ladrilho em ladrilho (no mesmo andar). */
  private procura(v: Vivo, x: number, z: number): boolean {
    if (v.buscaT > 0 || Math.hypot(x - v.x, z - v.z) > 14) return false;
    v.buscaT = 1.5;
    const L = 0.42;
    const y = v.y;
    const no = (i: number, j: number) => ({ x: v.x + i * L, y, z: v.z + j * L });
    const nos = new Map<string, { i: number; j: number; g: number; f: number; de: string | null; fim: boolean }>();
    nos.set('0,0', { i: 0, j: 0, g: 0, f: 0, de: null, fim: false });
    for (let n = 0; n < 420; n++) {
      let [k, melhor] = ['', Infinity];
      for (const [q, o] of nos) if (!o.fim && o.f < melhor) [k, melhor] = [q, o.f];
      if (!k) return false;
      const o = nos.get(k)!;
      o.fim = true;
      const p = no(o.i, o.j);
      if (Math.hypot(p.x - x, p.z - z) < 1.3 && this.ve(p, { x, y, z })) {
        const l = [{ x, z }];
        for (let q: string | null = k; q; q = nos.get(q)!.de) l.unshift(no(nos.get(q)!.i, nos.get(q)!.j));
        // (estica: pula os ladrilhos que dá para ver de onde está)
        const r: { x: number; z: number }[] = [];
        for (let a = 0; a < l.length - 1; ) {
          let b = Math.min(l.length - 1, a + 12);
          while (b > a + 1 && !this.ve({ ...l[a], y }, { ...l[b], y })) b--;
          r.push(l[(a = b)]);
        }
        v.alvo = r.shift()!;
        v.caminho = r;
        return true;
      }
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const q = `${o.i + a},${o.j + b}`;
        const g = o.g + L;
        const ja = nos.get(q);
        if (ja && (ja.fim || ja.g <= g)) continue;
        const d = no(o.i + a, o.j + b);
        if (!this.ve(p, d)) continue;
        nos.set(q, { i: o.i + a, j: o.j + b, g, f: g + Math.hypot(d.x - x, d.z - z), de: k, fim: false });
      }
    }
    return false;
  }
  private anda(v: Vivo, vel: number, dt: number, chega = 0.15): void {
    if (!v.alvo) return;
    const [dx, dz] = [v.alvo.x - v.x, v.alvo.z - v.z];
    const d = Math.hypot(dx, dz);
    if (d < Math.max(v.caminho.length ? 0.25 : chega, vel * dt * 1.2)) {
      v.alvo = v.caminho.shift() ?? null;
      return;
    }
    v.rumo += difere(Math.atan2(dx, dz), v.rumo) * Math.min(1, dt * 7);
    v.v += (vel - v.v) * Math.min(1, dt * 7);
    const k = Math.max(0.15, Math.cos(difere(Math.atan2(dx, dz), v.rumo)));
    const p = Math.min(d, v.v * k * dt);
    v.x += (dx / d) * p;
    v.z += (dz / d) * p;
    const e = v.especie;
    v.gesto = v.v > passada(e, 'anda') * 1.4 + 0.2 ? (v.v > 3.2 ? 'corre' : 'trota') : 'anda';
    v.fase += p / Math.max(0.05, passada(e, v.gesto) * v.tam);
  }
  private escala(v: Vivo): number {
    return FICHAS[v.especie].tam * v.tam;
  }

  // ------------------------------------------------------------ quem aparece

  private poeVivo(o: { chave: string; pet?: Pet; rua?: DeRua; espera?: Esperando; tipo?: Tipo; pelo?: number; modo: Vivo['modo']; x: number; y: number; z: number; cerca?: Vivo['cerca'] }): Vivo | null {
    const q = o.pet ?? o.rua ?? o.espera;
    const tipo = q?.tipo ?? o.tipo ?? 'gato';
    const especie: Especie4 = q?.filhote ? (tipo === 'gato' ? 'gatinho' : 'filhote') : tipo;
    const pelo = q ? (q.filhote ? PELO_DE_FILHOTE(tipo, q.pelo) : q.pelo) : o.pelo ?? 0;
    const vaga = this.m.bando.pega(especie, pelo, true);
    if (vaga === null) return null;
    const v: Vivo = {
      chave: o.chave, pet: o.pet ?? null, rua: o.rua ?? null, espera: o.espera ?? null, especie, pelo, tam: o.pet?.filhote ? 1 + 0.45 * Math.min(1, o.pet.dias / CRESCE) : 1, vaga, modo: o.modo, cerca: o.cerca ?? null,
      casaX: o.x, casaZ: o.z, x: o.x, y: o.y, z: o.z, rumo: Math.random() * TAU, gesto: 'senta', fase: Math.random(), v: 0, t: Math.random() * 3, alvo: null, caminho: [], quer: null, segue: 0, medo: 0, olhaT: 0, buscaT: 0, perdido: 0, chaoT: 0, chao: o.y, cena: false, aro: null, aroCor: -1,
    };
    this.vivos.push(v);
    return v;
  }
  private tira(v: Vivo): void {
    this.m.bando.solta(v.vaga, true);
    v.aro?.removeFromParent();
    v.aro?.geometry.dispose();
    this.vivos.splice(this.vivos.indexOf(v), 1);
    if (this.perto === v) this.perto = null;
  }
  /** Um lugar seco e livre perto daqui. */
  private lugarLivre(x: number, z: number): [number, number] {
    const { data } = this.m;
    for (let k = 0; k < 60; k++) {
      const [a, r] = [k * 2.4, 0.55 * Math.sqrt(k)];
      const [px, pz] = [x + Math.sin(a) * r, z + Math.cos(a) * r];
      const w = data.waterLevelAt(px, pz);
      const y = data.pisoEm(px, pz);
      if (data.onCarriageway(px, pz) || (w !== null && w > y - 0.05)) continue;
      if (this.raio(px, y + 6, pz, 0, -1, 0, 5.6) < 5.6) continue;
      return [px, pz];
    }
    return [x, z];
  }
  private quemAparece(casa: THREE.Vector3 | null): void {
    const { player, clock } = this.c();
    const dentro = this.m.interiores.dentro;
    const f = player.feet();
    const quer = new Map<string, () => Vivo | null>();
    const no = this.passeio;
    for (const [i, b] of this.meus.entries()) {
      if (b.id === no) {
        if ((dentro && !casa) || this.m.garage.driving?.kind === 'car' || player.flying) continue;
        // (de moto ou de barco ele espera onde ficou)
        const g = this.m.garage.driving ? this.vivos.find((v) => v.pet === b) : null;
        if (this.m.garage.driving && !g) continue;
        quer.set(`p${b.id}`, () => {
          const a = player.facing + Math.PI;
          const d = Math.min(1.2, this.livreAte(f.x, f.y + 0.3, f.z, a, 1.6) - 0.3);
          return this.poeVivo({ chave: `p${b.id}`, pet: b, modo: 'passeio', x: f.x + Math.sin(a) * Math.max(0.2, d), y: f.y, z: f.z + Math.cos(a) * Math.max(0.2, d) });
        });
      } else if (casa) {
        const c = CANTO[this.moradia];
        const [x, y, z] = c.camas[i % c.camas.length];
        quer.set(`p${b.id}`, () => {
          const v = this.poeVivo({ chave: `p${b.id}`, pet: b, modo: 'casa', x: casa.x + x, y: casa.y + y, z: casa.z + z });
          // (quem gosta de você corre para a porta)
          if (v && b.alegre > 40 && b.genio !== 'preguicoso' && this.dentroDeCasa()) v.segue = 8;
          return v;
        });
      }
    }
    if (dentro && this.lar?.p === dentro) {
      this.fila().forEach((e, i) => {
        const c = this.lar!.cercas[i];
        if (c) quer.set(`l${e.id}`, () => this.poeVivo({ chave: `l${e.id}`, espera: e, modo: 'cercado', x: (c[0] + c[2]) / 2, y: dentro.origem.y, z: (c[1] + c[3]) / 2, cerca: c }));
      });
    }
    const en = this.enfeite;
    if (en && dentro === en.p) quer.set('loja', () => {
      const v = this.poeVivo({ chave: 'loja', tipo: 'gato', pelo: 1, modo: 'enfeite', x: en.x, y: en.y, z: en.z });
      if (v) (v.gesto = 'dorme'), (v.rumo = 0.6);
      return v;
    });
    if (!dentro && !player.flying) for (const r of DE_RUA) {
      const q = this.rua[r.id];
      const d = Math.hypot(r.x - f.x, r.z - f.z);
      if (q.foi || d > 55 || (d < 16 && !this.vivos.some((v) => v.rua === r) && this.onde === 'rua')) continue;
      quer.set(`r${r.id}`, () => {
        const [x, z] = this.lugarLivre(r.x, r.z);
        return this.poeVivo({ chave: `r${r.id}`, rua: r, modo: 'rua', x, y: this.m.data.pisoEm(x, z), z });
      });
    }
    for (const v of [...this.vivos]) if (!v.cena && (!quer.has(v.chave) || (v.modo === 'casa' && Math.hypot(v.x - casa!.x, v.z - casa!.z) > 60))) this.tira(v);
    for (const [k, faz] of quer) if (!this.vivos.some((v) => v.chave === k)) faz();
    this.onde = dentro ? `dentro ${dentro.s.id}` : 'rua';
    void clock;
  }

  // ------------------------------------------------------------ cada quadro

  update(dt: number, horas: number): void {
    const ctx = this.c();
    const { clock, player, ix, hud } = ctx;
    if (this.dia !== clock.day) {
      if (this.dia >= 0 && clock.day > this.dia) for (let k = Math.min(7, clock.day - this.dia); k > 0; k--) this.novoDia();
      this.dia = clock.day;
    }
    for (let h = Math.min(horas, 200); h > 0; h -= 1) for (const b of this.meus) this.passa(b, Math.min(1, h));
    // (as interações valem também dentro dos prédios)
    const itens = ix.cena?.itens;
    if (itens && !itens.includes(this.item)) itens.push(this.item, this.itemPote);
    if (dt <= 0) return;
    if (this.naCena && (this.naCena.t += dt) >= this.naCena.ate) {
      this.naCena = null;
      ix.locked = null;
      if (player.anchor?.cena) player.standUp();
    }
    if (this.lar && this.m.interiores.dentro !== this.lar.p) this.lar = null;
    const casa = this.emCasa();
    this.arrumaCanto(casa);
    this.quemAparece(casa);
    const f = player.feet();
    const T = this.trilha;
    const u = T[T.length - 1];
    const da = u ? Math.hypot(u.x - f.x, u.z - f.z) : 1e9;
    if (da > 12) T.length = 0;
    if (da > 0.55 && !player.anchor && !player.flying) {
      T.push({ x: f.x, y: f.y, z: f.z });
      if (T.length > 90) T.shift();
      if (da < 3) this.passeou(da);
    }
    this.fimDoPasseio(f);
    this.brincando(dt);
    for (const v of this.vivos) {
      v.buscaT -= dt;
      if (!v.cena && this.brinquedo?.v !== v) {
        if (v.modo === 'rua') this.viveNaRua(v, v.rua!, dt);
        else if (v.modo === 'cercado') this.noCercado(v, dt);
        else if (v.modo !== 'enfeite') this.viveEmCasa(v, dt);
      }
      if (!v.cena && DURA[v.gesto]) v.fase += dt / DURA[v.gesto]!;
      if (v.modo === 'enfeite') continue;
      if ((v.chaoT -= dt) <= 0) (v.chaoT = v.v > 0.2 ? 0.1 : 0.5), (v.chao = this.chaoEm(v.x, v.y, v.z));
      v.y += (v.chao - v.y) * Math.min(1, dt * 12);
    }
    this.desenha(dt, f);
    void hud;
  }
  private passeou(m: number): void {
    const v = this.vivos.find((q) => q.modo === 'passeio' && q.pet);
    if (!v || this.m.interiores.dentro || this.dentroDeCasa()) return;
    const antes = this.andou;
    this.andou += m;
    this.anima(v.pet!, m * 0.15);
    if (antes < 150 && this.andou >= 150) this.c().hud.toast(`${v.pet!.nome} cheirou todos os postes da rua. Está adorando!`, 4);
  }
  private fimDoPasseio(f: THREE.Vector3): void {
    const b = this.meus.find((q) => q.id === this.passeio);
    if (!b) return void (this.passeio = null);
    const v = this.vivos.find((q) => q.pet === b);
    const { hud } = this.c();
    if (this.andou > 25 && this.dentroDeCasa()) {
      this.passeio = null;
      if (v) (v.modo = 'casa'), (v.segue = 6);
      hud.toast(b.dias < 1 && this.andou && b.alegre < 101 && !this.apresentados.has(b.id) ? (this.apresentados.add(b.id), `Esta é a sua casa, ${b.nome}! O pote e a caminha ficam aqui. Ponha ração e água.`) : `${b.nome} voltou do passeio feliz da vida.`, 6);
      return;
    }
    // ficou para trás (você saiu de moto, de barco ou de ônibus)
    if (v && !v.cena && Math.hypot(v.x - f.x, v.z - f.z) > 60) {
      this.passeio = null;
      hud.toast(`${b.nome} não conseguiu acompanhar e voltou para casa sozinho.`, 5);
    }
  }
  private apresentados = new Set<number>();

  private desenha(dt: number, f: THREE.Vector3): void {
    const { player } = this.c();
    const { bando, camera } = this.m;
    let perto: Vivo | null = null;
    let dPerto = 2.05;
    this.guia.o.visible = false;
    for (const v of this.vivos) {
      const d = Math.hypot(v.x - camera.position.x, v.y - camera.position.y, v.z - camera.position.z);
      const b = v.pet;
      bando.poe(v.vaga, { x: v.x, y: v.y, z: v.z, rumo: v.rumo, tam: v.tam, magro: b?.magro ?? (v.rua ? 0.55 : 0) }, v.gesto, v.fase, d > 55 ? -1 : d < 9 ? 0 : 1, d < 26 && !this.m.interiores.dentro, dt);
      // a coleira acompanha o pescoço
      const cor = b ? b.coleira : -1;
      const guia = b?.tipo === 'cachorro' && v.modo === 'passeio';
      const quer = cor >= 0 ? cor : guia ? 0 : -1;
      if (v.aroCor !== quer) {
        v.aro?.removeFromParent();
        v.aro?.geometry.dispose();
        v.aro = quer >= 0 ? coleira(v.especie, COLEIRAS[quer][1]) : null;
        if (v.aro) this.raiz.add(v.aro);
        v.aroCor = quer;
      }
      if (v.aro) {
        v.aro.visible = d < 22;
        if (v.aro.visible) {
          const e = this.escala(v);
          M.compose(P.set(v.x, v.y, v.z), Q.setFromEuler(E.set(0, v.rumo, 0)), S.set(e * (1 - 0.24 * (b?.magro ?? 0)), e, e));
          v.aro.matrix.multiplyMatrices(M, noPescoco(v.especie, v.gesto as 'parado', v.fase, GAIOLA));
          v.aro.matrixWorldNeedsUpdate = true;
          if (guia && !player.anchor && !this.m.garage.driving && !this.m.interiores.dentro && Math.hypot(v.x - f.x, v.z - f.z) < 5) {
            v.aro.geometry.computeBoundingSphere();
            this.guia.estica(player.look.palma('direita'), v.aro.geometry.boundingSphere!.center.clone().applyMatrix4(v.aro.matrix));
            this.guia.o.visible = true;
          }
        }
      }
      if (v.espera || v.cena || Math.abs(v.y - f.y) > 1.2) continue;
      const de = Math.hypot(v.x - f.x, v.z - f.z) - (v.modo === 'enfeite' ? 0.4 : 0);
      if (de < dPerto) (dPerto = de), (perto = v);
    }
    bando.termina();
    const q = perto as Vivo | null;
    this.perto = player.anchor || player.flying || player.montaria ? null : q;
    if (this.perto) {
      const v = this.perto;
      this.item.name = v.pet?.nome ?? (v.rua ? (v.rua.tipo === 'gato' ? 'Gato de rua' : 'Cachorro de rua') : 'Laranjinha');
      this.item.pos.set(v.x, v.y + 0.4, v.z);
    } else this.item.pos.y = -1e4;
  }

  // ------------------------------------------------------------ as lojas

  /** Quem está esperando uma casa hoje. */
  fila(): Esperando[] {
    return esperando(this.c().clock.day).filter((e) => !this.levados.has(e.id));
  }
  /** O Lar montou os cercados (nas medidas do jogo). */
  noLar(p: Planta, cercas: [number, number, number, number][]): void {
    this.lar = { p, cercas };
    p.cena.cada.push(() => {
      if (this.m.interiores.dentro === p) this.lar = { p, cercas };
    });
  }
  naLoja(p: Planta, x: number, y: number, z: number): void {
    const e = { p, x, y, z };
    p.cena.cada.push(() => {
      if (this.m.interiores.dentro === p) this.enfeite = e;
    });
  }
  /** O cercado número `i`: quem é e o que dá para fazer. */
  noCercadinho(i: number): Action[] {
    const e = this.fila()[i];
    if (!e || ocupado()) return [];
    return [{ label: e.tipo === 'gato' ? 'Conhecer o gato' : 'Conhecer o cachorro', run: () => this.conhece(e) }];
  }
  private conhece(e: Esperando): void {
    const ctx = this.c();
    const g = GENIO[e.genio];
    const v = this.vivos.find((q) => q.espera === e);
    if (v) ctx.audio.bicho(this.voz(v), P.set(v.x, v.y + 0.3, v.z), 14);
    const nome = `${e.tipo === 'gato' ? (e.filhote ? 'Gatinho' : 'Gato') : e.filhote ? 'Filhote' : 'Cachorro'} ${PELOS[e.tipo][e.pelo]}`;
    ctx.escolha.open(nome.toUpperCase(), `${LAR.dona}: "${e.historia}" É ${g.nome}. ${g.conta}`, [
      { nome: 'Adotar', detalhe: this.cabe > 0 ? 'De graça. Precisa de comida, banho e atenção todo dia.' : 'Sua casa já está cheia', apagada: this.cabe <= 0, botao: 'Adotar', faz: () => {
        if (this.cabe <= 0) return ctx.hud.toast(`${LAR.dona}: "${this.semLugar()}"`, 6);
        this.batiza(`${nome}, ${g.nome}. Combina com ele?`, (n) => {
          if (this.levados.has(e.id) || this.cabe <= 0) return;
          this.levados.add(e.id);
          const primeiro = !this.meus.length;
          const b = this.chega(e, n);
          ctx.audio.oneShot('sino', ctx.player.feet());
          ctx.hud.toast(`${LAR.dona}: "Cuide bem de ${b.nome}! ${primeiro ? 'Leve quatro porções de ração para começar. ' : ''}Ele vai com você até em casa."`, 8);
        });
      } },
    ]);
  }
  /** A lista do balcão da loja de ração. */
  compra(): void {
    const ctx = this.c();
    const { coisas } = this;
    const pagou = (preco: number, texto: string): boolean => {
      if (!ctx.wallet.pay(preco)) return ctx.hud.toast(`${RACAO.dono}: "Tá faltando dinheiro, meu amigo."`, 4), false;
      ctx.audio.oneShot('moeda', ctx.player.feet());
      ctx.hud.toast(texto, 3.5);
      return true;
    };
    ctx.escolha.open(RACAO.nome.toUpperCase(), `${RACAO.dono}: "Bicho bem cuidado é bicho feliz. Vai levar o quê?"`, [
      ...A_VENDA.map((q): Opcao => {
        const ja = !!q.so1 && coisas[q.id] > 0;
        return { nome: `${q.nome} · ${brl(q.preco)}`, detalhe: `${q.detalhe}${coisas[q.id] ? ` Você tem ${coisas[q.id]}.` : ''}`, apagada: ja, botao: 'Comprar', faz: () => {
          if (ja) ctx.hud.toast('Você já tem um. Ainda está inteiro!', 3);
          else if (pagou(q.preco, `${q.nome}: na sacola dos bichos.`)) coisas[q.id] += q.vem;
          this.compra();
        } };
      }),
      { nome: `Coleira · ${brl(PRECO_DA_COLEIRA)}`, detalhe: 'Couro com medalha. Seis cores.', botao: 'Ver as cores', faz: () => ctx.escolha.open('COLEIRAS', 'Escolha a cor.', COLEIRAS.map(([n, cor], i): Opcao => ({ nome: `Coleira ${n}`, cor, detalhe: this.coleiras[i] ? `Você tem ${this.coleiras[i]}` : undefined, botao: 'Comprar', faz: () => {
        if (pagou(PRECO_DA_COLEIRA, `Coleira ${n}: para pôr, escolha "Cuidar" no seu bicho.`)) this.coleiras[i]++;
        this.compra();
      } })), () => this.compra()) },
    ]);
  }

  // ------------------------------------------------------------ salvar

  guarda(): Dados {
    return { meus: this.meus.map((b) => ({ ...b })), coisas: { ...this.coisas }, coleiras: [...this.coleiras], pote: this.pote, passeio: this.passeio ?? 0, rua: JSON.parse(JSON.stringify(this.rua)), levados: [...this.levados].slice(-40), prox: this.prox, dia: this.dia };
  }
  volta(d: Dados): void {
    for (const v of [...this.vivos]) this.tira(v);
    this.guardaBrinquedo();
    this.meus.length = 0;
    for (const q of lista(d.meus).slice(0, 6)) {
      const b = dados(q);
      const tipo: Tipo = b.tipo === 'gato' ? 'gato' : 'cachorro';
      this.meus.push({
        id: inteiro(b.id, this.meus.length + 1, 1), nome: String(b.nome ?? 'Pipoca').slice(0, LETRAS), tipo, filhote: b.filhote === true, pelo: inteiro(b.pelo, 0, 0, PELOS[tipo].length - 1), genio: GENIOS.includes(b.genio as Genio) ? (b.genio as Genio) : 'brincalhao',
        fome: num(b.fome, 60, 0, 100), limpo: num(b.limpo, 80, 0, 100), alegre: num(b.alegre, 75, 0, 100), magro: num(b.magro, 0, 0, 1), dias: inteiro(b.dias, 0, 0), coleira: inteiro(b.coleira, -1, -1, COLEIRAS.length - 1), pulga: b.pulga === true, protegido: inteiro(b.protegido, 0, 0, 30),
      });
    }
    const c = dados(d.coisas);
    for (const k of Object.keys(this.coisas) as Coisa[]) this.coisas[k] = inteiro(c[k], 0, 0, 999);
    this.coleiras = COLEIRAS.map((_, i) => inteiro(lista(d.coleiras)[i], 0, 0, 99));
    this.pote = inteiro(d.pote, 0, 0, POTE);
    this.passeio = inteiro(d.passeio, 0, 0) || null;
    if (!this.meus.some((b) => b.id === this.passeio)) this.passeio = null;
    this.andou = this.passeio ? 30 : 0;
    const r = dados(d.rua);
    for (const q of DE_RUA) {
      const s = dados(r[q.id]);
      this.rua[q.id] = { c: inteiro(s.c, 0, 0, DIAS_PARA_CONFIAR), dia: inteiro(s.dia, -1, -1), comeu: inteiro(s.comeu, -1, -1), foi: s.foi === true };
    }
    this.levados = new Set(lista(d.levados).map(String));
    this.prox = Math.max(inteiro(d.prox, 1, 1), ...this.meus.map((b) => b.id + 1));
    this.dia = inteiro(d.dia, -1, -1);
  }
}
