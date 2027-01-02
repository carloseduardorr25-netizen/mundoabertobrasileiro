import * as THREE from 'three';
import { Guiado, encosta } from '../crime/faccao/Guiado';
import { pontoLivre } from '../crime/faccao/lugar';
import { Membro, type Rival } from '../crime/faccao/Membro';
import { farda } from '../crime/Policia';
import type { Mundo } from '../noite/mundo';
import type { Look } from '../player/CharacterModel';
import { naVia, trechoLimpo } from '../rua/gente';
import { MODELOS } from '../vehicles/catalogo';
import type { NomeFeito } from '../vehicles/oficina';
import { novoVeiculo } from '../vehicles/novo';
import type { Vehicle } from '../vehicles/Vehicle';
import { sorteia } from '../world/comercio/util';
import type { Bandido, P2 } from './Bandido';
import { Blitz } from './Blitz';
import type { Dupla } from './Dupla';
import { SE_ENTREGA, type Modo } from './dados';
import { achaLugar, Assalto, Ocorrencia, Rixa, type Comando } from './Ocorrencia';

/** Um veículo do serviço, que some depois sem ninguém ver. */
export function veiculoDoServico(w: Mundo, modelo: NomeFeito, cor: string, p: P2, rumo: number, meu = false): Vehicle {
  const v = novoVeiculo(w.ctx, { id: `policia-${modelo}`, modelo, name: MODELOS[modelo].nome, color: cor, pos: new THREE.Vector3(p.x, w.city.data.pisoEm(p.x, p.z) + 0.1, p.z), heading: rumo });
  v.avulso = true;
  // (o que não é de quem joga não mostra botão: não atrapalha o de algemar)
  if (!meu) v.tranca = () => [];
  w.garage.add(v);
  v.litros = v.tanque?.litros ?? 0;
  return v;
}

/** Um carro roubado: arranca quando a polícia chega, e só para se você ficar colado nele. */
export class Perseguicao extends Ocorrencia {
  readonly nome = 'Carro em fuga';
  readonly radio: string;
  private v: Vehicle | null = null;
  private g: Guiado | null = null;
  private modelo: 'golaco' | 'unico' | 'opalino' = sorteia(['golaco', 'unico', 'opalino'] as const);
  private fase: 'espera' | 'foge' | 'parou' | 'pe' = 'espera';
  /** Quanto falta para ele desistir (0 a 1). */
  cerco = 0;
  private bateu = 0;
  private sumido = 0;
  private correu = 0;
  private parado = 0;

