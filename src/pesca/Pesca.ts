import * as THREE from 'three';
import { dados, inteiro, lista, num, type Dados } from '../core/Salvo';
import { vibra } from '../core/Vibra';
import { brl } from '../economy/Wallet';
import type { Action } from '../interaction/Interaction';
import { SENTADO, type CharacterModel } from '../player/CharacterModel';
import type { CenaDoCorpo } from '../vehicles/embarque';
import type { PoseAnchor } from '../player/Player';
import type { MapServico } from '../ui/BigMap';
import type { PaginaDoCaderno } from '../ui/Caderno';
import type { Opcao } from '../ui/Escolha';
import { TelaDoEsporte } from '../ui/Esporte';
import type { Aviso } from '../ui/Hud';
import type { Garage, Vehicle } from '../vehicles/Vehicle';
import type { CityData } from '../world/city/CityData';
import { conversa, ocupado, paga, sorteia } from '../world/comercio/util';
import type { CtxServico } from '../world/servicos/Planta';
import { CABEM, FALAS, ISCA, ISCAS_POR_POTE, NOME_DA_AGUA, NO_CAIS, PEIXE, PEIXES, TORNEIO, TRECOS, VARAS, type Agua, type Peixe, type PontoDePesca } from './dados';
import { NoCais } from './NoCais';
import { bota3d, peixe3d } from './peixe3d';
import { Vara } from './Vara';

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quilos = (kg: number): string => (kg < 1 ? `${Math.round(kg * 1000)} g` : `${kg.toFixed(1).replace('.', ',')} kg`);
type Fase = 'mira' | 'voa' | 'espera' | 'fisga' | 'briga' | 'pega' | 'fim';
interface Mundo {
  data: CityData;
  garage: Garage;
  camera: THREE.PerspectiveCamera;
}
/** Onde se está pescando agora. */
interface Lugar {
  agua: Agua;
  pos: THREE.Vector3;
  yaw: number;
  nivel: number;
  barco: Vehicle | null;
  longe: number;
}
/** Quanto tempo a boia fica no fundo esperando o puxão (s). */
const FISGADA = 1.5;

/** A pescaria: o arremesso, a espera, a fisgada, a briga, o isopor, os recordes e o campeonato. */
export class Pesca {
  readonly tela: TelaDoEsporte;
  /** 0 = nenhuma (pega emprestada no píer). */
  vara = 0;
  /** O que está no isopor: qual e quanto pesa. */
  isopor: [id: string, kg: number][] = [];
  readonly recordes: Record<string, { kg: number; n: number }> = {};
  private viu = false;
  /** Dia do último campeonato e quantos já ganhou. */
  torneioDia = -1;
  vitorias = 0;
  readonly cais: NoCais;
  readonly noMapa: MapServico[];

  // ---- pescando
  l: Lugar | null = null;
  fase: Fase = 'mira';
  private ancora: PoseAnchor | null = null;
  private cenaDeAntes: PoseAnchor['cena'];
  private eq = new Vara();
  private t = 0;
  private faseT = 0;
  private forca = 0;
  faixa: [number, number] = [0.5, 0.7];
  private bem = false;
  private dist = 0;
  private lado = 0;
  tensao = 0;
  surto = 0;
  private proxSurto = 0;
  private frouxa = 0;
  private total = 1;
  private belisca = 0;
  peixe: { p: Peixe | null; kg: number } | null = null;
  private malha: THREE.Mesh | null = null;
  private pulo = -1;
  private boia = V();
  private mao = V();
  private caida = 0.5;
  private caidaQuer = 0.5;
  private giro = 0;
  private olho = V();
  private alvo = V();
  private corta = true;
  private lente = 0;
  aula = false;
  /** O campeonato em andamento. */
  torneio: { n: number; kg: number } | null = null;

  constructor(
    private c: () => CtxServico,
    private m: Mundo,
    touch: boolean,
  ) {
    const ctx = c();
    this.tela = new TelaDoEsporte(touch);
    ctx.b.scene.add(this.eq.o);
    for (const q of NO_CAIS) this.ponto(q);
    this.cais = new NoCais(c, this);
    this.noMapa = [{ x: 751.3, z: 508.3, nome: 'Pesca: Seu Raimundo', cor: '#2f7fa8', aberto: () => this.cais.ta, hora: () => (this.cais.ta ? 'Está no cais agora' : 'Chega às 4h da manhã e vai embora às 21h') }];
    const antes = m.garage.extra;
    m.garage.extra = (v) => this.noBarco(v) ?? antes?.(v) ?? null;
  }
  get ativo(): boolean {
    return !!this.l;
  }

  // ------------------------------------------------------------ onde dá para pescar

