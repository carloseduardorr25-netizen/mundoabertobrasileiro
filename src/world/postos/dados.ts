import type { BlocoDoMapa } from '../marcos/dados';

/**
 * Os cinco postos de gasolina. Três já estavam no mapa (com a cobertura no tamanho errado) e dois são
 * novos. Como os marcos, eles entram por cima do mapa: o arquivo da cidade continua o mesmo.
 *
 * Medidas de cada posto: `u` corre para a rua e `v` para o lado, a partir do meio da cobertura.
 */
export interface Posto {
  /** Número do serviço (os novos continuam a lista da cidade). */
  id: number;
  nome: string;
  regiao: string;
  /** Meio da cobertura e para onde ela olha (rad). */
  x: number;
  z: number;
  ang: number;
  /** Altura do chão ali (m). */
  y: number;
  /** Largura (v) e fundo (u) da cobertura. */
  w: number;
  d: number;
  /** Bloco do mapa e a casa que vira o posto (sem ela, entra uma casa nova no fim da lista). */
  bloco: string;
  casa?: number;
  /** Ilhas das bombas: o v de cada uma. */
  ilhas: number[];
  /** Escritório ou lojinha: meio e tamanho (fundo e largura). */
  loja: { u: number; v: number; d: number; w: number; grande: boolean };
  /** Piso de concreto: de onde até onde (u0, u1, v0, v1). */
  piso: [number, number, number, number];
  totem: [number, number];
  /** Onde ficam o calibrador de pneu e a água. */
  ar: [number, number];
  cor: string;
  faixa: string;
  /** Centavos por litro. */
  gasolina: number;
  alcool: number;
  diesel: number;
  frentista: string;
}

export const POSTOS: Posto[] = [
  {
    id: 48, nome: 'Posto Oeste', regiao: 'vilanova', x: -431, z: 71.9, ang: -2.927, y: 1.12, w: 21.2, d: 13.8, bloco: '1,3', casa: 153, ilhas: [-5, 5],
    loja: { u: -10.6, v: 0.6, d: 4.6, w: 10, grande: true }, piso: [-13.2, 8.8, -10.6, 11.2], totem: [6.2, 11.6], ar: [-7.4, 8.2],
    cor: '#1d4aa0', faixa: '#f2b51d', gasolina: 210, alcool: 129, diesel: 145, frentista: 'Tonho',
  },
  {
    id: 61, nome: 'Posto Leste', regiao: 'esperanca', x: 1431.3, z: 158.9, ang: -1.672, y: -10.48, w: 14, d: 9, bloco: '8,4', casa: 76, ilhas: [0],
    loja: { u: -1, v: -12.6, d: 2.8, w: 3.6, grande: false }, piso: [-4.9, 7.7, -15, 8.6], totem: [6.2, -9.4], ar: [-3.6, 7.6],
    cor: '#b5281f', faixa: '#f4efe2', gasolina: 212, alcool: 132, diesel: 147, frentista: 'Galego',
  },
  {
    id: 91, nome: 'Posto da Lagoa', regiao: 'industrial', x: 1228.3, z: 808.9, ang: 1.96, y: -9.1, w: 16, d: 10, bloco: '8,6', casa: 6, ilhas: [-3.6, 3.6],
    loja: { u: -9, v: 0, d: 2.8, w: 4.4, grande: false }, piso: [-11.4, 11.2, -11, 11], totem: [9, -9.4], ar: [-6.4, 7.4],
    cor: '#0f7f8c', faixa: '#f4efe2', gasolina: 206, alcool: 126, diesel: 141, frentista: 'Baixinho',
  },
  {
    id: 141, nome: 'Posto Caju', regiao: 'centro', x: 598.2, z: 202.4, ang: Math.PI, y: -4.62, w: 11, d: 8, bloco: '5,4', ilhas: [0],
    loja: { u: -7.2, v: 0, d: 2.6, w: 3.6, grande: false }, piso: [-9.2, 9.6, -9.6, 9.6], totem: [7.6, 7.6], ar: [-6.2, 4.8],
    cor: '#d9651c', faixa: '#ffd23c', gasolina: 214, alcool: 134, diesel: 148, frentista: 'Neguim',
  },
  {
    id: 142, nome: 'Posto Palmeiras', regiao: 'rural', x: 241.3, z: 589.6, ang: -0.083, y: -2.28, w: 11, d: 8, bloco: '4,5', ilhas: [0],
    loja: { u: -7.2, v: 0, d: 2.6, w: 3.6, grande: false }, piso: [-9.2, 9.3, -9.6, 9.6], totem: [7.4, 7.6], ar: [-6.2, 4.8],
    cor: '#23804a', faixa: '#f4efe2', gasolina: 213, alcool: 133, diesel: 147, frentista: 'Dedé',
  },
];

/** Meia medida da ilha das bombas, meia altura das bombas e o quanto a ilha sobe do piso. */
export const ILHA = { u: 0.55, v: 1.75, alto: 0.15 };
/** As duas bombas de cada ilha, a partir do meio dela. */
export const BOMBAS = [-0.85, 0.85];
export const BOMBA = { u: 0.27, v: 0.4, alto: 1.72 };
/** Altura do teto da cobertura e a da testeira. */
export const TETO = { alto: 4.9, testeira: 0.85 };

