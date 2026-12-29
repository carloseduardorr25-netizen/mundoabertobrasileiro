import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { CharacterModel, SENTADO } from '../../player/CharacterModel';
import { MODELOS, twoWheels } from '../../vehicles/catalogo';
import { assentado, molejo, rodado, type Rodado } from '../../vehicles/rodas';
import { Feito, type NomeFeito } from '../../vehicles/oficina';
import { FECHADO, type Estado } from '../../vehicles/oficina/ficha';
import { TANQUES, giroDaBoca } from '../../vehicles/oficina/tanque';
import { visitas, type Visita } from '../../vehicles/visitas';
import type { CityData } from '../../world/city/CityData';
import { freguesLook } from '../../world/comercio/gente';
import type { CtxServico } from '../../world/servicos/Planta';
import type { P2, Rotas } from '../entregas/Rota';

/** Onde o veículo para: o meio dele e para onde fica virado (rad: frente = sen, cos). */
export interface Vaga extends P2 {
  rumo: number;
}
interface Pista {
  pts: P2[];
  l: number[];
  comp: number;
  re: boolean;
}
const pista = (pts: P2[], re = false): Pista => {
  const l = [0];
  for (let i = 1; i < pts.length; i++) l.push(l[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  return { pts, l, comp: l[l.length - 1], re };
};
/** Curva macia de um ponto a outro, saindo e chegando nas direções dadas. */
function curva(a: P2, da: P2, b: P2, db: P2): P2[] {
  const k = Math.hypot(b.x - a.x, b.z - a.z) * 1.05;
  const n = 14;
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const [t2, t3] = [t * t, t * t * t];
    const [h0, h1, h2, h3] = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, -2 * t3 + 3 * t2, t3 - t2];
    return { x: h0 * a.x + h1 * k * da.x + h2 * b.x + h3 * k * db.x, z: h0 * a.z + h1 * k * da.z + h2 * b.z + h3 * k * db.z };
  });
}

/** Por onde um freguês chega da rua até a vaga e por onde vai embora. */
export interface Acesso {
  vaga: Vaga;
  entra: P2[];
  /** De ré até a rua (quem parou de frente para a parede), ou nada. */
  re: P2[] | null;
  sai: P2[];
  /** Quantas vezes o caminho raspa em parede, poste ou muro. */
  raspa: number;
}

