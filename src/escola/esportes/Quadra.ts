import * as THREE from 'three';
import type { Atleta } from './Atleta';
import { Jogo, limita, sorte, type Olho, type Resultado } from './Jogo';

export const HX = 10.2;
export const HZ = 5.4;
const MEIO: [number, number] = [-22.5, -37.3];

/** O que o futebol e o basquete têm em comum: a bola com dono, tomar, passar e correr atrás. */
export abstract class ComBola extends Jogo {
  readonly meio: [number, number] = MEIO;
  /** Meia medida do lugar (m): comprido e largo. */
  protected hx = HX;
  protected hz = HZ;
  dono: Atleta | null = null;
  readonly b = { u: 0, y: 0.12, w: 0, vu: 0, vy: 0, vw: 0 };
  protected malha!: THREE.Mesh;
  protected meu!: THREE.Mesh;
  gols: [number, number] = [0, 0];
  /** Parado para recomeçar (s). */
  para = 0;
  protected resta = 90;
  /** Quem acabou de soltar a bola não pega de novo na mesma hora. */
  protected soltou: Atleta | null = null;
  protected soltouT = 0;
  protected quem(lado: 0 | 1): Atleta[] {
    return this.gente.filter((a) => a.lado === lado && a.base !== 'senta' && a.base !== 'parado');
  }
  protected perto(l: Atleta[], p: { u: number; w: number }): Atleta {
    return l.reduce((a, b) => (a.longe(p) < b.longe(p) ? a : b));
  }
  protected anda(v: number): void {
    const { x, y } = this.c.move();
    this.eu.qu = x * v;
    this.eu.qw = -y * v;
  }
  protected solta(vu: number, vy: number, vw: number): void {
    this.soltou = this.dono;
    this.soltouT = 0.35;
    this.dono = null;
    Object.assign(this.b, { vu, vy, vw });
    this.c.som('bump');
  }
  /** Toque rasteiro ou por cima para um companheiro que está correndo. */
  protected passaPara(q: Atleta, v: number, sobe: number): void {
    const { b } = this;
    const t = Math.hypot(q.u - b.u, q.w - b.w) / v;
    const [du, dw] = [q.u + q.vu * t * 0.7 - b.u, q.w + q.vw * t * 0.7 - b.w];
    const d = Math.hypot(du, dw) || 1;
    this.solta((du / d) * v, sobe, (dw / d) * v);
  }
  protected limites(a: Atleta, u0 = -this.hx - 0.3, u1 = this.hx + 0.3): void {
    a.u = limita(a.u, u0, u1);
    a.w = limita(a.w, -this.hz - 0.4, this.hz + 0.6);
  }
  /** Ninguém atravessa ninguém. */
  protected afasta(): void {
    const l = this.gente;
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
      const [a, c] = [l[i], l[j]];
      const d = a.longe(c);
      if (d > 0.62 || d < 1e-3) continue;
      const k = (0.62 - d) / 2 / d;
      const [du, dw] = [(a.u - c.u) * k, (a.w - c.w) * k];
      a.u += du;
      a.w += dw;
      c.u -= du;
      c.w -= dw;
    }
  }
  protected relogio(dt: number): void {
    this.resta = Math.max(0, this.resta - dt);
    this.c.tela.tempo(`${Math.floor(Math.ceil(this.resta) / 60)}:${String(Math.ceil(this.resta) % 60).padStart(2, '0')}`);
  }
  protected marca(): void {
    this.leva(this.meu, this.eu.u, 0.03, this.eu.w);
  }
  conta(): Resultado {
    const [a, b] = this.gols;
    return { estrelas: a > b ? 3 : !a ? 0 : a === b ? 2 : 1, venceu: a > b, linhas: [['Placar', `${a} × ${b}`]] };
  }
}

/** Futsal de três contra três: dois na linha e um no gol. Dois minutos, ou quem fizer três. */
export class Futebol extends ComBola {
  private forca = -1;
  private chutou = 0;
  /** O goleiro só tem uma chance por chute. */
  private chute = { de: null as Atleta | null, visto: false };
  private meus = 0;
  tomadas = 0;

