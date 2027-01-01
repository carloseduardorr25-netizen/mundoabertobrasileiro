import * as THREE from 'three';
import type { Nota } from '../../core/Audio';
import type { Montagem } from '../../world/servicos/Montagem';
import { abre, cartazAcao, cartazComedia, cartazTerror, fim } from './cartazes';
import type { Ator, Estudio, Filme, Tomada, Vista } from './Projetor';

const PI = Math.PI;
const entre = THREE.MathUtils.lerp;
const macio = (k: number, a = 0, b = 1) => THREE.MathUtils.smoothstep(k, a, b);

/** Uma casinha com a frente para `lado` (1 olha para +x, −1 para −x, 0 para +z). */
function casinha(m: Montagem, x: number, y: number, z: number, [w, h, d]: [number, number, number], cor: string, lado: -1 | 0 | 1, acesa = false): void {
  m.caixa(w, h + 2, d, x, y - 2, z, cor);
  m.caixa(w + 0.3, 0.14, d + 0.3, x, y + h, z, '#a5502f');
  const face = (u: number, v: number, a: number, b: number, c: string, sai = 0.03) => (lado ? m.caixa(sai * 2, b, a, x + lado * (w / 2), y + v, z + u, c) : m.caixa(a, b, sai * 2, x + u, y + v, z + d / 2, c));
  const larg = lado ? d : w;
  face(0, 0, larg, 0.55, '#8a7a68', 0.02);
  face(-larg * 0.24, 0, 0.95, 2.1, '#6a3f24');
  face(-larg * 0.24, 2.1, 1.1, 0.08, '#f4efe2', 0.05);
  const luz = acesa ? '#ffd27a' : '#3a5566';
  face(larg * 0.2, 1.0, 1.3, 1.05, '#f4efe2');
  face(larg * 0.2, 1.06, 1.16, 0.93, luz, 0.045);
  face(larg * 0.2, 1.06, 0.06, 0.93, '#f4efe2', 0.06);
  if (h > 4) for (const u of [-0.24, 0.2]) (face(larg * u, 3.7, 1.15, 1.1, '#f4efe2'), face(larg * u, 3.76, 1.0, 0.98, luz, 0.045));
}
const CORES_DE_CASA = ['#e0a04a', '#5aa0b8', '#d97a6a', '#8ab06a', '#e6d27a', '#b88ac0', '#f0e6d0', '#4f9a8a'];

// ------------------------------------------------------------------ ação

const DESCE = 0.15;
const alt = (z: number) => -z * DESCE;
const INCL = Math.atan(DESCE);