  ponto(q: PontoDePesca): void {
    const ctx = this.c();
    const chao = V(q.x, 0, q.z);
    const y = (q.agua === 'lagoa' ? -8.69 : this.nivel('pier') + 2.45);
    chao.y = y;
    ctx.ix.add({ name: q.nome, pos: V(q.x + Math.sin(q.olha) * 0.2, y + 1, q.z + Math.cos(q.olha) * 0.2), radius: 1.5, actions: () => (ocupado() || this.l || ctx.player.anchor || ctx.player.carregando ? [] : [{ label: 'Pescar', run: () => this.comeca({ agua: q.agua, pos: chao, yaw: q.olha, barco: null }) }]) });
  }
  private noBarco(v: Vehicle): Action | null {
    if (v.kind !== 'barco' || this.l) return null;
    if (!v.driven) return null;
    return { label: 'Pescar daqui', run: () => {
      if (Math.abs(v.speed) > 1.2) return this.c().hud.toast('Pare o barco primeiro.', 3);
      const naLagoa = v.position.x < 1300;
      this.comeca({ agua: naLagoa ? 'lagoa' : 'mar', pos: v.position.clone(), yaw: v.heading, barco: v });
    } };
  }
  private nivel(agua: Agua): number {
    return agua === 'lagoa' ? this.m.data.lagoa!.nivel : Math.min(...this.m.data.waters.map((w) => w.level));
  }
  /** Até onde a boia pode ir sem cair no seco. */
  private alcance(pos: THREE.Vector3, yaw: number, nivel: number): number {
    let d = 3;
    for (; d < 19; d++) if (this.m.data.heightAt(pos.x + Math.sin(yaw) * (d + 1), pos.z + Math.cos(yaw) * (d + 1)) > nivel - 0.35) break;
    return d;
  }

  private comeca(o: Omit<Lugar, 'nivel' | 'longe'>): void {
    const ctx = this.c();
    const { hud, wallet } = ctx;
    const isca = ISCA[o.agua];
    if (!this.vara && o.agua !== 'pier') return hud.toast('Você não tem vara. O Seu Raimundo, no Cais da Lagoa, dá uma de presente e ensina a pescar.', 6);
    if (!this.torneio && !wallet.count(isca.id)) return hud.toast(`Acabou a isca. ${o.agua === 'lagoa' ? 'O Seu Raimundo vende minhoca aqui no cais' : 'O Seu Tião, na ponta do píer, vende camarão'}.`, 5);
    if (this.isopor.length >= CABEM) return hud.toast('O isopor está cheio! Venda os peixes para o Seu Raimundo ou para o Seu Tião.', 5);
    if (ctx.needs && ctx.needs.energia < 6) return hud.toast('Você está sem forças para pescar. Descanse primeiro.', 4);
    const nivel = this.nivel(o.agua);
    const longe = this.alcance(o.pos, o.yaw, nivel);
    if (longe < 6) return hud.toast('Raso demais para este lado. Vire o barco para a água funda.', 4);
    const vai = () => this.abre({ ...o, nivel, longe });
    if (this.viu) return vai();
    ctx.escolha!.open('COMO PESCAR', `1) ARREMESSO: ${this.comoAperta}, segure e solte quando a marca estiver no verde. 2) ESPERA: a boia mexe um pouco, é só beliscada. Não aperte! 3) FISGADA: quando a boia AFUNDAR, aperte na hora. 4) BRIGA: segure para puxar. Se a linha ficar vermelha, solte um pouco, senão arrebenta. Se ficar frouxa demais, ele escapa.`, [{ nome: 'Entendi, vamos pescar!', cor: '#2f7fa8', botao: 'Começar', faz: () => {
      this.viu = this.aula = true;
      vai();
    } }]);
  }
  private get comoAperta(): string {
    return this.tela.touch ? 'toque no botão grande' : 'aperte Espaço';
  }
  private abre(l: Lugar): void {
    const ctx = this.c();
    this.l = l;
    this.corta = true;
    this.t = this.giro = 0;
    this.eq.nivel(this.vara);
    this.eq.o.visible = true;
    const cena = (): CenaDoCorpo | null => (this.l ? { poe: (r, m, k, dt) => this.poe(r, m, k, dt), mira: () => this.l!.pos.clone().add(V(0, 1.1, 0)) } : null);
    if (l.barco) {
      const a = (this.ancora = ctx.player.anchor!);
      this.cenaDeAntes = a.cena;
      a.cena = cena;
    } else {
      this.ancora = { kind: 'sit', pos: l.pos.clone(), yaw: l.yaw, exit: l.pos.clone(), locked: true, cena, onExit: () => (ctx.ix.locked = null) };
      ctx.player.takePose(this.ancora);
    }
    this.tela.abre({ modo: 'treino jogo-pesca', times: null, sair: () => this.para(), botoes: [{ id: 'a', nome: 'Arremessar', teclas: ['Space', 'Enter', 'KeyE'], letra: 'Espaço', grande: true }] });
    this.arma();
  }

  // ------------------------------------------------------------ cada fase

  private arma(): void {
    const { tela, l } = this;
    const ctx = this.c();
    if (this.torneio && this.torneio.n >= TORNEIO.arremessos) return this.fimDoTorneio();
    if (!this.torneio && (!ctx.wallet.count(ISCA[l!.agua].id) || this.isopor.length >= CABEM)) {
      ctx.hud.toast(this.isopor.length >= CABEM ? 'Isopor cheio! Hora de vender.' : `Acabou ${l!.agua === 'lagoa' ? 'a minhoca' : 'o camarão'}.`, 5);
      return this.para();
    }
    this.vai('mira');
    this.forca = 0;
    const a = 0.35 + Math.random() * 0.4;
    this.faixa = [a, a + 0.2];
    this.peixe = null;
    this.tiraMalha();
    this.eq.mostra(true);
    this.caidaQuer = 0.35;
    tela.botao('a', 'Arremessar');
    tela.brilha('a');
    tela.barras([]);
    tela.dica(this.aula ? `Seu cardume está na faixa verde: ${this.comoAperta} e SEGURE. Solte no verde.` : 'Segure e solte no verde.');
    this.placar();
  }
  private placar(): void {
    const ctx = this.c();
    const q = this.torneio;
    this.tela.tempo(q ? `Arremesso ${Math.min(TORNEIO.arremessos, q.n + 1)} de ${TORNEIO.arremessos} · ${quilos(q.kg)}` : `Isca: ${ctx.wallet.count(ISCA[this.l!.agua].id)} · Isopor: ${this.isopor.length} de ${CABEM}`);
  }
  private vai(f: Fase): void {
    this.fase = f;
    this.faseT = 0;
  }
  private som(s: 'bump' | 'bip' | 'estrela' | 'erro' | 'click' | 'drink'): void {
    this.c().audio.oneShot(s, this.l!.pos);
  }