  /** Meia largura e altura do gol, pressa do jogo, gols que acabam a partida, tempo (s) e de que distância se arrisca. */
  protected trave = 1.45;
  protected travessao = 1.95;
  protected vel = 1;
  protected limite = 3;
  protected duracao = 100;
  protected arrisca = 5.6;
  /** Até onde o goleiro alcança (m), e o pique dos adversários: o de sempre, e o que cada nível põe. */
  protected alcance = 1.05;
  /** Chance de eu tomar a bola, e de cada goleiro (o meu e o deles) segurar o chute. */
  protected garra = 0.85;
  protected luva: [number, number] = [0.72, 0.44];
  protected pique: [number, number] = [3.05, 0.14];
  protected get n(): number { return this.gente.length / 2; }
  /** Para quem vai o meu passe, e quem está livre perto de `a`. */
  protected paraQuem(): Atleta { return this.gente[1]; }
  protected irmao(a: Atleta): Atleta { return this.quem(a.lado).find((q) => q !== a && !this.goleiro(q))!; }
  /** Sem a bola: onde se abrir para receber, e onde marcar. */
  protected abre(_a: Atleta, dir: number): [number, number] {
    return [limita(this.b.u + dir * 2.6, -this.hx + 1.5, this.hx - 1.8), this.dono!.w > 0 ? -2.6 : 2.6];
  }
  protected marcando(a: Atleta, dir: number): [number, number] {
    const rival = this.perto(this.quem(a.lado ? 0 : 1).filter((q) => !this.goleiro(q) && q !== this.dono), a) ?? a;
    return [rival.u - dir * 1.4, rival.w * 0.85];
  }
  /** É ele quem vai atrás da bola? */
  protected cacador(a: Atleta, time: Atleta[]): boolean {
    return time.length < 2 || this.perto(time, this.b) === a || (a.lado === 0 && this.eu.longe(this.b) > 2.6);
  }
  /** O relógio zerou: acaba mesmo? */
  protected termina(): boolean { return true; }

  monta(): void {
    this.entra(null, 'Você', 0);
    this.escala();
    this.malha = this.bola(0.12, '#f7f5ec', '#23272b');
    this.meu = this.anel(0.42, '#ffcf3a');
    this.resta = this.duracao;
    this.saida(0);
    this.c.tela.dica('Leve a bola até o gol da direita. Segure Chutar para bater mais forte.');
  }
  protected escala(): void {
    for (const l of [0, 0, 1, 1, 1] as const) this.colega(this.gente.length - 1, l);
  }
  private get golMeu(): Atleta { return this.gente[this.n - 1]; }
  private get golDeles(): Atleta { return this.gente[2 * this.n - 1]; }
  protected goleiro(a: Atleta): boolean { return a === this.golMeu || a === this.golDeles; }

  /** Onde cada um fica na saída de bola: o meu time e depois o deles, com o goleiro por último. */
  protected formacao(lado: 0 | 1): [number, number][] {
    const L: [number, number][] = [[-0.7, 0], [-3.2, -2.2], [-this.hx + 0.4, 0], [1.6, 1.2], [4, -2], [this.hx - 0.4, 0]];
    if (lado === 1) (L[0] = [-2, 1.4]), (L[3] = [0.6, 0]);
    return L;
  }
  private saida(lado: 0 | 1): void {
    const L = this.formacao(lado);
    this.gente.forEach((a, i) => a.poe(L[i][0], L[i][1], i < this.n ? Math.PI / 2 : -Math.PI / 2));
    this.pega(this.gente[lado ? this.n : 0]);
    this.para = 0.9;
    this.forca = -1;
  }
  private pega(a: Atleta): void {
    this.dono = a;
    a.pensa = 0;
    a.espera = 0.5;
    this.chute.de = null;
  }

  private bate(a: Atleta, alvoW: number, f: number): void {
    const g = a.lado ? -this.hx : this.hx;
    const [du, dw] = [g - this.b.u, alvoW - this.b.w];
    const d = Math.hypot(du, dw) || 1;
    const v = (8 + 8 * f) * (0.4 + 0.6 * this.vel);
    a.faz('chuta');
    this.solta((du / d) * v, 0.8 + 3.1 * f * f, (dw / d) * v);
    this.chute = { de: a, visto: false };
  }

  protected passo(dt: number): void {
    const { tela, som } = this.c;
    tela.placar(...this.gols);
    this.marca();
    if (this.para > 0) {
      this.para -= dt;
      for (const a of this.gente) a.qu = a.qw = 0;
      this.carrega(dt, false);
      if (this.para <= 0 && ((this.resta <= 0 && this.termina()) || Math.max(...this.gols) >= this.limite)) this.acaba();
      return;
    }
    this.relogio(dt);
    this.soltouT -= dt;
    this.chutou -= dt;
    this.anda((this.dono === this.eu ? 3.9 : 4.5) * this.vel);
    this.controla(dt);
    for (const a of this.gente) if (a.f) this.joga(a, dt);
    for (const a of this.gente) this.limites(a);
    this.afasta();
    this.carrega(dt);
    if (this.resta <= 0 && this.termina()) {
      som('bip');
      tela.grita('FIM DE JOGO');
      this.para = 1.2;
    }
  }

