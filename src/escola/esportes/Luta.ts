import type * as THREE from 'three';
import type { Atleta, Gesto } from './Atleta';
import { Jogo, limita, sorte, type Olho, type Resultado } from './Jogo';

/** Cada golpe tem uma resposta certa: defender, pular ou abaixar. */
export const GOLPES: { g: Gesto; nome: string; botao: 'b' | 'c' | 'd'; cor: string; faz: Gesto }[] = [
  { g: 'soco', nome: 'SOCO', botao: 'b', cor: '#5fb4ff', faz: 'bloqueia' },
  { g: 'rasteira', nome: 'RASTEIRA', botao: 'c', cor: '#9af0a0', faz: 'pula' },
  { g: 'martelo', nome: 'CHUTE ALTO', botao: 'd', cor: '#ff9a5a', faz: 'abaixa' },
];
const ALCANCE = 1.75;

/** Treino no tatame: ler o golpe, responder do jeito certo e contra-atacar. Até 5 pontos. */
export class Luta extends Jogo {
  readonly meio: [number, number] = [-30.6, -23.9];
  private rival!: Atleta;
  pontos: [number, number] = [0, 0];
  folego = 1;
  /** O golpe que vem: qual, quanto falta e a resposta do jogador. */
  vem: { i: number; t: number; aviso: number; finta: number } | null = null;
  private resposta: { botao: string; t: number } | null = null;
  /** Tempo em que o rival está aberto para o contra-ataque (s). */
  aberto = 0;
  private espera = 2.2;
  private para = 1.8;
  private resta = 100;
  private seguidas = 0;
  private defesas = 0;
  private meuGolpe = 0;
  private chao!: THREE.Mesh;

  monta(): void {
    const eu = this.entra(null, 'Você', 0);
    // o adversário fica mais duro com o nível: o segundo da lista em diante são os lutadores
    this.rival = this.entra(this.c.colegas[0].f, this.c.colegas[0].nome, 1);
    eu.poe(-0.75, 0, Math.PI / 2);
    this.rival.poe(0.75, 0, -Math.PI / 2);
    for (const a of this.gente) (a.base = 'guarda'), a.faz('cumprimenta');
    this.chao = this.anel(0.5, '#ffffff');
    this.c.tela.dica('Olhe o golpe que ele prepara e responda com o botão certo.');
  }
  protected passo(dt: number): void {
    const { tela, som } = this.c;
    const { eu, rival } = this;
    const n = this.c.nivel;
    tela.placar(...this.pontos);
    tela.barras([{ nome: 'Fôlego', f: this.folego, cor: '#5fd07a' }]);
    this.folego = Math.min(1, this.folego + dt * 0.14);
    const { x, y } = this.c.move();
    eu.qu = x * 1.7;
    eu.qw = -y * 1.7;
    const olha = Math.atan2(rival.u - eu.u, rival.w - eu.w);
    eu.olha = olha;
    rival.olha = olha + Math.PI;
    this.leva(this.chao, rival.u, 0.07, rival.w);
    this.chao.visible = !!this.vem || this.aberto > 0;
    if (this.para > 0) {
      this.para -= dt;
      eu.qu = eu.qw = rival.qu = rival.qw = 0;
      tela.brilha(null);
      if (this.para <= 0 && (Math.max(...this.pontos) >= 5 || this.resta <= 0)) this.acaba();
      return;
    }
    this.resta = Math.max(0, this.resta - dt);
    tela.tempo(`${Math.floor(this.resta / 60)}:${String(Math.floor(this.resta % 60)).padStart(2, '0')}`);
    if (!this.resta) {
      som('bip');
      tela.grita('Fim do treino');
      this.termina();
      return;
    }
    // ele procura ficar na distância do golpe
    const d = eu.longe(rival);
    const k = d > 1.45 ? 1 : d < 1.15 ? -1 : 0;
    const [du, dw] = [(eu.u - rival.u) / (d || 1), (eu.w - rival.w) / (d || 1)];
    const v = this.aberto > 0 ? 0 : (1.05 + n * 0.1) * k;
    rival.qu = du * v - dw * Math.sin(rival.t * 0.7) * 0.35;
    rival.qw = dw * v + du * Math.sin(rival.t * 0.7) * 0.35;
    if (d < 0.8) (eu.u -= (0.8 - d) * -du), (eu.w -= (0.8 - d) * -dw);
    for (const a of this.gente) (a.u = limita(a.u, -3.5, 3.5)), (a.w = limita(a.w, -2.9, 2.6));

    this.meus(d);
    if (this.para > 0) return;
    if (this.aberto > 0) {
      this.aberto -= dt;
      this.chao.scale.setScalar(1 + Math.sin(this.tempo * 18) * 0.12);
      (this.chao.material as THREE.MeshBasicMaterial).color.set('#ffcf3a');
      tela.brilha('a');
      if (this.aberto <= 0) (tela.brilha(null), (this.seguidas = 0));
      return;
    }
    if (!this.vem) {
      if ((this.espera -= dt) > 0 || d > 1.7) return;
      const i = Math.floor(Math.random() * 3);
      const aviso = 1.25 - n * 0.095;
      this.vem = { i, t: 0, aviso, finta: n >= 3 && Math.random() < 0.12 * (n - 1) ? aviso * 0.42 : 9 };
      this.anuncia();
    }
    const g = this.vem!;
    g.t += dt;
    if (g.t > g.finta) {
      g.finta = 9;
      g.i = (g.i + 1 + Math.floor(Math.random() * 2)) % 3;
      this.resposta = null;
      this.anuncia();
    }
    rival.arma = { g: GOLPES[g.i].g, k: Math.min(1, g.t / (g.aviso * 0.6)) };
    this.chao.scale.setScalar(1 + (1 - g.t / g.aviso) * 1.3);
    if (g.t < g.aviso) return;
    // o golpe sai
    this.vem = null;
    rival.arma = null;
    const q = GOLPES[g.i];
    rival.faz(q.g);
    tela.brilha(null);
    this.espera = sorte(0.55, 1.5) - n * 0.07;
    const r = this.resposta;
    this.resposta = null;
    if (d > ALCANCE + 0.15) return tela.grita('Esquivou!', '#9af0a0');
    if (r && r.botao === q.botao && g.t - r.t < 0.75) {
      this.defesas++;
      this.seguidas++;
      som('click');
      eu.faz(q.faz);
      this.aberto = 1.15 - n * 0.08;
      tela.grita(this.seguidas > 2 ? 'Que defesa! AGORA!' : 'AGORA!', '#ffcf3a');
      return;
    }
    this.seguidas = 0;
    this.ponto(1, r ? 'Botão errado' : 'Levou o toque');
  }
  private anuncia(): void {
    const { tela, som, nivel } = this.c;
    const q = GOLPES[this.vem!.i];
    (this.chao.material as THREE.MeshBasicMaterial).color.set(q.cor);
    // com experiência, o nome some: só resta o jeito do corpo e a cor no chão
    if (nivel < 4) tela.grita(q.nome, q.cor);
    tela.brilha(nivel < 3 ? q.botao : null);
    som('click');
  }

