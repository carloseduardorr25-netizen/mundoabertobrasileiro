import * as THREE from 'three';
import { shower } from '../interaction/props';
import { arvore } from '../escola/moveis';
import { churrasqueira } from '../world/dentro/comercio';
import type { Cor } from '../world/dentro/molde';
import { PANO, cadeiraPlastica, mesaPlastica } from '../world/dentro/moveis';
import type { Material } from '../world/dentro/texturas';
import type { Planta } from '../world/servicos/Planta';
import { Predio, type Ala, type Janela, type Passagem, type Plano } from '../world/servicos/Predio';
import type { Tipo } from '../world/servicos/plantas';
import { Corretor } from './Corretor';
import { TINTAS, casaDoServico, type IdCasa } from './dados';
import { SalvoDaCasa, type Imoveis } from './Imoveis';
import { Mobilia } from './mobilia';
import { vagasDaGaragem } from './garagem';

const PI = Math.PI;
type Alas = Record<string, Ala>;
type Pas = Passagem<string>;
const P = (a: string, b: string, eixo: 'x' | 'z', p: number, a0: number, a1: number, o: { h?: number; y?: number; porta?: boolean } = {}): Pas => ({ a, b, eixo, p, a0, a1, h: o.h ?? 2.1, y: o.y, porta: o.porta ?? true });

const FORRO: [Material, Cor] = ['tinta', '#fbf8f0'];
/** Barra de baixo, filete e a cor de cima. */
const barra = (baixo: Cor, cima: Cor, filete: Cor = '#ffffff'): Ala['paredes'] => [{ ate: 1.0, mat: 'tinta', cor: baixo }, { ate: 1.03, mat: 'liso', cor: filete }, { mat: 'tinta', cor: cima }];
const azulejo = (ate: number, cor: Cor, faixa: Cor, cima: Cor): Ala['paredes'] => [{ ate, mat: 'azulejo', cor }, { ate: ate + 0.1, mat: 'azulejo', cor: faixa }, { mat: 'tinta', cor: cima }];
const comodo = (nome: string, r: Ala['r'], piso: [Material, Cor], paredes: Ala['paredes'], mais: Partial<Ala> = {}): Ala => ({ nome, r, H: 2.75, piso, paredes, teto: FORRO, luzes: [1, 1], forca: 3.2, claro: 0.7, passo: 0.55, rodape: '#7a5a3c', lampada: '#fff6e6', ...mais });
const banho = (r: Ala['r'], faixa: Cor, mais: Partial<Ala> = {}): Ala => comodo('Banheiro', r, ['ceramica', '#dfe8ea'], azulejo(1.7, '#ffffff', faixa, '#f1f5f4'), { rodape: undefined, ...mais });

/** Uma casa: a planta, quem manda nela e o que o corretor fala em cada cômodo. */
interface Desenho {
  alas: Alas;
  passagens: Pas[];
  janelas: Janela<string>[];
  tanque?: Plano<string>['tanque'];
  entrada: string;
  ja: string[];
  padrao: string;
  porta: Cor;
  caixilho: Cor;
  /** Para onde olha a janela da frente. */
  vista?: { olho: number; longe: number };
  /** Os cômodos que dá para pintar. */
  pinta: [string, string][];
  falas: Record<string, string>;
  mobilia: (M: Mobilia<string>, im: Imoveis) => void;
}

const quitinete = (): Desenho => ({
  alas: {
    escada: comodo('Escada', [-0.65, -6.2, 0.65, 0], ['granilite', '#cfc6b4'], barra('#7a8a6a', '#f2eeda'), { H: 5.65, passo: 0.6, forca: 2.6 }),
    sala: comodo('Quarto e sala', [0.85, -6.2, 6.65, 0], ['madeira', '#b98a5c'], barra('#c98a4a', '#fbeed2'), { y: 2.9, luzes: [2, 1] }),
    cozinha: comodo('Cozinha', [3.85, -8.9, 6.65, -6.4], ['ceramica', '#e9dcc4'], azulejo(1.5, '#ffffff', '#d9a84a', '#f6efd9'), { y: 2.9, rodape: undefined }),
    banho: banho([0.85, -9.8, 3.65, -6.4], '#4a95a0', { y: 2.9 }),
  },
  passagens: [P('escada', 'sala', 'x', 0.75, -6.05, -5.2, { y: 2.9 }), P('sala', 'cozinha', 'z', -6.3, 4.2, 6.3, { y: 2.9, porta: false }), P('sala', 'banho', 'z', -6.3, 1.15, 1.95, { y: 2.9 })],
  janelas: [['sala', 'sul', 1.7, 3.6, 0.95, 2.2], ['sala', 'sul', 4.0, 5.9, 0.95, 2.2], ['cozinha', 'leste', -8.3, -7.3, 1.2, 2.0]],
  entrada: 'escada', ja: ['escada'], padrao: 'escada', porta: '#8a5a34', caixilho: '#efe6d2',
  vista: { olho: 4.4, longe: 15 },
  pinta: [['sala', 'quarto e sala'], ['escada', 'escada']],
  falas: { escada: 'Cuidado com o degrau. Aqui embaixo é a loja, ninguém te aperreia de noite.', sala: 'Olha essa janela: a avenida todinha! Quarto e sala num lugar só, fácil de limpar.', cozinha: 'Cozinha arrumadinha, com janela. Fogão e geladeira ficam.', banho: 'Chuveiro elétrico e tanque. O varal já tá no lugar.' },
  mobilia: (M, im) => {
    M.escada('escada', -0.65, 0.65, -0.9, -5.0, -6.2, 2.9, '#b9b2a6', '#c98a4a');
    M.luz('escada', 'oeste', -0.4);
    M.luz('sala', 'oeste', -4.75);
    M.luz('cozinha', 'oeste', -6.9);
    M.luz('banho', 'sul', 2.3);
    M.em('sala', () => {
      M.sala(2.4, -0.5, 'sul', 3.05, -5.93, 'norte', 1.9);
      M.cama(5.6, -4.05, 'leste', 1);
      M.criado(6.42, -2.75, 'leste');
      M.som(6.4, -1.75, 'leste');
      M.armario(1.2, -3.55, 'oeste');
      M.tapete(2.9, -2.6, 1.9, 1.35);
      M.quadro('quadro1', 3.05, -6.195, 'norte', 1.75);
      M.quadro('quadro2', 6.645, -4.05, 'leste', 1.75);
      M.cortina('sala', 'sul', 4.95, 1.9, 1.57, 1.25, PANO.cortina);
      M.vaso(4.0, -0.35, 0.8);
      M.entrada(0.855, -2.35, 'oeste', salasQuePintam('quitinete'), [1.4, -5.1], [5.0, -8.9], im.m.papel);
      M.chinelo(4.3, -3.3, 1.2);
    });
    M.em('cozinha', () => {
      M.cozinha(3.88, -8.9);
      M.filtro(4.12, -7.35, 'oeste');
      M.quadro('quadro3', 6.645, -6.85, 'leste', 1.75);
      M.miudos(6.45, -6.65);
    });
    M.banheiro('banho');
  },
});