/** Procura o jeito mais limpo de chegar numa das vagas, sem passar por dentro de parede, poste ou muro. */
export function acha(ctx: CtxServico, data: CityData, rotas: Rotas, vagas: Vaga[], deRe: boolean, meia = 0.95): Acesso | null {
  const { physics } = ctx.b;
  const { world, R } = physics;
  // quanto o caminho raspa em coisa parada
  const raspa = (pts: P2[]): number => {
    let n = 0;
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]];
      const L = Math.hypot(b.x - a.x, b.z - a.z);
      if (L < 0.05) continue;
      const [dx, dz] = [(b.x - a.x) / L, (b.z - a.z) / L];
      for (const s of [-meia, 0, meia]) {
        const [x, z] = [a.x - dz * s, a.z + dx * s];
        const ray = new R.Ray({ x, y: data.heightAt(x, z) + 0.75, z }, { x: dx, y: (data.heightAt(b.x, b.z) - data.heightAt(a.x, a.z)) / L, z: dz });
        if (world.castRay(ray, L, true, R.QueryFilterFlags.EXCLUDE_KINEMATIC | R.QueryFilterFlags.EXCLUDE_DYNAMIC)) n++;
      }
    }
    return n;
  };
  const torce = (pts: P2[]): number => {
    let s = 0;
    for (let i = 2; i < pts.length; i++) {
      const [a, b, c] = [pts[i - 2], pts[i - 1], pts[i]];
      const g = Math.atan2(c.x - b.x, c.z - b.z) - Math.atan2(b.x - a.x, b.z - a.z);
      s += Math.abs(Math.atan2(Math.sin(g), Math.cos(g)));
    }
    return s;
  };
  const dir = (a: P2, b: P2): P2 => {
    const L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { x: (b.x - a.x) / L, z: (b.z - a.z) / L };
  };
  let melhor: Acesso | null = null;
  let custo = Infinity;
  const caminhos = new Map<string, { vem: P2[][]; vai: P2[][] }>();
  for (const vaga of vagas) {
    const r = rotas.perto(vaga.x, vaga.z);
    const chave = `${r.t}/${Math.round(r.d)}`;
    let cs = caminhos.get(chave);
    if (!cs) {
      cs = { vem: [], vai: [] };
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const longe = rotas.perto(r.x + Math.cos(a) * 85, r.z + Math.sin(a) * 85);
        const c = rotas.entre(longe, r);
        const v = rotas.entre(r, longe);
        if (c && c.comp > 35 && c.comp < 260) cs.vem.push(c.pts);
        if (v && v.comp > 35 && v.comp < 260) cs.vai.push([...v.pts].reverse());
      }
      caminhos.set(chave, cs);
    }
    const f = { x: Math.sin(vaga.rumo), z: Math.cos(vaga.rumo) };
    const melhorDe = (vai: boolean): { pts: P2[]; re: P2[] | null; c: number; r: number } | null => {
      let m: { pts: P2[]; re: P2[] | null; c: number; r: number } | null = null;
      // (o caminho de ir embora está de trás para a frente)
      (vai ? cs!.vem : cs!.vai).forEach((c) => {
        for (const corta of [7, 11, 16]) {
          // tira o fim do caminho: dali o carro sai da rua
          const pts = [...c];
          for (let falta = corta; pts.length > 3 && falta > 0; ) falta -= Math.hypot(pts[pts.length - 1].x - pts[pts.length - 2].x, pts[pts.length - 1].z - pts[pts.length - 2].z), pts.pop();
          const u = pts[pts.length - 1];
          const d = dir(pts[pts.length - 2], u);
          let q: P2[];
          let re: P2[] | null = null;
          if (vai) q = curva(u, d, vaga, f);
          else if (deRe) {
            // de ré até a rua, já virado para o lado em que vai
            re = curva(vaga, { x: -f.x, z: -f.z }, u, d);
            q = re;
          } else q = curva(vaga, f, u, { x: -d.x, z: -d.z });
          const r = raspa(q);
          const cc = r * 30 + torce(q) + corta * 0.02;
          // manobra no terreno: ré virando para um lado, e sai de frente pelo portão
          if (!vai && deRe && r) for (const l of [1, -1]) for (const tras of [7, 11]) {
            const w = { x: f.z * l, z: -f.x * l };
            const g = { x: vaga.x - f.x * tras + w.x * 4, z: vaga.z - f.z * tras + w.z * 4 };
            const volta = curva(vaga, { x: -f.x, z: -f.z }, g, w);
            const frente = curva(g, { x: -w.x, z: -w.z }, u, { x: -d.x, z: -d.z });
            const r2 = raspa(volta) + raspa(frente);
            const c2 = r2 * 30 + torce(volta) + torce(frente) + 3;
            if (!m || c2 < m.c) m = { pts: [...frente, ...[...pts].reverse().slice(1)], re: volta, c: c2, r: r2 };
          }
          if (!m || cc < m.c) m = { pts: vai ? [...pts, ...q.slice(1)] : re ? [...pts].reverse() : [...q, ...[...pts].reverse().slice(1)], re, c: cc, r };
        }
      });
      return m;
    };
    const e = melhorDe(true);
    const s = melhorDe(false);
    if (!e || !s || e.c + s.c >= custo) continue;
    custo = e.c + s.c;
    melhor = { vaga, entra: e.pts, re: s.re, sai: s.pts, raspa: e.r + s.r };
  }
  return melhor;
}

const EIXO = new THREE.Vector3(0, 1, 0);
const CORES = ['#eeece2', '#a9afb5', '#555b61', '#c8262b', '#1f4fa8', '#5a3826', '#167a3c', '#dccb9b', '#6e1520', '#8fc0dc'];
export const corQualquer = (): string => CORES[Math.floor(Math.random() * CORES.length)];

