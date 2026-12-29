import * as THREE from 'three';
import { brl } from '../../economy/Wallet';
import type { Dados } from '../../core/Salvo';
import { CharacterModel, SENTADO } from '../../player/CharacterModel';
import type { Vehicle } from '../../vehicles/Vehicle';
import { freguesLook } from '../../world/comercio/gente';
import { conversa, ocupado, sorteia } from '../../world/comercio/util';
import { metros } from '../../world/servicos/Bicos';
import { ILHA } from '../../world/servicos/dados';
import { relogio } from '../../ui/Entregas';
import type { Passo } from '../Licao';
import { GENTE, OFICIOS } from './dados';
import type { Dia, EmpregoOficios, Local, Tarefa } from './Oficios';

const PAPO = ['Pode ir pela sombra, viu?', 'Bota um forrozinho aí, motorista!', 'Esse calor tá de rachar.', 'Tu é daqui mesmo do bairro?', 'O jogo ontem, hein? Que sufoco!', 'Meu menino passou no vestibular!', 'Esse carro é cheiroso, visse?'];
const DESTINOS = ['hospital', 'terminal', 'supermercado', 'igreja', 'hotel', 'shopping', 'restaurante', 'escola', 'praca', 'loterica', 'farmacia', 'shows', 'roupas', 'ubs', 'pizzaria', 'bar', 'padaria', 'salao', 'evangelica'];
/** Bandeirada e preço por km (centavos). */
const BANDEIRADA = 280;
const POR_KM = 420;
/** Metros por segundo de uma corrida tranquila, para calcular o prazo. */
const RITMO = 8.5;

type Tipo = 'calmo' | 'pressa' | 'enjoo' | 'mala' | 'turista';
const TIPOS: Record<Tipo, { nivel: number; peso: number; aviso: string; diz: string; gorjeta: number }> = {
  calmo: { nivel: 1, peso: 5, aviso: 'Tranquilo', diz: 'Sem pressa, viu?', gorjeta: 1 },
  enjoo: { nivel: 1, peso: 2, aviso: 'Enjoa fácil: vá macio', diz: 'Vai devagarinho, que eu enjoo em carro.', gorjeta: 1.5 },
  pressa: { nivel: 2, peso: 3, aviso: 'Com pressa: paga bem', diz: 'Pisa, motorista, que eu tô com pressa!', gorjeta: 2.2 },
  mala: { nivel: 2, peso: 2, aviso: 'Com bagagem', diz: 'Essa mala vai no porta-malas, tá?', gorjeta: 1.4 },
  turista: { nivel: 3, peso: 2, aviso: 'Turista: gorjeta boa', diz: 'É a minha primeira vez no Ceará! Que lugar lindo!', gorjeta: 2.8 },
};

interface Corrida {
  nome: string;
  jeito: string;
  tipo: Tipo;
  de: THREE.Vector3;
  para: THREE.Vector3;
  destino: string;
  /** Até o passageiro e a viagem dele (m, pelas ruas). */
  busca: number;
  viagem: number;
  preco: number;
}

/** O ponto de táxi perto de casa: quem cuida do rádio, a placa e o Santino da cooperativa. */
export class PontoDeTaxi {
  /** Onde o Santino para e onde fica quem despacha. */
  readonly vaga: { pos: THREE.Vector3; rumo: number };
  readonly pos = new THREE.Vector3();
  private gente: CharacterModel | null = null;
  private olha = 0;
  private t = 0;
  dia: DiaDeTaxi | null = null;

