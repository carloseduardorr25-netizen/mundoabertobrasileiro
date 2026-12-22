import { type V2, type V3, contorno, linha, mistura, passos, soma } from './conta';
import { CAPRICHO, Forja, type Nivel, type Tinta } from './forja';
import { ESPELHO, P, riscoDaPorta, riscoDaTampa, riscoDoCapo } from './fusca';
import { type Lataria, type Pt, friso, meiaCana, picota } from './lataria';
import { mola, pino } from './pecas';
import { ACO, BORRACHA, CROMO, ESCURO, PRETO, rodaDeCarro } from './roda';

/**
 * O que só aparece com alguma porta ou tampa do Fusquete aberta: batentes, avesso das tampas, o
 * porta-malas (na frente) e o motor (atrás). Fica num desenho separado: com tudo fechado não pesa.
 */
const TINTA: Tinta = { cor: '#ffffff', rug: 0.24, lataria: 1 };
const AVESSO: Tinta = { cor: '#c9c9c9', rug: 0.42, lataria: 1 };
const CARPETE: Tinta = { cor: '#2c2a28', rug: 0.98 };
const LATA: Tinta = { cor: '#2b2e33', rug: 0.3, metal: 0.25 };
const ALUM: Tinta = { cor: '#a4a7a9', metal: 0.8, rug: 0.5 };
const NAPA: Tinta = { cor: '#4a3629', rug: 0.62 };

type Risco = { p: V3; n: V3 }[];

/** Fita de chapa entre dois caminhos com o mesmo número de pontos. */
function tira(h: Forja, a: V3[], b: V3[], vira = false): void {
  const n = a.length - 1;
  const em = (l: V3[], u: number): V3 => {
    const k = Math.max(0, Math.min(n - 1, Math.floor(u)));
    return mistura(l[k], l[k + 1], Math.max(0, Math.min(1, u - k)));
  };
  h.superficie(passos(n, 0, n), [0, 1], (u, v) => mistura(em(a, u), em(b, u), v), { vira });
}

/** Buraco de uma tampa (meio carro): beirada pintada, borracha, paredes e o fundo. `s` 1 = o meio do buraco fica do lado positivo do risco. */
function cuba(h: Forja, r: Risco, s: 1 | -1, fundo: (p: V3) => V3, meio: (p: V3) => V3, perto: boolean): void {
  const beira: V2[] = [[0, 0], [0, -0.016], [s * 0.026, -0.02]];
  h.tinta(TINTA);
  friso(h, r, s > 0 ? [...beira].reverse() : beira);
  if (perto) {
    h.tinta(BORRACHA);
    friso(h, r, meiaCana(0.013, 0.011, 2).map(([a, b]) => [a + s * 0.018, b - 0.02]));
  }
  // o lado do risco é caminho × fora; aqui basta o ponto que a beirada já alcançou
  const lado = r.map((q, i) => {
    const a = r[Math.max(0, i - 1)].p;
    const b = r[Math.min(r.length - 1, i + 1)].p;
    const t: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const l = Math.hypot(...t);
    const c: V3 = [(t[1] * q.n[2] - t[2] * q.n[1]) / l, (t[2] * q.n[0] - t[0] * q.n[2]) / l, (t[0] * q.n[1] - t[1] * q.n[0]) / l];
    return soma(soma(q.p, c, s * 0.026), q.n, -0.02);
  });
  const baixo = lado.map(fundo);
  h.tinta({ cor: '#3c3c3c', rug: 0.85, lataria: 0.75 });
  tira(h, lado, baixo, s > 0);
  h.tinta(CARPETE);
  tira(h, baixo, baixo.map(meio), s > 0);
}