  private controla(dt: number): void {
    const { tela } = this.c;
    const { eu, b } = this;
    const minha = this.dono === eu;
    const nossa = this.dono?.lado === 0;
    tela.botao('a', minha ? 'Chutar' : 'Tomar', minha || !nossa);
    tela.botao('b', minha ? 'Passar' : 'Pedir', minha || nossa);
    if (minha) {
      if (tela.apertou('a')) this.forca = 0;
      if (this.forca >= 0) {
        this.forca = Math.min(1, this.forca + dt * 1.5);
        tela.regua({ nome: 'Força', f: this.forca, faixas: [[0.45, 0.85]] });
        if (tela.soltou('a') || this.forca >= 1) {
          const { x, y } = this.c.move();
          const f = this.forca;
          this.forca = -1;
          tela.regua(null);
          const canto = Math.abs(y) > 0.25 ? -Math.sign(y) * (this.trave - 0.25) : sorte(-0.8, 0.8);
          // (chutar para trás é só tirar a bola dali)
          if (x < -0.5) (eu.faz('chuta'), this.solta(x * 11, 2, -y * 11));
          // forte demais, a bola perde a direção
          else this.bate(eu, canto + (f > 0.9 ? sorte(-0.9, 0.9) : 0), f);
        }
        return;
      }
      if (tela.apertou('b')) {
        eu.faz('chuta');
        this.passaPara(this.paraQuem(), 9 * this.vel, 0.6);
      }
      return;
    }
    if (this.forca >= 0) (this.forca = -1), tela.regua(null);
    if (tela.apertou('b') && nossa) this.dono!.pensa = 9;
    if (tela.apertou('a') && eu.espera <= 0 && !nossa) {
      eu.espera = 0.7;
      eu.faz('carrinho');
      const d = Math.hypot(b.u - eu.u, b.w - eu.w);
      if (d < 1.25 && this.dono && !this.goleiro(this.dono) && Math.random() < this.garra - this.c.nivel * 0.04) {
        this.dono.espera = 1;
        this.dono.faz('leva');
        this.pega(eu);
        this.tomadas++;
        this.c.som('bump');
        this.c.tela.grita('Tomou!', '#9af0a0');
      }
    }
  }

  private joga(a: Atleta, dt: number): void {
    const { b, dono } = this;
    const deles = a.lado === 1;
    const n = this.c.nivel;
    const dir = deles ? -1 : 1;
    const v = (deles ? this.pique[0] + n * this.pique[1] : 3.7) * this.vel;
    a.olha = Math.atan2(b.u - a.u, b.w - a.w);
    if (this.goleiro(a)) {
      if (dono === a) {
        a.qu = a.qw = 0;
        if ((a.pensa += dt) > 0.9) {
          a.faz('chuta');
          const l = this.quem(a.lado).filter((q) => q !== a);
          this.passaPara(l.sort((p, q) => this.livreDe(q) - this.livreDe(p))[0], 9 * this.vel, 2.2);
        }
        return;
      }
      const g = -dir * (this.hx - 0.45);
      const t = b.vu * dir < -2 ? Math.abs((g - b.u) / b.vu) : 0.25;
      a.vai(g, limita((dono ? b.w : b.w + b.vw * Math.min(0.8, t)) * (dono ? 0.5 : 1), -this.trave + 0.2, this.trave - 0.2), (deles ? 1.9 + n * 0.22 : 2.6) * this.vel, 0.05);
      return;
    }
    if (dono === a) {
      a.pensa += dt;
      const g = dir * this.hx;
      const dg = Math.hypot(g - a.u, a.w);
      const outros = this.quem(a.lado ? 0 : 1).filter((q) => !this.goleiro(q));
      const aperto = Math.min(...outros.map((q) => q.longe(a)));
      const irmao = this.irmao(a);
      const quer = irmao === this.eu && a.pensa > 8;
      if (quer || (a.pensa > 0.7 && aperto < 1.3 && dt * 2.2 > Math.random() && this.livreDe(irmao) > 1.4) || (irmao === this.eu && a.pensa > 1.6 && this.livreDe(irmao) > 1.6 && dt > Math.random())) {
        a.faz('chuta');
        return this.passaPara(irmao, 8.5 * this.vel, 0.6);
      }
      if (dg < this.arrisca && a.pensa > 0.5 && dt * (deles ? 1.1 + n * 0.25 : 1.2) > Math.random()) return this.bate(a, sorte(-this.trave + 0.1, this.trave - 0.1), sorte(0.35, deles ? 0.45 + n * 0.09 : 0.75));
      // foge de quem está na frente
      const f = this.perto(outros, a);
      const desvia = f.longe(a) < 2.2 && (f.u - a.u) * dir > 0 ? (a.w >= f.w ? 1 : -1) * 2.4 : 0;
      a.vai(a.u + dir * 3, limita(a.w * 0.75 + desvia, -this.hz + 0.6, this.hz - 0.6), v * 0.86);
      return;
    }
    const time = this.quem(a.lado).filter((q) => !this.goleiro(q));
    const nossa = dono?.lado === a.lado;
    // atrás da bola vai um só; o outro abre ou volta para marcar
    const vaiEm = !nossa && this.cacador(a, time);
    if (vaiEm) {
      const t = Math.min(0.5, a.longe(b) * 0.1);
      a.vai(b.u + b.vu * t, b.w + b.vw * t, v, 0.05);
      if (dono && a.espera <= 0 && a.longe(dono) < 0.95) {
        a.espera = deles ? 1.25 - n * 0.1 : 1.1;
        if (!this.goleiro(dono) && dono.espera <= 0 && Math.random() < (deles ? 0.26 + n * 0.045 : 0.3)) {
          a.faz('chuta');
          dono.espera = 0.8;
          this.pega(a);
          this.c.som('bump');
        }
      }
    } else if (nossa) {
      a.vai(...this.abre(a, dir), v * 0.9, 0.4);
    } else {
      a.vai(...this.marcando(a, dir), v * 0.9, 0.3);
    }
  }
  /** Espaço em volta de alguém (m). */
  private livreDe(a: Atleta): number {
    return Math.min(9, ...this.quem(a.lado ? 0 : 1).map((q) => q.longe(a)));
  }

