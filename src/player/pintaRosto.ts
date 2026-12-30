import { type Barba, type Corte } from './corpo';
import { type C2, bola, dosDoisLados, forma, macio, mistura, regiao, risco, sorte, tom, type Pintura } from './roupa';
import { montaCabeca, naOrelha, remapa, uDoAngulo, uvDaCabeca, vDaAltura } from './rosto';
import { Modelo, V, type UV } from './quadros';

/**
 * O rosto pintado de quem joga, como nas imagens dos jogos da época: a malha é simples e são as sombras
 * da pintura que fazem a cova do olho, a maçã do rosto, o nariz, a barba e a mandíbula.
 */
type P = [number, number];
const [LARG, ALTO] = [256, 128];
const noQuadro = ([u, v]: UV): P => [1 + u * (LARG - 2), 1 + (1 - v) * (ALTO - 2)];
let molde: Modelo | null = null;
/** Ponto da imagem que cai em (x, altura) do rosto visto de frente, em milímetros a partir do meio e de 1,50 m. */
function F(x: number, y: number): P {
  if (!molde) montaCabeca((molde = new Modelo()));
  const q = molde.olha(x / 1000, 1.5 + y / 1000, 'cabeca');
  return noQuadro(q ? q.uv : uvDaCabeca(V(x / 1000, 1.5 + y / 1000, 0.079)));
}
/** Ponto da imagem no ângulo (graus, 0 na frente) e na altura (m, medidas das outras pessoas). */
const H = (g: number, y: number): P => noQuadro([uDoAngulo((g * Math.PI) / 180), vDaAltura(remapa(y))]);
/** O mesmo, na altura deste rosto. */
const A = (g: number, y: number): P => noQuadro([uDoAngulo((g * Math.PI) / 180), vDaAltura(y)]);

const PELADO: Partial<Record<Corte, number>> = { raspado: 0.5, moicano: 0.4, trancas: 0.5, degrade: 0.35, espetado: 0.65 };
/** A linha do cabelo: [graus, altura]. */
const LINHA: P[] = [[0, 1.727], [25, 1.724], [44, 1.712], [60, 1.7], [67, 1.678], [75, 1.65], [83, 1.647], [88.6, 1.662], [107, 1.662], [115, 1.62], [126, 1.574], [150, 1.562], [180, 1.56]];

/** Claridade de uma cor (0 a 255). */
const claro = (cor: string) => Number.parseInt(cor.slice(1, 3), 16) * 0.4 + Number.parseInt(cor.slice(3, 5), 16) * 0.45 + Number.parseInt(cor.slice(5, 7), 16) * 0.15;

