import { saiDepois } from './coleta';
import * as THREE from 'three';

/**
 * Sons gerados no próprio código (sem arquivos): água, ventilador, chuvisco
 * da TV, rádio tocando um forrozinho, descarga, clique de interruptor.
 * Volume cai com a distância do jogador. O navegador só libera o som depois
 * de um toque ou clique, por isso `unlock()`.
 */
export type LoopKind = 'water' | 'shower' | 'fan' | 'static' | 'tv' | 'flame' | 'radio' | 'brega' | 'reggae' | 'noticia' | 'crickets' | 'fliper' | 'festa' | 'helice' | 'cachoeira' | 'mar' | 'funk' | 'funk2' | 'balada';

/** Batida da música de festa (as luzinhas da carreta piscam junto). */
export const FESTA_BPM = 130;
/** Batidas por minuto das músicas de dançar. */
export const BATIDAS: Partial<Record<LoopKind, number>> = { festa: FESTA_BPM, funk: 130, funk2: 130, balada: 126, radio: 118, brega: 104, reggae: 152 };

export class LoopSound {
  gain = 0;
  /** Velocidade em que o som toca (1 = normal). */
  ritmo = 1;
  node: GainNode | null = null;
  fonte: AudioBufferSourceNode | null = null;
  /** Em que hora do som a música começou (s). */
  inicio = 0;
  constructor(
    public kind: LoopKind,
    public pos: THREE.Vector3,
    public volume: number,
    public range: number,
  ) {}
}

/** Motor de veículo: dente-de-serra grave filtrado; a rotação muda a altura. */
export class EngineSound {
  pos = new THREE.Vector3();
  /** 0 = marcha lenta, 1 = rotação máxima. */
  rpm = 0;
  on = false;
  osc: OscillatorNode | null = null;
  osc2: OscillatorNode | null = null;
  gain: GainNode | null = null;
  constructor(
    public volume: number,
    public range: number,
    public base: number,
  ) {}
}

/** Sirene da viatura (atualize pos e on). */
export class SomDeSirene {
  pos = new THREE.Vector3();
  on = false;
  gain: GainNode | null = null;
}

/** Volume geral. */
const VOLUME = 0.8;

/** Sons de trabalho feitos de notas: [frequência, começo, duração, volume, timbre]. */
export type Nota = [freq: number, quando: number, dura: number, volume: number, tipo: OscillatorType];
const NOTAS: Record<string, Nota[]> = {
  bip: [[1760, 0, 0.09, 0.13, 'square']],
  moeda: [[2300, 0, 0.12, 0.1, 'triangle'], [3100, 0.03, 0.16, 0.07, 'triangle']],
  gaveta: [[1320, 0, 0.35, 0.12, 'triangle'], [1980, 0.07, 0.5, 0.12, 'triangle'], [120, 0, 0.12, 0.2, 'sine']],
  erro: [[220, 0, 0.16, 0.12, 'square'], [165, 0.15, 0.24, 0.12, 'square']],
  estrela: [[660, 0, 0.22, 0.12, 'triangle'], [880, 0.11, 0.22, 0.12, 'triangle'], [1320, 0.22, 0.5, 0.13, 'triangle']],
  // a pancada e os cacos caindo; o cotovelo no vidro que não quebrou; duas notas do alarme; o apito do guarda
  vidro: [[95, 0, 0.12, 0.35, 'sine'], [4100, 0, 0.09, 0.13, 'sawtooth'], [5300, 0.02, 0.12, 0.1, 'square'], [3700, 0.05, 0.2, 0.09, 'triangle'], [6200, 0.1, 0.16, 0.06, 'square'], [4700, 0.17, 0.2, 0.06, 'triangle'], [5600, 0.27, 0.16, 0.04, 'triangle'], [6900, 0.36, 0.14, 0.03, 'triangle']],
  pancada: [[110, 0, 0.13, 0.35, 'sine'], [260, 0, 0.05, 0.1, 'square'], [1900, 0, 0.05, 0.04, 'triangle']],
  alarme: [[880, 0, 0.24, 0.13, 'square'], [660, 0.25, 0.24, 0.13, 'square']],
  apito: [[2350, 0, 0.14, 0.14, 'square'], [2450, 0.16, 0.5, 0.14, 'square']],
};

/** Som de tiro: o estalo (chiado agudo), o corpo (chiado que desce), o baque grave, o eco na rua e o ferro batendo. */
interface SomDeTiro {
  estalo: [corte: number, dura: number, v: number];
  corpo: [de: number, ate: number, dura: number, v: number];
  baque: [de: number, ate: number, dura: number, v: number];
  eco: [dura: number, v: number];
  ferro: number;
  /** Até onde se ouve (m). */
  longe: number;
}
const TIROS = {
  pistola: { estalo: [2600, 0.045, 0.7], corpo: [3400, 420, 0.13, 0.75], baque: [190, 62, 0.1, 0.8], eco: [0.45, 0.13], ferro: 2900, longe: 190 },
  mini: { estalo: [3600, 0.03, 0.55], corpo: [4600, 900, 0.07, 0.6], baque: [240, 95, 0.06, 0.5], eco: [0.25, 0.07], ferro: 3900, longe: 180 },
  sub: { estalo: [2200, 0.035, 0.5], corpo: [2700, 520, 0.09, 0.62], baque: [170, 70, 0.075, 0.62], eco: [0.3, 0.08], ferro: 2300, longe: 190 },
  fuzil: { estalo: [1700, 0.06, 0.9], corpo: [2900, 260, 0.2, 0.95], baque: [135, 42, 0.16, 1.05], eco: [0.75, 0.2], ferro: 1500, longe: 280 },
  precisao: { estalo: [1300, 0.09, 1.1], corpo: [3800, 150, 0.36, 1.1], baque: [105, 30, 0.3, 1.25], eco: [1.9, 0.34], ferro: 1100, longe: 380 },
} satisfies Record<string, SomDeTiro>;
export type NomeDeTiro = keyof typeof TIROS;
/** Barulhos secos das armas: batidas de ferro [tom, quando, volume, quanto dura]. */
const FERROS: Record<string, [number, number, number, number][]> = {
  saca: [[1500, 0, 0.12, 0.05], [2600, 0.09, 0.16, 0.04]],
  guarda: [[1300, 0, 0.1, 0.05]],
  penteSai: [[1900, 0, 0.2, 0.05], [900, 0.05, 0.13, 0.07]],
  penteEntra: [[1100, 0, 0.22, 0.05], [2300, 0.05, 0.24, 0.05]],
  ferrolho: [[1700, 0, 0.22, 0.06], [2500, 0.13, 0.28, 0.05]],
  vazio: [[3100, 0, 0.16, 0.025]],
  pino: [[4200, 0, 0.16, 0.09], [3300, 0.03, 0.1, 0.05]],
  quica: [[1250, 0, 0.18, 0.06]],
  lata: [[2100, 0, 0.24, 0.12], [3150, 0.01, 0.2, 0.16], [1480, 0.12, 0.12, 0.1]],
  lataria: [[820, 0, 0.26, 0.09], [2400, 0, 0.14, 0.05]],
};
export type Voz = 'late' | 'gane' | 'mia' | 'muge' | 'berra' | 'berrinho' | 'relincha' | 'zurra' | 'canta' | 'cacareja' | 'pia' | 'arrulha' | 'bemtevi' | 'gaivota' | 'grasna' | 'cisne' | 'asas';
export type BarulhoDeArma = 'saca' | 'guarda' | 'penteSai' | 'penteEntra' | 'ferrolho' | 'vazio' | 'pino' | 'quica' | 'lata' | 'lataria' | 'parede' | 'corpo' | 'zune' | 'explode' | 'fumaca' | 'soco' | 'vento';