function fugaNaLadeira(e: Estudio): Tomada[] {
  e.cenario(0, 0, 0, (m) => {
    const [a, b] = [-95, 75];
    for (let z = a; z < b; z += 10) {
      const [y0, y1] = [alt(z), alt(z + 10)];
      m.pano([-3.6, y0, z], [-3.6, y1, z + 10], [3.6, y1, z + 10], [3.6, y0, z], (z / 10) % 2 ? '#5a5650' : '#55514c');
      m.pano([-0.07, y0 + 0.02, z + 2], [-0.07, y1 + 0.02 + (y0 - y1) * 0.4, z + 6], [0.07, y1 + 0.02 + (y0 - y1) * 0.4, z + 6], [0.07, y0 + 0.02, z + 2], '#e0c24a');
      for (const s of [-1, 1]) {
        const [x0, x1] = [3.6 * s, 5.4 * s];
        const y = 0.16;
        m.pano([x0, y0 + y, z], [x0, y1 + y, z + 10], [x1, y1 + y, z + 10], [x1, y0 + y, z], '#a8a092');
        m.pano([x0, y0, z], [x0, y1, z + 10], [x0, y1 + y, z + 10], [x0, y0 + y, z], '#c9c2b2');
      }
    }
    let n = 0;
    for (const s of [-1, 1] as const) for (let z = a; z < b; ) {
      const d = 6.2 + ((n * 7) % 5) * 0.5;
      const h = n % 3 ? 3.3 : 6.1;
      casinha(m, s * 8.9, alt(z + d) + 0.2, z + d / 2, [7, h + 0.6, d - 0.05], CORES_DE_CASA[(n * 5 + (s > 0 ? 3 : 0)) % 8], -s as -1 | 1);
      z += d;
      n++;
    }
    for (let z = -85; z < 70; z += 22) {
      const y = alt(z);
      for (const s of [-1, 1]) m.haste([s * 4.4, y, z], [s * 4.4, y + 6.4, z], 0.1, '#8f8a7e');
      // as bandeirinhas de um lado ao outro
      const cores = ['#e0452e', '#f2c12e', '#2c8fd6', '#3fb05a', '#ff8ac8'];
      for (let i = 0; i < 13; i++) {
        const P = (k: number) => [-4.4 + k * 8.8, y + 6.2 - Math.sin(k * PI) * 0.9] as const;
        const [[x0, y0], [x1, y1]] = [P(i / 13), P((i + 1) / 13)];
        m.pano([x0, y0, z], [(x0 + x1) / 2, y0 - 0.45, z], [(x0 + x1) / 2, y0 - 0.45, z], [x1, y1, z], cores[i % 5], 1);
      }
      if (z + 11 < 70) for (const s of [-1, 1]) m.haste([s * 4.4, y + 6.3, z], [s * 4.4, alt(z + 22) + 6.3, z + 22], 0.02, '#222');
    }
  });
  // a praça do fim da ladeira, longe da rua
  const PX = 320;
  e.cenario(PX, 0, 0, (m) => {
    m.pano([-40, 0, -40], [-40, 0, 40], [40, 0, 40], [40, 0, -40], '#8f8676');
    for (let i = -5; i < 6; i++) m.pano([i * 7, 0.01, -40], [i * 7, 0.01, 40], [i * 7 + 0.14, 0.01, 40], [i * 7 + 0.14, 0.01, -40], '#a79c88');
    for (let i = 0; i < 8; i++) casinha(m, -28 + i * 8, 0, -24, [7.9, i % 2 ? 6.4 : 3.9, 7], CORES_DE_CASA[(i * 3) % 8], 0);
    // coreto
    m.haste([9, 0, -9], [9, 0.7, -9], 3.2, '#d8ccb0', 8);
    for (let i = 0; i < 6; i++) m.haste([9 + Math.cos(i * 1.047) * 2.7, 0.7, -9 + Math.sin(i * 1.047) * 2.7], [9 + Math.cos(i * 1.047) * 2.7, 3.5, -9 + Math.sin(i * 1.047) * 2.7], 0.09, '#f4efe2');
    for (let i = 0; i < 4; i++) m.haste([9, 3.5 + i * 0.4, -9], [9, 3.9 + i * 0.4, -9], 3.3 - i * 0.85, i % 2 ? '#b03a2a' : '#c8503a', 8);
    for (const [x, z] of [[-11, -8], [-17, 2], [18, 1]]) (m.haste([x, 0, z], [x, 2.6, z], 0.22, '#6a4a30'), m.bola(1.9, x, 3.7, z, '#3f8a3a', 0.8, 1).bola(1.3, x + 1.1, 3.2, z + 0.5, '#4a9a42', 0.8, 1));
    // a barraca de fogos
    m.caixa(4.4, 1.0, 1.4, -3, 0, -13, '#c8281e').caixa(4.8, 0.12, 2.4, -3, 2.6, -13, '#f2c12e');
    for (const x of [-5.2, -0.8]) m.haste([x, 0, -12], [x, 2.6, -12], 0.06, '#eee');
  });
  const placa = e.quadro(4.2, 0.7, (g, w, h) => {
    g.fillStyle = '#c8281e';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffe14a';
    g.font = `900 ${h * 0.7}px Arial`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('FOGOS DO ZECA', w / 2, h * 0.54, w * 0.94);
  });
  placa.position.set(PX - 3, 2.95, -11.75);

  const tro = e.ator('Delegado Trovoada', 'senhor', { skin: '#9a6644', hair: '#2a211b', mustache: true, idosa: false, corpo: 'forte', rosto: 2, belly: false }, { shirt: '#d8c49a', stripe: '#7a5a34', shorts: '#4a3a2c', calca: true, cap: '#c9ac78', chapeu: 'balde', gola: true });
  const ze = e.ator('Zé Fumaça', 'rapaz', { skin: '#8a5a3b', hair: '#17110d', corpo: 'magro', rosto: 4, barba: 'cavanhaque' }, { shirt: '#5a2a7a', stripe: '#f2c12e', estampa: 'listras', shorts: '#22242c', calca: true });
  const fei = e.ator('Feirante das Melancias', 'senhor', { rosto: 1, belly: true }, { shirt: '#f4efe2', stripe: '#3f8a3a', estampa: 'avental', shorts: '#4a5a72', cap: '#3f8a3a' });
  const fusca = e.carro('fusca', '#e9b92a');
  const opala = e.carro('opalino', '#20242c');
  const zeDirige = e.ator('Zé Fumaça', 'rapaz', { skin: '#8a5a3b', hair: '#17110d', corpo: 'magro', rosto: 4, barba: 'cavanhaque' }, { shirt: '#5a2a7a', stripe: '#f2c12e', estampa: 'listras', shorts: '#22242c', calca: true });
  const troDirige = e.ator('Delegado Trovoada', 'senhor', { skin: '#9a6644', hair: '#2a211b', mustache: true, idosa: false, corpo: 'forte', rosto: 2, belly: false }, { shirt: '#d8c49a', stripe: '#7a5a34', shorts: '#4a3a2c', calca: true, cap: '#c9ac78', chapeu: 'balde', gola: true });
  for (const [c, q] of [[fusca, zeDirige], [opala, troDirige]] as const) (c.leva(q), (q.m.group.visible = true));
  const kombi = e.carro('kombosa', '#e8e2d0');
  kombi.g.position.set(0, alt(40), 40);
  kombi.gira(0, 0);
  kombi.g.rotation.set(0, PI / 2, INCL);

  // as melancias
  const N = 22;
  const mel = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 12, 8), new THREE.MeshLambertMaterial(), N);
  mel.frustumCulled = false;
  e.cena.add(mel);
  const fruta = Array.from({ length: N }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), chao: false }));
  const o = new THREE.Object3D();
  const [verde, vermelha] = [new THREE.Color('#2f7a34'), new THREE.Color('#e0303a')];
  const CZ = 18;
  const carrinho = e.cenario(0.6, alt(CZ), CZ, (m) => {
    m.caixa(2.3, 0.12, 1.3, 0, 0.72, 0, '#9a6a3a').caixa(2.3, 0.26, 0.06, 0, 0.84, 0.62, '#c8281e').caixa(2.3, 0.26, 0.06, 0, 0.84, -0.62, '#c8281e');
    for (const x of [-1.12, 1.12]) m.caixa(0.06, 0.26, 1.3, x, 0.84, 0, '#c8281e');
    for (const x of [-0.8, 0.8]) for (const z of [-0.6, 0.6]) m.haste([x - 0.05, 0.36, z], [x + 0.05, 0.36, z], 0.36, '#2a2a2a', 14);
    for (const x of [-1, 1]) m.haste([x, 0.8, -0.55], [x, 2.5, -0.55], 0.04, '#eee');
    m.caixa(2.5, 0.06, 1.5, 0, 2.5, -0.1, '#3f9a4a');
  });
  const pilha = () => fruta.forEach((f, i) => {
    f.p.set(0.6 - 0.85 + (i % 6) * 0.34 + (i > 11 ? 0.15 : 0), alt(CZ) + 1.02 + Math.floor(i / 12) * 0.3, CZ - 0.25 + (Math.floor(i / 6) % 2) * 0.42);
    f.v.set(0, 0, 0);
    f.chao = false;
  });
  const voam = (dt: number, solta: boolean) => {
    fruta.forEach((f, i) => {
      if (solta && !f.chao) {
        f.v.y -= 9.8 * dt;
        f.p.addScaledVector(f.v, dt);
        if (f.p.y < alt(f.p.z) + 0.1) (f.p.y = alt(f.p.z) + 0.06), (f.chao = true);
      }
      o.position.copy(f.p);
      o.rotation.set(f.chao ? 0 : f.p.z * 2 * (solta ? 1 : 0), 0, i);
      f.chao ? o.scale.set(1.35, 0.3, 1.35) : o.scale.set(1.25, 1, 1);
      if (f.chao) o.rotation.set(INCL, 0, 0);
      o.updateMatrix();
      mel.setMatrixAt(i, o.matrix);
      mel.setColorAt(i, f.chao ? vermelha : verde);
    });
    mel.instanceMatrix.needsUpdate = true;
    mel.instanceColor!.needsUpdate = true;
  };
  pilha();
  voam(0, false);

  // a rampa de tábua e a explosão
  e.cenario(-0.1, 0, 0, (m) => m.pano([-1.3, alt(31), 31], [-1.3, alt(35) + 1.35, 35], [1.3, alt(35) + 1.35, 35], [1.3, alt(31), 31], '#b07a42').caixa(2.4, 1.3, 0.3, 0, alt(35) - 0.05, 34.9, '#8a5a30'));
  const fogo = Array.from({ length: 30 }, (_, i) => {
    const q = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ color: ['#fff0b0', '#ffb03a', '#ff6a1e', '#c8321a', '#4a3430'][i % 5], transparent: true, depthWrite: false, fog: false }));
    q.visible = false;
    e.cena.add(q);
    return q;
  });
  const NP = e.celular ? 260 : 520;
  const faisca = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: 0.34, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  {
    const [p, c] = [new Float32Array(NP * 3), new Float32Array(NP * 3)];
    for (let i = 0; i < NP; i++) new THREE.Color(['#ffe14a', '#ff5a3a', '#5ae0ff', '#8aff7a', '#ff8af0'][Math.floor(i / 52) % 5]).toArray(c, i * 3);
    faisca.geometry.setAttribute('position', new THREE.BufferAttribute(p, 3));
    faisca.geometry.setAttribute('color', new THREE.BufferAttribute(c, 3));
    faisca.frustumCulled = false;
    faisca.visible = false;
    e.cena.add(faisca);
  }
  const explode = (t: number) => {
    fogo.forEach((q, i) => {
      const k = (t - (i % 4) * 0.16) / 2.2;
      q.visible = k > 0 && k < 1;
      if (!q.visible) return;
      q.position.set(PX - 3 + Math.sin(i * 2.4) * (0.8 + Math.sqrt(k) * (2 + (i % 7) * 0.5)), 1 + Math.sqrt(k) * (1 + ((i * 11) % 9) * 0.72), -13 + Math.cos(i * 2.4) * (1 + k * 2));
      q.scale.setScalar((0.5 + ((i * 3) % 5) * 0.16) * (0.5 + Math.sqrt(k) * 1.9));
      (q.material as THREE.MeshBasicMaterial).opacity = Math.min(1, (1 - k) * 2);
    });
    faisca.visible = t > 0;
    const p = faisca.geometry.attributes.position;
    for (let i = 0; i < NP; i++) {
      // cada punhado de 52 é um rojão
      const g = Math.floor(i / 52);
      const k = t - 0.15 - g * 0.26;
      const [cx, cy, cz] = [PX - 3 + Math.sin(g * 2.1) * 9, 9 + ((g * 37) % 7), -18];
      if (k < 0) { p.setXYZ(i, 0, -50, 0); continue; }
      const [u, v] = [(i % 52) * 2.4, Math.acos(1 - (2 * ((i % 52) + 0.5)) / 52)];
      const r = 5.5 * (1 - Math.exp(-k * 2.6));
      p.setXYZ(i, cx + Math.sin(v) * Math.cos(u) * r, cy + Math.cos(v) * r - k * k * 1.6, cz + Math.sin(v) * Math.sin(u) * r);
    }
    p.needsUpdate = true;
    (faisca.material as THREE.PointsMaterial).opacity = Math.max(0, 1 - t / 6);
  };
  const dia = () => e.clima('#3f7fc0', '#ffd9a0', 190, 1.9, 2.6, '#ffe2b0', [-20, 24, 18], '#c8a888');
  const corre = (c: typeof fusca, z: number, x: number, v: number, dt: number, torce = 0) => (c.poe(x, alt(z), z, torce, INCL, -torce * 0.25), c.gira(v, dt, -torce * 1.4));

  return [
    { dura: 3.6, cartela: abre(['FUGA NA LADEIRA'], '#ffe14a', '#6a1a10') },
    {
      dura: 5.6, calma: true,
      ini: () => {
        dia();
        opala.poe(PX - 2.3, 0, -3, 0.5);
        opala.gira(0, 0);
        fusca.g.visible = kombi.g.visible = false;
        tro.poe(PX, 0, 8, 'fala');
      },
      vista: (t): Vista => [[PX + 0.75 - t * 0.05, 1.05 + t * 0.03, 2.1 - t * 0.05], [PX, 1.47, 0], 30],
      falas: [[0.4, 'Delegado Trovoada: "Zé Fumaça... Tu levou a taça da cidade."'], [3.2, '"E o pior: tu saiu da padaria sem pagar o cafezinho."']],
      sons: [[0.1, () => e.som('sino')]],
    },
    {
      dura: 5.2,
      ini: () => ((fusca.g.visible = kombi.g.visible = true), tro.some(), kombi.g.position.set(0, -60, 0)),
      anda: (t, dt) => (corre(fusca, -62 + t * 17, Math.sin(t * 2) * 0.9, 17, dt, Math.cos(t * 2) * 0.1), corre(opala, -78 + t * 18, Math.sin(t * 2 - 0.8) * 0.8, 18, dt, Math.cos(t * 2 - 0.8) * 0.09)),
      vista: (t): Vista => { const z = -62 + t * 17; const k = macio(t, 3.1, 4.4); return [[3.1, alt(6) + 0.75, 6], [Math.sin(t * 2) * 0.9, alt(entre(z, z - 8, k)) + 0.7, entre(z, z - 8, k)], 34]; },
      falas: [[0.3, '(Motor roncando ladeira abaixo)'], [2.6, 'Zé Fumaça: "Ninguém pega o Zé na descida!"']],
      sons: [[0.2, () => e.som('ignite')], [2.9, () => e.som('horn')], [4.0, () => e.som('horn2')]],
    },
    {
      dura: 5.4,
      anda: (t, dt) => (corre(fusca, -70 + t * 15, Math.sin(t * 2.4) * 1.3, 15, dt, Math.cos(t * 2.4) * 0.16), corre(opala, -77.5 + t * 15 + Math.sin(t) * 1.2, Math.sin(t * 2.4 - 0.9) * 1.2, 15, dt, Math.cos(t * 2.4 - 0.9) * 0.14)),
      vista: (t): Vista => { const z = -70 + t * 15; return [[2.1 - t * 0.5, alt(z + 6.2) + 1.35 + Math.sin(t * 19) * 0.02, z + 6.2], [0, alt(z - 3) + 0.75, z - 3], 44]; },
      falas: [[0.4, 'Zé Fumaça: "O freio... Cadê o freio?!"'], [3, 'Trovoada: "Freio é para quem chega cedo!"']],
      sons: [[1.1, () => e.som('bump')], [3.6, () => e.som('bump')]],
    },
    {
      dura: 5.2, riso: 3.4,
      ini: () => {
        pilha();
        carrinho.position.set(0.6, alt(CZ), CZ);
        carrinho.rotation.set(0, 0, 0);
        fei.poe(2.2, CZ + 0.3, -90, 'fala', alt(CZ));
      },
      anda: (t, dt) => {
        const z = -18 + t * 17.5;
        corre(fusca, z, 0.5, 17.5, dt);
        corre(opala, z - 15, 0.2, 17.5, dt);
        const bate = (CZ - 2.4 + 18) / 17.5;
        if (t >= bate && t - dt < bate) {
          fruta.forEach((f, i) => f.v.set(Math.sin(i * 2.4) * (1.5 + (i % 4)), 3.6 + ((i * 7) % 5) * 0.8, ((i * 5) % 7) * 0.75 - 0.6));
          e.som('pancada');
          e.som('vidro');
        }
        voam(dt, t >= bate);
        const k = Math.max(0, t - bate);
        if (k > 0) (carrinho.position.set(0.6 - k * 3.6, alt(CZ) + Math.max(-0.6, k * 5 - k * k * 6), CZ + k * 5), carrinho.rotation.set(k * 2, k * 1.2, k * 3));
        if (t > bate - 0.55) (fei.a.vai(4.9, CZ + 1.3, 5), (fei.a.chao = alt(CZ + 1) + 0.16), fei.a.gesto || t > bate || fei.a.faz('pula'));
        if (t > bate + 0.9) (fei.a.olha = PI * 0.1), (fei.a.base = 'rende');
      },
      vista: (t): Vista => [[-3.3, alt(CZ + 7) + 1.5, CZ + 7.4], [0.9, alt(CZ) + 0.9 + macio(t, 1.6, 2.4) * 0.5, CZ], 46],
      falas: [[0.2, 'Feirante: "Olha a melancia! Docinha, freguesa!"'], [3.0, 'Feirante: "...Virou suco."']],
    },
    {
      dura: 5,
      ini: () => (fei.some(), (fusca.g.visible = false), (kombi.g.visible = true), kombi.g.position.set(0, alt(40), 40)),
      anda: (t, dt) => {
        // câmera lenta no ar
        const sobe = 1.1;
        const z = t < sobe ? 16 + (t / sobe) * 19 : 35 + (t - sobe) * 2.9;
        const k = (z - 35) / 13;
        const y = z < 31 ? alt(z) : z < 35 ? entre(alt(31), alt(35) + 1.35, (z - 31) / 4) : alt(35) + 1.35 + k * 6.4 - k * k * 8.4;
        opala.poe(0, y, z, 0, z < 31 ? INCL : z < 35 ? -0.3 : -0.3 + k * 0.75);
        opala.gira(t < sobe ? 17 : 5, dt);
      },
      vista: (t): Vista => { const k = macio(t, 1.0, 4.8); return [[3.2, alt(52) + 0.9, 52.5], [0, alt(38) + entre(1.5, 2.5, macio(t, 0.9, 2.2)) - k * 0.9, entre(36, 43, k)], 42]; },
      falas: [[1.3, 'Trovoada: "SEGURA, MINHA BICHINHAAAA!"']],
      sons: [[0.95, () => e.som('bump')], [1.2, () => e.som('horn2')]],
    },
    {
      dura: 6.4, riso: 5.2,
      ini: () => {
        fusca.g.visible = true;
        kombi.g.visible = false;
        fusca.poe(PX - 2.6, 0, -2.2, 0.5);
        fusca.gira(0, 0);
        opala.poe(PX + 3.4, 0, -3.4, -0.7);
        opala.gira(0, 0);
        ze.poe(PX - 0.9, 0.4, 62, 'rende');
        tro.poe(PX + 0.95, 1.0, -118, 'aponta');
      },
      anda: (t) => { if (t > 4) tro.a.base = 'cruza'; },
      vista: (t): Vista => (t < 3.1 ? [[PX + 2.3, 1.62, 3.4], [PX - 0.7, 1.3, 0.2], 34] : [[PX - 2.6, 1.55, 2.9], [PX + 0.6, 1.35, 0.6], 34]),
      falas: [[0.3, 'Zé Fumaça: "Tá bom, tá bom! Devolvo a taça!"'], [3.2, 'Trovoada: "E o cafezinho?"'], [4.9, 'Zé Fumaça: "...Aceita fiado?"']],
    },
    {
      dura: 6.6, riso: 5.6,
      ini: () => {
        ze.some();
        fusca.g.visible = opala.g.visible = false;
        e.clima('#1a2444', '#e0703a', 170, 1.15, 1.9, '#ffb070', [-10, 10, -30], '#a06040');
        tro.poe(PX, -6, 0, 'parado');
      },
      anda: (t) => {
        tro.a.vai(PX, 3.6, 1.35);
        if (t > 1.1) explode(t - 1.1);
      },
      vista: (t): Vista => [[PX + 0.5, 0.9, 7.6 - t * 0.12], [PX - 0.1, 1.75, 0], 40],
      falas: [[0.2, '(A barraca de fogos pegou uma faísca)'], [2.4, 'Trovoada: "Homem sério não olha para trás."'], [4.7, '"Da última vez, bati num poste."']],
      sons: [[1.1, () => (e.som('pancada'), e.som('vidro'))], [1.5, () => e.som('pancada')], [2.0, () => e.som('pancada')], [2.8, () => e.som('pancada')]],
    },
    { dura: 3, cartela: fim('Nenhuma melancia foi salva nesta gravação.', '#ffe14a') },
  ];
}

