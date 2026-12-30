import type { CityData, Roundabout, Via } from './CityData';
import D from './transito.json';

/**
 * A rede por onde o trânsito anda: os trechos de rua entre um cruzamento e outro, os cruzamentos (com
 * semáforo, rotatória, preferencial ou nada), os semáforos e as linhas de ônibus com os pontos. Vem
 * pronta de `ferramentas/mapa/transito.py`; aqui ficam as contas de lugar e de tempo.
 */

export const LIVRE = 0;
export const SEMAFORO = 1;
export const ROTATORIA = 2;
export const PREFERENCIAL = 3;

export type Sinal = 'verde' | 'amarelo' | 'vermelho';

/** Um trecho num dos dois sentidos: trecho × 2, mais 1 para quem anda no rumo em que a rua foi traçada. */
export type Sentido = number;

export interface Trecho {
  id: number;
  via: Via;
  vi: number;
  s0: number;
  s1: number;
  /** Cruzamento em cada ponta (-1 = rua sem saída). */
  a: number;
  b: number;
  comp: number;
  /** Importância da rua: quem tem menos espera quem tem mais. */
  classe: number;
  /** Faixas em cada sentido. */
  faixas: number;
  /** Velocidade da placa (m/s). */
  max: number;
}

export interface Braco {
  trecho: number;
  /** Que ponta do trecho encosta no cruzamento: 0 = começo (s0), 1 = fim (s1). */
  fim: number;
}

/** O semáforo de um braço: quem chega por ele, onde para e onde está o poste. */
export interface BracoDoSinal extends Braco {
  sinal: Semaforo;
  /** 0 = rua principal, 1 = a que cruza. */
  grupo: number;
  /** Linha de parada: posição no eixo da rua (s) e um ponto dela. */
  s: number;
  linha: { x: number; z: number };
  /** Pé do poste e direção de quem chega (do poste para os carros). */
  x: number;
  z: number;
  ang: number;
  /** Meia largura da pista. */
  meia: number;
  zebra: boolean;
}

export interface Semaforo {
  no: No;
  bracos: BracoDoSinal[];
  /** Atraso do ciclo (s): quem pega um verde na avenida pega os outros. */
  atraso: number;
}

export interface No {
  id: number;
  x: number;
  z: number;
  tipo: number;
  bracos: Braco[];
  sinal: Semaforo | null;
  rot: Roundabout | null;
}

export interface Ponto {
  id: number;
  nome: string;
  x: number;
  z: number;
  /** Do poste para a rua. */
  ang: number;
  /** 0 só o poste, 1 abrigo na calçada, 2 abrigo numa plataforma na beira da pista. */
  abrigo: number;
  sentido: Sentido;
  /** Onde fica a porta da frente do ônibus parado (m, a partir do começo do trecho neste sentido). */
  d: number;
  s: number;
  linhas: string[];
}

export interface Linha {
  id: number;
  codigo: string;
  nome: string;
  cor: string;
  rota: Sentido[];
  /** Quantos trechos são da ida. */
  ida: number;
  /** Lugar na rota (qual trecho) e o ponto de cada parada. */
  pontos: { i: number; ponto: Ponto }[];
  /** Para onde vai na ida e na volta. */
  destino: [string, string];
}

/** Rua que encosta de lado num braço de rotatória. */
interface Encosto {
  /** O braço, no sentido de quem chega na rotatória, e quantos metros ele ainda anda até a boca. */
  q: Sentido;
  ate: number;
  /** Onde se encontram: metros depois do fim do trecho do braço, e do trecho da rua. */
  em: number;
  meu: number;
  /** Do lado direito de quem chega (senão, do lado de quem sai). */
  direita: boolean;
}

/** Lugar na rua: ponto e direção de quem anda. */
export interface Lugar {
  x: number;
  z: number;
  hx: number;
  hz: number;
}

/** Fases do semáforo (segundos): a principal abre 10, a que cruza abre 7. Ciclo de 23 s. */
const VERDE = [10, 7];
const AMARELO = 2;
const TODOS_FECHADOS = 1;
export const CICLO = VERDE[0] + VERDE[1] + 2 * (AMARELO + TODOS_FECHADOS);
/** Velocidade da onda verde ao longo das avenidas (m/s). */
const ONDA = 11;