  /** A bola: no pé do dono, ou rolando. */
  private carrega(dt: number, vale = true): void {
    const { b, dono } = this;
    if (dono) {
      const f = 0.36 + Math.max(0, Math.sin(dono.t * 9)) * 0.14 * Math.min(1, Math.hypot(dono.vu, dono.vw) / 2);
      const [u, w] = [dono.u + Math.sin(dono.yaw) * f, dono.w + Math.cos(dono.yaw) * f];
      const d = Math.hypot(u - b.u, w - b.w);
      const k = Math.min(1, dt * 18);
      b.u += (u - b.u) * k;
      b.w += (w - b.w) * k;
      b.y += (0.12 - b.y) * k;
      return this.poeBola(this.malha, b.u, b.y, b.w, d);
    }
    b.vy -= 9.8 * dt;
    const freio = b.y < 0.14 ? 1 - 0.75 * dt : 1 - 0.08 * dt;
    b.vu *= freio;
    b.vw *= freio;
    b.u += b.vu * dt;
    b.w += b.vw * dt;
    b.y += b.vy * dt;
    if (b.y < 0.12) (b.y = 0.12), (b.vy = Math.abs(b.vy) > 1.2 ? -b.vy * 0.5 : 0);
    if (vale) {
      if (Math.abs(b.w) > this.hz + 0.4) (b.w = Math.sign(b.w) * (this.hz + 0.4)), (b.vw *= -0.6);
      this.noGol();
      if (this.para <= 0) this.recebe();
    } else {
      if (Math.abs(b.w) > this.hz + 0.4) (b.w = Math.sign(b.w) * (this.hz + 0.4)), (b.vw *= -0.6);
      // a rede segura a bola, no fundo e dos lados
      if (Math.abs(b.u) > this.hx + 0.85) (b.u = Math.sign(b.u) * (this.hx + 0.85)), (b.vu *= -0.2), (b.vw *= 0.5);
      if (Math.abs(b.u) > this.hx && Math.abs(b.w) > this.trave - 0.12) (b.w = Math.sign(b.w) * (this.trave - 0.12)), (b.vw *= -0.3);
    }
    this.poeBola(this.malha, b.u, b.y, b.w, Math.hypot(b.vu, b.vw) * dt * 5);
  }
  private noGol(): void {
    const { b } = this;
    if (Math.abs(b.u) < this.hx) return;
    if (Math.abs(b.w) < this.trave && b.y < this.travessao) {
      const l = b.u > 0 ? 0 : 1;
      this.gols[l]++;
      if (!l && this.chute.de === this.eu) this.meus++;
      this.c.som(l ? 'erro' : 'estrela');
      this.c.tela.grita(l ? 'Gol deles...' : 'GOOOL!', l ? '#ffb0a0' : '#ffcf3a');
      this.c.tela.placar(...this.gols);
      for (const a of this.gente) a.faz(a.lado === l ? 'festeja' : 'triste');
      this.depois = l ? 0 : 1;
      this.para = 2.1;
      return;
    }
    // bateu na grade do fundo
    b.u = Math.sign(b.u) * this.hx;
    b.vu *= -0.55;
    this.chute.de = null;
    this.c.som('bump');
  }
  private depois: 0 | 1 | null = null;
  private recebe(): void {
    const { b } = this;
    const v = Math.hypot(b.vu, b.vw);
    for (const a of this.gente) {
      if (a === this.soltou && this.soltouT > 0) continue;
      const d = a.longe(b);
      if (this.goleiro(a)) {
        if (d > this.alcance || b.y > 2.1) continue;
        if (this.chute.de && this.chute.de.lado !== a.lado && !this.chute.visto && v > 5) {
          this.chute.visto = true;
          a.faz('defende');
          const n = this.c.nivel;
          const pega = (a.lado ? this.luva[1] + n * 0.07 : this.luva[0]) - Math.max(0, v - 10) * 0.045 - Math.max(0, d - 0.4) * (0.58 / this.alcance);
          if (Math.random() > pega) continue;
          this.c.tela.grita('Defendeu!', a.lado ? '#ffb0a0' : '#9af0a0');
        } else if (this.chute.visto && v > 5) continue;
        this.pega(a);
        return;
      }
      if (d < 0.55 && b.y < 1.1 && a.espera < 0.6) {
        // (chute forte de adversário passa por quem está de lado)
        if (v > 9 && a.lado !== this.soltou?.lado && Math.random() < 0.7) continue;
        this.pega(a);
        return;
      }
    }
  }
  override roda(dt: number): void {
    super.roda(dt);
    if (this.depois !== null && this.para < 0.25) {
      const l = this.depois;
      this.depois = null;
      if (Math.max(...this.gols) >= this.limite || (this.resta <= 0 && this.termina())) this.para = 0.2;
      else this.saida(l);
    }
  }
  protected olho(): Olho {
    const u = limita(this.b.u * 0.75, -5.6, 5.6);
    return { pos: [u, 5.6, 7.7], alvo: [u, 0.2, -0.6], lente: 58 };
  }
  override conta(): Resultado {
    const r = super.conta();
    r.linhas.push(['Seus gols', String(this.meus)], ['Bolas tomadas', String(this.tomadas)]);
    return r;
  }
}