// ------------------------------------------------------------------ terror

/** Um galho que se parte em outros mais finos. */
function galhos(m: Montagem, a: [number, number, number], rumo: [number, number, number], t: number, r: number, n: number, s = 1): void {
  const d = new THREE.Vector3(...rumo).normalize();
  const b: [number, number, number] = [a[0] + d.x * t, a[1] + d.y * t, a[2] + d.z * t];
  m.haste(a, b, r, '#2b221c', n > 2 ? 7 : 5);
  if (!n) return;
  for (let i = 0; i < 3; i++) {
    const q = s * 1.7 + i * 2.1 + n;
    galhos(m, b, [d.x + Math.cos(q) * 0.85, d.y * 0.75 + 0.1 * (i - 1), d.z + Math.sin(q) * 0.85], t * 0.7, r * 0.6, n - 1, s + i + 1);
  }
}

function sombraDoCajueiro(e: Estudio): Tomada[] {
  // o terreiro: a casa, o cajueiro e a cerca
  e.cenario(0, 0, 0, (m) => {
    m.pano([-60, 0, -60], [-60, 0, 60], [60, 0, 60], [60, 0, -60], '#3a3f30');
    casinha(m, 3, 0, -4, [7, 3.3, 6], '#8a9486', 0, true);
    m.caixa(7.6, 0.16, 1.9, 3, 2.75, -0.1, '#4a3324');
    for (const x of [-0.5, 6.5]) m.haste([x, 0, 0.7], [x, 2.8, 0.7], 0.09, '#5a4030');
    galhos(m, [-4.2, 0, -1.5], [0.12, 1, 0.1], 2.4, 0.42, 4);
    for (let i = 0; i < 16; i++) (m.haste([-14 + i * 1.9, 0, 6.5], [-14 + i * 1.9 + Math.sin(i) * 0.1, 1.1, 6.5], 0.05, '#4a3a2c'), i < 15 && m.haste([-14 + i * 1.9, 0.8, 6.5], [-12.1 + i * 1.9, 0.78 + Math.sin(i) * 0.06, 6.5], 0.02, '#3a3a3a', 4));
    for (let i = 0; i < 60; i++) { const [x, z] = [Math.sin(i * 7.7) * 16, Math.cos(i * 4.9) * 9 + 2]; if (Math.abs(x - 3) > 4.4 || z > 1) m.pano([x - 0.12, 0, z], [x, 0.45, z + 0.05], [x, 0.45, z + 0.05], [x + 0.12, 0, z], '#2f3a26'); }
  });
  const lua = new THREE.Mesh(new THREE.CircleGeometry(7, 32), new THREE.MeshBasicMaterial({ color: '#dfe8cf', fog: false }));
  lua.position.set(-30, 29, -105);
  lua.lookAt(0, 3, 12);
  e.cena.add(lua);
  // os olhos no tronco
  const olhos = [-0.17, 0.17].map((x) => {
    const q = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), new THREE.MeshBasicMaterial({ color: '#ff4a1e', fog: false }));
    q.position.set(-4.02 + x, 1.6, -0.98);
    q.scale.set(1.3, 0.01, 0.5);
    q.visible = false;
    e.cena.add(q);
    return q;
  });

  // dentro de casa: o quarto e o corredor numa sala comprida
  const PX = 300;
  e.cenario(PX, 0, 0, (m) => {
    const par = '#6f7f78';
    m.pano([-2.2, 0, -9], [-2.2, 0, 4], [2.2, 0, 4], [2.2, 0, -9], '#6a4630');
    for (let i = 0; i < 13; i++) m.pano([-2.2, 0.005, -9 + i], [-2.2, 0.005, -8.96 + i], [2.2, 0.005, -8.96 + i], [2.2, 0.005, -9 + i], '#3a2418');
    m.pano([-2.2, 3, 4], [-2.2, 3, -9], [2.2, 3, -9], [2.2, 3, 4], '#4a4038');
    m.pano([-2.2, 0, -9], [2.2, 0, -9], [2.2, 3, -9], [-2.2, 3, -9], par);
    m.pano([-2.2, 0, 4], [-2.2, 0, -9], [-2.2, 3, -9], [-2.2, 3, 4], par);
    m.pano([2.2, 0, -9], [2.2, 0, 4], [2.2, 3, 4], [2.2, 3, -9], par);
    m.pano([2.2, 0, 4], [-2.2, 0, 4], [-2.2, 3, 4], [2.2, 3, 4], par);
    for (const s of [-1, 1]) m.caixa(0.04, 0.9, 13, s * 2.18, 0, -2.5, '#4f5c56');
    // porta no fundo, retratos tortos, cama e a mesinha do santo
    m.caixa(1.2, 2.25, 0.1, 0.5, 0, -8.97, '#2f1f14').caixa(1.0, 2.15, 0.08, 0.5, 0, -8.9, '#5a3a22').bola(0.05, 0.9, 1.05, -8.84, '#d8b24a', 1, 1);
    for (const [z, y] of [[-6, 1.5], [-3.6, 1.55], [-1.6, 1.45]]) (m.caixa(0.05, 0.62, 0.48, 2.16, y, z, '#3a2616'), m.caixa(0.06, 0.5, 0.36, 2.15, y + 0.06, z, '#b8a684'), m.bola(0.09, 2.13, y + 0.36, z, '#5a4634', 1.3, 1));
    m.caixa(1.3, 0.35, 2.1, -1.4, 0.1, 2.3, '#5a3a22').caixa(1.24, 0.2, 2.0, -1.4, 0.45, 2.3, '#c9c4b4').caixa(1.28, 0.06, 1.3, -1.4, 0.64, 1.95, '#7a3a44').caixa(1.3, 0.9, 0.08, -1.4, 0.1, 3.36, '#5a3a22');
    m.caixa(0.5, 0.7, 0.4, -1.9, 0, -4.4, '#4a2f1c').haste([-1.9, 0.7, -4.4], [-1.9, 1.05, -4.4], 0.06, '#e8dcc0', 8);
  });
  // a sombra que anda na parede
  const sombra = e.quadro(4.6, 3, (g, w, h) => {
    g.strokeStyle = g.fillStyle = 'rgba(4,6,6,.93)';
    g.lineCap = 'round';
    const galho = (x: number, y: number, a: number, t: number, r: number) => {
      const [x2, y2] = [x + Math.cos(a) * t, y + Math.sin(a) * t];
      g.lineWidth = r;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x2, y2);
      g.stroke();
      if (r > 3) for (const d of [-0.5, 0.35]) galho(x2, y2, a + d, t * 0.72, r * 0.58);
    };
    const c = w * 0.5;
    g.beginPath();
    g.moveTo(c - w * 0.07, h);
    g.quadraticCurveTo(c - w * 0.02, h * 0.6, c - w * 0.1, h * 0.36);
    g.lineTo(c + w * 0.1, h * 0.36);
    g.quadraticCurveTo(c + w * 0.02, h * 0.6, c + w * 0.08, h);
    g.fill();
    g.beginPath();
    g.ellipse(c, h * 0.26, w * 0.06, h * 0.13, 0, 0, 7);
    g.fill();
    for (const s of [-1, 1]) {
      galho(c + s * w * 0.07, h * 0.38, s > 0 ? 0.25 : PI - 0.25, w * 0.17, 20);
      galho(c + s * w * 0.03, h * 0.2, s > 0 ? -1.0 : PI + 1.0, w * 0.07, 9);
    }
  }, { furado: true, acesa: true });
  sombra.visible = false;

  const neide = e.ator('Neide', 'moça', { skin: '#a06a44', hair: '#17110d', solto: true, cabelo: 'ondulado', corpo: 'normal', rosto: 3, idosa: false, belly: false }, { shirt: '#dfe6e4', stripe: '#8fb0b8', estampa: 'lisa', shorts: '#dfe6e4', saia: true, sandal: '#8a5a44' });
  // a vela na mão
  const vela = new THREE.Group();
  const pau = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.13, 8), new THREE.MeshBasicMaterial({ color: '#d8c6a0', fog: false }));
  const chama = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffd27a', fog: false }));
  chama.position.y = 0.09;
  chama.scale.y = 1.9;
  const luz = new THREE.PointLight('#ffb060', 0, 9, 1.5);
  luz.position.y = 0.2;
  vela.add(pau, chama, luz);
  e.cena.add(vela);
  const daMao = new THREE.Vector3();
  const segura = (t: number, medo = 0) => {
    const { m } = neide;
    m.armR.rotation.set(-1.15, 0, -0.12);
    m.elbowR.rotation.x = -0.55;
    if (medo) (m.armL.rotation.set(-0.72, 0, -0.28), (m.elbowL.rotation.x = -2.05), (m.spine.rotation.z += Math.sin(t * 34) * 0.012 * medo));
    m.group.updateMatrixWorld(true);
    daMao.set(0, -0.3, 0.09).applyMatrix4(m.elbowR.matrixWorld);
    vela.position.copy(daMao);
    luz.intensity = 7 + Math.sin(t * 13) * 0.8 + Math.sin(t * 29) * 0.6;
  };
  // (o gesto da vela entra depois da pose do quadro)
  const comVela = (q: Ator, medo: () => number) => {
    const passo = q.passo.bind(q);
    let t = 0;
    q.passo = (dt) => (passo(dt), (t += dt), q.m.group.visible ? segura(t, medo()) : (luz.intensity = 0), (vela.visible = q.m.group.visible));
  };
  let medo = 0;
  comVela(neide, () => medo);
  const gato = e.bicho('gato', 2);
  gato.malha.visible = false;
  const noite = () => e.clima('#0a1222', '#2a3f4a', 80, 0.55, 0.9, '#a8c4e0', [-16, 22, -12], '#1a2220');
  const dentro = () => e.clima('#12181c', '#12181c', 40, 0.3, 0.16, '#8fb0d0', [4, 8, 10], '#1a1410');
  const raio = (t: number, em: number) => { const k = t - em; e.sol.intensity = 0.9 + (k > 0 && k < 0.5 ? (Math.sin(k * 50) > 0 ? 7 : 2) * (1 - k * 2) : 0); };
  let mexe = 0;

  return [
    { dura: 3.6, cartela: abre(['A SOMBRA', 'DO CAJUEIRO'], '#cfe8c0', '#14282a', '900 {}px Georgia, serif') },
    {
      dura: 6.2, calma: true,
      ini: () => (noite(), neide.some(), (gato.malha.visible = false), (sombra.visible = false)),
      anda: (t) => raio(t, 3.4),
      vista: (t): Vista => [[-9 + t * 0.35, 1.7 + t * 0.05, 13 - t * 0.35], [-0.6, 2.5, -2], 46],
      falas: [[0.5, 'Toda noite, à meia-noite, o cajueiro arranha a janela.'], [3.9, 'Toda noite... menos hoje. Hoje ele bateu na porta.']],
      sons: [[1.2, () => e.voz('grasna')], [3.4, () => e.som('pancada')], [5.2, () => (e.som('bump'))], [5.6, () => e.som('bump')]],
    },
    {
      dura: 5,
      ini: () => (dentro(), (medo = 0.5), neide.poe(PX + 0.2, 1.3, 172)),
      vista: (t): Vista => [[PX + 0.75 - t * 0.03, 1.55, -0.55 + t * 0.06], [PX + 0.14, 1.52, 1.3], 33],
      falas: [[0.5, 'Neide: "Quem tá aí?"'], [2.9, '(Toc... toc... toc...)']],
      sons: [[2.9, () => e.som('bump')], [3.5, () => e.som('bump')], [4.1, () => e.som('bump')]],
    },
    {
      dura: 6.6,
      ini: () => ((mexe = 0), neide.poe(PX + 0.35, 1.5, 180), sombra.rotation.set(0, PI / 2, 0), (sombra.visible = true)),
      anda: (t, dt) => {
        neide.a.vai(PX + 0.35, -7, 0.75, 0.1);
        mexe += dt;
        // passa na parede da esquerda, atrás dela
        sombra.position.set(PX - 2.16, 1.5, entre(5.5, -3.6, macio(t, 1.6, 6.4)));
        sombra.scale.set(1, 1 + Math.sin(mexe * 2.2) * 0.03, 1);
        sombra.material.opacity = macio(t, 1.6, 2.6) * 0.85;
      },
      vista: (t): Vista => [[PX + 1.5, 1.75, 3.85 - t * 0.5], [PX - 0.35, 1.3, -3.4 - t * 0.4], 50],
      falas: [[0.4, 'Neide: "É só o vento. É só o vento..."'], [3.4, '(Não era o vento.)']],
      sons: [[2.2, () => e.notas([[1480, 0, 1.6, 0.05, 'triangle'], [1568, 0.3, 1.6, 0.05, 'triangle']])]],
    },
    {
      dura: 5, susto: 3.1,
      ini: () => {
        medo = 1;
        neide.poe(PX + 0.35, -7.2, 0);
        sombra.rotation.set(0, 0, 0);
        sombra.position.set(PX - 0.2, 1.5, -8.86);
      },
      anda: (t) => {
        const k = t < 3.1 ? macio(t, 0.4, 3) * 0.35 : 1;
        sombra.scale.set(0.5 + k * 1.1, 0.5 + k * 0.62, 1);
        sombra.position.y = 1.5 * (0.5 + k * 0.62);
        sombra.material.opacity = 0.25 + k * 0.72;
        if (t > 3.1) (neide.a.base = 'rende'), (neide.a.chao = Math.max(0, 0.18 - (t - 3.1) * 0.6)), (neide.a.olha = 0);
      },
      vista: (t): Vista => { const b = t > 3.1 && t < 3.8 ? Math.sin(t * 60) * 0.03 : 0; return [[PX + 0.55 + b, 1.5 + b, t > 3.1 ? -5.15 : -5.45], [PX + 0.2, 1.55, -8], 44]; },
      falas: [[0.3, 'Neide: "Tem... tem alguém atrás de mim?"'], [3.1, 'Neide: "AAAAAAAAAH!"']],
      sons: [[3.1, () => (e.som('pancada'), e.som('vidro'), e.notas([[466, 0, 1.4, 0.3, 'sawtooth'], [494, 0, 1.4, 0.3, 'sawtooth'], [698, 0, 1.4, 0.22, 'sawtooth'], [740, 0.02, 1.4, 0.2, 'sawtooth']])) ]],
    },
    {
      dura: 6.2, riso: 1.6, calma: true,
      ini: () => {
        noite();
        e.ceu.intensity = 1.0;
        e.sol.intensity = 1.5;
        medo = 0;
        sombra.visible = false;
        gato.malha.visible = true;
        neide.poe(1.0, 2.1, -58);
      },
      anda: (t) => gato.poe(-0.5, 0, 2.95, t > 4.4 ? 0.4 : 1.9, t > 0.5 && t < 2 ? 'voz' : 'senta', t > 0.5 && t < 2 ? (t - 0.5) / 1.5 : t * 0.3),
      vista: (t): Vista => [[-1.5 - t * 0.04, 0.95, 5.4], [0.3, 0.85, 2.4], 42],
      falas: [[0.5, 'Gato: "Miau."'], [1.9, 'Neide: "Mingau?! Foi tu esse tempo todo?"'], [4.3, 'Neide: "Quase tu me mata de susto, bichano!"']],
      sons: [[0.5, () => e.voz('mia')]],
    },
    {
      dura: 7.4, susto: 5.6,
      ini: () => (neide.poe(1.1, 1.9, 150), (gato.malha.visible = true), noite()),
      anda: (t) => {
        if (t > 0.5) neide.a.vai(1.3, -0.4, 0.9);
        if (t > 3.2) (neide.some(), (gato.malha.visible = false), (luz.intensity = 0), (vela.visible = false));
        else gato.poe(0.2 + t * 0.25, 0, 2.6 - t * 0.9, 2.7, 'anda', t * 1.3);
        const k = macio(t, 5.5, 5.8);
        for (const q of olhos) (q.visible = k > 0), (q.scale.y = Math.max(0.01, k * 0.85));
      },
      vista: (t): Vista => { const k = macio(t, 2.6, 5.2); return [[entre(-2.4, -3.3, k), entre(1.2, 1.7, k), entre(5.6, 3.0, k)], [entre(0.6, -4.02, k), entre(1.2, 1.62, k), entre(1.0, -1, k)], entre(46, 30, k)]; },
      falas: [[0.4, 'Neide: "Vem, Mingau. Vamos dormir."'], [3.0, 'Só tem um detalhe...'], [5.6, 'O Mingau tinha sumido fazia um ano.']],
      sons: [[3.0, () => e.som('door')], [5.6, () => e.notas([[116, 0, 2.2, 0.35, 'sawtooth'], [123, 0, 2.2, 0.35, 'sawtooth'], [932, 0, 1.6, 0.12, 'triangle']])]],
    },
    { dura: 3, cartela: fim('Regue as plantas. Elas lembram.', '#ff8a5a') },
  ];
}

