import * as THREE from 'three';
import type { V3 } from '../city/malha';
import type { Comodo } from '../comodos';
import { materialDeDentro, type LuzDaSala } from './material';
import { Molde, type Cor, type Tapa } from './molde';
import type { Material } from './texturas';

/**
 * Abertura para a rua (porta, janela): plano `p` no eixo dado, de a0 a a1 na largura e de y0 a y1.
 * No eixo y é o céu aberto: `p` é a altura, a0 a a1 vale no x e y0 a y1 no z.
 */
export interface Vao {
  eixo: 'x' | 'z' | 'y';
  p: number;
  a0: number;
  a1: number;
  y0: number;
  y1: number;
}

/** Buraco numa parede (porta ou janela), na medida ao longo dela. */
export type Buraco = [a0: number, a1: number, y0: number, y1: number];

export interface MedidaDaSala {
  /** Claridade do dia a mais (cômodo de janela pequena). */
  claro?: number;
  /** Faces de dentro das paredes, piso e teto. */
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  y0: number;
  y1: number;
  vaos: Vao[];
  corDaLampada?: string;
  /** Força de cada lâmpada. */
  forca?: number;
}

/** Direções fixas em volta de um ponto, para o escuro dos cantos (as mesmas em todos: a luz muda sem mancha). */
const EM_VOLTA: V3[] = Array.from({ length: 18 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 18;
  const r = Math.sqrt(1 - y * y);
  const a = i * 2.399963;
  return [Math.cos(a) * r, y, Math.sin(a) * r];
});
/** Até onde um móvel escurece o que está perto (m). */
const ALCANCE = 1.3;

/**
 * Interior com tudo numa malha só (piso, paredes, móveis, produtos) e a luz já calculada em cada
 * vértice: lâmpadas do teto com a sombra dos móveis, claridade que entra pela porta e pelas janelas,
 * e o escuro dos cantos.
 */
export class Sala {
  readonly m = new Molde();
  readonly luz: LuzDaSala = {
    acesa: { value: 0 },
    ligado: { value: 1 },
    aberta: { value: 1 },
    cor: { value: new THREE.Color('#f4f7ff') },
    lamp: { value: [new THREE.Vector3(0, -1e4, 0), new THREE.Vector3(0, -1e4, 0)] },
    vao: { value: new THREE.Vector4(1, -1, 1, 0) },
    vaoE: { value: new THREE.Vector2(1e6, 0) },
  };
  readonly material = materialDeDentro(this.luz);
  /** Vidros (vitrine, porta de geladeira, tampo): malha à parte, transparente. */
  readonly vidro = new Molde();
  /** Lâmpadas do teto: posição e direção do tubo. */
  private lampadas: { p: V3; ry: number }[] = [];
  private moveis: { molde: Molde; malha: THREE.Mesh }[] = [];
  readonly malhas: THREE.Mesh[] = [];
  /** Portas para os outros cômodos (abertas ou fechadas). */
  readonly passagens: { vao: Vao; para: Sala }[] = [];
  /** Milissegundos gastos no cálculo da luz (para medir). */
  tempo = 0;

  /** Caminhos do olhar até a rua: as portas de dentro que ele atravessa e, por último, a porta ou janela de fora. */
  saidas(veio: Sala[] = [], portas: Vao[] = []): Vao[][] {
    const visto = [...veio, this];
    return [...this.o.vaos.map((v) => [...portas, v]), ...this.passagens.filter((p) => !visto.includes(p.para)).flatMap((p) => p.para.saidas(visto, [...portas, p.vao]))];
  }

  constructor(
    readonly comodo: Comodo,
    readonly o: MedidaDaSala,
  ) {
    if (o.corDaLampada) this.luz.cor.value.set(o.corDaLampada);
    // a maior abertura é a que reflete no piso
    const v = o.vaos.filter((q) => q.eixo !== 'y').sort((a, b) => (b.a1 - b.a0) * (b.y1 - b.y0) - (a.a1 - a.a0) * (a.y1 - a.y0))[0];
    if (v) {
      this.luz.vao.value.set(v.a0, v.a1, v.y0, v.y1);
      this.luz.vaoE.value.set(v.p, v.eixo === 'x' ? 1 : 0);
    }
  }

