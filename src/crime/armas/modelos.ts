import * as THREE from 'three';
import { type V2, type V3, linha, passos } from '../../vehicles/oficina/conta';
import { Forja, type Tinta } from '../../vehicles/oficina/forja';
import { pino } from '../../vehicles/oficina/pecas';
import { Pintura } from '../../vehicles/oficina/pintura';
import type { NomeArma } from './dados';

/**
 * As armas, desenhadas no código. Medidas em metros: a origem é o meio da empunhadura (a palma da mão
 * direita), z vai para o cano, y para cima e x para a esquerda de quem segura.
 */

/** Peças que se mexem. */
export const PM_ = { corpo: 0, ferrolho: 1, gatilho: 2, cao: 3, pente: 4, extra: 5 } as const;

const ACO: Tinta = { cor: '#565b63', metal: 0.72, rug: 0.36 };
const ACO_CLARO: Tinta = { cor: '#8f949a', metal: 0.9, rug: 0.26 };
const ACO_FOSCO: Tinta = { cor: '#3a3d43', metal: 0.5, rug: 0.5 };
const PRETO: Tinta = { cor: '#24262a', metal: 0.1, rug: 0.62 };
const POLIMERO: Tinta = { cor: '#2d3034', rug: 0.72 };
const FURO: Tinta = { cor: '#050506', rug: 1 };
const LATAO: Tinta = { cor: '#c79a3e', metal: 0.9, rug: 0.28 };
const MADEIRA: Tinta = { cor: '#7a3f1c', rug: 0.36 };
const MADEIRA_CLARA: Tinta = { cor: '#94572a', rug: 0.4 };
const PONTO: Tinta = { cor: '#f4f0e2', rug: 0.6 };

type Desenho = (h: Forja) => void;

/** Recorte de lado: contorno em [z, y], grosso em x. */
const lado = (h: Forja, cont: V2[], grossa: number, quina = 0.002, x = 0): void => h.em([x, 0, 0], [0, -Math.PI / 2, 0], () => h.chapa(cont, grossa, quina));
const bloco = (h: Forja, p: V3, s: V3, r = 0.002, giro: V3 = [0, 0, 0], seg = 1): void => h.em(p, giro, () => h.caixa(s[0], s[1], s[2], r, seg));
/** Cilindro no sentido do cano. */
const cano = (h: Forja, y: number, z0: number, z1: number, perfil: V2[], seg = 18, x = 0): void => pino(h, [x, y, z0], [x, y, z1], perfil, seg);
const RETO: (r: number) => V2[] = (r) => [[0, 0], [0, r * 0.92], [0.01, r], [0.99, r], [1, r * 0.92], [1, 0]];
/** A boca do cano: aro com o furo escuro. */
function boca(h: Forja, y: number, z: number, r: number, furo: number): void {
  h.em([0, y, z], [0, 0, 0], () => {
    h.tinta(ACO_CLARO);
    h.disco(r, 16, undefined, 0.0006);
    h.tinta(FURO);
    h.em([0, 0, 0.0009], [0, 0, 0], () => h.disco(furo, 12));
  });
}
/** Riscos de segurar (estrias) nos dois lados. */
function estrias(h: Forja, x: number, y0: number, y1: number, z0: number, n: number, passo: number, inclina = 0.12): void {
  h.dosDois(() => {
    for (let i = 0; i < n; i++) bloco(h, [x, (y0 + y1) / 2, z0 + i * passo], [0.0016, y1 - y0, passo * 0.45], 0, [inclina, 0, 0]);
  });
}
const parafuso = (h: Forja, x: number, y: number, z: number, r = 0.003): void =>
  h.dosDois(() => {
    pino(h, [x - 0.001, y, z], [x + 0.0012, y, z], [[0, r], [0.8, r], [1, r * 0.8], [1, 0]], 10);
  });