const DUAS_FAIXAS = new Set(['av_comercial', 'anel', 'beiramar', 'av_bairro']);
const CLASSE: Record<string, number> = {
  anel: 6, av_comercial: 6, beiramar: 5, av_bairro: 5, via_industrial: 4, av_lagoa: 4, rua_centro: 4, rua_arborizada: 3,
  rua_calcamento: 2, rua_residencial: 2, rua_conjunto: 2, rua_popular: 1, estrada_terra: 1, estrada_serra: 1, ladeira: 0,
};

/** Ponto de ônibus na rua que ganhou calçada: o poste vem para perto do meio-fio novo, sem plataforma. */
function naCalcadaNova(d: CityData, v: Via, s: number, p: { x: number; z: number; abrigo: number }): void {
  d.viaPoint(v, s, P);
  const [dx, dz] = [p.x - P.x, p.z - P.z];
  const l = Math.hypot(dx, dz);
  const o = v.pista / 2 + 0.6;
  const [x, z] = [P.x + (dx / l) * o, P.z + (dz / l) * o];
  if (!d.calcadaEm(x, z)) return;
  p.x = x;
  p.z = z;
  // (no abrigo cabe quem tem calçada atrás do poste)
  if (p.abrigo) p.abrigo = v.asfalto / 2 > o + 1.4 ? 1 : 0;
}

/** A quantos metros da rotatória a faixa começa a abrir por causa da gota. */
const GOTA = 16;
/** Espaço para virar de uma rua para o braço da rotatória em que ela encosta (m). */
const VIRADA = 5;
/** Quanto se freia, sem pressa, antes de uma curva (m/s²). */
const FREADA = 1.7;
const suave = (t: number) => t * t * (3 - 2 * t);

const P = { x: 0, z: 0, dx: 0, dz: 0 };

/** Caminho curvo de uma ponta de rua a outra, por dentro do cruzamento. */
export class Curva {
  readonly x: number[] = [];
  readonly z: number[] = [];
  readonly l: number[] = [];
  comp = 0;
  /** Velocidade que a curva aguenta (m/s). */
  max = 99;
  /** Onde se entra na roda da rotatória (m do começo; -1 = não é rotatória). */
  roda = -1;
  /** Rotatória: o braço é reto até a boca (onde se dá a vez) e de novo depois da saída (m do começo). */
  boca = 0;
  saida = Infinity;
  /** Quanto vira (rad, positivo = direita). */
  vira = 0;
  /** Quanto passa por cima da calçada, no pior ponto (m). */
  sai = 0;

  constructor(
    readonly id: number,
    readonly no: No,
    readonly de: Sentido,
    readonly para: Sentido,
  ) {}

  poe(x: number, z: number): void {
    const n = this.x.length;
    if (n) {
      const p = Math.hypot(x - this.x[n - 1], z - this.z[n - 1]);
      if (p < 0.02) return;
      this.comp += p;
    }
    this.x.push(x);
    this.z.push(z);
    this.l.push(this.comp);
  }

  em(d: number, o: Lugar): void {
    const { l, x, z } = this;
    const n = l.length;
    let k = Math.min(n - 2, Math.max(0, Math.floor((d / (this.comp || 1)) * (n - 1))));
    while (k > 0 && l[k] > d) k--;
    while (k < n - 2 && l[k + 1] < d) k++;
    const c = l[k + 1] - l[k] || 1;
    const t = (d - l[k]) / c;
    o.x = x[k] + (x[k + 1] - x[k]) * t;
    o.z = z[k] + (z[k + 1] - z[k]) * t;
    // (a direção vai virando aos poucos de um ponto para o outro: quem anda fora do meio da faixa não dá pulo)
    const [i, j] = [Math.max(0, k - 1), Math.min(n - 1, k + 2)];
    const [ax, az, bx, bz] = [x[k + 1] - x[i], z[k + 1] - z[i], x[j] - x[k], z[j] - z[k]];
    const [la, lb] = [Math.hypot(ax, az) || 1, Math.hypot(bx, bz) || 1];
    const hx = (ax / la) * (1 - t) + (bx / lb) * t;
    const hz = (az / la) * (1 - t) + (bz / lb) * t;
    const lh = Math.hypot(hx, hz) || 1;
    o.hx = hx / lh;
    o.hz = hz / lh;
  }

  /** Rotatória: a velocidade que cada ponto aguenta, já contando a freada para o próximo (m/s). */
  private readonly aguenta: number[] = [];
  /** Quanto dá para andar a `d` metros do começo. */
  velocidade(d: number): number {
    const { l, aguenta } = this;
    if (d < 0) return Math.sqrt(aguenta[0] ** 2 - 2 * FREADA * d);
    let [a, b] = [0, l.length - 1];
    while (a < b) {
      const m = (a + b) >> 1;
      if (l[m] < d) a = m + 1;
      else b = m;
    }
    return aguenta[a];
  }