  update(dt: number): void {
    this.cais.update();
    // (peixe que saiu da sacola por outro caminho, como a panela: some o menor do isopor)
    const na = this.c().wallet.count('peixe');
    while (this.isopor.length > na) this.isopor.splice(this.isopor.reduce((a, q, i, l) => (q[1] < l[a][1] ? i : a), 0), 1);
    const { l, tela } = this;
    if (!l) return;
    if (this.c().player.anchor !== this.ancora) return this.fecha();
    if (!dt) return;
    this.t += dt;
    this.faseT += dt;
    tela.update(dt);
    if (l.barco) {
      l.pos.copy(l.barco.position);
      l.yaw = l.barco.heading;
    }
    if (this.fase === 'mira') this.naMira(dt);
    else if (this.fase === 'voa') this.voando();
    else if (this.fase === 'espera') this.naEspera(dt);
    else if (this.fase === 'fisga') this.naFisgada();
    else if (this.fase === 'briga') this.naBriga(dt);
    else if (this.fase === 'pega') this.mostrando();
    else if (this.faseT > 1.6) this.arma();
    if (this.l) this.desenha(dt);
    tela.limpa();
  }

  private naMira(dt: number): void {
    const { tela } = this;
    if (tela.segurando('a')) {
      this.forca += dt / 1.15;
      this.caidaQuer = -0.75;
    } else if (this.forca > 0.05) {
      const k = this.leForca();
      this.bem = k >= this.faixa[0] - 0.015 && k <= this.faixa[1] + 0.015;
      const ctx = this.c();
      if (!this.torneio) ctx.wallet.removeItem(ISCA[this.l!.agua].id);
      this.dist = lerp(5, this.l!.longe, k);
      this.total = this.dist;
      this.lado = 0;
      this.som('click');
      this.caidaQuer = 1.25;
      tela.regua(null);
      tela.brilha(null);
      tela.grita(this.bem ? 'Na mosca!' : 'Foi!');
      return this.vai('voa');
    } else this.forca = 0;
    tela.regua({ nome: 'Força', f: this.leForca(), faixas: [this.faixa] });
  }
  private leForca(): number {
    const q = this.forca % 2;
    return q < 1 ? q : 2 - q;
  }
  private naAgua(d = this.dist, lado = this.lado): THREE.Vector3 {
    const l = this.l!;
    const a = l.yaw + lado;
    return V(l.pos.x + Math.sin(a) * d, l.nivel + 0.02 + Math.sin(this.t * 1.7) * 0.02, l.pos.z + Math.cos(a) * d);
  }
  private voando(): void {
    if (this.faseT < 0.85) return;
    this.vai('espera');
    this.eq.anel(this.naAgua(), 1);
    this.som('drink');
    this.caidaQuer = 0.95;
    // quem vai morder, e quando
    const demora = this.torneio ? 0.6 : 1;
    this.proxSurto = (this.bem ? 2 + Math.random() * 3 : 3.5 + Math.random() * 5) * demora;
    this.belisca = 1.2 + Math.random();
    this.peixe = this.sorteia();
    this.tela.botao('a', 'Puxar');
    this.tela.dica(this.aula ? 'Agora é esperar. Se a boia só tremer, NÃO aperte. Quando ela AFUNDAR, aperte na hora!' : 'Espere a boia afundar...');
    this.placar();
  }
  private sorteia(): { p: Peixe | null; kg: number } {
    const { agua, barco } = this.l!;
    const h = this.c().clock.hour;
    if (!this.aula && !this.torneio && Math.random() < 0.06) return { p: null, kg: 1 };
    const daqui = PEIXES.filter((p) => p.onde === agua);
    const raro = daqui.find((p) => p.horas && h >= p.horas[0] && h < p.horas[1]);
    const p = raro && !this.aula && Math.random() < (this.bem ? 0.34 : 0.2) ? raro : sorteia(daqui.filter((q) => !q.horas));
    // (acertar a faixa e sair de barco trazem peixe maior)
    const k = Math.random() ** (this.aula ? 3 : (this.bem ? 1.15 : 1.9) * (barco ? 0.85 : 1));
    return { p, kg: Math.round(lerp(p.kg[0], p.kg[1], k) * 10) / 10 };
  }
  private naEspera(dt: number): void {
    const { tela, eq } = this;
    if (tela.apertou('a')) {
      this.som('erro');
      return this.perdeu('Cedo demais! Ele só estava beliscando.');
    }
    if ((this.belisca -= dt) <= 0 && this.faseT < this.proxSurto - 0.7) {
      this.belisca = 0.9 + Math.random() * 1.6;
      eq.anel(this.boia, 0.4);
      this.som('click');
      vibra(0.15, 30);
    }
    if (this.faseT < this.proxSurto) return;
    this.vai('fisga');
    eq.anel(this.boia, 1.2);
    this.som('bump');
    vibra(0.8, 250);
    tela.grita('FISGOU! Puxe!', '#ffd24a');
    tela.brilha('a');
  }
  private naFisgada(): void {
    const { tela } = this;
    if (tela.apertou('a')) {
      const { p } = this.peixe!;
      tela.brilha(null);
      if (!p) return this.pegou();
      this.vai('briga');
      this.tensao = 0.45;
      this.surto = this.frouxa = 0;
      this.proxSurto = 1.6;
      this.total = this.dist;
      this.som('bip');
      tela.dica(this.aula ? 'SEGURE para puxar. Quando a marca chegar perto do vermelho, SOLTE. Depois segure de novo!' : 'Segure para puxar, solte quando ele correr.');
      return;
    }
    if (this.faseT > FISGADA * (this.aula ? 2 : 1)) this.perdeu('Demorou! Levou a isca e foi embora.');
  }
  private naBriga(dt: number): void {
    const { tela } = this;
    const { p, kg } = this.peixe!;
    const tam = clamp((kg - p!.kg[0]) / (p!.kg[1] - p!.kg[0]), 0, 1);
    // (ele vai cansando: no fim quase não corre)
    const folego = Math.max(0.4, 1 - this.faseT / (22 + p!.forca * 22));
    const f = clamp(p!.forca * (0.85 + tam * 0.3), 0, 1) * (this.aula ? 0.5 : 1) * folego;
    const linha = VARAS[Math.max(1, this.vara)].linha * (1 + (this.c().corpo?.musculo ?? 0) / 500);
    const puxa = tela.segurando('a');
    // de vez em quando ele dispara
    if (this.surto > 0) this.surto -= dt;
    else if ((this.proxSurto -= dt) <= 0) {
      this.surto = 0.7 + f * 1.1;
      this.proxSurto = 1.8 + Math.random() * 2.2 - f * 0.6;
      this.som('bump');
      vibra(0.5, 180);
      if (this.pulo < 0 && Math.random() < 0.55) this.pulo = 0;
      tela.grita(puxa ? 'Ele correu! Solta!' : 'Ele correu!', '#ffb04a');
    }
    const corre = this.surto > 0;
    const sobe = puxa ? (0.42 + f * 0.5 + (corre ? 0.95 : 0)) / linha : corre ? 0.1 : -0.85;
    this.tensao = clamp(this.tensao + sobe * dt, 0, 1);
    const anda = puxa ? -(corre ? 0.5 : 3.1 - f * 1.5) * (0.75 + 0.25 * linha) : corre ? 0.7 + f * 1.5 : 0.1 + f * 0.35;
    this.dist = clamp(this.dist + anda * dt, 0, Math.max(this.l!.longe, this.total) + 1);
    this.lado = clamp(this.lado + Math.sin(this.t * 1.3) * dt * (corre ? 0.5 : 0.16), -0.42, 0.42);
    this.frouxa = this.tensao < 0.05 ? this.frouxa + dt : 0;
    tela.regua({ nome: 'Linha', f: this.tensao, faixas: [[0.1, 0.8], [0.8, 1]] });
    tela.barras([{ nome: 'Falta puxar', f: clamp(this.dist / this.total, 0, 1), cor: '#4aa8e0' }]);
    if (this.tensao > 0.82) vibra(0.2, 40);
    tela.brilha(this.tensao < 0.45 && !corre ? 'a' : null);
    if (this.tensao >= 1) {
      this.som('erro');
      return this.perdeu('A linha ARREBENTOU! Solte quando ele correr.');
    }
    if (this.frouxa > 2.4) return this.perdeu('Linha frouxa demais: ele se soltou.');
    if (this.dist <= 1.6) this.pegou();
  }

