import * as THREE from 'three';
import { novoComodo } from '../world/comodos';
import { tubo } from '../world/dentro/moveis';
import { Sala, type Buraco, type Vao } from '../world/dentro/sala';
import type { CuidaDoPredio, Planta } from '../world/servicos/Planta';
import { ALAS, JANELAS, PASSAGENS, TANQUE, alaEm, type Id, type Passagem } from './planta';

/** Meia grossura das paredes entre as salas (m). */
const E = 0.1;
type Lado = 'oeste' | 'leste' | 'norte' | 'sul';
type Ret = [number, number, number, number];

interface Parte {
  id: Id;
  sala: Sala;
  malhas: THREE.Mesh[];
  pronta: boolean;
  ve: boolean;
  passa: Passagem[];
}

const V = new THREE.Vector4();
const M = new THREE.Matrix4();

/** De que lado da sala fica a passagem. */
function ladoDe(id: Id, q: Passagem): Lado {
  const [x0, z0, , z1] = ALAS[id].r;
  if (q.eixo === 'z') return Math.abs(q.p - z0) < 0.2 ? 'norte' : Math.abs(q.p - z1) < 0.2 ? 'sul' : 'sul';
  return Math.abs(q.p - x0) < 0.2 ? 'oeste' : 'leste';
}

/**
 * O prédio do Liceu: cada sala é uma malha só, com a luz calculada quando ela vai aparecer pela
 * primeira vez (ou aos poucos, com o jogador já andando), e só é desenhada quando dá para ver.
 */
export class Predio implements CuidaDoPredio {
  readonly partes = {} as Record<Id, Parte>;
  /** Gente e coisas soltas: aparecem com a sala onde estão. */
  readonly soltos: { obj: THREE.Object3D; x: () => number; z: () => number; quer?: () => boolean }[] = [];
  private fila: Id[] = [];
  private espera = 0;

  constructor(readonly p: Planta) {
    for (const id in ALAS) this.casca(id as Id);
    for (const q of PASSAGENS) this.em(q.a, () => this.batente(q));
    p.predio = this;
    p.cena.cada.push((dt) => this.aosPoucos(dt));
  }

  em(id: Id, fn: () => void): void {
    this.p.naSala(this.partes[id].sala, fn);
  }
  solto(obj: THREE.Object3D, x: number, z: number): void {
    this.soltos.push({ obj, x: () => x, z: () => z });
  }
  ve(x: number, z: number): boolean {
    const a = alaEm(x, z, 0.2);
    return !!a && this.partes[a].ve;
  }

  // ------------------------------------------------------------------ paredes, piso e teto

