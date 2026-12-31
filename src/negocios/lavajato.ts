import * as THREE from 'three';
import { compressor, pneus, tambor } from '../world/dentro/servicos';
import type { Cor } from '../world/dentro/molde';
import { QUADRO, quadro } from '../world/dentro/moveis';
import { longarina } from '../world/dentro/servicos';
import { bebedouro } from '../world/dentro/comercio';
import { Feito, type NomeFeito } from '../vehicles/oficina';
import { ocupado, paga, passaTempo, sorteia } from '../world/comercio/util';
import type { Planta } from '../world/servicos/Planta';
import type { Tipo } from '../world/servicos/plantas';
import { FARDA, dono, fala } from '../world/servicos/usos';

const PI = Math.PI;
const PRECO = 800;

/** Um carro de verdade dentro da sala; ensaboado, a espuma cai por cima da lataria dele. */
function carro(p: Planta, nome: NomeFeito, cor: string, x: number, z: number, espuma: boolean): void {
  const g = new THREE.Group();
  g.position.copy(p.em(x, 0.02, z));
  p.alvo.add(g);
  const feito = new Feito(g, nome, cor);
  p.aoSair.push(() => (g.removeFromParent(), feito.descarta()));
  const [a, b] = feito.pontas;
  const [w, h] = [1.6, 1.4];
  p.movel(x, z + (a + b) / 2, 0, [w, h, b - a], () => {});
  if (!espuma) return;
  const { m } = p;
  const chapa = g.children[0] as THREE.Mesh;
  const lisa = new THREE.Mesh(chapa.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const raio = new THREE.Raycaster();
  const cai = (de: THREE.Vector3, para: THREE.Vector3) => (raio.set(de, para), raio.intersectObject(lisa)[0]?.point);
  p.poe(x, z, 0, () => {
    m.mat('tecido');
    const bolo = (q: THREE.Vector3 | undefined, t: [number, number, number], i: number) => q && m.fofo(t, [q.x, q.y - t[1] * 0.4, q.z], i % 4 ? '#ffffff' : '#e4f4fb', { m: 3, quina: 2.2, tapa: false });
    for (let i = 0; i < 70; i++) {
      const ang = i * 2.399;
      const r = Math.sqrt((i + 0.5) / 70);
      const q = cai(new THREE.Vector3(Math.sin(ang) * r * w * 0.46, 3, (a + b) / 2 + Math.cos(ang) * r * (b - a) * 0.47), new THREE.Vector3(0, -1, 0));
      const t = 0.2 + (i % 5) * 0.05;
      bolo(q, [t, 0.07 + (i % 3) * 0.03, t * 1.15], i);
    }
    // escorrendo dos lados
    for (let i = 0; i < 16; i++) {
      const s = i % 2 ? 1 : -1;
      const q = cai(new THREE.Vector3(s * 3, 0.55 + (i % 3) * 0.12, a + 0.5 + ((b - a - 1) * i) / 15), new THREE.Vector3(-s, 0, 0));
      bolo(q, [0.06, 0.26 + (i % 4) * 0.06, 0.16], i);
    }
  });
}

/** Lava-jato: um carro ensaboado, outro secando, a bomba, as mangueiras e a espera. */
export const lavajato: Tipo = {
  medida: () => ({ W: 13, D: 9, H: 4.2, piso: ['ceramica', '#b9c6c9'], paredes: [{ ate: 2.2, mat: 'azulejo', cor: '#ffffff' }, { ate: 2.35, mat: 'azulejo', cor: '#1f86b8' }, { mat: 'tinta', cor: '#d9ecf4' }], teto: ['compensado', '#a9b0b2'], luzes: [[-3, -2.6], [3, -2.6], [-3, -6.4], [3, -6.4]], lampada: '#f2f8ff', forca: 6, som: ['radio', 0.18, 4, -7] }),
  monta: (p) => {
    const { m, ctx } = p;
    const { W, D } = p.o;
    const { neg, id } = { neg: ctx.negocios, id: p.s.id };
    // valas da água com grade
    for (const x of [-3.4, 2.4]) p.poe(x, -4.4, 0, () => {
      m.mat('inox');
      for (const s of [-1, 1]) for (let i = 0; i < 12; i++) m.bloco([0.24, 0.012, 0.03], [s * 1.35, 0, -2 + i * 0.36], '#6f777b', { faces: 'c', tapa: false });
      m.mat('liso', 0, { brilho: 0.9 });
      m.quad([-1.1, 0.006, 2.2], [1.1, 0.006, 2.2], [1.1, 0.006, -2.2], [-1.1, 0.006, -2.2], '#9fc4d0');
    });
    carro(p, 'unico', '#c8372d', -3.4, -4.4, true);
    carro(p, 'opalino', '#2c63b8', 2.4, -4.4, false);
    // bomba, tambores de sabão e as mangueiras na parede
    p.movel(-W / 2 + 0.5, -D + 1.0, PI / 2, [1.2, 0.95, 0.5], () => compressor(m));
    for (const [x, c] of [[-4.7, '#1f86b8'], [-4.0, '#f2c12e'], [-3.3, '#4f9a3a']] as [number, Cor][]) { p.poe(x, -D + 0.45, 0, () => tambor(m, c)); p.coluna(0.3, 0.87, x, -D + 0.45); }
    for (const [i, c] of (['#f2a02a', '#2f8a4a'] as Cor[]).entries()) p.poe(-1.6 + i * 1.1, -D + 0.02, 0, () => {
      m.mat('borracha');
      for (let v = 0; v < 4; v++) for (let a = 0; a < 14; a++) {
        const [r, t0, t1] = [0.26 + v * 0.045, (a / 14) * PI * 2, ((a + 1) / 14) * PI * 2];
        m.cano([[Math.sin(t0) * r, 1.7 + Math.cos(t0) * r, 0.06 + v * 0.01], [Math.sin(t1) * r, 1.7 + Math.cos(t1) * r, 0.06 + v * 0.01]], 0.022, c, 5);
      }
      m.mat('inox');
      m.cano([[0, 1.72, 0], [0, 1.72, 0.14]], 0.03, '#aeb4b8', 6);
    });
    // prateleira de cera e shampoo, baldes e as toalhas no varal
    p.poe(3.2, -D + 0.16, 0, () => {
      m.mat('inox');
      for (const y of [1.1, 1.55, 2.0]) m.bloco([2.6, 0.03, 0.3], [0, y, 0], '#c4c8ca', { faces: 'ftdecb', tapa: false });
      m.mat('liso', 0, { brilho: 0.5 });
      for (let i = 0; i < 24; i++) m.torno([[0.05, 0], [0.052, 0.18], [0.02, 0.23], [0.024, 0.27]], [-1.15 + (i % 8) * 0.33, 1.13 + Math.floor(i / 8) * 0.45, 0], ['#e0443a', '#f2c12e', '#2c63b8', '#4f9a3a', '#8a5aa8'][(i * 3) % 5], 8);
    });
    for (const [x, z, c] of [[-1.7, -2.6, '#e0443a'], [-1.4, -3.1, '#2c63b8'], [4.6, -6.3, '#f2c12e']] as [number, number, Cor][]) p.poe(x, z, 0, () => { m.mat('liso', 0, { brilho: 0.4 }); m.torno([[0.12, 0], [0.16, 0.3], [0.17, 0.31]], [0, 0, 0], c, 12); m.mat('tecido'); m.fofo([0.26, 0.1, 0.26], [0, 0.25, 0], '#ffffff', { m: 3, quina: 2.2, tapa: false }); });
    p.poe(W / 2 - 0.05, -6.4, -PI / 2, () => {
      m.mat('inox');
      m.cano([[-1.3, 2.05, 0.2], [1.3, 2.05, 0.2]], 0.01, '#c9ced2', 5);
      m.mat('tecido');
      for (let i = 0; i < 5; i++) m.bloco([0.4, 0.62, 0.012], [-1.0 + i * 0.5, 1.42, 0.2], ['#f4f1e6', '#f2a02a', '#7fc4e0'][i % 3], { tapa: false });
    });
    // a espera
    p.movel(W / 2 - 0.5, -2.2, -PI / 2, [1.7, 0.42, 0.5], () => longarina(m, 3, '#1f86b8'));
    for (const z of [-2.75, -2.2, -1.65]) p.assento('Cadeira de espera', W / 2 - 0.5, 0.44, z, -PI / 2, () => []);
    p.movel(W / 2 - 0.35, -3.7, -PI / 2, [0.34, 1.0, 0.34], () => bebedouro(m));
    p.poe(W / 2 - 0.01, -2.2, -PI / 2, () => quadro(m, QUADRO.calendario, 0.55, 0.7), 1.8);
    p.poe(W / 2 - 0.6, -0.6, 0, () => pneus(m, 3));
    p.coluna(0.32, 0.55, W / 2 - 0.6, -0.6);
    p.placa(['LAVAGEM SIMPLES   R$ 8,00', 'CERA NA HORA  •  ASPIRAÇÃO'], 3.0, 0.6, 0, 3.2, -D + 0.02, 0, '#1f86b8', '#ffffff');

    const quem = dono(p, 0.0, -5.6, FARDA('#1f86b8', '#ffd84a'));
    p.fregues(W / 2 - 0.5, -2.75, -PI / 2, 'sentado', 0.45);
    const perto = () => ctx.imoveis?.garagens?.naPorta(p.s) ?? null;
    fala(p, 0.0, -4.9, () => (quem.aqui ? [{ label: neg?.tem(id) ? 'Lavar o meu veículo' : 'Lavar o veículo (R$ 8,00)', run: () => {
      if (ocupado()) return;
      const v = perto();
      if (!v) return ctx.hud.toast(`${p.s.dono}: "Cadê o carro? Deixa ele parado aqui na frente que eu lavo."`, 5);
      if (!neg?.tem(id) && !paga(ctx, p.s.dono, PRECO)) return;
      passaTempo(ctx, 'Água, sabão e muita espuma...', 40, 14, () => {
        return `${v.name}: ${sorteia(['brilhando que dá para se pentear no capô!', 'parece que saiu da loja hoje.', 'até o passarinho respeitou.'])}`;
      });
    } }] : []));
    neg?.ponto(p, 1.0, 1.1, -D + 1.0, [1.0, 1.6, -D + 0.03, 0]);

    // bolhas de sabão subindo do carro
    const geo = new THREE.SphereGeometry(1, 8, 6);
    const mat = new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, emissive: '#6fb8d8', emissiveIntensity: 0.4, depthWrite: false });
    const bolhas = new THREE.InstancedMesh(geo, mat, 16);
    bolhas.frustumCulled = false;
    p.alvo.add(bolhas);
    const base = p.em(-3.4, 0.9, -4.4);
    const M = new THREE.Matrix4();
    let t = 0;
    p.cena.cada.push((dt) => {
      t += dt;
      for (let i = 0; i < 16; i++) {
        const f = (t * (0.16 + (i % 5) * 0.03) + i * 0.37) % 1;
        const r = (0.03 + (i % 4) * 0.014) * Math.min(1, f * 6) * (f > 0.94 ? 0 : 1);
        M.makeScale(r, r, r).setPosition(base.x + Math.sin(i * 2.4) * 0.8 + Math.sin(t + i) * 0.12, base.y + f * 2, base.z + Math.cos(i * 1.7) * 1.6);
        bolhas.setMatrixAt(i, M);
      }
      bolhas.instanceMatrix.needsUpdate = true;
    });
    p.pega.push(p.em(-2.6, 0, -D + 1.3));
    p.entrega.push(p.em(0.2, 0, -2.2));
  },
};
