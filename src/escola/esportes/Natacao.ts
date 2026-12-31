import * as THREE from 'three';
import { TANQUE } from '../planta';
import type { Atleta } from './Atleta';
import { Jogo, limita, sorte, type Olho, type Resultado } from './Jogo';

const [X0, Z0, X1, Z1] = TANQUE.r;
const MEIA = (X1 - X0) / 2;
const RAIA = (Z1 - Z0) / TANQUE.raias;
const NIVEL = -TANQUE.agua - 0.04;
/** Até onde o corpo vai antes de virar. */
const PAREDE = MEIA - 1;
export const VOLTAS = 4;
/** A raia do jogador (de longe para perto da câmera). */
const MINHA = 3;
interface Nado {
  a: Atleta;
  /** Quanto já nadou, a velocidade de agora e a de sempre (dos outros). */
  volta: number;
  v: number;
  passo: number;
  cansa: number;
  chegou: number;
}
const ORDEM = ['1º', '2º', '3º', '4º', '5º'];

/** Quatro voltas na piscina: braçada no ritmo, respirar e virar na parede. */
export class Natacao extends Jogo {
  readonly meio: [number, number] = [(X0 + X1) / 2, (Z0 + Z1) / 2];
  readonly raias: Nado[] = [];
  private espuma!: THREE.InstancedMesh;
  private meu!: THREE.Mesh;
  /** Contagem da largada (s) e a hora em que o apito toca. */
  private conta0 = 0;
  private largada = 3;
  private saiu = false;
  /** Fase do ritmo; em qual lado já bateu nesta ida. */
  fase = 0;
  private ladoFeito = -1;
  cadencia = 0.35;
  folego = 1;
  private queimou = 0;
  private impulso = 0;
  private descanso = 0;
  private certas = 0;
  private erradas = 0;
  private virou = -1;
  private vez = 0;

  private get eu2(): Nado {
    return this.raias[this.vez];
  }

