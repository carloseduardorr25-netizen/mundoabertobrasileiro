import type { CharacterModel, Outfit } from '../../player/CharacterModel';
import type { Figura } from '../Turma';

export type Gesto =
  | '' | 'chuta' | 'carrinho' | 'defende' | 'arremessa' | 'salta' | 'manchete' | 'toque' | 'corta' | 'saca' | 'festeja' | 'triste' | 'apita'
  | 'soco' | 'pe' | 'bloqueia' | 'abaixa' | 'pula' | 'rasteira' | 'martelo' | 'leva' | 'cumprimenta' | 'empurra' | 'joga' | 'cai';
/** Quanto dura cada gesto (s). */
const DURA: Record<Gesto, number> = {
  '': 0, chuta: 0.4, carrinho: 0.5, defende: 0.8, arremessa: 0.75, salta: 0.7, manchete: 0.45, toque: 0.5, corta: 0.7, saca: 0.7, festeja: 1.9, triste: 1.6, apita: 0.9,
  soco: 0.36, pe: 0.5, bloqueia: 0.45, abaixa: 0.6, pula: 0.6, rasteira: 0.55, martelo: 0.6, leva: 0.7, cumprimenta: 1.6, empurra: 0.55, joga: 0.5, cai: 1.5,
};
/** Altura do pulo de cada gesto (m). */
const PULO: Partial<Record<Gesto, number>> = { arremessa: 0.45, salta: 0.6, corta: 0.6, saca: 0.25, festeja: 0.25, pula: 0.55 };
const onda = (k: number) => Math.sin(Math.min(1, Math.max(0, k)) * Math.PI);
export const vira = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Quem está em jogo: o próprio jogador (`f` nulo) ou um colega. Medidas do lugar do jogo: u para o lado, w para a câmera. */
export class Atleta {
  u = 0;
  w = 0;
  y = 0;
  yaw = 0;
  /** Velocidade pedida e a de agora (m/s). */
  qu = 0;
  qw = 0;
  vu = 0;
  vw = 0;
  /** Para onde olha parado (nulo: para onde anda). */
  olha: number | null = null;
  gesto: Gesto = '';
  gt = 0;
  /** Posição de espera: jogo de bola, guarda de luta, bola nas mãos, nado... */
  base: 'pronto' | 'guarda' | 'bola' | 'bate' | 'nada' | 'mergulha' | 'boia' | 'senta' | 'parado' | 'tonto' | 'puxa' | 'pendura' | 'aponta' | 'mexe' | 'carteira' | 'agachado' | 'fala' | 'cruza' | 'cabisbaixo' | 'maos' | 'abraca' | 'le' | 'banco' | 'rende' | 'algemado' | 'conduz' | 'bau' = 'pronto';
  inclina = 0;
  /** Altura de onde pisa (bloco de saída, água, arquibancada). */
  chao = 0;
  /** O golpe que está preparando (para o outro ler no corpo). */
  arma: { g: Gesto; k: number } | null = null;
  /** Espera antes de tentar de novo (s) e um relógio livre para quem pensa. */
  espera = 0;
  pensa = 0;
  t = Math.random() * 20;
  private andou = 0;

  constructor(
    readonly f: Figura | null,
    readonly nome: string,
    readonly lado: 0 | 1,
    readonly roupa: Outfit | null,
  ) {}

  poe(u: number, w: number, olha: number): void {
    [this.u, this.w, this.yaw, this.olha] = [u, w, olha, null];
    this.qu = this.qw = this.vu = this.vw = this.y = 0;
    this.arma = null;
    this.gesto = '';
  }
  vai(u: number, w: number, v: number, chega = 0.12): number {
    const [du, dw] = [u - this.u, w - this.w];
    const d = Math.hypot(du, dw);
    const q = d < chega ? 0 : Math.min(v, d * 5);
    this.qu = d ? (du / d) * q : 0;
    this.qw = d ? (dw / d) * q : 0;
    return d;
  }
  longe(b: { u: number; w: number }): number {
    return Math.hypot(b.u - this.u, b.w - this.w);
  }
  /** Começa um gesto (`desde`: já com este tempo passado). */
  faz(g: Gesto, desde = 0): void {
    this.gesto = g;
    this.gt = desde;
  }
  get livre(): boolean {
    return !this.gesto;
  }