  /** A curva mais fechada do caminho manda na velocidade. */
  fecha(): this {
    const { x, z, l } = this;
    // (na rotatória a curva é aberta e se vê longe: dá para ir um pouco mais depressa)
    const lado = this.roda >= 0 ? 3.4 : 2.3;
    const { aguenta } = this;
    for (let k = 0; k < x.length; k++) aguenta.push(99);
    for (let k = 2; k < x.length - 2; k++) {
      const [ax, az, bx, bz] = [x[k] - x[k - 2], z[k] - z[k - 2], x[k + 2] - x[k], z[k + 2] - z[k]];
      const giro = Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz));
      const raio = (Math.hypot(ax, az) + Math.hypot(bx, bz)) / 2 / Math.max(giro, 1e-3);
      aguenta[k] = Math.max(2.8, Math.sqrt(lado * raio));
      this.max = Math.min(this.max, aguenta[k]);
    }
    for (let k = x.length - 2; k >= 0; k--) aguenta[k] = Math.min(aguenta[k], Math.sqrt(aguenta[k + 1] ** 2 + 2 * FREADA * (l[k + 1] - l[k])));
    return this;
  }
}

export class Rede {
  readonly trechos: Trecho[] = [];
  readonly nos: No[] = [];
  readonly semaforos: Semaforo[] = [];
  readonly pontos: Ponto[] = [];
  readonly linhas: Linha[] = [];
  /** Relógio dos semáforos (s). */
  t = 0;

  private curvas = new Map<string, Curva>();
  private porId: Curva[] = [];
  private bate = new Map<number, boolean>();

  constructor(private d: CityData) {
    const { ox, oz } = d;
    for (let i = 0; i < D.nos.length; i += 3) {
      const [x, z, tipo] = [D.nos[i] / 10 - ox, D.nos[i + 1] / 10 - oz, D.nos[i + 2]];
      this.nos.push({ id: i / 3, x, z, tipo, bracos: [], sinal: null, rot: tipo === ROTATORIA ? (d.roundabouts.find((r) => Math.hypot(r.x - x, r.z - z) < 1) ?? null) : null });
    }
    for (let i = 0; i < D.trechos.length; i += 5) {
      const [vi, s0, s1, a, b] = [D.trechos[i], D.trechos[i + 1] / 10, D.trechos[i + 2] / 10, D.trechos[i + 3], D.trechos[i + 4]];
      const via = d.vias[vi];
      const id = i / 5;
      this.trechos.push({ id, vi, via, s0, s1, a, b, comp: s1 - s0, classe: CLASSE[via.tipo] ?? 1, faixas: DUAS_FAIXAS.has(via.tipo) ? 2 : 1, max: via.velocidade / 3.6 });
      if (a >= 0) this.nos[a].bracos.push({ trecho: id, fim: 0 });
      if (b >= 0) this.nos[b].bracos.push({ trecho: id, fim: 1 });
    }
    this.apara();
    for (const [no, bracos] of D.semaforos as [number, number[][]][]) {
      const n = this.nos[no];
      const sinal: Semaforo = { no: n, bracos: [], atraso: (((n.x / ONDA) % CICLO) + CICLO) % CICLO };
      for (const [trecho, fim, grupo, s, x, z, ang, meia, zebra] of bracos) {
        const t = this.trechos[trecho];
        d.viaPoint(t.via, s / 10, P);
        sinal.bracos.push({ sinal, trecho, fim, grupo, s: s / 10, linha: { x: P.x, z: P.z }, x: x / 10 - ox, z: z / 10 - oz, ang: ang / 1000, meia: meia / 10, zebra: !!zebra });
      }
      n.sinal = sinal;
      this.semaforos.push(sinal);
    }
    for (const [x, z, ang, abrigo, trecho, s, frente, nome, linhas] of D.pontos as [number, number, number, number, number, number, number, string, string[]][]) {
      const t = this.trechos[trecho];
      const lugar = { x: x / 10 - ox, z: z / 10 - oz, abrigo };
      if (t.via.nova) naCalcadaNova(d, t.via, s / 10, lugar);
      this.pontos.push({ id: this.pontos.length, nome, ...lugar, ang: ang / 1000, sentido: trecho * 2 + frente, s: s / 10, d: frente ? s / 10 - t.s0 : t.s1 - s / 10, linhas });
    }
    for (const l of D.linhas) {
      const pontos: Linha['pontos'] = [];
      for (let k = 0; k < l.pontos.length; k += 2) pontos.push({ i: l.pontos[k], ponto: this.pontos[l.pontos[k + 1]] });
      const [de, meio, para] = l.nome.split(' / ');
      const circular = l.codigo === '400';
      this.linhas.push({ id: this.linhas.length, codigo: l.codigo, nome: l.nome, cor: l.cor, rota: l.rota, ida: l.ida, pontos, destino: circular ? [l.nome, l.nome] : [para ?? meio, de] });
    }
  }

