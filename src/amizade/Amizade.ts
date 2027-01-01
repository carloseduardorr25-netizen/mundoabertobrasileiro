import * as THREE from 'three';
import type { Celular, Contato, Escolhas, Ligacao, Mensagem } from '../celular/Celular';
import { dados as objetoDe, inteiro, lista, num, type Dados } from '../core/Salvo';
import { brl } from '../economy/Wallet';
import { itemName } from '../economy/Items';
import { lookDe } from '../escola/elenco';
import { quemE, type Chao } from '../escola/historia/Cena';
import { AMORES, BOLO, COR_DO_AMOR, ENCONTROS, NOME, daRua, type Amor } from '../escola/historia/namoro';
import type { Palco } from '../historia/Palco';
import type { Interactable } from '../interaction/Interaction';
import { CharacterModel } from '../player/CharacterModel';
import type { Anotacao } from '../ui/Caderno';
import type { Opcao } from '../ui/Escolha';
import type { Aviso } from '../ui/Hud';
import type { Vehicle } from '../vehicles/Vehicle';
import { ocupa, ocupado, sorteia } from '../world/comercio/util';
import type { CtxServico } from '../world/servicos/Planta';
import { AMIGO, AMIGOS, FASES, LUGAR, NAO_DA, fase, type IdAmigo, type Lugar } from './amigos';
import type { Rua } from './jadeRenata';
import { enfeita } from './coisas';
import { CUSTO, DO_CASAL, encontroFora, roupaDeSair, type LugarDoCasal } from './namoroFora';

interface Laco {
  /** Amizade, de 0 a 100. */
  v: number;
  /** Já se falaram alguma vez. */
  conhece: boolean;
  /** Dias da última conversa, do último presente, da última saída e do último favor. */
  falou: number;
  deu: number;
  saiu: number;
  favor: number;
  /** Presentes que já se sabe se a pessoa gosta. */
  sabe: string[];
  /** Quanto você deve e desde que dia. */
  deve: number;
  desde: number;
}
const novo = (v = 20): Laco => ({ v, conhece: false, falou: -9, deu: -9, saiu: -9, favor: -9, sabe: [], deve: 0, desde: 0 });

type Quem = IdAmigo | Amor;
const eAmor = (id: Quem): id is Amor => (AMORES as string[]).includes(id);
interface Encontro {
  id: Quem;
  lugar: Lugar;
  dia: number;
  hora: number;
  /** Já mandou o lembrete. */
  avisou: boolean;
}
/** Quanto a pessoa espera, em horas. */
const ESPERA = 1.4;
const PRAZO = 5;

export interface MundoDaAmizade {
  ctx: CtxServico;
  celular: Celular;
  palco: Palco;
  /** O chão do encontro (o bairro em volta já montado, se `prepara`). */
  chao: (l: Lugar, id: string, prepara: boolean) => Chao;
  marca: (p: { x: number; z: number }, texto: string) => void;
  livre: () => boolean;
  /** Moto sua (para o passeio), ou nada. */
  moto: () => Vehicle | null;
  /** Veículos seus que o Cadim pode buscar. */
  traz: () => Opcao[];
  volta: (p: THREE.Vector3) => void;
  roubouBodega: () => boolean;
}

/** Amizades e encontros marcados: conversa, presente, favor, empréstimo, saída e furo. */
export class Amizade {
  lacos = Object.fromEntries(AMIGOS.map((id) => [id, novo(id === 'socorro' || id === 'ze' ? 28 : 20)])) as Record<IdAmigo, Laco>;
  encontros: Encontro[] = [];
  private dia = -1;
  private convidou = -1;
  private roubou = false;
  private gente: { e: Encontro; m: CharacterModel; chao: Chao; pos: THREE.Vector3 } | null = null;
  private item: Interactable;
  private t = 0;
  private cena = false;

  constructor(readonly m: MundoDaAmizade) {
    this.item = m.ctx.ix.add({ name: 'Encontro', pos: new THREE.Vector3(0, -99, 0), radius: 2.4, passagem: -0.4, actions: () => {
      const q = this.gente;
      if (!q || !m.livre() || m.ctx.player.anchor || m.ctx.crime?.nivel) return [];
      return [{ label: `${eAmor(q.e.id) ? 'Encontrar' : 'Falar com'} ${this.nome(q.e.id)}`, run: () => this.comeca(q.e, q.chao) }];
    } });
    // gente do morro: quem apanha de você esfria, e quem é amigo dá uma força na missão
    const b = m.ctx.crime?.bonde;
    if (b) {
      b.aoApanhar = (nome) => {
        const id = AMIGOS.find((q) => AMIGO[q].nome === nome);
        if (id) this.perde(id, 15, 'não gostou nada disso');
      };
      b.aoComecar = () => {
        const l = this.lacos.cadim;
        const a = m.ctx.crime!.arsenal;
        if (!l.conhece || l.v < 55) return;
        a.vida.enche();
        if (a.atual && a.tem.has(a.atual)) a.ganha(a.atual, 30);
        setTimeout(() => m.ctx.hud.toast('Cadim ligou pro pessoal: vida cheia e munição a mais para esta missão. "Amigo é pra isso!"', 6), 4500);
      };
    }
  }