  constructor(private e: EmpregoOficios) {
    const { ctx, m } = e;
    const v = m.garage.list.find((q) => q.id === 'santino');
    if (v) v.tranca = () => (this.dia ? null : [{ label: 'É o táxi da cooperativa', run: () => ctx.hud.toast('Só dirige quem está no turno. Fale com Seu Nonato, aqui no ponto.') }]);
    this.vaga = { pos: v ? v.position.clone() : new THREE.Vector3(), rumo: v?.heading ?? 0 };
    const { data } = m.city;
    // na calçada, do lado do carro que não é a rua
    const [s, c] = [Math.sin(this.vaga.rumo), Math.cos(this.vaga.rumo)];
    const lado = (l: number, d: number, f = 0): [number, number] => [this.vaga.pos.x + c * l * d + s * f, this.vaga.pos.z - s * l * d + c * f];
    const l = [1, -1].sort((a, b) => (data.viaAt(...lado(b, 2.6))?.d ?? 99) - (data.viaAt(...lado(a, 2.6))?.d ?? 99))[0];
    const [x, z] = lado(l, 2.5, 0.6);
    this.pos.set(x, data.pisoEm(x, z), z);
    this.olha = Math.atan2(this.vaga.pos.x - x, this.vaga.pos.z - z);
    this.placa(...lado(l, 2.3, 2.1));
    const papo = conversa(ctx, 'Seu Nonato', ['Trinta anos de praça, e nunca multei... quer dizer, nunca levei multa!', 'Taxista bom conhece atalho e segredo.', 'Se o passageiro dormir, é porque tu dirige bem.']);
    ctx.ix.add({ name: 'Seu Nonato, do ponto de táxi', pos: this.pos.clone().setY(this.pos.y + 1.2), radius: 1.9, actions: () => (ocupado() || e.escolhendo || !this.gente?.group.visible ? [] : [{ label: 'Conversar / trabalho', run: () => e.conversa('taxi', this.local, 'Ponto de táxi', papo) }]) });
    const antes = m.garage.extra;
    m.garage.extra = (q) => (q.id === 'santino' ? this.dia?.noCarro() : null) ?? antes?.(q) ?? null;
  }

  private readonly local: Local = { s: null, chefe: 'Seu Nonato', onde: () => this.pos };

  private placa(x: number, z: number): void {
    const { b } = this.e.ctx;
    const y = this.e.m.city.data.pisoEm(x, z);
    const q = document.createElement('canvas');
    q.width = 128;
    q.height = 96;
    const g = q.getContext('2d')!;
    g.fillStyle = '#f2c12e';
    g.fillRect(0, 0, 128, 96);
    g.strokeStyle = g.fillStyle = '#1d1d1f';
    g.lineWidth = 6;
    g.strokeRect(5, 5, 118, 86);
    g.textAlign = 'center';
    g.font = 'bold 34px Arial';
    g.fillText('TÁXI', 64, 46);
    g.font = 'bold 18px Arial';
    g.fillText('PONTO 7', 64, 74);
    const map = new THREE.CanvasTexture(q);
    map.colorSpace = THREE.SRGBColorSpace;
    const poste = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.5, 8), new THREE.MeshLambertMaterial({ color: '#8a9094' }));
    poste.position.set(x, y + 1.25, z);
    const chapa = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.54, 0.03), new THREE.MeshLambertMaterial({ map }));
    chapa.position.set(x, y + 2.3, z);
    chapa.rotation.y = this.olha;
    poste.castShadow = chapa.castShadow = true;
    for (const o of [poste, chapa]) (o.name = 'ponto de táxi'), b.scene.add(o);
    b.physics.addStaticCylinder(0.05, 2.5, [x, y + 1.25, z]);
  }

  update(dt: number): void {
    const p = this.e.ctx.player.position;
    const d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
    const h = this.e.ctx.clock.hour;
    const aqui = d < 45 && h > 5 && h < 23;
    if (!this.gente) {
      if (!aqui) return;
      const look = freguesLook({ nome: 'Seu Nonato', jeito: 'senhor' });
      look.outfit = { ...OFICIOS.taxi.roupa, cap: '#1d1d1f' };
      this.gente = new CharacterModel(look);
      this.gente.group.position.copy(this.pos);
      this.gente.group.rotation.y = this.olha;
      this.e.ctx.b.scene.add(this.gente.group);
    }
    this.gente.group.visible = aqui;
    if (aqui && d < 26) this.gente.idle((this.t += dt));
  }

  guarda(): Dados {
    return {};
  }
  volta(_d: unknown): void {
    this.dia = null;
  }
}