  private casca(id: Id): void {
    const { p } = this;
    const a = ALAS[id];
    const [x0, z0, x1, z1] = a.r;
    const o = p.origem;
    const passa = PASSAGENS.filter((q) => q.a === id || q.b === id);
    const buracos: Record<Lado, Buraco[]> = { oeste: [], leste: [], norte: [], sul: [] };
    const vaos: Vao[] = [];
    if (!a.teto) vaos.push({ eixo: 'y', p: o.y + a.H, a0: o.x + x0, a1: o.x + x1, y0: o.z + z0, y1: o.z + z1 });
    if (id === 'frente') {
      const [pl, pa] = p.o.porta;
      buracos.sul.push([-pl / 2, pl / 2, 0, pa]);
      vaos.push({ eixo: 'z', p: o.z + z1, a0: o.x - pl / 2, a1: o.x + pl / 2, y0: o.y, y1: o.y + pa });
    }
    for (const q of passa) {
      const lado = ladoDe(id, q);
      buracos[lado].push([q.a0, q.a1, 0, q.h]);
      // (do pátio aberto entra claridade no corredor)
      if (q.a === 'patio' && id !== 'patio') this.vao(vaos, id, lado, q.a0, q.a1, 0, q.h);
    }
    const janelas = JANELAS.filter((q) => q[0] === id);
    for (const [, lado, a0, a1, y0, y1] of janelas) {
      buracos[lado].push([a0, a1, y0, y1]);
      this.vao(vaos, id, lado, a0, a1, y0, y1);
    }
    const comodo = novoComodo({ nome: a.nome, x0: o.x + x0, z0: o.z + z0, x1: o.x + x1, z1: o.z + z1, topo: o.y + a.H, ve: () => true, luz: () => 1 });
    const sala = new Sala(comodo, { x0: o.x + x0, z0: o.z + z0, x1: o.x + x1, z1: o.z + z1, y0: o.y, y1: o.y + a.H, vaos, corDaLampada: '#f6faff', forca: a.forca });
    sala.luz.acesa.value = 1;
    this.partes[id] = { id, sala, malhas: [], pronta: false, ve: false, passa };
    const noMundo = (lado: Lado, b: Buraco): Buraco => {
      const d = lado === 'norte' || lado === 'sul' ? o.x : o.z;
      return [b[0] + d, b[1] + d, b[2] + o.y, b[3] + o.y];
    };
    const [tx0, tz0, tx1, tz1] = TANQUE.r;
    const borda = id === 'piscina' ? { x: [tx0 + o.x, tx1 + o.x], z: [tz0 + o.z, tz1 + o.z] } : {};
    sala.piso(...a.piso, id === 'piscina' ? (x, z) => (x > tx0 + o.x && x < tx1 + o.x && z > tz0 + o.z && z < tz1 + o.z ? 'buraco' : null) : undefined, borda, a.passo ?? 0.7);
    if (a.teto) sala.teto(...a.teto, 1.5);
    for (const lado of ['oeste', 'leste', 'norte', 'sul'] as const) {
      sala.parede(lado, a.paredes, buracos[lado].map((b) => noMundo(lado, b)), a.rodape ?? null);
      this.solidos(id, lado, buracos[lado].filter((b) => b[2] === 0));
    }
    this.em(id, () => {
      const nx = a.luzes[0];
      const nz = a.luzes[1];
      for (let i = 0; i < nx * nz; i++) {
        const lx = x0 + ((x1 - x0) * ((i % nx) + 0.5)) / nx;
        const lz = z0 + ((z1 - z0) * (Math.floor(i / nx) + 0.5)) / nz;
        const q = p.em(lx, a.H - 0.06, lz);
        const deitada = nz > nx ? Math.PI / 2 : 0;
        sala.lampada([q.x, q.y, q.z], deitada);
        p.m.em(q.x, q.y, q.z, deitada, () => tubo(p.m));
      }
      for (const [, lado, a0, a1, y0, y1] of janelas) this.janela(id, lado, a0, a1, y0, y1);
    });
    this.fila.push(id);
  }

  private vao(vaos: Vao[], id: Id, lado: Lado, a0: number, a1: number, y0: number, y1: number): void {
    const { origem: o } = this.p;
    const [x0, z0, x1, z1] = ALAS[id].r;
    const naX = lado === 'norte' || lado === 'sul';
    const plano = lado === 'norte' ? z0 : lado === 'sul' ? z1 : lado === 'oeste' ? x0 : x1;
    const d = naX ? o.x : o.z;
    vaos.push({ eixo: naX ? 'z' : 'x', p: plano + (naX ? o.z : o.x), a0: a0 + d, a1: a1 + d, y0: y0 + o.y, y1: y1 + o.y });
  }

  /** A parede sólida de um lado, com os vãos de passar. */
  private solidos(id: Id, lado: Lado, vaos: Buraco[]): void {
    const { p } = this;
    const [x0, z0, x1, z1] = ALAS[id].r;
    const H = ALAS[id].H + 0.4;
    const naX = lado === 'norte' || lado === 'sul';
    const fora = lado === 'norte' ? z0 - E / 2 : lado === 'sul' ? z1 + E / 2 : lado === 'oeste' ? x0 - E / 2 : x1 + E / 2;
    const [de, ate] = naX ? [x0 - E, x1 + E] : [z0 - E, z1 + E];
    const bloco = (a: number, b: number, y: number, h: number) => {
      if (b - a < 0.02) return;
      if (naX) p.solido(b - a, h, E, (a + b) / 2, fora, 0, y);
      else p.solido(E, h, b - a, fora, (a + b) / 2, 0, y);
    };
    let em = de;
    for (const [a, b, , h] of [...vaos].sort((q, r) => q[0] - r[0])) {
      bloco(em, a, 0, H);
      bloco(a, b, h, H - h);
      em = b;
    }
    bloco(em, ate, 0, H);
  }

