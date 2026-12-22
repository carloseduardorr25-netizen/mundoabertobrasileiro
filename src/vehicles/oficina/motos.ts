import { type V2, type V3, contorno, lerp, linha, macio, passos } from './conta';
import { CAPRICHO, Forja, type Nivel, type Tinta } from './forja';
import type { NomeFigura } from './figuras';
import { CHAO, type Ficha, doAssento, giraEm, rodando } from './ficha';
import { casco, colante, lateral, type Corte } from './moldes';
import { cano, estofado, mola, paralamaArco, pino } from './pecas';
import { ACO, BORRACHA, CROMO, ESCURO, PRETO, rodaDeRaios } from './roda';

/**
 * Motos de rua feitas do zero: a Popinha 100, as duas Titânias, a Trovão 300 e as de entrega (gás e
 * água). Uma bancada só monta todas; cada uma tem as medidas, o tanque, a rabeta, o farol, o motor e
 * o escapamento dela.
 */
export const P = { guidao: 1, rodaF: 2, rodaT: 3, descanso: 4 };
const PEZINHO: V3 = [0.1, 0.24, -0.06];

const TINTA: Tinta = { cor: '#ffffff', rug: 0.16, lataria: 1 };
const ALUM: Tinta = { cor: '#a9acae', metal: 0.85, rug: 0.42 };
const ALUM_ESCURO: Tinta = { cor: '#7c8083', metal: 0.8, rug: 0.5 };
const FERRO: Tinta = { cor: '#1b1b1d', rug: 0.42 };
const PLASTICO: Tinta = { cor: '#202124', rug: 0.62 };
const NAPA: Tinta = { cor: '#17181a', rug: 0.6 };
const AMBAR: Tinta = { cor: '#e07a10', rug: 0.12 };
const VERMELHO: Tinta = { cor: '#a8130d', rug: 0.14 };
const OURO: Tinta = { cor: '#c79a3c', metal: 0.8, rug: 0.32 };

type Tipo = 'popinha' | 'titania125' | 'titania150' | 'trovao' | 'gas' | 'agua';
interface Medidas {
  /** Eixos das rodas (frente e trás), raios, larguras e aros. */
  z: V2;
  R: V2;
  larg: V2;
  aro: V2;
  /** Distância do garfo ao eixo da coluna. */
  avanco: number;
  /** Onde ficam os pés (em cima da pedaleira) e as mãos. */
  pe: V3;
  mao: V3;
  tronco: number;
  farol: { p: V3; r: V2 };
  lanterna: { p: V3; r: V2 };
}
const URBANA: Medidas = { z: [0.66, -0.655], R: [0.3, 0.308], larg: [0.07, 0.088], aro: [0.232, 0.232], avanco: 0.045, pe: [0.2, 0.325, -0.03], mao: [0.305, 1.075, 0.175], tronco: 0.12, farol: { p: [0, 0.875, 0.452], r: [0.082, 0.082] }, lanterna: { p: [0, 0.755, -0.9], r: [0.075, 0.035] } };
const MEDIDAS: Record<Tipo, Medidas> = {
  popinha: { z: [0.61, -0.6], R: [0.278, 0.262], larg: [0.06, 0.08], aro: [0.219, 0.184], avanco: 0.04, pe: [0.19, 0.3, 0.03], mao: [0.285, 1.03, 0.165], tronco: 0.11, farol: { p: [0, 0.9, 0.405], r: [0.066, 0.056] }, lanterna: { p: [0, 0.7, -0.845], r: [0.06, 0.03] } },
  titania125: URBANA,
  titania150: { ...URBANA, farol: { p: [0, 0.885, 0.474], r: [0.092, 0.072] }, lanterna: { p: [0, 0.795, -0.885], r: [0.07, 0.03] } },
  trovao: { z: [0.69, -0.685], R: [0.295, 0.314], larg: [0.11, 0.142], aro: [0.219, 0.219], avanco: 0.05, pe: [0.2, 0.36, -0.12], mao: [0.305, 1.055, 0.205], tronco: 0.24, farol: { p: [0, 0.885, 0.51], r: [0.095, 0.08] }, lanterna: { p: [0, 0.865, -0.845], r: [0.05, 0.02] } },
  gas: { ...URBANA, lanterna: { p: [0, 0.62, -0.93], r: [0.075, 0.035] } },
  agua: { ...URBANA, lanterna: { p: [0, 0.62, -0.93], r: [0.075, 0.035] } },
};
const INCLINA = 0.498;
const zc = (m: Medidas, y: number, frente = 0): number => m.z[0] - m.avanco * 1.117 - INCLINA * (y - m.R[0]) + frente;

