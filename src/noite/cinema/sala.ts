import * as THREE from 'three';
import { freguesLook } from '../../world/comercio/gente';
import { ocupado } from '../../world/comercio/util';
import { neon } from '../../world/dentro/comercio';
import type { Cor } from '../../world/dentro/molde';
import { balcao, caixaDeSom, planta } from '../../world/dentro/moveis';
import type { Tipo } from '../../world/servicos/plantas';
import { CINEMA } from '../dados';
import type { Salao } from './Cinema';
import { FILMES } from './filmes';
import { TELA } from './Projetor';

const PI = Math.PI;
const [OURO, VINHO, CLARO] = ['#d8b24a', '#6e1a26', '#fff0c4'];
/** Onde a entrada acaba e a sala escura começa. */
const DIV = -7.6;
const LARG = 9.4;

export const cinema: Tipo = {
  medida: () => ({
    W: 12.8, D: 24.4, H: 5.9, porta: [2.4, 2.6], piso: ['granilite', '#8a4a44'],
    paredes: [{ ate: 1.15, mat: 'madeira', cor: '#6a3a28' }, { ate: 1.22, mat: 'liso', cor: OURO }, { mat: 'tinta', cor: '#dcb98c' }], teto: ['liso', '#8a7466'], rodape: '#2a1614',
    luzes: [[-3.4, -2.2], [3.4, -2.2], [-3.4, -5.4], [3.4, -5.4], [-3.2, -11.5], [3.2, -11.5], [-3.2, -18], [3.2, -18]], lampada: '#ffe2b8', forca: 4.2, fresco: true,
  }),
  monta: (p) => {
    const { m, ctx } = p;
    const { W, D, H } = p.o;
    const c = ctx.noite!.cinema;
    const cel = c.celular;

    // ---- a entrada: a bilheteria de vidro redondo com a Dona Zuleide
    const [bx, bz] = [-4.5, -2.6];
    p.movel(bx, bz, PI / 2, [2.2, 1.1, 0.5], () => { balcao(m, 2.2, 0.5, 1.05, ['madeira', VINHO], ['granito', '#2a1f1e'], { almofadas: true, friso: OURO }); });
    p.poe(bx, bz, PI / 2, () => {
      m.mat('liso', 0, { brilho: 0.7 });
      for (const x of [-1.08, 1.08]) m.cano([[x, 1.05, 0], [x, 2.45, 0]], 0.03, OURO, 8);
      m.bloco([2.4, 0.42, 0.34], [0, 2.45, 0], VINHO);
      for (let i = 0; i < 9; i++) m.aceso(1, () => m.fofo([0.07, 0.07, 0.05], [-1.0 + i * 0.25, 2.52, 0.18], CLARO, { m: 4, tapa: false }));
      // rolo de ingressos e a caixinha
      m.mat('liso');
      m.cano([[-0.6, 1.07, 0.05], [-0.6, 1.16, 0.05]], 0.09, '#f2c12e', 14);
      m.bloco([0.3, 0.12, 0.22], [0.5, 1.07, 0], '#3a2a26');
    });
    p.placa(['BILHETERIA'], 1.5, 0.3, bx + 0.19, 2.67, bz, PI / 2, VINHO, '#ffe08a');
    const zu = p.pessoa(() => { const q = freguesLook({ nome: CINEMA.dono, jeito: 'senhora' }); return { ...q, hair: '#c9c4bc', outfit: { ...q.outfit, shirt: '#7a2436', stripe: '#f4d9a0', estampa: 'flores' as const, saia: true, shorts: '#7a2436', cap: null } }; }, bx - 0.85, bz, PI / 2, 'atende');
    p.ponto(CINEMA.dono, bx + 0.45, 1.3, bz, 2.2, () => (ocupado() || !zu.aqui ? [] : [{ label: 'Comprar ingresso', run: () => c.bilheteria() }]));
    // a tabela de preços e a parede de trás
    p.poe(-W / 2 + 0.04, bz, PI / 2, () => { m.mat('liso'); m.bloco([2.6, 1.6, 0.04], [0, 1.1, 0.02], '#3a1a20'); m.mat('liso', 0, { brilho: 0.5 }); for (const y of [1.08, 2.72]) m.bloco([2.7, 0.05, 0.08], [0, y, 0.02], OURO); });

    // ---- a pipoqueira acesa e a bombonière
    const [px, pz] = [4.5, -3.3];
    p.movel(px, pz, -PI / 2, [3.4, 1.1, 0.6], () => {
      balcao(m, 3.4, 0.6, 1.04, ['madeira', VINHO], ['granito', '#2a1f1e'], { almofadas: true, friso: OURO });
      neon(m, [-1.66, 0.12, 0.33], [1.66, 0.12, 0.33], '#ffb84a');
      // as balas em potes
      for (let i = 0; i < 6; i++) { m.mat('liso', 0, { brilho: 0.6 }); m.cano([[0.1 + i * 0.24, 1.04, 0.1], [0.1 + i * 0.24, 1.24, 0.1]], 0.08, (['#ff6a8a', '#8ad05a', '#ffb03a', '#7ab8ff', '#e85a3a', '#c98aff'] as Cor[])[i], 10); m.cano([[0.1 + i * 0.24, 1.24, 0.1], [0.1 + i * 0.24, 1.27, 0.1]], 0.06, OURO, 10); }
    });
    p.poeV(px, pz - 1.0, -PI / 2, () => undefined);
    p.poe(px, pz, -PI / 2, () => {
      const x = -0.95;
      m.mat('liso', 0, { brilho: 0.4 });
      m.bloco([0.95, 0.12, 0.56], [x, 1.05, 0], '#c8281e');
      for (const a of [-0.44, 0.44]) for (const b of [-0.24, 0.24]) m.bloco([0.05, 0.85, 0.05], [x + a, 1.17, b], '#c8281e');
      m.bloco([1.05, 0.2, 0.66], [x, 2.02, 0], '#c8281e');
      m.bloco([0.8, 0.06, 0.5], [x, 2.22, 0], OURO);
      m.aceso(1, () => m.bloco([0.7, 0.03, 0.36], [x, 1.98, 0], '#ffdf9a', { faces: 'ftdeb', tapa: false }));
      // a panelinha e o monte de pipoca
      m.cano([[x, 1.7, 0], [x, 1.88, 0]], 0.13, '#c9ccd0', 12);
      for (let i = 0; i < 46; i++) { const [a, r] = [i * 2.4, Math.sqrt(i / 46)]; m.fofo([0.1, 0.085, 0.1], [x + Math.cos(a) * r * 0.36, 1.17 + (1 - r) * 0.24, Math.sin(a) * r * 0.18], i % 5 ? '#fff2c0' : '#f7d872', { m: 3, tapa: false }); }
      // saquinhos listrados prontos
      for (let i = 0; i < 4; i++) { m.bloco([0.12, 0.2, 0.08], [-0.25, 1.05, -0.2 + i * 0.13], i % 2 ? '#ffffff' : '#d8302a'); m.fofo([0.13, 0.07, 0.09], [-0.25, 1.23, -0.2 + i * 0.13], '#fff2c0', { m: 3, tapa: false }); }
    });
    p.placa(['PIPOCA', 'quentinha, feita agora'], 1.9, 0.62, W / 2 - 0.03, 2.9, pz, -PI / 2, '#c8281e', '#ffe9a0');
    const pipo = p.pessoa(() => { const q = freguesLook({ nome: 'Pirilo da Pipoca', jeito: 'rapaz' }); return { ...q, outfit: { ...q.outfit, shirt: '#ffffff', stripe: '#d8302a', estampa: 'listras' as const, cap: '#d8302a', calca: true, shorts: '#2b2f3a' } }; }, px + 0.95, pz, -PI / 2, 'atende');
    p.ponto('Balcão da pipoca', px - 0.55, 1.3, pz, 2.1, () => (ocupado() || !pipo.aqui ? [] : [{ label: 'Comprar pipoca', run: () => c.lanche() }]));

    // ---- o projetor velho do avô, de enfeite
    p.movel(-5.3, -6.2, PI / 4, [0.7, 1.5, 0.7], () => {
      m.mat('madeira');
      for (const a of [0, 2.09, 4.18]) m.cano([[Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34], [0, 0.85, 0]], 0.03, '#5a3a22', 6);
      m.mat('liso', 0, { brilho: 0.5 });
      m.bloco([0.3, 0.4, 0.5], [0, 0.85, 0], '#2b2c30');
      m.cano([[0, 1.02, 0.24], [0, 1.02, 0.42]], 0.07, OURO, 14);
      for (const [y, z] of [[1.5, 0.12], [1.28, -0.34]]) { m.em(0, y, z, 0, () => { m.cano([[-0.02, 0, 0], [0.02, 0, 0]], 0.23, '#c9ccd0', 20); m.cano([[-0.035, 0, 0], [0.035, 0, 0]], 0.1, '#3a2a26', 14); }); }
    });
    p.ponto('Projetor antigo', -4.9, 1.1, -5.9, 1.5, () => (ocupado() ? [] : [{ label: 'Olhar o projetor', run: () => ctx.hud.toast('"Projetor a manivela, 1931. O avô da Dona Zuleide passava filme na parede da igreja, e a plateia trazia a cadeira de casa."', 7) }]));
    p.poe(5.6, -6.4, 0, () => planta(m, 1.2));
    p.coluna(0.25, 1, 5.6, -6.4);
    // tapete vermelho com beirada dourada
    p.poe(0, DIV / 2 - 0.4, 0, () => { m.mat('tecido'); m.bloco([2.2, 0.015, 6.6], [0, 0, 0], '#8a1f2a', { faces: 'c', tapa: false }); for (const x of [-1.06, 1.06]) m.bloco([0.08, 0.018, 6.6], [x, 0, 0], OURO, { faces: 'c', tapa: false }); });

    // ---- a parede que separa: os três cartazes grandes e a cortina
    const vao = 2.3;
    for (const l of [-1, 1]) {
      const w = (W - vao) / 2;
      const x = l * (vao / 2 + w / 2);
      p.poe(x, DIV, 0, () => { m.mat('tinta'); m.bloco([w, H, 0.2], [0, 0, 0], '#dcb98c'); m.mat('madeira'); m.bloco([w, 1.1, 0.24], [0, 0, 0], '#6a3a28'); m.mat('liso', 0, { brilho: 0.5 }); m.bloco([w, 0.06, 0.26], [0, 1.1, 0], OURO); });
      p.solido(w, H, 0.2, x, DIV);
      // a cortina aberta para os lados
      for (const z of [0.16, -0.16]) p.poe(l * (vao / 2 - 0.1), DIV + z, 0, () => { m.mat('tecido'); for (let i = 0; i < 6; i++) m.cano([[l * (-0.28 + i * 0.1), 0.03, 0.05 * (i % 2)], [l * (-0.06 + i * 0.05), 1.5, 0.05 * (i % 2)], [l * (-0.4 + i * 0.13), 3.3, 0.05 * (i % 2)]], 0.075, i % 2 ? '#5a101c' : '#7a1828', 6); });
    }
    p.poe(0, DIV, 0, () => { m.mat('tinta'); m.bloco([vao, H - 3.3, 0.2], [0, 3.3, 0], '#dcb98c'); m.mat('tecido'); for (let i = 0; i < 12; i++) m.fofo([0.24, 0.5, 0.16], [-1.1 + i * 0.2, 3.0, 0.16], i % 2 ? '#7a1828' : '#8f2034', { m: 3, tapa: false }); });
    FILMES.forEach((f, i) => {
      const [x, y] = [[-4.7, 2.35], [-2.7, 2.35], [3.6, 2.35]][i];
      const cv = document.createElement('canvas');
      [cv.width, cv.height] = [420, 620];
      f.cartaz(cv.getContext('2d')!, 420, 620);
      const map = new THREE.CanvasTexture(cv);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 4;
      const q = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.21), new THREE.MeshLambertMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.35 }));
      q.position.copy(p.em(x, y, DIV + 0.17));
      p.alvo.add(q);
      p.poe(x, DIV + 0.13, 0, () => { m.mat('liso', 0, { brilho: 0.5 }); m.bloco([1.66, 2.37, 0.05], [0, y - 1.185, 0], OURO); for (let k = 0; k < 8; k++) m.aceso(1, () => m.fofo([0.06, 0.06, 0.05], [-0.7 + k * 0.2, y + 1.24, 0.03], CLARO, { m: 4, tapa: false })); });
      p.ponto(`Cartaz: ${f.nome}`, x, 1.6, DIV + 0.5, 1.1, () => (ocupado() ? [] : [{ label: 'Ler o cartaz', run: () => ctx.hud.toast(`${f.nome} (${f.genero}). ${f.frase}`, 5) }]));
    });

    // ---- a sala escura: poltronas em fila, olhando para a tela
    const filas = [-11.6, -12.85, -14.1, -15.35, -16.6, -17.85, -19.1];
    const passo = 0.64;
    const meuZ = filas[3];
    const X = (k: number) => (k - 6) * passo;
    p.poe(0, -15.9, 0, () => { m.mat('tecido'); m.bloco([W - 0.1, 0.014, 16.4], [0, 0, 0], '#3a1a22', { faces: 'c', tapa: false }); });
    for (const z of filas) {
      p.poe(0, z, PI, () => {
        m.mat('tecido');
        for (let k = 0; k < 13; k++) {
          const x = X(k);
          m.fofo([0.54, 0.16, 0.5], [x, 0.34, 0.02], '#8a2230', { m: 4, tapa: false });
          m.fofo([0.54, 0.72, 0.14], [x, 0.42, -0.26], k % 2 ? '#7e1e2b' : '#8a2230', { m: 4, tapa: false });
        }
        m.mat('liso', 0, { brilho: 0.3 });
        for (let k = 0; k <= 13; k++) { m.bloco([0.06, 0.05, 0.42], [X(k) - passo / 2, 0.6, 0.0], '#2a1c1a', { tapa: false }); m.bloco([0.05, 0.6, 0.1], [X(k) - passo / 2, 0, -0.1], '#1d1615', { tapa: false }); }
      });
      p.solido(13 * passo, 0.95, 0.62, 0, z + 0.05);
    }
    // numerinhos acesos no corredor
    for (const z of filas) for (const l of [-1, 1]) p.poe(l * 4.3, z + 0.1, 0, () => m.aceso(1, () => m.bloco([0.03, 0.1, 0.1], [0, 0.12, 0], '#ffb84a', { tapa: false })));
    for (const l of [-1, 1]) for (const z of [-10, -14, -18, -22]) p.poe(l * (W / 2 - 0.02), z, -l * PI / 2, () => {
      // arandelas e as dobras do pano que abafa o som
      m.mat('liso', 0, { brilho: 0.6 });
      m.bloco([0.16, 0.3, 0.06], [0, 2.3, 0.03], OURO);
      m.aceso(1, () => m.fofo([0.26, 0.16, 0.2], [0, 2.56, 0.12], '#ffcf8a', { m: 3, tapa: false }));
      m.mat('tecido');
      for (let i = 0; i < 7; i++) m.cano([[-1.5 + i * 0.5, 1.3, 0.02], [-1.5 + i * 0.5, 5.3, 0.02]], 0.09, '#5a1420', 5);
    });

    // ---- a tela, a moldura e a cortina do palco
    const alto = LARG / TELA;
    const ty = 1.15 + alto / 2;
    const tz = -D + 0.5;
    const tela = new THREE.MeshBasicMaterial({ color: '#777570', toneMapped: false });
    const plano = new THREE.Mesh(new THREE.PlaneGeometry(LARG, alto), tela);
    plano.position.copy(p.em(0, ty, tz));
    plano.name = 'tela do cinema';
    p.alvo.add(plano);
    p.poe(0, tz - 0.06, 0, () => { m.mat('liso'); m.bloco([LARG + 0.3, alto + 0.3, 0.08], [0, 1.0, 0], '#08080a'); });
    p.movel(0, -D + 0.9, 0, [W - 0.1, 0.5, 1.7], () => { m.mat('madeira'); m.bloco([W - 0.1, 0.5, 1.7], [0, 0, 0], '#3a2018'); m.mat('liso', 0, { brilho: 0.5 }); m.bloco([W - 0.1, 0.05, 0.05], [0, 0.46, 0.85], OURO); });
    for (const l of [-1, 1]) {
      p.poe(l * (LARG / 2 + 0.75), tz + 0.14, 0, () => { m.mat('tecido'); for (let i = 0; i < 11; i++) m.cano([[l * (-0.72 + i * 0.145), 0.5, 0.07 * (i % 2)], [l * (-0.72 + i * 0.145), H - 0.1, 0.07 * (i % 2)]], 0.1, i % 2 ? '#6e1420' : '#8a1c2c', 6); });
      p.poe(l * 5.4, -D + 1.3, 0, () => caixaDeSom(m, 0.7, 1.2, 0.5), 0.5);
    }
    p.poe(0, tz + 0.16, 0, () => { m.mat('tecido'); for (let i = 0; i < 46; i++) m.fofo([0.3, 0.62 + (i % 2) * 0.08, 0.16], [-5.7 + i * 0.253, H - 0.66, 0], i % 2 ? '#7a1828' : '#8f2034', { m: 3, tapa: false }); });

    // ---- o feixe de luz que sai da janelinha da cabine
    const jan = p.em(0, 4.7, DIV - 0.12);
    p.poe(0, DIV - 0.12, PI, () => { m.mat('liso'); m.bloco([0.7, 0.4, 0.04], [0, 4.5, 0], '#1a1416'); m.aceso(1, () => m.bloco([0.34, 0.2, 0.03], [0, 4.6, 0.03], '#fff6dc', { tapa: false })); });
    const canto = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => p.em((a * LARG) / 2, ty + (b * alto) / 2, tz + 0.05));
    const pos: number[] = [];
    const cor: number[] = [];
    for (let i = 0; i < 4; i++) for (const [v, k] of [[jan, 0.06], [canto[i], 0.004], [canto[(i + 1) % 4], 0.004]] as const) (pos.push(v.x, v.y, v.z), cor.push(k, k, k * 0.96));
    const gf = new THREE.BufferGeometry();
    gf.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    gf.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
    const feixe = new THREE.Mesh(gf, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    feixe.visible = false;
    p.alvo.add(feixe);

    // ---- a sessão: as duas poltronas do meio e a plateia
    const s: Salao = (c.salao = { p, tela, lugar: [p.em(X(6), 0.5, meuZ + 0.02), p.em(X(7), 0.5, meuZ + 0.02), p.em(0, 0, filas[2] - 0.66)], olha: PI, meio: p.em(0, ty, tz), larg: LARG, feixe, susto: 0, riso: 0, junto: null });
    c.chama();
    for (const [z, x] of [[filas[2] + 0.62, 4.85], [filas[2] + 0.62, -4.85]] as const) p.ponto('Poltrona marcada', x, 0.9, meuZ + (z - filas[2]) * 0, 1.7, () => (ocupado() || c.ativo ? [] : c.bilhete && !c.bilhete.visto ? [{ label: 'Sentar e ver o filme', run: () => c.sentar() }] : [{ label: 'Ver onde é o seu lugar', run: () => ctx.hud.toast('Primeiro compre o ingresso com a Dona Zuleide, na entrada.', 4) }]));
    const lugares: [number, number][] = [[4, 2], [5, 9], [4, 10], [6, 4], [5, 1], [6, 8], [4, 5], [2, 3], [5, 6]];
    lugares.slice(0, cel ? 5 : 9).forEach(([f, k], i) => {
      const j = (['rapaz', 'moça', 'senhora', 'senhor'] as const)[i % 4];
      const q = p.pessoa(() => freguesLook({ nome: `Plateia ${i * 3}`, jeito: j }), X(k), filas[f] + 0.02, PI, 'sentado', 0.5);
      let t = i * 1.7;
      q.manda = (mo, dt) => {
        t += dt;
        mo.senta();
        mo.head.rotation.set(-0.08, Math.sin(t * 0.4) * 0.12, 0);
        const come = i % 2 === 0 && Math.sin(t * 0.9) > 0.75;
        if (come) (mo.armR.rotation.x = -1.1), (mo.elbowR.rotation.x = -2.0);
        if (s.riso > 0) (mo.spine.rotation.x = 0.1 + Math.sin(t * 15) * 0.05), (mo.head.rotation.x = -0.25 + Math.sin(t * 15) * 0.06);
        if (s.susto > 0) { const e = Math.min(1, s.susto * 2); mo.armL.rotation.x = mo.armR.rotation.x = -1.6 * e; mo.elbowL.rotation.x = mo.elbowR.rotation.x = -1.9 * e; mo.spine.rotation.x = -0.18 * e; mo.group.position.y += Math.sin(Math.min(1, s.susto) * PI) * 0.0; }
      };
    });
    p.aoSair.push(() => {
      if (c.salao === s) c.salao = null;
      tela.dispose();
      gf.dispose();
    });
  },
};