/** O veículo de um freguês: chega pela rua, para na vaga, abre a porta e vai embora. */
export class Visitante implements Visita {
  readonly group = new THREE.Group();
  readonly feito: Feito;
  private rodado: Rodado;
  readonly gente: CharacterModel;
  readonly estado: Estado = { ...FECHADO, parado: 0 };
  readonly meia: [number, number];
  readonly moto: boolean;
  vel = 0;
  rumo = 0;
  /** Já foi embora (ou entrou na rua, longe). */
  foi = false;
  dentro = true;
  private fila: Pista[] = [];
  private d = 0;
  private corpo: RAPIER.RigidBody;
  private t = Math.random() * 9;
  private portaVai = 0;
  private tampas = { capo: 0, tampa: 0 };
  private buzinou = 0;
  private fim: (() => void) | null = null;

  constructor(
    private ctx: CtxServico,
    private data: CityData,
    readonly modelo: NomeFeito,
    public cor: string,
    readonly nome: string,
    readonly jeito: string,
    private acesso: Acesso,
  ) {
    const { half } = MODELOS[modelo].spec;
    this.meia = [half[0], half[2]];
    this.moto = twoWheels(MODELOS[modelo].kind);
    this.feito = new Feito(this.group, modelo, cor);
    this.rodado = rodado(modelo)!;
    this.group.name = 'veículo do freguês';
    this.gente = new CharacterModel(freguesLook({ nome: `${nome} ${Math.floor(Math.random() * 99)}`, jeito }));
    const { seat } = MODELOS[modelo].spec;
    this.gente.group.position.set(seat.x, seat.y - SENTADO, seat.z);
    this.group.add(this.gente.group);
    this.group.rotation.order = 'YXZ';
    ctx.b.scene.add(this.group);
    const { world, R } = ctx.b.physics;
    this.corpo = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased());
    world.createCollider(R.ColliderDesc.cuboid(half[0], half[1], half[2]).setTranslation(0, half[1] + 0.15, 0), this.corpo);
    visitas.add(this);
    this.segue([pista(acesso.entra)]);
    this.update(0, null);
  }

  private segue(l: Pista[], fim: (() => void) | null = null): void {
    this.fila = l;
    this.d = 0;
    this.fim = fim;
  }
  vaiEmbora(): void {
    const { re, sai } = this.acesso;
    this.dentro || this.entra();
    this.segue([...(re ? [pista(re, true)] : []), pista(sai)], () => (this.foi = true));
  }
  get chegou(): boolean {
    return !this.fila.length;
  }

  /** Abre (1) ou fecha (0) a tampa do motor. */
  abre(qual: 'capo' | 'tampa', k: number): void {
    this.tampas[qual] = k;
  }

  /** O dono desce e fica ao lado da porta. */
  desce(): void {
    if (!this.dentro) return;
    this.dentro = false;
    this.portaVai = 1.2;
    this.ctx.audio.oneShot('door', this.group.position);
    this.ctx.b.scene.add(this.gente.group);
    const p = this.aoLado(-0.1, this.meia[0] + 0.95);
    this.gente.group.position.copy(p);
    this.gente.group.rotation.set(0, this.rumo - Math.PI / 2, 0);
  }
  entra(): void {
    this.dentro = true;
    this.portaVai = 1;
    this.ctx.audio.oneShot('door', this.group.position);
    const { seat } = MODELOS[this.modelo].spec;
    this.group.add(this.gente.group);
    this.gente.group.position.set(seat.x, seat.y - SENTADO, seat.z);
    this.gente.group.rotation.set(0, 0, 0);
  }

  /** Um ponto do chão nas medidas do veículo: `z` para a frente e `x` para a esquerda. */
  aoLado(z: number, x: number): THREE.Vector3 {
    const [s, c] = [Math.sin(this.rumo), Math.cos(this.rumo)];
    const p = this.group.position;
    const [X, Z] = [p.x + s * z + c * x, p.z + c * z - s * x];
    return new THREE.Vector3(X, this.data.pisoEm(X, Z), Z);
  }
  /** Onde se fala com quem dirige. */
  janela(): THREE.Vector3 {
    const { seat } = MODELOS[this.modelo].spec;
    return this.dentro ? this.aoLado(seat.z, this.meia[0] + (this.moto ? 0.75 : 0.6)) : this.gente.group.position.clone().add(new THREE.Vector3(Math.cos(this.rumo), 0, -Math.sin(this.rumo)).multiplyScalar(0.7));
  }
  /** Boca do tanque no mundo, o giro do bico nela e onde ficar para abastecer. */
  boca(): { pos: THREE.Vector3; fora: THREE.Vector3; pe: THREE.Vector3 } {
    const t = TANQUES[this.modelo];
    const pos = this.group.localToWorld(new THREE.Vector3(...t.p));
    const fora = new THREE.Vector3(0, 0, 1).applyQuaternion(giroDaBoca(t)).applyAxisAngle(EIXO, this.rumo);
    const lado = Math.sign(t.p[0]) || 1;
    return { pos, fora, pe: this.aoLado(t.p[2], lado * (this.meia[0] + 0.55)) };
  }
  /** Onde se mexe no motor e que tampa abre (sem tampa, é no lado da moto ou na grade). */
  motor(): { pe: THREE.Vector3; tampa: 'capo' | 'tampa' | null; atras: boolean } {
    const a = (this.feito.ficha.abre ?? []).find((q) => (q.qual === 'capo' || q.qual === 'tampa') && /motor|capô/i.test(q.nome));
    if (a) return { pe: this.aoLado(a.lugar[1], a.lugar[0]), tampa: a.qual as 'capo' | 'tampa', atras: a.lugar[1] < 0 };
    return { pe: this.moto ? this.aoLado(0.1, 0.85) : this.aoLado(this.meia[1] + 0.55, 0), tampa: null, atras: false };
  }
  caixa() {
    const p = this.group.position;
    return { x: p.x, z: p.z, rumo: this.rumo, hx: this.meia[0], hz: this.meia[1] };
  }
  private no(p: Pista, d: number): P2 {
    const { l, pts } = p;
    const n = pts.length - 1;
    if (d <= 0 || d >= p.comp) {
      // um pouco além das pontas, reto
      const [a, b] = d <= 0 ? [pts[0], pts[1]] : [pts[n - 1], pts[n]];
      const L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const e = d <= 0 ? d : L + d - p.comp;
      return { x: a.x + ((b.x - a.x) * e) / L, z: a.z + ((b.z - a.z) * e) / L };
    }
    let i = 1;
    while (i < n && l[i] < d) i++;
    const f = (d - l[i - 1]) / (l[i] - l[i - 1] || 1);
    return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * f, z: pts[i - 1].z + (pts[i].z - pts[i - 1].z) * f };
  }

  /** `jogador`: os pés dele (ninguém atropela quem trabalha). */
  update(dt: number, jogador: THREE.Vector3 | null): void {
    this.t += dt;
    const p = this.fila[0];
    if (p) {
      const resta = p.comp - this.d;
      const ultima = this.fila.length === 1;
      const some = ultima && this.fim;
      let quer = Math.min(p.re ? 2.6 : 8.5, some ? 99 : Math.sqrt(2 * 2.2 * Math.max(0.01, resta)));
      // devagar perto da vaga (na chegada) e ao sair dela
      if (!p.re && (some ? this.d < 16 : resta < 20)) quer = Math.min(quer, 4.2);
      if (jogador && this.bloqueia(jogador, p.re, resta)) {
        quer = 0;
        if ((this.buzinou -= dt) < 0) (this.buzinou = 4), this.noCaminho && this.ctx.hud.toast('Você está no caminho do carro: saia da frente!', 3), this.ctx.audio.oneShot(this.moto ? 'horn2' : 'horn', this.group.position);
      }
      this.vel += THREE.MathUtils.clamp(quer - this.vel, -7 * dt, 3 * dt);
      if (quer === 0 && this.vel < 0.1) this.vel = 0;
      this.d += Math.max(this.vel, quer ? 0.15 : 0) * dt;
      const a = this.no(p, this.d - 1.1);
      const b = this.no(p, this.d + 1.1);
      const m = this.no(p, this.d);
      const antes = this.rumo;
      this.rumo = Math.atan2(b.x - a.x, b.z - a.z) + (p.re ? Math.PI : 0);
      const giro = Math.atan2(Math.sin(this.rumo - antes), Math.cos(this.rumo - antes));
      if (dt > 0) this.estado.vira += (THREE.MathUtils.clamp((-giro / dt / Math.max(1, this.vel)) * 2.6, -0.55, 0.55) * (p.re ? -1 : 1) - this.estado.vira) * Math.min(1, dt * 6);
      this.estado.roda += ((this.vel * dt) / 0.3) * (p.re ? -1 : 1);
      this.poe(m);
      if (this.d >= p.comp - 0.02) {
        this.fila.shift();
        this.d = 0;
        this.vel = 0;
        if (!this.fila.length) this.fim?.(), (this.fim = null);
      }
    }
    this.portaVai = Math.max(0, this.portaVai - dt);
    this.estado.portaE = Math.sin(Math.min(1, this.portaVai) * Math.PI) * 0.9;
    for (const q of ['capo', 'tampa'] as const) this.estado[q] += THREE.MathUtils.clamp(this.tampas[q] - this.estado[q], -dt * 1.8, dt * 1.8);
    const pe = this.moto && !p ? 1 : 0;
    this.estado.parado += (pe - this.estado.parado) * Math.min(1, dt * 5);
    this.feito.mexe(this.estado);
    molejo(this.rodado, this.group.matrixWorld, this.feito.pecas);
    const g = this.gente;
    if (this.dentro) {
      if (this.moto) g.pose('monta', dt, () => g.monta(this.feito.apoio(MODELOS[this.modelo].spec.seat)));
      else g.pose('senta', dt, () => g.sentaNoCarro());
    } else g.pose('parado', dt, () => g.idle(this.t));
  }

  /** O desenho e o corpo sólido no lugar, acompanhando a ladeira. */
  private poe(m: P2): void {
    const { y, pitch, roll } = assentado(this.rodado, m.x, m.z, this.rumo, this.data.heightAt(m.x, m.z) + 0.6);
    this.group.position.set(m.x, y, m.z);
    this.group.rotation.set(-pitch, this.rumo, roll);
    this.group.updateMatrixWorld(true);
    this.corpo.setNextKinematicTranslation(this.group.position);
    this.corpo.setNextKinematicRotation(this.group.quaternion);
  }
  /** Quem está na frente é o jogador (e não outro freguês)? */
  private noCaminho = false;
  private bloqueia(q: THREE.Vector3, re: boolean, resta: number): boolean {
    const p = this.group.position;
    const [s, c] = [Math.sin(this.rumo), Math.cos(this.rumo)];
    const [dx, dz] = [q.x - p.x, q.z - p.z];
    const f = (dx * s + dz * c) * (re ? -1 : 1);
    const l = Math.abs(dx * c - dz * s);
    if (f > 0 && f < this.meia[1] + Math.min(2.6, resta + 0.35) && l < this.meia[0] + 0.45) return (this.noCaminho = true);
    this.noCaminho = false;
    // outro freguês logo à frente
    for (const w of visitas) {
      if (w === this) continue;
      const o = w.caixa();
      const [ex, ez] = [o.x - p.x, o.z - p.z];
      const g = (ex * s + ez * c) * (re ? -1 : 1);
      if (g > 0 && g < this.meia[1] + o.hz + 1.6 && Math.abs(ex * c - ez * s) < 1.7) return true;
    }
    return false;
  }

  descarta(): void {
    visitas.delete(this);
    this.gente.group.removeFromParent();
    this.gente.descarta();
    this.group.removeFromParent();
    this.feito.descarta();
    this.ctx.b.physics.world.removeRigidBody(this.corpo);
  }
}