const ARO = { u: HX - 0.03, y: 3.05, w: 0 };
/** Raio da linha de três pontos (o arco branco da quadra). */
const TRES = 4.1;

/** Basquete de meia quadra, dois contra dois, na mesma cesta: até 11 pontos. */
export class Basquete extends ComBola {
  ataque: 0 | 1 = 0;
  forca = -1;
  /** A faixa verde de agora. */
  faixa: [number, number] = [0.6, 0.8];
  private voo: { t: number; dura: number; de: [number, number, number]; cai: boolean; vale: number; quem: Atleta } | null = null;
  /** O adversário já subiu para arremessar: dá para dar o toco. */
  sobe: { a: Atleta; t: number } | null = null;
  private cestas = 0;
  /** Quanto tempo esta posse já dura (s): com 14 estoura. */
  private posse = 0;
  private tocos = 0;

  monta(): void {
    this.entra(null, 'Você', 0);
    for (const l of [0, 1, 1] as const) this.colega(this.gente.length - 1, l);
    this.malha = this.bola(0.125, '#d9702a', '#8a3f14');
    this.meu = this.anel(0.42, '#ffcf3a');
    this.resta = 100;
    this.saida(0);
  }
  private saida(lado: 0 | 1): void {
    this.ataque = lado;
    this.posse = 0;
    const at: [number, number][] = [[3, 1.2], [4.6, -3]];
    const de: [number, number][] = [[5.2, 0.8], [6.4, -2]];
    const l = lado ? [de[0], de[1], at[0], at[1]] : [at[0], at[1], de[0], de[1]];
    this.gente.forEach((a, i) => (a.poe(l[i][0], l[i][1], Math.PI / 2), (a.pensa = 0)));
    this.dono = this.gente[lado ? 2 : 0];
    this.voo = this.sobe = null;
    this.para = 0.8;
    this.forca = -1;
    this.c.tela.regua(null);
    this.c.tela.dica(lado ? 'Defesa: fique na frente dele e pule quando ele subir para arremessar.' : 'Ataque: segure Arremessar e solte no verde. De fora do arco vale 3.');
  }
  private aro(a: { u: number; w: number }): number {
    return Math.hypot(ARO.u - a.u, ARO.w - a.w);
  }
  private marcado(a: Atleta): number {
    return Math.min(9, ...this.quem(a.lado ? 0 : 1).map((q) => q.longe(a)));
  }