export function rostoPintado(c: C2, p: Pintura): void {
  const fio = p.fio ?? p.cabelo;
  const n = p.jeito ?? 0;
  const pelo = mistura(fio, '#140c08', p.idosa ? 0.12 : 0.35);
  // (na pele mais escura a sombra é mais leve e a luz mais forte, senão o rosto some)
  const escura = p.eu ? 0 : Math.max(0, Math.min(1, (118 - claro(p.pele)) / 60));
  const sombra = mistura(tom(p.pele, 0.42 + 0.1 * escura), '#3a1408', 0.25);
  const funda = mistura(tom(p.pele, 0.2), '#200a04', 0.4);
  const luz = mistura(tom(p.pele, 1.32 + 0.12 * escura), '#ffd9a0', 0.25);
  regiao(c, 'cabeca', (w, h) => {
    c.fillStyle = p.pele;
    c.fillRect(0, 0, w, h);
    const poli = (cor: string, l: P[], alfa: number, borra: number) => dosDoisLados((s) => macio(c, cor, l.map(([x, y]) => F(s * x, y)), alfa, borra));
    const meio = (cor: string, l: P[], alfa: number, borra: number) => macio(c, cor, [...l.map(([x, y]) => F(x, y)), ...[...l].reverse().map(([x, y]) => F(-x, y))], alfa, borra);
    const linha = (cor: string, l: P[], larg: number, alfa: number, borra: number) => dosDoisLados((s) => risco(c, cor, l.map(([x, y]) => F(s * x, y)), larg, alfa, borra));
    // manchinhas do tom da pele
    const r = sorte(12);
    for (let i = 0; i < 46; i++) {
      const [x, y] = [r() * w, r() * h];
      macio(c, r() < 0.5 ? sombra : luz, [[x, y], [x + 5 + r() * 8, y + 2], [x + 6, y + 5 + r() * 4], [x - 2, y + 5]], 0.07, 4);
    }
    // planos grandes: testa clara, lados e têmporas escuros, embaixo da maçã, mandíbula
    meio(luz, [[0, 222], [26, 220], [34, 204], [16, 196], [0, 195]], 0.3, 9);
    poli(sombra, [[50, 214], [66, 214], [72, 190], [68, 170], [57, 178], [51, 194]], 0.36, 8);
    poli(sombra, [[71, 146], [60, 134], [44, 116], [36, 100], [42, 94], [56, 104], [67, 120], [71, 132]], p.mulher ? 0.2 : 0.36, 8);
    if (p.mulher) poli('#c0402a', [[34, 142], [58, 146], [58, 128], [42, 118], [32, 128]], 0.16, 6);
    poli(luz, [[34, 146], [56, 151], [60, 142], [46, 134], [32, 134]], 0.36, 6);
    for (const [g0, g1, y0, y1, a] of [[-180, 180, 1.42, 1.538, 0.34], [-62, 62, 1.5, 1.545, 0.4]]) macio(c, sombra, [A(g0, y0), A(g1, y0), A(g1, y1), A(g0, y1)], a, 5);
    dosDoisLados((s) => {
      // quina da mandíbula até a orelha
      macio(c, sombra, [A(s * 28, 1.546), A(s * 55, 1.556), A(s * 76, 1.578), A(s * 92, 1.606), A(s * 98, 1.6), A(s * 88, 1.56), A(s * 60, 1.53), A(s * 28, 1.53)], p.mulher ? 0.4 : 0.55, 3.4);
      // músculo do pescoço e a cova da garganta
      macio(c, luz, [A(s * 100, 1.57), A(s * 112, 1.56), A(s * 40, 1.44), A(s * 22, 1.44)], 0.13, 5);
    });
    // olhos: cova funda junto do nariz, pálpebra escura, olheira
    poli(sombra, [[12, 178], [22, 180], [40, 180], [53, 175], [52, 167], [46, 160], [34, 155], [22, 156], [14, 163]], p.mulher ? 0.3 : 0.46, 5);
    linha(funda, [[18, 170], [27, 172.6], [38, 173], [50, 169.5]], 0.9, 0.5, 1.1);
    poli(funda, [[11.5, 178], [20, 178], [23, 171], [18, 164], [13.5, 166]], p.mulher ? 0.26 : 0.5, 4);
    poli(funda, [[18, 165], [27, 167.8], [38, 168.8], [50, 166.4], [46.4, 164.4], [37, 166.8], [26.4, 165.8], [18.6, 162.4]], 0.9, 0.9);
    poli(luz, [[32, 177.4], [45, 178], [47, 175.5], [38, 174.6], [32, 174.6]], 0.26, 2);
    linha(funda, [[19, 162], [26.5, 158.9], [37.2, 159], [45.8, 164.4]], 0.7, 0.55, 0.8);
    linha(sombra, [[17.5, 158], [25, 151.5], [35, 151], [45, 155.5]], 1.1, p.idosa ? 0.8 : p.mulher ? 0.32 : 0.55, 2);
    if (p.mulher) linha('#120705', [[20, 165.4], [27, 168], [38, 169], [47, 166.6], [51.5, 168.6]], 1.35, 0.85, 0.6);
    // nariz: lados, luz no alto, asa, narina e a sombra embaixo dele
    poli(sombra, [[8, 176], [13.5, 168], [15, 146], [20, 128], [15, 128], [10.5, 140], [7.5, 160]], p.mulher ? 0.32 : 0.5, 3.2);
    meio(luz, [[0, 172], [2.6, 168], [3, 142], [5, 128], [4, 122], [0, 120]], 0.55, 3);
    linha(funda, [[16.5, 129], [19.6, 123], [19.8, 117], [17, 112.8]], 1, 0.6, 1.4);
    meio(sombra, [[0, 116], [8, 117.6], [17.5, 114.6], [16.5, 110.6], [0, 109.6]], 0.62, 1.6);
    poli('#120503', [[4.2, 114.6], [7.5, 116], [11.6, 114.8], [11, 112.6], [5.8, 112.4]], 0.85, 1);
    // do nariz à boca
    linha(sombra, [[21.5, 120], [27, 112], [31, 103], [33, 95]], 1.6, p.mulher ? 0.22 : 0.5, 2.6);
    linha(luz, [[27, 122], [33, 112], [36.5, 101]], 1.8, 0.26, 3);
    risco(c, sombra, [F(0, 110), F(0, 103)], 1.8, 0.35, 1.6);
    // boca
    const batom = ['#a8323a', '#9a3f3a', '#b04a52', '#8f3a34'][n % 4];
    const labio = p.mulher ? mistura(p.pele, batom, p.idosa ? 0.4 : 0.62) : mistura(p.pele, '#7a3428', 0.42);
    meio(tom(labio, 0.7), [[0, 100.2], [5.6, 101.8], [15, 98.8], [26, 92.6], [17, 91.4], [0, 91]], 0.92, 0.9);
    meio(labio, [[0, 91.4], [17, 91.8], [25.4, 92], [18, 84.2], [9, 81.2], [0, 80.6]], 0.95, 0.9);
    meio(mistura(labio, '#ffcfae', 0.4), [[0, 88], [9, 88], [14, 86.6], [8, 84.4], [0, 84]], 0.55, 1.8);
    linha('#1c0705', [[0, 91.2], [8.5, 91.6], [17, 91.8], [26.4, 91.6]], 0.95, 0.9, 0.7);
    linha(funda, [[24.5, 92.4], [28.5, 91]], 1.6, 0.6, 1.4);
    meio(sombra, [[0, 80], [12, 81], [20, 79], [14, 73], [0, 72]], 0.62, 2.4);
    meio(luz, [[0, 68], [9, 67], [10, 58], [0, 56]], 0.24, 4);
    // barba por fazer, sempre
    if (p.barba !== 'cheia' && !p.mulher && (p.eu || n % 3 || p.idosa)) {
      poli(pelo, [[0, 74], [16, 72], [30, 74], [46, 84], [60, 106], [64, 96], [54, 74], [30, 52], [0, 44]], 0.16, 5);
      meio(pelo, [[0, 109], [16, 107], [28, 95], [22, 95], [10, 101], [0, 101]], 0.16, 2.5);
    }
    barbas(c, p, pelo, F);
    if (p.idosa) rugas((cor, l, a, f, b) => linha(cor, l, a, f * (p.mulher ? 0.65 : 1), b), meio, sombra, luz);
    // sobrancelhas: grossas, retas, com a ponta de dentro baixa (as dela, finas e em arco)
    const grossa = p.eu ? 1 : p.mulher ? 0.42 + (n % 3) * 0.1 : 0.72 + (n % 4) * 0.12;
    dosDoisLados((s) => {
      const baixo: P[] = p.mulher ? [[13, 183.5], [23, 186.5], [35, 189.4], [46, 188], [56, 181]] : [[8.5, p.eu ? 176.4 : 177.4 + (n % 3) * 1.8], [21, p.eu ? 179 : 180 + (n % 3)], [35, 183.6], [46, 184], [55.5, 181.5]];
      const alto: P[] = [[9.5, 183.4 + (p.eu ? 0 : 1)], [20, 186.2], [35, 190.4], [45, 189.6]].map(([x, y], i) => [x, p.mulher ? baixo[i][1] + 6.4 * grossa : baixo[i][1] + (y - baixo[i][1]) * grossa]);
      const l: P[] = [baixo[0], ...alto, baixo[4], baixo[3], baixo[2], baixo[1]];
      macio(c, sombra, l.map(([x, y]) => F(s * x, y - 1.6)), p.mulher ? 0.3 : 0.5, 2.4);
      macio(c, pelo, l.map(([x, y]) => F(s * x, y)), 1, 0.7);
      macio(c, pelo, l.map(([x, y]) => F(s * x, y)), 0.7, 1.6);
      if (p.risco && s > 0) forma(c, tom(p.pele, 0.86), [[41.6, 178], [43.8, 178], [47, 194], [44.4, 194]].map(([x, y]) => F(x, y)), 0.95);
    });
    // uma pinta
    if (!p.eu && n % 5 === 1) bola(c, tom(p.pele, 0.35), ...F(n % 2 ? 38 : -30, n % 3 ? 112 : 84), 0.75, 0.7, 0.85);
    cabeloPintado(c, p, w);
  });
  // olho: branco de verdade não é branco, íris escura e a sombra da pálpebra
  regiao(c, 'olho', (w, h) => {
    c.fillStyle = '#cfc2b2';
    c.fillRect(0, 0, w, h);
    const x = w * 0.42;
    for (const s of [-1, 1]) macio(c, '#9a5a48', [[x + s * 9, h * 0.4], [x + s * 15, h * 0.4], [x + s * 15, h * 0.62], [x + s * 9, h * 0.62]], 0.5, 3);
    bola(c, '#1a0c06', x, h / 2, 6.3, 7.6);
    bola(c, p.eu ? '#43240f' : ['#3a1e0c', '#4a2a12', '#2c170b', '#5a3c1a', '#3a1e0c', '#5c5a2c'][n % 6], x, h / 2 + 0.4, 5, 6.1);
    bola(c, '#050302', x, h / 2, 2.7, 3.2);
    macio(c, '#000000', [[0, 0], [w, 0], [w, h * 0.4], [0, h * 0.4]], 0.62, 4);
    bola(c, '#ffffff', x - 2, h * 0.41, 1.15, 1.3, 0.9);
    // (canto: dentes e o escuro da boca)
    c.fillStyle = '#bdb09a';
    c.fillRect(w * 0.86, 0, w, h * 0.5);
    c.fillStyle = '#3a0f0c';
    c.fillRect(w * 0.86, h * 0.5, w, h);
  });
  metal(c);
}