/** Avesso de uma tampa: a dobra da beirada, a chapa de dentro e o reforço. */
function avesso(h: Forja, c: Lataria, r: Risco, s: 1 | -1, chapa: Pt[][], reforco: V2[][], perto: boolean): void {
  h.tinta(TINTA);
  const dobra: V2[] = [[s * 0.003, 0], [s * 0.003, -0.012]];
  friso(h, r, s > 0 ? dobra : [...dobra].reverse());
  h.tinta(AVESSO);
  c.solda(h, chapa, { afasta: -0.012, vira: true });
  if (!perto) return;
  // canaleta de reforço, em relevo para dentro
  for (const q of reforco) {
    const l = c.segue(q).map((k) => ({ p: soma(k.p, k.n, -0.011), n: [-k.n[0], -k.n[1], -k.n[2]] as V3 }));
    friso(h, l, [[-0.03, 0], [-0.02, 0.013], [0.02, 0.013], [0.03, 0]], { tampas: true });
  }
}

/** Estepe, tanque, macaco e a bagunça de sempre. */
function bagagem(h: Forja, nivel: Nivel): void {
  // tanque de gasolina, com o bocal
  h.tinta({ cor: '#24262a', rug: 0.45, metal: 0.3 });
  h.em([0, 0.79, 1.02], [0.1, 0, 0], () => h.caixa(0.8, 0.17, 0.27, 0.045, 2));
  if (nivel === 3) return;
  h.tinta(CROMO);
  pino(h, [0.2, 0.86, 1.05], [0.2, 0.915, 1.065], [[0, 0.036], [0.45, 0.036], [0.5, 0.043], [0.95, 0.043], [1, 0.03], [1, 0]], 14);
  // estepe deitado no bico
  h.em([0, 0.555, 1.485], [Math.PI / 4, 0, Math.PI / 2], () => rodaDeCarro(h, nivel === 0 ? 1 : 2, { raio: 0.3, largura: 0.14, aro: 0.196, roda: { cor: '#b9bab4', rug: 0.42, metal: 0.25 }, calota: 0 }));
  if (nivel > 1) return;
  // porca e haste que prendem o estepe
  h.tinta(ACO);
  pino(h, [0, 0.56, 1.49], [0, 0.65, 1.58], [[0, 0.012], [0.7, 0.012], [0.7, 0.045], [0.82, 0.045], [0.82, 0.016], [1, 0.016], [1, 0]], 10);
  // caixa de ferramentas vermelha, galão de água, macaco e triângulo
  h.tinta({ cor: '#a32018', rug: 0.38 });
  h.em([0.27, 0.6, 1.22], [0, 0.15, 0], () => {
    h.caixa(0.27, 0.12, 0.13, 0.012);
    h.em([0, 0.068, 0], [0, 0, 0], () => h.caixa(0.275, 0.018, 0.135, 0.006));
    h.tinta(CROMO);
    h.tubo(linha([[-0.06, 0.078, 0], [-0.05, 0.105, 0], [0.05, 0.105, 0], [0.06, 0.078, 0]], 8), 0.005, 5);
    h.em([0, 0.045, 0.067], [0, 0, 0], () => h.caixa(0.03, 0.035, 0.008, 0.002));
  });
  h.tinta({ cor: '#d9dfe2', rug: 0.35 });
  h.em([-0.29, 0.63, 1.215], [0, -0.2, 0], () => {
    h.caixa(0.17, 0.2, 0.13, 0.03, 2);
    h.tubo(linha([[-0.05, 0.09, 0], [-0.045, 0.135, 0], [0.02, 0.135, 0], [0.03, 0.09, 0]], 8), 0.012, 6);
    h.tinta({ cor: '#1c4fa3', rug: 0.4 });
    pino(h, [0.058, 0.09, 0], [0.058, 0.13, 0], [[0, 0.02], [1, 0.02], [1, 0]], 10);
  });
  h.tinta({ cor: '#3d3f42', rug: 0.5, metal: 0.5 });
  h.em([-0.02, 0.52, 1.2], [0, 0.25, 0], () => {
    h.caixa(0.3, 0.05, 0.05, 0.008);
    h.em([0.1, 0.045, 0], [0, 0, 0.4], () => h.caixa(0.16, 0.03, 0.035, 0.006));
  });
  h.tinta({ cor: '#c81d12', rug: 0.3 });
  h.em([0.33, 0.63, 1.36], [-0.5, -0.5, 0], () => {
    const q = contorno([[-0.15, -0.09, 0.012], [0.15, -0.09, 0.012], [0, 0.17, 0.012]], 2).map(([x, y]): V3 => [x, y, 0]);
    h.tubo([...q], 0.012, 5, { fecha: true });
  });
  // pano dobrado em cima do tanque
  h.tinta({ cor: '#b5651f', rug: 0.95 });
  h.em([-0.16, 0.888, 1.0], [0.1, 0.12, 0], () => h.caixa(0.26, 0.026, 0.16, 0.011, 1));
}

