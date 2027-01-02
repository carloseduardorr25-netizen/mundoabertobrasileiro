import * as THREE from 'three';
import { Guiado } from '../crime/faccao/Guiado';
import type { Membro } from '../crime/faccao/Membro';
import { Membro as Pessoa } from '../crime/faccao/Membro';
import { farda } from '../crime/Policia';
import type { Mundo } from '../noite/mundo';
import { naVia, trechoLimpo } from '../rua/gente';
import { TelaDaBlitz, type Decisao, type FichaDaBlitz } from '../ui/Blitz';
import { MODELOS } from '../vehicles/catalogo';
import type { Parado } from '../vehicles/Transito';
import type { Vehicle } from '../vehicles/Vehicle';
import { freguesLook } from '../world/comercio/gente';
import { sorteia } from '../world/comercio/util';
import { Montagem } from '../world/servicos/Montagem';
import { Bandido, type P2 } from './Bandido';
import { ondeEstou, Ocorrencia, type Comando } from './Ocorrencia';
import { veiculoDoServico } from './Viatura';

/** Os carros que passam e a placa que cada um tem pregada. */
const CARROS = { unico: 'HVU 1004', golaco: 'HXG 9602', fusca: 'HUX 1978', opalino: 'HUP 1967', kombosa: 'HWK 0097' } as const;
type Carro = keyof typeof CARROS;
const CORES: [string, string][] = [['#e8e5dc', 'Branca'], ['#8c1c1a', 'Vermelha'], ['#24406b', 'Azul'], ['#1d1f22', 'Preta'], ['#a7abad', 'Prata']];
const GENTE: [string, 'rapaz' | 'moça' | 'senhor' | 'senhora'][] = [
  ['Francisco Sales', 'senhor'], ['Antônia Ferreira', 'senhora'], ['Wesley Moura', 'rapaz'], ['Patrícia Lemos', 'moça'], ['Raimundo Costa', 'senhor'], ['Jéssica Andrade', 'moça'], ['Cláudio Pontes', 'rapaz'], ['Lúcia Barros', 'senhora'],
];
type Caso = 'certo' | 'vencida' | 'licenca' | 'pneu' | 'farol' | 'placa' | 'mala' | 'suborno';
const CERTO: Record<Caso, [Decisao, string]> = {
  certo: ['liberar', 'Estava tudo certo.'], vencida: ['multar', 'A carteira estava vencida: é multa.'], licenca: ['guinchar', 'O licenciamento estava atrasado: o carro vai para o pátio.'],
  pneu: ['multar', 'Pneu careca é multa.'], farol: ['multar', 'Farol queimado é multa.'], placa: ['prender', 'A placa não batia com o documento: carro roubado.'], mala: ['prender', 'O porta-malas estava cheio de coisa roubada.'], suborno: ['prender', 'Oferecer dinheiro para a polícia é crime.'],
};

interface Lugar {
  /** De onde vêm, onde param e para onde seguem. */
  de: P2;
  para: P2;
  depois: P2;
  rumo: number;
  /** A beira da rua, do lado de quem para. */
  beira: (s: number, fora: number) => P2;
}

/** Um veículo parado na blitz: conferir os papéis, olhar o carro e decidir. */
export class Parada extends Ocorrencia {
  readonly nome = 'Blitz';
  readonly radio = 'Veículo chegando. Mande parar e peça os documentos.';
  v: Vehicle | null = null;
  private g: Guiado | null = null;
  private gente = sorteia(GENTE);
  private modelo = sorteia(Object.keys(CARROS) as Carro[]);
  private cor = sorteia(CORES);
  private fase: 'vem' | 'parado' | 'lendo' | 'foi' | 'prende' = 'vem';
  private olhou = false;
  private ficha: FichaDaBlitz;
  private colega: Membro | null = null;
  private vai = 0;
  private sumido = 0;