/** Pistola de aço, com o ferrolho riscado e placas de madeira na empunhadura. */
const pistola: Desenho = (h) => {
  // ferrolho
  h.peca = PM_.ferrolho;
  h.tinta(ACO);
  const f: V2[] = [[-0.056, 0.036], [0.134, 0.036], [0.136, 0.044], [0.135, 0.062], [0.13, 0.0655], [-0.05, 0.0655], [-0.058, 0.058]];
  lado(h, f, 0.0255, 0.0035);
  h.tinta(ACO_FOSCO);
  estrias(h, 0.0128, 0.041, 0.061, -0.049, 7, 0.0045);
  h.tinta(FURO);
  bloco(h, [-0.0098, 0.0585, 0.034], [0.0075, 0.0125, 0.034], 0.001);
  h.tinta(LATAO);
  bloco(h, [-0.0095, 0.0585, 0.034], [0.0068, 0.0085, 0.031], 0.001);
  h.tinta(PRETO);
  bloco(h, [0, 0.0685, 0.124], [0.0034, 0.007, 0.009], 0.0006);
  h.dosDois(() => bloco(h, [0.0056, 0.0686, -0.046], [0.0055, 0.0072, 0.008], 0.0006));
  h.tinta(PONTO);
  bloco(h, [0, 0.0695, 0.1193], [0.0022, 0.0022, 0.0004], 0);
  h.dosDois(() => bloco(h, [0.0056, 0.0695, -0.0502], [0.0021, 0.0021, 0.0004], 0));
  h.peca = 0;
  // cano
  h.tinta(ACO_CLARO);
  cano(h, 0.0515, 0.09, 0.139, RETO(0.0074));
  boca(h, 0.0515, 0.139, 0.0072, 0.0045);
  // armação com guarda-mato
  h.tinta(ACO);
  lado(h, [[-0.054, 0.036], [-0.064, 0.03], [-0.06, 0.024], [-0.046, 0.018], [0.02, 0.012], [0.03, 0.02], [0.082, 0.021], [0.118, 0.023], [0.122, 0.029], [0.122, 0.036]], 0.0235, 0.002);
  h.tubo(linha([[0, 0.02, 0.078], [0, 0.002, 0.079], [0, -0.011, 0.07], [0, -0.0135, 0.05], [0, -0.009, 0.028], [0, 0.002, 0.019]], 16), 0.0036, 6);
  h.tinta(ACO_FOSCO);
  h.dosDois(() => bloco(h, [0.0122, 0.0275, 0.095], [0.0012, 0.004, 0.04], 0));
  // empunhadura: miolo de aço e placas de madeira
  h.tinta(ACO);
  const punho: V2[] = [[-0.046, 0.022], [0.016, 0.016], [0.013, -0.004], [0.001, -0.05], [-0.004, -0.072], [-0.056, -0.066], [-0.05, -0.04], [-0.043, -0.01], [-0.05, 0.012]];
  lado(h, punho, 0.021, 0.003);
  h.tinta(MADEIRA);
  h.dosDois(() => lado(h, [[-0.038, 0.012], [0.006, 0.008], [0.004, -0.006], [-0.008, -0.05], [-0.012, -0.063], [-0.05, -0.058], [-0.045, -0.038], [-0.036, -0.01]], 0.0075, 0.0028, 0.0125));
  h.tinta({ cor: '#5d2e13', rug: 0.5 });
  h.dosDois(() => {
    for (let i = 0; i < 9; i++) bloco(h, [0.0165, -0.006 - i * 0.0055, -0.018 - i * 0.0021], [0.0008, 0.0016, 0.026], 0, [-0.25, 0, 0]);
  });
  h.tinta(LATAO);
  parafuso(h, 0.0168, 0.003, -0.016, 0.0036);
  parafuso(h, 0.0168, -0.052, -0.034, 0.0036);
  // gatilho, cão, trava e retém
  h.peca = PM_.gatilho;
  h.tinta(ACO_CLARO);
  h.tubo(linha([[0, 0.017, 0.043], [0, 0.007, 0.046], [0, -0.003, 0.05]], 6), 0.0034, 6, { tampas: true });
  h.peca = PM_.cao;
  h.tinta(ACO_CLARO);
  lado(h, [[-0.05, 0.034], [-0.057, 0.036], [-0.069, 0.052], [-0.066, 0.056], [-0.058, 0.05], [-0.048, 0.042]], 0.008, 0.0015);
  h.peca = 0;
  h.tinta(ACO_CLARO);
  bloco(h, [0.0135, 0.029, -0.038], [0.004, 0.006, 0.02], 0.0012, [0.2, 0, 0]);
  bloco(h, [0.0132, 0.029, 0.018], [0.003, 0.005, 0.026], 0.001);
  // pente
  h.peca = PM_.pente;
  h.tinta(ACO_FOSCO);
  h.em([0, 0, 0], [0, 0, 0], () => lado(h, [[-0.036, 0.01], [0.004, 0.006], [-0.009, -0.069], [-0.052, -0.064]], 0.014, 0.001));
  h.tinta(PRETO);
  lado(h, [[-0.001, -0.0705], [-0.057, -0.0645], [-0.058, -0.0705], [-0.002, -0.0775]], 0.0235, 0.002);
  h.peca = 0;
};