  private perdeu(t: string): void {
    const { tela } = this;
    tela.regua(null);
    tela.barras([]);
    tela.brilha(null);
    tela.grita('Escapou!', '#ff8a5a');
    tela.dica(t);
    this.caidaQuer = 0.5;
    this.fimDoArremesso();
    this.vai('fim');
  }
  private fimDoArremesso(): void {
    const n = this.c().needs;
    n?.add('energia', -0.8);
    n?.add('diversao', 1.5);
    if (this.torneio) this.torneio.n++;
  }
  private pegou(): void {
    const { tela, eq } = this;
    const ctx = this.c();
    const { p, kg } = this.peixe!;
    eq.anel(this.boia, 1.6);
    tela.regua(null);
    tela.barras([]);
    tela.brilha(null);
    this.vai('pega');
    eq.mostra(false);
    this.tiraMalha();
    this.malha = p ? peixe3d(p.forma) : bota3d();
    const comp = p ? Math.min(1.75, p.forma.comp * Math.cbrt(kg)) : 0.34;
    this.malha.scale.setScalar(comp);
    eq.o.add(this.malha);
    vibra(0.6, 300);
    if (!p) {
      this.som('bump');
      tela.grita('Ué...');
      tela.dica(sorteia(TRECOS));
      ctx.needs?.add('diversao', 3);
    } else {
      const r = (this.recordes[p.id] ??= { kg: 0, n: 0 });
      const novo = kg > r.kg;
      const primeiro = !r.n;
      r.n++;
      if (novo) r.kg = kg;
      if (this.torneio) this.torneio.kg = Math.round((this.torneio.kg + kg) * 10) / 10;
      this.isopor.push([p.id, kg]);
      ctx.wallet.addItem('peixe');
      this.som('estrela');
      tela.grita(`${p.nome}: ${quilos(kg)}!`, p.horas ? '#ffd24a' : undefined);
      tela.dica(`${p.fala}${primeiro ? ' Novo no caderninho!' : novo ? ' RECORDE SEU!' : ''}`);
      ctx.needs?.add('diversao', p.horas ? 20 : 5);
      this.aula = false;
      this.cais.refaz();
    }
    this.fimDoArremesso();
    this.placar();
  }
  private mostrando(): void {
    this.tela.botao('a', 'Continuar');
    if (this.faseT > 5.5 || (this.faseT > 1 && this.tela.apertou('a'))) this.arma();
  }

