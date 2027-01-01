import * as THREE from 'three';
import { cara } from '../../crime/faccao/Bonde';
import { danca } from '../../lazer/pecas';
import type { Look, Outfit } from '../../player/CharacterModel';
import { freguesLook } from '../../world/comercio/gente';
import { ocupado } from '../../world/comercio/util';
import { sofa } from '../../world/dentro/casa';
import { neon } from '../../world/dentro/comercio';
import type { Cor } from '../../world/dentro/molde';
import { balcao, caixaDeSom, copo, tamborete } from '../../world/dentro/moveis';
import { garrafa } from '../../world/dentro/produtos';
import type { Tipo } from '../../world/servicos/plantas';
import { passo, type PassoDeDanca } from '../Danca';
import { BALADA } from '../dados';

const PI = Math.PI;
const [ROXO, AZUL, ROSA, PRATA] = ['#8f5bff', '#3fb8ff', '#ff4fa0', '#c9d2ea'];
const CORES = [ROXO, AZUL, ROSA, '#4fe0c0'];

/** Roupa de sair: escura, comprida e com um brilho. */
function deNoite(nome: string, jeito: 'rapaz' | 'moça', i: number): () => Look {
  return () => {
    const q = freguesLook({ nome, jeito });
    const roupa: Partial<Outfit> = jeito === 'moça'
      ? { shirt: ['#7a1f5a', '#1f3a7a', '#2a2350', '#a8324a', '#1d6b6b'][i % 5], stripe: PRATA, estampa: 'faixa', saia: i % 2 === 0, calca: i % 2 === 1, shorts: ['#7a1f5a', '#1d1f2a', '#2a2350', '#1d1f2a', '#1d6b6b'][i % 5] }
      : { shirt: ['#17181c', '#e8e6e0', '#3a2a6a', '#22406a', '#6a2030'][i % 5], stripe: ROXO, estampa: i % 2 ? 'botoes' : 'polo', gola: true, shorts: ['#1d1f24', '#2b2f3a', '#33496e'][i % 3], calca: true };
    return { ...q, calcado: undefined, outfit: { ...q.outfit, cap: null, sandal: jeito === 'moça' ? ['#7a1f5a', '#1d1d1d', '#c9d2ea'][i % 3] : '#1d1a18', tenis: true, ...roupa } };
  };
}

/** A lua cheia de neon atrás da DJ. */
function luaPintada(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!;
  const d = g.createRadialGradient(210, 200, 20, 256, 256, 250);
  d.addColorStop(0, '#ffffff');
  d.addColorStop(0.55, '#d8dcf6');
  d.addColorStop(1, '#8a86d8');
  g.fillStyle = d;
  g.beginPath();
  g.arc(256, 256, 250, 0, 7);
  g.fill();
  for (let i = 0; i < 26; i++) {
    const [a, r] = [i * 2.4, 30 + ((i * 47) % 190)];
    const [x, y, s] = [256 + Math.cos(a) * r, 256 + Math.sin(a) * r, 9 + ((i * 31) % 34)];
    g.fillStyle = 'rgba(96,92,160,.34)';
    g.beginPath();
    g.arc(x, y, s, 0, 7);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.5)';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(x, y, s, 0.6, 2.7);
    g.stroke();
  }
  // o nome atravessado, em letra de néon
  g.save();
  g.translate(256, 270);
  g.rotate(-0.1);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = 'italic 900 104px Georgia, serif';
  g.lineWidth = 20;
  g.strokeStyle = '#2a1a5a';
  g.strokeText('Lua Nova', 0, 0, 450);
  g.fillStyle = '#ff7ac0';
  g.fillText('Lua Nova', 0, 0, 450);
  g.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const PX = 0.6;
const PZ = -11;
const LADO = 6.6;