/** As marcas da idade: testa, canto do olho, bochecha caída e papada. */
function rugas(linha: (cor: string, l: P[], larg: number, alfa: number, borra: number) => void, meio: (cor: string, l: P[], alfa: number, borra: number) => void, sombra: string, luz: string): void {
  for (const y of [198, 205, 212]) linha(sombra, [[0, y], [16, y + 1.6], [32, y - 0.4]], 0.7, 0.5, 1);
  for (const [a, b] of [[172, 178], [167, 168], [162, 158]]) linha(sombra, [[53, (a + 166) / 2], [62, b]], 0.7, 0.55, 0.9);
  linha(sombra, [[21, 121], [28, 112], [33, 101], [35, 90], [33, 80]], 1.5, 0.65, 1.5);
  linha(luz, [[26, 122], [34, 112], [39, 99]], 1.6, 0.35, 2);
  linha(sombra, [[28, 89], [31, 80], [30, 70]], 1.2, 0.5, 1.4);
  linha(sombra, [[17, 153], [26, 146.5], [38, 147.5]], 1, 0.5, 1.4);
  linha(sombra, [[8, 186], [6.6, 177]], 0.8, 0.5, 0.9);
  meio(sombra, [[0, 45], [20, 48], [34, 58], [30, 50], [0, 40]], 0.4, 2);
}

function barbas(c: C2, p: Pintura, pelo: string, f: (x: number, y: number) => P): void {
  const dos = (l: P[], alfa: number, borra: number) => dosDoisLados((s) => macio(c, pelo, l.map(([x, y]) => f(s * x, y)), alfa, borra));
  const cerrada = (l: P[]) => (dos(l, 0.9, 1.1), dos(l, 0.5, 2.6));
  if (p.bigode) cerrada(p.barba ? [[2.4, 105.4], [9, 107.2], [18, 104.4], [27.5, 97], [31, 87.5], [28.6, 87.5], [25.4, 95.4], [16.5, 101.6], [8, 104], [2.4, 103.4]] : [[0, 106], [9, 109], [20, 106], [30, 95], [31, 88], [26, 93.4], [16, 99.8], [6, 102.4], [0, 101]]);
  if (!p.barba) return;
  if (p.barba === 'cavanhaque') {
    // mosca embaixo do lábio e o queixo, sem ligar no bigode
    cerrada([[-1, 80], [5.5, 80], [4, 73], [1.6, 69], [-1, 68]]);
    cerrada([[-1, 60], [8, 61], [15, 63], [20.5, 59], [22, 50], [18, 43], [8, 39.5], [-1, 39]]);
    return;
  }
  if (p.barba === 'desenhada') cerrada([[27, 95], [30, 95], [33, 80], [32, 62], [28, 60], [29, 80]]);
  // as que sobem até a orelha: [graus, altura]
  const D: Record<Exclude<Barba, 'cavanhaque'>, P[]> = {
    cheia: [[-1, 1.538], [10, 1.539], [32, 1.55], [44, 1.556], [58, 1.565], [74, 1.577], [87, 1.603], [85, 1.658], [73, 1.658], [72, 1.632], [66, 1.612], [54, 1.597], [38, 1.589], [25, 1.594], [18.5, 1.597], [20, 1.584], [14, 1.576], [8, 1.58], [-1, 1.58]],
    desenhada: [[-1, 1.5425], [24, 1.548], [40, 1.556], [56, 1.566], [70, 1.578], [82, 1.605], [81, 1.658], [74, 1.658], [73.5, 1.612], [66, 1.592], [54, 1.579], [40, 1.57], [22, 1.561], [-1, 1.556]],
    costeleta: [[72, 1.658], [86, 1.658], [87, 1.606], [74, 1.588], [60, 1.583], [58, 1.592], [68, 1.605], [72, 1.625]],
  };
  dosDoisLados((s) => {
    const l = D[p.barba as Exclude<Barba, 'cavanhaque'>].map(([g, y]) => A(s * g, y));
    macio(c, pelo, l, 0.9, 1.1);
    macio(c, pelo, l, 0.5, 2.6);
  });
}

