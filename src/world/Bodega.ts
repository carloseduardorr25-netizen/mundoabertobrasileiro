import { comenta } from '../radio/povo';
import type { Atendente } from './comercio/gente';
import * as THREE from 'three';
import { plaqueTexture } from './textures';
import type { PropCtx } from '../interaction/props';
import { CharacterModel } from '../player/CharacterModel';
import { brl } from '../economy/Wallet';
import type { ShopPanel } from '../ui/ShopPanel';
import { CeilingFan, Storefront, fanSwitch, quickBuy } from './Storefront';
import { LATA as LATA_DOCE } from './dentro/embalagens';
import { COMIDA, PACOTE, QUADRO, TELA, balanca, balcao, engradado, estante, etiquetas, freezer, garrafao, quadro, radioVelho, sacoAberto, sacoDeitado, vassoura } from './dentro/moveis';
import { SORTIMENTO, caixinha, enche } from './dentro/produtos';
import bodegaData from '../data/bodega.json';

export interface ShopCtx extends PropCtx {
  panel: ShopPanel;
}

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Fiado atrasado: mais de 7 dias sem pagar. */
export const FIADO_PRAZO = 7;

/** Bom dia / boa tarde / boa noite. */
export function greeting(hour: number): string {
  return hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
}

/**
 * Bodega do Seu Zé: mercearia de esquina, com balcão, prateleiras, freezer de
 * picolé, rádio no forró, ventilador de teto e o caderno de fiado.
 * Frente para a avenida (sul) em z = -9.
 */