  dentro(p: { x: number; y: number; z: number }): boolean {
    const { o } = this;
    return p.x > o.x0 - 0.15 && p.x < o.x1 + 0.15 && p.z > o.z0 - 0.15 && p.z < o.z1 + 0.15 && p.y > o.y0 - 0.3 && p.y < o.y1 + 0.2;
  }

  /** Lâmpada tubular no teto. */
  lampada(p: V3, ry = 0): void {
    const n = this.lampadas.push({ p, ry });
    if (n <= 2) {
      this.luz.lamp.value[n - 1].set(...p);
      if (n === 1) this.luz.lamp.value[1].set(p[0], -1e4, p[2]);
    }
  }

  // ------------------------------------------------------------------ casca

  private linhas(a: number, b: number, passo: number, extras: number[]): number[] {
    const out = [a, b, ...extras.filter((e) => e > a + 0.01 && e < b - 0.01)];
    const n = Math.max(1, Math.round((b - a) / passo));
    for (let i = 1; i < n; i++) {
      const q = a + ((b - a) * i) / n;
      if (!out.some((e) => Math.abs(e - q) < passo * 0.3)) out.push(q);
    }
    return [...new Set(out)].sort((x, y) => x - y);
  }

  /** Piso inteiro; `outro` troca o material em algum pedaço. */
  piso(mat: Material, cor: Cor, outro?: (x: number, z: number) => [Material, Cor] | 'buraco' | null, linhas: { x?: number[]; z?: number[] } = {}, passo = 0.36): void {
    const { x0, z0, x1, z1, y0 } = this.o;
    this.m.grade(this.linhas(x0, x1, passo, linhas.x ?? []), this.linhas(-z1, -z0, passo, (linhas.z ?? []).map((q) => -q)), (u, v) => [u, y0, -v], [0, 1, 0], (u, v) => {
      const q = outro?.(u, -v) ?? [mat, cor];
      return q === 'buraco' ? null : q;
    }, (u, v) => [u, v]);
  }

  teto(mat: Material, cor: Cor, passo = 0.9): void {
    const { x0, z0, x1, z1, y1 } = this.o;
    this.m.grade(this.linhas(x0, x1, passo, []), this.linhas(z0, z1, passo, []), (u, v) => [u, y1, v], [0, -1, 0], () => [mat, cor], (u, v) => [v, u]);
  }

  /**
   * Parede por dentro. `lado` é a parede (oeste = x menor, norte = z menor...). `faixas` vão de baixo
   * para cima: cada uma até a altura dada (medida do piso); a última vai até o teto.
   */
  parede(lado: 'oeste' | 'leste' | 'norte' | 'sul', faixas: { ate?: number; mat: Material; cor: Cor }[], buracos: Buraco[] = [], rodape: Cor | null = null): void {
    const { x0, z0, x1, z1, y0, y1 } = this.o;
    const naX = lado === 'norte' || lado === 'sul';
    const [a, b] = naX ? [x0, x1] : [z0, z1];
    // `s` cresce para a direita de quem olha a parede
    const sinal = lado === 'norte' || lado === 'leste' ? 1 : -1;
    const [s0, s1] = sinal > 0 ? [a, b] : [-b, -a];
    const us = this.linhas(s0, s1, 0.62, buracos.flatMap((q) => [q[0] * sinal, q[1] * sinal]));
    const vs = this.linhas(y0, y1, 0.62, [...buracos.flatMap((q) => [q[2], q[3]]), ...faixas.flatMap((f) => (f.ate ? [y0 + f.ate] : []))]);
    const pt = (u: number, v: number): V3 => (naX ? [u * sinal, v, lado === 'norte' ? z0 : z1] : [lado === 'oeste' ? x0 : x1, v, u * sinal]);
    const n: V3 = lado === 'norte' ? [0, 0, 1] : lado === 'sul' ? [0, 0, -1] : lado === 'oeste' ? [1, 0, 0] : [-1, 0, 0];
    this.m.grade(us, vs, pt, n, (u, v) => {
      if (buracos.some((q) => u * sinal > q[0] && u * sinal < q[1] && v > q[2] && v < q[3])) return null;
      const f = faixas.find((e) => !e.ate || v < y0 + e.ate) ?? faixas[faixas.length - 1];
      return [f.mat, f.cor];
    }, (u, v) => [u, v - y0]);
    if (rodape) {
      // tira fina no pé da parede, fora das portas
      this.m.mat('compensado', 0, { gira: true });
      const cortes = [s0, ...buracos.filter((q) => q[2] < y0 + 0.1).flatMap((q) => [q[0] * sinal, q[1] * sinal]).sort((p, q) => p - q), s1];
      for (let i = 0; i + 1 < cortes.length; i += 2) {
        if (cortes[i + 1] - cortes[i] < 0.05) continue;
        const [p, q] = [pt(cortes[i], y0), pt(cortes[i + 1], y0)];
        const e = 0.015;
        const f = (r: V3, h: number, d: number): V3 => [r[0] + n[0] * d, r[1] + h, r[2] + n[2] * d];
        this.m.quad(f(p, 0, e), f(q, 0, e), f(q, 0.08, e), f(p, 0.08, e), rodape);
        this.m.quad(f(p, 0.08, e), f(q, 0.08, e), f(q, 0.08, 0), f(p, 0.08, 0), rodape);
      }
    }
  }