/** Cabelo rente, a costeleta e a nuca: a mesma linha dos cortes com volume. */
function cabeloPintado(c: C2, p: Pintura, w: number): void {
  const ralo = PELADO[p.corte as Corte] ?? 1;
  const cor = p.cabelo;
  dosDoisLados((s) => {
    // (o careca só tem dos lados e atrás)
    const alto: P[] = p.corte === 'careca' ? [H(s * 180, 1.725), H(s * 120, 1.722), H(s * 84, 1.708)] : [[s < 0 ? 0 : w, -4], [w / 2, -4]];
    const l: P[] = [...LINHA.slice(p.corte === 'careca' ? 4 : 0).map(([g, y]) => H(s * g, y)), ...alto];
    macio(c, cor, l, 0.5 * Math.min(1, ralo * 1.4), 2.6);
    macio(c, cor, l, ralo, 0.7);
    if (p.corte === 'degrade' || p.corte === 'espetado') {
      // a máquina vai baixando do alto para a nuca
      const g = c.createLinearGradient(0, H(0, 1.72)[1], 0, H(0, 1.61)[1]);
      g.addColorStop(0, cor);
      g.addColorStop(1, `${cor}00`);
      c.save();
      c.beginPath();
      l.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.clip();
      c.fillStyle = g;
      c.fillRect(0, 0, w, 128);
      c.restore();
    }
  });
  if (p.corte === 'trancas') {
    // tranças coladas, da testa até a nuca
    for (let q = -4; q <= 4; q++) for (const frente of [1, -1]) {
      const pts: P[] = [];
      for (let y = 1.774; y > (frente > 0 ? 1.7 : 1.575); y -= 0.006) {
        const lado = (q * 0.0165) / (0.081 * Math.sqrt(Math.max(0.02, 1 - Math.max(0, (y - 1.68) / 0.1) ** 2)));
        if (Math.abs(lado) > 0.97) continue;
        pts.push(H((Math.atan2(lado, frente * Math.sqrt(1 - lado * lado)) * 180) / Math.PI, y));
      }
      for (const [k, larg, traco] of [[tom(p.pele, 0.55), 5, []], [cor, 3.8, []], [tom(cor, 1.2), 1.4, [1.6, 1.8]]] as [string, number, number[]][]) {
        c.strokeStyle = k;
        c.lineWidth = larg;
        c.setLineDash(traco);
        c.beginPath();
        pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
        c.stroke();
      }
      c.setLineDash([]);
    }
  }
  if (p.mechas) {
    const r = sorte(7);
    c.strokeStyle = '#e2bd72';
    c.lineWidth = 1.5;
    for (let i = 0; i < 90; i++) {
      const [x, y] = [r() * w, r() * H(0, 1.73)[1]];
      c.globalAlpha = 0.6;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + (r() - 0.5) * 3, y + 5);
      c.stroke();
    }
    c.globalAlpha = 1;
  }
}

/** A orelha fica num canto do quadro do solado: a volta de fora clara, o miolo escuro. */
export function orelhaPintada(c: C2, w: number, h: number, pele: string): void {
  c.fillStyle = pele;
  c.fillRect(w * 0.48, 0, w, h);
  const o = (l: P[]): P[] => l.map(([z, y]) => {
    const [u, v] = naOrelha(z, y);
    return [u * w, (1 - v) * h];
  });
  const sombra = mistura(tom(pele, 0.42), '#3a1408', 0.25);
  macio(c, sombra, o([[4, 95], [6, 30], [-1, 30], [0, 95]]), 0.5, 3);
  macio(c, sombra, o([[-2, 80], [-11, 83], [-18, 70], [-14, 54], [-6, 46], [0, 56]]), 0.75, 2.2);
  macio(c, tom(pele, 1.2), o([[-6, 74], [-11, 71], [-10, 60], [-6, 58]]), 0.7, 1.6);
  macio(c, '#1c0a05', o([[-1, 66], [-6, 63], [-5, 55], [-1, 56]]), 0.6, 1.4);
}

/** Ouro da corrente e da medalha (sol nascendo no mar), a pedra do brinco e a fita do pulso. */
function metal(c: C2): void {
  regiao(c, 'metal', (w, h) => {
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#f6d98a');
    g.addColorStop(0.5, '#c8922e');
    g.addColorStop(1, '#7d5210');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    const [x, y] = [w / 2, h / 2];
    c.strokeStyle = '#6d470c';
    c.lineWidth = 1.2;
    c.beginPath();
    c.ellipse(x, y, w * 0.36, h * 0.36, 0, 0, 7);
    c.stroke();
    c.lineWidth = 1.5;
    for (let i = 0; i <= 6; i++) {
      const a = Math.PI + (i / 6) * Math.PI;
      c.beginPath();
      c.moveTo(x + Math.cos(a) * 5.4, y + 1.5 + Math.sin(a) * 5.4);
      c.lineTo(x + Math.cos(a) * 9.4, y + 1.5 + Math.sin(a) * 9.4);
      c.stroke();
    }
    forma(c, '#6d470c', [[x - 4, y + 1.5], [x - 2.8, y - 1.4], [x, y - 2.6], [x + 2.8, y - 1.4], [x + 4, y + 1.5]]);
    for (const [k, l] of [[3.4, 8], [6, 6]]) c.fillRect(x - l, y + k, l * 2, 1.3);
    // nos cantos: elos da corrente (claro e escuro), pedra e fita
    for (const [cor, a, b] of [['#fbe6a4', 0, 0], ['#a87420', 0, 1], ['#f4f8ff', 1, 0], ['#c0261f', 1, 1]] as [string, number, number][]) {
      c.fillStyle = cor;
      c.fillRect(a * w * 0.87, b * h * 0.87, w * 0.13, h * 0.13);
    }
  });
}