/** Motor 1300 a ar: ventoinha, dínamo, correia, filtro de ar, bobina, distribuidor e velas. */
export function motor(h: Forja, nivel: Nivel): void {
  const seg = nivel === 0 ? 22 : 12;
  // caixa da ventoinha
  h.tinta(LATA);
  h.em([0, 0.665, -1.295], [0, 0, 0], () => h.chapa(contorno([[-0.3, -0.22, 0.02], [0.3, -0.22, 0.02], [0.305, 0.02, 0.12], [0.2, 0.225, 0.15], [-0.2, 0.225, 0.15], [-0.305, 0.02, 0.12]], nivel === 0 ? 5 : 2), 0.15, nivel < 2 ? 0.014 : 0));
  // saia do motor, a chapa preta em volta
  h.em([0, 0.475, -1.53], [0.06, 0, 0], () => h.caixa(0.74, 0.014, 0.36, 0.004));
  if (nivel === 3) return;
  h.tinta(ALUM);
  h.em([0, 0.545, -1.46], [0, 0, 0], () => h.caixa(0.15, 0.16, 0.15, 0.02));
  // dínamo e as duas polias
  h.tinta({ cor: '#2a2c30', rug: 0.42, metal: 0.4 });
  pino(h, [0, 0.735, -1.36], [0, 0.735, -1.52], [[0, 0.054], [0.1, 0.054], [0.12, 0.058], [0.3, 0.058], [0.32, 0.054], [0.9, 0.054], [1, 0.044], [1, 0]], seg);
  h.tinta(ALUM);
  const polia = (y: number, z: number, r: number) => pino(h, [0, y, z + 0.016], [0, y, z - 0.022], [[0, r], [0.15, r], [0.42, r * 0.86], [0.7, r], [0.86, r], [0.86, r * 0.62], [0.6, r * 0.55], [0.6, 0.024], [1, 0.022], [1, 0]], seg);
  polia(0.735, -1.553, 0.062);
  polia(0.475, -1.553, 0.084);
  h.tinta(BORRACHA);
  const volta = (y: number, r: number, de: number, ate: number): V3[] => passos(nivel === 0 ? 9 : 5, de, ate).map((g) => [Math.cos(g) * r, y + Math.sin(g) * r, -1.5535]);
  h.tubo([...volta(0.735, 0.057, 0.08, Math.PI - 0.08), ...volta(0.475, 0.077, Math.PI - 0.08, Math.PI * 2 + 0.08)], 0.0075, 4, { fecha: true });
  // filtro de ar a óleo, em cima do carburador
  h.tinta(LATA);
  pino(h, [0.19, 0.7, -1.43], [0.19, 0.815, -1.43], [[0, 0], [0, 0.082], [0.62, 0.09], [0.66, 0.097], [0.76, 0.097], [0.8, 0.088], [0.97, 0.075], [1, 0.06], [1, 0]], seg);
  h.tubo(linha([[0.25, 0.765, -1.4], [0.315, 0.765, -1.4], [0.35, 0.73, -1.38]], 6), 0.028, 8, { tampas: true });
  if (nivel > 1) return;
  h.tinta(CROMO);
  pino(h, [0.19, 0.81, -1.43], [0.19, 0.832, -1.43], [[0, 0.012], [0.6, 0.016], [1, 0.01], [1, 0]], 8);
  h.em([0.19, 0.774, -1.528], [0, 0, 0], () => h.caixa(0.018, 0.035, 0.008, 0.002));
  // carburador e o coletor que vai para os dois lados
  h.tinta({ cor: '#b3a98e', metal: 0.7, rug: 0.5 });
  h.em([0.19, 0.645, -1.43], [0, 0.2, 0], () => h.caixa(0.075, 0.1, 0.08, 0.012));
  pino(h, [0.235, 0.66, -1.45], [0.27, 0.66, -1.455], [[0, 0.02], [0.6, 0.02], [1, 0.012], [1, 0]], 8);
  h.tinta({ cor: '#4a4a4b', metal: 0.4, rug: 0.65 });
  h.tubo(linha([[0.19, 0.6, -1.43], [0.2, 0.565, -1.425], [0.27, 0.55, -1.42], [0.36, 0.495, -1.42]], 10), 0.017, 7);
  h.tubo(linha([[0.2, 0.572, -1.425], [0.08, 0.632, -1.4], [-0.08, 0.632, -1.4], [-0.26, 0.55, -1.42], [-0.36, 0.495, -1.42]], 14), 0.017, 7);
  // bobina na ventoinha
  h.tinta({ cor: '#101112', rug: 0.3 });
  h.em([-0.185, 0.745, -1.415], [0, 0, 0.35], () => {
    pino(h, [0, -0.06, 0], [0, 0.075, 0], [[0, 0], [0, 0.027], [0.72, 0.027], [0.76, 0.022], [0.84, 0.02], [0.86, 0.011], [1, 0.01], [1, 0]], 12);
    h.tinta(ALUM);
    pino(h, [0, -0.012, 0], [0, 0.012, 0], [[0, 0.0295], [1, 0.0295]], 12);
  });
  // distribuidor com os cabos de vela
  h.tinta(ALUM);
  pino(h, [-0.13, 0.5, -1.47], [-0.13, 0.585, -1.47], [[0, 0.02], [0.5, 0.02], [0.55, 0.034], [1, 0.034]], 12);
  h.tinta({ cor: '#7d3a18', rug: 0.32 });
  pino(h, [-0.13, 0.585, -1.47], [-0.13, 0.63, -1.47], [[0, 0.036], [0.6, 0.034], [0.8, 0.024], [1, 0.022], [1, 0]], 12);
  h.tinta({ cor: '#1a1a1c', rug: 0.55 });
  const cabo = (a: V3, b: V3, ...m: V3[]) => h.tubo(linha([a, ...m, b], nivel === 0 ? 9 : 5), 0.0042, 4);
  cabo([-0.13, 0.63, -1.47], [-0.212, 0.822, -1.415], [-0.135, 0.69, -1.475], [-0.17, 0.82, -1.45]);
  cabo([-0.15, 0.62, -1.465], [-0.36, 0.5, -1.39], [-0.19, 0.665, -1.45], [-0.31, 0.6, -1.41]);
  cabo([-0.15, 0.62, -1.475], [-0.36, 0.5, -1.5], [-0.2, 0.655, -1.49], [-0.31, 0.585, -1.5]);
  cabo([-0.11, 0.625, -1.465], [0.36, 0.5, -1.39], [-0.03, 0.665, -1.4], [0.2, 0.61, -1.375], [0.32, 0.58, -1.385]);
  cabo([-0.11, 0.625, -1.475], [0.36, 0.5, -1.5], [0.02, 0.66, -1.5], [0.25, 0.58, -1.52]);
  // mangueiras do ar quente, sanfonadas
  h.dosDois(() => {
    h.tinta({ cor: '#b7b2a6', rug: 0.75, metal: 0.2 });
    h.tubo(linha([[0.285, 0.6, -1.33], [0.33, 0.585, -1.4], [0.345, 0.53, -1.5], [0.34, 0.46, -1.56]], nivel === 0 ? 26 : 12), (t) => 0.029 + (Math.round(t * (nivel === 0 ? 26 : 12)) % 2 ? 0.0045 : 0), nivel === 0 ? 10 : 7);
    h.tinta(ACO);
    for (const x of [0.12, 0.31]) h.em([x, 0.484, -1.66], [0.06, 0, 0], () => h.em([0, 0, 0], [-Math.PI / 2, 0, 0], () => h.disco(0.008, 6, undefined, 0.003)));
  });
  // bocal do óleo e a vareta
  h.tinta(LATA);
  pino(h, [-0.085, 0.53, -1.53], [-0.1, 0.66, -1.535], [[0, 0.02], [0.72, 0.02], [0.74, 0.029], [0.97, 0.029], [1, 0.022], [1, 0]], 12);
  h.tinta(ACO);
  h.tubo(linha([[0.075, 0.5, -1.55], [0.08, 0.6, -1.555], [0.09, 0.615, -1.56], [0.1, 0.6, -1.56], [0.09, 0.59, -1.56]], 8), 0.0032, 4);
  // etiqueta na ventoinha
  h.tinta({ cor: '#d8d2bd', rug: 0.5 });
  h.adesivo([-0.02, 0.846, -1.3705], 0.12, 0.05, [0, 0, -1], [0, 1, 0], 'letreiroMotor');
}