  // ------------------------------------------------------------ desenho

  private desenha(dt: number): void {
    const { eq, l, fase } = this;
    this.caida += (this.caidaQuer - this.caida) * Math.min(1, dt * (fase === 'voa' ? 12 : 5));
    const costas = fase === 'pega' && !l!.barco ? 1 : 0;
    this.giro += (costas - this.giro) * Math.min(1, dt * 7);
    eq.update(dt);
    const ponta = eq.ponta();
    const alvo = this.naAgua();
    let folga = 0.25;
    if (fase === 'mira') {
      this.boia.copy(ponta).y -= 0.55;
      folga = 0;
    } else if (fase === 'voa') {
      const k = clamp(this.faseT / 0.85, 0, 1);
      this.boia.lerpVectors(ponta, alvo, k).y += Math.sin(Math.PI * k) * 2.2;
      folga = 0;
    } else if (fase === 'fim') {
      this.boia.lerp(ponta.clone().add(V(0, -0.55, 0)), Math.min(1, dt * 4));
    } else {
      this.boia.copy(alvo);
      folga = fase === 'briga' ? 0.5 * (1 - this.tensao) : 0.35;
      this.boia.y += fase === 'fisga' ? -0.3 + Math.sin(this.t * 24) * 0.04 : fase === 'briga' ? -0.16  : -(this.faseT < 0.25 && fase === 'espera' ? 0.12 : 0) + Math.sin(this.t * 2.3) * 0.025 + (this.belisca > 0.75 && fase === 'espera' && this.faseT > 0.6 && Math.random() < 0.25 ? -0.05 : 0);
      if (fase === 'briga' && Math.random() < dt * (this.surto > 0 ? 9 : 2.5)) eq.anel(alvo, this.surto > 0 ? 1.1 : 0.5);
    }
    eq.boia.position.copy(this.boia);
    // (longe, a boia cresce um pouco: no celular ela precisa aparecer)
    eq.boia.scale.setScalar(fase === 'mira' || fase === 'fim' ? 0.8 : 1 + clamp(this.dist / 9, 0, 1.6));
    eq.deita(fase === 'briga' ? 0.9 : 0, l!.yaw);
    eq.estica(this.boia, folga);
    // o salto fora da água no meio da briga
    if (this.pulo >= 0 && fase === 'briga') {
      const { p, kg } = this.peixe!;
      if (!this.malha) {
        this.malha = peixe3d(p!.forma);
        this.malha.scale.setScalar(Math.min(1.75, p!.forma.comp * Math.cbrt(kg)));
        eq.o.add(this.malha);
      }
      this.pulo += dt / 0.95;
      const k = this.pulo;
      const alto = 0.35 + this.malha.scale.x * 0.75;
      this.malha.position.copy(alvo).add(V(Math.cos(l!.yaw) * (k - 0.5) * 1.3, Math.sin(Math.PI * k) * alto - 0.2, -Math.sin(l!.yaw) * (k - 0.5) * 1.3));
      this.malha.rotation.set(Math.sin(this.t * 14) * 0.25, l!.yaw, (0.5 - k) * 2);
      if (k >= 1) {
        this.pulo = -1;
        eq.anel(alvo, 1.5);
        this.tiraMalha();
      }
    } else if (fase !== 'pega' && fase !== 'briga') this.pulo = -1;
  }
  private tiraMalha(): void {
    this.malha?.removeFromParent();
    this.malha?.geometry.dispose();
    (this.malha?.material as THREE.MeshStandardMaterial | undefined)?.map?.dispose();
    this.malha = null;
  }