  private _vidro: THREE.Material | null = null;
  private get materialVidro(): THREE.Material {
    return (this._vidro ??= materialDeDentro(this.luz, true));
  }

  /** Peça que se mexe, com o eixo em `pos`: medidas locais em volta dele. */
  movel(pos: V3, fn: (m: Molde) => void, vidro = false): THREE.Mesh {
    const molde = new Molde(pos);
    fn(molde);
    const malha = new THREE.Mesh(new THREE.BufferGeometry(), vidro ? this.materialVidro : this.material);
    malha.position.set(...pos);
    malha.receiveShadow = !vidro;
    this.moveis.push({ molde, malha });
    return malha;
  }

  /** Liga ou desliga o desenho do que é da sala, para a foto (o que estava escondido continua). */
  mostra(sim: boolean, antes: Map<THREE.Object3D, boolean>): void {
    for (const m of [...this.malhas, ...this.moveis.map((e) => e.malha)]) if (antes.has(m)) m.visible = sim && antes.get(m)!;
  }

  // ------------------------------------------------------------------ luz

  /** Fecha a sala: calcula a luz e entrega as malhas dos objetos parados. */
  fecha(): THREE.Mesh[] {
    const t0 = performance.now();
    const conta = this.contaDeLuz();
    for (const { molde, malha } of this.moveis) {
      molde.recebeLuz(conta(molde.amostras));
      malha.geometry = molde.geometry() ?? malha.geometry;
    }
    this.m.recebeLuz(conta(this.m.amostras));
    this.vidro.recebeLuz(conta(this.vidro.amostras));
    this.tempo = performance.now() - t0;
    for (const [molde, material] of [[this.m, this.material], [this.vidro, null]] as const) {
      const g = molde.geometry();
      if (!g) continue;
      const malha = new THREE.Mesh(g, material ?? this.materialVidro);
      malha.receiveShadow = material !== null;
      malha.matrixAutoUpdate = false;
      malha.name = 'cenario';
      this.malhas.push(malha);
    }
    return this.malhas;
  }