const morro = (): Desenho => ({
  alas: {
    sala: comodo('Sala', [-2.9, -4.6, 2.9, 0], ['vermelhao', '#a63a26'], barra('#3f8f86', '#eaf2e4'), { luzes: [2, 1] }),
    cozinha: comodo('Cozinha', [-2.9, -8.0, -0.1, -4.8], ['ceramica', '#dccfb8'], azulejo(1.4, '#ffffff', '#3f8f86', '#f4f1df'), { rodape: undefined }),
    quarto: comodo('Quarto', [0.1, -8.4, 3.9, -4.8], ['caquinho', '#c4562f'], barra('#8a6aa8', '#efe6f4')),
    banho: banho([0.1, -12.0, 2.9, -8.6], '#3f8f86'),
  },
  passagens: [P('sala', 'cozinha', 'z', -4.7, -1.5, -0.5, { porta: false }), P('sala', 'quarto', 'z', -4.7, 0.5, 1.35), P('quarto', 'banho', 'z', -8.5, 0.45, 1.25)],
  janelas: [['sala', 'sul', 1.0, 2.5, 0.95, 2.05], ['cozinha', 'oeste', -6.9, -5.8, 1.15, 2.0], ['quarto', 'leste', -7.6, -6.3, 1.0, 2.05]],
  entrada: 'sala', ja: ['sala', 'cozinha'], padrao: 'sala', porta: '#7a4a2a', caixilho: '#e8dcc0',
  vista: { olho: 1.6, longe: 14 },
  pinta: [['sala', 'sala'], ['quarto', 'quarto']],
  falas: { sala: 'Sala fresquinha, com piso de vermelhão que nunca se acaba. A escada da parede vai para a laje.', cozinha: 'Cozinha de azulejo até o meio, e o filtro de barro vai junto.', quarto: 'Quarto grande, com o banheiro dentro. Isso é suíte, viu?', banho: 'Tanque, varal e chuveiro quente. Tá tudo funcionando.' },
  mobilia: (M, im) => {
    const { p } = M;
    M.luz('sala', 'sul', -0.75);
    M.luz('cozinha', 'leste', -5.2);
    M.luz('quarto', 'sul', 1.65);
    M.luz('banho', 'sul', 1.55);
    M.em('sala', () => {
      const { m } = p;
      M.sala(2.45, -2.6, 'leste', -2.62, -1.7, 'oeste');
      M.som(-1.9, -0.32, 'sul');
      M.tapete(0.2, -2.5, 1.9, 1.35);
      M.quadro('quadro1', 2.895, -2.6, 'leste', 1.75);
      M.cortina('sala', 'sul', 1.75, 1.5, 1.5, 1.1, PANO.chita);
      M.vaso(2.6, -4.25);
      M.entrada(-0.85, -0.005, 'sul', salasQuePintam('morro'), [0.1, -0.75], [-0.6, -8.0], im.m.papel);
      // a escada de ferro da laje
      p.poe(-2.72, -3.7, PI / 2, () => {
        m.mat('inox');
        for (const s of [-1, 1]) m.cano([[s * 0.24, 0, 0.1], [s * 0.24, 2.75, -0.08]], 0.022, '#5a6a5f', 6);
        for (let i = 0; i < 9; i++) m.cano([[-0.24, 0.28 + i * 0.29, 0.082 - i * 0.019], [0.24, 0.28 + i * 0.29, 0.082 - i * 0.019]], 0.016, '#6f8075', 5);
        m.mat('madeira');
        m.bloco([0.74, 0.03, 0.62], [0, 2.71, 0.1], '#6f4526', { faces: 'ftdeb', tapa: false });
      });
      p.solido(0.5, 2.6, 0.14, -2.76, -3.7, PI / 2);
      p.ponto('Escada da laje', -2.4, 1.2, -3.7, 1.1, () => [{ label: 'Subir para a laje', run: () => im.sobeNaLaje() }]);
    });
    M.em('cozinha', () => {
      M.cozinha(-2.88, -8.0, '#d8e8d8');
      M.mesa(-2.4, -5.35, 0.75, ['sul']);
      M.filtro(-0.36, -5.75, 'leste');
      M.quadro('quadro3', -0.105, -6.6, 'leste', 1.75);
      M.botijao(-0.4, -6.35);
    });
    M.em('quarto', () => {
      M.cama(2.85, -6.95, 'leste', 1);
      M.criado(3.67, -8.12, 'leste');
      M.armario(2.7, -5.13, 'sul');
      M.quadro('quadro2', 0.105, -6.6, 'oeste', 1.7);
      M.chinelo(1.6, -6.4, 1.3);
    });
    M.banheiro('banho');
  },
});