// ------------------------------------------------------------------ pele e pano

/** Braço, mão e perna: um lado do membro em cada pedaço (0 por dentro, 1 por fora). */
export function membros(c: C2, p: Pintura): void {
  const sombra = mistura(tom(p.pele, 0.42), '#3a1408', 0.25);
  const luz = mistura(tom(p.pele, 1.3), '#ffd9a0', 0.25);
  regiao(c, 'pele', (w, h) => {
    c.fillStyle = p.pele;
    c.fillRect(0, 0, w, h);
    const t = w / 3;
    const em = (n: number, cor: string, l: P[], alfa: number, borra: number) => {
      c.save();
      c.beginPath();
      c.rect(n * t, 0, t, h);
      c.clip();
      macio(c, cor, l.map(([x, y]) => [(n + x) * t, (1 - y) * h]), alfa, borra);
      c.restore();
    };
    for (const n of [0, 2]) {
      em(n, sombra, [[-0.2, -0.1], [0.24, -0.1], [0.2, 1.1], [-0.2, 1.1]], 0.42, 5);
      em(n, luz, [[0.55, 0.05], [0.8, 0.05], [0.8, 0.95], [0.55, 0.95]], 0.2, 5);
    }
    // cotovelo, antebraço e a dobra do músculo do ombro
    em(0, sombra, [[0, 0.37], [1, 0.4], [1, 0.45], [0, 0.44]], 0.3, 2.5);
    em(0, sombra, [[0.3, 0.38], [0.5, 0.2], [0.42, 0.18], [0.2, 0.34]], 0.28, 2.5);
    em(0, sombra, [[0.35, 0.7], [0.75, 0.58], [0.72, 0.54], [0.3, 0.64]], 0.3, 2.5);
    em(0, luz, [[0.6, 0.92], [0.9, 0.9], [0.85, 0.72], [0.65, 0.72]], 0.25, 4);
    // mão: nós, divisa dos dedos, unhas
    em(1, sombra, [[-0.1, 0.5], [1.1, 0.5], [1.1, 0.4], [-0.1, 0.4]], 0.34, 2.5);
    em(1, sombra, [[-0.1, 0.4], [0.28, 0.4], [0.28, 1], [-0.1, 1]], 0.24, 3);
    for (let i = 0; i < 5; i++) {
      em(1, sombra, [[0.1 + i * 0.16, 0.45], [0.145 + i * 0.16, 0.45], [0.145 + i * 0.16, -0.05], [0.1 + i * 0.16, -0.05]], 0.4, 1);
      em(1, luz, [[0.17 + i * 0.16, 0.1], [0.235 + i * 0.16, 0.1], [0.235 + i * 0.16, 0.03], [0.17 + i * 0.16, 0.03]], 0.5, 0.6);
    }
    // joelho, canela, tornozelo e os dedos do pé
    em(2, sombra, [[0.5, 0.94], [1.1, 0.94], [1.1, 0.87], [0.5, 0.88]], 0.36, 2.5);
    em(2, luz, [[0.7, 0.98], [1, 0.98], [1, 0.93], [0.7, 0.93]], 0.3, 2);
    em(2, sombra, [[0.1, 0.5], [0.6, 0.46], [0.6, 0.41], [0.1, 0.42]], 0.32, 2.4);
    em(2, sombra, [[-0.1, -0.1], [0.3, -0.1], [0.3, 0.3], [-0.1, 0.3]], 0.5, 3);
    for (const x of [0.5, 0.64, 0.78, 0.9]) em(2, sombra, [[x - 0.016, 0.13], [x + 0.016, 0.13], [x + 0.016, -0.1], [x - 0.016, -0.1]], 0.75, 0.6);
    for (const x of [0.57, 0.71, 0.84, 0.96]) em(2, luz, [[x - 0.035, 0.055], [x + 0.035, 0.055], [x + 0.035, 0.02], [x - 0.035, 0.02]], 0.6, 0.5);
  });
}

/** Tênis: biqueira, cadarço, faixa do lado e a sombra em cima do solado (0 é o alto do pé, a ponta embaixo). */
export function tenisPintado(c: C2, w: number, h: number, cor: string): void {
  macio(c, '#000000', [[w * 0.4, -4], [w * 0.6, -4], [w * 0.6, h + 4], [w * 0.4, h + 4]], 0.4, 2.5);
  const listra = new Set(['#eceae4']).has(cor) ? '#1f4f9a' : '#f2f2ee';
  for (const y of [0.34, 0.46]) forma(c, listra, [[w * 0.2, h * y], [w * 0.45, h * (y - 0.08)], [w * 0.45, h * (y - 0.01)], [w * 0.2, h * (y + 0.07)]]);
  risco(c, '#000000', [[0, h * 0.8], [w * 0.5, h * 0.72]], 0.7, 0.45, 0.6);
  macio(c, '#000000', [[-2, h * 0.3], [w * 0.09, h * 0.3], [w * 0.09, h * 0.72], [-2, h * 0.72]], 0.35, 1);
  for (let i = 0; i < 4; i++) forma(c, cor === '#eceae4' ? '#c9c6be' : '#f2f2ee', [[0, h * (0.36 + i * 0.09)], [w * 0.12, h * (0.33 + i * 0.09)], [w * 0.12, h * (0.36 + i * 0.09)], [0, h * (0.4 + i * 0.09)]]);
}