  constructor(c: Comando, onde: P2) {
    super(c, onde);
    this.aparece = 400;
    this.radio = `${MODELOS[this.modelo].nome} roubado parado na ${c.w.rotas.rua(onde.x, onde.z)}. Se ele fugir, vá atrás!`;
  }
  get barra(): number | null {
    return this.fase === 'foge' ? this.cerco : null;
  }
  protected monta(): void {
    const { w } = this;
    const r = w.rotas.perto(this.onde.x, this.onde.z);
    this.v = veiculoDoServico(w, this.modelo, sorteia(['#8c1c1a', '#1d1f22', '#24406b', '#e8e5dc']), r, 0);
    this.rumo();
    this.g!.poe(0);
    this.g!.para = true;
    const b = this.bandido('Suspeito', r, 0, 50);
    b.m.senta(this.v, -1);
    this.comAlgema(b);
  }
  /** Escolhe para onde fugir. */
  private rumo(): void {
    const { w } = this;
    const v = this.v!;
    for (let n = 0; n < 12; n++) {
      const a = v.heading + (Math.random() - 0.5) * (1 + n * 0.5);
      const d = 500 + Math.random() * 400;
      const g = new Guiado(w.crime, v, { x: v.position.x + Math.sin(a) * d, z: v.position.z + Math.cos(a) * d }, 12.5 + this.c.cargo * 0.6);
      if (g.falta < 220) continue;
      this.g = g;
      return;
    }
    this.g ??= new Guiado(w.crime, v, { x: 0, z: 0 }, 12);
  }
  update(dt: number): void {
    this.g?.update(dt);
    super.update(dt);
  }
  protected passo(dt: number): void {
    const { w } = this;
    const [v, g, b] = [this.v!, this.g!, this.bandidos[0]];
    const meu = w.garage.driving;
    this.alvo = this.fase === 'pe' ? b : { x: v.position.x, z: v.position.z };
    const d = this.longe(this.alvo);
    if (this.fase === 'espera') {
      this.texto = 'O carro está parado. Chegue perto';
      if (d > 42) return;
      this.fase = 'foge';
      g.para = false;
      w.ctx.audio.oneShot('ignite', v.position);
      w.ctx.hud.toast('Ele viu você e arrancou! Fique colado nele até ele desistir.', 5);
      return;
    }
    if (this.fase === 'foge') {
      this.correu += dt;
      this.urgente = true;
      this.texto = !meu ? 'Ele está fugindo! Volte para a viatura' : d < 16 ? 'Isso! Continue colado nele' : 'Chegue mais perto';
      if (g.falta < 70) this.rumo();
      const perto = meu ? d - meu.spec.half[2] - v.spec.half[2] : 99;
      this.bateu -= dt;
      if (meu && this.bateu <= 0 && encosta(meu, v, 0.35)) {
        this.bateu = 1.4;
        this.cerco += 0.16;
      }
      this.cerco = THREE.MathUtils.clamp(this.cerco + (perto < 9 ? dt / 9 : perto < 18 ? dt / 30 : -dt / 30), 0, 1);
      this.sumido = d > 150 ? this.sumido + dt : 0;
      if (this.sumido > 7 || this.correu > 170) {
        v.piloto = null;
        b.fim();
        return this.acaba('ruim', 1, 'Ele sumiu no meio das ruas.');
      }
      if (this.cerco >= 1) {
        this.fase = 'parou';
        g.para = true;
        w.ctx.hud.toast('Ele desistiu e está encostando!', 3);
      }
      return;
    }
    if (this.fase === 'parou') {
      this.texto = 'Ele está parando. Desça e prenda';
      this.parado += dt;
      if ((Math.abs(v.speed) > 0.6 || this.parado < 1) && this.parado < 5) return;
      g.fim();
      b.m.desce(-1);
      this.fase = 'pe';
      this.urgente = false;
      this.sumido = 0;
      if (Math.random() < 0.55) (b.foge(4.9), b.diz('"Na mão grande não!"'));
      else b.rende();
      return;
    }
    if (b.preso) return this.acaba('ok', this.correu > 95 ? 2 : 3, 'Carro recuperado e suspeito preso.');
    if (b.caiu) return this.acaba('ok', 1, 'Carro recuperado, mas o suspeito saiu ferido.');
    this.texto = b.rendido ? 'Chegue perto e algeme' : 'Ele correu a pé! Pegue na mão';
    if (meu && d < 30 && !b.rendido) this.texto = 'Ele correu a pé! Desça e pegue na mão';
    this.sumido = d > 70 ? this.sumido + dt : 0;
    if (this.sumido > 5) (b.fim(), this.acaba('ok', 1, 'O carro foi recuperado, mas ele fugiu a pé.'));
  }
  get sumiu(): boolean {
    const v = this.v;
    return super.sumiu && (!v || this.w.transito.escondido(v.position.x, v.position.z));
  }
  larga(): void {
    super.larga();
    const v = this.v;
    this.v = this.g = null;
    if (v) this.w.garage.tira(v);
  }
}

/** Bando armado: o trabalho grande, com o parceiro do lado. */
export class Operacao extends Ocorrencia {
  readonly nome: string;
  readonly radio: string;
  private falou = false;
  private quantos: number;

  constructor(c: Comando, onde: P2) {
    super(c, onde);
    this.quantos = [2, 2, 3, 4][c.cargo];
    this.nome = this.quantos > 2 ? 'Operação' : 'Bando armado';
    this.radio = `${this.quantos} pessoas ARMADAS assaltando na ${c.w.rotas.rua(onde.x, onde.z)}. Vá com o seu parceiro!`;
    this.aparece = 70;
  }
  protected monta(): void {
    for (let i = 0; i < this.quantos; i++) {
      const p = pontoLivre(this.w.crime, this.onde, i ? 2 : 0, 4 + i * 1.5, true) ?? { x: this.onde.x + i, z: this.onde.z };
      const b = this.bandido('Suspeito', p, Math.random() * 6.28, 45);
      b.m.pega('pistola');
      b.m.para(Math.random() * 6.28);
      this.comAlgema(b);
    }
  }
  protected passo(): void {
    const { w } = this;
    const ativos = this.bandidos.filter((b) => !b.resolvido);
    const perto = ativos.sort((a, b) => Number(a.rendido) - Number(b.rendido) || this.longe(a) - this.longe(b))[0];
    if (!perto) {
      const presos = this.bandidos.filter((b) => b.preso).length;
      return this.acaba('ok', 3, `O bando acabou. ${presos ? `${presos} ${presos > 1 ? 'presos' : 'preso'}` : 'Todos feridos, a ambulância vem aí'}.`);
    }
    this.alvo = perto;
    const d = this.longe(perto);
    const faltam = `${ativos.length} de ${this.quantos}`;
    this.urgente = ativos.some((b) => b.armado) && this.falou;
    if (!this.falou) {
      this.texto = 'Eles estão armados. Chegue com cuidado';
      const e = w.ctx.player.feet();
      const ferido = ativos.some((b) => b.m.vida < 45) || ativos.length < this.quantos;
      if (!ferido && !(d < 22 && w.crime.policia.livre(perto.x, perto.m.q.y + 1.4, perto.z, e.x, e.y + 1.3, e.z)) && d > 7) return;
      this.falou = true;
      w.ctx.hud.toast('Você: "POLÍCIA! Todo mundo no chão!"', 3);
      w.ctx.audio.oneShot('apito', w.ctx.player.position);
      ativos.forEach((b, i) => (i && Math.random() < SE_ENTREGA[this.c.cargo] * 0.6 ? b.rende() : b.atira()));
      return;
    }
    // (sobrou um só e levou tiro: costuma desistir)
    for (const b of ativos) if (b.armado && ativos.filter((q) => q.armado).length === 1 && this.quantos > 1 && b.m.vida < 25) b.rende();
    this.texto = perto.rendido ? `Chegue perto e algeme (${faltam})` : `Proteja-se e atire (${faltam})`;
    if (d > 130) this.acaba('ruim', 1, 'Você saiu da operação, e o bando foi embora.');
  }
}

