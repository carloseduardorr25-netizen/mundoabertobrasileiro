import * as THREE from 'three';
import type { Multidao, Movimento } from './Multidao';
import { PASSADA } from './Multidao';

/** Um campo ou quadra: meio, giro (o comprido é o x local), medidas e largura do gol. */
export interface Campo {
  nome: string;
  x: number;
  z: number;
  giro: number;
  comprido: number;
  largo: number;
  gol: number;
  /** Tem jogo agora? */
  tem: () => boolean;
}

interface Jogador {
  vaga: number;
  visual: number;
  time: 1 | -1;
  /** Lugar dele no time, em partes do campo. */
  bx: number;
  bz: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  rumo: number;
  fase: number;
  chutou: number;
}

const POR_TIME = 3;
/** Homens de bermuda (ver VISUAIS). */
const QUEM = [0, 1, 19, 2, 21, 22];
const RAIO = 0.11;

/** O racha: seis pessoas correndo atrás da bola. Só existe no campo mais perto de quem joga. */
export class Racha {
  campo: Campo | null = null;
  private times: Jogador[] = [];
  readonly bola: THREE.Mesh;
  private b = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
  private espera = 0;
  placar = [0, 0];
  /** Fizeram um gol (para gritar, se quem joga está por perto). */
  onGol: ((c: Campo, placar: number[]) => void) | null = null;