export function buildBodega(ctx: ShopCtx, cx: number): Storefront {
  const b = ctx.b;
  const s = new Storefront(ctx, {
    id: 'bodega',
    cx,
    w: 8,
    ext: '#c9e6b5',
    barra: '#2b5d12',
    sign: 'BODEGA DO SEU ZÉ',
    sub: 'SECOS E MOLHADOS • DESDE 1979',
    signBg: '#f7f1d0',
    signFg: '#2b5d12',
    owner: 'Seu Zé',
    piso: ['vermelhao', '#a25a48'],
    paredes: [{ ate: 1.15, mat: 'tinta', cor: '#5f8f6a' }, { ate: 1.2, mat: 'liso', cor: '#3c5f45' }, { mat: 'tinta', cor: '#f1e6c4' }],
    teto: ['tinta', '#f2eee2'],
    rodape: '#6b2a20',
    lampada: '#fff4df',
  });
  const { x0, x1, zb, F } = s;
  const wallet = ctx.wallet;
  const { m, vidro } = s.sala;
  const poe = (x: number, y: number, z: number, ry: number, fn: () => void) => m.em(x, F + y, z, ry, fn);

  // ---------- balcão ----------
  const counterZ = -14.2;
  poe(cx - 0.6, 0, counterZ, 0, () => balcao(m, 5.6, 0.6, 1.02, ['madeira', '#9c6236'], ['granito', '#d8d2c4'], { almofadas: true }));
  b.physics.addStaticBox([5.6, 1.04, 0.62], [cx - 0.6, F + 0.52, counterZ]);
  poe(x1 - 0.9, 0, counterZ, 0, () => {
    // portinhola
    m.mat('madeira');
    m.bloco([1.3, 0.84, 0.05], [0, 0.12, 0], '#8a5530');
    m.mat('madeira', 0, { gira: true });
    m.bloco([1.36, 0.04, 0.5], [0, 0.98, 0], '#a86c3c', { faces: 'ftdecb' });
  });
  b.physics.addStaticBox([1.4, 1.0, 0.08], [x1 - 0.9, F + 0.5, counterZ]);
  b.plane(1.2, 0.42, [cx - 0.6, 3.16, zb + 0.215], plaqueTexture(['FIADO SÓ AMANHÃ'], '#fff', '#b3261e'));

  // vitrine de doces: caixa de vidro com as caixinhas abertas
  const doces = [16, 17, 18, 19, 20, 21, 22, 23];
  poe(cx - 2.0, 1.02, counterZ, 0, () => {
    m.mat('madeira', 0, { gira: true });
    m.bloco([1.64, 0.03, 0.52], [0, 0, 0], '#7a4a28', { faces: 'ftdec', tapa: false });
    m.mat('inox');
    for (const x of [-0.8, 0.8]) for (const z of [-0.24, 0.24]) m.bloco([0.016, 0.4, 0.016], [x, 0.03, z], '#c9cdd0', { faces: 'ftde', tapa: false });
    for (const [y, d, z] of [[0.03, 0.44, 0], [0.22, 0.3, -0.06]] as const) {
      if (y > 0.1) m.bloco([1.56, 0.008, d], [0, y, z], '#dfeef2', { faces: 'fcb', tapa: false });
      for (let i = 0; i < 9; i++) {
        const x = -0.7 + i * 0.175;
        caixinha(m, LATA_DOCE + doces[(i + (y > 0.1 ? 3 : 0)) % doces.length], x, y + 0.008, z + 0.03, 0.15, 0.055, d * 0.72);
        m.soPerto(() => {
          m.mat('liso', 0, { brilho: 0.4 });
          const cs = ['#e0443a', '#f2c12e', '#2f8f3a', '#f28ab0', '#7a3fa0', '#e87a2a'];
          for (let k = 0; k < 6; k++) {
            const [px, pz] = [x - 0.045 + (k % 3) * 0.045, z + 0.03 - 0.05 + Math.floor(k / 3) * 0.1];
            m.miudo(px, y + 0.09, pz, [0, 1, 0.2], () => m.fofo([0.036, 0.024, 0.055], [px, y + 0.06, pz], cs[(i + k) % 6], { m: 2, tapa: false }));
          }
        });
      }
    }
  });
  vidro.em(cx - 2.0, F + 1.05, counterZ, 0, () => {
    vidro.mat('liso', 0, { brilho: 0.9 });
    vidro.bloco([1.62, 0.38, 0.5], [0, 0, 0], '#dcecf0', { faces: 'fdec', tapa: false });
  });

  // baleiro de vidro que gira, o caderno de fiado com o lápis e a balança
  const balas = ['#e0443a', '#f2c12e', '#2f8f3a', '#2c63b8', '#f28ab0', '#e87a2a'];
  poe(cx - 0.72, 1.02, counterZ, 0.3, () => {
    m.mat('inox');
    m.cilindro(0.13, 0.13, 0.02, [0, 0, 0], '#c9cdd0', { lados: 12, tapa: false });
    m.cilindro(0.012, 0.012, 0.62, [0, 0, 0], '#c9cdd0', { lados: 5, tapa: false });
    m.torno([[0.03, 0], [0.012, 0.05]], [0, 0.6, 0], '#c8281f', 8);
    for (const [y, r] of [[0.03, 0.15], [0.32, 0.11]] as const) {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * 6.283;
        const [x, z] = [Math.sin(a) * r, Math.cos(a) * r];
        m.mat('comida', 13, { brilho: 0.4 });
        m.miudo(x, y + 0.1, z, [Math.sin(a), 0.4, Math.cos(a)], () => m.cilindro(0.056, 0.056, 0.13, [x, y, z], balas[(i + (y > 0.1 ? 2 : 0)) % 6], { lados: 8, tapa: false }));
        m.mat('inox');
        m.torno([[0.05, 0], [0.05, 0.02], [0.02, 0.035]], [x, y + 0.19, z], '#d8281f', 8);
      }
    }
  });
  vidro.em(cx - 0.72, F + 1.02, counterZ, 0.3, () => {
    vidro.mat('liso', 0, { brilho: 0.9 });
    for (const [y, r] of [[0.03, 0.15], [0.32, 0.11]]) for (let i = 0; i < 4; i++) vidro.cilindro(0.064, 0.064, 0.19, [Math.sin((i / 4) * 6.283) * r, y, Math.cos((i / 4) * 6.283) * r], '#e4f0f2', { lados: 8, tapa: false, tampa: false });
  });
  const notebookPos = v(cx + 0.4, F + 1.06, counterZ + 0.05);
  poe(cx + 0.4, 1.02, counterZ + 0.05, 0.12, () => {
    m.mat('compensado');
    m.bloco([0.31, 0.014, 0.23], [0, 0, 0], '#2c4f9a', { tapa: false });
    m.mat('liso');
    m.bloco([0.145, 0.008, 0.21], [-0.075, 0.014, 0], '#f6f2e2', { tapa: false });
    m.bloco([0.145, 0.008, 0.21], [0.075, 0.014, 0], '#f3eedb', { tapa: false });
    m.soPerto(() => {
      for (let i = 0; i < 9; i++) for (const x of [-0.075, 0.075]) m.bloco([0.11 - ((i * 7) % 5) * 0.012, 0.0005, 0.003], [x, 0.0225, -0.08 + i * 0.02], '#5a6a9a', { faces: 'c', tapa: false });
    });
    m.cano([[0.02, 0.03, 0.1], [0.17, 0.028, 0.02]], 0.005, '#f2b52e', 5);
  });
  poe(cx + 1.3, 1.02, counterZ, 0, () => balanca(m, '#d8362c'));
  // papel de embrulho em rolo e uma pilha de sacolas
  poe(cx + 1.85, 1.02, counterZ - 0.05, 0, () => {
    m.mat('tinta');
    m.em(0, 0.07, 0, 0, () => m.cilindro(0.06, 0.06, 0.36, [0, -0.18, 0], '#c9a878', { lados: 10, fundo: true, tapa: false }), 0, Math.PI / 2);
    m.mat('inox');
    m.bloco([0.4, 0.01, 0.14], [0, 0, 0], '#8f9396', { tapa: false });
  });

  // ---------- prateleiras no fundo ----------
  const ys = [0.32, 0.86, 1.4, 1.94, 2.44];
  poe(cx, 0, zb + 0.45, 0, () => {
    estante(m, 7.4, 0.45, 2.5, ys, 'madeira', '#8a5a34', { divisorias: 3, fundo: '#6f4526' });
    const vãos = [-3.64, -1.83, 0.02, 1.87, 3.64];
    const tipos = [SORTIMENTO.limpeza, SORTIMENTO.graos, SORTIMENTO.mercearia, SORTIMENTO.bebidas];
    ys.slice(0, 4).forEach((y, i) => {
      for (let k = 0; k < 4; k++) {
        // o rádio fica na terceira tábua, na ponta da direita
        const fim = i === 3 && k === 3 ? vãos[k + 1] - 0.62 : vãos[k + 1] - 0.05;
        const t = i === 3 ? (k === 1 ? SORTIMENTO.refris : SORTIMENTO.bebidas) : tipos[(i + (k > 1 ? 1 : 0)) % 3];
        enche(m, t, vãos[k] + 0.05, fim, y + 0.026, 0.06, 11 + i * 17 + k * 5);
        etiquetas(m, vãos[k] + 0.05, vãos[k + 1] - 0.05, y + 0.012, 0.217, 6);
      }
    });
    enche(m, SORTIMENTO.graos, -3.55, 3.5, ys[4] + 0.026, 0.02, 91, 0.3);
  });
  b.physics.addStaticBox([7.4, 2.5, 0.45], [cx, F + 1.25, zb + 0.45]);

  // rádio velho na prateleira tocando forró enquanto está aberta
  const radioPos = v(x1 - 0.8, F + 2.09, zb + 0.5);
  poe(radioPos.x, 1.966, radioPos.z, -0.12, () => radioVelho(m, '#8a5a34'));

  // ---------- parede: calendário, santo, time e as coisas penduradas ----------
  poe(x0 + 0.21, 1.75, -16.4, Math.PI / 2, () => quadro(m, QUADRO.calendario, 0.46, 0.6));
  poe(x0 + 0.21, 1.85, -13.4, Math.PI / 2, () => quadro(m, QUADRO.verdao, 0.62, 0.62));
  poe(x1 - 0.21, 2.1, -16.2, -Math.PI / 2, () => quadro(m, QUADRO.santo, 0.4, 0.5));
  poe(x1 - 0.21, 1.9, -13.2, -Math.PI / 2, () => quadro(m, QUADRO.forro, 0.6, 0.8));
  poe(x1 - 0.21, 2.35, -11.9, -Math.PI / 2, () => {
    m.mat('telas', TELA.relogio);
    m.disco2(0.16, [0, 0, 0.03], '#ffffff', 18);
    m.mat('liso');
    m.em(0, 0, 0, 0, () => m.cilindro(0.165, 0.165, 0.028, [0, 0, 0], '#8f1f18', { lados: 18, tampa: false, tapa: false }), Math.PI / 2);
  });
  // vassouras e rodos encostados no canto, com o preço
  for (let i = 0; i < 4; i++) poe(x0 + 0.36, 0, -13.05 + i * 0.24, Math.PI / 2, () => vassoura(m, ['#c8372d', '#e8d2a0', '#2f6cb5', '#e8c23a'][i], ['#d9b45a', '#c9a04a', '#e2c06a', '#d9b45a'][i]));
  // varal de sandálias, corda, peneira e ratoeira pendurados no teto em cima do balcão
  poe(cx - 0.6, 2.5, counterZ - 0.15, 0, () => {
    m.mat('madeira', 0, { gira: true });
    m.bloco([4.6, 0.035, 0.035], [0, 0.35, 0], '#6b4526', { faces: 'ftdecb', tapa: false });
    m.mat('liso');
    for (const x of [-2.1, 2.1]) m.cano([[x, 0.38, 0], [x, 0.94, 0]], 0.006, '#4a4a48', 4);
    const cs = ['#2c63b8', '#d23a2e', '#1d1d1d', '#2f8f3a', '#f2c12e', '#7a3fa0'];
    for (let i = 0; i < 9; i++) {
      const x = -2 + i * 0.2;
      m.miudo(x, 0.2, 0, [0, 0, 1], () => {
        m.mat('borracha');
        m.cano([[x, 0.35, 0], [x, 0.3, 0.01]], 0.003, '#e8e6df', 3);
        for (const d of [-0.035, 0.035]) m.fofo([0.06, 0.24, 0.022], [x + d, 0.06, d * 0.3], cs[i % 6], { m: 2, quina: 3, tapa: false });
      });
    }
    m.mat('palha');
    m.em(0.35, 0.16, 0.02, 0, () => m.cilindro(0.17, 0.17, 0.05, [0, -0.02, 0], '#e8cf96', { lados: 14, fundo: true, tapa: false }), Math.PI / 2);
    for (let i = 0; i < 3; i++) {
      const pts = Array.from({ length: 13 }, (_, k): [number, number, number] => [0.85 + Math.sin((k / 12) * 6.283) * 0.09, 0.2 + Math.cos((k / 12) * 6.283) * 0.13, 0.02 * i - 0.02]);
      m.cano(pts, 0.011, '#c9a86a', 5);
    }
    m.mat('inox');
    // frigideiras de alumínio pelo cabo
    for (let i = 0; i < 4; i++) {
      const [x, r] = [1.22 + i * 0.28, 0.085 + (i % 3) * 0.014];
      m.bloco([0.022, 0.18, 0.012], [x, 0.17, 0.02], i % 2 ? '#2a2a2c' : '#d9dde0', { faces: 'fde', tapa: false });
      m.em(x, 0.18 - r, -0.005, 0, () => m.cilindro(r, r * 0.86, 0.04, [0, 0, 0], '#e2e5e8', { lados: 14, tapa: false, corTampa: '#c3c9ce' }), Math.PI / 2);
    }
  });

  const radioSound = ctx.audio.loop('radio', radioPos, 0.22, 9);
  let radioWanted = true;
  ctx.needs?.addSource('diversao', radioPos, 6, 6, () => s.open && radioWanted);
  ctx.ix.add({
    name: 'Rádio do Seu Zé',
    pos: radioPos.clone().add(v(0, -0.5, 0.6)),
    radius: 1.4,
    actions: () =>
      s.open
        ? [
            {
              label: radioWanted ? 'Pedir pra baixar o rádio' : 'Pedir pra ligar o rádio',
              run: () => {
                radioWanted = !radioWanted;
                ctx.hud.toast(radioWanted ? 'Seu Zé: "Agora sim, um forrozinho!"' : 'Seu Zé: "Tá certo, desligo. Mas o jogo de domingo eu escuto!"');
              },
            },
          ]
        : [],
  });

  // fardos de arroz empilhados, sacos abertos, garrafões e engradados
  for (let i = 0; i < 5; i++) poe(x0 + 0.6, i * 0.25, -10.2 + (i % 2) * 0.05, Math.PI / 2, () => sacoDeitado(m, 0.44, 0.27, 0.62, i % 2 ? '#efe6cf' : '#e2d6b8', i % 2 ? PACOTE.feijao : PACOTE.arroz));
  b.physics.addStaticBox([0.6, 1.3, 0.45], [x0 + 0.6, F + 0.65, -10.2]);
  for (let i = 0; i < 3; i++) poe(x0 + 0.5 + i * 0.32, 0, -11.2, i, () => garrafao(m));
  for (let i = 0; i < 3; i++) b.physics.addStaticCylinder(0.14, 0.45, [x0 + 0.5 + i * 0.32, F + 0.23, -11.2]);
  [COMIDA.feijao, COMIDA.arroz, COMIDA.farofa].forEach((c, i) => {
    poe(x0 + 0.47 + i * 0.52, 0, counterZ + 0.62, 0, () => sacoAberto(m, 0.22, 0.52, ['#cdb488', '#dccba4', '#c4a878'][i], c));
    b.physics.addStaticCylinder(0.22, 0.52, [x0 + 0.47 + i * 0.52, F + 0.26, counterZ + 0.62]);
  });
  for (let i = 0; i < 4; i++) poe(x1 - 0.48, i * 0.29, -12.2, Math.PI / 2 + (i % 2) * 0.06, () => engradado(m, i % 2 ? '#b8483c' : '#c99a3a', i === 3));
  b.physics.addStaticBox([0.5, 1.2, 0.36], [x1 - 0.48, F + 0.6, -12.2]);
  const prod = (id: string) => bodegaData.produtos.find((p) => p.id === id)!;
  quickBuy(ctx, 'Sacos de arroz e feijão', v(x0 + 1.1, F + 0.9, -10.2), [{ ...prod('arroz'), label: 'Pesar 1 kg de arroz' }, { ...prod('feijao'), label: 'Pesar 1 kg de feijão' }], () => s.open, 'Seu Zé');
  quickBuy(ctx, 'Água mineral', v(x0 + 1.0, F + 0.7, -11.4), [{ ...prod('agua'), label: 'Pegar uma água' }], () => s.open, 'Seu Zé');

  // ---------- freezer de picolé (a tampa abre) ----------
  const fz = v(x1 - 1.0, F, -10.4);
  poe(fz.x, 0, fz.z, 0, () => {
    freezer(m, 1.4, 0.7, 0.9, '#f4f3ee');
    for (let i = 0; i < 24; i++) {
      const [x, z] = [-0.56 + (i % 8) * 0.16, -0.2 + Math.floor(i / 8) * 0.2];
      m.miudo(x, 0.68, z, [0, 1, 0], () => {
        m.mat('liso', 0, { brilho: 0.4 });
        m.fofo([0.075, 0.035, 0.17], [x, 0.61 + ((i * 7) % 3) * 0.012, z], ['#f2c12e', '#e0443a', '#8a4b2a', '#8fd06a', '#f28ab0'][(i * 3) % 5], { m: 2, tapa: false });
      });
    }
  });
  b.physics.addStaticBox([1.4, 0.9, 0.7], [fz.x, F + 0.45, fz.z]);
  const lid = s.sala.movel([fz.x, F + 0.9, fz.z - 0.35], (t) => {
    t.mat('liso', 0, { brilho: 0.4 });
    t.bloco([1.42, 0.05, 0.72], [0, 0.005, 0.36], '#eef1f1', { faces: 'ftdecb' });
    t.mat('liso');
    t.bloco([0.3, 0.03, 0.03], [0, 0.02, 0.735], '#8f9396', { faces: 'ftdecb' });
  });
  b.scene.add(lid);
  const picole = bodegaData.produtos.find((p) => p.id === 'picole')!;
  let lidOpen = 0;
  let lidTimer = 0;

  // ventilador de teto
  const fan = new CeilingFan(ctx, v(cx, s.H - 0.4, -12), () => s.open);
  fanSwitch(ctx, v(x0 + 0.11, F + 1.4, -12.6), Math.PI / 2, [fan], () => s.open);
  // balança: dá para se pesar
  ctx.ix.add({
    name: 'Balança',
    pos: v(cx + 1.3, F + 1.25, counterZ + 0.4),
    radius: 1.2,
    actions: () =>
      s.open
        ? [
            {
              label: 'Pedir pra se pesar',
              run: () => {
                const kg = 64 + Math.round(((ctx.needs?.fome ?? 60) - 50) / 12);
                ctx.hud.toast(`Seu Zé: "Sobe aqui na balança grande... ${kg} quilos! Tá ${kg < 63 ? 'magrinho, come mais' : 'no ponto'}!"`);
              },
            },
          ]
        : [],
  });

  // ---------- Seu Zé ----------
  const ze = new CharacterModel({
    skin: '#9a6a46',
    hair: '#cfcfcf',
    belly: true,
    mustache: true,
    idosa: true,
    corte: 'careca',
    rosto: 3,
    outfit: { name: 'Seu Zé', shirt: '#f2f2ee', stripe: '#d8d8d0', shorts: '#5a4a3a', cap: null, sandal: '#3b2616', estampa: 'botoes' },
  });
  const zeHome = v(cx - 0.6, F, counterZ - 0.85);
  ze.group.position.copy(zeHome);
  const dono: Atendente = { o: { pos: zeHome, jeito: 'atende' }, manda: null };
  s.pessoas.push(dono);
  b.scene.add(ze.group);

  const products = bodegaData.produtos;
  const names = Object.fromEntries(products.map((p) => [p.id, p.nome]));
  const overdue = () => {
    const since = wallet.debtSince.get('bodega');
    return wallet.debt('bodega') > 0 && since !== undefined && ctx.clock.day - since > FIADO_PRAZO ? since : null;
  };
  const fiadoBlock = () => {
    const since = overdue();
    const fama = (ctx as { crime?: { semFiado: string } }).crime?.semFiado;
    if (since === null) return fama ? `Seu Zé: ${fama}` : null;
    return `Seu Zé: "Macho, tu tá devendo desde ${ctx.clock.dateOf(since)}. Paga primeiro, visse?"`;
  };
  const hello = () => {
    const g = greeting(ctx.clock.hour);
    const d = wallet.debt('bodega');
    if (overdue() !== null) return `${g}! Ó, o caderno tá cobrando: ${brl(d)} atrasado.`;
    if (d > 0) return `${g}, macho! Tu tá com ${brl(d)} no caderno. Vai querer o quê?`;
    if (ctx.clock.weekday === 0) return `${g}! Hoje é domingo, fecho meio-dia, viu?`;
    return `${g}, macho! Vai querer o quê?`;
  };
  let talk = Math.floor(Math.random() * bodegaData.falas.length);

  ctx.ix.add({
    name: 'Seu Zé',
    pos: v(cx - 0.6, F + 1.3, counterZ),
    radius: 2.0,
    actions: () => {
      if (!s.open) return [];
      return [
        {
          label: 'Comprar',
          run: () => {
            ctx.panel.open({
              title: 'BODEGA DO SEU ZÉ',
              seller: 'Seu Zé',
              greeting: hello(),
              placeId: 'bodega',
              products: products.map((p) => (p.id.startsWith('credito') ? p : { ...p, preco: ctx.amizade?.preco('ze', p.preco) ?? p.preco })),
              wallet,
              fiadoLimit: bodegaData.limiteFiado * (ctx.amizade?.amigo('ze', 80) ? 2 : 1),
              fiadoBlock: fiadoBlock(),
              today: ctx.clock.day,
              names,
              onBuy: (_p, fiado) => ctx.audio.oneShot(fiado ? 'click' : 'drink', ze.group.position),
            });
          },
        },
        {
          label: 'Conversar',
          run: () => {
            const papo = () => {
              const lines = bodegaData.falas;
              const h = ctx.needs && ctx.needs.higiene < 25 ? ' ...Ôxe, que catinga! Vai tomar um banho, macho!' : '';
              ctx.hud.toast(`Seu Zé: "${comenta(ctx, 'loja', 0.4) ?? lines[talk++ % lines.length]}"${h}`);
              ctx.needs?.add('diversao', 4);
            };
            if (ctx.amizade) ctx.amizade.menu('ze', papo);
            else papo();
          },
        },
      ];
    },
  });

  ctx.ix.add({
    name: 'Caderno de fiado',
    pos: notebookPos.clone().add(v(0, 0.1, 0.3)),
    radius: 1.2,
    actions: () =>
      s.open
        ? [
            {
              label: 'Olhar o caderno',
              run: () => {
                const d = wallet.debt('bodega');
                const since = wallet.debtSince.get('bodega');
                if (!d || since === undefined) {
                  ctx.hud.toast('Seu nome não tá no caderno. Ficha limpa com o Seu Zé!');
                  return;
                }
                const late = ctx.clock.day - since > FIADO_PRAZO;
                const due = ctx.clock.dateOf(since + FIADO_PRAZO);
                ctx.hud.toast(`Caderno: você deve ${brl(d)} desde ${ctx.clock.dateOf(since)}. ${late ? 'ATRASADO! Sem fiado até pagar.' : `Prazo: ${due}.`} (limite ${brl(bodegaData.limiteFiado)})`);
              },
            },
          ]
        : [],
  });

  ctx.ix.add({
    name: 'Freezer de picolé',
    pos: v(fz.x, F + 1.0, fz.z),
    radius: 1.3,
    actions: () => {
      if (!s.open) return [];
      return [
        {
          label: `Pegar picolé (${brl(picole.preco)})`,
          run: () => {
            lidTimer = 2.5;
            if (!wallet.pay(picole.preco)) {
              ctx.hud.toast('Sem dinheiro para o picolé. Pode pedir pro Seu Zé botar no caderno.');
              return;
            }
            wallet.addItem('picole');
            ctx.audio.oneShot('click', fz);
            ctx.hud.toast(`Você pegou um picolé de cajá e deixou ${brl(picole.preco)} no balcão. Seu Zé: "Tá certo!"`);
          },
        },
        {
          label: 'Pegar e botar no fiado',
          run: () => {
            lidTimer = 2.5;
            const block = fiadoBlock();
            if (block) return ctx.hud.toast(block);
            if (wallet.debt('bodega') + picole.preco > bodegaData.limiteFiado) return ctx.hud.toast('Seu Zé: "O caderno tá cheio, macho. Paga um pouco primeiro."');
            wallet.addDebt('bodega', picole.preco, ctx.clock.day);
            wallet.addItem('picole');
            ctx.hud.toast('Seu Zé: "Pode levar, eu anoto aqui."');
          },
        },
      ];
    },
  });

  let t = 0;
  let radioOn = false;
  ctx.ix.onUpdate((dt) => {
    t += dt;
    // tampa do freezer
    lidTimer = Math.max(0, lidTimer - dt);
    lidOpen += THREE.MathUtils.clamp((lidTimer > 0 ? 1 : 0) - lidOpen, -dt * 3, dt * 3);
    lid.rotation.x = -lidOpen * 1.2;
    // rádio
    if ((s.open && radioWanted) !== radioOn) {
      radioOn = s.open && radioWanted;
      ctx.audio.setOn(radioSound, radioOn);
    }
    // Seu Zé olha para o jogador quando ele chega perto
    ze.group.visible = s.open;
    if (!s.open) return;
    if (dono.manda) return dono.manda(ze, dt);
    ze.idle(t);
    const p = ctx.player.feet();
    const dx = p.x - zeHome.x;
    const dz = p.z - zeHome.z;
    const target = Math.hypot(dx, dz) < 6 ? THREE.MathUtils.clamp(Math.atan2(dx, dz), -1.1, 1.1) : 0;
    ze.group.rotation.y += (target - ze.group.rotation.y) * Math.min(1, dt * 4);
  });

  return s;
}
