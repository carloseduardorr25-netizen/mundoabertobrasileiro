import { chave } from '../../visual/nivel';
import * as THREE from 'three';
import { torresAoLonge } from '../marcos';
import type { CityData } from '../city/CityData';
import { comLuz } from '../city/luz';
import { cor } from '../city/malha';
import { noiteEm, sorte } from '../city/noite';

/**
 * A cidade vista de longe. Do mirante, do alto do morro ou voando, a neblina abre e o que ainda
 * não foi montado de verdade aparece assim: o relevo com as ruas pintadas, cada casa como um
 * volume com telhado e a copa das árvores. Quando um bloco de verdade fica pronto, a parte dele
 * sai daqui: nunca se desenha a mesma casa duas vezes.
 */

/** Grade do relevo (m) e quanto o terreno continua para fora da cidade (faixas de 200 m). */
const GRADE = 25;
const FAIXA = 200;
const FAIXAS = 10;
/** Metros por ponto da pintura do chão. */
const MPP = 2;
/** A cidade é dividida em partes (colunas × linhas) para não desenhar o que está atrás da câmera. */
const PX = 3;
const PZ = 2;
/** Árvores por bloco, no máximo. */
const COPAS = 70;
const REC = 18;

const CHAO = ['#d3bd90', '#728443', '#a07a55', '#4c5f33', '#aca89d', '#e6d8ae', '#8b847a', '#6b684e'];
const RUA: Record<string, string> = { asfalto: '#5d5b58', asfalto_ruim: '#6b665f', terra: '#a98560', areia: '#cdb588' };
const T_LAJE = 0;
const T_DUAS = 1;
const T_DUAS_LADO = 2;
const T_QUATRO = 3;
const T_MEIA = 4;
const T_ARCO = 6;
const T_PALHA = 7;

interface Bloco {
  key: string;
  /** Triângulos do relevo do bloco. */
  chao: number[];
  casas: Float32Array;
  copas: Float32Array;
}

interface Parte {
  blocos: Bloco[];
  chao: THREE.Mesh;
  casas: THREE.Mesh;
  copas: THREE.Mesh;
}

/** Números por casa: lugar (x, y, z), ângulo, medidas (fundo, altura, frente), cumeeira, cores e andares. */
const NC = 14;
const NA = 8;

export class Longe {
  private partes: Parte[] = [];
  private moldura: THREE.Mesh;
  private mats: { chao: THREE.MeshLambertMaterial; casa: THREE.MeshLambertMaterial; copa: THREE.MeshLambertMaterial };
  private uWin = { value: 0 };
  private prontos = '';
  visivel = false;

  constructor(
    private scene: THREE.Scene,
    private data: CityData,
  ) {
    this.mats = this.materiais();
    const { pos, uv, nx, nz, ini } = this.grade();
    const g0 = new THREE.BufferGeometry();
    g0.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g0.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const fora: number[] = [];
    const B = data.blockSize / GRADE;
    const blocos = new Map<string, Bloco>();
    for (let bz = 0; bz < data.nbz; bz++) for (let bx = 0; bx < data.nbx; bx++) blocos.set(`${bx},${bz}`, { key: `${bx},${bz}`, chao: [], casas: this.casasDo(bx, bz), copas: this.copasDo(bx, bz) });
    for (let i = 0; i + 1 < nz; i++) {
      for (let j = 0; j + 1 < nx; j++) {
        const a = i * nx + j;
        const t = [a, a + nx, a + 1, a + 1, a + nx, a + nx + 1];
        const b = blocos.get(`${Math.floor((j - ini) / B)},${Math.floor((i - ini) / B)}`);
        (b ? b.chao : fora).push(...t);
      }
    }
    g0.setIndex(fora);
    g0.computeVertexNormals();
    // (as normais de dentro também: conta com todos os triângulos e depois volta o índice de fora)
    const todos = new THREE.BufferGeometry();
    todos.setAttribute('position', g0.getAttribute('position'));
    todos.setIndex([...fora, ...[...blocos.values()].flatMap((b) => b.chao)]);
    todos.computeVertexNormals();
    g0.setAttribute('normal', todos.getAttribute('normal'));
    this.moldura = this.malha(g0, this.mats.chao, 'terra em volta da cidade');
    for (let q = 0; q < PX * PZ; q++) {
      const [px, pz] = [q % PX, Math.floor(q / PX)];
      const meus = [...blocos.values()].filter((b) => {
        const [bx, bz] = b.key.split(',').map(Number);
        return Math.floor((bx * PX) / data.nbx) === px && Math.floor((bz * PZ) / data.nbz) === pz;
      });
      const esfera = this.esfera(meus);
      const nT = meus.reduce((s, b) => s + b.chao.length, 0);
      const g = new THREE.BufferGeometry();
      for (const n of ['position', 'uv', 'normal']) g.setAttribute(n, g0.getAttribute(n));
      g.setIndex(new THREE.BufferAttribute(new Uint16Array(nT), 1));
      g.boundingSphere = esfera;
      const casas = this.instancias(casinha(), NC, meus.reduce((s, b) => s + b.casas.length, 0));
      const copas = this.instancias(copinha(), NA, meus.reduce((s, b) => s + b.copas.length, 0));
      casas.boundingSphere = copas.boundingSphere = esfera;
      this.partes.push({ blocos: meus, chao: this.malha(g, this.mats.chao, `relevo de longe ${q}`), casas: this.malha(casas, this.mats.casa, `casas de longe ${q}`), copas: this.malha(copas, this.mats.copa, `copas de longe ${q}`) });
    }
  }

