/** O jogo de arrumar a carga: a grade onde as coisas caem, o que estraga e quanto fica firme. Sem tela nenhuma aqui. */

export type Figura = 'pizza' | 'caixinha' | 'garrafa' | 'lata' | 'cimento' | 'tijolo' | 'telha' | 'tinta' | 'cano' | 'vidro' | 'caixa' | 'caixao' | 'saco' | 'engradado';

export interface Volume {
  nome: string;
  fig: Figura;
  w: number;
  h: number;
  /** De 1 (leve) a 4 (pesado). */
  peso: number;
  /** Quebra ou amassa com peso em cima. */
  fragil: boolean;
  /** Em que parada desce (0 é a primeira). */
  parada: number;
}
export interface Posto {
  /** Qual volume, e o canto de baixo à esquerda dele na grade. */
  i: number;
  x: number;
  y: number;
}
export interface Grade {
  cols: number;
  lins: number;
  /** Por onde se tira a carga: por cima (baú da moto) ou pela porta de trás (à direita). */
  porta: 'cima' | 'lado';
  /** Na moto o peso tem de ficar no meio. */
  equilibrio: boolean;
}
export interface Avaliacao {
  /** De 0 a 1: o quanto a carga aguenta a viagem. */
  firmeza: number;
  problemas: { texto: string; i: number }[];
  /** Quantos volumes estão na frente de cada um na hora de descer. */
  enterrado: number[];
}

/** Em que altura o volume para se cair nesta coluna (nulo: não cabe). */
export function cai(g: Grade, vs: Volume[], postos: Posto[], i: number, x: number): Posto | null {
  const v = vs[i];
  if (x < 0 || x + v.w > g.cols) return null;
  let y = 0;
  for (const p of postos) {
    const q = vs[p.i];
    if (p.x < x + v.w && p.x + q.w > x) y = Math.max(y, p.y + q.h);
  }
  return y + v.h > g.lins ? null : { i, x, y };
}

/** Tira um volume: o que estava em cima desce. */
export function tira(g: Grade, vs: Volume[], postos: Posto[], i: number): Posto[] {
  const out: Posto[] = [];
  for (const p of postos.filter((q) => q.i !== i).sort((a, b) => a.y - b.y)) {
    const n = cai(g, vs, out, p.i, p.x);
    if (n) out.push(n);
  }
  return out;
}

export function avalia(g: Grade, vs: Volume[], postos: Posto[]): Avaliacao {
  const problemas: Avaliacao['problemas'] = [];
  const enterrado = vs.map(() => 0);
  let nota = 1;
  const emCima = (a: Posto, b: Posto) => a.y >= b.y + vs[b.i].h && a.x < b.x + vs[b.i].w && a.x + vs[a.i].w > b.x;
  for (const p of postos) {
    const v = vs[p.i];
    // peso em cima do que quebra
    const cargaEmCima = postos.filter((q) => q !== p && emCima(q, p)).reduce((s, q) => s + vs[q.i].peso, 0);
    if (v.fragil && cargaEmCima > 1.5) {
      nota -= Math.min(0.34, 0.1 + cargaEmCima * 0.05);
      problemas.push({ i: p.i, texto: `Tem peso em cima: ${v.nome.toLowerCase()} vai ${v.fig === 'pizza' || v.fig === 'caixinha' ? 'amassar' : 'quebrar'}` });
    }
    // sem apoio embaixo
    if (p.y > 0) {
      let apoio = 0;
      for (let c = p.x; c < p.x + v.w; c++) if (postos.some((q) => q !== p && q.y + vs[q.i].h === p.y && q.x <= c && q.x + vs[q.i].w > c)) apoio++;
      if (apoio / v.w < 0.99) {
        nota -= apoio / v.w < 0.6 ? 0.16 : 0.07;
        problemas.push({ i: p.i, texto: `${v.nome} está torto, sem apoio embaixo`.replace(/^(\S+a) (.*)torto/, '$1 $2torta') });
      }
    }
    // o que desce depois está na frente?
    for (const q of postos) {
      if (q === p || vs[q.i].parada <= v.parada) continue;
      const naFrente = g.porta === 'lado' && q.x >= p.x + v.w && q.y < p.y + v.h && q.y + vs[q.i].h > p.y;
      if (emCima(q, p) || naFrente) enterrado[p.i]++;
    }
    if (enterrado[p.i]) {
      nota -= 0.05 * Math.min(3, enterrado[p.i]);
      problemas.push({ i: p.i, texto: `${v.nome} desce na ${v.parada + 1}ª parada, mas ficou preso atrás de outros` });
    }
  }
  if (g.equilibrio && postos.length) {
    let [m, s] = [0, 0];
    for (const p of postos) {
      const w = vs[p.i].peso;
      m += w;
      s += w * (p.x + vs[p.i].w / 2);
    }
    const torto = Math.abs(s / m - g.cols / 2) / (g.cols / 2);
    if (torto > 0.22) {
      nota -= Math.min(0.24, (torto - 0.22) * 0.6 + 0.04);
      problemas.push({ i: -1, texto: `O peso está todo para a ${s / m > g.cols / 2 ? 'direita' : 'esquerda'}` });
    }
  }
  return { firmeza: Math.max(0.1, Math.min(1, nota)), problemas, enterrado };
}

/** Arruma sozinho: experimenta muitos jeitos e fica com o melhor (nulo: não coube). `tentativas` baixo arruma mais ou menos. */
export function arruma(g: Grade, vs: Volume[], tentativas = 260, r: () => number = Math.random): { postos: Posto[]; firmeza: number } | null {
  let melhor: { postos: Posto[]; firmeza: number } | null = null;
  const base = vs.map((_, i) => i);
  for (let k = 0; k < tentativas; k++) {
    // primeiro o pesado e o que desce por último, com um pouco de sorte
    const peso = base.map((i) => vs[i].peso * (0.6 + r()) + vs[i].parada * (0.5 + r() * 1.6) - (vs[i].fragil ? r() * 3 : 0));
    const ordem = [...base].sort((a, b) => peso[b] - peso[a]);
    const postos: Posto[] = [];
    for (const i of ordem) {
      let [m, nota]: [Posto | null, number] = [null, Infinity];
      for (let x = 0; x < g.cols; x++) {
        const p = cai(g, vs, postos, i, x);
        if (!p) continue;
        const n = p.y * 2 + r() * 1.5 + (1 - avalia(g, vs, [...postos, p]).firmeza) * 14;
        if (n < nota) [m, nota] = [p, n];
      }
      if (!m) break;
      postos.push(m);
    }
    if (postos.length < vs.length) continue;
    const { firmeza } = avalia(g, vs, postos);
    if (!melhor || firmeza > melhor.firmeza) melhor = { postos, firmeza };
    if (firmeza >= 0.999) break;
  }
  return melhor;
}