const quintal = (): Desenho => ({
  alas: {
    sala: comodo('Sala', [-2.9, -4.8, 3.1, 0], ['hidraulico', '#ffffff'], barra('#c56a3a', '#fdf0dc'), { luzes: [2, 1] }),
    garagem: comodo('Garagem', [3.3, -6.2, 7.0, 0], ['granilite', '#b9b2a4'], barra('#8a8f8a', '#eceae0'), { luzes: [1, 2], lampada: '#f4f8ff' }),
    quarto: comodo('Quarto', [-7.3, -4.8, -3.1, 0], ['madeira', '#a8784c'], barra('#4a7fb0', '#dcebf4')),
    banho: banho([-7.3, -8.6, -4.4, -5.0], '#c56a3a'),
    cozinha: comodo('Cozinha', [-2.9, -8.6, 1.1, -5.0], ['ceramica', '#ead9bb'], azulejo(1.5, '#ffffff', '#e08a3a', '#fbf1d8'), { rodape: undefined, luzes: [1, 1] }),
    varanda: comodo('Varanda', [-2.9, -11.4, 7.0, -8.8], ['vermelhao', '#a63a26'], barra('#c56a3a', '#fdf0dc'), { teto: ['madeira', '#8a5a34'], luzes: [2, 1], claro: 0.3 }),
    quintal: { nome: 'Quintal', r: [-7.3, -22, 7.0, -11.6], H: 2.35, piso: ['tecido', '#7f9450'], paredes: [{ ate: 0.4, mat: 'tinta', cor: '#8a7a62' }, { mat: 'tinta', cor: '#e2cfa6' }], teto: null, luzes: [0, 0], passo: 0.7 },
  },
  passagens: [
    P('sala', 'garagem', 'x', 3.2, -4.6, -3.75), P('sala', 'quarto', 'x', -3.0, -4.6, -3.75), P('sala', 'cozinha', 'z', -4.9, -1.9, -0.2, { porta: false }), P('quarto', 'banho', 'z', -4.9, -6.95, -6.15),
    P('cozinha', 'varanda', 'z', -8.7, 0.1, 0.95), P('varanda', 'quintal', 'z', -11.5, -2.7, 1.9, { h: 2.25, porta: false }), P('varanda', 'quintal', 'z', -11.5, 2.3, 6.8, { h: 2.25, porta: false }),
  ],
  janelas: [['sala', 'sul', 1.1, 2.7, 0.95, 2.05], ['quarto', 'sul', -6.2, -4.4, 0.95, 2.05], ['garagem', 'sul', 3.7, 6.6, 0.05, 2.2]],
  entrada: 'sala', ja: ['sala', 'cozinha'], padrao: 'sala', porta: '#6f4526', caixilho: '#f4eee0',
  vista: { olho: 1.6, longe: 12 },
  pinta: [['sala', 'sala'], ['quarto', 'quarto'], ['varanda', 'varanda']],
  falas: { sala: 'Piso de ladrilho original, do tempo da minha avó. Casa de família.', garagem: 'Garagem coberta: carro na sombra dura o dobro.', quarto: 'Quarto que pega o vento da lagoa. Dorme-se bem demais.', banho: 'Banheiro grande, com tanque.', cozinha: 'Cozinha que dá na varanda. Café aqui de tardinha...', varanda: 'E a rede? Fica! Deita aí para experimentar.', quintal: 'Agora diga: tem preço uma mangueira dessa no quintal?' },
  mobilia: (M, im) => {
    const { p } = M;
    M.luz('sala', 'sul', 0.75);
    M.luz('garagem', 'oeste', -3.4);
    M.luz('quarto', 'leste', -3.4);
    M.luz('cozinha', 'oeste', -5.4);
    M.luz('banho', 'sul', -5.85);
    M.luz('varanda', 'sul', 2.1);
    M.em('sala', () => {
      M.sala(2.65, -1.9, 'leste', -2.62, -1.9, 'oeste');
      M.som(-1.9, -0.32, 'sul');
      M.tapete(0.2, -2.3, 2.2, 1.6);
      M.quadro('quadro1', 3.095, -1.9, 'leste', 1.75);
      M.cortina('sala', 'sul', 1.9, 1.6, 1.5, 1.1, PANO.cortina);
      M.vaso(2.75, -0.4);
      M.entrada(1.6, -4.795, 'norte', salasQuePintam('quintal'), [0.1, -0.75], [2.1, -4.8], im.m.papel);
    });
    M.em('quarto', () => {
      M.cama(-6.25, -2.2, 'oeste', -1);
      M.criado(-7.05, -0.95, 'oeste');
      M.armario(-3.85, -0.33, 'sul');
      M.quadro('quadro2', -7.295, -2.2, 'oeste', 1.75);
      M.cortina('quarto', 'sul', -5.3, 1.8, 1.5, 1.1, PANO.chita);
      M.chinelo(-4.9, -2.4, 1.3);
    });
    M.em('cozinha', () => {
      M.cozinha(-2.88, -8.6, '#f4dcc0');
      M.mesa(-1.9, -6.1, 1.1, ['sul', 'leste']);
      M.filtro(0.84, -5.5, 'leste');
      M.quadro('quadro3', 1.095, -7.0, 'leste', 1.75);
      M.botijao(0.75, -6.3);
    });
    M.banheiro('banho');
    M.em('varanda', () => {
      const { m } = p;
      M.rede(3.2, 6.2, -10.1, PANO.listra, true);
      M.balanco(-2.1, -9.7, 0.6, '#c8372d');
      M.vaso(1.35, -9.15, 1.0);
      M.vaso(-2.5, -11.05, 0.8);
      p.movel(-0.9, -10.9, 0, [0.96, 0.9, 0.42], () => churrasqueira(m));
      p.ponto('Churrasqueira', -0.9, 1, -10.4, 1.2, () => im.acoesDoChurrasco());
    });
    M.em('quintal', () => mangueira(p, im));
    vagasDaGaragem(M, 'garagem', [[5.15, -3.1]], im);
  },
});