// ------------------------------------------------------------------ comédia

/** Véu de noiva: meia-volta de tule caindo da cabeça. */
function veu(k = 1): THREE.Mesh {
  const q = new THREE.Mesh(new THREE.CylinderGeometry(0.15 * k, 0.34 * k, 0.95 * k, 14, 3, true, PI * 0.38, PI * 1.24), new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.72, side: THREE.DoubleSide }));
  q.position.set(0, -0.28 * k, 0);
  return q;
}
/** Saia comprida (vestido de noiva ou batina), do quadril ao chão. */
function saiao(cor: string, aberto: number): THREE.Mesh {
  const g = new THREE.CylinderGeometry(0.19, aberto, 0.92, 18, 4, true);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = (0.46 - p.getY(i)) / 0.92; const a = Math.atan2(p.getX(i), p.getZ(i)); const r = 1 + Math.sin(a * 9) * 0.05 * k; p.setX(i, p.getX(i) * r); p.setZ(i, p.getZ(i) * r); }
  g.computeVertexNormals();
  const q = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: cor, side: THREE.DoubleSide }));
  q.position.y = 0.48;
  return q;
}

/** Uma igreja por dentro: bancos, altar e vitral da cor que for. */
function igreja(m: Montagem, parede: string, faixa: string): void {
  m.pano([-6, 0, -7], [-6, 0, 12], [6, 0, 12], [6, 0, -7], '#c9b79a');
  for (let i = -5; i <= 5; i++) m.pano([i * 1.1, 0.005, -7], [i * 1.1, 0.005, 12], [i * 1.1 + 0.03, 0.005, 12], [i * 1.1 + 0.03, 0.005, -7], '#a8967a');
  m.pano([-0.9, 0.012, -4], [-0.9, 0.012, 12], [0.9, 0.012, 12], [0.9, 0.012, -4], faixa);
  m.pano([-6, 0, -7], [6, 0, -7], [6, 6, -7], [-6, 6, -7], parede);
  m.pano([-6, 0, 12], [-6, 0, -7], [-6, 6, -7], [-6, 6, 12], parede);
  m.pano([6, 0, -7], [6, 0, 12], [6, 6, 12], [6, 6, -7], parede);
  m.pano([6, 0, 12], [-6, 0, 12], [-6, 6, 12], [6, 6, 12], parede);
  m.pano([-6, 6, 12], [-6, 6, -7], [6, 6, -7], [6, 6, 12], '#8a5a34');
  for (let i = 0; i < 5; i++) m.caixa(12, 0.24, 0.2, 0, 5.7, -5 + i * 4, '#5a3a22');
  m.caixa(7, 0.25, 3.2, 0, 0, -5.3, '#d8c8a8').caixa(2.4, 0.95, 0.8, 0, 0.25, -5.6, '#f4efe2').caixa(2.6, 0.06, 0.95, 0, 1.2, -5.6, faixa);
  m.caixa(0.16, 2.2, 0.12, 0, 2.7, -6.9, '#6a4424').caixa(1.3, 0.16, 0.12, 0, 4.1, -6.9, '#6a4424');
  for (const s of [-1, 1]) {
    m.haste([s * 1.0, 1.26, -5.6], [s * 1.0, 1.7, -5.6], 0.03, '#f4efe2').bola(0.05, s, 1.76, -5.6, '#ffd27a', 1.6, 1);
    for (let i = 0; i < 4; i++) (m.caixa(3.5, 0.06, 0.45, s * 3.2, 0.45, 0.4 + i * 1.5, '#8a5a34'), m.caixa(3.5, 0.55, 0.07, s * 3.2, 0.45, 0.64 + i * 1.5, '#7a4c2a'), m.caixa(0.08, 0.95, 0.5, s * 1.45, 0, 0.45 + i * 1.5, '#6a4024'));
    for (const z of [-2.2, 2, 6]) m.caixa(0.1, 2.4, 1.1, s * 5.97, 1.8, z, '#f4efe2');
    for (let i = 0; i < 4; i++) m.bola(0.14, s * 1.45, 1.05, 0.4 + i * 1.5, i % 2 ? '#ffffff' : '#f28ab0', 1, 1);
  }
}