  private poe(root: THREE.Object3D, modelo: THREE.Object3D, m: CharacterModel, dt: number): void {
    const l = this.l!;
    const { fase } = this;
    let yaw = l.yaw + this.giro * (Math.PI - 0.35);
    const veiculo = l.barco && this.ancora?.veiculo;
    if (veiculo) {
      const { corpo, assento, apoio } = veiculo;
      const p = root.position.copy(assento);
      p.y -= SENTADO;
      p.applyQuaternion(corpo.quaternion).add(corpo.position);
      modelo.quaternion.copy(corpo.quaternion);
      yaw = l.yaw;
      m.pose('monta', dt, () => m.monta(apoio()));
    } else {
      root.position.copy(l.pos);
      modelo.rotation.set(0, yaw, 0);
      m.pose('pesca', dt, () => {
        m.idle(this.t);
        m.legL.rotation.z = -0.1;
        m.legR.rotation.z = 0.1;
        // na briga o corpo joga o peso para trás
        if (fase === 'briga') {
          m.spine.rotation.x = -0.1 - this.tensao * 0.14;
          m.legR.rotation.x = -0.2;
          m.kneeR.rotation.x = 0.25;
        }
      });
    }
    m.aperta = [1, 1];
    if (fase === 'pega' && this.malha) {
      const comp = this.malha.scale.x;
      const k = smoothstep(this.faseT, 0, 0.35);
      const g = Math.min(0.3, comp * 0.3);
      const y = lerp(0.9, 1.14, k) + Math.sin(this.t * 2.2) * 0.008;
      const z = 0.42;
      const treme = Math.sin(this.t * 17) * 0.05 * Math.max(0, 1 - this.faseT / 2.4);
      m.pega([g, y - 0.04, z], [-g, y - 0.04, z]);
      modelo.updateMatrixWorld(true);
      this.malha.position.set(0, y + comp * 0.03, z + 0.03);
      modelo.localToWorld(this.malha.position);
      this.malha.rotation.set(0, yaw, treme, 'YXZ');
      return;
    }
    // as duas mãos no cabo
    const treme = fase === 'briga' ? Math.sin(this.t * 31) * 0.008 * this.tensao : 0;
    const atras = clamp(-this.caida, 0, 1);
    const puxa = fase === 'briga' ? this.tensao * 0.12 : 0;
    const d: [number, number, number] = [-0.13, 1.08 + atras * 0.35 + treme + puxa * 0.5, 0.36 - atras * 0.28 - puxa];
    const cai = fase === 'briga' ? lerp(0.95, 0.45, this.tensao) : this.caida;
    const e: [number, number, number] = [d[0] + 0.04, d[1] - Math.cos(cai) * 0.24, d[2] - Math.sin(cai) * 0.24];
    m.pega(e, d);
    modelo.updateMatrixWorld(true);
    this.mao.copy(m.palma('direita'));
    this.eq.poe(this.mao, yaw, cai, fase === 'briga' ? 0.35 + this.tensao * 1.5 : fase === 'voa' ? 0.5 * (1 - clamp(this.faseT * 2, 0, 1)) - 0.1 : 0.14, fase === 'briga' ? -this.lado * 0.5 : 0);
  }

  /** A câmera da pescaria. Devolve se acabou de largar (a de sempre volta na hora). */
  camera(c: THREE.PerspectiveCamera, dt: number): boolean {
    const { l } = this;
    if (!l) {
      if (!this.lente) return false;
      c.fov = this.lente;
      this.lente = 0;
      c.updateProjectionMatrix();
      return true;
    }
    this.lente ||= c.fov;
    const pe = c.aspect < 1;
    const f = V(Math.sin(l.yaw), 0, Math.cos(l.yaw));
    const d = V(f.z, 0, -f.x);
    const chao = l.barco ? l.pos.clone().setY(l.nivel + 0.1) : l.pos;
    const olho = chao.clone();
    const alvo = chao.clone();
    if (this.fase === 'pega' && this.faseT > 0) {
      const comp = Math.max(0.7, this.malha?.scale.x ?? 0.7);
      const s = l.barco ? 1 : -1;
      olho.addScaledVector(f, s * (1.25 + comp * (pe ? 1.5 : 0.85))).addScaledVector(d, -0.5).add(V(0, 1.5, 0));
      alvo.add(V(0, 1.16, 0));
    } else {
      const longe = l.barco ? 1.5 + l.barco.spec.half[2] * 0.9 : 1;
      const perto = this.fase === 'briga' ? 0.86 : 1;
      olho.addScaledVector(f, -2.7 * longe * perto).addScaledVector(d, -1.15 * perto).add(V(Math.sin(this.t * 0.3) * 0.06, 2.25 * (longe > 1 ? 1.25 : 1), 0));
      alvo.addScaledVector(f, clamp(this.fase === 'mira' ? 5 : this.dist * 0.55, 2.5, 7)).add(V(0, 0.55, 0));
      alvo.y = lerp(alvo.y, l.nivel + 0.9, 0.4);
    }
    const k = this.corta ? 1 : Math.min(1, dt * (this.fase === 'pega' ? 6 : 3.5));
    this.corta = false;
    this.olho.lerp(olho, k);
    this.alvo.lerp(alvo, k);
    c.position.copy(this.olho);
    c.lookAt(this.alvo);
    c.fov = pe ? 72 : 52;
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    return false;
  }

  // ------------------------------------------------------------ parar

  para(): void {
    if (this.torneio && this.l) {
      const ctx = this.c();
      ctx.hud.toast('Você saiu no meio do campeonato. Valeu o que já pescou.', 4);
      return this.fimDoTorneio();
    }
    this.fecha();
  }
  private fecha(): void {
    const { l } = this;
    const ctx = this.c();
    this.tela.fecha();
    this.l = null;
    this.tiraMalha();
    this.eq.o.visible = false;
    ctx.player.look.aperta = null;
    const a = this.ancora;
    this.ancora = null;
    if (!l || !a) return;
    if (l.barco) a.cena = this.cenaDeAntes;
    else if (ctx.player.anchor === a) ctx.player.standUp();
    this.torneio = null;
  }

  // ------------------------------------------------------------ vender, comprar e conversar