/** Sapato fechado de couro: brilho no bico, cadarço e a sombra junto da sola. */
export function sapatoPintado(c: C2, w: number, h: number): void {
  macio(c, '#000000', [[w * 0.38, -4], [w * 0.62, -4], [w * 0.62, h + 4], [w * 0.38, h + 4]], 0.4, 2.5);
  macio(c, '#ffffff', [[w * 0.02, h * 0.78], [w * 0.2, h * 0.74], [w * 0.2, h * 0.9], [w * 0.02, h * 0.92]], 0.22, 2);
  risco(c, '#000000', [[0, h * 0.72], [w * 0.5, h * 0.62]], 0.7, 0.5, 0.6);
  for (let i = 0; i < 3; i++) risco(c, '#000000', [[0, h * (0.4 + i * 0.09)], [w * 0.1, h * (0.37 + i * 0.09)]], 0.9, 0.5, 0.3);
}

/** Uma dobra de pano: o fundo escuro e, do lado, a crista clara. */
function dobra(c: C2, l: P[], larg: number, forca: number, dx = 1.4, dy = -1.2): void {
  risco(c, '#000000', l, larg, forca, larg * 1.3);
  risco(c, '#ffffff', l.map(([x, y]) => [x + dx, y + dy]), larg * 0.7, forca * 0.55, larg * 1.2);
}

/** Peito, barriga, clavícula e costas de quem está sem camisa (ou o que a regata deixa ver). */
export function torsoPintado(c: C2, w: number, h: number, pele: string, dela = false): void {
  const M = w / 2;
  const y = (m: number) => ((1.47 - m) / 0.6) * h;
  const sombra = mistura(tom(pele, 0.42), '#3a1408', 0.25);
  const luz = mistura(tom(pele, 1.3), '#ffd9a0', 0.25);
  dosDoisLados((s) => {
    const m = (cor: string, l: P[], a: number, b: number) => macio(c, cor, l.map(([x, q]) => [M + s * x, y(q)]), a, b);
    m(sombra, [[33, 1.25], [47, 1.25], [47, 0.86], [34, 0.86]], 0.4, 7);
    // clavícula
    m(sombra, [[3, 1.412], [14, 1.428], [26, 1.432], [26, 1.42], [13, 1.415], [4, 1.4]], 0.36, 1.8);
    m(luz, [[3, 1.424], [14, 1.44], [26, 1.443], [26, 1.434], [14, 1.43]], 0.3, 1.4);
    if (dela) return;
    // peito: claro em cima, sombra curva embaixo
    m(luz, [[5, 1.34], [24, 1.35], [27, 1.28], [18, 1.25], [6, 1.25]], 0.26, 6);
    m(sombra, [[1, 1.24], [10, 1.215], [22, 1.222], [31, 1.265], [32, 1.235], [22, 1.198], [9, 1.195], [1, 1.215]], 0.5, 2.6);
    // barriga: linha do lado e os gomos bem de leve
    m(sombra, [[14, 1.2], [18, 1.19], [17, 1.0], [12, 0.92], [10, 0.92], [14, 1.02]], 0.3, 3.4);
    for (const q of [1.16, 1.105, 1.05]) m(sombra, [[2, q], [12, q + 0.006], [12, q - 0.004], [2, q - 0.012]], 0.2, 1.8);
    bola(c, tom(pele, 0.52), M + s * 17, y(1.247), 1.5, 1.2, 0.9);
    // costas: omoplata e a cova da lombar
    m(sombra, [[48, 1.36], [62, 1.33], [70, 1.2], [66, 1.18], [56, 1.22], [47, 1.28]], 0.3, 4);
    m(luz, [[54, 1.35], [68, 1.36], [70, 1.28], [60, 1.29]], 0.2, 5);
    m(sombra, [[62, 1.06], [72, 1.04], [76, 0.9], [66, 0.9]], 0.22, 4);
  });
  macio(c, sombra, [[M - 1.4, y(1.36)], [M + 1.4, y(1.36)], [M + 1.1, y(0.98)], [M - 1.1, y(0.98)]], 0.5, 2.2);
  for (const x of [0, w]) macio(c, sombra, [[x - 2, y(1.42)], [x + 2, y(1.42)], [x + 1.8, y(0.9)], [x - 1.8, y(0.9)]], 0.55, 2.6);
  bola(c, tom(pele, 0.34), M, y(1.02), 1.1, 1.5);
}