  private malha(g: THREE.BufferGeometry, m: THREE.Material, nome: string): THREE.Mesh {
    const q = new THREE.Mesh(g, m);
    q.name = nome;
    q.userData.sempre = true;
    q.matrixAutoUpdate = false;
    q.visible = false;
    this.scene.add(q);
    return q;
  }

  private esfera(bs: Bloco[]): THREE.Sphere {
    const { data } = this;
    const b = new THREE.Box3();
    for (const { key } of bs) {
      const [bx, bz] = key.split(',').map(Number);
      const [x, z] = data.blockOrigin(bx, bz);
      for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0.5]]) {
        const [px, pz] = [x + dx * data.blockSize, z + dz * data.blockSize];
        const y = data.heightAt(px, pz);
        b.expandByPoint(new THREE.Vector3(px, y, pz)).expandByPoint(new THREE.Vector3(px, y + 30, pz));
      }
    }
    return b.getBoundingSphere(new THREE.Sphere());
  }

  /** Relevo da cidade e em volta. Um pouco abaixo do chão de verdade: a emenda fica escondida. */
  private grade() {
    const { data } = this;
    const eixo = (n: number, o: number): number[] => {
      const v: number[] = [];
      for (let i = FAIXAS; i > 0; i--) v.push(-o - i * FAIXA);
      for (let i = 0; i <= n; i++) v.push(-o + i * GRADE);
      for (let i = 1; i <= FAIXAS; i++) v.push(-o + n * GRADE + i * FAIXA);
      return v;
    };
    const xs = eixo(data.width / GRADE, data.ox);
    const zs = eixo(data.depth / GRADE, data.oz);
    const [nx, nz] = [xs.length, zs.length];
    const pos = new Float32Array(nx * nz * 3);
    const uv = new Float32Array(nx * nz * 2);
    /** Fora da cidade a pintura vai e volta na faixa da beira. */
    const dobra = (v: number, o: number, t: number) => {
      const [a, b] = [-o, t - o];
      const d = v < a ? a - v : v > b ? v - b : 0;
      const q = Math.round(d / FAIXA) % 2 ? FAIXA * 0.8 : 0;
      return v < a ? a + q : v > b ? b - q : v;
    };
    for (let i = 0; i < nz; i++) {
      for (let j = 0; j < nx; j++) {
        const k = i * nx + j;
        const [x, z] = [xs[j], zs[i]];
        const cx = Math.min(data.width - data.ox, Math.max(-data.ox, x));
        const cz = Math.min(data.depth - data.oz, Math.max(-data.oz, z));
        const longe = Math.hypot(x - cx, z - cz);
        let y = Infinity;
        for (const [dx, dz] of [[0, 0], [-10, 0], [10, 0], [0, -10], [0, 10], [-9, -9], [9, 9], [-9, 9], [9, -9]]) y = Math.min(y, data.heightAt(cx + dx, cz + dz));
        y -= 0.35;
        // os morros continuam para fora, menos do lado do mar
        if (longe > 0 && y > -13) y += Math.min(1, longe / 700) * (18 + 26 * Math.sin(x * 0.0021 + 1.3) * Math.cos(z * 0.0026) + 14 * Math.sin(x * 0.0051 + z * 0.0043));
        pos.set([x, y, z], k * 3);
        uv.set([(dobra(x, data.ox, data.width) + data.ox) / data.width, (dobra(z, data.oz, data.depth) + data.oz) / data.depth], k * 2);
      }
    }
    return { pos, uv, nx, nz, ini: FAIXAS };
  }

  /** Pinta o chão da cidade vista de cima: tipos de chão, praças, ruas e as copas da mata. */
  private pintura(): THREE.CanvasTexture {
    const { data } = this;
    const c = document.createElement('canvas');
    c.width = data.width / MPP;
    c.height = data.depth / MPP;
    const g = c.getContext('2d')!;
    const small = document.createElement('canvas');
    small.width = data.nx;
    small.height = data.nz;
    const sg = small.getContext('2d')!;
    const img = sg.createImageData(data.nx, data.nz);
    const cores = CHAO.map((q) => { const n = parseInt(q.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; });
    for (let k = 0; k < data.nx * data.nz; k++) {
      const q = cores[data.ground[k] & 7];
      const v = 0.94 + sorte(k % data.nx, Math.floor(k / data.nx)) * 0.12;
      for (let e = 0; e < 3; e++) img.data[k * 4 + e] = q[e] * v;
      img.data[k * 4 + 3] = 255;
    }
    sg.putImageData(img, 0, 0);
    const cell = data.step / MPP;
    g.drawImage(small, -cell / 2, -cell / 2, data.nx * cell, data.nz * cell);
    const X = (x: number) => (x + data.ox) / MPP;
    const Z = (z: number) => (z + data.oz) / MPP;
    g.lineCap = g.lineJoin = 'round';
    for (const largo of [true, false]) {
      for (const v of data.vias) {
        if (v.pedestre && largo) continue;
        g.beginPath();
        for (let i = 0; i < v.x.length; i += 2) g.lineTo(X(v.x[i]), Z(v.z[i]));
        g.lineTo(X(v.x[v.x.length - 1]), Z(v.z[v.x.length - 1]));
        g.lineWidth = Math.max(1, (largo ? v.largura : v.pista) / MPP);
        g.strokeStyle = largo ? (v.calcada ? '#a8a398' : RUA[v.piso] ?? '#77726a') : RUA[v.piso] ?? '#7f7a71';
        g.stroke();
      }
    }
    // cada árvore com a sombra dela
    const verdes = ['#3a5a26', '#466a2c', '#547a34', '#314d22', '#5f7f38'];
    for (const [key, b] of data.blocks) {
      const t = b.props?.arvores;
      if (!t) continue;
      const [bx, bz] = key.split(',').map(Number);
      const [ox, oz] = data.blockOrigin(bx, bz);
      for (let k = 0; k + 4 <= t.length; k += 4) {
        const [x, z, r] = [X(ox + t[k] / 10), Z(oz + t[k + 1] / 10), Math.max(0.8, (t[k + 3] / 10) * 0.3 / MPP)];
        g.fillStyle = 'rgba(22,30,14,0.5)';
        g.beginPath();
        g.arc(x + r * 0.5, z + r * 0.4, r * 1.1, 0, 7);
        g.fill();
        g.fillStyle = verdes[Math.floor(sorte(t[k], t[k + 1]) * verdes.length)];
        g.beginPath();
        g.arc(x, z, r, 0, 7);
        g.fill();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.flipY = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    // (depois que vai para a placa de vídeo, o desenho não precisa continuar na memória)
    tex.onUpdate = () => { c.width = c.height = 1; };
    return tex;
  }

  private casasDo(bx: number, bz: number): Float32Array {
    const { data } = this;
    const r = data.blocks.get(`${bx},${bz}`)?.props?.casas ?? [];
    const tab = data.propTable?.cores ?? [];
    const cs = tab.map((q) => new THREE.Color(q));
    const cinza = cor('#a8a49a');
    const [ox, oz] = data.blockOrigin(bx, bz);
    const out: number[] = [];
    for (let k = 0; k + REC <= r.length; k += REC) {
      if (!r[k + 3]) continue;
      const [x, z] = [ox + r[k] / 10, oz + r[k + 1] / 10];
      const tel = r[k + 8];
      const piso = r[k + 5] / 100 - data.y0;
      const base = Math.min(piso, r[k + 6] / 100 - data.y0) - 1.2;
      const h = piso + r[k + 7] / 100 - base;
      let [d, w, ang] = [r[k + 4] / 10, r[k + 3] / 10, r[k + 2] / 1000];
      const sobe = tel === T_DUAS || tel === T_DUAS_LADO || tel === T_QUATRO || tel === T_MEIA || tel === T_ARCO || tel === T_PALHA ? r[k + 9] / 100 : 0;
      // a cumeeira da casinha corre ao longo da frente; nas outras, gira
      if (tel === T_DUAS_LADO || (tel === T_QUATRO && d > w)) {
        [d, w] = [w, d];
        ang += Math.PI / 2;
      }
      const p = cs[r[k + 10]] ?? cinza;
      const t = tel === T_LAJE ? cinza : cs[r[k + 12]] ?? cinza;
      const n = noiteEm(data, x, z);
      const hip = tel === T_QUATRO || tel === T_PALHA ? Math.min(0.5, d / w / 2) : 0;
      out.push(x, base, z, ang, d, h, w, sobe / h, p.getHex(), t.getHex(), hip, h / Math.max(1, r[k + 15]) > 5 ? 0 : 1, n.janelas, n.branca);
    }
    // as torres dos marcos também se veem de longe
    for (const t of torresAoLonge(`${bx},${bz}`)) out.push(t.x, t.y, t.z, t.ang, t.d, t.h, t.w, t.sobe / t.h, cor(t.cor).getHex(), cor(t.telha).getHex(), t.sobe ? Math.min(0.5, t.d / t.w / 2) : 0, 0, 0, 0);
    return new Float32Array(out);
  }

  private copasDo(bx: number, bz: number): Float32Array {
    const { data } = this;
    const t = data.blocks.get(`${bx},${bz}`)?.props?.arvores ?? [];
    const [ox, oz] = data.blockOrigin(bx, bz);
    const out: number[] = [];
    const n = t.length / 4;
    const pula = Math.max(1, n / COPAS);
    const c = new THREE.Color();
    for (let q = 0; q < n; q += pula) {
      const k = Math.floor(q) * 4;
      const [x, z, h] = [ox + t[k] / 10, oz + t[k + 1] / 10, t[k + 3] / 10];
      if (h < 3) continue;
      const palma = /coqueiro|carnauba|palmeira/.test(data.propTable!.especies[t[k + 2]]);
      const s = sorte(t[k], t[k + 1]);
      c.setHSL(0.24 + s * 0.06, 0.42, 0.2 + s * 0.1);
      // as que ficaram valem pelas vizinhas
      const gordo = Math.min(1.7, 1 + (pula - 1) * 0.08);
      if (palma) out.push(x, data.heightAt(x, z) + h * 0.76, z, h * 0.24, h * 0.24, c.r, c.g, c.b);
      else out.push(x, data.heightAt(x, z) + h * 0.26, z, h * 0.36 * gordo, h * 0.6, c.r, c.g, c.b);
    }
    return new Float32Array(out);
  }

  private instancias(base: { pos: number[]; nor: number[]; parte?: number[]; idx: number[] }, tam: number, total: number): THREE.InstancedBufferGeometry {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(base.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(base.nor, 3));
    g.setIndex(base.idx);
    const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(Math.max(tam, total)), tam);
    buf.setUsage(THREE.DynamicDrawUsage);
    const nomes: [string, number][] = tam === NC ? [['iLugar', 4], ['iMedida', 4], ['iCor', 2], ['iTeto', 4]] : [['iLugar', 3], ['iMedida', 2], ['iCor', 3]];
    let o = 0;
    for (const [n, q] of nomes) {
      g.setAttribute(n, new THREE.InterleavedBufferAttribute(buf, q, o));
      o += q;
    }
    g.instanceCount = 0;
    return g;
  }

  private materiais() {
    const chao = new THREE.MeshLambertMaterial({ map: this.pintura() });
    chao.onBeforeCompile = (sh) => comLuz(sh, 'chao');
    chao.customProgramCacheKey = () => chave('longe-chao');

    const casa = new THREE.MeshLambertMaterial({ flatShading: true });
    casa.onBeforeCompile = (sh) => {
      sh.uniforms.uWin = this.uWin;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
attribute vec4 iLugar;
attribute vec4 iMedida;
attribute vec2 iCor;
attribute vec4 iTeto;
flat varying vec3 vCorP;
flat varying vec4 vDados;
varying vec3 vLoc;
varying vec3 vMundo;
vec3 abreCor(float c) { return vec3(floor(c / 65536.0), floor(mod(c, 65536.0) / 256.0), mod(c, 256.0)) / 255.0; }`)
        .replace('#include <begin_vertex>', `vec3 q = position;
// q.y = 2: ponta da cumeeira
float cume = step(1.5, q.y);
q.y = min(q.y, 1.0) + cume * iMedida.w;
q.z *= 1.0 - cume * 2.0 * iTeto.x;
vLoc = vec3(q.x * iMedida.x, q.y * iMedida.y, q.z * iMedida.z);
float ca = cos(iLugar.w), sa = sin(iLugar.w);
vec3 transformed = vec3(iLugar.x + vLoc.x * ca - vLoc.z * sa, iLugar.y + vLoc.y, iLugar.z + vLoc.x * sa + vLoc.z * ca);
vMundo = transformed;
vec3 hx = abreCor(normal.y > 0.5 ? iCor.y : iCor.x);
vCorP = pow(hx, vec3(2.2));
vDados = vec4(normal.y, iTeto.yzw);`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uWin;\nflat varying vec3 vCorP;\nflat varying vec4 vDados;\nvarying vec3 vLoc;\nvarying vec3 vMundo;')
        .replace('#include <color_fragment>', `diffuseColor.rgb = vCorP;
float acesa = 0.0;
vec3 tomJ = vec3(1.0, 0.7, 0.36);
if (vDados.x < 0.5) {
  // portas e janelas: vãos escuros de tantos em tantos metros, que somem quando ficam miúdos
  float ao = abs(vDados.x) > 0.25 ? vLoc.x : vLoc.z;
  vec2 jq = vec2(ao / 2.7 + 0.5, (vLoc.y - 1.2) / 3.0);
  vec2 jf = fract(jq);
  float vao = step(0.26, jf.x) * step(jf.x, 0.74) * step(0.3, jf.y) * step(jf.y, 0.72) * step(0.0, jq.y) * vDados.y;
  float nitido = 1.0 - smoothstep(0.25, 0.6, fwidth(ao) / 1.3);
  diffuseColor.rgb = mix(diffuseColor.rgb * mix(1.0, 0.82, vDados.y), diffuseColor.rgb * mix(1.0, 0.32, vao), nitido);
  float s = fract(sin(dot(floor(jq) + floor(vMundo.xz * 0.05), vec2(12.9898, 78.233))) * 43758.5453);
  acesa = step(s, vDados.z) * mix(0.2 * vDados.y, vao, nitido);
  if (s < vDados.z * vDados.w) tomJ = vec3(0.8, 0.95, 0.86);
}`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += tomJ * acesa * uWin * 0.8;');
    };
    casa.customProgramCacheKey = () => chave('longe-casa');

    const copa = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    copa.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 iLugar;\nattribute vec2 iMedida;\nattribute vec3 iCor;\nvarying vec3 vCorP;')
        .replace('#include <begin_vertex>', 'vec3 transformed = iLugar + position * vec3(iMedida.x, iMedida.y, iMedida.x);\nvCorP = iCor * (0.3 + 0.42 * position.y);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCorP;').replace('#include <color_fragment>', 'diffuseColor.rgb = vCorP;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
    };
    copa.customProgramCacheKey = () => chave('longe-copa');
    return { chao, casa, copa };
  }

  /** `montados`: blocos de verdade que já estão na tela; `abre`: 0 fechado, 1 a vista toda. */
  update(montados: Iterable<string>, versao: number, abre: number, janelas: number): void {
    this.uWin.value = janelas;
    const v = abre > 0.03;
    if (v !== this.visivel) {
      this.visivel = v;
      this.moldura.visible = v;
      for (const p of this.partes) for (const m of [p.chao, p.casas, p.copas]) m.visible = v;
    }
    if (!v || this.prontos === `${versao}`) return;
    this.prontos = `${versao}`;
    const tem = new Set(montados);
    const { data } = this;
    /** Um bloco pronto rodeado de prontos não precisa nem da beira por baixo. */
    const cercado = (key: string) => {
      const [bx, bz] = key.split(',').map(Number);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        if (bx + i < 0 || bz + j < 0 || bx + i >= data.nbx || bz + j >= data.nbz) continue;
        if (!tem.has(`${bx + i},${bz + j}`)) return false;
      }
      return true;
    };
    for (const p of this.partes) {
      const idx = p.chao.geometry.getIndex()!;
      let n = 0;
      let nc = 0;
      let na = 0;
      const gc = p.casas.geometry as THREE.InstancedBufferGeometry;
      const ga = p.copas.geometry as THREE.InstancedBufferGeometry;
      const bc = (gc.getAttribute('iLugar') as THREE.InterleavedBufferAttribute).data;
      const ba = (ga.getAttribute('iLugar') as THREE.InterleavedBufferAttribute).data;
      for (const b of p.blocos) {
        const pronto = tem.has(b.key);
        if (!pronto || !cercado(b.key)) {
          (idx.array as Uint16Array).set(b.chao, n);
          n += b.chao.length;
        }
        if (pronto) continue;
        (bc.array as Float32Array).set(b.casas, nc);
        nc += b.casas.length;
        (ba.array as Float32Array).set(b.copas, na);
        na += b.copas.length;
      }
      idx.needsUpdate = bc.needsUpdate = ba.needsUpdate = true;
      p.chao.geometry.setDrawRange(0, n);
      gc.instanceCount = nc / NC;
      ga.instanceCount = na / NA;
    }
  }
}

/** Caixa de 1 × 1 × 1 com telhado: normal.y 1 = telhado; 0 = frente e fundo; -0,5 = lados. */
function casinha() {
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  const face = (q: number[][], ny: number) => {
    const b = pos.length / 3;
    for (const v of q) {
      pos.push(...v);
      nor.push(0, ny, 0);
    }
    idx.push(b, b + 1, b + 2);
    if (q.length === 4) idx.push(b, b + 2, b + 3);
  };
  const h = 0.5;
  // (sentido anti-horário visto de fora)
  face([[h, 0, h], [h, 0, -h], [h, 1, -h], [h, 1, h]], 0);
  face([[-h, 0, -h], [-h, 0, h], [-h, 1, h], [-h, 1, -h]], 0);
  face([[h, 0, -h], [-h, 0, -h], [-h, 1, -h], [h, 1, -h]], -0.5);
  face([[-h, 0, h], [h, 0, h], [h, 1, h], [-h, 1, h]], -0.5);
  face([[h, 1, h], [h, 1, -h], [0, 2, -h], [0, 2, h]], 1);
  face([[-h, 1, -h], [-h, 1, h], [0, 2, h], [0, 2, -h]], 1);
  face([[h, 1, -h], [-h, 1, -h], [0, 2, -h]], 1);
  face([[-h, 1, h], [h, 1, h], [0, 2, h]], 1);
  return { pos, nor, idx };
}

/** Copa: meia bola de 6 lados. */
function copinha() {
  const pos = [0, 1, 0];
  const nor = [0, 1, 0];
  const idx: number[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    pos.push(Math.cos(a), 0.3, Math.sin(a));
    nor.push(Math.cos(a) * 0.86, 0.5, Math.sin(a) * 0.86);
    idx.push(0, 1 + ((i + 1) % 6), 1 + i);
  }
  return { pos, nor, idx };
}