  arremessa(a: Atleta, cai: boolean): void {
    a.faz('arremessa');
    a.yaw = Math.atan2(ARO.u - a.u, ARO.w - a.w);
    const d = this.aro(a);
    this.voo = { t: -0.28, dura: 0.55 + d * 0.085, de: [a.u + Math.sin(a.yaw) * 0.25, 2.25, a.w + Math.cos(a.yaw) * 0.25], cai, vale: d > TRES ? 3 : 2, quem: a };
    this.forca = -1;
    this.c.tela.regua(null);
  }

  protected passo(dt: number): void {
    const { tela } = this.c;
    tela.placar(...this.gols);
    this.marca();
    for (const a of this.gente) a.base = a === this.dono && !this.voo ? 'bate' : 'pronto';
    if (this.para > 0) {
      this.para -= dt;
      for (const a of this.gente) a.qu = a.qw = 0;
      this.levaBola(dt);
      if (this.para <= 0) {
        if (this.resta <= 0 || Math.max(...this.gols) >= 11) return this.acaba();
        if (this.proximo !== null) this.saida(this.proximo), (this.proximo = null);
      }
      return;
    }
    this.relogio(dt);
    this.soltouT -= dt;
    if (!this.voo && !this.sobe && this.forca < 0 && (this.posse += dt) > 14) {
      tela.grita('Estourou o tempo!', this.ataque ? '#9af0a0' : '#ffb0a0');
      this.dono ??= this.gente[this.ataque ? 2 : 0];
      return this.vira(this.ataque ? 0 : 1);
    }
    if (this.ataque === 0 && this.posse > 9) tela.dica(`Arremesse! Faltam ${Math.ceil(14 - this.posse)} segundos.`);
    this.anda(this.dono === this.eu ? 3.7 : 4.4);
    this.controla(dt);
    for (const a of this.gente) if (a.f) this.joga(a, dt);
    for (const a of this.gente) this.limites(a, -0.5, HX - 0.5);
    this.afasta();
    this.levaBola(dt);
    if (this.resta <= 0 && !this.voo) {
      this.c.som('bip');
      tela.grita('FIM DE JOGO');
      this.para = 1.2;
    }
  }
  private proximo: 0 | 1 | null = null;

  private controla(dt: number): void {
    const { tela } = this.c;
    const { eu } = this;
    const minha = this.dono === eu;
    const nossa = this.ataque === 0;
    tela.botao('a', nossa ? 'Arremessar' : 'Pular', minha || !nossa);
    tela.botao('b', nossa ? (minha ? 'Passar' : 'Pedir') : 'Roubar', !this.voo);
    if (minha && !this.voo) {
      const d = this.aro(eu);
      const m = this.marcado(eu);
      // perto e livre, a faixa verde é larga
      const larga = limita(0.3 - d * 0.017 - (m < 1.2 ? 0.08 : 0) - this.c.nivel * 0.008, 0.1, 0.3);
      const c = limita(0.5 + d * 0.035, 0.5, 0.8);
      this.faixa = [c - larga / 2, c + larga / 2];
      if (tela.apertou('a')) this.forca = 0;
      if (this.forca >= 0) {
        eu.qu *= 0.25;
        eu.qw *= 0.25;
        this.forca = Math.min(1, this.forca + dt * 1.05);
        tela.regua({ nome: this.aro(eu) > TRES ? 'Vale 3' : 'Vale 2', f: this.forca, faixas: [this.faixa] });
        if (tela.soltou('a') || this.forca >= 1) {
          const e = Math.max(this.faixa[0] - this.forca, this.forca - this.faixa[1], 0);
          const cai = e <= 0 || (e < 0.08 && Math.random() < 0.35);
          const z = this.perto(this.quem(1), eu);
          this.arremessa(eu, cai);
          if (z.longe(eu) < 0.95 && Math.random() < 0.12 + this.c.nivel * 0.05) this.toco(z);
          else if (z.longe(eu) < 2) z.faz('salta');
        }
      } else if (tela.apertou('b')) {
        eu.faz('toque');
        this.passaPara(this.gente[1], 9, 1.6);
        this.b.y = 1.3;
      }
      return;
    }
    if (nossa) {
      if (tela.apertou('b') && this.dono === this.gente[1]) this.gente[1].pensa = 9;
      return;
    }
    if (tela.apertou('a') && eu.livre) {
      eu.faz('salta');
      const s = this.sobe;
      if (s && s.a.longe(eu) < 1.7) this.toco(eu);
    }
    if (tela.apertou('b') && eu.espera <= 0) {
      eu.espera = 0.8;
      eu.faz('soco');
      if (this.dono && !this.sobe && this.dono.longe(eu) < 1.2 && Math.random() < 0.42 - this.c.nivel * 0.03) {
        this.c.tela.grita('Roubou!', '#9af0a0');
        this.vira(0);
      }
    }
  }
  private toco(quem: Atleta): void {
    quem.faz('salta');
    this.voo = this.sobe = null;
    if (quem === this.eu) this.tocos++;
    this.c.tela.grita(quem.lado ? 'Levou um toco!' : 'TOCO!', quem.lado ? '#ffb0a0' : '#9af0a0');
    this.c.som('bump');
    this.vira(quem.lado);
  }
  /** A posse trocou: recomeça do meio da quadra. */
  private vira(lado: 0 | 1): void {
    this.dono = null;
    this.voo = this.sobe = null;
    this.forca = -1;
    this.c.tela.regua(null);
    Object.assign(this.b, { vu: -3, vy: 2.5, vw: sorte(-1.5, 1.5) });
    this.proximo = lado;
    this.para = 1;
  }