function fazMoto(tipo: Tipo, nivel: Nivel): { chapa: Forja; vidro: Forja | null } {
  const M = MEDIDAS[tipo];
  const f = new Forja();
  const g = new Forja();
  const perto = nivel < 2;
  const longe = nivel === 3;
  f.capricho = g.capricho = CAPRICHO[nivel];
  const s = (a: number, b: number, c: number) => [a, nivel === 1 && a > 12 ? Math.round(a * 0.62) : a, b, c][nivel];
  const pop = tipo === 'popinha';
  const trovao = tipo === 'trovao';
  const t150 = tipo === 'titania150';
  const carga = tipo === 'gas' || tipo === 'agua';
  const [zF, zT] = M.z;
  const [RF, RT] = M.R;
  const c = (y: number, frente = 0) => zc(M, y, frente);

  // ------------------------------------------------------------ rodas
  const roda = (i: 0 | 1) => {
    const [z, R, w, a] = [M.z[i], M.R[i], M.larg[i], M.aro[i]];
    const disco = i === 0 && (t150 || trovao);
    f.peca = i ? P.rodaT : P.rodaF;
    f.em([0, R, z], [0, 0, 0], () => {
      rodaDeRaios(f, nivel, { raio: R, largura: w, aro: a, raios: trovao ? 0 : 36, fio: 0.0017, cubo: disco || trovao ? 0.038 : pop ? 0.058 : 0.072, cuboL: disco || trovao ? 0.09 : 0.13, tambor: !disco && !trovao, piso: true, aroTinta: trovao ? OURO : CROMO });
      if (trovao) {
        f.tinta(OURO);
        const l = a - 0.04;
        for (let k = 0; k < 5; k++) {
          f.em([0, 0, 0], [(k * Math.PI * 2) / 5, 0, 0], () => {
            if (longe) f.em([0, 0.03 + l / 2, 0], [0, 0, 0], () => f.caixa(0.03, l, 0.05, 0));
            else for (const q of [1, -1]) f.em([0, 0.03 + l / 2, q * 0.02], [q * 0.09, 0, 0], () => f.caixa(0.03, l, 0.017, 0.005));
          });
        }
      }
      if (longe) return;
      f.tinta({ cor: '#b8bcbf', metal: 1, rug: 0.25 });
      if (disco) for (const x of trovao ? [0.062, -0.062] : [-0.058]) f.torno([[0.128, x - 0.002], [0.128, x + 0.002], [0.078, x + 0.002], [0.078, x - 0.002], [0.128, x - 0.002]], s(26, 14, 8));
      if (disco) for (const x of trovao ? [0.062, -0.062] : [-0.058]) for (let k = 0; k < 5; k++) f.em([x, 0, 0], [(k * Math.PI * 2) / 5, 0, 0], () => f.em([0, 0.058, 0], [0, 0, 0], () => f.caixa(0.004, 0.05, 0.012, 0)));
      if (i) {
        // coroa da corrente
        f.tinta(ACO);
        f.em([0.082, 0, 0], [0, 0, 0], () => f.torno([[0.09, -0.003], [0.09, 0.003], [0.05, 0.004], [0.05, -0.003]], s(24, 12, 8)));
      }
    });
    f.peca = 0;
  };
  roda(0);
  roda(1);

  // ------------------------------------------------------------ quadro
  f.tinta(trovao ? { cor: '#26272a', rug: 0.35 } : FERRO);
  const baixo = pop ? 0.47 : 0.25;
  f.tubo([[0, 0.93, c(0.93)], [0, 0.76, c(0.76)]], 0.031, s(12, 7, 4), { tampas: true });
  if (!pop) {
    cano(f, [[0, 0.78, c(0.78) - 0.02], [0, 0.6, 0.345], [0, 0.4, 0.315], [0, 0.27, 0.24], [0, baixo, 0.1]], 0.0185, s(9, 6, 3), s(14, 7, 4));
    f.dosDois(() => cano(f, [[0.03, 0.8, 0.2], [0.075, 0.74, -0.1], [0.098, 0.735, -0.42], [0.09, 0.76, -0.72]], 0.013, s(7, 5, 3), s(8, 5, 3)));
    if (!longe) f.dosDois(() => cano(f, [[0.075, 0.73, -0.12], [0.092, 0.52, -0.16], [0.088, 0.33, -0.16], [0.075, 0.25, -0.02]], 0.0135, s(7, 5, 3), s(8, 5, 3)));
  }

  // ------------------------------------------------------------ motor
  const blocoCor: Tinta = trovao ? { cor: '#2a2b2e', metal: 0.4, rug: 0.45 } : ALUM;
  const cy = pop ? 0.33 : 0.36;
  f.tinta(blocoCor);
  f.em([0, cy, 0.02], [0, 0, 0], () => f.caixa(pop ? 0.15 : 0.185, pop ? 0.17 : 0.19, pop ? 0.29 : 0.34, 0.045, s(3, 1, 1)));
  if (!longe) {
    const tampa = (x: number, y: number, z: number, r: number, t: Tinta = blocoCor) => {
      f.tinta(t);
      f.em([x, y, z], [0, x < 0 ? Math.PI : 0, 0], () => f.torno([[r, -0.03], [r * 0.985, 0.01], [r * 0.86, 0.022], [r * 0.4, 0.026], [0, 0.026]], s(22, 12, 6)));
      if (!perto) return;
      f.tinta(ALUM_ESCURO);
      for (let k = 0; k < 6; k++) f.bola([x + Math.sign(x) * 0.013, y + Math.cos(k * 1.047 + 0.4) * r * 0.93, z + Math.sin(k * 1.047 + 0.4) * r * 0.93], [0.008, 0.0055, 0.0055], 6, 2);
    };
    const x = pop ? 0.074 : 0.092;
    tampa(x, cy, 0.08, pop ? 0.078 : 0.088, trovao ? OURO : blocoCor);
    tampa(x, cy + 0.005, -0.075, pop ? 0.058 : 0.064);
    tampa(-x, cy - 0.005, 0.05, pop ? 0.084 : 0.1, trovao ? OURO : blocoCor);
    tampa(-x, cy + 0.02, -0.095, pop ? 0.05 : 0.055);
  }
  if (pop) {
    // cilindro deitado, com aletas
    f.tinta(ALUM_ESCURO);
    const al: V2[] = [];
    const n = [8, 5, 3, 2][nivel];
    for (let k = 0; k < n; k++) al.push([0.044, 0.01 + (k / n) * 0.13], [0.064, 0.013 + (k / n) * 0.13], [0.064, 0.017 + (k / n) * 0.13], [0.044, 0.02 + (k / n) * 0.13]);
    f.em([0, 0.35, 0.14], [-0.12, -Math.PI / 2, 0], () => f.torno([...al, [0.055, 0.142], [0.055, 0.185], [0.042, 0.198], [0, 0.198]], s(16, 9, 6)));
    f.tinta(PLASTICO);
    if (!longe) cano(f, [[0, 0.47, 0.2], [0.012, 0.485, 0.13], [0.02, 0.5, 0.02]], 0.021, s(8, 5, 4), s(6, 3, 2));
    f.tinta(ALUM);
    if (!longe) f.em([0, 0.445, 0.215], [0, 0, 0], () => f.caixa(0.05, 0.06, 0.06, 0.012));
  } else {
    // cilindro em pé, um pouco para a frente, com aletas
    f.tinta(trovao ? { cor: '#333539', metal: 0.4, rug: 0.5 } : ALUM_ESCURO);
    f.em([0, 0.455, 0.135], [0.2, 0, 0], () => {
      if (longe) {
        f.em([0, 0.12, 0], [0, 0, 0], () => f.caixa(0.15, 0.24, 0.16, 0));
        return;
      }
      f.em([0, 0.1, 0], [0, 0, 0], () => f.caixa(0.115, 0.22, 0.12, 0.01));
      const n = perto ? 9 : 5;
      for (let k = 0; k < n; k++) f.em([0, 0.015 + (k / n) * 0.175, 0], [0, 0, 0], () => f.caixa(0.165 - 0.012 * Math.abs(k - n / 2) * 0.5, 0.0065, 0.175, 0));
      f.tinta(trovao ? OURO : ALUM);
      f.em([0, 0.222, 0], [0, 0, 0], () => f.caixa(0.15, 0.062, 0.15, 0.024, s(2, 1, 1)));
      f.tinta(ALUM_ESCURO);
      if (perto) for (const q of [1, -1]) f.em([q * 0.074, 0.222, 0.0], [0, q > 0 ? 0 : Math.PI, 0], () => f.torno([[0.024, -0.004], [0.023, 0.008], [0, 0.009]], 12));
    });
    if (!longe) {
      // carburador, mangueira do filtro, cabo da vela
      f.tinta(ALUM);
      f.em([0.01, 0.6, 0.02], [0.2, 0, 0], () => f.caixa(0.055, 0.085, 0.065, 0.014));
      f.tinta(PLASTICO);
      f.tubo([[0.01, 0.605, 0.07], [0.01, 0.6, -0.14]], 0.026, s(10, 6, 4));
      f.em([0, 0.58, -0.19], [0, 0, 0], () => f.caixa(0.15, 0.2, 0.12, 0.02));
      if (perto) cano(f, [[0.055, 0.6, 0.27], [0.085, 0.65, 0.27], [0.06, 0.74, 0.2]], 0.0045, 4, 6);
    }
    // bateria e fios, atrás da tampa lateral
    if (!longe) f.em([0, 0.6, -0.33], [0, 0, 0], () => f.caixa(0.12, 0.16, 0.13, 0.01));
  }

  // ------------------------------------------------------------ escapamento (lado direito)
  const preto = trovao;
  f.tinta(preto ? { cor: '#35363a', metal: 0.7, rug: 0.4 } : CROMO);
  if (!longe) {
    if (pop) cano(f, [[-0.02, 0.33, 0.315], [-0.05, 0.25, 0.33], [-0.095, 0.2, 0.22], [-0.112, 0.195, 0.0], [-0.12, 0.215, -0.18]], 0.0145, s(8, 5, 3), s(14, 7, 3));
    else for (const q of trovao ? [0.035, -0.035] : [-0.035]) cano(f, [[q, 0.6, 0.245], [q - 0.005, 0.585, 0.335], [q - 0.02, 0.48, 0.385], [q - 0.035, 0.33, 0.35], [-0.08, 0.222, 0.21], [-0.108, 0.212, 0.04], [-0.13, 0.235, -0.16]], 0.017, s(9, 6, 3), s(20, 10, 4));
  }
  const [e0, e1]: V3[] = pop ? [[-0.122, 0.212, -0.16], [-0.14, 0.31, -0.76]] : trovao ? [[-0.13, 0.235, -0.15], [-0.182, 0.47, -0.8]] : t150 ? [[-0.13, 0.232, -0.15], [-0.162, 0.4, -0.86]] : [[-0.13, 0.232, -0.15], [-0.155, 0.325, -0.9]];
  const er = trovao ? 0.062 : t150 ? 0.05 : 0.045;
  if (trovao) {
    f.tubo([e0, [-0.15, 0.32, -0.42]], 0.021, s(9, 6, 3));
    f.tinta({ cor: '#a7abae', metal: 0.95, rug: 0.3 });
    pino(f, [-0.15, 0.32, -0.42], e1, [[0, 0.02], [0.1, er * 0.86], [0.18, er], [0.94, er], [1, er * 0.8], [1, 0]], s(18, 10, 5));
    if (!longe) {
      f.tinta(OURO);
      pino(f, [-0.1788, 0.456, -0.763], e1, [[0, er + 0.001], [0.6, er + 0.0015], [1, er * 0.8], [1, 0.022], [0.7, 0.02], [0.7, 0]], s(18, 10, 5));
    }
  } else pino(f, e0, e1, [[0, 0.017], [0.1, er * 0.75], [0.17, er * 0.95], [0.9, er], [0.97, er * 0.72], [1, er * 0.7], [1, 0]], s(18, 10, 5));
  if (perto) {
    const d: V3 = [e1[0] - e0[0], e1[1] - e0[1], e1[2] - e0[2]];
    f.tinta(ESCURO);
    f.em([e1[0], e1[1] + 0.001, e1[2] - 0.0015], [Math.atan2(d[1], -d[2]), Math.PI, 0], () => f.disco(0.017, 10));
    // protetor de calor
    f.tinta(trovao ? { cor: '#1f2023', rug: 0.5 } : { cor: '#c4c8ca', metal: 1, rug: 0.2 });
    const p: V3 = [lerp(e0[0], e1[0], 0.42) - er * 0.92, lerp(e0[1], e1[1], 0.42) + 0.006, lerp(e0[2], e1[2], 0.42)];
    f.em(p, [Math.atan2(d[1], -d[2]), 0.04, 0.12], () => f.caixa(0.008, er * 1.15, 0.3, 0.0035));
    f.tinta(ESCURO);
    const i = Math.atan2(d[1], -d[2]);
    for (let k = 0; k < 6; k++) f.em([p[0] - 0.0046, p[1] - (k - 2.5) * -0.044 * -Math.sin(i), p[2] - (k - 2.5) * 0.044 * Math.cos(i)], [0, -Math.PI / 2, 0], () => f.disco(0.0095, 8), [1, 1.2, 1]);
  }

  // ------------------------------------------------------------ balança, amortecedor e corrente
  f.dosDois(() => {
    f.tinta(trovao ? ALUM : FERRO);
    const x = trovao ? 0.102 : 0.088;
    if (!longe) f.varre([[x, pop ? 0.33 : 0.35, -0.13], [x, RT + 0.012, zT + 0.03], [x, RT, zT - 0.03]], [0, 1, 0], [[-0.011, -0.019], [0.011, -0.019], [0.011, 0.019], [-0.011, 0.019]].reverse() as V2[], { anel: true, tampas: true });
    if (trovao) return;
    const [a, b]: V3[] = pop ? [[0.108, 0.62, -0.46], [0.104, 0.29, zT + 0.02]] : [[0.122, 0.715, -0.485], [0.112, 0.34, zT + 0.03]];
    const m = (t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
    f.tinta(CROMO);
    if (longe) {
      f.tubo([a, b], 0.02, 4);
      return;
    }
    pino(f, m(0), m(0.34), [[0, 0], [0, 0.022], [1, 0.025], [1, 0]], s(14, 8, 5));
    if (perto) {
      f.tinta(ACO);
      f.tubo([m(0.3), m(0.95)], 0.0105, 7);
      f.tinta(t150 ? { cor: '#b9281d', rug: 0.35 } : CROMO);
      mola(f, m(0.34), m(0.86), 0.0205, 7, 0.0038);
    } else f.tubo([m(0.34), m(0.88)], 0.02, 6);
    f.tinta(ALUM);
    pino(f, m(0.85), m(1), [[0, 0], [0, 0.024], [0.6, 0.018], [1, 0.013]], s(12, 6, 5));
  });
  if (trovao && !longe) {
    // amortecedor único no meio
    f.tinta({ cor: '#b9281d', rug: 0.35 });
    if (perto) mola(f, [0, 0.42, -0.24], [0, 0.64, -0.31], 0.032, 6, 0.0055);
    f.tinta(ACO);
    f.tubo([[0, 0.38, -0.225], [0, 0.7, -0.33]], perto ? 0.014 : 0.03, s(8, 6, 4));
  }
  if (!longe) {
    const zs = pop ? -0.085 : -0.1;
    if (trovao || t150) {
      // corrente à mostra, com a capa em cima
      f.tinta({ cor: '#4a4237', metal: 0.7, rug: 0.55 });
      for (const k of [1, -1]) f.tubo([[0.082, cy + k * 0.036, zs], [0.082, RT + k * 0.089, zT]], 0.0055, 4);
      f.tinta(PLASTICO);
      f.varre([[0.09, cy + 0.062, zs - 0.08], [0.09, RT + 0.108, zT + 0.05], [0.09, RT + 0.06, zT - 0.1]], [0, 1, 0], [[-0.018, -0.02], [0.012, -0.02], [0.012, 0.006], [-0.018, 0.006]].reverse() as V2[], { anel: true, tampas: true });
    } else {
      f.tinta(pop ? PLASTICO : FERRO);
      const cx: [number, number, number][] = [[-0.03, cy + 0.052, 0.05], [-0.03, cy - 0.055, 0.05], [-zT + zs, RT - 0.105, 0.07], [-zT + zs + 0.105, RT, 0.09], [-zT + zs, RT + 0.105, 0.07]];
      f.em([0.103, 0, zs], [0, Math.PI / 2, 0], () => f.chapa(contorno(cx, s(5, 2, 1)), 0.03, 0.008));
    }
    f.tinta(ACO);
    f.tubo([[-0.13, RT, zT], [0.13, RT, zT]], 0.0095, 6, { tampas: true });
  }

  // ------------------------------------------------------------ pedaleiras, câmbio, freio, partida e pezinho
  const [px, py, pz] = M.pe;
  if (!longe) {
    f.dosDois(() => {
      f.tinta(FERRO);
      f.tubo([[0.08, py - 0.03, pz - 0.01], [px - 0.05, py - 0.014, pz]], 0.0095, s(7, 5, 3));
      f.tinta(BORRACHA);
      f.em([px + 0.005, py - 0.014, pz], [0, 0, 0], () => f.caixa(0.1, 0.026, 0.04, 0.009, 1));
      if (carga) return;
      // pedaleira do carona
      f.tinta(trovao ? ALUM : FERRO);
      const [ya, za] = trovao ? [0.45, -0.42] : [0.36, -0.36];
      f.tubo([[0.09, ya - 0.03, za + 0.03], [0.14, ya, za]], 0.0095, 5);
      f.tinta(BORRACHA);
      f.tubo([[0.14, ya, za], [0.225, ya + 0.004, za - 0.005]], 0.0135, s(8, 5, 3), { tampas: true });
    });
    f.tinta(CROMO);
    cano(f, [[0.11, 0.3, 0.02], [0.125, py - 0.035, pz + 0.08], [0.13, py - 0.03, pz + 0.16]], 0.006, 5, s(6, 3, 2));
    if (pop) cano(f, [[0.11, 0.3, 0.02], [0.125, 0.28, -0.04], [0.13, 0.29, -0.09]], 0.006, 5, s(6, 3, 2));
    f.tinta(BORRACHA);
    f.tubo([[0.12, py - 0.028, pz + 0.16], [0.175, py - 0.028, pz + 0.16]], 0.0105, 6, { tampas: true });
    f.tinta(CROMO);
    cano(f, [[-0.1, 0.27, -0.03], [-0.145, py - 0.05, pz + 0.05], [-0.16, py - 0.02, pz + 0.14]], 0.0065, 5, s(6, 3, 2));
    f.em([-0.165, py - 0.014, pz + 0.147], [0.2, 0, 0], () => f.caixa(0.05, 0.008, 0.035, 0.003));
    if (!trovao) {
      cano(f, [[-0.1, 0.36, -0.1], [-0.13, 0.365, -0.1], [-0.142, 0.44, -0.155], [-0.142, 0.49, -0.19]], 0.0075, 6, s(8, 4, 2));
      f.tinta(BORRACHA);
      f.tubo([[-0.136, 0.493, -0.192], [-0.2, 0.497, -0.194]], 0.011, 6, { tampas: true });
    }
    f.peca = P.descanso;
    f.tinta(FERRO);
    f.tubo([PEZINHO, [0.17, 0.12, -0.09], [0.222, 0.022, -0.115]], 0.0095, s(7, 4, 3), { tampas: true });
    f.em([0.226, 0.02, -0.116], [0, 0, 0], () => f.caixa(0.05, 0.008, 0.04, 0.003));
    f.peca = 0;
  }

  // ------------------------------------------------------------ carroceria: tanque, banco, tampas e rabeta
  const nt = s(20, 11, 5);
  const mt = s(22, 12, 8);
  let decalque: (() => void) | null = null;
  const banco = (z0: number, z1: number, topo: V2[], meia: V2[], fundo = 0.73) => {
    f.tinta(NAPA);
    const v = (l: V2[], t: number) => {
      let i = 0;
      while (i < l.length - 2 && t > l[i + 1][0]) i++;
      return lerp(l[i][1], l[i + 1][1], macio(l[i][0], l[i + 1][0], t));
    };
    const fn = estofado(f, { z0, z1, topo: (t) => v(topo, t), fundo: () => fundo, meia: (t) => v(meia, t), n: s(20, 11, 5), m: s(18, 10, 6) });
    if (perto) {
      f.tinta({ cor: '#3b3c3f', rug: 0.7 });
      f.tubo(passos(16, 0.06, 0.94).map((t) => fn(t, 0.2)), 0.002, 3);
      f.tubo(passos(16, 0.06, 0.94).map((t) => fn(t, -0.2)), 0.002, 3);
      for (const t of pop ? [0.35, 0.5, 0.65, 0.8] : [0.52, 0.64, 0.76]) f.tubo(passos(10, -0.2, 0.2).map((q) => fn(t, q)), 0.002, 3);
    }
  };
  const luzDeTras = (p: V3, w: number, h: number, gira: number) => {
    f.tinta(VERMELHO);
    f.em(p, [gira, 0, 0], () => f.caixa(w, h, 0.05, 0.016, s(2, 1, 1)));
  };
  /** Setas e placa penduradas no para-lama de trás. */
  const placa = (y: number, z: number, gira: number, fig: NomeFigura = 'placaMoto') => {
    if (longe) return;
    const n: V3 = [0, Math.sin(gira), -Math.cos(gira)];
    f.tinta({ cor: '#ffffff', rug: 0.5 });
    f.adesivo([0, y, z - 0.004], 0.17, 0.136, n, [0, 1, 0], fig);
    f.tinta(FERRO);
    f.em([0, y, z], [gira, 0, 0], () => f.caixa(0.175, 0.141, 0.005, 0));
    f.dosDois(() => {
      f.tinta(FERRO);
      f.tubo([[0.04, y + 0.1, z + 0.05], [0.125, y + 0.1, z + 0.045]], 0.0075, 5);
      f.tinta(AMBAR);
      f.bola([0.142, y + 0.1, z + 0.043], [0.026, 0.024, 0.03], s(12, 8, 5), s(7, 5, 3));
    });
  };

  if (pop) {
    // corpo fino de plástico, da coluna até a lanterna
    f.tinta(TINTA);
    const corpo: Corte[] = [
      { a: [0.875, 0.3], b: [0.7, 0.385], m: 0.04 },
      { a: [0.785, 0.215], b: [0.585, 0.3], m: 0.074 },
      { a: [0.68, 0.1], b: [0.49, 0.17], m: 0.088 },
      { a: [0.655, 0.01], b: [0.475, 0.0], m: 0.09 },
      { a: [0.7, -0.09], b: [0.5, -0.15], m: 0.1 },
      { a: [0.735, -0.24], b: [0.555, -0.3], m: 0.116 },
      { a: [0.745, -0.5], b: [0.63, -0.52], m: 0.112 },
      { a: [0.755, -0.74], b: [0.7, -0.74], m: 0.08 },
      { a: [0.755, -0.82], b: [0.725, -0.815], m: 0.045 },
    ];
    const fn = casco(f, corpo, { n: s(30, 16, 8), m: s(20, 12, 6), eL: 0.62, eA: 0.8 });
    if (!longe) {
      // miolo preto e grade de ar
      f.tinta(PLASTICO);
      f.dosDois(() => f.superficie(passos(s(14, 8, 3), 0.13, 0.46), passos(2, 0.27, 0.4), fn, { vira: true, afasta: 0.0035 }));
    }
    banco(-0.055, -0.76, [[0, 0.725], [0.12, 0.768], [0.45, 0.775], [0.62, 0.795], [0.95, 0.8], [1, 0.785]], [[0, 0.07], [0.3, 0.118], [0.7, 0.128], [1, 0.1]], 0.712);
    f.tinta(FERRO);
    f.tubo(linha([[0.11, 0.735, -0.56], [0.128, 0.77, -0.68], [0.1, 0.785, -0.85], [0, 0.788, -0.875], [-0.1, 0.785, -0.85], [-0.128, 0.77, -0.68], [-0.11, 0.735, -0.56]], s(20, 11, 6)), 0.0085, s(7, 5, 3));
    luzDeTras([0, 0.7, -0.822], 0.13, 0.065, 0.1);
    paralamaArco(f, { y: RT, z: zT, raio: RT + 0.045, de: 60, ate: 160, larg: (t) => lerp(0.066, 0.058, t), saia: () => 0.03, tinta: PLASTICO, n: s(12, 7, 4), m: s(6, 4, 2) });
    placa(0.545, -0.905, 0.2);
    if (!longe) {
      f.tinta(PLASTICO);
      f.varre([[0, 0.7, -0.79], [0, 0.6, -0.872], [0, 0.48, -0.92]], [0, 0.4, 1], [[-0.05, -0.004], [0.05, -0.004], [0.05, 0.004], [-0.05, 0.004]].reverse() as V2[], { anel: true, tampas: true });
    }
    decalque = () => {
      g.tinta({ cor: '#ffffff', rug: 0.4 }, 1);
      colante(g, fn, 0.55, 0.79, 0.18, 0.34, 'nomePopinha', 8, 3);
      colante(g, fn, 0.06, 0.24, 0.12, 0.3, 'risco', 6, 4, 0.0045);
    };
  } else {
    const tanque: Corte[] = trovao
      ? [{ a: [0.87, 0.335], b: [0.78, 0.35], m: 0.075 }, { a: [0.955, 0.25], b: [0.735, 0.31], m: 0.135, c: 0.55 }, { a: [0.985, 0.13], b: [0.735, 0.14], m: 0.152, c: 0.6 }, { a: [0.955, 0.0], b: [0.75, 0.0], m: 0.128, c: 0.68 }, { a: [0.875, -0.11], b: [0.755, -0.1], m: 0.088, c: 0.6 }, { a: [0.825, -0.165], b: [0.765, -0.16], m: 0.07 }]
      : t150
        ? [{ a: [0.87, 0.315], b: [0.79, 0.335], m: 0.062 }, { a: [0.945, 0.235], b: [0.75, 0.285], m: 0.118, c: 0.55 }, { a: [0.962, 0.11], b: [0.745, 0.12], m: 0.137, c: 0.62 }, { a: [0.925, -0.01], b: [0.757, 0.0], m: 0.118, c: 0.66 }, { a: [0.86, -0.1], b: [0.765, -0.09], m: 0.092, c: 0.6 }, { a: [0.815, -0.145], b: [0.77, -0.14], m: 0.075 }]
        : [{ a: [0.865, 0.312], b: [0.795, 0.33], m: 0.058 }, { a: [0.938, 0.235], b: [0.755, 0.28], m: 0.113 }, { a: [0.955, 0.11], b: [0.745, 0.12], m: 0.136, c: 0.52 }, { a: [0.93, 0.0], b: [0.757, 0.0], m: 0.127, c: 0.55 }, { a: [0.868, -0.09], b: [0.768, -0.085], m: 0.1 }, { a: [0.82, -0.135], b: [0.772, -0.13], m: 0.082 }];
    f.tinta(TINTA);
    const fn = casco(f, tanque, { n: nt, m: mt, eL: t150 || trovao ? 0.6 : 0.68, eA: t150 || trovao ? 0.78 : 0.7 });
    // tampa do tanque
    if (!longe) {
      const y = trovao ? 0.984 : t150 ? 0.96 : 0.953;
      f.tinta(trovao ? ALUM : CROMO);
      f.em([0, y, 0.13], [-0.04, 0, Math.PI / 2], () => f.torno([[0.036, -0.008], [0.035, 0.006], [0.028, 0.011], [0, 0.012]], s(20, 11, 6)));
      if (perto) {
        f.tinta(ESCURO);
        f.em([0, y + 0.0125, 0.13], [-Math.PI / 2, 0, 0], () => f.disco(0.007, 8));
      }
    }
    // tampas laterais
    f.tinta(trovao ? PLASTICO : TINTA);
    const la: [number, number, number][] = trovao
      ? [[-0.09, 0.75, 0.02], [-0.13, 0.6, 0.03], [-0.24, 0.55, 0.03], [-0.4, 0.735, 0.03], [-0.38, 0.77, 0.02]]
      : t150
        ? [[-0.09, 0.745, 0.02], [-0.12, 0.57, 0.03], [-0.25, 0.53, 0.04], [-0.42, 0.7, 0.03], [-0.44, 0.76, 0.02]]
        : [[-0.085, 0.735, 0.03], [-0.1, 0.56, 0.05], [-0.27, 0.54, 0.05], [-0.4, 0.68, 0.05], [-0.4, 0.735, 0.03]];
    lateral(f, 0.103, contorno(la, s(5, 2, 1)), 0.028, longe ? 0 : 0.01, -0.07);
    if (carga) banco(-0.09, -0.42, [[0, 0.785], [0.2, 0.796], [0.7, 0.796], [1, 0.78]], [[0, 0.085], [0.4, 0.13], [1, 0.12]]);
    else if (trovao) banco(-0.12, -0.74, [[0, 0.81], [0.15, 0.8], [0.42, 0.8], [0.58, 0.875], [0.92, 0.9], [1, 0.885]], [[0, 0.07], [0.3, 0.125], [0.55, 0.115], [1, 0.07]], 0.765);
    else banco(-0.095, -0.76, [[0, 0.79], [0.15, 0.79], [0.42, 0.785], [0.58, 0.82], [0.93, 0.825], [1, 0.81]], [[0, 0.08], [0.32, 0.13], [0.7, 0.128], [1, 0.105]]);

    if (!carga) {
      // rabeta e lanterna
      f.tinta(TINTA);
      const rabo: Corte[] = trovao
        ? [{ a: [0.79, -0.3], b: [0.72, -0.33], m: 0.1 }, { a: [0.835, -0.5], b: [0.745, -0.5], m: 0.118 }, { a: [0.885, -0.7], b: [0.81, -0.68], m: 0.09 }, { a: [0.9, -0.83], b: [0.86, -0.82], m: 0.05 }]
        : t150
          ? [{ a: [0.765, -0.38], b: [0.7, -0.4], m: 0.1 }, { a: [0.785, -0.55], b: [0.705, -0.55], m: 0.122 }, { a: [0.805, -0.74], b: [0.735, -0.73], m: 0.105 }, { a: [0.815, -0.865], b: [0.775, -0.86], m: 0.07 }]
          : [{ a: [0.755, -0.36], b: [0.69, -0.38], m: 0.098 }, { a: [0.765, -0.55], b: [0.685, -0.55], m: 0.122 }, { a: [0.778, -0.75], b: [0.7, -0.74], m: 0.112 }, { a: [0.785, -0.865], b: [0.725, -0.86], m: 0.085 }];
      const rf = casco(f, rabo, { n: s(12, 7, 3), m: s(18, 10, 6), eL: 0.55, eA: 0.7 });
      if (trovao) luzDeTras([0, 0.868, -0.822], 0.1, 0.034, 0.25);
      else if (t150) luzDeTras([0, 0.795, -0.862], 0.142, 0.055, 0.2);
      else {
        luzDeTras([0, 0.755, -0.875], 0.155, 0.07, 0.05);
        f.tinta(CROMO);
        if (!longe) f.em([0, 0.755, -0.858], [0.05, 0, 0], () => f.caixa(0.166, 0.082, 0.02, 0.008));
      }
      // alça do carona
      f.tinta(t150 ? { cor: '#8d9194', metal: 0.8, rug: 0.4 } : trovao ? PLASTICO : CROMO);
      const al: V3[] = trovao ? [[0.112, 0.835, -0.52], [0.128, 0.885, -0.62], [0.105, 0.915, -0.76]] : [[0.118, 0.745, -0.5], [0.142, 0.8, -0.6], [0.128, 0.832, -0.78], [0.055, 0.842, -0.88]];
      if (trovao || t150) f.dosDois(() => cano(f, trovao ? al : [...al.slice(0, 3), [0.09, 0.82, -0.86]], 0.011, s(8, 5, 3), s(10, 6, 3), true));
      else f.tubo(linha([...al, ...[...al].reverse().map(([x, y, z]): V3 => [-x, y, z])], s(22, 12, 7)), 0.0095, s(8, 5, 3));
      decalque = () => {
        g.tinta({ cor: '#ffffff', rug: 0.4 }, 1);
        if (trovao) {
          colante(g, rf, 0.3, 0.86, 0.14, 0.34, 'risco', 6, 3);
          return;
        }
        colante(g, rf, 0.28, 0.82, 0.2, 0.35, t150 ? 'nomeTitania150' : 'nomeTitania125', 6, 3);
      };
    }
    // para-lama de trás, placa e setas
    paralamaArco(f, { y: RT, z: zT, raio: RT + (trovao ? 0.03 : 0.05), de: trovao ? 78 : 62, ate: trovao ? 128 : 166, larg: (t) => lerp(0.075, 0.064, t), saia: () => 0.035, tinta: carga ? TINTA : trovao || t150 ? PLASTICO : CROMO, n: s(14, 8, 4), m: s(6, 4, 2) });
    if (trovao || t150) {
      const y1 = trovao ? 0.6 : 0.56;
      const z1 = trovao ? -0.93 : -0.975;
      f.tinta(PLASTICO);
      if (!longe) f.varre([[0, trovao ? 0.83 : 0.745, trovao ? -0.76 : -0.82], [0, y1 + 0.1, z1 + 0.05], [0, y1 - 0.06, z1 + 0.008]], [0, 0.4, 1], [[-0.055, -0.005], [0.055, -0.005], [0.055, 0.005], [-0.055, 0.005]].reverse() as V2[], { anel: true, tampas: true });
      placa(y1, z1, 0.2);
    } else if (!carga) placa(0.585, -0.955, 0.12);
    const outro = decalque;
    decalque = () => {
      outro?.();
      g.tinta({ cor: '#ffffff', rug: 0.4 }, 1);
      if (trovao) colante(g, fn, 0.14, 0.8, 0.1, 0.37, 'trovao300', 12, 5);
      else if (t150) colante(g, fn, 0.12, 0.88, 0.1, 0.37, 'raio150', 12, 5);
      else if (!carga) colante(g, fn, 0.12, 0.88, 0.09, 0.37, 'asa125', 12, 5);
      else {
        g.tinta({ cor: tipo === 'gas' ? '#123f8f' : '#ffffff', rug: 0.4 }, 1);
        colante(g, fn, 0.22, 0.74, 0.1, 0.3, tipo === 'gas' ? 'gas' : 'agua', 10, 4);
      }
      if (trovao) {
        g.tinta({ cor: '#e0ad35', rug: 0.4 }, 1);
        for (const q of [1, -1]) g.adesivo([q * 0.1735, 0.735, 0.24], 0.17, 0.042, [q, -0.1, 0.2], [0, 1, 0], 'nomeTrovao');
      } else if (!carga) {
        g.tinta({ cor: t150 ? '#a3131a' : '#ffffff', rug: 0.4 }, 1);
        for (const q of [1, -1]) g.adesivo([q * 0.1195, 0.645, -0.24], 0.085, 0.056, [q, -0.07, 0], [0, 1, 0], t150 ? 'cilindrada150' : 'cilindrada125');
      }
    };
    if (trovao) {
      // aletas do tanque, radiador de óleo e bico embaixo do motor
      f.tinta(TINTA);
      const a: [number, number, number][] = [[0.34, 0.9, 0.03], [0.41, 0.78, 0.03], [0.33, 0.61, 0.03], [0.24, 0.63, 0.04], [0.1, 0.76, 0.04], [0.12, 0.86, 0.04]];
      f.dosDois(() => f.em([0.155, 0.76, 0.26], [0, Math.PI / 2 - 0.16, 0], () => f.em([0, 0, 0], [-0.1, 0, 0], () => f.chapa(contorno(a.map(([z, y, r]) => [-(z - 0.26), y - 0.76, r]), s(5, 2, 1)), 0.022, longe ? 0 : 0.008))));
      casco(f, [{ a: [0.4, 0.42], b: [0.3, 0.42], m: 0.05 }, { a: [0.36, 0.33], b: [0.19, 0.31], m: 0.12 }, { a: [0.29, 0.12], b: [0.165, 0.12], m: 0.14 }, { a: [0.24, -0.1], b: [0.17, -0.1], m: 0.12 }], { n: s(12, 7, 3), m: s(16, 10, 6), eL: 0.5, eA: 0.6 });
      if (!longe) {
        f.tinta({ cor: '#ffffff', metal: 0.3, rug: 0.6 });
        f.em([0, 0.68, 0.405], [-0.12, 0, 0], () => {
          f.caixa(0.2, 0.09, 0.025, 0.004, 1, 'grade');
        });
      }
    }
  }

  // ------------------------------------------------------------ carga das motos de entrega
  if (carga) entrega(f, g, tipo === 'gas', nivel, s, placa);

  // ------------------------------------------------------------ garfo, para-lama da frente e guidão (viram juntos)
  f.peca = g.peca = P.guidao;
  const gx = trovao ? 0.1 : pop ? 0.074 : 0.088;
  const no = (y: number, x = gx): V3 => [x, y, c(y, M.avanco * 1.117)];
  f.dosDois(() => {
    f.tinta(CROMO);
    const meio = trovao ? 0.6 : pop ? 0.5 : 0.56;
    f.tubo([no(pop ? 0.82 : 0.94), no(meio)], trovao ? 0.0205 : 0.0155, s(12, 7, 4), { tampas: true });
    f.tinta(trovao ? OURO : ALUM);
    pino(f, no(meio + 0.02), [gx, RF - 0.02, zF], [[0, 0], [0, 0.023], [0.05, 0.0245], [0.8, 0.0225], [0.9, 0.028], [1, 0.024], [1, 0]].map(([a, b]) => [a, b * (trovao ? 1.2 : pop ? 0.9 : 1)]) as V2[], s(14, 8, 4));
    if (!longe && !trovao) {
      f.tinta(BORRACHA);
      if (pop || !t150) pino(f, no(meio + 0.12), no(meio + 0.01), [[0, 0.018], [0.15, 0.027], [0.3, 0.022], [0.45, 0.028], [0.6, 0.023], [0.75, 0.029], [1, 0.026]], s(10, 6, 4));
    }
  });
  if (!longe) {
    f.tinta(ACO);
    f.tubo([[-gx - 0.02, RF, zF], [gx + 0.02, RF, zF]], 0.009, 6, { tampas: true });
    if (t150 || trovao) {
      f.tinta(trovao ? OURO : FERRO);
      for (const q of trovao ? [1, -1] : [-1]) f.em([q * (trovao ? 0.066 : 0.062), RF + 0.075, zF - 0.105], [0.45, 0, 0], () => f.caixa(0.04, 0.095, 0.05, 0.01, 1));
    }
  }
  // mesas do garfo
  f.tinta(trovao ? ALUM : FERRO);
  const mesaAlta = pop ? 0.8 : 0.935;
  f.em([0, mesaAlta, c(mesaAlta, 0.022)], [-0.46, 0, 0], () => f.caixa(gx * 2 + 0.06, 0.026, 0.09, 0.01, 1));
  f.em([0, 0.765, c(0.765, 0.022)], [-0.46, 0, 0], () => f.caixa(gx * 2 + 0.06, 0.036, 0.09, 0.012, 1));
  paralamaArco(f, { y: RF, z: zF, raio: RF + 0.036, de: trovao ? 18 : 24, ate: trovao ? 150 : t150 ? 162 : 172, larg: (t) => (trovao ? 0.064 : 0.048) + 0.012 * macio(0, 0.4, t), saia: (t) => (trovao ? 0.05 : 0.032) + 0.012 * macio(0.2, 0.6, t), tinta: tipo === 'titania125' ? CROMO : TINTA, n: s(20, 11, 6), m: s(8, 4, 2) });
  if (!longe) {
    f.tinta(tipo === 'titania125' ? CROMO : FERRO);
    f.dosDois(() => f.tubo([[0.05, RF + 0.2, zF - 0.24], [gx - 0.01, RF + 0.16, zF - 0.09]], 0.008, 4));
  }

  // guidão
  const [mx, my, mz] = M.mao;
  const gy = my - 0.017;
  const base: V3 = pop ? [0, 0.93, c(0.93) + 0.01] : [0, 0.965, c(0.965) + 0.012];
  const barra: V3[] = [base, [0.055, base[1] + 0.004, base[2] + 0.002], [0.115, gy - 0.02, base[2] + 0.022], [0.17, gy + 0.004, base[2] + 0.004], [mx - 0.07, gy + 0.004, lerp(base[2], mz, 0.55)], [mx, gy, mz], [mx + 0.062, gy - 0.004, mz - 0.026]];
  f.dosDois(() => {
    f.tinta(trovao || pop ? FERRO : CROMO);
    f.tubo(linha(barra, s(20, 11, 6)), 0.011, s(9, 6, 3));
    f.tinta(BORRACHA);
    pino(f, [mx - 0.066, gy + 0.003, mz + 0.026], [mx + 0.066, gy - 0.004, mz - 0.027], [[0, 0], [0, 0.024], [0.06, 0.024], [0.08, 0.0168], [0.93, 0.0175], [0.95, 0.021], [1, 0.019], [1, 0]], s(11, 7, 4));
    if (longe) return;
    // manete, comando, retrovisor e seta
    f.tinta(PLASTICO);
    f.em([mx - 0.088, gy + 0.002, mz + 0.036], [0, 0.36, 0], () => f.caixa(0.042, 0.034, 0.036, 0.008));
    f.tinta(ALUM);
    cano(f, [[mx - 0.1, gy + 0.002, mz + 0.055], [mx - 0.07, gy - 0.002, mz + 0.085], [mx + 0.0, gy - 0.008, mz + 0.062], [mx + 0.058, gy - 0.014, mz + 0.03]], 0.0056, s(6, 4, 3), s(8, 4, 2));
    f.tinta(trovao || pop || t150 ? FERRO : CROMO);
    const rx = mx + (trovao ? 0.0 : -0.04);
    cano(f, [[mx - 0.1, gy + 0.01, mz + 0.04], [mx - 0.092, gy + 0.075, mz + 0.055], [rx, gy + 0.125, mz + 0.05]], 0.0048, s(6, 4, 3), s(8, 4, 2));
    f.em([rx + 0.014, gy + 0.15, mz + 0.046], [0.05, Math.PI + 0.12, 0], () => {
      const oval: V3 = tipo === 'titania125' || carga ? [1, 1, 1] : [1.28, 0.86, 1];
      f.em([0, 0, 0], [0, 0, 0], () => {
        f.tinta({ cor: '#cfd9de', metal: 1, rug: 0.03 });
        f.em([0, 0, 0.0015], [0, 0, 0], () => f.disco(0.048, s(16, 10, 6)));
        f.tinta(PRETO);
        f.disco(0.053, s(16, 10, 6));
        f.em([0, 0, -0.0005], [0, Math.PI, 0], () => f.disco(0.053, s(16, 10, 6), undefined, 0.022));
      }, oval);
    });
    f.tinta(trovao || pop || t150 ? FERRO : CROMO);
    const sy = pop ? 0.845 : 0.835;
    const sz = c(sy, pop ? 0.075 : 0.085);
    f.tubo([[gx, sy, sz - 0.01], [0.135, sy, sz]], 0.007, 5);
    f.tinta(AMBAR);
    f.bola([0.152, sy, sz], [0.028, 0.025, 0.031], s(12, 8, 5), s(7, 5, 3));
  });

  // farol
  const [, fy, fz] = M.farol.p;
  const lente = (w: number, h: number, inclina: number, quadrada = false) => {
    f.tinta({ cor: '#ffffff', metal: 0.5, rug: 0.16 });
    f.em([0, fy, fz - 0.006], [inclina, 0, 0], () => {
      if (quadrada) f.chapa(contorno([[-w, -h, h * 0.4], [w, -h, h * 0.4], [w, h, h * 0.4], [-w, h, h * 0.4]], s(4, 2, 1)), 0.012, 0, 'farol');
      else f.disco(1, s(24, 13, 8), 'farol');
    }, quadrada ? 1 : [w, h, 1]);
    if (perto) {
      g.tinta({ cor: '#dfe8ea', rug: 0.03 }, 0.08);
      g.em([0, fy, fz - 0.003], [inclina, 0, 0], () => g.disco(1, 20, undefined, 0.02), [w * 1.02, h * 1.02, 1]);
    }
  };
  if (tipo === 'titania125' || carga) {
    // redondo, com aro cromado
    f.tinta(FERRO);
    f.em([0, fy, fz - 0.012], [0.05, -Math.PI / 2, 0], () => f.torno(perto ? [[0, -0.135], [0.045, -0.128], [0.07, -0.095], [0.085, -0.045], [0.09, 0]] : [[0, -0.13], [0.07, -0.09], [0.09, 0]], s(24, 13, 7)));
    f.tinta(CROMO);
    f.em([0, fy, fz - 0.012], [0.05, -Math.PI / 2, 0], () => f.torno([[0.0915, -0.014], [0.094, 0.002], [0.09, 0.011], [0.081, 0.004]], s(24, 13, 7)));
    f.tinta(FERRO);
    if (!longe) f.dosDois(() => f.tubo([[0.088, fy, fz - 0.05], [gx + 0.008, fy, c(fy, M.avanco)]], 0.0075, 5));
    lente(0.082, 0.082, 0.05);
  } else {
    // carenagem do farol
    const w = pop ? 0.092 : trovao ? 0.128 : 0.12;
    const capa: Corte[] = pop
      ? [{ a: [0.966, 0.392], b: [0.832, 0.402], m: 0.08 }, { a: [0.99, 0.35], b: [0.815, 0.375], m: w }, { a: [1.0, 0.29], b: [0.85, 0.32], m: 0.075 }]
      : trovao
        ? [{ a: [0.975, 0.488], b: [0.79, 0.506], m: 0.105 }, { a: [1.02, 0.43], b: [0.775, 0.465], m: w }, { a: [1.045, 0.36], b: [0.83, 0.4], m: 0.108 }]
        : [{ a: [0.968, 0.456], b: [0.8, 0.468], m: 0.1 }, { a: [1.0, 0.41], b: [0.785, 0.435], m: w }, { a: [1.022, 0.34], b: [0.83, 0.375], m: 0.095 }];
    f.tinta(TINTA);
    casco(f, capa, { n: s(8, 5, 2), m: s(24, 14, 8), eL: 0.6, eA: 0.7 });
    lente(M.farol.r[0], M.farol.r[1], trovao || t150 ? 0.08 : 0.05, pop);
    if (!longe && !pop) {
      // para-brisa pequeno
      f.tinta({ cor: '#101114', rug: 0.08 });
      const [y0, z0, h] = trovao ? [1.02, 0.43, 0.095] : [1.0, 0.405, 0.055];
      f.superficie(passos(s(8, 5, 2), -1, 1), passos(3), (u, v) => [u * (w * 0.82 - v * 0.03), y0 + v * h * (1 - 0.35 * u * u), z0 - v * h * 0.75 - 0.05 * u * u], {});
      f.superficie(passos(s(8, 5, 2), -1, 1), passos(3), (u, v) => [u * (w * 0.82 - v * 0.03), y0 + v * h * (1 - 0.35 * u * u), z0 - v * h * 0.75 - 0.05 * u * u], { vira: true });
    }
  }
  if (!longe) {
    // relógios
    if (tipo === 'titania125' || carga) {
      f.dosDois(() => f.em([0.056, 1.0, c(1.0, 0.075)], [-0.62, 0, 0], () => {
        f.tinta(PLASTICO);
        f.em([0, 0, 0], [0, 0, Math.PI / 2], () => f.torno([[0.03, -0.045], [0.042, -0.03], [0.045, 0.0], [0.041, 0.006]], s(18, 10, 6)));
        f.tinta({ cor: '#ffffff', rug: 0.3 });
        f.em([0, 0.003, 0], [-Math.PI / 2, 0, 0], () => f.disco(0.042, s(18, 10, 6), 'velocimetro'));
      }));
    } else {
      const [y, z] = pop ? [1.004, 0.3] : [1.025, c(1.02, 0.07)];
      f.tinta(PLASTICO);
      f.em([0, y, z], [-0.62, 0, 0], () => f.caixa(0.15, 0.024, 0.1, 0.009, 1));
      f.tinta({ cor: '#ffffff', rug: 0.3 });
      f.em([0, y, z], [-0.62, 0, 0], () => f.adesivo([0, 0.0135, 0], 0.136, 0.085, [0, 1, 0], [0, 0, 1], pop ? 'painelMoto' : 'painelDigital'));
    }
    if (perto) {
      // cabos
      f.tinta(FERRO);
      cano(f, [[mx - 0.09, gy - 0.01, mz + 0.04], [0.13, 0.93, c(0.9, 0.1)], [0.07, 0.8, c(0.8, 0.09)], [0.03, 0.72, c(0.72, 0.03)]], 0.0038, 4, 10);
      cano(f, [[-mx + 0.09, gy - 0.01, mz + 0.04], [-0.14, 0.92, c(0.9, 0.12)], [-0.1, 0.7, c(0.7, 0.1)], [-gx - 0.012, 0.42, zF - 0.06], [-gx, RF + 0.06, zF - 0.02]], 0.0038, 4, 14);
    }
    if (carga) {
      // antena corta-pipa
      f.tinta(ACO);
      f.tubo([[mx - 0.12, gy + 0.004, mz + 0.05], [mx - 0.118, gy + 0.62, mz + 0.08]], 0.0032, 4, { tampas: true });
      f.tubo(linha([[mx - 0.118, gy + 0.62, mz + 0.08], [mx - 0.118, gy + 0.65, mz + 0.1], [mx - 0.118, gy + 0.625, mz + 0.115]], 5), 0.0032, 4, { tampas: true });
    }
  }
  f.peca = g.peca = 0;

  // ------------------------------------------------------------ claridade, letreiros e sombra
  f.sombreia((p, n, pc) => (pc === P.guidao && p[1] > 0.6 ? 1 : 1 - 0.38 * macio(0.45, 0.1, p[1]) * macio(0.8, -0.2, n[1])), 0);
  if (longe) return { chapa: f, vidro: null };
  // embaixo do banco e do tanque chega menos luz
  f.sombreia((p, _, pc) => (pc ? 1 : 1 - 0.5 * macio(0.15, 0.06, Math.abs(p[0])) * macio(-0.6, -0.2, p[2]) * macio(0.36, 0.2, p[2]) * macio(0.79, 0.68, p[1]) * macio(0.32, 0.5, p[1])), 0);
  if (perto) decalque?.();
  g.tinta({ cor: '#000000', rug: 1 }, 0.62);
  g.peca = CHAO;
  g.adesivo([0, 0.018, 0.0], carga ? 1.0 : 0.8, 2.3, [0, 1, 0], [0, 0, 1], 'sombra');
  return { chapa: f, vidro: g };
}

/** Suporte de ferro e a carga: dois botijões de 13 kg ou três garrafões de 20 litros. */
function entrega(f: Forja, g: Forja, gas: boolean, nivel: Nivel, s: (a: number, b: number, c: number) => number, placa: (y: number, z: number, gira: number, fig?: NomeFigura) => void): void {
  const longe = nivel === 3;
  const perto = nivel < 2;
  const cor: Tinta = gas ? { cor: '#1c1d20', rug: 0.45 } : { cor: '#dfe3e6', rug: 0.4 };
  const lados = s(8, 5, 3);
  const piso = 0.79;
  f.tinta(cor);
  const quadro = (y: number, x: number, z0: number, z1: number, r = 0.0125) => {
    const c = contorno([[x, z0, 0.05], [x, z1, 0.05], [-x, z1, 0.05], [-x, z0, 0.05]], s(4, 2, 1));
    f.tubo(c.map(([a, b]): V3 => [a, y, b]), r, lados, { fecha: true });
  };
  if (gas) {
    const [x, z0, z1] = [0.39, -0.42, -0.83];
    quadro(piso, x, z0, z1);
    quadro(piso + 0.2, x, z0, z1, 0.0105);
    if (!longe) {
      for (const z of [-0.5, -0.58, -0.66, -0.74]) f.tubo([[-x, piso - 0.004, z], [x, piso - 0.004, z]], 0.009, lados);
      for (const [a, b] of [[x, z0 - 0.06], [x, z1 + 0.06], [-x, z0 - 0.06], [-x, z1 + 0.06], [0, z0], [0, z1]]) f.tubo([[a, piso, b], [a, piso + 0.2, b]], 0.0095, lados);
      f.dosDois(() => {
        f.tubo([[0.1, 0.72, -0.44], [0.12, piso, -0.45]], 0.012, lados);
        cano(f, [[0.33, piso, -0.62], [0.2, 0.62, -0.58], [0.105, 0.4, -0.4]], 0.011, lados, s(8, 5, 3));
      });
    }
    f.dosDois(() => f.em([0.193, piso + 0.008, -0.625], [0, 0, 0], () => botijao(f, nivel, s)));
    if (perto) {
      // letreiro na barriga, virado para fora
      g.tinta({ cor: '#ffffff', rug: 0.4 }, 1);
      for (const q of [0, Math.PI]) g.em([q ? -0.193 : 0.193, piso + 0.008, -0.625], [0, q, 0], () => g.superficie(passos(8, -0.62, 0.62), passos(1), (u, v) => [Math.cos(u) * 0.1845, 0.09 + v * 0.105, -Math.sin(u) * 0.1845], { figura: 'gas' }));
    }
  } else {
    // em cima, um garrafão em pé; dos lados, um em cada suporte
    const [x, z0, z1] = [0.15, -0.44, -0.78];
    quadro(piso, x, z0, z1);
    quadro(piso + 0.17, x + 0.005, z0, z1, 0.0105);
    if (!longe) for (const [a, b] of [[x, z0 - 0.05], [x, z1 + 0.05], [-x, z0 - 0.05], [-x, z1 + 0.05]]) f.tubo([[a, piso, b], [a, piso + 0.17, b]], 0.0095, lados);
    if (!longe) for (const z of [-0.52, -0.61, -0.7]) f.tubo([[-x, piso - 0.004, z], [x, piso - 0.004, z]], 0.009, lados);
    f.dosDois(() => {
      const c = contorno([[0.17, -0.45, 0.04], [0.17, -0.77, 0.04], [0.455, -0.77, 0.06], [0.455, -0.45, 0.06]], s(4, 2, 1));
      for (const y of longe ? [0.4] : [0.4, 0.6]) f.tubo(c.map(([a, b]): V3 => [a, y, b]), 0.0105, lados, { fecha: true });
      if (longe) return;
      for (const z of [-0.53, -0.61, -0.69]) f.tubo([[0.17, 0.398, z], [0.455, 0.398, z]], 0.008, lados);
      for (const [a, b] of [[0.455, -0.5], [0.455, -0.72], [0.17, -0.47], [0.17, -0.75]]) f.tubo([[a, 0.4, b], [a, a < 0.2 ? piso : 0.6, b]], 0.0095, lados);
      f.tubo([[0.17, piso, -0.47], [0.1, piso, -0.47]], 0.0095, lados);
      f.tubo([[0.17, piso, -0.75], [0.1, piso, -0.75]], 0.0095, lados);
    });
    f.dosDois(() => f.em([0.312, 0.41, -0.61], [0, 0, 0], () => garrafao(f, nivel, s)));
    f.em([0, piso + 0.008, -0.61], [0, 0, 0], () => garrafao(f, nivel, s));
  }
  // lanterna, placa vermelha de aluguel e setas
  f.tinta(cor);
  if (!longe) f.dosDois(() => f.tubo([[0.09, piso, gas ? -0.83 : -0.78], [0.075, 0.62, -0.895]], 0.009, lados));
  f.tinta(VERMELHO);
  f.em([0, 0.62, -0.905], [0.05, 0, 0], () => f.caixa(0.155, 0.07, 0.05, 0.016, s(2, 1, 1)));
  placa(0.5, -0.945, 0.12, 'placaAluguel');
  if (!perto) return;
  // elástico que prende a carga
  f.tinta({ cor: '#d8b21c', rug: 0.7 });
  if (gas) f.tubo(linha([[-0.4, piso + 0.02, -0.63], [-0.386, piso + 0.3, -0.63], [-0.3, piso + 0.47, -0.63], [0, piso + 0.445, -0.63], [0.3, piso + 0.47, -0.63], [0.386, piso + 0.3, -0.63], [0.4, piso + 0.02, -0.63]], 26), 0.0055, 5);
}

/** Botijão de gás de 13 kg, em pé, com a base na origem. */
function botijao(f: Forja, nivel: Nivel, s: (a: number, b: number, c: number) => number): void {
  const seg = s(26, 14, 8);
  const AZUL: Tinta = { cor: '#1d56a8', rug: 0.36 };
  const emPe = (fn: () => void) => f.em([0, 0, 0], [0, 0, Math.PI / 2], fn);
  emPe(() => {
    f.tinta(AZUL);
    f.torno(nivel > 1 ? [[0.13, 0.02], [0.175, 0.09], [0.18, 0.2], [0.172, 0.3], [0.1, 0.365], [0, 0.375]] : [[0.1, 0.03], [0.14, 0.036], [0.168, 0.066], [0.18, 0.11], [0.18, 0.196], [0.183, 0.2], [0.18, 0.206], [0.18, 0.285], [0.17, 0.325], [0.14, 0.355], [0.08, 0.372], [0, 0.376]], seg);
    // pé e gola
    f.torno([[0.12, 0.0], [0.125, 0.04]], seg);
    if (nivel === 3) return;
    f.torno([[0.105, 0.35], [0.108, 0.45], [0.101, 0.455], [0.098, 0.35]], seg, { de: 0.5, ate: Math.PI * 2 - 0.5 });
    f.tinta({ cor: '#c9a94a', metal: 0.9, rug: 0.3 });
    f.torno([[0.02, 0.37], [0.02, 0.4], [0.012, 0.405], [0.012, 0.425], [0, 0.425]], s(12, 7, 5));
  });
}

/** Garrafão de água de 20 litros, em pé, com a base na origem. */
function garrafao(f: Forja, nivel: Nivel, s: (a: number, b: number, c: number) => number): void {
  const seg = s(24, 13, 8);
  f.em([0, 0, 0], [0, 0, Math.PI / 2], () => {
    f.tinta({ cor: '#79bfe6', rug: 0.08 });
    f.torno(
      nivel > 1
        ? [[0.12, 0], [0.135, 0.02], [0.135, 0.33], [0.09, 0.4], [0.03, 0.43], [0.028, 0.47]]
        : [[0.0, 0.012], [0.105, 0.0], [0.128, 0.008], [0.135, 0.03], [0.135, 0.09], [0.128, 0.1], [0.135, 0.11], [0.135, 0.17], [0.128, 0.18], [0.135, 0.19], [0.135, 0.245], [0.128, 0.255], [0.135, 0.265], [0.135, 0.32], [0.126, 0.35], [0.095, 0.385], [0.05, 0.408], [0.031, 0.425], [0.028, 0.465]],
      seg,
      {},
    );
    f.tinta({ cor: '#f2f4f5', rug: 0.4 });
    f.torno([[0.031, 0.44], [0.0325, 0.472], [0.028, 0.48], [0, 0.481]], s(14, 8, 5));
  });
  if (nivel > 1) return;
  f.tinta({ cor: '#ffffff', rug: 0.45 });
  f.superficie(passos(7, -0.6, 0.6), passos(1), (u, v) => [Math.cos(u) * 0.137, 0.115 + v * 0.13, -Math.sin(u) * 0.137], {});
}

/** A ficha de cada moto. */
function ficha(tipo: Tipo): Ficha {
  const M = MEDIDAS[tipo];
  const coluna: V3 = [0, 0.9, zc(M, 0.9)];
  const d: V3 = [0, 0.8952, -0.4458];
  return {
    faz: (n) => fazMoto(tipo, n),
    raio: M.R[0],
    farois: [{ p: M.farol.p, r: [M.farol.r[0] * 0.95, M.farol.r[1] * 0.95], peca: P.guidao }],
    lanternas: [{ p: M.lanterna.p, r: M.lanterna.r }],
    mexe(m, e) {
      giraEm(m[P.guidao], coluna, d, -e.vira);
      rodando(m[P.rodaF], [0, M.R[0], M.z[0]], e.roda, m[P.guidao]);
      rodando(m[P.rodaT], [0, M.R[1], M.z[1]], (e.roda * M.R[0]) / M.R[1]);
      giraEm(m[P.descanso], PEZINHO, [1, 0, 0], 1.35 * (1 - e.parado));
      giraEm(m[CHAO], [0, 0, 0], [0, 0, 1], -e.tomba);
    },
    apoio(m, a) {
      const mao = (x: number) => doAssento(m[P.guidao], [x, M.mao[1], M.mao[2]], a);
      const pe = (x: number): V3 => [x, M.pe[1] - a.y, M.pe[2] - a.z];
      return { pes: [pe(M.pe[0]), pe(-M.pe[0])], maos: [mao(M.mao[0]), mao(-M.mao[0])], tronco: M.tronco };
    },
  };
}

export const POPINHA = ficha('popinha');
export const TITANIA125 = ficha('titania125');
export const TITANIA150 = ficha('titania150');
export const TROVAO = ficha('trovao');
export const MOTO_GAS = ficha('gas');
export const MOTO_AGUA = ficha('agua');