export class AudioManager {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private buffers = new Map<LoopKind, AudioBuffer>();
  private loops: LoopSound[] = [];
  private engines: EngineSound[] = [];
  private sirenes: SomDeSirene[] = [];
  private listener = new THREE.Vector3();

  constructor() {
    const unlock = () => this.unlock();
    for (const ev of ['pointerdown', 'touchstart', 'keydown']) {
      window.addEventListener(ev, unlock, { once: false, passive: true });
    }
  }

  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      this.ctx = new AudioContext();
    } catch {
      return;
    }
    this.master = this.ctx.createGain();
    this.master.gain.value = this.mudo ? 0 : VOLUME * this.volume;
    this.master.connect(this.ctx.destination);
    for (const l of this.loops) this.startLoop(l);
    for (const e of this.engines) this.startEngine(e);
    for (const s of this.sirenes) this.startSirene(s);
  }

  /** Jogo parado (menu aberto): baixa todos os sons. */
  /** Volume que quem joga escolheu (1 = o normal). */
  volume = 1;
  poeVolume(v: number): void {
    this.volume = v;
    this.silencio(this.mudo);
  }
  silencio(sim: boolean): void {
    this.mudo = sim;
    if (this.ctx) this.master.gain.setTargetAtTime(sim ? 0 : VOLUME * this.volume, this.ctx.currentTime, 0.05);
  }
  private mudo = false;

  /** Som de motor que acompanha um veículo (atualize pos, rpm e on). */
  engine(volume = 0.25, range = 30, base = 42): EngineSound {
    const e = new EngineSound(volume, range, base);
    this.engines.push(e);
    if (this.ctx) this.startEngine(e);
    return e;
  }

  /** O veículo deixou de existir: o som dele também. */
  cala(...sons: (EngineSound | SomDeSirene | null)[]): void {
    for (const s of sons) {
      if (!s) continue;
      s.on = false;
      s.gain?.disconnect();
      if (s instanceof EngineSound) {
        for (const o of [s.osc, s.osc2]) o?.stop();
        this.engines.splice(this.engines.indexOf(s), 1);
      } else this.sirenes.splice(this.sirenes.indexOf(s), 1);
    }
  }

  /** Sirene que acompanha um veículo. */
  sirene(): SomDeSirene {
    const s = new SomDeSirene();
    this.sirenes.push(s);
    if (this.ctx) this.startSirene(s);
    return s;
  }

  private startSirene(s: SomDeSirene): void {
    const ctx = this.ctx!;
    // o "uuuóóó": uma onda lenta puxa a nota para cima e para baixo
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = 900;
    const lenta = ctx.createOscillator();
    lenta.type = 'sine';
    lenta.frequency.value = 0.42;
    const puxa = ctx.createGain();
    puxa.gain.value = 360;
    lenta.connect(puxa).connect(o.frequency);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1300;
    f.Q.value = 0.8;
    s.gain = ctx.createGain();
    s.gain.gain.value = 0;
    o.connect(f).connect(s.gain).connect(this.master);
    o.start();
    lenta.start();
  }

  private startEngine(e: EngineSound): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = e.base;
    const o2 = ctx.createOscillator();
    o2.type = 'square';
    o2.frequency.value = e.base * 0.5;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 420;
    const g = ctx.createGain();
    g.gain.value = 0;
    const g2 = ctx.createGain();
    g2.gain.value = 0.5;
    o.connect(f);
    o2.connect(g2).connect(f);
    f.connect(g).connect(this.master);
    o.start();
    o2.start();
    e.osc = o;
    e.osc2 = o2;
    e.gain = g;
  }

  /** Cria um som contínuo parado (volume 0). Use `setOn` para ligar. */
  loop(kind: LoopKind, pos: THREE.Vector3, volume = 0.5, range = 10): LoopSound {
    const l = new LoopSound(kind, pos.clone(), volume, range);
    this.loops.push(l);
    saiDepois(this.loops, l, () => {
      l.gain = 0;
      l.fonte?.stop();
      l.node?.disconnect();
    });
    if (this.ctx) this.startLoop(l);
    return l;
  }

  setOn(l: LoopSound, on: boolean, volume?: number): void {
    if (volume !== undefined) l.volume = volume;
    l.gain = on ? 1 : 0;
    if (on && !l.node && this.ctx) this.startLoop(l);
  }
  /** O DJ troca a música, sem parar a festa. */
  trocaLoop(l: LoopSound, kind: LoopKind): void {
    if (l.kind === kind) return;
    l.fonte?.stop();
    l.node?.disconnect();
    l.fonte = l.node = null;
    l.kind = kind;
    if (this.ctx) this.startLoop(l);
  }

  /** Um chiado com filtro, que some em `dura` segundos. */
  private chiado(t: number, dura: number, v: number, tipo: BiquadFilterType, de: number, ate: number, q = 0.7): void {
    const ctx = this.ctx!;
    const s = ctx.createBufferSource();
    s.buffer = this.buffer('water');
    s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = tipo;
    f.Q.value = q;
    f.frequency.setValueAtTime(de, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(20, ate), t + dura);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
    s.connect(f).connect(g).connect(this.master);
    s.start(t, Math.random() * 1.5);
    s.stop(t + dura + 0.02);
  }
  /** Uma nota que cai (baque) ou fica (ferro). */
  private batida(t: number, de: number, ate: number, dura: number, v: number, tipo: OscillatorType = 'sine'): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = tipo;
    o.frequency.setValueAtTime(de, t);
    o.frequency.exponentialRampToValueAtTime(ate, t + dura);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dura + 0.02);
  }

  /** A plateia: grita e bate palma, ou vaia. */
  multidao(pos: THREE.Vector3, bom: boolean): void {
    if (!this.ctx) return;
    const a = this.attenuation(pos, 110);
    if (a <= 0) return;
    const t = this.ctx.currentTime;
    if (!bom) {
      for (let i = 0; i < 9; i++) this.voz(t + Math.random() * 0.35, [150 + i * 17, 165 + i * 17, 118 + i * 13], 1.5 + Math.random() * 0.5, 0.05 * a, 'sawtooth', 520, 1.2);
      return;
    }
    for (let i = 0; i < 9; i++) this.voz(t + Math.random() * 0.3, [300 + i * 34, 430 + i * 38, 350 + i * 30], 0.9 + Math.random() * 0.7, 0.04 * a, 'sawtooth', 1100, 1);
    for (let i = 0; i < 46; i++) this.chiado(t + 0.15 + Math.random() * 2.1, 0.03, 0.07 * a, 'bandpass', 1300 + Math.random() * 900, 900, 1.1);
  }

  /** O tiro de cada arma. De longe chega abafado e um pouco depois. */
  tiro(arma: NomeDeTiro, pos: THREE.Vector3): void {
    if (!this.ctx) return;
    const q: SomDeTiro = TIROS[arma];
    const d = pos.distanceTo(this.listener);
    const att = this.attenuation(pos, q.longe);
    if (att <= 0) return;
    const t = this.ctx.currentTime + Math.min(0.5, d / 343);
    const perto = Math.max(0.12, 1 - d / 70);
    const tom = 0.95 + Math.random() * 0.1;
    this.chiado(t, q.estalo[1], q.estalo[2] * att * perto, 'highpass', q.estalo[0] * tom, q.estalo[0] * 0.7);
    this.chiado(t, q.corpo[2], q.corpo[3] * att, 'lowpass', q.corpo[0] * tom * (0.3 + 0.7 * perto), q.corpo[1]);
    this.batida(t, q.baque[0] * tom, q.baque[1], q.baque[2], q.baque[3] * att);
    if (perto > 0.6) this.batida(t + 0.018, q.ferro * tom, q.ferro * 0.8, 0.03, 0.05 * att, 'square');
    this.chiado(t + 0.05, q.eco[0], q.eco[1] * att, 'bandpass', 900, 260, 0.5);
    this.chiado(t + 0.17, q.eco[0] * 0.8, q.eco[1] * 0.45 * att, 'bandpass', 600, 200, 0.6);
  }

  /** Os outros barulhos das armas: pente, ferrolho, bala na parede, explosão, fumaça. */
  arma(que: BarulhoDeArma, pos: THREE.Vector3): void {
    if (!this.ctx) return;
    const att = this.attenuation(pos, que === 'explode' ? 420 : que === 'fumaca' || que === 'lataria' || que === 'lata' ? 45 : 26);
    if (att <= 0) return;
    const t = this.ctx.currentTime;
    if (que === 'explode') {
      this.batida(t, 120, 24, 0.9, 1.3 * att);
      this.batida(t, 58, 20, 1.5, 0.9 * att);
      this.chiado(t, 0.09, 0.9 * att, 'highpass', 1500, 700);
      this.chiado(t, 1.1, 1.2 * att, 'lowpass', 2600, 70);
      this.chiado(t + 0.12, 2.6, 0.42 * att, 'lowpass', 700, 60);
    } else if (que === 'fumaca') {
      this.batida(t, 240, 90, 0.12, 0.35 * att);
      this.chiado(t, 3.4, 0.24 * att, 'bandpass', 4200, 2300, 0.8);
    } else if (que === 'parede') {
      this.chiado(t, 0.07, 0.3 * att, 'bandpass', 1700, 700, 0.8);
      this.batida(t, 320, 130, 0.05, 0.16 * att);
    } else if (que === 'corpo') {
      this.chiado(t, 0.07, 0.32 * att, 'lowpass', 900, 240);
      this.batida(t, 150, 70, 0.08, 0.3 * att);
    } else if (que === 'soco') {
      this.chiado(t, 0.05, 0.5 * att, 'bandpass', 1500, 600, 0.9);
      this.chiado(t, 0.1, 0.42 * att, 'lowpass', 700, 160);
      this.batida(t, 170, 58, 0.11, 0.55 * att);
    } else if (que === 'vento') {
      this.chiado(t + 0.05, 0.13, 0.13 * att, 'bandpass', 700, 1900, 1.4);
    } else if (que === 'zune') {
      this.chiado(t, 0.14, 0.2 * att, 'bandpass', 5200, 1700, 5);
    } else for (const [tom, em, v, dura] of FERROS[que]) {
      this.chiado(t + em, dura, v * 0.8 * att, 'bandpass', tom * 1.3, tom, 2.2);
      this.batida(t + em, tom, tom * 0.93, dura * 0.8, v * 0.35 * att, 'triangle');
    }
  }

  /** Uma voz de bicho: uma nota que sobe e desce, passando por uma "boca" (filtro). */
  private voz(t: number, notas: number[], dura: number, v: number, tipo: OscillatorType, boca: number, q = 1.5, treme = 0): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = tipo;
    o.frequency.setValueCurveAtTime(new Float32Array(notas), t, dura);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = boca;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + dura * 0.18);
    g.gain.setValueAtTime(Math.max(0.0002, v), t + dura * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
    if (treme) {
      const l = ctx.createOscillator();
      const k = ctx.createGain();
      l.frequency.value = treme;
      k.gain.value = notas[0] * 0.07;
      l.connect(k).connect(o.frequency);
      l.start(t);
      l.stop(t + dura);
    }
    o.connect(f).connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dura + 0.02);
  }

  /** Vozes dos bichos. */
  bicho(que: Voz, pos: THREE.Vector3, alcance = 32): void {
    if (!this.ctx) return;
    const a = this.attenuation(pos, alcance);
    if (a <= 0) return;
    const t = this.ctx.currentTime + 0.01;
    const n = 0.93 + Math.random() * 0.14;
    const s = (l: number[]) => l.map((q) => q * n);
    if (que === 'late') {
      for (let i = 0; i < 2; i++) {
        this.voz(t + i * 0.26, s([420, 640, 330]), 0.13, 0.55 * a, 'sawtooth', 850, 1.1);
        this.chiado(t + i * 0.26, 0.1, 0.22 * a, 'bandpass', 1300, 600, 1);
      }
    } else if (que === 'gane') this.voz(t, s([900, 1300, 800]), 0.12, 0.22 * a, 'triangle', 1300), this.voz(t + 0.2, s([950, 1350, 850]), 0.12, 0.2 * a, 'triangle', 1300);
    else if (que === 'mia') this.voz(t, s([520, 780, 820, 700, 460]), 0.62, 0.24 * a, 'sawtooth', 1250, 2.6);
    else if (que === 'muge') this.voz(t, s([105, 140, 148, 140, 98]), 1.6, 0.62 * a, 'sawtooth', 420, 1.6), this.voz(t, s([210, 280, 296, 280, 196]), 1.6, 0.1 * a, 'sawtooth', 900, 1.4);
    else if (que === 'berra') this.voz(t, s([330, 380, 370, 320]), 0.85, 0.3 * a, 'sawtooth', 1050, 1.8, 11);
    else if (que === 'berrinho') this.voz(t, s([560, 640, 610, 540]), 0.55, 0.2 * a, 'sawtooth', 1500, 1.8, 13);
    else if (que === 'relincha') {
      this.voz(t, s([950, 1250, 1100, 900, 700, 520, 400]), 1.15, 0.26 * a, 'sawtooth', 1500, 1.1, 14);
      this.chiado(t + 1.1, 0.35, 0.14 * a, 'bandpass', 700, 260, 0.8);
    } else if (que === 'zurra') for (let i = 0; i < 3; i++) this.voz(t + i * 0.72, s([620, 760, 700]), 0.32, 0.26 * a, 'sawtooth', 1300, 1.4), this.voz(t + i * 0.72 + 0.36, s([300, 230, 190]), 0.32, 0.36 * a, 'sawtooth', 620, 1.2);
    else if (que === 'canta') {
      // co-co-ri-cóóó
      const l: [number, number, number[]][] = [[0, 0.16, [560, 700]], [0.2, 0.14, [680, 780]], [0.38, 0.28, [820, 1080, 1020]], [0.7, 0.85, [900, 960, 900, 760, 560]]];
      for (const [q, d, f] of l) this.voz(t + q, s(f), d, 0.3 * a, 'sawtooth', 1500, 1.7);
    } else if (que === 'cacareja') for (let i = 0; i < 4; i++) this.voz(t + i * 0.19, s(i === 3 ? [620, 980, 700] : [480, 560, 430]), i === 3 ? 0.28 : 0.09, 0.17 * a, 'sawtooth', 1250, 1.8);
    else if (que === 'pia') for (let i = 0; i < 3; i++) this.voz(t + i * 0.16, s([3100, 4100, 3300]), 0.075, 0.1 * a, 'sine', 3600, 0.7);
    else if (que === 'arrulha') for (let i = 0; i < 2; i++) this.voz(t + i * 0.55, s([260, 330, 300, 250]), 0.48, 0.2 * a, 'triangle', 420, 1.6, 19);
    else if (que === 'bemtevi') this.voz(t, s([2100, 2700, 2500]), 0.16, 0.2 * a, 'triangle', 2600, 0.8), this.voz(t + 0.2, s([2300, 2500]), 0.1, 0.16 * a, 'triangle', 2600, 0.8), this.voz(t + 0.33, s([2500, 3400, 2300]), 0.34, 0.24 * a, 'triangle', 2900, 0.8);
    else if (que === 'gaivota') for (let i = 0; i < 3; i++) this.voz(t + i * 0.34, s([1100, 1650, 1300, 950]), 0.27, 0.2 * a, 'sawtooth', 1900, 1.6);
    else if (que === 'grasna') for (let i = 0; i < 3; i++) this.voz(t + i * 0.24, s([360, 320, 250]), 0.17, (0.32 - i * 0.07) * a, 'sawtooth', 1250, 2.6);
    else if (que === 'cisne') this.voz(t, s([300, 420, 380]), 0.3, 0.24 * a, 'square', 760, 2), this.voz(t + 0.36, s([340, 460, 360]), 0.34, 0.2 * a, 'square', 760, 2);
    else for (let i = 0; i < 9; i++) this.chiado(t + i * 0.085, 0.06, 0.24 * a * (1 - i * 0.08), 'bandpass', 900, 420, 0.8);
  }

  /** Som curto. */
  /** Toca umas notas agora (campainha do celular, jingle do carro de som). `v`: de 0 a 1. */
  canta(notas: Nota[], v = 1): void {
    if (!this.ctx || v <= 0) return;
    const { ctx } = this;
    const t = ctx.currentTime;
    for (const [f, quando, dura, vol, tipo] of notas) {
      const o = ctx.createOscillator();
      const gg = ctx.createGain();
      o.type = tipo;
      o.frequency.value = f;
      gg.gain.setValueAtTime(0.0001, t + quando);
      gg.gain.linearRampToValueAtTime(vol * v, t + quando + 0.005);
      gg.gain.exponentialRampToValueAtTime(0.0008, t + quando + dura);
      o.connect(gg).connect(this.master);
      o.start(t + quando);
      o.stop(t + quando + dura + 0.03);
    }
  }

  oneShot(kind: 'click' | 'flush' | 'door' | 'ignite' | 'drink' | 'horn' | 'horn2' | 'horn3' | 'bell' | 'sirene' | 'bump' | 'sino' | 'bip' | 'moeda' | 'gaveta' | 'erro' | 'estrela' | 'vidro' | 'pancada' | 'alarme' | 'apito', pos: THREE.Vector3): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const att = this.attenuation(pos, kind === 'sino' || kind === 'sirene' ? 170 : kind === 'alarme' ? 70 : kind === 'vidro' || kind === 'apito' || kind.startsWith('horn') ? 45 : 14);
    if (att <= 0) return;
    const t = ctx.currentTime;
    const g = ctx.createGain();
    g.connect(this.master);
    if (kind === 'horn' || kind === 'horn2' || kind === 'horn3') {
      // buzina "fom-fom": duas notas juntas, rouca
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 1600;
      f.connect(g);
      // (a 3 é a de caminhão e ônibus: grave e cheia)
      const freqs = kind === 'horn' ? [392, 494] : kind === 'horn2' ? [330, 415] : [185, 233, 277];
      for (const fr of freqs) {
        const o = ctx.createOscillator();
        o.type = 'square';
        o.frequency.value = fr;
        o.connect(f);
        o.start(t);
        o.stop(t + 0.5);
      }
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.22 * att, t + 0.02);
      g.gain.setValueAtTime(0.22 * att, t + 0.4);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
      return;
    }
    const notas = NOTAS[kind];
    if (notas) return this.canta(notas, att);
    if (kind === 'sino') {
      // sino de igreja: a batida e as notas que ficam soando
      for (const [f, v, d] of [[262, 0.2, 4.2], [524, 0.16, 3.2], [628, 0.12, 2.4], [786, 0.1, 1.8], [1056, 0.08, 1.2], [1570, 0.05, 0.5]]) {
        const o = ctx.createOscillator();
        const gg = ctx.createGain();
        o.frequency.value = f;
        gg.gain.setValueAtTime(0.0001, t);
        gg.gain.linearRampToValueAtTime(v * att, t + 0.006);
        gg.gain.exponentialRampToValueAtTime(0.0005, t + d);
        o.connect(gg).connect(this.master);
        o.start(t);
        o.stop(t + d + 0.05);
      }
      return;
    }
    if (kind === 'sirene') {
      // sinal da escola: a campainha elétrica, batida bem depressa
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 2100;
      f.Q.value = 1.2;
      const treme = ctx.createOscillator();
      const quanto = ctx.createGain();
      treme.type = 'square';
      treme.frequency.value = 23;
      quanto.gain.value = 0.05 * att;
      treme.connect(quanto).connect(g.gain);
      f.connect(g);
      for (const fr of [1480, 2210, 2960]) {
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.value = fr;
        o.connect(f);
        o.start(t);
        o.stop(t + 1.7);
      }
      treme.start(t);
      treme.stop(t + 1.7);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.055 * att, t + 0.02);
      g.gain.setValueAtTime(0.055 * att, t + 1.45);
      g.gain.linearRampToValueAtTime(0.0001, t + 1.65);
      return;
    }
    if (kind === 'bell') {
      // campainha de bicicleta: "trim-trim"
      for (let i = 0; i < 2; i++) {
        const o = ctx.createOscillator();
        const gg = ctx.createGain();
        o.frequency.value = 2650;
        const t0 = t + i * 0.16;
        gg.gain.setValueAtTime(0.0001, t);
        gg.gain.setValueAtTime(0.2 * att, t0);
        gg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.3);
        o.connect(gg).connect(this.master);
        o.start(t0);
        o.stop(t0 + 0.32);
      }
      return;
    }
    if (kind === 'bump') {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(90, t);
      o.frequency.exponentialRampToValueAtTime(35, t + 0.25);
      g.gain.setValueAtTime(0.6 * att, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      o.connect(g);
      o.start(t);
      o.stop(t + 0.32);
      return;
    }
    if (kind === 'click') {
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = 1800;
      g.gain.setValueAtTime(0.15 * att, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
      o.connect(g);
      o.start(t);
      o.stop(t + 0.05);
      return;
    }
    if (kind === 'door') {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(140, t);
      o.frequency.exponentialRampToValueAtTime(60, t + 0.15);
      g.gain.setValueAtTime(0.35 * att, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      o.connect(g);
      o.start(t);
      o.stop(t + 0.22);
      return;
    }
    if (kind === 'drink') {
      for (let i = 0; i < 3; i++) {
        const o = ctx.createOscillator();
        const gg = ctx.createGain();
        o.frequency.setValueAtTime(300, t + i * 0.28);
        o.frequency.exponentialRampToValueAtTime(140, t + i * 0.28 + 0.12);
        gg.gain.setValueAtTime(0.0001, t);
        gg.gain.setValueAtTime(0.25 * att, t + i * 0.28);
        gg.gain.exponentialRampToValueAtTime(0.001, t + i * 0.28 + 0.15);
        o.connect(gg).connect(this.master);
        o.start(t + i * 0.28);
        o.stop(t + i * 0.28 + 0.2);
      }
      return;
    }
    // descarga e acendedor: ruído filtrado
    const src = ctx.createBufferSource();
    src.buffer = this.buffer('water');
    const f = ctx.createBiquadFilter();
    const dur = kind === 'flush' ? 2.4 : 0.25;
    f.type = kind === 'flush' ? 'lowpass' : 'highpass';
    f.frequency.value = kind === 'flush' ? 900 : 3000;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime((kind === 'flush' ? 0.7 : 0.25) * att, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g);
    src.start(t);
    src.stop(t + dur + 0.1);
  }

  update(listener: THREE.Vector3): void {
    this.listener.copy(listener);
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const l of this.loops) {
      if (!l.node) continue;
      const target = l.gain * l.volume * this.attenuation(l.pos, l.range);
      l.node.gain.setTargetAtTime(target, t, 0.08);
      if (l.fonte && l.fonte.playbackRate.value !== l.ritmo) l.fonte.playbackRate.setTargetAtTime(l.ritmo, t, 0.1);
    }
    for (const e of this.engines) {
      if (!e.gain || !e.osc || !e.osc2) continue;
      const target = e.on ? e.volume * (0.55 + 0.45 * e.rpm) * this.attenuation(e.pos, e.range) : 0;
      e.gain.gain.setTargetAtTime(target, t, 0.06);
      const f = e.base * (1 + e.rpm * 2.4);
      e.osc.frequency.setTargetAtTime(f, t, 0.08);
      e.osc2.frequency.setTargetAtTime(f * 0.5, t, 0.08);
    }
    for (const s of this.sirenes) s.gain?.gain.setTargetAtTime(s.on ? 0.16 * this.attenuation(s.pos, 90) : 0, t, 0.05);
  }

  private attenuation(pos: THREE.Vector3, range: number): number {
    const d = pos.distanceTo(this.listener);
    return Math.max(0, 1 - d / range) ** 1.5;
  }

  private startLoop(l: LoopSound): void {
    // (as músicas de pista só são feitas quando o lugar abre)
    if (!l.gain && (l.kind === 'funk' || l.kind === 'funk2' || l.kind === 'balada')) return;
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.buffer(l.kind);
    src.loop = true;
    const g = ctx.createGain();
    g.gain.value = 0;
    let last: AudioNode = src;
    const filter = (type: BiquadFilterType, freq: number, q = 0.7) => {
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      last.connect(f);
      last = f;
    };
    if (l.kind === 'water') filter('bandpass', 1400, 0.6);
    if (l.kind === 'shower') filter('highpass', 900);
    if (l.kind === 'fan') filter('lowpass', 380);
    if (l.kind === 'tv') filter('bandpass', 900, 1.2);
    if (l.kind === 'flame') filter('lowpass', 500);
    if (l.kind === 'cachoeira') filter('lowpass', 1500, 0.4);
    last.connect(g).connect(this.master);
    l.inicio = ctx.currentTime + Math.random() * 0.1;
    src.start(l.inicio);
    l.node = g;
    l.fonte = src;
  }
  /** Em que ponto a música está (s desde que começou a tocar), ou nada se o som está desligado. */
  fase(l: LoopSound): number | null {
    return this.ctx && l.fonte && this.ctx.state === 'running' ? this.ctx.currentTime - l.inicio : null;
  }

  private buffer(kind: LoopKind): AudioBuffer {
    const key: LoopKind = kind === 'radio' || kind === 'brega' || kind === 'reggae' || kind === 'noticia' || kind === 'fan' || kind === 'crickets' || kind === 'fliper' || kind === 'festa' || kind === 'helice' || kind === 'cachoeira' || kind === 'mar' || kind === 'funk' || kind === 'funk2' || kind === 'balada' ? kind : 'water';
    let b = this.buffers.get(key);
    if (b) return b;
    const ctx = this.ctx!;
    const rate = ctx.sampleRate;
    if (key === 'radio') {
      b = this.forro(ctx);
    } else if (key === 'brega' || key === 'reggae') {
      b = this.banda(ctx, key);
    } else if (key === 'noticia') {
      b = this.locutor(ctx);
    } else if (key === 'festa') {
      b = this.festa(ctx);
    } else if (key === 'funk' || key === 'funk2' || key === 'balada') {
      b = this.pista(ctx, key);
    } else if (key === 'helice') {
      // "tchop-tchop": cada pá que passa empurra o ar, por cima do sopro
      const batidas = 14;
      const len = Math.floor((rate * batidas) / 13);
      b = ctx.createBuffer(1, len, rate);
      const d = b.getChannelData(0);
      const passo = len / batidas;
      let grave = 0;
      for (let i = 0; i < len; i++) {
        const q = (i % passo) / passo;
        grave += (Math.random() * 2 - 1 - grave) * 0.09;
        const bate = Math.exp(-q * 7) * Math.min(1, q * 30);
        d[i] = Math.tanh(grave * (0.7 + 4.2 * bate) + Math.sin(q * passo * ((2 * Math.PI * 58) / rate)) * bate * 0.75);
      }
    } else if (key === 'crickets') {
      // grilos: trens de cricrilados em alturas diferentes, espalhados
      const len = rate * 4;
      b = ctx.createBuffer(1, len, rate);
      const d = b.getChannelData(0);
      for (let k = 0; k < 14; k++) {
        const f = 3900 + Math.random() * 1400;
        const start = Math.random() * 3.4;
        const pulses = 3 + Math.floor(Math.random() * 4);
        const amp = 0.05 + Math.random() * 0.08;
        for (let p = 0; p < pulses; p++) {
          const s0 = Math.floor((start + p * 0.045) * rate);
          const n = Math.floor(0.03 * rate);
          for (let i = 0; i < n && s0 + i < len; i++) {
            const t = i / rate;
            d[s0 + i] += Math.sin(2 * Math.PI * f * t) * Math.sin((Math.PI * i) / n) * amp;
          }
        }
      }
    } else if (key === 'fliper') {
      // várias máquinas ao mesmo tempo: bipes, tirinhos e musiquinhas de onda quadrada
      const len = rate * 6;
      b = ctx.createBuffer(1, len, rate);
      const d = b.getChannelData(0);
      const toca = (ini: number, dur: number, f0: number, f1: number, amp: number) => {
        const s0 = Math.floor(ini * rate);
        const n = Math.floor(dur * rate);
        let fase = 0;
        for (let i = 0; i < n; i++) {
          fase += (f0 + (f1 - f0) * (i / n)) / rate;
          d[(s0 + i) % len] += (fase % 1 < 0.5 ? 1 : -1) * amp * (1 - i / n);
        }
      };
      const escala = [262, 294, 330, 392, 440, 523, 587, 659];
      for (let i = 0; i < 40; i++) toca(i * 0.15, 0.11, escala[(i * 5 + (i >> 3) * 3) % 8], escala[(i * 5 + (i >> 3) * 3) % 8], 0.035);
      for (let i = 0; i < 14; i++) toca(Math.random() * 6, 0.18, 900 + Math.random() * 900, 180, 0.05);
      for (let i = 0; i < 6; i++) for (let k = 0; k < 3; k++) toca(i + Math.random() * 0.3 + k * 0.07, 0.07, 988 + k * 330, 988 + k * 330, 0.045);
    } else if (key === 'cachoeira') {
      // queda d'água: um ronco grave por baixo do chiado, com a força variando devagar
      const len = rate * 5;
      b = ctx.createBuffer(1, len, rate);
      const d = b.getChannelData(0);
      let grave = 0;
      let medio = 0;
      for (let i = 0; i < len; i++) {
        const r = Math.random() * 2 - 1;
        grave += (r - grave) * 0.012;
        medio += (r - medio) * 0.16;
        const q = (i / len) * Math.PI * 2;
        d[i] = grave * (4.4 + Math.sin(q * 3) * 0.7) + medio * (0.75 + 0.12 * Math.sin(q * 5 + 1) + 0.08 * Math.sin(q * 11)) + r * 0.06;
      }
    } else if (key === 'mar') {
      // ondas: o chiado cresce, estoura e escorre de volta pela areia
      const len = rate * 14;
      b = ctx.createBuffer(1, len, rate);
      const d = b.getChannelData(0);
      const vagas = [0.4, 5.2, 9.7];
      let grave = 0;
      let medio = 0;
      for (let i = 0; i < len; i++) {
        const s = i / rate;
        const r = Math.random() * 2 - 1;
        grave += (r - grave) * 0.02;
        medio += (r - medio) * 0.22;
        let forca = 0;
        let areia = 0;
        for (const v of vagas) {
          const t = (s - v + 14) % 14;
          forca += t < 1.5 ? (t / 1.5) ** 2 : Math.exp(-(t - 1.5) * 0.95);
          areia += t > 2 && t < 5.4 ? Math.sin(((t - 2) / 3.4) * Math.PI) : 0;
        }
        d[i] = grave * (1.5 + forca * 2.2) + medio * (0.12 + 0.6 * forca) + (r - medio) * 0.07 * areia;
      }
    } else if (key === 'fan') {
      // ruído marrom (grave) com leve pulsação das pás
      const len = rate * 2;
      b = ctx.createBuffer(1, len, rate);
      const d = b.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
        d[i] = last * 3.5 * (0.85 + 0.15 * Math.sin((i / rate) * Math.PI * 2 * 12));
      }
    } else {
      const len = rate * 2;
      b = ctx.createBuffer(1, len, rate);
      const d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    this.buffers.set(key, b);
    return b;
  }

  /** Música de carreta de festa, feita aqui mesmo: bumbo em todo tempo, palmas, baixo no contratempo e um tecladinho. */
  private festa(ctx: AudioContext): AudioBuffer {
    const rate = 22050;
    const meio = 60 / FESTA_BPM / 2;
    const len = Math.floor(meio * 32 * rate);
    const b = ctx.createBuffer(1, len, rate);
    const d = b.getChannelData(0);
    const add = (start: number, dur: number, fn: (t: number) => number) => {
      const s0 = Math.floor(start * rate);
      const n = Math.floor(dur * rate);
      for (let i = 0; i < n; i++) d[(s0 + i) % len] += fn(i / rate);
    };
    const nota = (n: number) => 440 * Math.pow(2, n / 12);
    const baixo = [-36, -36, -31, -29];
    for (let k = 0; k < 32; k++) {
      const t0 = k * meio;
      if (k % 2 === 0) add(t0, 0.26, (t) => Math.sin(2 * Math.PI * (46 * t + 5.2 * (1 - Math.exp(-t * 34)))) * Math.exp(-t * 11) * 0.85);
      if (k % 4 === 2) add(t0, 0.13, (t) => (Math.random() * 2 - 1) * Math.exp(-t * 26) * 0.32);
      add(t0, 0.05, (t) => (Math.random() * 2 - 1) * Math.exp(-t * (k % 2 ? 60 : 110)) * 0.12);
      const f = nota(baixo[k >> 3] + (k % 8 === 7 ? 12 : 0)) * 2;
      if (k % 2) add(t0, meio * 0.9, (t) => (((f * t) % 1) * 2 - 1) * Math.min(1, t * 90) * Math.exp(-t * 7) * 0.3);
    }
    // melodia em lá menor (null = pausa)
    const canto = [12, null, 12, 15, null, 12, 10, 7, 12, null, 12, 15, 17, null, 15, 12, 10, null, 10, 14, null, 10, 7, 5, 7, 7, null, 10, 12, null, 11, null];
    for (const [k, n] of canto.entries()) {
      if (n === null) continue;
      const f = nota(n);
      add(k * meio, meio * 1.5, (t) => ((f * t) % 1 < 0.5 ? 1 : -1) * Math.min(1, t * 120) * Math.exp(-t * 7) * 0.085 + (((f * 1.006 * t) % 1) * 2 - 1) * Math.exp(-t * 6) * 0.07);
    }
    for (let i = 0; i < len; i++) d[i] = Math.tanh(d[i] * 1.2);
    return b;
  }

  /**
   * As músicas de pista, feitas aqui nota por nota: dois funks (o pancadão seco e o mais cantado) e a
   * eletrônica da balada. Oito compassos que se emendam.
   */
  private pista(ctx: AudioContext, qual: 'funk' | 'funk2' | 'balada'): AudioBuffer {
    const rate = 22050;
    const passo = 60 / BATIDAS[qual]! / 4;
    const len = Math.floor(passo * 128 * rate);
    const b = ctx.createBuffer(1, len, rate);
    const d = b.getChannelData(0);
    const poe = (ini: number, dur: number, fn: (t: number) => number) => {
      const s0 = Math.floor(ini * passo * rate);
      const n = Math.floor(dur * rate);
      for (let i = 0; i < n; i++) d[(s0 + i) % len] += fn(i / rate);
    };
    const nota = (n: number) => 440 * 2 ** (n / 12);
    const bumbo = (k: number, v: number) => poe(k, 0.3, (t) => Math.sin(2 * Math.PI * (45 * t + 6.4 * (1 - Math.exp(-t * 30)))) * Math.exp(-t * 9.5) * v);
    const caixa = (k: number, v: number, f = 210) => poe(k, 0.13, (t) => ((Math.random() * 2 - 1) * 0.7 + Math.sin(2 * Math.PI * f * t) * 0.7) * Math.exp(-t * 30) * v);
    const tambor = (k: number, f: number, v: number) => poe(k, 0.17, (t) => Math.sin(2 * Math.PI * f * (t + 0.012 * (1 - Math.exp(-t * 50)))) * Math.exp(-t * 22) * v);
    const prato = (k: number, v: number, dura = 0.05) => poe(k, dura, (t) => (Math.random() * 2 - 1) * Math.exp((-t * 4) / dura) * v);
    const serra = (k: number, dur: number, f: number, v: number, cai = 6) => poe(k, dur, (t) => (((f * t) % 1) * 2 - 1 + (((f * 1.007 * t) % 1) * 2 - 1)) * Math.min(1, t * 200) * Math.min(1, (dur - t) * 60) * Math.exp(-t * cai) * v);
    const grave = (k: number, dur: number, n: number, v: number) => poe(k, dur, (t) => Math.tanh(2.2 * Math.sin(2 * Math.PI * nota(n) * t)) * Math.min(1, t * 150) * Math.min(1, (dur - t) * 50) * v);
    if (qual === 'balada') {
      // quatro bumbos, baixo no contratempo, acordes cortados e um arpejo que sobe
      const acordes = [[-15, -12, -8], [-19, -15, -12], [-12, -8, -5], [-14, -10, -7]];
      for (let c = 0; c < 8; c++) {
        const a = acordes[c >> 1];
        for (let k = 0; k < 16; k++) {
          const t = c * 16 + k;
          if (k % 4 === 0) bumbo(t, 0.8);
          if (k % 8 === 4) caixa(t, 0.26, 190);
          if (k % 4 === 2) (prato(t, 0.16, 0.11), grave(t, passo * 1.7, a[0] - 24, 0.27));
          if (k % 2) prato(t, 0.05);
          if ([0, 3, 6, 11, 14].includes(k)) for (const n of a) serra(t, passo * 1.1, nota(n + 12), 0.028, 9);
          const arp = [...a, a[0] + 12, a[2], a[1], a[0] + 12, a[2]][(k + c * 3) % 8];
          if (c >= 4 || k % 4 === 0) poe(t, 0.16, (q) => Math.sin(2 * Math.PI * nota(arp + 24) * q) * Math.exp(-q * 20) * 0.09);
        }
      }
    } else {
      const cantado = qual === 'funk2';
      const baixo = cantado ? [-31, -31, -27, -29] : [-29, -29, -29, -32];
      for (let c = 0; c < 8; c++) {
        const t0 = c * 16;
        for (const [k, v] of [[0, 1], [6, 0.7], [10, 0.9]] as const) bumbo(t0 + k, v * 0.85);
        for (const k of [3, 7, 12]) caixa(t0 + k, 0.3);
        // os tambores que respondem ao bumbo
        for (const [k, f] of [[2, 310], [5, 240], [8, 310], [11, 240], [13, 200], [14, 260], [15, 330]] as const) if ((k + c) % 5) tambor(t0 + k, f, 0.24);
        for (let k = 0; k < 16; k += 2) prato(t0 + k, 0.045);
        for (const [k, n] of [[0, 0], [6, 0], [10, 3]] as const) grave(t0 + k, passo * 2.4, baixo[c >> 1] + n, 0.3);
        // o toque de metal do pancadão, ou a melodia do mais cantado
        const linha = cantado ? [[0, 5, 2], [3, 8, 2], [6, 12, 3], [10, 10, 2], [13, 8, 2]] : c % 2 ? [[2, 7, 1], [4, 7, 1], [10, 6, 1], [12, 3, 2]] : [[0, 7, 1], [3, 7, 1], [6, 10, 2]];
        for (const [k, n, dura] of linha) serra(t0 + k, passo * dura, nota(n - (cantado ? [12, 12, 8, 10][c >> 1] : 12)), cantado ? 0.06 : 0.085, cantado ? 3 : 7);
      }
      // o "ê!" da galera no fim de cada frase
      for (const c of [3, 7]) for (const f of [232, 262, 311]) poe(c * 16 + 12, 0.34, (t) => (((f * (1 - t * 0.16) * t) % 1 < 0.2 ? 1 : -0.25) * Math.sin(2 * Math.PI * 620 * t)) * Math.min(1, t * 40) * Math.exp(-t * 6) * 0.1);
    }
    for (let i = 0; i < len; i++) d[i] = Math.tanh(d[i] * 1.15) * 0.92;
    return b;
  }

  /**
   * Um forrozinho de rádio AM sintetizado: zabumba, triângulo e uma
   * "sanfona" (onda dente-de-serra). Toca em loop.
   */
  /** Banda pequena de rádio: bateria, baixo, teclado e uma melodia, com o balanço de cada estilo. */
  private banda(ctx: AudioContext, estilo: 'brega' | 'reggae'): AudioBuffer {
    const rate = 22050;
    const reggae = estilo === 'reggae';
    const col = 60 / (reggae ? 76 : 104) / 2;
    const acordes = reggae ? [220, 293.66, 220, 329.63] : [261.63, 220, 174.61, 196];
    const menor = reggae ? [true, false, true, false] : [false, true, false, false];
    const len = Math.floor(col * 8 * 4 * rate);
    const b = ctx.createBuffer(1, len, rate);
    const d = b.getChannelData(0);
    const poe = (ini: number, dur: number, fn: (t: number) => number) => {
      const s0 = Math.floor(ini * rate);
      const n = Math.floor(dur * rate);
      for (let i = 0; i < n; i++) d[(s0 + i) % len] += fn(i / rate);
    };
    const bumbo = (t: number, v: number) => poe(t, 0.26, (q) => Math.sin(2 * Math.PI * (52 * q + 5 * (1 - Math.exp(-q * 34)))) * Math.exp(-q * 15) * v);
    const chimbal = (t: number, v: number) => poe(t, 0.05, (q) => (Math.random() * 2 - 1) * Math.exp(-q * 90) * v);
    const caixa = (t: number, v: number) => poe(t, 0.14, (q) => ((Math.random() * 2 - 1) * 0.8 + Math.sin(2 * Math.PI * 190 * q) * 0.6) * Math.exp(-q * 27) * v);
    const orgao = (f: number, t: number, dur: number, v: number) => poe(t, dur, (q) => (Math.sin(2 * Math.PI * f * q) + 0.45 * Math.sin(4 * Math.PI * f * q) + 0.2 * Math.sin(6 * Math.PI * f * q)) * Math.min(1, q * 70) * Math.min(1, (dur - q) * 40) * v);
    acordes.forEach((r, c) => {
      const t0 = c * col * 8;
      const triade = [r, r * (menor[c] ? 1.1892 : 1.2599), r * 1.4983];
      for (let k = 0; k < 8; k++) {
        chimbal(t0 + k * col, k % 2 ? 0.1 : 0.06);
        // no reggae o acorde cai no contratempo e o bumbo só no terceiro tempo; na romântica o acorde segura
        if (reggae && k % 2) for (const f of triade) orgao(f, t0 + k * col, col * 0.45, 0.075);
        if (!reggae && k % 4 === 0) for (const f of triade) orgao(f, t0 + k * col, col * 3.8, 0.04);
      }
      if (reggae) bumbo(t0 + 4 * col, 0.85), caixa(t0 + 4 * col, 0.2);
      else for (const [k, v] of [[0, 0.75], [3, 0.5], [4, 0.7]]) bumbo(t0 + k * col, v);
      if (!reggae) caixa(t0 + 2 * col, 0.2), caixa(t0 + 6 * col, 0.24);
      const baixo = reggae ? [[0, 1], [1.5, 1], [3, 1.4983], [5, 1.3348], [6, 1]] : [[0, 1], [3, 1], [4, 1.4983], [6, 1.4983]];
      for (const [k, m] of baixo) poe(t0 + k * col, col * 1.3, (q) => Math.tanh(1.6 * Math.sin((2 * Math.PI * r * m * q) / 4)) * Math.exp(-q * 3.2) * Math.min(1, q * 120) * 0.3);
    });
    // a melodia: guitarra chorosa na romântica, escaleta no reggae
    const nota = (s: number) => 440 * 2 ** (s / 12);
    const linha: [number, number, number][] = reggae
      ? [[1, 0, 1], [2, 3, 1], [3, 5, 2], [9, 5, 1], [10, 2, 2], [13, 0, 2], [17, 7, 1], [18, 5, 1], [19, 3, 2], [25, 2, 1], [26, -1, 1], [27, -5, 3]]
      : [[0, 7, 3], [3, 5, 1], [4, 3, 3], [8, 3, 2], [10, 5, 2], [12, 7, 3], [16, 8, 3], [19, 7, 1], [20, 5, 3], [24, 5, 2], [26, 3, 2], [28, 2, 4]];
    for (const [k, s, n] of linha) {
      const f = nota(s);
      const dur = n * col * 0.96;
      let fase = 0;
      poe(k * col, dur, (q) => {
        fase += (f * (1 + 0.008 * Math.sin(2 * Math.PI * 5.4 * q) * Math.min(1, q * 4))) / rate;
        const w = reggae ? (fase % 1 < 0.35 ? 1 : -0.55) * 0.6 : Math.sin(2 * Math.PI * fase) + 0.35 * Math.sin(4 * Math.PI * fase) + 0.16 * Math.sin(6 * Math.PI * fase);
        return w * Math.min(1, q * 45) * Math.min(1, (dur - q) * 20) * (reggae ? 0.075 : 0.11);
      });
    }
    for (let i = 0; i < len; i++) d[i] = Math.tanh(d[i] * 1.25) * 0.85 + (Math.random() * 2 - 1) * 0.01;
    return b;
  }

  /** Locutor de AM: sílabas de uma voz grave por um alto-falante pequeno, sem palavra nenhuma. */
  private locutor(ctx: AudioContext): AudioBuffer {
    const rate = 16000;
    const len = rate * 9;
    const b = ctx.createBuffer(1, len, rate);
    const d = b.getChannelData(0);
    // cada vogal: as duas alturas da boca
    const bocas = [[720, 1240], [480, 1900], [320, 2200], [500, 900], [350, 720]];
    let t = 0.1;
    let k = 0;
    while (t < 8.6) {
      const pausa = k % 11 === 10 ? 0.42 : k % 4 === 3 ? 0.09 : 0.02;
      const dur = 0.1 + ((k * 37) % 7) * 0.012;
      const [f1, f2] = bocas[(k * 7 + (k >> 2)) % 5];
      const f0 = 118 + Math.sin(k * 1.7) * 16 - (k % 11) * 2.4;
      const s0 = Math.floor(t * rate);
      let fase = 0;
      let [a1, a2, c1, c2] = [0, 0, 0, 0];
      for (let i = 0; i < dur * rate && s0 + i < len; i++) {
        fase += f0 / rate;
        const fonte = (fase % 1 < 0.12 ? 1 : -0.13) + (i < 0.022 * rate ? (Math.random() * 2 - 1) * 0.7 : 0);
        // dois tubos que ressoam, um atrás do outro
        const q1 = 2 * Math.cos((2 * Math.PI * f1) / rate) * 0.965 * a1 - 0.931 * a2 + fonte * 0.06;
        [a2, a1] = [a1, q1];
        const q2 = 2 * Math.cos((2 * Math.PI * f2) / rate) * 0.955 * c1 - 0.912 * c2 + fonte * 0.05;
        [c2, c1] = [c1, q2];
        d[s0 + i] += (q1 * 0.6 + q2 * 0.5) * Math.sin((Math.PI * i) / (dur * rate)) ** 0.5;
      }
      t += dur + pausa;
      k++;
    }
    for (let i = 0; i < len; i++) d[i] = Math.tanh(d[i] * 1.6) * 0.7 + (Math.random() * 2 - 1) * 0.022;
    return b;
  }

  private forro(ctx: AudioContext): AudioBuffer {
    const rate = 22050;
    const bpm = 118;
    const eighth = 60 / bpm / 2;
    const bars = 4;
    const len = Math.floor(eighth * 8 * bars * rate);
    const b = ctx.createBuffer(1, len, rate);
    const d = b.getChannelData(0);
    const add = (start: number, dur: number, fn: (t: number) => number) => {
      const s0 = Math.floor(start * rate);
      const n = Math.floor(dur * rate);
      for (let i = 0; i < n && s0 + i < len; i++) d[s0 + i] += fn(i / rate);
    };
    for (let bar = 0; bar < bars; bar++) {
      const t0 = bar * eighth * 8;
      // baião: zabumba no 1, no "e" do 2 e no 4 (aprox.)
      for (const e of [0, 3, 4, 7]) {
        const strong = e === 0 || e === 4;
        add(t0 + e * eighth, 0.3, (t) => Math.sin(2 * Math.PI * (strong ? 70 : 95) * t * (1 - t)) * Math.exp(-t * 14) * (strong ? 0.8 : 0.45));
      }
      // triângulo em semicolcheias, aberto no contratempo
      for (let s = 0; s < 16; s++) {
        const open = s % 4 === 2;
        add(t0 + s * (eighth / 2), 0.12, (t) => (Math.sin(2 * Math.PI * 4200 * t) + 0.5 * Math.sin(2 * Math.PI * 6100 * t)) * Math.exp(-t * (open ? 25 : 60)) * 0.09);
      }
    }
    // sanfona: escala mixolídia de Sol
    const notes = [392, 440, 494, 523, 587, 659, 698, 784];
    const melody = [4, 4, 5, 4, 3, 2, 1, 2, 3, 3, 4, 3, 2, 1, 0, 1, 4, 4, 5, 7, 6, 5, 4, 3, 2, 3, 4, 2, 1, 0, 0, -1];
    melody.forEach((n, i) => {
      if (n < 0) return;
      const f = notes[n];
      add(i * eighth, eighth * 0.95, (t) => {
        const vib = 1 + 0.006 * Math.sin(2 * Math.PI * 6 * t);
        const ph = (f * vib * t) % 1;
        const ph2 = (f * 1.004 * t) % 1;
        const env = Math.min(1, t * 60) * Math.exp(-t * 2);
        return ((ph * 2 - 1) + (ph2 * 2 - 1)) * 0.07 * env;
      });
    });
    // chiado de rádio
    for (let i = 0; i < len; i++) d[i] = Math.tanh(d[i] * 1.4) + (Math.random() * 2 - 1) * 0.012;
    return b;
  }
}
