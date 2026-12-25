import * as THREE from 'three';
import type { Atleta } from './Atleta';
import { Jogo, limita, sorte, type Olho, type Resultado } from './Jogo';

/** Altura da rede e meia largura da quadra. */
const REDE = 2.3;
const FZ = 4.2;
const RAIO = 0.125;
interface Voo {
  de: [number, number, number];
  ate: [number, number, number];
  t: number;
  dura: number;
  alto: number;
  quem: Atleta | null;
  /** 1: recebe, 2: levanta, 3: ataca. */
  passo: number;
  lado: 0 | 1;
  /** Quanto custa pegar (0 a 1). */
  forte: number;
}
const CASA: [number, number][] = [[-4.4, 1.5], [-1.6, -0.4], [-4.4, -2.3]];

/** Vôlei de três contra três: recebe, levanta e corta. Até 5 pontos. */
export class Volei extends Jogo {
  readonly meio: [number, number] = [-22.5, -37.3];
  private malha!: THREE.Mesh;
  private meu!: THREE.Mesh;
  private alvo!: THREE.Mesh;
  private aperto!: THREE.Mesh;
  voo: Voo | null = null;
  pontos: [number, number] = [0, 0];
  private saca: 0 | 1 = 0;
  /** Medindo a força do saque do jogador. */
  sacando = false;
  forca = 0;
  private para = 0;
  private bateu = -9;
  private largou = false;
  private cortadas = 0;
  private perfeitas = 0;
  private maior = 0;
  private rali = 0;
  private bola3 = { u: 0, y: 1, w: 0 };