  passo(dt: number): void {
    this.t += dt;
    if (this.base === 'senta' || this.base === 'carteira' || this.base === 'banco') return void ((this.y = this.chao), this.gesto && (this.gt += dt) >= DURA[this.gesto] && (this.gesto = ''));
    this.espera = Math.max(0, this.espera - dt);
    if (this.gesto && (this.gt += dt) >= DURA[this.gesto]) this.gesto = '';
    const preso = ['carrinho', 'arremessa', 'festeja', 'triste', 'leva', 'corta', 'saca', 'cumprimenta', 'empurra', 'cai'].includes(this.gesto) ? 0.12 : 1;
    const k = Math.min(1, dt * 9);
    this.vu += (this.qu * preso - this.vu) * k;
    this.vw += (this.qw * preso - this.vw) * k;
    this.u += this.vu * dt;
    this.w += this.vw * dt;
    const v = Math.hypot(this.vu, this.vw);
    this.andou += v * dt;
    const alvo = v > 0.5 && this.base !== 'guarda' && this.base !== 'rende' ? Math.atan2(this.vu, this.vw) : this.olha;
    if (alvo !== null) this.yaw += vira(alvo - this.yaw) * Math.min(1, dt * 11);
    this.y = this.chao + (PULO[this.gesto] ?? 0) * onda(this.gt / DURA[this.gesto] || 0) * (this.gesto === 'festeja' ? Math.abs(Math.sin(this.gt * 9)) : 1);
  }