function noivoErrouDeIgreja(e: Estudio): Tomada[] {
  // a praça das duas igrejas, uma de cada lado
  e.cenario(0, 0, 0, (m) => {
    m.pano([-60, 0, -30], [-60, 0, 30], [60, 0, 30], [60, 0, -30], '#b9a88a');
    m.pano([-60, 0.01, 0.5], [-60, 0.01, 6], [60, 0.01, 6], [60, 0.01, 0.5], '#6a655e');
    for (let i = 0; i < 26; i++) m.caixa(1.2, 0.02, 0.12, -50 + i * 4, 0.01, 3.2, '#e8e0c8');
    for (let i = 0; i < 14; i++) if (Math.abs(-48 + i * 7.4 - 6) > 7 && Math.abs(-48 + i * 7.4 + 26) > 6) casinha(m, -48 + i * 7.4, 0, -9, [7.2, i % 3 ? 3.5 : 6.2, 6], CORES_DE_CASA[(i * 3 + 1) % 8], 0);
    for (const [x, cor, det] of [[6, '#f4efe2', '#2c63b8'], [-26, '#f2dcae', '#c8452e']] as const) {
      m.caixa(8, 5.4, 9, x, 0, -10.5, cor);
      m.pano([x - 4.3, 5.4, -5.95], [x + 4.3, 5.4, -5.95], [x, 8.4, -5.95], [x, 8.4, -5.95], cor, 1);
      m.pano([x - 4.3, 5.4, -5.9], [x - 4.3, 5.4, -15], [x, 8.4, -15], [x, 8.4, -5.9], '#a5502f').pano([x, 8.4, -5.9], [x, 8.4, -15], [x + 4.3, 5.4, -15], [x + 4.3, 5.4, -5.9], '#b85c36');
      m.caixa(2, 3.4, 2, x, 7.4, -7.2, cor).caixa(2.3, 0.2, 2.3, x, 10.8, -7.2, det);
      for (let i = 0; i < 4; i++) m.caixa(1.9 - i * 0.48, 0.4, 1.9 - i * 0.48, x, 11 + i * 0.4, -7.2, det);
      m.caixa(0.08, 1.0, 0.08, x, 12.6, -7.2, '#5a3a22').caixa(0.55, 0.08, 0.08, x, 13.2, -7.2, '#5a3a22');
      m.haste([x, 8.2, -6.15], [x, 8.2, -6.1], 0.55, '#c9962a', 16);
      m.caixa(2.2, 3.2, 0.1, x, 0.2, -5.95, '#5a3420').caixa(2.5, 0.16, 0.2, x, 3.4, -5.95, det);
      for (const s of [-1, 1]) m.caixa(0.9, 1.9, 0.08, x + s * 2.6, 1.9, -5.97, det);
      for (let i = 0; i < 3; i++) m.caixa(4.4 - i * 0.5, 0.1 + i * 0.1, 0.5, x, 0, -4.3 - i * 0.5, '#d8ccb0');
    }
    for (const x of [-14, -5, 16, 26]) (m.haste([x, 0, -1.4], [x, 2.3, -1.4], 0.14, '#6a4a30'), m.bola(1.35, x, 3.2, -1.4, '#4a9a42', 0.85, 1).bola(0.9, x + 0.8, 2.8, -1.1, '#5aaa4a', 0.85, 1));
  });
  const [A, B] = [300, 600];
  e.cenario(A, 0, 0, (m) => igreja(m, '#efe2c4', '#2c63b8'));
  e.cenario(B, 0, 0, (m) => igreja(m, '#f6ead0', '#b8283a'));
  const vitral = (x: number, cores: string[]) => {
    const q = e.quadro(2.6, 2.6, (g, w, h) => {
      for (let i = 0; i < 16; i++) for (let k = 0; k < 4; k++) {
        g.fillStyle = cores[(i + k * 2) % cores.length];
        g.beginPath();
        g.moveTo(w / 2, h / 2);
        g.arc(w / 2, h / 2, (w / 2) * (1 - k * 0.24), (i / 16) * PI * 2, ((i + 1) / 16) * PI * 2);
        g.fill();
      }
      g.strokeStyle = '#3a2a1a';
      g.lineWidth = 4;
      for (let i = 0; i < 16; i++) (g.beginPath(), g.moveTo(w / 2, h / 2), g.lineTo(w / 2 + Math.cos((i / 16) * PI * 2) * w * 0.5, h / 2 + Math.sin((i / 16) * PI * 2) * h * 0.5), g.stroke());
    }, { furado: true, acesa: true });
    q.position.set(x - 3.4, 4.2, -6.95);
    const r = q.clone();
    r.position.x = x + 3.4;
    e.cena.add(r);
  };
  vitral(A, ['#2c8fd6', '#ffe14a', '#e8f4ff', '#1f5fa0']);
  vitral(B, ['#e0452e', '#ffb03a', '#fff0d0', '#8a1f3a']);

  const noivo = e.ator('Arlindo', 'rapaz', { skin: '#b07a52', hair: '#17110d', corpo: 'magro', rosto: 1 }, { shirt: '#23252e', stripe: '#ffffff', estampa: 'botoes', gola: true, shorts: '#23252e', calca: true });
  const filo = e.ator('Dona Filó', 'senhora', { skin: '#c08a5e', hair: '#dcdcd8', rosto: 2, idosa: true }, { shirt: '#ffffff', stripe: '#ffffff', estampa: 'lisa', shorts: '#ffffff', saia: true });
  const bento = e.ator('Seu Bento', 'senhor', { skin: '#9a6644', hair: '#d6d6d2', idosa: true, mustache: true, rosto: 3 }, { shirt: '#8a7a5a', stripe: '#ffffff', estampa: 'botoes', gola: true, shorts: '#5a4a3a', calca: true });
  const padre = e.ator('Padre Onofre', 'senhor', { skin: '#d9a37a', hair: '#9a9690', idosa: true, belly: true, rosto: 0 }, { shirt: '#1b1c20', stripe: '#ffffff', estampa: 'lisa', shorts: '#1b1c20', calca: true });
  const noiva = e.ator('Marinalva', 'moça', { skin: '#8a5a3b', hair: '#17110d', solto: true, cabelo: 'cacheado', rosto: 4, idosa: false, corpo: 'normal' }, { shirt: '#ffffff', stripe: '#ffffff', estampa: 'lisa', shorts: '#ffffff', saia: true });
  filo.m.head.add(veu());
  noiva.m.head.add(veu());
  filo.m.group.add(saiao('#fdfbf4', 0.5));
  noiva.m.group.add(saiao('#fdfbf4', 0.58));
  padre.m.group.add(saiao('#1b1c20', 0.34));
  const povo = Array.from({ length: e.celular ? 4 : 6 }, (_, i) => e.ator(`Convidado ${i * 7}`, ['senhora', 'rapaz', 'moça', 'senhor'][i % 4], {}, { estampa: i % 2 ? 'flores' : 'botoes' }));
  const cabra = e.bicho('cabra', 1);
  const veuDaCabra = veu(0.55);
  cabra.malha.visible = veuDaCabra.visible = false;
  e.cena.add(veuDaCabra);
  // o buquê
  const buque = e.cenario(0, 0, 0, (m) => {
    m.haste([0, -0.2, 0], [0, 0, 0], 0.03, '#3f8a3a');
    for (let i = 0; i < 9; i++) m.bola(0.055, Math.sin(i * 2.4) * 0.09 * Math.sqrt(i / 8), 0.05 + Math.cos(i) * 0.02, Math.cos(i * 2.4) * 0.09 * Math.sqrt(i / 8), ['#ff5a8a', '#ffffff', '#ffcf3a'][i % 3], 1, 1);
  });
  const casca = e.cenario(7.5, 0.02, 2.6, (m) => { for (let i = 0; i < 4; i++) { const a = i * 1.57; m.pano([0, 0.07, 0], [Math.sin(a - 0.3) * 0.16, 0, Math.cos(a - 0.3) * 0.16], [Math.sin(a) * 0.3, 0.01, Math.cos(a) * 0.3], [Math.sin(a + 0.3) * 0.16, 0, Math.cos(a + 0.3) * 0.16], '#ffd92e'); } });
  // o bolo de três andares
  const bolo = new THREE.Group();
  const andar = (r: number, h: number, y: number, cor: string) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 22), new THREE.MeshLambertMaterial({ color: cor })); q.position.y = y + h / 2; bolo.add(q); return q; };
  const andares = [andar(0.42, 0.26, 0, '#fff4f4'), andar(0.3, 0.24, 0.26, '#ffd9e4'), andar(0.18, 0.22, 0.5, '#fff4f4')];
  e.cena.add(bolo);
  e.cenario(A + 2.5, 0.25, -3.9, (m) => m.haste([0, 0, 0], [0, 0.72, 0], 0.07, '#8a5a34').haste([0, 0.72, 0], [0, 0.76, 0], 0.62, '#ffffff', 20));
  const arrumaBolo = () => (bolo.position.set(A + 2.5, 1.01, -3.9), bolo.rotation.set(0, 0, 0), andares.forEach((q, i) => (q.position.set(0, [0.13, 0.38, 0.61][i], 0), q.rotation.set(0, 0, 0))));
  arrumaBolo();
  // a cara cheia de bolo
  const creme = new THREE.Group();
  for (let i = 0; i < 9; i++) { const q = new THREE.Mesh(new THREE.SphereGeometry(0.04 + (i % 3) * 0.012, 8, 6), new THREE.MeshLambertMaterial({ color: i % 4 === 1 ? '#ffc4d6' : '#fffaf2' })); q.position.set(Math.sin(i * 2.4) * 0.075, 0.08 + ((i * 5) % 9) * 0.025, 0.045 + Math.cos(i * 1.9) * 0.045); creme.add(q); }
  creme.visible = false;
  noivo.m.head.add(creme);
  const mao = new THREE.Vector3();
  const naMao = () => { noivo.m.group.updateMatrixWorld(true); mao.set(0, -0.3, 0.04).applyMatrix4(noivo.m.elbowR.matrixWorld); buque.position.copy(mao); buque.rotation.set(0.5, 0, 0); };
  const dia = () => e.clima('#2f8fd8', '#cfeaf4', 170, 2.1, 2.4, '#fff2d8', [14, 26, 22], '#c8b090');
  const naIgreja = () => e.clima('#ffe8c8', '#f4e0c0', 90, 2.0, 1.4, '#fff0d4', [6, 14, 16], '#a88a68');
  const senta = (x: number) => povo.forEach((q, i) => q.poe(x + (i % 2 ? 1 : -1) * (2.3 + (i % 3) * 0.8), 0.45 + Math.floor(i / 2) * 1.5, 180, 'banco', 0.5));
  const some = () => { for (const q of [noivo, filo, bento, padre, noiva, ...povo]) q.some(); cabra.malha.visible = veuDaCabra.visible = false; buque.visible = true; };
  const doLado = (x: number, t: number, v: number) => x - t * v;

  return [
    { dura: 3.6, cartela: abre(['O NOIVO ERROU', 'DE IGREJA'], '#fff34a', '#2f7ab0') },
    {
      dura: 5, riso: 4.2,
      ini: () => (some(), dia(), (casca.visible = true), noivo.poe(22, 2.6, -90)),
      anda: (t) => {
        if (t < 3.35) noivo.a.vai(4, 2.6, 4.4), naMao();
        else {
          noivo.a.qu = 0;
          if (t < 3.45) noivo.a.faz('cai');
          const k = t - 3.35;
          buque.position.set(7.2 - k * 3.2, 1.3 + k * 5 - k * k * 4.2, 2.6);
          buque.rotation.z = k * 9;
          casca.position.x = 7.5 + k * 1.4;
        }
      },
      vista: (t): Vista => [[7.6 - t * 0.12, 1.15, 9.2], [t < 3.3 ? entre(13, 8, t / 3.3) : entre(8, 6.6, macio(t, 3.3, 4)), 1.15, 2], 40],
      falas: [[0.3, 'Arlindo: "Tô atrasado! Tô atrasado! Tô atrasado!"'], [3.4, 'Arlindo: "TÔ VOANDOOO!"']],
      sons: [[0.2, () => e.som('sino')], [3.5, () => e.notas([[900, 0, 0.1, 0.16, 'triangle'], [700, 0.1, 0.1, 0.16, 'triangle'], [500, 0.2, 0.12, 0.16, 'triangle'], [300, 0.32, 0.25, 0.18, 'triangle']])], [3.95, () => e.som('pancada')]],
    },
    {
      dura: 5.8, riso: 3.6,
      ini: () => (noivo.poe(6, 2.9, -90), (casca.visible = false), (cabra.malha.visible = true)),
      anda: (t) => {
        const x = doLado(2, t, 3.9);
        cabra.poe(x, 0, 2.6, -PI / 2, 'corre', t * 2.4);
        buque.position.set(x - 0.72, 0.72, 2.6);
        buque.rotation.set(0, 0, 1.5);
        noivo.a.vai(x + 2.6 + Math.sin(t * 1.4) * 0.5, 2.9, 4.6);
      },
      vista: (t): Vista => { const x = doLado(2, t, 3.9); return [[x + 0.6, 1.0, 9.4], [x + 1.1, 0.95, 2.4], 38]; },
      falas: [[0.3, 'Arlindo: "Volta aqui! Isso é buquê, não é almoço!"'], [3.3, 'Cabra: "Méééé."']],
      sons: [[0.6, () => e.voz('berra')], [3.3, () => e.voz('berra')]],
    },
    {
      dura: 5.2, riso: 4.3,
      ini: () => {
        some();
        naIgreja();
        senta(A);
        padre.poe(A, -4.5, 0, 'le', 0.25);
        filo.poe(A - 0.5, -3.2, 180);
        bento.poe(A + 0.45, -3.2, 180);
        buque.visible = false;
        noivo.poe(A, 11.4, 180);
      },
      anda: (t) => { noivo.a.vai(A, 1.2, t < 2.6 ? 4.4 : 2); if (t > 3.1) (noivo.a.qw = 0), noivo.a.gesto || (t < 3.3 && noivo.a.faz('festeja')); },
      vista: (t): Vista => [[A + 0.45, 2.6, -6.5], [A - 0.1, 1.05, entre(4, 0, macio(t, 0.5, 3))], 44],
      falas: [[0.3, 'Padre Onofre: "Se alguém tem algo contra, fale agora..."'], [2.7, 'Arlindo: "EU ACEITOOO!"']],
      sons: [[1.0, () => e.som('door')]],
    },
    {
      dura: 6.4, riso: 2.8,
      ini: () => (noivo.poe(A, 0.4, 180, 'parado'), filo.poe(A - 0.5, -3.0, 0), bento.poe(A + 0.5, -3.0, 0, 'cruza')),
      anda: (t) => { if (t > 2.4) noivo.a.base = 'rende'; filo.a.base = t < 2.4 ? 'fala' : 'parado'; padre.a.base = t > 4 ? 'aponta' : 'le'; },
      vista: (t): Vista => (t < 2.5 || t > 4.1 ? [[A + 0.25, 1.5, 0.2], [A - 0.05, 1.45, -3.2], 36] : [[A + 0.5, 1.5, -2.5], [A, 1.45, 0.4], 30]),
      falas: [[0.3, 'Dona Filó: "Aceita o quê, meu filho? Eu já tenho noivo."'], [2.5, 'Arlindo: "...Aqui não é a igreja de São Gonçalo?"'], [4.2, 'Padre: "São Gonçalo é do outro lado da praça!"']],
    },
    {
      dura: 4.8, riso: 2.0,
      ini: () => (arrumaBolo(), noivo.poe(A + 0.6, -2.2, -60)),
      anda: (t, dt) => {
        if (t < 1.25) (noivo.a.olha = -PI / 3), (noivo.a.u += dt * 1.25), (noivo.a.w -= dt * 1.25);
        else if (t < 1.4) noivo.a.faz('leva');
        const k = Math.max(0, t - 1.3);
        if (k > 0 && k < 0.75) (bolo.rotation.z = k * 1.5), (bolo.position.x = A + 2.5 - k * 0.5), andares.forEach((q, i) => (q.position.y += dt * (1.6 - k * 5) * (i + 1) * 0.5));
        if (k > 0.6) creme.visible = true;
        if (k > 0.75) (bolo.position.y = Math.max(0.25, 1.01 - (k - 0.75) * 3)), (bolo.rotation.z = 1.1);
        if (t > 2.4) (noivo.a.base = 'cabisbaixo'), (noivo.a.olha = 0.35);
      },
      vista: (t): Vista => [[A + 0.9 + t * 0.06, 1.55, 0.9], [A + 1.9, 1.35, -3.4], 42],
      falas: [[0.2, 'Arlindo: "Mil desculpas, já tô de saída, com licen..."'], [2.6, 'Dona Filó: "...Era de coco."']],
      sons: [[1.3, () => e.som('bump')], [1.95, () => e.som('pancada')]],
    },
    {
      dura: 7.6, riso: 4.2, calma: true,
      ini: () => {
        some();
        naIgreja();
        senta(B);
        padre.some();
        creme.visible = true;
        noiva.poe(B - 0.75, -2.6, 78, 'cruza');
        noivo.poe(B + 0.75, -2.6, -78, 'maos');
        cabra.malha.visible = veuDaCabra.visible = true;
        buque.visible = true;
      },
      anda: (t) => {
        cabra.poe(B + 1.9, 0, -2.0, -PI / 2 - 0.35, t > 4 && t < 5.6 ? 'voz' : 'parado', t > 4 && t < 5.6 ? (t - 4) / 1.6 : t * 0.35);
        veuDaCabra.position.set(B + 1.28, 0.98, -1.8);
        veuDaCabra.rotation.set(0.9, PI / 2, 0);
        buque.position.set(B + 1.13, 0.62, -1.75);
        if (t > 5.6) (noiva.a.base = 'maos'), noiva.a.vai(B - 0.28, -2.6, 0.6), noivo.a.vai(B + 0.28, -2.6, 0.5), (noiva.a.olha = 1.4), (noivo.a.olha = -1.4);
      },
      vista: (t): Vista => [[B + 0.5 - t * 0.03, 1.35, 2.6 - t * 0.08], [B + 0.45, 1.1, -2.6], 42],
      falas: [[0.3, 'Marinalva: "Uma hora de atraso. E esse bolo na tua cara?"'], [2.9, 'Arlindo: "É uma longa história. Trouxe a madrinha!"'], [4.2, 'Cabra: "Méééé."'], [5.6, 'Marinalva: "...Tá bom. Eu aceito. Os dois."']],
      sons: [[4.2, () => e.voz('berra')], [6.2, () => e.som('sino')]],
    },
    { dura: 3, cartela: fim('A cabra passa bem e manda lembranças.', '#fff34a') },
  ];
}