  /** O acabamento de uma passagem: a grossura da parede, a soleira e, com porta, a folha aberta. */
  private batente(q: Passagem): void {
    const { p } = this;
    const { m } = p;
    const meio = (q.a0 + q.a1) / 2;
    const w = q.a1 - q.a0;
    const [x, z, ry] = q.eixo === 'z' ? [meio, q.p, 0] : [q.p, meio, Math.PI / 2];
    p.poe(x, z, ry, () => {
      const cor = q.porta ? '#5f7f8f' : '#f4efdc';
      m.mat(q.porta ? 'liso' : 'tinta', 0, { brilho: 0.2 });
      const g = q.porta ? 0.26 : 0.2;
      for (const s of [-1, 1]) m.bloco([0.05, q.h, g], [s * (w / 2 - 0.025), 0, 0], cor, { faces: 'ftde', tapa: false });
      m.bloco([w, 0.05, g], [0, q.h - 0.05, 0], cor, { faces: 'ftb', tapa: false });
      m.mat('granito', 0, { gira: true });
      m.bloco([w, 0.012, 0.22], [0, 0, 0], '#b9b2a4', { faces: 'c', tapa: false });
    });
    if (!q.porta) return;
    // a folha fica aberta, encostada na parede de dentro da sala
    const [bx0, , , bz1] = ALAS[q.b].r;
    const paraB = q.eixo === 'z' ? (Math.abs(bz1 - q.p) < 0.2 ? -1 : 1) : Math.abs(bx0 - q.p) < 0.2 ? 1 : -1;
    const L = w - 0.1;
    this.em(q.b, () => {
      const t = this.p.m;
      // (vai para o lado que tem mais parede)
      const [a0, a1] = q.eixo === 'z' ? [ALAS[q.b].r[0], ALAS[q.b].r[2]] : [ALAS[q.b].r[1], ALAS[q.b].r[3]];
      const s = q.a0 - a0 > a1 - q.a1 ? -1 : 1;
      const c = (s < 0 ? q.a0 : q.a1) + s * (L / 2);
      const f = q.p + paraB * (E + 0.03);
      this.p.poe(q.eixo === 'z' ? c : f, q.eixo === 'z' ? f : c, q.eixo === 'z' ? (paraB > 0 ? 0 : Math.PI) : (paraB * Math.PI) / 2, () => {
        t.mat('compensado');
        t.bloco([L, q.h - 0.06, 0.035], [0, 0.01, 0], '#9db4bf', { faces: 'fdec', tapa: false });
        t.mat('liso', 0, { brilho: 0.5 });
        t.bloco([L, 0.3, 0.004], [0, 0.02, 0.019], '#7f8f96', { faces: 'f', tapa: false });
        t.bloco([0.12, 0.025, 0.05], [s * (L / 2 - 0.1), 1.02, 0.04], '#d5dade', { faces: 'fdecb', tapa: false });
      });
    });
  }

  /** Janela basculante de ferro e, lá fora, o muro com as plantas. */
  private janela(id: Id, lado: Lado, a0: number, a1: number, y0: number, y1: number): void {
    const { p } = this;
    const [x0, z0, x1, z1] = ALAS[id].r;
    const w = a1 - a0;
    const meio = (a0 + a1) / 2;
    const alta = y0 > 4;
    const [x, z, ry] = lado === 'oeste' ? [x0, meio, Math.PI / 2] : lado === 'leste' ? [x1, meio, -Math.PI / 2] : lado === 'norte' ? [meio, z0, 0] : [meio, z1, Math.PI];
    p.poe(x, z, ry, () => {
      const { m } = p;
      m.mat('liso', 0, { brilho: 0.2 });
      const ferro = '#e9ebe6';
      const n = Math.round(w / (alta ? 1.1 : 0.68));
      for (let i = 0; i <= n; i++) m.bloco([i % n ? 0.03 : 0.06, y1 - y0, 0.08], [-w / 2 + (i * w) / n, y0, -0.05], ferro, { faces: 'ftde', tapa: false });
      const k = alta ? 3 : 4;
      for (let i = 0; i <= k; i++) m.bloco([w, i % k ? 0.022 : 0.05, 0.08], [0, y0 + ((y1 - y0) * i) / k - 0.02, -0.05], ferro, { faces: 'ftbc', tapa: false });
      m.bloco([w + 0.16, 0.04, 0.16], [0, y0 - 0.04, 0.05], '#e4dccb', { faces: 'fdecb', tapa: false });
      if (alta) return;
      // o muro lá fora, sem entrar no terreno das outras salas (o que passasse apareceria no meio delas)
      const livre = this.foraDaJanela(id, lado, a0, a1);
      if (!livre) {
        // dá para outro pátio: vidro fosco
        m.quad([-w / 2, y0, -0.07], [w / 2, y0, -0.07], [w / 2, y1, -0.07], [-w / 2, y1, -0.07], '#d3e4ea');
        return;
      }
      // (à esquerda e à direita de quem olha de dentro para fora... no desenho, −x e +x)
      const [e, d] = lado === 'oeste' || lado === 'sul' ? [livre[1], livre[0]] : [livre[0], livre[1]];
      const [xe, xd] = [-w / 2 - e, w / 2 + d];
      m.mat('tinta');
      m.quad([xe, 0, -5], [xd, 0, -5], [xd, 1.75, -5], [xe, 1.75, -5], '#e3cfa2');
      m.quad([xe, 1.75, -5], [xd, 1.75, -5], [xd, 1.85, -5.05], [xe, 1.85, -5.05], '#b98d62');
      if (e < 4) m.quad([xe, 0, -0.1], [xe, 0, -5], [xe, 3.6, -5], [xe, 3.6, -0.1], '#eadfbf');
      if (d < 4) m.quad([xd, 0, -5], [xd, 0, -0.1], [xd, 3.6, -0.1], [xd, 3.6, -5], '#eadfbf');
      m.mat('tecido');
      const n2 = Math.max(1, Math.round((xd - xe) / 2));
      for (let i = 0; i < n2; i++) m.fofo([Math.min(1.7, (xd - xe) / n2), 1.3 + ((i * 7) % 3) * 0.3, 0.8], [xe + ((i + 0.5) * (xd - xe)) / n2, 0, -4.3], ['#4f8f3a', '#3f7a34', '#6aa544'][i % 3], { m: 3, quina: 2.4, tapa: false });
    });
  }