  private joga(a: Atleta, dt: number): void {
    const n = this.c.nivel;
    const deles = a.lado === 1;
    const v = deles ? 2.75 + n * 0.17 : 3.5;
    a.olha = Math.atan2(this.b.u - a.u, this.b.w - a.w);
    if (this.voo) return void a.vai(ARO.u - 1.6 - (deles ? 0.5 : 0), a.w * 0.6, v * 0.7, 0.3);
    if (this.dono === a) {
      a.pensa += dt;
      if (this.sobe?.a === a) {
        a.qu = a.qw = 0;
        this.sobe.t += dt;
        if (this.sobe.t > 0.62 - n * 0.045) {
          this.sobe = null;
          const m = this.marcado(a);
          this.arremessa(a, Math.random() < 0.52 + n * 0.045 - this.aro(a) * 0.035 - (m < 1.1 ? 0.24 : 0));
        }
        return;
      }
      const irmao = this.quem(a.lado).find((q) => q !== a)!;
      if (!deles && (a.pensa > 8 || (a.pensa > 1.8 && this.marcado(irmao) > 1.2 && dt * 1.5 > Math.random()))) {
        a.pensa = 0;
        a.faz('toque');
        this.b.y = 1.3;
        return this.passaPara(irmao, 9, 1.6);
      }
      if (this.aro(a) < (this.posse > 5 ? 8 : 5.4) && a.pensa > 1.3 && dt * (0.7 + this.posse * 0.22) > Math.random()) {
        if (deles) return void (this.sobe = { a, t: 0 }, (a.yaw = a.olha = Math.atan2(ARO.u - a.u, -a.w)));
        return this.arremessa(a, Math.random() < 0.55);
      }
      if (deles && a.pensa > 1 && this.marcado(a) < 1.1 && dt * 0.8 > Math.random()) {
        a.pensa = 0;
        a.faz('toque');
        this.b.y = 1.3;
        return this.passaPara(irmao, 9, 1.6);
      }
      const f = this.perto(this.quem(a.lado ? 0 : 1), a);
      const desvia = f.longe(a) < 1.8 ? (a.w > f.w ? 1 : -1) * 1.8 : Math.sin(a.t * 1.3) * 1.4;
      a.vai(Math.min(ARO.u - 1.8, a.u + 1.6), limita(a.w * 0.8 + desvia, -4.4, 4.4), v * 0.95, 0.2);
      return;
    }
    if (!this.dono) return void a.vai(this.b.u, this.b.w, v, 0.05);
    if (this.ataque === a.lado) {
      const w = this.dono.w > 0 ? -2.8 : 2.8;
      a.vai(6.2 + Math.sin(a.t * 0.8) * 1.5, w, v * 0.8, 0.4);
    } else {
      // marca o seu, entre ele e a cesta
      const meus = this.quem(a.lado);
      const alvo = this.quem(a.lado ? 0 : 1)[a.lado ? meus.indexOf(a) : this.eu.longe(this.dono) < 2.5 && this.dono === this.quem(1)[1] ? 0 : 1] ?? this.dono;
      const d = this.aro(alvo) || 1;
      const k = alvo === this.dono ? 1.05 : 1.7;
      a.vai(alvo.u + ((ARO.u - alvo.u) / d) * k, alvo.w + ((ARO.w - alvo.w) / d) * k, v, 0.12);
      if (alvo === this.dono && a.longe(alvo) < 0.85 && a.espera <= 0) {
        a.espera = 1.2;
        if (Math.random() < (deles ? 0.05 + n * 0.025 : 0.08)) {
          this.c.tela.grita(deles ? 'Roubaram a bola' : 'Boa! Bola nossa', deles ? '#ffb0a0' : '#9af0a0');
          this.vira(a.lado);
        }
      }
    }
  }

