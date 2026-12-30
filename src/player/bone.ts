import { OSSO as O } from './corpo';
import { Modelo, V, clamp, sup, type Pesos, type UV } from './quadros';

/**
 * Boné de seis gomos: a copa é uma grade em volta da cabeça, com a janelinha e a tira de regular do lado
 * contrário da aba. `tras`: aba para trás, tira na testa.
 */
const METADE = 12;
/** Meia volta da beirada: altura na aba e na tira, larguras. */
const COPA = [
  // altura do lado da aba, altura do lado da tira, meia largura, para a aba, para a tira
  [1.7, 1.706, 0.0815, 0.1045, 0.1045], [1.7165, 1.72, 0.0825, 0.1055, 0.1052], [1.744, 1.7425, 0.0805, 0.1005, 0.1005], [1.768, 1.765, 0.0705, 0.086, 0.087], [1.787, 1.785, 0.0475, 0.058, 0.059],
];
export function bone(m: Modelo, tras: boolean): void {
  const w: Pesos = [[O.cabeca, 1]];
  const M = METADE;
  const N = M * 2;
  const d = tras ? -1 : 1;
  // (no lugar da testa o boné virado fica um pouco mais alto)
  const sobe = tras ? 0.009 : 0.004;
  // coluna M no lado da aba; `d` vira o boné inteiro, e o x vira junto para a grade continuar para fora
  const l = COPA.map(([ya, yt, rx, za, zt]) => {
    const q: number[] = [];
    for (let j = 0; j < N; j++) {
      const a = ((j - M) / M) * Math.PI;
      const cs = Math.cos(a);
      const frente = d * cs > 0;
      const y = ya + (yt - ya) * ((1 - cs) / 2) + (frente ? sobe : 0) * Math.abs(cs) - (frente ? 0 : 0.012 * Math.abs(cs));
      q.push(m.ponto(V(d * rx * sup(Math.sin(a), 2.2), y, -0.006 + d * (cs > 0 ? za : zt) * sup(cs, 2.2)), w));
    }
    return [...q, q[0]];
  });
  const topo = m.ponto(V(0, 1.7955, -0.008), w);
  // a janelinha: quatro colunas em volta da nuca do boné, na segunda fileira
  const janela = (i: number, j: number) => i === 1 && (j < 2 || j >= N - 2);
  const V0 = [0.3, 0.4, 0.58, 0.76, 0.9];
  const uv = (i: number, j: number): UV => [j / N, V0[i]];
  m.rede(l, uv, 'bone', { g: 50, pula: janela });
  for (let j = 0; j < N; j++) m.face([l[4][j], l[4][j + 1], topo], [uv(4, j), uv(4, j + 1), [(j + 0.5) / N, 1]], 'bone', 50);
  // cantos de cima da janela, para ela ficar em arco
  for (const [a, b] of [[2, 1], [N - 2, N - 1]]) {
    const t = [l[1][a], l[2][a], l[2][b]];
    const q: UV[] = [uv(1, a), uv(2, a), uv(2, b)];
    if (a > M) t.reverse(), q.reverse();
    m.face(t, q, 'bone', 50);
  }
  // por dentro: a beirada vira e some no escuro
  const dentro = [0, 1].map((k) => {
    const q = l[0].slice(0, N).map((id) => {
      const p = m.p[id].clone();
      return m.ponto(V(p.x * (k ? 0.9 : 0.955), p.y + (k ? 0.03 : 0.001), -0.006 + (p.z + 0.006) * (k ? 0.9 : 0.955)), w, k ? 0.3 : 0.55);
    });
    return [...q, q[0]];
  });
  m.rede([dentro[1], dentro[0], l[0]], (_i, j) => [j / N, 0.34], 'bone', { g: 51 });
  // e atrás da janela aparece o avesso da copa
  const J2 = 5;
  const avesso = [1, 2, 3].map((i) => Array.from({ length: J2 * 2 + 1 }, (_, n) => {
    const p = m.p[l[i][(n - J2 + N) % N]];
    return m.ponto(V(p.x * 0.97, p.y - (i === 3 ? 0.004 : 0), -0.006 + (p.z + 0.006) * 0.97), w, i === 1 ? 0.3 : 0.42);
  }));
  m.rede(avesso, () => [0.25, 0.6], 'bone', { g: 56, vira: true, pula: (i, j) => i === 0 && Math.abs(j + 0.5 - J2) < 2 });
  // olhando de baixo para cima pela janela, o fundo da copa
  const fundo = [avesso[1].map((_, n) => l[2][(n - J2 + N) % N]), avesso[1].map((id) => m.ponto(V(m.p[id].x * 0.9, 1.772 + sobe * 0.4, -0.006), w, 0.3))];
  m.rede(fundo, () => [0.25, 0.6], 'bone', { g: 57, vira: true });
  // botão no alto
  const b = Array.from({ length: 6 }, (_, j) => m.ponto(V(Math.sin((j / 6) * Math.PI * 2) * 0.0075, 1.7945, -0.008 + Math.cos((j / 6) * Math.PI * 2) * 0.0075), w, 0.9));
  const c = m.ponto(V(0, 1.7992, -0.008), w);
  b.forEach((id, j) => m.face([id, b[(j + 1) % 6], c], [[0.01, 0.99], [0.02, 0.99], [0.015, 0.99]], 'bone', 52));
  // aba: sai da beirada, curva para baixo dos lados
  const C = 4;
  const abas = [1, -1].map((lado) => {
    const f: number[][] = [];
    for (let i = 0; i <= 3; i++) f.push(Array.from({ length: C * 2 + 1 }, (_, j) => {
      const q = j / C - 1;
      const base = m.p[l[0][M - C + j]];
      const t = i / 3;
      // contorno arredondado, com a ponta caindo
      const sai = 0.074 * Math.sqrt(Math.max(0.04, 1 - Math.abs(q) ** 2.6));
      const cai = tras ? 0.42 : 0.26;
      const p = V(base.x * (1 + 0.05 * Math.sin(Math.PI * t)), base.y - sai * t * cai - 0.014 * q * q * t - 0.006 * q * q, base.z + d * sai * t);
      if (lado < 0) p.y -= 0.0035;
      return m.ponto(p, w, lado < 0 ? 0.6 : 1);
    }));
    m.rede(f, (i, j) => [j / (C * 2), 0.02 + 0.2 * (i / 3)], 'bone', { g: lado > 0 ? 53 : 54, vira: lado > 0 });
    return f;
  });
  const beira = abas.map((f) => [f[0][0], f[1][0], f[2][0], ...f[3], f[2][C * 2], f[1][C * 2], f[0][C * 2]]);
  m.rede([beira[0], beira[1]], (_i, j) => [clamp(j / 14, 0, 1), 0.21], 'bone', { g: 55 });
}
