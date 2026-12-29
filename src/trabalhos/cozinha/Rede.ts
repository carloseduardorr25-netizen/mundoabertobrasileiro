export interface Pt {
  x: number;
  z: number;
}
/** Um móvel no chão: meio, largura e fundo (medidas da planta). */
export interface Movel {
  x: number;
  z: number;
  w: number;
  d: number;
  /** Cadeira ou banquinho: dá para passar mais rente. */
  leve?: boolean;
}

const L = 0.2;

/** Caminhos dentro de uma sala qualquer: uma grade de 20 cm que conhece os móveis. */
export class Rede {
  private nx: number;
  private nz: number;
  private tapado: Uint8Array;

  /** `vale`: num prédio de várias salas, os pontos que são chão de verdade. `frente`: até que z o terreno vai (D conta daí). */
  constructor(private W: number, D: number, moveis: Movel[], vale?: (p: Pt) => boolean, private frente = 0) {
    this.nx = Math.round(W / L);
    this.nz = Math.round(D / L);
    this.tapado = new Uint8Array(this.nx * this.nz);
    for (let i = 0; i < this.nx * this.nz; i++) {
      const p = this.ponto(i);
      const beira = Math.min(W / 2 - Math.abs(p.x), D + p.z - frente) < 0.26;
      if (beira || (vale && !vale(p))) this.tapado[i] = 1;
    }
    for (const m of moveis) {
      const fx = m.w / 2 + (m.leve ? 0.13 : 0.26);
      const fz = m.d / 2 + (m.leve ? 0.13 : 0.26);
      const x1 = Math.min(this.nx - 1, Math.ceil((m.x + fx + W / 2) / L));
      const z1 = Math.min(this.nz - 1, Math.ceil((fz + frente - m.z) / L));
      for (let z = Math.max(0, Math.floor((frente - m.z - fz) / L)); z <= z1; z++) {
        for (let x = Math.max(0, Math.floor((m.x - fx + W / 2) / L)); x <= x1; x++) {
          const p = this.ponto(z * this.nx + x);
          if (Math.abs(p.x - m.x) < fx && Math.abs(p.z - m.z) < fz) this.tapado[z * this.nx + x] = 1;
        }
      }
    }
  }
  private ponto(i: number): Pt {
    return { x: ((i % this.nx) + 0.5) * L - this.W / 2, z: this.frente - (Math.floor(i / this.nx) + 0.5) * L };
  }
  private casa(p: Pt): number {
    const x = Math.min(this.nx - 1, Math.max(0, Math.floor((p.x + this.W / 2) / L)));
    const z = Math.min(this.nz - 1, Math.max(0, Math.floor((this.frente - p.z) / L)));
    return z * this.nx + x;
  }
  /** A casa livre mais perto (com o que está encostado num móvel). */
  private livre(p: Pt): number {
    const i = this.casa(p);
    if (!this.tapado[i]) return i;
    let melhor = i;
    let d = Infinity;
    for (let k = 0; k < this.tapado.length; k++) {
      if (this.tapado[k]) continue;
      const q = this.ponto(k);
      const e = (q.x - p.x) ** 2 + (q.z - p.z) ** 2;
      if (e < d) [d, melhor] = [e, k];
    }
    return melhor;
  }
  /** O chão livre mais perto deste ponto. */
  perto(p: Pt): Pt {
    return this.ponto(this.livre(p));
  }
  /** Dá para ir em linha reta, sem móvel nem parede no meio? (barato) */
  direto(a: Pt, b: Pt): boolean {
    return this.reto(a, b);
  }
  private reto(a: Pt, b: Pt): boolean {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.1);
    for (let i = 0; i <= n; i++) if (this.tapado[this.casa({ x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n })]) return false;
    return true;
  }

  /** Dá para ir de um ao outro andando? */
  liga(a: Pt, b: Pt): boolean {
    return this.busca(this.livre(a), this.livre(b)) !== null;
  }

  private busca(a: number, b: number): number[] | null {
    const { nx, nz, tapado } = this;
    const veio = new Int32Array(nx * nz).fill(-1);
    const custo = new Float32Array(nx * nz).fill(Infinity);
    // baldes por distância: a sala é pequena
    const fila: number[][] = [[a]];
    custo[a] = 0;
    veio[a] = a;
    for (let c = 0; c < fila.length; c++) {
      for (const i of fila[c] ?? []) {
        if (Math.round(custo[i] * 10) !== c) continue;
        if (i === b) {
          const v = [b];
          for (let k = b; k !== a; k = veio[k]) v.push(veio[k]);
          return v.reverse();
        }
        const x = i % nx;
        const z = Math.floor(i / nx);
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
          if ((!dx && !dz) || x + dx < 0 || x + dx >= nx || z + dz < 0 || z + dz >= nz) continue;
          const j = i + dx + dz * nx;
          if (tapado[j] || (dx && dz && (tapado[i + dx] || tapado[i + dz * nx]))) continue;
          const q = custo[i] + (dx && dz ? 1.4 : 1);
          if (q >= custo[j] - 1e-4) continue;
          custo[j] = q;
          veio[j] = i;
          (fila[Math.round(q * 10)] ??= []).push(j);
        }
      }
    }
    return null;
  }

  /** O caminho de `a` até `b`, já sem as quinas que sobram (não inclui a saída). */
  caminho(a: Pt, b: Pt): Pt[] {
    const v = this.busca(this.livre(a), this.livre(b));
    if (!v) return [b];
    const p = v.map((i) => this.ponto(i));
    const out: Pt[] = [];
    let de = p[0];
    if (Math.hypot(de.x - a.x, de.z - a.z) > L) out.push(de);
    for (let i = 0; i < p.length - 1; ) {
      let j = p.length - 1;
      while (j > i + 1 && !this.reto(de, p[j])) j--;
      de = p[j];
      i = j;
      out.push(de);
    }
    if (out.length && Math.hypot(b.x - de.x, b.z - de.z) < L) out[out.length - 1] = b;
    else out.push(b);
    return out;
  }
}