  /** Quanto espaço livre tem lá fora para cada lado da janela (até 4 m), ou nulo se já dá em outro lugar da escola. */
  private foraDaJanela(id: Id, lado: Lado, a0: number, a1: number): [number, number] | null {
    const [x0, z0, x1, z1] = ALAS[id].r;
    const naX = lado === 'norte' || lado === 'sul';
    const plano = lado === 'norte' ? z0 : lado === 'sul' ? z1 : lado === 'oeste' ? x0 : x1;
    const s = lado === 'norte' || lado === 'oeste' ? -1 : 1;
    const [f0, f1] = [Math.min(plano, plano + s * 5.1), Math.max(plano, plano + s * 5.1)];
    let [antes, depois] = [4, 4];
    for (const k in ALAS) {
      if (k === id) continue;
      const [bx0, bz0, bx1, bz1] = ALAS[k as Id].r;
      const [fundo0, fundo1, l0, l1] = naX ? [bz0, bz1, bx0, bx1] : [bx0, bx1, bz0, bz1];
      if (fundo1 <= f0 + 0.01 || fundo0 >= f1 - 0.01) continue;
      if (l1 > a0 && l0 < a1) return null;
      if (l1 <= a0) antes = Math.min(antes, Math.max(0, a0 - l1 - 0.15));
      else depois = Math.min(depois, Math.max(0, l0 - a1 - 0.15));
    }
    return [antes, depois];
  }

  // ------------------------------------------------------------------ luz, aos poucos

  private acaba(id: Id): void {
    const q = this.partes[id];
    if (q.pronta) return;
    q.pronta = true;
    for (const m of q.sala.fecha()) {
      q.malhas.push(m);
      this.p.raiz.add(m);
      m.updateMatrixWorld(true);
    }
  }
  /** Montou tudo: a luz da entrada fica pronta já, com a tela escura. */
  fecha(): void {
    for (const id of ['frente', 'hall', 'corS', 'patio'] as const) this.acaba(id);
  }
  /** Quantas salas ainda faltam (para os testes). */
  get falta(): number {
    return Object.values(this.partes).filter((q) => !q.pronta).length;
  }
  private aosPoucos(dt: number): void {
    if (!this.fila.length || (this.espera -= dt) > 0) return;
    this.espera = 0.35;
    let id: Id | undefined;
    while ((id = this.fila.shift()) && this.partes[id].pronta);
    if (id) this.acaba(id);
  }

  // ------------------------------------------------------------------ o que se vê