const praia = (): Desenho => ({
  alas: {
    varandao: comodo('Varandão', [-5.4, -3.0, 5.4, 0], ['madeira', '#b98d62'], barra('#3a8fb0', '#f4faf8'), { teto: ['madeira', '#c9a67a'], luzes: [2, 1], claro: 0.34 }),
    sala: comodo('Sala', [-5.4, -8.6, 0.9, -3.2], ['ceramica', '#f0e8d8'], barra('#58b0bc', '#f1f8f4'), { luzes: [2, 1], claro: 0.24 }),
    cozinha: comodo('Cozinha', [1.1, -8.6, 5.4, -5.2], ['ceramica', '#f0e8d8'], azulejo(1.5, '#ffffff', '#3a8fb0', '#f4faf8'), { rodape: undefined }),
    quarto: comodo('Quarto', [-5.4, -12.8, -1.3, -8.8], ['madeira', '#c09468'], barra('#e0a86a', '#fdf4e2'), { claro: 0.22 }),
    banho: banho([-1.1, -12.3, 1.8, -8.8], '#3a8fb0'),
    areia: { nome: 'Areia', r: [5.6, -16, 17, 0], H: 1.25, piso: ['tinta', '#ecd9ac'], paredes: [{ mat: 'madeira', cor: '#c9a67a' }], teto: null, luzes: [0, 0], passo: 0.7 },
  },
  passagens: [P('varandao', 'sala', 'z', -3.1, -4.0, -0.8, { h: 2.2, porta: false }), P('varandao', 'areia', 'x', 5.5, -2.6, -0.8, { h: 2.2, porta: false }), P('sala', 'cozinha', 'x', 1.0, -7.4, -5.4, { h: 2.2, porta: false }), P('sala', 'quarto', 'z', -8.7, -2.4, -1.55), P('sala', 'banho', 'z', -8.7, -0.75, 0.1)],
  janelas: [['varandao', 'sul', -5.2, -0.9, 0.9, 2.45], ['varandao', 'sul', 0.9, 5.2, 0.9, 2.45], ['quarto', 'oeste', -11.6, -10.0, 0.95, 2.1], ['cozinha', 'leste', -7.6, -6.2, 1.15, 2.05]],
  entrada: 'varandao', ja: ['varandao', 'sala'], padrao: 'varandao', porta: '#e8e2d0', caixilho: '#ffffff',
  vista: { olho: 1.7, longe: 26 },
  pinta: [['varandao', 'varandão'], ['sala', 'sala'], ['quarto', 'quarto']],
  falas: { varandao: 'Escuta... é o mar! Esse varandão aqui é o melhor lugar da casa.', sala: 'Sala aberta, que o vento atravessa. Nem precisa de ventilador.', cozinha: 'Cozinha grande, para tratar o peixe que acabou de chegar.', quarto: 'Acordar aqui, com cheiro de maresia, muda a vida do sujeito.', banho: 'Banheiro novo, todo azulejado.', areia: 'E aqui, ó: pé na areia! O chuveiro de fora é para não levar areia para dentro.' },
  mobilia: (M, im) => {
    const { p } = M;
    M.luz('varandao', 'norte', 0.4);
    M.luz('sala', 'sul', -0.4);
    M.luz('cozinha', 'sul', 1.6);
    M.luz('quarto', 'sul', -2.75);
    M.luz('banho', 'sul', 0.45);
    M.em('varandao', () => {
      const { m } = p;
      M.rede(1.6, 4.6, -1.9, PANO.azul, true);
      M.balanco(-4.4, -1.2, 0.3, '#3a8fb0');
      p.movel(-2.6, -0.9, 0, [0.72, 0.72, 0.72], () => mesaPlastica(m, '#f4f4f0'));
      p.poe(-1.85, -0.9, -PI / 2, () => cadeiraPlastica(m, '#f4f4f0'));
      p.assento('Cadeira da varanda', -1.85, 0.45, -0.9, -PI / 2, () => []);
      M.vaso(-5.05, -2.65, 1.1);
      M.vaso(5.0, -0.4, 1.0);
      M.entrada(1.2, -2.995, 'norte', salasQuePintam('praia'), [0.1, -0.75], [2.0, -3.0], im.m.papel);
    });
    M.em('sala', () => {
      M.sala(-4.95, -5.8, 'oeste', 0.65, -4.4, 'leste', 2.2);
      M.som(-2.95, -8.35, 'norte');
      M.tapete(-2.4, -5.8, 2.4, 1.7, PANO.esteira);
      M.quadro('quadro1', -5.395, -5.8, 'oeste', 1.75);
      M.vaso(-5.05, -8.2, 1.1);
    });
    M.em('cozinha', () => {
      M.cozinha(2.6, -8.6, '#cfe6ee');
      M.mesa(3.9, -5.75, 1.2, ['norte', 'oeste']);
      M.filtro(1.75, -8.25, 'norte');
      M.quadro('quadro3', 2.6, -5.205, 'sul', 1.75);
      M.botijao(5.1, -7.9);
    });
    M.em('quarto', () => {
      M.cama(-3.6, -11.75, 'norte', 1);
      M.criado(-4.95, -12.55, 'norte');
      M.armario(-4.35, -9.13, 'sul');
      M.quadro('quadro2', -3.6, -12.795, 'norte', 1.8);
      M.cortina('quarto', 'oeste', -10.8, 1.6, 1.52, 1.15, PANO.azul);
      M.chinelo(-2.3, -10.6, 0.4);
    });
    M.banheiro('banho');
    M.em('areia', () => peNaAreia(M));
  },
});

