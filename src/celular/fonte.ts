/** Letrinhas de visor de celular antigo: 5 colunas por letra, o bit de baixo é a linha de cima. */
const LETRAS =
  '0000000000 00005F0000 0007000700 147F147F14 242A7F2A12 2313086462 3649562050 0008070300 001C224100 0041221C00 2A1C7F1C2A 08083E0808 0080703000 0808080808 0000606000 2010080402 ' +
  '3E5149453E 00427F4000 7249494946 2141494D33 1814127F10 2745454539 3C4A494931 4121110907 3649494936 464949291E 0000140000 0040340000 0008142241 1414141414 0041221408 0201590906 ' +
  '3E415D594E 7C1211127C 7F49494936 3E41414122 7F4141413E 7F49494941 7F09090901 3E41415173 7F0808087F 00417F4100 2040413F01 7F08142241 7F40404040 7F021C027F 7F0408107F 3E4141413E ' +
  '7F09090906 3E4151215E 7F09192946 2649494932 03017F0103 3F4040403F 1F2040201F 3F4038403F 6314081463 0304780403 6159494D43 007F414141 0204081020 004141417F 0402010204 4040404040 ' +
  '0003070800 2054547840 7F28444438 3844444428 384444287F 3854545418 00087E0902 18A4A49C78 7F08040478 00447D4000 2040403D00 7F10284400 00417F4000 7C04780478 7C08040478 3844444438 ' +
  'FC18242418 18242418FC 7C08040408 4854545424 04043F4424 3C4040207C 1C2040201C 3C4030403C 4428102844 4C9090907C 4464544C44 0008364100 0000770000 0041360800 0201020402';
const COLUNAS = LETRAS.split(' ').map((h) => {
  const c = [0, 2, 4, 6, 8].map((i) => parseInt(h.slice(i, i + 2), 16));
  while (c.length > 1 && !c[c.length - 1]) c.pop();
  while (c.length > 1 && !c[0]) c.shift();
  return c;
});
/** O acento, em pontos a partir do meio da letra. */
const ACENTOS: Record<string, [number, number][]> = {
  '\u0301': [[0, 1], [1, 0]], '\u0300': [[0, 1], [-1, 0]], '\u0302': [[-1, 1], [0, 0], [1, 1]], '\u0303': [[-2, 1], [-1, 0], [0, 1], [1, 0]], '\u0308': [[-1, 0], [1, 0]], '\u0327': [[0, 9], [-1, 10]],
};
/** Quanto cada letra ocupa, com o espacinho. */
const largura = (c: string) => (c === ' ' ? 3 : (COLUNAS[c.charCodeAt(0) - 32]?.length ?? 5) + 1);
const separa = (t: string) => t.replace(/[“”]/g, '"').replace(/[’]/g, "'").replace(/…/g, '...').replace(/[–—]/g, '-').replace(/·/g, '-').normalize('NFD');

export function mede(t: string): number {
  let w = 0;
  for (const c of separa(t)) if (!ACENTOS[c]) w += largura(c);
  return w;
}

/** Escreve no visor. `g` já está com a cor certa. Cada linha ocupa 10 pontos, a contar de `y`. */
export function escreve(g: CanvasRenderingContext2D, t: string, x: number, y: number, k = 1): number {
  x = Math.round(x);
  let antes = [x, 5];
  let baixa = false;
  for (const c of separa(t)) {
    const a = ACENTOS[c];
    if (a) {
      const meio = antes[0] + (Math.floor((antes[1] - 1) / 2) - 0) * k;
      for (const [px, py] of a) g.fillRect(meio + px * k, y + (py > 5 ? py - 1 : py + (baixa ? 0 : -1)) * k, k, k);
      continue;
    }
    const q = COLUNAS[c.charCodeAt(0) - 32];
    baixa = c >= 'a' && c <= 'z';
    antes = [x, (q?.length ?? 5)];
    if (c !== ' ' && q) q.forEach((b, i) => { for (let l = 0; l < 8; l++) if ((b >> l) & 1) g.fillRect(x + i * k, y + (l + 1) * k, k, k); });
    x += largura(c) * k;
  }
  return x;
}

/** Quebra o texto em linhas que cabem em `w` pontos. */
export function quebra(t: string, w: number): string[] {
  const linhas: string[] = [];
  let l = '';
  for (const p of t.split(' ')) {
    if (l && mede(`${l} ${p}`) > w) (linhas.push(l), (l = p));
    else l = l ? `${l} ${p}` : p;
  }
  if (l) linhas.push(l);
  return linhas;
}
/** Corta o que não cabe. */
export function corta(t: string, w: number): string {
  if (mede(t) <= w) return t;
  while (t && mede(`${t}..`) > w) t = t.slice(0, -1);
  return `${t}..`;
}