  // ------------------------------------------------------------ o que os outros consultam

  nome(id: Quem): string {
    return eAmor(id) ? NOME[id] : AMIGO[id].nome;
  }
  vale(id: IdAmigo, n: number): void {
    const l = this.lacos[id];
    const antes = fase(l.v);
    l.v = Math.max(0, Math.min(100, l.v + n));
    const agora = fase(l.v);
    if (n > 0 && antes !== agora) {
      this.m.ctx.audio.oneShot('estrela', this.m.ctx.player.position);
      this.m.ctx.hud.toast(`${AMIGO[id].nome} agora é ${agora.toLowerCase()}.${l.v >= 55 && l.v - n < 55 ? ` Vantagem nova: ${AMIGO[id].favor}.` : ''}`, 7);
    }
  }
  perde(id: IdAmigo, n: number, porque: string): void {
    this.vale(id, -n);
    this.m.ctx.hud.toast(`${AMIGO[id].nome} ${porque}. A amizade esfriou.`, 5);
  }
  amigo(id: IdAmigo, minimo = 55): boolean {
    return this.lacos[id].v >= minimo;
  }
  /** O preço com o desconto de amigo. */
  preco(id: IdAmigo, c: number): number {
    if (!this.amigo(id)) return c;
    return Math.max(1, Math.round(c * (id === 'catraca' ? 0.85 : 0.9)));
  }
  conhece(id: IdAmigo): boolean {
    if (id === 'socorro' || id === 'ze') return true;
    const e = this.m.ctx.escola;
    if (id === 'tonhao') return !!e?.matriculado && (e.historia.tem('tonhao-amigo') || e.encrenca.respeito.valentoes >= 40);
    const b = this.m.ctx.crime?.bonde;
    return this.lacos[id].conhece || (id === 'cadim' ? !!b?.ouviu : !!b?.entrou);
  }
  private podeSair(id: Amor): boolean {
    return !!this.m.ctx.escola?.historia.podeLigar(id);
  }

  // ------------------------------------------------------------ conversar de perto