// ------------------------------------------------------------------ as trilhas

const N = (n: number) => 440 * 2 ** (n / 12);
export const FILMES: Filme[] = [
  {
    id: 'acao', nome: 'Fuga na Ladeira', genero: 'Ação', frase: 'Delegado Trovoada não freia. Um fusquinha, uma taça roubada e muita melancia.', cor: '#d9562a',
    cartaz: cartazAcao, monta: fugaNaLadeira, compasso: 1.6,
    trilha: (i) => {
      const a = [-33, -33, -30, -35][i % 4];
      const l: Nota[] = [];
      for (let k = 0; k < 8; k++) l.push([N(a + (k % 4 === 3 ? 12 : 0)), k * 0.2, 0.17, 0.3, 'sawtooth'], [k % 2 ? 190 : 62, k * 0.2, 0.08, 0.4, k % 2 ? 'square' : 'sine']);
      for (const [n, q] of [[[12, 15, 19], 0], [[12, 15, 19], 0.6], [[10, 15, 17], 1.2]] as [number[], number][]) if (i % 2) for (const b of n) l.push([N(a + b + 12), q, 0.16, 0.09, 'square']);
      return l;
    },
  },
  {
    id: 'terror', nome: 'A Sombra do Cajueiro', genero: 'Terror', frase: 'Toda noite ele arranha a janela. Hoje ele bateu na porta.', cor: '#3f6a5a',
    cartaz: cartazTerror, monta: sombraDoCajueiro, compasso: 3.2,
    trilha: (i) => {
      const l: Nota[] = [[55, 0, 3.3, 0.3, 'sine'], [58.3, 0.2, 3.1, 0.24, 'sine'], [110, 0, 3.2, 0.05, 'sawtooth']];
      for (let k = 0; k < 2; k++) l.push([N([14, 15, 20, 9][(i * 3 + k) % 4]), 0.5 + k * 1.5, 1.3, 0.06, 'triangle']);
      if (i % 2) l.push([49, 2.2, 0.16, 0.4, 'sine'], [49, 2.5, 0.16, 0.3, 'sine']);
      return l;
    },
  },
  {
    id: 'comedia', nome: 'O Noivo Errou de Igreja', genero: 'Comédia', frase: 'A noiva certa, a hora errada e uma cabra.', cor: '#c9962a',
    cartaz: cartazComedia, monta: noivoErrouDeIgreja, compasso: 1.52,
    trilha: (i) => {
      const a = [-21, -14, -16, -14][i % 4];
      const l: Nota[] = [];
      for (let k = 0; k < 4; k++) l.push([N(a + (k % 2 ? -5 : 0)), k * 0.38, 0.2, 0.34, 'triangle'], [N(a + 16), k * 0.38 + 0.19, 0.08, 0.08, 'square'], [N(a + 19), k * 0.38 + 0.19, 0.08, 0.08, 'square']);
      for (const [n, q] of [[[24, 0], [28, 0.19], [31, 0.38], [28, 0.76], [26, 1.14]], [[31, 0], [33, 0.38], [31, 0.57], [28, 0.95], [24, 1.14]]][i % 2] as [number, number][]) l.push([N(a + n), q, 0.14, 0.13, 'triangle']);
      return l;
    },
  },
];
export const filmeDe = (id: string): Filme => FILMES.find((f) => f.id === id) ?? FILMES[0];