/** A viatura, o parceiro e os chamados de quem patrulha de carro. */
export class Patrulha implements Dupla {
  viatura: Vehicle | null = null;
  parceiro: Membro | null = null;
  readonly blitz: Blitz;
  private modo: Modo | null = null;
  private fila: string[] = [];
  private entra = 0;
  /** Quem joga já dirigiu desde que o parceiro entrou. */
  private rodou = false;
  /** Veículos e gente de serviços acabados, que somem sem ninguém ver. */
  private sobras: ((dt: number) => boolean)[] = [];
  /** Quem vai junto hoje. */
  quem: () => { nome: string; look: Look } = () => ({ nome: 'Soldado Jonas', look: farda() });
  /** Para os testes: o próximo chamado. */
  quer: string | null = null;

  constructor(private w: Mundo, private c: Comando) {
    this.blitz = new Blitz(w, c);
  }
  /** Uma vaga na beira da rua, perto de quem joga. */
  private vaga(): P2 & { rumo: number } {
    const { data } = this.w.city;
    const e = this.w.ctx.player.position;
    for (let r = 4; r < 120; r += 3) for (let a = 0; a < 6.28; a += 0.5) {
      const h = data.viaAt(e.x + Math.sin(a) * r, e.z + Math.cos(a) * r);
      if (!h || h.via.pista < 5 || !trechoLimpo(h.via, h.s, 6)) continue;
      const p = naVia(h.via, h.s, h.via.pista / 2 - 1.1);
      const q = naVia(h.via, h.s, -(h.via.pista / 2 - 1.1));
      const l = Math.hypot(p.x - e.x, p.z - e.z) < Math.hypot(q.x - e.x, q.z - e.z) ? 1 : -1;
      const m = l > 0 ? p : q;
      if (!this.w.transito.vago(m.x, m.z, 5) || Math.abs(data.pisoEm(m.x, m.z) - e.y) > 5) continue;
      return { x: m.x, z: m.z, rumo: Math.atan2(p.dx * l, p.dz * l) };
    }
    const r = this.w.rotas.perto(e.x, e.z);
    return { x: r.x, z: r.z, rumo: 0 };
  }
  comeca(modo: Modo): void {
    this.modo = modo;
    const { w } = this;
    if (modo === 'ronda') return;
    const q = this.quem();
    const e = w.ctx.player.position;
    if (modo === 'viatura') {
      this.rodou = false;
      const p = this.vaga();
      this.viatura = veiculoDoServico(w, 'viatura', '#e8e5dc', p, p.rumo, true);
      this.parceiro = new Membro(w.crime, q.nome, 'rua', q.look, p.x - Math.sin(p.rumo) * 4, p.z - Math.cos(p.rumo) * 4, p.rumo, () => this.armados(), 130);
      this.parceiro.senta(this.viatura, 0);
      this.fila = ['roubo', ...['perseguicao', 'arma'].sort(() => Math.random() - 0.5), 'bando'];
      w.ctx.hud.toast(`${q.nome}: "A viatura está ali. Você dirige!"`, 5);
    } else {
      this.parceiro = new Membro(w.crime, q.nome, 'rua', q.look, e.x + 1.5, e.z, 0, () => this.armados(), 130);
      if (!this.blitz.comeca(this.parceiro)) this.modo = null;
    }
  }
  private armados(): Rival[] {
    const o = (this.c as unknown as { atual: Ocorrencia | null }).atual;
    return (o?.bandidos ?? []).filter((b) => b.armado).map((b) => ({ ...b.m.corpo, leva: (n, de) => b.m.leva(n, de, false) }));
  }
  aliados(): Rival[] {
    const m = this.parceiro;
    return m && !m.caiu && m.como !== 'carro' ? [{ ...m.corpo, leva: (n, de) => m.leva(n * 0.6, de, false) }] : [];
  }
  proxima(modo: Modo): Ocorrencia | null {
    if (modo === 'blitz') return this.blitz.proxima();
    if (modo !== 'viatura') return null;
    const { w, c } = this;
    const q = this.quer ?? this.fila[0];
    if (!q) return null;
    const p = achaLugar(w, 130, 290) ?? achaLugar(w, 80, 420);
    if (!p) return null;
    this.fila.shift();
    return q === 'perseguicao' ? new Perseguicao(c, p) : q === 'bando' ? new Operacao(c, p) : q === 'rixa' ? new Rixa(c, p) : new Assalto(c, p, q === 'arma', 62);
  }
  acaba(): void {
    const { w } = this;
    const [v, m] = [this.viatura, this.parceiro];
    this.viatura = this.parceiro = null;
    this.modo = null;
    this.blitz.acaba();
    w.transito.sirene = null;
    if (v) {
      if (v.driven) w.ctx.player.standUp();
      v.tranca = () => [{ label: 'Ver', run: () => w.ctx.hud.toast('O seu serviço acabou. Um colega já vem buscar a viatura.', 4) }];
      this.sobras.push(() => !v.driven && w.transito.escondido(v.position.x, v.position.z) && (m && m.como === 'carro' ? m.fim() : undefined, w.garage.tira(v), true));
    }
    if (m && !m.caiu) {
      if (m.como === 'carro') return;
      m.pega(null);
      m.vai({ x: m.q.x + 30, z: m.q.z + 20 }, 1.5);
      this.sobras.push((dt) => (m.update(dt), w.transito.escondido(m.q.x, m.q.z) && (m.fim(), true)));
    }
  }
  parou(): string {
    return this.modo === 'blitz' && this.blitz.largou ? 'Você foi embora e largou a blitz.' : this.modo === null ? 'Hoje não deu para montar a blitz.' : '';
  }
  passaSobras(dt: number): void {
    this.sobras = this.sobras.filter((f) => !f(dt));
    this.blitz.passaSobras(dt);
  }
  update(dt: number): void {
    const { w, viatura: v, parceiro: m } = this;
    if (this.modo === 'blitz') return this.blitz.update(dt);
    // a sirene abre caminho
    w.transito.sirene = v?.driven && v.sirene ? { x: v.position.x, z: v.position.z, rumo: v.heading } : null;
    if (!v || !m || m.caiu) return;
    m.update(dt);
    const e = w.ctx.player.position;
    if (m.como === 'carro') {
      this.rodou ||= v.driven;
      if (v.driven || !this.rodou || Math.abs(v.speed) > 0.8) return void (this.entra = 0);
      m.desce(0);
      this.rodou = false;
      return;
    }
    if (v.driven) {
      // entra correndo; se demorar, já está sentado
      this.entra += dt;
      if (this.entra < dt * 1.5) (m.pega(null), m.entraNoCarro(v, 0));
      else if (this.entra > 5 || Math.hypot(v.position.x - m.q.x, v.position.z - m.q.z) > 16) m.senta(v, 0);
      return;
    }
    this.entra = 0;
    const alvos = this.armados().filter((q) => Math.hypot(q.x - m.q.x, q.z - m.q.z) < 42);
    const avisou = this.calor(alvos.length > 0);
    if (avisou) {
      if (m.como !== 'luta') m.luta('pistola');
      return;
    }
    if (m.como === 'luta') (m.pega(null), m.para(m.q.a.yaw));
    const d = Math.hypot(e.x - m.q.x, e.z - m.q.z);
    if (d > 5 && m.como !== 'vai') m.vai({ x: e.x - (e.x - m.q.x) / d * 2.5, z: e.z - (e.z - m.q.z) / d * 2.5 }, d > 9 ? 4.6 : 2.2, 1);
  }
  /** O parceiro só atira depois que o outro lado ameaça de verdade. */
  private calor(tem: boolean): boolean {
    const o = (this.c as unknown as { atual: Ocorrencia | null }).atual;
    return tem && !!o?.bandidos.some((b: Bandido) => b.m.como === 'luta');
  }
}