/** Submetralhadora curta: caixa quadrada, pente na empunhadura e coronha de arame dobrada. */
const mini: Desenho = (h) => {
  h.tinta(ACO);
  bloco(h, [0, 0.055, 0.03], [0.042, 0.056, 0.236], 0.006, [0, 0, 0], 2);
  h.tinta(ACO_FOSCO);
  // frisos da caixa
  h.dosDois(() => {
    for (const y of [0.043, 0.067]) bloco(h, [0.0212, y, 0.035], [0.0016, 0.004, 0.19], 0.0004);
  });
  bloco(h, [0, 0.055, -0.093], [0.045, 0.06, 0.012], 0.004);
  h.tinta(FURO);
  bloco(h, [-0.0205, 0.062, 0.055], [0.002, 0.019, 0.05], 0.0006);
  h.tinta(ACO_CLARO);
  bloco(h, [-0.0198, 0.062, 0.055], [0.002, 0.015, 0.045], 0.0006);
  // cano com a porca
  h.tinta(ACO_FOSCO);
  cano(h, 0.055, 0.146, 0.176, [[0, 0], [0, 0.017], [0.9, 0.0175], [1, 0.015], [1, 0]], 20);
  h.tinta(ACO);
  cano(h, 0.055, 0.17, 0.214, RETO(0.0088));
  boca(h, 0.055, 0.214, 0.0086, 0.0048);
  // puxador em cima
  h.tinta(PRETO);
  bloco(h, [0, 0.0835, 0.03], [0.008, 0.003, 0.15], 0.0005);
  h.peca = PM_.ferrolho;
  h.tinta(ACO_CLARO);
  pino(h, [0, 0.083, 0.075], [0, 0.1, 0.075], [[0, 0.006], [0.45, 0.006], [0.55, 0.0105], [0.9, 0.0115], [1, 0.009], [1, 0]], 16);
  h.peca = 0;
  // miras com orelhas
  h.tinta(PRETO);
  h.dosDois(() => {
    bloco(h, [0.0085, 0.092, 0.132], [0.0025, 0.017, 0.014], 0.0008);
    bloco(h, [0.0085, 0.092, -0.076], [0.0025, 0.017, 0.014], 0.0008);
  });
  bloco(h, [0, 0.0895, 0.132], [0.002, 0.012, 0.002], 0);
  bloco(h, [0, 0.088, -0.076], [0.01, 0.009, 0.002], 0);
  // empunhadura
  h.tinta(POLIMERO);
  lado(h, [[-0.036, 0.03], [0.028, 0.03], [0.026, 0.004], [0.022, -0.078], [-0.03, -0.078], [-0.034, -0.01]], 0.032, 0.004);
  h.tinta(PRETO);
  h.dosDois(() => {
    for (let i = 0; i < 11; i++) bloco(h, [0.0163, -0.002 - i * 0.0062, -0.005], [0.0012, 0.0026, 0.038], 0);
  });
  bloco(h, [0, 0.004, -0.036], [0.012, 0.05, 0.006], 0.002);
  // guarda-mato e gatilho
  h.tinta(ACO);
  h.tubo(linha([[0, 0.028, 0.092], [0, 0.004, 0.09], [0, -0.013, 0.076], [0, -0.014, 0.048], [0, -0.008, 0.024]], 14), 0.0042, 6);
  h.peca = PM_.gatilho;
  h.tinta(ACO_CLARO);
  h.tubo(linha([[0, 0.026, 0.05], [0, 0.012, 0.053], [0, 0.001, 0.058]], 6), 0.004, 6, { tampas: true });
  h.peca = 0;
  // coronha de arame dobrada do lado
  h.tinta(ACO_FOSCO);
  h.em([0.025, 0.05, -0.09], [0, 0, 0], () => {
    h.tubo(linha([[0, 0.012, 0], [0.004, 0.012, 0.06], [0.004, 0.012, 0.155]], 6), 0.0036, 6);
    h.tubo(linha([[0, -0.012, 0], [0.004, -0.012, 0.06], [0.004, -0.012, 0.155]], 6), 0.0036, 6);
    bloco(h, [0.0045, 0, 0.158], [0.008, 0.05, 0.012], 0.003);
  });
  // pente comprido
  h.peca = PM_.pente;
  h.tinta(ACO_FOSCO);
  bloco(h, [0, -0.075, -0.004], [0.021, 0.17, 0.038], 0.003);
  h.tinta(PRETO);
  bloco(h, [0, -0.161, -0.004], [0.026, 0.008, 0.044], 0.002);
  h.dosDois(() => bloco(h, [0.0108, -0.115, -0.004], [0.001, 0.07, 0.006], 0));
  h.peca = 0;
};