const luxo = (): Desenho => {
  const Y = 3.1;
  return {
    alas: {
      galeria: comodo('Corredor de cima', [-1.0, -6.4, 5.0, -4.8], ['madeira', '#8a5a38'], barra('#b9a88a', '#f7f1e2'), { y: Y, luzes: [2, 1] }),
      suite: comodo('Suíte', [-1.0, -4.6, 5.0, 0], ['madeira', '#8a5a38'], barra('#6f8a9a', '#edf2f4'), { y: Y, luzes: [2, 1], claro: 0.22 }),
      quarto2: comodo('Quarto de visita', [-6.0, -6.4, -1.2, 0], ['madeira', '#8a5a38'], barra('#9a7a5a', '#f6ecd9'), { y: Y, luzes: [1, 2], claro: 0.22 }),
      banho: banho([-1.0, -10.2, 1.9, -6.6], '#2f3f4f', { y: Y }),
      sala: comodo('Sala', [-5.0, -8.0, 5.0, 0], ['granito', '#d9d2c4'], [{ ate: 0.12, mat: 'madeira', cor: '#7a4a28' }, { mat: 'tinta', cor: '#f7f1e2' }], { H: 2.9, luzes: [3, 2], forca: 3, claro: 0.7, passo: 0.6 }),
      escada: comodo('Escada', [5.2, -6.4, 6.5, 0], ['granito', '#d9d2c4'], [{ mat: 'tinta', cor: '#efe6d2' }], { H: 5.85, forca: 2.8, passo: 0.6 }),
      cozinha: comodo('Cozinha', [-5.0, -12.0, 1.7, -8.2], ['ceramica', '#e6e0d4'], azulejo(1.6, '#f4f6f4', '#2f3f4f', '#f7f4ea'), { H: 2.9, rodape: undefined, luzes: [2, 1] }),
      garagem: comodo('Garagem', [-13.6, -9.6, -5.2, 0], ['granilite', '#a9a69c'], barra('#5a6066', '#e9e8e2'), { H: 2.9, luzes: [3, 2], lampada: '#f4f8ff' }),
      piscina: { nome: 'Piscina', r: [1.9, -21, 14, -8.2], H: 2.5, piso: ['ceramica', '#e6d8bc'], paredes: [{ ate: 0.5, mat: 'azulejo', cor: '#cfc0a0' }, { mat: 'tinta', cor: '#f4ecd8' }], teto: null, luzes: [0, 0], passo: 0.8 },
    },
    passagens: [
      P('sala', 'escada', 'x', 5.1, -0.95, -0.05, { porta: false, h: 2.2 }), P('escada', 'galeria', 'x', 5.1, -6.2, -5.3, { y: Y, porta: false, h: 2.2 }),
      P('galeria', 'suite', 'z', -4.7, 0.3, 1.15, { y: Y }), P('galeria', 'quarto2', 'x', -1.1, -6.2, -5.35, { y: Y }), P('galeria', 'banho', 'z', -6.5, -0.7, 0.1, { y: Y }),
      P('sala', 'garagem', 'x', -5.1, -7.7, -6.85), P('sala', 'cozinha', 'z', -8.1, -3.6, -0.6, { porta: false, h: 2.3 }), P('sala', 'piscina', 'z', -8.1, 2.2, 4.7, { porta: false, h: 2.4 }),
    ],
    janelas: [['sala', 'sul', 1.2, 4.6, 0.6, 2.4], ['sala', 'sul', -4.6, -1.2, 0.6, 2.4], ['suite', 'sul', 0.4, 4.2, 0.9, 2.3], ['quarto2', 'sul', -5.4, -2.4, 0.9, 2.3], ['garagem', 'sul', -13.0, -9.8, 0.05, 2.4], ['garagem', 'sul', -9.4, -5.8, 0.05, 2.4], ['cozinha', 'oeste', -11.0, -9.4, 1.15, 2.1]],
    tanque: { ala: 'piscina', r: [4.6, -18.4, 11.2, -11.4] },
    entrada: 'sala', ja: ['sala'], padrao: 'sala', porta: '#5a3420', caixilho: '#3a3f45',
    vista: { olho: 2.6, longe: 16 },
    pinta: [['sala', 'sala'], ['suite', 'suíte'], ['quarto2', 'quarto de visita'], ['galeria', 'corredor']],
    falas: { sala: 'Pode reparar: granito no chão, pé-direito alto e janela de ponta a ponta. Isso é casa de doutor.', escada: 'Lá em cima ficam os quartos.', galeria: 'Dois quartos e o banheiro de mármore.', suite: 'A suíte olha para o bairro inteiro. Vizinhança calma, guarda na esquina.', quarto2: 'Para quando a mãe vier visitar.', banho: 'Banheiro de revista!', cozinha: 'Aqui cozinha a família toda ao mesmo tempo.', garagem: 'Cabem três: o carro, o outro carro e a moto.', piscina: 'E a cereja do bolo: piscina! Pode pular, que a água é tratada.' },
    mobilia: (M, im) => {
      const { p } = M;
      M.escada('escada', 5.2, 6.5, -1.1, -5.15, -6.4, Y, '#e6dfd0', '#c9b48a');
      M.luz('sala', 'sul', 0.8);
      M.luz('escada', 'leste', -0.5);
      M.luz('cozinha', 'sul', 0.0);
      M.luz('garagem', 'leste', -6.5);
      M.luz('galeria', 'norte', 0.6);
      M.luz('suite', 'norte', 1.5);
      M.luz('quarto2', 'leste', -4.9);
      M.luz('banho', 'sul', 0.4);
      M.em('sala', () => {
        const { m } = p;
        M.sala(-4.5, -3.2, 'oeste', 1.2, -7.72, 'norte', 2.4);
        M.sofaDeCanto(-1.6, -5.4, 'norte');
        M.som(-0.2, -7.75, 'norte');
        M.tapete(-1.9, -3.2, 3.2, 2.4);
        p.movel(-1.9, -3.2, 0, [1.2, 0.4, 0.7], () => { m.mat('madeira', 0, { gira: true }); m.bloco([1.2, 0.06, 0.7], [0, 0.34, 0], '#4a2c1c', { faces: 'ftdecb' }); m.mat('madeira'); for (const a of [-0.5, 0.5]) for (const b of [-0.27, 0.27]) m.bloco([0.07, 0.34, 0.07], [a, 0, b], '#4a2c1c', { faces: 'ftde' }); });
        M.mesa(3.0, -3.6, 1.7, ['norte', 'sul', 'leste', 'oeste']);
        M.quadro('quadro1', -4.995, -3.2, 'oeste', 1.8);
        M.cortina('sala', 'sul', 2.9, 3.4, 1.5, 1.8, PANO.lencol);
        M.cortina('sala', 'sul', -2.9, 3.4, 1.5, 1.8, PANO.lencol);
        M.vaso(4.65, -7.6, 1.3);
        M.vaso(-4.6, -0.5, 1.3);
        M.entrada(0.55, -7.995, 'norte', salasQuePintam('luxo'), [0.1, -0.9], [0.15, -8.0], im.m.papel);
      });
      M.em('cozinha', () => {
        M.cozinha(-3.4, -12.0, '#3f4a54');
        M.mesa(-3.4, -9.6, 1.4, ['norte', 'leste']);
        M.filtro(1.35, -10.4, 'leste');
        M.quadro('quadro3', 1.695, -9.3, 'leste', 1.75);
        M.vaso(-4.65, -11.6, 1.0);
      });
      M.em('suite', () => {
        M.cama(3.9, -2.2, 'leste', -1);
        M.criado(4.72, -0.85, 'leste');
        M.armario(3.4, -4.28, 'norte');
        M.quadro('quadro2', 4.995, -2.2, 'leste', 1.8);
        M.cortina('suite', 'sul', 2.3, 3.8, 1.6, 1.4, PANO.azul);
        M.balanco(-0.3, -0.7, 0.8, '#4a2c1c');
        M.chinelo(2.1, -2.6, 1.3);
      });
      M.em('quarto2', () => {
        M.camaDeVisita(-4.95, -3.2, 'oeste');
        M.vaso(-5.6, -0.5, 1.0);
        M.cortina('quarto2', 'sul', -3.9, 3.0, 1.6, 1.4, PANO.chita);
        M.tapete(-2.7, -3.2, 1.6, 1.2);
      });
      M.em('galeria', () => { M.vaso(4.7, -5.05, 0.9); M.tapete(2, -5.6, 3.2, 0.8, PANO.listra); });
      M.banheiro('banho');
      M.em('piscina', () => piscina(M));
      vagasDaGaragem(M, 'garagem', [[-11.9, -3.6], [-8.9, -3.6], [-6.4, -3.2]], im);
    },
  };
};

export const DESENHOS: Record<IdCasa, () => Desenho> = { quitinete, morro, quintal, praia, luxo };
export const salasQuePintam = (id: IdCasa): [string, string][] => DESENHOS[id]().pinta;

// ------------------------------------------------------------------ o lado de fora de cada uma

