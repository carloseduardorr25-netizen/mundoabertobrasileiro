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

/** A quantos metros da rotatória a faixa começa a abrir por causa da gota. */
const GOTA = 16;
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

  /** A curva mais fechada do caminho manda na velocidade. */
  fecha(): this {
    const { x, z } = this;
    for (let k = 2; k < x.length - 2; k++) {
      const [ax, az, bx, bz] = [x[k] - x[k - 2], z[k] - z[k - 2], x[k + 2] - x[k], z[k + 2] - z[k]];
      const giro = Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz));
      const raio = (Math.hypot(ax, az) + Math.hypot(bx, bz)) / 2 / Math.max(giro, 1e-3);
      this.max = Math.min(this.max, Math.max(2.8, Math.sqrt(2.3 * raio)));
    }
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
      this.pontos.push({ id: this.pontos.length, nome, x: x / 10 - ox, z: z / 10 - oz, ang: ang / 1000, abrigo, sentido: trecho * 2 + frente, s: s / 10, d: frente ? s / 10 - t.s0 : t.s1 - s / 10, linhas });
    }
    for (const l of D.linhas) {
      const pontos: Linha['pontos'] = [];
      for (let k = 0; k < l.pontos.length; k += 2) pontos.push({ i: l.pontos[k], ponto: this.pontos[l.pontos[k + 1]] });
      const [de, meio, para] = l.nome.split(' / ');
      const circular = l.codigo === '400';
      this.linhas.push({ id: this.linhas.length, codigo: l.codigo, nome: l.nome, cor: l.cor, rota: l.rota, ida: l.ida, pontos, destino: circular ? [l.nome, l.nome] : [para ?? meio, de] });
    }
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
      const abre = this.gota(t, no);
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
      this.d.viaPoint(t.via, t.b === no ? t.s1 : t.s0, P);
      const a = Math.atan2(P.z - rot!.z, P.x - rot!.x);
      const dif = (b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
      const braco = rot!.arms.reduce((m, b) => (dif(b.ang) < dif(m.ang) ? b : m));
      g = dif(braco.ang) < 0.4 ? Math.min(braco.splitter / 2 + 1.25, t.via.pista / 2 - 1.1) : 0;
      this.gotas.set(ch, g);
    }
    return g;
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
    if (no.rot) this.pelaRoda(c, no.rot, A, B);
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

  /** Rotatória: entra na roda, gira no sentido contrário ao do relógio (visto de cima) e sai. */
  private pelaRoda(c: Curva, r: Roundabout, a: Lugar, b: Lugar): void {
    const raio = r.ro - r.ri >= 8.5 ? r.ro - (r.ro - r.ri) * 0.36 : (r.ro + r.ri) / 2;
    const ang = (p: Lugar) => Math.atan2(p.z - r.z, p.x - r.x);
    const abre = Math.min(0.75, 4.2 / raio);
    // quem chega fica do lado "antes" do braço; quem sai, do lado "depois"
    const ini = ang(a) - abre;
    let volta = ini - (ang(b) + abre);
    volta = ((volta % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    // saindo logo no braço seguinte: não chega a entrar na roda
    if (volta > 2 * Math.PI - 2 * abre - 0.35 && c.de >> 1 !== c.para >> 1) {
      bezier(c, a, b, 0.5);
      c.roda = c.comp * 0.35;
      return;
    }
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
