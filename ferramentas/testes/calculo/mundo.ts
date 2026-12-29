// O mundo do jogo sem tela: a cidade, a física e os veículos rodando direto no Node, para fazer contas
// em cima do que é desenhado (sem navegador, em segundos). Quem abre é o contas.cjs.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';

/** Tela de mentira: aceita qualquer comando de desenho e não desenha nada. */
const pontos = new Uint8ClampedArray(4 * 1024 * 1024 * 4);
const nada: unknown = new Proxy(function () {}, {
  get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'data' ? pontos : k === 'width' ? 8 : nada),
  apply: () => nada,
  set: () => true,
});
const tela = () => ({ width: 8, height: 8, style: {}, getContext: () => nada, addEventListener() {}, appendChild() {} });
const g = globalThis as unknown as Record<string, unknown>;
g.document ??= { createElement: tela, createElementNS: tela, body: tela(), addEventListener() {} };
g.window ??= g;
g.Image ??= class {};
g.ImageData ??= class {};

import { Physics } from '../../../src/core/Physics';
import { Ceu } from '../../../src/world/Ceu';
import { Builder } from '../../../src/world/Builder';
import { montaComeco } from '../../../src/world/Comeco';
import { setCity, setDesenhado } from '../../../src/world/Terrain';
import { City } from '../../../src/world/city/City';
import { CityData } from '../../../src/world/city/CityData';
import { Heliponto } from '../../../src/world/city/Heliponto';
import { Lagoa } from '../../../src/world/city/Lagoa';
import { Serra } from '../../../src/world/natureza/Serra';
import { malha, type NomeFeito } from '../../../src/vehicles/oficina';
import { CHAO } from '../../../src/vehicles/oficina/ficha';
import type { Nivel } from '../../../src/vehicles/oficina/forja';
import type { Vehicle } from '../../../src/vehicles/Vehicle';
import type { Input } from '../../../src/core/Input';
import type { PropCtx } from '../../../src/interaction/props';

export type Mundo = Awaited<ReturnType<typeof abreMundo>>;

export async function abreMundo(raiz: string) {
  g.fetch = async () => new Response(readFileSync(raiz + '/public/mapa/cidade.json', 'utf8'));
  const avisa = console.warn;
  console.warn = (...a: unknown[]) => void (/serialize|deprecated/.test(String(a[0])) || avisa(...a));
  const physics = new Physics();
  await physics.init();
  const data = await CityData.load('cidade.json');
  setCity(data);
  const scene = new THREE.Scene();
  const city = new City(data, scene, physics, { loadRadius: 70, folga: 30, colliderRadius: 60, propRadius: 40, shadowRadius: 1, buildBudget: 1e6 }, new Ceu().cores);
  setDesenhado(city);
  const builder = new Builder(scene, physics);
  montaComeco(builder, city);
  new Lagoa(builder, city);
  new Heliponto(builder, city);
  new Serra(builder, city);
  const som = { on: false, pos: new THREE.Vector3(), rpm: 0, gain: 0 };
  const ctx = {
    b: builder,
    ix: { add: (o: unknown) => o, tira() {}, locked: null },
    audio: { engine: () => ({ ...som, pos: new THREE.Vector3() }), loop: () => ({ ...som, pos: new THREE.Vector3() }), sirene: () => ({ ...som, pos: new THREE.Vector3() }), oneShot() {}, cala() {} },
    hud: { toast() {} },
    clock: { hour: 12 },
    player: { anchor: null, position: new THREE.Vector3(0, -99, 0), feet: () => new THREE.Vector3(0, -99, 0), takePose() {}, standUp() {} },
  } as unknown as PropCtx;
  return { physics, data, scene, city, builder, ctx };
}