/** Ponto do mundo destas medidas do posto. */
export const noPosto = (p: Posto, u: number, v: number): [number, number] => [p.x + Math.cos(p.ang) * u - Math.sin(p.ang) * v, p.z + Math.sin(p.ang) * u + Math.cos(p.ang) * v];
/** As medidas do posto deste ponto do mundo. */
export function doMundo(p: Posto, x: number, z: number): [number, number] {
  const [dx, dz] = [x - p.x, z - p.z];
  return [Math.cos(p.ang) * dx + Math.sin(p.ang) * dz, -Math.sin(p.ang) * dx + Math.cos(p.ang) * dz];
}

/** O posto deste serviço. */
export const postoDoServico = (id: number): Posto | undefined => POSTOS.find((p) => p.id === id);
/** A cobertura de um posto? (o posto desenha a dele) */
export const casaDePosto = (bloco: string, casa: number): boolean => POSTOS.some((p) => p.bloco === bloco && p.casa === casa);

const REC = 18;
const T_COBERTURA = 9;
const F_POSTO = 9;

/** Muda no mapa as coberturas, e tira muro e árvore de cima do piso (`ox`, `oz`, `y0`: do mapa para o jogo). */
export function aplicaPostos(blocos: Record<string, BlocoDoMapa>, bloco: number, ox: number, oz: number, y0: number): void {
  const modelo = blocos[POSTOS[0].bloco]?.casas?.slice(POSTOS[0].casa! * REC, (POSTOS[0].casa! + 1) * REC);
  if (!modelo) return;
  for (const p of POSTOS) {
    const [bx, bz] = p.bloco.split(',').map(Number);
    const b = (blocos[p.bloco] ??= {});
    const cs = (b.casas ??= []);
    if (p.casa === undefined) {
      p.casa = cs.length / REC;
      cs.push(...modelo);
    }
    const k = p.casa * REC;
    cs[k] = Math.round((p.x + ox - bx * bloco) * 10);
    cs[k + 1] = Math.round((p.z + oz - bz * bloco) * 10);
    cs[k + 2] = Math.round(p.ang * 1000);
    cs[k + 3] = Math.round(p.w * 10);
    cs[k + 4] = Math.round(p.d * 10);
    cs[k + 5] = Math.round((p.y + y0) * 100);
    cs[k + 6] = cs[k + 5] - 40;
    cs[k + 7] = Math.round((TETO.alto + TETO.testeira) * 100);
    cs[k + 8] = T_COBERTURA;
    cs[k + 14] = F_POSTO;
    const [u0, u1, v0, v1] = p.piso;
    limpaPiso(blocos, bloco, ox, oz, [bx, bz], (x, z, folga) => {
      const [u, v] = doMundo(p, x, z);
      return u > u0 - folga && u < u1 + folga && v > v0 - folga && v < v1 + folga;
    });
  }
}

/** Tira muro e árvore do que está `dentro` (medidas do jogo), no bloco dado e nos vizinhos. */
export function limpaPiso(blocos: Record<string, BlocoDoMapa>, bloco: number, ox: number, oz: number, [bx, bz]: number[], dentro: (x: number, z: number, folga: number) => boolean): void {
  for (let i = bx - 1; i <= bx + 1; i++) for (let j = bz - 1; j <= bz + 1; j++) {
    const q = blocos[`${i},${j}`];
    if (!q) continue;
    const X = (n: number) => n / 10 + i * bloco - ox;
    const Z = (n: number) => n / 10 + j * bloco - oz;
    if (q.arvores) {
      const fica: number[] = [];
      for (let a = 0; a + 4 <= q.arvores.length; a += 4) if (!dentro(X(q.arvores[a]), Z(q.arvores[a + 1]), 1)) fica.push(...q.arvores.slice(a, a + 4));
      q.arvores = fica;
    }
    if (q.muros) {
      const fica: number[] = [];
      for (let m = 0; m + 7 <= q.muros.length; m += 7) {
        const [ax, az, cx, cz] = q.muros.slice(m, m + 4);
        const resto = q.muros.slice(m + 4, m + 7);
        // anda pelo muro de 25 em 25 cm e guarda só os pedaços de fora do piso
        const n = Math.max(1, Math.ceil(Math.hypot(cx - ax, cz - az) / 2.5));
        const em = (t: number): [number, number] => [Math.round(ax + (cx - ax) * t), Math.round(az + (cz - az) * t)];
        const livre = Array.from({ length: n }, (_, t) => { const [x, z] = em((t + 0.5) / n); return !dentro(X(x), Z(z), 0.4); });
        if (livre.every(Boolean)) { fica.push(ax, az, cx, cz, ...resto); continue; }
        for (let t = 0; t < n; t++) {
          if (!livre[t]) continue;
          let ate = t;
          while (ate + 1 < n && livre[ate + 1]) ate++;
          if (ate - t >= 1) fica.push(...em(t / n), ...em((ate + 1) / n), ...resto);
          t = ate;
        }
      }
      q.muros = fica;
    }
  }
}