type Fase = 'livre' | 'busca' | 'embarca' | 'leva' | 'cobra' | 'desce';

/** O turno de táxi: atender o rádio, buscar, levar sem sacudir e cobrar. */
export class DiaDeTaxi implements Dia {
  private fase: Fase = 'livre';
  private corrida: Corrida | null = null;
  private pessoa: CharacterModel | null = null;
  private espera = 1.5;
  private t = 0;
  private conforto = 1;
  private prazo = 0;
  private seguiu = 0;
  private papo = 9;
  private vel = { v: 0, rumo: 0, soma: 0, susto: 0 };
  private km = 0;

  static novo(e: EmpregoOficios): DiaDeTaxi | null {
    const v = e.m.garage.list.find((q) => q.id === 'santino');
    if (!v) return null;
    // o Santino vem para o ponto, de tanque cheio e andando
    if (e.m.garage.driving !== v) {
      const { pos, rumo } = e.ponto.vaga;
      for (const k of [0, 1, -1, 2, -2, 3]) {
        const x = pos.x + Math.sin(rumo) * 6.7 * k;
        const z = pos.z + Math.cos(rumo) * 6.7 * k;
        v.place(new THREE.Vector3(x, e.m.city.data.heightAt(x, z) + 0.06, z), rumo);
        if (!v.batendo) break;
      }
    }
    if (v.tanque) v.litros = v.tanque.litros;
    if (v.dano > 0.5) v.dano = 0.5;
    return new DiaDeTaxi(e, v);
  }

  private constructor(
    private e: EmpregoOficios,
    private v: Vehicle,
  ) {
    e.ponto.dia = this;
  }

  private get dirige(): boolean {
    return this.e.m.garage.driving === this.v;
  }
  /** O botão a mais, com o jogador ao volante. */
  noCarro(): { label: string; run: () => void } | null {
    return this.fase === 'livre' && this.e.livre && this.dirige && Math.abs(this.v.speed) < 1.5 && this.e.cabeMais ? { label: 'Atender o rádio', run: () => this.radio() } : null;
  }

  // ------------------------------------------------------------------ o rádio

  private calcada(x: number, z: number, d0: number, d1: number): THREE.Vector3 | null {
    const { data } = this.e.m.city;
    for (let k = 0; k < 60; k++) {
      const a = Math.random() * Math.PI * 2;
      const d = d0 + Math.random() * (d1 - d0);
      const [px, pz] = [x + Math.sin(a) * d, z + Math.cos(a) * d];
      if (data.outside(px, pz, 20)) continue;
      const v = data.viaAt(px, pz);
      if (!v || v.via.pedestre || !v.via.calcada || v.via.pista < 5) continue;
      if (v.d < v.via.pista / 2 + 0.4 || v.d > v.via.largura / 2 - 0.3 || data.onCarriageway(px, pz)) continue;
      // (o lugar em que o carro para tem de ficar perto)
      const r = this.e.m.rotas.perto(px, pz);
      if (Math.hypot(r.x - px, r.z - pz) > 9) continue;
      return new THREE.Vector3(px, data.pisoEm(px, pz), pz);
    }
    return null;
  }
  private pelasRuas(a: THREE.Vector3, b: THREE.Vector3): number {
    const { rotas } = this.e.m;
    return rotas.entre(rotas.perto(a.x, a.z), rotas.perto(b.x, b.z))?.comp ?? Infinity;
  }