/** Submetralhadora de polímero, com pente curvo fino e coronha firme. */
const sub: Desenho = (h) => {
  // caixa cilíndrica em cima, estampada embaixo
  h.tinta(ACO);
  cano(h, 0.078, -0.075, 0.2, [[0, 0], [0, 0.018], [0.02, 0.0205], [0.98, 0.0205], [1, 0.018], [1, 0]], 22);
  bloco(h, [0, 0.0615, 0.045], [0.034, 0.036, 0.23], 0.005, [0, 0, 0], 2);
  h.tinta(ACO_FOSCO);
  h.dosDois(() => {
    bloco(h, [0.0195, 0.0665, 0.05], [0.003, 0.006, 0.2], 0.001);
    bloco(h, [0.0172, 0.05, 0.1], [0.0016, 0.018, 0.05], 0.0006);
  });
  h.tinta(FURO);
  bloco(h, [-0.0185, 0.082, 0.052], [0.006, 0.014, 0.048], 0.001);
  h.peca = PM_.ferrolho;
  h.tinta(ACO_CLARO);
  bloco(h, [-0.0175, 0.082, 0.052], [0.0058, 0.0125, 0.046], 0.001);
  h.peca = 0;
  // tubo do puxador, por cima do cano
  h.tinta(ACO);
  cano(h, 0.099, 0.13, 0.318, RETO(0.0095), 16);
  h.peca = PM_.extra;
  h.tinta(PRETO);
  pino(h, [0.008, 0.099, 0.262], [0.04, 0.106, 0.262], [[0, 0.005], [0.3, 0.005], [0.42, 0.0085], [0.92, 0.009], [1, 0.006], [1, 0]], 12);
  h.peca = 0;
  // guarda-mão largo de polímero, com gomos
  h.tinta(POLIMERO);
  h.em([0, 0.069, 0.23], [0, 0, 0], () => h.caixa(0.05, 0.053, 0.155, 0.017, 3));
  h.tinta(PRETO);
  h.dosDois(() => {
    for (let i = 0; i < 6; i++) bloco(h, [0.0252, 0.067, 0.18 + i * 0.02], [0.002, 0.034, 0.006], 0.0008);
  });
  // cano com o apoio da mira
  h.tinta(ACO);
  cano(h, 0.074, 0.3, 0.375, [[0, 0], [0, 0.0088], [0.6, 0.0088], [0.62, 0.0105], [0.98, 0.0105], [1, 0.009], [1, 0]], 16);
  boca(h, 0.074, 0.375, 0.0092, 0.0048);
  h.tinta(PRETO);
  h.em([0, 0.108, 0.311], [0, 0, 0], () => {
    h.tubo(linha(passos(18).map((t): V3 => [Math.cos(t * 6.2832) * 0.0125, Math.sin(t * 6.2832) * 0.0125 + 0.004, 0]), 20, true), 0.0022, 5, { fecha: true });
    bloco(h, [0, -0.003, 0], [0.0018, 0.013, 0.0018], 0);
    bloco(h, [0, -0.014, 0], [0.01, 0.012, 0.012], 0.001);
  });
  // tambor da mira de trás
  pino(h, [-0.013, 0.108, -0.028], [0.013, 0.108, -0.028], [[0, 0], [0, 0.0085], [0.1, 0.0105], [0.9, 0.0105], [1, 0.0085], [1, 0]], 16);
  bloco(h, [0, 0.1, -0.028], [0.012, 0.014, 0.018], 0.001);
  // conjunto do gatilho com a empunhadura
  h.tinta(POLIMERO);
  lado(h, [[-0.075, 0.05], [0.066, 0.05], [0.068, 0.034], [0.02, 0.028], [0.013, 0.004], [0.002, -0.07], [-0.044, -0.064], [-0.038, -0.02], [-0.046, 0.012], [-0.075, 0.03]], 0.03, 0.006);
  h.tinta(PRETO);
  h.dosDois(() => {
    for (let i = 0; i < 8; i++) bloco(h, [0.0152, -0.002 - i * 0.0072, -0.016 - i * 0.0018], [0.0014, 0.003, 0.03], 0, [-0.15, 0, 0]);
  });
  h.tubo(linha([[0, 0.034, 0.064], [0, 0.01, 0.062], [0, -0.004, 0.05], [0, -0.004, 0.026], [0, 0.004, 0.012]], 12), 0.0045, 6);
  h.peca = PM_.gatilho;
  h.tinta(ACO_CLARO);
  h.tubo(linha([[0, 0.032, 0.033], [0, 0.018, 0.036], [0, 0.007, 0.042]], 6), 0.0038, 6, { tampas: true });
  h.peca = 0;
  // seletor com os pontinhos de cor
  h.tinta(ACO_CLARO);
  parafuso(h, 0.0155, 0.036, -0.006, 0.006);
  for (const [i, cor] of ['#e8e8e4', '#c4261c', '#c4261c'].entries()) {
    h.tinta({ cor, rug: 0.6 });
    h.dosDois(() => bloco(h, [0.0154, 0.026 + i * 0.006, -0.02 + i * 0.002], [0.001, 0.0024, 0.0024], 0));
  }
  // coronha
  h.tinta(POLIMERO);
  lado(h, [[-0.072, 0.095], [-0.3, 0.092], [-0.305, 0.086], [-0.302, -0.03], [-0.292, -0.034], [-0.255, 0.018], [-0.12, 0.048], [-0.072, 0.05]], 0.028, 0.007);
  h.tinta({ cor: '#141416', rug: 0.95 });
  bloco(h, [0, 0.029, -0.306], [0.034, 0.125, 0.014], 0.005, [0, 0, 0], 2);
  h.tinta(PRETO);
  h.dosDois(() => bloco(h, [0.0135, 0.07, -0.2], [0.002, 0.006, 0.15], 0.0006));
  // pente curvo
  h.peca = PM_.pente;
  h.tinta(ACO_FOSCO);
  h.varre(linha([[0, 0.05, 0.092], [0, 0, 0.094], [0, -0.06, 0.103], [0, -0.125, 0.123]], 10), [0, 0.2, 1], [[-0.0105, -0.0185], [0.0105, -0.0185], [0.0105, 0.0185], [-0.0105, 0.0185]] as V2[], { anel: true, tampas: true });
  h.tinta(PRETO);
  bloco(h, [0, -0.128, 0.124], [0.024, 0.008, 0.043], 0.002, [-0.3, 0, 0]);
  h.peca = 0;
};