/** Uma roda no desenho: os pontos dela, a peça que a gira e o meio dela. */
export interface Roda {
  peca: number;
  x: number;
  z: number;
  pontos: THREE.Vector3[];
}
/** As rodas de um modelo, tiradas do próprio desenho: peças redondas que encostam no chão, cada lado separado. */
export function rodas(nome: NomeFeito, nivel: Nivel): Roda[] {
  const { chapa } = malha(nome, nivel);
  const [pos, ac] = [chapa.attributes.position, chapa.attributes.acab.array];
  const out: Roda[] = [];
  for (let peca = 1; peca < 16; peca++) {
    if (peca === CHAO) continue;
    const todos: THREE.Vector3[] = [];
    for (let i = 0; i < pos.count; i++) if ((ac[i * 4 + 3] & 15) === peca) todos.push(new THREE.Vector3().fromBufferAttribute(pos, i));
    if (!todos.length || Math.min(...todos.map((p) => p.y)) > 0.012) continue;
    const alto = Math.max(...todos.map((p) => p.y));
    const largo = Math.max(...todos.map((p) => Math.abs(p.x)));
    // (o descanso também encosta, mas não é redondo)
    const comp = Math.max(...todos.map((p) => p.z)) - Math.min(...todos.map((p) => p.z));
    if (Math.abs(alto - comp) > 0.2 * alto) continue;
    for (const lado of largo > 0.4 ? [1, -1] : [0]) {
      const pontos = todos.filter((p) => !lado || p.x * lado > 0);
      if (!pontos.length) continue;
      const zs = pontos.map((p) => p.z);
      const xs = pontos.map((p) => p.x);
      out.push({ peca, x: (Math.max(...xs) + Math.min(...xs)) / 2, z: (Math.max(...zs) + Math.min(...zs)) / 2, pontos });
    }
  }
  return out;
}
const P = new THREE.Vector3();
/** Folga de cada roda até o chão desenhado (m; negativo = afundada): a menor de todas as contas. */
export function folgas(v: Pick<Vehicle, 'group'> & { feito: { pecas: THREE.Matrix4[] } }, rs: Roda[], altura: (x: number, z: number, teto: number) => number): number[] {
  v.group.updateMatrixWorld(true);
  return rs.map((r) => {
    const m = new THREE.Matrix4().multiplyMatrices(v.group.matrixWorld, v.feito.pecas[r.peca]);
    let [afunda, sobra] = [Infinity, Infinity];
    // só o tiquinho de baixo do pneu conta
    const l = r.pontos.map((p) => P.copy(p).applyMatrix4(m).toArray());
    const fundo = Math.min(...l.map((p) => p[1]));
    const baixo = l.filter((p) => p[1] < fundo + 0.05);
    const [cx, cz] = [0, 2].map((k) => (Math.min(...baixo.map((p) => p[k])) + Math.max(...baixo.map((p) => p[k]))) / 2);
    for (const [x, y, z] of baixo) {
      // (raspar o lado do pneu na quina do meio-fio não é afundar: vale o chão um dedo mais para dentro)
      const k = Math.min(1, 0.045 / (Math.hypot(cx - x, cz - z) || 1));
      const h = altura(x, z, y + 0.4);
      sobra = Math.min(sobra, y - h);
      afunda = Math.min(afunda, y - Math.min(h, altura(x + (cx - x) * k, z + (cz - z) * k, y + 0.4)));
    }
    return afunda < 0 ? afunda : Math.max(0, sobra);
  });
}
/** O que está desenhado nos blocos carregados e no que mais for dado: acha se há algum triângulo perto de um ponto. */
export class Desenho {
  private casas = new Map<number, [Float32Array, number][]>();
  private tri = new THREE.Triangle();
  private q = new THREE.Vector3();
  constructor(city: City | null, mais: THREE.Object3D[] = []) {
    const v = new THREE.Vector3();
    const soma = (m: THREE.Object3D) => {
      const malha = m as THREE.Mesh;
      const pos = malha.isMesh ? malha.geometry.attributes.position : null;
      if (!pos) return;
      const idx = malha.geometry.index;
      const n = idx ? idx.count : pos.count;
      const t = new Float32Array(n * 3);
      malha.updateWorldMatrix(true, false);
      for (let i = 0; i < n; i++) v.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(malha.matrixWorld).toArray(t, i * 3);
      for (let i = 0; i < t.length; i += 9) {
        const [x0, x1] = [Math.min(t[i], t[i + 3], t[i + 6]), Math.max(t[i], t[i + 3], t[i + 6])];
        const [z0, z1] = [Math.min(t[i + 2], t[i + 5], t[i + 8]), Math.max(t[i + 2], t[i + 5], t[i + 8])];
        for (let a = Math.floor(x0 / 2); a <= Math.floor(x1 / 2); a++) for (let b = Math.floor(z0 / 2); b <= Math.floor(z1 / 2); b++) {
          const k = a * 100003 + b;
          const l = this.casas.get(k);
          if (l) l.push([t, i]);
          else this.casas.set(k, [[t, i]]);
        }
      }
    };
    for (const b of city?.blocks.values() ?? []) {
      for (const m of [b.props, b.leaves, b.placas, b.surface, ...b.pedacos.map((p) => p.mesh)]) m?.traverse(soma);
    }
    for (const m of mais) m.traverse(soma);
  }
  perto(p: THREE.Vector3, raio: number): boolean {
    for (let a = Math.floor((p.x - raio) / 2); a <= Math.floor((p.x + raio) / 2); a++) for (let b = Math.floor((p.z - raio) / 2); b <= Math.floor((p.z + raio) / 2); b++) {
      for (const [t, i] of this.casas.get(a * 100003 + b) ?? []) {
        if (Math.min(t[i + 1], t[i + 4], t[i + 7]) > p.y + raio || Math.max(t[i + 1], t[i + 4], t[i + 7]) < p.y - raio) continue;
        this.tri.a.fromArray(t, i);
        this.tri.b.fromArray(t, i + 3);
        this.tri.c.fromArray(t, i + 6);
        if (this.tri.closestPointToPoint(p, this.q).distanceTo(p) < raio) return true;
      }
    }
    return false;
  }
}
/** Motorista de mentira: segue os pontos sem sair do caminho e freia antes das curvas. */
export class Motorista {
  private i = 0;
  private quer = { x: 0, y: 0 };
  readonly input = { move: () => this.quer, isDown: () => false } as unknown as Input;
  constructor(
    readonly v: Vehicle,
    readonly pontos: { x: number; z: number }[],
    readonly max = Infinity,
  ) {}
  get acabou(): boolean {
    return this.i >= this.pontos.length - 1;
  }
  /** Quanto está fora do caminho (m). */
  fora = 0;
  passo(dt: number): void {
    const { v, pontos } = this;
    const p = v.position;
    const d = (k: number) => Math.hypot(pontos[k].x - p.x, pontos[k].z - p.z);
    while (this.i < pontos.length - 1 && d(this.i + 1) <= d(this.i)) this.i++;
    const n = pontos[Math.min(this.i + 1, pontos.length - 1)];
    const a = pontos[Math.max(0, Math.min(this.i, pontos.length - 2))];
    const l = Math.hypot(n.x - a.x, n.z - a.z) || 1;
    this.fora = Math.abs(((p.x - a.x) * (n.z - a.z) - (p.z - a.z) * (n.x - a.x)) / l);
    // olha mais longe quanto mais corre; o comprido, um pouco mais
    const olha = Math.max(v.spec.wheelBase * 1.1, 2.2) + Math.abs(v.speed) * 0.45;
    let k = this.i;
    while (k < pontos.length - 1 && d(k) < olha) k++;
    const erro = (x: number, z: number) => {
      const e = Math.atan2(x - p.x, z - p.z) - v.heading;
      return Math.atan2(Math.sin(e), Math.cos(e));
    };
    const e = erro(pontos[k].x, pontos[k].z);
    const vira = Math.atan((2 * v.spec.wheelBase * Math.sin(e)) / Math.max(1.5, d(k)));
    // curva adiante: devagar
    let curva = Math.abs(e);
    for (let j = k, s = 0; j < pontos.length - 1 && s < 4 + v.speed * 1.3; j++) {
      s += Math.hypot(pontos[j + 1].x - pontos[j].x, pontos[j + 1].z - pontos[j].z);
      curva = Math.max(curva, Math.abs(erro(pontos[j + 1].x, pontos[j + 1].z)) * 0.8);
    }
    const alvo = Math.min(this.max, v.spec.max, 2.6 + 9 / (0.05 + curva * 1.6));
    this.quer = {
      x: THREE.MathUtils.clamp((-vira / v.spec.steer) * (1 + Math.abs(v.speed) * 0.1), -1, 1),
      y: v.speed < alvo ? 1 : v.speed > alvo + 1 ? -1 : 0,
    };
    v.step(dt, this.input);
  }
}
export { THREE };