  private chamadas(): Corrida[] {
    const { e, v } = this;
    const n = e.nivel;
    const quantas = e.aula ? 2 : n >= 4 ? 4 : 3;
    const p = v.position;
    const out: Corrida[] = [];
    const gente = [...GENTE].sort(() => Math.random() - 0.5);
    const max = e.aula ? 520 : [600, 700, 800, 1000, 1000][n - 1];
    const tipos = (Object.keys(TIPOS) as Tipo[]).filter((q) => TIPOS[q].nivel <= n && (!e.aula || q === 'calmo'));
    for (let k = 0; k < 24 && out.length < quantas; k++) {
      // a primeira é sempre pertinho
      const de = this.calcada(p.x, p.z, out.length ? 90 : 60, out.length ? 380 : 170);
      if (!de) continue;
      const lugares = e.m.lista.filter((s) => {
        const d = Math.hypot(s.x - de.x, s.z - de.z);
        return DESTINOS.includes(s.tipo) && s.id !== ILHA && d > 180 && d < max && !out.some((q) => q.destino === s.nome);
      });
      if (!lugares.length) continue;
      const s = sorteia(lugares);
      const f = s.portas[0] ?? s;
      const para = this.calcada(f.x, f.z, 3, 26);
      if (!para) continue;
      const [busca, viagem] = [this.pelasRuas(p, de), this.pelasRuas(de, para)];
      if (busca > 900 || viagem > max * 1.6 || viagem < 120) continue;
      let r = Math.random() * tipos.reduce((q, w) => q + TIPOS[w].peso, 0);
      const tipo = tipos.find((q) => (r -= TIPOS[q].peso) <= 0) ?? 'calmo';
      const [nome, jeito] = gente[out.length];
      out.push({ nome, jeito, tipo, de, para, destino: s.nome, busca, viagem, preco: Math.round((BANDEIRADA + (viagem * POR_KM) / 1000) / 10) * 10 });
    }
    return out;
  }

  private radio(): void {
    const { e } = this;
    const l = this.chamadas();
    this.espera = 6;
    if (!l.length) return e.diz('O rádio tá calado agora. Dá uma voltinha.');
    e.ctx.audio.oneShot('bip', this.v.position);
    e.tela.cartoes('Rádio da cooperativa', e.aula ? 'Toque numa chamada. Repare na distância até o passageiro e no valor da corrida.' : 'Qual corrida você pega?', l.map((c) => ({ nome: `${c.nome} → ${c.destino}`, detalhe: `Está a ${metros(c.busca)} · viagem de ${metros(c.viagem)} · ${brl(c.preco)} · ${TIPOS[c.tipo].aviso}`, cor: { calmo: '#3aa6a0', enjoo: '#8fc0dc', pressa: '#d6322a', mala: '#b98a52', turista: '#ffc72e' }[c.tipo] })), (i) => {
      if (i === null) return void (this.espera = 9);
      this.aceita(l[i]);
    }, 'Agora não');
  }

  private aceita(c: Corrida): void {
    const { e } = this;
    this.corrida = c;
    this.fase = 'busca';
    this.t = 0;
    this.prazo = c.busca / RITMO + 55;
    const look = freguesLook({ nome: `${c.nome} ${Math.floor(Math.random() * 99)}`, jeito: c.jeito });
    if (this.pessoa) this.pessoa.vira(look);
    else this.pessoa = new CharacterModel(look);
    const g = this.pessoa.group;
    e.ctx.b.scene.add(g);
    g.position.copy(c.de);
    g.visible = true;
    this.vai(c.de);
    e.diz(`Corrida do passageiro confirmada: ${c.nome}. Segue as setas!`, 4);
  }
  private vai(p: THREE.Vector3): void {
    const { minimap, bigMap, trilha } = this.e.m;
    trilha.vai(this.v.position, p, this.v.forward());
    minimap.paradas = bigMap.paradas = [{ x: p.x, z: p.z, n: this.fase === 'busca' ? '1' : '2', cor: '#ffc72e' }];
  }

  // ------------------------------------------------------------------ a corrida