  private levaBola(dt: number): void {
    const { b, dono, voo } = this;
    if (voo) {
      voo.t += dt;
      const q = voo.quem;
      if (voo.t < 0) return this.poeBola(this.malha, (b.u = q.u + Math.sin(q.yaw) * 0.25), (b.y = 1.5 + (voo.t + 0.28) * 3 + q.y), (b.w = q.w + Math.cos(q.yaw) * 0.25));
      if (dono) (this.dono = null), this.c.som('click');
      const k = Math.min(1, voo.t / voo.dura);
      const torto = voo.cai ? 0 : 0.26;
      const alto = 1.1 + voo.dura * 0.9;
      b.u = voo.de[0] + (ARO.u - (voo.cai ? 0.02 : torto) - voo.de[0]) * k;
      b.w = voo.de[2] + (ARO.w + torto * 0.6 - voo.de[2]) * k;
      b.y = voo.de[1] + (ARO.y - voo.de[1]) * k + Math.sin(k * Math.PI) * alto * 0.75;
      this.poeBola(this.malha, b.u, b.y, b.w, dt * 6);
      if (k < 1) return;
      this.voo = null;
      if (voo.cai) {
        const l = q.lado;
        this.gols[l] += voo.vale;
        if (q === this.eu) this.cestas++;
        this.c.som(l ? 'erro' : 'estrela');
        this.c.tela.grita(l ? `Cesta deles (${voo.vale})` : voo.vale === 3 ? 'BOLA DE TRÊS!' : 'CESTA!', l ? '#ffb0a0' : '#ffcf3a');
        for (const a of this.gente) if (a.lado === l) a.faz('festeja');
        Object.assign(b, { vu: 0, vy: -1, vw: 0 });
        this.proximo = l ? 0 : 1;
        this.para = 1.6;
        return;
      }
      this.c.som('bump');
      Object.assign(b, { vu: sorte(-4.2, -1.8), vy: 2.2, vw: sorte(-2.6, 2.6) });
      this.soltou = null;
      return;
    }
    if (dono) {
      const f = this.forca >= 0 || this.sobe?.a === dono;
      const q = Math.abs(Math.sin(dono.t * 7.5));
      const lado = dono.yaw - 0.6;
      const [u, w] = [dono.u + Math.sin(f ? dono.yaw : lado) * 0.4, dono.w + Math.cos(f ? dono.yaw : lado) * 0.4];
      const k = Math.min(1, dt * 20);
      b.u += (u - b.u) * k;
      b.w += (w - b.w) * k;
      b.y = f ? 1.35 : 0.13 + q * 0.82;
      return this.poeBola(this.malha, b.u, b.y, b.w, dt * 4);
    }
    b.vy -= 9.8 * dt;
    b.u = limita(b.u + b.vu * dt, -1, HX - 0.2);
    b.w += b.vw * dt;
    b.y += b.vy * dt;
    if (b.y < 0.125) (b.y = 0.125), (b.vy = Math.abs(b.vy) * 0.72), (b.vu *= 0.86), (b.vw *= 0.86);
    if (Math.abs(b.w) > HZ + 0.4) (b.w = Math.sign(b.w) * (HZ + 0.4)), (b.vw *= -0.6);
    this.poeBola(this.malha, b.u, b.y, b.w, dt * 5);
    if (this.para > 0 || b.y > 2.2) return;
    const q = this.perto(this.gente.filter((a) => a !== this.soltou || this.soltouT <= 0), b);
    if (q.longe(b) > 0.7) return;
    q.pensa = 0;
    if (q.lado === this.ataque) this.dono = q;
    else {
      this.c.tela.grita(q.lado ? 'Rebote deles' : 'Rebote nosso!', q.lado ? '#ffb0a0' : '#9af0a0');
      this.dono = null;
      this.vira(q.lado);
    }
  }
  protected olho(): Olho {
    const u = limita(this.b.u, 3.6, 7.4);
    return { pos: [u - 1.2, 4.3, 7.9], alvo: [u + 0.3, 1.25, -0.6], lente: 56 };
  }
  override conta(): Resultado {
    const r = super.conta();
    r.linhas.push(['Suas cestas', String(this.cestas)], ['Tocos', String(this.tocos)]);
    return r;
  }
}