  monta(): void {
    this.entra(null, 'Você', 0);
    for (const l of [0, 0, 1, 1, 1] as const) this.colega(this.gente.length - 1, l);
    this.rede();
    this.malha = this.bola(RAIO, '#fff6d8', '#3f7fc0');
    this.meu = this.anel(0.42, '#ffcf3a');
    this.alvo = this.anel(0.55, '#ffffff');
    this.aperto = this.anel(0.55, '#ff9a3a');
    this.saque(0);
  }
  private rede(): void {
    const l: number[] = [];
    const [a, b, h] = [REDE - 0.95, REDE, FZ + 0.5];
    for (let i = 0; i <= 47; i++) l.push(0, a, -h + (i * 2 * h) / 47, 0, b, -h + (i * 2 * h) / 47);
    for (let i = 0; i <= 7; i++) l.push(0, a + ((b - a) * i) / 7, -h, 0, a + ((b - a) * i) / 7, h);
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(l, 3));
    this.leva(this.coisa(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#d8dcdc' }))), 0, 0, 0);
    const branco = new THREE.MeshLambertMaterial({ color: '#f6f6f0' });
    for (const y of [a, b]) this.leva(this.coisa(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.07, 2 * h), branco.clone())), 0, y, 0);
    for (const s of [-1, 1]) this.leva(this.coisa(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 2.42, 10), new THREE.MeshLambertMaterial({ color: '#2f5fa0' }))), 0, 1.21, s * (h + 0.04));
  }

  private saque(lado: 0 | 1): void {
    this.saca = lado;
    this.voo = null;
    this.rali = 0;
    this.para = lado ? 1.4 : 0;
    this.sacando = !lado;
    this.forca = 0;
    this.bateu = -9;
    this.gente.forEach((a, i) => {
      const [u, w] = CASA[i % 3];
      const s = i < 3 ? 1 : -1;
      a.poe(u * s, w * s, (s * Math.PI) / 2);
      a.base = 'pronto';
    });
    const q = this.gente[lado ? 3 : 0];
    q.poe(lado ? 7.1 : -7.1, lado ? -1 : 1, lado ? -Math.PI / 2 : Math.PI / 2);
    q.base = 'bola';
    this.bola3 = { u: q.u + (lado ? -0.35 : 0.35), y: 1.2, w: q.w };
    this.c.tela.dica(lado ? 'Eles sacam. Corra para o círculo e bata quando os anéis se juntarem.' : 'Seu saque: aperte Sacar quando o ponto passar no verde.');
  }

  /** Solta a bola para um lugar. */
  private manda(de: Atleta, u: number, w: number, y: number, dura: number, alto: number, lado: 0 | 1, passo: number, forte: number, ninguem = false): void {
    const b = this.bola3;
    // (sempre por cima da rede)
    if (b.u * u < 0) {
      const k = b.u / (b.u - u);
      alto = Math.max(alto, (REDE + 0.22 - (b.y + (y - b.y) * k)) / (4 * k * (1 - k)));
    }
    let quem: Atleta | null = null;
    if (!ninguem) {
      const l = this.gente.filter((a) => a.lado === lado && (passo === 1 || a !== de));
      const tem = (a: Atleta) => Math.hypot(a.u - u, a.w - w) - (a === this.eu ? 1.3 : 0);
      if (passo === 1) {
        quem = l.reduce((a, c) => (tem(a) < tem(c) ? a : c));
        if (quem === this.eu && quem.longe({ u, w }) > 4.6 * dura + 0.6) quem = l.filter((a) => a !== this.eu).reduce((a, c) => (tem(a) < tem(c) ? a : c));
      } else if (passo === 2) quem = l.find((a) => a !== this.eu) ?? l[0];
      // quem corta: quase sempre é o jogador
      else quem = lado === 0 && l.includes(this.eu) && Math.random() < 0.85 ? this.eu : (l.find((a) => a !== this.eu) ?? l[0]);
    }
    this.voo = { de: [b.u, b.y, b.w], ate: [u, y, w], t: 0, dura, alto, quem, passo, lado, forte };
    this.bateu = -9;
    if (quem === this.eu) this.c.tela.dica(passo === 3 ? 'Corte! Aponte o lado com o direcional e bata na hora em que os anéis se juntam.' : 'É sua! Corra para o círculo e bata na hora certa.');
    this.c.som('bump');
  }

  protected passo(dt: number): void {
    const { tela } = this.c;
    tela.placar(...this.pontos);
    tela.tempo('Até 5');
    this.leva(this.meu, this.eu.u, 0.03, this.eu.w);
    const { x, y } = this.c.move();
    this.eu.qu = x * 4.3;
    this.eu.qw = -y * 4.3;
    const ataca = this.voo?.quem === this.eu && this.voo.passo === 3;
    tela.botao('a', this.sacando ? 'Sacar' : ataca ? 'Cortar' : 'Bater', this.sacando || this.voo?.quem === this.eu);
    tela.botao('b', 'Largadinha', ataca);
    if (this.sacando) this.doSaque(dt);
    else if (this.para > 0) {
      this.para -= dt;
      this.eu.qu = this.eu.qw = 0;
      if (this.para <= 0) {
        if (Math.max(...this.pontos) >= 5) return this.acaba();
        if (this.voo === null && this.saca === 1 && this.gente[3].base === 'bola') this.saqueDeles();
        else this.saque(this.saca);
      }
    }
    if (this.voo) this.voa(dt);
    for (const a of this.gente) {
      if (a.f) this.anda(a);
      a.u = a.lado ? limita(a.u, 0.45, 8.4) : limita(a.u, -8.4, -0.45);
      a.w = limita(a.w, -5.4, 6);
    }
    const b = this.bola3;
    this.poeBola(this.malha, b.u, b.y, b.w, dt * 4);
    const v = this.voo?.quem === this.eu ? this.voo : null;
    this.alvo.visible = this.aperto.visible = !!v;
    if (v) {
      const falta = Math.max(0, v.dura - v.t);
      this.leva(this.alvo, v.ate[0], 0.035, v.ate[2]);
      this.leva(this.aperto, v.ate[0], 0.04, v.ate[2]);
      this.aperto.scale.setScalar(1 + falta * 2.2);
    }
  }

  private doSaque(dt: number): void {
    const { tela } = this.c;
    this.eu.qu = 0;
    this.eu.qw *= 0.5;
    this.forca += dt * 0.85;
    const f = 1 - Math.abs((this.forca % 2) - 1);
    tela.regua({ nome: 'Força do saque', f, faixas: [[0.6, 0.82]] });
    this.bola3 = { u: this.eu.u + 0.35, y: 1.25, w: this.eu.w };
    // (demorou demais: saca assim mesmo)
    if (!tela.apertou('a') && this.forca < 9) return;
    this.sacando = false;
    tela.regua(null);
    this.eu.faz('saca');
    this.eu.base = 'pronto';
    this.bola3.y = 2.5;
    const alvoW = limita(-this.c.move().y * 3.2 || sorte(-2.6, 2.6), -3.6, 3.6);
    const bom = f >= 0.6 && f <= 0.82;
    if (f < 0.22) return this.naRede(0);
    if (f > 0.95) return this.manda(this.eu, 8.2, alvoW, RAIO, 1.3, 1.4, 1, 1, 0, true);
    if (bom) tela.grita('Saque forte!', '#9af0a0');
    this.manda(this.eu, bom ? 5.4 : 3 + f * 3, alvoW, 0.75, bom ? 1.05 : 1.5, bom ? 0.8 : 1.8, 1, 1, bom ? 0.42 : 0.1);
  }
  private saqueDeles(): void {
    const q = this.gente[3];
    q.faz('saca');
    q.base = 'pronto';
    this.bola3.y = 2.5;
    const fora = Math.random() < 0.1;
    this.manda(q, fora ? -7.8 : sorte(-5.6, -3), sorte(-3, 3), fora ? RAIO : 0.75, 1.75 - this.c.nivel * 0.09, 1.9, 0, 1, 0.1, fora);
    if (fora) this.c.tela.dica('Essa vai fora: deixa passar!');
  }
  private naRede(lado: 0 | 1): void {
    const b = this.bola3;
    this.voo = { de: [b.u, b.y, b.w], ate: [lado ? 0.2 : -0.2, 1.7, b.w * 0.5], t: 0, dura: 0.55, alto: 0.2, quem: null, passo: 1, lado, forte: 0 };
    this.c.tela.grita('Na rede!', lado ? '#9af0a0' : '#ffb0a0');
  }

  private voa(dt: number): void {
    const v = this.voo!;
    const { tela } = this.c;
    v.t += dt;
    if (v.quem === this.eu) {
      if (tela.apertou('a')) (this.bateu = v.t), (this.largou = false);
      if (tela.apertou('b') && v.passo === 3) (this.bateu = v.t), (this.largou = true);
    }
    const k = Math.min(1, v.t / v.dura);
    const l = (i: number) => v.de[i] + (v.ate[i] - v.de[i]) * k;
    this.bola3 = { u: l(0), y: l(1) + 4 * v.alto * k * (1 - k), w: l(2) };
    // sobe para cortar um pouco antes
    if (v.passo === 3 && v.quem && v.dura - v.t < 0.33 && v.quem.livre && (v.quem.f || this.bateu > 0) && v.quem.longe({ u: v.ate[0], w: v.ate[2] }) < 1.3) v.quem.faz('corta');
    if (k < 1) return;
    this.voo = null;
    this.chega(v);
  }

  /** De 0 (não chegou) a 1 (na hora certa). */
  private minha(v: Voo): number {
    if (this.eu.longe({ u: v.ate[0], w: v.ate[2] }) > 1.15) return 0;
    const e = v.dura - this.bateu;
    if (this.bateu < 0) return v.passo === 3 ? 0.2 : 0.3;
    return e < 0.24 ? 1 : e < 0.48 ? 0.65 : 0.3;
  }

  private chega(v: Voo): void {
    const { quem, lado, passo } = v;
    const n = this.c.nivel;
    const { tela } = this.c;
    if (!quem) return this.ponto(lado ? (v.ate[1] > 1 ? 0 : 1) : v.ate[1] > 1 ? 1 : 0);
    let q: number;
    if (quem === this.eu) {
      q = this.minha(v);
      if (q === 1) (this.perfeitas++, tela.grita(passo === 3 ? (this.largou ? 'Largadinha!' : 'CORTOU!') : 'Perfeito!', '#ffcf3a'));
      else if (q && q < 0.5 && this.bateu > 0) tela.grita('Cedo demais', '#ffd0a0');
      if (!q || (q <= 0.3 && passo === 1 && Math.random() < 0.12 + v.forte * 0.5)) return this.cai(v);
    } else {
      const longe = quem.longe({ u: v.ate[0], w: v.ate[2] });
      const pega = passo > 1 ? 0.97 : (lado ? 0.9 + n * 0.02 : 0.95) - v.forte * (lado ? 0.72 - n * 0.06 : 0.4) - Math.max(0, longe - 0.7) * 0.5;
      if (Math.random() > pega) return this.cai(v);
      q = 0.75;
    }
    this.rali++;
    this.maior = Math.max(this.maior, this.rali);
    const s = lado ? 1 : -1;
    if (passo === 1) {
      quem.faz('manchete');
      const torto = (1 - q) * 1.3;
      this.manda(quem, s * (1.5 + sorte(0, torto)), sorte(-1, 1) * (0.6 + torto), 2.0, 1.25, 2.3, lado, 2, 0);
    } else if (passo === 2) {
      quem.faz('toque');
      const w = quem.lado === 0 ? limita(this.eu.w * 0.6 + sorte(-1, 1), -2.6, 2.6) : sorte(-2.6, 2.6);
      this.manda(quem, s * 0.95, w, 2.75, 1.45, 1.9, lado, 3, 0);
    } else this.ataque(quem, q, lado);
  }

  private ataque(a: Atleta, q: number, lado: 0 | 1): void {
    const n = this.c.nivel;
    if (a === this.eu) {
      this.cortadas++;
      const { x, y } = this.c.move();
      const w = Math.abs(y) > 0.25 ? -y * 3.7 : sorte(-2.5, 2.5);
      if (this.largou) return this.manda(a, 1.5, limita(w, -3.4, 3.4), 0.6, 0.85, 1.1, 1, 1, q > 0.6 ? 0.62 : 0.15);
      if (q < 0.5) return this.manda(a, 3.5, w * 0.6, 0.75, 1.4, 1.5, 1, 1, 0.05);
      return this.manda(a, x > 0.3 ? 5.8 : x < -0.3 ? 2.7 : 4.4, w, 0.5, q === 1 ? 0.6 : 0.8, 0.1, 1, 1, q === 1 ? 0.85 : 0.5);
    }
    if (lado === 0) return this.manda(a, sorte(3, 5.6), sorte(-3, 3), 0.6, 0.85, 0.2, 1, 1, 0.5);
    if (Math.random() < 0.13 - n * 0.015) return Math.random() < 0.5 ? this.naRede(1) : (this.c.tela.dica('Essa vai fora!'), this.manda(a, -7.7, sorte(-3, 3), RAIO, 1, 0.3, 0, 1, 0, true));
    a.faz('corta');
    this.manda(a, sorte(-5.6, -2.2), sorte(-3.2, 3.2), 0.6, 1.3 - n * 0.08, 0.6, 0, 1, 0.3 + n * 0.06);
  }

  /** Não deu: a bola escapa e bate no chão. */
  private cai(v: Voo): void {
    if (v.passo === 3 && v.quem === this.eu) this.c.tela.grita('Passou da hora', '#ffb0a0');
    if (v.quem && v.quem.f) v.quem.faz('manchete');
    this.ponto(v.lado ? 0 : 1);
  }
  private ponto(l: 0 | 1): void {
    this.pontos[l]++;
    this.c.som(l ? 'erro' : 'estrela');
    this.c.tela.placar(...this.pontos);
    this.c.tela.grita(l ? 'Ponto deles' : 'PONTO NOSSO!', l ? '#ffb0a0' : '#ffcf3a');
    for (const a of this.gente) a.faz(a.lado === l ? 'festeja' : 'triste');
    this.bola3.y = RAIO;
    this.saca = l;
    this.gente[3].base = 'pronto';
    this.para = 1.9;
  }

  private anda(a: Atleta): void {
    const v = this.voo;
    a.olha = Math.atan2(this.bola3.u - a.u, this.bola3.w - a.w);
    if (this.para > 0 || this.sacando) return void (a.qu = a.qw = 0);
    const vel = a.lado ? 3 + this.c.nivel * 0.22 : 3.9;
    if (v?.quem === a) return void a.vai(v.ate[0] + (a.lado ? 0.15 : -0.15), v.ate[2], vel, 0.05);
    const i = this.gente.indexOf(a) % 3;
    const s = a.lado ? -1 : 1;
    const ataque = v && v.lado === a.lado && v.passo > 1 ? 1.4 : 0;
    a.vai(CASA[i][0] * s + s * ataque, CASA[i][1] * s, vel * 0.8, 0.25);
  }
  protected olho(): Olho {
    // (em pé, a câmera acompanha o jogador e a bola)
    const u = this.emPe ? limita(this.bola3.u * 0.45 + this.eu.u * 0.45 + 0.8, -5, 4) : this.bola3.u * 0.22;
    return { pos: [u - 1.2, 5.2, 8], alvo: [u - 0.6, 0.9, -0.5], lente: 60 };
  }
  conta(): Resultado {
    const [a, b] = this.pontos;
    return { estrelas: a > b ? (b <= 3 ? 3 : 2) : a >= 3 ? 2 : a ? 1 : 0, venceu: a > b, linhas: [['Placar', `${a} × ${b}`], ['Cortadas', String(this.cortadas)], ['Toques perfeitos', String(this.perfeitas)], ['Rali mais comprido', `${this.maior} toques`]] };
  }
}