  get valor(): number {
    return this.isopor.reduce((s, [id, kg]) => s + Math.round((PEIXE[id].preco * kg) / 10) * 10, 0);
  }
  private vende(quem: string): void {
    const ctx = this.c();
    const [n, v] = [this.isopor.length, this.valor];
    ctx.wallet.removeItem('peixe', Math.min(n, ctx.wallet.count('peixe')));
    this.isopor = [];
    ctx.wallet.earn(v);
    ctx.audio.oneShot('moeda', ctx.player.feet());
    ctx.hud.toast(`${quem}: "${n === 1 ? 'Um peixe' : `${n} peixes`}, ${brl(v)}. Fechado!"`, 5);
  }
  private compra(quem: string, preco: number, faz: () => void, fala: string): () => void {
    return () => {
      const ctx = this.c();
      if (!paga(ctx, quem, preco)) return;
      faz();
      ctx.audio.oneShot('moeda', ctx.player.feet());
      ctx.hud.toast(`${quem}: "${fala}"`, 5);
    };
  }
  private balcao(quem: string, isca: (typeof ISCA)[Agua]): Opcao[] {
    const { wallet } = this.c();
    const n = this.isopor.length;
    return [
      ...(n ? [{ nome: n === 1 ? 'Vender o peixe' : `Vender os ${n} peixes`, detalhe: `${brl(this.valor)} por tudo. Ou leve para cozinhar em casa.`, cor: '#2f9a55', botao: 'Vender', faz: () => this.vende(quem) }] : []),
      { nome: `Pote de ${isca.nome} (${ISCAS_POR_POTE})`, detalhe: `${brl(isca.preco)}. Você tem ${wallet.count(isca.id)}.`, cor: '#b5623a', botao: 'Comprar', faz: this.compra(quem, isca.preco, () => wallet.addItem(isca.id, ISCAS_POR_POTE), isca.id === 'minhoca' ? 'Fresquinha, ainda tá dançando!' : 'Camarão que até eu comia!') },
    ];
  }
  private papo: Record<string, () => void> = {};
  private conversar(quem: string, falas: string[]): Opcao {
    return { nome: 'Conversar', cor: '#8a8f94', botao: 'Falar', faz: () => (this.papo[quem] ??= conversa(this.c(), quem, falas))() };
  }

  raimundo(): void {
    const ctx = this.c();
    const quem = 'Seu Raimundo';
    if (!this.vara) {
      return ctx.escolha!.open('SEU RAIMUNDO', `${quem}: "Nunca pescou? Pois hoje tu aprende! Essa lagoa tem quatro peixes, o píer da praia tem outros quatro, e de barco, lá no mar, mais quatro. Três são raros e só vêm em certa hora. Toma: essa vara de bambu é tua, e esse pote de minhoca também."`, [{ nome: 'Aprender a pescar', detalhe: 'Ganha a vara e 10 minhocas', cor: '#2f7fa8', botao: 'Bora!', faz: () => {
        this.vara = 1;
        ctx.wallet.addItem('minhoca', ISCAS_POR_POTE);
        const q = NO_CAIS[0];
        this.comeca({ agua: 'lagoa', pos: V(q.x, -8.69, q.z), yaw: q.olha, barco: null });
      } }]);
    }
    const hoje = this.domingo;
    const melhor = Math.max(1, this.vara);
    ctx.escolha!.open('SEU RAIMUNDO', `${quem}: "${hoje === 'agora' ? 'Hoje tem campeonato! Bora ver quem é pescador de verdade.' : hoje === 'feito' ? 'Que manhã, hein? Domingo que vem tem outro.' : sorteia(['E aí, pescador! Mordeu?', 'A água hoje tá boa.', 'Senta aí, que peixe gosta de companhia calada.'])}"`, [
      ...(hoje === 'agora' ? [{ nome: 'Entrar no campeonato', detalhe: `Inscrição ${brl(TORNEIO.inscricao)}. ${TORNEIO.arremessos} arremessos: vence quem somar mais quilos. 1º lugar: ${brl(TORNEIO.premios[0])} e o troféu!`, cor: '#e0a02a', botao: 'Entrar', faz: () => this.entraNoTorneio() }] : []),
      ...this.balcao(quem, ISCA.lagoa),
      ...VARAS.slice(melhor + 1).map((q, i) => ({ nome: q.nome, detalhe: `${q.detalhe} ${brl(q.preco)}.`, cor: q.cor, botao: 'Comprar', faz: this.compra(quem, q.preco, () => (this.vara = melhor + 1 + i), 'Cuida dela, que ela cuida de tu.') })),
      { nome: 'Como se pesca mesmo?', detalhe: 'Ver a explicação de novo na próxima vez', cor: '#2f7fa8', botao: 'Explica', faz: () => {
        this.viu = false;
        ctx.hud.toast(`${quem}: "Vai na ponta do cais que eu te explico tudo de novo."`, 4);
      } },
      this.conversar(quem, FALAS.raimundo),
    ]);
  }
  tiao(): void {
    const ctx = this.c();
    ctx.escolha!.open('SEU TIÃO', `Seu Tião: "${this.vara ? 'Já trouxe a vara? Então é só jogar.' : 'Não tem vara? Usa uma das minhas, aí no guarda-corpo. Mas a isca é por tua conta!'}"`, [
      ...this.balcao('Seu Tião', ISCA.pier),
      this.conversar('Seu Tião', FALAS.tiao),
    ]);
  }

  // ------------------------------------------------------------ o campeonato

