import { escreve, mede } from './fonte';

/** Casas do terreiro e o tamanho de cada uma, em pontos do visor. */
const [C, L, Q] = [18, 13, 7];
type P = [x: number, y: number];
const FORMIGA = ['.1.1.', '..1..', '11111', '..1..', '1.1.1'];
const GRILO = ['....1', '11.11', '.1111', '1.1.1', '1...1'];

/**
 * Calango Comilão: o calango anda pelo terreiro comendo formiga; cada uma deixa o rabo maior. O grilo
 * vale mais e foge depois de um tempo. Bateu na cerca ou no próprio rabo, acabou.
 */
export class Calango {
  pontos = 0;
  acabou = false;
  corpo: P[] = [];
  bicho: P = [0, 0];
  grilo: { p: P; falta: number } | null = null;
  private rumo: P = [1, 0];
  private fila: P[] = [];
  private t = 0;
  private comeu = 0;

  constructor(private som: (s: 'come' | 'grilo' | 'fim') => void, private sorte: () => number = Math.random) {
    this.corpo = [[6, 6], [5, 6], [4, 6], [3, 6]];
    this.bicho = this.livre();
  }

  private livre(): P {
    for (let i = 0; i < 400; i++) {
      const p: P = [Math.floor(this.sorte() * C), Math.floor(this.sorte() * L)];
      if (!this.corpo.some((q) => q[0] === p[0] && q[1] === p[1]) && !(this.bicho[0] === p[0] && this.bicho[1] === p[1])) return p;
    }
    return [0, 0];
  }

  vira(x: number, y: number): void {
    const de = this.fila[this.fila.length - 1] ?? this.rumo;
    if ((de[0] === -x && de[1] === -y) || (de[0] === x && de[1] === y) || this.fila.length > 2) return;
    this.fila.push([x, y]);
  }

  /** Segundos por passo: vai apertando. */
  get passo(): number {
    return Math.max(0.09, 0.24 - this.comeu * 0.006);
  }

  update(dt: number): void {
    if (this.acabou) return;
    this.t += dt;
    if (this.grilo && (this.grilo.falta -= dt) <= 0) this.grilo = null;
    while (this.t >= this.passo && !this.acabou) {
      this.t -= this.passo;
      this.anda();
    }
  }
  private anda(): void {
    this.rumo = this.fila.shift() ?? this.rumo;
    const p: P = [this.corpo[0][0] + this.rumo[0], this.corpo[0][1] + this.rumo[1]];
    const nela = (q: P | undefined) => !!q && q[0] === p[0] && q[1] === p[1];
    if (p[0] < 0 || p[1] < 0 || p[0] >= C || p[1] >= L || this.corpo.slice(0, -1).some(nela)) {
      this.acabou = true;
      return this.som('fim');
    }
    this.corpo.unshift(p);
    if (nela(this.bicho)) {
      this.pontos += 5;
      this.comeu++;
      this.bicho = this.livre();
      if (this.comeu % 6 === 0) this.grilo = { p: this.livre(), falta: 6 };
      return this.som('come');
    }
    if (nela(this.grilo?.p)) {
      this.pontos += 25;
      this.grilo = null;
      this.som('grilo');
    }
    this.corpo.pop();
  }

  desenha(g: CanvasRenderingContext2D, recorde: number): void {
    escreve(g, String(this.pontos), 2, 0);
    const r = `Recorde ${Math.max(recorde, this.pontos)}`;
    escreve(g, r, 126 - mede(r), 0);
    g.fillRect(0, 11, 128, 1);
    // a cerca: moirões e um arame
    g.fillRect(0, 104, 128, 1);
    g.fillRect(0, 11, 1, 94);
    g.fillRect(127, 11, 1, 94);
    const em = (p: P): P => [1 + p[0] * Q, 13 + p[1] * Q];
    const poe = (d: string[], p: P) => { const [x, y] = em(p); d.forEach((l, j) => [...l].forEach((c, i) => c === '1' && g.fillRect(x + 1 + i, y + 1 + j, 1, 1))); };
    poe(FORMIGA, this.bicho);
    if (this.grilo && (this.grilo.falta > 2 || Math.floor(this.grilo.falta * 5) % 2)) poe(GRILO, this.grilo.p);
    const n = this.corpo.length;
    this.corpo.forEach((p, i) => {
      const [x, y] = em(p);
      const antes = this.corpo[i - 1];
      const depois = this.corpo[i + 1];
      // o rabo afina até a ponta; as patas saem do segundo e do quarto pedaço
      const g0 = i === 0 ? 0 : i > n - 2 ? 3 : i > n - 4 ? 2 : 1;
      const t = Q - g0 * 2;
      g.fillRect(x + g0, y + g0, t, t);
      if (antes) {
        const [dx, dy] = [antes[0] - p[0], antes[1] - p[1]];
        g.fillRect(x + (dx < 0 ? 0 : dx > 0 ? g0 : g0), y + (dy < 0 ? 0 : g0), dx ? Q - g0 : t, dy ? Q - g0 : t);
      }
      if ((i === 1 || i === 3) && antes && depois) {
        const deitado = antes[1] === p[1];
        if (deitado) (g.fillRect(x + 3, y - 1, 1, 1), g.fillRect(x + 3, y + Q, 1, 1));
        else (g.fillRect(x - 1, y + 3, 1, 1), g.fillRect(x + Q, y + 3, 1, 1));
      }
    });
    // o olho, e a língua de vez em quando
    const [hx, hy] = em(this.corpo[0]);
    const [rx, ry] = this.rumo;
    g.clearRect(hx + 3 + rx - (ry ? 1 : 0), hy + 3 + ry - (rx ? 1 : 0), 2, 2);
    if (Math.floor(this.t * 3 + n) % 2) g.fillRect(hx + 3 + rx * 4, hy + 3 + ry * 4, 1, 1);
  }
}