  constructor(c: Comando, private l: Lugar, readonly caso: Caso, private tela: TelaDaBlitz) {
    super(c, l.para);
    this.aparece = 9999;
    const placa = CARROS[this.modelo];
    const dela = caso === 'placa' ? `${sorteia(['HTK', 'HWB', 'HVD'])} ${1000 + Math.floor(Math.random() * 8999)}` : placa;
    this.ficha = {
      fala: caso === 'suborno' ? `${this.gente[0]}: "Doutor, tem R$ 20,00 dobrado aí dentro do documento... pra um cafezinho. Me libera?"` : `${this.gente[0]}: ${sorteia(['"Bom dia! Está tudo aqui."', '"Pois não, policial."', '"Tô com um pouco de pressa..."', '"Aconteceu alguma coisa?"'])}`,
      carteira: [['Nome', this.gente[0]], ['Categoria', 'B'], ['Vence em', caso === 'vencida' || caso === 'suborno' ? sorteia(['2001', '2002', '2003']) : sorteia(['2005', '2006', '2007'])]],
      carro: [['Modelo', MODELOS[this.modelo].nome], ['Cor', this.cor[1]], ['Placa', dela], ['Licenciado até', caso === 'licenca' ? sorteia(['2001', '2002']) : '2004']],
      visto: [['Placa no carro', placa], ['Pneus', caso === 'pneu' ? 'Carecas' : 'Bons'], ['Faróis', caso === 'farol' ? 'Um queimado' : 'Funcionando'], ['Porta-malas', caso === 'mala' ? 'Cinco sons de carro arrancados' : sorteia(['Compras da feira', 'Vazio', 'Uma bola e um macaco', 'Ferramentas'])]],
      suborno: caso === 'suborno' ? 'Aceitar R$ 20' : '',
    };
  }
  private janela(): P2 {
    const v = this.v!;
    const e = v.left();
    const k = v.spec.half[0] + 0.55;
    return { x: v.position.x + e.x * k + v.forward().x * v.spec.seat.z, z: v.position.z + e.z * k + v.forward().z * v.spec.seat.z };
  }
  protected monta(): void {
    const { w, l } = this;
    this.v = veiculoDoServico(w, this.modelo, this.cor[0], l.de, l.rumo);
    this.g = new Guiado(w.crime, this.v, l.para, 9.5, l.de);
    this.g.poe(0);
    const b = new Bandido(w, this.gente[0], freguesLook({ nome: this.gente[0], jeito: this.gente[1] }), l.de, l.rumo, () => this.c.adverte('Atirou em um motorista desarmado.'), () => [], 45);
    this.bandidos.push(b);
    b.m.senta(this.v, -1);
    this.comAlgema(b);
    this.ponto(this.gente[0], 'Pedir os documentos', 2.1, () => (this.fase === 'parado' ? this.janela() : null), () => this.abre());
  }
  private abre(): void {
    this.fase = 'lendo';
    this.w.ctx.player.facing = Math.atan2(this.v!.position.x - this.w.ctx.player.position.x, this.v!.position.z - this.w.ctx.player.position.z);
    this.tela.abre(this.ficha, this.olhou, () => (this.olhou = true), (d) => this.decide(d));
  }
  private decide(d: Decisao): void {
    const { w } = this;
    const [certa, conta] = CERTO[this.caso];
    const ok = d === certa;
    const b = this.bandidos[0];
    if (!ok) this.nota = 1;
    else if (!this.olhou) this.nota = 2;
    if (d === 'aceitar') {
      w.ctx.wallet.earn(2000);
      this.c.adverte('Aceitou dinheiro na blitz. A corregedoria estava de olho.');
    } else if (d === 'prender' && !ok) this.c.adverte('Prendeu alguém sem motivo.');
    this.final = ok ? `${conta}${this.olhou ? '' : ' Da próxima vez, olhe o veículo também.'}` : `Decisão errada. ${conta}`;
    if (d === 'prender' && ok) {
      b.m.desce(-1);
      this.fase = 'prende';
      if (Math.random() < 0.4) (b.foge(4.7), b.diz('"Eu não volto pra lá!"'));
      else b.rende();
      return;
    }
    b.diz(d === 'liberar' ? '"Obrigado! Bom serviço."' : d === 'multar' ? '"Poxa... tá bom, eu pago."' : d === 'guinchar' ? '"E agora, como eu volto?"' : d === 'aceitar' ? '"Fechou, doutor!"' : '"Mas eu não fiz nada!"');
    if (d === 'guinchar' || d === 'prender') {
      b.m.desce(-1);
      b.m.vai({ x: b.x + this.v!.left().x * 2 - this.v!.forward().x * 40, z: b.z + this.v!.left().z * 2 - this.v!.forward().z * 40 }, 1.5);
      this.levaOCarro();
    } else this.segue();
    this.acaba(ok ? 'ok' : 'ruim', this.nota, this.final);
  }
  /** Segue viagem. */
  private segue(): void {
    this.fase = 'foi';
    this.g?.fim();
    this.g = new Guiado(this.w.crime, this.v!, this.l.depois, 9.5);
  }
  /** Um colega leva o carro para o pátio. */
  private levaOCarro(): void {
    this.colega = new Pessoa(this.w.crime, 'Policial', 'rua', farda(), this.janela().x, this.janela().z, 0, () => []);
    this.colega.senta(this.v!, -1);
    this.segue();
  }
  update(dt: number): void {
    this.g?.update(dt);
    this.colega?.update(dt);
    super.update(dt);
    const v = this.v;
    if (!v || this.fase !== 'foi') return;
    this.vai += dt;
    if (this.vai > 3 && (this.w.transito.escondido(v.position.x, v.position.z) || this.g?.chegou)) this.tiraOCarro();
  }
  private tiraOCarro(): void {
    const b = this.bandidos[0];
    if (b.m.como === 'carro') b.fim();
    this.colega?.fim();
    this.colega = null;
    const v = this.v;
    this.v = this.g = null;
    if (v) this.w.garage.tira(v);
  }
  protected passo(dt: number): void {
    const b = this.bandidos[0];
    const d = this.longe(b);
    this.alvo = this.fase === 'prende' ? b : this.janela();
    if (this.fase === 'vem') {
      this.texto = 'O veículo está encostando';
      if (this.g!.chegou) {
        this.g!.para = true;
        this.fase = 'parado';
        this.w.ctx.audio.oneShot('bip', this.w.ctx.player.position);
      } else if (this.t > 45) (this.tiraOCarro(), b.fim(), this.acaba('ok', 3, 'Esse veículo seguiu por outra rua.'));
      return;
    }
    if (this.fase === 'parado') this.texto = 'Vá até a janela e peça os documentos';
    if (this.fase === 'lendo' && !this.tela.isOpen) this.fase = 'parado';
    if (this.fase !== 'prende') return;
    this.texto = b.rendido ? 'Chegue perto e algeme' : 'Ele correu! Pegue na mão, sem atirar';
    if (b.preso) (this.levaOCarro(), this.acaba('ok', this.nota, this.final));
    else if (b.caiu) (this.levaOCarro(), this.acaba('ok', 1, 'A pessoa saiu ferida.'));
    this.sumido = d > 60 ? this.sumido + dt : 0;
    if (this.sumido > 3) (b.fim(), this.levaOCarro(), this.acaba('ok', 2, 'O carro foi recuperado, mas a pessoa fugiu.'));
  }
  get sumiu(): boolean {
    return !this.v && super.sumiuAPe(this.w);
  }
  larga(): void {
    if (this.tela.isOpen) this.tela.close();
    this.tiraOCarro();
    super.larga();
  }
}