/** A mangueira carregada, a horta e o varal do quintal. */
function mangueira(p: Planta, im: Imoveis): void {
  const { m } = p;
  const [x, z] = [1.8, -17.2];
  p.poe(x, z, 0, () => {
    arvore(m, 4.4, 3.0, 2);
    m.mat('liso', 0, { brilho: 0.3 });
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4;
      const r = 0.9 + ((i * 7) % 10) * 0.17;
      const y = 2.5 + ((i * 5) % 7) * 0.1;
      m.cano([[Math.sin(a) * r, y + 0.4, Math.cos(a) * r], [Math.sin(a) * r, y + 0.1, Math.cos(a) * r]], 0.006, '#5f7a34', 3);
      m.fofo([0.1, 0.14, 0.09], [Math.sin(a) * r, y - 0.03, Math.cos(a) * r], i % 3 ? '#e8a02a' : '#c8542a', { m: 3, quina: 2.2, tapa: false });
    }
    // o banco em volta e as folhas no chão
    m.mat('granito', 0, { gira: true });
    for (let i = 0; i < 10; i++) m.em(Math.sin(i * 0.628) * 0.95, 0, Math.cos(i * 0.628) * 0.95, i * 0.628, () => m.bloco([0.62, 0.42, 0.34], [0, 0, 0], '#cfc6b4', { faces: 'ftdec' }));
  });
  p.coluna(1.1, 0.42, x, z);
  p.coluna(0.3, 3, x, z);
  p.assento('Banco da mangueira', x, 0.44, z + 1.0, 0, () => []);
  p.ponto('Mangueira', x, 1.4, z + 1.2, 2.2, () => im.pegaManga());
  // horta
  for (let i = 0; i < 3; i++) p.poe(-5.4, -14.2 - i * 1.5, 0, () => {
    m.mat('madeira', 0, { gira: true });
    m.bloco([2.4, 0.22, 1.0], [0, 0, 0], '#7a5a3c', { faces: 'ftde' });
    m.mat('tecido');
    m.quad([-1.18, 0.2, 0.48], [1.18, 0.2, 0.48], [1.18, 0.2, -0.48], [-1.18, 0.2, -0.48], '#5a4030');
    for (let k = 0; k < 10; k++) m.fofo([0.26, 0.2 + (i === 1 ? 0.16 : 0), 0.26], [-1.0 + (k % 5) * 0.5, 0.18, k < 5 ? 0.24 : -0.24], ['#5fa03a', '#3f8a3a', '#7ab04a'][i], { m: 3, quina: 2.3, tapa: false });
  });
  p.solido(2.4, 0.22, 4.2, -5.4, -15.7);
  // varal de fora com lençóis
  p.poe(-1.6, -20.4, 0, () => {
    m.mat('madeira');
    for (const s of [-1, 1]) m.bloco([0.09, 2.0, 0.09], [s * 2.3, 0, 0], '#6f4526');
    m.mat('inox');
    m.cano([[-2.3, 1.92, 0], [0, 1.86, 0], [2.3, 1.92, 0]], 0.005, '#d5d8da', 4);
    for (let i = 0; i < 4; i++) {
      m.mat('panos', [PANO.lencol, PANO.banho, PANO.chita, PANO.azul][i], { brilho: 0 });
      for (const f of [1, -1]) m.curva(4, 3, (a, t) => [[(-1.7 + i * 1.1) + (a - 0.5) * 0.95 * f, 1.86 - (1 - t) * 1.05, f * 0.01 + Math.sin(a * 7 + i) * 0.05 * (1 - t)], [0, 0, f]], 0.95, 1.05, '#ffffff');
    }
  });
  for (const s of [-1, 1]) p.coluna(0.06, 2, -1.6 + s * 2.3, -20.4);
  // o galinheiro vazio e o balde
  p.movel(5.4, -20.6, 0, [2.2, 1.1, 1.4], () => {
    m.mat('madeira', 0, { gira: true });
    m.bloco([2.2, 0.08, 1.5], [0, 1.1, 0], '#8a5a34', { faces: 'ftdecb' });
    m.bloco([2.2, 0.3, 1.4], [0, 0, 0], '#9a6a40', { faces: 'ftde' });
    m.mat('inox');
    for (let i = 0; i < 12; i++) m.cano([[-1.08 + i * 0.196, 0.3, 0.7], [-1.08 + i * 0.196, 1.1, 0.7]], 0.006, '#aeb4b0', 3);
  });
}

/** O coqueiro da areia. */
function coqueiro(p: Planta, x: number, z: number, alto: number, torto: number, semente: number): void {
  const { m } = p;
  p.poe(x, z, 0, () => {
    m.mat('madeira');
    const topo: [number, number, number] = [torto, alto, torto * 0.4];
    m.cano([[0, 0, 0], [torto * 0.15, alto * 0.35, 0], [torto * 0.5, alto * 0.7, torto * 0.2], topo], 0.13, '#a08a68', 8);
    m.mat('tecido');
    for (let i = 0; i < 11; i++) {
      const a = i * 0.571 + semente;
      const cai = 0.5 + ((i * 3) % 4) * 0.28;
      for (const f of [1, -1]) m.curva(5, 2, (s, t) => {
        const r = s * 2.3;
        const l = (t - 0.5) * f * 0.62 * Math.sin(Math.min(1, s * 1.15 + 0.12) * PI);
        return [[topo[0] + Math.sin(a) * r + Math.cos(a) * l, topo[1] + 0.35 * Math.sin(s * PI * 0.7) - cai * s * s * 1.7 - Math.abs(l) * 0.35, topo[2] + Math.cos(a) * r - Math.sin(a) * l], [0, f, 0]];
      }, 2.3, 0.6, i % 2 ? '#5f9a3c' : '#4c8432');
    }
    m.mat('liso', 0, { brilho: 0.3 });
    for (let i = 0; i < 5; i++) m.fofo([0.24, 0.28, 0.24], [topo[0] + Math.sin(i * 1.26) * 0.24, topo[1] - 0.32, topo[2] + Math.cos(i * 1.26) * 0.24], i % 2 ? '#7a9a3a' : '#8a6a34', { m: 3, quina: 2.2, tapa: false });
  });
  p.coluna(0.16, 2.6, x, z);
}