  private meus(d: number): void {
    const { tela } = this.c;
    const { eu, rival } = this;
    for (const b of ['b', 'c', 'd'] as const) if (tela.apertou(b) && eu.livre) {
      if (this.vem) this.resposta ??= { botao: b, t: this.vem.t };
      eu.faz(GOLPES.find((q) => q.botao === b)!.faz);
    }
    if (!tela.apertou('a') || !eu.livre) return;
    const g = (['soco', 'pe', 'martelo', 'rasteira'] as const)[this.meuGolpe++ % 4];
    if (this.folego < 0.2) return tela.grita('Sem fôlego', '#ffb0a0');
    this.folego -= 0.2;
    eu.faz(g);
    if (d > ALCANCE) return tela.grita('Longe demais', '#ffd0a0');
    if (this.aberto > 0) {
      this.aberto = 0;
      return this.ponto(0, this.seguidas > 2 ? 'IPPON!' : 'Ponto seu!');
    }
    if (this.vem) return; // (atacar no meio do golpe dele não protege)
    if (Math.random() < 0.3 - this.c.nivel * 0.045) return this.ponto(0, 'Entrou!');
    rival.faz('bloqueia');
    this.espera = Math.min(this.espera, 0.25);
    this.c.som('bump');
  }
  private ponto(l: 0 | 1, t: string): void {
    const { tela, som } = this.c;
    this.pontos[l]++;
    tela.placar(...this.pontos);
    tela.grita(t, l ? '#ffb0a0' : '#ffcf3a');
    tela.brilha(null);
    som(l ? 'bump' : 'estrela');
    const q = l ? this.eu : this.rival;
    q.faz('leva');
    q.vu += (l ? this.eu.u - this.rival.u : this.rival.u - this.eu.u) * 1.6;
    this.vem = null;
    this.rival.arma = null;
    this.resposta = null;
    this.aberto = 0;
    this.espera = 1.1;
    this.para = 1.05;
    if (Math.max(...this.pontos) >= 5) this.termina();
  }
  private termina(): void {
    this.para = 2;
    this.vem = null;
    this.rival.arma = null;
    if (Math.max(...this.pontos) < 5) for (const a of this.gente) a.faz('cumprimenta');
  }
  protected olho(): Olho {
    const [u, w] = [(this.eu.u + this.rival.u) / 2, (this.eu.w + this.rival.w) / 2];
    return { pos: [u * 0.6, 1.95, Math.min(4.5, w + 4.1)], alvo: [u, 0.95, w], lente: 50 };
  }
  conta(): Resultado {
    const [a, b] = this.pontos;
    return { estrelas: a > b ? (b <= 3 ? 3 : 2) : a === b || a >= 3 ? 2 : a ? 1 : 0, venceu: a > b, linhas: [['Placar', `${a} × ${b}`], ['Golpes defendidos', String(this.defesas)]] };
  }
}