/** O lugar da blitz montado na rua: cones, placa, a viatura na calçada e o parceiro. */
export class Blitz {
  readonly tela = new TelaDaBlitz();
  lugar: Lugar | null = null;
  private malha: THREE.Mesh | null = null;
  private parada: Parado | null = null;
  private parceiro: Membro | null = null;
  private casos: Caso[] = [];
  private antes = 1;
  private velhas: { malha: THREE.Mesh; parada: Parado | null; p: P2 }[] = [];
  /** Para os testes. */
  quer: Caso | null = null;

  constructor(private w: Mundo, private c: Comando) {
    this.tela.som = (s) => w.ctx.audio.oneShot(s, w.ctx.player.position);
  }
  /** Uma rua larga e reta perto daqui, com caminho livre para chegar e para sair. */
  private acha(): Lugar | null {
    const { data } = this.w.city;
    const { rotas } = this.w;
    const e = this.w.ctx.player.position;
    for (let n = 0; n < 900; n++) {
      const a = Math.random() * 6.28;
      const r = 20 + Math.random() * (80 + n * 0.5);
      const h = data.viaAt(e.x + Math.sin(a) * r, e.z + Math.cos(a) * r);
      if (!h || h.via.pista < 7 || !trechoLimpo(h.via, h.s, 24)) continue;
      const k = Math.random() < 0.5 ? 1 : -1;
      const em = (s: number, fora: number) => naVia(h.via, Math.max(0, Math.min(h.via.s[h.via.s.length - 1], h.s + s * k)), fora * k);
      const m = em(0, 0);
      const olha = { x: m.dx * k, z: m.dz * k };
      const [p0, p1, p2] = [em(-85, 2), em(0, 2), em(160, 2)];
      if (Math.abs(data.pisoEm(p1.x, p1.z) - data.pisoEm(p0.x, p0.z)) > 4) continue;
      const q = rotas.perto(p1.x, p1.z);
      const c = rotas.entre(rotas.perto(p0.x, p0.z), q, olha);
      if (!c || c.comp < 45 || c.comp > 130) continue;
      const fim = c.pts[c.pts.length - 1];
      const veio = c.pts[c.pts.length - 2];
      const [dx, dz] = [fim.x - veio.x, fim.z - veio.z];
      if ((dx * olha.x + dz * olha.z) / (Math.hypot(dx, dz) || 1) < 0.95) continue;
      const s = rotas.entre(q, rotas.perto(p2.x, p2.z), olha);
      if (!s || s.comp < 60 || s.comp > 420) continue;
      return { de: { x: c.pts[0].x, z: c.pts[0].z }, para: { x: fim.x, z: fim.z }, depois: p2, rumo: Math.atan2(olha.x, olha.z), beira: (u, fora) => em(u, h.via.pista / 2 + fora) };
    }
    return null;
  }
  comeca(parceiro: Membro): boolean {
    const { w } = this;
    const l = (this.lugar = this.acha());
    this.parceiro = parceiro;
    if (!l) {
      w.ctx.hud.toast('Não achamos uma rua boa para a blitz aqui perto.', 5);
      return false;
    }
    const { data } = w.city;
    const o = l.beira(0, 0);
    const centro = new THREE.Vector3(o.x, data.pisoEm(o.x, o.z), o.z);
    const m = new Montagem(centro);
    const em = (u: number, fora: number): [number, number, number] => {
      const p = l.beira(u, fora);
      return [p.x - centro.x, data.pisoEm(p.x, p.z) - centro.y, p.z - centro.z];
    };
    for (let u = -14; u <= 12; u += 3.2) {
      const [x, y, z] = em(u, -0.35);
      m.caixa(0.34, 0.03, 0.34, x, y, z, '#26282b');
      m.haste([x, y + 0.03, z], [x, y + 0.26, z], 0.115, '#e2581b', 8);
      m.haste([x, y + 0.26, z], [x, y + 0.42, z], 0.082, '#f2efe6', 8);
      m.haste([x, y + 0.42, z], [x, y + 0.62, z], 0.048, '#e2581b', 8);
    }
    // o cavalete listrado, na calçada, virado para quem vem
    const [x, y, z] = em(-16, 0.7);
    const g = l.rumo;
    const lado = (k: number): [number, number] => [x + Math.cos(g) * k, z - Math.sin(g) * k];
    for (const k of [-0.55, 0.55]) {
      const [a, b] = lado(k);
      m.haste([a - Math.sin(g) * 0.22, y, b - Math.cos(g) * 0.22], [a, y + 1.05, b], 0.025, '#d7d3c6', 6);
      m.haste([a + Math.sin(g) * 0.22, y, b + Math.cos(g) * 0.22], [a, y + 1.05, b], 0.025, '#d7d3c6', 6);
    }
    for (let i = 0; i < 6; i++) {
      const [a, b] = lado(-0.55 + (i + 0.5) * (1.1 / 6));
      m.caixa(1.1 / 6, 0.2, 0.03, a, y + 0.82, b, i % 2 ? '#f2efe6' : '#1d2b4a', g);
      m.caixa(1.1 / 6, 0.2, 0.03, a, y + 0.5, b, i % 2 ? '#1d2b4a' : '#f2efe6', g);
    }
    this.malha = m.malha('blitz');
    w.ctx.b.scene.add(this.malha);
    const c = l.beira(19, 0.35);
    this.parada = w.transito.poeParado('viatura', '#e8e5dc', c.x, c.z, l.rumo);
    this.antes = w.transito.densidade;
    w.transito.densidade = Math.min(this.antes, 0.35);
    const q = l.beira(7, 1);
    parceiro.q.a.poe(q.x, q.z, l.rumo + Math.PI);
    parceiro.para(l.rumo + Math.PI);
    this.casos = [...(['certo', 'certo'] as Caso[]), 'vencida' as Caso, 'licenca' as Caso, sorteia<Caso>(['placa', 'mala']), sorteia<Caso>(['suborno', 'pneu', 'farol'])].sort(() => Math.random() - 0.5);
    const eu = l.beira(2, 0.9);
    w.ctx.player.teleport(new THREE.Vector3(eu.x, data.pisoEm(eu.x, eu.z) + 0.97, eu.z));
    w.ctx.player.facing = l.rumo + Math.PI;
    w.cam.yaw = l.rumo;
    w.cam.snap();
    w.ctx.hud.toast(`${parceiro.nome}: "Blitz montada. Eu sinalizo e você confere os documentos."`, 6);
    return true;
  }
  proxima(): Ocorrencia | null {
    if (!this.lugar) return null;
    return new Parada(this.c, this.lugar, this.quer ?? this.casos.shift() ?? 'certo', this.tela);
  }
  /** Quem joga foi embora? */
  get largou(): boolean {
    const l = this.lugar;
    const e = ondeEstou(this.w);
    return !l || Math.hypot(e.x - l.para.x, e.z - l.para.z) > 120;
  }
  update(dt: number): void {
    const p = this.parceiro;
    if (!p || p.caiu) return;
    p.update(dt);
    p.q.a.base = 'parado';
  }
  acaba(): void {
    if (this.malha && this.lugar) {
      this.velhas.push({ malha: this.malha, parada: this.parada, p: this.lugar.para });
      this.w.transito.densidade = this.antes;
    }
    this.malha = this.parada = this.parceiro = null;
    this.lugar = null;
  }
  passaSobras(_dt: number): void {
    this.velhas = this.velhas.filter((q) => {
      const e = this.w.ctx.player.position;
      if (!this.w.transito.escondido(q.p.x, q.p.z) && Math.hypot(e.x - q.p.x, e.z - q.p.z) < 90) return true;
      q.malha.removeFromParent();
      q.malha.geometry.dispose();
      if (q.parada) this.w.transito.tiraParado(q.parada);
      return false;
    });
  }
}