/** Areia, coqueiros, chuveiro de fora e o mar lá na frente. */
function peNaAreia(M: Mobilia<string>): void {
  const { p } = M;
  const { m } = p;
  const [x0, z0, x1, z1] = [5.6, -16, 17, 0];
  // a parede e o beiral da casa, mais altos que a cerca
  p.poe(x0, -8, PI / 2, () => {
    m.mat('tinta');
    m.quad([-4.8, 1.25, 0.01], [5.4, 1.25, 0.01], [5.4, 2.9, 0.01], [-4.8, 2.9, 0.01], '#f1f8f4');
    m.quad([7.2, 1.25, 0.01], [8, 1.25, 0.01], [8, 2.9, 0.01], [7.2, 2.9, 0.01], '#f1f8f4');
    m.quad([5.4, 2.25, 0.01], [7.2, 2.25, 0.01], [7.2, 2.9, 0.01], [5.4, 2.9, 0.01], '#f1f8f4');
    m.mat('madeira', 0, { gira: true });
    m.bloco([12.9, 0.1, 0.7], [1.6, 2.86, 0.3], '#a87a4e', { faces: 'fdecb', tapa: false });
  });
  // o mar e a linha da espuma, além da cerca
  p.poe(0, 0, 0, () => {
    m.mat('tinta', 0, { brilho: 0.1 });
    const faixa = (a: number, b: number, y: number, cor: Cor) => m.quad([a, y, z1 + 60], [b, y, z1 + 60], [b, y, z0 - 60], [a, y, z0 - 60], cor);
    faixa(x1 + 0.1, x1 + 14, -0.3, '#ecd9ac');
    faixa(x1 + 14, x1 + 17, -0.45, '#cdb888');
    m.mat('liso', 0, { brilho: 0.6 });
    faixa(x1 + 17, x1 + 18.4, -0.5, '#f4faf8');
    faixa(x1 + 18.4, x1 + 34, -0.52, '#5fc0c0');
    faixa(x1 + 34, x1 + 36, -0.5, '#dff2f0');
    faixa(x1 + 36, x1 + 260, -0.54, '#2f86a8');
    m.mat('tinta');
    // (para os lados e para o fundo, a praia continua)
    m.quad([x0 - 10, -0.3, z0 - 0.1], [x1 + 14, -0.3, z0 - 0.1], [x1 + 14, -0.3, z0 - 60], [x0 - 10, -0.3, z0 - 60], '#ecd9ac');
    // jangadas
    m.mat('panos', PANO.lencol, { brilho: 0 });
    for (const [a, b, k] of [[x1 + 30, -20, 1], [x1 + 48, 4, 1.4], [x1 + 60, -34, 1.6]]) for (const s of [0, 1]) m.quad(s ? [a, 0.3, b + 1.6 * k] : [a, 0.3, b - 1.2 * k], s ? [a, 0.3, b - 1.2 * k] : [a, 0.3, b + 1.6 * k], [a, 3.8 * k, b - 0.9 * k], [a, 3.7 * k, b - 1.0 * k], '#ffffff');
  });
  coqueiro(p, 8.2, -12.6, 4.6, 0.8, 0.3);
  coqueiro(p, 12.4, -13.4, 5.4, -0.7, 1.4);
  coqueiro(p, 15.4, -3.2, 5.0, 0.6, 2.2);
  M.rede(8.6, 11.9, -12.95, PANO.listra);
  // chuveiro de fora, na parede da casa
  shower(p.ctx, p.em(x0 + 0.24, 2.15, -10.6), p.em(0, 0, 0).y);
  p.poe(x0 + 0.7, -10.6, 0, () => { m.mat('madeira', 0, { gira: true }); for (let i = 0; i < 9; i++) m.bloco([1.2, 0.03, 0.1], [0, 0, -0.52 + i * 0.13], '#a87a4e', { faces: 'ftdec', tapa: false }); });
  // guarda-sol com duas cadeiras e a prancha
  p.poe(12.6, -5.6, 0, () => {
    m.mat('inox');
    m.cano([[0, 0, 0], [0, 2.3, 0]], 0.025, '#e4e7e8', 6);
    m.mat('tecido');
    for (let i = 0; i < 8; i++) for (const f of [1, -1]) {
      const [a, b] = [(i * PI) / 4, ((i + 1) * PI) / 4];
      const q = (g: number): [number, number, number] => [Math.sin(g) * 1.5, 1.95, Math.cos(g) * 1.5];
      m.quad(f > 0 ? q(a) : q(b), f > 0 ? q(b) : q(a), [0, 2.4, 0], [0, 2.4, 0], i % 2 ? '#f4efe2' : '#2f86c0');
    }
  });
  p.coluna(0.05, 2, 12.6, -5.6);
  for (const s of [-1, 1]) {
    p.poe(12.6 + s * 0.9, -5.4, PI / 2 * 0.9, () => {
      m.mat('tecido');
      m.em(0, 0.22, 0.1, 0, () => m.bloco([0.56, 0.03, 0.6], [0, 0, 0], s > 0 ? '#e0443a' : '#f2c12e'), -0.12);
      m.em(0, 0.2, -0.22, 0, () => m.bloco([0.56, 0.66, 0.03], [0, 0, 0], s > 0 ? '#e0443a' : '#f2c12e'), -0.45);
      m.mat('inox');
      for (const a of [-1, 1]) m.cano([[a * 0.29, 0, 0.38], [a * 0.29, 0.36, -0.2], [a * 0.29, 0.02, -0.5]], 0.014, '#e4e7e8', 5);
    });
    p.assento('Cadeira de praia', 12.6 + s * 0.9, 0.33, -5.4, PI / 2 * 0.9, () => []);
  }
  p.poe(x0 + 0.16, -6.2, PI / 2, () => { m.mat('liso', 0, { brilho: 0.6 }); m.em(0, 1.0, 0, 0, () => m.fofo([0.5, 2.0, 0.07], [0, -1, 0], '#f2c12e', { m: 5, quina: 2.1, tapa: false }), -0.08); });
}