  private contaDeLuz(): (a: number[]) => Uint8Array {
    const { x0, z0, x1, z1, y0, y1, vaos } = this.o;
    const tapas: Tapa[] = this.m.tapas;
    // oito números por móvel, em fila: centro, meias medidas e giro
    const N = tapas.length;
    const T = new Float64Array(N * 8);
    tapas.forEach((b, i) => T.set([b.x, b.y, b.z, b.hx, b.hy, b.hz, b.c, b.s], i * 8));
    /** Móveis que interessam para o ponto da vez: os altos o bastante para tapar uma lâmpada, e os de perto. */
    const altos = new Int32Array(N);
    const perto = new Int32Array(N);
    let nAltos = 0;
    let nPerto = 0;
    const fora = new Int32Array(N);
    let nFora = 0;
    const escolhe = (px: number, py: number, pz: number) => {
      nAltos = nPerto = nFora = 0;
      for (let i = 0; i < N; i++) {
        const o = i * 8;
        const dx = px - T[o];
        const dy = py - T[o + 1];
        const dz = pz - T[o + 2];
        const hx = T[o + 3];
        const hy = T[o + 4];
        const hz = T[o + 5];
        const c = T[o + 6];
        const s = T[o + 7];
        const lx = Math.abs(dx * c + dz * s);
        const lz = Math.abs(-dx * s + dz * c);
        // o ponto está dentro do bloco: é a própria peça, ou o pedaço de parede que ela esconde
        if (lx < hx && Math.abs(dy) < hy && lz < hz) continue;
        fora[nFora++] = o;
        if (dy < hy) altos[nAltos++] = o;
        if (lx < hx + ALCANCE && Math.abs(dy) < hy + ALCANCE && lz < hz + ALCANCE) perto[nPerto++] = o;
      }
    };
    /** Distância até o primeiro móvel da lista no caminho, ou `max`. */
    const bate = (px: number, py: number, pz: number, dx: number, dy: number, dz: number, max: number, lista: Int32Array, n: number, qualquer: boolean): number => {
      let prox = max;
      for (let i = 0; i < n; i++) {
        const o = lista[i];
        const cc = T[o + 6];
        const ss = T[o + 7];
        const ex = px - T[o];
        const ez = pz - T[o + 2];
        // para as medidas do bloco (que pode estar girado)
        let a = 0;
        let c = prox;
        let oo = ex * cc + ez * ss;
        let u = dx * cc + dz * ss;
        let h = T[o + 3];
        if (u < 1e-7 && u > -1e-7) {
          if (oo > h || oo < -h) continue;
        } else {
          const q = 1 / u;
          const t1 = (u > 0 ? -oo - h : -oo + h) * q;
          const t2 = (u > 0 ? -oo + h : -oo - h) * q;
          if (t1 > a) a = t1;
          if (t2 < c) c = t2;
          if (a > c) continue;
        }
        oo = -ex * ss + ez * cc;
        u = -dx * ss + dz * cc;
        h = T[o + 5];
        if (u < 1e-7 && u > -1e-7) {
          if (oo > h || oo < -h) continue;
        } else {
          const q = 1 / u;
          const t1 = (u > 0 ? -oo - h : -oo + h) * q;
          const t2 = (u > 0 ? -oo + h : -oo - h) * q;
          if (t1 > a) a = t1;
          if (t2 < c) c = t2;
          if (a > c) continue;
        }
        oo = py - T[o + 1];
        h = T[o + 4];
        if (dy < 1e-7 && dy > -1e-7) {
          if (oo > h || oo < -h) continue;
        } else {
          const q = 1 / dy;
          const t1 = (dy > 0 ? -oo - h : -oo + h) * q;
          const t2 = (dy > 0 ? -oo + h : -oo - h) * q;
          if (t1 > a) a = t1;
          if (t2 < c) c = t2;
          if (a > c) continue;
        }
        prox = a;
        if (qualquer) return prox;
      }
      return prox;
    };
    // pontos de luz: três ao longo de cada tubo; seis em cada abertura
    const L = this.lampadas.flatMap(({ p, ry }) => [-0.45, 0, 0.45].map((s) => [p[0] + Math.cos(ry) * s, p[1] - 0.06, p[2] - Math.sin(ry) * s] as V3));
    const forca = (this.o.forca ?? 4.4) / 3;
    const area = 2 * (x1 - x0) * (z1 - z0) + 2 * (y1 - y0) * (x1 - x0 + z1 - z0);
    const ambLamp = (this.lampadas.length ? 0.07 : 0) + (2.0 * Math.PI * forca * L.length) / area;
    const A = vaos.flatMap((v) => {
      const da = ((v.a1 - v.a0) * (v.y1 - v.y0)) / 6;
      if (v.eixo === 'y') return [0, 1, 2, 3, 4, 5].map((i) => ({ p: [v.a0 + ((v.a1 - v.a0) * ((i % 3) + 0.5)) / 3, v.p, v.y0 + ((v.y1 - v.y0) * (Math.floor(i / 3) + 0.5)) / 2] as V3, n: [0, -1, 0] as V3, da }));
      const meio = v.eixo === 'x' ? (x0 + x1) / 2 : (z0 + z1) / 2;
      const s = Math.sign(meio - v.p);
      return [0, 1, 2, 3, 4, 5].map((i) => {
        const a = v.a0 + ((v.a1 - v.a0) * ((i % 3) + 0.5)) / 3;
        const y = v.y0 + ((v.y1 - v.y0) * (Math.floor(i / 3) + 0.5)) / 2;
        return { p: (v.eixo === 'x' ? [v.p, y, a] : [a, y, v.p]) as V3, n: (v.eixo === 'x' ? [s, 0, 0] : [0, 0, s]) as V3, da };
      });
    });
    const abertura = vaos.reduce((s, v) => s + (v.a1 - v.a0) * (v.y1 - v.y0), 0);
    const semTeto = vaos.some((v) => v.eixo === 'y');
    const ambCeu = vaos.length ? 0.13 + (this.o.claro ?? 0) + (2.6 * abertura) / area : 0.1;
    const naRua = (x: number, y: number, z: number) =>
      vaos.some((v) => v.eixo !== 'y' && (v.eixo === 'x' ? Math.abs(x - v.p) < 0.35 && z > v.a0 && z < v.a1 : Math.abs(z - v.p) < 0.35 && x > v.a0 && x < v.a1) && y > v.y0 - 0.1 && y < v.y1);
    return (am) => {
      const n = am.length / 6;
      const out = new Uint8Array(n * 3);
      for (let i = 0; i < n; i++) {
        const [nx, ny, nz] = [am[i * 6 + 3], am[i * 6 + 4], am[i * 6 + 5]];
        const px = am[i * 6] + nx * 0.02;
        const py = am[i * 6 + 1] + ny * 0.02;
        const pz = am[i * 6 + 2] + nz * 0.02;
        escolhe(px, py, pz);
        let lamp = 0;
        for (const q of L) {
          const dx = q[0] - px;
          const dy = q[1] - py;
          const dz = q[2] - pz;
          const d2 = dx * dx + dy * dy + dz * dz;
          const d = Math.sqrt(d2) || 1e-4;
          const co = (dx * nx + dy * ny + dz * nz) / d;
          // (um pouco de luz passa da borda: o tubo é largo e o teto devolve)
          const c = (co + 0.12) / 1.12;
          if (c <= 0) continue;
          if (bate(px, py, pz, dx / d, dy / d, dz / d, d - 0.05, altos, nAltos, true) < d - 0.05) continue;
          lamp += (forca * c) / (d2 * 0.8 + 0.7);
        }
        let ceu = 0;
        for (const q of A) {
          const dx = q.p[0] - px;
          const dy = q.p[1] - py;
          const dz = q.p[2] - pz;
          const d2 = dx * dx + dy * dy + dz * dz;
          const d = Math.sqrt(d2) || 1e-4;
          const co = (dx * nx + dy * ny + dz * nz) / d;
          const ca = -(dx * q.n[0] + dy * q.n[1] + dz * q.n[2]) / d;
          if (co <= 0 || ca <= 0) continue;
          if (bate(px, py, pz, dx / d, dy / d, dz / d, d - 0.05, fora, nFora, true) < d - 0.05) continue;
          ceu += (co * ca * q.da) / (Math.PI * d2 + q.da);
        }
        // canto escuro: quanto do que está em volta fica tapado de perto
        let soma = 0;
        let tapado = 0;
        for (const e of EM_VOLTA) {
          const c = e[0] * nx + e[1] * ny + e[2] * nz;
          if (c < 0.12) continue;
          soma += c;
          let t = nPerto ? bate(px, py, pz, e[0], e[1], e[2], ALCANCE, perto, nPerto, false) : ALCANCE;
          const sx = e[0] > 0 ? (x1 - px) / e[0] : e[0] < 0 ? (x0 - px) / e[0] : 9;
          const sy = e[1] > 0 && semTeto ? 9 : e[1] > 0 ? (y1 - py) / e[1] : e[1] < 0 ? (y0 - py) / e[1] : 9;
          const sz = e[2] > 0 ? (z1 - pz) / e[2] : e[2] < 0 ? (z0 - pz) / e[2] : 9;
          const s = Math.max(0, Math.min(sx, sy, sz));
          if (s < t && !naRua(px + e[0] * s, py + e[1] * s, pz + e[2] * s)) t = s;
          if (t < ALCANCE) tapado += c * (1 - t / ALCANCE);
        }
        const ao = 1 - 0.85 * (soma ? tapado / soma : 0);
        out[i * 3] = Math.min(255, ((lamp + ambLamp * ao) / 2) * 255);
        out[i * 3 + 1] = Math.min(255, ((ceu * 1.7 + ambCeu * ao) / 2) * 255);
        out[i * 3 + 2] = ao * 255;
      }
      return out;
    };
  }
}