export const balada: Tipo = {
  medida: () => ({
    W: 16, D: 21, H: 5.4, porta: [2.6, 2.7], piso: ['granilite', '#7a7296'], paredes: [{ ate: 1.2, mat: 'madeira', cor: '#5a4590' }, { mat: 'tinta', cor: '#7c62c0' }], teto: ['liso', '#4a4464'], rodape: '#2b2440',
    luzes: [[-6.4, -6.8], [-6.4, -11.6], [6.4, -9], [6.4, -14], [0, -1.9], [-4, -17.6], [4.6, -17.6]], lampada: '#d6c8ff', forca: 4.6, fresco: true,
  }),
  monta: (p) => {
    const { m, ctx } = p;
    const { W, D, H } = p.o;
    const b = ctx.noite!.balada;
    const cel = b.celular;
    const s = (b.salao = { p, som: ctx.audio.loop('balada', p.em(0, 2, -D + 3), 0.6, 42), humor: 0 } as NonNullable<typeof b.salao>);
    p.aoSair.push(() => ctx.audio.setOn(s.som, false));
    p.cena.cada.push(() => ctx.audio.setOn(s.som, true));

    // ---- a entrada: cortina pesada, a chapelaria com os cabides numerados e o quadro das regras
    for (const l of [-1, 1]) {
      p.poe(l * 5.1, -3.6, 0, () => { m.mat('liso'); m.bloco([5.8, H, 0.16], [0, 0, 0], '#4a3d74'); });
      p.solido(5.8, H, 0.16, l * 5.1, -3.6);
      p.poe(l * 1.95, -3.5, 0, () => { m.mat('tecido'); for (let i = 0; i < 7; i++) m.cano([[-0.3 + i * 0.1, 0.04, 0.05 * (i % 2)], [-0.34 + i * 0.11, 3.6, 0.05 * (i % 2)]], 0.07, i % 2 ? '#5a1638' : '#741d48', 6); });
    }
    p.poe(0, -3.6, 0, () => { m.mat('liso'); m.bloco([4.4, H - 3.5, 0.16], [0, 3.5, 0], '#4a3d74'); });
    p.poe(0, -3.48, 0, () => { neon(m, [-1.5, 3.4, 0], [1.5, 3.4, 0], ROXO); neon(m, [-1.5, 0.02, 0], [-1.5, 3.4, 0], ROXO); neon(m, [1.5, 0.02, 0], [1.5, 3.4, 0], ROXO); });
    p.movel(-5.4, -1.9, PI / 2, [2.4, 1.05, 0.5], () => balcao(m, 2.4, 0.5, 1.02, ['liso', '#3a2c5e'], ['granito', '#22202a']));
    p.poe(-7.7, -1.9, PI / 2, () => {
      m.mat('liso', 0, { brilho: 0.4 });
      m.cano([[-1.2, 1.75, 0.2], [1.2, 1.75, 0.2]], 0.02, '#c9ccd0', 6);
      for (let i = 0; i < 9; i++) {
        const x = -1.05 + i * 0.26;
        m.bloco([0.2, 0.75, 0.1], [x, 0.9, 0.2], (['#22406a', '#6a2030', '#17181c', '#8a6a3a', '#3a2a6a'] as Cor[])[i % 5]);
        m.bloco([0.09, 0.09, 0.01], [x, 1.2, 0.26], '#f4f1e8');
      }
    });
    p.placa(['REGRAS DA CASA', '18 anos ou mais', 'Arma não entra', 'Bebeu? Vá de táxi', 'Respeito é lei'], 1.5, 1.5, 5.2, 1.9, -3.5, 0, '#1b1628', '#e6ddff');
    p.pessoa(deNoite('Chapeleira do Lua Nova', 'moça', 4), -6.6, -1.9, PI / 2, 'atende');
    p.ponto('Chapelaria', -5.2, 1.2, -1.9, 1.8, () => (ocupado() ? [] : [{ label: 'Perguntar sobre a chapelaria', run: () => ctx.hud.toast('"Casaco, capacete e o que não pode entrar ficam comigo. Na saída você pega de volta."', 4) }]));

    // ---- o bar comprido, com a prateleira de garrafas acesa por trás
    const bz = -9.2;
    p.movel(-5.3, bz, PI / 2, [6.4, 1.1, 0.6], () => {
      balcao(m, 6.4, 0.6, 1.06, ['liso', '#4a3c78'], ['granito', '#56506e'], { almofadas: true });
      neon(m, [-3.15, 0.2, 0.33], [3.15, 0.2, 0.33], AZUL);
      neon(m, [-3.15, 0.98, 0.33], [3.15, 0.98, 0.33], ROSA);
      for (const x of [-2.4, -0.7, 1.3, 2.6]) copo(m, x, 1.08, 0.1, (['#8f7bff', '#e0a51c', '#ff7a5a', '#8fe0c0'] as Cor[])[Math.abs(Math.round(x)) % 4]);
    });
    p.poe(-7.96, bz, PI / 2, () => {
      m.mat('liso', 0, { brilho: 0.3 });
      m.bloco([6.2, 2.5, 0.05], [0, 0.95, 0.02], '#3a3060');
      for (let l = 0; l < 3; l++) {
        const y = 1.1 + l * 0.62;
        m.mat('liso', 0, { brilho: 0.5 });
        m.bloco([6, 0.035, 0.26], [0, y, 0.16], '#cfd6ea');
        neon(m, [-3, y - 0.02, 0.05], [3, y - 0.02, 0.05], [ROXO, ROSA, AZUL][l]);
        for (let i = 0; i < 24; i++) if ((i * 7 + l * 3) % 11) garrafa(m, (i * 5 + l) % 8, -2.85 + i * 0.247, y + 0.035, 0.16, 0.26 + ((i * 3 + l) % 4) * 0.03, (['#6a3a12', '#2f6b3a', '#c9d2ea', '#8a2040', '#d8a030'] as Cor[])[(i + l) % 5]);
      }
      // meia-lua de néon em cima
      for (let i = 0; i < 12; i++) {
        const A = (k: number, r: number, dx: number): [number, number, number] => [Math.cos(k) * r + dx, 3.95 + Math.sin(k) * r, 0.06];
        const [a, c] = [PI * 0.35 + (i / 12) * PI * 1.3, PI * 0.35 + ((i + 1) / 12) * PI * 1.3];
        neon(m, A(a, 0.52, 0), A(c, 0.52, 0), '#ffe9a0');
        neon(m, A(a, 0.44, 0.2), A(c, 0.44, 0.2), '#ffe9a0');
      }
    });
    for (let i = 0; i < 5; i++) { p.poe(-4.5, bz - 2.5 + i * 1.25, 0, () => tamborete(m, 0.74, ['tecido', '#5a1638'], '#aeb3ba', 0.17)); p.coluna(0.17, 0.7, -4.5, bz - 2.5 + i * 1.25); }
    const barman = p.pessoa(() => { const q = freguesLook({ nome: BALADA.dono, jeito: 'rapaz' }); return { ...q, barba: 'cheia' as const, outfit: { ...q.outfit, shirt: '#f4f1e8', stripe: '#5a1638', estampa: 'avental' as const, calca: true, shorts: '#1d1f24', cap: null } }; }, -6.5, bz, PI / 2, 'atende');
    p.ponto(`${BALADA.dono} (bar)`, -4.9, 1.3, bz, 2.3, () => (ocupado() || !barman.aqui ? [] : [{ label: 'Pedir uma bebida', run: () => b.bar() }]));

    // ---- a pista de quadrados acesos
    const n = 9;
    const luz = new THREE.InstancedMesh(new THREE.PlaneGeometry(LADO / n - 0.05, LADO / n - 0.05).rotateX(-PI / 2), new THREE.MeshBasicMaterial(), n * n);
    const o = new THREE.Object3D();
    for (let i = 0; i < n * n; i++) {
      o.position.copy(p.em(PX + ((i % n) - (n - 1) / 2) * (LADO / n), 0.025, PZ + (Math.floor(i / n) - (n - 1) / 2) * (LADO / n)));
      o.updateMatrix();
      luz.setMatrixAt(i, o.matrix);
      luz.setColorAt(i, new THREE.Color('#222'));
    }
    luz.frustumCulled = false;
    p.alvo.add(luz);
    p.poe(PX, PZ, 0, () => { m.mat('liso', 0, { brilho: 0.4 }); m.bloco([LADO + 0.16, 0.02, LADO + 0.16], [0, 0, 0], '#0f0e14'); });

    // ---- a lua espelhada no teto e os pontinhos que ela joga pelo salão
    const esp = new THREE.IcosahedronGeometry(0.62, 4).toNonIndexed();
    const cor = new Float32Array(esp.attributes.position.count * 3);
    for (let i = 0; i < cor.length; i += 9) {
      const k = 0.35 + ((i * 37) % 100) / 130;
      const c = new THREE.Color(i % 4 ? PRATA : CORES[(i / 9) % 4]).multiplyScalar(k);
      for (let j = 0; j < 9; j += 3) c.toArray(cor, i + j);
    }
    esp.setAttribute('color', new THREE.BufferAttribute(cor, 3));
    const lua = new THREE.Mesh(esp, new THREE.MeshBasicMaterial({ vertexColors: true }));
    const naLua = p.em(PX, 4.1, PZ);
    lua.position.copy(naLua);
    p.alvo.add(lua);
    p.poe(PX, PZ, 0, () => { m.mat('liso'); m.cano([[0, 4.7, 0], [0, H, 0]], 0.02, '#8f959c', 5); });
    const quantos = cel ? 34 : 60;
    const pingos = new THREE.InstancedMesh(new THREE.CircleGeometry(0.07, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false }), quantos);
    pingos.frustumCulled = false;
    for (let i = 0; i < quantos; i++) pingos.setColorAt(i, new THREE.Color(i % 3 ? PRATA : CORES[i % 4]));
    p.alvo.add(pingos);
    const caixa = { x0: p.origem.x - W / 2 + 0.02, x1: p.origem.x + W / 2 - 0.02, z0: p.origem.z - D + 0.02, z1: p.origem.z - 3.72, y0: p.origem.y + 0.04, y1: p.origem.y + H - 0.02 };
    const rumo = new THREE.Vector3();
    const gira = (t: number) => {
      lua.rotation.y = t * 0.5;
      for (let i = 0; i < quantos; i++) {
        const y = 0.35 - ((i + 0.5) / quantos) * 1.25;
        const r = Math.sqrt(Math.max(0, 1 - y * y));
        const a = i * 2.39996 + t * 0.35;
        rumo.set(Math.cos(a) * r, y, Math.sin(a) * r);
        const kx = (rumo.x > 0 ? caixa.x1 - naLua.x : caixa.x0 - naLua.x) / (rumo.x || 1e-6);
        const ky = (rumo.y > 0 ? caixa.y1 - naLua.y : caixa.y0 - naLua.y) / (rumo.y || 1e-6);
        const kz = (rumo.z > 0 ? caixa.z1 - naLua.z : caixa.z0 - naLua.z) / (rumo.z || 1e-6);
        const k = Math.min(kx, ky, kz);
        o.position.copy(naLua).addScaledVector(rumo, k);
        o.rotation.set(0, 0, 0);
        if (k === ky) o.rotation.x = rumo.y > 0 ? PI / 2 : -PI / 2;
        else o.rotation.y = k === kx ? (rumo.x > 0 ? -PI / 2 : PI / 2) : rumo.z > 0 ? PI : 0;
        o.scale.setScalar(0.7 + k * 0.09);
        o.updateMatrix();
        pingos.setMatrixAt(i, o.matrix);
      }
      o.rotation.set(0, 0, 0);
      o.scale.setScalar(1);
      pingos.instanceMatrix.needsUpdate = true;
    };

    // ---- a cabine da DJ, com a lua cheia acesa atrás
    const dz = -D + 1.7;
    p.movel(PX, dz, 0, [6, 0.5, 3], () => { m.mat('liso', 0, { brilho: 0.3 }); m.bloco([6, 0.5, 3], [0, 0, 0], '#463a72'); neon(m, [-3, 0.46, 1.52], [3, 0.46, 1.52], ROXO); });
    p.poe(PX, dz + 0.7, 0, () => {
      m.mat('liso', 0, { brilho: 0.3 });
      m.bloco([2.4, 0.95, 0.06], [0, 0, 0.36], '#2c2546');
      m.bloco([2.4, 0.05, 0.75], [0, 0.95, 0], '#2b2838');
      for (const x of [-0.72, 0.72]) { m.bloco([0.46, 0.08, 0.42], [x, 1.0, 0], '#c9ccd0'); m.cano([[x, 1.08, 0], [x, 1.1, 0]], 0.17, '#101013', 18); m.cano([[x, 1.1, 0], [x, 1.105, 0]], 0.05, x < 0 ? ROSA : AZUL, 10); }
      m.bloco([0.4, 0.1, 0.36], [0, 1.0, 0], '#26232f');
      for (let i = 0; i < 7; i++) neon(m, [-1.05 + i * 0.35, 0.16, 0.4], [-1.05 + i * 0.35, 0.3 + ((i * 5) % 4) * 0.15, 0.4], CORES[i % 4]);
    }, 0.5);
    for (const x of [-2.5, 2.5]) { p.poe(PX + x, dz + 0.9, 0, () => caixaDeSom(m, 0.85, 1.1, 0.7), 0.5); p.poe(PX + x, dz + 0.9, 0, () => caixaDeSom(m, 0.85, 1.0, 0.7), 1.62); }
    const cheia = new THREE.Mesh(new THREE.CircleGeometry(1.75, 40), new THREE.MeshBasicMaterial({ map: luaPintada() }));
    cheia.position.copy(p.em(PX, 3.15, -D + 0.1));
    p.alvo.add(cheia);
    const dj = p.pessoa(() => cara('selene'), PX, dz + 0.05, 0, 'olha', 0.5);

    // ---- dois palcos pequenos para quem dança de destaque
    const PALCOS: [number, number][] = [[-3.3, -16.4], [4.2, -16.4]];
    for (const [x, z] of PALCOS) {
      p.poe(x, z, 0, () => { m.mat('liso', 0, { brilho: 0.4 }); m.cano([[0, 0, 0], [0, 0.6, 0]], 0.72, '#26203c', 20); for (let i = 0; i < 20; i++) { const [a, c] = [(i / 20) * PI * 2, ((i + 1) / 20) * PI * 2]; neon(m, [Math.cos(a) * 0.73, 0.56, Math.sin(a) * 0.73], [Math.cos(c) * 0.73, 0.56, Math.sin(c) * 0.73], x < 0 ? ROSA : AZUL); } m.mat('liso'); m.bloco([1.0, 0.02, 1.0], [0, 0.6, 0], '#3a3156'); });
      p.coluna(0.72, 0.62, x, z);
    }

    // ---- o camarote: tablado com corda, sofás e a vista da pista
    const cx = 6.45;
    const cz = -11.4;
    p.movel(cx, cz, 0, [3.1, 0.24, 9], () => { m.mat('madeira', 0, { gira: true }); m.bloco([3.1, 0.24, 9], [0, 0, 0], '#5a3a4a'); neon(m, [-1.57, 0.14, -4.5], [-1.57, 0.14, 4.5], '#c9a23a'); });
    const canto = 4.86;
    const estacas = [-15.9, -14.3, -12.7, -11.1, -9.5, -8.0];
    for (const z of [...estacas, -6.9]) p.poe(canto + 0.14, z, 0, () => { m.mat('liso', 0, { brilho: 0.7 }); m.cano([[0, 0, 0], [0, 0.95, 0]], 0.03, '#d8b24a', 8); m.cano([[0, 0.95, 0], [0, 1.01, 0]], 0.05, '#e8c860', 8); }, 0.24);
    const cordaDe = (z0: number, z1: number) => p.poe(canto + 0.14, 0, 0, () => { m.mat('tecido'); for (let i = 0; i < 6; i++) { const P = (k: number): [number, number, number] => [0, 0.86 - Math.sin(k * PI) * 0.16, z0 + (z1 - z0) * k]; m.cano([P(i / 6), P((i + 1) / 6)], 0.028, '#8a1f3a', 6); } }, 0.24);
    for (let i = 0; i < estacas.length - 1; i++) cordaDe(estacas[i], estacas[i + 1]);
    p.solido(0.1, 1.5, 8.0, canto + 0.14, -11.95);
    p.solido(3.1, 1.5, 0.1, cx, -6.86);
    p.poe(cx, -6.86, 0, () => { m.mat('liso', 0, { brilho: 0.2 }); m.bloco([3.1, 1.1, 0.06], [0, 0.24, 0], '#2a2140'); neon(m, [-1.5, 1.35, 0], [1.5, 1.35, 0], '#c9a23a'); });
    // a corda da entrada abre para quem pagou
    const trava = p.em(canto + 0.14, 0.9, -7.45);
    const porteira = ctx.b.physics.addStaticBox([0.12, 1.6, 1.1], [trava.x, trava.y, trava.z]);
    const fio = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, -0.55), new THREE.Vector3(0, -0.34, 0), new THREE.Vector3(0, 0, 0.55)), 12, 0.03, 6), new THREE.MeshLambertMaterial({ color: '#b02a4c' }));
    fio.position.copy(p.em(canto + 0.14, 1.1, -7.45));
    p.alvo.add(fio);
    s.corda = (abre) => { porteira.setEnabled(!abre); fio.visible = !abre; };
    s.corda(b.noCamarote);
    for (const [z, ry] of [[-9.4, -PI / 2], [-12.2, -PI / 2], [-14.9, -PI / 2]] as const) {
      p.poe(W / 2 - 0.5, z, ry, () => sofa(m, 2.1, 0.85, ['#4a2050', '#5f2a66', '#552558'], false), 0.24);
      p.solido(2.1, 0.6, 0.85, W / 2 - 0.5, z, ry, 0.24);
      p.poe(W / 2 - 1.55, z, 0, () => { m.mat('granito', 0, { gira: true }); m.bloco([0.5, 0.04, 0.9], [0, 0.42, 0], '#22202a'); m.mat('liso'); m.cano([[0, 0, 0], [0, 0.42, 0]], 0.05, '#aeb3ba', 8); copo(m, 0.1, 0.46, 0.2, '#8f7bff'); copo(m, -0.08, 0.46, -0.24, '#e0a51c'); }, 0.24);
    }
    p.assento('Sofá do camarote', W / 2 - 0.52, 0.24 + 0.46, -11.8, -PI / 2, () => (ocupado() ? [] : [{ label: 'Pedir pelo garçom', run: () => b.bar() }]), 'Sentar no camarote');
    p.ponto('Entrada do camarote', canto - 0.2, 1.2, -7.45, 1.7, () => (ocupado() || b.noCamarote ? [] : [{ label: 'Falar do camarote', run: () => b.camarote() }]));
    p.pessoa(deNoite('Tonha do Camarote', 'moça', 3), canto - 0.3, -6.5, -PI / 2, 'atende');

    // ---- o banheiro: pia com espelho redondo, para lavar o rosto
    p.poe(-7.95, -15.6, PI / 2, () => { m.mat('azulejo'); m.bloco([2.2, 2.3, 0.04], [0, 0, 0], '#4a3f6e'); m.mat('granito', 0, { gira: true }); m.bloco([1.5, 0.08, 0.5], [0, 0.82, 0.25], '#2b2838'); m.mat('liso', 0, { brilho: 0.7 }); m.bloco([0.5, 0.06, 0.34], [0, 0.9, 0.26], '#f4f6f8'); m.cano([[0, 0.9, 0.06], [0, 1.14, 0.06]], 0.016, '#d8dade', 6); m.cano([[0, 1.14, 0.06], [0, 1.1, 0.24]], 0.016, '#d8dade', 6); m.bloco([0.9, 0.9, 0.02], [0, 1.25, 0.03], '#c9d8e6'); neon(m, [-0.5, 1.22, 0.05], [-0.5, 2.18, 0.05], AZUL); neon(m, [0.5, 1.22, 0.05], [0.5, 2.18, 0.05], AZUL); });
    p.solido(0.5, 1, 1.5, -7.7, -15.6);
    p.ponto('Pia do banheiro', -7.5, 1.1, -15.6, 1.6, () => (ocupado() ? [] : [{ label: 'Lavar o rosto', run: () => { b.bebe(-0.06); ctx.needs?.add('calor', -6); ctx.needs?.add('higiene', 3); ctx.audio.oneShot('flush', p.em(-7.5, 1, -15.6)); ctx.hud.toast('Água fria no rosto. Deu uma acordada.', 3); } }]));

    p.ponto('A pista', PX, 1, PZ + 0.4, 2.6, () => (ocupado() || ctx.player.anchor ? [] : [{ label: 'Dançar', run: () => b.dancar(p.em(PX, 0.03, PZ + 0.4), 0) }]));

    // ---- a gente
    let bat = 0;
    const ginga = (x: number, z: number, ry: number, i: number, y = 0.03, destaque = false) => {
      const q = p.pessoa(deNoite(`Pista do Lua Nova ${i}`, i % 2 ? 'rapaz' : 'moça', i), x, z, ry, 'olha', y);
      q.manda = (mo) => {
        danca(mo, (bat * PI) / 7.4, (i * 1.37) % 3);
        const k = bat / (destaque ? 2 : 8) + i * 0.37;
        if (s.humor > 0) passo(mo, 'c', (bat + i * 0.3) % 1);
        else if (destaque) passo(mo, (['e', 'd', 'c', 'd'] as PassoDeDanca[])[Math.floor(k) % 4], Math.min(1, (k % 1) * 1.6));
        else if ((Math.floor(k) + i) % 3 === 0 && k % 1 < 0.4) passo(mo, (['c', 'e', 'd'] as PassoDeDanca[])[Math.floor(k) % 3], ((k % 1) * 7.5) % 1);
      };
    };
    const pista: [number, number][] = [[-1.5, 1.7], [1.9, 1.5], [-2.5, -0.5], [2.7, -0.7], [-1.2, -2.2], [1.5, -2.4], [-2.7, 2.4], [0.2, -2.9], [2.9, 2.6], [-2.9, -2.6]];
    pista.slice(0, cel ? 6 : 10).forEach(([x, z], i) => ginga(PX + x, PZ + z, Math.atan2(-x, 1 - z), i));
    PALCOS.forEach(([x, z], i) => ginga(x, z, i ? -0.4 : 0.4, 20 + i, 0.63, true));
    p.pessoa(deNoite('Freguês do Lua Nova 1', 'rapaz', 2), -4.0, bz + 1.9, -PI / 2 - 0.3, 'olha');
    if (!cel) p.pessoa(deNoite('Freguesa do Lua Nova 2', 'moça', 1), -4.0, bz - 1.9, -PI / 2 + 0.4, 'olha');
    for (const [x, z, i] of [[W / 2 - 0.52, -9.1, 31], [W / 2 - 0.52, -14.6, 32]] as const) p.pessoa(deNoite(`Camarote ${i}`, i % 2 ? 'moça' : 'rapaz', i), x, z, -PI / 2, 'sentado', 0.24 + 0.46);
    dj.manda = (mo) => {
      const k = bat * PI;
      mo.idle(k * 0.2);
      mo.head.rotation.x = 0.1 + Math.abs(Math.sin(k)) * 0.16;
      mo.spine.rotation.z = Math.sin(k / 2) * 0.05;
      const alto = s.humor > 0 || Math.floor(bat / 16) % 3 === 2;
      mo.pega([0.3, alto ? 1.95 + Math.sin(k * 2) * 0.05 : 1.12, alto ? 0.1 : 0.42], [-0.28 + Math.sin(k * 2) * 0.05, 1.12, 0.42]);
    };

    // ---- tudo pulsa na mesma batida
    let quadro = -1;
    const q = new THREE.Color();
    p.cena.cada.push((dt) => {
      const fase = ctx.audio.fase(s.som);
      bat = fase !== null ? (fase * 126) / 60 : bat + (dt * 126) / 60;
      gira(bat * 0.47);
      const forte = Math.exp(-(bat % 1) * 4);
      (cheia.material as THREE.MeshBasicMaterial).color.setScalar(0.72 + 0.28 * forte);
      const agora = Math.floor(bat * 2);
      if (agora === quadro) return;
      quadro = agora;
      const jeito = Math.floor(bat / 16) % 3;
      for (let i = 0; i < n * n; i++) {
        const [x, z] = [i % n, Math.floor(i / n)];
        const d = Math.hypot(x - 4, z - 4);
        const on = jeito === 0 ? (x + z + quadro) % 3 === 0 : jeito === 1 ? Math.floor(d - quadro * 0.5 + 400) % 3 === 0 : (x * 7 + z * 13 + quadro * 5) % 4 === 0;
        luz.setColorAt(i, q.set(CORES[(jeito === 1 ? Math.floor(d) : x + Math.floor(quadro / 4)) % 4]).multiplyScalar(on ? 0.95 : 0.13));
      }
      luz.instanceColor!.needsUpdate = true;
    });
    gira(0);
  },
};