  private porta(): THREE.Vector3 {
    const { v } = this;
    // (ele entra pelo lado em que está)
    const g = this.pessoa!.group.position;
    const l = v.left();
    const f = v.forward();
    const s = (g.x - v.position.x) * l.x + (g.z - v.position.z) * l.z > 0 && this.fase === 'embarca' ? 1 : -1;
    return v.position.addScaledVector(l, s * 1.2).addScaledVector(f, -0.5);
  }
  private anda(alvo: THREE.Vector3, dt: number): boolean {
    const g = this.pessoa!.group;
    const d = alvo.clone().sub(g.position).setY(0);
    const l = d.length();
    if (l < 0.25) return true;
    g.position.addScaledVector(d.divideScalar(l), Math.min(l, 1.9 * dt));
    g.position.y = this.e.m.city.data.pisoEm(g.position.x, g.position.z);
    g.rotation.y = Math.atan2(d.x, d.z);
    this.pessoa!.pose('anda', dt, () => this.pessoa!.walk(this.e.t));
    return false;
  }

  private entrou(): void {
    const { e, v } = this;
    const c = this.corrida!;
    const g = this.pessoa!.group;
    const a = v.spec.seat;
    v.group.add(g);
    g.position.set(-a.x, a.y - SENTADO, a.z);
    g.rotation.set(0, 0, 0);
    e.ctx.audio.oneShot('door', v.position);
    if (c.tipo === 'mala') v.tampas.tampa.alvo = 0;
    this.fase = 'leva';
    this.t = 0;
    this.conforto = 1;
    this.vel.v = v.speed;
    this.vel.rumo = v.heading;
    this.papo = 12;
    const folga = c.tipo === 'pressa' ? 1.25 : [2.1, 1.9, 1.75, 1.65, 1.55][e.nivel - 1];
    this.prazo = (c.viagem / RITMO) * folga + 22;
    this.vai(c.para);
    e.ctx.hud.toast(`${c.nome}: "Bora pra ${c.destino}. ${TIPOS[c.tipo].diz}"`, 6);
  }

  /** Quanto a dirigida sacudiu o passageiro. */
  private sacode(dt: number): void {
    const { v, vel: q, e } = this;
    const dv = v.speed - q.v;
    const giro = Math.atan2(Math.sin(v.heading - q.rumo), Math.cos(v.heading - q.rumo)) / dt;
    q.v = v.speed;
    q.rumo = v.heading;
    const c = this.corrida!;
    const mole = c.tipo === 'enjoo' ? 1.8 : c.tipo === 'pressa' ? 0.7 : 1;
    let d = 0;
    if (Math.abs(dv) > Math.max(1.2, 22 * dt)) d += Math.min(0.35, Math.abs(dv) * 0.03);
    else {
      const a = Math.abs(dv) / dt;
      if (a > 7) d += (a - 7) * 0.012 * dt;
      const lado = Math.abs(v.speed * giro);
      if (lado > 6.5) d += Math.min(8, lado - 6.5) * 0.018 * dt;
    }
    this.conforto = Math.max(0, this.conforto - d * mole);
    q.soma += d;
    q.susto -= dt;
    if (q.soma > 0.06 && q.susto <= 0) {
      q.soma = 0;
      q.susto = 6;
      e.ctx.hud.toast(`${c.nome}: "${sorteia(c.tipo === 'enjoo' ? ['Ai, meu estômago...', 'Devagar, pelo amor de Deus!'] : ['Ai, meu Deus!', 'Cuidado, motorista!', 'Olha a frente!', 'Eita, segura!'])}"`, 3);
    }
  }

  private chegou(): void {
    const { e, v } = this;
    const c = this.corrida!;
    this.fase = 'cobra';
    this.km += c.viagem;
    const atraso = e.aula ? 0 : Math.max(0, this.t - this.prazo);
    const nota = 5 - (1 - this.conforto) * 4 - (atraso ? 0.8 + Math.min(2, (atraso / this.prazo) * 4) : 0) - Math.min(1, this.seguiu * 0.4);
    e.cobra(c.nome, c.preco, (erros) => {
      const g = this.pessoa!.group;
      const p = this.porta();
      e.ctx.b.scene.add(g);
      g.position.copy(p).setY(e.m.city.data.pisoEm(p.x, p.z));
      e.ctx.audio.oneShot('door', v.position);
      e.conclui({ nome: c.nome, nota: nota - erros * 0.7, gorjeta: c.preco * (0.05 + Math.random() * 0.08) * TIPOS[c.tipo].gorjeta });
      this.fase = 'desce';
      this.t = 0;
      this.some();
    });
  }
  private some(): void {
    const { minimap, bigMap, trilha } = this.e.m;
    trilha.some();
    minimap.paradas = [];
    bigMap.paradas = [];
  }