/** Fuzil de aço e madeira, com o pente curvo. */
const fuzil: Desenho = (h) => {
  h.tinta(ACO);
  // caixa e a tampa com nervuras
  bloco(h, [0, 0.06, 0.02], [0.037, 0.05, 0.275], 0.003);
  h.em([0, 0.086, 0.006], [0, 0, 0], () => h.varre([[0, 0, -0.118], [0, 0, 0.118]], [0, 1, 0], [[-0.0185, -0.004], [-0.0185, 0.006], [-0.0125, 0.015], [0, 0.0185], [0.0125, 0.015], [0.0185, 0.006], [0.0185, -0.004]] as V2[], { tampas: true }));
  h.tinta(ACO_FOSCO);
  for (const z of [-0.08, -0.055, -0.03, 0.06, 0.085]) h.em([0, 0.0868, z], [0, 0, 0], () => h.varre([[0, 0, -0.003], [0, 0, 0.003]], [0, 1, 0], [[-0.0192, 0], [-0.013, 0.0158], [0, 0.0194], [0.013, 0.0158], [0.0192, 0]] as V2[], { tampas: true }));
  // janela e ferrolho com a alça
  h.tinta(FURO);
  bloco(h, [-0.0185, 0.084, 0.022], [0.003, 0.014, 0.085], 0.0005);
  h.peca = PM_.ferrolho;
  h.tinta(ACO_CLARO);
  bloco(h, [-0.0182, 0.084, 0.026], [0.0045, 0.011, 0.075], 0.001);
  pino(h, [-0.018, 0.083, 0.058], [-0.05, 0.087, 0.062], [[0, 0.0045], [0.6, 0.0045], [0.7, 0.007], [0.95, 0.007], [1, 0.005], [1, 0]], 12);
  h.peca = 0;
  // seletor comprido do lado direito, rebites
  h.tinta(ACO_FOSCO);
  bloco(h, [-0.0195, 0.0665, -0.02], [0.002, 0.011, 0.115], 0.0006, [0.07, 0, 0]);
  h.tinta(ACO_CLARO);
  for (const [y, z] of [[0.045, 0.14], [0.07, 0.145], [0.045, -0.1], [0.055, 0.1], [0.045, 0.03]] as V2[]) parafuso(h, 0.0186, y, z, 0.0028);
  // coronha
  h.tinta(MADEIRA);
  h.varre(linha([[0, 0.056, -0.112], [0, 0.047, -0.2], [0, 0.031, -0.3], [0, 0.017, -0.372]], 10), [0, 1, 0], gota(0.017, 0.026), { anel: true, tampas: true, escala: (s) => 0.92 + s * 0.62 });
  h.tinta(ACO_FOSCO);
  bloco(h, [0, 0.0155, -0.376], [0.038, 0.09, 0.008], 0.003, [-0.18, 0, 0]);
  // empunhadura
  h.tinta(MADEIRA_CLARA);
  h.varre(linha([[0, 0.036, -0.002], [0, 0.008, -0.01], [0, -0.035, -0.027], [0, -0.072, -0.04]], 9), [0, 0.35, 1], gota(0.0145, 0.022), { anel: true, tampas: true, escala: (s) => 0.95 + Math.sin(s * 3) * 0.08 + s * 0.12 });
  // guarda-mato e gatilho
  h.tinta(ACO);
  h.tubo(linha([[0, 0.036, 0.075], [0, 0.012, 0.073], [0, -0.002, 0.06], [0, -0.002, 0.03], [0, 0.006, 0.012]], 12), 0.0036, 6);
  bloco(h, [0, 0.022, 0.079], [0.008, 0.026, 0.004], 0.001, [0.3, 0, 0]);
  h.peca = PM_.gatilho;
  h.tinta(ACO_CLARO);
  h.tubo(linha([[0, 0.035, 0.035], [0, 0.02, 0.039], [0, 0.009, 0.047]], 6), 0.0038, 6, { tampas: true });
  h.peca = 0;
  // guarda-mão de madeira, em duas partes
  h.tinta(MADEIRA);
  h.varre(linha([[0, 0.054, 0.162], [0, 0.053, 0.24], [0, 0.056, 0.33]], 7), [0, 1, 0], gota(0.022, 0.021), { anel: true, tampas: true, escala: (s) => 1 + Math.sin(s * Math.PI) * 0.12 - s * 0.12 });
  h.tinta(MADEIRA_CLARA);
  h.varre([[0, 0.09, 0.182], [0, 0.09, 0.318]], [0, 1, 0], [[-0.0145, -0.004], [-0.014, 0.006], [-0.008, 0.0135], [0, 0.0155], [0.008, 0.0135], [0.014, 0.006], [0.0145, -0.004]] as V2[], { tampas: true });
  h.tinta(ACO);
  bloco(h, [0, 0.071, 0.156], [0.04, 0.05, 0.014], 0.004);
  bloco(h, [0, 0.073, 0.336], [0.038, 0.048, 0.013], 0.004);
  // alça de mira
  bloco(h, [0, 0.102, 0.158], [0.022, 0.028, 0.05], 0.003);
  h.tinta(PRETO);
  bloco(h, [0, 0.115, 0.143], [0.013, 0.004, 0.06], 0.001, [-0.06, 0, 0]);
  // cano, tubo do gás e massa de mira
  h.tinta(ACO);
  cano(h, 0.066, 0.34, 0.545, RETO(0.0082), 16);
  cano(h, 0.092, 0.33, 0.425, RETO(0.0088), 16);
  bloco(h, [0, 0.079, 0.42], [0.02, 0.036, 0.026], 0.004);
  lado(h, [[0.488, 0.058], [0.52, 0.058], [0.516, 0.09], [0.51, 0.112], [0.498, 0.112], [0.492, 0.09]], 0.016, 0.003);
  h.tubo(linha(passos(16).map((t): V3 => [Math.cos(t * 6.2832) * 0.0105, 0.12 + Math.sin(t * 6.2832) * 0.0105, 0.504]), 18, true), 0.0022, 5, { fecha: true });
  bloco(h, [0, 0.117, 0.504], [0.0018, 0.013, 0.0018], 0);
  h.tinta(ACO_FOSCO);
  cano(h, 0.066, 0.545, 0.583, [[0, 0], [0, 0.0105], [0.75, 0.011], [1, 0.0085], [1, 0]], 14);
  boca(h, 0.066, 0.582, 0.0084, 0.0052);
  h.tinta(ACO_CLARO);
  cano(h, 0.0545, 0.34, 0.54, RETO(0.0026), 6);
  // pente curvo com nervuras
  h.peca = PM_.pente;
  const arco = linha([[0, 0.05, 0.118], [0, 0.005, 0.12], [0, -0.055, 0.137], [0, -0.11, 0.168], [0, -0.152, 0.206]], 14);
  h.tinta({ cor: '#4a4240', metal: 0.6, rug: 0.42 });
  h.varre(arco, [0, 0.4, 1], [[-0.0125, -0.029], [0.0125, -0.029], [0.0125, 0.029], [-0.0125, 0.029]] as V2[], { anel: true, tampas: true });
  h.tinta(ACO_FOSCO);
  for (const q of [-0.014, 0.002, 0.018]) h.dosDois(() => h.varre(arco.slice(4), [0, 0.4, 1], ([[0.012, q - 0.003], [0.0142, q - 0.0015], [0.0142, q + 0.0015], [0.012, q + 0.003]] as V2[]), {}));
  h.peca = 0;
};