  /** Rua que encosta num braço de rotatória: o trecho acaba antes da faixa do braço, para sobrar lugar para virar. */
  private apara(): void {
    for (const no of this.nos) {
      if (!no.rot) continue;
      for (const b of no.bracos) {
        const t = this.trechos[b.trecho];
        // (rua que entrou na roda: recua até a boca)
        for (; t.comp > 12; t.comp = t.s1 - t.s0) {
          this.d.viaPoint(t.via, b.fim ? t.s1 : t.s0, P);
          if (Math.hypot(P.x - no.rot.x, P.z - no.rot.z) > no.rot.ro + 4) break;
          if (b.fim) t.s1 -= 1;
          else t.s0 += 1;
        }
        const e = this.encosto(t, !!b.fim, no);
        if (!e) continue;
        const corta = Math.min(this.noBraco(e, no) + VIRADA + 1 - e.meu, t.comp - 10);
        if (corta <= 0) continue;
        if (b.fim) t.s1 -= corta;
        else t.s0 += corta;
        t.comp = t.s1 - t.s0;
      }
      this.encostos.clear();
      this.gotas.clear();
    }
  }

  /** A que distância do eixo do braço anda quem veio da rua que encosta nele. */
  private noBraco(e: Encosto, no: No): number {
    const h = this.trechos[e.q >> 1];
    return Math.max(this.faixa(h, 0) * 0.8, this.gota(h, no.id));
  }

  // ---------------------------------------------------------------- semáforos

  /** Cor de agora para um grupo de braços. */
  sinal(s: Semaforo, grupo: number, t = this.t): Sinal {
    const q = (((t - s.atraso) % CICLO) + CICLO) % CICLO;
    const ini = grupo ? VERDE[0] + AMARELO + TODOS_FECHADOS : 0;
    if (q < ini || q >= ini + VERDE[grupo] + AMARELO) return 'vermelho';
    return q < ini + VERDE[grupo] ? 'verde' : 'amarelo';
  }

  // ---------------------------------------------------------------- lugares

  /** Deslocamento da faixa `k` (0 = a da direita) para a direita do eixo. */
  faixa(t: Trecho, k: number): number {
    if (t.faixas === 1) return t.via.pista / 4;
    return k === 0 ? (t.via.pista * 3) / 8 : t.via.pista / 8;
  }

  /** Idem, abrindo perto da rotatória para não passar por cima da gota de concreto. */
  lado(q: Sentido, k: number, d: number): number {
    const t = this.trechos[q >> 1];
    const base = this.faixa(t, k);
    let l = base;
    // (as duas pontas contam em toda a extensão: no trecho mais curto que a gota, a faixa abre aos poucos, sem pulo no meio)
    for (const [no, falta] of [[this.comeco(q), d], [this.fim(q), t.comp - d]]) {
      if (falta > GOTA || no < 0 || !this.nos[no].rot) continue;
      // (na rua que ganhou calçada a boca continua com o asfalto todo: a faixa volta ao lugar antigo)
      const abre = Math.max(this.gota(t, no), (base * t.via.asfalto) / t.via.pista);
      if (abre > base) l = Math.max(l, base + (abre - base) * suave(1 - Math.max(0, falta) / GOTA));
    }
    return l;
  }