/** Sombras e dobras da camisa: axila, cintura, costas. `w`, `h` da região, a frente no meio. */
export function dobrasDaCamisa(c: C2, w: number, h: number, justa = false): void {
  if (justa) {
    // regata: só o lado escuro e a barra
    for (const s of [-1, 1]) macio(c, '#000000', [[w / 2 + s * 33, h * 0.35], [w / 2 + s * 47, h * 0.35], [w / 2 + s * 45, h], [w / 2 + s * 36, h]], 0.2, 7);
    return;
  }
  const M = w / 2;
  const y = (m: number) => ((1.47 - m) / 0.6) * h;
  // lados e barra mais escuros
  dosDoisLados((s) => {
    macio(c, '#000000', [[M + s * 32, y(1.34)], [M + s * 48, y(1.34)], [M + s * 46, y(0.86)], [M + s * 36, y(0.86)]], 0.26, 9);
    macio(c, '#000000', [[M + s * 33, y(1.31)], [M + s * 47, y(1.31)], [M + s * 44, y(1.2)], [M + s * 37, y(1.2)]], 0.3, 5);
    // da axila para o peito e para as costas
    dobra(c, [[M + s * 33, y(1.3)], [M + s * 26, y(1.262)], [M + s * 17, y(1.245)]], 1.8, 0.24, 0, -2);
    dobra(c, [[M + s * 34, y(1.24)], [M + s * 27, y(1.2)], [M + s * 20, y(1.15)]], 1.6, 0.2, 0, -2);
    dobra(c, [[M + s * 47, y(1.3)], [M + s * 55, y(1.25)], [M + s * 64, y(1.235)]], 1.8, 0.22, 0, -2);
    dobra(c, [[M + s * 48, y(1.23)], [M + s * 57, y(1.17)], [M + s * 66, y(1.1)]], 1.6, 0.18, 0, -2);
    // o pano sobra na cintura
    dobra(c, [[M + s * 38, y(1.08)], [M + s * 28, y(1.035)], [M + s * 14, y(1.04)]], 1.8, 0.22, 0, -2.2);
    dobra(c, [[M + s * 39, y(1.0)], [M + s * 30, y(0.965)], [M + s * 19, y(0.968)]], 1.7, 0.2, 0, -2.2);
    dobra(c, [[M + s * 43, y(1.04)], [M + s * 54, y(1.0)], [M + s * 70, y(1.01)]], 1.8, 0.2, 0, -2.2);
    dobra(c, [[M + s * 24, y(0.94)], [M + s * 22, y(0.86)]], 1.6, 0.18);
    dobra(c, [[M + s * 58, y(0.95)], [M + s * 60, y(0.86)]], 1.6, 0.16);
    // peito e ombro claros
    macio(c, '#ffffff', [[M + s * 6, y(1.36)], [M + s * 22, y(1.36)], [M + s * 21, y(1.28)], [M + s * 8, y(1.27)]], 0.13, 6);
    macio(c, '#ffffff', [[M + s * 26, y(1.44)], [M + s * 54, y(1.44)], [M + s * 54, y(1.41)], [M + s * 26, y(1.41)]], 0.14, 4);
  });
  dobra(c, [[M - 7, y(1.225)], [M, y(1.215)], [M + 8, y(1.226)]], 1.6, 0.12, 0, -2);
  for (const x of [0, w]) macio(c, '#000000', [[x - 2.4, y(1.36)], [x + 2.4, y(1.36)], [x + 1.6, y(0.98)], [x - 1.6, y(0.98)]], 0.2, 4);
  c.fillStyle = 'rgba(0,0,0,0.3)';
  c.fillRect(0, y(0.892), w, 0.5);
  macio(c, '#000000', [[-4, y(0.885)], [w + 4, y(0.885)], [w + 4, h + 4], [-4, h + 4]], 0.22, 3);
}

/** Manga: dobras que rodeiam o braço, a sombra da axila e a barra. */
export function dobrasDaManga(c: C2, w: number, h: number): void {
  // (a ponta da manga fica no alto; 0 e o fim da largura são por fora e o meio por dentro)
  macio(c, '#000000', [[w * 0.36, -4], [w * 0.64, -4], [w * 0.66, h + 4], [w * 0.34, h + 4]], 0.34, 5);
  for (const x of [0, w]) macio(c, '#ffffff', [[x - 5, h * 0.25], [x + 5, h * 0.25], [x + 4, h * 0.85], [x - 4, h * 0.85]], 0.13, 4);
  dobra(c, [[w * 0.12, h * 0.62], [w * 0.3, h * 0.46], [w * 0.44, h * 0.44]], 1.3, 0.24, 0, -1.4);
  dobra(c, [[w * 0.88, h * 0.62], [w * 0.7, h * 0.46], [w * 0.56, h * 0.44]], 1.3, 0.24, 0, -1.4);
  dobra(c, [[w * 0.14, h * 0.36], [w * 0.3, h * 0.27], [w * 0.42, h * 0.28]], 1.1, 0.2, 0, -1.2);
  dobra(c, [[w * 0.86, h * 0.36], [w * 0.7, h * 0.27], [w * 0.58, h * 0.28]], 1.1, 0.2, 0, -1.2);
}