  private desiste(texto: string): void {
    this.e.perdeu(texto);
    this.pessoa?.group.removeFromParent();
    this.some();
    this.corrida = null;
    this.fase = 'livre';
    this.espera = 3;
    this.seguiu = 0;
  }

  // ------------------------------------------------------------------ o dia

  get ocupado(): boolean {
    return this.fase !== 'livre';
  }

  tarefa(): Tarefa {
    const { e, v } = this;
    const { data } = e.m.city;
    const c = this.corrida;
    const dentro = e.m.dentro();
    if (dentro) return { texto: 'Saia para a rua', icone: 'porta', alvo: { pos: dentro.em(0, 0, -0.45) } };
    if (!this.dirige && this.fase !== 'desce' && this.fase !== 'cobra') {
      const p = v.item.pos;
      return { texto: 'Entre no Santino', icone: 'volante', alvo: { pos: p.clone().setY(data.pisoEm(p.x, p.z)), alto: 2.7 } };
    }
    const { trilha } = e.m;
    const resta = this.prazo - this.t;
    const prazo = e.aula ? {} : { barra: Math.max(0, resta / this.prazo), urgente: resta < this.prazo * 0.2 };
    if (c && this.fase === 'busca') return { texto: Math.hypot(v.position.x - c.de.x, v.position.z - c.de.z) < 14 ? `Pare do lado de ${c.nome}` : `Busque ${c.nome} · ${metros(trilha.falta)}`, icone: 'volante', ...prazo, alvo: { pos: c.de, alto: 2.5, raio: 2.4 } };
    if (this.fase === 'embarca') return { texto: `Fique parado: ${c!.nome} está entrando`, icone: 'freio' };
    if (c && this.fase === 'leva') return { texto: Math.hypot(v.position.x - c.para.x, v.position.z - c.para.z) < 16 ? 'É aqui! Pare na beira da rua' : `${c.destino} · ${metros(trilha.falta)} · ${resta >= 0 ? relogio(resta) : 'atrasado'} · ${this.conforto > 0.8 ? 'contente' : this.conforto > 0.5 ? 'assustado' : 'com medo!'}`, icone: 'volante', ...prazo, alvo: { pos: c.para, alto: 2.8, raio: 2.8 } };
    return { texto: e.cabeMais ? (Math.abs(v.speed) < 1.5 ? 'Atenda o rádio' : 'Pare para atender o rádio') : 'O turno está acabando', icone: 'telefone' };
  }

  passos(): Passo[] {
    const { e } = this;
    const f = (...l: Fase[]) => l.includes(this.fase);
    return [
      { titulo: 'Entre no Santino', texto: `É o carro amarelo, com a seta em cima. Chegue do lado da porta e ${e.tecla}.`, feito: () => this.dirige },
      { titulo: 'Atenda o rádio', texto: () => (e.tela.aberta ? 'Cada cartão é um passageiro: veja a distância, o valor e o jeito dele. Toque em um.' : 'O rádio toca sozinho com o carro parado. Espere um instante.'), feito: () => !!this.corrida },
      { titulo: 'Busque o passageiro', texto: 'Siga as setas amarelas no chão e no mapinha. Ele está dando com a mão na calçada. Pare do lado dele.', feito: () => f('embarca', 'leva', 'cobra', 'desce') },
      { titulo: 'Espere ele entrar', texto: 'Fique parado até ele fechar a porta.', feito: () => f('leva', 'cobra', 'desce') },
      { titulo: 'Leve com cuidado', texto: 'Freada forte, curva fechada e batida assustam o passageiro, e a gorjeta some. Siga as setas até o destino.', feito: () => f('cobra', 'desce') || (!!this.corrida && Math.hypot(this.v.position.x - this.corrida.para.x, this.v.position.z - this.corrida.para.z) < 16) },
      { titulo: 'Pare e receba', texto: () => (e.troco.aberta ? 'O troco certo aparece em verde. Toque nas notas e moedas até "Na sua mão" ficar igual, e então em Dar o troco.' : 'Pare na beira da rua, perto do ponto amarelo.'), feito: () => f('desce') || !!e.turno?.feitas },
    ];
  }