  private gotas = new Map<number, number>();
  /** O mais perto do eixo que se passa na boca da rotatória. */
  private gota(t: Trecho, no: number): number {
    const ch = t.id * 2 + (t.b === no ? 1 : 0);
    let g = this.gotas.get(ch);
    if (g === undefined) {
      const { rot } = this.nos[no];
      this.naBoca(t, t.b === no, rot!);
      const a = Math.atan2(P.z - rot!.z, P.x - rot!.x);
      const dif = (b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
      const braco = rot!.arms.reduce((m, b) => (dif(b.ang) < dif(m.ang) ? b : m));
      g = dif(braco.ang) < 0.4 ? Math.min(braco.splitter / 2 + 1.6, t.via.asfalto / 2 - 1.1) : 0;
      this.gotas.set(ch, g);
    }
    return g;
  }

  /** Quantos metros o braço ainda anda, depois do fim do trecho, até a borda da rotatória (deixa em `P` o eixo ali). */
  private naBoca(t: Trecho, fim: boolean, r: Roundabout): number {
    for (let e = 0; ; e += 0.5) {
      this.d.viaPoint(t.via, fim ? t.s1 + e : t.s0 - e, P);
      if (e >= 45 || Math.hypot(P.x - r.x, P.z - r.z) <= r.ro + 1.2) return e;
    }
  }

  /** Lugar a `d` metros do começo do trecho, no sentido dado, `lado` metros à direita do eixo. */
  em(q: Sentido, d: number, lado: number, o: Lugar): void {
    const t = this.trechos[q >> 1];
    const f = q & 1;
    this.d.viaPoint(t.via, f ? t.s0 + d : t.s1 - d, P);
    o.hx = f ? P.dx : -P.dx;
    o.hz = f ? P.dz : -P.dz;
    o.x = P.x - o.hz * lado;
    o.z = P.z + o.hx * lado;
  }

  /** Cruzamento onde o sentido acaba (e onde começa). */
  fim(q: Sentido): number {
    const t = this.trechos[q >> 1];
    return q & 1 ? t.b : t.a;
  }
  comeco(q: Sentido): number {
    const t = this.trechos[q >> 1];
    return q & 1 ? t.a : t.b;
  }

  /** Quem sai do cruzamento por um braço. */
  saida(b: Braco): Sentido {
    return b.trecho * 2 + (b.fim ? 0 : 1);
  }

  /** Quanto se vira de um sentido para o outro (rad, positivo = direita). */
  giro(de: Sentido, para: Sentido): number {
    this.em(de, this.trechos[de >> 1].comp, 0, A);
    this.em(para, 0, 0, B);
    return Math.atan2(A.hx * B.hz - A.hz * B.hx, A.hx * B.hx + A.hz * B.hz);
  }

  /** O caminho por dentro do cruzamento, de uma faixa a outra. */
  curva(de: Sentido, ladoDe: number, para: Sentido, ladoPara: number): Curva {
    const ch = `${de}/${ladoDe.toFixed(1)}/${para}/${ladoPara.toFixed(1)}`;
    let c = this.curvas.get(ch);
    if (c) return c;
    const no = this.nos[this.fim(de)];
    c = new Curva(this.porId.length, no, de, para);
    this.em(de, this.trechos[de >> 1].comp, ladoDe, A);
    this.em(para, 0, ladoPara, B);
    c.vira = Math.atan2(A.hx * B.hz - A.hz * B.hx, A.hx * B.hx + A.hz * B.hz);
    if (no.rot) {
      this.pelaRoda(c, no.rot, de, ladoDe, para, ladoPara);
    }
    else {
      bezier(c, A, B, 0.55);
      // encontro grande ou torto: segue pelas próprias ruas em vez de cortar por cima da esquina
      c.sai = this.foraDaRua(c);
      if (c.sai > 0.05 || c.comp > 36) {
        const r = this.pelasRuas(c, de, ladoDe, para, ladoPara);
        if (r) {
          r.sai = this.foraDaRua(r);
          if (r.comp < c.comp * 1.5 + 12 && r.sai < c.sai + 0.05) c = r;
        }
      }
      c.vira = Math.atan2(A.hx * B.hz - A.hz * B.hx, A.hx * B.hx + A.hz * B.hz);
    }
    c.fecha();
    this.porId.push(c);
    this.curvas.set(ch, c);
    return c;
  }

  /** Manobra que não cabe na esquina (por cima da calçada, ou uma volta fechada demais). */
  apertada(de: Sentido, para: Sentido): boolean {
    const a = this.trechos[de >> 1];
    const c = this.curva(de, this.lado(de, 0, a.comp), para, this.lado(para, 0, 0));
    return c.sai > 0.7 || (c.roda < 0 && Math.abs(c.vira) > 2.6);
  }

  /** Quanto o caminho sai do asfalto, no pior ponto (m). */
  private foraDaRua(c: Curva): number {
    let pior = 0;
    for (let i = 0; i < c.x.length; i++) {
      const v = this.d.viaAt(c.x[i], c.z[i], 4);
      pior = Math.max(pior, v ? v.d - v.via.pista / 2 : 5);
    }
    return pior;
  }

  /** Continua pela rua de onde vem até ela encontrar a rua para onde vai (null = não se encontram). */
  private pelasRuas(c: Curva, de: Sentido, ladoDe: number, para: Sentido, ladoPara: number): Curva | null {
    const [t1, t2] = [this.trechos[de >> 1], this.trechos[para >> 1]];
    const r = new Curva(c.id, c.no, de, para);
    const o: Lugar = { x: 0, z: 0, hx: 0, hz: 0 };
    const [s1, s2] = [de & 1 ? t1.s1 : t1.s0, para & 1 ? t2.s0 : t2.s1];
    if (t1.vi === t2.vi && (de & 1) === (para & 1) && (s2 - s1) * (de & 1 ? 1 : -1) > 0) {
      const n = Math.max(2, Math.ceil(Math.abs(s2 - s1) / 1.2));
      for (let i = 0; i <= n; i++) {
        this.em(de, t1.comp + (Math.abs(s2 - s1) * i) / n, ladoDe + (ladoPara - ladoDe) * suave(i / n), o);
        r.poe(o.x, o.z);
      }
      return r;
    }
    // as duas ruas, uma para a frente e outra para trás (com um pedaço reto a mais no fim delas)
    const anda = (q: Sentido, d: number, passo: number, lado: number): [number, number][] => {
      const l: [number, number][] = [];
      const t = this.trechos[q >> 1];
      const total = t.via.s[t.via.s.length - 1];
      for (let k = 0; k <= 80; k++) {
        const e = d + k * passo;
        const s = q & 1 ? t.s0 + e : t.s1 - e;
        const passou = s < 0 ? -s : s > total ? s - total : 0;
        if (passou > 14) break;
        this.em(q, passou ? e - Math.sign(passo) * passou : e, lado, o);
        l.push([o.x + o.hx * passou * Math.sign(passo), o.z + o.hz * passou * Math.sign(passo)]);
      }
      return l;
    };
    const a = anda(de, t1.comp, 1.2, ladoDe);
    const b = anda(para, 0, -1.2, ladoPara);
    for (let i = 0; i + 1 < a.length; i++) {
      for (let j = 0; j + 1 < b.length; j++) {
        const [ax, az, bx, bz] = [a[i + 1][0] - a[i][0], a[i + 1][1] - a[i][1], b[j + 1][0] - b[j][0], b[j + 1][1] - b[j][1]];
        const det = ax * bz - az * bx;
        if (Math.abs(det) < 1e-6) continue;
        const [dx, dz] = [b[j][0] - a[i][0], b[j][1] - a[i][1]];
        const [u, w] = [(dx * bz - dz * bx) / det, (dx * az - dz * ax) / det];
        if (u < 0 || u > 1 || w < 0 || w > 1) continue;
        // esquina arredondada: larga a rua um pouco antes do encontro e pega a outra um pouco depois
        const giro = Math.abs(Math.atan2(-(ax * bz - az * bx), -(ax * bx + az * bz)));
        const corta = Math.min(Math.round((giro > 2.2 ? 5 : c.vira > 0 ? 8 : 11) / 1.2), i, j);
        const [ia, jb] = [Math.max(1, i - corta), Math.max(1, j - corta)];
        for (let k = 0; k <= ia; k++) r.poe(a[k][0], a[k][1]);
        const rumo = (p: [number, number], q: [number, number]) => {
          const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
          return { x: q[0], z: q[1], hx: (q[0] - p[0]) / l, hz: (q[1] - p[1]) / l };
        };
        const sai = rumo(a[ia - 1], a[ia]);
        const chega = rumo(b[jb], b[jb - 1]);
        bezier(r, sai, { ...chega, x: b[jb][0], z: b[jb][1] }, 0.5);
        for (let k = jb - 1; k >= 0; k--) r.poe(b[k][0], b[k][1]);
        return r;
      }
    }
    return null;
  }

  private encostos = new Map<number, Encosto | null>();
  /** Rua que não chega na rotatória: encosta de lado num dos braços dela. Onde e em qual (null = chega sozinha). */
  private encosto(t: Trecho, fim: boolean, no: No): Encosto | null {
    const ch = t.id * 2 + (fim ? 1 : 0);
    const tem = this.encostos.get(ch);
    if (tem !== undefined) return tem;
    const r = no.rot!;
    let acho: Encosto | null = null;
    this.naBoca(t, fim, r);
    if (Math.hypot(P.x - r.x, P.z - r.z) > r.ro + 2.5) {
      const o: Lugar = { x: 0, z: 0, hx: 0, hz: 0 };
      const eu = t.id * 2 + (fim ? 1 : 0);
      let perto = 14;
      for (const b of no.bracos) {
        const h = this.trechos[b.trecho];
        const ate = this.naBoca(h, !!b.fim, r);
        if (h === t || Math.hypot(P.x - r.x, P.z - r.z) > r.ro + 2.5) continue;
        const q = h.id * 2 + b.fim;
        for (let e = -8; e <= ate; e += 1) {
          this.em(q, h.comp + e, 0, A);
          for (let m = 0; m <= 45; m += 1) {
            this.em(eu, t.comp + m, 0, o);
            const d = Math.hypot(o.x - A.x, o.z - A.z);
            if (d > perto - 0.2) continue;
            perto = d;
            this.em(eu, t.comp + m - 9, 0, B);
            acho = { q, em: e, meu: m, ate, direita: (B.z - A.z) * A.hx - (B.x - A.x) * A.hz > 0 };
          }
        }
      }
    }
    this.encostos.set(ch, acho);
    return acho;
  }

  /**
   * Do fim do trecho `q` (que chega na rotatória) até a boca dela, reto pelo braço e ao lado da gota de
   * concreto. Rua que encosta num braço vira nele. Serve também para a saída: o sentido contrário, com o
   * lado trocado, andado de trás para a frente.
   */
  private peloBraco(q: Sentido, lado: number, no: No): Lugar[] {
    const t = this.trechos[q >> 1];
    const l: Lugar[] = [];
    const poe = (s: Sentido, d: number, f: number) => {
      const o: Lugar = { x: 0, z: 0, hx: 0, hz: 0 };
      this.em(s, d, f, o);
      l.push(o);
    };
    const reto = (s: Sentido, d0: number, d1: number, f: number) => {
      const n = Math.max(1, Math.ceil(Math.abs(d1 - d0) / 1.2));
      for (let k = 0; k <= n; k++) poe(s, d0 + ((d1 - d0) * k) / n, f);
    };
    const e = this.encosto(t, !!(q & 1), no);
    if (!e) {
      reto(q, t.comp, t.comp + this.naBoca(t, !!(q & 1), no.rot!), lado);
      return l;
    }
    const h = this.trechos[e.q >> 1];
    const f = Math.sign(lado) * this.noBraco(e, no);
    reto(q, t.comp, t.comp + Math.max(0, e.meu - Math.abs(f) - VIRADA), lado);
    reto(e.q, h.comp + Math.min(e.ate - 0.5, e.em + Math.abs(lado) + VIRADA), h.comp + e.ate, f);
    return l;
  }

  /**
   * Rotatória: segue pelo braço, entra na roda, gira no sentido contrário ao do relógio (visto de cima)
   * e sai pelo outro braço.
   */
  private pelaRoda(c: Curva, r: Roundabout, de: Sentido, ladoDe: number, para: Sentido, ladoPara: number): void {
    const { no } = c;
    const segue = (l: Lugar[]) => l.forEach((p, k) => {
      const a = l[k - 1];
      if (a && Math.hypot(p.x - a.x, p.z - a.z) > 2) {
        bezier(c, a, p, 0.5);
        // (teria de quase voltar para trás)
        if (a.hx * p.hx + a.hz * p.hz < -0.5) c.sai = 9;
      } else c.poe(p.x, p.z);
    });
    const [t1, t2] = [this.trechos[de >> 1], this.trechos[para >> 1]];
    const comeca = (): void => {
      this.em(de, t1.comp, ladoDe, A);
      c.poe(A.x, A.z);
    };
    const e1 = this.encosto(t1, !!(de & 1), no);
    const e2 = this.encosto(t2, !(para & 1), no);
    // da rua que encosta para o próprio braço, ou o contrário: vira à direita sem passar pela rotatória
    if (e1 && !e1.direita && e1.q === (para ^ 1)) {
      const o: Lugar = { x: 0, z: 0, hx: 0, hz: 0 };
      this.em(de, t1.comp + Math.max(0, e1.meu - ladoPara - VIRADA), ladoDe, o);
      comeca();
      this.liga(c, o, para, Math.min(0, ladoDe + VIRADA - e1.em), ladoPara);
      return;
    }
    if (e2 && e2.direita && e2.q === de) {
      const o: Lugar = { x: 0, z: 0, hx: 0, hz: 0 };
      this.em(de, t1.comp + Math.max(0, e2.em - ladoPara - VIRADA), ladoDe, o);
      comeca();
      this.liga(c, o, para, -Math.max(0, e2.meu - ladoDe - VIRADA), ladoPara);
      return;
    }
    const raio = r.ro - r.ri >= 8.5 ? r.ro - (r.ro - r.ri) * 0.36 : (r.ro + r.ri) / 2;
    const ang = (p: Lugar) => Math.atan2(p.z - r.z, p.x - r.x);
    const chega = this.peloBraco(de, ladoDe, no);
    // (a saída é o braço andado de trás para a frente)
    const larga = this.peloBraco(para ^ 1, -ladoPara, no).reverse().map((p) => ({ x: p.x, z: p.z, hx: -p.hx, hz: -p.hz }));
    const a = chega[chega.length - 1];
    const b = larga[0];
    segue(chega);
    c.boca = c.comp;
    // quem chega fica do lado "antes" do braço; quem sai, do lado "depois"
    const entre = (((ang(a) - ang(b)) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const abre = Math.min(0.75, 12 / raio, Math.max(0.35, entre / 2));
    const ini = ang(a) - abre;
    const volta = Math.max(0, entre - 2 * abre);
    if (entre < 0.7 && (e1?.q ?? de) >> 1 !== (e2?.q ?? para) >> 1) {
      // saindo logo no braço seguinte: não chega a entrar na roda
      const antes = c.comp;
      bezier(c, a, b, 0.5);
      c.roda = antes + (c.comp - antes) * 0.35;
    } else {
      const naRoda = (t: number): Lugar => ({ x: r.x + Math.cos(t) * raio, z: r.z + Math.sin(t) * raio, hx: Math.sin(t), hz: -Math.cos(t) });
      bezier(c, a, naRoda(ini), 0.4);
      c.roda = c.comp;
      const n = Math.max(1, Math.round((volta * raio) / 1.2));
      for (let k = 1; k <= n; k++) {
        const p = naRoda(ini - (volta * k) / n);
        c.poe(p.x, p.z);
      }
      bezier(c, naRoda(ini - volta), b, 0.4);
    }
    c.saida = c.comp;
    segue(larga);
    // teria de passar por cima da gota para entrar ou sair
    if ((e1 && !e1.direita) || (e2 && e2.direita)) c.sai = 9;
  }

  /** De `o` até o começo de `para`, entrando nele `d` metros antes (negativo) e seguindo reto. */
  private liga(c: Curva, o: Lugar, para: Sentido, d: number, lado: number): void {
    const b: Lugar = { x: 0, z: 0, hx: 0, hz: 0 };
    c.poe(o.x, o.z);
    this.em(para, d, lado, b);
    bezier(c, o, b, 0.55);
    for (let q = d + 1.2; q < 0; q += 1.2) {
      this.em(para, q, lado, b);
      c.poe(b.x, b.z);
    }
    this.em(para, 0, lado, b);
    c.poe(b.x, b.z);
  }

  /** Dois caminhos do mesmo cruzamento se encontram? */
  cruzam(a: Curva, b: Curva): boolean {
    if (a === b || a.de === b.de) return false;
    const ch = a.id < b.id ? a.id * 65536 + b.id : b.id * 65536 + a.id;
    let q = this.bate.get(ch);
    if (q === undefined) {
      q = false;
      for (let i = 0; i < a.x.length && !q; i++) for (let j = 0; j < b.x.length; j++) if ((a.x[i] - b.x[j]) ** 2 + (a.z[i] - b.z[j]) ** 2 < 2.4 * 2.4) { q = true; break; }
      this.bate.set(ch, q);
    }
    return q;
  }
}

const A: Lugar = { x: 0, z: 0, hx: 0, hz: 0 };
const B: Lugar = { x: 0, z: 0, hx: 0, hz: 0 };

function bezier(c: Curva, a: Lugar, b: Lugar, k: number): void {
  const d = Math.hypot(b.x - a.x, b.z - a.z);
  // quanto mais fechada a curva, mais curto o braço (fica perto de um arco)
  const cos = a.hx * b.hx + a.hz * b.hz;
  const m = d * (cos > 0.95 ? 0.33 : k);
  const n = Math.max(3, Math.ceil(d / 1.1));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    const [q0, q1, q2, q3] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    c.poe(q0 * a.x + q1 * (a.x + a.hx * m) + q2 * (b.x - b.hx * m) + q3 * b.x, q0 * a.z + q1 * (a.z + a.hz * m) + q2 * (b.z - b.hz * m) + q3 * b.z);
  }
}