/** Contorno arredondado (mais fino em cima) para madeira: largura e altura do meio até a borda. */
function gota(a: number, b: number, n = 14): V2[] {
  return passos(n).slice(0, -1).map((t): V2 => {
    const g = t * Math.PI * 2;
    const [s, c] = [Math.sin(g), Math.cos(g)];
    const e = (q: number) => Math.sign(q) * Math.abs(q) ** 0.75;
    return [e(s) * a * (1 - 0.12 * c), e(c) * b];
  });
}

/** Rifle de caça comprido, com luneta, ferrolho de puxar e coronha de madeira inteiriça. */
const precisao: Desenho = (h) => {
  h.tinta(MADEIRA);
  // coronha inteira, do ombro até a frente
  h.varre(linha([[0, 0.012, -0.36], [0, 0.026, -0.26], [0, 0.03, -0.16], [0, 0.02, -0.085], [0, 0.022, -0.03]], 14), [0, 1, 0], gota(0.02, 0.034), { anel: true, tampas: true, escala: (s) => (s < 0.55 ? 1.45 - s * 0.85 : 0.98 - (s - 0.55) * 0.35) });
  h.varre(linha([[0, 0.022, -0.045], [0, 0.034, 0.03], [0, 0.042, 0.16], [0, 0.046, 0.3], [0, 0.05, 0.42]], 14), [0, 1, 0], gota(0.022, 0.026), { anel: true, tampas: true, escala: (s) => 0.95 + Math.sin(Math.min(1, s * 2.4) * Math.PI * 0.6) * 0.16 - s * 0.3 });
  h.tinta(MADEIRA_CLARA);
  h.varre(linha([[0, 0.02, 0.0], [0, -0.012, -0.012], [0, -0.05, -0.032]], 6), [0, 0.4, 1], gota(0.016, 0.022), { anel: true, tampas: true, escala: (s) => 1.05 - s * 0.05 });
  // apoio do rosto e soleira de borracha
  h.tinta({ cor: '#3a2a20', rug: 0.95 });
  h.em([0, 0.063, -0.22], [0.06, 0, 0], () => h.caixa(0.036, 0.026, 0.13, 0.012, 2));
  h.tinta({ cor: '#161618', rug: 0.95 });
  bloco(h, [0, 0.012, -0.368], [0.044, 0.108, 0.018], 0.007, [0, 0, 0], 2);
  // ação e cano pesado
  h.tinta(ACO);
  cano(h, 0.073, -0.06, 0.16, [[0, 0], [0, 0.0155], [0.02, 0.0175], [0.98, 0.0175], [1, 0.0155], [1, 0]], 20);
  cano(h, 0.073, 0.16, 0.66, [[0, 0.0165], [0.06, 0.0155], [0.2, 0.0122], [1, 0.0092], [1, 0]], 18);
  h.tinta(ACO_FOSCO);
  cano(h, 0.073, 0.655, 0.72, [[0, 0], [0, 0.0135], [0.2, 0.0145], [0.9, 0.0145], [1, 0.012], [1, 0]], 18);
  h.tinta(FURO);
  h.dosDois(() => {
    for (const z of [0.672, 0.688, 0.704]) bloco(h, [0.0136, 0.073, z], [0.003, 0.013, 0.006], 0);
  });
  boca(h, 0.073, 0.72, 0.012, 0.0056);
  // janela, ferrolho com a bolota
  h.tinta(FURO);
  bloco(h, [-0.0145, 0.079, 0.055], [0.008, 0.013, 0.07], 0.001);
  h.peca = PM_.ferrolho;
  h.tinta(ACO_CLARO);
  cano(h, 0.076, -0.085, 0.085, [[0, 0], [0, 0.0095], [0.06, 0.0115], [0.95, 0.0115], [1, 0.009], [1, 0]], 16, -0.0035);
  pino(h, [-0.006, 0.074, -0.035], [-0.05, 0.05, -0.04], [[0, 0.0045], [1, 0.0042]], 10);
  h.bola([-0.053, 0.0485, -0.0405], 0.0095, 12, 8);
  h.peca = 0;
  // luneta com anéis e tambores
  h.tinta(PRETO);
  cano(h, 0.123, -0.09, 0.205, [[0, 0], [0, 0.017], [0.03, 0.0195], [0.18, 0.0195], [0.26, 0.0135], [0.68, 0.0135], [0.8, 0.0225], [0.97, 0.0235], [1, 0.0225], [1, 0.0185]], 24);
  h.tinta(ACO);
  for (const z of [0.0, 0.085]) {
    cano(h, 0.123, z - 0.008, z + 0.008, RETO(0.0165), 20);
    bloco(h, [0, 0.1, z], [0.016, 0.026, 0.016], 0.002);
  }
  h.tinta(PRETO);
  pino(h, [0, 0.133, 0.043], [0, 0.153, 0.043], [[0, 0.0095], [0.25, 0.0095], [0.3, 0.0115], [0.95, 0.0115], [1, 0.0095], [1, 0]], 18);
  pino(h, [-0.01, 0.123, 0.043], [-0.031, 0.123, 0.043], [[0, 0.0095], [0.25, 0.0095], [0.3, 0.0115], [0.95, 0.0115], [1, 0.0095], [1, 0]], 18);
  h.tinta({ cor: '#3a5a8c', metal: 0.95, rug: 0.06 });
  h.em([0, 0.123, 0.199], [0, 0, 0], () => h.disco(0.019, 18, undefined, 0.002));
  h.em([0, 0.123, -0.0903], [0, Math.PI, 0], () => h.disco(0.0155, 16, undefined, 0.001));
  // guarda-mato, gatilho e o pezinho dobrado
  h.tinta(ACO);
  h.tubo(linha([[0, 0.02, 0.068], [0, 0.0, 0.064], [0, -0.01, 0.05], [0, -0.01, 0.028], [0, 0.0, 0.014]], 12), 0.0036, 6);
  h.peca = PM_.gatilho;
  h.tinta(ACO_CLARO);
  h.tubo(linha([[0, 0.022, 0.034], [0, 0.008, 0.037], [0, -0.002, 0.043]], 6), 0.0034, 6, { tampas: true });
  h.peca = 0;
  h.tinta(ACO_FOSCO);
  h.dosDois(() => {
    pino(h, [0.013, 0.022, 0.39], [0.015, 0.027, 0.2], [[0, 0.0048], [0.6, 0.0048], [0.62, 0.0036], [0.95, 0.0036], [0.96, 0.0065], [1, 0.0065], [1, 0]], 10);
  });
  bloco(h, [0, 0.026, 0.395], [0.036, 0.012, 0.02], 0.003);
  h.peca = PM_.pente;
  h.tinta(ACO_FOSCO);
  bloco(h, [0, 0.004, 0.105], [0.024, 0.06, 0.07], 0.004);
  h.tinta(PRETO);
  bloco(h, [0, -0.027, 0.105], [0.028, 0.007, 0.074], 0.002);
  h.peca = 0;
};