export function fazAberto(nivel: Nivel, c: Lataria, o: { vidro: Pt[][]; porta: Pt[][]; capo: Pt[][]; tampa: Pt[][] }): Forja {
  const h = new Forja();
  h.capricho = CAPRICHO[nivel];
  const perto = nivel < 2;
  const k = [4, 2, 2, 1][nivel];
  const chapa = [c.u(8), c.u(16), c.v(2.6), c.v(8)] as [number, number, number, number];

  // ------------------------------------------------------------ portas
  h.dosDois(() => {
    const r = c.risca('lado', picota(riscoDaPorta(k), [0.09, 0.14, 0.3, 0.6][nivel], true), chapa);
    h.tinta(TINTA);
    friso(h, r, [[0, -0.032], [0, 0]], { fecha: true });
    h.peca = P.portaE;
    friso(h, r, [[-0.004, 0], [-0.004, -0.045]], { fecha: true });
    if (!perto) {
      // de longe: o avesso da porta e o escuro lá dentro
      h.tinta({ cor: '#4a382c', rug: 0.8 });
      c.solda(h, [...o.porta, ...o.vidro], { afasta: -0.045, vira: true });
      h.peca = 0;
      h.tinta(ESCURO);
      c.solda(h, [...o.porta, ...o.vidro], { afasta: -0.075 });
      return;
    }
    // borracha da porta
    h.tinta(BORRACHA);
    friso(h, r, meiaCana(0.012, 0.01, 2).map(([a, b]) => [a - 0.012, b - 0.045]), { fecha: true });
    // beirada de dentro da janela, puxador, manivela do vidro, trinco e bolsa
    const [m] = c.risca('lado', [[-0.02, 0.75]], chapa);
    const x = m.p[0] - 0.045;
    h.tinta(CROMO);
    pino(h, [x, 0.79, -0.12], [x - 0.022, 0.79, -0.12], [[0, 0.016], [0.5, 0.016], [1, 0.01], [1, 0]], 10);
    h.tubo(linha([[x - 0.018, 0.79, -0.12], [x - 0.026, 0.795, -0.08], [x - 0.02, 0.785, -0.02]], 6), 0.0055, 5, { tampas: true });
    pino(h, [x, 0.72, 0.36], [x - 0.024, 0.72, 0.36], [[0, 0.018], [0.5, 0.018], [1, 0.011], [1, 0]], 10);
    h.tubo([[x - 0.02, 0.72, 0.36], [x - 0.028, 0.65, 0.38]], 0.006, 5, { tampas: true });
    h.tinta(PRETO);
    h.bola([x - 0.036, 0.645, 0.382], [0.011, 0.014, 0.014], 8, 4);
    // alça de puxar
    h.tubo(linha([[x + 0.004, 0.845, -0.02], [x - 0.03, 0.84, 0.02], [x - 0.036, 0.835, 0.1], [x - 0.03, 0.83, 0.18], [x + 0.004, 0.825, 0.22]], 10), 0.0105, 6);
    h.tinta(NAPA);
    h.em([x - 0.008, 0.49, 0.2], [0, 0, 0.03], () => h.caixa(0.03, 0.15, 0.62, 0.012, 1));
    h.tinta({ cor: '#8d8d8a', metal: 0.8, rug: 0.4 });
    // trinco na quina de trás da porta e o batente dele na coluna
    h.em([m.p[0] - 0.026, 0.86, -0.283], [0, 0, 0], () => h.caixa(0.03, 0.06, 0.008, 0.003));
    h.peca = 0;
    h.em([m.p[0] - 0.02, 0.86, -0.286], [0, 0, 0], () => h.caixa(0.026, 0.05, 0.006, 0.002));
    // soleira
    h.tinta({ cor: '#2b2b2c', rug: 0.8 });
    h.em([0.6, 0.306, 0.19], [0, 0, 0], () => h.caixa(0.085, 0.075, 0.95, 0.012));
    h.tinta(ACO);
    h.em([0.612, 0.3455, 0.19], [0, 0, 0], () => h.caixa(0.035, 0.004, 0.88, 0.001));
  }, ESPELHO);

  // ------------------------------------------------------------ porta-malas e motor
  const risco = c.segue(riscoDoCapo(k));
  const traseira = c.segue(riscoDaTampa(k));
  h.dosDois(() => {
    // paredes abrem embaixo da lataria e descem até o fundo
    cuba(h, risco, 1, ([x, , z]) => [x < 1e-3 ? 0 : Math.max(x * 0.98, Math.min(0.4, x * 3)), 0.44, Math.min(1.74, z + (z > 1.5 ? 0.02 : -0.03))], ([, , z]) => [0, 0.44, z], perto);
    cuba(h, traseira, -1, ([x, y, z]) => [x < 1e-3 ? 0 : Math.max(x, Math.min(0.42, x * 3)), 0.4, y > 0.9 ? -1.12 : Math.max(-1.74, z + 0.02)], ([, , z]) => [0, 0.4, z], perto);
    h.peca = P.capo;
    avesso(h, c, risco, -1, o.capo, [[[7.2, 2.5], [6, 2.4], [4.5, 2.2], [3.2, 1.8], [2.2, 1.0]], [[7.3, 0.35], [6.8, 1.2], [7.2, 2.4]]], perto);
    // braços da dobradiça e a mola que segura aberto
    if (perto) {
      h.tinta(ACO);
      h.tubo(linha([[0.36, 0.965, 1.02], [0.36, 0.9, 1.0], [0.36, 0.87, 0.95], [0.36, 0.9, 0.9]], 8), 0.009, 5);
    }
    h.peca = P.tampa;
    avesso(h, c, traseira, 1, o.tampa, [[[20.5, 2.2], [21.4, 2.3], [22.4, 2.2], [23, 1.6]]], perto);
    if (perto) {
      h.tinta(ACO);
      h.tubo(linha([[0.24, 0.965, -1.285], [0.24, 0.93, -1.26], [0.24, 0.925, -1.22]], 6), 0.008, 5);
    }
    h.peca = 0;
  }, ESPELHO);
  h.peca = P.tampa;
  if (perto) {
    h.tinta(ACO);
    mola(h, [0, 0.93, -1.335], [0, 0.955, -1.27], 0.012, 7, 0.0022);
  }
  h.peca = 0;
  const desde = h.pontos;
  bagagem(h, nivel);
  motor(h, nivel);
  // lá no fundo chega menos claridade
  h.sombreia((p) => 0.55 + 0.45 * Math.min(1, Math.max(0, (p[1] - 0.42) / 0.3)), desde);
  return h;
}