  resumo(): [string, string][] {
    return this.km ? [['Rodou com passageiro', metros(this.km)]] : [];
  }

  update(dt: number): void {
    const { e, v } = this;
    const c = this.corrida;
    const parado = Math.abs(v.speed) < 0.6;
    if (this.fase === 'livre') {
      this.espera -= dt;
      if (this.espera <= 0 && this.dirige && parado && e.livre && e.cabeMais) this.radio();
      return;
    }
    if (!c || !this.pessoa) return;
    const p = v.position;
    const g = this.pessoa.group;
    if (this.fase === 'busca' || this.fase === 'leva') {
      if (!e.aula) this.t += dt;
      // largou o carro com o passageiro (ou esqueceu dele)
      if (!this.dirige && this.fase === 'leva' && (this.seguiu += dt) > 25) return this.desiste(`${c.nome}: "Desisto, vou pegar o ônibus!"`);
      if (this.t > this.prazo * 2.2) return this.desiste(`${c.nome}: "Cansei de esperar!"`);
      e.m.trilha.update(dt, p, v.forward(), this.dirige);
    }
    if (this.fase === 'busca') {
      g.rotation.y = Math.atan2(p.x - g.position.x, p.z - g.position.z);
      if (g.position.distanceToSquared(e.ctx.player.position) < 14400)
        this.pessoa.pose('parado', dt, () => {
          this.pessoa!.idle(e.t);
          this.pessoa!.armR.rotation.set(-2.7, 0, 0.35 + Math.sin(e.t * 7) * 0.22);
          this.pessoa!.elbowR.rotation.x = -0.35;
        });
      if (this.dirige && parado && Math.hypot(p.x - c.de.x, p.z - c.de.z) < 14) {
        this.fase = 'embarca';
        if (c.tipo === 'mala') v.tampas.tampa.alvo = 1;
      }
    } else if (this.fase === 'embarca') {
      if (!parado && Math.hypot(p.x - g.position.x, p.z - g.position.z) > 14) this.fase = 'busca';
      else if (this.anda(this.porta(), dt)) this.entrou();
    } else if (this.fase === 'leva') {
      this.pessoa.pose('senta', dt, () => this.pessoa!.sentaNoCarro());
      if (dt > 0) this.sacode(dt);
      this.papo -= dt;
      if (this.papo < 0) {
        this.papo = 22 + Math.random() * 14;
        e.ctx.hud.toast(`${c.nome}: "${this.t > this.prazo ? 'Tá demorando, hein?' : sorteia(PAPO)}"`, 4);
      }
      if (this.dirige && parado && Math.hypot(p.x - c.para.x, p.z - c.para.z) < 16 && e.livre) this.chegou();
    } else if (this.fase === 'desce') {
      this.t += dt;
      if (this.anda(c.para, dt) || this.t > 6) {
        g.removeFromParent();
        this.corrida = null;
        this.fase = 'livre';
        this.espera = 1.2;
        this.seguiu = 0;
      }
    }
  }

  larga(): void {
    this.pessoa?.group.removeFromParent();
    this.pessoa?.descarta();
    this.pessoa = null;
    this.v.tampas.tampa.alvo = 0;
    this.some();
    this.e.ponto.dia = null;
  }
}