  /** Conta a conversa do dia. */
  falou(id: IdAmigo): void {
    const l = this.lacos[id];
    const { day } = this.m.ctx.clock;
    l.conhece = true;
    if (l.falou === day) return;
    l.falou = day;
    this.vale(id, 3);
  }
  /** O que se faz com um amigo, cara a cara. `papo`: a conversa que ele já tinha. */
  menu(id: IdAmigo, papo: () => void): void {
    const { ctx } = this.m;
    const l = this.lacos[id];
    const f = AMIGO[id];
    const { day } = ctx.clock;
    const conversa = () => {
      papo();
      this.falou(id);
    };
    if (!this.conhece(id)) return conversa();
    const ops: Opcao[] = [{ nome: 'Jogar conversa fora', detalhe: l.falou === day ? 'Vocês já conversaram hoje' : 'Um dedo de prosa aproxima', cor: f.cor, botao: 'Conversar', faz: conversa }];
    if (l.deu !== day) ops.push({ nome: 'Dar um presente', detalhe: `Dica: ${f.dica}`, cor: '#e0a030', botao: 'Escolher', faz: () => this.presente(id) });
    if (this.marcado(id)) ops.push({ nome: 'Vocês já marcaram', detalhe: this.quando(this.marcado(id)!), cor: '#7a8088', apagada: true, botao: 'Certo', faz: () => undefined });
    else if (l.saiu !== day) ops.push({ nome: 'Chamar para sair hoje', detalhe: 'Escolher o lugar e a hora', cor: '#2f7fb0', botao: 'Chamar', faz: () => ctx.escolha.open(f.nome.toUpperCase(), 'Aonde vocês vão?', f.saidas.map((s) => this.opcaoDeSair(id, s.lugar, (t) => ctx.hud.toast(`${f.nome}: "${t}"`, 6)))) });
    ops.push(...this.favores(id, (t) => ctx.hud.toast(t, 6)));
    ops.push(...this.dinheiro(id, (t) => ctx.hud.toast(t, 6)));
    ctx.escolha.open(f.nome.toUpperCase(), `${fase(l.v)} · ${'♥'.repeat(Math.round(l.v / 20))}${'♡'.repeat(5 - Math.round(l.v / 20))}${l.v < 55 ? `  Amigo de verdade ${f.favor}.` : ''}`, ops);
  }
  private presente(id: IdAmigo): void {
    const { ctx } = this.m;
    const l = this.lacos[id];
    const f = AMIGO[id];
    const tem = [...ctx.wallet.items].filter(([k, n]) => n > 0 && !NAO_DA.includes(k)).map(([k]) => k);
    if (!tem.length) return ctx.hud.toast(`Sua sacola não tem nada para dar. ${f.nome} ${f.dica}.`, 5);
    ctx.escolha.open('DAR UM PRESENTE', `Um por dia. ${f.nome} ${f.dica}.`, tem.map((k) => {
      const quanto = f.adora.includes(k) ? 10 : f.gosta.includes(k) ? 6 : -2;
      return { nome: itemName(k), detalhe: l.sabe.includes(k) ? (quanto > 9 ? 'Adora!' : quanto > 0 ? 'Gosta' : 'Não liga para isso') : 'Será que gosta?', cor: '#e0a030', botao: 'Dar', faz: () => {
        if (!ctx.wallet.removeItem(k)) return;
        l.deu = ctx.clock.day;
        if (!l.sabe.includes(k)) l.sabe.push(k);
        ctx.audio.oneShot('moeda', ctx.player.position);
        ctx.hud.toast(`${f.nome}: "${quanto > 9 ? f.obrigado : quanto > 0 ? 'Opa, valeu! Bem que eu tava querendo.' : 'Ah... obrigado, viu? Mas eu nem uso isso.'}"`, 6);
        this.vale(id, quanto);
      } };
    }));
  }
  private favores(id: IdAmigo, diz: (t: string) => void): Opcao[] {
    const { ctx } = this.m;
    const l = this.lacos[id];
    const { day } = ctx.clock;
    if (l.v < 55) return [];
    const livre = l.favor < day;
    const op = (nome: string, detalhe: string, faz: () => void, pode = true): Opcao[] => [{ nome, detalhe: !livre ? 'Hoje já ajudou. Peça outro dia' : detalhe, cor: '#2b8a3e', apagada: !livre || !pode, botao: 'Pedir', faz: () => (livre && pode ? faz() : undefined) }];
    const fez = () => (l.favor = day);
    if (id === 'socorro') return op('"Tem um pratinho sobrando?"', 'Comida de verdade, uma vez por dia', () => {
      fez();
      ctx.needs?.add('fome', 55);
      ctx.needs?.add('sede', 15);
      diz('Dona Socorro: "Senta aí e come, que saco vazio não para em pé!" Você comeu arroz, feijão e galinha.');
    });
    if (id === 'tonhao') return op('"Tem um bico no ferro-velho?"', 'Duas horas carregando sucata: R$ 15,00', () => {
      fez();
      ctx.hud.fade('Carregando sucata com o Tonhão...', () => {
        ctx.clock.advance(120);
        ctx.wallet.earn(1500);
        ctx.needs?.add('energia', -14);
        ctx.needs?.add('higiene', -12);
        diz('Tonhão: "Tu aguenta, hein? Toma aqui: quinze contos."');
      });
    });
    if (id === 'cadim') {
      const v = this.m.traz();
      return op('"Traz meu veículo pra cá?"', v.length ? 'Ele busca e deixa na rua mais perto' : 'Você ainda não tem veículo para buscar', () => ctx.escolha.open('CADIM', '"Qual deles? Eu vou num pé e volto no outro."', v.map((o) => ({ ...o, faz: () => (fez(), o.faz()) }))), v.length > 0);
    }
    if (id === 'corisco') {
      const c = ctx.crime!;
      return op('"A polícia tá na minha cola!"', c.nivel ? 'Tira uma estrela' : 'Só quando a polícia estiver atrás de você', () => {
        l.favor = day + 1;
        if (c.nivel <= 1) c.acalma();
        else c.nivel--;
        diz('Corisco: "Soltei uns rojões do outro lado da cidade. Aproveita e some."');
      }, c.nivel > 0);
    }
    return [];
  }
  private dinheiro(id: IdAmigo, diz: (t: string) => void): Opcao[] {
    const { ctx } = this.m;
    const l = this.lacos[id];
    const f = AMIGO[id];
    if (l.deve) return [{ nome: `Pagar os ${brl(l.deve)} que você deve`, detalhe: `Combinado até ${ctx.clock.dateOf(l.desde + PRAZO)}`, cor: '#c0392b', botao: 'Pagar', faz: () => {
      if (!ctx.wallet.pay(l.deve)) return diz(`Você só tem ${brl(ctx.wallet.cents)}.`);
      l.deve = 0;
      diz(`${f.nome}: "Conta certa, amizade longa!"`);
      this.vale(id, 4);
    } }];
    if (l.v < 40) return [];
    return [{ nome: `Pedir ${brl(f.empresta)} emprestado`, detalhe: `Sem juros, para pagar em ${PRAZO} dias`, cor: '#8a6a3a', botao: 'Pedir', faz: () => {
      l.deve = f.empresta;
      l.desde = ctx.clock.day;
      ctx.wallet.earn(f.empresta);
      diz(`${f.nome}: "Toma aí. Mas ó: em ${PRAZO} dias eu quero de volta, visse?"`);
    } }];
  }

  // ------------------------------------------------------------ marcar