/** Alça, pino e argola em cima de uma granada (o corpo tem o alto em `y`). */
function espoleta(h: Forja, y: number, r: number): void {
  h.tinta(ACO_CLARO);
  pino(h, [0, y, 0], [0, y + 0.02, 0], [[0, 0.0115], [0.4, 0.0115], [0.45, 0.009], [1, 0.009], [1, 0]], 14);
  // alça (solta quando sai da mão)
  h.peca = PM_.ferrolho;
  h.tinta(ACO);
  h.varre(linha([[0, y + 0.02, 0.006], [0, y + 0.0225, -0.008], [0, y + 0.012, -r * 0.8], [0, y - 0.02, -r - 0.005], [0, y - 0.055, -r - 0.002]], 12), [0, 0.3, 1], [[-0.006, -0.0008], [0.006, -0.0008], [0.006, 0.0008], [-0.006, 0.0008]] as V2[], { anel: true, tampas: true });
  // argola
  h.peca = PM_.cao;
  h.tinta(ACO_CLARO);
  pino(h, [-0.013, y + 0.014, 0], [0.016, y + 0.014, 0], [[0, 0.0012], [1, 0.0012]], 6);
  h.tubo(linha(passos(14).map((t): V3 => [0.029 + Math.cos(t * 6.2832) * 0.0125, y + 0.012 + Math.sin(t * 6.2832) * 0.0125, 0.002]), 16, true), 0.0012, 5, { fecha: true });
  h.peca = 0;
}

const fumaca: Desenho = (h) => {
  h.tinta({ cor: '#8e959a', rug: 0.5, metal: 0.2 });
  pino(h, [0, -0.062, 0], [0, 0.056, 0], [[0, 0], [0, 0.026], [0.03, 0.0285], [0.97, 0.0285], [1, 0.026], [1, 0]], 24);
  h.tinta({ cor: '#e9e9e2', rug: 0.55 });
  pino(h, [0, -0.02, 0], [0, 0.0, 0], [[0, 0.0285], [0, 0.0291], [1, 0.0291], [1, 0.0285]], 24);
  h.tinta({ cor: '#2f6f8f', rug: 0.5 });
  pino(h, [0, 0.006, 0], [0, 0.018, 0], [[0, 0.0285], [0, 0.0291], [1, 0.0291], [1, 0.0285]], 24);
  h.tinta(FURO);
  for (let i = 0; i < 4; i++) h.em([Math.cos(i * 1.571 + 0.6) * 0.017, 0.0565, Math.sin(i * 1.571 + 0.6) * 0.017], [-Math.PI / 2, 0, 0], () => h.disco(0.0042, 8));
  espoleta(h, 0.056, 0.026);
};

const granada: Desenho = (h) => {
  h.tinta({ cor: '#4a5a34', rug: 0.55, metal: 0.15 });
  // miolo e os gomos
  h.bola([0, -0.006, 0], [0.0285, 0.039, 0.0285], 18, 12);
  h.tinta({ cor: '#566a3b', rug: 0.5, metal: 0.15 });
  for (let a = 0; a < 5; a++) {
    const v = ((a + 0.5) / 5 - 0.5) * 2.35;
    for (let k = 0; k < 8; k++) {
      const g = (k / 8) * Math.PI * 2;
      const c = Math.cos(v);
      h.em([Math.sin(g) * c * 0.0285, -0.006 + Math.sin(v) * 0.039, Math.cos(g) * c * 0.0285], [-v * 0.8, g, 0], () => h.caixa(0.0195 * (0.35 + 0.65 * c), 0.0145, 0.008, 0.003));
    }
  }
  h.tinta({ cor: '#d8b52a', rug: 0.5 });
  pino(h, [0, 0.027, 0], [0, 0.033, 0], [[0, 0.018], [0, 0.0195], [1, 0.0165], [1, 0.012]], 20);
  espoleta(h, 0.033, 0.024);
};