  /** Põe o corpo na posição de agora. */
  posa(m: CharacterModel, dt: number): void {
    const v = Math.hypot(this.vu, this.vw);
    const { gesto: g, t } = this;
    const k = g ? this.gt / DURA[g] : 0;
    const andou = this.andou;
    this.andou = 0;
    if (this.base === 'nada' || this.base === 'mergulha') {
      return m.pose(this.base, dt, () => {
        m.voa(1, t * 3);
        if (this.base === 'mergulha') return;
        const s = this.braco;
        m.armL.rotation.set(-2.95 + Math.min(0, Math.sin(s)) * 2.6, 0, 0.1);
        m.armR.rotation.set(-2.95 + Math.min(0, -Math.sin(s)) * 2.6, 0, -0.1);
        m.legL.rotation.x = Math.sin(t * 14) * 0.24;
        m.legR.rotation.x = -Math.sin(t * 14) * 0.24;
        m.head.rotation.set(-0.5, Math.max(0, Math.sin(s)) * 0.8, 0);
      });
    }
    if (this.base === 'senta') return m.pose('senta', dt, () => {
      m.senta();
      const c = Math.max(0, Math.sin(t * 0.7)) > 0.5 ? Math.abs(Math.sin(t * 9)) * 0.3 : 0;
      m.armL.rotation.set(-1.1, 0, 0.35 - c);
      m.armR.rotation.set(-1.1, 0, -0.35 + c);
      m.head.rotation.y = Math.sin(t * 0.4) * 0.4;
    });
    if (this.base === 'banco') return m.pose('banco', dt, () => {
      m.senta();
      m.armL.rotation.x = m.armR.rotation.x = -0.5;
      m.elbowL.rotation.x = m.elbowR.rotation.x = -0.7;
      if (this.falando) (m.armR.rotation.x = -0.8 + Math.sin(t * 3.1) * 0.15), (m.elbowR.rotation.x = -1.1 + Math.sin(t * 4.3) * 0.35);
      m.head.rotation.set(this.falando ? Math.sin(t * 5) * 0.05 : 0.02, this.cabeca + Math.sin(t * 0.5) * 0.06, 0);
    });
    if (this.base === 'carteira') return m.pose(`carteira${g}`, dt, () => {
      // sentado na aula: esconde a bolinha, levanta o braço e joga
      m.senta();
      m.armL.rotation.x = -0.55;
      m.elbowL.rotation.x = -0.95;
      const f = this.arma?.k ?? 0;
      m.armR.rotation.x = g === 'joga' ? -2.7 + Math.min(1, k * 2.2) * 1.9 : -0.55 - f * 2.2;
      m.elbowR.rotation.x = g === 'joga' ? -1.1 + Math.min(1, k * 2.2) * 1.0 : -0.95 - f * 0.4;
      m.head.rotation.x = f ? -0.05 : 0.2;
    });
    const correndo = v > 0.5 && (!g || g === 'chuta' || g === 'manchete');
    m.pose(correndo ? `corre${g}` : g || (this.arma ? `arma${this.arma.g}` : this.base), dt, () => {
      if (correndo) m.anda(andou, v);
      else m.idle(t);
      const bracos = (a: number, b = a, c = -0.2, d = c) => {
        m.armL.rotation.x = a;
        m.armR.rotation.x = b;
        m.elbowL.rotation.x = c;
        m.elbowR.rotation.x = d;
      };
      const pernas = (l: number, jl: number, r: number, jr: number) => {
        m.legL.rotation.x = l;
        m.kneeL.rotation.x = jl;
        m.legR.rotation.x = r;
        m.kneeR.rotation.x = jr;
      };
      if (!g && this.base === 'rende') {
        // mãos para cima, tremendo (parado ou andando de costas)
        const f = Math.sin(t * 17) * 0.03;
        bracos(-2.5 + f, -2.5 - f, -0.75);
        m.armL.rotation.z = -0.22;
        m.armR.rotation.z = 0.22;
        if (!correndo) pernas(-0.1, 0.22, -0.1, 0.22);
        m.head.rotation.x = 0.12;
      }
      if (!g && (this.base === 'algemado' || this.base === 'bau')) {
        // pulsos presos nas costas, cabeça baixa
        bracos(0.62, 0.62, -0.5);
        m.armL.rotation.set(0.62, 0.55, -0.12);
        m.armR.rotation.set(0.62, -0.55, 0.12);
        m.head.rotation.x = 0.3;
        if (this.base === 'bau') {
          // sentado no fundo do porta-malas, de joelhos encolhidos
          pernas(-2.6, 2.65, -2.5, 2.6);
          m.spine.rotation.x = 0.18;
        }
      }
      if (!g && this.base === 'conduz') {
        // uma mão no ombro e a outra no braço de quem ele leva
        m.armR.rotation.set(-1.35, 0, 0.05);
        m.elbowR.rotation.x = -0.15;
        m.armL.rotation.set(-0.75, 0, -0.1);
        m.elbowL.rotation.x = -0.7;
      }
      if (!g && !correndo) {
        if (this.base === 'pronto') {
          bracos(-0.45, -0.45, -0.85);
          pernas(-0.24, 0.42, -0.24, 0.42);
          m.spine.rotation.x = 0.16;
          m.hips.position.y -= 0.045;
        } else if (this.base === 'guarda') {
          // a ginga: um pé vai atrás, depois o outro
          const s = Math.sin(t * 3.4);
          bracos(-1.0 + s * 0.12, -1.0 - s * 0.12, -1.75);
          pernas(-0.32 + s * 0.3, 0.45 - s * 0.12, -0.32 - s * 0.3, 0.45 + s * 0.12);
          m.spine.rotation.set(0.12, s * 0.14, 0);
          m.hips.position.y -= 0.06;
          if (this.arma) this.prepara(m, this.arma.g, this.arma.k);
        } else if (this.base === 'boia') {
          // descansando depois da chegada, com a cabeça de fora
          bracos(-1.2 + Math.sin(t * 3) * 0.2, -1.2 - Math.sin(t * 3) * 0.2, -0.3);
          pernas(Math.sin(t * 4) * 0.3, 0.3, -Math.sin(t * 4) * 0.3, 0.3);
        } else if (this.base === 'tonto') {
          // vendo estrelas: balança e quase cai
          bracos(-0.15 + Math.sin(t * 3) * 0.15, -0.15 - Math.sin(t * 3) * 0.15, -0.3);
          m.spine.rotation.set(0.25 + Math.sin(t * 2.6) * 0.18, 0, Math.sin(t * 3.3) * 0.25);
          m.head.rotation.set(0.35, Math.sin(t * 3.3) * 0.5, Math.sin(t * 2.6) * 0.3);
          pernas(-0.15, 0.35, 0.12, 0.35);
        } else if (this.base === 'puxa') {
          const f = Math.sin(t * 9) * 0.12;
          bracos(-1.95 + f, undefined, -0.35 - f);
          m.spine.rotation.x = -0.28 - f * 0.5;
          pernas(-0.45, 0.35, 0.3, 0.2);
        } else if (this.base === 'pendura') {
          // na ponta dos pés, abanando os braços
          m.armL.rotation.set(-1.3 + Math.sin(t * 13) * 0.6, 0, -1.0);
          m.armR.rotation.set(-1.3 - Math.sin(t * 13) * 0.6, 0, 1.0);
          m.elbowL.rotation.x = m.elbowR.rotation.x = -0.6;
          pernas(-0.5 + Math.sin(t * 12) * 0.5, 0.7, -0.5 - Math.sin(t * 12) * 0.5, 0.7);
          m.spine.rotation.x = 0.35;
          m.head.rotation.x = -0.45;
        } else if (this.base === 'aponta') {
          m.armR.rotation.x = -1.5 + Math.sin(t * 7) * 0.08;
          m.elbowR.rotation.x = -0.1;
          m.armL.rotation.set(-0.5, 0, -0.35);
          m.elbowL.rotation.x = -1.5;
        } else if (this.base === 'mexe') {
          bracos(-1.25, -1.35 + Math.sin(t * 6) * 0.06, -0.75);
          m.head.rotation.x = 0.12;
        } else if (this.base === 'agachado') {
          pernas(-1.5, 2.1, -1.2, 2.0);
          m.hips.position.y -= 0.42;
          bracos(-0.7, undefined, -0.9);
        } else if (this.base === 'fala') {
          m.armR.rotation.x = -0.45 + Math.sin(t * 3.1) * 0.14;
          m.elbowR.rotation.x = -1.2 + Math.sin(t * 4.3) * 0.35;
          m.armL.rotation.x = -0.15 + Math.sin(t * 2.3) * 0.08;
          m.elbowL.rotation.x = -0.5;
          m.head.rotation.set(Math.sin(t * 5.2) * 0.05, Math.sin(t * 1.3) * 0.08, 0);
        } else if (this.base === 'cruza') {
          m.armL.rotation.set(-0.42, 1.15, 0);
          m.armR.rotation.set(-0.5, -1.15, 0);
          m.elbowL.rotation.x = -1.5;
          m.elbowR.rotation.x = -1.62;
          m.head.rotation.x = -0.06;
        } else if (this.base === 'cabisbaixo') {
          bracos(-0.12, undefined, -0.25);
          m.spine.rotation.x = 0.16;
          m.head.rotation.x = 0.42;
        } else if (this.base === 'maos') {
          // as mãos se encontram no meio
          m.armL.rotation.set(-0.62, 0, 0.06);
          m.armR.rotation.set(-0.62, 0, -0.06);
          m.elbowL.rotation.x = m.elbowR.rotation.x = -0.5;
          m.head.rotation.set(0.04, 0, Math.sin(t * 0.8) * 0.05);
        } else if (this.base === 'abraca') {
          m.armL.rotation.set(-1.0, 1.25, 0);
          m.armR.rotation.set(-1.25, -1.25, 0);
          m.elbowL.rotation.x = m.elbowR.rotation.x = -1.05;
          m.spine.rotation.x = 0.08;
          m.head.rotation.set(0.12, 0.35, 0.18);
        } else if (this.base === 'le') {
          bracos(-0.75, undefined, -1.15);
          m.head.rotation.x = 0.3;
        } else if (this.base === 'bola') bracos(-0.75, -0.75, -1.25);
      }
      if (!g && this.base === 'bate') {
        m.armR.rotation.x = -0.55 + Math.sin(t * 15) * 0.18;
        m.elbowR.rotation.x = -0.75 + Math.sin(t * 15) * 0.22;
      }
      const s = onda(k);
      if (g === 'chuta') {
        m.legR.rotation.x = k < 0.35 ? 0.7 * (k / 0.35) : 0.7 - Math.min(1, (k - 0.35) / 0.25) * 1.9 * (1.3 - k);
        m.kneeR.rotation.x = k < 0.35 ? 1.1 : 0.15;
        m.armL.rotation.x = -0.6 * s;
      } else if (g === 'carrinho') {
        pernas(-0.5 * s, 1.3 * s, -1.2 * s, 0.1);
        m.spine.rotation.x = -0.35 * s;
        m.hips.position.y -= 0.42 * s;
        m.armL.rotation.set(0.5 * s, 0, -0.5 * s);
      } else if (g === 'defende') {
        bracos(-2.4 * s, -2.4 * s);
        m.armL.rotation.z = -0.5 * s;
        m.armR.rotation.z = 0.5 * s;
        pernas(-0.5 * s, 0.7 * s, 0, 0.2);
        m.hips.position.y -= 0.12 * s;
      } else if (g === 'arremessa') {
        const q = Math.min(1, k / 0.45);
        bracos(-1.1 - q * 1.75, -1.1 - q * 1.75, -1.7 + q * 1.55);
        pernas(0, 0.5 * (1 - q), 0, 0.5 * (1 - q));
      } else if (g === 'salta') bracos(-2.95 * Math.min(1, s * 1.6), undefined, -0.1);
      else if (g === 'manchete') {
        bracos(-1.05 - s * 0.35, undefined, 0);
        m.armL.rotation.z = 0.3;
        m.armR.rotation.z = -0.3;
        if (!correndo) pernas(-0.5, 0.95 - s * 0.4, -0.35, 0.8 - s * 0.4), (m.hips.position.y -= 0.16 - s * 0.08);
        m.spine.rotation.x = 0.25;
      } else if (g === 'toque') {
        bracos(-2.3 - s * 0.6, undefined, -1.1 + s * 0.9);
        m.head.rotation.x = -0.4;
      } else if (g === 'corta' || g === 'saca') {
        m.armL.rotation.x = -2.2 * (1 - k);
        m.armR.rotation.x = k < 0.45 ? -2.6 - k * 1.2 : -3.1 + ((k - 0.45) / 0.55) * 2.8;
        m.elbowR.rotation.x = k < 0.45 ? -1.3 : -0.1;
        m.spine.rotation.x = k < 0.45 ? -0.22 : 0.25;
        pernas(0.2, 0.9 * s, 0.3, 1.1 * s);
      } else if (g === 'festeja') {
        bracos(-2.9, -2.9, -0.15);
        m.armL.rotation.z = -0.35 + Math.sin(t * 14) * 0.15;
        m.armR.rotation.z = 0.35 - Math.sin(t * 14) * 0.15;
      } else if (g === 'triste') {
        m.head.rotation.x = 0.5 * Math.min(1, k * 4);
        m.spine.rotation.x = 0.22;
        bracos(-0.1, undefined, -0.1);
      } else if (g === 'apita') {
        m.armR.rotation.x = -1.6;
        m.elbowR.rotation.x = -1.95;
        m.armL.rotation.set(-0.2, 0, -2.4 * s);
      } else if (g === 'soco') {
        bracos(-1.0, -1.0 - s * 0.62, -1.75, -1.75 + s * 1.7);
        m.spine.rotation.y = s * 0.45;
      } else if (g === 'pe') {
        bracos(-0.9, undefined, -1.6);
        m.legR.rotation.x = -1.6 * s;
        m.kneeR.rotation.x = 0.2 + 0.5 * (1 - s);
        m.spine.rotation.x = -0.35 * s;
      } else if (g === 'martelo') {
        bracos(-0.9, undefined, -1.6);
        m.legR.rotation.set(-1.0 * s, 0, -1.25 * s);
        m.kneeR.rotation.x = 0.25;
        m.spine.rotation.set(-0.1, 0, 0.5 * s);
      } else if (g === 'rasteira') {
        pernas(-1.5 * s, 2.2 * s, -1.35 * s, 0.1);
        m.hips.position.y -= 0.5 * s;
        m.spine.rotation.x = 0.35 * s;
        m.armL.rotation.set(0.4 * s, 0, -0.6 * s);
      } else if (g === 'bloqueia') {
        bracos(-1.75, -1.75, -1.9);
        m.spine.rotation.x = -0.05;
        pernas(-0.3, 0.5, 0.15, 0.4);
      } else if (g === 'abaixa') {
        pernas(-1.5 * s, 2.1 * s, -1.2 * s, 2.0 * s);
        bracos(-1.2, undefined, -1.8);
        m.spine.rotation.x = 0.4 * s;
        m.hips.position.y -= 0.42 * s;
      } else if (g === 'pula') {
        pernas(-1.2 * s, 1.7 * s, -1.0 * s, 1.6 * s);
        bracos(-0.9, undefined, -1.4);
      } else if (g === 'leva') {
        m.spine.rotation.x = -0.4 * s;
        m.head.rotation.x = -0.25 * s;
        m.armL.rotation.set(-0.3, 0, -0.9 * s);
        m.armR.rotation.set(-0.3, 0, 0.9 * s);
        pernas(-0.3 * s, 0.3, 0.35 * s, 0.4 * s);
      } else if (g === 'empurra') {
        const q = k < 0.35 ? k / 0.35 : 1 - (k - 0.35) / 0.65;
        bracos(-0.9 - q * 0.65, undefined, -1.7 + q * 1.65);
        m.spine.rotation.x = 0.1 + q * 0.3;
        pernas(-0.6 * q, 0.5 * q, 0.35 * q, 0.1);
      } else if (g === 'joga') {
        m.armR.rotation.x = -2.8 + Math.min(1, k * 2) * 2.1;
        m.elbowR.rotation.x = -1.2 + Math.min(1, k * 2) * 1.1;
      } else if (g === 'cai') {
        // cai sentado e levanta
        const q = Math.min(1, k * 5) * (k > 0.72 ? 1 - (k - 0.72) / 0.28 : 1);
        pernas(-1.45 * q, 0.35 * q, -1.35 * q, 0.5 * q);
        m.hips.position.y -= 0.72 * q;
        m.spine.rotation.x = -0.3 * q;
        m.armL.rotation.set(0.6 * q, 0, -0.5 * q);
        m.armR.rotation.set(0.6 * q, 0, 0.5 * q);
      } else if (g === 'cumprimenta') {
        m.spine.rotation.x = 0.75 * s;
        m.head.rotation.x = 0.2 * s;
      }
    });
  }
  /** O corpo avisa o golpe: braço para trás, agachado ou perna subindo. */
  private prepara(m: CharacterModel, g: Gesto, k: number): void {
    if (g === 'soco') {
      m.armR.rotation.x = -1.0 + k * 1.7;
      m.elbowR.rotation.x = -1.75 - k * 0.3;
      m.spine.rotation.y = -0.55 * k;
      m.armL.rotation.x = -1.35;
    } else if (g === 'rasteira') {
      m.legL.rotation.x = m.legR.rotation.x = -0.32 - k * 0.85;
      m.kneeL.rotation.x = m.kneeR.rotation.x = 0.45 + k * 1.25;
      m.hips.position.y -= 0.26 * k;
      m.spine.rotation.x = 0.12 + 0.35 * k;
    } else {
      m.legR.rotation.set(-1.3 * k, 0, -0.35 * k);
      m.kneeR.rotation.x = 0.4 + 1.2 * k;
      m.spine.rotation.z = 0.28 * k;
      m.armL.rotation.set(-0.9, 0, -0.7 * k);
    }
  }
  /** Sentado no banco: está falando, e para onde vira a cabeça. */
  falando = false;
  cabeca = 0;
  /** Fase da braçada (nado). */
  braco = 0;
}