  marcado(id: Quem): Encontro | undefined {
    return this.encontros.find((e) => e.id === id);
  }
  quando(e: Encontro): string {
    const h = Math.floor(e.hora);
    const m = Math.round((e.hora - h) * 60);
    return `${e.dia === this.m.ctx.clock.day ? 'Hoje' : 'Amanhã'} às ${h}h${m ? m : ''}, ${LUGAR[e.lugar].nome}, ${LUGAR[e.lugar].onde}`;
  }
  /** A próxima hora boa para este lugar, ou nada (ficou tarde). */
  private horaDe(l: Lugar): number | null {
    const h = this.m.ctx.clock.hour;
    const boa = LUGAR[l].hora;
    if (h < boa - 0.5) return boa;
    const depois = Math.ceil(h + 0.6);
    return depois <= 20 ? depois : null;
  }
  /** Combina. Devolve o que a pessoa responde. */
  marca(id: Quem, l: Lugar): string {
    const { ctx, marca } = this.m;
    const hora = this.horaDe(l);
    if (hora === null) return 'Agora tá tarde. Me chama amanhã mais cedo!';
    if (this.marcado(id)) return 'Mas a gente já marcou!';
    const e: Encontro = { id, lugar: l, dia: ctx.clock.day, hora, avisou: false };
    const outro = this.encontros.find((q) => q.dia === e.dia && Math.abs(q.hora - hora) < ESPERA);
    this.encontros.push(e);
    const p = this.m.chao(l, id, false).meio;
    marca(p, `${this.nome(id)}: ${this.quando(e)}. Está no mapa e no caderninho.`);
    if (outro) setTimeout(() => ctx.hud.toast(`Cuidado: você marcou com ${this.nome(outro.id)} quase na mesma hora! Alguém vai ficar esperando.`, 8), 4200);
    const h = `${Math.floor(hora)}h${hora % 1 ? '30' : ''}`;
    return eAmor(id) ? sorteia([`Às ${h}, então. Não me deixa esperando!`, `Combinado! ${h}. Vou me arrumar.`]) : sorteia([`Fechado! ${h} eu tô lá.`, `Demorou! Te espero às ${h}.`]);
  }
  opcaoDeSair(id: Quem, l: Lugar, diz: (t: string) => void): Opcao {
    const h = this.horaDe(l);
    const falta = l === 'moto' && !this.m.moto() ? 'Precisa ter uma moto (loja de motos ou presente)' : h === null ? 'Hoje já ficou tarde' : '';
    const custo = l === 'jantar' ? (eAmor(id) ? CUSTO.jantar : 900) : eAmor(id) ? CUSTO[l as LugarDoCasal] : 0;
    return { nome: LUGAR[l].nome, detalhe: falta || `Às ${Math.floor(h!)}h${h! % 1 ? '30' : ''}, ${LUGAR[l].onde}${custo ? `. Custa ${brl(custo)}` : ''}`, cor: eAmor(id) ? COR_DO_AMOR[id] : AMIGO[id].cor, apagada: !!falta, botao: 'Marcar', faz: () => (falta ? undefined : diz(this.marca(id, l))) };
  }

  // ------------------------------------------------------------ pelo celular