  monta(): void {
    const n = Math.min(5, this.c.colegas.length + 1);
    let k = 0;
    for (let i = 0; i < 5; i++) {
      if (i !== MINHA && k >= n - 1) continue;
      const a = i === MINHA ? this.entra(null, 'Você', 0) : this.colega(k++, 1);
      a.poe(-MEIA - 0.5, (i + 0.5) * RAIA - (Z1 - Z0) / 2, Math.PI / 2);
      a.chao = 0.42;
      a.base = 'parado';
      if (i === MINHA) this.vez = this.raias.length;
      const v = 1.5 + this.c.nivel * 0.13 + sorte(-0.12, 0.12) + (k === 1 ? 0.1 : 0);
      this.raias.push({ a, volta: 0, v, passo: v, cansa: Math.random() * 6, chegou: 0 });
    }
    const g = new THREE.CircleGeometry(0.16, 8).rotateX(-Math.PI / 2);
    this.espuma = this.coisa(new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, depthWrite: false }), 60));
    this.espuma.frustumCulled = false;
    this.espuma.position.copy(this.c.p.em(this.meio[0], 0, this.meio[1]));
    this.meu = this.anel(0.62, '#ffcf3a');
    this.c.tela.dica('Espere o VAI! e aperte qualquer braço para mergulhar.');
  }

  protected passo(dt: number): void {
    const { tela, som } = this.c;
    const nadando = this.eu.base === 'nada' || this.eu.base === 'boia';
    this.leva(this.meu, this.eu.u, nadando ? -TANQUE.agua + 0.03 : this.eu.chao + 0.02, this.eu.w);
    if (!this.saiu) {
      const antes = Math.ceil(this.largada - this.conta0);
      this.conta0 += dt;
      const falta = Math.ceil(this.largada - this.conta0);
      if (falta !== antes) falta > 0 ? (tela.grita(String(falta)), som('bip')) : (tela.grita('VAI!', '#9af0a0'), som('estrela'));
      const quer = tela.apertou('a') || tela.apertou('b');
      if (quer && falta > 0 && this.queimou < 2) {
        this.queimou++;
        // queimou a largada: espera mais
        tela.grita('Queimou! Calma...', '#ffb0a0');
        this.conta0 = Math.min(this.conta0, 1.2);
        return;
      }
      if (falta <= 0 && (quer || this.conta0 > this.largada + 1.2)) {
        this.saiu = true;
        const demora = this.conta0 - this.largada;
        this.impulso = quer ? limita(1.5 - demora * 1.6, 0.3, 1.4) : 0;
        if (quer && demora < 0.35) tela.grita('Que largada!', '#ffcf3a');
        for (const r of this.raias) (r.a.base = 'mergulha'), (r.a.gt = 0);
        this.conta0 = 0;
        tela.dica('O ponto chegou no verde? Bata o braço daquele lado!');
      }
      return;
    }
    this.conta0 += dt;
    this.ritmo(dt);
    for (const r of this.raias) this.nada(r, dt);
    this.respinga();
    const lugar = this.lugar();
    const s = this.eu2.chegou || this.conta0;
    tela.tempo(`${s.toFixed(1).replace('.', ',')} s · ${ORDEM[lugar]} lugar · ${Math.min(VOLTAS, this.eu2.volta + 1)}ª volta de ${VOLTAS}`);
    tela.barras([{ nome: 'Fôlego', f: this.folego, cor: this.folego < 0.3 ? '#ff6a4a' : '#5fc4f0' }, { nome: 'Ritmo', f: this.cadencia, cor: '#ffcf3a' }]);
    if (this.eu2.chegou && this.conta0 > this.eu2.chegou + 1.8) this.acaba();
    if (this.conta0 > 110) this.acaba();
  }

  private ritmo(dt: number): void {
    const { tela, som } = this.c;
    const r = this.eu2;
    if (r.chegou) return tela.regua(null);
    const dir = r.volta % 2 ? -1 : 1;
    const falta = PAREDE - r.a.u * dir;
    const parede = falta < 1.7 && r.volta < VOLTAS - 1;
    this.fase += dt * (3.3 + this.c.nivel * 0.16 + this.cadencia * 0.5);
    const f = 0.5 - 0.5 * Math.cos(this.fase);
    const lado = f < 0.5 ? 0 : 1;
    const zona = f < 0.22 ? 0 : f > 0.78 ? 1 : -1;
    tela.regua({ nome: parede ? 'Chegou na parede: VIRE!' : lado ? 'Braço direito' : 'Braço esquerdo', f, faixas: [[0, 0.22], [0.78, 1]] });
    tela.botao('c', parede ? 'Virar!' : 'Respirar');
    tela.brilha(parede ? 'c' : this.folego < 0.3 ? 'c' : null);
    // passou da vez sem bater
    if (zona < 0 && this.ladoFeito >= 0 && Math.abs(f - 0.5) < 0.1) this.ladoFeito = -1;
    for (const [i, id] of (['a', 'b'] as const).entries()) {
      if (!tela.apertou(id)) continue;
      if (zona === i && this.ladoFeito !== i) {
        this.ladoFeito = i;
        this.certas++;
        this.cadencia = Math.min(1, this.cadencia + 0.17);
        r.a.braco = i ? Math.PI * 1.5 : Math.PI * 0.5;
        som('click');
      } else {
        this.erradas++;
        this.cadencia = Math.max(0.1, this.cadencia - 0.22);
        tela.grita('Fora do ritmo', '#ffb0a0');
      }
    }
    this.cadencia = Math.max(0.12, this.cadencia - dt * 0.085);
    this.descanso -= dt;
    // (o fôlego treinado na academia rende mais braçadas)
    this.folego = Math.max(0, this.folego - dt * (0.085 + this.cadencia * 0.05) * (1.1 - (this.c.p.ctx.corpo?.folego ?? 20) / 200));
    if (tela.apertou('c')) {
      if (parede) {
        if (falta < 1.1) (this.virou = r.volta), (this.impulso = 1.3), tela.grita('Boa virada!', '#9af0a0');
        else tela.grita('Cedo demais', '#ffd0a0');
      } else if (this.descanso <= 0) {
        this.descanso = 1;
        this.folego = Math.min(1, this.folego + 0.6);
        this.cadencia = Math.max(0.1, this.cadencia - 0.1);
      }
    }
    if (this.folego <= 0) {
      this.cadencia = Math.min(this.cadencia, 0.2);
      tela.dica('Sem fôlego! Aperte Respirar.');
    } else if (this.conta0 > 7) tela.dica('');
    this.impulso = Math.max(0, this.impulso - dt * 1.1);
    r.v = 1.25 + this.cadencia * 1.05 + this.impulso;
  }

  private nada(r: Nado, dt: number): void {
    const { a } = r;
    if (a.base === 'mergulha') {
      a.gt += dt;
      const k = Math.min(1, a.gt / 0.85);
      a.qu = 3.2;
      a.chao = 0.42 + Math.sin(k * Math.PI) * 0.6 + (NIVEL - 0.42) * k ** 2;
      a.inclina = 0.5 + k * 1.05;
      if (k >= 1) (a.base = 'nada'), this.c.som('bump');
      return;
    }
    a.chao = NIVEL + Math.sin(a.t * 2.4) * 0.02;
    a.inclina = 1.5;
    if (r.chegou) return void ((a.qu = 0), (a.base = 'boia'), (a.inclina = 0), (a.chao = -1.05));
    if (a !== this.eu) {
      r.cansa += dt;
      r.v = r.passo + Math.sin(r.cansa * 0.9) * 0.12;
      a.braco += dt * (3 + r.v);
    } else a.braco += dt * (2.2 + this.cadencia * 3);
    const dir = r.volta % 2 ? -1 : 1;
    a.qu = r.v * dir;
    if (a.u * dir < PAREDE) return;
    r.volta++;
    if (r.volta >= VOLTAS) {
      r.chegou = this.conta0;
      if (a === this.eu) {
        const l = this.lugar();
        this.c.som(l ? 'bip' : 'estrela');
        this.c.tela.grita(l ? `${ORDEM[l]} lugar!` : 'PRIMEIRO LUGAR!');
        this.c.tela.brilha(null);
      }
      return;
    }
    a.vu = 0;
    if (a === this.eu && this.virou !== r.volta - 1) (this.cadencia *= 0.55), (this.impulso = 0), this.c.tela.grita('Perdeu a virada', '#ffb0a0');
  }
  private andou(r: Nado): number {
    if (r.chegou) return 1000 - r.chegou;
    return (r.volta + (r.a.u * (r.volta % 2 ? -1 : 1) + MEIA) / (2 * MEIA)) * 1;
  }
  lugar(): number {
    const eu = this.andou(this.eu2);
    return this.raias.filter((r) => this.andou(r) > eu).length;
  }

  private respinga(): void {
    const M = new THREE.Matrix4();
    let n = 0;
    for (const r of this.raias) {
      if (r.a.base !== 'nada') continue;
      const dir = Math.sign(r.a.vu) || 1;
      for (let i = 0; i < 10; i++) {
        const k = (r.a.t * 1.6 + i / 10) % 1;
        const lado = i % 2 ? 0.22 : -0.22;
        const s = (0.4 + k) * (1 - k) * 1.9;
        M.makeScale(s, 1, s).setPosition(r.a.u - dir * (0.1 + k * 1.7) + dir * (i < 4 ? 1.1 : 0), -TANQUE.agua + 0.025, r.a.w + lado * (1 + k) + Math.sin(i * 7) * 0.08);
        this.espuma.setMatrixAt(n++, M);
      }
    }
    this.espuma.count = n;
    this.espuma.instanceMatrix.needsUpdate = true;
  }
  protected olho(): Olho {
    const { a, volta } = this.eu2;
    const dir = !this.saiu || volta % 2 === 0 ? 1 : -1;
    const u = limita(a.u + dir * 1.4, -8.4, 8.4);
    return { pos: [u - dir * 0.8, 3.9, 8.3], alvo: [u + dir * 0.4, -0.3, 0.9], lente: 52 };
  }
  conta(): Resultado {
    const l = this.lugar();
    const t = this.eu2.chegou;
    return { estrelas: !t ? 0 : [3, 2, 1, 1, 0][l], venceu: !!t && !l, linhas: [['Chegada', t ? `${ORDEM[l]} lugar de ${this.raias.length}` : 'Não terminou'], ['Tempo', t ? `${t.toFixed(1).replace('.', ',')} segundos` : '–'], ['Braçadas no ritmo', `${this.certas} de ${this.certas + this.erradas}`]] };
  }
}