const DESENHO: Record<NomeArma, Desenho> = { pistola, mini, sub, fuzil, precisao, fumaca, granada };

export interface Medida {
  /** Boca do cano, janela de onde sai a cápsula, mão esquerda, e quanto a coronha passa para trás. */
  boca: V3;
  janela: V3;
  frente: V3;
  coronha: number;
  /** Curso do ferrolho (m) e do gatilho (rad). */
  curso: number;
  /** Onde a mão pega o pente. */
  pente: V3;
}
export const MEDIDA: Record<NomeArma, Medida> = {
  pistola: { boca: [0, 0.0515, 0.142], janela: [-0.015, 0.062, 0.034], frente: [0.03, -0.022, 0.004], coronha: 0, curso: 0.036, pente: [0, -0.06, -0.03] },
  mini: { boca: [0, 0.055, 0.217], janela: [-0.022, 0.062, 0.055], frente: [0.02, 0.03, 0.115], coronha: 0, curso: 0.05, pente: [0, -0.13, 0] },
  sub: { boca: [0, 0.074, 0.378], janela: [-0.022, 0.082, 0.052], frente: [0.006, 0.04, 0.235], coronha: 0.31, curso: 0.045, pente: [0, -0.07, 0.105] },
  fuzil: { boca: [0, 0.066, 0.585], janela: [-0.022, 0.086, 0.022], frente: [0.006, 0.036, 0.255], coronha: 0.38, curso: 0.062, pente: [0, -0.08, 0.15] },
  precisao: { boca: [0, 0.073, 0.724], janela: [-0.02, 0.082, 0.055], frente: [0.006, 0.02, 0.25], coronha: 0.375, curso: 0.07, pente: [0, -0.02, 0.105] },
  fumaca: { boca: [0, 0, 0], janela: [0, 0, 0], frente: [0.03, 0.05, 0], coronha: 0, curso: 0, pente: [0, 0, 0] },
  granada: { boca: [0, 0, 0], janela: [0, 0, 0], frente: [0.03, 0.05, 0], coronha: 0, curso: 0, pente: [0, 0, 0] },
};

/** A poeira da rua junta embaixo dos veículos: a arma é desenhada mais alto, para não pegar essa cor. */
const ALTO = 2;
const prontas = new Map<string, THREE.BufferGeometry>();
function malha(nome: NomeArma, leve: boolean): THREE.BufferGeometry {
  const chave = `${nome}${leve}`;
  let g = prontas.get(chave);
  if (!g) {
    const h = new Forja();
    if (leve) h.capricho = 0.55;
    DESENHO[nome](h);
    g = h.pronta();
    g.translate(0, ALTO, 0);
    g.computeBoundingSphere();
    prontas.set(chave, g);
  }
  return g;
}

const T = new THREE.Matrix4();
/** Uma arma na mão, na mesa ou no chão. As peças dela se mexem. */
export class ArmaFeita {
  readonly raiz = new THREE.Group();
  private pintura = new Pintura('#ffffff');
  private m: THREE.Mesh;

  constructor(readonly nome: NomeArma, leve: boolean) {
    this.m = new THREE.Mesh(malha(nome, leve), this.pintura.chapa);
    this.m.name = `arma: ${nome}`;
    this.m.position.y = -ALTO;
    this.m.castShadow = !leve;
    this.m.customDepthMaterial = this.pintura.sombra;
    this.raiz.add(this.m);
  }
  get triangulos(): number {
    return this.m.geometry.index!.count / 3;
  }

  /** `puxado` 0 a 1: ferrolho atrás; `aperta`: dedo no gatilho; `pente`: 0 no lugar, 1 fora (some em 2). */
  mexe(puxado: number, aperta: number, pente = 0, cao = 0): void {
    const m = this.pintura.pecas.value;
    const { curso, pente: pe } = MEDIDA[this.nome];
    m[PM_.ferrolho].makeTranslation(0, 0, -curso * puxado);
    if (this.nome === 'precisao' && puxado > 0) {
      // a bolota sobe antes de o ferrolho vir para trás
      const gira = Math.min(1, puxado * 4);
      m[PM_.ferrolho].makeTranslation(-0.0035, ALTO + 0.076, -curso * Math.max(0, (puxado - 0.2) / 0.8)).multiply(T.makeRotationZ(-gira * 0.95)).multiply(T.makeTranslation(0.0035, -ALTO - 0.076, 0));
    }
    m[PM_.extra].makeTranslation(0, 0, -0.06 * Math.max(0, puxado - 1));
    m[PM_.gatilho].makeTranslation(0, 0, -0.004 * aperta);
    m[PM_.cao].makeTranslation(0, ALTO + 0.036, -0.05).multiply(T.makeRotationX(cao * 0.5)).multiply(T.makeTranslation(0, -ALTO - 0.036, 0.05));
    if (this.nome === 'fumaca' || this.nome === 'granada') {
      // sem o pino (cão) e sem a alça (ferrolho)
      if (cao) m[PM_.cao].makeScale(0, 0, 0);
      else m[PM_.cao].identity();
      if (puxado) m[PM_.ferrolho].makeScale(0, 0, 0);
      return;
    }
    if (pente >= 2) m[PM_.pente].makeScale(0, 0, 0);
    else m[PM_.pente].makeTranslation(0, -0.16 * pente * (pe[1] > -0.05 ? 0.6 : 1), 0);
  }

  descarta(): void {
    this.raiz.removeFromParent();
    this.pintura.chapa.dispose();
    this.pintura.vidro.dispose();
    this.pintura.sombra.dispose();
  }
}