  contatos(): Contato[] {
    const h = this.m.ctx.clock.hour;
    const { clock } = this.m.ctx;
    const dorme = h < 6.5 || h >= 22.5;
    const l: Contato[] = AMIGOS.filter((id) => this.conhece(id)).map((id) => ({
      id, nome: AMIGO[id].nome,
      naoAtende: () => (dorme ? 'Ninguém atende. A essa hora todo mundo dorme.' : id === 'tonhao' && clock.weekday > 0 && clock.weekday < 6 && h >= 7.9 && h < 12 ? 'Caixa postal. Tonhão está na aula.' : ''),
      liga: () => this.ligaPara(id),
    }));
    for (const id of AMORES) if (this.podeSair(id)) l.push({
      id, nome: NOME[id], naoAtende: () => (daRua(id) ? (dorme ? `Chamou, chamou... ${NOME[id]} deve estar dormindo.` : id === 'jade' && this.m.ctx.escola?.historia.rua?.viajando ? 'Fora de área. Jade está na estrada!' : '') : dorme ? `O pai atendeu: "Isso são horas?!" Melhor ligar para ${NOME[id]} de dia.` : clock.weekday > 0 && clock.weekday < 6 && h >= 7.9 && h < 12 ? `Caixa postal. ${NOME[id]} está na aula.` : ''),
      liga: () => this.ligaPara(id),
    });
    return l;
  }
  private lugares(id: Quem): Lugar[] {
    const q = eAmor(id) ? this.m.ctx.escola?.historia.rua?.daVez(id) : null;
    return eAmor(id) ? [...(q ? [q.lugar as Lugar] : []), ...DO_CASAL.filter((l) => l !== q?.lugar)] : AMIGO[id].saidas.map((s) => s.lugar);
  }
  private ligaPara(id: Quem): Ligacao {
    const { ctx } = this.m;
    const { day } = ctx.clock;
    // (a opção de tela vira uma opção do telefone: mesma regra, outra cara)
    const de = (o: Opcao[], volta: () => string): Escolhas[] => o.map((q) => ({ nome: q.nome.replace(/"/g, ''), faz: () => {
      if (q.apagada) return `Não dá: ${(q.detalhe ?? '').toLowerCase()}.`;
      q.faz();
      return volta();
    } }));
    let disse = '';
    const diz = (t: string) => void (disse = t.replace(/^[^:"]{3,16}: "?/, '').replace(/"(?=\s|$)/g, ''));
    const ops: Escolhas[] = [];
    if (eAmor(id)) {
      const hist = ctx.escola!.historia;
      const namora = hist.lacos[id].estado === 'namoro';
      ops.push({ nome: namora ? 'Saudade de ti' : 'Só liguei pra conversar', faz: () => {
        if (hist.lacos[id].junto === day) return daRua(id) ? 'De novo? Tá bom, eu gosto. Mas eu tenho que trabalhar!' : 'De novo? Tá bom, eu gosto. Mas minha mãe quer o telefone!';
        hist.lacos[id].junto = day;
        hist.vale(id, 3);
        return namora ? sorteia(['Eu também. Desliga tu primeiro. Não, tu!', daRua(id) ? 'Para, que tá todo mundo me olhando rir!' : 'Para, que eu tô perto do meu pai!']) : sorteia(['Que bom que tu ligou! Tava um tédio aqui.', 'Me conta: como foi teu dia?']);
      } });
      if (this.marcado(id)) ops.push({ nome: 'Desmarcar o encontro', faz: () => (this.desmarca(id), hist.vale(id, -4), 'Poxa... Tá bom. Obrigada por avisar.') });
      else if (hist.lacos[id].saiu !== day) ops.push({ nome: 'Bora sair hoje?', faz: () => ({ falas: ['Bora! Aonde?'], opcoes: de(this.lugares(id).map((l) => this.opcaoDeSair(id, l, diz)), () => disse) }) });
      return { falas: [namora ? sorteia([`Oi, amor! Eu sabia que era tu.`, daRua(id) ? 'Alô? Oi! Peraí, deixa eu sair do barulho.' : 'Alô? Oi! Peraí, deixa eu ir pro quarto.']) : `Alô? Ah, oi! Aqui é ${NOME[id]}.`], opcoes: ops };
    }
    const l = this.lacos[id];
    ops.push({ nome: 'Só liguei pra conversar', faz: () => {
      const ja = l.falou === day;
      this.falou(id);
      return ja ? 'Já conversamos hoje, criatura! Guarda teu crédito.' : sorteia(['Pois é, a vida é isso. Gostei que tu ligou!', 'Rapaz, tu não sabe da maior... Depois eu te conto pessoalmente.', 'Tá tudo em paz por aqui. E contigo?']);
    } });
    if (this.marcado(id)) ops.push({ nome: 'Desmarcar', faz: () => (this.desmarca(id), this.vale(id, -3), 'Tranquilo. Fica pra outra.') });
    else if (l.saiu !== day) ops.push({ nome: 'Bora sair hoje?', faz: () => ({ falas: ['Bora! Aonde?'], opcoes: de(this.lugares(id).map((q) => this.opcaoDeSair(id, q, diz)), () => disse) }) });
    if (id === 'cadim' && l.v >= 55) {
      const v = this.m.traz();
      if (l.favor < day && v.length) ops.push({ nome: 'Traz meu veículo pra cá?', faz: () => ({ falas: ['Qual deles? Eu vou num pé e volto no outro.'], opcoes: v.map((o) => ({ nome: o.nome, faz: () => {
        l.favor = day;
        o.faz();
        return 'Tô indo buscar. Me espera aí!';
      } })) }) });
    }
    if (id === 'corisco') ops.push(...de(this.favores(id, diz), () => disse));
    return { falas: [sorteia(AMIGO[id].alo)], opcoes: ops };
  }
  private desmarca(id: Quem): void {
    this.encontros = this.encontros.filter((e) => e.id !== id);
  }
  /** Os jeitos de responder uma mensagem com convite. */
  respostas(m: Mensagem): Escolhas[] {
    const [oque, id, l, dia] = (m.pede ?? '').split('|');
    if (oque !== 'sair' || Number(dia) !== this.m.ctx.clock.day || this.horaDe(l as Lugar) === null || this.marcado(id as Quem)) return [];
    return [
      { nome: 'Bora! Tô dentro.', faz: () => this.marca(id as Quem, l as Lugar) },
      { nome: 'Hoje não dá, desculpa.', faz: () => 'Sem problema. Fica pra próxima!' },
    ];
  }
  /** Uma vez por dia, alguém pode chamar para sair. */
  private convida(): void {
    const { ctx, celular } = this.m;
    const { clock } = ctx;
    if (this.convidou >= clock.day || !celular.ligado || clock.hour < 10.5 || clock.hour > 15) return;
    this.convidou = clock.day;
    const fim = clock.weekday === 0 || clock.weekday > 4;
    if (Math.random() > (fim ? 0.95 : 0.6)) return;
    const l: Quem[] = [...AMIGOS.filter((id) => this.conhece(id) && this.lacos[id].v >= 25 && clock.day - this.lacos[id].saiu > 2 && (id !== 'ze' || clock.weekday === 0)), ...AMORES.filter((id) => this.podeSair(id) && !(id === 'jade' && ctx.escola!.historia.rua?.viajando) && clock.day - ctx.escola!.historia.lacos[id].saiu > 1)].filter((id) => !this.marcado(id));
    if (l.length) this.chama(sorteia(l));
  }
  chama(id: Quem): void {
    const { ctx, celular } = this.m;
    const pede = (l: Lugar) => `sair|${id}|${l}|${ctx.clock.day}`;
    if (!eAmor(id)) {
      const s = sorteia(AMIGO[id].saidas);
      return void celular.recebe(id, AMIGO[id].nome, `${s.chama} (${LUGAR[s.lugar].nome}, ${Math.floor(this.horaDe(s.lugar) ?? 17)}h)`, pede(s.lugar));
    }
    const lug = sorteia(DO_CASAL.filter((q) => (q !== 'moto' || this.m.moto()) && this.horaDe(q) !== null));
    if (!lug) return;
    const texto: Record<LugarDoCasal, string> = {
      praia: 'Tá um calor! Bora ver o mar hoje?', lagoa: 'Quero ver os patos da lagoa. Vem comigo?', jantar: 'Hoje eu queria sair pra jantar. Bora?', moto: 'Me leva pra dar uma volta de moto na serra?',
    };
    celular.recebe(id, NOME[id], `${texto[lug as LugarDoCasal]} (${LUGAR[lug].nome}, ${Math.floor(this.horaDe(lug)!)}h)`, pede(lug));
  }

  // ------------------------------------------------------------ o encontro

  private comeca(e: Encontro, chao: Chao): void {
    const { ctx, palco } = this.m;
    const { hud, wallet, clock } = ctx;
    if (this.cena || ocupado()) return;
    const daVez = eAmor(e.id) ? ctx.escola!.historia.rua?.daVez(e.id) : null;
    const historia = daVez?.lugar === e.lugar ? daVez : null;
    const custo = e.lugar === 'jantar' ? (eAmor(e.id) ? CUSTO.jantar : 900) : eAmor(e.id) ? CUSTO[e.lugar as LugarDoCasal] : 0;
    if (custo && !wallet.pay(custo)) return hud.toast(`Você precisa de ${brl(custo)} para ${e.lugar === 'jantar' ? 'pagar o jantar' : 'as águas de coco'}.`, 5);
    const devolve = () => custo && wallet.earn(custo);
    ctx.crime?.arsenal.guardaNaCintura();
    this.cena = true;
    this.tiraGente();
    const volta = ctx.player.position.clone();
    const acaba = (minutos: number) => {
      this.cena = false;
      this.desmarca(e.id);
      clock.advance(minutos);
      ctx.needs?.add('diversao', 25);
      if (e.lugar === 'jantar') ctx.needs?.add('fome', 60);
      this.outros(e);
    };
    const larga = () => {
      this.cena = false;
      devolve();
    };
    if (eAmor(e.id)) {
      const { id } = e;
      const hist = ctx.escola!.historia;
      const l = e.lugar as LugarDoCasal;
      // duas namoradas no mesmo lugar e na mesma hora
      const outra = this.encontros.find((q) => q !== e && eAmor(q.id) && q.lugar === e.lugar && q.dia === e.dia && Math.abs(q.hora - e.hora) < ESPERA && hist.lacos[q.id].estado === 'namoro');
      if (outra && hist.lacos[id].estado === 'namoro') {
        this.encontros = this.encontros.filter((q) => q !== e && q !== outra);
        this.cena = false;
        devolve();
        return hist.flagraFora([id, outra.id as Amor], chao);
      }
      const r = historia ? { ...historia.roteiro, monta: (c: Parameters<NonNullable<typeof historia.roteiro.monta>>[0]) => enfeita(e.lugar, (o, u, y, w, ry) => c.coisa(o, u, y, w, ry)) } : encontroFora(id, l, hist.lacos[id].estado === 'namoro', enfeita);
      const faz = (c: Chao, depois: () => void) => hist.encontraFora(id, r, c, () => (historia && hist.rua!.saiu(id as Rua), acaba(l === 'moto' ? 80 : 55), depois()), () => (larga(), depois()));
      if (l !== 'moto') return faz(chao, () => undefined);
      const moto = this.m.moto();
      if (!moto) return larga(), hud.toast('Cadê a moto? Ela precisa estar por perto.', 5);
      const [pos, rumo] = [moto.position.clone(), moto.heading];
      ocupa();
      hud.fade('Vocês sobem a serra de moto...', () => {
        const c = this.m.chao('mirante', id, true);
        const [s, k] = [Math.sin(c.ry), Math.cos(c.ry)];
        moto.place(new THREE.Vector3(c.meio.x + k * 1.75 - s * 0.9, c.meio.y + 0.45, c.meio.z - s * 1.75 - k * 0.9), c.ry + 1.1);
        clock.advance(20);
        faz(c, () => {
          ocupa();
          hud.fade('Na volta, com o vento no rosto...', () => {
            this.m.volta(volta);
            moto.place(pos, rumo);
          });
        });
      }, 900);
      return;
    }
    const { id } = e;
    const s = AMIGO[id].saidas.find((q) => q.lugar === e.lugar)!;
    const senta = e.lugar === 'jantar';
    const abriu = palco.abre<Amizade>({
      titulo: `${AMIGO[id].nome} · ${LUGAR[e.lugar].nome}`, linhas: s.linhas,
      gente: senta ? [{ id: 'eu', u: -0.78, w: 0, base: 'banco', olha: 90, chao: 0.47 }, { id, u: 0.78, w: 0, base: 'banco', olha: -90, chao: 0.47 }] : [{ id: 'eu', u: -0.62, w: 0 }, { id, u: 0.62, w: 0, ...(id === 'tonhao' ? { roupa: { shirt: '#2f3640', stripe: '#d8d8d0', shorts: '#4a5568', estampa: 'regata' as const } } : {}) }],
      monta: (c) => enfeita(e.lugar, (o, u, y, w, ry) => c.coisa(o, u, y, w, ry)),
    }, chao, this, () => {
      const l = this.lacos[id];
      l.saiu = l.falou = clock.day;
      l.conhece = true;
      acaba(50);
      this.vale(id, 8);
    }, larga);
    if (!abriu) larga();
  }
  /** Quem mais esperava na mesma hora ficou a ver navios. */
  private outros(e: Encontro): void {
    for (const q of [...this.encontros]) if (q.dia < this.m.ctx.clock.day || (q.dia === this.m.ctx.clock.day && this.m.ctx.clock.hour > q.hora + ESPERA)) this.furou(q, e.id);
  }
  private furou(e: Encontro, com?: Quem): void {
    const { ctx, celular } = this.m;
    this.encontros = this.encontros.filter((q) => q !== e);
    if (eAmor(e.id)) {
      const h = ctx.escola!.historia;
      h.vale(e.id, -15);
      if (com && eAmor(com) && h.lacos[e.id].estado === 'namoro') h.lacos[e.id].susp = Math.min(100, h.lacos[e.id].susp + 30);
      const t = com && eAmor(com) ? 'Fiquei esperando feito boba. E me disseram que te viram acompanhado...' : daRua(e.id) ? BOLO[e.id] : 'Esperei, esperei... e nada. Da próxima vez, avisa.';
      if (!celular.recebe(e.id, NOME[e.id], t)) ctx.hud.toast(`${NOME[e.id]} ficou esperando e foi embora triste.`, 6);
      return;
    }
    this.vale(e.id, -12);
    if (!celular.recebe(e.id, AMIGO[e.id].nome, sorteia(['Cadê tu, criatura? Fiquei plantado aqui!', 'Tu me deu um bolo do tamanho de um caminhão. Tô chateado.']).replace(/ado/g, e.id === 'socorro' ? 'ada' : 'ado'))) ctx.hud.toast(`${AMIGO[e.id].nome} ficou esperando. A amizade esfriou.`, 6);
  }

  // ------------------------------------------------------------ cada quadro

  private poeGente(e: Encontro): void {
    const chao = this.m.chao(e.lugar, e.id, false);
    const g = quemE(e.id)!;
    const look = lookDe(g);
    if (eAmor(e.id)) {
      const q = this.m.ctx.escola?.historia.rua?.daVez(e.id);
      const dela = q?.lugar === e.lugar ? q.roteiro.gente.find((p) => p.id === e.id)?.roupa : null;
      look.outfit = { ...look.outfit, ...(dela ?? roupaDeSair(e.id)) };
    }
    else if (e.id === 'tonhao') look.outfit = { ...look.outfit, shirt: '#2f3640', stripe: '#d8d8d0', shorts: '#4a5568', estampa: 'regata' };
    const m = new CharacterModel(look);
    const [s, c] = [Math.sin(chao.ry), Math.cos(chao.ry)];
    const u = e.lugar === 'jantar' ? 1.5 : 0.55;
    const pos = new THREE.Vector3(chao.meio.x + c * u, chao.meio.y, chao.meio.z - s * u);
    m.group.position.copy(pos);
    m.group.rotation.y = chao.ry;
    chao.raiz.add(m.group);
    this.gente = { e, m, chao, pos };
    this.item.name = this.nome(e.id);
    this.item.pos.copy(pos).setY(pos.y + 1.2);
  }
  private tiraGente(): void {
    if (!this.gente) return;
    this.gente.m.group.removeFromParent();
    this.gente.m.descarta();
    this.gente = null;
    this.item.pos.set(0, -99, 0);
  }

  /** `dt` 0 com o jogo parado em um painel. */
  update(dt: number): void {
    const { ctx } = this.m;
    const { clock } = ctx;
    if (this.cena || !dt) return;
    this.t += dt;
    if (this.gente) {
      const { m, pos, e } = this.gente;
      m.idle(this.t);
      // olha para quem chega
      const p = ctx.player.position;
      const d = Math.hypot(p.x - pos.x, p.z - pos.z);
      if (d < 7) m.group.rotation.y += Math.atan2(Math.sin(Math.atan2(p.x - pos.x, p.z - pos.z) - m.group.rotation.y), Math.cos(Math.atan2(p.x - pos.x, p.z - pos.z) - m.group.rotation.y)) * Math.min(1, dt * 4);
      if (d > 95 || !this.encontros.includes(e)) this.tiraGente();
    }
    if (Math.floor(this.t * 2) === Math.floor((this.t - dt) * 2)) return;
    this.viraODia();
    const h = clock.hour;
    for (const e of [...this.encontros]) {
      if (e.dia < clock.day || (e.dia === clock.day && h > e.hora + ESPERA)) {
        this.furou(e);
        continue;
      }
      if (!e.avisou && e.dia === clock.day && h > e.hora - 1) {
        e.avisou = true;
        ctx.hud.toast(`Lembrete: ${this.nome(e.id)} te espera às ${Math.floor(e.hora)}h${e.hora % 1 ? '30' : ''}. ${LUGAR[e.lugar].nome}.`, 6);
      }
      if (!this.gente && e.dia === clock.day && h >= e.hora - 0.35) {
        const p = this.m.chao(e.lugar, e.id, false).meio;
        const eu = ctx.player.position;
        if (Math.hypot(p.x - eu.x, p.z - eu.z) < 75) this.poeGente(e);
      }
    }
    const roubou = this.m.roubouBodega();
    if (roubou && !this.roubou) {
      this.perde('ze', 40, 'não acredita que você assaltou a bodega');
      this.m.celular.recebe('ze', 'Seu Zé', 'Logo tu? Eu te dava fiado, rapaz. Isso doeu mais que o dinheiro.');
    }
    this.roubou = roubou;
    if (this.m.livre()) this.convida();
  }
  private viraODia(): void {
    const { clock } = this.m.ctx;
    if (this.dia === clock.day) return;
    const n = this.dia < 0 ? 0 : clock.day - this.dia;
    this.dia = clock.day;
    if (n <= 0) return;
    for (const id of AMIGOS) {
      const l = this.lacos[id];
      if (!l.conhece) continue;
      // sumiu mais de três dias: esfria devagar, sem apagar quem você é
      if (clock.day - l.falou > 3) l.v = Math.max(Math.min(l.v, 20), l.v - 2 * Math.min(n, clock.day - l.falou - 3));
      if (l.deve && clock.day - l.desde > PRAZO) {
        l.v = Math.max(0, l.v - 4 * n);
        this.m.celular.recebe(id, AMIGO[id].nome, `Ó, aqueles ${brl(l.deve)} que tu me deve... Já passou do dia, viu?`);
      }
    }
  }

  // ------------------------------------------------------------ caderninho e tela

  avisos(): Aviso[] {
    const { clock } = this.m.ctx;
    return this.encontros.filter((e) => e.dia === clock.day && clock.hour > e.hora - 3).map((e) => ({ texto: `${this.nome(e.id)}: ${LUGAR[e.lugar].nome}, ${Math.floor(e.hora)}h${e.hora % 1 ? '30' : ''}`, grave: clock.hour > e.hora }));
  }
  linhas(): Anotacao[] {
    const l: Anotacao[] = this.encontros.map((e) => ({ titulo: `Encontro com ${this.nome(e.id)}`, detalhe: `${this.quando(e)}.`, grave: true, botao: 'Me leva lá', faz: () => this.m.marca(this.m.chao(e.lugar, e.id, false).meio, `${LUGAR[e.lugar].nome} está no mapa.`) }));
    for (const id of AMIGOS) {
      const f = AMIGO[id];
      if (!this.conhece(id)) {
        l.push({ titulo: f.nome, trancado: true, detalhe: id === 'tonhao' ? 'Vocês ainda não são amigos. Ele estuda no Liceu.' : 'Vocês ainda não se conhecem.' });
        continue;
      }
      const q = this.lacos[id];
      const prox = [...FASES].reverse().find(([n]) => n > q.v);
      l.push({ titulo: `${f.nome} · ${fase(q.v)} ${'♥'.repeat(Math.round(q.v / 20))}`, grave: q.deve > 0, detalhe: `Fica ${f.onde}. ${q.v >= 55 ? `Amigo: ${f.favor}.` : `Quem é amigo ${f.favor}.`}${q.deve ? ` Você deve ${brl(q.deve)}.` : ''}${prox && q.v < 55 ? ` Dica: ${f.dica}.` : ''}` });
    }
    l.push(...(this.m.ctx.escola?.historia.rua?.linhas() ?? []));
    return l;
  }

  guarda(): Dados {
    return { lacos: structuredClone(this.lacos), encontros: this.encontros.map((e) => ({ ...e })), dia: this.dia, convidou: this.convidou, roubou: this.roubou };
  }
  volta(d: Dados): void {
    this.tiraGente();
    this.cena = false;
    const l = objetoDe(d.lacos);
    for (const id of AMIGOS) {
      const q = objetoDe(l[id]);
      const z = novo(id === 'socorro' || id === 'ze' ? 28 : 20);
      const dia = (v: unknown) => inteiro(v, -9, -9);
      this.lacos[id] = { v: num(q.v, z.v, 0, 100), conhece: q.conhece === true, falou: dia(q.falou), deu: dia(q.deu), saiu: dia(q.saiu), favor: dia(q.favor), sabe: lista(q.sabe).filter((k): k is string => typeof k === 'string').slice(0, 80), deve: inteiro(q.deve, 0, 0, 1e6), desde: inteiro(q.desde, 0, 0) };
    }
    const sabe = (id: unknown): id is Quem => [...AMIGOS, ...AMORES].includes(id as never);
    this.encontros = lista(d.encontros).slice(0, 9).map(objetoDe).filter((e) => sabe(e.id) && typeof e.lugar === 'string' && e.lugar in LUGAR && (eAmor(e.id) ? (DO_CASAL as string[]).includes(e.lugar) || ENCONTROS[e.id].some((q) => daRua(e.id as Amor) && q.lugar === e.lugar) : this.lugares(e.id).includes(e.lugar as Lugar))).map((e) => ({ id: e.id as Quem, lugar: e.lugar as Lugar, dia: inteiro(e.dia, 0, 0), hora: num(e.hora, 17, 6, 22), avisou: e.avisou === true }));
    this.dia = inteiro(d.dia, -1, -1);
    this.convidou = inteiro(d.convidou, -1, -1);
    this.roubou = d.roubou === true;
  }
}