  prepara(camera: THREE.PerspectiveCamera): void {
    const { p } = this;
    camera.updateMatrixWorld();
    M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    for (const id in this.partes) this.partes[id as Id].ve = false;
    const cx = camera.position.x - p.origem.x;
    const cz = camera.position.z - p.origem.z;
    const de = alaEm(cx, cz) ?? alaEm(cx, cz, 0.7) ?? 'hall';
    this.olha(de, null, [-1, -1, 1, 1], cx, cz, 0);
    for (const id in this.partes) {
      const q = this.partes[id as Id];
      if (q.ve && !q.pronta) this.acaba(q.id);
      for (const m of q.malhas) {
        m.visible = q.ve;
        // (de longe os miúdos não aparecem)
        if (q.ve && m.geometry.userData.longe !== undefined) m.geometry.setDrawRange(0, this.perto(q.id, cx, cz) ? Infinity : (m.geometry.userData.longe as number));
      }
    }
    for (const s of this.soltos) s.obj.visible = (s.quer?.() ?? true) && this.ve(s.x(), s.z());
  }
  private perto(id: Id, x: number, z: number): boolean {
    const [x0, z0, x1, z1] = ALAS[id].r;
    return x > x0 - 5 && x < x1 + 5 && z > z0 - 5 && z < z1 + 5;
  }

  /** Segue o olhar de sala em sala: só vale o pedaço da tela que passa por todas as portas do caminho. */
  private olha(id: Id, veio: Passagem | null, tela: Ret, cx: number, cz: number, fundo: number): void {
    this.partes[id].ve = true;
    if (fundo > 5) return;
    for (const q of this.partes[id].passa) {
      if (q === veio) continue;
      const r = this.naTela(q, tela, cx, cz);
      if (r) this.olha(q.a === id ? q.b : q.a, q, r, cx, cz, fundo + 1);
    }
  }
  private naTela(q: Passagem, tela: Ret, cx: number, cz: number): Ret | null {
    // encostado na porta, ela ocupa a tela toda
    const longe = q.eixo === 'z' ? Math.hypot(cz - q.p, Math.max(q.a0 - cx, 0, cx - q.a1)) : Math.hypot(cx - q.p, Math.max(q.a0 - cz, 0, cz - q.a1));
    if (longe < 0.6) return tela;
    const { origem: o } = this.p;
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    let atras = 0;
    for (let i = 0; i < 4; i++) {
      const a = i & 1 ? q.a1 : q.a0;
      const y = i & 2 ? q.h : 0;
      V.set(o.x + (q.eixo === 'z' ? a : q.p), o.y + y, o.z + (q.eixo === 'z' ? q.p : a), 1).applyMatrix4(M);
      if (V.w < 0.05) {
        atras++;
        continue;
      }
      x0 = Math.min(x0, V.x / V.w);
      x1 = Math.max(x1, V.x / V.w);
      y0 = Math.min(y0, V.y / V.w);
      y1 = Math.max(y1, V.y / V.w);
    }
    if (atras === 4) return null;
    if (atras) return tela;
    const r: Ret = [Math.max(x0, tela[0]), Math.max(y0, tela[1]), Math.min(x1, tela[2]), Math.min(y1, tela[3])];
    return r[0] < r[2] && r[1] < r[3] ? r : null;
  }

  acesas(x: number, z: number): { pos: THREE.Vector3; forca: number; q: Ret }[] {
    const { p } = this;
    const [px, pz] = [x - p.origem.x, z - p.origem.z];
    return Object.values(this.partes)
      .filter((q) => q.ve && ALAS[q.id].teto)
      .map((q) => {
        const [x0, z0, x1, z1] = ALAS[q.id].r;
        // (em sala comprida a lâmpada que vale é a de cima de quem está lá)
        const lx = Math.min(x1 - 1.2, Math.max(x0 + 1.2, px));
        const lz = Math.min(z1 - 1.2, Math.max(z0 + 1.2, pz));
        return { d: Math.hypot(lx - px, lz - pz), pos: p.em((lx + (x0 + x1) / 2) / 2, Math.min(ALAS[q.id].H, 5) - 0.4, (lz + (z0 + z1) / 2) / 2), forca: 17, q: [p.origem.x + x0 - E, p.origem.z + z0 - E, p.origem.x + x1 + E, p.origem.z + z1 + E] as Ret };
      })
      .sort((a, b) => a.d - b.d)
      .slice(0, 3);
  }

  descarta(): void {
    for (const q of Object.values(this.partes)) {
      for (const m of q.malhas) m.geometry.dispose();
      q.sala.material.dispose();
    }
  }
}