/** Bermuda e calça: costuras, bolsos, braguilha, desbotado e dobras. */
export function dobrasDaCalca(c: C2, w: number, h: number, jeans: boolean, calca: boolean, barra = 0.42): void {
  const M = w / 2;
  // altura de verdade para a da imagem (a calça comprida ocupa o quadro inteiro)
  const y = (m: number) => (calca ? 1 - (0.02 + (0.98 * (m - 0.03)) / 0.95) : (0.98 - m) / 0.58) * h;
  const joelho = 0.47;
  dosDoisLados((s) => {
    if (jeans) {
      // desbotado na coxa e atrás
      macio(c, '#cfe0f2', [[M + s * 6, y(0.84)], [M + s * 15, y(0.84)], [M + s * 14, y(0.52)], [M + s * 7, y(0.52)]], 0.22, 6);
      macio(c, '#cfe0f2', [[M + s * 33, y(0.86)], [M + s * 42, y(0.86)], [M + s * 41, y(0.62)], [M + s * 34, y(0.62)]], 0.17, 6);
      for (let i = 0; i < 4; i++) risco(c, '#dfeaf6', [[M + s * 4, y(0.83 - i * 0.02)], [M + s * 13, y(0.86 - i * 0.026)]], 0.5, 0.35, 0.8);
    }
    macio(c, '#000000', [[M + s * 18, y(0.9)], [M + s * 29, y(0.9)], [M + s * 29, y(0)], [M + s * 18, y(0)]], 0.16, 5);
    macio(c, '#000000', [[M - s * 1, y(0.8)], [M + s * 4, y(0.8)], [M + s * 3.6, y(0)], [M - s * 1, y(0)]], 0.32, 3);
    macio(c, '#000000', [[M + s * 49, y(0.8)], [M + s * 44, y(0.8)], [M + s * 44.5, y(0)], [M + s * 49, y(0)]], 0.32, 3);
    // do gancho para fora
    for (const [a, b] of [[0.8, 0.85], [0.765, 0.79], [0.74, 0.725]]) dobra(c, [[M + s * 2, y(a)], [M + s * 9, y((a + b) / 2 + 0.006)], [M + s * 16, y(b)]], 1, 0.26, 0, -1.2);
    for (const [a, b] of [[0.79, 0.81], [0.755, 0.74]]) dobra(c, [[M + s * 46, y(a)], [M + s * 39, y((a + b) / 2)], [M + s * 32, y(b)]], 1, 0.24, 0, -1.2);
    // joelho
    for (const k of [0.05, 0, -0.045]) dobra(c, [[M + s * 5, y(joelho + k)], [M + s * 11, y(joelho + k - 0.012)], [M + s * 18, y(joelho + k + 0.01)]], 1, 0.18, 0, -1.1);
    for (const k of [0.035, 0]) dobra(c, [[M + s * 32, y(joelho + k)], [M + s * 39, y(joelho + k + 0.014)], [M + s * 45, y(joelho + k)]], 1.1, 0.24, 0, -1.1);
    dobra(c, [[M + s * 21, y(0.72)], [M + s * 20, y(0.56)]], 1.2, 0.16);
    if (calca) for (const k of [0.17, 0.12, 0.075]) dobra(c, [[M + s * 4, y(k)], [M + s * 14, y(k - 0.014)], [M + s * 26, y(k + 0.004)], [M + s * 42, y(k - 0.01)]], 1.1, 0.26, 0, -1);
    if (jeans) {
      // bolso da frente, bolso de trás e pesponto
      const linha = '#c99a55';
      const t = (l: P[]) => (risco(c, '#000000', l.map(([a, b]) => [a, b + 0.35]), 0.7, 0.5, 0.4), risco(c, linha, l, 0.3, 0.85, 0));
      t([[M + s * 9, y(0.945)], [M + s * 11, y(0.9)], [M + s * 21, y(0.87)]]);
      t([[M + s * 31.5, y(0.9)], [M + s * 42.5, y(0.905)], [M + s * 42, y(0.81)], [M + s * 37, y(0.785)], [M + s * 32, y(0.805)], [M + s * 31.5, y(0.9)]]);
      macio(c, '#000000', [[M + s * 31.5, y(0.812)], [M + s * 42, y(0.815)], [M + s * 37, y(0.77)]], 0.25, 1.5);
      t([[M + s * 24, y(0.98)], [M + s * 24, y(0)]]);
    }
  });
  c.fillStyle = 'rgba(0,0,0,0.3)';
  c.fillRect(0, y(0.945), w, 0.4);
  if (!calca) {
    c.fillRect(0, y(barra + 0.008), w, 0.5);
    macio(c, '#000000', [[-4, y(barra)], [w + 4, y(barra)], [w + 4, h + 4], [-4, h + 4]], 0.2, 2);
  }
  if (jeans) {
    risco(c, '#000000', [[M, y(0.95)], [M, y(0.8)]], 0.8, 0.5, 0.5);
    risco(c, '#c99a55', [[M + 2, y(0.945)], [M + 2, y(0.845)], [M, y(0.825)]], 0.3, 0.85, 0);
    if (!calca) risco(c, '#c99a55', [[0, y(barra + 0.004)], [w, y(barra + 0.004)]], 0.3, 0.8, 0);
    bola(c, '#d8b36a', M + 0.6, y(0.962), 0.75);
  }
}

/** A coroa bordada no boné de quem joga. */
function coroa(c: C2, w: number, y: (v: number) => number): void {
  const [m, b] = [w / 2, y(0.45)];
  const pts: P[] = [[-2.9, 0], [-3.4, -4.6], [-1.7, -2.7], [0, -5.8], [1.7, -2.7], [3.4, -4.6], [2.9, 0]];
  forma(c, '#4a1410', pts.map(([a, d]) => [m + a * 1.14, b + d * 1.1 + 0.4]));
  forma(c, '#f0c23c', pts.map(([a, d]) => [m + a, b + d]));
  forma(c, '#a87412', [[m - 2.8, b - 1.1], [m + 2.8, b - 1.1], [m + 2.8, b - 0.6], [m - 2.8, b - 0.6]]);
  for (const a of [-3.4, 0, 3.4]) bola(c, '#f0c23c', m + a, b - (a ? 4.8 : 6), 0.5, 0.6);
}

/** Boné: gomos com pesponto, a coroa bordada no gomo da aba e a aba no pé da imagem. */
export function bonePintado(c: C2, w: number, h: number, cor: string, coroado: boolean): void {
  const y = (v: number) => (1 - v) * h;
  const clara = tom(cor, 1.3);
  for (let i = 0; i < 6; i++) {
    const x = ((i + 0.5) / 6) * w;
    risco(c, '#000000', [[x, y(0.24)], [x, y(1)]], 0.5, 0.5, 0.8);
    risco(c, clara, [[x + 0.7, y(0.28)], [x + 0.7, y(0.95)]], 0.25, 0.35, 0.4);
    macio(c, '#000000', [[x - 2.6, y(0.55)], [x - 0.4, y(0.6)], [x - 0.4, y(0.3)], [x - 2.6, y(0.3)]], 0.18, 2);
  }
  macio(c, '#000000', [[-3, y(0.36)], [w + 3, y(0.36)], [w + 3, y(0.24)], [-3, y(0.24)]], 0.34, 2.4);
  macio(c, '#ffffff', [[-3, y(0.8)], [w + 3, y(0.8)], [w + 3, y(0.66)], [-3, y(0.66)]], 0.14, 3);
  if (coroado) coroa(c, w, y);
  else macio(c, clara, [[w / 2 - 3.4, y(0.4)], [w / 2 + 3.4, y(0.4)], [w / 2 + 2.6, y(0.62)], [w / 2 - 2.6, y(0.62)]], 0.55, 0.8);
  // aba: três fileiras de pesponto e a ponta gasta
  for (const v of [0.07, 0.12, 0.17]) risco(c, '#000000', [[0, y(v)], [w, y(v)]], 0.25, 0.4, 0.3);
  macio(c, '#000000', [[-3, y(0.05)], [w + 3, y(0.05)], [w + 3, y(-0.1)], [-3, y(-0.1)]], 0.4, 1.6);
}