  constructor(
    scene: THREE.Scene,
    private multidao: Multidao,
    private campos: Campo[],
    private chao: (x: number, z: number) => number,
  ) {
    const g = new THREE.IcosahedronGeometry(RAIO, 1).toNonIndexed();
    const cor: number[] = [];
    for (let i = 0; i < g.attributes.position.count / 3; i++) {
      const k = i % 7 === 0 ? 0.08 : 0.95;
      for (let q = 0; q < 9; q++) cor.push(k);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
    this.bola = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
    this.bola.name = 'bola do racha';
    this.bola.castShadow = true;
    this.bola.visible = false;
    scene.add(this.bola);
  }

  private mundo(c: Campo, x: number, z: number): [number, number] {
    const [k, s] = [Math.cos(c.giro), Math.sin(c.giro)];
    return [c.x + k * x + s * z, c.z - s * x + k * z];
  }

  private comeca(c: Campo): void {
    this.campo = c;
    this.placar = [0, 0];
    for (let i = 0; i < POR_TIME * 2; i++) {
      const visual = QUEM[i % QUEM.length];
      const vaga = this.multidao.pega(visual);
      if (vaga === null) break;
      const time = i % 2 ? 1 : -1;
      const k = Math.floor(i / 2);
      const [bx, bz] = [[-0.4, 0], [-0.12, -0.26], [-0.1, 0.26]][k];
      this.times.push({ vaga, visual, time, bx: bx * -time, bz, x: bx * -time * c.comprido, z: bz * c.largo, vx: 0, vz: 0, rumo: 0, fase: Math.random(), chutou: 0 });
    }
    this.centro();
  }

  private centro(): void {
    this.b = { x: 0, y: RAIO, z: 0, vx: 0, vy: 0, vz: 0 };
    this.espera = 1.6;
  }

  private acaba(): void {
    for (const j of this.times) this.multidao.solta(j.vaga);
    this.times = [];
    this.campo = null;
    this.bola.visible = false;
  }

  /** `px`, `pz`: quem joga (os pés), que também pode chutar. */
  update(dt: number, camera: THREE.Vector3, px: number, pz: number, aPe: boolean, longe: number): void {
    const alvo = this.campos.find((c) => Math.hypot(c.x - camera.x, c.z - camera.z) < longe && c.tem()) ?? null;
    if (alvo !== this.campo) {
      if (this.campo) this.acaba();
      if (alvo) this.comeca(alvo);
    }
    const c = this.campo;
    if (!c || dt <= 0) return;
    const { b } = this;
    const [hx, hz] = [c.comprido / 2, c.largo / 2];
    this.espera -= dt;
    // a bola: rola, quica e para
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    b.vy -= 9.8 * dt;
    b.y += b.vy * dt;
    if (b.y < RAIO) {
      b.y = RAIO;
      b.vy = Math.abs(b.vy) > 1 ? -b.vy * 0.5 : 0;
    }
    const freia = Math.exp(-dt * (b.y > RAIO + 0.02 ? 0.15 : 0.9));
    b.vx *= freia;
    b.vz *= freia;
    if (Math.abs(b.z) > hz - 0.3) {
      b.z = Math.sign(b.z) * (hz - 0.3);
      b.vz *= -0.5;
    }
    if (Math.abs(b.x) > hx) {
      if (Math.abs(b.z) < c.gol / 2 && b.y < 2.1) {
        this.placar[b.x > 0 ? 0 : 1]++;
        this.onGol?.(c, this.placar);
        this.centro();
      } else {
        b.x = Math.sign(b.x) * (hx - 0.05);
        b.vx *= -0.5;
      }
    }
    // quem joga chega junto e chuta
    if (aPe) {
      const [k, s] = [Math.cos(c.giro), Math.sin(c.giro)];
      const [dx, dz] = [px - c.x, pz - c.z];
      const [lx, lz] = [k * dx - s * dz, s * dx + k * dz];
      const [ex, ez] = [b.x - lx, b.z - lz];
      const d = Math.hypot(ex, ez);
      if (d < 0.55 && d > 0.01 && b.y < 0.7) {
        b.vx = (ex / d) * 8;
        b.vz = (ez / d) * 8;
        b.vy = 1.6;
        this.espera = 0.5;
      }
    }
    const longeBola = (j: Jogador) => Math.hypot(j.x - b.x, j.z - b.z);
    for (const t of [1, -1] as const) {
      const time = this.times.filter((j) => j.time === t);
      const perto = time.reduce((a, j) => (longeBola(j) < longeBola(a) ? j : a), time[0]);
      for (const j of time) {
        // o goleiro e quem está longe seguram a posição; o mais perto vai na bola
        const naBola = j === perto && this.espera < 0.8;
        const goleiro = Math.abs(j.bx) > 0.35;
        let [ax, az] = [j.bx * c.comprido + b.x * (goleiro ? 0.06 : 0.55), goleiro ? THREE.MathUtils.clamp(b.z, -c.gol / 2, c.gol / 2) : j.bz * c.largo + b.z * 0.35];
        if (naBola) [ax, az] = [b.x + b.vx * 0.25, b.z + b.vz * 0.25];
        const [dx, dz] = [ax - j.x, az - j.z];
        const d = Math.hypot(dx, dz);
        const v = d < 0.25 ? 0 : Math.min(naBola ? 4.4 : 3.2, d * 1.6);
        const k = Math.min(1, dt * 5);
        j.vx += ((d > 0.01 ? (dx / d) * v : 0) - j.vx) * k;
        j.vz += ((d > 0.01 ? (dz / d) * v : 0) - j.vz) * k;
        // ninguém fica um dentro do outro
        for (const o of this.times) {
          if (o === j) continue;
          const [ox, oz] = [j.x - o.x, j.z - o.z];
          const q = Math.hypot(ox, oz);
          if (q < 0.7 && q > 0.01) {
            j.vx += (ox / q) * dt * 9;
            j.vz += (oz / q) * dt * 9;
          }
        }
        j.x = THREE.MathUtils.clamp(j.x + j.vx * dt, -hx, hx);
        j.z = THREE.MathUtils.clamp(j.z + j.vz * dt, -hz, hz);
        j.chutou -= dt;
        // o goleiro segura a bola e repõe no meio
        if (goleiro && b.y < 1.9 && longeBola(j) < 0.75 && j.chutou < 0 && Math.random() < 0.8) {
          j.chutou = 1.2;
          b.vx = t * -(5 + Math.random() * 3);
          b.vz = (Math.random() - 0.5) * 6;
          b.vy = 2.5 + Math.random() * 2;
          continue;
        }
        if (naBola && this.espera < 0 && j.chutou < 0 && longeBola(j) < 0.6 && b.y < 0.6) {
          j.chutou = 0.7;
          // perto do gol chuta; senão toca para alguém do time que está na frente
          const alvoX = -t * hx;
          const falta = Math.abs(alvoX - b.x);
          const outro = time.filter((o) => o !== j)[Math.floor(Math.random() * (time.length - 1))];
          const chuta = falta < c.comprido * 0.38 || !outro || Math.random() < 0.15;
          const [tx, tz] = chuta ? [alvoX, (Math.random() - 0.5) * c.gol * 2.6] : [outro.x + (alvoX > 0 ? 2 : -2), outro.z];
          const [fx, fz] = [tx - b.x, tz - b.z];
          const f = Math.hypot(fx, fz) || 1;
          const forca = chuta ? 11 : Math.min(9, 3.2 + f * 0.8);
          b.vx = (fx / f) * forca;
          b.vz = (fz / f) * forca;
          b.vy = chuta ? 1.5 + Math.random() * 2.5 : Math.random() < 0.3 ? 2.5 : 0.3;
        }
      }
    }
    // desenha
    for (const j of this.times) {
      const [x, z] = this.mundo(c, j.x, j.z);
      const v = Math.hypot(j.vx, j.vz);
      const olha = v > 0.5 ? Math.atan2(j.vx, j.vz) : Math.atan2(b.x - j.x, b.z - j.z);
      const d = THREE.MathUtils.euclideanModulo(olha + c.giro - j.rumo + Math.PI, Math.PI * 2) - Math.PI;
      j.rumo += d * Math.min(1, dt * 8);
      const mov: Movimento = v > 2.2 ? 'corre' : v > 0.3 ? 'anda' : 'parado';
      j.fase += mov === 'parado' ? dt / 5 : (v * dt) / PASSADA[mov];
      const cam = Math.hypot(x - camera.x, z - camera.z);
      this.multidao.poe(j.vaga, x, this.chao(x, z), z, j.rumo, 1, mov, j.fase, cam < 9 ? 0 : cam < 26 ? 1 : 2, cam < 32);
    }
    const [x, z] = this.mundo(c, b.x, b.z);
    this.bola.visible = true;
    this.bola.position.set(x, this.chao(x, z) + b.y, z);
    this.bola.rotation.x += (b.vz * dt) / RAIO;
    this.bola.rotation.z -= (b.vx * dt) / RAIO;
  }

  /** Dentro de um serviço nada disso aparece. */
  some(): void {
    if (this.campo) this.acaba();
  }
}