/** A piscina de casa: a água, a escadinha, as espreguiçadeiras e as palmeiras. */
function piscina(M: Mobilia<string>): void {
  const { p } = M;
  const { m } = p;
  const [x0, z0, x1, z1] = M.predio.o.tanque!.r;
  const F = -1.35;
  const f = p.ctx.b.physics;
  const caixa = (a: number, b: number, c: number, d: number, y0: number, y1: number) => {
    const q = p.em((a + c) / 2, (y0 + y1) / 2, (b + d) / 2);
    f.addStaticBox([c - a, y1 - y0, d - b], [q.x, q.y, q.z]);
  };
  caixa(x0 - 0.2, z0 - 0.2, x1 + 0.2, z1 + 0.2, F - 0.3, F);
  // (os degraus da parte rasa: dá para sair andando)
  for (let i = 0; i < 5; i++) caixa(x0, z1 - 0.5 * (5 - i), x1, z1 - 0.5 * (4 - i), F, F + 0.27 * (i + 0) + 0.02);
  p.poe(0, 0, 0, () => {
    m.mat('azulejo', 0, { brilho: 0.5 });
    const A = '#8fd4e6';
    m.quad([x0, F, z1], [x1, F, z1], [x1, F, z0], [x0, F, z0], '#7cc8de');
    m.quad([x0, F, z0], [x1, F, z0], [x1, 0, z0], [x0, 0, z0], A);
    m.quad([x1, F, z1], [x0, F, z1], [x0, 0, z1], [x1, 0, z1], A);
    m.quad([x0, F, z1], [x0, F, z0], [x0, 0, z0], [x0, 0, z1], A);
    m.quad([x1, F, z0], [x1, F, z1], [x1, 0, z1], [x1, 0, z0], A);
    for (let i = 0; i < 5; i++) m.bloco([x1 - x0, 0.27 * i + 0.02, 0.5], [(x0 + x1) / 2, F, z1 - 0.5 * (4.5 - i)], '#a9e0ec', { faces: 'tc', tapa: false });
    m.mat('granito', 0, { gira: true });
    for (const [a, b, c, d] of [[x0 - 0.3, z0 - 0.3, x1 + 0.3, z0], [x0 - 0.3, z1, x1 + 0.3, z1 + 0.3], [x0 - 0.3, z0, x0, z1], [x1, z0, x1 + 0.3, z1]]) m.bloco([c - a, 0.03, d - b], [(a + c) / 2, 0, (b + d) / 2], '#efe8da', { faces: 'ftdec', tapa: false });
    m.mat('inox');
    for (const s of [-1, 1]) m.cano([[x0 + 1.2 + s * 0.25, -1.0, z0 + 0.06], [x0 + 1.2 + s * 0.25, 0.7, z0 + 0.06], [x0 + 1.2 + s * 0.25, 0.7, z0 - 0.4], [x0 + 1.2 + s * 0.25, 0, z0 - 0.45]], 0.022, '#dfe3e6', 6);
  });
  // a água, com a luz passeando
  const agua = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0, 14, 14).rotateX(-PI / 2), new THREE.MeshLambertMaterial({ color: '#5fc4dc', transparent: true, opacity: 0.55, depthWrite: false }));
  agua.position.copy(p.em((x0 + x1) / 2, -0.14, (z0 + z1) / 2));
  agua.name = 'água da piscina';
  p.alvo.add(agua);
  const pos = agua.geometry.attributes.position as THREE.BufferAttribute;
  let t = 0;
  let dentro = false;
  p.cena.cada.push((dt) => {
    t += dt;
    if (!agua.parent?.visible) return;
    for (let i = 0; i < pos.count; i++) pos.setY(i, Math.sin(pos.getX(i) * 2.1 + t * 1.7) * 0.014 + Math.sin(pos.getZ(i) * 2.7 - t * 1.3) * 0.014);
    pos.needsUpdate = true;
    // molhou: refresca e diverte
    const pe = p.ctx.player.feet();
    const [a, y, b] = [pe.x - p.origem.x, pe.y - p.origem.y, pe.z - p.origem.z];
    const na = y < -0.3 && a > x0 && a < x1 && b > z0 && b < z1;
    if (na && !dentro) {
      p.ctx.hud.toast('Tchibum! Água fresquinha.', 3);
      p.ctx.audio.oneShot('flush', pe);
    }
    dentro = na;
    if (na) {
      p.ctx.needs?.add('calor', -14 * dt);
      p.ctx.needs?.add('diversao', 0.5 * dt);
      p.ctx.needs?.add('higiene', 0.2 * dt);
    }
  });
  for (const z of [-11.8, -13.6, -15.4]) {
    p.poe(12.7, z, -PI / 2, () => {
      m.mat('madeira', 0, { gira: true });
      m.bloco([0.68, 0.06, 1.3], [0, 0.26, 0.35], '#b98d62', { faces: 'ftdecb' });
      m.mat('tecido');
      m.fofo([0.62, 0.08, 1.26], [0, 0.31, 0.35], '#f4efe2', { m: 4, quina: 8 });
      m.em(0, 0.33, -0.32, 0, () => m.fofo([0.62, 0.72, 0.08], [0, 0, 0], '#f4efe2', { m: 4, quina: 8 }), -0.7);
      m.mat('madeira');
      for (const a of [-0.28, 0.28]) for (const b of [-0.2, 0.9]) m.bloco([0.05, 0.26, 0.05], [a, 0, b], '#8a5a34', { faces: 'ftde', tapa: false });
    });
    p.assento('Espreguiçadeira', 12.5, 0.4, z, -PI / 2, () => []);
  }
  coqueiro(p, 12.9, -19.6, 4.4, -0.3, 0.6);
  coqueiro(p, 3.0, -20.0, 4.0, 0.3, 1.8);
  M.vaso(2.4, -9.0, 1.2);
  p.movel(7.4, -9.0, 0, [0.96, 0.9, 0.42], () => churrasqueira(m));
  p.ponto('Churrasqueira', 7.4, 1, -9.6, 1.2, () => M.im.acoesDoChurrasco());
}

// ------------------------------------------------------------------ a casa montada

const caixaDe = (alas: Alas): { W: number; D: number; H: number } => {
  const l = Object.values(alas);
  return { W: 2 * Math.max(...l.map((a) => Math.max(-a.r[0], a.r[2]))) + 1, D: Math.max(...l.map((a) => -a.r[1])) + 0.5, H: Math.max(...l.map((a) => (a.y ?? 0) + a.H)) + 0.3 };
};
const desenhoDe = new WeakMap<Planta, Desenho>();
/** O nome e a fala do corretor para o cômodo onde está o ponto. */
export function comodoEm(p: Planta, x: number, y: number, z: number): { id: string; fala: string } | null {
  const id = (p.predio as Predio<string> | null)?.onde(x - p.origem.x, z - p.origem.z, y - p.origem.y);
  return id ? { id, fala: desenhoDe.get(p)?.falas[id] ?? '' } : null;
}

export const moradia: Tipo = {
  medida: (s) => {
    const d = DESENHOS[casaDoServico(s.id)!.id]();
    return { ...caixaDe(d.alas), predio: true, piso: ['ceramica', '#ffffff'], paredes: [], teto: FORRO, luzes: [], lampada: '#fff6e6', vista: d.vista };
  },
  monta: (p) => {
    const im = p.ctx.imoveis!;
    const { id } = casaDoServico(p.s.id)!;
    const d = DESENHOS[id]();
    desenhoDe.set(p, d);
    const minha = im.minha(id) ?? null;
    // a tinta de cada cômodo
    for (const [sala] of d.pinta) {
      const [, baixo, cima] = TINTAS[im.tinta(id, sala)];
      if (cima) d.alas[sala].paredes = barra(baixo, cima);
    }
    // cada casa tem o seu relógio de luz e de água, e guarda as coisas dela
    const salvo = minha?.salvo ?? new SalvoDaCasa();
    const { x, z } = p.origem;
    const { W, D } = p.o;
    const area = { x0: x - W / 2, x1: x + W / 2, z0: z - D, z1: z + 2 };
    minha?.meter.muda(area);
    minha?.agua.muda(area);
    Object.defineProperties(p.ctx, { salvo: { value: salvo }, ...(minha ? { meter: { value: minha.meter }, agua: { value: minha.agua } } : {}) });
    p.aoSair.push(() => salvo.solta());
    const predio = new Predio<string>(p, { alas: d.alas, passagens: d.passagens, janelas: d.janelas, tanque: d.tanque, entrada: d.entrada, ja: d.ja, padrao: d.padrao, clareia: ['quintal', 'areia', 'piscina'], casa: { porta: d.porta, caixilho: d.caixilho } });
    const M = new Mobilia<string>(p, predio, id, im, minha, im.m.roupas());
    M.casco();
    d.mobilia(M, im);
    if (!minha) new Corretor(p, im, id);
    else {
      im.visitas.monta(p, id);
      p.ctx.noite?.festa.monta(p, id, d.alas.sala.r, d.alas.sala.H, d.passagens, d.entrada === 'sala');
    }
  },
};