  /** Domingo: 'agora' (inscrições abertas), 'feito' (já competiu) ou nada. */
  get domingo(): 'agora' | 'feito' | null {
    const { clock } = this.c();
    if (clock.weekday) return null;
    if (this.torneioDia === clock.day) return 'feito';
    return clock.hour >= TORNEIO.abre && clock.hour < TORNEIO.fecha ? 'agora' : null;
  }
  private entraNoTorneio(): void {
    const ctx = this.c();
    if (this.isopor.length > CABEM - TORNEIO.arremessos) return ctx.hud.toast('Seu Raimundo: "Com o isopor cheio desse jeito? Vende uns peixes primeiro."', 5);
    if (!paga(ctx, 'Seu Raimundo', TORNEIO.inscricao)) return;
    this.torneioDia = ctx.clock.day;
    this.viu = true;
    this.torneio = { n: 0, kg: 0 };
    const q = NO_CAIS[0];
    this.comeca({ agua: 'lagoa', pos: V(q.x, -8.69, q.z), yaw: q.olha, barco: null });
    this.tela.grita('Valendo!');
  }
  private fimDoTorneio(): void {
    const ctx = this.c();
    const meu = this.torneio!.kg;
    this.torneio = null;
    this.fecha();
    const l = [{ nome: 'Você', kg: meu }, ...TORNEIO.rivais.map((r) => ({ nome: r.nome, kg: Math.round(lerp(r.kg[0], r.kg[1], Math.random()) * 10) / 10 }))].sort((a, b) => b.kg - a.kg || (a.nome === 'Você' ? -1 : 1));
    const lugar = l.findIndex((q) => q.nome === 'Você');
    const premio = meu > 0 ? TORNEIO.premios[lugar] ?? 0 : 0;
    if (premio) ctx.wallet.earn(premio);
    if (!lugar) {
      this.vitorias++;
      ctx.trofeus?.ganha('pesca');
    }
    ctx.needs?.add('diversao', lugar ? 12 : 35);
    ctx.audio.oneShot(lugar ? 'bip' : 'estrela', ctx.player.feet());
    const fala = ['CAMPEÃO! O troféu do peixe dourado é teu. Bota na prateleira de casa!', 'Segundo lugar! Faltou um peixinho de nada.', 'Terceiro! Já dá para contar vantagem.', 'Foi bonito. Domingo que vem tu vem com fome de vitória.', 'Peixe tem dia. O importante é que ninguém caiu na água.'][lugar];
    ctx.escolha!.open(lugar ? 'FIM DO CAMPEONATO' : 'CAMPEÃO DA LAGOA!', `Seu Raimundo: "${fala}"${premio ? ` Prêmio: ${brl(premio)}.` : ''}`, l.map((q, i) => ({ nome: `${i + 1}º ${q.nome}`, detalhe: quilos(q.kg), cor: ['#e0ab2c', '#b9bfc4', '#b5743a'][i] ?? '#5a6066', apagada: q.nome !== 'Você', botao: 'Ok', faz: () => undefined })));
    this.cais.refaz();
  }
  avisos(): Aviso[] {
    return this.vara && this.domingo === 'agora' ? [{ texto: `Campeonato de pesca no cais, até ${TORNEIO.fecha}h`, grave: false }] : [];
  }

  /** As folhas do caderninho. */
  pagina(): PaginaDoCaderno {
    const pegos = PEIXES.filter((p) => this.recordes[p.id]).length;
    return {
      nome: 'Pesca', recado: this.vara ? `${pegos} de ${PEIXES.length} peixes. ${VARAS[this.vara].nome}.${this.vitorias ? ` Campeonatos ganhos: ${this.vitorias}.` : ''}` : 'O Seu Raimundo, no Cais da Lagoa, ensina a pescar e dá a primeira vara.',
      linhas: [
        ...(this.vara ? [] : [{ titulo: 'Aprender a pescar', detalhe: 'Com o Seu Raimundo, no Cais da Lagoa, das 4h às 21h.', botao: 'Me leva lá', faz: () => this.marca?.({ x: 751.3, z: 508.3 }, 'O Seu Raimundo está no mapa, na ponta do cais.') }]),
        ...PEIXES.map((p) => {
          const r = this.recordes[p.id];
          return r ? { titulo: p.nome, feito: true, detalhe: `Maior: ${quilos(r.kg)} · ${r.n === 1 ? 'pegou 1' : `pegou ${r.n}`} ${NOME_DA_AGUA[p.onde]}.` } : { titulo: '???', detalhe: `${p.pista}${p.horas ? ` Das ${p.horas[0]}h às ${p.horas[1]}h.` : ''}` };
        }),
      ],
    };
  }
  marca: ((p: { x: number; z: number }, texto: string) => void) | null = null;

  guarda(): Dados {
    return { vara: this.vara, viu: this.viu, isopor: this.isopor, recordes: this.recordes, torneio: this.torneioDia, vitorias: this.vitorias };
  }
  volta(d: Dados): void {
    if (this.l) this.fecha();
    this.torneio = null;
    this.vara = inteiro(d.vara, 0, 0, VARAS.length - 1);
    this.viu = d.viu === true;
    this.isopor = lista(d.isopor).map(lista).filter((q) => typeof q[0] === 'string' && q[0] in PEIXE).slice(0, CABEM).map((q) => [q[0] as string, num(q[1], 1, 0.1, 99)]);
    for (const k in this.recordes) delete this.recordes[k];
    const r = dados(d.recordes);
    for (const p of PEIXES) {
      const q = dados(r[p.id]);
      if (q.n) this.recordes[p.id] = { kg: num(q.kg, 1, 0.1, 99), n: inteiro(q.n, 1, 1, 1e6) };
    }
    this.torneioDia = inteiro(d.torneio, -1, -1, 1e6);
    this.vitorias = inteiro(d.vitorias, 0, 0, 1e6);
    this.cais.refaz();
  }
}
